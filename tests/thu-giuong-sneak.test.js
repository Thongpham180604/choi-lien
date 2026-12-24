// Bed War (thu-giuong) – ngồi giữ mép như thể loại gốc: không bước khỏi mép, nghiêng ra ~0,3 khối, lùi bắc cầu, đi chéo trượt dọc mép,
// bước xuống bậc thấp (giường) được, xuống hẳn 1 khối thì không, bị hất vẫn văng khỏi mép; tốc độ ngồi = 30 % đi bộ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, WALK, SNEAK, EDGE } from '../games/thu-giuong/sim.js';
import { B } from '../games/thu-giuong/data.js';
import { G } from '../games/thu-giuong/world.js';

const CX = 40, CZ = 40;
function mk(shape) {
  const build = (w) => {
    shape(w);
    const info = { teams: [], order: [0, 1] };
    info.teams[0] = { c: [CX, G, CZ], spawn: [CX + 0.5, G + 1, CZ + 0.5, 0], gen: [CX, G, CZ], shop: [0, 0, 0], upg: [0, 0, 0] };
    info.teams[1] = { c: [100, G, 100], spawn: [100.5, G + 1, 100.5, 0], gen: [100, G, 100], shop: [0, 0, 0], upg: [0, 0, 0] };
    return info;
  };
  const g = new Game({ build, noPhases: true, infinite: true, noGens: true, noWin: true, respawnAlways: true, noBeds: true, voidY: G - 14 });
  const p = g.addPlayer({ name: 'A', team: 0, human: 0 });
  return { g, p };
}
const square = (r) => (w) => { for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) w.set(CX + x, G, CZ + z, B.STONE); };
function settle(g, p, x, z, y = G + 1) { p.x = x; p.z = z; p.y = y + 0.05; p.vx = p.vz = p.vy = 0; for (let i = 0; i < 30; i++) g.step(1 / 60); }
// chạy n giây với điều khiển cố định; trả về độ cao thấp nhất
function run(g, p, sec, dt = 1 / 60, each) { let minY = p.y; for (let i = 0; i < Math.round(sec / dt); i++) { if (each) each(i); g.step(dt); minY = Math.min(minY, p.y); } return minY; }

test('ngồi: tốc độ = 30 % đi bộ', () => {
  assert.ok(Math.abs(SNEAK - WALK * 0.3) < 1e-9);
  const { g, p } = mk(square(12)); settle(g, p, CX + 0.5, CZ + 0.5);
  p.yaw = 0; p.ctl.mz = 1; p.ctl.sneak = true; run(g, p, 1);
  const z0 = p.z; run(g, p, 1); assert.ok(Math.abs((z0 - p.z) - SNEAK) < 0.05, 'đi được ' + (z0 - p.z));
});

test('ngồi: đi thẳng ra mép theo 16 hướng, mọi tốc độ / nhịp khung → không rơi, nghiêng ra ngoài mép 0,25–0,3 khối', () => {
  const r = 3, lo = CX - r, hi = CX + r + 1;
  for (const dt of [1 / 20, 1 / 30, 1 / 60, 1 / 144]) for (const mode of ['walk', 'speed', 'sprintIn', 'slowStick']) for (let a = 0; a < 16; a++) {
    const { g, p } = mk(square(r)); settle(g, p, CX + 0.5, CZ + 0.5);
    p.yaw = a * Math.PI / 8; p.ctl.sneak = true; p.ctl.mz = mode === 'slowStick' ? 0.35 : 1;
    if (mode === 'speed') { p.eff.speed = 99; p.eff.boost = 99; }
    if (mode === 'sprintIn') { p.vx = -Math.sin(p.yaw) * 5.7; p.vz = -Math.cos(p.yaw) * 5.7; } // đang chạy nhanh thì bấm ngồi ngay sát mép
    const y0 = p.y; const minY = run(g, p, 7, dt);
    const tag = `dt=1/${Math.round(1 / dt)} ${mode} hướng ${a}`;
    assert.ok(p.alive && minY > y0 - 1e-6, tag + ': rơi ' + (y0 - minY));
    const out = Math.max(lo - p.x, p.x - hi, lo - p.z, p.z - hi);
    assert.ok(out <= 0.3 + 1e-9, tag + ': vượt mép ' + out);
    if (a % 2 === 0 && mode !== 'slowStick') assert.ok(out > 0.22, tag + ': nghiêng ra mép quá ít ' + out); // hướng thẳng / chéo 45° tới góc
  }
});

test('ngồi: đi chéo vào mép thì trượt dọc mép tới góc rồi dừng (cắt từng trục riêng)', () => {
  const { g, p } = mk(square(3)); settle(g, p, CX + 0.5, CZ + 0.5);
  p.yaw = -Math.PI / 2 + 0.35; // chủ yếu +X, hơi về -Z
  p.ctl.sneak = true; p.ctl.mz = 1; const y0 = p.y;
  run(g, p, 1.5); const zMid = p.z; run(g, p, 8);
  assert.ok(p.y > y0 - 1e-6, 'không rơi');
  assert.ok(p.x > CX + 4 + 0.22 && p.x <= CX + 4 + 0.3, 'đứng tì mép X: ' + (p.x - CX - 4));
  assert.ok(p.z < zMid - 1 && p.z >= CZ - 3 - 0.3 - 1e-9, 'trượt dọc mép về góc: ' + p.z);
});

