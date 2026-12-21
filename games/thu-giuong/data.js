// Thủ Giường – dữ liệu: khối, vật phẩm, cửa hàng, nâng cấp, đội, bản đồ
export const TEAMS = [
  { id: 0, vi: 'Đỏ', en: 'Red', col: '#e5484d', rgb: [0.9, 0.28, 0.3], wool: 13 },
  { id: 1, vi: 'Lam', en: 'Blue', col: '#3d8bff', rgb: [0.24, 0.55, 1], wool: 14 },
  { id: 2, vi: 'Lục', en: 'Green', col: '#3fcf6e', rgb: [0.25, 0.81, 0.43], wool: 15 },
  { id: 3, vi: 'Vàng', en: 'Gold', col: '#f5c02e', rgb: [0.96, 0.75, 0.18], wool: 16 },
  // [world] đội 5–8 cho chế độ 8 đội (đơn/đôi)
  { id: 4, vi: 'Ngọc', en: 'Aqua', col: '#1fd1c4', rgb: [0.12, 0.82, 0.77], wool: 40, sheet: 60 },
  { id: 5, vi: 'Hồng', en: 'Pink', col: '#f064c2', rgb: [0.94, 0.39, 0.76], wool: 41, sheet: 61 },
  { id: 6, vi: 'Cam', en: 'Orange', col: '#ff8c2e', rgb: [1, 0.55, 0.18], wool: 42, sheet: 62 },
  { id: 7, vi: 'Tím', en: 'Violet', col: '#9a6bff', rgb: [0.6, 0.42, 1], wool: 43, sheet: 63 },
];
for (let i = 0; i < 4; i++) TEAMS[i].sheet = 50 + i;
// ---- khối ----  t: [trên, cạnh, dưới] ô trong atlas; h: độ cứng (giây với tay không); tool: dụng cụ hợp; br: kháng nổ (0 = nổ phá được)
export const B = { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, ROCK: 4, PLANK: 5, LOG: 6, LEAF: 7, SAND: 8, SANDSTONE: 9, OBS: 10, GLASS: 11, CORE: 12,
  WOOL0: 13, WOOL1: 14, WOOL2: 15, WOOL3: 16, SNOW: 17, ICE: 18, BASALT: 19, MAGMA: 20, PAD: 21, BRICK: 22, CRYS: 23, WOOLW: 24, TRAP: 25, MOSS: 26, LAMP: 27, BED: 28, EMER: 29, IRONB: 30, GOLDB: 31, CLOUD: 32 };
