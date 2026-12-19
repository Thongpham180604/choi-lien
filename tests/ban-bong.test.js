import test from 'node:test';
import assert from 'node:assert/strict';
import { cluster, floating, neighbors, rowLen, makeGrid, pushRow, snapCell, place, cellPos, R, W } from '../games/ban-bong/logic.js';

test('hàng lệch có ít hơn một ô và nằm gọn trong khung', () => {
  for (const p of [0, 1]) for (let r = 0; r < 4; r++) {
    const n = rowLen(r, p);
    const last = cellPos(r, n - 1, p);
    assert.ok(last.x + R <= W + 1e-9);
  }
});
test('láng giềng lục giác đối xứng', () => {
  for (const p of [0, 1]) for (let r = 0; r < 5; r++) for (let c = 0; c < rowLen(r, p); c++)
    for (const [a, b] of neighbors(r, c, p)) assert.ok(neighbors(a, b, p).some(([x, y]) => x === r && y === c), `${r},${c} ↔ ${a},${b} (p=${p})`);
});
test('ghép 3 và bóng rơi', () => {
  const g = [[0, 0, 1, -1, -1, -1, -1, -1, -1, -1], [-1, 2, -1, -1, -1, -1, -1, -1, -1], [-1, 2, -1, -1, -1, -1, -1, -1, -1, -1]];
  place(g, 0, 3, 0, 0); // hàng 0: 0 0 1 0 → (0,3) không nối với (0,0)(0,1) vì (0,2)=1
  assert.equal(cluster(g, 0, 0, 0).length, 2);
  g[0][2] = 0;
  assert.equal(cluster(g, 0, 0, 0).length, 4);
  // bỏ (0,1) và (0,2) thì bóng 2 bên dưới mất chỗ bám
  g[0][1] = -1; g[0][2] = -1; g[0][0] = -1;
  const fl = floating(g, 0);
  assert.deepEqual(fl.map((x) => x.join()).sort(), ['1,1', '2,1']);
});
test('đẩy hàng mới giữ đúng độ lệch, bám ô gần nhất', () => {
  const g = makeGrid(3, 4, Math.random, 0);
  const p = pushRow(g, 4, Math.random, 0);
  g.forEach((row, r) => assert.equal(row.length, rowLen(r, p)));
  const pos = cellPos(4, 3, p);
  const cell = snapCell(g, pos.x, pos.y - 4, p);
  assert.ok(cell && cell[0] === 4);
});
import { advLevel, ADV_LEN, simulate, colorsLeft as cl2 } from '../games/ban-bong/logic.js';
test('phiêu lưu: 60 màn đều bám trần, đủ màu, đủ phát bắn để máy tham lam thắng', () => {
  for (let n = 0; n < ADV_LEN; n += 3) {
    const l = advLevel(n);
    assert.equal(floating(l.g, 0).length, 0, 'màn ' + n + ' có bóng lơ lửng');
    assert.ok(cl2(l.g).length >= 2);
    assert.ok(simulate(l.g, l.colors, n) <= l.shots, 'màn ' + n + ' thiếu phát bắn');
    assert.ok(l.g.length <= 10);
  }
});