test('ngồi: cầu 1 khối – đi ngang / xoay / đổi hướng liên tục không rơi; không ngồi thì rơi', () => {
  const bridge = (w) => { for (let x = -10; x <= 10; x++) w.set(CX + x, G, CZ, B.STONE); };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 30; t++) {
    const { g, p } = mk(bridge); settle(g, p, CX + 0.5, CZ + 0.5); const y0 = p.y; p.ctl.sneak = true; let yaw = rnd() * 6.28;
    const minY = run(g, p, 6, 1 / 60, (i) => { if (i % 15 === 0) { p.ctl.mx = Math.round(rnd() * 2 - 1); p.ctl.mz = rnd() * 2 - 1; p.ctl.sprint = rnd() < 0.5; } yaw += (rnd() - 0.5) * 0.3; p.yaw = yaw; });
    assert.ok(p.alive && minY > y0 - 1e-6, 'lượt ' + t + ' rơi');
  }
  const { g, p } = mk(bridge); settle(g, p, CX + 0.5, CZ + 0.5); p.yaw = 0; p.ctl.mz = 1; run(g, p, 2);
  assert.ok(p.y < G, 'không ngồi thì bước ra khỏi cầu và rơi');
});

test('ngồi: mép trong chữ L và mép ngoài góc chéo', () => {
  const L = (w) => { for (let x = 0; x <= 6; x++) w.set(CX + x, G, CZ, B.STONE); for (let z = 0; z <= 6; z++) w.set(CX, G, CZ + z, B.STONE); };
  for (let a = 0; a < 16; a++) {
    const { g, p } = mk(L); settle(g, p, CX + 0.5, CZ + 0.5); const y0 = p.y; p.yaw = a * Math.PI / 8; p.ctl.sneak = true; p.ctl.mz = 1;
    assert.ok(run(g, p, 8) > y0 - 1e-6, 'chữ L hướng ' + a);
  }
});

test('ngồi: bước xuống bậc thấp (giường 0,56) được, xuống hẳn 1 khối thì giữ lại', () => {
  const steps = (w) => { square(4)(w); for (let x = -4; x <= 4; x++) for (let z = -4; z <= 0; z++) w.set(CX + x, G + 1, CZ + z, B.STONE); for (let x = -1; x <= 1; x++) w.set(CX + x, G + 2, CZ - 2, B.BED); };
  { // trên khối cao 1 → xuống mặt dưới: bị giữ
    const { g, p } = mk(steps); settle(g, p, CX + 0.5, CZ - 2.5, G + 2); p.x = CX + 3.5; settle(g, p, CX + 3.5, CZ - 1.5, G + 2); const y0 = p.y;
    p.yaw = Math.PI; p.ctl.sneak = true; p.ctl.mz = 1; run(g, p, 4); // +Z, ra mép bậc
    assert.ok(Math.abs(p.y - y0) < 1e-6, 'không xuống bậc 1 khối: ' + (p.y - y0)); assert.ok(p.z > CZ + 1 && p.z <= CZ + 1 + 0.3 + 1e-9, 'nghiêng qua bậc ' + (p.z - CZ - 1));
  }
  { // trên giường → xuống mặt khối: được
    const { g, p } = mk(steps); settle(g, p, CX + 0.5, CZ - 1.5, G + 2.56); const y0 = p.y; assert.ok(Math.abs(y0 - (G + 2.56)) < 1e-6, 'đứng trên giường ' + y0);
    p.yaw = Math.PI; p.ctl.sneak = true; p.ctl.mz = 1; run(g, p, 2);
    assert.ok(Math.abs(p.y - (G + 2)) < 1e-6, 'bước xuống từ giường: ' + p.y);
  }
});

test('ngồi: lùi bắc cầu chéo / thẳng vẫn đặt khối và không rơi', () => {
  for (const yawOff of [0, Math.PI / 4, -Math.PI / 4, 0.3]) {
    const { g, p } = mk(square(1)); settle(g, p, CX + 0.5, CZ + 0.5);
    p.inv[0] = { id: 'wool', n: 64 }; p.sel = 0; p.yaw = Math.PI + yawOff; p.pitch = -1.3; // quay lưng về -Z (đi lùi về -Z)
    p.ctl.sneak = true; p.ctl.mz = -1; p.ctl.use = true; const y0 = p.y; let deaths = 0;
    run(g, p, 10, 1 / 60, () => { if (!p.alive) deaths++; });
    assert.equal(deaths, 0); assert.ok(p.y > y0 - 1e-6, 'không rơi (lệch ' + yawOff + ')');
    assert.ok(Math.hypot(p.x - CX - 0.5, p.z - CZ - 0.5) > 4, 'đã bắc cầu xa ' + Math.hypot(p.x - CX - 0.5, p.z - CZ - 0.5).toFixed(2) + ' (lệch ' + yawOff + ')');
  }
});

