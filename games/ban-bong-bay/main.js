// Tiệm Bắn Bóng Bay – bóng bay lơ lửng bay lên, chạm để bắn nổ! Giữ chuỗi để nhân điểm, bóng vàng nhiều điểm, bóng băng làm chậm, tránh bóng bom.
import { arcade, Hub, T, text, rand, irand, clamp } from './arcade.js';
let W = 360; const H = 600; let BG = null;
const COL = ['#f6a6c5', '#9fc7f0', '#b6e3b0', '#ffd89a', '#c4b7f0', '#ffb3a1'];
function spawn(g) { const r = Math.random(), lvl = g.elapsed / 60; let k = 'n'; if (r < 0.06 + g.lucky * 0.015) k = 'gold'; else if (r < 0.13 + lvl * 0.05) k = 'bomb'; else if (r < 0.17) k = 'ice'; else if (r < 0.2) k = 'clock';
  const s = (g.mode === 'sniper' ? 0.65 : 1) * (k === 'gold' ? 0.75 : 1) * rand(0.9, 1.15); g.bs.push({ k, x: rand(30, W - 30), y: H + 40, r: 24 * s, v: rand(60, 95) * (1 + lvl * 0.5) * (k === 'gold' ? 1.6 : 1), ph: rand(0, 6), c: COL[irand(0, COL.length - 1)] }); }
