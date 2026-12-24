// Thủ Giường – [cmb] đợt 31: cảm giác chiến đấu (tầm 3 khối, giới hạn nhịp bấm, bù trễ mạng), đào phá theo dụng cụ,
// cân bằng vũ khí, nhịp trận, máy chơi thông minh (bọc giường, đủ khối mới đi đánh, hất kẻ bắc cầu, nhảy vực khi kẹt) + mô phỏng máy đấu máy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, ITEMS, SHOP, PHASES, BLOCKS } from '../games/thu-giuong/data.js';
import { G } from '../games/thu-giuong/world.js';
import { Game, COMBAT } from '../games/thu-giuong/sim.js';
import { Bot } from '../games/thu-giuong/ai.js';

// ngẫu nhiên có hạt giống (máy dùng Math.random) – trả lại hàm gốc sau mỗi phép thử
function seeded(seed, fn) { const R = Math.random; let s = seed >>> 0; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; try { return fn(); } finally { Math.random = R; } }
// sân phẳng trên cao, 2 người đối mặt (A ở +z nhìn về -z)
function arena(opt = {}) {
  const g = new Game(Object.assign({ theme: 0, nTeams: 2, seed: 3, noPhases: true, noGens: true }, opt)); const [ta, tb] = g.map.order;
  const a = g.addPlayer({ name: 'A', team: ta }), b = g.addPlayer({ name: 'B', team: tb }); const C = g.map.center, py = G + 20, R = opt.R || 10;
  for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) { g.world.set(C[0] + x, py, C[2] + z, B.STONE); for (let y = 1; y < 6; y++) g.world.set(C[0] + x, py + y, C[2] + z, 0); }
  a.x = C[0] + 0.5; a.z = C[2] + 0.5; a.y = py + 1; b.x = C[0] + 0.5; b.z = C[2] - 2.5; b.y = py + 1; a.yaw = 0; a.pitch = 0; b.yaw = Math.PI;
  for (let i = 0; i < 10; i++) g.step(1 / 60);
  for (const p of [a, b]) { p.spawnProt = 0; p.iframe = 0; p.hp = 20; p.vx = p.vy = p.vz = 0; }
  return { g, a, b, C, py };
}
const run = (g, s) => { for (let i = 0; i < s * 60; i++) g.step(1 / 60); };

test('[cmb] tầm cận chiến 3 khối với chuột (kiếm), cảm ứng được hỗ trợ thêm chút', () => {
  for (const id of ['sw0', 'sw1', 'sw2', 'sw3', 'fist']) assert.equal(ITEMS[id].reach, 3.0, id);
  const { g, a, b } = arena(); a.pitch = 0; // mắt ngang ngực đối thủ
  b.z = a.z - 2.95 - 0.3; assert.ok(g.meleeTarget(a, g.reachOf(a, ITEMS.sw2), false) === b, 'trong tầm 3 khối (tới mép hộp)');
  b.z = a.z - 3.25 - 0.3; assert.equal(g.meleeTarget(a, g.reachOf(a, ITEMS.sw2), false), null, 'ngoài tầm');
  a.assist = 0.25; assert.ok(g.reachOf(a, ITEMS.sw2) > 3.2, 'cảm ứng có tầm hỗ trợ');
});

test('[cmb] giới hạn nhịp bấm: tối đa 16 cú vung/giây dù bấm 30 lần/giây', () => {
  assert.ok(1 / COMBAT.GAP <= 16.01);
  const { g, a } = arena(); a.inv[0] = { id: 'sw2', n: 1 }; a.sel = 0; a.pitch = 0.6; // nhìn lên trời: vung hụt
  const n0 = a.swingN; a.ctl.clicks = 0;
  for (let i = 0; i < 60; i++) { if (i % 2 === 0) a.ctl.clicks = (a.ctl.clicks || 0) + 1; g.step(1 / 60); }
  const sw = a.swingN - n0; assert.ok(sw >= 12 && sw <= 16, 'số cú vung trong 1 s: ' + sw);
});

