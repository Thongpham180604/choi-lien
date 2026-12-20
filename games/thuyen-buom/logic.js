// Đua Thuyền Buồm – đồ thị tốc độ theo góc gió, gió dịch chuyển & cơn giật, sân đua, AI đi zíc zắc (thuần, kiểm thử được).
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const deg = (r) => r * 180 / Math.PI, rad = (d) => d * Math.PI / 180;
// thuyền
export const BOATS = [
  { id: 'dinghy', name: 'Xuồng đơn', name_en: 'Dinghy', speed: 1, turn: 1.25, point: 40, accel: 1.2, cost: 0, hull: '#f4f4f0', len: 7 },
  { id: 'sloop', name: 'Thuyền buồm', name_en: 'Sloop', speed: 1.1, turn: 1.0, point: 38, accel: 1.0, cost: 900, hull: '#1e3a6a', len: 9 },
  { id: 'skiff', name: 'Thuyền lướt', name_en: 'Skiff', speed: 1.22, turn: 1.15, point: 41, accel: 1.4, cost: 2200, hull: '#e8323c', len: 8 },
  { id: 'cat', name: 'Thuyền đôi', name_en: 'Catamaran', speed: 1.36, turn: 0.85, point: 43, accel: 1.1, cost: 4200, hull: '#ffd23f', len: 9, cat: true },
  { id: 'foil', name: 'Thuyền cánh ngầm', name_en: 'Foiler', speed: 1.55, turn: 0.95, point: 40, accel: 1.6, cost: 8000, hull: '#2a2a35', len: 9, foil: true }
];
// hệ số tốc độ theo góc so với hướng gió thổi tới (độ, 0 = ngược gió)
export function polar(a, ng = 40) {
  a = Math.abs(a);
  if (a < ng) return 0;
  if (a < ng + 15) return 0.3 + 0.45 * ((a - ng) / 15);
  if (a <= 100) return 0.75 + 0.25 * Math.sin(((a - ng - 15) / (100 - ng - 15)) * Math.PI / 2);
  return 1 - 0.28 * ((a - 100) / 80);
}
// góc VMG ngược gió tối ưu cho thử nghiệm
export function bestUpwind(ng = 40) { let best = 0, ba = 0; for (let a = ng; a <= 90; a += 0.5) { const v = polar(a, ng) * Math.cos(rad(a)); if (v > best) { best = v; ba = a; } } return ba; }
export function bestDownwind(ng = 40) { let best = 0, ba = 180; for (let a = 90; a <= 180; a += 0.5) { const v = polar(a, ng) * -Math.cos(rad(a)); if (v > best) { best = v; ba = a; } } return ba; }
// gió: hướng thổi tới (from), dao động chậm + cơn giật di chuyển xuôi gió
export function makeWind(seed, cfg) {
  let s = seed >>> 0 || 1; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const ph = [r() * TAU, r() * TAU, r() * TAU];
  const gusts = Array.from({ length: cfg.gusts || 10 }, () => ({ x: (r() - 0.5) * 900, y: (r() - 0.5) * 900, r: 40 + r() * 60, k: 0.18 + r() * 0.22 * (cfg.gustK || 1) }));
  return {
    base: cfg.from, spd: cfg.spd, shift: cfg.shift, gusts, t: 0,
    from() { return this.base + rad(this.shift) * (0.6 * Math.sin(this.t * 0.045 + ph[0]) + 0.4 * Math.sin(this.t * 0.11 + ph[1])); },
    speedAt(x, y) { let k = 1; for (const g of this.gusts) { const d = Math.hypot(x - g.x, y - g.y); if (d < g.r) k += g.k * (1 - d / g.r); } return this.spd * k * (1 + 0.06 * Math.sin(this.t * 0.3 + ph[2])); },
    step(dt) {
      this.t += dt; const f = this.from(), vx = -Math.sin(f) * 9, vy = Math.cos(f) * 9;
      for (const g of this.gusts) { g.x += vx * dt; g.y += vy * dt; if (Math.hypot(g.x, g.y) > 520) { g.x = -g.x * 0.95; g.y = -g.y * 0.95; } }
    }
  };
}
// hướng theo quy ước: 0 = bắc (lên màn hình, -y), tăng theo chiều kim đồng hồ. vector hướng: (sin h, -cos h)
export const dirX = (h) => Math.sin(h), dirY = (h) => -Math.cos(h);
export const bearing = (x0, y0, x1, y1) => Math.atan2(x1 - x0, -(y1 - y0));
// bước vật lý thuyền: b {x,y,h,v,turnIn}, w gió, B thông số thuyền
export function stepBoat(b, dt, w, B, steer, extra = 1) {
  const from = w.from(), a = deg(Math.abs(angDiff(b.h, from)));
  const ws = w.speedAt(b.x, b.y), p = polar(a, B.point);
  const target = ws * 0.7 * B.speed * p * extra * (b.dirty ? 0.86 : 1);
  const k = target > b.v ? B.accel * 0.55 : (p === 0 ? 0.9 : 0.45);
  b.v += (target - b.v) * Math.min(1, k * dt);
  b.v = Math.max(0, b.v);
  const tr = B.turn * (0.55 + Math.min(1, b.v / 6) * 0.65) * 1.25;
  b.h += steer * tr * dt; b.h = ((b.h % TAU) + TAU) % TAU;
  b.x += dirX(b.h) * b.v * dt; b.y += dirY(b.h) * b.v * dt;
  b.luff = p === 0; b.aw = a; b.side = angDiff(from, b.h) > 0 ? 1 : -1; // mạn đón gió
  return a;
}
// AI: chọn hướng mong muốn tới đích, xử lý ngược gió/xuôi gió bằng zíc zắc
export function aiHeading(b, tx, ty, w, B, skill = 0.8) {
  const from = w.from(), br = bearing(b.x, b.y, tx, ty), rel = angDiff(from, br); // góc đích so với hướng gió tới
  const up = rad(bestUpwind(B.point) + (1 - skill) * 6), dn = rad(bestDownwind(B.point) - (1 - skill) * 8);
  const dist = Math.hypot(tx - b.x, ty - b.y);
  if (Math.abs(rel) < up) { // phải zíc zắc ngược gió
    if (b.tack == null) b.tack = rel >= 0 ? 1 : -1;
    // tới layline: đích nằm ngoài góc của mạn hiện tại → đổi mạn
    if (b.tack > 0 && rel < -up * 0.92 + 0.02) b.tack = -1;
    else if (b.tack < 0 && rel > up * 0.92 - 0.02) b.tack = 1;
    const lat = Math.sin(rel) * dist; // lệch ngang
    if (Math.abs(lat) > 70 + skill * 30 && Math.sign(lat) !== b.tack && b.tackCool <= 0) { b.tack = -b.tack; b.tackCool = 6; }
    return from + b.tack * up;
  }
  if (Math.abs(rel) > dn) { // ngược hướng xuôi gió thẳng → chạy chéo
    const s = rel >= 0 ? 1 : -1; if (b.gybe == null) b.gybe = s;
    if (b.gybe > 0 && rel < -dn) b.gybe = -1; else if (b.gybe < 0 && rel > dn) b.gybe = 1;
    return from + b.gybe * dn;
  }
  b.tack = null; b.gybe = null;
  return br;
}
// sân đua: phao theo hướng gió; trả về danh sách điểm (x,y) theo thứ tự + vạch xuất phát/đích
export function makeCourse(kind, from, len) {
  const ux = Math.sin(from), uy = -Math.cos(from), px = Math.cos(from), py = Math.sin(from); // ux,uy: về phía gió tới
  const P = (a, c) => ({ x: ux * a + px * c, y: uy * a + py * c });
  const start = { a: P(0, -60), b: P(0, 60) };
  let marks;
  if (kind === 'wl') marks = [P(len, 0), P(len * 0.1, 0)];
  else if (kind === 'tri') marks = [P(len, 0), P(len * 0.5, len * 0.55), P(len * 0.05, 0)];
  else if (kind === 'slalom') marks = [P(len * 0.55, -len * 0.35), P(len, len * 0.25), P(len * 0.45, len * 0.5), P(len * 0.15, -len * 0.1)];
  else marks = [P(len, 0), P(len * 0.1, 0)];
  const fin = kind === 'wl' ? { a: P(len * 0.72, -45), b: P(len * 0.72, 45) } : { a: P(-20, -50), b: P(-20, 50) };
  return { start, marks, fin, ux, uy, px, py };
}
// điểm qua vạch: dấu phía của điểm so với đoạn thẳng
export const sideOf = (L, x, y) => Math.sign((L.b.x - L.a.x) * (y - L.a.y) - (L.b.y - L.a.y) * (x - L.a.x));
export function onSegment(L, x, y, pad = 6) { const dx = L.b.x - L.a.x, dy = L.b.y - L.a.y, l2 = dx * dx + dy * dy; const t = ((x - L.a.x) * dx + (y - L.a.y) * dy) / l2; return t > -pad / Math.sqrt(l2) && t < 1 + pad / Math.sqrt(l2); }
// điểm mùa giải: hạng 1 = 1 điểm ...
export function seriesRank(points) { return points.map((p, i) => ({ i, p })).sort((a, b) => a.p - b.p || a.i - b.i).map((o) => o.i); }
// địa điểm
export const VENUES = [
  { id: 'lagoon', name: 'Vịnh Ngọc', name_en: 'Jade Bay', water: ['#1fa6b8', '#0f6f8f'], spd: 13, shift: 8, gusts: 8, course: ['wl', 'tri', 'wl'], len: 230, skill: 0.55, isl: 0 },
  { id: 'isles', name: 'Quần Đảo Đá', name_en: 'Rock Isles', water: ['#1d8fc0', '#0d5c8a'], spd: 14, shift: 12, gusts: 10, course: ['tri', 'slalom', 'wl'], len: 250, skill: 0.65, isl: 7 },
  { id: 'sunset', name: 'Biển Hoàng Hôn', name_en: 'Sunset Sea', water: ['#c86a6a', '#5a3a7a'], spd: 15, shift: 14, gusts: 12, course: ['wl', 'slalom', 'tri'], len: 250, skill: 0.72, isl: 3 },
  { id: 'fjord', name: 'Vịnh Băng', name_en: 'Ice Fjord', water: ['#4a8ab8', '#1d4a72'], spd: 16, shift: 18, gusts: 10, course: ['tri', 'wl', 'slalom'], len: 260, skill: 0.8, isl: 4, ice: 10 },
  { id: 'storm', name: 'Mũi Bão', name_en: 'Storm Cape', water: ['#3a5a6a', '#1a2a3a'], spd: 20, shift: 26, gusts: 16, gustK: 1.6, course: ['wl', 'tri', 'slalom'], len: 280, skill: 0.86, isl: 2 },
  { id: 'moon', name: 'Đêm Trăng', name_en: 'Moonlight Cup', water: ['#1a2a6a', '#0a1030'], spd: 15, shift: 16, gusts: 12, course: ['slalom', 'tri', 'wl'], len: 260, skill: 0.92, isl: 3, night: true }
];
export function venueOpen(i, res) { return i === 0 || (res[i - 1] || 0) >= 1; }
export function medalFor(place) { return place === 0 ? 3 : place === 1 ? 2 : place === 2 ? 1 : 0; }