arcade({
  wide: 1000, resize(w) { W = w; BG = null; }, /* [w20] sân rộng theo màn hình */
  perks: [['dart', '🎯', 'Phi tiêu to', 'Big darts', 'Vùng chạm trúng rộng hơn', 'Wider hit area', 3, 40], ['time', '⏱️', 'Thêm giờ', 'Extra time', '+4 giây mỗi ván', '+4 seconds per run', 3, 50], ['combo', '🔗', 'Giữ nhịp', 'Steady hand', 'Chuỗi lâu mất hơn', 'Chains decay slower', 3, 60], ['lucky', '🍀', 'May mắn', 'Lucky', 'Nhiều bóng vàng hơn', 'More golden balloons', 3, 70]],
  coins: (s) => s / 25,
  goal: 250, W, H, modes: [['normal', 'Bình thường', 'Normal'], ['sniper', 'Bóng nhỏ', 'Tiny balloons']],
  sub: (m) => (m === 'sniper' ? T('Bóng nhỏ hơn · điểm ×2', 'Smaller balloons · score ×2') : T('Chạm để bắn · tránh bóng bom đen', 'Tap to pop · avoid black bombs')),
  startOnTap: false,
  init: (mode, api) => ({ mode, bs: [], t: 0, elapsed: 0, time: 45 + api.perk('time') * 4, spawnT: 0, score: 0, chain: 0, chainT: 0, best: 0, golds: 0, slow: 0, fx: [], shots: [], dart: 1 + api.perk('dart') * 0.12, decay: 1.6 + api.perk('combo') * 0.35, lucky: api.perk('lucky'), cx: W / 2, cy: H / 2, miss: 0 }),
  down(x, y, g, api) { shoot(g, x, y, api); },
  key(c, g, api) { if (c === 'Space' || c === 'Enter') shoot(g, g.cx, g.cy, api); },
  update(dt, g, api) { const k = api.held, vx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), vy = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0); g.cx = clamp(g.cx + vx * 320 * dt, 10, W - 10); g.cy = clamp(g.cy + vy * 320 * dt, 80, H - 10);
    g.time -= dt; g.elapsed += dt; g.slow = Math.max(0, g.slow - dt); const sp = g.slow > 0 ? 0.35 : 1;
    g.spawnT -= dt; if (g.spawnT < 0) { g.spawnT = Math.max(0.22, 0.75 - g.elapsed / 120) * 360 / W; spawn(g); if (Math.random() < Math.min(0.5, g.elapsed / 90)) spawn(g); }
    for (const b of g.bs) { b.ph += dt * 2; b.y -= b.v * dt * sp; b.x += Math.sin(b.ph) * 18 * dt; }
    for (const b of g.bs) if (b.y < -b.r * 2 && !b.gone) { b.gone = true; if (b.k === 'n' || b.k === 'gold') { g.chain = Math.max(0, g.chain - 3); } }
    g.bs = g.bs.filter((b) => !b.gone); g.chainT -= dt; if (g.chainT < 0 && g.chain) { g.chain = Math.max(0, g.chain - 1); g.chainT = 0.4; }
    for (const f of g.fx) f.t += dt; g.fx = g.fx.filter((f) => f.t < 0.8); for (const s of g.shots) s.t += dt; g.shots = g.shots.filter((s) => s.t < 0.25);
    g.total = Math.floor(g.score * (g.mode === 'sniper' ? 2 : 1));
    if (g.time <= 0) api.end(g.total, { title: T('Hết giờ!', 'Time\'s up!'), lines: [T('Chuỗi dài nhất: ', 'Longest chain: ') + g.best, T('Bóng vàng: ', 'Golden balloons: ') + g.golds] }); },
  idle(dt, g) { if (g.bs.length < 6 && Math.random() < dt * 2) spawn(g); for (const b of g.bs) { b.ph += dt * 2; b.y -= b.v * dt * 0.5; } g.bs = g.bs.filter((b) => b.y > -60 && b.k !== 'bomb'); },
  draw(ctx, g, api) { if (!BG || BG.c !== ctx) { const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#fff3e0'); bg.addColorStop(1, '#ffe1ec'); BG = { g: bg, c: ctx }; } ctx.fillStyle = BG.g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(232,83,111,.06)'; for (let k = 0; k < W; k += 60) ctx.fillRect(k, 0, 30, H);
    ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < W / 54; k++) { const lx = 20 + k * 54; ctx.beginPath(); ctx.arc(lx, 34 + Math.sin(k * 1.7) * 4, 3.2, 0, 7); ctx.fill(); }
    for (let k = 0; k < W / 40; k++) { ctx.fillStyle = k % 2 ? '#e8536f' : '#fff'; ctx.beginPath(); ctx.moveTo(k * 40, 0); ctx.lineTo(k * 40 + 40, 0); ctx.lineTo(k * 40 + 20, 26); ctx.fill(); }
    ctx.fillStyle = '#c9a77a'; ctx.fillRect(0, H - 26, W, 26);
    for (const b of g.bs) { ctx.strokeStyle = 'rgba(53,45,92,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(b.x, b.y + b.r); ctx.quadraticCurveTo(b.x + Math.sin(b.ph) * 8, b.y + b.r + 20, b.x, b.y + b.r + 40); ctx.stroke();
      const c = b.k === 'gold' ? '#f2c14e' : b.k === 'bomb' ? '#4a4170' : b.k === 'ice' ? '#bfe6ff' : b.k === 'clock' ? '#9fe0c0' : b.c; { const gr = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.1, b.x, b.y, b.r * 1.05); gr.addColorStop(0, '#fff'); gr.addColorStop(0.28, c); gr.addColorStop(1, b.k === 'bomb' ? '#2a2445' : c); ctx.fillStyle = gr; } ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r * 0.86, b.r, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.12)'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(b.x - 4, b.y + b.r + 4); ctx.lineTo(b.x + 4, b.y + b.r + 4); ctx.lineTo(b.x, b.y + b.r - 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(b.x - b.r * 0.32, b.y - b.r * 0.38, b.r * 0.18, b.r * 0.28, -0.4, 0, 7); ctx.fill();
      if (b.k !== 'n') badge(ctx, b.k, b.x, b.y, b.r * 0.42); }
    for (const s of g.shots) { ctx.strokeStyle = 'rgba(53,45,92,' + (1 - s.t * 4) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 8 + s.t * 60, 0, 7); ctx.stroke(); }
    for (const f of g.fx) text(ctx, f.s, f.x, f.y - f.t * 50, 16, f.c, 'center', 900);
    if (api.held && (api.held.has('ArrowLeft') || api.held.has('ArrowRight') || api.held.has('ArrowUp') || api.held.has('ArrowDown') || api.held.has('KeyA') || api.held.has('KeyD'))) { ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g.cx, g.cy, 12, 0, 7); ctx.moveTo(g.cx - 18, g.cy); ctx.lineTo(g.cx + 18, g.cy); ctx.moveTo(g.cx, g.cy - 18); ctx.lineTo(g.cx, g.cy + 18); ctx.stroke(); }
    if (g.slow > 0) { ctx.fillStyle = 'rgba(191,230,255,.2)'; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.roundRect(10, 36, 96, 32, 16); ctx.fill(); ctx.beginPath(); ctx.roundRect(W - 86, 36, 76, 32, 16); ctx.fill();
    text(ctx, String(g.total || 0), 24, 60, 22, '#352d5c', 'left', 900); text(ctx, Math.max(0, Math.ceil(g.time)) + 's', W - 22, 60, 20, g.time < 8 ? '#e8536f' : '#352d5c', 'right', 900);
    { const tm = 45 + api.perk('time') * 4, f = clamp(g.time / tm, 0, 1); ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.fillRect(0, H - 30, W, 4); ctx.fillStyle = g.time < 8 ? '#e8536f' : '#3fb47a'; ctx.fillRect(0, H - 30, W * f, 4); } if (g.chain > 1) text(ctx, T('Chuỗi ×', 'Chain ×') + g.chain, W / 2, 58, 15, '#e8536f', 'center', 900); }
});
function shoot(g, x, y, api) { g.shots.push({ x, y, t: 0 }); let hit = null, bd = 1e9; for (const b of g.bs) { const d = Math.hypot((b.x - x) / 0.86, b.y - y); if (d < b.r * g.dart + 6 && d < bd) { bd = d; hit = b; } }
  if (!hit) { g.chain = Math.max(0, g.chain - 2); g.miss = (g.miss || 0) + 1; Hub.sound.tone(200, 0.04, 'square', 0.03); return; } hit.gone = true; const c = hit.k === 'gold' ? '#f2c14e' : hit.k === 'bomb' ? '#4a4170' : hit.c; api.P.burst(hit.x, hit.y, c, 14, 140, 200); api.P.ring(hit.x, hit.y, c, hit.r * 1.6);
  if (hit.k === 'bomb') { g.time -= 5; g.chain = 0; api.shake(8); Hub.vibrate(50); Hub.sound.tone(90, 0.3, 'sawtooth', 0.1); g.fx.push({ x: hit.x, y: hit.y, s: T('BÙM! -5s', 'BOOM! -5s'), t: 0, c: '#4a4170' }); return; }
  g.chain++; g.chainT = g.decay; g.best = Math.max(g.best, g.chain); const mult = 1 + Math.floor(g.chain / 5);
  let pts = (hit.k === 'gold' ? 50 : 10) * mult; if (hit.k === 'ice') { g.slow = 4; pts = 10; } if (hit.k === 'clock') { g.time += 4; g.fx.push({ x: hit.x, y: hit.y + 20, s: '+4s', t: 0, c: '#3fb47a' }); } if (hit.k === 'gold') { g.golds++; if (g.golds >= 20) Hub.unlock('gold20'); }
  g.score += pts; g.fx.push({ x: hit.x, y: hit.y, s: '+' + pts, t: 0, c: '#352d5c' }); Hub.sound.tone(500 + Math.min(g.chain, 30) * 25, 0.06, 'triangle', 0.08);
  if (g.chain >= 30) Hub.unlock('combo30'); const tot = g.score * (g.mode === 'sniper' ? 2 : 1); if (tot >= 1000) Hub.unlock('s1000'); if (tot >= 3000) Hub.unlock('s3000'); }

