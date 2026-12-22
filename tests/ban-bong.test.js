import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../games/ban-bong/logic.js';
const { cluster, floating, neighbors, rowLen, makeGrid, pushRow, snapCell, place, cellPos, R, W, K, mk, resolve } = L;

const blank = (rows) => Array.from({ length: rows }, (_, r) => new Array(rowLen(r, 0)).fill(-1));

test('hàng lệch có ít hơn một ô và nằm gọn trong khung', () => {
  for (const p of [0, 1]) for (let r = 0; r < 4; r++) {
    const n = rowLen(r, p);
    const last = cellPos(r, n - 1, p);
    assert.ok(last.x + R <= W + 1e-9);
  }
});
test('láng giềng lục giác đối xứng', () => {
  for (const p of [0, 1]) for (let r = 0; r < 5; r++) for (let c = 0; c < rowLen(r, p); c++)
    for (const [a, b] of neighbors(r, c, p)) assert.ok(neighbors(a, b, p).some(([x, y]) => x === r && y === c), `${r},${c} ↔ ${a},${b} (p=${p})`);
});
test('ghép 3 và bóng rơi', () => {
  const g = [[0, 0, 1, -1, -1, -1, -1, -1, -1, -1], [-1, 2, -1, -1, -1, -1, -1, -1, -1], [-1, 2, -1, -1, -1, -1, -1, -1, -1, -1]];
  place(g, 0, 3, 0, 0);
  assert.equal(cluster(g, 0, 0, 0).length, 2);
  g[0][2] = 0;
  assert.equal(cluster(g, 0, 0, 0).length, 4);
  g[0][1] = -1; g[0][2] = -1; g[0][0] = -1;
  const fl = floating(g, 0);
  assert.deepEqual(fl.map((x) => x.join()).sort(), ['1,1', '2,1']);
});
test('đẩy hàng mới giữ đúng độ lệch, bám ô gần nhất', () => {
  const g = makeGrid(3, 4, Math.random, 0);
  const p = pushRow(g, 4, Math.random, 0);
  g.forEach((row, r) => assert.equal(row.length, rowLen(r, p)));
  const pos = cellPos(4, 3, p);
  const cell = snapCell(g, pos.x, pos.y - 4, p);
  assert.ok(cell && cell[0] === 4);
});

