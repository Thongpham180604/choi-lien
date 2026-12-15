import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, clone, play, legalMoves, bestMove, winner, refill, value } from '../games/o-an-quan/logic.js';

const total = (s) => s.cells.reduce((a, b) => a + b, 0) + (s.big[0] ? 10 : 0) + (s.big[6] ? 10 : 0) + s.score.a + s.score.b;
function rng(seed) { return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); }

test('bàn mới: 10 ô dân 5 viên, 2 quan, tổng 70 điểm', () => {
  const s = newGame();
  assert.equal(total(s), 70);
  assert.equal(legalMoves(s).length, 10);
  assert.equal(value(s, 0), 10);
});
test('gặp ô trống thì ăn ô kế tiếp, xen kẽ trống thì ăn liên tiếp (cả quan)', () => {
  const u = newGame(); u.cells = [0, 1, 0, 0, 7, 0, 0, 5, 5, 5, 5, 5];
  const before = total(u);
  const { log } = play(u, { i: 1, d: 1 }); // rơi ô 2, ô 3 trống → ăn ô 4 (7), ô 5 trống → ăn quan phải (10)
  assert.equal(u.score.a, 17);
  assert.equal(u.cells[4], 0);
  assert.equal(u.big[6], false);
  assert.ok(log.some((e) => e.t === 'cap' && e.i === 6 && e.quan));
  assert.equal(total(u), before);
  assert.equal(u.turn, 'b');
});
test('ăn quan tính 10 điểm + dân trong ô quan', () => {
  const u = newGame(); u.cells = [3, 0, 0, 1, 0, 0, 4, 5, 5, 5, 5, 5];
  play(u, { i: 3, d: 1 });
  assert.equal(u.score.a, 14);
  assert.equal(u.big[6], false);
});
test('rải xong mà ô kế là ô quan thì dừng, không ăn', () => {
  const u = newGame(); u.cells = [0, 0, 0, 0, 1, 0, 0, 5, 5, 5, 5, 5];
  play(u, { i: 4, d: 1 }); // rơi ô 5, ô kế là quan → mất lượt
  assert.equal(u.score.a, 0);
  assert.equal(u.cells[5], 1);
  assert.equal(u.turn, 'b');
});
test('ô kế có dân thì bốc lên rải tiếp, bảo toàn số dân', () => {
  const u = newGame(); u.cells = [0, 0, 1, 0, 2, 0, 0, 5, 5, 5, 5, 5];
  const before = total(u);
  const { log } = play(u, { i: 2, d: 1 });
  assert.ok(log.filter((e) => e.t === 'pick').length >= 2);
  assert.equal(total(u), before);
});
test('hết dân bên mình thì rải lại từ điểm đã ăn (thiếu thì vay)', () => {
  const s = newGame(); s.cells = [0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 5]; s.score = { a: 2, b: 8 };
  assert.ok(refill(s, 'a'));
  assert.deepEqual(s.cells.slice(1, 6), [1, 1, 1, 1, 1]);
  assert.equal(s.score.a, 0); assert.equal(s.score.b, 5); assert.equal(s.debt.a, 3);
  assert.equal(refill(s, 'a'), false);
});
test('tự chơi ngẫu nhiên: luôn bảo toàn tổng 70 và kết thúc', () => {
  const r = rng(7);
  for (let g = 0; g < 300; g++) {
    const s = newGame(); let n = 0;
    while (!s.over && n++ < 400) {
      const ms = legalMoves(s); if (!ms.length) break;
      play(s, ms[Math.floor(r() * ms.length)]);
      assert.equal(total(s), 70);
    }
    assert.ok(s.over, 'ván ' + g + ' không kết thúc');
  }
});
test('AI khó thắng người chơi ngẫu nhiên', () => {
  const r = rng(11); let wins = 0;
  for (let g = 0; g < 20; g++) {
    const s = newGame(); let n = 0;
    while (!s.over && n++ < 400) {
      const m = s.turn === 'b' ? bestMove(s, 'hard', r) : legalMoves(s)[Math.floor(r() * legalMoves(s).length)];
      if (!m) break; play(s, m);
    }
    if (winner(s) === 'b') wins++;
  }
  assert.ok(wins >= 17, 'thắng ' + wins + '/20');
});
