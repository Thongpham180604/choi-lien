// Bed War online [w42] – dự đoán + khớp lại không giật: chạy lại đúng (thế giới lùi về lúc đó, lượng tử hoá như nhau), khối đặt/phá dự đoán
// được xác nhận / trả lại đúng lúc, túi đồ không nhảy số, ảnh chụp riêng từng máy chỉ gửi phần đổi (lỡ ảnh → xin đầy đủ),
// hàng chờ điều khiển ở chủ phòng chạy đều khi gói tới theo đợt, bù trễ cho tên bắn và người chạy nhanh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, COMBAT } from '../games/thu-giuong/sim.js';
import { B } from '../games/thu-giuong/data.js';
import { G } from '../games/thu-giuong/world.js';
import { HostSync, ClientSync, TICK, SNAP_EVERY, quant } from '../games/thu-giuong/netsync.js';

const FX = ['sound', 'burst', 'hurt', 'botPing', 'hitmark', 'death', 'bedBroken', 'place', 'breakFx', 'dig', 'step', 'land', 'pickup', 'loot', 'drink', 'explosion', 'trail', 'genPop', 'trap', 'teamOut', 'teamMsg', 'announce', 'gameOver', 'stuckArrow'];
const mkfx = (log) => Object.fromEntries(FX.map((n) => [n, (...a) => { if (log) log.push([n, ...a]); }]));
let seed = 99; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
// đường mạng tin cậy, đúng thứ tự (như DataChannel / chuyển tiếp): trễ một chiều ow ± jit, gói "mất" được gửi lại sau rtt (chặn đầu hàng)
function link(ow, jit = 0, loss = 0) { const q = []; let last = 0; return { send(now, m) { let t = now + ow + (rnd() * 2 - 1) * jit; if (rnd() < loss) t += 2 * ow + 0.06; if (t < last) t = last; last = t; q.push([t, JSON.stringify(m)]); }, recv(now) { const o = []; while (q.length && q[0][0] <= now) o.push(JSON.parse(q.shift()[1])); return o; }, q }; }

// 1 chủ phòng + 1 khách trên bản đồ thật; drive(tick, me, cs) đặt điều khiển của khách; hook(H, C) chỉnh trước khi chạy
function duo({ ow = 0.05, jit = 0, loss = 0, ticks = 600, drive, hook, perClient = true, drop } = {}) {
  const cfg = { theme: 0, nTeams: 2, seed: 4242, noPhases: true };
  const H = new Game(cfg, mkfx()); H.addPlayer({ name: 'Host', team: 0 }); H.addPlayer({ name: 'Guest', team: 1 });
  const hs = new HostSync(H); H.fx = hs.wrapFx(H.fx); hs.addRemote(H.players[1]); H.players[1].seat = 1;
  const flog = []; const C = new Game(cfg, mkfx(flog)); C.addPlayer({ name: 'Host', team: 0 }); C.addPlayer({ name: 'Guest', team: 1 }); C.players[1].human = 0;
  const cs = new ClientSync(C, 1, C.fx); const me = C.players[1], hp = H.players[1];
  if (hook) hook(H, C, hs, cs);
  const up = link(ow, jit, loss), dn = link(ow, jit, loss); let now = 0; const S = { maxStep: 0, invSeen: [], corrs: [], sizes: [] };
  for (let t = 0; t < ticks; t++) {
    now += TICK; const c = me.ctl; c.mx = c.mz = 0; c.jump = c.sneak = c.sprint = c.use = c.attack = false; if (drive) drive(t, me, cs, now);
    const m = cs.tickInput(now); if (m) up.send(now, m);
    for (const x of up.recv(now)) hs.onInput(hp, x);
    const hx = hp.x, hz = hp.z; hs.step(); H.step(TICK); S.maxStep = Math.max(S.maxStep, Math.hypot(hp.x - hx, hp.z - hz));
    if (hs.tick % SNAP_EVERY === 0) { const s = perClient ? hs.snapshotFor(hp, 1) : hs.snapshot(); if (perClient) hs.endSnap(); S.sizes.push(JSON.stringify(s).length); if (!(drop && drop(t, s))) dn.send(now, s); }
    for (const x of dn.recv(now)) { const c0 = cs.corr; cs.apply(x, now); if (cs.corr > c0) S.corrs.push(cs.err); }
    cs.frame(now, TICK);
    const w = me.inv.find((s) => s && s.id === 'wool'); S.invSeen.push(w ? w.n : 0);
  }
  return { H, C, hs, cs, me, hp, S, flog };
}
const worldDiff = (H, C, hs) => { let d = 0; for (const i of hs.changed.keys()) if (H.world.d[i] !== C.world.d[i]) d++; return d; };

