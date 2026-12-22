// Thủ Giường – [gear2] kiểm thử đồ mới: khiên (chặn trước mặt, độ bền, rìu làm hỏng, khiên gai), thương kỵ sĩ, roi xích, kiếm huyết nha,
// nỏ liên châu, phi tiêu, rìu ném, bom tơ nhện, người đá canh, ngọc hồi hương, sữa thanh tẩy, bình tái sinh, giày, giáp hắc ngọc, nâng cấp cung lực,
// máy mua/dùng đồ mới, đồng bộ mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, ITEMS, SHOP, SHOP_CATS, UPGRADES, ARMOR } from '../games/thu-giuong/data.js';
import { G } from '../games/thu-giuong/world.js';
import { Game } from '../games/thu-giuong/sim.js';
import { Bot } from '../games/thu-giuong/ai.js';
import { HostSync, ClientSync, icode, iid } from '../games/thu-giuong/netsync.js';

function pair(opt = {}) {
  const g = new Game(Object.assign({ theme: 0, nTeams: 2, seed: 3, noPhases: true }, opt));
  const a = g.addPlayer({ name: 'A', team: g.map.order[0] }), b = g.addPlayer({ name: 'B', team: g.map.order[1] });
  const C = g.map.center; const gy = G + 6;
  for (let x = C[0] - 10; x <= C[0] + 10; x++) for (let z = C[2] - 16; z <= C[2] + 8; z++) { g.world.set(x, gy - 1, z, B.ROCK); for (let y = gy; y < gy + 12; y++) g.world.set(x, y, z, 0); }
  a.x = C[0] + 0.5; a.z = C[2] + 0.5; a.y = gy; b.x = C[0] + 0.5; b.z = C[2] - 2; b.y = gy; a.yaw = 0; a.pitch = 0; b.yaw = 0;
  for (let i = 0; i < 20; i++) g.step(1 / 60);
  a.spawnProt = b.spawnProt = 0; a.iframe = b.iframe = 0; a.hp = b.hp = 20;
  return { g, a, b, C, gy };
}
const hold = (g, p, id, n = 1) => { p.inv[1] = { id, n, uses: ITEMS[id].uses || 0 }; p.sel = 1; return p.inv[1]; };
const press = (g, p, key, frames = 1) => { p.ctl[key] = true; for (let i = 0; i < frames; i++) g.step(1 / 60); p.ctl[key] = false; g.step(1 / 60); };
const run = (g, s) => { for (let i = 0; i < s * 60; i++) g.step(1 / 60); };
// B (ở -z so với A) giơ khiên quay mặt về A (+z: yaw = π)
const raise = (g, b, id = 'shield') => { const s = hold(g, b, id); b.yaw = Math.PI; b.ctl.use = true; g.step(1 / 60); return s; };

test('[gear2] dữ liệu: đồ mới có trong cửa hàng, có mô hình, nhóm Khiên, giáp cấp 4, nâng cấp cung lực', async () => {
  const { hasItemModel, buildItem } = await import('../games/thu-giuong/models.js');
  const fresh = ['shield2', 'shield3', 'lance', 'whip', 'fang', 'repeater', 'knife', 'taxe', 'web', 'golem', 'recall', 'compass', 'milk', 'regen', 'boots_f', 'boots_a'];
  for (const id of fresh) { assert.ok(ITEMS[id], id); assert.ok(SHOP.some((e) => e.id === id), 'bán: ' + id); assert.ok(hasItemModel(id), 'mô hình: ' + id); assert.ok(buildItem(id, 2).i.length > 36); }
  assert.ok(SHOP_CATS.some((c) => c.id === 'shields')); for (const e of SHOP) assert.ok(SHOP_CATS.some((c) => c.id === e.cat), 'nhóm ' + e.cat);
  assert.ok(SHOP.some((e) => e.arm === 4)); assert.equal(ARMOR[4].red, 0.6);
  assert.ok(UPGRADES.some((u) => u.id === 'power'));
  const { buildGearMeshes } = await import('../games/thu-giuong/models.js'); const gm = buildGearMeshes(1); assert.ok(gm.gBody.i.length > 300 && gm.gArm.i.length > 36 && gm.web.i.length > 36);
});

