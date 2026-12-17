// Bắn Bong Bóng – ngắm và bắn bong bóng, ghép 3 quả cùng màu trở lên để nổ. Quả treo lơ lửng sẽ rơi theo. Dọn sạch để qua màn!
import { arcade, Hub, T, text, panel, rand, pick, bong } from './arcade.js';
const W = 360, H = 600, R = 17, D = R * 2, COLS = 10, OX = (W - COLS * D) / 2, TOP = 60, RH = R * 1.74, MAXR = 15, SY = H - 60;
const COL = ['#e8536f', '#4a8fe0', '#f2c14e', '#3fb47a', '#7b68c8', '#f29c3c'];
const odd = (g, r) => (r + g.par) % 2 === 1, ncol = (g, r) => (odd(g, r) ? COLS - 1 : COLS);
const cx = (g, r, c) => OX + R + c * D + (odd(g, r) ? R : 0), cy = (r) => TOP + R + r * RH;
function nbs(g, r, c) { const o = [[r, c - 1], [r, c + 1]], d = odd(g, r) ? [0, 1] : [-1, 0]; for (const dr of [-1, 1]) for (const dc of d) o.push([r + dr, c + dc]); return o.filter(([a, b]) => a >= 0 && a < MAXR && b >= 0 && b < ncol(g, a)); }
function newRow(g, nc) { const row = []; for (let c = 0; c < COLS; c++) row.push(Math.floor(Math.random() * nc)); return row; }
function present(g) { const s = new Set(); g.b.forEach((row) => row.forEach((v) => v >= 0 && s.add(v))); return [...s]; }
function nextColor(g) { const p = present(g); return p.length ? pick(p) : Math.floor(Math.random() * g.nc); }
function setup(g) { g.par = 0; g.b = []; for (let r = 0; r < MAXR; r++) { const row = new Array(COLS).fill(-1); if (r < 5 + Math.min(3, g.level)) { for (let c = 0; c < COLS; c++) row[c] = Math.floor(Math.random() * g.nc); } g.b.push(row); } for (let r = 0; r < MAXR; r++) if (odd(g, r)) g.b[r][COLS - 1] = -1; g.cur = nextColor(g); g.nxt = nextColor(g); g.miss = 0; }
function pushRow(g) { g.b.pop(); g.par = 1 - g.par; const row = newRow(g, g.nc); if (odd(g, 0)) row[COLS - 1] = -1; g.b.unshift(row); for (let r = 0; r < MAXR; r++) if (odd(g, r)) g.b[r][COLS - 1] = -1; }
function snap(g, x, y) { let best = null, bd = 1e9; for (let r = 0; r < MAXR; r++) for (let c = 0; c < ncol(g, r); c++) { if (g.b[r][c] >= 0) continue; if (r > 0 && !nbs(g, r, c).some(([a, b]) => g.b[a][b] >= 0)) continue; const d = Math.hypot(x - cx(g, r, c), y - cy(r)); if (d < bd) { bd = d; best = [r, c]; } } return best; }
function settle(g, api, r, c) {
  g.b[r][c] = g.shot.c; const col = g.shot.c, grp = [[r, c]], seen = new Set([r + ',' + c]);
  for (let i = 0; i < grp.length; i++) for (const [a, b] of nbs(g, ...grp[i])) if (!seen.has(a + ',' + b) && g.b[a][b] === col) { seen.add(a + ',' + b); grp.push([a, b]); }
  if (grp.length >= 3) {
    for (const [a, b] of grp) { g.b[a][b] = -1; api.P.burst(cx(g, a, b), cy(a), COL[col], 6, 110, 200); }
    const keep = new Set(), st = []; for (let c2 = 0; c2 < COLS; c2++) if (g.b[0][c2] >= 0) { keep.add('0,' + c2); st.push([0, c2]); }
    while (st.length) { const [a, b] = st.pop(); for (const [x, y] of nbs(g, a, b)) if (g.b[x][y] >= 0 && !keep.has(x + ',' + y)) { keep.add(x + ',' + y); st.push([x, y]); } }
    let drop = 0; for (let a = 0; a < MAXR; a++) for (let b = 0; b < COLS; b++) if (g.b[a][b] >= 0 && !keep.has(a + ',' + b)) { g.fall.push({ x: cx(g, a, b), y: cy(a), vx: rand(-60, 60), vy: rand(-80, 0), c: g.b[a][b] }); g.b[a][b] = -1; drop++; }
    const pts = grp.length * 10 + drop * 20 + (drop >= 5 ? 100 : 0); g.score += pts; api.P.text(cx(g, r, c), cy(r) - 10, '+' + pts, '#352d5c');
    Hub.sound.tone(520 + Math.min(10, grp.length + drop) * 40, 0.1, 'triangle', 0.14); if (drop >= 8) Hub.unlock('avalanche'); if (grp.length + drop >= 15) Hub.unlock('big');
  } else { g.miss++; Hub.sound.tone(330, 0.05, 'sine', 0.08); if (g.miss >= Math.max(3, 6 - Math.floor(g.level / 2))) { g.miss = 0; pushRow(g); api.shake(4); } }
  g.shot = null;
  if (!present(g).length) { g.score += 500; g.level++; api.P.text(W / 2, H / 2, T('Sạch bàn! +500', 'Cleared! +500'), '#3fb47a'); Hub.sound.play('win'); if (g.level >= 3) Hub.unlock('lv3'); if (g.level >= 6) Hub.unlock('lv6'); g.nc = Math.min(6, 3 + g.level); setup(g); return; }
  for (let a = 0; a < MAXR; a++) for (let b = 0; b < COLS; b++) if (g.b[a][b] >= 0 && cy(a) + R > SY - D - 4) return api.end(g.score, { title: T('Bong bóng chạm đáy!', 'The bubbles reached the bottom!'), lines: [T('Màn ', 'Level ') + (g.level + 1)] });
  g.cur = g.nxt; if (!present(g).includes(g.cur)) g.cur = nextColor(g); g.nxt = nextColor(g);
}
function shoot(g) { if (g.shot) return; g.shot = { x: W / 2, y: SY, vx: Math.cos(g.ang) * 900, vy: -Math.sin(g.ang) * 900, c: g.cur }; Hub.sound.tone(700, 0.04, 'sine', 0.08); }
const aimAt = (g, x, y) => { g.ang = Math.max(0.17, Math.min(Math.PI - 0.17, Math.atan2(SY - y, x - W / 2))); };
function ball(ctx, x, y, c, r = R - 1) { ctx.fillStyle = COL[c]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.32, 0, 7); ctx.fill(); }
arcade({
  W, H,
  sub: () => T('Kéo để ngắm, thả để bắn · ← → và Space', 'Drag to aim, release to shoot · ← → and Space'),
  init() { const g = { level: 0, nc: 4, score: 0, ang: Math.PI / 2, shot: null, fall: [], aiming: false }; setup(g); return g; },
  update(dt, g, api) {
    if (api.held.has('ArrowLeft')) g.ang = Math.min(Math.PI - 0.17, g.ang + dt * 1.6); if (api.held.has('ArrowRight')) g.ang = Math.max(0.17, g.ang - dt * 1.6);
    for (const f of g.fall) { f.vy += 1200 * dt; f.x += f.vx * dt; f.y += f.vy * dt; } g.fall = g.fall.filter((f) => f.y < H + 30);
    const s = g.shot; if (!s) return;
    for (let k = 0; k < 6; k++) { s.x += s.vx * dt / 6; s.y += s.vy * dt / 6; if (s.x < OX + R) { s.x = OX + R; s.vx = Math.abs(s.vx); } if (s.x > W - OX - R) { s.x = W - OX - R; s.vx = -Math.abs(s.vx); }
      let hit = s.y <= TOP + R; if (!hit) for (let r = 0; r < MAXR && !hit; r++) for (let c = 0; c < COLS; c++) if (g.b[r][c] >= 0 && Math.hypot(s.x - cx(g, r, c), s.y - cy(r)) < D - 6) { hit = true; break; }
      if (hit) { const p = snap(g, s.x, s.y); if (p) settle(g, api, p[0], p[1]); else g.shot = null; return; } }
  },
  down(x, y, g) { g.aiming = true; aimAt(g, x, y); },
  move(x, y, d, g, api) { if (api.state === 'run' && y < SY - 10) aimAt(g, x, y); },
  up(x, y, g) { if (g.aiming) { g.aiming = false; if (y < SY + 20) shoot(g); } },
  key(c, g) { if (c === 'Space' || c === 'ArrowUp') shoot(g); },
  draw(ctx, g, api) {
    ctx.fillStyle = '#f3eefb'; ctx.fillRect(0, 0, W, H); panel(ctx, OX - 4, TOP - 4, COLS * D + 8, SY - TOP - 20, 14, '#fff');
    ctx.strokeStyle = 'rgba(232,83,111,.35)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(OX, SY - D); ctx.lineTo(W - OX, SY - D); ctx.stroke(); ctx.setLineDash([]);
    for (let r = 0; r < MAXR; r++) for (let c = 0; c < COLS; c++) if (g.b[r][c] >= 0) ball(ctx, cx(g, r, c), cy(r), g.b[r][c]);
    for (const f of g.fall) ball(ctx, f.x, f.y, f.c);
    if (api.state === 'run' && !g.shot) { // đường ngắm có một lần bật tường
      let x = W / 2, y = SY, vx = Math.cos(g.ang), vy = -Math.sin(g.ang); ctx.fillStyle = COL[g.cur];
      for (let k = 0; k < 34; k++) { x += vx * 14; y += vy * 14; if (x < OX + R || x > W - OX - R) vx = -vx; if (y < TOP) break; ctx.globalAlpha = 0.6 - k * 0.015; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
    if (g.shot) ball(ctx, g.shot.x, g.shot.y, g.shot.c); else ball(ctx, W / 2, SY, g.cur);
    ball(ctx, W / 2 + 56, SY + 18, g.nxt, 11); text(ctx, T('tiếp', 'next'), W / 2 + 56, SY + 44, 10, '#655e85', 'center', 700);
    bong(ctx, W / 2 - 60, SY + 16, 18, { look: Math.cos(g.ang) * 2 });
    text(ctx, String(g.score), 20, 40, 26, '#352d5c', 'left', 900); text(ctx, T('Màn ', 'Level ') + (g.level + 1), W - 20, 40, 16, '#6c58bf', 'right', 900);
    const lim = Math.max(3, 6 - Math.floor(g.level / 2)); for (let k = 0; k < lim; k++) { ctx.fillStyle = k < g.miss ? '#e8536f' : '#d8cdef'; ctx.beginPath(); ctx.arc(W / 2 - (lim - 1) * 7 + k * 14, 36, 4.5, 0, 7); ctx.fill(); }
  }
});
