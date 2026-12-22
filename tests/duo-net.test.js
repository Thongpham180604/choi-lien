// Online 1v1 cho nhóm game "đấu đôi" (duo.js + duonet.js): mã hoá trạng thái, gửi phần thay đổi, dựng lại ở máy khách,
// dự đoán (chạy lại các nhịp chưa xác nhận) khớp đúng với chủ phòng, hàng chờ điều khiển, làm mượt khi khớp lại.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as N from '../games/dia-bay-doi/duonet.js';

const GAMES = ['be-banh-kem', 'bi-lat-doi', 'bong-bay-dau', 'dia-bay-doi', 'lan-son', 'leo-thap-dua', 'pha-gach-doi', 'quyen-anh-robot', 'rong-dop-ngoc', 'ruot-duoi'];
const LOCAL = { 'lan-son': { local: ['view', 'ox', 'ops'] } };
const fx = new Proxy({}, { get: (t, k) => (k === 'human' ? [false, false, false, false] : k === 'cfg' ? {} : () => {}) });

test('duo.js và duonet.js giống hệt nhau ở cả 10 game', () => {
  for (const f of ['duo.js', 'duonet.js']) {
    const a = readFileSync(new URL('../games/' + GAMES[0] + '/' + f, import.meta.url), 'utf8');
    for (const g of GAMES) assert.equal(readFileSync(new URL('../games/' + g + '/' + f, import.meta.url), 'utf8'), a, g + '/' + f);
  }
  for (const g of GAMES) assert.equal(JSON.parse(readFileSync(new URL('../games/' + g + '/game.json', import.meta.url), 'utf8')).online, true, g);
});

test('mã hoá → khác biệt → vá → giải mã: đúng từng giá trị, giữ mảng có kiểu, đối tượng dùng chung, hàm ngẫu nhiên', () => {
  const plat = [{ x: 1.25, id: 0 }, { x: 2, id: 1 }];
  const S = { a: { static: 1 }, t: 0.1, rnd: N.mulberry(77), P: plat, p: [{ x: 1, ground: plat[1], mem: { junk: 1 } }], g: new Uint8Array([0, 1, 2, 255]), f: new Float32Array([0.5, 1.5]), list: [1, 2], gone: 5, view: { cam: 1 } };
  const base = { a: S.a };
  const t1 = N.enc(S);
  assert.equal(t1.a, undefined, 'khoá tĩnh không gửi'); assert.equal(t1.view, undefined, 'trạng thái vẽ không gửi'); assert.equal(t1.p[0].mem, undefined, 'bộ nhớ AI không gửi');
  assert.deepEqual(t1.p[0].ground, { $r: 'P/1' });
  const D = N.dec(JSON.parse(JSON.stringify(t1)), base);
  assert.equal(D.a, S.a); assert.equal(D.p[0].ground, D.P[1]); assert.ok(D.g instanceof Uint8Array); assert.deepEqual([...D.g], [0, 1, 2, 255]); assert.ok(D.f instanceof Float32Array);
  const r0 = N.mulberry(77); assert.equal(D.rnd(), r0()); assert.equal(D.rnd(), r0());
  // đổi: số, mảng đổi độ dài, xoá khoá, mảng có kiểu đổi 1 ô, tham chiếu đổi đích, hàm ngẫu nhiên chạy tiếp
  S.t = 0.2; S.list.push(3); delete S.gone; S.g[1] = 2; S.p[0].ground = plat[0]; S.rnd(); S.newKey = { q: [1, { z: 2 }] }; S.P[0].x = 9;
  const t2 = N.enc(S), d = N.diff(t1, t2);
  const wire = JSON.parse(JSON.stringify(d));
  assert.ok(JSON.stringify(wire).length < JSON.stringify(t2).length, 'gói thay đổi nhỏ hơn ảnh đầy đủ');
  const tree = N.patch(JSON.parse(JSON.stringify(t1)), wire);
  assert.deepEqual(tree, t2);
  const D2 = N.dec(tree, base);
  assert.equal(D2.gone, undefined); assert.deepEqual(D2.list, [1, 2, 3]); assert.equal(D2.g[1], 2); assert.equal(D2.p[0].ground, D2.P[0]); assert.equal(D2.P[0].x, 9);
  assert.equal(N.diff(t2, N.enc(S)), undefined, 'không đổi → không gửi gì');
  assert.equal(D2.rnd(), S.rnd());
});

