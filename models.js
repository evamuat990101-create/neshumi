// Модели из простых фигур: зверята (персонажи), монстры, предметы добычи, сундуки, лапки от первого лица.
import * as THREE from "./three.module.min.js";

const G = {
  sph: new THREE.SphereGeometry(1, 14, 10),
  sphLo: new THREE.SphereGeometry(1, 8, 6),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 10),
  cap: new THREE.CapsuleGeometry(1, 1, 4, 8),
  oct: new THREE.OctahedronGeometry(1, 0),
  ico: new THREE.IcosahedronGeometry(1, 0),
  tor: new THREE.TorusGeometry(1, 0.25, 6, 14),
  tri: new THREE.CylinderGeometry(1, 1, 1, 3),                              // треугольная призма (глаза тыквы)
  arc: new THREE.TorusGeometry(1, 0.3, 6, 12, Math.PI),                     // дуга (улыбка)
  dome: new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), // полусфера (шляпка, купол)
};
const matCache = new Map();
export function mat(color, finish = "matte", extra = 0) {
  const key = color + finish + extra;
  if (matCache.has(key)) return matCache.get(key);
  const c = new THREE.Color(color);
  let m;
  switch (finish) {
    case "glossy": m = new THREE.MeshPhongMaterial({ color: c, shininess: 55, specular: new THREE.Color("#555555") }); break;
    case "metal": m = new THREE.MeshPhongMaterial({ color: c.clone().multiplyScalar(0.85), shininess: 110, specular: new THREE.Color("#dddddd"), emissive: c.clone().multiplyScalar(0.12) }); break;
    case "glow": m = new THREE.MeshLambertMaterial({ color: c, emissive: c.clone().multiplyScalar(0.45) }); break;
    case "crystal": m = new THREE.MeshPhongMaterial({ color: c, shininess: 140, specular: new THREE.Color("#ffffff"), emissive: c.clone().multiplyScalar(0.3), transparent: true, opacity: 0.86 }); break;
    case "basic": m = new THREE.MeshBasicMaterial({ color: c }); break;
    case "ghost": m = new THREE.MeshLambertMaterial({ color: c, emissive: c.clone().multiplyScalar(0.5), transparent: true, opacity: 0.8 }); break;
    case "fire": m = new THREE.MeshLambertMaterial({ color: c, emissive: c.clone().multiplyScalar(0.75) }); break;
    case "galaxy": m = new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: new THREE.Color("#8a7dff"), emissive: c.clone().multiplyScalar(0.6) }); break;
    case "black": m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.94 }); break;
    default: m = new THREE.MeshLambertMaterial({ color: c, emissive: extra ? c.clone().multiplyScalar(extra) : new THREE.Color(0) });
  }
  matCache.set(key, m);
  return m;
}
function part(parent, geo, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}
function pivot(parent, x, y, z) { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; }

