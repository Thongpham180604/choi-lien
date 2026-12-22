// Chiến Hồn – Bảo khố (gear.js): save cũ không mất dữ liệu, save hỏng được làm sạch, rơi đồ / rèn / thăng phẩm / phân giải, trần chỉ số
import test from 'node:test';
import assert from 'node:assert/strict';

const store = {};
// save cũ (trước Bảo khố): có vàng, đồ đã mua, sao chiến dịch – không có S.gear / S.exp / sao Ác Mộng
store.save = JSON.stringify({ v: 1, sv: 2, gold: 5000, owned: { w: ['sword', 'katana'], s: ['beam'], a: ['b1', 'h1'] }, loadP: { w: 'katana', s: ['beam'], gear: ['b1', 'h1'], col: '#fff', look: { skin: '#d6a57e', hair: 'topknot', hairC: '#111' } },
  camp: { stars: { '0-0': 3, '0-1': 2, '0-2': 1, '0-3': 1, '0-4': 2 }, obj: { '0-0': 3 } }, stats: { wins: 12 } });
globalThis.window = { Hub: { get: (k, d) => (k in store ? JSON.parse(store[k]) : d), set: (k, v) => { store[k] = JSON.stringify(v); return true; }, t: (vi) => vi, lang: () => 'vi', toast: () => {}, unlock: () => {} } };

const ST = await import('../games/chien-hon/state.js');
const G = await import('../games/chien-hon/gear.js');
const D = await import('../games/chien-hon/data.js');
let seed = 9; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test('save cũ: giữ nguyên dữ liệu, kho trống được tạo, Ác Mộng mở theo sao cũ', () => {
  const S = ST.S;
  assert.equal(S.gold, 5000); assert.equal(S.loadP.w, 'katana'); assert.deepEqual(S.loadP.gear, ['b1', 'h1']); assert.equal(S.camp.stars['0-0'], 3);
  assert.deepEqual(S.camp.ns, {}); const g = G.GS(); assert.deepEqual(g.inv, []); assert.equal(g.sh, 0);
  assert.equal(ST.nmOpen(0, D.CAMPAIGN), true); assert.equal(ST.nmOpen(1, D.CAMPAIGN), false);
  // không có đồ rèn: tổng chỉ số = chỉ số giáp danh mục đang mặc
  const tot = G.gearTotal(ST.validLoad(S.loadP, true)), cat = D.gearStats(['b1', 'h1']);
  for (const k of ['hp', 'def', 'en']) assert.equal(tot[k], cat[k] || 0);
});

test('gói khởi đầu: một lần, không thay giáp đang mặc, vũ khí đúng vũ khí đang cầm', () => {
  const got = G.starter(); assert.equal(got.length, 3); assert.equal(G.starter().length, 0);
  const g = G.GS(); assert.equal(G.byU(g.eq.wpn).b, 'katana'); assert.ok(g.eq.ring);
  assert.ok(!g.eq.body, 'áo giáp đang mặc (b1) không bị thay'); assert.ok(ST.S.loadP.gear.includes('b1'));
});

test('rơi đồ: mọi ô / độ hiếm / bậc hợp lệ, chỉ số hữu hạn', () => {
  for (let i = 0; i < 400; i++) { const it = G.makeItem({ t: i % 10, luck: (i % 5) * 0.3, min: i % 3 }, R); assert.ok(G.baseOf(it), 'mẫu tồn tại ' + it.s + ' ' + it.b); assert.ok(it.r >= i % 3 && it.r <= 4);
    assert.equal(it.af.length, G.RARS[it.r].aff); const st = G.itemStats(it); for (const k in st) assert.ok(Number.isFinite(st[k]), k); if (it.set) assert.ok(G.SET[it.set]); }
});

