import test from 'node:test';
import assert from 'node:assert/strict';
import { shuffle, solvable, isSolved, slide, slideDir, solved, inversions } from '../games/o-so-truot/logic.js';

test('xáo trộn luôn giải được và chưa xếp sẵn', () => {
  for (const n of [3, 4, 5]) for (let k = 0; k < 300; k++) {
    const a = shuffle(n);
    assert.equal(a.length, n * n);
    assert.deepEqual(a.slice().sort((x, y) => x - y), [...Array(n * n).keys()]);
    assert.ok(solvable(a, n)); assert.ok(!isSolved(a));
  }
});
test('kiểm tra tính giải được khớp thế cờ không giải được kinh điển (14-15 đổi chỗ)', () => {
  const a = solved(4); [a[13], a[14]] = [a[14], a[13]];
  assert.equal(solvable(a, 4), false);
  assert.equal(solvable(solved(4), 4), true);
  assert.equal(inversions(solved(3)), 0);
});
test('trượt nhiều ô và trượt theo phím, mọi nước giữ tính giải được', () => {
  const a = solved(4);
  assert.equal(slide(a, 4, 12), 3); // ô trống ở 15, chạm ô 12 (cùng hàng) → 3 ô trượt
  assert.equal(a[12], 0); assert.deepEqual(a.slice(12), [0, 13, 14, 15]);
  assert.equal(slide(a, 4, 5), 0);
  assert.equal(slideDir(a, 4, 'left'), 1); assert.equal(a[13], 0);
  for (let k = 0; k < 500; k++) { slideDir(a, 4, ['left', 'right', 'up', 'down'][k % 4 === 0 ? 2 : Math.floor(Math.random() * 4)]); assert.ok(solvable(a, 4)); }
});
