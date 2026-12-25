// [w42] Nối thẳng + độ trễ thấp (src/sdk/net.js, netlify/lib/relay.mjs, netlify/lib/signal.mjs):
//  · máy chủ: mã đường mai mối nhanh (sl) cho từng ghế, đổi khi ghế trống; Edge relay: lượt gửi đánh thức luồng nhận ngay (cùng máy
//    biên), đường nóng không đọc kho, bước đọc xin thưa hơn được nhưng không dày hơn;
//  · net.js thật trong vm với WebRTC giả trong bộ nhớ: lời mời/đáp đi đường Edge (nhanh) trước Function, kênh nhanh không thứ tự +
//    không gửi lại (gói theo làn: không bao giờ lùi), gói nhị phân, ping chính xác + đồng bộ giờ, đếm mất gói, khởi động lại ICE
//    khi mạng chập (không mất đường nối, không báo rời), bảng Kiểm tra mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { handle, memoryStore } from '../netlify/lib/signal.mjs';
import { relaySend, relayRecv, rlKey } from '../netlify/lib/relay.mjs';

const NETJS = readFileSync(new URL('../src/sdk/net.js', import.meta.url), 'utf8');
// [w44] mọi hẹn giờ của các "máy" trong vm được ghi lại và xoá hết sau cùng: một phép thử hỏng giữa chừng (máy chạy chậm khi cả bộ
// kiểm thử chạy song song) để lại vòng tick/luồng nhận sống mãi → tiến trình của file không thoát → `npm test` treo
const TIMERS = new Set();
const vt = {
  setTimeout: (f, ms, ...a) => { const h = setTimeout((...x) => { TIMERS.delete(h); f(...x); }, ms, ...a); TIMERS.add(h); return h; },
  clearTimeout: (h) => { TIMERS.delete(h); clearTimeout(h); },
  setInterval: (f, ms, ...a) => { const h = setInterval(f, ms, ...a); TIMERS.add(h); return h; },
  clearInterval: (h) => { TIMERS.delete(h); clearInterval(h); }
};
test.after(() => { for (const h of TIMERS) { clearTimeout(h); clearInterval(h); } TIMERS.clear(); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 15000, step = 20, what = '') { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(step); } throw new Error('timeout ' + what + ' ' + String(fn).slice(0, 90)); }

test('signal.mjs: mã đường mai mối nhanh (sl) cho từng ghế; chỉ chủ phòng thấy cả danh sách; ghế trống thì đổi mã', async () => {
  const store = memoryStore(); let n = 0; const call = (b) => handle(b, store, { ip: '10.9.0.' + (n++ % 200) });
  const h = await call({ a: 'create', slug: 'co-caro', max: 3, name: 'An' });
  assert.equal(h.sl.length, 3); assert.equal(h.sl[0], null); assert.match(h.sl[1], /^[a-z0-9]{18}$/); assert.notEqual(h.sl[1], h.sl[2]);
  const g = await call({ a: 'join', code: h.code, name: 'Bình' });
  assert.equal(g.sl, h.sl[g.seat], 'khách nhận đúng mã của ghế mình (chủ phòng đã biết từ lúc tạo phòng)');
  const pg = await call({ a: 'poll', code: h.code, tok: g.tok }); assert.equal(pg.sl, undefined, 'khách không thấy mã của ghế khác');
  const ph = await call({ a: 'poll', code: h.code, tok: h.tok }); assert.deepEqual(ph.sl, h.sl);
  await call({ a: 'leave', code: h.code, tok: g.tok });
  const ph2 = await call({ a: 'poll', code: h.code, tok: h.tok });
  assert.notEqual(ph2.sl[g.seat], h.sl[g.seat], 'ghế trống → mã mới (người cũ không giả thư được)');
  const g2 = await call({ a: 'join', code: h.code, name: 'Chi' });
  assert.equal(g2.sl, ph2.sl[g2.seat]);
  const x = await call({ a: 'x', code: h.code, tok: h.tok, out: [] }); assert.deepEqual(x.sl, ph2.sl);
});