test('[gear2] khiên chặn hết đòn cận chiến phía trước, đòn sau lưng vẫn trúng; độ bền giảm; kẻ đánh bị hất ngược', () => {
  const { g, a, b } = pair(); const s = raise(g, b); assert.ok(b.shieldUp);
  const u0 = s.uses; const avx = a.vz; g.melee(a, b, ITEMS.sw2);
  assert.equal(b.hp, 20, 'chặn hết'); assert.ok(s.uses < u0, 'mòn khiên ' + s.uses); assert.ok(a.vz > avx + 1, 'kẻ đánh bị đẩy lùi');
  // đòn trong 0,45 s kế tiếp không mòn thêm
  const u1 = s.uses; g.melee(a, b, ITEMS.sw2); assert.equal(s.uses, u1);
  // quay lưng: trúng
  b.yaw = 0; g.step(1 / 60); g.melee(a, b, ITEMS.sw2); assert.ok(b.hp < 20, 'sau lưng trúng ' + b.hp);
});

test('[gear2] rìu làm hỏng khiên 5 giây; khiên hết độ bền thì vỡ', () => {
  const { g, a, b } = pair(); raise(g, b); g.melee(a, b, ITEMS.axe2);
  assert.equal(b.hp, 20, 'đòn rìu vẫn bị chặn'); assert.ok(b.eff.shieldOff > 4.5, 'khiên hỏng'); g.step(1 / 60); assert.ok(!b.shieldUp, 'không giơ được');
  run(g, 5.2); assert.ok(b.shieldUp, 'giơ lại được sau 5 s');
  const t = pair(); const s = raise(t.g, t.b); s.uses = 3; t.g.melee(t.a, t.b, ITEMS.sw3); assert.equal(t.b.inv[1], null, 'khiên vỡ');
});

test('[gear2] khiên chặn tên bắn thẳng vào mặt, tên từ sau lưng vẫn trúng; rìu ném làm hỏng khiên', () => {
  const { g, a, b } = pair(); const s = raise(g, b); const u0 = s.uses;
  const arrow = { type: 'arrow', x: b.x, y: b.y + 1.2, z: b.z + 0.4, vx: 0, vy: 0, vz: -40, owner: a, team: a.team, dmg: 8, hitIds: [] };
  assert.equal(g.projHitEnt(arrow, b), true); assert.equal(b.hp, 20); assert.ok(s.uses < u0);
  b.yaw = 0; g.step(1 / 60); g.projHitEnt({ ...arrow, hitIds: [] }, b); assert.ok(b.hp < 20, 'tên sau lưng trúng');
  const t = pair(); raise(t.g, t.b); t.g.projHitEnt({ type: 'taxe', x: t.b.x, y: t.b.y + 1, z: t.b.z + 0.4, vx: 0, vy: 0, vz: -24, owner: t.a, team: t.a.team, dmg: 6 }, t.b);
  assert.equal(t.b.hp, 20); assert.ok(t.b.eff.shieldOff > 4, 'rìu ném làm hỏng khiên');
});

test('[gear2] khiên gai phản đòn; khiên tháp chặn góc rộng hơn và đi chậm hơn', () => {
  const { g, a, b } = pair(); raise(g, b, 'shield3'); g.melee(a, b, ITEMS.sw2); assert.equal(b.hp, 20); assert.ok(a.hp < 20, 'kẻ đánh mất máu ' + a.hp);
  const t = pair(); raise(t.g, t.b, 'shield2'); t.b.yaw = Math.PI + 1.35; t.b.ctl.use = true; t.g.step(1 / 60);
  t.g.melee(t.a, t.b, ITEMS.sw2); assert.equal(t.b.hp, 20, 'tháp sắt chặn lệch 77°');
  const u = pair(); raise(u.g, u.b, 'shield'); u.b.yaw = Math.PI + 1.35; u.g.step(1 / 60); u.g.melee(u.a, u.b, ITEMS.sw2); assert.ok(u.b.hp < 20, 'khiên gỗ không chặn được lệch 77°');
  assert.ok(ITEMS.shield2.walk < ITEMS.shield.walk && ITEMS.shield3.walk > ITEMS.shield.walk);
  // đi chậm khi giơ khiên
  const w = pair(); raise(w.g, w.b, 'shield2'); w.b.ctl.mz = 1; const z0 = w.b.z; run(w.g, 1); const slow = Math.abs(w.b.z - z0);
  const w2 = pair(); w2.b.yaw = Math.PI; w2.b.ctl.mz = 1; const z1 = w2.b.z; run(w2.g, 1); assert.ok(slow < Math.abs(w2.b.z - z1) * 0.6, 'chậm ' + slow.toFixed(2));
});