// мягкое свечение (спрайт) — для глаз монстров, кристаллов и редких предметов
let glowTex = null;
export function glowSprite(color, size) {
  if (!glowTex) {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,0.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.set(size, size, 1);
  return s;
}

// ---------------------------------------------------------------- зверята
export const RARITY_COLOR = { common: "#9aa4b1", rare: "#3d9cff", epic: "#b45cff", legendary: "#ffb31a", diamond: "#5ff2ff" };
export const RARITY_NAME = { common: "Обычный", rare: "Редкий", epic: "Эпический", legendary: "Легендарный", diamond: "Бриллиантовый" };

export function makeCritter(ch) {
  const c = ch.colors || { body: "#999999", belly: "#dddddd", accent: "#f0a0b0" };
  const fin = ch.finish || "matte";
  const sp = ch.species || "cat";
  const B = mat(c.body, fin), Bl = mat(c.belly, ["crystal", "metal", "ghost", "galaxy", "fire"].includes(fin) ? fin : "matte"), A = mat(c.accent, fin === "matte" ? "matte" : "glossy");
  const eye = c.eye ? mat(c.eye, "basic") : mat("#141414", "glossy"), white = mat("#ffffff", "basic"), pink = mat("#ff9fb5");
  const glowM = (col) => mat(col, "basic");
  const root = new THREE.Group();
  const body = pivot(root, 0, 0, 0);   // качается при ходьбе
  const floats = sp === "ghost" || sp === "jelly";   // парят над полом
  const fx = { tent: [], flames: [], wings: [], orbit: null, blink: null };   // анимации необычных героев
  if (sp === "ghost") part(body, G.sph, B, 0, 0.4, 0, 0.3, 0.36, 0.27);
  else if (sp !== "jelly") { part(body, G.sph, B, 0, 0.38, 0, 0.3, 0.34, 0.27); part(body, G.sph, Bl, 0, 0.36, 0.13, 0.21, 0.25, 0.15); }
  const head = pivot(body, 0, sp === "jelly" ? 0.7 : 0.74, 0.02);
  if (sp === "capybara") part(head, G.sph, B, 0, -0.02, 0.05, 0.22, 0.2, 0.29);
  else if (sp === "robot") part(head, G.box, B, 0, 0.02, 0, 0.46, 0.38, 0.4);
  else if (sp === "alien") part(head, G.sph, B, 0, 0.05, 0, 0.29, 0.27, 0.24);
  else if (sp === "jelly") part(head, G.dome, B, 0, -0.1, 0, 0.34, 0.36, 0.32);
  else if (sp === "pumpkin") {
    part(head, G.sph, A, 0, 0.02, 0, 0.22, 0.2, 0.22);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; part(head, G.sph, A, Math.sin(a) * 0.09, 0.02, Math.cos(a) * 0.09, 0.17, 0.21, 0.17, 0, a, 0); }
  } else part(head, G.sph, B, 0, 0.02, 0, 0.25, 0.23, 0.23);
  // точка на поверхности эллипсоида: th — от макушки вниз, ph — по кругу от лица
  const onSurf = (cx, cy, cz, rx, ry, rz, th, ph) => [cx + rx * Math.sin(th) * Math.sin(ph), cy + ry * Math.cos(th), cz + rz * Math.sin(th) * Math.cos(ph)];
  // глаза
  const ey = sp === "frog" ? 0.2 : 0.06, ez = sp === "capybara" ? 0.22 : 0.19, ex = sp === "capybara" ? 0.12 : 0.095;
  if (sp === "frog") {
    for (const s of [-1, 1]) { part(head, G.sph, B, s * 0.11, 0.2, 0.06, 0.09, 0.09, 0.09); part(head, G.sph, white, s * 0.11, 0.22, 0.13, 0.055, 0.055, 0.04); part(head, G.sph, eye, s * 0.11, 0.22, 0.16, 0.03, 0.035, 0.02); }
    part(head, G.box, mat("#5a2a2a"), 0, -0.04, 0.215, 0.2, 0.02, 0.02);
  } else if (sp === "capybara") {
    for (const s of [-1, 1]) { part(head, G.sph, eye, s * 0.1, 0.09, 0.245, 0.04, 0.034, 0.03); part(head, G.sph, white, s * 0.1 + 0.012, 0.105, 0.27, 0.012, 0.012, 0.008); }   // глазки
  } else if (sp === "robot") {
    part(head, G.box, mat("#101418", "glossy"), 0, 0.04, 0.195, 0.36, 0.13, 0.02);   // визор
    for (const s of [-1, 1]) part(head, G.sph, glowM(c.accent), s * 0.085, 0.04, 0.205, 0.045, 0.035, 0.012);
    part(head, G.box, glowM(c.accent), 0, -0.08, 0.202, 0.1, 0.015, 0.01);
  } else if (sp === "alien") {
    for (const s of [-1, 1]) { part(head, G.sph, mat("#0c0c14", "glossy"), s * 0.1, 0.05, 0.185, 0.075, 0.1, 0.035, 0, 0, s * 0.5); part(head, G.sph, white, s * 0.1 + 0.02, 0.09, 0.215, 0.018, 0.018, 0.01); }
    part(head, G.box, mat("#2a5a2a"), 0, -0.1, 0.205, 0.06, 0.012, 0.01);
  } else if (sp === "pumpkin") {
    const fire = glowM("#ffc23d");
    for (const s of [-1, 1]) part(head, G.tri, fire, s * 0.09, 0.07, 0.245, 0.05, 0.03, 0.05, -Math.PI / 2);
    part(head, G.arc, fire, 0, -0.03, 0.245, 0.1, 0.07, 0.06, 0, 0, Math.PI);
    const gl = glowSprite("#ff9a2a", 0.9); gl.position.set(0, 0, 0.12); gl.material.opacity = 0.5; head.add(gl);
  } else if (sp === "ghost") {
    const dark = mat("#1b1b2a", "glossy");
    for (const s of [-1, 1]) part(head, G.sph, dark, s * 0.09, 0.05, 0.2, 0.05, 0.075, 0.03);
    part(head, G.sph, dark, 0, -0.08, 0.215, 0.035, 0.045, 0.02);
  } else {
    const ez2 = sp === "jelly" ? 0.285 : ez, ey2 = sp === "jelly" ? 0.04 : ey;
    for (const s of [-1, 1]) { part(head, G.sph, eye, s * ex, ey2, ez2, 0.045, 0.052, 0.03); part(head, G.sph, white, s * ex + 0.012, ey2 + 0.02, ez2 + 0.022, 0.013, 0.013, 0.008); }
    if (!["penguin", "duck", "dragon", "dino"].includes(sp)) for (const s of [-1, 1]) part(head, G.sph, mat("#ff8fa8"), s * 0.15, ey2 - 0.07, ez2 - 0.02 + (sp === "jelly" ? -0.03 : 0), 0.035, 0.022, 0.01);
  }
  // уши, носы, особенности
  const ears = [];
  const earL = pivot(head, -0.13, 0.17, 0), earR = pivot(head, 0.13, 0.17, 0);
  switch (sp) {
    case "cat": case "raccoon":
      for (const [p, s] of [[earL, -1], [earR, 1]]) { part(p, G.cone, B, 0, 0.06, 0, 0.075, 0.16, 0.06, 0, 0, -s * 0.3); part(p, G.cone, pink, 0, 0.055, 0.02, 0.04, 0.1, 0.02, 0, 0, -s * 0.3); }
      part(head, G.sph, mat(sp === "raccoon" ? "#222222" : "#ff7e9a"), 0, -0.02, 0.225, 0.03, 0.022, 0.02);
      if (sp === "raccoon") part(head, G.box, mat(c.accent), 0, 0.06, 0.15, 0.34, 0.08, 0.1);
      break;
    case "fox":
      for (const [p, s] of [[earL, -1], [earR, 1]]) { part(p, G.cone, B, 0, 0.08, 0, 0.085, 0.2, 0.06, 0, 0, -s * 0.25); part(p, G.cone, mat("#2a2a2a"), 0, 0.15, 0, 0.04, 0.06, 0.04, 0, 0, -s * 0.25); }
      part(head, G.cone, Bl, 0, -0.04, 0.24, 0.09, 0.16, 0.08, Math.PI / 2);
      part(head, G.sph, eye, 0, -0.04, 0.32, 0.025, 0.02, 0.02);
      break;
    case "bunny":
      for (const [p, s] of [[earL, -1], [earR, 1]]) { part(p, G.cap, B, 0, 0.17, 0, 0.045, 0.2, 0.035, 0, 0, -s * 0.12); part(p, G.cap, pink, 0, 0.17, 0.02, 0.022, 0.16, 0.01, 0, 0, -s * 0.12); }
      part(head, G.sph, pink, 0, -0.02, 0.225, 0.025, 0.02, 0.02);
      break;
    case "bear": case "panda":
      for (const p of [earL, earR]) part(p, G.sph, sp === "panda" ? mat("#1d1d1d", fin) : B, 0, 0.02, 0, 0.07, 0.07, 0.04);
      part(head, G.sph, Bl, 0, -0.05, 0.2, 0.09, 0.07, 0.06);
      part(head, G.sph, eye, 0, -0.02, 0.255, 0.03, 0.022, 0.02);
      if (sp === "panda") for (const s of [-1, 1]) part(head, G.sph, mat("#1d1d1d"), s * 0.095, 0.055, 0.175, 0.065, 0.075, 0.04, 0, 0, s * 0.5);
      break;
    case "mouse":
      for (const [p, s] of [[earL, -1], [earR, 1]]) { part(p, G.sph, B, s * 0.04, 0.05, -0.02, 0.12, 0.12, 0.03); part(p, G.sph, pink, s * 0.04, 0.05, 0.0, 0.08, 0.08, 0.02); }
      part(head, G.cone, B, 0, -0.03, 0.23, 0.07, 0.12, 0.07, Math.PI / 2);
      part(head, G.sph, pink, 0, -0.03, 0.29, 0.025, 0.025, 0.025);
      break;
    case "capybara":
      for (const p of [earL, earR]) part(p, G.sph, mat(c.accent), 0, -0.02, -0.06, 0.045, 0.035, 0.03);
      part(head, G.sph, mat("#3b2a20"), 0, 0.0, 0.33, 0.07, 0.04, 0.025);
      break;
    case "penguin": case "duck":
      part(head, G.box, A, 0, -0.04, 0.25, sp === "duck" ? 0.16 : 0.08, 0.05, sp === "duck" ? 0.14 : 0.12);
      if (sp === "duck") for (let k = 0; k < 3; k++) part(head, G.sph, B, (k - 1) * 0.03, 0.24, -0.02, 0.03, 0.06, 0.03, 0, 0, (k - 1) * 0.4);
      break;
    case "axolotl":
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) part(head, G.cap, A, s * (0.22 + k * 0.01), 0.08 - k * 0.07, -0.03, 0.025, 0.1, 0.025, 0, 0, s * (1.1 - k * 0.35));
      part(head, G.box, mat("#5a2a3a"), 0, -0.05, 0.215, 0.14, 0.015, 0.02);
      break;
    case "dragon":
      for (const [p, s] of [[earL, -1], [earR, 1]]) part(p, G.cone, A, 0, 0.07, -0.04, 0.045, 0.16, 0.045, -0.4, 0, -s * 0.2);
      part(head, G.sph, B, 0, -0.04, 0.19, 0.13, 0.09, 0.1);
      for (const s of [-1, 1]) part(head, G.sph, eye, s * 0.04, -0.03, 0.285, 0.015, 0.015, 0.01);
      break;
    case "unicorn":
      part(head, G.cone, A, 0, 0.27, 0.1, 0.035, 0.22, 0.035, 0.3);
      for (const [p, s] of [[earL, -1], [earR, 1]]) part(p, G.cone, B, 0, 0.05, -0.02, 0.05, 0.12, 0.04, 0, 0, -s * 0.3);
      ["#ff6b8a", "#ffb84d", "#fff36b", "#6bffb0", "#6bc8ff", "#b48cff"].forEach((col, k) => part(head, G.sph, mat(col, fin === "crystal" ? "crystal" : "glossy"), 0, 0.2 - k * 0.07, -0.16 - k * 0.025, 0.06, 0.06, 0.06));
      part(head, G.sph, pink, 0, -0.04, 0.22, 0.05, 0.035, 0.03);
      break;
    case "robot": {
      for (const [p, s] of [[earL, -1], [earR, 1]]) { part(p, G.cone, B, 0, 0.07, 0, 0.08, 0.14, 0.06, 0, 0, -s * 0.3); part(p, G.cone, glowM(c.accent), 0, 0.06, 0.03, 0.035, 0.07, 0.01, 0, 0, -s * 0.3); }
      part(head, G.cyl, mat("#50555c", "metal"), 0, 0.28, 0, 0.012, 0.14, 0.012);
      fx.blink = part(head, G.sph, glowM("#ff3b5c"), 0, 0.36, 0, 0.035, 0.035, 0.035);
      for (const s of [-1, 1]) part(head, G.cyl, mat("#50555c", "metal"), s * 0.235, 0.02, 0, 0.05, 0.02, 0.05, 0, 0, Math.PI / 2);
      ["#ff3b5c", "#ffd23f", "#3bff8a"].forEach((col, k) => part(body, G.sph, glowM(col), (k - 1) * 0.07, 0.42, 0.27, 0.025, 0.025, 0.015));
      break;
    }
    case "alien":
      for (const s of [-1, 1]) {
        const a = pivot(head, s * 0.09, 0.27, 0);
        part(a, G.cyl, B, 0, 0.09, 0, 0.012, 0.18, 0.012, 0, 0, -s * 0.35);
        part(a, G.sph, glowM(c.accent), s * 0.035, 0.185, 0, 0.04, 0.04, 0.04);
        const gs = glowSprite(c.accent, 0.24); gs.position.set(s * 0.035, 0.185, 0); a.add(gs);
      }
      break;
    case "mushroom": {
      part(head, G.dome, mat(c.accent, "glossy"), 0, 0.12, 0, 0.38, 0.24, 0.36);
      part(head, G.cyl, Bl, 0, 0.12, 0, 0.36, 0.01, 0.34);
      const dot = mat("#fff8ee", "glossy");
      for (const [th, ph] of [[0.15, 0], [0.75, 0.2], [0.8, 1.4], [0.85, -1.2], [0.6, 2.5], [0.7, -2.4], [1.15, 0.75], [1.15, -0.6], [1.2, 2], [1.2, -1.9], [0.5, 3.6]]) {
        const [x, y, z] = onSurf(0, 0.12, 0, 0.38, 0.24, 0.36, th, ph);
        part(head, G.sph, dot, x, y, z, 0.05, 0.022, 0.05, 0, 0, 0);
      }
      break;
    }
    case "pumpkin":
      part(head, G.cyl, mat("#3f6b2a"), 0, 0.25, -0.01, 0.03, 0.1, 0.03, 0.2);
      part(head, G.sph, mat("#5a9a3a"), 0.07, 0.25, 0, 0.07, 0.015, 0.04, 0, 0.4, -0.3);
      break;
    case "jelly": {
      const rim = mat(c.accent, "glow");
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; part(head, G.sph, rim, Math.sin(a) * 0.33, -0.1, Math.cos(a) * 0.31, 0.06, 0.035, 0.06); }
      break;
    }
    case "phoenix": {
      part(head, G.cone, mat("#ffb020", "glossy"), 0, -0.03, 0.27, 0.05, 0.1, 0.05, Math.PI / 2);
      const fl = mat(c.accent, "fire");
      for (const [x, y, z, r, h, rz] of [[0, 0.28, -0.03, 0.06, 0.22, 0], [-0.07, 0.25, -0.05, 0.045, 0.16, 0.35], [0.07, 0.25, -0.05, 0.045, 0.16, -0.35]]) fx.flames.push(part(head, G.cone, fl, x, y, z, r, h, r, -0.35, 0, rz));
      break;
    }
    case "snowman": {
      part(head, G.cone, mat("#ff8a1f"), 0, -0.01, 0.3, 0.035, 0.16, 0.035, Math.PI / 2);   // морковка
      const red = mat(c.accent, "glossy");
      part(head, G.cone, red, 0, 0.3, -0.02, 0.17, 0.22, 0.17, -0.25);
      part(head, G.cyl, mat("#ffffff"), 0, 0.19, 0, 0.21, 0.05, 0.21);
      part(head, G.sph, mat("#ffffff"), 0, 0.41, -0.05, 0.06, 0.06, 0.06);
      part(body, G.tor, red, 0, 0.62, 0.02, 0.22, 0.21, 0.3, Math.PI / 2);   // шарф
      part(body, G.box, red, 0.11, 0.5, 0.21, 0.07, 0.2, 0.03, 0.15, 0, 0.15);
      const coal = mat("#1b1b22", "glossy");
      for (const y of [0.5, 0.4, 0.3]) part(body, G.sph, coal, 0, y, 0.134 + 0.15 * Math.sqrt(1 - ((y - 0.36) / 0.25) ** 2), 0.025, 0.025, 0.015);
      break;
    }
    case "dino": {
      part(head, G.sph, B, 0, -0.05, 0.14, 0.17, 0.12, 0.17);   // морда
      for (const s of [-1, 1]) part(head, G.sph, mat("#1b1210"), s * 0.05, -0.02, 0.305, 0.015, 0.012, 0.01);
      const lava = mat(c.accent, "glow");
      for (let k = 0; k < 3; k++) part(head, G.cone, lava, 0, 0.24 - k * 0.05, -0.06 - k * 0.07, 0.04, 0.1, 0.04, -0.5);
      for (const [y, z] of [[0.66, -0.16], [0.54, -0.23], [0.42, -0.26], [0.3, -0.26]]) part(body, G.cone, lava, 0, y, z - 0.01, 0.06, 0.18, 0.06, -1.15);
      for (const [th, ph] of [[1.1, 1.0], [1.6, 1.25], [1.3, -1.05], [1.85, -1.3], [0.9, 1.9], [1.5, -2.0], [2.1, 1.6], [0.75, -1.6], [2.2, -0.9]]) {   // трещины лавы
        const [x, y, z] = onSurf(0, 0.38, 0, 0.3, 0.34, 0.27, th, ph);
        part(body, G.sph, lava, x * 0.93, 0.38 + (y - 0.38) * 0.93, z * 0.93, 0.05, 0.05, 0.05);
      }
      break;
    }
  }
  if (fin === "galaxy") {   // звёзды по шерсти и своя планета
    const st = [glowM("#ffffff"), glowM(c.accent)];
    for (let k = 0; k < 14; k++) {
      const th = 0.4 + ((k * 0.61) % 1) * 2.2, ph = k * 2.4;
      const [x, y, z] = k < 9 ? onSurf(0, 0.38, 0, 0.3, 0.34, 0.27, th, ph) : onSurf(0, 0.76, 0.02, 0.25, 0.23, 0.23, th * 0.8, ph);
      part(k < 9 ? body : body, G.sph, st[k % 2], x, y, z, 0.014, 0.014, 0.014);
    }
    fx.orbit = pivot(root, 0, 0.98, 0);
    part(fx.orbit, G.sph, mat("#ff9ad5", "glossy"), 0.46, 0, 0, 0.07, 0.07, 0.07);
    part(fx.orbit, G.tor, mat(c.accent, "glossy"), 0.46, 0, 0, 0.11, 0.11, 0.1, 1.2, 0, 0.3);
  }
  if (sp === "jelly") {   // светящиеся щупальца и огонёк внутри купола
    const tm = mat(c.accent, "glow");
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + 0.2; const p = pivot(body, Math.sin(a) * 0.17, 0.62, Math.cos(a) * 0.15); part(p, G.cap, tm, 0, -0.22, 0, 0.028, 0.15, 0.028); fx.tent.push(p); }
    const core = glowSprite(c.accent, 0.9); core.position.set(0, 0.74, 0); core.material.opacity = 0.45; body.add(core);
  }
  if (sp === "ghost") for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; part(body, G.sph, B, Math.sin(a) * 0.21, 0.07, Math.cos(a) * 0.19, 0.1, 0.1, 0.1); }   // волнистый подол
  if (sp === "phoenix") for (const s of [-1, 1]) {   // крылья
    const w = pivot(body, s * 0.2, 0.55, -0.16);
    for (let k = 0; k < 3; k++) part(w, G.cap, k ? mat(c.accent, "fire") : B, s * (0.08 + k * 0.05), -k * 0.05, 0, 0.035, 0.11 - k * 0.02, 0.02, 0, 0, s * (1.1 + k * 0.25));
    fx.wings.push([w, s]);
  }
  if (fin === "fire" || fin === "ghost") { const s = glowSprite(fin === "fire" ? "#ff7a1f" : c.accent, 1.5); s.position.y = 0.55; s.material.opacity = fin === "fire" ? 0.32 : 0.22; root.add(s); }
  ears.push(earL, earR);
  // лапки
  const armL = pivot(body, -0.26, 0.5, 0.03), armR = pivot(body, 0.26, 0.5, 0.03);
  const flip = sp === "penguin";
  for (const [p, s] of [[armL, -1], [armR, 1]]) {
    if (flip) part(p, G.box, B, s * 0.02, -0.12, 0, 0.04, 0.24, 0.12, 0, 0, s * 0.2);
    else if (sp === "snowman") { const tw = mat("#6b4a2b"); part(p, G.cyl, tw, 0, -0.13, 0, 0.018, 0.28, 0.018); part(p, G.cyl, tw, s * 0.03, -0.22, 0, 0.012, 0.1, 0.012, 0, 0, s * 0.6); }
    else if (sp === "jelly") part(p, G.cap, mat(c.accent, "glow"), 0, -0.14, 0, 0.032, 0.14, 0.032);
    else { part(p, G.cap, sp === "panda" ? mat("#1d1d1d", fin) : B, 0, -0.1, 0, 0.055, 0.12, 0.055); part(p, G.sph, sp === "panda" ? mat("#1d1d1d", fin) : Bl, 0, -0.2, 0.01, 0.055, 0.05, 0.055); }
  }
  const legL = pivot(body, -0.12, 0.17, 0), legR = pivot(body, 0.12, 0.17, 0);
  if (!floats) for (const p of [legL, legR]) {
    const feet = sp === "penguin" || sp === "duck" ? A : sp === "panda" ? mat("#1d1d1d", fin) : B;
    part(p, G.cap, feet, 0, -0.07, 0, 0.065, 0.06, 0.065);
    part(p, G.sph, feet, 0, -0.14, 0.04, 0.075, 0.04, 0.1);
  }
  // хвосты и спины
  const tail = pivot(body, 0, 0.26, -0.24);
  switch (sp) {
    case "cat": part(tail, G.cap, B, 0, 0.16, -0.06, 0.035, 0.3, 0.035, -0.5); break;
    case "fox": part(tail, G.sph, B, 0, 0.08, -0.16, 0.11, 0.11, 0.26, -0.6); part(tail, G.sph, Bl, 0, 0.23, -0.34, 0.07, 0.07, 0.08, -0.6); break;
    case "raccoon": for (let k = 0; k < 4; k++) part(tail, G.cyl, k % 2 ? mat("#222222") : B, 0, 0.05 + k * 0.07, -0.08 - k * 0.06, 0.07, 0.08, 0.07, -0.7); break;
    case "bunny": case "bear": case "panda": part(tail, G.sph, sp === "panda" ? mat("#ffffff") : Bl, 0, 0, 0, 0.07, 0.07, 0.07); break;
    case "mouse": part(tail, G.cyl, pink, 0, 0.05, -0.22, 0.012, 0.45, 0.012, -1.2); break;
    case "axolotl": part(tail, G.sph, B, 0, 0.0, -0.2, 0.035, 0.12, 0.28); break;
    case "duck": case "penguin": part(tail, G.cone, B, 0, 0.0, -0.05, 0.07, 0.12, 0.05, -1.9); break;
    case "dragon":
      part(tail, G.cone, B, 0, -0.05, -0.22, 0.08, 0.4, 0.08, -1.75);
      for (const s of [-1, 1]) { const w = pivot(body, s * 0.18, 0.55, -0.2); part(w, G.cone, A, s * 0.16, 0.05, 0, 0.12, 0.34, 0.02, 0, 0, s * 1.2); }
      for (let k = 0; k < 4; k++) part(body, G.cone, A, 0, 0.66 - k * 0.12, -0.2 - k * 0.04 + (k > 1 ? 0.03 : 0), 0.035, 0.08, 0.035, -0.8);
      break;
    case "unicorn": ["#ff6b8a", "#ffb84d", "#6bffb0", "#b48cff"].forEach((col, k) => part(tail, G.sph, mat(col, "glossy"), 0, -0.04 - k * 0.06, -0.06 - k * 0.04, 0.06, 0.07, 0.06)); break;
    case "robot":
      part(tail, G.cyl, mat("#30343a", "metal"), 0, 0.12, -0.08, 0.015, 0.28, 0.015, -0.6);
      part(tail, G.sph, glowM(c.accent), 0, 0.235, -0.16, 0.03, 0.03, 0.03);
      break;
    case "phoenix":
      for (let k = 0; k < 3; k++) fx.flames.push(part(tail, G.cone, k === 1 ? mat(c.accent, "fire") : B, (k - 1) * 0.07, 0.02, -0.14, 0.05, 0.3, 0.05, -1.9, 0, (k - 1) * 0.35));
      break;
    case "dino":
      part(tail, G.cone, B, 0, -0.04, -0.22, 0.1, 0.45, 0.1, -1.75);
      part(tail, G.cone, mat(c.accent, "glow"), 0, 0.04, -0.3, 0.03, 0.08, 0.03, -1.1);
      break;
    case "frog": break;
    case "capybara": break;
  }
  // бриллиантовые — искорки
  const sparkles = [];
  if (fin === "crystal" || ch.rarity === "diamond") {
    for (let k = 0; k < 5; k++) { const s = glowSprite(c.spark || c.accent || "#aef", 0.12); s.position.set((Math.random() - 0.5) * 0.7, 0.2 + Math.random() * 0.8, (Math.random() - 0.5) * 0.6); root.add(s); sparkles.push({ s, ph: Math.random() * 6 }); }
  } else if (ch.rarity === "legendary") {
    const s = glowSprite(RARITY_COLOR.legendary, 1.4); s.position.y = 0.5; s.material.opacity = 0.25; root.add(s);
  }
  root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  let ph = 0;
  const api = {
    group: root, head, height: 1.0,
    // speed: м/с; mode: "idle" | "walk" | "run" | "scared" | "cheer"
    update(dt, speed, mode, t) {
      ph += dt * (2.5 + speed * 3.2);
      const sw = Math.min(1, speed / 2.5) * (mode === "run" ? 0.95 : 0.65);
      const s = Math.sin(ph);
      legL.rotation.x = s * sw; legR.rotation.x = -s * sw;
      if (mode === "scared") { armL.rotation.set(-2.6 + Math.sin(t * 20) * 0.2, 0, -0.3); armR.rotation.set(-2.6 - Math.sin(t * 20) * 0.2, 0, 0.3); }
      else if (mode === "cheer") { armL.rotation.set(-2.8, 0, -0.4 + Math.sin(t * 8) * 0.3); armR.rotation.set(-2.8, 0, 0.4 - Math.sin(t * 8) * 0.3); }
      else { armL.rotation.set(-s * sw * 0.9, 0, -0.12); armR.rotation.set(s * sw * 0.9, 0, 0.12); }
      body.position.y = floats ? 0.1 + Math.sin(t * 2.2) * 0.04 : Math.abs(Math.cos(ph)) * 0.05 * Math.min(1, speed) + (speed < 0.1 ? Math.sin(t * 2.4) * 0.012 : 0);
      fx.tent.forEach((p, k) => { p.rotation.x = Math.sin(t * 3 + k) * 0.25 - (mode === "run" ? 0.4 : 0); p.rotation.z = Math.cos(t * 2.3 + k * 1.7) * 0.15; });
      fx.flames.forEach((m, k) => { m.scale.y = (m.userData.h ||= m.scale.y) * (1 + Math.sin(t * 14 + k * 2) * 0.14); });
      fx.wings.forEach(([w, s]) => { w.rotation.y = s * Math.sin(t * (speed > 0.1 ? 14 : 5)) * 0.35; });
      if (fx.orbit) fx.orbit.rotation.y += dt * 1.3;
      if (fx.blink) fx.blink.visible = Math.sin(t * 4) > -0.4;
      body.rotation.x = mode === "run" ? 0.22 : 0;
      tail.rotation.y = Math.sin(t * 3) * 0.3;
      head.rotation.z = speed < 0.1 ? Math.sin(t * 1.3) * 0.06 : 0;
      for (const p of sparkles) { p.ph += dt * 3; p.s.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(p.ph)); }
    },
  };
  return api;
}

