// [w25] Đua online (Hub.race): Math.random theo hạt giống (hub.js – khối HubRand), xếp hạng / định dạng / mã hóa tin nhắn (sdk/race.js – RaceCore),
// và nối vào cổng game (nút 🌐, build băm race.js, game điều chỉnh cho cuộc đua).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const hub = readFileSync(new URL('../src/sdk/hub.js', import.meta.url), 'utf8');
const HR = new Function(hub.slice(hub.indexOf('/* @rand-start */'), hub.indexOf('/* @rand-end */')) + '; return HubRand;')();
const race = readFileSync(new URL('../src/sdk/race.js', import.meta.url), 'utf8');
const C = new Function(race.slice(race.indexOf('/* @race-core-start */'), race.indexOf('/* @race-core-end */')) + '; return RaceCore;')();

test('HubRand: tắt hạt giống → dùng Math.random gốc; bật → dãy xác định, cùng hạt giống cùng dãy', () => {
  let nat = 0; const r = HR.make(() => (nat++, 0.5));
  assert.equal(r.on, false); assert.equal(r.random(), 0.5); assert.equal(nat, 1);
  r.seed(12345); assert.equal(r.on, true);
  const a = Array.from({ length: 50 }, () => r.random());
  assert.equal(nat, 1, 'không gọi Math.random gốc khi đang có hạt giống');
  assert.ok(a.every((x) => x >= 0 && x < 1));
  assert.ok(new Set(a).size > 45, 'đủ ngẫu nhiên');
  const r2 = HR.make(Math.random); r2.seed(12345);
  assert.deepEqual(Array.from({ length: 50 }, () => r2.random()), a);
  r2.seed(12346); assert.notDeepEqual(Array.from({ length: 50 }, () => r2.random()), a);
  r.seed(null); assert.equal(r.on, false); assert.equal(r.random(), 0.5);
});

test('HubRand.step: mỗi bước gieo lại theo (hạt giống, số bước) – số lần gọi khác nhau ở bước trước không làm lệch bước sau', () => {
  const A = HR.make(Math.random), B = HR.make(Math.random);
  A.seed(777); B.seed(777);
  A.step(); A.random(); A.random(); A.random(); // máy A vẽ nhiều hiệu ứng hơn
  B.step(); B.random();
  A.step(); B.step();
  assert.equal(A.steps, 2); assert.equal(B.steps, 2);
  assert.deepEqual([A.random(), A.random()], [B.random(), B.random()]);
  // tắt hạt giống thì step không làm gì
  const N = HR.make(() => 0.25); N.step(); assert.equal(N.steps, 0); assert.equal(N.random(), 0.25);
});

test('HubRand.rng: bộ sinh riêng theo nhãn, không đụng Math.random; mix trộn đều', () => {
  const a = HR.rng(99, 3), b = HR.rng(99, 3), c = HR.rng(99, 4);
  const xa = [a(), a(), a()]; assert.deepEqual([b(), b(), b()], xa); assert.notDeepEqual([c(), c(), c()], xa);
  const seen = new Set(); for (let k = 0; k < 1000; k++) seen.add(HR.mix(1, k)); assert.equal(seen.size, 1000);
  assert.ok(HR.mix(1, 0) >= 0 && HR.mix(1, 0) <= 0xffffffff);
  // phân bố gần đều
  const r = HR.rng(2024, 1); let sum = 0; for (let i = 0; i < 20000; i++) sum += r(); assert.ok(Math.abs(sum / 20000 - 0.5) < 0.02);
});

test('RaceCore.encode/decode: gọn, khứ hồi, chống dữ liệu xấu', () => {
  const p = { st: 'fin', s: 1234.56789, f: '1:23', t: 83456.7, w: true, lo: true };
  const e = C.encode(p);
  assert.deepEqual(e, [1, 1234.568, '1:23', 83457, 1, 1]);
  assert.deepEqual(C.decode(JSON.parse(JSON.stringify(e))), { st: 'fin', s: 1234.568, f: '1:23', t: 83457, w: true, lo: true });
  assert.deepEqual(C.encode({ st: 'run', s: null, t: 10 }), [0, null, '', 10, 0, 0]);
  assert.deepEqual(C.encode({ st: '???', s: NaN, f: 'x'.repeat(99), t: -5 }), [3, null, 'x'.repeat(24), 0, 0, 0]);
  assert.equal(C.decode(null), null); assert.equal(C.decode([9, 1, '', 0, 0, 0]), null); assert.equal(C.decode([0, 1]), null);
  assert.deepEqual(C.decode([2, 'x', 5, -3, 7, 1]), { st: 'left', s: null, f: '', t: 0, w: false, lo: true });
  assert.ok(JSON.stringify({ r: 'p', id: 3, d: e }).length < 60, 'tin nhắn điểm nhỏ');
});