test('điều khiển: mã hoá/giải mã, hàng chờ ở chủ phòng (bỏ trùng, giữ thứ tự, gộp khi dồn mà không mất lần bấm)', () => {
  const o = N.decIn(N.encIn(7, { x: 0.5, y: -1, a: true, b: false, ap: true, bp: false, ar: false, br: true, tx: 123.4, ty: 55 }));
  assert.deepEqual(o, { x: 0.5, y: -1, a: true, b: false, ap: true, bp: false, ar: false, br: true, tx: 123, ty: 55 });
  assert.equal(N.decIn(N.encIn(1, { x: 0 })).tx, null);
  assert.deepEqual(N.decHeld(N.encHeld({ x: -0.25, y: 0, a: false, b: true })), { x: -0.25, y: 0, a: false, b: true, ap: false, bp: false, ar: false, br: false, tx: null, ty: null });
  const Q = N.inQueue();
  Q.push([N.encIn(1, { x: 1 }), N.encIn(2, { x: 1, a: true, ap: true })]);
  Q.push([N.encIn(2, { x: 0 }), N.encIn(3, { x: -1 })]); // nhịp 2 trùng → bỏ
  assert.equal(Q.take().x, 1); assert.equal(Q.ack, 1);
  let c = Q.take(); assert.ok(c.ap && c.a); assert.equal(Q.ack, 2);
  c = Q.take(); assert.equal(c.x, -1); assert.ok(!c.ap); assert.equal(Q.ack, 3);
  c = Q.take(); assert.equal(c.x, -1, 'hết hàng → giữ phím đang giữ'); assert.ok(!c.ap, 'nhưng không lặp lại lần bấm'); assert.equal(Q.ack, 3);
  const many = []; for (let q = 4; q < 4 + N.QMAX + 5; q++) many.push(N.encIn(q, { b: q === 5, bp: q === 5 }));
  Q.push(many); c = Q.take(); assert.ok(c.bp, 'gộp nhịp cũ vẫn giữ lần bấm'); assert.equal(Q.list.length, N.QMAX - 1);
});

test('làm mượt: lệch nhỏ → bù dần, lệch lớn (dịch chuyển thật) → không bù; góc đi đường ngắn', () => {
  const a = { p: [{ x: 100, y: 50, ang: 3.1 }, { x: 0, y: 0 }], ball: { x: 10, y: 10 } };
  const b = { p: [{ x: 110, y: 50, ang: -3.1 }, { x: 900, y: 0 }], ball: { x: 10, y: 12 } };
  const off = N.smoothOffsets(a, new Map(), b);
  assert.equal(off.get(b.p[0]).x, -10); assert.ok(Math.abs(off.get(b.p[0]).ang + 0.0832) < 1e-3);
  assert.equal(off.get(b.p[1]), undefined); assert.equal(off.get(b.ball).y, -2);
  N.applyOffsets(off, 1); assert.equal(b.p[0].x, 100); N.applyOffsets(off, -1); assert.equal(b.p[0].x, 110);
  for (let k = 0; k < 120; k++) N.decayOffsets(off, 1 / 60);
  assert.equal(off.size, 0, 'độ lệch tắt hẳn sau ~2 giây');
});

