// Thủ Thành – dữ liệu thuần (không DOM): tháp, quái, bản đồ, anh hùng, kỹ năng, cây nâng cấp.
// Đơn vị: ô (tile). Bản đồ 16×10 ô (xoay dọc trên điện thoại dựng đứng: hoán vị x↔y).
export const MW = 16, MH = 10;

// Loại sát thương: p vật lý, m phép, f lửa, c băng, e sét, x độc, t chuẩn (bỏ qua kháng)
export const DMG = { p: ['Vật lý', 'Physical'], m: ['Phép', 'Magic'], f: ['Lửa', 'Fire'], c: ['Băng', 'Cold'], e: ['Sét', 'Lightning'], x: ['Độc', 'Poison'], t: ['Chuẩn', 'True'] };

// Mỗi tháp: 3 cấp cơ bản (lv[0..2]) + 2 nhánh (br[0|1].lv[0..1]) = cấp 4, 5.
// Trường: cost, dmg, rate (giây/lần bắn), rng (ô), các trường riêng (splash, slow, chain…)
export const TOWERS = [
  { id: 'archer', vi: 'Tháp Cung', en: 'Archer Tower', c: '#a8743f', dt: 'p', air: true, shot: 'arrow', unlock: 0,
    d: ['Bắn nhanh, trúng cả quái bay.', 'Fast shots, hits flyers.'],
    lv: [{ cost: 70, dmg: 9, rate: 0.62, rng: 2.8 }, { cost: 100, dmg: 15, rate: 0.56, rng: 3.0 }, { cost: 150, dmg: 24, rate: 0.5, rng: 3.3 }],
    br: [{ id: 'ranger', vi: 'Ưng Xạ', en: 'Hawk Rangers', d: ['Mỗi lượt bắn 2–3 mũi tên vào nhiều quái.', 'Looses 2–3 arrows at different foes.'], lv: [{ cost: 230, dmg: 30, rate: 0.48, rng: 3.6, multi: 2 }, { cost: 280, dmg: 40, rate: 0.44, rng: 3.8, multi: 3 }] },
      { id: 'xbow', vi: 'Nỏ Liên Châu', en: 'Repeater', d: ['Liên thanh cực nhanh, xuyên giáp.', 'Rapid bolts that pierce armor.'], lv: [{ cost: 240, dmg: 21, rate: 0.24, rng: 3.3, pierce: 0.5 }, { cost: 300, dmg: 27, rate: 0.19, rng: 3.4, pierce: 0.75 }] }] },
  { id: 'cannon', vi: 'Tháp Pháo', en: 'Cannon', c: '#5b5a6e', dt: 'p', air: false, shot: 'ball', unlock: 0,
    d: ['Đạn nổ lan, chỉ bắn quái mặt đất.', 'Splash shells, ground only.'],
    lv: [{ cost: 110, dmg: 24, rate: 1.6, rng: 2.6, splash: 0.9 }, { cost: 150, dmg: 40, rate: 1.5, rng: 2.7, splash: 1.0 }, { cost: 220, dmg: 64, rate: 1.4, rng: 2.9, splash: 1.1 }],
    br: [{ id: 'bertha', vi: 'Đại Pháo', en: 'Great Bombard', d: ['Phát nổ cực lớn, làm choáng ngắn.', 'Huge blast that briefly stuns.'], lv: [{ cost: 320, dmg: 150, rate: 2.1, rng: 3.0, splash: 1.5, stun: 0.35 }, { cost: 380, dmg: 215, rate: 2.0, rng: 3.2, splash: 1.7, stun: 0.5 }] },
      { id: 'cluster', vi: 'Pháo Chùm', en: 'Cluster Battery', d: ['Đạn vỡ thành nhiều quả bom con.', 'Shells burst into bomblets.'], lv: [{ cost: 300, dmg: 70, rate: 1.6, rng: 3.0, splash: 1.0, bomblets: 4 }, { cost: 360, dmg: 90, rate: 1.5, rng: 3.2, splash: 1.1, bomblets: 6 }] }] },
  { id: 'mage', vi: 'Tháp Pháp Sư', en: 'Mage Tower', c: '#6a4fc8', dt: 'm', air: true, shot: 'orb', unlock: 0,
    d: ['Cầu phép xuyên giáp, yếu với quái kháng phép.', 'Magic ignores armor; weak vs. resist.'],
    lv: [{ cost: 100, dmg: 19, rate: 1.25, rng: 2.7 }, { cost: 140, dmg: 34, rate: 1.18, rng: 2.9 }, { cost: 200, dmg: 55, rate: 1.1, rng: 3.1 }],
    br: [{ id: 'void', vi: 'Hư Không', en: 'Void Sanctum', d: ['Có tỉ lệ xóa sổ quái thường ngay lập tức.', 'Chance to banish a non-boss foe.'], lv: [{ cost: 330, dmg: 90, rate: 1.1, rng: 3.2, banish: 0.07 }, { cost: 400, dmg: 120, rate: 1.0, rng: 3.4, banish: 0.11 }] },
      { id: 'pyre', vi: 'Hỏa Thần', en: 'Pyre Adept', d: ['Cầu lửa nổ lan và thiêu đốt.', 'Fireballs splash and burn.'], lv: [{ cost: 300, dmg: 70, rate: 1.1, rng: 3.2, splash: 0.75, burn: 22, dt: 'f' }, { cost: 370, dmg: 92, rate: 1.0, rng: 3.4, splash: 0.85, burn: 34, dt: 'f' }] }] },
  { id: 'frost', vi: 'Tháp Băng', en: 'Frost Spire', c: '#4aa8de', dt: 'c', air: true, shot: 'shard', unlock: 0,
    d: ['Làm chậm quái trong vùng nổ nhỏ.', 'Slows foes in a small burst.'],
    lv: [{ cost: 90, dmg: 6, rate: 1.0, rng: 2.4, slow: 0.35, slowT: 2, splash: 0.6 }, { cost: 130, dmg: 11, rate: 0.95, rng: 2.6, slow: 0.45, slowT: 2.2, splash: 0.65 }, { cost: 180, dmg: 17, rate: 0.9, rng: 2.8, slow: 0.55, slowT: 2.4, splash: 0.7 }],
    br: [{ id: 'blizzard', vi: 'Bão Tuyết', en: 'Blizzard', d: ['Bão quanh tháp: làm chậm mạnh và gây sát thương liên tục.', 'A storm aura that slows hard and chills.'], lv: [{ cost: 280, dmg: 26, rate: 0.5, rng: 2.6, slow: 0.6, slowT: 1, aura: true }, { cost: 340, dmg: 40, rate: 0.5, rng: 2.9, slow: 0.66, slowT: 1, aura: true }] },
      { id: 'glacier', vi: 'Hàn Băng', en: 'Glacier', d: ['Có tỉ lệ đóng băng; quái đóng băng nhận thêm 30% sát thương.', 'May freeze; frozen foes take +30% damage.'], lv: [{ cost: 300, dmg: 42, rate: 0.9, rng: 3.0, slow: 0.5, slowT: 2.4, splash: 0.7, freeze: 0.2, freezeT: 1.4 }, { cost: 360, dmg: 62, rate: 0.85, rng: 3.2, slow: 0.55, slowT: 2.6, splash: 0.8, freeze: 0.3, freezeT: 1.9 }] }] },
  { id: 'barracks', vi: 'Doanh Trại', en: 'Barracks', c: '#8a6a4a', dt: 'p', air: false, shot: 'none', unlock: 0, units: true,
    d: ['3 lính chặn đường, chạm cờ để dời điểm tập kết.', '3 soldiers block the road; move their rally flag.'],
    lv: [{ cost: 90, dmg: 5, rate: 1.0, rng: 2.4, hp: 60, armor: 0.1, n: 3 }, { cost: 130, dmg: 9, rate: 1.0, rng: 2.5, hp: 100, armor: 0.25, n: 3 }, { cost: 190, dmg: 15, rate: 1.0, rng: 2.6, hp: 160, armor: 0.4, n: 3 }],
    br: [{ id: 'knights', vi: 'Hiệp Sĩ', en: 'Iron Knights', d: ['Giáp dày, đánh mạnh.', 'Heavy armor, heavy blows.'], lv: [{ cost: 280, dmg: 26, rate: 1.0, rng: 2.6, hp: 300, armor: 0.6, n: 3 }, { cost: 340, dmg: 34, rate: 0.95, rng: 2.7, hp: 420, armor: 0.65, n: 3 }] },
      { id: 'paladin', vi: 'Thánh Kỵ', en: 'Paladins', d: ['Đòn thánh (phép), tự hồi máu cho cả đội.', 'Holy (magic) strikes, heal the squad.'], lv: [{ cost: 300, dmg: 22, rate: 1.0, rng: 2.6, hp: 240, armor: 0.45, n: 3, heal: 10, udt: 'm' }, { cost: 360, dmg: 30, rate: 0.95, rng: 2.7, hp: 320, armor: 0.5, n: 3, heal: 16, udt: 'm' }] }] },
  { id: 'storm', vi: 'Tháp Sét', en: 'Storm Coil', c: '#8d5ad6', dt: 'e', air: true, shot: 'bolt', unlock: 1,
    d: ['Tia sét nảy qua nhiều quái.', 'Lightning chains between foes.'],
    lv: [{ cost: 130, dmg: 26, rate: 1.35, rng: 2.6, chain: 3 }, { cost: 180, dmg: 40, rate: 1.25, rng: 2.8, chain: 4 }, { cost: 250, dmg: 60, rate: 1.15, rng: 3.0, chain: 5 }],
    br: [{ id: 'tempest', vi: 'Cuồng Lôi', en: 'Tempest', d: ['Sét nảy tới 8–10 quái.', 'Chains up to 8–10 foes.'], lv: [{ cost: 360, dmg: 75, rate: 1.1, rng: 3.2, chain: 8 }, { cost: 420, dmg: 95, rate: 1.0, rng: 3.4, chain: 10 }] },
      { id: 'thunder', vi: 'Lôi Trụ', en: 'Thunder Pillar', d: ['Sét đánh thẳng cực mạnh, làm choáng.', 'A massive stunning strike.'], lv: [{ cost: 380, dmg: 250, rate: 2.0, rng: 3.2, chain: 2, stun: 0.8 }, { cost: 450, dmg: 350, rate: 1.9, rng: 3.4, chain: 3, stun: 1.0 }] }] },
  { id: 'venom', vi: 'Tháp Độc', en: 'Venom Vat', c: '#5aa83a', dt: 'x', air: true, shot: 'glob', unlock: 1,
    d: ['Độc gây sát thương theo thời gian, ăn mòn giáp.', 'Poison over time and armor shred.'],
    lv: [{ cost: 100, dmg: 11, rate: 1.1, rng: 2.5, splash: 0.7, dot: 11, shred: 0.12 }, { cost: 140, dmg: 18, rate: 1.05, rng: 2.6, splash: 0.75, dot: 18, shred: 0.16 }, { cost: 190, dmg: 28, rate: 1.0, rng: 2.8, splash: 0.8, dot: 28, shred: 0.2 }],
    br: [{ id: 'bog', vi: 'Đầm Độc', en: 'Plague Bog', d: ['Để lại vũng độc trên đường.', 'Leaves a toxic pool on the road.'], lv: [{ cost: 300, dmg: 36, rate: 1.0, rng: 3.0, splash: 0.9, dot: 36, shred: 0.25, pool: 42 }, { cost: 360, dmg: 46, rate: 0.95, rng: 3.2, splash: 1.0, dot: 46, shred: 0.3, pool: 64 }] },
      { id: 'acid', vi: 'Axit Ăn Mòn', en: 'Acid Works', d: ['Ăn mòn 40–55% giáp và kháng phép.', 'Strips 40–55% armor and resist.'], lv: [{ cost: 300, dmg: 40, rate: 0.95, rng: 3.0, splash: 0.8, dot: 40, shred: 0.4 }, { cost: 360, dmg: 52, rate: 0.9, rng: 3.2, splash: 0.85, dot: 52, shred: 0.55 }] }] },
  { id: 'mortar', vi: 'Súng Cối', en: 'Mortar', c: '#6e6a4e', dt: 'p', air: false, shot: 'shell', unlock: 2,
    d: ['Tầm rất xa, nổ lớn; có tầm tối thiểu.', 'Very long range, big blasts; minimum range.'],
    lv: [{ cost: 140, dmg: 42, rate: 2.8, rng: 4.0, min: 1.4, splash: 1.2 }, { cost: 190, dmg: 68, rate: 2.7, rng: 4.4, min: 1.4, splash: 1.3 }, { cost: 260, dmg: 104, rate: 2.6, rng: 4.8, min: 1.4, splash: 1.4 }],
    br: [{ id: 'napalm', vi: 'Napalm', en: 'Napalm', d: ['Biển lửa cháy trên đường 4 giây.', 'Leaves burning ground for 4 s.'], lv: [{ cost: 380, dmg: 120, rate: 2.6, rng: 5.0, min: 1.4, splash: 1.4, fire: 55 }, { cost: 440, dmg: 150, rate: 2.5, rng: 5.2, min: 1.4, splash: 1.5, fire: 78 }] },
      { id: 'piercer', vi: 'Đạn Xuyên Giáp', en: 'Bunker Buster', d: ['Bỏ qua toàn bộ giáp.', 'Ignores all armor.'], lv: [{ cost: 360, dmg: 230, rate: 2.6, rng: 5.0, min: 1.4, splash: 1.1, pierce: 1 }, { cost: 430, dmg: 330, rate: 2.5, rng: 5.2, min: 1.4, splash: 1.2, pierce: 1 }] }] },
  { id: 'sniper', vi: 'Tháp Bắn Tỉa', en: 'Sniper Nest', c: '#3f6a5a', dt: 'p', air: true, shot: 'snipe', unlock: 3, tgt: 'strong',
    d: ['Tầm cực xa, sát thương lớn, có chí mạng.', 'Huge range and damage, can crit.'],
    lv: [{ cost: 150, dmg: 72, rate: 2.4, rng: 5.0, crit: 0.15 }, { cost: 210, dmg: 122, rate: 2.2, rng: 5.5, crit: 0.15 }, { cost: 290, dmg: 190, rate: 2.0, rng: 6.0, crit: 0.15 }],
    br: [{ id: 'marksman', vi: 'Thiện Xạ', en: 'Deadeye', d: ['Có tỉ lệ hạ gục ngay quái thường.', 'Chance to take down non-bosses outright.'], lv: [{ cost: 420, dmg: 300, rate: 1.9, rng: 6.5, crit: 0.25, exec: 0.06 }, { cost: 500, dmg: 420, rate: 1.8, rng: 7.0, crit: 0.3, exec: 0.1 }] },
      { id: 'explosive', vi: 'Đạn Nổ', en: 'Blast Rounds', d: ['Đạn nổ lan và ăn mòn giáp.', 'Rounds explode and shred armor.'], lv: [{ cost: 400, dmg: 200, rate: 1.9, rng: 6.0, crit: 0.15, splash: 1.0, shred: 0.3 }, { cost: 480, dmg: 260, rate: 1.8, rng: 6.5, crit: 0.2, splash: 1.1, shred: 0.35 }] }] },
  { id: 'flame', vi: 'Tháp Phun Lửa', en: 'Flamethrower', c: '#c8562a', dt: 'f', air: false, shot: 'cone', unlock: 4,
    d: ['Phun lửa hình nón cực mạnh ở tầm gần.', 'Short-range cone of fire.'],
    lv: [{ cost: 130, dmg: 7, rate: 0.15, rng: 1.8, burn: 10 }, { cost: 180, dmg: 11, rate: 0.15, rng: 1.9, burn: 16 }, { cost: 240, dmg: 17, rate: 0.15, rng: 2.0, burn: 24 }],
    br: [{ id: 'drake', vi: 'Hỏa Long', en: 'Dragon Maw', d: ['Phun xa hơn, đốt dữ dội.', 'Longer jet, ferocious burn.'], lv: [{ cost: 360, dmg: 27, rate: 0.15, rng: 2.3, burn: 40 }, { cost: 420, dmg: 36, rate: 0.15, rng: 2.5, burn: 55 }] },
      { id: 'azure', vi: 'Lửa Xanh', en: 'Azure Flame', d: ['Lửa chuẩn bỏ qua kháng, đốt cả quái bay.', 'True fire ignores resist, hits flyers.'], lv: [{ cost: 380, dmg: 22, rate: 0.15, rng: 2.2, burn: 30, dt: 't', air: true }, { cost: 450, dmg: 30, rate: 0.15, rng: 2.4, burn: 42, dt: 't', air: true }] }] },
  { id: 'banner', vi: 'Đài Chiến Kỳ', en: 'War Banner', c: '#d8a23a', dt: 'p', air: false, shot: 'none', unlock: 5, support: true,
    d: ['Tăng sát thương và tầm bắn cho tháp xung quanh.', 'Boosts damage and range of nearby towers.'],
    lv: [{ cost: 120, rng: 2.2, bDmg: 0.1, bRng: 0.05 }, { cost: 170, rng: 2.4, bDmg: 0.15, bRng: 0.08 }, { cost: 230, rng: 2.6, bDmg: 0.2, bRng: 0.1 }],
    br: [{ id: 'drums', vi: 'Trống Trận', en: 'War Drums', d: ['Thêm tốc độ bắn cho tháp xung quanh.', 'Adds attack speed to nearby towers.'], lv: [{ cost: 300, rng: 2.6, bDmg: 0.22, bRng: 0.1, bSpd: 0.2 }, { cost: 360, rng: 2.8, bDmg: 0.25, bRng: 0.12, bSpd: 0.3 }] },
      { id: 'treasury', vi: 'Kỳ Đài Vàng', en: 'Gilded Banner', d: ['Quái hạ trong vùng cho thêm vàng; có thu nhập mỗi đợt.', 'Extra gold from kills nearby, plus income.'], lv: [{ cost: 280, rng: 2.8, bDmg: 0.2, bRng: 0.1, bGold: 0.3, income: 25 }, { cost: 340, rng: 3.0, bDmg: 0.22, bRng: 0.12, bGold: 0.5, income: 40 }] }] }
];
export const TI = Object.fromEntries(TOWERS.map((t, i) => [t.id, i]));

