// Golf Mini – kéo ngược để chọn lực và hướng, thả để đánh. 18 lỗ có tường, cát, nước, cầu trượt và chướng ngại quay.
import { Hub, T, canvas, pointer, particles, text, panel, prompt, seg, career } from './kit.js';
const W = 360, H = 600, R = 7, HOLE = 11, C = canvas(W, H), P = particles();
// Mỗi lỗ: bóng s, lỗ h, par, tường w [x,y,w,h], cát s2, nước wa, quay sp [cx,cy,len,tốc]
const L = [
  { s: [180, 520], h: [180, 110], par: 2, w: [] },
  { s: [90, 520], h: [270, 110], par: 2, w: [[60, 300, 200, 18]] },
  { s: [180, 530], h: [180, 90], par: 3, w: [[0, 380, 230, 18], [130, 230, 230, 18]] },
  { s: [70, 520], h: [290, 520], par: 3, w: [[160, 150, 40, 450]] },
  { s: [180, 530], h: [180, 100], par: 2, w: [], sand: [[110, 260, 140, 90]] },
  { s: [180, 540], h: [180, 80], par: 3, w: [[0, 300, 140, 18], [220, 300, 140, 18]], water: [[60, 160, 240, 60]] },
  { s: [60, 540], h: [300, 70], par: 3, w: [[100, 420, 260, 16], [0, 280, 260, 16], [100, 150, 260, 16]] },
  { s: [180, 540], h: [180, 90], par: 3, w: [], spin: [[180, 320, 120, 1.6]] },
  { s: [300, 540], h: [60, 80], par: 3, w: [[150, 200, 60, 260]], sand: [[30, 200, 100, 120]], water: [[230, 120, 130, 70]] },
  { s: [180, 540], h: [180, 300], par: 2, w: [[110, 230, 140, 14], [110, 230, 14, 150], [236, 230, 14, 150], [110, 366, 50, 14], [200, 366, 50, 14]] },
  { s: [60, 540], h: [300, 540], par: 4, w: [[110, 140, 30, 460], [220, 0, 30, 460]] },
  { s: [180, 550], h: [180, 70], par: 3, w: [[40, 440, 120, 14], [200, 440, 120, 14]], spin: [[110, 260, 90, -2], [250, 260, 90, 2]] },
  { s: [180, 540], h: [180, 80], par: 3, w: [], water: [[0, 250, 150, 110], [210, 250, 150, 110]], sand: [[150, 140, 60, 60]] },
  { s: [50, 550], h: [310, 60], par: 4, w: [[0, 460, 290, 14], [70, 350, 290, 14], [0, 240, 290, 14], [70, 130, 290, 14]] },
  { s: [180, 550], h: [180, 200], par: 3, w: [[90, 120, 180, 14], [90, 120, 14, 180], [256, 120, 14, 180], [90, 286, 70, 14]], spin: [[180, 420, 110, 2.4]] },
  { s: [60, 540], h: [300, 90], par: 3, w: [], sand: [[0, 330, 360, 60]], water: [[120, 150, 120, 120]] },
  { s: [180, 560], h: [180, 330], par: 4, w: [[60, 220, 240, 14], [60, 220, 14, 220], [286, 220, 14, 220], [60, 426, 90, 14], [210, 426, 90, 14], [140, 280, 80, 14]], spin: [[180, 120, 120, -1.8]] },
  { s: [180, 560], h: [180, 60], par: 4, w: [[0, 470, 140, 14], [220, 470, 140, 14]], spin: [[110, 360, 80, 2.6], [250, 250, 80, -2.6]], water: [[0, 140, 120, 60], [240, 140, 120, 60]], sand: [[140, 150, 80, 40]] }
];
// 3 sân: Sân Xanh (gốc), Sân Gương (lật ngang, chướng ngại quay ngược), Sân Gió (gió đẩy bóng, chướng ngại quay nhanh hơn). Hoàn thành sân trước để mở sân sau.
const COURSES = [['0', 'Sân Xanh', 'Green'], ['1', 'Sân Gương', 'Mirror'], ['2', 'Sân Gió', 'Windy']];
const mir = (r) => [W - r[0] - r[2], r[1], r[2], r[3]];
function course(k) {
  if (k === 0) return L;
  if (k === 1) return L.map((l) => ({ s: [W - l.s[0], l.s[1]], h: [W - l.h[0], l.h[1]], par: l.par, w: l.w.map(mir), sand: (l.sand || []).map(mir), water: (l.water || []).map(mir), spin: (l.spin || []).map(([a, b, c, d]) => [W - a, b, c, -d]) }));
  return L.map((l, i) => ({ ...l, spin: (l.spin || []).map(([a, b, c, d]) => [a, b, c, d * 1.35]), wind: [Math.round(Math.sin(i * 2.3) * (40 + i * 4)), Math.round(Math.cos(i * 1.7) * 25)] }));
}
const CAR = career({
  missions: [
    { id: 'h', stat: 'holes', n: [3, 6, 9, 18], vi: 'Đánh xong {n} lỗ', en: 'Finish {n} holes' },
    { id: 'p', stat: 'par', n: [2, 4, 7, 10, 14], vi: 'Đạt par hoặc tốt hơn ở {n} lỗ', en: 'Par or better on {n} holes' },
    { id: 'b', stat: 'birdie', n: [1, 2, 4, 6], vi: 'Ghi {n} birdie', en: 'Score {n} birdies' },
    { id: 'a', stat: 'ace', n: [1, 2, 3], vi: 'Ghi {n} hole-in-one', en: 'Score {n} holes-in-one' },
    { id: 'd', stat: 'dry', n: [3, 6, 9], vi: '{n} lỗ liền không rơi nước', en: '{n} holes in a row with no splash' },
    { id: 'bk', stat: 'bank', n: [1, 3, 6], vi: 'Vào lỗ sau khi đập tường {n} lần', en: 'Bank into the hole {n} times' }
  ],
  unlocks: [{ lv: 2, vi: 'Bóng vàng', en: 'Golden ball' }, { lv: 4, vi: 'Đường ngắm dài hơn', en: 'Longer aim guide' }, { lv: 6, vi: 'Bóng hồng', en: 'Pink ball' }, { lv: 9, vi: 'Đuôi sao cho bóng', en: 'Star trail' }]
});
let cix = Math.min(+Hub.get('course', 0) || 0, 2), Ls = course(cix);
let li, ball, strokes, total, drag, state, tg = 0, scoreCard, sunk, dry = 0, bumps = 0, trail = [];
const done = () => Hub.get('done', [false, false, false]);
const ballC = () => (CAR.has(6) ? '#f6a6c5' : CAR.has(2) ? '#f2c14e' : '#fff');
const inR = (x, y, r) => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3];
function reset(fresh = true) {
  const sv = Hub.get('run', null);
  if (!fresh && sv && sv.c === cix && sv.li > 0 && sv.li < 18) { li = sv.li; total = sv.total; scoreCard = sv.card; } else { li = 0; total = 0; scoreCard = []; Hub.set('run', null); }
  state = 'ready'; dry = 0; CAR.begin(); load();
}
function load() { bumps = 0; trail = []; const l = Ls[li]; ball = { x: l.s[0], y: l.s[1], vx: 0, vy: 0, last: [...l.s] }; strokes = 0; drag = null; sunk = 0; P.clear(); }
const moving = () => Math.hypot(ball.vx, ball.vy) > 4;
function shoot(dx, dy) {
  const m = Math.min(160, Math.hypot(dx, dy)); if (m < 8) return;
  if (state === 'ready') { state = 'run'; Hub.started(); }
  const a = Math.atan2(dy, dx); ball.vx = Math.cos(a) * m * 5.2; ball.vy = Math.sin(a) * m * 5.2; ball.last = [ball.x, ball.y];
  strokes++; Hub.sound.tone(180 + m, 0.06, 'triangle', 0.15);
}
function spinSegs(t) { return (Ls[li].spin || []).map(([cx, cy, len, sp]) => { const a = t * sp; return [cx - Math.cos(a) * len / 2, cy - Math.sin(a) * len / 2, cx + Math.cos(a) * len / 2, cy + Math.sin(a) * len / 2]; }); }
function collideRect(r) {
  const nx = Math.max(r[0], Math.min(ball.x, r[0] + r[2])), ny = Math.max(r[1], Math.min(ball.y, r[1] + r[3]));
  const dx = ball.x - nx, dy = ball.y - ny, d = Math.hypot(dx, dy);
  if (d < R && d > 0) { const ux = dx / d, uy = dy / d; ball.x = nx + ux * R; ball.y = ny + uy * R; const dot = ball.vx * ux + ball.vy * uy; if (dot < 0) { ball.vx -= 1.8 * dot * ux; ball.vy -= 1.8 * dot * uy; bumps++; Hub.sound.tone(320, 0.03, 'square', 0.05); } }
  else if (d === 0) { ball.vy = -ball.vy; ball.y += ball.vy > 0 ? R : -R; }
}
function collideSeg([x1, y1, x2, y2]) {
  const vx = x2 - x1, vy = y2 - y1, t = Math.max(0, Math.min(1, ((ball.x - x1) * vx + (ball.y - y1) * vy) / (vx * vx + vy * vy)));
  const px = x1 + vx * t, py = y1 + vy * t, dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy);
  if (d < R + 4 && d > 0) { const ux = dx / d, uy = dy / d; ball.x = px + ux * (R + 4); ball.y = py + uy * (R + 4); const dot = ball.vx * ux + ball.vy * uy; if (dot < 60) { ball.vx -= (dot - 140) * ux; ball.vy -= (dot - 140) * uy; } }
}
function step(dt) {
  const l = Ls[li]; let fr = 1.15;
  if (l.wind && Math.hypot(ball.vx, ball.vy) > 4) { ball.vx += l.wind[0] * dt; ball.vy += l.wind[1] * dt; }
  if ((l.sand || []).some((r) => inR(ball.x, ball.y, r))) fr = 4.2;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  const k = Math.exp(-fr * dt); ball.vx *= k; ball.vy *= k;
  const sp = Math.hypot(ball.vx, ball.vy); if (sp < 14) { ball.vx = 0; ball.vy = 0; }
  if (ball.x < R) { ball.x = R; ball.vx = Math.abs(ball.vx) * 0.8; } if (ball.x > W - R) { ball.x = W - R; ball.vx = -Math.abs(ball.vx) * 0.8; }
  if (ball.y < R + 50) { ball.y = R + 50; ball.vy = Math.abs(ball.vy) * 0.8; } if (ball.y > H - R) { ball.y = H - R; ball.vy = -Math.abs(ball.vy) * 0.8; }
  for (const r of l.w) collideRect(r);
  for (const s of spinSegs(tg)) collideSeg(s);
  if ((l.water || []).some((r) => inR(ball.x, ball.y, r)) && sp < 400) { P.burst(ball.x, ball.y, '#4a8fe0', 12, 90); Hub.sound.tone(140, 0.2, 'sine', 0.15); strokes++; dry = 0; ball.x = ball.last[0]; ball.y = ball.last[1]; ball.vx = ball.vy = 0; Hub.toast(T('Rơi xuống nước! +1 gậy', 'Splash! +1 stroke')); }
  const dh = Math.hypot(ball.x - l.h[0], ball.y - l.h[1]);
  if (dh < HOLE && sp < 520) sink(); else if (dh < HOLE + 6 && sp < 520) { ball.vx += (l.h[0] - ball.x) * 6 * dt; ball.vy += (l.h[1] - ball.y) * 6 * dt; }
}
function sink() {
  const l = Ls[li]; sunk = 1; ball.vx = ball.vy = 0; ball.x = l.h[0]; ball.y = l.h[1];
  total += strokes; scoreCard.push(strokes); P.burst(l.h[0], l.h[1], '#f2c14e', 18, 140); Hub.sound.play('win');
  const d = strokes - l.par, name = strokes === 1 ? T('Hole-in-one!', 'Hole-in-one!') : d <= -2 ? 'Eagle!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : '+' + d;
  P.text(l.h[0], l.h[1] - 24, name, '#e8862a'); if (strokes === 1) Hub.unlock('ace'); if (d < 0) Hub.unlock('birdie');
  CAR.add('holes'); if (d <= 0) CAR.add('par'); if (d < 0) CAR.add('birdie'); if (strokes === 1) CAR.add('ace'); dry++; CAR.max('dry', dry); if (bumps > 0) CAR.add('bank');
  const bestH = Hub.get('hb' + cix, []); if (!bestH[li] || strokes < bestH[li]) { bestH[li] = strokes; Hub.set('hb' + cix, bestH); }
  if (li < Ls.length - 1) Hub.set('run', { c: cix, li: li + 1, total, card: scoreCard });
  setTimeout(() => {
    if (li === 8) Hub.unlock('half');
    if (li >= Ls.length - 1) { finish(); return; } li++; load();
  }, 1100);
}
function finish() {
  state = 'over'; Hub.set('run', null); const par = Ls.reduce((s, l) => s + l.par, 0), d = total - par;
  const dn = done(); const newly = !dn[cix]; dn[cix] = true; Hub.set('done', dn);
  Hub.unlock('all18'); if (d <= 0) Hub.unlock('underpar');
  const lines = [T('Tổng gậy: ', 'Strokes: ') + total + ' (par ' + par + ', ' + (d > 0 ? '+' : '') + d + ')'];
  if (newly && cix < 2) lines.push('🔓 ' + T('Mở sân mới: ', 'New course: ') + T(COURSES[cix + 1][1], COURSES[cix + 1][2]));
  Hub.gameOver({ score: total, mode: cix ? 'c' + cix : undefined, lower: true, won: true, title: T('Xong 18 lỗ!', '18 holes done!'), lines: lines.concat(CAR.end(Math.max(10, 120 - d * 6))), format: (v) => v + T(' gậy', ' strokes') });
}
function update(dt) {
  tg += dt; P.update(dt);
  if (!sunk) for (let i = 0; i < 4; i++) step(dt / 4);
  if (CAR.has(9) && moving()) { trail.push([ball.x, ball.y]); if (trail.length > 14) trail.shift(); } else if (trail.length) trail.shift();
  // quá nhiều gậy: tự nhặt bóng (par + 5) để ván không bị kẹt
  if (state === 'run' && !sunk && !moving() && strokes >= Ls[li].par + 5) { Hub.toast(T('Quá số gậy – sang lỗ tiếp', 'Stroke limit – next hole')); strokes = Ls[li].par + 5; dry = 0; const l = Ls[li]; ball.x = l.h[0]; ball.y = l.h[1]; sink(); }
}
function drawRects(ctx, list, c, b) { for (const r of list || []) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(r[0], r[1], r[2], r[3], 8); ctx.fill(); if (b) { ctx.strokeStyle = b; ctx.lineWidth = 2; ctx.stroke(); } } }
function render() {
  const ctx = C.ctx, l = Ls[li];
  ctx.fillStyle = '#7fcf8e'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#8bd89a'; for (let y = 50; y < H; y += 40) ctx.fillRect(0, y, W, 20);
  drawRects(ctx, l.sand, '#f3dc9a'); drawRects(ctx, l.water, '#6fb3ef', '#4a8fe0');
  for (const r of l.w) { ctx.fillStyle = '#9c6b45'; ctx.fillRect(r[0], r[1], r[2], r[3]); ctx.fillStyle = '#c08a5c'; ctx.fillRect(r[0], r[1], r[2], Math.min(5, r[3])); }
  ctx.lineCap = 'round'; ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 8; for (const [a, b, c, d] of spinSegs(tg)) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
  ctx.fillStyle = '#2e3d2f'; ctx.beginPath(); ctx.arc(l.h[0], l.h[1], HOLE, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(l.h[0], l.h[1]); ctx.lineTo(l.h[0], l.h[1] - 36); ctx.stroke();
  ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(l.h[0], l.h[1] - 36); ctx.lineTo(l.h[0] + 18, l.h[1] - 30); ctx.lineTo(l.h[0], l.h[1] - 24); ctx.fill();
  if (drag && !moving()) {
    const dx = drag.sx - drag.x, dy = drag.sy - drag.y, m = Math.min(160, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
    ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + Math.cos(a) * m * (CAR.has(4) ? 1.9 : 1.2), ball.y + Math.sin(a) * m * (CAR.has(4) ? 1.9 : 1.2)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'hsl(' + (120 - m * 0.75) + ',75%,55%)'; ctx.fillRect(ball.x - 20, ball.y + 14, 40 * m / 160, 5);
  }
  trail.forEach(([x, y], i) => { ctx.globalAlpha = i / trail.length * 0.6; ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y, R * i / trail.length, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
  if (!sunk) { ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.arc(ball.x + 2, ball.y + 3, R, 0, 7); ctx.fill(); ctx.fillStyle = ballC(); ctx.beginPath(); ctx.arc(ball.x, ball.y, R, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 1; ctx.stroke(); }
  P.draw(ctx);
  panel(ctx, 0, 0, W, 46, 0, 'rgba(255,255,255,.88)');
  text(ctx, T('Lỗ ', 'Hole ') + (li + 1) + '/18', 14, 30, 16, '#352d5c', 'left', 900);
  text(ctx, 'Par ' + l.par + ' · ' + T('Gậy ', 'Strokes ') + strokes, W / 2, 30, 15, '#655e85', 'center', 800);
  text(ctx, T('Tổng ', 'Total ') + (total + strokes), W - 14, 30, 15, '#352d5c', 'right', 800);
  if (l.wind) { const wm = Math.hypot(l.wind[0], l.wind[1]), wa = Math.atan2(l.wind[1], l.wind[0]); panel(ctx, W - 74, 54, 64, 30, 10, 'rgba(255,255,255,.85)'); ctx.save(); ctx.translate(W - 58, 69); ctx.rotate(wa); ctx.strokeStyle = '#4a8fe0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.lineTo(4, -5); ctx.moveTo(9, 0); ctx.lineTo(4, 5); ctx.stroke(); ctx.restore(); text(ctx, String(Math.round(wm / 10)), W - 28, 74, 13, '#4a8fe0', 'center', 900); }
  // phiếu điểm: một chấm mỗi lỗ
  for (let i = 0; i < 18; i++) { const sc = scoreCard[i], x = W / 2 - 18 * 7 + i * 14 + 7, y = H - 10, dd = sc == null ? null : sc - Ls[i].par; ctx.fillStyle = i === li && sc == null ? '#fff' : dd == null ? 'rgba(255,255,255,.35)' : dd < 0 ? '#f2c14e' : dd === 0 ? '#3fb47a' : '#e8536f'; ctx.beginPath(); ctx.arc(x, y, i === li ? 4.5 : 3.5, 0, 7); ctx.fill(); }
  if (state === 'ready') {
    prompt(ctx, W, H, li ? T('Tiếp tục từ lỗ ', 'Resume at hole ') + (li + 1) : T('Kéo ngược từ bóng rồi thả', 'Drag back from the ball, release'), li ? T('Nút Chơi lại để đánh từ lỗ 1', 'Restart to begin at hole 1') : T('Kéo càng xa đánh càng mạnh', 'Longer drag = stronger shot'));
    CAR.draw(ctx, W / 2, H / 2 + 62, 290);
  }
}
pointer(C.cv, W, H, {
  down(x, y) { if (Hub.paused || state === 'over' || moving() || sunk) return; drag = { sx: x, sy: y, x, y }; },
  move(x, y, d) { if (drag && d) { drag.x = x; drag.y = y; } },
  up() { if (!drag) return; const d = drag; drag = null; if (!moving() && !sunk) shoot(d.sx - d.x, d.sy - d.y); }
});
Hub.on('restart', () => reset(true));
const drawSeg = seg(COURSES.map((c, i) => [c[0], (i && !done()[i - 1] ? '🔒 ' : '') + c[1], (i && !done()[i - 1] ? '🔒 ' : '') + c[2]]), String(cix), (m) => { const k = +m; if (k > 0 && !done()[k - 1]) { Hub.toast(T('Hoàn thành ', 'Finish ') + T(COURSES[k - 1][1], COURSES[k - 1][2]) + T(' để mở', ' to unlock')); drawSeg(String(cix)); return; } cix = k; Hub.set('course', k); Ls = course(k); reset(false); });
reset(false); Hub.loop(update, render, 120).start();
window.__t = { CAR, get cix() { return cix; }, get ball() { return ball; }, get li() { return li; }, get strokes() { return strokes; }, get total() { return total; }, get state() { return state; }, shoot, L, jump(i) { li = i; load(); }, sinkNow() { sink(); } };
