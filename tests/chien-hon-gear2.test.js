// Chiến Hồn – đợt 29: giáp 6 ô + bộ giáp + nội tại, đồ rèn Thần thoại / thức tỉnh / phù phép, vũ khí nội tại, nâng cấp save cũ, cân bằng (mô phỏng máy đấu máy)
// và nội dung không nhắc tới tác phẩm / nhân vật của nơi khác.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const store = {};
// save cũ (lược đồ 2): đồ rèn chưa có aw/en, bộ đồ mang 2 món cùng ô, một món "độ hiếm" của bản mới hơn (r 9)
store.save = JSON.stringify({ v: 1, sv: 2, gold: 900, owned: { w: ['sword', 'katana'], s: ['beam'], a: ['b1', 'h1', 'h2', 'b7'] },
  loadP: { w: 'katana', s: ['beam'], gear: ['h1', 'b1', 'h2'], col: '#fff', look: { skin: '#d6a57e', hair: 'topknot', hairC: '#111' } },
  gear: { inv: [{ u: 'g1', s: 'wpn', b: 'katana', r: 4, t: 5, lv: 12, af: [['cr', 3]], set: 'loi', lk: 1, sp: 40 }, { u: 'g2', s: 'body', b: 'b7', r: 9, t: 9, lv: 99, af: [], set: null, lk: 0, sp: 0 }],
    eq: { wpn: 'g1', body: 'g2' }, sh: 50, n: 3, st: { got: 2 } } });
globalThis.window = { Hub: { get: (k, d) => (k in store ? JSON.parse(store[k]) : d), set: (k, v) => { store[k] = JSON.stringify(v); return true; }, t: (vi) => vi, lang: () => 'vi', toast: () => {}, unlock: () => {} } };

const ST = await import('../games/chien-hon/state.js');
const G = await import('../games/chien-hon/gear.js');
const D = await import('../games/chien-hon/data.js');
const LG = await import('../games/chien-hon/logic.js');
let seed = 11; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test('save cũ lên lược đồ 3: giữ dữ liệu, mỗi ô giáp một món, đồ rèn có aw/en, độ hiếm lạ bị kẹp về Thần thoại', () => {
  const S = ST.S; assert.equal(S.sv, ST.SCHEMA); assert.ok(ST.SCHEMA >= 3); assert.equal(S.gold, 900);
  assert.deepEqual(S.loadP.gear, ['b1', 'h2'], 'mũ mặc sau cùng (h2) được giữ, mỗi ô một món');
  assert.ok(store.save_bak2, 'sao lưu trước khi nâng lược đồ');
  const g = G.GS(), w = G.byU('g1'), b = G.byU('g2');
  assert.equal(w.aw, 0); assert.equal(w.en, null); assert.equal(w.lk, 1); assert.equal(w.r, 4); assert.equal(w.lv, 12);
  assert.equal(b.r, G.RMAX); assert.equal(b.lv, G.RARS[G.RMAX].max); assert.equal(g.eq.wpn, 'g1');
  // lưu rồi nạp lại không mất gì
  const again = ST.migrate(JSON.parse(JSON.stringify(S))); assert.deepEqual(again.loadP.gear, S.loadP.gear); assert.equal(again.sv, ST.SCHEMA);
});

test('giáp: 6 ô, mỗi ô đủ bậc 0–7; mọi món có dữ liệu vẽ (mat, c, c2, trim; set)', () => {
  assert.deepEqual(D.SLOTS.map((x) => x[0]), ['head', 'body', 'hands', 'feet', 'back', 'charm']);
  for (const [sl] of D.SLOTS) { const rs = new Set(D.ARMORS.filter((a) => a.slot === sl).map((a) => a.r)); for (let r = 0; r <= 7; r++) assert.ok(rs.has(r), sl + ' bậc ' + r); }
  assert.ok(D.ARMORS.filter((a) => a.set).length >= D.ARMORS.length - 2, 'gần như mọi món thuộc một bộ');
  for (const a of D.ARMORS) { if (a.set) assert.ok(D.ASET[a.set] && a.look.set === a.set, 'bộ của ' + a.id); const L = a.look; for (const k of ['t', 'c', 'c2', 'trim', 'mat']) assert.ok(L[k] || a.slot === 'charm' && k === 't', a.id + '.' + k);
    for (const k in a.st) assert.ok(Number.isFinite(a.st[k]) && G.STAT[k], a.id + ' ' + k); assert.ok(a.price > 0); }
  for (const X of D.ASETS) { const sl = X.p.map((id) => D.ARMOR[id].slot); assert.equal(new Set(sl).size, sl.length, X.id + ': mỗi ô một món'); assert.ok(X.p.length >= 5);
    assert.ok(D.PASSIVES[X.pas], X.id + ' nội tại'); assert.deepEqual(X.b.map((b) => b[0]), [2, 3, 5]); for (const k of ['mat', 'c', 'c2', 'trim']) assert.ok(X[k]); }
  assert.ok(D.ASETS.filter((x) => x.myth).length >= 2, 'có bộ thần thoại');
});

