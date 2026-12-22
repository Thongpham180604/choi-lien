// Bốn Quân – mỗi bên 4 quân trên bàn 5×5. Đặt hết quân rồi di chuyển sang ô kề bên. Xếp 4 quân thẳng hàng hoặc thành ô vuông 2×2 là thắng.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, dot, ring, board, pick2 } from './grid.js';
const N = 5, CS = 58, W = 360, OX = (W - N * CS) / 2, OY = 50, H = OY + N * CS + 50;
const WINS = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const add = (dx, dy) => { const c = []; for (let k = 0; k < 4; k++) { const a = x + dx * k, b = y + dy * k; if (a < 0 || b < 0 || a >= N || b >= N) return; c.push(b * N + a); } WINS.push(c); };
  add(1, 0); add(0, 1); add(1, 1); add(-1, 1); if (x < N - 1 && y < N - 1) WINS.push([y * N + x, y * N + x + 1, (y + 1) * N + x, (y + 1) * N + x + 1]); }
const NB = []; for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0, o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if ((dx || dy) && a >= 0 && b >= 0 && a < N && b < N) o.push(b * N + a); } NB.push(o); }
const drop = (s) => s.left[s.p - 1] > 0;
function moves(s) { const o = []; if (drop(s)) { for (let i = 0; i < N * N; i++) if (!s.b[i]) o.push([-1, i]); return o; } for (let i = 0; i < N * N; i++) if (s.b[i] === s.p) for (const j of NB[i]) if (!s.b[j]) o.push([i, j]); return o; }
function play(s, [a, c]) { const b = s.b.slice(), left = s.left.slice(); if (a < 0) left[s.p - 1]--; else b[a] = 0; b[c] = s.p; return { b, left, p: 3 - s.p, n: s.n + 1 }; }
function line(b) { for (const L of WINS) { const v = b[L[0]]; if (v && b[L[1]] === v && b[L[2]] === v && b[L[3]] === v) return L; } return null; }
function winner(s) { const L = line(s.b); if (L) return s.b[L[0]]; return s.n >= 120 ? 3 : 0; }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; for (const m of ms) { const n = play(s, m); if (line(n.b)) return m; } return ms[Math.floor(Math.random() * ms.length)]; }
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
boardGame({
  W, H, ai: { easy: [300, 500], hard: [1500, 7000] }, maxDepth: 40, rolloutMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { return { b: new Array(N * N).fill(0), left: [4, 4], p: 1, n: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => (drop(s) ? T('Đặt quân', 'Placing') : T('Di chuyển', 'Moving')),
  click(x, y, s, ui) { const c = cellAt(x, y, OX, OY, CS, N); if (drop(s)) return c == null ? null : [-1, c]; return pick2(c, s, ui, (k) => s.b[k] === s.p, moves(s)); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); P.burst(x, y, by === 1 ? '#a99be0' : '#f6a6c5', 6, 70, 0); Hub.sound.tone(by === 1 ? 560 : 440, 0.05, 'triangle', 0.1); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); const L = line(s.b); if (L && L[1] - L[0] === 1 && L[2] - L[0] === N) Hub.unlock('square'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('4 quân thẳng hàng (cả chéo) hoặc ô vuông 2×2 là thắng', '4 in a row (diagonals too) or a 2×2 square wins'), W / 2, 26, 12, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    if (ui.last) { const [x, y] = pos(ui.last[1]); ctx.fillStyle = 'rgba(242,193,78,.25)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    for (let i = 0; i < N * N; i++) if (s.b[i]) { const [x, y] = pos(i); piece(ctx, x, y, CS * 0.34, s.b[i]); }
    if (human && drop(s) && ui.hover != null && !s.b[ui.hover]) { const [x, y] = pos(ui.hover); piece(ctx, x, y, CS * 0.34, s.p, true); }
    if (ui.sel != null) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.4); for (const j of NB[ui.sel]) if (!s.b[j]) { const [a, b] = pos(j); dot(ctx, a, b, 8, s.p === 1 ? '#7b68c8' : '#e8536f'); } }
    const L = line(s.b); if (L) for (const i of L) { const [x, y] = pos(i); ring(ctx, x, y, CS * 0.4, '#3fb47a', 4); }
    for (const p of [1, 2]) for (let k = 0; k < s.left[p - 1]; k++) piece(ctx, p === 1 ? 30 + k * 26 : W - 30 - k * 26, OY + N * CS + 28, 10, p);
  }
});
