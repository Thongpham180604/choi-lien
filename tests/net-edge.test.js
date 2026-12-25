// [w40] Chuyển tiếp nhanh qua Edge Function (netlify/lib/relay.mjs + edgeLink trong src/sdk/net.js):
//  · máy chủ: một blob mỗi chiều, gửi bỏ trùng theo số, xác nhận → bỏ tin đã nhận, luồng nhận đẩy tin mới, đọc có điều kiện ETag, hb/ha;
//  · net.js thật trong vm: mạng chặn nối thẳng → đi đường Edge (room.path 'edge'), tin đúng thứ tự, không trùng/mất dù lỗi 5xx +
//    mất câu trả lời; ping đo ngoài hàng đợi; không có Edge Function (404) → tự quay về đường Function cũ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { handle, memoryStore } from '../netlify/lib/signal.mjs';
import { relayProbe, _probeReset, relaySend, relayRecv, relayHttp, rlKey } from '../netlify/lib/relay.mjs';

const NETJS = readFileSync(new URL('../src/sdk/net.js', import.meta.url), 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 15000, step = 20, what = '') { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(step); } throw new Error('timeout ' + what + ' ' + String(fn).slice(0, 80)); }

test('relay.mjs: gửi bỏ trùng, nhận tin mới, xác nhận thì bỏ, hb/ha, sai mã → bad', async () => {
  const st = memoryStore(), B = { c: 'ABCDEF', l: 'abcdefghijkl' };
  let r = await relaySend({ ...B, s: 'g', q: [[1, 'a'], [2, 'b']], a: 0 }, st);
  assert.equal(r.ok, 1); assert.equal(r.s, 2); assert.deepEqual(r.m, []);
  r = await relaySend({ ...B, s: 'g', q: [[2, 'b'], [3, 'c'], [5, 'e']], a: 0, hb: 111 }, st); // 2 trùng, 5 hở số → bỏ
  assert.equal(r.s, 3);
  // chủ phòng gửi + nhận kèm
  r = await relaySend({ ...B, s: 'h', q: [[1, 'x']], a: 0 }, st);
  assert.deepEqual(r.m.map((x) => x[1]), ['a', 'b', 'c']); assert.equal(r.hb, 111);
  r = await relaySend({ ...B, s: 'h', q: [], a: 3, ha: 111 }, st); // xác nhận đã nhận tới 3
  assert.deepEqual(r.m, []);
  r = await relaySend({ ...B, s: 'g', q: [[4, 'd']], a: 1 }, st);
  assert.equal(r.a, 3); assert.equal(r.ha, 111); assert.deepEqual(r.m, []); // tin 'x' của chủ phòng đã nhận (a=1)
  const g = (await st.get(rlKey('ABCDEF', B.l, 'g')));
  assert.deepEqual(g.m.map((x) => x[0]), [4], 'tin đã được xác nhận bị bỏ khỏi blob');
  assert.equal((await relaySend({ c: 'ABCDEF', l: 'x', s: 'g', q: [] }, st)).err, 'bad');
  assert.equal((await relaySend({ ...B, s: 'z', q: [] }, st)).err, 'bad');
  // ETag: không đổi → data null
  const w = await st.getWithMetadata(rlKey('ABCDEF', B.l, 'g'));
  assert.equal((await st.getWithMetadata(rlKey('ABCDEF', B.l, 'g'), { etag: w.etag })).data, null);
});