test('[gear2] thương kỵ sĩ: đâm khi đang chạy mạnh hơn hẳn; roi xích kéo kẻ địch lại gần; kiếm huyết nha hồi máu', () => {
  const s = pair(); s.g.melee(s.a, s.b, ITEMS.lance); const still = 20 - s.b.hp;
  const r = pair(); r.a.vz = -5.7; r.a.vx = 0; r.g.melee(r.a, r.b, ITEMS.lance); const run1 = 20 - r.b.hp;
  assert.ok(run1 > still + 2.5, 'chạy ' + run1.toFixed(1) + ' > đứng ' + still.toFixed(1));
  const w = pair(); w.b.z = w.a.z - 4.5; const d0 = Math.abs(w.b.z - w.a.z); w.g.melee(w.a, w.b, ITEMS.whip); for (let i = 0; i < 30; i++) w.g.step(1 / 60);
  assert.ok(Math.abs(w.b.z - w.a.z) < d0 - 1.2, 'bị kéo lại ' + Math.abs(w.b.z - w.a.z).toFixed(2));
  const f = pair(); f.a.hp = 10; f.g.melee(f.a, f.b, ITEMS.fang); assert.ok(f.a.hp > 10.5, 'hút máu ' + f.a.hp.toFixed(2));
});

test('[gear2] nỏ liên châu: giữ bắn 4 mũi liên tiếp rồi nạp lại', () => {
  const { g, a } = pair(); hold(g, a, 'repeater'); a.inv[2] = { id: 'arrow', n: 20, uses: 0 }; a.pitch = 0.3;
  a.ctl.attack = true; run(g, 1.1); const shots = 20 - g.count(a, 'arrow'); assert.equal(shots, 4, 'một băng 4 mũi trong 1 s');
  run(g, 2.0); assert.ok(20 - g.count(a, 'arrow') >= 5, 'nạp xong bắn tiếp'); a.ctl.attack = false;
});

test('[gear2] phi tiêu & rìu ném gây sát thương; bom tơ nhện giăng tơ giữ chân kẻ địch', () => {
  const { g, a, b } = pair(); b.z = a.z - 6; hold(g, a, 'knife', 4); press(g, a, 'use'); run(g, 0.5); assert.ok(b.hp < 20 && b.hp > 15, 'phi tiêu ' + b.hp);
  const t = pair(); t.b.z = t.a.z - 5; hold(t.g, t.a, 'taxe', 2); t.a.pitch = 0.05; press(t.g, t.a, 'use'); run(t.g, 0.6); assert.ok(t.b.hp <= 15, 'rìu ném ' + t.b.hp);
  const w = pair(); const n = w.g.spawnWebs({ x: w.b.x, y: w.b.y + 0.2, z: w.b.z + 3, team: w.a.team }, { nx: 0, ny: 1, nz: 0 });
  assert.equal(n, 5, 'giăng 5 ô'); const web = w.g.ents.find((e) => e.web);
  w.b.x = web.x; w.b.z = web.z; w.b.y = web.y; w.g.step(1 / 60); assert.ok(w.b.eff.rooted > 1, 'bị dính tơ');
  run(w.g, 15); assert.equal(w.g.ents.filter((e) => e.web).length, 0, 'tơ tự tan');
});

test('[gear2] người đá canh: đuổi đánh kẻ địch quanh chỗ đặt, hất tung, không bỏ vị trí, bị phá được', () => {
  const { g, a, b } = pair(); b.x += 8; a.yaw = 0; a.pitch = -0.6; const s = hold(g, a, 'golem'); assert.ok(g.deploy(a, ITEMS.golem, s), 'đặt được');
  const go = g.ents.find((e) => e.kind === 'golem'); assert.ok(go); b.x = go.x; b.z = go.z - 4; b.hp = 20;
  let maxVy = 0; for (let i = 0; i < 60 * 4; i++) { g.step(1 / 60); maxVy = Math.max(maxVy, b.vy); }
  assert.ok(b.hp < 20, 'đấm trúng ' + b.hp); assert.ok(maxVy > 6, 'hất tung');
  assert.ok(Math.hypot(go.x - go.hx, go.z - go.hz) < 12, 'không đi xa');
  b.x = go.hx + 40; b.hp = 20; run(g, 6); assert.ok(Math.hypot(go.x - go.hx, go.z - go.hz) < 1, 'về chỗ cũ');
  g.hurtEnt(go, 100, b); run(g, 0.1); assert.ok(!g.ents.includes(go), 'bị phá');
});

