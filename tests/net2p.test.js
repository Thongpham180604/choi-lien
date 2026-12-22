// [w25] net2p.js – online 1–1 (mỗi người một máy) cho 11 game 2 người tự viết: bản sao giống hệt, phân xử, nội suy, và mô phỏng hai máy qua phòng giả
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const G = (p) => new URL('../games/' + p, import.meta.url);
const GAMES = ['dua-xe', 'duong-dua-hoang-hon', 'go-bom', 'khuc-con-cau-bang', 'lat-trong-luc', 'nguoi-dan-phao', 'nhay-cau-tuyet', 'nhay-day', 'noi-thu', 'phan-loai', 'rua-bot'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('net2p: mọi bản sao giống hệt từng byte, game nạp nó, game.json khai báo online + hướng dẫn 🌐 Online', () => {
  const ref = readFileSync(G(GAMES[0] + '/net2p.js'), 'utf8');
  for (const g of GAMES) {
    assert.equal(readFileSync(G(g + '/net2p.js'), 'utf8'), ref, g + '/net2p.js khác bản chuẩn');
    const m = readFileSync(G(g + '/main.js'), 'utf8');
    assert.ok(m.includes("from './net2p.js'"), g + ' chưa nạp net2p.js');
    assert.ok(m.includes('NET.supported'), g + ': nút 🌐 Online phải chỉ hiện khi Hub.net.supported');
    const j = JSON.parse(readFileSync(G(g + '/game.json'), 'utf8'));
    assert.equal(j.online, true, g + ' game.json online');
    assert.ok(j.help.includes('🌐 Online') && j.help_en.includes('🌐 Online'), g + ' help');
  }
});

async function load() {
  const toasts = [];
  globalThis.window = { Hub: { t: (vi) => vi, toast: (m) => toasts.push(m), on() {}, net: { supported: true } } };
  const mod = await import('../games/dua-xe/net2p.js?sim');
  return { ...mod, toasts };
}

test('net2p: judge() – đủ hai kết quả thì phân xử, một kết quả + early thì chờ ân hạn', async () => {
  const { judge } = await load();
  const dec = (a, b) => (!b ? 0 : !a ? 1 : a.v === b.v ? -1 : a.v > b.v ? 0 : 1);
  assert.deepEqual(judge([null, null], dec), { done: false });
  assert.deepEqual(judge([{ v: 3 }, null], dec), { done: false });
  assert.deepEqual(judge([{ v: 3 }, null], dec, () => true), { done: false, early: true });
  assert.deepEqual(judge([{ v: 3 }, { v: 5 }], dec), { done: true, w: 1 });
  assert.deepEqual(judge([{ v: 5 }, { v: 5 }], dec), { done: true, w: -1 });
});

test('net2p: Interp – nội suy tuyến tính, ngoại suy tối đa 200 ms, trường rời rạc/góc không bị trộn', async () => {
  const { Interp } = await load();
  const I = new Interp(4);
  assert.equal(I.sample(0), null);
  I.push({ x: 0, k: 1, f: 3.1 }, 1000); I.push({ x: 10, k: 3, f: -3.1 }, 1100);
  assert.equal(I.sample(1050).x, 5);
  assert.equal(I.sample(1050).k, 2, 'mặc định trường số được nội suy');
  const W = { k: 1e-9, f: Math.PI * 2 };
  assert.equal(I.sample(1050, W).k, 3, 'trường rời rạc lấy mẫu mới');
  assert.equal(I.sample(1050, W).f, -3.1, 'góc vượt ±π không nội suy xuyên qua 0');
  assert.equal(I.sample(1150).x, 15, 'ngoại suy theo vận tốc');
  assert.equal(I.sample(5000).x, 30, 'ngoại suy bị giới hạn 200 ms');
  assert.equal(I.sample(500).x, 0, 'trước mẫu đầu: giữ mẫu đầu');
  for (let i = 0; i < 10; i++) I.push({ x: i }, 2000 + i);
  assert.equal(I.buf.length, 4, 'đệm có giới hạn');
  I.push({ x: 99 }, 1); assert.ok(I.buf.at(-1).at >= I.buf.at(-2).at, 'thời gian không lùi');
});

test('net2p: mô phỏng hai máy – bắt đầu cùng hạt giống, trạng thái, phân xử, đấu lại, mất/nối lại, bỏ cuộc khi rời phòng', async () => {
  const { net2p } = await load();
  const queue = [];
  function mkRoom(me) {
    const L = {};
    return { me, isHost: me === 0, n: 2, code: 'ABC123', names: ['An', 'Bình'], seed: 7, L,
      send(o) { queue.push([1 - me, JSON.parse(JSON.stringify(o))]); return true; },
      on(t, f) { (L[t] = L[t] || []).push(f); }, off(t, f) { L[t] = (L[t] || []).filter((x) => x !== f); },
      close() { queue.push([1 - me, { $leave: true }]); } };
  }
  const rooms = [mkRoom(0), mkRoom(1)];
  const emit = (k, t, ...a) => (rooms[k].L[t] || []).forEach((f) => f(...a));
  const flush = () => { let n = 0; while (queue.length && n++ < 500) { const [to, o] = queue.shift(); if (o.$leave) emit(to, 'leave', 1 - to); else emit(to, 'msg', o, 1 - to); } };
  const ev = [[], []];
  const P = [0, 1].map((k) => net2p({
    title: () => 'test', chip: false, rate: 1000,
    onStart: (g) => ev[k].push(['start', g.seed, g.round, g.me, g.cfg]),
    onResult: (r) => ev[k].push(['res', r.win, r.tie, r.forfeit, r.wins.join('-'), r.mine && r.mine.v, r.theirs && r.theirs.v]),
    onMsg: (m) => ev[k].push(['msg', m.t]),
    onExit: (w) => ev[k].push(['exit', w]),
    cfg: () => ({ track: 3 }),
    decide: (a, b) => (!b ? 0 : !a ? 1 : a.v === b.v ? -1 : a.v > b.v ? 0 : 1),
    early: (f) => f.v >= 100
  }));
  P[0].attach(rooms[0]); P[1].attach(rooms[1]); flush();
  assert.equal(P[0].me, 0); assert.equal(P[1].me, 1); assert.equal(P[0].foeName, 'Bình'); assert.equal(P[1].foeName, 'An');
  const s0 = ev[0].find((e) => e[0] === 'start'), s1 = ev[1].find((e) => e[0] === 'start');
  assert.ok(s0 && s1, 'cả hai bắt đầu'); assert.equal(s0[1], s1[1], 'cùng hạt giống'); assert.deepEqual(s1[4], { track: 3 }, 'cấu hình của chủ phòng');
  assert.ok(P[0].inMatch && P[1].inMatch); assert.equal(P[0].round, 1); assert.equal(P[1].round, 1);
  // trạng thái + tin riêng của game
  P[1].state({ x: 5, v: 1 }, true); P[0].send({ t: 'hello' }); flush();
  assert.deepEqual(P[0].peer.last, { x: 5, v: 1 }); assert.deepEqual(ev[1].at(-1), ['msg', 'hello']);
  // ván 1: chủ phòng thắng
  P[1].fin({ v: 10 }); flush(); assert.equal(ev[0].filter((e) => e[0] === 'res').length, 0, 'chưa đủ hai kết quả');
  P[0].fin({ v: 20 }); flush();
  assert.deepEqual(ev[0].at(-1), ['res', true, false, false, '1-0', 20, 10]);
  assert.deepEqual(ev[1].at(-1), ['res', false, false, false, '0-1', 10, 20]);
  assert.ok(!P[0].inMatch && !P[1].inMatch);
  // đấu lại: cả hai sẵn sàng → ván 2
  P[0].ready(true); flush(); assert.ok(!P[0].inMatch, 'chờ đối thủ'); P[1].ready(true); flush();
  assert.ok(P[0].inMatch && P[1].inMatch); assert.equal(P[0].round, 2); assert.equal(P[1].round, 2);
  // về đích trước (early) → chủ phòng chờ ân hạn rồi chốt
  P[1].fin({ v: 150 }); flush(); await sleep(700); flush();
  assert.deepEqual(ev[1].at(-1).slice(0, 4), ['res', true, false, false]); assert.equal(ev[0].at(-1)[1], false);
  // mất kết nối → nối lại: gửi lại kết quả cho máy khách
  P[0].ready(true); P[1].ready(true); flush(); assert.equal(P[1].round, 3);
  emit(0, 'drop'); assert.equal(P[0].dropped, true); emit(0, 'back'); assert.equal(P[0].dropped, false); flush();
  // máy khách rời phòng giữa ván → chủ phòng thắng do bỏ cuộc
  P[1].leave(true); flush();
  assert.deepEqual(ev[0].at(-1).slice(0, 4), ['res', true, false, true]);
  assert.equal(P[0].active, false); assert.equal(P[1].active, false);
  assert.equal(P[0].send({ t: 'x' }), false, 'không gửi khi đã rời phòng');
  delete globalThis.window;
});