// ---------- Phát bắn: nổ, rơi, nhân điểm ----------
test('resolve: nhóm 3 nổ, chùm treo bên dưới rơi và được nhân điểm rơi', () => {
  const g = blank(4);
  g[0][0] = 1; g[0][1] = 1;            // hai bóng xanh trên trần
  g[1][0] = 2; g[2][0] = 2; g[2][1] = 3; g[3][0] = 3; // treo dưới (0,0)/(0,1)
  const res = resolve(g, 0, 2, 0, { t: 'ball', c: 1 });
  assert.equal(res.hit, true);
  assert.equal(res.popped.length, 3);
  assert.equal(res.dropped.length, 4);
  assert.equal(L.count(g), 0);
  assert.equal(L.dropMult(4), 2);
  assert.equal(L.scoreFor(res, 1), 3 * 10 + 4 * 20 * 2);
  assert.ok(L.scoreFor(res, 3) > L.scoreFor(res, 1), 'chuỗi cộng thêm điểm');
  assert.ok(L.dropMult(15) > L.dropMult(6) && L.dropMult(6) > L.dropMult(3));
});
test('resolve: trượt (dưới 3) không nổ gì', () => {
  const g = blank(2); g[0][0] = 1; g[0][5] = 2;
  const res = resolve(g, 0, 1, 0, { t: 'ball', c: 1 });
  assert.equal(res.hit, false); assert.equal(res.popped.length, 0); assert.equal(g[0][1], 1);
});
test('băng không ghép được, vỡ khi bóng cạnh nổ; đá cần 2 lần', () => {
  const g = blank(3);
  g[0][0] = 0; g[0][1] = 0; g[0][3] = mk(K.ICE, 0); g[0][4] = mk(K.STONE); g[1][3] = 0;
  // băng cùng màu không tính vào nhóm
  place(g, 0, 2, 0, 0); assert.equal(cluster(g, 0, 2, 0).length, 3); g[0][2] = -1;
  const res = resolve(g, 0, 2, 0, { t: 'ball', c: 0 });
  assert.equal(res.hit, true);
  assert.equal(g[0][3], 0, 'băng vỡ thành bóng thường');
  assert.equal(L.kindOf(g[0][4]), K.STONE, 'đá không kề nhóm nổ thì còn nguyên');
  // đá: lần 1 nứt, lần 2 vỡ
  const h = blank(2); h[0][0] = 1; h[0][1] = 1; h[0][3] = mk(K.STONE); h[0][4] = 2; h[0][5] = 2;
  resolve(h, 0, 2, 0, { t: 'ball', c: 1 });
  assert.equal(L.kindOf(h[0][3]), K.STONE1);
  h[0][1] = 2; h[0][2] = -1; h[0][0] = 2;
  const r2 = resolve(h, 0, 2, 0, { t: 'ball', c: 2 });
  assert.equal(r2.hit, true); assert.equal(h[0][3], -1, 'đá nứt vỡ ở lần nổ thứ hai');
});
test('xích: vẫn tính màu, lần nổ đầu chỉ mở xích', () => {
  const g = blank(2); g[0][0] = mk(K.LOCK, 2); g[0][1] = mk(K.LOCK, 2);
  const res = resolve(g, 0, 2, 0, { t: 'ball', c: 2 });
  assert.equal(res.hit, true);
  assert.equal(g[0][0], 2); assert.equal(g[0][1], 2);
  assert.equal(res.changed.length, 2);
});
test('bom trên bàn nổ dây chuyền; bom bắn ra phá cả vùng', () => {
  const g = blank(3); g[0][0] = 4; g[0][1] = 4; g[0][3] = mk(K.BOMB); g[0][4] = 5; g[0][5] = 5; g[1][4] = 1;
  const res = resolve(g, 0, 2, 0, { t: 'ball', c: 4 });
  assert.ok(res.blasts.length >= 1);
  assert.equal(g[0][3], -1); assert.equal(g[0][4], -1);
  const h = makeGrid(5, 6, L.rng(3), 0);
  const before = L.count(h);
  place(h, 5, 4, -1, 0);
  const rb = resolve(h, 5, 4, 0, { t: 'bomb' });
  assert.ok(before - L.count(h) >= 7, 'bom phá cả vùng hai vòng quanh');
  assert.equal(rb.hit, true);
});
test('tia sét xoá cả hàng; cầu vồng lấy màu cho nhóm to nhất', () => {
  const g = makeGrid(3, 5, L.rng(9), 0); g.push(new Array(rowLen(3, 0)).fill(-1));
  resolve(g, 3, 2, 0, { t: 'line', c: 0 });
  assert.ok(!g[3] || g[3].every((v) => v < 0));
  const h = blank(2); h[0][0] = 3; h[0][1] = 3; h[0][3] = 1;
  const r = resolve(h, 0, 2, 0, { t: 'rainbow', c: 0 });
  assert.equal(r.color, 3); assert.equal(r.hit, true);
});
test('gà con được tính khi nổ hoặc rơi', () => {
  const g = blank(3); g[0][0] = 1; g[0][1] = 1; g[1][0] = mk(K.PET, 4); g[2][0] = mk(K.PET, 4);
  assert.equal(L.petsLeft(g), 2);
  const res = resolve(g, 0, 2, 0, { t: 'ball', c: 1 });
  assert.equal(res.pets, 2); assert.equal(L.petsLeft(g), 0);
});
test('chọn màu bóng chỉ từ màu còn trên bàn (gồm màu bị băng, không gồm đá/bom)', () => {
  const g = blank(2); g[0][0] = mk(K.ICE, 3); g[0][1] = mk(K.STONE); g[0][2] = mk(K.BOMB); g[0][3] = 5;
  assert.deepEqual(L.colorsLeft(g), [3, 5]);
});

