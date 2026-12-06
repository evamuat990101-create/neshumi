// Звук без файлов: всё синтезируется Web Audio. Плюс микрофон (режим «Голос»): громкость считается
// только на телефоне, звук никуда не отправляется.
let ctx = null, master, sfxG, musG, noiseBuf = null;
let muted = { sfx: false, music: false };
const voices = new Set();

export const Audio = {
  unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      sfxG = ctx.createGain(); sfxG.connect(master);
      musG = ctx.createGain(); musG.gain.value = 0.55; musG.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.apply();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => { });
  },
  get ready() { return !!ctx; },
  setMuted(sfx, music) { muted = { sfx, music }; this.apply(); },
  apply() { if (!ctx) return; sfxG.gain.value = muted.sfx ? 0 : 1; musG.gain.value = muted.music ? 0 : 0.55; },
  suspend() { if (ctx && ctx.state === "running") ctx.suspend().catch(() => { }); },
  resume() { if (ctx && ctx.state === "suspended") ctx.resume().catch(() => { }); },
  now() { return ctx ? ctx.currentTime : 0; },
};

// ---------- кирпичики
function out(pan, vol, dest) {
  const g = ctx.createGain(); g.gain.value = vol;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(dest || sfxG); }
  else g.connect(dest || sfxG);
  return g;
}
function noise(dur, { type = "bandpass", f = 1000, q = 1, vol = 0.5, pan = 0, a = 0.005, r = null, f2 = null, dest } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = out(pan, 0, dest);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0005, t + (r || dur));
  s.connect(fl); fl.connect(g);
  s.start(t, Math.random()); s.stop(t + (r || dur) + 0.05);
}
function tone(f, dur, { type = "sine", vol = 0.3, pan = 0, a = 0.005, f2 = null, delay = 0, dest } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = out(pan, 0, dest);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g); o.start(t); o.stop(t + dur + 0.05);
}

