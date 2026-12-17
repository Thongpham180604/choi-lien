// Chiến Hồn – kho đồ mở rộng: sinh thêm vũ khí hệ nguyên tố và chiêu thức từ bảng hệ × kiểu chiêu.
// Mọi tên, hình và cơ chế đều của riêng game. Hàm expand() được data.js gọi một lần lúc nạp.

// Hệ nguyên tố. w: hiệu ứng khi vũ khí đánh trúng · s: hiệu ứng khi chiêu đánh trúng · r: vùng bán (vũ khí)
export const ELEMS = [
  { id: 'hoa', vi: 'Hỏa', wv: 'Hỏa Diệm', en: 'Blazing', se: 'Blaze', c: '#ff7a3a', g: 'fire', r: 4, w: { burn: 2, burnDps: 10 }, s: { burn: 3, burnDps: 18 }, dv: 'Trúng thì bỏng, mất máu dần.', de: 'Hits burn over time.' },
  { id: 'bang', vi: 'Băng', wv: 'Hàn Băng', en: 'Frost', se: 'Frost', c: '#9fe3ff', g: 'ice', r: 3, w: { slow: 1 }, s: { slow: 2.2 }, dv: 'Trúng thì bị chậm.', de: 'Hits slow the target.' },
  { id: 'loi', vi: 'Lôi', wv: 'Lôi Điện', en: 'Storm', se: 'Thunder', c: '#f2e14e', g: 'bolt', r: 5, w: { shock: 0.12 }, s: { shock: 0.35 }, dv: 'Có khả năng giật điện làm choáng thêm.', de: 'Chance to shock and stun longer.' },
  { id: 'phong', vi: 'Phong', wv: 'Cuồng Phong', en: 'Gale', se: 'Gale', c: '#bdf2dc', g: 'wind', r: 1, w: { kb: 1.3 }, s: { kb: 1.35 }, dv: 'Đánh bật đối thủ xa hơn.', de: 'Knocks foes much farther.' },
  { id: 'tho', vi: 'Thổ', wv: 'Bàn Thạch', en: 'Stone', se: 'Stone', c: '#c9a46a', g: 'earth', r: 0, w: { guard: 1.6 }, s: { guard: 1.8 }, dv: 'Phá thủ cực mạnh.', de: 'Crushes guards.' },
  { id: 'am', vi: 'Ám', wv: 'Hắc Ám', en: 'Shadow', se: 'Shadow', c: '#8a5ad8', g: 'dark', r: 7, w: { root: 0.25 }, s: { root: 0.6 }, dv: 'Trúng thì bị trói chân một chút.', de: 'Hits briefly root the target.' },
  { id: 'quang', vi: 'Quang', wv: 'Thánh Quang', en: 'Radiant', se: 'Radiant', c: '#fff6a8', g: 'ki', r: 6, w: { crit: 0.15 }, s: { crit: 0.22 }, dv: 'Có khả năng chí mạng (x1,8 sát thương).', de: 'Chance to crit for 1.8× damage.' },
  { id: 'doc', vi: 'Độc', wv: 'Kịch Độc', en: 'Venom', se: 'Venom', c: '#7cf29a', g: 'venom', r: 2, w: { burn: 4, burnDps: 6, poison: 1 }, s: { burn: 5, burnDps: 11, poison: 1 }, dv: 'Trúng độc, mất máu lâu dài.', de: 'Poisons for a long time.' },
  { id: 'huyet', vi: 'Huyết', wv: 'Huyết Ma', en: 'Crimson', se: 'Crimson', c: '#e8536f', g: 'blood', r: 2, w: { leech: 0.08 }, s: { leech: 0.18 }, dv: 'Hút máu: hồi máu theo sát thương gây ra.', de: 'Lifesteal: heal from damage dealt.' },
  { id: 'thuy', vi: 'Thủy', wv: 'Thủy Triều', en: 'Tidal', se: 'Tidal', c: '#5ab8ff', g: 'ice', r: 6, w: { slow: 0.6, kb: 1.15 }, s: { slow: 1.2, kb: 1.15 }, dv: 'Sóng nước đẩy lùi và làm chậm.', de: 'Pushes back and slows.' }
];
export const ELEM = Object.fromEntries(ELEMS.map((e) => [e.id, e]));

// trộn màu hex
function mix(a, b, t) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a.length === 4 ? '#' + a[1] + a[1] + a[2] + a[2] + a[3] + a[3] : a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
const r50 = (v) => Math.round(v / 50) * 50;

