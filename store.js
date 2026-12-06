// Прогресс игрока и экономика: монеты, кристаллы, опыт, звёзды карт, сундуки, награда за вход, задания.
// Прогресс лежит в трёх местах: в телефоне, в облаке Телеграма и копией у бота. При запуске берётся лучшая копия.
import { MAPS, DIFFS, CHARS, CHESTS, DUPES, XP, DAILY, QUESTS, PACKS, STARTER, REF, CHANNEL_BONUS, RARITIES } from "./data.js";
import { TG, TEST, hasVer, api, beacon, myId } from "./tg.js";
import { GIFT_KEY, PAY_LINKS, BOT_API } from "./config.js";

const SAVE = TEST ? "neshumi_test" : "neshumi_v1";
export const LIVE = !TEST && !!PAY_LINKS[PACKS[0].id];
const DAY = 86400000;
export const dayNow = () => Math.floor((Date.now() - 3600000) / DAY);   // сутки — с 04:00 МСК
export const msToReset = () => (dayNow() + 1) * DAY + 3600000 - Date.now();

export function fresh() {
  return {
    v: 1, rev: 0, savedAt: 0, restoreN: 0,
    coins: 0, crystals: 0, xp: 0, level: 1,
    chars: [CHARS[0].id], sel: CHARS[0].id, seenChars: [CHARS[0].id],
    pity: {}, chestN: 0, freeAt: 0, freeN: 1,
    maps: {}, last: { map: MAPS[0].id, diff: "normal", bots: 2 },
    stats: { runs: 0, escapes: 0, caught: 0, banked: 0, items: 0, best: 0, coinsTotal: 0 },
    daily: { last: -1, streak: 0 }, quests: { day: -1, list: [] },
    pays: [], claimed: [], refFriends: [], channel: false, starter: false,
    settings: { sfx: true, music: true, sens: 1, quality: "auto", vib: true, mic: false, invert: false, full: true },
    tut: { first: true }, homeAsked: false, refCode: Math.random().toString(36).slice(2, 9),
    upg: {},   // прокачка: { speed: { b: куплено уровней, a: включено уровней } }
  };
}
export let S = null;
const listeners = [];
export const onChange = (fn) => listeners.push(fn);
const changed = (msg) => listeners.forEach((f) => f(msg));

const parse = (t) => { try { const d = JSON.parse(t); return d && typeof d === "object" && d.v === 1 && Array.isArray(d.chars) ? d : null; } catch (e) { return null; } };
const readLocal = () => { try { return localStorage.getItem(SAVE); } catch (e) { return null; } };
const writeLocal = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) { console.warn("local save", e); } };
export let isNewPlayer = false;
export function load() {
  const raw = readLocal();
  isNewPlayer = !raw;
  S = normalize(parse(raw || "") || fresh());
}
function normalize(st) {
  const f = fresh();
  for (const k in f) if (st[k] === undefined) st[k] = f[k];
  st.settings = Object.assign(f.settings, st.settings || {});
  st.stats = Object.assign(f.stats, st.stats || {});
  st.last = Object.assign(f.last, st.last || {});
  if (!st.upg || typeof st.upg !== "object") st.upg = {};
  st.chars = st.chars.filter((id) => CHARS.some((c) => c.id === id));
  if (!st.chars.length) st.chars = [CHARS[0].id];
  if (!st.chars.includes(st.sel)) st.sel = st.chars[0];
  if (!MAPS.some((m) => m.id === st.last.map)) st.last.map = MAPS[0].id;
  st.level = levelOf(st.xp);
  return st;
}
const body = () => { const t = S.savedAt; S.savedAt = 0; const j = JSON.stringify(S); S.savedAt = t; return j; };
let lastJson = "";
export function save() {
  const j = body();
  if (j === lastJson) return;
  S.rev = (S.rev || 0) + 1; S.savedAt = Date.now();
  lastJson = body();
  writeLocal();
  syncSoon();
}
// что только растёт: по этому видно, какая копия «настоящая»
const totalStarsAll = (st) => Object.values(st.maps || {}).reduce((s, m) => s + ["easy", "normal", "hard", "nightmare"].reduce((a, d) => a + (m[d] || 0), 0), 0);
export function progOf(st) {
  const up = Object.values(st.upg || {}).reduce((s, u) => s + ((u && u.b) || 0), 0);
  return [Number(st.restoreN) || 0, totalStarsAll(st), (st.chars || []).length, (st.pays || []).length, (st.claimed || []).length, (st.refFriends || []).length, Math.floor(st.xp || 0), (st.stats && st.stats.runs) || 0, up];
}
export function cmpSaves(a, b) {
  const na = Number(a.restoreN) || 0, nb = Number(b.restoreN) || 0;
  if (na !== nb) return na > nb ? 1 : -1;
  const pa = progOf(a), pb = progOf(b);
  let ge = true, le = true;
  pa.forEach((x, i) => { if (x < pb[i]) ge = false; if (x > pb[i]) le = false; });
  if (ge && !le) return 1;
  if (le && !ge) return -1;
  if ((a.rev || 0) !== (b.rev || 0)) return (a.rev || 0) > (b.rev || 0) ? 1 : -1;
  return (a.savedAt || 0) > (b.savedAt || 0) ? 1 : (a.savedAt || 0) < (b.savedAt || 0) ? -1 : 0;
}
function consider(st, msg) { if (cmpSaves(st, S) > 0) adopt(JSON.parse(JSON.stringify(st)), msg); }
function adopt(st, msg) { S = normalize(st); lastJson = body(); writeLocal(); changed(msg || "Прогресс загружен ☁️"); syncSoon(true); }

