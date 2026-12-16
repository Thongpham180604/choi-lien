// Vực Sâu Huyền Thoại – logic thuần: chỉ số, trang bị, cường hóa, tẩy luyện, ngọc, quái, chiến đấu, chuyển sinh.
// Tất cả số ngẫu nhiên đi qua tham số rnd() để kiểm thử được.

export const VERSION = 1;
export const RARITY = [
  { id: 'common', vi: 'Thường', en: 'Common', c: '#9aa0b5', n: 0, mult: 1, dust: 1 },
  { id: 'uncommon', vi: 'Tốt', en: 'Uncommon', c: '#3fb47a', n: 1, mult: 1.08, dust: 3 },
  { id: 'rare', vi: 'Hiếm', en: 'Rare', c: '#4a8fe0', n: 2, mult: 1.18, dust: 8 },
  { id: 'epic', vi: 'Sử thi', en: 'Epic', c: '#9b59d6', n: 3, mult: 1.3, dust: 20 },
  { id: 'legendary', vi: 'Huyền thoại', en: 'Legendary', c: '#e8862a', n: 4, mult: 1.45, dust: 60 },
  { id: 'mythic', vi: 'Thần thoại', en: 'Mythic', c: '#e0435a', n: 5, mult: 1.65, dust: 160 }
];
// 8 ô trang bị: chỉ số gốc và hệ số
export const SLOTS = [
  { id: 'weapon', vi: 'Vũ khí', en: 'Weapon', icon: '🗡️', base: 'atk', k: 1 },
  { id: 'helm', vi: 'Mũ', en: 'Helm', icon: '⛑️', base: 'hp', k: 0.8 },
  { id: 'armor', vi: 'Áo giáp', en: 'Armor', icon: '🛡️', base: 'hp', k: 1.3 },
  { id: 'gloves', vi: 'Găng tay', en: 'Gloves', icon: '🧤', base: 'atk', k: 0.35 },
  { id: 'boots', vi: 'Giày', en: 'Boots', icon: '👢', base: 'def', k: 1 },
  { id: 'ring', vi: 'Nhẫn', en: 'Ring', icon: '💍', base: 'atk', k: 0.3 },
  { id: 'amulet', vi: 'Dây chuyền', en: 'Amulet', icon: '📿', base: 'hp', k: 0.6 },
  { id: 'charm', vi: 'Bùa hộ mệnh', en: 'Charm', icon: '🧿', base: 'def', k: 0.7 }
];
export const SLOT_IDX = Object.fromEntries(SLOTS.map((s, i) => [s.id, i]));
const NAMES = {
  weapon: [['Kiếm gỗ', 'Wooden sword'], ['Đoản kiếm', 'Short sword'], ['Trường kiếm', 'Long sword'], ['Rìu chiến', 'War axe'], ['Thương bạc', 'Silver spear'], ['Đại đao', 'Great blade']],
  helm: [['Mũ vải', 'Cloth cap'], ['Mũ da', 'Leather hood'], ['Mũ sắt', 'Iron helm'], ['Mũ chiến binh', 'War helm'], ['Mão rồng', 'Dragon crown'], ['Vương miện sao', 'Star crown']],
  armor: [['Áo vải', 'Cloth tunic'], ['Áo da', 'Leather vest'], ['Giáp xích', 'Chainmail'], ['Giáp tấm', 'Plate armor'], ['Giáp vảy rồng', 'Dragonscale'], ['Giáp tinh tú', 'Astral plate']],
  gloves: [['Bao tay vải', 'Cloth wraps'], ['Găng da', 'Leather gloves'], ['Găng sắt', 'Iron gauntlets'], ['Găng chiến', 'War gauntlets'], ['Móng rồng', 'Dragon claws'], ['Găng tinh vân', 'Nebula grips']],
  boots: [['Dép cỏ', 'Straw sandals'], ['Ủng da', 'Leather boots'], ['Ủng sắt', 'Iron greaves'], ['Ủng hành quân', 'March boots'], ['Ủng gió lốc', 'Gale boots'], ['Ủng thiên hà', 'Galaxy boots']],
  ring: [['Nhẫn đồng', 'Copper ring'], ['Nhẫn bạc', 'Silver ring'], ['Nhẫn vàng', 'Gold ring'], ['Nhẫn ngọc', 'Jade ring'], ['Nhẫn lửa', 'Flame band'], ['Nhẫn vĩnh hằng', 'Eternity band']],
  amulet: [['Dây gai', 'Twine'], ['Dây bạc', 'Silver chain'], ['Mặt ngọc', 'Jade pendant'], ['Mặt trăng', 'Moon locket'], ['Tim rồng', 'Dragonheart'], ['Ngôi sao rơi', 'Fallen star']],
  charm: [['Bùa giấy', 'Paper charm'], ['Bùa gỗ', 'Wood token'], ['Bùa đá', 'Stone ward'], ['Bùa bạc', 'Silver ward'], ['Bùa phượng', 'Phoenix ward'], ['Bùa thái cổ', 'Ancient ward']]
};
// Dòng chỉ số phụ: ô được phép, khoảng giá trị (flat theo đơn vị của cấp đồ, % cố định)
export const AFFIX = {
  atkFlat: { vi: 'Tấn công', en: 'Attack', unit: 'atk', r: [0.18, 0.45], slots: ['weapon', 'gloves', 'ring', 'amulet', 'helm'] },
  hpFlat: { vi: 'Máu', en: 'Life', unit: 'hp', r: [0.25, 0.6], slots: ['helm', 'armor', 'boots', 'amulet', 'charm', 'gloves'] },
  defFlat: { vi: 'Phòng thủ', en: 'Defense', unit: 'def', r: [0.3, 0.7], slots: ['helm', 'armor', 'boots', 'charm', 'gloves'] },
  atkPct: { vi: '% Tấn công', en: '% Attack', pct: true, r: [3, 8], slots: ['weapon', 'gloves', 'ring', 'amulet'] },
  hpPct: { vi: '% Máu', en: '% Life', pct: true, r: [4, 10], slots: ['helm', 'armor', 'amulet', 'charm'] },
  defPct: { vi: '% Phòng thủ', en: '% Defense', pct: true, r: [5, 12], slots: ['armor', 'boots', 'charm', 'helm'] },
  aspd: { vi: '% Tốc đánh', en: '% Attack speed', pct: true, r: [3, 7], slots: ['weapon', 'gloves', 'ring'] },
  crit: { vi: '% Chí mạng', en: '% Crit chance', pct: true, r: [2, 5], slots: ['weapon', 'gloves', 'ring', 'amulet', 'helm'] },
  critDmg: { vi: '% ST chí mạng', en: '% Crit damage', pct: true, r: [8, 20], slots: ['weapon', 'ring', 'amulet', 'gloves'] },
  lifeSteal: { vi: '% Hút máu', en: '% Life steal', pct: true, r: [1, 3], slots: ['weapon', 'ring', 'amulet'] },
  regen: { vi: '% Hồi máu/giây', en: '% Life regen/s', pct: true, r: [0.3, 1], slots: ['armor', 'helm', 'charm', 'boots'] },
  skillDmg: { vi: '% ST kỹ năng', en: '% Skill damage', pct: true, r: [6, 15], slots: ['weapon', 'helm', 'amulet', 'charm'] },
  cdr: { vi: '% Giảm hồi chiêu', en: '% Cooldown reduction', pct: true, r: [3, 6], slots: ['helm', 'amulet', 'charm', 'boots'] },
  bossDmg: { vi: '% ST lên trùm', en: '% Boss damage', pct: true, r: [5, 15], slots: ['weapon', 'gloves', 'ring', 'charm'] },
  gold: { vi: '% Vàng', en: '% Gold find', pct: true, r: [8, 20], slots: ['boots', 'charm', 'ring', 'helm'] },
  mf: { vi: '% May mắn rơi đồ', en: '% Magic find', pct: true, r: [5, 12], slots: ['boots', 'charm', 'amulet', 'ring'] }
};
export const LEGENDS = [
  { vi: 'Mỗi đòn đánh thứ 5 gây thêm 250% sát thương', en: 'Every 5th hit deals +250% damage' },
  { vi: 'Hạ quái hồi 4% máu', en: 'Kills restore 4% life' },
  { vi: 'Chém Lốc gây thêm 120% sát thương', en: 'Whirlwind deals +120% damage' },
  { vi: 'Đòn chí mạng giảm 0,3 giây hồi chiêu mọi kỹ năng', en: 'Crits cut all cooldowns by 0.3 s' },
  { vi: '+35% sát thương lên trùm', en: '+35% damage to bosses' },
  { vi: '+60% vàng và +25% may mắn rơi đồ', en: '+60% gold and +25% magic find' },
  { vi: 'Máu dưới 30%: nhận khiên bằng 30% máu (mỗi 20 giây)', en: 'Below 30% life: gain a 30% life shield (every 20 s)' },
  { vi: '+25% tốc đánh', en: '+25% attack speed' },
  { vi: 'Thiên Lôi đánh thêm 2 lần', en: 'Thunderstrike hits 2 more times' },
  { vi: '+30% phòng thủ, phản lại 25% sát thương nhận vào', en: '+30% defense, reflect 25% of damage taken' }
];
export const SETS = [
  { vi: 'Hiệp Sĩ Bình Minh', en: 'Dawn Knight', c: '#f2c14e', b2: { hpPct: 20 }, b4: { defPct: 35, shieldHeal: 1 }, d2: ['+20% máu', '+20% life'], d4: ['+35% phòng thủ; Khiên Thánh hồi 25% máu', '+35% defense; Holy Shield heals 25% life'] },
  { vi: 'Sát Thủ Bóng Đêm', en: 'Night Stalker', c: '#7b68c8', b2: { crit: 10 }, b4: { critDmg: 80, aspd: 20 }, d2: ['+10% chí mạng', '+10% crit chance'], d4: ['+80% sát thương chí mạng, +20% tốc đánh', '+80% crit damage, +20% attack speed'] },
  { vi: 'Pháp Sư Sấm Sét', en: 'Storm Caller', c: '#5bb8e8', b2: { cdr: 20 }, b4: { skillDmg: 150, thunderChain: 1 }, d2: ['-20% hồi chiêu', '-20% cooldowns'], d4: ['+150% sát thương kỹ năng, Thiên Lôi lan sang mọi quái', '+150% skill damage, Thunderstrike chains to all enemies'] }
];
export const GEMS = [
  { id: 'ruby', vi: 'Hồng ngọc', en: 'Ruby', c: '#e8536f', stat: 'atkPct', per: 2.5 },
  { id: 'sapphire', vi: 'Lam ngọc', en: 'Sapphire', c: '#4a8fe0', stat: 'hpPct', per: 3.5 },
  { id: 'topaz', vi: 'Hoàng ngọc', en: 'Topaz', c: '#f2c14e', stat: 'critDmg', per: 7 },
  { id: 'emerald', vi: 'Lục ngọc', en: 'Emerald', c: '#3fb47a', stat: 'mf', per: 5 }
];
export const SKILLS = [
  { id: 'whirl', vi: 'Chém Lốc', en: 'Whirlwind', icon: '🌀', cd: 6, dmg: 3, per: 0.25, aoe: true, d: ['Chém mọi quái quanh mình', 'Hits every enemy around you'] },
  { id: 'shield', vi: 'Khiên Thánh', en: 'Holy Shield', icon: '🛡️', cd: 16, shield: 0.3, per: 0.02, d: ['Khiên chặn sát thương 5 giây', 'A 5 s damage shield'] },
  { id: 'rage', vi: 'Cuồng Nộ', en: 'Battle Rage', icon: '🔥', cd: 20, aspd: 0.4, per: 0.03, dur: 6, d: ['Tăng tốc đánh trong 6 giây', 'Attack speed boost for 6 s'] },
  { id: 'thunder', vi: 'Thiên Lôi', en: 'Thunderstrike', icon: '⚡', cd: 24, dmg: 8, per: 0.6, d: ['Sét đánh cực mạnh vào mục tiêu', 'A huge lightning strike'] }
];
export const TALENTS = [
  { id: 'str', vi: 'Sức mạnh', en: 'Might', d: ['+6% tấn công', '+6% attack'], stat: 'atkPct', per: 6, max: 50 },
  { id: 'vit', vi: 'Sinh lực', en: 'Vitality', d: ['+6% máu', '+6% life'], stat: 'hpPct', per: 6, max: 50 },
  { id: 'iron', vi: 'Kiên cố', en: 'Ironhide', d: ['+5% phòng thủ', '+5% defense'], stat: 'defPct', per: 5, max: 50 },
  { id: 'swift', vi: 'Tốc chiến', en: 'Swiftness', d: ['+2% tốc đánh', '+2% attack speed'], stat: 'aspd', per: 2, max: 15 },
  { id: 'greed', vi: 'Tham lam', en: 'Greed', d: ['+10% vàng', '+10% gold'], stat: 'gold', per: 10, max: 30 },
  { id: 'luck', vi: 'Vận may', en: 'Fortune', d: ['+5% may mắn rơi đồ', '+5% magic find'], stat: 'mf', per: 5, max: 30 },
  { id: 'sage', vi: 'Học giả', en: 'Scholar', d: ['+10% kinh nghiệm', '+10% experience'], stat: 'xp', per: 10, max: 30 },
  { id: 'echo', vi: 'Dư âm', en: 'Echo', d: ['+8% sát thương kỹ năng', '+8% skill damage'], stat: 'skillDmg', per: 8, max: 30 }
];
export const REGIONS = [
  { vi: 'Đồng Cỏ Gió', en: 'Windy Meadow', sky: ['#bfe6ff', '#e8f6e0'], ground: '#8fd3a6', mobs: ['slime', 'bee', 'mushroom'], boss: ['Vua Nấm Độc', 'Toadstool King'] },
  { vi: 'Rừng Sương Mù', en: 'Misty Woods', sky: ['#cfe0d8', '#e6efe6'], ground: '#6fb38a', mobs: ['wolf', 'mushroom', 'bat'], boss: ['Sói Bạc Đầu Đàn', 'Silver Alpha'] },
  { vi: 'Sa Mạc Hoàng Hôn', en: 'Dusk Desert', sky: ['#ffd3a8', '#fde3c8'], ground: '#e3b878', mobs: ['scorpion', 'slime', 'skull'], boss: ['Bọ Cạp Hoàng Kim', 'Golden Scorpion'] },
  { vi: 'Hang Pha Lê', en: 'Crystal Cave', sky: ['#6b5fa8', '#a99be0'], ground: '#8a7fc4', mobs: ['bat', 'golem', 'skull'], boss: ['Người Đá Pha Lê', 'Crystal Golem'] },
  { vi: 'Núi Lửa Đỏ', en: 'Ember Peak', sky: ['#5a3a4a', '#c86a5a'], ground: '#8a4a3a', mobs: ['imp', 'golem', 'scorpion'], boss: ['Rồng Lửa Non', 'Ember Drake'] },
  { vi: 'Thành Bóng Tối', en: 'Shadow Citadel', sky: ['#2b2640', '#4a3f70'], ground: '#4a4363', mobs: ['knight', 'imp', 'skull'], boss: ['Chúa Tể Vực Sâu', 'Abyss Lord'] }
];
export const CAMPAIGN = REGIONS.length * 10; // 60 màn, màn 60 là trùm cuối
export const KILLS_PER_STAGE = 10, BOSS_TIME = 30;