// Kiểu chiêu dùng chung cho mọi hệ (hình vẽ tô theo màu hệ)
const FORMS = [
  { id: 'cau', vi: 'Cầu', en: 'Orb', icon: '●', t: 'proj', cost: 30, cd: 6, cast: 0.3, price: 450, p: { k: 'kiball', spd: 1000, dmg: 96, r: 18, life: 1.1, kb: [260, -90] }, dv: 'Phóng một quả cầu', de: 'Hurl a single' },
  { id: 'lien', vi: 'Liên Hoàn Đạn', en: 'Barrage', icon: '⁘', t: 'proj', cost: 35, cd: 7, cast: 0.2, price: 550, p: { k: 'kiball', spd: 1150, dmg: 22, r: 10, n: 8, gap: 0.07, spread: 0.16, life: 0.9, kb: [80, -20] }, dv: 'Bắn liên tục tám viên đạn', de: 'Rapid-fire eight shots of' },
  { id: 'luan', vi: 'Phi Luân', en: 'Disc', icon: '◍', t: 'proj', cost: 30, cd: 6, cast: 0.35, price: 600, p: { k: 'disc', spd: 900, dmg: 88, r: 22, life: 1.4, pierce: 1, kb: [180, -60] }, dv: 'Ném đĩa xoay xuyên thấu bằng năng lượng', de: 'Throw a piercing spinning disc of' },
  { id: 'tram', vi: 'Nguyệt Trảm', en: 'Crescent', icon: '☾', t: 'proj', cost: 40, cd: 7, cast: 0.35, price: 750, p: { k: 'crescent', spd: 1050, dmg: 118, w: 40, h: 150, life: 0.9, pierce: 1, kb: [420, -160] }, dv: 'Vung tay phóng vầng trăng khí', de: 'Slash out a crescent wave of' },
  { id: 'chuong', vi: 'Thần Chưởng', en: 'Cannon', icon: '≋', t: 'beam', cost: 45, cd: 8, cast: 0.55, price: 900, p: { dmg: 27, w: 48, dur: 0.95 }, dv: 'Tụ khí rồi phóng luồng chưởng dài', de: 'Charge and fire a long beam of' },
  { id: 'xung', vi: 'Xung Kích', en: 'Rush', icon: '➹', t: 'dash', cost: 35, cd: 6, cast: 0.3, price: 650, p: { dmg: 165, spd: 980, dur: 0.42, r: 26, kb: [760, -320], k: 'orb' }, dv: 'Bọc thân trong khối cầu rồi lao thẳng tới bằng', de: 'Wrap yourself in a sphere and charge forward with' },
  { id: 'tru', vi: 'Thiên Trụ', en: 'Pillar', icon: '⇓', t: 'strike', cost: 40, cd: 8, cast: 0.35, price: 800, p: { k: 'bolt', delay: 0.5, w: 80, dmg: 185, stun: 0.8, down: 1 }, dv: 'Gọi cột năng lượng từ trời giáng xuống chỗ đối thủ, hệ', de: 'Call down a pillar from the sky onto your foe, made of' },
  { id: 'vu', vi: 'Vũ', en: 'Rain', icon: '⇊', t: 'rain', cost: 50, cd: 11, cast: 0.45, price: 1000, p: { k: 'kiball', r: 16, n: 12, gap: 0.08, dmg: 34, spread: 360 }, dv: 'Trút mưa đạn xuống quanh đối thủ, hệ', de: 'Rain down shots around your foe, made of' },
  { id: 'bao', vi: 'Bộc Phá', en: 'Burst', icon: '✹', t: 'wave', cost: 40, cd: 10, cast: 0.35, price: 750, p: { r: 360, dmg: 76, stun: 0.7, kb: [520, -280] }, dv: 'Bùng nổ quanh thân, hất văng mọi kẻ địch gần đó bằng', de: 'Explode around you, blasting away nearby foes with' },
  { id: 'loc', vi: 'Toàn Phong', en: 'Cyclone', icon: '๑', t: 'proj', cost: 35, cd: 7, cast: 0.35, price: 650, p: { k: 'tornado', spd: 380, w: 70, h: 170, dmg: 18, life: 2.2, multi: 0.2, lift: 1 }, dv: 'Tạo cơn lốc trôi tới, cuốn đối thủ lên, hệ', de: 'Send a cyclone that lifts foes, made of' },
  { id: 'long', vi: 'Long Quyển', en: 'Dragon', icon: '♨', t: 'dragon', cost: 55, cd: 12, cast: 0.5, price: 1100, p: { dmg: 125, tint: 1 }, dv: 'Gọi rồng lượn sóng lao tới xuyên qua đối thủ, hệ', de: 'Summon a winding dragon that pierces through, made of' },
  { id: 'tien', vi: 'Thần Tiễn', en: 'Arrow', icon: '➶', t: 'proj', cost: 25, cd: 4, cast: 0.15, price: 500, p: { k: 'kiball', spd: 1700, dmg: 64, r: 8, life: 0.8, pierce: 1, kb: [200, -40] }, dv: 'Bắn mũi tên năng lượng cực nhanh, xuyên qua', de: 'Loose a lightning-fast piercing arrow of' },
  { id: 'liet', vi: 'Liệt Đạn', en: 'Blast', icon: '✺', t: 'proj', cost: 45, cd: 9, cast: 0.4, price: 850, p: { k: 'kiball', spd: 800, dmg: 70, r: 22, life: 1.2, boom: 95, kb: [420, -300] }, dv: 'Phóng khối năng lượng nổ tung khi chạm, hệ', de: 'Launch an exploding bolt of' },
  { id: 'thien', vi: 'Thiên Cầu', en: 'Star', icon: '☀', t: 'meteor', cost: 85, cd: 25, cast: 0.9, price: 2000, ult: 1, p: { dmg: 330, boom: 230, r: 60, k: 'spirit', fall: 1.2, kb: [760, -760], tint: 1 }, dv: 'Tụ năng lượng thành quả cầu khổng lồ rồi giáng xuống, hệ', de: 'Gather a giant sphere and slam it down, made of' }
];


