// Thủ Giường – kiểm thử chơi mạng: mã hoá điều khiển, chia đội, đồng bộ chủ ↔ khách (dự đoán + đối chiếu), khối đổi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../games/thu-giuong/sim.js';
import { Bot } from '../games/thu-giuong/ai.js';
import { ITEMS } from '../games/thu-giuong/data.js';
import { HostSync, ClientSync, TICK, SNAP_EVERY, encInput, decInput, icode, iid } from '../games/thu-giuong/netsync.js';

globalThis.window = globalThis.window || {};
window.Hub = window.Hub || { t: (vi) => vi };
const { planTeams, buildRoster, TEAM_OPTS } = await import('../games/thu-giuong/online.js');

const FX = ['sound', 'burst', 'hurt', 'botPing', 'hitmark', 'death', 'bedBroken', 'place', 'breakFx', 'dig', 'step', 'land', 'pickup', 'loot', 'drink', 'explosion', 'trail', 'genPop', 'trap', 'teamOut', 'teamMsg', 'announce', 'gameOver', 'stuckArrow'];
const mkfx = (log) => Object.fromEntries(FX.map((n) => [n, () => { if (log) log.push(n); }]));

test('mạng: mã hoá/giải mã điều khiển giữ nguyên giá trị (lượng tử hoá)', () => {
  const c = { mx: -0.71, mz: 1, jump: true, sneak: false, sprint: true, attack: true, use: false, autoJump: true, edge: false, clicks: 2, uses: 1, aim: [0.123, -4.5, 7.25] };
  const a = encInput(c, 7.0, -0.4, 3);
  assert.ok(a.every((v) => Number.isInteger(v)), 'chỉ số nguyên');
  const d = decInput(JSON.parse(JSON.stringify(a)));
  assert.equal(d.mx, -0.71); assert.equal(d.mz, 1); assert.equal(d.jump, true); assert.equal(d.sneak, false); assert.equal(d.sprint, true);
  assert.equal(d.attack, true); assert.equal(d.autoJump, true); assert.equal(d.clicks, 2); assert.equal(d.uses, 1); assert.equal(d.sel, 3);
  assert.ok(Math.abs(d.yaw - (7.0 - 2 * Math.PI)) < 1e-4, 'góc quay được gói về [-π, π]');
  assert.ok(Math.abs(d.pitch + 0.4) < 1e-4);
  assert.deepEqual(d.aim, [0.123, -4.5, 7.25]);
  // dữ liệu xấu từ mạng bị kẹp lại
  const bad = decInput([9999, -9999, 0, 99999, 0, 50, -3, 77]);
  assert.equal(bad.mx, 1); assert.equal(bad.mz, -1); assert.equal(bad.clicks, 4); assert.equal(bad.uses, 0); assert.equal(bad.sel, 8); assert.ok(bad.pitch <= 1.56);
  for (const id of Object.keys(ITEMS)) assert.equal(iid(icode(id)), id, 'mã vật phẩm 2 chiều');
});

test('mạng: chia đội giữ lựa chọn, người tự động vào đội vắng, tự nâng cỡ đội', () => {
  const r = planTeams([0, -1, 0, -1], [true, true, true, true], 2, 2);
  assert.deepEqual(r.team, [0, 1, 0, 1]); assert.equal(r.size, 2);
  const r2 = planTeams([0, 0, 0, -1], [true, true, true, false], 2, 1);
  assert.equal(r2.size, 3, 'cỡ đội nâng theo đội đông nhất'); assert.equal(r2.team[3], -1, 'ghế trống không vào đội');
  assert.deepEqual(TEAM_OPTS, [2, 3, 4, 8]);
  const lb = { cfg: { teams: 2, size: 2 }, pick: [1, -1, -1], on: [true, true, false], prof: [{ sk: 'ninja' }, {}] };
  const { ro, size } = buildRoster(lb, ['Chủ', 'Khách'], 5);
  assert.equal(size, 2); assert.equal(ro.length, 4, '2 đội × 2 chỗ, ghế trống là máy');
  assert.equal(ro.filter((x) => x.s >= 0).length, 2);
  assert.equal(ro.find((x) => x.s === 0).t, 1); assert.equal(ro.find((x) => x.s === 1).t, 0);
  assert.deepEqual(buildRoster(lb, ['Chủ', 'Khách'], 5), { ro, size }, 'cùng đầu vào → cùng danh sách trên mọi máy');
});

