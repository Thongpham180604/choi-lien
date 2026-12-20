// Chiến Hồn – âm thanh tự tổng hợp (Web Audio, không dùng tệp), tôn trọng nút tắt tiếng và âm lượng của cổng game.
// (đợt 14) bus sfx + nhạc + nền + vang đi qua bộ lọc "thời gian chậm" (tdl: thấp qua 20 kHz, hạ sâu khi KO/né hoàn hảo) trước khi vào lọc siêu trầm;
//   nhạc hiệu KO đi bus khô (koBus) vòng qua bộ lọc đó. Mật độ tiếng: ngân sách giọng theo ưu tiên + hệ số vk hạ âm lượng khi chồng dày.
// Chuỗi: hiệu ứng → 5 bus vị trí trái–phải → bus sfx ─┬→ lọc cắt siêu trầm 34 Hz → nén nhẹ (2.5:1, để lọt tiếng chát) → giới hạn đỉnh → master → cắt mềm (trần −1.1 dBFS) → loa
//        nhạc (music.js) → âm lượng nhạc ─┤ (bị nén nhỏ khi trúng đòn)      ↑
//        nền bản đồ ──────────────────────┘                                    │
//        gửi vang: sfx (ít) + nhạc ─────────→ vang phòng (mạng trễ hồi tiếp dùng chung) ┘
import { Music, makeReverb } from './music.js';
import { SKILL } from './data.js';
let ac = null, tdl = null, koBus = null, vk = 1, revIn = null, out = null, dst = null, pans = null, listenX = 0, posT = -1, noiseBuf = null, brownBuf = null, musicG = null, musicW = null, ambG = null, ambW = null, recent = 0, recentT = 0, eng = null, tOff = 0;
const S = () => ((window.Core || window.HubCore) && (window.Core || window.HubCore).settings ? (window.Core || window.HubCore).settings() : { sfx: 0.8, music: 0.5 });
const now = () => ac.currentTime + tOff;
function build(a) {
  ac = a;
  const clip = ac.createWaveShaper(), cv = new Float32Array(2048); // cắt mềm cuối chuỗi: tuyến tính tới 0.62, uốn tanh, không bao giờ vượt 0.88 (−1.1 dBFS)
  for (let i = 0; i < 2048; i++) { const x = i / 1023.5 - 1, m = Math.abs(x); cv[i] = Math.sign(x) * (m < 0.62 ? m : 0.62 + 0.26 * Math.tanh((m - 0.62) / 0.26)); }
  clip.curve = cv; clip.connect(ac.destination);
  const master = ac.createGain(); master.gain.value = 0.8; master.connect(clip);
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.1; lim.connect(master);
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 2.5; comp.attack.value = 0.012; comp.release.value = 0.25; comp.connect(lim); // nén keo nhẹ: tấn công chậm để giữ độ "chát" của va chạm
  const sub = ac.createBiquadFilter(); sub.type = 'highpass'; sub.frequency.value = 34; sub.Q.value = 0.6; sub.connect(comp); // cả bản phối: bỏ siêu trầm không nghe được (ồn nâu, đuôi vang) – giữ headroom cho nén
  tdl = ac.createBiquadFilter(); tdl.type = 'lowpass'; tdl.frequency.value = 20000; tdl.Q.value = 0.7; tdl.connect(sub); // "thời gian chậm": mặc định trong suốt
  koBus = ac.createGain(); koBus.connect(sub); // tiếng khô: không bị bộ lọc chậm làm đục
  const rev = makeReverb(ac, tdl); revIn = rev;
  out = ac.createGain(); outL = -1; out.connect(tdl); const ss = ac.createGain(); ss.gain.value = 0.1; out.connect(ss); ss.connect(rev); // đuôi vang của tiếng va chạm
  // 5 bus vị trí: tiếng đặt theo toạ độ người phát so với tâm khung hình (không tạo bộ pan cho từng tiếng)
  pans = [-0.5, -0.25, 0, 0.25, 0.5].map((v) => { if (!ac.createStereoPanner) return out; const p = ac.createStereoPanner(); p.pan.value = v; p.connect(out); return p; }); dst = pans[2];
  musicG = ac.createGain(); musicG.gain.value = 0; musicG.connect(tdl); musicW = ac.createGain(); musicW.gain.value = 0; musicW.connect(rev);
  ambG = ac.createGain(); ambG.gain.value = 0; ambG.connect(tdl); ambW = ac.createGain(); ambW.gain.value = 0; ambW.connect(rev); // nốt rời của nền (giọt nước, trống xa) gửi thêm vào vang, mở/tắt cùng ambG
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
// mở khoá âm thanh: iOS Safari chỉ cho chạy trong touchend/click (touchstart không đủ) và cần phát một bộ đệm câm trong chính cử chỉ đó;
// trạng thái 'interrupted' (cuộc gọi, Siri, khoá máy) cũng phải resume ở cử chỉ kế tiếp
let unl = false;
function unlock() { const fresh = !ac, a = ctx(); if (!a) return; if (a.state !== 'running' && a.state !== 'closed' && !document.hidden) { try { a.resume(); } catch (e) { /* */ } }
  if (!unl) { try { const s = a.createBufferSource(); s.buffer = a.createBuffer(1, 1, 22050); s.connect(a.destination); s.start(0); unl = true; } catch (e) { /* */ } }
  if (fresh && want) musicMode(want.mode, want.opt); }
['pointerdown', 'keydown', 'touchstart', 'touchend', 'click'].forEach((e) => window.addEventListener(e, unlock, { capture: true, passive: true }));
// ẩn tab: tạm dừng hẳn AudioContext (không tốn CPU), hiện lại thì chạy tiếp đúng nhịp
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { if (ac.state === 'running') ac.suspend(); } else if (ac.state !== 'running' && ac.state !== 'closed') ac.resume(); });
window.addEventListener('pageshow', () => { if (ac && ac.state !== 'running' && ac.state !== 'closed' && !document.hidden) ac.resume().catch(() => {}); });
const muted = () => !!(window.Hub && Hub.sound && Hub.sound.muted);
// giới hạn số tiếng trong 60ms và chống lặp cùng một tiếng quá dày (đạn liên thanh, nhiều đòn cùng lúc)
// ngân sách giọng: mỗi tiếng được nhận giữ một "giọng" ước lượng (0.35s, tiếng dài hơn theo LONGV); foley (bước chân, vải...) chỉ được khi còn ≤ 9 giọng,
// tiếng chính tối đa 18. Hệ số vk hạ âm lượng tiếng mới khi đang chồng dày (đánh liên hồi không cộng dồn thành tường âm)
const lastBy = {}, VO = [], FOLR = /^(step\d|turn|grip|dcl|gcl|lnd|jmp|scl|draw)$/, LONGV = { ko: 1.6, bigboom: 1.3, boom: 0.8, thunder: 1.1, phase: 1.5, plunge: 0.9, shatter: 0.6, moon: 2, imp: 0.3, swing: 0.3 };
function ok(name) { if (!ac || document.hidden) return false; vols(); if (vMute) return false; const t = now();
  if (t - recentT > 0.06) { recentT = t; recent = 0; } if (++recent > 6) return false;
  if (name && t - (lastBy[name] || -1) < 0.028) return false;
  let n = 0; for (let i = VO.length - 1; i >= 0; i--) if (VO[i] < t) VO.splice(i, 1); n = VO.length;
  if (n >= (FOLR.test(name || '') ? 9 : 18)) return false; lastBy[name] = t; VO.push(t + (LONGV[name] || 0.35));
  vk = n > 4 ? 1 / Math.sqrt(1 + (n - 4) * 0.14) : 1;
  outV(); return true; }
