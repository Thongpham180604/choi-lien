// Thủ Giường – [tgA26] luật chơi kiểu thể loại: rồng Đột tử + nâng cấp "Rồng hộ mệnh", trứng bọ gặm, cung lực/cung lực đấm,
// kính chống nổ che khối phía sau, máy bọc giường nhiều lớp + chạy mỏ pha lê mua nâng cấp, đồng bộ mạng rồng/bọ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, ITEMS, SHOP, UPGRADES, PHASES, GEAR } from '../games/thu-giuong/data.js';
import { G } from '../games/thu-giuong/world.js';
import { Game } from '../games/thu-giuong/sim.js';
import { Bot } from '../games/thu-giuong/ai.js';
import { HostSync, ClientSync, icode, iid } from '../games/thu-giuong/netsync.js';

function pair(opt = {}) {
  const g = new Game(Object.assign({ theme: 0, nTeams: 2, seed: 3, noPhases: true }, opt));
  const a = g.addPlayer({ name: 'A', team: g.map.order[0] }), b = g.addPlayer({ name: 'B', team: g.map.order[1] });
  const C = g.map.center; const gy = G + 6;
  for (let x = C[0] - 10; x <= C[0] + 10; x++) for (let z = C[2] - 16; z <= C[2] + 8; z++) { g.world.set(x, gy - 1, z, B.ROCK); for (let y = gy; y < gy + 12; y++) g.world.set(x, y, z, 0); }
  a.x = C[0] + 0.5; a.z = C[2] + 0.5; a.y = gy; b.x = C[0] + 0.5; b.z = C[2] - 6; b.y = gy; a.yaw = 0; a.pitch = 0; b.yaw = 0;
  for (let i = 0; i < 20; i++) g.step(1 / 60);
  a.spawnProt = b.spawnProt = 0; a.iframe = b.iframe = 0; a.hp = b.hp = 20;
  return { g, a, b, C, gy };
}
const run = (g, s) => { for (let i = 0; i < s * 60; i++) g.step(1 / 60); };

test('[tgA26] dữ liệu: cung lực, cung lực đấm, trứng bọ gặm trong cửa hàng; nâng cấp Rồng hộ mệnh; mốc Đột tử có rồng', async () => {
  const { hasItemModel, buildItem } = await import('../games/thu-giuong/models.js');
  for (const id of ['bow2', 'bow3', 'bug']) { assert.ok(ITEMS[id], id); assert.ok(SHOP.some((e) => e.id === id), 'bán ' + id); assert.ok(hasItemModel(id), 'mô hình ' + id); assert.ok(buildItem(id, 1).i.length > 36); }
  assert.ok(UPGRADES.some((u) => u.id === 'dragon'));
  assert.ok(PHASES.some((p) => p.ev === 'sudden'));
});

test('[tgA26] Đột tử: mỗi đội còn sống có 1 rồng, đội mua "Rồng hộ mệnh" có 2; rồng đuổi cắn kẻ địch và phá khối đặt', () => {
  const g = new Game({ theme: 0, nTeams: 2, seed: 7 }); const [ta, tb] = g.map.order;
  const a = g.addPlayer({ name: 'A', team: ta }), b = g.addPlayer({ name: 'B', team: tb });
  a.res[2] = 10; assert.equal(g.buyUpgrade(a, 'dragon'), 'ok'); assert.equal(g.buyUpgrade(a, 'dragon'), 'max');
  g.phaseEvent(PHASES.find((p) => p.ev === 'sudden'));
  assert.equal(g.sudden, true);
  assert.equal(g.ents.filter((e) => e.kind === 'dragon' && e.team === ta).length, 2);
  assert.equal(g.ents.filter((e) => e.kind === 'dragon' && e.team === tb).length, 1);
  // rồng không bị vụ nổ / tên làm hại, không rơi vì "không có đất"
  const d0 = g.ents.find((e) => e.kind === 'dragon' && e.team === tb); g.explode(d0.x, d0.y, d0.z, 3, 6, 0, a, 'tnt');
  assert.ok(!d0.dead); assert.equal(g.entBox(d0), null);
  // rồng đội B săn A: A mất máu trong ~20 s (giữ A tại chỗ, bất tử để đếm)
  const hp0 = []; let hurt = 0; const od = g.damage.bind(g); g.damage = (q, amt, src, kind, ...r) => { if (q === a && kind === 'dragon') hurt++; return od(q, amt, src, kind, ...r); };
  for (let i = 0; i < 60 * 25 && !hurt; i++) { g.step(1 / 60); a.hp = 20; a.spawnProt = 0; hp0.push(a.hp); }
  assert.ok(hurt > 0, 'rồng cắn trúng');
  // phá khối người chơi đặt trên đường bay
  const dr = g.ents.find((e) => e.kind === 'dragon' && e.team === tb); const bx = Math.floor(dr.x), by = Math.floor(dr.y), bz = Math.floor(dr.z);
  g.world.set(bx, by, bz, B.WOOL0, 1); g.tick = 5; g.step(1 / 60); assert.equal(g.world.get(bx, by, bz), 0, 'khối bị phá');
  // đội bị loại → rồng biến mất
  g.teams[tb].alive = false; g.step(1 / 60); assert.ok(!g.ents.some((e) => e.kind === 'dragon' && e.team === tb));
});

