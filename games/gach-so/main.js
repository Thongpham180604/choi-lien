// Phá Gạch Số – ngắm rồi bắn cả loạt bóng. Mỗi khối có số lần chạm cần để vỡ; khối tụt xuống mỗi lượt. Nhặt vòng ⊕ để thêm bóng.
import { arcade, Hub, T, text, panel, rand } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
let W = 360, H = 600, TOP = 70, FLOOR = 0; const COLS = 7, CS = W / COLS, ROWS = 9, BR = 6, SPD = 620;
// [w20] sân cao hơn trên điện thoại dài: lưới gạch dời xuống giữa, chừa khoảng thở trên/dưới
function relay() { TOP = 70 + Math.round((H - 600) * 0.45); FLOOR = TOP + ROWS * CS; }
relay();
function addRow(g) { g.turn++; const n = g.turn, row = []; const dk = g.k || 1, k = 2 + Math.floor(Math.random() * Math.min(dk > 1.2 ? 5 : 4, 1 + n * dk / 8)); const cells = [...Array(COLS).keys()].sort(() => Math.random() - 0.5).slice(0, k + 1);
  cells.forEach((c, i) => { if (i === 0) { if (dk < 1.5 || n % 4) g.items.push({ c, r: 0 }); } else g.blk.push({ c, r: 0, hp: Math.max(1, Math.round((Math.random() < 0.2 * dk ? n * 2 : n) * (dk < 1 ? 0.75 : dk > 1.2 ? 1 + (dk - 1) * 0.6 : 1))), t: 0 }); });
  if (n % 10 === 0) g.blk.push({ c: cells.length < COLS ? [...Array(COLS).keys()].find((c) => !cells.includes(c)) : 0, r: 0, hp: n * 3, t: 0 }); }
