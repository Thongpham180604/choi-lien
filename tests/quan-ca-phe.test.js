import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, buy, upgrade, unlock, planDay, applyDay, capacity, finished, DAYS, INGR } from '../games/quan-ca-phe/logic.js';

test('mua hàng và nâng cấp trừ tiền đúng, không cho âm tiền', () => {
  const s = newGame(1);
  assert.ok(buy(s, 'beans')); assert.equal(s.money, 500 - INGR.beans.cost); assert.equal(s.stock.beans, 40);
  s.money = 10; assert.equal(buy(s, 'beans'), false); assert.equal(s.money, 10);
  s.money = 1000; assert.ok(upgrade(s, 'machine')); assert.equal(s.money, 600); assert.equal(capacity(s), 38);
  assert.ok(unlock(s, 'tradao')); assert.ok(s.menu.tradao); assert.equal(unlock(s, 'tradao'), false);
});
test('một ngày: không bán quá kho, quá công suất; bơ hỏng cuối ngày', () => {
  const s = newGame(7);
  s.money = 5000; unlock(s, 'sinhto'); buy(s, 'fruit');
  const before = { ...s.stock };
  const p = planDay(s);
  const sold = p.customers.filter((c) => c.result === 'buy').length;
  assert.ok(sold <= capacity(s));
  applyDay(s, p);
  for (const k of Object.keys(s.stock)) assert.ok(s.stock[k] >= 0, k);
  assert.equal(s.stock.fruit, 0);
  assert.ok(s.stock.cups <= before.cups);
});
test('mô phỏng đủ 30 ngày cùng hạt giống cho kết quả giống nhau', () => {
  const run = () => { const s = newGame(99); while (!finished(s)) { for (const k of ['beans', 'milk', 'cups']) while (s.stock[k] < 40 && buy(s, k)); applyDay(s, planDay(s)); } return s; };
  const a = run(), b = run();
  assert.equal(a.money, b.money); assert.equal(a.day, DAYS + 1);
  assert.ok(a.money > 500, 'chơi cơ bản vẫn có lãi');
  assert.ok(a.rep >= 0 && a.rep <= 10);
});
