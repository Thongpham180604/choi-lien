// Quán Cà Phê Nhỏ – mô hình kinh doanh (đơn vị tiền: nghìn đồng).
export const DAYS = 30;
export const INGR = {
  beans: { vi: 'Cà phê', en: 'Coffee', icon: '🫘', pack: 20, cost: 80 },
  milk: { vi: 'Sữa', en: 'Milk', icon: '🥛', pack: 20, cost: 60 },
  tea: { vi: 'Trà', en: 'Tea', icon: '🍃', pack: 20, cost: 60 },
  fruit: { vi: 'Bơ tươi', en: 'Avocado', icon: '🥑', pack: 10, cost: 80, spoils: true },
  cups: { vi: 'Ly', en: 'Cups', icon: '🥤', pack: 50, cost: 50 }
};
export const DRINKS = {
  den: { vi: 'Cà phê đen', en: 'Black coffee', icon: '☕', base: 15, need: { beans: 1, cups: 1 }, hot: true },
  sua: { vi: 'Cà phê sữa', en: 'Milk coffee', icon: '🧋', base: 20, need: { beans: 1, milk: 1, cups: 1 }, hot: true },
  bacxiu: { vi: 'Bạc xỉu', en: 'White coffee', icon: '🥛', base: 25, need: { beans: 1, milk: 2, cups: 1 } },
  tradao: { vi: 'Trà đào', en: 'Peach tea', icon: '🍑', base: 25, need: { tea: 1, cups: 1 }, cold: true, unlock: 300 },
  sinhto: { vi: 'Sinh tố bơ', en: 'Avocado smoothie', icon: '🥤', base: 32, need: { fruit: 1, milk: 1, cups: 1 }, cold: true, unlock: 500 }
};
export const UPGRADES = {
  machine: { vi: 'Máy pha xịn', en: 'Better machine', icon: '⚙️', costs: [400, 800, 1500], desc: ['+12 ly mỗi ngày', '+12 cups a day'] },
  seats: { vi: 'Thêm bàn ghế', en: 'More seats', icon: '🪑', costs: [300, 600, 1000], desc: ['+8 khách mỗi ngày', '+8 customers a day'] },
  sign: { vi: 'Biển hiệu đèn', en: 'Neon sign', icon: '💡', costs: [350], desc: ['+10 khách, +0,5 uy tín', '+10 customers, +0.5 rep'] },
  decor: { vi: 'Cây xanh & nhạc', en: 'Plants & music', icon: '🪴', costs: [450], desc: ['Uy tín tăng nhanh gấp rưỡi', 'Reputation grows 1.5× faster'] },
  staff: { vi: 'Thuê nhân viên', en: 'Hire staff', icon: '🧑‍🍳', costs: [0, 0], desc: ['+15 ly/ngày, lương 60k/ngày', '+15 cups/day, 60k/day wage'] }
};
export const WEATHER = [
  { id: 'sun', icon: '☀️', vi: 'Nắng đẹp', en: 'Sunny', crowd: 1.0, cold: 1.1 },
  { id: 'hot', icon: '🔥', vi: 'Nắng nóng', en: 'Hot', crowd: 1.12, cold: 1.6 },
  { id: 'cloud', icon: '⛅', vi: 'Nhiều mây', en: 'Cloudy', crowd: 0.95, cold: 1.0 },
  { id: 'rain', icon: '🌧️', vi: 'Mưa', en: 'Rainy', crowd: 0.72, cold: 0.6 }
];
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function weatherFor(seed, day) { const r = rng(seed * 31 + day * 977)(); return WEATHER[r < 0.32 ? 0 : r < 0.55 ? 1 : r < 0.8 ? 2 : 3]; }

