// Chiến Hồn – âm thanh tự tổng hợp (Web Audio, không dùng tệp), tôn trọng nút tắt tiếng và âm lượng của cổng game.
// Chuỗi: hiệu ứng → bus sfx ──────────────┬──────────────→ nén → giới hạn đỉnh → master → cắt mềm → loa
//        nhạc (music.js) → âm lượng nhạc ─┤ (bị nén nhỏ khi trúng đòn)      ↑
//        nền bản đồ ──────────────────────┘                                    │
//        gửi vang: sfx (ít) + nhạc ─────────→ vang phòng (mạng trễ hồi tiếp dùng chung) ┘
import { Music, makeReverb } from './music.js';
let ac = null, revIn = null, out = null, noiseBuf = null, brownBuf = null, musicG = null, musicW = null, ambG = null, ambW = null, recent = 0, recentT = 0, eng = null, tOff = 0;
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
  const rev = makeReverb(ac, comp); revIn = rev;
  out = ac.createGain(); out.connect(comp); const ss = ac.createGain(); ss.gain.value = 0.1; out.connect(ss); ss.connect(rev); // đuôi vang của tiếng va chạm
  musicG = ac.createGain(); musicG.gain.value = 0; musicG.connect(comp); musicW = ac.createGain(); musicW.gain.value = 0; musicW.connect(rev);
  ambG = ac.createGain(); ambG.gain.value = 0; ambG.connect(comp); ambW = ac.createGain(); ambW.gain.value = 0; ambW.connect(rev); // nốt rời của nền (giọt nước, trống xa) gửi thêm vào vang, mở/tắt cùng ambG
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
  gatling: () => { const t = now(), s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; fl.type = 'lowpass'; fl.Q.value = 0.8; g.gain.setValueAtTime(0.0001, t); // 6 phát trên MỘT nguồn (3 nút thay vì 18)
    for (let i = 0; i < 6; i++) { const ti = t + i * 0.12; fl.frequency.setValueAtTime(2200, ti); fl.frequency.exponentialRampToValueAtTime(400, ti + 0.05); g.gain.setValueAtTime(0.0001, ti); g.gain.exponentialRampToValueAtTime(0.3, ti + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, ti + 0.05); }
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + 0.72); },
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
  round: () => { noise(0.05, 0.3, 'highpass', 2000); metal(392, 0.9, 0.12); tone(98, 0.5, 'sine', 0.35, 70); },
  // ----- cơ chế mới (đợt 4); số nút ghi ở cuối dòng, mỗi tiếng ≤ 14 -----
  step: () => { noise(0.13, 0.22, 'bandpass', R(800, 1000), R(2400, 2900), 1.3, 0, 0.012); noise(0.06, 0.2, 'lowpass', 1600, 300, 0.7, 0.005, 0.003, true); }, // lướt bước: vụt ngắn + miết đế giày (6)
  landH: () => { noise(0.1, 0.32, 'lowpass', 600, 90, 0.7, 0, 0.003, true); tone(90, 0.1, 'sine', 0.3, 45); }, // tiếp đất nặng có khựng (5)
  iai: () => { tone(3300, 0.018, 'square', 0.05, 2400); noise(0.012, 0.3, 'bandpass', 4200, null, 3); // tách chuôi khỏi bao (5)
    noise(0.1, 0.36, 'bandpass', 2600, 9000, 2.4, 0.05, 0.006); metal(2350, 0.95, 0.075, 0.07); }, // rút đao rít + lưỡi ngân dài (7) = 12
  clinch: () => { noise(0.09, 0.36, 'bandpass', 2400, 1100, 0.9, 0, 0.006); tone(R(130, 150), 0.12, 'sine', 0.4, 75, 0.01); noise(0.16, 0.14, 'bandpass', 680, null, 4, 0.02, 0.03); }, // túm áo: sột vải + dội ngực + da siết (8)
  heave: () => { noise(0.32, 0.32, 'bandpass', 240, 950, 1.2, 0, 0.09, true); tone(95, 0.22, 'sawtooth', 0.05, 70, 0.02, 0.05); }, // nhấc bổng (5)
  bodyslam: () => { noise(0.32, 0.6, 'lowpass', 750, 55, 0.7, 0.01, 0.004, true); tone(56, 0.4, 'sine', 0.55, 27, 0.01); noise(0.4, 0.1, 'bandpass', 1500, 300, 1.2, 0.06, 0.03); }, // quật lưng xuống đất + bụi (8)
  bclinch: () => { noise(0.14, 0.5, 'lowpass', 900, 180, 0.7, 0, 0.004, true); tone(85, 0.22, 'sine', 0.5, 55); noise(0.3, 0.14, 'bandpass', 560, null, 5, 0.03, 0.06); tone(70, 0.5, 'sawtooth', 0.05, 52, 0.05, 0.2); }, // trùm siết: bóp nghiến + gầm gừ (10)
  bgrab: () => { noise(0.42, 0.3, 'bandpass', 600, 2600, 2, 0, 0.3); tone(68, 0.48, 'sawtooth', 0.09, 92, 0, 0.32); metal(1760, 0.32, 0.07, 0.3); }, // trùm sắp túm: hít hơi dâng lên + tiếng "ting" báo né (9)
  sweepB: () => { noise(0.12, 0.26, 'bandpass', R(2200, 2600), 600, 2, 0, 0.02); noise(0.05, 0.12, 'highpass', 6000, null, 0.7, 0.01, 0.01); }, // đâm lén: lướt ra sau lưng (6)
  stab: () => { noise(0.008, 0.32, 'highpass', 5000, null, 0.7, 0, 0.0005); noise(0.09, 0.42, 'bandpass', 900, 260, 1.4, 0.003, 0.003, true); tone(1850, 0.28, 'sine', 0.045, 1250, 0.01, 0.002); }, // xuyên lưng: ngọt + ngân lạnh (8)
  pokeS: () => { noise(0.09, 0.26, 'bandpass', 1600, 3800, 3, 0, 0.012); tone(R(240, 280), 0.06, 'triangle', 0.08, 180); }, // thương chọc: vút mảnh (5)
  pokeH: () => { noise(0.008, 0.34, 'highpass', 3600, null, 0.7, 0, 0.0005); tone(R(1300, 1500), 0.045, 'triangle', 0.1, 900, 0.001, 0.001); }, // mũi thương chạm (5)
  crushS: () => { noise(0.42, 0.36, 'bandpass', 160, 720, 1.2, 0, 0.14, true); tone(68, 0.42, 'sawtooth', 0.05, 48, 0, 0.12); }, // vác búa lao tới (5)
  crushH: () => { noise(0.18, 0.4, 'bandpass', 1400, 480, 0.8, 0.004, 0.003); noise(0.05, 0.24, 'highpass', 2600, null, 0.7, 0.012, 0.002); }, // nghiền: răng rắc (6)
  shBashS: () => noise(0.16, 0.26, 'bandpass', 360, 1150, 1.3, 0, 0.03), // húc khiên lao (3)
  shBash: () => { noise(0.012, 0.48, 'bandpass', 2600, null, 1, 0, 0.0006); metal(R(320, 350), 0.5, 0.13, 0.001); tone(92, 0.24, 'sine', 0.55, 44, 0.002); noise(0.09, 0.4, 'lowpass', 1100, 180, 0.8, 0.003, 0.003, true); }, // khiên thép đập "BANG" (12)
  plungeS: () => { noise(0.45, 0.28, 'bandpass', 2600, 480, 4, 0, 0.1); tone(880, 0.42, 'sine', 0.035, 260, 0, 0.08); }, // bổ nhào: rít rơi xuống (5)
  plunge: () => { noise(0.08, 0.55, 'highpass', 1400); noise(0.85, 0.9, 'lowpass', 950, 38, 0.7, 0, 0.004, true); tone(48, 0.95, 'sine', 0.9, 24); noise(0.5, 0.16, 'bandpass', 1300, 280, 1, 0.06, 0.03); }, // nện đất: nổ trầm + đất đá văng (11)
  gbreak: () => { noise(0.06, 0.55, 'bandpass', 1800, null, 0.8, 0, 0.001); metal(560, 0.45, 0.12, 0.002); tone(150, 0.42, 'triangle', 0.28, 55, 0.01); noise(0.35, 0.32, 'lowpass', 1500, 150, 0.7, 0.01, 0.004, true); }, // phá thủ: nứt + thế thủ sụp (12)
  shatter: () => { noise(0.5, 0.5, 'highpass', 3200, 1500, 0.7, 0, 0.001); metal(1240, 0.55, 0.11, 0.001); tone(84, 0.5, 'sine', 0.65, 38, 0.004); tone(2637, 0.3, 'triangle', 0.05, 2400, 0.09, 0.002); noise(0.3, 0.45, 'lowpass', 900, 120, 0.7, 0.004, 0.003, true); }, // búa nghiền vỡ thủ: vỡ vụn (14)
  // ----- đợt 6: đòn chân, tầm đòn, ném, dậy (số nút cuối dòng, ≤ 14) -----
  kickS: () => { noise(0.13, 0.22, 'bandpass', R(380, 460), R(1300, 1600), 1.2, 0, 0.03); noise(0.07, 0.1, 'bandpass', R(850, 1000), 500, 2, 0.03, 0.01); }, // cước vụt + vạt áo phất (6)
  kickSH: () => { noise(0.24, 0.3, 'bandpass', R(260, 320), R(1100, 1300), 1.1, 0, 0.07, true); noise(0.1, 0.12, 'bandpass', R(800, 950), 450, 2, 0.06, 0.015); }, // cước xoay/nặng: ù dài, đục (6)
  sweepS: () => { noise(0.2, 0.26, 'bandpass', R(1300, 1500), 480, 0.9, 0, 0.02); noise(0.18, 0.22, 'lowpass', 650, 180, 0.7, 0.02, 0.01, true); }, // quét chân: miết đế trên nền (6)
  slideS: () => { noise(0.42, 0.24, 'bandpass', 1200, 420, 0.8, 0, 0.03); noise(0.4, 0.26, 'lowpass', 520, 140, 0.7, 0.01, 0.02, true); }, // trượt chân dài (6)
  lvlcrack: () => { noise(0.006, 0.5, 'highpass', 3200, null, 0.7, 0, 0.0005); noise(0.045, 0.32, 'bandpass', 2400, 1400, 3, 0.002, 0.001); tone(1700, 0.05, 'triangle', 0.08, 1100, 0.001, 0.001); noise(0.008, 0.28, 'bandpass', 2900, null, 2, 0.017, 0.0005); }, // sai thế thủ: tiếng "tách" khô, hai nhịp (11)
  duckW: () => { noise(0.3, 0.24, 'bandpass', 520, 2600, 1.6, 0, 0.12); noise(0.2, 0.07, 'highpass', 5200, null, 0.7, 0.07, 0.07); }, // đòn sượt qua đầu (6)
  roll: () => { noise(0.08, 0.26, 'lowpass', 520, 120, 0.7, 0, 0.004, true); for (let i = 0; i < 3; i++) noise(0.07, R(0.11, 0.16), 'bandpass', R(1500, 2600), null, 0.9, 0.03 + i * 0.09, 0.015); }, // lăn dậy: chạm vai + sột vải (12)
  stomp: () => { noise(0.12, 0.46, 'lowpass', 620, 80, 0.7, 0, 0.003, true); tone(82, 0.14, 'sine', 0.42, 44, 0, 0.003); noise(0.05, 0.11, 'bandpass', 2200, 900, 1.2, 0.005, 0.004); }, // bật dậy dậm gót (8)
  grabW: () => { noise(0.12, 0.2, 'bandpass', 1300, 600, 1.4, 0, 0.02); noise(0.04, 0.1, 'bandpass', 2500, null, 2, 0.09, 0.005); }, // túm hụt: vồ vào không khí + tay khép (6)
  blockLo: () => { metal(R(760, 860), 0.18, 0.12); noise(0.05, 0.26, 'highpass', 2200, null, 0.7); noise(0.1, 0.2, 'bandpass', 900, 350, 1, 0.005, 0.004); }, // đỡ thấp: chát đục hơn + miết chân (10)
  phase: () => { smp('gong', 0.92, 0.75); tone(44, 1.3, 'sine', 0.6, 30, 0, 0.01); // chiêng + rung đất (4)
    noise(1.5, 0.55, 'bandpass', 180, 900, 1.5, 0.05, 0.9, true); tone(55, 1.5, 'sawtooth', 0.11, 82, 0.05, 0.85); tone(82.4, 1.5, 'sawtooth', 0.06, 123, 0.05, 0.9); }, // tiếng gầm dâng (7) = 11
  // ----- phiêu lưu (adv.js gọi sfx tên này) -----
  chest0: () => { noise(0.32, 0.1, 'bandpass', 520, 820, 9, 0, 0.1); tone(210, 0.09, 'triangle', 0.24, 160, 0.3); noise(0.07, 0.28, 'lowpass', 1500, 300, 0.7, 0.3, 0.003, true); tone(1976, 0.14, 'triangle', 0.06, null, 0.42); tone(2637, 0.2, 'sine', 0.05, null, 0.5); }, // rương gỗ: kẽo kẹt + cộp + leng keng (12)
  chest1: () => { metal(780, 0.22, 0.09); noise(0.3, 0.1, 'bandpass', 900, 1300, 10, 0.08, 0.1); tone(180, 0.1, 'triangle', 0.24, 130, 0.36); tone(2093, 0.18, 'triangle', 0.06, null, 0.46); }, // rương sắt: chốt kim loại + bản lề + nắp nặng (11)
  chest2: () => { metal(990, 0.2, 0.08); noise(0.06, 0.24, 'lowpass', 1400, 300, 0.7, 0.24, 0.003, true); [1319, 1568, 2093].forEach((f, i) => tone(f, 0.55, i & 1 ? 'sine' : 'triangle', 0.075, null, 0.3 + i * 0.07, 0.006)); }, // rương vàng: chốt + nắp + ánh vàng rải (13)
  mimic: () => { noise(0.18, 0.1, 'bandpass', 600, 400, 8); noise(0.45, 0.55, 'bandpass', 320, 140, 2, 0.12, 0.04, true); tone(118, 0.42, 'sawtooth', 0.12, 68, 0.12, 0.03); tone(620, 0.05, 'square', 0.08, 300, 0.14); }, // nắp hé rồi gầm + răng đớp (10)
  shrine: () => { smp('gong', 2, 0.4); [523, 784, 1047].forEach((f, i) => tone(f, 1, 'sine', 0.07, f * 1.002, 0.1 + i * 0.12, 0.08)); noise(1, 0.12, 'highpass', 6000, 9000, 0.7, 0.1, 0.3); }, // ban phúc: chuông nhỏ + hoà âm sáng (11)
  relic: () => { [0, 3, 7, 10].forEach((s, i) => tone(440 * Math.pow(2, (s + 5) / 12), 0.7, i & 1 ? 'sine' : 'triangle', 0.08, null, i * 0.09, 0.01)); metal(2637, 0.8, 0.05, 0.36); }, // bảo vật: rải âm huyền bí + lấp lánh (12)
  peddler: () => { metal(1318, 0.8, 0.09); metal(1324, 0.7, 0.07, 0.19); tone(3950, 0.35, 'sine', 0.03, null, 0.19); }, // chuông lắc tay "leng – keng" (10)
  seal: () => { tone(110, 0.5, 'sine', 0.5, 55); noise(0.14, 0.4, 'lowpass', 700, 120, 0.7, 0, 0.003, true); [659, 988, 1319].forEach((f, i) => tone(f, 0.6, 'sine', 0.07, null, 0.12 + i * 0.07, 0.01)); }, // ấn đóng xuống + vọng sáng (11)
  moon: () => { smp('gong', 0.62, 0.65); tone(55, 2.6, 'sawtooth', 0.07, 52, 0, 1); tone(58.3, 2.6, 'sawtooth', 0.06, 55, 0, 1.1); noise(2.2, 0.32, 'bandpass', 320, 110, 1.4, 0, 0.8, true); tone(1661, 2.2, 'sine', 0.025, 1568, 0.3, 0.9); }, // trăng máu: chiêng trầm + nền nghịch phách + tiếng rít ma quái (11)
  achieve: () => { [0, 2, 4, 7, 9].forEach((s, i) => tone(784 * Math.pow(2, s / 12), 0.32, 'triangle', 0.08, null, i * 0.07, 0.005)); metal(3136, 0.6, 0.05, 0.38); }, // thành tựu: lên năm âm + lấp lánh (14)
  levelup: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, null, i * 0.07, 0.006)); tone(523, 1, 'sine', 0.08, null, 0.3, 0.05); tone(1568, 1, 'sine', 0.05, null, 0.32, 0.06); smp('gong', 1.5, 0.22, 0.28); } // lên cấp: rải lên + hợp âm ngân + chiêng nhỏ (14)
};
// phát mẫu dựng sẵn của nhạc (chiêng...) trên bus hiệu ứng: 2 nút
function smp(name, rate, v, delay) { const B = eng && eng.B; if (!B || !B[name]) return; const t = now() + (delay || 0), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B[name]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(out); s.start(t); s.stop(t + Math.min(6, B[name].duration / rate)); }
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
const LOUD = { plunge: 0.45, shatter: 0.45, gbreak: 0.35, phase: 0.55, bodyslam: 0.3, shBash: 0.2, moon: 0.3, bclinch: 0.2, boom: 0.35, bigboom: 0.5, slam: 0.3, thunder: 0.4, ko: 0.5, break: 0.35, parry: 0.25, counter: 0.2, shotgun: 0.25, meteor: 0.3, dragon: 0.25, aura: 0.2, fall: 0.12, hitBig: 0.3 };
function hitMusic(d, b) { if (!eng) return; eng.duck(d, now()); eng.bump(b); }
// bí danh trong cùng một lượt xử lý sự kiện: logic.js phát sự kiện mô tả (chữ 'TÚM!', sóng chấn lớn...) ngay trước tiếng chung ('block', 'slam'...);
// moveSfx đặt bí danh để tiếng chung đó được thay bằng tiếng riêng (null = bỏ). Bí danh chỉ sống 4ms (một lượt vòng lặp sự kiện).
let alias = null, aliasT = -1, trace = null; // trace: chỉ dùng khi kiểm thử
function aka(from, to) { const t = performance.now(); if (!alias || t - aliasT > 4) alias = {}; aliasT = t; alias[from] = to; }
export function sfx(name) { if (!ctx()) return; if (alias && name in alias) { const a = alias[name]; delete alias[name]; if (performance.now() - aliasT < 4) { if (!a) return; name = a; } } const gk = GRP[name]; if (gk && swallow.has(gk)) { swallow.delete(gk); return; } if (!ok(name)) return; if (trace) trace.push(name); try { (SFX[name] || SFX.hit)(); } catch (e) { /* bỏ qua */ } if (LOUD[name]) hitMusic(LOUD[name], LOUD[name] * 0.3); }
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

