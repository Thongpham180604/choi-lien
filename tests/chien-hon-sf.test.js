// Chiến Hồn – lõi đối kháng kiểu Shadow Fight: phím đá, đòn theo hướng theo nhóm vũ khí, tầm đòn cao/giữa/thấp, ném, dậy lăn
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, fighter, rng, hit, canAct, isLow, RUN } from '../games/chien-hon/logic.js';
import { MOVES, WEAPON, moveSet } from '../games/chien-hon/data.js';

const DT = 1 / 120;
function arena(w, ex = 300, ew = 'sword') {
  const b = new Battle({ map: 'temple', rand: rng(7), noEnd: true });
  const p = b.add(fighter({ team: 0, x: 0, face: 1, w, ctrl: 'human' })), e = b.add(fighter({ team: 1, x: ex, face: -1, w: ew, ctrl: 'human' }));
  return { b, p, e };
}
// nhấn một phím với hướng giữ, chạy 1 khung, trả về id đòn
function press(w, btn, dir, ex) {
  const { b, p } = arena(w, ex); const I = p.in;
  if (dir === 'air') { p.ground = false; p.y = -220; p.st = 'air'; p.t = 0.4; p.vy = 0; }
  if (dir === 'run') { p.st = 'run'; p.runT = 0.5; p.vx = RUN; I.mx = 1; }
  if (dir === 'fwd') I.mx = 1; if (dir === 'back') I.mx = -1; if (dir === 'down') I.crouch = true; if (dir === 'up') I.up = true;
  I[btn] = true; b.step(DT); return { id: p.mv && p.mv.id, p, b };
}
const CLS = { fist: 'fist', dagger: 'dagger', katana: 'katana', spear: 'spear', hammer: 'heavy', sshield: 'shield', whip: 'whip', sword: 'katana' };

test('mỗi hướng + phím ra đúng đòn cho từng nhóm vũ khí', () => {
  for (const w in CLS) {
    const S = moveSet(WEAPON[w]); assert.equal(S.cls, CLS[w], w);
    assert.equal(press(w, 'atk', 'n').id, WEAPON[w].chain[0], w + ' đứng yên');
    for (const d of ['fwd', 'back', 'down', 'up', 'air', 'run']) {
      assert.equal(press(w, 'atk', d).id, S.atk[d], w + ' đánh ' + d);
      assert.equal(press(w, 'kick', d).id, S.kick[d], w + ' đá ' + d);
    }
    assert.equal(press(w, 'kick', 'n').id, S.kick.n[0], w + ' đá đứng yên');
    for (const id of [...Object.values(S.atk), ...Object.values(S.kick).flat()]) if (id) assert.ok(MOVES[id] && MOVES[id].lvl, id);
  }
  // các nhóm khác nhau thật sự (đòn tới / ngồi khác nhau)
  const f = new Set(Object.values(CLS).map((c) => { const w = Object.keys(CLS).find((k) => CLS[k] === c); const S = moveSet(WEAPON[w]); return S.atk.fwd + S.atk.down + S.kick.n.join(); }));
  assert.ok(f.size >= 6, 'bộ đòn riêng theo nhóm: ' + f.size);
  // lùi + đánh vẫn quay mặt về đối thủ (không quay lưng)
  const r = press('sword', 'atk', 'back'); assert.equal(r.p.face, 1);
  // súng: đánh = bắn, đá = đòn chân
  const g = press('pistol', 'kick', 'n'); assert.equal(g.id, 'fKick');
  // nhảy + đánh gần như cùng lúc (giữ lên) = đòn hất lên
  { const { b, p } = arena('sword'); p.in.jump = true; p.in.up = true; b.step(DT); assert.equal(p.st, 'air'); p.in.atk = true; p.in.up = true; b.step(DT); assert.equal(p.mv.id, 'rise'); }
});

test('chuỗi đánh-đánh-đá ra đòn kết; bấm loạn không nhanh hơn', () => {
  const { b, p } = arena('sword', 60); const seq = []; let last = null;
  const order = ['atk', 'atk', 'kick'];
  for (let i = 0, k = 0; i < 360 && k < 3; i++) { if (canAct(p) && p.st !== 'block') { p.in[order[k]] = true; k++; } b.step(DT); b.ev.length = 0; if (p.mv && p.mv !== last) { last = p.mv; seq.push(p.mv.id); } p.in.mx = 0; }
  assert.deepEqual(seq, ['slash', 'slash2', 'heelFin']);
  const count = (gap, btn) => { const { b, p } = arena('katana', 2000); const s = new Set(); for (let i = 0; i < 240; i++) { if (i % gap === 0) p.in[btn] = true; b.step(DT); b.ev.length = 0; if (p.mv) s.add(p.mv); } return s.size; };
  for (const btn of ['atk', 'kick']) assert.equal(count(1, btn), count(8, btn), btn + ': bấm mỗi khung = bấm mỗi 8 khung');
});