test('[tgA26] trứng bọ gặm: ném xuống nở bọ, bọ đuổi cắn kẻ địch, hết 15 s thì chết; đánh được bọ', () => {
  const { g, a, b } = pair(); a.inv[1] = { id: 'bug', n: 2, uses: 0 }; a.sel = 1; a.pitch = -1.2;
  g.useItem(a, ITEMS.bug, a.inv[1]); assert.equal(a.inv[1].n, 1);
  run(g, 1); const bug = g.ents.find((e) => e.kind === 'bug'); assert.ok(bug, 'nở bọ'); assert.equal(bug.team, a.team);
  b.hp = 20; let hp = 20; for (let i = 0; i < 60 * 8; i++) { g.step(1 / 60); b.spawnProt = 0; if (b.hp < hp) break; }
  assert.ok(b.hp < 20, 'bọ cắn ' + b.hp);
  g.hurtEnt(bug, 2, b); assert.ok(!bug.dead); g.hurtEnt(bug, 3, b); assert.ok(bug.dead, 'bọ bị đánh chết');
  const e2 = g.spawnBug({ x: a.x, y: a.y + 0.2, z: a.z, team: a.team, owner: a }, null); assert.ok(e2); run(g, GEAR.bugLife + 0.5); assert.ok(e2.dead, 'hết giờ');
});

test('[tgA26] cung lực +25% sát thương, cung lực đấm hất xa hơn', () => {
  const shoot = (id) => { const { g, a } = pair(); a.inv[2] = { id: 'arrow', n: 8, uses: 0 }; g.shootArrow(a, 1, false, ITEMS[id]); return g.projs[g.projs.length - 1]; };
  const s0 = shoot('bow'), s2 = shoot('bow2'), s3 = shoot('bow3');
  assert.ok(Math.abs(s2.dmg / s0.dmg - 1.25) < 1e-6, 'x1.25'); assert.equal(s3.punch, 1); assert.equal(s0.punch, 0);
  const kb = (s) => { const { g, a, b } = pair(); const v0 = Math.hypot(b.vx, b.vz); g.arrowHit({ ...s, owner: a, team: a.team, hitIds: [] }, b, [0, -1]); return Math.hypot(b.vx, b.vz) - v0; };
  assert.ok(kb(s3) > kb(s0) * 1.3, 'đấm hất xa hơn');
});

test('[tgA26] vụ nổ: kính chống nổ che khối len phía sau; không có kính thì len bị phá', () => {
  const { g, C, gy } = pair(); const x = C[0], z = C[2] + 4, y = gy + 1;
  // tâm nổ ở (x+0.5, y+0.5, z-1.5); kính ở z, len ở z+1
  g.world.set(x, y, z, B.GLASS, 1); g.world.set(x, y, z + 1, B.WOOL0, 1);
  g.explode(x + 0.5, y + 0.5, z - 1.2, 3, 0, 0, null, 'tnt');
  assert.equal(g.world.get(x, y, z), B.GLASS, 'kính còn'); assert.equal(g.world.get(x, y, z + 1), B.WOOL0, 'len sau kính còn');
  g.world.set(x, y, z, 0); g.explode(x + 0.5, y + 0.5, z - 1.2, 3, 0, 0, null, 'tnt');
  assert.equal(g.world.get(x, y, z + 1), 0, 'không có kính: len bị phá');
});

