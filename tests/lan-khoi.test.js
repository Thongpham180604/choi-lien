import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const dataOf = (slug) => JSON.parse(/^const DATA = (\{.*\});$/m.exec(readFileSync(new URL('../games/' + slug + '/main.js', import.meta.url), 'utf8'))[1]);
// Giống luật trong games/lan-khoi/main.js: khối 1×1×2 lăn trên lưới, '.' là vực, 'o' là ô yếu (không đứng thẳng được), 'G' là đích
function step([x, y, o], d) { if (o === 0) return d === 'R' ? [x + 1, y, 1] : d === 'L' ? [x - 2, y, 1] : d === 'D' ? [x, y + 1, 2] : [x, y - 2, 2]; if (o === 1) return d === 'R' ? [x + 2, y, 0] : d === 'L' ? [x - 1, y, 0] : d === 'D' ? [x, y + 1, 1] : [x, y - 1, 1]; return d === 'D' ? [x, y + 2, 0] : d === 'U' ? [x, y - 1, 0] : d === 'R' ? [x + 1, y, 2] : [x - 1, y, 2]; }
const cells = ([x, y, o]) => (o === 0 ? [[x, y]] : o === 1 ? [[x, y], [x + 1, y]] : [[x, y], [x, y + 1]]);
test('Lăn Khối: 90 màn đều giải được và số nước chuẩn đúng bằng lời giải ngắn nhất', () => {
  const D = dataOf('lan-khoi');
  for (const m of ['easy', 'mid', 'hard']) D[m].forEach((L, i) => {
    const ok = (q) => cells(q).every(([x, y]) => x >= 0 && y >= 0 && x < L.w && y < L.h && L.m[y * L.w + x] !== '.') && !(q[2] === 0 && L.m[q[1] * L.w + q[0]] === 'o');
    const s0 = [L.s[0], L.s[1], 0], dist = new Map([[s0.join(), 0]]), q = [s0]; let best = -1;
    for (let k = 0; k < q.length; k++) { const c = q[k]; if (c[2] === 0 && L.m[c[1] * L.w + c[0]] === 'G') { best = dist.get(c.join()); break; } for (const d of 'UDLR') { const n = step(c, d); if (ok(n) && !dist.has(n.join())) { dist.set(n.join(), dist.get(c.join()) + 1); q.push(n); } } }
    assert.ok(best > 0, `${m}#${i} không giải được`); assert.equal(best, L.par, `${m}#${i} chuẩn ${L.par} ≠ ngắn nhất ${best}`); });
});
