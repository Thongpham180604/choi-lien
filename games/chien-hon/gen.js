// Chiến Hồn – kho đồ mở rộng: sinh thêm vũ khí hệ nguyên tố và chiêu thức từ bảng hệ × kiểu chiêu.
// Mọi tên, hình và cơ chế đều của riêng game. Hàm expand() được data.js gọi một lần lúc nạp.

import { XW, XS } from './xdata.js'; // đợt 24: vũ khí đặc tính + chiêu cơ chế mới

// Hệ nguyên tố. w: hiệu ứng khi vũ khí đánh trúng · s: hiệu ứng khi chiêu đánh trúng · r: vùng bán (vũ khí)
export const ELEMS = [
  { id: 'hoa', vi: 'Hỏa', wv: 'Hỏa Diệm', en: 'Blazing', se: 'Blaze', c: '#ff7a3a', g: 'fire', r: 4, w: { burn: 2, burnDps: 7 }, s: { burn: 3, burnDps: 18 }, dv: 'Trúng thì bỏng, mất máu dần.', de: 'Hits burn over time.' },
  { id: 'bang', vi: 'Băng', wv: 'Hàn Băng', en: 'Frost', se: 'Frost', c: '#9fe3ff', g: 'ice', r: 3, w: { slow: 1.2 }, s: { slow: 2.2 }, dv: 'Trúng thì bị chậm.', de: 'Hits slow the target.' },
  { id: 'loi', vi: 'Lôi', wv: 'Lôi Điện', en: 'Storm', se: 'Thunder', c: '#f2e14e', g: 'bolt', r: 5, w: { shock: 0.15 }, s: { shock: 0.35 }, dv: 'Có khả năng giật điện làm choáng thêm.', de: 'Chance to shock and stun longer.' },
  { id: 'phong', vi: 'Phong', wv: 'Cuồng Phong', en: 'Gale', se: 'Gale', c: '#bdf2dc', g: 'wind', r: 1, w: { kb: 1.3 }, s: { kb: 1.35 }, dv: 'Đánh bật đối thủ xa hơn.', de: 'Knocks foes much farther.' },
  { id: 'tho', vi: 'Thổ', wv: 'Bàn Thạch', en: 'Stone', se: 'Stone', c: '#c9a46a', g: 'earth', r: 0, w: { guard: 1.6 }, s: { guard: 1.8 }, dv: 'Phá thủ cực mạnh.', de: 'Crushes guards.' },
  { id: 'am', vi: 'Ám', wv: 'Hắc Ám', en: 'Shadow', se: 'Shadow', c: '#8a5ad8', g: 'dark', r: 7, w: { root: 0.25 }, s: { root: 0.6 }, dv: 'Trúng thì bị trói chân một chút.', de: 'Hits briefly root the target.' },
  { id: 'quang', vi: 'Quang', wv: 'Thánh Quang', en: 'Radiant', se: 'Radiant', c: '#fff6a8', g: 'ki', r: 6, w: { crit: 0.1 }, s: { crit: 0.22 }, dv: 'Có khả năng chí mạng (x1,8 sát thương).', de: 'Chance to crit for 1.8× damage.' },
  { id: 'doc', vi: 'Độc', wv: 'Kịch Độc', en: 'Venom', se: 'Venom', c: '#7cf29a', g: 'venom', r: 2, w: { burn: 4, burnDps: 5, poison: 1 }, s: { burn: 5, burnDps: 11, poison: 1 }, dv: 'Trúng độc, mất máu lâu dài.', de: 'Poisons for a long time.' },
  { id: 'huyet', vi: 'Huyết', wv: 'Huyết Ma', en: 'Crimson', se: 'Crimson', c: '#e8536f', g: 'blood', r: 2, w: { leech: 0.07 }, s: { leech: 0.18 }, dv: 'Hút máu: hồi máu theo sát thương gây ra.', de: 'Lifesteal: heal from damage dealt.' },
  { id: 'thuy', vi: 'Thủy', wv: 'Thủy Triều', en: 'Tidal', se: 'Tidal', c: '#5ab8ff', g: 'ice', r: 6, w: { slow: 0.6, kb: 1.15 }, s: { slow: 1.2, kb: 1.15 }, dv: 'Sóng nước đẩy lùi và làm chậm.', de: 'Pushes back and slows.' }
];
export const ELEM = Object.fromEntries(ELEMS.map((e) => [e.id, e]));

// trộn màu hex
function mix(a, b, t) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a.length === 4 ? '#' + a[1] + a[1] + a[2] + a[2] + a[3] + a[3] : a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
const r50 = (v) => Math.round(v / 50) * 50;

// Kiểu chiêu dùng chung cho mọi hệ (hình vẽ tô theo màu hệ)
const FORMS = [
  { id: 'cau', vi: 'Cầu', en: 'Orb', icon: '●', t: 'proj', cost: 30, cd: 6, cast: 0.3, price: 450, p: { k: 'kiball', spd: 1000, dmg: 96, r: 18, life: 1.1, kb: [260, -90] }, dv: 'Phóng một quả cầu', de: 'Hurl a single' },
  { id: 'lien', vi: 'Liên Hoàn Đạn', en: 'Barrage', icon: '⁘', t: 'proj', cost: 35, cd: 7, cast: 0.2, price: 550, p: { k: 'kiball', spd: 1150, dmg: 20, r: 10, n: 8, gap: 0.07, spread: 0.16, life: 0.9, kb: [80, -20] }, dv: 'Bắn liên tục tám viên đạn', de: 'Rapid-fire eight shots of' },
  { id: 'luan', vi: 'Phi Luân', en: 'Disc', icon: '◍', t: 'proj', cost: 30, cd: 6, cast: 0.35, price: 600, p: { k: 'disc', spd: 900, dmg: 88, r: 22, life: 1.4, pierce: 1, kb: [180, -60] }, dv: 'Ném đĩa xoay xuyên thấu bằng năng lượng', de: 'Throw a piercing spinning disc of' },
  { id: 'tram', vi: 'Nguyệt Trảm', en: 'Crescent', icon: '☾', t: 'proj', cost: 40, cd: 7, cast: 0.35, price: 750, p: { k: 'crescent', spd: 1050, dmg: 118, w: 40, h: 150, life: 0.9, pierce: 1, kb: [420, -160] }, dv: 'Vung tay phóng vầng trăng khí', de: 'Slash out a crescent wave of' },
  { id: 'chuong', vi: 'Thần Chưởng', en: 'Cannon', icon: '≋', t: 'beam', cost: 45, cd: 8, cast: 0.55, price: 900, p: { dmg: 27, w: 48, dur: 0.95 }, dv: 'Tụ khí rồi phóng luồng chưởng dài', de: 'Charge and fire a long beam of' },
  { id: 'xung', vi: 'Xung Kích', en: 'Rush', icon: '➹', t: 'dash', cost: 35, cd: 6, cast: 0.3, price: 650, p: { dmg: 165, spd: 980, dur: 0.42, r: 26, kb: [760, -320], k: 'orb' }, dv: 'Bọc thân trong khối cầu rồi lao thẳng tới bằng', de: 'Wrap yourself in a sphere and charge forward with' },
  { id: 'tru', vi: 'Thiên Trụ', en: 'Pillar', icon: '⇓', t: 'strike', cost: 40, cd: 8, cast: 0.35, price: 800, p: { k: 'bolt', delay: 0.5, w: 80, dmg: 185, stun: 0.8, down: 1 }, dv: 'Gọi cột năng lượng từ trời giáng xuống chỗ đối thủ, hệ', de: 'Call down a pillar from the sky onto your foe, made of' },
  { id: 'vu', vi: 'Vũ', en: 'Rain', icon: '⇊', t: 'rain', cost: 50, cd: 11, cast: 0.45, price: 1000, p: { k: 'kiball', r: 16, n: 12, gap: 0.08, dmg: 34, spread: 300 }, dv: 'Trút mưa đạn xuống quanh đối thủ, hệ', de: 'Rain down shots around your foe, made of' },
  { id: 'bao', vi: 'Bộc Phá', en: 'Burst', icon: '✹', t: 'wave', cost: 40, cd: 10, cast: 0.35, price: 750, p: { r: 360, dmg: 76, stun: 0.7, kb: [520, -280] }, dv: 'Bùng nổ quanh thân, hất văng mọi kẻ địch gần đó bằng', de: 'Explode around you, blasting away nearby foes with' },
  { id: 'loc', vi: 'Toàn Phong', en: 'Cyclone', icon: '๑', t: 'proj', cost: 35, cd: 7, cast: 0.35, price: 650, p: { k: 'tornado', spd: 380, w: 70, h: 170, dmg: 26, life: 2.2, multi: 0.2, lift: 1 }, dv: 'Tạo cơn lốc trôi tới, cuốn đối thủ lên, hệ', de: 'Send a cyclone that lifts foes, made of' },
  { id: 'long', vi: 'Long Quyển', en: 'Dragon', icon: '♨', t: 'dragon', cost: 55, cd: 12, cast: 0.5, price: 1100, p: { dmg: 145, tint: 1 }, dv: 'Gọi rồng lượn sóng lao tới xuyên qua đối thủ, hệ', de: 'Summon a winding dragon that pierces through, made of' },
  { id: 'tien', vi: 'Thần Tiễn', en: 'Arrow', icon: '➶', t: 'proj', cost: 25, cd: 4, cast: 0.15, price: 500, p: { k: 'kiball', spd: 1700, dmg: 64, r: 8, life: 0.8, pierce: 1, kb: [200, -40] }, dv: 'Bắn mũi tên năng lượng cực nhanh, xuyên qua', de: 'Loose a lightning-fast piercing arrow of' },
  { id: 'liet', vi: 'Liệt Đạn', en: 'Blast', icon: '✺', t: 'proj', cost: 45, cd: 9, cast: 0.4, price: 850, p: { k: 'kiball', spd: 950, dmg: 110, r: 22, life: 1.2, boom: 95, kb: [420, -300] }, dv: 'Phóng khối năng lượng nổ tung khi chạm, hệ', de: 'Launch an exploding bolt of' },
  { id: 'thien', vi: 'Thiên Cầu', en: 'Star', icon: '☀', t: 'meteor', cost: 85, cd: 25, cast: 0.8, price: 2000, ult: 1, p: { dmg: 330, boom: 230, r: 60, k: 'spirit', fall: 1.2, kb: [760, -760], tint: 1 }, dv: 'Tụ năng lượng thành quả cầu khổng lồ rồi giáng xuống, hệ', de: 'Gather a giant sphere and slam it down, made of' }
];


