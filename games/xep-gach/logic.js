// Xếp Gạch Rơi – logic thuần để kiểm thử tự động.
export const W = 10, H = 20;
// 7 khối 4 ô. Mỗi khối có 4 trạng thái xoay, tọa độ [x, y] trong khung 4×4.
const BASE = {
  I: [[0, 1], [1, 1], [2, 1], [3, 1]],
  O: [[1, 0], [2, 0], [1, 1], [2, 1]],
  T: [[1, 0], [0, 1], [1, 1], [2, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
  J: [[0, 0], [0, 1], [1, 1], [2, 1]],
  L: [[2, 0], [0, 1], [1, 1], [2, 1]]
};
export const KINDS = Object.keys(BASE);
function rotateCells(cells, size) { return cells.map(([x, y]) => [size - 1 - y, x]); }
export const SHAPES = {};
for (const k of KINDS) {
  const size = k === 'I' ? 4 : k === 'O' ? 4 : 3;
  const rots = [BASE[k]];
  for (let r = 1; r < 4; r++) rots.push(k === 'O' ? BASE[k] : rotateCells(rots[r - 1], size));
  SHAPES[k] = rots;
}

// Túi 7 khối: mỗi lượt 7 khối đều xuất hiện đúng một lần, tránh chờ quá lâu một khối.
export function bag(rand = Math.random) {
  const a = KINDS.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function emptyBoard() { return Array.from({ length: H }, () => Array(W).fill(null)); }

export function cells(p) { return SHAPES[p.k][p.r].map(([x, y]) => [p.x + x, p.y + y]); }

export function fits(board, p) {
  for (const [x, y] of cells(p)) {
    if (x < 0 || x >= W || y >= H) return false;
    if (y >= 0 && board[y][x]) return false;
  }
  return true;
}

export function spawnPiece(k) { return { k, r: 0, x: k === 'O' ? 3 : 3, y: k === 'I' ? -1 : 0 }; }

export function tryMove(board, p, dx, dy) {
  const n = { ...p, x: p.x + dx, y: p.y + dy };
  return fits(board, n) ? n : null;
}

// Xoay có thử đẩy sang bên (đá tường) để xoay được sát tường.
const KICKS = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1]];
export function tryRotate(board, p, dir = 1) {
  const r = (p.r + dir + 4) % 4;
  for (const [dx, dy] of KICKS) {
    const n = { ...p, r, x: p.x + dx, y: p.y + dy };
    if (fits(board, n)) return n;
  }
  return null;
}

export function dropDistance(board, p) {
  let d = 0;
  while (fits(board, { ...p, y: p.y + d + 1 })) d++;
  return d;
}

// Gắn khối vào bàn. Trả về { lines: số hàng xóa, rows: chỉ số hàng xóa, topOut }
export function lock(board, p) {
  let topOut = false;
  for (const [x, y] of cells(p)) { if (y < 0) topOut = true; else board[y][x] = p.k; }
  const rows = [];
  for (let y = 0; y < H; y++) if (board[y].every((c) => c)) rows.push(y);
  for (const y of rows) { board.splice(y, 1); board.unshift(Array(W).fill(null)); }
  return { lines: rows.length, rows, topOut };
}

export const LINE_SCORE = [0, 100, 300, 500, 800];
export function levelFor(lines, start) { return start + Math.floor(lines / 10); }
// Thời gian rơi một ô (giây) theo cấp – chậm ở cấp đầu cho người mới.
export function gravity(level) { return Math.max(0.05, Math.pow(0.8 - (level - 1) * 0.007, level - 1)); }
