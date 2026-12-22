import { run, T, rr, shade, rgba, txt, ball, shadowEllipse } from './duo.js';
import { WW, WH, CS, GW, GH, PR, SURVIVE, STARS, ARENAS, grid, newRound, step, result, ai, setLang } from './logic.js';
const H = window.Hub; setLang(H.lang());
const COL = ['#4da3ff', '#ff9f43'];
const TAU = Math.PI * 2;
document.documentElement.style.setProperty('--dm-acc', '#ff7a45'); document.documentElement.style.setProperty('--dm-acc2', '#ffd166');
const GROUND = { park: ['#7ccf5c', '#6bbf4e'], maze: ['#8fd07a', '#7cc068'], ice: ['#dff3ff', '#c9e8fb'], warp: ['#3a3466', '#2e2a55'], night: ['#2d4a3a', '#25402f'], factory: ['#8a8f9c', '#7d8290'] };

// nền vẽ sẵn cho từng đấu trường (độ phân giải 1.5×)
const cache = {};
function bgCanvas(a) {
  if (cache[a.id]) return cache[a.id];
  const K = 1.5, cv = document.createElement('canvas'); cv.width = WW * K; cv.height = WH * K; const c = cv.getContext('2d'); c.scale(K, K);
  const [g0, g1] = GROUND[a.id], g = grid(a);
  c.fillStyle = g0; c.fillRect(0, 0, WW, WH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if ((x + y) % 2) { c.fillStyle = g1; c.fillRect(x * CS, y * CS, CS, CS); }
  // chi tiết mặt đất
  let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // w21: mảng màu loang (đất/cỏ không còn phẳng lì) + lối mòn đất
  for (let k = 0; k < 34; k++) { const x = R() * WW, y = R() * WH, r = 60 + R() * 140, gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(shade(g0, k % 2 ? 0.12 : -0.14), 0.32)); gr.addColorStop(1, rgba(g0, 0)); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); }
  if (a.id === 'park' || a.id === 'night') { c.strokeStyle = rgba(a.id === 'night' ? '#4a5a3a' : '#c9b07a', 0.55); c.lineWidth = 34; c.lineCap = 'round'; c.beginPath(); c.moveTo(-20, WH * 0.72); c.bezierCurveTo(WW * 0.3, WH * 0.55, WW * 0.55, WH * 0.95, WW + 20, WH * 0.62); c.stroke(); c.strokeStyle = rgba(a.id === 'night' ? '#5a6a48' : '#dcc690', 0.5); c.lineWidth = 22; c.stroke(); }
  if (a.id === 'park' || a.id === 'maze' || a.id === 'night') { for (let k = 0; k < 260; k++) { const x = R() * WW, y = R() * WH; c.strokeStyle = rgba(shade(g0, a.id === 'night' ? 0.15 : -0.2), 0.7); c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y - 8); c.moveTo(x + 4, y); c.lineTo(x + 5, y - 9); c.stroke(); } for (let k = 0; k < 40; k++) { const x = R() * WW, y = R() * WH; c.fillStyle = ['#fff', '#ffd166', '#ff9fc4'][k % 3]; c.beginPath(); c.arc(x, y, 3.5, 0, TAU); c.fill(); } }
  if (a.id === 'ice') { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; for (let k = 0; k < 50; k++) { const x = R() * WW, y = R() * WH; c.beginPath(); c.arc(x, y, 30 + R() * 90, R() * 6, R() * 6 + 1.2); c.stroke(); } c.strokeStyle = 'rgba(220,60,80,.35)'; c.lineWidth = 8; c.beginPath(); c.moveTo(800, 0); c.lineTo(800, WH); c.stroke(); c.beginPath(); c.arc(800, 450, 120, 0, TAU); c.stroke(); }
  if (a.id === 'warp') { c.strokeStyle = 'rgba(179,136,255,.18)'; c.lineWidth = 2; for (let x = 0; x <= WW; x += CS) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, WH); c.stroke(); } for (let y = 0; y <= WH; y += CS) { c.beginPath(); c.moveTo(0, y); c.lineTo(WW, y); c.stroke(); } }
  if (a.id === 'factory') { c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 3; for (let x = 0; x <= WW; x += 100) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, WH); c.stroke(); } for (let y = 0; y <= WH; y += 100) { c.beginPath(); c.moveTo(0, y); c.lineTo(WW, y); c.stroke(); } c.fillStyle = 'rgba(255,209,102,.5)'; for (let k = 0; k < 16; k++) { c.save(); c.translate(k * 100 + 20, 870); c.rotate(-0.6); c.fillRect(0, 0, 40, 14); c.restore(); } }
  // nước
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (g[y * GW + x] === 3) { c.fillStyle = 'rgba(255,255,255,.55)'; rr(c, x * CS - 7, y * CS - 7, CS + 14, CS + 14, 19); c.fill(); }
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (g[y * GW + x] === 3) { c.fillStyle = '#4fb6e8'; rr(c, x * CS - 4, y * CS - 4, CS + 8, CS + 8, 16); c.fill(); }
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (g[y * GW + x] === 3) { c.fillStyle = '#6fcaf2'; c.fillRect(x * CS + 4, y * CS + 6, CS - 8, CS - 12); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x * CS + 10, y * CS + 16, 16, 3); }
  // tường / hàng rào
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (g[y * GW + x] === 1) { const X = x * CS, Y = y * CS;
    if (a.id === 'park' || a.id === 'maze' || a.id === 'night') { c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, X + 4, Y + 10, CS, CS, 12); c.fill(); c.fillStyle = a.id === 'night' ? '#2f6b3f' : '#3f9a48'; rr(c, X - 1, Y - 1, CS + 2, CS + 2, 12); c.fill(); c.fillStyle = a.id === 'night' ? '#3d8450' : '#56b85c'; for (const [u, v] of [[14, 14], [34, 16], [24, 32], [12, 36], [38, 36]]) { c.beginPath(); c.arc(X + u, Y + v, 10, 0, TAU); c.fill(); } }
    else { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(X + 5, Y + 8, CS, CS); c.fillStyle = a.id === 'warp' ? '#5b4f9e' : '#5d6270'; c.fillRect(X, Y, CS, CS); c.fillStyle = a.id === 'warp' ? '#7d6fd0' : '#7d8290'; c.fillRect(X + 3, Y + 3, CS - 6, CS - 10); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.strokeRect(X + 0.5, Y + 0.5, CS - 1, CS - 1); }
  }
  // cây / cột
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const v = g[y * GW + x], X = x * CS + CS / 2, Y = y * CS + CS / 2;
    if (v === 2) { // w21: tán cây nhiều lớp – bóng đổ, thân, tán tối phía dưới, các chùm lá sáng dần, đốm nắng
      const base = a.id === 'night' ? '#2f7a4a' : '#3fae55', ph = (x * 7 + y * 13) % 5;
      shadowEllipse(c, X + 12, Y + 16, 34, 22, 0.28);
      c.fillStyle = '#5a3c22'; rr(c, X - 5, Y, 10, 16, 4); c.fill(); c.fillStyle = '#7a5434'; rr(c, X - 3, Y + 1, 4, 13, 2); c.fill();
      c.fillStyle = shade(base, -0.38); c.beginPath(); c.arc(X + 2, Y - 1, 30, 0, TAU); c.fill();
      for (const [u, v2, r2, k2] of [[-12, -4, 17, -0.12], [12, -3, 17, -0.08], [-2, -16, 19, 0.02], [0, -2, 20, 0.06], [-7, -12, 11, 0.2], [8, -14, 9, 0.26]]) { const gx = X + u + (ph - 2), gy = Y + v2 - 4, gr2 = c.createRadialGradient(gx - r2 * 0.35, gy - r2 * 0.4, r2 * 0.1, gx, gy, r2); gr2.addColorStop(0, shade(base, k2 + 0.22)); gr2.addColorStop(1, shade(base, k2 - 0.08)); c.fillStyle = gr2; c.beginPath(); c.arc(gx, gy, r2, 0, TAU); c.fill(); }
      c.fillStyle = a.id === 'night' ? 'rgba(200,230,255,.10)' : 'rgba(255,255,220,.22)'; for (const [u, v2] of [[-10, -22], [-1, -27], [6, -19]]) { c.beginPath(); c.arc(X + u, Y + v2, 3.2, 0, TAU); c.fill(); }
      if (a.id !== 'night' && ph < 2) { c.fillStyle = ph ? '#ff6b6b' : '#ffd166'; for (const [u, v2] of [[10, -8], [-14, -6], [3, -2]]) { c.beginPath(); c.arc(X + u, Y + v2, 2.6, 0, TAU); c.fill(); } }
    }
    else if (v === 4) { shadowEllipse(c, X + 6, Y + 10, 22, 14, 0.2); ball(c, X, Y, 20, a.id === 'ice' ? '#9fd8f5' : a.id === 'factory' ? '#f2b84b' : '#b388ff', 0.5); }
  }
  // băng chuyền
  if (a.belts) for (const [bx, by, bw, bh] of a.belts) { c.fillStyle = '#3a3d47'; c.fillRect(bx * CS, by * CS, bw * CS, bh * CS); c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.strokeRect(bx * CS + 1.5, by * CS + 1.5, bw * CS - 3, bh * CS - 3); }
  cache[a.id] = cv; return cv;
}
function critter(c, p, t, col, chaser, S) {
  const bob = Math.sin(p.walk * 2) * 3;
  c.save(); c.translate(p.x, p.y);
  shadowEllipse(c, 4, 10, PR, PR * 0.6, 0.25);
  if (chaser) { const g = c.createRadialGradient(0, 0, PR, 0, 0, PR + 22); g.addColorStop(0, 'rgba(255,70,70,.45)'); g.addColorStop(1, 'rgba(255,70,70,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, PR + 22, 0, TAU); c.fill(); }
  if (p.ghost > 0) c.globalAlpha = 0.5;
  // chân
  const f = p.face, lx = Math.cos(f), ly = Math.sin(f);
  for (const s of [-1, 1]) { const off = Math.sin(p.walk * 2 + (s > 0 ? Math.PI : 0)) * 8; c.fillStyle = shade(col, -0.4); c.beginPath(); c.arc(-ly * s * 13 + lx * off, lx * s * 13 + ly * off, 8, 0, TAU); c.fill(); }
  ball(c, 0, bob * 0.3, PR, col, 0.45);
  // tai theo hướng nhìn
  c.fillStyle = col;
  for (const s of [-1, 1]) { const a = f + s * 0.9 + Math.PI; c.beginPath(); c.ellipse(Math.cos(a) * 18, Math.sin(a) * 18, 9, 13, a, 0, TAU); c.fill(); }
  // mắt
  for (const s of [-1, 1]) { const ex = lx * 12 - ly * s * 9, ey = ly * 12 + lx * s * 9; c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, 7, 0, TAU); c.fill(); c.fillStyle = '#1b1430'; c.beginPath(); c.arc(ex + lx * 2.5, ey + ly * 2.5, 3.6, 0, TAU); c.fill(); }
  if (chaser) { // sừng nhỏ
    c.fillStyle = '#ff5a5f'; for (const s of [-1, 1]) { const a = f + Math.PI + s * 0.5; c.beginPath(); c.moveTo(Math.cos(a) * 16 - Math.sin(a) * 6, Math.sin(a) * 16 + Math.cos(a) * 6); c.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); c.lineTo(Math.cos(a) * 16 + Math.sin(a) * 6, Math.sin(a) * 16 - Math.cos(a) * 6); c.fill(); }
  }
  c.globalAlpha = 1;
  if (p.frozen > 0) { c.fillStyle = 'rgba(190,235,255,.6)'; rr(c, -PR - 6, -PR - 6, PR * 2 + 12, PR * 2 + 12, 12); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
  if (p.shoe > 0) { c.strokeStyle = 'rgba(124,242,200,.8)'; c.lineWidth = 3; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-lx * (PR + 6 + k * 8) - ly * (k - 1) * 10, -ly * (PR + 6 + k * 8) + lx * (k - 1) * 10); c.lineTo(-lx * (PR + 20 + k * 8) - ly * (k - 1) * 10, -ly * (PR + 20 + k * 8) + lx * (k - 1) * 10); c.stroke(); } }
  if (p.magnet > 0) { c.strokeStyle = 'rgba(255,209,102,' + (0.3 + 0.2 * Math.sin(t * 8)) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, PR + 14 + (t * 40) % 20, 0, TAU); c.stroke(); }
  c.restore();
}
function itemIcon(c, k, x, y, t) {
  const col = { shoe: '#7cf2c8', ice: '#9be7ff', ghost: '#d7c2ff', magnet: '#ffd166' }[k];
  c.save(); c.translate(x, y + Math.sin(t * 3) * 4);
  c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(0, 26, 18, 6, 0, 0, TAU); c.fill();
  ball(c, 0, 0, 22, col, 0.5); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.stroke();
  c.rotate(-ROT); c.fillStyle = '#1b1430'; c.strokeStyle = '#1b1430'; c.lineWidth = 3; c.lineCap = 'round';
  if (k === 'shoe') { c.beginPath(); c.moveTo(-10, -8); c.lineTo(-10, 6); c.lineTo(11, 6); c.quadraticCurveTo(11, -1, 0, -2); c.lineTo(-2, -8); c.closePath(); c.fill(); }
  else if (k === 'ice') { for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, -12); c.lineTo(0, 12); c.stroke(); c.restore(); } }
  else if (k === 'ghost') { c.beginPath(); c.arc(0, -2, 10, Math.PI, 0); c.lineTo(10, 11); c.lineTo(5, 7); c.lineTo(0, 11); c.lineTo(-5, 7); c.lineTo(-10, 11); c.closePath(); c.fill(); c.fillStyle = '#d7c2ff'; c.beginPath(); c.arc(-4, -3, 2.4, 0, TAU); c.arc(4, -3, 2.4, 0, TAU); c.fill(); }
  else { c.lineWidth = 6; c.beginPath(); c.arc(0, -2, 9, Math.PI, 0); c.stroke(); c.fillStyle = '#ff5a5f'; c.fillRect(-12, -2, 6, 9); c.fillRect(6, -2, 6, 9); }
  c.restore();
}
function star(c, x, y, r, rot) { c.save(); c.translate(x, y); c.rotate(rot); c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.restore(); }
let ROT = 0, idleS = null, dark = null;
function drawWorld(c, S, t, view) {
  const a = S.a; ROT = view ? view.rot : 0;
  c.drawImage(bgCanvas(a), 0, 0, WW, WH);
  if (a.belts) for (const [bx, by, bw, bh, d] of a.belts) { c.save(); c.beginPath(); c.rect(bx * CS + 3, by * CS + 3, bw * CS - 6, bh * CS - 6); c.clip(); c.fillStyle = 'rgba(255,209,102,.55)'; const off = (t * 230 * d) % 50; if (bh === 1) for (let x = bx * CS - 50; x < (bx + bw) * CS + 50; x += 50) { const X = x + off; c.beginPath(); c.moveTo(X, by * CS + 10); c.lineTo(X + d * 16, by * CS + 25); c.lineTo(X, by * CS + 40); c.lineTo(X + 8 * d, by * CS + 25); c.fill(); } else for (let y = by * CS - 50; y < (by + bh) * CS + 50; y += 50) { const Y = y + off; c.beginPath(); c.moveTo(bx * CS + 10, Y); c.lineTo(bx * CS + 25, Y + d * 16); c.lineTo(bx * CS + 40, Y); c.lineTo(bx * CS + 25, Y + 8 * d); c.fill(); } c.restore(); }
  if (a.warps) a.warps.forEach(([u, v], k) => { for (const s of [u, v]) { const x = s[0] * CS + CS / 2, y = s[1] * CS + CS / 2, col = k ? '#ff7ad1' : '#7cd5ff'; c.fillStyle = rgba(col, 0.3); c.beginPath(); c.arc(x, y, 34, 0, TAU); c.fill(); for (let r = 0; r < 3; r++) { c.strokeStyle = rgba(col, 0.9 - r * 0.25); c.lineWidth = 4; c.beginPath(); c.arc(x, y, 12 + ((t * 30 + r * 10) % 30), 0, TAU); c.stroke(); } } });
  for (const s of S.stars) { const p = 1 + Math.sin(s.t * 6) * 0.1; c.fillStyle = 'rgba(255,209,102,.3)'; c.beginPath(); c.arc(s.x, s.y, 30 * p, 0, TAU); c.fill(); c.fillStyle = '#ffd166'; star(c, s.x, s.y, 20 * p, s.t); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); }
  for (const it of S.items) itemIcon(c, it.k, it.x, it.y, it.t);
  const order = S.p.slice().sort((u, v) => u.y - v.y);
  for (const p of order) critter(c, p, t, COL[p.i], p.i === S.chaser, S);
  if (a.dark) { // bóng tối với vùng sáng quanh người chơi & đèn lồng
    if (!dark) { dark = document.createElement('canvas'); dark.width = 400; dark.height = 225; }
    const d = dark.getContext('2d'); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, 400, 225); d.fillStyle = 'rgba(5,8,25,.88)'; d.fillRect(0, 0, 400, 225);
    d.globalCompositeOperation = 'destination-out';
    const lights = S.p.map((p) => [p.x, p.y, 240]).concat(a.lamps.map(([x, y]) => [x, y, 165 + Math.sin(t * 3 + x) * 8]));
    for (const [x, y, r] of lights) { const X = x / 4, Y = y / 4, R = r / 4, g = d.createRadialGradient(X, Y, R * 0.45, X, Y, R); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.beginPath(); d.arc(X, Y, R, 0, TAU); d.fill(); }
    c.drawImage(dark, 0, 0, WW, WH);
    for (const [x, y] of a.lamps) { const g = c.createRadialGradient(x, y, 4, x, y, 150); g.addColorStop(0, 'rgba(255,214,120,.45)'); g.addColorStop(1, 'rgba(255,214,120,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 150, 0, TAU); c.fill(); c.fillStyle = '#5c3a22'; c.fillRect(x - 3, y - 4, 6, 26); ball(c, x, y - 10, 11, '#ffd166', 0.6); }
  }
  // nhãn vai ở đầu hiệp
  if (S.t < 2.2) for (const p of S.p) { const ch = p.i === S.chaser; c.save(); c.translate(p.x, p.y - 62); c.rotate(-ROT); c.globalAlpha = Math.min(1, (2.2 - S.t) * 2); const s = ch ? T('ĐUỔI', 'CHASE') : T('CHẠY', 'RUN'); c.font = '900 26px sans-serif'; rr(c, -56, -18, 112, 36, 18); c.fillStyle = ch ? '#ff5a5f' : '#3fbf7f'; c.fill(); txt(c, s, 0, 1, 24, '#fff', 'center', 900); c.restore(); }
}

