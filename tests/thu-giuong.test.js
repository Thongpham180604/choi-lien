import test from 'node:test';
import assert from 'node:assert/strict';
import { m4, trs, mul, xform, invert, lookDir, angDiff } from '../games/thu-giuong/math.js';
import { B, BLOCKS, ITEMS, SHOP, UPGRADES, PHASES, woolOf } from '../games/thu-giuong/data.js';
import { World, genMap, G } from '../games/thu-giuong/world.js';
import { meshChunk } from '../games/thu-giuong/mesher.js';
import { Game } from '../games/thu-giuong/sim.js';
import { Bot, findPath } from '../games/thu-giuong/ai.js';
import { CAMPAIGN, COURSES, courseBuilder, arenaBuilder, tutorialBuilder, dailyCfg } from '../games/thu-giuong/modes.js';

const near = (a, b, e = 1e-4) => Math.abs(a - b) < e;

test('ma trận: trs khớp tích T·Ry·Rx·Rz·S và nghịch đảo đúng', () => {
  const M = m4(); trs(M, 3, -2, 5, 0.7, -0.3, 0.2, 2, 1.5, 0.5);
  const T = m4(); trs(T, 3, -2, 5, 0, 0, 0, 1, 1, 1);
  const Ry = m4(); trs(Ry, 0, 0, 0, 0.7, 0, 0, 1, 1, 1);
  const Rx = m4(); trs(Rx, 0, 0, 0, 0, -0.3, 0, 1, 1, 1);
  const Rz = m4(); trs(Rz, 0, 0, 0, 0, 0, 0.2, 1, 1, 1);
  const S = m4(); trs(S, 0, 0, 0, 0, 0, 0, 2, 1.5, 0.5);
  const P = m4(); mul(P, T, Ry); mul(P, P, Rx); mul(P, P, Rz); mul(P, P, S);
  for (let i = 0; i < 16; i++) assert.ok(near(M[i], P[i]), `phần tử ${i}`);
  const I = m4(); invert(I, M); const v = xform(M, 1, 2, 3); const back = xform(I, v[0], v[1], v[2]);
  assert.ok(near(back[0], 1) && near(back[1], 2) && near(back[2], 3));
  const d = lookDir(0, 0); assert.ok(near(d[2], -1));
  assert.ok(near(angDiff(3.1, -3.1), 2 * Math.PI - 6.2));
});

test('dữ liệu: mọi món trong cửa hàng tồn tại và có giá hợp lệ', () => {
  for (const e of SHOP) {
    if (!e.arm && !e.up) assert.ok(ITEMS[e.id], 'thiếu ITEMS.' + e.id);
    assert.equal(e.c.length, 4); assert.ok(e.c.some((v) => v > 0), 'giá 0: ' + e.id);
  }
  for (let t = 0; t < 4; t++) assert.ok(BLOCKS[woolOf(t)]);
  assert.ok(UPGRADES.length >= 5);
  for (let i = 1; i < PHASES.length; i++) assert.ok(PHASES[i].t > PHASES[i - 1].t);
  const weapons = Object.values(ITEMS).filter((it) => ['melee', 'bow', 'xbow', 'throw', 'tnt', 'wand', 'hook', 'shield'].includes(it.kind));
  assert.ok(weapons.length >= 18, 'đủ đa dạng vũ khí: ' + weapons.length);
});

test('bản đồ: 4 đội có giường 2 ô, điểm hồi sinh đứng được, máy phát', () => {
  for (let theme = 0; theme < 4; theme++) {
    const w = new World(128, 64, 128); const m = genMap(w, theme, 4, 11 + theme);
    assert.equal(m.order.length, 4); assert.equal(m.crys.length, 4); assert.equal(m.gems.length, 2);
    for (const ti of m.order) {
      const t = m.teams[ti];
      assert.equal(w.get(t.bed[0], t.bed[1], t.bed[2]), B.BED); assert.equal(w.get(t.bed[3], t.bed[4], t.bed[5]), B.BED);
      assert.equal(Math.abs(t.bed[0] - t.bed[3]) + Math.abs(t.bed[2] - t.bed[5]), 1);
      const [sx, sy, sz] = t.spawn; assert.ok(w.get(Math.floor(sx), sy - 1, Math.floor(sz)), 'nền dưới điểm hồi sinh');
      assert.equal(w.get(Math.floor(sx), sy, Math.floor(sz)), 0);
    }
  }
});