test('[cmb] đòn chạy hất xa hơn + khoá chạy (W-tap), chí mạng khi đang rơi ×1,5', () => {
  const t1 = arena(); t1.a.sprint = true; t1.a.vz = -5.7; t1.g.melee(t1.a, t1.b, ITEMS.sw0); const vSprint = Math.hypot(t1.b.vx, t1.b.vz);
  assert.ok(t1.a.sprintLock > 0 && !t1.a.sprint, 'mất trạng thái chạy sau đòn chạy');
  const t2 = arena(); t2.g.melee(t2.a, t2.b, ITEMS.sw0); const vNorm = Math.hypot(t2.b.vx, t2.b.vz);
  assert.ok(vSprint > vNorm * 1.5, 'hất khi chạy ' + vSprint.toFixed(1) + ' > thường ' + vNorm.toFixed(1));
  const t3 = arena(); t3.b.armor = 0; t3.a.onGround = false; t3.a.vy = -3; t3.a.y += 0.6; t3.g.melee(t3.a, t3.b, ITEMS.sw2); const crit = 20 - t3.b.hp;
  const t4 = arena(); t4.b.armor = 0; t4.g.melee(t4.a, t4.b, ITEMS.sw2); const norm = 20 - t4.b.hp;
  assert.ok(Math.abs(crit / norm - COMBAT.CRIT) < 0.05, 'chí mạng ' + crit + ' / ' + norm);
});

test('[cmb] miễn thương: kiếm 0,5 s; dao găm làm nạn nhân hồi ngắn hơn; roi chỉ kéo khi quất xa', () => {
  const t = arena(); t.g.melee(t.a, t.b, ITEMS.sw2); assert.ok(Math.abs(t.b.iframe - COMBAT.IFRAME) < 1e-9);
  const d = arena(); d.g.melee(d.a, d.b, ITEMS.dagger); assert.ok(d.b.iframe > 0.3 && d.b.iframe < COMBAT.IFRAME, 'dao găm ' + d.b.iframe);
  const w = arena(); w.b.z = w.a.z - 4.6; w.g.melee(w.a, w.b, ITEMS.whip); assert.ok(w.b.vz > 1, 'quất xa: bị kéo về phía người đánh (+z) ' + w.b.vz.toFixed(2));
  const w2 = arena(); w2.b.z = w2.a.z - 2; w2.g.melee(w2.a, w2.b, ITEMS.whip); assert.ok(w2.b.vz < 0, 'quất gần: bị hất ra xa ' + w2.b.vz.toFixed(2));
});

test('[cmb] bù trễ mạng: đòn của người ở máy khác xét theo vị trí họ nhìn thấy (lùi ≤ 0,3 s), người chơi tại chỗ thì không', () => {
  const { g, a, b } = arena({ lagComp: true }); b.z = a.z - 2.5;
  // B chạy ngang sang phải 6 khối/giây trong 0,5 s (lịch sử vị trí được ghi mỗi nhịp)
  for (let i = 0; i < 30; i++) { b.x += 0.1; g.step(1 / 60); b.vx = b.vy = b.vz = 0; }
  assert.ok(g.posAt(b, g.time - 0.2, [0, 0, 0]), 'có lịch sử');
  const past = [0, 0, 0]; g.posAt(b, g.time - 0.2, past); assert.ok(Math.abs(past[0] - (b.x - 1.2)) < 0.15, 'nội suy đúng: ' + past[0].toFixed(2) + ' vs ' + (b.x - 1.2).toFixed(2));
  // A nhắm vào chỗ B đứng 0,2 s trước (B nay đã lệch 1,2 khối – trượt nếu không bù)
  a.yaw = Math.atan2(-(past[0] - a.x), -(past[2] - a.z)); a.pitch = -0.2;
  assert.equal(g.meleeTarget(a, 3, false), null, 'không bù: trượt');
  a.netCtl = true; a.lagComp = 0.2; assert.equal(g.lagTarget(a, 3, false), b, 'có bù: trúng');
  assert.ok(Math.abs(b.x - (past[0] + 1.2)) < 0.15, 'vị trí thật được trả lại');
  a.lagComp = 5; const x0 = b.x; g.lagTarget(a, 3, false); assert.equal(b.x, x0, 'giới hạn LAG_MAX, không làm hỏng vị trí');
  // dịch chuyển lớn (hồi sinh, đá dịch chuyển) → không lùi về chỗ cũ
  b.x += 30; g.step(1 / 60); a.lagComp = 0.1; a.yaw = Math.atan2(-(past[0] - a.x), -(past[2] - a.z)); assert.equal(g.lagTarget(a, 3, false), null);
  a.netCtl = false; assert.equal(g.lagTarget(a, 3, false), null, 'người chơi tại máy: không bù');
});