function countingStore() {
  const b = memoryStore(), c = { r: 0, w: 0 };
  return { c, _map: b._map, get: b.get, list: b.list, delete: b.delete, getWithMetadata: (k, o) => { c.r++; return b.getWithMetadata(k, o); }, setJSON: (k, v, o) => { c.w++; return b.setJSON(k, v, o); } };
}
test('relay.mjs: gửi đánh thức luồng nhận ngay; đường nóng không đọc kho; bước đọc không dày hơn mặc định', async () => {
  const st = countingStore(), B = { c: 'WAKEUP', l: 'wakewakewake' }, lines = [], t0 = Date.now();
  // bước đọc 400 ms (thưa) nhưng tin vẫn tới ngay khi bên kia gửi qua cùng máy biên
  const run = relayRecv({ ...B, s: 'h', a: 0 }, st, (s) => lines.push([Date.now() - t0, JSON.parse(s)]), { streamMs: 1400, step: 400, stepIdle: 400 });
  await sleep(120);
  const ts = Date.now() - t0; await relaySend({ ...B, s: 'g', q: [[1, 'a']], a: 0 }, st);
  await sleep(60);
  const hit = lines.find((l) => l[1].m && l[1].m.length);
  assert.ok(hit, 'đã đẩy xuống'); assert.ok(hit[0] - ts < 120, 'tới sau ' + (hit[0] - ts) + ' ms (không chờ lượt đọc 400 ms)');
  await run;
  // đường nóng: lượt gửi tiếp theo của cùng máy không đọc kho (blob mình + blob bên kia vừa ghi còn trong bộ nhớ)
  await relaySend({ ...B, s: 'h', q: [], a: 1 }, st);
  const r0 = st.c.r; await relaySend({ ...B, s: 'g', q: [[2, 'b']], a: 0 }, st);
  assert.equal(st.c.r - r0, 0, 'không đọc kho'); assert.equal((await st.get(rlKey(B.c, B.l, 'g'))).s, 2);
  // máy biên khác ghi chen (ETag lệch) → ghi có điều kiện hỏng → đọc lại, không mất tin
  const cur = await st.getWithMetadata(rlKey(B.c, B.l, 'g'));
  await st.setJSON(rlKey(B.c, B.l, 'g'), { ...cur.data, w: cur.data.w + 1, s: 3, m: [...cur.data.m, [3, 'c']] }, { onlyIfMatch: cur.etag });
  const r4 = await relaySend({ ...B, s: 'g', q: [[3, 'c'], [4, 'd']], a: 0 }, st);
  assert.equal(r4.s, 4); assert.deepEqual((await st.get(rlKey(B.c, B.l, 'g'))).m.map((x) => x[1]), ['b', 'c', 'd'], 'tin 1 đã được bên kia xác nhận (a = 1) → bỏ; 3 không trùng; 4 nối tiếp');
});

