// Ghép Kẹo – logic thuần: tìm hàng 3+, kẹo đặc biệt, rơi và lấp đầy.
export const N = 8, K = 6;
export function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
export const cell = (t, sp = 0) => ({ t, sp }); // sp: 0 thường, 1 sọc ngang, 2 sọc dọc, 3 bom màu
export function fill(r) {
  const g = [];
  for (let y = 0; y < N; y++) { g.push([]); for (let x = 0; x < N; x++) { let t; do t = Math.floor(r() * K); while ((x >= 2 && g[y][x - 1].t === t && g[y][x - 2].t === t) || (y >= 2 && g[y - 1][x].t === t && g[y - 2][x].t === t)); g[y].push(cell(t)); } }
  return g;
}
// Trả về danh sách nhóm {cells:[[x,y]], dir:'h'|'v', len}
export function groups(g) {
  const out = [];
  for (let y = 0; y < N; y++) { let x = 0; while (x < N) { const c = g[y][x]; let e = x + 1; if (c && c.sp !== 3) while (e < N && g[y][e] && g[y][e].sp !== 3 && g[y][e].t === c.t) e++; if (c && e - x >= 3) out.push({ dir: 'h', len: e - x, cells: Array.from({ length: e - x }, (_, i) => [x + i, y]) }); x = e; } }
  for (let x = 0; x < N; x++) { let y = 0; while (y < N) { const c = g[y][x]; let e = y + 1; if (c && c.sp !== 3) while (e < N && g[e][x] && g[e][x].sp !== 3 && g[e][x].t === c.t) e++; if (c && e - y >= 3) out.push({ dir: 'v', len: e - y, cells: Array.from({ length: e - y }, (_, i) => [x, y + i]) }); y = e; } }
  return out;
}
export function hasMove(g) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const X = x + dx, Y = y + dy; if (X >= N || Y >= N) continue;
    if (g[y][x].sp === 3 || g[Y][X].sp === 3) return true;
    swap(g, x, y, X, Y); const ok = groups(g).length > 0; swap(g, x, y, X, Y); if (ok) return true;
  }
  return false;
}
export function swap(g, a, b, c, d) { const t = g[b][a]; g[b][a] = g[d][c]; g[d][c] = t; }
// Mở rộng ô bị xóa theo kẹo đặc biệt
export function expand(g, set, colorOf) {
  const q = [...set].map((k) => k.split(',').map(Number)); const seen = new Set(set);
  while (q.length) {
    const [x, y] = q.pop(), c = g[y][x]; if (!c) continue;
    const add = (X, Y) => { const k = X + ',' + Y; if (X < 0 || Y < 0 || X >= N || Y >= N || seen.has(k)) return; seen.add(k); q.push([X, Y]); };
    if (c.sp === 1) for (let i = 0; i < N; i++) add(i, y);
    if (c.sp === 2) for (let i = 0; i < N; i++) add(x, i);
    if (c.sp === 3) { const t = colorOf != null ? colorOf : 0; for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) if (g[Y][X] && g[Y][X].t === t) add(X, Y); }
  }
  return seen;
}
// Rơi xuống và lấp ô mới; trả về danh sách di chuyển để hoạt họa
export function collapse(g, r) {
  const moves = [];
  for (let x = 0; x < N; x++) {
    let w = N - 1;
    for (let y = N - 1; y >= 0; y--) if (g[y][x]) { if (w !== y) { g[w][x] = g[y][x]; g[y][x] = null; moves.push({ x, from: y, to: w }); } w--; }
    for (let y = w; y >= 0; y--) { g[y][x] = cell(Math.floor(r() * K)); moves.push({ x, from: y - (w + 1), to: y }); }
  }
  return moves;
}
export const baseLevel = (n) => ({ target: Math.round(1200 + n * 650 + n * n * 18), moves: Math.max(14, 26 - Math.floor(n / 4)) });
// [w21] mục tiêu đa dạng: màn n%3==1 thu thập 2 loại kẹo, màn n%3==2 phá hết lớp băng (từ màn 15 băng dày 2 lớp ở giữa); điểm yêu cầu giảm còn 55%.
export function iceMask(n) {
  const m = [], thick = n >= 14;
  const pat = Math.floor(n / 3) % 4;
  for (let y = 0; y < N; y++) { const row = []; for (let x = 0; x < N; x++) {
    let on = pat === 0 ? (y >= 3 && y <= 4) || (x >= 3 && x <= 4)        // chữ thập
      : pat === 1 ? y >= N - 3                                           // ba hàng đáy
      : pat === 2 ? (x + y) % 2 === 0 && y >= 2 && y <= 5                // bàn cờ giữa
      : x <= 1 || x >= N - 2;                                            // hai cột mép
    if (n < 5) on = y === 3 || y === 4; // màn băng đầu tiên: chỉ 2 hàng giữa (làm quen)
    let v = on ? 1 : 0; if (on && thick && x >= 2 && x <= 5 && y >= 2 && y <= 5) v = 2;
    row.push(v); } m.push(row); }
  return m;
}
export function level(n) {
  const b = baseLevel(n);
  if (n >= 1 && n % 3 === 1) { const t1 = n % K, t2 = (n * 2 + 3) % K === t1 ? (t1 + 2) % K : (n * 2 + 3) % K, k = 16 + Math.round(n * 1.1); return { ...b, moves: b.moves + 2, target: Math.round(b.target * 0.55), collect: [{ t: t1, n: k }, { t: t2, n: k }] }; }
  if (n >= 2 && n % 3 === 2) return { ...b, moves: b.moves + 2, target: Math.round(b.target * 0.55), ice: iceMask(n) };
  return b;
}
export const iceLeft = (m) => (m ? m.reduce((s, r) => s + r.reduce((a, v) => a + v, 0), 0) : 0);
