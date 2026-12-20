import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, levelOpts, sanity, WORLDS, PER_WORLD, SOLID } from '../games/bong-ninja/gen.js';

test('50 màn chiến dịch sinh được, có điểm đầu và đích không bị chặn', () => {
  for (let w = 0; w < WORLDS; w++) for (let l = 0; l < PER_WORLD; l++) {
    const lv = generate(levelOpts(w, l));
    assert.equal(sanity(lv), '', w + '-' + l);
    assert.equal(lv.grid.length, lv.W * lv.H);
    assert.ok(lv.par > 5 && lv.par < 200, 'mốc thời gian hợp lý ' + lv.par);
  }
});
test('màn chiến dịch cố định theo hạt giống, màn rượt đuổi là màn 10', () => {
  const a = generate(levelOpts(2, 4)), b = generate(levelOpts(2, 4));
  assert.deepEqual(Array.from(a.grid), Array.from(b.grid));
  assert.equal(generate(levelOpts(1, PER_WORLD - 1)).chase, true);
  assert.equal(generate(levelOpts(1, 3)).chase, false);
});
test('biên trái và phải là tường kín', () => {
  const lv = generate(levelOpts(4, 6));
  for (let y = 0; y < lv.H; y++) { assert.equal(lv.grid[y * lv.W], SOLID); assert.equal(lv.grid[y * lv.W + lv.W - 1], SOLID); }
});
test('thử thách vô tận không lỗi ở độ khó cao', () => {
  for (let f = 1; f < 40; f++) assert.equal(sanity(generate({ world: f % 5, level: 5, seed: 1234 + f * 7717, diff: Math.min(1, 0.15 + f * 0.06), chase: f % 5 === 0, len: 10, endless: true })), '');
});
