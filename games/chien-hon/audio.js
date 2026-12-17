// Chiến Hồn – âm thanh tự tổng hợp (Web Audio), tôn trọng nút tắt tiếng và âm lượng của cổng game.
let ac = null, out = null, noiseBuf = null, musicG = null, recent = 0, recentT = 0;
const S = () => (window.Core && Core.settings ? Core.settings() : { sfx: 0.8, music: 0.5 });
function ctx() {
  if (ac) return ac; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try { ac = new AC(); out = ac.createGain(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; out.connect(comp); comp.connect(ac.destination); musicG = ac.createGain(); musicG.connect(comp);
    const n = ac.sampleRate; noiseBuf = ac.createBuffer(1, n, n); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; }
  return ac;
}
['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.addEventListener(e, () => { const a = ctx(); if (a && a.state === 'suspended') a.resume(); }, { capture: true, passive: true }));
function ok() { if (!ac || document.hidden) return false; if (window.Hub && Hub.sound && Hub.sound.muted) return false; const now = ac.currentTime; if (now - recentT > 0.06) { recentT = now; recent = 0; } if (++recent > 7) return false; out.gain.value = (S().sfx ?? 0.8) * 0.9; return true; }
function tone(f, d, type, v, f2, delay) { const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02); }
function noise(d, v, type, f, f2, q, delay) { const t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f || 1200, t); if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + d); fl.Q.value = q || 0.8;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02); }
const R = (a, b) => a + Math.random() * (b - a);
const SFX = {
  hit: () => { noise(0.09, 0.5, 'lowpass', 1800, 300); tone(R(120, 150), 0.1, 'sine', 0.5, 60); },
  hitBig: () => { noise(0.22, 0.7, 'lowpass', 2400, 200); tone(90, 0.25, 'sine', 0.8, 40); tone(R(300, 340), 0.06, 'square', 0.12, 120); },
  cut: () => { noise(0.08, 0.45, 'highpass', 2500, 5000); tone(R(130, 160), 0.08, 'sine', 0.45, 60); noise(0.05, 0.25, 'bandpass', 4000, 2000, 3); },
  block: () => { tone(R(1300, 1500), 0.12, 'triangle', 0.18, 900); noise(0.05, 0.3, 'highpass', 3000); },
  parry: () => { tone(1760, 0.3, 'triangle', 0.25); tone(2640, 0.25, 'sine', 0.15, null, 0.02); noise(0.06, 0.3, 'highpass', 5000); },
  break: () => { noise(0.3, 0.6, 'lowpass', 3000, 200); tone(220, 0.3, 'sawtooth', 0.2, 80); },
  swing: () => noise(0.13, 0.28, 'bandpass', R(900, 1200), 3200, 1.6),
  whiff: () => noise(0.1, 0.22, 'bandpass', 700, 2000, 1.4),
  whoosh: () => noise(0.25, 0.35, 'bandpass', 400, 2400, 1.2),
  slash: () => { noise(0.1, 0.35, 'bandpass', 2000, 6000, 2); tone(R(700, 900), 0.06, 'sawtooth', 0.06, 300); },
  slam: () => { noise(0.35, 0.8, 'lowpass', 700, 80); tone(70, 0.35, 'sine', 0.9, 35); },
  shot: () => { noise(0.07, 0.6, 'lowpass', 5000, 600); tone(R(180, 220), 0.06, 'square', 0.2, 60); },
  shotgun: () => { noise(0.2, 0.8, 'lowpass', 4000, 300); tone(110, 0.15, 'square', 0.3, 50); },
  rail: () => { tone(2400, 0.3, 'sawtooth', 0.18, 200); noise(0.1, 0.5, 'highpass', 2000); },
  plasma: () => { tone(900, 0.18, 'sawtooth', 0.14, 220); tone(450, 0.18, 'square', 0.08, 110); },
  zap: () => { for (let i = 0; i < 4; i++) tone(R(600, 1800), 0.04, 'square', 0.12, R(200, 600), i * 0.03); noise(0.12, 0.3, 'highpass', 3000); },
  frost: () => { for (let i = 0; i < 3; i++) tone(R(2000, 3200), 0.1, 'sine', 0.08, null, i * 0.03); },
  flame: () => noise(0.12, 0.25, 'lowpass', 900, 500),
  fire: () => { noise(0.3, 0.45, 'lowpass', 1400, 300); tone(160, 0.2, 'sawtooth', 0.08, 80); },
  rocket: () => { noise(0.4, 0.4, 'bandpass', 600, 2000, 0.8); tone(140, 0.3, 'sawtooth', 0.1, 60); },
  boom: () => { noise(0.6, 0.9, 'lowpass', 1200, 60); tone(80, 0.5, 'sine', 0.9, 30); },
  bigboom: () => { noise(1.1, 1, 'lowpass', 1400, 40); tone(60, 0.9, 'sine', 1, 25); tone(120, 0.4, 'sawtooth', 0.2, 40); },
  bow: () => { tone(300, 0.08, 'triangle', 0.2, 120); noise(0.1, 0.2, 'bandpass', 2000, 4000, 2); },
  throw: () => noise(0.09, 0.25, 'bandpass', 1500, 4000, 2),
  click: () => tone(1200, 0.03, 'square', 0.1),
  reload: () => { tone(800, 0.03, 'square', 0.12); tone(500, 0.04, 'square', 0.12, null, 0.08); },
  cast: () => { tone(440, 0.25, 'sine', 0.14, 880); tone(660, 0.25, 'triangle', 0.08, 1320, 0.05); },
  beam: () => { tone(110, 0.9, 'sawtooth', 0.22, 140); tone(220, 0.9, 'square', 0.08, 300); noise(0.9, 0.35, 'bandpass', 800, 1800, 1); },
  shot2: () => { tone(R(500, 700), 0.1, 'square', 0.1, 200); noise(0.06, 0.2, 'bandpass', 2000); },
  wind: () => noise(0.7, 0.35, 'bandpass', 500, 1600, 2),
  water: () => { noise(0.8, 0.45, 'lowpass', 900, 300); tone(200, 0.5, 'sine', 0.15, 90); },
  dragon: () => { tone(180, 0.6, 'sawtooth', 0.25, 60); noise(0.6, 0.4, 'lowpass', 1200, 200); },
  thunder: () => { noise(0.08, 0.8, 'highpass', 1500); noise(0.9, 0.7, 'lowpass', 600, 60, 0.6, 0.04); tone(55, 0.7, 'sine', 0.6, 30); },
  gravity: () => { tone(300, 1, 'sine', 0.3, 40); tone(150, 1, 'triangle', 0.2, 30); },
  meteor: () => { noise(1, 0.5, 'lowpass', 300, 1200); tone(90, 0.9, 'sawtooth', 0.12, 50); },
  wave: () => { noise(0.4, 0.5, 'lowpass', 2000, 200); tone(200, 0.4, 'sine', 0.3, 50); },
  flash: () => { tone(2000, 0.4, 'sine', 0.2, 4000); noise(0.2, 0.2, 'highpass', 6000); },
  aura: () => { tone(80, 0.8, 'sawtooth', 0.25, 160); noise(0.8, 0.4, 'lowpass', 200, 2000); },
  heal: () => { [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.18, 'sine', 0.12, null, i * 0.07)); },
  shield: () => { tone(520, 0.3, 'triangle', 0.15, 1040); tone(780, 0.3, 'sine', 0.1, 1560, 0.04); },
  blink: () => { tone(800, 0.1, 'sine', 0.2, 2400); noise(0.08, 0.2, 'highpass', 4000); },
  poof: () => noise(0.25, 0.4, 'lowpass', 1500, 300),
  chain: () => { for (let i = 0; i < 4; i++) tone(R(1500, 2500), 0.04, 'square', 0.07, null, i * 0.04); },
  gatling: () => { for (let i = 0; i < 10; i++) { noise(0.05, 0.3, 'lowpass', 1600, 400, 0.8, i * 0.09); } },
  jump: () => noise(0.08, 0.14, 'bandpass', 500, 1500, 1),
  dash: () => noise(0.15, 0.3, 'bandpass', 1200, 3000, 1.2),
  ko: () => { tone(110, 1.4, 'triangle', 0.5, 55); tone(165, 1.4, 'sine', 0.3, 82); noise(0.8, 0.5, 'lowpass', 600, 80); },
  coin: () => { tone(1320, 0.06, 'square', 0.1); tone(1760, 0.12, 'square', 0.1, null, 0.06); },
  level: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', 0.16, null, i * 0.08)); },
  ui: () => tone(880, 0.04, 'triangle', 0.1),
  buy: () => { tone(988, 0.08, 'square', 0.1); tone(1319, 0.2, 'square', 0.1, null, 0.08); },
  err: () => tone(200, 0.15, 'square', 0.12, 150),
  round: () => { tone(392, 0.15, 'square', 0.12); tone(523, 0.3, 'square', 0.12, null, 0.15); }
};
export function sfx(name) { if (!ctx() || !ok()) return; try { (SFX[name] || SFX.hit)(); } catch (e) { /* bỏ qua */ } }

