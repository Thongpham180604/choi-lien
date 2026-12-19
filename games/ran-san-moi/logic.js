// Rắn Săn Mồi – logic thuần để kiểm thử tự động.
export const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const key = (x, y) => x + ',' + y;

export function create({ w = 20, h = 20, mode = 'walls', rand = Math.random } = {}) {
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
  const s = {
    w, h, mode, dir: 'right', queue: [], alive: true, grow: 0, eaten: 0, bonusEaten: 0,
    snake: [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }],
    obstacles: new Set(), food: null, bonus: null
  };
  if (mode === 'obstacles') makeObstacles(s, rand);
  s.food = freeCell(s, rand);
  return s;
}

function makeObstacles(s, rand) {
  const { w, h } = s;
  const cy = Math.floor(h / 2);
  const count = Math.round((w * h) / 70);
  let guard = 0;
  while (s.obstacles.size < count * 3 && guard++ < 500) {
    const horizontal = rand() < 0.5;
    const len = 2 + Math.floor(rand() * 3);
    const x0 = 1 + Math.floor(rand() * (w - 2)), y0 = 1 + Math.floor(rand() * (h - 2));
    const cells = [];
    for (let i = 0; i < len; i++) cells.push({ x: horizontal ? x0 + i : x0, y: horizontal ? y0 : y0 + i });
    // giữ hàng xuất phát của rắn và vùng quanh nó trống
    if (cells.some((c) => c.x >= w - 1 || c.y >= h - 1 || Math.abs(c.y - cy) <= 1)) continue;
    cells.forEach((c) => s.obstacles.add(key(c.x, c.y)));
  }
}

export function occupied(s, x, y) {
  return s.obstacles.has(key(x, y)) || s.snake.some((p) => p.x === x && p.y === y);
}

export function freeCell(s, rand = Math.random) {
  const free = [];
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (!occupied(s, x, y) && !(s.food && s.food.x === x && s.food.y === y) && !(s.bonus && s.bonus.x === x && s.bonus.y === y)) free.push({ x, y });
  }
  return free.length ? free[Math.floor(rand() * free.length)] : null;
}

// Đổi hướng: xếp hàng tối đa 2 lệnh, bỏ lệnh quay ngược đầu.
export function turn(s, d) {
  const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
  if (d === last || d === OPP[last] || s.queue.length >= 2) return false;
  s.queue.push(d);
  return true;
}

// Một bước di chuyển. Trả về sự kiện: { ate, bonus, died, reason }
export function step(s, rand = Math.random) {
  const ev = { ate: false, bonus: false, died: false };
  if (!s.alive) return ev;
  if (s.queue.length) s.dir = s.queue.shift();
  const d = DIRS[s.dir];
  let nx = s.snake[0].x + d.x, ny = s.snake[0].y + d.y;
  if (s.mode === 'wrap') { nx = (nx + s.w) % s.w; ny = (ny + s.h) % s.h; }
  else if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) { s.alive = false; ev.died = true; ev.reason = 'wall'; return ev; }
  if (s.obstacles.has(key(nx, ny))) { s.alive = false; ev.died = true; ev.reason = 'rock'; return ev; }
  // đuôi sẽ rời đi trong bước này (trừ khi đang dài ra) nên được phép đi vào ô đuôi
  const tailFree = s.grow === 0;
  const body = tailFree ? s.snake.slice(0, -1) : s.snake;
  if (body.some((p) => p.x === nx && p.y === ny)) { s.alive = false; ev.died = true; ev.reason = 'self'; return ev; }
  s.snake.unshift({ x: nx, y: ny });
  if (s.grow > 0) s.grow--; else s.snake.pop();
  if (s.food && nx === s.food.x && ny === s.food.y) {
    ev.ate = true; s.eaten++; s.grow += 1;
    s.food = freeCell(s, rand);
  }
  if (s.bonus && nx === s.bonus.x && ny === s.bonus.y) {
    ev.bonus = true; s.bonusEaten++; s.grow += 2; s.bonus = null;
  }
  return ev;
}

