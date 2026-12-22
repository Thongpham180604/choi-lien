import { run, T, rr, shade, rgba, txt, ball, shadowEllipse } from './duo.js';
import { WW, WH, PR, RW, CELL, GW, GH, ARENAS, newRound, step, result, ai, setLang, pct } from './logic.js';
const H = window.Hub; setLang(H.lang());
const COL = ['#ff4f8b', '#22c3f0'];
const TAU = Math.PI * 2;
document.documentElement.style.setProperty('--dm-acc', '#ff4f8b'); document.documentElement.style.setProperty('--dm-acc2', '#22c3f0');
const FLOOR = { yard: ['#e8d3b0', '#dcc39c', 'deck'], pillars: ['#d9d4cc', '#cbc5bb', 'tile'], ice: ['#e8f6ff', '#d4edfb', 'ice'], river: ['#a7d98b', '#96cc7a', 'grass'], spin: ['#f4f4f8', '#e6e7ee', 'tile'], bumpers: ['#ffd7a8', '#ffc98f', 'rubber'] };
const cache = {};
function floorCanvas(a) {
  if (cache[a.id]) return cache[a.id];
  const cv = document.createElement('canvas'); cv.width = WW; cv.height = WH; const c = cv.getContext('2d');
  const [f0, f1, kind] = FLOOR[a.id]; c.fillStyle = f0; c.fillRect(0, 0, WW, WH);
  let s = 5; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  if (kind === 'deck') { for (let y = 0; y < WH; y += 50) { c.fillStyle = (y / 50) % 2 ? f1 : f0; c.fillRect(0, y, WW, 50); c.fillStyle = 'rgba(120,80,40,.18)'; c.fillRect(0, y + 48, WW, 2); for (let x = ((y / 50) % 3) * 130; x < WW; x += 390) c.fillRect(x, y, 2, 50); } }
  else if (kind === 'tile') { for (let y = 0; y < WH; y += 100) for (let x = 0; x < WW; x += 100) { c.fillStyle = (x + y) / 100 % 2 ? f1 : f0; c.fillRect(x, y, 100, 100); } c.strokeStyle = 'rgba(0,0,0,.06)'; c.lineWidth = 2; for (let x = 0; x <= WW; x += 100) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, WH); c.stroke(); } for (let y = 0; y <= WH; y += 100) { c.beginPath(); c.moveTo(0, y); c.lineTo(WW, y); c.stroke(); } }
  else if (kind === 'ice') { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; for (let k = 0; k < 60; k++) { c.beginPath(); c.arc(R() * WW, R() * WH, 40 + R() * 120, R() * 6, R() * 6 + 1); c.stroke(); } }
  else if (kind === 'grass') { for (let k = 0; k < 500; k++) { const x = R() * WW, y = R() * WH; c.strokeStyle = 'rgba(60,120,40,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y - 9); c.moveTo(x + 4, y); c.lineTo(x + 5, y - 10); c.stroke(); } }
  else { c.fillStyle = f1; for (let y = 0; y < WH; y += 60) for (let x = ((y / 60) % 2) * 30; x < WW; x += 60) { c.beginPath(); c.arc(x, y, 12, 0, TAU); c.fill(); } }
  // viền sân
  c.strokeStyle = 'rgba(0,0,0,.15)'; c.lineWidth = 16; c.strokeRect(8, 8, WW - 16, WH - 16);
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 4; c.strokeRect(20, 20, WW - 40, WH - 40);
  // ô xuất phát
  COL.forEach((col, i) => { c.fillStyle = rgba(col, 0.18); c.beginPath(); c.arc(i ? WW - 150 : 150, 450, 70, 0, TAU); c.fill(); c.strokeStyle = rgba(col, 0.5); c.setLineDash([10, 10]); c.lineWidth = 4; c.stroke(); c.setLineDash([]); });
  cache[a.id] = cv; return cv;
}
let paintCv = null, paintFor = null;
const PK = 0.5;
function paintCanvas(S) {
  if (!paintCv) { paintCv = document.createElement('canvas'); paintCv.width = WW * PK; paintCv.height = WH * PK; }
  if (paintFor !== S) { paintFor = S; paintCv.getContext('2d').clearRect(0, 0, paintCv.width, paintCv.height); }
  return paintCv;
}
function applyOps(S) {
  const cv = paintCanvas(S), c = cv.getContext('2d');
  for (const [x, y, r, own] of S.ops) {
    if (own) { c.globalCompositeOperation = 'source-over'; c.fillStyle = COL[own - 1]; c.beginPath(); c.arc(x * PK, y * PK, r * PK, 0, TAU); c.fill(); if (r > 100) for (let k = 0; k < 14; k++) { const e = k * 0.45 + r, d = r * (0.9 + (k % 3) * 0.12); c.beginPath(); c.arc((x + Math.cos(e) * d) * PK, (y + Math.sin(e) * d) * PK, (10 + (k % 4) * 5) * PK, 0, TAU); c.fill(); } }
    else { c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(x * PK, y * PK, r * PK, 0, TAU); c.fill(); }
  }
  c.globalCompositeOperation = 'source-over';
}
// [online] máy khách: trạng thái được dựng lại liên tục từ ảnh chụp → vẽ lớp sơn theo lưới ô (chỉ vẽ lại ô đổi màu và 8 ô quanh nó)
let gCv = null, gKey = null, gLast = null;
function gridCanvas(S) {
  if (!gCv) { gCv = document.createElement('canvas'); gCv.width = WW * PK; gCv.height = WH * PK; }
  const c = gCv.getContext('2d'), g = S.g;
  if (gKey !== S.$net || !gLast || gLast.length !== g.length) { gKey = S.$net; gLast = new Uint8Array(g.length); c.clearRect(0, 0, gCv.width, gCv.height); }
  const dirty = new Set();
  for (let k = 0; k < g.length; k++) if (g[k] !== gLast[k]) { gLast[k] = g[k]; const cx = k % GW, cy = (k / GW) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < GW && y < GH) dirty.add(y * GW + x); } }
  const s = CELL * PK, R = CELL * 0.8 * PK;
  for (const k of dirty) {
    const cx = k % GW, cy = (k / GW) | 0, x0 = Math.floor(cx * s), y0 = Math.floor(cy * s), x1 = Math.floor((cx + 1) * s), y1 = Math.floor((cy + 1) * s);
    c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); c.clearRect(x0, y0, x1 - x0, y1 - y0);
    for (let q = 0; q < 10; q++) { const dx = q === 9 ? 0 : (q % 3) - 1, dy = q === 9 ? 0 : ((q / 3) | 0) - 1, x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= GW || y >= GH || (q === 4)) continue; const v = g[y * GW + x]; if (v !== 1 && v !== 2) continue; c.fillStyle = COL[v - 1]; c.beginPath(); c.arc((x + 0.5) * s, (y + 0.5) * s, R, 0, TAU); c.fill(); }
    c.restore();
  }
  return gCv;
}
function obstacles(c, a, S, t) {
  for (const [x, y, w, h] of a.water || []) { c.fillStyle = '#3a9ad9'; rr(c, x, y, w, h, 10); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; for (let k = 0; k < w / 70; k++) { const xx = x + 20 + ((k * 70 + t * 40) % (w - 40)); c.beginPath(); c.moveTo(xx, y + 40 + (k % 3) * 45); c.quadraticCurveTo(xx + 14, y + 32 + (k % 3) * 45, xx + 28, y + 40 + (k % 3) * 45); c.stroke(); } c.strokeStyle = '#8a6a48'; c.lineWidth = 8; rr(c, x, y, w, h, 10); c.stroke(); }
  if (a.id === 'river') for (const bx of [340, 1120]) { c.fillStyle = '#a8784a'; c.fillRect(bx, 350, 140, 200); c.fillStyle = '#8a5f38'; for (let k = 0; k < 7; k++) c.fillRect(bx, 356 + k * 28, 140, 4); c.fillStyle = '#6b4a2e'; c.fillRect(bx - 6, 350, 8, 200); c.fillRect(bx + 138, 350, 8, 200); }
  for (const [x, y, w, h] of a.r || []) { c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, x + 8, y + 12, w, h, 10); c.fill(); c.fillStyle = '#8f8a9e'; rr(c, x, y, w, h, 10); c.fill(); c.fillStyle = '#b3aec2'; rr(c, x + 5, y + 5, w - 10, h - 18, 8); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x + 12, y + 10, w - 30, 5); }
  for (const [x, y, r] of a.c || []) {
    if (a.spin) { ball(c, x, y, r, '#5d6378', 0.4); continue; }
    shadowEllipse(c, x + 6, y + 10, r + 4, r * 0.8, 0.2); c.fillStyle = '#8a5a3a'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = a.ice ? '#cfe9f8' : '#5fb84f'; c.beginPath(); c.arc(x, y, r - 8, 0, TAU); c.fill();
    for (let k = 0; k < Math.round(r / 7); k++) { const e = k * 2.4, d = (r - 18) * ((k * 37) % 10) / 10; c.fillStyle = a.ice ? '#fff' : ['#ff6b9a', '#ffd166', '#ffffff', '#c58bff'][k % 4]; c.beginPath(); c.arc(x + Math.cos(e) * d, y + Math.sin(e) * d, 6, 0, TAU); c.fill(); }
  }
  if (a.bump) for (const b of a.bump) { const k = b.hit ? 1 + b.hit * 0.8 : 1; shadowEllipse(c, b[0] + 6, b[1] + 10, b[2], b[2] * 0.8, 0.22); ball(c, b[0], b[1], b[2] * k, '#ff7a45', 0.4); c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.arc(b[0], b[1], b[2] * 0.62 * k, 0, TAU); c.stroke(); ball(c, b[0], b[1], b[2] * 0.36, '#ffd166', 0.5); }
  if (a.spin) { c.save(); c.translate(800, 450); c.rotate(S.ang); for (const s of [1, -1]) { c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, s > 0 ? 46 : -440, -22 + 8, 394, 44, 16); c.fill(); c.fillStyle = '#3d8bd9'; rr(c, s > 0 ? 46 : -440, -24, 394, 48, 16); c.fill(); c.fillStyle = '#9fd4ff'; for (let x = 60; x < 430; x += 26) { c.beginPath(); c.arc(s * x, 0, 11 + Math.sin(t * 20 + x) * 2, 0, TAU); c.fill(); } } c.restore(); ball(c, 800, 450, 44, '#5d6378', 0.4); ball(c, 800, 450, 18, '#ffd166', 0.5); }
}
function roller(c, p, col, t, rot) {
  c.save(); c.translate(p.x, p.y);
  shadowEllipse(c, 4, 10, PR + 6, PR * 0.7, 0.22);
  if (p.fast > 0) { c.strokeStyle = rgba(col, 0.6); c.lineWidth = 4; for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(-Math.cos(p.face) * (PR + 10) - Math.sin(p.face) * k * 14, -Math.sin(p.face) * (PR + 10) + Math.cos(p.face) * k * 14); c.lineTo(-Math.cos(p.face) * (PR + 40) - Math.sin(p.face) * k * 14, -Math.sin(p.face) * (PR + 40) + Math.cos(p.face) * k * 14); c.stroke(); } }
  c.rotate(p.face);
  // con lăn
  const half = (p.wide > 0 ? RW * 1.8 : RW) * 0.95;
  c.strokeStyle = '#5d6378'; c.lineWidth = 6; c.beginPath(); c.moveTo(6, 0); c.lineTo(28, 0); c.moveTo(28, -half + 6); c.lineTo(28, half - 6); c.stroke();
  const rc = p.dry > 0 ? '#b9b4a8' : col;
  c.fillStyle = shade(rc, -0.25); rr(c, 22, -half, 22, half * 2, 10); c.fill(); c.fillStyle = rc; rr(c, 24, -half + 2, 16, half * 2 - 4, 8); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { const yy = -half + ((p.roll * 8 + k * half / 2) % (half * 2)); c.beginPath(); c.moveTo(25, yy); c.lineTo(39, yy); c.stroke(); }
  if (p.dry > 0) { c.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(32, -half + 10 + k * half / 2, 3, 0, TAU); c.fill(); } }
  // nhân vật
  ball(c, -6, 0, PR - 4, '#fff8f0', 0.35);
  c.fillStyle = col; c.beginPath(); c.arc(-6, 0, PR - 4, Math.PI * 0.5, Math.PI * 1.5); c.fill();
  c.rotate(-p.face - rot);
  // mặt luôn hướng lên màn hình
  c.fillStyle = '#2a2638'; c.beginPath(); c.arc(-7, -2, 3.2, 0, TAU); c.arc(7, -2, 3.2, 0, TAU); c.fill();
  c.strokeStyle = '#2a2638'; c.lineWidth = 2; c.beginPath(); c.arc(0, 5, 5, 0.2, Math.PI - 0.2); c.stroke();
  c.fillStyle = shade(col, -0.2); c.beginPath(); c.ellipse(0, -16, 16, 7, 0, Math.PI, 0); c.fill(); c.fillRect(-16, -16, 32, 4);
  if (p.stun > 0) txt(c, '✦', Math.cos(t * 10) * 20, -30, 15, '#ffd166');
  c.restore();
}
function itemIcon(c, k, x, y, t, rot) {
  const col = { bomb: '#ff6b6b', wide: '#ffd166', fast: '#7cf2c8', dry: '#ffb347' }[k];
  c.save(); c.translate(x, y + Math.sin(t * 3) * 4); shadowEllipse(c, 0, 26, 18, 6, 0.2);
  ball(c, 0, 0, 24, col, 0.5); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.stroke(); c.rotate(-rot);
  txt(c, { bomb: '💥', wide: '↔', fast: '⚡', dry: '☀' }[k], 0, 2, 22, '#2a2638', 'center', 900); c.restore();
}
let idleS = null, ROT = 0;
function drawWorld(c, S, t, view) {
  ROT = view ? view.rot : 0;
  c.drawImage(floorCanvas(S.a), 0, 0, WW, WH);
  const pc = S.$net ? gridCanvas(S) : paintCanvas(S); c.globalAlpha = 0.93; c.drawImage(pc, 0, 0, WW, WH); c.globalAlpha = 0.18; c.globalCompositeOperation = 'lighter'; c.drawImage(pc, -3, -3, WW, WH); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  obstacles(c, S.a, S, t);
  for (const it of S.items) itemIcon(c, it.k, it.x, it.y, it.t, ROT);
  const order = S.p.slice().sort((u, v) => u.y - v.y);
  for (const p of order) roller(c, p, COL[p.i], t, ROT);
}
run({
  world: { w: WW, h: WH }, orient: 'rotate', p1Side: 'left', colors: COL, bg: '#1a1428', maxDpr: 2,
  drawBack: (c, W, Hh) => { c.fillStyle = '#1a1428'; c.fillRect(0, 0, W, Hh); },
  tag: ['Lăn sơn phủ kín sàn – hết giờ ai nhiều màu hơn thắng!', 'Roll paint over the floor – most colour when time runs out wins!'],
  hintKeys: ['P1: W A S D + Space lướt  |  P2: mũi tên + Enter', 'P1: W A S D + Space dash  |  P2: arrows + Enter'],
  hintTouch: ['Kéo để lăn · nút ⚡ để lướt húc', 'Drag to roll · ⚡ to dash and bump'],
  hintDuo: ['Đặt máy giữa hai người – mỗi người điều khiển ở nửa màn hình phía mình', 'Lay the device between you – each controls from their own half'],
  controls: { stick: true, buttons: [{ id: 'a', icon: '⚡', vi: 'Lướt', en: 'Dash' }] },
  btnReady: (S, p) => 1 - S.p[p].cd / 1.6,
  arenas: ARENAS, firstOpts: [2, 3, 5], firstDef: 2,
  options: [{ id: 'items', vi: 'Vật phẩm', en: 'Power-ups', def: 1, choices: [{ v: 1, vi: 'Bật', en: 'On' }, { v: 0, vi: 'Tắt', en: 'Off' }] }],
  newRound: (m) => { m.seed = m.seed ?? Math.floor(Math.random() * 1e9); const S = newRound(m); paintCanvas(S); return S; },
  step: (S, inp, dt, fx) => { step(S, inp, dt, fx); if (S.$net) S.ops.length = 0; else applyOps(S); },
  net: { local: ['view', 'ox', 'ops'] },
  result, ai,
  timer: (S) => S.time,
  roundHint: () => T('Phủ sơn nhiều nhất trong 45 giây!', 'Cover the most floor in 45 seconds!'),
  roundMsg: (S) => Math.round(pct(S, 0) * 100) + '% – ' + Math.round(pct(S, 1) * 100) + '%',
  onMatchEnd: (m, r) => { const s = m.stats; if (m.best0 >= 0.6) r.ach('sixty'); if ((s.bomb0 || 0) >= 3) r.ach('bomber'); if ((s.bump0 || 0) >= 5) r.ach('bumper'); },
  draw: (c, S, t, m, v) => { drawWorld(c, S, t, v); if (m && S.res !== -1 && m.human[0]) m.best0 = Math.max(m.best0 || 0, pct(S, 0)); },
  drawIdle: (c, t, cfg) => { if (!idleS || idleS.a !== ARENAS[cfg.arena]) { idleS = newRound({ cfg: { arena: cfg.arena, opt: { items: 0 } }, round: 1, seed: 1 }); paintFor = null; paintCanvas(idleS); } idleS.p.forEach((p, i) => { const e = t * 0.9 + i * Math.PI; p.x = 800 + Math.cos(e) * 520; p.y = 450 + Math.sin(e * 2) * 260; p.face = Math.atan2(Math.cos(e * 2) * 520, -Math.sin(e) * 520); p.roll = t * 10; }); idleS.ops.length = 0; const fx = new Proxy({}, { get: () => () => {} }); void fx; idleS.p.forEach((p) => idleS.ops.push([p.x, p.y, RW, p.i + 1])); applyOps(idleS); drawWorld(c, idleS, t, null); },
  drawHud: (c, S, W, Hh, y, m) => { // online: khách thấy phần của mình bên trái (sân đã xoay về phía khách)
    const L = m && m.flip ? 1 : 0, w = Math.min(300, W - 170), x0 = W / 2 - w / 2, y0 = y + 30, a0 = pct(S, L), a1 = pct(S, 1 - L);
    rr(c, x0 - 4, y0 - 9, w + 8, 18, 9); c.fillStyle = 'rgba(8,8,24,.6)'; c.fill();
    rr(c, x0, y0 - 5, Math.max(10, w * a0), 10, 5); c.fillStyle = COL[L]; c.fill();
    rr(c, x0 + w - Math.max(10, w * a1), y0 - 5, Math.max(10, w * a1), 10, 5); c.fillStyle = COL[1 - L]; c.fill();
    txt(c, Math.round(a0 * 100) + '%', x0 - 10, y0 + 1, 13, '#fff', 'right', 900); txt(c, Math.round(a1 * 100) + '%', x0 + w + 10, y0 + 1, 13, '#fff', 'left', 900);
  },
  thumb: (c, w, h, i) => { const S = newRound({ cfg: { arena: i, opt: {} }, round: 1, seed: 1 }); c.save(); c.scale(w / WW, h / WH); c.drawImage(floorCanvas(ARENAS[i]), 0, 0); obstacles(c, ARENAS[i], S, 0); c.restore(); }
});
