// Cá Sấu Tức Giận – âm thanh tự tổng hợp bằng Web Audio (không dùng tệp), theo nút tắt tiếng / âm lượng của cổng game.
const Hub = window.Hub;
let ac = null, out = null, amb = null, noiseBuf = null, unl = false;
function vol() { const s = Hub.settings || {}; return Hub.sound.muted ? 0 : (s.sfx == null ? 0.8 : s.sfx); }
function ctx() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try {
    ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6; comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = vol(); out.connect(comp);
    amb = ac.createGain(); amb.gain.value = 0.5; amb.connect(out);
    const n = ac.sampleRate; noiseBuf = ac.createBuffer(1, n, n); const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ac = null; }
  return ac;
}
function unlock() {
  const a = ctx(); if (!a) return;
  if (a.state !== 'running' && !document.hidden) { try { a.resume(); } catch (e) { /* */ } }
  if (!unl) { try { const s = a.createBufferSource(); s.buffer = a.createBuffer(1, 1, 22050); s.connect(a.destination); s.start(0); unl = true; } catch (e) { /* */ } }
}
['pointerdown', 'touchend', 'keydown', 'click'].forEach((e) => window.addEventListener(e, unlock, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });
let lastVol = 0;
function ok() {
  if (!ac || document.hidden || ac.state !== 'running') return false;
  const now = performance.now(); if (now - lastVol > 400) { lastVol = now; out.gain.value = vol(); }
  return out.gain.value > 0;
}
function env(g, t0, a, peak, d) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); }
function osc(type, f0, f1, dur, peak, delay, dest, a) {
  const t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  env(g, t0, a || 0.005, peak, dur); o.connect(g); g.connect(dest || out); o.start(t0); o.stop(t0 + dur + 0.05);
  return o;
}
function nz(dur, peak, ftype, f0, f1, delay, q, dest) {
  const t0 = ac.currentTime + (delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = ftype || 'lowpass'; f.Q.value = q || 0.8;
  f.frequency.setValueAtTime(f0, t0); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  env(g, t0, 0.004, peak, dur); s.connect(f); f.connect(g); g.connect(dest || out);
  s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.05);
}
const SFX = {
  open() { osc('sawtooth', 70, 120, 0.3, 0.09); nz(0.35, 0.05, 'bandpass', 500, 1500, 0, 1.5); },
  hiss() { nz(0.4, 0.05, 'highpass', 3000, 5000); },
  growl(d) { // gầm gừ trầm có rung
    const t0 = ac.currentTime, o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = 62; o.frequency.linearRampToValueAtTime(78, t0 + d);
    lfo.frequency.value = 23; lg.gain.value = 0.06; lfo.connect(lg); lg.connect(g.gain);
    f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = 4;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.06); g.gain.setValueAtTime(0.12, t0 + d * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.05);
    o.connect(f); f.connect(g); g.connect(out); o.start(t0); lfo.start(t0); o.stop(t0 + d + 0.1); lfo.stop(t0 + d + 0.1);
  },
  snap(big) { nz(0.09, 0.55, 'highpass', 1800, 600, 0, 0.7); osc('square', 1400, 140, 0.06, 0.18); osc('sine', 120, 45, 0.18, big ? 0.6 : 0.4); },
  flinch() { osc('square', 600, 300, 0.05, 0.06); nz(0.12, 0.12, 'bandpass', 400, 200, 0, 2); osc('sine', 140, 90, 0.15, 0.15, 0.02); },
  place() { nz(0.12, 0.2, 'bandpass', 700, 300, 0, 3); osc('sine', 300, 180, 0.08, 0.1); },
  chomp() { for (let i = 0; i < 3; i++) nz(0.06, 0.28, 'bandpass', 1400 - i * 200, 700, i * 0.12, 2); osc('sine', 240, 300, 0.25, 0.08, 0.1); },
  gulp() { osc('sine', 420, 110, 0.22, 0.22); osc('sine', 900, 1400, 0.06, 0.06, 0.22); },
  coin(n) { osc('square', 988, 0, 0.06, 0.07); osc('square', 1319 + (n || 0) * 40, 0, 0.14, 0.07, 0.06); },
  yum() { [523, 659, 784].forEach((f, i) => osc('triangle', f, 0, 0.12, 0.09, i * 0.05)); },
  close() { [784, 988, 1319, 1568].forEach((f, i) => osc('square', f, 0, 0.1, 0.07, i * 0.045)); },
  bite() {
    SFX.snap(true); nz(0.4, 0.4, 'lowpass', 900, 120, 0.03);
    const o = osc('sawtooth', 820, 330, 0.7, 0.12, 0.08, null, 0.02);
    try { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 14; lg.gain.value = 50; l.connect(lg); lg.connect(o.frequency); l.start(); l.stop(ac.currentTime + 0.9); } catch (e) { /* */ }
    osc('sine', 80, 40, 0.5, 0.5, 0.05);
  },
  armor() { osc('square', 300, 1200, 0.08, 0.12); nz(0.25, 0.3, 'highpass', 2500, 900, 0.02); osc('triangle', 1760, 880, 0.3, 0.1, 0.05); },
  spit() { nz(0.2, 0.3, 'bandpass', 2400, 500, 0, 1.2); osc('sawtooth', 200, 90, 0.25, 0.1); },
  fire() { nz(1.0, 0.35, 'lowpass', 300, 2600, 0, 1); nz(1.0, 0.18, 'highpass', 1500, 600, 0.1); },
  boom() { nz(0.8, 0.7, 'lowpass', 1800, 80, 0, 0.7); osc('sine', 110, 30, 0.7, 0.7); },
  cough() { for (let i = 0; i < 3; i++) nz(0.1, 0.18, 'bandpass', 500, 300, i * 0.16, 2); },
  toss() { nz(0.22, 0.18, 'bandpass', 800, 2400, 0, 2); osc('sine', 300, 90, 0.18, 0.12, 0.2); },
  fuse() { nz(0.06, 0.04, 'highpass', 5000, 0); },
  pop() { osc('sine', 500, 900, 0.07, 0.12); },
  strike() { osc('square', 220, 110, 0.25, 0.12); osc('square', 165, 82, 0.3, 0.1, 0.12); },
  tick(hi) { osc('square', hi ? 1500 : 1100, 0, 0.03, 0.06); },
  splash() { nz(0.5, 0.25, 'bandpass', 1200, 300, 0, 0.8); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => osc('triangle', f, 0, 0.22, 0.12, i * 0.09)); },
  lose() { [392, 349, 311, 262].forEach((f, i) => osc('triangle', f, 0, 0.3, 0.12, i * 0.16)); },
  click() { osc('triangle', 700, 0, 0.04, 0.07); },
  buy() { [660, 880, 1320].forEach((f, i) => osc('square', f, 0, 0.08, 0.07, i * 0.06)); }
};
export function sfx(name, arg) { if (!ok()) return; try { SFX[name](arg); } catch (e) { /* */ } }

// Nền đầm lầy: ếch kêu, côn trùng rả rích, giọt nước – nhẹ, ngẫu nhiên.
let ambT = 0, ambOn = false, night = false;
export function ambient(on, isNight) { ambOn = on; night = !!isNight; }
export function ambientTick(dt) {
  if (!ambOn || !ok()) return;
  ambT -= dt; if (ambT > 0) return;
  ambT = 0.6 + Math.random() * 1.8;
  const r = Math.random();
  if (r < 0.35) { const f = 140 + Math.random() * 90; for (let i = 0; i < 2; i++) osc('square', f, f * 0.8, 0.07, 0.025, i * 0.11, amb); }
  else if (r < 0.65) { const f = (night ? 4200 : 5200) + Math.random() * 800; for (let i = 0; i < 4; i++) osc('sine', f, 0, 0.03, 0.012, i * 0.06, amb); }
  else if (r < 0.85) osc('sine', 1200 + Math.random() * 600, 300, 0.12, 0.03, 0, amb);
  else nz(0.6, 0.02, 'bandpass', 600, 400, 0, 0.6, amb);
}
