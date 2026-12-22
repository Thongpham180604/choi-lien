// Xếp Khối 10×10 – thả khối vào bàn, lấp đầy hàng hoặc cột để xóa.
export const N = 10;
const S = (rows) => { const c = []; rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') c.push([x, y]); })); return c; };
// [hình, trọng số xuất hiện]
export const SHAPES = [
  [S(['#']), 2], [S(['##']), 3], [S(['#', '#']), 3], [S(['###']), 3], [S(['#', '#', '#']), 3],
  [S(['####']), 2], [S(['#', '#', '#', '#']), 2], [S(['#####']), 1], [S(['#', '#', '#', '#', '#']), 1],
  [S(['##', '##']), 3], [S(['###', '###', '###']), 1],
  [S(['##', '#.']), 2], [S(['##', '.#']), 2], [S(['#.', '##']), 2], [S(['.#', '##']), 2],
  [S(['###', '#..', '#..']), 1], [S(['###', '..#', '..#']), 1], [S(['#..', '#..', '###']), 1], [S(['..#', '..#', '###']), 1],
  [S(['###', '.#.']), 2], [S(['.#.', '###']), 2], [S(['#.', '##', '#.']), 2], [S(['.#', '##', '.#']), 2],
  [S(['##.', '.##']), 1], [S(['.##', '##.']), 1], [S(['#.', '##', '.#']), 1], [S(['.#', '##', '#.']), 1],
  [S(['#..', '###']), 1], [S(['..#', '###']), 1], [S(['###', '#..']), 1], [S(['###', '..#']), 1],
];
const TOTAL_W = SHAPES.reduce((a, s) => a + s[1], 0);
export const shapeCells = (k) => SHAPES[k][0];
export function shapeSize(k) { const c = shapeCells(k); return { w: Math.max(...c.map((p) => p[0])) + 1, h: Math.max(...c.map((p) => p[1])) + 1 }; }
export function emptyGrid() { return new Array(N * N).fill(0); }
export function canPlace(grid, k, x, y) {
  for (const [dx, dy] of shapeCells(k)) {
    const cx = x + dx, cy = y + dy;
    if (cx < 0 || cy < 0 || cx >= N || cy >= N || grid[cy * N + cx]) return false;
  }
  return true;
}
export function fitsAnywhere(grid, k) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (canPlace(grid, k, x, y)) return true;
  return false;
}
// Các hàng/cột đầy
export function fullLines(grid) {
  const rows = [], cols = [];
  for (let i = 0; i < N; i++) {
    let r = true, c = true;
    for (let j = 0; j < N; j++) { if (!grid[i * N + j]) r = false; if (!grid[j * N + i]) c = false; }
    if (r) rows.push(i); if (c) cols.push(i);
  }
  return { rows, cols };
}
function pickShape(rand) { let r = rand() * TOTAL_W; for (let k = 0; k < SHAPES.length; k++) { r -= SHAPES[k][1]; if (r < 0) return k; } return 0; }
// Rút 3 khối mới; cố gắng để ít nhất 1 khối đặt được (thử lại vài lần), nhưng không đảm bảo.
export function deal(grid, rand) {
  let tray = [];
  for (let tries = 0; tries < 6; tries++) {
    tray = [pickShape(rand), pickShape(rand), pickShape(rand)];
    if (tray.some((k) => fitsAnywhere(grid, k))) break;
  }
  return tray;
}
export function newGame(rand = Math.random) {
  const grid = emptyGrid();
  return { grid, tray: deal(grid, rand), score: 0, streak: 0, lines: 0, placed: 0, over: false };
}
// Đặt khối ở ô tray[slot] tại (x, y), màu = color. Trả về thông tin để vẽ hiệu ứng, hoặc null nếu không hợp lệ.
export function place(s, slot, x, y, rand = Math.random, color = 1) {
  const k = s.tray[slot];
  if (k == null || s.over || !canPlace(s.grid, k, x, y)) return null;
  const cells = shapeCells(k);
  for (const [dx, dy] of cells) s.grid[(y + dy) * N + x + dx] = color;
  s.tray[slot] = null; s.placed++;
  let gain = cells.length;
  const { rows, cols } = fullLines(s.grid);
  const n = rows.length + cols.length;
  const cleared = [];
  if (n) {
    for (const r of rows) for (let j = 0; j < N; j++) cleared.push(r * N + j);
    for (const c of cols) for (let j = 0; j < N; j++) cleared.push(j * N + c);
    for (const i of cleared) s.grid[i] = 0;
    s.streak++;
    gain += lineScore(n, s.streak);
    s.lines += n;
  } else s.streak = 0;
  s.score += gain;
  const bonusClear = n > 0 && s.grid.every((v) => !v);
  if (bonusClear) { s.score += 300; gain += 300; }
  let dealt = false;
  if (s.tray.every((t) => t == null)) { s.tray = deal(s.grid, rand); dealt = true; }
  if (!s.tray.some((t) => t != null && fitsAnywhere(s.grid, t))) s.over = true;
  return { rows, cols, cleared: [...new Set(cleared)], gain, lines: n, streak: s.streak, perfect: bonusClear, dealt };
}
// 1 đường = 10, 2 = 30, 3 = 60, … (n(n+1)/2 × 10), nhân thêm theo chuỗi xóa liên tiếp.
export function lineScore(n, streak) { return 10 * n * (n + 1) / 2 * Math.min(1 + (streak - 1) * 0.5, 5); }

