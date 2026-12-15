import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, beats, combos, aiChoose, deal, newRound, play, pass, over } from '../games/tien-len/logic.js';

// lá = hạng*4 + chất; hạng 0 = '3', 12 = '2'; chất 0 ♠ … 3 ♥
const c = (r, s) => r * 4 + s;
test('nhận dạng bộ bài', () => {
  assert.equal(classify([c(0, 0)]).type, 'single');
  assert.equal(classify([c(5, 0), c(5, 3)]).type, 'pair');
  assert.equal(classify([c(2, 0), c(3, 1), c(4, 2)]).type, 'seq');
  assert.equal(classify([c(10, 0), c(11, 1), c(12, 2)]), null, 'sảnh không được có heo');
  assert.equal(classify([c(1, 0), c(1, 1), c(2, 0), c(2, 1), c(3, 0), c(3, 1)]).type, 'dseq');
  assert.equal(classify([c(7, 0), c(7, 1), c(7, 2), c(7, 3)]).type, 'quad');
  assert.equal(classify([c(1, 0), c(3, 0)]), null);
});
test('so bộ và chặt heo', () => {
  const two = classify([c(12, 0)]), pairTwo = classify([c(12, 0), c(12, 1)]);
  const d3 = classify([c(1, 0), c(1, 1), c(2, 0), c(2, 1), c(3, 0), c(3, 1)]);
  const d4 = classify([c(1, 0), c(1, 1), c(2, 0), c(2, 1), c(3, 0), c(3, 1), c(4, 0), c(4, 1)]);
  const quad = classify([c(0, 0), c(0, 1), c(0, 2), c(0, 3)]);
  assert.ok(beats(classify([c(5, 3)]), classify([c(5, 2)])), 'cùng số so chất');
  assert.ok(!beats(classify([c(5, 0)]), classify([c(5, 2)])));
  assert.ok(beats(d3, two) && beats(quad, two) && beats(d4, two));
  assert.ok(!beats(d3, pairTwo) && beats(quad, pairTwo) && beats(d4, pairTwo));
  assert.ok(beats(quad, d3) && beats(d4, quad) && !beats(quad, d4));
  assert.ok(!beats(d3, classify([c(11, 3)])), 'đôi thông không chặt lá thường');
  assert.ok(!beats(classify([c(2, 0), c(3, 1), c(4, 2), c(5, 0)]), classify([c(2, 0), c(3, 1), c(4, 2)])), 'sảnh phải cùng độ dài');
});
test('liệt kê bộ đủ loại', () => {
  const h = [c(0, 0), c(1, 0), c(1, 2), c(2, 0), c(2, 1), c(3, 2), c(3, 3), c(12, 3)];
  const types = new Set(combos(h).map((x) => x.c.type));
  for (const t of ['single', 'pair', 'seq', 'dseq']) assert.ok(types.has(t), t);
});
test('máy luôn đánh hợp lệ – 400 ván tự chơi đều kết thúc', () => {
  for (let g = 0; g < 400; g++) {
    const hands = deal();
    const st = newRound(hands, hands.findIndex((h) => h.includes(0)), 0);
    let n = 0;
    while (!over(st) && n++ < 3000) {
      const p = st.turn;
      const pick = aiChoose(st.hands[p], { last: st.last, mustHave: st.first ?? undefined, minOpp: 5 });
      if (pick) assert.ok(play(st, p, pick)); else assert.ok(pass(st, p));
    }
    assert.ok(over(st));
    assert.equal(new Set(st.out).size, 4);
  }
});
test('không được bỏ lượt khi đang được đánh tự do; ván đầu phải có 3♠', () => {
  const hands = deal(() => 0.3);
  const p = hands.findIndex((h) => h.includes(0));
  const st = newRound(hands, p, 0);
  assert.equal(pass(st, p), false);
  const other = hands[p].find((x) => x !== 0);
  assert.equal(play(st, p, [other]), false);
  assert.equal(play(st, p, [0]), true);
});
