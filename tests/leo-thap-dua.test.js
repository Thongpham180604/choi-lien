import test from 'node:test';
import assert from 'node:assert/strict';
import { newRound, step, result, ai, ARENAS } from '../games/leo-thap-dua/logic.js';

const fx = new Proxy({}, { get: () => () => {} });
function solo(arena, diff, secs) { // một máy leo một mình (người kia đứng ngoài cuộc)
  const S = newRound({ cfg: { arena, opt: {} }, round: 1, seed: 1 }); let prev = {};
  for (let t = 0; t < secs * 60; t++) { S.lava = 1e9; S.p[1].dead = true; S.result = -1; const q = ai(S, 0, diff, 1 / 60); const o = { x: q.x, a: q.a, ap: q.a && !prev.a }; prev = o; step(S, [o, {}], 1 / 60, fx); }
  return S;
}
test('máy Khó leo tới đỉnh mọi tháp trong 75 giây', () => {
  ARENAS.forEach((a, i) => { const S = solo(i, 2, 75); assert.ok(S.p[0].best >= -S.top - 60, a.id + ' best ' + Math.round(S.p[0].best) + ' / ' + -S.top); });
});
test('hiệp đấu luôn kết thúc', () => {
  for (let i = 0; i < 6; i++) { const S = newRound({ cfg: { arena: i, opt: {} }, round: 1, seed: i }); const prev = [{}, {}]; for (let t = 0; t < 180 * 60 && result(S) === -1; t++) step(S, [0, 1].map((k) => { const q = ai(S, k, 1, 1 / 60); const o = { x: q.x, a: q.a, b: q.b, ap: q.a && !prev[k].a, bp: q.b && !prev[k].b }; prev[k] = o; return o; }), 1 / 60, fx); assert.notEqual(result(S), -1); }
});
