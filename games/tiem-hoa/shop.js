// Dữ liệu & luật thuần của Tiệm Hoa Bông (không phụ thuộc DOM – dùng được trong test).
export const FLOWERS = [
  { id: 'rose', vi: 'Hoa hồng', en: 'Rose', c: '#e23b54', day: 1, price: 6 },
  { id: 'daisy', vi: 'Cúc trắng', en: 'Daisy', c: '#ffffff', day: 1, price: 3 },
  { id: 'tulip', vi: 'Tulip', en: 'Tulip', c: '#ff8a3d', day: 1, price: 5 },
  { id: 'sun', vi: 'Hướng dương', en: 'Sunflower', c: '#ffc21a', day: 3, price: 5 },
  { id: 'lav', vi: 'Oải hương', en: 'Lavender', c: '#9b6bdc', day: 5, price: 4 },
  { id: 'lily', vi: 'Hoa ly', en: 'Lily', c: '#ffb3c8', day: 7, price: 8 },
  { id: 'carn', vi: 'Cẩm chướng', en: 'Carnation', c: '#ff5fa2', day: 9, price: 5 },
  { id: 'hyd', vi: 'Cẩm tú cầu', en: 'Hydrangea', c: '#6fa8ff', day: 12, price: 9 },
  { id: 'orch', vi: 'Lan tím', en: 'Orchid', c: '#c86bdc', day: 15, price: 11 },
  { id: 'peony', vi: 'Mẫu đơn', en: 'Peony', c: '#ffa6b8', day: 18, price: 12 }
];
export const WRAPS = [{ id: 'kraft', vi: 'Giấy kraft', en: 'Kraft', c: '#d9b07a' }, { id: 'pink', vi: 'Hồng phấn', en: 'Blush', c: '#f7c5d0' }, { id: 'mint', vi: 'Xanh bạc hà', en: 'Mint', c: '#b6e6d2' }, { id: 'navy', vi: 'Xanh đêm', en: 'Navy', c: '#2f3f73', day: 6 }, { id: 'cream', vi: 'Kem', en: 'Cream', c: '#f6ecd2', day: 10 }];
export const RIBBONS = [{ id: 'red', c: '#d9304a' }, { id: 'gold', c: '#e6b030' }, { id: 'white', c: '#fbfbfb' }, { id: 'violet', c: '#7a4cc4', day: 8 }];


export function avail(d) { return { fl: FLOWERS.filter((f) => f.day <= d), wr: WRAPS.filter((w) => (w.day || 1) <= d), rb: RIBBONS.filter((r) => (r.day || 1) <= d) }; }
export const goalFor = (day) => Math.round(90 + (day - 1) * 18 + (day - 1) * (day - 1) * 0.2);
export const starsFor = (got, goal) => (got >= goal * 1.6 ? 3 : got >= goal * 1.25 ? 2 : got >= goal ? 1 : 0);
export function makeOrder(d, r = Math.random) {
  const A = avail(d), types = Math.min(A.fl.length, 1 + Math.floor(r() * Math.min(3, 1 + d / 6))), total = Math.max(types, Math.min(7, 2 + Math.floor(r() * (1 + d / 5))));
  const pool = A.fl.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const use = pool.slice(0, types), stems = {}; for (let i = 0; i < total; i++) { const f = use[i < types ? i : Math.floor(r() * types)]; stems[f.id] = (stems[f.id] || 0) + 1; }
  return { stems, wrap: A.wr[Math.floor(r() * A.wr.length)].id, ribbon: A.rb[Math.floor(r() * A.rb.length)].id, vip: d >= 6 && r() < 0.12 };
}
export function priceOf(o, deco = 0) { let p = 8; for (const id in o.stems) p += FLOWERS.find((f) => f.id === id).price * o.stems[id]; return Math.round((p + 4) * (o.vip ? 2 : 1) * (1 + 0.1 * deco)); }
export function matches(b, o) {
  if (b.wrap !== o.wrap || b.ribbon !== o.ribbon) return false; const cnt = {}; for (const s of b.stems) cnt[s] = (cnt[s] || 0) + 1;
  const ks = new Set(Object.keys(cnt).concat(Object.keys(o.stems))); for (const k of ks) if ((cnt[k] || 0) !== (o.stems[k] || 0)) return false; return true;
}