// âm lượng tổng: chỉ ghi AudioParam khi đổi (mỗi lần ghi là một thông điệp sang luồng âm thanh; foley gọi 60–120 lần/giây)
let outL = -1; function outV() { const v = vS * 0.8; if (v !== outL) { outL = v; out.gain.value = v; koBus.gain.value = v; } }
// ---------- khối dựng: mỗi tiếng chỉ 2–3 nút ----------
function tone(f, d, type, v, f2, delay, atk) { const t = now() + (delay || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); v *= vk; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + (atk || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + 0.02); }
function noise(d, v, type, f, f2, q, delay, atk, brown) { const t = now() + (delay || 0), s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = brown ? brownBuf : noiseBuf; s.loop = true; fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f || 1200, t); if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + d); fl.Q.value = q || 0.8;
  v *= vk; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + (atk || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl); fl.connect(g); g.connect(dst); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02); }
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
  fall: () => bodyFall(gmat(0), 1),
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
  click: () => { noise(0.005, 0.16, 'bandpass', 4200, null, 1.4, 0, 0.0004); tone(1500, 0.022, 'triangle', 0.07, 1200, 0.001, 0.001); },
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
    s.connect(fl); fl.connect(g); g.connect(dst); s.start(t, Math.random() * 0.5); s.stop(t + 0.72); },
  jump: () => noise(0.09, 0.12, 'bandpass', 450, 1400, 1, 0, 0.01),
  dash: () => noise(0.18, 0.28, 'bandpass', 1100, 3200, 1.3, 0, 0.02),
  pdodge: () => { tone(1200, 0.5, 'sine', 0.12, 300, 0, 0.01); noise(0.5, 0.25, 'bandpass', 3000, 300, 2, 0, 0.02); tone(98, 0.45, 'sine', 0.3, 60); },
  counter: () => { metal(880, 0.25, 0.08); tone(110, 0.2, 'square', 0.14, 55); },
  // KO (bus khô, vòng qua bộ lọc chậm): chát cuối + sụt siêu trầm + chiêng trầm; ù tai mảnh; hai nhịp tim trong lúc chậm; luồng khí "thời gian trở lại" dâng lên đúng lúc hết chậm (~0.9s)
  ko: () => { noise(0.1, 0.6, 'highpass', 1600, 700, 0.7, 0, 0.001); tone(60, 1.5, 'sine', 0.36, 24, 0, 0.006); noise(1, 0.32, 'lowpass', 520, 40, 0.7, 0, 0.004, true); smp('gong', 0.5, 0.17, 0.02);
    tone(3150, 1.7, 'sine', 0.018, 3080, 0.12, 0.25); for (const d of [0.34, 0.58, 1.12, 1.36]) { tone(54, 0.16, 'sine', d < 1 ? 0.34 : 0.24, 36, d, 0.006); noise(0.09, d < 1 ? 0.18 : 0.12, 'lowpass', 220, 60, 0.7, d, 0.004, true); }
    noise(0.95, 0.3, 'bandpass', 260, 2400, 1.1, 0.42, 0.8); tone(110, 1.4, 'triangle', 0.16, 55, 0.05, 0.02); }, // 18
  coin: () => { tone(1976, 0.12, 'triangle', 0.09); metal(2637, 0.25, 0.07, 0.06); },
  level: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, null, i * 0.08, 0.008)); },
  // giao diện: tiếng tách gọn, không chói
  ui: () => { noise(0.006, 0.15, 'bandpass', 3600, null, 1.6, 0, 0.0004); tone(1250, 0.03, 'sine', 0.065, 980, 0.001, 0.001); }, // tách gỗ gọn: xung 6ms + thân rất ngắn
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
function smp(name, rate, v, delay) { const B = eng && eng.B; if (!B || !B[name]) return; const t = now() + (delay || 0), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B[name]; s.playbackRate.value = rate; g.gain.value = v * vk; s.connect(g); g.connect(dst); s.start(t); s.stop(t + Math.min(6, B[name].duration / rate)); }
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
const DRY = { ko: 1 };
export function sfx(name) { if (!ctx()) return; here(); if (alias && name in alias) { const a = alias[name]; delete alias[name]; if (performance.now() - aliasT < 4) { if (!a) return; name = a; } } const gk = GRP[name]; if (gk && swallow.has(gk)) { swallow.delete(gk); return; } if (!ok(name)) return; if (trace) trace.push(name);
  const keep = dst; if (DRY[name]) { dst = koBus; vk = 1; } try { (SFX[name] || SFX.hit)(); } catch (e) { /* bỏ qua */ } dst = keep; if (LOUD[name]) hitMusic(LOUD[name], LOUD[name] * 0.3); }
// ---------- thời gian chậm (đợt 14): KO / né hoàn hảo – cả bản phối (sfx, nhạc, nền, vang) chìm xuống như nghe dưới nước rồi mở lại ----------
// lo: tần số cắt sâu nhất, hold: giữ (s, đồng hồ âm thanh), rel: mở lại. Nhạc hiệu KO đi bus khô nên vẫn rõ.
let slowT = -1;
function slowMo(lo, hold, rel, atk) { if (!tdl) return; const t = ac.currentTime + tOff, f = tdl.frequency, q = tdl.Q; if (t < slowT && lo > f.value) return; slowT = t + hold + rel;
  if (f.cancelAndHoldAtTime) f.cancelAndHoldAtTime(t); else { f.cancelScheduledValues(t); f.setValueAtTime(f.value, t); } q.cancelScheduledValues(t);
  f.exponentialRampToValueAtTime(lo, t + (atk || 0.08)); f.setValueAtTime(lo, t + (atk || 0.08) + hold); f.exponentialRampToValueAtTime(20000, t + (atk || 0.08) + hold + rel);
  q.setValueAtTime(q.value, t); q.linearRampToValueAtTime(1.6, t + (atk || 0.08)); q.setValueAtTime(1.6, t + (atk || 0.08) + hold); q.linearRampToValueAtTime(0.7, t + (atk || 0.08) + hold + rel); }
// gọi từ sự kiện trúng đòn (biết loại vũ khí, độ mạnh)
const PW = { hand: { g: 'hand', draw: { t: 'none' } }, blade: { g: 'blade', draw: { t: 'blade' } }, pole: { g: 'pole', draw: { t: 'pole' } }, heavy: { g: 'heavy', id: 'hammer', draw: {} }, shield: { g: 'shield', id: 'sshield', draw: {} } };
export function impact(g, big, dmg, w, mv) { swallow.add('hit'); if (!ctx()) return; here(); if (!ok('imp')) return; const k = Math.min(1.4, Math.max(0.6, Math.min(1.35, 0.6 + (dmg || 10) / 60)) * (big ? 1.15 : 1));
  try { if (g === 'gun' || !matHit(w || PW[g] || PW.hand, mv, k, !!big, false)) (IMP[g] || IMP.hand)(k, !!big); } catch (e) { /* bỏ qua */ } hitMusic(0.12 + 0.12 * k + (big ? 0.12 : 0), 0.05 * k + (big ? 0.05 : 0)); }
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
CAST.venom = () => { noise(0.3, 0.22, 'bandpass', 900, 500, 3, 0, 0.05); tone(180, 0.3, 'sawtooth', 0.05, 120, 0.02, 0.05); }; // sủi bọt độc
CAST.blood = () => { tone(70, 0.35, 'sine', 0.35, 45, 0, 0.02); tone(74, 0.35, 'sawtooth', 0.05, 47, 0, 0.04); noise(0.25, 0.2, 'lowpass', 500, 150, 1.5, 0.05, 0.03, true); }; // mạch máu đập
// ---------- chiêu nhiều lớp (đợt 14): GOM (dâng theo đúng thời gian niệm) → PHÓNG (màu hệ + luồng bật) → TRÚNG (lớp hệ trên tiếng thân) ----------
// CH: [tần số gom đầu, cuối, Q, kiểu sóng lõi, lõi đầu, lõi cuối]
const CH = { fire: [260, 2200, 0.9, 'sawtooth', 110, 220], bolt: [1500, 6500, 2.5, 'square', 220, 880], wind: [380, 2600, 2, 'sine', 0, 0], ice: [2200, 7000, 5, 'sine', 880, 1760], earth: [90, 420, 0.8, 'sine', 45, 70],
  dark: [140, 900, 1.6, 'sawtooth', 55, 82], blade: [2600, 8000, 4, 'triangle', 660, 1320], body: [200, 900, 1, 'sine', 60, 110], aid: [800, 3200, 2, 'sine', 523, 1047], ult: [80, 2600, 1, 'sawtooth', 41, 110],
  ki: [400, 3600, 2.2, 'sine', 165, 660], venom: [500, 1500, 3, 'triangle', 140, 200], blood: [120, 700, 1.4, 'sine', 50, 80] };
