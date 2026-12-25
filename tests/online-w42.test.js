// [w42] chơi online mượt hơn ở mọi họ game: khách tự đoán trước (duelnet), độ trễ vẽ tự chỉnh (net2p), gửi thưa khi qua máy chủ (duo),
// đếm ngược đua online bù nửa ping (race.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blend, numErr, canon, mix, PRED } from '../games/quan-vot/duelnet.js';

const rd = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('duelnet blend: số lẻ trôi dần, số nguyên nhỏ/chữ lấy ngay, nhảy xa lấy ngay, góc đi đường ngắn, khác cấu trúc lấy cây mới', () => {
  const a = { p: [{ x: 100, y: 50.5, sc: 2 }], b: { x: 10.5, a: 3.1 }, s: 'play', n: [1, 2] };
  const b = { p: [{ x: 110, y: 50.5, sc: 3 }], b: { x: 300.5, a: -3.1 }, s: 'point', n: [1, 2, 3] };
  const c = blend(a, b, 0.5, '', 100);
  assert.equal(c.p[0].x, 105, 'số thực đi nửa đường');
  assert.equal(c.p[0].sc, 3, 'số nguyên đổi ít (điểm, chỉ số) lấy ngay – không kẹt ở giá trị cũ khi k < 0.5');
  assert.equal(c.b.x, 300.5, 'nhảy xa hơn ngưỡng → dịch chuyển thật, đặt luôn');
  assert.ok(Math.abs(c.b.a) > 3.1, 'góc qua ±π đi đường ngắn (không quay vòng qua 0)');
  assert.equal(c.s, 'point'); assert.deepEqual(c.n, [1, 2, 3], 'mảng khác độ dài → lấy mới');
  // lặp nhiều khung: hội tụ đúng giá trị mới (không trôi mãi)
  let v = a; for (let i = 0; i < 60; i++) v = blend(v, b, 0.4, '', 100);
  assert.equal(v.p[0].x, 110);
  // mảng kiểu / NaN (dạng chuẩn hoá $t/$n) → lấy mới
  const t1 = canon({ g: new Float32Array([1, 2]) }), t2 = canon({ g: new Float32Array([3, 4]) });
  assert.deepEqual(blend(t1, t2, 0.5, '', 100), t2);
});

test('duelnet numErr: độ lệch lớn nhất giữa hai cây, bỏ qua dịch chuyển > 400', () => {
  assert.equal(numErr({ a: [{ x: 1, y: 0 }, { x: 5, y: 0 }] }, { a: [{ x: 1.5, y: 0 }, { x: 2, y: 0 }] }, 0), 3);
  assert.equal(numErr({ a: [{ x: 10, y: 0 }, { x: 50, y: 0 }] }, { a: [{ x: 50, y: 0 }, { x: 300, y: 0 }] }, 0), 0, 'vật bị bỏ / vật mới: ghép theo vị trí, không so sai cặp');
  assert.equal(numErr({ vx: 1 }, { vx: 300 }, 0), 0, 'chỉ đo vị trí');
  assert.equal(numErr({ x: 0 }, { x: 900 }, 0), 0);
  assert.equal(numErr(null, { x: 3 }, 0), 0);
});

test('duelnet: khách tự đoán trước có đủ móc (q/qa/hc trong ảnh chụp, hộp cát không tiếng/hạt/thành tích, tắt được)', () => {
  const s = rd('games/quan-vot/duelnet.js');
  for (const k of ['m.q = on.rq', 'm.qa = Math.round(on.simT - on.rqT)', 'm.hc = encIn(on.hc)', 'on.hist.push(', "if (on && on.pdRun) return;", "on.pd.hit = 1", "qs.get('nopred') === '1' || opt.pred === false", 'function predict(t)', 'function sandbox(f)'])
    assert.ok(s.includes(k), k);
  assert.ok(PRED.max >= 200 && PRED.maxRelay >= PRED.max && PRED.maxSteps * PRED.step >= PRED.maxRelay, 'đủ bước cho tầm đoán lớn nhất');
  // mix + blend dùng chung khoá góc
  assert.equal(mix({ a: 0.2 }, { a: 1.2 }, 0.5, '').a, 0.7);
});

