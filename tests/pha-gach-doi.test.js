import test from 'node:test';
import assert from 'node:assert/strict';
import { newRound, step, result, ai, ARENAS, predictY } from '../games/pha-gach-doi/logic.js';

const fx = new Proxy({}, { get: () => () => {} });
function play(arena, d0, d1, seed, secs = 300) {
  const S = newRound({ cfg: { arena, opt: { goals: 3, items: 1 } }, round: 1, seed }); const prev = [{}, {}];
  for (let t = 0; t < secs * 60 && result(S) === -1; t++) {
    const inp = [0, 1].map((i) => { const r = ai(S, i, i ? d1 : d0, 1 / 60); const o = { y: r.y, a: r.a, ap: r.a && !prev[i].a }; prev[i] = o; return o; });
    step(S, inp, 1 / 60, fx);
  }
  return S;
}
test('mọi đấu trường: hiệp máy–máy kết thúc', () => {
  ARENAS.forEach((a, i) => { const S = play(i, 1, 1, 9 + i); assert.notEqual(result(S), -1, a.id + ' ' + S.goals); });
});
test('máy Siêu khó thắng máy Dễ phần lớn', () => {
  let w = 0; for (let s = 0; s < 8; s++) if (result(play(s % 3, 3, 0, 70 + s)) === 0) w++;
  assert.ok(w >= 6, 'w=' + w);
});
test('dự đoán điểm bóng tới có tính bật tường', () => {
  const y = predictY({ x: 800, y: 450, vx: -500, vy: 500 }, 70);
  assert.ok(y > 40 && y < 860);
});
