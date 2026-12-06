// Всё про Телеграм: запуск, вибрация, ссылки, «поделиться», сторис, полный экран, кнопка «Назад».
// Если игра открыта не в Телеграме (браузер, проверка), функции просто ничего не делают.
import { BOT_USERNAME, BOT_API, APP_NAME } from "./config.js";

export let TG = null;
export const TEST = /[?&]test\b/.test(location.search);
const ver = (v) => !!(TG && TG.isVersionAtLeast && TG.isVersionAtLeast(v));
export const hasVer = ver;

export function initTG() {
  const w = window.Telegram && window.Telegram.WebApp;
  if (TG || !w || !w.initData && w.platform === "unknown") return false;
  TG = w;
  try { TG.ready(); TG.expand(); } catch (e) { }
  try { TG.setHeaderColor("#0b0a10"); TG.setBackgroundColor("#0b0a10"); if (ver("7.10")) TG.setBottomBarColor("#0b0a10"); } catch (e) { }
  try { if (ver("7.7")) TG.disableVerticalSwipes(); } catch (e) { }   // свайп вниз не закрывает игру
  try { if (ver("6.2")) TG.enableClosingConfirmation(); } catch (e) { }
  return true;
}
export const myId = () => (TG && TG.initDataUnsafe && TG.initDataUnsafe.user ? TG.initDataUnsafe.user.id : 0);
export const myName = () => (TG && TG.initDataUnsafe && TG.initDataUnsafe.user ? TG.initDataUnsafe.user.first_name || "" : "");
export const startParam = () => (TG && TG.initDataUnsafe && TG.initDataUnsafe.start_param) || new URLSearchParams(location.search).get("startapp") || "";
export const inTelegram = () => !!(TG && TG.initData);

let vib = true;
export function setVibration(on) { vib = on; }
export function haptic(kind) {
  if (!vib || !TG || !TG.HapticFeedback || !ver("6.1")) { if (vib && navigator.vibrate && !TG) try { navigator.vibrate(kind === "heavy" ? [80, 40, 120] : kind === "error" ? 60 : 15); } catch (e) { } return; }
  const h = TG.HapticFeedback;
  try {
    if (kind === "success" || kind === "warning" || kind === "error") h.notificationOccurred(kind);
    else if (kind === "heavy") { h.impactOccurred("heavy"); setTimeout(() => h.impactOccurred("heavy"), 120); setTimeout(() => h.notificationOccurred("error"), 260); }
    else h.impactOccurred(kind === "medium" ? "medium" : "light");
  } catch (e) { }
}
export const appLink = (param) => BOT_USERNAME ? `https://t.me/${BOT_USERNAME}/${APP_NAME}${param ? "?startapp=" + param : ""}` : location.origin + location.pathname;
// приглашение идёт через чат с ботом: так бот узнаёт, кто кого позвал, и пришлёт награду
export const refLink = () => BOT_USERNAME && myId() ? `https://t.me/${BOT_USERNAME}?start=ref_${myId().toString(36)}` : appLink();
export function openLink(url) {
  if (TG && /^https:\/\/t\.me\//.test(url)) { try { TG.openTelegramLink(url); return; } catch (e) { } }
  if (TG) { try { TG.openLink(url); return; } catch (e) { } }
  window.open(url, "_blank");
}
export function share(text, url) {
  const u = "https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(text);
  if (TG) { try { TG.openTelegramLink(u); return true; } catch (e) { } }
  if (navigator.share) { navigator.share({ text, url }).catch(() => { }); return true; }
  return false;
}
export const canStory = () => ver("7.8") && !!TG.shareToStory;
export function story(mediaUrl, text) {
  if (!canStory()) return false;
  try {
    const opt = { text: text.slice(0, 200) };
    if (BOT_USERNAME) opt.widget_link = { url: appLink("story"), name: "Играть" };
    TG.shareToStory(mediaUrl, opt);
    return true;
  } catch (e) { console.warn("story", e); return false; }
}
export function fullscreen(on) {
  if (!ver("8.0")) return;
  try { if (on && !TG.isFullscreen) TG.requestFullscreen(); else if (!on && TG.isFullscreen) TG.exitFullscreen(); } catch (e) { }
}
export const canHome = () => ver("8.0") && !!TG.addToHomeScreen;
export function addHome() { try { TG.addToHomeScreen(); } catch (e) { } }
let backCb = null;
export function backButton(cb) {
  if (!TG || !ver("6.1")) return;
  try {
    if (backCb) TG.BackButton.offClick(backCb);
    backCb = cb;
    if (cb) { TG.BackButton.onClick(cb); TG.BackButton.show(); } else TG.BackButton.hide();
  } catch (e) { }
}
// бот может прислать награду за друга, только если игрок разрешил ему писать
export function askWrite() {
  try { const u = TG && TG.initDataUnsafe && TG.initDataUnsafe.user; if (u && !u.allows_write_to_pm && ver("6.9")) TG.requestWriteAccess(); } catch (e) { }
}
// запрос к боту (Cloudflare). Нет связи — ошибка; игра без бота работает дальше
export async function api(path, obj, timeout = 12000) {
  if (!BOT_API || !TG || !TG.initData) throw new Error("offline");
  const ctl = window.AbortController ? new AbortController() : null;
  const tm = setTimeout(() => { if (ctl) ctl.abort(); }, timeout);
  try {
    const r = await fetch(BOT_API + path, { method: "POST", body: JSON.stringify(Object.assign({ d: TG.initData }, obj || {})), signal: ctl ? ctl.signal : undefined });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.status === 204 ? {} : await r.json();
  } finally { clearTimeout(tm); }
}
export function beacon(path, obj) {
  if (!BOT_API || !TG || !TG.initData) return;
  const b = JSON.stringify(Object.assign({ d: TG.initData }, obj || {}));
  try { if (navigator.sendBeacon && navigator.sendBeacon(BOT_API + path, b)) return; } catch (e) { }
  try { fetch(BOT_API + path, { method: "POST", body: b, keepalive: true, mode: "no-cors" }).catch(() => { }); } catch (e) { }
}
export function copyText(t, done) {
  const old = () => {
    const ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(true); } catch (e) { done(false); }
    ta.remove();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => done(true), old); else old();
}
