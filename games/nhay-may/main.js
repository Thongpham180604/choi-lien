// Bông Nhảy Mây – Bông tự bật nảy lên các đám mây; nghiêng trái phải để leo cao nhất có thể.
import { Hub, T, canvas, pointer, keys, particles, text, prompt, bong } from './kit.js';
const W = 360, H = 600, C = canvas(W, H), P = particles();
let s, state, tg = 0, dirTouch = 0;
const held = keys((c) => { if (state === 'ready' && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space'].includes(c)) begin(); });
function reset() { s = { x: W / 2, y: H - 120, vy: -700, cam: 0, max: 0, clouds: [], items: [], foes: [], spring: 0 }; let y = H - 60; s.clouds.push({ x: W / 2 - 35, y: H - 60, w: 70, t: 0 }); while (y > -H) { y -= 70; addCloud(y); } state = 'ready'; P.clear(); }
function addCloud(y) {
  const h = s.max / 10, gap = Math.min(150, 70 + h * 0.06), r = Math.random();
  const t = h > 150 && r < 0.18 ? 1 : h > 300 && r < 0.3 ? 2 : 0; // 1 trượt ngang, 2 mây mỏng (vỡ)
  const c = { x: Math.random() * (W - 70), y, w: 66, t, v: t === 1 ? (Math.random() < 0.5 ? -60 : 60) : 0 };
  s.clouds.push(c);
  if (Math.random() < 0.08 && t !== 2) s.items.push({ x: c.x + c.w / 2, y: y - 14, k: 'spring' });
  if (h > 200 && Math.random() < 0.05) s.foes.push({ x: Math.random() * (W - 40) + 20, y: y - 40, t: Math.random() * 6 });
  return gap;
}
function begin() { if (state === 'ready') { state = 'run'; Hub.started(); } }
function update(dt) {
  tg += dt; P.update(dt); if (state !== 'run') return;
  const dir = (held.has('ArrowLeft') || held.has('KeyA') ? -1 : 0) + (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) || dirTouch;
  s.x += dir * 300 * dt; if (s.x < -15) s.x = W + 15; if (s.x > W + 15) s.x = -15;
  s.vy += 1300 * dt; const oy = s.y; s.y += s.vy * dt;
  if (s.vy > 0) for (const c of s.clouds) {
    if (c.gone) continue;
    if (oy + 15 <= c.y && s.y + 15 >= c.y && s.x > c.x - 8 && s.x < c.x + c.w + 8) {
      if (c.t === 2) { c.gone = true; P.burst(c.x + c.w / 2, c.y, '#ffffff', 10, 80); Hub.sound.tone(200, 0.1, 'triangle', 0.08); continue; }
      s.y = c.y - 15; s.vy = -720; Hub.sound.tone(420, 0.06, 'sine', 0.1); P.burst(s.x, c.y, '#ffffff', 4, 50, 0); break;
    }
  }
  for (const it of s.items) if (!it.got && Math.abs(it.x - s.x) < 20 && Math.abs(it.y - s.y) < 22 && s.vy > 0) { it.got = true; s.vy = -1300; Hub.sound.play('bonus'); Hub.unlock('spring'); }
  for (const f of s.foes) { f.t += dt; f.x += Math.sin(f.t) * 40 * dt; if (!f.dead && Math.hypot(f.x - s.x, f.y - s.y) < 26) { if (s.vy > 0 && s.y < f.y) { f.dead = true; s.vy = -800; P.burst(f.x, f.y, '#5a5470', 14, 120); Hub.sound.play('boom'); Hub.unlock('stomp'); } else die(); } }
  for (const c of s.clouds) if (c.t === 1) { c.x += c.v * dt; if (c.x < 0 || c.x > W - c.w) c.v *= -1; }
  const lim = s.cam + H * 0.4; if (s.y < lim) s.cam = s.y - H * 0.4;
  s.max = Math.max(s.max, Math.round((H - 120 - s.y) / 1)); const h = Math.floor(s.max / 10);
  if (h >= 500) Hub.unlock('h500'); if (h >= 2000) Hub.unlock('h2000');
  let topY = Math.min(...s.clouds.map((c) => c.y)); while (topY > s.cam - 200) { topY -= addCloud(topY - 70) || 70; }
  s.clouds = s.clouds.filter((c) => c.y < s.cam + H + 40); s.items = s.items.filter((i) => i.y < s.cam + H + 40); s.foes = s.foes.filter((f) => f.y < s.cam + H + 40 && !f.dead);
  if (s.y > s.cam + H + 40) die();
}
function die() { if (state === 'over') return; state = 'over'; Hub.vibrate(60); const sc = Math.floor(s.max / 10); Hub.gameOver({ score: sc, title: T('Bông rơi khỏi mây!', 'Bông fell off the clouds!'), lines: [sc + T(' m độ cao', ' m high')], delay: 400 }); }
function render() {
  const ctx = C.ctx, k = Math.min(1, s.max / 30000), g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, k > 0.6 ? '#2b2640' : k > 0.3 ? '#ffb38a' : '#bfe6ff'); g.addColorStop(1, k > 0.6 ? '#6b5fa8' : '#fdf3e2'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (k > 0.6) { ctx.fillStyle = '#fff'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, ((i * 131 - s.cam * 0.05) % H + H) % H, 2, 2); }
  ctx.save(); ctx.translate(0, -s.cam);
  for (const c of s.clouds) { if (c.gone) continue; ctx.fillStyle = c.t === 2 ? 'rgba(255,255,255,.55)' : c.t === 1 ? '#e6f0ff' : '#ffffff'; ctx.beginPath(); ctx.arc(c.x + 14, c.y + 4, 12, 0, 7); ctx.arc(c.x + 33, c.y - 2, 16, 0, 7); ctx.arc(c.x + 52, c.y + 4, 12, 0, 7); ctx.rect(c.x + 10, c.y + 4, c.w - 20, 12); ctx.fill(); if (c.t === 2) { ctx.strokeStyle = 'rgba(53,45,92,.2)'; ctx.beginPath(); ctx.moveTo(c.x + 30, c.y - 8); ctx.lineTo(c.x + 36, c.y + 4); ctx.lineTo(c.x + 30, c.y + 14); ctx.stroke(); } }
  for (const it of s.items) if (!it.got) { ctx.fillStyle = '#e8536f'; ctx.fillRect(it.x - 8, it.y, 16, 5); ctx.strokeStyle = '#9aa0b5'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(it.x - 6, it.y + 5 + i * 3); ctx.lineTo(it.x + 6, it.y + 7 + i * 3); } ctx.stroke(); }
  for (const f of s.foes) { ctx.fillStyle = '#5a5470'; ctx.beginPath(); ctx.arc(f.x - 8, f.y, 11, 0, 7); ctx.arc(f.x + 6, f.y - 4, 13, 0, 7); ctx.arc(f.x + 16, f.y + 2, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#fde3a0'; ctx.beginPath(); ctx.moveTo(f.x, f.y + 8); ctx.lineTo(f.x - 5, f.y + 20); ctx.lineTo(f.x + 3, f.y + 16); ctx.lineTo(f.x - 1, f.y + 26); ctx.lineTo(f.x + 8, f.y + 12); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(f.x - 6, f.y - 4, 4, 4); ctx.fillRect(f.x + 4, f.y - 4, 4, 4); }
  bong(ctx, s.x, s.y, 15, { sq: s.vy < -500 ? -0.12 : s.vy > 300 ? 0.08 : 0 });
  ctx.restore(); P.draw(ctx);
  text(ctx, Math.floor(s.max / 10) + ' m', 14, 30, 20, k > 0.6 ? '#fff' : '#352d5c', 'left', 900);
  if (state === 'ready') prompt(ctx, W, H, T('Nghiêng trái / phải', 'Steer left / right'), Hub.isTouch ? T('Giữ nửa trái hoặc phải màn hình', 'Hold the left or right half') : T('Phím ← → hoặc A D', 'Arrow keys or A D'));
}
pointer(C.cv, W, H, { down(x) { begin(); dirTouch = x < W / 2 ? -1 : 1; }, move(x, y, d) { if (d) dirTouch = x < W / 2 ? -1 : 1; }, up() { dirTouch = 0; } });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 120).start();
window.__t = { get s() { return s; }, get state() { return state; }, begin };
