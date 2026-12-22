// Nhảy Dù – rơi tự do xuyên qua các vòng, tránh chim và mây giông, bung dù càng muộn càng nhiều điểm rồi đáp trúng hồng tâm.
import { arcade, Hub, T, text, panel, bong, rand, clamp } from './arcade.js';
let W = 360; const H = 600, PY = 210, FALL = 300, CHUTE = 78;
function build(g) { g.rings = []; g.obs = []; let x = W / 2; for (let y = 700; y < g.depth - 500; y += rand(170, 250)) { x = clamp(x + rand(-110, 110), 50, W - 50); g.rings.push({ x, y, gold: Math.random() < 0.12, hit: 0 }); }
  const dens = g.mode === 'storm' ? 1.5 : 1; for (let y = 1100; y < g.depth - 600; y += rand(260, 420) / dens) { const k = Math.random() < (g.mode === 'storm' ? 0.45 : 0.2) ? 'storm' : 'bird'; g.obs.push({ k, x: rand(30, W - 30), y, vx: k === 'bird' ? (Math.random() < 0.5 ? -1 : 1) * rand(40, 80) * (1 + y / g.depth) : 0, ph: rand(0, 6) }); }
  g.target = rand(70, W - 70); }
arcade({
  wide: 900, resize(w) { W = w; }, /* [w20] sân rộng theo màn hình */
  perks: [['agile', '🦅', 'Lượn nhanh', 'Agile', 'Di chuyển ngang nhanh hơn', 'Faster sideways movement', 4, 40], ['magnet', '🧲', 'Vòng to', 'Big rings', 'Vòng dễ chui hơn', 'Rings are easier to pass', 3, 50], ['chute', '🪂', 'Dù tốt', 'Better chute', 'Bung muộn vẫn an toàn, lái dễ hơn', 'Safer late opening, better steering', 3, 70], ['alt', '⛰️', 'Bay cao hơn', 'Higher jump', 'Độ cao khởi đầu +15%', '+15% starting altitude', 4, 60]],
  coins: (s) => s / 18,
  goal: 150, live: (g) => Math.floor(g.score * (g.mode === 'storm' ? 1.5 : 1)), W, H, modes: [['normal', 'Trời quang', 'Clear sky'], ['storm', 'Giông bão', 'Storm']],
  sub: (m) => (m === 'storm' ? T('Gió giật, mây giông · điểm ×1.5', 'Gusts and thunderclouds · score ×1.5') : T('Kéo ngang để lượn · chạm nhanh để bung dù', 'Drag to steer · quick tap opens the chute')),
  init: (mode, api) => { const g = { mode, x: W / 2, vx: 0, y: 0, depth: Math.round(9000 * (1 + api.perk('alt') * 0.15)), chute: 0, nring: 0, combo: 0, best: 0, score: 0, stun: 0, fx: [], t: 0, gust: 0, gustT: 3, agile: 1 + api.perk('agile') * 0.12, ringW: 34 + api.perk('magnet') * 7, safe: 300 - api.perk('chute') * 40, steer: 1 + api.perk('chute') * 0.2, dragX: null, tdown: 0, landed: 0, hard: 0 }; build(g); return g; },
  down(x, y, g) { g.dragX = x; g.ox = x; g.tdown = g.t; g.moved = 0; },
  move(x, y, isDown, g) { if (!isDown || g.dragX == null) return; const dx = x - g.dragX; g.dragX = x; g.moved += Math.abs(dx); g.tx = clamp((g.tx ?? g.x) + dx * 1.15, 16, W - 16); },
  up(x, y, g, api) { if (g.dragX != null && g.moved < 10 && g.t - g.tdown < 0.3) openChute(g, api); g.dragX = null; },
  key(c, g, api) { if (c === 'Space' || c === 'Enter' || c === 'ArrowDown' || c === 'KeyS') openChute(g, api); },
  update(dt, g, api) { g.t += dt; for (const f of g.fx) f.t += dt; g.fx = g.fx.filter((f) => f.t < 1);
    if (g.landed) { g.landed += dt; if (g.landed > 1.6) finish(g, api); return; }
    const k = api.held, kd = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    if (g.mode === 'storm') { g.gustT -= dt; if (g.gustT < 0) { g.gustT = rand(2, 4); g.gust = rand(-1, 1) * 90; } } g.gust *= 1 - dt * 0.4;
    const hs = (g.chute ? 120 * g.steer : 240 * g.agile);
    if (g.stun > 0) { g.stun -= dt; g.tx = null; }
    else if (kd) { g.vx += kd * hs * 6 * dt; g.vx = clamp(g.vx, -hs, hs); g.tx = null; }
    else if (g.tx != null) { g.vx = clamp((g.tx - g.x) * 8, -hs * 1.2, hs * 1.2); }
    else g.vx *= 1 - dt * 4;
    g.x = clamp(g.x + (g.vx + g.gust * (g.chute ? 0.6 : 0.35)) * dt, 16, W - 16);
    let fall = FALL * (1 + Math.min(0.35, g.t / 120)); if (g.chute) { const age = g.t - g.chute; const cs = clamp((g.depth - g.y) / 6, CHUTE, 240); fall = age < 0.8 ? FALL + (cs - FALL) * (age / 0.8) : cs; }
    const py = g.y; g.y += fall * dt; const rem = g.depth - g.y;
    if (!g.chute) for (const r of g.rings) { if (!r.hit && py < r.y && g.y >= r.y) { if (Math.abs(g.x - r.x) < g.ringW * (r.gold ? 0.8 : 1)) { r.hit = 1; g.nring++; g.combo++; g.best = Math.max(g.best, g.combo); const pts = (r.gold ? 40 : 15) * (1 + Math.floor(g.combo / 4)); g.score += pts; g.fx.push({ x: r.x, y: PY - 30, s: '+' + pts, t: 0, c: r.gold ? '#f2a93c' : '#3fb47a' }); api.P.burst(r.x, PY, r.gold ? '#f2c14e' : '#5ad8d0', 10, 120, 160); Hub.sound.tone(600 + Math.min(g.combo, 20) * 30, 0.07, 'triangle', 0.07); if (g.nring >= 30) Hub.unlock('r30'); } else { r.hit = -1; g.combo = 0; } } }
    for (const o of g.obs) { if (o.k === 'bird') { o.x += o.vx * dt; if (o.x < 10 || o.x > W - 10) o.vx *= -1; } o.ph += dt * 6; const sy = o.y - g.y + PY;
      if (!o.done && g.stun <= 0 && Math.abs(sy - PY) < (o.k === 'storm' ? 26 : 16) && Math.abs(o.x - g.x) < (o.k === 'storm' ? 42 : 20)) { o.done = 1; g.stun = 0.7; g.combo = 0; g.vx = (g.x > o.x ? 1 : -1) * 160; g.score = Math.max(0, g.score - 20); api.shake(6); Hub.vibrate(40); Hub.sound.tone(o.k === 'storm' ? 90 : 220, 0.2, 'sawtooth', 0.07); g.fx.push({ x: g.x, y: PY - 40, s: '-20', t: 0, c: '#e8536f' }); } }
    if (rem <= 0) { g.y = g.depth; g.landed = 0.01; land(g, api); } },
  idle(dt, g) { g.t += dt; g.x = W / 2 + Math.sin(g.t) * 40; },
  draw(ctx, g, api) { const f = clamp(g.y / g.depth, 0, 1), bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, mix('#bfe3ff', '#8ec8f0', f)); bg.addColorStop(1, mix('#e8f6ff', '#d8f0d4', f)); ctx.fillStyle = g.mode === 'storm' ? '#b9c3d6' : bg; ctx.fillRect(0, 0, W, H);
    // mây 2 lớp thị sai: lớp xa mờ nhỏ, lớp gần to phồng
    for (let L = 0; L < 2; L++) { const sp = L ? 0.55 : 0.2, sz = L ? 1 : 0.6; ctx.fillStyle = g.mode === 'storm' ? (L ? 'rgba(150,158,182,.75)' : 'rgba(170,178,200,.5)') : (L ? 'rgba(255,255,255,.88)' : 'rgba(255,255,255,.5)');
      for (let k = 0; k < 5; k++) { const cy = ((k * 211 + L * 97 - g.y * sp) % (H + 140) + H + 140) % (H + 140) - 70, cx = (k * 137 + L * 61) % (W + 40) - 20; puff(ctx, cx, cy, sz); } }
    if (!g.chute && api.state === 'run' && !Hub.reducedMotion) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let k = 0; k < 9; k++) { const lx = (k * 47 + 13) % W, ly = ((k * 173 - g.y * 1.4) % H + H) % H; ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + 26); } ctx.stroke(); }
    const gy = g.depth - g.y + PY; if (gy < H + 40) { ctx.fillStyle = '#9fd08a'; ctx.fillRect(0, gy + 10, W, H); ctx.fillStyle = '#86bd70'; ctx.fillRect(0, gy + 10, W, 6); for (const [r, c] of [[46, '#fff'], [34, '#e8536f'], [22, '#fff'], [10, '#e8536f']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(g.target, gy + 26, r, r * 0.3, 0, 0, 7); ctx.fill(); } }
    for (const r of g.rings) { const sy = r.y - g.y + PY; if (sy < -40 || sy > H + 40) continue; const w = g.ringW * (r.gold ? 0.8 : 1); ctx.strokeStyle = r.hit === 1 ? 'rgba(63,180,122,.35)' : r.hit === -1 ? 'rgba(154,160,181,.4)' : r.gold ? '#f2c14e' : '#5ad8d0'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(r.x, sy, w, 10, 0, 0, 7); ctx.stroke(); if (!r.hit) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(r.x, sy - 2, w - 1, 8, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); if (r.gold) { ctx.globalAlpha = 0.3 + 0.3 * Math.sin(api.t * 6 + r.y); ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 12; ctx.beginPath(); ctx.ellipse(r.x, sy, w + 3, 13, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; } } }
    for (const o of g.obs) { const sy = o.y - g.y + PY; if (sy < -40 || sy > H + 40) continue; if (o.k === 'storm') { ctx.fillStyle = '#6b6f86'; ctx.beginPath(); ctx.ellipse(o.x, sy, 44, 20, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#7d819a'; ctx.beginPath(); ctx.ellipse(o.x - 18, sy - 8, 22, 14, 0, 0, 7); ctx.ellipse(o.x + 14, sy - 10, 18, 12, 0, 0, 7); ctx.fill(); if ((o.ph | 0) % 4 === 0) bolt(ctx, o.x, sy + 18, 12); } else bird(ctx, o.x, sy, o.vx > 0 ? 1 : -1, o.ph || api.t * 8); }
    const py = g.landed ? gy + 4 : PY; if (g.chute) { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(g.x, py - 50, 34, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(g.x, py - 50, 34, Math.PI * 1.33, Math.PI * 1.66); ctx.lineTo(g.x, py - 50); ctx.fill(); ctx.strokeStyle = '#6b6490'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(g.x - 34, py - 50); ctx.lineTo(g.x, py - 6); ctx.lineTo(g.x + 34, py - 50); ctx.stroke(); }
    bong(ctx, g.x, py, 13, { rot: g.stun > 0 ? g.t * 12 : g.chute ? 0 : clamp(g.vx / 600, -0.5, 0.5), sq: g.chute ? 0 : 0.08 });
    for (const fx of g.fx) text(ctx, fx.s, fx.x, fx.y - fx.t * 40, 15, fx.c, 'center', 900);
    const rem = Math.max(0, g.depth - g.y), m = Math.round(rem / 3), danger = !g.chute && rem < g.safe + 250;
    panel(ctx, 0, 0, W, 40, 0, 'rgba(255,255,255,.75)'); text(ctx, String(Math.floor(g.score * (g.mode === 'storm' ? 1.5 : 1))), 14, 28, 18, '#352d5c', 'left', 900); text(ctx, m + ' m', W - 14, 28, 18, danger ? '#e8536f' : '#352d5c', 'right', 900); if (g.combo > 1) text(ctx, '×' + g.combo, W / 2, 28, 15, '#3fb47a', 'center', 900);
    if (!g.chute && api.state === 'run') { const hint = rem < g.safe + 900; if (hint) { panel(ctx, W / 2 - 92, H - 70, 184, 40, 20, danger ? '#e8536f' : '#7b68c8'); text(ctx, T('Chạm nhanh: bung dù', 'Tap: open chute'), W / 2, H - 44, 14, '#fff', 'center', 900); } } }
});
function openChute(g, api) { if (g.chute || g.landed) return; g.chute = g.t; const rem = g.depth - g.y; g.openRem = rem; Hub.sound.tone(300, 0.2, 'triangle', 0.08); api.P.burst(g.x, PY - 40, '#e8536f', 10, 80, 120);
  if (rem < g.safe) { g.fx.push({ x: g.x, y: PY - 60, s: T('Muộn quá!', 'Too late!'), t: 0, c: '#e8536f' }); } else { const late = Math.max(0, Math.round((1 - (rem - g.safe) / 1500) * 120)); g.lateB = late; if (late > 0) g.fx.push({ x: g.x, y: PY - 60, s: T('Bung muộn +', 'Late open +') + late, t: 0, c: '#7b68c8' }); if (rem < g.safe + 120) Hub.unlock('low'); } }
function land(g, api) { const d = Math.abs(g.x - g.target), safe = g.chute && g.openRem >= g.safe; g.hard = !safe; api.shake(safe ? 2 : 10);
  if (safe) { g.score += g.lateB || 0; const b = d < 10 ? 150 : d < 22 ? 90 : d < 34 ? 50 : d < 46 ? 20 : 0; g.landB = b; g.score += b; if (d < 10) Hub.unlock('bull'); Hub.sound.tone(b >= 150 ? 990 : 660, 0.2, 'triangle', 0.08); g.fx.push({ x: g.x, y: PY - 40, s: b >= 150 ? T('Hồng tâm! +150', 'Bullseye! +150') : '+' + b, t: 0, c: '#e8536f' }); }
  else { g.score = Math.floor(g.score * 0.5); Hub.vibrate(80); Hub.sound.tone(100, 0.4, 'sawtooth', 0.1); g.fx.push({ x: g.x, y: PY - 40, s: T('Đáp mạnh! ×0.5', 'Hard landing! ×0.5'), t: 0, c: '#e8536f' }); } }
function finish(g, api) { const tot = Math.floor(g.score * (g.mode === 'storm' ? 1.5 : 1)); api.end(tot, { title: g.hard ? T('Đáp hơi mạnh…', 'Rough landing…') : T('Hạ cánh an toàn!', 'Safe landing!'), lines: [T('Vòng: ', 'Rings: ') + g.nring + ' · ' + T('chuỗi ', 'best chain ') + g.best, g.hard ? T('Bung dù quá muộn', 'Chute opened too late') : T('Điểm đáp: ', 'Landing: ') + (g.landB || 0) + ' · ' + T('bung muộn ', 'late open ') + (g.lateB || 0)] }); }
function puff(ctx, x, y, s) { ctx.beginPath(); ctx.arc(x - 26 * s, y + 4 * s, 14 * s, 0, 7); ctx.arc(x - 8 * s, y - 6 * s, 20 * s, 0, 7); ctx.arc(x + 16 * s, y - 2 * s, 17 * s, 0, 7); ctx.arc(x + 32 * s, y + 6 * s, 11 * s, 0, 7); ctx.rect(x - 26 * s, y + 4 * s, 58 * s, 13 * s); ctx.fill(); }
const MIXC = new Map();
function mix(a, b, f) { f = Math.round(f * 40) / 40; const key = a + b + f; let v = MIXC.get(key); if (v) return v; const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); v = 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(',') + ')'; MIXC.set(key, v); return v; }

// Chim và tia sét vẽ tay
function bird(ctx, x, y, d, ph) { const f = Math.sin(ph * 1.6) * 7; ctx.fillStyle = '#4a4170'; ctx.beginPath(); ctx.ellipse(x, y, 11, 6.5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + d * 10, y - 3, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2b53c'; ctx.beginPath(); ctx.moveTo(x + d * 14, y - 4); ctx.lineTo(x + d * 20, y - 2); ctx.lineTo(x + d * 14, y); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + d * 11.5, y - 4.5, 1.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#6a5fa0'; ctx.beginPath(); ctx.moveTo(x - d * 3, y - 2); ctx.quadraticCurveTo(x - d * 6, y - 14 - f, x - d * 16, y - 10 - f); ctx.quadraticCurveTo(x - d * 8, y - 4, x + d * 4, y); ctx.fill();
  ctx.fillStyle = '#4a4170'; ctx.beginPath(); ctx.moveTo(x - d * 10, y); ctx.lineTo(x - d * 18, y - 3); ctx.lineTo(x - d * 17, y + 4); ctx.fill(); }
function bolt(ctx, x, y, s) { ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#c9901c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + s * 0.2, y - s); ctx.lineTo(x - s * 0.45, y + s * 0.1); ctx.lineTo(x - s * 0.02, y + s * 0.1); ctx.lineTo(x - s * 0.25, y + s); ctx.lineTo(x + s * 0.5, y - s * 0.15); ctx.lineTo(x + s * 0.05, y - s * 0.15); ctx.closePath(); ctx.fill(); ctx.stroke(); }