// ---------- cơ chế đợt 4: đòn đặc biệt theo loại vũ khí, túm/quật, phá thủ, bổ nhào, đổi pha trùm ----------
// main.js gọi cho mọi sự kiện trận (trước xử lý mặc định); trả về true = đã tự phát tiếng, bỏ qua tiếng mặc định.
const SPS = { iai: 'iai', backstab: 'sweepB', poke: 'pokeS', crush: 'crushS', shBash: 'shBashS', plunge: 'plungeS' }; // tiếng vung riêng
const SPH = { backstab: 'stab', poke: 'pokeH', crush: 'crushH' }; // lớp thêm khi trúng
// trúng cước: chát da + thịch thân (nặng dần theo lực), quét chân thêm tiếng miết; tối đa 13 nút
function kickHit(e, low) { if (!ctx() || !ok('kimp')) return; const big = !!e.big, k = Math.min(1.4, Math.max(0.6, 0.6 + (e.dmg || 10) / 60) * (big ? 1.15 : 1));
  try { noise(0.01, 0.42 * k, 'bandpass', R(1800, 2400), null, 1, 0, 0.0008); noise(0.08 + 0.05 * k, 0.6 * k, 'lowpass', R(700, 900), 110, 0.8, 0.002, 0.003, true);
    if (low) noise(0.18, 0.24, 'bandpass', 1100, 380, 0.9, 0.004, 0.006); else tone(R(88, 100), 0.16, 'sine', 0.55 * k, 42, 0.003, 0.004);
    if (big || k > 1.05) { tone(56, 0.3, 'sine', 0.5, 28, 0.01, 0.006); noise(0.24, 0.16, 'lowpass', 380, 50, 0.7, 0.03, 0.02, true); } } catch (er) { /* bỏ qua */ }
  hitMusic(0.1 + 0.1 * k + (big ? 0.12 : 0), 0.04 * k + (big ? 0.05 : 0)); }