test('[cmb] đào phá: kéo cắt len 0,25 s, kiếm cắt len nhanh hơn tay chút; hắc ngọc cần cuốc tốt; Thợ mỏ nhanh hơn', () => {
  const { g, a } = arena(); const T = g.teams[a.team];
  const bt = (b, id) => g.breakTime(a, b, id ? ITEMS[id] : ITEMS.fist);
  assert.ok(Math.abs(bt(B.WOOL0, 'shears') - 0.25) < 0.01, 'kéo ' + bt(B.WOOL0, 'shears'));
  assert.ok(bt(B.WOOL0, 'sw0') < bt(B.WOOL0) && bt(B.WOOL0, 'sw0') > 0.7, 'kiếm ' + bt(B.WOOL0, 'sw0'));
  assert.ok(bt(B.OBS, 'pick3') < 4.5 && bt(B.OBS, 'pick3') > 3, 'hắc ngọc + cuốc pha lê ' + bt(B.OBS, 'pick3'));
  assert.ok(bt(B.OBS) > 60, 'hắc ngọc tay không gần như không thể');
  assert.ok(bt(B.ROCK, 'pick0') * 3 < bt(B.ROCK, 'sw2'), 'đá khối cần cuốc');
  assert.ok(bt(B.PLANK, 'axe1') < bt(B.PLANK, 'pick1'), 'gỗ: rìu nhanh hơn cuốc');
  const t0 = bt(B.ROCK, 'pick1'); T.upg.haste = 2; assert.ok(Math.abs(bt(B.ROCK, 'pick1') - t0 / 1.5) < 1e-6, 'Thợ mỏ cấp 2 = ×1,5');
});

test('[cmb] chết: giữ giáp + kéo, dụng cụ tụt 1 bậc, mất kiếm & tài nguyên (giao cho kẻ hạ gục), hồi sinh 5 s; hết giường = hạ gục cuối', () => {
  const { g, a, b } = arena(); a.armor = 3; a.hasShears = true; g.give(a, 'shears'); a.tiers.pick = 2; g.give(a, 'pick2'); g.give(a, 'sw2'); a.res = [10, 5, 1, 0];
  g.kill(a, b, 'melee'); assert.equal(a.respawnT, 5); assert.deepEqual(b.res.slice(0, 3), [10, 5, 1]); assert.ok(!a.elim);
  run(g, 5.2); assert.ok(a.alive); assert.equal(a.armor, 3); assert.equal(a.tiers.pick, 1); assert.ok(g.count(a, 'pick1') === 1 && g.count(a, 'shears') === 1 && g.count(a, 'sw0') === 1 && g.count(a, 'sw2') === 0);
  g.destroyBed(a.team, b); a.spawnProt = 0; g.kill(a, b, 'void'); assert.ok(a.elim, 'hạ gục cuối'); assert.equal(b.finals, 1);
});