// ---------------- облако Телеграма (CloudStorage): до 4096 символов в ключе — режем на куски, пишем в запасной слот
const CHUNK = 4000;
let cloudMeta = null, cloudReady = false, cloudBusy = false, cloudTimer = 0, cloudRetry = 0, cloudTries = 0, cloudHas = null;
const cloudOn = () => !TEST && TG && TG.CloudStorage && hasVer("6.9");
const cs = (fn, ...a) => new Promise((ok, no) => {
  const tm = setTimeout(() => no(new Error("cloud timeout")), 15000);
  try { TG.CloudStorage[fn](...a, (err, v) => { clearTimeout(tm); err ? no(err) : ok(v); }); } catch (e) { clearTimeout(tm); no(e); }
});
async function cloudPush() {
  if (!cloudReady) return;
  clearTimeout(cloudTimer);
  if (cloudBusy) { cloudTimer = setTimeout(cloudPush, 1500); return; }
  if (cloudHas && cmpSaves(S, cloudHas) <= 0) return;
  cloudBusy = true;
  try {
    const j = JSON.stringify(S), snap = JSON.parse(j);
    const slot = cloudMeta && cloudMeta.s === "a" ? "b" : "a", n = Math.ceil(j.length / CHUNK);
    if (n > 200) throw new Error("save too big");
    for (let i = 0; i < n; i++) await cs("setItem", slot + i, j.slice(i * CHUNK, (i + 1) * CHUNK));
    const meta = { s: slot, n, t: snap.savedAt, r: snap.rev, prev: cloudMeta && cloudMeta.s ? { s: cloudMeta.s, n: cloudMeta.n } : null };
    await cs("setItem", "m", JSON.stringify(meta));
    cloudMeta = meta; cloudHas = snap;
  } catch (e) { console.warn("cloud save", e); cloudTimer = setTimeout(cloudPush, 20000); }
  cloudBusy = false;
}
async function readSlot(m) {
  if (!m || !m.n || (m.s !== "a" && m.s !== "b") || m.n > 200) return null;
  const keys = Array.from({ length: m.n }, (_, i) => m.s + i);
  const v = await cs("getItems", keys);
  return parse(keys.map((k) => (v && v[k]) || "").join(""));
}
async function cloudSync() {
  if (!cloudOn() || cloudReady) return;
  clearTimeout(cloudRetry);
  try {
    let m = null;
    try { m = JSON.parse((await cs("getItem", "m")) || "null"); } catch (e) { if (!(e instanceof SyntaxError)) throw e; }
    let data = m && m.n ? await readSlot(m) : null;
    if (!data && m && m.prev) data = await readSlot(m.prev);
    cloudMeta = m && m.n ? m : null; cloudHas = data ? normalize(data) : null;
    if (cloudHas) consider(cloudHas);
    cloudReady = true;
    cloudPush();
  } catch (e) {
    console.warn("cloud load", e); cloudTries++;
    cloudRetry = setTimeout(cloudSync, Math.min(120000, 5000 * Math.pow(2, cloudTries)));
  }
}
// ---------------- копия у бота
let srvSv = "", srvHas = null, srvBusy = false, srvAt = 0, srvTimer = 0;
const srvOn = () => LIVE && TG && TG.initData && BOT_API;
function srvGot(x) {
  if (!x || !x.sv) return;
  srvSv = x.sv;
  const d = x.s ? parse(x.s) : null;
  if (!d) return;
  srvHas = normalize(d);
  if (x.f && S.restored !== x.sv) {
    const st = normalize(parse(x.s)); st.restored = x.sv; st.restoreN = Number(x.rn) || (Number(S.restoreN) || 0) + 1;
    srvHas = null; adopt(st, "Прогресс восстановлен ✨"); return;
  }
  consider(srvHas);
}
async function srvLoad() { if (!srvOn()) return; try { srvGot(await api("/load", {})); } catch (e) { console.warn("srv load", e); } }
const srvMsg = () => ({ b: srvSv, r: S.rev, t: S.savedAt, p: progOf(S), s: JSON.stringify(S) });
async function srvPush() {
  clearTimeout(srvTimer);
  if (!srvOn() || srvBusy || (srvHas && cmpSaves(S, srvHas) <= 0)) return;
  srvBusy = true; srvAt = Date.now();
  const msg = srvMsg();
  try {
    const x = await api("/save", msg);
    if (x && x.ok) { srvSv = x.sv; srvHas = normalize(JSON.parse(msg.s)); }
    else if (x && x.sv) { srvGot(x); srvTimer = setTimeout(srvPush, 3000); }
  } catch (e) { console.warn("srv save", e); }
  srvBusy = false;
}
let synced = false;
const SRV_KEY = (st) => [st.crystals, ...progOf(st)].join(",");
export function syncSoon(urgent) {
  if (cloudReady) { const hot = urgent || !cloudHas || cloudHas.crystals !== S.crystals || progOf(cloudHas).join() !== progOf(S).join(); clearTimeout(cloudTimer); cloudTimer = setTimeout(cloudPush, hot ? 500 : 3000); }
  if (srvOn() && synced && !srvBusy) { const hot = urgent || !srvHas || SRV_KEY(srvHas) !== SRV_KEY(S); const wait = Math.max(hot ? 2000 : 0, (hot ? 60000 : 300000) - (Date.now() - srvAt)); clearTimeout(srvTimer); srvTimer = setTimeout(srvPush, wait); }
}
export function syncNow() { if (cloudReady) cloudPush(); if (synced) srvPush(); }
export function flushAll() {
  if (cloudReady) cloudPush();
  if (synced && srvOn() && !(srvHas && cmpSaves(S, srvHas) <= 0)) beacon("/save", srvMsg());
}
export function syncStart() {
  const all = Promise.all([cloudSync(), srvLoad()]);
  return Promise.race([all, new Promise((ok) => setTimeout(ok, 6000))]).then(() => { synced = true; all.then(() => syncSoon()); });
}
export function retryCloud() { if (cloudOn() && !cloudReady) cloudSync(); }

