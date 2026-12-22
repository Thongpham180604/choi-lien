// Cô Lập – mỗi bên một quân hậu trên bàn 7×7. Đi như hậu cờ vua (không vượt ô vỡ hoặc quân), ô vừa rời đi sẽ vỡ. Ai hết đường đi thì thua.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, dot, board } from './grid.js';
const N = 7, CS = 46, W = 360, OX = (W - N * CS) / 2, OY = 44, H = OY + N * CS + 20;
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function reach(b, from, other) { const o = []; const x0 = from % N, y0 = (from / N) | 0;
  for (const [dx, dy] of D8) { let x = x0 + dx, y = y0 + dy; while (x >= 0 && y >= 0 && x < N && y < N) { const j = y * N + x; if (b[j] || j === other) break; o.push(j); x += dx; y += dy; } }
  return o; }
const moves = (s) => reach(s.b, s.q[s.p - 1], s.q[2 - s.p]);
function play(s, m) { const b = s.b.slice(); b[s.q[s.p - 1]] = 1; const q = s.q.slice(); q[s.p - 1] = m; return { b, q, p: 3 - s.p, n: s.n + 1 }; }
const winner = (s) => (moves(s).length ? 0 : 3 - s.p);
const mob = (s, p) => reach(s.b, s.q[p - 1], s.q[2 - p]).length;
function judge(s) { const a = mob(s, 1), b = mob(s, 2); return a > b ? 1 : b > a ? 2 : 3; }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; if (Math.random() < 0.5) return ms[Math.floor(Math.random() * ms.length)];
  let best = ms[0], bv = -1e9; for (const m of ms) { const t = play(s, m), v = reach(t.b, m, t.q[t.p - 1]).length - mob(t, t.p) * 1.2 + Math.random(); if (v > bv) { bv = v; best = m; } } return best; }
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
boardGame({
  W, H, ai: { easy: [250, 400], hard: [1500, 8000] }, maxDepth: 30, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { return { b: new Array(N * N).fill(0), q: [(N - 1) * N + 3, 3], p: 1, n: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Còn ', '') + s.b.filter((v) => !v).length + T(' ô', ' cells left'),
  click(x, y) { return cellAt(x, y, OX, OY, CS, N); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(a.q[by - 1]); P.burst(x, y, '#b9aedb', 14, 110, 260); Hub.sound.tone(by === 1 ? 560 : 430, 0.06, 'triangle', 0.1); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n <= 16) Hub.unlock('fast'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Đi như quân hậu · ô vừa rời sẽ vỡ · hết đường là thua', 'Move like a queen · the cell you leave breaks · no move = lose'), W / 2, 26, 12, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    for (let i = 0; i < N * N; i++) if (s.b[i]) { const [x, y] = pos(i); ctx.fillStyle = '#2a2445'; ctx.beginPath(); ctx.roundRect(x - CS / 2 + 3, y - CS / 2 + 3, CS - 6, CS - 6, 8); ctx.fill(); ctx.fillStyle = '#463d6e'; ctx.beginPath(); ctx.roundRect(x - CS / 2 + 3, y - CS / 2 + 3, CS - 6, 5, [8, 8, 0, 0]); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.roundRect(x - CS / 2 + 7, y - CS / 2 + 10, CS - 14, CS - 16, 6); ctx.fill(); ctx.strokeStyle = '#6a5f99'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 8, y - 10); ctx.lineTo(x + 2, y); ctx.lineTo(x - 4, y + 10); ctx.moveTo(x + 2, y); ctx.lineTo(x + 10, y - 4); ctx.stroke(); }
    const ms = moves(s), human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    if (human) for (const m of ms) { const [x, y] = pos(m); dot(ctx, x, y, ui.hover === m ? 10 : 6, s.p === 1 ? '#7b68c8' : '#e8536f'); }
    for (const p of [1, 2]) { const [x, y] = pos(s.q[p - 1]), bob = s.p === p ? Math.sin(t * 5) * 2 : 0; piece(ctx, x, y + bob, CS * 0.38, p);
      ctx.fillStyle = '#fff'; ctx.font = '900 16px system-ui'; ctx.textAlign = 'center'; ctx.fillText('♛', x, y + bob + 6); }
  }
});