test('[gear2] ngọc hồi hương: đứng yên 2,5 s về nhà; di chuyển hoặc bị đánh là huỷ', () => {
  const { g, a, b } = pair(); hold(g, a, 'recall', 2); press(g, a, 'use'); assert.ok(a.eff.recall > 0); run(g, 2.7);
  const sp = g.map.teams[a.team].spawn; assert.ok(Math.hypot(a.x - sp[0], a.z - sp[2]) < 1.5, 'đã về nhà'); assert.equal(g.count(a, 'recall'), 1);
  const t = pair(); hold(t.g, t.a, 'recall', 2); press(t.g, t.a, 'use'); run(t.g, 0.5); t.g.melee(t.b, t.a, ITEMS.sw1); run(t.g, 2.5);
  assert.ok(!t.a.recall && !t.a.eff.recall && t.g.count(t.a, 'recall') === 2, 'bị đánh → huỷ, không mất ngọc');
  const m = pair(); hold(m.g, m.a, 'recall'); press(m.g, m.a, 'use'); m.a.ctl.mz = 1; run(m.g, 1); m.a.ctl.mz = 0; assert.ok(!m.a.recall, 'đi → huỷ');
});

test('[gear2] sữa thanh tẩy xoá hiệu ứng xấu và miễn bẫy đảo; bình tái sinh hồi máu', () => {
  const { g, a, b } = pair(); a.eff.slow = 5; a.eff.venom = 5; a.eff.blind = 3; a.eff.speed = 10; hold(g, a, 'milk'); press(g, a, 'use');
  assert.ok(!a.eff.slow && !a.eff.venom && !a.eff.blind, 'đã xoá'); assert.ok(a.eff.speed > 0, 'giữ hiệu ứng tốt'); assert.ok(a.eff.trapImm > 25);
  const T = g.teams[b.team]; T.traps = ['freeze']; const tg = g.map.teams[b.team]; a.x = tg.c[0] + 0.5; a.z = tg.c[2] + 0.5; a.y = tg.c[1] + 1; g.step(1 / 60);
  assert.ok(!a.eff.frozen && T.traps.length === 1, 'bẫy không kích hoạt');
  const r = pair(); r.a.hp = 6; r.a.combatT = 0; hold(r.g, r.a, 'regen'); press(r.g, r.a, 'use'); run(r.g, 4); assert.ok(r.a.hp >= 12, 'tái sinh ' + r.a.hp);
});

test('[gear2] giày lông vũ: rơi 8 khối không mất máu; giày neo: bị hất ít hơn; mua giày giữ khi chết', () => {
  const fall = (boots) => { const { g, a, gy } = pair(); a.boots = boots; a.y = gy + 8; a.vy = 0; a.onGround = false; a.fallFrom = null; run(g, 2); return a.hp; };
  assert.ok(fall(0) < 20, 'không giày mất máu'); assert.equal(fall(1), 20, 'giày lông vũ');
  const kb = (boots) => { const { g, a, b } = pair(); b.boots = boots; g.melee(a, b, ITEMS.sw1); return Math.hypot(b.vx, b.vz); };
  assert.ok(kb(2) < kb(0) * 0.75, 'giày neo giảm hất');
  const { g, a } = pair({ freeShop: true }); assert.equal(g.buy(a, 'boots_a'), 'ok'); assert.equal(a.boots, 2); assert.equal(g.buy(a, 'boots_a'), 'owned');
  assert.equal(g.buy(a, 'boots_f'), 'ok'); assert.equal(a.boots, 1); g.kill(a, null, 'void'); run(g, 6); assert.ok(a.alive && a.boots === 1, 'giữ giày sau khi hồi sinh');
});

test('[gear2] giáp hắc ngọc giảm 60%; nâng cấp cung lực tăng sát thương tên', () => {
  const dmg = (arm) => { const { g, a, b } = pair(); b.armor = arm; g.melee(a, b, ITEMS.sw2); return 20 - b.hp; };
  assert.ok(Math.abs(dmg(4) / dmg(3) - 0.8) < 0.02, 'giảm 60% (so với 50%)'); assert.ok(Math.abs(dmg(4) / dmg(0) - 0.4 / 0.9) < 0.02);
  const shot = (lv) => { const { g, a } = pair(); g.teams[a.team].upg.power = lv; a.inv[2] = { id: 'arrow', n: 5, uses: 0 }; g.shootArrow(a, 1, false, ITEMS.bow); return g.projs.find((s) => s.type === 'arrow').dmg; };
  assert.ok(Math.abs(shot(2) / shot(0) - 1.4) < 1e-6);
});