// ---------- Ngắm: đường ngắm = đường bay thật ----------
test('quỹ đạo: bắn thẳng lên đậu sát trần ngay phía trên bệ; nảy tường đổi chiều', () => {
  const g = blank(1);
  const tr = L.trace(g, 0, 0, L.SX, L.SY, -Math.PI / 2);
  assert.equal(tr.cell[0], 0); assert.ok(Math.abs(cellPos(0, tr.cell[1], 0).x - L.SX) <= R);
  const b = L.trace(g, 0, 0, L.SX, L.SY, -0.5);
  assert.ok(b.pts.length >= 6, 'có điểm nảy');
  assert.ok(Math.abs(b.pts[2] - (W - R)) < 1e-6, 'nảy ở tường phải');
  // trần hạ: điểm đậu thấp xuống đúng bằng độ hạ
  const c = L.trace(g, 0, 60, L.SX, L.SY, -Math.PI / 2);
  assert.ok(Math.abs(c.y - (60 + R)) < 1e-6);
});
test('quỹ đạo dừng khi chạm bóng và đậu vào ô trống kề bóng đó', () => {
  const g = makeGrid(4, 4, L.rng(5), 0);
  for (let a = L.AIM_MIN; a <= L.AIM_MAX; a += 0.07) {
    const tr = L.trace(g, 0, 0, L.SX, L.SY, a);
    assert.ok(tr.cell, 'luôn có ô đậu');
    const [r, c] = tr.cell;
    assert.ok(g[r] == null || g[r][c] < 0, 'ô trống');
    assert.ok(r === 0 || neighbors(r, c, 0).some(([x, y]) => L.get(g, x, y) >= 0), 'ô bám được');
  }
});
test('độ khó khác nhau thật: Khó ít đường ngắm hơn, nhiều màu hơn, trần ép nhanh hơn', () => {
  const { e, n, h } = L.DIFF;
  assert.ok(e.guide >= n.guide && n.guide > h.guide && h.bounces >= 1); // mọi mức đều thấy đường nảy tường
  assert.ok(e.bounces > n.bounces && n.bounces > h.bounces);
  assert.ok(e.miss > n.miss && n.miss > h.miss);
  assert.ok(e.colors < n.colors && n.colors < h.colors);
  assert.ok(e.arcTick > n.arcTick && n.arcTick > h.arcTick && h.arcRows > n.arcRows);
  assert.ok(e.timeTick > n.timeTick && n.timeTick > h.timeTick);
  assert.ok(e.shotsF > n.shotsF && n.shotsF > h.shotsF);
  assert.ok(h.lvTick > 0 && !n.lvTick, 'Khó: trần hạ theo giờ cả ở màn chơi');
  assert.equal(h.ghost, false);
  // đường ngắm Khó bị cắt ngắn
  const tr = L.trace(blank(1), 0, 0, L.SX, L.SY, -1.2, h.guide, h.bounces);
  assert.ok(tr.cut && tr.len <= h.guide + 3);
});

// ---------- Nhịp ép trần ----------
test('trần hạ sau đúng N phát trượt, phát trúng không tính', () => {
  const p = L.pressure({ miss: 3, rows: 1 });
  assert.equal(L.onMiss(p, false), 0); assert.equal(L.onMiss(p, true), 0); assert.equal(L.onMiss(p, false), 0);
  assert.equal(L.onMiss(p, false), 1, 'phát trượt thứ 3 hạ một hàng');
  assert.equal(p.missLeft, 3);
  const q = L.pressure({ miss: 2, rows: 2 }); L.onMiss(q, false); assert.equal(L.onMiss(q, false), 2);
});
test('hạ theo giờ: nhanh dần tới mức sàn', () => {
  const p = L.pressure({ miss: 5, tick: 10, min: 4, speed: 0.8, rows: 1 });
  let drops = 0, t = 0; const gaps = []; let last = 0;
  while (t < 120) { t += 0.1; if (L.onTick(p, 0.1)) { drops++; gaps.push(t - last); last = t; } }
  assert.ok(drops > 12);
  assert.ok(gaps[1] < gaps[0] + 1e-6 && gaps.at(-1) >= 3.9 && gaps.at(-1) < gaps[1]);
  const none = L.pressure({ miss: 5 }); assert.equal(L.onTick(none, 100), 0);
});
test('chạm vạch: thua khi hàng thấp nhất (cộng độ hạ trần) vượt vạch đỏ', () => {
  const g = makeGrid(6, 4, L.rng(1), 0);
  assert.equal(L.crossed(g, 0, 0), false);
  const room = L.rowsToLine(g, 0, 0);
  assert.ok(room > 3);
  assert.equal(L.crossed(g, 0, L.ROWH * room), false);
  assert.equal(L.crossed(g, 0, L.ROWH * (room + 1)), true);
});
test('vô tận: màu tăng theo cấp nhưng không vượt 6 (Dễ tối đa 5)', () => {
  assert.equal(L.arcadeColors('n', 0), 4); assert.ok(L.arcadeColors('n', 9) === 6); assert.equal(L.arcadeColors('e', 99), 5); assert.ok(L.arcadeColors('h', 4) > L.arcadeColors('n', 4), 'Khó thêm màu nhanh hơn');
  assert.equal(L.arcadeStage(0), 0); assert.ok(L.arcadeStage(4600) === 3);
});