const PH = new WeakMap(), TXT = { 'TÚM!': ['block', 'clinch'], 'QUẬT NGÃ!': ['swing', 'heave'], 'BỊ TÚM!': ['chain', 'bclinch'], '!': ['counter', 'bgrab'] };
const byId = (b, id) => { if (!b || id == null) return null; for (const f of b.f) if (f.id === id) return f; return null; };
export function moveSfx(e, b, g) {
  const k = e.k;
  if (k === 'swing' && (e.kick || e.mv === 'grabMiss')) { aka('swing', null); aka('whiff', null); const m = e.mv;
    sfx(m === 'grabMiss' ? 'grabW' : m === 'slide' ? 'slideS' : m === 'lowKick' ? 'sweepS' : m === 'spinKick' || m === 'heelFin' || m === 'riseKick' || m === 'flyKick' ? 'kickSH' : 'kickS'); if (eng) eng.bump(0.012); return true; }
  if (k === 'swing') { const sp = SPS[e.mv]; if (!sp) return false; aka('swing', null); aka('whiff', null); if (e.mv === 'iai') aka('dash', null); sfx(sp); if (eng) eng.bump(0.02); return true; }
  if (k === 'hit') { const a = byId(b, e.by), m = a && a.mv && a.mv.id; if (m === 'throw') { swallow.add('hit'); return true; } // quật ngã: chỉ tiếng thân đập đất ('slam')
    if (e.leg) { swallow.add('hit'); kickHit(e, e.lvl === 'low'); return true; }
    if (m === 'shBash') { swallow.add('hit'); sfx('shBash'); return true; }
    const L = SPH[m]; if (!L) return false; impact(g || 'hand', e.big, e.dmg); sfx(L); return true; }
  if (k === 'land') { if (e.big) return false; if (e.soft) sfx('landH'); else aka('dash', 'step'); return false; } // lướt bước: logic phát 'land' rồi 'dash'
  if (k === 'dash') { aka('dash', 'dash'); return false; }
  if (k === 'shock') { if (e.big) aka('slam', 'plunge'); return false; }
  if (k === 'slam') { sfx('bodyslam'); return false; }
  if (k === 'lvlhit') { sfx('lvlcrack'); return true; }
  if (k === 'duck') { sfx('duckW'); return true; }
  if (k === 'wakeroll') { aka('dash', 'roll'); return true; }
  if (k === 'quickrise') { sfx('stomp'); return true; }
  if (k === 'grabmiss' || k === 'throw') return true;
  if (k === 'block') { if (b) for (const f of b.f) if (f.st === 'block' && f.crouch && Math.abs(f.x - e.x) < 90) { aka('block', 'blockLo'); break; } return false; }
  if (k === 'gbreak') { let cr = false; if (b) for (const f of b.f) if (f.st === 'atk' && f.mv && f.mv.id === 'crush' && Math.abs(f.x - e.x) < 320) cr = true; aka('break', cr ? 'shatter' : 'gbreak'); return false; }
  if (k === 'text') { const a = TXT[e.s]; if (a) aka(a[0], a[1]); return false; }
  if (k === 'aura' && e.f != null) { const f = byId(b, e.f); if (f && f.boss && f.ai) { const ph = (f.ai.bs ? f.ai.bs.ph : 0) + (f.ai.ph2 ? 0.5 : 0); if (ph > (PH.get(f) || 0)) { PH.set(f, ph); aka('aura', 'phase'); } } return false; }
  return false;
}

