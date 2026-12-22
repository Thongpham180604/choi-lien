import { run, T, rr, shade, rgba, txt, ball, shadowEllipse } from './duo.js';
import { LEVELS, TIER, CAKEW, newRound, step, result, ai, setLang, hands, trayInfo, cakePos, build } from './logic.js';
const H = window.Hub; setLang(H.lang());
const COL = ['#ff7a59', '#2ec4b6'];
const TAU = Math.PI * 2;
document.documentElement.style.setProperty('--dm-acc', '#ff7a9c'); document.documentElement.style.setProperty('--dm-acc2', '#ffd166');
const TH = {
  kitchen: { sky: ['#ffe9d6', '#ffd2b8'], wall: '#ffe3cc', tile: '#ffd6bd', top: '#f4f0ea', top2: '#e0d6cc', body: '#b8794a', body2: '#9c6238', pit: '#4a2e22' },
  garden: { sky: ['#9fe0ff', '#e9fbff'], wall: '#8fd48a', tile: '#7cc477', top: '#6fcf5a', top2: '#4fae45', body: '#8a5a3a', body2: '#6e4529', pit: '#3a8fd0' },
  factory: { sky: ['#3a3f58', '#575d7a'], wall: '#4a506a', tile: '#424861', top: '#b9c0cf', top2: '#8f97a8', body: '#5d6378', body2: '#4b5064', pit: '#1a1c28' },
  roof: { sky: ['#ff9a6b', '#ffd8a8'], wall: '#ffb38a', tile: '#ffa577', top: '#c9563c', top2: '#a8432d', body: '#8f4a3a', body2: '#76392c', pit: '#40284a' }
};
let VW = 1600, VH = 900;
function cam(S) {
  const [a, b] = S.ch, x = (a.x + b.x) / 2, y = Math.min(a.y, b.y);
  const v = S.view || (S.view = { x, y: y - 160 });
  const ty = Math.min(y - 140, 760 - VH / 2 + 160);
  v.x += (x + 120 - v.x) * 0.12; v.y += (ty - v.y) * 0.08;
  return v;
}
const X = (v, x) => x - v.x + VW / 2, Y = (v, y) => y - v.y + VH / 2;
function drawBg(c, S, t, v, th) {
  const g = c.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  const id = S.lv.th, px = v.x * 0.35;
  if (id === 'kitchen') {
    c.fillStyle = th.tile; for (let k = -1; k < VW / 80 + 2; k++) for (let r = 0; r < VH / 80 + 1; r++) if ((k + r + Math.floor(px / 80)) % 2) c.fillRect(k * 80 - (px % 80), r * 80, 80, 80);
    for (let k = -1; k < 4; k++) { const x = k * 620 - (px % 620) + 120; c.fillStyle = '#fff'; rr(c, x, 110, 260, 200, 18); c.fill(); c.fillStyle = '#9fdcff'; rr(c, x + 14, 124, 108, 172, 10); c.fill(); rr(c, x + 138, 124, 108, 172, 10); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.moveTo(x + 30, 290); c.lineTo(x + 90, 130); c.lineTo(x + 110, 130); c.lineTo(x + 50, 290); c.fill();
      // w21: kệ gia vị với lọ/bột màu
      const sx = x + 300; c.fillStyle = '#c89464'; rr(c, sx, 330, 270, 14, 4); c.fill(); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(sx + 6, 344, 258, 6);
      for (let q = 0; q < 5; q++) { const jx = sx + 16 + q * 52, jh = 34 + (q * 13) % 20, jc = ['#ff9aa8', '#ffd166', '#9fe0b0', '#b9a2ff', '#ffb27a'][q]; c.fillStyle = 'rgba(255,255,255,.75)'; rr(c, jx, 330 - jh, 38, jh, 8); c.fill(); c.fillStyle = jc; rr(c, jx + 4, 330 - jh * 0.62, 30, jh * 0.62 - 4, 6); c.fill(); c.fillStyle = '#8a5a3a'; rr(c, jx + 4, 324 - jh, 30, 8, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(jx + 7, 336 - jh, 4, jh - 12); }
      const hx = x + 400; for (let q = 0; q < 3; q++) { c.strokeStyle = '#8a8f9c'; c.lineWidth = 3; c.beginPath(); c.moveTo(hx + q * 60, 60); c.lineTo(hx + q * 60, 150 + q * 10); c.stroke(); c.fillStyle = q === 1 ? '#e05a47' : '#4a4f5e'; c.beginPath(); c.arc(hx + q * 60, 180 + q * 10, 28 - q * 3, 0, TAU); c.fill(); c.fillRect(hx + q * 60 - 4, 150 + q * 10, 8, 14); } }
  } else if (id === 'garden') {
    c.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 6; k++) { const x = ((k * 420 - v.x * 0.1 + t * 10) % 2400 + 2400) % 2400 - 300, y = 90 + (k % 3) * 50; c.beginPath(); c.arc(x, y, 36, 0, TAU); c.arc(x + 44, y - 16, 46, 0, TAU); c.arc(x + 92, y, 34, 0, TAU); c.fill(); }
    c.fillStyle = '#b5e6a8'; c.beginPath(); c.moveTo(0, VH); for (let x = 0; x <= VW; x += 40) c.lineTo(x, 420 + Math.sin((x + v.x * 0.2) * 0.006) * 60); c.lineTo(VW, VH); c.fill();
    c.fillStyle = '#8fd48a'; c.beginPath(); c.moveTo(0, VH); for (let x = 0; x <= VW; x += 40) c.lineTo(x, 500 + Math.sin((x + v.x * 0.4) * 0.009 + 2) * 50); c.lineTo(VW, VH); c.fill();
    for (let k = -1; k < 6; k++) { const x = k * 380 - ((v.x * 0.4) % 380); c.fillStyle = '#6e4529'; c.fillRect(x + 60, 430, 16, 90); ball(c, x + 68, 410, 54, '#4fae45', 0.3); }
  } else if (id === 'factory') {
    c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 2; for (let x = -(px % 120); x < VW; x += 120) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, VH); c.stroke(); }
    for (let k = -1; k < 5; k++) { const x = k * 460 - (px % 460) + 200, y = 230 + (k % 2) * 90; c.save(); c.translate(x, y); c.rotate(t * (k % 2 ? 0.6 : -0.6)); c.fillStyle = '#6d7491'; c.beginPath(); for (let q = 0; q < 20; q++) { const e = q * TAU / 20, r = q % 2 ? 70 : 86; c.lineTo(Math.cos(e) * r, Math.sin(e) * r); } c.fill(); c.fillStyle = '#4a506a'; c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.fill(); c.restore(); }
    c.fillStyle = '#6f7892'; c.fillRect(0, 90, VW, 22); c.fillStyle = '#ffd166'; for (let x = -((px * 1.4) % 60); x < VW; x += 60) c.fillRect(x, 96, 30, 10);
  } else {
    c.fillStyle = 'rgba(255,240,200,.8)'; c.beginPath(); c.arc(VW * 0.75, 200, 90, 0, TAU); c.fill();
    for (let L2 = 0; L2 < 2; L2++) { const sp = L2 ? 0.3 : 0.15, base = L2 ? 470 : 400; c.fillStyle = L2 ? '#8a4a6a' : '#b8708a'; for (let k = -1; k < 30; k++) { const w = 70 + (k * 37) % 60, x = k * 110 - ((v.x * sp) % 110), h = 120 + ((k * 73) % 140); c.fillRect(x, base - h + 200 * L2 * 0, w, h + 600); if (L2) { c.fillStyle = 'rgba(255,230,150,.7)'; for (let q = 0; q < 4; q++) c.fillRect(x + 12 + (q % 2) * 26, base - h + 20 + Math.floor(q / 2) * 34, 12, 16); c.fillStyle = '#8a4a6a'; } } }
  }
}
function platform(c, v, p, th, id, t) {
  const x0 = X(v, p.x0), x1 = X(v, p.x1), y = Y(v, p.y); if (x1 < -50 || x0 > VW + 50) return;
  c.fillStyle = th.body; c.fillRect(x0, y, x1 - x0, VH - y + 10);
  if (id === 'kitchen') { c.fillStyle = th.body2; for (let x = x0 + 10; x < x1 - 60; x += 110) { rr(c, x, y + 46, 96, 150, 8); c.fill(); c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2; rr(c, x + 8, y + 54, 80, 134, 5); c.stroke(); } c.fillStyle = '#e8c48a'; for (let x = x0 + 10; x < x1 - 60; x += 110) { rr(c, x + 40, y + 56, 16, 6, 3); c.fill(); } }
  else if (id === 'garden') { c.fillStyle = th.body2; for (let k = 0; k < (x1 - x0) / 60; k++) { c.beginPath(); c.arc(x0 + 30 + k * 60, y + 80 + (k % 3) * 30, 9, 0, TAU); c.fill(); } }
  else if (id === 'factory') { c.fillStyle = th.body2; for (let x = x0; x < x1; x += 80) c.fillRect(x, y + 30, 4, VH); c.fillStyle = 'rgba(0,0,0,.25)'; for (let x = x0 + 20; x < x1; x += 80) { c.beginPath(); c.arc(x, y + 50, 4, 0, TAU); c.fill(); } }
  else { c.fillStyle = th.body2; for (let yy = y + 40; yy < VH; yy += 40) for (let x = x0 + ((yy / 40) % 2) * 30; x < x1; x += 60) c.fillRect(x, yy, 56, 36); }
  c.fillStyle = th.top2; c.fillRect(x0, y, x1 - x0, 30); { const tg = c.createLinearGradient(0, y, 0, y + 20); tg.addColorStop(0, shade(th.top, 0.12)); tg.addColorStop(1, th.top); c.fillStyle = tg; } c.fillRect(x0, y, x1 - x0, 20);
  c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x0, y, x1 - x0, 3); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x0, y, 4, VH - y + 10); c.fillRect(x1 - 4, y, 4, VH - y + 10); // w21: viền sáng/tối cho khối có chiều sâu
  if (id === 'kitchen') { c.fillStyle = 'rgba(0,0,0,.06)'; for (let x = x0; x < x1; x += 40) c.fillRect(x, y, 20, 20); }
  if (id === 'garden') { c.fillStyle = th.top; for (let x = x0; x < x1; x += 14) { c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x + 7, y - 10 - ((x * 7) % 6)); c.lineTo(x + 14, y + 2); c.fill(); } }
  if (id === 'roof') { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x0, y, x1 - x0, 5); }
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x0, y + 30, x1 - x0, 8);
}
function chef(c, v, ch, col, t, hd, label) {
  const x = X(v, ch.x), y = Y(v, ch.y), sw = Math.sin(ch.walk * 1.4) * (ch.on ? 1 : 0.3);
  shadowEllipse(c, x, y + 2, 30, 8, ch.on ? 0.22 : 0.1);
  // chân
  c.strokeStyle = '#3a3550'; c.lineWidth = 12; c.lineCap = 'round';
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 8, y - 40); c.lineTo(x + s * 8 + sw * 12 * s, y - 6); c.stroke(); c.fillStyle = '#2a2638'; c.beginPath(); c.ellipse(x + s * 8 + sw * 12 * s + 4, y - 4, 11, 6, 0, 0, TAU); c.fill(); }
  // thân & tạp dề
  const by = y - 44 - (ch.land ? ch.land * -6 : 0);
  c.fillStyle = '#ffffff'; rr(c, x - 24, by - 58, 48, 64, 18); c.fill();
  c.fillStyle = col; rr(c, x - 18, by - 36, 36, 42, 10); c.fill(); c.fillStyle = shade(col, 0.3); c.fillRect(x - 10, by - 26, 20, 4);
  // đầu
  ball(c, x, by - 76, 22, '#ffd2b0', 0.3);
  const fd = ch.i ? -1 : 1; c.fillStyle = '#2a2638'; c.beginPath(); c.arc(x + fd * 4, by - 79, 3, 0, TAU); c.arc(x + fd * 14, by - 79, 3, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,120,120,.45)'; c.beginPath(); c.arc(x + fd * 16, by - 70, 4, 0, TAU); c.fill();
  c.strokeStyle = '#7a3a2a'; c.lineWidth = 2.5; c.beginPath(); c.arc(x + (ch.i ? -9 : 9), by - 68, 5, 0.2, Math.PI - 0.2); c.stroke();
  if (ch.stun > 0) txt(c, '✦', x + Math.cos(t * 9) * 22, by - 112, 16, '#ffd166');
  // mũ đầu bếp
  c.fillStyle = '#fff'; c.fillRect(x - 18, by - 104, 36, 16); c.beginPath(); c.arc(x - 12, by - 110, 13, 0, TAU); c.arc(x + 2, by - 118, 15, 0, TAU); c.arc(x + 14, by - 108, 12, 0, TAU); c.fill(); c.fillStyle = col; c.fillRect(x - 18, by - 94, 36, 5);
  // tay tới khay
  c.strokeStyle = '#ffffff'; c.lineWidth = 11; c.beginPath(); c.moveTo(x + (ch.i ? -14 : 14), by - 48); c.lineTo(X(v, hd.x), Y(v, hd.y) + 6); c.stroke();
  c.fillStyle = '#ffd2b0'; c.beginPath(); c.arc(X(v, hd.x), Y(v, hd.y) + 6, 8, 0, TAU); c.fill();
  if (label) { rr(c, x - 22, by - 160, 44, 24, 12); c.fillStyle = col; c.fill(); txt(c, label, x, by - 148, 14, '#fff', 'center', 900); }
}
function cakeShape(c, tiers, t) {
  const W0 = [CAKEW, CAKEW * 0.8, CAKEW * 0.6], cols = [['#ffd1e0', '#ff8fb5'], ['#fff3d6', '#ffcf73'], ['#e0f4ff', '#8fd0ff']];
  let y = 0;
  for (let k = 0; k < tiers; k++) {
    const w = W0[k], [a, b] = cols[k];
    c.fillStyle = b; rr(c, -w / 2, y - TIER, w, TIER, 8); c.fill();
    c.fillStyle = a; rr(c, -w / 2, y - TIER, w, 12, 6); c.fill();
    c.beginPath(); for (let q = 0; q <= 6; q++) { const xx = -w / 2 + q * w / 6; c.arc(xx, y - TIER + 12, w / 14, 0, Math.PI); } c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-w / 2 + 6, y - TIER + 16, 6, TIER - 20);
    c.fillStyle = '#ff3d6e'; for (let q = 0; q < 4; q++) { c.beginPath(); c.arc(-w / 2 + 10 + q * (w - 20) / 3, y - 8, 3, 0, TAU); c.fill(); }
    y -= TIER;
  }
  if (tiers > 0) { // nến & quả anh đào
    for (const s of [-1, 1]) { c.fillStyle = s > 0 ? '#8ab4ff' : '#ffd166'; c.fillRect(s * 12 - 3, y - 20, 6, 20); c.fillStyle = '#ffb347'; c.beginPath(); c.ellipse(s * 12, y - 26 + Math.sin(t * 14 + s) * 1.2, 4, 7, 0, 0, TAU); c.fill(); c.fillStyle = '#fff6c4'; c.beginPath(); c.arc(s * 12, y - 25, 2, 0, TAU); c.fill(); }
    ball(c, 0, y - 8, 8, '#e8263f', 0.5); c.strokeStyle = '#3f8a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, y - 15); c.quadraticCurveTo(4, y - 26, 10, y - 28); c.stroke();
  }
}
function drawWorld(c, S, t, m) {
  const v = S.view || cam(S), th = TH[S.lv.th], id = S.lv.th, W = S.W;
  c.save(); c.beginPath(); c.rect(0, 0, VW, VH); c.clip();
  drawBg(c, S, t, v, th);
  // hố
  c.fillStyle = th.pit; c.fillRect(0, Y(v, 760), VW, VH - Y(v, 760));
  if (id === 'garden') { c.fillStyle = 'rgba(255,255,255,.25)'; for (let k = 0; k < 30; k++) { const x = ((k * 97 - v.x) % VW + VW) % VW; c.fillRect(x, Y(v, 780) + (k % 4) * 30 + Math.sin(t * 2 + k) * 4, 30, 3); } }
  // vùng đặc biệt (dưới sàn)
  for (const p of W.P) platform(c, v, p, th, id, t);
  for (const z of W.Z) {
    const p = W.P.find((q) => q.x0 === z.x0) || { y: 700 }, x0 = X(v, z.x0), x1 = X(v, z.x1), y = Y(v, p.y); if (x1 < 0 || x0 > VW) continue;
    if (z.k === 's') { c.fillStyle = 'rgba(140,220,255,.75)'; c.fillRect(x0, y - 4, x1 - x0, 12); c.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < (x1 - x0) / 26; k++) { const bx = x0 + 13 + k * 26, r = 5 + ((k * 7) % 6); c.beginPath(); c.arc(bx, y - 4 - r * 0.6 + Math.sin(t * 3 + k) * 2, r, 0, TAU); c.fill(); } }
    else if (z.k === 'c') { c.fillStyle = '#2b2e3c'; c.fillRect(x0, y - 6, x1 - x0, 26); c.fillStyle = '#ffd166'; const off = ((t * 150 * z.d) % 40 + 40) % 40; c.save(); c.beginPath(); c.rect(x0, y - 6, x1 - x0, 26); c.clip(); for (let x = x0 - 40 + off; x < x1 + 40; x += 40) { c.beginPath(); c.moveTo(x, y - 2); c.lineTo(x + 12 * z.d, y + 7); c.lineTo(x, y + 16); c.lineTo(x + 6 * z.d, y + 7); c.fill(); } c.restore(); for (const xx of [x0, x1]) { ball(c, xx, y + 7, 14, '#8f97a8', 0.4); } }
    else if (z.k === 'w') { const fx0 = z.d > 0 ? x0 - 20 : x1 + 20; c.save(); c.translate(fx0, y - 200); c.fillStyle = '#5d6378'; c.fillRect(-12, 0, 24, 200); ball(c, 0, 0, 56, '#d9dee8', 0.3); c.rotate(t * 14); c.fillStyle = '#8f97a8'; for (let q = 0; q < 3; q++) { c.rotate(TAU / 3); c.beginPath(); c.ellipse(0, -26, 12, 26, 0, 0, TAU); c.fill(); } c.restore(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; for (let k = 0; k < 14; k++) { const L2 = x1 - x0, xx = x0 + (((k * 137 + t * 420 * z.d) % L2) + L2) % L2, yy = y - 120 - (k % 5) * 40; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + 50 * z.d, yy); c.stroke(); } }
  }
  // kệ treo
  for (const b of W.B) { const x0 = X(v, b.x0), x1 = X(v, b.x1), y = Y(v, b.y); if (x1 < 0 || x0 > VW) continue; c.strokeStyle = '#6b5a4a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0 + 20, 0); c.lineTo(x0 + 20, y - 40); c.moveTo(x1 - 20, 0); c.lineTo(x1 - 20, y - 40); c.stroke(); c.fillStyle = b.hit ? '#a06a4a' : '#b8794a'; rr(c, x0, y - 22, x1 - x0, 22, 5); c.fill(); c.fillStyle = '#8a5432'; c.fillRect(x0, y - 6, x1 - x0, 6); for (let x = x0 + 24; x < x1 - 30; x += 52) { const k = Math.round(x) % 3; c.fillStyle = ['#ffd166', '#ff8fb5', '#8fd0ff'][k]; rr(c, x, y - 62, 30, 40, 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x + 2, y - 68, 26, 8); } c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(x0, y, x1 - x0, 10); }
  // cờ đích: bàn tiệc
  { const fx0 = X(v, W.flag), p = W.P[W.P.length - 1], y = Y(v, p.y); c.fillStyle = '#fff'; rr(c, fx0 + 40, y - 90, 200, 16, 6); c.fill(); c.fillStyle = '#ff8fb5'; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(fx0 + 40 + k * 34, y - 74); c.lineTo(fx0 + 57 + k * 34, y - 54); c.lineTo(fx0 + 74 + k * 34, y - 74); c.fill(); } c.fillStyle = '#b8794a'; c.fillRect(fx0 + 56, y - 74, 10, 74); c.fillRect(fx0 + 214, y - 74, 10, 74);
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(fx0, y); c.lineTo(fx0, y - 300); c.stroke(); for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#2a2638' : '#fff'; c.fillRect(fx0 + (k % 4) * 20, y - 300 + Math.floor(k / 4) * 20 + Math.sin(t * 4 + k) * 2, 20, 20); }
    ['#ff6b9a', '#ffd166', '#8ab4ff'].forEach((col, k) => { const bx = fx0 + 120 + k * 40, byy = y - 200 - k * 22 + Math.sin(t * 2 + k) * 8; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx, byy + 30); c.lineTo(fx0 + 140, y - 90); c.stroke(); ball(c, bx, byy, 26, col, 0.4); }); }
  // anh đào
  for (const q of W.CH) if (!q.got) { const x = X(v, q.x), y = Y(v, q.y) + Math.sin(t * 3 + q.x) * 6; if (x < -30 || x > VW + 30) continue; c.fillStyle = 'rgba(255,61,90,.2)'; c.beginPath(); c.arc(x, y, 24, 0, TAU); c.fill(); c.strokeStyle = '#3f8a3a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 7, y); c.quadraticCurveTo(x - 4, y - 20, x + 4, y - 24); c.moveTo(x + 8, y + 2); c.quadraticCurveTo(x + 6, y - 16, x + 4, y - 24); c.stroke(); ball(c, x - 8, y + 2, 9, '#e8263f', 0.5); ball(c, x + 9, y + 4, 9, '#e8263f', 0.5); }
  // cán bột
  for (const p of W.PINS) { const x = X(v, p.x), y = Y(v, p.y) - p.r; if (x < -80 || x > VW + 80) continue; shadowEllipse(c, x, y + p.r, 50, 6, 0.2); c.save(); c.translate(x, y); c.fillStyle = '#d9a066'; rr(c, -34, -p.r, 68, p.r * 2, 10); c.fill(); c.strokeStyle = 'rgba(120,70,30,.45)'; c.lineWidth = 3; for (let k = 0; k < 4; k++) { const xx = ((p.rot * 12 + k * 17) % 68 + 68) % 68 - 34; c.beginPath(); c.moveTo(xx, -p.r + 3); c.lineTo(xx, p.r - 3); c.stroke(); } c.fillStyle = '#a8703e'; rr(c, -52, -6, 20, 12, 5); c.fill(); rr(c, 32, -6, 20, 12, 5); c.fill(); c.restore(); }
  // đầu bếp + khay + bánh
  const hd = hands(S), Ti = trayInfo(S), k = S.cake;
  const lab = (i) => (m && m.human[i] && S.t < 3 ? (m.humans > 1 ? 'P' + (i + 1) : T('Bạn', 'You')) : null);
  chef(c, v, S.ch[0], COL[0], t, hd[0], lab(0)); chef(c, v, S.ch[1], COL[1], t, hd[1], lab(1));
  c.save(); c.translate(X(v, Ti.cx), Y(v, Ti.cy)); c.rotate(Ti.th);
  c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, -Ti.half, 4, Ti.half * 2, 8, 4); c.fill();
  const tg = c.createLinearGradient(0, -6, 0, 6); tg.addColorStop(0, '#f4f6fa'); tg.addColorStop(1, '#a9b2c2'); c.fillStyle = tg; rr(c, -Ti.half, -6, Ti.half * 2, 12, 6); c.fill();
  c.fillStyle = '#fff'; c.fillRect(-Ti.half + 8, -5, Ti.half * 2 - 16, 2);
  if (!k.fall) { c.save(); c.translate(k.u, -6); c.rotate(k.ph); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, CAKEW / 2 + 8, 5, 0, 0, TAU); c.fill(); cakeShape(c, k.tiers, t); c.restore(); }
  c.restore();
  if (k.fall) { const f = k.fall; c.save(); c.translate(X(v, f.x), Y(v, f.y)); if (f.splat) { c.fillStyle = '#ffd1e0'; c.beginPath(); c.ellipse(0, -6, 70, 16, 0, 0, TAU); c.fill(); c.fillStyle = '#ff8fb5'; for (let q = 0; q < 7; q++) { c.beginPath(); c.arc(-60 + q * 20, -10 - (q % 2) * 8, 10, 0, TAU); c.fill(); } ball(c, 20, -26, 8, '#e8263f', 0.5); } else { c.rotate(f.rot); cakeShape(c, Math.max(1, k.tiers), t); } c.restore(); }
  // gió
  c.restore();
  if (Math.abs(S.wind) > 0.2) { c.strokeStyle = 'rgba(255,255,255,' + Math.abs(S.wind) * 0.35 + ')'; c.lineWidth = 2; for (let q = 0; q < 24; q++) { const xx = ((q * 211 + t * 900 * Math.sign(S.wind)) % VW + VW) % VW, yy = (q * 97) % VH; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + 60 * Math.sign(S.wind), yy); c.stroke(); } }
}
let idleS = null;
run({
  coop: true, levels: LEVELS, coopWinTitle: ['Giao bánh thành công!', 'Cake delivered!'], coopFailTitle: ['Bánh rơi mất rồi!', 'The cake fell!'], world: { w: 1600, h: 900 }, orient: 'fit', colors: COL, bg: '#2a1a24', maxDpr: 2, countdown: 1.8, endPause: 2.2, bpm: 104,
  fitWorld: (asp, portrait, touch) => { const a = portrait && touch ? asp / 0.62 : asp; if (a >= 1.25) { VW = 1600; VH = 900; } else { VW = 1150; VH = Math.round(Math.min(1500, 1150 / Math.max(0.6, a))); } return { w: VW, h: VH }; },
  tag: ['Hai đầu bếp khiêng chung khay bánh kem – phối hợp để bánh không đổ!', 'Two chefs carry one cake tray – teamwork keeps it from falling!'],
  hintKeys: ['P1: A D đi · W S nâng/hạ tay · Space nhảy  |  P2: ← → · ↑ ↓ · Enter', 'P1: A D walk · W S raise/lower · Space jump  |  P2: ← → · ↑ ↓ · Enter'],
  hintTouch: ['Cần: trái/phải để đi, lên/xuống để nâng/hạ khay · nút ⤒ nhảy', 'Stick: left/right to walk, up/down to raise/lower the tray · ⤒ to jump'],
  hintDuo: ['Mỗi người một đầu bếp – nói chuyện với nhau để đi đều bước!', 'One chef each – talk to each other and keep in step!'],
  controls: { stick: true, buttons: [{ id: 'a', icon: '⤒', vi: 'Nhảy', en: 'Jump' }] },
  newRound: (m) => { m.seed = m.seed ?? Math.floor(Math.random() * 1e9); const S = newRound(m); cam(S); return S; },
  step: (S, inp, dt, fx) => {
    const v = S.view || cam(S);
    const f = Object.assign({}, fx, { burst: (x, y, ...a) => fx.burst(X(v, x), Y(v, y), ...a), ring: (x, y, ...a) => fx.ring(X(v, x), Y(v, y), ...a), text: (x, y, ...a) => fx.text(X(v, x), Y(v, y), ...a) });
    step(S, inp, dt, f); cam(S);
  },
  result,
  ai: (S, i, d, dt, m) => ai(S, i, 3 - d, dt, m), // bạn đồng hành: "Dễ" = bạn khéo nhất
  roundHint: (m) => T('Màn ', 'Level ') + (m.cfg.level + 1) + ': ' + T(LEVELS[m.cfg.level].vi, LEVELS[m.cfg.level].en) + T(' – đưa bánh tới bàn tiệc 🎉', ' – bring the cake to the party 🎉'),
  onMatchEnd: (m, r) => {
    if (m.humans > 1) r.ach('duo');
    if (r.ok) r.ach('first');
    if (r.ok && r.stars === 3) r.ach('perfect');
    const res = m.result || {}; if (res.ok && res.all) r.ach('cherry');
    if (r.ok && m.cfg.level === LEVELS.length - 1) r.ach('roof');
    if (Object.keys(r.st.lv).length >= LEVELS.length && Object.values(r.st.lv).every((s) => s >= 3)) r.ach('master');
  },
  draw: (c, S, t, m) => drawWorld(c, S, t, m),
  drawIdle: (c, t, cfg) => { if (!idleS || idleS.lv !== LEVELS[cfg.level]) { idleS = newRound({ cfg: { level: cfg.level || 0, opt: {} }, round: 1, seed: 2 }); } const x = 200 + (t * 120) % 900; idleS.ch[0].x = x; idleS.ch[1].x = x + 220; idleS.ch.forEach((ch) => { ch.walk = t * 8; ch.on = true; }); idleS.cake.ph = Math.sin(t * 3) * 0.08; idleS.view = null; cam(idleS); idleS.view.x = x + 230; drawWorld(c, idleS, t, null); },
  drawHud: (c, S, W, Hh, y, m) => {
    const w = Math.min(420, W - 150), x0 = W / 2 - w / 2, Wd = S.W;
    rr(c, x0 - 10, y - 18, w + 20, 36, 18); c.fillStyle = 'rgba(20,10,20,.62)'; c.fill();
    const k = Math.max(0, Math.min(1, ((S.ch[0].x + S.ch[1].x) / 2) / Wd.flag));
    const bx0 = x0 + 92, bw = w - 196;
    txt(c, T('Màn ', 'Lv ') + (m.cfg.level + 1), x0 + 8, y + 1, 14, '#ffd166', 'left', 900);
    rr(c, bx0, y - 5, bw, 10, 5); c.fillStyle = 'rgba(255,255,255,.16)'; c.fill(); rr(c, bx0, y - 5, Math.max(10, bw * k), 10, 5); c.fillStyle = '#ff8fb5'; c.fill();
    txt(c, '🎂', bx0 + bw * k, y - 1, 16); txt(c, '🏁', bx0 + bw + 12, y, 14);
    const tiers = S.cake.tiers; txt(c, '🍒' + S.got + '  ' + '▮'.repeat(tiers) + '▯'.repeat(3 - tiers), x0 + w - 2, y + 1, 13, '#fff', 'right', 900);
    const late = S.t > Wd.par; txt(c, S.t.toFixed(0) + 's / ' + Wd.par + 's', W / 2, y + 30, 12, late ? '#ff9a9a' : 'rgba(255,255,255,.8)', 'center', 800);
  },
  thumb: (c, w, h, i) => { const S = newRound({ cfg: { level: i, opt: {} }, round: 1, seed: 1 }); const ov = [VW, VH]; VW = 1600; VH = 900; S.ch[0].x = 600; S.ch[1].x = 820; cam(S); S.view.x = 900; c.save(); c.scale(w / VW, h / VH); drawWorld(c, S, 0, null); c.restore(); [VW, VH] = ov; }
});
void build;