test('[w42] bắc cầu lùi (ngồi + đặt khối liên tục) ở trễ 60/150 ms ± giật: không phải sửa vị trí, không trả khối, số khối trong túi không nhảy', () => {
  for (const [ow, jit] of [[0.03, 0], [0.075, 0.03], [0.125, 0.05]]) {
    const r = duo({ ow, jit, ticks: 60 * 8, hook: (H) => { H.give(H.players[1], 'wool', 64); },
      drive: (t, me) => { if (t < 30) return; const wi = me.inv.findIndex((s) => s && s.id === 'wool'); if (wi >= 0) me.sel = wi; me.yaw = Math.PI / 2; me.pitch = -1.25; const c = me.ctl; c.mz = -1; c.sneak = true; c.use = true; } });
    assert.ok(r.hp.placed >= 8, `chủ phòng đã đặt ${r.hp.placed} khối (trễ ${ow})`);
    assert.equal(r.cs.stat.roll, 0, `không khối nào bị trả lại (trễ ${ow})`);
    assert.ok(r.cs.stat.place >= r.hp.placed - 2, 'khách đặt dự đoán đúng số khối');
    const big = r.S.corrs.filter((e) => e > 0.05); assert.equal(big.length, 0, `không sửa vị trí > 5 cm (trễ ${ow}): ${big.map((e) => e.toFixed(2))}`);
    // số len trong túi chỉ giảm dần (không bật lên khi ảnh chụp cũ tới)
    let up = 0; for (let k = 40; k < r.S.invSeen.length; k++) if (r.S.invSeen[k] > r.S.invSeen[k - 1]) up++;
    assert.equal(up, 0, 'số khối không nhảy lên');
    assert.equal(worldDiff(r.H, r.C, r.hs), 0, 'thế giới khớp');
  }
});

test('[w42] chủ phòng từ chối khối đặt → khách trả lại ngay khi chủ phòng đã chạy qua nhịp đó (không chờ hết giờ), túi đồ về đúng', () => {
  let tRoll = null;
  const r = duo({ ow: 0.08, ticks: 140, hook: (H) => { H.give(H.players[1], 'wool', 5); H.placeFromLook = () => false; },
    drive: (t, me, cs) => { if (t === 40) { const wi = me.inv.findIndex((s) => s && s.id === 'wool'); me.sel = wi; me.pitch = -0.75; me.ctl.uses = 1; } if (tRoll == null && cs.stat.roll) tRoll = t; } });
  assert.equal(r.cs.stat.place, 1, 'khách đặt dự đoán 1 khối (hiện ngay)');
  assert.ok(r.cs.stat.roll >= 1, 'khối dự đoán bị trả lại');
  assert.ok(tRoll - 40 < (2 * 0.08 + 0.25) * 60, `trả lại sau ${tRoll - 40} nhịp ≈ khứ hồi + vài nhịp`);
  assert.equal(worldDiff(r.H, r.C, r.hs), 0, 'thế giới khớp chủ phòng');
  assert.equal(r.cs.pred.size, 0, 'không còn ô treo');
  assert.equal(r.me.inv.find((s) => s && s.id === 'wool').n, 5, 'túi đồ trả về 5 len');
});

