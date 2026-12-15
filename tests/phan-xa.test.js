import test from 'node:test';
import assert from 'node:assert/strict';
import { trimmedMean, rate, digits, nextSeq, chimpCells, TESTS } from '../games/phan-xa/logic.js';

test('trung bình bỏ cao/thấp nhất', () => {
  assert.equal(trimmedMean([100, 200, 300, 400, 5000]), 300);
  assert.equal(trimmedMean([200, 300]), 250);
});
test('xếp hạng đúng chiều (thấp tốt hơn với ms, cao tốt hơn với trí nhớ)', () => {
  assert.equal(rate('reaction', 170), 'S'); assert.equal(rate('reaction', 500), 'D');
  assert.equal(rate('number', 12), 'S'); assert.equal(rate('number', 3), 'D');
  for (const t of TESTS) assert.ok(rate(t.id, t.lower ? 1 : 99) === 'S');
});
test('dãy số đúng độ dài, không bắt đầu bằng 0; ô tinh tinh không trùng', () => {
  for (let n = 1; n < 20; n++) { const s = digits(n); assert.equal(s.length, n); assert.notEqual(s[0], '0'); }
  let s = []; for (let i = 0; i < 15; i++) s = nextSeq(s); assert.equal(s.length, 15); assert.ok(s.every((x) => x >= 0 && x < 9));
  const c = chimpCells(20, 40); assert.equal(new Set(c).size, 20); assert.ok(c.every((x) => x < 40));
});
