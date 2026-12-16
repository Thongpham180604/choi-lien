// Đặt Bom – logic thuần: đấu trường, vụ nổ dây chuyền, bản đồ nguy hiểm, trí khôn máy.
export const GW = 15, GH = 13, EMPTY = 0, SOLID = 1, CRATE = 2, FUSE = 2.4, FLAME = 0.55;
export const SPAWN = [{ x: 1, y: 1 }, { x: 13, y: 11 }, { x: 13, y: 1 }, { x: 1, y: 11 }];
export const idx = (x, y) => y * GW + x;
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const DNAME = ['up', 'right', 'down', 'left'];

export function gen(rnd, density = 0.72) {
  const g = new Uint8Array(GW * GH), items = new Map();
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (x === 0 || y === 0 || x === GW - 1 || y === GH - 1 || (x % 2 === 0 && y % 2 === 0)) g[idx(x, y)] = SOLID;
  }
  const safe = new Set();
  for (const s of SPAWN) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) safe.add(idx(s.x + dx, s.y + dy));
  // ô kế bên góc chỉ giữ lối ra hai phía, ô xa hơn một bước vẫn có thể là thùng
  for (const s of SPAWN) { for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) safe.delete(idx(s.x + dx, s.y + dy)); }
  for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) {
    const i = idx(x, y);
    if (g[i] === EMPTY && !safe.has(i) && rnd() < density) {
      g[i] = CRATE;
      const r = rnd(); if (r < 0.12) items.set(i, 'bomb'); else if (r < 0.24) items.set(i, 'fire'); else if (r < 0.31) items.set(i, 'speed');
    }
  }
  return { g, items };
}
// Các ô bị lửa của một quả bom (dừng ở tường; phá thùng đầu tiên rồi dừng)
export function blast(g, b) {
  const cells = [{ x: b.x, y: b.y, crate: false }];
  for (const [dx, dy] of DIRS) for (let k = 1; k <= b.range; k++) {
    const x = b.x + dx * k, y = b.y + dy * k, c = g[idx(x, y)];
    if (c === SOLID) break;
    cells.push({ x, y, crate: c === CRATE, end: k === b.range, dir: [dx, dy] });
    if (c === CRATE) break;
  }
  return cells;
}
// Thời điểm nổ thật của từng bom khi tính cả nổ dây chuyền
export function chainTimes(g, bombs) {
  const t = bombs.map((b) => b.t);
  let changed = true;
  while (changed) {
    changed = false;
    bombs.forEach((b, i) => { for (const c of blast(g, b)) bombs.forEach((o, j) => { if (j !== i && o.x === c.x && o.y === c.y && t[i] < t[j]) { t[j] = t[i]; changed = true; } }); });
  }
  return t;
}
// Bản đồ nguy hiểm: ô → số giây trước khi bị lửa (0 = đang cháy)
export function danger(g, bombs, flames) {
  const d = new Map(), times = chainTimes(g, bombs);
  for (const f of flames) d.set(idx(f.x, f.y), 0);
  bombs.forEach((b, i) => { for (const c of blast(g, b)) { const k = idx(c.x, c.y); if (!d.has(k) || d.get(k) > times[i]) d.set(k, times[i]); } });
  return d;
}
export const walkable = (g, bombsSet, x, y) => x >= 0 && y >= 0 && x < GW && y < GH && g[idx(x, y)] === EMPTY && !bombsSet.has(idx(x, y));
// BFS từ (x,y): trả về khoảng cách và bước đầu tiên tới mỗi ô
export function bfs(g, bombsSet, sx, sy, avoid) {
  const dist = new Map([[idx(sx, sy), 0]]), first = new Map([[idx(sx, sy), -1]]), q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift(), d0 = dist.get(idx(x, y));
    for (let k = 0; k < 4; k++) {
      const nx = x + DIRS[k][0], ny = y + DIRS[k][1], ni = idx(nx, ny);
      if (dist.has(ni) || !walkable(g, bombsSet, nx, ny) || (avoid && avoid(nx, ny, d0 + 1))) continue;
      dist.set(ni, d0 + 1); first.set(ni, first.get(idx(x, y)) === -1 ? k : first.get(idx(x, y))); q.push([nx, ny]);
    }
  }
  return { dist, first };
}
// Tìm ô an toàn gần nhất kịp chạy tới (spt = giây cho mỗi ô)
export function escape(g, bombs, flames, sx, sy, spt) {
  const d = danger(g, bombs, flames), bs = new Set(bombs.map((b) => idx(b.x, b.y)));
  const r = bfs(g, bs, sx, sy, (x, y, steps) => { const t = d.get(idx(x, y)); return t !== undefined && (t <= steps * spt + 0.05 && t + FLAME >= steps * spt - 0.3); });
  let best = null;
  for (const [i, dd] of r.dist) if (!d.has(i) && (!best || dd < best.d)) best = { i, d: dd, dir: r.first.get(i) };
  return best;
}
// Có nên đặt bom ở (x,y)? Chỉ khi sau đó vẫn chạy thoát được
export function safeToBomb(g, bombs, flames, x, y, range, spt) {
  const nb = bombs.concat([{ x, y, t: FUSE, range }]);
  const bs = new Set(bombs.map((b) => idx(b.x, b.y)));
  const d = danger(g, nb, flames);
  const r = bfs(g, bs, x, y, (cx, cy, steps) => { const t = d.get(idx(cx, cy)); return t !== undefined && t <= steps * spt + 0.05; });
  for (const [i, dd] of r.dist) if (!d.has(i) && dd * spt < FUSE - 0.4) return true;
  return false;
}
// Ô bị chặn từ ngoài vào trong (vòng xoáy cuối trận)
export function spiral() {
  const out = []; let x0 = 1, y0 = 1, x1 = GW - 2, y1 = GH - 2;
  while (x0 <= x1 && y0 <= y1) {
    for (let x = x0; x <= x1; x++) out.push([x, y0]); y0++;
    for (let y = y0; y <= y1; y++) out.push([x1, y]); x1--;
    if (y0 <= y1) { for (let x = x1; x >= x0; x--) out.push([x, y1]); y1--; }
    if (x0 <= x1) { for (let y = y1; y >= y0; y--) out.push([x0, y]); x0++; }
  }
  return out;
}
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
