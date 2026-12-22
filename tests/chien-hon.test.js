import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, Battle, fighter, rng, useSkill, hit } from '../games/chien-hon/logic.js';
import { WEAPONS, SKILLS, ARMORS, MAPS, REGIONS, BEASTS, CAMPAIGN, SKILL, WEAPON, gearStats } from '../games/chien-hon/data.js';

test('dữ liệu đầy đủ, id không trùng, tham chiếu hợp lệ', () => {
  assert.ok(WEAPONS.length >= 45 && SKILLS.length >= 45 && ARMORS.length >= 25 && MAPS.length >= 8);
  for (const L of [WEAPONS, SKILLS, ARMORS]) assert.equal(new Set(L.map((x) => x.id)).size, L.length);
  for (const r of REGIONS) { for (const m of r.mob) { if (m[0] !== 'bandit') assert.ok(BEASTS[m[0]], m[0]); else assert.ok(WEAPON[m[1]], m[1]); for (const s of m[2] || []) assert.ok(SKILL[s], s); } assert.ok(WEAPON[r.boss[1]]); for (const s of r.boss[2]) assert.ok(SKILL[s], s); }
  for (const c of CAMPAIGN) for (const e of c.fights) { assert.ok(WEAPON[e.w], e.w); for (const s of e.s) assert.ok(SKILL[s], s); }
});
test('mọi vũ khí đánh được trận đến cuối, không NaN', () => {
  for (const w of WEAPONS) { const r = simulate({ wa: w.id, wb: 'sword', seed: 3, limit: 120 }); assert.ok(r.b.over || r.t >= 119, w.id); const d = r.A.dealt > 0 ? r.A.dealt : simulate({ wa: w.id, wb: 'sword', seed: 4, limit: 120 }).A.dealt; assert.ok(d > 0, w.id + ' gây sát thương'); }
});
test('mọi chiêu dùng được và có hiệu ứng', () => {
  for (const s of SKILLS) {
    const b = new Battle({ map: 'temple', rand: rng(4), noEnd: true });
    const A = b.add(fighter({ team: 0, x: -200, w: 'sword', s: [s.id], ctrl: 'human', en: 100 })), B = b.add(fighter({ team: 1, x: 40, w: 'sword', ctrl: 'human' }));
    A.face = 1; assert.ok(useSkill(b, A, s.id, B), s.id);
    let fx = 0; for (let i = 0; i < 360; i++) { b.step(1 / 120); const x = A.fx; if (x.shield || x.heal || x.aura || x.gold || x.titan || x.sub || x.parry || x.drain || x.haste || x.iron || b.p.some((p) => p.xk && p.owner === A)) fx = 1; }
    const changed = B.hp < B.maxHp || fx || b.f.length > 2 || b.walls.length || A.x !== -200;
    assert.ok(changed, s.id + ' không có tác dụng'); assert.ok(isFinite(B.hp) && isFinite(A.x));
  }
});
test('máy cấp cao thắng máy cấp thấp đa số', () => {
  let w = 0; for (let s = 1; s <= 16; s++) if (simulate({ wa: 'sword', wb: 'sword', la: 2, lb: 9, seed: s }).winner === 1) w++;
  assert.ok(w >= 12, 'cấp 9 thắng ' + w + '/16');
});
test('giáp cộng chỉ số và quái thú đánh được', () => {
  const g = gearStats(['b4', 'h4']); assert.ok(g.hp > 0 && g.def > 0);
  for (const sp in BEASTS) { const r = simulate({ wa: 'sword', beastB: sp, seed: 2, limit: 90 }); assert.ok(r.B.dealt > 0 || r.t < 20, sp); }
});
test('né hoàn hảo: chậm thời gian, đòn kế mạnh hơn; Nộ Hồn thoát khựng và hất lùi', () => {
  const b = new Battle({ map: 'temple' }); const p = b.add(fighter({ team: 0, x: 0, face: 1, w: 'sword', s: [], ctrl: 'human' })), e = b.add(fighter({ team: 1, x: 100, face: -1, w: 'sword', s: [] }));
  p.st = 'dodge'; p.t = 0.05; p.inv = 0.2; assert.equal(hit(b, e, p, { dmg: 50, kb: [100, 0], melee: 1 }), false); assert.ok(p.fx.focus > 0 && b.slow > 0 && p.pdodges === 1);
  p.st = 'idle'; p.inv = 0; b.hitstop = 0; const h0 = e.hp; hit(b, p, e, { dmg: 50, kb: [100, 0], melee: 1 }); assert.equal(h0 - e.hp, 70);
  b.hitstop = 0; p.st = 'hit'; p.stun = 1; p.rage = 100; p.in.rage = true; for (let i = 0; i < 3; i++) b.step(1 / 120);
  assert.ok(p.fx.rage > 7 && p.st !== 'hit' && Math.abs(e.vx) > 300 && p.rage === 0);
});
