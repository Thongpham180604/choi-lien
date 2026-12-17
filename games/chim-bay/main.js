// Bông Bay Lượn – chạm để vỗ cánh, bay qua khe giữa các cột tre. Càng xa càng nhanh.
import { Hub, T, canvas, pointer, keys, particles, text, prompt, bong, seg } from './kit.js';
const W = 360, H = 560, G = 1500, FLAP = -430, GAP0 = 170, PW = 62;
const C = canvas(W, H), P = particles();
let mode = Hub.get('mode', 'endless'), s, state, tg = 0, rnd;
function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
function reset() { rnd = mode === 'daily' ? rng(Hub.daily.seed) : Math.random; s = { y: H / 2, vy: 0, pipes: [], score: 0, dist: 0, next: 260, rot: 0, coins: [] }; state = 'ready'; P.clear(); }
function flap() {
  if (Hub.paused || state === 'over') return;
  if (state === 'ready') { state = 'run'; Hub.started(); }
  s.vy = FLAP; Hub.sound.tone(620, 0.06, 'triangle', 0.1); P.burst(110, s.y + 10, '#ffffff', 4, 60, 100);
}
function speed() { return 150 + Math.min(110, s.score * 2.2); }
function gap() { return Math.max(120, GAP0 - s.score * 1.2); }
function die() {
  if (state === 'over') return; state = 'over'; Hub.vibrate(60); P.burst(110, s.y, '#7b68c8', 20);
  if (s.score >= 10) Hub.unlock('s10'); if (s.score >= 50) Hub.unlock('s50'); if (s.score >= 100) Hub.unlock('s100');
  if (mode === 'daily' && !Hub.daily.done()) { Hub.daily.complete({ score: s.score }); Hub.unlock('daily'); }
  const medal = s.score >= 80 ? T('🥇 Huy chương vàng', '🥇 Gold medal') : s.score >= 40 ? T('🥈 Huy chương bạc', '🥈 Silver medal') : s.score >= 15 ? T('🥉 Huy chương đồng', '🥉 Bronze medal') : T('Thử lại nào!', 'Try again!');
  Hub.gameOver({ score: s.score, mode, title: T('Bông va vào cột tre!', 'Bông bumped a pole!'), lines: [medal], delay: 700 });
}
function update(dt) {
  tg += dt; P.update(dt);
  if (state === 'ready') { s.y = H / 2 + Math.sin(tg * 3) * 8; return; }
  if (state === 'over') { if (s.y < H - 60) { s.vy += G * dt; s.y += s.vy * dt; } return; }
  s.vy = Math.min(700, s.vy + G * dt); s.y += s.vy * dt; s.rot = Math.max(-0.5, Math.min(1.2, s.vy / 600));
  const v = speed(); s.dist += v * dt; s.next -= v * dt;
  if (s.next <= 0) { const g = gap(), y = 90 + rnd() * (H - 200 - g); s.pipes.push({ x: W + 10, y, g, done: false, mv: s.score > 25 && rnd() < 0.35 ? (rnd() < 0.5 ? 1 : -1) : 0 }); if (rnd() < 0.5) s.coins.push({ x: W + 10 + PW / 2, y: y + g / 2 }); s.next = 210 + rnd() * 50; }
  for (const p of s.pipes) {
    p.x -= v * dt; if (p.mv) { p.y += p.mv * 40 * dt; if (p.y < 70 || p.y + p.g > H - 110) p.mv *= -1; }
    if (!p.done && p.x + PW < 110) { p.done = true; s.score++; Hub.sound.tone(880, 0.05, 'square', 0.08); }
    if (110 + 14 > p.x && 110 - 14 < p.x + PW && (s.y - 14 < p.y || s.y + 14 > p.y + p.g)) die();
  }
  for (const c of s.coins) { c.x -= v * dt; if (!c.got && Math.hypot(c.x - 110, c.y - s.y) < 22) { c.got = true; s.score += 2; Hub.sound.play('eat'); P.text(c.x, c.y - 10, '+2', '#e8862a'); } }
  s.pipes = s.pipes.filter((p) => p.x > -PW - 10); s.coins = s.coins.filter((c) => c.x > -20 && !c.got);
  if (s.y > H - 74 || s.y < -30) die();
}
function render() {
  const ctx = C.ctx, night = Math.floor(s.score / 30) % 2;
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, night ? '#2b2640' : '#bfe6ff'); g.addColorStop(1, night ? '#6b5fa8' : '#fdf3e2'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.7)'; const off = (s.dist * 0.2) % 200;
  for (let i = -1; i < 3; i++) { const x = i * 200 - off + 40, y = 80 + (i & 1) * 60; ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.arc(x + 26, y - 8, 26, 0, 7); ctx.arc(x + 54, y, 20, 0, 7); ctx.fill(); }
  ctx.fillStyle = night ? '#4a4363' : '#a8d8b8'; const o2 = (s.dist * 0.45) % 140; ctx.beginPath(); ctx.moveTo(0, H - 74); for (let x = -o2; x < W + 140; x += 140) { ctx.quadraticCurveTo(x + 35, H - 150, x + 70, H - 110); ctx.quadraticCurveTo(x + 105, H - 70, x + 140, H - 100); } ctx.lineTo(W, H - 74); ctx.fill();
  for (const p of s.pipes) { for (const [y0, y1] of [[0, p.y], [p.y + p.g, H - 74]]) { ctx.fillStyle = '#6fbf73'; ctx.fillRect(p.x, y0, PW, y1 - y0); ctx.fillStyle = '#58a85c'; for (let y = y0 + 30; y < y1; y += 46) ctx.fillRect(p.x, y, PW, 5); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(p.x + 8, y0, 8, y1 - y0); } ctx.fillStyle = '#4f9a54'; ctx.fillRect(p.x - 5, p.y - 14, PW + 10, 14); ctx.fillRect(p.x - 5, p.y + p.g, PW + 10, 14); }
  for (const c of s.coins) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 8 * Math.abs(Math.cos(tg * 4)) + 2, 9, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#c8a878'; ctx.fillRect(0, H - 74, W, 74); ctx.fillStyle = '#8fd3a6'; ctx.fillRect(0, H - 74, W, 12); ctx.fillStyle = 'rgba(0,0,0,.08)'; const o3 = s.dist % 30; for (let x = -o3; x < W; x += 30) ctx.fillRect(x, H - 56, 14, 4);
  const wing = Math.sin(tg * (state === 'run' ? 30 : 10)) * 0.6;
  ctx.save(); ctx.translate(110, s.y); ctx.rotate(s.rot); ctx.fillStyle = '#fde3a0'; ctx.beginPath(); ctx.ellipse(-12, 2, 12, 6, -0.6 + wing, 0, 7); ctx.fill(); ctx.restore();
  bong(ctx, 110, s.y, 15, { rot: s.rot * 0.6 });
  P.draw(ctx);
  text(ctx, String(s.score), W / 2, 70, 44, '#ffffff', 'center', 900); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(53,45,92,.35)'; ctx.strokeText(String(s.score), W / 2, 70);
  if (state === 'ready') prompt(ctx, W, H, T('Chạm để bay', 'Tap to fly'), T('Kỷ lục: ', 'Best: ') + (Hub.best(mode) || 0));
}
pointer(C.cv, W, H, { down: flap });
keys((c) => { if (['Space', 'ArrowUp', 'KeyW', 'Enter'].includes(c)) flap(); });
seg([['endless', 'Vô tận', 'Endless'], ['daily', 'Hôm nay', 'Today']], mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 120).start();
window.__t = { get s() { return s; }, get state() { return state; }, flap };