// Vũ khí gốc mới (mỗi món là loại riêng, kế thừa khung đòn của một vũ khí mẫu rồi chỉnh thông số, hình dáng)
// [id, vi, en, mẫu, nhóm, vùng, giá, chỉnh, mô tả vi, mô tả en]
const NEWW = [
  // Võ tay
  ['spikek', 'Quyền Sáo Gai', 'Spiked Knuckles', 'gaunt', 'hand', 2, 600, { dmg: 1.42, spd: 1.25, draw: { c: '#c9a46a' } }, 'Đấm nhanh hơn găng sắt, gai cắm sâu.', 'Faster than gauntlets, with biting spikes.'],
  ['hookc', 'Thiết Trảo Móc', 'Hook Claws', 'claws', 'hand', 3, 800, { dmg: 0.74, reach: 66, chain: ['slash', 'slash2', 'slash', 'lash'], draw: { c: '#8a93a8' } }, 'Vuốt dài có móc, đòn cuối kéo giật.', 'Long hooked claws with a yanking finisher.'],
  ['stoneg', 'Găng Đá Tảng', 'Boulder Fists', 'gaunt', 'hand', 5, 1100, { dmg: 2.05, spd: 0.9, wt: 0.8, chain: ['jab', 'smash'], heavy: 'slam', draw: { c: '#7a6a5a' } }, 'Hai nắm đấm đá: chậm nhưng mỗi cú như búa.', 'Stone fists: slow, but every punch lands like a hammer.'],
  ['eagle', 'Vuốt Ưng', 'Eagle Talons', 'claws', 'hand', 6, 1000, { dmg: 0.7, spd: 1.65, chain: ['slash', 'slash2', 'slash', 'slash2', 'slash', 'uppercut'], draw: { c: '#f2c14e' } }, 'Combo 6 đòn cực nhanh.', 'A blistering six-hit combo.'],
  ['bracer', 'Hộ Uyển Thép', 'Steel Bracers', 'tonfa', 'hand', 2, 550, { block: 0.7, dmg: 0.85, draw: { c: '#8a93a8' } }, 'Đỡ đòn rất chắc (giảm 70% sát thương khi đỡ).', 'Rock-solid blocking (70% less chip damage).'],
  ['sansetsu', 'Côn Tam Khúc', 'Three-Section Staff', 'nunchaku', 'hand', 5, 950, { reach: 96, spd: 1.3, dmg: 0.66, chain: ['slash', 'spin', 'slash2', 'spin'], draw: { len: 44, w: 7, c: '#8a6440' } }, 'Dài hơn côn nhị khúc, quét vòng rộng.', 'Longer than nunchaku, with wide sweeps.'],
  ['tekko', 'Thủ Đao', 'Push Daggers', 'katar', 'hand', 3, 700, { dmg: 0.86, spd: 1.45, draw: { c: '#dfe6f2' } }, 'Dao đẩy cầm ngang, đâm liên hồi.', 'Fist-held push daggers for rapid stabs.'],
  // Kiếm và dao
  ['shortsw', 'Đoản Kiếm', 'Short Sword', 'sword', 'blade', 0, 200, { reach: 74, spd: 1.2, dmg: 0.8, draw: { len: 54 } }, 'Ngắn, nhanh, dễ làm quen.', 'Short, quick and easy to learn.'],
  ['broad', 'Kiếm Bản Rộng', 'Broadsword', 'sword', 'blade', 2, 650, { reach: 92, spd: 0.95, dmg: 1.08, wt: 0.5, draw: { len: 76, w: 11 } }, 'Lưỡi to bản, chém nặng tay.', 'A wide blade that hits hard.'],
  ['machete', 'Mã Tấu', 'Machete', 'cleaver', 'blade', 1, 400, { reach: 80, spd: 1.1, dmg: 0.95, wt: 0.4, draw: { len: 64, w: 14, c: '#c9d0de' } }, 'Phát quang bụi rậm, phát luôn đối thủ.', 'Clears jungle and opponents alike.'],
  ['scim', 'Loan Đao', 'Scimitar', 'katana', 'blade', 4, 850, { reach: 90, spd: 1.15, dmg: 0.66, draw: { len: 74, w: 7, curve: 2 } }, 'Lưỡi cong sâu, chém lướt.', 'A deeply curved slicing blade.'],
  ['longsw', 'Trường Kiếm', 'Longsword', 'sword', 'blade', 3, 800, { reach: 108, spd: 0.95, dmg: 0.98, wt: 0.5, chain: ['slash', 'slash2', 'thrust', 'spin'], draw: { len: 96, w: 6 } }, 'Tầm xa, combo 4 đòn có xoay người.', 'Long reach with a four-hit spinning combo.'],
  ['bamboo', 'Kiếm Tre', 'Bamboo Sword', 'sword', 'blade', 1, 150, { reach: 90, spd: 1.3, dmg: 0.62, wt: 0.1, draw: { len: 78, w: 5, c: '#c9b26a' } }, 'Kiếm tập nhẹ hều, đánh nhanh.', 'A featherweight training sword.'],
  ['dragonc', 'Đồ Long Đao', 'Dragon Cleaver', 'great', 'blade', 7, 1900, { reach: 132, spd: 0.68, dmg: 1.2, wt: 1, draw: { len: 118, w: 18, c: '#b8bfcc' } }, 'Đao khổng lồ, mỗi nhát quét sạch phía trước.', 'A colossal blade that sweeps all before it.'],
  ['serrate', 'Kiếm Răng Cưa', 'Serrated Blade', 'sawblade', 'blade', 4, 1000, { spd: 1, dmg: 0.8, chain: ['saw', 'slash2', 'thrust'], draw: { len: 66, w: 12, c: '#9aa0b0' } }, 'Răng cưa nghiến nhiều nhát nhỏ.', 'Teeth that grind in many small cuts.'],
  ['willow', 'Liễu Diệp Đao', 'Willow-Leaf Saber', 'katana', 'blade', 2, 600, { reach: 86, spd: 1.25, dmg: 0.56, draw: { len: 70, w: 6, curve: 1, c: '#e8ecf6' } }, 'Đao lá liễu mỏng nhẹ.', 'A slim, light willow-leaf saber.'],
  ['peach', 'Kiếm Gỗ Đào', 'Peachwood Sword', 'sword', 'blade', 6, 700, { spd: 1.15, dmg: 0.88, draw: { c: '#d89a7a' } }, 'Kiếm gỗ trừ tà của thầy pháp.', 'An exorcist’s peachwood sword.'],
  ['crystal', 'Kiếm Pha Lê', 'Crystal Sword', 'sword', 'blade', 7, 1500, { spd: 1.15, dmg: 1.02, draw: { len: 80, w: 7, c: '#bfe8ff' } }, 'Trong suốt, sắc và nhẹ.', 'Clear, sharp and light.'],
  ['kukri', 'Dao Quắm', 'Kukri', 'dagger', 'blade', 4, 450, { reach: 66, dmg: 0.72, spd: 1.35, draw: { len: 38, w: 9, curve: 2 } }, 'Dao quắm cong, cận chiến hung hãn.', 'A curved knife for savage close combat.'],
  ['twinsw', 'Song Kiếm Ngắn', 'Twin Shortswords', 'twin', 'blade', 4, 900, { reach: 76, dmg: 0.7, draw: { len: 56 } }, 'Hai kiếm ngắn, dài tay hơn song đao.', 'Two shortswords with more reach than twin blades.'],
  ['nodachi', 'Đại Thái Đao', 'Field Katana', 'katana', 'blade', 5, 1300, { reach: 118, spd: 1, dmg: 0.72, wt: 0.5, draw: { len: 104, w: 5 } }, 'Thái đao cực dài, chém từ xa.', 'An extra-long katana that cuts from afar.'],
  ['lightsab', 'Song Kiếm Quang Tử', 'Twin Photon Sabers', 'energy', 'blade', 7, 2200, { reach: 84, spd: 1.45, dmg: 0.46, chain: ['slash', 'slash2', 'slash', 'spin', 'thrust'], draw: { twin: 1, len: 64, c: '#ff5a8a' } }, 'Hai lưỡi năng lượng, combo 5 đòn.', 'Two energy blades with a five-hit combo.'],
  // Cán dài
  ['lance', 'Thương Bạc', 'Silver Lance', 'spear', 'pole', 3, 750, { reach: 148, dmg: 1.1, spd: 0.95, draw: { c: '#9aa6c0' } }, 'Thương dài nhất, đâm lao tới.', 'The longest lance, with charging thrusts.'],
  ['longstaff', 'Trường Côn', 'Long Staff', 'staff', 'pole', 1, 350, { reach: 128, dmg: 0.6, draw: { len: 134, c: '#8a6440' } }, 'Côn dài quét vòng.', 'A long sweeping staff.'],
  ['ji', 'Phương Thiên Kích', 'Crescent Halberd', 'halberd', 'pole', 6, 1500, { reach: 146, dmg: 0.8, spd: 0.82, draw: { len: 138, c: '#7a1a2a' } }, 'Kích hai lưỡi trăng, uy lực lớn.', 'A twin-crescent halberd of great power.'],
  ['serpent', 'Xà Mâu', 'Serpent Spear', 'spear', 'pole', 4, 950, { reach: 140, dmg: 1.05, chain: ['thrust', 'rapid', 'thrust', 'spin'], draw: { c: '#3a5a3a', tip: 'spear' } }, 'Mũi giáo uốn như rắn, đâm liên hoàn.', 'A snake-tongued spear for chained thrusts.'],
  ['magestaff', 'Pháp Trượng', 'Mage Staff', 'staff', 'pole', 6, 900, { reach: 110, dmg: 0.6, chain: ['thrust', 'slash', 'spin'], heavy: 'smash', draw: { c: '#6c58bf', tip: 'mace' } }, 'Gậy phép đầu cầu, hồi khí cho chiêu.', 'An orb-topped staff for spellcasters.'],
  ['harpoon', 'Lao Móc', 'Harpoon', 'trident', 'pole', 6, 800, { reach: 136, dmg: 1.2, draw: { c: '#5a7a8a', tip: 'spear' } }, 'Lao săn cá voi, đâm xuyên.', 'A whaling harpoon that skewers.'],
  ['dscythe', 'Song Liêm', 'Twin Scythe', 'scythe', 'pole', 7, 1700, { reach: 120, dmg: 0.5, spd: 1, chain: ['spin', 'slash', 'spin', 'spin'], draw: { both: 1, c: '#2a1a3a' } }, 'Lưỡi hái hai đầu, xoay như cối xay gió.', 'A double-ended scythe that whirls like a windmill.'],
  ['leather', 'Roi Da', 'Leather Whip', 'whip', 'pole', 2, 350, { reach: 170, dmg: 0.42, spd: 1.15, draw: { c: '#8a5a3a' } }, 'Roi da nhanh, quất xa.', 'A quick, long leather whip.'],
  ['ironchain', 'Xích Sắt', 'Iron Chain', 'whip', 'pole', 5, 850, { reach: 160, dmg: 0.62, spd: 0.9, wt: 0.4, draw: { c: '#8a93a8' } }, 'Xích sắt nặng, quất là văng.', 'A heavy iron chain that sends foes flying.'],
  ['oar', 'Mái Chèo', 'Oar', 'bat', 'pole', 6, 300, { reach: 108, dmg: 1.08, spd: 0.95, draw: { len: 98, c: '#a07a50' } }, 'Mái chèo của dân chài, vụt rất xa.', 'A fisher’s oar with a long, heavy swing.'],
  ['broom', 'Chổi Thần', 'Witch Broom', 'staff', 'pole', 2, 250, { dmg: 0.52, spd: 1.2, draw: { c: '#c9a46a' } }, 'Cây chổi quét sạch kẻ thù.', 'Sweeps foes away.'],
  // Vũ khí nặng
  ['daxe', 'Rìu Hai Lưỡi', 'Double Axe', 'axe', 'heavy', 4, 900, { dmg: 1.3, spd: 0.85, wt: 0.8, draw: { len: 80, c: '#5a4636' } }, 'Rìu hai lưỡi, chém nặng.', 'A double-bladed axe with heavy chops.'],
  ['forge', 'Búa Rèn', 'Forge Hammer', 'hammer', 'heavy', 4, 800, { dmg: 1.8, spd: 0.8, draw: { len: 72, c: '#3a3a44' } }, 'Búa thợ rèn, nhanh hơn búa tạ.', 'A smith’s hammer, quicker than a warhammer.'],
  ['mstar', 'Chùy Sao Băng', 'Morning Star', 'mace', 'heavy', 5, 950, { dmg: 1.25, spd: 0.88, chain: ['slash', 'smash', 'slash2', 'smash'], draw: { len: 70, c: '#5a5470' } }, 'Chùy gai tròn, combo đập liên tục.', 'A spiked ball with relentless smashes.'],
  ['pillar', 'Cột Đá', 'Stone Pillar', 'bat', 'heavy', 3, 1100, { reach: 112, dmg: 2.4, spd: 0.6, wt: 1, chain: ['smash', 'slam'], heavy: 'slam', draw: { len: 100, c: '#8a8a8a' } }, 'Nhổ cả cột đá lên làm vũ khí.', 'Rip up a stone pillar and swing it.'],
  ['club', 'Gậy Gai', 'Spiked Club', 'bat', 'heavy', 2, 400, { dmg: 1.3, spd: 0.98, draw: { c: '#7a5a3a' } }, 'Gậy gỗ đóng đinh.', 'A wooden club studded with nails.'],
  ['pipe', 'Ống Thép', 'Steel Pipe', 'bat', 'heavy', 2, 200, { dmg: 1.1, spd: 1.08, draw: { len: 80, c: '#8a93a8' } }, 'Vũ khí đường phố.', 'A street fighter’s favourite.'],
  ['wrench', 'Cờ Lê Khổng Lồ', 'Giant Wrench', 'hammer', 'heavy', 5, 850, { dmg: 1.7, spd: 0.85, draw: { len: 70, c: '#9aa0b0' } }, 'Cờ lê của thợ máy, gõ là móp.', 'A mechanic’s wrench that dents whatever it hits.'],
  ['pick', 'Cuốc Chim', 'Pickaxe', 'axe', 'heavy', 3, 600, { dmg: 1.2, reach: 92, chain: ['slash', 'smash'], draw: { c: '#6b4f3a', tip: 'axe' } }, 'Cuốc của thợ mỏ, bổ xuyên giáp.', 'A miner’s pick that cracks armor.'],
  ['tetsubo', 'Thiết Bổng', 'Iron Kanabo', 'hammer', 'heavy', 6, 1400, { reach: 110, dmg: 2.3, spd: 0.66, draw: { len: 96, c: '#2a2a34', tip: 'mace' } }, 'Bổng sắt của quỷ, đập là nát.', 'An ogre’s iron club.'],
  // Khiên và quạt
  ['tower', 'Khiên Tháp', 'Tower Shield', 'sshield', 'shield', 5, 1100, { block: 0.95, spd: 0.85, dmg: 0.95, wt: 0.9, draw: { c: '#9aa0b0' } }, 'Đỡ gần như mọi đòn (giảm 95% khi đỡ).', 'Blocks nearly everything (95% less when guarding).'],
  ['axeshield', 'Rìu Và Khiên Tròn', 'Axe & Round Shield', 'sshield', 'shield', 3, 900, { dmg: 1.05, block: 0.7, draw: { len: 58, c: '#c9a46a' } }, 'Rìu ngắn kèm khiên gỗ.', 'A hand axe with a wooden buckler.'],
  ['ironfan', 'Quạt Sắt', 'Iron Fan', 'fan', 'shield', 4, 950, { dmg: 0.78, block: 0.6, spd: 1.2, draw: { c: '#5a5470' } }, 'Quạt nan sắt, vừa đỡ vừa chém.', 'An iron-ribbed fan that blocks and cuts.'],
  ['umbrella', 'Ô Chiến', 'Battle Umbrella', 'fan', 'shield', 2, 500, { dmg: 0.68, block: 0.55, reach: 88, draw: { c: '#5ad8ff' } }, 'Chiếc ô bung ra làm khiên.', 'An umbrella that opens into a shield.'],
  ['spikesh', 'Khiên Gai', 'Spiked Shield', 'sshield', 'shield', 6, 1200, { dmg: 1.1, block: 0.75, chain: ['bash', 'slash', 'bash'], draw: { c: '#7a3a3a' } }, 'Đỡ xong đập khiên gai vào mặt.', 'Block, then smash with spikes.'],
  // Súng và phóng
  ['hunter', 'Súng Săn', 'Hunting Rifle', 'rifle', 'gun', 1, 600, { fire: { dmg: 70, rate: 0.7, mag: 5, reload: 1.5 }, draw: { c: '#6b4f3a' } }, 'Súng trường săn bắn, chính xác.', 'An accurate hunting rifle.'],
  ['dbarrel', 'Súng Hai Nòng', 'Double-Barrel', 'shotgun', 'gun', 3, 900, { fire: { n: 9, rate: 0.55, mag: 2, reload: 1.4, dmg: 24 }, draw: { c: '#3a3a44' } }, 'Hai phát liền cực mạnh rồi nạp.', 'Two devastating blasts, then reload.'],
  ['assault', 'Súng Trường Tự Động', 'Assault Rifle', 'smg', 'gun', 5, 1300, { fire: { rate: 0.11, dmg: 26, spread: 0.05, mag: 30, reload: 1.6 }, draw: { len: 48, c: '#3d4a3a' } }, 'Bắn loạt ổn định, tầm xa.', 'Steady full-auto fire at range.'],
  ['laser', 'Súng Laser', 'Laser Rifle', 'rifle', 'gun', 7, 1800, { fire: { p: 'rail', rate: 0.35, dmg: 46, mag: 12, reload: 1.3, pierce: 1 }, draw: { c: '#5ad8ff', coil: 1 } }, 'Tia laser xuyên thấu bắn nhanh.', 'Fast piercing laser shots.'],
  ['watergun', 'Súng Nước Áp Lực', 'Pressure Water Gun', 'freeze', 'gun', 6, 600, { fire: { dmg: 12, slow: 0.8, kb: 140 }, draw: { c: '#5ab8ff' } }, 'Phun nước làm chậm và đẩy lùi.', 'Sprays water that slows and pushes back.'],
  ['nailgun', 'Súng Bắn Đinh', 'Nail Gun', 'smg', 'gun', 4, 700, { fire: { rate: 0.12, dmg: 22, spread: 0.04, mag: 40, p: 'kunai' }, draw: { c: '#f2c14e' } }, 'Bắn đinh liên tục.', 'A rapid stream of nails.'],
  ['sling', 'Ná Cao Su', 'Slingshot', 'bow', 'gun', 0, 150, { fire: { dmg: 40, rate: 0.45, p: 'pellet', grav: 600, spd: 1000 }, draw: { c: '#c97a3a' } }, 'Ná bắn đá của trẻ trâu.', 'A kid’s pebble slingshot.'],
  ['darts', 'Phi Châm', 'Needle Darts', 'kunai', 'gun', 2, 450, { fire: { dmg: 20, rate: 0.14, n: 1 } }, 'Phi châm nhỏ, bắn cực nhanh.', 'Tiny needles thrown very fast.'],
  ['handcan', 'Đại Bác Tay', 'Hand Cannon', 'bazooka', 'gun', 6, 1600, { fire: { dmg: 120, boom: 120, rate: 1.9, p: 'grenade', grav: 400, spd: 900 }, draw: { c: '#3a3a44' } }, 'Đại bác cầm tay, nổ cực lớn.', 'A handheld cannon with a huge blast.'],
  ['firework', 'Pháo Hoa Liên Thanh', 'Firework Launcher', 'grenade', 'gun', 6, 1100, { fire: { n: 3, spread: 0.18, dmg: 34, boom: 60, rate: 1.2, mag: 6 }, draw: { c: '#e8536f' } }, 'Bắn chùm pháo hoa nổ lốp bốp.', 'Fires bursting clusters of fireworks.'],
  ['longbow', 'Trường Cung', 'Longbow', 'bow', 'gun', 3, 700, { fire: { dmg: 92, rate: 0.85, spd: 1500, pierce: 1 }, draw: { len: 74, c: '#6b4f3a' } }, 'Cung dài, mũi tên xuyên thấu.', 'A longbow whose arrows pierce through.'],
  ['javelin', 'Lao Phóng', 'Javelins', 'kunai', 'gun', 5, 800, { fire: { dmg: 78, rate: 0.6, spd: 1200, grav: 380, pierce: 1, kb: 300 } }, 'Phóng lao nặng, xuyên và đẩy lùi.', 'Heavy javelins that pierce and knock back.'],
  ['taxes', 'Rìu Ném', 'Throwing Axes', 'boomer', 'gun', 4, 750, { fire: { dmg: 58, rate: 0.6, back: 0, pierce: 0, grav: 700, spd: 1000 } }, 'Ném rìu xoay vòng, rơi theo đường cong.', 'Spinning axes thrown in an arc.'],
  ['chakram', 'Vòng Phi Đao', 'Chakram', 'boomer', 'gun', 7, 1200, { fire: { dmg: 52, rate: 0.55, spd: 1100 } }, 'Vòng thép bay đi rồi quay về.', 'A steel ring that flies out and returns.'],
  ['sonic', 'Súng Sóng Âm', 'Sonic Blaster', 'plasma', 'gun', 5, 1300, { fire: { dmg: 40, rate: 0.4, kb: 420, p: 'frost', spd: 1100 }, draw: { c: '#bdf2dc' } }, 'Sóng âm đẩy văng đối thủ.', 'Sound waves that blast foes back.']
];

