import test from 'node:test';
import assert from 'node:assert/strict';
import { levelCfg, endlessCfg, applyDiff, DIFF } from '../games/ca-sau-tuc-gian/logic.js';

test('cá sấu: độ khó – Khó/Ác mộng hẹp cửa sổ, ít lỗi, ít giờ hơn; Dễ rộng hơn', () => {
  assert.equal(DIFF.length, 4);
  for (const n of [1, 8, 20]) {
    const c = [0, 1, 2, 3].map((d) => applyDiff(levelCfg(n), d));
    for (let d = 1; d < 4; d++) {
      assert.ok(c[d].win[0] <= c[d - 1].win[0], 'win ' + n + ' ' + d);
      assert.ok(c[d].warn <= c[d - 1].warn, 'warn ' + n + ' ' + d);
      assert.ok(c[d].strikes <= c[d - 1].strikes, 'strikes');
      assert.ok(c[d].time <= c[d - 1].time, 'time');
    }
    assert.equal(c[1], c[1]); assert.deepEqual(applyDiff(levelCfg(n), 1), levelCfg(n));
    assert.ok(c[3].strikes >= 1 && c[0].strikes === 4);
  }
  const e = applyDiff(endlessCfg(40), 3), e1 = endlessCfg(40);
  assert.ok(e.drain > e1.drain && e.win[1] < e1.win[1]);
});
