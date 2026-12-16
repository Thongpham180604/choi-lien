import test from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, ALL_FISH, RAR, rollFish, rollWeight, priceOf, available, upgCost, UPG, collectionBonus, newState, record, offlineGain, OFFLINE_MAX, catIncomePerSec, canBuyArea, biteTime, zoneSize, isNight, DAY_LEN, rng, avgCatch } from '../games/cau-ca/logic.js';

test('48 loài, id không trùng, cân nặng và giá hợp lệ', () => {
  assert.equal(ALL_FISH.length, 48);
  assert.equal(new Set(ALL_FISH.map((f) => f.id)).size, 48);
  for (const a of AREAS) { assert.equal(a.fish.length, 8); assert.ok(a.fish.some((f) => f.r === 3)); }
  const r = rng(3);
  for (const f of ALL_FISH) for (let i = 0; i < 50; i++) { const kg = rollWeight(r, f, 1 + i % 40); assert.ok(kg >= f.w[0] - 0.01 && kg <= f.w[1] + 0.01); assert.ok(priceOf(f, kg) >= 1); }
});
test('loài ban đêm / mùa mưa chỉ xuất hiện đúng lúc', () => {
  const r = rng(9);
  for (let a = 0; a < AREAS.length; a++) for (let i = 0; i < 400; i++) {
    const f = rollFish(r, a, 10, false, false); assert.equal(f.t, 'any');
  }
  for (let a = 0; a < AREAS.length; a++) assert.ok(available(a, true, true).length > available(a, false, false).length);
  assert.equal(isNight(0), false); assert.equal(isNight(DAY_LEN * 0.8), true);
});
test('mồi tốt tăng tỉ lệ cá hiếm, cần tốt tăng vùng xanh', () => {
  const count = (bait) => { const r = rng(1); let n = 0; for (let i = 0; i < 20000; i++) if (rollFish(r, 0, bait, false, false).r >= 2) n++; return n; };
  assert.ok(count(30) > count(1) * 1.5);
  assert.ok(zoneSize(40) > zoneSize(1)); assert.ok(biteTime(30) < biteTime(1));
});
test('giá nâng cấp tăng dần, vùng mới cần đủ cần câu và xu', () => {
  for (const k of Object.keys(UPG)) for (let lv = 0; lv < UPG[k].max; lv++) assert.ok(upgCost(k, lv + 1) > upgCost(k, lv));
  const st = newState(); st.coins = 1e12;
  assert.equal(canBuyArea(st, 1), false); st.up.rod = 4; assert.equal(canBuyArea(st, 1), true);
  for (let i = 1; i < AREAS.length; i++) { assert.ok(AREAS[i].cost > AREAS[i - 1].cost); assert.ok(avgCatch(i, 1, AREAS[i].rod) > avgCatch(i - 1, 1, AREAS[i - 1].rod)); }
});
test('sổ tay: kỷ lục, thưởng sưu tập; mèo câu hộ có giới hạn 8 giờ', () => {
  const st = newState(), f = AREAS[0].fish[0];
  assert.deepEqual(record(st, f, 0.3), { first: true, rec: true });
  assert.deepEqual(record(st, f, 0.2), { first: false, rec: false });
  for (const x of AREAS[0].fish) record(st, x, 1);
  assert.ok(Math.abs(collectionBonus(st) - 0.26) < 1e-9);
  assert.equal(catIncomePerSec(st), 0); assert.equal(offlineGain(st, 999999), 0);
  st.up.cats = 2; const inc = catIncomePerSec(st); assert.ok(inc > 0);
  assert.equal(offlineGain(st, OFFLINE_MAX * 3), Math.floor(inc * OFFLINE_MAX));
});