// ---------------------------------------------------------------- монстры
export const MONSTERS = {
  stalker: { name: "Сторож", desc: "Видит и слышит. Ходит дозором, увидит — погонится.", color: "#d9d4c8" },
  listener: { name: "Слухач", desc: "Слепой. Охотится только на звук — пригнись и замри.", color: "#d8b8b0" },
  hound: { name: "Нюхач", desc: "Идёт по твоему следу. Не топчись на месте.", color: "#7a2a2a" },
  statue: { name: "Гипсовый", desc: "Двигается, только когда на него не смотрят.", color: "#e8e4dc" },
  crawler: { name: "Сороконог", desc: "Очень быстрый. Боится луча фонарика.", color: "#5a2a1a" },
  shade: { name: "Тень", desc: "Выходит из темноты на шум. Свет её отгоняет.", color: "#1a1a22" },
};

function eyes(parent, color, pos, size) {
  const out = [];
  for (const [x, y, z] of pos) { part(parent, G.sphLo, mat(color, "basic"), x, y, z, size, size, size * 0.6); const s = glowSprite(color, size * 9); s.position.set(x, y, z + 0.02); parent.add(s); out.push(s); }
  return out;
}

export function makeMonster(type) {
  const root = new THREE.Group();
  const body = pivot(root, 0, 0, 0);
  let head, jaw, legs = [], arms = [], update, height = 2.3, faceZ = 0.25, segs = null, poses = null;
  const swingLegs = (ph, a) => legs.forEach((l, k) => { l.rotation.x = Math.sin(ph + (k % 2) * Math.PI) * a; });
  const swingArms = (ph, a, base = 0) => arms.forEach((l, k) => { l.rotation.x = base + Math.sin(ph + (k % 2 ? 0 : Math.PI)) * a; });
  let ph = 0;
  if (type === "stalker") {
    const coat = mat("#26262b"), skin = mat("#d9d4c8");
    for (const s of [-1, 1]) { const l = pivot(body, s * 0.14, 1.15, 0); part(l, G.cyl, coat, 0, -0.57, 0, 0.07, 1.15, 0.07); part(l, G.box, mat("#111"), 0, -1.12, 0.06, 0.12, 0.06, 0.26); legs.push(l); }
    part(body, G.box, coat, 0, 1.55, 0, 0.5, 0.85, 0.28, 0.12);
    for (const s of [-1, 1]) { const a = pivot(body, s * 0.3, 1.92, 0.05); part(a, G.cyl, coat, 0, -0.5, 0, 0.055, 1.0, 0.055); part(a, G.sph, skin, 0, -1.05, 0.03, 0.09, 0.16, 0.06); arms.push(a); }
    part(body, G.cyl, skin, 0, 2.08, 0.06, 0.05, 0.35, 0.05, 0.3);
    head = pivot(body, 0, 2.3, 0.14);
    part(head, G.sph, skin, 0, 0, 0, 0.16, 0.24, 0.16);
    part(head, G.cyl, coat, 0, 0.2, 0, 0.19, 0.06, 0.19); part(head, G.cyl, coat, 0, 0.26, 0, 0.15, 0.1, 0.15); part(head, G.box, coat, 0, 0.18, 0.18, 0.2, 0.02, 0.14, 0.2);
    jaw = part(head, G.box, mat("#1a0a0a", "basic"), 0, -0.12, 0.14, 0.1, 0.03, 0.04);
    eyes(head, "#ffffff", [[-0.06, 0.03, 0.15], [0.06, 0.03, 0.15]], 0.025);
    height = 2.55; faceZ = 0.3;
    update = (dt, sp, st, t) => { ph += dt * (1.5 + sp * 2); swingLegs(ph, Math.min(0.7, sp * 0.18)); swingArms(ph, Math.min(0.5, sp * 0.12), st === "chase" ? -0.5 : 0); body.rotation.x = st === "chase" ? 0.18 : 0.05; head.rotation.y = st === "search" ? Math.sin(t * 2) * 0.6 : 0; };
  } else if (type === "listener") {
    const skin = mat("#d8b8b0"), dark = mat("#2a0a0a", "basic");
    for (const s of [-1, 1]) { const l = pivot(body, s * 0.16, 0.95, 0); part(l, G.cyl, skin, 0, -0.47, 0, 0.07, 0.95, 0.07); legs.push(l); }
    part(body, G.sph, skin, 0, 1.3, 0, 0.3, 0.42, 0.24);
    for (let k = 0; k < 4; k++) part(body, G.box, mat("#b89890"), 0, 1.2 + k * 0.1, 0.2, 0.3, 0.02, 0.05);
    for (const s of [-1, 1]) { const a = pivot(body, s * 0.3, 1.6, 0.05); part(a, G.cyl, skin, 0, -0.55, 0, 0.05, 1.1, 0.05); part(a, G.sph, skin, 0, -1.12, 0.04, 0.08, 0.14, 0.06); arms.push(a); }
    head = pivot(body, 0, 1.85, 0.22);
    part(head, G.sph, skin, 0, 0, 0, 0.2, 0.22, 0.2);
    for (const s of [-1, 1]) { part(head, G.sph, skin, s * 0.24, 0.05, -0.02, 0.05, 0.3, 0.22, 0, 0, s * 0.25); part(head, G.sph, mat("#8a4a4a"), s * 0.25, 0.05, 0.0, 0.02, 0.2, 0.14, 0, 0, s * 0.25); }
    jaw = part(head, G.sph, dark, 0, -0.06, 0.15, 0.1, 0.06, 0.05);
    for (let k = 0; k < 5; k++) part(head, G.cone, mat("#f4f0e0"), -0.06 + k * 0.03, -0.02, 0.18, 0.012, 0.04, 0.012, Math.PI);
    height = 2.1; faceZ = 0.3;
    update = (dt, sp, st, t) => { ph += dt * (1.2 + sp * 2); swingLegs(ph, Math.min(0.7, sp * 0.15)); swingArms(ph, 0.25, -0.3); body.rotation.x = 0.35 + (st === "listen" ? Math.sin(t * 6) * 0.05 : 0); head.rotation.z = st === "listen" ? Math.sin(t * 2) * 0.35 : Math.sin(t * 0.8) * 0.1; jaw.scale.y = 0.06 + Math.max(0, Math.sin(t * 5)) * 0.03; };
  } else if (type === "hound") {
    const skin = mat("#3a2f2c"), bone = mat("#cfc6b0");
    part(body, G.sph, skin, 0, 0.85, 0, 0.3, 0.3, 0.75);
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) part(body, G.box, bone, s * 0.26, 0.85, -0.2 + k * 0.16, 0.03, 0.42, 0.04, 0, 0, s * 0.25);
    for (const [x, z] of [[-0.18, 0.45], [0.18, 0.45], [-0.18, -0.5], [0.18, -0.5]]) { const l = pivot(body, x, 0.8, z); part(l, G.cyl, skin, 0, -0.4, 0, 0.05, 0.8, 0.05); legs.push(l); }
    head = pivot(body, 0, 1.05, 0.75);
    part(head, G.box, skin, 0, 0, 0.1, 0.26, 0.24, 0.4);
    part(head, G.box, bone, 0, -0.05, 0.38, 0.18, 0.14, 0.26);
    jaw = part(head, G.box, mat("#1a0606", "basic"), 0, -0.13, 0.36, 0.16, 0.04, 0.24);
    for (let k = 0; k < 6; k++) part(head, G.cone, mat("#f4f0e0"), -0.06 + (k % 3) * 0.06, -0.1, 0.28 + (k >> 1) * 0.06, 0.012, 0.05, 0.012, Math.PI);
    eyes(head, "#ff3030", [[-0.1, 0.06, 0.27], [0.1, 0.06, 0.27], [-0.04, -0.02, 0.52], [0.04, -0.02, 0.52]], 0.022);
    const tail = pivot(body, 0, 0.95, -0.72); part(tail, G.cyl, skin, 0, 0, -0.3, 0.025, 0.6, 0.025, 1.3);
    height = 1.3; faceZ = 0.6;
    update = (dt, sp, st, t) => { ph += dt * (2 + sp * 2.4); legs.forEach((l, k) => { l.rotation.x = Math.sin(ph + (k === 0 || k === 3 ? 0 : Math.PI)) * Math.min(0.8, sp * 0.2); }); head.rotation.x = st === "sniff" ? 0.5 + Math.sin(t * 10) * 0.08 : 0; tail.rotation.y = Math.sin(t * 4) * 0.3; };
  } else if (type === "statue") {
    const pl = mat("#e8e4dc"), crack = mat("#5a5550");
    for (const s of [-1, 1]) { const l = pivot(body, s * 0.15, 1.0, 0); part(l, G.box, pl, 0, -0.5, 0, 0.16, 1.0, 0.18); legs.push(l); }
    part(body, G.box, pl, 0, 1.45, 0, 0.55, 0.9, 0.3);
    part(body, G.box, crack, 0.1, 1.6, 0.16, 0.02, 0.4, 0.01, 0, 0, 0.4);
    for (const s of [-1, 1]) { const a = pivot(body, s * 0.34, 1.85, 0); part(a, G.box, pl, 0, -0.45, 0, 0.14, 0.9, 0.14); part(a, G.box, pl, 0, -0.95, 0.02, 0.12, 0.16, 0.08); arms.push(a); }
    head = pivot(body, 0, 2.12, 0.02);
    part(head, G.sph, pl, 0, 0, 0, 0.2, 0.25, 0.2);
    for (const s of [-1, 1]) part(head, G.sph, mat("#050505", "basic"), s * 0.075, 0.04, 0.17, 0.045, 0.06, 0.03);
    jaw = part(head, G.box, mat("#050505", "basic"), 0, -0.1, 0.18, 0.08, 0.02, 0.02);
    part(head, G.box, crack, -0.05, 0.12, 0.19, 0.015, 0.14, 0.01, 0, 0, -0.5);
    height = 2.35; faceZ = 0.25;
    poses = [[-0.3, 0.2, 0, 0], [-1.4, -1.4, 0, 0], [-2.6, 0.1, 0.3, 0], [0.2, -2.2, -0.2, 0.3], [-1.0, -0.2, 0.1, -0.3]];
    update = () => { };
  } else if (type === "crawler") {
    const shell = mat("#5a2a1a", "glossy"), legm = mat("#2a1410");
    segs = [];
    for (let k = 0; k < 9; k++) {
      const s = pivot(root, 0, 0, 0);
      const r = 0.24 - k * 0.012;
      part(s, G.sph, shell, 0, 0.32, 0, r, r * 0.8, r * 1.1);
      for (const side of [-1, 1]) { const l = pivot(s, side * r * 0.8, 0.3, 0); part(l, G.cyl, legm, side * 0.16, -0.12, 0, 0.018, 0.4, 0.018, 0, 0, side * 1.0); legs.push(l); }
      segs.push({ o: s, r });
    }
    head = segs[0].o;
    part(head, G.sph, shell, 0, 0.38, 0.18, 0.22, 0.2, 0.2);
    for (const s of [-1, 1]) part(head, G.cone, mat("#d8cbb0"), s * 0.09, 0.3, 0.38, 0.03, 0.18, 0.03, Math.PI / 2 + 0.3, 0, -s * 0.4);
    jaw = part(head, G.sph, mat("#1a0606", "basic"), 0, 0.32, 0.36, 0.08, 0.05, 0.03);
    eyes(head, "#ffe14a", [[-0.08, 0.48, 0.33], [0.08, 0.48, 0.33], [-0.14, 0.42, 0.3], [0.14, 0.42, 0.3]], 0.025);
    height = 0.8; faceZ = 0.4;
    update = (dt, sp, st, t) => { ph += dt * (4 + sp * 4); legs.forEach((l, k) => { l.rotation.x = Math.sin(ph + k * 0.9) * 0.5; }); };
  } else {   // shade
    const blk = mat("#07070a", "black");
    part(body, G.cone, blk, 0, 1.1, 0, 0.35, 1.9, 0.3, Math.PI);
    part(body, G.sph, blk, 0, 1.75, 0, 0.32, 0.45, 0.26);
    for (const s of [-1, 1]) { const a = pivot(body, s * 0.3, 1.95, 0); part(a, G.cone, blk, 0, -0.65, 0, 0.06, 1.3, 0.06, Math.PI); arms.push(a); }
    head = pivot(body, 0, 2.3, 0.04);
    part(head, G.sph, blk, 0, 0, 0, 0.2, 0.26, 0.2);
    jaw = part(head, G.sph, mat("#000000", "basic"), 0, -0.1, 0.16, 0.06, 0.04, 0.03);
    eyes(head, "#e8f4ff", [[-0.07, 0.04, 0.17], [0.07, 0.04, 0.17]], 0.03);
    for (let k = 0; k < 6; k++) { const s = glowSprite("#000000", 0.6); s.material.blending = THREE.NormalBlending; s.material.opacity = 0.5; s.position.set((Math.random() - 0.5) * 0.5, 0.2 + k * 0.25, (Math.random() - 0.5) * 0.4); body.add(s); }
    height = 2.45; faceZ = 0.3;
    update = (dt, sp, st, t) => { body.position.y = 0.12 + Math.sin(t * 1.7) * 0.06; arms.forEach((a, k) => { a.rotation.z = (k ? 1 : -1) * (0.15 + Math.sin(t * 1.3 + k) * 0.1); }); };
  }
  return {
    group: root, head, jaw, height, faceZ, segs, type,
    update(dt, sp, st, t) { update(dt, sp, st, t); },
    // Гипсовый меняет позу, пока на него не смотрят
    pose(k) { if (!poses) return; const p = poses[k % poses.length]; arms[0].rotation.x = p[0]; arms[1].rotation.x = p[1]; head.rotation.z = p[2]; head.rotation.y = p[3]; },
    scare(k) {   // открыть пасть и поднять руки (для скримера)
      if (jaw) jaw.scale.y = (jaw.userData.sy || (jaw.userData.sy = jaw.scale.y)) * (1 + k * 6);
      arms.forEach((a, i) => { a.rotation.x = -1.4 * k; a.rotation.z = (i ? 1 : -1) * 0.5 * k; });
    },
  };
}