const blk = (vi, en, t, h, tool, br, o = {}) => ({ vi, en, t, h, tool, br, ...o });
export const BLOCKS = [];
BLOCKS[B.AIR] = blk('Không khí', 'Air', [0, 0, 0], 0, null, 0, { solid: false, air: true });
BLOCKS[B.GRASS] = blk('Cỏ', 'Grass', [0, 1, 2], 1.2, 'axe', 0, { map: true });
BLOCKS[B.DIRT] = blk('Đất', 'Dirt', [2, 2, 2], 1.0, 'axe', 0, { map: true });
BLOCKS[B.STONE] = blk('Đá tảng', 'Rock', [3, 3, 3], 6, 'pick', 2, { map: true });
BLOCKS[B.ROCK] = blk('Đá khối', 'Stone block', [4, 4, 4], 3.2, 'pick', 1);
BLOCKS[B.PLANK] = blk('Ván gỗ', 'Planks', [5, 5, 5], 2.4, 'axe', 0);
BLOCKS[B.LOG] = blk('Thân cây', 'Log', [7, 6, 7], 2.6, 'axe', 0, { map: true });
BLOCKS[B.LEAF] = blk('Lá', 'Leaves', [8, 8, 8], 0.4, 'shears', 0, { cut: true, map: true });
BLOCKS[B.SAND] = blk('Cát', 'Sand', [9, 9, 9], 0.9, 'axe', 0, { map: true });
BLOCKS[B.SANDSTONE] = blk('Sa thạch', 'Sandstone', [10, 11, 10], 3.6, 'pick', 1);
BLOCKS[B.OBS] = blk('Hắc ngọc', 'Darkstone', [12, 12, 12], 14, 'pick', 9);
BLOCKS[B.GLASS] = blk('Kính chống nổ', 'Blast glass', [13, 13, 13], 0.7, null, 9, { glass: true });
BLOCKS[B.CORE] = blk('Lõi đảo', 'Island core', [14, 14, 14], -1, null, 9, { map: true });
BLOCKS[B.WOOL0] = blk('Len đỏ', 'Red wool', [16, 16, 16], 1.0, 'shears', 0, { wool: 0 });
BLOCKS[B.WOOL1] = blk('Len lam', 'Blue wool', [17, 17, 17], 1.0, 'shears', 0, { wool: 1 });
BLOCKS[B.WOOL2] = blk('Len lục', 'Green wool', [18, 18, 18], 1.0, 'shears', 0, { wool: 2 });
BLOCKS[B.WOOL3] = blk('Len vàng', 'Gold wool', [19, 19, 19], 1.0, 'shears', 0, { wool: 3 });
BLOCKS[B.SNOW] = blk('Tuyết', 'Snow', [20, 21, 2], 1.1, 'axe', 0, { map: true });
BLOCKS[B.ICE] = blk('Băng', 'Ice', [22, 22, 22], 0.8, 'pick', 0, { map: true, slip: true });
BLOCKS[B.BASALT] = blk('Đá bazan', 'Basalt', [23, 24, 23], 5, 'pick', 2, { map: true });
BLOCKS[B.MAGMA] = blk('Đá nham', 'Magma rock', [25, 25, 25], 5, 'pick', 2, { map: true, glow: 1 });
BLOCKS[B.PAD] = blk('Bệ máy', 'Generator pad', [26, 27, 26], -1, null, 9, { map: true });
BLOCKS[B.BRICK] = blk('Gạch đá', 'Stone bricks', [28, 28, 28], 6, 'pick', 2, { map: true });
BLOCKS[B.CRYS] = blk('Mỏ pha lê', 'Crystal ore', [29, 29, 29], -1, null, 9, { map: true, glow: 1 });
BLOCKS[B.WOOLW] = blk('Len trắng', 'White wool', [30, 30, 30], 1.0, 'shears', 0);
BLOCKS[B.TRAP] = blk('Bẫy gai', 'Spike trap', [31, 4, 4], 1.5, 'pick', 0, { trap: true, low: 0.25 });
BLOCKS[B.MOSS] = blk('Đá rêu', 'Mossy rock', [32, 33, 3], 6, 'pick', 2, { map: true });
BLOCKS[B.LAMP] = blk('Đèn đá', 'Glowstone lamp', [34, 34, 34], -1, null, 9, { map: true, glow: 1 });
BLOCKS[B.BED] = blk('Giường', 'Bed', [5, 5, 5], 1.6, null, 0, { bed: true, low: 0.56, nomesh: true });
BLOCKS[B.EMER] = blk('Mỏ ngọc', 'Gem ore', [35, 35, 35], -1, null, 9, { map: true, glow: 1 });
BLOCKS[B.IRONB] = blk('Khối sắt', 'Iron block', [36, 36, 36], -1, null, 9, { map: true });
BLOCKS[B.GOLDB] = blk('Khối vàng', 'Gold block', [37, 37, 37], -1, null, 9, { map: true });
BLOCKS[B.CLOUD] = blk('Mây đặc', 'Cloud block', [38, 38, 38], 0.5, null, 0, { map: true });
// [world] khối bản đồ mới (id 40..79): len đội 5–8, nước/dung nham chảy, cây cỏ trang trí (hình chữ thập), vật liệu chủ đề
// shape: 'cross' = hai mặt chéo (hoa, cỏ), 'post' = cột mảnh (rào, ống), 'lantern' = đèn lồng nhỏ; thru = tia nhắm/tầm nhìn xuyên qua
Object.assign(B, { WOOL4: 40, WOOL5: 41, WOOL6: 42, WOOL7: 43, WATER: 44, LAVA: 45, FLOWER_R: 46, FLOWER_Y: 47, FLOWER_B: 48, TGRASS: 49, SHROOM: 50, CRYST: 51, DBUSH: 52, LOLLI: 53,
  PATH: 54, MARBLE: 55, PILLAR: 56, ROOF: 57, CLAY_R: 58, CLAY_O: 59, MYCEL: 60, CAP_R: 61, STEM: 62, CAP_B: 63, BRASS: 64, COPPER: 65, GEAR: 66, RBRICK: 67, PIPE: 68,
  FROST: 69, CHOCO: 70, CANDY: 71, NEON_C: 72, NEON_M: 73, LANTERN: 74, FENCE: 75, LEAF_P: 76, LEAF_D: 77, LEAF_A: 78, CAKE: 79 });
