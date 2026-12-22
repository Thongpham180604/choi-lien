// Cờ Nhảy Đảo – bàn 6×6 phủ kín quân hai màu xen kẽ. Hai nước đầu mỗi bên nhấc một quân ở giữa/góc; sau đó chỉ được nhảy qua quân đối thủ (ngang/dọc) vào ô trống, có thể nhảy liên tiếp theo một hướng. Hết nước nhảy là thua.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, dot, ring, board, pick2 } from './grid.js';
import { lastMark } from './board.js';
const N = 6, CS = 50, W = 360, OX = (W - N * CS) / 2, OY = 44, H = OY + N * CS + 20;
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const OPEN1 = [0, 35, 14, 21, 15, 20]; // ô Tím được nhấc mở màn (góc hoặc giữa)
function moves(s) { const o = [];
  if (s.n === 0) return OPEN1.filter((i) => s.b[i] === 1).map((i) => [i, i]);
  if (s.n === 1) { const r = s.open; const x = r % N, y = (r / N) | 0; return NB.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => b * N + a).filter((j) => s.b[j] === 2).map((j) => [j, j]); }
  for (let i = 0; i < N * N; i++) if (s.b[i] === s.p) { const x0 = i % N, y0 = (i / N) | 0;
    for (const [dx, dy] of NB) { let x = x0, y = y0; for (;;) { const mx = x + dx, my = y + dy, tx = x + 2 * dx, ty = y + 2 * dy; if (tx < 0 || ty < 0 || tx >= N || ty >= N) break; if (s.b[my * N + mx] !== 3 - s.p || s.b[ty * N + tx]) break; o.push([i, ty * N + tx]); x = tx; y = ty; } } }
  return o; }
function play(s, [a, b]) { const bd = s.b.slice(); if (a === b) { bd[a] = 0; return { b: bd, p: 3 - s.p, n: s.n + 1, open: a }; }
  const x0 = a % N, y0 = (a / N) | 0, x1 = b % N, y1 = (b / N) | 0, dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0); let x = x0, y = y0; let cap = 0;
  while (x !== x1 || y !== y1) { const mx = x + dx, my = y + dy; bd[my * N + mx] = 0; cap++; x += 2 * dx; y += 2 * dy; } bd[b] = bd[a]; bd[a] = 0; return { b: bd, p: 3 - s.p, n: s.n + 1, open: s.open, big: cap >= 2 ? s.p : 0 }; }
const winner = (s) => (moves(s).length ? 0 : 3 - s.p);
function judge(s) { const a = moves({ ...s, p: 1, n: 9 }).length, b = moves({ ...s, p: 2, n: 9 }).length; return a > b ? 1 : b > a ? 2 : 3; }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; if (Math.random() < 0.55) return ms[(Math.random() * ms.length) | 0]; let best = ms[0], bv = -1e9; for (const m of ms) { const t = play(s, m), v = -moves(t).length + Math.random() * 2; if (v > bv) { bv = v; best = m; } } return best; }
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
boardGame({
  W, H, ai: { easy: [250, 500], hard: [1400, 8000] }, maxDepth: 40, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { const b = []; for (let i = 0; i < N * N; i++) b.push((((i % N) + ((i / N) | 0)) % 2) + 1); return { b, p: 1, n: 0, open: -1 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => (s.n < 2 ? T('Nhấc một quân để mở màn', 'Lift a piece to open') : ''),
  click(x, y, s, ui) { const c = cellAt(x, y, OX, OY, CS, N); if (s.n < 2) return c != null && moves(s).some((m) => m[0] === c) ? [c, c] : null; return pick2(c, s, ui, (q) => s.b[q] === s.p, moves(s)); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); P.burst(x, y, '#f2c14e', 10, 110, 200); Hub.sound.tone(by === 1 ? 560 : 430, 0.06, 'triangle', 0.1); if (b.big === 1 && ui.mode !== 'duo') Hub.unlock('double'); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) Hub.unlock(mode === 'hard' ? 'hard' : 'win'); },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, s.n < 2 ? T('Mở màn: nhấc một quân được đánh dấu', 'Opening: lift one marked piece') : T('Nhảy qua quân đối thủ vào ô trống · được nhảy liên tiếp', 'Jump over enemies into empty cells · chains allowed'), W / 2, 26, 12, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N, '#f6efe3', '#ecdfca');
    if (ui.last) for (const c of ui.last) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.28)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    const ms = moves(s), human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    for (let i = 0; i < N * N; i++) if (s.b[i]) { const [x, y] = pos(i); piece(ctx, x, y, CS * 0.36, s.b[i]); }
    if (human && s.n < 2) for (const m of ms) { const [x, y] = pos(m[0]); ring(ctx, x, y, CS * 0.44, '#f2c14e', 3); }
    if (ui.sel != null) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.44); for (const m of ms) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); dot(ctx, a, b, 8, '#6c58bf'); } }
    else if (human && s.n >= 2) for (const m of ms) { const [x, y] = pos(m[0]); dot(ctx, x, y + CS * 0.3, 3, '#352d5c'); }
    if (Array.isArray(ui.last) && s.b[ui.last[ui.last.length - 1]]) { const [lx, ly] = pos(ui.last[ui.last.length - 1]); lastMark(ctx, lx, ly, CS * 0.46, t); }
  }
});