test('relay.mjs: luồng nhận đẩy tin ngay khi bên kia gửi; long-poll trả sớm; HTTP', async () => {
  const st = memoryStore(), B = { c: 'QWERTY', l: 'zzzzzzzzzzzz' }, lines = [];
  const t0 = Date.now();
  const run = relayRecv({ ...B, s: 'h', a: 0 }, st, (s) => lines.push([Date.now() - t0, JSON.parse(s)]), { streamMs: 900, step: 20 });
  await sleep(150); await relaySend({ ...B, s: 'g', q: [[1, 'p']], a: 0 }, st);
  await sleep(150); await relaySend({ ...B, s: 'g', q: [[2, 'q']], a: 0 }, st);
  await run;
  assert.ok(lines[0][1].hi, 'dòng đầu ngay');
  const got = lines.flatMap((l) => (l[1].m || []).map((x) => x[1]));
  assert.deepEqual(got, ['p', 'q']);
  const tP = lines.find((l) => l[1].m && l[1].m.length)[0]; assert.ok(tP < 260, 'tin tới trong vòng ~1 bước đọc: ' + tP);
  // long-poll
  const lp = []; const t1 = Date.now();
  const r2 = relayRecv({ ...B, s: 'h', a: 2, lp: 1 }, st, (s) => lp.push(JSON.parse(s)), { lpMs: 1200, step: 20 });
  await sleep(100); await relaySend({ ...B, s: 'g', q: [[3, 'r']], a: 0 }, st); await r2;
  assert.ok(Date.now() - t1 < 600); assert.deepEqual(lp[0].m.map((x) => x[1]), ['r']);
  // HTTP
  const res = await relayHttp(new Request('http://x/api/rl', { method: 'POST', body: JSON.stringify({ op: 'p' }) }), st);
  assert.equal((await res.json()).ok, 1);
  const rs = await relayHttp(new Request('http://x/api/rl', { method: 'POST', body: JSON.stringify({ op: 'r', ...B, s: 'h', a: 0, lp: 1 }) }), st, { lpMs: 100 });
  assert.match(await rs.text(), /"r"/);
  assert.equal((await relayHttp(new Request('http://x/api/rl'), st)).status, 405);
});

