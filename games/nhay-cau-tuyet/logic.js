// Nhảy Cầu Tuyết – mô hình cầu nhảy, bay khí động học đơn giản và chấm điểm (đơn vị mét, giây).
export const GRAV = 9.81, TABLE_A = 11 * Math.PI / 180;
export const HILLS = [
  { id: 'n60', name: 'Đồi Thông Nhỏ', name_en: 'Pine Hill', K: 60, HS: 68, v0: 21.5, mv: 2.0, base: 60, beta: 34, lift: 0.52, night: false },
  { id: 'n95', name: 'Thung Lũng Gió', name_en: 'Windy Valley', K: 95, HS: 106, v0: 24.6, mv: 2.0, base: 60, beta: 35, lift: 0.67, night: false },
  { id: 'l125', name: 'Đại Cầu Phương Bắc', name_en: 'Northern Giant', K: 125, HS: 140, v0: 26.6, mv: 1.8, base: 60, beta: 35.5, lift: 0.71, night: true },
  { id: 'f200', name: 'Cầu Bay Mây', name_en: 'Cloud Flyer', K: 200, HS: 230, v0: 29.4, mv: 1.2, base: 120, beta: 36, lift: 0.79, night: false }
];
// Dựng biên dạng dốc tiếp đất: góc dốc tăng dần tới beta, giữ tới gần K, rồi thoải dần ra bãi dừng
export function makeHill(h) {
  const K = h.K, beta = h.beta * Math.PI / 180, h0 = Math.max(2.5, K * 0.03), dx = 0.25, xs = [], ys = [], arc = [];
  let y = -h0, a = 0, x = 0;
  const end = K * 1.9;
  for (let i = 0; x <= end; i++) {
    x = i * dx;
    let th;
    if (x < 0.3 * K) { const t = x / (0.3 * K); th = beta * (0.12 + 0.88 * t * t * (3 - 2 * t)); }
    else if (x < 0.92 * K) th = beta;
    else if (x < 1.55 * K) { const t = (x - 0.92 * K) / (0.63 * K); th = beta * (1 - t * t * (3 - 2 * t)); }
    else th = 0;
    if (i) { y -= Math.tan(th) * dx; a += dx / Math.cos(th); }
    xs.push(x); ys.push(y); arc.push(a);
  }
  return { ...h, xs, ys, arc, dx, h0, end };
}
export function hillAt(H, x) { const i = Math.max(0, Math.min(H.xs.length - 2, Math.floor(x / H.dx))), t = (x - H.xs[i]) / H.dx; return { y: H.ys[i] + (H.ys[i + 1] - H.ys[i]) * t, arc: H.arc[i] + (H.arc[i + 1] - H.arc[i]) * t, slope: Math.atan2(H.ys[i] - H.ys[i + 1], H.dx) }; }
// Khí động: hệ số nâng/cản theo góc tấn (rad)
export function aero(a) {
  const d = a * 180 / Math.PI;
  const cl = d <= 0 ? 0 : d < 38 ? Math.sin(d / 38 * Math.PI / 2) : Math.max(0.2, 1 - (d - 38) / 30);
  const cd = 0.35 + 1.6 * Math.pow(Math.sin(Math.max(0, a)), 2);
  return { cl, cd };
}
// Một bước bay. s = {x,y,vx,vy,p (góc thân so với phương ngang, rad)}, inp.lean: -1 (ngả về trước) .. +1 (ngả ra sau)
export function flyStep(s, inp, dt, H, eq = {}, wind = 0, gust = 0) {
  const v = Math.hypot(s.vx, s.vy), path = Math.atan2(s.vy, s.vx);
  // thân người tự ngả ra sau (mất thăng bằng) nếu không ấn; ấn thì ngả về trước
  s.pr = (s.pr || 0) + ((inp.lean * 1.5 + 0.55 + gust) - (s.pr || 0)) * Math.min(1, dt * 6);
  s.p += s.pr * dt;
  s.p = Math.max(-0.9, Math.min(1.4, s.p));
  const a = s.p - path; s.a = a;
  const { cl, cd } = aero(a);
  const va = v + wind * 0.6, k = va * va;
  const suit = 1 + (eq.suit || 0) * 0.018;
  const prep = s.land ? 0.55 : 1;
  const L = 0.0062 * cl * k * H.lift * suit * prep, D = 0.0042 * cd * k;
  const nx = -Math.sin(path), ny = Math.cos(path); // pháp tuyến hướng lên của quỹ đạo
  s.vx += (-D * Math.cos(path) + L * nx) * dt;
  s.vy += (-GRAV - D * Math.sin(path) + L * ny) * dt;
  s.x += s.vx * dt; s.y += s.vy * dt; s.t = (s.t || 0) + dt;
  s.wob = (s.wob || 0) + Math.abs(a - 0.55) * dt;
}
export function launch(H, q, eq = {}) {
  const v = H.v0 * (1 + (eq.skis || 0) * 0.006);
  const pop = 2.6 * q;
  return { x: 0, y: 0, vx: v * Math.cos(-TABLE_A) + pop * Math.sin(TABLE_A), vy: v * Math.sin(-TABLE_A) + pop * Math.cos(TABLE_A), p: 0.05 + q * 0.15, pr: 0, t: 0, wob: 0 };
}
// Mô phỏng cả cú bay với bộ điều khiển (để kiểm thử & AI)
export function simulate(H, q, ctrl, eq = {}, wind = 0) {
  const s = launch(H, q, eq), dt = 1 / 120;
  for (let i = 0; i < 120 * 15; i++) {
    flyStep(s, { lean: ctrl(s) }, dt, H, eq, wind);
    const g = hillAt(H, s.x);
    if (s.y <= g.y) return { dist: g.arc, t: s.t, s, impact: Math.abs(Math.atan2(s.vy, s.vx) + g.slope) };
  }
  return { dist: hillAt(H, s.x).arc, t: s.t, s };
}
export const keepAngle = (target) => (s) => { const path = Math.atan2(s.vy, s.vx), a = s.p - path; return a > target ? -1 : 0.2; };
// Điểm cự ly: base + (d − K) × mv
export function distPts(H, d) { return Math.max(0, Math.round((H.base + (d - H.K) * H.mv) * 10) / 10); }
// Điểm phong cách: 5 giám khảo, bỏ cao nhất & thấp nhất
export function stylePts(ded, rnd = Math.random) {
  const js = []; for (let i = 0; i < 5; i++) js.push(Math.max(0, Math.min(20, Math.round((20 - ded + (rnd() - 0.5) * 1.2) * 2) / 2)));
  const sorted = js.slice().sort((a, b) => a - b);
  return { judges: js, sum: sorted[1] + sorted[2] + sorted[3] };
}
export const roundD = (d) => Math.round(d * 2) / 2;