test('thưởng bộ: 2/3/5 món, nội tại khi đủ 5 món, món trùng ô không tính, chỉ số bị kẹp trần', () => {
  const V = D.ASET.void; assert.deepEqual(D.asetBonus(V.p.slice(0, 1)).st, {});
  assert.deepEqual(D.asetBonus(V.p.slice(0, 2)).st, V.b[0][1]); assert.equal(D.asetBonus(V.p.slice(0, 4)).pas.length, 0); assert.deepEqual(D.asetBonus(V.p).pas, ['phase']);
  assert.deepEqual(D.asetCounts(['h7', 'hD', 'b7']), { void: 2 }, 'hai mũ: chỉ mũ đầu tính');
  const all = D.gearStats(D.ASET.dragon.p); for (const k in D.GCAP) assert.ok(all[k] <= D.GCAP[k]); assert.deepEqual(all.pas, ['wrath']); assert.ok(!Object.keys(all).includes('pas'));
  const f = LG.fighter({ w: 'sword', gear: D.ASET.star.p }); assert.deepEqual(f.pas, ['starfall']);
  const g = LG.fighter({ w: 'frostbrand', gear: [] }); assert.deepEqual(g.pas, ['frostbite'], 'vũ khí có nội tại riêng');
});

test('đồ rèn: Thần thoại hiếm và chỉ rơi ở bậc 6+, thăng phẩm lên Thần thoại, thức tỉnh 3 bậc, phù phép đổi sang bản hệ trong trận', () => {
  let my = 0, low = 0; for (let i = 0; i < 6000; i++) { const it = G.makeItem({ t: 9, luck: 0.3 }, R); if (it.r === 5) my++; if (G.makeItem({ t: 3, luck: 2 }, R).r === 5) low++; assert.ok(it.af.length === G.RARS[it.r].aff); }
  assert.ok(my > 0 && my < 60, 'Thần thoại hiếm: ' + my); assert.equal(low, 0);
  const S = ST.S, g = G.GS(); S.gold = 1e7; g.sh = 1e6;
  const it = G.gain(G.makeItem({ t: 8, min: 4, max: 4, slot: 'wpn' }, R)); while (G.upgrade(it.u)); assert.equal(it.lv, 12);
  const pv = G.preview(it, 'asc'); assert.ok(pv.next && pv.pNext > pv.pNow, 'xem trước thăng phẩm');
  assert.ok(G.ascend(it.u, R)); assert.equal(it.r, 5); assert.equal(it.af.length, 5); assert.ok(!G.ascend(it.u, R), 'không quá Thần thoại');
  assert.ok(!G.canAwaken(it)); while (G.upgrade(it.u)); assert.equal(it.lv, 15); assert.ok(G.canAwaken(it));
  const p0 = G.itemPower(it); for (let i = 0; i < 3; i++) assert.ok(G.awaken(it.u)); assert.ok(!G.awaken(it.u)); assert.equal(it.aw, 3); assert.ok(G.itemPower(it) > p0);
  assert.equal(G.awPas(it), D.GROUP_PAS[D.WEAPON[it.b].g]);
  assert.ok(!G.enchant(it.u, 'khong-co')); assert.ok(G.enchant(it.u, 'hoa')); assert.equal(it.en, 'hoa');
  G.equip(it.u); const L = ST.validLoad(S.loadP, true), tot = G.gearTotal(L); assert.equal(tot.ench, 'hoa'); assert.ok(tot.pas.includes(G.awPas(it))); assert.ok(tot.vis && tot.vis.aw === 3 && tot.vis.myth === 1);
  const spec = ST.playerSpec(L, { progress: true, gear: true }), f = LG.fighter(spec); assert.equal(f.w.id, it.b + '_hoa'); assert.ok(f.pas.includes(G.awPas(it))); assert.ok(f.gvis);
  const lk = G.itemLook(it); assert.equal(lk.rc, G.RARS[5].c); assert.equal(lk.glow, 1); assert.equal(lk.ec, D.ELEM.hoa.c);
  assert.ok(G.enchant(it.u, null)); assert.equal(it.en, null);
  // phân giải món Thần thoại cho nhiều hồn thạch hơn Huyền thoại
  assert.ok(G.salvVal({ r: 5, sp: 0 }).sh > G.salvVal({ r: 4, sp: 0 }).sh);
});