// ---------------- уровни и звёзды
export function levelOf(xp) { let l = 1; for (let i = 1; i < XP.levels.length; i++) if (xp >= XP.levels[i]) l = i + 1; return l; }
export function levelProgress() {
  const l = S.level, a = XP.levels[l - 1] || 0, b = XP.levels[l];
  return b ? { l, cur: S.xp - a, need: b - a, k: (S.xp - a) / (b - a) } : { l, cur: 1, need: 1, k: 1, max: true };
}
export const mapStars = (id) => { const m = S.maps[id] || {}; return Math.max(m.easy || 0, m.normal || 0, m.hard || 0, m.nightmare || 0); };
export const totalStars = () => MAPS.reduce((s, m) => s + mapStars(m.id), 0);
export const mapUnlocked = (m) => TEST && /[?&]all\b/.test(location.search) || totalStars() >= (m.unlockStars || 0);
export function diffUnlocked(m, d) {
  const st = S.maps[m.id] || {};
  if (d.unlock === "star_normal") return (st.normal || 0) > 0 || (st.hard || 0) > 0 || (st.nightmare || 0) > 0;
  if (d.unlock === "star_hard") return (st.hard || 0) > 0 || (st.nightmare || 0) > 0;
  return true;
}
export const char = (id) => CHARS.find((c) => c.id === (id || S.sel)) || CHARS[0];
function addXp(n) {
  const before = S.level;
  S.xp += Math.max(0, Math.round(n));
  S.level = levelOf(S.xp);
  const ups = [];
  for (let l = before + 1; l <= S.level; l++) {
    const r = { level: l, coins: XP.levelReward.coins, crystals: l % 5 === 0 ? XP.levelReward.crystalsEvery5 : 0 };
    S.coins += r.coins; S.crystals += r.crystals; ups.push(r);
  }
  return ups;
}

