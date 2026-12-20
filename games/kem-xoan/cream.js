// Kem Xoắn Bông – dữ liệu & luật chấm điểm thuần (không DOM).
export const FLAVORS = [
  { id: 'van', vi: 'Vani', en: 'Vanilla', c: '#fff3d6', d: '#e9d3a3', lv: 1 },
  { id: 'cho', vi: 'Sô-cô-la', en: 'Chocolate', c: '#8a5a3a', d: '#5e3a22', lv: 1 },
  { id: 'str', vi: 'Dâu', en: 'Strawberry', c: '#ffb3c8', d: '#e8809e', lv: 1 },
  { id: 'mat', vi: 'Trà xanh', en: 'Matcha', c: '#b6d98a', d: '#86b05a', lv: 4 },
  { id: 'man', vi: 'Xoài', en: 'Mango', c: '#ffd166', d: '#e8a83a', lv: 8 },
  { id: 'tar', vi: 'Khoai môn', en: 'Taro', c: '#c9a8f0', d: '#9a78c8', lv: 12 },
  { id: 'blu', vi: 'Kẹo xanh', en: 'Bubblegum', c: '#9ad9ff', d: '#5eaee0', lv: 16 }
];
export const TOPS = [
  { id: 'spr', vi: 'Cốm màu', en: 'Sprinkles', lv: 1 },
  { id: 'sau', vi: 'Sốt sô-cô-la', en: 'Choco sauce', lv: 1 },
  { id: 'che', vi: 'Anh đào', en: 'Cherry', lv: 3 },
  { id: 'waf', vi: 'Bánh quế', en: 'Wafer', lv: 6 },
  { id: 'chi', vi: 'Hạt sô-cô-la', en: 'Choco chips', lv: 10 },
  { id: 'gum', vi: 'Kẹo dẻo', en: 'Gummies', lv: 14 }
];
export const CONT = [{ id: 'cone', vi: 'Ốc quế', en: 'Cone', lv: 1 }, { id: 'cup', vi: 'Cốc giấy', en: 'Cup', lv: 2 }, { id: 'dip', vi: 'Ốc nhúng sô-cô-la', en: 'Dipped cone', lv: 9 }];
export const LEVELS = 24, PER = 3;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const avail = (arr, lv) => arr.filter((x) => x.lv <= lv);
export function makeOrder(lv, k, r = rng(lv * 101 + k * 7 + 5)) {
  const fl = avail(FLAVORS, lv), tp = avail(TOPS, lv), ct = avail(CONT, lv);
  const tiers = Math.min(6, 2 + Math.floor(r() * (1 + Math.min(3, lv / 5))) + (lv >= 18 ? 1 : 0));
  const nf = Math.min(fl.length, 1 + Math.floor(r() * Math.min(3.99, 1.6 + lv / 5)));
  const pal = fl.slice().sort(() => r() - 0.5).slice(0, nf).map((f) => f.id), flv = [];
  for (let i = 0; i < tiers; i++) flv.push(i > 0 && r() < 0.3 ? flv[i - 1] : pal[Math.floor(r() * pal.length)]);
  const nt = Math.min(tp.length, Math.floor(r() * Math.min(3, 1.5 + lv / 6)) + (lv >= 3 && r() < 0.5 ? 1 : 0)), tops = tp.slice().sort(() => r() - 0.5).slice(0, nt).map((t) => t.id);
  return { tiers, flv, tops, cont: ct[Math.floor(r() * ct.length)].id };
}
// chấm điểm: rings = [{f: flavorId, q: 0..1 chất lượng}] mỗi vòng; extra = phần vòng dư (0..1)
export function score(order, rings, tops, cont) {
  const n = rings.length, tierPart = n === 0 ? 0 : Math.max(0, 1 - Math.abs(n - order.tiers) * 0.34);
  let flOk = 0; for (let i = 0; i < order.tiers; i++) if (rings[i] && rings[i].f === order.flv[i]) flOk++;
  const flPart = flOk / order.tiers;
  const neat = n ? rings.reduce((a, b) => a + b.q, 0) / n : 0;
  const want = new Set(order.tops), got = new Set(tops); let tOk = 0; for (const t of want) if (got.has(t)) tOk++; const extra = [...got].filter((t) => !want.has(t)).length;
  const topPart = want.size ? Math.max(0, (tOk - extra * 0.5) / want.size) : Math.max(0, 1 - extra * 0.5);
  const contOk = cont === order.cont ? 1 : 0;
  const total = tierPart * 0.22 + flPart * 0.26 + neat * 0.34 + topPart * 0.12 + contOk * 0.06;
  return { total: Math.round(total * 100), tierPart, flPart, neat, topPart, contOk };
}
export const levelStars = (avg) => (avg >= 90 ? 3 : avg >= 75 ? 2 : avg >= 60 ? 1 : 0);
// chất lượng một giọt kem theo khoảng hở vòi (px thiết kế)
export const GAP = { lo: 10, hi: 38, max: 110 };
export function dropQ(gap, steady = 0) {
  if (gap < 0) return 0.05; if (gap < GAP.lo) return 0.45 + 0.55 * gap / GAP.lo; if (gap <= GAP.hi) return 1;
  const k = (gap - GAP.hi) / (GAP.max - GAP.hi) * (1 - steady * 0.4); return Math.max(0, 1 - k * 1.1);
}