// ---------- net.js thật trong vm, fetch giả: /.netlify/functions/net (xa, chậm) + /api/rl (gần, luồng) ----------
function el() {
  const e = { _h: {}, children: [], dataset: {}, style: {}, isConnected: true, classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    addEventListener(t, f) { (e._h[t] = e._h[t] || []).push(f); }, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], appendChild(c) { return c; }, remove() {}, setAttribute() {}, focus() {} };
  let html = ''; Object.defineProperty(e, 'innerHTML', { get: () => html, set: (v) => { html = v; } });
  Object.defineProperty(e, 'firstChild', { get: () => e._fc || (e._fc = el()) });
  return e;
}
function machine(W, name, ip) {
  const { store, rl, fn, edge } = W;
  const doc = { hidden: false, head: el(), body: el(), activeElement: null, createElement: () => el(), addEventListener() {}, querySelector: () => null, execCommand() {} };
  const ls = new Map([['hubnet:relay', '1'], ...(W.ls || [])]);
  const jit = (n) => (n.lat + Math.random() * n.jit) / 2;
  const fetch = async (url, o) => {
    const body = JSON.parse(o.body), sig = o.signal;
    if (url === '/api/rl') {
      W.ecalls++;
      await sleep(jit(edge));
      if (edge.off) return { status: 404, ok: false, json: async () => ({}), text: async () => 'nf' };
      if (body.op === 'p') { await sleep(jit(edge)); const po = edge.probe ? await edge.probe() : { ok: 1, v: 1 }; return { status: 200, ok: true, json: async () => po }; }
      W.edata = (W.edata | 0) + 1;
      if (body.op === 's') {
        if (Math.random() < edge.fail) { await sleep(jit(edge)); return { status: 500, ok: false, json: async () => ({ err: 'server' }) }; }
        const out = await relaySend(body, rl, { ip });
        await sleep(jit(edge));
        if (Math.random() < edge.lost) throw new TypeError('network');
        return { status: 200, ok: true, json: async () => JSON.parse(JSON.stringify(out)) };
      }
      // luồng: các dòng tới sau trễ một chiều, đúng thứ tự
      const q = [], waiters = []; let done = false, at = 0;
      const push = (s) => { const due = Math.max(at, Date.now() + jit(edge)); at = due; setTimeout(() => { q.push(s); const w = waiters.shift(); if (w) w(); }, due - Date.now()); };
      const ac = new AbortController(); if (sig) sig.addEventListener('abort', () => ac.abort());
      relayRecv(body, rl, push, { ip, signal: ac.signal, streamMs: 1500, lpMs: 600, step: 15 }).finally(() => setTimeout(() => { done = true; const w = waiters.shift(); if (w) w(); }, Math.max(0, at - Date.now()) + 1));
      const enc = new TextEncoder();
      return { status: 200, ok: true, text: async () => { while (!done) await new Promise((r) => waiters.push(r)); return q.splice(0).join(''); },
        body: { getReader: () => ({ read: async () => { for (;;) { if (sig && sig.aborted) throw new Error('abort'); if (q.length) return { done: false, value: enc.encode(q.splice(0).join('')) }; if (done) return { done: true }; await new Promise((r) => waiters.push(r)); } } }) } };
    }
    W.fcalls++;
    const d = fn.lat + Math.random() * fn.jit;
    await sleep(d / 2);
    const out = await handle(body, store, { ip, waitStep: 15, simple: !!W.simple });
    await sleep(d / 2);
    return { status: 200, json: async () => JSON.parse(JSON.stringify(out)) };
  };
  const win = { document: doc, localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) },
    location: { href: 'http://x/games/co-caro/index.html', origin: 'http://x', pathname: '/games/co-caro/index.html' }, navigator: { onLine: true },
    fetch, AbortController, setTimeout, clearTimeout, setInterval, clearInterval, console: { ...console, info() {} }, JSON, Math, Date, Promise, Array, Object, String, Number, Error, TypeError,
    TextDecoder, TextEncoder, Uint8Array, crypto: globalThis.crypto, btoa: globalThis.btoa,
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, addEventListener() {} };
  win.parent = win; win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(NETJS, ctx);
  const events = [], toasts = [];
  const H = { t: (vi) => vi, esc: (s) => String(s), icon: () => '', icons: {}, Core: { settings: () => ({ name }), setSettings() {} }, slug: 'co-caro', inFrame: false, mock: false,
    gameName: () => 'Cờ Caro', sound: { play() {} }, toast: (m) => toasts.push(m), emit: (k, r) => events.push([k, r]), error: (e) => { throw e; }, showOverlay(u) { H._ui = u; }, closeOverlay() {} };
  const impl = win.HubNetImpl(H);
  return { impl, events, toasts, win, H };
}
async function pair(W) {
  const A = machine(W, 'An', '10.7.0.1'), B = machine(W, 'Bình', '10.7.0.2');
  let roomA = null; A.impl.lobby({ min: 2, max: 2 }).then((r) => { roomA = r; });
  await sleep(10); A.H._ui._h.click[0]({ target: { closest: () => ({ dataset: { a: 'create' }, disabled: false }) } });
  const code = await until(() => A.impl.state && A.impl.state.code, 5000);
  B.impl.autoJoin(code);
  const roomB = await until(() => { const e = B.events.find((x) => x[0] === 'netjoin'); return e && e[1]; }, 20000, 20, 'join');
  await until(() => roomA, 10000);
  return { A, B, roomA, roomB };
}
async function exchange(roomA, roomB, n = 300) {
  const got = { A: [], B: [] }, lat = [];
  roomA.on('msg', (d) => got.A.push(d.i)); roomB.on('msg', (d) => { got.B.push(d.i); if (d.t) lat.push(Date.now() - d.t); });
  for (let i = 0; i < n; i++) { roomA.send({ i, t: Date.now(), pad: 'x'.repeat(300) }); roomB.send({ i }); if (i % 6 === 5) await sleep(33); }
  await until(() => got.A.length >= n && got.B.length >= n, 30000, 30).catch(() => {});
  return { got, lat: lat.sort((a, b) => a - b) };
}