test('duo.js: qua máy chủ gửi 15 ảnh/giây, chờ lâu hơn trước khi thả phím / dừng đoán, ping thật của đường truyền', () => {
  const s = rd('games/lan-son/duo.js');
  for (const k of ["const ev = !netRelay() ? 2 : netBack() > 24000 ? 6 : 4;", "net.lastIn > (netRelay() ? 1500 : 400)", "n.lastRx < (netRelay() ? 1200 : 350)", 'rr = net.room.rtt'])
    assert.ok(s.includes(k), k);
});

test('net2p (đua song song): Interp.need tự tăng khi gói về theo đợt, sample() cộng thêm; về đều thì ~0', async () => {
  globalThis.window = globalThis.window || { Hub: { t: (vi) => vi, toast() {}, on() {}, net: { supported: true } } };
  const { Interp } = await import('../games/dua-xe/net2p.js?w42');
  const I = new Interp(12);
  for (let i = 0; i < 30; i++) I.push({ x: i }, 1000 + i * 83);
  assert.ok(I.need < 5, 'đều đặn → không thêm trễ: ' + I.need);
  const J = new Interp(12); let t = 1000;
  for (let i = 0; i < 30; i++) { t += i % 5 === 4 ? 420 : 20; J.push({ x: i }, t); }
  assert.ok(J.need > 300 && J.need <= 900, 'theo đợt → thêm trễ: ' + J.need);
  J.clear(); assert.equal(J.need, 0);
});

test('net2p (kiểu điền kinh): độ trễ vẽ idelay tự chỉnh theo tuổi mẫu đo được (nối thẳng thấp hơn mức cố định, qua máy chủ cao hơn)', async () => {
  const { Interp, LAT, createOnline } = await import('../games/ban-dia/net2p.js');
  const N = createOnline({ title: 'x', kind: 'rt' });
  N.idelay = 110; assert.equal(N.idelay, 110, 'chưa đủ mẫu → mức của game');
  let clock = 0; Interp.now = () => clock; LAT.n = 0;
  const I = new Interp();
  for (let i = 0; i < 40; i++) { const at = i * 33; clock = at + 6 + (i % 4); I.push(at, { x: i }); } // gửi 30 lần/giây, trễ ~6 ms
  assert.ok(N.idelay >= 40 && N.idelay < 80, 'cùng mạng: ' + N.idelay);
  LAT.n = 0; const J = new Interp();
  for (let i = 0; i < 40; i++) { const at = i * 33; clock = at + 120 + (i % 3 === 0 ? 350 : 0); J.push(at, { x: i }); }
  assert.ok(N.idelay > 450 && N.idelay <= 900, 'qua máy chủ theo đợt: ' + N.idelay);
  LAT.n = 0; Interp.now = null;
});

test('race.js: khách nhận lệnh đua muộn nửa ping → đếm ngược ngắn lại đúng ngần ấy', () => {
  const s = rd('src/sdk/race.js');
  assert.ok(s.includes('begin(m.id, m.seed, C.cleanCfg(m.c, DURS), Math.min(600, rt / 2))'));
  assert.ok(s.includes('Math.max(120, COUNT / 3 - late)'));
});

test('vào lại đúng ghế sau khi tải lại trang (lời chào cuối không kịp đi): khách chào → chủ phòng đang đấu gửi lại trận', () => {
  const duo = rd('games/lan-son/duo.js'), st = rd('games/san-trum/net2p.js'), tu = rd('games/bi-a/turns.js');
  assert.ok(duo.includes("netSend({ t: 'hi' })") && duo.includes("case 'hi': if (net.host && match && match.net && phase !== 'menu' && phase !== 'over') { netSend({ t: 'go', cfg: match.cfg, seed: match.seed }); net.needFull = true; }"), 'duo: hi → go + ảnh đầy đủ');
  assert.ok(duo.includes('match.seed === m.seed && phase !== \'over\''), 'duo: go trùng trận đang chơi bị bỏ qua');
  assert.ok(st.includes("else this.send0({ $: 'hi' });") && st.includes("case 'hi': if (this.host && this.phase === 'play' && this.lastGo) this.send0(this.lastGo); return;"), 'Stream: hi → go');
  assert.ok(st.includes("if (!this.host && !(this.phase === 'play' && (m.r | 0) === this.round)) this.begin(m);"), 'Stream: go trùng bị bỏ qua');
  assert.ok(tu.includes("if (t === 'hi') { if (NET.isHost && state !== 'ready' && state !== 'over') NET.send({ t: 'begin', k: netK, W: W, first: cur, g: snap(g) }); return; }"), 'turns.js: hi → begin');
});
