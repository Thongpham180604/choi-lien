// Bowling Ngôi Sao – vật lý bóng & ki (2D trên mặt đường băng), tính điểm 10 frame (thuần, kiểm thử được).
export const LANE = { len: 18.29, half: 0.533, gutter: 0.62, oil: 12.2, deck: 19.25 };
export const BALL_R = 0.108, PIN_R = 0.06;
// toạ độ 10 ki: x ngang, z dọc đường băng
export const PIN_POS = (() => {
  const out = [], sp = 0.3048, row = 0.2635; let n = 0;
  for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) { out.push({ id: ++n, x: (k - r / 2) * sp, z: LANE.len + r * row }); }
  return out; // 1, 2-3, 4-6, 7-10 (trái → phải)
})();
export const BALLS = [
  { id: 'house', name: 'Bóng nhà', name_en: 'House ball', mass: 6.0, hook: 0.55, col: ['#3a7bd5', '#1b3f7a'], cost: 0 },
  { id: 'cherry', name: 'Anh đào', name_en: 'Cherry', mass: 6.4, hook: 0.75, col: ['#ff4d6d', '#8a1030'], cost: 400 },
  { id: 'galaxy', name: 'Thiên hà', name_en: 'Galaxy', mass: 6.8, hook: 0.9, col: ['#8a5cff', '#1a0a4a'], cost: 1100, swirl: true },
  { id: 'lava', name: 'Dung nham', name_en: 'Lava', mass: 7.0, hook: 1.0, col: ['#ff9a1f', '#7a1a00'], cost: 2200, swirl: true },
  { id: 'aurora', name: 'Cực quang', name_en: 'Aurora', mass: 7.2, hook: 1.15, col: ['#2fd0b0', '#0a3a5a'], cost: 4000, swirl: true }
];
export function newRack(standing = null) { return PIN_POS.map((p) => ({ id: p.id, x: p.x, z: p.z, vx: 0, vz: 0, up: standing ? standing.includes(p.id) : true, gone: false, fall: 0, fa: 0, spin: 0 })); }
// mô phỏng một lượt ném: ball {x, z, vx, vz, spin, mass, hook}
export function makeBall(x0, ang, speed, spin, B) { return { x: x0, z: 0.2, vx: Math.sin(ang) * speed, vz: Math.cos(ang) * speed, spin, mass: B.mass, hook: B.hook, gutter: false, roll: 0, done: false }; }
export function step(ball, pins, dt) {
  const b = ball;
  if (!b.done) {
    if (!b.gutter) {
      const dry = b.z > LANE.oil ? 1 : 0.12 + 0.2 * (b.z / LANE.oil);
      b.vx += b.spin * b.hook * 1.4 * dry * dt;
      b.vz -= 0.12 * dt; // ma sát lăn
      if (Math.abs(b.x) > LANE.half + BALL_R * 0.2 && b.z < LANE.len - 0.2) { b.gutter = true; b.x = Math.sign(b.x) * LANE.gutter; b.vx = 0; }
    }
    b.x += b.vx * dt; b.z += b.vz * dt; b.roll += Math.hypot(b.vx, b.vz) * dt / BALL_R;
    if (b.z > LANE.deck + 0.4 || b.vz <= 0.05) b.done = true;
  }
  // va chạm bóng – ki
  if (!b.done && !b.gutter) for (const p of pins) { if (p.gone) continue; collide(b, b.mass, BALL_R, p, 1.5, p.up ? PIN_R : 0.085, 0.75); }
  // ki – ki
  for (let i = 0; i < pins.length; i++) {
    const p = pins[i]; if (p.gone) continue;
    for (let j = i + 1; j < pins.length; j++) { const q = pins[j]; if (q.gone) continue; collide(p, 1.5, p.up ? PIN_R : 0.085, q, 1.5, q.up ? PIN_R : 0.085, 0.6); }
  }
  for (const p of pins) {
    if (p.gone) continue;
    const s = Math.hypot(p.vx, p.vz);
    if (p.up && s > 0.25) { p.up = false; const j = (Math.random() - 0.5) * 0.5 * Math.min(1, s / 2); p.vx += j; p.fa = Math.atan2(p.vx, p.vz); p.spin = (Math.random() - 0.5) * 14; }
    if (!p.up) { p.fall = Math.min(1, p.fall + dt * 6); p.fa += p.spin * dt; p.spin *= Math.exp(-2 * dt); }
    const k = Math.exp(-(p.up ? 6 : 2.2) * dt); p.vx *= k; p.vz *= k;
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (Math.abs(p.x) > LANE.half + 0.12) { if (p.z > LANE.len - 0.4) { p.vx = -p.vx * 0.5; p.x = Math.sign(p.x) * (LANE.half + 0.12); if (p.up) { p.up = false; p.fa = Math.atan2(p.vx, p.vz); } } }
    if (p.z > LANE.deck || p.z < LANE.len - 1.2) p.gone = true;
  }
}
function collide(a, ma, ra, b, mb, rb, e) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = ra + rb;
  if (d >= m || d < 1e-6) return false;
  const nx = dx / d, nz = dz / d, rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  const ov = m - d, ta = mb / (ma + mb), tb = ma / (ma + mb);
  a.x -= nx * ov * ta; a.z -= nz * ov * ta; b.x += nx * ov * tb; b.z += nz * ov * tb;
  if (rv > 0) return true;
  const j = -(1 + e) * rv / (1 / ma + 1 / mb);
  a.vx -= (j / ma) * nx; a.vz -= (j / ma) * nz; b.vx += (j / mb) * nx; b.vz += (j / mb) * nz;
  // ki bị va mạnh văng ngang
  return true;
}
export function moving(ball, pins) { if (!ball.done && ball.z < LANE.deck) return true; return pins.some((p) => !p.gone && Math.hypot(p.vx, p.vz) > 0.03); }
export function standing(pins) { return pins.filter((p) => p.up && !p.gone).map((p) => p.id); }
// mô phỏng nhanh (AI / kiểm thử): trả về danh sách ki còn đứng
export function simulate(x0, ang, speed, spin, B, stand = null) {
  const ball = makeBall(x0, ang, speed, spin, B), pins = newRack(stand);
  for (let t = 0; t < 9; t += 1 / 240) { step(ball, pins, 1 / 240); if (t > 2 && !moving(ball, pins)) break; }
  return standing(pins);
}
// ---------- tính điểm ----------
// rolls: mảng số ki đổ mỗi lần ném; trả về { frames:[{r:[...], score|null}], total }
export function score(rolls) {
  const frames = []; let i = 0, total = 0;
  for (let f = 0; f < 10; f++) {
    if (i >= rolls.length) { frames.push({ r: [], score: null }); continue; }
    if (f < 9) {
      if (rolls[i] === 10) { const b1 = rolls[i + 1], b2 = rolls[i + 2]; const ok = b1 != null && b2 != null; if (ok) total += 10 + b1 + b2; frames.push({ r: [10], score: ok ? total : null, strike: true }); i += 1; }
      else { const a = rolls[i], b = rolls[i + 1]; if (b == null) { frames.push({ r: [a], score: null }); i += 1; continue; } if (a + b === 10) { const c = rolls[i + 2]; if (c != null) total += 10 + c; frames.push({ r: [a, b], score: c != null ? total : null, spare: true }); } else { total += a + b; frames.push({ r: [a, b], score: total }); } i += 2; }
    } else {
      const r = rolls.slice(i, i + 3), a = r[0], b = r[1], c = r[2];
      const need = a === 10 || (a + b === 10) ? 3 : 2;
      const done = r.length >= need;
      if (done) total += r.slice(0, need).reduce((s, v) => s + v, 0);
      frames.push({ r: r.slice(0, need), score: done ? total : null, tenth: true });
      i += r.length;
    }
  }
  return { frames, total };
}
// trạng thái lượt: frame hiện tại, lần ném thứ mấy, có xếp lại ki không
export function turnState(rolls) {
  let i = 0;
  for (let f = 0; f < 9; f++) {
    if (i >= rolls.length) return { frame: f, ball: 0, reset: true };
    if (rolls[i] === 10) { i++; continue; }
    if (i + 1 >= rolls.length) return { frame: f, ball: 1, reset: false };
    i += 2;
  }
  const r = rolls.slice(i), a = r[0], b = r[1];
  if (r.length === 0) return { frame: 9, ball: 0, reset: true };
  if (r.length === 1) return { frame: 9, ball: 1, reset: a === 10 };
  if (r.length === 2) { if (a === 10) return { frame: 9, ball: 2, reset: b === 10 }; if (a + b === 10) return { frame: 9, ball: 2, reset: true }; return null; }
  return null; // hết game
}
export function marks(fr) { // ký hiệu hiển thị cho một frame
  const r = fr.r; const out = [];
  if (fr.tenth) {
    const n = (v) => (v === 0 ? '–' : String(v)), a = r[0], b = r[1], c = r[2];
    if (a != null) out.push(a === 10 ? 'X' : n(a));
    if (b != null) out.push(a === 10 ? (b === 10 ? 'X' : n(b)) : a + b === 10 ? '/' : n(b));
    if (c != null) out.push(a === 10 && b === 10 ? (c === 10 ? 'X' : n(c)) : a === 10 ? (b + c === 10 ? '/' : n(c)) : c === 10 ? 'X' : n(c));
    return out;
  }
  if (r[0] === 10) return ['', 'X'];
  if (r.length === 2 && r[0] + r[1] === 10) return [r[0] === 0 ? '–' : String(r[0]), '/'];
  return r.map((v) => (v === 0 ? '–' : String(v)));
}
export const OPP = [
  { name: 'Bé Na', name_en: 'Little Na', sk: 0.35, avatar: '🧒' },
  { name: 'Chú Tư', name_en: 'Uncle Tu', sk: 0.5, avatar: '👨‍🔧' },
  { name: 'Mây', name_en: 'Mây', sk: 0.6, avatar: '👩‍🎤' },
  { name: 'Robo-7', name_en: 'Robo-7', sk: 0.7, avatar: '🤖' },
  { name: 'Bà Sáu', name_en: 'Granny Sau', sk: 0.78, avatar: '👵' },
  { name: 'Kiện tướng Vũ', name_en: 'Master Vu', sk: 0.86, avatar: '🥋' },
  { name: 'Ngôi Sao', name_en: 'The Star', sk: 0.93, avatar: '⭐' }
];
// thử thách cứu ki lẻ: ki còn lại
export const SPARES = [[7], [10], [2, 4, 5, 8], [3, 6], [1, 2, 4], [6, 10], [4, 7], [2, 8], [3, 5, 6, 9], [5], [4, 9], [1, 3, 6, 10], [2, 7], [3, 10], [4, 6], [7, 10], [6, 7, 10], [4, 6, 7, 10]];
export const SPLIT_NAMES = { '7,10': '7–10' };
