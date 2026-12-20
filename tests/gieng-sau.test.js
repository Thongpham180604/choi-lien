import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, levelParams, reachable, ZONES, PER_ZONE, COLS } from '../games/gieng-sau/gen.js';

test('12 tầng giếng đều xuống được tới đáy, mỗi tầng có cửa hàng', () => {
  for (const seed of [777, 12345, 99]) for (let z = 0; z < ZONES; z++) for (let l = 0; l < PER_ZONE; l++) {
    const lv = generate(levelParams(z, l, seed));
    assert.ok(reachable(lv), seed + ' ' + z + '-' + l);
    assert.equal(lv.ents.filter((e) => e.t === 'shop').length, 1);
    assert.equal(lv.ents.filter((e) => e.t === (l === PER_ZONE - 1 ? 'boss' : 'exit')).length, 1);
    assert.equal(lv.g.length, COLS * lv.H);
  }
});
test('cùng hạt giống cho cùng giếng (thử thách ngày)', () => {
  const a = generate(levelParams(1, 1, 4242)), b = generate(levelParams(1, 1, 4242));
  assert.deepEqual(Array.from(a.g), Array.from(b.g));
});