// ---------------- итог забега
export function recordRun(res) {
  const m = S.maps[res.map] || (S.maps[res.map] = {});
  const oldBest = mapStars(res.map), oldTotal = totalStars();
  const newStars = Math.max(0, res.stars - (m[res.diff] || 0));
  m[res.diff] = Math.max(m[res.diff] || 0, res.stars);
  m.best = Math.max(m.best || 0, res.coins);
  S.coins += res.coins;
  S.stats.runs++; S.stats.items += res.items; S.stats.banked += res.raw; S.stats.coinsTotal += res.coins;
  S.stats.best = Math.max(S.stats.best || 0, res.coins);
  if (res.escaped) S.stats.escapes++; else S.stats.caught++;
  S.last = { map: res.map, diff: res.diff, bots: res.bots };
  const ups = addXp(res.xp);
  ensureQuests();
  const before = S.quests.list.map((q) => q.done);
  questAdd("runs", 1); questAdd("bank", res.raw); questAdd("items", res.items); questAdd("sneak", res.sneak);
  if (res.escaped) questAdd("escape", 1);
  if (res.stars) questAdd("stars", res.stars);
  if (res.bots > 0) questAdd("bots", 1); else questAdd("solo", 1);
  if (res.diff === "hard" || res.diff === "nightmare") questAdd("hard", 1);
  const questsDone = S.quests.list.filter((q, i) => q.done && !before[i]).map((q) => questDef(q.id).text);
  const unlocked = MAPS.filter((mm) => (mm.unlockStars || 0) > oldTotal && (mm.unlockStars || 0) <= totalStars()).map((mm) => mm.name);
  if (S.tut.first) S.tut.first = false;
  save();
  return { ups, newStars, unlocked, questsDone, best: mapStars(res.map) > oldBest };
}