// ---------- Tăng trưởng ----------
export const gScale = (i) => Math.pow(1.13, i - 1);
export const unitAt = (ilvl) => ({ atk: 3 * gScale(ilvl), hp: 22 * gScale(ilvl), def: 2.2 * gScale(ilvl) });
export const xpNeed = (L) => Math.round(18 * Math.pow(1.17, L - 1));
export function enemyAt(stage, boss) {
  const s = stage - 1, abyss = Math.max(0, stage - CAMPAIGN);
  const k = Math.pow(1.02, abyss); // vực sâu: tăng nhanh hơn
  return {
    hp: Math.round(34 * Math.pow(1.155, s) * k * (boss ? 10 : 1)),
    atk: 6.5 * Math.pow(1.142, s) * k * (boss ? 1.7 : 1),
    def: 2.5 * Math.pow(1.13, s) * k,
    aspd: boss ? 1 : 0.8,
    gold: Math.round(4 * Math.pow(1.125, s) * (boss ? 12 : 1)),
    xp: Math.round(5 * Math.pow(1.13, s) * (boss ? 10 : 1))
  };
}
export const hitDmg = (atk, def) => (atk * atk) / (atk + def);

// ---------- Sinh trang bị ----------
const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
export function rollRarity(rnd, stage, mf, boss, pity) {
  if (pity) return rnd() < (stage >= 25 ? 0.08 : 0) ? 5 : 4;
  const m = 1 + mf / 100;
  const w = [600, 260, 110 * m, 32 * m, 4.5 * m, stage >= 25 ? 0.45 * m : 0];
  if (boss) { w[0] = 0; w[1] = 0; w[2] *= 1; w[3] *= 3; w[4] *= 5; w[5] *= 5; }
  const tot = w.reduce((a, b) => a + b, 0); let r = rnd() * tot;
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; }
  return 0;
}
let uid = 1;
export function setUid(n) { uid = n; }
export function rollAffix(rnd, slot, rarity, ilvl, exclude) {
  const keys = Object.keys(AFFIX).filter((k) => AFFIX[k].slots.includes(slot) && !(exclude || []).includes(k));
  const k = pick(rnd, keys);
  return { k, v: rollValue(rnd, k, rarity, ilvl) };
}
export function rollValue(rnd, k, rarity, ilvl) {
  const A = AFFIX[k];
  const lo = rarity >= 5 ? 0.7 : 0, q = lo + rnd() * (1 - lo); // thần thoại luôn ở 30% cao nhất
  const val = A.r[0] + (A.r[1] - A.r[0]) * q;
  if (A.pct) return Math.round(val * (1 + Math.min(ilvl, 120) / 150) * RARITY[rarity].mult * 10) / 10;
  return Math.round(val * unitAt(ilvl)[A.unit] * RARITY[rarity].mult);
}
export function makeItem(rnd, opts) {
  const slot = opts.slot || pick(rnd, SLOTS).id, rarity = opts.rarity, ilvl = Math.max(1, opts.ilvl);
  const S = SLOTS[SLOT_IDX[slot]], tier = Math.min(5, Math.floor((ilvl - 1) / 12));
  const nm = NAMES[slot][tier];
  const affixes = [];
  const n = RARITY[rarity].n;
  for (let i = 0; i < n; i++) affixes.push(rollAffix(rnd, slot, rarity, ilvl, affixes.map((a) => a.k)));
  const it = { id: uid++, slot, rarity, ilvl, name: nm, base: Math.round(S.k * unitAt(ilvl)[S.base] * RARITY[rarity].mult * (0.9 + rnd() * 0.2) * 10) / 10, affixes, plus: 0, luck: 0, gems: [], sockets: rarity >= 2 ? 1 : 0, lock: false };
  if (rarity >= 4) {
    if (opts.set !== undefined) it.set = opts.set;
    else if (rnd() < 0.3 && ['weapon', 'helm', 'armor', 'gloves', 'boots', 'ring', 'amulet', 'charm'].includes(slot)) it.set = Math.floor(rnd() * SETS.length);
    else it.legend = Math.floor(rnd() * LEGENDS.length);
    if (rarity === 5) it.sockets = 2;
  }
  return it;
}
export function itemName(it, T) {
  const nm = T(it.name[0], it.name[1]);
  if (it.set !== undefined) return T(nm + ' ' + SETS[it.set].vi, SETS[it.set].en + ' ' + nm);
  if (it.legend !== undefined) return it.rarity >= 5 ? T(nm + ' Thần Thoại', 'Mythic ' + nm) : T(nm + ' Huyền Thoại', 'Legendary ' + nm);
  return nm;
}

