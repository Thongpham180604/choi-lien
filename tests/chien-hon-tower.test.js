// Chiến Hồn – Tháp Thiên Tầng (rules.twFloor) và Trợ lực chiến dịch
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, fighter, rng } from '../games/chien-hon/logic.js';
import { WEAPON, MAP, CAMPAIGN } from '../games/chien-hon/data.js';
import * as RU from '../games/chien-hon/rules.js';
import { S, _reload } from '../games/chien-hon/state.js';

test('tháp: mỗi tầng cố định (gieo theo số tầng), dữ liệu hợp lệ', () => {
  for (let n = 1; n <= 120; n++) {
    const A = RU.twFloor(n), B = RU.twFloor(n);
    assert.deepEqual(A, B, 'tầng ' + n + ' phải giống nhau mỗi lần');
    assert.equal(A.kind, 'tw'); assert.equal(A.n, n); assert.ok(MAP[A.map], 'map ' + A.map);
    assert.ok(WEAPON[A.foe.w], 'vũ khí ' + A.foe.w); assert.ok(A.foe.lv >= 1 && A.foe.lv <= 10);
    assert.ok(A.foe.hp > 0 && isFinite(A.foe.hp) && A.foe.dmgK > 0);
    assert.equal(A.fk, n % 10 === 0 ? 'boss' : n % 5 === 0 ? 'elite' : 'norm');
    if (A.fk === 'boss') assert.ok(A.foe.boss, 'tầng trùm có trùm'); else assert.ok(!A.foe.boss);
    if (A.fk === 'elite') assert.ok(A.rule.pair || A.rule.tag, 'tinh anh có đồng bọn');
    if (A.fk !== 'norm') assert.ok(A.loot && A.loot.min >= 1); else assert.equal(A.loot, null);
    assert.ok(!(A.rule.mirror && A.rule.seal), 'không ghép gương soi với phong ấn');
    if (n <= 3) assert.deepEqual(Object.keys(A.rule), []);
    for (const r of RU.ruleList(A.rule)) assert.ok(r.t && r.d, 'luật có mô tả');
  }
});

test('tháp: khó dần – cấp không giảm, máu và sát thương tăng theo từng chặng 10 tầng', () => {
  let lv = 0; for (let n = 1; n <= 60; n++) { const F = RU.twFloor(n); assert.ok(F.foe.lv >= lv); lv = F.foe.lv; }
  const avg = (a, b, k) => { let s = 0, c = 0; for (let n = a; n <= b; n++) { const F = RU.twFloor(n); if (F.fk === 'norm') { s += F.foe[k]; c++; } } return s / c; };
  for (const k of ['hp', 'dmgK']) { const a = avg(1, 9, k), b = avg(21, 29, k), c = avg(41, 49, k), d = avg(81, 89, k); assert.ok(a < b && b < c && c < d, k + ' ' + [a, b, c, d].join(' ')); }
  assert.ok(RU.twGold(10) > RU.twGold(9) && RU.twGold(20) > RU.twGold(10));
});

test('tháp: dựng trận được với luật của tầng, máy đánh máy kết thúc không lỗi', () => {
  for (const n of [1, 5, 10, 15, 20, 25, 30, 37, 45, 60]) {
    const F = RU.twFloor(n), b = new Battle({ map: F.map, rand: rng(n), mode: 'solo' });
    const p = b.add(fighter({ team: 0, x: -260, face: 1, w: 'sword', s: ['blink'], lv: 8, ctrl: 'ai' }));
    const sp = RU.foeSpec(F.foe), foe = b.add(fighter({ ...sp, team: 1, x: 260, face: -1, ctrl: 'ai' }));
    assert.ok(Math.abs(sp.dmgMul - (0.85 + F.foe.lv * 0.035) * F.foe.dmgK) < 1e-9, 'dmgK nhân vào sát thương');
    const G = { b, p1: p, foe, phase: 'fight' }, env = { mk: (s, team, x, face, ctrl) => b.add(fighter({ ...s, team, x, face, ctrl: ctrl || 'ai' })) };
    RU.setup(G, F.rule, env, { obj: F.obj });
    const dt = 1 / 60; let t = 0;
    while (!b.over && t < 200) { RU.pre(G, dt, env); b.step(dt); for (const e of b.ev) RU.event(G, e); b.ev.length = 0; t += dt; for (const f of b.f) assert.ok(isFinite(f.x) && isFinite(f.hp)); }
    assert.ok(b.over, 'tầng ' + n + ' phải kết thúc');
  }
});

test('trợ lực: +25% máu (đầy), +15% sát thương; save cũ không có tw/fail vẫn nạp', () => {
  const f = fighter({ team: 0, x: 0, face: 1, w: 'sword', s: [], lv: 5, ctrl: 'ai' }), hp0 = f.maxHp, atk0 = f.atkMul || 1;
  RU.assist(f); assert.equal(f.maxHp, hp0 + Math.round(hp0 * 0.25)); assert.equal(f.hp, f.maxHp); assert.ok(Math.abs(f.atkMul - atk0 * 1.15) < 1e-9);
  _reload({ v: 1, gold: 10, camp: { stars: { '0-0': 2 } } }); assert.deepEqual(S.tw, { fl: 0 }); assert.deepEqual(S.camp.fail, {});
  _reload({ v: 1, tw: { fl: 'x' }, camp: { fail: { '0-1': 3, bad: 'y' } } }); assert.equal(S.tw.fl, 0); assert.deepEqual(S.camp.fail, { '0-1': 3 });
  _reload({ v: 1, tw: { fl: 17.6 } }); assert.equal(S.tw.fl, 17);
  assert.ok(CAMPAIGN.length >= 6);
});
