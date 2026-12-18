// Chiến Hồn – âm thanh tự tổng hợp (Web Audio, không dùng tệp), tôn trọng nút tắt tiếng và âm lượng của cổng game.
// Chuỗi: hiệu ứng → bus sfx ──────────────┬──────────────→ nén → giới hạn đỉnh → master → cắt mềm → loa
//        nhạc (music.js) → âm lượng nhạc ─┤ (bị nén nhỏ khi trúng đòn)      ↑
//        nền bản đồ ──────────────────────┘                                    │
//        gửi vang: sfx (ít) + nhạc ─────────→ vang phòng (mạng trễ hồi tiếp dùng chung) ┘
import { Music, makeReverb } from './music.js';
let ac = null, out = null, noiseBuf = null, brownBuf = null, musicG = null, musicW = null, ambG = null, recent = 0, recentT = 0, eng = null, tOff = 0;
const S = () => (window.Core && Core.settings ? Core.settings() : { sfx: 0.8, music: 0.5 });
const now = () => ac.currentTime + tOff;
function build(a) {
  ac = a;
  const clip = ac.createWaveShaper(), cv = new Float32Array(1024); // cắt mềm cuối chuỗi: tuyến tính tới 0.7, uốn tanh, không bao giờ vượt 0.93
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1, m = Math.abs(x); cv[i] = Math.sign(x) * (m < 0.7 ? m : 0.7 + 0.3 * Math.tanh((m - 0.7) / 0.3)); }
  clip.curve = cv; clip.connect(ac.destination);
  const master = ac.createGain(); master.gain.value = 0.82; master.connect(clip);
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08; lim.connect(master);
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.16; comp.connect(lim);
  const rev = makeReverb(ac, comp);
  out = ac.createGain(); out.connect(comp); const ss = ac.createGain(); ss.gain.value = 0.1; out.connect(ss); ss.connect(rev); // đuôi vang của tiếng va chạm
  musicG = ac.createGain(); musicG.gain.value = 0; musicG.connect(comp); musicW = ac.createGain(); musicW.gain.value = 0; musicW.connect(rev);
  ambG = ac.createGain(); ambG.gain.value = 0; ambG.connect(comp);
  const n = ac.sampleRate; noiseBuf = ac.createBuffer(1, n, n); brownBuf = ac.createBuffer(1, n, n);
  const d = noiseBuf.getChannelData(0), bd = brownBuf.getChannelData(0); let l = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; d[i] = w; l = (l + 0.02 * w) / 1.02; bd[i] = l * 3.5; }
  eng = new Music(ac, musicG, musicW);
}
function ctx() {
  if (ac) return ac; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try { build(new AC()); eng.prep(); } catch (e) { ac = null; }
  return ac;
}
// âm lượng: hiệu ứng theo sfx, nhạc + nền theo music của cổng game; đọc cài đặt tối đa 2 lần/giây
let volT = -1, vS = 0.8, vM = 0.4, vMute = false;
function vols(force) { const t = performance.now(); if (!force && t - volT < 500) return; volT = t; const st = S(); vS = st.sfx ?? 0.8; vM = st.music ?? 0.4; vMute = muted();
  if (!ac) return; const m = vMute ? 0 : vM * 0.8, ct = ac.currentTime; musicG.gain.setTargetAtTime(m, ct, 0.08); musicW.gain.setTargetAtTime(m, ct, 0.08); }
['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.addEventListener(e, () => { const fresh = !ac, a = ctx(); if (!a) return; if (a.state === 'suspended' && !document.hidden) a.resume(); if (fresh && want) musicMode(want.mode, want.opt); }, { capture: true, passive: true }));
// ẩn tab: tạm dừng hẳn AudioContext (không tốn CPU), hiện lại thì chạy tiếp đúng nhịp
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { if (ac.state === 'running') ac.suspend(); } else if (ac.state === 'suspended') ac.resume(); });
const muted = () => !!(window.Hub && Hub.sound && Hub.sound.muted);
// giới hạn số tiếng trong 60ms và chống lặp cùng một tiếng quá dày (đạn liên thanh, nhiều đòn cùng lúc)
const lastBy = {};
function ok(name) { if (!ac || document.hidden) return false; vols(); if (vMute) return false; const t = now();
  if (t - recentT > 0.06) { recentT = t; recent = 0; } if (++recent > 6) return false;
  if (name && t - (lastBy[name] || -1) < 0.028) return false; lastBy[name] = t;
  out.gain.value = vS * 0.8; return true; }
