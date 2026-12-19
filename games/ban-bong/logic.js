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

// ---------- Phiêu lưu: 60 màn có hình mẫu, giới hạn phát bắn ----------
export function rng(seed) { let x = (seed >>> 0) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
export const ADV_LEN = 60;
const MASKS = [
  (r, c, n) => true, // đầy
  (r, c, n) => c >= Math.floor(r / 2) && c < n - Math.floor(r / 2), // phễu
  (r, c, n) => (r % 3 !== 2) || c % 3 === 0, // tầng có cột chống
  (r, c, n) => Math.abs(c - (n - 1) / 2) <= 1.2 + r * 0.9 || r < 2, // kim cương ngược
  (r, c, n) => c < 3 || c >= n - 3 || r < 2, // cổng
  (r, c, n) => (c + r) % 4 !== 3 || r === 0, // lưới thủng
  (r, c, n) => r < 3 || (c > 1 && c < n - 2 && r < 7) // nấm
];
export const MASK_NAMES = [['Bức tường', 'Wall'], ['Cái phễu', 'Funnel'], ['Giàn giáo', 'Scaffold'], ['Viên kim cương', 'Diamond'], ['Cổng thành', 'Gate'], ['Tấm lưới', 'Net'], ['Cây nấm', 'Mushroom']];
export function advSpec(n) {
  const colors = Math.min(6, 3 + Math.floor(n / 10)), rows = Math.min(10, 4 + Math.floor(n / 6)), mask = n % MASKS.length;
  return { n, colors, rows, mask, factor: Math.max(1.25, 1.75 - n * 0.009) };
}
// Tạo lưới của màn n (luôn bám trần, không có bóng lơ lửng) + số phát bắn cho phép
export function advLevel(n) {
  const sp = advSpec(n), r = rng(n * 7349 + 11), g = [];
  for (let row = 0; row < sp.rows; row++) {
    const len = rowLen(row, 0);
    // màu theo dải ngang + chút ngẫu nhiên để có cụm dễ đọc
    g.push(Array.from({ length: len }, (_, c) => (MASKS[sp.mask](row, c, len) ? (r() < 0.55 && row > 0 ? Math.floor((row + Math.floor(c / 3)) % sp.colors) : Math.floor(r() * sp.colors)) : -1)));
  }
  for (const [a, b] of floating(g, 0)) g[a][b] = -1;
  trim(g);
  const B = g.flat().filter((v) => v >= 0).length;
  const shots = Math.max(Math.ceil(B * 0.3), Math.min(Math.ceil(B * 0.75), Math.ceil(simulate(g, sp.colors, n) * sp.factor) + 3));
  return { g, colors: sp.colors, shots, spec: sp };
}
// Máy chơi tham lam (bỏ qua đường bay) để ước lượng số phát cần
export function simulate(g0, colors, seed = 1, cap = 400) {
  const r = rng(seed * 31 + 7), g = g0.map((x) => x.slice());
  let shots = 0, cur = null, next = null;
  const pick = () => { const left = colorsLeft(g); return left.length ? left[Math.floor(r() * left.length)] : 0; };
  cur = pick(); next = pick();
  while (colorsLeft(g).length && shots < cap) {
    let best = null;
    for (const col of [cur, next]) {
      for (let row = 0; row <= g.length; row++) for (let c = 0; c < rowLen(row, 0); c++) {
        if (get(g, row, c) >= 0) continue;
        if (!(row === 0 || neighbors(row, c, 0).some(([a, b]) => get(g, a, b) >= 0))) continue;
        const t = g.map((x) => x.slice()); place(t, row, c, col, 0);
        const grp = cluster(t, row, c, 0); let gain = 0;
        if (grp.length >= 3) { for (const [a, b] of grp) t[a][b] = -1; gain = grp.length + floating(t, 0).length * 1.5; }
        else gain = neighbors(row, c, 0).filter(([a, b]) => get(g, a, b) === col).length * 0.3 - row * 0.01;
        if (!best || gain > best.gain) best = { row, c, col, gain };
      }
    }
    if (best.col !== cur) [cur, next] = [next, cur];
    place(g, best.row, best.c, cur, 0); shots++;
    const grp = cluster(g, best.row, best.c, 0);
    if (grp.length >= 3) { for (const [a, b] of grp) g[a][b] = -1; for (const [a, b] of floating(g, 0)) g[a][b] = -1; trim(g); }
    cur = next; next = pick();
  }
  return shots;
}
export const advStars = (left, total) => (left >= total * 0.35 ? 3 : left >= total * 0.15 ? 2 : 1);
