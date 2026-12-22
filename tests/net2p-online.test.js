// [w25] net2p.js – chơi online 2 người (mỗi người một máy) cho 11 game hành động/đua/nhịp điệu:
// luồng trạng thái (đồng hồ hai máy, nội suy), tiện ích nội suy, một phiên chủ phòng ↔ khách qua phòng giả trong bộ nhớ có trễ mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Stream, Net2P, lerp, lerpAng, lerpWrap, lerpList, rng, q1, q2, q3 } from '../games/thien-thach/net2p.js';

const GAMES = ['san-trum', 'song-sung', 'thien-thach', 'tho-ren', 'thuyen-buom', 'trong-hoi', 'tung-hung', 'van-truot', 'vua-drift', 'xe-tang', 'xep-gach'];
const G = (p) => new URL('../games/' + p, import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('net2p: 11 game dùng cùng một bản net2p.js (giống hệt từng byte), có nút 🌐 Online, móc đấu lại và khai báo "online": true', () => {
  const ref = readFileSync(G('thien-thach/net2p.js'), 'utf8');
  for (const g of GAMES) {
    assert.equal(readFileSync(G(g + '/net2p.js'), 'utf8'), ref, g + '/net2p.js khác bản gốc');
    const src = readFileSync(G(g + '/main.js'), 'utf8') + (g === 'xep-gach' ? readFileSync(G(g + '/ui.js'), 'utf8') : '');
    assert.ok(/from '\.\/net2p\.js'/.test(src), g + ': chưa nhập net2p.js');
    assert.ok(src.includes('new Net2P('), g + ': chưa tạo phiên Net2P');
    assert.ok(src.includes('net.again()'), g + ': Hub "Chơi lại" chưa chuyển thành xin đấu lại');
    assert.ok(src.includes('🌐 Online'), g + ': thiếu nút 🌐 Online');
    assert.ok(/Hub\.net && Hub\.net\.supported|Hub\.net\.supported/.test(src), g + ': nút Online phải ẩn khi Hub.net không hỗ trợ');
    assert.ok(!/saveScore\([^)]*online/.test(src), g + ': kết quả online không được ghi bảng điểm');
    const j = JSON.parse(readFileSync(G(g + '/game.json'), 'utf8'));
    assert.equal(j.online, true, g + ' game.json online');
    assert.ok(j.help.includes('🌐 Online') && j.help_en.includes('🌐 Online'), g + ' help');
  }
});

test('Stream: lệch đồng hồ lấy theo gói nhanh nhất, nội suy đúng giữa hai bản, quá bản cuối thì giữ bản cuối và báo thời gian vượt', () => {
  const st = new Stream(20); // nhịp 50 ms → trễ vẽ = 50*1.35+18 = 85.5 ms
  assert.equal(st.sample(0), null);
  const OFF = 100000; // đồng hồ máy nhận chạy trước 100 s
  // gửi mỗi 50 ms, trễ mạng dao động 40–90 ms
  const jit = [40, 90, 55, 70, 40, 85, 60];
  for (let i = 0; i < jit.length; i++) assert.ok(st.add(i * 50, { x: i * 10 }, OFF + i * 50 + jit[i]));
  assert.ok(Math.abs(st.off - (OFF + 40)) < 1e-9, 'lệch = trễ nhỏ nhất');
  // giờ người gửi đang vẽ = at - off - delay
  const at = OFF + 40 + 85.5 + 125; // → rt = 125 ms: giữa bản 2 (100) và 3 (150)
  const s = st.sample(at);
  assert.equal(s.a.x, 20); assert.equal(s.b.x, 30); assert.ok(Math.abs(s.k - 0.5) < 1e-9); assert.equal(s.ex, 0);
  const s2 = st.sample(OFF + 40 + 85.5 + 400);
  assert.equal(s2.a, s2.b); assert.equal(s2.b.x, 60); assert.ok(Math.abs(s2.ex - 0.1) < 1e-9);
  assert.ok(st.sample(OFF + 40 + 85.5 + 5000).ex <= 0.25, 'ngoại suy có giới hạn');
  // gói cũ / trùng bị bỏ
  assert.equal(st.add(100, { x: -1 }, OFF + 999), false); assert.equal(st.last.x, 60);
  // đồng hồ bên kia chạy lại từ đầu (tải lại trang) → làm lại luồng
  assert.ok(st.add(-10000 + 0, { x: 7 }, OFF + 2000) === false || st.last.x === 7);
  const st2 = new Stream(20); st2.add(10000, { x: 1 }, 50000); assert.ok(st2.add(10, { x: 2 }, 50100)); assert.equal(st2.last.x, 2); assert.equal(st2.buf.length, 1);
  // giữ tối đa 40 bản
  const st3 = new Stream(30); for (let i = 0; i < 100; i++) st3.add(i * 33, { i }, i * 33 + 20); assert.equal(st3.buf.length, 40); assert.equal(st3.n, 100);
});

test('tiện ích nội suy & ngẫu nhiên theo hạt giống', () => {
  assert.equal(lerp(2, 6, 0.25), 3);
  const PI = Math.PI;
  assert.ok(Math.abs(lerpAng(PI - 0.1, -PI + 0.1, 0.5) - PI) < 1e-9, 'góc đi đường ngắn qua ±π');
  assert.ok(Math.abs(lerpWrap(350, 10, 0.5, 360) - 0) < 1e-9 || Math.abs(lerpWrap(350, 10, 0.5, 360) - 360) < 1e-9);
  assert.equal(lerpWrap(10, 350, 0.25, 360), 5);
  const out = lerpList([[1, 0], [2, 10]], [[2, 20], [3, 5]], 0.5, 0, (a, b, k) => [b[0], lerp(a[1], b[1], k)]);
  assert.deepEqual(out, [[2, 15], [3, 5]]);
  const r1 = rng(42), r2 = rng(42), a = [r1(), r1(), r1()], b = [r2(), r2(), r2()];
  assert.deepEqual(a, b); assert.ok(a.every((v) => v >= 0 && v < 1)); assert.notDeepEqual(a, [rng(43)(), 0, 0].slice(0, 3));
  assert.equal(q1(1.26), 1.3); assert.equal(q2(1.2345), 1.23); assert.equal(q3(-0.00049), -0);
});

// hai phòng giả nối nhau, có trễ mạng; close() báo 'leave' cho bên kia
function roomPair(lat = 30) {
  const mk = (me) => ({ me, isHost: me === 0, names: ['An', 'Bình'], h: {}, closed: false, on(ev, fn) { this.h[ev] = fn; }, send(m) { if (this.closed) return false; const s = JSON.stringify(m); if (s.length > 16384) throw new Error('quá 16KB'); const o = this.other; setTimeout(() => { if (!o.closed && o.h.msg) o.h.msg(JSON.parse(s), me); }, lat + Math.random() * lat); return true; }, close() { if (this.closed) return; this.closed = true; const o = this.other; setTimeout(() => { if (!o.closed && o.h.leave) o.h.leave(); }, lat); } });
  const a = mk(0), b = mk(1); a.other = b; b.other = a; return [a, b];
}
function session(log, name, extra = {}) {
  return new Net2P(Object.assign({
    hz: 30, opt: () => ({ track: 3 }),
    start(info) { log.push([name, 'start', info.round, info.seed, info.opt && info.opt.track, info.me]); },
    msg(m) { log.push([name, 'msg', m.k]); },
    over(res) { log.push([name, 'over', res.w]); },
    end(why, wasPlay) { log.push([name, 'end', why, wasPlay]); }
  }, extra));
}

test('Net2P: chủ phòng tự bắt đầu, cùng hạt giống & lựa chọn; trạng thái truyền hai chiều; kết thúc, đấu lại khi cả hai đồng ý; tạm dừng; rời phòng = bỏ cuộc', async () => {
  const log = [], [ra, rb] = roomPair(25);
  const A = session(log, 'A'), B = session(log, 'B');
  B.join(rb); A.join(ra);
  assert.equal(A.host, true); assert.equal(B.host, false); assert.equal(B.peerName, 'An'); assert.equal(A.peerName, 'Bình');
  await sleep(400);
  const sa = log.find((l) => l[0] === 'A' && l[1] === 'start'), sb = log.find((l) => l[0] === 'B' && l[1] === 'start');
  assert.ok(sa && sb, 'cả hai bắt đầu'); assert.equal(sa[3], sb[3], 'cùng hạt giống'); assert.equal(sb[4], 3, 'khách nhận lựa chọn của chủ'); assert.equal(sb[5], 1);
  assert.ok(A.playing && B.playing);
  // luồng trạng thái: giới hạn nhịp, bên kia nội suy được
  let sent = 0; for (let i = 0; i < 20; i++) { if (A.push({ x: i })) sent++; if (B.push({ y: i }, true)) { /* force */ } await sleep(10); }
  assert.ok(sent >= 4 && sent <= 10, 'push bị giới hạn ~30 lần/giây: ' + sent);
  await sleep(150);
  assert.ok(B.peer && typeof B.peer.x === 'number'); assert.equal(A.peer.y, 19);
  const smp = B.sample(); assert.ok(smp && smp.a && smp.b && smp.k >= 0 && smp.k <= 1);
  let drained = 0; B.drain(() => drained++, true); assert.ok(drained >= 1);
  // tin riêng của game
  B.send({ k: 'fin' }); await sleep(120); assert.ok(log.some((l) => l[0] === 'A' && l[1] === 'msg' && l[2] === 'fin'));
  // tạm dừng phía khách → chủ phải đứng chờ
  B.onMsg; A.onMsg({ $: 'pz', v: 1 }, 1); assert.equal(A.hold, true); A.onMsg({ $: 'pz', v: 0 }, 1); assert.equal(A.hold, false);
  // tin giả từ chính mình bị bỏ
  A.onMsg({ $: 'ov', r: A.round, res: { w: 9 } }, 0); assert.equal(A.phase, 'play');
  // chủ kết thúc trận → cả hai over
  A.over({ w: 1 }); await sleep(120);
  assert.deepEqual(log.filter((l) => l[1] === 'over').map((l) => l[0] + l[2]).sort(), ['A1', 'B1']);
  assert.equal(B.push({ late: 1 }), false, 'hết trận thì không đẩy nữa');
  // đấu lại: một bên bấm thì chờ, đủ hai bên thì vào ván 2
  assert.equal(B.again(), true); await sleep(120); assert.equal(A.phase, 'over'); assert.equal(A.votes[1], true);
  assert.equal(A.again(), true); await sleep(150);
  assert.equal(A.round, 2); assert.equal(B.round, 2); assert.ok(A.playing && B.playing);
  // gói của ván cũ bị bỏ
  B.onMsg({ $: 's', r: 1, t: 1e12, s: { old: 1 } }, 0); assert.ok(!B.peer || !B.peer.old);
  // khách rời giữa trận → chủ nhận 'left' khi đang chơi (thắng do bỏ cuộc)
  B.leave(); await sleep(120);
  assert.ok(log.some((l) => l[0] === 'B' && l[1] === 'end' && l[2] === 'me' && l[3] === true));
  assert.ok(log.some((l) => l[0] === 'A' && l[1] === 'end' && l[2] === 'left' && l[3] === true));
  assert.equal(A.active, false); assert.equal(B.active, false); assert.equal(A.again(), false, 'hết phòng thì "Chơi lại" là chơi lại thường');
});

test('Net2P: không có Hub.net thì không hỗ trợ; lỗi gửi (tin quá lớn) không làm hỏng phiên', async () => {
  const log = [], A = session(log, 'A');
  assert.equal(A.supported, false); assert.equal(await A.open(), false);
  const [ra, rb] = roomPair(5); const errs = []; A.err = (e) => errs.push(e);
  const B = session(log, 'B'); B.join(rb); A.join(ra); await sleep(300);
  assert.equal(A.push({ big: 'x'.repeat(20000) }, true), false); assert.equal(errs.length, 1);
  assert.ok(A.push({ ok: 1 }, true)); A.leave(true); B.leave(true);
});
