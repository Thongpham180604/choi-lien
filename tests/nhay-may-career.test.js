// Hồ sơ dài hạn (career) + thang hạng (ladder) trong kit.js của các game arcade: XP, lên cấp, nhiệm vụ khó dần, lưu lại
import test from 'node:test';
import assert from 'node:assert/strict';

const store = {};
globalThis.window = { Hub: {
  t: (vi) => vi, get: (k, d) => (k in store ? JSON.parse(store[k]) : d), set: (k, v) => { store[k] = JSON.stringify(v); },
  toast() {}, sound: { play() {} }, reducedMotion: false
} };
globalThis.CanvasRenderingContext2D = function () {}; globalThis.CanvasRenderingContext2D.prototype = { roundRect() {} };
globalThis.document = { getElementById: () => null };
const { career, ladder } = await import('../games/nhay-may/kit.js');

test('career: nhiệm vụ hoàn thành cộng XP, lên cấp, mở khoá và nhiệm vụ sau khó hơn', () => {
  const mk = () => career({ missions: [{ id: 'a', stat: 'h', n: [10, 20], vi: 'Lên {n}' }, { id: 'b', stat: 'k', n: [1], vi: 'Hạ {n}' }, { id: 'c', stat: 't', lower: true, n: [30, 20], vi: 'Dưới {n}' }], unlocks: [{ lv: 2, vi: 'Áo mới' }] });
  const c = mk(); c.begin(); c.max('h', 12); c.add('k'); c.min('t', 25);
  const lines = c.end(50);
  assert.ok(lines.some((l) => l.includes('Lên cấp')), 'lên cấp');
  assert.ok(lines.some((l) => l.includes('Áo mới')), 'mở khoá');
  assert.equal(c.lv, 2); assert.ok(c.has(2));
  const saved = JSON.parse(store['career']); assert.equal(saved.tier.a, 1); assert.equal(saved.tier.c, 1);
  // tải lại: nhiệm vụ 'a' giờ cần 20, giá trị 12 không còn đủ; 'c' cần dưới 20
  const c2 = mk(); c2.begin(); c2.max('h', 12); c2.min('t', 25); const l2 = c2.end(0);
  assert.ok(!l2.some((l) => l.startsWith('✓')), 'chưa đạt mức mới');
  c2.begin(); c2.max('h', 21); c2.min('t', 19); const l3 = c2.end(0);
  assert.equal(l3.filter((l) => l.startsWith('✓')).length, 2);
});

test('ladder: thắng lên bậc, tối đa 10, lưu theo khoá', () => {
  const L = ladder('lad'); assert.equal(L.lv, 1);
  for (let i = 0; i < 12; i++) L.win();
  assert.equal(L.lv, 10); assert.equal(JSON.parse(store['lad']), 10);
  assert.ok(L.lose()[0].includes('Huyền thoại'));
});
