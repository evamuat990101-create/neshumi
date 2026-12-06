// Укрытия: мусорный бак, шкаф, большая коробка и стол со скатертью до пола.
// Залезть можно на 20 секунд, потом приходится вылезать (затекают лапы), и укрытие немного «остывает».
// Монстр, который видел, куда ты залез, точно проверит это место. Остальные заглядывают в укрытия
// наугад — чем сложнее уровень, тем чаще и внимательнее (см. activity и findChance у сложности).
import * as THREE from "./three.module.min.js";
import { mat } from "./models.js";
import { CELL } from "./world.js";

export const HIDE_SEC = 20, HIDE_COOL = 10;
export const KINDS = {
  bin: { name: "Мусорный бак", into: "в бак", at: "в баке", w: 0.8, d: 0.8, eye: 0.82, cz: 0.22, rest: 0.07 },
  table: { name: "Стол", into: "под стол", at: "под столом", w: 1.4, d: 0.86, eye: 0.36, cz: 0.5, rest: 0 },
  wardrobe: { name: "Шкаф", into: "в шкаф", at: "в шкафу", w: 1.08, d: 0.62, eye: 1.25, cz: 0.33, rest: 0.03, tall: true },
  box: { name: "Коробка", into: "в коробку", at: "в коробке", w: 0.95, d: 0.95, eye: 0.52, cz: 0.3, rest: 0.12 },
};
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
function add(parent, geo, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); parent.add(o); return o;
}
function piv(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// какие укрытия подходят карте (по её мебели); бак есть везде
export function kindsFor(map) {
  const p = map.props || [], out = [];
  if (p.some((k) => ["desk", "bed", "sofa", "tv"].includes(k))) out.push("table");
  if (p.some((k) => ["locker", "cabinet", "shelf"].includes(k))) out.push("wardrobe");
  if (p.some((k) => ["boxes", "crate", "cart", "barrel", "vending"].includes(k))) out.push("box");
  out.push("bin");
  return out;
}

// модель; anim(k): 0 — закрыто, 1 — распахнуто
function build(kind) {
  const g = new THREE.Group(), anim = [];
  if (kind === "bin") {
    const body = mat("#2f6a42"), dark = mat("#1b2820");
    add(g, BOX, body, 0, 0.5, 0, 0.74, 0.98, 0.74);
    add(g, BOX, dark, 0, 0.99, 0, 0.8, 0.05, 0.8);
    add(g, BOX, mat("#e8e2c8"), 0, 0.62, 0.371, 0.3, 0.2, 0.01);
    for (const s of [-1, 1]) add(g, CYL, dark, s * 0.31, 0.1, -0.33, 0.2, 0.08, 0.2, 0, 0, Math.PI / 2);
    const lid = piv(g, 0, 1.02, -0.4);
    add(lid, BOX, body, 0, 0.03, 0.4, 0.82, 0.06, 0.82);
    add(lid, BOX, dark, 0, 0.0, 0.82, 0.34, 0.05, 0.05);
    anim.push((k) => { lid.rotation.x = -k * 1.25; });
  } else if (kind === "table") {
    const top = mat("#7a5536"), cloth = mat("#8e2f3c"), stripe = mat("#efe6d6");
    add(g, BOX, top, 0, 0.77, 0, 1.42, 0.05, 0.88);
    for (const [x, z] of [[-0.62, -0.36], [0.62, -0.36], [-0.62, 0.36], [0.62, 0.36]]) add(g, BOX, top, x, 0.38, z, 0.05, 0.76, 0.05);
    add(g, BOX, cloth, 0, 0.8, 0, 1.46, 0.02, 0.92);
    add(g, BOX, cloth, 0, 0.47, -0.45, 1.46, 0.66, 0.02);
    for (const s of [-1, 1]) { add(g, BOX, cloth, s * 0.72, 0.47, 0, 0.02, 0.66, 0.92); add(g, BOX, stripe, s * 0.731, 0.2, 0, 0.005, 0.05, 0.92); }
    const flap = piv(g, 0, 0.8, 0.46);
    add(flap, BOX, cloth, 0, -0.33, 0, 1.46, 0.66, 0.02);
    add(flap, BOX, stripe, 0, -0.6, 0.012, 1.46, 0.05, 0.005);
    anim.push((k) => { flap.rotation.x = -k * 1.15; });
  } else if (kind === "wardrobe") {
    const wood = mat("#6a4a30"), wood2 = mat("#57391f"), dark = mat("#140e0a"), brass = mat("#c9b27a", "metal");
    add(g, BOX, wood, 0, 1.0, -0.03, 1.06, 2.0, 0.56);
    add(g, BOX, wood2, 0, 2.03, 0, 1.14, 0.06, 0.64);
    add(g, BOX, wood2, 0, 0.04, 0, 1.1, 0.08, 0.62);
    const dl = piv(g, -0.52, 1.03, 0.27), dr = piv(g, 0.52, 1.03, 0.27);
    for (const [d, s] of [[dl, 1], [dr, -1]]) {
      add(d, BOX, wood2, s * 0.26, 0, 0, 0.51, 1.88, 0.03);
      for (let k = 0; k < 7; k++) add(d, BOX, dark, s * 0.26, 0.35 + k * 0.07, 0.018, 0.34, 0.02, 0.01);
      add(d, BOX, brass, s * 0.47, -0.05, 0.03, 0.03, 0.16, 0.03);
    }
    anim.push((k) => { dl.rotation.y = -k * 1.35; dr.rotation.y = k * 1.35; });
  } else {   // box
    const card = mat("#a8875a"), card2 = mat("#c4a06a"), ink = mat("#3a2e22");
    add(g, BOX, card, 0, 0.42, 0, 0.92, 0.84, 0.92);
    add(g, BOX, ink, 0, 0.6, 0.461, 0.34, 0.05, 0.005);
    add(g, BOX, ink, 0, 0.5, 0.461, 0.05, 0.16, 0.005);
    const fr = piv(g, 0, 0.84, 0.46), bk = piv(g, 0, 0.84, -0.46);
    add(fr, BOX, card2, 0, 0.005, -0.23, 0.9, 0.02, 0.46);
    add(bk, BOX, card2, 0, 0.015, 0.23, 0.9, 0.02, 0.46);
    anim.push((k) => { fr.rotation.x = k * 2.0; bk.rotation.x = -k * 2.0; });
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { group: g, anim };
}

function makeSpot(w, kind, i, dx, dz, scene) {
  const K = KINDS[kind];
  const rot = Math.atan2(-dx, -dz), fx = -dx, fz = -dz;   // лицом от стены
  const off = CELL / 2 - K.d / 2 - 0.08;
  const x = w.cx(i) + dx * off, z = w.cz(i) + dz * off;
  const { group, anim } = build(kind);
  group.position.set(x, 0, z); group.rotation.y = rot;
  scene.add(group);
  // столкновения, как у мебели
  const c = Math.abs(Math.cos(rot)) > 0.5, hw = (c ? K.w : K.d) / 2 + 0.05, hd = (c ? K.d : K.w) / 2 + 0.05;
  const box = { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, tall: !!K.tall };
  for (const ci of new Set([w.cellOf(box.x0, box.z0), w.cellOf(box.x1, box.z0), w.cellOf(box.x0, box.z1), w.cellOf(box.x1, box.z1), i])) if (ci >= 0) (w.cellProps[ci] || (w.cellProps[ci] = [])).push(box);
  const fd = K.d / 2 + 0.5, cd = K.cz;   // камера — у самой щели, чтобы дверцы и скатерть не закрывали обзор
  return {
    kind, K, i, x, z, fx, fz, yaw: Math.atan2(-fx, -fz), group, anim,
    front: { x: x + fx * fd, z: z + fz * fd },
    cam: { x: x + fx * cd, y: K.eye, z: z + fz * cd },
    k: 0, pulse: 0, cool: 0, session: 0, busy: false,
    open(t) { this.pulse = Math.max(this.pulse, t); },
    tick(dt) {
      if (this.cool > 0) this.cool -= dt;
      this.pulse -= dt;
      const want = this.pulse > 0 ? 1 : this.busy ? K.rest : 0;
      this.k += (want - this.k) * Math.min(1, dt * 7);
      for (const f of this.anim) f(this.k);
    },
  };
}

// 5–12 укрытий у стен (сначала в комнатах, потом в коридорах), подальше от лифта и друг от друга
export function placeHides(w, map, scene) {
  const { n, g, R } = w, kinds = kindsFor(map), cand = [];
  let walk = 0;
  for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) {
    const i = z * n + x;
    if (g[i] === 1) walk++;
    if (g[i] !== 1 || w.blocked[i] || w.cellProps[i] || w.distLift[i] < 4) continue;
    if (w.doors.some((d) => d.i === i)) continue;
    const room = !!w.isRoom[i];
    if (room && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => g[i + dz * n + dx] >= 1 && !w.isRoom[i + dz * n + dx])) continue;   // вход в комнату
    const sides = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([dx, dz]) => g[i + dz * n + dx] === 0);
    // в коридоре — только у стены, напротив которой проход свободен (чтобы не перегородить)
    if (!room && sides.length !== 2) continue;
    if (sides.length) cand.push({ i, sides, r: R() + (room ? 0 : 0.6) });
  }
  cand.sort((a, b) => a.r - b.r);
  const want = Math.max(5, Math.min(12, Math.round(walk * 0.03))), out = [];
  const far = (a, b) => Math.abs((a % n) - (b % n)) + Math.abs(((a / n) | 0) - ((b / n) | 0));
  for (const gap of [5, 4, 3]) for (const c of cand) {
    if (out.length >= want) break;
    if (out.some((h) => h.i === c.i || far(h.i, c.i) < gap)) continue;
    const [dx, dz] = c.sides[Math.floor(R() * c.sides.length)];
    out.push(makeSpot(w, kinds[out.length % kinds.length], c.i, dx, dz, scene));
  }
  return out;
}