test('[w42] đào khối dự đoán: khối vỡ ngay trên máy khách, chủ phòng xác nhận, hiệu ứng vỡ không phát 2 lần', () => {
  let cell = null;
  const r = duo({ ow: 0.1, ticks: 240, hook: (H, C) => {
    const p = H.players[1]; const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z) - 2; cell = [x, y, z];
    for (const g of [H, C]) { g.world.set(x, y, z, B.WOOL0, 1); g.world.set(x, y + 1, z, 0); } H.give(p, 'shears', 1);
  }, drive: (t, me) => { if (t < 20) return; const si = me.inv.findIndex((s) => s && s.id === 'shears'); if (si >= 0) me.sel = si; me.yaw = 0; me.pitch = Math.atan2(-(me.y + 1.58 - (cell[1] + 0.5)), me.z - (cell[2] + 0.5)); me.ctl.attack = true; } });
  assert.equal(r.H.world.get(...cell), 0, 'chủ phòng đã phá khối');
  assert.equal(r.C.world.get(...cell), 0, 'khách thấy khối đã vỡ');
  assert.ok(r.cs.stat.brk >= 1, 'khách phá dự đoán');
  assert.equal(r.cs.stat.roll, 0, 'không phải trả lại');
  const fx = r.flog.filter((e) => e[0] === 'breakFx' && e[1] === cell[0] && e[2] === cell[1] && e[3] === cell[2]);
  assert.equal(fx.length, 1, 'hiệu ứng vỡ phát đúng 1 lần (dự đoán), bản của chủ phòng bị bỏ');
});

test('[w42] lượng tử hoá: chủ phòng và khách bắt đầu mỗi nhịp từ cùng giá trị (không lệch ô khi đứng sát mép số nguyên)', () => {
  const p = { x: 63.99999, y: 29.00004, z: 64.00006, vx: 0.123456, vy: -1e-9, vz: 2, kbT: -3, sprintLock: 0.12345, fallFrom: 30.000049, grapple: null, dashT: 0, dashDir: null, bridgeT: 0.33333, blockOff: -1 };
  quant(p); assert.equal(p.x, 64); assert.equal(p.z, 64.0001); assert.equal(p.kbT, 0); assert.equal(p.sprintLock, 0.123); assert.equal(p.blockOff, 0);
  const q = [0, Math.round(64 * 1e4), 0, 0]; assert.equal(q[1] / 1e4, p.x, 'giải mã từ ảnh chụp = giá trị đã lượng tử hoá');
});

test('[w42] ảnh chụp riêng từng máy chỉ gửi phần đổi: nhỏ hơn nhiều; lỡ 1 ảnh → khách xin ảnh đầy đủ, rồi khớp lại', () => {
  const full = duo({ ow: 0.04, ticks: 360, perClient: false, drive: (t, me) => { me.ctl.mz = 1; me.yaw += 0.01; } });
  const dl = duo({ ow: 0.04, ticks: 360, drive: (t, me) => { me.ctl.mz = 1; me.yaw += 0.01; } });
  const avg = (a) => a.slice(5).reduce((x, y) => x + y, 0) / (a.length - 5);
  assert.ok(avg(dl.S.sizes) < avg(full.S.sizes) * 0.7, `phần đổi ${avg(dl.S.sizes).toFixed(0)} B < 70 % ảnh đầy đủ ${avg(full.S.sizes).toFixed(0)} B`);
  assert.equal(dl.cs.wantFull, false); assert.equal(dl.cs.stat.gap, 0);
  // bỏ 1 ảnh giữa chừng → khách biết lỡ (wantFull), chủ phòng đánh dấu gửi đầy đủ → khớp lại
  let hsRef = null;
  let dropped = false; const r = duo({ ow: 0.04, ticks: 400, hook: (H, C, hs) => { hsRef = hs; }, drop: (t) => (t >= 150 && !dropped ? (dropped = true) : false),
    drive: (t, me, cs) => { me.ctl.mz = 1; if (cs.wantFull && !cs._asked) { cs._asked = t; hsRef.markFull(1); } } });
  assert.equal(r.cs.stat.gap, 1, 'phát hiện lỡ ảnh');
  assert.ok(r.cs._asked > 150, 'đã xin ảnh đầy đủ'); assert.equal(r.cs.wantFull, false, 'đã nhận ảnh đầy đủ');
  const hb = r.H.players[0], cb = r.C.players[0]; assert.ok(Math.hypot(hb.x - cb.x, hb.z - cb.z) < 2, 'người khác vẫn đúng chỗ');
  // ảnh riêng: chỉ chứa trạng thái riêng (Q) của chính người nhận
  const H = r.H, hs2 = new HostSync(H); hs2.addRemote(H.players[0]); hs2.addRemote(H.players[1]); const m = hs2.snapshotFor(H.players[1], 1); hs2.endSnap();
  assert.deepEqual(Object.keys(m.Q), ['1']); assert.ok(!m.S[0].inv && m.S[1].inv, 'túi đồ chỉ gửi cho chính chủ');
});

