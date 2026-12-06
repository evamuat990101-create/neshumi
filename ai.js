// Поведение монстров и ботов-напарников.
import * as THREE from "./three.module.min.js";
import { makeMonster, makeCritter, textSprite, RARITY_COLOR } from "./models.js";
import { SFX, MonsterVoice } from "./audio.js";

// скорости (м/с): дозор, проверка шума, погоня; зрение (м); слух (множитель)
const TYPES = {
  stalker: { sp: [1.9, 2.8, 4.25], sight: 15, hear: 1.0, fov: 0.35 },
  listener: { sp: [1.5, 2.7, 5.6], sight: 0, hear: 1.9, fov: 1 },
  hound: { sp: [2.2, 3.3, 4.4], sight: 7, hear: 1.0, fov: 0.2 },
  statue: { sp: [3.2, 4.6, 6.2], sight: 22, hear: 1.0, fov: -1 },
  crawler: { sp: [2.4, 3.5, 5.3], sight: 11, hear: 0.9, fov: 0.2 },
  shade: { sp: [1.6, 2.2, 2.9], sight: 9, hear: 1.3, fov: 0.0 },
};
const V = new THREE.Vector3();

// движение по пути из клеток; возвращает false, когда путь кончился
function follow(e, dt, speed, w, forMonster) {
  if (!e.path || e.pi >= e.path.length) return false;
  const last = e.pi === e.path.length - 1;
  const c = e.path[e.pi];
  let tx = w.cx(c), tz = w.cz(c);
  if (last && e.goal) { tx = e.goal.x; tz = e.goal.z; }
  const dx = tx - e.pos.x, dz = tz - e.pos.z, d = Math.hypot(dx, dz);
  if (d < (last ? 0.3 : 0.7)) {
    e.pi++;
    // срезаем углы: следующая точка видна с запасом по бокам — идём сразу к ней
    while (e.pi + 1 < e.path.length) {
      const nx = w.cx(e.path[e.pi + 1]), nz = w.cz(e.path[e.pi + 1]);
      if (clear(w, e.pos.x, e.pos.z, nx, nz, e.r + 0.15)) e.pi++; else break;
    }
    return e.pi < e.path.length;
  }
  const step = Math.min(d, speed * dt);
  e.pos.x += dx / d * step; e.pos.z += dz / d * step;
  e.dirx = dx / d; e.dirz = dz / d;
  return true;
}
function clear(w, ax, az, bx, bz, r) {
  const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz) || 1, px = -dz / d * r, pz = dx / d * r;
  return w.los(ax + px, az + pz, bx + px, bz + pz) && w.los(ax - px, az - pz, bx - px, bz - pz) && noBlocked(w, ax, az, bx, bz);
}
function noBlocked(w, ax, az, bx, bz) {   // по пути нет клеток с мебелью в центре
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.75);
  for (let k = 1; k < n; k++) { const i = w.cellOf(ax + (bx - ax) * k / n, az + (bz - az) * k / n); if (i < 0 || w.g[i] !== 1) return false; }
  return true;
}
function face(e, dt, k = 8) {
  if (e.dirx === undefined) return;
  const want = Math.atan2(e.dirx, e.dirz);
  let d = want - e.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  e.yaw += d * Math.min(1, dt * k);
}

