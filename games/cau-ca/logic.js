// Hồ Câu Bình Yên – logic thuần: vùng câu, loài cá, nâng cấp, tung cá, giá bán, mèo câu hộ, thưởng vắng mặt.
export const VERSION = 1;
export const RAR = [
  { vi: 'Thường', en: 'Common', c: '#8a93a8', w: 70 },
  { vi: 'Hiếm', en: 'Uncommon', c: '#3fb47a', w: 22 },
  { vi: 'Quý', en: 'Rare', c: '#4a8fe0', w: 7 },
  { vi: 'Huyền thoại', en: 'Legendary', c: '#e8862a', w: 1 }
];
// t: 'any' | 'day' | 'night' | 'rain' ; s: hình dáng để vẽ ; w: cân nặng kg ; p: giá mỗi kg
const F = (id, vi, en, r, w0, w1, p, c, s, t = 'any') => ({ id, vi, en, r, w: [w0, w1], p, c, s, t });
export const AREAS = [
  { id: 'ao', vi: 'Ao Làng', en: 'Village Pond', cost: 0, rod: 1, water: ['#7cc7d9', '#4f9fb8'], sky: ['#bfe6ff', '#fdf3e2'], land: '#8fd3a6',
    fish: [F('ro', 'Cá rô', 'Perch', 0, 0.1, 0.5, 25, '#a8b46a', 'n'), F('me', 'Cá mè', 'Silver carp', 0, 0.5, 3, 10, '#c9cde0', 'n'), F('tra', 'Cá trê', 'Catfish', 1, 0.6, 3, 18, '#6b6450', 'cat'), F('chep', 'Cá chép', 'Carp', 1, 1, 6, 12, '#e0a050', 'n'),
      F('vang', 'Cá vàng', 'Goldfish', 2, 0.1, 0.4, 160, '#f29c3c', 'gold'), F('loc', 'Cá lóc', 'Snakehead', 1, 0.8, 4, 16, '#5a6a50', 'long', 'night'), F('ech', 'Ếch xanh', 'Green frog', 2, 0.1, 0.5, 120, '#6fcf6a', 'frog', 'rain'), F('koi', 'Cá Koi Rồng', 'Dragon Koi', 3, 2, 8, 220, '#ff7a5c', 'gold') ] },
  { id: 'suoi', vi: 'Suối Rừng', en: 'Forest Creek', cost: 1200, rod: 4, water: ['#8fd3c4', '#4fae9e'], sky: ['#cfe8d8', '#eef6e6'], land: '#6fb38a',
    fish: [F('suoi', 'Cá suối', 'Creek minnow', 0, 0.05, 0.3, 60, '#b8c8a0', 'n'), F('hoi', 'Cá hồi suối', 'Brook trout', 1, 0.5, 3, 40, '#e08a8a', 'n'), F('chinh', 'Cá chình', 'Eel', 1, 0.5, 4, 45, '#6a6a7a', 'long', 'night'), F('cua', 'Cua đá', 'Stone crab', 0, 0.1, 0.6, 90, '#d9734e', 'crab'),
      F('bac', 'Cá bạc má', 'Silverside', 0, 0.2, 1, 50, '#d8dde8', 'n'), F('tam', 'Cá tầm', 'Sturgeon', 2, 5, 25, 55, '#8a8f98', 'long'), F('dom', 'Cá đom đóm', 'Glowfish', 2, 0.1, 0.5, 700, '#f6e05c', 'gold', 'night'), F('than', 'Cá Thần Rừng', 'Forest Spirit', 3, 3, 12, 600, '#7fe0b0', 'gold', 'rain') ] },
  { id: 'ho', vi: 'Hồ Núi Mây', en: 'Cloud Lake', cost: 15000, rod: 9, water: ['#8fb6e8', '#5a7fc4'], sky: ['#d8e4ff', '#f3eefb'], land: '#a9b8d8',
    fish: [F('pike', 'Cá chó', 'Pike', 0, 1, 6, 70, '#7a9a6a', 'long'), F('hoime', 'Cá hồi vân', 'Rainbow trout', 1, 1, 5, 110, '#f29cb8', 'n'), F('bass', 'Cá vược', 'Bass', 0, 0.5, 4, 90, '#6a8a5a', 'n'), F('tom', 'Tôm càng', 'Crayfish', 1, 0.1, 0.4, 900, '#e8536f', 'crab'),
      F('bang', 'Cá băng', 'Icefish', 2, 0.3, 2, 900, '#bfe6ff', 'n', 'night'), F('may', 'Cá mây', 'Cloudfish', 2, 1, 4, 700, '#f3effc', 'puff'), F('caman', 'Cá trắm đen', 'Black carp', 1, 5, 30, 60, '#3a3a4a', 'n'), F('long', 'Thủy Long', 'Lake Dragon', 3, 10, 40, 900, '#7b68c8', 'long', 'rain') ] },
  { id: 'bien', vi: 'Biển Cát Trắng', en: 'White Sand Bay', cost: 250000, rod: 15, water: ['#5bc8e8', '#2f8fbf'], sky: ['#bfe6ff', '#fff3d6'], land: '#f2dca0',
    fish: [F('thu', 'Cá thu', 'Mackerel', 0, 1, 6, 260, '#7aa0c8', 'n'), F('nuc', 'Cá nục', 'Scad', 0, 0.2, 1, 500, '#a8c0d8', 'n'), F('muc', 'Mực ống', 'Squid', 1, 0.3, 3, 900, '#f6c6b0', 'squid', 'night'), F('hong', 'Cá hồng', 'Red snapper', 1, 1, 8, 500, '#e8536f', 'n'),
      F('noc', 'Cá nóc', 'Pufferfish', 2, 0.5, 3, 2600, '#f2d38a', 'puff'), F('bonh', 'Cá bơn', 'Flounder', 1, 1, 6, 600, '#c8b08a', 'flat'), F('kiem', 'Cá kiếm', 'Swordfish', 2, 30, 120, 140, '#5a7fc4', 'sword'), F('thuyen', 'Cá Buồm Vàng', 'Golden Sailfish', 3, 20, 80, 1400, '#f2c14e', 'sword') ] },
  { id: 'ran', vi: 'Rạn San Hô', en: 'Coral Reef', cost: 4e6, rod: 22, water: ['#5ad8d0', '#2fa8b8'], sky: ['#c8f0ff', '#fde3f0'], land: '#f2c8d8',
    fish: [F('he', 'Cá hề', 'Clownfish', 0, 0.1, 0.3, 30000, '#f29c3c', 'n'), F('dao', 'Cá bướm', 'Butterflyfish', 0, 0.1, 0.5, 18000, '#f6e05c', 'flat'), F('vet', 'Cá vẹt', 'Parrotfish', 1, 1, 6, 4000, '#5ad8a0', 'n'), F('rua', 'Rùa biển', 'Sea turtle', 2, 20, 90, 900, '#6fb38a', 'turtle'),
      F('sao', 'Sao biển', 'Starfish', 1, 0.2, 1, 20000, '#ff7a90', 'star'), F('ngua', 'Cá ngựa', 'Seahorse', 2, 0.05, 0.2, 400000, '#f6a6c5', 'horse'), F('sua', 'Sứa đêm', 'Moon jelly', 1, 0.3, 2, 12000, '#d8c8ff', 'jelly', 'night'), F('ngoc', 'Trai Ngọc Cầu Vồng', 'Rainbow Pearl', 3, 1, 4, 260000, '#f3effc', 'pearl') ] },
  { id: 'sau', vi: 'Biển Sâu Ánh Sao', en: 'Starlit Deep', cost: 8e7, rod: 30, water: ['#3a4f9a', '#1a2050'], sky: ['#2b2640', '#4a3f70'], land: '#4a4363',
    fish: [F('lantern', 'Cá đèn lồng', 'Lanternfish', 0, 0.1, 0.4, 600000, '#f6e05c', 'gold'), F('bach', 'Bạch tuộc', 'Octopus', 1, 3, 15, 40000, '#e08a8a', 'squid'), F('ngam', 'Cá ngừ vây xanh', 'Bluefin tuna', 1, 50, 300, 3000, '#4a6fb8', 'n'), F('map', 'Cá mập voi', 'Whale shark', 2, 500, 2000, 900, '#6a7fa8', 'n'),
      F('quy', 'Cá quỷ biển', 'Anglerfish', 2, 2, 20, 90000, '#5a5470', 'angler', 'night'), F('saobang', 'Cá sao băng', 'Meteor fish', 1, 1, 6, 120000, '#bfe6ff', 'n'), F('muckhong', 'Mực khổng lồ', 'Giant squid', 2, 100, 500, 4000, '#c86a7a', 'squid'), F('cavoi', 'Cá Voi Ánh Trăng', 'Moonlight Whale', 3, 800, 3000, 2500, '#e8e4ff', 'whale') ] }
];
export const ALL_FISH = AREAS.flatMap((a, ai) => a.fish.map((f) => Object.assign({ area: ai }, f)));
export const fishById = Object.fromEntries(ALL_FISH.map((f) => [f.id, f]));

