import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
// [w22] Chế độ Online (mỗi người một máy) cho game cờ/bàn: khung board.js (46 game) + online.js dùng chung cho các game cờ tự viết
const G = (p) => new URL('../games/' + p, import.meta.url);
const BOARD = readdirSync(G('')).filter((g) => existsSync(G(g + '/board.js')));
const OWN = ['co-caro', 'co-lat', 'co-tuong', 'co-vua', 'o-an-quan', 'tha-co', 'ban-tau'];

test('Online: mọi board.js có cùng một khối online (giống hệt từng byte) và mọi game liên quan khai báo "online": true', () => {
  assert.ok(BOARD.length >= 46);
  const part = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return t.slice(i, j); };
  let ref1 = null, ref2 = null;
  for (const g of BOARD) {
    const t = readFileSync(G(g + '/board.js'), 'utf8');
    const p1 = part(t, '// ---- [w22] tiện ích chơi online', 'export function boardGame'), p2 = part(t, '  // ---- [w22] Online mỗi người một máy', '  const api = {');
    if (ref1 == null) { ref1 = p1; ref2 = p2; }
    assert.equal(p1, ref1, g + ': khối tiện ích online khác'); assert.equal(p2, ref2, g + ': khối điều khiển online khác');
    for (const s of ["if (on) return netEnd(w);", "const pl = cfg.turn(s); if (on || human(pl)) return;", 'hist.push(s); s = on ? netPlay(s, m, by) : cfg.play(s, m);', "Hub.on('restart', () => (on ? netAgain() : reset()));"]) assert.ok(t.includes(s), g + ' thiếu móc: ' + s);
  }
  const ref = readFileSync(G(OWN[0] + '/online.js'), 'utf8');
  for (const g of OWN) { assert.equal(readFileSync(G(g + '/online.js'), 'utf8'), ref, g + '/online.js'); assert.ok(readFileSync(G(g + '/main.js'), 'utf8').includes("from './online.js'"), g); }
  for (const g of BOARD.concat(OWN)) { const j = JSON.parse(readFileSync(G(g + '/game.json'), 'utf8')); assert.equal(j.online, true, g); assert.ok(j.help.includes('🌐 Online') && j.help_en.includes('🌐 Online'), g + ' help'); }
});

test('Online board.js: mã hoá trạng thái giữ mảng kiểu/Set/Map; mã băm ổn định; ngẫu nhiên theo hạt giống lặp lại được', () => {
  const t = readFileSync(G(BOARD[0] + '/board.js'), 'utf8'), i = t.indexOf('// ---- [w22] tiện ích chơi online'), j = t.indexOf('export function boardGame');
  const src = t.slice(i, j).replace(/export function/g, 'function');
  const F = new Function('Hub', src + '; return { netEnc, netDec, netHash, seeded, rng32 };')({});
  const s = { a: new Int8Array([1, -2, 3]), b: new Set([1, 2]), m: new Map([[1, 'x']]), n: [1, { k: new Uint16Array([9]) }] };
  const back = F.netDec(F.netEnc(s));
  assert.ok(back.a instanceof Int8Array && back.a[1] === -2); assert.ok(back.b instanceof Set && back.b.has(2)); assert.equal(back.m.get(1), 'x'); assert.ok(back.n[1].k instanceof Uint16Array);
  assert.equal(F.netHash(s), F.netHash(back)); assert.notEqual(F.netHash(s), F.netHash({ ...s, n: [2] }));
  const r1 = F.seeded(42, () => [Math.random(), Math.random()]), r2 = F.seeded(42, () => [Math.random(), Math.random()]);
  assert.deepEqual(r1, r2); assert.ok(r1[0] >= 0 && r1[0] < 1 && r1[0] !== r1[1]);
  const R = Math.random; assert.throws(() => F.seeded(1, () => { throw new Error('x'); })); assert.equal(Math.random, R, 'Math.random được trả lại');
});

