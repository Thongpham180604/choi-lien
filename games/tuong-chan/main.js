// Tường Chắn – đưa quân sang bờ bên kia trước đối thủ. Mỗi lượt đi quân hoặc đặt một bức tường để chặn đường (không được chặn kín).
import { boardGame, Hub, T, text } from './board.js';
import { piece, dot } from './grid.js';
let BG = null; // nền chuyển sắc dựng một lần
const N = 7, G = N - 1, CS = 44, W = 360, OX = (W - N * CS) / 2, OY = 58, H = OY + N * CS + 58, WALLS = 6;
const gi = (gx, gy) => gy * G + gx;
function blocked(s, x, y, dx, dy) {
  const hw = (gx, gy) => gx >= 0 && gx < G && gy >= 0 && gy < G && s.h[gi(gx, gy)];
  const vw = (gx, gy) => gx >= 0 && gx < G && gy >= 0 && gy < G && s.v[gi(gx, gy)];
  if (dy === -1) return hw(x, y - 1) || hw(x - 1, y - 1);
  if (dy === 1) return hw(x, y) || hw(x - 1, y);
  if (dx === -1) return vw(x - 1, y) || vw(x - 1, y - 1);
  return vw(x, y) || vw(x, y - 1);
}
const D4 = [[0, -1], [0, 1], [-1, 0], [1, 0]], inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
function dist(s, p) { const goal = p === 1 ? 0 : N - 1, st = s.q[p - 1], seen = new Int8Array(N * N).fill(-1); seen[st] = 0; const qu = [st];
  for (let h = 0; h < qu.length; h++) { const c = qu[h], x = c % N, y = (c / N) | 0; if (y === goal) return seen[c]; for (const [dx, dy] of D4) { const a = x + dx, b = y + dy; if (!inb(a, b) || blocked(s, x, y, dx, dy)) continue; const j = b * N + a; if (seen[j] < 0) { seen[j] = seen[c] + 1; qu.push(j); } } }
  return 99; }
function pawnMoves(s) { const p = s.p, me = s.q[p - 1], op = s.q[2 - p], x = me % N, y = (me / N) | 0, o = [];
  for (const [dx, dy] of D4) { const a = x + dx, b = y + dy; if (!inb(a, b) || blocked(s, x, y, dx, dy)) continue; const j = b * N + a;
    if (j !== op) { o.push(['m', j]); continue; }
    if (inb(a + dx, b + dy) && !blocked(s, a, b, dx, dy)) { o.push(['m', (b + dy) * N + a + dx]); continue; }
    for (const [ex, ey] of dx ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]]) if (inb(a + ex, b + ey) && !blocked(s, a, b, ex, ey)) o.push(['m', (b + ey) * N + a + ex]); }
  return o; }
function wallOk(s, t, g) { const gx = g % G, gy = (g / G) | 0;
  if (s.h[g] || s.v[g]) return false;
  if (t === 'h' && ((gx > 0 && s.h[g - 1]) || (gx < G - 1 && s.h[g + 1]))) return false;
  if (t === 'v' && ((gy > 0 && s.v[g - G]) || (gy < G - 1 && s.v[g + G]))) return false;
  const n = place(s, t, g); return dist(n, 1) < 99 && dist(n, 2) < 99; }