// mô phỏng 2 máy trong bộ nhớ: chủ phòng chạy trận (khách điều khiển ghế 1 qua hàng chờ), gửi ảnh chụp mỗi 2 nhịp qua JSON;
// khách giải mã, chạy lại các nhịp chưa xác nhận → phải ra đúng trạng thái chủ phòng tại cùng nhịp (dự đoán chính xác)
for (const g of GAMES) {
  test('online ' + g + ': ảnh chụp khớp từng giá trị và dự đoán của khách trùng chủ phòng', async () => {
    const L = await import('../games/' + g + '/logic.js');
    const O = LOCAL[g] || {}, NP = g === 'rong-dop-ngoc' ? 4 : 2, LAGT = 9; // khách đi trước chủ phòng 9 nhịp (~150 ms)
    const mk = () => ({ cfg: { arena: 1, opt: {}, first: 3, level: 1, diff: 1 }, round: 1, seed: 909, human: [true, true, false, false].slice(0, NP), humans: 1, diff: 1, wins: [0, 0, 0, 0], stats: {}, lost: [0, 0, 0, 0] });
    const S = L.newRound(mk()), base = L.newRound(mk());
    const Q = N.inQueue(), glog = [];
    const inp = []; for (let i = 0; i < NP; i++) inp.push({ x: 0, y: 0, a: false, b: false, ap: false, bp: false, ar: false, br: false, tx: null, ty: null });
    let sent = null, tree = null, checks = 0;
    const aiIn = (St, i, prev) => { const s0 = St.rnd.s; const r = L.ai(St, i, 1, 1 / 60, mk()) || {}; St.rnd.s = s0; return { x: r.x || 0, y: r.y || 0, a: !!r.a, b: !!r.b, ap: !!r.a && !prev.a, bp: !!r.b && !prev.b, ar: !r.a && prev.a, br: !r.b && prev.b, tx: r.tx ?? null, ty: r.ty ?? null }; };
    let gprev = {};
    for (let f = 1; f <= 900; f++) {
      // khách: điều khiển nhịp f (đến chủ phòng sau LAGT nhịp)
      const gi = aiIn(S, 1, gprev); gprev = gi; glog.push(N.encIn(f, gi));
      if (f > LAGT) Q.push([glog[f - LAGT - 1]]);
      // chủ phòng: một bước
      for (let i = 0; i < NP; i++) if (i !== 1) Object.assign(inp[i], aiIn(S, i, inp[i]));
      Object.assign(inp[1], Q.take());
      L.step(S, inp, 1 / 60, fx);
      if (L.result(S) !== -1 && L.result(S) != null) break;
      if (f % 2) continue;
      const t = N.enc(S, O), msg = JSON.parse(JSON.stringify(sent ? { d: N.diff(sent, t) } : { f: t }));
      sent = t; tree = msg.f !== undefined ? msg.f : msg.d !== undefined ? N.patch(tree, msg.d) : tree;
      assert.deepEqual(tree, t, g + ' ảnh chụp nhịp ' + f);
      // khách dựng lại + chạy lại các nhịp > ack, so với chủ phòng chạy tiếp đúng các nhịp đó (trên bản sao)
      if (f % 30 === 0 && Q.ack) {
        const ack = Q.ack, held = inp.map(N.encHeld);
        const G = N.dec(tree, base, O); for (const k of O.local || N.LOCAL) if (k in S) G[k] = Array.isArray(S[k]) ? [] : S[k];
        const H2 = N.dec(N.enc(S, O), base, O); for (const k of O.local || N.LOCAL) if (k in S) H2[k] = Array.isArray(S[k]) ? [] : S[k];
        const R = held.map((h) => N.decHeld(h)), R2 = held.map((h) => N.decHeld(h));
        for (const e of glog.filter((x) => x[0] > ack)) { N.decIn(e, R[1]); L.step(G, R, 1 / 60, fx); N.decIn(e, R2[1]); L.step(H2, R2, 1 / 60, fx); }
        assert.deepEqual(N.enc(G, O), N.enc(H2, O), g + ' dự đoán nhịp ' + f); checks++;
      }
    }
    assert.ok(checks >= 3, 'đã so dự đoán ' + checks + ' lần');
  });
}