// ---------- эффекты
export const SFX = {
  step(kind, vol = 1, pan = 0) {
    if (!ctx) return;
    if (kind === "water") { noise(0.25, { f: 900, q: 0.8, vol: 0.35 * vol, pan, f2: 300 }); tone(300 + Math.random() * 200, 0.12, { type: "sine", vol: 0.08 * vol, pan, f2: 700 }); return; }
    if (kind === "glass") { for (let k = 0; k < 5; k++) tone(2500 + Math.random() * 3000, 0.08, { type: "triangle", vol: 0.12 * vol, pan, delay: k * 0.018 }); noise(0.15, { type: "highpass", f: 3000, vol: 0.3 * vol, pan }); return; }
    const f = kind === "run" ? 220 : kind === "crouch" ? 140 : 180;
    noise(kind === "run" ? 0.12 : 0.09, { type: "lowpass", f: f * 4, q: 0.7, vol: (kind === "run" ? 0.5 : kind === "crouch" ? 0.1 : 0.25) * vol, pan });
  },
  thud(vol = 1, pan = 0) { tone(70, 0.25, { type: "sine", vol: 0.5 * vol, pan, f2: 40 }); noise(0.15, { type: "lowpass", f: 400, vol: 0.3 * vol, pan }); },
  pickup() { tone(880, 0.12, { type: "triangle", vol: 0.25 }); tone(1320, 0.18, { type: "triangle", vol: 0.2, delay: 0.07 }); },
  deposit() { [660, 880, 1100, 1320].forEach((f, k) => tone(f, 0.2, { type: "square", vol: 0.08, delay: k * 0.06 })); noise(0.3, { type: "highpass", f: 5000, vol: 0.12 }); },
  throwIt() { noise(0.25, { f: 600, q: 2, vol: 0.2, f2: 2000 }); },
  land(vol = 1, pan = 0) { tone(300, 0.15, { type: "triangle", vol: 0.25 * vol, pan, f2: 120 }); noise(0.2, { type: "bandpass", f: 1500, q: 1, vol: 0.4 * vol, pan }); },
  door(vol = 1, pan = 0) { tone(160 + Math.random() * 60, 0.9, { type: "sawtooth", vol: 0.05 * vol, pan, f2: 120 + Math.random() * 120 }); noise(0.7, { f: 1800, q: 6, vol: 0.12 * vol, pan, f2: 900 }); },
  click() { tone(1200, 0.05, { type: "square", vol: 0.05 }); },
  tap() { tone(700, 0.06, { type: "triangle", vol: 0.12 }); },
  error() { tone(200, 0.2, { type: "square", vol: 0.08 }); tone(150, 0.25, { type: "square", vol: 0.08, delay: 0.1 }); },
  coins() { for (let k = 0; k < 6; k++) tone(1500 + Math.random() * 1500, 0.12, { type: "triangle", vol: 0.1, delay: k * 0.05 }); },
  levelUp() { [523, 659, 784, 1047].forEach((f, k) => tone(f, 0.3, { type: "triangle", vol: 0.18, delay: k * 0.09 })); },
  liftDing() { tone(1046, 0.6, { type: "sine", vol: 0.25 }); tone(784, 0.8, { type: "sine", vol: 0.25, delay: 0.25 }); },
  liftDoors() { noise(1.2, { type: "lowpass", f: 500, vol: 0.25 }); tone(90, 1.2, { type: "sawtooth", vol: 0.04 }); },
  flashlight() { tone(2000, 0.03, { type: "square", vol: 0.06 }); },
  chestShake(k = 1) { noise(0.12, { type: "lowpass", f: 700, vol: 0.3 * k }); tone(120, 0.1, { type: "square", vol: 0.05 * k }); },
  chestOpen(r) {
    const hi = ["common", "rare", "epic", "legendary", "diamond"].indexOf(r);
    noise(0.6, { type: "highpass", f: 3000, vol: 0.2, f2: 8000 });
    const notes = [523, 659, 784, 988, 1175, 1319, 1568].slice(0, 3 + hi);
    notes.forEach((f, k) => tone(f, 0.5, { type: "triangle", vol: 0.16, delay: 0.1 + k * 0.08 }));
    if (hi >= 3) for (let k = 0; k < 10; k++) tone(2000 + Math.random() * 3000, 0.3, { type: "sine", vol: 0.06, delay: 0.5 + k * 0.05 });
  },
  scream(vol = 1) {   // скример
    if (!ctx) return;
    noise(1.4, { type: "bandpass", f: 1800, q: 0.7, vol: 0.9 * vol, f2: 600, a: 0.01 });
    [220, 233, 311, 466].forEach((f) => tone(f, 1.3, { type: "sawtooth", vol: 0.18 * vol, f2: f * 0.55, a: 0.01 }));
    tone(60, 1.2, { type: "square", vol: 0.35 * vol, f2: 30 });
  },
  botScream(vol = 1, pan = 0) { tone(900, 0.7, { type: "sawtooth", vol: 0.12 * vol, pan, f2: 500 }); noise(0.6, { f: 1500, q: 2, vol: 0.25 * vol, pan, f2: 700 }); },
  chatter(vol = 1, pan = 0, pitch = 1) {   // «бормотание» напарника
    for (let k = 0; k < 4 + (Math.random() * 4 | 0); k++) tone((300 + Math.random() * 500) * pitch, 0.07, { type: "square", vol: 0.04 * vol, pan, delay: k * 0.075 });
  },
  alarm(vol = 1, pan = 0) { for (let k = 0; k < 4; k++) tone(k % 2 ? 660 : 880, 0.24, { type: "square", vol: 0.12 * vol, pan, delay: k * 0.25 }); },
  ping() { tone(1400, 0.5, { type: "sine", vol: 0.16, f2: 700 }); tone(700, 0.6, { type: "sine", vol: 0.1, delay: 0.1 }); },
  huntStart() { tone(440, 1.5, { type: "sawtooth", vol: 0.08, f2: 880 }); tone(220, 1.8, { type: "square", vol: 0.06, f2: 110 }); },
  stun(pan = 0) { noise(0.5, { f: 3000, q: 4, vol: 0.3, pan, f2: 800 }); tone(1200, 0.4, { type: "sawtooth", vol: 0.06, pan, f2: 300 }); },
  teleport(vol = 1, pan = 0) { noise(0.9, { type: "bandpass", f: 400, q: 3, vol: 0.25 * vol, pan, f2: 3000 }); },
};

