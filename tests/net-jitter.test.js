// [w39] Đường qua máy chủ: gói về theo ĐỢT (150–500 ms một lần) thay vì đều 16–50 ms. Bộ đệm/độ trễ vẽ của từng khung online
// phải tự giãn ra (không đứng hình – giật), còn khi nối thẳng thì giữ nguyên độ trễ thấp như cũ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clock, relayOf, RELAY } from '../games/quan-vot/duelnet.js';
import * as DN from '../games/dia-bay-doi/duonet.js';
import { InQ } from '../games/chien-hon/netsync.js';
import { Stream } from '../games/thien-thach/net2p.js';

// đồng hồ giả cho performance.now()
function fakeNow() { const P = globalThis.performance, o = { t: 1000 }; Object.defineProperty(globalThis, 'performance', { value: { now: () => o.t }, configurable: true, writable: true }); o.restore = () => Object.defineProperty(globalThis, 'performance', { value: P, configurable: true, writable: true }); return o; }
const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

test('duelnet: relay → độ trễ vẽ giãn tới mức đợt gói (≤ 1,2 s); nối thẳng giữ ≤ 250 ms', () => {
  assert.equal(relayOf({ via: 'relay' }), true); assert.equal(relayOf({ via: 'direct' }), false); assert.equal(relayOf(null), false);
  const run = (big) => {
    const k = clock(() => big), r = rnd(5); let t = 0, D = 0;
    // ảnh chụp 20/giây, về theo đợt mỗi ~350 ms (± 150 ms)
    let next = 300 + r() * 150; const pend = [];
    for (let i = 0; i < 600; i++) { const tm = i * 50; pend.push(tm); if (tm >= next) { const at = tm + 250; for (const x of pend) k.feed(at, x); pend.length = 0; next = tm + 200 + r() * 300; } D = k.D; }
    return D;
  };
  const dRelay = run(true), dDirect = run(false);
  assert.ok(dRelay > 300 && dRelay <= RELAY.maxD, 'relay D ' + dRelay);
  assert.ok(dDirect <= 250, 'direct D ' + dDirect);
});

test('duonet: hàng chờ điều khiển ở chủ phòng giãn theo khoảng giữa các đợt, nối thẳng vẫn QMAX', () => {
  const T = fakeNow();
  try {
    const Q = DN.inQueue(); let q = 0;
    for (let i = 0; i < 30; i++) { T.t += 33; Q.push([DN.encIn(++q, {}), DN.encIn(++q, {})]); }
    assert.equal(Q.max, DN.QMAX, 'gói đều → giữ QMAX');
    while (Q.list.length) Q.take();
    // đợt 400 ms (24 nhịp) một lần, chủ phòng lấy 1 nhịp mỗi 1/60 s: sau vài đợt không còn gộp mất nhịp nào
    let merged = 0;
    for (let i = 0; i < 12; i++) { T.t += 400; const e = []; for (let j = 0; j < 24; j++) e.push(DN.encIn(++q, { x: 1 })); Q.push(e); for (let j = 0; j < 24; j++) { const a0 = Q.ack; Q.take(); if (i >= 3 && Q.ack - a0 > 1) merged++; } }
    assert.ok(Q.max >= 24 && Q.max <= 40, 'đợt 400 ms → hàng chờ ' + Q.max);
    assert.equal(merged, 0, 'không gộp nhịp của khách');
    Q.reset(); assert.equal(Q.max, DN.QMAX);
  } finally { T.restore(); }
});

test('Chiến Hồn: hàng phím máy chủ không gộp/thả phím của khách khi phím về theo đợt', () => {
  const T = fakeNow();
  try {
    const q = new InQ(); q.reset(1); let s = 0;
    for (let i = 0; i < 20; i++) { T.t += 33; q.push(1, s, [[1, 100], [1, 100], [1, 100], [1, 100]]); s += 4; while (q.size) q.pop(); }
    assert.equal(q.cap, 24, 'gói đều → 24 khung');
    for (let i = 0; i < 8; i++) { T.t += 350; const fr = []; for (let j = 0; j < 42; j++) fr.push([1, 100]); q.push(1, s, fr); s += 42; }
    assert.ok(q.cap >= 42 && q.cap <= 150, 'cap ' + q.cap);
    assert.ok(q.hold > 42, 'không thả phím giữ giữa hai đợt: hold ' + q.hold);
  } finally { T.restore(); }
});

test('Stream (net2p): trễ vẽ tự giãn khi gói về theo đợt, gói đều thì như cũ', () => {
  const even = new Stream(20); for (let i = 0; i < 60; i++) even.add(i * 50, { i }, 100000 + i * 50 + 40 + (i % 3) * 5);
  assert.ok(Math.abs(even.delay - (50 * 1.35 + 18)) < 1e-9, 'đều: ' + even.delay);
  const burst = new Stream(20); let at = 100000;
  for (let i = 0; i < 80; i++) { const t = i * 50; if (i % 7 === 0) at = 100000 + t + 300; burst.add(t, { i }, Math.max(at, 100000 + t + 40)); }
  assert.ok(burst.delay > 200 && burst.delay <= 1500, 'đợt: ' + burst.delay);
  burst.reset(); assert.equal(burst.delay, burst.base);
});
