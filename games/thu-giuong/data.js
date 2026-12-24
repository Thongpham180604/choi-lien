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
BLOCKS[B.OBS] = blk('Hắc ngọc', 'Darkstone', [12, 12, 12], 30, 'pick', 9); // [cmb] cuốc pha lê ~3,8 s, cuốc vàng 5 s, cuốc sắt 7,5 s, tay không gần như không thể (trước 14: phá dễ như đá)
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
// kind: block | melee | bow | xbow | arrow | throw | tnt | wand | hook | shield | potion | pick | axe | shears | trap | deploy | gadget | res
// tuỳ chọn: hold (tư thế cầm: blade|tool|small|bow|xbow|block), anim (kiểu vung: slash|heavy|mine|place|throw|shoot|stab), glow (phát sáng nhẹ)
export const ITEMS = {
  wool: { kind: 'block', vi: 'Len', en: 'Wool', block: 'team', stack: 64 },
  plank: { kind: 'block', vi: 'Ván gỗ', en: 'Planks', block: B.PLANK, stack: 64 },
  rock: { kind: 'block', vi: 'Đá khối', en: 'Stone block', block: B.ROCK, stack: 64 },
  sandstone: { kind: 'block', vi: 'Sa thạch', en: 'Sandstone', block: B.SANDSTONE, stack: 64 },
  glass: { kind: 'block', vi: 'Kính chống nổ', en: 'Blast glass', block: B.GLASS, stack: 64 },
  obs: { kind: 'block', vi: 'Hắc ngọc', en: 'Darkstone', block: B.OBS, stack: 64 },
  fist: { kind: 'melee', vi: 'Tay không', en: 'Fist', dmg: 1, cd: 0.32, reach: 3.0, kb: 0.9, sprite: null },
  sw0: { kind: 'melee', vi: 'Kiếm gỗ', en: 'Wooden sword', dmg: 4, cd: 0.42, reach: 3.0, kb: 1, sprite: 'sword', tier: 0, slot: 'sword' },
  sw1: { kind: 'melee', vi: 'Kiếm đá', en: 'Stone sword', dmg: 5, cd: 0.42, reach: 3.0, kb: 1, sprite: 'sword', tier: 1, slot: 'sword' },
  sw2: { kind: 'melee', vi: 'Kiếm sắt', en: 'Iron sword', dmg: 6, cd: 0.42, reach: 3.0, kb: 1, sprite: 'sword', tier: 2, slot: 'sword' },
  sw3: { kind: 'melee', vi: 'Kiếm pha lê', en: 'Crystal sword', dmg: 7.5, cd: 0.42, reach: 3.0, kb: 1.05, sprite: 'sword', tier: 3, slot: 'sword' },
  spear: { kind: 'melee', vi: 'Giáo dài', en: 'Long spear', dmg: 5.5, cd: 0.62, reach: 3.8, kb: 1.25, sprite: 'spear' },
  baxe: { kind: 'melee', vi: 'Rìu chiến', en: 'Battle axe', dmg: 9.5, cd: 0.8, reach: 3.1, kb: 1.15, sprite: 'baxe', axe: 3 },
  stick: { kind: 'melee', vi: 'Gậy hất tung', en: 'Knock stick', dmg: 0.5, cd: 0.4, reach: 3.2, kb: 2.6, sprite: 'stick', uses: 8 },
  hammer: { kind: 'melee', vi: 'Búa sấm', en: 'Thunder hammer', dmg: 8, cd: 0.75, reach: 3.0, kb: 1.6, sprite: 'hammer', slam: true },
  bow: { kind: 'bow', vi: 'Cung', en: 'Bow', sprite: 'bow' },
  // [tgA26] cung cường hoá: pow = hệ số sát thương tên, punch = hất thêm (giống bùa "đấm")
  bow2: { kind: 'bow', vi: 'Cung lực', en: 'Power bow', sprite: 'bow', pow: 1.25, col: '#ff5a3a', glow: 0.12 },
  bow3: { kind: 'bow', vi: 'Cung lực đấm', en: 'Power punch bow', sprite: 'bow', pow: 1.25, punch: 1, col: '#b47cff', glow: 0.22 },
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
  // [gear2] khiên: giữ nút phụ để giơ – chặn hết đòn cận chiến + tên từ phía trước (góc chặn: dot ≥ arc), độ bền = tổng sát thương chặn được,
  // rìu/búa/rìu ném làm hỏng khiên 5 s; walk: hệ số tốc độ khi giơ; spike: phản sát thương cận chiến bị chặn; kb: hất ngược kẻ đánh
  shield: { kind: 'shield', vi: 'Khiên gỗ', en: 'Wooden shield', sprite: 'shield', uses: 60, arc: 0.3, walk: 0.62, kb: 0.55 },
  shield2: { kind: 'shield', vi: 'Khiên tháp sắt', en: 'Iron tower shield', sprite: 'shield', uses: 120, arc: 0.05, walk: 0.48, kb: 0.75, heavy: true },
  shield3: { kind: 'shield', vi: 'Khiên gai', en: 'Thorn buckler', sprite: 'shield', uses: 80, arc: 0.4, walk: 0.75, kb: 0.45, spike: 0.4, glow: 0.1 },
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
  shears: { kind: 'shears', vi: 'Kéo', en: 'Shears', sprite: 'shears', speed: 4 },
  trap: { kind: 'trap', vi: 'Bẫy gai', en: 'Spike trap', sprite: 'trapit', block: B.TRAP, stack: 8 },
  // ---- [arsenal] vũ khí cận chiến mới ----
  dagger: { kind: 'melee', vi: 'Dao găm', en: 'Dagger', dmg: 5.5, cd: 0.26, reach: 3.0, kb: 0.6, ifr: 0.34, sprite: 'dagger', backstab: 2, anim: 'stab' },
  katana: { kind: 'melee', vi: 'Đao gió', en: 'Wind blade', dmg: 6, cd: 0.5, reach: 3.35, kb: 0.95, sprite: 'katana', dash: true },
  scythe: { kind: 'melee', vi: 'Lưỡi hái trăng', en: 'Moon scythe', dmg: 6.5, cd: 0.7, reach: 3.7, kb: 1.15, sprite: 'scythe', sweep: 0.45, hold: 'tool', glow: 0.2 },
  mace: { kind: 'melee', vi: 'Chuỳ phá giáp', en: 'Sunder mace', dmg: 5.5, cd: 0.6, reach: 3.0, kb: 1.05, sprite: 'mace', pierceArm: 0.6, sunder: 5, hold: 'tool' },
  flail: { kind: 'melee', vi: 'Chuỳ xích sao', en: 'Star flail', dmg: 6, cd: 0.85, reach: 3.9, kb: 1.4, sprite: 'flail', shieldBreak: true, hold: 'tool' },
  trident: { kind: 'melee', vi: 'Đinh ba sóng', en: 'Tide trident', dmg: 6.5, cd: 0.62, reach: 3.8, kb: 1.0, sprite: 'trident', throwDmg: 8, anim: 'stab', glow: 0.15 },
  saw: { kind: 'melee', vi: 'Cưa đĩa', en: 'Buzz saw', dmg: 1.2, cd: 0.12, reach: 2.8, kb: 0.14, sprite: 'saw', rapid: true, axe: 7, cutter: 6, uses: 140, hold: 'tool', anim: 'mine' },
  // ---- [gear2] cận chiến mới ----
  lance: { kind: 'melee', vi: 'Thương kỵ sĩ', en: 'Charge lance', dmg: 4.5, cd: 0.65, reach: 4.1, kb: 1.1, sprite: 'lance', charge: 4, anim: 'stab' },
  whip: { kind: 'melee', vi: 'Roi xích', en: 'Chain whip', dmg: 4.5, cd: 0.55, reach: 5.2, kb: 0.9, sprite: 'whip', pull: 9, hold: 'tool' },
  fang: { kind: 'melee', vi: 'Kiếm huyết nha', en: 'Bloodfang', dmg: 5, cd: 0.45, reach: 3.2, kb: 0.95, sprite: 'fang', leech: 0.35, glow: 0.2 },
  // ---- [arsenal] tầm xa mới ----
  tribow: { kind: 'bow', vi: 'Cung ba tên', en: 'Tri-bow', sprite: 'tribow', multi: 3 },
  sniper: { kind: 'xbow', vi: 'Nỏ xạ thủ', en: 'Longshot', sprite: 'sniper', zoom: true, reload: 2.4, boltV: 95, boltDmg: 11 },
  sling: { kind: 'wand', vi: 'Ná cao su', en: 'Slingshot', sprite: 'sling', proj: 'pebble', ucd: 0.42, uses: 40, hold: 'small', anim: 'shoot' },
  boomer: { kind: 'wand', vi: 'Phi đao cong', en: 'Curveblade', sprite: 'boomer', proj: 'boomer', ucd: 0.5, hold: 'small', anim: 'throw' },
  javelin: { kind: 'throw', vi: 'Lao phóng', en: 'Javelin', sprite: 'javelin', stack: 8, proj: 'javelin', cd: 0.75, hold: 'blade' },
  repeater: { kind: 'xbow', vi: 'Nỏ liên châu', en: 'Repeater', sprite: 'repeater', mag: 4, rate: 0.24, reload: 2.2, boltV: 62, boltDmg: 5, auto: true },
  knife: { kind: 'throw', vi: 'Phi tiêu', en: 'Throwing knives', sprite: 'knife', stack: 16, proj: 'knife', cd: 0.3, hold: 'small' },
  taxe: { kind: 'throw', vi: 'Rìu ném', en: 'Throwing axe', sprite: 'taxe', stack: 4, proj: 'taxe', cd: 0.7, hold: 'tool' },
  arrow_fire: { kind: 'arrow', vi: 'Tên cháy', en: 'Fire arrow', sprite: 'arrow', col: '#ff7a1f', stack: 16, ar: 'fire' },
  arrow_ice: { kind: 'arrow', vi: 'Tên băng', en: 'Frost arrow', sprite: 'arrow', col: '#7fe3ff', stack: 16, ar: 'ice' },
  arrow_venom: { kind: 'arrow', vi: 'Tên độc', en: 'Venom arrow', sprite: 'arrow', col: '#7be04a', stack: 16, ar: 'venom' },
  arrow_blast: { kind: 'arrow', vi: 'Tên nổ', en: 'Blast arrow', sprite: 'arrow', col: '#ff3b3b', stack: 16, ar: 'blast' },
  arrow_warp: { kind: 'arrow', vi: 'Tên dịch chuyển', en: 'Warp arrow', sprite: 'arrow', col: '#c08bff', stack: 8, ar: 'warp' },
  // ---- [arsenal] ném & nổ ----
  sticky: { kind: 'throw', vi: 'Bom dính', en: 'Sticky bomb', sprite: 'sticky', stack: 16, proj: 'sticky', cd: 0.7 },
  smoke: { kind: 'throw', vi: 'Bom khói', en: 'Smoke bomb', sprite: 'smoke', stack: 16, proj: 'smoke', cd: 0.7 },
  flare: { kind: 'throw', vi: 'Pháo chớp', en: 'Flare burst', sprite: 'flare', stack: 16, proj: 'flare', cd: 0.7 },
  cluster: { kind: 'throw', vi: 'Bom chùm', en: 'Cluster bomb', sprite: 'cluster', stack: 8, proj: 'cluster', cd: 0.9 },
  frostbomb: { kind: 'throw', vi: 'Bom băng', en: 'Frost bomb', sprite: 'frostbomb', stack: 16, proj: 'frost', cd: 0.7, glow: 0.2 },
  // ---- [arsenal] tiện ích & phòng thủ ----
  tower: { kind: 'deploy', vi: 'Tháp bật', en: 'Pop-up tower', sprite: 'towerkit', stack: 4, dep: 'tower', anim: 'place' },
  wallkit: { kind: 'deploy', vi: 'Tường bật', en: 'Pop-up wall', sprite: 'wallkit', stack: 4, dep: 'wall', anim: 'place' },
  pad: { kind: 'deploy', vi: 'Bệ phóng', en: 'Launch pad', sprite: 'padkit', stack: 4, dep: 'pad', anim: 'place' },
  turret: { kind: 'deploy', vi: 'Tháp canh', en: 'Sentry turret', sprite: 'turretkit', stack: 2, dep: 'turret', anim: 'place' },
  glue: { kind: 'deploy', vi: 'Bẫy keo', en: 'Glue trap', sprite: 'gluejar', stack: 8, dep: 'glue', anim: 'place' },
  raft: { kind: 'gadget', vi: 'Phao mây', en: 'Cloud raft', sprite: 'raft', stack: 4, anim: 'throw' },
  // ---- [gear2] tiện ích / phòng thủ / thuốc mới ----
  web: { kind: 'throw', vi: 'Bom tơ nhện', en: 'Web bomb', sprite: 'web', stack: 8, proj: 'web', cd: 0.7 },
  // [tgA26] trứng bọ gặm: ném xuống, nở 1 con bọ nhỏ đuổi cắn kẻ địch 15 giây
  bug: { kind: 'throw', vi: 'Trứng bọ gặm', en: 'Gnawbug egg', sprite: 'bugegg', stack: 8, proj: 'bug', cd: 0.6 },
  golem: { kind: 'deploy', vi: 'Người đá canh', en: 'Stone guardian', sprite: 'golemkit', stack: 1, dep: 'golem', anim: 'place' },
  recall: { kind: 'gadget', vi: 'Ngọc hồi hương', en: 'Homeward gem', sprite: 'recall', stack: 4, gad: 'recall', glow: 0.35 },
  compass: { kind: 'gadget', vi: 'La bàn săn', en: 'Hunter compass', sprite: 'compass', gad: 'compass' },
  milk: { kind: 'potion', vi: 'Sữa thanh tẩy', en: 'Cleansing milk', sprite: 'milk', stack: 8, eff: 'milk' },
  regen: { kind: 'potion', vi: 'Bình tái sinh', en: 'Regen potion', sprite: 'potion', col: '#ff7ad8', stack: 8, eff: 'regen' },
  // đồ mặc (không vào túi): giày
  boots_f: { kind: 'wear', vi: 'Giày lông vũ', en: 'Feather boots', sprite: 'boots', col: '#f2f2ea', boots: 1 },
  boots_a: { kind: 'wear', vi: 'Giày neo', en: 'Anchor boots', sprite: 'boots', col: '#4a5260', boots: 2 },
  strength: { kind: 'potion', vi: 'Bình sức mạnh', en: 'Strength potion', sprite: 'potion', col: '#ff8a2a', stack: 8, eff: 'strength' },
  resist: { kind: 'potion', vi: 'Bình da đá', en: 'Stoneskin potion', sprite: 'potion', col: '#9aa4b0', stack: 8, eff: 'resist' },
  capple: { kind: 'potion', vi: 'Táo pha lê', en: 'Crystal apple', sprite: 'capple', stack: 4, eff: 'capple', glow: 0.25 },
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
  { id: 'armor', vi: 'Giáp', en: 'Armor', ic: 'armor' },
  { id: 'shields', vi: 'Khiên', en: 'Shields', ic: 'shield' },
  { id: 'tools', vi: 'Dụng cụ', en: 'Tools', ic: 'pick1' },
  { id: 'boom', vi: 'Ném & nổ', en: 'Explosives', ic: 'fireball' },
  { id: 'util', vi: 'Tiện ích', en: 'Gadgets', ic: 'tower' },
  { id: 'defense', vi: 'Phòng thủ', en: 'Defense', ic: 'turret' },
  { id: 'potion', vi: 'Thuốc', en: 'Potions', ic: 'heal' },
];
// giá cân theo máy phát: sắt ~48/phút, vàng ~8.5/phút (đảo nhà), pha lê ~2/phút/mỏ, ngọc ~1/phút/mỏ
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
  { id: 'dagger', cat: 'melee', n: 1, c: [0, 5, 0, 0], d: ['Đâm cực nhanh (nạn nhân hồi ngắn) · sau lưng ×2', 'Rapid stabs (short hit-recovery) · ×2 from behind'] },
  { id: 'katana', cat: 'melee', n: 1, c: [0, 9, 0, 0], d: ['Nút phụ: lướt chém 5 khối (hồi 3,5 s)', 'Alt: dash-slash 5 blocks (3.5 s)'] },
  { id: 'scythe', cat: 'melee', n: 1, c: [0, 10, 0, 0], d: ['Quét vòng cung trúng nhiều người', 'Wide sweep hits every foe in front'] },
  { id: 'mace', cat: 'melee', n: 1, c: [0, 0, 0, 2], d: ['Xuyên 60% giáp, làm vỡ giáp 5 giây', 'Pierces 60% armor, sunders it 5 s'] },
  { id: 'flail', cat: 'melee', n: 1, c: [0, 12, 0, 0], d: ['Tầm 3,9 · xuyên khiên · hất mạnh', 'Reach 3.9 · ignores shields · big knockback'] },
  { id: 'trident', cat: 'melee', n: 1, c: [0, 0, 0, 3], d: ['Đâm xa; nút phụ ném 8 sát thương rồi tự bay về', 'Long thrust; alt throws for 8 and it returns'] },
  { id: 'saw', cat: 'melee', n: 1, c: [0, 8, 0, 0], d: ['Giữ để cưa liên tục · cắt gỗ/len cực nhanh', 'Hold to grind · shreds wood & wool'] },
  { id: 'spear', cat: 'melee', n: 1, c: [0, 8, 0, 0], d: ['Tầm với 3,8 khối', 'Reach 3.8 blocks'] },
  { id: 'baxe', cat: 'melee', n: 1, c: [0, 10, 0, 0], d: ['Chém chậm, 8 sát thương, chặt gỗ', 'Slow, 8 damage, chops wood'] },
  { id: 'hammer', cat: 'melee', n: 1, c: [0, 0, 0, 3], d: ['Nhảy xuống đập: sóng chấn', 'Jump-slam shockwave'] },
  { id: 'stick', cat: 'melee', n: 1, c: [0, 5, 0, 0], d: ['Hất văng cực mạnh (8 lần)', 'Huge knockback (8 hits)'] },
  { id: 'lance', cat: 'melee', n: 1, c: [0, 9, 0, 0], d: ['Tầm 4,1 · đâm khi đang chạy +4 sát thương, hất xa', 'Reach 4.1 · sprint-thrust +4 damage, big knockback'] },
  { id: 'whip', cat: 'melee', n: 1, c: [0, 7, 0, 0], d: ['Tầm 5,2 · quất xa thì kéo kẻ địch về phía mình', 'Reach 5.2 · long lashes yank foes toward you'] },
  { id: 'fang', cat: 'melee', n: 1, c: [0, 0, 0, 3], d: ['Hút máu: hồi 35% sát thương gây ra', 'Lifesteal: heals 35% of damage dealt'] },
  { id: 'shield', cat: 'shields', n: 1, c: [0, 6, 0, 0], d: ['Giữ nút phụ: chặn hết đòn & tên phía trước (bền 60)', 'Hold alt: blocks frontal hits & arrows (60 durability)'] },
  { id: 'shield2', cat: 'shields', n: 1, c: [0, 14, 0, 0], d: ['Chặn góc rộng, bền 120, đi chậm hơn', 'Wide block arc, 120 durability, slower'] },
  { id: 'shield3', cat: 'shields', n: 1, c: [0, 0, 0, 2], d: ['Phản 40% đòn cận chiến bị chặn, nhẹ', 'Reflects 40% of blocked melee, light'] },
  { id: 'bow', cat: 'ranged', n: 1, c: [0, 12, 0, 0], d: ['Giữ để kéo dây', 'Hold to draw'] },
  { id: 'tribow', cat: 'ranged', n: 1, c: [0, 18, 0, 0], d: ['Bắn 3 tên hình quạt, tốn 1 tên', 'Fires a 3-arrow fan for 1 arrow'] },
  { id: 'bow2', cat: 'ranged', n: 1, c: [0, 24, 0, 0], d: ['Cung +25% sát thương', 'Bow with +25% damage'] },
  { id: 'bow3', cat: 'ranged', n: 1, c: [0, 0, 0, 2], d: ['+25% sát thương, tên hất văng xa', '+25% damage, arrows knock foes back'] },
  { id: 'xbow', cat: 'ranged', n: 1, c: [0, 20, 0, 0], d: ['Bắn xuyên, 8 sát thương', 'Piercing bolt, 8 damage'] },
  { id: 'sniper', cat: 'ranged', n: 1, c: [0, 0, 0, 3], d: ['Nút phụ: ống ngắm · 11 sát thương, nạp 2,4 s', 'Alt: scope · 11 damage, 2.4 s reload'] },
  { id: 'repeater', cat: 'ranged', n: 1, c: [0, 22, 0, 0], d: ['Giữ để bắn liên tiếp 4 mũi, nạp 2,2 s', 'Hold: 4 rapid bolts, 2.2 s reload'] },
  { id: 'knife', cat: 'ranged', n: 4, c: [0, 3, 0, 0], d: ['Ném thẳng rất nhanh, 3,5 sát thương', 'Fast straight throw, 3.5 damage'] },
  { id: 'taxe', cat: 'ranged', n: 1, c: [0, 4, 0, 0], d: ['6 sát thương · trúng khiên làm hỏng khiên 5 s', '6 damage · disables shields 5 s'] },
  { id: 'arrow', cat: 'ranged', n: 8, c: [0, 2, 0, 0], d: ['Đạn cho cung và nỏ', 'Ammo for bow and crossbow'] },
  { id: 'arrow_fire', cat: 'ranged', n: 4, c: [0, 3, 0, 0], d: ['Đốt cháy: 1 sát thương/giây trong 4 giây', 'Burns: 1 damage/s for 4 s'] },
  { id: 'arrow_ice', cat: 'ranged', n: 4, c: [0, 3, 0, 0], d: ['Làm chậm 3,5 giây', 'Slows for 3.5 s'] },
  { id: 'arrow_venom', cat: 'ranged', n: 4, c: [0, 4, 0, 0], d: ['Trúng độc 5 giây, chặn hồi máu', 'Poisons 5 s, stops regen'] },
  { id: 'arrow_blast', cat: 'ranged', n: 2, c: [0, 5, 0, 0], d: ['Nổ nhỏ khi chạm, phá len', 'Small blast on impact, breaks wool'] },
  { id: 'arrow_warp', cat: 'ranged', n: 1, c: [0, 0, 0, 2], d: ['Dịch chuyển tới nơi tên cắm', 'Teleports you where it lands'] },
  { id: 'sling', cat: 'ranged', n: 1, c: [30, 0, 0, 0], d: ['Bắn sỏi không cần tên (40 lần)', 'Pebbles, no ammo needed (40 shots)'] },
  { id: 'boomer', cat: 'ranged', n: 1, c: [0, 8, 0, 0], d: ['Ném đi rồi bay về, trúng 2 lượt', 'Flies out and back, hits twice'] },
  { id: 'javelin', cat: 'ranged', n: 2, c: [0, 4, 0, 0], d: ['Ném vòng cung: 7 sát thương, hất mạnh', 'Arcing throw: 7 damage, heavy knockback'] },
  { id: 'wand', cat: 'ranged', n: 1, c: [0, 0, 0, 2], d: ['Tia băng làm chậm (8 lần)', 'Slowing frost bolt (8 uses)'] },
  { id: 'snowball', cat: 'ranged', n: 16, c: [12, 0, 0, 0], d: ['Hất nhẹ đối thủ khỏi cầu', 'Nudge foes off bridges'] },
  { id: 'armor1', cat: 'armor', n: 1, c: [24, 0, 0, 0], arm: 1, d: ['Giáp xích: giảm 25%', 'Chain armor: -25% damage'] },
  { id: 'armor2', cat: 'armor', n: 1, c: [0, 12, 0, 0], arm: 2, d: ['Giáp sắt: giảm 38%', 'Iron armor: -38% damage'] },
  { id: 'armor3', cat: 'armor', n: 1, c: [0, 0, 0, 6], arm: 3, d: ['Giáp pha lê: giảm 50%', 'Crystal armor: -50% damage'] },
  { id: 'armor4', cat: 'armor', n: 1, c: [0, 0, 0, 10], arm: 4, d: ['Giáp hắc ngọc: giảm 60%', 'Darkstone armor: -60% damage'] },
  { id: 'boots_f', cat: 'armor', n: 1, c: [0, 8, 0, 0], boots: 1, d: ['Không mất máu khi rơi dưới 10 khối, nhảy cao hơn', 'No fall damage under 10 blocks, higher jumps'] },
  { id: 'boots_a', cat: 'armor', n: 1, c: [0, 10, 0, 0], boots: 2, d: ['Bị hất văng ít hơn 35%', 'Take 35% less knockback'] },
  { id: 'pick0', cat: 'tools', n: 1, c: [10, 0, 0, 0], up: 'pick', d: ['Đào đá nhanh hơn · lên cấp', 'Mine stone faster · upgrades'] },
  { id: 'axe0', cat: 'tools', n: 1, c: [10, 0, 0, 0], up: 'axe', d: ['Chặt gỗ nhanh hơn · lên cấp', 'Chop wood faster · upgrades'] },
  { id: 'shears', cat: 'tools', n: 1, c: [20, 0, 0, 0], d: ['Cắt len rất nhanh (giữ lại khi chết)', 'Cuts wool fast (kept on death)'] },
  { id: 'fireball', cat: 'boom', n: 1, c: [40, 0, 0, 0], d: ['Nổ hất tung, phá len và gỗ', 'Blast knockback, breaks wool & wood'] },
  { id: 'tnt', cat: 'boom', n: 1, c: [0, 4, 0, 0], d: ['Đặt xuống, nổ sau 3 giây', 'Place it, explodes after 3 s'] },
  { id: 'bomb', cat: 'boom', n: 2, c: [0, 3, 0, 0], d: ['Ném vòng cung, nổ sau 1.5 giây', 'Lob it, 1.5 s fuse'] },
  { id: 'sticky', cat: 'boom', n: 1, c: [0, 4, 0, 0], d: ['Dính vào khối hoặc người, nổ sau 2 giây', 'Sticks to blocks or foes, 2 s fuse'] },
  { id: 'cluster', cat: 'boom', n: 1, c: [0, 0, 0, 1], d: ['Vỡ thành 5 quả bom nhỏ', 'Splits into 5 bomblets'] },
  { id: 'frostbomb', cat: 'boom', n: 1, c: [0, 5, 0, 0], d: ['Đóng băng mọi kẻ địch quanh 3,5 khối', 'Freezes every foe within 3.5 blocks'] },
  { id: 'smoke', cat: 'boom', n: 1, c: [24, 0, 0, 0], d: ['Mây khói 7 giây: che tên, làm mù kẻ địch', '7 s cloud: hides names, blinds foes'] },
  { id: 'web', cat: 'boom', n: 1, c: [0, 4, 0, 0], d: ['Giăng 5 ô tơ nhện: giữ chân kẻ địch', 'Spreads 5 webs that root foes'] },
  { id: 'flare', cat: 'boom', n: 1, c: [0, 3, 0, 0], d: ['Chớp sáng làm loá kẻ địch đang nhìn', 'Dazzles foes looking at it'] },
  { id: 'bridge', cat: 'util', n: 1, c: [0, 0, 0, 1], d: ['Ném: tự mọc cây cầu 24 khối', 'Throw: grows a 24-block bridge'] },
  { id: 'tower', cat: 'util', n: 1, c: [32, 0, 0, 0], d: ['Dựng tức thì tháp xoắn 7 tầng có lan can', 'Instantly builds a 7-high spiral tower'] },
  { id: 'wallkit', cat: 'util', n: 1, c: [24, 0, 0, 0], d: ['Dựng bức tường 5×3 trước mặt', 'Raises a 5×3 wall in front of you'] },
  { id: 'pad', cat: 'util', n: 1, c: [0, 4, 0, 0], d: ['Bước lên: bật vọt lên cao và xa', 'Step on it: launches you high & far'] },
  { id: 'raft', cat: 'util', n: 1, c: [0, 0, 0, 1], d: ['Tạo bè mây 5×5 dưới chân (cứu khi rơi)', 'Spawns a 5×5 cloud raft under you'] },
  { id: 'hook', cat: 'util', n: 1, c: [0, 5, 0, 0], d: ['Móc vào khối rồi kéo mình bay tới (6 lần)', 'Latch on and zip over (6 uses)'] },
  { id: 'blink', cat: 'util', n: 1, c: [0, 0, 0, 4], d: ['Dịch chuyển tới nơi đá rơi', 'Teleport where it lands'] },
  { id: 'recall', cat: 'util', n: 1, c: [0, 6, 0, 0], d: ['Đứng yên 2,5 s: về điểm hồi sinh (bị đánh là huỷ)', 'Stand still 2.5 s: warp home (hits cancel)'] },
  { id: 'compass', cat: 'util', n: 1, c: [20, 0, 0, 0], d: ['Cầm trên tay: chỉ hướng kẻ địch gần nhất', 'While held: points to the nearest foe'] },
  { id: 'turret', cat: 'defense', n: 1, c: [0, 0, 0, 2], d: ['Tự bắn kẻ địch trong 14 khối suốt 60 giây', 'Shoots foes within 14 blocks for 60 s'] },
  { id: 'glue', cat: 'defense', n: 2, c: [0, 3, 0, 0], d: ['Gần như vô hình: giữ chân kẻ địch 2,5 giây', 'Nearly invisible: roots a foe for 2.5 s'] },
  { id: 'golem', cat: 'defense', n: 1, c: [0, 0, 0, 3], d: ['Người đá canh gác 120 giây, đấm hất tung kẻ địch', 'Guards for 120 s, punches foes sky-high'] },
  { id: 'bug', cat: 'defense', n: 1, c: [24, 0, 0, 0], d: ['Ném: nở bọ gặm đuổi cắn kẻ địch 15 giây', 'Throw: hatches a bug that hunts foes for 15 s'] },
  { id: 'trap', cat: 'defense', n: 2, c: [0, 3, 0, 0], d: ['Gai ẩn: gây sát thương và làm chậm', 'Hidden spikes: damage & slow'] },
  { id: 'heal', cat: 'potion', n: 1, c: [0, 3, 0, 0], d: ['Hồi 8 máu', 'Restores 8 HP'] },
  { id: 'apple', cat: 'potion', n: 1, c: [0, 3, 0, 0], d: ['Hồi 4 máu + 4 máu ảo', 'Heals 4 + 4 bonus HP'] },
  { id: 'capple', cat: 'potion', n: 1, c: [0, 0, 0, 3], d: ['Hồi đầy máu + 8 máu ảo + hồi phục', 'Full heal + 8 bonus HP + regen'] },
  { id: 'regen', cat: 'potion', n: 1, c: [0, 4, 0, 0], d: ['Hồi 2 máu/giây trong 8 giây', 'Heals 2 HP/s for 8 s'] },
  { id: 'milk', cat: 'potion', n: 1, c: [0, 4, 0, 0], d: ['Xoá hiệu ứng xấu + miễn bẫy đảo 30 giây', 'Clears debuffs + immune to island traps 30 s'] },
  { id: 'strength', cat: 'potion', n: 1, c: [0, 0, 0, 1], d: ['+2 sát thương cận chiến 30 giây', '+2 melee damage for 30 s'] },
  { id: 'resist', cat: 'potion', n: 1, c: [0, 0, 0, 1], d: ['Giảm 30% sát thương nhận 25 giây', '-30% damage taken for 25 s'] },
  { id: 'speed', cat: 'potion', n: 1, c: [0, 0, 0, 1], d: ['Chạy nhanh 45 giây', 'Speed for 45 s'] },
  { id: 'jump', cat: 'potion', n: 1, c: [0, 0, 0, 1], d: ['Nhảy cao 45 giây', 'High jump for 45 s'] },
  { id: 'invis', cat: 'potion', n: 1, c: [0, 0, 0, 2], d: ['Tàng hình 30 giây', 'Invisible for 30 s'] },
];
// nâng cấp dụng cụ theo bậc: mua lại = lên cấp
export const TOOL_TIERS = { pick: [['pick0', [10, 0, 0, 0]], ['pick1', [10, 0, 0, 0]], ['pick2', [0, 3, 0, 0]], ['pick3', [0, 6, 0, 0]]], axe: [['axe0', [10, 0, 0, 0]], ['axe1', [10, 0, 0, 0]], ['axe2', [0, 3, 0, 0]], ['axe3', [0, 6, 0, 0]]] };
export const ARMOR = [
  { vi: 'Áo vải', en: 'Cloth', red: 0.1 }, { vi: 'Giáp xích', en: 'Chain', red: 0.25 }, { vi: 'Giáp sắt', en: 'Iron', red: 0.38 }, { vi: 'Giáp pha lê', en: 'Crystal', red: 0.5 }, { vi: 'Giáp hắc ngọc', en: 'Darkstone', red: 0.6 },
];
// ---- nâng cấp đội (trả bằng pha lê) ----
export const UPGRADES = [
  { id: 'sharp', vi: 'Lưỡi sắc', en: 'Sharpened blades', d: ['+1 sát thương cận chiến mỗi cấp cho cả đội', '+1 melee damage per level for your team'], cost: [4, 8], max: 2, ic: 'sw2' },
  { id: 'prot', vi: 'Giáp gia cố', en: 'Reinforced armor', d: ['Mỗi cấp giảm thêm 6% sát thương', 'Each level: -6% damage taken'], cost: [2, 4, 8, 16], max: 4, ic: 'armor' },
  { id: 'haste', vi: 'Thợ mỏ', en: 'Miner', d: ['Đào phá nhanh hơn 25%/cấp', 'Break blocks 25% faster per level'], cost: [2, 4], max: 2, ic: 'pick1' },
  { id: 'forge', vi: 'Lò rèn', en: 'Forge', d: ['Máy tạo sắt/vàng nhanh hơn; cấp 3 có ngọc', 'Faster iron/gold; level 3 adds emeralds'], cost: [2, 4, 6, 8], max: 4, ic: 'ingot_gold' },
  { id: 'pool', vi: 'Suối hồi máu', en: 'Healing spring', d: ['Hồi máu khi ở đảo nhà', 'Regenerate on your island'], cost: [1], max: 1, ic: 'heal' },
  { id: 'feather', vi: 'Lông vũ', en: 'Feather fall', d: ['Giảm sát thương rơi, nhảy cao hơn', 'Less fall damage, higher jumps'], cost: [2], max: 1, ic: 'jump' },
  { id: 'thorns', vi: 'Giáp gai', en: 'Thorn mail', d: ['Phản lại 20% sát thương cận chiến', 'Reflects 20% of melee damage'], cost: [3], max: 1, ic: 'mace' },
  { id: 'dome', vi: 'Vòm giường', en: 'Bed dome', d: ['Giường bất khả xâm phạm 90 giây (1 lần)', 'Bed is unbreakable for 90 s (once)'], cost: [3], max: 1, ic: 'shield' },
  { id: 'power', vi: 'Cung lực', en: 'Power draw', d: ['+20% sát thương tên/nỏ mỗi cấp cho cả đội', '+20% arrow & bolt damage per level for your team'], cost: [2, 4], max: 2, ic: 'bow' },
  { id: 'dragon', vi: 'Rồng hộ mệnh', en: 'Dragon buff', d: ['Khi Đột tử: đội có thêm 1 rồng', 'Sudden death: your team gets an extra dragon'], cost: [5], max: 1, ic: 'fireball' },
  { id: 'hawk', vi: 'Ưng hộ vệ', en: 'Guardian hawk', d: ['Chim ưng canh giường, mổ kẻ địch lại gần', 'A hawk guards your bed and strikes intruders'], cost: [5], max: 1, ic: 'hawk' },
];
export const TRAPS = [
  { id: 'alarm', vi: 'Chuông báo', en: 'Alarm bell', d: ['Báo động + lộ kẻ tàng hình', 'Alerts you, reveals invisible foes'] },
  { id: 'slow', vi: 'Lưới chậm', en: 'Snare net', d: ['Làm chậm và mù kẻ địch 6 giây', 'Slows & blinds the intruder for 6 s'] },
  { id: 'counter', vi: 'Phản công', en: 'Counter-strike', d: ['Cả đội được tốc độ + nhảy cao 10 giây', 'Your team gets speed & jump for 10 s'] },
  { id: 'mine', vi: 'Mìn gai', en: 'Spike mine', d: ['Gây 6 sát thương và hất ngược', 'Deals 6 damage and knocks back'] },
  { id: 'freeze', vi: 'Bẫy đóng băng', en: 'Frost snare', d: ['Đóng băng kẻ địch 2 giây rồi làm chậm', 'Freezes the intruder 2 s, then slows'] },
  { id: 'fatigue', vi: 'Mỏi tay', en: 'Heavy hands', d: ['Kẻ địch đào phá chậm 65% trong 12 giây', 'Intruder breaks blocks 65% slower for 12 s'] },
];
export const TRAP_COST = [1, 2, 4];
// hiệu ứng trạng thái: biểu tượng HUD [icon, vi, en]
export const EFF_LABELS = {
  speed: ['⚡', 'Tốc độ', 'Speed'], jump: ['🦘', 'Bật nhảy', 'Jump'], invis: ['👻', 'Tàng hình', 'Ghost'], slow: ['🐌', 'Chậm', 'Slowed'], blind: ['🌫', 'Mù', 'Blind'], boost: ['🔥', 'Phản công', 'Counter'],
  strength: ['💪', 'Sức mạnh', 'Strength'], resist: ['🪨', 'Da đá', 'Stoneskin'], regen: ['💗', 'Hồi phục', 'Regen'], burn: ['🔥', 'Bỏng', 'Burning'], venom: ['☠', 'Trúng độc', 'Poisoned'],
  trapImm: ['🥛', 'Miễn bẫy', 'Trap-proof'], recall: ['🏠', 'Hồi hương', 'Recalling'], shieldOff: ['🛡', 'Khiên hỏng', 'Shield down'],
  frozen: ['🧊', 'Đóng băng', 'Frozen'], rooted: ['🕸', 'Bị dính', 'Rooted'], sunder: ['💔', 'Vỡ giáp', 'Sundered'], fatigue: ['🥱', 'Mỏi tay', 'Heavy hands'], flash: ['✴', 'Loá mắt', 'Dazzled'],
};
// thông số đồ đặt/thiết bị
export const GEAR = { padV: 17, padF: 9, turretHp: 24, turretLife: 60, turretRange: 14, turretCd: 1.1, padHp: 8, glueHp: 4, raftLife: 10, golemHp: 40, golemLife: 120, golemR: 9, golemDmg: 4, golemCd: 1.15, webLife: 14, recallT: 2.5, domeT: 90, hawkCd: 1.8, hawkR: 10, smokeT: 7, smokeR: 3.6,
  // [tgA26] bọ gặm (nở từ trứng) và rồng Đột tử
  bugHp: 4, bugLife: 15, bugDmg: 1.5, bugCd: 0.6, bugR: 14, bugV: 5.2, dragonV: 10, dragonDmg: 4, dragonCd: 1.4, dragonFireCd: 5, dragonY: 13 };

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
  // [cmb] nhịp trận gọn hơn (mô phỏng máy đấu máy: trận đội trước đây hay kéo tới 16,5 phút): giường sụp 13:00, Đột tử 15:00, hết giờ 18:00
  { t: 0, vi: 'Bắt đầu', en: 'Start' },
  { t: 210, vi: 'Pha lê cấp II', en: 'Crystal II', ev: 'crys2' },
  { t: 360, vi: 'Ngọc lục cấp II', en: 'Emerald II', ev: 'gem2' },
  { t: 510, vi: 'Pha lê cấp III', en: 'Crystal III', ev: 'crys3' },
  { t: 660, vi: 'Ngọc lục cấp III', en: 'Emerald III', ev: 'gem3' },
  { t: 780, vi: 'Giường sụp đổ', en: 'Beds collapse', ev: 'bedsgone' },
  { t: 900, vi: 'Đột tử · Rồng xuất trận', en: 'Sudden death · Dragons', ev: 'sudden' },
  { t: 1080, vi: 'Hết giờ', en: 'Time up', ev: 'end' },
];
