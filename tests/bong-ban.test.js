import test from 'node:test';
import assert from 'node:assert/strict';
import { bounce, predictX, gameWon, W } from '../games/bong-ban/logic.js';
test('bóng bật lên khi chạm vợt dưới, lệch theo điểm chạm, nhanh dần', () => {
  const b = bounce({ x: 180, y: 590, vx: 0, vy: 300 }, 180, 0, 0);
  assert.ok(b.vy < 0); assert.ok(Math.abs(b.vx) < 1); assert.ok(Math.hypot(b.vx, b.vy) > 300);
  const r = bounce({ x: 210, y: 590, vx: 0, vy: 300 }, 180, 0, 0); assert.ok(r.vx > 50);
  const top = bounce({ x: 150, y: 50, vx: 0, vy: -300 }, 180, 0, 1); assert.ok(top.vy > 0 && top.vx < 0);
  const steep = bounce({ x: 300, y: 590, vx: 0, vy: 300 }, 180, 900, 0); assert.ok(Math.abs(steep.vy) >= Math.hypot(steep.vx, steep.vy) * 0.449);
});
test('dự đoán quỹ đạo có nảy tường', () => {
  assert.equal(predictX(100, 300, 0, -200, 50), 100);
  const x = predictX(300, 300, 400, -200, 100); assert.ok(x > 0 && x < W);
  assert.ok(Math.abs(predictX(180, 300, 100, -100, 200) - 280) < 1e-9);
  assert.ok(Math.abs(predictX(300, 300, 100, -100, 100) - (2 * (W - 7) - 500)) < 1e-9);
});
test('thắng khi đủ 11 và hơn 2 điểm', () => { assert.ok(gameWon(11, 5)); assert.ok(!gameWon(11, 10)); assert.ok(gameWon(13, 11)); });