test('[w42] hàng chờ điều khiển: gói tới theo đợt (giật ±60 ms, mất gói) → chủ phòng vẫn bước đều, không vọt nhiều nhịp một lúc', () => {
  const run = (jit, loss) => duo({ ow: 0.1, jit, loss, ticks: 60 * 10, drive: (t, me) => { me.ctl.mx = Math.sin(t / 40); me.ctl.mz = Math.cos(t / 40); me.ctl.sprint = me.ctl.mz > 0.3; } });
  const r = run(0.06, 0.03); const per = 5.7 * 1.3 * TICK; // tốc độ chạy × (nhảy chạy) mỗi nhịp
  assert.ok(r.hp.deaths === 0, 'không rơi khỏi đảo');
  assert.ok(r.S.maxStep < per * 2.6, `bước lớn nhất ${r.S.maxStep.toFixed(3)} ≤ ~2 nhịp chạy (${(per * 2).toFixed(3)})`);
  assert.ok(r.hp.po.tgt >= 2 && r.hp.po.tgt <= 24, 'độ trễ hàng chờ tự chỉnh theo độ giật: ' + r.hp.po.tgt);
  const calm = run(0, 0); assert.ok(calm.hp.po.tgt <= 2, 'mạng êm: hàng chờ ~1 nhịp (' + calm.hp.po.tgt + ')');
  assert.equal(r.S.corrs.filter((e) => e > 0.05).length, 0, 'khách không bị kéo giật');
});

