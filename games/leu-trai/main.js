// Lều Trại – mỗi cây cần đúng một chiếc lều dựng ngay cạnh (trên/dưới/trái/phải). Lều không được chạm nhau, kể cả chéo. Số ở đầu hàng/cột cho biết có bao nhiêu lều trên đó.
import { puzzle, rng, Hub, T, text, TOP } from './puzzle.js';
const W = 360, H = 620, N = 30, SIZE = { s6: 6, s8: 8, s10: 10 };
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function gen(n, i, seed) { const r = rng(seed * 7919 + i * 104729 + n * 31), tent = new Array(n * n).fill(false), tree = new Array(n * n).fill(false), want = Math.round(n * n * (0.15 + Math.min(0.05, i * 0.002)));
  const order = [...Array(n * n).keys()]; for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  let placed = 0;
  for (const c of order) { if (placed >= want) break; const x = c % n, y = (c / n) | 0; if (tree[c] || tent[c]) continue; let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n && tent[Y * n + X]) { near = true; break; } }
    if (near) continue; const spots = D4.map(([dx, dy]) => [x + dx, y + dy]).filter(([X, Y]) => X >= 0 && Y >= 0 && X < n && Y < n && !tree[Y * n + X] && !tent[Y * n + X]); if (!spots.length) continue;
    const [tx, ty] = spots[Math.floor(r() * spots.length)]; tent[c] = true; tree[ty * n + tx] = true; placed++; }
  const row = [], col = []; for (let k = 0; k < n; k++) { let a = 0, b = 0; for (let j = 0; j < n; j++) { if (tent[k * n + j]) a++; if (tent[j * n + k]) b++; } row.push(a); col.push(b); }
  return { n, tree, row, col, b: new Array(n * n).fill(0), par: placed, sol: tent.map((v) => (v ? 1 : 0)) }; } // b: 0 trống, 1 lều, 2 cỏ
function match(s) { const n = s.n, tents = []; for (let c = 0; c < n * n; c++) if (s.b[c] === 1) tents.push(c); const owner = new Map();
  const tryT = (t, seen) => { const x = t % n, y = (t / n) | 0; for (const [dx, dy] of D4) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const q = Y * n + X; if (!s.tree[q] || seen.has(q)) continue; seen.add(q); if (!owner.has(q) || tryT(owner.get(q), seen)) { owner.set(q, t); return true; } } return false; };
  let m = 0; for (const t of tents) if (tryT(t, new Set())) m++; return m; }
function check(s) { const n = s.n, touch = new Set(), lone = new Set(); let tents = 0;
  for (let c = 0; c < n * n; c++) if (s.b[c] === 1) { tents++; const x = c % n, y = (c / n) | 0; let hasTree = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; if (s.b[Y * n + X] === 1) touch.add(c); if (!dx !== !dy && s.tree[Y * n + X]) hasTree = true; }
    if (!hasTree) lone.add(c); }
  const rc = [], cc = []; for (let k = 0; k < n; k++) { let a = 0, b = 0; for (let j = 0; j < n; j++) { if (s.b[k * n + j] === 1) a++; if (s.b[j * n + k] === 1) b++; } rc.push(a); cc.push(b); }
  return { touch, lone, rc, cc, tents }; }