// ---------- Phiêu lưu: 40 màn, nhặt hết ngọc (ô 9) bằng cách xóa hàng/cột chứa chúng; ô đá (8) là chướng ngại ----------
export const ADV_LEN = 40, GEM = 9, STONE = 8;
function rng(seed) { let x = (seed >>> 0) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
export function advSpec(n) { return { n, gems: Math.min(14, 3 + Math.floor(n / 3)), stones: Math.min(12, Math.floor(n * 0.45)), filler: Math.min(16, 6 + Math.floor(n * 0.4)), par: 10 + Math.floor(n / 2) }; }
export function advGame(n, rand = Math.random) {
  // thử vài hạt giống cho tới khi bàn còn đủ chỗ cho khối 3×3 và thanh 4 ô ngang/dọc
  let best = null;
  for (let t = 0; t < 30; t++) { best = advTry(n, t, rand); if ([10, 5, 6].every((k) => fitsAnywhere(best.grid, k))) break; }
  return best;
}
function advTry(n, attempt, rand) {
  const sp = advSpec(n), r = rng(n * 977 + 5 + attempt * 7919), grid = emptyGrid();
  const free = () => { for (let t = 0; t < 200; t++) { const i = Math.floor(r() * N * N); if (!grid[i]) return i; } return -1; };
  // không để hàng/cột nào đầy sẵn
  const safe = (i) => { const y = (i / N) | 0, x = i % N; let rc = 0, cc = 0; for (let j = 0; j < N; j++) { if (grid[y * N + j]) rc++; if (grid[j * N + x]) cc++; } return rc < N - 2 && cc < N - 2; };
  for (let k = 0; k < sp.filler; k++) { const i = free(); if (i >= 0 && safe(i)) grid[i] = 1 + Math.floor(r() * 7); }
  for (let k = 0; k < sp.stones; k++) { const i = free(); if (i >= 0 && safe(i)) grid[i] = STONE; }
  let g = 0; for (let t = 0; t < 400 && g < sp.gems; t++) { const i = free(); if (i >= 0 && safe(i)) { grid[i] = GEM; g++; } }
  return { grid, tray: deal(grid, rand), score: 0, streak: 0, lines: 0, placed: 0, over: false, adv: n, gems: g, gemsLeft: g };
}
export const gemsLeft = (grid) => grid.filter((v) => v === GEM).length;
export const advStars = (placed, sp) => (placed <= sp.par ? 3 : placed <= sp.par * 1.6 ? 2 : 1);

// [w21] 💣 Bom hẹn giờ: cứ 5 khối đặt xuống, một quả bom (đếm 9) rơi vào ô trống; mỗi lần đặt khối bom đếm lùi 1;
// xóa hàng/cột chứa bom để gỡ (+50). Bom về 0 là thua. Từ 40 khối đặt, bom mới đếm từ 7.
export const BOMB = 10;
export function bombStep(s, rand = Math.random) {
  const out = { defused: 0, exploded: false, spawned: -1 };
  const b = s.bombs || (s.bombs = {});
  for (const k of Object.keys(b)) { if (s.grid[k] !== BOMB) { delete b[k]; out.defused++; s.score += 50; } }
  for (const k of Object.keys(b)) { b[k]--; if (b[k] <= 0) out.exploded = true; }
  if (!out.exploded && s.placed % 5 === 0) {
    const free = []; for (let i = 0; i < N * N; i++) if (!s.grid[i]) free.push(i);
    if (free.length > 6) { const i = free[Math.floor(rand() * free.length)]; s.grid[i] = BOMB; b[i] = s.placed >= 40 ? 7 : 9; out.spawned = i; }
  }
  if (out.exploded) s.over = true;
  else if (out.spawned >= 0 && !s.tray.some((t) => t != null && fitsAnywhere(s.grid, t))) s.over = true;
  return out;
}
