import test from 'node:test';
import assert from 'node:assert/strict';
import { wave, isBoss, TOTAL_WAVES, gunPattern, aim, bez, entryPath, slotPos, W } from '../games/phi-doi/logic.js';
test('20 đợt, trùm ở đợt 5/10/15/20, ô đội hình không trùng', () => {
  let bosses = 0;
  for (let w = 0; w < TOTAL_WAVES; w++) {
    const c = wave(w); if (isBoss(w)) { bosses++; assert.ok(c.boss.hp > 0); }
    assert.ok(c.list.length > 0);
    const keys = new Set(c.list.map((e) => e.c + ',' + e.r)); assert.equal(keys.size, c.list.length, 'đợt ' + w);
  }
  assert.equal(bosses, 4); assert.ok(isBoss(19));
});
test('đường bay vào kết thúc đúng ô và ô nằm trong màn', () => {
  for (let k = 0; k < 4; k++) { const end = slotPos(3, 2, 0); const p = entryPath(k, end); const q = bez(...p, 1); assert.ok(Math.abs(q.x - end.x) < 1e-9 && Math.abs(q.y - end.y) < 1e-9); }
  for (let c = 0; c < 8; c++) { const s = slotPos(c, 4, 1); assert.ok(s.x > 10 && s.x < W - 10); }
});
test('súng nâng cấp và ngắm bắn', () => {
  assert.deepEqual([0, 1, 2, 3].map((l) => gunPattern(l).length), [1, 2, 3, 5]);
  const v = aim({ x: 0, y: 0 }, { x: 3, y: 4 }, 10); assert.ok(Math.abs(v.vx - 6) < 1e-9 && Math.abs(v.vy - 8) < 1e-9);
});