// ---------- Màn chơi / câu đố / thử thách ngày ----------
test('120 màn: bám trần, mục tiêu hợp lệ, số phát ≥ cần thiết, bóng đặc biệt xuất hiện dần', () => {
  assert.equal(L.LV_PAR.length, L.LV_LEN);
  for (let n = 0; n < L.LV_LEN; n++) {
    const l = L.genLevel(n);
    assert.equal(floating(l.g, 0).length, 0, 'màn ' + n + ' có bóng lơ lửng');
    assert.ok(L.count(l.g) >= 12 && l.g.length <= 11);
    assert.ok(['clear', 'pets', 'score'].includes(l.goal));
    if (l.goal === 'pets') assert.ok(l.pets >= 3, 'màn ' + n + ' thiếu gà con');
    if (l.goal === 'score') assert.ok(l.target >= 300);
    assert.ok(l.shots >= l.par + 2);
    assert.ok(!L.crossed(l.g, 0, 0));
    const kinds = new Set(l.g.flat().map(L.kindOf));
    if (n < L.INTRO.ice) assert.ok(!kinds.has(K.ICE)); if (n < L.INTRO.stone) assert.ok(!kinds.has(K.STONE));
    if (n < L.INTRO.bomb) assert.ok(!kinds.has(K.BOMB)); if (n < L.INTRO.lock) assert.ok(!kinds.has(K.LOCK));
  }
  // màu tăng dần
  assert.equal(L.genLevel(0).colors, 3); assert.equal(L.genLevel(L.LV_LEN - 1).colors, 6);
});
test('bảng số phát khớp bàn sinh ra: máy ngắm thật thắng được trong số phát cho phép (mẫu)', () => {
  for (const n of [0, 5, 23, 47, 71, 95, 119]) {
    const l = L.genLevel(n);
    const run = L.geoPlay(l.g, l.colors, n * 10 + 1, { goal: l.goal, target: l.target });
    assert.ok(run.ok && run.shots <= l.shots, 'màn ' + n + ': cần ' + run.shots + ' > ' + l.shots);
  }
});
test('câu đố: hàng bóng cố định có lời giải đúng số phát (phát lại lời giải)', () => {
  assert.equal(L.PZ_Q.length, L.PZ_LEN);
  for (let n = 0; n < L.PZ_LEN; n += 7) {
    const p = L.puzzleLevel(n);
    const run = L.geoPlay(p.g, p.colors, 1, { queue: p.queue });
    assert.ok(run.ok, 'câu đố ' + n + ' không giải được');
    assert.ok(run.shots <= p.shots && p.shots === p.par + L.pzSlack(n));
    assert.equal(floating(p.g, 0).length, 0);
  }
});
test('thử thách ngày: cùng hạt giống → cùng bàn, có số phát hợp lý', () => {
  const a = L.genLevel(40, 20261222), b = L.genLevel(40, 20261222);
  assert.deepEqual(a.g, b.g); assert.equal(a.shots, b.shots);
  assert.ok(a.shots >= 5 && a.par > 0);
  const c = L.genLevel(40, 20261222, { par: 10, target: 500 });
  assert.ok(c.shots >= 10);
});
test('sao: còn nhiều phát → nhiều sao', () => {
  assert.equal(L.advStars(10, 20), 3); assert.equal(L.advStars(4, 20), 2); assert.equal(L.advStars(0, 20), 1);
  assert.equal(L.puzzleStars(3, 6), 3); assert.equal(L.puzzleStars(2, 6), 2); assert.equal(L.puzzleStars(0, 6), 1);
});