// Quái. sp: ô/giây; res: kháng theo loại (âm = yếu); g vàng; l số mạng mất khi lọt; atk sát thương cận chiến lên lính
export const ENEMIES = {
  slime: { vi: 'Nhầy Xanh', en: 'Slime', hp: 40, sp: 0.95, g: 4, l: 1, atk: 3, r: 0.3, c: '#6fcf7f', res: {} },
  runner: { vi: 'Yêu Tinh Chạy', en: 'Goblin Runner', hp: 32, sp: 1.7, g: 4, l: 1, atk: 3, r: 0.27, c: '#d6b04a', res: {} },
  orc: { vi: 'Quỷ Giáp', en: 'Armored Brute', hp: 150, sp: 0.72, g: 10, l: 1, atk: 9, r: 0.36, c: '#7d8a5a', res: { p: 0.5 } },
  wolf: { vi: 'Sói Xám', en: 'Grey Wolf', hp: 58, sp: 2.0, g: 5, l: 1, atk: 5, r: 0.3, c: '#8f949e', res: {} },
  bat: { vi: 'Dơi Đêm', en: 'Night Bat', hp: 46, sp: 1.3, g: 5, l: 1, atk: 0, r: 0.28, c: '#6a4a8a', res: {}, fly: true },
  wyvern: { vi: 'Rồng Cánh', en: 'Wyvern', hp: 200, sp: 0.9, g: 16, l: 2, atk: 0, r: 0.42, c: '#4a8a7a', res: { p: 0.3 }, fly: true },
  shaman: { vi: 'Pháp Sư Quỷ', en: 'Hex Shaman', hp: 95, sp: 0.85, g: 12, l: 1, atk: 4, r: 0.3, c: '#a85ac8', res: { m: 0.5, e: 0.3 }, heal: 28 },
  mother: { vi: 'Nhầy Mẹ', en: 'Brood Slime', hp: 190, sp: 0.7, g: 9, l: 1, atk: 6, r: 0.4, c: '#4fb08a', res: {}, split: ['slimelet', 3] },
  slimelet: { vi: 'Nhầy Con', en: 'Slimelet', hp: 38, sp: 1.15, g: 2, l: 1, atk: 2, r: 0.2, c: '#8fe0a8', res: {} },
  warden: { vi: 'Lính Khiên Ma', en: 'Ward Bearer', hp: 130, sp: 0.8, g: 12, l: 1, atk: 6, r: 0.33, c: '#5a7ac8', res: { p: 0.3, m: 0.2 }, ward: 35 },
  golem: { vi: 'Người Đá', en: 'Stone Golem', hp: 620, sp: 0.5, g: 30, l: 3, atk: 20, r: 0.5, c: '#8a8070', res: { p: 0.7, m: -0.2, e: 0.2 }, noSlow: true },
  ghost: { vi: 'Bóng Ma', en: 'Wraith', hp: 95, sp: 1.1, g: 10, l: 1, atk: 5, r: 0.3, c: '#bcd8f0', res: { p: 0.65, m: -0.3 }, ghost: true },
  imp: { vi: 'Quỷ Lửa', en: 'Ember Imp', hp: 85, sp: 1.3, g: 7, l: 1, atk: 5, r: 0.27, c: '#e8603a', res: { f: 1, c: -0.5 } },
  yeti: { vi: 'Người Tuyết', en: 'Frost Troll', hp: 320, sp: 0.7, g: 18, l: 2, atk: 14, r: 0.45, c: '#d8ecf8', res: { c: 1, p: 0.2, f: -0.3 }, halfSlow: true },
  beetle: { vi: 'Bọ Nổ', en: 'Blast Beetle', hp: 105, sp: 1.0, g: 8, l: 1, atk: 6, r: 0.3, c: '#c87a3a', res: { p: 0.4 }, boom: 45 },
  mole: { vi: 'Chuột Chũi', en: 'Burrower', hp: 125, sp: 1.0, g: 9, l: 1, atk: 6, r: 0.3, c: '#9a7a5a', res: {}, burrow: true },
  knight: { vi: 'Kỵ Sĩ Đen', en: 'Dark Rider', hp: 280, sp: 1.4, g: 20, l: 2, atk: 16, r: 0.4, c: '#4a4a6a', res: { p: 0.5, m: 0.3 } },
  // Trùm
  kingslime: { vi: 'Vua Nhầy', en: 'Slime King', hp: 2400, sp: 0.42, g: 300, l: 10, atk: 30, r: 0.8, c: '#3fbf6a', res: {}, boss: true, split: ['mother', 5] },
  colossus: { vi: 'Chúa Đá', en: 'Rock Colossus', hp: 5200, sp: 0.33, g: 420, l: 15, atk: 50, r: 0.85, c: '#8a7a68', res: { p: 0.6, m: -0.1 }, boss: true, quake: true, noSlow: true },
  blackdrake: { vi: 'Hắc Long', en: 'Ashen Drake', hp: 4600, sp: 0.5, g: 500, l: 20, atk: 0, r: 0.85, c: '#4a3a4a', res: { f: 1, p: 0.3 }, boss: true, fly: true, breath: true },
  lich: { vi: 'Vu Vương', en: 'Lich Sovereign', hp: 6000, sp: 0.38, g: 600, l: 20, atk: 40, r: 0.8, c: '#6a5aa8', res: { m: 0.5, c: 0.3, x: 0.5 }, boss: true, summon: 'ghost', heal: 120 }
};