const MAPB = (vi, en, t, o = {}) => blk(vi, en, t, -1, null, 9, { map: true, ...o });
const PLANT = (vi, en, t, o = {}) => MAPB(vi, en, [t, t, t], { solid: false, shape: 'cross', thru: true, ...o });
[['Len ngọc', 'Aqua wool', 56], ['Len hồng', 'Pink wool', 57], ['Len cam', 'Orange wool', 58], ['Len tím', 'Violet wool', 59]].forEach(([vi, en, t], i) => { BLOCKS[40 + i] = blk(vi, en, [t, t, t], 1.0, 'shears', 0, { wool: 4 + i }); });
BLOCKS[B.WATER] = MAPB('Thác nước', 'Waterfall', [64, 64, 64], { solid: false, thru: true, anim: 1 });
BLOCKS[B.LAVA] = MAPB('Thác dung nham', 'Lavafall', [65, 65, 65], { solid: false, thru: true, anim: 2, glow: 1 });
BLOCKS[B.FLOWER_R] = PLANT('Hoa đỏ', 'Red flower', 66);
BLOCKS[B.FLOWER_Y] = PLANT('Hoa vàng', 'Yellow flower', 67);
BLOCKS[B.FLOWER_B] = PLANT('Hoa lam', 'Blue flower', 68);
BLOCKS[B.TGRASS] = PLANT('Cỏ cao', 'Tall grass', 69);
BLOCKS[B.SHROOM] = PLANT('Nấm phát sáng', 'Glow cap', 70, { glow: 1 });
BLOCKS[B.CRYST] = PLANT('Cụm pha lê', 'Crystal cluster', 71, { glow: 1 });
BLOCKS[B.DBUSH] = PLANT('Bụi khô', 'Dry bush', 72);
BLOCKS[B.LOLLI] = PLANT('Kẹo mút', 'Lollipop', 73);
BLOCKS[B.PATH] = MAPB('Đường lát', 'Cobble path', [74, 74, 2]);
BLOCKS[B.MARBLE] = MAPB('Cẩm thạch', 'Marble', [75, 75, 75]);
BLOCKS[B.PILLAR] = MAPB('Cột cẩm thạch', 'Marble pillar', [75, 76, 75]);
BLOCKS[B.ROOF] = MAPB('Ngói', 'Roof tiles', [77, 77, 77]);
BLOCKS[B.CLAY_R] = MAPB('Đất nung đỏ', 'Red clay', [78, 78, 78]);
BLOCKS[B.CLAY_O] = MAPB('Đất nung cam', 'Amber clay', [79, 79, 79]);
BLOCKS[B.MYCEL] = MAPB('Đất nấm', 'Mycelium', [80, 81, 2]);
BLOCKS[B.CAP_R] = MAPB('Mũ nấm đỏ', 'Red cap', [82, 82, 84]);
BLOCKS[B.STEM] = MAPB('Thân nấm', 'Mushroom stem', [84, 83, 84]);
BLOCKS[B.CAP_B] = MAPB('Mũ nấm lam', 'Blue cap', [85, 85, 84], { glow: 1 });
BLOCKS[B.BRASS] = MAPB('Đồng thau', 'Brass plate', [86, 86, 86]);
BLOCKS[B.COPPER] = MAPB('Đồng xanh', 'Weathered copper', [87, 87, 87]);
BLOCKS[B.GEAR] = MAPB('Bánh răng', 'Gear block', [86, 88, 86]);
BLOCKS[B.RBRICK] = MAPB('Gạch đỏ', 'Red bricks', [89, 89, 89]);
BLOCKS[B.PIPE] = MAPB('Ống đồng', 'Brass pipe', [86, 90, 86], { shape: 'post' });
BLOCKS[B.FROST] = MAPB('Kem phủ', 'Frosting', [91, 92, 93]);
BLOCKS[B.CHOCO] = MAPB('Sô-cô-la', 'Chocolate', [94, 94, 94]);
BLOCKS[B.CANDY] = MAPB('Kẹo sọc', 'Candy stripe', [96, 95, 96]);
BLOCKS[B.NEON_C] = MAPB('Đèn neon lam', 'Cyan neon', [97, 97, 97], { glow: 1 });
BLOCKS[B.NEON_M] = MAPB('Đèn neon hồng', 'Magenta neon', [98, 98, 98], { glow: 1 });
BLOCKS[B.LANTERN] = MAPB('Đèn lồng', 'Lantern', [100, 99, 100], { shape: 'lantern', glow: 1 });
BLOCKS[B.FENCE] = MAPB('Hàng rào', 'Fence', [7, 6, 7], { shape: 'post' });
BLOCKS[B.LEAF_P] = MAPB('Lá hoa đào', 'Blossom leaves', [101, 101, 101], { cut: true });
BLOCKS[B.LEAF_D] = MAPB('Lá kim', 'Pine needles', [102, 102, 102], { cut: true });
BLOCKS[B.LEAF_A] = MAPB('Lá vàng', 'Golden leaves', [103, 103, 103], { cut: true, glow: 0 });
BLOCKS[B.CAKE] = MAPB('Bánh xốp', 'Sponge cake', [93, 93, 93]);
for (let i = 0; i < BLOCKS.length; i++) { if (!BLOCKS[i]) BLOCKS[i] = blk('?', '?', [0, 0, 0], 0, null, 0, { solid: false, air: true }); const b = BLOCKS[i]; if (b.solid == null) b.solid = true; }
export const TILE_CRACK = 40; // 40..47 vết nứt
export const TILE_WHITE = 255;
const WOOL_OF = [13, 14, 15, 16, 40, 41, 42, 43];
export const woolOf = (team) => WOOL_OF[team] || B.WOOL0;

// ---- tài nguyên ----
export const RES = [
  { id: 'iron', vi: 'Sắt', en: 'Iron', col: '#dfe6ee', ic: 'ingot_iron' },
  { id: 'gold', vi: 'Vàng', en: 'Gold', col: '#ffcc33', ic: 'ingot_gold' },
  { id: 'crys', vi: 'Pha lê', en: 'Crystal', col: '#5ee9ff', ic: 'gem_crys' },
  { id: 'gem', vi: 'Ngọc lục', en: 'Emerald', col: '#38e07b', ic: 'gem_em' },
];