// Nâng cấp: cần câu (vùng bắt cá to + giá trị), mồi (cá cắn nhanh + cá hiếm), cuộn dây (kéo nhanh), mèo (câu hộ khi treo máy)
export const UPG = {
  rod: { vi: 'Cần câu', en: 'Fishing rod', icon: '🎣', max: 40, base: 20, g: 1.55 },
  bait: { vi: 'Mồi câu', en: 'Bait', icon: '🪱', max: 30, base: 25, g: 1.6 },
  reel: { vi: 'Cuộn dây', en: 'Reel', icon: '🧵', max: 30, base: 22, g: 1.58 },
  cats: { vi: 'Mèo câu hộ', en: 'Fishing cats', icon: '🐱', max: 8, base: 400, g: 6 },
  catLv: { vi: 'Huấn luyện mèo', en: 'Cat training', icon: '🎓', max: 30, base: 800, g: 1.7 },
  boat: { vi: 'Thuyền & lưới', en: 'Boat & net', icon: '🛶', max: 20, base: 2500, g: 2.1 }
};
export const ROD_NAMES = [['Cần tre', 'Bamboo rod'], ['Cần gỗ', 'Wooden rod'], ['Cần sợi thủy tinh', 'Fiberglass rod'], ['Cần carbon', 'Carbon rod'], ['Cần bạc', 'Silver rod'], ['Cần vàng', 'Golden rod'], ['Cần ánh trăng', 'Moonlight rod'], ['Cần sao trời', 'Starlight rod']];
export const rodName = (lv, T) => { const n = ROD_NAMES[Math.min(ROD_NAMES.length - 1, Math.floor((lv - 1) / 5))]; return T(n[0], n[1]); };
export function upgCost(k, lv) { const U = UPG[k]; return Math.round(U.base * Math.pow(U.g, lv)); }
// lv: cấp hiện tại (rod/bait/reel bắt đầu từ 1, cats/catLv/boat từ 0)
export const biteTime = (bait) => Math.max(1, 4 * Math.pow(0.94, bait - 1)); // giây chờ cá cắn (trung bình)
export const rareBonus = (bait) => 1 + 0.07 * (bait - 1);
export const zoneSize = (rod) => Math.min(0.5, 0.2 + 0.0075 * (rod - 1)); // tỉ lệ chiều cao vùng xanh
export const reelSpeed = (reel) => 1 + 0.08 * (reel - 1);
export const valueMult = (st) => (1 + 0.04 * (st.up.rod - 1)) * (1 + 0.05 * st.up.boat) * (1 + collectionBonus(st));
export const catInterval = (catLv) => 20 * Math.pow(0.95, catLv); // giây mỗi con mèo câu 1 con cá
export const CAT_VALUE = 0.5;
// thưởng sưu tập: +2% giá mỗi loài đã câu, +10% mỗi vùng hoàn thành đủ 8 loài
export function collectionBonus(st) {
  let b = 0;
  for (const a of AREAS) { let n = 0; for (const f of a.fish) if (st.dex[f.id]) n++; b += n * 0.02 + (n === a.fish.length ? 0.1 : 0); }
  return b;
}
export const OFFLINE_MAX = 8 * 3600;

