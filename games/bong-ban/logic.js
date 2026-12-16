// Bóng Bàn – logic thuần: nảy bóng, dự đoán quỹ đạo cho máy.
export const W = 360, H = 640, PW = 74, PH = 12, BR = 7, PY = [H - 44, 44], WIN = 11;
export const AI = { easy: { speed: 230, err: 46, react: 0.22 }, normal: { speed: 360, err: 22, react: 0.12 }, hard: { speed: 560, err: 7, react: 0.05 } };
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
export function gameWon(a, b) { return a >= WIN && a - b >= 2; }
