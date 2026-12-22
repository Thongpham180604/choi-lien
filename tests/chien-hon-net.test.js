// Chiến Hồn online: mã hoá phím, hàng đợi phím, ảnh chụp võ sĩ (phần chênh), và một trận máy chủ + máy khách mô phỏng có độ trễ mạng
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, fighter, rng } from '../games/chien-hon/logic.js';
import { SKILLS, WEAPONS } from '../games/chien-hon/data.js';
import { encIn, decIn, mergeIn, hasEdge, rle, unrle, InQ, OutQ, readF, writeF, NetHost, NetGuest, cleanLoad, decay } from '../games/chien-hon/netsync.js';

const IN0 = () => ({ mx: 0, down: false, up: false, crouch: false, atk: false, atkH: false, kick: false, kickH: false, hvy: false, hvyH: false, jump: false, block: false, dodge: false, rage: false, step: 0, s: [false, false, false, false, false] });

test('phím: mã hoá ↔ giải mã giữ nguyên mọi trường', () => {
  const R = rng(5);
  for (let n = 0; n < 500; n++) {
    const a = IN0(); for (const k of ['down', 'up', 'crouch', 'block', 'atkH', 'kickH', 'hvyH', 'jump', 'atk', 'kick', 'hvy', 'dodge', 'rage']) a[k] = R() < 0.3;
    a.mx = Math.round((R() * 2 - 1) * 100) / 100; a.step = R() < 0.1 ? 1 : R() < 0.1 ? -1 : 0; for (let i = 0; i < 4; i++) a.s[i] = R() < 0.2;
    if (a.atk || a.kick) { a.lb = a.kick ? 'kick' : 'atk'; a.pd = { mx: a.mx, up: R() < 0.5, crouch: R() < 0.5, block: R() < 0.5, down: R() < 0.5 }; }
    const fr = JSON.parse(JSON.stringify(encIn(a))), b = decIn(fr, IN0());
    for (const k of ['down', 'up', 'crouch', 'block', 'atkH', 'kickH', 'hvyH', 'jump', 'atk', 'kick', 'hvy', 'dodge', 'rage', 'mx', 'step']) assert.equal(b[k], a[k], k);
    assert.deepEqual(b.s.slice(0, 4), a.s.slice(0, 4)); if (a.pd) { assert.deepEqual(b.pd, a.pd); assert.equal(b.lb, a.lb); }
    assert.equal(hasEdge(fr), !!(a.jump || a.atk || a.kick || a.hvy || a.dodge || a.rage || a.step || a.s.some(Boolean) || a.pd));
  }
});
test('phím: gộp khung giữ lần bấm, RLE khôi phục đúng', () => {
  const a = IN0(); a.atk = true; a.lb = 'atk'; a.pd = { mx: 1, up: false, crouch: false, block: false, down: false }; const b = IN0(); b.mx = -1; b.block = true;
  const m = decIn(mergeIn(encIn(a), encIn(b)), IN0()); assert.equal(m.atk, true); assert.equal(m.block, true); assert.equal(m.mx, -1); assert.equal(m.pd.mx, 1);
  const fr = [[1], [1], [1], [2, 50], [2, 50], [1 << 8, 0, 30], [3]]; assert.deepEqual(unrle(JSON.parse(JSON.stringify(rle(fr)))), fr);
});
test('hàng phím máy chủ: đúng thứ tự, bỏ trùng, không mất lần bấm; dồn ứ thì gộp để đuổi kịp', () => {
  const mkF = () => { const fr = []; for (let i = 0; i < 60; i++) { const a = IN0(); a.mx = i % 2 ? 1 : 0; a.atk = i % 10 === 0; fr.push(encIn(a)); } return fr; };
  for (const backlog of [false, true]) {
    const q = new InQ(); q.reset(1); const o = new OutQ(), frames = mkF(); let atk = 0, n = 0;
    const drain = (all) => { while (q.size > (all ? 0 : 2)) { const f = q.pop(); n++; if (f[0] & (1 << 8)) atk++; } };
    for (let i = 0; i < 60; i++) { o.add(frames[i]); if (i % 4 === 3) { const m = JSON.parse(JSON.stringify(o.take(1))); q.push(m.r, m.s, unrle(m.f)); if (i === 7) q.push(m.r, m.s, unrle(m.f)); if (!backlog) drain(); } }
    q.push(2, 999, [[1]]); // hiệp khác → bỏ
    drain(true); assert.equal(q.ack, 59);
    if (backlog) { assert.ok(atk >= 3 && n < 60, 'gộp khi dồn ứ: atk=' + atk + ' n=' + n); } else { assert.equal(atk, 6); assert.equal(n, 60); }
    const idle = q.pop(); assert.equal(idle[0] & ~0x7f, 0, 'thiếu phím: chỉ lặp phím giữ, không lặp lần bấm');
  }
});
test('ảnh chụp võ sĩ: ghi rồi đọc lại khớp', () => {
  const b = new Battle({ map: 'temple', rand: rng(2), noEnd: true });
  const A = b.add(fighter({ id: 'n0', team: 0, x: -100, w: 'spear', s: ['fire', 'blink'], ctrl: 'human' })), B = b.add(fighter({ id: 'n1', team: 1, x: 100, w: 'sword', ctrl: 'human' }));
  A.in.atk = true; for (let i = 0; i < 30; i++) b.step(1 / 120); A.in.mx = 1;
  const st = JSON.parse(JSON.stringify(readF(A, {}))); st.mv = A.mv ? ['jab', 'atk', 'n', A.mv.dur, A.mv.a0, A.mv.a1, A.mv.can, 0, 0, '', 0] : 0;
  const C = fighter({ id: 'n0', team: 0, x: 0, w: 'spear', s: ['fire', 'blink'], ctrl: 'human' }); writeF(C, st);
  const a = readF(A, {}), c = readF(C, {}); for (const k in a) assert.deepEqual(c[k], a[k], k);
});
test('dữ liệu trang bị nhận qua mạng được làm sạch', () => {
  const o = cleanLoad({ w: 'katana', s: ['fire', 'x', 1, 2, 3, 4, 5], gear: ['h1'], col: 'red;}', look: { skin: '#fff', 'a b': 'x', evil: { a: 1 }, hair: '<script>'.repeat(10) }, extra: 1 });
  assert.equal(o.s.length, 4); assert.equal(o.col, '#c9573b'); assert.equal(o.look.skin, '#fff'); assert.ok(!('a b' in o.look) && !('evil' in o.look) && !('hair' in o.look)); assert.ok(!('extra' in o));
});