function shiftDown(g, api) { for (const b of g.blk) b.r++; for (const it of g.items) it.r++; g.items = g.items.filter((i) => i.r < ROWS); addRow(g); if (g.blk.some((b) => b.r >= ROWS - 1)) { if (g.turn >= 50) Hub.unlock('t50'); if (g.turn >= 100) Hub.unlock('t100'); return api.end(g.turn - 1, { title: T('Khối gạch chạm đáy!', 'The blocks reached the bottom!'), lines: [T('Số bóng: ', 'Balls: ') + g.n] }); } }
function launch(g) { if (g.phase !== 'aim') return; g.vol = 0; Hub.sound.tone(520, 0.06, 'triangle', 0.08); g.phase = 'fire'; g.queue = g.n; g.fireT = 0; g.first = null; g.fast = 0; }
const aim = (g, x, y) => { g.ang = Math.max(0.12, Math.min(Math.PI - 0.12, Math.atan2(g.sx === undefined ? 0 : FLOOR - y, x - g.sx))); };
arcade({
  modes: DIFF, defMode: 'default',
  W, H, fluid: { minH: 600, maxW: 360, maxH: 780 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); }, live: (g) => g.turn - 1,
  perks: [['ball', '⚪', 'Thêm bóng', 'Extra ball', 'Bắt đầu với thêm 1 bóng', 'Start with 1 more ball', 4, 70], ['bonus', '➕', 'Bóng thưởng', 'Bonus balls', 'Thỉnh thoảng nhặt được 2 bóng', 'Pickups sometimes give 2 balls', 3, 80]],
  coins: (score) => score * 1.5,
  sub: () => T('Kéo để ngắm, thả để bắn · ← → và Space', 'Drag to aim, release to fire · ← → and Space'),
  init(mode, api) { const g = { k: DK[mode] || 1, dk: mode, dbl: api.perk('bonus') * 0.12, blk: [], items: [], balls: [], n: 1 + api.perk('ball'), turn: 0, sx: W / 2, ang: Math.PI / 2, phase: 'aim', queue: 0, fireT: 0, first: null, aiming: false, fast: 0, broke: 0 }; addRow(g); for (const b of g.blk) b.r = 1; for (const i of g.items) i.r = 1; addRow(g); return g; },
  update(dt, g, api) {
    if (api.held.has('ArrowLeft')) g.ang = Math.min(Math.PI - 0.12, g.ang + dt * 1.5); if (api.held.has('ArrowRight')) g.ang = Math.max(0.12, g.ang - dt * 1.5);
    // [w21] Khó/Siêu khó: đồng hồ ngắm 10 s / 6 s – hết giờ tự bắn
    const lim = g.dk === 'expert' ? 6 : g.dk === 'hard' ? 10 : 0; if (lim && g.phase === 'aim') { if (g.lastPh !== 'aim') g.aimT = lim; g.aimT -= dt; if (g.aimT <= 0) { g.aimT = 0; launch(g); } } g.lastPh = g.phase;
    if (g.phase !== 'fire') return;
    g.fast += dt; const steps = g.fast > 6 ? 3 : g.fast > 3 ? 2 : 1;
    for (let s = 0; s < steps; s++) step(dt, g, api);
  },
  down(x, y, g) { if (g.phase === 'aim') { g.aiming = true; aim(g, x, y); } },
  move(x, y, d, g, api) { if (api.state === 'run' && g.phase === 'aim' && y < FLOOR - 4) aim(g, x, y); },
  up(x, y, g) { if (g.aiming) { g.aiming = false; if (y < FLOOR) launch(g); } },
  key(c, g) { if (c === 'Space' || c === 'ArrowUp') launch(g); },
  draw(ctx, g, api) {
    ctx.fillStyle = '#251f3d'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#2f2850'; ctx.fillRect(0, TOP, W, FLOOR - TOP); ctx.strokeStyle = 'rgba(255,255,255,.035)'; ctx.lineWidth = 1; ctx.beginPath(); for (let c = 1; c < COLS; c++) { ctx.moveTo(c * CS, TOP); ctx.lineTo(c * CS, FLOOR); } for (let r = 1; r < ROWS; r++) { ctx.moveTo(0, TOP + r * CS); ctx.lineTo(W, TOP + r * CS); } ctx.stroke(); ctx.fillStyle = 'rgba(201,184,255,.35)'; ctx.fillRect(0, FLOOR - 1, W, 2);
    for (const b of g.blk) { const x = b.c * CS + 3, y = TOP + b.r * CS + 3, f = Math.min(1, b.hp / Math.max(1, g.turn * 1.6)), hue = 190 - f * 200, sc = 1 + Math.max(0, b.t) * 0.35, danger = b.r >= ROWS - 3; ctx.save(); ctx.translate(x + CS / 2 - 3, y + CS / 2 - 3); ctx.scale(sc, sc);
      const s0 = CS - 6, col = 'hsl(' + ((hue + 360) % 360) + ',72%,62%)', dk = 'hsl(' + ((hue + 360) % 360) + ',60%,42%)'; ctx.fillStyle = dk; ctx.beginPath(); ctx.roundRect(-s0 / 2, -s0 / 2 + 3, s0, s0, 9); ctx.fill(); ctx.fillStyle = b.t > 0 ? '#fff' : col; ctx.beginPath(); ctx.roundRect(-s0 / 2, -s0 / 2, s0, s0 - 2, 9); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.roundRect(-s0 / 2 + 4, -s0 / 2 + 3, s0 - 8, s0 * 0.28, 6); ctx.fill(); if (danger) { ctx.strokeStyle = 'rgba(255,90,110,' + (0.5 + Math.sin(api.t * 8) * 0.4) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(-s0 / 2, -s0 / 2, s0, s0 - 2, 9); ctx.stroke(); } ctx.restore(); text(ctx, String(b.hp), x + CS / 2 - 3, y + CS / 2 + 3, b.hp > 99 ? 14 : 17, '#fff', 'center', 900); }
    ctx.fillStyle = 'rgba(232,83,111,.18)'; ctx.fillRect(0, TOP + (ROWS - 1) * CS, W, 2);
    for (const it of g.items) { const x = it.c * CS + CS / 2, y = TOP + it.r * CS + CS / 2, p = 1 + Math.sin(api.t * 6) * 0.1; ctx.strokeStyle = '#5ad8d0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 12 * p, 0, 7); ctx.stroke(); text(ctx, '+', x, y + 6, 18, '#5ad8d0', 'center', 900); }
    if (g.phase === 'aim' && api.state === 'run') { let x = g.sx, y = FLOOR - BR, vx = Math.cos(g.ang), vy = -Math.sin(g.ang); ctx.fillStyle = '#fff'; for (let k = 0; k < 28; k++) { x += vx * 14; y += vy * 14; if (x < BR || x > W - BR) vx = -vx; if (y < TOP) break; ctx.globalAlpha = 0.7 - k * 0.022; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
    for (const b of g.balls) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(b.x - b.vx * 0.012, b.y - b.vy * 0.012, BR * 0.9, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 7); ctx.fill(); }
    if (g.phase !== 'fire' || g.queue > 0) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(g.sx, FLOOR - BR, BR + 1, 0, 7); ctx.fill(); text(ctx, '×' + (g.phase === 'fire' ? g.queue : g.n), g.sx, FLOOR + 22, 13, '#f2c14e', 'center', 900); }
    if (g.first != null) { ctx.fillStyle = 'rgba(242,193,78,.5)'; ctx.beginPath(); ctx.arc(g.first, FLOOR - BR, BR, 0, 7); ctx.fill(); }
    text(ctx, T('Lượt ', 'Turn ') + g.turn, 16, TOP - 28, 20, '#fff', 'left', 900); text(ctx, '● ' + g.n, W - 16, TOP - 28, 18, '#f2c14e', 'right', 900); if (g.aimT > 0 && g.phase === 'aim') text(ctx, '⏱ ' + Math.ceil(g.aimT), W / 2, TOP - 28, 18, g.aimT < 3 ? '#ff7a93' : '#fff', 'center', 900);
    if (g.phase === 'fire' && g.fast > 3) text(ctx, '⏩', W / 2, TOP - 28, 18, '#c9b8ff', 'center', 900);
  }
});
function step(dt, g, api) {
  if (g.queue > 0) { g.fireT -= dt; if (g.fireT <= 0) { g.balls.push({ x: g.sx, y: FLOOR - BR, vx: Math.cos(g.ang) * SPD, vy: -Math.sin(g.ang) * SPD }); g.queue--; g.fireT = 0.07; } }
  for (const b of g.balls) { const n = 3; for (let k = 0; k < n; k++) { b.x += b.vx * dt / n; b.y += b.vy * dt / n;
    if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); } if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx); } if (b.y < TOP + BR) { b.y = TOP + BR; b.vy = Math.abs(b.vy); }
    if (Math.abs(b.vy) < 40) b.vy = b.vy < 0 ? -60 : 60;
    for (const bl of g.blk) { if (bl.hp <= 0) continue; const x0 = bl.c * CS + 2, y0 = TOP + bl.r * CS + 2, x1 = x0 + CS - 4, y1 = y0 + CS - 4; const nx = Math.max(x0, Math.min(b.x, x1)), ny = Math.max(y0, Math.min(b.y, y1)), dx = b.x - nx, dy = b.y - ny;
      if (dx * dx + dy * dy < BR * BR) { if (Math.abs(dx) > Math.abs(dy)) { b.vx = Math.sign(dx || -b.vx) * Math.abs(b.vx); b.x = nx + Math.sign(dx || -b.vx) * BR; } else { b.vy = Math.sign(dy || -b.vy) * Math.abs(b.vy); b.y = ny + Math.sign(dy || -b.vy) * BR; }
        bl.hp--; bl.t = 0.12; Hub.sound.tone(300 + Math.min(600, bl.hp * 8), 0.02, 'square', 0.03); if (bl.hp <= 0) { g.broke++; api.P.burst(x0 + CS / 2, y0 + CS / 2, '#c9b8ff', 10, 120, 200); if (g.broke >= 100) Hub.unlock('b100'); if (g.broke >= 500) Hub.unlock('b500'); g.vol = (g.vol || 0) + 1; if (g.vol >= 8) Hub.unlock('turn8'); if (g.vol >= 3) api.P.text(x0 + CS / 2, y0, '×' + g.vol, '#f2c14e'); api.shake(Math.min(5, 1 + g.vol * 0.5)); } break; } }
    for (const it of g.items) if (!it.got && Math.hypot(b.x - (it.c * CS + CS / 2), b.y - (TOP + it.r * CS + CS / 2)) < 16) { it.got = true; g.n += Math.random() < (g.dbl || 0) ? 2 : 1; api.P.text(b.x, b.y - 10, '+1', '#5ad8d0'); Hub.sound.tone(880, 0.05, 'triangle', 0.1); if (g.n >= 50) Hub.unlock('n50'); }
    if (b.y > FLOOR - BR && b.vy > 0) { b.done = true; if (g.first == null) g.first = b.x; break; } } }
  for (const bl of g.blk) bl.t -= dt; g.blk = g.blk.filter((b) => b.hp > 0); g.items = g.items.filter((i) => !i.got);
  g.balls = g.balls.filter((b) => !b.done);
  if (g.queue <= 0 && !g.balls.length) { g.sx = Math.max(BR, Math.min(W - BR, g.first ?? g.sx)); g.first = null; g.phase = 'aim'; shiftDown(g, api); }
}