// Đường đi theo tâm ô [x, y]; điểm đầu ngoài màn (vào), điểm cuối ngoài màn (thành).
const P = (a) => a.map(([x, y]) => [x + 0.5, y + 0.5]);
export const MAPS = [
  { id: 0, vi: 'Đồng Cỏ', en: 'Meadow', th: 'meadow', waves: 12, gold: 260, paths: [P([[-1, 2], [4, 2], [4, 6], [9, 6], [9, 2], [13, 2], [13, 7], [16, 7]])], pool: ['slime', 'runner', 'orc', 'bat'], boss: 'kingslime' },
  { id: 1, vi: 'Sa Mạc', en: 'Desert', th: 'desert', waves: 15, gold: 300, paths: [P([[-1, 1], [5, 1], [5, 5], [10, 5], [10, 8], [16, 8]]), P([[-1, 8], [3, 8], [3, 5], [10, 5], [10, 8], [16, 8]])], pool: ['runner', 'wolf', 'orc', 'mole', 'beetle', 'wyvern'], boss: 'colossus' },
  { id: 2, vi: 'Xứ Tuyết', en: 'Snowland', th: 'snow', waves: 16, gold: 320, paths: [P([[-1, 4], [3, 4], [3, 1], [8, 1], [8, 8], [12, 8], [12, 4], [16, 4]])], pool: ['wolf', 'bat', 'orc', 'shaman', 'yeti', 'warden'], boss: 'colossus' },
  { id: 3, vi: 'Núi Lửa', en: 'Volcano', th: 'volcano', waves: 18, gold: 360, paths: [P([[8, -1], [8, 2], [2, 2], [2, 5], [13, 5], [13, 8], [5, 8], [5, 10]])], pool: ['imp', 'orc', 'beetle', 'wyvern', 'knight', 'golem'], boss: 'blackdrake' },
  { id: 4, vi: 'Rừng Thông', en: 'Pinewood', th: 'forest', waves: 14, gold: 280, paths: [P([[-1, 7], [3, 7], [3, 2], [7, 2], [7, 7], [11, 7], [11, 3], [16, 3]])], pool: ['slime', 'wolf', 'bat', 'shaman', 'orc', 'mother'], boss: 'kingslime' },
  { id: 5, vi: 'Đầm Lầy', en: 'Mire', th: 'swamp', waves: 16, gold: 320, paths: [P([[4, -1], [4, 3], [1, 3], [1, 7], [6, 7], [6, 4], [10, 4], [10, 8], [13, 8], [13, 2], [16, 2]])], pool: ['slime', 'mole', 'ghost', 'bat', 'shaman', 'warden', 'mother'], boss: 'lich' },
  { id: 6, vi: 'Hẻm Núi', en: 'Canyon', th: 'canyon', waves: 18, gold: 360, paths: [P([[-1, 2], [6, 2], [6, 5], [10, 5], [10, 8], [13, 8], [13, 3], [16, 3]]), P([[-1, 8], [2, 8], [2, 5], [10, 5], [10, 8], [13, 8], [13, 3], [16, 3]])], pool: ['runner', 'wolf', 'orc', 'beetle', 'warden', 'wyvern', 'knight', 'golem'], boss: 'colossus' },
  { id: 7, vi: 'Hang Pha Lê', en: 'Crystal Hollow', th: 'crystal', waves: 20, gold: 400, paths: [P([[-1, 1], [4, 1], [4, 4], [8, 4], [8, 7], [12, 7], [12, 10]]), P([[15, -1], [15, 2], [11, 2], [11, 4], [8, 4], [8, 7], [12, 7], [12, 10]])], pool: ['imp', 'wolf', 'ghost', 'shaman', 'warden', 'mother', 'wyvern', 'knight', 'yeti', 'golem'], boss: 'lich' }
];
// thứ tự chiến dịch (chỉ số MAPS) – giữ id cũ m0..m3 cho kỷ lục
export const CAMPAIGN = [0, 4, 1, 5, 2, 6, 3, 7];
export const DIFFS = [
  { id: 'easy', vi: 'Dễ', en: 'Easy', hp: 0.66, gold: 60, lives: 25, bonus: 1.2 },
  { id: 'normal', vi: 'Thường', en: 'Normal', hp: 0.9, gold: 0, lives: 20, bonus: 1 },
  { id: 'hard', vi: 'Khó', en: 'Hard', hp: 1.3, gold: -40, lives: 10, bonus: 0.6, sp: 1.08 }
];