test('[cmb] dữ liệu: nhịp trận 13 phút giường sụp, Đột tử 15, hết giờ 18; giá cửa hàng hợp lệ; vũ khí có số liệu', () => {
  const ev = (e) => PHASES.find((p) => p.ev === e).t;
  assert.ok(ev('bedsgone') === 780 && ev('sudden') === 900 && ev('end') === 1080);
  for (let i = 1; i < PHASES.length; i++) assert.ok(PHASES[i].t > PHASES[i - 1].t);
  for (const e of SHOP) { assert.ok(ITEMS[e.id] || e.arm || e.up, e.id); assert.equal(e.c.length, 4); assert.ok(e.c.some((v) => v > 0), e.id); assert.equal(e.d.length, 2); }
  for (const it of Object.values(ITEMS)) if (it.kind === 'melee') { assert.ok(it.dmg > 0 && it.cd > 0 && it.reach >= 2.8 && it.reach <= 5.5, it.id); }
  assert.ok(BLOCKS[B.OBS].h > BLOCKS[B.SANDSTONE].h * 5);
});

test('[cmb] cân bằng tay đôi (máy khó, giáp sắt): kiếm bậc cao thắng bậc thấp, vũ khí giá vàng không áp đảo kiếm sắt', () => seeded(31, () => {
  const duel = (wa, wb, n) => { let win = 0, lose = 0;
    for (let s = 0; s < n; s++) {
      const { g, a, b, C, py } = arena({ seed: 300 + s }); const sw = s & 1;
      for (const [p, dx, w] of [[a, sw ? 3 : -3, wa], [b, sw ? -3 : 3, wb]]) { p.x = C[0] + 0.5 + dx; p.z = C[2] + 0.5; p.y = py + 1; p.inv = new Array(9).fill(null); p.inv[0] = { id: w, n: 1, uses: ITEMS[w].uses || 0 }; p.sel = 0; p.armor = 2; }
      a.bot = new Bot(g, a, 2, 'rush'); b.bot = new Bot(g, b, 2, 'rush');
      for (let i = 0; i < 60 * 30 && !a.deaths && !b.deaths; i++) { a.bot.enemy = b; b.bot.enemy = a; a.bot.thinkT = b.bot.thinkT = 1; a.bot.state = b.bot.state = 'hunt'; g.step(1 / 60); }
      if (b.deaths && !a.deaths) win++; else if (a.deaths && !b.deaths) lose++;
    }
    return win / Math.max(1, win + lose); };
  const r1 = duel('sw1', 'sw2', 12), r3 = duel('sw3', 'sw2', 12); assert.ok(r1 < 0.45, 'kiếm đá thua kiếm sắt ' + r1); assert.ok(r3 > 0.55, 'kiếm pha lê thắng kiếm sắt ' + r3);
  for (const id of ['katana', 'lance', 'scythe', 'spear']) { const r = duel(id, 'sw2', 10); assert.ok(r <= 0.85, id + ' không áp đảo: ' + r); }
}));

// ---------- máy chơi ----------
function botGame(n = 2, size = 1, diff = 2, opt = {}) {
  const g = new Game(Object.assign({ theme: 0, nTeams: n, seed: 7 }, opt));
  for (const t of g.map.order) for (let k = 0; k < size; k++) { const p = g.addPlayer({ name: 'b' + t + k, team: t }); p.bot = new Bot(g, p, diff, k === 0 ? 'defend' : 'rush'); }
  return g;
}
test('[cmb] máy thủ đứng đúng ô cần bọc: bước ra rồi bọc giường (trước đây kẹt mãi)', () => seeded(5, () => {
  const g = botGame(2, 1, 2, { noPhases: true }); const p = g.players[0], bot = p.bot, bd = bot.home.bed;
  for (const q of g.players) if (q !== p) { q.alive = false; q.respawnT = 0; q.elim = true; }
  p.inv[1] = { id: 'wool', n: 64 }; p.inv[2] = { id: 'rock', n: 24 };
  const cells = bot.defenseCells(); const c = cells.find((q) => q[3] === 1 && q[1] === bd[1]); assert.ok(c);
  p.x = c[0] + 0.5; p.z = c[2] + 0.5; p.y = c[1]; bot.state = 'defend'; bot.t = 100; bot.gatherT = 99; bot.waitHard = 0;
  const n0 = p.placed; for (let i = 0; i < 60 * 8; i++) { g.step(1 / 60); bot.state = bot.state === 'gather' ? 'defend' : bot.state; }
  assert.ok(p.placed - n0 >= 6, 'đã đặt ' + (p.placed - n0) + ' khối');
  assert.ok(g.world.get(c[0], c[1], c[2]), 'ô từng đứng cũng được bọc');
}));

