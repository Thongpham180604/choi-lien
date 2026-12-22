// Thắp Đèn – đặt đèn vào ô trắng để chiếu sáng toàn bộ bảng. Đèn chiếu thẳng 4 hướng tới khi gặp tường; hai đèn không được chiếu vào nhau; ô tường có số cho biết đúng bấy nhiêu đèn kề bên (lối chơi kiểu Akari).
import { puzzle, rng, Hub, T, text, TOP } from './puzzle.js';
const W = 360, H = 620, N = 30, SIZE = { s7: 7, s9: 9, s10: 10 };
const WALL = -1; // ô tường: -1 không số, 0..4 có số (lưu ở s.num)
function rays(s, c, fn) { const n = s.n, x0 = c % n, y0 = (c / n) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let x = x0 + dx, y = y0 + dy; while (x >= 0 && y >= 0 && x < n && y < n && !s.wall[y * n + x]) { fn(y * n + x); x += dx; y += dy; } } }
function gen(n, i, seed) { const r = rng(seed * 7919 + i * 104729 + n * 31), wall = new Array(n * n).fill(false), dens = 0.16 + Math.min(0.08, i * 0.003);
  for (let c = 0; c < n * n; c++) if (r() < dens) { wall[c] = true; wall[n * n - 1 - c] = true; } // đối xứng tâm cho đẹp
  const s = { n, wall }, lit = new Array(n * n).fill(false), lamp = new Array(n * n).fill(false), order = [...Array(n * n).keys()];
  for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  for (const c of order) if (!wall[c] && !lit[c]) { lamp[c] = true; lit[c] = true; rays(s, c, (q) => (lit[q] = true)); }
  const show = Math.max(0.35, 0.95 - i * 0.02), num = new Array(n * n).fill(WALL);
  for (let c = 0; c < n * n; c++) if (wall[c]) { const x = c % n, y = (c / n) | 0; let k = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n && lamp[Y * n + X]) k++; } if (r() < show || k === 0 && r() < 0.5 || k >= 3) num[c] = k; }
  return { n, wall, num, b: new Array(n * n).fill(0), par: lamp.filter(Boolean).length, sol: lamp.map((v) => (v ? 1 : 0)) }; } // b: 0 trống, 1 đèn, 2 dấu chấm
function light(s) { const L = new Array(s.n * s.n).fill(0); for (let c = 0; c < s.n * s.n; c++) if (s.b[c] === 1) { L[c]++; rays(s, c, (q) => L[q]++); } return L; }
function check(s) { const n = s.n, L = light(s), clash = new Set(), numBad = new Set(), numOk = new Set();
  for (let c = 0; c < n * n; c++) if (s.b[c] === 1) rays(s, c, (q) => { if (s.b[q] === 1) { clash.add(c); clash.add(q); } });
  for (let c = 0; c < n * n; c++) if (s.wall[c] && s.num[c] >= 0) { const x = c % n, y = (c / n) | 0; let k = 0, free = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n) { const q = Y * n + X; if (s.b[q] === 1) k++; else if (!s.wall[q] && s.b[q] === 0) free++; } }
    if (k > s.num[c] || k + free < s.num[c]) numBad.add(c); else if (k === s.num[c]) numOk.add(c); }
  let dark = 0; for (let c = 0; c < n * n; c++) if (!s.wall[c] && !L[c]) dark++; return { L, clash, numBad, numOk, dark }; }