// Hệ số nhân thông số khi nâng cấp/biến thể chiêu
const DMG_KEYS = ['dmg', 'crush', 'amt', 'hp'], SIZE_KEYS = ['r', 'w', 'boom', 'h', 'len'], DUR_KEYS = ['shield', 'heal', 'aura', 'titan', 'life', 'dur', 'root'];
function scaleP(P, dm, sm, tm) { const o = JSON.parse(JSON.stringify(P)); for (const k in o) { if (typeof o[k] !== 'number') continue; if (DMG_KEYS.includes(k)) o[k] = Math.round(o[k] * dm); else if (SIZE_KEYS.includes(k)) o[k] = Math.round(o[k] * sm); else if (tm && DUR_KEYS.includes(k) && !(k === 'life' && o.spd)) o[k] = +(o[k] * tm).toFixed(2); } return o; }

export function expand(WEAPONS, SKILLS, WGROUP, SGROUP) {
  // ---- vũ khí gốc mới ----
  const byId = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
  for (const [id, vi, en, tpl, g, r, price, mods, d, de] of NEWW) { const t = byId[tpl], o = JSON.parse(JSON.stringify(t)); const { draw, fire, ...rest } = mods;
    Object.assign(o, rest, { id, vi, en, g, r, price, tpl, d, de }); if (draw) o.draw = { ...o.draw, ...draw }; if (fire) o.fire = { ...o.fire, ...fire }; WEAPONS.push(o); }
  const baseW = WEAPONS.slice(), baseS = SKILLS.slice();
  // ---- vũ khí hệ nguyên tố: mỗi vũ khí gốc × 10 hệ ----
  for (const w of baseW) for (const e of ELEMS) {
    const o = JSON.parse(JSON.stringify(w)), d = o.draw || { t: 'none' };
    o.id = w.id + '_' + e.id; o.base = w.id; o.el = e.id; delete o.tpl; o.tpl = w.tpl;
    o.vi = (w.id === 'fist' ? 'Quyền' : w.vi) + ' ' + e.wv; o.en = e.en + ' ' + (w.id === 'fist' ? 'Fists' : w.en);
    o.r = Math.max(w.r, e.r); o.price = r50((w.price || 250) * 1.7 + 350 + o.r * 60);
    o.on = { ...e.w };
    if (o.fire) { o.fire.dmg = Math.round(o.fire.dmg * 1.08); o.on = { ...e.w }; } else o.dmg = +(o.dmg * 1.08).toFixed(3);
    o.draw = { ...d, c: d.t === 'none' ? d.c : mix(d.c || '#cccccc', e.c, 0.55), glow: e.c };
    o.d = (w.d ? w.d + ' ' : '') + 'Hệ ' + e.vi + ': ' + e.dv; o.de = (w.de ? w.de + ' ' : '') + e.en + ': ' + e.de;
    WEAPONS.push(o);
  }
  // ---- chiêu nguyên tố: mỗi kiểu chiêu × 10 hệ ----
  for (const f of FORMS) for (const e of ELEMS) {
    const P = JSON.parse(JSON.stringify(f.p)); if (f.id === 'chuong' && e.id === 'quang') P.w = 56;
    const r = Math.min(7, Math.max(e.r, Math.round(f.price / 300) - 1));
    SKILLS.push({ id: e.id + '_' + f.id, form: f.id, fvi: f.vi, fen: f.en, vi: e.vi + ' ' + f.vi, en: e.se + ' ' + f.en, g: f.ult ? 'ult' : e.g, r, price: r50(f.price + r * 90), cost: f.cost, cd: f.cd, cast: f.cast, c: e.c, icon: f.icon, t: f.t, p: P, on: { ...e.s }, el: e.id,
      d: f.dv + ' ' + e.vi.toLowerCase() + '. ' + e.dv, de: f.de + ' ' + e.se.toLowerCase() + '. ' + e.de });
  }
  // ---- biến thể của chiêu gốc: Cực Hạn (mạnh, to hơn) và Thần Tốc (vận nhanh, hồi nhanh) ----
  for (const s of baseS) {
    const buff = s.t === 'buff' || s.t === 'clone' || s.t === 'counter';
    SKILLS.push({ ...s, id: s.id + '_max', base: s.id, vi: s.vi + ' · Cực Hạn', en: s.en + ' Max', r: Math.min(7, s.r + 2), price: r50((s.price || 300) * 2 + 800), cost: Math.min(100, s.cost + 15), cd: +(s.cd * 1.25).toFixed(1), cast: +(s.cast * 1.15).toFixed(2),
      p: scaleP(s.p, buff ? 1.3 : 1.38, 1.22, buff ? 1.35 : 0), d: s.d + ' Bản Cực Hạn: sát thương và phạm vi lớn hơn, tốn khí hơn.', de: s.de + ' Max version: more damage and size, costs more ki.' });
    SKILLS.push({ ...s, id: s.id + '_swift', base: s.id, vi: s.vi + ' · Thần Tốc', en: 'Swift ' + s.en, r: Math.min(7, s.r + 1), price: r50((s.price || 300) * 1.5 + 500), cost: Math.max(15, Math.round(s.cost * 0.8)), cd: +(s.cd * 0.65).toFixed(1), cast: +Math.max(0.08, s.cast * 0.55).toFixed(2),
      p: scaleP(s.p, buff ? 1 : 0.8, 1, buff ? 0.8 : 0), d: s.d + ' Bản Thần Tốc: vận chiêu nhanh, hồi chiêu nhanh, sát thương thấp hơn.', de: s.de + ' Swift version: fast cast and cooldown, less damage.' });
  }
  if (!SGROUP.some((g) => g[0] === 'venom')) SGROUP.splice(SGROUP.length - 1, 0, ['venom', 'Độc', 'Venom'], ['blood', 'Huyết', 'Blood']);
}
