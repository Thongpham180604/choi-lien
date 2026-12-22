// Cờ Kẹp – bàn 7×7, mỗi bên 7 quân xếp ở hàng cuối. Quân đi như xe (ngang/dọc bao nhiêu ô cũng được). Kẹp một hoặc cả hàng quân đối thủ giữa hai quân mình (ngang/dọc) để ăn. Ăn được 5 quân là thắng.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, ring, board, pick2 } from './grid.js';
import { lastMark } from './board.js';
let MS0 = null, MS1 = null; const movesC = (s) => (MS0 === s ? MS1 : (MS0 = s, MS1 = moves(s)));
const N = 7, CS = 46, W = 360, OX = (W - N * CS) / 2, OY = 50, H = OY + N * CS + 44, NEED = 5, LIMIT = 150;
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function moves(s) { if (s.n >= LIMIT) return []; const o = []; for (let i = 0; i < N * N; i++) if (s.b[i] === s.p) { const x0 = i % N, y0 = (i / N) | 0; for (const [dx, dy] of D4) { let x = x0 + dx, y = y0 + dy; while (x >= 0 && y >= 0 && x < N && y < N && !s.b[y * N + x]) { o.push([i, y * N + x]); x += dx; y += dy; } } } return o; }
function caught(b, j, me) { const en = 3 - me, x0 = j % N, y0 = (j / N) | 0, out = [];
  for (const [dx, dy] of D4) { const run = []; let x = x0 + dx, y = y0 + dy; while (x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === en) { run.push(y * N + x); x += dx; y += dy; } if (run.length && x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === me) out.push(...run); }
  // ăn ở góc: quân đối thủ nằm góc bị chặn cả hai cạnh
  for (const [c, a, d] of [[0, 1, N], [N - 1, N - 2, 2 * N - 1], [N * (N - 1), N * (N - 1) + 1, N * (N - 2)], [N * N - 1, N * N - 2, N * (N - 1) - 1]]) if (b[c] === en && (j === a || j === d) && b[a] === me && b[d] === me && !out.includes(c)) out.push(c);
  return out; }
function play(s, [a, c]) { const bd = s.b.slice(); bd[c] = bd[a]; bd[a] = 0; const cap = caught(bd, c, s.p); for (const k of cap) bd[k] = 0; const k = s.k.slice(); k[s.p - 1] += cap.length; return { b: bd, p: 3 - s.p, n: s.n + 1, k, got: cap }; }
function winner(s) { if (s.k[0] >= NEED) return 1; if (s.k[1] >= NEED) return 2; if (s.n >= LIMIT) return s.k[0] > s.k[1] ? 1 : s.k[1] > s.k[0] ? 2 : 3; for (let i = 0; i < N * N; i++) if (s.b[i] === s.p) { const x = i % N, y = (i / N) | 0; for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N && !s.b[ny * N + nx]) return 0; } } return 3 - s.p; }
const judge = (s) => (s.k[0] > s.k[1] ? 1 : s.k[1] > s.k[0] ? 2 : 3);
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; if (Math.random() < 0.75) { for (let k = 0; k < 14; k++) { const m = ms[(Math.random() * ms.length) | 0]; const bd = s.b.slice(); bd[m[1]] = bd[m[0]]; bd[m[0]] = 0; if (caught(bd, m[1], s.p).length) return m; } } return ms[(Math.random() * ms.length) | 0]; }
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
boardGame({
  W, H, ai: { easy: [300, 600], hard: [1500, 7000] }, maxDepth: 36, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { const b = new Array(N * N).fill(0); for (let x = 0; x < N; x++) { b[x] = 2; b[(N - 1) * N + x] = 1; } return { b, p: 1, n: 0, k: [0, 0], got: [] }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Ăn ', 'Captured ') + s.k[0] + ' – ' + s.k[1] + ' / ' + NEED,
  click(x, y, s, ui) { return pick2(cellAt(x, y, OX, OY, CS, N), s, ui, (c) => s.b[c] === s.p, moves(s)); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { for (const c of b.got) { const [x, y] = pos(c); P.burst(x, y, a.p === 1 ? '#e8536f' : '#7b68c8', 16, 150, 220); } if (b.got.length) { Hub.sound.tone(260, 0.14, 'square', 0.08); if (by === 1 && ui.mode !== 'duo' && b.got.length >= 2) Hub.unlock('multi'); } else Hub.sound.tone(by === 1 ? 560 : 440, 0.05, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.k[1] === 0) Hub.unlock('clean'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Đi như xe · kẹp quân đối thủ giữa 2 quân mình để ăn', 'Move like a rook · sandwich enemies to capture'), W / 2, 28, 12, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    if (Array.isArray(ui.last)) for (const c of ui.last) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.28)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1, ms = human ? movesC(s) : [];
    for (let i = 0; i < N * N; i++) if (s.b[i]) { const [x, y] = pos(i); const can = human && s.b[i] === s.p && ms.some((m) => m[0] === i); piece(ctx, x, y + (can && ui.sel == null ? Math.sin(t * 4 + i) * 1.1 : 0), CS * 0.36, s.b[i], human && s.b[i] === s.p && !can); }
    if (Array.isArray(ui.last) && s.b[ui.last[1]]) { const [x, y] = pos(ui.last[1]); lastMark(ctx, x, y, CS * 0.46, t); }
    if (ui.sel != null && s.b[ui.sel] === s.p) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.45);
      for (const m of ms) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); const bd = s.b.slice(); bd[m[1]] = bd[m[0]]; bd[m[0]] = 0; const hit = caught(bd, m[1], s.p).length; ctx.fillStyle = hit ? 'rgba(232,83,111,.55)' : 'rgba(123,104,200,.35)'; ctx.beginPath(); ctx.arc(a, b, hit ? 9 : 6, 0, 7); ctx.fill(); } }
    else if (human && ui.hover != null && s.b[ui.hover] === s.p) { const [x, y] = pos(ui.hover); ring(ctx, x, y, CS * 0.45, '#c9bfe0', 2); }
    for (let p = 1; p <= 2; p++) for (let k = 0; k < NEED; k++) { const x = p === 1 ? 30 + k * 22 : W - 30 - k * 22; piece(ctx, x, H - 22, 8, 3 - p, k >= s.k[p - 1]); }
  }
});
