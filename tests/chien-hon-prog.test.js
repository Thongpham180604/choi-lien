// Chiến Hồn – lưu trữ (nâng cấp save cũ), nhiệm vụ ngày/tuần, chuỗi ngày, mùa giải, thành tựu, thông thạo
import test from 'node:test';
import assert from 'node:assert/strict';

// Hub giả với kho bộ nhớ; đặt trước khi nạp mô-đun (state.js đọc save khi import)
const store = {};
const OLD = { v: 1, gold: 4321, owned: { w: ['sword', 'katana', 'future_blade'], s: ['beam'], a: ['b4'] }, slv: { beam: 3 }, wlv: { katana: 4 }, train: { hp: 2 },
  load: { w: 'katana', s: ['beam'], gear: [], col: '#fff', look: { skin: '#000' } }, camp: { stars: { '0-0': 3, '0-1': 2 } }, stats: { wins: 12, losses: 3, kills: 60, parries: 30 },
  best: { surv: 4 }, opt: { quality: 0 }, name: 'An', wm: { sword: 12 }, rank: { pts: 300, best: 320, w: 10, l: 2, streak: 1 }, daily: { day: '2026-12-1', streak: 5, q: [{ id: 'win', p: 1, c: false }], bonus: true }, futureKey: { a: 1 } };
store.save = JSON.stringify(OLD);
globalThis.window = { Hub: { get: (k, d) => (k in store ? JSON.parse(store[k]) : d), set: (k, v) => { store[k] = JSON.stringify(v); return true; }, t: (vi) => vi, lang: () => 'vi', toast: () => {} } };

const ST = await import('../games/chien-hon/state.js');
const Q = await import('../games/chien-hon/quests.js');
const P = await import('../games/chien-hon/progression.js');
const { S, migrate, fresh, _reload, SCHEMA } = ST;
const at = (y, m, d) => () => new Date(y, m - 1, d, 12);

test('save cũ (v1) nạp được, giữ dữ liệu, thêm trường mới, sao lưu bản cũ', () => {
  assert.equal(S.gold, 4321); assert.equal(S.name, 'An'); assert.equal(S.camp.stars['0-0'], 3); assert.equal(S.wlv.katana, 4);
  assert.equal(S.v, 1, 'giữ v=1 để bản cũ không xoá save'); assert.equal(S.sv, SCHEMA);
  assert.ok(S.owned.w.includes('katana') && S.owned.w.includes('future_blade'), 'giữ id lạ của bản mới hơn');
  for (const id of fresh().owned.w) assert.ok(S.owned.w.includes(id), 'đồ miễn phí luôn có: ' + id);
  assert.equal(S.stats.wins, 12); assert.equal(S.stats.perfect, 0); assert.deepEqual(S.stats.mw, {});
  assert.equal(S.opt.quality, 0); assert.equal(S.opt.rounds, 3);
  assert.equal(S.load.look.skin, '#000'); assert.ok(S.load.look.hair, 'look được bổ sung');
  assert.equal(S.loadP.w, 'katana', 'loadP lấy từ load khi thiếu');
  assert.equal(S.rank.pts, 300); assert.equal(S.rank.sw, 0); assert.ok(Array.isArray(S.rank.hist));
  assert.deepEqual(S.futureKey, { a: 1 }); assert.equal(S.prog.bestStreak, 5);
  assert.ok(store.save_bak1, 'đã sao lưu save cũ');
});

test('save hỏng không làm sập, giá trị sai được thay mặc định', () => {
  for (const bad of [null, 5, 'x', [], { gold: 'abc', owned: 'nope', stats: { wins: 'NaN', kills: -3 }, load: 7, camp: null, rank: 'r', daily: { q: 'x' }, wm: { sword: 'a', axe: 3 } }]) {
    const s = migrate(bad); assert.ok(Number.isFinite(s.gold) && s.gold >= 0); assert.ok(Array.isArray(s.owned.w) && s.owned.w.length);
    assert.ok(s.load && s.load.look && s.loadP && s.stats && s.camp.stars && s.prog.sDays); assert.equal(s.sv, SCHEMA);
    if (bad && bad.wm) { assert.deepEqual(s.wm, { axe: 3 }); assert.equal(s.stats.kills, 0); assert.equal(s.stats.wins, 0); assert.equal(s.rank, null); assert.equal(s.daily, null); }
  }
  const s = migrate({ ...OLD, sv: 99, newer: [1] }); assert.equal(s.sv, 99, 'save bản mới hơn không bị hạ cấp'); assert.deepEqual(s.newer, [1]); assert.equal(s.gold, 4321);
  assert.deepEqual(JSON.parse(JSON.stringify(migrate(JSON.parse(JSON.stringify(migrate(OLD)))))), JSON.parse(JSON.stringify(migrate(OLD))), 'nâng cấp lặp lại không đổi');
});

