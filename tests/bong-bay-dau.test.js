import test from 'node:test';
import assert from 'node:assert/strict';
import { newRound, step, result, ai, ARENAS } from '../games/bong-bay-dau/logic.js';

const fx = new Proxy({}, { get: () => () => {} });
function play(arena, d0, d1, seed) {
  const m = { cfg: { arena, opt: { bal: 2, items: 1 } }, round: 1, seed };
  const S = newRound(m); const inp = [{}, {}];
  for (let t = 0; t < 70 * 60 && result(S) === -1; t++) {
    for (const i of [0, 1]) { const r = ai(S, i, i ? d1 : d0, 1 / 60); inp[i] = { x: r.x, y: 0, a: r.a, ap: r.a && !inp[i].a }; }
    step(S, inp, 1 / 60, fx);
  }
  return S;
}
test('mọi đấu trường: hiệp đấu máy–máy luôn kết thúc trong thời gian', () => {
  ARENAS.forEach((a, i) => { const S = play(i, 2, 2, 11 + i); assert.notEqual(result(S), -1, a.id); });
});
test('máy Siêu khó thắng máy Dễ phần lớn số hiệp', () => {
  let w = 0, n = 0; for (let s = 0; s < 16; s++) { const r = result(play(s % 3, 3, 0, 100 + s)); if (r !== 2) { n++; if (r === 0) w++; } }
  assert.ok(w > n * 0.6, w + '/' + n);
});
test('bóng bay bị chọc khi bị đáp từ trên xuống', () => {
  const S = newRound({ cfg: { arena: 0, opt: {} }, round: 1, seed: 1 });
  const [a, b] = S.p; b.x = 800; b.y = 600; b.vx = b.vy = 0; a.x = 800; a.y = 600 - 74 - 40; a.vy = 300;
  step(S, [{}, {}], 1 / 60, fx);
  assert.equal(b.bal, 1); assert.ok(a.vy < 0);
});
