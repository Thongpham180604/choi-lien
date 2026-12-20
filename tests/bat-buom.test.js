import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, MEADOWS, POINTS, pickSpecies, caught, spooked } from '../games/bat-buom/species.js';

test('bat-buom: 30 loài, mỗi vườn có đủ độ hiếm, tên không trùng', () => {
  assert.equal(SPECIES.length, 30);
  assert.equal(new Set(SPECIES.map((s) => s.vi)).size, 30); assert.equal(new Set(SPECIES.map((s) => s.en)).size, 30);
  MEADOWS.forEach((M, m) => { const l = SPECIES.filter((s) => s.m === m); assert.ok(l.length >= 7); for (const r of [1, 2, 3, 4]) assert.ok(l.some((s) => s.rar === r), 'vườn ' + m + ' thiếu độ hiếm ' + r); });
  // mở vườn mới được bằng số loài của các vườn trước
  MEADOWS.forEach((M, m) => assert.ok(M.need <= SPECIES.filter((s) => s.m < m).length));
  assert.ok(POINTS[4] > POINTS[3] && POINTS[3] > POINTS[2] && POINTS[2] > POINTS[1]);
});
test('bat-buom: chọn loài theo vườn & độ hiếm; vợt & giật mình', () => {
  let s = 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let m = 0; m < 4; m++) { const cnt = {}; for (let i = 0; i < 4000; i++) { const k = pickSpecies(m, r); assert.equal(SPECIES[k].m, m); cnt[SPECIES[k].rar] = (cnt[SPECIES[k].rar] || 0) + 1; }
    assert.ok(cnt[1] > cnt[2] && cnt[2] > cnt[3] && cnt[3] > cnt[4] && cnt[4] > 0); }
  assert.ok(caught(10, 10, 40, 1)); assert.ok(!caught(80, 0, 40, 1));
  assert.ok(!spooked(60, 50, 0.7), 'đi chậm không làm bướm sợ'); assert.ok(spooked(60, 600, 0.7)); assert.ok(!spooked(300, 900, 0.7));
  assert.ok(spooked(100, 300, 0.7) && !spooked(100, 300, 0.1), 'loài nhát sợ hơn');
});
