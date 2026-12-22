// Một Nét Vẽ – kéo một đường liền từ ô xuất phát đi qua TẤT CẢ các ô trống, mỗi ô đúng một lần.
import { puzzle, rng, Hub, T, text, TOP, BOT } from './puzzle.js';
const W = 360, H = 600, NL = 80; // [w21] 40 → 80 màn (sinh tự động, đã kiểm thử)
function gen(i) {
  const n = Math.min(8, 4 + Math.floor(i / 7)), m = n + (i % 7 >= 4 && n < 8 ? 1 : 0), r = rng(3131 + i * 7177), N = n * m, blk = new Uint8Array(N);
  const pre = Math.floor(r() * (1 + n / 3)); for (let k = 0; k < pre; k++) blk[Math.floor(r() * N)] = 1;
  const nb = (c) => { const x = c % n, y = (c / n) | 0, o = []; if (x > 0) o.push(c - 1); if (x < n - 1) o.push(c + 1); if (y > 0) o.push(c - n); if (y < m - 1) o.push(c + n); return o; };
  let best = null;
  for (let t = 0; t < 30; t++) { let c; do c = Math.floor(r() * N); while (blk[c]); const seen = new Uint8Array(N), p = [c]; seen[c] = 1;
    for (;;) { const opts = nb(c).filter((d) => !seen[d] && !blk[d]); if (!opts.length) break; let bd = 9, pick = []; for (const d of opts) { const deg = nb(d).filter((e) => !seen[e] && !blk[e]).length; if (deg < bd) { bd = deg; pick = [d]; } else if (deg === bd) pick.push(d); }
      c = r() < 0.85 ? pick[Math.floor(r() * pick.length)] : opts[Math.floor(r() * opts.length)]; seen[c] = 1; p.push(c); }
    if (!best || p.length > best.length) best = p; }
  const open = new Set(best); return { n, m, block: [...Array(N).keys()].map((k) => (open.has(k) ? 0 : 1)), path: [best[0]], total: best.length, sol: best };
}
const geo = (s) => { const cs = Math.min((W - 24) / s.n, (H - TOP - BOT - 50) / s.m, 78); return { cs, ox: (W - cs * s.n) / 2, oy: TOP + (H - TOP - BOT - cs * s.m) / 2 - 8 }; };
const adj = (s, a, b) => { const ax = a % s.n, ay = (a / s.n) | 0, bx = b % s.n, by = (b / s.n) | 0; return Math.abs(ax - bx) + Math.abs(ay - by) === 1; };
function cellAt(x, y, s) { const { cs, ox, oy } = geo(s), cx = Math.floor((x - ox) / cs), cy = Math.floor((y - oy) / cs); if (cx < 0 || cy < 0 || cx >= s.n || cy >= s.m) return null; // vùng nhận nhỏ hơn ô để vẽ chéo không nhảy nhầm
  const fx = (x - ox) / cs - cx, fy = (y - oy) / cs - cy; if (fx < 0.12 || fx > 0.88 || fy < 0.12 || fy > 0.88) return null; return cy * s.n + cx; }