// ---------------- WebRTC giả (trong bộ nhớ) ----------------
function fakeRtc(W) {
  let ids = 0;
  class Ev { constructor() { this._h = {}; } addEventListener(t, f) { (this._h[t] = this._h[t] || []).push(f); } emit(t, e) { (this._h[t] || []).slice().forEach((f) => f(e)); const on = this['on' + t]; if (on) on(e); } }
  class DC extends Ev {
    constructor(pc, label, o = {}) { super(); this.pc = pc; this.label = label; this.ordered = o.ordered !== false; this.maxRetransmits = o.maxRetransmits ?? null; this.negotiated = !!o.negotiated; this.id = o.id ?? null; this.readyState = 'connecting'; this.bufferedAmount = 0; this.binaryType = 'blob'; this.at = 0; }
    send(x) {
      if (this.readyState !== 'open') throw new Error('not open');
      const peer = this.peer; if (!peer) return;
      if (W.cut) return; // mạng đứt: gói rơi hết
      const unrel = this.maxRetransmits === 0;
      if (unrel && Math.random() < W.loss) { W.lost++; return; }
      let d = W.lat + Math.random() * W.jit; if (!unrel && Math.random() < W.loss) d += 200; // tin cậy: gửi lại (chặn đầu hàng)
      const due = Date.now() + d, at = this.ordered ? (this.at = Math.max(this.at, due)) : due;
      const data = typeof x === 'string' ? x : (x instanceof ArrayBuffer ? x.slice(0) : x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength));
      const give = () => { if (peer.readyState === 'open') peer.emit('message', { data }); };
      if (!this.ordered) { setTimeout(give, Math.max(0, at - Date.now())); return; }
      // kênh có thứ tự: một hàng đợi + một bộ hẹn giờ (hai setTimeout khác độ dài có thể chạy lệch thứ tự)
      (this.q = this.q || []).push([at, give]);
      const pump = () => { this.qt = 0; while (this.q.length && this.q[0][0] <= Date.now()) this.q.shift()[1](); if (this.q.length) this.qt = setTimeout(pump, Math.max(0, this.q[0][0] - Date.now())); };
      if (!this.qt) this.qt = setTimeout(pump, Math.max(0, at - Date.now()));
    }
    close() { if (this.readyState === 'closed') return; this.readyState = 'closed'; this.emit('close', {}); if (this.peer && this.peer.readyState !== 'closed') { this.peer.readyState = 'closed'; this.peer.emit('close', {}); } }
    _open() { if (this.readyState !== 'connecting') return; this.readyState = 'open'; this.emit('open', {}); }
  }
  class PC extends Ev {
    constructor(cfg) { super(); this.id = ++ids; this.cfg = cfg; this.iceConnectionState = 'new'; this.connectionState = 'new'; this.iceGatheringState = 'new'; this.signalingState = 'stable'; this.localDescription = null; this.remoteDescription = null; this.dcs = []; this.gen = 0; this.peer = null; W.pcs.push(this); }
    createDataChannel(l, o) { const d = new DC(this, l, o); this.dcs.push(d); return d; }
    async createOffer(o = {}) { if (o.iceRestart) this.gen++; return { type: 'offer', sdp: 'fake ' + this.id + ' g' + this.gen + '\r\na=candidate:1 1 udp 2122260223 10.0.0.' + this.id + ' 5000 typ host\r\n' }; }
    async createAnswer() { return { type: 'answer', sdp: 'fake ' + this.id + ' g' + this.rgen + '\r\na=candidate:1 1 udp 2122260223 10.0.0.' + this.id + ' 5000 typ host\r\n' }; }
    async setLocalDescription(d) {
      this.localDescription = d; this.signalingState = d.type === 'offer' ? 'have-local-offer' : 'stable';
      if (this.iceGatheringState !== 'complete' || d.type) { this.iceGatheringState = 'gathering'; setTimeout(() => { this.emit('icecandidate', { candidate: { candidate: 'candidate:2 1 udp 1686052607 203.0.113.' + this.id + ' 6000 typ srflx raddr 0.0.0.0 rport 0', sdpMid: '0', sdpMLineIndex: 0 } }); setTimeout(() => { this.iceGatheringState = 'complete'; this.emit('icecandidate', { candidate: null }); this.emit('icegatheringstatechange', {}); }, 5); }, 8); }
      this._try();
    }
    async setRemoteDescription(d) {
      const m = /^fake (\d+) g(\d+)/.exec(d.sdp || ''); if (!m) throw new Error('bad sdp');
      this.remoteDescription = d; this.signalingState = d.type === 'offer' ? 'have-remote-offer' : 'stable'; this.rgen = +m[2];
      this.peer = W.pcs.find((p) => p.id === +m[1]); this._try();
    }
    async addIceCandidate() {}
    _try() {
      const a = this, b = this.peer;
      if (!b || b.peer !== a || !a.localDescription || !a.remoteDescription || !b.localDescription || !b.remoteDescription || a.signalingState !== 'stable' || b.signalingState !== 'stable') return;
      if (W.cut || W.block) return;
      setTimeout(() => {
        if (W.cut || W.block) return;
        for (const p of [a, b]) { if (p.iceConnectionState === 'closed') return; }
        // kênh: tạo bên kia cho kênh không thỏa thuận trước; ghép kênh thỏa thuận trước theo id
        for (const [x, y] of [[a, b], [b, a]]) for (const d of x.dcs) if (!d.peer) {
          if (d.negotiated) { const o = y.dcs.find((e) => e.negotiated && e.id === d.id && !e.peer); if (o) { d.peer = o; o.peer = d; } }
          else { const o = new DC(y, d.label, { ordered: d.ordered, maxRetransmits: d.maxRetransmits }); y.dcs.push(o); d.peer = o; o.peer = d; y.emit('datachannel', { channel: o }); }
        }
        for (const p of [a, b]) { p.iceConnectionState = 'connected'; p.connectionState = 'connected'; p.emit('iceconnectionstatechange', {}); p.emit('connectionstatechange', {}); }
        for (const p of [a, b]) for (const d of p.dcs) if (d.peer) d._open();
      }, 15);
    }
    _drop() { for (const p of [this, this.peer]) { if (!p) continue; p.iceConnectionState = 'disconnected'; p.emit('iceconnectionstatechange', {}); } }
    async getStats() { const m = new Map(); m.set('T', { id: 'T', type: 'transport', selectedCandidatePairId: 'P' }); m.set('P', { id: 'P', type: 'candidate-pair', state: 'succeeded', localCandidateId: 'L', remoteCandidateId: 'R', currentRoundTripTime: W.lat * 2 / 1000, bytesSent: 1, bytesReceived: 1 }); m.set('L', { id: 'L', type: 'local-candidate', candidateType: 'host', protocol: 'udp', address: '10.0.0.1' }); m.set('R', { id: 'R', type: 'remote-candidate', candidateType: 'host', protocol: 'udp', address: '10.0.0.2' }); return m; }
    close() { this.iceConnectionState = 'closed'; this.connectionState = 'closed'; for (const d of this.dcs) d.close(); }
  }
  return PC;
}
function el() {
  const e = { _h: {}, children: [], dataset: {}, style: {}, isConnected: true, classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    addEventListener(t, f) { (e._h[t] = e._h[t] || []).push(f); }, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], appendChild(c) { return c; }, remove() {}, setAttribute() {}, focus() {} };
  let html = ''; Object.defineProperty(e, 'innerHTML', { get: () => html, set: (v) => { html = v; } });
  Object.defineProperty(e, 'firstChild', { get: () => e._fc || (e._fc = el()) });
  return e;
}
function machine(W, name, ip) {
  const doc = { hidden: false, head: el(), body: el(), activeElement: null, createElement: () => el(), addEventListener() {}, querySelector: () => null, execCommand() {} };
  const ls = new Map();
  const fetch = async (url, o) => {
    const body = JSON.parse(o.body), sig = o.signal;
    if (url === '/api/rl') {
      W.ecalls++; await sleep(W.elat / 2);
      if (body.op === 'p') { await sleep(W.elat / 2); return { status: 200, ok: true, json: async () => ({ ok: 1, v: 1 }) }; }
      if (body.op === 's') { const out = await relaySend(body, W.rl, { ip }); await sleep(W.elat / 2); return { status: 200, ok: true, json: async () => JSON.parse(JSON.stringify(out)) }; }
      const q = [], waiters = []; let done = false;
      const push = (s) => setTimeout(() => { q.push(s); const w = waiters.shift(); if (w) w(); }, W.elat / 2);
      const ac = new AbortController(); if (sig) sig.addEventListener('abort', () => ac.abort());
      relayRecv(body, W.rl, push, { ip, signal: ac.signal, streamMs: 1500, step: 15 }).finally(() => setTimeout(() => { done = true; const w = waiters.shift(); if (w) w(); }, W.elat / 2 + 1));
      const enc = new TextEncoder();
      return { status: 200, ok: true, text: async () => { while (!done) await new Promise((r) => waiters.push(r)); return q.splice(0).join(''); },
        body: { getReader: () => ({ read: async () => { for (;;) { if (sig && sig.aborted) throw new Error('abort'); if (q.length) return { done: false, value: enc.encode(q.splice(0).join('')) }; if (done) return { done: true }; await new Promise((r) => waiters.push(r)); } } }) } };
    }
    W.fcalls++; await sleep(W.flat / 2);
    const out = await handle(body, W.store, { ip, waitStep: 15 }); await sleep(W.flat / 2);
    return { status: 200, json: async () => JSON.parse(JSON.stringify(out)) };
  };
  const win = { document: doc, localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) },
    location: { href: 'http://x/games/co-caro/index.html', origin: 'http://x', pathname: '/games/co-caro/index.html' }, navigator: { onLine: true, userAgent: 'test' },
    fetch, AbortController, ...vt, console: { ...console, info() {} }, JSON, Math, Date, Promise, Array, Object, String, Number, Error, TypeError,
    TextDecoder, TextEncoder, Uint8Array, ArrayBuffer, crypto: globalThis.crypto, btoa: globalThis.btoa, atob: globalThis.atob, performance: globalThis.performance,
    RTCPeerConnection: W.PC, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, addEventListener() {} };
  win.parent = win; win.window = win;
  vm.runInContext(NETJS, vm.createContext(win));
  const events = [];
  const H = { t: (vi) => vi, esc: (s) => String(s), icon: () => '', icons: {}, Core: { settings: () => ({ name }), setSettings() {} }, slug: 'co-caro', inFrame: false, mock: false,
    gameName: () => 'Cờ Caro', sound: { play() {} }, toast() {}, emit: (k, r) => events.push([k, r]), error: (e) => { throw e; }, showOverlay(u) { H._ui = u; }, closeOverlay() {} };
  return { impl: win.HubNetImpl(H), events, H, win };
}
async function pair(W) {
  const A = machine(W, 'An', '10.8.0.1'), B = machine(W, 'Bình', '10.8.0.2');
  let roomA = null; A.impl.lobby({ min: 2, max: 2 }).then((r) => { roomA = r; });
  await sleep(10); A.H._ui._h.click[0]({ target: { closest: () => ({ dataset: { a: 'create' }, disabled: false }) } });
  const code = await until(() => A.impl.state && A.impl.state.code, 5000);
  await sleep(200);
  const t0 = Date.now(); B.impl.autoJoin(code);
  const roomB = await until(() => { const e = B.events.find((x) => x[0] === 'netjoin'); return e && e[1]; }, 20000, 10, 'join');
  const ms = Date.now() - t0;
  await until(() => roomA, 10000);
  return { A, B, roomA, roomB, ms };
}
const world = (o = {}) => ({ store: memoryStore(), rl: memoryStore(), flat: 400, elat: 40, lat: 10, jit: 4, loss: 0, lost: 0, cut: false, block: false, pcs: [], ecalls: 0, fcalls: 0, ...o });

