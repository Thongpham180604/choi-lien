// Đua Xe Phố – lách xe trên đường cao tốc, nhặt xu và bình nitro. Chế độ 2 người chia đôi màn hình, cùng một dòng xe công bằng.
import { Hub, T, canvas, keys, particles, text, prompt, seg, PAL } from './kit.js';
const W = 360, H = 600, C = canvas(W, H), P = particles();
const MODES = [['solo', 'Một mình', 'Solo'], ['duo', '2 người', '2 players']];
let mode = Hub.get('mode', 'solo'), roads, state, held, tg = 0, seed;
function mk(seedv) { let s = seedv; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function road(x0, w, id) { return { x0, w, id, car: { x: x0 + w / 2, vx: 0 }, dist: 0, sp: 260, cars: [], items: [], next: 300, r: mk(seed), coins: 0, alive: true, nitro: 0, shake: 0, near: 0 }; }
function reset() {
  seed = (Math.random() * 1e9) | 0 || 7; state = 'ready'; P.clear();
  roads = mode === 'duo' ? [road(0, 178, 0), road(182, 178, 1)] : [road(30, 300, 0)];
}
const lanes = (rd) => (rd.w > 200 ? 4 : 3);
function spawn(rd) {
  const n = lanes(rd), lw = rd.w / n, r = rd.r, k = Math.min(n - 1, 1 + (r() < Math.min(0.55, rd.dist / 20000) ? 1 : 0)), used = new Set();
  for (let i = 0; i < k; i++) { let l; do l = Math.floor(r() * n); while (used.has(l)); used.add(l); rd.cars.push({ x: rd.x0 + lw * (l + 0.5), y: -80, v: 60 + r() * 90, c: PAL[Math.floor(r() * 7)], truck: r() < 0.2 }); }
  const free = [...Array(n).keys()].filter((l) => !used.has(l)); const fl = free[Math.floor(r() * free.length)];
  if (r() < 0.55) rd.items.push({ x: rd.x0 + lw * (fl + 0.5), y: -40, t: r() < 0.12 ? 'n' : 'c' });
  rd.next = 170 + r() * 120 - Math.min(70, rd.dist / 300);
}
function start() { if (state === 'ready') { state = 'run'; Hub.started(); } }
function input(rd, dir) { rd.car.vx = dir; }
function crash(rd) {
  rd.alive = false; rd.shake = 0.4; P.burst(rd.car.x, H - 110, '#f29c3c', 24, 200); Hub.sound.play('lose'); Hub.vibrate && Hub.vibrate(80);
  if (roads.every((r) => !r.alive)) end();
  else if (mode === 'duo') { end(); }
}
function end() {
  if (state === 'over') return; state = 'over';
  if (mode === 'duo') { const a = roads[0], b = roads[1], w = a.alive ? 0 : b.alive ? 1 : (a.dist >= b.dist ? 0 : 1); Hub.unlock('duo');
    Hub.gameOver({ score: 0, mode, won: true, title: T('Người ', 'Player ') + (w + 1) + T(' thắng!', ' wins!'), lines: [T('Quãng đường: ', 'Distance: ') + Math.floor(a.dist / 10) + 'm – ' + Math.floor(b.dist / 10) + 'm'], delay: 1000, format: () => '–' }); return; }
  const rd = roads[0], m = Math.floor(rd.dist / 10), sc = m + rd.coins * 10;
  Hub.gameOver({ score: sc, mode, title: T('Đâm xe rồi!', 'Crashed!'), lines: [m + ' m · ' + rd.coins + ' ' + T('xu', 'coins')], delay: 1000 });
}
function update(dt) {
  tg += dt; P.update(dt);
  const solo = mode !== 'duo';
  if (state === 'run') for (const rd of roads) {
    rd.shake = Math.max(0, rd.shake - dt); if (!rd.alive) continue;
    let dir = 0; const L = rd.id === 0 ? (solo ? ['ArrowLeft', 'KeyA'] : ['KeyA']) : ['ArrowLeft'], R = rd.id === 0 ? (solo ? ['ArrowRight', 'KeyD'] : ['KeyD']) : ['ArrowRight'];
    if (L.some((k) => held.has(k))) dir -= 1; if (R.some((k) => held.has(k))) dir += 1; if (rd.touch) dir = rd.touch;
    rd.car.x += dir * 300 * (rd.w / 300 + 0.3) * dt; rd.car.x = Math.max(rd.x0 + 16, Math.min(rd.x0 + rd.w - 16, rd.car.x));
    rd.nitro = Math.max(0, rd.nitro - dt); const sp = rd.sp * (rd.nitro > 0 ? 1.6 : 1);
    rd.sp = Math.min(720, rd.sp + dt * 7); rd.dist += sp * dt; rd.next -= sp * dt; if (rd.next <= 0) spawn(rd);
    const cy = H - 110, cw = rd.w > 200 ? 30 : 24;
    for (const c of rd.cars) { c.y += (sp - c.v) * dt;
      const ch = c.truck ? 90 : 56; if (Math.abs(c.x - rd.car.x) < cw - 4 && Math.abs(c.y - cy) < (ch + 56) / 2 - 8) { if (rd.nitro > 0) { c.y = H + 200; P.burst(c.x, cy - 30, '#fff', 12, 150); rd.coins++; } else { crash(rd); break; } }
      if (!c.passed && c.y > cy + 40) { c.passed = 1; if (Math.abs(c.x - rd.car.x) < cw + 10) { rd.near++; P.text(rd.car.x, cy - 50, T('Sát nút!', 'Close!'), '#f2c14e'); if (rd.near >= 10) Hub.unlock('near'); } } }
    for (const it of rd.items) { it.y += sp * dt; if (!it.got && Math.abs(it.x - rd.car.x) < 24 && Math.abs(it.y - cy) < 34) { it.got = 1; if (it.t === 'c') { rd.coins++; Hub.sound.tone(900, 0.05, 'square', 0.06); } else { rd.nitro = 3; Hub.sound.tone(300, 0.3, 'sawtooth', 0.12); Hub.unlock('nitro'); } } }
    rd.cars = rd.cars.filter((c) => c.y < H + 120); rd.items = rd.items.filter((i) => i.y < H + 60 && !i.got);
    if (solo) { const m = rd.dist / 10; if (m >= 1000) Hub.unlock('km1'); if (m >= 3000) Hub.unlock('km3'); if (rd.coins >= 50) Hub.unlock('coin50'); }
  }
}
function car(ctx, x, y, w, h, c, me) {
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.roundRect(x - w / 2 + 3, y - h / 2 + 4, w, h, 8); ctx.fill();
  ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 8); ctx.fill();
  ctx.fillStyle = 'rgba(40,40,70,.75)'; ctx.beginPath(); ctx.roundRect(x - w / 2 + 4, y - h / 2 + (me ? 10 : h - 22), w - 8, 12, 3); ctx.fill();
  ctx.fillStyle = me ? '#fff6b0' : '#ffd0d0'; ctx.fillRect(x - w / 2 + 3, y - h / 2 + (me ? 1 : h - 5), 6, 4); ctx.fillRect(x + w / 2 - 9, y - h / 2 + (me ? 1 : h - 5), 6, 4);
}
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#7fcf8e'; ctx.fillRect(0, 0, W, H);
  for (const rd of roads) {
    ctx.save(); if (rd.shake) ctx.translate((Math.random() - 0.5) * 10 * rd.shake, 0);
    ctx.save(); ctx.beginPath(); ctx.rect(rd.x0, 0, rd.w, H); ctx.clip();
    ctx.fillStyle = '#5a5a72'; ctx.fillRect(rd.x0, 0, rd.w, H);
    const n = lanes(rd), lw = rd.w / n, off = rd.dist % 60; ctx.fillStyle = 'rgba(255,255,255,.7)';
    for (let l = 1; l < n; l++) for (let y = -60 + off; y < H; y += 60) ctx.fillRect(rd.x0 + lw * l - 2, y, 4, 30);
    ctx.fillStyle = '#f2c14e'; ctx.fillRect(rd.x0, 0, 4, H); ctx.fillRect(rd.x0 + rd.w - 4, 0, 4, H);
    const cw = rd.w > 200 ? 30 : 24;
    for (const it of rd.items) { if (it.t === 'c') { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(it.x, it.y, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#e8a52a'; ctx.beginPath(); ctx.arc(it.x, it.y, 5, 0, 7); ctx.fill(); } else { ctx.fillStyle = '#5ad8d0'; ctx.beginPath(); ctx.roundRect(it.x - 9, it.y - 13, 18, 26, 5); ctx.fill(); text(ctx, 'N', it.x, it.y + 5, 13, '#fff', 'center', 900); } }
    for (const c of rd.cars) car(ctx, c.x, c.y, cw, c.truck ? 90 : 56, c.c, false);
    const pc = rd.id === 0 ? '#7b68c8' : '#e8536f';
    if (rd.nitro > 0) { ctx.fillStyle = 'rgba(90,216,208,.5)'; ctx.beginPath(); ctx.moveTo(rd.car.x - 8, H - 80); ctx.lineTo(rd.car.x, H - 50 + Math.random() * 20); ctx.lineTo(rd.car.x + 8, H - 80); ctx.fill(); }
    if (rd.alive || state !== 'over' || tg % 0.3 < 0.15) car(ctx, rd.car.x, H - 110, cw, 56, rd.alive ? pc : '#999', true);
    ctx.restore(); ctx.restore();
    const lx = rd.x0 + 10; text(ctx, Math.floor(rd.dist / 10) + ' m', lx, 28, 16, '#fff', 'left', 900); text(ctx, '● ' + rd.coins, lx, 48, 13, '#f2c14e', 'left', 800);
    if (mode === 'duo') text(ctx, 'P' + (rd.id + 1), rd.x0 + rd.w - 10, 28, 15, rd.id ? '#ffb3c3' : '#d3c9ff', 'right', 900);
  }
  P.draw(ctx);
  if (state === 'ready') prompt(ctx, W, H, mode === 'duo' ? T('P1: A/D · P2: ←/→', 'P1: A/D · P2: ←/→') : T('Giữ trái/phải để lái', 'Hold left/right to steer'), mode === 'duo' ? T('Chạm nửa màn của mình để lái', 'Touch your half to steer') : T('Nitro giúp húc bay xe khác', 'Nitro smashes through cars'));
}
held = keys((c) => { if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space'].includes(c)) start(); });
const touches = new Map();
function retouch() { for (const rd of roads) rd.touch = 0; for (const [, p] of touches) { const rd = roads.find((r) => p.x >= r.x0 && p.x <= r.x0 + r.w) || roads[0]; rd.touch = p.x < rd.x0 + rd.w / 2 ? -1 : 1; } }
const at = (e) => { const r = C.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
C.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (Hub.paused || state === 'over') return; start(); touches.set(e.pointerId, at(e)); retouch(); });
C.cv.addEventListener('pointermove', (e) => { if (touches.has(e.pointerId)) { touches.set(e.pointerId, at(e)); retouch(); } });
const lift = (e) => { touches.delete(e.pointerId); retouch(); };
C.cv.addEventListener('pointerup', lift); C.cv.addEventListener('pointercancel', lift); C.cv.addEventListener('pointerleave', lift);
seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 120).start();
window.__t = { get roads() { return roads; }, get state() { return state; }, start, input };
