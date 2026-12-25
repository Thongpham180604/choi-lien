// Chiến Hồn online kiểu rollback (rollback.js): ảnh chụp tại chỗ, hai máy qua mạng giả (trễ + rung + gói chậm), đồng bộ tuyệt đối,
// KO chỉ khi đã chốt, tự sửa khi lệch, đồng hồ chung (không trôi), đạn mỗi viên một bộ "đã trúng".
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, fighter, rng, useSkill } from '../games/chien-hon/logic.js';
import { WEAPONS, SKILLS } from '../games/chien-hon/data.js';
import { NetRB, RB, snapSave, snapLoad, stateOut, stateHash } from '../games/chien-hon/rollback.js';

const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter((e) => e[1] !== undefined && e[1] !== null).sort((p, q) => (p[0] < q[0] ? -1 : 1))) : v));
function duel(w, s, seed) {
  const b = new Battle({ map: 'temple', rand: rng(seed || 1) });
  const A = b.add(fighter({ id: 'n0', team: 0, x: -260, face: 1, w: w[0], s: s[0], ctrl: 'human' })), B = b.add(fighter({ id: 'n1', team: 1, x: 260, face: -1, w: w[1], s: s[1], ctrl: 'human' }));
  for (const f of [A, B]) { f.lockOn = true; f.keepFace = true; }
  return { b, A, B };
}
// người chơi giả: giữ hướng / đỡ theo đợt, bấm đòn / chiêu / nhảy / lướt ngẫu nhiên
function bot(R) {
  const h = { mx: 0, blk: false, t: 0 };
  return (me, foe, dt) => {
    const i = me.in; h.t -= dt; if (h.t <= 0) { h.t = 0.1 + R() * 0.4; const o = foe.x - me.x; h.mx = R() < 0.6 ? Math.sign(o) : R() < 0.5 ? -Math.sign(o) : 0; h.blk = R() < 0.15; }
    i.mx = h.mx; i.block = h.blk; i.down = h.blk;
    if (R() < dt * 3.5) { const r = R(), pd = { mx: h.mx, up: false, crouch: false, block: false, down: false }; if (r < 0.4) { i.atk = true; i.lb = 'atk'; i.pd = pd; } else if (r < 0.6) { i.kick = true; i.lb = 'kick'; i.pd = pd; } else if (r < 0.7) i.jump = true; else if (r < 0.8) i.dodge = true; else if (r < 0.92) i.s[Math.floor(R() * 4)] = true; else i.hvy = true; }
  };
}
// hai máy: mỗi máy một Battle riêng, tin nhắn qua hàng đợi có trễ (giữ thứ tự như kênh tin cậy), đồng hồ giả
function pair(o) {
  const R = rng(o.seed || 3), q = []; let clock = 0;
  const ws = WEAPONS.filter((w) => !w.el).map((w) => w.id), ss = SKILLS.map((x) => x.id);
  const w = o.w || [ws[Math.floor(R() * ws.length)], ws[Math.floor(R() * ws.length)]], s = o.s || [0, 1].map(() => [0, 1, 2, 3].map(() => ss[Math.floor(R() * ss.length)]));
  const P = [0, 1].map((i) => {
    const d = duel(w, s); for (const f of d.b.f) { f.hp = f.maxHp = f.maxHp * (o.hpm || 1); }
    const me = i ? d.B : d.A, foe = i ? d.A : d.B, p = { ...d, me, foe, i, last: 0, bot: bot(rng(100 + i + (o.seed || 0))) };
    p.net = new NetRB((m) => { const late = o.loss && R() < o.loss ? 2 * o.lat + 200 : 0; let t = clock + o.lat + (R() * 2 - 1) * (o.jit || 0) + late; t = Math.max(t, p.last); p.last = t; q.push({ t, to: 1 - i, m: JSON.parse(JSON.stringify(m)) }); }, { host: i === 0, clock: () => clock, cpu: false });
    p.net.begin(d.b, me, foe, 11, 4242, o.d || 3);
    return p;
  });
  const run = (secs, each) => {
    const STEP = 1 / 120;
    for (let n = 0; n < secs * 120; n++) {
      clock += STEP * 1000; q.sort((a, c) => a.t - c.t); while (q.length && q[0].t <= clock) { const e = q.shift(); P[e.to].net.onMsg(e.m); }
      for (const p of P) { if (clock < (p.i ? o.off || 0 : 0)) continue; p.bot(p.me, p.foe, STEP); p.net.pre(); p.b.ev.length = 0; p.b.step(STEP); if (each) each(p); p.b.ev.length = 0; }
    }
  };
  return { P, run, get clock() { return clock; } };
}

