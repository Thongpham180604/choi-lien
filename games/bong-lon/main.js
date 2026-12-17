// Bóng Lớn Dần – điều khiển quả bóng ăn hạt và bóng nhỏ hơn để lớn lên, né bóng lớn hơn. Bot có tính cách: kẻ săn, kẻ nhút nhát, kẻ lang thang.
import { Hub, T, canvas, pointer, keys, particles, text, prompt, seg, PAL } from './kit.js';
const W = 360, H = 600, WORLD = 1800, C = canvas(W, H), P = particles();
const MODES = [['classic', 'Sinh tồn', 'Survival'], ['rush', '3 phút', '3 minutes']];
const NAMES = ['Mây', 'Nắng', 'Gió', 'Sương', 'Bão', 'Mít', 'Na', 'Ổi', 'Kem', 'Bơ', 'Lạc', 'Mochi', 'Pudding', 'Tofu', 'Sushi', 'Kiwi', 'Mango', 'Bánh', 'Cốm', 'Chè'];
let mode = Hub.get('mode', 'classic'), me, bots, dots, state, target, held, cam, timeLeft, eaten, tg = 0, best;
const rOf = (m) => Math.sqrt(m) * 4;
const spd = (m) => 230 / Math.pow(m, 0.22);
function blob(x, y, m, c, name, kind) { return { x, y, m, c, name, kind, vx: 0, vy: 0, tx: x, ty: y, think: 0 }; }
function reset() {
  me = blob(WORLD / 2, WORLD / 2, 10, '#7b68c8', T('Bạn', 'You'), 'me'); bots = []; dots = []; eaten = 0; state = 'ready'; timeLeft = 180; best = 10; P.clear();
  for (let i = 0; i < 18; i++) addBot(); for (let i = 0; i < 260; i++) addDot(); target = null; cam = { x: me.x, y: me.y, z: 1 };
}
function addDot() { dots.push({ x: Math.random() * WORLD, y: Math.random() * WORLD, c: PAL[Math.floor(Math.random() * 8)] }); }
function addBot() { let x, y; do { x = Math.random() * WORLD; y = Math.random() * WORLD; } while (me && Math.hypot(x - me.x, y - me.y) < 400);
  const m = 6 + Math.random() * Math.random() * 60 + (me ? me.m * 0.3 * Math.random() : 0), kind = ['hunt', 'shy', 'wander'][Math.floor(Math.random() * 3)];
  bots.push(blob(x, y, m, PAL[Math.floor(Math.random() * PAL.length)], NAMES[Math.floor(Math.random() * NAMES.length)], kind)); }