export function newGame(seed = Date.now() % 1e9) {
  return {
    seed, day: 1, money: 500, rep: 2,
    stock: { beans: 20, milk: 20, tea: 0, fruit: 0, cups: 50 },
    prices: { den: 15, sua: 20, bacxiu: 25, tradao: 25, sinhto: 32 },
    menu: { den: true, sua: true, bacxiu: true, tradao: false, sinhto: false },
    unlocked: { den: true, sua: true, bacxiu: true, tradao: false, sinhto: false },
    up: { machine: 0, seats: 0, sign: 0, decor: 0, staff: 0 },
    history: [], totalCups: 0
  };
}
export const capacity = (s) => 26 + s.up.machine * 12 + s.up.staff * 15;
export const wage = (s) => s.up.staff * 60;
export function buy(s, k, packs = 1) {
  const c = INGR[k].cost * packs;
  if (s.money < c) return false;
  s.money -= c; s.stock[k] += INGR[k].pack * packs; return true;
}
export function upgrade(s, k) {
  const u = UPGRADES[k], lv = s.up[k];
  if (lv >= u.costs.length) return false;
  const c = u.costs[lv];
  if (s.money < c) return false;
  s.money -= c; s.up[k]++;
  if (k === 'sign') s.rep = Math.min(10, s.rep + 0.5);
  return true;
}
export function unlock(s, d) {
  const c = DRINKS[d].unlock || 0;
  if (s.unlocked[d] || s.money < c) return false;
  s.money -= c; s.unlocked[d] = true; s.menu[d] = true; return true;
}
const canMake = (stock, d) => Object.entries(DRINKS[d].need).every(([k, n]) => stock[k] >= n);

// Lập danh sách khách trong ngày (chưa trừ tiền). Kho tạm được trừ dần theo thứ tự khách.
export function planDay(s, rand = rng(s.seed + s.day * 7919)) {
  const w = weatherFor(s.seed, s.day);
  const menu = Object.keys(DRINKS).filter((d) => s.unlocked[d] && s.menu[d]);
  const crowd = Math.round((24 + s.up.seats * 8 + s.up.sign * 10 + s.rep * 3.2 + s.day * 0.4) * w.crowd * (0.9 + rand() * 0.2));
  const stock = { ...s.stock };
  let served = 0;
  const cap = capacity(s);
  const out = [];
  for (let i = 0; i < crowd; i++) {
    // chọn món theo sở thích và thời tiết
    const ws = menu.map((d) => { const D = DRINKS[d]; return (D.cold ? w.cold : D.hot ? 2 - w.cold * 0.8 : 1) * (1 + (D.base - s.prices[d]) / D.base * 0.6); });
    if (!menu.length) { out.push({ drink: null, result: 'menu' }); continue; }
    let x = rand() * ws.reduce((a, b) => a + Math.max(0.05, b), 0), d = menu[0];
    for (let k = 0; k < menu.length; k++) { x -= Math.max(0.05, ws[k]); if (x <= 0) { d = menu[k]; break; } }
    const maxPay = DRINKS[d].base * (0.85 + rand() * 0.55) * (1 + s.rep * 0.04);
    let result;
    if (s.prices[d] > maxPay) result = 'price';
    else if (!canMake(stock, d)) result = 'stock';
    else if (served >= cap) result = 'wait';
    else { result = 'buy'; served++; for (const [k, n] of Object.entries(DRINKS[d].need)) stock[k] -= n; }
    out.push({ drink: d, result, pay: result === 'buy' ? s.prices[d] : 0, tip: result === 'buy' && rand() < 0.12 });
  }
  return { weather: w, customers: out, cap };
}
// Kết thúc ngày: cập nhật tiền, kho, uy tín. tips = số tiền boa người chơi nhặt được.
export function applyDay(s, plan, tips = 0) {
  const sold = plan.customers.filter((c) => c.result === 'buy');
  const revenue = sold.reduce((a, c) => a + c.pay, 0);
  const lost = { price: 0, stock: 0, wait: 0, menu: 0 };
  for (const c of plan.customers) if (c.result !== 'buy') lost[c.result]++;
  for (const c of sold) for (const [k, n] of Object.entries(DRINKS[c.drink].need)) s.stock[k] -= n;
  const spoiled = s.stock.fruit; s.stock.fruit = 0;
  const w = wage(s);
  s.money += revenue + tips - w;
  const happy = sold.filter((c) => s.prices[c.drink] <= DRINKS[c.drink].base).length;
  const k = s.up.decor ? 1.5 : 1;
  const dRep = (happy * 0.025 + (sold.length - happy) * 0.008) * k - lost.stock * 0.05 - lost.wait * 0.04 - lost.price * 0.01;
  s.rep = Math.max(0, Math.min(10, s.rep + dRep));
  s.totalCups += sold.length;
  const rep = { day: s.day, weather: plan.weather.id, customers: plan.customers.length, sold: sold.length, revenue, tips, wage: w, spoiled, lost, dRep, money: s.money };
  s.history.push(rep);
  s.day++;
  return rep;
}
export const finished = (s) => s.day > DAYS;
export const bankrupt = (s) => s.money < 0;
