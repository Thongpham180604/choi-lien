// Vua Drift – phần logic thuần (đường đua, vật lý xe, tính điểm drift) để kiểm thử được.
export const TW = 210, RUN = 62, WALL = 14; // bề rộng mặt đường, vùng thoát hiểm mỗi bên, bề dày tường

// Đường đua: điểm điều khiển (vòng kín, Catmull-Rom). theme: bảng màu + đồ trang trí
export const TRACKS = [
  { id: 'port', name: 'Cảng Đêm', name_en: 'Night Harbour', theme: 'port', pts: [[0, 0], [700, -60], [1150, 120], [1250, 520], [980, 820], [560, 700], [260, 940], [-180, 860], [-420, 480], [-330, 120]] },
  { id: 'pass', name: 'Đèo Lá Phong', name_en: 'Maple Pass', theme: 'pass', pts: [[0, 0], [520, -220], [980, -120], [1120, 260], [860, 520], [1180, 860], [820, 1160], [380, 980], [120, 1240], [-300, 1080], [-260, 620], [-480, 300]] },
  { id: 'air', name: 'Sân Bay Hoàng Hôn', name_en: 'Sunset Airfield', theme: 'air', pts: [[0, 0], [1500, 0], [1780, 260], [1500, 560], [1000, 560], [820, 860], [400, 900], [160, 620], [-300, 700], [-420, 300]] },
  { id: 'neon', name: 'Phố Neon', name_en: 'Neon Streets', theme: 'neon', pts: [[0, 0], [600, 0], [640, -520], [1200, -560], [1240, 120], [1080, 440], [1320, 760], [720, 1020], [380, 560], [0, 760], [-360, 560], [-360, 140]] },
  { id: 'dune', name: 'Đồi Cát Vàng', name_en: 'Golden Dunes', theme: 'dune', pts: [[0, 0], [420, -380], [900, -300], [1080, 100], [1500, 160], [1620, 620], [1200, 960], [760, 760], [420, 1080], [-80, 960], [-60, 640], [-440, 560], [-460, 140]] }
];

// Lấy mẫu đường tâm dày (mỗi ~10px): x, y, góc, độ cong, quãng đường tích lũy
export function sampleTrack(tr, step = 10) {
  const P = tr.pts, n = P.length, out = [];
  const cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), m = Math.max(4, Math.ceil(len / step));
    for (let k = 0; k < m; k++) { const t = k / m; out.push({ x: cr(p0[0], p1[0], p2[0], p3[0], t), y: cr(p0[1], p1[1], p2[1], p3[1], t) }); }
  }
  let d = 0;
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    a.a = Math.atan2(b.y - a.y, b.x - a.x); a.d = d; d += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < out.length; i++) { const a = out[(i - 1 + out.length) % out.length], b = out[(i + 1) % out.length]; let da = b.a - a.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; out[i].k = da; }
  out.len = d;
  return out;
}
// Khoảng cách gần nhất giữa hai đoạn đường không kề nhau (để kiểm tra đường không tự chồng lên nhau)
export function minGap(S, skip = 60) {
  let best = Infinity;
  for (let i = 0; i < S.length; i += 3) for (let j = i + skip; j < S.length; j += 3) {
    if (S.length - j + i < skip) continue;
    const d = Math.hypot(S[i].x - S[j].x, S[i].y - S[j].y); if (d < best) best = d;
  }
  return best;
}
// Tìm điểm mẫu gần nhất quanh chỉ số gợi ý (tìm cục bộ, hoặc toàn bộ nếu hint < 0)
export function nearest(S, x, y, hint = -1) {
  let bi = 0, bd = Infinity; const n = S.length;
  if (hint < 0) { for (let i = 0; i < n; i++) { const d = (S[i].x - x) ** 2 + (S[i].y - y) ** 2; if (d < bd) { bd = d; bi = i; } } }
  else for (let o = -40; o <= 40; o++) { const i = (hint + o + n) % n, d = (S[i].x - x) ** 2 + (S[i].y - y) ** 2; if (d < bd) { bd = d; bi = i; } }
  const s = S[bi], nx = -Math.sin(s.a), ny = Math.cos(s.a), lat = (x - s.x) * nx + (y - s.y) * ny;
  return { i: bi, lat, d: Math.sqrt(bd) };
}

