// [w39] Chuyển tiếp qua máy chủ (mạng chặn nối thẳng – 4G, Wi-Fi công ty) + máy chủ mai mối chậm/lỗi:
//  · máy chủ: lượt gọi 'x' gửi + nhận một lần, chờ thư mới (long-poll), mã thư k, không xoá thư chưa đọc được;
//  · net.js thật (chạy trong vm, fetch giả nối thẳng vào netlify/lib/signal.mjs, trễ ngẫu nhiên, lỗi 5xx, lượt gọi chạy xong nhưng
//    trả lỗi → gửi lại) → hai máy vào phòng, hết "Đang kết nối", tin đúng thứ tự, không trùng, không mất; room.via = 'relay'.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { handle, memoryStore } from '../netlify/lib/signal.mjs';

const NETJS = readFileSync(new URL('../src/sdk/net.js', import.meta.url), 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 15000, step = 20, what = '') { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(step); } throw new Error('timeout ' + what + ' ' + String(fn).slice(0, 80)); }

test('máy chủ: x = gửi + nhận trong một lượt, có mã thư, chờ thư mới, giới hạn cỡ gói', async () => {
  const store = memoryStore(), call = (b) => handle(b, store, { ip: '10.9.0.1', waitStep: 10 });
  const h = await call({ a: 'create', slug: 'co-caro', max: 2, name: 'An' });
  const g = await call({ a: 'join', code: h.code, name: 'Bình' });
  // khách gửi 2 gói và nhận thư của mình trong cùng lượt
  await call({ a: 'send', code: h.code, tok: h.tok, to: 1, d: { type: 'x0' } });
  const r = await call({ a: 'x', code: h.code, tok: g.tok, out: [{ to: 0, d: { type: 'rl', q: 1, b: ['a'] } }, { to: 0, d: { type: 'rl', q: 2, b: ['b'] } }] });
  assert.equal(r.ok, 2); assert.deepEqual(r.msgs.map((m) => m.d.type), ['x0']); assert.ok(r.msgs[0].k && typeof r.msgs[0].k === 'string');
  const p = await call({ a: 'x', code: h.code, tok: h.tok });
  assert.deepEqual(p.msgs.map((m) => m.d.q), [1, 2]); assert.equal(new Set(p.msgs.map((m) => m.k)).size, 2);
  // chờ thư mới: lượt gọi trả về ngay khi có thư (không đợi hết w)
  // chưa ack → lượt sau nhận lại (câu trả lời có thể đã mất giữa đường); ack → xoá
  assert.deepEqual((await call({ a: 'x', code: h.code, tok: h.tok })).msgs.map((m) => m.k), p.msgs.map((m) => m.k));
  assert.equal((await call({ a: 'x', code: h.code, tok: h.tok, ack: p.msgs.map((m) => m.k).concat(['../r/x', 5]) })).msgs.length, 0);
  const t0 = Date.now(), wait = call({ a: 'x', code: h.code, tok: h.tok, w: 1200 });
  await sleep(120); await call({ a: 'x', code: h.code, tok: g.tok, out: [{ to: 0, d: { type: 'rl', q: 3, b: ['c'] } }] });
  const w = await wait; assert.equal(w.msgs.length, 1); assert.ok(Date.now() - t0 < 700, 'long-poll trả sớm ' + (Date.now() - t0));
  const e = await call({ a: 'x', code: h.code, tok: h.tok, w: 200, ack: w.msgs.map((m) => m.k) }); assert.equal(e.msgs.length, 0);
  // sai đích / quá cỡ / khách → khách
  assert.equal((await call({ a: 'x', code: h.code, tok: g.tok, out: [{ to: 1, d: {} }] })).err, 'bad');
  assert.equal((await call({ a: 'x', code: h.code, tok: g.tok, out: [{ to: 0, d: { s: 'x'.repeat(50000) } }] })).err, 'bad');
  assert.ok(!(await call({ a: 'x', code: h.code, tok: g.tok, out: [{ to: 0, d: { s: 'x'.repeat(30000) } }] })).err, 'gói 30 KB qua được');
  assert.equal((await call({ a: 'x', code: h.code, tok: 'f'.repeat(32) })).err, 'auth');
  await call({ a: 'leave', code: h.code, tok: h.tok });
  assert.equal((await call({ a: 'x', code: h.code, tok: g.tok })).err, 'nf', 'phòng đóng: không dùng bản nhớ tạm cũ');
});

test('máy chủ: thư chưa đọc được (kho trả rỗng) không bị xoá mất', async () => {
  const base = memoryStore(); let flaky = true;
  const store = { ...base, _map: base._map, get: async (k, o) => (flaky && k.startsWith('m/') ? null : base.get(k, o)) };
  const call = (b) => handle(b, store, { ip: '10.9.0.2' });
  const h = await call({ a: 'create', slug: 'co-caro', max: 2, name: 'An' });
  const g = await call({ a: 'join', code: h.code, name: 'Bình' });
  await call({ a: 'send', code: h.code, tok: g.tok, to: 0, d: { i: 1 } });
  assert.equal((await call({ a: 'poll', code: h.code, tok: h.tok })).msgs.length, 0);
  flaky = false;
  assert.deepEqual((await call({ a: 'poll', code: h.code, tok: h.tok })).msgs.map((m) => m.d.i), [1]);
});

