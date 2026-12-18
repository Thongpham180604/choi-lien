// Chiến Hồn – âm thanh tự tổng hợp (Web Audio, không dùng tệp), tôn trọng nút tắt tiếng và âm lượng của cổng game.
// Chuỗi: hiệu ứng → bus sfx ─┐
//        nhạc → lọc thấp ────┼→ nén → giới hạn đỉnh → master → loa
//        nền bản đồ ─────────┘
let ac = null, out = null, noiseBuf = null, brownBuf = null, musicG = null, ambG = null, recent = 0, recentT = 0;
const S = () => (window.Core && Core.settings ? Core.settings() : { sfx: 0.8, music: 0.5 });
function ctx() {
  if (ac) return ac; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try {
    ac = new AC();
    const master = ac.createGain(); master.gain.value = 0.82; master.connect(ac.destination);
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08; lim.connect(master);
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.16; comp.connect(lim);
    out = ac.createGain(); out.connect(comp);
    const mlp = ac.createBiquadFilter(); mlp.type = 'lowpass'; mlp.frequency.value = 2600; mlp.connect(comp); musicG = ac.createGain(); musicG.connect(mlp);
    ambG = ac.createGain(); ambG.gain.value = 0; ambG.connect(comp);
    const n = ac.sampleRate; noiseBuf = ac.createBuffer(1, n, n); brownBuf = ac.createBuffer(1, n, n);
    const d = noiseBuf.getChannelData(0), bd = brownBuf.getChannelData(0); let l = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; d[i] = w; l = (l + 0.02 * w) / 1.02; bd[i] = l * 3.5; }
  } catch (e) { ac = null; }
  return ac;
}
['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.addEventListener(e, () => { const a = ctx(); if (a && a.state === 'suspended') a.resume(); }, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => { if (ambG && ac) ambG.gain.setTargetAtTime(document.hidden ? 0 : ambVol(), ac.currentTime, 0.2); });
const muted = () => !!(window.Hub && Hub.sound && Hub.sound.muted);
// giới hạn số tiếng trong 60ms và chống lặp cùng một tiếng quá dày (đạn liên thanh, nhiều đòn cùng lúc)
const lastBy = {};
function ok(name) { if (!ac || document.hidden || muted()) return false; const now = ac.currentTime;
  if (now - recentT > 0.06) { recentT = now; recent = 0; } if (++recent > 6) return false;
  if (name && now - (lastBy[name] || -1) < 0.028) return false; lastBy[name] = now;
  out.gain.value = (S().sfx ?? 0.8) * 0.8; return true; }
// ---------- khối dựng: mỗi tiếng chỉ 2–3 nút ----------
function tone(f, d, type, v, f2, delay, atk) { const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (atk || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02); }
function noise(d, v, type, f, f2, q, delay, atk, brown) { const t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = brown ? brownBuf : noiseBuf; s.loop = true; fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f || 1200, t); if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + d); fl.Q.value = q || 0.8;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (atk || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02); }
const R = (a, b) => a + Math.random() * (b - a);
// tiếng kim loại: vài hoạ âm không điều hoà tắt dần
function metal(f, d, v, delay) { tone(f, d, 'triangle', v, f * 0.985, delay, 0.002); tone(f * 2.76, d * 0.6, 'sine', v * 0.45, null, delay, 0.002); }
// tiếng ngã: thịch trầm + nảy nhẹ
function thud(v, f) { noise(0.22, v, 'lowpass', f || 380, 70, 0.7, 0, 0.004, true); tone(68, 0.2, 'sine', v * 0.9, 34); noise(0.12, v * 0.35, 'lowpass', 260, 60, 0.7, 0.13, 0.004, true); }

