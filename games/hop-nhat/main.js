// Hợp Nhất Trái Cây – thả trái cây vào hộp, hai trái giống nhau chạm nhau thì hợp thành trái lớn hơn.
import { Hub, T, canvas, pointer, keys, particles, text, panel } from './kit.js';
const W = 360, H = 600, L = 18, R = 342, B = 584, TOP = 128, C = canvas(W, H), P = particles();
const F = [['Anh đào', 'Cherry', '#e8364f', 12], ['Dâu', 'Strawberry', '#f0506a', 16], ['Nho', 'Grape', '#8a5ad6', 21], ['Quýt', 'Tangerine', '#f6a03c', 26], ['Hồng', 'Persimmon', '#f07a3c', 32], ['Táo', 'Apple', '#e8434f', 38], ['Lê', 'Pear', '#d8d860', 45], ['Đào', 'Peach', '#f8a8b8', 52], ['Dứa', 'Pineapple', '#f2c14e', 60], ['Dưa lưới', 'Melon', '#a8d86a', 69], ['Dưa hấu', 'Watermelon', '#3fa85a', 79]];
let s, state, tg = 0, aimX = W / 2, cool = 0, overT = 0;
function reset() { s = { b: [], score: 0, next: rnd(), cur: rnd(), best: 0 }; state = 'ready'; P.clear(); overT = 0; }
function rnd() { return Math.floor(Math.random() * 5); }
function dropIt() {
  if (Hub.paused || state === 'over' || cool > 0) return;
  if (state === 'ready') { state = 'run'; Hub.started(); }
  const r = F[s.cur][3]; s.b.push({ x: Math.max(L + r, Math.min(R - r, aimX)), y: 96, vx: 0, vy: 0, k: s.cur, r, age: 0, pop: 0 });
  s.cur = s.next; s.next = rnd(); cool = 0.45; Hub.sound.tone(500, 0.05, 'triangle', 0.08);
}
function step(dt) {
  for (const o of s.b) { o.vy += 1100 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.age += dt; o.pop = Math.max(0, o.pop - dt); }
  for (let it = 0; it < 5; it++) {
    for (let i = 0; i < s.b.length; i++) {
      const a = s.b[i]; if (a.dead) continue;
      if (a.x - a.r < L) { a.x = L + a.r; a.vx *= -0.3; } if (a.x + a.r > R) { a.x = R - a.r; a.vx *= -0.3; } if (a.y + a.r > B) { a.y = B - a.r; a.vy *= -0.2; a.vx *= 0.98; }
      for (let j = i + 1; j < s.b.length; j++) {
        const b = s.b[j]; if (b.dead) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, m = a.r + b.r;
        if (d >= m) continue;
        if (a.k === b.k && a.k < F.length - 1) { merge(a, b); continue; }
        if (a.k === b.k && a.k === F.length - 1) { merge(a, b); continue; }
        const nx = dx / d, ny = dy / d, ov = (m - d), wa = b.r * b.r / (a.r * a.r + b.r * b.r), wb = 1 - wa;
        a.x -= nx * ov * wa; a.y -= ny * ov * wa; b.x += nx * ov * wb; b.y += ny * ov * wb;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const imp = rv * 0.6; a.vx += nx * imp * wa; a.vy += ny * imp * wa; b.vx -= nx * imp * wb; b.vy -= ny * imp * wb; }
      }
    }
  }
  s.b = s.b.filter((o) => !o.dead);
}
function merge(a, b) {
  a.dead = b.dead = true; const k = a.k + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  if (k >= F.length) { s.score += 500; P.burst(x, y, '#f2c14e', 40, 220); Hub.sound.play('record'); Hub.unlock('double'); return; }
  s.b.push({ x, y, vx: 0, vy: -60, k, r: F[k][3], age: 1, pop: 0.2 });
  s.score += (k + 1) * (k + 2) / 2 * 2; s.best = Math.max(s.best, k);
  P.burst(x, y, F[k][2], 10 + k * 2, 100 + k * 10); Hub.sound.play('merge', k);
  if (k >= 5) Hub.unlock('apple'); if (k >= 8) Hub.unlock('pine'); if (k === F.length - 1) { Hub.unlock('water'); Hub.toast('🍉 ' + T('Dưa hấu!', 'Watermelon!')); }
}
function update(dt) {
  tg += dt; P.update(dt); cool -= dt; if (state !== 'run') return;
  step(dt);
  const over = s.b.some((o) => o.age > 1 && o.y - o.r < TOP && Math.abs(o.vy) < 60);
  overT = over ? overT + dt : Math.max(0, overT - dt * 2);
  if (overT > 2.2) { state = 'over'; Hub.gameOver({ score: s.score, title: T('Hộp đầy rồi!', 'The box is full!'), lines: [T('Trái lớn nhất: ', 'Biggest fruit: ') + T(F[s.best][0], F[s.best][1])], delay: 500 }); }
}
function fruit(ctx, k, x, y, r, pop) {
  const [, , c] = F[k], rr = r * (1 + pop * 0.6);
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
  if (k === 10) { ctx.strokeStyle = '#2f7a42'; ctx.lineWidth = rr * 0.1; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(x + i * rr * 0.32, y, rr * 0.12, rr * 0.95, 0, 0, 7); ctx.stroke(); } }
  if (k === 8) { ctx.strokeStyle = 'rgba(140,90,20,.4)'; ctx.lineWidth = 1.5; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x - rr, y + i * rr * 0.3); ctx.lineTo(x + rr, y + i * rr * 0.3 + rr * 0.5); ctx.stroke(); } ctx.fillStyle = '#3fa85a'; ctx.beginPath(); ctx.moveTo(x - 8, y - rr + 4); ctx.lineTo(x, y - rr - 14); ctx.lineTo(x + 8, y - rr + 4); ctx.fill(); }
  if (k === 9) { ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x, y, rr * (0.3 + i * 0.12), i, i + 2); ctx.stroke(); } }
  if (k <= 1 || k === 5 || k === 3 || k === 4) { ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - rr * 0.85); ctx.quadraticCurveTo(x + 3, y - rr * 1.25, x + 6, y - rr * 1.35); ctx.stroke(); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(x + 6, y - rr * 1.1, rr * 0.28, rr * 0.13, -0.5, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(x - rr * 0.35, y - rr * 0.4, rr * 0.28, rr * 0.16, -0.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; const e = Math.max(1.5, rr * 0.09); ctx.beginPath(); ctx.arc(x - rr * 0.28, y + rr * 0.05, e, 0, 7); ctx.arc(x + rr * 0.28, y + rr * 0.05, e, 0, 7); ctx.fill();
  ctx.strokeStyle = '#352d5c'; ctx.lineWidth = Math.max(1, e * 0.6); ctx.beginPath(); ctx.arc(x, y + rr * 0.15, rr * 0.13, 0.2, Math.PI - 0.2); ctx.stroke();
}
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#fff6e8'; ctx.fillRect(0, 0, W, H);
  panel(ctx, L - 6, 108, R - L + 12, B - 108 + 8, 16, '#f6e2c4'); panel(ctx, L, 112, R - L, B - 112, 12, '#fffaf2');
  ctx.strokeStyle = overT > 0 ? 'rgba(232,83,111,' + (0.4 + Math.sin(tg * 15) * 0.3) + ')' : 'rgba(232,83,111,.25)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L, TOP); ctx.lineTo(R, TOP); ctx.stroke(); ctx.setLineDash([]);
  if (state !== 'over' && cool <= 0) { ctx.strokeStyle = 'rgba(123,104,200,.25)'; ctx.beginPath(); ctx.moveTo(aimX, 110); ctx.lineTo(aimX, B); ctx.stroke(); }
  for (const o of s.b) fruit(ctx, o.k, o.x, o.y, o.r, o.pop);
  const r = F[s.cur][3]; if (cool <= 0 && state !== 'over') fruit(ctx, s.cur, Math.max(L + r, Math.min(R - r, aimX)), 80, r, 0);
  P.draw(ctx);
  text(ctx, String(s.score), 20, 40, 26, '#352d5c', 'left', 900);
  text(ctx, T('Tiếp', 'Next'), W - 54, 26, 11, '#655e85', 'center', 700); fruit(ctx, s.next, W - 54, 50, Math.min(18, F[s.next][3]), 0);
  for (let i = 0; i < F.length; i++) fruit(ctx, i, 120 + i * 13, 26, 5, 0);
  text(ctx, T('Chạm để thả', 'Tap to drop'), 160, 50, 11, '#655e85', 'center', 700);
}
pointer(C.cv, W, H, { down(x) { aimX = x; }, move(x) { aimX = x; }, up(x) { aimX = x; dropIt(); } });
keys((c) => { if (c === 'Space' || c === 'ArrowDown') dropIt(); });
addEventListener('keydown', (e) => { if (e.code === 'ArrowLeft') aimX = Math.max(L, aimX - 16); if (e.code === 'ArrowRight') aimX = Math.min(R, aimX + 16); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 120).start();
window.__t = { get s() { return s; }, get state() { return state; }, drop: (x) => { aimX = x; cool = 0; dropIt(); } };
