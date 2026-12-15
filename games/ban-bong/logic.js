// Bắn Bong Bóng – lưới lục giác, ghép 3, bóng rơi khi không còn bám trần.
export const R = 16, COLS = 10, ROWH = R * Math.sqrt(3), W = COLS * 2 * R + R, H = 560, LIMIT_Y = 470;
// parity: hàng r lệch nửa ô nếu (r + parity) % 2 === 1; hàng lệch có COLS-1 ô
export const shifted = (r, parity) => (r + parity) % 2 === 1;
export const rowLen = (r, parity) => (shifted(r, parity) ? COLS - 1 : COLS);
export function cellPos(r, c, parity) { return { x: R + c * 2 * R + (shifted(r, parity) ? R : 0), y: R + r * ROWH }; }
export function neighbors(r, c, parity) {
  const s = shifted(r, parity);
  const d = s ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]] : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
  return d.map(([dr, dc]) => [r + dr, c + dc]).filter(([rr, cc]) => rr >= 0 && cc >= 0 && cc < rowLen(rr, parity));
}
export const get = (g, r, c) => (g[r] ? g[r][c] : undefined);
// Nhóm cùng màu nối nhau từ (r,c)
export function cluster(g, r, c, parity, sameColor = true) {
  const col = get(g, r, c); if (col == null || col < 0) return [];
  const seen = new Set([r + ',' + c]), out = [[r, c]], q = [[r, c]];
  while (q.length) {
    const [a, b] = q.pop();
    for (const [x, y] of neighbors(a, b, parity)) {
      const k = x + ',' + y, v = get(g, x, y);
      if (seen.has(k) || v == null || v < 0 || (sameColor && v !== col)) continue;
      seen.add(k); out.push([x, y]); q.push([x, y]);
    }
  }
  return out;
}
// Các bóng không còn nối với hàng trên cùng
export function floating(g, parity) {
  const seen = new Set(), q = [];
  (g[0] || []).forEach((v, c) => { if (v >= 0) { seen.add('0,' + c); q.push([0, c]); } });
  while (q.length) {
    const [a, b] = q.pop();
    for (const [x, y] of neighbors(a, b, parity)) { const k = x + ',' + y; if (!seen.has(k) && get(g, x, y) >= 0) { seen.add(k); q.push([x, y]); } }
  }
  const out = [];
  g.forEach((row, r) => row.forEach((v, c) => { if (v >= 0 && !seen.has(r + ',' + c)) out.push([r, c]); }));
  return out;
}
export function emptyRow(r, parity) { return new Array(rowLen(r, parity)).fill(-1); }
export function makeGrid(rows, colors, rand, parity = 0) {
  const g = [];
  for (let r = 0; r < rows; r++) g.push(Array.from({ length: rowLen(r, parity) }, () => Math.floor(rand() * colors)));
  return g;
}
// Đẩy thêm một hàng mới từ trên xuống. Trả về parity mới.
export function pushRow(g, colors, rand, parity) {
  const np = 1 - parity; // hàng 0 mới có độ lệch ngược hàng 0 cũ
  g.unshift(Array.from({ length: rowLen(0, np) }, () => Math.floor(rand() * colors)));
  return np;
}
// Ô trống gần vị trí (x,y) nhất, ưu tiên ô kề bóng có sẵn hoặc hàng 0.
export function snapCell(g, x, y, parity) {
  let best = null, bd = Infinity;
  const r0 = Math.max(0, Math.round((y - R) / ROWH) - 1);
  for (let r = r0; r <= r0 + 2; r++) {
    for (let c = 0; c < rowLen(r, parity); c++) {
      if (get(g, r, c) >= 0) continue;
      const attached = r === 0 || neighbors(r, c, parity).some(([a, b]) => get(g, a, b) >= 0);
      if (!attached) continue;
      const p = cellPos(r, c, parity), d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) { bd = d; best = [r, c]; }
    }
  }
  return best;
}
export function place(g, r, c, color, parity) {
  while (g.length <= r) g.push(emptyRow(g.length, parity));
  g[r][c] = color;
}
export function trim(g) { while (g.length && g[g.length - 1].every((v) => v < 0)) g.pop(); }
export function lowestY(g, parity) { let y = 0; g.forEach((row, r) => row.forEach((v, c) => { if (v >= 0) y = Math.max(y, cellPos(r, c, parity).y); })); return y; }
export function colorsLeft(g) { const s = new Set(); g.forEach((row) => row.forEach((v) => { if (v >= 0) s.add(v); })); return [...s]; }
