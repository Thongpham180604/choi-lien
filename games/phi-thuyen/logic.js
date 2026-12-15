// Phi Thuyền Né Thiên Thạch – logic thuần (va chạm, độ khó).
export const W = 360, H = 640;
export const DIFF = {
  easy: { speed: 150, accel: 3.2, spawn: 1.0, minSpawn: 0.32 },
  normal: { speed: 190, accel: 4.5, spawn: 0.8, minSpawn: 0.24 },
  hard: { speed: 240, accel: 6, spawn: 0.6, minSpawn: 0.18 }
};
export function hit(a, b, slack = 0.8) { const dx = a.x - b.x, dy = a.y - b.y, r = (a.r + b.r) * slack; return dx * dx + dy * dy < r * r; }
export function fallSpeed(d, t) { return d.speed + d.accel * t; }
export function spawnEvery(d, t) { return Math.max(d.minSpawn, d.spawn - t * 0.012); }
export function clampX(x, r) { return Math.max(r, Math.min(W - r, x)); }
