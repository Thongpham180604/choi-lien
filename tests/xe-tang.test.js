import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, buildStage, N, T, at, BASE, BRICK, STEEL, EMPTY, SPAWNS, P_SPAWN, reachable, roster, bulletVsMap, rectHitsMap, snap } from '../games/xe-tang/logic.js';

test('8 màn đủ 13×13 và căn cứ có tường gạch', () => {
  assert.equal(STAGES.length, 8);
  for (const s of STAGES) { assert.equal(s.map.length, 13, s.name); for (const r of s.map) assert.equal(r.length, 13, s.name + ' ' + r); }
  const g = buildStage(0);
  assert.equal(at(g, 12, 24), BASE); assert.equal(at(g, 11, 24), BRICK); assert.equal(at(g, 12, 23), BRICK);
});
test('chỗ xuất phát trống và quân địch đi tới được căn cứ', () => {
  for (let i = 0; i < STAGES.length; i++) {
    const g = buildStage(i);
    for (const p of SPAWNS.concat(P_SPAWN)) assert.equal(rectHitsMap(g, p.x * T, p.y * T, 32, 32), false, 'màn ' + i);
    for (const s of SPAWNS) assert.ok(reachable(g, { x: s.x / 2, y: s.y / 2 }, { x: 6, y: 11 }), 'màn ' + i + ' từ ' + s.x);
    for (const p of P_SPAWN) assert.ok(reachable(g, { x: p.x / 2, y: p.y / 2 }, { x: 6, y: 0 }), 'màn ' + i + ' người chơi');
  }
});
test('đội hình luôn 20 xe, càng về sau càng nhiều xe bọc thép', () => {
  for (let s = 0; s < 30; s++) assert.equal(roster(s).length, 20);
  assert.ok(roster(10).filter((x) => x === 3).length > roster(0).filter((x) => x === 3).length);
});
test('đạn phá gạch 2 ô, dội thép, đạn mạnh phá thép', () => {
  const g = new Uint8Array(N * N);
  g[5 * N + 4] = BRICK; g[5 * N + 5] = BRICK; g[5 * N + 6] = BRICK;
  const r = bulletVsMap(g, { x: 5 * T + 13, y: 5 * T + 10, w: 6, h: 6, dx: 0, dy: -1 });
  assert.ok(r.hit); assert.equal(at(g, 5, 5), EMPTY); assert.equal(at(g, 6, 5), EMPTY); assert.equal(at(g, 4, 5), BRICK);
  g[3 * N + 3] = STEEL;
  const s = bulletVsMap(g, { x: 3 * T + 5, y: 3 * T + 10, w: 6, h: 6, dx: 0, dy: -1 });
  assert.ok(s.steel); assert.equal(at(g, 3, 3), STEEL);
  bulletVsMap(g, { x: 3 * T + 5, y: 3 * T + 10, w: 6, h: 6, dx: 0, dy: -1, power: true });
  assert.equal(at(g, 3, 3), EMPTY);
  assert.equal(snap(23), 16); assert.equal(snap(25), 32);
});
