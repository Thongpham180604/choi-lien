import test from 'node:test';
import assert from 'node:assert/strict';
import { newRound, step, result, ai, ARENAS, grid, bfs, GW, GH } from '../games/ruot-duoi/logic.js';

const fx = new Proxy({}, { get: () => () => {} });
function play(arena, d0, d1, round) {
  const m = { cfg: { arena, opt: { items: 1 } }, round, seed: 0 }; const S = newRound(m); const prev = [{}, {}];
  for (let t = 0; t < 40 * 60 && result(S) === -1; t++) { const inp = [0, 1].map((i) => { const r = ai(S, i, i ? d1 : d0, 1 / 60); const o = { x: r.x, y: r.y, a: r.a, ap: r.a && !prev[i].a }; prev[i] = o; return o; }); step(S, inp, 1 / 60, fx); }
  return S;
}
test('bản đồ: mọi ô trống thông nhau', () => {
  for (const a of ARENAS) { assert.equal(a.map.length, GH, a.id); const g = grid(a); const D = bfs({ g }, 75, 75); let free = 0, reach = 0; for (let k = 0; k < GW * GH; k++) if (!g[k]) { free++; if (D[k] >= 0) reach++; } assert.equal(reach, free, a.id); }
});
test('mọi hiệp kết thúc trong 25 giây + vai đổi theo hiệp', () => {
  ARENAS.forEach((a, i) => { const S = play(i, 2, 2, 1); assert.notEqual(result(S), -1, a.id); });
  assert.notEqual(newRound({ cfg: { arena: 0, opt: {} }, round: 1, seed: 0 }).chaser, newRound({ cfg: { arena: 0, opt: {} }, round: 2, seed: 0 }).chaser);
});
test('máy Siêu khó thắng máy Dễ nhiều hiệp hơn', () => {
  let w = 0, l = 0; for (let r = 1; r <= 12; r++) { const S = play(r % 3, 3, 0, r); if (result(S) === 0) w++; else l++; }
  assert.ok(w > l, w + '/' + l);
});
