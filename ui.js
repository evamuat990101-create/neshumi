// Меню: главный экран, карты, сундуки, герои, задания, топ, магазин, настройки, итог забега, пауза.
import { MAPS, DIFFS, RUN, CHARS, CHESTS, LOOT, DAILY, REF, CHANNEL_BONUS, TEXTS, RARITIES, STARTER, XP } from "./data.js";
import * as St from "./store.js";
import { MONSTERS, RARITY_COLOR, RARITY_NAME } from "./models.js";
import { fmt } from "./game.js";
import * as tg from "./tg.js";
import { SFX, Audio, Mic } from "./audio.js";
import { CHANNEL, PAY_LINKS, AD_BLOCK, BOT_USERNAME, BOT_API, VERSION } from "./config.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const pct = (v) => Math.round(v * 100) + "%";
const S = () => St.S;
let app = null, tab = "home", sub = null, toastTm = 0, modalClose = null, modalSticky = false, modalBack = false, setup = null, chestBusy = false;

export const MAP_ICON = { detsad_romashka: "🧸", shkola_13: "🏫", yellow_corridors: "🟨", gorbolnitsa_3: "🏥", tc_galaktika: "🛒", metro_zarechnaya: "🚇", akvapark_laguna: "🌊", zavod_flooded: "🏭", bunker_obekt7: "☢️", nii_gorizont: "🔬" };
const MON_ICON = { stalker: "👁", listener: "👂", hound: "👃", statue: "🗿", crawler: "🐛", shade: "🌑" };
const PERK = {
  quiet: (v) => `Шаги тише на ${pct(v)}`, speed: (v) => `Быстрее на ${pct(v)}`, stamina: (v) => `Выносливость +${pct(v)}`,
  light: (v) => `Фонарик светит дольше на ${pct(v)}`, loot: (v) => `+${pct(v)} к монетам за добычу`, slots: (v) => `+${v} место в рюкзаке`,
  sense: (v) => `Чует монстра сквозь стены за ${v} м`,
};
export const perkText = (ch) => [...(ch.perks || []).map((p) => (PERK[p.type] || (() => ""))(p.value)), ch.rarity === "diamond" ? "💎 рывок: убегает от любого монстра" : ""].filter(Boolean).join(" · ");
const rewardText = (r) => [r.coins ? `${fmt(r.coins)} 🪙` : "", r.crystals ? `${r.crystals} 💎` : "", r.chest ? `${St.chestDef(r.chest).name.toLowerCase()}` : ""].filter(Boolean).join(" + ");
const starsHtml = (n, max = 3) => `<span class="stars">${"★".repeat(n)}<span class="e">${"★".repeat(max - n)}</span></span>`;
const timeLeft = (ms) => { const m = Math.max(0, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} ч ${m % 60} мин` : `${m} мин`; };
const plural = (n, a, b, c) => { const k = Math.abs(n) % 100, k1 = k % 10; return k > 10 && k < 20 ? c : k1 > 1 && k1 < 5 ? b : k1 === 1 ? a : c; };
const lootRange = (map, diff) => {
  const [t0, t1] = map.lootTiers || [1, 2];
  const lo = Math.max(1, Math.min(6, t0 + diff.tierShift)), hi = Math.max(1, Math.min(6, t1 + 1 + diff.tierShift));
  return lo === hi ? LOOT[lo - 1].name : `${LOOT[lo - 1].name} … ${LOOT[hi - 1].name}`;
};

// ---------------------------------------------------------------- общее
export function toast(msg, good) {
  const t = $("toast");
  t.textContent = msg; t.className = "on" + (good ? " good" : "");
  clearTimeout(toastTm); toastTm = setTimeout(() => { t.className = ""; }, 3000);
}
export function modal(html, { center = false, clear = false, sticky = false, backClose = false, onClose = null, noX = false } = {}) {
  const m = $("modal");
  if (!m.hidden && modalClose) { const f = modalClose; modalClose = null; f(true); }
  m.className = (center ? "center " : "") + (clear ? "clear" : "");
  m.innerHTML = `<div class="sheet">${noX ? "" : '<button class="x" data-act="close" aria-label="Закрыть">✕</button>'}${html}</div>`;
  m.hidden = false; modalSticky = sticky; modalBack = backClose || !sticky; modalClose = onClose;
  updateBack();
  return m.firstElementChild;
}
export function closeModal() {
  const m = $("modal");
  if (m.hidden) return;
  m.hidden = true; m.innerHTML = "";
  const f = modalClose; modalClose = null; modalSticky = false;
  updateBack();
  if (f) f(false);
}
export const modalOpen = () => !$("modal").hidden;
export function updateBack() {
  if (!app) return;
  if (app.run) { tg.backButton(() => app.pause()); return; }
  if (chestBusy) { tg.backButton(null); return; }
  if (modalOpen()) { tg.backButton(() => { if (modalBack) closeModal(); }); return; }
  if (sub || tab !== "home") { tg.backButton(() => { if (sub) { sub = null; render(); } else show("home"); }); return; }
  tg.backButton(null);
}
export function showMenu(on) { $("ui").hidden = !on; if (on) render(); }

// ---------------------------------------------------------------- запуск
export function init(a) {
  app = a;
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) { if (e.target.id === "modal" && !modalSticky) closeModal(); return; }
    const f = ACT[el.dataset.act];
    if (!f) return;
    Audio.unlock();
    if (el.dataset.act !== "poke") SFX.click();
    f(el.dataset.v, el, e);
  });
  document.addEventListener("input", (e) => { const el = e.target.closest("[data-inp]"); if (el && INP[el.dataset.inp]) INP[el.dataset.inp](el.value, el); });
  setInterval(() => { if (!app.run && !$("ui").hidden && (tab === "home" || tab === "chests" || tab === "tasks") && !modalOpen() && !sub) render(true); }, 30000);
}
export function show(t) { tab = t; sub = null; render(); $("screen").scrollTop = 0; }

function header() {
  const s = S();
  $("uCoins").textContent = fmt(s.coins); $("uCr").textContent = fmt(s.crystals);
  const lp = St.levelProgress();
  $("uLvl").textContent = lp.l; $("uXp").style.width = Math.round(lp.k * 100) + "%";
  const dots = { chests: St.freeChestState().n > 0, tasks: St.questsReady() > 0 || !St.dailyInfo().claimed, chars: s.chars.some((id) => !s.seenChars.includes(id)) || St.upgAffordable() };
  const navTab = tab === "upg" ? "chars" : tab;
  document.querySelectorAll("#tabs button").forEach((b) => { b.classList.toggle("on", b.dataset.v === navTab); b.classList.toggle("dot", !!dots[b.dataset.v]); });
}
export function render(soft) {
  if (!S() || !app) return;
  header();
  const sc = $("screen"), top = sc.scrollTop;
  const fn = sub === "maps" ? vMaps : V[tab] || V.home;
  sc.className = tab === "home" && !sub ? "" : "panel";
  sc.innerHTML = fn();
  if (soft) sc.scrollTop = top;
  if (tab === "top" && !sub) loadTop();
  updateBack();
}

// ---------------------------------------------------------------- экраны
const V = {};
const ACT_LATE = [];
V.home = () => {
  const s = S(), ch = St.char(), map = MAPS.find((m) => m.id === s.last.map) || MAPS[0], diff = DIFFS.find((d) => d.id === s.last.diff) || DIFFS[1];
  const daily = St.dailyInfo(), free = St.freeChestState();
  const left = [
    `<button class="fab${daily.claimed ? "" : " hot"}" data-act="daily"><i>🎁</i>${daily.claimed ? "Награды" : "Забрать!"}</button>`,
    `<button class="fab${St.upgAffordable() ? " hot" : ""}" data-act="tab" data-v="upg"><i>⚡</i>Прокачка</button>`,
    `<button class="fab" data-act="invite"><i>👥</i>+${REF.inviter.crystals} 💎</button>`,
    CHANNEL && !s.channel ? `<button class="fab hot" data-act="channel"><i>📢</i>+${CHANNEL_BONUS.crystals} 💎</button>` : "",
  ];
  const right = [
    !s.starter ? `<button class="fab hot" data-act="shop"><i>🎒</i>Набор</button>` : "",
    `<button class="fab${free.n ? " hot" : ""}" data-act="tab" data-v="chests"><i>🧰</i>${free.n ? "Бесплатно" : timeLeft(free.left)}${free.n ? `<span class="dot-n">${free.n}</span>` : ""}</button>`,
    `<button class="fab" data-act="tab" data-v="tasks"><i>📋</i>Задания${St.questsReady() ? `<span class="dot-n">${St.questsReady()}</span>` : ""}</button>`,
  ];
  const ok = St.mapUnlocked(map) && St.diffUnlocked(map, diff);
  return `<div class="home">
    <div class="side l">${left.join("")}</div><div class="side r">${right.join("")}</div>
    <div class="space" data-act="poke"></div>
    <div class="hero-name" data-act="tab" data-v="chars">${esc(ch.name)}<small style="color:${RARITY_COLOR[ch.rarity]}">${RARITY_NAME[ch.rarity]} · ${esc(perkText(ch))}</small></div>
    <button class="mapcard" data-act="maps">
      <div class="ico" style="background:linear-gradient(135deg,${map.palette.wall}55,${map.palette.fog})">${MAP_ICON[map.id] || "🏚"}</div>
      <div class="grow"><div class="nm">${esc(map.name)}</div><div class="sub">${esc(diff.name)} · ботов: ${s.last.bots} · ${starsHtml(St.mapStars(map.id))}</div></div>
      <div class="chev">Карты ›</div>
    </button>
    <button class="btn main big wide" data-act="${ok ? "play" : "maps"}">▶ ИГРАТЬ</button>
  </div>`;
};
function vMaps() {
  const total = St.totalStars();
  return `<h2>Выбери заброшку <span class="count">★ ${total} из ${MAPS.length * 3}</span></h2>
  <p class="sm mut">Звёзды открывают новые карты. Чем легче сложность — тем проще и дешевле добыча.</p>
  <div class="maps">${MAPS.map((m) => {
    const open = St.mapUnlocked(m), st = St.mapStars(m.id), best = (S().maps[m.id] || {}).best || 0;
    return `<button class="mapcard${open ? "" : " lock"}" data-act="mapset" data-v="${m.id}">
      <div class="ico" style="background:linear-gradient(135deg,${m.palette.wall}66,${m.palette.fog})">${open ? MAP_ICON[m.id] || "🏚" : "🔒"}</div>
      <div class="grow"><div class="nm">${esc(m.name)}</div>
        <div class="sub">${esc(m.tagline)}</div>
        <div class="sub">${open ? `${starsHtml(st)} · сложность ${"●".repeat(m.baseDifficulty)}${"○".repeat(Math.max(0, 5 - m.baseDifficulty))}${best ? ` · рекорд ${fmt(best)} 🪙` : ""}` : `<span class="need">🔒 Нужно ★ ${m.unlockStars} (у тебя ${total})</span>`}</div>
      </div><div class="chev">›</div></button>`;
  }).join("")}</div>`;
}
V.chests = () => {
  const s = S(), free = St.freeChestState(), owned = s.chars.length;
  return `<h2>Сундуки <span class="count">герои: ${owned} из ${CHARS.length}</span></h2>
  <p class="sm mut">Внутри — герои-зверята, у каждого свой бонус. Сначала выпадают те, кого у тебя ещё нет. Повтор превращается в монеты. Шансы открыты — нажми «Шансы».</p>
  <div class="chests">${CHESTS.map((c) => {
    const col = RARITY_COLOR[c.id] || "#9aa4b1", how = St.canOpen(c.id);
    const odds = RARITIES.filter((r) => c.odds[r] > 0).map((r) => `${RARITY_NAME[r].slice(0, 5)}. ${c.odds[r]}%`).join(" · ");
    let btn;
    if (c.id === "common" && free.n > 0) btn = `<button class="btn ok" data-act="open" data-v="${c.id}">Бесплатно${free.n > 1 ? " ×" + free.n : ""}</button>`;
    else if (c.price.crystals) btn = `<button class="btn cr${how ? "" : " off-soft"}" data-act="open" data-v="${c.id}">${c.price.crystals} 💎</button>`;
    else btn = `<button class="btn gold${how ? "" : " off-soft"}" data-act="open" data-v="${c.id}">${fmt(c.price.coins)} 🪙</button>`;
    const pity = c.pity ? `<div class="pity">${RARITY_NAME[c.pity.rarity]} гарантирован: через ${St.pityLeft(c.id)} ${plural(St.pityLeft(c.id), "сундук", "сундука", "сундуков")}</div>` : "";
    const note = c.id === "common" && free.n < 1 ? `<div class="pity">Бесплатный через ${timeLeft(free.left)}</div>` : c.id === "common" ? `<div class="pity">Бесплатный — каждые 4 часа</div>` : "";
    const ex = CHARS.filter((x) => x.only === c.id);
    const show = ex.length ? `<div class="excl"><div class="exh">✨ Только здесь — ${ex.length} необычных героев</div><div class="exr">${ex.map((x) => `<button data-act="char" data-v="${x.id}" style="--rc:${RARITY_COLOR[x.rarity]}" title="${esc(x.name)}">${app.portrait ? `<img src="${app.portrait(x)}" width="40" height="40" alt="">` : ""}${s.chars.includes(x.id) ? "<i>✓</i>" : ""}</button>`).join("")}</div></div>` : "";
    return `<div class="chest${ex.length ? " big" : ""}" style="--rc:${col}">${show}
      <div class="pic">${app.chestIcon ? `<img src="${app.chestIcon(c.id)}" width="70" height="70" alt="">` : "🧰"}</div>
      <div class="grow"><div class="nm">${esc(c.name)}</div><div class="od">${odds}</div>${pity}${note}
        <button class="sm mut" data-act="odds" data-v="${c.id}" style="margin-top:4px;text-decoration:underline">Шансы и герои</button></div>
      ${btn}</div>`;
  }).join("")}</div>
  <p class="sm mut" style="margin-top:14px">💎 Кристаллы покупаются за звёзды Telegram, а ещё их дают за друзей${CHANNEL ? ", канал" : ""} и уровни. Монеты 🪙 — за добычу в заброшках.</p>`;
};
V.chars = () => {
  const s = S();
  const html = `${segHC("chars")}<h2>Герои <span class="count">${s.chars.length} из ${CHARS.length}</span></h2>
  <p class="sm mut">Выбранный герой идёт с тобой в заброшку. Бонус героя работает в каждой вылазке. Остальных можно найти в сундуках.</p>
  <div class="chars">${CHARS.map((c) => {
    const own = s.chars.includes(c.id), isNew = own && !s.seenChars.includes(c.id);
    return `<button class="ch${own ? "" : " no"}${s.sel === c.id ? " sel" : ""}" style="--rc:${RARITY_COLOR[c.rarity]};--bc:${c.colors.body}" data-act="char" data-v="${c.id}">
      ${isNew ? '<span class="new">НОВЫЙ</span>' : c.only ? '<span class="ex">💎</span>' : ""}
      <div class="av">${app.portrait ? `<img src="${app.portrait(c)}" width="58" height="58" alt="">` : ""}</div>
      ${own ? esc(c.name) : "???"}<span class="rr">${RARITY_NAME[c.rarity]}</span></button>`;
  }).join("")}</div>`;
  if (s.chars.some((id) => !s.seenChars.includes(id))) { s.seenChars = [...s.chars]; St.save(); setTimeout(header, 0); }
  return html;
};
const segHC = (on) => `<div class="seg wide" style="margin:4px 0 6px"><button class="${on === "chars" ? "on" : ""}" data-act="tab" data-v="chars">🐾 Герои</button><button class="${on === "upg" ? "on" : ""}" data-act="tab" data-v="upg">⚡ Прокачка${St.upgAffordable() ? " •" : ""}</button></div>`;
V.upg = () => {
  const s = S();
  const lv = s.level;
  return `${segHC("upg")}<h2>Прокачка</h2>
  <p class="sm mut">Улучшения навсегда, за монеты 🪙. Каждый следующий уровень заметно дороже и открывается с уровнем игрока — качаться долго. Кнопками − и + можно убавить или вернуть купленные уровни бесплатно: например, если быстрые лапки неудобны.</p>
  ${St.UPGRADES.map((u) => {
    const st = St.upgState(u.id), can = St.upgCan(u.id), cost = st.b < u.max ? St.upgCost(u, st.b) : 0, need = st.b < u.max ? St.upgNeed(u, st.b) : 0;
    const pips = Array.from({ length: u.max }, (_, k) => `<i class="${k < st.a ? "a" : k < st.b ? "b" : ""}"></i>`).join("");
    const btn = can === "max" ? `<span class="tag" style="color:var(--ok)">Максимум ✓</span>`
      : can === "level" ? `<button class="btn ghost off" style="min-height:40px">🔒 нужен ур. ${need}</button>`
      : `<button class="btn gold${can === "coins" ? " off-soft" : ""}" style="min-height:40px" data-act="upgBuy" data-v="${u.id}">⬆ ${fmt(cost)} 🪙</button>`;
    return `<div class="card">
      <div class="row"><div style="font-size:30px;width:40px;text-align:center">${u.icon}</div>
        <div class="grow"><b>${esc(u.name)}</b> <span class="tag">ур. ${st.b} / ${u.max}</span>
        <div class="sm mut">${u.step >= 1 ? "+" + u.step : "+" + Math.round(u.step * 100)}${esc(u.unit)} за уровень</div></div></div>
      <div class="pips">${pips}</div>
      <div class="row" style="margin-top:8px">
        <div class="stepper"><button data-act="upgDown" data-v="${u.id}"${st.a > 0 ? "" : " disabled style=\"opacity:.35\""}>−</button><b style="min-width:62px;font-size:15px">${st.a ? St.upgValue(u, st.a).replace(u.unit, "") + (u.step >= 1 ? "" : "%") : "0"}</b><button data-act="upgUp" data-v="${u.id}"${st.a < st.b ? "" : " disabled style=\"opacity:.35\""}>+</button></div>
        <div class="grow"></div>${btn}
      </div></div>`;
  }).join("")}
  <p class="sm mut">Бонусы прокачки складываются с бонусом героя. Твой уровень: ${lv}. Опыт дают монеты за вылазки.</p>`;
};
ACT_LATE.push(() => {
  ACT.upgBuy = (id) => {
    const r = St.upgCan(id), u = St.upgDef(id);
    if (r === "coins") { SFX.error(); toast(`Не хватает ${fmt(St.upgCost(u, St.upgState(id).b) - S().coins)} 🪙 — сходи в заброшку`); return; }
    if (r !== "ok") return;
    if (St.buyUpg(id)) { SFX.levelUp(); tg.haptic("success"); toast(`${u.icon} ${u.name}: уровень ${St.upgState(id).b}!`, true); render(true); }
  };
  ACT.upgUp = (id) => { const st = St.upgState(id); if (st.a < st.b) { St.setUpg(id, st.a + 1); render(true); } };
  ACT.upgDown = (id) => { const st = St.upgState(id); if (st.a > 0) { St.setUpg(id, st.a - 1); render(true); } };
});
V.tasks = () => {
  const s = S(), d = St.dailyInfo(), lp = St.levelProgress();
  St.ensureQuests();
  const week = DAILY.map((r, k) => {
    const day = k + 1, got = d.claimed ? day <= d.cycle : day < d.cycle, now = !d.claimed && day === d.cycle;
    const ico = r.chest ? "🧰" : r.crystals ? "💎" : "🪙";
    return `<div class="${got ? "got" : now ? "now" : ""}"><b>${got ? "✓" : ico}</b>${r.chest ? "сундук" : r.crystals ? r.crystals : fmt(r.coins)}<br>д.${day}</div>`;
  }).join("");
  const quests = s.quests.list.map((q) => {
    const def = St.questDef(q.id); if (!def) return "";
    const btn = q.claimed ? `<span class="tag" style="color:var(--ok)">✓ Готово</span>` : q.done ? `<button class="btn ok" data-act="quest" data-v="${q.id}">Забрать</button>` : `<span class="tag">${rewardText(def.reward)}</span>`;
    return `<div class="quest"><div class="grow"><div>${esc(def.text)}</div><div class="prog"><i style="width:${Math.round(q.prog / def.goal * 100)}%"></i></div><div class="sm mut" style="margin-top:3px">${fmt(Math.floor(q.prog))} / ${fmt(def.goal)}</div></div>${btn}</div>`;
  }).join("");
  const st = s.stats;
  return `<h2>Задания</h2>
  <div class="card"><div class="row"><b class="grow">🎁 Награда за вход</b><span class="sm mut">${d.claimed ? `серия: ${d.streak} ${plural(d.streak, "день", "дня", "дней")}` : `день ${d.cycle} из 7`}</span></div>
    <div class="week">${week}</div>
    ${d.claimed ? `<div class="sm mut">Следующая награда через ${timeLeft(St.msToReset())}. Пропустишь день — серия начнётся заново.</div>` : `<button class="btn gold wide" data-act="claimDaily">Забрать: ${rewardText(d.reward)}</button>`}</div>
  <div class="card"><div class="row"><b class="grow">📋 Задания на сегодня</b><span class="sm mut">новые через ${timeLeft(St.msToReset())}</span></div><div style="margin-top:12px">${quests}</div></div>
  <div class="card"><div class="row"><b class="grow">⭐ Уровень ${lp.l}</b><span class="sm mut">${lp.max ? "максимум!" : `${fmt(lp.cur)} / ${fmt(lp.need)} опыта`}</span></div>
    <div class="prog"><i style="width:${Math.round(lp.k * 100)}%"></i></div>
    <div class="sm mut" style="margin-top:6px">Опыт = монеты за вылазку × сложность. Каждый уровень: +${XP.levelReward.coins} 🪙, каждый 5-й: +${XP.levelReward.crystalsEvery5} 💎</div></div>
  <div class="card sm"><b>📊 Твоя статистика</b>
    <div class="row" style="margin-top:8px;flex-wrap:wrap;gap:6px 14px">
      <span>Вылазок: <b>${st.runs}</b></span><span>Побегов: <b>${st.escapes}</b></span><span>Поймали: <b>${st.caught}</b></span>
      <span>Предметов: <b>${fmt(st.items)}</b></span><span>Лучший улов: <b>${fmt(st.best)} 🪙</b></span><span>Звёзд: <b>${St.totalStars()}</b></span>
    </div></div>`;
};
let topCache = null, topAt = 0, topBusy = false;
V.top = () => {
  const mine = MAPS.filter((m) => S().maps[m.id]).map((m) => {
    const r = S().maps[m.id];
    return `<div class="it"><span class="n">${MAP_ICON[m.id]}</span><span class="grow">${esc(m.name)}<br><span class="sm mut">${DIFFS.map((d) => r[d.id] ? `${d.name.slice(0, 4)}. ${"★".repeat(r[d.id])}` : "").filter(Boolean).join(" · ")}</span></span><b>${fmt(r.best || 0)} 🪙</b></div>`;
  }).join("");
  let board;
  if (!BOT_API || !tg.inTelegram()) board = `<p class="sm mut">Общий топ работает, когда игра открыта в Телеграме через бота.</p>`;
  else if (!topCache) board = `<p class="sm mut">${topBusy ? "Загружаю…" : "Не получилось загрузить топ. Проверь интернет."}</p>`;
  else board = `<div class="lb">${topCache.top.map((p, k) => `<div class="it${p.me ? " me" : ""}"><span class="n">${k < 3 ? ["🥇", "🥈", "🥉"][k] : k + 1}</span><span class="grow">${esc(p.n || "Игрок")}<br><span class="sm mut">ур. ${p.l || 1} · улов ${fmt(p.b || 0)} 🪙</span></span><b>★ ${p.s || 0}</b></div>`).join("") || '<p class="sm mut">Пока пусто — стань первым!</p>'}</div>
    ${topCache.me && topCache.me.r > topCache.top.length ? `<div class="lb"><div class="it me"><span class="n">${topCache.me.r}</span><span class="grow">Ты</span><b>★ ${topCache.me.s}</b></div></div>` : ""}`;
  return `<h2>Топ игроков</h2>
  <div class="card"><div class="sm mut" style="margin-bottom:6px">Место — по звёздам на всех картах, при равенстве — по лучшему улову.</div>${board}</div>
  <div class="card"><b>Мои рекорды</b><div class="lb" style="margin-top:6px">${mine || '<p class="sm mut">Сыграй первую вылазку — и здесь появятся рекорды.</p>'}</div></div>
  <button class="btn ghost wide" data-act="invite">👥 Позвать друзей и обогнать их</button>`;
};
async function loadTop(force) {
  if (!BOT_API || !tg.inTelegram() || topBusy || (!force && topCache && Date.now() - topAt < 60000)) return;
  topBusy = true;
  try { St.syncNow(); const x = await tg.api("/top", { s: St.totalStars(), b: S().stats.best, l: S().level }); if (x && Array.isArray(x.top)) { topCache = x; topAt = Date.now(); } } catch (e) { console.warn("top", e); }
  topBusy = false;
  if (tab === "top" && !sub && !app.run) { const sc = $("screen"), t = sc.scrollTop; sc.innerHTML = V.top(); sc.scrollTop = t; }
}
V.more = () => `<h2>Ещё</h2>
  <div class="card menu-list">
    <button data-act="shop"><i>💎</i>Магазин кристаллов<em>⭐</em></button>
    <button data-act="invite"><i>👥</i>Позвать друзей<em>+${REF.inviter.crystals} 💎 за друга</em></button>
    ${CHANNEL ? `<button data-act="channel"><i>📢</i>Канал игры<em>${S().channel ? "✓" : `+${CHANNEL_BONUS.crystals} 💎`}</em></button>` : ""}
    <button data-act="settings"><i>⚙️</i>Настройки</button>
    <button data-act="help"><i>❓</i>Как играть</button>
    <button data-act="terms"><i>📜</i>Правила, шансы и приватность</button>
    ${BOT_USERNAME ? `<button data-act="support"><i>💬</i>Поддержка и возврат покупок</button>` : ""}
    ${tg.canHome() ? `<button data-act="home"><i>📲</i>Добавить на главный экран</button>` : ""}
  </div>
  <div class="idbox">НЕ ШУМИ! · версия ${VERSION}${tg.myId() ? ` · ID ${tg.myId()}` : ""}${tg.TEST ? " · ТЕСТ" : ""}</div>`;

// ---------------------------------------------------------------- подготовка к вылазке
function setupSheet() {
  const m = MAPS.find((x) => x.id === setup.map), d = DIFFS.find((x) => x.id === setup.diff), r = S().maps[m.id] || {};
  const mons = [...new Set((m.monsters && m.monsters[d.id]) || ["stalker"])];
  const bm = RUN.botMult[setup.bots];
  return `<h2>${MAP_ICON[m.id] || ""} ${esc(m.name)}</h2>
  <p class="mut sm">${esc(m.story)}</p>
  <h3>Сложность</h3>
  <div class="diffs">${DIFFS.map((x) => {
    const open = St.diffUnlocked(m, x);
    return `<button class="chip${x.id === d.id ? " on" : ""}${open ? "" : " lock"}" data-act="sdiff" data-v="${x.id}">${open ? "" : "🔒 "}${esc(x.name)}<small>${r[x.id] ? "★".repeat(r[x.id]) : open ? "—" : x.unlock === "star_normal" ? "★ на нормальном" : "★ на сложном"}</small></button>`;
  }).join("")}</div>
  <div class="card" style="margin-top:10px">
    <div class="loot-line">💰 Добыча: <b>${esc(lootRange(m, d))}</b></div>
    <div class="loot-line" style="margin-top:4px">⏱ Время: <b>${Math.floor((Math.round(m.timer * d.timerMult) + RUN.huntSeconds) / 60)}:${String((Math.round(m.timer * d.timerMult) + RUN.huntSeconds) % 60).padStart(2, "0")}</b> · последние ${RUN.huntSeconds} с — охота</div>
    ${mons.map((t) => `<div class="mon"><i>${MON_ICON[t] || "👹"}</i><div><b>${MONSTERS[t].name}</b> — ${esc(MONSTERS[t].desc)}</div></div>`).join("")}
  </div>
  <h3>Боты-напарники</h3>
  <div class="row"><div class="grow sm mut">Помогают таскать добычу и отвлекают монстра, но шумят и кричат, когда их ловят. Меньше ботов — больше награда.</div>
    <div class="stepper"><button data-act="sbots" data-v="-1">−</button><b>${setup.bots}</b><button data-act="sbots" data-v="1">+</button></div></div>
  <div class="botsrow">${[0, 1, 2, 3, 4, 5].map((k) => `<span class="${k < setup.bots ? "on" : ""}">${k < setup.bots ? "🐾" : ""}</span>`).join("")}</div>
  <div class="sm" style="margin-top:6px">Награда: <span class="mult">×${bm}</span> ${setup.bots === 0 ? "· один в темноте 😨" : ""}</div>
  <div class="set-row" style="margin-top:6px"><div class="grow">🎤 Режим «Голос»<div class="sm mut">Монстр слышит тебя через микрофон. Звук не записывается и никуда не отправляется.</div></div><button class="toggle${setup.mic ? " on" : ""}" data-act="smic"></button></div>
  <button class="btn main big wide" data-act="go" style="margin-top:10px">▶ В ЗАБРОШКУ</button>`;
}
function openSetup(id) {
  const s = S(), m = MAPS.find((x) => x.id === id);
  const last = s.last.map === id ? s.last.diff : "normal";
  setup = { map: id, diff: St.diffUnlocked(m, DIFFS.find((d) => d.id === last)) ? last : "normal", bots: s.last.bots, mic: !!s.settings.mic && Mic.on };
  if (s.tut.first) setup.diff = "easy";
  modal(setupSheet());
}
function reSetup() { const sh = $("modal").querySelector(".sheet"); if (!sh) return; const t = sh.scrollTop; sh.innerHTML = '<button class="x" data-act="close">✕</button>' + setupSheet(); sh.scrollTop = t; }

// ---------------------------------------------------------------- действия
const ACT = {};
const INP = {};
ACT_LATE.forEach((f) => f());
ACT.close = () => closeModal();
ACT.tab = (v) => { closeModal(); show(v); };
ACT.poke = () => app.menu.poke();
ACT.maps = () => { sub = "maps"; tab = "home"; render(); $("screen").scrollTop = 0; };
ACT.mapset = (id) => {
  const m = MAPS.find((x) => x.id === id);
  if (!St.mapUnlocked(m)) { SFX.error(); toast(`Карта откроется, когда соберёшь ★ ${m.unlockStars}. Звёзды дают за побег с добычей выше квоты.`); return; }
  openSetup(id);
};
ACT.sdiff = (v) => {
  const m = MAPS.find((x) => x.id === setup.map), d = DIFFS.find((x) => x.id === v);
  if (!St.diffUnlocked(m, d)) { SFX.error(); toast(d.unlock === "star_normal" ? "Сначала получи звезду на нормальной сложности" : "Сначала получи звезду на сложной"); return; }
  setup.diff = v; reSetup();
};
ACT.sbots = (v) => { setup.bots = Math.max(0, Math.min(5, setup.bots + Number(v))); reSetup(); };
ACT.smic = async () => {
  if (setup.mic) { setup.mic = false; S().settings.mic = false; St.save(); reSetup(); return; }
  const ok = await Mic.start();
  if (!ok) { toast("Нет доступа к микрофону. Разреши его в настройках Телеграма."); return; }
  setup.mic = true; S().settings.mic = true; St.save(); reSetup();
};
ACT.go = () => { const c = setup; closeModal(); sub = null; app.startRun(c); };
ACT.play = () => {
  const s = S();
  if (s.tut.first && St.isNewPlayer) { welcome(); return; }
  app.startRun({ map: s.last.map, diff: s.last.diff, bots: s.last.bots, mic: !!s.settings.mic && Mic.on });
};
ACT.open = (id) => {
  if (chestBusy) return;
  const c = St.chestDef(id), how = St.canOpen(id);
  if (!how) {
    SFX.error();
    if (c.price.crystals) { shop(`Не хватает ${c.price.crystals - S().crystals} 💎 на ${c.name.toLowerCase()}`); return; }
    toast(`Не хватает ${fmt(c.price.coins - S().coins)} 🪙 — принеси добычу из заброшки`); return;
  }
  if (how === "crystals") {
    modal(`<h2>${esc(c.name)}</h2><p>Открыть за <b>${c.price.crystals} 💎</b>? У тебя ${S().crystals} 💎.</p>
      <table class="odds">${RARITIES.filter((r) => c.odds[r] > 0).map((r) => `<tr><td style="color:${RARITY_COLOR[r]}">${RARITY_NAME[r]}</td><td>${c.odds[r]}%</td></tr>`).join("")}</table>
      ${c.pity ? `<p class="sm mut">${RARITY_NAME[c.pity.rarity]} гарантирован через ${St.pityLeft(id)}.</p>` : ""}
      <div class="btns"><button class="btn ghost" data-act="close">Отмена</button><button class="btn cr" data-act="openOk" data-v="${id}">Открыть</button></div>`, { center: true });
    return;
  }
  chest(id, how);
};
ACT.openOk = (id) => { closeModal(); const how = St.canOpen(id); if (how) chest(id, how); };
ACT.odds = (id) => {
  const c = St.chestDef(id);
  modal(`<h2>${esc(c.name)}: шансы</h2>
    <table class="odds">${RARITIES.map((r) => `<tr><td style="color:${RARITY_COLOR[r]}">${RARITY_NAME[r]}</td><td>${c.odds[r] || 0}%</td></tr>`).join("")}</table>
    ${c.pity ? `<p class="sm">Гарантия: ${RARITY_NAME[c.pity.rarity].toLowerCase()} или лучше — минимум раз в ${c.pity.every} ${plural(c.pity.every, "сундук", "сундука", "сундуков")}.</p>` : ""}
    <p class="sm mut">Внутри редкости все герои выпадают с равным шансом, причём сначала — те, которых у тебя нет. Если все герои этой редкости уже есть, повтор превращается в монеты: ${RARITIES.map((r) => `${RARITY_NAME[r].toLowerCase()} — ${fmt({ common: 30, rare: 80, epic: 200, legendary: 500, diamond: 1500 }[r])} 🪙`).join(", ")}.</p>
    <h3>Герои</h3>${RARITIES.filter((r) => c.odds[r] > 0).map((r) => `<p class="sm"><b style="color:${RARITY_COLOR[r]}">${RARITY_NAME[r]}:</b> ${St.chestPool(id, r).map((x) => esc(x.name) + (x.only ? " 💎" : "") + (S().chars.includes(x.id) ? " ✓" : "")).join(", ")}</p>`).join("")}
    ${CHARS.some((x) => x.only === id) ? `<p class="sm mut">💎 — необычные герои, которые выпадают только из этого сундука.</p>` : ""}`);
};
ACT.char = (id) => {
  const c = CHARS.find((x) => x.id === id), own = S().chars.includes(id);
  const from = CHESTS.filter((x) => x.odds[c.rarity] > 0 && St.chestPool(x.id, c.rarity).includes(c)).map((x) => x.name.toLowerCase());
  modal(`<div style="text-align:center">${app.portrait ? `<img src="${app.portrait(c)}" width="150" height="150" alt="" style="${own ? "" : "filter:brightness(0) opacity(0.6)"}">` : ""}
    <h2 style="padding:0;margin:4px 0">${own ? esc(c.name) : "???"}</h2>
    <div style="color:${RARITY_COLOR[c.rarity]};font-weight:700">${RARITY_NAME[c.rarity]}${c.only ? ` · <span style="color:var(--cr,#5ff2ff)">💎 эксклюзив</span>` : ""}</div>
    <p><b>${esc(perkText(c))}</b></p><p class="mut sm">${own ? esc(c.desc) : "Этот герой ещё не найден. Он выпадает из: " + from.join(", ") + "."}</p></div>
    <div class="btns">${own ? (S().sel === id ? `<button class="btn ghost" data-act="close">Уже выбран ✓</button>` : `<button class="btn main" data-act="select" data-v="${id}">Выбрать</button>`) : `<button class="btn gold" data-act="tab" data-v="chests">К сундукам</button>`}</div>`, { center: true });
};
ACT.select = (id) => { if (!S().chars.includes(id)) return; S().sel = id; St.save(); app.menu.setChar(St.char()); closeModal(); SFX.levelUp(); tg.haptic("success"); toast(`${St.char().name} идёт с тобой!`, true); render(true); };
ACT.daily = () => daily();
ACT.claimDaily = () => {
  const r = St.claimDaily(); if (!r) return;
  SFX.coins(); tg.haptic("success"); closeModal();
  toast(`Награда за вход: ${rewardText(r)}`, true);
  render(true);
  if (r.chest) setTimeout(() => chest(r.chest, "gift"), 400);
};
ACT.quest = (id) => { const r = St.claimQuest(id); if (!r) return; SFX.coins(); tg.haptic("success"); toast(`+${rewardText(r)}`, true); render(true); };
ACT.shop = () => shop();
ACT.buy = (id) => buy(id);
ACT.invite = () => invite();
ACT.share = () => { const t = pick(TEXTS.invite); shareText(t); };
ACT.copy = () => tg.copyText(tg.refLink(), (ok) => toast(ok ? "Ссылка скопирована 📋" : "Не получилось скопировать", ok));
ACT.channel = () => channel();
ACT.chOpen = () => tg.openLink("https://t.me/" + CHANNEL);
ACT.chCheck = async (v, el) => {
  if (S().channel) { toast("Бонус за подписку уже у тебя 😉"); return; }
  el.classList.add("off"); el.textContent = "Проверяю…";
  try {
    const x = await tg.api("/sub", {});
    if (x && x.gift) { const r = await St.applyGift(x.gift); closeModal(); if (r) toast(r.text, r.good); SFX.coins(); render(true); return; }
    toast(x && x.err === "admin" ? "Бот пока не может проверить канал. Напиши в поддержку." : "Подписка не найдена 👀 Подпишись и нажми ещё раз.");
  } catch (e) { toast("Нет связи с ботом. Попробуй чуть позже."); }
  el.classList.remove("off"); el.textContent = "Я подписался";
};
ACT.settings = () => settings();
ACT.set = (k) => {
  const s = S().settings;
  if (k === "sfx" || k === "music" || k === "vib" || k === "invert" || k === "full") s[k] = !s[k];
  St.save(); app.applySettings();
  if (k === "full") tg.fullscreen(s.full);
  if (app.run && app.run.paused) pauseSheet(); else settings();
};
ACT.quality = (v) => { S().settings.quality = v; St.save(); app.applySettings(); settings(); };
INP.sens = (v) => { S().settings.sens = Number(v); St.save(); if (app.run) app.run.o.settings.sens = Number(v); const l = $("sensV"); if (l) l.textContent = Number(v).toFixed(1); };
ACT.help = () => help();
ACT.terms = () => tg.openLink(new URL("terms.html", location.href).href);
ACT.support = () => tg.openLink(`https://t.me/${BOT_USERNAME}?start=help`);
ACT.home = () => { tg.addHome(); closeModal(); };
ACT.resume = () => closeModal();
ACT.quit = () => {
  modal(`<h2>Выйти из вылазки?</h2><p>Добыча, которую ты уже отнёс в лифт, засчитается только наполовину. Звёзд не будет.</p>
    <div class="btns"><button class="btn ghost" data-act="pauseBack">Назад</button><button class="btn main" data-act="quitOk">Выйти</button></div>`, { center: true, sticky: true, onClose: (replaced) => { if (!replaced && app.run) app.run.paused = false; } });
};
ACT.pauseBack = () => pauseSheet();
ACT.quitOk = () => { const r = app.run; closeModal(); if (r) { r.paused = false; r.finish(false); } };
ACT.again = () => { const s = S(); closeModal(); app.startRun({ map: s.last.map, diff: s.last.diff, bots: s.last.bots, mic: !!s.settings.mic && Mic.on }); };
ACT.toMenu = () => closeModal();
ACT.shareRes = () => { const r = lastRes; if (!r) return; shareText(fill(pick(TEXTS.share), r)); };
ACT.story = () => {
  const r = lastRes; if (!r) return;
  const n = 1 + Math.floor(Math.random() * 3);
  if (!tg.story(new URL(`assets/story${n}.jpg`, location.href).href, fill(pick(TEXTS.story), r))) toast("Сторис из игры работают в свежей версии Телеграма");
};
ACT.ad = () => showAd();
ACT.firstRun = () => { closeModal(); app.startRun({ map: MAPS[0].id, diff: "easy", bots: 2, mic: false }); };
ACT.welcomeSkip = () => { closeModal(); };

// ---------------------------------------------------------------- окна
export function welcome() {
  modal(`<h2>🤫 НЕ ШУМИ!</h2>
    <p>Ты — маленький зверёк в заброшке. Собирай вещи и носи их в <b>лифт</b>. Набери квоту — и уезжай.</p>
    <div class="mon"><i>👂</i><div>Монстр <b>слышит каждый шаг</b>. Бег — громко, присел — тихо.</div></div>
    <div class="mon"><i>🛗</i><div>Добыча считается, только когда ты донёс её до лифта.</div></div>
    <div class="mon"><i>🩸</i><div>Последнюю минуту идёт <b>охота</b> — монстры знают, где ты.</div></div>
    <div class="mon"><i>🐾</i><div>Боты-напарники помогают, но шумят. Без них страшнее — зато награда больше.</div></div>
    <button class="btn main big wide" data-act="firstRun" style="margin-top:12px">▶ Первая вылазка</button>`, { center: true });
}
export function daily() {
  const d = St.dailyInfo();
  const week = DAILY.map((r, k) => { const day = k + 1, got = d.claimed ? day <= d.cycle : day < d.cycle, now = !d.claimed && day === d.cycle; return `<div class="${got ? "got" : now ? "now" : ""}"><b>${got ? "✓" : r.chest ? "🧰" : r.crystals ? "💎" : "🪙"}</b>${r.chest ? "сундук" : r.crystals ? r.crystals : fmt(r.coins)}<br>д.${day}</div>`; }).join("");
  modal(`<h2>🎁 Награда за вход</h2>
    <p class="sm mut">Заходи каждый день: на 7-й день — редкий сундук и кристаллы. Пропустишь день — серия начнётся заново.</p>
    <div class="week">${week}</div>
    ${d.claimed ? `<p class="sm">Сегодня уже забрал ✓ Следующая награда через ${timeLeft(St.msToReset())}.</p><button class="btn ghost wide" data-act="close">Ок</button>` : `<button class="btn gold big wide" data-act="claimDaily">Забрать: ${rewardText(d.reward)}</button>`}`, { center: true });
}
function shop(note) {
  const packs = St.allPacks(), dia = St.chestDef("diamond");
  const live = Object.keys(PAY_LINKS).length > 0;
  const starter = packs.find((p) => p.starter);
  modal(`<h2>💎 Магазин</h2>
    ${note ? `<p style="color:var(--acc2);font-weight:700">${esc(note)}</p>` : ""}
    <p class="sm mut">Кристаллы покупаются за звёзды Telegram ⭐. На них открывают бриллиантовый сундук (${dia.price.crystals} 💎) с самыми редкими героями.</p>
    ${starter ? `<div class="card starter"><div class="row"><div style="font-size:40px">🎒</div><div class="grow"><b>Набор новичка</b> <span class="tag">1 раз</span><div class="sm">${starter.crystals} 💎 + ${fmt(starter.coins)} 🪙 + ${St.chestDef(starter.chest).name.toLowerCase()}</div></div></div>
      <button class="btn gold wide" style="margin-top:10px" data-act="buy" data-v="${starter.id}">⭐ ${starter.stars}</button></div>` : ""}
    <div class="packs">${packs.filter((p) => !p.starter).map((p) => `<div class="pack${p.best ? " best" : ""}">${p.tag ? `<span class="lbl">${esc(p.tag)}</span>` : ""}
      <div class="amt">${fmt(p.crystals)} 💎</div><div class="sm mut">${p.crystals >= dia.price.crystals * (dia.pity ? dia.pity.every : 99) ? `${dia.pity.every} бриллиантовых сундуков = гарантия 💎-героя` : p.crystals >= dia.price.crystals ? `${Math.floor(p.crystals / dia.price.crystals)} бриллиантовый сундук` : "на пробу"}</div>
      <button class="btn cr" data-act="buy" data-v="${p.id}">⭐ ${fmt(p.stars)}</button></div>`).join("")}</div>
    <p class="sm mut" style="margin-top:12px">${live ? "Оплата проходит внутри Телеграма. Если что-то пошло не так — напиши в поддержку бота, вернём звёзды." : tg.TEST ? "Тестовый режим: покупки бесплатные и не настоящие." : "Покупки откроются совсем скоро 🙏"} Шансы сундуков открыты в разделе «Сундуки».</p>`);
}
function buy(id) {
  const p = St.allPacks().find((x) => x.id === id);
  if (!p) return;
  const link = PAY_LINKS[id];
  if (link && tg.TG && tg.hasVer("6.1")) {
    try {
      tg.TG.openInvoice(link, (status) => {
        if (status === "paid") { St.grantPack(p); afterBuy(p); }
        else if (status === "failed") toast("Оплата не прошла. Звёзды не списаны.");
        else if (status === "pending") toast("Оплата обрабатывается… Бот пришлёт кристаллы сообщением.");
      });
    } catch (e) { toast("Не получилось открыть оплату. Обнови Телеграм."); }
    return;
  }
  if (tg.TEST) { St.grantPack(p, true); afterBuy(p, true); return; }
  toast("Покупки откроются совсем скоро 🙏");
}
function afterBuy(p, demo) {
  SFX.coins(); tg.haptic("success"); closeModal();
  toast(`Спасибо! +${p.crystals} 💎${p.coins ? ` +${fmt(p.coins)} 🪙` : ""}${demo ? " (тест)" : ""}`, true);
  render(true);
  if (p.starter && p.chest) setTimeout(() => chest(p.chest, "gift"), 500);
}
function invite() {
  const link = tg.refLink(), fr = S().refFriends || [];
  modal(`<h2>👥 Позови друзей</h2>
    <p>За каждого друга, который зайдёт в игру по твоей ссылке: <b>+${REF.inviter.crystals} 💎 +${fmt(REF.inviter.coins)} 🪙</b>. Другу — <b>+${fmt(REF.friend.coins)} 🪙</b> на старт.</p>
    <div class="card sm" style="word-break:break-all;user-select:text;-webkit-user-select:text">${esc(link)}</div>
    <div class="btns"><button class="btn main" data-act="share">📤 Отправить</button><button class="btn ghost" data-act="copy">📋 Копировать</button></div>
    ${BOT_USERNAME ? "" : '<p class="sm mut">Награды за друзей заработают, когда игру подключат к боту.</p>'}
    <h3>Пришли по твоей ссылке: ${fr.length}</h3>
    ${fr.length ? `<p class="sm">${fr.slice(-30).reverse().map((f) => esc(f.name || "Друг")).join(", ")}</p>` : '<p class="sm mut">Пока никого. Отправь ссылку в чат с друзьями — вместе страшнее и веселее 😈</p>'}`);
}
function shareText(text) {
  const link = tg.refLink();
  const t = text.replace(/\s*👉?\s*\{link\}\s*$/u, "").replace("{link}", "").trim();
  if (!tg.share(t, link)) tg.copyText(t + "\n" + link, (ok) => toast(ok ? "Текст со ссылкой скопирован 📋" : "Не получилось поделиться", ok));
}
function channel() {
  modal(`<h2>📢 Канал игры</h2>
    <p>Подпишись на канал игры и получи <b>${CHANNEL_BONUS.crystals} 💎 + ${fmt(CHANNEL_BONUS.coins)} 🪙</b>. Там новые карты, досье на монстров и топ недели.</p>
    ${S().channel ? '<p style="color:var(--ok)">Бонус за подписку уже у тебя 😉</p><div class="btns"><button class="btn ghost" data-act="chOpen">Открыть канал</button></div>'
      : '<div class="btns"><button class="btn main" data-act="chOpen">📢 Подписаться</button><button class="btn ok" data-act="chCheck">Я подписался</button></div>'}`, { center: true });
}
function settingsRows() {
  const s = S().settings, tgl = (k, on) => `<button class="toggle${on ? " on" : ""}" data-act="set" data-v="${k}"></button>`;
  return `<div class="set-row"><div class="grow">🔊 Звуки</div>${tgl("sfx", s.sfx)}</div>
    <div class="set-row"><div class="grow">🎵 Музыка и фон</div>${tgl("music", s.music)}</div>
    <div class="set-row"><div class="grow">📳 Вибрация</div>${tgl("vib", s.vib)}</div>
    <div class="set-row"><div class="grow">👆 Чувствительность взгляда <b id="sensV">${Number(s.sens).toFixed(1)}</b></div><input type="range" min="0.4" max="2.5" step="0.1" value="${s.sens}" data-inp="sens"></div>
    <div class="set-row"><div class="grow">↕️ Инвертировать взгляд</div>${tgl("invert", s.invert)}</div>`;
}
function settings() {
  const s = S().settings;
  const q = [["auto", "Авто"], ["low", "Низко"], ["med", "Средне"], ["high", "Высоко"]];
  modal(`<h2>⚙️ Настройки</h2>${settingsRows()}
    <div class="set-row"><div class="grow">🖼 Графика<div class="sm mut">Если тормозит — поставь «Низко»</div></div><div class="seg">${q.map(([k, n]) => `<button class="${s.quality === k ? "on" : ""}" data-act="quality" data-v="${k}">${n}</button>`).join("")}</div></div>
    ${tg.hasVer("8.0") ? `<div class="set-row"><div class="grow">⛶ Во весь экран</div><button class="toggle${s.full ? " on" : ""}" data-act="set" data-v="full"></button></div>` : ""}
    <p class="sm mut">Прогресс сохраняется в облаке Телеграма — можно играть с разных устройств.</p>`);
}
function help() {
  modal(`<h2>❓ Как играть</h2>
    <p><b>Цель:</b> собрать в заброшке добычу и отнести её в лифт. Набрал квоту — ★, вдвое больше — ★★, втрое — ★★★. Нажми «Уехать» в лифте, чтобы закончить вылазку.</p>
    <p><b>Управление:</b> левая половина экрана — ходить, правая — смотреть. ✋ — взять, 🤫 — красться, 🏃 — бежать, 🔦 — фонарик, 🫳 — бросить предмет (он шумит и отвлекает монстра). На компьютере: WASD, мышь, Shift, C, E, F, Q, R.</p>
    <p><b>Шум:</b> шкала 👂 показывает, насколько ты громкий. Бег, тяжёлый рюкзак, вода и битое стекло — громко. Присел — почти бесшумно.</p>
    <p><b>Охота:</b> за ${RUN.huntSeconds} секунд до конца лампы краснеют, и монстры узнают, где ты. Не успел в лифт — тебя поймают.</p>
    <p><b>Если поймали:</b> монеты за уже сданную добычу — наполовину, звёзд нет.</p>
    <h3>Монстры</h3>${Object.keys(MONSTERS).map((t) => `<div class="mon"><i>${MON_ICON[t]}</i><div><b>${MONSTERS[t].name}</b> — ${esc(MONSTERS[t].desc)}</div></div>`).join("")}
    <h3>Боты</h3><p class="sm">Боты носят добычу в лифт и отвлекают монстров. Но они шумят, а когда их ловят — кричат на всю заброшку. Чем меньше ботов, тем выше множитель награды: ${RUN.botMult.map((m, k) => `${k} — ×${m}`).join(", ")}.</p>`);
}
// ---------------------------------------------------------------- пауза
export function pauseSheet() {
  const r = app.run;
  if (!r) return;
  modal(`<h2>Пауза</h2><p class="sm mut">${esc(r.map.name)} · ${esc(r.diff.name)}. Монстры подождут… наверное.</p>
    ${settingsRows()}
    <div class="btns"><button class="btn ghost" data-act="quit">🏳 Выйти</button><button class="btn main" data-act="resume">▶ Продолжить</button></div>`, { center: true, onClose: (replaced) => { if (!replaced && app.run) app.run.paused = false; } });
}

// ---------------------------------------------------------------- итог забега
let lastRes = null, adDone = false;
const fill = (t, r) => t.replace(/\{stars\}/g, r.stars ? "★".repeat(r.stars) + "☆".repeat(3 - r.stars) : "☆☆☆").replace(/\{map\}/g, (MAPS.find((m) => m.id === r.map) || {}).name || "").replace(/\{coins\}/g, fmt(r.coins)).replace(/\{bonus\}/g, REF.inviter.crystals);
export function results(res, info) {
  lastRes = res; adDone = false;
  const map = MAPS.find((m) => m.id === res.map) || MAPS[0];
  const news = [];
  info.ups.forEach((u) => news.push(`⭐ Новый уровень ${u.level}! +${u.coins} 🪙${u.crystals ? ` +${u.crystals} 💎` : ""}`));
  if (info.newStars > 0) news.push(`★ Новых звёзд: ${info.newStars}. Всего: ${St.totalStars()}`);
  info.unlocked.forEach((n) => news.push(`🗺 Открыта новая карта: «${esc(n)}»!`));
  info.questsDone.forEach((t) => news.push(`📋 Задание выполнено: ${esc(t)}`));
  if (info.best && res.coins > 0) news.push(`🏆 Рекорд на этой карте!`);
  const q = res.quota;
  const hint = !res.escaped ? (res.raw > 0 ? "Поймали — монеты только наполовину. В следующий раз уезжай вовремя!" : "Совет: сначала отнеси в лифт то, что нашёл, — потом иди дальше.")
    : res.stars === 0 ? `Для звезды нужно сдать ${fmt(q)} 🪙 до отъезда.` : "";
  modal(`<div class="res">
    <div class="big-t ${res.escaped ? "win" : "lose"}">${res.escaped ? "ВЫБРАЛСЯ!" : "ТЕБЯ ПОЙМАЛИ"}</div>
    <div class="line">${esc(res.line)}</div>
    <div class="rstars"><span>★</span><span>★</span><span>★</span></div>
    <div class="coins">+${fmt(res.coins)} 🪙</div>
    <table>
      <tr><td>Сдано в лифт</td><td>${fmt(res.raw)} 🪙</td></tr>
      <tr><td>Квота ★ / ★★ / ★★★</td><td>${fmt(q)} / ${fmt(q * 2)} / ${fmt(q * 3)}</td></tr>
      <tr><td>Ботов ${res.botsTotal}${res.botsTotal ? ` (спаслись ${res.botsAlive})` : ""}</td><td>×${res.botMult}</td></tr>
      <tr><td>${res.escaped ? "Побег" : "Поймали"}</td><td>×${res.escaped ? 1 + RUN.escapeBonus : RUN.deathKeep}</td></tr>
      <tr><td>Опыт</td><td>+${fmt(res.xp)}</td></tr>
    </table>
    ${hint ? `<p class="sm mut">${hint}</p>` : ""}
    ${news.length ? `<div class="news">${news.map((n) => `<div>${n}</div>`).join("")}</div>` : ""}
    ${AD_BLOCK && res.coins > 0 ? `<button class="btn gold wide" data-act="ad" style="margin-top:12px" id="adBtn">📺 ×2 монеты за рекламу</button>` : ""}
    <div class="btns"><button class="btn ghost" data-act="shareRes">📤 Похвастаться</button>${tg.canStory() ? `<button class="btn ghost" data-act="story">📸 В сторис</button>` : ""}</div>
    <div class="btns" style="margin-top:8px"><button class="btn ghost" data-act="toMenu">В меню</button><button class="btn main" data-act="again">▶ Ещё раз</button></div>
  </div>`, { center: true, noX: true, sticky: true, backClose: true, onClose: () => app.afterResults && app.afterResults(res) });
  const sp = [...document.querySelectorAll(".rstars span")];
  sp.forEach((el, k) => setTimeout(() => { if (k < res.stars) { el.classList.add("on"); SFX.coins(); tg.haptic("light"); } }, 500 + k * 380));
  if (res.escaped) setTimeout(() => SFX.levelUp(), 300);
  if (info.ups.length) setTimeout(() => SFX.levelUp(), 1600);
}
let adsLoad = null;
async function showAd() {
  if (adDone || !lastRes || !AD_BLOCK) return;
  try {
    if (!window.Adsgram) {
      adsLoad = adsLoad || new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://sad.adsgram.ai/js/sad.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      await adsLoad;
    }
    const r = await window.Adsgram.init({ blockId: AD_BLOCK }).show();
    if (r && r.done && !adDone) {
      adDone = true; S().coins += lastRes.coins; St.save();
      const b = $("adBtn"); if (b) { b.textContent = `✓ +${fmt(lastRes.coins)} 🪙`; b.classList.add("off"); }
      SFX.coins(); toast(`+${fmt(lastRes.coins)} 🪙`, true); header();
    }
  } catch (e) { toast("Реклама сейчас недоступна"); }
}

// ---------------------------------------------------------------- открытие сундука
export function chest(id, how) {
  if (chestBusy) return;
  const res = St.openChest(id, how);
  if (!res) { SFX.error(); return; }
  chestBusy = true;
  header();
  closeModal();
  $("ui").hidden = true;
  updateBack();
  const layer = document.createElement("div");
  layer.style.cssText = "position:fixed;inset:0;z-index:41";
  layer.innerHTML = `<div class="tapnote">Нажми, чтобы открыть!</div>`;
  document.body.appendChild(layer);
  layer.onclick = () => { if (app.menu.tapChest()) { const n = layer.querySelector(".tapnote"); if (n) n.remove(); } };
  app.menu.playChest(id, res, {
    onReveal: () => {
      const c = res.ch, col = RARITY_COLOR[res.rarity];
      tg.haptic(res.rarity === "diamond" || res.rarity === "legendary" ? "heavy" : "success");
      if (rIdx(res.rarity) >= 2) SFX.levelUp();
      const again = St.canOpen(id);
      const n = layer.querySelector(".tapnote"); if (n) n.remove();
      layer.onclick = null;
      const div = document.createElement("div"); div.className = "reveal";
      div.innerHTML = `<div class="rr" style="color:${col}">${RARITY_NAME[res.rarity]}${res.dup ? " · повтор" : " · новый герой!"}</div>
        <div class="nm" style="color:${col}">${esc(c.name)}</div>
        <div class="pk">${esc(perkText(c))}</div>
        <div class="ds">${res.dup ? `Такой уже есть → +${fmt(res.coins)} 🪙` : esc(c.desc)}</div>
        <div class="btns">
          ${!res.dup ? `<button class="btn main" data-act="chestSel" data-v="${c.id}">Взять в заброшку</button>` : ""}
          ${again && how !== "gift" ? `<button class="btn ${again === "crystals" ? "cr" : again === "free" ? "ok" : "gold"}" data-act="chestAgain" data-v="${id}">Ещё ${again === "free" ? "бесплатно" : again === "crystals" ? St.chestDef(id).price.crystals + " 💎" : fmt(St.chestDef(id).price.coins) + " 🪙"}</button>` : ""}
          <button class="btn ghost" data-act="chestDone">Готово</button>
        </div>`;
      layer.appendChild(div);
    },
  });
  chestLayer = layer;
}
const rIdx = (r) => RARITIES.indexOf(r);
let chestLayer = null;
function chestEnd() {
  if (chestLayer) { chestLayer.remove(); chestLayer = null; }
  app.menu.endChest();
  chestBusy = false;
  $("ui").hidden = false;
  render(true);
}
ACT.chestDone = () => chestEnd();
ACT.chestSel = (id) => { S().sel = id; St.save(); app.menu.setChar(St.char()); chestEnd(); toast(`${St.char().name} идёт с тобой!`, true); };
ACT.chestAgain = (id) => {
  const how = St.canOpen(id);
  chestEnd();
  if (!how) return;
  if (how === "crystals") ACT.open(id); else chest(id, how);
};

// подарок из ссылки или от бота
export function giftResult(r) {
  if (!r) return;
  toast(r.text, r.good);
  if (r.good) { SFX.coins(); render(true); }
  if (r.chest) setTimeout(() => chest(r.chest, "gift"), 700);
}
export const isChestBusy = () => chestBusy;