// Anh hùng: đánh cận chiến hoặc tầm xa, 1 kỹ năng chủ động
export const HEROES = [
  { id: 'knight', vi: 'Hiệp Sĩ Bông', en: 'Sir Puff', c: '#e8536f', unlock: 0, hp: 420, dmg: 22, rate: 0.9, rng: 0.6, armor: 0.4, sp: 1.8, dt: 'p',
    sk: { id: 'whirl', vi: 'Lốc Kiếm', en: 'Blade Whirl', d: ['Xoáy kiếm gây sát thương và choáng quanh mình.', 'Spins, damaging and stunning nearby foes.'], cd: 18, dmg: 120, r: 1.4, stun: 1.5 } },
  { id: 'ranger', vi: 'Xạ Thủ Gió', en: 'Gale Ranger', c: '#3fb47a', unlock: 2, hp: 280, dmg: 28, rate: 0.7, rng: 2.8, armor: 0.15, sp: 2.2, dt: 'p', ranged: true,
    sk: { id: 'volley', vi: 'Mưa Tên', en: 'Arrow Rain', d: ['Trút mưa tên lên vùng quái đông nhất.', 'Rains arrows on the densest pack.'], cd: 16, dmg: 45, r: 1.6, hits: 6 } },
  { id: 'pyro', vi: 'Pháp Sư Lửa', en: 'Ember Sage', c: '#f29c3c', unlock: 4, hp: 300, dmg: 34, rate: 1.1, rng: 2.4, armor: 0.2, sp: 1.9, dt: 'f', ranged: true,
    sk: { id: 'nova', vi: 'Hỏa Ngục', en: 'Inferno', d: ['Vòng lửa lớn thiêu cháy quái quanh mình.', 'A ring of fire that scorches nearby foes.'], cd: 20, dmg: 160, r: 2.0, burn: 40 } }
];
// Kỹ năng chung: thiên thạch, viện binh
export const POWERS = {
  meteor: { vi: 'Thiên Thạch', en: 'Meteor', cd: 55, dmg: 110, r: 1.2, n: 3 },
  reinf: { vi: 'Viện Binh', en: 'Militia', cd: 22, hp: 70, dmg: 7, n: 2, life: 18 }
};

