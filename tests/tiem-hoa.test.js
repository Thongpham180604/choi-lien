import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOWERS, avail, makeOrder, priceOf, matches, goalFor, starsFor } from '../games/tiem-hoa/shop.js';

function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

test('tiem-hoa: đơn hàng luôn làm được bằng hoa/giấy/nơ đang có', () => {
  const r = rng(7);
  for (let d = 1; d <= 30; d++) {
    const A = avail(d);
    for (let i = 0; i < 200; i++) {
      const o = makeOrder(d, r); let n = 0;
      for (const id in o.stems) { assert.ok(A.fl.some((f) => f.id === id), 'hoa chưa mở ' + id + ' ngày ' + d); n += o.stems[id]; }
      assert.ok(n >= 2 && n <= 7, 'số cành ' + n);
      assert.ok(A.wr.some((w) => w.id === o.wrap) && A.rb.some((b) => b.id === o.ribbon));
      const stems = []; for (const id in o.stems) for (let k = 0; k < o.stems[id]; k++) stems.push(id);
      assert.ok(matches({ stems: stems.reverse(), wrap: o.wrap, ribbon: o.ribbon }, o));
      assert.ok(!matches({ stems: stems.slice(1), wrap: o.wrap, ribbon: o.ribbon }, o));
      assert.ok(!matches({ stems, wrap: o.wrap === 'kraft' ? 'pink' : 'kraft', ribbon: o.ribbon }, o));
    }
  }
});
test('tiem-hoa: mục tiêu mỗi ngày đạt được, 3 sao cần chơi giỏi', () => {
  const r = rng(3);
  for (let d = 1; d <= 30; d++) {
    // ước lượng: số khách trong 112 giây theo nhịp xuất hiện, tiền boa trung bình 25%
    const interval = Math.min(13, Math.max(5.5, 13 - d * 0.3)), n = Math.floor(112 / interval) + 1;
    let tot = 0; for (let i = 0; i < n; i++) tot += priceOf(makeOrder(d, r)) * 1.25;
    const g = goalFor(d);
    assert.ok(tot >= g * 1.35, 'ngày ' + d + ' tối đa ' + tot + ' < mục tiêu ' + g);
    assert.ok(tot * 0.4 < g * 1.6, 'ngày ' + d + ' quá dễ');
  }
  assert.equal(starsFor(100, 100), 1); assert.equal(starsFor(160, 100), 3); assert.equal(starsFor(99, 100), 0);
  assert.equal(FLOWERS.length, 10);
});
