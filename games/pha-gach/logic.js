// Bóng Phá Gạch – màn chơi và va chạm.
export const W = 360, H = 560, COLS = 10, BW = 32, BH = 15, GAP = 2, LEFT = (W - (COLS * (BW + GAP) - GAP)) / 2, TOP = 64;
// '.' trống · 1-4 số lần đập · # thép (không vỡ) · * gạch chắc chắn rơi quà
export const LEVELS = [
  ['..........', '.11111111.', '.11111111.', '.22222222.', '.11111111.', '..........'],
  ['1........1', '11......11', '121....121', '1221..1221', '1222112221', '1111111111'],
  ['....**....', '...1111...', '..122221..', '.12233221.', '..122221..', '...1111...', '....11....'],
  ['2.2.2.2.2.', '.2.2.2.2.2', '1.1.1.1.1.', '.1.1.1.1.1', '3.3.*.3.3.', '.3.3.3.3.3'],
  ['##......##', '1111111111', '2222**2222', '3333333333', '..........', '#..####..#'],
  ['1111111111', '1........1', '1.333333.1', '1.3*##*3.1', '1.333333.1', '1........1', '1111111111'],
  ['..1....1..', '.111..111.', '11*1111*11', '1111111111', '.11111111.', '..111111..', '...1111...', '....11....'],
  ['4444444444', '3333333333', '2222222222', '1111111111', '....**....', '##########'.replace(/#/g, '.')],
  ['#1#1#1#1#1', '1#1#1#1#1#', '#2#2#*#2#2', '2#2#2#2#2#', '..........', '3333333333'],
  ['.22....22.', '2332..2332', '2332..2332', '.22....22.', '....**....', '.1......1.', '..111111..'],
  ['1.2.3.4.3.', '.1.2.3.4.3', '*.1.2.3.4.', '.*.1.2.3.4', '##.##.##.#', '4444444444'],
  ['3333333333', '3#######*3', '3#444444#3', '3#4*##*4#3', '3#444444#3', '3########3', '3333333333']
];
export function buildLevel(idx) {
  const pat = LEVELS[idx % LEVELS.length], bonus = Math.floor(idx / LEVELS.length);
  const out = [];
  pat.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    const steel = ch === '#';
    const hp = steel ? 99 : ch === '*' ? 1 : Math.min(5, +ch + bonus);
    out.push({ x: LEFT + c * (BW + GAP), y: TOP + r * (BH + GAP), w: BW, h: BH, hp, max: hp, steel, drop: ch === '*' });
  }));
  return out;
}
// Bóng (x,y,r,vx,vy) chạm hình chữ nhật? Nếu có thì đẩy bóng ra và đổi hướng. Trả về true/false.
export function collide(b, rc, reflect = true) {
  const cx = Math.max(rc.x, Math.min(b.x, rc.x + rc.w)), cy = Math.max(rc.y, Math.min(b.y, rc.y + rc.h));
  const dx = b.x - cx, dy = b.y - cy;
  if (dx * dx + dy * dy > b.r * b.r) return false;
  if (!reflect) return true;
  // trục xuyên ít nhất
  const pl = b.x + b.r - rc.x, pr = rc.x + rc.w - (b.x - b.r), pt = b.y + b.r - rc.y, pb = rc.y + rc.h - (b.y - b.r);
  const m = Math.min(pl, pr, pt, pb);
  if (m === pt) { b.y = rc.y - b.r; b.vy = -Math.abs(b.vy); }
  else if (m === pb) { b.y = rc.y + rc.h + b.r; b.vy = Math.abs(b.vy); }
  else if (m === pl) { b.x = rc.x - b.r; b.vx = -Math.abs(b.vx); }
  else { b.x = rc.x + rc.w + b.r; b.vx = Math.abs(b.vx); }
  return true;
}
// Bóng nảy khỏi vợt: góc theo vị trí chạm, tối đa 62°.
export function paddleBounce(b, p) {
  const off = Math.max(-1, Math.min(1, (b.x - (p.x + p.w / 2)) / (p.w / 2)));
  const sp = Math.hypot(b.vx, b.vy), a = off * 62 * Math.PI / 180;
  b.vx = sp * Math.sin(a); b.vy = -sp * Math.cos(a); b.y = p.y - b.r;
}
// Giữ bóng không bay quá ngang (tránh kẹt nảy mãi giữa hai tường)
export function fixAngle(b) {
  const sp = Math.hypot(b.vx, b.vy);
  if (Math.abs(b.vy) < sp * 0.25) { b.vy = Math.sign(b.vy || -1) * sp * 0.25; b.vx = Math.sign(b.vx || 1) * Math.sqrt(sp * sp - b.vy * b.vy); }
}
// Một bước di chuyển của bóng trong khung (không có gạch). Trả về 'lost' nếu rơi khỏi đáy.
export function stepWalls(b, dt) {
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
  if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
  if (b.y < b.r + 30) { b.y = b.r + 30; b.vy = Math.abs(b.vy); }
  return b.y > H + 20 ? 'lost' : null;
}
