import test from 'node:test';
import assert from 'node:assert/strict';
import { newRound, step, result, ai, ARENAS } from '../games/rong-dop-ngoc/logic.js';

const fx = new Proxy({}, { get: () => () => {} });
function play(arena, diffs, round) {
  const m = { cfg: { arena, opt: {} }, round, seed: 5 + round }; const S = newRound(m); const prev = [{}, {}, {}, {}];
  for (let t = 0; t < 60 * 60 && result(S) === -1; t++) { const inp = [0, 1, 2, 3].map((i) => { const r = ai(S, i, diffs[i], 1 / 60); const o = { x: r.x, y: r.y, a: r.a, ap: r.a && !prev[i].a }; prev[i] = o; return o; }); step(S, inp, 1 / 60, fx); }
  return S;
}
test('mọi đấu trường: hiệp kết thúc, có người ghi điểm', () => {
  ARENAS.forEach((a, i) => { const S = play(i, [2, 2, 2, 2], 1); assert.notEqual(result(S), -1, a.id); assert.ok(S.score.some((v) => v > 0), a.id); });
});
test('rồng Siêu khó ăn nhiều hơn rồng Dễ', () => {
  let hi = 0, lo = 0; for (let r = 1; r <= 8; r++) { const S = play(r % 6, [3, 0, 0, 0], r); hi += S.score[0]; lo += (S.score[1] + S.score[2] + S.score[3]) / 3; }
  assert.ok(hi > lo * 1.3, hi + ' vs ' + lo);
});
test('đớp trúng cầu gai thì bị choáng', () => {
  const S = newRound({ cfg: { arena: 0, opt: {} }, round: 1, seed: 1 }); S.left = 0; S.pearls = [{ x: 500, y: 700, vx: 0, vy: 0, k: 'urchin', t: 0 }];
  for (let k = 0; k < 20; k++) step(S, [{ ap: k === 0 }, {}, {}, {}], 1 / 60, fx);
  assert.ok(S.d[0].stun > 0);
});
