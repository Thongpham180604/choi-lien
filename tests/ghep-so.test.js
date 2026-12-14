import test from 'node:test';
import assert from 'node:assert/strict';
import { move, fromGrid, toGrid, canMove, spawn } from '../games/ghep-so/logic.js';

const run = (g, dir) => { const r = move(fromGrid(g), g.length, dir); return { g: toGrid(r.tiles, g.length), r }; };

test('trượt trái ghép hai ô giống nhau', () => {
  const { g, r } = run([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], 'left');
  assert.deepEqual(g[0], [4, 0, 0, 0]);
  assert.equal(r.gained, 4);
  assert.ok(r.moved);
});
test('mỗi ô chỉ được ghép một lần mỗi lượt', () => {
  assert.deepEqual(run([[2, 2, 2, 2], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], 'left').g[0], [4, 4, 0, 0]);
  assert.deepEqual(run([[4, 4, 8, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], 'left').g[0], [8, 8, 0, 0]);
  assert.deepEqual(run([[2, 2, 2, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], 'right').g[0], [0, 0, 2, 4]);
});
test('trượt lên/xuống theo cột', () => {
  const g0 = [[2, 0, 0, 0], [2, 0, 0, 0], [4, 0, 0, 0], [4, 0, 0, 0]];
  assert.deepEqual(run(g0, 'up').g.map((r) => r[0]), [4, 8, 0, 0]);
  assert.deepEqual(run(g0, 'down').g.map((r) => r[0]), [0, 0, 4, 8]);
});
test('không di chuyển thì moved = false', () => {
  const { r } = run([[2, 4, 8, 16], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], 'left');
  assert.equal(r.moved, false);
});
test('phát hiện hết nước đi', () => {
  assert.equal(canMove(fromGrid([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]), 4), false);
  assert.equal(canMove(fromGrid([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 4]]), 4), true);
  assert.equal(canMove(fromGrid([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 0]]), 4), true);
});
test('lưới 5×5 hoạt động', () => {
  assert.deepEqual(run([[2, 2, 4, 4, 8], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], 'left').g[0], [4, 8, 8, 0, 0]);
});
test('ô mới chỉ xuất hiện ở chỗ trống, giá trị 2 hoặc 4', () => {
  for (let k = 0; k < 200; k++) {
    const tiles = fromGrid([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 0, 4], [4, 2, 4, 2]]);
    const t = spawn(tiles, 4);
    assert.deepEqual([t.r, t.c], [2, 2]);
    assert.ok(t.v === 2 || t.v === 4);
  }
  assert.equal(spawn(fromGrid([[2, 4], [4, 2]]), 2), null);
});
test('tổng giá trị được bảo toàn sau mỗi lượt (trộn ngẫu nhiên)', () => {
  for (let k = 0; k < 500; k++) {
    let tiles = []; for (let i = 0; i < 6; i++) spawn(tiles, 4);
    const sum = (ts) => ts.reduce((s, t) => s + t.v, 0);
    const before = sum(tiles);
    const r = move(tiles, 4, ['up', 'down', 'left', 'right'][k % 4]);
    assert.equal(sum(r.tiles), before);
    const pos = new Set(r.tiles.map((t) => t.r * 4 + t.c));
    assert.equal(pos.size, r.tiles.length, 'không có hai ô trùng vị trí');
  }
});
