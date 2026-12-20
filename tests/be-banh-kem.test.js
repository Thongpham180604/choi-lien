import test from 'node:test';
import assert from 'node:assert/strict';
import { newRound, step, result, ai, LEVELS } from '../games/be-banh-kem/logic.js';

const fx = new Proxy({}, { get: () => () => {} });
function play(level, diff, seed, inputs) {
  const m = { cfg: { level, opt: {} }, round: 1, seed, human: [false, false] }; const S = newRound(m); const prev = [{}, {}];
  for (let t = 0; t < 120 * 60 && result(S) === -1; t++) { const inp = [0, 1].map((i) => { const r = inputs ? inputs(S, i, t) : ai(S, i, diff, 1 / 60, m); const o = { x: r.x, y: r.y, a: r.a, ap: r.a && !prev[i].a }; prev[i] = o; return o; }); step(S, inp, 1 / 60, fx); }
  return result(S);
}
test('đầu bếp máy giỏi nhất giao được bánh ở cả 8 màn', () => {
  LEVELS.forEach((L, i) => { const r = play(i, 3, 1); assert.ok(r !== -1 && r.ok, L.en + ' ' + JSON.stringify(r)); });
});
test('chỉ một người chạy, người kia đứng yên vẫn bị kéo theo khay', () => {
  const r = play(0, 0, 1, (S, i) => ({ x: i === 0 ? 1 : 0, y: 0, a: false }));
  assert.notEqual(r, -1);
});
test('nghiêng khay quá nhiều thì bánh trượt rơi', () => {
  const r = play(0, 0, 1, (S, i) => ({ x: 0, y: i === 0 ? -1 : 1, a: false }));
  assert.equal(r.ok, false);
});
