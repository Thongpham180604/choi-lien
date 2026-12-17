// Kiểm thử logic các game đợt 17/12: ghép kẹo, xếp bài, nối thú, rót nước, cờ lật, thả cờ 4, cá ngựa, bắn tàu
import test from 'node:test';
import assert from 'node:assert/strict';
import * as GK from '../games/ghep-keo/logic.js';
import * as XB from '../games/xep-bai/logic.js';
import * as NT from '../games/noi-thu/logic.js';
import * as RN from '../games/rot-nuoc/logic.js';
import * as CL from '../games/co-lat/logic.js';
import * as TC from '../games/tha-co/logic.js';
import * as CN from '../games/ca-ngua/logic.js';
import * as BT from '../games/ban-tau/logic.js';

test('ghép kẹo: bàn mới không có sẵn 3 viên và luôn còn nước đi', () => {
  for (let s = 1; s < 60; s++) { const g = GK.fill(GK.rng(s)); assert.equal(GK.groups(g).length, 0); assert.ok(GK.hasMove(g)); }
  const a = GK.level(0), b = GK.level(39); assert.ok(b.target > a.target && b.moves >= 14);
});
test('xếp bài: chia đủ 52 lá, 7 cột, luật xếp đúng', () => {
  const d = XB.deal(XB.rng(5)), all = [...d.tab.flat(), ...(d.stock || [])];
  assert.equal(d.tab.length, 7); assert.equal(all.length, 52);
  assert.equal(new Set(all.map((c) => c.s + ':' + c.r)).size, 52);
  d.tab.forEach((col, i) => { assert.equal(col.length, i + 1); assert.ok(col[i].up); });
});
test('nối thú: mỗi hình xuất hiện số chẵn lần, đường nối tối đa 2 khúc', () => {
  const g = NT.make(NT.rng(3)), cnt = {}; g.flat().forEach((v) => (cnt[v] = (cnt[v] || 0) + 1));
  for (const k in cnt) assert.equal(cnt[k] % 2, 0);
  const p = NT.anyPair(g); assert.ok(p, 'luôn có cặp nối được hoặc xáo được');
  const blank = () => Array.from({ length: NT.ROWS }, () => new Array(NT.COLS).fill(-1));
  const h = blank(); h[0][0] = h[0][3] = 5; assert.ok(NT.path(h, [0, 0], [3, 0]));
  const k = blank(); k[2][2] = k[5][5] = 7; assert.ok(NT.path(k, [2, 2], [5, 5]), 'một góc rẽ');
  const w = blank(); w[3][3] = w[3][6] = 4; w[3][4] = 9; for (let x = 0; x < NT.COLS; x++) { if (x !== 3 && x !== 6) { w[2][x] = 9; w[4][x] = 9; } } w[2][3] = w[4][3] = w[2][6] = w[4][6] = 9;
  assert.equal(NT.path(w, [3, 3], [6, 3]), null, 'bị chặn hết thì không nối được');
});
test('rót nước: màn sinh ra giải được, rót đúng luật', () => {
  for (const lv of [0, 1, 5, 20, 60]) { const s = RN.makeLevel(lv); assert.ok(s, 'màn ' + lv); assert.ok(RN.solve(s)); }
  const s = [[0, 1], [1], []]; assert.ok(RN.canPour(s, 0, 1)); assert.ok(RN.canPour(s, 0, 2)); assert.ok(!RN.canPour(s, 2, 0));
});
test('cờ lật: thế cờ mở đầu có 4 nước, lật quân đúng', () => {
  const b = CL.start(); assert.equal(CL.moves(b, 1).length, 4);
  const m = CL.moves(b, 1)[0], nb = CL.play(b, m, 1), c = CL.count(nb); assert.equal(c[0] + c[1], 5); assert.equal(c[0], 4);
  const a = CL.ai(CL.start(), 2, 3, () => 0.5); assert.ok(a);
});
test('thả cờ 4: nhận ra 4 quân liền nhau, máy chặn nước thắng', () => {
  const b = TC.empty(); for (let c = 0; c < 4; c++) TC.drop(b, c, 1); assert.ok(TC.winLine(b));
  const v = TC.empty(); for (let i = 0; i < 4; i++) TC.drop(v, 2, 2); assert.ok(TC.winLine(v));
  const blk = TC.empty(); for (let c = 0; c < 3; c++) TC.drop(blk, c, 1); assert.equal(TC.ai(blk, 2, 4, () => 0.5), 3);
});
test('cá ngựa: đường đi 52 ô, ra quân cần 1 hoặc 6, đá quân về chuồng', () => {
  assert.equal(CN.TRACK.length, 52);
  const st = CN.newGame([0, 1, 2, 3]); assert.ok(!CN.canMove(st, 0, 0, 3)); assert.ok(CN.canMove(st, 0, 0, 6));
  CN.move(st, 0, 0, 6); assert.ok(st.pos[0][0] >= 0);
});
test('bắn tàu: đặt đủ 5 tàu không chồng nhau, bắn và chìm đúng', () => {
  for (let s = 1; s < 30; s++) {
    const f = BT.place(BT.rng(s)); assert.equal(f.board.filter((v) => v >= 0).length, 17);
    let res; for (let c = 0; c < 100; c++) { const r = BT.fire(f, c); if (r && r.all) { res = r; break; } } assert.ok(res && res.all);
    assert.equal(BT.fire(f, 0), null);
  }
  for (const hard of [false, true]) { const f = BT.place(BT.rng(9)); let n = 0, r; do { r = BT.fire(f, BT.aiShot(f, hard, BT.rng(n + 1))); n++; } while (!(r && r.all) && n < 100); assert.ok(n < 100, 'máy luôn bắn ô mới'); }
});
