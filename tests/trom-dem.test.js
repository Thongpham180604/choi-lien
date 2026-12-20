import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, levelParams, solvable, CITIES, PER_CITY } from '../games/trom-dem/gen.js';

test('30 phi vụ đều giải được (thẻ khoá → két → lối thoát)', () => {
  for (let c = 0; c < CITIES; c++) for (let l = 0; l < PER_CITY; l++) {
    const lv = generate(levelParams(c, l));
    assert.ok(solvable(lv), c + '-' + l);
    assert.equal(lv.ents.filter((e) => e.t === 'diamond').length, 1);
    assert.equal(lv.ents.filter((e) => e.t === 'key').length, 1);
    assert.ok(lv.ents.some((e) => e.t === 'guard'));
  }
});
test('lính gác không tuần tra trong phòng xuất phát', () => {
  for (let c = 0; c < CITIES; c++) for (let l = 0; l < PER_CITY; l++) {
    const lv = generate(levelParams(c, l)), R = lv.rooms[lv.start];
    for (const g of lv.ents.filter((e) => e.t === 'guard')) for (const [x, y] of g.wp) assert.ok(!(x >= R.x && x < R.x + R.w && y >= R.y && y < R.y + R.h), c + '-' + l);
  }
});
test('tạo màn có tính tất định', () => {
  const a = generate(levelParams(1, 4)), b = generate(levelParams(1, 4));
  assert.deepEqual(Array.from(a.g), Array.from(b.g));
});
