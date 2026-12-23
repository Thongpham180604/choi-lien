// Caro Sáu – bàn 13×13. Tím đặt 1 quân ở lượt đầu, sau đó mỗi lượt mỗi bên đặt 2 quân. Ai có 6 quân liền một hàng (ngang, dọc, chéo) trước là thắng.
import { boardGame, Hub, T, text } from './board.js';
import { piece } from './grid.js';
const N = 13, CS = 26, W = 360, OX = (W - N * CS) / 2, OY = 52, H = OY + N * CS + 24, WIN = 6;
const D4 = [[1, 0], [0, 1], [1, 1], [1, -1]];
function line(b, i, p) { const x0 = i % N, y0 = (i / N) | 0; for (const [dx, dy] of D4) { let c = 1, cells = [i]; for (const sg of [1, -1]) { let x = x0 + dx * sg, y = y0 + dy * sg; while (x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === p) { c++; cells.push(y * N + x); x += dx * sg; y += dy * sg; } } if (c >= WIN) return cells; } return null; }
function moves(s) { if (s.w) return []; const o = [], seen = new Uint8Array(N * N); let any = false;
  for (let i = 0; i < N * N; i++) if (s.b[i]) { any = true; const x0 = i % N, y0 = (i / N) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; const j = y * N + x; if (!s.b[j] && !seen[j]) { seen[j] = 1; o.push(j); } } }
  if (!any) return [((N / 2) | 0) * N + ((N / 2) | 0)]; return o; }
function play(s, j) { const b = s.b.slice(); b[j] = s.p; const win = line(b, j, s.p); const left = s.left - 1; const next = left > 0 ? { p: s.p, left } : { p: 3 - s.p, left: 2 }; const lst = s.n === 0 || s.left === 2 ? [j] : (s.lst || []).concat(j); return { b, ...next, n: s.n + 1, w: win ? s.p : 0, wl: win, full: s.n + 1 >= N * N, lst }; }
const winner = (s) => s.w || (s.full ? 3 : 0);
// Đánh giá ô: mọi cửa sổ 6 ô đi qua ô đó
function evalCell(b, j, me, left, noise) { const en = 3 - me, x0 = j % N, y0 = (j / N) | 0; let atk = 0, def = 0;
  for (const [dx, dy] of D4) for (let st = -(WIN - 1); st <= 0; st++) { let mine = 0, his = 0, ok = true;
    for (let k = 0; k < WIN; k++) { const x = x0 + dx * (st + k), y = y0 + dy * (st + k); if (x < 0 || y < 0 || x >= N || y >= N) { ok = false; break; } const v = b[y * N + x]; if (v === me) mine++; else if (v === en) his++; }
    if (!ok) continue;
    if (!his) atk += mine >= 5 ? 1e7 : mine === 4 ? (left === 2 ? 2e6 : 3000) : mine === 3 ? 700 : mine === 2 ? 70 : mine === 1 ? 7 : 1;
    if (!mine) def += his >= 5 ? 4e6 : his === 4 ? 8e5 : his === 3 ? 260 : his === 2 ? 30 : his === 1 ? 4 : 0; }
  return atk * 1.3 + def * (1 - noise * 0.5); }
function aiMove(s, lvl, cb) { const lv = Hub.get('lv', 1), noise = lvl === 'hard' ? Math.max(0, 0.45 - 0.045 * lv) : 0.9;
  const ms = moves(s); let best = ms[0], bv = -1; for (const j of ms) { const v = evalCell(s.b, j, s.p, s.left, noise) * (1 + Math.random() * noise); if (v > bv) { bv = v; best = j; } }
  (globalThis.FAST ? cb(best) : setTimeout(() => cb(best), 260)); }
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
const cellAt = (x, y) => { const c = Math.floor((x - OX) / CS), r = Math.floor((y - OY) / CS); return c >= 0 && r >= 0 && c < N && r < N ? r * N + c : null; };
boardGame({ loupe: CS, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { return { b: new Array(N * N).fill(0), p: 1, left: 1, n: 0, w: 0, wl: null, full: false }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => (s.w ? '' : T('Còn đặt ', 'Stones left: ') + s.left + T(' quân lượt này', ' this turn')),
  click(x, y, s) { const c = cellAt(x, y); return c != null && !s.b[c] ? c : null; },
  hoverAt: (x, y) => cellAt(x, y),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m); P.burst(x, y, a.p === 1 ? '#7b68c8' : '#e8536f', 6, 70, 200); Hub.sound.tone(a.p === 1 ? 620 : 480, 0.05, 'sine', 0.08); if (b.w && b.wl) for (const c of b.wl) { const [cx, cy] = pos(c); P.burst(cx, cy, '#f2c14e', 10, 120, 200); } },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n <= 41) Hub.unlock('fast'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('6 quân liền hàng để thắng · mỗi lượt đặt 2 quân', 'Six in a row wins · two stones per turn'), W / 2, 28, 13, '#655e85', 'center', 800);
    ctx.save(); ctx.shadowColor = 'rgba(120,90,40,.3)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4; { const gr = ctx.createLinearGradient(0, OY, 0, OY + N * CS); gr.addColorStop(0, '#f6ecd8'); gr.addColorStop(1, '#ead9b8'); ctx.fillStyle = gr; } ctx.beginPath(); ctx.roundRect(OX - 6, OY - 6, N * CS + 12, N * CS + 12, 12); ctx.fill(); ctx.restore();
    ctx.strokeStyle = '#d4c19c'; ctx.lineWidth = 1; ctx.beginPath(); for (let k = 0; k < N; k++) { const a = OX + k * CS + CS / 2; ctx.moveTo(a, OY + CS / 2); ctx.lineTo(a, OY + N * CS - CS / 2); ctx.moveTo(OX + CS / 2, a - OX + OY); ctx.lineTo(OX + N * CS - CS / 2, a - OX + OY); } ctx.stroke();
    ctx.fillStyle = '#c4ad80'; for (const [x, y] of [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]]) { const [a, b] = pos(y * N + x); ctx.beginPath(); ctx.arc(a, b, 3, 0, 7); ctx.fill(); }
    const lastSet = s.lst || [];
    for (let i = 0; i < N * N; i++) if (s.b[i]) { const [x, y] = pos(i); piece(ctx, x, y, CS * 0.42, s.b[i]); if (lastSet.includes(i)) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill(); } }
    if (s.wl) { ctx.strokeStyle = 'rgba(242,193,78,.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; const ps = s.wl.map(pos).sort((a, b) => a[0] - b[0] || a[1] - b[1]); ctx.beginPath(); ctx.moveTo(ps[0][0], ps[0][1]); ctx.lineTo(ps[ps.length - 1][0], ps[ps.length - 1][1]); ctx.stroke(); }
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    if (human && !s.w && ui.hover != null && !s.b[ui.hover]) { const [x, y] = pos(ui.hover); piece(ctx, x, y, CS * 0.42, s.p, true); }
  }
});
