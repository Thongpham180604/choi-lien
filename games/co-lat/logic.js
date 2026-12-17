// Cờ Lật – logic thuần: nước đi hợp lệ, lật quân, máy tính (minimax + trọng số ô).
export const N = 8;
export function start() { const b = Array.from({ length: N }, () => new Array(N).fill(0)); b[3][3] = b[4][4] = 2; b[3][4] = b[4][3] = 1; return b; }
const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export function flips(b, x, y, p) {
  if (b[y][x]) return [];
  const o = 3 - p, out = [];
  for (const [dx, dy] of D) { const line = []; let X = x + dx, Y = y + dy; while (X >= 0 && Y >= 0 && X < N && Y < N && b[Y][X] === o) { line.push([X, Y]); X += dx; Y += dy; } if (line.length && X >= 0 && Y >= 0 && X < N && Y < N && b[Y][X] === p) out.push(...line); }
  return out;
}
export function moves(b, p) { const m = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const f = flips(b, x, y, p); if (f.length) m.push({ x, y, f }); } return m; }
export function play(b, m, p) { const c = b.map((r) => r.slice()); c[m.y][m.x] = p; for (const [x, y] of m.f) c[y][x] = p; return c; }
export function count(b) { let a = 0, c = 0; for (const r of b) for (const v of r) { if (v === 1) a++; else if (v === 2) c++; } return [a, c]; }
const WT = [[100, -20, 10, 5, 5, 10, -20, 100], [-20, -50, -2, -2, -2, -2, -50, -20], [10, -2, 1, 1, 1, 1, -2, 10], [5, -2, 1, 0, 0, 1, -2, 5], [5, -2, 1, 0, 0, 1, -2, 5], [10, -2, 1, 1, 1, 1, -2, 10], [-20, -50, -2, -2, -2, -2, -50, -20], [100, -20, 10, 5, 5, 10, -20, 100]];
function evalB(b, p) { let s = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (b[y][x]) s += (b[y][x] === p ? 1 : -1) * WT[y][x]; s += (moves(b, p).length - moves(b, 3 - p).length) * 3; return s; }
function mm(b, p, me, d, a, be) {
  const ms = moves(b, p);
  if (!d || (!ms.length && !moves(b, 3 - p).length)) { const [x, y] = count(b); if (!ms.length && !moves(b, 3 - p).length) return ((me === 1 ? x - y : y - x)) * 1000; return evalB(b, me); }
  if (!ms.length) return mm(b, 3 - p, me, d - 1, a, be);
  if (p === me) { let v = -1e9; for (const m of ms) { v = Math.max(v, mm(play(b, m, p), 3 - p, me, d - 1, a, be)); a = Math.max(a, v); if (a >= be) break; } return v; }
  let v = 1e9; for (const m of ms) { v = Math.min(v, mm(play(b, m, p), 3 - p, me, d - 1, a, be)); be = Math.min(be, v); if (a >= be) break; } return v;
}
export function ai(b, p, depth, rnd = Math.random) {
  const ms = moves(b, p); if (!ms.length) return null;
  if (depth === 0) return ms.sort((a, c) => c.f.length - a.f.length + (rnd() - 0.5) * 4)[0];
  let best = null, bv = -1e9; for (const m of ms) { const v = mm(play(b, m, p), 3 - p, p, depth - 1, -1e9, 1e9) + rnd() * 0.5; if (v > bv) { bv = v; best = m; } }
  return best;
}
