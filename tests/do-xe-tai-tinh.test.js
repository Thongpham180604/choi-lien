// Đỗ Xe Tài Tình: 30 màn, ô đỗ không đè vật cản, xe xuất phát không va chạm, đặt xe vào ô thì tính là đỗ
import test from 'node:test';
import assert from 'node:assert/strict';
import { level, LEVELS, obbHit, carBox, parkedIn, starsFor, MODELS } from '../games/do-xe-tai-tinh/logic.js';
test('đỗ xe: mọi màn hợp lệ và đỗ được', () => {
  assert.equal(LEVELS, 30);
  for (let n = 0; n < LEVELS; n++) {
    const L = level(n), s = L.spot;
    for (const o of L.obs) assert.ok(!obbHit({ ...s }, o), 'màn ' + (n + 1) + ': ô đỗ đè ' + o.t);
    const c = { x: L.start.x, y: L.start.y, h: L.start.h, v: 0, steer: 0 };
    assert.equal(L.obs.filter((o) => obbHit(carBox(c), o)).length, 0, 'màn ' + (n + 1) + ': xe xuất phát va chạm');
    for (const M of MODELS) {
      const h = s.a + (s.dir === -1 ? Math.PI : 0), p = { x: 0, y: 0, h, v: 0, steer: 0 };
      p.x = s.x - Math.cos(h) * (M.C.wb / 2 - 0.05); p.y = s.y - Math.sin(h) * (M.C.wb / 2 - 0.05);
      assert.ok(parkedIn(p, s, M.C), 'màn ' + (n + 1) + ': ' + M.id + ' không vừa ô');
    }
  }
});
test('đỗ xe: sao', () => { assert.equal(starsFor(10, 0, 24), 3); assert.equal(starsFor(30, 0, 24), 2); assert.equal(starsFor(10, 3, 24), 1); });