test('nối thẳng: lời mời/đáp đi đường Edge (không chờ Function xa), kênh nhanh, ping chính xác, đồng bộ giờ, bảng Kiểm tra mạng', { timeout: 60000 }, async () => {
  const W = world(); W.PC = fakeRtc(W);
  const { A, B, roomA, roomB, ms } = await pair(W);
  const tl = B.impl.state.tl.map((e) => e[0]);
  assert.ok(tl.includes('e:answer'), 'lời đáp tới qua Edge: ' + tl.join(','));
  assert.ok(ms < 1500, 'nối trong ' + ms + ' ms (Function trễ 400 ms/lượt: vào phòng 1 lượt + lời mời/đáp qua Edge)');
  assert.equal(roomB.via, 'direct');
  await until(() => roomA.fast && roomB.fast, 5000, 20, 'kênh nhanh');
  await until(() => roomB.stats && roomB.stats.rtt > 0 && roomB.stats.jitter != null, 6000);
  const st = roomB.stats;
  assert.ok(st.rtt >= 15 && st.rtt < 60, 'ping thật ≈ 2×(10..14) ms: ' + st.rtt);
  assert.ok(Math.abs(roomB.clockOffset) < 8, 'cùng đồng hồ → lệch ≈ 0: ' + roomB.clockOffset);
  assert.ok(Math.abs(roomB.time() - roomA.time()) < 10);
  // bảng Kiểm tra mạng
  B.impl.diag(); await sleep(50);
  const txt = B.impl.diagText();
  assert.match(txt, /Ping thật/); assert.match(txt, /Kênh nhanh: có/); assert.match(txt, /Các bước nối/);
  assert.match(B.H._ui.firstChild.innerHTML, /nt-dg/);
  B.H._ui._h.click[0]({ target: { closest: () => ({ dataset: { a: 'diagx' }, disabled: false }) } }); // đóng bảng
  roomB.close(); roomA.close(); await sleep(200); void A;
});