test('RaceCore.valid: chỉ nhận tin đúng dạng', () => {
  assert.ok(C.valid({ r: 'cfg', c: { m: 'easy', l: 0, d: 180 } }));
  assert.ok(C.valid({ r: 'go', id: 2, seed: 99, c: {} }));
  assert.ok(C.valid({ r: 'p', id: 2, d: [0, 5, '', 100, 0, 0] }));
  assert.ok(C.valid({ r: 'end', id: 2 })); assert.ok(C.valid({ r: 'setup' })); assert.ok(C.valid({ r: 'hi' }));
  for (const bad of [null, 5, 'x', {}, { r: 1 }, { r: 'go', id: 1 }, { r: 'go', id: '1', seed: 2, c: {} }, { r: 'p', id: 1, d: [7] }, { r: 'nope' }, { r: 'cfg' }]) assert.equal(C.valid(bad), false, JSON.stringify(bad));
});

test('RaceCore.cleanCfg: chế độ chuỗi ngắn, màn trong khoảng, thời gian thuộc danh sách', () => {
  const D = [60, 120, 180, 300, 600];
  assert.deepEqual(C.cleanCfg({ m: 'hard', l: 7, d: 300 }, D), { m: 'hard', l: 7, d: 300 });
  assert.deepEqual(C.cleanCfg({ m: null, l: -4, d: 7 }, D), { m: null, l: 0, d: 180 });
  assert.deepEqual(C.cleanCfg({ m: 5, l: 1e9, d: '600' }, D), { m: '5', l: 9999, d: 600 });
  assert.deepEqual(C.cleanCfg(null, D), { m: null, l: 0, d: 180 });
});

const P = (seat, st, s, t, o = {}) => Object.assign({ seat, name: 'P' + seat, st, s, f: '', t, w: false, lo: false }, o);
const order = (l, by) => C.rank(l, by).map((p) => p.seat + '#' + p.place).join(' ');

test('RaceCore.rank: điểm cao trước; về đích trước đang chơi; đã rời cuối cùng', () => {
  assert.equal(order([P(0, 'fin', 100, 5000), P(1, 'fin', 300, 9000), P(2, 'run', 999, 0), P(3, 'left', 5000, 0)]), '1#1 0#2 2#3 3#4');
  // điểm bằng nhau khi thua (hết mạng): trụ lâu hơn đứng trước
  assert.equal(order([P(0, 'fin', 50, 4000), P(1, 'fin', 50, 9000)]), '1#1 0#2');
  // đồng hạng hoàn toàn
  assert.equal(order([P(0, 'fin', 50, 4000), P(1, 'fin', 50, 4000)]), '0#1 1#1');
  // có điểm đứng trên không có điểm
  assert.equal(order([P(0, 'fin', null, 1000), P(1, 'fin', 3, 9000)]), '1#1 0#2');
});

test('RaceCore.rank: điểm thấp là tốt (thời gian, số nước) và thắng/thua', () => {
  assert.equal(order([P(0, 'fin', 95, 95000, { lo: true, w: true }), P(1, 'fin', 61, 61000, { lo: true, w: true })]), '1#1 0#2');
  // người giải xong luôn đứng trên người thua dù "điểm" tốt hơn
  assert.equal(order([P(0, 'fin', null, 20000, { w: false }), P(1, 'fin', 300, 99000, { lo: true, w: true })]), '1#1 0#2');
});

test('RaceCore.rank theo thời gian (game giải đố): bỏ qua điểm, nhanh hơn đứng trước', () => {
  const l = [P(0, 'fin', 40, 70000, { w: true }), P(1, 'fin', 99, 52000, { w: true }), P(2, 'run', 5, 0), P(3, 'fin', 3, 10000, { w: false })];
  assert.equal(order(l, 'time'), '1#1 0#2 3#3 2#4');
  assert.equal(order(l, 'score'), '1#1 0#2 3#3 2#4'.replace('1#1 0#2', '1#1 0#2'));
  // bản sao – không sửa danh sách gốc
  const l2 = [P(0, 'run', 1, 0)]; C.rank(l2); assert.equal(l2[0].place, undefined);
});

