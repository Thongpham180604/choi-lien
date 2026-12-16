// Phi Đội Bầu Trời – logic thuần: đội hình, đường bay, đợt tấn công, trùm.
export const W = 360, H = 640;
export const COLS = 8, ROWS = 5, TOTAL_WAVES = 20;
export const TYPES = [
  { name: 'bọ lá', hp: 1, score: 50, dive: 150, shoot: 0.25, color: '#7fcf9a' },
  { name: 'ong mật', hp: 1, score: 80, dive: 210, shoot: 0.35, color: '#f2c14e' },
  { name: 'bướm hồng', hp: 2, score: 120, dive: 170, shoot: 0.7, color: '#f29cb8' },
  { name: 'bọ giáp', hp: 3, score: 160, dive: 140, shoot: 0.5, color: '#8f97b5' }
];
export const isBoss = (w) => (w + 1) % 5 === 0; // đợt 5, 10, 15, 20
export function slotPos(c, r, t) {
  const sway = Math.sin(t * 0.8) * 18, breathe = 1 + Math.sin(t * 1.6) * 0.04;
  return { x: W / 2 + ((c - (COLS - 1) / 2) * 36) * breathe + sway, y: 70 + r * 32 };
}
// Đường bay vào: bezier bậc 3 từ mép màn tới ô đội hình
export function bez(p0, p1, p2, p3, t) { const u = 1 - t; return { x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x, y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y }; }
export function entryPath(kind, end) {
  const L = kind % 2 === 0;
  switch (kind % 4) {
    case 0: case 1: return [{ x: L ? -30 : W + 30, y: 220 }, { x: L ? W * 0.9 : W * 0.1, y: 420 }, { x: L ? W * 0.2 : W * 0.8, y: 40 }, end];
    default: return [{ x: L ? W * 0.3 : W * 0.7, y: -30 }, { x: L ? W + 60 : -60, y: 260 }, { x: L ? -40 : W + 40, y: 360 }, end];
  }
}
// Cấu hình một đợt: danh sách quân với ô, loại, nhóm bay vào, thời gian trễ
export function wave(w) {
  if (isBoss(w)) return { boss: { hp: 60 + w * 12, tier: Math.floor(w / 5) }, list: escorts(w) };
  const rows = Math.min(ROWS, 3 + Math.floor(w / 4));
  const list = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
    if ((w % 3 === 1) && (c === 0 || c === COLS - 1) && r === 0) continue; // đổi dáng đội hình
    if ((w % 3 === 2) && (r + c) % 2 === 1 && r > 1) continue;
    let type = r === 0 ? (w >= 6 ? 3 : 2) : r === 1 ? 2 : r === 2 ? 1 : 0;
    if (w < 2 && type > 1) type = 1;
    list.push({ c, r, type });
  }
  // chia thành nhóm 4–8 con, mỗi nhóm một đường bay
  list.forEach((e, i) => { e.group = Math.floor(i / 6); e.delay = e.group * 1.1 + (i % 6) * 0.14; e.path = (e.group + w) % 4; });
  return { list };
}
function escorts(w) { const n = 4 + Math.floor(w / 5) * 2; return Array.from({ length: n }, (_, i) => ({ c: i % COLS, r: 4 - Math.floor(i / COLS), type: i % 2 ? 1 : 0, group: 0, delay: i * 0.15, path: i % 4 })); }
export function diffOf(mode) { return { easy: { bullet: 0.7, dive: 0.7, lives: 4 }, normal: { bullet: 1, dive: 1, lives: 3 }, hard: { bullet: 1.35, dive: 1.3, lives: 3 } }[mode] || { bullet: 1, dive: 1, lives: 3 }; }
// Kiểu bắn của người chơi theo cấp sức mạnh (0–3): danh sách {dx, vx}
export function gunPattern(level) {
  return [[{ dx: 0, vx: 0 }], [{ dx: -7, vx: 0 }, { dx: 7, vx: 0 }], [{ dx: -10, vx: -40 }, { dx: 0, vx: 0 }, { dx: 10, vx: 40 }], [{ dx: -14, vx: -110 }, { dx: -7, vx: -30 }, { dx: 0, vx: 0 }, { dx: 7, vx: 30 }, { dx: 14, vx: 110 }]][Math.max(0, Math.min(3, level))];
}
export function aim(from, to, speed) { const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1; return { vx: dx / d * speed, vy: dy / d * speed }; }
export function ring(n, speed, off = 0) { return Array.from({ length: n }, (_, i) => { const a = off + i / n * Math.PI * 2; return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed }; }); }
export const hitC = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y, r = a.r + b.r; return dx * dx + dy * dy < r * r; };
