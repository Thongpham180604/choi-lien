import test from 'node:test';
import assert from 'node:assert/strict';
import { newRound, step, result, ai, ARENAS, pct } from '../games/lan-son/logic.js';

const fx = new Proxy({}, { get: () => () => {} });
function play(arena, d0, d1, round) {
  const m = { cfg: { arena, opt: { items: 1 } }, round, seed: 3 }; const S = newRound(m); const prev = [{}, {}];
  for (let t = 0; t < 50 * 60 && result(S) === -1; t++) { const inp = [0, 1].map((i) => { const r = ai(S, i, i ? d1 : d0, 1 / 60); const o = { x: r.x, y: r.y, a: r.a, ap: r.a && !prev[i].a }; prev[i] = o; return o; }); step(S, inp, 1 / 60, fx); }
  return S;
}
test('mọi đấu trường: hết giờ có kết quả, sơn phủ phần lớn sàn', () => {
  ARENAS.forEach((a, i) => { const S = play(i, 2, 2, 1); assert.notEqual(result(S), -1, a.id); assert.ok(pct(S, 0) + pct(S, 1) > 0.35, a.id + ' ' + (pct(S, 0) + pct(S, 1))); });
});
test('đếm ô khớp với lưới', () => {
  const S = play(1, 1, 1, 2); let c = [0, 0]; for (const v of S.g) if (v === 1 || v === 2) c[v - 1]++; assert.deepEqual(c, S.cnt);
});
test('máy Siêu khó thắng máy Dễ đa số hiệp', () => {
  let w = 0; for (let r = 1; r <= 6; r++) { const S = play(r % 6, 3, 0, r); if (result(S) === 0) w++; } assert.ok(w >= 4, 'w=' + w);
});
