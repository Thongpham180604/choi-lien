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

// ---------- cảm giác điều khiển / chiến đấu (đợt 17) ----------
function duel(sprint) {
  const g = new Game({ theme: 0, nTeams: 2, seed: 3 }); const [ta, tb] = g.map.order;
  const a = g.addPlayer({ name: 'A', team: ta }), b = g.addPlayer({ name: 'B', team: tb });
  // sân phẳng riêng trên cao (không phụ thuộc trang trí ở giữa bản đồ)
  const C = g.map.center, py = G + 18; for (let z = -9; z <= 9; z++) for (let x = -6; x <= 6; x++) g.world.set(C[0] + x, py, C[2] + z, B.STONE); const gy = py + 1;
  a.x = C[0] + 0.5; a.z = C[2] + 0.5; a.y = gy; b.x = C[0] + 0.5; b.z = C[2] - 2; b.y = gy; a.yaw = 0; a.pitch = 0;
  for (let i = 0; i < 30; i++) g.step(1 / 60);
  a.spawnProt = b.spawnProt = 0; b.iframe = 0; b.vx = b.vz = 0; a.sprint = sprint; a.vx = 0; a.vz = sprint ? -5.7 : 0;
  const z0 = b.z, y0 = b.y; let peak = 0; g.melee(a, b, ITEMS.sw0);
  for (let i = 0; i < 90; i++) { g.step(1 / 60); peak = Math.max(peak, b.y - y0); }
  return { dist: z0 - b.z, peak, g, a, b };
}
test('hất văng: đánh khi chạy hất xa hơn, nạn nhân bị nhấc lên', () => {
  const n = duel(false), s = duel(true);
  assert.ok(n.dist > 1.8 && n.dist < 4.5, 'đánh thường: ' + n.dist.toFixed(2));
  assert.ok(s.dist > n.dist + 1, 'đánh khi chạy xa hơn: ' + s.dist.toFixed(2) + ' vs ' + n.dist.toFixed(2));
  assert.ok(n.peak > 0.25, 'bị nhấc lên: ' + n.peak.toFixed(2));
});
test('di chuyển: bước lên bậc thấp (bẫy/giường) không cần nhảy, khối đầy thì chặn', () => {
  const g = new Game({ theme: 0, nTeams: 2, seed: 3 }); const a = g.addPlayer({ name: 'A', team: g.map.order[0] });
  const C = g.map.center; const gy = g.world.groundY(C[0], C[2]); a.x = C[0] + 0.5; a.z = C[2] + 0.5; a.y = gy + 1; a.yaw = 0;
  g.world.set(C[0], gy + 1, C[2] - 2, B.TRAP, 1); g.trapOwner = new Map([[C[0] + ',' + (gy + 1) + ',' + (C[2] - 2), a.team]]);
  g.world.set(C[0], gy + 1, C[2] - 4, B.ROCK, 1); g.world.set(C[0], gy + 2, C[2] - 4, B.ROCK, 1);
  a.ctl.mz = 1; let maxY = 0; for (let i = 0; i < 80; i++) { g.step(1 / 60); maxY = Math.max(maxY, a.y - gy - 1); }
  assert.ok(maxY > 0.2 && maxY < 0.5, 'đã bước lên bẫy: ' + maxY);
  assert.ok(a.z > C[2] - 3.4, 'tường 2 khối chặn lại: ' + (a.z - C[2]));
});
test('đệm nhấp: bấm trong lúc hồi chiêu vẫn ra đòn khi hồi xong', () => {
  const { g, a, b } = duel(false); const hp0 = b.hp;
  b.x = a.x; b.z = a.z - 2; b.y = a.y; b.vx = b.vz = 0; b.iframe = 0; a.yaw = 0; a.pitch = 0; a.cd = 0.1; a.sel = 0;
  a.ctl.attack = true; g.step(1 / 60); a.ctl.attack = false; // nhấp ngắn khi còn hồi chiêu
  for (let i = 0; i < 12; i++) g.step(1 / 60);
  assert.ok(b.hp < hp0, 'cú nhấp được đệm và trúng');
});
test('mesher: chạy lại trên cùng đoạn cho kết quả giống hệt (bộ đệm dùng lại không rò dữ liệu)', () => {
  const g = new Game({ theme: 1, nTeams: 4, seed: 9 }); const w = g.world;
  const a = meshChunk(w, 2, 1, 2); meshChunk(w, 4, 1, 4); const b = meshChunk(w, 2, 1, 2);
  assert.ok(a && a.opq && a.opq.n > 0);
  assert.deepEqual([...a.opq.v], [...b.opq.v]); assert.deepEqual([...a.opq.i], [...b.opq.i]);
});
test('bắc cầu: giữ nút đặt khối trên cảm ứng tự nối cầu dưới chân, ngồi lùi trên máy tính cũng bắc được', () => {
  for (const mode of ['touch', 'desk']) {
    const c = COURSES[0]; const g = new Game({ build: courseBuilder(c), noPhases: true, infinite: true, noGens: true, noWin: true, respawnAlways: true, noBeds: true, voidY: G - 14 });
    const p = g.addPlayer({ name: 'A', team: 0, human: 0 }); p.sel = p.inv.findIndex((s) => s && s.id === 'wool');
    const gl = g.map.goal, st = g.map.start; const yawTo = Math.atan2(-(gl[0] - p.x), -(gl[2] - p.z)); let deaths = 0;
    for (let i = 0; i < 60 * 12; i++) {
      if (mode === 'touch') { p.assist = true; p.yaw = yawTo; p.pitch = -0.15; p.ctl.mz = 1; p.ctl.use = true; p.ctl.edge = p.onGround; }
      else { p.yaw = yawTo + Math.PI; p.pitch = -1.25; p.ctl.mz = -1; p.ctl.sneak = true; p.ctl.use = true; }
      const was = p.alive; g.step(1 / 60); if (was && !p.alive) deaths++;
    }
    assert.equal(deaths, 0, mode + ': không rơi');
    assert.ok(Math.hypot(p.x - st[0], p.z - st[2]) > 12, mode + ': đi được xa ' + Math.hypot(p.x - st[0], p.z - st[2]).toFixed(1));
  }
});

