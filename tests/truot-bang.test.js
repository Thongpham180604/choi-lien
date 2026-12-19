// Trượt Băng: mọi màn tới được lá cờ và số nước chuẩn không thấp hơn tối ưu
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../games/truot-bang/main.js', import.meta.url), 'utf8');
const LV = JSON.parse(src.match(/LV = (\[\[.*?\]\])\.sort/s)[1]);
function solve(w, h, str) { const rock = [...str].map((c) => c === '#'), s0 = str.indexOf('S'), goal = str.indexOf('G'), dist = new Map([[s0, 0]]), q = [s0];
  for (let i = 0; i < q.length; i++) { const p = q[i]; if (p === goal) return dist.get(p);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let x = p % w, y = (p / w) | 0; for (;;) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h || rock[Y * w + X]) break; x = X; y = Y; } const n = y * w + x; if (!dist.has(n)) { dist.set(n, dist.get(p) + 1); q.push(n); } } }
  return -1; }
test('trượt băng: mọi màn có đường tới cờ, chuẩn ≥ tối ưu', () => {
  assert.ok(LV.length >= 30);
  LV.forEach(([w, h, str, par], i) => { assert.equal(str.length, w * h); const best = solve(w, h, str); assert.ok(best > 0, 'màn ' + (i + 1)); assert.ok(par >= best, 'màn ' + (i + 1) + ': chuẩn ' + par + ' < ' + best); });
});
