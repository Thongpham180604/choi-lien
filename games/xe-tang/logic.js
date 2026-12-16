// Xe Tăng Giữ Thành – logic thuần: bản đồ, va chạm, đội hình địch.
export const T = 16, N = 26, FIELD = T * N; // ô con 16px, sân 26×26 ô con
export const EMPTY = 0, BRICK = 1, STEEL = 2, WATER = 3, GRASS = 4, BASE = 5;
// 8 màn chiến dịch, mỗi chữ là một ô lớn 32px (= 2×2 ô con).
// . trống · B gạch · S thép · W nước · G bụi cây
export const STAGES = [
  { name: 'Làng Gạch', name_en: 'Brick Village', map: [
    '.............', '..BBB...BBB..', '..B.......B..', '..B.GG.GG.B..', '.....GGG.....', 'SS..BB.BB..SS', '.....B.B.....',
    '.BB.......BB.', '.B..WW.WW..B.', '.B.........B.', '...BB...BB...', '.............', '.............'] },
  { name: 'Sông Xanh', name_en: 'Blue River', map: [
    '.............', '.BB.BB.BB.BB.', '.BB.BB.BB.BB.', '.............', 'WWW.WWWWW.WWW', '.............', '.S.BBB.BBB.S.',
    '.S.B.....B.S.', '...B.GGG.B...', '.GG...B...GG.', '.GG.BBBBB.GG.', '.............', '.............'] },
  { name: 'Rừng Rậm', name_en: 'Deep Woods', map: [
    '..G.......G..', '.GGG.GGG.GGG.', 'GGBGG.B.GGBGG', '.GGG.BBB.GGG.', '..G...S...G..', '.B.B.....B.B.', '.BGB.GGG.BGB.',
    '.B.B.GSG.B.B.', '.....GGG.....', 'SS.BB...BB.SS', '...B..G..B...', '.GG.......GG.', '.............'] },
  { name: 'Pháo Đài Thép', name_en: 'Steel Fort', map: [
    '.............', '.SSS.....SSS.', '.S.........S.', '.S.BBBBBBB.S.', '...B.....B...', '.BBB.SSS.BBB.', '.....S.S.....',
    'WW.B.....B.WW', '.B.BB.B.BB.B.', '.B.........B.', '.BBB.....BBB.', '.............', '.............'] },
  { name: 'Mê Cung', name_en: 'Labyrinth', map: [
    '.............', '.BBBBB.BBBBB.', '.B.........B.', '.B.BBB.BBB.B.', '.B.B.....B.B.', '...B.SSS.B...', 'BBBB.....BBBB',
    '...B.GGG.B...', '.B.B.....B.B.', '.B.BBB.BBB.B.', '.B.........B.', '.BBB.....BBB.', '.............'] },
  { name: 'Hồ Lớn', name_en: 'Great Lake', map: [
    '.............', '.WWW.....WWW.', '.W.........W.', '.W.BB.B.BB.W.', '...B.....B...', '.B...WWW...B.', '.B.B.W.W.B.B.',
    '.B...WWW...B.', '...B.....B...', 'SS.BB.B.BB.SS', '.............', '.GGG.....GGG.', '.............'] },
  { name: 'Bàn Cờ', name_en: 'Checkerboard', map: [
    '.............', '.B.S.B.B.S.B.', '..B.B.B.B.B..', '.S.B.B.B.B.S.', '..B.B.S.B.B..', '.B.B.B.B.B.B.', '..G.G.G.G.G..',
    '.B.B.B.B.B.B.', '..B.S.B.S.B..', '.B.B.....B.B.', '..B.......B..', '.............', '.............'] },
  { name: 'Thành Trì Cuối', name_en: 'Last Citadel', map: [
    '.............', '.SBBBS.SBBBS.', '.B...B.B...B.', '.B.G.B.B.G.B.', '.SBBBS.SBBBS.', '.............', 'WWW.SBBBS.WWW',
    '....B...B....', '.BB.B.G.B.BB.', '.B..SBBBS..B.', '.B.........B.', '.SS.......SS.', '.............'] }
];
const CODE = { '.': EMPTY, B: BRICK, S: STEEL, W: WATER, G: GRASS };
export const BASE_POS = { x: 12, y: 24 }; // ô con, chiếm 2×2
export const SPAWNS = [{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 24, y: 0 }];
export const P_SPAWN = [{ x: 8, y: 24 }, { x: 16, y: 24 }];
// vòng tường quanh căn cứ (ô con)
export const WALL = [];
for (let y = 23; y <= 25; y++) for (let x = 11; x <= 14; x++) if (!(x >= 12 && x <= 13 && y >= 24)) WALL.push({ x, y });

export function buildStage(i) {
  const s = STAGES[i % STAGES.length];
  const g = new Uint8Array(N * N);
  s.map.forEach((row, by) => [...row].forEach((ch, bx) => {
    const c = CODE[ch] || EMPTY;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) g[(by * 2 + dy) * N + bx * 2 + dx] = c;
  }));
  // dọn khu căn cứ, chỗ xuất phát, cửa ra quân địch
  const clear = (x, y, w, h) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g[yy * N + xx] = EMPTY; };
  clear(10, 22, 6, 4); for (const p of P_SPAWN) clear(p.x, p.y, 2, 2); for (const p of SPAWNS) clear(p.x, p.y, 2, 2);
  for (const w of WALL) g[w.y * N + w.x] = BRICK;
  // nắp thép chắn phía trên căn cứ: địch không thể bắn thẳng từ cửa giữa xuống
  g[19 * N + 12] = STEEL; g[19 * N + 13] = STEEL;
  for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) g[(BASE_POS.y + dy) * N + BASE_POS.x + dx] = BASE;
  return g;
}
export const at = (g, x, y) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : g[y * N + x]);
export const tankBlocks = (c) => c === BRICK || c === STEEL || c === WATER || c === BASE || c === -1;
export const bulletBlocks = (c) => c === BRICK || c === STEEL || c === BASE;