// ---- vật phẩm ----
// kind: block | melee | bow | xbow | arrow | throw | tnt | wand | hook | shield | potion | pick | axe | shears | trap | res
export const ITEMS = {
  wool: { kind: 'block', vi: 'Len', en: 'Wool', block: 'team', stack: 64 },
  plank: { kind: 'block', vi: 'Ván gỗ', en: 'Planks', block: B.PLANK, stack: 64 },
  rock: { kind: 'block', vi: 'Đá khối', en: 'Stone block', block: B.ROCK, stack: 64 },
  sandstone: { kind: 'block', vi: 'Sa thạch', en: 'Sandstone', block: B.SANDSTONE, stack: 64 },
  glass: { kind: 'block', vi: 'Kính chống nổ', en: 'Blast glass', block: B.GLASS, stack: 64 },
  obs: { kind: 'block', vi: 'Hắc ngọc', en: 'Darkstone', block: B.OBS, stack: 64 },
  fist: { kind: 'melee', vi: 'Tay không', en: 'Fist', dmg: 1, cd: 0.32, reach: 3.0, kb: 0.9, sprite: null },
  sw0: { kind: 'melee', vi: 'Kiếm gỗ', en: 'Wooden sword', dmg: 4, cd: 0.42, reach: 3.2, kb: 1, sprite: 'sword', tier: 0, slot: 'sword' },
  sw1: { kind: 'melee', vi: 'Kiếm đá', en: 'Stone sword', dmg: 5, cd: 0.42, reach: 3.2, kb: 1, sprite: 'sword', tier: 1, slot: 'sword' },
  sw2: { kind: 'melee', vi: 'Kiếm sắt', en: 'Iron sword', dmg: 6, cd: 0.42, reach: 3.25, kb: 1, sprite: 'sword', tier: 2, slot: 'sword' },
  sw3: { kind: 'melee', vi: 'Kiếm pha lê', en: 'Crystal sword', dmg: 7.5, cd: 0.42, reach: 3.3, kb: 1.05, sprite: 'sword', tier: 3, slot: 'sword' },
  spear: { kind: 'melee', vi: 'Giáo dài', en: 'Long spear', dmg: 5.5, cd: 0.62, reach: 4.4, kb: 1.25, sprite: 'spear' },
  baxe: { kind: 'melee', vi: 'Rìu chiến', en: 'Battle axe', dmg: 8, cd: 0.85, reach: 3.1, kb: 1.15, sprite: 'baxe', axe: 3 },
  stick: { kind: 'melee', vi: 'Gậy hất tung', en: 'Knock stick', dmg: 0.5, cd: 0.4, reach: 3.2, kb: 2.6, sprite: 'stick', uses: 8 },
  hammer: { kind: 'melee', vi: 'Búa sấm', en: 'Thunder hammer', dmg: 6, cd: 1.0, reach: 3.0, kb: 1.6, sprite: 'hammer', slam: true },
  bow: { kind: 'bow', vi: 'Cung', en: 'Bow', sprite: 'bow' },
  xbow: { kind: 'xbow', vi: 'Nỏ', en: 'Crossbow', sprite: 'xbow' },
  arrow: { kind: 'arrow', vi: 'Tên', en: 'Arrows', sprite: 'arrow', stack: 64 },
  fireball: { kind: 'throw', vi: 'Cầu lửa', en: 'Fireball', sprite: 'fireball', stack: 16, proj: 'fireball', cd: 0.6 },
  bomb: { kind: 'throw', vi: 'Bom ném', en: 'Throw bomb', sprite: 'bomb', stack: 16, proj: 'bomb', cd: 0.7 },
  bridge: { kind: 'throw', vi: 'Hạt bắc cầu', en: 'Bridge seed', sprite: 'seed', stack: 8, proj: 'seed', cd: 0.8 },
  blink: { kind: 'throw', vi: 'Đá dịch chuyển', en: 'Blink stone', sprite: 'blink', stack: 8, proj: 'blink', cd: 1.0 },
  snowball: { kind: 'throw', vi: 'Cầu tuyết', en: 'Snowball', sprite: 'snowball', stack: 16, proj: 'snow', cd: 0.25 },
  tnt: { kind: 'tnt', vi: 'Thùng nổ', en: 'Blast crate', sprite: 'tnt', stack: 16 },
  wand: { kind: 'wand', vi: 'Gậy băng', en: 'Frost wand', sprite: 'wand', uses: 8 },
  hook: { kind: 'hook', vi: 'Móc câu', en: 'Grapple hook', sprite: 'hook', uses: 6 },
  shield: { kind: 'shield', vi: 'Khiên', en: 'Shield', sprite: 'shield' },
  heal: { kind: 'potion', vi: 'Bình hồi máu', en: 'Heal potion', sprite: 'potion', col: '#ff4a6a', stack: 8, eff: 'heal' },
  speed: { kind: 'potion', vi: 'Bình tốc độ', en: 'Speed potion', sprite: 'potion', col: '#5ee9ff', stack: 8, eff: 'speed' },
  jump: { kind: 'potion', vi: 'Bình bật nhảy', en: 'Jump potion', sprite: 'potion', col: '#8dff6a', stack: 8, eff: 'jump' },
  invis: { kind: 'potion', vi: 'Bình tàng hình', en: 'Ghost potion', sprite: 'potion', col: '#c9a6ff', stack: 8, eff: 'invis' },
  apple: { kind: 'potion', vi: 'Táo vàng', en: 'Golden apple', sprite: 'apple', stack: 16, eff: 'apple' },
  pick0: { kind: 'pick', vi: 'Cuốc gỗ', en: 'Wooden pickaxe', sprite: 'pick', tier: 0, speed: 2, slot: 'pick' },
  pick1: { kind: 'pick', vi: 'Cuốc sắt', en: 'Iron pickaxe', sprite: 'pick', tier: 2, speed: 4, slot: 'pick' },
  pick2: { kind: 'pick', vi: 'Cuốc vàng', en: 'Gold pickaxe', sprite: 'pick', tier: 4, speed: 6, slot: 'pick' },
  pick3: { kind: 'pick', vi: 'Cuốc pha lê', en: 'Crystal pickaxe', sprite: 'pick', tier: 3, speed: 8, slot: 'pick' },
  axe0: { kind: 'axe', vi: 'Rìu gỗ', en: 'Wooden axe', sprite: 'axe', tier: 0, speed: 2, slot: 'axe', dmg: 2.5 },
  axe1: { kind: 'axe', vi: 'Rìu đá', en: 'Stone axe', sprite: 'axe', tier: 1, speed: 3.5, slot: 'axe', dmg: 3 },
  axe2: { kind: 'axe', vi: 'Rìu sắt', en: 'Iron axe', sprite: 'axe', tier: 2, speed: 5, slot: 'axe', dmg: 3.5 },
  axe3: { kind: 'axe', vi: 'Rìu pha lê', en: 'Crystal axe', sprite: 'axe', tier: 3, speed: 7, slot: 'axe', dmg: 4 },
  shears: { kind: 'shears', vi: 'Kéo', en: 'Shears', sprite: 'shears', speed: 6 },
  trap: { kind: 'trap', vi: 'Bẫy gai', en: 'Spike trap', sprite: 'trapit', block: B.TRAP, stack: 8 },
  iron: { kind: 'res', vi: 'Sắt', en: 'Iron', sprite: 'ingot_iron', res: 0 },
  gold: { kind: 'res', vi: 'Vàng', en: 'Gold', sprite: 'ingot_gold', res: 1 },
  crys: { kind: 'res', vi: 'Pha lê', en: 'Crystal', sprite: 'gem_crys', res: 2 },
  gem: { kind: 'res', vi: 'Ngọc lục', en: 'Emerald', sprite: 'gem_em', res: 3 },
};
for (const k in ITEMS) ITEMS[k].id = k;
// tầng vật liệu (màu lưỡi)
export const TIER_COL = ['#b07a3e', '#9aa0a6', '#e9eef4', '#5be6ef', '#ffcc33'];