test('rèn, thăng phẩm, tẩy luyện, phân giải: trừ đúng tiền, cộng đúng hồn thạch', () => {
  const S = ST.S, g = G.GS(); S.gold = 1e6; g.sh = 1e5;
  const it = G.gain(G.makeItem({ t: 3, min: 1, slot: 'body' }, R)), p0 = G.itemPower(it), c = G.upCost(it), gold0 = S.gold, sh0 = g.sh;
  assert.ok(G.upgrade(it.u)); assert.equal(it.lv, 1); assert.equal(S.gold, gold0 - c.g); assert.equal(g.sh, sh0 - c.sh); assert.ok(G.itemPower(it) > p0);
  while (it.lv < G.RARS[it.r].max) assert.ok(G.upgrade(it.u)); assert.equal(G.upgrade(it.u), false);
  const r0 = it.r, n0 = it.af.length; assert.ok(G.ascend(it.u, R)); assert.equal(it.r, r0 + 1); assert.equal(it.af.length, n0 + 1);
  const k0 = it.af.map((a) => a[0]); assert.ok(G.reroll(it.u, 0, R)); assert.equal(it.af.length, n0 + 1); assert.equal(new Set(it.af.map((a) => a[0])).size, it.af.length, 'không trùng chỉ số phụ'); void k0;
  G.equip(it.u); assert.ok(S.loadP.gear.includes(it.b)); assert.ok(G.activeItems(ST.validLoad(S.loadP, true)).includes(it));
  G.lock(it.u); assert.equal(G.salvage(it.u), null, 'món khoá không phân giải'); G.lock(it.u);
  const v = G.salvVal(it), shB = g.sh; assert.ok(G.salvage(it.u)); assert.equal(g.sh, shB + v.sh); assert.ok(!g.eq.body); assert.equal(G.byU(it.u), null);
  assert.ok(v.sh > 3, 'hồn thạch đã đổ vào được hoàn một phần');
});

test('tổng chỉ số có trần; bộ 2/4 món cộng thưởng', () => {
  const g = G.GS(); for (const s of ['head', 'body', 'feet', 'charm', 'ring']) { const it = G.gain(G.makeItem({ t: 9, min: 4, slot: s, set: 'thiet' }, R)); it.lv = 12; it.af.push(['def', 30], ['cr', 20]); G.equip(it.u); }
  const L = ST.validLoad(ST.S.loadP, true), tot = G.gearTotal(L); assert.equal(tot.def, G.CAP.def); assert.equal(tot.cr, G.CAP.cr);
  const cnt = G.setCounts(G.activeItems(L)); assert.ok(cnt.thiet >= 4); const sb = G.setBonus(G.activeItems(L)); assert.ok(sb.hp >= 10 && sb.ls >= 3);
  // playerSpec đưa tổng vào trận (gx), chế độ tự do (gear: false) thì không
  assert.ok(ST.playerSpec(L, { progress: true, gear: true }).gx); assert.equal(ST.playerSpec(L, { progress: true }).gx, null);
});

test('kho đầy: tự phân giải món thường chưa khoá, không đụng món đang mặc', () => {
  const g = G.GS(); g.inv.forEach((x) => { x.lk = 1; }); const eq = new Set(Object.values(g.eq));
  for (let i = 0; i < G.INV_MAX + 5; i++) G.gain(G.makeItem({ t: 0 }, R));
  assert.ok(g.inv.length <= G.INV_MAX); for (const u of eq) assert.ok(G.byU(u), 'món đang mặc vẫn còn');
});

test('save hỏng ở kho: món lạ / số rác bị loại, không sập', () => {
  ST.S.gear = { inv: [{ u: 'g1', s: 'head', b: 'h1', r: 'x', lv: 99, af: [['hp', 'a'], ['zz', 3], ['dmg', 2]] }, { u: 'g2', s: 'head', b: 'b1' }, { s: 'wpn', b: 'sword' }, null, 5], eq: { head: 'g1', body: 'nope' }, sh: -5, n: 'q' };
  const g = G.GS(); assert.equal(g.inv.length, 1); const it = g.inv[0]; assert.equal(it.r, 0); assert.equal(it.lv, G.RARS[0].max); assert.deepEqual(it.af, [['dmg', 2]]);
  assert.equal(g.eq.head, 'g1'); assert.ok(!g.eq.body); assert.equal(g.sh, 0); assert.ok(Number.isFinite(g.n));
  // lưu lại rồi nạp: còn nguyên
  const again = ST._reload(JSON.parse(JSON.stringify(ST.S))); assert.equal(again.gear.inv.length, 1);
});

test('fighter nhận gx: chí mạng / hút máu / khí khởi đầu, chỉ số thiếu không thành NaN', async () => {
  const L = await import('../games/chien-hon/logic.js');
  const f = L.fighter({ w: 'sword', gx: { hp: 20, cr: 10, ls: 5, ki: 40 } }); assert.equal(f.maxHp, 1200); assert.equal(f.gcr, 0.1); assert.equal(f.gls, 0.05); assert.equal(f.en, 70);
  for (const k of ['atkMul', 'defMul', 'enMul', 'spdMul', 'jumpMul']) assert.ok(Number.isFinite(f[k]), k);
  const r = L.simulate({ seed: 4, wa: 'sword', wb: 'katana', gxa: { cr: 30, ls: 10 }, limit: 60 }); assert.ok(Number.isFinite(r.t));
});