test('[gear2] máy mua và dùng đồ mới trong trận 4 đội, không lỗi', { timeout: 120000 }, () => {
  const g = new Game({ theme: 1, nTeams: 4, seed: 91, genRate: 4, phaseMul: 3 }); const bought = new Set(); const used = new Set();
  for (const ti of g.map.order) for (let k = 0; k < 2; k++) { const p = g.addPlayer({ name: 'b' + ti + k, team: ti }); p.bot = new Bot(g, p, 2 + (k % 2), k ? 'defend' : 'rush'); }
  const orig = g.buy.bind(g); g.buy = (p, id) => { const r = orig(p, id); if (r === 'ok') bought.add(id); return r; };
  for (let i = 0; i < 60 * 300 && !g.over; i++) { g.step(1 / 60); if (i % 30 === 0) { for (const p of g.players) if (p.shieldUp) used.add('shieldUp'); for (const e of g.ents) used.add(e.kind); for (const s of g.projs) used.add(s.type); } }
  const fresh = [...bought].filter((id) => ['shield', 'shield2', 'shield3', 'lance', 'whip', 'fang', 'repeater', 'knife', 'taxe', 'web', 'golem', 'milk', 'regen', 'boots_a', 'boots_f', 'armor4', 'recall'].includes(id));
  assert.ok(fresh.length >= 2, 'đồ mới máy đã mua: ' + fresh.join(','));
  for (const p of g.players) { assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.hp), 'trạng thái hợp lệ'); }
  // in ra để theo dõi cân bằng
  console.log('# bot mua:', fresh.join(','), '| dùng:', [...used].join(','));
});

test('[gear2] mạng: khiên/giày/người đá/tơ nhện/độ bền khiên đồng bộ sang máy khách', () => {
  for (const id of Object.keys(ITEMS)) assert.equal(iid(icode(id)), id);
  const FX = Object.fromEntries(['sound', 'burst', 'hurt', 'botPing', 'hitmark', 'death', 'bedBroken', 'place', 'breakFx', 'dig', 'step', 'land', 'pickup', 'loot', 'drink', 'explosion', 'trail', 'genPop', 'trap', 'teamOut', 'teamMsg', 'announce', 'gameOver', 'stuckArrow'].map((n) => [n, () => {}]));
  const cfg = { theme: 0, nTeams: 2, seed: 4242, noPhases: true };
  const H = new Game(cfg, FX); const C = new Game(cfg, FX);
  for (const g of [H, C]) { g.addPlayer({ name: 'H', team: g.map.order[0] }); g.addPlayer({ name: 'G', team: g.map.order[1] }); }
  const hs = new HostSync(H); H.fx = hs.wrapFx(H.fx); hs.addRemote(H.players[1]);
  const cs = new ClientSync(C, 1, FX);
  const hp = H.players[0], gp = H.players[1]; gp.boots = 2; gp.inv[3] = { id: 'shield2', n: 1, uses: 77 };
  hp.inv[4] = { id: 'shield', n: 1, uses: 50 }; hp.sel = 4; hp.ctl.use = true;
  H.ents.push({ kind: 'golem', x: hp.x + 2, y: Math.floor(hp.y), z: hp.z, hx: hp.x + 2, hz: hp.z, team: hp.team, hp: 40, max: 40, life: 100, yaw: 0.5, cd: 1, fire: 0, t: 0, scan: 9, tgt: null, src: { id: -2, team: hp.team } });
  H.ents.push({ kind: 'glue', web: true, x: hp.x + 4, y: Math.floor(hp.y), z: hp.z, team: hp.team, hp: 2, t: 0, life: 10 });
  H.step(1 / 60); let now = 0;
  for (let k = 0; k < 4; k++) { now += 0.05; cs.apply(JSON.parse(JSON.stringify(hs.snapshot(k === 0))), now); cs.frame(now, 0.05); }
  const ch = C.players[0], cg = C.players[1];
  assert.equal(ch.shieldUp, true, 'khiên giơ'); assert.equal(ch.inv[0].id, 'shield', 'đồ cầm');
  assert.equal(cg.boots, 2, 'giày'); assert.deepEqual([cg.inv[3].id, cg.inv[3].uses], ['shield2', 77], 'độ bền khiên trong túi');
  const go = C.ents.find((e) => e.kind === 'golem'); assert.ok(go && Math.abs(go.yaw - 0.5) < 0.02 && go.hp === 40, 'người đá');
  assert.ok(C.ents.some((e) => e.kind === 'glue' && e.web), 'tơ nhện');
});
