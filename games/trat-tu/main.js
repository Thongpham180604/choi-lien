// Trật Tự & Hỗn Loạn – bàn 6×6, cả hai đều được đặt X hoặc O. Phe Trật Tự (bạn) cần 5 ký hiệu giống nhau thẳng hàng; phe Hỗn Loạn thắng nếu lấp đầy bàn mà không có hàng 5 nào.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, button, inRect } from './grid.js';
const N = 6, CS = 52, W = 360, OX = (W - N * CS) / 2, OY = 56, H = OY + N * CS + 86;
const LINES = []; { const d = [[1, 0], [0, 1], [1, 1], [1, -1]]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy] of d) { const ex = x + 4 * dx, ey = y + 4 * dy; if (ex < 0 || ey < 0 || ex >= N || ey >= N) continue; LINES.push([0, 1, 2, 3, 4].map((k) => (y + k * dy) * N + x + k * dx)); } }
const BY = Array.from({ length: N * N }, () => []); LINES.forEach((l, k) => l.forEach((c) => BY[c].push(k)));
function moves(s) { if (s.w) return []; const o = []; for (let i = 0; i < N * N; i++) if (!s.b[i]) { o.push(i * 2); o.push(i * 2 + 1); } return o; }
function play(s, m) { const i = m >> 1, v = (m & 1) + 1, b = s.b.slice(); b[i] = v; let wl = null; for (const k of BY[i]) if (LINES[k].every((c) => b[c] === v)) { wl = LINES[k]; break; } const n = s.n + 1; return { b, p: 3 - s.p, n, w: wl ? 1 : n >= N * N ? 2 : 0, wl }; }
const winner = (s) => s.w;
// hàng còn "sống" = chưa lẫn cả X lẫn O
function live(b) { let n = 0, best = 0; for (const l of LINES) { let x = 0, o = 0; for (const c of l) { if (b[c] === 1) x++; else if (b[c] === 2) o++; } if (x && o) continue; n++; best = Math.max(best, x + o); } return [n, best]; }
function judge(s) { const [n, best] = live(s.b); return n > 0 && best >= 3 ? 1 : 2; }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; if (Math.random() < 0.4) return ms[(Math.random() * ms.length) | 0];
  // Trật Tự: hoàn thành/nối hàng; Hỗn Loạn: chặn hàng sống nhiều quân nhất
  let best = ms[0], bv = -1e9; for (let k = 0; k < 10; k++) { const m = ms[(Math.random() * ms.length) | 0], t = play(s, m); if (t.w === 1 && s.p === 1) return m; const [n, b] = live(t.b); const v = s.p === 1 ? n + b * 6 : -n - b * 6; if (v > bv) { bv = v; best = m; } } return best; }