let skT = -1;
function skillCast(g, T, boss) {
  const c = CH[g] || CH.ki, big = g === 'ult' || boss || T > 0.7;
  if (T > 0.12) { noise(T + 0.05, big ? 0.34 : 0.24, 'bandpass', c[0], c[1], c[2], 0, T * 0.92, c[0] < 300); cloth(0.16, 0, big); // gom: dải ồn màu hệ dâng tới đúng lúc phóng
    if (c[4]) { tone(c[4], T + 0.04, c[3], c[3] === 'sine' ? 0.22 : 0.07, c[5], 0, T * 0.9); if (big) tone(c[4] * 1.006, T + 0.04, 'sine', 0.2, c[5] * 1.006, 0, T * 0.85); } }
  tOff += T; try { (CAST[g] || SFX.cast)(); noise(0.22, big ? 0.3 : 0.2, 'bandpass', 1800, 320, 1.2, 0, 0.006); tone(big ? 70 : 96, big ? 0.32 : 0.18, 'sine', big ? 0.45 : 0.3, big ? 32 : 46, 0, 0.004); } finally { tOff -= T; } // phóng: màu hệ + luồng bật + cú đẩy trầm
}
const SKI = {
  fire: () => { noise(0.35, 0.42, 'lowpass', 2200, 300, 0.8, 0, 0.004); noise(0.4, 0.12, 'highpass', 3500, null, 0.7, 0.03, 0.05); }, // phừng + lách tách
  bolt: () => { noise(0.02, 0.55, 'highpass', 2500, null, 0.7, 0, 0.0005); for (let i = 0; i < 2; i++) tone(R(700, 1600), 0.04, 'square', 0.06, R(200, 400), 0.01 + i * 0.03, 0.001); },
  wind: () => noise(0.3, 0.34, 'bandpass', 1800, 500, 1.6, 0, 0.01),
  ice: () => { noise(0.2, 0.36, 'highpass', 4000, 2200, 0.7, 0, 0.001); metal(R(2400, 3000), 0.4, 0.06, 0.004); tone(R(3500, 4200), 0.25, 'sine', 0.03, null, 0.03, 0.002); }, // vỡ băng leng keng
  earth: () => { noise(0.3, 0.55, 'lowpass', 600, 60, 0.7, 0, 0.003, true); for (let i = 0; i < 3; i++) knock(R(240, 420), 0.14, 0.05 + i * R(0.05, 0.1)); },
  dark: () => { tone(48, 0.4, 'sine', 0.5, 30, 0, 0.004); tone(96, 0.3, 'sawtooth', 0.06, 50, 0, 0.004); noise(0.3, 0.2, 'bandpass', 600, 150, 2, 0, 0.02); },
  blade: () => { noise(0.008, 0.38, 'highpass', 5200, null, 0.7, 0, 0.0005); noise(0.12, 0.3, 'bandpass', 5200, 1400, 1.8, 0.002, 0.004); },
  body: () => { tone(72, 0.24, 'sine', 0.45, 38, 0, 0.004); }, ki: () => { noise(0.25, 0.4, 'bandpass', 2400, 400, 1, 0, 0.003); tone(140, 0.3, 'sine', 0.35, 50, 0, 0.004); },
  ult: () => { tone(44, 0.6, 'sine', 0.6, 26, 0, 0.004); noise(0.5, 0.45, 'lowpass', 1600, 60, 0.7, 0, 0.003, true); }, venom: () => noise(0.25, 0.3, 'bandpass', 900, 300, 3, 0, 0.01),
  blood: () => { tone(60, 0.3, 'sine', 0.5, 34, 0, 0.004); noise(0.12, 0.28, 'lowpass', 900, 200, 1, 0, 0.003, true); }, aid: () => {}
};
function skillHit(g, e) { const k = Math.min(1.3, 0.7 + (e.dmg || 20) / 160); const F = FXB(); if (F) fxp(F.flesh, 'fl', 0.55 * k, 0.8 * J(0.08), 0); else thud(0.4 * k); (SKI[g] || SKI.ki)(); if (e.big) tone(R(58, 70), 0.32, 'sine', 0.45, 30, 0.006, 0.005); }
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
function act(name, fn) { if (!ctx() || !ok(name)) return false; try { return fn() !== false; } catch (er) { return false; } }
const KSFX = { grabMiss: 'grabW', slide: 'slideS', lowKick: 'sweepS' };
export function moveSfx(e, b, g) {
  const k = e.k; if (!ctx()) return false; here();
  const fe = e.f != null && typeof e.f !== 'object' ? byId(b, e.f) : null; if (e.x != null) pos(e.x); else if (fe) pos(fe.x);
  if (k === 'ko') { slowMo(480, 1, 1.3, 0.07); if (eng) eng.duck(0.6, now()); return false; }
  if (k === 'pdodge') { slowMo(2400, 0.3, 0.45, 0.04); return false; }
  if (k === 'cast') { const S = SKILL[e.id]; if (!S) { if (e.id === 'boss') { swallow.add('cast'); act('cast', () => skillCast('dark', Math.min(1.2, e.t || 0.6), true)); } return false; }
    swallow.add('cast'); act('cast', () => skillCast(S.g, Math.max(0, Math.min(1.4, e.t != null ? e.t : S.cast || 0.3)))); hitMusic(S.g === 'ult' ? 0.3 : 0.1, S.g === 'ult' ? 0.15 : 0.04); return true; }
  if (k === 'hit' && e.sk && SKILL[e.sk]) { const t = now(); if (t - skT > 0.09 && ok('skimp')) { skT = t; try { skillHit(SKILL[e.sk].g, e); } catch (er) { /* */ } hitMusic(0.14 + (e.big ? 0.14 : 0), 0.05); }
    if (!g || g === 'gun' || typeof e.w !== 'string') { swallow.add('hit'); return true; } }
  if (k === 'swing' && (e.kick || e.mv === 'grabMiss')) { aka('swing', null); aka('whiff', null); const m = e.mv;
    if (KSFX[m] || !FXB() || !fe) sfx(KSFX[m] || (m === 'spinKick' || m === 'heelFin' || m === 'riseKick' || m === 'flyKick' ? 'kickSH' : 'kickS'));
    else act('kick', () => swingFoley(fe, e, 'kick')); if (eng) eng.bump(0.012); return true; }
  if (k === 'swing') { const sp = SPS[e.mv];
    if (!sp) { if (!g || g === 'gun' || !fe || !FXB()) return false; aka('swing', null); aka('whiff', null); act('swing', () => swingFoley(fe, e, g)); if (eng) eng.bump(e.heavy ? 0.02 : 0.012); return true; }
    aka('swing', null); aka('whiff', null); if (e.mv === 'iai') aka('dash', null); sfx(sp); act('scl', () => cloth(0.25, 0)); if (eng) eng.bump(0.02); return true; }
  if (k === 'hit') { const a = byId(b, e.by), m = a && a.mv && a.mv.id; if (m === 'throw') { swallow.add('hit'); return true; } // quật ngã: chỉ tiếng thân đập đất ('slam')
    if (e.leg) { swallow.add('hit'); if (!FXB() || !act('kimp', () => matHit(null, m, Math.min(1.4, Math.max(0.6, 0.6 + (e.dmg || 10) / 60) * (e.big ? 1.15 : 1)), !!e.big, true))) kickHit(e, e.lvl === 'low'); else hitMusic(0.12 + (e.big ? 0.14 : 0.04), 0.05 + (e.big ? 0.05 : 0)); return true; }
    if (m === 'shBash') { swallow.add('hit'); sfx('shBash'); return true; }
    const L = SPH[m]; if (L) { impact(g || 'hand', e.big, e.dmg, a && a.w, m); sfx(L); return true; }
    if (e.sk || !a || !a.w || !g || g === 'gun') return false; impact(g, e.big, e.dmg, a.w, m); return true; }
  if (k === 'block' || k === 'parry') { // vật liệu hai bên: bên đỡ (đang thủ gần điểm chạm / e.f) và bên đánh (đang ra đòn gần đó / e.by)
    let d = fe, a = e.by != null ? byId(b, e.by) : null, dd = 140, da = 260;
    if (b) for (const f of b.f) { const x = Math.abs(f.x - e.x); if (!d && f.st === 'block' && x < dd) { dd = x; d = f; } if (!a && f.st === 'atk' && x < da && (!d || f.team !== d.team)) { da = x; a = f; } }
    if (!FXB()) { if (k === 'block' && d && d.crouch) aka('block', 'blockLo'); return false; }
    const par = k === 'parry', mv = a && a.mv && a.mv.id; aka(k, null);
    act(par ? 'parry' : 'block', () => { const r = matBlock(a ? wmat(a.w) : 'steel', d ? wmat(d.w) : 'steel', e.force != null ? e.force : par ? 1 : 0.5, par, /slash|cut|cleave|lash/i.test(mv || '')); if (d && d.crouch) foot(gmat(d.y), 0.7, 'scuff', 0.9, 0.01); return r; });
    hitMusic(par ? 0.25 : 0.1, par ? 0.075 : 0.02); return false; }
  if (k === 'land') { const f = fe || (b && b.f.find((q) => Math.abs(q.x - e.x) < 16 && Math.abs(q.y - e.y) < 4)), m = gmat(e.y || 0);
    if (e.big) { act('fall', () => bodyFall(m, f && f.beast ? 1.3 : 1)); hitMusic(0.12, 0.036); return true; }
    if (e.soft) { sfx('landH'); act('lnd', () => foot(m, 1.2, 'land', 0.85)); return false; }
    if (f && f.st === 'run') { aka('dash', 'step'); act('lnd', () => foot(m, 0.9, 'scuff', 1)); return false; } // lướt bước: logic phát 'land' rồi 'dash'
    act('lnd', () => foot(m, 0.95, 'land', 1)); return false; }
  if (k === 'jump') { if (!FXB()) return false; aka('jump', null); act('jmp', () => { foot(gmat(e.y || 0), 0.85, 'scuff', 1.05); cloth(0.22, 0.02); }); return true; }
  if (k === 'die') { const f = fe; if (!FXB()) return false; act('die', () => bodyFall(gmat(0), f && f.beast ? 1.3 : 1, 0.32)); return true; }
  if (k === 'dash') { aka('dash', 'dash'); return false; }
  if (k === 'shock') { if (e.big) aka('slam', 'plunge'); return false; }
  if (k === 'slam') { sfx('bodyslam'); return false; }
  if (k === 'lvlhit') { sfx('lvlcrack'); return true; }
  if (k === 'duck') { sfx('duckW'); return true; }
  if (k === 'wakeroll') { aka('dash', 'roll'); return true; }
  if (k === 'quickrise') { sfx('stomp'); return true; }
  if (k === 'grabmiss' || k === 'throw') return true;
  if (k === 'gbreak') { let cr = false; if (b) for (const f of b.f) if (f.st === 'atk' && f.mv && f.mv.id === 'crush' && Math.abs(f.x - e.x) < 320) cr = true; aka('break', cr ? 'shatter' : 'gbreak'); return false; }
  if (k === 'text') { const a = TXT[e.s]; if (a) aka(a[0], a[1]); return false; }
  if (k === 'aura' && e.f != null) { const f = byId(b, e.f); if (f && f.boss && f.ai) { const ph = (f.ai.bs ? f.ai.bs.ph : 0) + (f.ai.ph2 ? 0.5 : 0); if (ph > (PH.get(f) || 0)) { PH.set(f, ph); aka('aura', 'phase'); } } return false; }
  return false;
}