// Vũ khí gốc mới (mỗi món là loại riêng, kế thừa khung đòn của một vũ khí mẫu rồi chỉnh thông số, hình dáng)
// [id, vi, en, mẫu, nhóm, vùng, giá, chỉnh, mô tả vi, mô tả en]
const NEWW = [
  // Võ tay
  ['spikek', 'Quyền Sáo Gai', 'Spiked Knuckles', 'gaunt', 'hand', 2, 600, { dmg: 1.13, spd: 1.25, draw: { c: '#c9a46a' } }, 'Đấm nhanh hơn găng sắt, gai cắm sâu.', 'Faster than gauntlets, with biting spikes.'],
  ['hookc', 'Thiết Trảo Móc', 'Hook Claws', 'claws', 'hand', 3, 800, { dmg: 0.75, reach: 66, chain: ['slash', 'slash2', 'slash', 'lash'], draw: { c: '#8a93a8' } }, 'Vuốt dài có móc, đòn cuối kéo giật.', 'Long hooked claws with a yanking finisher.'],
  ['stoneg', 'Găng Đá Tảng', 'Boulder Fists', 'gaunt', 'hand', 5, 1100, { dmg: 1.6, spd: 0.9, wt: 0.8, chain: ['jab', 'smash'], heavy: 'slam', draw: { c: '#7a6a5a' } }, 'Hai nắm đấm đá: chậm nhưng mỗi cú như búa.', 'Stone fists: slow, but every punch lands like a hammer.'],
  ['eagle', 'Vuốt Ưng', 'Eagle Talons', 'claws', 'hand', 6, 1000, { dmg: 0.74, spd: 1.65, chain: ['slash', 'slash2', 'slash', 'slash2', 'slash', 'uppercut'], draw: { c: '#f2c14e' } }, 'Combo 6 đòn cực nhanh.', 'A blistering six-hit combo.'],
  ['bracer', 'Hộ Uyển Thép', 'Steel Bracers', 'tonfa', 'hand', 2, 550, { block: 0.7, dmg: 0.84, draw: { c: '#8a93a8' } }, 'Đỡ đòn rất chắc (giảm 70% sát thương khi đỡ).', 'Rock-solid blocking (70% less chip damage).'],
  ['sansetsu', 'Côn Tam Khúc', 'Three-Section Staff', 'nunchaku', 'hand', 5, 950, { reach: 96, spd: 1.3, dmg: 0.68, chain: ['slash', 'spin', 'slash2', 'spin'], draw: { len: 44, w: 7, c: '#8a6440' } }, 'Dài hơn côn nhị khúc, quét vòng rộng.', 'Longer than nunchaku, with wide sweeps.'],
  ['tekko', 'Thủ Đao', 'Push Daggers', 'katar', 'hand', 3, 700, { dmg: 0.91, spd: 1.45, draw: { c: '#dfe6f2' } }, 'Dao đẩy cầm ngang, đâm liên hồi.', 'Fist-held push daggers for rapid stabs.'],
  // Kiếm và dao
  ['shortsw', 'Đoản Kiếm', 'Short Sword', 'sword', 'blade', 0, 200, { reach: 74, spd: 1.2, dmg: 0.88, draw: { len: 54 } }, 'Ngắn, nhanh, dễ làm quen.', 'Short, quick and easy to learn.'],
  ['broad', 'Kiếm Bản Rộng', 'Broadsword', 'sword', 'blade', 2, 650, { reach: 92, spd: 0.95, dmg: 0.94, wt: 0.5, draw: { len: 76, w: 11 } }, 'Lưỡi to bản, chém nặng tay.', 'A wide blade that hits hard.'],
  ['machete', 'Mã Tấu', 'Machete', 'cleaver', 'blade', 1, 400, { reach: 80, spd: 1.1, dmg: 1.09, wt: 0.4, draw: { len: 64, w: 14, c: '#c9d0de' } }, 'Phát quang bụi rậm, phát luôn đối thủ.', 'Clears jungle and opponents alike.'],
  ['scim', 'Loan Đao', 'Scimitar', 'katana', 'blade', 4, 850, { reach: 90, spd: 1.15, dmg: 0.77, draw: { len: 74, w: 7, curve: 2 } }, 'Lưỡi cong sâu, chém lướt.', 'A deeply curved slicing blade.'],
  ['longsw', 'Trường Kiếm', 'Longsword', 'sword', 'blade', 3, 800, { reach: 108, spd: 0.95, dmg: 0.88, wt: 0.5, chain: ['slash', 'slash2', 'thrust', 'spin'], draw: { len: 96, w: 6 } }, 'Tầm xa, combo 4 đòn có xoay người.', 'Long reach with a four-hit spinning combo.'],
  ['bamboo', 'Kiếm Tre', 'Bamboo Sword', 'sword', 'blade', 1, 150, { reach: 90, spd: 1.3, dmg: 0.83, wt: 0.1, draw: { len: 78, w: 5, c: '#c9b26a' } }, 'Kiếm tập nhẹ hều, đánh nhanh.', 'A featherweight training sword.'],
  ['dragonc', 'Đồ Long Đao', 'Dragon Cleaver', 'great', 'blade', 7, 1900, { reach: 132, spd: 0.68, dmg: 1.24, wt: 1, draw: { len: 118, w: 18, c: '#b8bfcc' } }, 'Đao khổng lồ, mỗi nhát quét sạch phía trước.', 'A colossal blade that sweeps all before it.'],
  ['serrate', 'Kiếm Răng Cưa', 'Serrated Blade', 'sawblade', 'blade', 4, 1000, { spd: 1, dmg: 1.03, chain: ['saw', 'slash2', 'thrust'], draw: { len: 66, w: 12, c: '#9aa0b0' } }, 'Răng cưa nghiến nhiều nhát nhỏ.', 'Teeth that grind in many small cuts.'],
  ['willow', 'Liễu Diệp Đao', 'Willow-Leaf Saber', 'katana', 'blade', 2, 600, { reach: 86, spd: 1.25, dmg: 0.75, draw: { len: 70, w: 6, curve: 1, c: '#e8ecf6' } }, 'Đao lá liễu mỏng nhẹ.', 'A slim, light willow-leaf saber.'],
  ['peach', 'Kiếm Gỗ Đào', 'Peachwood Sword', 'sword', 'blade', 6, 700, { spd: 1.15, dmg: 0.87, draw: { c: '#d89a7a' } }, 'Kiếm gỗ trừ tà của thầy pháp.', 'An exorcist’s peachwood sword.'],
  ['crystal', 'Kiếm Pha Lê', 'Crystal Sword', 'sword', 'blade', 7, 1500, { spd: 1.15, dmg: 0.84, draw: { len: 80, w: 7, c: '#bfe8ff' } }, 'Trong suốt, sắc và nhẹ.', 'Clear, sharp and light.'],
  ['kukri', 'Dao Quắm', 'Kukri', 'dagger', 'blade', 4, 450, { reach: 66, dmg: 0.78, spd: 1.35, draw: { len: 38, w: 9, curve: 2 } }, 'Dao quắm cong, cận chiến hung hãn.', 'A curved knife for savage close combat.'],
  ['twinsw', 'Song Kiếm Ngắn', 'Twin Shortswords', 'twin', 'blade', 4, 900, { reach: 76, dmg: 0.69, draw: { len: 56 } }, 'Hai kiếm ngắn, dài tay hơn song đao.', 'Two shortswords with more reach than twin blades.'],
  ['nodachi', 'Đại Thái Đao', 'Field Katana', 'katana', 'blade', 5, 1300, { reach: 118, spd: 1, dmg: 0.73, wt: 0.5, draw: { len: 104, w: 5 } }, 'Thái đao cực dài, chém từ xa.', 'An extra-long katana that cuts from afar.'],
  ['lightsab', 'Song Kiếm Quang Tử', 'Twin Photon Sabers', 'energy', 'blade', 7, 2200, { reach: 84, spd: 1.45, dmg: 0.71, chain: ['slash', 'slash2', 'slash', 'spin', 'thrust'], draw: { twin: 1, len: 64, c: '#ff5a8a' } }, 'Hai lưỡi năng lượng, combo 5 đòn.', 'Two energy blades with a five-hit combo.'],
  // Cán dài
  ['lance', 'Thương Bạc', 'Silver Lance', 'spear', 'pole', 3, 750, { reach: 148, dmg: 0.64, spd: 0.95, draw: { c: '#9aa6c0' } }, 'Thương dài nhất, đâm lao tới.', 'The longest lance, with charging thrusts.'],
  ['longstaff', 'Trường Côn', 'Long Staff', 'staff', 'pole', 1, 350, { reach: 128, dmg: 0.54, draw: { len: 134, c: '#8a6440' } }, 'Côn dài quét vòng.', 'A long sweeping staff.'],
  ['ji', 'Phương Thiên Kích', 'Crescent Halberd', 'halberd', 'pole', 6, 1500, { reach: 146, dmg: 0.85, spd: 0.82, draw: { len: 138, c: '#7a1a2a' } }, 'Kích hai lưỡi trăng, uy lực lớn.', 'A twin-crescent halberd of great power.'],
  ['serpent', 'Xà Mâu', 'Serpent Spear', 'spear', 'pole', 4, 950, { reach: 140, dmg: 0.67, chain: ['thrust', 'rapid', 'thrust', 'spin'], draw: { c: '#3a5a3a', tip: 'spear' } }, 'Mũi giáo uốn như rắn, đâm liên hoàn.', 'A snake-tongued spear for chained thrusts.'],
  ['magestaff', 'Pháp Trượng', 'Mage Staff', 'staff', 'pole', 6, 900, { reach: 110, dmg: 0.64, chain: ['thrust', 'slash', 'spin'], heavy: 'smash', draw: { c: '#6c58bf', tip: 'mace' } }, 'Gậy phép đầu cầu, hồi khí cho chiêu.', 'An orb-topped staff for spellcasters.'],
  ['harpoon', 'Lao Móc', 'Harpoon', 'trident', 'pole', 6, 800, { reach: 136, dmg: 0.81, draw: { c: '#5a7a8a', tip: 'spear' } }, 'Lao săn cá voi, đâm xuyên.', 'A whaling harpoon that skewers.'],
  ['dscythe', 'Song Liêm', 'Twin Scythe', 'scythe', 'pole', 7, 1700, { reach: 120, dmg: 0.73, spd: 1, chain: ['spin', 'slash', 'spin', 'spin'], draw: { both: 1, c: '#2a1a3a' } }, 'Lưỡi hái hai đầu, xoay như cối xay gió.', 'A double-ended scythe that whirls like a windmill.'],
  ['leather', 'Roi Da', 'Leather Whip', 'whip', 'pole', 2, 350, { reach: 170, dmg: 0.53, spd: 1.15, draw: { c: '#8a5a3a' } }, 'Roi da nhanh, quất xa.', 'A quick, long leather whip.'],
  ['ironchain', 'Xích Sắt', 'Iron Chain', 'whip', 'pole', 5, 850, { reach: 160, dmg: 0.7, spd: 0.9, wt: 0.4, draw: { c: '#8a93a8' } }, 'Xích sắt nặng, quất là văng.', 'A heavy iron chain that sends foes flying.'],
  ['oar', 'Mái Chèo', 'Oar', 'bat', 'pole', 6, 300, { reach: 108, dmg: 0.9, spd: 0.95, draw: { len: 98, c: '#a07a50' } }, 'Mái chèo của dân chài, vụt rất xa.', 'A fisher’s oar with a long, heavy swing.'],
  ['broom', 'Chổi Thần', 'Witch Broom', 'staff', 'pole', 2, 250, { dmg: 0.57, spd: 1.2, draw: { c: '#c9a46a' } }, 'Cây chổi quét sạch kẻ thù.', 'Sweeps foes away.'],
  // Vũ khí nặng
  ['daxe', 'Rìu Hai Lưỡi', 'Double Axe', 'axe', 'heavy', 4, 900, { dmg: 1.16, spd: 0.85, wt: 0.8, draw: { len: 80, c: '#5a4636' } }, 'Rìu hai lưỡi, chém nặng.', 'A double-bladed axe with heavy chops.'],
  ['forge', 'Búa Rèn', 'Forge Hammer', 'hammer', 'heavy', 4, 800, { dmg: 1.04, spd: 0.8, draw: { len: 72, c: '#3a3a44' } }, 'Búa thợ rèn, nhanh hơn búa tạ.', 'A smith’s hammer, quicker than a warhammer.'],
  ['mstar', 'Chùy Sao Băng', 'Morning Star', 'mace', 'heavy', 5, 950, { dmg: 1.29, spd: 0.88, chain: ['slash', 'smash', 'slash2', 'smash'], draw: { len: 70, c: '#5a5470' } }, 'Chùy gai tròn, combo đập liên tục.', 'A spiked ball with relentless smashes.'],
  ['pillar', 'Cột Đá', 'Stone Pillar', 'bat', 'heavy', 3, 1100, { reach: 112, dmg: 2.46, spd: 0.6, wt: 1, chain: ['smash', 'slam'], heavy: 'slam', draw: { len: 100, c: '#8a8a8a' } }, 'Nhổ cả cột đá lên làm vũ khí.', 'Rip up a stone pillar and swing it.'],
  ['club', 'Gậy Gai', 'Spiked Club', 'bat', 'heavy', 2, 400, { dmg: 1.17, spd: 0.98, draw: { c: '#7a5a3a' } }, 'Gậy gỗ đóng đinh.', 'A wooden club studded with nails.'],
  ['pipe', 'Ống Thép', 'Steel Pipe', 'bat', 'heavy', 2, 200, { dmg: 1, spd: 1.08, draw: { len: 80, c: '#8a93a8' } }, 'Vũ khí đường phố.', 'A back-alley brawler’s favourite.'],
  ['wrench', 'Cờ Lê Khổng Lồ', 'Giant Wrench', 'hammer', 'heavy', 5, 850, { dmg: 1.09, spd: 0.85, draw: { len: 70, c: '#9aa0b0' } }, 'Cờ lê của thợ máy, gõ là móp.', 'A mechanic’s wrench that dents whatever it hits.'],
  ['pick', 'Cuốc Chim', 'Pickaxe', 'axe', 'heavy', 3, 600, { dmg: 1.11, reach: 92, chain: ['slash', 'smash'], draw: { c: '#6b4f3a', tip: 'axe' } }, 'Cuốc của thợ mỏ, bổ xuyên giáp.', 'A miner’s pick that cracks armor.'],
  ['tetsubo', 'Thiết Bổng', 'Iron Kanabo', 'hammer', 'heavy', 6, 1400, { reach: 110, dmg: 1.69, spd: 0.66, draw: { len: 96, c: '#2a2a34', tip: 'mace' } }, 'Bổng sắt của quỷ, đập là nát.', 'An ogre’s iron club.'],
  // Khiên và quạt
  ['tower', 'Khiên Tháp', 'Tower Shield', 'sshield', 'shield', 5, 1100, { block: 0.95, spd: 0.85, dmg: 1.21, wt: 0.9, draw: { c: '#9aa0b0' } }, 'Đỡ gần như mọi đòn (giảm 95% khi đỡ).', 'Blocks nearly everything (95% less when guarding).'],
  ['axeshield', 'Rìu Và Khiên Tròn', 'Axe & Round Shield', 'sshield', 'shield', 3, 900, { dmg: 0.96, block: 0.7, draw: { len: 58, c: '#c9a46a' } }, 'Rìu ngắn kèm khiên gỗ.', 'A hand axe with a wooden buckler.'],
  ['ironfan', 'Quạt Sắt', 'Iron Fan', 'fan', 'shield', 4, 950, { dmg: 0.88, block: 0.6, spd: 1.2, draw: { c: '#5a5470' } }, 'Quạt nan sắt, vừa đỡ vừa chém.', 'An iron-ribbed fan that blocks and cuts.'],
  ['umbrella', 'Ô Chiến', 'Battle Umbrella', 'fan', 'shield', 2, 500, { dmg: 0.75, block: 0.55, reach: 88, draw: { c: '#5ad8ff' } }, 'Chiếc ô bung ra làm khiên.', 'An umbrella that opens into a shield.'],
  ['spikesh', 'Khiên Gai', 'Spiked Shield', 'sshield', 'shield', 6, 1200, { dmg: 0.98, block: 0.75, chain: ['bash', 'slash', 'bash'], draw: { c: '#7a3a3a' } }, 'Đỡ xong đập khiên gai vào mặt.', 'Block, then smash with spikes.'],
  // Súng và phóng
  ['hunter', 'Súng Săn', 'Hunting Rifle', 'rifle', 'gun', 1, 600, { fire: { dmg: 76, rate: 1, mag: 5, reload: 1.5 }, draw: { c: '#6b4f3a' } }, 'Súng trường săn bắn, chính xác.', 'An accurate hunting rifle.'],
  ['dbarrel', 'Súng Hai Nòng', 'Double-Barrel', 'shotgun', 'gun', 3, 900, { fire: { n: 9, rate: 0.55, mag: 2, reload: 1.4, dmg: 19 }, draw: { c: '#3a3a44' } }, 'Hai phát liền cực mạnh rồi nạp.', 'Two devastating blasts, then reload.'],
  ['assault', 'Súng Trường Tự Động', 'Assault Rifle', 'smg', 'gun', 5, 1300, { fire: { rate: 0.11, dmg: 29, spread: 0.05, mag: 30, reload: 1.6 }, draw: { len: 48, c: '#3d4a3a' } }, 'Bắn loạt ổn định, tầm xa.', 'Steady full-auto fire at range.'],
  ['laser', 'Súng Laser', 'Laser Rifle', 'rifle', 'gun', 7, 1800, { fire: { p: 'rail', rate: 0.25, dmg: 59, mag: 12, reload: 1.3, pierce: 1 }, draw: { c: '#5ad8ff', coil: 1 } }, 'Tia laser xuyên thấu bắn nhanh.', 'Fast piercing laser shots.'],
  ['watergun', 'Súng Nước Áp Lực', 'Pressure Water Gun', 'freeze', 'gun', 6, 600, { fire: { dmg: 25, slow: 0.8, kb: 140 }, draw: { c: '#5ab8ff' } }, 'Phun nước làm chậm và đẩy lùi.', 'Sprays water that slows and pushes back.'],
  ['nailgun', 'Súng Bắn Đinh', 'Nail Gun', 'smg', 'gun', 4, 700, { fire: { rate: 0.12, dmg: 33, spread: 0.04, mag: 40, p: 'kunai' }, draw: { c: '#f2c14e' } }, 'Bắn đinh liên tục.', 'A rapid stream of nails.'],
  ['sling', 'Ná Cao Su', 'Slingshot', 'bow', 'gun', 0, 150, { fire: { dmg: 68, rate: 0.45, p: 'pellet', grav: 600, spd: 1000 }, draw: { c: '#c97a3a' } }, 'Ná bắn đá của trẻ trâu.', 'A kid’s pebble slingshot.'],
  ['darts', 'Phi Châm', 'Needle Darts', 'kunai', 'gun', 2, 450, { fire: { dmg: 32, rate: 0.14, n: 1 } }, 'Phi châm nhỏ, bắn cực nhanh.', 'Tiny needles thrown very fast.'],
  ['handcan', 'Đại Bác Tay', 'Hand Cannon', 'bazooka', 'gun', 6, 1600, { fire: { dmg: 172, boom: 120, rate: 1.9, p: 'grenade', grav: 400, spd: 900 }, draw: { c: '#3a3a44' } }, 'Đại bác cầm tay, nổ cực lớn.', 'A handheld cannon with a huge blast.'],
  ['firework', 'Pháo Hoa Liên Thanh', 'Firework Launcher', 'grenade', 'gun', 6, 1100, { fire: { n: 3, spread: 0.18, dmg: 68, boom: 60, rate: 1.2, mag: 6 }, draw: { c: '#e8536f' } }, 'Bắn chùm pháo hoa nổ lốp bốp.', 'Fires bursting clusters of fireworks.'],
  ['longbow', 'Trường Cung', 'Longbow', 'bow', 'gun', 3, 700, { fire: { dmg: 76, rate: 0.85, spd: 1500, pierce: 1 }, draw: { len: 74, c: '#6b4f3a' } }, 'Cung dài, mũi tên xuyên thấu.', 'A longbow whose arrows pierce through.'],
  ['javelin', 'Lao Phóng', 'Javelins', 'kunai', 'gun', 5, 800, { fire: { dmg: 67, rate: 0.9, spd: 1200, grav: 380, pierce: 1, kb: 300 } }, 'Phóng lao nặng, xuyên và đẩy lùi.', 'Heavy javelins that pierce and knock back.'],
  ['taxes', 'Rìu Ném', 'Throwing Axes', 'boomer', 'gun', 4, 750, { fire: { dmg: 76, rate: 0.8, back: 0, pierce: 0, grav: 700, spd: 1000 } }, 'Ném rìu xoay vòng, rơi theo đường cong.', 'Spinning axes thrown in an arc.'],
  ['chakram', 'Vòng Phi Đao', 'Chakram', 'boomer', 'gun', 7, 1200, { fire: { dmg: 52, rate: 0.55, spd: 1100 } }, 'Vòng thép bay đi rồi quay về.', 'A steel ring that flies out and returns.'],
  ['sonic', 'Súng Sóng Âm', 'Sonic Blaster', 'plasma', 'gun', 5, 1300, { fire: { dmg: 59, rate: 0.27, kb: 420, p: 'frost', spd: 1100 }, draw: { c: '#bdf2dc' } }, 'Sóng âm đẩy văng đối thủ.', 'Sound waves that blast foes back.'],
  // ---- đợt 3: thêm nhiều loại vũ khí thật ----
  // Võ tay
  ['brassk', 'Quyền Đồng', 'Brass Knuckles', 'gaunt', 'hand', 0, 250, { dmg: 1.1, spd: 1.3, draw: { c: '#d8a84e' } }, 'Nắm đấm đồng rẻ tiền mà đau.', 'Cheap brass that still hurts.'],
  ['tigerc', 'Hổ Trảo', 'Tiger Claws', 'claws', 'hand', 2, 650, { dmg: 0.69, spd: 1.35, on: { burn: 2, burnDps: 7 }, draw: { c: '#f29a3a' } }, 'Vuốt hổ cào rách, vết thương rỉ máu.', 'Tiger claws that leave bleeding gashes.'],
  ['mantis', 'Bọ Ngựa Song Liêm', 'Mantis Hooks', 'claws', 'hand', 4, 900, { dmg: 0.72, reach: 70, spd: 1.5, chain: ['slash', 'slash2', 'slash', 'slash2', 'lash'], draw: { c: '#7cc86a' } }, 'Hai lưỡi móc như càng bọ ngựa.', 'Hooked blades like a mantis’s arms.'],
  ['bagh', 'Vuốt Thép Ẩn', 'Hidden Tiger Claw', 'katar', 'hand', 5, 950, { dmg: 0.78, spd: 1.55, on: { crit: 0.12 }, draw: { c: '#9aa0b0' } }, 'Vuốt giấu trong lòng bàn tay, hay chí mạng.', 'Palm-hidden claws with frequent crits.'],
  ['pyrog', 'Găng Hỏa Tiễn', 'Rocket Gauntlet', 'gaunt', 'hand', 6, 1500, { dmg: 1.3, spd: 1, wt: 0.5, on: { kb: 1.35 }, heavy: 'smash', draw: { c: '#e8536f' } }, 'Khuỷu tay gắn động cơ, đấm bay người.', 'An elbow thruster that launches foes.'],
  ['chainf', 'Quyền Xích', 'Chain Fist', 'nunchaku', 'hand', 3, 700, { reach: 104, dmg: 0.72, spd: 1.1, chain: ['slash', 'lash', 'spin'], draw: { len: 40, w: 6, c: '#8a93a8' } }, 'Quấn xích quanh tay, quật xa.', 'A chain wrapped round the fist for long lashes.'],
  ['monkstaff', 'Côn Thiếu Lâm', 'Temple Staff', 'staff', 'pole', 1, 400, { reach: 118, spd: 1.25, dmg: 0.56, chain: ['thrust', 'slash', 'spin', 'slash2', 'spin'], draw: { len: 120, c: '#b8864e' } }, 'Côn gỗ của võ tăng, combo 5 nhịp.', 'A monk’s wooden staff with a five-beat combo.'],
  // Kiếm và dao
  ['gladius', 'Kiếm Giác Đấu', 'Gladius', 'sword', 'blade', 1, 450, { reach: 72, spd: 1.25, dmg: 0.91, draw: { len: 52, w: 10 } }, 'Kiếm ngắn bản rộng của đấu sĩ.', 'A gladiator’s short broad sword.'],
  ['falchion', 'Kiếm Lưỡi Liềm', 'Falchion', 'cleaver', 'blade', 2, 600, { reach: 84, spd: 1.05, dmg: 0.95, draw: { len: 68, w: 13, curve: 1, c: '#d0d6e2' } }, 'Lưỡi một cạnh, nặng ở đầu.', 'A single-edged, top-heavy blade.'],
  ['claymore', 'Đại Kiếm Cao Nguyên', 'Claymore', 'great', 'blade', 4, 1300, { reach: 116, spd: 0.75, dmg: 1.02, wt: 0.9, draw: { len: 112, w: 12 } }, 'Kiếm hai tay to lớn, chém vòng cung.', 'A huge two-hander swung in wide arcs.'],
  ['zweih', 'Song Thủ Đại Kiếm', 'Zweihänder', 'great', 'blade', 6, 1700, { reach: 138, spd: 0.7, dmg: 1.31, wt: 1, chain: ['slash', 'thrust', 'smash'], draw: { len: 124, w: 10 } }, 'Dài hơn cả người, đâm và bổ.', 'Taller than a man: thrusts and cleaves.'],
  ['flamberge', 'Kiếm Lượn Sóng', 'Flamberge', 'sword', 'blade', 5, 1200, { reach: 100, spd: 0.95, dmg: 0.85, on: { burn: 2, burnDps: 9 }, draw: { len: 90, w: 8, c: '#e8b07a' } }, 'Lưỡi lượn sóng xé thịt, gây chảy máu.', 'A wavy blade that tears and bleeds.'],
  ['estoc', 'Kiếm Đâm Giáp', 'Estoc', 'rapier', 'blade', 3, 800, { reach: 110, dmg: 0.79, on: { guard: 1.4 }, draw: { len: 92 } }, 'Mũi nhọn chọc thủng phòng thủ.', 'A needle point that pierces guards.'],
  ['sabre', 'Kiếm Kỵ Binh', 'Cavalry Sabre', 'katana', 'blade', 2, 700, { reach: 88, spd: 1.2, dmg: 0.74, chain: ['slash', 'slash2', 'thrust', 'slash'], draw: { len: 76, w: 6, curve: 1, c: '#e8ecf6' } }, 'Kiếm cong của kỵ binh, chém lướt liên tục.', 'A curved cavalry blade for flowing cuts.'],
  ['wakizashi', 'Đoản Đao', 'Wakizashi', 'katana', 'blade', 3, 650, { reach: 76, spd: 1.4, dmg: 0.78, draw: { len: 58, w: 5 } }, 'Đao ngắn đi kèm thái đao, rút cực nhanh.', 'A short companion blade drawn in a flash.'],
  ['dao', 'Đại Đao Nam Bộ', 'Southern Dao', 'cleaver', 'blade', 1, 500, { reach: 82, spd: 1.1, dmg: 0.92, draw: { len: 66, w: 15, curve: 1, c: '#c9d0de' } }, 'Đao bản to, chém dứt khoát.', 'A broad saber with decisive cuts.'],
  ['butterfly', 'Song Đao Bướm', 'Butterfly Swords', 'twin', 'blade', 3, 850, { reach: 66, dmg: 0.78, spd: 1.35, draw: { len: 46, w: 9 } }, 'Đôi đao ngắn bản rộng, xoay như cánh bướm.', 'A pair of broad short blades that flutter.'],
  ['karam', 'Dao Móc Karambit', 'Karambit', 'dagger', 'blade', 2, 450, { reach: 60, dmg: 0.75, spd: 1.55, on: { crit: 0.1 }, draw: { len: 30, w: 8, curve: 2 } }, 'Dao móc nhỏ, rạch nhanh và hiểm.', 'A small hooked knife for quick, vicious cuts.'],
  ['stiletto', 'Dao Găm Ám Sát', 'Stiletto', 'dagger', 'blade', 5, 800, { reach: 64, dmg: 0.66, spd: 1.5, on: { burn: 4, burnDps: 6, poison: 1 }, draw: { len: 40, w: 4, c: '#7cf29a' } }, 'Mũi găm tẩm độc của sát thủ.', 'An assassin’s poisoned needle-knife.'],
  ['obsid', 'Kiếm Hắc Diệu Thạch', 'Obsidian Blade', 'sword', 'blade', 7, 1800, { spd: 1.05, dmg: 0.87, on: { crit: 0.14 }, draw: { len: 82, w: 9, c: '#3a2a4a' } }, 'Đá núi lửa mài sắc như dao cạo.', 'Volcanic glass honed razor-sharp.'],
  ['bone', 'Kiếm Xương Thú', 'Bone Sword', 'sword', 'blade', 4, 650, { spd: 1.05, dmg: 0.9, wt: 0.4, draw: { len: 74, w: 10, c: '#eee4d0' } }, 'Đẽo từ xương quái thú.', 'Carved from a beast’s bone.'],
  ['ninjato', 'Nhẫn Đao', 'Ninja Blade', 'katana', 'blade', 5, 950, { reach: 84, spd: 1.35, dmg: 0.72, chain: ['slash', 'thrust', 'slash2', 'spin'], draw: { len: 68, w: 5, c: '#2a2a34' } }, 'Đao thẳng của ninja, rút chém như gió.', 'A ninja’s straight blade, quick as wind.'],
  ['vampire', 'Kiếm Huyết Tộc', 'Vampire Blade', 'rapier', 'blade', 7, 2000, { reach: 104, dmg: 0.79, on: { leech: 0.12 }, draw: { len: 86, c: '#b02a4a' } }, 'Mỗi nhát đâm hút máu đối thủ.', 'Every thrust drinks the foe’s blood.'],
  ['tidesw', 'Kiếm Hải Tặc', 'Cutlass', 'cleaver', 'blade', 6, 750, { reach: 80, spd: 1.2, dmg: 0.88, draw: { len: 62, w: 12, curve: 1, c: '#d8dce8' } }, 'Kiếm ngắn cong của cướp biển.', 'A pirate’s short curved cutlass.'],
  ['lumbersaw', 'Cưa Thợ Rừng', 'Lumber Saw', 'sawblade', 'blade', 3, 900, { reach: 82, spd: 0.95, dmg: 1.15, wt: 0.7, chain: ['saw', 'saw', 'smash'], draw: { len: 70, w: 16, c: '#f2c14e' } }, 'Lưỡi cưa to của thợ rừng, nghiến liên tục.', 'A logger’s big saw that grinds on and on.'],
  // Cán dài
  ['naginata', 'Trảm Mã Đao', 'Naginata', 'halberd', 'pole', 3, 900, { reach: 140, dmg: 0.69, spd: 1, chain: ['slash', 'spin', 'thrust'], draw: { len: 128, c: '#5a3a2a', tip: 'glaive' } }, 'Đao cán dài, quét ngang hạ ngựa.', 'A long-handled blade that sweeps riders down.'],
  ['guandao', 'Đao Phá Trận', 'Warfront Glaive', 'halberd', 'pole', 5, 1500, { reach: 150, dmg: 0.76, spd: 0.85, wt: 0.7, draw: { len: 140, c: '#2a6a4a', tip: 'glaive' } }, 'Đại đao lưỡi trăng, nặng và uy.', 'A heavy crescent glaive of great majesty.'],
  ['pike', 'Trường Mâu', 'Pike', 'spear', 'pole', 2, 600, { reach: 160, dmg: 0.55, spd: 1, chain: ['thrust', 'thrust', 'spin'], draw: { len: 150, c: '#7a5a3a' } }, 'Mâu cực dài, giữ địch ở xa.', 'An extra-long pike that keeps foes away.'],
  ['bisento', 'Bổ Đao', 'Bisento', 'halberd', 'pole', 6, 1400, { reach: 138, dmg: 0.94, spd: 0.8, wt: 0.8, heavy: 'smash', draw: { len: 126, c: '#3a3a44', tip: 'axe' } }, 'Lưỡi đao to bản trên cán dài.', 'A broad blade on a long pole.'],
  ['kama', 'Liềm Gặt', 'Kama Sickle', 'scythe', 'pole', 1, 350, { reach: 84, dmg: 0.75, spd: 1.35, draw: { len: 58, c: '#6b4f3a', tip: 'sickle' } }, 'Liềm nhà nông, ngắn và nhanh.', 'A farmer’s sickle, short and quick.'],
  ['reaper', 'Lưỡi Hái Tử Thần', 'Reaper Scythe', 'scythe', 'pole', 7, 2100, { reach: 132, dmg: 0.71, spd: 0.92, on: { leech: 0.06 }, draw: { len: 132, c: '#1a1a24' } }, 'Lưỡi hái đen, hút sinh lực kẻ trúng đòn.', 'A black scythe that drains life.'],
  ['bostaff', 'Côn Sắt', 'Iron Staff', 'staff', 'pole', 4, 750, { reach: 120, dmg: 0.7, spd: 0.95, wt: 0.5, on: { guard: 1.3 }, draw: { len: 124, c: '#5a5a6a' } }, 'Côn sắt nặng, phá thủ tốt.', 'A heavy iron staff that breaks guards.'],
  ['ruyi', 'Hồng Long Côn', 'Red Dragon Staff', 'staff', 'pole', 7, 1900, { reach: 150, dmg: 0.51, spd: 1.05, chain: ['thrust', 'spin', 'smash', 'spin'], draw: { len: 140, c: '#d84a3a' } }, 'Côn sơn đỏ dài khác thường, quét tầm cực xa.', 'An unusually long red staff with huge reach.'],
  ['fork', 'Chĩa Ba Nhà Nông', 'Pitchfork', 'trident', 'pole', 0, 200, { reach: 120, dmg: 0.68, spd: 1, draw: { c: '#8a6440' } }, 'Chĩa cào rơm cũng thành vũ khí.', 'A hay fork turned weapon.'],
  ['bullwhip', 'Roi Bò', 'Bullwhip', 'whip', 'pole', 3, 600, { reach: 185, dmg: 0.5, spd: 1.05, on: { shock: 0.08 }, draw: { c: '#5a3a2a' } }, 'Roi dài quất tiếng nổ, đôi khi làm choáng.', 'A cracking whip that can stun.'],
  ['meteorh', 'Lưu Tinh Chùy', 'Meteor Hammer', 'kusari', 'pole', 5, 1100, { reach: 170, dmg: 0.76, spd: 0.85, wt: 0.5, draw: { c: '#5a5470' } }, 'Quả chùy buộc dây, xoay vòng tầm xa.', 'A weight on a rope, swung far and hard.'],
  ['flail', 'Chùy Xích', 'Flail', 'kusari', 'heavy', 4, 900, { reach: 140, dmg: 0.81, spd: 0.88, on: { guard: 1.3 }, draw: { c: '#6a6a7a' } }, 'Chùy gai đầu xích, vượt qua khiên.', 'A spiked ball on a chain that goes round shields.'],
  // Vũ khí nặng
  ['sledge', 'Búa Tạ Công Trường', 'Sledgehammer', 'hammer', 'heavy', 1, 500, { dmg: 1.31, spd: 0.75, draw: { len: 84, c: '#e8a83a' } }, 'Búa tạ phá tường.', 'A wall-breaking sledgehammer.'],
  ['warpick', 'Búa Mỏ Quạ', 'War Pick', 'axe', 'heavy', 3, 750, { dmg: 1.02, spd: 0.95, on: { guard: 1.5 }, draw: { len: 72, c: '#3a3a44', tip: 'axe' } }, 'Mỏ nhọn chuyên xuyên giáp.', 'A spike made to punch through armour.'],
  ['battleaxe', 'Rìu Chiến Bắc Địa', 'Northern War Axe', 'axe', 'heavy', 4, 1000, { dmg: 1.32, spd: 0.82, wt: 0.8, draw: { len: 88, c: '#6b4f3a' } }, 'Rìu lớn của chiến binh phương Bắc.', 'A great axe of the northern raiders.'],
  ['tomahawk', 'Rìu Chiến Nhỏ', 'Tomahawk', 'axe', 'heavy', 2, 450, { dmg: 1.02, spd: 1.2, reach: 76, draw: { len: 58, c: '#8a5a3a' } }, 'Rìu nhẹ một tay, bổ nhanh.', 'A light one-handed axe for quick chops.'],
  ['anvil', 'Búa Đe', 'Anvil Hammer', 'hammer', 'heavy', 7, 2000, { reach: 108, dmg: 2.24, spd: 0.58, wt: 1, on: { shock: 0.15 }, draw: { len: 96, c: '#4a4a5a' } }, 'Đầu búa là cả cái đe, đập là choáng.', 'A hammer head the size of an anvil: stunning blows.'],
  ['gada', 'Chùy Thần', 'Divine Mace', 'mace', 'heavy', 6, 1500, { dmg: 1.32, spd: 0.8, wt: 0.7, chain: ['smash', 'slash', 'smash'], draw: { len: 80, c: '#e8c66a' } }, 'Chùy vàng của thần hộ pháp.', 'A guardian god’s golden mace.'],
  ['shovel', 'Xẻng', 'Shovel', 'bat', 'heavy', 0, 150, { dmg: 1.05, spd: 1.05, draw: { len: 86, c: '#8a93a8' } }, 'Xẻng làm vườn, đập bẹp.', 'A garden shovel, flat and painful.'],
  ['guitar', 'Đàn Ghi-ta Điện', 'Electric Guitar', 'bat', 'heavy', 5, 900, { dmg: 1.09, spd: 1, on: { shock: 0.1 }, draw: { len: 84, c: '#e8536f' } }, 'Rock đến mức đập ai cũng giật.', 'So rock-and-roll it shocks whoever it hits.'],
  ['sign', 'Biển Báo', 'Stop Sign', 'bat', 'heavy', 1, 250, { dmg: 1.01, reach: 110, spd: 0.92, draw: { len: 100, c: '#d84a3a' } }, 'Nhổ biển báo lên làm gậy, tầm xa.', 'A uprooted road sign with long reach.'],
  ['bigwok', 'Chảo Gang Khổng Lồ', 'Giant Cast-Iron Wok', 'pan', 'heavy', 3, 600, { dmg: 1.41, spd: 0.85, block: 0.6, draw: { c: '#2a2a34' } }, 'Chảo gang nặng, vừa đập vừa đỡ.', 'A heavy wok for both bashing and blocking.'],
  ['ship', 'Mỏ Neo Thép', 'Steel Anchor', 'anchor', 'heavy', 6, 1600, { dmg: 1.06, reach: 124, spd: 0.75, on: { kb: 1.3 }, draw: { c: '#5a6a7a' } }, 'Mỏ neo thép, vung là văng.', 'A steel anchor that flings foes away.'],
  // Khiên và quạt
  ['buckler', 'Khiên Tròn Nhỏ', 'Buckler & Sword', 'sshield', 'shield', 1, 500, { dmg: 0.94, spd: 1.15, block: 0.65, draw: { c: '#b8864e' } }, 'Khiên nhỏ nhẹ, đánh nhanh.', 'A light little shield for quick play.'],
  ['legion', 'Khiên Lê Dương', 'Legion Scutum', 'sshield', 'shield', 4, 1100, { dmg: 0.75, block: 0.85, chain: ['thrust', 'bash', 'thrust'], draw: { c: '#a0303a' } }, 'Khiên chữ nhật kèm đoản kiếm đâm.', 'A rectangular shield with stabbing short sword.'],
  ['mirror', 'Khiên Gương', 'Mirror Shield', 'sshield', 'shield', 7, 1900, { dmg: 0.95, block: 0.9, on: { crit: 0.1 }, draw: { c: '#dfe6f2' } }, 'Mặt gương loá mắt, phản đòn chí mạng.', 'A dazzling mirror shield that sets up crits.'],
  ['warfan', 'Thiết Phiến Chiến', 'War Fan', 'fan', 'shield', 3, 750, { dmg: 0.8, block: 0.6, spd: 1.25, on: { kb: 1.2 }, draw: { c: '#d84a3a' } }, 'Quạt chiến quạt gió hất văng.', 'A war fan whose gusts blow foes back.'],
  ['featherfan', 'Quạt Lông Vũ', 'Feather Fan', 'fan', 'shield', 5, 950, { dmg: 0.83, block: 0.55, spd: 1.4, draw: { c: '#f6f2e8' } }, 'Quạt lông nhẹ, phẩy liên tục.', 'A light feather fan with endless flicks.'],
  // Súng và phóng
  ['derringer', 'Súng Lục Mini', 'Derringer', 'pistol', 'gun', 0, 250, { fire: { dmg: 74, rate: 0.85, mag: 2, reload: 0.75 }, draw: { c: '#c9a46a' } }, 'Súng bỏ túi hai viên.', 'A two-shot pocket pistol.'],
  ['magnum', 'Súng Magnum', 'Magnum', 'revolver', 'gun', 4, 1100, { fire: { dmg: 72, rate: 0.8, mag: 6, reload: 1.5, kb: 300 }, draw: { c: '#9aa0b0' } }, 'Ổ quay nòng lớn, giật mạnh.', 'A big-bore revolver with heavy kick.'],
  ['sniper', 'Súng Ngắm Tầm Xa', 'Marksman Rifle', 'rifle', 'gun', 6, 1700, { fire: { dmg: 155, rate: 1.6, mag: 4, reload: 2, pierce: 1, spd: 2600 }, draw: { len: 64, c: '#3a4a3a' } }, 'Một phát một mạng, nạp chậm.', 'One shot, one target – slow to cycle.'],
  ['blunder', 'Súng Loa Kèn', 'Blunderbuss', 'shotgun', 'gun', 2, 700, { fire: { n: 12, rate: 0.9, mag: 1, reload: 1.3, dmg: 16, spread: 0.34 }, draw: { c: '#8a5a3a' } }, 'Súng cổ phun chùm đạn rộng.', 'An antique gun spraying a wide cone.'],
  ['pdw', 'Súng Tiểu Liên Gọn', 'Compact SMG', 'smg', 'gun', 3, 900, { fire: { rate: 0.085, dmg: 23, spread: 0.08, mag: 36, reload: 1.3 }, draw: { len: 38, c: '#2a2a34' } }, 'Bắn cực nhanh, sát thương nhỏ.', 'Very fast fire, small bullets.'],
  ['railg', 'Súng Điện Từ', 'Railgun', 'rifle', 'gun', 7, 2300, { fire: { p: 'rail', dmg: 130, rate: 1.4, mag: 3, reload: 1.8, pierce: 1, kb: 400 }, draw: { c: '#7ab8ff', coil: 1 } }, 'Gia tốc điện từ, xuyên mọi thứ.', 'Magnetic acceleration that pierces everything.'],
  ['blowgun', 'Ống Thổi Độc', 'Blowgun', 'kunai', 'gun', 2, 400, { fire: { dmg: 49, rate: 0.4, spd: 1300, n: 1 }, on: { burn: 5, burnDps: 9, poison: 1 } }, 'Kim độc thổi bằng ống tre.', 'Poison needles from a bamboo tube.'],
  ['repeater', 'Nỏ Hộp Băng Đạn', 'Magazine Crossbow', 'crossbow', 'gun', 4, 1000, { fire: { dmg: 57, rate: 0.22, mag: 10, reload: 1.6 }, draw: { c: '#6b4f3a' } }, 'Nỏ liên châu bắn liên tiếp mười mũi.', 'A repeating crossbow with a ten-bolt magazine.'],
  ['compound', 'Cung Ròng Rọc', 'Compound Bow', 'bow', 'gun', 5, 1200, { fire: { dmg: 63, rate: 0.75, spd: 1700 }, draw: { c: '#3a3a44' } }, 'Cung hiện đại, tên bay rất nhanh.', 'A modern bow with very fast arrows.'],
  ['shuriken4', 'Phi Tiêu Bốn Cánh', 'Four-Point Shuriken', 'stars', 'gun', 3, 600, { fire: { dmg: 20, rate: 0.3, n: 3, spread: 0.12 } }, 'Ném ba phi tiêu một lần.', 'Throws three stars at once.'],
  ['bolas', 'Dây Thòng Lọng Đá', 'Bolas', 'boomer', 'gun', 4, 700, { fire: { dmg: 37, rate: 0.8, back: 0, grav: 500, spd: 900 }, on: { root: 0.5 } }, 'Quăng dây đá quấn chân đối thủ.', 'Weighted cords that tangle the foe’s legs.'],
  ['molotov', 'Bình Cháy', 'Fire Bottles', 'bombs', 'gun', 5, 900, { fire: { dmg: 120, boom: 55, rate: 0.6 }, on: { burn: 3, burnDps: 5 } }, 'Ném bình lửa, cháy lan.', 'Hurl fire bottles that keep burning.'],
  ['cryo', 'Pháo Đóng Băng', 'Cryo Cannon', 'freeze', 'gun', 7, 1800, { fire: { dmg: 26, slow: 1 }, draw: { c: '#bfe8ff' } }, 'Phun khí lạnh làm đông cứng.', 'Sprays cryogenic mist that freezes.'],
  ['gatlingb', 'Súng Máy Hạng Nặng', 'Heavy Machine Gun', 'minigun', 'gun', 7, 2200, { fire: { dmg: 23, rate: 0.07 }, draw: { c: '#3d4a3a' } }, 'Súng máy hạng nặng, mưa đạn.', 'A heavy machine gun – a rain of lead.'],
];