// k: tiến độ nét vẽ 0..1 (ký hiệu vừa đặt được "viết" ra bằng nét bút)
const SYM = (ctx, x, y, v, r, c, k = 1) => { ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); if (v === 1) { const a = Math.min(1, k * 2), b = Math.max(0, k * 2 - 1); ctx.moveTo(x - r, y - r); ctx.lineTo(x - r + 2 * r * a, y - r + 2 * r * a); if (b > 0) { ctx.moveTo(x + r, y - r); ctx.lineTo(x + r - 2 * r * b, y - r + 2 * r * b); } } else ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + 6.2832 * k); ctx.stroke(); ctx.lineCap = 'butt'; };
let BG = null;
const BX = [W / 2 - 110, OY + N * CS + 22, 100, 40], BO = [W / 2 + 10, OY + N * CS + 22, 100, 40];
boardGame({
  W, H, ai: { easy: [300, 500], hard: [1500, 7000] }, maxDepth: 36, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Trật Tự', 'Order') : T('Hỗn Loạn', 'Chaos')) : p === 1 ? T('Bạn (Trật Tự)', 'You (Order)') : T('Máy (Hỗn Loạn)', 'CPU (Chaos)')),
  init: () => ({ b: new Array(N * N).fill(0), p: 1, n: 0, w: 0, sym: 1 }),
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Đang chọn ', 'Placing ') + (s.sym === 2 ? 'O' : 'X'),
  click(x, y, s, ui) { if (inRect(x, y, BX)) { s.sym = 1; return null; } if (inRect(x, y, BO)) { s.sym = 2; return null; } const c = cellAt(x, y, OX, OY, CS, N); if (c == null || s.b[c]) return null; return c * 2 + ((s.sym || 1) - 1); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  key(c, s) { if (c === 'KeyX') s.sym = 1; if (c === 'KeyO') s.sym = 2; },
  onMove(m, a, b, ui, P, by) { const i = m >> 1; P.burst(OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2, by === 1 ? '#7b68c8' : '#e8536f', 8, 100, 0); b.sym = a.sym; Hub.sound.tone(by === 1 ? 560 : 420, 0.06, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n <= 14) Hub.unlock('fast'); } },
  draw(ctx, s, ui, t) {
    if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#fdfaf7'); BG.addColorStop(1, '#f1ebfa'); } ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Trật Tự cần 5 ký hiệu giống nhau thẳng hàng · Hỗn Loạn ngăn lại', 'Order needs 5 matching in a row · Chaos stops it'), W / 2, 32, 12, '#655e85', 'center', 800);
    ctx.fillStyle = '#d8cdef'; ctx.beginPath(); ctx.roundRect(OX - 6, OY - 6, N * CS + 12, N * CS + 12, 12); ctx.fill();
    for (let i = 0; i < N * N; i++) { const x = OX + (i % N) * CS, y = OY + ((i / N) | 0) * CS; ctx.fillStyle = (i % N + ((i / N) | 0)) % 2 ? '#e9e1f7' : '#f3eefb'; ctx.fillRect(x, y, CS, CS);
      if (s.wl && s.wl.includes(i)) { ctx.fillStyle = 'rgba(242,193,78,.45)'; ctx.fillRect(x, y, CS, CS); } if (ui.last != null && ui.last >> 1 === i) { ctx.fillStyle = 'rgba(242,193,78,.25)'; ctx.fillRect(x, y, CS, CS); }
      if (s.b[i]) SYM(ctx, x + CS / 2, y + CS / 2, s.b[i], CS * 0.27, s.b[i] === 1 ? '#352d5c' : '#7b68c8', ui.last != null && ui.last >> 1 === i ? Math.min(1, ui.t * 4) : 1); }
    if (s.wl) { const a = s.wl[0], b = s.wl[4], k = Math.min(1, ui.t * 2.5), ax = OX + (a % N) * CS + CS / 2, ay = OY + ((a / N) | 0) * CS + CS / 2, bx = OX + (b % N) * CS + CS / 2, by = OY + ((b / N) | 0) * CS + CS / 2; ctx.strokeStyle = 'rgba(232,83,111,.85)'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k); ctx.stroke(); ctx.lineCap = 'butt'; }
    const me = ui.mode === 'duo' || s.p === 1; if (me && ui.hover != null && !s.b[ui.hover] && !s.w) { ctx.globalAlpha = 0.3; SYM(ctx, OX + (ui.hover % N) * CS + CS / 2, OY + ((ui.hover / N) | 0) * CS + CS / 2, s.sym || 1, CS * 0.27, '#352d5c'); ctx.globalAlpha = 1; }
    button(ctx, ...BX, '✕  X', { bg: (s.sym || 1) === 1 ? '#352d5c' : '#c9bfe0' }); button(ctx, ...BO, '◯  O', { bg: s.sym === 2 ? '#7b68c8' : '#c9bfe0' });
    text(ctx, T('Chọn ký hiệu rồi chạm ô (phím X / O)', 'Pick a symbol, then tap a cell (X / O keys)'), W / 2, OY + N * CS + 80, 11, '#655e85', 'center', 700);
  }
});