test('nhiệm vụ ngày: chọn cố định theo ngày, cộng tiến độ, nhận thưởng một lần, thưởng trọn bộ', () => {
  _reload(null); Q._setClock(at(2026, 12, 14));
  const D = Q.daily(); assert.equal(D.q.length, 3); assert.equal(new Set(D.q.map((q) => q.id)).size, 3);
  _reload(null); assert.deepEqual(Q.daily().q.map((q) => q.id), D.q.map((q) => q.id), 'cùng ngày cùng nhiệm vụ');
  S.daily.q = [{ id: 'win', p: 0, c: false }, { id: 'combo', p: 0, c: false }, { id: 'kill', p: 0, c: false }];
  Q.qAdd('win'); Q.qAdd('win', 5); assert.equal(S.daily.q[0].p, 3, 'không vượt mục tiêu');
  Q.qAdd('combo', 8); Q.qAdd('combo', 5); assert.equal(S.daily.q[1].p, 8, 'loại max giữ giá trị lớn nhất');
  assert.equal(Q.qClaim(1), 0, 'chưa xong không nhận được');
  const g0 = S.gold; assert.equal(Q.qClaim(0), 150); assert.equal(Q.qClaim(0), 0); assert.equal(S.gold, g0 + 150);
  Q.qAdd('combo', 12); Q.qAdd('kill', 12); Q.qClaim(1); assert.equal(Q.qClaim(2), 140 + Q.DAILY_BONUS);
  S.daily.q = [{ id: 'removed_quest', p: 0, c: false }]; assert.equal(Q.daily().q.length, 3, 'id nhiệm vụ lạ được làm lại');
  assert.ok(Q.qText(Q.daily().q[0], 'vi').length > 0);
});

test('chuỗi ngày: tăng liên tiếp, bùa giữ chuỗi khi lỡ 1 ngày, mốc thưởng một lần', () => {
  _reload(null); let day = 1; Q._setClock(() => new Date(2026, 11, day, 9));
  for (; day <= 7; day++) Q.daily();
  day = 7; assert.equal(Q.daily().streak, 7); assert.equal(S.prog.freeze, 1, 'ngày 7 nhận bùa');
  const g0 = S.gold, got = Q.claimStreak(); assert.equal(got, Q.streakGold(7) + 100 + 300, 'mốc 3 và 7 cộng khi nhận'); assert.equal(S.gold, g0 + got); assert.equal(Q.claimStreak(), 0);
  day = 9; Q.daily(); assert.equal(S.daily.streak, 8, 'lỡ 1 ngày dùng bùa'); assert.equal(S.prog.freeze, 0); assert.ok(S.daily.saved);
  day = 10; Q.daily(); assert.equal(Q.claimStreak(), Q.streakGold(9), 'mốc đã nhận không lặp');
  day = 13; Q.daily(); assert.equal(S.daily.streak, 1, 'lỡ 2 ngày không bùa thì mất chuỗi'); assert.equal(S.prog.bestStreak, 9);
  // qua tháng / năm
  _reload(null); Q._setClock(at(2026, 12, 31)); Q.daily(); Q._setClock(at(2027, 1, 1)); assert.equal(Q.daily().streak, 2);
});

test('nhiệm vụ tuần: đổi mỗi thứ Hai, qAdd cộng cả ngày và tuần, chế độ khác nhau, thưởng trọn tuần', () => {
  _reload(null); Q._setClock(at(2026, 12, 14)); // thứ Hai
  const wk = Q.weekly().wk; Q._setClock(at(2026, 12, 20)); assert.equal(Q.weekly().wk, wk, 'Chủ nhật cùng tuần'); assert.equal(Q.weekLeft(), 1);
  Q._setClock(at(2026, 12, 21)); assert.notEqual(Q.weekly().wk, wk);
  S.weekly.q = [{ id: 'win', p: 0, c: false }, { id: 'modes', p: 0, c: false }, { id: 'surv', p: 0, c: false }];
  S.daily = { day: '2026-12-21', streak: 1, q: [{ id: 'win', p: 0, c: false }, { id: 'kill', p: 0, c: false }, { id: 'skill', p: 0, c: false }], bonus: false };
  Q.qAdd('win', 2); assert.equal(S.daily.q[0].p, 2); assert.equal(S.weekly.q[0].p, 2);
  for (const m of ['solo', 'solo', 'boss', 'rank', 'squad']) Q.qAdd('modes', m); assert.equal(S.weekly.q[1].p, 4);
  Q.qAdd('win', 50); Q.qAdd('surv', 12);
  const g0 = S.gold; Q.wClaim(0); Q.wClaim(1); const last = Q.wClaim(2);
  assert.equal(last, 500 + Q.WEEKLY_BONUS); assert.equal(S.gold, g0 + 500 + 550 + 500 + Q.WEEKLY_BONUS); assert.equal(S.prog.weeks, 1);
});

