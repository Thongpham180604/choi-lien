import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLAVORS, TOPS, CONT, LEVELS, PER, makeOrder, score, levelStars, dropQ, GAP } from '../games/kem-xoan/cream.js';

test('kem-xoan: đơn hàng chỉ dùng vị/topping/vật đựng đã mở', () => {
  for (let lv = 1; lv <= LEVELS; lv++) for (let k = 0; k < PER; k++) {
    const o = makeOrder(lv, k), o2 = makeOrder(lv, k);
    assert.deepEqual(o, o2);
    assert.ok(o.tiers >= 2 && o.tiers <= 6 && o.flv.length === o.tiers);
    for (const f of o.flv) assert.ok(FLAVORS.find((x) => x.id === f).lv <= lv);
    for (const t of o.tops) assert.ok(TOPS.find((x) => x.id === t).lv <= lv);
    assert.ok(CONT.find((x) => x.id === o.cont).lv <= lv);
  }
});
test('kem-xoan: chấm điểm', () => {
  const o = makeOrder(12, 1), perfect = o.flv.map((f) => ({ f, q: 1 }));
  assert.equal(score(o, perfect, o.tops, o.cont).total, 100);
  const messy = o.flv.map((f) => ({ f, q: 0.4 }));
  assert.ok(score(o, messy, o.tops, o.cont).total < 85);
  assert.ok(score(o, perfect.slice(0, 1), o.tops, o.cont).total < score(o, perfect, o.tops, o.cont).total);
  assert.ok(score(o, [], [], 'cone').total < 40);
  assert.equal(levelStars(90), 3); assert.equal(levelStars(75), 2); assert.equal(levelStars(60), 1); assert.equal(levelStars(59), 0);
  assert.equal(dropQ((GAP.lo + GAP.hi) / 2), 1); assert.ok(dropQ(GAP.max) < 0.2); assert.ok(dropQ(-5) < 0.2); assert.ok(dropQ(GAP.hi + 20, 1) > dropQ(GAP.hi + 20, 0));
});
