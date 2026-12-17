// Phi Dao – chạm để phóng dao vào khúc gỗ đang quay. Cắm hết dao để qua màn, chạm dao cũ là thua. Mỗi 5 màn có trùm gỗ quay khó đoán.
import { Hub, T, canvas, pointer, keys, particles, text, prompt } from './kit.js';
const W = 360, H = 600, CX = 180, CY = 200, LR = 70, KL = 60, C = canvas(W, H), P = particles();
let st, state, tg = 0;
const BOSS = ['🍉', '🧀', '🍩', '🍊', '🌕', '🍕'];
function reset() { st = { stage: 1, apples: 0, score: 0 }; state = 'ready'; build(); }
function build() {
  const s = st.stage, boss = s % 5 === 0;
  st.need = boss ? 10 + Math.min(4, s / 10 | 0) : Math.min(11, 5 + Math.floor(s / 2));
  st.left = st.need; st.stuck = []; st.flying = null; st.angle = 0; st.t = 0; st.boss = boss; st.shake = 0; st.broken = null;
  const pre = Math.min(4, Math.floor((s - 1) / 3)); for (let i = 0; i < pre; i++) st.stuck.push({ a: (i / pre) * 6.283 + 0.4, old: 1 });
  st.fruit = []; const nf = Math.random() < 0.7 ? 1 + (Math.random() < 0.3 ? 1 : 0) : 0;
  for (let i = 0; i < nf; i++) st.fruit.push({ a: Math.random() * 6.283 });
  st.kind = boss ? (s / 5 - 1) % 6 : (s % 3);
}
// Kiểu quay: đều, đảo chiều, giật cục
function spin(t) {
  const s = st.stage, base = 1.6 + Math.min(1.6, s * 0.05);
  if (st.boss) { const k = st.kind % 3; if (k === 0) return base * 1.2 * Math.sin(t * 1.3) + 0.6; if (k === 1) return (Math.floor(t / 1.6) % 2 ? -1 : 1) * base * 1.3; return base * (1 + Math.sin(t * 3)) ; }
  if (st.kind === 1 && s > 3) return base * Math.cos(t * 0.9);
  if (st.kind === 2 && s > 6) return base * (Math.floor(t / 1.2) % 2 ? 0.4 : 1.5);
  return base;
}
function throwKnife() {
  if (Hub.paused || state === 'over' || st.flying || st.left <= 0 || st.broken) return;
  if (state === 'ready') { state = 'run'; Hub.started(); }
  st.flying = { y: H - 110 }; st.left--; Hub.sound.tone(700, 0.04, 'square', 0.08);
}
const norm = (a) => ((a % 6.283) + 6.283) % 6.283;
function hit() {
  // góc của điểm cắm (dưới khúc gỗ = π/2) trong hệ tọa độ khúc gỗ
  const a = norm(Math.PI / 2 - st.angle);
  for (const k of st.stuck) { let d = Math.abs(norm(k.a) - a); d = Math.min(d, 6.283 - d); if (d < 0.17) return fail(); }
  st.stuck.push({ a }); st.shake = 0.12; st.score++; P.burst(CX, CY + LR, '#c08a5c', 6, 80);
  Hub.sound.tone(240, 0.06, 'triangle', 0.18); Hub.vibrate && Hub.vibrate(10);
  st.fruit = st.fruit.filter((f) => { let d = Math.abs(norm(f.a) - a); d = Math.min(d, 6.283 - d); if (d < 0.22) { st.apples++; st.score += 2; P.burst(CX, CY + LR + 6, '#e8536f', 12, 120); P.text(CX + 30, CY + LR, '+🍎', '#e8536f'); if (st.apples >= 20) Hub.unlock('apple20'); return false; } return true; });
  if (st.left === 0) clear();
}
function clear() {
  st.broken = { t: 0 }; Hub.sound.play('win'); P.burst(CX, CY, '#c08a5c', 30, 220);
  if (st.boss) { Hub.unlock('boss'); st.score += 10; }
  if (st.stage >= 10) Hub.unlock('s10'); if (st.stage >= 25) Hub.unlock('s25');
  setTimeout(() => { st.stage++; build(); }, 900);
}
function fail() {
  state = 'over'; st.flying = null; st.bounce = { x: CX, y: CY + LR + KL / 2, vy: 300, r: 0 }; Hub.sound.play('lose'); Hub.vibrate && Hub.vibrate(60);
  Hub.gameOver({ score: st.score, title: T('Dao va nhau! Màn ', 'Knives clashed! Stage ') + st.stage, lines: [T('Táo: ', 'Apples: ') + st.apples], delay: 900 });
}
function update(dt) {
  tg += dt; P.update(dt); st.shake = Math.max(0, st.shake - dt);
  if (state !== 'over' && !st.broken) { st.t += dt; st.angle += spin(st.t) * dt; }
  if (st.broken) st.broken.t += dt;
  if (st.flying) { st.flying.y -= 2200 * dt; if (st.flying.y <= CY + LR) { st.flying = null; hit(); } }
  if (st.bounce) { st.bounce.y += st.bounce.vy * dt; st.bounce.vy += 900 * dt; st.bounce.r += 8 * dt; if (st.bounce.y > H + 80) st.bounce = null; }
}
function knife(ctx, x, y, rot, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a;
  ctx.fillStyle = '#e4e8f0'; ctx.beginPath(); ctx.moveTo(0, -KL / 2); ctx.lineTo(6, -KL / 2 + 12); ctx.lineTo(6, 4); ctx.lineTo(-6, 4); ctx.lineTo(-6, -KL / 2 + 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b8bfcc'; ctx.fillRect(-1, -KL / 2 + 8, 2, 30);
  ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.roundRect(-5, 4, 10, KL / 2 - 4, 4); ctx.fill(); ctx.fillStyle = '#f2c14e'; ctx.fillRect(-8, 3, 16, 4);
  ctx.restore();
}
function render() {
  const ctx = C.ctx, g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, st.boss ? '#3a2d5c' : '#2f3a5c'); g.addColorStop(1, st.boss ? '#7a4a7a' : '#4f6f8f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sy = st.shake > 0 ? -6 * st.shake / 0.12 : 0;
  ctx.save(); ctx.translate(CX, CY + sy);
  if (st.broken) { const t = st.broken.t; ctx.globalAlpha = Math.max(0, 1 - t * 1.2); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.7; ctx.save(); ctx.translate(Math.cos(a) * t * 220, Math.sin(a) * t * 220 + t * t * 300); ctx.rotate(t * 4 * (i % 2 ? 1 : -1)); ctx.fillStyle = '#b98a5a'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, LR, i * 1.57, i * 1.57 + 1.57); ctx.fill(); ctx.restore(); } ctx.restore(); }
  else {
    ctx.rotate(st.angle);
    for (const k of st.stuck) { const x = Math.cos(k.a) * (LR + KL / 2 - 12), y = Math.sin(k.a) * (LR + KL / 2 - 12); knife(ctx, x, y, k.a - Math.PI / 2 + Math.PI); }
    for (const f of st.fruit) { ctx.save(); ctx.rotate(f.a); ctx.font = '24px ' + '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.translate(LR + 12, 0); ctx.rotate(Math.PI / 2); ctx.fillText('🍎', 0, 0); ctx.restore(); }
    if (st.boss) { ctx.font = (LR * 1.9) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(BOSS[st.kind % BOSS.length], 0, 6); }
    else { ctx.fillStyle = '#b98a5a'; ctx.beginPath(); ctx.arc(0, 0, LR, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 3; for (let r = 18; r < LR; r += 16) { ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); } ctx.fillStyle = '#d9b27c'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  ctx.textBaseline = 'alphabetic';
  if (st.flying) knife(ctx, CX, st.flying.y, 0);
  else if (state !== 'over' && st.left > 0 && !st.broken) knife(ctx, CX, H - 110, 0);
  if (st.bounce) knife(ctx, st.bounce.x + st.bounce.r * 10, st.bounce.y, st.bounce.r, 0.9);
  for (let i = 0; i < st.need; i++) knife(ctx, 22, H - 30 - i * 22, 0, i < st.left ? 0.9 : 0.25);
  P.draw(ctx);
  text(ctx, (st.boss ? T('TRÙM · ', 'BOSS · ') : T('Màn ', 'Stage ')) + st.stage, W / 2, 46, 20, st.boss ? '#f6a6c5' : '#fff', 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 5; i++) { const s0 = Math.floor((st.stage - 1) / 5) * 5 + 1 + i; ctx.fillStyle = s0 < st.stage ? '#f2c14e' : s0 === st.stage ? '#fff' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(W / 2 - 40 + i * 20, 66, i === 4 ? 7 : 5, 0, 7); ctx.fill(); }
  text(ctx, String(st.score), W - 16, 46, 22, '#fff', 'right', 900); text(ctx, '🍎 ' + st.apples, W - 16, 72, 14, '#ffd5dd', 'right', 800);
  if (state === 'ready') prompt(ctx, W, H, T('Chạm để phóng dao', 'Tap to throw'), T('Đừng chạm dao đã cắm', "Don't hit other knives"));
}
pointer(C.cv, W, H, { down: throwKnife });
keys((c) => { if (c === 'Space' || c === 'Enter' || c === 'ArrowUp') throwKnife(); });
Hub.on('restart', () => { P.clear(); reset(); });
reset(); Hub.loop(update, render, 120).start();
window.__t = { get st() { return st; }, get state() { return state; }, throwKnife, safeAngle() { const a = norm(Math.PI / 2 - st.angle); return st.stuck.every((k) => { let d = Math.abs(norm(k.a) - a); d = Math.min(d, 6.283 - d); return d > 0.3; }); } };