test('[cmb] máy ước số khối cần cho cây cầu và chỉ xuất phát khi đủ', () => seeded(6, () => {
  const g = botGame(2, 1, 2, { noPhases: true }); const p = g.players[1], bot = p.bot; bot.role = 'rush';
  const tgt = g.map.order.find((t) => t !== p.team); const need = bot.bridgeNeed(tgt); assert.ok(need >= 12 && need <= 64, 'cần ' + need);
  p.armor = 1; p.inv[0] = { id: 'sw1', n: 1 }; p.inv[1] = { id: 'wool', n: 10 }; bot.state = 'rush'; bot.target = tgt; g.time = 200; bot.decide();
  assert.equal(bot.state, 'gather', 'thiếu khối → về gom tiền mua len'); assert.equal(bot.needB, need); assert.equal(bot.nextBuy() === 'wool' || bot.nextBuy() === null, true);
  p.inv[1] = { id: 'wool', n: 64 }; bot.state = 'rush'; bot.decide(); assert.equal(bot.state, 'rush'); assert.equal(bot.rushOK, tgt);
}));

test('[cmb] mắc kẹt ngoài đảo không còn khối: còn giường thì nhảy vực để hồi sinh ở nhà', () => seeded(8, () => {
  const g = botGame(2, 1, 2, { noPhases: true }); const p = g.players[1], bot = p.bot; const C = g.map.center, py = G + 24;
  for (const q of g.players) if (q !== p) { q.alive = false; q.respawnT = 0; q.elim = true; }
  const hole = (w) => { for (let z = -5; z <= 5; z++) for (let x = -5; x <= 5; x++) for (let y = 0; y < py + 6; y++) w.set(C[0] + x, y, C[2] + z, 0); for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) w.set(C[0] + x, py, C[2] + z, B.STONE); };
  hole(g.world); // đảo nhỏ lơ lửng trên hư không
  p.x = C[0] + 0.5; p.z = C[2] + 0.5; p.y = py + 1; p.inv = new Array(9).fill(null); p.inv[0] = { id: 'sw0', n: 1 }; bot.state = 'home';
  let left = false; for (let i = 0; i < 60 * 14 && !left; i++) { g.step(1 / 60); if (p.deaths || p.y < py - 4) left = true; if (p.alive && bot.state !== 'home') bot.state = 'home'; }
  assert.ok(left, 'đã nhảy khỏi đảo kẹt');
  g.kill(p, null, 'void'); run(g, 5.5); assert.ok(p.alive && Math.hypot(p.x - bot.home.spawn[0], p.z - bot.home.spawn[2]) < 4, 'hồi sinh ở nhà');
  // không còn giường: không tự sát
  const g2 = botGame(2, 1, 2, { noPhases: true }); const q = g2.players[1]; for (const o of g2.players) if (o !== q) { o.alive = false; o.elim = true; }
  g2.destroyBed(q.team, null, true); hole(g2.world);
  q.x = C[0] + 0.5; q.z = C[2] + 0.5; q.y = py + 1; q.inv = new Array(9).fill(null); q.bot.state = 'home';
  for (let i = 0; i < 60 * 12; i++) { g2.step(1 / 60); if (q.alive && q.bot.state !== 'home') q.bot.state = 'home'; }
  assert.ok(q.deaths === 0 && q.y > py, 'mất giường: không nhảy');
}));