const SFX = {
  // va chạm chung (dùng khi không biết loại vũ khí)
  hit: () => IMP.hand(1, false),
  hitBig: () => IMP.heavy(1, true),
  cut: () => IMP.blade(1, false),
  block: () => { metal(R(980, 1120), 0.22, 0.16); noise(0.05, 0.32, 'highpass', 2600, null, 0.7); noise(0.07, 0.25, 'lowpass', 700, 200, 0.7, 0, 0.002, true); },
  parry: () => { metal(1568, 0.75, 0.2); metal(2093, 0.55, 0.1, 0.012); noise(0.05, 0.35, 'highpass', 4500); tone(196, 0.18, 'sine', 0.35, 90); },
  break: () => { noise(0.35, 0.6, 'lowpass', 3000, 180); metal(620, 0.3, 0.12); tone(140, 0.35, 'sawtooth', 0.16, 50); },
  swing: () => noise(0.16, 0.24, 'bandpass', R(700, 900), R(2800, 3400), 1.8, 0, 0.03),
  whiff: () => noise(0.12, 0.2, 'bandpass', 500, 1500, 1.4, 0, 0.025),
  whoosh: () => noise(0.28, 0.32, 'bandpass', 380, 2200, 1.3, 0, 0.05),
  slash: () => { noise(0.12, 0.34, 'bandpass', 1800, 6000, 2.2, 0, 0.015); noise(0.06, 0.18, 'highpass', 5000, null, 0.7, 0.05); },
  slam: () => { noise(0.4, 0.8, 'lowpass', 700, 60, 0.7, 0, 0.004, true); tone(62, 0.4, 'sine', 0.85, 30); noise(0.05, 0.2, 'bandpass', 1800, null, 1.5); },
  fall: () => thud(0.7),
  // súng: tiếng nổ chát + thân + đuôi vọng
  shot: () => { noise(0.03, 0.55, 'highpass', 2400); noise(0.1, 0.6, 'lowpass', 2600, 300, 0.7, 0, 0.002); tone(R(150, 180), 0.08, 'sine', 0.35, 55); noise(0.45, 0.08, 'bandpass', 900, 300, 0.8, 0.04, 0.03); },
  shotgun: () => { noise(0.04, 0.7, 'highpass', 1800); noise(0.22, 0.85, 'lowpass', 3000, 180, 0.7, 0, 0.002, true); tone(90, 0.18, 'sine', 0.55, 40); noise(0.7, 0.12, 'bandpass', 700, 200, 0.8, 0.05, 0.04); },
  rail: () => { tone(2400, 0.3, 'sawtooth', 0.14, 180); noise(0.08, 0.5, 'highpass', 2200); noise(0.5, 0.1, 'bandpass', 1500, 400, 2, 0.05, 0.03); },
  plasma: () => { tone(900, 0.2, 'sawtooth', 0.12, 200); tone(450, 0.2, 'square', 0.06, 100); },
  zap: () => { for (let i = 0; i < 3; i++) tone(R(600, 1800), 0.05, 'square', 0.1, R(200, 600), i * 0.035); noise(0.14, 0.3, 'highpass', 3000); },
  frost: () => { metal(R(2200, 2800), 0.35, 0.07); noise(0.18, 0.18, 'highpass', 6000, 3000); },
  flame: () => noise(0.14, 0.22, 'lowpass', 1100, 500, 0.7, 0, 0.02),
  fire: () => { noise(0.4, 0.45, 'lowpass', 1600, 260, 0.7, 0, 0.03); noise(0.3, 0.12, 'highpass', 3500, null, 0.7, 0.04); tone(130, 0.25, 'sine', 0.2, 60); },
  rocket: () => { noise(0.45, 0.4, 'bandpass', 500, 2200, 0.8, 0, 0.03); tone(120, 0.3, 'sawtooth', 0.08, 55); },
  boom: () => { noise(0.08, 0.6, 'highpass', 1500); noise(0.7, 0.95, 'lowpass', 1100, 50, 0.7, 0, 0.004, true); tone(70, 0.55, 'sine', 0.9, 28); },
  bigboom: () => { noise(0.1, 0.7, 'highpass', 1200); noise(1.3, 1, 'lowpass', 1300, 35, 0.7, 0, 0.004, true); tone(52, 1, 'sine', 1, 24); noise(1, 0.15, 'bandpass', 500, 120, 0.8, 0.15, 0.08); },
  bow: () => { tone(260, 0.1, 'triangle', 0.22, 110); noise(0.12, 0.2, 'bandpass', 2200, 4200, 2, 0.01, 0.02); },
  throw: () => noise(0.1, 0.24, 'bandpass', 1400, 4200, 2, 0, 0.015),
  click: () => { tone(1500, 0.025, 'square', 0.08); noise(0.02, 0.12, 'highpass', 4000); },
  reload: () => { noise(0.03, 0.25, 'bandpass', 2500, null, 3); tone(900, 0.06, 'triangle', 0.08); noise(0.04, 0.3, 'bandpass', 1800, null, 3, 0.11); tone(650, 0.08, 'triangle', 0.09, null, 0.11); },
  cast: () => { tone(440, 0.3, 'sine', 0.12, 880, 0, 0.05); tone(660, 0.3, 'triangle', 0.06, 1320, 0.05, 0.05); },
  beam: () => { tone(110, 0.9, 'sawtooth', 0.18, 140, 0, 0.04); tone(220, 0.9, 'square', 0.06, 300, 0, 0.04); noise(0.9, 0.3, 'bandpass', 800, 1800, 1, 0, 0.05); },
  shot2: () => { tone(R(500, 700), 0.12, 'triangle', 0.12, 200); noise(0.08, 0.18, 'bandpass', 2000, null, 1.2); },
  wind: () => noise(0.7, 0.3, 'bandpass', 500, 1700, 2.2, 0, 0.12),
  water: () => { noise(0.8, 0.4, 'lowpass', 1000, 300, 0.7, 0, 0.06); tone(220, 0.4, 'sine', 0.12, 110, 0.05); },
  dragon: () => { tone(160, 0.7, 'sawtooth', 0.2, 55, 0, 0.05); noise(0.7, 0.4, 'lowpass', 1300, 180, 0.7, 0, 0.05, true); },
  thunder: () => { noise(0.06, 0.8, 'highpass', 1800); noise(1.1, 0.75, 'lowpass', 700, 50, 0.6, 0.04, 0.01, true); tone(50, 0.8, 'sine', 0.6, 28); },
  gravity: () => { tone(300, 1, 'sine', 0.26, 40, 0, 0.08); tone(150, 1, 'triangle', 0.16, 30, 0, 0.08); },
  meteor: () => { noise(1, 0.45, 'lowpass', 300, 1400, 0.7, 0, 0.5, true); tone(90, 0.9, 'sawtooth', 0.1, 50, 0, 0.4); },
  wave: () => { noise(0.45, 0.5, 'lowpass', 2000, 200, 0.7, 0, 0.01); tone(180, 0.4, 'sine', 0.3, 50); },
  flash: () => { tone(2000, 0.45, 'sine', 0.16, 4000, 0, 0.01); noise(0.22, 0.18, 'highpass', 6000); },
  aura: () => { tone(80, 0.9, 'sawtooth', 0.2, 160, 0, 0.08); noise(0.9, 0.36, 'lowpass', 200, 2200, 0.7, 0, 0.15); tone(55, 0.6, 'sine', 0.4, 40); },
  heal: () => { [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.25, 'sine', 0.1, null, i * 0.07, 0.01)); },
  shield: () => { metal(520, 0.4, 0.1); tone(780, 0.3, 'sine', 0.08, 1560, 0.04, 0.02); },
  blink: () => { tone(700, 0.12, 'sine', 0.18, 2600, 0, 0.005); noise(0.1, 0.2, 'highpass', 4000, 9000); },
  poof: () => noise(0.28, 0.36, 'lowpass', 1500, 300, 0.7, 0, 0.01),
  chain: () => { for (let i = 0; i < 3; i++) tone(R(1500, 2300), 0.07, 'triangle', 0.07, null, i * 0.045); },
  gatling: () => { for (let i = 0; i < 6; i++) { noise(0.05, 0.3, 'lowpass', 2200, 400, 0.8, i * 0.12); } },
  jump: () => noise(0.09, 0.12, 'bandpass', 450, 1400, 1, 0, 0.01),
  dash: () => noise(0.18, 0.28, 'bandpass', 1100, 3200, 1.3, 0, 0.02),
  pdodge: () => { tone(1200, 0.5, 'sine', 0.12, 300, 0, 0.01); noise(0.5, 0.25, 'bandpass', 3000, 300, 2, 0, 0.02); tone(98, 0.45, 'sine', 0.3, 60); },
  counter: () => { metal(880, 0.25, 0.08); tone(110, 0.2, 'square', 0.14, 55); },
  ko: () => { noise(0.12, 0.7, 'highpass', 1500); tone(110, 1.6, 'triangle', 0.4, 50); tone(165, 1.6, 'sine', 0.24, 75); noise(1, 0.55, 'lowpass', 600, 50, 0.7, 0, 0.004, true); },
  coin: () => { tone(1976, 0.12, 'triangle', 0.09); metal(2637, 0.25, 0.07, 0.06); },
  level: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, null, i * 0.08, 0.008)); },
  // giao diện: tiếng tách gọn, không chói
  ui: () => { tone(1900, 0.035, 'sine', 0.07, 1300); noise(0.015, 0.07, 'highpass', 5000); },
  buy: () => { tone(1568, 0.14, 'triangle', 0.09); metal(2093, 0.32, 0.08, 0.07); },
  err: () => { tone(180, 0.14, 'square', 0.07, 150); tone(170, 0.14, 'square', 0.05, 140, 0.09); },
  round: () => { noise(0.05, 0.3, 'highpass', 2000); metal(392, 0.9, 0.12); tone(98, 0.5, 'sine', 0.35, 70); }
};
// va chạm theo loại vũ khí: k = độ mạnh 0.6–1.4
const IMP = {
  hand: (k, big) => { noise(0.08 * k, 0.5 * k, 'lowpass', 1400, 220, 0.8, 0, 0.002, true); tone(R(125, 145), 0.1, 'sine', 0.5 * k, 55); noise(0.025, 0.18 * k, 'bandpass', 2200, null, 1.2); if (big) tone(70, 0.22, 'sine', 0.6, 32); },
  blade: (k, big) => { noise(0.09, 0.42 * k, 'bandpass', 4200, 1600, 1.4, 0, 0.002); noise(0.07, 0.35 * k, 'lowpass', 900, 150, 0.8, 0, 0.003, true); tone(R(115, 135), 0.07, 'sine', 0.35 * k, 60); if (big) { noise(0.18, 0.4, 'highpass', 2500, 6000, 0.8, 0.02); tone(75, 0.22, 'sine', 0.55, 34); } },
  pole: (k, big) => { noise(0.035, 0.5 * k, 'bandpass', 1500, null, 4); tone(R(200, 240), 0.08, 'triangle', 0.25 * k, 100); noise(0.1, 0.42 * k, 'lowpass', 800, 120, 0.8, 0, 0.003, true); if (big) tone(68, 0.25, 'sine', 0.6, 32); },
  heavy: (k, big) => { noise(0.28, 0.7 * k, 'lowpass', 700, 60, 0.7, 0, 0.003, true); tone(78, 0.3, 'sine', 0.8 * k, 32); noise(0.05, 0.3 * k, 'bandpass', 2600, 900, 1.2); if (big) noise(0.5, 0.25, 'lowpass', 300, 40, 0.7, 0.06, 0.02, true); },
  shield: (k, big) => { metal(R(420, 480), 0.2, 0.12 * k); noise(0.1, 0.45 * k, 'lowpass', 1000, 150, 0.8, 0, 0.003, true); tone(110, 0.1, 'sine', 0.4 * k, 55); if (big) tone(70, 0.22, 'sine', 0.55, 32); },
  gun: (k, big) => { noise(0.04, 0.4 * k, 'highpass', 2500); noise(0.08, 0.35 * k, 'lowpass', 1200, 200, 0.8, 0, 0.002, true); tone(R(150, 180), 0.06, 'sine', 0.3 * k, 70); if (big) tone(70, 0.2, 'sine', 0.5, 32); }
};
// tiếng chung đi kèm ngay sau một sự kiện đã có tiếng riêng (trúng đòn theo vũ khí, chiêu theo hệ) thì bỏ qua
const swallow = new Set(), GRP = { hit: 'hit', hitBig: 'hit', cut: 'hit', cast: 'cast', swing: 'swing', whiff: 'swing' };
export function sfx(name) { if (!ctx()) return; const gk = GRP[name]; if (gk && swallow.has(gk)) { swallow.delete(gk); return; } if (!ok(name)) return; try { (SFX[name] || SFX.hit)(); } catch (e) { /* bỏ qua */ } }
// gọi từ sự kiện trúng đòn (biết loại vũ khí, độ mạnh)
export function impact(g, big, dmg) { swallow.add('hit'); if (!ctx() || !ok('imp')) return; const k = Math.max(0.6, Math.min(1.35, 0.6 + (dmg || 10) / 60)) * (big ? 1.15 : 1); try { (IMP[g] || IMP.hand)(Math.min(1.4, k), !!big); } catch (e) { /* bỏ qua */ } }
// chiêu theo hệ: một lớp màu âm ngắn thay cho tiếng 'cast' chung
const CAST = {
  fire: () => { noise(0.35, 0.3, 'lowpass', 600, 2200, 0.8, 0, 0.08); tone(220, 0.3, 'sawtooth', 0.06, 440, 0, 0.06); },
  bolt: () => { for (let i = 0; i < 3; i++) tone(R(900, 2000), 0.04, 'square', 0.06, R(300, 600), i * 0.05); noise(0.25, 0.15, 'highpass', 4000, null, 0.7, 0, 0.05); },
  wind: () => noise(0.4, 0.28, 'bandpass', 400, 1800, 2.5, 0, 0.1),
  ice: () => { metal(R(1800, 2400), 0.4, 0.07); metal(R(2600, 3200), 0.3, 0.05, 0.05); },
  earth: () => { noise(0.35, 0.4, 'lowpass', 220, 80, 0.7, 0, 0.05, true); tone(60, 0.3, 'sine', 0.3, 40); },
  dark: () => { tone(110, 0.5, 'sawtooth', 0.08, 55, 0, 0.1); tone(116, 0.5, 'sine', 0.18, 58, 0, 0.1); },
  blade: () => { metal(R(1300, 1500), 0.35, 0.07); noise(0.2, 0.15, 'highpass', 5000, null, 0.7, 0, 0.05); },
  body: () => { noise(0.12, 0.28, 'lowpass', 700, 200, 0.7, 0, 0.01, true); tone(90, 0.15, 'sine', 0.3, 50); },
  aid: () => { tone(660, 0.35, 'sine', 0.08, 990, 0, 0.06); tone(990, 0.35, 'sine', 0.05, 1320, 0.06, 0.06); },
  ult: () => { tone(55, 0.9, 'sawtooth', 0.14, 110, 0, 0.2); noise(0.9, 0.3, 'lowpass', 200, 2500, 0.7, 0, 0.3, true); metal(440, 0.8, 0.06, 0.1); },
  ki: () => { tone(330, 0.35, 'sine', 0.12, 990, 0, 0.06); noise(0.3, 0.12, 'bandpass', 1500, 3500, 3, 0, 0.08); }
};
// tiếng vung theo loại vũ khí: kiếm rít cao, cán dài vù trung, vũ khí nặng ù trầm
const SW = {
  blade: (h) => { noise(h ? 0.22 : 0.14, h ? 0.3 : 0.24, 'bandpass', R(1400, 1700), R(4800, 5600), 2.6, 0, 0.03); },
  pole: (h) => { noise(h ? 0.26 : 0.18, 0.26, 'bandpass', R(500, 650), R(1800, 2200), 1.8, 0, 0.04); },
  heavy: (h) => { noise(h ? 0.36 : 0.26, 0.34, 'bandpass', R(220, 280), R(900, 1100), 1.4, 0, 0.07, true); },
  hand: (h) => { noise(h ? 0.14 : 0.1, 0.2, 'bandpass', R(500, 650), 1600, 1.4, 0, 0.02); },
  shield: (h) => { noise(h ? 0.2 : 0.14, 0.24, 'bandpass', R(400, 500), 1500, 1.4, 0, 0.03); }
};
export function swingSfx(g, heavy) { swallow.add('swing'); if (!ctx() || !SW[g] || !ok('swing')) { if (!SW[g]) swallow.delete('swing'); return; } try { SW[g](heavy); } catch (e) { /* bỏ qua */ } }
export function castSfx(g) { swallow.add('cast'); if (!ctx() || !ok('cast')) return; try { (CAST[g] || SFX.cast)(); } catch (e) { /* bỏ qua */ } }

