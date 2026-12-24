// Chiến Hồn – luật đánh 3D gắn vào trận của game chính (k3d/core/rules3.js): thể lực, lách ngang, gạt đòn, luôn nhìn đối thủ.
// Không cần trình duyệt: chạy máy đấu máy trên bản đồ thật (có bệ, mối nguy), nhiều võ sĩ, kiểm tra không vỡ trận và cân bằng không lệch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Battle, fighter, rng } from '../games/chien-hon/logic.js';
import { MAPS, WEAPONS } from '../games/chien-hon/data.js';
import { install3, update3, rulesFor, simulateR3, ST } from '../games/chien-hon/k3d/core/rules3.js';

const DT = 1 / 120;
const run = (b, t, each) => { for (let i = 0; i < t / DT; i++) { if (each) each(i * DT); b.step(DT); b.ev.length = 0; } };
function duel(R, o = {}) { const b = install3(new Battle({ map: o.map || 'temple', rand: rng(o.seed || 1) }), R); const mk = (id, team, x, face, w) => b.add(fighter({ id, team, x, face, w, s: [], ctrl: 'p', hp: 5 })); return { b, a: mk('A', 0, -(o.d || 120) / 2, 1, o.wa || 'sword'), c: mk('B', 1, (o.d || 120) / 2, -1, o.wb || 'sword') }; }

test('rules3: lõi luật không đụng DOM / Three.js', () => { const s = readFileSync(new URL('../games/chien-hon/k3d/core/rules3.js', import.meta.url), 'utf8'); assert.ok(!/from '[^']*(three|render3d|ui\/|input\/)/.test(s)); assert.ok(!/\b(document|window|requestAnimationFrame)\b/.test(s)); });

test('rules3: mặc định theo chế độ – đám đông/phòng tập không thể lực, online tắt lách + thể lực, 2D cổ điển tắt hết trừ gạt', () => {
  const d = rulesFor('solo', {}, true); assert.deepEqual(d, { st: true, side: true, par: true, face: true });
  for (const k of ['squad', 'surv', 'adv', 'lab', 'tut']) assert.equal(rulesFor(k, {}, true).st, false, k);
  const n = rulesFor('net', { st3: 1, side3: 1 }, true); assert.equal(n.st, false); assert.equal(n.side, false);
  assert.deepEqual(rulesFor('solo', {}, false), { st: false, side: false, par: true, face: false });
  assert.equal(rulesFor('squad', { st3: 1 }, true).st, true); assert.equal(rulesFor('solo', { par3: 0 }, true).par, false); assert.equal(rulesFor('solo', { side3: 0 }, false).side, false);
});

test('rules3: lách ngang tránh đòn thẳng, rồi trượt về đường đấu (không xoay trục, không lệch x)', () => {
  const { b, a, c } = duel({ st: false, side: true }); const x0 = a.x; a.in.side = 1; run(b, 0.12); assert.equal(a.st, 'dodge'); assert.ok(a.z > 20, 'z ' + a.z);
  assert.equal(b.zGate(c, a, { id: 't', pose: 'thrust' }), false); assert.equal(b.zGate(c, a, { id: 's', pose: 'sweep' }), true);
  run(b, 0.9); assert.equal(a.side, 0); assert.ok(Math.abs(a.z) < 0.5, 'về đường đấu ' + a.z); assert.ok(Math.abs(a.x - x0) < 60, 'x không trôi xa'); assert.equal(b.f.length, 2);
});

test('rules3: thể lực tốn khi đánh dồn → hụt hơi chặn đòn, nghỉ thì hồi; tắt luật thì không trừ', () => {
  const { b, a } = duel({ st: true, side: false }, { d: 400 }); let tired = false;
  for (let i = 0; i < 40 && !tired; i++) { a.in.atk = true; run(b, 0.12); tired = a.tired; } assert.ok(tired, 'phải hụt hơi'); assert.ok(a.st3 <= ST.tiredOk);
  run(b, 3); assert.ok(!a.tired && a.st3 > ST.tiredOk, 'hồi ' + a.st3);
  const o = duel({ st: false, side: false, face: false }, { d: 400 }); for (let i = 0; i < 20; i++) { o.a.in.atk = true; run(o.b, 0.12); } assert.equal(o.a.tired, false); assert.equal(o.a.st3, ST.max);
  update3(b, { st: false }); assert.equal(a.tired, false); assert.equal(a.st3, ST.max);
});