test('[tgA26] máy thủ bọc giường kim tự tháp 3 lớp (lớp trong khối cứng) và đi mỏ pha lê mua nâng cấp', () => {
  const g = new Game({ theme: 0, nTeams: 2, seed: 11 }); const [ta, tb] = g.map.order;
  const p = g.addPlayer({ name: 'D', team: ta }); const bot = p.bot = new Bot(g, p, 2, 'defend'); g.addPlayer({ name: 'E', team: tb });
  const cells = bot.defenseCells(); const L = [1, 2, 3].map((k) => cells.filter((c) => c[3] === k).length);
  assert.ok(L[0] >= 6 && L[1] > L[0] && L[2] > L[1], 'lớp ' + L);
  const bd = g.map.teams[ta].bed; for (const c of cells) assert.ok(c[1] >= bd[1]);
  // đủ khối + thời gian → bọc kín lớp 1 bằng khối cứng
  p.inv[3] = { id: 'plank', n: 64, uses: 0 }; p.inv[4] = { id: 'wool', n: 64, uses: 0 }; bot.state = 'defend'; bot.t = 0;
  for (let i = 0; i < 60 * 40; i++) { g.step(1 / 60); if (bot.state !== 'defend') bot.state = 'defend'; }
  const left1 = bot.defenseCells().filter((c) => c[3] === 1).length; assert.ok(left1 <= 1, 'lớp 1 còn hở ' + left1);
  let hard = 0, n1 = 0; for (let dy = 0; dy <= 1; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const x = bd[0] + dx, y = bd[1] + dy, z = bd[2] + dz; const m = Math.min(Math.abs(x - bd[0]) + Math.abs(z - bd[2]), Math.abs(x - bd[3]) + Math.abs(z - bd[5])) + dy; if (m !== 1) continue; const b = g.world.get(x, y, z); if (b && g.world.isPlaced(x, y, z)) { n1++; if (b === B.PLANK) hard++; } }
  assert.ok(hard >= n1 - 1 && n1 >= 5, `lớp trong bằng gỗ ${hard}/${n1}`);
  // chạy mỏ pha lê
  const b2 = new Game({ theme: 0, nTeams: 2, seed: 11 }); const q = b2.addPlayer({ name: 'D', team: ta }); const qb = q.bot = new Bot(b2, q, 2, 'defend'); b2.addPlayer({ name: 'E', team: tb });
  q.inv[3] = { id: 'wool', n: 64, uses: 0 }; qb.state = 'gather'; qb.t = 100; qb.crysAt = 0; qb.defended = 2; qb.gatherT = 1e9;
  let went = false; for (let i = 0; i < 60 * 3; i++) { b2.step(1 / 60); if (qb.state === 'crys') { went = true; break; } }
  assert.ok(went, 'đi mỏ pha lê');
});

test('[tgA26] mạng: rồng và bọ gặm đồng bộ sang máy khách (vị trí nội suy, đội)', () => {
  for (const id of ['bow2', 'bow3', 'bug']) assert.equal(iid(icode(id)), id);
  const FX = Object.fromEntries(['sound', 'burst', 'hurt', 'botPing', 'hitmark', 'death', 'bedBroken', 'place', 'breakFx', 'dig', 'step', 'land', 'pickup', 'loot', 'drink', 'explosion', 'trail', 'genPop', 'trap', 'teamOut', 'teamMsg', 'announce', 'gameOver', 'stuckArrow'].map((n) => [n, () => {}]));
  const cfg = { theme: 0, nTeams: 2, seed: 4242, noPhases: true };
  const H = new Game(cfg, FX); const C = new Game(cfg, FX);
  for (const g of [H, C]) { g.addPlayer({ name: 'H', team: g.map.order[0] }); g.addPlayer({ name: 'G', team: g.map.order[1] }); }
  const hs = new HostSync(H); H.fx = hs.wrapFx(H.fx); hs.addRemote(H.players[1]);
  const cs = new ClientSync(C, 1, FX);
  H.spawnDragons(); const hp = H.players[0]; H.spawnBug({ x: hp.x, y: hp.y + 0.2, z: hp.z, team: hp.team, owner: hp }, null);
  let now = 0; for (let k = 0; k < 6; k++) { H.step(1 / 20); now += 0.05; cs.apply(JSON.parse(JSON.stringify(hs.snapshot(k === 0))), now); cs.frame(now, 0.05); }
  const hd = H.ents.filter((e) => e.kind === 'dragon'), cd = C.ents.filter((e) => e.kind === 'dragon');
  assert.equal(cd.length, hd.length); assert.ok(cd.length >= 2);
  for (const e of cd) { const h = hd.find((x) => x.team === e.team); assert.ok(Math.hypot(e.x - h.x, e.y - h.y, e.z - h.z) < 3, 'vị trí rồng'); }
  assert.ok(C.ents.some((e) => e.kind === 'bug' && e.team === hp.team), 'bọ gặm');
});

test('[tgA26] máy phát đảo nhà: đồng đội đứng cạnh máy phát cùng nhận sắt (chia tài nguyên), đứng xa thì không', () => {
  const g = new Game({ theme: 0, nTeams: 2, seed: 5, noPhases: true }); const ta = g.map.order[0];
  const a = g.addPlayer({ name: 'A', team: ta }), b = g.addPlayer({ name: 'B', team: ta }), c = g.addPlayer({ name: 'C', team: ta });
  const gn = g.gens.find((x) => x.kind === 'team' && x.team === ta); const tg = g.map.teams[ta].gen;
  for (const [p, dx] of [[a, 0], [b, 0.8], [c, 6]]) { p.x = gn.x + dx; p.z = gn.z; p.y = tg[1] + 1; }
  for (let i = 0; i < 60 * 6; i++) { g.step(1 / 60); a.x = gn.x; a.z = gn.z; b.x = gn.x + 0.8; b.z = gn.z; c.x = gn.x + 6; c.z = gn.z; for (const p of [a, b, c]) p.vx = p.vz = 0; }
  assert.ok(a.res[0] + b.res[0] >= 6, 'nhặt được sắt ' + a.res[0] + '/' + b.res[0]);
  assert.ok(Math.min(a.res[0], b.res[0]) >= 3, 'cả hai đều có');
  assert.equal(c.res[0], 0, 'đứng xa không có');
});