// ---------------- сундуки
export const chestDef = (id) => CHESTS.find((c) => c.id === id);
export function freeChestState() {
  const per = 4 * 3600000;
  if (S.freeN < 2 && S.freeAt && Date.now() >= S.freeAt) {
    const k = Math.floor((Date.now() - S.freeAt) / per) + 1;
    S.freeN = Math.min(2, S.freeN + k);
    S.freeAt = S.freeN < 2 ? S.freeAt + k * per : 0;
  }
  return { n: S.freeN, left: S.freeN >= 2 ? 0 : Math.max(0, (S.freeAt || Date.now() + per) - Date.now()) };
}
export function canOpen(id) {
  const c = chestDef(id);
  if (id === "common" && freeChestState().n > 0) return "free";
  if (c.price.coins) return S.coins >= c.price.coins ? "coins" : null;
  if (c.price.crystals) return S.crystals >= c.price.crystals ? "crystals" : null;
  return null;
}
const rIdx = (r) => RARITIES.indexOf(r);
// how: "free" | "coins" | "crystals" | "gift" (награда за вход, стартовый набор)
export function openChest(id, how) {
  const c = chestDef(id);
  if (how === "free") {
    freeChestState();
    if (S.freeN <= 0) return null;
    S.freeN--; if (!S.freeAt) S.freeAt = Date.now() + 4 * 3600000;
  } else if (how === "coins") { if (S.coins < c.price.coins) return null; S.coins -= c.price.coins; }
  else if (how === "crystals") { if (S.crystals < c.price.crystals) return null; S.crystals -= c.price.crystals; }
  // редкость: шансы или гарантия
  let r;
  const p = (S.pity[id] || 0) + 1;
  if (c.pity && p >= c.pity.every) r = c.pity.rarity;
  else {
    let x = Math.random() * 100;
    r = RARITIES[0];
    for (const k of RARITIES) { const o = c.odds[k] || 0; if (x < o) { r = k; break; } x -= o; }
    if (!c.odds[r]) r = RARITIES.find((k) => c.odds[k] > 0);
  }
  if (c.pity) S.pity[id] = rIdx(r) >= rIdx(c.pity.rarity) ? 0 : p;
  // персонаж: сначала те, которых ещё нет
  const pool = chestPool(id, r);
  const fresh = pool.filter((ch) => !S.chars.includes(ch.id));
  let ch, dup = false, coins = 0;
  if (fresh.length) { ch = fresh[Math.floor(Math.random() * fresh.length)]; S.chars.push(ch.id); }
  else { ch = pool[Math.floor(Math.random() * pool.length)]; dup = true; coins = DUPES[r] || 0; S.coins += coins; }
  S.chestN++;
  ensureQuests(); questAdd("chest", 1);
  save();
  return { ch, dup, coins, rarity: r, chest: id };
}
// кто может выпасть из сундука данной редкости: эксклюзивы — только из своего сундука,
// а в редкостях из ownOnly этот сундук даёт только своих эксклюзивов (в бриллиантовом — только необычные легендарные)
export function chestPool(id, r) {
  const c = chestDef(id), own = (c.ownOnly || []).includes(r);
  return CHARS.filter((ch) => ch.rarity === r && (ch.only ? ch.only === id : !own));
}
export function pityLeft(id) { const c = chestDef(id); return c.pity ? c.pity.every - (S.pity[id] || 0) : 0; }

// ---------------- награда за вход
export function dailyInfo() {
  const today = dayNow(), d = S.daily;
  const claimed = d.last === today;
  const streak = claimed ? d.streak : d.last === today - 1 ? d.streak + 1 : 1;
  const cycle = ((streak - 1) % 7) + 1;
  return { claimed, streak, cycle, reward: DAILY[cycle - 1] };
}
export function claimDaily() {
  const info = dailyInfo();
  if (info.claimed) return null;
  S.daily = { last: dayNow(), streak: info.streak };
  const r = info.reward;
  if (r.coins) S.coins += r.coins;
  if (r.crystals) S.crystals += r.crystals;
  save();
  return r;
}

// ---------------- задания на день
export const questDef = (id) => QUESTS.find((q) => q.id === id);
export function ensureQuests() {
  const day = dayNow();
  if (S.quests.day === day && S.quests.list.length) return;
  const hardOpen = Object.values(S.maps).some((m) => (m.normal || 0) > 0);
  let pool = QUESTS.filter((q) => q.kind !== "hard" || hardOpen);
  // три разных вида заданий, выбор зависит от дня и игрока
  let seed = (day * 9301 + (myId() || 7) * 49297) % 233280;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const list = [], kinds = new Set();
  for (let guard = 0; list.length < 3 && guard < 100; guard++) {
    const q = pool[Math.floor(rnd() * pool.length)];
    if (kinds.has(q.kind)) continue;
    kinds.add(q.kind); list.push({ id: q.id, prog: 0, done: false, claimed: false });
  }
  S.quests = { day, list };
}
function questAdd(kind, n) {
  for (const q of S.quests.list) {
    const d = questDef(q.id);
    if (!d || d.kind !== kind || q.done) continue;
    q.prog = Math.min(d.goal, q.prog + n);
    if (q.prog >= d.goal) q.done = true;
  }
}
export function claimQuest(id) {
  const q = S.quests.list.find((x) => x.id === id);
  if (!q || !q.done || q.claimed) return null;
  q.claimed = true;
  const r = questDef(id).reward;
  if (r.coins) S.coins += r.coins;
  if (r.crystals) S.crystals += r.crystals;
  save();
  return r;
}
export const questsReady = () => { ensureQuests(); return S.quests.list.filter((q) => q.done && !q.claimed).length; };