function place(s, t, g) { const n = { ...s, h: s.h, v: s.v }; if (t === 'h') { n.h = s.h.slice(); n.h[g] = 1; } else { n.v = s.v.slice(); n.v[g] = 1; } return n; }
function moves(s) { const o = pawnMoves(s); if (s.w[s.p - 1] > 0) for (const t of ['h', 'v']) for (let g = 0; g < G * G; g++) if (wallOk(s, t, g)) o.push([t, g]); return o; }
function play(s, m) { let n; if (m[0] === 'm') { const q = s.q.slice(); q[s.p - 1] = m[1]; n = { ...s, q }; } else { n = place(s, m[0], m[1]); const w = s.w.slice(); w[s.p - 1]--; n.w = w; } n.p = 3 - s.p; n.n = s.n + 1; return n; }
function winner(s) { if (((s.q[0] / N) | 0) === 0) return 1; if (((s.q[1] / N) | 0) === N - 1) return 2; return s.n >= 300 ? 3 : 0; }
// AI: lượng giá = đường của đối thủ − đường của mình (+ chút giá trị cho tường còn lại)
const ev = (s, me) => dist(s, 3 - me) - dist(s, me) + (s.w[me - 1] - s.w[2 - me]) * 0.3;
function candWalls(s, opp) { const o = []; const st = s.q[opp - 1], ox = st % N, oy = (st / N) | 0; for (const t of ['h', 'v']) for (let g = 0; g < G * G; g++) { const gx = g % G, gy = (g / G) | 0; if (Math.abs(gx - ox + 0.5) <= 2.5 && Math.abs(gy - oy + 0.5) <= 2.5 && wallOk(s, t, g)) o.push([t, g]); } return o; }
function aiMove(s, lv, cb) {
  const me = s.p, opp = 3 - me;
  const mine = pawnMoves(s).concat(s.w[me - 1] > 0 ? candWalls(s, opp) : []);
  let best = null, bv = -1e9;
  for (const m of mine) { const n = play(s, m); if (winner(n) === me) return cb(m); let v;
    if (lv === 'hard') { v = 1e9; const rep = pawnMoves(n).concat(n.w[opp - 1] > 0 ? candWalls(n, me) : []); for (const r of rep) { const k = play(n, r); const e = winner(k) === opp ? -1000 : ev(k, me); if (e < v) v = e; } }
    else v = ev(n, me) + Math.random() * 1.6 - (m[0] !== 'm' && Math.random() < 0.6 ? 1 : 0);
    if (m[0] === 'm') v += 0.05; if (v > bv) { bv = v; best = m; } }
  cb(best || mine[0]);
}
const cpos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
const wallMid = (m) => [OX + (m[1] % G + 1) * CS, OY + (((m[1] / G) | 0) + 1) * CS]; // tâm khe tường (giao điểm)
function wallAt(x, y) { const fx = (x - OX) / CS, fy = (y - OY) / CS; if (fx < 0 || fy < 0 || fx > N || fy > N) return null;
  const nx = Math.round(fx), ny = Math.round(fy), dx = Math.abs(fx - nx), dy = Math.abs(fy - ny), TH = 0.2;
  if (dx < TH && dx <= dy && nx > 0 && nx < N) return ['v', gi(nx - 1, Math.max(0, Math.min(G - 1, Math.floor(fy - 0.5))))];
  if (dy < TH && ny > 0 && ny < N) return ['h', gi(Math.max(0, Math.min(G - 1, Math.floor(fx - 0.5))), ny - 1)];
  return null; }