test('net.js qua đường Edge (gần, có lỗi 5xx + mất câu trả lời): đúng thứ tự, không trùng/mất, ping thật thấp', { timeout: 90000 }, async () => {
  const W = { store: memoryStore(), rl: memoryStore(), fn: { lat: 250, jit: 100 }, edge: { lat: 40, jit: 15, fail: 0.05, lost: 0.03 }, ecalls: 0, fcalls: 0 };
  const { roomA, roomB, A, B } = await pair(W);
  assert.equal(roomB.via, 'relay'); assert.equal(roomB.path, 'edge'); assert.equal(roomA.path, 'edge');
  const { got, lat } = await exchange(roomA, roomB);
  const seq = [...Array(300).keys()];
  assert.deepEqual(got.B, seq, 'khách nhận đủ, đúng thứ tự'); assert.deepEqual(got.A, seq, 'chủ phòng nhận đủ, đúng thứ tự');
  await until(() => roomA.rtt > 0 && roomB.rtt > 0, 8000);
  const p50 = lat[lat.length >> 1];
  assert.ok(roomB.rtt < 400, 'ping thật (ngoài hàng đợi) ' + roomB.rtt); assert.ok(p50 < 600, 'trễ một chiều p50 ' + p50);
  // giả mất mạng 1,5 s → tin vẫn tới đủ
  const more = []; roomB.on('msg', (d) => { if (d.j != null) more.push(d.j); });
  B.impl.drop(1500); for (let j = 0; j < 40; j++) roomA.send({ j }); await sleep(200); for (let j = 40; j < 60; j++) roomA.send({ j });
  await until(() => more.length >= 60, 15000).catch(() => {});
  assert.deepEqual(more, [...Array(60).keys()]);
  let left = false; roomA.on('leave', () => { left = true; });
  roomB.close(); await until(() => left, 10000, 30, 'leave');
  roomA.close(); await sleep(150);
  void A;
});

test('không có Edge Function (404): tự đi đường Function cũ', { timeout: 60000 }, async () => {
  const W = { store: memoryStore(), rl: memoryStore(), fn: { lat: 30, jit: 20 }, edge: { lat: 20, jit: 5, fail: 0, lost: 0, off: true }, ecalls: 0, fcalls: 0 };
  const { roomA, roomB } = await pair(W);
  assert.equal(roomB.path, 'server'); assert.equal(roomA.path, 'server');
  const { got } = await exchange(roomA, roomB, 60);
  assert.deepEqual(got.B, [...Array(60).keys()]); assert.deepEqual(got.A, [...Array(60).keys()]);
  roomB.close(); roomA.close(); await sleep(300);
});