// =====================================================================================================
// ---------- FOLEY ĐỢT 8: tiếng theo vật liệu (kho mẫu dựng sẵn ở music.js → mỗi lớp chỉ 2 nút) ----------
// Va chạm = vật liệu bên đánh × vật liệu bên đỡ; bước chân theo nền bản đồ; vải sột soạt khi đổi hướng, ra đòn, né;
// rút vũ khí đầu hiệp, da chuôi siết khi vào thế thủ; đòn vung có hiệu ứng Doppler (cao độ lên khi lưỡi lao tới, xuống khi đi qua)
// và đỉnh tiếng trùng đúng khung đánh của đòn. Mọi lớp chọn ngẫu nhiên biến thể + tốc độ phát → không có hai nhát giống hệt nhau.
// =====================================================================================================
const FXB = () => eng && eng.B && eng.B.fx;
const lastV = {};
// phát một mẫu trong kho: tránh lặp lại biến thể vừa dùng, đổi tốc độ ±; 2 nút
function fxp(set, key, v, rate, delay, mx) {
  if (!set || !set.length || v < 0.003) return; let i = (Math.random() * set.length) | 0; if (set.length > 1 && i === lastV[key]) i = (i + 1 + ((Math.random() * (set.length - 1)) | 0)) % set.length; lastV[key] = i;
  const b = set[i], t = now() + (delay || 0), s = ac.createBufferSource(), g = ac.createGain(); let L = b.duration / rate; s.buffer = b; s.playbackRate.value = rate; g.gain.value = v * vk; if (mx && mx < L) { L = mx; g.gain.setTargetAtTime(0, t + mx * 0.6, mx * 0.1); } // lớp phụ nhỏ: cắt đuôi sớm (đỡ CPU)
  s.connect(g); g.connect(dst); s.start(t); s.stop(t + L + 0.02);
}
const J = (a) => 1 + (Math.random() * 2 - 1) * a; // dao động ngẫu nhiên quanh 1
// vị trí trái–phải: tiếng của sự kiện đặt theo toạ độ thế giới so với tâm (cặp đấu); chỉ sống trong một lượt xử lý sự kiện
function pos(x) { if (!pans || x == null || !isFinite(x)) return; dst = pans[Math.max(0, Math.min(4, Math.round((x - listenX) / 260) + 2))]; posT = performance.now(); }
function here() { if (pans && performance.now() - posT > 4) dst = pans[2]; }

// ---------- vật liệu ----------
const WOODH = new Set(['bat', 'club', 'guitar', 'sign', 'oar', 'broom', 'ship']);
const WOODS = new Set(['fan', 'umbrella', 'tessen', 'featherfan', 'warfan']);
function wmat(w) { // vật liệu phần vũ khí chạm vào: steel thép mỏng | iron sắt/khối nặng | wood | flesh (tay trần) | chain | leather
  if (!w) return 'flesh'; if (w.kind === 'gun') return 'iron'; const d = w.draw || {}, id = w.tpl || w.base || w.id;
  if (w.g === 'blade') return 'steel';
  if (w.g === 'pole') return d.t === 'whip' ? (d.tip ? 'chain' : 'leather') : 'wood';
  if (w.g === 'heavy') return WOODH.has(id) ? 'wood' : 'iron';
  if (w.g === 'shield') return WOODS.has(id) ? 'wood' : 'iron';
  return d.t === 'none' || !d.t ? 'flesh' : d.t === 'tonfa' ? 'wood' : 'steel';
}
function edge(w, mv) { // đòn trúng bằng lưỡi sắc? (kiếm, mũi giáo/lưỡi hái, móng vuốt, katar)
  if (!w || w.kind === 'gun') return false; const d = w.draw || {};
  if (w.g === 'blade') return true;
  if (w.g === 'pole') return d.t === 'whip' ? d.tip === 'sickle' : !!d.tip && mv !== 'spin';
  if (w.g === 'hand') return d.t === 'claw' || d.t === 'katar';
  return w.g === 'heavy' && /axe|cleav|pick|scy/.test(w.tpl || w.base || w.id);
}
// nền bản đồ: đá, gỗ, đất, tuyết, ướt; bục nổi trên cao thường là gỗ
const GMAT = { temple: 'stone', bamboo: 'dirt', roof: 'wood', snow: 'snow', volcano: 'stone', storm: 'wet', sakura: 'dirt', void: 'stone', desert: 'dirt', cavern: 'stone', shrine: 'wet', field: 'dirt', dojo: 'wood' };
const PMAT = { snow: 'snow', cavern: 'stone', void: 'stone', volcano: 'stone' };
let fB = null, gMap = 'temple';
function gmat(y) { return y < -4 ? PMAT[gMap] || 'wood' : GMAT[gMap] || 'stone'; }

// ---------- bước chân, tiếp đất, ngã ----------
// v: lực (0–1.5); kind: 'step' | 'scuff' (miết/xoay gót) | 'land' (hai chân)
function foot(m, v, kind, rate, delay) {
  const F = FXB(); if (!F) { if (kind !== 'step') noise(0.08, 0.15 * v, 'lowpass', 900, 200, 0.7, delay || 0, 0.004, true); return; }
  const set = F.step[m] || F.step.stone, r = (rate || 1) * J(0.08), soft = m === 'snow' || m === 'dirt' ? 1.15 : 1;
  if (kind === 'land') { fxp(set, 's' + m, 0.42 * v * soft, r * 0.9, delay); fxp(set, 's' + m, 0.3 * v * soft, r * 0.97, (delay || 0) + 0.025 + Math.random() * 0.02); }
  else if (kind === 'scuff') fxp(set, 's' + m, 0.24 * v * soft, r * 1.12, delay);
  else fxp(set, 's' + m, 0.28 * v * soft, r, delay);
}
function cloth(v, delay, heavy) { const F = FXB(); if (F) fxp(F.cloth, 'cl', v, J(0.12) * (heavy ? 0.82 : 1), delay); else noise(0.14, 0.08 * v, 'bandpass', 1600, 900, 0.8, delay || 0, 0.04); }
// thân người đổ xuống: thịch thân + vật liệu nền (tuyết lún, nước bắn, ván gỗ dội) + vạt áo + nảy nhẹ lần hai; 10–12 nút
function bodyFall(m, v, delay) {
  const F = FXB(), d = delay || 0; if (!F) { thud(0.7 * v); return; }
  fxp(F.flesh, 'bf', 0.75 * v, 0.52 * J(0.06), d); foot(m, 1.5 * v, 'land', 0.72, d + 0.004); cloth(0.5 * v, d + 0.01, true);
  fxp(F.flesh, 'bf2', 0.28 * v, 0.7 * J(0.08), d + 0.13 + Math.random() * 0.06, 0.25); tone(56, 0.3, 'sine', 0.42 * v, 30, d, 0.004);
  if (m === 'wet') foot('wet', 1.2 * v, 'scuff', 0.85, d + 0.03);
}

