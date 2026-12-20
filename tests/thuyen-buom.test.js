// Đua Thuyền Buồm: vùng ngược gió không chạy được, chạy chéo gió nhanh hơn
import test from 'node:test';
import assert from 'node:assert/strict';
import { polar, makeCourse, BOATS, VENUES } from '../games/thuyen-buom/logic.js';
test('thuyền buồm: polar hợp lý', () => {
  assert.equal(polar(0), 0); assert.equal(polar(30), 0);
  assert.ok(polar(90) > polar(50)); assert.ok(polar(90) > 0.5);
  assert.ok(BOATS.length >= 5 && VENUES.length >= 6);
  for (const k of ['wl', 'tri', 'slalom']) { const c = makeCourse(k); assert.ok(c && (c.marks || c).length !== 0, k); }
});
