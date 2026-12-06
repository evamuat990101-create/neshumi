// Карта: генерация по зерну (сетка клеток 3×3 м), постройка 3D, проходимость, поиск пути, видимость.
// Клетки: 0 — стена, 1 — пол, 2 — пол с препятствием в центре (стол, колонна) — монстры и боты обходят.
import * as THREE from "./three.module.min.js";

export const CELL = 3, WALL_H = 3;

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const r = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return r;
}

const LAYOUTS = {
  rooms: { rooms: 0.9, rmin: 3, rmax: 7, straight: 0.45, extra: 0.05, braid: 0.3, prune: 0.6 },
  maze: { rooms: 0.25, rmin: 3, rmax: 3, straight: 0.15, extra: 0.05, braid: 0.5, prune: 0.2 },
  halls: { rooms: 0.8, rmin: 5, rmax: 9, straight: 0.6, extra: 0.08, braid: 0.45, prune: 0.8, pillars: true },
  tunnels: { rooms: 0.3, rmin: 3, rmax: 5, straight: 0.85, extra: 0.04, braid: 0.35, prune: 0.4 },
  mixed: { rooms: 0.6, rmin: 3, rmax: 9, straight: 0.5, extra: 0.06, braid: 0.35, prune: 0.55, pillars: true },
};

// стиль стен, пола и потолка для каждой карты (рисуются процедурно)
const TEX_STYLE = {
  detsad_romashka: ["paint2", "parquet", "plaster"],
  shkola_13: ["paint2", "linoleum", "plaster"],
  yellow_corridors: ["wallpaper", "carpet", "panels"],
  gorbolnitsa_3: ["tiles2", "linoleum", "panels"],
  tc_galaktika: ["metal", "checker", "panels"],
  metro_zarechnaya: ["tiles", "tiles", "concrete"],
  akvapark_laguna: ["tiles", "tiles", "concrete"],
  zavod_flooded: ["brick", "concrete", "concrete"],
  bunker_obekt7: ["paint2", "concrete", "concrete"],
  nii_gorizont: ["metal", "linoleum", "panels"],
};

// ---------------------------------------------------------------- генерация
export function generate(map, seed) {
  const n = map.size | 1;
  const L = LAYOUTS[map.layout] || LAYOUTS.rooms;
  const R = makeRng(seed);
  const g = new Uint8Array(n * n);          // 0 стена, 1 пол
  const region = new Int32Array(n * n).fill(-1);
  const isRoom = new Uint8Array(n * n);
  const I = (x, z) => z * n + x;
  const inside = (x, z) => x > 0 && z > 0 && x < n - 1 && z < n - 1;
  let regions = 0;
  const rooms = [];

  // 1. комнаты (нечётные координаты и размеры — так они стыкуются с лабиринтом)
  const attempts = Math.round(L.rooms * n * n / 30);
  for (let a = 0; a < attempts; a++) {
    const w = (R.int(L.rmin, L.rmax) | 1), h = (R.int(L.rmin, L.rmax) | 1);
    if (w > n - 4 || h > n - 4) continue;
    const x = (R.int(0, ((n - w - 1) >> 1) - 1) << 1) + 1, z = (R.int(0, ((n - h - 1) >> 1) - 1) << 1) + 1;
    if (x + w > n - 1 || z + h > n - 1) continue;
    let ok = true;
    for (const r of rooms) if (x - 1 <= r.x + r.w && x + w + 1 >= r.x && z - 1 <= r.z + r.h && z + h + 1 >= r.z) { ok = false; break; }
    if (!ok) continue;
    const id = regions++;
    rooms.push({ x, z, w, h, id });
    for (let zz = z; zz < z + h; zz++) for (let xx = x; xx < x + w; xx++) { g[I(xx, zz)] = 1; region[I(xx, zz)] = id; isRoom[I(xx, zz)] = 1; }
  }
  // 2. лабиринт в оставшихся нечётных клетках
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let z = 1; z < n - 1; z += 2) for (let x = 1; x < n - 1; x += 2) {
    if (g[I(x, z)]) continue;
    const id = regions++;
    const stack = [[x, z]];
    g[I(x, z)] = 1; region[I(x, z)] = id;
    let last = null;
    while (stack.length) {
      const [cx, cz] = stack[stack.length - 1];
      const opts = DIRS.filter(([dx, dz]) => { const nx = cx + dx * 2, nz = cz + dz * 2; return inside(nx, nz) && !g[I(nx, nz)]; });
      if (!opts.length) { stack.pop(); last = null; continue; }
      let d = last && opts.some((o) => o[0] === last[0] && o[1] === last[1]) && R() < L.straight ? last : R.pick(opts);
      const mx = cx + d[0], mz = cz + d[1], nx = cx + d[0] * 2, nz = cz + d[1] * 2;
      g[I(mx, mz)] = 1; region[I(mx, mz)] = id; g[I(nx, nz)] = 1; region[I(nx, nz)] = id;
      stack.push([nx, nz]); last = d;
    }
  }
  // 3. соединяем области (система непересекающихся множеств), немного лишних проходов — для петель
  const parent = Array.from({ length: regions }, (_, i) => i);
  const find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  const conns = [];
  for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) {
    if (g[I(x, z)]) continue;
    const a = g[I(x - 1, z)] && g[I(x + 1, z)] ? [region[I(x - 1, z)], region[I(x + 1, z)]]
      : g[I(x, z - 1)] && g[I(x, z + 1)] ? [region[I(x, z - 1)], region[I(x, z + 1)]] : null;
    if (a && a[0] !== a[1] && a[0] >= 0 && a[1] >= 0) conns.push([x, z, a[0], a[1]]);
  }
  R.shuffle(conns);
  for (const [x, z, a, b] of conns) {
    const ra = find(a), rb = find(b);
    if (ra !== rb) { parent[ra] = rb; g[I(x, z)] = 1; region[I(x, z)] = b; }
    else if (R() < L.extra) { g[I(x, z)] = 1; region[I(x, z)] = b; }
  }
  // 4. тупики: часть соединяем с соседним коридором (петли, чтобы было куда убегать), часть убираем
  const floorN = (x, z) => DIRS.reduce((s, [dx, dz]) => s + (g[I(x + dx, z + dz)] ? 1 : 0), 0);
  for (let pass = 0; pass < 2; pass++) {
    const ends = [];
    for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) if (g[I(x, z)] && !isRoom[I(x, z)] && floorN(x, z) === 1) ends.push([x, z]);
    R.shuffle(ends);
    for (const [x, z] of ends) {
      if (!g[I(x, z)] || floorN(x, z) !== 1) continue;
      const r = R();
      if (r < L.braid) {
        const opts = DIRS.filter(([dx, dz]) => inside(x + dx * 2, z + dz * 2) && !g[I(x + dx, z + dz)] && g[I(x + dx * 2, z + dz * 2)]);
        if (opts.length) { const [dx, dz] = R.pick(opts); g[I(x + dx, z + dz)] = 1; }
      } else if (r < L.braid + L.prune * (1 - L.braid)) {
        let cx = x, cz = z, guard = 0;
        while (g[I(cx, cz)] && !isRoom[I(cx, cz)] && floorN(cx, cz) === 1 && guard++ < n * 4) {
          g[I(cx, cz)] = 0;
          const d = DIRS.find(([dx, dz]) => g[I(cx + dx, cz + dz)]);
          if (!d) break;
          cx += d[0]; cz += d[1];
        }
      }
    }
  }
  // 5. лифт: ниша (клетка стены с одним полом рядом) у случайного угла
  const corner = R.pick([[1, 1], [n - 2, 1], [1, n - 2], [n - 2, n - 2]]);
  let lift = -1, liftDir = null, best = 1e9;
  for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) {
    if (g[I(x, z)]) continue;
    const fl = DIRS.filter(([dx, dz]) => g[I(x + dx, z + dz)]);
    if (fl.length !== 1) continue;
    const [dx, dz] = fl[0];
    // по бокам ниши — стены, чтобы получилась «кабина»
    if (g[I(x + dz, z + dx)] || g[I(x - dz, z - dx)]) continue;
    const d = Math.abs(x - corner[0]) + Math.abs(z - corner[1]);
    if (d < best) { best = d; lift = I(x, z); liftDir = [dx, dz]; }
  }
  if (lift < 0) {   // запасной случай (почти не бывает): первая клетка пола
    for (let i = 0; i < n * n; i++) if (g[i]) { lift = i; break; }
    liftDir = DIRS.find(([dx, dz]) => g[lift + dz * n + dx]) || [1, 0];
  }
  g[lift] = 1;
  // 6. всё ли достижимо от лифта; если нет — прорубаем проход
  for (let guard = 0; guard < 50; guard++) {
    const d = bfsRaw(g, n, lift, (i) => g[i] >= 1);
    let lost = -1;
    for (let i = 0; i < n * n; i++) if (g[i] && d[i] < 0) { lost = i; break; }
    if (lost < 0) break;
    // идём от потерянной клетки к ближайшей достижимой по прямой
    let x = lost % n, z = (lost / n) | 0;
    const lx = lift % n, lz = (lift / n) | 0;
    while (d[I(x, z)] < 0) {
      if (Math.abs(lx - x) > Math.abs(lz - z)) x += Math.sign(lx - x); else z += Math.sign(lz - z);
      if (!inside(x, z)) break;
      g[I(x, z)] = 1;
      if (d[I(x, z)] >= 0) break;
      // если вошли в уже связанную область через стену — проверим на следующем витке
      if (DIRS.some(([dx, dz]) => d[I(x + dx, z + dz)] >= 0)) break;
    }
  }
  // комнаты-«залы»: колонны и препятствия по центру (клетки 2: не ходить, но вокруг всегда есть обход)
  const blocked = new Uint8Array(n * n);
  const liftX = lift % n, liftZ = (lift / n) | 0;
  const nearLift = (i) => Math.abs((i % n) - liftX) + Math.abs(((i / n) | 0) - liftZ) <= 2;
  for (const r of rooms) {
    if (r.w < 3 || r.h < 3) continue;
    for (let z = r.z + 1; z < r.z + r.h - 1; z++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
      const i = I(x, z);
      if (nearLift(i)) continue;
      let all = true;
      for (let dz = -1; dz <= 1 && all; dz++) for (let dx = -1; dx <= 1; dx++) if (!g[I(x + dx, z + dz)] || blocked[I(x + dx, z + dz)]) { all = false; break; }
      if (!all) continue;
      const pillarRoom = L.pillars && r.w >= 5 && r.h >= 5;
      if (pillarRoom ? ((x - r.x) % 2 === 1 && (z - r.z) % 2 === 1 && R() < 0.85) : R() < 0.22) blocked[i] = pillarRoom ? 2 : 1;
    }
  }
  for (let i = 0; i < n * n; i++) if (blocked[i]) g[i] = 2;
  return { n, g, isRoom, rooms, lift, liftDir, blocked, R };
}