// ---------------------------------------------------------------- монстр
export class Monster {
  constructor(run, type, cell, diff, k) {
    this.run = run; this.type = type; this.T = TYPES[type];
    this.model = makeMonster(type);
    this.model.group.position.set(run.world.cx(cell), 0, run.world.cz(cell));
    run.scene.add(this.model.group);
    this.pos = this.model.group.position;
    this.yaw = Math.random() * Math.PI * 2;
    this.r = type === "hound" || type === "crawler" ? 0.45 : 0.4;
    this.spd = diff.monsterSpeed; this.hearK = diff.hearing; this.sightK = diff.sight;
    // активность: чем сложнее, тем чаще бродит рядом, дольше ищет и чаще заглядывает в укрытия
    this.act = diff.activity || 1; this.findK = diff.findChance ?? 0.35;
    this.knows = null; this.checkSpot = null; this.peek = 0; this.peekSpot = null; this.seenSpots = new Map(); this.spotT = new Map();
    this.state = "patrol"; this.stateT = 0; this.path = null; this.pi = 0; this.goal = null; this.repath = 0;
    this.target = null; this.lastSeen = null; this.lost = 0; this.idleT = 1 + k * 2;
    this.stun = 0; this.flee = 0; this.tpCool = 4; this.fade = 1; this.feed = 0;
    this.observed = false; this.poseK = 0; this.stepT = 0; this.speedNow = 0;
    this.heardPlayer = 0; this.seesPlayer = false; this.trail = null;
    this.voice = new MonsterVoice(type);
    this.stuckT = 0; this.lastPos = this.pos.clone();
    if (this.model.segs) { this.hist = []; for (let i = 0; i < 60; i++) this.hist.push(this.pos.clone()); }
  }
  get cell() { return this.run.world.cellOf(this.pos.x, this.pos.z); }
  topSpeed() { return Math.max(this.speedNow, this.T.sp[2] * this.spd * (this.run.hunt ? 1.2 : 1)); }
  // видел, как игрок залез в укрытие, — идёт прямо туда
  knowsHide(h) { this.knows = h; this.checkSpot = h; this.target = null; this.setGoal(h.front.x, h.front.z, "investigate"); this.lunge = 0; }
  // цель заскочила в лифт: монстр добегает до самых дверей (внутрь ему нельзя) и ждёт, не выйдет ли
  toLiftDoor() {
    const w = this.run.world, [dx, dz] = w.liftDir, k = this.type === "hound" ? 2.75 : 2.2;   // у Нюхача длинная морда — не просунуть сквозь створки
    const x = w.liftPos.x + dx * k, z = w.liftPos.z + dz * k;
    if (Math.hypot(x - this.pos.x, z - this.pos.z) > 16) return false;
    this.setGoal(x, z, "door");
    if (!this.goal) return false;
    this.target = null; this.doorT = 0; return true;
  }
  forgetHide(h) { if (this.knows === h) this.knows = null; if (this.checkSpot === h) this.checkSpot = null; }
  // заглянуть в укрытие
  startPeek(h) {
    const run = this.run;
    this.peek = 1.1; this.peekSpot = h; this.checkSpot = null;
    this.seenSpots.set(h, h.session); this.spotT.set(h, run.t);
    this.dirx = h.x - this.pos.x; this.dirz = h.z - this.pos.z;
    const l = Math.hypot(this.dirx, this.dirz) || 1; this.dirx /= l; this.dirz /= l;
    h.open(1.0);
    if (run.player.hidden === h) { const v = document.getElementById("hideVig"); if (v) v.classList.add("open"); }   // дверцы распахнулись — ты видишь его прямо перед собой
    SFX.door(Math.max(0.15, 1 - run.distTo(this.pos) / 20), run.panOf(this.pos));
  }
  endPeek() {
    const run = this.run, h = this.peekSpot, p = run.player;
    this.peekSpot = null;
    const v = document.getElementById("hideVig"); if (v) v.classList.remove("open");
    if (!h || p.hidden !== h || !p.alive) return;
    const k = this.findK * (run.hunt ? 1.4 : 1) * (this.type === "hound" ? 1.3 : 1);
    if (this.knows === h || Math.random() < k) { this.knows = null; this.catch(p, true); }
    else { run.toast("😮‍💨 Пронесло! Он заглянул и не заметил"); run.o.haptic("success"); this.state = "search"; this.stateT = 0; }
  }
  // ближайшее укрытие, куда стоит заглянуть после потери следа
  spotToCheck() {
    const run = this.run, p = run.player, R = 4 + 5 * this.act;
    let best = null, bd = R;
    for (const h of run.hides) {
      if (run.t - (this.spotT.get(h) ?? -99) < 25) continue;
      const d = Math.hypot(h.front.x - this.pos.x, h.front.z - this.pos.z);
      if (d < bd) { bd = d; best = h; }
    }
    if (!best) return null;
    const chance = Math.min(0.55, 0.2 + 0.35 * (this.act - 0.85) / 0.55) + (p.hidden === best ? 0.3 : 0);
    this.spotT.set(best, run.t);
    return Math.random() < chance ? best : null;
  }
  setGoal(x, z, state) {
    const w = this.run.world;
    this.goal = { x, z }; this.state = state; this.stateT = 0;
    this.path = w.path(this.cell, w.cellOf(x, z), true); this.pi = 1;
    this.repath = 0.6;
    if (!this.path) this.goal = null;
  }
  // кого монстр видит прямо сейчас
  look() {
    const run = this.run, w = run.world, T = this.T;
    if (!T.sight || this.type === "statue" && this.observed) return null;
    let best = null, bd = 1e9;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    for (const e of run.targets()) {
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.hypot(dx, dz);
      let range = T.sight * this.sightK;
      const ci = w.cellOf(e.pos.x, e.pos.z);
      const lit = Math.max(w.lit[ci] || 0, e.isPlayer && run.player.light ? 1 : 0);
      if (lit < 0.3) range *= 0.55;
      if (e.crouch) range *= 0.7;
      if (run.hunt) range *= 1.3;
      if (d > range) continue;
      if (d > 2.5 && T.fov > -1 && (dx * fx + dz * fz) / (d || 1) < T.fov) continue;
      if (!w.los(this.pos.x, this.pos.z, e.pos.x, e.pos.z)) continue;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  // самый «интересный» шум за этот кадр
  listen() {
    const run = this.run, w = run.world;
    let best = null, bv = 0;
    for (const n of run.noises) {
      const d = Math.hypot(n.x - this.pos.x, n.z - this.pos.z);
      let r = n.r * this.T.hear * this.hearK * (run.hunt ? 1.25 : 1);
      if (!w.los(this.pos.x, this.pos.z, n.x, n.z)) r *= 0.6;
      const v = r - d;
      if (v > 0 && v > bv) { bv = v; best = n; }
    }
    return best;
  }
  update(dt) {
    const run = this.run, w = run.world, T = this.T;
    let speed = 0, mode = this.state;
    const hunt = run.hunt ? 1.2 : 1;
    this.tpCool -= dt; this.repath -= dt;
    if (this.type === "statue") this.observed = run.isObserved(this);
    if (this.peek > 0) { this.peek -= dt; if (this.peek <= 0) this.endPeek(); this.finish(dt, 0, "search"); return; }
    // дошёл до укрытия (проверить специально или просто проходил мимо занятого)
    const ph = run.player.hidden;
    if (this.fade >= 1 && this.feed <= 0 && this.stun <= 0 && !(this.type === "statue" && this.observed)) {
      const cs = this.checkSpot;
      if (cs && Math.hypot(cs.front.x - this.pos.x, cs.front.z - this.pos.z) < 1.0) { this.startPeek(cs); this.finish(dt, 0, "search"); return; }
      if (ph && this.seenSpots.get(ph) !== ph.session && Math.hypot(ph.front.x - this.pos.x, ph.front.z - this.pos.z) < 1.1) { this.startPeek(ph); this.finish(dt, 0, "search"); return; }
    }
    if (this.feed > 0) { this.feed -= dt; mode = "feed"; this.finish(dt, 0, mode); return; }
    // фонарик: Сороконог глохнет, Тень уходит
    if (this.type === "crawler" && this.stun <= 0 && this.flee <= 0 && run.inBeam(this.pos, 13)) { this.stun = 1.6; this.flee = 2.6; SFX.stun(run.panOf(this.pos)); run.toastOnce("stun", "Сороконог ослеплён! 🔦"); }
    if (this.type === "shade" && this.fade >= 1 && this.tpCool < 2.5 && (run.inBeam(this.pos, 11) || (w.lit[this.cell] || 0) > 0.55)) this.teleport(this.darkCellAway(), true);
    if (this.stun > 0) { this.stun -= dt; this.finish(dt, 0, "stun"); return; }
    if (this.fade < 1) { this.fadeStep(dt); this.finish(dt, 0, mode); return; }
    if (this.flee > 0) {
      this.flee -= dt;
      if (this.state !== "flee") { const c = w.farthestFrom(run.player.cell, true); this.setGoal(w.cx(c), w.cz(c), "flee"); }
      speed = T.sp[2] * this.spd * 0.8;
      if (!follow(this, dt, speed, w, true)) this.flee = 0;
      this.finish(dt, speed, "flee"); return;
    }
    if (this.state === "flee") this.state = "patrol";

    // восприятие
    const seen = this.look();
    this.seesPlayer = !!(seen && seen.isPlayer);
    if (seen) {
      if (this.state !== "chase") { run.onSpotted(this, seen); if (this.type === "listener") { } }
      this.state = "chase"; this.target = seen; this.lastSeen = { x: seen.pos.x, z: seen.pos.z }; this.lost = 0;
    } else {
      const heard = this.listen();
      if (heard && this.state !== "chase" && this.state !== "door") {
        if (heard.src === run.player) this.heardPlayer = 2.5;
        if (this.type === "shade" && this.tpCool <= 0 && Math.hypot(heard.x - this.pos.x, heard.z - this.pos.z) > 9) this.teleport(this.darkCellNear(heard.x, heard.z), false);
        else {
          const lunge = this.type === "listener" && Math.hypot(heard.x - this.pos.x, heard.z - this.pos.z) < 9 && heard.r >= 5;
          if (!this.goal || this.state !== "investigate" || Math.hypot(heard.x - this.goal.x, heard.z - this.goal.z) > 2) this.setGoal(heard.x, heard.z, "investigate");
          this.lunge = lunge ? 1.6 : 0;
        }
      } else if (heard && this.state === "chase" && this.target && this.lost > 0) {
        this.lastSeen = { x: heard.x, z: heard.z };
      }
    }
    this.heardPlayer -= dt;
    // охота: монстр знает, где ты (пинг каждые 8 с)
    if (run.huntPing && this.state !== "chase" && run.player.alive && !run.player.inLift) { this.setGoal(run.player.pos.x, run.player.pos.z, "investigate"); if (ph) this.checkSpot = ph; }

    // Гипсовый: пока на него смотрят — не двигается
    if (this.type === "statue" && this.observed) { this.finish(dt, 0, "frozen"); return; }

    if (this.state === "chase" && this.target && this.target.hidden && this.knows === this.target.hidden) this.knowsHide(this.knows);
    if (this.state === "chase") {
      const tg = this.target;
      if (tg && tg.alive && tg.inLift && this.toLiftDoor()) { }
      else if (!tg || !tg.alive || tg.inLift) { this.state = "search"; this.stateT = 0; this.target = null; }
      else {
        if (!seen) this.lost += dt;
        if (this.lost > (this.type === "hound" ? 2.5 : 1.6) * this.act) { this.setGoal(this.lastSeen.x, this.lastSeen.z, "investigate"); }
        else {
          speed = T.sp[2] * this.spd * hunt;
          const d = Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
          if (seen && d < 7 && clear(w, this.pos.x, this.pos.z, tg.pos.x, tg.pos.z, this.r)) {
            this.dirx = (tg.pos.x - this.pos.x) / (d || 1); this.dirz = (tg.pos.z - this.pos.z) / (d || 1);
            const st = Math.min(d, speed * dt);
            this.pos.x += this.dirx * st; this.pos.z += this.dirz * st;
          } else {
            if (this.repath <= 0 || !this.path) { const gx = tg.hidden ? this.lastSeen.x : tg.pos.x, gz = tg.hidden ? this.lastSeen.z : tg.pos.z; this.goal = { x: gx, z: gz }; this.path = w.path(this.cell, w.cellOf(gx, gz), true); this.pi = 1; this.repath = 0.5; }
            follow(this, dt, speed, w, true);
          }
          if (d < 0.95 + this.r * 0.5 && (seen || d < 0.8)) this.catch(tg);
        }
      }
    }
    if (this.state === "door") {
      const sp = T.sp[2] * this.spd * hunt;
      if (follow(this, dt, sp, w, true)) speed = sp;
      else {   // у самых дверей: смотрит в лифт и ждёт
        this.dirx = w.liftPos.x - this.pos.x; this.dirz = w.liftPos.z - this.pos.z;
        const l = Math.hypot(this.dirx, this.dirz) || 1; this.dirx /= l; this.dirz /= l;
        if (!this.doorT && run.player.inLift && !run.leaving) run.toastOnce("door", "😱 Он у самых дверей — уезжай!", 8);
        this.doorT += dt;
        if (this.doorT > 2.5 * this.act) { this.state = "search"; this.stateT = 0; this.goal = null; this.path = null; }
      }
      for (const e of run.targets()) if (Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 0.9) this.catch(e);
    }
    if (this.state === "investigate") {
      speed = (this.lunge > 0 ? T.sp[2] : T.sp[1]) * this.spd * hunt;
      this.lunge -= dt;
      if (!follow(this, dt, speed, w, true)) {
        this.state = this.type === "listener" ? "listen" : "search"; this.stateT = 0;
        if (this.checkSpot) { const cs = this.checkSpot; if (Math.hypot(cs.front.x - this.pos.x, cs.front.z - this.pos.z) < 2) this.startPeek(cs); else this.checkSpot = null; }
        else { const h = this.spotToCheck(); if (h) { this.setGoal(h.front.x, h.front.z, "investigate"); this.checkSpot = h; } }
      }
      // наткнулся на кого-то по пути — ловит
      for (const e of run.targets()) if (Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 0.9) this.catch(e);
    }
    if (this.state === "search" || this.state === "listen") {
      this.stateT += dt;
      this.yaw += Math.sin(run.t * 1.5) * dt * 1.2;
      if (this.stateT > (this.state === "listen" ? 3 : 4) * this.act) { this.state = "patrol"; this.goal = null; this.path = null; }
    }
    if (this.state === "patrol") {
      // Нюхач идёт по свежему следу
      if (this.type === "hound") {
        const s = run.sniff(this.pos, this.trail);
        if (s) { this.trail = s; this.setGoal(s.x, s.z, "track"); this.state = "track"; }
      }
      if (this.state === "patrol") {
        if (!this.path || this.pi >= this.path.length) {
          this.idleT -= dt;
          if (this.idleT <= 0) {
            const pc = run.player.cell;
            // в дозоре монстр чаще бродит в стороне игрока (но не точно к нему)
            const c = Math.random() < Math.min(0.8, 0.5 * this.act) ? w.randomNear(pc, Math.round(7 - 2 * this.act), this.cell) : w.randomFloor(Math.random, 3);
            this.setGoal(w.cx(c), w.cz(c), "patrol");
            this.idleT = (0.6 + Math.random() * 1.6) / this.act;
          }
        } else { speed = T.sp[0] * this.spd * hunt; follow(this, dt, speed, w, true); }
      }
    }
    if (this.state === "track") {
      speed = T.sp[1] * this.spd * hunt;
      if (!follow(this, dt, speed, w, true)) {
        const s = run.sniff(this.pos, this.trail);
        if (s) { this.trail = s; this.setGoal(s.x, s.z, "track"); this.state = "track"; } else { this.state = "search"; this.stateT = 0; this.trail = null; }
      }
      for (const e of run.targets()) if (Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 0.9) this.catch(e);
    }
    // застрял — новый путь
    this.stuckT += dt;
    if (this.stuckT > 1.2) {
      if (speed > 0.5 && this.pos.distanceTo(this.lastPos) < 0.3) { this.path = null; this.goal = null; if (this.state !== "chase") this.state = "patrol"; this.idleT = 0; }
      this.lastPos.copy(this.pos); this.stuckT = 0;
    }
    this.finish(dt, speed, this.state === "door" ? "chase" : this.state);
  }
  finish(dt, speed, mode) {
    const run = this.run, w = run.world;
    w.collide(this.pos, this.r, true);
    const hot = this.state === "chase" || this.state === "door";
    face(this, dt, hot ? 10 : 5);
    this.model.group.rotation.y = this.yaw;
    this.speedNow = speed;
    if (this.type === "statue") {
      // меняет позу, пока никто не видит
      if (!this.observed && speed > 0.1) { this.poseK += dt; if (this.poseK > 0.5) { this.model.pose(Math.random() * 5 | 0); this.poseK = 0; } }
    } else this.model.update(dt, speed, mode, run.t);
    if (this.model.segs) {   // Сороконог: сегменты идут по следу головы
      if (speed > 0.01) { this.hist.unshift(this.pos.clone()); if (this.hist.length > 80) this.hist.pop(); }
      let acc = 0, hi = 0;
      this.model.segs.forEach((s, k) => {
        if (k === 0) { s.o.position.set(0, 0, 0); s.o.rotation.y = 0; return; }
        const want = k * 0.36;
        while (hi < this.hist.length - 1 && acc < want) { acc += this.hist[hi].distanceTo(this.hist[hi + 1]); hi++; }
        const p = this.hist[Math.min(hi, this.hist.length - 1)];
        // в локальных координатах группы
        V.set(p.x - this.pos.x, 0, p.z - this.pos.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.yaw);
        if (V.length() < k * 0.2) V.set(0, 0, -k * 0.36);
        s.o.position.set(V.x, Math.sin(run.t * 9 + k) * 0.03, V.z);
      });
    }
    // шаги и голос
    const d = run.distTo(this.pos);
    if (speed > 0.3 && this.type !== "shade" && this.type !== "crawler") {
      this.stepT -= dt * speed;
      if (this.stepT <= 0) { this.stepT = this.type === "hound" ? 0.9 : 1.3; if (d < 22) SFX.thud(Math.max(0, 1 - d / 22) * (this.type === "statue" ? 0.6 : 0.8), run.panOf(this.pos)); }
    }
    const vis = w.los(run.player.pos.x, run.player.pos.z, this.pos.x, this.pos.z) ? 1 : 0.45;
    const loud = (this.type === "statue" ? (speed > 0.1 ? 0.25 : 0) : hot ? 0.55 : 0.3) * vis * Math.max(0, 1 - d / 24) ** 1.5 * this.fade;
    this.voice.set(loud, run.panOf(this.pos), hot);
  }
  catch(e, fromHide) {
    const run = this.run;
    if (!e.alive || e.inLift || this.fade < 1) return;
    if (e.hidden && !fromHide) return;
    if (e.isPlayer) run.caught(this);
    else { e.die(this); this.feed = 3.2; this.state = "patrol"; this.target = null; this.path = null; }
  }
  // Тень: исчезает и появляется в тёмном месте
  teleport(cell, away) {
    if (cell == null || cell < 0) return;
    const run = this.run;
    this.fadeTo = cell; this.fadeDir = -1; this.tpCool = away ? 4 : 7;
    SFX.teleport(Math.max(0, 1 - run.distTo(this.pos) / 25), run.panOf(this.pos));
    this.fade = 0.999;
  }
  fadeStep(dt) {
    const run = this.run, w = run.world;
    this.fade += this.fadeDir * dt * 2;
    if (this.fadeDir < 0 && this.fade <= 0) {
      this.fade = 0; this.fadeDir = 1;
      this.pos.set(w.cx(this.fadeTo), 0, w.cz(this.fadeTo));
      this.state = "search"; this.stateT = 0; this.path = null;
    }
    if (this.fadeDir > 0 && this.fade >= 1) this.fade = 1;
    const k = Math.max(0.01, this.fade);
    this.model.group.scale.set(k, k, k);
  }
  darkCellNear(x, z) {
    const w = this.run.world, c = w.cellOf(x, z);
    const cand = w.cellsAround(c, 1, 3).filter((i) => (w.lit[i] || 0) < 0.3 && !this.run.playerSees(w.cx(i), w.cz(i)));
    return cand.length ? cand[Math.random() * cand.length | 0] : null;
  }
  darkCellAway() {
    const w = this.run.world, pc = this.run.player.cell;
    const cand = w.cellsAround(pc, 5, 9).filter((i) => (w.lit[i] || 0) < 0.3);
    return cand.length ? cand[Math.random() * cand.length | 0] : w.farthestFrom(pc, true);
  }
  dispose() { this.voice.stop(); this.run.scene.remove(this.model.group); }
}

// ---------------------------------------------------------------- бот-напарник
export class Bot {
  constructor(run, ch, cell, k) {
    this.run = run; this.ch = ch;
    this.model = makeCritter(ch);
    const w = run.world;
    this.model.group.position.set(w.cx(cell) + (k % 2 - 0.5) * 0.8, 0, w.cz(cell) + ((k >> 1) % 2 - 0.5) * 0.8);
    run.scene.add(this.model.group);
    this.pos = this.model.group.position;
    this.yaw = 0; this.r = 0.28;
    this.alive = true; this.inLift = false; this.isPlayer = false; this.crouch = false;
    this.bag = []; this.cap = 2;
    this.state = "seek"; this.path = null; this.pi = 0; this.goal = null; this.item = null;
    this.flee = 0; this.talkT = 4 + Math.random() * 8; this.stepT = 0; this.think = Math.random() * 0.5;
    this.name = ch.name.split(" ").slice(-1)[0];
    this.tag = textSprite(this.name, RARITY_COLOR[ch.rarity] || "#fff", "rgba(0,0,0,0.45)", 0.28);
    this.tag.position.y = 1.25; this.model.group.add(this.tag);
    this.bubble = textSprite("", "#111", "rgba(255,255,255,0.92)", 0.34);
    this.bubble.position.y = 1.6; this.bubble.visible = false; this.model.group.add(this.bubble);
    this.bubbleT = 0; this.deadT = 0; this.stuckT = 0; this.lastPos = this.pos.clone();
    this.banked = 0;
  }
  get cell() { return this.run.world.cellOf(this.pos.x, this.pos.z); }
  say(text, loud) {
    const run = this.run;
    this.bubble.userData.set(text); this.bubble.visible = true; this.bubbleT = 2.2;
    run.emit(this.pos.x, this.pos.z, loud ? 12 : 7, this);
    const d = run.distTo(this.pos);
    if (d < 25) SFX.chatter(Math.max(0.1, 1 - d / 25) * (loud ? 1.6 : 1), run.panOf(this.pos), 0.9 + (this.ch.id.length % 5) * 0.08);
  }
  go(cell, x, z, state) {
    const w = this.run.world;
    this.state = state; this.path = w.path(this.cell, cell, false); this.pi = 1;
    this.goal = x != null ? { x, z } : null;
    return !!this.path;
  }
  update(dt) {
    const run = this.run, w = run.world;
    if (!this.alive) {
      this.deadT += dt;
      const k = Math.max(0, 1 - this.deadT / 1.2);
      this.model.group.scale.set(k, k, k); this.model.group.rotation.z = this.deadT * 4;
      if (this.deadT > 1.3) this.model.group.visible = false;
      return;
    }
    if (this.bubbleT > 0) { this.bubbleT -= dt; if (this.bubbleT <= 0) this.bubble.visible = false; }
    this.inLift = this.cell === w.lift;
    let speed = 0, mode = "walk";
    this.think -= dt;
    // опасность рядом?
    if (this.think <= 0) {
      this.think = 0.3;
      let danger = null, dd = 1e9;
      for (const m of run.monsters) {
        if (m.fade < 1) continue;
        const d = Math.hypot(m.pos.x - this.pos.x, m.pos.z - this.pos.z);
        const chasingMe = m.state === "chase" && m.target === this;
        if ((d < 8.5 && w.los(this.pos.x, this.pos.z, m.pos.x, m.pos.z)) || chasingMe) if (d < dd) { dd = d; danger = m; }
      }
      if (danger && this.flee <= 0 && !this.inLift) {
        this.flee = 3.5;
        // бежим к лифту, если он ближе нас, чем к монстру; иначе — подальше от монстра
        const dl = w.distLift[this.cell], dm = w.distLift[danger.cell];
        let target;
        if (dl >= 0 && (dm < 0 || dl + 1 < dm)) target = w.lift;
        else { const md = w.bfs(danger.cell, true), bd = w.bfs(this.cell, false); let best = -1, bv = -1e9; for (let i = 0; i < md.length; i++) if (bd[i] > 0 && bd[i] <= 8 && md[i] >= 0) { const v = md[i] - bd[i] * 0.4; if (v > bv) { bv = v; best = i; } } target = best >= 0 ? best : w.lift; }
        this.go(target, null, null, "flee");
        if (Math.random() < 0.8) this.say(run.pick(["Бежим!!!", "Он здесь!!", "АААААА!", "Помогите!!!"]), true);
      }
    }
    // время на исходе — к лифту
    const needT = (w.distLift[this.cell] || 0) * 3 / 2.4 + 12;
    const late = run.timeLeft < needT || run.ended;
    if (this.flee > 0) {
      this.flee -= dt; speed = 4.0; mode = "scared";
      if (!follow(this, dt, speed, w, false)) this.flee = 0;
      if (this.flee <= 0) this.state = "seek";
    } else if (this.state === "seek") {
      if (late || this.bag.length >= this.cap) this.toLift();
      else if (!this.item || this.item.taken) this.pickItem();
      else if (!follow(this, dt, (speed = 2.4), w, false)) {
        if (Math.hypot(this.item.pos.x - this.pos.x, this.item.pos.z - this.pos.z) < 1.2 && !this.item.taken) {
          run.takeItem(this.item, this);
          this.bag.push(this.item);
          if (Math.random() < 0.35) this.say(this.item.tier >= 5 ? "Тут золото!" : run.pick(["Я нашёл!", "Чур, это моё!", "Тяжёлое…"]));
        }
        this.item = null;
      }
    } else if (this.state === "carry") {
      speed = 2.6;
      if (!follow(this, dt, speed, w, false)) {
        if (this.cell === w.lift || Math.hypot(this.pos.x - w.cx(w.lift), this.pos.z - w.cz(w.lift)) < 1.6) {
          if (this.bag.length) { run.bankItems(this.bag, this); this.bag = []; }
          this.state = late ? "wait" : "seek";
          if (this.state === "wait") this.go(w.lift, w.cx(w.lift) + (Math.random() - 0.5) * 1.2, w.cz(w.lift) + (Math.random() - 0.5) * 1.2, "wait");
        } else this.toLift();
      }
    } else if (this.state === "wait") {
      follow(this, dt, (speed = 1.5), w, false);
      if (!late && !run.ended && this.bag.length === 0 && run.timeLeft > 40) this.state = "seek";
    }
    // болтовня
    this.talkT -= dt;
    if (this.talkT <= 0) { this.talkT = 9 + Math.random() * 10; if (!this.inLift && Math.random() < 0.6) this.say(run.pick(run.shouts)); }
    // шаги — шумят
    if (speed > 0.3) {
      this.stepT -= dt * speed;
      if (this.stepT <= 0) {
        this.stepT = 0.8;
        const wet = w.hz.water[this.cell], gl = w.hz.glass[this.cell];
        run.emit(this.pos.x, this.pos.z, (speed > 3 ? 10 : 4.5) * (wet ? 1.7 : 1) + (gl ? 6 : 0), this);
        const d = run.distTo(this.pos);
        if (d < 14) SFX.step(wet ? "water" : gl ? "glass" : speed > 3 ? "run" : "walk", Math.max(0, 1 - d / 14) * 0.6, run.panOf(this.pos));
      }
    }
    // застрял — новый план
    this.stuckT += dt;
    if (this.stuckT > 1.5) {
      if (speed > 0.5 && this.pos.distanceTo(this.lastPos) < 0.25) { this.path = null; this.item = null; if (this.state !== "wait") this.state = "seek"; this.flee = 0; }
      this.lastPos.copy(this.pos); this.stuckT = 0;
    }
    w.collide(this.pos, this.r, false);
    face(this, dt, 9);
    this.model.group.rotation.y = this.yaw;
    this.model.update(dt, speed, this.flee > 0 ? "scared" : speed > 3 ? "run" : "walk", run.t);
    // предметы в лапах видно: маленькая стопка
  }
  toLift() {
    const w = this.run.world;
    if (!this.go(w.lift, w.cx(w.lift), w.cz(w.lift), "carry")) this.state = "wait";
  }
  pickItem() {
    const run = this.run, w = run.world;
    const d = w.bfs(this.cell, false);
    let best = null, bv = 1e9;
    for (const it of run.items) {
      if (it.taken || it.claim && it.claim !== this) continue;
      const di = d[it.cell];
      if (di < 0) continue;
      let v = di + Math.random() * 3;
      for (const m of run.monsters) if (Math.hypot(m.pos.x - it.pos.x, m.pos.z - it.pos.z) < 7) v += 25;
      if (v < bv) { bv = v; best = it; }
    }
    if (!best) { this.toLift(); return; }
    if (this.item && this.item.claim === this) this.item.claim = null;
    this.item = best; best.claim = this;
    if (!this.go(best.cell, best.pos.x, best.pos.z, "seek")) { best.claim = null; this.item = null; this.toLift(); }
  }
  die(m) {
    if (!this.alive) return;
    const run = this.run;
    this.alive = false;
    if (this.item) this.item.claim = null;
    run.emit(this.pos.x, this.pos.z, 22, this);
    const d = run.distTo(this.pos);
    SFX.botScream(Math.max(0.15, 1 - d / 30), run.panOf(this.pos));
    this.bubble.userData.set("АААА!!!", "#b00"); this.bubble.visible = true;
    run.onBotCaught(this, m);
    this.bag = [];
  }
  dispose() { this.run.scene.remove(this.model.group); }
}
