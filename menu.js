// 3D-сцена меню: герой на постаменте под лампой, в темноте иногда загораются глаза.
// Здесь же открытие сундука и портреты героев для списка.
import * as THREE from "./three.module.min.js";
import { makeCritter, makeChest, glowSprite, mat, RARITY_COLOR } from "./models.js";
import { SFX } from "./audio.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);

function floorTex() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d");
  x.fillStyle = "#1d1922"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const v = 26 + Math.random() * 10 | 0;
    x.fillStyle = `rgb(${v},${v - 3},${v + 4})`; x.fillRect(i * 64 + 1, j * 64 + 1, 62, 62);
  }
  for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class Menu {
  constructor(renderer) {
    this.renderer = renderer;
    this.t = 0;
    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color("#07060b");
    s.fog = new THREE.FogExp2("#07060b", 0.11);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
    s.add(new THREE.HemisphereLight("#8a7fb0", "#201820", 0.55));
    // пол и стены
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2; s.add(floor);
    const wallM = new THREE.MeshStandardMaterial({ color: "#26202c", roughness: 0.95 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 8), wallM); back.position.set(0, 4, -7); s.add(back);
    // дверной проём в темноте, где появляются глаза
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), new THREE.MeshBasicMaterial({ color: "#000000" })); door.position.set(-2.2, 1.3, -6.98); s.add(door);
    const frameM = mat("#3a3040");
    for (const [x, w, h, y] of [[-3.05, 0.1, 2.7, 1.35], [-1.35, 0.1, 2.7, 1.35], [-2.2, 1.8, 0.1, 2.65]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), frameM); f.position.set(x, y, -6.95); s.add(f); }
    // постамент
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.8, 0.3, 32), new THREE.MeshStandardMaterial({ color: "#2e2836", roughness: 0.6, metalness: 0.2 }));
    ped.position.y = 0.15; s.add(ped);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.025, 8, 48), new THREE.MeshBasicMaterial({ color: "#9aa4b1" }));
    this.ring.rotation.x = Math.PI / 2; this.ring.position.y = 0.3; s.add(this.ring);
    this.halo = glowSprite("#9aa4b1", 2.4); this.halo.position.y = 0.32; this.halo.material.opacity = 0.18; s.add(this.halo);
    // лампа над головой
    this.spot = new THREE.SpotLight("#ffe2b0", 38, 12, 0.42, 0.65, 1.4);
    this.spot.position.set(0, 4.2, 0.6); this.spot.target.position.set(0, 0.3, 0); s.add(this.spot, this.spot.target);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 18, 1, true), new THREE.MeshStandardMaterial({ color: "#3a3a40", side: THREE.DoubleSide, metalness: 0.5, roughness: 0.4 }));
    shade.position.set(0, 2.75, 0.3); s.add(shade);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 3), mat("#111111")); wire.position.set(0, 4.4, 0.3); s.add(wire);
    this.bulb = glowSprite("#ffd9a0", 0.9); this.bulb.position.set(0, 2.62, 0.3); s.add(this.bulb);
    this.rim = new THREE.PointLight("#9aa4b1", 4, 5, 2); this.rim.position.set(0, 1.4, -1.1); s.add(this.rim);
    const fill = new THREE.PointLight("#c8b8ff", 5, 9, 2); fill.position.set(0.8, 1.3, 2.6); s.add(fill);
    // глаза в темноте
    this.eyes = [glowSprite("#ff3030", 0.16), glowSprite("#ff3030", 0.16)];
    this.eyes.forEach((e) => { e.material.opacity = 0; s.add(e); });
    this.eyeT = 6 + Math.random() * 6; this.eyeOn = 0;
    this.flick = 0;
    this.pet = 0;
    this.hero = null;
    this.chest = null;
    this.resize();
  }
  setChar(ch) {
    if (this.hero && this.heroId === ch.id) return;
    if (this.hero) this.scene.remove(this.hero.group);
    this.hero = makeCritter(ch); this.heroId = ch.id;
    this.hero.group.position.y = 0.3; this.hero.group.scale.setScalar(1.15);
    this.hero.group.visible = !this.chest;
    this.scene.add(this.hero.group);
    this.heroCh = ch;
    this.heroColors();
  }
  heroColors() {
    const ch = this.heroCh; if (!ch) return;
    const col = RARITY_COLOR[ch.rarity] || "#9aa4b1";
    this.ring.material.color.set(col); this.halo.material.color.set(col); this.rim.color.set(col);
    this.rim.intensity = ch.rarity === "common" ? 2 : 6;
  }
  // нажали на героя — он радуется
  poke() { if (this.chest) return; this.pet = 1.4; SFX.tap(); }
  resize() {
    const a = innerWidth / innerHeight;
    this.camera.aspect = a;
    // в портретном экране отодвигаемся, чтобы герой влез; смотрим ниже героя, чтобы он стоял в верхней половине (снизу — кнопки)
    const dist = a < 0.6 ? 6.2 : a < 0.9 ? 5.4 : 4.4;
    this.camera.position.set(0, 1.45, dist);
    this.camera.lookAt(0, a < 0.9 ? 0.1 : 0.5, 0);
    this.camera.updateProjectionMatrix();
  }
  update(dt) {
    this.t += dt;
    const t = this.t;
    // лампа иногда мигает
    this.flick -= dt;
    if (this.flick <= 0) this.flick = 3 + Math.random() * 7;
    const fl = this.flick < 0.25 ? (Math.random() < 0.5 ? 0.25 : 1) : 1;
    this.spot.intensity = 38 * fl; this.bulb.material.opacity = 0.9 * fl;
    // глаза
    this.eyeT -= dt;
    if (this.eyeT <= 0 && !this.eyeOn) {
      this.eyeOn = 2.5 + Math.random() * 2;
      const x = -2.2 + (Math.random() - 0.5) * 0.6, y = 1.3 + Math.random() * 0.9, col = Math.random() < 0.5 ? "#ff3030" : "#ffe14a";
      this.eyes.forEach((e, k) => { e.position.set(x + (k ? 0.13 : -0.13), y, -6.9); e.material.color.set(col); });
    }
    if (this.eyeOn > 0) {
      this.eyeOn -= dt;
      const blink = Math.sin(this.eyeOn * 7) > 0.96 ? 0 : 1;
      const v = Math.min(1, this.eyeOn * 2, (3.5 - this.eyeOn) * 2) * blink;
      this.eyes.forEach((e) => { e.material.opacity = clamp(v, 0, 1); });
      if (this.eyeOn <= 0) { this.eyeOn = 0; this.eyeT = 10 + Math.random() * 14; this.eyes.forEach((e) => { e.material.opacity = 0; }); }
    }
    this.halo.material.opacity = 0.14 + Math.sin(t * 2) * 0.05;
    if (this.hero && !this.chest) {
      this.pet = Math.max(0, this.pet - dt);
      const g = this.hero.group;
      g.rotation.y = Math.sin(t * 0.5) * 0.45 + (this.pet > 0 ? Math.sin(this.pet * 9) * 0.25 : 0);
      g.position.y = 0.3 + (this.pet > 0 ? Math.abs(Math.sin(this.pet * 6)) * 0.18 : 0);
      this.hero.update(dt, 0, this.pet > 0 ? "cheer" : "idle", t);
    }
    if (this.chest) this.chestTick(dt);
  }
  render() { this.renderer.render(this.scene, this.camera); }

  // ---------------------------------------------------------------- сундук
  // res: { ch, rarity, chest }. onTap — пора показать «нажми»; onReveal — герой вылез, показать карточку
  playChest(kind, res, cb) {
    this.endChest();
    if (this.hero) this.hero.group.visible = false;
    const c = makeChest(kind);
    c.group.position.set(0, 0.3, 0.15); c.group.scale.setScalar(0.95);
    this.scene.add(c.group);
    const big = res.rarity === "legendary" || res.rarity === "diamond";
    this.chest = { c, kind, res, cb, t: 0, stage: "drop", openT: 0, shakes: 0, big, parts: [], hero: null };
    this.ring.material.color.set(c.glow); this.halo.material.color.set(c.glow); this.rim.color.set(c.glow);
  }
  tapChest() {
    const C = this.chest;
    if (!C) return false;
    if (C.stage === "wait") { C.stage = "shake"; C.t = 0; return true; }
    if (C.stage === "shake" && C.t > 0.3) { C.t = 9; return true; }
    return false;
  }
  chestTick(dt) {
    const C = this.chest, g = C.c.group;
    C.t += dt;
    if (C.stage === "drop") {
      const k = ease(C.t / 0.45);
      g.position.y = 0.3 + (1 - k) * 2.2;
      if (C.t >= 0.45) { g.position.y = 0.3; C.stage = "wait"; C.t = 0; SFX.thud(0.8); C.cb.onTap && C.cb.onTap(); }
    } else if (C.stage === "wait") {
      g.rotation.z = Math.sin(this.t * 3) * 0.02;
      if (C.t > 1.4) { C.stage = "shake"; C.t = 0; }
    } else if (C.stage === "shake") {
      const dur = C.big ? 1.6 : 0.9;
      const k = Math.min(1, C.t / dur);
      g.rotation.z = Math.sin(this.t * 40) * 0.06 * (0.3 + k);
      g.position.x = Math.sin(this.t * 33) * 0.03 * k;
      C.c.inner.material.opacity = 0.4 * k;
      const step = Math.floor(C.t / 0.32);
      if (step > C.shakes) { C.shakes = step; SFX.chestShake(); if (C.big && step >= 2) { this.ring.material.color.set(RARITY_COLOR[C.res.rarity]); this.halo.material.color.set(RARITY_COLOR[C.res.rarity]); } }
      if (C.t >= dur) { C.stage = "open"; C.t = 0; g.rotation.z = 0; g.position.x = 0; this.openFx(); }
    } else if (C.stage === "open") {
      const k = ease(C.t / 0.5);
      C.c.lid.rotation.x = -1.9 * k;
      C.c.inner.material.opacity = 0.9 * (1 - k * 0.4);
      const h = C.hero;
      if (h) {
        const kk = ease((C.t - 0.15) / 0.9);
        h.group.scale.setScalar(Math.max(0.01, kk * 0.95));
        h.group.position.y = 0.55 + kk * 0.35;
        h.group.rotation.y = (1 - kk) * Math.PI * 3;
        h.update(dt, 0, C.t > 0.9 ? "cheer" : "idle", this.t);
      }
      if (C.t > 1.1) { C.stage = "show"; C.t = 0; C.cb.onReveal && C.cb.onReveal(); }
    } else if (C.stage === "show") {
      if (C.hero) { C.hero.group.rotation.y = Math.sin(this.t * 0.8) * 0.4; C.hero.group.position.y = 0.9 + Math.sin(this.t * 2) * 0.03; C.hero.update(dt, 0, C.t < 1.5 ? "cheer" : "idle", this.t); }
      C.c.inner.material.opacity = 0.5 + Math.sin(this.t * 3) * 0.1;
    }
    for (let i = C.parts.length - 1; i >= 0; i--) {
      const p = C.parts[i];
      p.life -= dt;
      p.s.position.addScaledVector(p.v, dt); p.v.y -= dt * 2.2;
      p.s.material.opacity = Math.max(0, p.life);
      if (p.life <= 0) { this.scene.remove(p.s); C.parts.splice(i, 1); }
    }
  }
  openFx() {
    const C = this.chest, col = RARITY_COLOR[C.res.rarity] || "#ffffff";
    SFX.chestOpen(C.res.rarity);
    const h = C.hero = makeCritter(C.res.ch);
    h.group.position.set(0, 0.55, 0.15); h.group.scale.setScalar(0.01);
    this.scene.add(h.group);
    this.ring.material.color.set(col); this.halo.material.color.set(col); this.rim.color.set(col); this.rim.intensity = 10;
    const n = { common: 14, rare: 20, epic: 28, legendary: 40, diamond: 56 }[C.res.rarity] || 16;
    for (let k = 0; k < n; k++) {
      const s = glowSprite(k % 3 ? col : "#ffffff", 0.12 + Math.random() * 0.12);
      s.position.set(0, 0.8, 0.15);
      this.scene.add(s);
      const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 2.2;
      C.parts.push({ s, v: new THREE.Vector3(Math.cos(a) * sp * 0.6, 1.5 + Math.random() * 2.5, Math.sin(a) * sp * 0.4), life: 1 + Math.random() * 0.8 });
    }
  }
  endChest() {
    const C = this.chest;
    if (!C) return;
    this.scene.remove(C.c.group);
    if (C.hero) this.scene.remove(C.hero.group);
    C.parts.forEach((p) => this.scene.remove(p.s));
    this.chest = null;
    if (this.hero) this.hero.group.visible = true;
    this.heroColors();
  }

  // ---------------------------------------------------------------- картинки для списков: портреты героев и сундуки
  snap(obj, camY, lookY, dist) {
    const N = 160;
    if (!this.prt) {
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight("#ffffff", "#403848", 1.6));
      const d = new THREE.DirectionalLight("#fff4e0", 2.4); d.position.set(1.5, 3, 4); sc.add(d);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
      const rt = new THREE.WebGLRenderTarget(N, N, { colorSpace: THREE.SRGBColorSpace, samples: 4 });
      const cv = document.createElement("canvas"); cv.width = cv.height = N;
      this.prt = { sc, cam, rt, cv, px: new Uint8Array(N * N * 4) };
    }
    const P = this.prt, r = this.renderer;
    P.cam.position.set(0, camY, dist); P.cam.lookAt(0, lookY, 0);
    P.sc.add(obj);
    const oldT = r.getRenderTarget(), oldC = r.getClearColor(new THREE.Color()), oldA = r.getClearAlpha();
    r.setRenderTarget(P.rt); r.setClearColor(0x000000, 0); r.clear();
    r.render(P.sc, P.cam);
    r.readRenderTargetPixels(P.rt, 0, 0, N, N, P.px);
    r.setRenderTarget(oldT); r.setClearColor(oldC, oldA);
    P.sc.remove(obj);
    const x = P.cv.getContext("2d"), img = x.createImageData(N, N);
    for (let y = 0; y < N; y++) img.data.set(P.px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4);
    x.putImageData(img, 0, 0);
    return P.cv.toDataURL("image/png");
  }
  portrait(ch) {
    this.pcache = this.pcache || new Map();
    if (!this.pcache.has(ch.id)) {
      const m = makeCritter(ch);
      m.group.rotation.y = 0.35;
      m.update(0.016, 0, "idle", 0.5);
      this.pcache.set(ch.id, this.snap(m.group, 0.75, 0.55, 2.9));
    }
    return this.pcache.get(ch.id);
  }
  chestIcon(kind) {
    this.ccache = this.ccache || new Map();
    if (!this.ccache.has(kind)) {
      const c = makeChest(kind);
      c.group.rotation.y = -0.55; c.lid.rotation.x = -0.25; c.inner.material.opacity = 0.7;
      this.ccache.set(kind, this.snap(c.group, 1.1, 0.4, 3.0));
    }
    return this.ccache.get(kind);
  }
}