// ---- cửa hàng ---- c: [sắt, vàng, pha lê, ngọc] ; n: số lượng ; cat
export const SHOP_CATS = [
  { id: 'blocks', vi: 'Khối', en: 'Blocks', ic: 'wool' },
  { id: 'melee', vi: 'Cận chiến', en: 'Melee', ic: 'sw2' },
  { id: 'ranged', vi: 'Tầm xa', en: 'Ranged', ic: 'bow' },
  { id: 'tools', vi: 'Dụng cụ', en: 'Tools', ic: 'pick1' },
  { id: 'armor', vi: 'Giáp', en: 'Armor', ic: 'armor' },
  { id: 'util', vi: 'Tiện ích', en: 'Utility', ic: 'fireball' },
  { id: 'potion', vi: 'Thuốc', en: 'Potions', ic: 'heal' },
];
export const SHOP = [
  { id: 'wool', cat: 'blocks', n: 16, c: [4, 0, 0, 0], d: ['Đặt nhanh, kéo cắt nhanh', 'Quick to place, shears cut it fast'] },
  { id: 'plank', cat: 'blocks', n: 16, c: [0, 4, 0, 0], d: ['Cứng hơn len, rìu phá nhanh', 'Tougher than wool, axes chop it'] },
  { id: 'rock', cat: 'blocks', n: 12, c: [12, 0, 0, 0], d: ['Cứng, chịu nổ vừa', 'Hard, resists small blasts'] },
  { id: 'sandstone', cat: 'blocks', n: 12, c: [24, 0, 0, 0], d: ['Rất cứng, chống cầu lửa', 'Very hard, fireball-proof'] },
  { id: 'glass', cat: 'blocks', n: 4, c: [12, 0, 0, 0], d: ['Miễn nhiễm vụ nổ', 'Immune to explosions'] },
  { id: 'obs', cat: 'blocks', n: 4, c: [0, 0, 0, 4], d: ['Gần như không thể phá', 'Nearly unbreakable'] },
  { id: 'sw1', cat: 'melee', n: 1, c: [10, 0, 0, 0], d: ['Sát thương 5', 'Damage 5'] },
  { id: 'sw2', cat: 'melee', n: 1, c: [0, 7, 0, 0], d: ['Sát thương 6', 'Damage 6'] },
  { id: 'sw3', cat: 'melee', n: 1, c: [0, 0, 0, 4], d: ['Sát thương 7.5', 'Damage 7.5'] },
  { id: 'spear', cat: 'melee', n: 1, c: [0, 8, 0, 0], d: ['Tầm với 4.4 khối', 'Reach 4.4 blocks'] },
  { id: 'baxe', cat: 'melee', n: 1, c: [0, 10, 0, 0], d: ['Chém chậm, 8 sát thương, chặt gỗ', 'Slow, 8 damage, chops wood'] },
  { id: 'hammer', cat: 'melee', n: 1, c: [0, 0, 0, 3], d: ['Nhảy xuống đập: sóng chấn', 'Jump-slam shockwave'] },
  { id: 'stick', cat: 'melee', n: 1, c: [0, 5, 0, 0], d: ['Hất văng cực mạnh (8 lần)', 'Huge knockback (8 hits)'] },
  { id: 'shield', cat: 'melee', n: 1, c: [0, 6, 0, 0], d: ['Cầm để chặn 70% đòn trước mặt', 'Hold to block 70% from the front'] },
  { id: 'bow', cat: 'ranged', n: 1, c: [0, 12, 0, 0], d: ['Giữ để kéo dây', 'Hold to draw'] },
  { id: 'xbow', cat: 'ranged', n: 1, c: [0, 20, 0, 0], d: ['Bắn xuyên, 8 sát thương', 'Piercing bolt, 8 damage'] },
  { id: 'arrow', cat: 'ranged', n: 8, c: [0, 2, 0, 0], d: ['Đạn cho cung và nỏ', 'Ammo for bow and crossbow'] },
  { id: 'wand', cat: 'ranged', n: 1, c: [0, 0, 0, 2], d: ['Tia băng làm chậm (8 lần)', 'Slowing frost bolt (8 uses)'] },
  { id: 'snowball', cat: 'ranged', n: 16, c: [12, 0, 0, 0], d: ['Hất nhẹ đối thủ khỏi cầu', 'Nudge foes off bridges'] },
  { id: 'pick0', cat: 'tools', n: 1, c: [10, 0, 0, 0], up: 'pick', d: ['Đào đá nhanh hơn · lên cấp', 'Mine stone faster · upgrades'] },
  { id: 'axe0', cat: 'tools', n: 1, c: [10, 0, 0, 0], up: 'axe', d: ['Chặt gỗ nhanh hơn · lên cấp', 'Chop wood faster · upgrades'] },
  { id: 'shears', cat: 'tools', n: 1, c: [20, 0, 0, 0], d: ['Cắt len tức thì', 'Cuts wool instantly'] },
  { id: 'armor1', cat: 'armor', n: 1, c: [24, 0, 0, 0], arm: 1, d: ['Giáp xích: giảm 25%', 'Chain armor: -25% damage'] },
  { id: 'armor2', cat: 'armor', n: 1, c: [0, 12, 0, 0], arm: 2, d: ['Giáp sắt: giảm 38%', 'Iron armor: -38% damage'] },
  { id: 'armor3', cat: 'armor', n: 1, c: [0, 0, 0, 6], arm: 3, d: ['Giáp pha lê: giảm 50%', 'Crystal armor: -50% damage'] },
  { id: 'fireball', cat: 'util', n: 1, c: [40, 0, 0, 0], d: ['Nổ hất tung, phá len và gỗ', 'Blast knockback, breaks wool & wood'] },
  { id: 'tnt', cat: 'util', n: 1, c: [0, 4, 0, 0], d: ['Đặt xuống, nổ sau 3 giây', 'Place it, explodes after 3 s'] },
  { id: 'bomb', cat: 'util', n: 2, c: [0, 3, 0, 0], d: ['Ném vòng cung, nổ sau 1.5 giây', 'Lob it, 1.5 s fuse'] },
  { id: 'bridge', cat: 'util', n: 1, c: [0, 0, 0, 1], d: ['Ném: tự mọc cây cầu 24 khối', 'Throw: grows a 24-block bridge'] },
  { id: 'hook', cat: 'util', n: 1, c: [0, 5, 0, 0], d: ['Móc vào khối rồi kéo mình bay tới (6 lần)', 'Latch on and zip over (6 uses)'] },
  { id: 'blink', cat: 'util', n: 1, c: [0, 0, 0, 4], d: ['Dịch chuyển tới nơi đá rơi', 'Teleport where it lands'] },
  { id: 'trap', cat: 'util', n: 2, c: [0, 3, 0, 0], d: ['Gai ẩn: gây sát thương và làm chậm', 'Hidden spikes: damage & slow'] },
  { id: 'heal', cat: 'potion', n: 1, c: [0, 3, 0, 0], d: ['Hồi 8 máu', 'Restores 8 HP'] },
  { id: 'apple', cat: 'potion', n: 1, c: [0, 3, 0, 0], d: ['Hồi 4 máu + 4 máu ảo', 'Heals 4 + 4 bonus HP'] },
  { id: 'speed', cat: 'potion', n: 1, c: [0, 0, 0, 1], d: ['Chạy nhanh 45 giây', 'Speed for 45 s'] },
  { id: 'jump', cat: 'potion', n: 1, c: [0, 0, 0, 1], d: ['Nhảy cao 45 giây', 'High jump for 45 s'] },
  { id: 'invis', cat: 'potion', n: 1, c: [0, 0, 0, 2], d: ['Tàng hình 30 giây', 'Invisible for 30 s'] },
];
// nâng cấp dụng cụ theo bậc: mua lại = lên cấp
export const TOOL_TIERS = { pick: [['pick0', [10, 0, 0, 0]], ['pick1', [10, 0, 0, 0]], ['pick2', [0, 3, 0, 0]], ['pick3', [0, 6, 0, 0]]], axe: [['axe0', [10, 0, 0, 0]], ['axe1', [10, 0, 0, 0]], ['axe2', [0, 3, 0, 0]], ['axe3', [0, 6, 0, 0]]] };
export const ARMOR = [
  { vi: 'Áo vải', en: 'Cloth', red: 0.1 }, { vi: 'Giáp xích', en: 'Chain', red: 0.25 }, { vi: 'Giáp sắt', en: 'Iron', red: 0.38 }, { vi: 'Giáp pha lê', en: 'Crystal', red: 0.5 },
];
// ---- nâng cấp đội (trả bằng pha lê) ----
export const UPGRADES = [
  { id: 'sharp', vi: 'Lưỡi sắc', en: 'Sharpened blades', d: ['+1 sát thương cận chiến cho cả đội', '+1 melee damage for your team'], cost: [4], max: 1, ic: 'sw2' },
  { id: 'prot', vi: 'Giáp gia cố', en: 'Reinforced armor', d: ['Mỗi cấp giảm thêm 6% sát thương', 'Each level: -6% damage taken'], cost: [2, 4, 8, 16], max: 4, ic: 'armor' },
  { id: 'haste', vi: 'Thợ mỏ', en: 'Miner', d: ['Đào phá nhanh hơn 25%/cấp', 'Break blocks 25% faster per level'], cost: [2, 4], max: 2, ic: 'pick1' },
  { id: 'forge', vi: 'Lò rèn', en: 'Forge', d: ['Máy tạo sắt/vàng nhanh hơn; cấp 3 có ngọc', 'Faster iron/gold; level 3 adds emeralds'], cost: [2, 4, 6, 8], max: 4, ic: 'ingot_gold' },
  { id: 'pool', vi: 'Suối hồi máu', en: 'Healing spring', d: ['Hồi máu khi ở đảo nhà', 'Regenerate on your island'], cost: [1], max: 1, ic: 'heal' },
  { id: 'feather', vi: 'Lông vũ', en: 'Feather fall', d: ['Giảm sát thương rơi, nhảy cao hơn', 'Less fall damage, higher jumps'], cost: [2], max: 1, ic: 'jump' },
];
export const TRAPS = [
  { id: 'alarm', vi: 'Chuông báo', en: 'Alarm bell', d: ['Báo động + lộ kẻ tàng hình', 'Alerts you, reveals invisible foes'] },
  { id: 'slow', vi: 'Lưới chậm', en: 'Snare net', d: ['Làm chậm và mù kẻ địch 6 giây', 'Slows & blinds the intruder for 6 s'] },
  { id: 'counter', vi: 'Phản công', en: 'Counter-strike', d: ['Cả đội được tốc độ + nhảy cao 10 giây', 'Your team gets speed & jump for 10 s'] },
  { id: 'mine', vi: 'Mìn gai', en: 'Spike mine', d: ['Gây 6 sát thương và hất ngược', 'Deals 6 damage and knocks back'] },
];
export const TRAP_COST = [1, 2, 4];