function bfsRaw(g, n, from, pass) {
  const d = new Int16Array(n * n).fill(-1);
  const q = new Int32Array(n * n);
  let h = 0, t = 0;
  d[from] = 0; q[t++] = from;
  while (h < t) {
    const i = q[h++], x = i % n, z = (i / n) | 0;
    const nb = [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, z > 0 ? i - n : -1, z < n - 1 ? i + n : -1];
    for (const j of nb) if (j >= 0 && d[j] < 0 && pass(j)) { d[j] = d[i] + 1; q[t++] = j; }
  }
  return d;
}

// ---------------------------------------------------------------- текстуры (рисуются на лету)
const texCache = new Map();
function canvasTex(key, draw, size = 256) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement("canvas"); c.width = c.height = size;
  const x = c.getContext("2d");
  draw(x, size, makeRng(key.length * 7919 + 13));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
function noise(x, s, R, n, a, light) {
  for (let i = 0; i < n; i++) {
    const v = light ? 255 : 0;
    x.fillStyle = `rgba(${v},${v},${v},${R() * a})`;
    const w = 1 + R() * 3;
    x.fillRect(R() * s, R() * s, w, w);
  }
}
function stains(x, s, R, n) {
  for (let i = 0; i < n; i++) {
    const cx = R() * s, cy = R() * s, r = 8 + R() * 40;
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, `rgba(40,30,20,${0.08 + R() * 0.12})`); gr.addColorStop(1, "rgba(40,30,20,0)");
    x.fillStyle = gr; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
}
const TEX = {
  paint2: (x, s, R) => {   // крашеная панель снизу, побелка сверху — как в школах и больницах
    x.fillStyle = "#f0f0ec"; x.fillRect(0, 0, s, s);
    x.fillStyle = "#a9aaa6"; x.fillRect(0, s * 0.42, s, s * 0.58);
    x.fillStyle = "#6c6c68"; x.fillRect(0, s * 0.42, s, 3);
    x.fillStyle = "#57574f"; x.fillRect(0, s * 0.95, s, s * 0.05);
    noise(x, s, R, 900, 0.08); stains(x, s, R, 6);
    for (let i = 0; i < 3; i++) { x.strokeStyle = "rgba(60,60,60,0.35)"; x.beginPath(); let px = R() * s, py = s * 0.43 + R() * s * 0.5; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R() - 0.5) * 30; py += R() * 18; x.lineTo(px, py); } x.stroke(); }
  },
  wallpaper: (x, s, R) => {
    x.fillStyle = "#ebe6cf"; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "rgba(120,100,40,0.10)" : "rgba(255,255,255,0.06)"; x.fillRect(i * s / 8, 0, s / 16, s); }
    x.fillStyle = "rgba(120,100,40,0.18)";
    for (let yy = 8; yy < s; yy += 24) for (let xx = 8; xx < s; xx += 32) { x.beginPath(); x.arc(xx + ((yy / 24) % 2) * 16, yy, 3, 0, 7); x.fill(); }
    x.fillStyle = "#8f8a70"; x.fillRect(0, s * 0.96, s, s * 0.04);
    noise(x, s, R, 700, 0.07); stains(x, s, R, 9);
  },
  tiles: (x, s, R) => {
    x.fillStyle = "#e9ecec"; x.fillRect(0, 0, s, s);
    const k = 8, t = s / k;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const v = 225 + R() * 25 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * t + 1, j * t + 1, t - 2, t - 2); }
    x.fillStyle = "rgba(70,70,70,0.5)";
    for (let i = 0; i <= k; i++) { x.fillRect(i * t - 1, 0, 2, s); x.fillRect(0, i * t - 1, s, 2); }
    noise(x, s, R, 400, 0.06); stains(x, s, R, 5);
  },
  tiles2: (x, s, R) => {   // плитка до середины, сверху краска
    x.fillStyle = "#eef0ee"; x.fillRect(0, 0, s, s);
    const k = 8, t = s / k;
    for (let j = 4; j < k; j++) for (let i = 0; i < k; i++) { const v = 200 + R() * 30 | 0; x.fillStyle = `rgb(${v},${v + 6},${v})`; x.fillRect(i * t + 1, j * t + 1, t - 2, t - 2); }
    x.fillStyle = "rgba(70,70,70,0.45)";
    for (let i = 0; i <= k; i++) x.fillRect(i * t - 1, s / 2, 2, s / 2);
    for (let j = 4; j <= k; j++) x.fillRect(0, j * t - 1, s, 2);
    noise(x, s, R, 600, 0.07); stains(x, s, R, 7);
  },
  concrete: (x, s, R) => {
    x.fillStyle = "#b9b9b5"; x.fillRect(0, 0, s, s);
    noise(x, s, R, 2500, 0.12); noise(x, s, R, 800, 0.08, true); stains(x, s, R, 12);
    x.strokeStyle = "rgba(50,50,50,0.4)";
    for (let i = 0; i < 4; i++) { x.beginPath(); let px = R() * s, py = R() * s; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (R() - 0.5) * 40; py += (R() - 0.5) * 40; x.lineTo(px, py); } x.stroke(); }
  },
  brick: (x, s, R) => {
    x.fillStyle = "#8a8682"; x.fillRect(0, 0, s, s);
    const bh = s / 12, bw = s / 4;
    for (let j = 0; j < 12; j++) for (let i = -1; i < 5; i++) {
      const v = 175 + R() * 45 | 0; x.fillStyle = `rgb(${v},${v * 0.82 | 0},${v * 0.72 | 0})`;
      x.fillRect(i * bw + (j % 2) * bw / 2 + 2, j * bh + 2, bw - 4, bh - 4);
    }
    noise(x, s, R, 1200, 0.12); stains(x, s, R, 10);
  },
  metal: (x, s, R) => {
    x.fillStyle = "#c8cbd0"; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 2; i++) { x.fillStyle = "rgba(0,0,0,0.25)"; x.fillRect(i * s / 2, 0, 2, s); }
    x.fillStyle = "rgba(0,0,0,0.2)"; x.fillRect(0, s * 0.5, s, 2); x.fillRect(0, s * 0.94, s, s * 0.06);
    x.fillStyle = "rgba(0,0,0,0.35)";
    for (const yy of [8, s * 0.5 - 8, s * 0.5 + 10, s - 22]) for (const xx of [8, s / 2 - 8, s / 2 + 8, s - 8]) { x.beginPath(); x.arc(xx, yy, 2.5, 0, 7); x.fill(); }
    noise(x, s, R, 700, 0.06); stains(x, s, R, 5);
  },
  parquet: (x, s, R) => {
    const pw = s / 8, ph = s / 2;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) { const v = 150 + R() * 50 | 0; x.fillStyle = `rgb(${v},${v * 0.75 | 0},${v * 0.55 | 0})`; x.fillRect(i * pw, j * ph + (i % 2) * ph / 2 - ph / 2, pw - 2, ph - 2); x.fillRect(i * pw, j * ph + (i % 2) * ph / 2 + ph / 2, pw - 2, ph - 2); }
    noise(x, s, R, 900, 0.1); stains(x, s, R, 5);
  },
  linoleum: (x, s, R) => {
    x.fillStyle = "#c9c4b8"; x.fillRect(0, 0, s, s);
    x.strokeStyle = "rgba(90,80,60,0.18)"; x.lineWidth = 2;
    for (let i = -s; i < s * 2; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + s, s); x.stroke(); x.beginPath(); x.moveTo(i, s); x.lineTo(i + s, 0); x.stroke(); }
    noise(x, s, R, 1400, 0.08); stains(x, s, R, 8);
  },
  carpet: (x, s, R) => { x.fillStyle = "#cfc6a4"; x.fillRect(0, 0, s, s); noise(x, s, R, 5000, 0.1); noise(x, s, R, 2000, 0.06, true); stains(x, s, R, 14); },
  checker: (x, s, R) => {
    const k = 4, t = s / k;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { x.fillStyle = (i + j) % 2 ? "#e8e8e8" : "#9a9a9a"; x.fillRect(i * t, j * t, t, t); }
    noise(x, s, R, 900, 0.07); stains(x, s, R, 6);
  },
  plaster: (x, s, R) => { x.fillStyle = "#e9e7e2"; x.fillRect(0, 0, s, s); noise(x, s, R, 1500, 0.05); stains(x, s, R, 6); },
  panels: (x, s, R) => {
    x.fillStyle = "#e2e0da"; x.fillRect(0, 0, s, s);
    noise(x, s, R, 2500, 0.07);
    x.fillStyle = "rgba(60,60,60,0.45)"; for (let i = 0; i <= 2; i++) { x.fillRect(i * s / 2 - 2, 0, 4, s); x.fillRect(0, i * s / 2 - 2, s, 4); }
    stains(x, s, R, 6);
    if (R() < 0.9) { x.fillStyle = "rgba(20,20,20,0.6)"; x.fillRect(s / 2 + 4, 4, s / 2 - 8, s / 2 - 8); }   // одна плитка выпала
  },
};