// Biểu tượng vẽ tay trên bóng đặc biệt
function badge(ctx, k, x, y, s) { ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (k === 'gold') { ctx.fillStyle = '#fff'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * 0.45 : s; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
  else if (k === 'bomb') { ctx.fillStyle = '#1f1a38'; ctx.beginPath(); ctx.arc(x, y + s * 0.15, s * 0.8, 0, 7); ctx.fill(); ctx.strokeStyle = '#f2b53c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + s * 0.4, y - s * 0.5); ctx.quadraticCurveTo(x + s * 0.7, y - s * 1.1, x + s, y - s * 0.9); ctx.stroke(); ctx.fillStyle = '#ff7a3c'; ctx.beginPath(); ctx.arc(x + s, y - s * 0.95, s * 0.2, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(x - s * 0.3, y - s * 0.1, s * 0.2, 0, 7); ctx.fill(); }
  else if (k === 'ice') { ctx.strokeStyle = '#2f7fc0'; ctx.lineWidth = 2.2; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s); ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); ctx.stroke(); } }
  else if (k === 'clock') { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2a8a5c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, s * 0.85, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 0.55); ctx.moveTo(x, y); ctx.lineTo(x + s * 0.4, y + s * 0.1); ctx.stroke(); }
  ctx.restore(); }