// ---------- âm nền theo bản đồ (rất nhẹ, theo âm lượng nhạc) ----------
const AMB = {
  temple: { f: 520, q: 0.7, t: 'lowpass', lfo: 0.07, d: 0.45, v: 0.5 },
  bamboo: { f: 900, q: 1.4, t: 'bandpass', lfo: 0.13, d: 0.6, v: 0.55 },
  roof: { f: 260, q: 0.7, t: 'lowpass', lfo: 0.05, d: 0.3, v: 0.6, drone: 49 },
  snow: { f: 1300, q: 6, t: 'bandpass', lfo: 0.09, d: 0.7, v: 0.4 },
  volcano: { f: 140, q: 0.8, t: 'lowpass', lfo: 0.11, d: 0.5, v: 1, brown: 1 },
  storm: { f: 2600, q: 0.6, t: 'highpass', lfo: 0.04, d: 0.25, v: 0.3, drone: 41 },
  sakura: { f: 700, q: 1.2, t: 'bandpass', lfo: 0.1, d: 0.55, v: 0.45 },
  void: { f: 300, q: 0.7, t: 'lowpass', lfo: 0.06, d: 0.4, v: 0.35, drone: 55 }
};
let amb = null, ambMap = null;
const ambVol = () => (muted() ? 0 : (S().music ?? 0.5) * 0.16);
function ambStop() { if (!amb) return; const t = ac.currentTime; ambG.gain.setTargetAtTime(0, t, 0.25); const a = amb; amb = null; setTimeout(() => { for (const n of a) { try { n.stop(); } catch (e) { /* */ } } }, 1200); }
function ambStart(id) {
  const P = AMB[id]; if (!P || !ctx()) return; if (amb) ambStop(); const t = ac.currentTime + 0.05, nodes = [];
  const s = ac.createBufferSource(); s.buffer = P.brown ? brownBuf : noiseBuf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = P.t; fl.frequency.value = P.f; fl.Q.value = P.q; const g = ac.createGain(); g.gain.value = P.v;
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = P.lfo; lg.gain.value = P.f * P.d; lfo.connect(lg); lg.connect(fl.frequency);
  s.connect(fl); fl.connect(g); g.connect(ambG); s.start(t); lfo.start(t); nodes.push(s, lfo);
  if (P.drone) { const o = ac.createOscillator(), o2 = ac.createOscillator(), og = ac.createGain(); o.frequency.value = P.drone; o2.frequency.value = P.drone * 1.507; o.type = o2.type = 'sine'; og.gain.value = 0.18; o.connect(og); o2.connect(og); og.connect(ambG); o.start(t); o2.start(t); nodes.push(o, o2); }
  amb = nodes; ambG.gain.cancelScheduledValues(t); ambG.gain.setValueAtTime(0, t); ambG.gain.linearRampToValueAtTime(document.hidden ? 0 : ambVol(), t + 2.5);
}