// mô phỏng: máy chủ + máy khách, tin nhắn đi qua JSON với độ trễ; bot bấm phím ngẫu nhiên
function duel({ wa = 'sword', wb = 'spear', sa = ['fire', 'blink'], sb = ['ice', 'clone'], map = 'temple', lat = 80, jit = 15, sec = 25, seed = 3, every = 0 } = {}) {
  const R = rng(seed), STEP = 1 / 120;
  const mk = (b, i) => { const f = b.add(fighter({ id: 'n' + i, team: i, x: i ? 260 : -260, face: i ? -1 : 1, w: i ? wb : wa, s: i ? sb : sa, ctrl: 'human', en: 100 })); f.lockOn = true; return f; };
  const hb = new Battle({ map, rand: rng(1) }), gb = new Battle({ map, rand: rng(2) });
  const H0 = mk(hb, 0), H1 = mk(hb, 1), G0 = mk(gb, 0), G1 = mk(gb, 1);
  let now = 0, maxMsg = 0, projSeen = 0; const toG = [], toH = [], dl = () => now + (lat / 2 + R() * jit) / 1000;
  const host = new NetHost((m) => { const s = JSON.stringify(m); maxMsg = Math.max(maxMsg, s.length); toG.push([dl(), s]); });
  const guest = new NetGuest((m) => toH.push([dl(), JSON.stringify(m)]));
  host.begin(hb, H1, 1); guest.begin(gb, G1, 1);
  const bot = (f, o, st) => { const i = f.in; i.mx = 0; i.block = false; st.t -= STEP; if (st.t <= 0) { st.t = 0.15 + st.r() * 0.45; const a = st.r(); st.a = every ? (a < 0.5 ? 'walk' : 'skill') : a < 0.25 ? 'walk' : a < 0.35 ? 'back' : a < 0.5 ? 'block' : a < 0.75 ? 'atk' : a < 0.82 ? 'kick' : a < 0.87 ? 'hvy' : a < 0.91 ? 'jump' : a < 0.95 ? 'dodge' : 'skill'; st.go = 1; }
    const d = Math.sign(o.x - f.x) || 1; if (st.a === 'walk') i.mx = d; else if (st.a === 'back') i.mx = -d; else if (st.a === 'block') i.block = true;
    else if (st.go) { st.go = 0; if (st.a === 'skill') { i.s[Math.floor(st.r() * f.skills.length)] = true; f.en = 100; } else i[st.a] = true; } };
  const bh = { t: 0, r: rng(seed + 1) }, bg = { t: 0, r: rng(seed + 2) }, hx = new Map(), gx = new Map();
  for (let n = 0; n < sec * 120 && !hb.over; n++) {
    now += STEP;
    while (toH.length && toH[0][0] <= now) host.onInput(JSON.parse(toH.shift()[1]));
    while (toG.length && toG[0][0] <= now) guest.onSnap(JSON.parse(toG.shift()[1]), now);
    bot(H0, H1, bh); host.pre(); hb.step(STEP); host.post(); hx.set(host.q.ack, H1.x); hb.ev.length = 0;
    bot(G1, G0, bg); if (G1.en < 100 && every) G1.en = 100; guest.pre(); gb.step(STEP); guest.post(true); for (const f of gb.f) decay(f, STEP); gx.set(guest.cur, G1.x + (G1.nox || 0)); gb.ev.length = 0;
    if (gb.p.length) projSeen++;
    for (const f of gb.f) assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.hp), 'NaN ' + f.id);
  }
  const own = []; for (const [k, v] of hx) if (gx.has(k)) own.push(Math.abs(gx.get(k) - v)); own.sort((a, b) => a - b);
  return { host, guest, hb, gb, H0, H1, G0, G1, own, maxMsg, projSeen };
}
test('trận online mô phỏng (80 ms): khách dự đoán sát máy chủ, đối thủ khớp, kết thúc như nhau', () => {
  const r = duel({});
  assert.ok(r.hb.over || r.hb.t > 20, 'trận chạy');
  assert.ok(r.guest.stats.snaps > 200, 'nhận ảnh chụp');
  const p50 = r.own[r.own.length >> 1], p90 = r.own[Math.floor(r.own.length * 0.9)];
  assert.ok(p50 < 12 && p90 < 60, 'lệch dự đoán p50=' + p50 + ' p90=' + p90);
  assert.ok(Math.abs(r.G0.x - r.H0.x) < 120, 'đối thủ trên máy khách gần máy chủ');
  assert.ok(Math.abs(r.G1.hp - r.H1.hp) < 120 && Math.abs(r.G0.hp - r.H0.hp) < 120, 'máu khớp');
  assert.ok(r.maxMsg < 16000, 'tin nhắn < 16 KB: ' + r.maxMsg);
});
test('online mô phỏng: mọi chiêu (đạn, phân thân, tường, lướt…) chạy được, không lỗi', () => {
  const ids = SKILLS.map((s) => s.id); let proj = 0;
  for (let i = 0; i < ids.length; i += 4) {
    const r = duel({ sa: ids.slice(i, i + 2), sb: ids.slice(i + 2, i + 4).length ? ids.slice(i + 2, i + 4) : ['fire'], wa: WEAPONS[i % WEAPONS.length].id, wb: WEAPONS[(i * 7 + 3) % WEAPONS.length].id, sec: 3, every: 1, seed: i, map: i % 3 ? 'temple' : 'void' });
    proj += r.projSeen; assert.ok(r.maxMsg < 16000, 'tin nhắn ' + r.maxMsg);
  }
  assert.ok(proj > 100, 'máy khách thấy đạn/chiêu của máy chủ');
});
test('online mô phỏng: mạng 150 ms rung 60 ms, bản đồ có mối nguy', () => {
  for (const map of ['volcano', 'storm', 'sakura', 'snow']) { const r = duel({ map, lat: 150, jit: 60, sec: 12, seed: 9 }); const p50 = r.own[r.own.length >> 1]; assert.ok(p50 < 25, map + ' p50=' + p50); }
});
test('online mô phỏng (đợt 24): chiêu cơ chế mới + vũ khí đặc tính đồng bộ, hiệu ứng trạng thái tới máy khách, không lỗi', async () => {
  const { XS, XW } = await import('../games/chien-hon/xdata.js');
  const xs = XS.map((s) => s.id); let proj = 0;
  for (let i = 0; i < xs.length; i += 4) {
    const r = duel({ sa: xs.slice(i, i + 2), sb: xs.slice(i + 2, i + 4), wa: XW[i % XW.length][0], wb: XW[(i * 3 + 5) % XW.length][0], sec: 4, every: 1, seed: 40 + i, map: i % 8 ? 'temple' : 'void' });
    proj += r.projSeen; assert.ok(r.maxMsg < 16000, 'tin nhắn ' + r.maxMsg);
    for (const f of r.gb.f) assert.ok(Number.isFinite(f.hp) && Number.isFinite(f.x), 'NaN ' + f.id);
  }
  assert.ok(proj > 50, 'máy khách thấy bẫy/triệu hồi/đạn mới: ' + proj);
  for (const [w] of XW) { const r = duel({ wa: w, wb: XW[(XW.findIndex((x) => x[0] === w) + 7) % XW.length][0], sa: [], sb: [], sec: 3, seed: 7 }); assert.ok(r.hb.t > 2, w); }
  // trạng thái mới (nguyền, phong ấn, chảy máu…) nằm trong ảnh chụp võ sĩ và ghi lại đúng
  const b = new Battle({ map: 'temple', rand: rng(3), noEnd: true }), A = b.add(fighter({ id: 'n0', team: 0, x: 0, w: 'twindag', s: ['bloodhex'], ctrl: 'human' }));
  Object.assign(A.fx, { curse: 4, seal: 2, bleed: 2, bst: 3, sunder: 3, sst: 2, parry: 0.4, pmode: 1, haste: 5, iron: 3, drain: 6, dpct: 28 }); A.xleap = 1; A.lx0 = -10; A.lx1 = 200; A.lt0 = 1; A.ldur = 0.5;
  const st = JSON.parse(JSON.stringify(readF(A, {}))), C = fighter({ id: 'n0', team: 0, x: 0, w: 'twindag', s: ['bloodhex'], ctrl: 'human' }); writeF(C, st);
  for (const k of ['curse', 'seal', 'bleed', 'bst', 'sunder', 'sst', 'parry', 'pmode', 'haste', 'iron', 'drain', 'dpct']) assert.equal(C.fx[k], A.fx[k], k);
  for (const k of ['xleap', 'lx0', 'lx1', 'lt0', 'ldur']) assert.equal(C[k], A[k], k);
});
