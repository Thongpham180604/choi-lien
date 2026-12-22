// [w21 d1] luật mới: độ khó/chế độ bổ sung
import test from 'node:test';
import assert from 'node:assert/strict';
import { survivalLimit, blitzDelta, fiftyFifty } from '../games/do-vui/logic.js';
import { hardViolation, grade, speedPoints } from '../games/doan-chu/logic.js';
import { AI, aiAim, gameWon, tourAI, TOUR, W } from '../games/bong-ban/logic.js';
import * as RN from '../games/rot-nuoc/logic.js';
import { bestMove, newGame } from '../games/o-an-quan/logic.js';

test('do-vui: sinh tồn giảm giờ 15→5, nước rút +2/−5, 50/50 bỏ đúng 2 đáp án sai', () => {
  assert.equal(survivalLimit(0), 15); assert.equal(survivalLimit(4), 13); assert.equal(survivalLimit(100), 5);
  assert.equal(blitzDelta(true), 2); assert.equal(blitzDelta(false), -5);
  const q = { a: ['a', 'b', 'c', 'd'], c: 2 };
  for (let k = 0; k < 20; k++) { const h = fiftyFifty(q); assert.equal(h.length, 2); assert.ok(!h.includes(2)); assert.notEqual(h[0], h[1]); }
});

test('doan-chu: chế độ khó bắt buộc dùng gợi ý', () => {
  const rows = [{ guess: 'crane', res: grade('crane', 'cabin') }]; // c xanh, a vàng, n vàng
  assert.deepEqual(hardViolation('bxxxx', rows), { pos: 0, ch: 'c' });
  assert.deepEqual(hardViolation('cxxxx', rows).pos, -1);
  assert.equal(hardViolation('cabin', rows), null);
  assert.equal(hardViolation('canal', rows), null);
  assert.ok(speedPoints(1, true) > speedPoints(6, false));
});

test('bong-ban: mức máy tăng dần, máy khó nhắm ra xa người chơi', () => {
  assert.ok(AI.easy.max < AI.normal.max && AI.normal.max < AI.hard.max && AI.hard.max < AI.pro.max);
  assert.ok(AI.hard.aim > AI.normal.aim);
  assert.equal(TOUR.length, 5); assert.equal(tourAI(4), AI.pro);
  assert.equal(gameWon(7, 5, 7), true); assert.equal(gameWon(7, 6, 7), false);
  // bóng đi thẳng lên, người chơi đứng sát mép trái → máy (aim=1) phải đặt vợt lệch để bóng không về phía trái
  let far = 0;
  for (let k = 0; k < 10; k++) { const x = aiAim(W / 2, 300, 0, -400, 20, 1, () => 0); if (Math.abs(x - W / 2) > 5) far++; }
  assert.equal(far, 10);
  assert.equal(aiAim(W / 2, 300, 0, -400, 20, 0), W / 2);
});

test('rot-nuoc: màn đặc biệt + giải được', () => {
  assert.equal(RN.levelKind(5).hidden, false);
  assert.equal(RN.levelKind(14).hidden, true);
  assert.equal(RN.levelKind(24).oneEmpty, true);
  assert.equal(RN.levelKind(10).undo, Infinity); assert.equal(RN.levelKind(30).undo, 5);
  for (const lv of [24, 29, 34]) { const s = RN.makeLevel(lv); assert.ok(s); assert.ok(RN.solve(s)); }
  assert.equal(RN.reveal([1, 2, 3], 3), 2); assert.equal(RN.reveal([1], 3), 0);
});

test('o-an-quan: mức khó vẫn trả nước đi hợp lệ', () => {
  const s = newGame(); const m = bestMove(s, 'hard'); assert.ok(m && m.i >= 1 && m.i <= 5);
});