test('thông thạo 5 sao mở nội tại nhóm vũ khí', () => {
  const S = ST.S; S.wm.spear = 0; assert.deepEqual(ST.mPas('spear'), []); S.wm.spear = 100; assert.deepEqual(ST.mPas('spear'), ['momentum']);
  const L = { ...ST.validLoad(S.loadP, false), w: 'spear' }; assert.deepEqual(ST.playerSpec(L, { progress: true }).pas, ['momentum']); assert.deepEqual(ST.playerSpec(L, { progress: false }).pas, []);
});

test('nội tại trong trận: Kiên Cường hồi máu một lần, Hư Hoá né đòn, Dư Ảnh đánh thêm, Tĩnh Điện tăng sát thương nhát thứ 5', () => {
  const b = new LG.Battle({ map: 'temple', rand: R, mode: 'solo' }), a = b.add(LG.fighter({ team: 0, x: 0, w: 'sword' })), d = b.add(LG.fighter({ team: 1, x: 60, w: 'sword', gear: D.ASET.dojo.p }));
  assert.deepEqual(d.pas, ['grit']); d.hp = d.maxHp * 0.32; LG.hit(b, a, d, { dmg: 40, kb: [0, 0], melee: true, unblock: true, from: a.x }); assert.ok(d.hp > d.maxHp * 0.3, 'hồi 8%');
  const h1 = d.hp; d.hp = d.maxHp * 0.31; LG.hit(b, a, d, { dmg: 40, kb: [0, 0], melee: true, unblock: true, from: a.x }); assert.ok(d.hp < d.maxHp * 0.31, 'chỉ một lần'); assert.ok(h1 > 0);
  d.hp = d.maxHp; d.inv = 0; LG.hit(b, a, d, { dmg: 10, kb: [0, 0], melee: true, unblock: true, from: a.x }); d.hp = d.maxHp * 0.31; LG.hit(b, a, d, { dmg: 40, kb: [0, 0], melee: true, unblock: true, from: a.x }); assert.ok(d.hp > d.maxHp * 0.3, 'hiệp mới: dùng lại được');
  const v = b.add(LG.fighter({ team: 1, x: 60, w: 'sword', gear: D.ASET.void.p })); let miss = 0; for (let i = 0; i < 400; i++) { b.t += 5; v.inv = 0; v.hp = v.maxHp; if (LG.hit(b, a, v, { dmg: 10, kb: [0, 0], melee: true, unblock: true, from: a.x }) === false) miss++; } assert.ok(miss > 10 && miss < 80, 'Hư Hoá ~9%: ' + miss);
  const e = b.add(LG.fighter({ team: 0, x: 0, w: 'echoblade' })), t = b.add(LG.fighter({ team: 1, x: 60, w: 'sword', hp: 50 })); b.later.length = 0;
  for (let i = 0; i < 4; i++) { t.inv = 0; LG.hit(b, e, t, { dmg: 10, kb: [0, 0], melee: true, unblock: true, from: e.x }); } assert.equal(b.later.length, 1, 'nhát thứ 4: bóng ảnh đánh thêm');
  const s = b.add(LG.fighter({ team: 0, x: 0, w: 'stormknuckle' })), u = b.add(LG.fighter({ team: 1, x: 60, w: 'sword', hp: 50 })), got = [];
  for (let i = 0; i < 5; i++) { u.inv = 0; const h = u.hp; LG.hit(b, s, u, { dmg: 20, kb: [0, 0], melee: true, unblock: true, from: s.x }); got.push(h - u.hp); } assert.ok(got[4] > got[3] * 1.3, 'nhát thứ 5 mạnh hơn: ' + got);
});

