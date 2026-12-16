// Bảo Tàng Nhỏ – logic thuần: phòng trưng bày, cổ vật, thám hiểm, thu nhập, trang trí, nâng cấp, thưởng vắng mặt.
export const VERSION = 1;
export const RAR = [
  { vi: 'Thường', en: 'Common', c: '#8a93a8', m: 1, w: 60 },
  { vi: 'Hiếm', en: 'Uncommon', c: '#3fb47a', m: 2.5, w: 28 },
  { vi: 'Quý', en: 'Rare', c: '#4a8fe0', m: 6, w: 10 },
  { vi: 'Huyền thoại', en: 'Legendary', c: '#e8862a', m: 15, w: 2 }
];
const RP = [0, 0, 0, 1, 1, 2, 2, 3]; // độ hiếm theo vị trí trong phòng
const A = (e, vi, en, story, story_en) => ({ e, vi, en, story, story_en });
export const HALLS = [
  { id: 'fossil', vi: 'Phòng Hóa Thạch', en: 'Fossil Hall', trip: ['Hẻm núi đá đỏ', 'Red rock canyon'], base: 1, cost: 0, wall: '#f3e6d0', floor: '#c8a878', accent: '#b98a5a',
    items: [A('🐚', 'Vỏ ốc cổ', 'Ancient shell', 'Hóa thạch ốc biển 100 triệu năm tuổi.', 'A 100-million-year-old sea snail.'), A('🦴', 'Xương đùi', 'Thigh bone', 'Xương của một loài ăn cỏ khổng lồ.', 'From a giant plant-eater.'), A('🪨', 'Đá in dấu lá', 'Leaf imprint', 'Chiếc lá dương xỉ in trên đá.', 'A fern leaf pressed in stone.'), A('🦷', 'Răng nanh', 'Great fang', 'Chiếc răng dài bằng bàn tay.', 'A tooth as long as a hand.'),
      A('🥚', 'Trứng khủng long', 'Dinosaur egg', 'Quả trứng hóa đá còn nguyên vẹn.', 'A perfectly fossilized egg.'), A('🦣', 'Voi ma mút', 'Mammoth', 'Bộ lông xù từ kỷ băng hà.', 'Shaggy fur from the ice age.'), A('🦕', 'Khủng long cổ dài', 'Long-neck dinosaur', 'Bộ xương dài bằng ba chiếc xe buýt.', 'A skeleton as long as three buses.'), A('🦖', 'Vua bạo chúa', 'Tyrant king', 'Ngôi sao của mọi bảo tàng!', 'The star of every museum!')] },
  { id: 'relic', vi: 'Phòng Cổ Vật', en: 'Relic Hall', trip: ['Kinh thành cổ', 'Ancient capital'], base: 6, cost: 500, wall: '#f6dede', floor: '#a86a5a', accent: '#c84a4a',
    items: [A('🏺', 'Bình gốm', 'Clay vase', 'Bình gốm men nâu thời xưa.', 'An old brown-glazed vase.'), A('🪔', 'Đèn dầu', 'Oil lamp', 'Chiếc đèn soi sáng thư phòng.', 'Once lit a scholar\'s study.'), A('🥁', 'Trống đồng', 'Bronze drum', 'Mặt trống khắc hình chim bay.', 'Engraved with flying birds.'), A('🪭', 'Quạt giấy', 'Paper fan', 'Quạt vẽ tay hoa sen.', 'Hand-painted lotus fan.'),
      A('⚱️', 'Bình rượu quý', 'Royal urn', 'Bình đựng rượu trong yến tiệc.', 'Served at royal banquets.'), A('🗡️', 'Gươm báu', 'Treasured sword', 'Thanh gươm của một vị tướng.', 'A general\'s blade.'), A('🗿', 'Tượng đá', 'Stone statue', 'Tượng đá bí ẩn từ đảo xa.', 'A mysterious island statue.'), A('👑', 'Vương miện', 'Crown', 'Vương miện nạm ngọc của nhà vua.', 'A jeweled royal crown.')] },
  { id: 'art', vi: 'Phòng Tranh', en: 'Art Gallery', trip: ['Làng họa sĩ', 'Painters\' village'], base: 40, cost: 8000, wall: '#e8f0fb', floor: '#8a7fc4', accent: '#5a7fc4',
    items: [A('🌅', 'Bình minh', 'Sunrise', 'Mặt trời lên trên biển.', 'Sun rising over the sea.'), A('🏞️', 'Thung lũng', 'Valley', 'Dòng sông uốn quanh núi.', 'A river winding through hills.'), A('🌄', 'Núi sương', 'Misty peaks', 'Đỉnh núi chìm trong mây.', 'Peaks lost in clouds.'), A('🎑', 'Trăng rằm', 'Full moon', 'Đêm trung thu ngắm trăng.', 'Moon-viewing on mid-autumn night.'),
      A('🌃', 'Phố đêm', 'City night', 'Ánh đèn lung linh trên phố.', 'Twinkling lights downtown.'), A('🖼️', 'Chân dung', 'Portrait', 'Nụ cười bí ẩn của quý cô.', 'A lady\'s mysterious smile.'), A('🌌', 'Đêm đầy sao', 'Starry night', 'Bầu trời xoáy đầy sao.', 'A swirling, starry sky.'), A('🎆', 'Pháo hoa', 'Fireworks', 'Kiệt tác rực rỡ nhất.', 'The most dazzling masterpiece.')] },
  { id: 'gem', vi: 'Phòng Đá Quý', en: 'Gem Vault', trip: ['Hang pha lê', 'Crystal cave'], base: 300, cost: 150000, wall: '#e6f6f0', floor: '#4f9e8a', accent: '#2f8a5a',
    items: [A('🪙', 'Đồng xu vàng', 'Gold coin', 'Đồng xu của thương nhân xưa.', 'An old merchant\'s coin.'), A('📿', 'Chuỗi ngọc', 'Bead string', 'Chuỗi hạt ngọc bích.', 'A string of jade beads.'), A('🧿', 'Ngọc mắt mèo', 'Eye stone', 'Viên đá hộ mệnh.', 'A protective charm stone.'), A('💍', 'Nhẫn kim cương', 'Diamond ring', 'Lấp lánh dưới ánh đèn.', 'Sparkles under the lights.'),
      A('🔮', 'Quả cầu pha lê', 'Crystal orb', 'Người ta nói nó thấy được tương lai.', 'Said to show the future.'), A('⚜️', 'Huy hiệu vàng', 'Golden emblem', 'Biểu tượng hoàng gia.', 'A royal emblem.'), A('🌋', 'Đá núi lửa', 'Lava gem', 'Viên đá còn ấm từ lòng núi lửa.', 'Still warm from the volcano.'), A('💎', 'Kim cương xanh', 'Blue diamond', 'Viên kim cương hiếm nhất thế giới.', 'The rarest diamond in the world.')] },
  { id: 'space', vi: 'Phòng Vũ Trụ', en: 'Space Hall', trip: ['Đài thiên văn', 'Observatory'], base: 2500, cost: 3e6, wall: '#d8d4f0', floor: '#4a4363', accent: '#7b68c8',
    items: [A('🌑', 'Đá mặt trăng', 'Moon rock', 'Mảnh đá mang về từ mặt trăng.', 'A rock brought back from the moon.'), A('☄️', 'Thiên thạch', 'Meteorite', 'Rơi xuống cánh đồng năm xưa.', 'Fell on a field long ago.'), A('🔭', 'Kính thiên văn', 'Telescope', 'Kính của nhà thiên văn đầu tiên.', 'The first astronomer\'s scope.'), A('🛰️', 'Vệ tinh', 'Satellite', 'Vệ tinh đã nghỉ hưu.', 'A retired satellite.'),
      A('🚀', 'Tên lửa', 'Rocket', 'Tên lửa đưa người lên trời.', 'Took people to the sky.'), A('🌠', 'Mảnh sao băng', 'Star shard', 'Mảnh vụn của một ngôi sao.', 'A sliver of a falling star.'), A('🪐', 'Mô hình sao Thổ', 'Ringed planet', 'Vành đai lấp lánh xoay chậm.', 'Slowly spinning rings.'), A('👽', 'Vị khách lạ', 'Mystery visitor', 'Không ai biết nó từ đâu tới...', 'No one knows where it came from...')] },
  { id: 'toy', vi: 'Phòng Đồ Chơi Xưa', en: 'Toy Hall', trip: ['Gác mái ngày xưa', 'Old attic'], base: 20000, cost: 6e7, wall: '#fdf0e0', floor: '#e0a050', accent: '#e8536f',
    items: [A('🪀', 'Con quay yo-yo', 'Yo-yo', 'Món đồ chơi tuổi thơ.', 'A childhood favourite.'), A('🪁', 'Diều giấy', 'Paper kite', 'Từng bay cao trên cánh đồng.', 'Once flew high over fields.'), A('🧸', 'Gấu bông', 'Teddy bear', 'Người bạn mềm mại nhất.', 'The softest friend.'), A('🏮', 'Đèn lồng', 'Lantern', 'Đèn rước đêm trung thu.', 'A mid-autumn parade lantern.'),
      A('🎎', 'Búp bê', 'Dolls', 'Đôi búp bê mặc áo truyền thống.', 'A pair in traditional dress.'), A('🚂', 'Tàu hỏa gỗ', 'Wooden train', 'Đoàn tàu chạy quanh phòng khách.', 'Circled the living room.'), A('🎠', 'Ngựa gỗ quay', 'Carousel horse', 'Từ hội chợ năm nào.', 'From a long-ago fair.'), A('🪅', 'Hộp nhạc thần kỳ', 'Magic music box', 'Giai điệu làm ai cũng mỉm cười.', 'A tune that makes everyone smile.')] }
];
export const ITEMS = HALLS.flatMap((h, hi) => h.items.map((it, i) => Object.assign({ id: h.id + i, hall: hi, r: RP[i] }, it)));
export const itemById = Object.fromEntries(ITEMS.map((x) => [x.id, x]));

