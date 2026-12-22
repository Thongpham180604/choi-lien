// Xoay Ống Nước – chạm để xoay từng đoạn ống sao cho nước từ bồn chảy tới mọi ô.
import { puzzle, rng, Hub, T, text, TOP, BOT } from './puzzle.js';
const W = 360, H = 600, NL = 72; // [w21] 36 → 72 màn (sinh tự động, đã kiểm thử)
// bit: 1 lên, 2 phải, 4 xuống, 8 trái
const DIR = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
const rot = (m, k = 1) => { for (let i = 0; i < k; i++) m = ((m << 1) | (m >> 3)) & 15; return m; };
function gen(i) {
  const n = Math.min(9, 4 + Math.floor(i / 6)), r = rng(9001 + i * 131), cells = new Array(n * n).fill(0), src = Math.floor(n / 2) * n + Math.floor(n / 2);
  const seen = new Set([src]), front = [src];
  while (front.length) { const k = Math.floor(r() * front.length), c = front[k], x = c % n, y = (c / n) | 0;
    const opts = DIR.filter(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < n && Y < n && !seen.has(Y * n + X); });
    if (!opts.length) { front.splice(k, 1); continue; }
    const [dx, dy, a, b] = opts[Math.floor(r() * opts.length)], d = (y + dy) * n + x + dx; cells[c] |= a; cells[d] |= b; seen.add(d); front.push(d); }
  const sol = cells.slice(), cur = cells.map((m) => { const k = Math.floor(r() * 4); return rot(m, k); });
  for (let c = 0; c < n * n; c++) if (cur[c] === sol[c] && sol[c] !== 5 && sol[c] !== 10 && sol[c] !== 15) cur[c] = rot(cur[c], 1 + Math.floor(r() * 3));
  return { n, src, t: cur, sol, par: cur.reduce((a, m, c) => a + minTurns(m, sol[c]), 0) };
}
function minTurns(m, goal) { for (let k = 0; k < 4; k++) if (rot(m, k) === goal) return k; return 0; }
function flow(s) { const n = s.n, on = new Uint8Array(n * n), st = [s.src]; on[s.src] = 1; let leak = false;
  while (st.length) { const c = st.pop(), x = c % n, y = (c / n) | 0; for (const [dx, dy, a, b] of DIR) { if (!(s.t[c] & a)) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) { leak = true; continue; } const d = Y * n + X; if (!(s.t[d] & b)) { leak = true; continue; } if (!on[d]) { on[d] = 1; st.push(d); } } }
  return { on, leak }; }
const geo = (n) => { const cs = Math.min((W - 24) / n, 70); return { cs, ox: (W - cs * n) / 2, oy: TOP + (H - TOP - BOT - cs * n) / 2 - 8 }; };
puzzle({
  box(s) { const { cs, ox, oy } = geo(s.n); return [ox - 12, oy - 12, cs * s.n + 24, cs * s.n + 46]; },
  W, H, count: () => NL,
  label: (m, i) => T('Màn ', 'Level ') + (i + 1) + ' / ' + NL,
  level: (m, i) => gen(i),
  par: (s) => s.par,
  down(x, y, s) { const { cs, ox, oy } = geo(s.n), c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); return c >= 0 && r >= 0 && c < s.n && r < s.n ? r * s.n + c : null; },
  key(c, s, ui, go) { const n = s.n; ui.cur = ui.cur ?? 0; const x = ui.cur % n, y = (ui.cur / n) | 0; ui.kb = true;
    if (c === 'ArrowLeft') ui.cur = y * n + Math.max(0, x - 1); if (c === 'ArrowRight') ui.cur = y * n + Math.min(n - 1, x + 1); if (c === 'ArrowUp') ui.cur = Math.max(0, y - 1) * n + x; if (c === 'ArrowDown') ui.cur = Math.min(n - 1, y + 1) * n + x;
    if (c === 'Space' || c === 'Enter') go(ui.cur); },
  apply(s, c, ui) { if (s.t[c] === 15 || s.t[c] === 0) return null; s.t[c] = rot(s.t[c]); ui.spin = ui.spin || {}; ui.spin[c] = ui.t; Hub.sound.tone(340, 0.04, 'triangle', 0.07); return s; },
  solved: (s) => { const f = flow(s); return !f.leak && f.on.every(Boolean); },
  onSolve(mode, i) { if (i >= 23) Hub.unlock('big'); },
  hint: (s) => { const f = flow(s); return T('Nước đã tới ', 'Water reaches ') + f.on.reduce((a, b) => a + b, 0) + ' / ' + s.n * s.n + T(' ô', ' tiles'); },
  draw(ctx, s, ui, api) {
    const { cs, ox, oy } = geo(s.n), n = s.n, f = flow(s), w = cs * 0.26;
    ctx.fillStyle = '#e6eef7'; ctx.beginPath(); ctx.roundRect(ox - 8, oy - 8, cs * n + 16, cs * n + 16, 14); ctx.fill();
    for (let c = 0; c < n * n; c++) { const x = ox + (c % n) * cs + cs / 2, y = oy + ((c / n) | 0) * cs + cs / 2, on = f.on[c];
      ctx.fillStyle = (c % n + ((c / n) | 0)) % 2 ? '#f5f8fc' : '#edf2f9'; ctx.fillRect(x - cs / 2, y - cs / 2, cs, cs);
      const sp = ui.spin && ui.spin[c] != null ? Math.max(0, 1 - (ui.t - ui.spin[c]) * 8) : 0;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-sp * Math.PI / 2);
      ctx.lineCap = 'round'; ctx.strokeStyle = on ? '#4a8fe0' : '#a9a3c2'; ctx.lineWidth = w;
      ctx.beginPath(); for (const [dx, dy, a] of DIR) if (s.t[c] & a) { ctx.moveTo(0, 0); ctx.lineTo(dx * cs / 2, dy * cs / 2); } ctx.stroke();
      if (on) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = w * 0.3; ctx.setLineDash([w * 0.5, w * 0.9]); ctx.lineDashOffset = -ui.t * cs * 0.8; /* nước chảy: gợn sáng trôi dọc ống */ ctx.beginPath(); for (const [dx, dy, a] of DIR) if (s.t[c] & a) { ctx.moveTo(0, 0); ctx.lineTo(dx * cs / 2, dy * cs / 2); } ctx.stroke(); ctx.setLineDash([]); }
      const deg = [1, 2, 4, 8].filter((b) => s.t[c] & b).length;
      if (deg === 1 && c !== s.src) { ctx.fillStyle = on ? '#3fb47a' : '#c9c3dd'; ctx.beginPath(); ctx.arc(0, 0, cs * 0.2, 0, 7); ctx.fill(); if (on) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-cs * 0.06, -cs * 0.06, cs * 0.05, 0, 7); ctx.fill(); } }
      ctx.restore();
      if (c === s.src) { ctx.fillStyle = '#4a8fe0'; ctx.beginPath(); ctx.roundRect(x - cs * 0.28, y - cs * 0.28, cs * 0.56, cs * 0.56, 8); ctx.fill(); text(ctx, '💧', x, y + cs * 0.1, cs * 0.3, '#fff', 'center', 400); }
      if (ui.kb && ui.cur === c) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.strokeRect(x - cs / 2 + 2, y - cs / 2 + 2, cs - 4, cs - 4); } }
    text(ctx, T('Chạm ống để xoay · đưa nước tới mọi chậu cây', 'Tap a pipe to rotate · water every plant'), W / 2, oy + cs * n + 32, 11.5, '#655e85', 'center', 700);
  }
});