// ---------- âm nền theo bản đồ (rất nhẹ, theo âm lượng nhạc) ----------
// bake: lớp dựng sẵn một lần thành vòng lặp (mưa: hàng trăm hạt/giây chỉ tốn 2 nút); L: các lớp ồn lọc chạy liên tục [kiểu lọc, tần số, Q, âm lượng, LFO Hz, độ sâu LFO, ồn nâu]; drone: hai sin trầm; ev: nốt rời đặt lịch theo bộ hẹn giờ nhạc
const AMB = {
  temple: { L: [['lowpass', 520, 0.7, 0.5, 0.07, 0.45]] },
  bamboo: { L: [['bandpass', 900, 1.4, 0.55, 0.13, 0.6]] },
  roof: { L: [['lowpass', 260, 0.7, 0.6, 0.05, 0.3]], drone: 49 },
  snow: { L: [['bandpass', 1300, 6, 0.4, 0.09, 0.7]] },
  volcano: { L: [['lowpass', 140, 0.8, 1, 0.11, 0.5, 1]] },
  storm: { L: [['highpass', 2600, 0.6, 0.3, 0.04, 0.25]], drone: 41 },
  sakura: { L: [['bandpass', 700, 1.2, 0.45, 0.1, 0.55]] },
  void: { L: [['lowpass', 300, 0.7, 0.35, 0.06, 0.4]], drone: 55 },
  // đền mưa đêm: màn mưa rộng + tiếng rào trầm trên mái + lấp lánh hạt mưa; giọt rơi vũng nước, sấm rền xa
  shrine: { bake: 'rain', bv: 0.75, L: [['lowpass', 650, 0.6, 0.6, 0.08, 0.25, 1]], ev: 'rain' },
  // phế tích hoàng hôn: gió hú cộng hưởng + cát rít mảnh; từng cơn gió cuộn cát
  desert: { L: [['bandpass', 420, 2.4, 0.8, 0.045, 0.6], ['bandpass', 1700, 5, 0.16, 0.07, 0.45]], ev: 'wind' },
  // động pha lê: ù trầm của lòng đất + drone rất thấp; giọt nước rơi vang trong hang
  cavern: { L: [['lowpass', 170, 0.7, 0.6, 0.03, 0.3, 1], ['bandpass', 1200, 9, 0.07, 0.05, 0.4]], drone: 36.7, ev: 'cave' },
  // cổ chiến trường: gió đồng trống, trống trận vọng từ xa, tù và thấp thoáng
  field: { L: [['bandpass', 560, 1.5, 0.6, 0.06, 0.55], ['lowpass', 200, 0.7, 0.45, 0.04, 0.3, 1]], ev: 'war' }
};
// mưa: ồn hồng nhạt (màn mưa) + ~180 hạt/giây gõ lên đá/ngói (xung ngắn có cao độ ngẫu nhiên), 4s lặp liền (đuôi hoà vào đầu)
const BAKE = { rain: (sr) => { const L = 4, X = 0.15, n = Math.round((L + X) * sr), d = new Float32Array(n); let a = 0, b = 0, c = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = 0.97 * a + 0.03 * w; b = 0.6 * b + 0.4 * w; c = w - b; d[i] = 0.5 * (b - a) + 0.18 * c; }
  for (let k = 0; k < 180 * L; k++) { const st = (Math.random() * L * sr) | 0, f = 1500 + Math.random() * 4500, v = 0.15 + Math.random() * Math.random() * 0.9, w = 6.2832 * f / sr, len = (0.004 + Math.random() * 0.012) * sr;
    for (let j = 0; j < len && st + j < n; j++) d[st + j] += v * Math.sin(w * j * (1 - 0.3 * j / len)) * Math.exp(-5 * j / len); }
  const m = Math.round(L * sr), x = n - m; for (let i = 0; i < x; i++) { const g = i / x; d[i] = d[i] * g + d[m + i] * (1 - g); }
  const o = d.subarray(0, m); let pk = 0; for (let i = 0; i < m; i++) pk = Math.max(pk, Math.abs(o[i])); for (let i = 0; i < m; i++) o[i] *= 0.9 / pk; return o; } };