// ---------- постоянные голоса: монстр, сердце, фон
export class MonsterVoice {
  constructor(type) {
    this.type = type; this.vol = 0; this.on = !!ctx;
    if (!ctx) return;
    this.g = ctx.createGain(); this.g.gain.value = 0;
    this.p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (this.p) { this.g.connect(this.p); this.p.connect(sfxG); } else this.g.connect(sfxG);
    const base = { stalker: 55, listener: 70, hound: 80, statue: 40, crawler: 110, shade: 45 }[type] || 60;
    this.o = ctx.createOscillator(); this.o.type = "sawtooth"; this.o.frequency.value = base;
    const of = ctx.createBiquadFilter(); of.type = "lowpass"; of.frequency.value = 300;
    const og = ctx.createGain(); og.gain.value = type === "shade" ? 0.05 : 0.25;
    this.o.connect(of); of.connect(og); og.connect(this.g);
    this.n = ctx.createBufferSource(); this.n.buffer = noiseBuf; this.n.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = "bandpass"; nf.frequency.value = type === "shade" ? 2500 : type === "crawler" ? 3500 : 600; nf.Q.value = type === "shade" ? 3 : 1.2;
    this.ng = ctx.createGain(); this.ng.gain.value = 0.4;
    this.n.connect(nf); nf.connect(this.ng); this.ng.connect(this.g);
    // дыхание / шорох
    this.lfo = ctx.createOscillator(); this.lfo.frequency.value = type === "crawler" ? 14 : type === "hound" ? 3 : type === "shade" ? 0.7 : 0.35;
    const lg = ctx.createGain(); lg.gain.value = 0.35; this.lfo.connect(lg); lg.connect(this.ng.gain);
    this.o.start(); this.n.start(0, Math.random()); this.lfo.start();
    voices.add(this);
  }
  set(vol, pan, excited) {
    if (!this.on) return;
    const t = ctx.currentTime;
    this.g.gain.setTargetAtTime(vol, t, 0.12);
    if (this.p) this.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, 0.1);
    this.o.frequency.setTargetAtTime((excited ? 1.6 : 1) * ({ stalker: 55, listener: 70, hound: 80, statue: 40, crawler: 110, shade: 45 }[this.type] || 60), t, 0.3);
  }
  stop() { if (!this.on) return; this.on = false; try { this.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => { try { this.o.stop(); this.n.stop(); this.lfo.stop(); this.g.disconnect(); } catch (e) { } }, 300); } catch (e) { } voices.delete(this); }
}

let heart = null;
export const Heart = {
  // rate 0 — тишина; 1 — монстр рядом
  set(k) {
    if (!ctx) return;
    if (!heart) heart = { t: 0, k: 0 };
    heart.k = k;
  },
  tick(dt) {
    if (!ctx || !heart || heart.k < 0.05) return;
    heart.t -= dt;
    if (heart.t <= 0) {
      const k = heart.k;
      heart.t = 1.1 - k * 0.65;
      tone(55, 0.14, { type: "sine", vol: 0.35 * k, f2: 40 });
      tone(50, 0.12, { type: "sine", vol: 0.25 * k, f2: 38, delay: 0.16 });
    }
  },
};

