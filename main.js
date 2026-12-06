// Запуск игры: Телеграм, сохранения, графика, меню ↔ вылазка, подарки, пауза при сворачивании.
import * as THREE from "./three.module.min.js";
import { initTG, TG, TEST, haptic, setVibration, startParam, fullscreen, hasVer, beacon, askWrite, canHome, inTelegram } from "./tg.js";
import * as St from "./store.js";
import { MAPS, DIFFS, CHARS, TEXTS } from "./data.js";
import { Run } from "./game.js";
import { Menu } from "./menu.js";
import { Audio, Ambience, Mic } from "./audio.js";
import * as UI from "./ui.js";
import { VERSION } from "./config.js";

const $ = (id) => document.getElementById(id);
const bootBar = (k) => { const b = $("bootBar"); if (b) b.style.width = Math.round(k * 100) + "%"; };
const app = { run: null, menu: null, renderer: null };
if (TEST) { window.__app = app; window.__St = St; }   // для проверки в браузере (?test)
let autoPR = 1.5, frames = 0, frameT = 0, menuMusic = false;

// Телеграм-скрипт грузится отдельно (async): ждём его не дольше 2,5 с
function waitTG() {
  if (window.Telegram && window.Telegram.WebApp) return Promise.resolve();
  return new Promise((ok) => { window.__tgLoaded = ok; setTimeout(ok, 2500); });
}

function pixelRatio(inRun) {
  const dpr = window.devicePixelRatio || 1, q = St.S.settings.quality;
  if (q === "low") return Math.min(dpr, 0.75);
  if (q === "med") return Math.min(dpr, 1.25);
  if (q === "high") return Math.min(dpr, 2);
  return Math.min(dpr, inRun ? autoPR : 1.5);
}
function applyPR() { app.renderer.setPixelRatio(pixelRatio(!!app.run)); app.renderer.setSize(innerWidth, innerHeight, false); }
// «Авто»: если кадры долгие — снижаем чёткость, если быстрые — чуть поднимаем
function adapt(dt) {
  if (St.S.settings.quality !== "auto") return;
  frames++; frameT += dt;
  if (frameT < 2.5) return;
  const avg = frameT / frames; frames = 0; frameT = 0;
  const old = autoPR;
  if (avg > 1 / 40 && autoPR > 0.6) autoPR = Math.max(0.6, autoPR - 0.2);
  else if (avg < 1 / 57 && autoPR < Math.min(1.5, window.devicePixelRatio || 1)) autoPR = Math.min(1.5, autoPR + 0.1);
  if (old !== autoPR) applyPR();
}

app.applySettings = () => {
  const s = St.S.settings;
  setVibration(s.vib);
  Audio.setMuted(!s.sfx, !s.music);
  applyPR();
};