// ---------------------------------------------------------------- сборщик геометрии
class Geo {
  constructor() { this.p = []; this.nm = []; this.uv = []; this.c = []; }
  quad(a, b, c, d, nrm, u0, v0, u1, v1, col, colTop) {
    const ct = colTop || col;
    const tri = [[a, u0, v0, col], [b, u1, v0, col], [c, u1, v1, ct], [a, u0, v0, col], [c, u1, v1, ct], [d, u0, v1, ct]];
    for (const [p, u, v, cc] of tri) { this.p.push(p[0], p[1], p[2]); this.nm.push(nrm[0], nrm[1], nrm[2]); this.uv.push(u, v); this.c.push(cc[0], cc[1], cc[2]); }
  }
  add(geom, matrix, color) {   // чужая геометрия (коробка, цилиндр) с цветом — в общий меш
    const gg = geom.index ? geom.toNonIndexed() : geom.clone();
    gg.applyMatrix4(matrix);
    const pa = gg.attributes.position.array, na = gg.attributes.normal.array, ua = gg.attributes.uv ? gg.attributes.uv.array : null;
    for (let i = 0; i < pa.length / 3; i++) {
      this.p.push(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]); this.nm.push(na[i * 3], na[i * 3 + 1], na[i * 3 + 2]);
      this.uv.push(ua ? ua[i * 2] : 0, ua ? ua[i * 2 + 1] : 0); this.c.push(color.r, color.g, color.b);
    }
    gg.dispose();
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nm, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------- мебель (простые коробки, всё в один меш)
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 10), CYL6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
const TOR = new THREE.TorusGeometry(0.3, 0.05, 5, 12);
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), EUL = new THREE.Euler();
// part: [geom, x, y, z, sx, sy, sz, color, rotY?, rotX?, rotZ?] в локальных координатах (y — от пола)
const PROPS = {
  shelf: { w: 1.8, d: 0.55, tall: true, parts: (c) => [[BOX, 0, 1, -0.25, 1.8, 2, 0.05, c.dark], [BOX, -0.88, 1, 0, 0.05, 2, 0.55, c.dark], [BOX, 0.88, 1, 0, 0.05, 2, 0.55, c.dark], ...[0.1, 0.6, 1.1, 1.6, 1.98].map((y) => [BOX, 0, y, 0, 1.8, 0.04, 0.55, c.metal]), [BOX, -0.4, 0.8, 0, 0.5, 0.35, 0.4, c.card], [BOX, 0.45, 1.3, 0.02, 0.4, 0.3, 0.35, c.card2], [BOX, 0.2, 0.3, 0, 0.6, 0.35, 0.4, c.card]] },
  crate: { w: 0.95, d: 0.95, parts: (c) => [[BOX, 0, 0.45, 0, 0.9, 0.9, 0.9, c.wood], [BOX, 0, 0.45, 0.46, 0.92, 0.12, 0.02, c.wood2], [BOX, 0, 0.45, -0.46, 0.92, 0.12, 0.02, c.wood2]] },
  desk: { w: 1.4, d: 0.75, center: true, parts: (c) => [[BOX, 0, 0.74, 0, 1.4, 0.06, 0.75, c.wood], ...[[-0.65, -0.32], [0.65, -0.32], [-0.65, 0.32], [0.65, 0.32]].map(([x, z]) => [BOX, x, 0.37, z, 0.06, 0.74, 0.06, c.metal]), [BOX, 0.35, 0.95, -0.1, 0.3, 0.38, 0.03, c.paper, 0.3]] },
  locker: { w: 1.2, d: 0.5, tall: true, parts: (c) => [[BOX, -0.3, 0.95, 0, 0.58, 1.9, 0.5, c.paint], [BOX, 0.3, 0.95, 0, 0.58, 1.9, 0.5, c.paint2], [BOX, -0.3, 1.6, 0.26, 0.3, 0.04, 0.02, c.dark], [BOX, 0.3, 1.6, 0.26, 0.3, 0.04, 0.02, c.dark], [BOX, -0.1, 1.0, 0.26, 0.03, 0.15, 0.03, c.metal], [BOX, 0.5, 1.0, 0.26, 0.03, 0.15, 0.03, c.metal]] },
  bed: { w: 1.9, d: 0.95, parts: (c) => [[BOX, 0, 0.35, 0, 1.9, 0.12, 0.9, c.metal], [BOX, 0, 0.47, 0, 1.85, 0.14, 0.86, c.cloth], [BOX, -0.75, 0.6, 0, 0.35, 0.12, 0.6, c.paper], [BOX, -0.95, 0.5, 0, 0.05, 0.9, 0.9, c.metal], [BOX, 0.95, 0.4, 0, 0.05, 0.7, 0.9, c.metal], ...[[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]].map(([x, z]) => [BOX, x, 0.15, z, 0.05, 0.3, 0.05, c.metal])] },
  barrel: { w: 0.7, d: 0.7, parts: (c) => [[CYL, 0, 0.5, 0, 0.66, 1.0, 0.66, c.barrel], [CYL, 0, 0.2, 0, 0.69, 0.05, 0.69, c.dark], [CYL, 0, 0.8, 0, 0.69, 0.05, 0.69, c.dark]] },
  pillar: { w: 1.0, d: 1.0, center: true, tall: true, parts: (c) => [[BOX, 0, 1.5, 0, 0.95, 3, 0.95, c.paint], [BOX, 0, 0.08, 0, 1.05, 0.16, 1.05, c.dark], [BOX, 0, 2.92, 0, 1.05, 0.16, 1.05, c.dark]] },
  pipe: { w: 2.8, d: 0.3, nocol: true, parts: (c) => [[CYL, 0, 2.55, -0.05, 0.22, 2.9, 0.22, c.metal, 0, 0, Math.PI / 2], [CYL, 0, 2.2, 0.0, 0.14, 2.9, 0.14, c.rust, 0, 0, Math.PI / 2]] },
  cart: { w: 1.0, d: 0.6, center: true, parts: (c) => [[BOX, 0, 0.55, 0, 1.0, 0.5, 0.6, c.metal], [BOX, 0, 0.32, 0, 1.0, 0.04, 0.6, c.metal], [BOX, 0.55, 0.95, 0, 0.04, 0.04, 0.6, c.dark], ...[[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]].map(([x, z]) => [CYL, x, 0.08, z, 0.12, 0.05, 0.12, c.dark, 0, Math.PI / 2])] },
  bench: { w: 1.6, d: 0.45, parts: (c) => [[BOX, 0, 0.45, 0, 1.6, 0.06, 0.42, c.wood], [BOX, -0.7, 0.22, 0, 0.06, 0.44, 0.4, c.metal], [BOX, 0.7, 0.22, 0, 0.06, 0.44, 0.4, c.metal]] },
  vending: { w: 0.9, d: 0.8, tall: true, glow: true, parts: (c) => [[BOX, 0, 0.95, 0, 0.9, 1.9, 0.8, c.red], [BOX, -0.1, 1.15, 0.41, 0.55, 1.1, 0.02, c.glow], [BOX, 0.32, 1.1, 0.41, 0.12, 0.4, 0.02, c.dark], [BOX, 0, 0.3, 0.41, 0.6, 0.18, 0.02, c.dark]] },
  wheelchair: { w: 0.7, d: 0.8, center: true, parts: (c) => [[BOX, 0, 0.5, 0, 0.5, 0.06, 0.5, c.cloth], [BOX, 0, 0.8, -0.25, 0.5, 0.6, 0.05, c.cloth], [TOR, -0.3, 0.35, 0, 1, 1, 1, c.metal, Math.PI / 2], [TOR, 0.3, 0.35, 0, 1, 1, 1, c.metal, Math.PI / 2], [BOX, 0, 0.15, 0.25, 0.4, 0.04, 0.15, c.metal]] },
  cabinet: { w: 1.0, d: 0.5, parts: (c) => [[BOX, 0, 0.5, 0, 1.0, 1.0, 0.5, c.wood], [BOX, -0.25, 0.5, 0.26, 0.46, 0.9, 0.02, c.wood2], [BOX, 0.25, 0.5, 0.26, 0.46, 0.9, 0.02, c.wood2], [BOX, -0.05, 0.6, 0.28, 0.03, 0.1, 0.03, c.metal], [BOX, 0.05, 0.6, 0.28, 0.03, 0.1, 0.03, c.metal]] },
  sofa: { w: 1.9, d: 0.85, parts: (c) => [[BOX, 0, 0.25, 0, 1.9, 0.5, 0.85, c.cloth], [BOX, 0, 0.7, -0.33, 1.9, 0.5, 0.2, c.cloth], [BOX, -0.88, 0.5, 0, 0.2, 0.4, 0.85, c.cloth2], [BOX, 0.88, 0.5, 0, 0.2, 0.4, 0.85, c.cloth2]] },
  tv: { w: 0.9, d: 0.5, glow: true, parts: (c) => [[BOX, 0, 0.35, 0, 0.9, 0.7, 0.5, c.wood], [BOX, 0, 0.95, 0, 0.62, 0.5, 0.45, c.dark], [BOX, 0, 0.95, 0.23, 0.48, 0.36, 0.02, c.glow]] },
  boxes: { w: 1.0, d: 0.8, parts: (c) => [[BOX, -0.2, 0.25, 0, 0.6, 0.5, 0.6, c.card], [BOX, 0.25, 0.2, 0.1, 0.45, 0.4, 0.45, c.card2], [BOX, -0.1, 0.7, 0.02, 0.45, 0.4, 0.45, c.card2, 0.4]] },
  slide: { w: 2.2, d: 0.7, center: true, parts: (c) => [[BOX, -0.85, 0.6, 0, 0.5, 1.2, 0.6, c.red], [BOX, 0.25, 0.62, 0, 1.9, 0.06, 0.55, c.yellow, 0, 0, -0.55], [BOX, 0.25, 0.72, 0.3, 1.9, 0.18, 0.04, c.blue, 0, 0, -0.55], [BOX, 0.25, 0.72, -0.3, 1.9, 0.18, 0.04, c.blue, 0, 0, -0.55]] },
  turnstile: { w: 1.2, d: 0.35, center: true, parts: (c) => [[BOX, -0.45, 0.5, 0, 0.3, 1.0, 0.35, c.metal], [BOX, 0.45, 0.5, 0, 0.3, 1.0, 0.35, c.metal], [BOX, -0.45, 1.0, 0, 0.28, 0.04, 0.33, c.dark], [BOX, -0.45, 0.95, 0.18, 0.12, 0.08, 0.02, c.glow]] },
};
const PROP_COLORS = (pal) => {
  const C = (h) => new THREE.Color(h);
  const wall = new THREE.Color(pal.wall);
  return {
    dark: C("#2a2a2c"), metal: C("#8d9399"), card: C("#a8875a"), card2: C("#c4a06a"), wood: C("#7a5536"), wood2: C("#6a4a30"),
    paper: C("#e6e2d6"), paint: wall.clone().multiplyScalar(0.8), paint2: wall.clone().multiplyScalar(0.65), cloth: C("#6f7f93"), cloth2: C("#5b6a7d"),
    barrel: C("#3f6a8a"), rust: C("#7a4a2a"), red: C("#b8323a"), yellow: C("#e8c13a"), blue: C("#3a7ac8"), glow: C("#cfe9ff"),
  };
};

