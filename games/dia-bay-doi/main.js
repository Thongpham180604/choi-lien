import { run, T, rr, shade, rgba, txt, ball, shadowEllipse } from './duo.js';
import { WW, WH, TOP, BOT, PR, DR, MID, TARGET, ZONE, ARENAS, newRound, step, result, ai, setLang } from './logic.js';
const H = window.Hub; setLang(H.lang());
const COL = ['#3ec7ff', '#ff5d8f'];
const TAU = Math.PI * 2;
document.documentElement.style.setProperty('--dm-acc', '#ff5d8f'); document.documentElement.style.setProperty('--dm-acc2', '#3ec7ff');
const CT = {
  gym: { f0: '#d9a467', f1: '#cf9a5c', line: '#ffffff', out: '#3b2a4a' },
  beach: { f0: '#f3d9a0', f1: '#ead08f', line: '#ffffff', out: '#2a8fc4' },
  blocks: { f0: '#3d7fc4', f1: '#3676b8', line: '#ffffff', out: '#1d2c4a' },
  wind: { f0: '#6cbf5a', f1: '#62b450', line: '#ffffff', out: '#2d5a3a' },
  ice: { f0: '#e4f4ff', f1: '#d4ecfb', line: '#7ab8e0', out: '#2a4a6a' },
  neon: { f0: '#1a1640', f1: '#17133a', line: '#ff5df0', out: '#08061a' }
};
const cache = {};
function courtCanvas(a) {
  if (cache[a.id]) return cache[a.id];
  const cv = document.createElement('canvas'); cv.width = WW; cv.height = WH; const c = cv.getContext('2d'), th = CT[a.id];
  c.fillStyle = th.out; c.fillRect(0, 0, WW, WH);
  let s = 3; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  if (a.id === 'beach') { c.fillStyle = '#4fb6e8'; c.fillRect(0, 0, WW, TOP - 10); c.fillRect(0, BOT + 10, WW, WH); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; for (let x = 0; x < WW; x += 60) { c.beginPath(); c.arc(x, TOP - 14, 30, 0.2, Math.PI - 0.2); c.stroke(); c.beginPath(); c.arc(x + 30, BOT + 14, 30, Math.PI + 0.2, -0.2); c.stroke(); } }
  c.fillStyle = th.f0; c.fillRect(40, TOP, WW - 80, BOT - TOP);
  if (a.id === 'gym') { for (let y = TOP; y < BOT; y += 30) { c.fillStyle = ((y - TOP) / 30) % 2 ? th.f1 : th.f0; c.fillRect(40, y, WW - 80, Math.min(30, BOT - y)); c.fillStyle = 'rgba(90,50,20,.15)'; for (let x = 40 + ((y / 30) % 4) * 70; x < WW - 40; x += 280) c.fillRect(x, y, 2, Math.min(30, BOT - y)); } }
  else if (a.id === 'beach') { for (let k = 0; k < 900; k++) { c.fillStyle = R() < 0.5 ? 'rgba(180,140,80,.25)' : 'rgba(255,255,255,.35)'; c.fillRect(40 + R() * (WW - 80), TOP + R() * (BOT - TOP), 3, 3); } }
  else if (a.id === 'wind') { for (let x = 40; x < WW - 40; x += 80) { c.fillStyle = (x / 80) % 2 ? th.f1 : th.f0; c.fillRect(x, TOP, 80, BOT - TOP); } }
  else if (a.id === 'ice') { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; for (let k = 0; k < 50; k++) { c.beginPath(); c.arc(40 + R() * (WW - 80), TOP + R() * (BOT - TOP), 30 + R() * 90, R() * 6, R() * 6 + 1.1); c.stroke(); } }
  else if (a.id === 'neon') { c.strokeStyle = 'rgba(120,90,255,.18)'; c.lineWidth = 2; for (let x = 40; x < WW; x += 50) { c.beginPath(); c.moveTo(x, TOP); c.lineTo(x, BOT); c.stroke(); } for (let y = TOP; y < BOT; y += 50) { c.beginPath(); c.moveTo(40, y); c.lineTo(WW - 40, y); c.stroke(); } }
  // nửa sân tô màu
  COL.forEach((col, i) => { const g = c.createLinearGradient(i ? WW - 40 : 40, 0, MID, 0); g.addColorStop(0, rgba(col, 0.22)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(i ? MID : 40, TOP, MID - 40, BOT - TOP); });
  // vạch
  c.strokeStyle = th.line; c.lineWidth = 6; c.strokeRect(40, TOP, WW - 80, BOT - TOP);
  c.lineWidth = 4; c.beginPath(); c.moveTo(MID, TOP); c.lineTo(MID, BOT); c.stroke();
  c.beginPath(); c.arc(MID, 450, 90, 0, TAU); c.stroke();
  for (const x of [340, WW - 340]) { c.setLineDash([16, 14]); c.beginPath(); c.moveTo(x, TOP); c.lineTo(x, BOT); c.stroke(); c.setLineDash([]); }
  // lưới giữa
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(MID - 6, TOP, 12, BOT - TOP); c.fillStyle = 'rgba(255,255,255,.75)'; for (let y = TOP; y < BOT; y += 16) c.fillRect(MID - 4, y, 8, 8);
  // tường ghi điểm
  for (const i of [0, 1]) {
    const x = i ? WW - 40 : 0, col = COL[i];
    c.fillStyle = shade(col, -0.35); c.fillRect(x, TOP, 40, BOT - TOP);
    c.fillStyle = col; c.fillRect(x + (i ? 0 : 8), TOP, 32, ZONE[0] - TOP); c.fillRect(x + (i ? 0 : 8), ZONE[1], 32, BOT - ZONE[1]);
    c.fillStyle = '#ffd166'; c.fillRect(x + (i ? 0 : 8), ZONE[0], 32, ZONE[1] - ZONE[0]);
    c.fillStyle = 'rgba(255,255,255,.35)'; for (let y = TOP; y < BOT; y += 24) c.fillRect(x + (i ? 0 : 8), y, 32, 3);
    for (const [y, n] of [[(TOP + ZONE[0]) / 2, '3'], [450, '5'], [(ZONE[1] + BOT) / 2, '3']]) { c.save(); c.translate(x + 20 + (i ? -2 : 4), y); c.rotate(i ? -Math.PI / 2 : Math.PI / 2); txt(c, n, 0, 0, 26, n === '5' ? '#5a3a00' : '#fff', 'center', 900); c.restore(); }
  }
  cache[a.id] = cv; return cv;
}
function player(c, p, col, t, S, holding, rot) {
  c.save(); c.translate(p.x, p.y);
  shadowEllipse(c, 4, 10, PR + 4, PR * 0.7, 0.25);
  if (p.meter >= 1) { const g = c.createRadialGradient(0, 0, PR, 0, 0, PR + 26); g.addColorStop(0, rgba('#ffd166', 0.6)); g.addColorStop(1, 'rgba(255,209,102,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, PR + 26, 0, TAU); c.fill(); }
  const f = p.face, lx = Math.cos(f), ly = Math.sin(f);
  // chân
  for (const s of [-1, 1]) { const off = Math.sin(p.run * 1.6 + (s > 0 ? Math.PI : 0)) * 9; c.fillStyle = '#2a2638'; c.beginPath(); c.arc(-ly * s * 13 + lx * off, lx * s * 13 + ly * off, 8, 0, TAU); c.fill(); }
  if (p.dash > 0) { c.globalAlpha = 0.4; ball(c, -lx * 24, -ly * 24, PR * 0.9, col, 0.3); c.globalAlpha = 1; }
  ball(c, 0, 0, PR, col, 0.4);
  // tay
  c.fillStyle = '#ffd2b0'; for (const s of [-1, 1]) { c.beginPath(); c.arc(-ly * s * (PR - 2) + lx * 8, lx * s * (PR - 2) + ly * 8, 8, 0, TAU); c.fill(); }
  // đầu (tóc + băng đô)
  ball(c, 0, 0, 17, '#ffd2b0', 0.3); c.fillStyle = '#3a2a2a'; c.beginPath(); c.arc(-lx * 4, -ly * 4, 15, 0, TAU); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.arc(-lx * 3, -ly * 3, 14, f + 1.2, f - 1.2 + TAU); c.stroke();
  c.restore();
  if (holding) { // vòng ném nhanh
    const k = Math.max(0, 1 - p.hold / 0.5); if (k > 0) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 5; c.beginPath(); c.arc(p.x, p.y, PR + 14, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); }
    const lim = Math.max(0, 1 - p.hold / 1.4); c.strokeStyle = rgba('#ff6b6b', 0.6); c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, PR + 22, -Math.PI / 2, -Math.PI / 2 + TAU * lim); c.stroke();
  }
  // thanh siêu ném
  c.save(); c.translate(p.x, p.y); c.rotate(-rot); c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, -24, PR + 12, 48, 7, 3.5); c.fill(); c.fillStyle = p.meter >= 1 ? '#ffd166' : '#fff'; rr(c, -24, PR + 12, Math.max(4, 48 * p.meter), 7, 3.5); c.fill();
  if (p.stun > 0) txt(c, '✦', Math.cos(t * 10) * 20, -PR - 12, 15, '#ffd166');
  c.restore();
}
function disc(c, d, t, S) {
  if (d.held === -2) return;
  const col = d.held >= 0 ? COL[d.held] : d.last >= 0 ? COL[d.last] : '#fff';
  if (d.held < 0) for (let k = 0; k < d.trail.length; k++) { const [x, y] = d.trail[k], q = k / d.trail.length; c.fillStyle = d.sup ? rgba('#ffb347', q * 0.6) : rgba(col, q * 0.45); c.beginPath(); c.arc(x, y, DR * q, 0, TAU); c.fill(); }
  if (d.held < 0) shadowEllipse(c, d.x + 10, d.y + 18, DR, DR * 0.5, 0.25);
  c.save(); c.translate(d.x, d.y);
  if (d.sup) { const g = c.createRadialGradient(0, 0, 4, 0, 0, DR * 2.4); g.addColorStop(0, 'rgba(255,240,150,.9)'); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, DR * 2.4, 0, TAU); c.fill(); }
  c.rotate(d.spin);
  c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, DR, 0, TAU); c.fill();
  c.fillStyle = col; c.beginPath(); c.arc(0, 0, DR - 4, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, DR * 0.5, 0, Math.PI * 1.2); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(DR * 0.5, 0, 3, 0, TAU); c.fill();
  c.restore();
}
let idleS = null;
function drawWorld(c, S, t, view) {
  const a = S.a, rot = view ? view.rot : 0;
  c.drawImage(courtCanvas(a), 0, 0);
  // điểm lớn mờ
  for (const i of [0, 1]) { c.save(); c.translate(i ? WW * 0.75 : WW * 0.25, 450); c.rotate(-rot); txt(c, String(S.score[i]), 0, 0, 220, a.id === 'neon' ? rgba(COL[i], 0.16) : 'rgba(255,255,255,.16)', 'center', 900); c.restore(); }
  if (a.blocks) for (const [x, y, r] of a.blocks) { shadowEllipse(c, x + 6, y + 10, r + 4, r * 0.7, 0.25); ball(c, x, y, r, '#ff9f43', 0.4); c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r * 0.6, 0, TAU); c.stroke(); }
  if (a.gate) { const y = S.gateY; c.fillStyle = 'rgba(255,93,240,.25)'; rr(c, MID - 18, y - 90, 36, 180, 14); c.fill(); c.strokeStyle = '#ff5df0'; c.lineWidth = 5; rr(c, MID - 12, y - 80, 24, 160, 10); c.stroke(); c.fillStyle = '#fff'; c.fillRect(MID - 3, y - 70, 6, 140); }
  if (a.wind) { // cờ gió & vệt gió
    for (const x of [200, 800, 1400]) { c.fillStyle = '#ddd'; c.fillRect(x - 3, 10, 6, 52); c.fillStyle = '#ff6b6b'; c.beginPath(); c.moveTo(x, 14); c.lineTo(x + 6, 14 + 34 * Math.sign(S.wind || 0.01) * Math.min(1, Math.abs(S.wind) * 2 + 0.2) + 0); c.lineTo(x + 40 * (0.4 + Math.abs(S.wind)), 30 + S.wind * 30); c.closePath(); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,' + Math.min(0.6, Math.abs(S.wind) * 0.8) + ')'; c.lineWidth = 3; for (let k = 0; k < 18; k++) { const x = 60 + (k * 173) % 1480, y = TOP + (((k * 97 + t * 400 * Math.sign(S.wind)) % 760) + 760) % 760; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 40 * Math.sign(S.wind)); c.stroke(); }
  }
  if (a.id === 'neon') { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,93,240,.35)'; c.lineWidth = 14; c.strokeRect(40, TOP, WW - 80, BOT - TOP); c.restore(); }
  const ls = S.lastScore; if (ls && S.t - ls.t < 0.8) { const k = (S.t - ls.t) / 0.8; c.fillStyle = rgba('#ffffff', 0.6 * (1 - k)); c.beginPath(); c.arc(ls.x, ls.y, 40 + k * 160, 0, TAU); c.fill(); }
  for (const p of S.p) player(c, p, COL[p.i], t, S, S.d.held === p.i, rot);
  disc(c, S.d, t, S);
}
run({
  world: { w: WW, h: WH }, orient: 'rotate', p1Side: 'left', colors: COL, bg: '#120e26', maxDpr: 2,
  drawBack: (c, W, Hh, S, m, t, cfg) => { const a = S ? S.a : ARENAS[cfg.arena] || ARENAS[0]; c.fillStyle = shade(CT[a.id].out, -0.3); c.fillRect(0, 0, W, Hh); },
  tag: ['Bắt đĩa, ném xoáy, ghi điểm vào tường sau lưng đối thủ!', 'Catch, curve and smash the disc into the wall behind your rival!'],
  hintKeys: ['P1: W A S D · Space ném/lao · G ném xoáy  |  P2: mũi tên · Enter · K', 'P1: W A S D · Space throw/dive · G curve  |  P2: arrows · Enter · K'],
  hintTouch: ['Kéo để chạy & ngắm · 🥏 ném (hoặc lao người bắt) · 🌀 ném xoáy', 'Drag to move & aim · 🥏 throw (or dive) · 🌀 curve shot'],
  hintDuo: ['Đặt máy giữa hai người – mỗi người điều khiển ở nửa màn hình phía mình', 'Lay the device between you – each controls from their own half'],
  controls: { stick: true, buttons: [{ id: 'a', icon: '🥏', vi: 'Ném', en: 'Throw' }, { id: 'b', icon: '🌀', vi: 'Xoáy', en: 'Curve' }] },
  btnReady: (S, p, id) => (id === 'a' && S.d.held !== p ? 1 - S.p[p].cd / 0.9 : 1),
  arenas: ARENAS, firstOpts: [1, 2, 3], firstDef: 2,
  newRound: (m) => { m.seed = m.seed ?? Math.floor(Math.random() * 1e9); return newRound(m); },
  step, result, ai,
  roundHint: (m) => T('Ai đạt ' + TARGET + ' điểm trước thắng hiệp · vùng vàng = 5 điểm', 'First to ' + TARGET + ' points wins the set · gold zone = 5 points'),
  roundMsg: (S) => S.score[0] + ' – ' + S.score[1],
  onMatchEnd: (m, r) => { const s = m.stats; if ((s.dive0 || 0) >= 5) r.ach('diver'); if ((s.super0 || 0) >= 3) r.ach('super'); if ((s.five0 || 0) >= 5) r.ach('gold'); },
  draw: (c, S, t, m, v) => drawWorld(c, S, t, v),
  drawIdle: (c, t, cfg) => { if (!idleS || idleS.a !== ARENAS[cfg.arena]) { idleS = newRound({ cfg: { arena: cfg.arena, opt: {} }, round: 1, seed: 2 }); } const fx = new Proxy({}, { get: () => () => {} }); const prev = idleS.prev || (idleS.prev = [{}, {}]); const inp = [0, 1].map((i) => { const r = ai(idleS, i, 2, 1 / 60); const o = { x: r.x, y: r.y, a: r.a, b: r.b, ap: r.a && !prev[i].a, bp: r.b && !prev[i].b }; prev[i] = o; return o; }); step(idleS, inp, 1 / 60, fx); if (idleS.res !== -1 || idleS.score[0] + idleS.score[1] > 30) idleS = null; else drawWorld(c, idleS, t, null); },
  drawHud: (c, S, W, Hh, y, m) => { const L = m && m.flip ? 1 : 0, R = 1 - L, s = S.score[L] + ' : ' + S.score[R]; c.font = '900 16px sans-serif'; rr(c, W / 2 - 46, y + 22, 92, 26, 13); c.fillStyle = 'rgba(8,8,24,.6)'; c.fill(); txt(c, String(S.score[L]), W / 2 - 22, y + 36, 16, COL[L], 'center', 900); txt(c, ':', W / 2, y + 35, 15, '#fff', 'center', 900); txt(c, String(S.score[R]), W / 2 + 22, y + 36, 16, COL[R], 'center', 900); void s; },
  thumb: (c, w, h, i) => { c.save(); c.scale(w / WW, h / WH); c.drawImage(courtCanvas(ARENAS[i]), 0, 0); c.restore(); }
});