// Xe: chỉ số gốc. pow gia tốc, top tốc độ tối đa, grip bám đường, yaw lực xoay, slide độ dễ trượt
export const CARS = [
  { id: 'bong', name: 'Bông Coupe', name_en: 'Puff Coupe', price: 0, pow: 430, top: 560, grip: 7.0, yaw: 3.1, slide: 1.0, col: '#ff5d73', shape: 0 },
  { id: 'chop', name: 'Tia Chớp', name_en: 'Bolt Hatch', price: 1500, pow: 470, top: 590, grip: 7.6, yaw: 3.5, slide: 0.95, col: '#4fc3ff', shape: 1 },
  { id: 'bo', name: 'Bò Tót V8', name_en: 'Bull V8', price: 4000, pow: 590, top: 650, grip: 6.4, yaw: 3.0, slide: 1.25, col: '#ffb020', shape: 2 },
  { id: 'cao', name: 'Cáo Bạc GT', name_en: 'Silver Fox GT', price: 8000, pow: 560, top: 700, grip: 7.8, yaw: 3.4, slide: 1.1, col: '#c9d3e6', shape: 3 },
  { id: 'rong', name: 'Rồng Đỏ R', name_en: 'Red Dragon R', price: 15000, pow: 680, top: 760, grip: 8.2, yaw: 3.7, slide: 1.2, col: '#e6262e', shape: 4 }
];
export const UPG = [
  { id: 'eng', name: 'Động cơ', name_en: 'Engine', d: '+tăng tốc, +tốc độ', d_en: '+acceleration, +top speed', base: 400 },
  { id: 'tyre', name: 'Lốp', name_en: 'Tyres', d: '+bám đường, xe dễ kiểm soát', d_en: '+grip, easier control', base: 350 },
  { id: 'hb', name: 'Phanh tay & góc lái', name_en: 'Handbrake & lock', d: '+góc drift sâu, xoay nhanh', d_en: '+deeper angles, faster rotation', base: 450 }
];
export const upgCost = (u, lv) => Math.round(u.base * Math.pow(1.85, lv));
export function carStats(ci, up = {}) {
  const c = CARS[ci], e = up.eng || 0, t = up.tyre || 0, h = up.hb || 0;
  return { pow: c.pow * (1 + e * 0.07), top: c.top * (1 + e * 0.045), grip: c.grip * (1 + t * 0.06), yaw: c.yaw * (1 + h * 0.05), slide: c.slide * (1 + h * 0.04) };
}
export function newCar(x, y, a) { return { x, y, a, vx: 0, vy: 0, w: 0, steer: 0, slip: 0, spd: 0, drifting: false, hit: 0 }; }
// Một bước vật lý. inp: { st: -1..1, gas: 0..1, brk: 0..1, hb: bool }
export function stepCar(c, inp, s, dt, surf = 1) {
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  let vf = c.vx * fx + c.vy * fy, vr = -c.vx * fy + c.vy * fx;
  const spd = Math.hypot(c.vx, c.vy);
  c.steer += (inp.st - c.steer) * Math.min(1, dt * 12);
  // lực đẩy / phanh
  const top = s.top * (surf < 1 ? 0.55 : 1);
  if (inp.gas > 0) vf += s.pow * inp.gas * Math.max(0, 1 - vf / top) * dt;
  if (inp.brk > 0) { if (vf > 20) vf -= 900 * inp.brk * dt; else vf -= 260 * inp.brk * Math.max(0, 1 + vf / 180) * dt; }
  if (inp.hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 160 * dt);
  vf -= vf * (0.22 + (surf < 1 ? 1.6 : 0)) * dt; // cản lăn + cỏ
  // góc trượt hiện tại
  const slip = spd > 30 ? Math.atan2(vr, Math.abs(vf) + 1) : 0;
  // bám ngang: giảm mạnh khi phanh tay, khi đang trượt sâu mà vẫn giữ ga (thả đuôi)
  let grip = s.grip * surf;
  const deep = Math.abs(slip) > 0.22;
  if (inp.hb) grip *= 0.12;
  else if (deep && inp.gas > 0.3) grip *= 0.3 / s.slide;
  else if (deep) grip *= 0.55;
  vr *= Math.exp(-grip * dt);
  // xoay: theo lái, mạnh hơn khi trượt, tự cân lại theo hướng chạy
  const sf = Math.min(1, spd / 170) * (vf < -5 ? -1 : 1);
  let wT = c.steer * s.yaw * sf * (deep || inp.hb ? 1.35 * s.slide : 1);
  if (inp.hb && spd > 120) wT += c.steer * 1.4;
  c.w += (wT - c.w) * Math.min(1, dt * (deep ? 5 : 9));
  // tự cân: đầu xe kéo dần về hướng vận tốc (đánh lái ngược giữ góc)
  if (spd > 60 && vf > 0) c.w += -slip * (inp.gas > 0.3 && deep ? 1.2 : 3.4) * dt * 3;
  c.a += c.w * dt;
  c.vx = fx * vf - fy * vr; c.vy = fy * vf + fx * vr;
  // quay vector vận tốc theo đầu xe một phần (lốp trước kéo)
  c.x += c.vx * dt; c.y += c.vy * dt;
  c.slip = slip; c.spd = spd; c.vf = vf;
  c.drifting = Math.abs(slip) > 0.3 && spd > 170 && vf > 60;
  if (c.hit > 0) c.hit -= dt;
}
// Va tường: đẩy xe về trong, nảy vận tốc; trả về lực va (0 nếu không chạm)
export function wallCollide(c, S, near) {
  const lim = TW / 2 + RUN - 12;
  if (Math.abs(near.lat) <= lim) return 0;
  const s = S[near.i], nx = -Math.sin(s.a), ny = Math.cos(s.a), sg = Math.sign(near.lat);
  const pen = Math.abs(near.lat) - lim;
  c.x -= nx * sg * pen; c.y -= ny * sg * pen;
  const vn = (c.vx * nx + c.vy * ny) * sg;
  if (vn > 0) { c.vx -= nx * sg * vn * 1.45; c.vy -= ny * sg * vn * 1.45; c.vx *= 0.82; c.vy *= 0.82; c.w *= 0.4; }
  return Math.max(0, vn);
}
// Điểm drift mỗi giây ở tốc độ & góc hiện tại
export function driftRate(c) { if (!c.drifting) return 0; const ang = Math.min(Math.abs(c.slip), 1.2); return (c.spd / 2) * (0.6 + ang * 1.8); }
export const MULT_T = 1.4; // mỗi 1,4 giây drift liên tục +1 hệ số (tối đa ×6)
export function chainMult(time) { return Math.min(6, 1 + Math.floor(time / MULT_T)); }
export function rankName(p) { return p >= 20000 ? ['HUYỀN THOẠI!', 'LEGENDARY!'] : p >= 10000 ? ['ĐIÊN RỒ!', 'INSANE!'] : p >= 5000 ? ['XUẤT SẮC!', 'AWESOME!'] : p >= 2000 ? ['TUYỆT!', 'GREAT!'] : p >= 600 ? ['ĐẸP!', 'NICE!'] : null; }

