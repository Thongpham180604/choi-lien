// net2p.js – lớp online 2 người (mỗi người một máy) dùng chung cho 12 game: phần thuần (không DOM) + kiểm tra cấu trúc từng game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rng, withRng, lerp, lerpAng, q, num, Interp, Clock, judge, machine, createOnline } from '../games/bong-ban/net2p.js';

const GAMES = ['ban-dia', 'bat-buom', 'bong-ban', 'bong-ro', 'ca-sau-tuc-gian', 'chat-tre', 'dac-nhiem', 'dai-chien-sung', 'danh-bong-chay', 'dap-muoi', 'dien-kinh', 'do-xe-tai-tinh'];
const rd = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('net2p.js giống hệt nhau ở cả 12 game, game.json đánh dấu online', () => {
  const master = rd('games/bong-ban/net2p.js');
  for (const g of GAMES) {
    assert.equal(rd(`games/${g}/net2p.js`), master, g + ': net2p.js lệch bản gốc');
    const j = JSON.parse(rd(`games/${g}/game.json`));
    assert.equal(j.online, true, g + ': game.json thiếu "online": true');
    const m = rd(`games/${g}/main.js`);
    assert.match(m, /from '\.\/net2p\.js'/, g + ': main.js không dùng net2p.js');
    assert.match(m, /createOnline\(/, g);
    // nút Online chỉ hiện khi Hub.net hỗ trợ
    assert.match(m, /NET\.supported|Hub\.net && Hub\.net\.supported/, g + ': thiếu kiểm tra supported');
  }
});

test('rng: cùng hạt giống → cùng dãy, khác hạt → khác dãy; withRng trả lại Math.random', () => {
  const a = rng(12345), b = rng(12345), c = rng(54321);
  const sa = Array.from({ length: 20 }, a), sb = Array.from({ length: 20 }, b), sc = Array.from({ length: 20 }, c);
  assert.deepEqual(sa, sb); assert.notDeepEqual(sa, sc);
  for (const v of sa) assert.ok(v >= 0 && v < 1);
  const mr = Math.random, r1 = rng(7), r2 = rng(7);
  const x = withRng(r1, () => [Math.random(), Math.random()]);
  assert.equal(Math.random, mr);
  assert.deepEqual(x, [r2(), r2()]);
  assert.throws(() => withRng(rng(1), () => { throw new Error('x'); }));
  assert.equal(Math.random, mr, 'Math.random được trả lại cả khi lỗi');
});

test('q/num: làm tròn gói tin và kẹp số xấu từ mạng', () => {
  assert.equal(q(1.23456, 2), 1.23); assert.equal(q(-0.06, 1), -0.1); assert.equal(q('x'), 0);
  assert.equal(num('5', 0, 10), 5); assert.equal(num(99, 0, 10), 10); assert.equal(num(NaN, 0, 10, 3), 3); assert.equal(num(undefined, 0, 10, 4), 4); assert.equal(num(Infinity, 0, 10, 2), 2);
  assert.equal(lerp(0, 10, 0.25), 2.5);
  const a = lerpAng(Math.PI - 0.1, -Math.PI + 0.1, 0.5); // đi đường ngắn qua ±π
  assert.ok(Math.abs(Math.abs(a) - Math.PI) < 1e-9);
});

test('Interp: nội suy giữa hai ảnh chụp, giữ nguyên ngoài khoảng, bỏ gói cũ/trùng', () => {
  const I = new Interp(5);
  assert.equal(I.at(0), null);
  I.push(100, { x: 0 }); I.push(200, { x: 10 });
  assert.equal(I.push(150, { x: 99 }), false, 'gói đến muộn bị bỏ');
  let o = I.at(150); assert.equal(o.a.x, 0); assert.equal(o.b.x, 10); assert.equal(o.f, 0.5);
  o = I.at(50); assert.equal(o.a.x, 0); assert.equal(o.f, 0);
  o = I.at(260); assert.equal(o.a.x, 10); assert.equal(o.late, 60);
  for (let t = 300; t <= 1000; t += 100) I.push(t, { x: t });
  assert.equal(I.b.length, 5, 'giới hạn bộ đệm'); assert.equal(I.latest.x, 1000); assert.equal(I.latestT, 1000);
  I.clear(); assert.equal(I.latest, null);
});

test('Clock: ước lượng lệch đồng hồ máy kia, chọn mẫu ít trễ nhất', () => {
  const C = new Clock(), off = 5000; let t = 0, seed = rng(3);
  for (let i = 0; i < 12; i++) {
    const up = 20 + seed() * 60, down = 20 + seed() * 60; // trễ không đối xứng 20–80 ms mỗi chiều
    const sent = t, peerT = t + up + off, recv = t + up + down; C.sample(sent, peerT, recv); t += 300;
  }
  assert.ok(C.ok); assert.ok(Math.abs(C.off - off) < 40, 'lệch ước lượng ' + C.off);
  assert.ok(C.rtt > 30 && C.rtt < 170);
  C.sample(10, 0, 5); C.sample(0, 0, 9000); // gói xấu bị bỏ qua
  assert.ok(Math.abs(C.off - off) < 40);
});

test('mô phỏng mạng trễ 120 ms: nhân vật bên kia vẽ bằng Interp lệch ít và không giật lùi', () => {
  // chủ phòng gửi vị trí 25 lần/giây (đồng hồ chủ), khách nội suy tại hostNow − 110 ms
  const speed = 150, sendEvery = 40, oneWay = 60, idelay = 110, I = new Interp();
  const pos = (t) => (t / 1000) * speed;
  let maxErr = 0, prevX = -Infinity;
  const inbox = [];
  for (let t = 0; t <= 3000; t += 8) { // khung hình 120 Hz
    if (t % sendEvery === 0) inbox.push({ arrive: t + oneWay + (t % 3) * 5, at: t, x: pos(t) });
    while (inbox.length && inbox[0].arrive <= t) { const m = inbox.shift(); I.push(m.at, { x: m.x }); }
    if (t < 400) continue;
    const o = I.at(t - idelay); const x = o.a.x + (o.b.x - o.a.x) * Math.min(1, o.f);
    maxErr = Math.max(maxErr, Math.abs(x - pos(t - idelay)));
    assert.ok(x >= prevX - 1e-9, 'không giật lùi'); prevX = x;
  }
  assert.ok(maxErr < 0.5, 'sai số nội suy ' + maxErr);
});

test('judge: cao hơn thắng / thấp hơn thắng, hoà, bên không có kết quả thua', () => {
  assert.equal(judge(5, 3), 0); assert.equal(judge(3, 5), 1); assert.equal(judge(4, 4), -1);
  assert.equal(judge(2.5, 3.1, true), 0); assert.equal(judge(null, 3), 1); assert.equal(judge(3, null), 0); assert.equal(judge(null, null), -1);
});

test('machine: sẵn sàng → bắt đầu → kết thúc, đếm tỉ số, chặn gói lặp/cũ', () => {
  const m = machine();
  assert.equal(m.ready(0, 1, { a: 1 }), false); assert.equal(m.ready(1, 1, null), true);
  assert.deepEqual(m.cfg, [{ a: 1 }, null]);
  assert.equal(m.start(1), true); assert.equal(m.playing, true); assert.equal(m.start(1), false, 'không bắt đầu lại cùng ván');
  assert.equal(m.finish(2, { win: 0 }), false, 'kết quả sai ván bị bỏ');
  assert.equal(m.finish(1, { win: 0 }), true); assert.equal(m.finish(1, { win: 1 }), false, 'kết quả lặp bị bỏ');
  assert.deepEqual(m.wins, [1, 0]); assert.equal(m.playing, false);
  // đấu lại: ready cũ (k=1) không tính
  assert.equal(m.ready(0, 1), false); assert.equal(m.ready(0, 2), false); assert.equal(m.ready(1, 2), true);
  m.start(2); m.finish(2, { win: -1 }); assert.deepEqual(m.wins, [1, 0], 'hoà / hợp sức không cộng tỉ số');
  m.ready(0, 3); m.ready(1, 3); m.start(3); m.finish(3, { win: 1 }); assert.deepEqual(m.wins, [1, 1]);
});

test('createOnline chạy được khi không có Hub.net (ẩn nút Online, không lỗi)', () => {
  const N = createOnline({ title: 'x', kind: 'rt' });
  assert.equal(N.supported, false); assert.equal(N.active, false); assert.equal(N.playing, false);
  assert.equal(N.host, true); assert.equal(N.me, 0);
  N.send({ t: 'a' }); N.prog(1); N.done(1); N.finish({ win: 0 }); N.ready(); // không có phòng → bỏ qua êm
  assert.ok(Math.abs(N.renderT() - (N.hostNow() - N.idelay)) < 50);
});
