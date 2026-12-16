// Vịt Con Qua Đường – logic thuần: làn đường, làn sông, va chạm.
export const TILE = 24, COLS = 15, ROWS = 13, W = COLS * TILE;
export const NESTS = [1, 4, 7, 10, 13]; // cột của 5 tổ trên hàng 0
export const RIVER = [1, 2, 3, 4, 5], ROAD = [7, 8, 9, 10, 11], MID = 6, START = 12;
export const SPAN = W + TILE * 6; // chu kỳ cuộn của mỗi làn (px)
// Mẫu làn: kind, hướng, tốc độ cơ bản (px/s), danh sách [vị trí bắt đầu (ô), độ dài (ô)]
const BASE = {
  1: { kind: 'log', dir: 1, speed: 38, items: [[0, 4], [7, 3], [13, 4]] },
  2: { kind: 'pad', dir: -1, speed: 46, items: [[0, 2], [5, 3], [10, 2], [15, 2]] },
  3: { kind: 'log', dir: 1, speed: 64, items: [[0, 6], [10, 5]] },
  4: { kind: 'log', dir: -1, speed: 34, items: [[0, 3], [6, 3], [12, 3]] },
  5: { kind: 'pad', dir: 1, speed: 52, items: [[0, 3], [7, 2], [12, 3]] },
  7: { kind: 'truck', dir: -1, speed: 44, items: [[0, 2], [9, 2]] },
  8: { kind: 'car', dir: 1, speed: 70, items: [[0, 1], [6, 1], [13, 1]] },
  9: { kind: 'bike', dir: -1, speed: 92, items: [[0, 1], [10, 1]] },
  10: { kind: 'car', dir: 1, speed: 48, items: [[0, 1], [5, 1], [11, 1]] },
  11: { kind: 'car', dir: -1, speed: 40, items: [[0, 1], [4, 1], [9, 1], [16, 1]] }
};
export function lanes(level) {
  const k = 1 + Math.min(level, 12) * 0.13;
  const out = {};
  for (const [row, L] of Object.entries(BASE)) {
    const y = +row, items = L.items.map(([x, len]) => ({ x: x * TILE, len: len * TILE }));
    // màn cao: thêm xe trên đường, gỗ ngắn lại trên sông
    if (level >= 3 && L.kind === 'car' && y === 8) items.push({ x: 16 * TILE + 8, len: TILE });
    if (level >= 5 && L.kind === 'log') for (const it of items) it.len = Math.max(2 * TILE, it.len - TILE);
    out[y] = { y, kind: L.kind, dir: L.dir, speed: L.speed * k, items, sink: L.kind === 'pad' ? (level >= 2 ? 1 : 0) : 0 };
  }
  return out;
}
export const wrap = (x) => ((x % SPAN) + SPAN) % SPAN - TILE * 3; // vị trí trên màn (−3 ô … W+3 ô)
export function itemsAt(lane, t) { return lane.items.map((it, i) => ({ ...it, i, sx: wrap(it.x + lane.dir * lane.speed * t) })); }
// Lá sen chìm theo chu kỳ (nhóm thứ hai của làn chìm): 0 nổi · 1 chập chờn · 2 chìm
export function sinkState(lane, i, t) { if (!lane.sink || i % 2 === 0) return 0; const p = (t * 0.25 + i * 0.37) % 1; return p < 0.62 ? 0 : p < 0.78 ? 1 : p < 0.92 ? 2 : 1; }
// Tìm vật đỡ dưới chân vịt (tâm cx) trên làn sông
export function support(lane, cx, t) {
  for (const it of itemsAt(lane, t)) if (cx >= it.sx + 3 && cx <= it.sx + it.len - 3 && sinkState(lane, it.i, t) < 2) return it;
  return null;
}
export function hitCar(lane, x0, x1, t) { return itemsAt(lane, t).some((it) => x1 > it.sx + 3 && x0 < it.sx + it.len - 3); }
export function nestAt(cx) { for (let i = 0; i < NESTS.length; i++) if (Math.abs(cx - (NESTS[i] + 0.5) * TILE) < TILE * 0.62) return i; return -1; }
export const clampX = (x) => Math.max(0, Math.min(W - TILE, x));
