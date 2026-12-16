import test from 'node:test';
import assert from 'node:assert/strict';
import { HALLS, ITEMS, RAR, rollItem, levelOf, itemAppeal, itemById, income, hallIncome, newState, addItem, tripTime, offlineGain, OFFLINE_MAX, upgCost, UPG, decorCost, rng, tripLoot, TRIPS } from '../games/bao-tang/logic.js';

test('6 phòng × 8 hiện vật, id không trùng, mỗi phòng có 1 món huyền thoại', () => {
  assert.equal(ITEMS.length, 48); assert.equal(new Set(ITEMS.map((x) => x.id)).size, 48);
  for (let h = 0; h < HALLS.length; h++) assert.equal(ITEMS.filter((x) => x.hall === h && x.r === 3).length, 1);
  for (let i = 1; i < HALLS.length; i++) assert.ok(HALLS[i].cost > HALLS[i - 1].cost && HALLS[i].base > HALLS[i - 1].base);
});
test('cấp hiện vật theo số bản sao, thu hút tăng theo cấp', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 7, 8, 512, 5000].map(levelOf), [0, 1, 2, 2, 3, 3, 4, 10, 10]);
  const it = ITEMS[0]; assert.ok(itemAppeal(it, 8) > itemAppeal(it, 1)); assert.equal(itemAppeal(it, 0), 0);
  const st = newState(); assert.deepEqual(addItem(st, 'fossil0'), { isNew: false, up: true }); assert.deepEqual(addItem(st, 'fossil1'), { isNew: true, up: false });
});
test('chuyến dài ra đồ hiếm nhiều hơn, mang về đúng số lượng', () => {
  const rare = (k) => { const r = rng(4); let n = 0; for (let i = 0; i < 20000; i++) if (itemById[rollItem(r, 0, k)].r >= 2) n++; return n; };
  assert.ok(rare(3) > rare(1) * 2);
  const st = newState(); for (let t = 0; t < TRIPS.length; t++) assert.equal(tripLoot(rng(t + 1), st, 2, t).length, TRIPS[t].n);
  st.up.speed = 10; assert.ok(tripTime(st, 1) < TRIPS[1].s);
});
test('thu nhập: trang trí và đủ bộ nhân thêm, vé và quảng cáo nhân toàn bảo tàng, vắng mặt tối đa 8 giờ', () => {
  const st = newState(); const base = income(st); assert.ok(base > 0);
  st.decor[0] = 4; assert.ok(Math.abs(income(st) - base * 2) < 1e-9);
  const before = hallIncome(st, 0); for (let i = 0; i < 8; i++) st.own['fossil' + i] = 1;
  const sum = HALLS[0].items.reduce((s, _, i) => s + itemAppeal(itemById['fossil' + i], 1), 0);
  assert.ok(Math.abs(hallIncome(st, 0) - sum * 2 * 2) < 1e-9 && hallIncome(st, 0) > before);
  st.own.relic0 = 1; assert.equal(hallIncome(st, 1), 0);
  const i0 = income(st); st.up.ticket = 2; assert.ok(income(st) > i0);
  assert.equal(offlineGain(st, OFFLINE_MAX * 2), Math.floor(income(st) * OFFLINE_MAX));
  for (const k of Object.keys(UPG)) assert.ok(upgCost(k, 3) > upgCost(k, 2));
  assert.ok(decorCost(1, 5) > decorCost(1, 4));
});
