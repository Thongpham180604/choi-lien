// Đỗ Xe Tài Tình – mô hình lái xe (xe đạp), va chạm hộp xoay (SAT), kiểm tra đỗ đúng ô, sinh 30 màn (thuần, kiểm thử được).
export const CAR = { L: 4.3, W: 1.85, wb: 2.65, maxSteer: 0.62, acc: 4.2, rev: 3.0, brake: 9, vmax: 9, vrev: 4 };
export const MODELS = [
  { id: 'sedan', name: 'Sedan', name_en: 'Sedan', C: CAR, cost: 0 },
  { id: 'mini', name: 'Xe mini', name_en: 'City mini', C: { ...CAR, L: 3.6, W: 1.7, wb: 2.3, maxSteer: 0.66 }, cost: 600 },
  { id: 'sport', name: 'Xe thể thao', name_en: 'Sports coupe', C: { ...CAR, L: 4.4, W: 1.9, wb: 2.6, acc: 6.5, vmax: 12, maxSteer: 0.58 }, cost: 1400 },
  { id: 'suv', name: 'Xe gầm cao', name_en: 'SUV', C: { ...CAR, L: 4.8, W: 2.0, wb: 2.9, maxSteer: 0.6, acc: 3.6 }, cost: 2500 }
];
export function stepCar(c, inp, dt, C = CAR) {
  // inp: steer -1..1, gas 0..1, rev 0..1
  const ts = inp.steer * C.maxSteer;
  c.steer += (ts - c.steer) * Math.min(1, dt * 6);
  if (inp.gas > 0) { if (c.v < -0.05) c.v = Math.min(0, c.v + C.brake * dt); else c.v = Math.min(C.vmax, c.v + C.acc * inp.gas * dt); }
  else if (inp.rev > 0) { if (c.v > 0.05) c.v = Math.max(0, c.v - C.brake * dt); else c.v = Math.max(-C.vrev, c.v - C.rev * inp.rev * dt); }
  else { const f = 2.2 * dt; c.v = Math.abs(c.v) <= f ? 0 : c.v - Math.sign(c.v) * f; }
  c.h += (c.v / C.wb) * Math.tan(c.steer) * dt;
  c.x += Math.cos(c.h) * c.v * dt; c.y += Math.sin(c.h) * c.v * dt;
}
// hộp xoay: {x,y,w(dài),h(rộng),a}
export function corners(b) { const c = Math.cos(b.a), s = Math.sin(b.a), hw = b.w / 2, hh = b.h / 2; return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [b.x + x * c - y * s, b.y + x * s + y * c]); }
function proj(pts, ax, ay) { let mn = Infinity, mx = -Infinity; for (const [x, y] of pts) { const d = x * ax + y * ay; if (d < mn) mn = d; if (d > mx) mx = d; } return [mn, mx]; }
// SAT: trả về {nx,ny,depth} đẩy A ra khỏi B, hoặc null
export function obbHit(A, B) {
  const pa = corners(A), pb = corners(B); let best = null;
  for (const a of [A.a, A.a + Math.PI / 2, B.a, B.a + Math.PI / 2]) {
    const ax = Math.cos(a), ay = Math.sin(a), [a0, a1] = proj(pa, ax, ay), [b0, b1] = proj(pb, ax, ay);
    const o = Math.min(a1, b1) - Math.max(a0, b0); if (o <= 0) return null;
    if (!best || o < best.depth) { const dir = (A.x - B.x) * ax + (A.y - B.y) * ay >= 0 ? 1 : -1; best = { nx: ax * dir, ny: ay * dir, depth: o }; }
  }
  return best;
}
export function circleHit(A, cx, cy, r) {
  const c = Math.cos(-A.a), s = Math.sin(-A.a), lx = (cx - A.x) * c - (cy - A.y) * s, ly = (cx - A.x) * s + (cy - A.y) * c;
  const qx = Math.max(-A.w / 2, Math.min(A.w / 2, lx)), qy = Math.max(-A.h / 2, Math.min(A.h / 2, ly)), dx = lx - qx, dy = ly - qy, d = Math.hypot(dx, dy);
  if (d >= r) return null;
  let nx, ny, depth; if (d > 1e-6) { nx = dx / d; ny = dy / d; depth = r - d; } else { const ex = A.w / 2 - Math.abs(lx), ey = A.h / 2 - Math.abs(ly); if (ex < ey) { nx = Math.sign(lx) || 1; ny = 0; depth = ex + r; } else { nx = 0; ny = Math.sign(ly) || 1; depth = ey + r; } }
  const C2 = Math.cos(A.a), S2 = Math.sin(A.a); return { nx: -(nx * C2 - ny * S2), ny: -(nx * S2 + ny * C2), depth }; // pháp tuyến đẩy hộp A
}
export const carBox = (c, C = CAR) => ({ x: c.x + Math.cos(c.h) * (C.wb / 2 - 0.05), y: c.y + Math.sin(c.h) * (C.wb / 2 - 0.05), w: C.L, h: C.W, a: c.h });
// xe nằm trọn trong ô & đúng hướng
export function parkedIn(c, spot, C = CAR) {
  const b = carBox(c, C), pts = corners(b), cs = Math.cos(-spot.a), sn = Math.sin(-spot.a);
  for (const [x, y] of pts) { const lx = (x - spot.x) * cs - (y - spot.y) * sn, ly = (x - spot.x) * sn + (y - spot.y) * cs; if (Math.abs(lx) > spot.w / 2 || Math.abs(ly) > spot.h / 2) return false; }
  let d = Math.abs(((b.a - spot.a) % Math.PI + Math.PI) % Math.PI); d = Math.min(d, Math.PI - d);
  if (d > 0.21) return false;
  if (spot.dir) { const f = Math.cos(b.a - spot.a); if (spot.dir === 1 && f < 0) return false; if (spot.dir === -1 && f > 0) return false; }
  return true;
}
// độ chính xác 0..1 (tâm & góc)
export function precision(c, spot, C = CAR) { const b = carBox(c, C); let d = Math.abs(((b.a - spot.a) % Math.PI + Math.PI) % Math.PI); d = Math.min(d, Math.PI - d); const off = Math.hypot(b.x - spot.x, b.y - spot.y); return Math.max(0, 1 - off / 1.2 - d / 0.4); }
// ---------- màn chơi ----------
// thế giới: 0..40 × 0..24 (m). Vật cản: hộp (xe đậu, tường, bồn cây), nón (tròn)
const PCOL = ['#e8323c', '#2f6ff0', '#2fd07a', '#ffd23f', '#8a2be2', '#f4f4f4', '#1b1b25', '#ff8a1f', '#3fd0d0'];
function parked(x, y, a, k) { return { t: 'car', x, y, w: 4.3, h: 1.85, a, col: PCOL[k % PCOL.length] }; }
function wallB(x, y, w, h) { return { t: 'wall', x, y, w, h, a: 0 }; }
export function level(n) {
  const r = rng(n * 7919 + 17), tier = Math.floor(n / 6), tight = Math.min(1, n / 29);
  const L = { n, W: 40, H: 24, obs: [], cones: [], stalls: [], start: { x: 4, y: 12, h: 0 }, spot: null, par: 30 - tier * 2, kind: '' };
  const kinds = ['bay', 'reverse', 'parallel', 'angled', 'slalom', 'garage'];
  const kind = n < 6 ? kinds[[0, 0, 1, 1, 2, 3][n]] : kinds[(n + Math.floor(n / 6)) % kinds.length];
  L.kind = kind;
  const gap = 3.4 - tight * 0.75; // độ rộng ô
  if (kind === 'bay' || kind === 'reverse') {
    // hàng ô đỗ phía trên, xe đậu kín trừ ô mục tiêu
    const nS = 8, x0 = 8, sy = 19.5, target = 2 + Math.floor(r() * 4);
    for (let i = 0; i < nS; i++) { const x = x0 + i * gap; L.stalls.push({ x, y: sy, w: 5.4, h: gap, a: Math.PI / 2 }); if (i === target) L.spot = { x, y: sy, w: 5.4, h: gap - 0.1, a: Math.PI / 2, dir: kind === 'reverse' ? -1 : 1 }; else if (r() < 0.85 || Math.abs(i - target) === 1) L.obs.push(parked(x + (r() - 0.5) * (gap - 2.2) * 0.6, sy + (r() - 0.5) * 0.4, Math.PI / 2 + (r() - 0.5) * 0.08, i + n)); }
    if (n > 8) for (let i = 0; i < nS; i++) { const x = x0 + i * gap; L.stalls.push({ x, y: 4.2, w: 5.4, h: gap, a: Math.PI / 2 }); if (r() < 0.7) L.obs.push(parked(x, 4.5, -Math.PI / 2, i * 3 + n)); }
    L.obs.push(wallB(20, 23.3, 40, 1.4));
    L.start = { x: 3.5, y: 11, h: 0 };
  } else if (kind === 'parallel') {
    const len = 6.9 - tight * 1.0, cy = 21, x = 16 + r() * 8;
    L.spot = { x, y: cy, w: len, h: 2.3, a: 0, dir: 0 };
    L.obs.push(parked(x - len / 2 - 2.35, cy, 0, n)); L.obs.push(parked(x + len / 2 + 2.35, cy, 0, n + 1));
    for (let k = 0; k < 2; k++) { L.obs.push(parked(x - len / 2 - 7 - k * 5, cy, 0, n + 3 + k)); L.obs.push(parked(x + len / 2 + 7 + k * 5, cy, 0, n + 5 + k)); }
    L.obs.push(wallB(20, 22.9, 40, 1.2)); // vỉa hè
    if (n > 10) L.obs.push(parked(30, 15.5, Math.PI, n + 2));
    L.start = { x: 4, y: 16.5, h: 0 };
  } else if (kind === 'angled') {
    const ang = Math.PI / 2 - 0.6, nS = 7, x0 = 10, sy = 18, target = 2 + Math.floor(r() * 3), g2 = gap + 0.8;
    for (let i = 0; i < nS; i++) { const x = x0 + i * g2; L.stalls.push({ x, y: sy, w: 5.4, h: gap, a: ang }); if (i === target) L.spot = { x, y: sy, w: 5.4, h: gap - 0.1, a: ang, dir: 1 }; else L.obs.push(parked(x, sy, ang, i + n)); }
    L.obs.push(wallB(20, 23.3, 40, 1.4));
    L.start = { x: 3.5, y: 10, h: 0 };
  } else if (kind === 'slalom') {
    for (let i = 0; i < 6 + tier; i++) L.cones.push({ x: 8 + i * 4, y: 12 + (i % 2 ? 2.3 : -2.3) * (1 - tight * 0.2), r: 0.35 });
    L.spot = { x: 34.5, y: 12 + (r() < 0.5 ? -6 : 6), w: 5.4, h: gap - 0.1, a: 0, dir: 1 };
    L.obs.push(wallB(39.4, 12, 1.2, 24));
    L.obs.push(parked(34.5, L.spot.y + (L.spot.y > 12 ? -gap : gap), 0, n)); L.obs.push(parked(34.5, L.spot.y + (L.spot.y > 12 ? gap : -gap) * 1, 0, n + 2));
    L.start = { x: 3, y: 12, h: 0 };
  } else { // garage: lối vào hẹp có tường hai bên, lùi vào
    const gx = 22 + r() * 8, gw = gap + 0.2;
    L.spot = { x: gx, y: 20.2, w: 5.2, h: gw - 0.3, a: Math.PI / 2, dir: n % 2 ? -1 : 1 };
    L.obs.push(wallB(gx - gw / 2 - 0.3, 20.4, 0.6, 5.6)); L.obs.push(wallB(gx + gw / 2 + 0.3, 20.4, 0.6, 5.6)); L.obs.push(wallB(gx, 23.3, gw + 1.2, 0.6));
    for (let i = 0; i < 3 + tier; i++) L.cones.push({ x: 10 + r() * 20, y: 7 + r() * 8, r: 0.35 });
    L.obs.push(parked(gx - gw / 2 - 3, 21, Math.PI / 2, n)); L.obs.push(parked(gx + gw / 2 + 3, 21, Math.PI / 2, n + 1));
    L.start = { x: 4, y: 8, h: 0 };
  }
  // tường quanh bãi
  L.obs.push(wallB(20, -0.5, 40, 1)); L.obs.push(wallB(-0.5, 12, 1, 24)); L.obs.push(wallB(40.5, 12, 1, 24)); L.obs.push(wallB(20, 24.5, 40, 1));
  // bồn cây ngẫu nhiên (không chặn đường chính)
  if (n > 3) for (let k = 0; k < 2; k++) { const x = 6 + r() * 28, y = 1.5; L.obs.push({ t: 'plant', x, y, w: 3, h: 1.6, a: 0 }); }
  L.par = Math.round(24 + (kind === 'parallel' ? 10 : kind === 'garage' ? 8 : kind === 'slalom' ? 6 : 0) - tight * 4);
  return L;
}
export const LEVELS = 30;
export function starsFor(time, hits, par) { if (hits >= 3) return 1; let s = 1; if (time <= par * 1.6) s++; if (time <= par && hits === 0) s++; return Math.min(3, s); }
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
export const KIND_NAME = { bay: ['Đỗ thẳng vào ô', 'Nose-in bay'], reverse: ['Lùi vào ô', 'Reverse bay'], parallel: ['Đỗ song song', 'Parallel park'], angled: ['Ô đỗ chéo', 'Angled bay'], slalom: ['Lượn cọc rồi đỗ', 'Cone slalom'], garage: ['Vào gara hẹp', 'Tight garage'] };
