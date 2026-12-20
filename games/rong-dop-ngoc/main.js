import { run, T, rr, shade, rgba, txt, ball, shadowEllipse } from './duo.js';
import { WS, C, POND, REACH, HEADR, PEARL, SIDES, ARENAS, newRound, step, result, ai, headPos } from './logic.js';
const H = window.Hub;
const COL = ['#3ddc97', '#ff6b9a', '#ffb84d', '#6fb7ff'];
const TAU = Math.PI * 2;
document.documentElement.style.setProperty('--dm-acc', '#2fbf8f'); document.documentElement.style.setProperty('--dm-acc2', '#ffd166');
const TH = {
  lotus: { bank: '#6cc35a', bank2: '#58ad4a', w0: '#5fd0e8', w1: '#1f7fb5', edge: '#d9c79a' },
  rocks: { bank: '#c9a66b', bank2: '#b48f57', w0: '#4fc4d6', w1: '#1b6f9a', edge: '#8c7a63' },
  swirl: { bank: '#4fb38a', bank2: '#3f9a76', w0: '#46b7e8', w1: '#103f8a', edge: '#cfc4a0' },
  ice: { bank: '#eaf6ff', bank2: '#d6ebfa', w0: '#d8f3ff', w1: '#8fcbea', edge: '#b9d8ee' },
  night: { bank: '#24493a', bank2: '#1d3d30', w0: '#245a86', w1: '#0b1c3d', edge: '#55705f' },
  storm: { bank: '#5b7a6a', bank2: '#4c6a5b', w0: '#4a86a6', w1: '#16334f', edge: '#8a9aa0' }
};
const cache = {};
function bgCanvas(a) {
  if (cache[a.id]) return cache[a.id];
  const K = 1.2, cv = document.createElement('canvas'); cv.width = cv.height = WS * K; const c = cv.getContext('2d'); c.scale(K, K);
  const th = TH[a.id];
  c.fillStyle = th.bank; c.fillRect(0, 0, WS, WS);
  let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 90; k++) { c.fillStyle = rgba(th.bank2, 0.8); c.beginPath(); c.ellipse(R() * WS, R() * WS, 30 + R() * 60, 18 + R() * 30, R() * 3, 0, TAU); c.fill(); }
  if (a.id !== 'ice') for (let k = 0; k < 320; k++) { const x = R() * WS, y = R() * WS; c.strokeStyle = rgba(shade(th.bank, a.id === 'night' ? 0.25 : -0.25), 0.7); c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y - 9); c.moveTo(x + 4, y); c.lineTo(x + 5, y - 10); c.stroke(); }
  else for (let k = 0; k < 60; k++) { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(R() * WS, R() * WS, 2 + R() * 4, 0, TAU); c.fill(); }
  if (a.id === 'lotus' || a.id === 'swirl') for (let k = 0; k < 50; k++) { c.fillStyle = ['#fff', '#ffd166', '#ff9fc4', '#c7a0ff'][k % 4]; const x = R() * WS, y = R() * WS; for (let q = 0; q < 5; q++) { c.beginPath(); c.arc(x + Math.cos(q * 1.26) * 5, y + Math.sin(q * 1.26) * 5, 3.5, 0, TAU); c.fill(); } c.fillStyle = '#ffd166'; c.beginPath(); c.arc(x, y, 2.5, 0, TAU); c.fill(); }
  // bờ đá quanh hồ
  c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(C + 6, C + 10, POND + 30, 0, TAU); c.fill();
  for (let k = 0; k < 64; k++) { const e = k / 64 * TAU, r = POND + 14 + (k % 3) * 4; c.fillStyle = shade(th.edge, (k % 4) * 0.06 - 0.08); c.beginPath(); c.ellipse(C + Math.cos(e) * r, C + Math.sin(e) * r, 30, 22, e, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(C + Math.cos(e) * r - 6, C + Math.sin(e) * r - 6, 12, 7, e, 0, TAU); c.fill(); }
  // nước
  const g = c.createRadialGradient(C - 80, C - 100, 40, C, C, POND); g.addColorStop(0, th.w0); g.addColorStop(1, th.w1);
  c.fillStyle = g; c.beginPath(); c.arc(C, C, POND, 0, TAU); c.fill();
  c.save(); c.beginPath(); c.arc(C, C, POND, 0, TAU); c.clip();
  if (a.id === 'ice') { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; for (let k = 0; k < 24; k++) { let x = C + (R() - 0.5) * 700, y = C + (R() - 0.5) * 700; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 4; q++) { x += (R() - 0.5) * 90; y += (R() - 0.5) * 90; c.lineTo(x, y); } c.stroke(); } }
  else { c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 3; for (let k = 1; k < 8; k++) { c.beginPath(); c.arc(C, C, k * 52, 0, TAU); c.stroke(); } }
  // bóng tối mép hồ
  const eg = c.createRadialGradient(C, C, POND - 60, C, C, POND); eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,20,40,.35)'); c.fillStyle = eg; c.fillRect(0, 0, WS, WS);
  c.restore();
  // vùng nhà của 4 rồng
  for (let i = 0; i < 4; i++) { const sd = SIDES[i]; c.save(); c.translate(sd.bx - sd.nx * 4, sd.by - sd.ny * 4); c.rotate(Math.atan2(sd.ny, sd.nx) + Math.PI / 2); c.fillStyle = rgba(COL[i], 0.22); rr(c, -300, -18, 600, 46, 22); c.fill(); c.strokeStyle = rgba(COL[i], 0.55); c.setLineDash([10, 10]); c.lineWidth = 3; rr(c, -300, -18, 600, 46, 22); c.stroke(); c.setLineDash([]); c.restore(); }
  cache[a.id] = cv; return cv;
}
function lily(c, x, y, r, rot, flower) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.arc(4, 5, r, 0.25, TAU - 0.25); c.lineTo(4, 5); c.fill();
  c.fillStyle = '#3fae55'; c.beginPath(); c.arc(0, 0, r, 0.25, TAU - 0.25); c.lineTo(0, 0); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(0, 0); const e = 0.6 + k * 1.1; c.lineTo(Math.cos(e) * r * 0.85, Math.sin(e) * r * 0.85); c.stroke(); }
  if (flower) { for (let k = 0; k < 8; k++) { c.save(); c.rotate(k * TAU / 8); c.fillStyle = k % 2 ? '#ffc2dc' : '#ff9fc4'; c.beginPath(); c.ellipse(0, -10, 6, 12, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = '#ffd166'; c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fill(); }
  c.restore();
}
function pearl(c, p, t) {
  const r = PEARL, x = p.x, y = p.y;
  shadowEllipse(c, x + 4, y + 7, r, r * 0.55, 0.22);
  if (p.k === 'urchin') {
    c.save(); c.translate(x, y); c.rotate(p.t * 2);
    c.fillStyle = '#5b2a86'; c.beginPath(); for (let k = 0; k < 24; k++) { const e = k * TAU / 24, q = k % 2 ? r * 0.8 : r * 1.45; c.lineTo(Math.cos(e) * q, Math.sin(e) * q); } c.closePath(); c.fill();
    ball(c, 0, 0, r * 0.85, '#8e4ad1', 0.4); c.restore();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 5, y - 2, 3.4, 0, TAU); c.arc(x + 5, y - 2, 3.4, 0, TAU); c.fill(); c.fillStyle = '#1b1430'; c.beginPath(); c.arc(x - 5, y - 1, 1.7, 0, TAU); c.arc(x + 5, y - 1, 1.7, 0, TAU); c.fill();
    return;
  }
  if (p.k !== 'n' || NIGHT) { const gl = c.createRadialGradient(x, y, r * 0.5, x, y, r * 2.2); gl.addColorStop(0, p.k === 'gold' ? 'rgba(255,209,102,.55)' : p.k === 'n' ? 'rgba(220,235,255,.45)' : 'rgba(255,150,220,.55)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gl; c.beginPath(); c.arc(x, y, r * 2.2, 0, TAU); c.fill(); }
  if (p.k === 'rainbow') { const cols = ['#ff6b6b', '#ffd166', '#7cf2c8', '#6fb7ff', '#c77dff']; for (let k = 0; k < 5; k++) { c.fillStyle = cols[k]; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, p.t * 3 + k * TAU / 5, p.t * 3 + (k + 1) * TAU / 5); c.fill(); } c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.4, 0, TAU); c.fill(); }
  else ball(c, x, y, r, p.k === 'gold' ? '#ffcf4d' : '#f4f1ff', 0.6);
  c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x - r * 0.38, y - r * 0.4, r * 0.22, 0, TAU); c.fill();
  if (p.k === 'gold' && Math.sin(t * 6 + p.id * 20) > 0.7) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 8, y - 20); c.lineTo(x + 8, y - 8); c.moveTo(x + 2, y - 14); c.lineTo(x + 14, y - 14); c.stroke(); }
}
function dragon(c, S, i, t, human) {
  const sd = SIDES[i], d = S.d[i], col = COL[i], h = headPos(S, i), ang = Math.atan2(sd.ny, sd.nx);
  const bx = sd.bx + sd.ax * d.pos - sd.nx * 10, by = sd.by + sd.ay * d.pos - sd.ny * 10;
  const ext = d.ext, wob = Math.sin(t * 5 + i) * 3;
  c.save();
  // thân trên bờ
  c.translate(bx, by); c.rotate(ang - Math.PI / 2);
  shadowEllipse(c, 6, -2, 70, 40, 0.25);
  // đuôi
  c.strokeStyle = shade(col, -0.25); c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -30); c.quadraticCurveTo(46 + wob * 3, -58, 70, -40 + wob * 2); c.stroke();
  c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(68, -40 + wob * 2); c.lineTo(88, -54 + wob * 2); c.lineTo(82, -30 + wob * 2); c.fill();
  // chân
  for (const s of [-1, 1]) { c.fillStyle = shade(col, -0.3); c.beginPath(); c.ellipse(s * 44, 4, 14, 10, 0, 0, TAU); c.fill(); }
  ball(c, 0, -6, 46, col, 0.35);
  c.fillStyle = shade(col, 0.45); c.beginPath(); c.ellipse(0, 6, 28, 22, 0, 0, TAU); c.fill();
  // gai lưng
  c.fillStyle = '#ffd166'; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 16 - 7, -40); c.lineTo(k * 16, -56 - (k === 0 ? 6 : 0)); c.lineTo(k * 16 + 7, -40); c.fill(); }
  c.restore();
  // cổ
  const n0x = bx + sd.nx * 30, n0y = by + sd.ny * 30, segs = 3 + Math.round(ext * 7);
  for (let k = 0; k <= segs; k++) { const q = k / segs, x = n0x + (h.x - n0x) * q - sd.ny * Math.sin(q * 6 + t * 8) * 6 * ext, y = n0y + (h.y - n0y) * q + sd.nx * Math.sin(q * 6 + t * 8) * 6 * ext; c.fillStyle = k % 2 ? shade(col, -0.12) : col; c.beginPath(); c.arc(x, y, 22 - q * 4, 0, TAU); c.fill(); c.fillStyle = rgba(shade(col, 0.5), 0.8); c.beginPath(); c.arc(x - sd.ny * 6, y + sd.nx * 6, 7, 0, TAU); c.fill(); }
  // đầu
  c.save(); c.translate(h.x, h.y); c.rotate(ang - Math.PI / 2);
  const open = d.ph === 1 ? 0.25 + ext * 0.75 : d.ph === 2 ? Math.max(0, 1 - d.chomp * 0) * (d.hold > 0.05 ? 1 : 0.2) : d.ph === 3 ? 0.05 : 0.15 + Math.sin(t * 3 + i) * 0.05;
  const jaw = open * 0.6;
  if (d.stun > 0) c.rotate(Math.sin(t * 30) * 0.15);
  // sừng
  c.fillStyle = '#fff3c4'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 18, -14); c.quadraticCurveTo(s * 40, -30, s * 34, -46); c.lineTo(s * 26, -16); c.fill(); }
  // râu
  c.strokeStyle = shade(col, 0.5); c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 20, 22); c.quadraticCurveTo(s * 46, 30 + Math.sin(t * 6) * 6, s * 40, 52 + Math.sin(t * 6 + 1) * 6); c.stroke(); }
  // hàm dưới
  c.save(); c.rotate(0); c.fillStyle = shade(col, -0.2); c.beginPath(); c.ellipse(0, 12 + jaw * 30, 26, 18, 0, 0, TAU); c.fill(); c.restore();
  // miệng trong
  if (open > 0.2) { c.fillStyle = '#7a1f3d'; c.beginPath(); c.ellipse(0, 14 + jaw * 14, 22, 6 + jaw * 20, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 8 - 3, 6 + jaw * 4); c.lineTo(k * 8, 13 + jaw * 6); c.lineTo(k * 8 + 3, 6 + jaw * 4); c.fill(); } }
  // đầu trên
  ball(c, 0, -2, 30, col, 0.4);
  c.fillStyle = shade(col, 0.3); c.beginPath(); c.ellipse(0, 14 - jaw * 4, 20, 12, 0, 0, TAU); c.fill();
  c.fillStyle = shade(col, -0.4); c.beginPath(); c.arc(-7, 16 - jaw * 4, 3, 0, TAU); c.arc(7, 16 - jaw * 4, 3, 0, TAU); c.fill();
  // mắt
  for (const s of [-1, 1]) {
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(s * 13, -10, 9, 10, 0, 0, TAU); c.fill();
    if (d.stun > 0) { c.strokeStyle = '#1b1430'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(s * 13 - 5, -15); c.lineTo(s * 13 + 5, -5); c.moveTo(s * 13 + 5, -15); c.lineTo(s * 13 - 5, -5); c.stroke(); }
    else { c.fillStyle = '#1b1430'; c.beginPath(); c.arc(s * 13, -8 + (d.ph ? 2 : 0), 4.5, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s * 13 - 1.5, -10, 1.6, 0, TAU); c.fill(); }
  }
  c.restore();
  if (d.stun > 0) for (let k = 0; k < 3; k++) { const e = t * 5 + k * TAU / 3; txt(c, '✦', h.x + Math.cos(e) * 34, h.y - 40 + Math.sin(e) * 10, 18, '#ffd166'); }
  if (human && S.t < 2.4) { c.save(); c.translate(bx - sd.nx * 2, by - sd.ny * 2); c.rotate(-ROT); c.globalAlpha = Math.min(1, (2.4 - S.t) * 2); rr(c, -34, -76, 68, 30, 15); c.fillStyle = col; c.fill(); txt(c, human, 0, -60, 17, '#fff', 'center', 900); c.restore(); }
}
let ROT = 0, idleS = null, NIGHT = false;
const FLIES = Array.from({ length: 26 }, (_, k) => [Math.sin(k * 77.1) * 0.5 + 0.5, Math.cos(k * 31.7) * 0.5 + 0.5, k]);
function drawWorld(c, S, t, view, m) {
  const a = S.a; ROT = view ? view.rot : 0; NIGHT = !!a.night;
  c.drawImage(bgCanvas(a), 0, 0, WS, WS);
  if (a.night) { const g = c.createRadialGradient(C, C, 200, C, C, 760); g.addColorStop(0, 'rgba(5,10,35,.1)'); g.addColorStop(1, 'rgba(5,10,35,.5)'); c.fillStyle = g; c.fillRect(0, 0, WS, WS); }
  c.save(); c.beginPath(); c.arc(C, C, POND, 0, TAU); c.clip();
  // gợn sóng & xoáy
  if (a.swirl) { c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 6; for (let k = 0; k < 5; k++) { c.beginPath(); for (let q = 0; q < 60; q++) { const r = 30 + q * 6.5, e = q * 0.12 + k * TAU / 5 + t * 1.2; c.lineTo(C + Math.cos(e) * r, C + Math.sin(e) * r); } c.stroke(); } }
  else { for (let k = 0; k < 3; k++) { const r = ((t * 40 + k * 120) % 360) + 50; c.strokeStyle = 'rgba(255,255,255,' + (0.16 * (1 - r / 410)) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(C, C, r, 0, TAU); c.stroke(); } }
  // lá sen
  if (!a.ice) { lily(c, C - 260, C - 170, 38, 0.4 + Math.sin(t * 0.6) * 0.05, true); lily(c, C + 250, C + 190, 44, 2.2 + Math.sin(t * 0.5) * 0.05, a.id === 'lotus'); lily(c, C + 210, C - 250, 30, 4.1, false); lily(c, C - 230, C + 240, 32, 1.1, a.id !== 'storm'); }
  // đá
  if (a.rocks) for (const [x, y, r] of a.rocks) { shadowEllipse(c, x + 8, y + 12, r + 4, r * 0.7, 0.3); c.fillStyle = '#7b7f8c'; c.beginPath(); for (let k = 0; k < 9; k++) { const e = k * TAU / 9, q = r * (0.9 + 0.12 * Math.sin(k * 3.3 + x)); c.lineTo(x + Math.cos(e) * q, y + Math.sin(e) * q); } c.closePath(); c.fill(); c.fillStyle = '#9da2b0'; c.beginPath(); c.ellipse(x - r * 0.2, y - r * 0.25, r * 0.55, r * 0.4, -0.5, 0, TAU); c.fill(); c.fillStyle = '#5cbf6a'; c.beginPath(); c.ellipse(x + r * 0.3, y + r * 0.4, r * 0.35, r * 0.18, 0.4, 0, TAU); c.fill(); }
  // đài phun giữa hồ
  const fpulse = S.spawnT != null && S.left > 0 ? Math.max(0, 1 - S.spawnT * 2) : 0;
  c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(C + 5, C + 8, 52, 0, TAU); c.fill();
  c.fillStyle = a.ice ? '#cfe6f5' : '#c9b48a'; c.beginPath(); c.arc(C, C, 50, 0, TAU); c.fill();
  c.fillStyle = a.ice ? '#a9d4ee' : '#2f8fc4'; c.beginPath(); c.arc(C, C, 38, 0, TAU); c.fill();
  ball(c, C, C, 18 + fpulse * 8, '#ffffff', 0.5);
  for (let k = 0; k < 8; k++) { const e = k * TAU / 8 + t, r = 24 + ((t * 50 + k * 7) % 22); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(C + Math.cos(e) * r, C + Math.sin(e) * r, 3, 0, TAU); c.fill(); }
  if (S.left > 0) { c.save(); c.translate(C, C); c.rotate(-ROT); txt(c, String(S.left), 0, 1, 18, '#1b3a5c', 'center', 900); c.restore(); }
  for (const p of S.pearls) pearl(c, p, t);
  c.restore();
  // rồng: những con đang vươn vẽ sau cùng
  const order = [0, 1, 2, 3].sort((u, v) => S.d[u].ext - S.d[v].ext);
  for (const i of order) dragon(c, S, i, t, m && m.human[i] ? (m.humans > 1 ? 'P' + (i + 1) : T('Bạn', 'You')) : null);
  // điểm từng rồng
  for (let i = 0; i < 4; i++) { const sd = SIDES[i], d = S.d[i]; let x = sd.bx - sd.nx * 4 + sd.ax * (d.pos > 0 ? -330 : 330), y = sd.by - sd.ny * 4 + sd.ay * (d.pos > 0 ? -330 : 330); x = Math.max(36, Math.min(WS - 36, x)); y = Math.max(36, Math.min(WS - 36, y)); c.save(); c.translate(x, y); c.rotate(-ROT); c.fillStyle = 'rgba(8,8,24,.6)'; c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill(); c.strokeStyle = COL[i]; c.lineWidth = 4; c.stroke(); txt(c, String(S.score[i]), 0, 1, 26, '#fff', 'center', 900); if (d.combo >= 3 && S.t - d.lastEat < 1.2) txt(c, 'x' + d.combo, 0, 44, 17, '#ffd166', 'center', 900, 'rgba(0,0,0,.5)', 4); c.restore(); }
  if (a.night) {
    for (const [u, v, k] of FLIES) { const x = 60 + u * 880 + Math.sin(t * 0.7 + k) * 40, y = 60 + v * 880 + Math.cos(t * 0.9 + k * 2) * 40, al = 0.5 + 0.5 * Math.sin(t * 3 + k); const fg = c.createRadialGradient(x, y, 0, x, y, 16); fg.addColorStop(0, 'rgba(255,245,150,' + al + ')'); fg.addColorStop(1, 'rgba(255,245,150,0)'); c.fillStyle = fg; c.beginPath(); c.arc(x, y, 16, 0, TAU); c.fill(); }
  }
  if (a.storm) { c.strokeStyle = 'rgba(200,225,255,.35)'; c.lineWidth = 2; c.beginPath(); for (let k = 0; k < 70; k++) { const x = ((k * 137 + t * 300) % 1100) - 50, y = ((k * 251 + t * 900) % 1100) - 50; c.moveTo(x, y); c.lineTo(x - 8, y + 26); } c.stroke(); }
}