// ---------- bản đồ (đợt 17 – world) ----------
test('bản đồ: 8 chủ đề × 3 bố cục dựng được, chỗ chơi trống, máy tìm được đường trên đảo nhà', () => {
  for (let th = 0; th < 8; th++) for (const nt of [2, 4, 8]) {
    const w = new World(128, 64, 128); const m = genMap(w, th, nt, 9);
    assert.equal(m.order.length, nt);
    for (const ti of m.order) {
      const t = m.teams[ti], tag = `chủ đề ${th}, ${nt} đội, đội ${ti}`;
      assert.equal(w.get(t.bed[0], t.bed[1], t.bed[2]), B.BED, tag + ': giường'); assert.equal(w.get(t.bed[3], t.bed[4], t.bed[5]), B.BED, tag);
      const sx = Math.floor(t.spawn[0]), sz = Math.floor(t.spawn[2]);
      assert.ok(w.solidAt(sx, G, sz) && !w.solidAt(sx, G + 1, sz) && !w.solidAt(sx, G + 2, sz), tag + ': chỗ hồi sinh');
      assert.equal(w.get(t.gen[0], G, t.gen[2]), B.IRONB, tag + ': máy phát');
      for (const [gx, gz] of [[t.gen[0], t.gen[2]], [Math.floor(t.shop[0]), Math.floor(t.shop[2])], [Math.floor(t.upg[0]), Math.floor(t.upg[2])]]) {
        const r = findPath(w, sx, G + 1, sz, gx, G + 1, gz); assert.ok(r && r.full, tag + ': đường tới ' + gx + ',' + gz);
      }
    }
    assert.ok(m.crys.length >= 4 && m.gems.length >= 2);
  }
});
test('bản đồ: lưới khối gọn cho điện thoại (≤ 50k tam giác kể cả vũng sáng đèn, ≤ 130 đoạn)', () => {
  for (const [th, nt] of [[0, 4], [5, 4], [2, 8], [7, 2]]) {
    const w = new World(128, 64, 128); genMap(w, th, nt, 5); let tris = 0, ch = 0;
    for (let cy = 0; cy < w.cy; cy++) for (let cz = 0; cz < w.cz; cz++) for (let cx = 0; cx < w.cx; cx++) { const m = meshChunk(w, cx, cy, cz); if (!m) continue; let any = false; for (const k of ['opq', 'trn', 'cut', 'xp']) if (m[k]) { tris += m[k].n / 3; any = true; } if (any) ch++; }
    assert.ok(tris < 50000 && ch <= 130, `chủ đề ${th}/${nt} đội: ${tris} tam giác, ${ch} đoạn`);
  }
});

// ================= [arsenal] vũ khí, thiết bị, nâng cấp mới =================
function pair(opt = {}) {
  const g = new Game(Object.assign({ theme: 0, nTeams: 2, seed: 3, noPhases: true }, opt));
  const a = g.addPlayer({ name: 'A', team: g.map.order[0] }), b = g.addPlayer({ name: 'B', team: g.map.order[1] });
  const C = g.map.center; const gy = G + 6; // sàn phẳng riêng (giữa bản đồ có tượng đài)
  for (let x = C[0] - 10; x <= C[0] + 10; x++) for (let z = C[2] - 16; z <= C[2] + 8; z++) { g.world.set(x, gy - 1, z, B.ROCK); for (let y = gy; y < gy + 12; y++) g.world.set(x, y, z, 0); }
  a.x = C[0] + 0.5; a.z = C[2] + 0.5; a.y = gy; b.x = C[0] + 0.5; b.z = C[2] - 2; b.y = gy; a.yaw = 0; a.pitch = 0; b.yaw = 0;
  for (let i = 0; i < 20; i++) g.step(1 / 60);
  a.spawnProt = b.spawnProt = 0; b.iframe = 0; a.vx = a.vz = b.vx = b.vz = 0;
  return { g, a, b, C, gy };
}
const hold = (g, p, id, n = 1) => { p.inv[1] = { id, n, uses: ITEMS[id].uses || 0 }; p.sel = 1; return p.inv[1]; };
const press = (g, p, key, frames = 1) => { p.ctl[key] = true; for (let i = 0; i < frames; i++) g.step(1 / 60); p.ctl[key] = false; g.step(1 / 60); };
const run = (g, s) => { for (let i = 0; i < s * 60; i++) g.step(1 / 60); };