const baked = {};
let amb = null, ambMap = null, ambEv = null, ambNext = 0, ambE = null;
const ambVol = () => { vols(); return vMute ? 0 : vM * 0.16; };
function ambLevel(v, t, tau, lin) { for (const [g, k] of [[ambG, 1], [ambW, 0.6]]) { g.gain.cancelScheduledValues(t); if (lin) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + lin); } else g.gain.setTargetAtTime(v * k, t, tau); } }
function ambStop() { if (!amb) return; const t = ac.currentTime; ambLevel(0, t, 0.25); const a = amb; amb = null; ambEv = null; for (const n of a) { try { n.stop(t + 1.2); } catch (e) { /* */ } } } // dừng theo đồng hồ âm thanh (không phụ thuộc setTimeout)
function ambStart(id) {
  const P = AMB[id]; if (!P || !ctx()) return; const t = ac.currentTime + (amb ? 0.8 : 0.05), nodes = []; if (amb) ambStop(); // đổi vùng: lớp cũ tắt dần trước rồi lớp mới mới lên
  if (!ambE) { ambE = ac.createGain(); ambE.connect(ambG); ambE.connect(ambW); }
  if (P.bake) { let B = baked[P.bake]; if (!B) { const d = BAKE[P.bake](ac.sampleRate); B = baked[P.bake] = ac.createBuffer(1, d.length, ac.sampleRate); B.getChannelData(0).set(d); }
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B; s.loop = true; g.gain.value = P.bv; s.connect(g); g.connect(ambG); s.start(t, Math.random() * 3); nodes.push(s); }
  for (const [type, f, q, v, lf, d, brown] of P.L) {
    const s = ac.createBufferSource(); s.buffer = brown ? brownBuf : noiseBuf; s.loop = true; s.loopStart = 0; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = v;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = lf; lg.gain.value = f * d; lfo.connect(lg); lg.connect(fl.frequency);
    s.connect(fl); fl.connect(g); g.connect(ambG); s.start(t, Math.random() * 0.9); lfo.start(t); nodes.push(s, lfo);
  }
  if (P.drone) { const o = ac.createOscillator(), o2 = ac.createOscillator(), og = ac.createGain(); o.frequency.value = P.drone; o2.frequency.value = P.drone * 1.507; o.type = o2.type = 'sine'; og.gain.value = 0.18; o.connect(og); o2.connect(og); og.connect(ambG); o.start(t); o2.start(t); nodes.push(o, o2); }
  amb = nodes; ambEv = P.ev ? AEV[P.ev] : null; ambNext = t + 1.5; ambLevel(document.hidden ? 0 : ambVol(), t, 0, 2.5);
}
// nốt rời của nền: dựng bằng tone/noise nhưng đổ vào bus nền (theo âm lượng nhạc, có vang). f(t) trả về khoảng chờ tới nốt kế.
function aAt(t, fn) { const keep = out, k = tOff; out = ambE; tOff = t - ac.currentTime; try { fn(); } catch (e) { /* bỏ qua */ } out = keep; tOff = k; }
const AEV = {
  rain: (t) => { aAt(t, () => { const f = R(1800, 4200); tone(f, 0.035, 'sine', R(0.25, 0.6), f * 0.55, 0, 0.002); // giọt rơi vũng nước
      if (Math.random() < 0.3) noise(0.02, R(0.2, 0.5), 'bandpass', R(3000, 6000), null, 2, 0.01, 0.001); // hạt mưa gõ mái ngói
      if (Math.random() < 0.025) { noise(2.8, 1.6, 'lowpass', 260, 45, 0.6, 0.1, 0.5, true); tone(42, 2.2, 'sine', 0.8, 30, 0.1, 0.6); } }); // sấm rền xa
    return R(0.25, 0.9); },
  wind: (t) => { aAt(t, () => { const f = R(260, 380), d = R(2.4, 4); noise(d, R(0.9, 1.5), 'bandpass', f, f * R(1.8, 2.6), 3, 0, d * 0.45); // cơn gió hú lên rồi lặng
      noise(d * 0.8, R(0.25, 0.4), 'highpass', 4500, 7000, 0.7, d * 0.2, d * 0.35); }); // cát rít theo gió
    return R(3.5, 8); },
  cave: (t) => { aAt(t, () => { const f = R(900, 2100); tone(f, 0.09, 'sine', R(0.4, 0.8), f * 1.9, 0, 0.002); // giọt nước: "plink" vút lên
      if (Math.random() < 0.35) tone(f * 0.7, 0.07, 'sine', 0.25, f * 1.3, R(0.12, 0.3), 0.002); // giọt thứ hai
      if (Math.random() < 0.05) { noise(1.2, 0.9, 'lowpass', 500, 60, 0.7, 0.2, 0.05, true); noise(0.6, 0.15, 'bandpass', 2200, 800, 2, 0.3, 0.02); } }); // đá lở xa
    return R(0.6, 2.8); },
  war: (t) => { const n = 3 + ((Math.random() * 3) | 0), gap = R(0.42, 0.55); aAt(t, () => { for (let i = 0; i < n; i++) { const v = i === n - 1 ? 1 : R(0.55, 0.8); // một hồi trống trận vọng từ xa
        tone(R(46, 54), 0.55, 'sine', v, 30, i * gap, 0.006); noise(0.3, v * 0.55, 'lowpass', 320, 70, 0.7, i * gap, 0.004, true); }
      if (Math.random() < 0.3) { tone(110, 2.6, 'triangle', 0.22, 104, n * gap + 0.4, 0.8); tone(165, 2.4, 'sine', 0.09, 157, n * gap + 0.45, 0.8); } // tù và
      if (Math.random() < 0.5) noise(3.2, 1.1, 'bandpass', 300, 700, 2.5, 0.5, 1.4); }); // cơn gió đồng
    return R(5.5, 11); }
};
function ambTick(until) { if (!amb || !ambEv) return; if (ambNext < ac.currentTime) ambNext = ac.currentTime + 0.05; let n = 0; while (ambNext < until && n++ < 8) ambNext += ambEv(ambNext); }