// ---------- khối dựng: mỗi tiếng chỉ 2–3 nút ----------
function tone(f, d, type, v, f2, delay, atk) { const t = now() + (delay || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (atk || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02); }
function noise(d, v, type, f, f2, q, delay, atk, brown) { const t = now() + (delay || 0), s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = brown ? brownBuf : noiseBuf; s.loop = true; fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f || 1200, t); if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + d); fl.Q.value = q || 0.8;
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
// va chạm theo loại vũ khí: k = độ mạnh 0.6–1.4. Mỗi đòn 3 lớp: chát (<15ms, cho cảm giác "trúng") – thân (vật liệu: thịt, thép, gỗ, sắt nặng)
// – đuôi (vang phòng qua bus vang dùng chung + rung trầm/đổ vụn khi đòn lớn). Cao độ ngẫu nhiên nhẹ để không lặp máy móc.
const IMP = {
  hand: (k, big) => { noise(0.012, 0.5 * k, 'bandpass', R(2600, 3400), null, 1.1, 0, 0.0008); // chát da
    noise(0.11 * k, 0.6 * k, 'lowpass', R(1100, 1400), 160, 0.9, 0.002, 0.003, true); tone(R(105, 125), 0.13, 'sine', 0.55 * k, 48, 0.003, 0.004); // thân: thịt + lồng ngực dội
    if (big) { tone(62, 0.32, 'sine', 0.6, 30, 0.01, 0.006); noise(0.26, 0.2, 'lowpass', 420, 60, 0.7, 0.03, 0.02, true); } },
  blade: (k, big) => { noise(0.006, 0.4 * k, 'highpass', 5200, null, 0.7, 0, 0.0005); // mép lưỡi chạm
    noise(0.1, 0.45 * k, 'bandpass', R(4800, 5600), 1400, 1.6, 0.002, 0.004); noise(0.08, 0.38 * k, 'lowpass', 900, 140, 0.8, 0.004, 0.003, true); // xé quét xuống + thân
    tone(R(2900, 3400), 0.18, 'sine', 0.045 * k, null, 0.001, 0.001); // lưỡi còn rung mảnh
    if (big) { noise(0.2, 0.28, 'bandpass', 2600, 700, 1.2, 0.03, 0.02); tone(72, 0.26, 'sine', 0.5, 32, 0.006); } },
  pole: (k, big) => { noise(0.01, 0.48 * k, 'bandpass', 1900, null, 3, 0, 0.0006); // chát gỗ
    tone(R(380, 440), 0.06, 'triangle', 0.3 * k, 300, 0.001, 0.002); tone(R(1050, 1200), 0.035, 'sine', 0.14 * k, null, 0.001, 0.001); // tiếng "cốc" của cán gỗ: hai mode rung
    noise(0.1, 0.42 * k, 'lowpass', 800, 120, 0.8, 0.004, 0.003, true); if (big) tone(66, 0.28, 'sine', 0.55, 32, 0.008); },
  heavy: (k, big) => { noise(0.015, 0.55 * k, 'bandpass', 2200, null, 0.9, 0, 0.0008); // chát
    noise(0.3, 0.72 * k, 'lowpass', 900, 55, 0.7, 0.003, 0.003, true); tone(80, 0.34, 'sine', 0.8 * k, 30, 0.004, 0.004); // nghiền + sức nặng
    if (big) { noise(0.6, 0.25, 'lowpass', 380, 40, 0.7, 0.07, 0.04, true); noise(0.35, 0.07, 'bandpass', 1800, 600, 2, 0.09, 0.03); } }, // đổ vụn
  shield: (k, big) => { noise(0.01, 0.4 * k, 'bandpass', 3200, null, 1.2, 0, 0.0006); metal(R(420, 480), 0.26, 0.11 * k, 0.001); // chát + khiên thép ngân
    noise(0.1, 0.42 * k, 'lowpass', 1000, 150, 0.8, 0.003, 0.003, true); tone(110, 0.12, 'sine', 0.38 * k, 55, 0.003); if (big) tone(70, 0.24, 'sine', 0.5, 32, 0.006); },
  gun: (k, big) => { noise(0.04, 0.4 * k, 'highpass', 2500); noise(0.08, 0.35 * k, 'lowpass', 1200, 200, 0.8, 0, 0.002, true); tone(R(150, 180), 0.06, 'sine', 0.3 * k, 70); if (big) tone(70, 0.2, 'sine', 0.5, 32); }
};
// tiếng chung đi kèm ngay sau một sự kiện đã có tiếng riêng (trúng đòn theo vũ khí, chiêu theo hệ) thì bỏ qua
const swallow = new Set(), GRP = { hit: 'hit', hitBig: 'hit', cut: 'hit', cast: 'cast', swing: 'swing', whiff: 'swing' };
// tiếng lớn: nén nhạc xuống một nhịp ngắn và đẩy cường độ nhạc lên
const LOUD = { boom: 0.35, bigboom: 0.5, slam: 0.3, thunder: 0.4, ko: 0.5, break: 0.35, parry: 0.25, counter: 0.2, shotgun: 0.25, meteor: 0.3, dragon: 0.25, aura: 0.2, fall: 0.12, hitBig: 0.3 };
function hitMusic(d, b) { if (!eng) return; eng.duck(d, now()); eng.bump(b); }
export function sfx(name) { if (!ctx()) return; const gk = GRP[name]; if (gk && swallow.has(gk)) { swallow.delete(gk); return; } if (!ok(name)) return; try { (SFX[name] || SFX.hit)(); } catch (e) { /* bỏ qua */ } if (LOUD[name]) hitMusic(LOUD[name], LOUD[name] * 0.3); }
// gọi từ sự kiện trúng đòn (biết loại vũ khí, độ mạnh)
export function impact(g, big, dmg) { swallow.add('hit'); if (!ctx() || !ok('imp')) return; const k = Math.max(0.6, Math.min(1.35, 0.6 + (dmg || 10) / 60)) * (big ? 1.15 : 1); try { (IMP[g] || IMP.hand)(Math.min(1.4, k), !!big); } catch (e) { /* bỏ qua */ } hitMusic(0.12 + 0.12 * k + (big ? 0.12 : 0), 0.05 * k + (big ? 0.05 : 0)); }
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
export function swingSfx(g, heavy) { swallow.add('swing'); if (!ctx() || !SW[g] || !ok('swing')) { if (!SW[g]) swallow.delete('swing'); return; } try { SW[g](heavy); } catch (e) { /* bỏ qua */ } if (eng) eng.bump(heavy ? 0.02 : 0.012); }
export function castSfx(g) { swallow.add('cast'); if (!ctx() || !ok('cast')) return; try { (CAST[g] || SFX.cast)(); } catch (e) { /* bỏ qua */ } hitMusic(g === 'ult' ? 0.35 : 0.12, g === 'ult' ? 0.15 : 0.04); }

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
const ambVol = () => { vols(); return vMute ? 0 : vM * 0.16; };
function ambStop() { if (!amb) return; const t = ac.currentTime; ambG.gain.setTargetAtTime(0, t, 0.25); const a = amb; amb = null; setTimeout(() => { for (const n of a) { try { n.stop(); } catch (e) { /* */ } } }, 1200); }
function ambStart(id) {
  const P = AMB[id]; if (!P || !ctx()) return; if (amb) ambStop(); const t = ac.currentTime + 0.05, nodes = [];
  const s = ac.createBufferSource(); s.buffer = P.brown ? brownBuf : noiseBuf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = P.t; fl.frequency.value = P.f; fl.Q.value = P.q; const g = ac.createGain(); g.gain.value = P.v;
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = P.lfo; lg.gain.value = P.f * P.d; lfo.connect(lg); lg.connect(fl.frequency);
  s.connect(fl); fl.connect(g); g.connect(ambG); s.start(t); lfo.start(t); nodes.push(s, lfo);
  if (P.drone) { const o = ac.createOscillator(), o2 = ac.createOscillator(), og = ac.createGain(); o.frequency.value = P.drone; o2.frequency.value = P.drone * 1.507; o.type = o2.type = 'sine'; og.gain.value = 0.18; o.connect(og); o2.connect(og); og.connect(ambG); o.start(t); o2.start(t); nodes.push(o, o2); }
  amb = nodes; ambG.gain.cancelScheduledValues(t); ambG.gain.setValueAtTime(0, t); ambG.gain.linearRampToValueAtTime(document.hidden ? 0 : ambVol(), t + 2.5);
}

