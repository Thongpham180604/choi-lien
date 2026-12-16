import test from 'node:test';
import assert from 'node:assert/strict';
import { gen, blast, chainTimes, danger, escape, safeToBomb, spiral, rng, idx, SPAWN, SOLID, CRATE, EMPTY, GW, GH } from '../games/dat-bom/logic.js';
test('đấu trường: cột cố định, góc xuất phát trống và có lối ra', () => {
  for (let s = 1; s < 30; s++) {
    const { g } = gen(rng(s));
    assert.equal(g[idx(2, 2)], SOLID); assert.equal(g[idx(0, 5)], SOLID);
    for (const p of SPAWN) { assert.equal(g[idx(p.x, p.y)], EMPTY); assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[idx(p.x + dx, p.y + dy)] === EMPTY && safeToBomb(g, [], [], p.x + dx, p.y + dy, 1, 0.3)), 'đặt bom cạnh góc ' + s); }
  }
});
test('lửa dừng ở tường, phá thùng đầu tiên rồi dừng', () => {
  const g = new Uint8Array(GW * GH); g[idx(5, 3)] = CRATE; g[idx(6, 3)] = CRATE; g[idx(3, 4)] = SOLID;
  const c = blast(g, { x: 3, y: 3, range: 4 });
  assert.ok(c.some((k) => k.x === 5 && k.y === 3 && k.crate)); assert.ok(!c.some((k) => k.x === 6 && k.y === 3));
  assert.ok(!c.some((k) => k.x === 3 && k.y === 4));
});
test('nổ dây chuyền và bản đồ nguy hiểm', () => {
  const g = new Uint8Array(GW * GH);
  const t = chainTimes(g, [{ x: 3, y: 3, t: 0.5, range: 2 }, { x: 5, y: 3, t: 2, range: 2 }]);
  assert.equal(t[1], 0.5);
  const d = danger(g, [{ x: 3, y: 3, t: 1, range: 1 }], []); assert.equal(d.get(idx(4, 3)), 1); assert.equal(d.has(idx(5, 3)), false);
  const e = escape(g, [{ x: 3, y: 3, t: 2, range: 2 }], [], 3, 3, 0.3); assert.ok(e && e.d === 2, JSON.stringify(e));
});
test('vòng xoáy phủ hết bên trong', () => { assert.equal(spiral().length, (GW - 2) * (GH - 2)); });