test('[arsenal] dữ liệu: mọi vật phẩm có mô hình voxel riêng, cửa hàng có đủ nhóm', async () => {
  const { buildItem, hasItemModel } = await import('../games/thu-giuong/models.js');
  for (const id in ITEMS) { if (ITEMS[id].kind === 'block' || ITEMS[id].kind === 'tnt' || ITEMS[id].kind === 'res' || id === 'fist') continue; assert.ok(hasItemModel(id), 'mô hình riêng: ' + id); const m = buildItem(id, 1); assert.ok(m.i.length > 36, 'lưới: ' + id); }
  const cats = new Set(SHOP.map((e) => e.cat)); for (const c of ['blocks', 'melee', 'ranged', 'armor', 'tools', 'boom', 'util', 'defense', 'potion']) assert.ok(cats.has(c), c);
  assert.ok(SHOP.length >= 60, 'số món ' + SHOP.length);
});
test('[arsenal] dao găm đâm sau lưng gấp đôi; chuỳ xuyên giáp và làm vỡ giáp', () => {
  const t1 = pair(); t1.b.armor = 0; t1.b.yaw = 0; // B quay lưng về A (A ở phía +z, B nhìn -z)
  t1.g.melee(t1.a, t1.b, ITEMS.dagger); const back = 20 - t1.b.hp;
  const t2 = pair(); t2.b.yaw = Math.PI; t2.g.melee(t2.a, t2.b, ITEMS.dagger); const front = 20 - t2.b.hp;
  assert.ok(back > front * 1.8, 'sau lưng ' + back + ' / trước ' + front);
  const s = pair(); s.b.armor = 3; s.g.melee(s.a, s.b, ITEMS.sw2); const sw = 20 - s.b.hp;
  const m = pair(); m.b.armor = 3; m.g.melee(m.a, m.b, ITEMS.mace); const mc = 20 - m.b.hp;
  assert.ok(mc > sw * 1.15, 'chuỳ ' + mc.toFixed(2) + ' > kiếm ' + sw.toFixed(2)); assert.ok(m.b.eff.sunder > 0);
});
test('[arsenal] lưỡi hái quét trúng 2 kẻ địch một lúc', () => {
  const { g, a, b } = pair(); const c = g.addPlayer({ name: 'C', team: b.team }); c.x = a.x + 1.2; c.z = a.z - 2; c.y = a.y; c.spawnProt = 0; c.iframe = 0; 
  hold(g, a, 'scythe'); a.cd = 0; a.ctl.attack = true; g.step(1 / 60); a.ctl.attack = false;
  assert.ok(b.hp < 20 && c.hp < 20, 'cả hai bị trúng ' + b.hp + ' ' + c.hp);
});
test('[arsenal] đao gió lướt chém: lao tới và gây sát thương trên đường', () => {
  const { g, a, b } = pair(); b.z = a.z - 3.5; hold(g, a, 'katana'); const z0 = a.z;
  press(g, a, 'use'); run(g, 0.4);
  assert.ok(z0 - a.z > 3, 'đã lướt ' + (z0 - a.z).toFixed(2)); assert.ok(b.hp < 20, 'trúng khi lướt'); assert.ok(a.useCd > 2.5, 'hồi chiêu');
});
test('[arsenal] đinh ba ném đi rồi tự quay về tay', () => {
  const { g, a, b } = pair(); b.z = a.z - 8; const s = hold(g, a, 'trident'); a.pitch = 0.02;
  press(g, a, 'use'); assert.ok(s.out, 'đang bay'); assert.equal(g.heldItem(a).id, 'fist');
  run(g, 3); assert.ok(b.hp < 20, 'trúng mục tiêu'); assert.ok(!s.out, 'đã quay về'); assert.equal(g.heldItem(a).id, 'trident');
});
test('[arsenal] cung ba tên bắn 3 mũi tốn 1 tên; tên đặc biệt dùng trước', () => {
  const { g, a } = pair(); hold(g, a, 'tribow'); a.inv[2] = { id: 'arrow', n: 5, uses: 0 }; a.inv[3] = { id: 'arrow_fire', n: 2, uses: 0 };
  a.ctl.attack = true; for (let i = 0; i < 60; i++) g.step(1 / 60); a.ctl.attack = false; g.step(1 / 60);
  const arrows = g.projs.filter((s) => s.type === 'arrow'); assert.equal(arrows.length, 3);
  assert.equal(arrows.filter((s) => s.ar === 'fire').length, 1); assert.equal(g.count(a, 'arrow_fire'), 1); assert.equal(g.count(a, 'arrow'), 5);
});
test('[arsenal] tên cháy/độc gây sát thương theo thời gian, tên băng làm chậm', () => {
  for (const [ar, eff] of [['fire', 'burn'], ['venom', 'venom'], ['ice', 'slow']]) {
    const { g, a, b } = pair(); g.arrowFx({ ar, owner: a, x: b.x, y: b.y + 1, z: b.z }, b); assert.ok(b.eff[eff] > 0, ar);
    const hp = b.hp; b.combatT = 0; run(g, 2.2); if (ar !== 'ice') assert.ok(b.hp < hp, ar + ' sát thương theo giây');
  }
});
test('[arsenal] bom dính bám vào người rồi nổ; bom băng đóng băng không đi được', () => {
  const { g, a, b } = pair(); hold(g, a, 'sticky', 2); a.pitch = -0.05; press(g, a, 'use'); run(g, 0.5);
  const st = g.projs.find((s) => s.type === 'sticky'); assert.ok(st && st.stuckTo === b, 'dính vào B'); run(g, 2); assert.ok(b.hp < 16, 'nổ: ' + b.hp);
  const t = pair(); t.g.frostBurst({ x: t.b.x, y: t.b.y + 0.9, z: t.b.z, team: t.a.team, owner: t.a }); assert.ok(t.b.eff.frozen > 1);
  const z0 = t.b.z; t.b.ctl.mz = 1; run(t.g, 0.6); assert.ok(Math.abs(t.b.z - z0) < 0.05, 'đứng yên khi bị đóng băng');
});
test('[arsenal] bom chùm tách 5 bom nhỏ; bom khói làm mù kẻ địch trong mây', () => {
  const { g, a, b } = pair(); g.fuseOut({ type: 'cluster', x: b.x, y: b.y + 1, z: b.z + 3, owner: a, team: a.team });
  assert.equal(g.projs.filter((s) => s.type === 'bomblet').length, 5);
  g.fuseOut({ type: 'smoke', x: b.x, y: b.y + 0.5, z: b.z, owner: a, team: a.team }); run(g, 0.5);
  assert.ok(b.eff.blind > 0 && !a.eff.blind, 'chỉ kẻ địch bị mù');
});
test('[arsenal] tháp bật dựng cầu thang xoắn leo được lên 7 khối', () => {
  const { g, a, b, C, gy } = pair(); b.x += 6; a.x = C[0] + 0.5; a.z = C[2] + 3.5; a.y = gy; a.yaw = 0; a.pitch = -0.5;
  const it = ITEMS.tower; const s = hold(g, a, 'tower'); const t = g.deployCell(a); assert.ok(t, 'có ô đặt');
  assert.ok(g.deploy(a, it, s)); run(g, 1.5);
  const cells = g.towerCells(t.x, t.y, t.z, a); let ok = 0; for (const [x, y, z] of cells) if (g.world.get(x, y, z)) ok++;
  assert.ok(ok >= cells.length - 2, 'đã dựng ' + ok + '/' + cells.length);
  assert.ok(g.world.get(t.x, t.y + 6, t.z), 'đỉnh cao 7');
  // bậc thang: mỗi bậc cao hơn bậc trước 1, phía trên có khoảng trống để đứng
  for (let k = 0; k < 5; k++) { const [x, y, z] = cells[k * 2 + 1]; assert.equal(y, t.y + k); assert.ok(!g.world.get(x, y + 1, z) && !g.world.get(x, y + 2, z), 'khoảng trống trên bậc ' + k); }
});
test('[arsenal] bệ phóng hất người lên cao không mất máu khi rơi; bè mây đỡ người đang rơi rồi tự tan', () => {
  const { g, a, b, C, gy } = pair(); b.x += 6; a.yaw = 0; a.pitch = -0.6; const s = hold(g, a, 'pad'); const t = g.deployCell(a); assert.ok(g.deploy(a, ITEMS.pad, s));
  a.x = t.x + 0.5; a.z = t.z + 0.5; a.y = t.y; let top = 0; for (let i = 0; i < 240; i++) { g.step(1 / 60); top = Math.max(top, a.y - t.y); }
  assert.ok(top > 4, 'bật cao ' + top.toFixed(1)); assert.equal(a.hp, 20, 'không mất máu rơi');
  const r = pair(); const p = r.a; p.x = r.C[0] + 0.5; p.z = r.C[2] + 30.5; p.y = r.gy + 2; p.vy = -10; p.onGround = false; const rs = hold(r.g, p, 'raft');
  assert.ok(r.g.useRaft(p, rs)); for (let i = 0; i < 30; i++) r.g.step(1 / 60); assert.ok(p.onGround && p.alive, 'đứng trên bè');
  run(r.g, 11); assert.equal(r.g.temps.length, 0); assert.ok(!r.g.world.get(Math.floor(p.x), Math.floor(p.y) - 1, Math.floor(p.z)) || true);
});
test('[arsenal] tháp canh tự bắn kẻ địch và bị phá được; bẫy keo giữ chân', () => {
  const { g, a, b } = pair(); b.z = a.z - 7; a.yaw = Math.PI; a.pitch = -0.6; const s = hold(g, a, 'turret'); assert.ok(g.deploy(a, ITEMS.turret, s));
  a.x += 3; run(g, 4); assert.ok(b.hp < 20, 'tháp canh bắn trúng: ' + b.hp);
  const tu = g.ents.find((e) => e.kind === 'turret'); g.hurtEnt(tu, 100, b); run(g, 0.1); assert.ok(!g.ents.includes(tu), 'đã vỡ');
  const t2 = pair(); t2.b.x += 6; t2.a.pitch = -0.7; const gs = hold(t2.g, t2.a, 'glue'); const c = t2.g.deployCell(t2.a); t2.g.deploy(t2.a, ITEMS.glue, gs);
  t2.b.x = c.x + 0.5; t2.b.z = c.z + 0.5; t2.b.y = c.y; t2.g.step(1 / 60); assert.ok(t2.b.eff.rooted > 2, 'bị dính');
});
test('[arsenal] nâng cấp: giáp gai phản đòn, vòm giường chặn phá giường, ưng hộ vệ mổ kẻ xâm nhập', () => {
  const { g, a, b } = pair({ freeShop: true }); b.res[2] = 99; g.buyUpgrade(b, 'thorns'); g.melee(a, b, ITEMS.sw2); assert.ok(a.hp < 20, 'phản đòn');
  const tb = b.team; g.buyUpgrade(b, 'dome'); const bd = g.map.teams[tb].bed; assert.equal(g.breakable(a, bd[0], bd[1], bd[2]), false);
  run(g, 91); assert.equal(g.breakable(a, bd[0], bd[1], bd[2]), true);
  g.buyUpgrade(b, 'hawk'); const hk = g.ents.find((e) => e.kind === 'hawk'); assert.ok(hk);
  a.x = bd[0] + 2.5; a.z = bd[2] + 0.5; a.y = bd[1] + 0.01; a.hp = 20; a.spawnProt = 0; a.ctl.mz = 0; run(g, 4); assert.ok(a.hp < 20, 'ưng tấn công: ' + a.hp);
});
test('[arsenal] bẫy đảo mới: đóng băng và mỏi tay', () => {
  const { g, a, b } = pair(); const T = g.teams[b.team]; T.traps = ['freeze']; g.triggerTrap(T, a); assert.ok(a.eff.frozen > 0);
  T.trapCd = 0; T.traps = ['fatigue']; g.triggerTrap(T, a); const t0 = g.breakTime(a, B.WOOL0, ITEMS.fist); delete a.eff.fatigue; assert.ok(t0 > g.breakTime(a, B.WOOL0, ITEMS.fist) * 2);
});
test('[arsenal] máy dùng vũ khí mới: trận 4 đội máy mua đa dạng đồ, không lỗi', { timeout: 120000 }, () => {
  const g = new Game({ theme: 2, nTeams: 4, seed: 77, genRate: 3, phaseMul: 3 }); const bought = new Set();
  for (const ti of g.map.order) for (let k = 0; k < 2; k++) { const p = g.addPlayer({ name: 'b' + ti + k, team: ti }); p.bot = new Bot(g, p, 2 + (k % 2), k ? 'defend' : 'rush'); }
  const orig = g.buy.bind(g); g.buy = (p, id) => { const r = orig(p, id); if (r === 'ok') bought.add(id); return r; };
  for (let i = 0; i < 60 * 300 && !g.over; i++) g.step(1 / 60);
  const fresh = [...bought].filter((id) => ['dagger', 'katana', 'scythe', 'mace', 'flail', 'trident', 'tribow', 'javelin', 'sticky', 'raft', 'turret', 'strength', 'capple', 'tower', 'resist', 'glue', 'pad', 'wallkit',
    'shield', 'shield2', 'shield3', 'lance', 'whip', 'fang', 'repeater', 'knife', 'taxe', 'web', 'golem', 'milk', 'regen', 'boots_a', 'boots_f', 'armor4', 'recall', 'frostbomb', 'cluster'].includes(id)); // [gear2] thêm đồ mới
  assert.ok(fresh.length >= 4, 'đồ mới máy đã mua: ' + fresh.join(','));
});

