// Nhảy Vượt Ải – dữ liệu màn và vật lý ô gạch.
// Ký hiệu: # đất · = gạch · - ván một chiều (nhảy xuyên từ dưới) · ^ gai · o xu · e quái đi bộ
// f quái bay · S lò xo · M ván di động · C cờ lưu · G đích · P chỗ xuất phát
export const TILE = 20, ROWS = 12;
const R = (rows) => rows; // tiện đọc
export const CHUNKS = {
  start: R(['..........', '..........', '..........', '..........', '..........', '..........', '..........', '..........', '..........', '.P........', '##########', '##########']),
  end: R(['............', '............', '............', '............', '............', '............', '............', '.....ooo....', '............', '.........G..', '############', '############']),
  flat: R(['..............', '..............', '..............', '..............', '..............', '..............', '.....ooo......', '..............', '..............', '.........e....', '##############', '##############']),
  gap: R(['..............', '..............', '..............', '..............', '..............', '..............', '......ooo.....', '..............', '..............', '..............', '#####...######', '#####...######']),
  steps: R(['..............', '..............', '..............', '..............', '..............', '.......oo.....', '......====....', '..............', '...===....===.', '..............', '##############', '##############']),
  spikes: R(['..............', '..............', '..............', '..............', '..............', '..............', '..............', '.....ooo......', '....=====.....', '..^^^^^^^^^^..', '##############', '##############']),
  spring: R(['..............', '..............', '......ooo.....', '.....=====....', '..............', '..............', '..............', '..............', '..............', '...S..........', '##############', '##############']),
  wall: R(['..............', '..............', '..............', '..............', '.........oo...', '..............', '........######', '.....==.######', '........######', '........######', '##############', '##############']),
  lift: R(['................', '................', '................', '................', '................', '................', '......ooo.......', '................', '....M...........', '................', '###..........###', '###..........###']),
  ledges: R(['..............', '..............', '..............', '..............', '..............', '...ooo...ooo..', '..-----.-----.', '..............', '..............', '....e.....e...', '##############', '##############']),
  flyer: R(['..............', '..............', '..............', '..............', '.....o..o.....', '..............', '.......f......', '..............', '..............', '..............', '#####....#####', '#####....#####']),
  stairs: R(['..............', '..............', '..............', '..............', '..............', '..........ooo.', '..........====', '.......===....', '....===.......', '..............', '##############', '##############']),
  tower: R(['..............', '..............', '......ooo.....', '.....-----....', '..............', '...-----......', '..............', '.....-----....', '..............', '..............', '##############', '##############']),
  spikewalk: R(['..............', '..............', '..............', '..............', '..............', '..............', '....o...o...o.', '..............', '..............', '...^...^^...^.', '##############', '##############']),
  hops: R(['..............', '..............', '..............', '..............', '..............', '..............', '...o...o...o..', '..............', '..==..==..==..', '..............', '#............#', '#............#']),
  check: R(['..........', '..........', '..........', '..........', '..........', '..........', '..........', '..........', '..........', '....C.....', '##########', '##########']),
  guards: R(['................', '................', '................', '................', '................', '......ooooo.....', '................', '................', '................', '...e....e....e..', '################', '################']),
  pitspring: R(['................', '................', '................', '.....ooo........', '................', '................', '................', '................', '................', '..S.............', '###......#######', '###......#######'])
};
export const LEVELS = [
  { name: 'Đồi Cỏ Non', name_en: 'Green Hills', sky: ['#cfe9ff', '#fdf3e7'], chunks: ['flat', 'gap', 'steps', 'check', 'flat', 'gap'] },
  { name: 'Suối Mây', name_en: 'Cloud Creek', sky: ['#d9d1ff', '#fdf3e7'], chunks: ['flat', 'spikes', 'gap', 'check', 'spring', 'steps'] },
  { name: 'Rừng Lá Phong', name_en: 'Maple Woods', sky: ['#ffe1c4', '#fff6e8'], chunks: ['ledges', 'gap', 'wall', 'check', 'hops', 'flat'] },
  { name: 'Thung Lũng Gió', name_en: 'Windy Valley', sky: ['#c4f0e4', '#f3fff9'], chunks: ['flyer', 'stairs', 'lift', 'check', 'spikewalk', 'gap'] },
  { name: 'Hang Pha Lê', name_en: 'Crystal Cave', sky: ['#3b3470', '#6c58bf'], dark: true, chunks: ['spikes', 'tower', 'gap', 'check', 'guards', 'hops', 'spring'] },
  { name: 'Đảo Kẹo', name_en: 'Candy Isle', sky: ['#ffd6e8', '#fff3f8'], chunks: ['hops', 'pitspring', 'ledges', 'check', 'lift', 'spikewalk', 'flyer'] },
  { name: 'Tháp Đồng Hồ', name_en: 'Clock Tower', sky: ['#f7e3a8', '#fffaf0'], chunks: ['tower', 'wall', 'spikes', 'check', 'stairs', 'guards', 'gap'] },
  { name: 'Biển Sao', name_en: 'Star Sea', sky: ['#1f1a40', '#3e3478'], dark: true, chunks: ['lift', 'flyer', 'hops', 'check', 'pitspring', 'spikes', 'tower'] },
  { name: 'Núi Lửa Ngủ', name_en: 'Sleepy Volcano', sky: ['#ffc9b0', '#ffe9df'], chunks: ['spikewalk', 'lift', 'wall', 'check', 'flyer', 'spikes', 'guards', 'hops'] },
  { name: 'Lâu Đài Trên Mây', name_en: 'Sky Castle', sky: ['#bcd8ff', '#f4ecff'], chunks: ['tower', 'pitspring', 'spikes', 'check', 'lift', 'flyer', 'check', 'wall', 'stairs', 'guards'] }
];
export function buildLevel(i) {
  const L = LEVELS[i];
  const parts = ['start', ...L.chunks, 'end'].map((k) => CHUNKS[k]);
  const rows = [];
  for (let r = 0; r < ROWS; r++) rows.push(parts.map((p) => p[r]).join(''));
  const w = rows[0].length;
  const ents = [];
  let start = null, goal = null;
  const grid = rows.map((row, r) => [...row].map((ch, c) => {
    if ('oefSMCGP'.includes(ch)) {
      if (ch === 'P') start = { x: c, y: r };
      else if (ch === 'G') goal = { x: c, y: r };
      ents.push({ t: ch, x: c, y: r });
      return '.';
    }
    return ch;
  }));
  return { w, h: ROWS, grid, ents, start, goal, name: L.name, name_en: L.name_en, sky: L.sky, dark: !!L.dark, coins: ents.filter((e) => e.t === 'o').length };
}
export const tileAt = (lv, tx, ty) => (tx < 0 || tx >= lv.w ? '#' : ty < 0 || ty >= lv.h ? '.' : lv.grid[ty][tx]);
export const solid = (ch) => ch === '#' || ch === '=';