test('mesher: khối đơn lẻ sinh 6 mặt, hai khối liền gộp mặt', () => {
  const w = new World(16, 16, 16);
  w.set(4, 4, 4, B.ROCK);
  const a = meshChunk(w, 0, 0, 0); const q1 = a.opq.n / 6; // 6 chỉ số/mặt
  assert.equal(q1, 6);
  w.set(5, 4, 4, B.ROCK);
  const b = meshChunk(w, 0, 0, 0); const q2 = b.opq.n / 6;
  assert.ok(q2 >= 6 && q2 <= 10, 'gộp mặt tham lam: ' + q2);
  w.set(8, 8, 8, B.GLASS); const c = meshChunk(w, 0, 0, 0); assert.ok(c.trn && c.trn.n > 0, 'kính vẽ ở lượt trong suốt');
});

test('mua sắm: len trừ sắt, thiếu tiền bị từ chối, giáp không cần ô túi', () => {
  const g = new Game({ theme: 0, nTeams: 2, seed: 3 });
  const p = g.addPlayer({ name: 'A', team: g.map.order[0] });
  assert.equal(g.buy(p, 'wool'), 'poor');
  p.res = [64, 0, 0, 0];
  assert.equal(g.buy(p, 'wool'), 'ok');
  assert.ok(g.count(p, 'wool') > 0); assert.ok(p.res[0] < 64);
  p.res = [99, 99, 99, 99];
  const arm = SHOP.find((e) => e.arm); assert.equal(g.buy(p, arm.id), 'ok'); assert.equal(p.armor, arm.arm);
});

test('giường: còn giường thì hồi sinh, mất giường thì chết là bị loại', () => {
  const g = new Game({ theme: 0, nTeams: 2, seed: 5 });
  const [ta, tb] = g.map.order;
  const a = g.addPlayer({ name: 'A', team: ta }); const b = g.addPlayer({ name: 'B', team: tb });
  g.kill(b, a, 'melee'); assert.equal(b.alive, false);
  for (let i = 0; i < 60 * 8; i++) g.step(1 / 60);
  assert.equal(b.alive, true, 'hồi sinh khi giường còn');
  g.destroyBed(tb, a); assert.equal(a.beds, 1);
  const bd = g.map.teams[tb].bed; assert.equal(g.world.get(bd[0], bd[1], bd[2]), 0);
  g.kill(b, a, 'melee'); for (let i = 0; i < 60 * 3; i++) g.step(1 / 60);
  assert.equal(b.alive, false); assert.equal(a.finals, 1);
  assert.equal(g.over, true); assert.equal(g.winner, ta);
});

test('đặt khối: chỉ phá được khối người chơi đặt, không phá được đảo gốc', () => {
  const g = new Game({ theme: 0, nTeams: 2, seed: 9 });
  const p = g.addPlayer({ name: 'A', team: g.map.order[0] });
  const [cx, , cz] = g.map.teams[p.team].c;
  assert.equal(g.breakable(p, cx, G, cz), false);
  g.world.set(cx, G + 3, cz, B.WOOL0, true);
  assert.equal(g.world.isPlaced(cx, G + 3, cz), true);
  assert.equal(g.breakable(p, cx, G + 3, cz), true);
});

test('A*: tìm đường đi trên mặt đảo', () => {
  const w = new World(128, 64, 128); const m = genMap(w, 0, 2, 4);
  const t = m.teams[m.order[0]]; const [cx, , cz] = t.c;
  const path = findPath(w, cx - 3, G + 1, cz, cx + 4, G + 1, cz + 2);
  assert.ok(path && path.full && path.path.length >= 5);
});

test('máy: 4 đội máy khó tự chơi, bắc cầu và trận kết thúc', { timeout: 120000 }, () => {
  const g = new Game({ theme: 0, nTeams: 4, seed: 42 });
  for (const t of g.map.order) { const p = g.addPlayer({ name: 'Bot' + t, team: t }); p.bot = new Bot(g, p, 3, t % 2 ? 'rush' : 'defend'); }
  let placed = 0;
  for (let i = 0; i < 60 * 1300 && !g.over; i++) g.step(1 / 60);
  placed = g.players.reduce((s, p) => s + p.placed, 0);
  assert.ok(placed > 30, 'máy có đặt khối: ' + placed);
  assert.ok(g.over, 'trận kết thúc trong thời hạn');
  assert.ok(g.winner >= 0);
});

test('chế độ: chiến dịch, bài bắc cầu, sân tập, thử thách ngày đều dựng được', () => {
  assert.equal(CAMPAIGN.length, 12); assert.equal(COURSES.length, 6);
  for (const c of COURSES) { const g = new Game({ build: courseBuilder(c), noPhases: true }); assert.ok(g.map.teams[0].spawn); }
  const ga = new Game({ build: arenaBuilder(0), noPhases: true }); assert.ok(ga.map.teams[1].bed);
  const gt = new Game({ build: tutorialBuilder(), noPhases: true }); assert.ok(gt.map.teams[0]);
  const d1 = dailyCfg(20261220), d2 = dailyCfg(20261220); assert.deepEqual(JSON.stringify(d1), JSON.stringify(d2));
});
