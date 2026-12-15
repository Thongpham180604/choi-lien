import test from 'node:test';
import assert from 'node:assert/strict';
import { W, H, KINDS, bag, emptyBoard, fits, spawnPiece, tryMove, tryRotate, dropDistance, lock, gravity, cells } from '../games/xep-gach/logic.js';

test('túi 7 khối có đủ 7 loại', () => { for (let k = 0; k < 50; k++) assert.deepEqual(bag().sort(), KINDS.slice().sort()); });
test('mỗi khối có 4 ô ở mọi trạng thái xoay', () => {
  for (const k of KINDS) for (let r = 0; r < 4; r++) assert.equal(new Set(cells({ k, r, x: 0, y: 0 }).map((c) => c.join())).size, 4);
});
test('không đi xuyên tường', () => {
  const b = emptyBoard(); let p = spawnPiece('I');
  for (let i = 0; i < 20; i++) { const n = tryMove(b, p, -1, 0); if (n) p = n; }
  assert.ok(cells(p).every(([x]) => x >= 0));
  assert.equal(tryMove(b, p, -1, 0), null);
});
test('xoay sát tường được nhờ đá tường', () => {
  const b = emptyBoard(); let p = { k: 'I', r: 1, x: -2, y: 5 };
  assert.ok(fits(b, p));
  assert.ok(tryRotate(b, p, 1));
});
test('xóa hàng đầy và dồn hàng xuống', () => {
  const b = emptyBoard();
  for (let x = 0; x < W; x++) if (x < 6) b[H - 1][x] = 'O';
  b[H - 2][0] = 'T';
  const p = { k: 'I', r: 0, x: 6, y: H - 2 }; // nằm ngang ở hàng cuối, ô x=6..9
  const res = lock(b, p);
  assert.equal(res.lines, 1);
  assert.equal(b[H - 1][0], 'T');
  assert.equal(b[H - 1].filter(Boolean).length, 1);
});
test('thả thẳng rơi tới đáy; tốc độ rơi nhanh dần theo cấp', () => {
  const b = emptyBoard(); const p = spawnPiece('O');
  assert.equal(dropDistance(b, p), H - 2);
  assert.ok(gravity(1) > gravity(5) && gravity(5) > gravity(10) && gravity(20) >= 0.05);
});