// ---------- cân bằng: máy đấu máy cấp 6, đổi bên mỗi trận (dải rộng để chịu được nhiễu của số trận nhỏ) ----------
const duel = (A, B, n) => { let w = 0; for (let i = 0; i < n; i++) { const sw = i % 2, P = sw ? B : A, Q = sw ? A : B, sk = [['beam', 'orb', 'blink'], ['fire', 'blink', 'shield']][(i >> 1) % 2];
  const r = LG.simulate({ seed: 700 + i * 17, wa: P.w || 'sword', sa: sk, la: 6, wb: Q.w || 'sword', sb: sk, lb: 6, ga: P.gear, gb: Q.gear, nopasA: P.nopas, nopasB: Q.nopas, limit: 100 }); if (r.winner === (sw ? 1 : 0)) w++; else if (r.winner < 0) w += 0.5; } return w / n; };
test('cân bằng: nội tại bộ giáp đáng giá nhưng không áp đảo; bộ thần thoại ngang bộ Hư Không; vũ khí mới trong dải vũ khí cũ', () => {
  for (const X of D.ASETS) { const p = duel({ gear: X.p }, { gear: X.p, nopas: 1 }, 30); assert.ok(p >= 0.3 && p <= 0.85, X.id + ' nội tại ' + p); }
  for (const id of ['dragon', 'star']) { const p = duel({ gear: D.ASET[id].p }, { gear: D.ASET.void.p }, 40); assert.ok(p >= 0.3 && p <= 0.8, id + ' vs void ' + p); }
  for (const id of ['frostbrand', 'emberaxe', 'echoblade', 'headsman', 'sunspear', 'stormknuckle', 'moonshield', 'wyrmglaive', 'shadowfang']) { const p = duel({ w: id }, { w: 'sword' }, 30); assert.ok(p >= 0.2 && p <= 0.8, id + ' vs kiếm ' + p); }
});

// ---------- tên, mô tả, mã nguồn: không nhắc tác phẩm / nhân vật / trò chơi khác ----------
const BAN = /goku|naruto|bleach|dragon ?ball|one piece|jujutsu|kimetsu|hunter x|jojo|attack on titan|fairy tail|yu ?yu|black clover|chainsaw man|saitama|street fighter|final fantasy|gojo|sukuna|itachi|sasuke|luffy|zoro|ichigo|vegeta|kakashi|kamehameha|rasengan|chidori|susanoo|bankai|saiyan|getsuga|zangetsu tensho|anime|gia cát|kim cô|ngộ không|pokemon|mario|zelda/i;
test('không còn trường "insp" / tên tác phẩm khác trong dữ liệu và mã nguồn của nội dung', () => {
  for (const x of [...D.WEAPONS, ...D.SKILLS, ...D.ARMORS]) { assert.ok(!('insp' in x), 'insp: ' + x.id); assert.ok(!BAN.test([x.vi, x.en, x.d, x.de].join(' ')), 'tên/mô tả: ' + x.id); }
  for (const f of ['data.js', 'xdata.js', 'gen.js', 'skx.js', 'logic.js', 'rules.js', 'state.js', 'progression.js', 'quests.js', 'adv.js', 'exp.js', 'gear.js']) {
    const src = fs.readFileSync(new URL('../games/chien-hon/' + f, import.meta.url), 'utf8'); const m = src.match(BAN); assert.ok(!m, f + ': ' + (m && m[0])); assert.ok(!/\.insp\b|insp:/.test(src), f + ': insp'); }
  for (const s of D.SKILLS.filter((x) => x.sig)) assert.ok(s.sig === 1);
});
