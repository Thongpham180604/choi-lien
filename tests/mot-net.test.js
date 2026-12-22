// Một Nét Vẽ: đường mẫu của mọi màn đi qua tất cả ô trống, mỗi ô đúng một lần, các bước kề nhau
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const P = readFileSync(new URL('../games/mot-net/puzzle.js', import.meta.url), 'utf8'), M = readFileSync(new URL('../games/mot-net/main.js', import.meta.url), 'utf8');
const rng = P.match(/export function rng[^\n]*/)[0].replace('export ', '');
const { gen } = new Function(rng + '\n' + M.slice(M.indexOf('function gen('), M.indexOf('const geo')) + '\nreturn { gen };')();
test('một nét: 80 màn có đường đi hợp lệ', () => {
  for (let i = 0; i < 80; i++) { const s = gen(i), open = s.block.filter((b) => !b).length; assert.equal(s.sol.length, open, 'màn ' + (i + 1)); assert.equal(new Set(s.sol).size, s.sol.length);
    for (let k = 1; k < s.sol.length; k++) { const a = s.sol[k - 1], b = s.sol[k]; assert.equal(Math.abs((a % s.n) - (b % s.n)) + Math.abs(((a / s.n) | 0) - ((b / s.n) | 0)), 1, 'màn ' + (i + 1)); } assert.ok(open >= 8); }
});
