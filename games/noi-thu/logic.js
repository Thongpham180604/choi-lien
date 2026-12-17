// Nối Thú – logic thuần: tìm đường nối không quá 2 lần rẽ, trọng lực, kiểm tra còn nước đi.
export const COLS = 8, ROWS = 10;
export function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
export function make(r, types = 20) {
  const a = []; for (let i = 0; i < COLS * ROWS; i++) a.push(Math.floor(i / 4) % types);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  const g = []; for (let y = 0; y < ROWS; y++) g.push(a.slice(y * COLS, y * COLS + COLS));
  return g;
}
const free = (g, x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS || g[y][x] < 0;
// BFS theo hướng, đếm số lần rẽ (tối đa 2). Đường đi được ra ngoài viền 1 ô.
export function path(g, a, b) {
  if (a[0] === b[0] && a[1] === b[1]) return null;
  if (g[a[1]][a[0]] < 0 || g[a[1]][a[0]] !== g[b[1]][b[0]]) return null;
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], best = new Map(), q = [];
  for (let d = 0; d < 4; d++) q.push({ x: a[0], y: a[1], d, t: 0, prev: null });
  while (q.length) {
    const s = q.shift(); const nx = s.x + D[s.d][0], ny = s.y + D[s.d][1];
    if (nx < -1 || ny < -1 || nx > COLS || ny > ROWS) continue;
    const node = { x: nx, y: ny, d: s.d, t: s.t, prev: s };
    if (nx === b[0] && ny === b[1]) { const out = []; for (let n = node; n; n = n.prev) out.push([n.x, n.y]); return out.reverse().filter((p, i, arr) => i === 0 || p[0] !== arr[i - 1][0] || p[1] !== arr[i - 1][1]); }
    if (!free(g, nx, ny)) continue;
    const k = nx + ',' + ny + ',' + s.d; if (best.has(k) && best.get(k) <= s.t) continue; best.set(k, s.t);
    for (let d = 0; d < 4; d++) { const t = s.t + (d === s.d ? 0 : 1); if (t > 2 || (D[d][0] === -D[s.d][0] && D[d][1] === -D[s.d][1])) continue; const n2 = { ...node, d, t }; if (d === s.d) q.unshift(n2); else q.push(n2); }
  }
  return null;
}
export function anyPair(g) {
  const pos = {}; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (g[y][x] >= 0) (pos[g[y][x]] = pos[g[y][x]] || []).push([x, y]);
  for (const list of Object.values(pos)) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (path(g, list[i], list[j])) return [list[i], list[j]];
  return null;
}
export function shuffle(g, r) {
  const vals = [], cells = []; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (g[y][x] >= 0) { vals.push(g[y][x]); cells.push([x, y]); }
  for (let i = vals.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [vals[i], vals[j]] = [vals[j], vals[i]]; }
  cells.forEach(([x, y], i) => { g[y][x] = vals[i]; });
}
// 0 đứng yên, 1 rơi xuống, 2 bay lên, 3 dồn trái, 4 dồn phải
export function gravity(g, mode) {
  if (!mode) return;
  if (mode <= 2) for (let x = 0; x < COLS; x++) { const col = []; for (let y = 0; y < ROWS; y++) if (g[y][x] >= 0) col.push(g[y][x]); const pad = new Array(ROWS - col.length).fill(-1); const res = mode === 1 ? pad.concat(col) : col.concat(pad); for (let y = 0; y < ROWS; y++) g[y][x] = res[y]; }
  else for (let y = 0; y < ROWS; y++) { const row = g[y].filter((v) => v >= 0); const pad = new Array(COLS - row.length).fill(-1); g[y] = mode === 3 ? row.concat(pad) : pad.concat(row); }
}
export const empty = (g) => g.every((row) => row.every((v) => v < 0));
