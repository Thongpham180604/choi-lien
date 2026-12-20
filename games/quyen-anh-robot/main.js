import { run, T, rr, shade, rgba, txt, ball, shadowEllipse } from './duo.js';
import { HPMAX, WW, WH, FLOOR, LEFT, RIGHT, MOVES, ARENAS, newRound, step, result, ai, setLang } from './logic.js';
const H = window.Hub; setLang(H.lang());
const COL = ['#3aa0ff', '#ff4d5e'];
const TAU = Math.PI * 2;
document.documentElement.style.setProperty('--dm-acc', '#ff4d5e'); document.documentElement.style.setProperty('--dm-acc2', '#3aa0ff');
const BG = {
  garage: { a: '#5a4a52', b: '#2c2430', mat: '#3b6fb0', skirt: '#2a3550', rope: ['#ff4d5e', '#ffffff', '#3aa0ff'] },
  neon: { a: '#2a1050', b: '#0c0420', mat: '#2a2060', skirt: '#140a30', rope: ['#ff5df0', '#5df0ff', '#ff5df0'] },
  ice: { a: '#4a7fa8', b: '#1a3550', mat: '#cfeaff', skirt: '#2a5a80', rope: ['#ffffff', '#9fd8ff', '#ffffff'] },
  shock: { a: '#3a4250', b: '#161a22', mat: '#4a5568', skirt: '#232a36', rope: ['#7cd5ff', '#7cd5ff', '#7cd5ff'] },
  storm: { a: '#2a3050', b: '#080a18', mat: '#4a4f6a', skirt: '#1c2036', rope: ['#ffd166', '#ffffff', '#ffd166'] },
  belt: { a: '#5a4a3a', b: '#221a12', mat: '#6a6f80', skirt: '#3a3020', rope: ['#ffd166', '#2a2a2a', '#ffd166'] }
};
const cache = {};
function bgCanvas(a) {
  if (cache[a.id]) return cache[a.id];
  const cv = document.createElement('canvas'); cv.width = WW; cv.height = WH; const c = cv.getContext('2d'), th = BG[a.id];
  const g = c.createLinearGradient(0, 0, 0, WH); g.addColorStop(0, th.b); g.addColorStop(0.6, th.a); g.addColorStop(1, th.b); c.fillStyle = g; c.fillRect(0, 0, WW, WH);
  let s = 9; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  if (a.id === 'garage') { c.fillStyle = 'rgba(0,0,0,.15)'; for (let y = 0; y < 520; y += 40) for (let x = ((y / 40) % 2) * 50; x < WW; x += 100) c.fillRect(x, y, 96, 36); c.fillStyle = '#3a3036'; c.fillRect(1180, 120, 300, 220); c.fillStyle = '#8a8f9c'; for (let k = 0; k < 6; k++) c.fillRect(1200 + k * 46, 150, 10, 60 + (k % 3) * 20); }
  if (a.id === 'neon') { for (const [x, y, w, col, s2] of [[140, 120, 280, '#ff5df0', 'BOX'], [1180, 140, 300, '#5df0ff', 'BOT']]) { c.shadowColor = col; c.shadowBlur = 24; c.strokeStyle = col; c.lineWidth = 6; rr(c, x, y, w, 110, 20); c.stroke(); c.shadowBlur = 0; txt(c, s2, x + w / 2, y + 56, 64, col, 'center', 900); } }
  if (a.id === 'ice') { c.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 0; k < 12; k++) { const x = k * 140; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 50, 0); c.lineTo(x + 25, 80 + (k % 3) * 40); c.fill(); } }
  if (a.id === 'shock') { for (const x of [120, 1480]) { c.fillStyle = '#5d6378'; c.fillRect(x - 20, 260, 40, 300); for (let k = 0; k < 6; k++) { c.fillStyle = '#c47a3a'; c.beginPath(); c.ellipse(x, 300 + k * 36, 34, 10, 0, 0, TAU); c.fill(); } ball(c, x, 240, 36, '#9fb4c8', 0.5); } }
  if (a.id === 'storm') { c.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 80; k++) c.fillRect(R() * WW, R() * 300, 2, 2); }
  if (a.id === 'belt') { c.fillStyle = 'rgba(255,209,102,.2)'; for (let x = 0; x < WW; x += 80) { c.save(); c.translate(x, 60); c.rotate(-0.6); c.fillRect(0, 0, 40, 14); c.restore(); } for (let k = 0; k < 4; k++) { c.save(); c.translate(200 + k * 400, 240); c.fillStyle = '#4a4036'; c.beginPath(); for (let q = 0; q < 16; q++) { const e = q * TAU / 16, r = q % 2 ? 50 : 62; c.lineTo(Math.cos(e) * r, Math.sin(e) * r); } c.fill(); c.restore(); } }
  // khán giả
  for (let row = 0; row < 3; row++) { const y = 470 + row * 48; for (let x = -20 + (row % 2) * 30; x < WW + 40; x += 58) { c.fillStyle = shade(th.b, 0.12 + row * 0.08); c.beginPath(); c.arc(x, y, 22, 0, TAU); c.fill(); c.fillRect(x - 26, y + 14, 52, 60); } }
  // sàn đài
  c.fillStyle = th.skirt; c.fillRect(LEFT - 120, FLOOR + 30, RIGHT - LEFT + 240, WH - FLOOR);
  c.fillStyle = 'rgba(255,255,255,.08)'; for (let x = LEFT - 120; x < RIGHT + 120; x += 60) c.fillRect(x, FLOOR + 30, 30, WH - FLOOR);
  txt(c, 'ROBO · ROBO · ROBO', WW / 2, FLOOR + 110, 40, 'rgba(255,255,255,.18)', 'center', 900);
  c.fillStyle = shade(th.mat, -0.25); c.beginPath(); c.moveTo(LEFT - 120, FLOOR + 30); c.lineTo(RIGHT + 120, FLOOR + 30); c.lineTo(RIGHT + 80, FLOOR - 40); c.lineTo(LEFT - 80, FLOOR - 40); c.fill();
  c.fillStyle = th.mat; c.beginPath(); c.moveTo(LEFT - 112, FLOOR + 24); c.lineTo(RIGHT + 112, FLOOR + 24); c.lineTo(RIGHT + 76, FLOOR - 34); c.lineTo(LEFT - 76, FLOOR - 34); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 3; c.beginPath(); c.ellipse(WW / 2, FLOOR - 5, 120, 22, 0, 0, TAU); c.stroke();
  // trụ & dây sau
  for (const x of [LEFT - 80, RIGHT + 80]) { c.fillStyle = '#c9ccd6'; c.fillRect(x - 10, FLOOR - 270, 20, 236); ball(c, x, FLOOR - 274, 14, '#e8eaf0', 0.5); }
  th.rope.forEach((col, k) => { c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.moveTo(LEFT - 80, FLOOR - 100 - k * 60); c.lineTo(RIGHT + 80, FLOOR - 100 - k * 60); c.stroke(); });
  cache[a.id] = cv; return cv;
}
function ext(p) { if (!p.mv) return 0; const M = MOVES[p.mv]; return p.ph === 1 ? -0.25 * (1 - p.pt / M.wind) : p.ph === 2 ? 1 : p.ph === 3 ? Math.max(0, p.pt / M.rec) : 0; }
function glove(c, x, y, r, col, f, fire) {
  if (fire) { const g = c.createRadialGradient(x, y, r * 0.5, x - f * r, y, r * 2.4); g.addColorStop(0, 'rgba(255,220,120,.9)'); g.addColorStop(1, 'rgba(255,90,40,0)'); c.fillStyle = g; c.beginPath(); c.arc(x - f * r, y, r * 2.4, 0, TAU); c.fill(); }
  ball(c, x, y, r, col, 0.45); c.fillStyle = shade(col, -0.3); c.beginPath(); c.ellipse(x - f * r * 0.6, y + r * 0.3, r * 0.45, r * 0.6, 0, 0, TAU); c.fill(); c.fillStyle = '#e8eaf0'; c.fillRect(x - f * r * 1.05 - 7, y - r * 0.55, 14, r * 1.1);
}
function robot(c, p, col, t, S) {
  const f = p.i ? -1 : 1, x = p.x, y = FLOOR, e = ext(p);
  c.save();
  shadowEllipse(c, x, y + 4, 90, 16, 0.3);
  c.translate(x, y);
  let tilt = 0; if (p.stun > 0) tilt = -f * 0.12 * Math.min(1, p.stun * 4); if (p.dodge > 0) tilt = -f * 0.3; if (p.ko) tilt = -f * Math.min(1.45, p.ko * 3);
  if (p.ko) c.translate(-f * Math.min(80, p.ko * 200), 0);
  c.rotate(tilt);
  const bob = Math.sin(t * 4 + p.i) * 3, step2 = Math.sin(p.walk * 1.3) * 10;
  // chân
  for (const s of [-1, 1]) { const lx = s * 28 + (s > 0 ? step2 : -step2) * 0.6; c.fillStyle = '#4a5064'; rr(c, lx - 14, -120, 28, 80, 10); c.fill(); c.fillStyle = '#8a92a8'; rr(c, lx - 12, -70, 24, 36, 8); c.fill(); c.fillStyle = '#2a2e3c'; rr(c, lx - 26 + f * 6, -18, 52, 20, 8); c.fill(); }
  c.translate(0, bob);
  const tx = -f * 24 * (p.guard ? 0.5 : 0) + f * 22 * Math.max(0, e) * (p.mv === 'hook' ? 0.8 : 0.4);
  // tay sau
  const sh = [tx - f * 40, -250];
  let bg = [tx + f * 40, -258];
  if (p.guard) bg = [tx + f * 72, -300];
  if (p.mv === 'hook') { const k = e < 0 ? e : e; bg = k < 0 ? [tx - f * 30, -250] : [tx + f * (60 + 150 * k), -280 - Math.sin(k * Math.PI) * 30]; }
  if (p.mv === 'super') bg = [tx + f * (60 + 230 * Math.max(0, e)), -270];
  c.strokeStyle = '#5d6378'; c.lineWidth = 18; c.lineCap = 'round'; c.beginPath(); c.moveTo(sh[0], sh[1]); c.lineTo((sh[0] + bg[0]) / 2, (sh[1] + bg[1]) / 2 + 26); c.lineTo(bg[0], bg[1]); c.stroke();
  glove(c, bg[0], bg[1], p.mv === 'super' ? 44 : 34, shade(col, -0.15), f, p.mv === 'super' && p.ph >= 1);
  // thân
  c.fillStyle = '#3a3f52'; rr(c, tx - 66, -300, 132, 190, 30); c.fill();
  c.fillStyle = '#b9c0d2'; rr(c, tx - 60, -296, 120, 176, 26); c.fill();
  c.fillStyle = col; rr(c, tx - 48, -280, 96, 60, 16); c.fill();
  const hpK = p.hp / HPMAX, core = hpK > 0.5 ? '#5dffa0' : hpK > 0.25 ? '#ffd166' : '#ff5a5f';
  const cg = c.createRadialGradient(tx, -200, 2, tx, -200, 30); cg.addColorStop(0, '#fff'); cg.addColorStop(0.4, core); cg.addColorStop(1, rgba(core, 0)); c.fillStyle = cg; c.beginPath(); c.arc(tx, -200, 30, 0, TAU); c.fill();
  c.fillStyle = 'rgba(0,0,0,.2)'; for (let k = 0; k < 3; k++) c.fillRect(tx - 40, -160 + k * 12, 80, 5);
  // đầu
  const hx = tx + f * 6 + (p.guard ? -f * 6 : 0), hy = -352;
  c.fillStyle = '#3a3f52'; c.fillRect(hx - 14, -310, 28, 18);
  c.fillStyle = '#c9cfe0'; rr(c, hx - 50, hy - 40, 100, 84, 22); c.fill();
  c.fillStyle = '#1b1e2a'; rr(c, hx - 40 + f * 6, hy - 18, 80, 30, 14); c.fill();
  if (p.stun > 0 || p.ko) { txt(c, 'x  x', hx + f * 6, hy - 2, 24, '#ff6b6b', 'center', 900); }
  else { c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 12; const ey = hy - 3; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(hx + f * 14 + s * 16, ey, 9, p.blockT > 0 ? 3 : 7, 0, 0, TAU); c.fill(); } c.shadowBlur = 0; }
  c.strokeStyle = '#8a92a8'; c.lineWidth = 4; c.beginPath(); c.moveTo(hx - f * 20, hy - 40); c.lineTo(hx - f * 30, hy - 66); c.stroke(); ball(c, hx - f * 30, hy - 70, 8, col, 0.5);
  // tay trước
  const sf = [tx + f * 44, -252];
  let fg = [tx + f * 74, -262];
  if (p.guard) fg = [tx + f * 84, -344];
  if (p.mv === 'jab') fg = [tx + f * (74 + 160 * e), -276];
  if (p.mv === 'hook' || p.mv === 'super') fg = [tx + f * 64, -320];
  c.strokeStyle = '#6d7488'; c.lineWidth = 18; c.beginPath(); c.moveTo(sf[0], sf[1]); c.lineTo((sf[0] + fg[0]) / 2, (sf[1] + fg[1]) / 2 + 22); c.lineTo(fg[0], fg[1]); c.stroke();
  glove(c, fg[0], fg[1], 36, col, f, false);
  if (p.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = p.flash * 0.6; c.fillStyle = '#fff'; rr(c, tx - 70, -400, 140, 300, 40); c.fill(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  if (p.dodge > 0) { c.globalAlpha = 0.3; c.fillStyle = '#9fe8ff'; rr(c, tx - 70 + f * 30, -400, 140, 300, 40); c.fill(); c.globalAlpha = 1; }
  c.restore();
  if (p.stun > 0 && !p.ko) for (let k = 0; k < 3; k++) { const a2 = t * 7 + k * TAU / 3; txt(c, '✦', x + Math.cos(a2) * 40, y - 450 + Math.sin(a2) * 10, 18, '#ffd166'); }
  if (p.ko) { c.fillStyle = 'rgba(80,80,90,.4)'; for (let k = 0; k < 5; k++) { const q = ((t * 0.8 + k * 0.2) % 1); c.beginPath(); c.arc(x - f * 120 + Math.sin(k * 3 + t) * 20, y - 120 - q * 160, 14 + q * 20, 0, TAU); c.fill(); } }
}
let idleS = null, VW = 1600, VH = 900;
function camX(S) { const mid = (S.p[0].x + S.p[1].x) / 2, want = Math.max(0, Math.min(WW - VW, mid - VW / 2)); if (S.ox == null) S.ox = want; S.ox += (want - S.ox) * 0.1; return S.ox; }
function drawView(c, S, t) {
  const ox = VW < WW ? camX(S) : 0, oy = VH - WH;
  if (oy > 0) { const g = c.createLinearGradient(0, 0, 0, oy + 40); g.addColorStop(0, '#07060f'); g.addColorStop(1, BG[S.a.id].b); c.fillStyle = g; c.fillRect(0, 0, VW, oy + 2); }
  c.save(); c.translate(-ox, oy); drawWorld(c, S, t); c.restore();
}
function drawWorld(c, S, t) {
  const a = S.a;
  c.drawImage(bgCanvas(a), 0, 0);
  // đèn sân khấu
  for (const [x, k] of [[420, 0], [1180, 1]]) { const sw = Math.sin(t * 0.6 + k * 2) * 80; const g = c.createLinearGradient(x, 0, x + sw, FLOOR); g.addColorStop(0, 'rgba(255,255,230,.22)'); g.addColorStop(1, 'rgba(255,255,230,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 20, 0); c.lineTo(x + 20, 0); c.lineTo(x + sw + 160, FLOOR); c.lineTo(x + sw - 160, FLOOR); c.fill(); }
  // khán giả nhấp nháy đèn
  for (let k = 0; k < 10; k++) { const x = (k * 157 + 40) % WW, y = 470 + (k % 3) * 48, on = Math.sin(t * 3 + k * 7.3) > 0.92; if (on) { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x, y - 10, 8, 0, TAU); c.fill(); } }
  if (a.cheer) for (let k = 0; k < 26; k++) { const x = (k * 61) % WW, y = 450 + (k % 3) * 48 - Math.abs(Math.sin(t * 4 + k)) * 18; c.strokeStyle = ['#ff5df0', '#5df0ff', '#ffd166'][k % 3]; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8, y - 30); c.stroke(); }
  if (a.belt) { const off = (t * Math.sign(S.beltV || 1) * 120) % 60; c.fillStyle = 'rgba(255,209,102,' + Math.min(0.7, Math.abs(S.beltV) / 160 * 0.7) + ')'; for (let x = LEFT - 60 + off; x < RIGHT + 60; x += 60) { const d = Math.sign(S.beltV || 1); c.beginPath(); c.moveTo(x, FLOOR - 16); c.lineTo(x + 14 * d, FLOOR - 4); c.lineTo(x, FLOOR + 8); c.fill(); } }
  if (a.shock) { c.strokeStyle = 'rgba(160,230,255,' + (0.4 + 0.4 * Math.sin(t * 30)) + ')'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { const yy = FLOOR - 100 - k * 60; c.beginPath(); for (let x = LEFT - 80; x <= RIGHT + 80; x += 40) c.lineTo(x, yy + Math.sin(x * 0.3 + t * 40) * 4); c.stroke(); } }
  for (const b of S.bolts) { if (b.t > 0) { const k = Math.floor(t * 10) % 2; c.strokeStyle = k ? '#ffd166' : 'rgba(255,209,102,.4)'; c.lineWidth = 6; c.beginPath(); c.ellipse(b.x, FLOOR, 90, 16, 0, 0, TAU); c.stroke(); txt(c, '⚡', b.x, FLOOR - 40, 30, '#ffd166'); } else { c.strokeStyle = '#fff'; c.lineWidth = 8; c.shadowColor = '#9fd8ff'; c.shadowBlur = 20; c.beginPath(); let x = b.x + 40, y = 0; c.moveTo(x, y); while (y < FLOOR) { y += 60; x += ((y * 7) % 50) - 25; c.lineTo(x, y); } c.stroke(); c.shadowBlur = 0; } }
  const order = S.p.slice().sort((u, v) => (u.mv ? 1 : 0) - (v.mv ? 1 : 0));
  for (const p of order) robot(c, p, COL[p.i], t, S);
  // trụ trước
  for (const x of [LEFT - 110, RIGHT + 110]) { c.fillStyle = '#e0e3ec'; c.fillRect(x - 12, FLOOR - 250, 24, 290); ball(c, x, FLOOR - 254, 16, '#ffffff', 0.5); }
  if (a.storm) { c.strokeStyle = 'rgba(180,200,255,.25)'; c.lineWidth = 2; c.beginPath(); for (let k = 0; k < 60; k++) { const x = ((k * 137 + t * 200) % 1700) - 50, y = ((k * 251 + t * 900) % 1000) - 50; c.moveTo(x, y); c.lineTo(x - 8, y + 26); } c.stroke(); }
}
function bars(c, S, W, y) {
  const w = Math.min(300, (W - 140) / 2 - 20), cx = W / 2;
  for (const i of [0, 1]) {
    const p = S.p[i], s = i ? 1 : -1, x0 = cx + s * 14, hp = p.hp / HPMAX;
    const bx = i ? x0 : x0 - w;
    rr(c, bx - 2, y - 2, w + 4, 18, 9); c.fillStyle = 'rgba(8,8,24,.7)'; c.fill();
    const hw = Math.max(0, w * hp); rr(c, i ? bx : bx + w - hw, y, Math.max(6, hw), 14, 7); c.fillStyle = hp > 0.5 ? COL[i] : hp > 0.25 ? '#ffd166' : '#ff5a5f'; c.fill();
    // thể lực
    const sw = w * 0.7 * p.sta / 100; c.fillStyle = 'rgba(8,8,24,.6)'; rr(c, i ? bx : bx + w * 0.3, y + 18, w * 0.7, 6, 3); c.fill(); c.fillStyle = '#7cf2c8'; rr(c, i ? bx : bx + w * 0.3 + w * 0.7 - sw, y + 18, Math.max(3, sw), 6, 3); c.fill();
    // siêu
    const full = p.sup >= 100, sx = i ? bx + w - 22 : bx + 22; c.fillStyle = 'rgba(8,8,24,.7)'; c.beginPath(); c.arc(sx, y + 38, 13, 0, TAU); c.fill();
    c.strokeStyle = full ? '#ffd166' : 'rgba(255,209,102,.8)'; c.lineWidth = 4; c.beginPath(); c.arc(sx, y + 38, 11, -Math.PI / 2, -Math.PI / 2 + TAU * p.sup / 100); c.stroke();
    txt(c, '⚡', sx, y + 39, full ? 14 + Math.sin(performance.now() / 100) * 2 : 12, full ? '#ffd166' : '#fff', 'center', 900);
  }
}
run({
  world: { w: WW, h: WH }, orient: 'fit', colors: COL, bg: '#0c0a18', maxDpr: 2,
  fitWorld: (asp, portrait, touch) => { const a = portrait && touch ? asp / 0.62 : asp; if (a >= 1.3) { VW = 1600; VH = 900; } else { VW = 920; VH = Math.round(Math.max(900, Math.min(1250, 920 / Math.max(0.5, a)))); } return { w: VW, h: VH }; },
  drawBack: (c, W, Hh, S, m, t, cfg) => { const a = S ? S.a : ARENAS[cfg.arena] || ARENAS[0]; c.fillStyle = BG[a.id].b; c.fillRect(0, 0, W, Hh); },
  tag: ['Hai robot đấm bốc: đấm thẳng, móc, đỡ, né – hạ K.O. đối thủ!', 'Robot boxing: jab, hook, guard, dodge – go for the K.O.!'],
  hintKeys: ['P1: A D tiến lùi · S đỡ · W né · Space đấm thẳng · G móc/siêu  |  P2: ← → · ↓ · ↑ · Enter · K', 'P1: A D move · S guard · W dodge · Space jab · G hook/super  |  P2: ← → · ↓ · ↑ · Enter · K'],
  hintTouch: ['Cần: trái/phải tiến lùi, kéo xuống đỡ, kéo lên né · 👊 đấm thẳng · 💥 móc (đầy ⚡ = siêu đấm)', 'Stick: left/right move, down guard, up dodge · 👊 jab · 💥 hook (full ⚡ = super)'],
  hintDuo: ['Mỗi người một nửa màn hình – trái là robot xanh, phải là robot đỏ', 'One half each – left controls blue, right controls red'],
  controls: { stick: true, buttons: [{ id: 'a', icon: '👊', vi: 'Đấm', en: 'Jab' }, { id: 'b', icon: '💥', vi: 'Móc', en: 'Hook' }] },
  btnReady: (S, p, id) => (id === 'b' ? (S.p[p].sup >= 100 ? 1 : Math.min(1, S.p[p].sta / 40)) : Math.min(1, S.p[p].sta / 20)),
  arenas: ARENAS, firstOpts: [2, 3, 5], firstDef: 2,
  newRound: (m) => { m.seed = m.seed ?? Math.floor(Math.random() * 1e9); return newRound(m); },
  step: (S, inp, dt, fx) => { const ox = VW < WW ? (S.ox ?? camX(S)) : 0, oy = VH - WH; const f = Object.assign({}, fx, { burst: (x, y, ...q) => fx.burst(x - ox, y + oy, ...q), ring: (x, y, ...q) => fx.ring(x - ox, y + oy, ...q), text: (x, y, ...q) => fx.text(x - ox, y + oy, ...q) }); step(S, inp, dt, f); },
  result, ai,
  timer: (S) => S.time,
  roundHint: () => T('Hạ K.O. hoặc còn nhiều máu hơn khi hết 60 giây', 'Win by K.O. or with more health after 60 seconds'),
  roundMsg: (S) => (S.by === 'ko' ? 'K.O.!' : T('Thắng điểm khi hết giờ', 'Won on points')),
  onMatchEnd: (m, r) => { const s = m.stats; if ((s.ko0 || 0) >= 2) r.ach('knockout'); if ((s.counter0 || 0) >= 3) r.ach('counter'); if ((s.super0 || 0) >= 2) r.ach('rocket'); if ((s.combo0 || 0) >= 5) r.ach('combo'); },
  draw: (c, S, t) => drawView(c, S, t),
  drawIdle: (c, t, cfg) => { if (!idleS || idleS.a !== ARENAS[cfg.arena]) { idleS = newRound({ cfg: { arena: cfg.arena, opt: {} }, round: 1, seed: 2 }); } const fx = new Proxy({}, { get: () => () => {} }); const prev = idleS.prev || (idleS.prev = [{}, {}]); const inp = [0, 1].map((i) => { const r = ai(idleS, i, 1, 1 / 60); const o = { x: r.x, y: r.y, a: r.a, b: r.b, ap: r.a && !prev[i].a, bp: r.b && !prev[i].b }; prev[i] = o; return o; }); idleS.p.forEach((p) => { p.hp = Math.max(p.hp, 40); }); idleS.time = 60; step(idleS, inp, 1 / 60, fx); drawView(c, idleS, t); },
  drawHud: (c, S, W, Hh, y) => bars(c, S, W, y + 26),
  thumb: (c, w, h, i) => { const S = newRound({ cfg: { arena: i, opt: {} }, round: 1, seed: 1 }); c.save(); c.scale(w / WW, h / WH); drawWorld(c, S, 1); c.restore(); }
});
