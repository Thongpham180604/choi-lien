// Mưa Thiên Thạch – lái phi thuyền xoay 360°, bắn vỡ thiên thạch. Có chế độ 2 người hợp tác.
// Phím: P1 W/A/D + Space (một mình dùng được cả mũi tên); P2 mũi tên + Enter. Cảm ứng: kéo để lái, tự bắn (2 người: mỗi người một nửa màn).
import { Hub, T, canvas, keys, particles, text, prompt, seg } from './kit.js';
const W = 360, H = 600, C = canvas(W, H), P = particles();
const MODES = [['solo', 'Một mình', 'Solo'], ['coop', '2 người hợp tác', '2-player co-op']];
let mode = Hub.get('mode', 'solo'), ships, rocks, bullets, ufo, state, held, wave, score, lives, tg = 0, pops, stars;
const wrap = (o) => { if (o.x < -20) o.x += W + 40; if (o.x > W + 20) o.x -= W + 40; if (o.y < -20) o.y += H + 40; if (o.y > H + 20) o.y -= H + 40; };
function rock(x, y, size) { const a = Math.random() * 6.283, sp = (40 + Math.random() * 40) * (4 - size) * 0.6 + wave * 3; const pts = []; for (let i = 0; i < 9; i++) pts.push(0.75 + Math.random() * 0.35); return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: size * 13, size, rot: 0, vr: (Math.random() - 0.5) * 2, pts }; }
function ship(id) { return { id, x: W / 2 + (mode === 'coop' ? (id ? 50 : -50) : 0), y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0, cd: 0, inv: 2, alive: true, thrust: false }; }
function reset() { wave = 0; score = 0; lives = mode === 'coop' ? 5 : 3; pops = 0; ships = [ship(0)]; if (mode === 'coop') ships.push(ship(1)); rocks = []; bullets = []; ufo = null; state = 'ready'; P.clear(); nextWave(); stars = Array.from({ length: 50 }, () => [Math.random() * W, Math.random() * H, Math.random()]); }
function nextWave() { wave++; for (let i = 0; i < 2 + wave; i++) { let x, y; do { x = Math.random() * W; y = Math.random() * H; } while (Math.hypot(x - W / 2, y - H / 2) < 140); rocks.push(rock(x, y, 3)); } if (wave > 1) { Hub.toast(T('Đợt ', 'Wave ') + wave); if (wave >= 5) Hub.unlock('w5'); if (wave >= 10) Hub.unlock('w10'); } }
function start() { if (state === 'ready') { state = 'run'; Hub.started(); } }
function fire(s) { if (s.cd > 0 || !s.alive) return; s.cd = 0.22; bullets.push({ x: s.x + Math.cos(s.a) * 14, y: s.y + Math.sin(s.a) * 14, vx: Math.cos(s.a) * 460 + s.vx, vy: Math.sin(s.a) * 460 + s.vy, t: 0.9, o: s.id }); Hub.sound.tone(880, 0.03, 'square', 0.04); }
function split(r, i) {
  rocks.splice(i, 1); score += [0, 100, 50, 20][r.size]; pops++; if (pops >= 100) Hub.unlock('pop100');
  P.burst(r.x, r.y, '#c9b8ff', 6 + r.size * 3, 90 + r.size * 20, 0); Hub.sound.tone(120 + r.size * 30, 0.1, 'triangle', 0.12);
  if (r.size > 1) for (let k = 0; k < 2; k++) rocks.push(rock(r.x, r.y, r.size - 1));
}
function die(s) {
  s.alive = false; lives--; P.burst(s.x, s.y, '#f29c3c', 26, 180, 0); Hub.sound.play('lose'); Hub.vibrate && Hub.vibrate(70);
  if (lives <= 0 && ships.every((q) => !q.alive)) return over();
  if (lives > 0) setTimeout(() => { if (state !== 'run') return; Object.assign(s, ship(s.id), { inv: 2.5 }); }, 1200);
  else if (ships.every((q) => !q.alive)) over();
}
function over() { if (state === 'over') return; state = 'over'; if (mode === 'coop') Hub.unlock('coop'); Hub.gameOver({ score, mode, title: T('Hết phi thuyền! Đợt ', 'Out of ships! Wave ') + wave, lines: [T('Phá ', 'Smashed ') + pops + T(' thiên thạch', ' rocks')], delay: 1100 }); }
const touchCtl = new Map();
function control(s, dt) {
  const coop = mode === 'coop';
  const K = s.id === 0 ? { l: coop ? ['KeyA'] : ['KeyA', 'ArrowLeft'], r: coop ? ['KeyD'] : ['KeyD', 'ArrowRight'], u: coop ? ['KeyW'] : ['KeyW', 'ArrowUp'], f: coop ? ['Space'] : ['Space', 'Enter'] } : { l: ['ArrowLeft'], r: ['ArrowRight'], u: ['ArrowUp'], f: ['Enter', 'ShiftRight'] };
  const has = (a) => a.some((k) => held.has(k));
  let turn = (has(K.r) ? 1 : 0) - (has(K.l) ? 1 : 0), th = has(K.u), fr = has(K.f);
  const tc = touchCtl.get(s.id);
  if (tc) { const ta = Math.atan2(tc.y - s.y, tc.x - s.x); let d = ta - s.a; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; turn = Math.max(-1, Math.min(1, d * 3)); th = Math.hypot(tc.x - s.x, tc.y - s.y) > 60 && Math.abs(d) < 1; fr = true; }
  s.a += turn * 4.2 * dt; s.thrust = th;
  if (th) { s.vx += Math.cos(s.a) * 260 * dt; s.vy += Math.sin(s.a) * 260 * dt; if (Math.random() < 0.5) P.burst(s.x - Math.cos(s.a) * 12, s.y - Math.sin(s.a) * 12, '#f2c14e', 1, 40, 0); }
  if (fr) fire(s);
}
function update(dt) {
  tg += dt; P.update(dt); for (const st of stars) { st[1] += (st[2] * 10 + 4) * dt; if (st[1] > H) st[1] = 0; }
  if (state !== 'run') return;
  for (const s of ships) { if (!s.alive) continue; s.cd -= dt; s.inv -= dt; control(s, dt); const k = Math.exp(-0.6 * dt); s.vx *= k; s.vy *= k; const sp = Math.hypot(s.vx, s.vy); if (sp > 300) { s.vx *= 300 / sp; s.vy *= 300 / sp; } s.x += s.vx * dt; s.y += s.vy * dt; wrap(s); }
  for (const b of bullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; wrap(b); }
  for (const r of rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt; wrap(r); }
  // UFO thỉnh thoảng xuất hiện từ đợt 3
  if (!ufo && wave >= 3 && Math.random() < dt * 0.06) ufo = { x: -20, y: 80 + Math.random() * (H - 160), vx: 70, cd: 1.5, hp: 3 };
  if (ufo) { ufo.x += ufo.vx * dt; ufo.y += Math.sin(tg * 2) * 30 * dt; ufo.cd -= dt;
    if (ufo.cd <= 0) { ufo.cd = 1.6; const t = ships.find((s) => s.alive); if (t) { const a = Math.atan2(t.y - ufo.y, t.x - ufo.x) + (Math.random() - 0.5) * 0.4; bullets.push({ x: ufo.x, y: ufo.y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, t: 2.5, o: -1 }); } }
    if (ufo.x > W + 30) ufo = null; }
  for (let i = bullets.length - 1; i >= 0; i--) { const b = bullets[i]; if (b.t <= 0) { bullets.splice(i, 1); continue; }
    if (b.o >= 0) { let hit = false; for (let j = rocks.length - 1; j >= 0; j--) { const r = rocks[j]; if (Math.hypot(b.x - r.x, b.y - r.y) < r.r) { split(r, j); hit = true; break; } }
      if (!hit && ufo && Math.hypot(b.x - ufo.x, b.y - ufo.y) < 16) { hit = true; ufo.hp--; P.burst(ufo.x, ufo.y, '#5ad8d0', 6, 80, 0); if (ufo.hp <= 0) { score += 300; P.text(ufo.x, ufo.y, '+300', '#5ad8d0'); Hub.unlock('ufo'); ufo = null; } }
      if (hit) bullets.splice(i, 1); }
    else for (const s of ships) if (s.alive && s.inv <= 0 && Math.hypot(b.x - s.x, b.y - s.y) < 11) { bullets.splice(i, 1); die(s); break; } }
  for (const s of ships) if (s.alive && s.inv <= 0) for (const r of rocks) if (Math.hypot(s.x - r.x, s.y - r.y) < r.r + 8) { die(s); break; }
  if (!rocks.length && state === 'run') { score += wave * 100; nextWave(); }
}
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#1d1838'; ctx.fillRect(0, 0, W, H);
  for (const [x, y, z] of stars) { ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + z * 0.6) + ')'; ctx.fillRect(x, y, 1 + z * 1.5, 1 + z * 1.5); }
  ctx.lineWidth = 2;
  for (const r of rocks) { ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot); ctx.fillStyle = '#6a5f8f'; ctx.strokeStyle = '#c9b8ff'; ctx.beginPath(); r.pts.forEach((p, i) => { const a = i / r.pts.length * 6.283; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r.r * p, Math.sin(a) * r.r * p); }); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.arc(r.r * 0.25, -r.r * 0.2, r.r * 0.2, 0, 7); ctx.fill(); ctx.restore(); }
  for (const b of bullets) { ctx.fillStyle = b.o < 0 ? '#ff7a8a' : b.o ? '#ffb3c3' : '#fff6b0'; ctx.beginPath(); ctx.arc(b.x, b.y, 2.5, 0, 7); ctx.fill(); }
  if (ufo) { ctx.fillStyle = '#5ad8d0'; ctx.beginPath(); ctx.ellipse(ufo.x, ufo.y, 18, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c9fff8'; ctx.beginPath(); ctx.arc(ufo.x, ufo.y - 5, 7, Math.PI, 0); ctx.fill(); }
  for (const s of ships) { if (!s.alive || (s.inv > 0 && tg % 0.2 < 0.1)) continue; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
    if (s.thrust) { ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-16 - Math.random() * 6, 0); ctx.lineTo(-9, 4); ctx.fill(); }
    ctx.fillStyle = s.id ? '#ff8fa8' : '#b8a8ff'; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -9); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  P.draw(ctx);
  text(ctx, String(score), 14, 30, 20, '#fff', 'left', 900); text(ctx, T('Đợt ', 'Wave ') + wave, W / 2, 30, 15, '#c9b8ff', 'center', 800);
  text(ctx, '♥'.repeat(Math.max(0, lives)), W - 14, 30, 16, '#ff8fa8', 'right', 800);
  if (state === 'ready') prompt(ctx, W, H, mode === 'coop' ? T('P1: W A D + Space · P2: ↑ ← → + Enter', 'P1: W A D + Space · P2: ↑ ← → + Enter') : T('Xoay ← →, đẩy ↑, bắn Space', 'Turn ← →, thrust ↑, fire Space'), T('Cảm ứng: kéo ngón để lái, tự bắn', 'Touch: drag to steer, auto-fire'));
}
held = keys((c) => { if (['Space', 'Enter', 'ArrowUp', 'KeyW', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(c)) start(); });
const at = (e) => { const r = C.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
const pmap = new Map();
function setTouch(e) { const p = at(e); let id = pmap.get(e.pointerId); if (id === undefined) { id = mode === 'coop' && p.x > W / 2 ? 1 : 0; pmap.set(e.pointerId, id); } touchCtl.set(id, p); }
C.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (Hub.paused || state === 'over') return; start(); setTouch(e); });
C.cv.addEventListener('pointermove', (e) => { if (pmap.has(e.pointerId)) setTouch(e); });
const lift = (e) => { const id = pmap.get(e.pointerId); pmap.delete(e.pointerId); if (id !== undefined) touchCtl.delete(id); };
C.cv.addEventListener('pointerup', lift); C.cv.addEventListener('pointercancel', lift);
seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 120).start();
window.__t = { get ships() { return ships; }, get rocks() { return rocks; }, get state() { return state; }, get score() { return score; }, start, fire };
