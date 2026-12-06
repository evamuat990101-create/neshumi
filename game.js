// Забег: игрок, добыча, лифт, шум, охота, скример, итог.
import * as THREE from "./three.module.min.js";
import { World, CELL } from "./world.js";
import { Monster, Bot } from "./ai.js";
import { makeItem, makePaws, MONSTERS } from "./models.js";
import { placeHides, HIDE_SEC, HIDE_COOL } from "./hide.js";
import { SFX, Heart, Ambience, Mic } from "./audio.js";
import { LOOT, RUN, TEXTS } from "./data.js";

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const w_collide = (w, pos) => { const pp = { x: pos.x, z: pos.z }; w.collide(pp, 0.28, false); pos.x = pp.x; pos.z = pp.z; };
// 💎 рывок бриллиантовых героев: скорость относительно самого быстрого преследователя и расход сил (доля от обычного бега)
export const RUSH = { speed: 1.25, drain: 0.35 };
const perkSum = (ch, type) => (ch.perks || []).filter((p) => p.type === type).reduce((s, p) => s + p.value, 0);

export class Run {
  // o: { renderer, map, diff, bots, char, botChars, mic, settings, seed, tutorial, haptic(kind), onEnd(result), onPause() }
  constructor(o) {
    this.o = o; this.map = o.map; this.diff = o.diff; this.ch = o.char;
    this.t = 0; this.paused = false; this.ended = false; this.started = false;
    this.noises = []; this.scent = []; this.scentT = 0; this.huntPing = false; this.pingT = 0;
    this.toasts = {}; this.shouts = TEXTS.shouts;
    this.stats = { items: 0, sneak: 0, botsLost: 0, thrown: 0, spotted: 0 };
    const map = this.map;
    // сцена
    this.scene = new THREE.Scene();
    const fog = new THREE.Color(map.palette.fog);
    this.scene.background = fog;
    this.scene.fog = new THREE.FogExp2(fog, map.light.fog * 0.9);
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.04, 90);
    this.camera.rotation.order = "YXZ";
    this.scene.add(this.camera);
    const lamp = new THREE.Color(map.palette.lamp);
    this.hemi = new THREE.HemisphereLight(lamp, new THREE.Color(map.palette.floor), 0.08 + map.light.ambient * 1.7);
    this.scene.add(this.hemi);
    this.pool = [];
    for (let k = 0; k < 4; k++) { const l = new THREE.PointLight(lamp, 0, 8.5, 2); l.position.y = 2.6; this.scene.add(l); this.pool.push({ l, lamp: null, cur: 0 }); }
    this.flash = new THREE.SpotLight("#fff2d2", 0, 24, 0.52, 0.5, 1.6);
    this.flash.position.set(0.25, -0.15, 0);
    this.flash.target.position.set(0.1, -0.2, -5);
    this.camera.add(this.flash, this.flash.target);
    // мир
    this.world = new World(map, this.diff, o.seed);
    this.scene.add(this.world.group);
    const w = this.world;
    this.hides = placeHides(w, map, this.scene);
    // игрок — в лифте, лицом к выходу
    const [dx, dz] = w.liftDir;
    this.player = {
      pos: new THREE.Vector3(w.cx(w.lift) - dx * 0.4, 0, w.cz(w.lift) - dz * 0.4), yaw: Math.atan2(-dx, -dz), pitch: -0.05,
      isPlayer: true, alive: true, inLift: true, crouch: false, light: false, stamina: 1, battery: 1, bag: [], noise: 0,
      runCool: 0, stepD: 0, bob: 0, cell: w.lift, lastCell: w.lift, hidden: null, hideT: 0,
    };
    this.diamond = this.ch.rarity === "diamond";   // бриллиантовые герои: рывок — быстрее любого монстра, пока есть силы
    this.rushOn = false;
    // бонусы героя + прокачка (o.upg), с потолком, чтобы игра не ломалась
    const U = o.upg || {}, both = (k) => perkSum(this.ch, k) + (U[k] || 0);
    this.perk = {
      quiet: Math.min(0.45, both("quiet")), speed: Math.min(0.35, both("speed")), stamina: both("stamina"),
      slots: both("slots"), loot: both("loot"), light: both("light"), sense: perkSum(this.ch, "sense"),
    };
    this.slots = RUN.slots + Math.round(this.perk.slots);
    this.paws = makePaws(this.ch);
    this.camera.add(this.paws.group);
    // время
    this.total = Math.round(map.timer * this.diff.timerMult) + RUN.huntSeconds;
    this.timeLeft = this.total; this.hunt = false;
    // добыча, монстры, боты
    this.spawnItems();
    this.monsters = [];
    const list = (map.monsters && map.monsters[this.diff.id]) || ["stalker"];
    const used = [];
    list.forEach((type, k) => {
      const c = w.farthestFrom(w.lift, true, (j) => used.some((u) => Math.abs((u % w.n) - (j % w.n)) + Math.abs(((u / w.n) | 0) - ((j / w.n) | 0)) < 6) || w.distLift[j] < Math.min(10, w.n * 0.6));
      used.push(c);
      this.monsters.push(new Monster(this, type, c, this.diff, k));
    });
    this.bots = [];
    const out = w.lift + dz * w.n + dx;   // клетка перед лифтом
    (o.botChars || []).slice(0, o.bots).forEach((ch, k) => this.bots.push(new Bot(this, ch, out, k)));
    this.botsTotal = this.bots.length;
    this.banked = 0; this.bankedCoins = 0; this.bankedPlayer = 0;
    this.frustum = new THREE.Frustum(); this.pv = new THREE.Matrix4();
    this.leaving = 0;
    this.input = { jx: 0, jy: 0, lookX: 0, lookY: 0, run: false, keys: {} };
    this.tut = o.tutorial ? { step: 0, t: 0 } : null;
    this.hudInit();
    this.resize();
    Ambience.start(map.music, false);
    Heart.set(0);
    this.intro = 3.2;
  }

  // ---------------------------------------------------------------- добыча
  spawnItems() {
    const w = this.world, R = w.R, map = this.map, d = this.diff;
    const cells = [];
    let maxD = 1;
    for (let i = 0; i < w.n * w.n; i++) if (w.g[i] === 1 && w.distLift[i] > 2) { cells.push(i); maxD = Math.max(maxD, w.distLift[i]); }
    const count = clamp(Math.round(cells.length * 0.16), 12, 56);
    const weight = (i) => {
      const x = i % w.n, z = (i / w.n) | 0;
      const nb = [i - 1, i + 1, i - w.n, i + w.n].filter((j) => w.g[j] >= 1).length;
      return (w.isRoom[i] ? 1.5 : 1) * (nb === 1 ? 2.2 : 1) * (0.6 + w.distLift[i] / maxD) * (w.hz.alarm[i] ? 0.3 : 1) + (x + z) * 0;
    };
    const ws = cells.map(weight), sum = ws.reduce((a, b) => a + b, 0);
    const per = new Map();
    this.items = [];
    const [t0, t1] = map.lootTiers || [1, 2];
    for (let k = 0; k < count; k++) {
      let r = R() * sum, ci = cells[0];
      for (let j = 0; j < cells.length; j++) { r -= ws[j]; if (r <= 0) { ci = cells[j]; break; } }
      if ((per.get(ci) || 0) >= 2) { k -= 0.5; continue; }
      per.set(ci, (per.get(ci) || 0) + 1);
      const far = w.distLift[ci] / maxD;
      const rr = R();
      let roll = rr < 0.65 ? 0 : rr < 0.93 ? 1 : 2;
      if (far > 0.65 && R() < 0.35) roll++;
      const tier = clamp(Math.min(t0 + roll, t1 + 1) + d.tierShift, 1, 6);
      let def;
      const themed = (map.themedLoot || []).filter((x) => Math.abs(x.tier - tier) <= 0);
      if (themed.length && R() < 0.3) { const tl = R.pick(themed); const base = LOOT[tier - 1].items; def = { name: tl.name, shape: tl.shape, color: tl.color, value: Math.round(base.reduce((s, x) => s + x.value, 0) / base.length * 1.1), weight: 1 }; }
      else def = R.pick(LOOT[tier - 1].items);
      const value = Math.max(1, Math.round(def.value * d.valueMult * (0.9 + R() * 0.2)));
      // место в клетке, не в мебели
      let px = 0, pz = 0;
      for (let tries = 0; tries < 12; tries++) {
        px = w.cx(ci) + (R() - 0.5) * 2.1; pz = w.cz(ci) + (R() - 0.5) * 2.1;
        const pp = { x: px, z: pz }; w.collide(pp, 0.25, false);
        if (Math.abs(pp.x - px) < 0.01 && Math.abs(pp.z - pz) < 0.01) break;
        px = pp.x; pz = pp.z;
      }
      const mesh = makeItem(def.shape, def.color, tier);
      mesh.position.set(px, 0, pz); mesh.rotation.y = R() * 6.28;
      this.scene.add(mesh);
      this.items.push({ name: def.name, value, weight: def.weight || 1, tier, shape: def.shape, color: def.color, pos: mesh.position, cell: w.cellOf(px, pz), mesh, taken: false, claim: null, ph: R() * 6 });
    }
    this.totalValue = this.items.reduce((s, it) => s + it.value, 0);
    this.quota = Math.max(10, Math.round(RUN.quotaShare * this.totalValue * d.quotaMult / 5) * 5);
  }
  takeItem(it, by) {
    it.taken = true; it.claim = null;
    this.scene.remove(it.mesh);
    this.emit(it.pos.x, it.pos.z, 3.5, by);
    if (by === this.player) { this.stats.items++; }
  }
  bankItems(list, by) {
    let raw = 0, coins = 0;
    for (const it of list) { raw += it.value; coins += it.value * (by === this.player ? 1 + this.perk.loot : 1); }
    this.banked += raw; this.bankedCoins += coins;
    if (by === this.player) this.bankedPlayer += raw;
    if (by === this.player) { SFX.deposit(); this.o.haptic("success"); this.float(`+${fmt(raw)} 🪙`); }
    else if (this.distTo(this.world.liftPos) < 14) SFX.coins();
    this.hudLoot(true);
  }

  // ---------------------------------------------------------------- шум, запах, видимость
  emit(x, z, r, src) {
    this.noises.push({ x, z, r, src });
    if (src === this.player) this.player.noise = Math.max(this.player.noise, r);
  }
  targets() {
    const out = [];
    if (this.player.alive && !this.player.inLift && !this.player.hidden) out.push(this.player);
    for (const b of this.bots) if (b.alive && !b.inLift) out.push(b);
    return out;
  }
  sniff(pos, trail) {
    let best = null;
    const since = trail ? trail.t + 0.3 : this.t - 20;
    for (const s of this.scent) {
      if (s.t <= since) continue;
      const d = Math.hypot(s.x - pos.x, s.z - pos.z);
      if (trail ? d < 6.5 : d < 10) { if (!best || (trail ? s.t < best.t : s.t > best.t)) best = s; }
    }
    return best;
  }
  get cam() { return this.camera; }
  distTo(p) { return Math.hypot(p.x - this.player.pos.x, p.z - this.player.pos.z); }
  panOf(p) {
    const dx = p.x - this.player.pos.x, dz = p.z - this.player.pos.z, d = Math.hypot(dx, dz) || 1;
    const rx = Math.cos(this.player.yaw), rz = -Math.sin(this.player.yaw);
    return clamp((dx * rx + dz * rz) / d, -1, 1) * 0.85;
  }
  inView(x, y, z) { return this.frustum.containsPoint(new THREE.Vector3(x, y, z)); }
  isObserved(m) {
    if (!this.player.alive || this.player.hidden) return false;
    const d = this.distTo(m.pos);
    if (d > (this.player.light ? 26 : 15)) return false;
    if (!this.inView(m.pos.x, 1.4, m.pos.z) && !this.inView(m.pos.x, 0.4, m.pos.z)) return false;
    if (!this.world.los(this.player.pos.x, this.player.pos.z, m.pos.x, m.pos.z)) return false;
    const lit = this.world.lit[m.cell] || 0;
    return lit > 0.2 || this.player.light || d < 5;
  }
  playerSees(x, z) { return this.distTo({ x, z }) < 16 && this.inView(x, 1.2, z) && this.world.los(this.player.pos.x, this.player.pos.z, x, z); }
  inBeam(p, range) {
    const pl = this.player;
    if (!pl.light || pl.battery <= 0 || !pl.alive) return false;
    const dx = p.x - pl.pos.x, dz = p.z - pl.pos.z, d = Math.hypot(dx, dz);
    if (d > range || d < 0.01) return false;
    const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
    if ((dx * fx + dz * fz) / d < Math.cos(0.42)) return false;
    return this.world.los(pl.pos.x, pl.pos.z, p.x, p.z);
  }
  pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  toastOnce(key, msg, sec = 6) { if ((this.toasts[key] || -99) > this.t - sec) return; this.toasts[key] = this.t; this.toast(msg); }

  // ---------------------------------------------------------------- события
  onSpotted(m, e) {
    if (!e.isPlayer) return;
    this.stats.spotted++;
    this.o.haptic("warning");
    this.toastOnce("seen", `${MONSTERS[m.type].name} тебя ${m.type === "shade" ? "заметила" : "заметил"}!`, 8);
  }
  onBotCaught(b) {
    this.stats.botsLost++;
    this.toast(`${b.name} пойман${/а$|я$/.test(b.name) ? "а" : ""}! 😱`);
    this.o.haptic("error");
  }
  caught(m) {
    if (!this.player.alive || this.ended) return;
    if (this.player.hidden) this.exitHide(true);
    this.player.alive = false;
    this.jump = { m, t: 0 };
    this.player.bag = [];
    this.o.haptic("heavy");
    SFX.scream(1);
    Heart.set(0);
    $("flash").className = "flash red on";
    $("hud").style.opacity = "0";
  }
  escape() {
    if (this.ended || !this.player.alive) return;
    this.finish(true);
  }
  finish(escaped) {
    if (this.ended) return;
    this.ended = true;
    const bm = RUN.botMult[clamp(this.botsTotal, 0, RUN.botMult.length - 1)];
    const k = escaped ? 1 + RUN.escapeBonus : RUN.deathKeep;
    const coins = Math.round(this.bankedCoins * bm * k);
    const q = this.quota, raw = this.banked;
    const stars = escaped ? (raw >= q * 3 ? 3 : raw >= q * 2 ? 2 : raw >= q ? 1 : 0) : 0;
    const res = {
      map: this.map.id, diff: this.diff.id, bots: this.botsTotal, escaped, raw, quota: q, coins, stars,
      xp: Math.round(coins * 1 * this.diff.xpMult), items: this.stats.items, sneak: Math.round(this.stats.sneak),
      botsAlive: this.bots.filter((b) => b.alive).length, botsTotal: this.botsTotal, time: Math.round(this.t),
      botMult: bm, total: this.totalValue, line: this.pick(escaped ? TEXTS.escape : TEXTS.death),
      monster: this.jump ? this.jump.m.type : null,
    };
    Ambience.stop(); Heart.set(0);
    this.monsters.forEach((m) => m.voice.stop());
    setTimeout(() => this.o.onEnd(res), escaped ? 900 : 200);
  }

  // ---------------------------------------------------------------- HUD и управление
  hudInit() {
    const h = $("hud");
    h.hidden = false; h.style.opacity = "";
    $("hMap").textContent = `${this.map.name} · ${this.diff.name}`;
    $("hBag").innerHTML = Array.from({ length: this.slots }, (_, k) => `<i data-k="${k}"></i>`).join("");
    $("micBar").hidden = !this.o.mic;
    $("bLight").classList.toggle("on", false);
    $("bCrouch").classList.toggle("on", false);
    $("flash").className = "flash";
    $("vig").className = "vig";
    this.hudLoot();
    this.bindInput();
    // карточка в начале: монстры этой карты и совет
    const ms = [...new Set((this.map.monsters[this.diff.id] || []))];
    $("introCard").innerHTML = `<div class="ic-map">${this.map.name}</div><div class="ic-diff">${this.diff.name} · ботов: ${this.botsTotal}</div>
      <div class="ic-mon">${ms.map((t) => `<div><b>${MONSTERS[t].name}</b> — ${MONSTERS[t].desc}</div>`).join("")}</div>
      <div class="ic-tip">💡 ${this.pick(TEXTS.tips)}</div>`;
    $("introCard").hidden = false;
  }
  bindInput() {
    const look = $("look"), joy = $("joy"), knob = $("joyKnob");
    const st = this.inputState = { joyId: null, jx0: 0, jy0: 0, lookId: null, lx: 0, ly: 0 };
    const sens = (this.o.settings.sens || 1) * 0.0055;
    const onDown = (e) => {
      if (this.paused || this.ended) return;
      const x = e.clientX, y = e.clientY, W = innerWidth, H = innerHeight;
      if (st.joyId === null && x < W * 0.45 && y > H * 0.35) {
        st.joyId = e.pointerId; st.jx0 = x; st.jy0 = y;
        joy.style.left = x + "px"; joy.style.top = y + "px"; joy.classList.add("on");
        knob.style.transform = "translate(-50%,-50%)";
      } else if (st.lookId === null) { st.lookId = e.pointerId; st.lx = x; st.ly = y; }
      try { look.setPointerCapture(e.pointerId); } catch (er) { }
      e.preventDefault();
    };
    const onMove = (e) => {
      if (e.pointerId === st.joyId) {
        let dx = e.clientX - st.jx0, dy = e.clientY - st.jy0;
        const R = 56, d = Math.hypot(dx, dy);
        if (d > R) { dx = dx / d * R; dy = dy / d * R; }
        this.input.jx = dx / R; this.input.jy = -dy / R;
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      } else if (e.pointerId === st.lookId) {
        const dx = e.clientX - st.lx, dy = e.clientY - st.ly;
        st.lx = e.clientX; st.ly = e.clientY;
        this.input.lookX += dx * sens; this.input.lookY += dy * sens * (this.o.settings.invert ? -1 : 1);
      }
    };
    const onUp = (e) => {
      if (e.pointerId === st.joyId) { st.joyId = null; this.input.jx = 0; this.input.jy = 0; joy.classList.remove("on"); }
      if (e.pointerId === st.lookId) st.lookId = null;
    };
    look.onpointerdown = onDown; look.onpointermove = onMove; look.onpointerup = onUp; look.onpointercancel = onUp;
    const btn = (id, fn) => { const b = $(id); b.onpointerdown = (e) => { e.stopPropagation(); e.preventDefault(); if (!this.paused && !this.ended) fn(); }; };
    btn("bPick", () => this.tryPick());
    btn("bThrow", () => this.throwItem());
    btn("bCrouch", () => this.toggleCrouch());
    btn("bLight", () => this.toggleLight());
    btn("bLeave", () => this.leave());
    btn("bHide", () => this.toggleHide());
    btn("bRun", () => { this.input.run = !this.input.run; $("bRun").classList.toggle("on", this.input.run); });
    $("bPause").onclick = () => { if (!this.ended) this.o.onPause(); };
    this.keyDown = (e) => {
      const k = e.code;
      this.input.keys[k] = true;
      if (this.paused || this.ended) return;
      if (k === "KeyE") this.tryPick(); else if (k === "KeyQ") this.throwItem(); else if (k === "KeyC" || k === "ControlLeft") this.toggleCrouch(); else if (k === "KeyF") this.toggleLight(); else if (k === "KeyR") this.leave(); else if (k === "KeyH" || k === "Space") this.toggleHide();
      else if (k === "Escape") this.o.onPause();
    };
    this.keyUp = (e) => { this.input.keys[e.code] = false; };
    addEventListener("keydown", this.keyDown); addEventListener("keyup", this.keyUp);
    // мышь на компьютере: тянуть с зажатой кнопкой (как свайп)
  }
  unbind() {
    removeEventListener("keydown", this.keyDown); removeEventListener("keyup", this.keyUp);
    const look = $("look"); look.onpointerdown = look.onpointermove = look.onpointerup = look.onpointercancel = null;
    $("joy").classList.remove("on");
  }
  toggleCrouch() { this.player.crouch = !this.player.crouch; $("bCrouch").classList.toggle("on", this.player.crouch); SFX.tap(); if (this.player.crouch) { this.input.run = false; $("bRun").classList.remove("on"); } }
  toggleLight() {
    const p = this.player;
    if (p.hidden) { this.toastOnce("hidelight", "В укрытии фонарик выдаст тебя 🙈", 4); return; }
    if (!p.light && p.battery <= 0.02) { this.toastOnce("batt", "Батарейка села 🔋 Заряжается в лифте"); return; }
    p.light = !p.light; $("bLight").classList.toggle("on", p.light); SFX.flashlight();
  }
  nearItem() {
    const p = this.player;
    if (p.hidden) return null;
    let best = null, bd = 1e9;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (const it of this.items) {
      if (it.taken) continue;
      const dx = it.pos.x - p.pos.x, dz = it.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > 2.0) continue;
      const front = (dx * fx + dz * fz) / (d || 1);
      const score = d - front * 0.6;
      if (d < 1.25 || front > 0.5) if (score < bd) { bd = score; best = it; }
    }
    return best;
  }
  tryPick() {
    const p = this.player, it = this.nearItem();
    if (!it) return;
    if (p.bag.length >= this.slots) { this.toastOnce("full", "Рюкзак полон — неси в лифт 🛗", 3); SFX.error(); return; }
    if (it.claim && it.claim !== p && it.claim.item === it) { it.claim.item = null; it.claim.path = null; }
    this.takeItem(it, p);
    p.bag.push(it);
    SFX.pickup(); this.o.haptic("light");
    this.float(`${it.name} · ${fmt(it.value)} 🪙`);
    this.showHeld();
    this.hudBag();
    if (this.tut && this.tut.step === 1) this.tutNext();
  }
  showHeld() {
    const h = this.paws.hold;
    while (h.children.length) h.remove(h.children[0]);
    const it = this.player.bag[this.player.bag.length - 1];
    if (it) { const m = makeItem(it.shape, it.color, Math.min(it.tier, 3)); m.scale.setScalar(0.55); m.position.set(0, -0.04, 0); h.add(m); }
  }
  throwItem() {
    const p = this.player;
    if (p.hidden) return;
    if (!p.bag.length) { this.toastOnce("nothrow", "Нечего бросить. Брошенный предмет шумит и отвлекает монстра", 4); return; }
    const it = p.bag.pop();
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    it.taken = false; it.claim = null;
    it.mesh.position.set(p.pos.x + fx * 0.5, 0.9, p.pos.z + fz * 0.5);
    this.scene.add(it.mesh);
    this.flying = this.flying || [];
    this.flying.push({ it, vx: fx * 7.5, vz: fz * 7.5, vy: 2.6 + Math.max(0, -p.pitch) * 3 });
    SFX.throwIt(); this.stats.thrown++;
    this.showHeld(); this.hudBag();
    this.toastOnce("throw", "Брошенный предмет шумит там, где упадёт — монстр пойдёт туда", 30);
  }
  // ---------------------------------------------------------------- укрытия
  nearHide() {
    const p = this.player;
    if (p.hidden || p.inLift || !p.alive) return null;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best = null, bd = 1e9;
    for (const h of this.hides) {
      const dx = h.x - p.pos.x, dz = h.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > h.K.d / 2 + 1.2) continue;
      if (d > h.K.d / 2 + 0.55 && (dx * fx + dz * fz) / (d || 1) < 0.3) continue;   // издалека — только если смотришь на него
      if (d < bd) { bd = d; best = h; }
    }
    return best;
  }
  toggleHide() {
    const p = this.player;
    if (p.hidden) { this.exitHide(false); return; }
    const h = this.nearHide();
    if (!h) return;
    if (h.cool > 0) { this.toastOnce("hidecool", `${h.K.name} ещё скрипит — подожди ${Math.ceil(h.cool)} с`, 2); SFX.error(); return; }
    this.enterHide(h);
  }
  enterHide(h) {
    const p = this.player;
    p.hidden = h; p.hideT = HIDE_SEC; h.busy = true; h.session++; h.open(0.35);
    p.pos.set(h.front.x, 0, h.front.z); p.yaw = h.yaw; p.pitch = -0.05;
    p.crouch = false; $("bCrouch").classList.remove("on");
    this.input.run = false; $("bRun").classList.remove("on");
    if (p.light) { p.light = false; $("bLight").classList.remove("on"); }
    p.noise = 0;
    this.paws.group.visible = false;
    $("hideVig").className = "hidevig on " + h.kind;
    SFX.door(0.6, 0); this.o.haptic("medium");
    // кто видел, как ты залез, — придёт и проверит
    const saw = this.monsters.filter((m) => m.fade >= 1 && this.distTo(m.pos) < 18 && (m.seesPlayer || (m.state === "chase" && m.target === p && m.lost < 0.5)));
    for (const m of saw) m.knowsHide(h);
    if (saw.length) { this.toast(`😱 ${MONSTERS[saw[0].type].name} ${saw[0].type === "shade" ? "видела" : "видел"}, куда ты залез! Вылезай и беги!`); this.o.haptic("warning"); }
    else this.toastOnce("hide1", `🙈 Ты ${h.K.at}. Сиди тихо — через ${HIDE_SEC} с придётся вылезти`, 40);
    this.stats.hides = (this.stats.hides || 0) + 1;
  }
  exitHide(forced) {
    const p = this.player, h = p.hidden;
    if (!h) return;
    p.hidden = null; h.busy = false; h.cool = HIDE_COOL; h.open(0.35);
    for (const m of this.monsters) m.forgetHide(h);
    p.pos.set(h.front.x, 0, h.front.z); w_collide(this.world, p.pos);
    p.yaw = h.yaw;
    this.paws.group.visible = true;
    $("hideVig").className = "hidevig";
    if (!forced) { SFX.door(0.5, 0); this.o.haptic("light"); }
  }
  hideTick(dt) {
    const p = this.player;
    p.hideT -= dt;
    p.stamina = Math.min(1, p.stamina + dt * 0.25);   // отдышаться (плюс обычное восстановление)
    if (p.hideT <= 5 && p.hideT + dt > 5) this.toast("🦵 Лапки затекают… 5 секунд");
    if (p.hideT <= 0) { this.exitHide(false); this.toastOnce("hideout", "Пришлось вылезти — сидеть дольше 20 секунд нельзя", 30); }
  }
  // бриллиантовый рывок: насколько быстро бежит самый быстрый монстр, который гонится за тобой
  chaserSpeed() {
    const p = this.player;
    let v = 0;
    for (const m of this.monsters) {
      if (m.fade < 1) continue;
      const chasing = m.state === "chase" && m.target === p;
      const close = this.distTo(m.pos) < 9 && (m.state === "investigate" || m.state === "track");
      if (chasing || close) v = Math.max(v, m.topSpeed());
    }
    return v;
  }
  leave() {
    const p = this.player;
    if (!p.inLift || this.leaving) return;
    this.leaving = 1.6;
    SFX.liftDoors();
    $("bLeave").classList.add("busy");
  }
  float(text) {
    const el = document.createElement("div"); el.className = "float"; el.textContent = text;
    $("hud").appendChild(el); setTimeout(() => el.remove(), 1600);
  }
  toast(text) {
    const el = $("hToast"); el.textContent = text; el.classList.add("on");
    clearTimeout(this.toastTm); this.toastTm = setTimeout(() => el.classList.remove("on"), 2600);
  }
  hudLoot(bump) {
    const q = this.quota, b = this.banked, max = q * 3;
    $("hLootN").textContent = `${fmt(b)} / ${fmt(q)}`;
    $("hLootBar").style.width = clamp(b / max * 100, 0, 100) + "%";
    const stars = b >= q * 3 ? 3 : b >= q * 2 ? 2 : b >= q ? 1 : 0;
    $("hStars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    if (bump) { const e = $("hLoot"); e.classList.remove("bump"); void e.offsetWidth; e.classList.add("bump"); }
  }
  hudBag() {
    const p = this.player;
    [...$("hBag").children].forEach((el, k) => {
      const it = p.bag[k];
      el.className = it ? "t" + it.tier : "";
      el.textContent = it ? ["", "🥫", "📦", "📱", "🥈", "🥇", "💎"][it.tier] : "";
    });
    const w = p.bag.reduce((s, it) => s + it.weight, 0);
    $("hWeight").textContent = w > 2 ? (w > 5 ? "Тяжело — ты шумишь и медленнее" : "Тяжеловато") : "";
  }
  tutNext() { if (!this.tut) return; this.tut.step++; this.tut.t = 0; }
  tutTick(dt) {
    const T = this.tut; if (!T) return;
    T.t += dt;
    const steps = [
      "Левой половиной экрана — ходи, правой — смотри по сторонам",
      "Найди предмет и нажми ✋ «Взять»",
      "Отнеси добычу в лифт — там зелёный свет 🛗",
      "Бег — громко! Нажми 🤫, чтобы красться тихо",
      "Набери квоту и уезжай: кнопка «Уехать» в лифте",
    ];
    if (T.step === 0 && T.t > 6) this.tutNext();
    if (T.step === 2 && this.banked > 0) this.tutNext();
    if (T.step === 3 && (this.player.crouch || T.t > 12)) this.tutNext();
    if (T.step === 4 && T.t > 10) this.tutNext();
    const el = $("hTip");
    el.textContent = steps[T.step] || "";
    el.hidden = !steps[T.step] || this.intro > 0;
  }

  resize() {
    const W = innerWidth, H = innerHeight, a = W / H;
    this.camera.aspect = a;
    const hf = 82 * Math.PI / 180;
    this.camera.fov = clamp(2 * Math.atan(Math.tan(hf / 2) / a) * 180 / Math.PI, 58, 96);
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- кадр
  update(dt) {
    if (this.paused) return;
    this.t += dt;
    const p = this.player, w = this.world, I = this.input;
    if (this.intro > 0) { this.intro -= dt; if (this.intro <= 0) $("introCard").hidden = true; }
    // скример
    if (this.jump) { this.jumpTick(dt); return; }
    if (this.ended) { this.lampTick(dt); return; }
    // таймер
    this.timeLeft -= dt;
    if (!this.hunt && this.timeLeft <= RUN.huntSeconds) {
      this.hunt = true; SFX.huntStart(); this.toast("🩸 ОХОТА! Монстры знают, где ты. Беги к лифту!"); this.o.haptic("warning");
      $("vig").classList.add("hunt"); this.pingT = 0;
    }
    this.huntPing = false;
    if (this.hunt) { this.pingT -= dt; if (this.pingT <= 0) { this.pingT = 8; this.huntPing = true; SFX.ping(); } }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      if (p.inLift) { w.setLiftDoors(1); this.escape(); return; }
      // лифт уехал — из темноты выходит ближайший монстр
      let m = this.monsters[0], bd = 1e9;
      for (const mm of this.monsters) { const d = this.distTo(mm.pos); if (d < bd) { bd = d; m = mm; } }
      this.caught(m);
      return;
    }
    // взгляд
    const lk = (I.keys.ArrowLeft ? -1 : 0) + (I.keys.ArrowRight ? 1 : 0);
    p.yaw -= I.lookX + lk * dt * 2.2; p.pitch = clamp(p.pitch - I.lookY, -1.2, 1.1);
    I.lookX = 0; I.lookY = 0;
    if (p.hidden) {
      let d = p.yaw - p.hidden.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      p.yaw = p.hidden.yaw + clamp(d, -0.75, 0.75); p.pitch = clamp(p.pitch, -0.45, 0.35);
      this.hideTick(dt);
    }
    // движение
    let mx = I.jx, my = I.jy;
    if (I.keys.KeyW) my += 1; if (I.keys.KeyS) my -= 1; if (I.keys.KeyA) mx -= 1; if (I.keys.KeyD) mx += 1;
    if (p.hidden) { mx = 0; my = 0; }
    const m = Math.min(1, Math.hypot(mx, my));
    const wantRun = (I.run || I.keys.ShiftLeft || I.keys.ShiftRight || m > 0.97 && Math.hypot(I.jx, I.jy) > 0.97) && !p.crouch && m > 0.3;
    p.runCool -= dt;
    const running = wantRun && p.stamina > 0 && p.runCool <= 0;
    const chaser = this.diamond && running ? this.chaserSpeed() : 0;
    this.rushOn = chaser > 0;
    if (running) { p.stamina -= dt / (5.5 * (1 + this.perk.stamina)) * (this.rushOn ? RUSH.drain : 1); if (p.stamina <= 0) { p.stamina = 0; p.runCool = 1.8; this.toastOnce("tired", "Выдохся… отдышись", 10); } }
    else p.stamina = Math.min(1, p.stamina + dt * 0.22);
    const weight = p.bag.reduce((s, it) => s + it.weight, 0);
    const cell = w.cellOf(p.pos.x, p.pos.z);
    const wet = w.hz.water[cell];
    let sp = (p.crouch ? 1.25 : running ? 4.5 : 2.5) * (1 + this.perk.speed) * (1 - Math.min(0.35, weight * 0.04)) * (wet ? 0.7 : 1);
    if (this.rushOn) sp = Math.max(sp, chaser * RUSH.speed);   // 💎 рывок: быстрее преследователя
    if (m > 0.01) {
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      const vx = (fx * my + rx * mx) / Math.max(1, Math.hypot(mx, my)), vz = (fz * my + rz * mx) / Math.max(1, Math.hypot(mx, my));
      const step = sp * m * dt;
      p.pos.x += vx * step; p.pos.z += vz * step;
      w.collide(p.pos, 0.28, false);
      p.stepD += step; p.bob += step * 2.4;
      const len = p.crouch ? 0.6 : running ? 1.05 : 0.8;
      if (p.stepD > len) {
        p.stepD = 0;
        const gl = w.hz.glass[cell];
        let r = (p.crouch ? 0.9 : running ? 12 : 4.2) * (1 - this.perk.quiet) * (1 + weight * 0.08) * (wet ? 1.8 : 1) + (gl && !p.crouch ? 7 : gl ? 3 : 0);
        this.emit(p.pos.x, p.pos.z, r, p);
        SFX.step(wet ? "water" : gl ? "glass" : p.crouch ? "crouch" : running ? "run" : "walk", 1);
      }
      if (p.crouch) this.stats.sneak += dt;
    }
    p.cell = w.cellOf(p.pos.x, p.pos.z);
    p.inLift = p.cell === w.lift;
    // сирена
    if (p.cell !== p.lastCell) {
      if (w.hz.alarm[p.cell]) this.siren(p.cell);
      p.lastCell = p.cell;
    }
    for (const b of this.bots) if (b.alive && w.hz.alarm[b.cell] && b.lastAlarm !== b.cell) { b.lastAlarm = b.cell; this.siren(b.cell); } else if (b.alive && !w.hz.alarm[b.cell]) b.lastAlarm = -1;
    if (this.sirenT > 0) { this.sirenT -= dt; this.sirenBeep -= dt; if (this.sirenBeep <= 0) { this.sirenBeep = 0.5; this.emit(this.sirenX, this.sirenZ, 40, null); } }
    // лифт: сдать добычу, зарядить фонарик, уехать
    if (p.inLift) {
      if (p.bag.length) { this.bankItems(p.bag, p); p.bag = []; this.showHeld(); this.hudBag(); }
      p.battery = Math.min(1, p.battery + dt * 0.25);
    } else if (this.leaving) { this.leaving = 0; $("bLeave").classList.remove("busy"); }
    if (this.leaving > 0) {
      this.leaving -= dt;
      w.setLiftDoors(clamp(1 - this.leaving / 1.6, 0, 1));
      if (this.leaving <= 0) { w.setLiftDoors(1); this.escape(); return; }
    } else if (w.liftDoorT > 0) w.setLiftDoors(Math.max(0, w.liftDoorT - dt * 2));
    // фонарик
    if (p.light) { p.battery -= dt / (80 * (1 + this.perk.light)); if (p.battery <= 0) { p.battery = 0; p.light = false; $("bLight").classList.remove("on"); this.toast("Фонарик сел 🔋"); } }
    this.flash.intensity = p.light ? 34 * (0.6 + 0.4 * Math.min(1, p.battery * 3)) * (p.battery < 0.15 && Math.random() < 0.1 ? 0.2 : 1) : 0;
    this.paws.lens.material.color.set(p.light ? "#fff8d0" : "#555555");
    // микрофон
    if (this.o.mic && Mic.on) {
      this.micT = (this.micT || 0) - dt;
      const lvl = Mic.level();
      $("micLvl").style.width = Math.round(lvl * 100) + "%";
      if (this.micT <= 0 && lvl > 0.12) { this.micT = 0.25; this.emit(p.pos.x, p.pos.z, 3 + lvl * 24, p); }
    }
    // запах
    this.scentT -= dt;
    if (this.scentT <= 0) {
      this.scentT = 0.5;
      if (p.alive && !p.inLift && !p.hidden) this.scent.push({ x: p.pos.x, z: p.pos.z, t: this.t, src: p });
      for (const b of this.bots) if (b.alive && !b.inLift) this.scent.push({ x: b.pos.x, z: b.pos.z, t: this.t, src: b });
      while (this.scent.length && this.scent[0].t < this.t - 20) this.scent.shift();
    }
    // летящие предметы
    if (this.flying) for (let k = this.flying.length - 1; k >= 0; k--) {
      const f = this.flying[k], pos = f.it.mesh.position;
      f.vy -= 14 * dt;
      const nx = pos.x + f.vx * dt, nz = pos.z + f.vz * dt;
      if (w.solidCell(Math.floor(nx / CELL), Math.floor(pos.z / CELL))) f.vx *= -0.3; else pos.x = nx;
      if (w.solidCell(Math.floor(pos.x / CELL), Math.floor(nz / CELL))) f.vz *= -0.3; else pos.z = nz;
      pos.y += f.vy * dt;
      f.it.mesh.rotation.x += dt * 8;
      if (pos.y <= 0) {
        pos.y = 0; f.it.mesh.rotation.x = 0;
        f.it.cell = w.cellOf(pos.x, pos.z);
        const pp = { x: pos.x, z: pos.z }; w.collide(pp, 0.2, false); pos.x = pp.x; pos.z = pp.z;
        this.emit(pos.x, pos.z, 13, null);
        SFX.land(Math.max(0.2, 1 - this.distTo(pos) / 20), this.panOf(pos));
        this.flying.splice(k, 1);
      }
    }
    // монстры и боты
    for (const mm of this.monsters) mm.update(dt);
    for (const b of this.bots) b.update(dt);
    this.noises.length = 0;
    // двери
    for (const d of w.doors) {
      let near = false, who = null;
      const ents = [p, ...this.bots.filter((b) => b.alive), ...this.monsters];
      for (const e of ents) if (Math.hypot(e.pos.x - d.x, e.pos.z - d.z) < 1.9) { near = true; who = e; break; }
      const was = d.open;
      d.open = clamp(d.open + (near ? dt * 3 : -dt * 0.6), 0, 1);
      if (was < 0.05 && d.open >= 0.05) {
        this.emit(d.x, d.z, 8, who && (who.isPlayer || who instanceof Bot) ? who : null);
        const dd = this.distTo(d); if (dd < 20) SFX.door(Math.max(0.15, 1 - dd / 20), this.panOf(d));
      }
      d.inner.rotation.y = d.closed + d.open * 1.5;
    }
    for (const h of this.hides) h.tick(dt);
    this.itemsTick(dt);
    this.lampTick(dt);
    this.cameraTick(dt);
    this.hudTick(dt);
    this.tutTick(dt);
  }
  siren(cell) {
    const w = this.world;
    if ((this.sirenCool || -99) > this.t - 6) return;
    this.sirenCool = this.t; this.sirenT = 4; this.sirenBeep = 0; this.sirenX = w.cx(cell); this.sirenZ = w.cz(cell);
    SFX.alarm(Math.max(0.3, 1 - this.distTo({ x: this.sirenX, z: this.sirenZ }) / 30), this.panOf({ x: this.sirenX, z: this.sirenZ }));
    this.toastOnce("alarm", "🚨 Сирена! Её слышат все монстры", 5);
    this.o.haptic("warning");
  }
  itemsTick(dt) {
    for (const it of this.items) {
      if (it.taken) continue;
      it.ph += dt * 2;
      it.mesh.position.y = 0.04 + Math.sin(it.ph) * 0.03;
      it.mesh.rotation.y += dt * 0.6;
      if (it.mesh.userData.glow) it.mesh.userData.glow.material.opacity = 0.35 + 0.3 * Math.sin(it.ph * 1.7);
    }
  }
  lampTick(dt) {
    const w = this.world, p = this.player, t = this.t;
    const c = new THREE.Color();
    // мигание — только у мигающих ламп и при охоте
    w.lamps.forEach((l, k) => {
      if (!l.flicker && !l.alarm && !this.hunt && !l.wasHunt) return;
      const v = w.lampLevel(l, t, this.hunt);
      l.level = v;
      c.copy(l.alarm ? new THREE.Color("#ff2a2a") : w.lampColor).multiplyScalar(0.15 + 0.85 * v);
      w.lampMesh.setColorAt(k, c);
      l.wasHunt = this.hunt;
    });
    if (w.lampMesh.instanceColor) w.lampMesh.instanceColor.needsUpdate = true;
    // настоящий свет — от 4 ближайших ламп
    this.poolT = (this.poolT || 0) - dt;
    if (this.poolT <= 0) {
      this.poolT = 0.25;
      const near = w.lamps.filter((l) => !l.dead).map((l) => ({ l, d: Math.hypot(l.x - p.pos.x, l.z - p.pos.z) })).filter((o) => o.d < 22).sort((a, b) => a.d - b.d).slice(0, 4);
      this.pool.forEach((s, k) => {
        const o = near[k];
        if (!o) { s.lamp = null; return; }
        if (s.lamp !== o.l) { s.lamp = o.l; s.l.position.set(o.l.x, 2.75, o.l.z); s.l.color.set(o.l.alarm ? "#ff3030" : w.lampColor); }
      });
    }
    for (const s of this.pool) {
      const v = s.lamp ? (s.lamp.flicker || s.lamp.alarm || this.hunt ? w.lampLevel(s.lamp, t, this.hunt) : 1) : 0;
      s.cur += (v - s.cur) * Math.min(1, dt * 20);
      s.l.intensity = s.cur * (6 + 14 * (this.map.light.lamps || 0.6));
    }
    // лифт
    w.liftLight.color.set(this.hunt ? "#ff4040" : "#7dffb0");
    w.liftLight.intensity = 10 * (this.hunt ? 0.6 + 0.4 * Math.sin(t * 6) : 1);
    w.liftLampMesh.material.color.set(this.hunt ? "#ff4040" : "#7dffb0");
  }
  cameraTick(dt) {
    const p = this.player, cam = this.camera;
    if (p.hidden) {
      const c = p.hidden.cam;
      cam.position.set(c.x, c.y + Math.sin(this.t * 1.7) * 0.006, c.z);
      cam.rotation.set(p.pitch, p.yaw, 0);
      cam.updateMatrixWorld();
      this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this.pv);
      return;
    }
    const eye = p.crouch ? 0.5 : 0.82;
    p.eye = p.eye === undefined ? eye : p.eye + (eye - p.eye) * Math.min(1, dt * 10);
    cam.position.set(p.pos.x, p.eye + Math.sin(p.bob) * 0.035, p.pos.z);
    cam.rotation.set(p.pitch, p.yaw, Math.sin(p.bob * 0.5) * 0.008);
    // лапки качаются в такт шагам
    const pw = this.paws;
    pw.L.position.y = -0.45 + Math.sin(p.bob) * 0.025; pw.R.position.y = -0.43 + Math.cos(p.bob) * 0.025;
    pw.R.rotation.x = p.light ? 0.15 : 0;
    cam.updateMatrixWorld();
    this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pv);
  }
  hudTick(dt) {
    const p = this.player, w = this.world;
    const tl = Math.ceil(this.timeLeft), mm = Math.floor(tl / 60), ss = tl % 60;
    $("hTime").textContent = `${mm}:${String(ss).padStart(2, "0")}`;
    $("hTime").classList.toggle("hunt", this.hunt);
    $("hStam").style.width = Math.round(p.stamina * 100) + "%";
    $("hBatt").style.width = Math.round(p.battery * 100) + "%";
    // шум
    p.noise = Math.max(0, p.noise - dt * 10);
    const nv = clamp(p.noise / 14, 0, 1);
    $("hNoise").style.width = Math.round(nv * 100) + "%";
    $("hNoise").className = nv > 0.6 ? "hi" : nv > 0.25 ? "mid" : "";
    // монстр слышит / видит
    const seen = this.monsters.some((m) => m.seesPlayer), heard = this.monsters.some((m) => m.heardPlayer > 0);
    const st = $("hStatus");
    const hunted = p.hidden && this.monsters.some((m) => m.knows === p.hidden);
    st.textContent = p.hidden ? (hunted ? `😱 Он знает, где ты! · ${Math.ceil(p.hideT)} с` : `🙈 Ты ${p.hidden.K.at} · ${Math.ceil(p.hideT)} с`)
      : this.rushOn ? "💎 РЫВОК — ты быстрее монстра!" : seen ? "👁 ОН ТЕБЯ ВИДИТ — БЕГИ" : heard ? "👂 Тебя услышали…" : p.crouch ? "🤫 Крадёшься" : "";
    st.className = p.hidden ? (hunted ? "seen" : "hide") : this.rushOn ? "rush" : seen ? "seen" : heard ? "heard" : "";
    $("vig").classList.toggle("seen", seen);
    // сердце: монстр близко
    let k = 0;
    for (const m of this.monsters) {
      const d = this.distTo(m.pos);
      let v = Math.max(0, 1 - d / 15);
      if (!w.los(p.pos.x, p.pos.z, m.pos.x, m.pos.z)) v *= 0.6;
      if ((m.state === "chase" && m.target === p) || (m.state === "door" && p.inLift)) v = Math.max(v, 0.9);
      k = Math.max(k, v * m.fade);
    }
    Heart.set(k); Heart.tick(dt);
    // чутьё (перк): контур монстра сквозь стены
    if (this.perk.sense > 0) for (const m of this.monsters) {
      const show = this.distTo(m.pos) < this.perk.sense;
      if (show && !m.senseOn) { m.model.group.traverse((o) => { if (o.material) { o.userData.dt = o.material.depthTest; o.material = o.material.clone(); o.material.depthTest = false; o.renderOrder = 10; } }); m.senseOn = true; }
      else if (!show && m.senseOn) { m.model.group.traverse((o) => { if (o.material && o.userData.dt !== undefined) o.material.depthTest = true; }); m.senseOn = false; }
    }
    // кнопки
    const it = this.nearItem();
    const bp = $("bPick");
    bp.hidden = !it;
    if (it) bp.innerHTML = `✋<small>${it.name}<br>${fmt(it.value)} 🪙</small>`;
    $("bThrow").hidden = !p.bag.length || !!p.hidden;
    const hs = p.hidden || this.nearHide(), bh = $("bHide");
    bh.hidden = !hs || !!it;
    if (hs) {
      const html = p.hidden ? `🚪<small>Вылезти<br>${Math.ceil(p.hideT)} с</small>` : hs.cool > 0 ? `⏳<small>${hs.K.name}<br>${Math.ceil(hs.cool)} с</small>` : `🙈<small>Спрятаться<br>${hs.K.into}</small>`;
      if (bh.dataset.h !== html) { bh.innerHTML = html; bh.dataset.h = html; }
      bh.classList.toggle("in", !!p.hidden);
    }
    $("bLeave").hidden = !p.inLift;
    // стрелка к лифту
    const dx = w.liftPos.x - p.pos.x, dz = w.liftPos.z - p.pos.z, d = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz) - Math.atan2(-Math.sin(p.yaw), -Math.cos(p.yaw));
    const arrow = $("hLift");
    arrow.hidden = p.inLift || this.diff.id === "nightmare" && !this.hunt;
    arrow.querySelector("i").style.transform = `rotate(${-ang}rad)`;
    arrow.querySelector("b").textContent = Math.round(d) + " м";
  }
  jumpTick(dt) {
    const J = this.jump, m = J.m, cam = this.camera, p = this.player;
    J.t += dt;
    if (J.t < dt * 1.5) {
      // монстр прямо перед лицом
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      m.pos.set(p.pos.x + fx * (0.75 + m.model.faceZ), 0, p.pos.z + fz * (0.75 + m.model.faceZ));
      m.yaw = p.yaw; m.model.group.rotation.y = p.yaw;
      m.model.group.scale.set(1, 1, 1); m.fade = 1;
      if (m.model.segs) m.model.segs.forEach((s, k) => s.o.position.set(0, 0, -k * 0.3));
    }
    const head = new THREE.Vector3(); m.model.head.getWorldPosition(head);
    const k = Math.min(1, J.t / 0.25);
    m.model.scare(k);
    const want = Math.atan2(head.y - cam.position.y, Math.hypot(head.x - cam.position.x, head.z - cam.position.z));
    p.pitch += (want - p.pitch) * Math.min(1, dt * 14);
    const sh = J.t < 1.2 ? (1.2 - J.t) * 0.06 : 0;
    cam.position.set(p.pos.x + (Math.random() - 0.5) * sh, 0.8 + (Math.random() - 0.5) * sh, p.pos.z);
    cam.rotation.set(p.pitch + (Math.random() - 0.5) * sh, p.yaw + (Math.random() - 0.5) * sh, 0);
    this.paws.group.visible = false;
    m.model.update(dt, 0, "chase", this.t);
    if (J.t > 1.5 && !J.black) { J.black = true; $("flash").className = "flash black on"; }
    if (J.t > 1.9 && !this.ended) this.finish(false);
  }
  render(renderer) { renderer.render(this.scene, this.camera); }
  dispose() {
    this.unbind();
    for (const m of this.monsters) m.dispose();
    for (const b of this.bots) b.dispose();
    Ambience.stopAllVoices(); Heart.set(0);
    this.scene.traverse((o) => { if (o.geometry && o.geometry.dispose && !o.geometry.parameters) o.geometry.dispose(); });
    $("hud").hidden = true; $("introCard").hidden = true; $("hTip").hidden = true;
    $("flash").className = "flash"; $("vig").className = "vig"; $("hideVig").className = "hidevig";
    for (const h of this.hides) this.scene.remove(h.group);
    clearTimeout(this.toastTm); $("hToast").classList.remove("on");
    document.querySelectorAll("#hud .float").forEach((e) => e.remove());
  }
}