function step(s, c) { const p = s.path; if (c == null || s.block[c]) return null; if (p.length > 1 && c === p[p.length - 2]) return ['back']; if (p.includes(c) || !adj(s, p.at(-1), c)) return null; return ['add', c]; }
puzzle({
  box(s) { const { cs, ox, oy } = geo(s); return [ox - 12, oy - 12, cs * s.n + 24, cs * s.m + 46]; },
  W, H, count: () => NL,
  label: (m, i) => T('Màn ', 'Level ') + (i + 1) + ' / ' + NL,
  level: (m, i) => gen(i),
  down(x, y, s, ui) { const c = cellAt(x, y, s); if (c == null) return null; ui.drawing = true; const k = s.path.indexOf(c); if (k >= 0 && k < s.path.length - 1) return ['cut', k]; return step(s, c); },
  move(x, y, d, s, ui) { if (!d || !ui.drawing) return null; const c = cellAt(x, y, s); if (c == null) return null; const e = s.path.at(-1); if (c === e) return null;
    const ex = e % s.n, ey = (e / s.n) | 0, cx = c % s.n, cy = (c / s.n) | 0;
    if ((ex === cx || ey === cy) && Math.abs(ex - cx) + Math.abs(ey - cy) > 1) { // kéo nhanh: đi thẳng qua các ô ở giữa
      const dd = ex === cx ? Math.sign(cy - ey) * s.n : Math.sign(cx - ex), seq = []; let t = e; const tmp = { ...s, path: s.path.slice() };
      while (t !== c) { t += dd; const m = step(tmp, t); if (!m) break; if (m[0] === 'back') tmp.path.pop(); else tmp.path.push(t); seq.push(m); }
      return seq.length ? ['multi', seq] : null; }
    return step(s, c); },
  up(x, y, s, ui) { ui.drawing = false; return null; },
  key(c, s, ui, go) { const d = { ArrowUp: -s.n, ArrowDown: s.n, ArrowLeft: -1, ArrowRight: 1 }[c]; if (!d) return; const e = s.path.at(-1), t = e + d; if (t < 0 || t >= s.n * s.m || !adj(s, e, t)) return; go(step(s, t)); },
  apply(s, m) { if (m[0] === 'multi') { for (const q of m[1]) { if (q[0] === 'add') s.path.push(q[1]); else s.path.pop(); } Hub.sound.tone(300 + s.path.length * 12, 0.04, 'sine', 0.07); return s; } if (m[0] === 'add') { s.path.push(m[1]); Hub.sound.tone(300 + s.path.length * 12, 0.04, 'sine', 0.07); } else if (m[0] === 'back') { if (s.path.length < 2) return null; s.path.pop(); Hub.sound.tone(240, 0.03, 'sine', 0.05); } else if (m[0] === 'cut') { s.path.length = m[1] + 1; Hub.sound.play('click'); } return s; },
  solved: (s) => s.path.length === s.total,
  onSolve(mode, i) { if (i >= 27) Hub.unlock('big'); },
  hint: (s) => T('Đã nối ', 'Visited ') + s.path.length + ' / ' + s.total + T(' ô · kéo từ ô có ngôi sao', ' cells · drag from the star'),
  draw(ctx, s, ui, api) {
    const { cs, ox, oy } = geo(s), N = s.n * s.m, hue = (k) => 'hsl(' + (260 - (k / Math.max(1, s.total - 1)) * 120) + ',65%,62%)';
    ctx.fillStyle = 'rgba(108,88,191,.07)'; ctx.beginPath(); ctx.roundRect(ox - 8, oy - 8, cs * s.n + 16, cs * s.m + 16, 18); ctx.fill();
    const on = new Int16Array(N).fill(-1); s.path.forEach((c, k) => { on[c] = k; });
    for (let c = 0; c < N; c++) { const x = ox + (c % s.n) * cs, y = oy + ((c / s.n) | 0) * cs;
      if (s.block[c]) { ctx.fillStyle = '#d9d0ea'; ctx.beginPath(); ctx.roundRect(x + 3, y + 5, cs - 6, cs - 6, 8); ctx.fill(); ctx.fillStyle = '#e8e1f4'; ctx.beginPath(); ctx.roundRect(x + 3, y + 3, cs - 6, cs - 6, 8); ctx.fill(); ctx.strokeStyle = '#cfc6e2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + cs * 0.3, y + cs * 0.3); ctx.lineTo(x + cs * 0.7, y + cs * 0.7); ctx.moveTo(x + cs * 0.7, y + cs * 0.3); ctx.lineTo(x + cs * 0.3, y + cs * 0.7); ctx.stroke(); continue; }
      const k = on[c]; ctx.fillStyle = 'rgba(108,88,191,.16)'; ctx.beginPath(); ctx.roundRect(x + 3, y + 6, cs - 6, cs - 6, 10); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x + 3, y + 3, cs - 6, cs - 6, 10); ctx.fill();
      if (k >= 0) { ctx.fillStyle = hue(k); ctx.globalAlpha = 0.22; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.strokeStyle = k >= 0 ? 'rgba(255,255,255,.0)' : '#e6def5'; ctx.lineWidth = 2; ctx.stroke();
      if (k < 0) { ctx.fillStyle = '#ddd4ee'; ctx.beginPath(); ctx.arc(x + cs / 2, y + cs / 2, Math.max(2, cs * 0.05), 0, 7); ctx.fill(); } }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const px = (c) => ox + (c % s.n) * cs + cs / 2, py = (c) => oy + ((c / s.n) | 0) * cs + cs / 2;
    if (s.path.length > 1) { ctx.strokeStyle = 'rgba(53,45,92,.18)'; ctx.lineWidth = cs * 0.36; ctx.beginPath(); ctx.moveTo(px(s.path[0]), py(s.path[0]) + 3); for (let k = 1; k < s.path.length; k++) ctx.lineTo(px(s.path[k]), py(s.path[k]) + 3); ctx.stroke(); }
    ctx.lineWidth = cs * 0.36;
    for (let k = 1; k < s.path.length; k++) { const a = s.path[k - 1], b = s.path[k]; ctx.strokeStyle = hue(k); ctx.beginPath(); ctx.moveTo(px(a), py(a)); ctx.lineTo(px(b), py(b)); ctx.stroke(); }
    if (s.path.length > 1) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = cs * 0.08; ctx.beginPath(); ctx.moveTo(px(s.path[0]) - cs * 0.06, py(s.path[0]) - cs * 0.07); for (let k = 1; k < s.path.length; k++) ctx.lineTo(px(s.path[k]) - cs * 0.06, py(s.path[k]) - cs * 0.07); ctx.stroke(); }
    const st = s.path[0], e = s.path.at(-1);
    if (s.path.length === 1) { const k = (ui.t * 1.2) % 1; ctx.strokeStyle = 'rgba(123,104,200,' + (1 - k) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px(st), py(st), cs * (0.32 + k * 0.3), 0, 7); ctx.stroke(); }
    ctx.fillStyle = hue(0); ctx.beginPath(); ctx.arc(ox + (st % s.n) * cs + cs / 2, oy + ((st / s.n) | 0) * cs + cs / 2, cs * 0.3, 0, 7); ctx.fill();
    text(ctx, '★', ox + (st % s.n) * cs + cs / 2, oy + ((st / s.n) | 0) * cs + cs / 2 + cs * 0.12, cs * 0.34, '#fff', 'center', 900);
    if (s.path.length > 1) { const pulse = 1 + Math.sin(ui.t * 6) * 0.08; ctx.fillStyle = hue(s.path.length - 1); ctx.beginPath(); ctx.arc(px(e), py(e), cs * 0.24 * pulse, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px(e), py(e), cs * 0.12 * pulse, 0, 7); ctx.fill(); }
  }
});