// ---------- nhạc nền chiến đấu: trống + bass, theo âm lượng nhạc của cổng game ----------
let mt = 0, step = 0, on = false, bpm = 132, key = 0;
const SCALES = [[0, 3, 5, 7, 10], [0, 2, 3, 7, 8], [0, 3, 5, 6, 7]];
export function music(play, opt) {
  if (!play) { on = false; clearInterval(mt); mt = 0; if (ac) ambStop(); return; }
  if (!ctx()) return; if (opt && opt.map && opt.map !== ambMap) { ambMap = opt.map; if (amb) ambStop(); } if (ambMap && !amb) ambStart(ambMap);
  key = (opt && opt.key) || 0; bpm = (opt && opt.bpm) || 132; if (on) return; on = true; step = 0;
  mt = setInterval(() => {
    if (!ac || document.hidden || muted()) return; const vol = (S().music ?? 0.5) * 0.3; if (vol <= 0.001) return; musicG.gain.value = vol;
    const t = ac.currentTime + 0.05, s = step++ % 32, sc = SCALES[key % 3], root = 55 * Math.pow(2, [0, 3, 5, -2][(step >> 5) % 4] / 12);
    const hit = (f, d, type, v, f2) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(musicG); o.start(t); o.stop(t + d + 0.02); };
    const nz = (d, v, f) => { const sN = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); sN.buffer = noiseBuf; fl.type = 'highpass'; fl.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); sN.connect(fl); fl.connect(g); g.connect(musicG); sN.start(t, Math.random() * 0.5); sN.stop(t + d); };
    if (s % 8 === 0 || s % 8 === 3 || s === 14) hit(150, 0.18, 'sine', 0.9, 40);
    if (s % 8 === 4) nz(0.12, 0.45, 1800);
    if (s % 2 === 1) nz(0.04, 0.12, 7000);
    if (s % 2 === 0) hit(root * Math.pow(2, sc[(s >> 1) % 3 === 2 ? 2 : 0] / 12), 0.2, 'sawtooth', 0.2);
    if (s % 4 === 2 && Math.random() < 0.6) hit(root * 4 * Math.pow(2, sc[(Math.random() * 5) | 0] / 12), 0.25, 'triangle', 0.1);
  }, 60000 / bpm / 4);
}
