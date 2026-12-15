import test from 'node:test';
import assert from 'node:assert/strict';
import { N, emptyBoard, winLine, bestMove, isFull } from '../games/co-caro/logic.js';
const at = (x, y) => y * N + x;

test('5 quân liên tiếp ngang / dọc / chéo là thắng', () => {
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const b = emptyBoard();
    for (let k = 0; k < 5; k++) b[at(5 + dx * k, 7 + dy * k)] = 1;
    assert.ok(winLine(b, at(5 + dx * 2, 7 + dy * 2)), `hướng ${dx},${dy}`);
  }
});
test('4 quân chưa thắng; 6 quân vẫn thắng; khác màu không tính', () => {
  const b = emptyBoard();
  for (let k = 0; k < 4; k++) b[at(k, 0)] = 1;
  assert.equal(winLine(b, at(0, 0)), null);
  b[at(4, 0)] = 2; assert.equal(winLine(b, at(3, 0)), null);
  const c = emptyBoard(); for (let k = 0; k < 6; k++) c[at(k, 3)] = 2;
  assert.equal(winLine(c, at(2, 3)).length, 6);
});
test('không thắng khi hàng chạm mép rồi vòng sang dòng khác', () => {
  const b = emptyBoard();
  [at(12, 0), at(13, 0), at(14, 0), at(0, 1), at(1, 1)].forEach((i) => { b[i] = 1; });
  assert.equal(winLine(b, at(14, 0)), null);
});
test('máy (mọi mức) luôn đi nước thắng ngay khi có', () => {
  for (const lv of ['easy', 'medium', 'hard']) {
    const b = emptyBoard();
    for (let k = 0; k < 4; k++) b[at(3 + k, 5)] = 2;
    b[at(2, 5)] = 1; b[at(3, 6)] = 1; b[at(4, 6)] = 1;
    assert.equal(bestMove(b, 2, lv), at(7, 5), lv);
  }
});
test('máy mức Vừa/Khó luôn chặn hàng 4 của người chơi', () => {
  for (const lv of ['medium', 'hard']) for (let t = 0; t < 20; t++) {
    const b = emptyBoard();
    for (let k = 0; k < 4; k++) b[at(4, 3 + k)] = 1;
    b[at(4, 2)] = 2; b[at(8, 8)] = 2; b[at(9, 9)] = 2;
    assert.equal(bestMove(b, 2, lv), at(4, 7), lv);
  }
});
test('máy Khó suy nghĩ dưới 2 giây và chỉ đi vào ô trống', () => {
  const b = emptyBoard(); let p = 1;
  for (let k = 0; k < 40; k++) {
    const t = Date.now(); const m = bestMove(b, p, 'hard');
    assert.ok(Date.now() - t < 2000); assert.equal(b[m], 0);
    b[m] = p; if (winLine(b, m)) break; p = 3 - p;
  }
  assert.equal(isFull(emptyBoard()), false);
});
test('mức Dễ có thể thắng được: người chơi tham lam thắng phần lớn ván', () => {
  let wins = 0;
  for (let g = 0; g < 20; g++) {
    const b = emptyBoard(); let p = 1;
    for (let k = 0; k < 225; k++) {
      const m = bestMove(b, p, p === 1 ? 'medium' : 'easy');
      b[m] = p; if (winLine(b, m)) { if (p === 1) wins++; break; } p = 3 - p;
    }
  }
  assert.ok(wins >= 14, `thắng ${wins}/20`);
});