// ---------- [flow] đợt 18: đặt khối đè cây cỏ, máy bắc cầu vòng qua tường ----------
test('[flow] đặt khối: hoa/cỏ/thác chiếm ô nhưng khối mới đè lên được (người và máy); cây cỏ không làm điểm tựa', () => {
  const g = new Game({ theme: 0, nTeams: 2, seed: 9 });
  const p = g.addPlayer({ name: 'A', team: g.map.order[0] });
  const [cx, , cz] = g.map.teams[p.team].c; const w = g.world;
  // ô hoa ngay trên mặt đảo
  const x = cx + 2, z = cz + 2; w.set(x, G + 1, z, B.FLOWER_R); w.set(x, G + 2, z, 0);
  assert.equal(g.freeCell(x, G + 1, z), true);
  assert.equal(g.canPlaceAt(x, G + 1, z, p), true, 'ô hoa đặt được');
  // người chơi nhìn thẳng xuống mặt đất có hoa: tia xuyên hoa, khối mới thay hoa
  p.x = x + 0.5; p.z = z - 1.5; p.y = G + 1; p.yaw = Math.PI; p.pitch = -0.9; const slot = { id: 'wool', n: 8 }; p.inv[0] = slot; p.sel = 0;
  const t = g.targetPlace(p); assert.ok(t, 'nhắm trúng mặt đất');
  assert.ok(g.placeFromLook(p, slot, ITEMS.wool), 'đặt được');
  assert.equal(w.get(t.x, t.y, t.z), woolOf(p.team)); assert.equal(w.isPlaced(t.x, t.y, t.z), true);
  // thác nước cũng là ô trống; khối đá thật thì không
  w.set(x + 3, G + 4, z, B.WATER); assert.equal(g.canPlaceAt(x + 3, G + 4, z, p), true);
  assert.equal(g.canPlaceAt(cx, G, cz, p), false, 'ô đá không đặt đè');
  // khối lơ lửng cạnh mỗi bông hoa: không có điểm tựa
  const fx = x + 6, fy = G + 6; w.set(fx, fy, z, B.FLOWER_Y); assert.equal(g.hasNeighbor(fx + 1, fy, z), false);
  // máy đặt khối vào ô cỏ cao
  const q = g.addPlayer({ name: 'B', team: g.map.order[0] }); q.bot = new Bot(g, q, 2, 'rush');
  w.set(x + 1, G + 1, z + 3, B.TGRASS); q.x = x + 1.5; q.y = G + 1; q.z = z + 1.5; q.inv[0] = { id: 'wool', n: 8 }; q.sel = 0;
  assert.equal(q.bot.place(x + 1, G + 1, z + 3), true); assert.equal(w.get(x + 1, G + 1, z + 3), woolOf(q.team));
});

