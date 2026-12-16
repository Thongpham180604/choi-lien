import test from 'node:test';
import assert from 'node:assert/strict';
import { MAZES, COLS, ROWS, build, reachableAll, PSTART, OUTSIDE, FRUIT, open, chooseDir, chaseTarget, phaseAt, cell } from '../games/me-cung/logic.js';
test('mê cung đối xứng 19×21, có cửa và nhà mây', () => {
  for (const m of MAZES) {
    assert.equal(m.length, ROWS); for (const r of m) { assert.equal(r.length, COLS, r); assert.equal(r, [...r].reverse().join('')); }
    assert.equal(cell(m, 9, 8), '-'); assert.equal(cell(m, 9, 9), 'G');
  }
});
test('mọi hạt đậu và mặt trời đều tới được, vị trí xuất phát mở', () => {
  for (let lv = 0; lv < MAZES.length * 2; lv += 2) {
    const b = build(lv), seen = reachableAll(b.m);
    for (const k of b.dots) assert.ok(seen.has(k), 'mê cung ' + lv / 2 + ' đậu ' + k);
    for (const k of b.suns) assert.ok(seen.has(k), 'mặt trời ' + k);
    assert.equal(b.suns.size, 4); assert.ok(b.dots.size > 120, 'đậu ' + b.dots.size);
    assert.ok(seen.has(OUTSIDE.x + ',' + OUTSIDE.y)); assert.ok(seen.has(FRUIT.x + ',' + FRUIT.y));
    // không có ngõ cụt (mây không bị kẹt)
    for (const k of seen) { const [x, y] = k.split(',').map(Number); const n = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([dx, dy]) => open(b.m, x + dx, y + dy, false)).length; assert.ok(n >= 2, 'ngõ cụt ' + k + ' mê cung ' + lv / 2); }
  }
});
test('mây chọn hướng gần mục tiêu, không quay đầu', () => {
  const m = MAZES[0];
  const d = chooseDir(m, { x: 1, y: 3, dir: 'down' }, { x: 18, y: 3 });
  assert.equal(d, 'right');
  assert.deepEqual(chaseTarget(1, { x: 5, y: 5 }, 'right', null, null), { x: 9, y: 5 });
  assert.equal(phaseAt(1, 0), 'scatter'); assert.equal(phaseAt(10, 0), 'chase');
});
