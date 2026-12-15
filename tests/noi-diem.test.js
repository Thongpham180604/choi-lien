import test from 'node:test';
import assert from 'node:assert/strict';
import { PACKS, level, generate, check, neighbors } from '../games/noi-diem/logic.js';

test('mọi màn đều có lời giải phủ kín, mỗi đường >= 3 ô', () => {
  for (const p of PACKS) for (let i = 0; i < p.levels; i++) {
    const z = level(p.id, i);
    assert.equal(z.n, p.n);
    assert.ok(check(z, z.sol).ok, p.id + ' ' + i);
    for (const s of z.sol) assert.ok(s.length >= 3);
    assert.ok(z.dots.length >= 4);
  }
});
test('màn cố định theo số hiệu (giống nhau giữa các lần tải)', () => {
  assert.deepEqual(level('s7', 12).dots, level('s7', 12).dots);
  assert.notDeepEqual(level('s7', 12).dots, level('s7', 13).dots);
});
test('kiểm tra lời giải bắt lỗi', () => {
  const z = generate(5, 42);
  const bad = z.sol.map((s) => s.slice()); bad[0].pop();
  assert.equal(check(z, bad).ok, false);
  const jump = z.sol.map((s) => s.slice()); jump[0] = [jump[0][0], jump[0][jump[0].length - 1]];
  if (!neighbors(5, jump[0][0]).includes(jump[0][1])) assert.equal(check(z, jump).ok, false);
});