test('ngồi: bị hất vẫn văng khỏi mép; nhảy khỏi mép khi ngồi vẫn được', () => {
  { const { g, p } = mk(square(2)); settle(g, p, CX + 2.5, CZ + 0.5); p.ctl.sneak = true; g.step(1 / 60);
    g.knock(p, 1, 0, 1, 0.6, 1, 0); run(g, p, 3); assert.ok(p.y < G || !p.alive || p.x > CX + 3.3, 'bị hất ra ngoài: x=' + p.x.toFixed(2) + ' y=' + p.y.toFixed(2)); }
  { const { g, p } = mk(square(2)); settle(g, p, CX + 2.5, CZ + 0.5); p.ctl.sneak = true; p.yaw = -Math.PI / 2; p.ctl.mz = 1; run(g, p, 1);
    assert.ok(p.x > CX + 3.2 && p.y >= G + 1 - 1e-6, 'đang tì mép');
    p.vx = 4; p.ctl.jump = true; run(g, p, 0.05); p.ctl.jump = false; p.ctl.sneak = false; run(g, p, 2); assert.ok(p.y < G, 'nhảy ra khỏi mép'); }
});

test('máy (bot): giữ mép (ctl.edge) theo cùng thuật toán', () => {
  const { g, p } = mk(square(2)); settle(g, p, CX + 0.5, CZ + 0.5); p.yaw = 0; p.ctl.mz = 1; p.ctl.edge = true; const y0 = p.y; run(g, p, 5);
  assert.ok(p.y > y0 - 1e-6 && CZ - 2 - p.z > 0.2 && CZ - 2 - p.z <= 0.3 + 1e-9, 'bot đứng tì mép ' + (CZ - 2 - p.z));
  assert.equal(EDGE.STEP, 0.6); assert.equal(EDGE.BACK, 0.05);
});

test('kẹt trong khối: đẩy ra chỗ trống gần nhất / đi xuyên ra được, không rơi xuyên sàn', () => {
  { // giường thấp xuất hiện chỗ chân đang đứng → bước lên trên; khối đầy → đẩy ra cạnh
    const { g, p } = mk(square(3)); settle(g, p, CX + 0.5, CZ + 0.5); g.world.set(CX, G + 1, CZ, B.BED); g.step(1 / 60);
    for (let i = 0; i < 20; i++) g.step(1 / 60); assert.ok(Math.abs(p.y - (G + 1.56)) < 1e-6, 'đứng lên giường: ' + p.y);
    const q = mk(square(3)); settle(q.g, q.p, CX + 0.5, CZ + 0.5); q.g.world.set(CX, G + 1, CZ, B.STONE); q.g.step(1 / 60);
    assert.ok(!q.g.world.boxHits(q.p.x, q.p.y, q.p.z, q.p.hw, q.p.h) && Math.hypot(q.p.x - CX - 0.5, q.p.z - CZ - 0.5) <= 0.81, 'ra cạnh gần nhất');
  }
  { // khối ngang thân (chân + đầu) ở mép người → đẩy ngang ra
    const { g, p } = mk(square(3)); settle(g, p, CX + 0.9, CZ + 0.5); for (let y = 1; y <= 3; y++) g.world.set(CX + 1, G + y, CZ, B.STONE); g.step(1 / 60);
    assert.ok(!g.world.boxHits(p.x, p.y, p.z, p.hw, p.h) && Math.abs(p.y - (G + 1)) < 1e-6, 'đẩy ngang ' + p.x);
  }
  { // bị bọc kín trong cột 1×1 cao: đi xuyên ra ngoài, giữ độ cao
    const { g, p } = mk(square(3)); settle(g, p, CX + 0.5, CZ + 0.5); for (let y = 1; y <= 4; y++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) g.world.set(CX + dx, G + y, CZ + dz, B.STONE);
    p.yaw = 0; p.ctl.mz = 1; run(g, p, 0.5); assert.ok(p.z < CZ - 1.3 && !g.world.boxHits(p.x, p.y, p.z, p.hw, p.h), 'ra khỏi khối: z=' + p.z.toFixed(2) + ' y=' + p.y.toFixed(2));
    assert.ok(p.y >= G + 1 - 1e-6, 'không rơi xuyên sàn ' + p.y);
  }
  { // rơi nhanh (55 khối/giây) không xuyên qua giường 0,56 / khối
    for (const b of [B.BED, B.STONE]) { const { g, p } = mk(square(3)); g.world.set(CX, G + 1, CZ, b); p.x = CX + 0.5; p.z = CZ + 0.5; p.y = G + 30; p.vy = -55; run(g, p, 2);
      assert.ok(p.y >= G + 1 + 0.55, 'đứng trên khối ' + b + ': ' + p.y); }
  }
});