test('ảnh chụp tại chỗ: lưu → chạy tiếp → khôi phục → chạy lại cho đúng y hệt (kể cả đạn, phân thân, việc hẹn giờ)', () => {
  const ws = ['sword', 'pistol', 'spear', 'fist'], R = rng(9);
  for (let k = 0; k < 4; k++) {
    const { b, A, B } = duel([ws[k], ws[(k + 1) % 4]], [SKILLS.slice(k * 7, k * 7 + 4).map((x) => x.id), SKILLS.slice(40 + k * 5, 44 + k * 5).map((x) => x.id)], 5 + k);
    const go = bot(rng(k + 1)), go2 = bot(rng(k + 50));
    for (let i = 0; i < 600; i++) { go(A, B, 1 / 120); go2(B, A, 1 / 120); b.step(1 / 120); b.ev.length = 0; }
    const S = snapSave(b), before = canon(stateOut(b)), inputs = [];
    for (let i = 0; i < 240; i++) { go(A, B, 1 / 120); go2(B, A, 1 / 120); inputs.push([JSON.stringify(A.in), JSON.stringify(B.in)]); b.step(1 / 120); b.ev.length = 0; }
    const after = canon(stateOut(b)), h1 = stateHash(b);
    snapLoad(b, S); assert.equal(canon(stateOut(b)), before, 'khôi phục đúng trạng thái đã lưu');
    for (let i = 0; i < 240; i++) { Object.assign(A.in, JSON.parse(inputs[i][0])); Object.assign(B.in, JSON.parse(inputs[i][1])); b.step(1 / 120); b.ev.length = 0; }
    assert.equal(canon(stateOut(b)), after, 'chạy lại cùng phím → cùng kết quả'); assert.equal(stateHash(b), h1);
    void R;
  }
});

test('rollback hai máy (ping 250 ms ± 100, 4 % gói chậm): luôn cùng trạng thái, KO cùng khung, đồng hồ không trôi', () => {
  for (const seed of [3, 8]) {
    const net = pair({ seed, lat: 125, jit: 50, loss: 0.04, hpm: 1.5, off: 60 });
    const seen = [false, false];
    net.run(45, (p) => { if (seen[p.i] && !p.b.over && p.net.ovF >= 0) assert.fail('KO đã hiện rồi lại mất'); if (p.b.over) seen[p.i] = true; });
    const [a, c] = net.P.map((p) => p.net);
    assert.equal(a.stats.desync + c.stats.desync, 0, 'không lệch');
    assert.ok(a.stats.hashOk > 100 && c.stats.hashOk > 100, 'đã so mã băm nhiều lần: ' + a.stats.hashOk);
    assert.ok(a.stats.rb > 10, 'có quay lại (đoán sai phím đối thủ) ' + a.stats.rb);
    assert.ok(Math.abs(a.F - 45 * 120) < 40 && Math.abs(c.F - (45 * 120 - 7)) < 40, 'chạy đúng nhịp thời gian thật: ' + a.F + ' / ' + c.F);
    if (a.ovF >= 0 || c.ovF >= 0) assert.equal(a.ovF, c.ovF, 'KO cùng một khung trên hai máy');
    // khung đã chốt chung: trạng thái giống hệt
    const s = [...a.myH.keys()].filter((k) => c.myH.has(k)); assert.ok(s.length > 20); for (const k of s) assert.equal(a.myH.get(k), c.myH.get(k));
  }
});

