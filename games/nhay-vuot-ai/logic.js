// Nhảy Vượt Ải – dữ liệu màn và vật lý ô gạch.
// Ký hiệu: # đất · = gạch · - ván một chiều (nhảy xuyên từ dưới) · ^ gai · o xu · e quái đi bộ
// f quái bay · S lò xo · M ván di động · C cờ lưu · G đích · P chỗ xuất phát
// Mở rộng: ? hộp quà (xu) · ! hộp phép (lá/hạt gió) · R hộp sao cầu vồng · b gạch vỡ · U hộp đã mở · B pháo hạt dẻ
// ~ dung nham · k ốc sên · h nhím gai · F ván rơi · r thanh lửa xoay · K trùm Vua Bão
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
  pitspring: R(['................', '................', '................', '.....ooo........', '................', '................', '................', '................', '................', '..S.............', '###......#######', '###......#######']),
  boxes: R(['..............', '..............', '..............', '..............', '..............', '......ooo.....', '...?=!=?......', '..............', '..............', '..........e...', '##############', '##############']),
  bricks: R(['..............', '..............', '..............', '..............', '.....ooooo....', '..............', '....bbbbbbb...', '..............', '..............', '.k............', '##############', '##############']),
  snails: R(['..............', '..............', '..............', '..............', '..............', '..............', '.....ooo......', '..............', '..............', '...k......k...', '##############', '##############']),
  hedge: R(['..............', '..............', '..............', '..............', '..............', '.....oooo.....', '....=?==......', '..............', '..............', '.........h....', '##############', '##############']),
  cannon: R(['..............', '..............', '..............', '..............', '..............', '.........ooo..', '..............', '..............', '.......B......', '.......#......', '##############', '##############']),
  cannon2: R(['................', '................', '................', '................', '......ooo.......', '................', '................', '..B.....=?=.....', '..#.............', '..#.........B...', '################', '################']),
  lava: R(['..............', '..............', '..............', '..............', '..............', '....o...o.....', '..............', '..............', '..............', '..............', '###~~~#~~~####', '##############']),
  lavaboxes: R(['................', '................', '................', '......ooo.......', '................', '...?....b....?..', '................', '................', '..==...==...==..', '................', '##~~~~~~~~~~~~##', '################']),
  firebar: R(['..............', '..............', '..............', '..............', '..............', '.....o.o......', '..............', '......r.......', '..............', '..............', '##############', '##############']),
  firebar2: R(['................', '................', '................', '................', '.....o....o.....', '................', '....r.....r.....', '................', '................', '................', '################', '################']),
  falls: R(['..............', '..............', '..............', '..............', '..............', '....o....o....', '..............', '...F....F.....', '..............', '..............', '##..........##', '##..........##']),
  pillars: R(['................', '................', '................', '..........ooo...', '................', '.........###....', '....##...###....', '....##...###....', '.##.##...###....', '.##.##...###..e.', '################', '################']),
  bigpit: R(['................', '................', '.......ooo......', '................', '................', '................', '.....o.....o....', '................', '................', '.S..............', '###...###...####', '###...###...####']),
  starbox: R(['............', '............', '............', '............', '............', '.....R......', '............', '............', '............', '............', '############', '############']),
  hedgeboxes: R(['................', '................', '................', '................', '..ooo.....ooo...', '................', '..?b?.....b?b...', '................', '................', '......h.....h...', '################', '################']),
  snailstairs: R(['................', '................', '................', '................', '................', '............ooo.', '...........====.', '........===.....', '.....===........', '..k.............', '################', '################']),
  boss: R(['..............................', '..............................', '..............................', '..............................', '..............................', '..............................', '...----..............----.....', '..............................', '..............................', '..............K..........G....', '##############################', '##############################'])
};
export const WORLDS = [
  { name: 'Đồi Cỏ Non', name_en: 'Green Hills', sky: ['#cfe9ff', '#fdf3e7'] },
  { name: 'Suối Mây', name_en: 'Cloud Creek', sky: ['#d9d1ff', '#fdf3e7'] },
  { name: 'Rừng Lá Phong', name_en: 'Maple Woods', sky: ['#ffe1c4', '#fff6e8'] },
  { name: 'Hang Pha Lê', name_en: 'Crystal Cave', sky: ['#3b3470', '#6c58bf'], dark: true },
  { name: 'Đảo Kẹo', name_en: 'Candy Isle', sky: ['#ffd6e8', '#fff3f8'] },
  { name: 'Thung Lũng Gió', name_en: 'Windy Valley', sky: ['#c4f0e4', '#f3fff9'] },
  { name: 'Biển Sao', name_en: 'Star Sea', sky: ['#1f1a40', '#3e3478'], dark: true },
  { name: 'Vương Quốc Bão', name_en: 'Storm Kingdom', sky: ['#9a93b5', '#d9d3ea'] }
];
const CASTLE_SKY = ['#2b2340', '#4a3a5e'];
const PLAN = [
  [['flat', 'boxes', 'gap', 'steps', 'check', 'snails', 'flat'], ['bricks', 'gap', 'spring', 'check', 'hops', 'boxes'], ['ledges', 'falls', 'stairs', 'check', 'snails', 'gap', 'starbox'], ['lava', 'firebar', 'check', 'cannon', 'boss']],
  [['spikes', 'boxes', 'hedge', 'check', 'gap', 'spring'], ['lift', 'bricks', 'flyer', 'check', 'snailstairs', 'hops'], ['pillars', 'falls', 'cannon', 'check', 'spikewalk', 'boxes'], ['firebar', 'lava', 'check', 'lavaboxes', 'firebar2', 'boss']],
  [['ledges', 'hedge', 'wall', 'check', 'bricks', 'gap', 'flyer'], ['tower', 'cannon2', 'hops', 'check', 'falls', 'snails'], ['bigpit', 'stairs', 'hedgeboxes', 'check', 'lift', 'spikes', 'starbox'], ['lava', 'cannon', 'firebar', 'check', 'lavaboxes', 'firebar2', 'boss']],
  [['spikes', 'tower', 'gap', 'check', 'guards', 'hops', 'spring'], ['falls', 'flyer', 'bricks', 'check', 'pillars', 'hedge', 'cannon'], ['lift', 'spikewalk', 'snailstairs', 'check', 'bigpit', 'boxes', 'firebar'], ['firebar2', 'lava', 'cannon2', 'check', 'lavaboxes', 'firebar', 'falls', 'boss']],
  [['hops', 'pitspring', 'ledges', 'check', 'lift', 'spikewalk', 'flyer'], ['hedgeboxes', 'falls', 'cannon', 'check', 'bricks', 'snails', 'gap'], ['pillars', 'bigpit', 'tower', 'check', 'cannon2', 'hedge', 'starbox', 'stairs'], ['lava', 'firebar', 'cannon', 'check', 'lavaboxes', 'firebar2', 'falls', 'boss']],
  [['flyer', 'stairs', 'lift', 'check', 'spikewalk', 'gap', 'hedge'], ['falls', 'falls', 'cannon2', 'check', 'snailstairs', 'bigpit', 'boxes'], ['tower', 'hedgeboxes', 'pitspring', 'check', 'pillars', 'flyer', 'spikes', 'starbox'], ['firebar2', 'lavaboxes', 'cannon', 'check', 'lava', 'firebar', 'cannon2', 'boss']],
  [['lift', 'flyer', 'hops', 'check', 'pitspring', 'spikes', 'tower'], ['cannon2', 'falls', 'hedge', 'check', 'bricks', 'bigpit', 'flyer'], ['snailstairs', 'pillars', 'falls', 'check', 'spikewalk', 'cannon', 'hedgeboxes', 'starbox'], ['lava', 'firebar', 'firebar2', 'check', 'lavaboxes', 'cannon2', 'falls', 'lava', 'boss']],
  [['spikewalk', 'lift', 'wall', 'check', 'flyer', 'spikes', 'guards', 'hops'], ['falls', 'cannon2', 'bigpit', 'check', 'hedge', 'firebar', 'pillars', 'flyer'], ['tower', 'pitspring', 'falls', 'check', 'cannon', 'snailstairs', 'bigpit', 'spikes', 'starbox'], ['firebar2', 'lava', 'cannon2', 'check', 'lavaboxes', 'firebar', 'falls', 'check', 'lava', 'firebar2', 'boss']]
];
const STAGE_NAMES = [
  [['Bãi Cỏ Xanh', 'Meadow'], ['Gò Hoa Dại', 'Wildflower Knoll'], ['Cối Xay Gió', 'Windmill Lane'], ['Pháo Đài Đá Rêu', 'Mossy Fort']],
  [['Bờ Suối', 'Creek Bank'], ['Cầu Mây', 'Cloud Bridge'], ['Thác Bọt', 'Foam Falls'], ['Thành Sương Mù', 'Mist Keep']],
  [['Lối Lá Rơi', 'Leaf Path'], ['Tán Cây Cao', 'High Canopy'], ['Gốc Sồi Già', 'Old Oak'], ['Pháo Đài Hạt Dẻ', 'Chestnut Fort']],
  [['Cửa Hang', 'Cave Mouth'], ['Mạch Thạch Anh', 'Quartz Vein'], ['Hồ Ngầm', 'Underground Lake'], ['Thành Pha Lê', 'Crystal Keep']],
  [['Bờ Kẹo Dẻo', 'Gummy Shore'], ['Đồi Bánh Quy', 'Cookie Hills'], ['Sông Sô-cô-la', 'Cocoa River'], ['Lâu Đài Kẹo Bông', 'Candyfloss Castle']],
  [['Đồng Cỏ Gió', 'Breezy Field'], ['Vách Đá Hát', 'Singing Cliffs'], ['Đỉnh Diều', 'Kite Peak'], ['Tháp Lốc Xoáy', 'Twister Tower']],
  [['Bến Sao Băng', 'Meteor Pier'], ['Rạn San Hô Sáng', 'Glow Reef'], ['Vực Thiên Hà', 'Galaxy Rift'], ['Thành Bóng Đêm', 'Night Keep']],
  [['Cổng Bão', 'Storm Gate'], ['Cầu Sấm', 'Thunder Bridge'], ['Đỉnh Chớp', 'Lightning Spire'], ['Ngai Vua Bão', 'Storm King\'s Throne']]
];
export const LEVELS = [];
PLAN.forEach((stages, w) => stages.forEach((chunks, s) => {
  const W = WORLDS[w], castle = s === 3;
  LEVELS.push({ world: w, stage: s, code: (w + 1) + '-' + (s + 1), name: STAGE_NAMES[w][s][0], name_en: STAGE_NAMES[w][s][1], sky: castle ? CASTLE_SKY : W.sky, dark: castle || !!W.dark, castle, boss: castle ? { hp: 3 + w, final: w === PLAN.length - 1 } : null, chunks });
}));
export function buildLevel(i) {
  const L = LEVELS[i];
  const parts = ['start', ...L.chunks, ...(L.boss ? [] : ['end'])].map((k) => CHUNKS[k]);
  const rows = [];
  for (let r = 0; r < ROWS; r++) rows.push(parts.map((p) => p[r]).join(''));
  const w = rows[0].length;
  const ents = [];
  let start = null, goal = null;
  const grid = rows.map((row, r) => [...row].map((ch, c) => {
    if ('oefSMCGPkhFrKB'.includes(ch)) {
      if (ch === 'P') start = { x: c, y: r };
      else if (ch === 'G') goal = { x: c, y: r };
      ents.push({ t: ch, x: c, y: r });
      return ch === 'B' ? 'B' : ch === 'r' ? '=' : '.';
    }
    return ch;
  }));
  const boxCoins = grid.flat().filter((ch) => ch === '?').length;
  return { w, h: ROWS, grid, ents, start, goal, name: L.name, name_en: L.name_en, code: L.code, sky: L.sky, dark: !!L.dark, castle: L.castle, boss: L.boss, world: L.world, coins: ents.filter((e) => e.t === 'o').length + boxCoins };
}
export const tileAt = (lv, tx, ty) => (tx < 0 || tx >= lv.w ? '#' : ty < 0 || ty >= lv.h ? '.' : lv.grid[ty][tx]);
export const solid = (ch) => ch === '#' || ch === '=' || ch === '?' || ch === '!' || ch === 'R' || ch === 'b' || ch === 'U' || ch === 'B';
export const deadly = (ch) => ch === '^' || ch === '~';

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
    let best = null;
    for (let tx = l0; tx <= l1; tx++) if (solid(tileAt(lv, tx, ty))) {
      // ô bị cụng đầu: chọn ô gần giữa người nhất
      const d = Math.abs((tx + 0.5) * TILE - (b.x + b.w / 2));
      if (!best || d < best.d) best = { tx, ty, d };
    }
    if (best) { b.y = (ty + 1) * TILE; b.vy = 0; res.hitHead = true; res.head = { tx: best.tx, ty: best.ty }; }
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