// ---------------------------------------------------------------- постройка мира
export class World {
  constructor(map, diff, seed) {
    this.map = map;
    const gen = generate(map, seed);
    Object.assign(this, gen);
    const { n, g } = this;
    this.R = gen.R;
    this.size = n * CELL;
    this.opaque = new Uint8Array(n * n);
    for (let i = 0; i < n * n; i++) this.opaque[i] = g[i] === 0 || this.blocked[i] === 2 ? 1 : 0;
    this.distLift = bfsRaw(g, n, this.lift, (i) => g[i] === 1);
    this.cellProps = Array.from({ length: n * n }, () => null);   // препятствия для столкновений
    this.group = new THREE.Group();
    this.hz = { water: new Uint8Array(n * n), glass: new Uint8Array(n * n), alarm: new Uint8Array(n * n) };
    this.doors = [];
    this.lamps = [];
    this.placeHazards(map);
    this.buildMeshes(map);
  }
  idx(x, z) { return z * this.n + x; }
  cellOf(x, z) { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); return cx < 0 || cz < 0 || cx >= this.n || cz >= this.n ? -1 : cz * this.n + cx; }
  cx(i) { return (i % this.n) * CELL + CELL / 2; }
  cz(i) { return Math.floor(i / this.n) * CELL + CELL / 2; }
  walk(i) { return i >= 0 && this.g[i] === 1; }
  solidCell(cx, cz) { return cx < 0 || cz < 0 || cx >= this.n || cz >= this.n || this.g[cz * this.n + cx] === 0; }
  isRoomCell(i) { return !!this.isRoom[i]; }

  placeHazards(map) {
    const { n, g, R } = this;
    const hz = map.hazards || [];
    const free = [];
    for (let i = 0; i < n * n; i++) if (g[i] === 1 && i !== this.lift && this.distLift[i] > 2) free.push(i);
    if (hz.includes("water")) {
      const blobs = Math.max(3, Math.round(free.length / 18));
      for (let b = 0; b < blobs; b++) {
        let i = R.pick(free);
        for (let k = 0, len = R.int(3, 8); k < len; k++) {
          if (g[i] === 1 && this.distLift[i] > 2) this.hz.water[i] = 1;
          const nb = [i - 1, i + 1, i - n, i + n].filter((j) => g[j] === 1);
          if (!nb.length) break;
          i = R.pick(nb);
        }
      }
    }
    if (hz.includes("glass")) for (let k = 0, c = Math.round(free.length / 9); k < c; k++) { const i = R.pick(free); if (!this.hz.water[i]) this.hz.glass[i] = 1; }
    if (hz.includes("alarm")) {
      const corr = free.filter((i) => !this.isRoom[i] && this.distLift[i] > 5);
      for (let k = 0, c = Math.min(corr.length, Math.max(2, Math.round(n / 7))); k < c; k++) this.hz.alarm[R.pick(corr)] = 1;
    }
    if (hz.includes("doors")) {
      // дверь — в коридорной клетке у входа в комнату
      const cand = [];
      for (const i of free) {
        if (this.isRoom[i] || this.hz.alarm[i]) continue;
        const x = i % n, z = (i / n) | 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const j = (z + dz) * n + x + dx;
          if (this.isRoom[j] && g[j] === 1 && g[(z - dz) * n + x - dx] >= 1 && g[(z + dx) * n + x + dz] === 0 && g[(z - dx) * n + x - dz] === 0) cand.push({ i, dx, dz });
        }
      }
      R.shuffle(cand);
      const used = new Set();
      for (const c of cand) { if (used.has(c.i) || this.doors.length >= 14) continue; used.add(c.i); this.doors.push(c); }
    }
  }

  buildMeshes(map) {
    const { n, g, R } = this;
    const pal = map.palette;
    const st = TEX_STYLE[map.id] || ["paint2", "linoleum", "panels"];
    const H = WALL_H;
    const walls = new Geo(), floor = new Geo(), ceil = new Geo(), liftG = new Geo();
    const vc = (base, i, k) => { const v = 0.86 + ((i * 2654435761 + k * 97) % 1000) / 1000 * 0.18; return [base * v, base * v, base * v]; };
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      const i = z * n + x;
      if (g[i] === 0) continue;
      const X0 = x * CELL, X1 = X0 + CELL, Z0 = z * CELL, Z1 = Z0 + CELL;
      const isLift = i === this.lift;
      const fg = isLift ? liftG : floor;
      fg.quad([X0, 0, Z1], [X1, 0, Z1], [X1, 0, Z0], [X0, 0, Z0], [0, 1, 0], 0, 0, 1, 1, vc(1, i, 1));
      (isLift ? liftG : ceil).quad([X0, H, Z0], [X1, H, Z0], [X1, H, Z1], [X0, H, Z1], [0, -1, 0], 0, 0, 1, 1, vc(1, i, 2));
      const wg = isLift ? liftG : walls;
      const low = (k) => vc(0.62, i, k), top = (k) => vc(1, i, k);
      if (this.solidCell(x - 1, z)) wg.quad([X0, 0, Z1], [X0, 0, Z0], [X0, H, Z0], [X0, H, Z1], [1, 0, 0], 0, 0, 1, 1, low(3), top(3));
      if (this.solidCell(x + 1, z)) wg.quad([X1, 0, Z0], [X1, 0, Z1], [X1, H, Z1], [X1, H, Z0], [-1, 0, 0], 0, 0, 1, 1, low(4), top(4));
      if (this.solidCell(x, z - 1)) wg.quad([X0, 0, Z0], [X1, 0, Z0], [X1, H, Z0], [X0, H, Z0], [0, 0, 1], 0, 0, 1, 1, low(5), top(5));
      if (this.solidCell(x, z + 1)) wg.quad([X1, 0, Z1], [X0, 0, Z1], [X0, H, Z1], [X1, H, Z1], [0, 0, -1], 0, 0, 1, 1, low(6), top(6));
    }
    const mat = (tex, color) => new THREE.MeshLambertMaterial({ map: canvasTex(tex, TEX[tex]), color: new THREE.Color(color), vertexColors: true });
    this.mWall = mat(st[0], pal.wall); this.mFloor = mat(st[1], pal.floor); this.mCeil = mat(st[2], pal.ceiling);
    this.group.add(new THREE.Mesh(walls.build(), this.mWall), new THREE.Mesh(floor.build(), this.mFloor), new THREE.Mesh(ceil.build(), this.mCeil));
    this.mLift = new THREE.MeshLambertMaterial({ map: canvasTex("metal", TEX.metal), color: new THREE.Color("#9fb3b8"), vertexColors: true });
    this.group.add(new THREE.Mesh(liftG.build(), this.mLift));
    this.buildLift();
    this.buildProps(map, pal);
    this.buildLamps(map);
    this.buildDecals(map);
    this.buildDoors(pal);
  }

  buildLift() {
    const i = this.lift, cx = this.cx(i), cz = this.cz(i), [dx, dz] = this.liftDir;
    this.liftPos = new THREE.Vector3(cx, 0, cz);
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    grp.rotation.y = Math.atan2(dx, dz);   // локальная +z смотрит в выход
    const frame = new THREE.MeshLambertMaterial({ color: "#3d4a4f" });
    const door = new THREE.MeshLambertMaterial({ color: "#8fa3a8" });
    const add = (m, w, h, d, x, y, z) => { const o = new THREE.Mesh(BOX, m); o.scale.set(w, h, d); o.position.set(x, y, z); grp.add(o); return o; };
    add(frame, 0.25, 3, 0.3, -1.38, 1.5, 1.38); add(frame, 0.25, 3, 0.3, 1.38, 1.5, 1.38); add(frame, 3, 0.4, 0.3, 0, 2.8, 1.38);
    this.liftDoorL = add(door, 1.35, 2.6, 0.08, -0.68 - 1.2, 1.3, 1.3);
    this.liftDoorR = add(door, 1.35, 2.6, 0.08, 0.68 + 1.2, 1.3, 1.3);
    const lamp = add(new THREE.MeshBasicMaterial({ color: "#7dffb0" }), 1.2, 0.05, 1.2, 0, 2.97, 0);
    const panel = add(new THREE.MeshBasicMaterial({ color: "#ffd25a" }), 0.18, 0.35, 0.04, 1.2, 1.3, 1.25);
    // полоса на полу
    add(new THREE.MeshBasicMaterial({ color: "#e8c13a" }), 2.6, 0.02, 0.15, 0, 0.01, 1.4);
    this.liftLampMesh = lamp; this.liftPanel = panel;
    this.liftGroup = grp;
    this.liftDoorT = 0;   // 0 — открыто, 1 — закрыто
    this.group.add(grp);
    this.liftLight = new THREE.PointLight("#7dffb0", 6, 7, 1.6);
    this.liftLight.position.set(cx, 2.5, cz);
    this.group.add(this.liftLight);
  }
  setLiftDoors(t) {
    this.liftDoorT = t;
    const off = (1 - t) * 1.2;
    this.liftDoorL.position.x = -0.68 - off; this.liftDoorR.position.x = 0.68 + off;
  }

  buildProps(map, pal) {
    const { n, g, R } = this;
    const C = PROP_COLORS(pal);
    const G = new Geo(), GG = new Geo();
    const kinds = (map.props || []).filter((k) => PROPS[k]);
    const wallKinds = kinds.filter((k) => !PROPS[k].center && k !== "pillar");
    const centerKinds = kinds.filter((k) => PROPS[k].center && k !== "pillar");
    const place = (kind, x, z, rot, cellI) => {
      const P = PROPS[kind];
      for (const part of P.parts(C)) {
        const [geo, px, py, pz, sx, sy, sz, col, ry = 0, rx = 0, rz = 0] = part;
        EUL.set(rx, ry, rz); Q.setFromEuler(EUL);
        const m = new THREE.Matrix4().compose(V.set(px, py, pz), Q, SC.set(sx, sy, sz));
        EUL.set(0, rot, 0); Q.setFromEuler(EUL);
        const w = new THREE.Matrix4().compose(V.set(x, 0, z), Q, SC.set(1, 1, 1)).multiply(m);
        (col === C.glow ? GG : G).add(geo, w, col);
      }
      if (!P.nocol) {
        const c = Math.abs(Math.cos(rot)) > 0.5;
        const hw = (c ? P.w : P.d) / 2 + 0.05, hd = (c ? P.d : P.w) / 2 + 0.05;
        const box = { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, tall: !!P.tall };
        const cells = new Set([this.cellOf(box.x0, box.z0), this.cellOf(box.x1, box.z0), this.cellOf(box.x0, box.z1), this.cellOf(box.x1, box.z1), cellI]);
        for (const ci of cells) if (ci >= 0) (this.cellProps[ci] || (this.cellProps[ci] = [])).push(box);
      }
    };
    // у стен: только в комнатах, не у входов и не у лифта
    for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) {
      const i = z * n + x;
      if (g[i] !== 1 || i === this.lift || this.distLift[i] <= 1) continue;
      const room = this.isRoom[i];
      const doorway = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => g[i + dz * n + dx] >= 1 && !this.isRoom[i + dz * n + dx]);
      if (doorway && room) continue;
      if (this.doors.some((d) => d.i === i)) continue;
      const chance = room ? 0.42 : 0.1;
      if (!wallKinds.length || R() > chance) continue;
      const sides = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([dx, dz]) => g[i + dz * n + dx] === 0);
      if (!sides.length) continue;
      const [dx, dz] = R.pick(sides);
      const kind = R.pick(wallKinds);
      if (!room && PROPS[kind].tall && kind !== "pipe") continue;   // в узких коридорах — только низкое
      const P = PROPS[kind];
      const rot = Math.atan2(-dx, -dz);   // «лицом» от стены
      const off = CELL / 2 - P.d / 2 - 0.05;
      const along = (R() - 0.5) * (CELL - P.w - 0.2) * 0.8;
      place(kind, this.cx(i) + dx * off + (dz ? along : 0), this.cz(i) + dz * off + (dx ? along : 0), rot, i);
    }
    // в центре заблокированных клеток: колонны или мебель
    for (let i = 0; i < n * n; i++) {
      if (!this.blocked[i]) continue;
      if (this.blocked[i] === 2) { place("pillar", this.cx(i), this.cz(i), 0, i); continue; }
      const kind = centerKinds.length ? R.pick(centerKinds) : (kinds.includes("pillar") ? "pillar" : "crate");
      place(kind, this.cx(i), this.cz(i), R.pick([0, Math.PI / 2]), i);
    }
    const mProps = new THREE.MeshLambertMaterial({ vertexColors: true });
    if (G.p.length) this.group.add(new THREE.Mesh(G.build(), mProps));
    if (GG.p.length) this.group.add(new THREE.Mesh(GG.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  }

  buildLamps(map) {
    const { n, g, R } = this;
    const L = map.light;
    const dark = (map.hazards || []).includes("dark");
    const dens = (L.lamps || 0.5) * (dark ? 0.4 : 1);
    const cand = [];
    for (let i = 0; i < n * n; i++) if (g[i] >= 1 && i !== this.lift) cand.push(i);
    R.shuffle(cand);
    const taken = new Uint8Array(n * n);
    for (const i of cand) {
      const chance = (this.isRoom[i] ? 0.5 : 0.32) * dens + (this.hz.alarm[i] ? 1 : 0);
      if (R() > chance) continue;
      const x = i % n, z = (i / n) | 0;
      let near = false;
      for (let dz = -1; dz <= 1 && !near; dz++) for (let dx = -1; dx <= 1; dx++) { const j = (z + dz) * n + x + dx; if (j >= 0 && j < n * n && taken[j]) { near = true; break; } }
      if (near && !this.hz.alarm[i]) continue;
      taken[i] = 1;
      const fl = (map.hazards || []).includes("flicker") ? L.flicker : L.flicker * 0.5;
      this.lamps.push({ i, x: this.cx(i), z: this.cz(i), alarm: !!this.hz.alarm[i], flicker: R() < fl ? 0.5 + R() * 0.5 : 0, dead: !this.hz.alarm[i] && R() < 0.12 * (1 + fl), seed: R() * 100, rot: R() < 0.5 ? 0 : Math.PI / 2 });
    }
    const geo = new THREE.BoxGeometry(1.3, 0.06, 0.35);
    this.lampMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: "#ffffff" }), Math.max(1, this.lamps.length));
    this.lampMesh.count = this.lamps.length;
    this.lampColor = new THREE.Color(map.palette.lamp);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    this.lamps.forEach((l, k) => {
      e.set(0, l.rot, 0); q.setFromEuler(e);
      m.compose(V.set(l.x, WALL_H - 0.04, l.z), q, SC.set(1, 1, 1));
      this.lampMesh.setMatrixAt(k, m);
      this.lampMesh.setColorAt(k, l.alarm ? new THREE.Color("#ff2a2a") : l.dead ? new THREE.Color("#333333") : this.lampColor);
    });
    this.group.add(this.lampMesh);
    // освещённость клеток: рядом с живой лампой светло (для Тени и для «видимости» игрока)
    this.lit = new Float32Array(n * n);
    for (const l of this.lamps) {
      if (l.dead) continue;
      const lx = l.i % n, lz = (l.i / n) | 0;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const x = lx + dx, z = lz + dz;
        if (x < 0 || z < 0 || x >= n || z >= n) continue;
        const v = 1 - Math.hypot(dx, dz) / 3;
        if (v > 0) this.lit[z * n + x] = Math.max(this.lit[z * n + x], v);
      }
    }
  }
  // мигание ламп (каждый кадр — только цвет экземпляров); возвращает яркость лампы k
  lampLevel(l, t, hunt) {
    if (l.dead) return 0;
    if (l.alarm) return 0.6 + 0.4 * Math.sin(t * 8);
    let v = 1;
    if (l.flicker) { const s = Math.sin(t * 13 + l.seed) + Math.sin(t * 7.3 + l.seed * 2) + Math.sin(t * 31 + l.seed); if (s > 2.1 - l.flicker * 1.2) v = 0.08; else if (s > 1.6 - l.flicker) v = 0.5; }
    if (hunt) v *= 0.55 + 0.45 * (Math.sin(t * 3 + l.seed) > 0 ? 1 : 0.3);
    return v;
  }

  buildDecals(map) {
    const { n } = this;
    const add = (arr, mat, y, s, rnd) => {
      const idx = []; for (let i = 0; i < n * n; i++) if (arr[i]) idx.push(i);
      if (!idx.length) return;
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, idx.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
      idx.forEach((i, k) => { m.compose(V.set(this.cx(i) + (rnd ? (this.R() - 0.5) * 0.8 : 0), y, this.cz(i) + (rnd ? (this.R() - 0.5) * 0.8 : 0)), q, SC.set(s, s, 1)); mesh.setMatrixAt(k, m); });
      this.group.add(mesh);
      return mesh;
    };
    this.waterMesh = add(this.hz.water, new THREE.MeshPhongMaterial({ color: "#1d4b5a", transparent: true, opacity: 0.72, shininess: 90, specular: new THREE.Color("#7fc8e0") }), 0.03, CELL);
    const shard = canvasTex("glass", (x, s, R) => { x.clearRect(0, 0, s, s); for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(220,240,255,${0.4 + R() * 0.5})`; x.beginPath(); const px = R() * s, py = R() * s; x.moveTo(px, py); x.lineTo(px + (R() - 0.5) * 26, py + (R() - 0.5) * 26); x.lineTo(px + (R() - 0.5) * 26, py + (R() - 0.5) * 26); x.fill(); } });
    add(this.hz.glass, new THREE.MeshBasicMaterial({ map: shard, transparent: true, depthWrite: false }), 0.02, 2.2, true);
    const alarmTex = canvasTex("alarm", (x, s) => { x.clearRect(0, 0, s, s); x.strokeStyle = "rgba(255,40,40,0.9)"; x.lineWidth = 10; x.strokeRect(8, 8, s - 16, s - 16); x.fillStyle = "rgba(255,40,40,0.25)"; for (let k = -s; k < s; k += 40) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 20, 0); x.lineTo(k + 20 + s, s); x.lineTo(k + s, s); x.fill(); } });
    this.alarmMesh = add(this.hz.alarm, new THREE.MeshBasicMaterial({ map: alarmTex, transparent: true, depthWrite: false }), 0.025, CELL * 0.95);
  }

  buildDoors(pal) {
    const mat = new THREE.MeshLambertMaterial({ color: new THREE.Color(pal.wall).multiplyScalar(0.55) });
    const handle = new THREE.MeshLambertMaterial({ color: "#c8b060" });
    for (const d of this.doors) {
      // дверь стоит на границе коридорной клетки и комнаты, петля — у левого края проёма
      const cx = this.cx(d.i) + d.dx * CELL / 2, cz = this.cz(d.i) + d.dz * CELL / 2;
      const pivot = new THREE.Group();
      const side = [-d.dz, d.dx];   // поперёк прохода
      pivot.position.set(cx + side[0] * 1.45, 0, cz + side[1] * 1.45);
      const base = Math.atan2(-side[0], -side[1]);
      const leaf = new THREE.Mesh(BOX, mat);
      leaf.scale.set(0.08, 2.5, 2.8); leaf.position.set(0, 1.25, 1.42);
      const h = new THREE.Mesh(BOX, handle); h.scale.set(0.14, 0.06, 0.14); h.position.set(0, 1.05, 2.55);
      const inner = new THREE.Group(); inner.add(leaf, h); inner.rotation.y = base;
      pivot.add(inner);
      this.group.add(pivot);
      Object.assign(d, { inner, closed: base, open: 0, creak: 0, x: cx, z: cz });
    }
  }

  // ---------------------------------------------------------------- физика и навигация
  // сдвигает точку (x,z) с радиусом r из стен и мебели; forMonster — в лифт нельзя
  collide(p, r, forMonster) {
    const n = this.n;
    const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL);
    for (let iter = 0; iter < 2; iter++) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx, z = cz + dz;
        const i = z * n + x;
        const solid = this.solidCell(x, z) || (forMonster && i === this.lift);
        if (solid) this.pushBox(p, r, x * CELL, x * CELL + CELL, z * CELL, z * CELL + CELL);
        else if (x >= 0 && z >= 0 && x < n && z < n && this.cellProps[i]) for (const b of this.cellProps[i]) this.pushBox(p, r, b.x0, b.x1, b.z0, b.z1);
      }
    }
    // за край карты не выходим
    p.x = Math.max(r, Math.min(this.size - r, p.x)); p.z = Math.max(r, Math.min(this.size - r, p.z));
  }
  pushBox(p, r, x0, x1, z0, z1) {
    const qx = Math.max(x0, Math.min(x1, p.x)), qz = Math.max(z0, Math.min(z1, p.z));
    let ddx = p.x - qx, ddz = p.z - qz;
    const d2 = ddx * ddx + ddz * ddz;
    if (d2 >= r * r) return;
    if (d2 < 1e-8) {   // центр внутри коробки — выталкиваем по ближайшей стороне
      const l = p.x - x0, rr = x1 - p.x, t = p.z - z0, b = z1 - p.z, m = Math.min(l, rr, t, b);
      if (m === l) p.x = x0 - r; else if (m === rr) p.x = x1 + r; else if (m === t) p.z = z0 - r; else p.z = z1 + r;
      return;
    }
    const d = Math.sqrt(d2), k = (r - d) / d;
    p.x += ddx * k; p.z += ddz * k;
  }
  // прямая видимость между двумя точками (стены и колонны закрывают)
  los(ax, az, bx, bz) {
    const n = this.n;
    let x = Math.floor(ax / CELL), z = Math.floor(az / CELL);
    const tx = Math.floor(bx / CELL), tz = Math.floor(bz / CELL);
    const dx = bx - ax, dz = bz - az;
    const sx = Math.sign(dx), sz = Math.sign(dz);
    const tdx = dx ? Math.abs(CELL / dx) : Infinity, tdz = dz ? Math.abs(CELL / dz) : Infinity;
    let tmx = dx ? ((sx > 0 ? (x + 1) * CELL - ax : ax - x * CELL) / Math.abs(dx)) : Infinity;
    let tmz = dz ? ((sz > 0 ? (z + 1) * CELL - az : az - z * CELL) / Math.abs(dz)) : Infinity;
    for (let k = 0; k < n * 3; k++) {
      if (x === tx && z === tz) return true;
      if (tmx < tmz) { x += sx; tmx += tdx; } else { z += sz; tmz += tdz; }
      if (x < 0 || z < 0 || x >= n || z >= n) return false;
      if (this.opaque[z * n + x]) return false;
    }
    return true;
  }
  // расстояние вдоль луча до стены (для броска предметов и фонарика)
  rayDist(ax, az, dirx, dirz, max) {
    for (let d = 0.2; d < max; d += 0.2) if (this.opaque[this.cellOf(ax + dirx * d, az + dirz * d)] !== 0) return Math.max(0, d - 0.3);
    return max;
  }
  bfs(from, forMonster) {
    return bfsRaw(this.g, this.n, from, (i) => this.g[i] === 1 && !(forMonster && i === this.lift));
  }
  // A* по клеткам (8 направлений без срезания углов). Возвращает массив индексов клеток или null
  path(from, to, forMonster) {
    const { n, g } = this;
    if (from < 0 || to < 0) return null;
    const pass = (i) => g[i] === 1 && !(forMonster && i === this.lift);
    if (!pass(to)) {   // цель в стене или в лифте — ближайшая проходимая
      let best = -1, bd = 1e9; const tx = to % n, tz = (to / n) | 0;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const x = tx + dx, z = tz + dz; if (x < 0 || z < 0 || x >= n || z >= n) continue; const j = z * n + x; if (pass(j) && Math.abs(dx) + Math.abs(dz) < bd) { bd = Math.abs(dx) + Math.abs(dz); best = j; } }
      if (best < 0) return null; to = best;
    }
    if (from === to) return [to];
    const N = n * n;
    const gS = this._gs || (this._gs = new Float32Array(N)), came = this._came || (this._came = new Int32Array(N)), state = this._st || (this._st = new Uint8Array(N));
    gS.fill(1e9); state.fill(0);
    const heap = [], tx = to % n, tz = (to / n) | 0;
    const h = (i) => { const dx = Math.abs(i % n - tx), dz = Math.abs(((i / n) | 0) - tz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    gS[from] = 0; push(from, h(from)); came[from] = -1;
    let guard = 0;
    while (heap.length && guard++ < N * 8) {
      const [, i] = pop();
      if (i === to) break;
      if (state[i] === 2) continue;
      state[i] = 2;
      const x = i % n, z = (i / n) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= n || nz >= n) continue;
        const j = nz * n + nx;
        if (!pass(j) || state[j] === 2) continue;
        if (dx && dz && (!pass(z * n + nx) || !pass(nz * n + x))) continue;
        const c = gS[i] + (dx && dz ? 1.414 : 1);
        if (c < gS[j]) { gS[j] = c; came[j] = i; push(j, c + h(j)); }
      }
    }
    if (gS[to] >= 1e9) return null;
    const out = [];
    for (let i = to; i !== -1 && out.length < N; i = came[i]) out.push(i);
    return out.reverse();
  }
  // проходимые клетки на расстоянии (по клеткам, «квадратом») от rmin до rmax вокруг c
  cellsAround(c, rmin, rmax) {
    const { n } = this, out = [];
    if (c < 0) return out;
    const x0 = c % n, z0 = (c / n) | 0;
    for (let dz = -rmax; dz <= rmax; dz++) for (let dx = -rmax; dx <= rmax; dx++) {
      const m = Math.max(Math.abs(dx), Math.abs(dz));
      if (m < rmin) continue;
      const x = x0 + dx, z = z0 + dz;
      if (x < 0 || z < 0 || x >= n || z >= n) continue;
      const i = z * n + x;
      if (this.g[i] === 1 && i !== this.lift) out.push(i);
    }
    return out;
  }
  randomNear(c, r, from) {
    const cand = this.cellsAround(c, 2, r).filter((i) => i !== from);
    return cand.length ? cand[Math.floor(Math.random() * cand.length)] : this.randomFloor(Math.random, 3);
  }
  randomFloor(R, minLift = 0) {
    for (let k = 0; k < 200; k++) { const i = Math.floor(R() * this.n * this.n); if (this.g[i] === 1 && i !== this.lift && this.distLift[i] >= minLift) return i; }
    return this.lift;
  }
  farthestFrom(i, forMonster, exclude) {
    const d = this.bfs(i, forMonster);
    let best = i, bd = -1;
    for (let j = 0; j < d.length; j++) if (d[j] > bd && this.g[j] === 1 && j !== this.lift && !(exclude && exclude(j))) { bd = d[j]; best = j; }
    return best;
  }
}