// ---- chủ đề bản đồ ----
// [world] 8 bản đồ chủ đề. top/mid/deep: lớp mặt/đất/lõi · bands: dải vách đá · wall/roof/trim/pillar: vật liệu công trình
// trees: kiểu cây · flora: cỏ hoa rải · sea: biển dưới đảo (water/lava/goo/swamp/cloud) · falls: khối thác · weather: hạt thời tiết
// sky: [đỉnh, chân trời] · sky2: hiệu ứng trời (stars/aurora/nebula/rays) · sunDir: hướng mặt trời
export const THEMES = [
  { id: 'meadow', vi: 'Đảo Cỏ Xanh', en: 'Meadow Isles', top: B.GRASS, mid: B.DIRT, deep: B.STONE, deco: B.MOSS, bands: [B.STONE, B.MOSS, B.DIRT], tree: true,
    wall: B.PLANK, roof: B.ROOF, trim: B.LOG, pillar: B.LOG, path: B.PATH, rock: B.MOSS, trees: ['oak', 'oak', 'blossom', 'birch'], flora: [B.TGRASS, B.TGRASS, B.FLOWER_R, B.FLOWER_Y, B.FLOWER_B], floraK: 0.085,
    sea: 'water', seaCol: [0.16, 0.48, 0.78], falls: B.WATER, weather: 'petals', vines: B.LEAF,
    sky: [[0.42, 0.66, 0.98], [0.8, 0.9, 1.0]], fog: [0.72, 0.85, 1.0], sun: [0.6, 0.75, 0.35], amb: 0.5, cloud: [1, 1, 1], clY: 9 },
  { id: 'dunes', vi: 'Hoang Mạc Nắng', en: 'Sunlit Dunes', top: B.SAND, mid: B.SAND, deep: B.SANDSTONE, deco: B.SANDSTONE, bands: [B.CLAY_O, B.SANDSTONE, B.CLAY_R, B.SANDSTONE], tree: false, cactus: true,
    wall: B.SANDSTONE, roof: B.CLAY_R, trim: B.CLAY_O, pillar: B.SANDSTONE, path: B.SANDSTONE, rock: B.SANDSTONE, trees: ['palm', 'cactus', 'cactus', 'palm'], flora: [B.DBUSH, B.DBUSH, B.TGRASS], floraK: 0.06,
    sea: 'water', seaCol: [0.1, 0.55, 0.66], falls: B.WATER, weather: 'dust', tint: [1.05, 0.98, 0.9],
    sky: [[0.98, 0.62, 0.38], [1.0, 0.88, 0.66]], fog: [1.0, 0.84, 0.64], sun: [0.4, 0.55, 0.6], amb: 0.55, cloud: [1, 0.92, 0.82], clY: 9, sunDir: [0.75, 0.32, -0.4] },
  { id: 'frost', vi: 'Đỉnh Băng Giá', en: 'Frost Peaks', top: B.SNOW, mid: B.DIRT, deep: B.STONE, deco: B.ICE, bands: [B.STONE, B.ICE, B.STONE], tree: true, pine: true,
    wall: B.PLANK, roof: B.SNOW, trim: B.LOG, pillar: B.ICE, path: B.PATH, rock: B.STONE, trees: ['pine', 'pine', 'spike', 'pine'], flora: [B.CRYST], floraK: 0.025,
    sea: 'ice', seaCol: [0.42, 0.62, 0.78], falls: B.WATER, weather: 'snow', sky2: 'aurora',
    sky: [[0.36, 0.48, 0.74], [0.84, 0.9, 0.98]], fog: [0.84, 0.9, 0.97], sun: [0.5, 0.6, 0.45], amb: 0.58, cloud: [0.95, 0.97, 1], clY: 9, snow: true },
  { id: 'ember', vi: 'Núi Lửa Đêm', en: 'Ember Night', top: B.BASALT, mid: B.BASALT, deep: B.MAGMA, deco: B.MAGMA, bands: [B.OBS, B.BASALT, B.MAGMA], tree: false,
    wall: B.BRICK, roof: B.OBS, trim: B.OBS, pillar: B.BASALT, path: B.BRICK, rock: B.OBS, trees: ['dead', 'spire', 'dead', 'spire'], flora: [B.CRYST], floraK: 0.02,
    sea: 'lava', seaCol: [1.0, 0.36, 0.08], falls: B.LAVA, weather: 'embers', sky2: 'stars',
    sky: [[0.07, 0.05, 0.14], [0.36, 0.13, 0.16]], fog: [0.22, 0.09, 0.12], sun: [0.3, 0.8, 0.2], amb: 0.42, cloud: [0.35, 0.16, 0.2], clY: 9, embers: true, night: true },
  { id: 'temple', vi: 'Đền Trên Mây', en: 'Sky Temple', top: B.GRASS, mid: B.MARBLE, deep: B.MARBLE, deco: B.GOLDB, bands: [B.MARBLE, B.CLOUD, B.MARBLE], tree: true,
    wall: B.MARBLE, roof: B.GOLDB, trim: B.GOLDB, pillar: B.PILLAR, path: B.MARBLE, rock: B.MARBLE, trees: ['golden', 'golden', 'blossom'], flora: [B.FLOWER_Y, B.TGRASS, B.FLOWER_B], floraK: 0.08,
    sea: 'cloud', falls: B.WATER, weather: 'motes', sky2: 'rays', statues: true,
    sky: [[0.34, 0.56, 0.95], [1.0, 0.9, 0.74]], fog: [0.98, 0.9, 0.8], sun: [0.6, 0.75, 0.35], amb: 0.55, cloud: [1, 0.98, 0.94], clY: 12, sunDir: [0.6, 0.3, -0.55] },
  { id: 'shroom', vi: 'Rừng Nấm Khổng Lồ', en: 'Mushroom Wilds', top: B.MYCEL, mid: B.DIRT, deep: B.STONE, deco: B.MOSS, bands: [B.MOSS, B.STONE, B.DIRT], tree: true,
    wall: B.STEM, roof: B.CAP_R, trim: B.LOG, pillar: B.STEM, path: B.MOSS, rock: B.MOSS, trees: ['shroomR', 'shroomB', 'shroomR', 'shroomB'], flora: [B.SHROOM, B.TGRASS, B.SHROOM], floraK: 0.09,
    sea: 'swamp', seaCol: [0.1, 0.32, 0.3], falls: B.WATER, weather: 'spores', sky2: 'stars', vines: B.LEAF,
    sky: [[0.16, 0.12, 0.32], [0.55, 0.4, 0.62]], fog: [0.42, 0.32, 0.5], sun: [0.4, 0.6, 0.4], amb: 0.5, cloud: [0.7, 0.6, 0.85], clY: 9, night: true, tint: [0.92, 0.9, 1.05] },
  { id: 'brass', vi: 'Thành Phố Bánh Răng', en: 'Brassworks City', top: B.PATH, mid: B.RBRICK, deep: B.STONE, deco: B.COPPER, bands: [B.RBRICK, B.COPPER, B.STONE], tree: false,
    wall: B.RBRICK, roof: B.COPPER, trim: B.BRASS, pillar: B.BRASS, path: B.BRASS, rock: B.GEAR, trees: ['lamp', 'chimney', 'lamp', 'oak'], flora: [B.TGRASS], floraK: 0.02,
    sea: 'water', seaCol: [0.12, 0.3, 0.36], falls: B.WATER, weather: 'sparks',
    sky: [[0.38, 0.4, 0.58], [1.0, 0.72, 0.48]], fog: [0.86, 0.68, 0.55], sun: [0.5, 0.6, 0.4], amb: 0.5, cloud: [1, 0.86, 0.74], clY: 9, sunDir: [-0.7, 0.28, -0.5], tint: [1.04, 0.98, 0.92] },
  { id: 'candy', vi: 'Đêm Kẹo Neon', en: 'Neon Candyland', top: B.FROST, mid: B.CAKE, deep: B.CHOCO, deco: B.CANDY, bands: [B.CHOCO, B.CAKE, B.CHOCO], tree: true,
    wall: B.CHOCO, roof: B.FROST, trim: B.NEON_C, pillar: B.CANDY, path: B.CHOCO, rock: B.CANDY, trees: ['lolli', 'candycane', 'lolli'], flora: [B.LOLLI, B.FLOWER_B], floraK: 0.06,
    sea: 'goo', seaCol: [0.42, 0.12, 0.46], falls: B.NEON_M, weather: 'confetti', sky2: 'nebula',
    sky: [[0.08, 0.05, 0.22], [0.42, 0.16, 0.48]], fog: [0.3, 0.12, 0.36], sun: [0.4, 0.6, 0.4], amb: 0.5, cloud: [0.6, 0.4, 0.8], clY: 9, night: true, tint: [0.98, 0.92, 1.05] },
];

// ---- mốc thời gian trận ----
export const PHASES = [
  { t: 0, vi: 'Bắt đầu', en: 'Start' },
  { t: 240, vi: 'Pha lê cấp II', en: 'Crystal II', ev: 'crys2' },
  { t: 420, vi: 'Ngọc lục cấp II', en: 'Emerald II', ev: 'gem2' },
  { t: 600, vi: 'Pha lê cấp III', en: 'Crystal III', ev: 'crys3' },
  { t: 780, vi: 'Ngọc lục cấp III', en: 'Emerald III', ev: 'gem3' },
  { t: 960, vi: 'Giường sụp đổ', en: 'Beds collapse', ev: 'bedsgone' },
  { t: 1140, vi: 'Đột tử', en: 'Sudden death', ev: 'sudden' },
  { t: 1320, vi: 'Hết giờ', en: 'Time up', ev: 'end' },
];
