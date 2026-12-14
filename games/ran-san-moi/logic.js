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
