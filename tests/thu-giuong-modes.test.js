// [map] luật chơi: Tốc chiến (cấu hình), Quà may mắn (rơi đồ định kỳ), Chiếm đảo giữa (ghi điểm, tranh chấp, thắng) + đồng bộ online
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../games/thu-giuong/sim.js';
import { Bot } from '../games/thu-giuong/ai.js';
import { ITEMS, THEMES } from '../games/thu-giuong/data.js';
import { RULES, LOOT, ruleOf, ruleInit, ruleStep, rollLoot, COURSES, courseBuilder } from '../games/thu-giuong/modes.js';
import { HostSync, ClientSync } from '../games/thu-giuong/netsync.js';
import { rngOf } from '../games/thu-giuong/math.js';

const FX = ['sound', 'burst', 'hurt', 'botPing', 'hitmark', 'death', 'bedBroken', 'place', 'breakFx', 'dig', 'step', 'land', 'pickup', 'loot', 'drink', 'explosion', 'trail', 'genPop', 'trap', 'teamOut', 'teamMsg', 'announce', 'gameOver', 'stuckArrow'];
const NOFX = new Proxy(Object.fromEntries(FX.map((n) => [n, () => {}])), { get: (o, k) => o[k] || (() => {}) });
const run = (g, s) => { for (let i = 0; i < s * 60; i++) { g.step(1 / 60); ruleStep(g, 1 / 60); } };

