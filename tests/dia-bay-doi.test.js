import test from 'node:test';
import assert from 'node:assert/strict';
import { newRound, step, result, ai, ARENAS, TARGET } from '../games/dia-bay-doi/logic.js';

const fx = new Proxy({}, { get: () => () => {} });
function play(arena, d0, d1, round) {
  const m = { cfg: { arena, opt: {} }, round, seed: 3 }; const S = newRound(m); const prev = [{}, {}];
  for (let t = 0; t < 240 * 60 && result(S) === -1; t++) { const inp = [0, 1].map((i) => { const r = ai(S, i, i ? d1 : d0, 1 / 60); const o = { x: r.x, y: r.y, a: r.a, b: r.b, ap: r.a && !prev[i].a, bp: r.b && !prev[i].b }; prev[i] = o; return o; }); step(S, inp, 1 / 60, fx); }
  return S;
}
test('mọi sân: hiệp kết thúc khi có người đạt ' + TARGET + ' điểm', () => {
  ARENAS.forEach((a, i) => { const S = play(i, 2, 2, 1); assert.notEqual(result(S), -1, a.id + ' ' + S.score); assert.ok(Math.max(...S.score) >= TARGET); });
});
test('máy Siêu khó thắng máy Dễ đa số hiệp', () => {
  let w = 0; for (let r = 1; r <= 6; r++) { const S = play(r % 6, 3, 0, r); if (result(S) === 0) w++; } assert.ok(w >= 4, 'w=' + w);
});
test('đĩa bị giữ quá lâu sẽ tự ném', () => {
  const S = newRound({ cfg: { arena: 0, opt: {} }, round: 1, seed: 1 }); const h = S.d.held;
  for (let k = 0; k < 100; k++) step(S, [{}, {}], 1 / 60, fx);
  assert.ok(h >= 0 && S.d.held === -1);
});
