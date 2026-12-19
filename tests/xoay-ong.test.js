// Xoay Ống Nước: mọi màn sinh ra có lời giải (xoay về đáp án thì nước chảy khắp, không rò) và cần ít nhất một lần xoay
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const P = readFileSync(new URL('../games/xoay-ong/puzzle.js', import.meta.url), 'utf8'), M = readFileSync(new URL('../games/xoay-ong/main.js', import.meta.url), 'utf8');
const grab = (src, name) => src.match(new RegExp('(?:export )?(?:function ' + name + '|const ' + name + ' =)[^\\n]*'))[0].replace(/^export /, '');
const body = [grab(P, 'rng'), 'const DIR = ' + M.match(/const DIR = (\[.*?\]);/)[1] + ';', grab(M, 'rot'), M.slice(M.indexOf('function gen('), M.indexOf('const geo')), 'return { gen, flow, rot };'].join('\n');
const { gen, flow } = new Function(body)();
test('xoay ống: 36 màn đều giải được', () => {
  for (let i = 0; i < 36; i++) { const s = gen(i); assert.ok(s.par > 0, 'màn ' + (i + 1)); const f = flow({ ...s, t: s.sol }); assert.ok(!f.leak && f.on.every(Boolean), 'màn ' + (i + 1)); const f0 = flow(s); assert.ok(f0.leak || !f0.on.every(Boolean), 'màn ' + (i + 1) + ' đã giải sẵn'); }
});
