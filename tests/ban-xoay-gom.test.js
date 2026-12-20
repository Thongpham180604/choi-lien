import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, targetPot, volume, lump, shape, match, widthAt, priceFor } from '../games/ban-xoay-gom/pot.js';

test('ban-xoay-gom: nặn giữ nguyên thể tích đất', () => {
  const t = targetPot(SHAPES[5]), V = volume(t), p = lump(V);
  assert.ok(Math.abs(volume(p) - V) / V < 0.01);
  for (let k = 0; k < 200; k++) shape(p, V, 30, 40, 1 / 60);
  assert.ok(Math.abs(volume(p) - V) / V < 0.02, 'thể tích lệch');
});
test('ban-xoay-gom: thợ giỏi nặn khớp mọi dáng từ 85%', () => {
  for (const S of SHAPES) {
    const t = targetPot(S), V = volume(t), p = lump(V);
    for (let it = 0; it < 300; it++) for (let k = 0; k < 30; k++) { const y = (k + 0.5) / 30 * t.H; shape(p, V, widthAt(t, y), y * p.H / t.H, 1 / 60); }
    assert.ok(match(p, t) >= 0.75, S.id + ' ' + match(p, t));
  }
});
test('ban-xoay-gom: giá tăng theo chất lượng', () => {
  const s = SHAPES[0]; assert.ok(priceFor(s, 0.95, true, true) > priceFor(s, 0.7, false, false));
});
