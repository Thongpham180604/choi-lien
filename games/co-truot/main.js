// Cờ Trượt – bàn 4×4, mỗi bên 4 quân. Quân trượt theo 8 hướng tới khi gặp vật cản. Thắng khi 4 quân thẳng hàng ngang/dọc, xếp thành ô vuông 2×2, hoặc chiếm cả 4 góc. Bị dồn một quân vào góc bởi 3 quân đối thủ là thua.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, ring, board, pick2 } from './grid.js';
import { lastMark } from './fx.js';
const N = 4, CS = 76, W = 360, OX = (W - N * CS) / 2, OY = 60, H = OY + N * CS + 40;
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const WINS = []; for (let k = 0; k < 4; k++) { WINS.push([0, 1, 2, 3].map((x) => k * 4 + x)); WINS.push([0, 1, 2, 3].map((y) => y * 4 + k)); } for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) WINS.push([y * 4 + x, y * 4 + x + 1, y * 4 + x + 4, y * 4 + x + 5]); WINS.push([0, 3, 12, 15]);
const TRAP = [[0, [1, 4, 5]], [3, [2, 7, 6]], [12, [8, 13, 9]], [15, [11, 14, 10]]];
function moves(s) { if (s.w) return []; const o = []; for (let i = 0; i < 16; i++) if (s.b[i] === s.p) { const x = i % 4, y = i >> 2; for (const [dx, dy] of D8) { let cx = x, cy = y; while (cx + dx >= 0 && cx + dx < 4 && cy + dy >= 0 && cy + dy < 4 && !s.b[(cy + dy) * 4 + cx + dx]) { cx += dx; cy += dy; } if (cx !== x || cy !== y) o.push([i, cy * 4 + cx]); } } return o; }
function result(b, mover) { for (const p of [mover, 3 - mover]) { const l = WINS.find((w) => w.every((c) => b[c] === p)); if (l) return [p, l]; } for (const [c, nb] of TRAP) if (b[c] && nb.every((n) => b[n] === 3 - b[c])) return [3 - b[c], [c, ...nb]]; return [0, null]; }
function play(s, [a, c]) { const b = s.b.slice(); b[c] = b[a]; b[a] = 0; const [w, wl] = result(b, s.p); return { b, p: 3 - s.p, n: s.n + 1, w: w || (s.n + 1 >= 120 ? 3 : 0), wl }; }
const winner = (s) => s.w;
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; for (const m of ms) if (play(s, m).w === s.p) return m; return ms[(Math.random() * ms.length) | 0]; }
const pos = (i) => [OX + (i % 4) * CS + CS / 2, OY + (i >> 2) * CS + CS / 2];
boardGame({
  W, H, ai: { easy: [250, 500], hard: [1500, 12000] }, maxDepth: 40, rolloutMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init: () => { const b = new Array(16).fill(0); [0, 5, 10, 15].forEach((c) => (b[c] = 1)); [3, 6, 9, 12].forEach((c) => (b[c] = 2)); return { b, p: 1, n: 0, w: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  click(x, y, s, ui) { return pick2(cellAt(x, y, OX, OY, CS, N), s, ui, (c) => s.b[c] === s.p, moves(s)); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); P.burst(x, y, by === 1 ? '#7b68c8' : '#e8536f', 10, 100, 0); Hub.sound.tone(by === 1 ? 520 : 400, 0.07, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.wl && s.wl.length === 4 && s.wl[0] === 0 && s.wl[1] === 3 && s.wl[3] === 15) Hub.unlock('corners'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Quân trượt tới khi gặp cản · 4 thẳng hàng, ô vuông 2×2 hoặc 4 góc', 'Pieces slide until blocked · 4 in a row, a 2×2 square or the 4 corners'), W / 2, 32, 11.5, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    if (s.wl) for (const c of s.wl) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.45)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    if (ui.last) for (const c of ui.last) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.25)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    const ms = moves(s); for (let i = 0; i < 16; i++) if (s.b[i]) { const [x, y] = pos(i); const can = (ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1) && s.b[i] === s.p && !s.w; piece(ctx, x, y + (can && ui.sel == null ? Math.sin(t * 4 + i) * 1.2 : 0), CS * 0.34, s.b[i]); }
    if (ui.sel != null) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.42); for (const m of ms) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); ctx.fillStyle = 'rgba(123,104,200,.35)'; ctx.beginPath(); ctx.arc(a, b, 10, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(123,104,200,.35)'; ctx.setLineDash([4, 5]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(a, b); ctx.stroke(); ctx.setLineDash([]); } }
    if (Array.isArray(ui.last) && s.b[ui.last[ui.last.length - 1]]) { const [lx, ly] = pos(ui.last[ui.last.length - 1]); lastMark(ctx, lx, ly, CS * 0.46, t); }
  }
});
