// Đường Đua Hoàng Hôn – dựng đường giả 3D (đoạn cua, dốc) và các thông số đua, tách riêng để kiểm thử.
export const SEG = 200, ROAD = 2000, RUMBLE = 3, LANES = 3;
export const BASE_MAX = SEG * 60; // tốc độ tối đa gốc (đơn vị/giây)
export const M_PER_U = 1 / 150;   // mét trên một đơn vị

export const THEMES = [
  { id: 'coast', name: 'Biển Hoàng Hôn', name_en: 'Sunset Coast', sky: ['#2b1a5a', '#ff6a5a', '#ffc46b'], sun: '#fff1a8', far: '#6a3a7a', near: '#c2557a', grass: ['#e9c27a', '#dfb46a'], rumble: ['#ffffff', '#e8434a'], road: ['#5a5560', '#56515c'], lane: '#fff', fog: '#ff9a7a', deco: ['palm', 'palm', 'bill', 'umb'], night: 0 },
  { id: 'canyon', name: 'Hẻm Núi Đỏ', name_en: 'Red Canyon', sky: ['#3a6fc0', '#8fc3f0', '#f6dfb0'], sun: '#fffbe0', far: '#b8583a', near: '#d9784a', grass: ['#d9925a', '#cf8650'], rumble: ['#fff', '#c0392b'], road: ['#666069', '#625c65'], lane: '#ffe9a0', fog: '#f0c89a', deco: ['cactus', 'rock', 'cactus', 'bill'], night: 0 },
  { id: 'forest', name: 'Rừng Thông', name_en: 'Pine Forest', sky: ['#3d8fd6', '#9fd2f2', '#e6f5ff'], sun: '#ffffff', far: '#4f7a8a', near: '#2f6a4a', grass: ['#4f9a3c', '#478e35'], rumble: ['#fff', '#2a5ad0'], road: ['#5c5d66', '#585962'], lane: '#fff', fog: '#bfe2f0', deco: ['pine', 'pine', 'pine', 'bill'], night: 0 },
  { id: 'snow', name: 'Đèo Tuyết', name_en: 'Snow Pass', sky: ['#7a8fc4', '#c6d3f0', '#f4f7ff'], sun: '#ffffff', far: '#9aa8c8', near: '#e4ebf7', grass: ['#f2f6ff', '#e6edfa'], rumble: ['#fff', '#d0283a'], road: ['#6a6d78', '#666974'], lane: '#ffd84a', fog: '#e4ebf7', deco: ['spine', 'spine', 'snowman', 'bill'], night: 0 },
  { id: 'city', name: 'Thành Phố Đêm', name_en: 'Night City', sky: ['#05030f', '#1a0f3a', '#3a1a5a'], sun: '#ffd0f0', far: '#1a1430', near: '#251c40', grass: ['#1c1a26', '#201e2b'], rumble: ['#ff3df2', '#33e0ff'], road: ['#2c2a36', '#2a2834'], lane: '#33e0ff', fog: '#2a1a4a', deco: ['bldg', 'lamp', 'bldg', 'neon'], night: 1 }
];
// Đoạn đường: [vào, giữ, ra, độ cua, độ dốc(đơn vị segment)]
const TR = [
  [[40, 60, 40, 0, 0], [30, 80, 30, 3, 0], [30, 40, 30, 0, 30], [30, 80, 30, -4, 0], [30, 60, 30, 0, -40], [20, 40, 20, 5, 20], [20, 40, 20, -5, 0], [40, 80, 40, 2, -20], [30, 60, 30, -3, 30], [40, 100, 40, 0, -20], [30, 60, 30, 4, 0]],
  [[40, 40, 40, 0, 0], [30, 50, 30, -5, 20], [20, 40, 20, 6, -20], [30, 80, 30, 0, 50], [30, 60, 30, -3, -50], [20, 30, 20, 7, 0], [20, 30, 20, -7, 0], [40, 80, 40, 2, 20], [30, 60, 30, -4, -20], [30, 70, 30, 5, 0], [40, 80, 40, 0, 0]],
  [[40, 50, 40, 0, 20], [25, 60, 25, 4, -20], [25, 60, 25, -4, 40], [20, 40, 20, 6, -40], [30, 80, 30, 0, 30], [20, 50, 20, -6, 0], [20, 30, 20, 3, -30], [30, 60, 30, -2, 20], [20, 40, 20, 7, 0], [20, 40, 20, -6, -20], [40, 100, 40, 1, 0]],
  [[40, 40, 40, 0, 40], [20, 50, 20, -6, 0], [20, 50, 20, 6, -40], [30, 60, 30, -3, 60], [30, 40, 30, 5, -60], [20, 30, 20, -7, 20], [20, 30, 20, 7, -20], [30, 80, 30, 0, 40], [25, 60, 25, -5, -40], [25, 60, 25, 4, 0], [40, 60, 40, 0, 0]],
  [[40, 60, 40, 0, 0], [20, 40, 20, 6, 0], [20, 40, 20, -6, 0], [30, 100, 30, 0, 20], [20, 40, 20, 7, -20], [20, 40, 20, -7, 30], [30, 60, 30, 3, -30], [20, 60, 20, -4, 0], [20, 30, 20, 7, 0], [20, 30, 20, -7, 0], [40, 120, 40, 0, 0]]
];
export const TRACK_COUNT = TR.length;
const easeIn = (a, b, p) => a + (b - a) * Math.pow(p, 2);
const easeInOut = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);
// Dựng mảng segment từ danh sách đoạn; theme gắn từng segment
export function buildRoad(sections, themeOf) {
  const segs = [];
  let y = 0;
  const add = (curve, yTo, th) => { const n = segs.length; segs.push({ i: n, y1: y, y2: yTo, curve, th, spr: [] }); y = yTo; };
  sections.forEach((s, k) => {
    const [enter, hold, leave, curve, hill] = s, th = themeOf(k, s), y0 = y, yEnd = y0 + hill * SEG, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) add(easeIn(0, curve, n / enter), easeInOut(y0, yEnd, (n + 1) / total), th);
    for (let n = 0; n < hold; n++) add(curve, easeInOut(y0, yEnd, (enter + n + 1) / total), th);
    for (let n = 0; n < leave; n++) add(easeInOut(curve, 0, n / leave), easeInOut(y0, yEnd, (enter + hold + n + 1) / total), th);
  });
  // khép vòng: kéo độ cao về 0 ở cuối
  const last = segs[segs.length - 1].y2;
  if (Math.abs(last) > 1) { const n = 80; for (let i = 0; i < n; i++) add(0, easeInOut(last, 0, (i + 1) / n), segs[segs.length - 1].th); }
  return segs;
}
export function trackSections(t) { return TR[t]; }
export function buildTrack(t) { return buildRoad(TR[t], () => t); }
// Đường hành trình: nhiều chặng nối nhau, mỗi chặng một cảnh, có trạm kiểm soát
export function buildJourney(seed) {
  let s = seed >>> 0 || 7; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const secs = [], themes = [], cps = [];
  for (let leg = 0; leg < 5; leg++) {
    const n = 9 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) { const c = Math.round((r() * 2 - 1) * (2 + leg * 1.1)), h = Math.round((r() * 2 - 1) * (20 + leg * 8)); secs.push([20 + Math.floor(r() * 20), 30 + Math.floor(r() * 60), 20 + Math.floor(r() * 20), Math.abs(c) < 1 ? 0 : c, h]); themes.push(leg); }
  }
  const segs = buildRoad(secs, (k) => themes[k]);
  for (let i = 1; i < segs.length; i++) if (segs[i].th !== segs[i - 1].th) cps.push(i);
  cps.push(segs.length - 1);
  return { segs, cps };
}
// Vị trí xếp hạng theo quãng đường
export function ranking(list) { return list.slice().sort((a, b) => b.dist - a.dist); }
export const CUP = [
  { cls: 0, t: 0 }, { cls: 0, t: 1 }, { cls: 0, t: 2 }, { cls: 0, t: 3 }, { cls: 0, t: 4 },
  { cls: 1, t: 0 }, { cls: 1, t: 1 }, { cls: 1, t: 2 }, { cls: 1, t: 3 }, { cls: 1, t: 4 },
  { cls: 2, t: 0 }, { cls: 2, t: 1 }, { cls: 2, t: 2 }, { cls: 2, t: 3 }, { cls: 2, t: 4 }
];
export const CLS = [{ name: 'Đồng', name_en: 'Bronze', skill: 0.8, col: '#d08a4a' }, { name: 'Bạc', name_en: 'Silver', skill: 0.9, col: '#c9d3e6' }, { name: 'Vàng', name_en: 'Gold', skill: 0.98, col: '#ffd23f' }];
export const starsForPos = (pos) => (pos === 1 ? 3 : pos === 2 ? 2 : pos === 3 ? 1 : 0);
export const UPG = [
  { id: 'top', name: 'Động cơ', name_en: 'Engine', d: '+4% tốc độ tối đa mỗi cấp', d_en: '+4% top speed per level', base: 300 },
  { id: 'acc', name: 'Hộp số', name_en: 'Gearbox', d: '+tăng tốc nhanh hơn', d_en: '+faster acceleration', base: 250 },
  { id: 'hand', name: 'Hệ thống lái', name_en: 'Handling', d: 'ít bị văng ra ngoài khi vào cua', d_en: 'less drift outward in corners', base: 250 },
  { id: 'nos', name: 'Bình nitro', name_en: 'Nitro tank', d: 'nitro mạnh và lâu hơn', d_en: 'stronger, longer nitro', base: 350 }
];
export const upgCost = (u, lv) => Math.round(u.base * Math.pow(1.8, lv));
export function stats(up = {}) {
  return { max: BASE_MAX * (1 + (up.top || 0) * 0.04), acc: (BASE_MAX / 5) * (1 + (up.acc || 0) * 0.1), cf: 0.3 * (1 - (up.hand || 0) * 0.08), nos: 1.22 + (up.nos || 0) * 0.03, drain: 0.28 - (up.nos || 0) * 0.025 };
}
