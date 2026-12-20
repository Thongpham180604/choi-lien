import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOSSES, SHIPS, UPGRADES } from '../games/san-trum/bosses.js';

test('12 trùm, mỗi trùm có giai đoạn với tổng máu = 100%', () => {
  assert.equal(BOSSES.length, 12);
  for (const b of BOSSES) {
    assert.ok(b.ph.length >= 3, b.id);
    const sum = b.ph.reduce((s, p) => s + p.hp, 0); assert.ok(Math.abs(sum - 1) < 1e-6, b.id + ' ' + sum);
    for (const p of b.ph) { assert.equal(typeof p.move, 'function'); assert.equal(typeof p.fire, 'function'); }
    assert.equal(typeof b.draw, 'function'); assert.ok(b.n && b.e && b.hp > 0);
  }
  assert.equal(new Set(BOSSES.map((b) => b.id)).size, 12);
});
test('các giai đoạn bắn đạn qua API mà không lỗi', () => {
  let shots = 0;
  const G = { dt: 1 / 60 };
  const A = { FW: 360, FH: 600, rnd: Math.random, shot: () => shots++, ring: (x, y, n) => { shots += n; }, fan: (x, y, a, n) => { shots += n; }, aim: () => Math.PI / 2, laser: () => shots++, minion: () => {},
    every: (B, id, per, fn) => { B.tm[id] = (B.tm[id] || 0) + G.dt; while (B.tm[id] >= per) { B.tm[id] -= per; B.cnt[id] = (B.cnt[id] || 0) + 1; fn(B.cnt[id]); } } };
  for (const b of BOSSES) b.ph.forEach((p, i) => {
    const B = { x: 180, y: 120, t: 0, tm: {}, cnt: {}, seg: Array.from({ length: 9 }, (_, k) => ({ x: 180, y: 100 - k * 18 })), tw: [{ x: 120, y: 120 }, { x: 240, y: 120 }] };
    const before = shots; for (let k = 0; k < 400; k++) { B.t += G.dt; p.move.call(b, B, A, G.dt); p.fire.call(b, B, A, G.dt); }
    assert.ok(shots > before, `${b.id} giai đoạn ${i} không bắn`);
    assert.ok(Number.isFinite(B.tx) && Number.isFinite(B.ty), `${b.id} giai đoạn ${i} không di chuyển`);
  });
});
test('tàu, nâng cấp và thành tích hợp lệ', () => {
  assert.equal(SHIPS.length, 3); assert.ok(UPGRADES.length >= 8);
  const src = readFileSync(new URL('../games/san-trum/main.js', import.meta.url), 'utf8');
  const meta = JSON.parse(readFileSync(new URL('../games/san-trum/game.json', import.meta.url), 'utf8'));
  const used = new Set([...src.matchAll(/Hub\.unlock\('([a-z0-9]+)'\)/g)].map((m) => m[1])), decl = new Set(meta.achievements.map((a) => a.id));
  assert.deepEqual([...used].sort(), [...decl].sort());
});