const geo = (n) => { const cs = Math.min(Math.floor((W - 54) / n), 52); return { cs, ox: (W - cs * n) / 2 + 12, oy: TOP + 46 }; };
function treeIco(ctx, x, y, r) { ctx.fillStyle = 'rgba(30,70,30,.22)'; ctx.beginPath(); ctx.ellipse(x + r * 0.1, y + r * 0.72, r * 0.62, r * 0.18, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a22'; ctx.fillRect(x - r * 0.12, y + r * 0.15, r * 0.24, r * 0.58); ctx.fillStyle = '#5e3816'; ctx.fillRect(x + r * 0.02, y + r * 0.15, r * 0.1, r * 0.58);
  ctx.fillStyle = '#2e8f5c'; ctx.beginPath(); ctx.arc(x, y - r * 0.05, r * 0.56, 0, 7); ctx.arc(x - r * 0.36, y + r * 0.2, r * 0.38, 0, 7); ctx.arc(x + r * 0.36, y + r * 0.2, r * 0.38, 0, 7); ctx.fill();
  ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.arc(x - r * 0.06, y - r * 0.12, r * 0.46, 0, 7); ctx.arc(x - r * 0.38, y + r * 0.1, r * 0.28, 0, 7); ctx.arc(x + r * 0.3, y + r * 0.08, r * 0.28, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(x - r * 0.22, y - r * 0.32, r * 0.15, 0, 7); ctx.fill(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x + r * 0.22, y + r * 0.02, r * 0.07, 0, 7); ctx.arc(x - r * 0.3, y + r * 0.22, r * 0.06, 0, 7); ctx.fill(); }
function tentIco(ctx, x, y, r, bad) { ctx.fillStyle = 'rgba(60,40,20,.22)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.6, r * 0.85, r * 0.14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = bad ? '#e8536f' : '#f29c3c'; ctx.beginPath(); ctx.moveTo(x, y - r * 0.7); ctx.lineTo(x + r * 0.78, y + r * 0.55); ctx.lineTo(x - r * 0.78, y + r * 0.55); ctx.closePath(); ctx.fill();
  ctx.fillStyle = bad ? '#c23a55' : '#d9772a'; ctx.beginPath(); ctx.moveTo(x, y - r * 0.7); ctx.lineTo(x + r * 0.78, y + r * 0.55); ctx.lineTo(x + r * 0.3, y + r * 0.55); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3015'; ctx.beginPath(); ctx.moveTo(x, y - r * 0.05); ctx.lineTo(x + r * 0.25, y + r * 0.55); ctx.lineTo(x - r * 0.25, y + r * 0.55); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = Math.max(1, r * 0.06); ctx.beginPath(); ctx.moveTo(x, y - r * 0.7); ctx.lineTo(x, y - r * 0.95); ctx.stroke(); ctx.fillStyle = bad ? '#fff' : '#e8536f'; ctx.beginPath(); ctx.moveTo(x, y - r * 0.95); ctx.lineTo(x + r * 0.3, y - r * 0.86); ctx.lineTo(x, y - r * 0.77); ctx.fill(); }
puzzle({ tl: [50, 110, 200], /* [w21] giây chuẩn của Thử thách giờ theo chế độ */
  W, H, modes: [['s6', '6×6', '6×6'], ['s8', '8×8', '8×8'], ['s10', '10×10', '10×10']], count: () => N,
  level: (m, i) => gen(SIZE[m], i, 37), par: (s) => s.par,
  solve(s) { // gợi ý: gỡ lều đặt sai trước, rồi dựng lều còn thiếu theo lời giải
    for (let c = 0; c < s.b.length; c++) if (s.b[c] === 1 && !s.sol[c]) return c;
    for (const want of [0, 2]) for (let c = 0; c < s.b.length; c++) if (s.sol[c] && s.b[c] === want) return c;
    return null; },
  down(x, y, s, ui) { const n = s.n, { cs, ox, oy } = geo(n), c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); if (c < 0 || r < 0 || c >= n || r >= n) return null; const q = r * n + c; ui.cur = q; return s.tree[q] ? null : q; },
  key(c, s, ui, go) { const n = s.n; ui.cur = ui.cur ?? 0; const x = ui.cur % n, y = (ui.cur / n) | 0; ui.kb = true;
    if (c === 'ArrowLeft') ui.cur = y * n + Math.max(0, x - 1); if (c === 'ArrowRight') ui.cur = y * n + Math.min(n - 1, x + 1); if (c === 'ArrowUp') ui.cur = Math.max(0, y - 1) * n + x; if (c === 'ArrowDown') ui.cur = Math.min(n - 1, y + 1) * n + x;
    if ((c === 'Space' || c === 'Enter') && !s.tree[ui.cur]) go(ui.cur); },
  apply(s, c, ui) { if (s.tree[c]) return null; s.b[c] = (s.b[c] + 1) % 3; ui.pop = c; ui.pt = ui.t; Hub.sound.tone(s.b[c] === 1 ? 640 : s.b[c] === 2 ? 420 : 300, 0.05, 'sine', 0.08); return s; },
  solved: (s) => { const k = check(s); if (k.touch.size || k.lone.size) return false; for (let j = 0; j < s.n; j++) if (k.rc[j] !== s.row[j] || k.cc[j] !== s.col[j]) return false; const trees = s.tree.filter(Boolean).length; return k.tents === trees && match(s) === trees; },
  onSolve(mode, i) { if (mode === 's10' && i >= 19) Hub.unlock('ranger'); },
  hint: (s) => { const k = check(s), trees = s.tree.filter(Boolean).length; return '⛺ ' + k.tents + '/' + trees + (k.touch.size ? T(' · lều đang chạm nhau', ' · tents touching') : ''); },
  draw(ctx, s, ui) { const n = s.n, { cs, ox, oy } = geo(n), k = check(s);
    ctx.fillStyle = 'rgba(60,110,60,.18)'; ctx.beginPath(); ctx.roundRect(ox - 6, oy - 2, cs * n + 12, cs * n + 12, 12); ctx.fill(); ctx.fillStyle = 'rgba(53,45,92,.16)'; ctx.beginPath(); ctx.roundRect(ox - 9, oy - 1, cs * n + 18, cs * n + 16, 15); ctx.fill(); /* [w20] bóng khay */ ctx.fillStyle = '#a9d49b'; ctx.beginPath(); ctx.roundRect(ox - 6, oy - 6, cs * n + 12, cs * n + 12, 12); ctx.fill();
    for (let c = 0; c < n * n; c++) { const X = c % n, Y = (c / n) | 0, x = ox + X * cs, y = oy + Y * cs; ctx.fillStyle = s.b[c] === 2 ? '#b8e0ae' : (X + Y) % 2 ? '#e3f3dc' : '#eef8e9'; ctx.beginPath(); ctx.roundRect(x + 1, y + 1, cs - 2, cs - 2, 4); ctx.fill(); ctx.fillStyle = 'rgba(80,150,70,.16)'; ctx.fillRect(x + ((c * 7) % 5 + 3) * cs / 10, y + cs * 0.78, 1.5, cs * 0.1); ctx.fillRect(x + ((c * 3) % 5 + 2) * cs / 10, y + cs * 0.2, 1.5, cs * 0.1);
      const cx = x + cs / 2, cy = y + cs / 2, pop = ui.pop === c ? Math.max(0, 1 - (ui.t - ui.pt) * 5) : 0;
      if (s.tree[c]) treeIco(ctx, cx, cy, cs * 0.42); else if (s.b[c] === 1) tentIco(ctx, cx, cy, cs * (0.38 + pop * 0.08), k.touch.has(c) || k.lone.has(c)); else if (s.b[c] === 2) { ctx.strokeStyle = '#6cbf72'; ctx.lineWidth = 2; ctx.beginPath(); for (const o of [-0.15, 0, 0.15]) { ctx.moveTo(cx + o * cs, cy + cs * 0.12); ctx.lineTo(cx + o * cs * 1.5, cy - cs * 0.1); } ctx.stroke(); }
      if (ui.kb && ui.cur === c) { ctx.strokeStyle = '#5ad8d0'; ctx.lineWidth = 3; ctx.strokeRect(x + 2.5, y + 2.5, cs - 5, cs - 5); } }
    const fs = Math.min(16, cs * 0.42);
    for (let j = 0; j < n; j++) { const rOk = k.rc[j] === s.row[j], rOv = k.rc[j] > s.row[j], cOk = k.cc[j] === s.col[j], cOv = k.cc[j] > s.col[j];
      text(ctx, String(s.row[j]), ox - 16, oy + j * cs + cs / 2 + 1, fs, rOv ? '#e8536f' : rOk ? '#3fb47a' : '#352d5c', 'center', 900);
      text(ctx, String(s.col[j]), ox + j * cs + cs / 2, oy - 16, fs, cOv ? '#e8536f' : cOk ? '#3fb47a' : '#352d5c', 'center', 900); }
    text(ctx, T('Chạm: ⛺ lều → cỏ (chắc chắn trống) → xoá', 'Tap: ⛺ tent → grass (surely empty) → clear'), W / 2, oy + n * cs + 28, 11.5, '#4f6b4a', 'center', 700);
    text(ctx, T('Mỗi cây 1 lều kề bên · lều không chạm nhau kể cả chéo', 'One tent beside each tree · tents never touch, not even diagonally'), W / 2, oy + n * cs + 46, 11, '#7a9175', 'center', 700);
  }
});