// Chiêu đặc trưng (tên, mô tả, hình đều của riêng game). sig: 1 = chiêu có hiệu ứng vẽ riêng (scene.js đọc s.sig / chiêu gốc của biến thể)
const AS = (id, vi, en, g, r, price, cost, cd, cast, c, icon, t, p, d, de) => ({ id, vi, en, g, r, price, cost, cd, cast, c, icon, t, p, d, de, sig: 1 });
const SIG_S = [
  AS('kurotsuki', 'Huyết Nguyệt Đoạn Không', 'Blood Crescent Rend', 'blade', 7, 2100, 60, 10, 0.4, '#ff3a5a', '☾', 'proj', { k: 'antislash', spd: 1200, w: 50, h: 200, dmg: 175, life: 0.8, pierce: 1, kb: [520, -200] }, 'Vung đại đao phóng vầng trăng khí đen viền đỏ, xé toạc mọi thứ trên đường bay.', 'A great swing hurls a red-rimmed dark crescent that tears through everything in its path.'),
  AS('sakura', 'Phong Hoa Vạn Phiến', 'Petal Gale', 'blade', 6, 1800, 55, 12, 0.5, '#f6a6c5', '❀', 'rain', { k: 'kiball', r: 7, n: 30, gap: 0.035, dmg: 18, spread: 240 }, 'Lưỡi kiếm vỡ thành muôn mảnh hoa thép xoáy quanh đối thủ.', 'Your blade bursts into a storm of steel petals that whirl around the foe.'),
  AS('icedrag', 'Hàn Long Xuất Hải', 'Frost Wyrm Rising', 'ice', 5, 1500, 55, 12, 0.5, '#bfe8ff', '❄', 'dragon', { dmg: 160, slow: 2.5, tint: 1 }, 'Một con rồng băng trườn ra từ mũi kiếm, đóng băng mọi thứ nó đi qua.', 'A frost wyrm uncoils from your blade tip, freezing whatever it passes.'),
  AS('cero', 'Huyết Quang Chỉ', 'Crimson Fingerray', 'dark', 4, 1100, 45, 8, 0.45, '#ff3a5a', '◉', 'beam', { dmg: 30, w: 44, dur: 0.8 }, 'Dồn hư khí vào đầu ngón tay rồi bắn ra tia sáng đỏ thẫm.', 'Gather void force at a fingertip and loose a deep-red ray.'),
  AS('kidobolt', 'Lôi Ấn Cầu', 'Thunder Seal Orb', 'bolt', 3, 700, 35, 6, 0.3, '#f2e14e', '✸', 'proj', { k: 'kiball', spd: 1200, dmg: 110, r: 20, life: 1, boom: 70, kb: [380, -200] }, 'Vẽ ấn sét giữa không trung, quả cầu điện bay ra nổ tung.', 'Trace a thunder seal in the air; a crackling orb flies out and bursts.'),
  AS('sixrods', 'Quang Trụ Tỏa Thân', 'Pillar Lock', 'aid', 4, 1000, 40, 14, 0.35, '#fff6a8', '⚌', 'strike', { k: 'bolt', delay: 0.35, w: 90, dmg: 60, root: 2.6, stun: 0.3 }, 'Những cột sáng cắm xuống quanh đối thủ, giam chặt tại chỗ.', 'Bars of light slam down around the foe and hold them fast.'),
  AS('coffin2', 'Ám Ngục Quan', 'Umbral Casket', 'dark', 7, 2400, 70, 18, 0.7, '#2a1a3a', '▮', 'strike', { k: 'blackfire', delay: 0.6, w: 110, dmg: 260, root: 1.5, burn: 3, burnDps: 20 }, 'Bóng tối dựng thành chiếc hòm khổng lồ nuốt trọn đối thủ rồi vỡ vụn.', 'Shadow rises into a towering casket that swallows the foe, then shatters.'),
  AS('spear13', 'Thần Tốc Thích', 'Lightning Lunge', 'blade', 6, 1500, 40, 8, 0.25, '#dfe6f2', '➵', 'beam', { dmg: 54, w: 14, dur: 0.3 }, 'Mũi kiếm phóng dài trong nháy mắt, đâm trúng từ khoảng cách xa.', 'Your blade point shoots out in a blink to strike from afar.'),
  AS('flamek', 'Viêm Hải Bạt Kiếm', 'Sea of Embers Draw', 'fire', 7, 2300, 75, 20, 0.7, '#ff6a2a', '♨', 'wave', { r: 460, dmg: 150, stun: 0.8, kb: [600, -320] }, 'Vừa rút kiếm, biển lửa đã bùng lên vây quanh thân.', 'The instant you draw, a sea of fire roars up all around you.'),
  AS('quincy', 'Tinh Tiễn Liên Châu', 'Starlight Volley', 'ki', 3, 800, 35, 7, 0.2, '#7ab8ff', '➶', 'proj', { k: 'kiball', spd: 1700, dmg: 17, r: 7, n: 10, gap: 0.05, spread: 0.06, life: 0.8, pierce: 1, kb: [60, -10] }, 'Cây cung kết từ ánh sáng bắn ra chuỗi tên xuyên thấu.', 'A bow woven from light looses a chain of piercing arrows.'),
  AS('blackflash', 'Hắc Lôi Quyền', 'Darkspark Fist', 'body', 5, 1400, 35, 6, 0.1, '#ff3a5a', '✦', 'blink', { dmg: 140 }, 'Lướt tới tung một cú đấm đúng khoảnh khắc hoàn hảo, tia lửa đen bắn tung.', 'Dash in and land a perfectly timed punch that throws off dark sparks.'),
  AS('purple', 'Tử Diệt Cầu', 'Violet Annihilation', 'ult', 7, 2600, 100, 30, 0.9, '#b48aff', '◎', 'beam', { dmg: 60, w: 120, dur: 1.2 }, 'Nén hai luồng lực ngược chiều thành khối cầu tím, xoá sạch mọi thứ phía trước.', 'Crush two opposing forces into a violet sphere that wipes out everything ahead.'),
  AS('red', 'Xích Bạo Chấn', 'Scarlet Burst', 'dark', 5, 1200, 45, 11, 0.4, '#ff4a4a', '◌', 'wave', { r: 400, dmg: 80, stun: 0.6, kb: [1000, -260], k: 'repel' }, 'Một luồng lực vô hình bùng ra từ thân, hất văng mọi thứ xung quanh.', 'An unseen force explodes outward from your body, flinging everything away.'),
  AS('blue', 'Lam Tinh Hố Hút', 'Azure Singularity', 'dark', 5, 1200, 45, 12, 0.4, '#5a8aff', '●', 'well', { dmg: 170, boom: 160, dur: 1.3 }, 'Một đốm sáng xanh hút đối thủ vào tâm rồi nghiền nát.', 'A tiny blue star drags foes into its core and crushes them.'),
  AS('dismantle', 'Vô Hình Trảm', 'Unseen Cuts', 'blade', 6, 1600, 45, 8, 0.25, '#ff8aa0', '〰', 'proj', { k: 'crescent', spd: 1500, dmg: 44, w: 22, h: 120, n: 5, gap: 0.06, life: 0.7, pierce: 1, kb: [120, -30] }, 'Chuỗi nhát chém vô hình xé gió liên tiếp.', 'A string of invisible cuts rips through the air.'),
  AS('fuga', 'Viêm Tiễn Thiêu Thiên', 'Skyburner Arrow', 'fire', 7, 2000, 65, 16, 0.6, '#ff5a2a', '➹', 'proj', { k: 'fireball', spd: 1300, dmg: 230, r: 26, life: 1, pierce: 1, burn: 4, kb: [700, -300], down: 1 }, 'Kéo dây cung bằng lửa, buông ra mũi tên thiêu rụi tất cả.', 'Draw a bowstring of flame and release an arrow that scorches everything.'),
  AS('waterbr', 'Lưu Thủy Kiếm Bộ', 'Flowing Water Step', 'ice', 2, 700, 35, 6, 0.2, '#5ab8ff', '≈', 'dash', { dmg: 106, spd: 1000, dur: 0.4, r: 30, kb: [600, -260], k: 'kick', multi: 0.1 }, 'Đường kiếm uốn như dòng nước, lướt tới chém liên hoàn.', 'Glide forward with blade strokes as smooth as running water.'),
  AS('sunbr', 'Nhật Diễm Kiếm Vũ', 'Sunflare Dance', 'fire', 6, 1700, 55, 11, 0.35, '#ff9a3a', '☀', 'dash', { dmg: 151, spd: 900, dur: 0.5, r: 40, kb: [800, -400], k: 'orb', big: 1 }, 'Múa kiếm theo vòng lửa mặt trời, cơn lốc lửa lao thẳng tới.', 'A sword dance that traces rings of sunfire and sends a fire whirl forward.'),
  AS('thunderbr', 'Lôi Thiểm Nhất Kích', 'Thunderflash Cut', 'bolt', 5, 1300, 40, 7, 0.4, '#f2e14e', '⚡', 'dash', { dmg: 200, spd: 1900, dur: 0.22, r: 24, kb: [500, -200], k: 'raikiri' }, 'Hạ thấp người rồi bật lên như tia chớp, chém đúng một nhát.', 'Drop low, then spring forward like lightning for a single cut.'),
  AS('flamebr', 'Liệt Hỏa Xung Thiên', 'Blazing Ascent', 'fire', 7, 2200, 70, 16, 0.6, '#ff6a2a', '✹', 'dash', { dmg: 232, spd: 1100, dur: 0.5, r: 56, kb: [900, -500], k: 'orb', big: 1 }, 'Lao tới cùng ngọn lửa cuồng nộ, quét sạch mọi thứ trước mặt.', 'Charge in wrapped in a raging blaze that sweeps away everything ahead.'),
  AS('serious', 'Toàn Lực Nhất Quyền', 'All-In Punch', 'ult', 7, 2800, 100, 35, 0.8, '#ffd34e', '✊', 'fist', { len: 900, w: 140, dmg: 480 }, 'Dồn toàn bộ sức lực vào một cú đấm, sức gió quét cả võ đài.', 'Everything you have in one punch – the shockwave sweeps the whole arena.'),
  AS('rock', 'Thạch Quyền Xung', 'Stonefist Charge', 'body', 3, 900, 45, 9, 0.55, '#ffd34e', '✊', 'dash', { dmg: 240, spd: 700, dur: 0.25, r: 30, kb: [900, -350], k: 'kick' }, 'Gồng nắm đấm cứng như đá rồi lao thẳng vào đối thủ.', 'Harden your fist like stone and charge straight into the foe.'),
  AS('godspeed', 'Lôi Thân Tốc Hành', 'Stormbody', 'aid', 5, 1400, 50, 20, 0.4, '#bfe0ff', '⚡', 'buff', { aura: 9 }, 'Khí hoá thành điện chạy quanh thân: nhanh và mạnh hơn hẳn.', 'Your aura turns to lightning: much faster and stronger.'),
  AS('smash', 'Phá Không Quyền', 'Skybreaker Punch', 'body', 5, 1300, 55, 12, 0.5, '#7cf29a', '✊', 'fist', { len: 520, w: 100, dmg: 240 }, 'Một cú đấm dồn hết sức, luồng gió xé thẳng phía trước.', 'A full-force punch whose blast tears straight ahead.'),
  AS('halfhalf', 'Băng Viêm Lưỡng Nghi', 'Frostfire Duality', 'ice', 5, 1200, 45, 9, 0.35, '#9fe3ff', '⇋', 'line', { k: 'ice', n: 10, gap: 60, dmg: 55, slow: 2.5 }, 'Băng và lửa luân phiên: gai băng trồi lên dọc mặt đất.', 'Ice and fire in turn: frost spikes burst up along the ground.'),
  AS('explode', 'Bộc Chưởng', 'Blast Palm', 'fire', 3, 900, 40, 7, 0.25, '#ffb04a', '✺', 'proj', { k: 'fireball', spd: 700, dmg: 120, r: 26, life: 0.45, boom: 110, kb: [520, -360] }, 'Một tiếng nổ dữ dội bung ra ngay từ lòng bàn tay, sát mặt đối thủ.', 'A violent explosion erupts straight from your palm, right in the foe’s face.'),
  AS('ora', 'Hồn Ảnh Bách Quyền', 'Phantom Flurry', 'body', 5, 1300, 50, 10, 0.3, '#b48aff', '⁂', 'gatling', { len: 220, dmg: 14, dur: 1.2, every: 0.05 }, 'Bóng hồn hiện sau lưng tung ra hàng trăm cú đấm.', 'A phantom at your back unleashes a hundred punches.'),
  AS('timestop', 'Định Thời Ấn', 'Stillness Seal', 'ult', 7, 3000, 100, 40, 0.75, '#ffd34e', '⏱', 'wave', { r: 900, dmg: 40, stun: 2.8, k: 'flash' }, 'Ấn định thời gian: mọi kẻ địch đứng yên gần 3 giây.', 'Seal time itself: every foe freezes for nearly 3 seconds.'),
  AS('titanshift', 'Cự Thần Hoá Thân', 'Colossus Form', 'aid', 6, 2000, 80, 30, 0.75, '#c97a5a', '♜', 'buff', { titan: 10 }, 'Hoá thân khổng lồ: không bị khựng, đòn đánh to gấp đôi.', 'Grow into a colossus: unflinching, with attacks twice as big.'),
  AS('gates', 'Khai Huyệt Bộc Lực', 'Meridian Burst', 'aid', 6, 1900, 70, 26, 0.7, '#7cf29a', '✹', 'buff', { aura: 12 }, 'Phá mở các huyệt đạo trong cơ thể, sức mạnh tăng vọt.', 'Burst open your meridians for a surge of power.'),
  AS('kamui', 'Không Gian Liệt Xoáy', 'Rift Vortex', 'dark', 7, 2100, 55, 16, 0.6, '#6c58bf', '◉', 'well', { dmg: 230, boom: 150, dur: 1.2 }, 'Xoáy không gian vặn vẹo hút đối thủ vào hư vô.', 'A warping spatial vortex drags the foe into nothingness.'),
  AS('asura', 'Bách Ảnh Kiếm Trận', 'Hundred-Shade Blade Array', 'blade', 7, 2300, 65, 16, 0.4, '#3a5a3a', '✕', 'omni', { n: 9, dmg: 36 }, 'Ảo ảnh kiếm sĩ hiện ra tứ phía, chín nhát chém dồn dập.', 'Phantom swordsmen appear on every side for nine relentless cuts.'),
  AS('instinct', 'Vô Niệm Thân Pháp', 'Empty-Mind Step', 'aid', 7, 2500, 60, 22, 0.3, '#dfe6f2', '☯', 'counter', { dur: 3.5 }, 'Thân thể tự né: trong 3,5 giây, đòn trúng bạn bị né và bạn hiện sau lưng kẻ địch.', 'Your body moves on its own for 3.5 s, slipping hits and reappearing behind attackers.'),
  AS('galick', 'Tử Lôi Pháo', 'Violet Thunder Cannon', 'ki', 5, 1400, 50, 9, 0.6, '#b48aff', '≋', 'beam', { dmg: 27, w: 56, dur: 1 }, 'Chụm hai lòng bàn tay, bắn luồng khí tím rực.', 'Press your palms together and fire a blazing violet beam.'),
  AS('makanko', 'Toàn Xoắn Quang', 'Corkscrew Ray', 'ki', 4, 1200, 45, 10, 0.7, '#f2e14e', '➰', 'beam', { dmg: 70, w: 16, dur: 0.45 }, 'Gồng khí nơi hai đầu ngón tay, bắn tia sáng xoắn ốc xuyên thấu.', 'Charge two fingertips, then fire a drilling corkscrew ray.'),
  AS('laxus', 'Lôi Long Hống', 'Thunder Dragon Roar', 'bolt', 6, 1600, 55, 11, 0.5, '#f2e14e', '༄', 'beam', { dmg: 30, w: 70, dur: 0.9 }, 'Hít sâu rồi gầm ra luồng sấm sét như rồng.', 'Inhale deeply and roar out a dragon-shaped torrent of lightning.'),
  AS('spiritgun', 'Nhất Chỉ Thần Thương', 'One-Finger Cannon', 'ki', 2, 700, 40, 8, 0.4, '#5ad8ff', '☞', 'proj', { k: 'kiball', spd: 1500, dmg: 160, r: 22, life: 1, kb: [600, -200] }, 'Dồn toàn bộ khí vào đầu ngón tay, bắn một phát cực mạnh.', 'Pour all your ki into one fingertip for a single huge shot.')
];
// vũ khí đặc trưng: [id, vi, en, mẫu, nhóm, vùng, giá, chỉnh, mô tả vi, mô tả en]
const SIG_W = [
  ['zangetsu', 'Nguyệt Ảnh Đại Đao', 'Moonshadow Cleaver', 'great', 'blade', 7, 2200, { reach: 128, dmg: 0.96, spd: 0.8, draw: { len: 112, w: 22, c: '#2a2a34' } }, 'Đại đao không chắn tay, mỗi nhát chém vẽ một vầng trăng.', 'A guardless giant blade; every swing traces a moon.'],
  ['senbon', 'Hoa Vũ Kiếm', 'Petal Dance Blade', 'katana', 'blade', 6, 1700, { spd: 1.3, dmg: 0.74, chain: ['slash', 'slash2', 'spin', 'spin'], draw: { c: '#f6a6c5' } }, 'Kiếm hồng, cuối chuỗi xoay người như hoa tung.', 'A rose-pink blade whose combos end in a petal spin.'],
  ['hyorin', 'Sương Luân Kiếm', 'Frostring Sword', 'katana', 'blade', 5, 1600, { dmg: 0.69, on: { slow: 1.2 }, draw: { c: '#bfe8ff', glow: '#9fe3ff' } }, 'Kiếm băng, trúng là chậm.', 'An ice sword that slows on hit.'],
  ['shinso', 'Xà Thích Đoản Kiếm', 'Viper-Lunge Shortblade', 'rapier', 'blade', 6, 1500, { reach: 150, spd: 1.2, dmg: 0.71, draw: { len: 60, c: '#dfe6f2' } }, 'Đoản kiếm vươn dài bất ngờ khi đâm.', 'A short blade that lengthens as it thrusts.'],
  ['quincyb', 'Quang Cung', 'Lightbow', 'bow', 'gun', 4, 1100, { fire: { dmg: 46, rate: 0.22, spd: 1600, grav: 0, p: 'plasma', mag: 99, reload: 0 }, draw: { c: '#7ab8ff', glow: '#7ab8ff' } }, 'Cung ánh sáng bắn tên năng lượng liên tục.', 'A bow of light that fires energy arrows rapidly.'],
  ['nichirin', 'Nhật Quang Đao', 'Sunsteel Katana', 'katana', 'blade', 3, 1100, { dmg: 0.75, draw: { c: '#2a2a34' } }, 'Thép rèn dưới nắng hè, chuyên trừ tà ma.', 'Steel forged under the summer sun, made to banish evil.'],
  ['thunderk', 'Lôi Văn Đao', 'Thunder-Grain Katana', 'katana', 'blade', 5, 1300, { spd: 1.45, dmg: 0.63, on: { shock: 0.12 }, draw: { c: '#f2e14e' } }, 'Đao vằn sét vàng, rút kiếm nhanh như chớp.', 'A blade with golden lightning grain and a flash-fast draw.'],
  ['santoryu', 'Liên Hoàn Song Kiếm', 'Cascade Twin Swords', 'twin', 'blade', 6, 1800, { reach: 82, dmg: 0.73, chain: ['slash', 'slash2', 'spin', 'slash', 'thrust'], draw: { len: 62 } }, 'Cặp kiếm đôi tung chuỗi đòn năm nhịp, kết bằng cú đâm.', 'Twin swords with a five-beat combo that ends in a thrust.'],
  ['yoru', 'Hắc Thập Tự Đại Kiếm', 'Black Cross Greatsword', 'great', 'blade', 7, 2400, { reach: 118, dmg: 0.97, draw: { len: 120, w: 10, c: '#1a1a24' } }, 'Đại kiếm đen chuôi chữ thập, nặng mà chính xác.', 'A black cross-hilted greatsword, heavy yet precise.'],
  ['powerpole', 'Hồng Trượng Thần Biến', 'Shifting Crimson Staff', 'staff', 'pole', 4, 900, { reach: 176, dmg: 0.43, draw: { len: 150, c: '#e8536f' } }, 'Gậy đỏ co giãn theo ý muốn, tầm đánh cực xa.', 'A red staff that stretches at will for huge reach.'],
  ['tessen', 'Thiết Phiến Khổng Lồ', 'Giant War Fan', 'fan', 'shield', 4, 1000, { reach: 96, dmg: 0.77, on: { kb: 1.5 }, draw: { c: '#c9a46a' } }, 'Quạt sắt khổng lồ, quạt một cái gió cuốn bay đối thủ.', 'A giant iron fan whose gusts send foes flying.'],
  ['triscythe', 'Lưỡi Hái Tam Diện', 'Triple Scythe', 'scythe', 'pole', 6, 1500, { dmg: 0.75, draw: { c: '#e8536f' } }, 'Lưỡi hái đỏ ba lưỡi, mỗi đường quét để lại ba vệt chém.', 'A red three-bladed scythe; every sweep leaves three cuts.'],
  ['samehada', 'Kiếm Vảy Hải Quái', 'Leviathan Scale Blade', 'cleaver', 'blade', 6, 1700, { reach: 96, dmg: 0.8, on: { leech: 0.06 }, draw: { len: 80, w: 20, c: '#4a6a9a' } }, 'Kiếm phủ vảy thô ráp, mỗi nhát cào hút sinh lực đối thủ.', 'A blade of rough sea-beast scales that drains the foe with every rake.'],
  ['kusanagi', 'Phong Diệp Kiếm', 'Windleaf Blade', 'sword', 'blade', 5, 1200, { spd: 1.3, dmg: 0.83, draw: { len: 74, w: 4, c: '#e8ecf6' } }, 'Kiếm thẳng mảnh như lá, nhanh và sắc.', 'A straight blade slim as a leaf, quick and razor-sharp.'],
  ['hiraishin', 'Tam Xoa Phi Đao', 'Trident Kunai', 'kunai', 'gun', 5, 1100, { fire: { dmg: 46, rate: 0.22, spd: 1800 } }, 'Phi đao ba chĩa phóng nhanh như chớp.', 'Three-pronged throwing knives, thrown lightning-fast.'],
  ['yoyo', 'Yo-yo Thép', 'Steel Yo-yos', 'kusari', 'pole', 4, 900, { reach: 160, dmg: 0.6, spd: 1.1, draw: { c: '#8a93a8', tip: 'mace' } }, 'Cặp yo-yo thép nặng trịch, quăng xa rồi giật về.', 'A pair of heavy steel yo-yos that fly out and snap back.'],
  ['rodgon', 'Cần Câu Thần', 'Mighty Fishing Rod', 'whip', 'pole', 2, 500, { reach: 185, dmg: 0.53, draw: { c: '#5fb47a' } }, 'Cần câu quất xa, móc kéo đối thủ.', 'A rod that lashes far and hooks foes.'],
  ['antisword', 'Phá Ma Đại Kiếm', 'Spellbreaker Greatsword', 'great', 'blade', 6, 1900, { dmg: 0.96, draw: { len: 110, w: 16, c: '#2a2a34' } }, 'Đại kiếm sắt thô nặng trịch, lưỡi sứt mẻ qua trăm trận.', 'A crude, heavy iron greatsword, its edge chipped by a hundred battles.'],
  ['chainsaw', 'Cưa Máy Gầm Rú', 'Roaring Chainsaw', 'sawblade', 'blade', 5, 1500, { dmg: 1.15, spd: 1, draw: { c: '#ff8a3a' } }, 'Lưỡi cưa máy gầm rú, nghiến không ngừng.', 'A roaring chainsaw that never stops grinding.'],
  ['odm', 'Song Phiến Đao', 'Twin Flick Blades', 'twin', 'blade', 5, 1400, { reach: 84, spd: 1.6, dmg: 0.69, draw: { len: 68, w: 4, c: '#c9d0de' } }, 'Hai lưỡi dao mảnh thay được, xoay người chém lốc.', 'Twin slim, replaceable blades for spinning cuts.'],
  ['onepunchg', 'Găng Quyền Đỏ', 'Crimson Gloves', 'gaunt', 'hand', 7, 2000, { dmg: 1.17, spd: 1.15, draw: { c: '#e8536f' } }, 'Đôi găng đỏ bền chắc, đấm vừa nhanh vừa nặng.', 'Sturdy red gloves that punch both fast and hard.'],
  ['spiritfinger', 'Chỉ Khí Thương', 'Fingertip Blaster', 'pistol', 'gun', 3, 800, { fire: { p: 'plasma', dmg: 72, rate: 0.75, mag: 8, reload: 1.3 }, draw: { t: 'none' } }, 'Bắn khí từ đầu ngón tay.', 'Shoot ki from your fingertip.']
];

