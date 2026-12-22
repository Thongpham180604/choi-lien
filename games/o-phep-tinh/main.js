// Ô Phép Tính – điền số 1..n, mỗi hàng/cột không lặp; mỗi vùng viền đậm phải cho đúng kết quả với phép tính ghi ở góc (lối chơi kiểu KenKen).
import { puzzle, rng, Hub, T, text, TOP } from './puzzle.js';
const W = 360, H = 620, N = 30, SIZE = { n4: 4, n5: 5, n6: 6 };
function latin(n, r) { const sh = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rows = sh([...Array(n).keys()]), cols = sh([...Array(n).keys()]), sym = sh([...Array(n).keys()].map((k) => k + 1)), o = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) o.push(sym[(rows[y] + cols[x]) % n]); return o; }
function gen(n, i, seed) { const r = rng(seed * 7919 + i * 104729 + n * 31), sol = latin(n, r), cage = new Array(n * n).fill(-1), cages = [];
  const maxSz = i < 8 ? 2 : i < 18 ? 3 : 4, single = Math.max(0.04, 0.22 - i * 0.007);
  const order = [...Array(n * n).keys()]; for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  for (const st of order) { if (cage[st] >= 0) continue; const id = cages.length, cells = [st]; cage[st] = id; const want = r() < single ? 1 : 2 + Math.floor(r() * (maxSz - 1));
    while (cells.length < want) { const opts = []; for (const c of cells) { const x = c % n, y = (c / n) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n && cage[Y * n + X] < 0) opts.push(Y * n + X); } } if (!opts.length) break; const c = opts[Math.floor(r() * opts.length)]; cage[c] = id; cells.push(c); }
    const v = cells.map((c) => sol[c]); let op, tgt;
    if (cells.length === 1) { op = ''; tgt = v[0]; }
    else if (cells.length === 2) { const [a, b] = [Math.max(...v), Math.min(...v)], ch = r(); if (a % b === 0 && ch < 0.35) { op = '÷'; tgt = a / b; } else if (ch < 0.65) { op = '−'; tgt = a - b; } else if (ch < 0.82) { op = '+'; tgt = a + b; } else { op = '×'; tgt = a * b; } }
    else { const p = v.reduce((a, b) => a * b, 1); if (r() < 0.5 && p <= 360) { op = '×'; tgt = p; } else { op = '+'; tgt = v.reduce((a, b) => a + b, 0); } }
    cages.push({ cells, op, tgt }); }
  return { n, cage, cages, b: new Array(n * n).fill(0), sol }; }
function cageOk(s, k) { const { cells, op, tgt } = s.cages[k], v = cells.map((c) => s.b[c]); if (v.some((x) => !x)) return null;
  if (op === '') return v[0] === tgt; if (op === '+') return v.reduce((a, b) => a + b, 0) === tgt; if (op === '×') return v.reduce((a, b) => a * b, 1) === tgt;
  const [a, b] = [Math.max(...v), Math.min(...v)]; return op === '−' ? a - b === tgt : a === b * tgt; }
function bad(s) { const n = s.n, o = new Set(); for (let c = 0; c < n * n; c++) if (s.b[c]) { const x = c % n, y = (c / n) | 0; for (let k = 0; k < n; k++) { const a = y * n + k, b = k * n + x; if ((a !== c && s.b[a] === s.b[c]) || (b !== c && s.b[b] === s.b[c])) o.add(c); } }
  s.cages.forEach((g, k) => { if (cageOk(s, k) === false) g.cells.forEach((c) => o.add(c)); }); return o; }