run({
  world: { w: WS, h: WS }, orient: 'rotate', p1Side: 'bottom', nPlayers: 4, colors: COL, bg: '#0d2a24', maxDpr: 2,
  drawBack: (c, W, Hh, S, m, t, cfg) => { const a = S ? S.a : ARENAS[cfg.arena] || ARENAS[0]; c.fillStyle = shade(TH[a.id].bank, -0.6); c.fillRect(0, 0, W, Hh); },
  tag: ['4 rồng con tranh nhau đớp ngọc – ai ăn nhiều điểm nhất thắng hiệp!', 'Four baby dragons chomp pearls – most points wins the round!'],
  hintKeys: ['P1: A D trượt + Space đớp  |  P2: ◀ ▶ + Enter', 'P1: A D slide + Space chomp  |  P2: ◀ ▶ + Enter'],
  hintTouch: ['Kéo ngang để trượt · nút 🐲 để đớp', 'Drag to slide · 🐲 to chomp'],
  hintDuo: ['Đặt máy giữa hai người – P1 ở cạnh dưới, P2 ở cạnh trên, 2 rồng máy ở hai bên', 'Lay the device between you – P1 at the bottom edge, P2 at the top, two CPU dragons on the sides'],
  controls: { track: true, buttons: [{ id: 'a', icon: '🐲', vi: 'Đớp', en: 'Chomp' }] },
  btnReady: (S, p) => (S.d[p].stun > 0 ? 1 - S.d[p].stun / 1.4 : S.d[p].ph ? 0.3 : 1),
  arenas: ARENAS, firstOpts: [2, 3, 5], firstDef: 3,
  newRound: (m) => { m.seed = m.seed ?? Math.floor(Math.random() * 1e9); return newRound(m); },
  step, result, ai,
  timer: (S) => S.time,
  roundHint: () => T('Ngọc trắng 1 · vàng 3 · cầu vồng 5 · cầu gai −2', 'White 1 · gold 3 · rainbow 5 · urchin −2'),
  roundMsg: (S) => S.score.map((v) => v).join(' · '),
  onMatchEnd: (m, r) => { const s = m.stats; if ((s.rainbow0 || 0) >= 3) r.ach('rainbow'); if ((s.combo0 || 0) >= 5) r.ach('combo'); if (r.youWon && !s.urchin0 && m.humans === 1) r.ach('clean'); },
  draw: (c, S, t, m, v) => drawWorld(c, S, t, v, m),
  drawIdle: (c, t, cfg) => { if (!idleS || idleS.a !== ARENAS[cfg.arena]) { idleS = newRound({ cfg: { arena: cfg.arena, opt: {} }, round: 1, seed: 3 }); const fx = new Proxy({}, { get: () => () => {} }); for (let k = 0; k < 200; k++) step(idleS, [{}, {}, {}, {}], 1 / 60, fx); } idleS.d.forEach((d, i) => { d.pos = Math.sin(t * 0.7 + i * 1.7) * 160; d.ext = Math.max(0, Math.sin(t * 1.3 + i * 1.6)) ** 3; d.ph = d.ext > 0.05 ? 1 : 0; }); idleS.t = 9; drawWorld(c, idleS, t, null, null); },
  thumb: (c, w, h, i) => { c.save(); c.scale(w / WS, h / WS); c.drawImage(bgCanvas(ARENAS[i]), 0, 0, WS, WS); c.restore(); }
});