// ---------------------------------------------------------------- добыча
export function makeItem(shape, color, tier) {
  const g = new THREE.Group();
  const fin = tier >= 5 ? "metal" : tier >= 3 ? "glossy" : "matte";
  const M = mat(color, fin);
  const dark = mat("#2a2a2a");
  switch (shape) {
    case "box": part(g, G.box, M, 0, 0.13, 0, 0.3, 0.26, 0.24); part(g, G.box, mat("#d8c8a0"), 0, 0.13, 0, 0.31, 0.04, 0.25); break;
    case "bar": part(g, G.box, M, 0, 0.06, 0, 0.34, 0.11, 0.15); part(g, G.box, M, 0, 0.13, 0, 0.26, 0.05, 0.1); break;
    case "can": part(g, G.cyl, mat("#b8bcc4", "metal"), 0, 0.09, 0, 0.08, 0.18, 0.08); part(g, G.cyl, M, 0, 0.09, 0, 0.082, 0.1, 0.082); break;
    case "bottle": part(g, G.cyl, mat(color, "crystal"), 0, 0.12, 0, 0.07, 0.24, 0.07); part(g, G.cyl, mat(color, "crystal"), 0, 0.28, 0, 0.025, 0.1, 0.025); part(g, G.cyl, dark, 0, 0.34, 0, 0.028, 0.03, 0.028); break;
    case "gem": part(g, G.oct, mat(color, "crystal"), 0, 0.16, 0, 0.12, 0.16, 0.12); break;
    case "sphere": part(g, G.sph, M, 0, 0.12, 0, 0.12, 0.12, 0.12); break;
    case "phone": part(g, G.box, dark, 0, 0.02, 0, 0.1, 0.02, 0.19, 0.0); part(g, G.box, mat(color, "basic"), 0, 0.032, 0, 0.085, 0.005, 0.16); break;
    case "toy": part(g, G.sph, M, 0, 0.1, 0, 0.1, 0.11, 0.09); part(g, G.sph, M, 0, 0.24, 0, 0.08, 0.08, 0.08); for (const s of [-1, 1]) part(g, G.sph, M, s * 0.06, 0.31, 0, 0.03, 0.03, 0.02); part(g, G.sph, dark, 0, 0.24, 0.07, 0.015, 0.015, 0.01); break;
    case "crown": part(g, G.cyl, mat(color, "metal"), 0, 0.06, 0, 0.12, 0.1, 0.12); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; part(g, G.cone, mat(color, "metal"), Math.cos(a) * 0.11, 0.15, Math.sin(a) * 0.11, 0.03, 0.09, 0.03); part(g, G.sph, mat("#ff3a5a", "crystal"), Math.cos(a) * 0.12, 0.07, Math.sin(a) * 0.12, 0.02, 0.02, 0.02); } break;
    case "coin": part(g, G.cyl, mat(color, "metal"), 0, 0.11, 0, 0.11, 0.025, 0.11, Math.PI / 2); break;
    case "statue": part(g, G.cyl, dark, 0, 0.03, 0, 0.09, 0.06, 0.09); part(g, G.cyl, M, 0, 0.15, 0, 0.05, 0.2, 0.05); part(g, G.sph, M, 0, 0.28, 0, 0.06, 0.06, 0.06); break;
    case "vase": part(g, G.sph, M, 0, 0.13, 0, 0.11, 0.13, 0.11); part(g, G.cyl, M, 0, 0.27, 0, 0.045, 0.1, 0.045); part(g, G.cyl, M, 0, 0.32, 0, 0.065, 0.02, 0.065); break;
    case "book": part(g, G.box, M, 0, 0.03, 0, 0.2, 0.06, 0.27); part(g, G.box, mat("#f2eee2"), 0.012, 0.03, 0, 0.18, 0.05, 0.26); break;
    case "battery": part(g, G.cyl, M, 0, 0.09, 0, 0.045, 0.18, 0.045); part(g, G.cyl, mat("#c8c8c8", "metal"), 0, 0.19, 0, 0.018, 0.02, 0.018); part(g, G.cyl, dark, 0, 0.05, 0, 0.046, 0.05, 0.046); break;
    case "watch": part(g, G.tor, mat(color, "metal"), 0, 0.1, 0, 0.09, 0.09, 0.2); part(g, G.cyl, mat("#f4f4f4", "glossy"), 0, 0.1, 0, 0.07, 0.02, 0.07, Math.PI / 2); break;
    case "cup": part(g, G.cyl, M, 0, 0.09, 0, 0.08, 0.18, 0.08); part(g, G.tor, M, 0.1, 0.1, 0, 0.05, 0.05, 0.05); break;
    case "disk": part(g, G.cyl, mat(color, "metal"), 0, 0.12, 0, 0.12, 0.01, 0.12, Math.PI / 2); part(g, G.cyl, dark, 0, 0.12, 0, 0.03, 0.012, 0.03, Math.PI / 2); break;
    case "bag": part(g, G.sph, M, 0, 0.12, 0, 0.16, 0.13, 0.1); part(g, G.tor, dark, 0, 0.26, 0, 0.07, 0.07, 0.07); break;
    default: part(g, G.box, M, 0, 0.12, 0, 0.24, 0.24, 0.24);
  }
  if (tier >= 4) { const s = glowSprite(tier >= 6 ? "#9ff8ff" : "#ffd35a", 0.6 + tier * 0.08); s.position.y = 0.16; s.material.opacity = 0.55; g.add(s); g.userData.glow = s; }
  return g;
}

