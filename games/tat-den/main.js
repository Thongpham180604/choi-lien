// Tắt Đèn – chạm một đèn sẽ đảo trạng thái nó và 4 đèn kề bên. Tắt hết đèn để qua màn.
import { puzzle, rng, Hub, T, text, TOP, BOT } from './puzzle.js';
const W = 360, H = 600, N = 30;
const SIZE = { s5: 5, s6: 6, s7: 7 };
function gen(n, i, seed) { const r = rng(seed * 7919 + i * 104729 + n), b = new Array(n * n).fill(0), k = Math.min(n * n - 2, 2 + Math.floor(i * (n === 5 ? 0.45 : 0.6))), used = new Set();
  while (used.size < k) used.add(Math.floor(r() * n * n));
  for (const c of used) press(b, n, c); if (b.every((v) => !v)) press(b, n, 0); return { n, b, par: used.size }; }
function press(b, n, c) { const x = c % n, y = (c / n) | 0; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n) b[Y * n + X] ^= 1; } }
const geo = (n) => { const cs = Math.min((W - 30) / n, 64), ox = (W - cs * n) / 2, oy = TOP + (H - TOP - BOT - cs * n) / 2 - 6; return { cs, ox, oy }; };
puzzle({
  W, H, modes: [['s5', '5×5', '5×5'], ['s6', '6×6', '6×6'], ['s7', '7×7', '7×7']], count: () => N,
  level: (m, i) => gen(SIZE[m], i, 11),
  par: (s) => s.par,
  down(x, y, s) { const { cs, ox, oy } = geo(s.n), c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); return c >= 0 && r >= 0 && c < s.n && r < s.n ? r * s.n + c : null; },
  key(c, s, ui, go) { const n = s.n; ui.cur = ui.cur ?? 0; const x = ui.cur % n, y = (ui.cur / n) | 0;
    if (c === 'ArrowLeft') ui.cur = y * n + Math.max(0, x - 1); if (c === 'ArrowRight') ui.cur = y * n + Math.min(n - 1, x + 1); if (c === 'ArrowUp') ui.cur = Math.max(0, y - 1) * n + x; if (c === 'ArrowDown') ui.cur = Math.min(n - 1, y + 1) * n + x;
    if (c === 'Space' || c === 'Enter') go(ui.cur); ui.kb = true; },
  apply(s, c, ui) { press(s.b, s.n, c); ui.last = c; ui.lt = ui.t; Hub.sound.tone(s.b[c] ? 620 : 380, 0.05, 'sine', 0.08); return s; },
  solved: (s) => s.b.every((v) => !v),
  onSolve(mode, i, moves, s) { if (mode === 's7' && i >= 9) Hub.unlock('big'); },
  hint: (s) => T('Đèn còn sáng: ', 'Lights on: ') + s.b.filter(Boolean).length,
  draw(ctx, s, ui) {
    const { cs, ox, oy } = geo(s.n), n = s.n;
    ctx.fillStyle = '#2b2546'; ctx.beginPath(); ctx.roundRect(ox - 10, oy - 10, cs * n + 20, cs * n + 20, 18); ctx.fill();
    for (let k = 0; k < n * n; k++) { const x = ox + (k % n) * cs + cs / 2, y = oy + ((k / n) | 0) * cs + cs / 2, on = s.b[k], r = cs * 0.38;
      const pulse = ui.last === k ? Math.max(0, 1 - (ui.t - ui.lt) * 4) : 0;
      if (on) { const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.5); g.addColorStop(0, 'rgba(255,230,140,.75)'); g.addColorStop(1, 'rgba(255,230,140,0)'); ctx.fillStyle = g; ctx.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3); }
      ctx.fillStyle = on ? '#ffd966' : '#463d6e'; ctx.beginPath(); ctx.roundRect(x - r - pulse * 3, y - r - pulse * 3, (r + pulse * 3) * 2, (r + pulse * 3) * 2, r * 0.5); ctx.fill();
      if (on) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, 7); ctx.fill(); }
      if (ui.kb && ui.cur === k) { ctx.strokeStyle = '#5ad8d0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x - r - 4, y - r - 4, r * 2 + 8, r * 2 + 8, r * 0.6); ctx.stroke(); } }
    text(ctx, T('Tắt hết đèn! Mỗi lần chạm đảo đèn đó và 4 đèn kề', 'Turn every light off! A tap flips it and its 4 neighbours'), W / 2, oy + cs * n + 34, 11.5, '#655e85', 'center', 700);
  }
});
