import test from 'node:test';
import assert from 'node:assert/strict';
import { makeItem, rng, computeStats, tryUpgrade, reforge, RARITY, SLOTS, AFFIX, LEGENDS, SETS, enemyAt, simStage, newState, soulsFor, rollRarity, itemScore, upgradeChance, plusMult } from '../games/vuc-sau/logic.js';
import { simulate } from '../games/vuc-sau/sim.js';

test('đồ sinh ra đúng số dòng theo độ hiếm, dòng không trùng, đúng ô', () => {
  const r = rng(5);
  for (let i = 0; i < 600; i++) {
    const rar = i % 6, it = makeItem(r, { rarity: rar, ilvl: 1 + (i % 90) });
    assert.equal(it.affixes.length, RARITY[rar].n);
    assert.equal(new Set(it.affixes.map((a) => a.k)).size, it.affixes.length);
    for (const a of it.affixes) { assert.ok(AFFIX[a.k].slots.includes(it.slot)); assert.ok(a.v > 0); }
    if (rar >= 4) assert.ok(it.legend !== undefined || it.set !== undefined);
    assert.ok(it.base > 0);
  }
});
test('đồ cấp cao và hiếm hơn thì mạnh hơn', () => {
  const r = rng(9);
  const avg = (rar, ilvl) => { let s = 0; for (let i = 0; i < 200; i++) s += itemScore(makeItem(r, { rarity: rar, ilvl, slot: 'weapon' })); return s / 200; };
  assert.ok(avg(3, 20) > avg(1, 20)); assert.ok(avg(2, 40) > avg(2, 20));
});
test('cường hóa: tích lũy may mắn khi thất bại, từ +10 tụt cấp trừ khi có bùa, không bao giờ mất đồ', () => {
  const it = makeItem(rng(1), { rarity: 3, ilvl: 10, slot: 'weapon' });
  it.plus = 9; const fail = () => 0.999;
  assert.equal(tryUpgrade(it, fail), 'fail'); assert.equal(it.plus, 9); assert.ok(it.luck > 0);
  it.plus = 12; assert.equal(tryUpgrade(it, fail), 'drop'); assert.equal(it.plus, 11);
  assert.equal(tryUpgrade(it, fail, true), 'fail'); assert.equal(it.plus, 11);
  const before = upgradeChance(it); it.luck = 0.3; assert.ok(upgradeChance(it) > before);
  assert.equal(tryUpgrade(it, () => 0), 'up'); assert.equal(it.luck, 0);
  assert.ok(plusMult(15) > 2 && plusMult(15) < 2.6);
  const n = it.affixes.length; reforge(it, 0, rng(3), true); assert.equal(it.affixes.length, n);
});
test('chỉ số: bộ đồ 2/4 món và đồ huyền thoại có tác dụng', () => {
  const r = rng(2), st = newState();
  const base = computeStats(st);
  for (const slot of ['helm', 'armor', 'gloves', 'boots']) st.equip[slot] = makeItem(r, { rarity: 4, ilvl: 10, slot, set: 1 });
  const s = computeStats(st); assert.equal(s.sets[1], 4); assert.ok(s.crit >= base.crit + 10); assert.ok(s.critDmg >= base.critDmg + 80);
  assert.ok(LEGENDS.length >= 8 && SETS.length === 3 && SLOTS.length === 8);
});
test('quái mạnh dần, trùm có giới hạn thời gian, nhân vật mới qua được màn 1 nhưng không qua nổi màn 10', () => {
  assert.ok(enemyAt(20).hp > enemyAt(10).hp * 3);
  const st = newState(), s = computeStats(st);
  assert.ok(simStage(s, st, 1).win); assert.ok(!simStage(s, st, 10).win);
  assert.equal(soulsFor(29), 0); assert.ok(soulsFor(60) > soulsFor(40));
  const r = rng(4); let leg = 0; for (let i = 0; i < 20000; i++) if (rollRarity(r, 10, 0, false) >= 4) leg++;
  assert.ok(leg > 40 && leg < 250, 'tỉ lệ huyền thoại ' + leg);
});
test('cân bằng: người chơi mô phỏng tiến bộ đều, không quá nhanh, không bị kẹt vĩnh viễn', () => {
  for (const seed of [1, 2, 3]) {
    const r = simulate(seed, 9000, { rebirth: true });
    assert.ok(r.marks[10] >= 60, 'trùm đầu quá dễ ' + r.marks[10]);
    assert.ok(r.marks[30] >= 400, 'màn 30 quá nhanh ' + r.marks[30]);
    assert.ok(r.st.maxStage >= 45, 'kẹt quá sớm ' + r.st.maxStage);
    assert.ok(!r.marks[60] || r.marks[60] >= 2500, 'phá đảo quá nhanh ' + r.marks[60]);
  }
});
