// Gom Quân – đi theo đường thẳng đúng bằng số quân trên đường đó; ăn quân bằng cách đáp lên. Ai gom hết quân mình thành một khối liền trước là thắng.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, dot, ring, board, pick2 } from './grid.js';
const N = 8, CS = 40, W = 360, OX = (W - N * CS) / 2, OY = 44, H = OY + N * CS + 22;
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
function lineCount(b, x, y, dx, dy) { let k = 0; for (let a = x, c = y; a >= 0 && c >= 0 && a < N && c < N; a += dx, c += dy) if (b[c * N + a]) k++; for (let a = x - dx, c = y - dy; a >= 0 && c >= 0 && a < N && c < N; a -= dx, c -= dy) if (b[c * N + a]) k++; return k; }
function movesOf(b, p) { const o = []; for (let i = 0; i < N * N; i++) if (b[i] === p) { const x = i % N, y = (i / N) | 0;
  for (const [dx, dy] of D8) { const k = lineCount(b, x, y, dx, dy), tx = x + dx * k, ty = y + dy * k; if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue; let ok = true; for (let s = 1; s < k; s++) if (b[(y + dy * s) * N + x + dx * s] === 3 - p) { ok = false; break; } const j = ty * N + tx; if (ok && b[j] !== p) o.push([i, j]); } }
  return o; }
const moves = (s) => movesOf(s.b, s.p);
function play(s, [a, c]) { const b = s.b.slice(); b[c] = b[a]; b[a] = 0; return { b, p: 3 - s.p, n: s.n + 1, last: s.p }; }
function groups(b, p) { const seen = new Uint8Array(N * N); let g = 0; for (let i = 0; i < N * N; i++) if (b[i] === p && !seen[i]) { g++; const st = [i]; seen[i] = 1; while (st.length) { const c = st.pop(), x = c % N, y = (c / N) | 0; for (const [dx, dy] of D8) { const a = x + dx, d = y + dy; if (a < 0 || d < 0 || a >= N || d >= N) continue; const j = d * N + a; if (b[j] === p && !seen[j]) { seen[j] = 1; st.push(j); } } } } return g; }
function winner(s) { const a = groups(s.b, 1) === 1, b = groups(s.b, 2) === 1; if (a && b) return s.last; if (a) return 1; if (b) return 2; if (!moves(s).length) return 3 - s.p; return s.n >= 200 ? 3 : 0; }
function ev(b, me) { let v = 0; for (const p of [1, 2]) { let sx = 0, sy = 0, n = 0; for (let i = 0; i < N * N; i++) if (b[i] === p) { sx += i % N; sy += (i / N) | 0; n++; } if (!n) continue; sx /= n; sy /= n; let d = 0; for (let i = 0; i < N * N; i++) if (b[i] === p) d += Math.max(Math.abs(i % N - sx), Math.abs(((i / N) | 0) - sy)); const sc = -(d / n) * 3 - groups(b, p) * 2 - Math.max(Math.abs(sx - 3.5), Math.abs(sy - 3.5)) * 0.5 + n * 0.15; v += p === me ? sc : -sc; } return v; }
function aiMove(s, lv, cb) {
  const me = s.p, ms = moves(s); let best = ms[0], bv = -1e9;
  for (const m of ms) { const n = play(s, m), w = winner(n); if (w === me) return cb(m); let v;
    if (w) v = w === 3 ? 0 : -1e6;
    else if (lv === 'hard') { v = 1e9; for (const r of moves(n)) { const k = play(n, r), w2 = winner(k); const e = w2 === 3 - me ? -1e6 : w2 === me ? 1e6 : ev(k.b, me); if (e < v) v = e; if (v <= bv) break; } }
    else v = ev(n.b, me) + Math.random() * 2.5;
    if (v > bv) { bv = v; best = m; } }
  cb(best);
}
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
boardGame({ loupe: CS, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { const b = new Array(N * N).fill(0); for (let k = 1; k < N - 1; k++) { b[k] = 1; b[(N - 1) * N + k] = 1; b[k * N] = 2; b[k * N + N - 1] = 2; } return { b, p: 1, n: 0, last: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Khối: ', 'Groups: ') + groups(s.b, 1) + ' – ' + groups(s.b, 2),
  click(x, y, s, ui) { return pick2(cellAt(x, y, OX, OY, CS, N), s, ui, (c) => s.b[c] === s.p, moves(s)); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { if (a.b[m[1]]) { const [x, y] = pos(m[1]); P.burst(x, y, by === 1 ? '#e8536f' : '#7b68c8', 14, 110, 0); Hub.sound.tone(300, 0.1, 'square', 0.08); } else Hub.sound.tone(by === 1 ? 560 : 440, 0.05, 'triangle', 0.1); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.b.filter((v) => v === 1).length >= 10) Hub.unlock('full'); } },
  draw(ctx, s, ui) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Đi đúng số quân trên đường · gom thành một khối', 'Move = pieces on the line · join them all'), W / 2, 26, 12, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    if (ui.last) for (const c of ui.last) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.28)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    for (let i = 0; i < N * N; i++) if (s.b[i]) { const [x, y] = pos(i); piece(ctx, x, y, CS * 0.36, s.b[i]); }
    if (ui.sel != null) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.44); for (const m of moves(s)) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); ctx.strokeStyle = 'rgba(108,88,191,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(a, b); ctx.stroke(); dot(ctx, a, b, s.b[m[1]] ? 10 : 7, s.b[m[1]] ? '#e8536f' : '#6c58bf'); } }
    else if (ui.hover != null && s.b[ui.hover] === s.p) { const [x, y] = pos(ui.hover); ring(ctx, x, y, CS * 0.44, '#c9bfe0', 2); }
  }
});