const geo = (n) => { const cs = Math.min(Math.floor((W - 30) / n), 74); return { cs, ox: (W - cs * n) / 2, oy: TOP + 14 }; };
const padY = (n) => { const { cs, oy } = geo(n); return oy + n * cs + 20; };
const CAGEC = ['#fffdf8', '#f6f1ff', '#f0f8ff', '#fff6f0', '#f3fbf4', '#fdf2f8'];
puzzle({ tl: [75, 150, 270], /* [w21] giây chuẩn của Thử thách giờ theo chế độ */
  W, H, modes: [['n4', '4×4', '4×4'], ['n5', '5×5', '5×5'], ['n6', '6×6', '6×6']], count: () => N,
  level: (m, i) => gen(SIZE[m], i, 9),
  down(x, y, s, ui) { const n = s.n, { cs, ox, oy } = geo(n), c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs);
    if (c >= 0 && r >= 0 && c < n && r < n) { ui.sel = r * n + c; return null; }
    const py = padY(n), bw = Math.min(48, (W - 20) / (n + 1) - 6); for (let k = 0; k <= n; k++) { const bx = W / 2 - ((n + 1) * (bw + 6)) / 2 + k * (bw + 6); if (x >= bx && x <= bx + bw && y >= py && y <= py + 48) return ui.sel != null ? [ui.sel, k === n ? 0 : k + 1] : null; }
    return null; },
  key(c, s, ui, go) { const n = s.n; if (ui.sel == null) ui.sel = 0; const x = ui.sel % n, y = (ui.sel / n) | 0;
    if (c === 'ArrowLeft') ui.sel = y * n + Math.max(0, x - 1); if (c === 'ArrowRight') ui.sel = y * n + Math.min(n - 1, x + 1); if (c === 'ArrowUp') ui.sel = Math.max(0, y - 1) * n + x; if (c === 'ArrowDown') ui.sel = Math.min(n - 1, y + 1) * n + x;
    const d = /^(Digit|Numpad)(\d)$/.exec(c); if (d && +d[2] <= n) go([ui.sel, +d[2]]); if (c === 'Delete' || c === 'KeyX') go([ui.sel, 0]); },
  apply(s, [c, v], ui) { if (s.b[c] === v) return null; s.b[c] = v; ui.sel = c; Hub.sound.tone(v ? 440 + v * 50 : 300, 0.05, 'sine', 0.08); return s; },
  solved: (s) => s.b.every((v) => v) && bad(s).size === 0,
  onSolve(mode, i) { if (mode === 'n6' && i >= 19) Hub.unlock('math'); },
  hint: (s) => T('Vùng đúng: ', 'Cages done: ') + s.cages.filter((g, k) => cageOk(s, k)).length + '/' + s.cages.length,
  draw(ctx, s, ui) { const n = s.n, { cs, ox, oy } = geo(n), B = bad(s);
    ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.roundRect(ox - 6, oy + 2, cs * n + 12, cs * n + 10, 14); ctx.fill(); // [w20] bóng đổ khay
    ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.roundRect(ox - 4, oy - 4, cs * n + 8, cs * n + 8, 10); ctx.fill();
    for (let c = 0; c < n * n; c++) { const x = ox + (c % n) * cs, y = oy + ((c / n) | 0) * cs, k = s.cage[c], done = cageOk(s, k);
      ctx.fillStyle = ui.sel === c ? '#fff2c9' : done ? '#e6f6ec' : CAGEC[k % CAGEC.length]; /* [w20] mỗi vùng một sắc nhạt */ ctx.fillRect(x, y, cs, cs); ctx.strokeStyle = '#e2d8f2'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
      if (s.b[c]) text(ctx, String(s.b[c]), x + cs / 2, y + cs / 2 + cs * 0.08, cs * 0.46, B.has(c) ? '#e8536f' : '#6c58bf', 'center', 900); }
    ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();
    for (let c = 0; c < n * n; c++) { const X = c % n, Y = (c / n) | 0, x = ox + X * cs, y = oy + Y * cs; if (X < n - 1 && s.cage[c + 1] !== s.cage[c]) { ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs); } if (Y < n - 1 && s.cage[c + n] !== s.cage[c]) { ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y + cs); } } ctx.stroke();
    s.cages.forEach((g) => { const c = Math.min(...g.cells), x = ox + (c % n) * cs, y = oy + ((c / n) | 0) * cs; text(ctx, g.tgt + g.op, x + 4, y + 11, Math.max(10, cs * 0.2), '#352d5c', 'left', 900); });
    const py = padY(n), bw = Math.min(48, (W - 20) / (n + 1) - 6);
    for (let k = 0; k <= n; k++) { const bx = W / 2 - ((n + 1) * (bw + 6)) / 2 + k * (bw + 6); ctx.fillStyle = k === n ? '#fde3ea' : '#ece6fb'; ctx.beginPath(); ctx.roundRect(bx, py, bw, 48, 12); ctx.fill(); text(ctx, k === n ? '⌫' : String(k + 1), bx + bw / 2, py + 25, 20, k === n ? '#e8536f' : '#6c58bf', 'center', 900); }
    text(ctx, T('Góc mỗi vùng: kết quả + phép tính (− và ÷ lấy số lớn trước)', 'Cage corner: target + operation (− and ÷ use the larger first)'), W / 2, py + 70, 11, '#8a83a8', 'center', 700);
  }
});