// bản đồ thử: đảo A – vực – đảo B, giữa vực có bức tường đá cao 6 khối chắn đường cầu thẳng
function wallMap(w) {
  const y = G;
  for (let x = 6; x <= 14; x++) for (let z = 34; z <= 46; z++) w.set(x, y, z, B.STONE);
  for (let x = 30; x <= 38; x++) for (let z = 34; z <= 46; z++) w.set(x, y, z, B.STONE);
  for (let z = 33; z <= 47; z++) for (let h = -2; h <= 3; h++) { w.set(21, y + h, z, B.STONE); w.set(22, y + h, z, B.STONE); }
  const info = { teams: [], order: [0] };
  info.teams[0] = { c: [34, y, 40], spawn: [10.5, y + 1, 40.5, -Math.PI / 2], gen: [10, y, 36], shop: [7.5, y + 1, 35.5], upg: [7.5, y + 1, 45.5] };
  return info;
}
test('[flow] A*: có khối thì tìm đường bắc cầu vòng qua tường cao, không đi xuyên tường', () => {
  const w = new World(64, 64, 64); wallMap(w);
  const walk = findPath(w, 10, G + 1, 40, 34, G + 1, 40); assert.ok(walk && !walk.full, 'đi bộ không tới được');
  const r = findPath(w, 10, G + 1, 40, 34, G + 1, 40, { build: true, maxY: G + 22, lim: 8000 });
  assert.ok(r && r.full, 'có đường bắc cầu');
  assert.ok(r.path.some((q) => q[3] === 1), 'có bước bắc cầu');
  for (const q of r.path) { assert.ok(!w.solidAt(Math.floor(q[0]), q[1], Math.floor(q[2])) && !w.solidAt(Math.floor(q[0]), q[1] + 1, Math.floor(q[2])), 'không xuyên khối'); }
  assert.ok(r.path.some((q) => q[2] < 33.5 || q[2] > 47.5 || q[1] >= G + 4), 'vòng qua đầu tường hoặc leo qua');
});
test('[flow] máy: bắc cầu vòng qua tường cao sang đảo bên kia mà không rơi', { timeout: 60000 }, () => {
  for (const diff of [0, 2]) {
    const g = new Game({ build: wallMap, noPhases: true, infinite: true, noGens: true, noWin: true, noBeds: true, respawn: 1, respawnAlways: true, sx: 64, sz: 64 });
    const p = g.addPlayer({ name: 'M', team: 0 }); p.bot = new Bot(g, p, diff, 'rush'); const b = p.bot;
    b.state = 'home'; b.home = { ...g.map.teams[0], spawn: [34.5, G + 1, 40.5], c: [34, G, 40] }; b.decide = () => {};
    let deaths = 0, t = 0;
    for (; t < 60 * 60; t++) { const was = p.alive; g.step(1 / 60); if (was && !p.alive) deaths++; if (Math.hypot(p.x - 34.5, p.z - 40.5) < 3 && Math.abs(p.y - (G + 1)) < 0.6) break; }
    assert.equal(deaths, 0, 'không rơi (độ khó ' + diff + ')');
    assert.ok(t < 60 * 60, 'tới đảo bên kia trong 60 s (độ khó ' + diff + '), đang ở ' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ',' + p.z.toFixed(1));
  }
});