// ---------- nhạc nền thích ứng (music.js): menu / theo bản đồ / trùm / nhạc hiệu thắng–thua ----------
// Bộ hẹn giờ 50ms chỉ đặt lịch trước 220ms trên đồng hồ âm thanh (không phụ thuộc độ trễ khung hình); tắt khi không có nhạc.
let want = null, lastFight = null, timer = 0, hintT = 0;
function pumpLoop() { if (!ac || !eng) return; vols(); if (document.hidden || ac.state !== 'running' || vMute || vM < 0.01) return; eng.pump(ac.currentTime + 0.22); ambTick(ac.currentTime + 0.22); } // tắt tiếng / nhạc = 0: không đặt nốt nào (bật lại thì nhảy tới đúng nhịp)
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
export const __test = { trace: (on) => { const t = trace; trace = on ? [] : null; return t; }, state: () => ({ ac: ac && ac.state, mode: eng && eng.mode, key: eng && eng.key, notes: eng && eng.notes, I: eng && +eng.I.toFixed(2), timer: !!timer }), attach(oac) { build(oac); vS = 0.8; vM = 0.4; vMute = false; volT = 1e15; const m = vM * 0.8; musicG.gain.value = m; musicW.gain.value = m; return { eng, sfx, impact, swingSfx, castSfx, moveSfx, amb: (id) => ambStart(id), ambTick: (t) => ambTick(t), names: () => Object.keys(SFX), at: (t) => { tOff = t; } }; } };
