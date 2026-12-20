// Chiến Hồn – save hỏng không được mở thành tựu / cộng vàng oan (đợt 14, perf/QA)
import test from 'node:test';
import assert from 'node:assert/strict';

const store = {};
// save hỏng: số phiêu lưu / tiến trình là chuỗi hoặc null → so sánh NaN ở achCheck từng coi là "đạt"
store.save = JSON.stringify({ v: 1, gold: 100, adv: { lv: 'x', region: 99, unlocked: 1, relic: { a: 'q' }, pot: null }, prog: { bestStreak: 'z', weeks: null } });
globalThis.window = { Hub: { get: (k, d) => (k in store ? JSON.parse(store[k]) : d), set: (k, v) => { store[k] = JSON.stringify(v); return true; }, t: (vi) => vi, lang: () => 'vi', toast: () => {} } };

const ST = await import('../games/chien-hon/state.js');
const P = await import('../games/chien-hon/progression.js');

test('save hỏng: số phiêu lưu/tiến trình được làm sạch', () => {
  const S = ST.S;
  assert.equal(S.adv.lv, 1); assert.equal(S.adv.region, 1); assert.equal(S.adv.pot, 3); assert.deepEqual(S.adv.relic, {});
  assert.equal(S.prog.bestStreak, 0); assert.equal(S.prog.weeks, 0);
});
test('save hỏng: không mở thành tựu, không cộng vàng oan', () => {
  const g0 = ST.S.gold, got = P.achCheck(true);
  assert.deepEqual(got.map((a) => a.id), []); assert.equal(ST.S.gold, g0);
});