// ---------------- покупки за звёзды
export const allPacks = () => [...(S.starter ? [] : [Object.assign({ starter: true }, STARTER)]), ...PACKS];
export function grantPack(p, demo) {
  S.crystals += p.crystals || 0;
  if (p.coins) S.coins += p.coins;
  if (p.starter || p.id === STARTER.id) S.starter = true;
  if (!demo) { S.pays.push({ p: p.id, t: Date.now(), r: null }); S.pays = S.pays.slice(-100); }
  save(); syncNow();
}

// ---------------- подарки от бота: подписанная ссылка ?gift=...
const b64d = (x) => Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((x.length + 3) % 4)), (c) => c.charCodeAt(0));
export async function readGift(tok) {
  try {
    const [d, sig] = tok.split(".");
    const key = await crypto.subtle.importKey("jwk", GIFT_KEY, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, b64d(sig), new TextEncoder().encode(d));
    return ok ? JSON.parse(new TextDecoder().decode(b64d(d))) : null;
  } catch (e) { return null; }
}
// возвращает { text, chest } — что показать игроку, или null
export async function applyGift(tok) {
  const g = await readGift(tok);
  if (!g) return { text: "Подарок не открылся: ссылка повреждена" };
  if (g.to !== myId()) return { text: "Этот подарок для другого игрока" };
  const id = g.k + ":" + (g.k === "r" ? g.f : g.r);
  if (S.claimed.includes(id)) return { text: g.k === "p" ? "Эта покупка уже в игре ✅" : "Этот подарок уже забран ✅" };
  let out = null;
  if (g.k === "r") {   // друг пришёл по ссылке
    S.refFriends.push({ name: g.n, at: g.t * 1000, id: g.f });
    S.crystals += REF.inviter.crystals || 0; S.coins += REF.inviter.coins || 0;
    out = { text: `${g.n} пришёл по твоей ссылке: +${REF.inviter.crystals} 💎 +${REF.inviter.coins} 🪙`, good: true };
  } else if (g.k === "f") {   // мы пришли по ссылке друга
    S.coins += REF.friend.coins || 0; S.refBy = g.by || 1;
    out = { text: `Тебя позвал друг: +${REF.friend.coins} 🪙`, good: true };
  } else if (g.k === "c") {   // подписка на канал
    if (S.channel) return { text: "Бонус за подписку уже у тебя 😉" };
    S.channel = true; S.crystals += CHANNEL_BONUS.crystals || 0; S.coins += CHANNEL_BONUS.coins || 0;
    out = { text: `Готово! +${CHANNEL_BONUS.crystals} 💎 +${CHANNEL_BONUS.coins} 🪙 🎉`, good: true };
  } else if (g.k === "p") {   // покупка: окно оплаты закрылось раньше, чем игра узнала об оплате
    let twin = null;
    for (const x of S.pays) if (!x.r && x.p === g.p && Math.abs(x.t - g.t * 1000) < 30 * 60000 && (!twin || Math.abs(x.t - g.t * 1000) < Math.abs(twin.t - g.t * 1000))) twin = x;
    if (twin) { twin.r = g.r; out = { text: "Эта покупка уже в игре ✅" }; }
    else {
      const p = allPacks().concat([STARTER]).find((x) => x.id === g.p) || { crystals: g.g || 0 };
      S.crystals += p.crystals || 0; if (p.coins) S.coins += p.coins;
      if (g.p === STARTER.id) S.starter = true;
      S.pays.push({ p: g.p, t: g.t * 1000, r: g.r });
      out = { text: `+${p.crystals || 0} 💎`, good: true, chest: g.p === STARTER.id ? STARTER.chest : null };
    }
  } else if (g.k === "a") {   // подарок от автора (/gift в боте)
    const c = Math.max(0, Math.min(1e6, Math.floor(Number(g.h) || 0))), cr = Math.max(0, Math.min(1e5, Math.floor(Number(g.g) || 0)));
    S.coins += c; S.crystals += cr;
    out = { text: `🎁 Подарок: ${[c ? "+" + c + " 🪙" : "", cr ? "+" + cr + " 💎" : ""].filter(Boolean).join(" ")}`, good: true };
  } else return null;
  S.claimed.push(id); S.claimed = S.claimed.slice(-500);
  save(); syncNow();
  return out;
}