test('rules3: tắt gạt đòn → không còn cửa sổ gạt; bật lại thì có', () => {
  const { b, a } = duel({ par: false }); assert.equal(a.pw, false); update3(b, { par: true }); assert.notEqual(a.pw, false);
  const { a: h } = duel({ face: true }); assert.ok(!h.keepFace, 'ctrl p không phải người'); const b2 = install3(new Battle({ map: 'temple', rand: rng(2) }), { face: true }); const p = b2.add(fighter({ id: 'H', team: 0, x: 0, face: 1, w: 'sword', s: [], ctrl: 'human' })); assert.equal(p.keepFace, true);
});

test('rules3: máy đấu máy trên mọi bản đồ thật (bệ, mối nguy) với đủ luật – không NaN, trận kết thúc, cùng hạt giống cùng kết quả', () => {
  let ends = 0, sides = 0;
  for (let i = 0; i < MAPS.length; i++) { const m = MAPS[i].id, wa = WEAPONS[(i * 7) % WEAPONS.length].id, wb = WEAPONS[(i * 13 + 5) % WEAPONS.length].id;
    const r = simulateR3(Battle, fighter, rng, { seed: i + 1, map: m, wa, wb, la: 6, lb: 6, limit: 160, each: (b) => { for (const f of b.f) { assert.ok(f.st3 <= ST.max && f.st3 >= -40, 'thể lực ' + f.st3); assert.ok(Math.abs(f.z || 0) < 200, 'z ' + f.z); } } });
    if (r.b.over) ends++; for (const f of r.b.f) sides += f.sideN || 0;
    if (i < 3) { const q = simulateR3(Battle, fighter, rng, { seed: i + 1, map: m, wa, wb, la: 6, lb: 6, limit: 160 }); assert.equal(q.hash, r.hash); } }
  assert.ok(ends >= MAPS.length - 1, 'trận kết thúc ' + ends + '/' + MAPS.length); assert.ok(sides > 5, 'máy biết lách ' + sides);
});

test('rules3: đám đông 1 chọi 4 + quái vẫn chạy (lách/thể lực không phá luồng đánh nhiều người)', () => {
  const extra = [{ id: 'C', team: 1, x: 320, face: -1, w: 'spear', s: [], lv: 4 }, { id: 'D', team: 1, x: 420, face: -1, w: 'bow', s: [], lv: 4 }, { id: 'E', team: 1, x: -400, face: 1, w: 'hammer', s: [], lv: 4 }];
  const r = simulateR3(Battle, fighter, rng, { seed: 9, map: 'bamboo', wa: 'katana', wb: 'dagger', la: 8, lb: 4, extra, limit: 200 }); assert.ok(r.t > 1); assert.ok(r.b.f.length >= 5);
});

test('rules3: cân bằng – bật luật 3D không làm vũ khí nào áp đảo (mỗi loại thắng 25–75%, lệch trung bình ≤ 15 điểm %)', () => {
  const W = ['sword', 'spear', 'hammer', 'dagger', 'katana', 'staff'], rate = (R) => { const win = {}, tot = {}; for (const w of W) win[w] = tot[w] = 0;
    for (let i = 0; i < W.length; i++) for (let j = 0; j < W.length; j++) if (i !== j) for (let s = 1; s <= 3; s++) { const r = simulateR3(Battle, fighter, rng, { seed: s * 31 + i * 7 + j, wa: W[i], wb: W[j], la: 6, lb: 6, limit: 150, rules: R }); tot[W[i]]++; tot[W[j]]++; if (r.winner === 0) win[W[i]]++; else if (r.winner === 1) win[W[j]]++; }
    return W.map((w) => win[w] / tot[w]); };
  const a = rate({ st: false, side: false, par: true, face: false }), b = rate({}); const shift = a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / W.length;
  for (let i = 0; i < W.length; i++) assert.ok(b[i] >= 0.25 && b[i] <= 0.75, W[i] + ' ' + b[i].toFixed(2)); assert.ok(shift <= 0.15, 'lệch ' + shift.toFixed(3));
});