test('xếp hạng theo mùa: bảo vệ bậc, thưởng cuối mùa, hạ mềm 2 bậc, danh hiệu, mốc thắng', () => {
  _reload(null); Q._setClock(at(2026, 12, 5));
  for (let i = 0; i < 40; i++) Q.rankResult(true);
  assert.equal(Q.tierOf(), 6); assert.equal(S.rank.sPeak, 6); assert.equal(S.rank.sw, 40);
  const p = S.rank.pts; Q.rankResult(false); assert.ok(S.rank.pts >= Q.TIERS[6].at && S.rank.pts <= p);
  assert.equal(Q.claimSeasonWins(9), 0); assert.equal(Q.claimSeasonWins(3), 1000); assert.equal(Q.claimSeasonWins(3), 0, 'nhận một lần');
  Q._setClock(at(2027, 1, 2));
  assert.equal(Q.rankPts(), Q.TIERS[4].at, 'Huyền thoại → Kim cương');
  assert.deepEqual({ ...S.rank.pend }, { sid: 2026 * 12 + 11, peak: 6, gold: Q.SEASON_GOLD[6] }); assert.equal(S.titles.sz6, 1);
  assert.equal(S.rank.sw, 0); assert.deepEqual(S.rank.sClaim, []); assert.equal(S.rank.seasons, 1);
  const g0 = S.gold; assert.equal(Q.claimSeason(), 3000); assert.equal(Q.claimSeason(), 0); assert.equal(S.gold, g0 + 3000);
  // không đấu trận nào cả mùa thì không có thưởng
  Q._setClock(at(2027, 2, 2)); Q.rankPts(); assert.equal(S.rank.pend, null); assert.equal(S.rank.pts, Q.TIERS[2].at);
  assert.ok(Q.seasonName(2027 * 12, 'en').includes('2027'));
});

test('tổng kết trận và thành tựu: cập nhật chỉ số, mở bậc một lần, danh hiệu hiện trong tên', () => {
  _reload(null); Q._setClock(at(2026, 12, 15));
  const g0 = S.gold;
  const r = P.matchEnd({ kind: 'solo', win: true, hp: 1, diff: 4 });
  assert.equal(S.stats.perfect, 1); assert.equal(S.stats.legendW, 1); assert.equal(S.stats.hardW, 1); assert.equal(S.stats.wst, 1); assert.equal(S.stats.mw.solo, 1);
  assert.ok(r.ach.some((a) => a.id === 'perfect0') && r.ach.some((a) => a.id === 'legend0'));
  assert.ok(!S.titles.nemesis, 'danh hiệu Khắc Tinh cần 10 trận');
  assert.equal(S.gold, g0 + r.gold); assert.equal(P.achCheck(true).length, 0, 'không mở lại');
  P.matchEnd({ kind: 'solo', win: false, hp: 0 }); assert.equal(S.stats.wst, 0);
  assert.deepEqual(P.matchEnd({ kind: 'duo', win: true }).ach, []);
  S.stats.parries = 200; const got = P.achCheck(true).map((a) => a.id); assert.deepEqual(got, ['parry0', 'parry1']); assert.ok(S.titles.wall);
  assert.equal(P.setTitle('saint'), false, 'không đeo được danh hiệu chưa có'); assert.ok(P.setTitle('wall'));
  const spec = ST.playerSpec(ST.validLoad(S.load), { progress: true, name: 'An' });
  assert.equal(spec.look.ttl, 'Thiết Bích'); assert.equal(spec.name, 'An');
  assert.equal(ST.playerSpec(ST.validLoad(S.load), { progress: false }).look.ttl, '', 'phòng tập không hiện danh hiệu');
  for (const tr of P.TRACKS) { assert.equal(tr.n.length, tr.g.length, tr.id); for (const k in tr.t) assert.ok(P.TITLES[tr.t[k]], tr.t[k]); for (let i = 1; i < tr.n.length; i++) assert.ok(tr.n[i] > tr.n[i - 1]); }
});

test('thông thạo: sao mở vệt chém và hiệu ứng, chọn màu chỉ khi đủ sao', () => {
  _reload(null);
  assert.equal(ST.wCos('sword'), null);
  ST.mAdd('sword', 3); let c = ST.wCos('sword'); assert.equal(c.stars, 1); assert.equal(c.trail, 'steel'); assert.ok(!c.spark && !c.glow);
  assert.equal(ST.setTrail('sword', 'ember'), false);
  ST.mAdd('sword', 30); assert.equal(ST.mStars('sword'), 3); assert.ok(ST.setTrail('sword', 'jade')); c = ST.wCos('sword'); assert.equal(c.c2, '#2fa36b'); assert.ok(c.spark && !c.glow);
  ST.mAdd('sword', 100); c = ST.wCos('sword'); assert.ok(c.glow && c.aura && c.len === 1.5);
  assert.ok(ST.playerSpec(ST.validLoad(S.load), {}).look.cos.aura);
  assert.equal(P.matchEnd({ kind: 'surv', wave: 3 }).ach.length >= 0, true);
  assert.ok(P.achCheck(true).length === 0 && S.ach.soulw0, '5★ mở thành tựu Hồn Khí'); assert.ok(S.titles.soul);
});
