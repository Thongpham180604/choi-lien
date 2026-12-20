import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, SHAPES, KINDS, newTree, grow, tips, match, slash, layout, parFor, goals, starsFor, serialize, deserialize } from '../games/cay-canh/tree.js';

test('cay-canh: cây lớn tất định, cắt tỉa làm cây đâm chồi lại', () => {
  const a = newTree(0, 5), b = newTree(0, 5); for (let i = 0; i < 4; i++) { grow(a); grow(b); }
  assert.deepEqual(serialize(a), serialize(b));
  const n0 = a.nodes.filter((n) => n.alive).length; const p = layout(a)[1];
  const r = slash(a, p.x1 - 80, p.y1 - 20, p.x1 + 80, p.y1 - 20); assert.ok(r.cut > 0); assert.ok(a.nodes.filter((n) => n.alive).length < n0);
  assert.ok(a.nodes[0].alive && a.nodes[1].alive, 'không cắt được gốc');
  const before = tips(a).length; grow(a); assert.ok(tips(a).length > before, 'cây mọc lại sau khi tỉa');
  const c = deserialize(serialize(a)); assert.equal(Math.round(match(c, 0) * 1000), Math.round(match(a, 0) * 1000));
});
test('cay-canh: mọi màn đều đạt được (người tỉa máy làm được ≥ 3 sao)', () => {
  assert.equal(LEVELS.length, 18);
  LEVELS.forEach((L, i) => { assert.ok(SHAPES[L.shape] && KINDS[L.kind]); const par = parFor(i); assert.ok(par >= 0.42, 'màn ' + i + ' quá khó: ' + par); const g = goals(par); assert.ok(g[0] < g[1] && g[1] <= g[2]); assert.equal(starsFor(par, par), 3); assert.equal(starsFor(0.05, par), 0); });
});