// thời gian trong ngày của game: 1 ngày = 8 phút thật
export const DAY_LEN = 480;
export const isNight = (t) => { const k = (t % DAY_LEN) / DAY_LEN; return k > 0.62 && k < 0.95; };
export function available(area, night, rain) {
  return AREAS[area].fish.filter((f) => f.t === 'any' || (f.t === 'night' && night) || (f.t === 'day' && !night) || (f.t === 'rain' && rain));
}
export function rollFish(rnd, area, bait, night, rain) {
  const list = available(area, night, rain), rb = rareBonus(bait);
  const w = list.map((f) => RAR[f.r].w * (f.r ? rb * (rain ? 1.3 : 1) : 1));
  let tot = w.reduce((a, b) => a + b, 0), x = rnd() * tot;
  for (let i = 0; i < list.length; i++) { x -= w[i]; if (x < 0) return list[i]; }
  return list[list.length - 1];
}
// cân nặng: lệch về nhỏ, cần câu tốt giúp ra cá to hơn
export function rollWeight(rnd, f, rod) {
  const k = Math.pow(rnd(), 1.6 - Math.min(0.9, (rod - 1) * 0.02));
  return Math.round((f.w[0] + (f.w[1] - f.w[0]) * k) * 100) / 100;
}
export const priceOf = (f, kg) => Math.max(1, Math.round(f.p * kg));
// độ khó kéo: tốc độ cá chạy trong thanh (0..1/giây)
export function fishSpeed(f, kg, rod) {
  const big = (kg - f.w[0]) / Math.max(1e-9, f.w[1] - f.w[0]);
  return (0.35 + f.r * 0.22 + big * 0.25) / (1 + (rod - 1) * 0.012);
}
// giá trị trung bình 1 lần câu ở vùng (dùng cho mèo và thưởng vắng mặt)
export function avgCatch(area, bait, rod) {
  const list = available(area, false, false), rb = rareBonus(bait);
  const w = list.map((f) => RAR[f.r].w * (f.r ? rb : 1)), tot = w.reduce((a, b) => a + b, 0);
  let v = 0;
  list.forEach((f, i) => { const kg = f.w[0] + (f.w[1] - f.w[0]) * (0.38 + Math.min(0.2, (rod - 1) * 0.005)); v += (w[i] / tot) * priceOf(f, kg); });
  return v;
}
export const canEnter = (st, i) => st.areas.includes(i);
export const canBuyArea = (st, i) => !st.areas.includes(i) && st.coins >= AREAS[i].cost && st.up.rod >= AREAS[i].rod;
export function catIncomePerSec(st) {
  if (!st.up.cats) return 0;
  return (st.up.cats * avgCatch(st.area, st.up.bait, st.up.rod) * CAT_VALUE * valueMult(st)) / catInterval(st.up.catLv);
}
export function offlineGain(st, secs) {
  const s = Math.min(OFFLINE_MAX, Math.max(0, secs));
  return Math.floor(catIncomePerSec(st) * s);
}
export function newState() {
  return { v: VERSION, coins: 0, area: 0, areas: [0], up: { rod: 1, bait: 1, reel: 1, cats: 0, catLv: 0, boat: 0 }, dex: {}, auto: false, total: 0, catches: 0, seen: Date.now(), clock: 60 };
}
// ghi vào sổ tay: số lần câu được, kỷ lục cân nặng
export function record(st, f, kg) {
  const d = st.dex[f.id] || (st.dex[f.id] = { n: 0, best: 0 });
  const first = d.n === 0, rec = kg > d.best;
  d.n++; if (rec) d.best = kg;
  return { first, rec };
}
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