// ---------------------------------------------------------------- сундук (в меню)
export const CHEST_LOOK = {
  common: { body: "#8a6a4a", band: "#6a6f78", glow: "#dfe6ee" },
  rare: { body: "#2f5f9e", band: "#c8d2de", glow: "#6fb8ff" },
  epic: { body: "#5a2f8a", band: "#e0b84a", glow: "#c890ff" },
  legendary: { body: "#a86a10", band: "#ffe08a", glow: "#ffcf4a" },
  diamond: { body: "#2ab8d8", band: "#f2ffff", glow: "#8ff6ff" },
};
export function makeChest(kind) {
  const L = CHEST_LOOK[kind] || CHEST_LOOK.common;
  const fin = kind === "diamond" ? "crystal" : kind === "legendary" ? "metal" : "glossy";
  const g = new THREE.Group();
  const body = mat(L.body, fin), band = mat(L.band, "metal");
  part(g, G.box, body, 0, 0.3, 0, 1.1, 0.6, 0.7);
  for (const x of [-0.4, 0.4]) part(g, G.box, band, x, 0.3, 0, 0.08, 0.62, 0.72);
  const lid = pivot(g, 0, 0.6, -0.35);
  const half = new THREE.CylinderGeometry(0.35, 0.35, 1.1, 14, 1, false, 0, Math.PI);
  const lm = new THREE.Mesh(half, body); lm.rotation.z = Math.PI / 2; lm.position.set(0, 0, 0.35); lid.add(lm);
  for (const x of [-0.4, 0.4]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 14, 1, false, 0, Math.PI), band); b.rotation.z = Math.PI / 2; b.position.set(x, 0, 0.35); lid.add(b); }
  part(g, G.box, mat("#ffd35a", "metal"), 0, 0.5, 0.36, 0.16, 0.2, 0.04);
  const inner = glowSprite(L.glow, 1.6); inner.position.set(0, 0.7, 0); inner.material.opacity = 0; g.add(inner);
  return { group: g, lid, inner, glow: L.glow };
}

