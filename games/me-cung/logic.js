// Mê Cung Đậu Sao – logic thuần: mê cung, đường đi, trí khôn của mây giông.
// Mỗi mê cung viết nửa trái (10 cột, cột cuối là trục giữa) rồi lật đối xứng thành 19 cột.
const HALVES = [
  ['##########', '#........#', '#o##.###.#', '#.........', '#.##.#.###', '#....#...#', '####.###.#', '   #.#....', '####.#.##-', '    ...#GG',
    '####.#.###', '   #.#....', '####.#.###', '#........#', '#.##.###.#', '#o.#......', '##.#.#.###', '#....#...#', '#.######.#', '#.........', '##########'],
  ['##########', '#....#...#', '#o##.#.#.#', '#.#.......', '#.#.##.###', '#......#..', '###.##.#.#', '  #.#.....', '###.#..##-', '    ...#GG',
    '###.#.####', '  #.#.....', '###.#.####', '#........#', '#.#..###.#', '#o#.......', '#.#.##.#.#', '#....#...#', '#.##.#.###', '#.........', '##########'],
  ['##########', '#...#....#', '#o#.#.##.#', '#.........', '#.###.#.##', '#.....#...', '###.#.##.#', '  #.#.....', '###.#..##-', '    ...#GG',
    '###.#.####', '  #.#.....', '###.#.##.#', '#........#', '#.##.#.###', '#o.#.#....', '##.#.###.#', '#........#', '#.###.#.##', '#.........', '##########']
];
export const MAZES = HALVES.map((h) => h.map((row) => row + [...row.slice(0, 9)].reverse().join('')));
export const COLS = 19, ROWS = 21;
export const PSTART = { x: 9, y: 15 }, DOOR = { x: 9, y: 8 }, OUTSIDE = { x: 9, y: 7 }, HOUSE = [{ x: 9, y: 7 }, { x: 8, y: 9 }, { x: 9, y: 9 }, { x: 10, y: 9 }];
export const FRUIT = { x: 9, y: 11 };
export const CORNERS = [{ x: 18, y: -2 }, { x: 0, y: -2 }, { x: 18, y: 22 }, { x: 0, y: 22 }];
export const DIRS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
export const ORDER = ['up', 'left', 'down', 'right'];
export const REV = { up: 'down', down: 'up', left: 'right', right: 'left' };

export function mazeFor(level) { return MAZES[Math.floor(level / 2) % MAZES.length]; }
export function build(level) {
  const m = mazeFor(level), dots = new Set(), suns = new Set();
  m.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') dots.add(x + ',' + y); if (ch === 'o') suns.add(x + ',' + y); }));
  dots.delete(PSTART.x + ',' + PSTART.y);
  return { m, dots, suns };
}
export const wrapX = (x) => (x + COLS) % COLS;
export function cell(m, x, y) { if (y < 0 || y >= ROWS) return '#'; return m[y][wrapX(x)]; }
export function open(m, x, y, ghostDoor) { const c = cell(m, x, y); return c !== '#' && (c !== '-' || ghostDoor) && (c !== 'G' || ghostDoor); }
export function canGo(m, x, y, dir, ghostDoor) { const [dx, dy] = DIRS[dir]; return open(m, x + dx, y + dy, ghostDoor); }
// Chọn hướng ở ngã rẽ: không quay đầu (trừ ngõ cụt), gần mục tiêu nhất; thứ tự ưu tiên lên, trái, xuống, phải
export function chooseDir(m, g, target, rnd) {
  const opts = ORDER.filter((d) => d !== REV[g.dir] && canGo(m, g.x, g.y, d, false));
  if (!opts.length) return REV[g.dir];
  if (rnd) return opts[Math.floor(rnd() * opts.length)];
  let best = opts[0], bd = Infinity;
  for (const d of opts) { const [dx, dy] = DIRS[d]; const nx = g.x + dx, ny = g.y + dy; const dd = (nx - target.x) ** 2 + (ny - target.y) ** 2; if (dd < bd) { bd = dd; best = d; } }
  return best;
}
// Mục tiêu đuổi của 4 đám mây: Sấm (đuổi thẳng) · Chớp (đón đầu 4 ô) · Gió (gọng kìm với Sấm) · Mưa (lại gần thì lảng ra góc)
export function chaseTarget(i, pac, pdir, red, me) {
  const [dx, dy] = DIRS[pdir || 'left'];
  if (i === 0) return { x: pac.x, y: pac.y };
  if (i === 1) return { x: pac.x + dx * 4, y: pac.y + dy * 4 };
  if (i === 2) { const ax = pac.x + dx * 2, ay = pac.y + dy * 2; return { x: ax * 2 - red.x, y: ay * 2 - red.y }; }
  return (me.x - pac.x) ** 2 + (me.y - pac.y) ** 2 > 64 ? { x: pac.x, y: pac.y } : CORNERS[3];
}
export function params(level) {
  const k = Math.min(level, 10);
  return { pac: 7.2 + k * 0.18, ghost: 6.6 + k * 0.22, fright: Math.max(1.5, 6.5 - k * 0.5), frightSpd: 4.2, tunnel: 3.8, release: [0, 2.5, 6, 10].map((t) => t * Math.max(0.4, 1 - k * 0.08)) };
}
// Lịch tán ra / đuổi theo (giây)
export function phaseAt(t, level) { const s = level < 3 ? [7, 20, 7, 20, 5, 20, 5] : [5, 22, 5, 22, 4, 30, 3]; let acc = 0; for (let i = 0; i < s.length; i++) { acc += s[i]; if (t < acc) return i % 2 === 0 ? 'scatter' : 'chase'; } return 'chase'; }
export function reachableAll(m) {
  const seen = new Set([PSTART.x + ',' + PSTART.y]), q = [PSTART];
  while (q.length) { const p = q.shift(); for (const d of ORDER) { const [dx, dy] = DIRS[d]; const n = { x: wrapX(p.x + dx), y: p.y + dy }; const k = n.x + ',' + n.y; if (!seen.has(k) && open(m, n.x, n.y, false)) { seen.add(k); q.push(n); } } }
  return seen;
}