// Sự kiện sự nghiệp: kiểu score (điểm drift trong số vòng), time (thời gian vòng), zone (chỉ tính điểm trong vùng drift)
// Mốc 1–3 sao tính theo chiều dài đường (lv = độ khó tăng dần theo thứ tự sự kiện)
export const EVENTS = [
  { t: 0, type: 'score', laps: 2, lv: 0 }, { t: 0, type: 'time', laps: 2, lv: 0 }, { t: 1, type: 'score', laps: 2, lv: 0.1 },
  { t: 0, type: 'zone', laps: 2, lv: 0.1 }, { t: 1, type: 'time', laps: 2, lv: 0.15 }, { t: 2, type: 'score', laps: 2, lv: 0.2 },
  { t: 1, type: 'zone', laps: 2, lv: 0.25 }, { t: 2, type: 'time', laps: 2, lv: 0.3 }, { t: 3, type: 'score', laps: 2, lv: 0.35 },
  { t: 2, type: 'zone', laps: 2, lv: 0.4 }, { t: 3, type: 'time', laps: 2, lv: 0.45 }, { t: 4, type: 'score', laps: 2, lv: 0.5 },
  { t: 3, type: 'zone', laps: 3, lv: 0.55 }, { t: 4, type: 'time', laps: 2, lv: 0.6 }, { t: 4, type: 'zone', laps: 3, lv: 0.65 }
];
const r100 = (v) => Math.round(v / 100) * 100;
export function goalsFor(ev, len) {
  const k = 1 + ev.lv, L = len * ev.laps;
  if (ev.type === 'time') return [250, 290, 325].map((v) => Math.round(L / (v * (1 + ev.lv * 0.25))));
  if (ev.type === 'zone') return [0.3, 0.7, 1.15].map((f) => r100(L * f * k));
  return [0.6, 1.3, 2.2].map((f) => r100(L * f * k));
}
export function starsFor(ev, goal, v) { if (ev.type === 'time') return goal.filter((g) => v <= g).length; return goal.filter((g) => v >= g).length; }
export const unlockNeed = (i) => Math.max(0, Math.floor(i * 1.6) - 1); // số sao cần để mở sự kiện i
// Vùng drift: các đoạn cua gắt nhất của đường (3–4 vùng)
export function zonesFor(S) {
  const n = S.length, sc = [];
  for (let i = 0; i < n; i += 4) { let k = 0; for (let o = -12; o <= 12; o++) k += S[(i + o + n) % n].k; sc.push([Math.abs(k), i]); }
  sc.sort((a, b) => b[0] - a[0]);
  const z = [];
  for (const [, i] of sc) { if (z.every((q) => Math.min(Math.abs(q - i), n - Math.abs(q - i)) > n / 7)) z.push(i); if (z.length >= 4) break; }
  return z.sort((a, b) => a - b).map((i) => ({ a: (i - 22 + n) % n, b: (i + 22) % n }));
}
export const inZone = (z, i, n) => (z.a < z.b ? i >= z.a && i <= z.b : i >= z.a || i <= z.b);