let amb = null;
export const Ambience = {
  start(mood, menu) {
    this.stop();
    if (!ctx) return;
    const nodes = [];
    const g = ctx.createGain(); g.gain.value = 0; g.connect(musG);
    g.gain.setTargetAtTime(menu ? 0.5 : 0.7, ctx.currentTime, 1.5);
    const osc = (f, type, v, det = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; const gg = ctx.createGain(); gg.gain.value = v; o.connect(gg); gg.connect(g); o.start(); nodes.push(o); return o; };
    const nz = (type, f, q, v) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gg = ctx.createGain(); gg.gain.value = v; s.connect(fl); fl.connect(gg); gg.connect(g); s.start(); nodes.push(s); return gg; };
    const base = { calm: 65, tense: 55, industrial: 50, eerie: 60, water: 58 }[mood] || 55;
    osc(base, "sine", 0.18); osc(base * 1.5, "sine", 0.06, 8);
    if (mood === "tense") osc(base * 1.06, "sine", 0.08);
    if (mood === "eerie") { osc(120, "sawtooth", 0.012); osc(240, "square", 0.004); }   // гул ламп
    if (mood === "industrial") { osc(50, "square", 0.02); nz("lowpass", 200, 1, 0.12); }
    if (mood === "water") nz("lowpass", 300, 1, 0.15);
    nz("bandpass", 400, 0.5, 0.05);
    amb = { g, nodes, mood, menu, t: 2 + Math.random() * 3 };
  },
  // редкие звуки: капли, скрипы, музыкальная шкатулка в меню
  tick(dt) {
    if (!amb || !ctx) return;
    amb.t -= dt;
    if (amb.t > 0) return;
    amb.t = amb.menu ? 0.45 + Math.random() * 0.6 : 3 + Math.random() * 6;
    if (amb.menu) {
      const sc = [523, 587, 659, 784, 880, 1046, 1175];
      tone(sc[Math.random() * sc.length | 0] * (Math.random() < 0.2 ? 0.5 : 1), 1.2, { type: "triangle", vol: 0.05, dest: musG });
      return;
    }
    const r = Math.random(), pan = Math.random() * 2 - 1;
    if (amb.mood === "water" || r < 0.3) tone(1200 + Math.random() * 1200, 0.15, { type: "sine", vol: 0.05, pan, f2: 600, dest: musG });
    else if (r < 0.6) noise(1.2, { f: 700 + Math.random() * 900, q: 8, vol: 0.05, pan, f2: 400 + Math.random() * 400, dest: musG });
    else tone(40 + Math.random() * 30, 1.5, { type: "sine", vol: 0.12, pan, dest: musG });
  },
  stop() {
    if (!amb || !ctx) { amb = null; return; }
    const a = amb; amb = null;
    a.g.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    setTimeout(() => { a.nodes.forEach((n) => { try { n.stop(); } catch (e) { } }); try { a.g.disconnect(); } catch (e) { } }, 1500);
  },
  stopAllVoices() { for (const v of [...voices]) v.stop(); },
};

// ---------- микрофон: громкость голоса (0..1). Звук не записывается и никуда не уходит.
let mic = null;
export const Mic = {
  async start() {
    Audio.unlock();
    if (mic) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !ctx) return false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser(); an.fftSize = 512;
      src.connect(an);
      mic = { stream, an, buf: new Float32Array(an.fftSize), lvl: 0 };
      return true;
    } catch (e) { console.warn("mic", e); return false; }
  },
  level() {
    if (!mic) return 0;
    mic.an.getFloatTimeDomainData(mic.buf);
    let s = 0; for (let i = 0; i < mic.buf.length; i++) s += mic.buf[i] * mic.buf[i];
    const rms = Math.sqrt(s / mic.buf.length);
    const v = Math.max(0, Math.min(1, (rms - 0.015) * 9));
    mic.lvl = Math.max(v, mic.lvl * 0.85);
    return mic.lvl;
  },
  get on() { return !!mic; },
  stop() { if (!mic) return; mic.stream.getTracks().forEach((t) => t.stop()); mic = null; },
};
