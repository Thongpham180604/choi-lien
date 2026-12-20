import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, polyLen } from '../games/ve-duong/phys.js';
import { LEVELS } from '../games/ve-duong/levels.js';

test('ve-duong: mọi màn đều có lời giải trong giới hạn mực', () => {
  assert.equal(LEVELS.length, 24);
  LEVELS.forEach((L, i) => {
    const ink = L.sol.reduce((a, p) => a + polyLen(p), 0);
    assert.ok(ink <= L.ink, 'màn ' + (i + 1) + ' quá mực');
    assert.equal(simulate(L, L.sol), 'win', 'màn ' + (i + 1));
  });
});
test('ve-duong: không vẽ gì thì bi không tự vào lọ', () => {
  LEVELS.forEach((L, i) => assert.notEqual(simulate(L, [], 6), 'win', 'màn ' + (i + 1)));
});
