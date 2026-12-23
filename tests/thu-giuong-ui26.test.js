import test from 'node:test';
import assert from 'node:assert/strict';
import { swapSlots } from '../games/thu-giuong/hudcalc.js';
import { Game } from '../games/thu-giuong/sim.js';
import { Bot } from '../games/thu-giuong/ai.js';

test('[inv] đổi chỗ 2 ô thanh vật phẩm: hợp lệ / sai chỉ số / cùng ô', () => {
  const p = { inv: [{ id: 'sw0', n: 1 }, null, { id: 'wool', n: 16 }, null, null, null, null, null, null], sel: 0, equipT: 0, draw: 0.5 };
  assert.equal(swapSlots(p, '0,4'), true); assert.equal(p.inv[4].id, 'sw0'); assert.equal(p.inv[0], null); assert.equal(p.equipT, 0.18); assert.equal(p.draw, 0);
  assert.equal(swapSlots(p, [2, 4]), true); assert.equal(p.inv[2].id, 'sw0'); assert.equal(p.inv[4].id, 'wool');
  for (const bad of ['0,9', '-1,2', '3,3', 'a,b', '', [1], null]) assert.equal(swapSlots(p, bad), false, String(bad));
  assert.equal(swapSlots(null, '0,1'), false);
});

test('[lobby] chế độ Đôi 8×2 và 4v4v4v4 4×4: đủ người, máy đánh được vài chục giây không lỗi', () => {
  for (const [nT, size] of [[8, 2], [4, 4], [4, 3]]) {
    const g = new Game({ theme: 0, nTeams: nT, seed: 7 });
    for (const t of g.map.order) for (let k = 0; k < size; k++) { const p = g.addPlayer({ name: 'B' + t + k, team: t }); p.bot = new Bot(g, p, 2, k === 0 ? 'defend' : 'rush'); }
    assert.equal(g.players.length, nT * size);
    for (const Tm of g.teams.filter(Boolean)) assert.equal(Tm.players.length, size);
    for (let i = 0; i < 60 * 30; i++) g.step(1 / 60);
    assert.ok(g.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  }
});
