import test from 'node:test';
import assert from 'node:assert/strict';
import { N, SHAPES, emptyGrid, canPlace, fullLines, place, newGame, lineScore, fitsAnywhere, shapeSize } from '../games/xep-khoi/logic.js';

function rng(seed) { return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); }
const idx = (rows) => SHAPES.findIndex(([c]) => JSON.stringify(c) === JSON.stringify(rows));
const H5 = idx([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]);

test('mọi khối hợp lệ, nằm trong 5×5', () => {
  assert.ok(H5 >= 0);
  for (let k = 0; k < SHAPES.length; k++) { const { w, h } = shapeSize(k); assert.ok(w <= 5 && h <= 5); assert.ok(fitsAnywhere(emptyGrid(), k)); }
});
test('không đặt chồng hoặc ra ngoài bàn', () => {
  const g = emptyGrid(); g[0] = 1;
  assert.equal(canPlace(g, H5, 0, 0), false);
  assert.equal(canPlace(g, H5, 6, 0), false);
  assert.equal(canPlace(g, H5, 5, 0), true);
  assert.equal(canPlace(g, H5, -1, 3), false);
});
test('lấp đầy hàng và cột cùng lúc thì xóa cả hai, tính điểm 2 đường', () => {
  const s = newGame(rng(1));
  for (let x = 0; x < 5; x++) s.grid[x] = 1; // hàng 0 thiếu 5..9
  for (let y = 1; y < N; y++) s.grid[y * N + 5] = 1; // cột 5 thiếu ô (5,0)
  s.tray = [H5, H5, H5];
  const r = place(s, 0, 5, 0, rng(2));
  assert.deepEqual(r.rows, [0]); assert.deepEqual(r.cols, [5]);
  assert.equal(r.lines, 2);
  assert.equal(r.perfect, true); // mọi ô đã đặt đều nằm trên 2 đường vừa xóa
  assert.equal(r.gain, 5 + lineScore(2, 1) + 300);
  assert.ok(s.grid.every((v) => !v));
  assert.equal(fullLines(s.grid).rows.length, 0);
});
test('chuỗi xóa liên tiếp nhân điểm, tối đa ×5', () => {
  assert.equal(lineScore(1, 1), 10);
  assert.equal(lineScore(2, 1), 30);
  assert.equal(lineScore(1, 3), 20);
  assert.equal(lineScore(1, 99), 50);
});
test('đặt hết 3 khối thì được chia 3 khối mới; hết chỗ thì kết thúc', () => {
  const s = newGame(rng(3)); s.tray = [0, null, null];
  place(s, 0, 0, 0, rng(4));
  assert.equal(s.tray.filter((t) => t != null).length, 3);
  const t = newGame(rng(5)); t.grid = Array.from({ length: 100 }, (_, i) => ((i % N) + ((i / N) | 0)) % 3 === 0 ? 0 : 1); t.tray = [0, H5, null];
  place(t, 0, 0, 0, rng(6));
  assert.equal(t.over, true);
});
test('chơi tự động 100 ván: luôn kết thúc, không ô nào ngoài bàn', () => {
  const r = rng(9);
  for (let g = 0; g < 100; g++) {
    const s = newGame(r); let n = 0;
    while (!s.over && n++ < 3000) {
      let ok = false;
      for (let sl = 0; sl < 3 && !ok; sl++) { const k = s.tray[sl]; if (k == null) continue; for (let i = 0; i < 100 && !ok; i++) if (canPlace(s.grid, k, i % N, (i / N) | 0)) ok = !!place(s, sl, i % N, (i / N) | 0, r); }
      if (!ok) break;
    }
    assert.ok(s.over);
    assert.equal(s.grid.length, 100);
  }
});
import { advGame, ADV_LEN, gemsLeft, GEM, STONE } from '../games/xep-khoi/logic.js';
test('phiêu lưu xếp khối: 40 màn có ngọc, không có hàng đầy sẵn, đặt được khối đầu', () => {
  for (let n = 0; n < ADV_LEN; n++) {
    const s = advGame(n, () => 0.3);
    assert.ok(s.gems >= 3 && gemsLeft(s.grid) === s.gems);
    const { rows, cols } = fullLines(s.grid); assert.equal(rows.length + cols.length, 0);
    assert.ok(s.tray.some((k) => fitsAnywhere(s.grid, k)), 'màn ' + n);
  }
  // xóa hàng chứa ngọc thì ngọc biến mất
  const s = advGame(0, () => 0); const gi = s.grid.indexOf(GEM), y = Math.floor(gi / 10);
  for (let x = 0; x < 10; x++) if (!s.grid[y * 10 + x]) s.grid[y * 10 + x] = 1;
  s.grid[y * 10 + (gi % 10 === 0 ? 1 : 0)] = 0; s.tray = [0, null, null];
  const before = gemsLeft(s.grid); assert.deepEqual(SHAPES[0][0], [[0, 0]]);
  assert.ok(place(s, 0, gi % 10 === 0 ? 1 : 0, y)); assert.ok(gemsLeft(s.grid) < before);
  assert.ok(STONE !== GEM);
});