// ---------- va chạm theo vật liệu ----------
// hit: đòn trúng người. a: vũ khí bên đánh, k: lực 0.6–1.4, big: đòn nặng, leg: đòn chân
function matHit(a, mvId, k, big, leg) {
  const F = FXB(), m = leg ? 'kick' : wmat(a); if (!F) return false;
  const sharp = !leg && edge(a, mvId);
  // lớp chát đầu (< 10ms) cho cảm giác trúng, theo vật liệu
  if (sharp) { fxp(F.cut, 'cut', 0.7 * k, J(0.12) * (a && a.g === 'heavy' ? 0.75 : 1), 0); fxp(F.flesh, 'fl', 0.42 * k, 1.05 * J(0.08), 0.003); if (!SPH[mvId]) noise(0.006, 0.3 * k, 'highpass', 5200, null, 0.7, 0, 0.0005); } // lưỡi xé vải + thịt
  else if (m === 'wood') { fxp(F.wood, 'wd', 0.55 * k, J(0.1), 0); fxp(F.flesh, 'fl', 0.6 * k, 0.95 * J(0.08), 0.002); } // cán gỗ "cốc" vào thân
  else if (m === 'iron') { fxp(F.flesh, 'fl', 0.85 * k, 0.72 * J(0.06), 0); fxp(F.ring, 'rgI', 0.06 * k, 0.55 * J(0.08), 0.001, 0.5); noise(0.012, 0.38 * k, 'bandpass', 2000, null, 0.9, 0, 0.0008); } // khối sắt: thịch đặc + rung kim loại tắt nhanh
  else if (m === 'chain' || m === 'leather') { noise(0.008, 0.45 * k, 'highpass', 3200, null, 0.7, 0, 0.0005); fxp(F.flesh, 'fl', 0.5 * k, 1.2 * J(0.08), 0.002); if (m === 'chain') fxp(F.tick, 'tk', 0.12 * k, J(0.15), 0.01); }
  else if (m === 'kick') { fxp(F.flesh, 'fl', 0.75 * k, 0.88 * J(0.08), 0); if (big) cloth(0.35 * k, 0.004); } // ống chân/mu bàn chân vào thân + ống quần phất
  else { fxp(F.flesh, 'fl', 0.72 * k, (m === 'steel' ? 1.08 : 1.18) * J(0.08), 0); if (m === 'steel') fxp(F.tick, 'tk', 0.08 * k, 0.8 * J(0.1), 0.002); } // nắm đấm: "bạch" gọn
  const wt = a && !leg ? a.wt || 0 : 0; if (!sharp && (m === 'iron' || m === 'wood') && wt > 0.35) tone(R(52, 64), 0.2 + 0.2 * wt, 'sine', (0.25 + 0.35 * wt) * k, 30, 0.003, 0.004); // khối tù nặng: thân trầm dội vào ngực
  else if (sharp && !big) tone(R(92, 108), 0.12, 'sine', 0.22 * k, 50, 0.004, 0.004); // lưỡi vào thân: thịch ngắn (không máu me)
  if (big && !SPH[mvId]) { tone(R(70, 82), 0.3, 'sine', 0.5 * k, 40, 0.006, 0.005); if (!sharp) noise(0.05, 0.22 * k, 'bandpass', R(1400, 1900), 700, 1.2, 0.004, 0.002); } // đòn nặng: dội lồng ngực + tiếng "rắc"
  return true;
}
// đỡ đòn: vũ khí bên đánh chạm vũ khí/cẳng tay bên đỡ. F0: lực 0–1. par: đỡ gạt (parry)
function matBlock(am, dm, F0, par, slash) {
  const F = FXB(); if (!F) return false; const k = 0.6 + 0.5 * (F0 || 0.5), metal = (x) => x === 'steel' || x === 'iron' || x === 'chain';
  if (metal(am) && metal(dm)) { // thép chạm thép: chuông ngẫu nhiên mỗi lần (6 biến thể × tốc độ) + tiếng miết lưỡi
    const low = am === 'iron' || dm === 'iron', rt = (low ? 0.62 : 1) * (par ? 1.22 : 1) * J(0.13);
    fxp(F.ring, 'rg', (par ? 0.42 : 0.3) * k, rt, 0, par ? 0 : 0.8); if (par || Math.random() < 0.5) fxp(F.ring, 'rg2', 0.12 * k, rt * 1.5 * J(0.05), 0.004, 0.45);
    if (slash || par) noise(par ? 0.26 : 0.14, (par ? 0.2 : 0.13) * k, 'bandpass', par ? 6500 : 4800, par ? 2600 : 2200, 2.2, 0.006, 0.004); // lưỡi trượt dọc lưỡi
    if (low) noise(0.1, 0.35 * k, 'lowpass', 900, 150, 0.8, 0, 0.003, true);
  } else if (am === 'wood' || dm === 'wood') { // gỗ: "cốc" khô, có thép thì thêm tiếng cắn vào gỗ
    fxp(F.wood, 'wd', 0.5 * k, (am === dm ? 1.1 : 0.9) * J(0.1), 0); if (am === dm) fxp(F.wood, 'wd2', 0.32 * k, 1.25 * J(0.1), 0.006 + Math.random() * 0.01);
    if (metal(am) || metal(dm)) { fxp(F.tick, 'tk', 0.16 * k, 0.7 * J(0.1), 0.001); noise(0.04, 0.2 * k, 'bandpass', 3600, 1800, 1.5, 0.002, 0.001); }
  } else { // cẳng tay/da: đỡ bằng thân – thịch nén + vải
    fxp(F.flesh, 'fl', 0.42 * k, 1.25 * J(0.08), 0); cloth(0.3 * k, 0.005); if (metal(am)) fxp(F.tick, 'tk', 0.1 * k, J(0.1), 0.002);
  }
  if (par) tone(R(180, 210), 0.2, 'sine', 0.3, 90, 0.004, 0.004); // gạt: lực dội về tay
  return true;
}

