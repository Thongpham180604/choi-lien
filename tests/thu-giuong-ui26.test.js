import test from 'node:test';
import assert from 'node:assert/strict';
import { swapSlots, QCHAT, chatOk } from '../games/thu-giuong/hudcalc.js';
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

test('[inv] online: chủ phòng nhận yêu cầu đổi chỗ của khách (không cần đứng gần người bán), mua đồ vẫn kiểm tra như cũ', async () => {
  globalThis.window = globalThis.window || {}; window.Hub = window.Hub || { t: (vi) => vi };
  const { Online } = await import('../games/thu-giuong/online.js');
  const g = new Game({ theme: 0, nTeams: 2, seed: 3 }); const p = g.addPlayer({ name: 'K', team: g.map.order[0] });
  p.inv[1] = { id: 'bow', n: 1, uses: 0 }; const sent = [];
  const self = { g, app: { nearKiosk: () => false }, hs: { custom: (...a) => sent.push(a), idx: new Map([[p, 1]]) } };
  Online.prototype.hostBuy.call(self, p, { k: 'swap', v: '1,6' });
  assert.equal(p.inv[6].id, 'bow'); assert.equal(p.inv[1], null); assert.equal(sent.length, 0);
  Online.prototype.hostBuy.call(self, p, { k: 'buy', v: 'wool' });
  assert.deepEqual(sent[0].slice(0, 2), ['br', 1]); assert.equal(sent[0][4], 'far');
});

test('[chat] câu trò chuyện nhanh: chỉ số hợp lệ, giới hạn nhịp 1.2 s/người, chủ phòng phát cả phòng', async () => {
  assert.ok(QCHAT.length === 8 && QCHAT.every((q) => q.length === 2 && q[0] && q[1]));
  const p = {}; assert.equal(chatOk(p, 10, 0), true); assert.equal(chatOk(p, 10.5, 1), false); assert.equal(chatOk(p, 11.3, 1), true);
  for (const bad of [-1, 8, 1.5, NaN]) assert.equal(chatOk({}, 0, bad), false);
  globalThis.window = globalThis.window || {}; window.Hub = window.Hub || { t: (vi) => vi };
  const { Online } = await import('../games/thu-giuong/online.js');
  const q = { name: 'K' }; const sent = [], shown = [];
  const self = { g: {}, app: { showChat: (pp, i) => shown.push([pp, i]) }, hs: { custom: (...a) => sent.push(a), idx: new Map([[q, 2]]) } };
  self.onChat = Online.prototype.onChat;
  Online.prototype.hostBuy.call(self, q, { k: 'chat', v: '4' }); Online.prototype.hostBuy.call(self, q, { k: 'chat', v: '5' });
  assert.deepEqual(sent, [['qc', 2, 4]]); assert.deepEqual(shown, [[q, 4]]);
});
