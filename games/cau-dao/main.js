// Cầu Nối Đảo – nối các hòn đảo bằng cầu ngang/dọc. Số trên mỗi đảo là tổng số cầu nối vào nó; giữa hai đảo có tối đa 2 cầu; cầu không được cắt nhau; mọi đảo phải liền một khối (lối chơi kiểu Hashiwokakero).
import { puzzle, rng, Hub, T, text, TOP } from './puzzle.js';
const W = 360, H = 620, N = 30, SIZE = { s7: 7, s9: 9, s11: 11 };
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function gen(n, i, seed) { const r = rng(seed * 7919 + i * 104729 + n * 31), want = Math.min(Math.floor(n * n * 0.32), 5 + Math.floor(i * 0.35 * (n / 7)) + (n >> 1));
  for (let tries = 0; tries < 200; tries++) { const at = new Map(), isl = [], br = new Map(), occ = new Array(n * n).fill(0); // occ: 1 ngang, 2 dọc (ô có cầu đi qua)
    const add = (x, y) => { const id = isl.length; isl.push([x, y]); at.set(y * n + x, id); return id; };
    const free = (x, y) => !at.has(y * n + x) && !occ[y * n + x] && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at.has((y + dy) * n + x + dx) && x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < n);
    add(Math.floor(r() * n), Math.floor(r() * n));
    for (let k = 0; k < 600 && isl.length < want; k++) { const a = Math.floor(r() * isl.length), [x0, y0] = isl[a], [dx, dy] = D4[Math.floor(r() * 4)], len = 2 + Math.floor(r() * (n / 2.5));
      let ok = true; const path = []; for (let t = 1; t < len; t++) { const x = x0 + dx * t, y = y0 + dy * t; if (x < 0 || y < 0 || x >= n || y >= n || at.has(y * n + x) || occ[y * n + x]) { ok = false; break; } path.push(y * n + x); }
      const X = x0 + dx * len, Y = y0 + dy * len; if (!ok || X < 0 || Y < 0 || X >= n || Y >= n || !free(X, Y)) continue;
      const b = add(X, Y); for (const c of path) occ[c] = dx ? 1 : 2; br.set(Math.min(a, b) + ',' + Math.max(a, b), r() < 0.38 ? 2 : 1); }
    if (isl.length < Math.min(want, 4)) continue;
    // thêm cầu phụ giữa các đảo thẳng hàng sẵn có để tạo vòng
    for (let a = 0; a < isl.length; a++) for (const [dx, dy] of [[1, 0], [0, 1]]) { let [x, y] = isl[a]; const path = []; for (;;) { x += dx; y += dy; if (x >= n || y >= n) break; const c = y * n + x; if (at.has(c)) { const b = at.get(c), key = Math.min(a, b) + ',' + Math.max(a, b); if (!br.has(key) && path.every((q) => !occ[q]) && r() < 0.35) { for (const q of path) occ[q] = dx ? 1 : 2; br.set(key, r() < 0.3 ? 2 : 1); } break; } path.push(c); } }
    const need = isl.map(() => 0); for (const [k, v] of br) { const [a, b] = k.split(',').map(Number); need[a] += v; need[b] += v; }
    return { n, isl, need, br: {}, nb: neighbours(n, isl), sol: Object.fromEntries(br) }; }
  return null; }
function neighbours(n, isl) { const at = new Map(isl.map(([x, y], k) => [y * n + x, k])); return isl.map(([x0, y0]) => D4.map(([dx, dy]) => { let x = x0 + dx, y = y0 + dy; while (x >= 0 && y >= 0 && x < n && y < n) { if (at.has(y * n + x)) return at.get(y * n + x); x += dx; y += dy; } return -1; })); }
const keyOf = (a, b) => Math.min(a, b) + ',' + Math.max(a, b);
function crosses(s, a, b) { const [ax, ay] = s.isl[a], [bx, by] = s.isl[b]; for (const k in s.br) { const [c, d] = k.split(',').map(Number); if (c === a || c === b || d === a || d === b) continue; const [cx, cy] = s.isl[c], [dx, dy] = s.isl[d];
    if (ay === by && cx === dx) { if (cx > Math.min(ax, bx) && cx < Math.max(ax, bx) && ay > Math.min(cy, dy) && ay < Math.max(cy, dy)) return true; }
    if (ax === bx && cy === dy) { if (ax > Math.min(cx, dx) && ax < Math.max(cx, dx) && cy > Math.min(ay, by) && cy < Math.max(ay, by)) return true; } } return false; }