// Cây nâng cấp vĩnh viễn: mỗi mục 3 bậc, giá sao [1, 1, 2]
export const META_COST = [1, 1, 2];
export const META = [
  { id: 'gold', ic: 'coin', vi: 'Ngân Khố', en: 'Treasury', d: ['+30 / 60 / 100 vàng khởi đầu', '+30 / 60 / 100 starting gold'], v: [30, 60, 100] },
  { id: 'lives', ic: 'heart', vi: 'Tường Thành', en: 'Ramparts', d: ['+2 / 4 / 6 mạng', '+2 / 4 / 6 lives'], v: [2, 4, 6] },
  { id: 'eng', ic: 'hammer', vi: 'Kỹ Sư', en: 'Engineers', d: ['Xây và nâng tháp rẻ hơn 3 / 6 / 10%', 'Towers cost 3 / 6 / 10% less'], v: [0.03, 0.06, 0.1] },
  { id: 'arrow', ic: 'archer', vi: 'Cung Thuật', en: 'Archery', d: ['Cung, Bắn tỉa +8 / 16 / 25% sát thương', 'Archer, Sniper +8 / 16 / 25% damage'], v: [0.08, 0.16, 0.25], tw: ['archer', 'sniper'] },
  { id: 'powder', ic: 'cannon', vi: 'Hỏa Dược', en: 'Gunpowder', d: ['Pháo, Súng cối +8 / 16 / 25% sát thương', 'Cannon, Mortar +8 / 16 / 25% damage'], v: [0.08, 0.16, 0.25], tw: ['cannon', 'mortar'] },
  { id: 'arcane', ic: 'mage', vi: 'Phép Thuật', en: 'Arcana', d: ['Pháp sư, Sét +8 / 16 / 25% sát thương', 'Mage, Storm +8 / 16 / 25% damage'], v: [0.08, 0.16, 0.25], tw: ['mage', 'storm'] },
  { id: 'chill', ic: 'frost', vi: 'Hàn Khí', en: 'Deep Chill', d: ['Băng +10 / 20 / 30% sát thương, chậm lâu hơn', 'Frost +10 / 20 / 30% damage, longer slows'], v: [0.1, 0.2, 0.3], tw: ['frost'] },
  { id: 'alch', ic: 'venom', vi: 'Hỏa – Độc', en: 'Alchemy', d: ['Độc, Phun lửa +8 / 16 / 25% sát thương', 'Venom, Flame +8 / 16 / 25% damage'], v: [0.08, 0.16, 0.25], tw: ['venom', 'flame'] },
  { id: 'drill', ic: 'barracks', vi: 'Huấn Luyện', en: 'Drills', d: ['Lính +15 / 30 / 50% máu, hồi sinh nhanh hơn', 'Soldiers +15 / 30 / 50% HP, faster respawn'], v: [0.15, 0.3, 0.5] },
  { id: 'salvage', ic: 'coin', vi: 'Thu Hồi', en: 'Salvage', d: ['Bán tháp hoàn 65 / 72 / 80%', 'Selling refunds 65 / 72 / 80%'], v: [0.65, 0.72, 0.8] },
  { id: 'meteor', ic: 'meteor', vi: 'Thiên Thạch', en: 'Meteors', d: ['+20 / 40 / 70% sát thương, hồi nhanh hơn', '+20 / 40 / 70% damage, faster cooldown'], v: [0.2, 0.4, 0.7] },
  { id: 'militia', ic: 'reinf', vi: 'Viện Binh', en: 'Militia', d: ['+20 / 40 / 70% sức mạnh; bậc 3 thêm 1 lính', '+20 / 40 / 70% strength; rank 3 adds a soldier'], v: [0.2, 0.4, 0.7] },
  { id: 'hero', ic: 'hero', vi: 'Anh Hùng', en: 'Heroics', d: ['Anh hùng +10 / 20 / 30% máu & sát thương', 'Hero +10 / 20 / 30% HP & damage'], v: [0.1, 0.2, 0.3] }
];
export const TARGETS = [['first', 'Đầu', 'First'], ['last', 'Cuối', 'Last'], ['strong', 'Mạnh', 'Strong'], ['close', 'Gần', 'Close']];