test('[w42] bù trễ: người chạy nhanh lùi 0,45 s vẫn được lùi (trước: bỏ khi lệch > 4 khối); tên của người ở máy khác xét theo hình họ thấy', () => {
  const g = new Game({ theme: 0, nTeams: 2, seed: 3, noPhases: true, noGens: true, lagComp: true }); const [ta, tb] = g.map.order;
  const a = g.addPlayer({ name: 'A', team: ta }), b = g.addPlayer({ name: 'B', team: tb }); const C = g.map.center, py = G + 20;
  for (let z = -14; z <= 14; z++) for (let x = -14; x <= 14; x++) { g.world.set(C[0] + x, py, C[2] + z, B.STONE); for (let y = 1; y < 6; y++) g.world.set(C[0] + x, py + y, C[2] + z, 0); }
  a.x = C[0] + 0.5; a.z = C[2] + 0.5; a.y = py + 1; b.x = C[0] - 1.45; b.z = C[2] - 2.5; b.y = py + 1; for (const p of [a, b]) { p.spawnProt = 0; p.iframe = 0; }
  for (let i = 0; i < 40; i++) { b.x += 9 * TICK; g.step(TICK); b.vx = b.vy = b.vz = 0; a.vx = a.vy = a.vz = 0; } // B lướt 9 khối/giây
  const past = [0, 0, 0]; assert.ok(g.posAt(b, g.time - 0.45, past)); assert.ok(b.x - past[0] > 4, 'B đã đi > 4 khối trong 0,45 s');
  a.yaw = Math.atan2(-(past[0] - a.x), -(past[2] - a.z)); a.pitch = -0.25; a.netCtl = true; a.lagComp = 0.45;
  assert.equal(g.lagTarget(a, 3.2, false), b, 'đòn trúng theo hình người đánh thấy');
  assert.ok(COMBAT.LAG_MAX >= 0.6 && COMBAT.HIST * TICK > COMBAT.LAG_MAX, 'lịch sử đủ dài cho LAG_MAX');
  // tên bắn: lúc bay, B ở chỗ cũ (hình người bắn thấy) → trúng; người bắn tại máy chủ (không bù) → trượt
  const shoot = (net) => { const g2 = new Game({ theme: 0, nTeams: 2, seed: 3, noPhases: true, noGens: true, lagComp: true }); const A2 = g2.addPlayer({ name: 'A', team: ta }), B2 = g2.addPlayer({ name: 'B', team: tb });
    for (let z = -14; z <= 14; z++) for (let x = -14; x <= 14; x++) { g2.world.set(C[0] + x, py, C[2] + z, B.STONE); for (let y = 1; y < 8; y++) g2.world.set(C[0] + x, py + y, C[2] + z, 0); }
    A2.x = C[0] + 0.5; A2.z = C[2] + 0.5; A2.y = py + 1; B2.x = C[0] + 0.5; B2.z = C[2] - 10; B2.y = py + 1; for (const p of [A2, B2]) { p.spawnProt = 0; p.iframe = 0; }
    for (let i = 0; i < 30; i++) g2.step(TICK); // B đứng yên 0,5 s
    A2.netCtl = net; A2.lagComp = 0.4; A2.yaw = 0; A2.pitch = 0.02; g2.give(A2, 'arrow', 5); g2.shootArrow(A2, 1, true, { boltV: 52, boltDmg: 8 });
    B2.x += 3; // B vừa né sang bên (máy người bắn chưa thấy)
    for (let i = 0; i < 40; i++) { g2.step(TICK); B2.vx = B2.vy = B2.vz = 0; } return B2.hp; };
  assert.ok(shoot(true) < 20, 'tên của người ở máy khác: trúng theo hình họ thấy');
  assert.equal(shoot(false), 20, 'người tại máy chủ phòng: không bù, trượt');
});

test('[w42] kênh nhanh: gói điều khiển kèm lại nhịp cũ (mất gói) → chủ phòng không chạy trùng nhịp nào; khách mở lại trang (đếm lại từ 0) vẫn nhận', () => {
  const cfg = { theme: 0, nTeams: 2, seed: 4242, noPhases: true };
  const H = new Game(cfg, mkfx()); H.addPlayer({ name: 'Host', team: 0 }); H.addPlayer({ name: 'Guest', team: 1 });
  const hs = new HostSync(H); hs.addRemote(H.players[1]); const hp = H.players[1];
  const C = new Game(cfg, mkfx()); C.addPlayer({ name: 'Host', team: 0 }); C.addPlayer({ name: 'Guest', team: 1 }); C.players[1].human = 0;
  const cs = new ClientSync(C, 1, C.fx); let now = 0; const sent = [];
  for (let t = 0; t < 120; t++) { now += TICK; C.players[1].ctl.mx = 1; const m = cs.tickInput(now, true); if (m) sent.push(m); }
  assert.ok(sent.some((m) => m.a.length > 2), 'gói có kèm lại nhịp cũ');
  sent.forEach((m, k) => { if (k % 5 !== 2) hs.onInput(hp, m); }); // mất 1/5 gói
  const seqs = hp.inq.map((e) => e[0]);
  assert.equal(new Set(seqs).size, seqs.length, 'không trùng nhịp');
  for (let k = 1; k < seqs.length; k++) assert.equal(seqs[k], seqs[k - 1] + 1, 'liền nhịp (gói kèm lại bù chỗ mất)');
  assert.equal(seqs[seqs.length - 1], cs.seq);
  for (let t = 0; t < 200; t++) { hs.step(); H.step(TICK); }
  assert.equal(hp.ack, cs.seq); hp.ack = 5000; hp.inTop = 5000; // giả như khách cũ đã chạy rất xa
  hs.onInput(hp, { t: 'i', s: 1, a: sent[0].a.slice(0, 2) });
  assert.equal(hp.inq.length, 2, 'đếm lại từ đầu → nhận lại');
});