const geo = (n) => { const cs = Math.min(Math.floor((W - 24) / n), 56); return { cs, ox: (W - cs * n) / 2, oy: TOP + 20 }; };
puzzle({ tl: [75, 150, 240], /* [w21] giây chuẩn của Thử thách giờ theo chế độ */
  W, H, modes: [['s7', '7×7', '7×7'], ['s9', '9×9', '9×9'], ['s10', '10×10', '10×10']], count: () => N,
  level: (m, i) => gen(SIZE[m], i, 3), par: (s) => s.par,
  down(x, y, s, ui) { const n = s.n, { cs, ox, oy } = geo(n), c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); if (c < 0 || r < 0 || c >= n || r >= n) return null; const q = r * n + c; ui.cur = q; return s.wall[q] ? null : q; },
  key(c, s, ui, go) { const n = s.n; ui.cur = ui.cur ?? 0; const x = ui.cur % n, y = (ui.cur / n) | 0; ui.kb = true;
    if (c === 'ArrowLeft') ui.cur = y * n + Math.max(0, x - 1); if (c === 'ArrowRight') ui.cur = y * n + Math.min(n - 1, x + 1); if (c === 'ArrowUp') ui.cur = Math.max(0, y - 1) * n + x; if (c === 'ArrowDown') ui.cur = Math.min(n - 1, y + 1) * n + x;
    if ((c === 'Space' || c === 'Enter') && !s.wall[ui.cur]) go(ui.cur); },
  apply(s, c) { if (s.wall[c]) return null; s.b[c] = (s.b[c] + 1) % 3; Hub.sound.tone(s.b[c] === 1 ? 780 : s.b[c] === 2 ? 420 : 300, 0.05, 'sine', 0.08); return s; },
  solved: (s) => { const k = check(s); if (k.dark || k.clash.size || k.numBad.size) return false; for (let c = 0; c < s.n * s.n; c++) if (s.num[c] >= 0 && !k.numOk.has(c)) return false; return true; },
  onSolve(mode, i, moves, s) { if (mode === 's10' && i >= 19) Hub.unlock('bright'); },
  hint: (s) => { const k = check(s); return T('Ô còn tối: ', 'Dark cells: ') + k.dark + (k.clash.size ? T(' · ⚠️ đèn chiếu vào nhau', ' · ⚠️ lamps see each other') : ''); },
  draw(ctx, s, ui) { const n = s.n, { cs, ox, oy } = geo(n), k = check(s);
    ctx.fillStyle = 'rgba(53,45,92,.16)'; ctx.beginPath(); ctx.roundRect(ox - 8, oy - 0, cs * n + 16, cs * n + 14, 15); ctx.fill(); /* [w20] bóng khay */ ctx.fillStyle = '#2b2546'; ctx.beginPath(); ctx.roundRect(ox - 5, oy - 5, cs * n + 10, cs * n + 10, 12); ctx.fill();
    for (let c = 0; c < n * n; c++) { const x = ox + (c % n) * cs, y = oy + ((c / n) | 0) * cs;
      if (s.wall[c]) { ctx.fillStyle = '#3d3560'; ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x + 1, y + 1, cs - 2, 3); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 1, y + cs - 4, cs - 2, 3); if (s.num[c] >= 0) text(ctx, String(s.num[c]), x + cs / 2, y + cs / 2 + 1, cs * 0.5, k.numBad.has(c) ? '#ff7a95' : k.numOk.has(c) ? '#7ee0a8' : '#fff', 'center', 900); continue; }
      ctx.fillStyle = k.L[c] ? '#fff1b8' : '#f7f3fd'; ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2); if (k.L[c]) { ctx.fillStyle = 'rgba(255,200,80,' + (0.12 + 0.06 * Math.sin(ui.t * 3 + c * 0.7)).toFixed(3) + ')'; ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2); } else { ctx.fillStyle = 'rgba(53,45,92,.04)'; ctx.fillRect(x + 1, y + cs - 4, cs - 2, 3); }
      if (s.b[c] === 1) { const cx = x + cs / 2, cy = y + cs / 2, r = cs * 0.3, bad = k.clash.has(c); const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 1.6); g.addColorStop(0, bad ? 'rgba(232,83,111,.5)' : 'rgba(255,214,90,.9)'); g.addColorStop(1, 'rgba(255,214,90,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, cs, cs);
        ctx.fillStyle = bad ? '#e8536f' : '#f2a93c'; ctx.beginPath(); ctx.arc(cx, cy - r * 0.15, r * 0.72, 0, 7); ctx.fill(); ctx.fillStyle = '#8a83a8'; ctx.fillRect(cx - r * 0.35, cy + r * 0.45, r * 0.7, r * 0.4); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(cx - r * 0.25, cy - r * 0.4, r * 0.18, 0, 7); ctx.fill(); }
      else if (s.b[c] === 2) { ctx.fillStyle = '#a79fc0'; ctx.beginPath(); ctx.arc(x + cs / 2, y + cs / 2, Math.max(2.5, cs * 0.07), 0, 7); ctx.fill(); }
      if (ui.kb && ui.cur === c) { ctx.strokeStyle = '#5ad8d0'; ctx.lineWidth = 3; ctx.strokeRect(x + 2.5, y + 2.5, cs - 5, cs - 5); } }
    text(ctx, T('Chạm: đèn → dấu chấm (ô chắc chắn không có đèn) → trống', 'Tap: lamp → dot (no lamp here) → empty'), W / 2, oy + n * cs + 26, 11.5, '#655e85', 'center', 700);
    text(ctx, T('Số trên tường = số đèn ở 4 ô kề · đèn không chiếu vào nhau', 'Wall number = lamps next to it · lamps must not see each other'), W / 2, oy + n * cs + 44, 11, '#8a83a8', 'center', 700);
  }
});
