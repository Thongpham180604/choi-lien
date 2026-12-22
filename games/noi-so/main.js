// Nối Số – điền các số 1 → N thành một đường đi liền mạch: mỗi số kề (trên/dưới/trái/phải) với số tiếp theo. Kéo từ một số sang ô trống để viết số kế tiếp (lối chơi kiểu Numbrix).
import { puzzle, rng, Hub, T, text, TOP } from './puzzle.js';
const W = 360, H = 620, N = 30, SIZE = { s5: 5, s6: 6, s7: 7 };
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function hamPath(n, r) { const nb = (c) => { const x = c % n, y = (c / n) | 0, o = []; for (const [dx, dy] of D4) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n) o.push(Y * n + X); } return o; };
  for (let tries = 0; tries < 400; tries++) { const used = new Uint8Array(n * n), path = [Math.floor(r() * n * n)]; used[path[0]] = 1;
    while (path.length < n * n) { const opts = nb(path[path.length - 1]).filter((q) => !used[q]); if (!opts.length) break;
      let best = [], bd = 9; for (const q of opts) { const d = nb(q).filter((z) => !used[z] && z !== q).length; if (d < bd) { bd = d; best = [q]; } else if (d === bd) best.push(q); }
      const q = r() < 0.85 ? best[Math.floor(r() * best.length)] : opts[Math.floor(r() * opts.length)]; used[q] = 1; path.push(q); }
    if (path.length === n * n) return path; }
  return null; }
function gen(n, i, seed) { const r = rng(seed * 7919 + i * 104729 + n * 31), path = hamPath(n, r), sol = new Array(n * n); path.forEach((c, k) => (sol[c] = k + 1));
  const frac = Math.max(0.2, 0.55 - i * 0.012), b = new Array(n * n).fill(0); b[path[0]] = 1; b[path[n * n - 1]] = n * n;
  for (let c = 0; c < n * n; c++) if (r() < frac) b[c] = sol[c];
  // không để quá 3 số liên tiếp bị ẩn ở màn dễ
  if (i < 10) for (let k = 0; k < n * n; k += 4) b[path[k]] = k + 1;
  return { n, fix: b.map((v) => v > 0), b, max: n * n, sol }; }
function where(s) { const w = new Array(s.max + 2).fill(-1); s.b.forEach((v, c) => { if (v) w[v] = c; }); return w; }
const adj = (n, a, b) => Math.abs((a % n) - (b % n)) + Math.abs(((a / n) | 0) - ((b / n) | 0)) === 1;
function bad(s) { const n = s.n, w = where(s), o = new Set(); for (let v = 1; v < s.max; v++) if (w[v] >= 0 && w[v + 1] >= 0 && !adj(n, w[v], w[v + 1])) { o.add(w[v]); o.add(w[v + 1]); } return o; }
const geo = (n) => { const cs = Math.min(Math.floor((W - 30) / n), 62); return { cs, ox: (W - cs * n) / 2, oy: TOP + 22 }; };
const cellOf = (s, x, y) => { const { cs, ox, oy } = geo(s.n), c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); return c >= 0 && r >= 0 && c < s.n && r < s.n ? r * s.n + c : null; };
function stepTo(s, from, to, ui) { if (to == null || from == null || !adj(s.n, from, to) || s.b[to]) return null; const v = s.b[from], w = where(s);
  const up = v < s.max && w[v + 1] < 0, dn = v > 1 && w[v - 1] < 0; let nv = null;
  if (ui.dir === 1 && up) nv = v + 1; else if (ui.dir === -1 && dn) nv = v - 1; else if (up) nv = v + 1; else if (dn) nv = v - 1;
  if (nv == null) return null; ui.dir = nv > v ? 1 : -1; return ['set', to, nv]; }