const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
function drawWall(ctx, t, g, c, a = 1) { const gx = g % G, gy = (g / G) | 0, x = OX + (gx + 1) * CS, y = OY + (gy + 1) * CS; ctx.globalAlpha = a; ctx.fillStyle = c; ctx.beginPath(); if (t === 'h') ctx.roundRect(x - CS + 3, y - 4, CS * 2 - 6, 8, 4); else ctx.roundRect(x - 4, y - CS + 3, 8, CS * 2 - 6, 4); ctx.fill(); ctx.globalAlpha = 1; }
boardGame({ loupe: 30, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { return { q: [(N - 1) * N + 3, 3], h: new Array(G * G).fill(0), v: new Array(G * G).fill(0), w: [WALLS, WALLS], p: 1, n: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Tường: ', 'Walls: ') + s.w[0] + ' – ' + s.w[1],
  click(x, y, s, ui) {
    const w = wallAt(x, y);
    if (w) { if (s.w[s.p - 1] <= 0 || !wallOk(s, w[0], w[1])) { ui.sel = null; return w; } if (Hub.isTouch && !same(ui.sel, w)) { ui.sel = w; return null; } ui.sel = null; return w; }
    ui.sel = null; const c = Math.floor((x - OX) / CS), r = Math.floor((y - OY) / CS); return inb(c, r) ? ['m', r * N + c] : null; },
  hoverAt(x, y) { return wallAt(x, y); },
  onMove(m, a, b, ui, P, by) { if (m[0] === 'm') { ui.from = a.q[a.p - 1]; ui.mover = a.p; } else { ui.mover = 0; const [x, y] = wallMid(m); P.burst(x, y, by === 1 ? '#7b68c8' : '#e8536f', 8, 90, 0); } if (m[0] === 'm') Hub.sound.tone(by === 1 ? 560 : 440, 0.05, 'triangle', 0.1); else { Hub.sound.tone(180, 0.08, 'square', 0.08); Hub.vibrate(15); } },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.w[0] === WALLS) Hub.unlock('nowall'); } },
  draw(ctx, s, ui, t) {
    if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#fdfaf7'); BG.addColorStop(1, '#f1ebfa'); } ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Chạm ô để đi · chạm khe giữa các ô để đặt tường', 'Tap a cell to move · tap a groove to place a wall'), W / 2, 24, 12, '#655e85', 'center', 800);
    text(ctx, T('↑ Đích của Tím', '↑ Purple goal'), W / 2, OY - 10, 11, '#7b68c8', 'center', 800);
    text(ctx, T('Đích của Hồng ↓', 'Pink goal ↓'), W / 2, OY + N * CS + 18, 11, '#e8536f', 'center', 800);
    ctx.fillStyle = '#d8cdef'; ctx.beginPath(); ctx.roundRect(OX - 6, OY - 6, N * CS + 12, N * CS + 12, 12); ctx.fill();
    for (let i = 0; i < N * N; i++) { const x = OX + (i % N) * CS, y = OY + ((i / N) | 0) * CS, r = (i / N) | 0; ctx.fillStyle = r === 0 ? '#ece6ff' : r === N - 1 ? '#ffe1ea' : '#f7f3fd'; ctx.beginPath(); ctx.roundRect(x + 3, y + 3, CS - 6, CS - 6, 7); ctx.fill(); }
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    if (human) for (const m of pawnMoves(s)) { const [x, y] = cpos(m[1]); dot(ctx, x, y, 7, s.p === 1 ? '#7b68c8' : '#e8536f'); }
    for (let g = 0; g < G * G; g++) { if (s.h[g]) drawWall(ctx, 'h', g, '#a0703c'); if (s.v[g]) drawWall(ctx, 'v', g, '#a0703c'); }
    if (ui.last && ui.last[0] !== 'm') drawWall(ctx, ui.last[0], ui.last[1], '#f2c14e', Math.max(0, 1 - ui.t));
    const pv = ui.sel || ui.hover; if (human && pv && s.w[s.p - 1] > 0) { const okw = wallOk(s, pv[0], pv[1]); drawWall(ctx, pv[0], pv[1], okw ? (s.p === 1 ? '#7b68c8' : '#e8536f') : '#999', okw ? 0.55 : 0.25); if (ui.sel && okw) text(ctx, T('Chạm lần nữa để đặt', 'Tap again to place'), W / 2, OY + N * CS + 38, 12, '#352d5c', 'center', 900); }
    for (const p of [1, 2]) { let [x, y] = cpos(s.q[p - 1]); if (ui.mover === p && ui.from != null && ui.t < 0.2) { const [fx, fy] = cpos(ui.from), k = 1 - Math.pow(1 - ui.t / 0.2, 3); x = fx + (x - fx) * k; y = fy + (y - fy) * k - Math.sin(k * Math.PI) * 8; } piece(ctx, x, y + (s.p === p ? Math.sin(t * 5) * 2 : 0), CS * 0.34, p); }
  }
});
