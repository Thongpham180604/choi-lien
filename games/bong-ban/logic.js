// Bóng Bàn – logic thuần: nảy bóng, dự đoán quỹ đạo cho máy.
export const W = 360, H = 640, PW = 74, PH = 12, BR = 7, PY = [H - 44, 44], WIN = 11;
// [w21] aim: mức "nhắm" góc đánh ra xa vợt người chơi (0 = chỉ đỡ bóng, 1 = luôn đánh góc hiểm)
export const AI = { easy: { speed: 230, err: 46, react: 0.22, aim: 0, max: 620, up: 1.035 }, normal: { speed: 360, err: 22, react: 0.12, aim: 0.35, max: 760, up: 1.045 },
  hard: { speed: 560, err: 8, react: 0.06, aim: 0.85, max: 980, up: 1.055 }, pro: { speed: 660, err: 5, react: 0.045, aim: 1, max: 1120, up: 1.065 } };
// [w21] Giải đấu: 5 đối thủ, mạnh dần (đối thủ cuối = mức pro)
export const TOUR = [
  { vi: 'Bé Mầm', en: 'Sprout', ai: 'easy' },
  { vi: 'Anh Gió', en: 'Breeze', ai: 'normal' },
  { vi: 'Chị Sấm', en: 'Thunder', ai: { speed: 450, err: 14, react: 0.09, aim: 0.6, max: 860, up: 1.05 } },
  { vi: 'Thầy Bão', en: 'Storm', ai: 'hard' },
  { vi: 'Nhà Vô Địch', en: 'Champion', ai: 'pro' }
];
export function tourAI(i) { const a = TOUR[Math.max(0, Math.min(TOUR.length - 1, i))].ai; return typeof a === 'string' ? AI[a] : a; }
// Bóng chạm vợt: góc bật theo vị trí chạm (tối đa ~60°), cộng thêm xoáy theo vận tốc vợt
export function bounce(ball, padX, padVel, side, speedUp = 1.045, maxSpeed = 760) {
  const off = Math.max(-1, Math.min(1, (ball.x - padX) / (PW / 2 + BR)));
  const sp = Math.min(maxSpeed, Math.hypot(ball.vx, ball.vy) * speedUp);
  const a = off * 1.05;
  let vx = Math.sin(a) * sp + padVel * 0.18, vy = Math.cos(a) * sp * (side === 0 ? -1 : 1);
  const n = Math.hypot(vx, vy); vx = vx / n * sp; vy = vy / n * sp;
  if (Math.abs(vy) < sp * 0.45) { vy = Math.sign(vy) * sp * 0.45; vx = Math.sign(vx) * Math.sqrt(sp * sp - vy * vy); }
  return { vx, vy };
}
// Dự đoán x khi bóng tới hàng y (tính cả nảy tường hai bên)
export function predictX(x, y, vx, vy, ty) {
  if (vy === 0 || Math.sign(ty - y) !== Math.sign(vy)) return x;
  const t = (ty - y) / vy; let px = x + vx * t;
  const lo = BR, hi = W - BR, span = hi - lo;
  px -= lo; const m = ((px % (2 * span)) + 2 * span) % (2 * span);
  return lo + (m > span ? 2 * span - m : m);
}
export function gameWon(a, b, win = WIN) { return a >= win && a - b >= 2; }
// [w21] Máy chọn chỗ đặt vợt để bóng bật ra xa người chơi nhất. Trả về x tâm vợt cần tới (bên trên, side 1).
export function aiAim(bx, by, vx, vy, oppX, aim, rand = Math.random, err = 0) {
  const cy = PY[1] + PH / 2 + BR, px = predictX(bx, by, vx, vy, cy), R = PW / 2 + BR;
  if (!aim || rand() > aim) return px;
  let best = px, bd = -1;
  const lim = Math.max(0, (R * 0.9 - err) / R);
  for (const o of [-0.78, -0.45, 0, 0.45, 0.78]) {
    const off = Math.max(-lim, Math.min(lim, o));
    const padX = Math.max(PW / 2, Math.min(W - PW / 2, px - off * R));
    if (Math.abs(px - padX) > R * 0.85) continue;
    const v = bounce({ x: px, vx, vy }, padX, 0, 1);
    const land = predictX(px, cy, v.vx, v.vy, PY[0] - PH / 2 - BR);
    const d = Math.abs(land - oppX) + Math.abs(v.vx) * 0.04;
    if (d > bd) { bd = d; best = padX; }
  }
  return best;
}