// ---------- Chiến dịch: 30 màn bản đồ cố định, ăn đủ mồi để qua ----------
export const CAMP_LEN = 30;
const PATTERNS = [
  ['Đồng cỏ', 'Meadow', () => []],
  ['Bốn cột đá', 'Four pillars', () => [[4, 4], [5, 4], [4, 5], [5, 5], [14, 4], [15, 4], [14, 5], [15, 5], [4, 14], [5, 14], [4, 15], [5, 15], [14, 14], [15, 14], [14, 15], [15, 15]]],
  ['Hai thanh chắn', 'Two bars', () => { const o = []; for (let x = 4; x < 16; x++) o.push([x, 5], [x, 14]); return o; }],
  ['Hành lang', 'Corridor', () => { const o = []; for (let y = 2; y < 18; y++) if (y < 8 || y > 12) o.push([6, y], [13, y]); return o; }],
  ['Hộp giữa', 'Centre box', () => { const o = []; for (let k = 6; k < 14; k++) { if (k < 9 || k > 11) o.push([k, 6], [k, 13]); o.push([6, k]); if (k !== 10) o.push([13, k]); } return o.filter(([x, y]) => !(y === 10)); }],
  ['Bốn phòng', 'Four rooms', () => { const o = []; for (let k = 0; k < 20; k++) { if (k % 10 < 3 || k % 10 > 6) { o.push([k, 9]); } if (k % 10 < 3 || k % 10 > 6) o.push([9, k]); } return o; }],
  ['Rừng cột', 'Pillar forest', () => { const o = []; for (let y = 3; y < 18; y += 4) for (let x = 3 + (y % 8 === 3 ? 2 : 0); x < 18; x += 4) o.push([x, y]); return o; }],
  ['Bậc thang', 'Stairs', () => { const o = []; for (let k = 0; k < 6; k++) o.push([3 + k * 2, 3 + k], [4 + k * 2, 3 + k], [16 - k * 2, 16 - k], [15 - k * 2, 16 - k]); return o; }],
  ['Răng lược', 'Comb', () => { const o = []; for (let x = 2; x < 18; x += 3) for (let y = 1; y < 7; y++) o.push([x, y], [x + 1 > 18 ? x : x + 1, 19 - y]); return o; }],
  ['Xoắn ốc', 'Spiral', () => { const o = []; for (let x = 3; x < 17; x++) o.push([x, 3]); for (let y = 3; y < 17; y++) o.push([16, y]); for (let x = 5; x < 17; x++) o.push([x, 16]); for (let y = 6; y < 16; y++) if (y < 9 || y > 11) o.push([5, y]); for (let x = 5; x < 13; x++) o.push([x, 6]); return o; }]
];
export function campaign(n) {
  const p = PATTERNS[n % PATTERNS.length], round = Math.floor(n / PATTERNS.length);
  const w = 20, h = 20, cx = 10, cy = 10;
  // giữ trống hàng xuất phát quanh đầu rắn
  const cells = p[2]().filter(([x, y]) => x >= 0 && y >= 0 && x < w && y < h && !(y === cy && x >= cx - 3 && x <= cx + 5));
  return { n, name: [p[0], p[1]], wrap: round === 1, cells, target: 8 + n, tps: 7 + round * 1.5 + (n % PATTERNS.length) * 0.15, par: (8 + n) * 3.2 };
}
export function createCampaign(n, rand = Math.random) {
  const c = campaign(n);
  const s = create({ w: 20, h: 20, mode: c.wrap ? 'wrap' : 'walls', rand });
  c.cells.forEach(([x, y]) => s.obstacles.add(key(x, y)));
  s.food = freeCell(s, rand);
  return s;
}
// Ô nào đi tới được từ đầu rắn (kiểm tra bản đồ không có vùng kín)
export function reachable(s) {
  const seen = new Set([key(s.snake[0].x, s.snake[0].y)]), q = [s.snake[0]];
  while (q.length) {
    const p = q.pop();
    for (const d of Object.values(DIRS)) {
      let x = p.x + d.x, y = p.y + d.y;
      if (s.mode === 'wrap') { x = (x + s.w) % s.w; y = (y + s.h) % s.h; } else if (x < 0 || y < 0 || x >= s.w || y >= s.h) continue;
      const k = key(x, y); if (seen.has(k) || s.obstacles.has(k)) continue; seen.add(k); q.push({ x, y });
    }
  }
  return seen.size;
}
