import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSong, judge, grade, starsFor } from '../games/trong-hoi/song.js';

test('trong-hoi: bài hát tự sinh ổn định theo hạt giống', () => {
  const a = makeSong(42, 1, 1), b = makeSong(42, 1, 1);
  assert.deepEqual(a.notes, b.notes);
  assert.ok(a.length > 50 && a.length < 130, 'độ dài hợp lý ' + a.length);
  assert.ok(a.notes.length > 60, 'đủ nốt');
  for (let i = 1; i < a.notes.length; i++) assert.ok(a.notes[i].t >= a.notes[i - 1].t);
  for (const n of a.notes) { assert.ok(n.lane >= 0 && n.lane < 4); assert.ok(n.t >= 0 && n.t <= a.length); }
});
test('trong-hoi: khó hơn thì nhiều nốt hơn', () => {
  for (const seed of [1, 7, 99, 1234]) {
    const e = makeSong(seed, 2, 0).notes.length, n = makeSong(seed, 2, 1).notes.length, h = makeSong(seed, 2, 2).notes.length;
    assert.ok(e < n && n <= h, seed + ': ' + e + ' ' + n + ' ' + h);
  }
});
test('trong-hoi: nốt giữ không đè nốt cùng làn', () => {
  for (const seed of [3, 5, 8]) {
    const s = makeSong(seed, 3, 2); const busy = [-1, -1, -1, -1];
    for (const n of s.notes) { assert.ok(n.t >= busy[n.lane] + 0.05, 'chồng nốt'); busy[n.lane] = n.t + n.hold; }
  }
});
test('trong-hoi: chấm điểm', () => {
  assert.equal(judge(0.01), 0); assert.equal(judge(-0.07), 1); assert.equal(judge(0.12), 2); assert.equal(judge(0.2), 3);
  assert.equal(grade(0.96), 'S'); assert.equal(grade(0.5), 'D'); assert.equal(starsFor(0.9), 2);
});