// [w44] kho Blobs trên Edge hỏng (MissingBlobsEnvironmentError / BlobsConsistencyError…) mà lời hỏi kiểu cũ vẫn báo "có Edge":
// trước đây khách mở đường Edge, coi 'relayok' là đã thông → kẹt mãi "đang chờ chủ phòng bắt đầu…". Giờ: ≤ vài giây đổi sang Function.
const brokenStore = () => ({ async getWithMetadata() { throw new Error('MissingBlobsEnvironmentError'); }, async setJSON() { throw new Error('MissingBlobsEnvironmentError'); }, async get() { throw new Error('x'); }, async delete() {}, async list() { return { blobs: [] }; } });
test('kho Edge hỏng nhưng lời hỏi cũ báo có Edge: tự đổi sang đường Function, tin đủ + đúng thứ tự', { timeout: 60000 }, async () => {
  const W = { store: memoryStore(), rl: brokenStore(), fn: { lat: 120, jit: 60 }, edge: { lat: 20, jit: 5, fail: 0, lost: 0, probe: () => ({ ok: 1, v: 2 }) }, ecalls: 0, fcalls: 0 };
  const t0 = Date.now();
  const { roomA, roomB, B } = await pair(W);
  const ms = Date.now() - t0;
  assert.equal(roomB.path, 'server'); assert.equal(roomA.path, 'server');
  assert.ok(ms < 15000, 'nối trong ' + ms + ' ms');
  const tl = B.impl.state.tl.map((e) => e[0]).join(',');
  assert.match(tl, /edge-off/, 'đã tắt Edge: ' + tl);
  const { got } = await exchange(roomA, roomB, 60);
  assert.deepEqual(got.B, [...Array(60).keys()]); assert.deepEqual(got.A, [...Array(60).keys()]);
  roomB.close(); roomA.close(); await sleep(300);
});
test('lời hỏi mới thử kho thật: kho hỏng (bl:0) → không dùng Edge từ đầu (không gửi/nhận qua /api/rl)', { timeout: 60000 }, async () => {
  _probeReset();
  const rl = brokenStore();
  const W = { store: memoryStore(), rl, fn: { lat: 60, jit: 30 }, edge: { lat: 20, jit: 5, fail: 0, lost: 0, probe: () => relayProbe(rl, { region: 't' }) }, ecalls: 0, fcalls: 0 };
  const { roomA, roomB, B } = await pair(W);
  assert.equal(roomB.path, 'server');
  assert.equal(W.edata | 0, 0, 'không lượt gửi/nhận nào qua Edge');
  B.impl.diag(); await sleep(30);
  const txt = B.impl.diagText();
  assert.match(txt, /Mã bước: RF\+·E-store:Error/, txt);
  assert.match(txt, /Đường nhanh \(Edge\): không dùng \(store:Error\)/);
  B.H._ui._h.click[0]({ target: { closest: () => ({ dataset: { a: 'diagx' }, disabled: false }) } }); // đóng bảng (dừng hẹn giờ của bảng)
  _probeReset();
  roomB.close(); roomA.close(); await sleep(300);
});
test('công tắc khẩn: localStorage hubnet:simple=1 hoặc máy chủ trả simple:1 → đường w39 (không gọi Edge)', { timeout: 60000 }, async () => {
  for (const mode of ['ls', 'srv']) {
    const W = { store: memoryStore(), rl: memoryStore(), fn: { lat: 40, jit: 20 }, edge: { lat: 20, jit: 5, fail: 0, lost: 0 }, ecalls: 0, fcalls: 0, ...(mode === 'ls' ? { ls: [['hubnet:simple', '1']] } : { simple: true }) };
    const { roomA, roomB } = await pair(W);
    assert.equal(roomB.path, 'server', mode); assert.equal(roomA.path, 'server', mode);
    assert.equal(W.edata | 0, 0, mode + ': không gửi/nhận qua Edge');
    if (mode === 'ls') assert.equal(W.ecalls, 0, 'không cả lời hỏi');
    const { got } = await exchange(roomA, roomB, 30);
    assert.deepEqual(got.B, [...Array(30).keys()]);
    roomB.close(); roomA.close(); await sleep(300);
  }
});
// [w44] relay.mjs: lời hỏi thử kho (có hạn giờ), mỗi lượt đọc/ghi kho có hạn giờ (thư viện Blobs tự chờ 5 s khi gặp 429/5xx)
test('relay.mjs: lời hỏi thử kho; kho treo/hỏng → trả lỗi nhanh, luồng nhận báo se', { timeout: 20000 }, async () => {
  _probeReset();
  const ok = await relayProbe(memoryStore(), { region: 'sg' });
  assert.equal(ok.ok, 1); assert.equal(ok.bl, 1); assert.equal(ok.v, 3);
  _probeReset();
  const hang = { getWithMetadata: () => new Promise(() => {}), setJSON: () => new Promise(() => {}) };
  let t = Date.now(); const pr = await relayProbe(hang, { probeMs: 200 });
  assert.equal(pr.bl, 0); assert.equal(pr.be, 'slow'); assert.ok(Date.now() - t < 1000);
  _probeReset();
  assert.equal((await relayProbe(brokenStore())).bl, 0);
  _probeReset();
  assert.equal((await relayProbe(null, { storeErr: 'MissingBlobsEnvironmentError' })).be, 'MissingBlobsEnvironmentError');
  assert.equal((await relayProbe(memoryStore(), { off: true })).ok, 0);
  _probeReset();
  const B = { c: 'ABCDEF', l: 'abcdefghij12', s: 'h' };
  t = Date.now();
  await assert.rejects(relaySend({ op: 's', ...B, q: [[1, 'x']], a: 0 }, hang, { opMs: 200 }), (e) => e.name === 'StoreSlow');
  assert.ok(Date.now() - t < 1000, 'lượt gửi không treo theo kho');
  const r = await relayHttp(new Request('http://x/api/rl', { method: 'POST', body: JSON.stringify({ op: 's', ...B, q: [], a: 0 }) }), null);
  assert.equal(r.status, 503); assert.equal((await r.json()).err, 'store');
  const lines = []; await relayRecv({ op: 'r', ...B, a: 0 }, brokenStore(), (x) => lines.push(x), { streamMs: 1300, step: 20 });
  assert.ok(lines.some((x) => /"se":1/.test(x)), 'luồng báo kho lỗi: ' + lines.join(''));
});
