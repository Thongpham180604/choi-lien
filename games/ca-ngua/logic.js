// Cờ Cá Ngựa – logic thuần: đường đi 52 ô, chuồng, đường về đích, đá quân.
export const START = [0, 13, 26, 39];
const seg = (pts) => pts;
export const TRACK = (() => {
  const p = [];
  for (let x = 1; x <= 5; x++) p.push([x, 6]);
  for (let y = 5; y >= 0; y--) p.push([6, y]);
  p.push([7, 0]);
  for (let y = 0; y <= 5; y++) p.push([8, y]);
  for (let x = 9; x <= 14; x++) p.push([x, 6]);
  p.push([14, 7]);
  for (let x = 14; x >= 9; x--) p.push([x, 8]);
  for (let y = 9; y <= 14; y++) p.push([8, y]);
  p.push([7, 14]);
  for (let y = 14; y >= 9; y--) p.push([6, y]);
  for (let x = 5; x >= 0; x--) p.push([x, 8]);
  p.push([0, 7]); p.push([0, 6]);
  return seg(p);
})();
export const HOME = [[1, 7, 1, 0], [7, 1, 0, 1], [13, 7, -1, 0], [7, 13, 0, -1]]; // ô đầu và hướng của đường về đích
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const FIN = 56;
export const absOf = (pl, p) => (START[pl] + p) % 52;
export function cellOf(pl, p) {
  if (p < 0 || p >= FIN) return null;
  if (p <= 50) return TRACK[absOf(pl, p)];
  const [x, y, dx, dy] = HOME[pl], k = p - 51; return [x + dx * k, y + dy * k];
}
export function canMove(st, pl, h, roll) {
  const p = st.pos[pl][h];
  if (p === FIN) return false;
  if (p < 0) return roll === 6 || roll === 1;
  if (p + roll > FIN) return false;
  return true;
}
export function target(st, pl, h, roll) { const p = st.pos[pl][h]; return p < 0 ? 0 : p + roll; }
export function move(st, pl, h, roll) {
  const np = target(st, pl, h, roll); st.pos[pl][h] = np; let captured = null;
  if (np <= 50) { const a = absOf(pl, np); if (!SAFE.has(a)) for (let o = 0; o < 4; o++) if (o !== pl && st.active[o]) for (let k = 0; k < 4; k++) { const q = st.pos[o][k]; if (q >= 0 && q <= 50 && absOf(o, q) === a) { st.pos[o][k] = -1; captured = [o, k]; } } }
  return { np, captured, done: np === FIN };
}
export const finished = (st, pl) => st.pos[pl].every((p) => p === FIN);
export function newGame(active) { return { pos: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]), active }; }
// Máy chọn nước: đá quân > về đích > ra quân > tới ô an toàn > đi quân xa nhất
export function botPick(st, pl, roll) {
  let best = -1, bv = -1e9;
  for (let h = 0; h < 4; h++) {
    if (!canMove(st, pl, h, roll)) continue;
    const p = st.pos[pl][h], np = target(st, pl, h, roll); let v = np;
    if (p < 0) v += 40;
    if (np === FIN) v += 60;
    if (np > 50) v += 20;
    if (np <= 50) { const a = absOf(pl, np); if (SAFE.has(a)) v += 15; for (let o = 0; o < 4; o++) if (o !== pl && st.active[o]) for (const q of st.pos[o]) if (q >= 0 && q <= 50) { const qa = absOf(o, q); if (qa === a && !SAFE.has(a)) v += 80; const d = (a - qa + 52) % 52; if (d > 0 && d <= 6 && !SAFE.has(a)) v -= 18; } }
    if (v > bv) { bv = v; best = h; }
  }
  return best;
}