// ---------- nhạc nền thích ứng (music.js): menu / theo bản đồ / trùm / nhạc hiệu thắng–thua ----------
// Bộ hẹn giờ 50ms chỉ đặt lịch trước 220ms trên đồng hồ âm thanh (không phụ thuộc độ trễ khung hình); tắt khi không có nhạc.
let want = null, lastFight = null, timer = 0, hintT = 0;
function pumpLoop() { if (!ac || !eng) return; vols(); if (document.hidden || ac.state !== 'running' || vMute || vM < 0.01) return; eng.pump(ac.currentTime + 0.22); } // tắt tiếng / nhạc = 0: không đặt nốt nào (bật lại thì nhảy tới đúng nhịp)
function runTimer(on) { if (on && !timer) timer = setInterval(pumpLoop, 50); else if (!on && timer) { clearInterval(timer); timer = 0; } }
// mode: 'menu' | 'fight' (opt: { map, boss }) | 'win' | 'lose' | 'off'
export function musicMode(mode, opt) {
  want = mode === 'win' || mode === 'lose' ? null : { mode, opt }; if (mode === 'fight') lastFight = opt || lastFight;
  if (!ac) return; vols(true);
  if (mode === 'win' || mode === 'lose') { runTimer(false); ambStop(); eng.sting(mode); return; }
  if (mode === 'off') { runTimer(false); eng.setMode('off'); ambStop(); return; }
  const map = opt && opt.map; if (mode === 'fight' && map && map !== ambMap) { ambMap = map; if (amb) ambStop(); } if (mode === 'fight' && ambMap && !amb) ambStart(ambMap); if (mode === 'menu') ambStop();
  eng.setMode(mode, opt); runTimer(true); pumpLoop();
}
// tương thích cũ: music(true, { map, boss }) vào nhạc trận; music(true) không có bản đồ = tiếp tục nhạc trận trước đó (sau khi tạm dừng); music(false) tắt
export function music(play, opt) {
  if (!play) { musicMode('off'); return; }
  musicMode('fight', opt && opt.map ? { map: opt.map, boss: !!opt.boss } : lastFight || { map: 'temple' });
}
// gọi mỗi khung hình trong trận (tự giới hạn 4 lần/giây): máu người chơi, trùm còn sống và máu trùm, bản đồ (phiêu lưu đổi vùng)
export function musicHint(p, b) {
  if (!eng || !b) return; const t = performance.now(); if (t - hintT < 250) return; hintT = t;
  let boss = null; for (const f of b.f) if (f.boss && f.team === 1 && !f.dead) { boss = f.hp / f.maxHp; break; }
  const map = b.map && b.map.id; if (map && map !== ambMap && eng.mode === 'fight') { ambMap = map; ambStart(map); lastFight = { map, boss: boss != null }; }
  eng.hint({ boss, hp: p && !p.dead ? p.hp / p.maxHp : 1, map });
}
// chỉ dùng khi kiểm thử: dựng chuỗi âm thanh trên OfflineAudioContext để kết xuất ra tệp WAV
export const __test = { state: () => ({ ac: ac && ac.state, mode: eng && eng.mode, key: eng && eng.key, notes: eng && eng.notes, I: eng && +eng.I.toFixed(2), timer: !!timer }), attach(oac) { build(oac); vS = 0.8; vM = 0.4; vMute = false; volT = 1e15; const m = vM * 0.8; musicG.gain.value = m; musicW.gain.value = m; return { eng, sfx, impact, swingSfx, castSfx, at: (t) => { tOff = t; } }; } };
