import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, perft, legalMoves, inCheck, result, makeMove, bestMove, toFen } from '../games/co-tuong/logic.js';

const has = (s, from, to) => legalMoves(s).some((m) => m.from === from && m.to === to);
const sq = (r, c) => r * 9 + c;

test('perft từ thế cờ đầu khớp giá trị chuẩn', () => {
  const s = parse();
  assert.equal(perft(s, 1), 44);
  assert.equal(perft(s, 2), 1920);
  assert.equal(perft(s, 3), 79666);
  assert.equal(toFen(s), parse().board && toFen(parse()));
});
test('mã bị cản chân, tượng bị cản mắt', () => {
  // Mã đỏ ở (9,1), quân cản ở (8,1) → không đi được (7,0)/(7,2)
  let s = parse('4k4/9/9/9/9/9/9/9/1P7/1N1K5 w');
  assert.ok(!has(s, sq(9, 1), sq(7, 0)) && !has(s, sq(9, 1), sq(7, 2)));
  assert.ok(has(s, sq(9, 1), sq(8, 3)));
  s = parse('4k4/9/9/9/9/9/9/9/3P5/2B2K3 w');
  assert.ok(!has(s, sq(9, 2), sq(7, 4)));
  assert.ok(has(s, sq(9, 2), sq(7, 0)));
  // tượng không qua sông
  s = parse('4k4/9/9/9/9/2B6/9/9/9/4K4 w');
  assert.ok(!has(s, sq(5, 2), sq(3, 0)) && !has(s, sq(5, 2), sq(3, 4)));
});
test('pháo ăn qua đúng một ngòi', () => {
  const s = parse('4k4/9/9/9/9/9/4r4/4p4/4C4/3K5 w');
  assert.ok(!has(s, sq(8, 4), sq(7, 4)));
  assert.ok(has(s, sq(8, 4), sq(6, 4)));
});
test('tướng không được đối mặt', () => {
  const s = parse('4k4/9/9/9/9/9/9/9/9/3K5 w');
  assert.ok(!has(s, sq(9, 3), sq(9, 4)));
  assert.ok(inCheck(parse('4k4/9/9/9/9/9/9/9/9/4K4 w').board, 'w'));
});
test('tốt chỉ đi ngang sau khi qua sông', () => {
  let s = parse('3k5/9/9/9/9/9/4P4/9/9/5K3 w');
  assert.ok(!has(s, sq(6, 4), sq(6, 3)));
  s = parse('3k5/9/9/9/4P4/9/9/9/9/5K3 w');
  assert.ok(has(s, sq(4, 4), sq(4, 3)) && !has(s, sq(4, 4), sq(5, 4)));
});
test('chiếu bí được nhận ra và máy tìm được nước chiếu bí', () => {
  // Hai xe chiếu bí
  const s = parse('3k5/R8/9/9/9/9/9/9/9/4K3R w');
  const mv = bestMove(s, 'medium', () => 0.5);
  makeMove(s, mv);
  assert.equal(result(s).winner, 'w');
  assert.equal(result(parse('3k5/R8/9/9/9/9/9/9/9/4K3R w')), null);
  assert.deepEqual(result(parse('R2k5/4R4/9/9/9/9/9/9/9/4K4 b')), { winner: 'w', reason: 'checkmate' });
});
test('máy luôn trả nước hợp lệ ở mọi mức', () => {
  const s = parse();
  for (const lv of ['easy', 'medium']) { const m = bestMove(s, lv); assert.ok(has(s, m.from, m.to)); }
});
