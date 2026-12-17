// Thả Cờ 4 – logic thuần: thả quân, kiểm tra 4 liên tiếp, máy tính alpha-beta.
export const COLS = 7, ROWS = 6;
export const empty = () => Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
export function drop(b, c, p) { for (let r = ROWS - 1; r >= 0; r--) if (!b[r][c]) { b[r][c] = p; return r; } return -1; }
export function winLine(b) {
  const D = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const p = b[r][c]; if (!p) continue; for (const [dc, dr] of D) { const line = [[c, r]]; for (let k = 1; k < 4; k++) { const C = c + dc * k, R = r + dr * k; if (C < 0 || R < 0 || C >= COLS || R >= ROWS || b[R][C] !== p) break; line.push([C, R]); } if (line.length === 4) return { p, line }; } }
  return null;
}
export const full = (b) => b[0].every((v) => v);
const ORDER = [3, 2, 4, 1, 5, 0, 6];
function score(b, p) {
  let s = 0; const o = 3 - p;
  for (let r = 0; r < ROWS; r++) if (b[r][3] === p) s += 3;
  const win = (cells) => { let a = 0, c = 0; for (const [C, R] of cells) { if (b[R][C] === p) a++; else if (b[R][C] === o) c++; } if (a && c) return 0; if (a === 3) return 5; if (a === 2) return 2; if (c === 3) return -4; return 0; };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const cells = []; for (let k = 0; k < 4; k++) { const C = c + dc * k, R = r + dr * k; if (C < 0 || R < 0 || C >= COLS || R >= ROWS) break; cells.push([C, R]); } if (cells.length === 4) s += win(cells); }
  return s;
}
function ab(b, d, a, be, p, me) {
  const w = winLine(b); if (w) return w.p === me ? 100000 + d : -100000 - d;
  if (full(b) || !d) return score(b, me);
  let v = p === me ? -1e9 : 1e9;
  for (const c of ORDER) { if (b[0][c]) continue; const r = drop(b, c, p); const x = ab(b, d - 1, a, be, 3 - p, me); b[r][c] = 0; if (p === me) { v = Math.max(v, x); a = Math.max(a, v); } else { v = Math.min(v, x); be = Math.min(be, v); } if (a >= be) break; }
  return v;
}
export function ai(b, p, depth, rnd = Math.random) {
  let best = [], bv = -1e9;
  for (const c of ORDER) { if (b[0][c]) continue; const r = drop(b, c, p); const v = ab(b, depth - 1, -1e9, 1e9, 3 - p, p) + (depth <= 2 ? rnd() * 6 : 0); b[r][c] = 0; if (v > bv) { bv = v; best = [c]; } else if (v === bv) best.push(c); }
  return best[Math.floor(rnd() * best.length)];
}
