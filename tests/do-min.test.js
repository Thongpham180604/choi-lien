import test from 'node:test';
import assert from 'node:assert/strict';
import { create, reveal, chord, toggleFlag, isWon, neighbors, dailyBoard } from '../games/do-min/logic.js';


function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test('lượt mở đầu tiên không bao giờ trúng mìn (3 cỡ bàn × 1.000 lần)', () => {
  for (const [w, h, m] of [[9, 9, 10], [16, 16, 40], [30, 16, 99]]) {
    for (let k = 0; k < 1000; k++) {
      const b = create(w, h, m);
      const first = Math.floor(Math.random() * w * h);
      reveal(b, first);
      assert.equal(b.lost, false, `trúng mìn ở lượt đầu: ${w}x${h} ô ${first}`);
      assert.equal(b.cells.filter((c) => c.m).length, m);
      assert.equal(b.cells[first].n, 0, 'ô đầu tiên là ô trống để mở ra một vùng');
    }
  }
});
test('bàn quá dày mìn vẫn an toàn ở lượt đầu', () => {
  for (let k = 0; k < 200; k++) {
    const b = create(4, 4, 14);
    reveal(b, 5);
    assert.equal(b.lost, false);
    assert.equal(b.cells.filter((c) => c.m).length, 14);
  }
});
test('con số đếm đúng số mìn xung quanh', () => {
  const b = create(16, 16, 40); reveal(b, 0, seeded(7));
  b.cells.forEach((c, i) => assert.equal(c.n, neighbors(b, i).filter((j) => b.cells[j].m).length));
});
test('ô số 0 tự lan; ô cắm cờ không bị mở', () => {
  const b = create(5, 5, 1);
  b.cells[24].m = true; b.placed = true;
  b.cells.forEach((c, i) => { c.n = neighbors(b, i).filter((j) => b.cells[j].m).length; });
  toggleFlag(b, 0);
  const opened = reveal(b, 12);
  assert.ok(!opened.includes(0));
  assert.equal(b.cells[0].o, false);
  assert.equal(opened.length, 23);
  toggleFlag(b, 0); reveal(b, 0);
  assert.ok(isWon(b));
});
test('trúng mìn thì thua', () => {
  const b = create(3, 3, 1); b.cells[8].m = true; b.placed = true;
  b.cells.forEach((c, i) => { c.n = neighbors(b, i).filter((j) => b.cells[j].m).length; });
  reveal(b, 8);
  assert.ok(b.lost); assert.equal(isWon(b), false);
});
test('mở nhanh (chord) chỉ chạy khi đủ cờ', () => {
  const b = create(3, 3, 1); b.cells[0].m = true; b.placed = true;
  b.cells.forEach((c, i) => { c.n = neighbors(b, i).filter((j) => b.cells[j].m).length; });
  reveal(b, 4);
  assert.deepEqual(chord(b, 4), []);
  toggleFlag(b, 0);
  assert.equal(chord(b, 4).length, 7);
  assert.ok(isWon(b));
});
test('đề hằng ngày giống nhau với cùng hạt giống và có ô bắt đầu là ô 0', () => {
  const a = dailyBoard(16, 16, 40, seeded(20261214)), b = dailyBoard(16, 16, 40, seeded(20261214));
  assert.deepEqual(a.cells.map((c) => c.m), b.cells.map((c) => c.m));
  assert.equal(a.cells[a.start].m, false); assert.equal(a.cells[a.start].n, 0);
  assert.equal(a.cells.filter((c) => c.m).length, 40);
});

