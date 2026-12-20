import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENAS, build, AW, AH, SOLID, PLAT, E } from '../games/dai-chien-sung/arenas.js';

test('8 đấu trường: điểm xuất phát đứng trên nền, khoảng trống phía trên', () => {
  assert.equal(ARENAS.length, 8);
  ARENAS.forEach((A, i) => {
    const { g } = build(i);
    assert.equal(g.length, AW * AH);
    for (const [x, y] of A.spawn) {
      assert.equal(g[y * AW + x], E, 'spawn trống ' + i);
      assert.equal(g[(y - 1) * AW + x], E, 'đầu trống ' + i);
      const below = g[(y + 1) * AW + x]; assert.ok(below === SOLID || below === PLAT, 'có nền dưới chân ' + i);
    }
  });
});
test('bệ nhảy và cổng dịch chuyển nằm trong đấu trường', () => {
  ARENAS.forEach((A) => {
    for (const [x, y] of A.pads || []) { assert.ok(x >= 0 && x < AW && y >= 0 && y < AH); }
    for (const p of A.portals || []) assert.equal(p.length, 4);
  });
});