// ---------------------------------------------------------------- лапки от первого лица
export function makePaws(ch) {
  const c = ch.colors || { body: "#999", belly: "#ddd" };
  const fin = ch.finish || "matte";
  const g = new THREE.Group();
  const B = mat(c.body, fin), P = mat(c.belly, fin === "crystal" ? "crystal" : "matte");
  const L = pivot(g, -0.36, -0.45, -0.58), R = pivot(g, 0.33, -0.43, -0.55);
  for (const p of [L, R]) { part(p, G.cap, B, 0, 0, 0.12, 0.07, 0.25, 0.07, Math.PI / 2 - 0.25); part(p, G.sph, P, 0, 0.05, -0.1, 0.08, 0.07, 0.09); }
  // фонарик в правой лапе
  const fl = pivot(R, 0.02, 0.1, -0.12);
  part(fl, G.cyl, mat("#30343a", "metal"), 0, 0, 0, 0.035, 0.22, 0.035, Math.PI / 2);
  part(fl, G.cyl, mat("#50555c", "metal"), 0, 0, -0.12, 0.05, 0.05, 0.05, Math.PI / 2);
  const lens = part(fl, G.cyl, mat("#fff8d0", "basic"), 0, 0, -0.146, 0.04, 0.005, 0.04, Math.PI / 2);
  // предмет в левой лапе (последний подобранный)
  const hold = pivot(L, 0.02, 0.12, -0.16);
  return { group: g, L, R, lens, hold };
}

// табличка с текстом над головой (имя бота, крик)
export function textSprite(text, color = "#ffffff", bg = "rgba(0,0,0,0.55)", scale = 0.5) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  const x = c.getContext("2d");
  const draw = (t, col) => {
    x.clearRect(0, 0, 256, 64);
    x.font = "bold 30px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
    const w = Math.min(250, x.measureText(t).width + 24);
    x.fillStyle = bg; x.beginPath(); x.roundRect ? x.roundRect(128 - w / 2, 8, w, 48, 14) : x.rect(128 - w / 2, 8, w, 48); x.fill();
    x.fillStyle = col; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 128, 33, 240);
  };
  draw(text, color);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(scale * 4, scale, 1);
  s.userData.set = (t, col) => { draw(t, col || color); tex.needsUpdate = true; };
  return s;
}
