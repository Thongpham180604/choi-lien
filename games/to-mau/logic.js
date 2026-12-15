// Tô Màu Lan Tỏa – logic thuần: tạo bàn, loang màu từ góc trên trái, máy giải tham lam để đặt giới hạn lượt.
export function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function makeGrid(n, k, seed) { const r = mulberry(seed); return Array.from({ length: n * n }, () => Math.floor(r() * k)); }
// Vùng đang sở hữu: các ô liền kề cùng màu với ô (0,0). Trả về mảng khoảng cách BFS (-1 = ngoài vùng).
export function region(g, n) {
  const c = g[0], dist = new Array(n * n).fill(-1), q = [0]; dist[0] = 0;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % n, y = (i / n) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, y > 0 ? i - n : -1, y < n - 1 ? i + n : -1]) {
      if (j >= 0 && dist[j] < 0 && g[j] === c) { dist[j] = dist[i] + 1; q.push(j); }
    }
  }
  return { dist, size: q.length, cells: q };
}
// Tô vùng bằng màu mới; trả về lưới mới (không sửa lưới cũ).
export function flood(g, n, color) {
  const out = g.slice(); if (g[0] === color) return out;
  for (const i of region(g, n).cells) out[i] = color;
  return out;
}
export const solved = (g) => g.every((v) => v === g[0]);
// Tham lam có nhìn trước 1 bước: chọn màu cho vùng lớn nhất (hòa thì xét bước sau).
export function greedyMove(g, n, k) {
  let best = -1, bestV = -1;
  for (let c = 0; c < k; c++) {
    if (c === g[0]) continue;
    const g1 = flood(g, n, c), s1 = region(g1, n).size;
    if (s1 === n * n) return c;
    let s2 = 0;
    for (let d = 0; d < k; d++) if (d !== c) s2 = Math.max(s2, region(flood(g1, n, d), n).size);
    const v = s1 * 1000 + s2;
    if (v > bestV) { bestV = v; best = c; }
  }
  return best;
}
export function greedySolve(g, n, k) {
  const moves = []; let cur = g;
  while (!solved(cur) && moves.length < n * n) { const c = greedyMove(cur, n, k); moves.push(c); cur = flood(cur, n, c); }
  return moves;
}
export const MODES = { s12: { n: 12, k: 6, slack: 3 }, s14: { n: 14, k: 6, slack: 2 }, s18: { n: 18, k: 6, slack: 1 }, daily: { n: 14, k: 6, slack: 1 } };
export function newPuzzle(mode, seed) {
  const m = MODES[mode];
  const grid = makeGrid(m.n, m.k, seed);
  const sol = greedySolve(grid, m.n, m.k);
  return { mode, seed, n: m.n, k: m.k, grid, start: grid.slice(), limit: sol.length + m.slack, par: sol.length, moves: 0, hist: [] };
}