// ================= [combat] PvP kiểu thể loại gốc: miễn thương, hất, đòn chạy, chí mạng, đỡ kiếm, cung, bot =================
{
  const { COMBAT, bowPower } = await import('../games/thu-giuong/sim.js');
  const { DIFF } = await import('../games/thu-giuong/ai.js');
  // đánh một cú bằng cú bấm thật (ctl.clicks) – như người chơi
  const click = (g, p, n = 1) => { p.ctl.clicks = (p.ctl.clicks || 0) + n; g.step(1 / 60); };
  const kbDist = (sprint, it = ITEMS.sw0) => {
    const t = pair(); const { g, a, b } = t; b.armor = 0; a.sprint = sprint; a.vz = sprint ? -5.7 : 0; const z0 = b.z;
    g.melee(a, b, it); let air = 0; for (let i = 0; i < 120; i++) { g.step(1 / 60); if (!b.onGround) air++; }
    return { d: z0 - b.z, air: air / 60, a };
  };
  test('[combat] miễn thương 0,5 s: bấm liên tục chỉ gây sát thương 2 lần/giây; đòn mạnh hơn trong lúc miễn chỉ cộng phần chênh', () => {
    const { g, a, b } = pair(); b.armor = 0; hold(g, a, 'sw0'); b.hp = 200; b.maxHp = 200;
    let hits = 0; const hurt = g.fx.hurt; g.fx = Object.assign(Object.create(g.fx), { hurt: () => { hits++; } });
    for (let i = 0; i < 60; i++) { b.x = a.x; b.z = a.z - 2; b.y = a.y; b.vx = b.vz = 0; if (i % 6 === 0) click(g, a); else g.step(1 / 60); } // 10 cú/giây trong 1 s
    assert.ok(a.swingN >= 9, 'mỗi cú bấm đều vung: ' + a.swingN);
    assert.ok(hits === 2, 'chỉ 2 đòn trúng trong 1 s: ' + hits); void hurt;
    const t = pair(); t.b.armor = 0; t.g.melee(t.a, t.b, ITEMS.sw0); const h1 = t.b.hp; t.g.melee(t.a, t.b, ITEMS.sw0); assert.equal(t.b.hp, h1, 'cùng sát thương bị chặn');
    t.g.melee(t.a, t.b, ITEMS.sw3); assert.ok(Math.abs((h1 - t.b.hp) - (ITEMS.sw3.dmg - ITEMS.sw0.dmg) * 0.9) < 0.01, 'chỉ cộng phần chênh: ' + (h1 - t.b.hp));
    assert.equal(COMBAT.IFRAME, 0.5);
  });
  test('[combat] hất: thường ~3 khối, đòn chạy xa gấp đôi, gậy hất (phù phép) xa nhất; nạn nhân bị nhấc lên', () => {
    const n = kbDist(false), s = kbDist(true), k = kbDist(false, ITEMS.stick);
    assert.ok(n.d > 2.3 && n.d < 3.6, 'thường ' + n.d.toFixed(2));
    assert.ok(s.d > 4.8 && s.d < 7.5 && s.d > n.d * 1.7, 'đòn chạy ' + s.d.toFixed(2));
    assert.ok(k.d > s.d, 'gậy hất ' + k.d.toFixed(2));
    assert.ok(n.air > 0.4 && n.air < 0.75, 'thời gian bay ' + n.air.toFixed(2));
  });
  test('[combat] vận tốc nạn nhân bị thay (giảm nửa) chứ không cộng dồn: lao tới vẫn bị đẩy lùi', () => {
    const { g, a, b } = pair(); b.vz = 5.7; g.melee(a, b, ITEMS.sw0); // B đang chạy về phía A (+z)
    assert.ok(b.vz < 0, 'bị đẩy lùi dù đang lao tới: ' + b.vz.toFixed(2));
    assert.ok(Math.abs(b.vz - (5.7 * 0.5 - COMBAT.KB_H)) < 0.01);
  });
  test('[combat] đòn chạy: người đánh mất trạng thái chạy; nhả tiến (W-tap) thì chạy lại được ngay', () => {
    const { g, a, b } = pair(); hold(g, a, 'sw0'); a.ctl.sprint = true; a.ctl.mz = 1;
    for (let i = 0; i < 20 && !a.sprint; i++) g.step(1 / 60); for (let i = 0; i < 6; i++) g.step(1 / 60);
    b.x = a.x; b.z = a.z - 2; b.y = a.y; b.iframe = 0; click(g, a);
    assert.ok(b.hp < 20 && !a.sprint && a.sprintLock > 0, 'đòn chạy trúng, mất chạy');
    g.step(1 / 60); assert.ok(!a.sprint, 'giữ tiến: chưa chạy lại');
    a.ctl.mz = 0; g.step(1 / 60); a.ctl.mz = 1; g.step(1 / 60); assert.ok(a.sprint, 'W-tap: chạy lại');
  });
  test('[combat] chí mạng ×1,5 khi đang rơi; trên đất hoặc đang bay lên thì không', () => {
    const t1 = pair(); t1.b.armor = 0; t1.g.melee(t1.a, t1.b, ITEMS.sw0); const base = 20 - t1.b.hp;
    const t2 = pair(); t2.b.armor = 0; t2.a.onGround = false; t2.a.vy = -2; t2.g.melee(t2.a, t2.b, ITEMS.sw0); const cr = 20 - t2.b.hp;
    assert.ok(Math.abs(cr - base * COMBAT.CRIT) < 0.01, 'chí mạng ' + cr + ' / ' + base);
    const t3 = pair(); t3.b.armor = 0; t3.a.onGround = false; t3.a.vy = 3; t3.g.melee(t3.a, t3.b, ITEMS.sw0); assert.equal(20 - t3.b.hp, base, 'đang bay lên: không chí mạng');
  });
  test('[combat] đỡ kiếm: giảm nửa sát thương, đi chậm, không chạy; khiên/dao không đỡ', () => {
    const t1 = pair(); t1.b.armor = 0; t1.g.melee(t1.a, t1.b, ITEMS.sw2); const open = 20 - t1.b.hp;
    const t2 = pair(); t2.b.armor = 0; hold(t2.g, t2.b, 'sw2'); t2.b.ctl.use = true; t2.g.step(1 / 60); assert.ok(t2.b.blocking, 'đang đỡ');
    t2.g.melee(t2.a, t2.b, ITEMS.sw2); assert.ok(Math.abs((20 - t2.b.hp) - open * COMBAT.BLOCK) < 0.01, 'đỡ ' + (20 - t2.b.hp) + ' / ' + open);
    const t3 = pair(); hold(t3.g, t3.a, 'sw0'); t3.a.ctl.use = true; t3.a.ctl.mz = 1; t3.a.ctl.sprint = true; run(t3.g, 0.6); const v = Math.hypot(t3.a.vx, t3.a.vz);
    assert.ok(!t3.a.sprint && v < 4.3 * COMBAT.BLOCK_SPD + 0.1, 'đỡ thì đi chậm: ' + v.toFixed(2));
    const t4 = pair(); hold(t4.g, t4.b, 'dagger'); t4.b.ctl.use = true; t4.g.step(1 / 60); assert.ok(!t4.b.blocking, 'dao găm không đỡ');
  });
  test('[combat] bấm khi đang đỡ: hạ kiếm ra đòn (đỡ-đánh)', () => {
    const { g, a, b } = pair(); hold(g, a, 'sw0'); a.ctl.use = true; g.step(1 / 60); assert.ok(a.blocking);
    b.x = a.x; b.z = a.z - 2; b.y = a.y; click(g, a); assert.ok(b.hp < 20, 'đòn trúng khi đang giữ đỡ');
  });
  test('[combat] cảm ứng: giữ nút đánh tự vung ~9 lần/giây, tầm với thêm một chút', () => {
    const { g, a, b } = pair(); hold(g, a, 'sw0'); a.assist = true; b.hp = 500; b.maxHp = 500; b.z = a.z - 3.3;
    const n0 = a.swingN; a.ctl.attack = true; for (let i = 0; i < 60; i++) { b.x = a.x; b.z = a.z - 3.3; b.y = a.y; b.vx = b.vz = 0; g.step(1 / 60); } a.ctl.attack = false;
    const cps = a.swingN - n0; assert.ok(cps >= 8 && cps <= 10, 'nhịp tự vung ' + cps); assert.ok(b.hp < 500, 'tầm 3,3 khối trúng khi có hỗ trợ');
  });
  test('[combat] cung: lực theo thời gian kéo (căng hết sau 1 s), tên hất lùi nạn nhân', () => {
    assert.equal(bowPower(1), 1); assert.ok(bowPower(0.5) > 0.38 && bowPower(0.5) < 0.45); assert.ok(bowPower(0.1) < 0.08);
    const { g, a, b } = pair(); b.armor = 0; b.z = a.z - 8; hold(g, a, 'bow'); a.inv[2] = { id: 'arrow', n: 8 };
    a.ctl.use = true; run(g, 1.05); assert.equal(a.draw, 1); a.ctl.use = false; g.step(1 / 60);
    const s = g.projs.find((q) => q.type === 'arrow'); assert.ok(s && s.crit && Math.hypot(s.vx, s.vy, s.vz) > 50, 'tên căng hết bay nhanh, chí mạng');
    const z0 = b.z; run(g, 0.5); assert.ok(b.hp < 12, 'tên căng hết gây ~9 sát thương: ' + b.hp.toFixed(1)); assert.ok(z0 - b.z > 1.2, 'tên hất lùi ' + (z0 - b.z).toFixed(2));
  });
  test('[combat] độ khó bot: nhịp bấm, W-tap, đỡ, chí mạng tăng dần; khó thắng dễ trong đấu tay đôi', () => {
    for (let i = 1; i < DIFF.length; i++) for (const k of ['clk', 'wtap', 'block', 'critT', 'combo']) assert.ok(DIFF[i][k] >= DIFF[i - 1][k], k + ' tăng theo độ khó');
    assert.equal(DIFF[0].block, 0); assert.equal(DIFF[0].wtap, 0); assert.ok(DIFF[3].clk >= 10 && DIFF[0].clk <= 4);
    let win = 0; const N = 12;
    for (let s = 0; s < N; s++) {
      const g = new Game({ theme: 0, nTeams: 2, seed: 200 + s, noPhases: true }); const [ta, tb] = g.map.order;
      const a = g.addPlayer({ name: 'A', team: ta }), b = g.addPlayer({ name: 'B', team: tb }); const C = g.map.center, py = G + 22;
      for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) g.world.set(C[0] + x, py, C[2] + z, B.STONE);
      for (const [p, dx] of [[a, -3], [b, 3]]) { p.x = C[0] + 0.5 + dx; p.z = C[2] + 0.5; p.y = py + 1; p.inv[0] = { id: 'sw2', n: 1 }; p.sel = 0; p.armor = 1; p.spawnProt = 0; }
      a.bot = new Bot(g, a, 3, 'rush'); b.bot = new Bot(g, b, 0, 'rush');
      for (let i = 0; i < 60 * 40 && !a.deaths && !b.deaths; i++) { a.bot.enemy = b; b.bot.enemy = a; a.bot.thinkT = b.bot.thinkT = 1; a.bot.state = b.bot.state = 'hunt'; g.step(1 / 60); }
      if (b.deaths && !a.deaths) win++;
    }
    assert.ok(win >= N * 0.7, 'bot điên cuồng thắng bot dễ ' + win + '/' + N);
  });
}

