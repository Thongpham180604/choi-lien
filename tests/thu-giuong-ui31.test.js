// Thủ Giường w31 – hồ sơ: hạng, nhiệm vụ ngày, mở khoá đồ trang trí, MVP (logic thuần trong prog.js)
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis.window || {};
if (!window.Hub) window.Hub = { get: () => null, set: () => {}, t: (a) => a };
const P = await import('../games/thu-giuong/prog.js?ui31');
const T = (vi) => vi;
const prof = () => ({{ level: 1, xp: 0, rp: 0, stats: { matches: 0, wins: 0, kills: 0, finals: 0, beds: 0, deaths: 0, placed: 0, broken: 0, voids: 0, time: 0, best: 0, mvps: 0, missions: 0 }, seen: {} });

test('ui31: bậc hạng + phân hạng, không tụt khỏi bậc đã đạt', () => {
  assert.equal(P.rankOf(0).t, 0); assert.equal(P.rankOf(0).roman, 'III');
  assert.equal(P.rankOf(149).t, 0); assert.equal(P.rankOf(150).t, 1); assert.equal(P.rankOf(1500).t, P.RANKS.length - 1);
  for (let rp = 0; rp < 2500; rp += 37) { const r = P.rankOf(rp); assert.ok(r.k >= 0 && r.k <= 1); assert.ok(r.lo <= rp + 1); }
  const floor = P.RANKS[1].at; const d = P.rpDelta(floor + 2, { won: false, kills: 0, finals: 0, beds: 0, nT: 4, rank: 4 }); assert.ok(floor + 2 + d >= floor, 'thua không rơi khỏi bậc Bạc');
  assert.ok(P.rpDelta(0, { won: true, diff: 3, nT: 4, kills: 5, finals: 2, beds: 1 }) > P.rpDelta(0, { won: true, diff: 0, nT: 2, kills: 0, finals: 0, beds: 0 }), 'thắng khó + chơi tốt được nhiều hơn');
  assert.ok(P.rpDelta(500, { won: false, kills: 0, finals: 0, beds: 0, nT: 2, rank: 2 }) < 0);
});

test('ui31: nhiệm vụ ngày cố định theo ngày, không trùng loại, tiến độ + nhận thưởng một lần', () => {
  const a = P.pickMissions('2026-12-24').map((m) => m.id), b = P.pickMissions('2026-12-24').map((m) => m.id);
  assert.deepEqual(a, b); assert.equal(a.length, 3);
  for (let d = 1; d < 40; d++) { const l = P.pickMissions('2027-1-' + d); assert.equal(new Set(l.map((m) => m.k)).size, 3); }
  const p = prof(); const day = 'D1'; const ms = P.missionsToday(p, day); assert.equal(ms.length, 3);
  const big = { played: 9, won: 9, kills: 99, finals: 99, beds: 99, placed: 999, voids: 99, flawless: 1, hardwin: 1 };
  const done = P.trackMissions(p, day, big); assert.equal(done.length, 3);
  assert.equal(P.trackMissions(p, day, big).length, 0, 'xong rồi thì không báo lại');
  const id = ms[0].s.id; const xp = P.claimMission(p, day, id); assert.ok(xp > 0); assert.equal(P.claimMission(p, day, id), 0, 'không nhận hai lần');
  assert.equal(p.stats.missions, 1);
  P.missionsToday(p, 'D2'); assert.ok(p.ms.list.every((s) => s.p === 0 && !s.c), 'sang ngày mới → bộ nhiệm vụ mới');
});

test('ui31: điều kiện mở khoá + đồ mới mở giữa hai trạng thái hồ sơ', () => {
  const p = prof(); assert.ok(P.isOpen(p, { lvl: 0 })); assert.ok(!P.isOpen(p, { lvl: 5 }));
  assert.ok(!P.isOpen(p, { stat: 'beds', n: 5 })); const q = JSON.parse(JSON.stringify(p)); q.stats.beds = 10; q.level = 5; assert.ok(P.isOpen(q, { stat: 'beds', n: 5 }));
  assert.ok(!P.isOpen(p, { ach: 'flawless' }, {})); assert.ok(P.isOpen(p, { ach: 'flawless' }, { flawless: 1 }));
  const got = P.newlyOpen(p, q, {}).map(([k, o]) => k + ':' + o.id);
  assert.ok(got.includes('bedfx:flame') && got.includes('bedfx:confetti') && got.includes('title:breaker'), got.join());
  for (const L of [P.TITLES, P.BEDFX, P.DANCES]) { assert.ok(P.isOpen(prof(), L[0].how), 'món đầu luôn mở'); assert.equal(new Set(L.map((o) => o.id)).size, L.length); for (const o of L) assert.ok(P.howText(o.how, T).length > 0); }
});

test('ui31: điểm MVP ưu tiên giường và hạ gục cuối', () => {
  assert.ok(P.mvpScore({ kills: 1, finals: 0, beds: 1 }) > P.mvpScore({ kills: 3, finals: 0, beds: 0 }));
  assert.ok(P.mvpScore({ kills: 0, finals: 2 }) > P.mvpScore({ kills: 3 }));
});

test('ui31: hiệu ứng phá giường / ăn mừng chỉ gọi API hạt của Scene', () => {
  const calls = []; const sc = new Proxy({}, { get: (t, k) => (...a) => { calls.push(k); for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v)); } });
  const play = () => {}, flash = (o) => assert.ok(Number.isFinite(o.x) && o.col);
  for (const o of P.BEDFX) P.bedFx(o.id, sc, 10, 20, 30, [1, 0, 0], play, flash);
  for (const o of P.DANCES) for (let i = 0; i < 4; i++) P.victoryFx(o.id, sc, 10, 20, 30, [1, 0, 0], play, flash, i, 13);
  assert.ok(calls.length > 20); assert.ok(calls.every((k) => ['sparks', 'smoke', 'blockBurst'].includes(k)), [...new Set(calls)].join());
});