// ---------- Cường hóa ----------
export const MAX_PLUS = 15;
export const UP_CHANCE = [1, 1, 1, 1, 1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.42, 0.35, 0.3, 0.25, 0.2];
export const plusMult = (p) => 1 + 0.06 * p + 0.002 * p * p;
export function upgradeCost(it) { return { gold: Math.round(30 * Math.pow(1.3, it.plus) * Math.pow(gScale(it.ilvl), 0.75)), dust: 2 + it.plus * 2 + it.rarity * 2 }; }
export function upgradeChance(it) { return Math.min(1, UP_CHANCE[it.plus] + it.luck); }
// Trả về 'up' | 'fail' | 'drop'. Thất bại tích lũy may mắn (+6%) cho lần sau; từ +10 trở lên thất bại tụt 1 cấp trừ khi có bùa bảo hộ.
export function tryUpgrade(it, rnd, protect) {
  if (it.plus >= MAX_PLUS) return 'max';
  if (rnd() < upgradeChance(it)) { it.plus++; it.luck = 0; return 'up'; }
  it.luck = Math.min(0.5, Math.round((it.luck + 0.06) * 100) / 100);
  if (it.plus >= 10 && !protect) { it.plus--; return 'drop'; }
  return 'fail';
}
// ---------- Tẩy luyện: không bao giờ làm hỏng đồ ----------
export const reforgeCost = (it, full) => ({ gold: Math.round(20 * Math.pow(gScale(it.ilvl), 0.75) * (full ? 3 : 1)), dust: (3 + it.rarity * 3) * (full ? 2 : 1) });
export function reforge(it, i, rnd, full) {
  const a = it.affixes[i]; if (!a) return;
  if (full) { const n = rollAffix(rnd, it.slot, it.rarity, it.ilvl, it.affixes.filter((_, j) => j !== i).map((x) => x.k)); it.affixes[i] = n; }
  else a.v = rollValue(rnd, a.k, it.rarity, it.ilvl);
}
export const salvageValue = (it) => Math.round(RARITY[it.rarity].dust * (1 + it.ilvl / 30) + it.plus * 3);
export const gemCombineCost = (lvl) => ({ gold: Math.round(50 * Math.pow(2.2, lvl)) });