// Nhạc nền chiến đấu đơn giản: trống + bass, theo âm lượng nhạc của cổng game
let mt = 0, step = 0, on = false, bpm = 132, key = 0;
const SCALES = [[0, 3, 5, 7, 10], [0, 2, 3, 7, 8], [0, 3, 5, 6, 7]];
export function music(play, opt) {
  if (!play) { on = false; clearInterval(mt); mt = 0; return; }
  if (!ctx()) return; key = (opt && opt.key) || 0; bpm = (opt && opt.bpm) || 132; if (on) return; on = true; step = 0;
  mt = setInterval(() => {
    if (!ac || document.hidden || (window.Hub && Hub.sound && Hub.sound.muted)) return; const vol = (S().music ?? 0.5) * 0.35; if (vol <= 0.001) return; musicG.gain.value = vol;
    const t = ac.currentTime + 0.05, s = step++ % 32, sc = SCALES[key % 3], root = 55 * Math.pow(2, [0, 3, 5, -2][(step >> 5) % 4] / 12);
    const hit = (f, d, type, v, f2) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(musicG); o.start(t); o.stop(t + d + 0.02); };
    const nz = (d, v, f) => { const sN = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); sN.buffer = noiseBuf; fl.type = 'highpass'; fl.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); sN.connect(fl); fl.connect(g); g.connect(musicG); sN.start(t, Math.random() * 0.5); sN.stop(t + d); };
    if (s % 8 === 0 || s % 8 === 3 || s === 14) hit(150, 0.18, 'sine', 0.9, 40);
    if (s % 8 === 4) nz(0.12, 0.5, 1800);
    if (s % 2 === 1) nz(0.04, 0.15, 7000);
    if (s % 2 === 0) hit(root * Math.pow(2, sc[(s >> 1) % 3 === 2 ? 2 : 0] / 12), 0.2, 'sawtooth', 0.22);
    if (s % 4 === 2 && Math.random() < 0.6) hit(root * 4 * Math.pow(2, sc[(Math.random() * 5) | 0] / 12), 0.25, 'triangle', 0.12);
  }, 60000 / bpm / 4);
}