test('RaceCore.allDone / show / mmss', () => {
  assert.equal(C.allDone([P(0, 'fin', 1, 1), P(1, 'left', 0, 0)]), true);
  assert.equal(C.allDone([P(0, 'fin', 1, 1), P(1, 'run', 0, 0)]), false);
  assert.equal(C.allDone([P(0, 'left', 1, 1)]), false, 'không ai còn trong phòng');
  assert.equal(C.show(P(0, 'fin', 12.345, 1000, { f: '0:12' })), '0:12');
  assert.equal(C.show(P(0, 'run', 12.345, 1000)), '12.35');
  assert.equal(C.show(P(0, 'fin', null, 83000)), '1:23');
  assert.equal(C.show(P(0, 'fin', null, 9400)), '9.4s');
  assert.equal(C.show(P(0, 'left', 5, 0)), '');
  assert.equal(C.mmss(0), '0:00'); assert.equal(C.mmss(61999), '1:01'); assert.equal(C.mmss(-5), '0:00');
});

test('Hub: Math.random bọc từ đầu, Hub.race / Hub.seed / Hub.score, nạp trễ race.js, thẻ tạm dừng có nút Đua online', () => {
  assert.match(hub, /Math\.random = rand\.random/);
  assert.match(hub, /rand\.step\(\); update\(step\)/);
  assert.match(hub, /sc\.src = '\.\.\/\.\.\/sdk\/race\.js'/);
  assert.match(hub, /race: race, get seed\(\)/);
  assert.match(hub, /score: function \(v\)/);
  assert.match(hub, /btn\('race', t\('Đua online với bạn bè'/);
  assert.match(hub, /else if \(c === 'race'\) race\.open\(\)/);
  assert.match(hub, /r\.mode === 'race'/);
  // đang đua: Hub.gameOver không hiện thẻ kết thúc / không ghi kỷ lục (kể cả khi game tự gọi lúc đang xem kết quả)
  assert.match(hub, /flushTime\(\);\n[^\n]*\n    if \(racing\(\)\) \{ [^\n]*raceImpl\.over\(o, [^\n]*return null; \}/);
  // hub.js không phình quá nhiều: phần lớn mã ở race.js
  assert.ok(hub.length < 90000, 'hub.js ' + hub.length);
});

test('build băm race.js trước hub.js; cổng game có nút 🌐 Đua online cho game một người', () => {
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
  assert.match(build, /'sdk\/race\.js', 'sdk\/net\.js', 'sdk\/hub\.js'/);
  const play = readFileSync(new URL('../src/js/play.js', import.meta.url), 'utf8');
  assert.match(play, /data-c="race"/); assert.match(play, /G\.send\('race'\)/);
  assert.match(play, /!g\.norace && !g\.online/);
});

test('race.js: adapter lower có thể là hàm theo chế độ (áp cho điểm trực tiếp và khi game không tự nói lower)', () => {
  const race = readFileSync(new URL('../src/sdk/race.js', import.meta.url), 'utf8');
  assert.match(race, /function lowerA\(\)/);
  assert.match(race, /p\.lo = o\.lower != null \? !!o\.lower : lowerA\(\)/);
});

test('game: bộ khung arcade/puzzle khai báo Hub.race.adapt; game giữ đề theo Hub.race.rng; game không hợp đua có "norace"', () => {
  const G = new URL('../games/', import.meta.url);
  for (const d of readdirSync(G)) {
    for (const f of ['arcade.js', 'puzzle.js']) {
      const p = new URL(d + '/' + f, G);
      if (existsSync(p)) assert.match(readFileSync(p, 'utf8'), /Hub\.race\.adapt\(/, d + '/' + f);
    }
  }
  const rd = (g, f = 'main.js') => readFileSync(new URL(g + '/' + f, G), 'utf8');
  assert.match(rd('do-min'), /dailyBoard\(cw, ch, mines, Hub\.race\.rng\(7\)\)/);
  assert.match(rd('sudoku'), /Hub\.race\.rng\(3\)/);
  assert.match(rd('ghep-so'), /Hub\.race\.rng\(5\)/);
  for (const g of ['bao-tang', 'cau-ca', 'vuc-sau', 'quan-ca-phe']) assert.equal(JSON.parse(rd(g, 'game.json')).norace, true, g);
});