// mô phỏng hai máy chơi cờ ca-rô 3×3 qua online.js (Hub giả + phòng nối vòng trong bộ nhớ)
test('online.js: hai máy đồng bộ nước đi, phát hiện lệch và tự đồng bộ lại, đấu lại đổi bên, đối thủ rời phòng', async () => {
  const toasts = [], overs = [], listeners = {};
  globalThis.window = { Hub: { t: (vi) => vi, toast: (m) => toasts.push(m), get: (k, d) => d, set() {}, gameOver: (o) => overs.push(o), on: (e, f) => { (listeners[e] = listeners[e] || []).push(f); }, net: { supported: true } } };
  const { netGame } = await import('../games/co-caro/online.js?sim');
  const queue = [];
  function mkRoom(me) { const L = {}; return { me, isHost: me === 0, n: 2, code: 'ABC123', names: ['A', 'B'], seed: 77, send(o) { queue.push([1 - me, JSON.parse(JSON.stringify(o))]); }, on(t, f) { (L[t] = L[t] || []).push(f); }, off(t, f) { L[t] = (L[t] || []).filter((x) => x !== f); }, close() { queue.push([1 - me, { $leave: true }]); }, L }; }
  const rooms = [mkRoom(0), mkRoom(1)];
  const flush = () => { while (queue.length) { const [to, o] = queue.shift(); const L = rooms[to].L; if (o.$leave) (L.leave || []).forEach((f) => f(1 - to)); else (L.msg || []).forEach((f) => f(o, 1 - to)); } };
  const W = (b) => { for (const [a, c, d] of [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.every((v) => v) ? 3 : 0; };
  const P = [0, 1].map(() => { const g = { b: Array(9).fill(0), t: 1, st: '' }; g.net = netGame({ start() { g.b = Array(9).fill(0); g.t = 1; }, play(i) { if (g.b[i] || W(g.b)) return false; g.b[i] = g.t; g.t = 3 - g.t; return true; }, turn: () => g.t, over: () => !!W(g.b), state: () => ({ b: g.b, t: g.t }), load(s) { g.b = s.b.slice(); g.t = s.t; }, status(h) { g.st = h; }, quit() { g.quit = true; }, forfeit() { g.b = g.b.map((v) => v || 9); } }); return g; });
  P.forEach((g, k) => g.net.start(rooms[k]));
  assert.equal(P[0].net.side, 1); assert.equal(P[1].net.side, 2);
  const local = (g, i) => { assert.ok(g.net.mine()); g.b[i] = g.t; g.t = 3 - g.t; g.net.moved(i); if (W(g.b)) g.net.end(W(g.b)); };
  local(P[0], 4); flush(); assert.deepEqual(P[1].b, P[0].b); assert.ok(P[1].net.mine() && !P[0].net.mine());
  P[1].b[0] = 2; // máy khách bị lệch
  local(P[1], 1); flush(); assert.deepEqual(P[1].b, P[0].b, 'đã đồng bộ lại theo chủ phòng'); assert.ok(P[1].net.info.syncs >= 1);
  // chơi tiếp tới hết ván
  let guard = 0; while (!W(P[0].b) && guard++ < 20) { const g = P[0].net.mine() ? P[0] : P[1]; const i = g.b.indexOf(0); local(g, i); flush(); if (W(g.b)) { const o = P[g === P[0] ? 1 : 0]; if (W(o.b)) o.net.end(W(o.b)); } }
  assert.deepEqual(P[0].b, P[1].b); assert.equal(overs.length, 2);
  const t0 = P[0].net.info.tally, t1 = P[1].net.info.tally; assert.deepEqual([t0[0], t0[1], t0[2]], [t1[1], t1[0], t1[2]]);
  // đấu lại: cả hai đồng ý → đổi bên
  P[0].net.again(); flush(); assert.equal(P[0].net.info.wait, true); P[1].net.again(); flush();
  assert.equal(P[0].net.side, 2); assert.equal(P[1].net.side, 1); assert.ok(P[1].net.mine()); assert.deepEqual(P[0].b, Array(9).fill(0));
  local(P[1], 0); flush(); local(P[0], 4); flush();
  // máy khách rời phòng giữa ván → chủ phòng thắng do đối thủ bỏ
  P[1].net.quit(); assert.equal(P[1].quit, true); flush();
  assert.equal(overs.at(-1).won, true); assert.ok(/rời phòng/.test(overs.at(-1).title)); assert.equal(P[0].net.mine(), false);
  delete globalThis.window;
});