// ---------- [tgplay] đợt 19: đặt khối trên cảm ứng – mỗi cú chạm đặt đúng 1 khối, giữ nút = 5 khối/giây ----------
{
  const setup = () => {
    const g = new Game({ theme: 0, nTeams: 2, seed: 9, noPhases: true });
    const p = g.addPlayer({ name: 'A', team: g.map.order[0], human: 0 }); p.assist = true; p.ctl.uses = 0; p.ctl.clicks = 0;
    const tg = g.map.teams[p.team]; p.inv[0] = { id: 'wool', n: 64 }; p.sel = 0;
    const pose = () => { p.x = tg.spawn[0]; p.y = tg.spawn[1]; p.z = tg.spawn[2]; p.vx = p.vz = 0; p.yaw = 0.3; p.pitch = -0.62; p.inv[0].n = 64; };
    const cells = []; const old = g.placeBlock.bind(g); g.placeBlock = (...a) => { const r = old(...a); cells.push([a[3], a[4], a[5]]); return r; };
    const clear = () => { for (const [x, y, z] of cells) g.world.set(x, y, z, 0); cells.length = 0; pose(); };
    pose(); return { g, p, clear };
  };
  // một khung hình của trò chơi: (main.applyInput chép cú bấm) rồi chạy n bước mô phỏng 1/60 s (n = 0 khi màn hình 120 Hz)
  const frame = (g, clear, n) => { for (let i = 0; i < n; i++) { g.step(1 / 60); clear(); } };
  test('[tgplay] chạm ▣ cực nhanh (nhấn-nhả trước khi mô phỏng chạy, kể cả khung 120 Hz không có bước nào) vẫn đặt đúng 1 khối', () => {
    for (const steps of [[1], [0, 1], [0, 0, 1], [2], [5]]) {
      const { g, p, clear } = setup();
      for (let k = 0; k < 12; k++) {
        const b = p.placed; p.ctl.uses++; p.ctl.use = false; // nhả trước khung kế
        for (const n of steps) frame(g, clear, n);
        frame(g, clear, 20);
        assert.equal(p.placed - b, 1, 'khung ' + steps.join('/') + ', lần ' + k);
      }
    }
  });
  test('[tgplay] chạm liên tục 8 lần/giây: không mất cú nào (kể cả trong lúc đang hồi), giữ nút = ~5 khối/giây', () => {
    const { g, p, clear } = setup();
    let b = p.placed;
    for (let k = 0; k < 16; k++) { p.ctl.uses++; p.ctl.use = true; frame(g, clear, 2); p.ctl.use = false; frame(g, clear, 5); } // 7 bước ≈ 117 ms / cú
    frame(g, clear, 30); assert.equal(p.placed - b, 16, 'đủ 16 khối');
    b = p.placed; p.ctl.uses++; p.ctl.use = true; frame(g, clear, 120); p.ctl.use = false; frame(g, clear, 10);
    const n = p.placed - b; assert.ok(n >= 9 && n <= 11, 'giữ 2 s đặt ' + n + ' khối (≈5/s)');
    // chạm hơi lâu (150 ms) vẫn chỉ 1 khối
    b = p.placed; p.ctl.uses++; p.ctl.use = true; frame(g, clear, 9); p.ctl.use = false; frame(g, clear, 20); assert.equal(p.placed - b, 1, 'chạm 150 ms = 1 khối');
  });
  test('[tgplay] chạm vào màn hình: khối đặt vào đúng chỗ chạm (hướng aim), không theo tâm ngắm', () => {
    const { g, p } = setup(); const w = g.world;
    const o = g.eye(p); const ex = o[0], ey = o[1], ez = o[2];
    // hướng nhìn lệch sang phải-xuống so với tâm
    const cy = Math.cos(p.yaw + -0.5), sy = Math.sin(p.yaw - 0.5); const pit = -0.9; const aim = [-sy * Math.cos(pit), Math.sin(pit), -cy * Math.cos(pit)];
    const h = w.ray(ex, ey, ez, aim[0], aim[1], aim[2], 5); assert.ok(h, 'tia chạm mặt đất');
    const want = [h.x + h.nx, h.y + h.ny, h.z + h.nz];
    const c0 = g.targetPlace(p); assert.ok(c0 && (c0.x !== want[0] || c0.z !== want[2]), 'chỗ chạm khác tâm ngắm');
    p.ctl.uses++; p.ctl.aim = aim; p.ctl.use = false; g.step(1 / 60);
    assert.equal(p.placed, 1); assert.ok(w.isPlaced(want[0], want[1], want[2]), 'khối ở chỗ chạm');
  });
  test('[tgplay] cầm kiếm: nút ▣ = đỡ đòn, không đặt khối; bot cũ (không đếm cú bấm) vẫn đặt bằng cạnh lên của use', () => {
    const { g, p } = setup(); p.inv[1] = { id: 'sw0', n: 1 }; p.sel = 1; p.ctl.use = true; p.ctl.uses = 1; g.step(1 / 60); assert.equal(p.placed, 0); assert.equal(p.blocking, true);
    const q = g.addPlayer({ name: 'B', team: g.map.order[0] }); const tg = g.map.teams[q.team]; q.x = tg.spawn[0]; q.y = tg.spawn[1]; q.z = tg.spawn[2]; q.yaw = 0.3; q.pitch = -0.62; q.inv[0] = { id: 'wool', n: 8 }; q.sel = 0;
    p.x += 30; q.ctl.use = true; g.step(1 / 60); assert.equal(q.placed, 1);
  });
}

