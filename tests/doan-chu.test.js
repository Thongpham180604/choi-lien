import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { grade, keyStates } from '../games/doan-chu/logic.js';

test('chấm màu cơ bản', () => {
  assert.deepEqual(grade('crane', 'crane'), ['g', 'g', 'g', 'g', 'g']);
  assert.deepEqual(grade('nguoi', 'huong'), ['y', 'y', 'y', 'y', 'b']);
});
test('chữ lặp: không tô vàng thừa', () => {
  assert.deepEqual(grade('speed', 'abide'), ['b', 'b', 'y', 'b', 'y']);
  assert.deepEqual(grade('eerie', 'there'), ['y', 'b', 'y', 'b', 'g']);
  assert.deepEqual(grade('allee', 'apple'), ['g', 'y', 'b', 'b', 'g']);
});
test('bàn phím ưu tiên xanh > vàng > xám', () => {
  const k = keyStates([{ guess: 'abcde', res: ['y', 'b', 'b', 'b', 'b'] }, { guess: 'axxxx', res: ['g', 'b', 'b', 'b', 'b'] }]);
  assert.equal(k.a, 'g'); assert.equal(k.b, 'b');
});
test('danh sách từ hợp lệ: 5 chữ cái, đáp án nằm trong danh sách cho phép', () => {
  for (const l of ['vi', 'en']) {
    const j = JSON.parse(readFileSync(new URL(`../games/doan-chu/words-${l}.json`, import.meta.url)));
    const allowed = new Set(j.allowed);
    assert.ok(j.answers.length >= 60);
    for (const w of j.answers) { assert.match(w, /^[a-z]{5}$/); assert.ok(allowed.has(w), w); }
  }
});