puzzle({ tl: [45, 75, 120], /* [w21] giây chuẩn của Thử thách giờ theo chế độ */
  W, H, modes: [['s5', '5×5', '5×5'], ['s6', '6×6', '6×6'], ['s7', '7×7', '7×7']], count: () => N,
  level: (m, i) => gen(SIZE[m], i, 13),
  down(x, y, s, ui) { const c = cellOf(s, x, y); if (c == null) { ui.sel = null; return null; }
    if (s.b[c]) { ui.sel = c; ui.drag = true; ui.dir = 0; ui.moved = false; return null; }
    if (ui.sel != null && s.b[ui.sel]) { const m = stepTo(s, ui.sel, c, ui); if (m) { ui.sel = c; return m; } } ui.sel = null; return null; },
  move(x, y, isDown, s, ui) { if (!isDown || !ui.drag || ui.sel == null) return null; const c = cellOf(s, x, y); if (c == null || c === ui.sel) return null;
    if (s.b[c] && adj(s.n, ui.sel, c)) { ui.sel = c; return null; } const m = stepTo(s, ui.sel, c, ui); if (m) { ui.sel = c; ui.moved = true; } return m; },
  up(x, y, s, ui) { const c = cellOf(s, x, y), was = ui.drag; ui.drag = false; if (was && !ui.moved && c === ui.sel && s.b[c] && !s.fix[c] && ui.tapSel === c) { ui.tapSel = null; ui.sel = null; return ['clr', c]; } if (was && !ui.moved) ui.tapSel = c; return null; },
  apply(s, m, ui) { if (m[0] === 'set') { s.b[m[1]] = m[2]; Hub.sound.tone(300 + (m[2] / s.max) * 700, 0.04, 'sine', 0.07); return s; }
    if (s.fix[m[1]] || !s.b[m[1]]) return null; // xoá ô này và mọi số do người chơi điền nối tiếp sau nó? chỉ xoá ô này
    s.b[m[1]] = 0; Hub.sound.tone(250, 0.05, 'triangle', 0.07); return s; },
  solved: (s) => s.b.every((v) => v) && bad(s).size === 0,
  onSolve(mode, i) { if (mode === 's7' && i >= 19) Hub.unlock('snake'); },
  hint: (s) => T('Còn ', '') + s.b.filter((v) => !v).length + T(' ô trống', ' empty cells'),
  draw(ctx, s, ui) { const n = s.n, { cs, ox, oy } = geo(n), B = bad(s), w = where(s);
    ctx.fillStyle = 'rgba(53,45,92,.16)'; ctx.beginPath(); ctx.roundRect(ox - 9, oy - 1, cs * n + 18, cs * n + 16, 17); ctx.fill(); /* [w20] bóng khay */ ctx.fillStyle = '#d8cdef'; ctx.beginPath(); ctx.roundRect(ox - 6, oy - 6, cs * n + 12, cs * n + 12, 14); ctx.fill();
    for (let c = 0; c < n * n; c++) { const x = ox + (c % n) * cs, y = oy + ((c / n) | 0) * cs, v = s.b[c];
      ctx.fillStyle = ui.sel === c ? '#fff2c9' : s.fix[c] ? '#e9e1f7' : v ? '#fbfaff' : '#fff'; ctx.beginPath(); ctx.roundRect(x + 2, y + 2, cs - 4, cs - 4, 8); ctx.fill(); }
    // nét nối các số liên tiếp
    ctx.strokeStyle = 'rgba(123,104,200,.28)'; ctx.lineWidth = cs * 0.16; ctx.lineCap = 'round'; ctx.beginPath();
    for (let v = 1; v < s.max; v++) { const a = w[v], b = w[v + 1]; if (a >= 0 && b >= 0 && adj(n, a, b)) { ctx.moveTo(ox + (a % n) * cs + cs / 2, oy + ((a / n) | 0) * cs + cs / 2); ctx.lineTo(ox + (b % n) * cs + cs / 2, oy + ((b / n) | 0) * cs + cs / 2); } } ctx.stroke();
    for (let c = 0; c < n * n; c++) { const x = ox + (c % n) * cs, y = oy + ((c / n) | 0) * cs, v = s.b[c];
      if (v) { const hue = 255 - (v / s.max) * 120; text(ctx, String(v), x + cs / 2, y + cs / 2 + 1, cs * (v >= 10 ? 0.38 : 0.44), B.has(c) ? '#e8536f' : s.fix[c] ? '#352d5c' : 'hsl(' + hue + ',55%,52%)', 'center', 900); } }
    if (ui.sel != null && s.b[ui.sel]) { const v = s.b[ui.sel]; for (const [dx, dy] of D4) { const X = (ui.sel % n) + dx, Y = ((ui.sel / n) | 0) + dy; if (X < 0 || Y < 0 || X >= n || Y >= n || s.b[Y * n + X]) continue; if ((v < s.max && w[v + 1] < 0) || (v > 1 && w[v - 1] < 0)) { ctx.fillStyle = 'rgba(242,193,78,.5)'; ctx.beginPath(); ctx.arc(ox + X * cs + cs / 2, oy + Y * cs + cs / 2, cs * 0.12, 0, 7); ctx.fill(); } } }
    text(ctx, T('Kéo từ một số sang ô trống kề bên để viết số tiếp theo', 'Drag from a number into an empty neighbour to write the next one'), W / 2, oy + n * cs + 28, 11.5, '#655e85', 'center', 700);
    text(ctx, T('Chạm 2 lần vào số bạn đã điền để xoá', 'Tap a number you wrote twice to erase it'), W / 2, oy + n * cs + 46, 11, '#8a83a8', 'center', 700);
  }
});