test('tầm đòn: đứng đỡ chặn cao/giữa, không chặn thấp; ngồi đỡ chặn thấp/giữa, không chặn đòn bổ (oh)', () => {
  const R = (crouch, o) => { const { b, p, e } = arena('sword', 60); e.st = 'block'; e.t = 0.5; e.crouch = crouch; e.face = -1; b.hitstop = 0; return hit(b, p, e, { dmg: 40, kb: [100, 0], melee: true, from: p.x, ...o }); };
  assert.equal(R(false, { lvl: 'high' }), 'block'); assert.equal(R(false, { lvl: 'mid' }), 'block'); assert.equal(R(false, { lvl: 'mid', oh: 1 }), 'block'); assert.equal(R(false, { lvl: 'low' }), true);
  assert.equal(R(true, { lvl: 'low' }), 'block'); assert.equal(R(true, { lvl: 'mid' }), 'block'); assert.equal(R(true, { lvl: 'mid', oh: 1 }), true);
  assert.equal(R(false, {}), 'block'); assert.equal(R(true, {}), 'block'); // chiêu / đạn không có tầm: đỡ kiểu nào cũng được
  // đỡ hoàn hảo cũng phải đúng tầm
  { const { b, p, e } = arena('sword', 60); e.st = 'block'; e.t = 0.05; assert.equal(hit(b, p, e, { dmg: 40, kb: [100, 0], melee: true, from: p.x, lvl: 'mid' }), 'parry'); }
  { const { b, p, e } = arena('sword', 60); e.st = 'block'; e.t = 0.05; assert.equal(hit(b, p, e, { dmg: 40, kb: [100, 0], melee: true, from: p.x, lvl: 'low' }), true); }
});

test('ngồi né đòn cao (đá vòng cầu lướt qua đầu), đòn giữa/thấp vẫn trúng; đòn thấp phá thế đứng đỡ', () => {
  const run = (btn, crouch, block, dir) => { const { b, p, e } = arena('fist', 75); const h0 = e.hp;
    for (let i = 0; i < 100; i++) { e.in.crouch = crouch; e.in.block = block; if (i === 3) { p.in[btn] = true; if (dir === 'down') p.in.crouch = true; } else p.in.crouch = false; b.step(DT); b.ev.length = 0; }
    return { dmg: h0 - e.hp, low: isLow(e) }; };
  // fist: đá 2 lần → đòn thứ 2 rhKick (cao); dùng thẳng đòn cao qua dmv không được với người, nên kiểm tra bằng chuỗi đá
  const one = (crouch, kc) => { const { b, p, e } = arena('fist', 75); let hits = 0, id = null; p.kc = kc; p.chainT = kc ? 0.3 : 0;
    for (let i = 0; i < 100; i++) { e.in.crouch = crouch; if (i === 4) p.in.kick = true; const h = e.hp; b.step(DT); for (const ev of b.ev) if (ev.k === 'swing' && ev.f === p.id) id = ev.mv; if (e.hp < h) hits++; b.ev.length = 0; }
    return { id, hits }; };
  assert.deepEqual(one(false, 1), { id: 'rhKick', hits: 1 }, 'đứng: đá vòng cầu (cao) trúng');
  assert.deepEqual(one(true, 1), { id: 'rhKick', hits: 0 }, 'ngồi: đá vòng cầu lướt qua đầu');
  assert.deepEqual(one(true, 0), { id: 'fKick', hits: 1 }, 'ngồi: đá thẳng (giữa) vẫn trúng');
  assert.ok(run('atk', true, false, 'down').dmg > 0, 'đòn thấp trúng người ngồi');
  assert.ok(run('atk', false, true, 'down').dmg > 0, 'đòn thấp trúng người đứng đỡ');
  assert.ok(run('atk', true, true, 'down').dmg < 25, 'ngồi đỡ chặn đòn thấp (chỉ trầy)');
  assert.equal(run('atk', true, false).low, true);
});

test('ném: tới sát + đánh → quật ngã (không đỡ được); hụt khi địch đang ra đòn', () => {
  { const { b, p, e } = arena('sword', 40); e.in.block = true; b.step(DT); assert.equal(e.st, 'block'); const h0 = e.hp; p.in.mx = 1; p.in.atk = true;
    for (let i = 0; i < 90; i++) { e.in.block = true; b.step(DT); if (i === 0) assert.equal(p.mv.id, 'throw'); p.in.mx = 0; }
    assert.ok(e.hp < h0 && p.throws === 1, 'ném trúng người đang đỡ'); }
  { const { b, p, e } = arena('sword', 40); e.in.atk = true; b.step(DT); assert.equal(e.st, 'atk'); p.in.mx = 1; p.in.atk = true; b.step(DT); assert.equal(p.mv.id, 'grabMiss'); }
  { const { b, p, e } = arena('sword', 200); p.in.mx = 1; p.in.atk = true; b.step(DT); assert.equal(p.mv.id, 'stepCut', 'xa thì là đòn tới'); }
});

test('nằm đất: lăn dậy bất tử hoặc bật dậy nhanh', () => {
  const { b, p } = arena('sword', 600); p.st = 'down'; p.t = 0.3; p.in.dodge = true; b.step(DT); assert.equal(p.st, 'dodge'); assert.ok(p.inv > 0.35 && p.wakeRoll);
  const B = arena('sword', 600); B.p.st = 'down'; B.p.t = 0.3; B.p.in.jump = true; B.b.step(DT); assert.equal(B.p.st, 'getup'); assert.ok(B.p.inv > 0.3);
  // máy vẫn đánh được (không dùng phím đá) – trận đến cuối, có sát thương
  const C = arena('sword', 200); C.p.ctrl = 'ai'; C.e.ctrl = 'ai'; C.b.noEnd = false; for (let i = 0; i < 120 * 60 && !C.b.over; i++) { C.b.step(DT); C.b.ev.length = 0; }
  assert.ok(C.p.dealt > 0 && C.e.dealt > 0);
});