function deg(s) { const d = s.isl.map(() => 0); for (const k in s.br) { const [a, b] = k.split(',').map(Number); d[a] += s.br[k]; d[b] += s.br[k]; } return d; }
function connected(s) { const adj = s.isl.map(() => []); for (const k in s.br) { const [a, b] = k.split(',').map(Number); adj[a].push(b); adj[b].push(a); } const seen = new Set([0]), st = [0]; while (st.length) { const v = st.pop(); for (const w of adj[v]) if (!seen.has(w)) { seen.add(w); st.push(w); } } return seen.size === s.isl.length; }
const geo = (n) => { const cs = Math.min(Math.floor((W - 20) / n), 50); return { cs, ox: (W - cs * n) / 2, oy: TOP + 18 }; };
const ipos = (s, k) => { const { cs, ox, oy } = geo(s.n); return [ox + s.isl[k][0] * cs + cs / 2, oy + s.isl[k][1] * cs + cs / 2]; };
function islandAt(s, x, y) { const { cs } = geo(s.n); let best = -1, bd = (cs * 0.6) ** 2; s.isl.forEach((_, k) => { const [a, b] = ipos(s, k), d = (a - x) ** 2 + (b - y) ** 2; if (d < bd) { bd = d; best = k; } }); return best; }
function towards(s, a, x, y) { const [ax, ay] = ipos(s, a), dx = x - ax, dy = y - ay; if (Math.hypot(dx, dy) < geo(s.n).cs * 0.45) return -1; const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 1) : dy > 0 ? 2 : 3; return s.nb[a][dir]; }
puzzle({ tl: [60, 120, 210], /* [w21] giây chuẩn của Thử thách giờ theo chế độ */
  W, H, modes: [['s7', '7×7', '7×7'], ['s9', '9×9', '9×9'], ['s11', '11×11', '11×11']], count: () => N,
  level: (m, i) => gen(SIZE[m], i, 41),
  down(x, y, s, ui) { const k = islandAt(s, x, y); if (k < 0) { ui.sel = null; return null; } if (ui.sel != null && ui.sel !== k && s.nb[ui.sel].includes(k)) { const a = ui.sel; ui.sel = null; return [a, k]; } ui.sel = k; ui.drag = true; ui.tgt = -1; return null; },
  move(x, y, isDown, s, ui) { if (isDown && ui.drag && ui.sel != null) ui.tgt = towards(s, ui.sel, x, y); return null; },
  up(x, y, s, ui) { if (!ui.drag) return null; ui.drag = false; const t = ui.tgt; ui.tgt = -1; if (ui.sel != null && t >= 0) { const a = ui.sel; ui.sel = null; return [a, t]; } return null; },
  key(c, s, ui, go) { ui.kb = true; if (ui.sel == null) ui.sel = 0; if (c === 'Space' || c === 'Enter') { ui.link = !ui.link; return; } const dir = { ArrowRight: 0, ArrowLeft: 1, ArrowDown: 2, ArrowUp: 3 }[c]; if (dir == null) return; const t = s.nb[ui.sel][dir]; if (t < 0) return; if (ui.link) { ui.link = false; const a = ui.sel; go([a, t]); ui.sel = a; } else ui.sel = t; },
  solve(s) { // gợi ý: bỏ cầu thừa/sai trước, rồi thêm cầu còn thiếu theo lời giải
    for (const k in s.br) if ((s.sol[k] || 0) !== s.br[k] && (!s.sol[k] || s.br[k] > s.sol[k])) return k.split(',').map(Number);
    for (const k in s.sol) if ((s.br[k] || 0) < s.sol[k]) { const m = k.split(',').map(Number); if (!crosses(s, m[0], m[1]) || s.br[k]) return m; }
    return null; },
  apply(s, [a, b]) { if (!s.nb[a].includes(b)) return null; const k = keyOf(a, b), cur = s.br[k] || 0; if (!cur && crosses(s, a, b)) { Hub.sound.tone(180, 0.08, 'square', 0.05); return null; } const nx = (cur + 1) % 3; if (nx) s.br[k] = nx; else delete s.br[k]; Hub.sound.tone(nx ? 500 + nx * 120 : 280, 0.05, 'sine', 0.08); return s; },
  solved: (s) => { const d = deg(s); return d.every((v, k) => v === s.need[k]) && connected(s); },
  onSolve(mode, i) { if (mode === 's11' && i >= 19) Hub.unlock('architect'); },
  hint: (s) => { const d = deg(s); return T('Đảo đủ cầu: ', 'Islands done: ') + d.filter((v, k) => v === s.need[k]).length + '/' + s.isl.length; },
  draw(ctx, s, ui) { const n = s.n, { cs, ox, oy } = geo(n), d = deg(s), R = cs * 0.36;
    ctx.fillStyle = 'rgba(53,45,92,.16)'; ctx.beginPath(); ctx.roundRect(ox - 9, oy - 1, cs * n + 18, cs * n + 16, 17); ctx.fill(); /* [w20] bóng khay */ ctx.fillStyle = '#e4f3fb'; ctx.beginPath(); ctx.roundRect(ox - 6, oy - 6, cs * n + 12, cs * n + 12, 14); ctx.fill();
    ctx.fillStyle = 'rgba(140,200,230,.35)'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { ctx.beginPath(); ctx.arc(ox + x * cs + cs / 2, oy + y * cs + cs / 2, 1.6, 0, 7); ctx.fill(); }
    ctx.lineCap = 'round';
    for (const k in s.br) { const [a, b] = k.split(',').map(Number), [ax, ay] = ipos(s, a), [bx, by] = ipos(s, b), v = s.br[k], hz = ay === by; ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 4;
      const offs = v === 2 ? [-4, 4] : [0]; for (const o of offs) { ctx.beginPath(); ctx.moveTo(ax + (hz ? 0 : o), ay + (hz ? o : 0)); ctx.lineTo(bx + (hz ? 0 : o), by + (hz ? o : 0)); ctx.stroke(); } }
    if (ui.drag && ui.sel != null && ui.tgt >= 0) { const [ax, ay] = ipos(s, ui.sel), [bx, by] = ipos(s, ui.tgt); ctx.strokeStyle = 'rgba(242,193,78,.8)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
    s.isl.forEach((_, k) => { const [x, y] = ipos(s, k), full = d[k] === s.need[k], over = d[k] > s.need[k], sel = ui.sel === k; if (sel && ui.link) { ctx.fillStyle = 'rgba(242,193,78,.35)'; ctx.beginPath(); ctx.arc(x, y, R + 9, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.ellipse(x, y + R * 0.25, R, R * 0.9, 0, 0, 7); ctx.fill();
      ctx.fillStyle = over ? '#fde3ea' : full ? '#c9f0d6' : '#fff6dc'; ctx.strokeStyle = sel ? '#f2c14e' : over ? '#e8536f' : full ? '#3fb47a' : '#d8b98a'; ctx.lineWidth = sel ? 4 : 2.5; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.stroke();
      text(ctx, String(s.need[k]), x, y + 1, R * 1.05, over ? '#e8536f' : full ? '#2d8a57' : '#352d5c', 'center', 900); });
    if (ui.sel != null && !ui.drag) for (const t of s.nb[ui.sel]) if (t >= 0) { const [x, y] = ipos(s, t); ctx.strokeStyle = 'rgba(242,193,78,.7)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(x, y, R + 5, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    text(ctx, T('Kéo từ đảo này sang đảo kia (hoặc chạm lần lượt) để thêm cầu', 'Drag between islands (or tap one then the other) to add a bridge'), W / 2, oy + n * cs + 28, 11, '#655e85', 'center', 700);
    text(ctx, T('1 cầu → 2 cầu → bỏ · cầu không cắt nhau · mọi đảo liền một khối', '1 bridge → 2 → none · no crossings · all islands linked'), W / 2, oy + n * cs + 46, 11, '#8a83a8', 'center', 700);
  }
});
