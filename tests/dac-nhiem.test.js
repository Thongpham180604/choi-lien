import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, missionParams, traversable, MISSIONS } from '../games/dac-nhiem/gen.js';

test('8 nhiệm vụ (thường + khó) đều đi được tới đấu trường trùm', () => {
  for (const hard of [false, true]) for (let m = 0; m < MISSIONS; m++) {
    const lv = generate(missionParams(m, hard));
    assert.ok(traversable(lv), m + (hard ? ' hard' : ''));
    assert.equal(lv.ents.filter((e) => e.t === 'boss').length, 1);
    assert.equal(lv.ents.filter((e) => e.t === 'pow').length, 3, 'con tin ' + m);
    assert.equal(lv.ents.filter((e) => e.t === 'cp').length, 2);
    assert.equal(lv.g.length, lv.W * lv.H);
  }
});
test('đấu trường phẳng và có tường chắn cuối', () => {
  for (let m = 0; m < MISSIONS; m++) {
    const lv = generate(missionParams(m, false));
    for (let i = 0; i < 25; i++) assert.equal(lv.g[12 * lv.W + lv.arena + i], 1);
    assert.equal(lv.g[2 * lv.W + lv.arena + 25], 1);
  }
});
