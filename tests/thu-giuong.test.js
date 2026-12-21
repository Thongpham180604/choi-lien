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
test('bản đồ: lưới khối gọn cho điện thoại (≤ 45k tam giác, ≤ 130 đoạn)', () => {
  for (const [th, nt] of [[0, 4], [5, 4], [2, 8], [7, 2]]) {
    const w = new World(128, 64, 128); genMap(w, th, nt, 5); let tris = 0, ch = 0;
    for (let cy = 0; cy < w.cy; cy++) for (let cz = 0; cz < w.cz; cz++) for (let cx = 0; cx < w.cx; cx++) { const m = meshChunk(w, cx, cy, cz); if (!m) continue; let any = false; for (const k of ['opq', 'trn', 'cut', 'xp']) if (m[k]) { tris += m[k].n / 3; any = true; } if (any) ch++; }
    assert.ok(tris < 45000 && ch <= 130, `chủ đề ${th}/${nt} đội: ${tris} tam giác, ${ch} đoạn`);
  }
});