// ---------- Tổng hợp chỉ số ----------
export function computeStats(st) {
  const L = st.level;
  const s = { atk: 8 + 2.5 * L, hp: 90 + 18 * L, def: 4 + 1.2 * L, aspd: 0, crit: 5, critDmg: 50, lifeSteal: 0, regen: 0.4, skillDmg: 0, cdr: 0, bossDmg: 0, gold: 0, mf: 0, xp: 0, atkPct: 0, hpPct: 0, defPct: 0, legends: new Set(), sets: {}, shieldHeal: 0, thunderChain: 0 };
  const add = (k, v) => { s[k] = (s[k] || 0) + v; };
  for (const it of Object.values(st.equip || {})) {
    if (!it) continue;
    const S = SLOTS[SLOT_IDX[it.slot]];
    add(S.base, it.base * plusMult(it.plus));
    for (const a of it.affixes) { const A = AFFIX[a.k]; if (A.pct) add(a.k, a.v); else add(A.unit, a.v * (1 + it.plus * 0.03)); }
    if (it.legend !== undefined) s.legends.add(it.legend);
    if (it.set !== undefined) s.sets[it.set] = (s.sets[it.set] || 0) + 1;
    for (const gm of it.gems || []) if (gm) { const G = GEMS.find((x) => x.id === gm.t); add(G.stat, G.per * gm.l); if (G.id === 'emerald') add('gold', G.per * gm.l); }
  }
  for (const [k, n] of Object.entries(s.sets)) { const S = SETS[k]; if (n >= 2) for (const [a, v] of Object.entries(S.b2)) add(a, v); if (n >= 4) for (const [a, v] of Object.entries(S.b4)) add(a, v); }
  for (const t of TALENTS) { const lv = (st.talents || {})[t.id] || 0; if (lv) add(t.stat, t.per * lv); }
  if (s.legends.has(7)) add('aspd', 25);
  if (s.legends.has(9)) add('defPct', 30);
  if (s.legends.has(5)) { add('gold', 60); add('mf', 25); }
  s.atk *= 1 + s.atkPct / 100; s.hp *= 1 + s.hpPct / 100; s.def *= 1 + s.defPct / 100;
  s.crit = Math.min(75, s.crit); s.cdr = Math.min(50, s.cdr); s.lifeSteal = Math.min(20, s.lifeSteal); s.regen = Math.min(5, s.regen);
  s.aspdMul = 1 + s.aspd / 100;
  s.critMul = 1 + (s.crit / 100) * (s.critDmg / 100);
  return s;
}
export function skillLevel(st, i) { return (st.skills || [1, 0, 0, 0])[i] || 0; }
// Sát thương trung bình mỗi giây lên một mục tiêu (gồm kỹ năng tự dùng)
export function dpsVs(s, st, enemy, boss) {
  const hit = hitDmg(s.atk, enemy.def) * s.critMul * (s.legends.has(0) ? 1 + 2.5 / 5 : 1);
  let dps = hit * s.aspdMul;
  const cdm = 1 - s.cdr / 100, sk = 1 + s.skillDmg / 100;
  const w = skillLevel(st, 0); if (w) dps += hitDmg(s.atk, enemy.def) * (SKILLS[0].dmg + SKILLS[0].per * w) * sk * (s.legends.has(2) ? 2.2 : 1) / (SKILLS[0].cd * cdm);
  const r = skillLevel(st, 2); if (r) dps *= 1 + (SKILLS[2].aspd + SKILLS[2].per * r) * SKILLS[2].dur / (SKILLS[2].cd * cdm) * 0.8;
  const th = skillLevel(st, 3); if (th) dps += hitDmg(s.atk, enemy.def) * (SKILLS[3].dmg + SKILLS[3].per * th) * sk * (s.legends.has(8) ? 3 : 1) / (SKILLS[3].cd * cdm);
  if (boss) dps *= (1 + s.bossDmg / 100) * (s.legends.has(4) ? 1.35 : 1);
  return dps;
}
export function takenPerSec(s, enemy) { return hitDmg(enemy.atk, s.def) * enemy.aspd * (s.legends.has(9) ? 0.95 : 1); }
// Ước lượng một màn: đánh 10 quái liên tiếp (hoặc trùm có giới hạn 30 giây)
export function simStage(s, st, stage) {
  const boss = stage % 10 === 0, e = enemyAt(stage, boss);
  const dps = dpsVs(s, st, e, boss), taken = takenPerSec(s, e);
  const sh = skillLevel(st, 1) ? s.hp * (SKILLS[1].shield + SKILLS[1].per * skillLevel(st, 1)) / (SKILLS[1].cd * (1 - s.cdr / 100)) : 0;
  const sustain = dps * s.lifeSteal / 100 + s.hp * s.regen / 100 + sh;
  const net = taken - sustain;
  const tKill = e.hp / dps, n = boss ? 1 : KILLS_PER_STAGE;
  const time = tKill * n;
  const lost = Math.max(0, net) * time;
  const win = lost < s.hp * 0.98 && (!boss || tKill <= BOSS_TIME);
  return { win, time, tKill, dps, taken, net, boss, e, margin: s.hp / Math.max(1, lost) };
}
// Điểm sức mạnh để so sánh nhanh (trọng số theo đóng góp)
export function powerOf(s) { return Math.round(s.atk * s.critMul * s.aspdMul * 4 + s.hp * 0.6 + s.def * 6); }
export function itemScore(it) {
  const st = { level: 1, equip: { x: it } }; const s = computeStats(st), b = computeStats({ level: 1, equip: {} });
  return powerOf(s) - powerOf(b) + (it.legend !== undefined ? 40 + it.ilvl * 3 : 0) + (it.set !== undefined ? 30 + it.ilvl * 2 : 0);
}
// Chuyển sinh: Hồn Tinh nhận được theo màn cao nhất
export const soulsFor = (maxStage) => (maxStage < 30 ? 0 : Math.floor(Math.pow((maxStage - 20) / 4, 1.8)));
export const talentCost = (lv) => lv + 1;
export const skillCost = (lv) => lv; // điểm kỹ năng
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
export function newState() {
  return { v: VERSION, level: 1, xp: 0, gold: 0, dust: 0, stage: 1, maxStage: 1, kills: 0, equip: {}, inv: [], skills: [1, 0, 0, 0], sp: 0, talents: {}, souls: 0, rebirths: 0, gems: {}, charms: 0, pity: 0, auto: false, farm: false, filter: 0, seen: Date.now(), stats: { kills: 0, bosses: 0, legends: 0, ups: 0, drops: 0 }, ach: {} };
}