test('rollback: mạng nhanh (nối thẳng 10 ms) → gần như không phải quay lại; độ trễ phím tự chỉnh 1–3 khung', () => {
  const net = pair({ seed: 5, lat: 5, jit: 2, d: 1 }); net.run(20);
  const [a, c] = net.P.map((p) => p.net);
  assert.ok(a.stats.rbFrames + c.stats.rbFrames < 200, 'ít khung chạy lại: ' + (a.stats.rbFrames + c.stats.rbFrames));
  assert.equal(a.stats.desync + c.stats.desync, 0);
  assert.ok(a.D >= 1 && a.D <= 2, 'D = ' + a.D);
  const a0 = net.P[0].net; a0.cpf = 0.4; assert.equal(a0.maxRb, 25, 'máy yếu (0,4 ms/khung) → cửa sổ quay lại ngắn lại (≤ 10 ms mỗi lần)'); a0.cpf = 0.02; assert.equal(a0.maxRb, RB.MAXRB);
  const far = pair({ seed: 6, lat: 125, jit: 10, d: 1 }); far.run(12);
  assert.equal(far.P[0].net.D, RB.DMAX, 'ping cao → D tăng dần tới tối đa');
});

test('rollback: trạng thái bị lệch (giả lập) → phát hiện qua mã băm, chủ phòng gửi trạng thái thật, máy khách tự sửa', () => {
  const net = pair({ seed: 31, lat: 60, jit: 20, hpm: 3 });
  // máy khách tính sai đúng một khung (như sai số dấu phẩy động khác trình duyệt): mỗi lần chạy (kể cả chạy lại) khung K đều lệch
  const g = net.P[1].net, sim0 = g.sim.bind(g), K = 960; g.sim = (s, live, out) => { sim0(s, live, out); if (s === K) { g.b.f[0].hp -= 77; g.b.f[0].x += 13; } };
  net.run(18);
  const [a, c] = net.P.map((p) => p.net);
  assert.ok(a.stats.desync + c.stats.desync >= 1, 'đã phát hiện lệch'); assert.ok(c.stats.resync >= 1, 'đã nạp trạng thái của chủ phòng');
  const s = [...a.myH.keys()].filter((k) => c.myH.has(k)).slice(-10); assert.ok(s.length >= 5); for (const k of s) assert.equal(a.myH.get(k), c.myH.get(k), 'sau khi sửa: trùng khớp lại');
  assert.equal(Math.round(net.P[0].b.f[0].hp), Math.round(net.P[1].b.f[0].hp));
});

test('rollback: tin của hiệp sau tới sớm được giữ lại; phím mất (kênh gián đoạn) được gửi lại từ khung chưa báo nhận', () => {
  const net = pair({ seed: 12, lat: 40 });
  net.run(3);
  const g = net.P[1].net; const n = g.future.length; g.onMsg({ k: 'ri', r: 12, s: 0, f: [[0]], a: -1, t: 1 }); assert.equal(g.future.length, n + 1);
  // rớt hết tin 1,5 s (mất mạng) → phía kia chờ (không đoán quá RB.MAXRB khung), có lại thì đuổi kịp, vẫn đồng bộ
  const send0 = net.P[0].net.send; net.P[0].net.send = () => {}; net.run(1.5); net.P[0].net.send = send0;
  assert.ok(net.P[1].net.F - net.P[1].net.rc - 1 <= RB.MAXRB, 'không đoán quá cửa sổ');
  net.run(6);
  const [a, c] = net.P.map((p) => p.net); assert.equal(a.stats.desync + c.stats.desync, 0);
  assert.ok(Math.abs(a.F - c.F) < 30 && c.F - c.rc < 30, 'đã đuổi kịp: ' + a.F + ' / ' + c.F + ' rc ' + c.rc);
});

test('đạn của cùng một lần tung chiêu: mỗi viên một bộ "đã trúng" riêng (quay lại khung cũ không mang theo)', () => {
  const { b, A } = duel(['sword', 'sword'], [['fireball'], []]);
  const S = SKILLS.find((x) => x.p && x.p.n > 1 && x.t === 'proj'); if (!S) return;
  A.skills = [S.id]; A.en = 100; useSkill(b, A, S.id); for (let i = 0; i < 120 && b.p.length < 2; i++) { b.step(1 / 120); b.ev.length = 0; }
  if (b.p.length >= 2) assert.notEqual(b.p[0].hit, b.p[1].hit);
});