// mô phỏng 2 máy với độ trễ một chiều LAT giây; trả về số liệu
function run(LAT, ticks, opt = {}) {
  const cfg = { theme: 0, nTeams: 2, seed: 4242 };
  const H = new Game(cfg, mkfx()); const roster = [[0, 'Host'], [1, 'Guest']];
  for (const [t, n] of roster) H.addPlayer({ name: n, team: t, human: -1 });
  const hs = new HostSync(H); H.fx = hs.wrapFx(H.fx);
  H.players[0].bot = new Bot(H, H.players[0], 1, 'defend');
  hs.addRemote(H.players[1]);
  const C = new Game(cfg, mkfx());
  for (const [t, n] of roster) C.addPlayer({ name: n, team: t, human: -1 });
  C.players[1].human = 0;
  const cs = new ClientSync(C, 1, C.fx);
  const q2c = [], q2h = []; let now = 0, maxErr = 0; const me = C.players[1];
  for (let tick = 0; tick < ticks; tick++) {
    now += TICK;
    const c = me.ctl; c.mx = 0; c.mz = 1; c.jump = tick % 50 < 3; c.sprint = Math.floor(tick / 120) % 2 === 0;
    me.yaw += 0.02; me.pitch = -0.2;
    const msg = cs.tickInput(now); if (msg) q2h.push([now + LAT, JSON.stringify(msg)]);
    while (q2h.length && q2h[0][0] <= now) hs.onInput(H.players[1], JSON.parse(q2h.shift()[1]));
    hs.step(); if (opt.place && tick === 200) H.world.set(20, 30, 20, 5, 1); H.step(TICK);
    if (hs.tick % SNAP_EVERY === 0) q2c.push([now + LAT, JSON.stringify(hs.snapshot())]);
    while (q2c.length && q2c[0][0] <= now) cs.apply(JSON.parse(q2c.shift()[1]), now);
    cs.frame(now, TICK);
    if (tick > 120 && cs.err > maxErr) maxErr = cs.err;
  }
  return { H, C, hs, cs, maxErr };
}

test('mạng: dự đoán của khách khớp mô phỏng của chủ (trễ 0 / 60 / 150 ms)', () => {
  for (const LAT of [0, 0.06, 0.15]) {
    const { H, C, cs } = run(LAT, 60 * 12);
    assert.ok(cs.snaps > 100, 'nhận ảnh chụp đều');
    assert.equal(cs.corr, 0, `không phải sửa vị trí (trễ ${LAT})`);
    const a = H.players[1], b = C.players[1];
    // khách đi trước chủ đúng bằng các nhịp chưa được xác nhận
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 7 * (LAT * 2 + 0.1) + 0.5, `vị trí khách gần vị trí chủ (trễ ${LAT})`);
    const bot = H.players[0], cb = C.players[0];
    assert.ok(Math.hypot(bot.x - cb.x, bot.z - cb.z) < 3, 'máy của chủ được nội suy bên khách');
  }
});

test('mạng: khối đổi gửi dạng delta, gói đồng bộ lại khớp thế giới; ảnh chụp nhỏ', () => {
  const { H, C, hs } = run(0.05, 400, { place: true });
  let diff = 0; for (const i of hs.changed.keys()) if (H.world.d[i] !== C.world.d[i]) diff++;
  assert.equal(diff, 0, 'thế giới khách khớp chủ');
  assert.ok(hs.changed.size >= 1);
  // khách mới nối lại: áp gói ô đổi vào bản đồ gốc
  const C2 = new Game({ theme: 0, nTeams: 2, seed: 4242 }, mkfx());
  for (const [t, n] of [[0, 'Host'], [1, 'Guest']]) C2.addPlayer({ name: n, team: t, human: -1 });
  const cs2 = new ClientSync(C2, 1, C2.fx);
  for (const ch of hs.worldChunks()) cs2.applyWorld(ch);
  for (const i of hs.changed.keys()) assert.equal(C2.world.d[i], H.world.d[i]);
  assert.ok(JSON.stringify(hs.snapshot(true)).length < 16000, 'ảnh chụp đầy đủ < 16 KB');
  assert.ok(JSON.stringify(hs.snapshot()).length < 4000, 'ảnh chụp thường nhỏ');
});
