// Mưa Thiên Thạch – lái phi thuyền xoay 360°, bắn vỡ thiên thạch. Có chế độ 2 người hợp tác.
// Phím: P1 W/A/D + Space (một mình dùng được cả mũi tên); P2 mũi tên + Enter. Cảm ứng: kéo để lái, tự bắn (2 người: mỗi người một nửa màn).
import { Hub, T, canvas, keys, particles, text, prompt, seg, career, baked, glow, vignette } from './kit.js';
const SPACE = baked(360, 600, (c, W, H) => { c.fillStyle = '#120f2a'; c.fillRect(0, 0, W, H); for (const [x, y, r, col] of [[80, 140, 190, 'rgba(120,80,200,.30)'], [300, 420, 220, 'rgba(60,140,200,.22)'], [200, 560, 160, 'rgba(232,83,111,.14)'], [320, 60, 120, 'rgba(90,216,208,.12)']]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  let sd = 3; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 160; i++) { c.globalAlpha = 0.2 + rnd() * 0.5; c.fillStyle = rnd() < 0.2 ? '#c9d8ff' : '#fff'; c.beginPath(); c.arc(rnd() * W, rnd() * H, rnd() * 0.8 + 0.2, 0, 7); c.fill(); } c.globalAlpha = 1; vignette(c, W, H, 0.5, '4,2,14'); });
let shake = 0;
const W = 360, H = 600, C = canvas(W, H), P = particles();
const MODES = [['solo', 'Một mình', 'Solo'], ['hard', '🔥 Khó', '🔥 Hard'], ['coop', '2 người hợp tác', '2-player co-op']];
// [w21] 🔥 Khó: đá nhanh hơn 35%, thêm 2 tảng mỗi đợt, đĩa bay xuất hiện từ đợt 1, bắn nhanh và chính xác hơn, chỉ 2 mạng, điểm ×1,5
const CAR = career({
  missions: [
    { id: 'w', stat: 'wave', n: [3, 5, 7, 9, 12, 15], vi: 'Tới đợt {n}', en: 'Reach wave {n}' },
    { id: 'r', stat: 'pops', n: [40, 80, 140, 220], vi: 'Phá {n} thiên thạch', en: 'Smash {n} rocks' },
    { id: 'u', stat: 'ufo', n: [1, 2, 4], vi: 'Bắn hạ {n} đĩa bay', en: 'Down {n} UFOs' },
    { id: 'p', stat: 'pow', n: [2, 4, 7], vi: 'Nhặt {n} vật phẩm', en: 'Grab {n} power-ups' },
    { id: 's', stat: 'score', n: [3000, 6000, 10000, 16000, 25000], vi: 'Đạt {n} điểm', en: 'Score {n}' }
  ],
  unlocks: [{ lv: 2, vi: 'Phi thuyền màu Ngọc', en: 'Teal ship' }, { lv: 3, vi: 'Khởi đầu có khiên', en: 'Start with a shield' }, { lv: 5, vi: 'Thêm 1 mạng', en: '+1 life' }, { lv: 7, vi: 'Phi thuyền màu Vàng', en: 'Gold ship' }, { lv: 8, vi: 'Vật phẩm rơi nhiều hơn', en: 'More power-ups' }]
});
// Vật phẩm: t ba tia · r bắn nhanh · s khiên · h thêm mạng
const POW = { t: ['#f2c14e', 'Ba tia', 'Triple'], r: ['#5ad8d0', 'Bắn nhanh', 'Rapid'], s: ['#8cc4ef', 'Khiên', 'Shield'], h: ['#ff8fa8', 'Thêm mạng', 'Extra life'] };
let pows = [];
const shipC = (id) => (id ? '#ff8fa8' : CAR.has(7) ? '#f2c14e' : CAR.has(2) ? '#5ad8d0' : '#b8a8ff');
let mode = Hub.get('mode', 'solo'), ships, rocks, bullets, ufo, state, held, wave, score, lives, tg = 0, pops, stars;
const wrap = (o) => { if (o.x < -20) o.x += W + 40; if (o.x > W + 20) o.x -= W + 40; if (o.y < -20) o.y += H + 40; if (o.y > H + 20) o.y -= H + 40; };
function rock(x, y, size) { const a = Math.random() * 6.283, sp = ((40 + Math.random() * 40) * (4 - size) * 0.6 + wave * 3) * (mode === 'hard' ? 1.35 : 1); const pts = []; for (let i = 0; i < 9; i++) pts.push(0.75 + Math.random() * 0.35); return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: size * 13, size, rot: 0, vr: (Math.random() - 0.5) * 2, pts }; }
function ship(id) { return { shield: 0, tri: 0, rap: 0, id, x: W / 2 + (mode === 'coop' ? (id ? 50 : -50) : 0), y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0, cd: 0, inv: 2, alive: true, thrust: false }; }
function reset() { CAR.begin(); pows = []; wave = 0; score = 0; lives = mode === 'coop' ? 5 : mode === 'hard' ? 2 : 3 + (CAR.has(5) ? 1 : 0); pops = 0; ships = [ship(0)]; if (mode === 'coop') ships.push(ship(1)); if (CAR.has(3)) ships.forEach((q) => { q.shield = 1; }); rocks = []; bullets = []; ufo = null; state = 'ready'; P.clear(); nextWave(); stars = Array.from({ length: 50 }, () => [Math.random() * W, Math.random() * H, Math.random()]); }
function nextWave() { wave++; CAR.max('wave', wave); for (let i = 0; i < 2 + wave + (mode === 'hard' ? 2 : 0); i++) { let x, y; do { x = Math.random() * W; y = Math.random() * H; } while (Math.hypot(x - W / 2, y - H / 2) < 140); rocks.push(rock(x, y, 3)); } if (wave > 1) { Hub.toast(T('Đợt ', 'Wave ') + wave); if (wave >= 5) Hub.unlock('w5'); if (wave >= 10) Hub.unlock('w10'); } }
function start() { if (state === 'ready') { state = 'run'; Hub.started(); } }
function fire(s) { if (s.cd > 0 || !s.alive) return; s.cd = s.rap > 0 ? 0.1 : 0.22; for (const da of s.tri > 0 ? [-0.18, 0, 0.18] : [0]) { const a = s.a + da; bullets.push({ x: s.x + Math.cos(a) * 14, y: s.y + Math.sin(a) * 14, vx: Math.cos(a) * 460 + s.vx, vy: Math.sin(a) * 460 + s.vy, t: 0.9, o: s.id }); } Hub.sound.tone(880, 0.03, 'square', 0.04); }
function split(r, i) {
  rocks.splice(i, 1); score += Math.round([0, 100, 50, 20][r.size] * (mode === 'hard' ? 1.5 : 1)); pops++; CAR.add('pops'); CAR.max('score', score);
  if (r.size >= 2 && Math.random() < (CAR.has(8) ? 0.13 : 0.09)) { const k = Math.random(); pows.push({ x: r.x, y: r.y, k: k < 0.08 ? 'h' : k < 0.4 ? 't' : k < 0.7 ? 'r' : 's', t: 8 }); } if (pops >= 100) Hub.unlock('pop100');
  P.burst(r.x, r.y, '#c9b8ff', 6 + r.size * 3, 90 + r.size * 20, 0); P.ring(r.x, r.y, '#c9b8ff', r.r * 1.6, 0.35); P.spark(r.x, r.y, '#fff6b0', 3 + r.size * 2, 200); if (r.size === 3) shake = Math.max(shake, 0.25); Hub.sound.tone(120 + r.size * 30, 0.1, 'triangle', 0.12);
  if (r.size > 1) for (let k = 0; k < 2; k++) rocks.push(rock(r.x, r.y, r.size - 1));
}
function die(s) {
  if (s.shield) { s.shield = 0; s.inv = 1.2; P.burst(s.x, s.y, '#8cc4ef', 18, 150, 0); Hub.sound.play('boom'); return; }
  s.alive = false; lives--; P.burst(s.x, s.y, '#f29c3c', 26, 180, 0); P.ring(s.x, s.y, '#f29c3c', 60, 0.6); P.spark(s.x, s.y, '#fff', 14, 260); shake = 0.6; Hub.sound.play('lose'); Hub.vibrate && Hub.vibrate(70);
  if (lives <= 0 && ships.every((q) => !q.alive)) return over();
  if (lives > 0) setTimeout(() => { if (state !== 'run') return; Object.assign(s, ship(s.id), { inv: 2.5 }); }, 1200);
  else if (ships.every((q) => !q.alive)) over();
}
function over() { if (state === 'over') return; state = 'over'; if (mode === 'coop') Hub.unlock('coop'); if (mode === 'hard' && wave >= 6) Hub.unlock('hard6'); Hub.gameOver({ score, mode, title: T('Hết phi thuyền! Đợt ', 'Out of ships! Wave ') + wave, lines: [T('Phá ', 'Smashed ') + pops + T(' thiên thạch', ' rocks')].concat(CAR.end(score / 120 + wave * 4)), delay: 1100 }); }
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
  tg += dt; P.update(dt); if (shake > 0) shake = Math.max(0, shake - dt * 2); for (const st of stars) { st[1] += (st[2] * 10 + 4) * dt; if (st[1] > H) st[1] = 0; }
  if (state !== 'run') return;
  for (const p of pows) { p.t -= dt; for (const s of ships) if (s.alive && !p.got && Math.hypot(p.x - s.x, p.y - s.y) < 20) { p.got = true; CAR.add('pow'); Hub.sound.play('bonus'); P.text(p.x, p.y - 14, T(POW[p.k][1], POW[p.k][2]), POW[p.k][0]); if (p.k === 't') s.tri = 9; else if (p.k === 'r') s.rap = 9; else if (p.k === 's') s.shield = 1; else lives++; } }
  pows = pows.filter((p) => p.t > 0 && !p.got);
  for (const s of ships) { if (!s.alive) continue; s.cd -= dt; s.inv -= dt; s.tri -= dt; s.rap -= dt; control(s, dt); const k = Math.exp(-0.6 * dt); s.vx *= k; s.vy *= k; const sp = Math.hypot(s.vx, s.vy); if (sp > 300) { s.vx *= 300 / sp; s.vy *= 300 / sp; } s.x += s.vx * dt; s.y += s.vy * dt; wrap(s); }
  for (const b of bullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; wrap(b); }
  for (const r of rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt; wrap(r); }
  // UFO thỉnh thoảng xuất hiện từ đợt 3
  if (!ufo && wave >= (mode === 'hard' ? 1 : 3) && Math.random() < dt * (mode === 'hard' ? 0.1 : 0.06)) ufo = { x: -20, y: 80 + Math.random() * (H - 160), vx: 70, cd: 1.5, hp: 3 };
  if (ufo) { ufo.x += ufo.vx * dt; ufo.y += Math.sin(tg * 2) * 30 * dt; ufo.cd -= dt;
    if (ufo.cd <= 0) { ufo.cd = mode === 'hard' ? 1.1 : 1.6; const t = ships.find((s) => s.alive); if (t) { const a = Math.atan2(t.y - ufo.y, t.x - ufo.x) + (Math.random() - 0.5) * (mode === 'hard' ? 0.2 : 0.4); bullets.push({ x: ufo.x, y: ufo.y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, t: 2.5, o: -1 }); } }
    if (ufo.x > W + 30) ufo = null; }
  for (let i = bullets.length - 1; i >= 0; i--) { const b = bullets[i]; if (b.t <= 0) { bullets.splice(i, 1); continue; }
    if (b.o >= 0) { let hit = false; for (let j = rocks.length - 1; j >= 0; j--) { const r = rocks[j]; if (Math.hypot(b.x - r.x, b.y - r.y) < r.r) { split(r, j); hit = true; break; } }
      if (!hit && ufo && Math.hypot(b.x - ufo.x, b.y - ufo.y) < 16) { hit = true; ufo.hp--; P.burst(ufo.x, ufo.y, '#5ad8d0', 6, 80, 0); if (ufo.hp <= 0) { score += 300; CAR.add('ufo'); P.text(ufo.x, ufo.y, '+300', '#5ad8d0'); Hub.unlock('ufo'); ufo = null; } }
      if (hit) bullets.splice(i, 1); }
    else for (const s of ships) if (s.alive && s.inv <= 0 && Math.hypot(b.x - s.x, b.y - s.y) < 11) { bullets.splice(i, 1); die(s); break; } }
  for (const s of ships) if (s.alive && s.inv <= 0) for (const r of rocks) if (Math.hypot(s.x - r.x, s.y - r.y) < r.r + 8) { die(s); break; }
  if (!rocks.length && state === 'run') { score += wave * 100; nextWave(); }
}
function render() {
  const ctx = C.ctx; SPACE(ctx); ctx.save(); if (shake > 0 && !Hub.reducedMotion) ctx.translate((Math.random() - 0.5) * shake * 14, (Math.random() - 0.5) * shake * 14);
  ctx.fillStyle = '#fff'; for (const [x, y, z] of stars) { ctx.globalAlpha = 0.3 + z * 0.5 + Math.sin(tg * 3 + x) * 0.15; ctx.beginPath(); ctx.arc(x, y, 0.5 + z * 1.1, 0, 6.283); ctx.fill(); } ctx.globalAlpha = 1;
  ctx.lineWidth = 2;
  for (const r of rocks) { ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot); ctx.fillStyle = '#4c4370'; ctx.strokeStyle = 'rgba(201,184,255,.75)'; ctx.beginPath(); r.pts.forEach((p, i) => { const a = i / r.pts.length * 6.283; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r.r * p, Math.sin(a) * r.r * p); }); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.rotate(-r.rot); ctx.translate(-r.r * 0.14, -r.r * 0.14); ctx.scale(0.74, 0.74); ctx.rotate(r.rot); ctx.fillStyle = '#6f6499'; ctx.beginPath(); r.pts.forEach((p, i) => { const a = i / r.pts.length * 6.283; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r.r * p, Math.sin(a) * r.r * p); }); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(30,22,60,.35)'; ctx.beginPath(); ctx.arc(r.r * 0.3, -r.r * 0.2, r.r * 0.22, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(-r.r * 0.3, r.r * 0.3, r.r * 0.15, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(r.r * 0.27, -r.r * 0.24, r.r * 0.12, 0, 7); ctx.fill(); ctx.restore(); }
  ctx.lineCap = 'round'; for (const b of bullets) { const col = b.o < 0 ? '#ff7a8a' : b.o ? '#ffb3c3' : '#fff6b0'; ctx.strokeStyle = col; ctx.globalAlpha = 0.3; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, 1.6, 0, 7); ctx.fill(); } ctx.lineCap = 'butt';
  if (ufo) { glow(ctx, ufo.x, ufo.y, 34, '#5ad8d0', 0.4); ctx.fillStyle = '#2c8f88'; ctx.beginPath(); ctx.ellipse(ufo.x, ufo.y + 2, 18, 6, 0, 0, 7); ctx.fill(); for (let k = 0; k < 5; k++) { ctx.fillStyle = (Math.floor(tg * 8) + k) % 2 ? '#f2c14e' : '#fff'; ctx.beginPath(); ctx.arc(ufo.x - 12 + k * 6, ufo.y + 2, 1.5, 0, 7); ctx.fill(); } ctx.fillStyle = '#5ad8d0'; ctx.beginPath(); ctx.ellipse(ufo.x, ufo.y, 18, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c9fff8'; ctx.beginPath(); ctx.arc(ufo.x, ufo.y - 5, 7, Math.PI, 0); ctx.fill(); }
  for (const s of ships) { if (!s.alive || (s.inv > 0 && tg % 0.2 < 0.1)) continue; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
    if (s.thrust) { glow(ctx, -14, 0, 16, '#f29c3c', 0.7); ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.moveTo(-9, -5); ctx.lineTo(-18 - Math.random() * 8, 0); ctx.lineTo(-9, 5); ctx.fill(); ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.moveTo(-9, -2.5); ctx.lineTo(-13 - Math.random() * 4, 0); ctx.lineTo(-9, 2.5); ctx.fill(); }
    if (s.shield) { ctx.strokeStyle = 'rgba(140,196,239,' + (0.5 + Math.sin(tg * 6) * 0.25) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.stroke(); }
    ctx.fillStyle = shipC(s.id); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -9); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(30,22,60,.3)'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e8f6ff'; ctx.beginPath(); ctx.ellipse(3, 0, 4, 2.4, 0, 0, 7); ctx.fill(); ctx.restore();
    const tc = touchCtl.get(s.id); if (tc) { ctx.strokeStyle = shipC(s.id); ctx.globalAlpha = 0.45; ctx.lineWidth = 2; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(tc.x, tc.y); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(tc.x, tc.y, 16, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; } }
  for (const p of pows) { if (p.t < 2 && tg % 0.25 < 0.12) continue; const c = POW[p.k][0], bob = Math.sin(tg * 4 + p.x) * 2; ctx.fillStyle = c; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(p.x, p.y + bob, 14, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y + bob, 10, 0, 7); ctx.stroke(); ctx.fillStyle = c;
    if (p.k === 't') { for (const da of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.arc(p.x + Math.sin(da) * 6, p.y + bob - Math.cos(da) * 6 + 2, 2, 0, 7); ctx.fill(); } }
    else if (p.k === 'r') { ctx.beginPath(); ctx.moveTo(p.x + 2, p.y + bob - 7); ctx.lineTo(p.x - 4, p.y + bob + 1); ctx.lineTo(p.x, p.y + bob + 1); ctx.lineTo(p.x - 2, p.y + bob + 7); ctx.lineTo(p.x + 4, p.y + bob - 1); ctx.lineTo(p.x, p.y + bob - 1); ctx.fill(); }
    else if (p.k === 's') { ctx.beginPath(); ctx.moveTo(p.x, p.y + bob - 6); ctx.lineTo(p.x + 5, p.y + bob - 3); ctx.lineTo(p.x + 4, p.y + bob + 3); ctx.lineTo(p.x, p.y + bob + 6); ctx.lineTo(p.x - 4, p.y + bob + 3); ctx.lineTo(p.x - 5, p.y + bob - 3); ctx.fill(); }
    else { text(ctx, '♥', p.x, p.y + bob + 5, 13, c, 'center', 900); } }
  P.draw(ctx); ctx.restore();
  text(ctx, String(score), 14, 30, 20, '#fff', 'left', 900);
  const me = ships[0]; if (me && me.alive) { let yy = 50; if (me.tri > 0) { text(ctx, T('Ba tia ', 'Triple ') + Math.ceil(me.tri), 14, yy, 11, '#f2c14e', 'left', 800); yy += 15; } if (me.rap > 0) text(ctx, T('Bắn nhanh ', 'Rapid ') + Math.ceil(me.rap), 14, yy, 11, '#5ad8d0', 'left', 800); } text(ctx, T('Đợt ', 'Wave ') + wave, W / 2, 30, 15, '#c9b8ff', 'center', 800);
  text(ctx, '♥'.repeat(Math.max(0, lives)), W - 14, 30, 16, '#ff8fa8', 'right', 800);
  if (state === 'ready') prompt(ctx, W, H,  mode === 'coop' ? T('P1: W A D + Space · P2: ↑ ← → + Enter', 'P1: W A D + Space · P2: ↑ ← → + Enter') : (Hub.isTouch ? T('Giữ ngón tay để lái', 'Hold a finger to steer') : T('Xoay ← →, đẩy ↑, bắn Space', 'Turn ← →, thrust ↑, fire Space')), Hub.isTouch ? T('Phi thuyền bay về phía ngón tay và tự bắn', 'The ship flies toward your finger and auto-fires') : T('Cảm ứng: kéo ngón để lái, tự bắn', 'Touch: drag to steer, auto-fire'));
  if (state === 'ready' && mode !== 'coop') CAR.draw(ctx, W / 2, H / 2 + 60, 290);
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
window.__t = { CAR, get ships() { return ships; }, get rocks() { return rocks; }, get state() { return state; }, get score() { return score; }, start, fire };