// боты-напарники: чаще обычные и редкие, без повторов и без героя игрока
function pickBots(n, exclude) {
  const w = { common: 6, rare: 3, epic: 1.5, legendary: 0.6, diamond: 0.3 };
  const pool = CHARS.filter((c) => c.id !== exclude), out = [];
  while (out.length < n && pool.length) {
    const sum = pool.reduce((s, c) => s + (w[c.rarity] || 1), 0);
    let r = Math.random() * sum, k = 0;
    for (; k < pool.length - 1; k++) { r -= w[pool[k].rarity] || 1; if (r <= 0) break; }
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}

app.startRun = (cfg) => {
  if (app.run) return;
  const map = MAPS.find((m) => m.id === cfg.map) || MAPS[0];
  let diff = DIFFS.find((d) => d.id === cfg.diff) || DIFFS[1];
  if (!St.mapUnlocked(map)) { UI.toast("Эта карта ещё закрыта"); return; }
  if (!St.diffUnlocked(map, diff)) diff = DIFFS[1];
  Audio.unlock();
  UI.closeModal();
  const bots = Math.max(0, Math.min(5, cfg.bots | 0));
  const ch = St.char();
  St.S.last = { map: map.id, diff: diff.id, bots };
  St.save();
  Ambience.stop(); menuMusic = false;
  UI.showMenu(false);
  let run;
  try {
    run = new Run({
      renderer: app.renderer, map, diff, bots, char: ch, botChars: pickBots(bots, ch.id),
      mic: !!cfg.mic && Mic.on, settings: { sens: St.S.settings.sens, invert: St.S.settings.invert }, upg: St.upgPerks(),
      seed: (Math.random() * 2147483647) | 0, tutorial: St.S.tut.first, haptic,
      onEnd: (res) => endRun(run, res), onPause: () => app.pause(),
    });
  } catch (e) {
    console.error(e);
    UI.showMenu(true);
    UI.toast("Не получилось загрузить карту 😔 Попробуй ещё раз");
    return;
  }
  app.run = run;
  frames = 0; frameT = 0;
  applyPR();
  UI.updateBack();
  beacon("/ev", { e: "run", m: map.id, d: diff.id, b: bots });
};
function endRun(run, res) {
  if (app.run !== run) return;
  const info = St.recordRun(res);
  app.run = null;
  run.dispose();
  applyPR();
  UI.showMenu(true);
  if (res.escaped) app.menu.poke();
  Ambience.start("calm", true); menuMusic = true;
  UI.results(res, info);
  beacon("/ev", { e: res.escaped ? "esc" : "die", m: res.map, d: res.diff, c: res.coins, s: res.stars });
}
// после окна итогов: просьбы, которые не стоит показывать сразу
app.afterResults = () => {
  setTimeout(() => {
    if (app.run || UI.modalOpen() || UI.isChestBusy()) return;
    const runs = St.S.stats.runs;
    if (runs === 1) askWrite();   // чтобы бот мог прислать награду за друга
    if (runs >= 3 && !St.S.homeAsked && canHome()) {
      St.S.homeAsked = true; St.save();
      UI.modal(`<h2>📲 Иконка на экране</h2><p>Добавь игру на главный экран телефона — открывать заброшку будет в одно касание.</p>
        <div class="btns"><button class="btn ghost" data-act="close">Не сейчас</button><button class="btn main" data-act="home">Добавить</button></div>`, { center: true });
    } else if (!St.dailyInfo().claimed) UI.daily();
  }, 350);
};
app.pause = () => {
  const r = app.run;
  if (!r || r.ended || r.paused || r.jump) return;
  r.paused = true;
  UI.pauseSheet();
};

// ---------------------------------------------------------------- запуск
async function boot() {
  bootBar(0.15);
  $("bootTip").textContent = TEXTS.tips[Math.floor(Math.random() * TEXTS.tips.length)];
  await waitTG();
  initTG();
  bootBar(0.35);
  St.load();
  // графика
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $("c"), antialias: St.S.settings.quality !== "low", powerPreference: "high-performance" });
    if (!renderer.getContext()) throw new Error("no gl");
  } catch (e) {
    window.__fail("Этот телефон не смог включить 3D-графику 😔<br>Обнови Телеграм или открой игру на другом устройстве.");
    return;
  }
  renderer.setClearColor("#0b0a10");
  app.renderer = renderer;
  bootBar(0.55);
  app.menu = new Menu(renderer);
  app.menu.setChar(St.char());
  app.portrait = (ch) => app.menu.portrait(ch);
  app.chestIcon = (k) => app.menu.chestIcon(k);
  UI.init(app);
  app.applySettings();
  bootBar(0.8);
  // кадр
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000; last = now;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.1) dt = 0.1;
    const r = app.run;
    try {
      if (r) { r.update(Math.min(dt, 0.05)); if (app.run === r) { r.render(renderer); adapt(dt); } else app.menu.render(); }
      else { app.menu.update(dt); app.menu.render(); }
    } catch (e) { console.error(e); if (r && app.run === r && !r.ended) { r.finish(false); } }
    Ambience.tick(dt);
  };
  requestAnimationFrame(frame);
  const onResize = () => { applyPR(); app.menu.resize(); if (app.run) app.run.resize(); };
  addEventListener("resize", onResize);
  if (TG) { try { TG.onEvent("viewportChanged", onResize); TG.onEvent("fullscreenChanged", onResize); TG.onEvent("safeAreaChanged", onResize); TG.onEvent("contentSafeAreaChanged", onResize); } catch (e) { } }
  // звук включается только после касания (так требуют браузеры)
  const unlock = () => {
    Audio.unlock();
    if (!app.run && !menuMusic && Audio.ready) { Ambience.start("calm", true); menuMusic = true; }
  };
  addEventListener("pointerdown", unlock, true);
  addEventListener("keydown", unlock, true);
  // нажатие по сцене в меню: погладить героя / открыть сундук
  $("c").addEventListener("click", () => { if (!app.run && !UI.isChestBusy()) app.menu.poke(); });
  // свернули — пауза и сохранение
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { app.pause(); Audio.suspend(); St.save(); St.flushAll(); }
    else { Audio.resume(); St.retryCloud(); }
  });
  addEventListener("pagehide", () => { St.save(); St.flushAll(); });
  if (TG) { try { TG.onEvent("deactivated", () => { app.pause(); St.flushAll(); }); } catch (e) { } }
  // полный экран на телефоне
  if (TG && St.S.settings.full && hasVer("8.0") && /android|ios/.test(TG.platform || "")) fullscreen(true);
  St.onChange((msg) => { app.menu.setChar(St.char()); if (!app.run && !UI.isChestBusy()) UI.render(true); if (msg) UI.toast(msg, true); });
  // показать меню
  bootBar(1);
  UI.render();
  $("ui").hidden = false;
  window.__started = true;
  setTimeout(() => { const b = $("boot"); b.classList.add("out"); setTimeout(() => b.remove(), 600); }, 150);
  // статистика заходов: откуда пришли (ссылка из канала, сторис, друг)
  beacon("/hit", { sp: startParam(), v: VERSION, nw: St.isNewPlayer ? 1 : 0, pl: TG ? TG.platform : "web", s: St.totalStars(), b: St.S.stats.best, l: St.S.level });
  // подарки из ссылки (?gift=...) — после загрузки облачного сохранения, чтобы не потерялись
  const qs = new URLSearchParams(location.search);
  const gifts = (qs.get("gift") || "").split(/[~,\s]+/).filter(Boolean);
  if (gifts.length) {
    UI.toast("Открываю подарок… 🎁");
    try { qs.delete("gift"); history.replaceState(null, "", location.pathname + (qs.toString() ? "?" + qs : "") + location.hash); } catch (e) { }
  }
  if (St.isNewPlayer && St.S.tut.first && !gifts.length) setTimeout(() => { if (!app.run && !UI.modalOpen()) UI.welcome(); }, 500);
  await St.syncStart();
  for (const g of gifts) { try { UI.giftResult(await St.applyGift(g)); } catch (e) { console.warn("gift", e); } }
  if (St.isNewPlayer && St.S.tut.first && gifts.length) setTimeout(() => { if (!app.run && !UI.modalOpen() && !UI.isChestBusy()) UI.welcome(); }, 1500);
  else if (!St.isNewPlayer && !St.dailyInfo().claimed) setTimeout(() => { if (!app.run && !UI.modalOpen() && !UI.isChestBusy()) UI.daily(); }, gifts.length ? 2500 : 600);
}

boot().catch((e) => { console.error(e); window.__fail("Ошибка запуска: " + (e && e.message || e) + "<br>Закрой игру и открой снова."); });
