import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGrid, region, flood, solved, greedySolve, newPuzzle, MODES } from '../games/to-mau/logic.js';

test('loang màu gộp đúng các ô liền kề cùng màu', () => {
  const n = 3, g = [0, 1, 1, 0, 2, 1, 0, 0, 2];
  assert.equal(region(g, n).size, 4);
  const g2 = flood(g, n, 1);
  assert.deepEqual(g2, [1, 1, 1, 1, 2, 1, 1, 1, 2]);
  assert.equal(region(g2, n).size, 7);
  assert.deepEqual(g, [0, 1, 1, 0, 2, 1, 0, 0, 2], 'không sửa lưới gốc');
  assert.equal(solved(flood(g2, n, 2)), true);
});
test('cùng hạt giống thì cùng bàn (thử thách hằng ngày giống nhau)', () => {
  assert.deepEqual(makeGrid(14, 6, 123), makeGrid(14, 6, 123));
  assert.notDeepEqual(makeGrid(14, 6, 123), makeGrid(14, 6, 124));
});
test('mọi bàn đều thắng được trong giới hạn lượt (lời giải máy hợp lệ)', () => {
  for (const mode of Object.keys(MODES)) for (let s = 1; s <= 15; s++) {
    const p = newPuzzle(mode, s);
    let g = p.grid;
    const sol = greedySolve(g, p.n, p.k);
    for (const c of sol) g = flood(g, p.n, c);
    assert.ok(solved(g), mode + ' ' + s);
    assert.ok(sol.length <= p.limit);
    assert.equal(p.limit, p.par + MODES[mode].slack);
  }
});
test('bàn lớn khó hơn bàn nhỏ (trung bình cần nhiều lượt hơn)', () => {
  const avg = (m) => { let t = 0; for (let s = 1; s <= 10; s++) t += newPuzzle(m, s).par; return t / 10; };
  assert.ok(avg('s18') > avg('s12'));
});
