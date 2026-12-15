// Sudoku – sinh đề có đúng một lời giải. Lưới là mảng 81 số (0 = ô trống).
const ROW = [], COL = [], BOX = [], PEERS = [];
for (let i = 0; i < 81; i++) { ROW[i] = Math.floor(i / 9); COL[i] = i % 9; BOX[i] = Math.floor(ROW[i] / 3) * 3 + Math.floor(COL[i] / 3); }
for (let i = 0; i < 81; i++) {
  const s = new Set();
  for (let j = 0; j < 81; j++) if (j !== i && (ROW[j] === ROW[i] || COL[j] === COL[i] || BOX[j] === BOX[i])) s.add(j);
  PEERS[i] = [...s];
}
export { PEERS, ROW, COL, BOX };
const popcnt = (x) => { let c = 0; while (x) { x &= x - 1; c++; } return c; };

// Đếm số lời giải (dừng khi đạt limit). Trả về { count, solution }.
export function solve(grid, limit = 2, rand = null) {
  const g = grid.slice();
  const rows = new Array(9).fill(0), cols = new Array(9).fill(0), boxes = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = g[i];
    if (!v) continue;
    const b = 1 << v;
    if ((rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]) & b) return { count: 0, solution: null };
    rows[ROW[i]] |= b; cols[COL[i]] |= b; boxes[BOX[i]] |= b;
  }
  let count = 0, solution = null;
  function rec() {
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const mask = ~(rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]) & 0x3fe;
      const n = popcnt(mask);
      if (n < bestN) { best = i; bestMask = mask; bestN = n; if (n <= 1) break; }
    }
    if (best < 0) { count++; if (!solution) solution = g.slice(); return count >= limit; }
    if (!bestN) return false;
    const vals = [];
    for (let v = 1; v <= 9; v++) if (bestMask & (1 << v)) vals.push(v);
    if (rand) for (let k = vals.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [vals[k], vals[j]] = [vals[j], vals[k]]; }
    for (const v of vals) {
      const b = 1 << v;
      g[best] = v; rows[ROW[best]] |= b; cols[COL[best]] |= b; boxes[BOX[best]] |= b;
      if (rec()) return true;
      g[best] = 0; rows[ROW[best]] &= ~b; cols[COL[best]] &= ~b; boxes[BOX[best]] &= ~b;
    }
    return false;
  }
  rec();
  return { count, solution };
}

export const LEVELS = { easy: 40, medium: 32, hard: 27, expert: 23 };

// Sinh đề: lời giải đầy đủ ngẫu nhiên, rồi xóa dần (đối xứng tâm) miễn còn đúng một lời giải.
export function generate(level = 'medium', rand = Math.random) {
  const target = LEVELS[level] || 32;
  const full = solve(new Array(81).fill(0), 1, rand).solution;
  const puzzle = full.slice();
  const order = [...Array(41).keys()];
  for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  let givens = 81;
  for (const i of order) {
    if (givens <= target) break;
    const j = 80 - i;
    const a = puzzle[i], b = puzzle[j];
    puzzle[i] = 0; puzzle[j] = 0;
    const removed = i === j ? 1 : 2;
    if (solve(puzzle, 2).count !== 1) { puzzle[i] = a; puzzle[j] = b; }
    else givens -= removed;
  }
  // thử xóa thêm từng ô lẻ cho mức khó
  if (givens > target) {
    const cells = [...Array(81).keys()].filter((i) => puzzle[i]);
    for (let k = cells.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [cells[k], cells[j]] = [cells[j], cells[k]]; }
    for (const i of cells) {
      if (givens <= target) break;
      const a = puzzle[i]; puzzle[i] = 0;
      if (solve(puzzle, 2).count !== 1) puzzle[i] = a; else givens--;
    }
  }
  return { puzzle, solution: full, givens };
}

export function conflicts(grid) {
  const bad = new Set();
  for (let i = 0; i < 81; i++) if (grid[i]) for (const j of PEERS[i]) if (grid[j] === grid[i]) { bad.add(i); bad.add(j); }
  return bad;
}
export function isSolved(grid, solution) { for (let i = 0; i < 81; i++) if (grid[i] !== solution[i]) return false; return true; }