function start() { if (state === 'ready') { state = 'run'; Hub.started(); } }
function steer(b, tx, ty, dt) { const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1, s = spd(b.m) * Math.min(1, d / 40); b.vx += (dx / d * s - b.vx) * Math.min(1, dt * 6); b.vy += (dy / d * s - b.vy) * Math.min(1, dt * 6); }
function think(b) {
  let threat = null, prey = null, td = 1e9, pd = 1e9; const all = [me, ...bots];
  for (const o of all) { if (o === b || o.dead) continue; const d = Math.hypot(o.x - b.x, o.y - b.y); if (d > 420) continue;
    if (o.m > b.m * 1.15 && d < td) { td = d; threat = o; } else if (o.m * 1.15 < b.m && d < pd) { pd = d; prey = o; } }
  if (threat && (b.kind !== 'hunt' || td < 160)) { b.tx = b.x - (threat.x - b.x) * 2; b.ty = b.y - (threat.y - b.y) * 2; return; }
  if (prey && b.kind !== 'shy') { b.tx = prey.x; b.ty = prey.y; return; }
  let nd = null, nv = 1e9; for (let i = 0; i < dots.length; i += 3) { const d = Math.abs(dots[i].x - b.x) + Math.abs(dots[i].y - b.y); if (d < nv) { nv = d; nd = dots[i]; } }
  if (nd && b.kind !== 'wander') { b.tx = nd.x; b.ty = nd.y; } else if (Math.random() < 0.3) { b.tx = Math.random() * WORLD; b.ty = Math.random() * WORLD; }
}
function eat(a, b) { a.m += b.m * 0.85; b.dead = true; P.burst(b.x, b.y, b.c, 10, 120, 0); }
function update(dt) {
  tg += dt; P.update(dt);
  if (state !== 'run') { cam.x = me.x; cam.y = me.y; return; }
  if (mode === 'rush') { timeLeft -= dt; if (timeLeft <= 0) { timeLeft = 0; return over(true); } }
  // người chơi
  let kx = 0, ky = 0; if (held.has('ArrowLeft') || held.has('KeyA')) kx--; if (held.has('ArrowRight') || held.has('KeyD')) kx++; if (held.has('ArrowUp') || held.has('KeyW')) ky--; if (held.has('ArrowDown') || held.has('KeyS')) ky++;
  if (kx || ky) steer(me, me.x + kx * 200, me.y + ky * 200, dt); else if (target) steer(me, cam.x + (target.x - W / 2) / cam.z, cam.y + (target.y - H / 2) / cam.z, dt); else { me.vx *= 0.9; me.vy *= 0.9; }
  for (const b of bots) { b.think -= dt; if (b.think <= 0) { b.think = 0.3 + Math.random() * 0.4; think(b); } steer(b, b.tx, b.ty, dt); }
  for (const b of [me, ...bots]) { b.x = Math.max(0, Math.min(WORLD, b.x + b.vx * dt)); b.y = Math.max(0, Math.min(WORLD, b.y + b.vy * dt)); if (b.m > 30) b.m -= b.m * 0.004 * dt; }
  // hạt
  for (const b of [me, ...bots]) { const r = rOf(b.m); for (let i = dots.length - 1; i >= 0; i--) { const d = dots[i]; if (Math.abs(d.x - b.x) < r && Math.abs(d.y - b.y) < r && Math.hypot(d.x - b.x, d.y - b.y) < r) { dots.splice(i, 1); b.m += 1; if (b === me) Hub.sound.tone(700 + Math.random() * 300, 0.02, 'sine', 0.03); } } }
  while (dots.length < 260) addDot();
  // ăn nhau
  const all = [me, ...bots];
  for (let i = 0; i < all.length; i++) for (let j = 0; j < all.length; j++) { const a = all[i], b = all[j]; if (a === b || a.dead || b.dead) continue;
    if (a.m > b.m * 1.15 && Math.hypot(a.x - b.x, a.y - b.y) < rOf(a.m) - rOf(b.m) * 0.4) { eat(a, b);
      if (a === me) { eaten++; Hub.sound.tone(300, 0.12, 'triangle', 0.15); P.text(me.x, me.y, '+' + Math.round(b.m), '#fff'); if (eaten >= 10) Hub.unlock('eat10'); }
      if (b === me) return over(false); } }
  bots = bots.filter((b) => !b.dead); while (bots.length < 18) addBot();
  best = Math.max(best, me.m); if (me.m >= 200) Hub.unlock('m200'); if (me.m >= 600) Hub.unlock('m600');
  const rank = [me, ...bots].sort((a, b) => b.m - a.m).indexOf(me); if (rank === 0 && me.m > 80) Hub.unlock('top');
  const z = Math.max(0.35, Math.min(1, 1.6 / Math.pow(rOf(me.m) / 12, 0.55))); cam.z += (z - cam.z) * Math.min(1, dt * 2); cam.x += (me.x - cam.x) * Math.min(1, dt * 8); cam.y += (me.y - cam.y) * Math.min(1, dt * 8);
}
function over(timeUp) { if (state === 'over') return; state = 'over'; Hub.sound.play(timeUp ? 'win' : 'lose'); Hub.gameOver({ score: Math.round(best), mode, title: timeUp ? T('Hết giờ!', "Time's up!") : T('Bạn bị ăn mất rồi!', 'Eaten by a bigger blob!'), lines: [T('Khối lượng lớn nhất: ', 'Peak mass: ') + Math.round(best) + ' · ' + T('đã ăn ', 'ate ') + eaten], delay: 900 }); }
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
  const vw = W / 2 / cam.z, vh = H / 2 / cam.z, x0 = cam.x - vw, x1 = cam.x + vw, y0 = cam.y - vh, y1 = cam.y + vh;
  ctx.strokeStyle = '#ece4f5'; ctx.lineWidth = 1 / cam.z; ctx.beginPath(); for (let x = Math.floor(x0 / 40) * 40; x < x1; x += 40) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); } for (let y = Math.floor(y0 / 40) * 40; y < y1; y += 40) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); } ctx.stroke();
  ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 6; ctx.strokeRect(0, 0, WORLD, WORLD);
  for (const d of dots) { if (d.x < x0 - 5 || d.x > x1 + 5 || d.y < y0 - 5 || d.y > y1 + 5) continue; ctx.fillStyle = d.c; ctx.beginPath(); ctx.arc(d.x, d.y, 4, 0, 7); ctx.fill(); }
  const all = [...bots, me].sort((a, b) => a.m - b.m);
  for (const b of all) { const r = rOf(b.m); if (b.x + r < x0 || b.x - r > x1 || b.y + r < y0 || b.y - r > y1) continue;
    ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = Math.max(2, r * 0.08); ctx.stroke();
    if (b === me) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x - r * 0.3, b.y - r * 0.15, r * 0.18, 0, 7); ctx.arc(b.x + r * 0.3, b.y - r * 0.15, r * 0.18, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; const lx = b.vx / 300 * r * 0.08, ly = b.vy / 300 * r * 0.08; ctx.beginPath(); ctx.arc(b.x - r * 0.3 + lx, b.y - r * 0.15 + ly, r * 0.09, 0, 7); ctx.arc(b.x + r * 0.3 + lx, b.y - r * 0.15 + ly, r * 0.09, 0, 7); ctx.fill(); }
    if (r > 14) { ctx.font = '800 ' + Math.max(10, r * 0.35) + 'px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(53,45,92,.5)'; ctx.lineWidth = 3; const ty = b.y + (b === me ? r * 0.5 : r * 0.12); ctx.strokeText(b.name, b.x, ty); ctx.fillText(b.name, b.x, ty); } }
  P.draw(ctx);
  ctx.restore();
  // bảng xếp hạng
  const top = [me, ...bots].sort((a, b) => b.m - a.m).slice(0, 5); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.roundRect(W - 130, 10, 120, 18 + top.length * 17, 10); ctx.fill();
  top.forEach((b, i) => text(ctx, (i + 1) + '. ' + b.name + ' ' + Math.round(b.m), W - 122, 30 + i * 17, 12, b === me ? '#6c58bf' : '#352d5c', 'left', b === me ? 900 : 700));
  text(ctx, Math.round(me.m), 16, 36, 24, '#352d5c', 'left', 900); if (mode === 'rush') text(ctx, Math.floor(timeLeft / 60) + ':' + String(Math.floor(timeLeft % 60)).padStart(2, '0'), 16, 60, 16, '#655e85', 'left', 800);
  // bản đồ nhỏ
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(10, H - 80, 70, 70); ctx.fillStyle = '#7b68c8'; ctx.beginPath(); ctx.arc(10 + me.x / WORLD * 70, H - 80 + me.y / WORLD * 70, 3, 0, 7); ctx.fill();
  if (state === 'ready') prompt(ctx, W, H, T('Chạm/di chuột để dẫn đường', 'Touch or move the mouse to steer'), T('Ăn bóng nhỏ, né bóng to', 'Eat smaller, avoid bigger'));
}
pointer(C.cv, W, H, { down(x, y) { if (Hub.paused || state === 'over') return; start(); target = { x, y }; }, move(x, y, d) { if (d || !Hub.isTouch) target = { x, y }; }, up() { if (Hub.isTouch) target = null; } });
held = keys((c) => { if (/Arrow|Key[WASD]/.test(c)) start(); });
seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 60).start();
window.__t = { get me() { return me; }, get bots() { return bots; }, get state() { return state; }, start };