// ---------------- прокачка: навсегда, за монеты; каждый уровень заметно дороже и требует уровень игрока.
// Включённый уровень можно убавить (−) и вернуть (+) бесплатно — например, если быстрый бег неудобен.
export const UPGRADES = [
  { id: "speed", icon: "👟", name: "Быстрые лапки", perk: "speed", step: 0.02, max: 10, base: 450, unit: "% к скорости" },
  { id: "quiet", icon: "🐾", name: "Мягкие подушечки", perk: "quiet", step: 0.02, max: 10, base: 500, unit: "% к тишине шагов" },
  { id: "stamina", icon: "💨", name: "Дыхалка", perk: "stamina", step: 0.05, max: 10, base: 350, unit: "% к выносливости" },
  { id: "light", icon: "🔋", name: "Батарейка", perk: "light", step: 0.06, max: 10, base: 300, unit: "% к заряду фонарика" },
  { id: "loot", icon: "💰", name: "Глаз оценщика", perk: "loot", step: 0.02, max: 10, base: 700, unit: "% к монетам за добычу" },
  { id: "bag", icon: "🎒", name: "Большой рюкзак", perk: "slots", step: 1, max: 2, costs: [4000, 20000], need: [6, 14], unit: " место в рюкзаке" },
];
export const upgDef = (id) => UPGRADES.find((u) => u.id === id);
export const upgState = (id) => S.upg[id] || { b: 0, a: 0 };
// цена следующего уровня (n — сколько уже куплено): растёт в 1,55 раза за уровень
export const upgCost = (u, n) => u.costs ? u.costs[n] : Math.round(u.base * Math.pow(1.55, n) / 50) * 50;
// нужный уровень игрока для покупки уровня n+1: 1, 3, 5 … 19
export const upgNeed = (u, n) => u.need ? u.need[n] : 2 * n + 1;
export const upgValue = (u, lv) => (u.step >= 1 ? "+" + lv * u.step : "+" + Math.round(lv * u.step * 100)) + u.unit;
export function upgCan(id) {
  const u = upgDef(id), st = upgState(id);
  if (st.b >= u.max) return "max";
  if (S.level < upgNeed(u, st.b)) return "level";
  if (S.coins < upgCost(u, st.b)) return "coins";
  return "ok";
}
export function buyUpg(id) {
  const u = upgDef(id), st = Object.assign({ b: 0, a: 0 }, S.upg[id]);
  if (upgCan(id) !== "ok") return false;
  S.coins -= upgCost(u, st.b);
  st.b++; st.a = st.b;
  S.upg[id] = st;
  save();
  return true;
}
export function setUpg(id, a) {
  const st = Object.assign({ b: 0, a: 0 }, S.upg[id]);
  st.a = Math.max(0, Math.min(st.b, a));
  S.upg[id] = st;
  save();
}
export const upgAffordable = () => UPGRADES.some((u) => upgCan(u.id) === "ok");
// итоговые бонусы для забега: { speed: 0.06, quiet: 0.04, slots: 1, ... }
export function upgPerks() {
  const o = {};
  for (const u of UPGRADES) o[u.perk] = (o[u.perk] || 0) + upgState(u.id).a * u.step;
  return o;
}
