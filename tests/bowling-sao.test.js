// Bowling Ngôi Sao: tính điểm chuẩn 10 frame và mô phỏng ném bóng hợp lệ
import test from 'node:test';
import assert from 'node:assert/strict';
import { score, newRack, makeBall, simulate, BALLS, PIN_POS } from '../games/bowling-sao/logic.js';
test('bowling: điểm tối đa, spare toàn 5, toàn rãnh', () => {
  const t300 = score(Array(12).fill(10)), t150 = score(Array(21).fill(5)), t0 = score(Array(20).fill(0));
  const last = (s) => (Array.isArray(s) ? s : s.frames)[9].score;
  assert.equal(last(t300), 300); assert.equal(last(t150), 150); assert.equal(last(t0), 0);
});
test('bowling: 10 chai, bóng có thông số', () => {
  assert.equal(PIN_POS.length, 10); assert.ok(BALLS.length >= 5);
  assert.equal(typeof newRack, 'function'); assert.equal(typeof makeBall, 'function'); assert.equal(typeof simulate, 'function');
});
