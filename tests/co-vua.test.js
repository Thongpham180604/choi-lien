import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, perft, legalMoves, makeMove, result, bestMove, san, sqIndex, toFen } from '../games/co-vua/logic.js';

const mv = (s, a, b, promo) => legalMoves(s).find((m) => m.from === sqIndex(a) && m.to === sqIndex(b) && (!promo || m.promo === promo));

test('perft chuẩn: thế đầu và Kiwipete', () => {
  assert.deepEqual([1, 2, 3].map((d) => perft(parse(), d)), [20, 400, 8902]);
  const k = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
  assert.deepEqual([1, 2, 3].map((d) => perft(parse(k), d)), [48, 2039, 97862]);
  assert.deepEqual([1, 2, 3, 4].map((d) => perft(parse('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'), d)), [14, 191, 2812, 43238]);
  assert.deepEqual([1, 2, 3].map((d) => perft(parse('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1'), d)), [6, 264, 9467]);
  assert.deepEqual([1, 2, 3].map((d) => perft(parse('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8'), d)), [44, 1486, 62379]);
});
test('FEN đi và về giữ nguyên', () => {
  const f = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
  assert.equal(toFen(parse(f)), f);
});
test('nhập thành, bắt tốt qua đường, phong cấp', () => {
  let s = parse('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  makeMove(s, mv(s, 'e1', 'g1'));
  assert.equal(s.board[sqIndex('f1')], 'R'); assert.equal(s.castle, 'kq');
  s = parse('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  const ep = mv(s, 'e5', 'd6'); assert.ok(ep && ep.ep);
  makeMove(s, ep); assert.equal(s.board[sqIndex('d5')], '');
  s = parse('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  makeMove(s, mv(s, 'a7', 'a8', 'N')); assert.equal(s.board[sqIndex('a8')], 'N');
  // không được nhập thành khi đi qua ô bị khống chế
  s = parse('4k3/8/8/8/8/8/5r2/R3K2R w KQ - 0 1');
  assert.ok(!mv(s, 'e1', 'g1')); assert.ok(mv(s, 'e1', 'c1'));
});
test('chiếu hết, hòa pat, không đủ quân, 50 nước, lặp 3 lần', () => {
  let s = parse(); for (const [a, b] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]) makeMove(s, mv(s, a, b));
  assert.deepEqual(result(s), { winner: 'b', reason: 'checkmate' });
  assert.equal(result(parse('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).reason, 'stalemate');
  assert.equal(result(parse('7k/8/6K1/8/8/8/8/5B2 b - - 0 1')).reason, 'material');
  assert.equal(result(parse('7k/8/6K1/8/8/8/8/5R2 b - - 100 80')).reason, 'fifty');
  s = parse('7k/8/6K1/8/8/8/8/5R2 w - - 0 1');
  for (let i = 0; i < 2; i++) for (const [a, b] of [['f1', 'f2'], ['h8', 'g8'], ['f2', 'f1'], ['g8', 'h8']]) makeMove(s, mv(s, a, b));
  assert.equal(result(s).reason, 'repetition');
});
test('ký hiệu SAN', () => {
  const s = parse();
  assert.equal(san(s, mv(s, 'g1', 'f3')), 'Nf3');
  const m = parse('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1');
  assert.equal(san(m, mv(m, 'a1', 'a8')), 'Ra8#');
});
test('máy thấy chiếu hết 1 nước và luôn đi hợp lệ', () => {
  const s = parse('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1');
  const m = bestMove(s, 'medium', () => 0.5);
  makeMove(s, m); assert.equal(result(s).reason, 'checkmate');
  const st = parse();
  for (const lv of ['easy', 'medium']) { const x = bestMove(st, lv); assert.ok(legalMoves(st).some((y) => y.from === x.from && y.to === x.to)); }
});