// hình chữ nhật (px trong sân) có đụng ô cản xe tăng?
export function rectHitsMap(g, x, y, w, h) {
  if (x < 0 || y < 0 || x + w > FIELD || y + h > FIELD) return true;
  for (let ty = Math.floor(y / T); ty <= Math.floor((y + h - 1) / T); ty++)
    for (let tx = Math.floor(x / T); tx <= Math.floor((x + w - 1) / T); tx++) if (tankBlocks(at(g, tx, ty))) return true;
  return false;
}
export const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// khi rẽ vuông góc, xe tăng được căn vào lưới 16px để lọt khe
export const snap = (v) => Math.round(v / T) * T;

// Đạn chạm bản đồ: trả về { hit, base } và phá gạch (thép nếu đạn mạnh).
export function bulletVsMap(g, b) {
  if (b.x < 0 || b.y < 0 || b.x + b.w > FIELD || b.y + b.h > FIELD) return { hit: true, edge: true };
  const cells = [];
  for (let ty = Math.floor(b.y / T); ty <= Math.floor((b.y + b.h - 1) / T); ty++)
    for (let tx = Math.floor(b.x / T); tx <= Math.floor((b.x + b.w - 1) / T); tx++) {
      const c = at(g, tx, ty); if (bulletBlocks(c)) cells.push({ tx, ty, c });
    }
  if (!cells.length) return { hit: false };
  if (cells.some((k) => k.c === BASE)) return { hit: true, base: true };
  // phá một dải rộng 2 ô con vuông góc với hướng bay
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, broke = [];
  const front = cells[0];
  const targets = b.dx ? [[front.tx, Math.floor((cy - T / 2) / T)], [front.tx, Math.floor((cy + T / 2 - 1) / T)]]
    : [[Math.floor((cx - T / 2) / T), front.ty], [Math.floor((cx + T / 2 - 1) / T), front.ty]];
  for (const [tx, ty] of targets.concat(cells.map((k) => [k.tx, k.ty]))) {
    const c = at(g, tx, ty);
    if (c === BRICK || (c === STEEL && b.power)) { g[ty * N + tx] = EMPTY; broke.push({ tx, ty, c }); }
  }
  return { hit: true, broke, steel: cells.some((k) => k.c === STEEL) && !b.power };
}

// Đội hình 20 xe địch của mỗi màn: 0 thường · 1 nhanh · 2 súng mạnh · 3 bọc thép
export const ENEMY = [
  { speed: 52, bullet: 240, hp: 1, score: 100, cd: [0.9, 2.2] },
  { speed: 104, bullet: 260, hp: 1, score: 200, cd: [0.9, 2.2] },
  { speed: 66, bullet: 380, hp: 1, score: 300, cd: [0.6, 1.5] },
  { speed: 56, bullet: 280, hp: 4, score: 400, cd: [0.8, 1.8] }
];
export function roster(stage) {
  const k = Math.min(stage, 20);
  const armor = Math.min(8, Math.floor(k / 2)), power = Math.min(6, 1 + Math.floor(k / 3)), fast = Math.min(6, 2 + Math.floor(k / 4));
  const basic = Math.max(0, 20 - armor - power - fast);
  const list = [];
  const pool = [[0, basic], [1, fast], [2, power], [3, armor]];
  // trộn đều: phát lần lượt theo tỉ lệ, xe bọc thép dồn về cuối
  for (let i = 0; i < 20; i++) {
    let best = 0, bv = -1;
    pool.forEach(([t, n], j) => { const left = n - list.filter((x) => x === t).length; const v = left / (n || 1) + (t === 3 ? -0.15 : 0); if (left > 0 && v > bv) { bv = v; best = j; } });
    list.push(pool[best][0]);
  }
  return list;
}
export const BONUS_AT = [3, 10, 17]; // xe thứ 4, 11, 18 nhấp nháy, bắn rơi vật phẩm
export const POWERS = ['star', 'grenade', 'helmet', 'shovel', 'clock', 'tank'];

// Ô lớn (13×13) có thể đi tới (coi gạch là đi được vì bắn vỡ được)
export function reachable(g, from, to) {
  const open = (bx, by) => { for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const c = at(g, bx * 2 + dx, by * 2 + dy); if (c === STEEL || c === WATER || c === -1) return false; } return true; };
  const seen = new Set([from.x + ',' + from.y]), q = [from];
  while (q.length) {
    const p = q.shift(); if (p.x === to.x && p.y === to.y) return true;
    for (const [dx, dy] of Object.values(DIRS)) { const n = { x: p.x + dx, y: p.y + dy }; const k = n.x + ',' + n.y; if (n.x < 0 || n.y < 0 || n.x > 12 || n.y > 12 || seen.has(k) || !open(n.x, n.y)) continue; seen.add(k); q.push(n); }
  }
  return false;
}