// Chuyến thám hiểm: thời gian (giây), số cổ vật mang về, hệ số đồ hiếm
export const TRIPS = [
  { s: 30, n: 1, rare: 1, vi: '30 giây', en: '30 s' },
  { s: 180, n: 2, rare: 1.3, vi: '3 phút', en: '3 min' },
  { s: 900, n: 4, rare: 1.7, vi: '15 phút', en: '15 min' },
  { s: 3600, n: 8, rare: 2.3, vi: '1 giờ', en: '1 h' },
  { s: 4 * 3600, n: 16, rare: 3, vi: '4 giờ', en: '4 h' }
];
export const UPG = {
  ticket: { vi: 'Giá vé', en: 'Ticket price', icon: '🎟️', max: 60, base: 40, g: 1.42 },
  ads: { vi: 'Quảng cáo', en: 'Advertising', icon: '📣', max: 60, base: 90, g: 1.5 },
  explorers: { vi: 'Đội thám hiểm', en: 'Explorers', icon: '🧭', max: 4, base: 300, g: 15 },
  speed: { vi: 'Bản đồ cổ', en: 'Ancient maps', icon: '🗺️', max: 15, base: 400, g: 2.2 },
  shop: { vi: 'Quầy lưu niệm', en: 'Gift shop', icon: '🛍️', max: 30, base: 150, g: 1.6 }
};
export const upgCost = (k, lv) => Math.round(UPG[k].base * Math.pow(UPG[k].g, lv));
export const DECOR_MAX = 10;
export const decorCost = (hall, lv) => Math.round(HALLS[hall].base * 120 * Math.pow(1.85, lv));
export const decorMult = (lv) => 1 + 0.25 * lv;
// cấp cổ vật theo số bản sao: 1,2,4,8... (tối đa 10)
export const levelOf = (copies) => (copies > 0 ? Math.min(10, Math.floor(Math.log2(copies)) + 1) : 0);
export const nextCopies = (lv) => Math.pow(2, lv);
export const itemAppeal = (it, copies) => (copies ? HALLS[it.hall].base * RAR[it.r].m * (1 + 0.6 * (levelOf(copies) - 1)) : 0);
export const hallDone = (st, h) => HALLS[h].items.every((_, i) => st.own[HALLS[h].id + i]);
export function hallIncome(st, h) {
  if (!st.halls.includes(h)) return 0;
  let s = 0;
  HALLS[h].items.forEach((_, i) => { const id = HALLS[h].id + i, it = itemById[id]; s += itemAppeal(it, st.own[id] || 0) * (st.featured === id ? 3 : 1); });
  return s * decorMult(st.decor[h] || 0) * (hallDone(st, h) ? 2 : 1);
}
export const globalMult = (st) => (1 + 0.15 * st.up.ticket) * (1 + 0.1 * st.up.ads);
export function income(st) { let s = 0; for (const h of st.halls) s += hallIncome(st, h); return s * globalMult(st); }
export const tripTime = (st, t) => Math.round(TRIPS[t].s * Math.pow(0.96, st.up.speed));
export const slots = (st) => 1 + st.up.explorers;
export const tipValue = (st) => Math.max(1, income(st) * 4 * (1 + 0.2 * st.up.shop));
export function rollItem(rnd, hall, rare) {
  const w = RAR.map((r, i) => r.w * (i ? Math.pow(rare, i) : 1));
  let x = rnd() * w.reduce((a, b) => a + b, 0), r = 0;
  for (; r < w.length - 1; r++) { x -= w[r]; if (x < 0) break; }
  const pool = HALLS[hall].items.map((_, i) => i).filter((i) => RP[i] === r);
  return HALLS[hall].id + pool[Math.floor(rnd() * pool.length)];
}
export function tripLoot(rnd, st, hall, t) {
  const out = [];
  for (let i = 0; i < TRIPS[t].n; i++) out.push(rollItem(rnd, hall, TRIPS[t].rare));
  return out;
}
export function addItem(st, id) { const isNew = !st.own[id]; const lv0 = levelOf(st.own[id] || 0); st.own[id] = (st.own[id] || 0) + 1; return { isNew, up: levelOf(st.own[id]) > lv0 && !isNew }; }
export const OFFLINE_MAX = 8 * 3600;
export const offlineGain = (st, secs) => Math.floor(income(st) * Math.min(OFFLINE_MAX, Math.max(0, secs)));
export function newState() {
  return { v: VERSION, coins: 0, total: 0, hall: 0, halls: [0], own: { fossil0: 1 }, decor: {}, up: { ticket: 0, ads: 0, explorers: 0, speed: 0, shop: 0 }, exps: [], trips: 0, tips: 0, featured: null, featDay: '', seen: Date.now() };
}
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
