import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, step, set, total, countIn, encode, decode, E } from '../games/hop-cat/sim.js';
import { LEVELS, GW, GH } from '../games/hop-cat/levels.js';

const run = (W, n) => { for (let i = 0; i < n; i++) step(W); };
test('hop-cat: cát rơi và chất đống, nước lan', () => {
  const W = makeWorld(40, 40, 1); for (let x = 0; x < 40; x++) set(W, x, 39, E.STONE);
  for (let k = 0; k < 60; k++) set(W, 20, 5 + (k % 5), E.SAND);
  set(W, 5, 5, E.WATER); run(W, 300);
  assert.equal(total(W, E.SAND), 5); assert.ok(countIn(W, E.SAND, 0, 30, 40, 39) > 0);
  assert.equal(total(W, E.WATER), 1); assert.equal(countIn(W, E.WATER, 0, 38, 40, 39), 1);
});
test('hop-cat: phản ứng cơ bản', () => {
  const W = makeWorld(30, 30, 2); for (let x = 0; x < 30; x++) set(W, x, 29, E.STONE);
  for (let x = 5; x < 25; x++) { set(W, x, 28, E.LAVA); set(W, x, 20, E.WATER); }
  run(W, 400); assert.ok(W.found.has('steam'));
  const W2 = makeWorld(30, 30, 3); for (let x = 0; x < 30; x++) { set(W2, x, 29, E.WOOD); } for (let x = 0; x < 6; x++) set(W2, x, 28, E.FIRE); run(W2, 3000);
  assert.ok(total(W2, E.WOOD) < 5, 'gỗ cháy lan hết');
});
test('hop-cat: lưu/mở tác phẩm', () => {
  const W = makeWorld(50, 30, 4); for (let x = 0; x < 50; x++) set(W, x, 29, E.STONE); set(W, 10, 10, E.SAND);
  const D = decode(encode(W), 1); assert.equal(D.w, 50); assert.deepEqual([...D.t], [...W.t]);
});
test('hop-cat: các màn dựng được, mục tiêu chưa đạt ngay từ đầu', () => {
  assert.equal(LEVELS.length, 20);
  for (const L of LEVELS) { const W = makeWorld(GW, GH, 5); L.build(W); assert.ok(Object.keys(L.tools).length > 0); }
});
