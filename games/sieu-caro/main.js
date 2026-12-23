// Siêu Caro – 9 bàn caro 3×3 lồng trong một bàn lớn. Ô bạn đánh quyết định bàn nhỏ đối thủ phải đi tiếp.
import { boardGame, Hub, T, text } from './board.js';
const W = 360, H = 400, S = 108, O = 18, Y0 = 40;
const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const line = (a) => { for (const [x, y, z] of L) if (a[x] && a[x] < 3 && a[x] === a[y] && a[x] === a[z]) return a[x]; return a.every(Boolean) ? 3 : 0; };
boardGame({ loupe: 36, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, ai: { easy: [200, 250], hard: [1400, 9000] },
  init: () => ({ c: new Array(81).fill(0), big: new Array(9).fill(0), next: -1, p: 1 }),
  turn: (s) => s.p,
  moves(s) { const o = []; for (let b = 0; b < 9; b++) { if (s.big[b] || (s.next >= 0 && s.next !== b)) continue; for (let i = 0; i < 9; i++) if (!s.c[b * 9 + i]) o.push(b * 9 + i); } return o; },
  play(s, m) { const c = s.c.slice(), big = s.big.slice(), b = (m / 9) | 0; c[m] = s.p; big[b] = line(c.slice(b * 9, b * 9 + 9)); const nb = m % 9; return { c, big, next: big[nb] ? -1 : nb, p: 3 - s.p }; },
  winner(s) { const w = line(s.big.map((v) => v)); if (w === 1 || w === 2) return w; if (s.big.every(Boolean)) { const a = s.big.filter((v) => v === 1).length, b = s.big.filter((v) => v === 2).length; return a > b ? 1 : b > a ? 2 : 3; } return 0; },
  score: (s) => [s.big.filter((v) => v === 1).length, s.big.filter((v) => v === 2).length],
  click(x, y) { const bx = Math.floor((x - O) / S), by = Math.floor((y - Y0) / S); if (bx < 0 || by < 0 || bx > 2 || by > 2) return null; const cx = Math.floor((x - O - bx * S - 6) / 32), cy = Math.floor((y - Y0 - by * S - 6) / 32); if (cx < 0 || cy < 0 || cx > 2 || cy > 2) return null; return (by * 3 + bx) * 9 + cy * 3 + cx; },
  onMove(m, a, b, ui, P, by) { Hub.sound.tone(by === 1 ? 620 : 460, 0.05, 'triangle', 0.1); if (b.big[(m / 9) | 0] && !a.big[(m / 9) | 0]) { const bb = (m / 9) | 0; P.burst(O + (bb % 3) * S + S / 2, Y0 + ((bb / 3) | 0) * S + S / 2, b.big[bb] === 1 ? '#7b68c8' : '#e8536f', 16, 120, 0); Hub.sound.tone(880, 0.1, 'sine', 0.12); } },
  onEnd(w, mode) { if (w === 1 && mode !== 'duo') Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (mode === 'duo') Hub.unlock('duo'); },
  draw(ctx, s, ui, t) {
    { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f6f1ff'); g.addColorStop(1, '#fdf5ef'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = 'rgba(53,45,92,.08)'; ctx.beginPath(); ctx.roundRect(O - 4, Y0 - 2, 3 * S + 8, 3 * S + 8, 16); ctx.fill();
    for (let b = 0; b < 9; b++) {
      const bx = O + (b % 3) * S, by = Y0 + ((b / 3) | 0) * S, act = !s.big[b] && (s.next < 0 || s.next === b);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(bx + 3, by + 3, S - 6, S - 6, 12); ctx.fill(); if (act) { const pu = 0.5 + 0.5 * Math.sin(t * 4), c = s.p === 1 ? '123,104,200' : '232,83,111'; ctx.fillStyle = 'rgba(' + c + ',' + (0.1 + pu * 0.06).toFixed(3) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(' + c + ',' + (0.45 + pu * 0.4).toFixed(3) + ')'; ctx.lineWidth = 2.5; ctx.stroke(); }
      ctx.strokeStyle = '#d8d0ea'; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 1; k < 3; k++) { ctx.moveTo(bx + 6 + k * 32, by + 10); ctx.lineTo(bx + 6 + k * 32, by + S - 10); ctx.moveTo(bx + 10, by + 6 + k * 32); ctx.lineTo(bx + S - 10, by + 6 + k * 32); } ctx.stroke();
      for (let i = 0; i < 9; i++) { const v = s.c[b * 9 + i]; if (!v) continue; const x = bx + 6 + (i % 3) * 32 + 16, y = by + 6 + ((i / 3) | 0) * 32 + 16; mark(ctx, x, y, 10, v, ui.last === b * 9 + i ? Math.min(1, ui.t * 6) : 1); }
      if (s.big[b] === 1 || s.big[b] === 2) { ctx.fillStyle = s.big[b] === 1 ? 'rgba(239,234,255,.85)' : 'rgba(255,234,239,.85)'; ctx.beginPath(); ctx.roundRect(bx + 3, by + 3, S - 6, S - 6, 12); ctx.fill(); mark(ctx, bx + S / 2, by + S / 2, 36, s.big[b], 1); }
      else if (s.big[b] === 3) { ctx.fillStyle = 'rgba(200,200,210,.5)'; ctx.beginPath(); ctx.roundRect(bx + 3, by + 3, S - 6, S - 6, 12); ctx.fill(); }
    }
    ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 4; ctx.beginPath(); for (let k = 1; k < 3; k++) { ctx.moveTo(O + k * S, Y0); ctx.lineTo(O + k * S, Y0 + 3 * S); ctx.moveTo(O, Y0 + k * S); ctx.lineTo(O + 3 * S, Y0 + k * S); } ctx.stroke();
    text(ctx, s.next < 0 ? T('Được đi ở bất kỳ bàn sáng nào', 'Play in any highlighted board') : T('Phải đi trong bàn được tô sáng', 'You must play in the highlighted board'), W / 2, 26, 13, '#655e85', 'center', 700);
  }
});
function mark(ctx, x, y, r, v, k) {
  const lw = Math.max(3, r / 3.2); ctx.lineCap = 'round'; r *= k;
  const path = (dx, dy) => { ctx.beginPath(); if (v === 1) { ctx.moveTo(x - r + dx, y - r + dy); ctx.lineTo(x + r + dx, y + r + dy); ctx.moveTo(x + r + dx, y - r + dy); ctx.lineTo(x - r + dx, y + r + dy); } else ctx.arc(x + dx, y + dy, r, 0, 7); };
  path(1, 2); ctx.strokeStyle = 'rgba(53,45,92,.15)'; ctx.lineWidth = lw; ctx.stroke(); path(0, 0); ctx.strokeStyle = v === 1 ? '#6c58bf' : '#e8536f'; ctx.stroke(); path(-lw * 0.18, -lw * 0.18); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = lw * 0.3; ctx.stroke();
}