// ---------- net.js thật trong vm ----------
function el() {
  const e = { _h: {}, children: [], dataset: {}, style: {}, isConnected: true, classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    addEventListener(t, f) { (e._h[t] = e._h[t] || []).push(f); }, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], appendChild(c) { return c; }, remove() {}, setAttribute() {}, focus() {} };
  let html = ''; Object.defineProperty(e, 'innerHTML', { get: () => html, set: (v) => { html = v; } });
  Object.defineProperty(e, 'firstChild', { get: () => e._fc || (e._fc = el()) });
  return e;
}
function machine(store, net, name, ip) {
  const doc = { hidden: false, head: el(), body: el(), activeElement: null, createElement: () => el(), addEventListener() {}, querySelector: () => null, execCommand() {} };
  const ls = new Map([['hubnet:relay', '1']]);
  const fetch = async (url, o) => {
    const body = JSON.parse(o.body), d = net.lat + Math.random() * net.jit;
    await sleep(d / 2);
    if (Math.random() < net.fail) { await sleep(d / 2); return { status: 500, json: async () => ({ err: 'server' }) }; }
    const out = await handle(body, store, { ip, waitStep: 15 });
    await sleep(d / 2);
    if (Math.random() < net.lost) return Promise.reject(new TypeError('network')); // đã chạy trên máy chủ nhưng mất câu trả lời
    return { status: 200, json: async () => JSON.parse(JSON.stringify(out)) };
  };
  const win = { document: doc, localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) },
    location: { href: 'http://x/games/co-caro/index.html', origin: 'http://x', pathname: '/games/co-caro/index.html' }, navigator: { onLine: true },
    fetch, AbortController, setTimeout, clearTimeout, setInterval, clearInterval, console, JSON, Math, Date, Promise, Array, Object, String, Number, Error, TypeError,
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, addEventListener() {} };
  win.parent = win; win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(NETJS, ctx);
  const events = [], toasts = [];
  const H = { t: (vi) => vi, esc: (s) => String(s), icon: () => '', icons: {}, Core: { settings: () => ({ name }), setSettings() {} }, slug: 'co-caro', inFrame: false, mock: false,
    gameName: () => 'Cờ Caro', sound: { play() {} }, toast: (m) => toasts.push(m), emit: (k, r) => events.push([k, r]), error: (e) => { throw e; }, showOverlay() {}, closeOverlay() {} };
  const impl = win.HubNetImpl(H);
  return { impl, events, toasts, win, H };
}

test('net.js qua máy chủ chậm + lỗi + mất câu trả lời: vào phòng được, tin đúng thứ tự, không trùng, không mất', { timeout: 60000 }, async () => {
  const store = memoryStore(), net = { lat: 40, jit: 60, fail: 0.06, lost: 0.04 };
  const A = machine(store, net, 'An', '10.8.0.1'), B = machine(store, net, 'Bình', '10.8.0.2');
  A.H.showOverlay = (u) => { A.H._ui = u; };
  let roomA = null; A.impl.lobby({ min: 2, max: 2 }).then((r) => { roomA = r; });
  // bấm "Tạo phòng" trên lớp phủ sảnh chờ (lần gọi lỗi tạm thời → bấm lại)
  const click = (M, a) => { const ui = M.H._ui; ui._h.click[0]({ target: { closest: () => ({ dataset: { a }, disabled: false }) } }); };
  await sleep(10); click(A, 'create');
  let code; for (let i = 0; i < 6 && !(code = await until(() => (A.impl.state && A.impl.state.code) || null, 3000).catch(() => null)); i++) click(A, 'create');
  assert.ok(code, 'tạo phòng');
  B.impl.autoJoin(code);
  const roomB = await until(() => { const e = B.events.find((x) => x[0] === 'netjoin'); return e && e[1]; }, 30000);
  await until(() => roomA, 10000);
  assert.equal(roomA.via, 'relay'); assert.equal(roomB.via, 'relay'); assert.ok(roomA.connected && roomB.connected, 'đã kết nối (không còn "Đang kết nối")');
  assert.equal(roomB.me, 1); assert.equal(roomA.seed, roomB.seed);
  const got = { A: [], B: [] };
  roomA.on('msg', (d) => got.A.push(d.i)); roomB.on('msg', (d) => got.B.push(d.i));
  for (let i = 0; i < 300; i++) { roomA.send({ i, pad: 'x'.repeat(200) }); roomB.send({ i }); if (i % 10 === 9) await sleep(16); }
  await until(() => got.A.length >= 300 && got.B.length >= 300, 40000, 50).catch(() => {});
  const seq = [...Array(300).keys()];
  assert.deepEqual(got.B, seq, 'khách nhận đủ, đúng thứ tự, không trùng'); assert.deepEqual(got.A, seq, 'chủ phòng nhận đủ, đúng thứ tự, không trùng');
  await until(() => roomA.rtt > 0 && roomB.rtt > 0, 8000);
  assert.ok(roomB.rtt < 3000, 'đo được ping ' + roomB.rtt);
  // khách rời phòng → chủ phòng biết ngay (không phải chờ hết hạn)
  let left = false; roomA.on('leave', () => { left = true; });
  roomB.close();
  await until(() => left, 8000);
  roomA.close(); await sleep(200);
});
