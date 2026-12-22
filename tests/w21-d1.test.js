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

import * as XK from '../games/xep-khoi/logic.js';
import * as GK from '../games/ghep-keo/logic.js';
test('xep-khoi: bom xuất hiện mỗi 5 khối, đếm lùi, gỡ khi xóa hàng, nổ ở 0', () => {
  const s = XK.newGame(() => 0.3); s.bombs = {};
  s.placed = 5; let r = XK.bombStep(s, () => 0); assert.ok(r.spawned >= 0); const i = r.spawned; assert.equal(s.grid[i], XK.BOMB); assert.equal(s.bombs[i], 9);
  s.placed = 6; XK.bombStep(s, () => 0); assert.equal(s.bombs[i], 8);
  s.grid[i] = 0; s.placed = 7; const sc = s.score; r = XK.bombStep(s, () => 0); assert.equal(r.defused, 1); assert.equal(s.score, sc + 50); assert.equal(s.bombs[i], undefined);
  s.grid[3] = XK.BOMB; s.bombs[3] = 1; s.placed = 8; r = XK.bombStep(s, () => 0); assert.equal(r.exploded, true); assert.equal(s.over, true);
});
test('ghep-keo: màn nhiệm vụ', () => {
  assert.ok(GK.level(1).collect && GK.level(1).collect.length === 2 && GK.level(1).collect[0].t !== GK.level(1).collect[1].t);
  assert.ok(GK.level(2).ice && GK.iceLeft(GK.level(2).ice) === 16);
  assert.ok(GK.iceLeft(GK.level(17).ice) > GK.iceLeft(GK.level(2).ice));
  for (let n = 0; n < 40; n++) { const L = GK.level(n); assert.ok(L.target > 0 && L.moves >= 14); if (L.collect) assert.notEqual(L.collect[0].t, L.collect[1].t); }
  assert.ok(!GK.level(0).ice && !GK.level(0).collect && !GK.level(3).ice);
});

import * as TL from '../games/tien-len/logic.js';
test('tien-len: ước lượng số lượt hết bài + máy Khó chọn nước hợp lệ', () => {
  const c = (r, s = 0) => r * 4 + s;
  assert.equal(TL.parts([c(0), c(1), c(2)]), 1);           // 3-4-5 là một sảnh
  assert.equal(TL.parts([c(0), c(0, 1), c(5)]), 2);          // đôi 3 + lẻ 8
  assert.equal(TL.parts([c(12)]), 0.5);                      // heo tính nửa
  for (let k = 0; k < 30; k++) { const h = TL.deal()[0]; const m = TL.aiChoose(h, { level: 'expert' }); assert.ok(m && TL.classify(m)); }
});