// Hệ số nhân thông số khi nâng cấp/biến thể chiêu
const DMG_KEYS = ['dmg', 'crush', 'amt', 'hp'], SIZE_KEYS = ['r', 'w', 'boom', 'h', 'len'], DUR_KEYS = ['shield', 'heal', 'aura', 'titan', 'life', 'dur', 'root'];
function scaleP(P, dm, sm, tm) { const o = dc((P)); for (const k in o) { if (typeof o[k] !== 'number') continue; if (DMG_KEYS.includes(k)) o[k] = Math.round(o[k] * dm); else if (SIZE_KEYS.includes(k)) o[k] = Math.round(o[k] * sm); else if (tm && DUR_KEYS.includes(k) && !(k === 'life' && o.spd)) o[k] = +(o[k] * tm).toFixed(2); } return o; }

const SBAL = { ball: 1.19, flare: 1.22, firefist: 1.15, blackfire: 0.87, raikiri: 1.18, tornado: 1.21, sword3: 1.37, ice: 1.32, water: 1.4, grimoire: 0.81, sand: 1.15, gravity: 1.24, push: 1.29, blades: 1.33, rush: 0.85, haki: 1.4, meteor: 1.2, starfall: 1.24, sakura: 1.21, icedrag: 1.39, kidobolt: 1.22, flamek: 1.4, quincy: 0.85, blackflash: 0.76, purple: 1.15, red: 1.4, blue: 1.23, dismantle: 0.85, serious: 1.19, halfhalf: 1.28, explode: 1.32, ora: 0.83, timestop: 1.29, asura: 1.19, galick: 1.33, laxus: 1.16 };
const WBAL = {katar: 1.25, energy: 1.22, sawblade: 1.3, staff: 1.25, halberd: 1.3, scythe: 1.3, kusari: 1.3, hammer: 0.8, anchor: 0.77, fan: 1.3, pistol: 0.75, duals: 0.77, smg: 0.8, grenade: 0.68, stars: 0.68, kunai: 0.68, boomer: 0.68, eagle: 1.22, bracer: 1.3, tekko: 1.22, broad: 1.01, scim: 1.03, peach: 0.82, twinsw: 1.25, ji: 1.11, serpent: 1.21, magestaff: 1.22, ironchain: 1.3, broom: 1.19, daxe: 1.05, mstar: 0.8, pillar: 0.68, tetsubo: 0.72, tower: 1.22, axeshield: 1.15, ironfan: 1.22, dbarrel: 0.8, laser: 0.75, nailgun: 0.94, sling: 0.7, darts: 0.8, firework: 0.75, longbow: 0.8, javelin: 0.75, taxes: 0.7, chakram: 0.77, sonic: 0.68, mantis: 1.22, bagh: 1.3, gladius: 1.25, dao: 1.25, butterfly: 0.82, lumbersaw: 1.25, pike: 1.3, kama: 1.3, reaper: 1.3, bostaff: 1.3, ruyi: 1.3, fork: 1.3, meteorh: 1.3, flail: 1.3, anvil: 0.72, legion: 1.3, warfan: 1.22, magnum: 0.75, railg: 0.78, blowgun: 0.75, repeater: 0.77, shuriken4: 0.74, molotov: 0.82, zangetsu: 1.06, senbon: 0.84, quincyb: 0.72, powerpole: 1.3, tessen: 1.22, triscythe: 1.25, samehada: 1.25, hiraishin: 0.68, antisword: 1.25, odm: 1.3, spiritfinger: 0.68};
// sao sâu nhanh (thay JSON.parse(JSON.stringify()) – cùng ngữ nghĩa với dữ liệu thuần, nhanh hơn nhiều lúc nạp)
function dc(o) { if (o === null || typeof o !== 'object') return o; if (Array.isArray(o)) { const a = new Array(o.length); for (let i = 0; i < o.length; i++) a[i] = dc(o[i]); return a; } const r = {}; for (const k in o) { const v = o[k]; if (v !== undefined && typeof v !== 'function') r[k] = dc(v); } return r; }
export function expand(WEAPONS, SKILLS, WGROUP, SGROUP) {
  // ---- vũ khí gốc mới ----
  const byId = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
  for (const [id, vi, en, tpl, g, r, price, mods, d, de] of NEWW) { const t = byId[tpl], o = dc((t)); const { draw, fire, ...rest } = mods;
    Object.assign(o, rest, { id, vi, en, g, r, price, tpl, d, de }); if (draw) o.draw = { ...o.draw, ...draw }; if (fire) o.fire = { ...o.fire, ...fire }; WEAPONS.push(o); }
  for (const [id, vi, en, tpl, g, r, price, mods, d, de] of SIG_W) { const t = byId[tpl], o = dc((t)); const { draw, fire, ...rest } = mods;
    Object.assign(o, rest, { id, vi, en, g, r, price, tpl, d, de, sig: 1 }); if (draw) o.draw = { ...o.draw, ...draw }; if (fire) o.fire = { ...o.fire, ...fire }; WEAPONS.push(o); }
  for (const s of SIG_S) SKILLS.push(s);
  { const by2 = Object.fromEntries(WEAPONS.map((w) => [w.id, w])); // đợt 24 (xdata.js): mẫu gốc có thể là vũ khí sinh ở trên – w.tpl luôn trỏ về mẫu gốc của data.js
    for (const [id, vi, en, tpl, g, r, price, mods, d, de] of XW) { const t = by2[tpl], o = dc((t)); const { draw, fire, ...rest } = mods; delete o.sig; delete o.d; delete o.de;
      Object.assign(o, rest, { id, vi, en, g, r, price, tpl: t.tpl || tpl, d, de }); if (draw) o.draw = { ...o.draw, ...draw }; if (fire) o.fire = { ...o.fire, ...fire }; WEAPONS.push(o); }
    for (const s of XS) SKILLS.push(dc(s)); }
  // ---- cân bằng vũ khí gốc (đợt 11): hệ số sát thương đo bằng bảng % thắng máy-đấu-máy cấp 6 vs kiếm (/tmp/ad11/ai/t/twall.sh, wfit.sh),
  // kéo 81 vũ khí lệch dải [27 %, 53 %] về gần trung vị ~40 % (giới hạn ×0,68–×1,3 để người chơi vẫn cảm nhận được bản sắc vũ khí). Súng: chỉnh sát thương đạn, giữ ngưỡng khựng 60.
  for (const w of WEAPONS) { const m = WBAL[w.id]; if (!m) continue; if (w.fire) { const o = w.fire.dmg; let v = Math.round(o * m); if (!w.fire.boom) v = o >= 60 ? Math.max(60, v) : Math.min(59, v); w.fire.dmg = v; } else { w.dmg = +(w.dmg * m).toFixed(3); w.bal = m; } }
  // cân bằng chiêu gốc (đợt 11): % thắng kiếm+chiêu vs kiếm+Chưởng khởi đầu (/tmp/ad11/ai/t/sw.mjs) – chiêu hiếm phải đáng tiền hơn: mục tiêu ~48 % + 1,5 %/bậc hiếm; chỉnh sát thương (biến thể Cực Hạn/Thần Tốc kế thừa)
  for (const sk of SKILLS) { const m = SBAL[sk.id]; if (m && sk.p && sk.p.dmg) { sk.p.dmg = Math.round(sk.p.dmg * m); sk.bal = m; } }
  const baseW = WEAPONS.slice(), baseS = SKILLS.slice();
  // ---- vũ khí hệ nguyên tố: mỗi vũ khí gốc × 10 hệ ----
  for (const w of baseW) for (const e of ELEMS) {
    const o = dc((w)), d = o.draw || { t: 'none' };
    o.id = w.id + '_' + e.id; o.base = w.id; o.el = e.id; delete o.tpl; o.tpl = w.tpl;
    o.vi = (w.id === 'fist' ? 'Quyền' : w.vi) + ' ' + e.wv; o.en = e.en + ' ' + (w.id === 'fist' ? 'Fists' : w.en);
    o.r = Math.max(w.r, e.r); o.price = r50((w.price || 250) * 1.7 + 350 + o.r * 60);
    o.on = { ...(w.on || {}), ...e.w };
    if (o.fire) o.fire.dmg = Math.round(o.fire.dmg * 1.03); else o.dmg = +(o.dmg * 1.03).toFixed(3);
    o.draw = { ...d, c: d.t === 'none' ? d.c : mix(d.c || '#cccccc', e.c, 0.55), glow: e.c, c0: d.c || null }; // c0: màu gốc – wpn.js vẽ chất liệu thật + hoa văn hệ (không nhuộm cả vũ khí)
    o.d = (w.d ? w.d + ' ' : '') + 'Hệ ' + e.vi + ': ' + e.dv; o.de = (w.de ? w.de + ' ' : '') + e.en + ': ' + e.de;
    WEAPONS.push(o);
  }
  // ---- chiêu nguyên tố: mỗi kiểu chiêu × 10 hệ ----
  for (const f of FORMS) for (const e of ELEMS) {
    const P = dc((f.p)); if (f.id === 'chuong' && e.id === 'quang') P.w = 56;
    const r = Math.min(7, Math.max(e.r, Math.round(f.price / 300) - 1));
    SKILLS.push({ id: e.id + '_' + f.id, form: f.id, fvi: f.vi, fen: f.en, vi: e.vi + ' ' + f.vi, en: e.se + ' ' + f.en, g: f.ult ? 'ult' : e.g, r, price: r50(f.price + r * 90), cost: f.cost, cd: f.cd, cast: f.cast, c: e.c, icon: f.icon, t: f.t, p: P, on: { ...e.s }, el: e.id,
      d: f.dv + ' ' + e.vi.toLowerCase() + '. ' + e.dv, de: f.de + ' ' + e.se.toLowerCase() + '. ' + e.de });
  }
  // ---- biến thể của chiêu gốc: Cực Hạn (mạnh, to hơn) và Thần Tốc (vận nhanh, hồi nhanh) ----
  for (const s of baseS) {
    const buff = s.t === 'buff' || s.t === 'clone' || s.t === 'counter' || !!s.xb;
    SKILLS.push({ ...s, id: s.id + '_max', base: s.id, vi: s.vi + ' · Cực Hạn', en: s.en + ' Max', r: Math.min(7, s.r + 2), price: r50((s.price || 300) * 2 + 800), cost: Math.min(100, s.cost + 15), cd: +(s.cd * (s.cost + 15 > 100 ? 1.4 : 1.25)).toFixed(1), cast: +Math.min(s.cast * 1.15, s.g === 'ult' || s.cast >= 0.7 ? 0.9 : 0.66).toFixed(2), // gồng không quá lâu: chiêu thường ≤ 0,66 s, tối thượng ≤ 0,9 s
      p: scaleP(s.p, buff ? 1.3 : 1.38, 1.22, buff ? 1.35 : 0), d: s.d + ' Bản Cực Hạn: sát thương và phạm vi lớn hơn, tốn khí hơn.', de: s.de + ' Max version: more damage and size, costs more ki.' });
    SKILLS.push({ ...s, id: s.id + '_swift', base: s.id, vi: s.vi + ' · Thần Tốc', en: 'Swift ' + s.en, r: Math.min(7, s.r + 1), price: r50((s.price || 300) * 1.5 + 500), cost: Math.max(15, Math.round(s.cost * (s.cost >= 80 ? 0.92 : 0.85))), cd: +(s.cd * (s.cost >= 80 ? 0.8 : 0.65)).toFixed(1), cast: +Math.max(0.08, s.cast * 0.55).toFixed(2),
      p: scaleP(s.p, buff ? 1 : 0.68, 1, buff ? 0.8 : 0), d: s.d + ' Bản Thần Tốc: vận chiêu nhanh, hồi chiêu nhanh, sát thương thấp hơn.', de: s.de + ' Swift version: fast cast and cooldown, less damage.' });
  }
  if (!SGROUP.some((g) => g[0] === 'venom')) SGROUP.splice(SGROUP.length - 1, 0, ['venom', 'Độc', 'Venom'], ['blood', 'Huyết', 'Blood']);
}