test('luật: danh sách hợp lệ, đồ may mắn đều là vật phẩm có thật, rút thăm đủ 3 bậc', () => {
  assert.ok(RULES.length >= 4); assert.equal(ruleOf(99), RULES[0]); assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length);
  for (const r of RULES) { assert.ok(r.vi && r.en && r.ic && r.d.length === 2); for (const [id] of r.kit || []) assert.ok(ITEMS[id], id); }
  for (const tier of LOOT) for (const [id, n, w] of tier) { assert.ok(ITEMS[id], 'thiếu ' + id); assert.ok(n > 0 && w > 0); }
  const r = rngOf(5), seen = new Set(); for (let i = 0; i < 500; i++) seen.add(rollLoot(r).tier); assert.deepEqual([...seen].sort(), [0, 1, 2]);
});
test('luật Quà may mắn: mỗi 25 s rơi quà ở máy phát mỗi đội, 50 s có đồ hiếm ở đảo giữa', () => {
  const g = new Game({ theme: 0, nTeams: 4, seed: 3 }, NOFX); ruleInit(g, RULES.findIndex((r) => r.id === 'lucky'));
  const n0 = g.drops.length; run(g, 24); const early = g.drops.filter((d) => !d.dead && ITEMS[d.id] && !['iron', 'gold'].includes(d.id)).length;
  run(g, 2); const after = g.drops.filter((d) => !d.dead && !['iron', 'gold'].includes(d.id) || d.y > 31).length; void n0;
  assert.ok(after >= early + 3, `quà rơi ở các đảo (${early} → ${after})`);
  run(g, 25); const mid = g.drops.filter((d) => !d.dead && Math.hypot(d.x - 64, d.z - 64) < 14).length; assert.ok(mid >= 2, 'quà hiếm ở đảo giữa');
});
test('luật Chiếm đảo giữa: một đội đứng trong vùng ghi điểm, hai đội thì tranh chấp, đủ điểm thắng; máy khách nhận điểm qua ảnh chụp', () => {
  const ki = RULES.findIndex((r) => r.id === 'koth'), K = RULES[ki].koth;
  const g = new Game({ theme: 9, nTeams: 2, seed: 11 }, NOFX); ruleInit(g, ki);
  const a = g.addPlayer({ name: 'A', team: 0 }), b = g.addPlayer({ name: 'B', team: 1 }); const c = g.map.center;
  const hs = new HostSync(g); g.fx = hs.wrapFx(g.fx);
  const put = (p, dx) => { p.x = c[0] + dx; p.z = c[2] + 0.5; p.y = g.world.groundY(Math.floor(p.x), Math.floor(p.z), c[1] + 8) + 1; p.vx = p.vy = p.vz = 0; };
  const hold = (s) => { for (let i = 0; i < s * 60; i++) { put(a, 0.5); if (b.inZ) put(b, -1.5); else { b.x = g.map.teams[1].spawn[0]; b.z = g.map.teams[1].spawn[2]; b.y = g.map.teams[1].spawn[1]; } g.step(1 / 60); ruleStep(g, 1 / 60); } };
  hold(10); assert.ok(g.rs.pub.sc[0] >= 9 && g.rs.pub.h === 0, 'đội 0 ghi điểm: ' + g.rs.pub.sc[0]);
  const snap = hs.snapshot(true); assert.ok(snap.RU && snap.RU.sc[0] >= 9, 'ảnh chụp mang điểm');
  const gc = new Game({ theme: 9, nTeams: 2, seed: 11 }, NOFX); ruleInit(gc, ki); gc.addPlayer({ name: 'A', team: 0 }); gc.addPlayer({ name: 'B', team: 1 });
  const cs = new ClientSync(gc, 1, NOFX); cs.apply(JSON.parse(JSON.stringify(snap)), 1); assert.equal(gc.rs.pub.sc[0], snap.RU.sc[0]); assert.equal(gc.rs.pub.h, 0);
  b.inZ = true; const s0 = g.rs.pub.sc[0]; hold(5); assert.equal(g.rs.pub.c, 1, 'tranh chấp'); assert.ok(g.rs.pub.sc[0] - s0 < 0.6, 'tranh chấp không ghi điểm');
  b.inZ = false; hold(K.goal); assert.ok(g.over && g.winner === 0, 'đủ điểm thì thắng');
  assert.ok(g.drops.some((d) => d.id === 'gem'), 'giữ đảo được thưởng ngọc');
});
test('luật Tốc chiến: máy tạo nhanh hơn, mốc thời gian gấp đôi; máy chơi trận Quà may mắn trên bản đồ mới không lỗi', { timeout: 120000 }, () => {
  const R = RULES.find((r) => r.id === 'rush'); const g = new Game({ theme: 0, nTeams: 2, seed: 2, ...R.cfg }, NOFX); assert.equal(g.genRate, 2.5);
  for (const th of [THEMES.findIndex((t) => t.id === 'city'), THEMES.findIndex((t) => t.id === 'space')]) {
    const g2 = new Game({ theme: th, nTeams: 4, seed: 5 }, NOFX); ruleInit(g2, 2);
    for (const t of g2.map.order) { const p = g2.addPlayer({ name: 'B' + t, team: t }); p.bot = new Bot(g2, p, 2, t % 2 ? 'rush' : 'defend'); }
    run(g2, 240); const placed = g2.players.reduce((s, p) => s + p.placed, 0); assert.ok(placed > 20, THEMES[th].id + ': máy bắc cầu ' + placed);
  }
});
test('luyện tập: mọi bài bắc cầu dựng được, đích có khoảng cách đúng', () => {
  for (const c of COURSES) { const g = new Game({ build: courseBuilder(c), noPhases: true }, NOFX); const gl = g.map.goal; assert.ok(g.map.teams[0].spawn && gl); assert.ok(g.world.solidAt(gl[0], gl[1], gl[2]), c.id + ' đích có nền'); }
});
test('đấu tập 1v1: máy lao vào đánh người chơi trên sân tròn, cả hai hồi sinh lại', { timeout: 60000 }, async () => {
  const { duelArenaBuilder } = await import('../games/thu-giuong/modes.js');
  const g = new Game({ build: duelArenaBuilder(0), infinite: true, freeShop: true, shopAnywhere: true, noGens: true, noPhases: true, noWin: true, noBeds: true, respawn: 1.5, respawnAlways: true, sx: 96, sz: 96, voidY: 14 }, NOFX);
  const me = g.addPlayer({ name: 'Tôi', team: 0 }), b = g.addPlayer({ name: 'Máy', team: 1 }); b.bot = new Bot(g, b, 2, 'rush'); b.bot.gatherT = 0;
  for (const q of [me, b]) g.give(q, 'sw2', 1);
  for (const t of [0, 1]) { const s = g.map.teams[t].spawn; assert.ok(g.world.solidAt(Math.floor(s[0]), s[1] - 1, Math.floor(s[2])), 'hồi sinh có nền'); }
  let hurt = 0; for (let i = 0; i < 60 * 40; i++) { const hp = me.hp; g.step(1 / 60); if (me.hp < hp) hurt++; }
  assert.ok(hurt > 0 || me.deaths > 0, 'máy có đánh người chơi');
  assert.ok(!g.over, 'đấu tập không tự kết thúc');
});
