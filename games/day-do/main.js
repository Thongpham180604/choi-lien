// Đẩy Đổ – bàn 6×5 kín quân xen kẽ. Mỗi lượt đẩy một quân của mình sang ô kề bên (ngang/dọc) đang có quân đối thủ và hất văng nó. Ai không còn nước đi là thua.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, dot, ring, board, pick2 } from './grid.js';
import { lastMark } from './board.js';
const C = 6, R = 6, CS = 50, W = 360, OX = (W - C * CS) / 2, OY = 44, H = OY + R * CS + 20;
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function moves(s) { const o = []; for (let i = 0; i < C * R; i++) if (s.b[i] === s.p) { const x = i % C, y = (i / C) | 0; for (const [dx, dy] of NB) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= C || ny >= R) continue; const j = ny * C + nx; if (s.b[j] === 3 - s.p) o.push([i, j]); } } return o; }
function play(s, [a, b]) { const bd = s.b.slice(); bd[b] = bd[a]; bd[a] = 0; return { b: bd, p: 3 - s.p, n: s.n + 1 }; }
const winner = (s) => (moves(s).length ? 0 : 3 - s.p);
function judge(s) { const a = moves({ ...s, p: 1 }).length, b = moves({ ...s, p: 2 }).length; return a > b ? 1 : b > a ? 2 : 3; }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; if (Math.random() < 0.6) return ms[(Math.random() * ms.length) | 0]; let best = ms[0], bv = -1e9; for (const m of ms) { const t = play(s, m), v = -moves(t).length + Math.random() * 2; if (v > bv) { bv = v; best = m; } } return best; }
const pos = (i) => [OX + (i % C) * CS + CS / 2, OY + ((i / C) | 0) * CS + CS / 2];
boardGame({
  W, H, ai: { easy: [250, 500], hard: [1400, 9000] }, maxDepth: 40, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { const b = []; for (let i = 0; i < C * R; i++) b.push((((i % C) + ((i / C) | 0)) % 2) + 1); return { b, p: 1, n: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Còn ', '') + moves(s).length + T(' nước', ' moves'),
  click(x, y, s, ui) { return pick2(cellAt(x, y, OX, OY, CS, C, R), s, ui, (c) => s.b[c] === s.p, moves(s)); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, C, R),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); P.burst(x, y, by === 1 ? '#e8536f' : '#7b68c8', 12, 120, 200); Hub.sound.tone(by === 1 ? 520 : 400, 0.07, 'square', 0.07); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.b.filter((v) => v === 1).length >= 8) Hub.unlock('army'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Đẩy quân mình vào quân đối thủ kề bên · hết nước là thua', 'Push onto an adjacent enemy · no move = lose'), W / 2, 26, 12, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, C, R);
    if (ui.last) for (const c of ui.last) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.28)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    const ms = moves(s);
    for (let i = 0; i < C * R; i++) if (s.b[i]) { const [x, y] = pos(i); const can = (ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1) && s.b[i] === s.p && ms.some((m) => m[0] === i); piece(ctx, x, y + (can && ui.sel == null ? Math.sin(t * 4 + i) * 1.2 : 0), CS * 0.36, s.b[i], s.b[i] === s.p && !can); }
    if (ui.sel != null) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.44); for (const m of ms) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); ring(ctx, a, b, CS * 0.42, '#e8536f', 3); } }
    else if (ui.hover != null && s.b[ui.hover] === s.p) { const [x, y] = pos(ui.hover); ring(ctx, x, y, CS * 0.44, '#c9bfe0', 2); }
    if (Array.isArray(ui.last) && s.b[ui.last[ui.last.length - 1]]) { const [lx, ly] = pos(ui.last[ui.last.length - 1]); lastMark(ctx, lx, ly, CS * 0.46, t); }
  }
});
