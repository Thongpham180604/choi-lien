import test from 'node:test';
import assert from 'node:assert/strict';
import { newRound, step, result, ai, ARENAS } from '../games/bi-lat-doi/logic.js';

const fx = new Proxy({}, { get: () => () => {} });
function play(arena, d0, d1, seed, secs = 400) {
  const S = newRound({ cfg: { arena, opt: { goals: 3, items: 1 } }, round: 1, seed });
  for (let t = 0; t < secs * 60 && result(S) === -1; t++) step(S, [ai(S, 0, d0, 1 / 60), ai(S, 1, d1, 1 / 60)], 1 / 60, fx);
  return S;
}
test('mọi bàn: hiệp máy–máy kết thúc, bi không thoát khỏi bàn', () => {
  ARENAS.forEach((a, i) => { const S = play(i, 1, 1, 5 + i); assert.notEqual(result(S), -1, a.id + ' ' + S.goals); for (const b of S.balls) assert.ok(b.y > 20 && b.y < 880, a.id); });
});
test('máy Siêu khó thắng máy Dễ phần lớn', () => {
  let w = 0; for (let s = 0; s < 10; s++) if (result(play(s % 2 ? 0 : 3, 3, 0, 50 + s)) === 0) w++;
  assert.ok(w >= 7, 'w=' + w);
});
test('không chạm cánh thì bi lọt khung', () => {
  const S = newRound({ cfg: { arena: 0, opt: {} }, round: 1, seed: 3 });
  for (let t = 0; t < 60 * 60 && S.goals[0] + S.goals[1] === 0; t++) step(S, [{}, {}], 1 / 60, fx);
  assert.equal(S.goals[0] + S.goals[1], 1);
});
