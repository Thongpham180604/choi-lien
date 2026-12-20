// Đột Phá – mỗi bên 14 quân trên bàn 7×7. Đi thẳng hoặc chéo lên một ô, chỉ ăn chéo. Ai đưa được một quân tới hàng cuối là thắng.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, dot, ring, board, pick2 } from './grid.js';
import { lastMark } from './board.js';
const N = 7, CS = 46, W = 360, OX = (W - N * CS) / 2, OY = 44, H = OY + N * CS + 20;
const DIR = { 1: -1, 2: 1 };
function moves(s) {
  const o = [], d = DIR[s.p];
  for (let i = 0; i < N * N; i++) if (s.b[i] === s.p) { const x = i % N, y = (i / N) | 0, ny = y + d; if (ny < 0 || ny >= N) continue;
    for (const dx of [-1, 0, 1]) { const nx = x + dx; if (nx < 0 || nx >= N) continue; const j = ny * N + nx, v = s.b[j];
      if (v === 0 || (dx && v === 3 - s.p)) o.push([i, j]); } }
  return o;
}
function play(s, [a, b]) { const bd = s.b.slice(), cap = bd[b] ? 1 : 0; bd[b] = bd[a]; bd[a] = 0; return { b: bd, p: 3 - s.p, last: s.p, cap: s.cap.map((c, k) => (k === s.p - 1 ? c + cap : c)), n: s.n + 1 }; }
function winner(s) {
  for (let x = 0; x < N; x++) { if (s.b[x] === 1) return 1; if (s.b[(N - 1) * N + x] === 2) return 2; }
  if (!s.b.includes(1)) return 2; if (!s.b.includes(2)) return 1;
  return 0;
}
// nước đi khi mô phỏng: ưu tiên thắng ngay, ăn quân an toàn, tiến quân
function rolloutMove(s) {
  const ms = moves(s); if (!ms.length) return null; const goal = s.p === 1 ? 0 : N - 1;
  let best = null, bv = -1e9;
  for (const m of ms) { const y = (m[1] / N) | 0; let v = Math.random() * 2; if (y === goal) v += 1000; if (s.b[m[1]]) v += 6; v += (s.p === 1 ? N - 1 - y : y) * 0.6; if (v > bv) { bv = v; best = m; } }
  return best;
}
function judge(s) { let a = 0, b = 0; for (let i = 0; i < N * N; i++) { const y = (i / N) | 0; if (s.b[i] === 1) a += 1 + (N - 1 - y) * 0.3; else if (s.b[i] === 2) b += 1 + y * 0.3; } return a > b ? 1 : b > a ? 2 : 3; }
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
boardGame({
  W, H, ai: { easy: [300, 600], hard: [1500, 9000] }, maxDepth: 60, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { const b = new Array(N * N).fill(0); for (let x = 0; x < N; x++) { b[x] = 2; b[N + x] = 2; b[(N - 1) * N + x] = 1; b[(N - 2) * N + x] = 1; } return { b, p: 1, last: 0, cap: [0, 0], n: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  score: (s) => [s.b.filter((v) => v === 1).length, s.b.filter((v) => v === 2).length],
  click(x, y, s, ui) { return pick2(cellAt(x, y, OX, OY, CS, N), s, ui, (c) => s.b[c] === s.p, moves(s)); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); if (a.b[m[1]]) { P.burst(x, y, by === 1 ? '#e8536f' : '#7b68c8', 16, 120, 0); Hub.sound.tone(300, 0.1, 'square', 0.08); } else Hub.sound.tone(by === 1 ? 560 : 440, 0.05, 'triangle', 0.1); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.b.filter((v) => v === 1).length >= 10) Hub.unlock('clean'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Đưa một quân tới hàng cuối phía đối thủ', 'Get one piece to the far row'), W / 2, 26, 13, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    ctx.fillStyle = 'rgba(232,83,111,.12)'; ctx.fillRect(OX, OY, N * CS, CS); ctx.fillStyle = 'rgba(123,104,200,.12)'; ctx.fillRect(OX, OY + (N - 1) * CS, N * CS, CS);
    if (ui.last) for (const c of ui.last) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.28)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    for (let i = 0; i < N * N; i++) if (s.b[i]) { const [x, y] = pos(i); piece(ctx, x, y, CS * 0.36, s.b[i]); }
    if (ui.sel != null) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.42); for (const m of moves(s)) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); dot(ctx, a, b, s.b[m[1]] ? 10 : 7, s.b[m[1]] ? '#e8536f' : '#6c58bf'); } }
    else if (ui.hover != null && s.b[ui.hover] === s.p) { const [x, y] = pos(ui.hover); ring(ctx, x, y, CS * 0.42, '#c9bfe0', 2); }
    if (Array.isArray(ui.last) && s.b[ui.last[ui.last.length - 1]]) { const [lx, ly] = pos(ui.last[ui.last.length - 1]); lastMark(ctx, lx, ly, CS * 0.46, t); }
  }
});
