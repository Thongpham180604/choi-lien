// Golf Mini – kéo ngược để chọn lực và hướng, thả để đánh. 18 lỗ có tường, cát, nước, cầu trượt và chướng ngại quay.
import { Hub, T, canvas, pointer, particles, text, panel, prompt } from './kit.js';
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
let li, ball, strokes, total, drag, state, tg = 0, scoreCard, sunk;
const inR = (x, y, r) => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3];
function reset() { li = 0; total = 0; scoreCard = []; state = 'ready'; load(); }
function load() { const l = L[li]; ball = { x: l.s[0], y: l.s[1], vx: 0, vy: 0, last: [...l.s] }; strokes = 0; drag = null; sunk = 0; P.clear(); }
const moving = () => Math.hypot(ball.vx, ball.vy) > 4;
function shoot(dx, dy) {
  const m = Math.min(160, Math.hypot(dx, dy)); if (m < 8) return;
  if (state === 'ready') { state = 'run'; Hub.started(); }
  const a = Math.atan2(dy, dx); ball.vx = Math.cos(a) * m * 5.2; ball.vy = Math.sin(a) * m * 5.2; ball.last = [ball.x, ball.y];
  strokes++; Hub.sound.tone(180 + m, 0.06, 'triangle', 0.15);
}
function spinSegs(t) { return (L[li].spin || []).map(([cx, cy, len, sp]) => { const a = t * sp; return [cx - Math.cos(a) * len / 2, cy - Math.sin(a) * len / 2, cx + Math.cos(a) * len / 2, cy + Math.sin(a) * len / 2]; }); }
function collideRect(r) {
  const nx = Math.max(r[0], Math.min(ball.x, r[0] + r[2])), ny = Math.max(r[1], Math.min(ball.y, r[1] + r[3]));
  const dx = ball.x - nx, dy = ball.y - ny, d = Math.hypot(dx, dy);
  if (d < R && d > 0) { const ux = dx / d, uy = dy / d; ball.x = nx + ux * R; ball.y = ny + uy * R; const dot = ball.vx * ux + ball.vy * uy; if (dot < 0) { ball.vx -= 1.8 * dot * ux; ball.vy -= 1.8 * dot * uy; Hub.sound.tone(320, 0.03, 'square', 0.05); } }
  else if (d === 0) { ball.vy = -ball.vy; ball.y += ball.vy > 0 ? R : -R; }
}
function collideSeg([x1, y1, x2, y2]) {
  const vx = x2 - x1, vy = y2 - y1, t = Math.max(0, Math.min(1, ((ball.x - x1) * vx + (ball.y - y1) * vy) / (vx * vx + vy * vy)));
  const px = x1 + vx * t, py = y1 + vy * t, dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy);
  if (d < R + 4 && d > 0) { const ux = dx / d, uy = dy / d; ball.x = px + ux * (R + 4); ball.y = py + uy * (R + 4); const dot = ball.vx * ux + ball.vy * uy; if (dot < 60) { ball.vx -= (dot - 140) * ux; ball.vy -= (dot - 140) * uy; } }
}
function step(dt) {
  const l = L[li]; let fr = 1.15;
  if ((l.sand || []).some((r) => inR(ball.x, ball.y, r))) fr = 4.2;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  const k = Math.exp(-fr * dt); ball.vx *= k; ball.vy *= k;
  const sp = Math.hypot(ball.vx, ball.vy); if (sp < 14) { ball.vx = 0; ball.vy = 0; }
  if (ball.x < R) { ball.x = R; ball.vx = Math.abs(ball.vx) * 0.8; } if (ball.x > W - R) { ball.x = W - R; ball.vx = -Math.abs(ball.vx) * 0.8; }
  if (ball.y < R + 50) { ball.y = R + 50; ball.vy = Math.abs(ball.vy) * 0.8; } if (ball.y > H - R) { ball.y = H - R; ball.vy = -Math.abs(ball.vy) * 0.8; }
  for (const r of l.w) collideRect(r);
  for (const s of spinSegs(tg)) collideSeg(s);
  if ((l.water || []).some((r) => inR(ball.x, ball.y, r)) && sp < 400) { P.burst(ball.x, ball.y, '#4a8fe0', 12, 90); Hub.sound.tone(140, 0.2, 'sine', 0.15); strokes++; ball.x = ball.last[0]; ball.y = ball.last[1]; ball.vx = ball.vy = 0; Hub.toast(T('Rơi xuống nước! +1 gậy', 'Splash! +1 stroke')); }
  const dh = Math.hypot(ball.x - l.h[0], ball.y - l.h[1]);
  if (dh < HOLE && sp < 520) sink(); else if (dh < HOLE + 6 && sp < 520) { ball.vx += (l.h[0] - ball.x) * 6 * dt; ball.vy += (l.h[1] - ball.y) * 6 * dt; }
}
function sink() {
  const l = L[li]; sunk = 1; ball.vx = ball.vy = 0; ball.x = l.h[0]; ball.y = l.h[1];
  total += strokes; scoreCard.push(strokes); P.burst(l.h[0], l.h[1], '#f2c14e', 18, 140); Hub.sound.play('win');
  const d = strokes - l.par, name = strokes === 1 ? T('Hole-in-one!', 'Hole-in-one!') : d <= -2 ? 'Eagle!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : '+' + d;
  P.text(l.h[0], l.h[1] - 24, name, '#e8862a'); if (strokes === 1) Hub.unlock('ace'); if (d < 0) Hub.unlock('birdie');
  setTimeout(() => {
    if (li === 8) Hub.unlock('half');
    if (li >= L.length - 1) { finish(); return; } li++; load();
  }, 1100);
}
function finish() {
  state = 'over'; const par = L.reduce((s, l) => s + l.par, 0), d = total - par;
  Hub.unlock('all18'); if (d <= 0) Hub.unlock('underpar');
  Hub.gameOver({ score: total, lower: true, won: true, title: T('Xong 18 lỗ!', '18 holes done!'), lines: [T('Tổng gậy: ', 'Strokes: ') + total + ' (par ' + par + ', ' + (d > 0 ? '+' : '') + d + ')'], format: (v) => v + T(' gậy', ' strokes') });
}
function update(dt) {
  tg += dt; P.update(dt);
  if (!sunk) for (let i = 0; i < 4; i++) step(dt / 4);
}
function drawRects(ctx, list, c, b) { for (const r of list || []) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(r[0], r[1], r[2], r[3], 8); ctx.fill(); if (b) { ctx.strokeStyle = b; ctx.lineWidth = 2; ctx.stroke(); } } }
function render() {
  const ctx = C.ctx, l = L[li];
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
    ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + Math.cos(a) * m * 1.2, ball.y + Math.sin(a) * m * 1.2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'hsl(' + (120 - m * 0.75) + ',75%,55%)'; ctx.fillRect(ball.x - 20, ball.y + 14, 40 * m / 160, 5);
  }
  if (!sunk) { ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.arc(ball.x + 2, ball.y + 3, R, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ball.x, ball.y, R, 0, 7); ctx.fill(); }
  P.draw(ctx);
  panel(ctx, 0, 0, W, 46, 0, 'rgba(255,255,255,.88)');
  text(ctx, T('Lỗ ', 'Hole ') + (li + 1) + '/18', 14, 30, 16, '#352d5c', 'left', 900);
  text(ctx, 'Par ' + l.par + ' · ' + T('Gậy ', 'Strokes ') + strokes, W / 2, 30, 15, '#655e85', 'center', 800);
  text(ctx, T('Tổng ', 'Total ') + (total + strokes), W - 14, 30, 15, '#352d5c', 'right', 800);
  if (state === 'ready') prompt(ctx, W, H, T('Kéo ngược từ bóng rồi thả', 'Drag back from the ball, release'), T('Kéo càng xa đánh càng mạnh', 'Longer drag = stronger shot'));
}
pointer(C.cv, W, H, {
  down(x, y) { if (Hub.paused || state === 'over' || moving() || sunk) return; drag = { sx: x, sy: y, x, y }; },
  move(x, y, d) { if (drag && d) { drag.x = x; drag.y = y; } },
  up() { if (!drag) return; const d = drag; drag = null; if (!moving() && !sunk) shoot(d.sx - d.x, d.sy - d.y); }
});
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 120).start();
window.__t = { get ball() { return ball; }, get li() { return li; }, get strokes() { return strokes; }, get total() { return total; }, get state() { return state; }, shoot, L, jump(i) { li = i; load(); }, sinkNow() { sink(); } };
