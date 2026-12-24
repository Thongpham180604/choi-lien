// Thủ Giường – âm thanh tự sinh (Web Audio): tiếng bước, đặt/phá khối, đòn đánh, nổ, nhạc nền nhẹ
const SLUG = 'thu-giuong';
let pickT = 0, pickN = 0;
let ctx = null, master = null, sfx = null, mus = null, noiseBuf = null, listener = { x: 0, y: 0, z: 0, yaw: 0 }, ok = false;
function settings() { try { return window.HubCore.settings(); } catch (e) { return { sfx: 1, music: 0.6, muted: {} }; } }
export function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
    ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(master);
    sfx = ctx.createGain(); sfx.connect(comp); mus = ctx.createGain(); mus.connect(comp);
    const n = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, n, n); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    ok = true; applyVol();
  } catch (e) { ctx = null; }
}
export function applyVol() { if (!ctx) return; const s = settings(); const m = s.muted && s.muted[SLUG]; master.gain.value = m ? 0 : 1; sfx.gain.value = (s.sfx == null ? 1 : s.sfx) * 0.9; mus.gain.value = (s.music == null ? 0.6 : s.music) * 0.32; }
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, ensure, { capture: true, passive: true }));
export function setListener(x, y, z, yaw) { listener.x = x; listener.y = y; listener.z = z; listener.yaw = yaw; }
// nút âm theo vị trí: trả về {g, out}
function spatial(x, y, z, vol) {
  const g = ctx.createGain(); let v = vol; let pan = 0;
  if (x != null) {
    const dx = x - listener.x, dy = y - listener.y, dz = z - listener.z, d = Math.hypot(dx, dy, dz);
    v *= 1 / (1 + d * d * 0.012); if (v < 0.004) return null;
    const rx = Math.cos(listener.yaw), rz = -Math.sin(listener.yaw); pan = d > 0.5 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d)) * 0.8 : 0;
  }
  g.gain.value = v;
  // xa thì nghe đục hơn (lọc thông thấp theo khoảng cách)
  let dst = sfx; if (x != null) { const d = Math.hypot(x - listener.x, y - listener.y, z - listener.z); if (d > 10) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(700, 16000 / (1 + (d - 10) * 0.22)); f.connect(sfx); dst = f; } }
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dst); } else g.connect(dst);
  return g;
}
function tone(out, f, dur, type = 'sine', vol = 0.3, slide = null, delay = 0, attack = 0.005) {
  const t0 = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.03);
}
function noise(out, dur, vol = 0.3, fType = 'lowpass', f0 = 1200, f1 = null, delay = 0, q = 0.8) {
  const t0 = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = fType; f.frequency.setValueAtTime(f0, t0); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur); f.Q.value = q;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.05);
}
const MAT = (b) => { if (b >= 13 && b <= 16 || b === 24) return 'wool'; if (b === 5 || b === 6 || b === 7) return 'wood'; if (b === 1 || b === 2 || b === 8 || b === 17) return 'soft'; if (b === 11 || b === 18) return 'glass'; return 'stone'; };
export function play(name, x, y, z, arg) {
  if (!ok || document.hidden) return; const s = settings(); if (s.muted && s.muted[SLUG]) return;
  const R = () => 0.9 + Math.random() * 0.2;
  let o;
  switch (name) {
    case 'step': { o = spatial(x, y, z, 0.16); if (!o) return; const m = MAT(arg); if (m === 'wool') noise(o, 0.07, 0.5, 'lowpass', 700 * R()); else if (m === 'wood') { noise(o, 0.06, 0.4, 'bandpass', 500 * R(), null, 0, 2); tone(o, 140 * R(), 0.05, 'triangle', 0.2); } else if (m === 'stone') noise(o, 0.06, 0.45, 'bandpass', 1500 * R(), null, 0, 1.4); else if (m === 'glass') tone(o, 1800 * R(), 0.05, 'sine', 0.1); else noise(o, 0.08, 0.45, 'lowpass', 1000 * R()); break; }
    case 'place': { o = spatial(x, y, z, 0.42); if (!o) return; const m = MAT(arg); noise(o, 0.09, 0.6, m === 'wool' ? 'lowpass' : 'bandpass', m === 'wool' ? 600 : m === 'wood' ? 700 : 1400, null, 0, 1.2); tone(o, (m === 'stone' ? 180 : 120) * R(), 0.08, 'triangle', 0.3, 70); break; }
    case 'dig': { o = spatial(x, y, z, 0.25); if (!o) return; noise(o, 0.07, 0.5, 'bandpass', (MAT(arg) === 'stone' ? 1700 : 800) * R(), null, 0, 1.6); break; }
    case 'break': { o = spatial(x, y, z, 0.5); if (!o) return; const m = MAT(arg); noise(o, 0.22, 0.7, 'lowpass', m === 'glass' ? 4000 : m === 'stone' ? 2200 : 1100, 300); if (m === 'glass') { tone(o, 2400, 0.15, 'sine', 0.15, 1800); tone(o, 3100, 0.12, 'sine', 0.1, 2600, 0.03); } else tone(o, 110 * R(), 0.12, 'triangle', 0.3, 60); break; }
    case 'swing': { o = spatial(x, y, z, 0.18); if (!o) return; noise(o, 0.14, 0.5, 'bandpass', 900, 2600, 0, 1.2); break; }
    case 'hit': { // đòn trúng: tiếng "bịch" trầm + thân tiếng + tiếng tách ngắn; chí mạng thêm tiếng chém sắc
      o = spatial(x, y, z, 0.62); if (!o) return; const r = R();
      tone(o, 150 * r, 0.11, 'sine', 0.55, 55, 0, 0.002); noise(o, 0.09, 0.75, 'bandpass', 1300 * r, 500, 0, 1.1); noise(o, 0.025, 0.5, 'highpass', 4200);
      tone(o, 240 * r, 0.07, 'square', 0.08, 110);
      if (arg) { noise(o, 0.16, 0.45, 'bandpass', 5200, 2600, 0.01, 3); tone(o, 1180, 0.1, 'triangle', 0.13, 1760, 0.01); }
      break; }
    case 'hurt': { o = spatial(x, y, z, 0.5); if (!o) return; tone(o, 330 * R(), 0.16, 'square', 0.12, 160); tone(o, 250 * R(), 0.18, 'sawtooth', 0.06, 120, 0.02); break; }
    case 'block': { o = spatial(x, y, z, 0.5); if (!o) return; tone(o, 520, 0.1, 'square', 0.15, 380); noise(o, 0.06, 0.5, 'bandpass', 2500, null, 0, 3); break; }
    case 'death': { o = spatial(x, y, z, 0.6); if (!o) return; tone(o, 180 * R(), 0.25, 'sine', 0.5, 60, 0, 0.003); noise(o, 0.2, 0.45, 'lowpass', 900, 200); [392, 311, 233].forEach((f, i) => tone(o, f, 0.2, 'triangle', 0.1, f * 0.8, 0.05 + i * 0.08)); break; }
    case 'poof': { o = spatial(x, y, z, 0.4); if (!o) return; noise(o, 0.3, 0.6, 'bandpass', 600, 2400, 0, 0.8); tone(o, 500 * R(), 0.12, 'sine', 0.12, 900); break; }
    case 'gen': { o = spatial(x, y, z, 0.35); if (!o) return; const b = arg ? 1568 : 1319; [b, b * 1.25, b * 1.5].forEach((f, i) => tone(o, f, 0.22, 'sine', 0.12, null, i * 0.05)); break; }
    case 'bedBreak': { // [w31] gỗ gãy "rắc" + bùm trầm + vải xé + vụn rơi lộp độp
      o = spatial(x, y, z, 0.95); if (!o) return; noise(o, 0.04, 0.9, 'highpass', 3000); noise(o, 0.35, 0.8, 'bandpass', 900, 300, 0, 0.9); noise(o, 0.5, 0.5, 'highpass', 2500, 900, 0.05);
      tone(o, 120, 0.3, 'triangle', 0.4, 50); tone(o, 70, 0.55, 'sine', 0.55, 32, 0.02, 0.003); noise(o, 0.3, 0.4, 'bandpass', 2200, 700, 0.08, 1.4);
      for (let i = 0; i < 6; i++) noise(o, 0.05, 0.35, 'bandpass', 600 + Math.random() * 900, null, 0.12 + i * 0.07 + Math.random() * 0.04, 2); break; }
    case 'firework': { o = spatial(x, y, z, 0.6); if (!o) return; tone(o, 900, 0.5, 'sine', 0.08, 2400); noise(o, 0.6, 0.8, 'lowpass', 3000, 200, 0.5); for (let i = 0; i < 6; i++) noise(o, 0.04, 0.3, 'highpass', 5000, null, 0.6 + i * 0.06 + Math.random() * 0.05); break; }
    case 'confetti': { o = spatial(x, y, z, 0.55); if (!o) return; noise(o, 0.08, 0.8, 'highpass', 1500); [784, 988, 1175].forEach((f, i) => tone(o, f, 0.1, 'square', 0.06, null, 0.04 + i * 0.05)); break; }
    case 'sparkle': { o = spatial(x, y, z, 0.4); if (!o) return; [1568, 2093, 2637, 3136].forEach((f, i) => tone(o, f, 0.18, 'sine', 0.08, null, i * 0.06)); break; }
    case 'bow': { o = spatial(x, y, z, 0.45); if (!o) return; tone(o, 190, 0.18, 'triangle', 0.3, 90); noise(o, 0.12, 0.4, 'bandpass', 3000, 1200, 0, 2); break; }
    case 'xbow': { o = spatial(x, y, z, 0.55); if (!o) return; tone(o, 140, 0.12, 'square', 0.25, 60); noise(o, 0.1, 0.6, 'highpass', 2500); break; }
    case 'arrowHit': { o = spatial(x, y, z, 0.5); if (!o) return; noise(o, 0.06, 0.7, 'lowpass', 1800); tone(o, 600, 0.06, 'square', 0.12, 300); break; }
    case 'arrowBlock': { o = spatial(x, y, z, 0.35); if (!o) return; tone(o, 420 * R(), 0.12, 'triangle', 0.25, 380); break; }
    case 'explode': { // nứt (cao) + bùm (trầm) + rền + mảnh vỡ rơi lộp độp
      o = spatial(x, y, z, arg ? 1.0 : 0.7); if (!o) return;
      noise(o, 0.06, 0.9, 'highpass', 2500); noise(o, 0.9, 1, 'lowpass', 1800, 70); tone(o, 95, 0.7, 'sine', 0.85, 28); tone(o, 55, 1.1, 'triangle', 0.6, 22, 0.05); noise(o, 1.6, 0.35, 'lowpass', 300, 60, 0.15);
      for (let i = 0; i < 6; i++) noise(o, 0.05, 0.25, 'bandpass', 700 + Math.random() * 1500, null, 0.35 + Math.random() * 0.7, 2);
      break; }
    case 'fireball': { o = spatial(x, y, z, 0.5); if (!o) return; noise(o, 0.35, 0.6, 'bandpass', 400, 1400, 0, 1); tone(o, 120, 0.3, 'sawtooth', 0.12, 200); break; }
    case 'throw': { o = spatial(x, y, z, 0.35); if (!o) return; noise(o, 0.12, 0.5, 'bandpass', 700, 1800, 0, 1.5); break; }
    case 'fuse': { o = spatial(x, y, z, 0.45); if (!o) return; noise(o, 0.9, 0.35, 'highpass', 3500, 5000); break; }
    case 'ice': { o = spatial(x, y, z, 0.4); if (!o) return; [1320, 1760, 2093].forEach((f, i) => tone(o, f, 0.18, 'sine', 0.12, f * 1.2, i * 0.03)); break; }
    case 'hook': { o = spatial(x, y, z, 0.4); if (!o) return; noise(o, 0.25, 0.5, 'bandpass', 1200, 3000, 0, 4); break; }
    case 'hookHit': { o = spatial(x, y, z, 0.4); if (!o) return; tone(o, 700, 0.08, 'square', 0.15, 500); break; }
    case 'blink': { o = spatial(x, y, z, 0.5); if (!o) return; tone(o, 300, 0.3, 'sine', 0.3, 1200); tone(o, 1200, 0.3, 'sine', 0.15, 300, 0.05); break; }
    case 'pop': { o = spatial(x, y, z, 0.3); if (!o) return; tone(o, 500 * R(), 0.06, 'sine', 0.25, 900); break; }
    case 'trap': { o = spatial(x, y, z, 0.6); if (!o) return; noise(o, 0.2, 0.7, 'highpass', 2000); tone(o, 200, 0.2, 'square', 0.2, 80); break; }
    case 'drink': { o = spatial(null, 0, 0, 0.4); [0, 0.12, 0.24].forEach((d) => tone(o, 300 + Math.random() * 120, 0.09, 'sine', 0.3, 200, d)); tone(o, 880, 0.3, 'sine', 0.12, 1320, 0.35); break; }
    case 'shield': { o = spatial(x, y, z, 0.3); if (!o) return; tone(o, 300, 0.1, 'square', 0.15, 200); break; }
    case 'breakTool': { o = spatial(x, y, z, 0.4); if (!o) return; noise(o, 0.2, 0.6, 'highpass', 2000); tone(o, 900, 0.15, 'square', 0.12, 300); break; }
    case 'land': { o = spatial(x, y, z, Math.min(0.5, 0.1 + arg * 0.05)); if (!o) return; noise(o, 0.1, 0.6, 'lowpass', 500); break; }
    // giao diện (không vị trí)
    case 'buy': { // [w31] tiếng xu "keng-keng": hai bồi âm kim loại + tiếng lách cách ngắn; mua giữ liên tục (arg) nhỏ và cao dần
      const k = arg ? Math.min(1.5, 1 + arg * 0.04) : 1; o = spatial(null, 0, 0, arg ? 0.3 : 0.45);
      noise(o, 0.03, 0.35, 'highpass', 5000); tone(o, 1568 * k, 0.09, 'sine', 0.22, null, 0, 0.002); tone(o, 2349 * k, 0.07, 'sine', 0.09, null, 0, 0.002);
      tone(o, 2093 * k, 0.22, 'sine', 0.2, null, 0.065, 0.002); tone(o, 3136 * k, 0.16, 'sine', 0.07, null, 0.065, 0.002); break; }
    case 'poor': o = spatial(null, 0, 0, 0.4); tone(o, 220, 0.18, 'square', 0.15, 160); break;
    case 'upgrade': o = spatial(null, 0, 0, 0.45); [523, 659, 784, 1047].forEach((f, i) => tone(o, f, 0.14, 'triangle', 0.25, null, i * 0.06)); break;
    case 'pickup': { // nhặt liên tiếp: cao dần từng nửa cung (vui tai khi đứng ở máy phát)
      const now = ctx.currentTime; pickN = now - pickT < 0.45 ? Math.min(pickN + 1, 9) : 0; pickT = now;
      if (pickN > 2 && Math.random() < 0.35) return; // quá dày thì bỏ bớt
      o = spatial(null, 0, 0, 0.2); const f = [660, 880, 1175, 1400][arg || 0] * Math.pow(2, pickN / 12); tone(o, f, 0.07, 'sine', 0.3, f * 1.4); tone(o, f * 2, 0.05, 'sine', 0.06, null, 0.015); break; }
    case 'ping': o = spatial(null, 0, 0, 0.4); tone(o, 1319, 0.09, 'sine', 0.22); tone(o, 1760, 0.16, 'sine', 0.18, null, 0.07); break;
    case 'pingWarn': o = spatial(null, 0, 0, 0.45); tone(o, 988, 0.1, 'triangle', 0.22); tone(o, 740, 0.1, 'triangle', 0.22, null, 0.11); tone(o, 988, 0.14, 'triangle', 0.2, null, 0.22); break;
    case 'click': o = spatial(null, 0, 0, 0.3); noise(o, 0.018, 0.5, 'bandpass', 3800, null, 0, 1.5); tone(o, 880, 0.045, 'sine', 0.22, 620, 0, 0.002); break; // [w31] tiếng bấm "tách" giòn, mềm tai
    case 'tab': o = spatial(null, 0, 0, 0.22); noise(o, 0.014, 0.45, 'bandpass', 5200, null, 0, 2); tone(o, 1320, 0.03, 'sine', 0.14, null, 0, 0.002); break;
    case 'claim': o = spatial(null, 0, 0, 0.55); [784, 988, 1175, 1568, 1976].forEach((f, i) => { tone(o, f, 0.2, 'sine', 0.2, null, i * 0.045, 0.003); tone(o, f * 2, 0.12, 'sine', 0.05, null, i * 0.045, 0.003); }); noise(o, 0.25, 0.25, 'highpass', 6000, 9000, 0.12); break;
    case 'xptick': o = spatial(null, 0, 0, 0.16); tone(o, 660 + (arg || 0) * 18, 0.035, 'triangle', 0.18, null, 0, 0.002); break;
    case 'unlock': o = spatial(null, 0, 0, 0.55); [1047, 1319, 1568, 2093].forEach((f, i) => tone(o, f, 0.35, 'sine', 0.14, f * 1.01, i * 0.05)); noise(o, 0.5, 0.25, 'highpass', 4000, 9000, 0.05); tone(o, 523, 0.5, 'triangle', 0.15, null, 0); break;
    case 'rankup': o = spatial(null, 0, 0, 0.65); [[392, 0], [523, 0.1], [659, 0.2], [784, 0.3], [1047, 0.45]].forEach(([f, d]) => { tone(o, f, 0.35, 'square', 0.08, null, d); tone(o, f, 0.4, 'triangle', 0.2, null, d); }); tone(o, 131, 0.8, 'sine', 0.35, null, 0.45); noise(o, 0.6, 0.2, 'highpass', 5000, null, 0.45); break;
    case 'mvp': o = spatial(null, 0, 0, 0.55); [659, 831, 988].forEach((f) => tone(o, f, 0.6, 'triangle', 0.15, null, 0.02)); [1319, 1661, 1976].forEach((f, i) => tone(o, f, 0.3, 'sine', 0.08, null, 0.12 + i * 0.05)); break;
    case 'hitmark': o = spatial(null, 0, 0, 0.35); tone(o, 1500, 0.05, 'square', 0.1, 1100); noise(o, 0.03, 0.3, 'bandpass', 3500, null, 0, 2); break;
    case 'kill': o = spatial(null, 0, 0, 0.5); noise(o, 0.05, 0.4, 'highpass', 4000); tone(o, 784, 0.1, 'square', 0.13); tone(o, 1175, 0.2, 'square', 0.13, null, 0.08); tone(o, 1568, 0.25, 'sine', 0.12, null, 0.08); tone(o, 98, 0.25, 'sine', 0.35, 45); break; // [w31] thêm tiếng trầm "bụp" cho đã tay
    case 'bedLost': o = spatial(null, 0, 0, 0.8); [392, 370, 311, 233].forEach((f, i) => tone(o, f, 0.5, 'sawtooth', 0.12, null, i * 0.16)); noise(o, 0.8, 0.5, 'lowpass', 900, 100); break;
    case 'bedWin': o = spatial(null, 0, 0, 0.7); noise(o, 0.5, 0.6, 'lowpass', 2000, 200); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(o, f, 0.25, 'square', 0.12, null, i * 0.07)); break;
    case 'alarm': o = spatial(null, 0, 0, 0.6); for (let i = 0; i < 4; i++) { tone(o, 1100, 0.12, 'square', 0.14, null, i * 0.25); tone(o, 880, 0.12, 'square', 0.14, null, i * 0.25 + 0.12); } break;
    case 'spawn': o = spatial(x, y, z, 0.4); if (!o) return; [392, 523, 784, 1047].forEach((f, i) => tone(o, f, 0.16, 'sine', 0.18, f * 1.01, i * 0.05)); noise(o, 0.4, 0.2, 'bandpass', 800, 4000, 0, 2); break;
    case 'count': o = spatial(null, 0, 0, 0.4); tone(o, arg ? 1046 : 523, arg ? 0.4 : 0.15, 'square', 0.15); break;
    case 'dragon': o = spatial(null, 0, 0, 0.7); noise(o, 1.4, 0.7, 'lowpass', 500, 120, 0, 2); tone(o, 70, 1.3, 'sawtooth', 0.3, 45, 0, 0.05); tone(o, 105, 1.0, 'square', 0.12, 60, 0.15, 0.05); break; // [tgA26] rồng gầm (Đột tử)
    case 'phase': o = spatial(null, 0, 0, 0.5); [659, 880, 1175].forEach((f, i) => tone(o, f, 0.3, 'triangle', 0.2, null, i * 0.1)); break;
    case 'levelup': o = spatial(null, 0, 0, 0.6); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(o, f, 0.22, 'triangle', 0.22, null, i * 0.07)); break;
    case 'win': o = spatial(null, 0, 0, 0.6); [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(o, f, 0.3, 'square', 0.12, null, i * 0.12)); break;
    case 'lose': o = spatial(null, 0, 0, 0.6); [392, 330, 262, 196].forEach((f, i) => tone(o, f, 0.35, 'triangle', 0.25, null, i * 0.18)); break;
    // [arsenal] âm thanh vũ khí/thiết bị mới
    case 'sweep': { o = spatial(x, y, z, 0.32); if (!o) return; noise(o, 0.22, 0.6, 'bandpass', 600, 3200, 0, 1.4); tone(o, 880, 0.12, 'sine', 0.06, 1500, 0.04); break; }
    case 'dash': { o = spatial(x, y, z, 0.45); if (!o) return; noise(o, 0.28, 0.7, 'bandpass', 400, 4200, 0, 1.1); tone(o, 220, 0.2, 'sawtooth', 0.08, 660); break; }
    case 'shieldBreak': { o = spatial(x, y, z, 0.5); if (!o) return; tone(o, 380, 0.18, 'square', 0.18, 140); noise(o, 0.15, 0.6, 'highpass', 2500); break; }
    case 'sling': { o = spatial(x, y, z, 0.35); if (!o) return; tone(o, 520, 0.07, 'triangle', 0.25, 180); noise(o, 0.06, 0.4, 'bandpass', 2000); break; }
    case 'boomer': { o = spatial(x, y, z, 0.35); if (!o) return; for (let i = 0; i < 4; i++) noise(o, 0.08, 0.45, 'bandpass', 900 + i * 150, null, i * 0.09, 3); break; }
    case 'catch': { o = spatial(x, y, z, 0.35); if (!o) return; tone(o, 660, 0.06, 'square', 0.12); tone(o, 990, 0.08, 'square', 0.1, null, 0.05); break; }
    case 'javelin': { o = spatial(x, y, z, 0.4); if (!o) return; noise(o, 0.25, 0.55, 'bandpass', 500, 1800, 0, 2); break; }
    case 'snipe': { o = spatial(x, y, z, 0.7); if (!o) return; tone(o, 110, 0.22, 'square', 0.3, 50); noise(o, 0.18, 0.8, 'highpass', 3200); tone(o, 1800, 0.1, 'sine', 0.08, 600, 0.02); break; }
    case 'stick': { o = spatial(x, y, z, 0.4); if (!o) return; noise(o, 0.12, 0.6, 'lowpass', 500); tone(o, 160, 0.1, 'sine', 0.25, 90); break; }
    case 'smoke': { o = spatial(x, y, z, 0.55); if (!o) return; noise(o, 1.1, 0.6, 'lowpass', 2200, 300); break; }
    case 'flare': { o = spatial(x, y, z, 0.7); if (!o) return; noise(o, 0.35, 0.9, 'highpass', 5000, 1500); tone(o, 2400, 0.5, 'sine', 0.12, 3200); break; }
    case 'freeze': { o = spatial(x, y, z, 0.6); if (!o) return; [1568, 2093, 2637, 3136].forEach((f, i) => tone(o, f, 0.25, 'sine', 0.1, f * 0.9, i * 0.04)); noise(o, 0.4, 0.5, 'highpass', 4000); break; }
    case 'deny': o = spatial(null, 0, 0, 0.3); tone(o, 180, 0.12, 'square', 0.12, 140); break;
    case 'deploy': { o = spatial(x, y, z, 0.45); if (!o) return; tone(o, 300, 0.1, 'square', 0.15, 600); tone(o, 600, 0.12, 'triangle', 0.15, 900, 0.08); noise(o, 0.12, 0.4, 'lowpass', 900); break; }
    case 'raft': { o = spatial(x, y, z, 0.5); if (!o) return; noise(o, 0.5, 0.6, 'lowpass', 1200, 400); [523, 784].forEach((f, i) => tone(o, f, 0.2, 'sine', 0.15, f * 1.2, i * 0.07)); break; }
    case 'pad': { o = spatial(x, y, z, 0.55); if (!o) return; tone(o, 180, 0.3, 'sine', 0.5, 720); noise(o, 0.2, 0.4, 'bandpass', 1200, 3000, 0, 2); break; }
    case 'turret': { o = spatial(x, y, z, 0.32); if (!o) return; tone(o, 900, 0.06, 'square', 0.12, 300); noise(o, 0.05, 0.4, 'highpass', 3000); break; }
    case 'entHit': { o = spatial(x, y, z, 0.3); if (!o) return; tone(o, 420 * R(), 0.06, 'square', 0.15, 300); break; }
    case 'entBreak': { o = spatial(x, y, z, 0.55); if (!o) return; noise(o, 0.35, 0.8, 'lowpass', 1800, 200); tone(o, 200, 0.25, 'square', 0.15, 70); break; }
    case 'glue': { o = spatial(x, y, z, 0.45); if (!o) return; noise(o, 0.25, 0.6, 'lowpass', 400, 200); tone(o, 120, 0.25, 'sine', 0.3, 80); break; }
    case 'hawk': { o = spatial(x, y, z, 0.5); if (!o) return; tone(o, 2200, 0.35, 'sawtooth', 0.06, 1400); tone(o, 2600, 0.2, 'sine', 0.08, 1900, 0.05); break; }
  }
}
// ---------- nhạc nền tự sinh ----------
let mT = 0, mStep = 0, mOn = false, mKey = 0, mInt = 0;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const PROG = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]];
export function music(on, key = 0) { mOn = on; mKey = key; }
export function intensity(v) { mInt = v; }
export function tickMusic() {
  if (!ok || !mOn || document.hidden) return; const s = settings(); if (s.muted && s.muted[SLUG]) return;
  const now = ctx.currentTime; if (mT > now + 0.3) return; if (mT < now) mT = now + 0.05;
  const beat = 60 / (88 + mInt * 30) / 2;
  const base = 196 * Math.pow(2, mKey / 12); const chord = PROG[(mStep >> 4) % 4];
  if (mStep % 16 === 0) chord.forEach((n) => { const t0 = mT - ctx.currentTime; padNote(base * Math.pow(2, n / 12) / 2, beat * 15, t0); });
  if (mStep % 2 === 0 && Math.random() < 0.55 + mInt * 0.3) { const n = SCALE[(mStep * 5 + (mStep >> 3) * 3) % SCALE.length] + chord[0]; pluck(base * Math.pow(2, n / 12), mT - ctx.currentTime); }
  if (mInt > 0.3 && mStep % 4 === 0) { const t0 = mT - ctx.currentTime; tone(mus, 60, 0.18, 'sine', 0.35, 40, t0); }
  if (mInt > 0.3 && mStep % 4 === 2) noise(mus, 0.05, 0.12, 'highpass', 6000, null, mT - ctx.currentTime);
  mStep++; mT += beat;
}
function padNote(f, dur, delay) { const t0 = ctx.currentTime + delay; [0, 4].forEach((det) => { const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det * 2 - 4; fl.type = 'lowpass'; fl.frequency.value = 700; g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.05, t0 + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t0 + dur); o.connect(fl); fl.connect(g); g.connect(mus); o.start(t0); o.stop(t0 + dur + 0.05); }); }
function pluck(f, delay) { tone(mus, f, 0.45, 'triangle', 0.16, null, delay, 0.004); tone(mus, f * 2, 0.2, 'sine', 0.05, null, delay); }