test('kênh nhanh: mất 15 % gói – gói theo làn không bao giờ lùi, gói nhị phân tới đúng, tin send() vẫn đủ + đúng thứ tự, đếm mất gói', { timeout: 60000 }, async () => {
  const W = world({ jit: 12 }); W.PC = fakeRtc(W);
  const { roomA, roomB } = await pair(W);
  await until(() => roomA.fast && roomB.fast, 5000);
  W.loss = 0.15;
  const snaps = [], rel = [], bins = [];
  roomB.on('msg', (d, f) => { if (d instanceof ArrayBuffer || (d && d.byteLength != null && !d.t)) bins.push([new Uint8Array(d), f]); else if (d.t === 'sn') snaps.push(d.n); else if (d.t === 'r') rel.push(d.i); });
  const hostBins = []; roomA.on('msg', (d, f) => { if (d && d.byteLength != null && !d.t) hostBins.push([Array.from(new Uint8Array(d)), f]); });
  for (let i = 0; i < 300; i++) { roomA.sendFast({ t: 'sn', n: i }, null, 'sn'); if (i % 3 === 0) roomA.send({ t: 'r', i: i / 3 }); if (i % 10 === 0) roomB.sendFast(new Uint8Array([i & 255, 7, 9]), 0, 3); await sleep(i % 5 ? 0 : 4); }
  await sleep(1500);
  for (let i = 1; i < snaps.length; i++) assert.ok(snaps[i] > snaps[i - 1], 'làn sn không lùi');
  assert.ok(snaps.length > 60 && snaps.length < 290, 'mất một phần gói nhanh (gói đến muộn hơn gói mới hơn cũng bị bỏ): ' + snaps.length);
  assert.ok(snaps[snaps.length - 1] >= 290, 'gói mới nhất luôn tới: ' + snaps[snaps.length - 1]);
  assert.deepEqual(rel, [...Array(100).keys()], 'tin cậy: đủ, đúng thứ tự');
  assert.ok(hostBins.length > 15, 'gói nhị phân tới chủ phòng: ' + hostBins.length);
  assert.ok(hostBins.every((b) => b[1] === 1 && b[0][1] === 7 && b[0][2] === 9), 'đúng nội dung + ghế gửi');
  for (let i = 1; i < hostBins.length; i++) assert.ok(hostBins[i][0][0] > hostBins[i - 1][0][0] || hostBins[i][0][0] < 20, 'làn nhị phân không lùi');
  W.loss = 0.2; await sleep(12000);
  const L = roomB.stats.loss; assert.ok(L != null && L > 0.04 && L < 0.5, 'ước lượng mất gói (ping kênh nhanh): ' + L);
  roomB.close(); roomA.close(); await sleep(200);
});

