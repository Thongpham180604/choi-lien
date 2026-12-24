// Chiến Hồn 3D – kiểm thử lõi 2,5D (không cần trình duyệt)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Arena, fighter, rng, simulate3, RING, ST, moveHalf, tracksSide, moveCost } from '../games/chien-hon/k3d/core/arena.js';
import { CLASS, CLASSES, BAL3 } from '../games/chien-hon/k3d/core/roster.js';

const DT = 1 / 120;
function duel(o = {}) { const b = new Arena({ map: 'temple', rand: rng(o.seed || 1) }); const mk = (id, team, x, face, w, s) => b.add(fighter({ id, team, x, face, w, s, ctrl: 'p', hp: 5 })); return { b, a: mk('A', 0, -(o.d || 110) / 2, 1, o.wa || 'sword', o.sa || []), c: mk('B', 1, (o.d || 110) / 2, -1, o.wb || 'sword', o.sb || []) }; }
const run = (b, t, each) => { for (let i = 0; i < t / DT; i++) { if (each) each(i * DT); b.step(DT); b.ev.length = 0; } };
const bout = (x, y, seed, lv = 6, each) => { const A = CLASS[x], B = CLASS[y]; return simulate3({ wa: A.w, sa: A.s, wb: B.w, sb: B.s, seed, la: lv, lb: lv, da: BAL3[x].dmg, ha: BAL3[x].hp, db: BAL3[y].dmg, hb: BAL3[y].hp, each }); };

test('lõi không đụng tới DOM hay Three.js', () => {
  for (const f of readdirSync(new URL('../games/chien-hon/k3d/core/', import.meta.url))) { const s = readFileSync(new URL('../games/chien-hon/k3d/core/' + f, import.meta.url), 'utf8'); assert.ok(!/from '[^']*(three|render3d|ui\/|input\/)/.test(s), f); assert.ok(!/\b(document|window|requestAnimationFrame)\b/.test(s), f); }
});
test('cùng hạt giống cho cùng một trận', () => { for (const [x, y] of [['kiem', 'thuong'], ['bua', 'kiem']]) { const p = bout(x, y, 5), q = bout(x, y, 5); assert.equal(p.hash, q.hash); assert.equal(p.winner, q.winner); assert.equal(p.t, q.t); } });
test('không ai rơi khỏi sàn tròn, thể lực luôn trong khoảng cho phép', () => {
  for (let s = 1; s <= 4; s++) for (const [x, y] of [['kiem', 'bua'], ['thuong', 'kiem']]) bout(x, y, s, 7, (b) => { for (const f of b.f) { const w = b.world(f.x, f.z, {}); assert.ok(Math.hypot(w.x, w.z) < RING + 130, `bán kính ${Math.hypot(w.x, w.z)}`); assert.ok(f.st3 <= ST.max && f.st3 >= -40, 'thể lực ' + f.st3); } });
});
test('xoay trục đấu giữ nguyên vị trí thế giới', () => {
  const { b, a, c } = duel({ d: 300 }); a.z = 95; c.z = -30; const p = b.world(a.x, a.z, {}), q = b.world(c.x, c.z, {}); b.turnTo(a, c); const p2 = b.world(a.x, a.z, {}), q2 = b.world(c.x, c.z, {});
  assert.ok(Math.hypot(p.x - p2.x, p.z - p2.z) < 1e-6); assert.ok(Math.hypot(q.x - q2.x, q.z - q2.z) < 1e-6); assert.ok(Math.abs(a.z) < 1e-6 && Math.abs(c.z) < 1e-6); assert.ok(b.W >= 450 && b.W <= RING);
});
test('né ngang tránh đòn thẳng, không tránh được đòn quét', () => {
  assert.ok(!tracksSide({ id: 'x', pose: 'thrust' })); assert.ok(tracksSide({ id: 'x', pose: 'sweep' })); assert.ok(moveHalf({ id: 'x', pose: 'thrust' }) < moveHalf({ id: 'x', pose: 'slash' }));
  const { b, a, c } = duel(); c.z = 90; assert.equal(b.zGate(a, c, { id: 't', pose: 'thrust' }), false); assert.equal(b.zGate(a, c, { id: 's', pose: 'sweep' }), true); c.z = 10; assert.equal(b.zGate(a, c, { id: 't', pose: 'thrust' }), true);
});
test('đạn bay thẳng trượt người đã lách', () => { const { b, c } = duel(); const p = { r: 12, z: 0 }; c.z = 0; assert.equal(b.zProj(p, c), true); c.z = 80; assert.equal(b.zProj(p, c), false); });
test('né ngang: rời trục rồi trục xoay theo, tốn thể lực', () => { const { b, a } = duel({ d: 260 }); const s0 = a.st3; a.in.side = 1; run(b, 0.1); assert.equal(a.st, 'dodge'); assert.ok(a.z > 20); assert.ok(a.st3 < s0 - 10); run(b, 0.6); assert.equal(a.side, 0); assert.ok(Math.abs(a.z) < 0.5); assert.ok(Math.abs(b.ax.yaw) > 0.1); });
test('thể lực: đánh dồn thì hụt hơi, hụt hơi thì không ra đòn được, nghỉ thì hồi', () => {
  const { b, a } = duel({ d: 500 }); run(b, 6, () => { if (!a.tired) { a.in.hvy = true; } }); assert.ok(a.tiredN >= 1, 'phải hụt hơi ít nhất một lần');
  const q = duel({ d: 500 }), f = q.a; q.b.spend(f, 200); assert.ok(f.tired); assert.ok(f.defMul > 1); f.in.atk = true; run(q.b, 0.1); assert.notEqual(f.st, 'atk'); run(q.b, 4); assert.equal(f.tired, false); assert.ok(Math.abs(f.defMul - 1) < 1e-9); assert.equal(f.st3, ST.max); f.in.atk = true; run(q.b, 0.1); assert.equal(f.st, 'atk'); assert.ok(f.st3 < ST.max);
});
test('đòn nặng tốn thể lực hơn đòn thường, vũ khí nặng tốn hơn', () => { const s = fighter({ w: 'sword' }), h = fighter({ w: 'hammer' }), L = { id: 'a', btn: 'atk' }; assert.ok(moveCost(s, { id: s.w.heavy, btn: 'hvy' }) > moveCost(s, L)); assert.ok(moveCost(h, L) > moveCost(s, L)); });
test('người chơi luôn nhìn đối thủ khi lùi', () => { const { b, a } = duel({ d: 300 }); a.lockOn = a.keepFace = true; run(b, 0.4, () => { a.in.mx = -1; }); assert.equal(a.face, 1); assert.ok(a.vx < 0); });
for (const [x, y] of [['kiem', 'thuong'], ['kiem', 'bua'], ['thuong', 'bua']]) test(`cân bằng ${x} – ${y}: không phái nào áp đảo`, () => { let w = 0; const n = 60; for (let i = 0; i < n; i++) { const sw = i & 1, r = sw ? bout(y, x, i + 1) : bout(x, y, i + 1); if (r.winner === (sw ? 1 : 0)) w++; } assert.ok(w / n > 0.3 && w / n < 0.7, `tỉ lệ thắng ${(w / n * 100).toFixed(0)}%`); });
test('ba phái đủ dữ liệu', () => { for (const c of CLASSES) { assert.equal(c.s.length, 4); assert.ok(BAL3[c.id].dmg > 0.5); } });
