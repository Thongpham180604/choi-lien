import test from 'node:test';
import assert from 'node:assert/strict';
import { lanes, RIVER, ROAD, support, hitCar, nestAt, TILE, W, SPAN, itemsAt } from '../games/qua-duong/logic.js';
test('mọi làn có vật, sông đủ chỗ đứng, đường đủ khe hở', () => {
  for (let lv = 0; lv < 15; lv++) {
    const L = lanes(lv);
    for (const y of RIVER) { const cov = L[y].items.reduce((s, i) => s + i.len, 0) / SPAN; assert.ok(cov > 0.22 && cov < 0.9, 'sông ' + y + ' lv' + lv + ' ' + cov); }
    for (const y of ROAD) { const items = L[y].items.map((i) => i.x).sort((a, b) => a - b); for (let k = 1; k < items.length; k++) assert.ok(items[k] - items[k - 1] >= TILE * 3, 'khe hở làn ' + y); }
  }
});
test('vịt đứng trên khúc gỗ thì được đỡ, rơi khỏi thì không', () => {
  const L = lanes(0)[1];
  const it = itemsAt(L, 0).find((i) => i.sx > 0 && i.sx < W - 60);
  assert.ok(support(L, it.sx + 20, 0)); assert.equal(support(L, it.sx - 30, 0), null);
});
test('xe đâm, tổ đúng cột', () => {
  const L = lanes(0)[8]; const it = itemsAt(L, 0)[0];
  assert.ok(hitCar(L, it.sx, it.sx + 20, 0));
  assert.equal(nestAt(1.5 * TILE), 0); assert.equal(nestAt(13.5 * TILE), 4); assert.equal(nestAt(2.8 * TILE), -1);
});