test('mạng chập giữa trận: khách khởi động lại ICE trên cùng đường nối – không báo rời/mất, tin tiếp tục đúng thứ tự', { timeout: 60000 }, async () => {
  const W = world(); W.PC = fakeRtc(W);
  const { A, B, roomA, roomB } = await pair(W);
  const ev = []; ['drop', 'leave', 'close', 'back'].forEach((k) => { roomA.on(k, () => ev.push('A' + k)); roomB.on(k, () => ev.push('B' + k)); });
  const got = []; roomB.on('msg', (d) => { if (d.t === 'r') got.push(d.i); });
  for (let i = 0; i < 20; i++) roomA.send({ t: 'r', i });
  await until(() => got.length === 20, 5000);
  const linkB = B.impl.state.peers[0];
  // đứt mạng 3 giây (Wi-Fi ↔ 4G)
  W.cut = true; for (const p of W.pcs) if (p.iceConnectionState === 'connected') p._drop();
  await sleep(3000); W.cut = false;
  // pc của khách vẫn là pc cũ (không dựng lại), chờ khởi động lại ICE xong
  await until(() => { const s = B.impl.state.peers[0]; return s && s.restarts >= 1 && s.ice === 'connected'; }, 15000, 50, 'restart');
  for (let i = 20; i < 40; i++) roomA.send({ t: 'r', i });
  await until(() => got.length === 40, 8000, 20, 'sau khi nối lại');
  assert.deepEqual(got, [...Array(40).keys()]);
  assert.deepEqual(ev, [], 'không có drop/leave: ' + ev.join(','));
  assert.equal(B.impl.state.peers[0].conn, linkB.conn, 'cùng một đường nối');
  roomB.close(); roomA.close(); await sleep(200); void A;
});
