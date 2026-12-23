// Xếp Gạch Đối Đầu – bàn 8×8 trống. Tím chỉ đặt thanh gạch DỌC, Hồng chỉ đặt thanh NGANG (mỗi thanh phủ 2 ô). Ai không còn chỗ đặt là thua.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, board } from './grid.js';
import { shade, lastMark } from './board.js';
const DC = { 1: ['#7b68c8', shade('#7b68c8', -0.38), shade('#7b68c8', 0.25)], 2: ['#e8536f', shade('#e8536f', -0.38), shade('#e8536f', 0.25)] };
const N = 8, CS = 40, W = 360, OX = (W - N * CS) / 2, OY = 48, H = OY + N * CS + 20;
function moves(s) { const o = []; for (let i = 0; i < N * N; i++) { if (s.b[i]) continue; const x = i % N, y = (i / N) | 0; if (s.p === 1 ? y < N - 1 && !s.b[i + N] : x < N - 1 && !s.b[i + 1]) o.push(i); } return o; }
function play(s, i) { const b = s.b.slice(); b[i] = s.p; b[s.p === 1 ? i + N : i + 1] = s.p; return { b, p: 3 - s.p, n: s.n + 1, k: s.k.concat([[i, s.p]]) }; }
const winner = (s) => (moves(s).length ? 0 : 3 - s.p);
function judge(s) { const a = moves({ ...s, p: 1 }).length, b = moves({ ...s, p: 2 }).length; return a > b ? 1 : b > a ? 2 : 3; }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; if (Math.random() < 0.5) return ms[(Math.random() * ms.length) | 0]; let best = ms[0], bv = -1e9; for (let k = 0; k < Math.min(8, ms.length); k++) { const m = ms[(Math.random() * ms.length) | 0], t = play(s, m), v = moves({ ...t, p: s.p }).length - moves(t).length + Math.random(); if (v > bv) { bv = v; best = m; } } return best; }
boardGame({ loupe: CS, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, ai: { easy: [250, 400], hard: [1500, 7000] }, maxDepth: 40, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím (dọc)', 'Purple (vertical)') : T('Hồng (ngang)', 'Pink (horizontal)')) : p === 1 ? T('Bạn (dọc)', 'You (vertical)') : T('Máy (ngang)', 'CPU (horizontal)')),
  init: () => ({ b: new Array(N * N).fill(0), p: 1, n: 0, k: [] }),
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Còn ', '') + moves(s).length + T(' chỗ', ' spots'),
  click(x, y, s) { let c = cellAt(x, y, OX, OY, CS, N); if (c == null) return null; const fx = ((x - OX) / CS) % 1, fy = ((y - OY) / CS) % 1; if (s.p === 1 && fy < 0.5 && c >= N && !moves(s).includes(c)) c -= N; if (s.p === 2 && fx < 0.5 && c % N > 0 && !moves(s).includes(c)) c -= 1; return c; },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { const x = OX + (m % N) * CS + CS / 2, y = OY + ((m / N) | 0) * CS + CS / 2; P.burst(x, y, by === 1 ? '#a99be0' : '#f6a6c5', 8, 90, 200); Hub.sound.tone(by === 1 ? 520 : 420, 0.06, 'triangle', 0.1); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (moves({ ...s, p: 1 }).length >= 4) Hub.unlock('spare'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Tím đặt thanh dọc · Hồng đặt thanh ngang · hết chỗ là thua', 'Purple places vertical · Pink horizontal · no space = lose'), W / 2, 28, 12, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    for (const [i, p] of s.k) { const x = OX + (i % N) * CS, y = OY + ((i / N) | 0) * CS, w = p === 1 ? CS : CS * 2, h = p === 1 ? CS * 2 : CS; const c = DC[p], fresh = ui.last === i ? Math.min(1, 0.4 + ui.t * 5) : 1, dy = (1 - fresh) * -14; ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.roundRect(x + 4, y + 7, w - 6, h - 6, 8); ctx.fill(); ctx.fillStyle = c[1]; ctx.beginPath(); ctx.roundRect(x + 3, y + 6 + dy, w - 6, h - 7, 8); ctx.fill(); ctx.fillStyle = c[0]; ctx.beginPath(); ctx.roundRect(x + 3, y + 3 + dy, w - 6, h - 8, 8); ctx.fill(); ctx.fillStyle = c[2]; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.roundRect(x + 7, y + 7 + dy, w - 14, 5, 2.5); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,.55)'; for (const [qx, qy] of p === 1 ? [[w / 2, CS / 2], [w / 2, CS * 1.5]] : [[CS / 2, h / 2], [CS * 1.5, h / 2]]) { ctx.beginPath(); ctx.arc(x + qx, y + qy + dy, 3, 0, 7); ctx.fill(); } }
    
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    if (human && ui.hover != null && moves(s).includes(ui.hover)) { const i = ui.hover, x = OX + (i % N) * CS, y = OY + ((i / N) | 0) * CS; ctx.globalAlpha = 0.4; ctx.fillStyle = s.p === 1 ? '#7b68c8' : '#e8536f'; ctx.beginPath(); ctx.roundRect(x + 3, y + 3, s.p === 1 ? CS - 6 : CS * 2 - 6, s.p === 1 ? CS * 2 - 6 : CS - 6, 8); ctx.fill(); ctx.globalAlpha = 1; }
  }
});
