// Giếng Sâu Vô Tận – sinh giếng theo hàng: gờ tường, bục nổi, khối vỡ được, quái, ngọc, cửa hàng, trùm.
export const TS = 20, COLS = 15, ZONES = 4, PER_ZONE = 3;
export const E = 0, WALL = 1, BLOCK = 2, HARD = 3, PLAT = 4; // HARD: khối cứng có ngọc (2 phát)
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const POOL = [
  ['bat', 'snail', 'jelly', 'bat', 'spiky'],
  ['bat', 'jelly', 'spiky', 'frog', 'eye', 'snail'],
  ['bat', 'spiky', 'frog', 'eye', 'ghost', 'jelly', 'turtle'],
  ['bat', 'spiky', 'frog', 'eye', 'ghost', 'turtle', 'jelly']
];
export function levelParams(z, l, seed) { const i = z * PER_ZONE + l; return { z, l, i, seed: (seed || 777) + i * 1013, rows: 120 + i * 10, dens: 0.55 + i * 0.07, boss: l === PER_ZONE - 1 }; }
export function generate(o) {
  const r = mulberry(o.seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pk = (a) => a[Math.floor(r() * a.length)];
  const H = o.rows + (o.boss ? 26 : 10), g = new Uint8Array(COLS * H), ents = [];
  const at = (x, y) => (x < 0 || x >= COLS || y < 0 || y >= H ? WALL : g[y * COLS + x]);
  const set = (x, y, v) => { if (x >= 0 && x < COLS && y >= 0 && y < H) g[y * COLS + x] = v; };
  for (let y = 0; y < H; y++) { set(0, y, WALL); set(COLS - 1, y, WALL); }
  // đỉnh: bục xuất phát
  for (let x = 1; x < COLS - 1; x++) if (x < 5 || x > 9) set(x, 4, WALL);
  const pool = POOL[o.z];
  let y = 9; const shopRow = Math.floor(o.rows * (0.45 + r() * 0.15)); let shopDone = false, gunDone = 0;
  while (y < o.rows - 4) {
    const k = r();
    if (!shopDone && y >= shopRow) {
      // ngách cửa hàng: gờ dài một bên, cửa ở sát tường
      const left = r() < 0.5; for (let i = 0; i < 4; i++) set(left ? 1 + i : COLS - 2 - i, y, WALL);
      for (let yy = y - 3; yy < y; yy++) set(left ? 0 : COLS - 1, yy, E);
      ents.push({ t: 'shop', x: left ? 0 : COLS - 1, y: y - 1 }); shopDone = true; y += ri(4, 6); continue;
    }
    if (k < 0.3) { // gờ từ tường
      const left = r() < 0.5, w = ri(2, 5); for (let i = 0; i < w; i++) set(left ? 1 + i : COLS - 2 - i, y, WALL);
      if (r() < 0.25) for (let i = 0; i < w; i++) set(left ? 1 + i : COLS - 2 - i, y + 1, WALL);
      if (r() < o.dens) ents.push({ t: 'e', k: pk(['snail', 'spiky', 'frog', 'turtle'].filter((q) => pool.includes(q)).concat('snail')), x: left ? 1 + ri(0, w - 1) : COLS - 2 - ri(0, w - 1), y: y - 1 });
    } else if (k < 0.55) { // bục nổi
      const w = ri(2, 4), x0 = ri(2, COLS - 3 - w); for (let i = 0; i < w; i++) set(x0 + i, y, r() < 0.2 ? BLOCK : WALL);
      if (r() < o.dens * 0.8) ents.push({ t: 'e', k: pk(['snail', 'spiky', 'frog', 'turtle'].filter((q) => pool.includes(q)).concat('snail')), x: x0 + ri(0, w - 1), y: y - 1 });
    } else if (k < 0.75) { // cụm khối vỡ
      const w = ri(3, 7), x0 = ri(1, COLS - 1 - w), h = ri(1, 2);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x0 + i, y + j, r() < 0.22 ? HARD : BLOCK);
      y += h - 1;
    } else if (k < 0.85) { // bục một chiều
      const w = ri(3, 5), x0 = ri(1, COLS - 1 - w); for (let i = 0; i < w; i++) set(x0 + i, y, PLAT);
    }
    // quái bay
    if (r() < o.dens * 0.45) ents.push({ t: 'e', k: pk(['bat', 'jelly', 'eye', 'ghost'].filter((q) => pool.includes(q)).concat('bat')), x: ri(2, COLS - 3), y: y + 2 });
    if (r() < 0.22) ents.push({ t: 'gem', x: ri(1, COLS - 2), y: y + 1, n: ri(3, 6) });
    if (gunDone < 2 && y > o.rows * (0.25 + gunDone * 0.4) && r() < 0.3) { ents.push({ t: 'gun', x: ri(3, COLS - 4), y: y + 2 }); gunDone++; }
    y += ri(3, 5);
  }
  // đảm bảo mỗi hàng có lối xuống: không hàng nào kín tường cứng
  for (let yy = 5; yy < o.rows; yy++) {
    let run = 0, best = 0; for (let x = 1; x < COLS - 1; x++) { if (at(x, yy) === WALL) run = 0; else { run++; best = Math.max(best, run); } }
    if (best < 2) { const x = 6 + Math.floor(r() * 2); set(x, yy, BLOCK); set(x + 1, yy, BLOCK); }
  }
  // đáy: sàn + cổng xuống (hoặc phòng trùm)
  const fy = H - 3;
  for (let yy = fy; yy < H; yy++) for (let x = 0; x < COLS; x++) set(x, yy, WALL);
  if (o.boss) { for (let yy = o.rows; yy < fy; yy++) for (let x = 1; x < COLS - 1; x++) set(x, yy, E); set(3, fy - 6, PLAT); set(4, fy - 6, PLAT); set(COLS - 4, fy - 6, PLAT); set(COLS - 5, fy - 6, PLAT); ents.push({ t: 'boss', x: 7, y: fy - 1, top: o.rows }); }
  else ents.push({ t: 'exit', x: 7, y: fy - 1 });
  // bỏ quái nằm trong khối
  const ok = ents.filter((e) => e.t !== 'e' || at(e.x, e.y) === E);
  return { W: COLS, H, g, ents: ok, floor: fy, rows: o.rows };
}
// kiểm tra: từ đỉnh rơi/đi/bắn phá được tới đáy (khối vỡ coi như đi qua được)
export function reachable(lv) {
  const { H, g } = lv, at = (x, y) => (x < 0 || x >= COLS || y < 0 || y >= H ? WALL : g[y * COLS + x]);
  const free = (x, y) => at(x, y) !== WALL;
  const seen = new Uint8Array(COLS * H), q = [[7, 2]]; seen[2 * COLS + 7] = 1; let maxY = 0;
  while (q.length) { const [x, y] = q.pop(); maxY = Math.max(maxY, y); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (!free(nx, ny) || seen[ny * COLS + nx]) continue; if (dy < 0 && free(x, y + 1)) continue; seen[ny * COLS + nx] = 1; q.push([nx, ny]); } }
  return maxY >= lv.floor - 1;
}