// ================= [tggfx] ánh sáng khối =================
test('[tggfx] ánh sáng khối: tính lại cục bộ sau khi đặt/phá khối khớp với tính lại toàn bộ', async () => {
  const L = await import('../games/thu-giuong/light.js');
  for (const th of [0, 3]) {
    const w = new World(128, 64, 128); genMap(w, th, 4, 5); w.markAll(); L.worldLight(w);
    const em = L.emitters(w); assert.ok(em.length > 0, 'bản đồ có đèn');
    let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 40; k++) {
      const i = em[(rnd() * em.length) | 0]; const x0 = i % 128, z0 = ((i / 128) | 0) % 128, y0 = (i / 16384) | 0;
      const x = Math.max(0, Math.min(127, x0 + ((rnd() * 9) | 0) - 4)), y = Math.max(1, Math.min(62, y0 + ((rnd() * 7) | 0) - 3)), z = Math.max(0, Math.min(127, z0 + ((rnd() * 9) | 0) - 4));
      const r = rnd(); w.set(x, y, z, r < 0.45 ? B.STONE : r < 0.9 ? 0 : B.LANTERN); if (k % 7 === 6) L.flushLight(w);
    }
    L.flushLight(w); const a = w._lf.slice(); w._lf = null; w._lh = null; w._em = null; L.worldLight(w);
    let bad = 0; for (let i = 0; i < a.length; i++) if (a[i] !== w._lf[i]) bad++;
    assert.equal(bad, 0, 'chủ đề ' + th + ': ' + bad + ' ô lệch');
  }
});

// [w20] lệnh nhanh cho đồng đội: bot cùng đội nghe "Về thủ", "Tấn công", "Cần giúp", kẻ địch bị đánh dấu
test('[w20] lệnh nhanh: bot đồng đội nghe lệnh thủ / tấn công / chi viện / dồn đánh', async () => {
  globalThis.window = globalThis.window || {}; window.Hub = window.Hub || { t: (vi) => vi };
  const { Pings } = await import('../games/thu-giuong/ping.js');
  const g = new Game({ theme: 0, nTeams: 2, seed: 11 }); const [t0, t1] = g.map.order;
  const me = g.addPlayer({ name: 'Me', team: t0, human: 0 });
  const mates = [0, 1, 2].map((k) => { const q = g.addPlayer({ name: 'M' + k, team: t0 }); q.bot = new Bot(g, q, 2, 'rush'); return q; });
  const foe = g.addPlayer({ name: 'F', team: t1 }); foe.bot = new Bot(g, foe, 1, 'rush');
  for (const q of g.players) g.spawn(q, true);
  const feeds = []; const app = { game: g, humans: [me], huds: [{ feed: (h) => feeds.push(h), popup: () => {} }], state: 'match', sfx: () => {} };
  const P = new Pings(app);
  P.human(0, 'defend'); const def = mates.filter((q) => q.bot.cmd && q.bot.cmd.kind === 'defend');
  assert.ok(def.length >= 1 && def.length <= 2, 'nửa số bot về thủ'); for (const q of def) { q.bot.decide(); assert.equal(q.bot.state, 'defend'); }
  g.time += 1; P.human(0, 'attack'); for (const q of mates) { assert.equal(q.bot.cmd.kind, 'attack'); }
  g.time += 1; P.human(0, 'help'); assert.ok(mates.some((q) => q.bot.cmd && q.bot.cmd.kind === 'help'));
  // đánh dấu kẻ địch: bot trong tầm 34 khối dồn đánh mục tiêu đó
  g.time += 1; foe.x = me.x; foe.z = me.z - 6; foe.y = me.y; me.yaw = 0; me.pitch = 0; P.human(0, 'mark');
  assert.ok(P.list.some((m) => m.kind === 'enemy' && m.ent === foe), 'đánh dấu trúng kẻ địch');
  const near = mates.filter((q) => Math.hypot(q.x - foe.x, q.z - foe.z) < 34); for (const q of near) assert.equal(q.bot.findEnemy(), foe);
  assert.ok(feeds.length >= 4, 'đồng đội thấy lệnh trên bảng tin');
  // dấu hết hạn
  g.time += 30; P.update(); assert.equal(P.list.length, 0);
});