// ---------- tiếng vung (Doppler theo tốc độ lưỡi; đỉnh đúng khung đánh) ----------
// kind: blade | pole | heavy | hand | kick | chain. pre: thời gian tới khung đánh, act: độ dài khung đánh, spd: tốc độ tương đối (1 = trung bình), spin: số vòng
// wt: khối lượng vũ khí 0–1 (đợt 14) → nặng: tốc độ phát thấp hơn (trầm, dài), to hơn, thêm luồng khí dày dội trầm; nhẹ mà nhanh: tiếng rít hẹp dải ở đỉnh
function whoosh(kind, pre, act, spd, heavy, spin, wt) {
  const F = FXB(), set = F && F.sw && F.sw[kind]; wt = wt == null ? (heavy ? 0.7 : 0.35) : wt; if (set) { // mẫu dựng sẵn (2 nút/lượt): tốc độ phát = tốc độ lưỡi → nhanh thì cao và gọn hơn (Doppler tự nhiên)
    const sp = Math.max(0.72, Math.min(1.45, Math.sqrt(spd))), A = Math.max(0.1, act), n = spin > 1 ? Math.round(spin * 1.5) : 1, per = A * spin / n, v0 = { blade: 0.42, pole: 0.48, heavy: 0.62, hand: 0.32, kick: 0.38, chain: 0.36 }[kind] || 0.4, mw = 1.12 - 0.32 * wt;
    let tp0 = 0, L0 = 0;
    for (let i = 0; i < n; i++) { const rt = sp * mw * J(0.05) * (heavy ? 0.92 : 1) * (n > 1 ? 1.15 : 1), L = set[0].duration / rt, tp = pre + A * 0.45 + i * per; if (!i) { tp0 = tp; L0 = L; }
      fxp(set, 'sw' + kind, v0 * (heavy ? 1.15 : 1) * (0.88 + 0.3 * wt) * Math.min(1.25, 0.7 + 0.35 * sp) * (n > 1 && i < n - 1 ? 0.75 : 1), rt, Math.max(0, tp - L * 0.46)); }
    if (wt >= 0.5 && kind !== 'hand') { const d = Math.max(0.16, L0 * 0.8); noise(d, (0.18 + 0.3 * (wt - 0.5)) * (heavy ? 1.2 : 1), 'lowpass', 120, 360, 0.8, Math.max(0, tp0 - d * 0.55), d * 0.5, true); } // khối nặng rẽ không khí
    else if ((kind === 'blade' || kind === 'chain') && sp > 1.08 && wt < 0.45) { const w = Math.max(0.04, A * 0.4); noise(w * 2.2, 0.1 * sp, 'bandpass', R(4200, 5200), R(6500, 8000), 6, Math.max(0, tp0 - w), w, false); } // lưỡi mảnh xé gió
    return; }
  const sp = Math.max(0.7, Math.min(1.45, Math.sqrt(spd))), P = {
    blade: [1500, 2.2, 0.5, false], pole: [620, 1.5, 0.5, false], heavy: [300, 1.1, 0.62, true], hand: [700, 1.2, 0.3, false], kick: [480, 1.1, 0.36, false], chain: [1100, 3, 0.4, false] }[kind] || [800, 1.3, 0.4, false];
  const [f0, q, vv, brown] = P, lead = Math.min(0.12, 0.05 + 0.04 / sp), t0 = now() + Math.max(0, pre - lead), A = Math.max(0.12, act * 1.3), len = lead + A * (spin || 1) + (heavy ? 0.2 : 0.14), pk = lead + A * 0.45;
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(), fc = f0 * sp * J(0.12) * (1.1 - 0.3 * wt), v = vv * vk * (heavy ? 1.25 : 1) * Math.min(1.3, 0.7 + 0.35 * sp);
  s.buffer = brown ? brownBuf : noiseBuf; s.loop = true; fl.type = 'bandpass'; fl.Q.value = q * J(0.15);
  // Doppler: lưỡi lao tới → tần số dâng lên đỉnh, đi qua → tụt xuống dưới mức ban đầu
  fl.frequency.setValueAtTime(fc * 0.62, t0); fl.frequency.exponentialRampToValueAtTime(fc * (1.2 + 0.15 * sp), t0 + pk); fl.frequency.exponentialRampToValueAtTime(fc * 0.55, t0 + len);
  g.gain.setValueAtTime(0.0001, t0);
  if (spin > 1) { const n = Math.round(spin * 1.5), per = (len - lead) / n; g.gain.exponentialRampToValueAtTime(v * 0.6, t0 + lead); for (let i = 0; i < n; i++) { g.gain.exponentialRampToValueAtTime(v * 0.25, t0 + lead + per * (i + 0.15)); g.gain.exponentialRampToValueAtTime(v, t0 + lead + per * (i + 0.6)); } } // xoay vòng: nhiều lượt "vù" nối nhau
  else g.gain.exponentialRampToValueAtTime(v, t0 + pk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  s.connect(fl); fl.connect(g); g.connect(dst); s.start(t0, Math.random() * 0.5); s.stop(t0 + len + 0.03);
  if (kind === 'blade' || kind === 'chain') { // lưỡi mỏng xé gió: tiếng rít hẹp dải phía trên, chỉ quanh đỉnh
    const s2 = ac.createBufferSource(), f2 = ac.createBiquadFilter(), g2 = ac.createGain(), tp = t0 + pk, w = Math.max(0.05, A * 0.5);
    s2.buffer = noiseBuf; s2.loop = true; f2.type = 'bandpass'; f2.Q.value = 7 * J(0.2); f2.frequency.setValueAtTime(fc * 2.6, tp - w); f2.frequency.exponentialRampToValueAtTime(fc * 3.4 * sp, tp); f2.frequency.exponentialRampToValueAtTime(fc * 2.1, tp + w);
    g2.gain.setValueAtTime(0.0001, tp - w); g2.gain.exponentialRampToValueAtTime(v * 0.55 * sp, tp); g2.gain.exponentialRampToValueAtTime(0.0001, tp + w * 1.3);
    s2.connect(f2); f2.connect(g2); g2.connect(dst); s2.start(tp - w, Math.random() * 0.5); s2.stop(tp + w * 1.3 + 0.03);
  } else if (heavy || kind === 'heavy') noise(len * 0.8, v * 0.5, 'lowpass', 160, 380, 0.7, Math.max(0, pre - lead) + pk * 0.5, pk * 0.5, true); // khối nặng: luồng gió dày dội trầm
}
const SPIN = { spin: 2, spinKick: 1.4, heelFin: 1.2, sweep: 1.3, saw: 1 };
// đòn thường (không phải đòn đặc biệt đã có tiếng riêng): vải động tác + Doppler đúng khung + bước trụ chân
function swingFoley(f, e, g) {
  const mv = f && f.mv, sc = f && f.sc || 1; if (!mv) return false; const a0 = mv.a0 || 0.12, a1 = mv.a1 || a0 + 0.1, act = Math.max(0.04, a1 - a0), w = f.w || {}, leg = !!e.kick;
  const reach = leg ? 70 : w.reach || 80, spd = reach / 80 * 0.11 / act, pre = Math.max(0, a0 - (f.t || 0));
  const kind = leg ? 'kick' : wmat(w) === 'chain' ? 'chain' : g === 'blade' || (g === 'hand' && edge(w)) ? 'blade' : g === 'pole' ? 'pole' : g === 'heavy' || (g === 'shield' && wmat(w) === 'iron') ? 'heavy' : 'hand';
  const heavy = !!e.heavy || (w.wt || 0) >= 0.6, spin = SPIN[e.mv] || (mv.spin ? 1.6 : 1);
  if (heavy || spin > 1 || (leg && Math.random() < 0.6) || Math.random() < 0.2) cloth(0.22 + (heavy ? 0.12 : 0) + (leg ? 0.08 : 0), Math.max(0, pre * 0.3), heavy || sc > 1.2); // thân xoay, vạt áo theo (đòn nhẹ liên tiếp: không phải nhát nào cũng nghe vải)
  whoosh(kind, pre, act, spd, heavy, spin, leg ? 0.3 : Math.max(0, Math.min(1, w.wt || 0)) * (sc > 1.2 ? 1.2 : 1));
  if (f.ground && !String(e.mv || '').includes('air')) foot(gmat(f.y), heavy ? 1.1 : 0.75, 'scuff', heavy ? 0.85 : 1, pre * 0.6); // chân trụ xoay/miết khi tung đòn
  return true;
}

// ---------- rút vũ khí đầu hiệp ----------
function drawSfx(w, d) {
  const F = FXB(); if (!F || !w) return; const m = wmat(w), g = w.g;
  if (w.kind === 'gun') { SFX.reload(); return; }
  if (g === 'blade') { // lưỡi rời bao: tiếng miết kim loại dài dâng cao độ, kết bằng tiếng ngân mảnh
    const L = 0.22 + Math.random() * 0.16; tone(3300, 0.018, 'square', 0.035, 2400, d, 0.001);
    noise(L, 0.16, 'bandpass', 2200, 7000, 4, d + 0.02, L * 0.6); fxp(F.ring, 'rgD', 0.06, 2.3 * J(0.08), d + 0.02 + L * 0.9); fxp(F.tick, 'tk', 0.06, J(0.1), d + 0.02 + L);
  } else if (g === 'pole') { whoosh(m === 'chain' ? 'chain' : 'pole', d + 0.12, 0.2, 0.9, false, 1.6); if (m === 'wood') fxp(F.wood, 'wd', 0.3, 0.75 * J(0.08), d + 0.55); else fxp(F.tick, 'tk', 0.12, 0.9, d + 0.5); } // xoay cán rồi chống xuống đất
  else if (g === 'heavy') { fxp(F.creak, 'ck', 0.22, J(0.08), d); if (m === 'iron') fxp(F.ring, 'rgI', 0.08, 0.42 * J(0.06), d + 0.3); else fxp(F.wood, 'wd', 0.28, 0.6, d + 0.3); foot(gmat(0), 1, 'land', 0.6, d + 0.31); } // đặt khối nặng xuống
  else if (g === 'shield') { fxp(F.creak, 'ck', 0.18, J(0.1), d); if (m === 'iron') fxp(F.ring, 'rgI', 0.07, 0.75 * J(0.06), d + 0.22); else cloth(0.4, d + 0.2); }
  else { fxp(F.creak, 'ck', 0.16, 1.2 * J(0.1), d); fxp(F.creak, 'ck', 0.12, 1.35 * J(0.1), d + 0.3); if (m === 'steel') fxp(F.tick, 'tk', 0.06, 1.3, d + 0.45); } // siết băng tay / găng
}

// ---------- vòng lặp foley mỗi khung hình (main.js gọi) ----------
// bước chân bám đúng nhịp dáng đi của paint.js (cùng công thức pha gait: sải theo vận tốc, chân chống/nhấc), đổi hướng → vải, vào thủ → da chuôi
const FS = new WeakMap(); let TEST = false;
export function foley(b, dt) {
  if (!b || !b.f || !ac || !eng || !eng.B || document.hidden || (!TEST && ac.state !== 'running')) return; vols(); if (vMute) return;
  gMap = (b.map && b.map.id) || gMap; let p = null, q = null, dq = 1e9;
  for (const f of b.f) if (!f.dead && f.team === 0 && (!p || f.ctrl === 'human')) p = f;
  if (p) for (const f of b.f) if (!f.dead && f.team !== p.team) { const d = Math.abs(f.x - p.x); if (d < dq) { dq = d; q = f; } }
  listenX = p ? (q && dq < 900 ? (p.x + q.x) / 2 : p.x) : 0;
  if (b !== fB) { fB = b; let i = 0; for (const f of b.f) if (f.main !== false && !f.beast && f.w && i < 4) { const x = f.x, w = f.w, d = 0.35 + 0.45 * i++; setTimeout(() => { if (fB !== b || !ac) return; here(); pos(x); if (!ok('draw')) return; try { drawSfx(w, 0); } catch (e) { /* bỏ qua */ } }, d * 1000); } }
  if (!(dt > 0)) return; outV();
  for (const f of b.f) {
    let s = FS.get(f); if (!s) { s = { ph: 0.4, vx: 0, st: f.st, n: 0 }; FS.set(f, s); }
    const st = f.st, spd = Math.abs(f.vx || 0), sc = f.sc || 1, w = f.w || {}, heavy = w.g === 'heavy' || (w.wt || 0) >= 0.7;
    if (!f.dead && f.ground && spd > 15 && (st === 'idle' || st === 'run' || st === 'block' || st === 'walk')) {
      const sp = Math.min(1.15, spd / 340), r = Math.min(1, sp), blk = st === 'block', run = blk ? 0 : Math.max(0, Math.min(1, (sp - 0.45) / 0.4)), fw = f.vx * (f.face || 1) >= 0 ? 1 : -1;
      const S = (blk ? 34 : 40 + 30 * r) * (fw < 0 ? 0.8 : 1) * (heavy ? 0.9 : 1), duty = blk ? 0.66 : 0.62 - 0.26 * run, ph = s.ph + spd * duty / (S * sc) * dt;
      if (Math.floor(ph * 2) !== Math.floor(s.ph * 2) && ok('step' + (s.n++ & 1))) { pos(f.x); foot(gmat(f.y), (0.35 + 0.55 * r + 0.3 * run) * (blk ? 0.7 : 1) * (1 + (w.wt || 0) * 0.3) * (f.beast ? 1.4 : 1) * Math.min(1.4, sc), 'step', (heavy ? 0.9 : 1) / Math.sqrt(sc) * (f.beast ? 0.8 : 1)); }
      s.ph = ph % 1;
    } else if (!f.ground) s.ph = 0.4; // bước đầu tiên sau khi tiếp đất/khởi động đến sớm
    if (!f.dead && f.ground && spd > 160 && s.vx && Math.sign(f.vx) !== Math.sign(s.vx) && Math.abs(s.vx) > 160 && ok('turn')) { pos(f.x); cloth(0.22, 0); foot(gmat(f.y), 0.8, 'scuff', 0.9); } // đổi hướng gấp: gót miết + vải
    if (st !== s.st) {
      if (st === 'block' && !f.dead && ok('grip')) { pos(f.x); const F = FXB(); fxp(F.creak, 'ck', 0.1, J(0.12) * (heavy ? 0.85 : 1.1), 0, 0.25); } // vào thế thủ: da chuôi siết + áo
      else if (st === 'dodge' && ok('dcl')) { pos(f.x); cloth(0.4, 0, true); }
      else if (st === 'getup' && ok('gcl')) { pos(f.x); cloth(0.3, 0.05, true); foot(gmat(f.y), 0.8, 'scuff', 0.85, 0.12); }
    }
    s.st = st; s.vx = f.vx || 0;
  }
  here();
}

// ---------- âm nền theo bản đồ (rất nhẹ, theo âm lượng nhạc) ----------
// bake: lớp dựng sẵn một lần thành vòng lặp (mưa: hàng trăm hạt/giây chỉ tốn 2 nút); L: các lớp ồn lọc chạy liên tục [kiểu lọc, tần số, Q, âm lượng, LFO Hz, độ sâu LFO, ồn nâu]; drone: hai sin trầm; ev: nốt rời đặt lịch theo bộ hẹn giờ nhạc
const AMB = {
  // đền hoàng hôn: gió chiều qua tán phong + dế bắt đầu kêu, chuông chùa đồng vọng xa, chuông gió mái hiên
  temple: { L: [['lowpass', 520, 0.7, 0.5, 0.07, 0.45]], ev: 'dusk' },
  // rừng trúc: lá xào xạc theo cơn gió, thân trúc va nhau lốc cốc, chim chích hót
  bamboo: { L: [['bandpass', 900, 1.4, 0.55, 0.13, 0.6], ['bandpass', 2600, 1.2, 0.12, 0.2, 0.5]], ev: 'grove' },
  // mái phố đêm: mưa phùn trên ngói + ù thành phố xa; máng xối nhỏ giọt, sấm rất xa
  roof: { bake: 'rain', bv: 0.32, L: [['lowpass', 260, 0.7, 0.6, 0.05, 0.3]], drone: 49, ev: 'city' },
  // đỉnh tuyết: gió núi rít qua đèo, từng cơn giật cuốn tuyết, cờ phướn quất phần phật
  snow: { L: [['bandpass', 1300, 6, 0.4, 0.09, 0.7], ['lowpass', 380, 0.7, 0.4, 0.05, 0.5, 1]], ev: 'gust' },
  // lò dung nham: ù trầm lòng núi, bong bóng dung nham ục ục, xì hơi nóng, đá lăn
  volcano: { L: [['lowpass', 140, 0.8, 1, 0.11, 0.5, 1]], ev: 'lava' },
  // thung lũng sấm: màn mưa nặng + gió; sấm do scene.js gọi đúng lúc tia chớp loé (ambThunder)
  storm: { bake: 'rain', bv: 0.95, L: [['highpass', 2600, 0.6, 0.3, 0.04, 0.25], ['bandpass', 500, 1.4, 0.4, 0.06, 0.5]], drone: 41 },
  // đảo anh đào: gió xuân nhẹ, chuông gió thuỷ tinh, chim họa mi
  sakura: { L: [['bandpass', 700, 1.2, 0.45, 0.1, 0.55]], ev: 'spring' },
  // hư không: ù trầm + tiếng ngân thuỷ tinh rời rạc trôi trong vang dài
  void: { L: [['lowpass', 300, 0.7, 0.35, 0.06, 0.4]], drone: 55, ev: 'ether' },
  // sân võ đường buổi sớm: gió nhẹ, chim sẻ ríu rít, tiếng kiếm gỗ va nhau từ sân bên, chuông sớm
  dojo: { L: [['lowpass', 600, 0.7, 0.4, 0.06, 0.4], ['bandpass', 2200, 1.1, 0.06, 0.17, 0.5]], ev: 'yard' },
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
const baked = {}, ambBuf = {};
// dựng sẵn nền ồn lọc: mỗi lớp [kiểu lọc, tần số, Q, âm lượng, LFO Hz, độ sâu, ồn nâu] → cộng vào một bộ đệm; LFO làm tròn thành số chu kỳ nguyên trong vòng lặp → nối liền
function bakeAmb(L) {
  const hi = L.some(([ty, f, q, v, lf, d]) => ty === 'highpass' || f * (1 + d) > 2400), sr = hi ? ac.sampleRate : ac.sampleRate / 2, LEN = 12, X = 0.5, m = Math.round(LEN * sr), n = m + Math.round(X * sr), o = new Float32Array(n);
  for (const [ty, f, q, v, lf, d, brown] of L) { const lq = Math.max(1, Math.round(lf * LEN)) / LEN, p0 = Math.random() * 6.283; let x1 = 0, x2 = 0, y1 = 0, y2 = 0, B0 = 0, B1 = 0, B2 = 0, A1 = 0, A2 = 0, br = 0;
    for (let i = 0; i < n; i++) {
      if ((i & 63) === 0) { const fc = Math.min(sr * 0.45, Math.max(20, f * (1 + d * Math.sin(p0 + 6.2832 * lq * i / sr)))), w = 6.2832 * fc / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
        if (ty === 'lowpass') { B0 = (1 - c) / 2 / a0; B1 = (1 - c) / a0; B2 = B0; } else if (ty === 'highpass') { B0 = (1 + c) / 2 / a0; B1 = -(1 + c) / a0; B2 = B0; } else { B0 = al / a0; B1 = 0; B2 = -al / a0; } A1 = -2 * c / a0; A2 = (1 - al) / a0; }
      let x = Math.random() * 2 - 1; if (brown) { br = (br + 0.02 * x) / 1.02; x = br * 3.5; }
      const y = B0 * x + B1 * x1 + B2 * x2 - A1 * y1 - A2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] += v * y; } }
  for (let i = 0; i < n - m; i++) { const g = i / (n - m); o[i] = o[i] * g + o[m + i] * (1 - g); }
  const b = ac.createBuffer(1, m, sr); b.getChannelData(0).set(o.subarray(0, m)); return b;
}
let amb = null, ambMap = null, ambEv = null, ambNext = 0, ambE = null;
const ambVol = () => { vols(); return vMute ? 0 : vM * 0.16; };
function ambLevel(v, t, tau, lin) { for (const [g, k] of [[ambG, 1], [ambW, 0.6]]) { g.gain.cancelScheduledValues(t); if (lin) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + lin); } else g.gain.setTargetAtTime(v * k, t, tau); } }
function ambStop() { if (!amb) return; const t = ac.currentTime; ambLevel(0, t, 0.25); const a = amb; amb = null; ambEv = null; for (const n of a) { try { n.stop(t + 1.2); } catch (e) { /* */ } } } // dừng theo đồng hồ âm thanh (không phụ thuộc setTimeout)
function ambStart(id) {
  const P = AMB[id]; if (!P || !ctx()) return; const t = ac.currentTime + (amb ? 0.8 : 0.05), nodes = []; if (amb) ambStop(); // đổi vùng: lớp cũ tắt dần trước rồi lớp mới mới lên
  if (!ambE) { ambE = ac.createGain(); ambE.connect(ambG); ambE.connect(ambW); }
  if (P.bake) { let B = baked[P.bake]; if (!B) { const d = BAKE[P.bake](ac.sampleRate); B = baked[P.bake] = ac.createBuffer(1, d.length, ac.sampleRate); B.getChannelData(0).set(d); }
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B; s.loop = true; g.gain.value = P.bv; s.connect(g); g.connect(ambG); s.start(t, Math.random() * 3); nodes.push(s); }
  { let B = ambBuf[id]; if (!B) { for (const k in ambBuf) delete ambBuf[k]; B = ambBuf[id] = bakeAmb(P.L); } // các lớp gió/ù lọc + LFO dựng sẵn thành MỘT vòng lặp 12s: 2 nút thay vì 5 nút/lớp (bộ lọc điều biến liên tục rất tốn CPU)
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B; s.loop = true; g.gain.value = 1; s.connect(g); g.connect(ambG); s.start(t, Math.random() * B.duration); nodes.push(s); }
  if (P.drone) { const o = ac.createOscillator(), o2 = ac.createOscillator(), og = ac.createGain(); o.frequency.value = P.drone; o2.frequency.value = P.drone * 1.507; o.type = o2.type = 'sine'; og.gain.value = 0.18; o.connect(og); o2.connect(og); og.connect(ambG); o.start(t); o2.start(t); nodes.push(o, o2); }
  amb = nodes; ambEv = P.ev ? AEV[P.ev] : null; ambNext = t + 1.5; ambLevel(document.hidden ? 0 : ambVol(), t, 0, 2.5);
}
// nốt rời của nền: dựng bằng tone/noise nhưng đổ vào bus nền (theo âm lượng nhạc, có vang). f(t) trả về khoảng chờ tới nốt kế.
function aAt(t, fn) { const keep = dst, k = tOff, kv = vk; dst = ambE; vk = 1; tOff = t - ac.currentTime; try { fn(); } catch (e) { /* bỏ qua */ } dst = keep; tOff = k; vk = kv; }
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
// chim nhỏ: chuỗi tiếng líu vút lên/xuống; bell: chuông đồng (các hoạ âm không hài hoà, tắt rất dài); chime: chuông gió thuỷ tinh
const chirp = (f, n, v, d0) => { for (let i = 0; i < n; i++) { const ff = f * R(0.92, 1.1); tone(ff, R(0.04, 0.08), 'sine', v * R(0.6, 1), ff * R(1.15, 1.5), d0 + i * R(0.07, 0.13), 0.004); } };
const bell = (f, v, d0) => { for (const [k, a, d] of [[1, 1, 7], [2.02, 0.5, 5], [2.76, 0.35, 4], [3.93, 0.22, 3], [5.4, 0.12, 2]]) tone(f * k, d, 'sine', v * a, f * k * 0.998, d0, 0.006); noise(0.08, v * 0.3, 'bandpass', f * 6, null, 3, d0, 0.002); };
const chime = (v, d0) => { const B = [1568, 1760, 2093, 2349, 2637]; for (let i = 0, n = 2 + ((Math.random() * 3) | 0); i < n; i++) { const f = B[(Math.random() * B.length) | 0]; tone(f, R(1.4, 2.4), 'sine', v * R(0.5, 1), f * 0.999, d0 + i * R(0.12, 0.35), 0.002); tone(f * 2.71, 0.5, 'sine', v * 0.2, null, d0 + i * 0.2, 0.002); } };
const knock = (f, v, d0) => { tone(f, 0.09, 'triangle', v, f * 0.8, d0, 0.001); noise(0.05, v * 0.5, 'bandpass', f * 2.2, null, 4, d0, 0.001); };
Object.assign(AEV, {
  dusk: (t) => { aAt(t, () => { const k = Math.random(); if (k < 0.55) { for (let j = 0; j < 3 + ((Math.random() * 4) | 0); j++) for (let i = 0; i < 3; i++) tone(R(4300, 4500), 0.018, 'sine', 0.12, null, j * 0.32 + i * 0.04, 0.002); } // dế
      else if (k < 0.7) bell(R(78, 92), 0.5, 0); else chime(0.1, 0); }); return R(1.6, 4.5); },
  grove: (t) => { aAt(t, () => { const k = Math.random(); if (k < 0.4) { const f = R(500, 700); for (let i = 0; i < 2 + ((Math.random() * 3) | 0); i++) knock(f * R(0.9, 1.15), R(0.25, 0.45), i * R(0.18, 0.4)); } // thân trúc va nhau
      else if (k < 0.75) chirp(R(2600, 3800), 3 + ((Math.random() * 4) | 0), 0.14, 0); else noise(R(1.8, 3), R(0.6, 0.9), 'bandpass', R(1800, 2600), R(3200, 4200), 0.9, 0, 0.8); }); return R(1.2, 3.8); }, // cơn gió lùa lá
  city: (t) => { aAt(t, () => { const f = R(1200, 2600); tone(f, 0.04, 'sine', R(0.2, 0.45), f * 0.6, 0, 0.002); if (Math.random() < 0.4) tone(f * 0.8, 0.04, 'sine', 0.2, f * 0.5, R(0.25, 0.5), 0.002); // máng xối nhỏ giọt
      if (Math.random() < 0.04) { noise(3.2, 0.9, 'lowpass', 220, 40, 0.6, 0.2, 0.9, true); tone(38, 2.6, 'sine', 0.5, 28, 0.2, 0.8); } }); return R(0.5, 1.6); }, // sấm rất xa
  gust: (t) => { aAt(t, () => { const d = R(2.2, 4.2), f = R(700, 1100); noise(d, R(0.9, 1.4), 'bandpass', f, f * R(1.6, 2.2), 2.4, 0, d * 0.4); noise(d * 0.7, R(0.25, 0.4), 'highpass', 5000, 8000, 0.7, d * 0.25, d * 0.3); // cơn gió giật cuốn tuyết
      if (Math.random() < 0.5) for (let i = 0; i < 6; i++) noise(0.06, R(0.15, 0.3), 'bandpass', R(500, 900), null, 1.2, d * 0.3 + i * R(0.09, 0.14), 0.004); }); return R(3, 7.5); }, // cờ phướn quất
  lava: (t) => { aAt(t, () => { const k = Math.random(); if (k < 0.6) { for (let i = 0; i < 1 + ((Math.random() * 3) | 0); i++) { const f = R(70, 140); tone(f, R(0.12, 0.25), 'sine', R(0.5, 0.9), f * R(1.6, 2.4), i * R(0.1, 0.3), 0.01); } } // ục ục
      else if (k < 0.85) noise(R(1, 1.8), R(0.3, 0.5), 'highpass', 3000, 5000, 0.7, 0, 0.15); else { noise(1.6, 1, 'lowpass', 300, 50, 0.7, 0, 0.1, true); for (let i = 0; i < 5; i++) knock(R(180, 320), 0.18, 0.2 + i * R(0.12, 0.25)); } }); return R(0.8, 2.6); }, // xì hơi / đá lăn
  spring: (t) => { aAt(t, () => { const k = Math.random(); if (k < 0.5) chirp(R(2200, 3200), 4 + ((Math.random() * 5) | 0), 0.12, 0); else if (k < 0.85) chime(0.12, 0); else noise(R(2, 3), 0.6, 'bandpass', 900, 1500, 1, 0, 1); }); return R(1.5, 4.2); },
  ether: (t) => { aAt(t, () => { const B = [220, 261.6, 329.6, 392, 440, 523.3], f = B[(Math.random() * B.length) | 0] * (Math.random() < 0.3 ? 2 : 1); tone(f, R(3, 5), 'sine', R(0.12, 0.22), f * 1.003, 0, R(1, 1.8)); tone(f * 1.5, R(2.5, 4), 'sine', 0.06, f * 1.505, 0.3, 1.5); }); return R(2.5, 6); },
  yard: (t) => { aAt(t, () => { const k = Math.random(); if (k < 0.45) chirp(R(3400, 4600), 2 + ((Math.random() * 4) | 0), 0.1, 0); // chim sẻ
      else if (k < 0.75) { const n = 2 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) knock(R(820, 980), R(0.14, 0.24), i * R(0.22, 0.45)); } // kiếm gỗ sân bên
      else if (k < 0.82) bell(R(110, 124), 0.32, 0); else noise(R(2, 3.2), 0.5, 'bandpass', 700, 1200, 1, 0, 1); }); return R(1.4, 3.6); }
});
// sấm đi kèm tia chớp nền (scene.js gọi đúng lúc loé): xa → trễ & trầm & nhỏ; gần → tiếng rạch giòn rồi rền
export function ambThunder(dist) { if (!amb || !ac || ambMap !== 'storm') return; const d = Math.max(0, Math.min(1, dist)), t = ac.currentTime + 0.15 + d * 2.2;
  aAt(t, () => { if (d < 0.4) noise(0.25, 0.9 * (1 - d), 'highpass', 1500, 600, 0.6, 0, 0.003); noise(2.6 + d * 1.6, 1.4 - d * 0.6, 'lowpass', 520 - d * 300, 40, 0.6, 0.05, 0.06 + d * 0.4, true); tone(46, 2.2, 'sine', 0.9 - d * 0.4, 28, 0.05, 0.1 + d * 0.3); for (let i = 0; i < 3; i++) noise(0.9, (0.6 - d * 0.3) * R(0.5, 1), 'lowpass', 300, 60, 0.7, 0.5 + i * R(0.3, 0.7), 0.2, true); }); }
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
export const __test = { trace: (on) => { const t = trace; trace = on ? [] : null; return t; }, state: () => ({ ac: ac && ac.state, mode: eng && eng.mode, key: eng && eng.key, notes: eng && eng.notes, I: eng && +eng.I.toFixed(2), timer: !!timer }), attach(oac) { build(oac); TEST = true; vS = 0.8; vM = 0.4; vMute = false; volT = 1e15; const m = vM * 0.8; musicG.gain.value = m; musicW.gain.value = m; out.gain.value = vS * 0.8; return { eng, foley, wm: wmat, fx: { foot, bodyFall, matHit, matBlock, whoosh, drawSfx, cloth, pos, swingFoley, setMap: (m) => { gMap = m; } }, sfx, impact, swingSfx, castSfx, moveSfx, amb: (id) => ambStart(id), ambTick: (t) => ambTick(t), names: () => Object.keys(SFX), at: (t) => { tOff = t; } }; } };
