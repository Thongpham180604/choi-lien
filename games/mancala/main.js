// Mancala – bốc hết hạt trong một hố rồi rải ngược chiều kim đồng hồ, mỗi hố một hạt. Hạt cuối rơi vào kho mình thì đi tiếp; rơi vào hố trống bên mình thì ăn cả hạt hố đối diện.
import { boardGame, Hub, T, text } from './board.js';
const W = 360, H = 420, CX = 180;
// 0..5 hố người 1 (dưới, trái→phải), 6 kho người 1, 7..12 hố người 2 (trên, phải→trái), 13 kho người 2
const pitXY = (i) => (i < 6 ? [62 + i * 47, 300] : i === 6 ? [330, 220] : i < 13 ? [62 + (12 - i) * 47, 140] : [30, 220]);
function sow(s, i) {
  const a = s.a.slice(), p = s.p, skip = p === 1 ? 13 : 6; let n = a[i], k = i; a[i] = 0;
  while (n) { k = (k + 1) % 14; if (k === skip) continue; a[k]++; n--; }
  let again = (p === 1 && k === 6) || (p === 2 && k === 13), cap = 0;
  const mine = p === 1 ? k < 6 : k > 6 && k < 13;
  if (!again && mine && a[k] === 1 && a[12 - k] > 0) { cap = a[12 - k] + 1; a[p === 1 ? 6 : 13] += cap; a[k] = 0; a[12 - k] = 0; }
  // hết hạt một bên: gom phần còn lại
  const s1 = a.slice(0, 6).reduce((x, y) => x + y, 0), s2 = a.slice(7, 13).reduce((x, y) => x + y, 0), end = !s1 || !s2;
  if (end) { a[6] += s1; a[13] += s2; for (let q = 0; q < 13; q++) if (q !== 6) a[q] = 0; }
  return { a, p: again && !end ? p : 3 - p, end, cap, last: k };
}
boardGame({
  W, H, ai: { easy: [250, 400], hard: [1300, 8000] }, maxDepth: 200,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Người dưới', 'Bottom') : T('Người trên', 'Top')) : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init: () => ({ a: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], p: 1, end: false }),
  turn: (s) => s.p,
  moves(s) { if (s.end) return []; const o = []; for (let i = 0; i < 6; i++) { const k = s.p === 1 ? i : 7 + i; if (s.a[k]) o.push(k); } return o; },
  play: sow,
  winner(s) { if (!s.end) return 0; return s.a[6] > s.a[13] ? 1 : s.a[13] > s.a[6] ? 2 : 3; },
  judge(s) { return s.a[6] > s.a[13] ? 1 : s.a[13] > s.a[6] ? 2 : 3; },
  score: (s) => [s.a[6], s.a[13]],
  click(x, y, s) { for (let i = 0; i < 13; i++) { if (i === 6) continue; const [px, py] = pitXY(i); if (Math.hypot(x - px, y - py) < 24) return i; } return null; },
  onMove(m, a, b, ui, P, by) { const [x, y] = pitXY(b.last); if (b.cap) { P.burst(x, y, '#f2c14e', 14, 120, 0); P.text(x, y - 30, '+' + b.cap, '#e8862a'); Hub.sound.tone(300, 0.16, 'square', 0.1); if (by === 1 && b.cap >= 6) Hub.unlock('steal'); } else if (b.p === a.p) { P.text(x, y - 40, T('Đi tiếp!', 'Again!'), '#6c58bf'); Hub.sound.tone(880, 0.1, 'triangle', 0.12); } else Hub.sound.tone(520, 0.05, 'triangle', 0.08); for (let k = 0; k < Math.min(6, a.a[m]); k++) setTimeout(() => Hub.sound.tone(700 + k * 40, 0.03, 'sine', 0.05), k * 50); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.a[6] >= 30) Hub.unlock('big'); } },
  draw(ctx, s, ui) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#c99a62'; ctx.beginPath(); ctx.roundRect(6, 96, W - 12, 248, 40); ctx.fill(); ctx.fillStyle = '#d9ad74'; ctx.beginPath(); ctx.roundRect(12, 102, W - 24, 236, 36); ctx.fill();
    const can = new Set((s.end ? [] : [0, 1, 2, 3, 4, 5].map((i) => (s.p === 1 ? i : 7 + i))).filter((k) => s.a[k]));
    for (let i = 0; i < 14; i++) { const [x, y] = pitXY(i), store = i === 6 || i === 13;
      ctx.fillStyle = '#a8784a'; ctx.beginPath(); if (store) ctx.roundRect(x - 22, y - 70, 44, 140, 22); else ctx.arc(x, y, 21, 0, 7); ctx.fill();
      if (can.has(i) && (ui.mode === 'duo' || s.p === 1)) { ctx.strokeStyle = s.p === 1 ? '#7b68c8' : '#e8536f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 24, 0, 7); ctx.stroke(); }
      const n = s.a[i]; for (let k = 0; k < Math.min(n, store ? 24 : 12); k++) { const a = k * 2.4 + i, r = store ? 6 + (k % 4) * 3 : 4 + (k % 3) * 4.5; const gx = x + Math.cos(a) * r * (store ? 1.2 : 1), gy = y + Math.sin(a) * r * (store ? 3.5 : 1); ctx.fillStyle = ['#7b68c8', '#3fb47a', '#f2c14e', '#e8536f', '#4a8fe0'][k % 5]; ctx.beginPath(); ctx.arc(gx, gy, 4.2, 0, 7); ctx.fill(); }
      text(ctx, String(n), x, store ? y + (i === 6 ? 92 : -80) : y + (i < 6 ? 42 : -30), store ? 18 : 14, '#352d5c', 'center', 900); }
    text(ctx, (ui.mode === 'duo' ? T('Trên', 'Top') : T('Máy', 'CPU')) + ': ' + s.a[13], W / 2, 40, 16, '#e8536f', 'center', 900);
    text(ctx, (ui.mode === 'duo' ? T('Dưới', 'Bottom') : T('Bạn', 'You')) + ': ' + s.a[6], W / 2, 392, 16, '#6c58bf', 'center', 900);
    text(ctx, '→', W / 2, 360, 16, '#9a92b8', 'center', 900); text(ctx, '←', W / 2, 84, 16, '#9a92b8', 'center', 900);
  }
});
