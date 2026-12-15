import test from 'node:test';
import assert from 'node:assert/strict';
import { deal, flip, hideOpen, won, SIZES } from '../games/lat-the/logic.js';
import { pickQuestions, shuffleAnswers, points } from '../games/do-vui/logic.js';
import { readFileSync } from 'node:fs';

test('bộ thẻ có đủ cặp và chơi tới thắng', () => {
  for (const m of Object.keys(SIZES)) {
    const cards = deal(m); const [c, r] = SIZES[m];
    assert.equal(cards.length, c * r);
    const st = { cards, open: [], moves: 0, matched: 0 };
    const byK = {}; cards.forEach((x, i) => (byK[x.k] = byK[x.k] || []).push(i));
    for (const [a, b] of Object.values(byK)) { assert.equal(flip(st, a), 'first'); assert.equal(flip(st, b), 'match'); }
    assert.ok(won(st)); assert.equal(st.moves, c * r / 2);
  }
});
test('lật sai thì úp lại; không lật được thẻ thứ ba', () => {
  const cards = deal('easy'); const st = { cards, open: [], moves: 0, matched: 0 };
  const a = 0, b = cards.findIndex((x, i) => i > 0 && x.k !== cards[0].k);
  flip(st, a); assert.equal(flip(st, b), 'miss');
  assert.equal(flip(st, 5), 'ignore');
  hideOpen(st); assert.equal(cards[a].up, false);
});
test('đố vui: 10 câu không trùng, đáp án đúng vẫn đúng sau khi trộn', () => {
  const bank = JSON.parse(readFileSync(new URL('../games/do-vui/questions.json', import.meta.url)));
  let total = 0;
  for (const t of Object.values(bank.topics)) { total += t.q.length; for (const q of t.q) { assert.equal(q.a.length, 4); assert.ok(q.e.length > 10); } }
  assert.ok(total >= 75);
  for (let k = 0; k < 100; k++) {
    const qs = pickQuestions(bank, 'all', 10);
    assert.equal(new Set(qs.map((q) => q.id)).size, 10);
  }
  const q = { q: 'x', a: ['đúng', 'b', 'c', 'd'], c: 0 };
  for (let k = 0; k < 50; k++) { const s = shuffleAnswers(q); assert.equal(s.a[s.c], 'đúng'); }
  assert.equal(points(false, 10, 20, 3), 0);
  assert.ok(points(true, 20, 20, 1) > points(true, 0, 20, 1));
});
