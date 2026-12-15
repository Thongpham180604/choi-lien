import test from 'node:test';
import assert from 'node:assert/strict';
import { W, H, LEVELS, buildLevel, collide, paddleBounce, fixAngle, stepWalls } from '../games/pha-gach/logic.js';

test('mọi màn đều có gạch phá được và nằm trong khung', () => {
  for (let i = 0; i < LEVELS.length * 2; i++) {
    const b = buildLevel(i);
    assert.ok(b.some((x) => !x.steel), 'màn ' + i);
    for (const x of b) assert.ok(x.x >= 0 && x.x + x.w <= W && x.y > 30 && x.y + x.h < 400);
  }
  assert.equal(LEVELS.every((l) => l.every((r) => r.length === 10)), true);
});
test('va chạm bật đúng hướng', () => {
  const rc = { x: 100, y: 100, w: 40, h: 20 };
  const b = { x: 120, y: 97, r: 6, vx: 0, vy: 200 };
  assert.ok(collide(b, rc)); assert.ok(b.vy < 0 && b.y <= 94);
  const s = { x: 97, y: 110, r: 6, vx: 200, vy: 0 };
  assert.ok(collide(s, rc)); assert.ok(s.vx < 0);
  assert.equal(collide({ x: 10, y: 10, r: 6, vx: 1, vy: 1 }, rc), false);
});
test('vợt bẻ góc theo điểm chạm, giữ nguyên tốc độ', () => {
  const p = { x: 100, y: 500, w: 64, h: 12 };
  const b = { x: 160, y: 499, r: 6, vx: 0, vy: 300 };
  paddleBounce(b, p);
  assert.ok(b.vy < 0 && b.vx > 0);
  assert.ok(Math.abs(Math.hypot(b.vx, b.vy) - 300) < 1e-6);
});
test('bóng không thoát khỏi khung qua tường và không bay ngang mãi', () => {
  const b = { x: 50, y: 300, r: 6, vx: 400, vy: -3 };
  fixAngle(b);
  assert.ok(Math.abs(b.vy) >= Math.hypot(b.vx, b.vy) * 0.25 - 1e-9);
  for (let i = 0; i < 5000; i++) { const r = stepWalls(b, 1 / 120); if (r) break; assert.ok(b.x >= b.r && b.x <= W - b.r && b.y >= 30); }
  assert.ok(H > 0);
});