run({
  world: { w: WW, h: WH }, orient: 'rotate', p1Side: 'left', colors: COL, bg: '#0e1a14', maxDpr: 2,
  drawBack: (c, W, Hh, S, m, t, cfg) => { const a = S ? S.a : ARENAS[cfg.arena] || ARENAS[0]; c.fillStyle = shade(GROUND[a.id][0], -0.55); c.fillRect(0, 0, W, Hh); },
  tag: ['Một người đuổi, một người chạy – đổi vai mỗi hiệp!', 'One chases, one runs – swap roles every round!'],
  hintKeys: ['P1: W A S D + Space lướt  |  P2: mũi tên + Enter', 'P1: W A S D + Space dash  |  P2: arrows + Enter'],
  hintTouch: ['Kéo để chạy · nút 💨 để lướt', 'Drag to run · 💨 to dash'],
  hintDuo: ['Đặt máy giữa hai người – mỗi người điều khiển ở nửa màn hình phía mình', 'Lay the device between you – each controls from their own half'],
  controls: { stick: true, buttons: [{ id: 'a', icon: '💨', vi: 'Lướt', en: 'Dash' }] },
  btnReady: (S, p) => 1 - S.p[p].cd / (p === S.chaser ? 2.4 : 2.8),
  arenas: ARENAS, firstOpts: [2, 3, 5], firstDef: 3,
  options: [{ id: 'items', vi: 'Vật phẩm', en: 'Power-ups', def: 1, choices: [{ v: 1, vi: 'Bật', en: 'On' }, { v: 0, vi: 'Tắt', en: 'Off' }] }],
  newRound: (m) => { m.seed = m.seed ?? Math.floor(Math.random() * 1e9); return newRound(m); },
  step, result, ai,
  timer: (S) => S.time,
  roundHint: (m) => T('Người chạy: sống sót ' + SURVIVE + ' giây hoặc nhặt ' + STARS + ' sao', 'Runner: survive ' + SURVIVE + 's or grab ' + STARS + ' stars'),
  roundMsg: (S, w) => (S.tagged ? T('Bắt được rồi!', 'Caught!') : S.got >= STARS ? T('Nhặt đủ ' + STARS + ' sao!', 'All ' + STARS + ' stars!') : T('Sống sót đến hết giờ!', 'Survived the clock!')),
  onMatchEnd: (m, r) => { const s = m.stats; if (s.fast0) r.ach('quick'); if (s.allstars0) r.ach('stars'); if ((s.freeze0 || 0) >= 1 && r.youWon) r.ach('frost'); },
  draw: (c, S, t, m, v) => drawWorld(c, S, t, v),
  drawIdle: (c, t, cfg) => { if (!idleS || idleS.a !== ARENAS[cfg.arena]) idleS = newRound({ cfg: { arena: cfg.arena, opt: { items: 0 } }, round: 1, seed: 1 }); idleS.p.forEach((p, i) => { p.x = 800 + Math.cos(t * 0.8 + i * Math.PI) * 300; p.y = 450 + Math.sin(t * 1.6 + i * Math.PI) * 140; p.face = t * 0.8 + i * Math.PI + Math.PI / 2; p.walk = t * 6; }); idleS.t = 5; drawWorld(c, idleS, t, null); },
  drawHud: (c, S, W, Hh, y, m) => { // sao của người chạy
    const R = S.p[1 - S.chaser], x0 = W / 2 - (STARS - 1) * 13; for (let k = 0; k < STARS; k++) { c.fillStyle = k < S.got ? '#ffd166' : 'rgba(255,255,255,.22)'; star(c, x0 + k * 26, y + 36, 10, 0); c.fill(); }
    const nm = (i) => (m.net && m.pname ? m.pname(i) : m.humans > 1 ? 'P' + (i + 1) : i === 0 ? T('Bạn', 'You') : T('Máy', 'CPU'));
    txt(c, T('Chạy: ', 'Runner: ') + nm(R.i) + '  ·  ' + T('Đuổi: ', 'Chaser: ') + nm(S.chaser), W / 2, y + 58, 11, '#fff', 'center', 800);
  },
  thumb: (c, w, h, i) => { c.save(); c.scale(w / WW, h / WH); c.drawImage(bgCanvas(ARENAS[i]), 0, 0, WW, WH); c.restore(); }
});