// Di chuyển hộp b {x,y,w,h,vx,vy} trong lưới, tách theo trục. Trả về { ground, hitHead }.
export function move(lv, b, dt, plats = []) {
  const res = { ground: false, hitHead: false, plat: null };
  // trục X
  b.x += b.vx * dt;
  let t0 = Math.floor(b.y / TILE), t1 = Math.floor((b.y + b.h - 0.01) / TILE);
  if (b.vx > 0) { const tx = Math.floor((b.x + b.w) / TILE); for (let ty = t0; ty <= t1; ty++) if (solid(tileAt(lv, tx, ty))) { b.x = tx * TILE - b.w; b.vx = 0; break; } }
  else if (b.vx < 0) { const tx = Math.floor(b.x / TILE); for (let ty = t0; ty <= t1; ty++) if (solid(tileAt(lv, tx, ty))) { b.x = (tx + 1) * TILE; b.vx = 0; break; } }
  // trục Y
  const prevBottom = b.y + b.h;
  b.y += b.vy * dt;
  const l0 = Math.floor(b.x / TILE), l1 = Math.floor((b.x + b.w - 0.01) / TILE);
  if (b.vy > 0) {
    const ty = Math.floor((b.y + b.h) / TILE);
    for (let tx = l0; tx <= l1; tx++) {
      const ch = tileAt(lv, tx, ty);
      if (solid(ch) || (ch === '-' && prevBottom <= ty * TILE + 0.5)) { b.y = ty * TILE - b.h; b.vy = 0; res.ground = true; break; }
    }
    if (!res.ground) for (const p of plats) {
      if (b.x + b.w > p.x && b.x < p.x + p.w && prevBottom <= p.y + 0.5 && b.y + b.h >= p.y) { b.y = p.y - b.h; b.vy = 0; res.ground = true; res.plat = p; break; }
    }
  } else if (b.vy < 0) {
    const ty = Math.floor(b.y / TILE);
    for (let tx = l0; tx <= l1; tx++) if (solid(tileAt(lv, tx, ty))) { b.y = (ty + 1) * TILE; b.vy = 0; res.hitHead = true; break; }
  }
  return res;
}
// Có đứng trên mặt đất không (kiểm tra 1px dưới chân)
export function onGround(lv, b) {
  const ty = Math.floor((b.y + b.h + 1) / TILE);
  if ((b.y + b.h) % TILE > 0.5) return false;
  for (let tx = Math.floor(b.x / TILE); tx <= Math.floor((b.x + b.w - 0.01) / TILE); tx++) { const ch = tileAt(lv, tx, ty); if (solid(ch) || ch === '-') return true; }
  return false;
}
export const PHYS = { g: 1800, jump: 560, run: 150, accel: 1400, spring: 820, cut: 0.45, maxFall: 600 };