test('[cmb] máy thủ bắn cầu lửa vào kẻ địch đang bắc cầu tới đảo nhà', () => seeded(9, () => {
  const g = botGame(2, 1, 2, { noPhases: true }); const p = g.players[0], e = g.players[1], bot = p.bot;
  const sp = bot.home.spawn; p.x = sp[0]; p.y = sp[1]; p.z = sp[2]; p.inv[3] = { id: 'fireball', n: 2 };
  // kẻ địch đứng trên cầu len cách 14 khối, cùng độ cao
  const ang = Math.atan2(g.map.center[0] - sp[0], g.map.center[2] - sp[2]); const ex = sp[0] + Math.sin(ang) * 14, ez = sp[2] + Math.cos(ang) * 14;
  for (let k = 0; k <= 16; k++) g.world.set(Math.floor(sp[0] + Math.sin(ang) * k), sp[1] - 1, Math.floor(sp[2] + Math.cos(ang) * k), B.WOOL1, 1);
  for (let k = 2; k <= 16; k++) for (let y = 0; y < 3; y++) g.world.set(Math.floor(sp[0] + Math.sin(ang) * k), sp[1] + y, Math.floor(sp[2] + Math.cos(ang) * k), 0);
  e.x = ex; e.z = ez; e.y = sp[1]; e.spawnProt = 99; e.bot = null; e.ctl.mx = e.ctl.mz = 0;
  bot.state = 'defend'; bot.defended = 2; let shot = false; const ou = g.useItem.bind(g); g.useItem = (q, it, s) => { if (q === p && it.id === 'fireball') shot = true; return ou(q, it, s); };
  for (let i = 0; i < 60 * 4 && !shot; i++) { g.step(1 / 60); e.x = ex; e.z = ez; e.vx = e.vz = 0; if (bot.state !== 'defend') bot.state = 'defend'; }
  assert.ok(shot, 'đã bắn cầu lửa');
}));

test('[cmb] mô phỏng máy đấu máy (4 đội × 2, máy khó): trận kết thúc trong 6–15 phút, không vật phẩm ngoài kiếm áp đảo số lần hạ gục', () => seeded(2026, () => {
  const lens = [], kills = {}; let total = 0;
  for (let m = 0; m < 2; m++) {
    let g; const fx = new Proxy({ death: (q, k) => { if (!k) return; const it = k.lastKind; kills[it] = (kills[it] || 0) + 1; total++; } }, { get: (o, k) => o[k] || (() => {}) });
    g = new Game({ theme: m * 3, nTeams: 4, seed: 41 + m * 17 }, fx);
    for (const t of g.map.order) for (let k = 0; k < 2; k++) { const p = g.addPlayer({ name: 'b' + t + k, team: t }); p.bot = new Bot(g, p, 2, k === 0 ? 'defend' : 'rush'); }
    const od = g.damage.bind(g); g.damage = (q, amt, src, kind, ...r) => { if (src && src.inv) src.lastKind = kind === 'melee' ? g.heldItem(src).id : kind; return od(q, amt, src, kind, ...r); };
    while (!g.over && g.time < 1200) g.step(1 / 60);
    assert.ok(g.over, 'trận kết thúc'); lens.push(g.time / 60);
  }
  for (const L of lens) assert.ok(L >= 6 && L <= 15.5, 'độ dài trận ' + L.toFixed(1) + ' phút');
  for (const [k, n] of Object.entries(kills)) if (!/^sw\d$/.test(k) && k !== 'melee') assert.ok(n / total < 0.25, k + ' chiếm ' + (n / total * 100).toFixed(0) + '% số lần hạ gục');
}));
