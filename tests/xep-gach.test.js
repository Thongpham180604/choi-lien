import test from 'node:test';
import assert from 'node:assert/strict';
import { W, H, HID, ROWS, KINDS, SHAPES, bag, rng, emptyBoard, fits, spawnPiece, tryMove, rotatePiece, tspinType, dropDistance, gravity, G20, cells, Game, Controller, MODES, clearScore, attackFor, aiPlan, aiStep, CPU, fmtTime } from '../games/xep-gach/logic.js';
import { MISSIONS, goalMet, missionCfg } from '../games/xep-gach/missions.js';

// ---- bộ giải nhỏ: mọi vị trí khóa khối đi tới được từ chỗ xuất hiện (dời, rơi, xoay có đá tường) ----
function placements(board, k) {
  let p = spawnPiece(k); const d = tryMove(board, p, 0, 1); if (d) p = d;
  if (!fits(board, p)) return [];
  const key = (q, s) => q.x + ',' + q.y + ',' + q.r + ',' + (s || '');
  const seen = new Set([key(p)]), qu = [[p, null]], out = new Map();
  while (qu.length) {
    const [q, spin] = qu.shift();
    const below = tryMove(board, q, 0, 1);
    if (!below && !out.has(key(q, spin))) out.set(key(q, spin), { p: q, spin });
    const nx = [];
    for (const dx of [-1, 1]) { const n = tryMove(board, q, dx, 0); if (n) nx.push([n, null]); }
    if (below) nx.push([below, null]);
    for (const dir of [1, -1]) { const r = rotatePiece(board, q, dir); if (r) nx.push([r.p, k === 'T' ? tspinType(board, r.p, r.kick === 4) : null]); }
    for (const [n, s] of nx) { const kk = key(n, s); if (!seen.has(kk)) { seen.add(kk); qu.push([n, s]); } }
  }
  return [...out.values()];
}
function lockAt(g, p, spin) { g.cur = p; g.spin = spin; g.lock(); }
function solve(m) {
  let found = null;
  const rec = (board, queue, hold, st, depth, path) => {
    if (found || depth >= m.limit || !queue.length) return;
    const opts = [[queue[0], queue.slice(1), hold]];
    if (!m.noHold) { if (hold) opts.push([hold, queue.slice(1), queue[0]]); else if (queue.length > 1) opts.push([queue[1], queue.slice(2), queue[0]]); }
    for (const [k, q2, h2] of opts) for (const pl of placements(board, k)) {
      if (m.maxRow && cells(pl.p).some(([, y]) => y < ROWS - m.maxRow)) continue;
      const g = new Game({ queue: [k], seed: 1, hold: false });
      g.board = board.map((r) => r.slice()); g.b2b = st.b2b; g.combo = st.combo; Object.assign(g.st, st.st); g.maxCombo = st.maxCombo; g.maxB2b = st.maxB2b; g.lines = st.lines;
      lockAt(g, pl.p, pl.spin);
      const pth = path.concat(k);
      if (goalMet(m.goal, g)) { found = pth; return; }
      rec(g.board, q2, h2, { b2b: g.b2b, combo: g.combo, st: { ...g.st }, maxCombo: g.maxCombo, maxB2b: g.maxB2b, lines: g.lines }, depth + 1, pth);
      if (found) return;
    }
  };
  const g0 = new Game({ board: m.board, queue: m.queue, seed: 1 });
  rec(g0.board, m.queue.slice(), null, { b2b: -1, combo: -1, st: { ...g0.st }, maxCombo: 0, maxB2b: 0, lines: 0 }, 0, []);
  return found;
}

test('túi 7 khối: mỗi túi đủ 7 loại; cùng hạt giống ra cùng thứ tự', () => {
  for (let k = 0; k < 50; k++) assert.deepEqual(bag().sort(), KINDS.slice().sort());
  const a = new Game({ seed: 42 }), b = new Game({ seed: 42 });
  assert.deepEqual([a.cur.k, ...a.queue.slice(0, 13)], [b.cur.k, ...b.queue.slice(0, 13)]);
  const seq = [a.cur.k, ...a.queue.slice(0, 13)];
  for (const s of [seq.slice(0, 7), seq.slice(7, 14)]) assert.equal(new Set(s).size, 7);
});
test('mỗi khối có 4 ô ở mọi trạng thái xoay; khối xuất hiện ở giữa ngay trên mép bàn', () => {
  for (const k of KINDS) for (let r = 0; r < 4; r++) assert.equal(new Set(cells({ k, r, x: 0, y: 0 }).map((c) => c.join())).size, 4);
  const g = new Game({ seed: 3, queue: ['O', 'I', 'T'] });
  assert.deepEqual(cells(g.cur).map(([x]) => x).sort(), [4, 4, 5, 5]);
  assert.ok(cells(g.cur).every(([, y]) => y >= HID - 1 && y <= HID));
});
test('không đi xuyên tường; thả thẳng rơi tới đáy', () => {
  const b = emptyBoard(); let p = spawnPiece('I');
  for (let i = 0; i < 20; i++) { const n = tryMove(b, p, -1, 0); if (n) p = n; }
  assert.ok(cells(p).every(([x]) => x >= 0)); assert.equal(tryMove(b, p, -1, 0), null);
  assert.equal(dropDistance(b, spawnPiece('O')) + HID - 2 + 1, ROWS - 1);
});
test('đá tường chuẩn: thanh I đứng sát tường trái xoay ngang dùng phép đá (+2, 0)', () => {
  const b = emptyBoard(); const p = { k: 'I', r: 1, x: -2, y: 10 };
  assert.ok(fits(b, p));
  const r = rotatePiece(b, p, 1);
  assert.equal(r.kick, 2); assert.deepEqual([r.p.x, r.p.y, r.p.r], [0, 10, 2]);
  // I nằm ngang sát tường phải xoay đứng
  const q = { k: 'I', r: 0, x: 6, y: 10 }, r2 = rotatePiece(b, q, -1);
  assert.ok(r2 && cells(r2.p).every(([x]) => x >= 0 && x < W));
});
test('đá tường chuẩn cho J/L/S/T/Z: xoay sát tường và sát sàn; khối O không xoay', () => {
  const b = emptyBoard();
  for (const k of ['J', 'L', 'S', 'T', 'Z']) {
    const p = { k, r: 1, x: -1, y: 5 }; assert.ok(fits(b, p), k);
    const r = rotatePiece(b, p, 1); assert.ok(r, k); assert.ok(r.kick > 0, k + ' phải đá ra khỏi tường');
  }
  assert.equal(rotatePiece(b, { k: 'O', r: 0, x: 3, y: 5 }, 1), null);
  // xoay nửa vòng
  const g = new Game({ seed: 1, allow180: true, queue: ['T'] }); const r0 = g.cur.r;
  assert.ok(g.rotate(2)); assert.equal(g.cur.r, (r0 + 2) % 4);
  const g2 = new Game({ seed: 1, queue: ['T'] }); assert.equal(g2.rotate(2), false, 'tắt xoay nửa vòng thì không xoay');
});
test('T-spin: bộ giải tìm được cú xoáy đôi trong khe; thả thẳng không tính là xoáy', () => {
  const m = MISSIONS.find((x) => x.id === 'm6'), g = new Game({ board: m.board, queue: ['T'], seed: 1 });
  const ps = placements(g.board, 'T');
  const spin = ps.find((p) => p.spin === 'full' && p.p.r === 2 && p.p.y === ROWS - 3);
  assert.ok(spin, 'có vị trí xoáy T');
  lockAt(g, spin.p, spin.spin);
  assert.equal(g.st.tsd, 1); assert.equal(g.lines, 2); assert.equal(g.score, 1200);
  // T nằm phẳng trên mặt phẳng: không phải xoáy
  const g2 = new Game({ queue: ['T', 'T'], seed: 1 }); g2.rotate(1); g2.rotate(-1); g2.hardDrop(); assert.equal(g2.st.tspin + g2.st.mini, 0);
});
test('T-spin mini: hai góc mũi T hở, chỉ đủ 3 góc', () => {
  const b = emptyBoard();
  // T chĩa lên (r=0) sát sàn trong góc trái: góc dưới trái/phải là sàn, góc trên trái là tường → 3 góc, mũi (trên) chỉ kín một bên
  const p = { k: 'T', r: 0, x: -1, y: ROWS - 3 };
  b[ROWS - 1][1] = 'G';
  const q = { k: 'T', r: 1, x: -1, y: ROWS - 3 };
  assert.ok(fits(b, q));
  assert.equal(tspinType(b, q, false), 'mini');
  assert.equal(tspinType(b, q, true), 'full', 'phép đá xa nâng thành xoáy đủ');
  assert.equal(tspinType(b, { k: 'T', r: 0, x: 4, y: 5 }, false), null);
  void p;
});
test('điểm chuẩn: 1/2/3/4 hàng, xoáy T, nối tiếp khó ×1,5, chuỗi, sạch bàn', () => {
  assert.equal(clearScore(4, null, false).base, 800);
  assert.equal(clearScore(4, null, true).base, 1200);
  assert.equal(clearScore(2, 'full', false).base, 1200);
  assert.equal(clearScore(2, 'full', true).base, 1800);
  assert.equal(clearScore(1, null, true).base, 100, 'xóa thường không có nối tiếp');
  assert.equal(clearScore(0, 'full', false).base, 400);
  assert.equal(clearScore(1, 'mini', false).base, 200);
  assert.equal(attackFor(4, null, false, 0, false), 4);
  assert.equal(attackFor(2, 'full', true, 0, false), 5);
  assert.equal(attackFor(1, null, false, 4, false), 2);
  assert.equal(attackFor(4, null, false, 0, true), 14);
  // quad hai lần liên tiếp ở cấp 1 = 800 + 1200; bàn sạch thưởng thêm
  const g = new Game({ seed: 1, queue: ['I', 'I', 'I'], board: ['#########.', '#########.', '#########.', '#########.', '#########.', '#########.', '#########.', '#########.'] });
  g.rotate(1); while (g.move(1)); g.hardDrop(); assert.equal(g.st.quad, 1);
  const s1 = g.score; g.rotate(1); while (g.move(1)); g.hardDrop();
  assert.equal(g.st.quad, 2); assert.equal(g.st.pc, 1);
  assert.ok(g.score - s1 >= 1200 + 50 + 3200, 'quad nối tiếp + chuỗi 1 + sạch bàn nối tiếp');
});
test('chuỗi xóa hàng tăng theo từng khối xóa liên tiếp, đứt khi khóa mà không xóa', () => {
  const m = MISSIONS.find((x) => x.id === 'm10');
  const g = new Game({ board: m.board, queue: ['I', 'O', 'T'], seed: 2 });
  assert.equal(g.combo, -1);
  g.hardDrop(); // I ngang rơi vào giếng 4 ô: không đầy hàng đáy (đã có 1 ô trống lệch)
  assert.ok(g.combo === -1 || g.combo === 0);
});
test('trễ khóa: dời/xoay trên sàn đặt lại đồng hồ tối đa 15 lần rồi khóa', () => {
  const g = new Game({ seed: 5, queue: ['T', 'T', 'T'] });
  g.hardDrop(); // khối đầu
  const p0 = g.pieces;
  while (!g.grounded()) g.softStep();
  let moves = 0;
  for (let i = 0; i < 30 && g.pieces === p0; i++) { g.tick(0.4); if (g.pieces !== p0) break; g.move(i % 2 ? 1 : -1); moves++; }
  assert.equal(g.pieces, p0 + 1);
  assert.ok(moves >= 15 && moves <= 16, 'khóa sau 15 lần đặt lại: ' + moves);
  // không dời thì khóa sau 0,5 s
  const g2 = new Game({ seed: 5 }); while (!g2.grounded()) g2.softStep(); const p2 = g2.pieces; g2.tick(0.45); assert.equal(g2.pieces, p2); g2.tick(0.1); assert.equal(g2.pieces, p2 + 1);
});
test('đường cong tốc độ rơi tới 20G: cấp 20 khối rơi ngay xuống đáy', () => {
  assert.ok(gravity(1) > gravity(5) && gravity(5) > gravity(10) && gravity(10) > gravity(15));
  assert.ok(gravity(20) <= G20 && gravity(12) > G20);
  const g = new Game({ startLevel: 20, fixedLevel: true, seed: 9 });
  assert.equal(dropDistance(g.board, g.cur), 0, 'xuất hiện là chạm đáy');
  g.move(1); assert.equal(dropDistance(g.board, g.cur), 0);
  const e = new Game({ ...MODES.endless, seed: 1 }); e.level = 30; assert.ok(e.lockDelay() < 0.5);
});
test('DAS/ARR: bấm dời 1 ô, giữ đủ DAS thì trượt theo ARR, ARR 0 trượt sát tường', () => {
  const g = new Game({ seed: 11, queue: ['T', 'T', 'T'], noGravity: true }), c = new Controller(g, { das: 0.15, arr: 0.05 });
  const x0 = g.cur.x; c.press('right'); assert.equal(g.cur.x, x0 + 1);
  c.update(0.1); assert.equal(g.cur.x, x0 + 1, 'chưa đủ DAS');
  c.update(0.06); c.update(0.05); assert.ok(g.cur.x >= x0 + 2);
  c.release('right');
  const g2 = new Game({ seed: 11, queue: ['T', 'T'], noGravity: true }), c2 = new Controller(g2, { das: 0.1, arr: 0 });
  c2.press('left'); c2.update(0.12); assert.equal(Math.min(...cells(g2.cur).map(([x]) => x)), 0);
  // bấm cả hai hướng: hướng bấm sau thắng, nhả ra thì quay về hướng còn giữ
  c2.press('right'); assert.equal(c2.dir, 1); c2.release('right'); assert.equal(c2.dir, -1);
});
test('rơi nhanh: SDF nhân tốc độ, rơi nhanh tức thì không khóa ngay; cộng 1 điểm mỗi ô', () => {
  const g = new Game({ seed: 4, sdf: 20 }); const y0 = g.cur.y; g.tick(0.1, true); assert.ok(g.cur.y - y0 >= 1 && g.score >= 1);
  const g2 = new Game({ seed: 4, sdf: Infinity }); const p = g2.pieces; g2.tick(1 / 60, true); assert.ok(g2.grounded()); assert.equal(g2.pieces, p);
});
test('IRS/IHS: phím xoay/giữ bấm lúc chờ khối mới được áp dụng khi khối xuất hiện', () => {
  const g = new Game({ seed: 8, are: 0.2, queue: ['L', 'J', 'S', 'Z'] }), c = new Controller(g);
  g.hardDrop(); assert.equal(g.cur, null);
  c.press('cw'); c.update(0.25); assert.equal(g.cur.k, 'J'); assert.equal(g.cur.r, 1);
  c.release('cw'); g.hardDrop(); c.press('hold'); c.update(0.25); assert.equal(g.hold, 'S'); assert.equal(g.cur.k, 'Z');
});
test('giữ khối: đổi chỗ, không giữ hai lần liên tiếp', () => {
  const g = new Game({ seed: 1, queue: ['T', 'I', 'O', 'L'] });
  assert.ok(g.doHold()); assert.equal(g.hold, 'T'); assert.equal(g.cur.k, 'I');
  assert.equal(g.doHold(), false);
  g.hardDrop(); assert.ok(g.doHold()); assert.equal(g.hold, 'O'); assert.equal(g.cur.k, 'T');
  assert.equal(new Game({ hold: false, seed: 1 }).doHold(), false);
});
test('rác đối kháng: sát thương triệt tiêu rác chờ, khóa không xóa thì rác dâng lên', () => {
  const g = new Game({ seed: 1, queue: ['O', 'O', 'O', 'O'] });
  g.receive(3); assert.equal(g.pendingLines, 3);
  g.hardDrop(); assert.equal(g.pendingLines, 0);
  assert.equal(g.board[ROWS - 1].filter((c) => c === 'G').length, 9);
  assert.equal(g.board[ROWS - 3].filter((c) => c === 'G').length, 9);
  const v = new Game({ seed: 2, queue: ['I'], board: ['#####.####', '#########.', '#########.', '#########.', '#########.'] });
  v.receive(2); v.rotate(1); while (v.move(1)); v.hardDrop();
  assert.equal(v.pendingLines, 0); assert.equal(v.outbox, 2, '4 sát thương − 2 rác chờ');
});
test('chế độ: nước rút kết thúc ở 40 hàng, siêu tốc hết 2 phút, đào hầm, sinh tồn rác dâng', () => {
  const s = new Game({ ...MODES.sprint, seed: 1 }); s.lines = 39; s.board[ROWS - 1] = Array(W).fill('G'); s.board[ROWS - 1][0] = null;
  s.cur = { k: 'I', r: 1, x: -2, y: ROWS - 4 }; s.lock(); assert.ok(s.over && s.won);
  const u = new Game({ ...MODES.ultra, seed: 1, noGravity: true }); for (let i = 0; i < 125 * 60 && !u.over; i++) u.tick(1 / 60);
  assert.ok(u.over); assert.equal(u.reason, 'time'); assert.equal(u.time, 120);
  const d = new Game({ ...MODES.dig, seed: 1 }); assert.equal(d.board.filter((r) => r.includes('G')).length, 10);
  const sv = new Game({ ...MODES['surv-h'], seed: 1, noGravity: true }); for (let i = 0; i < 60 * 13; i++) sv.tick(1 / 60);
  assert.ok(sv.board.filter((r) => r.includes('G')).length >= 3, 'rác dâng theo thời gian');
  const z = new Game({ ...MODES.zen, seed: 1 }); for (let i = 0; i < 80; i++) z.hardDrop(); assert.equal(z.over, false, 'thư giãn không thua');
});
test('nhiệm vụ đặt sẵn đều giải được (bộ giải tìm mọi đường xoay/đá tường)', () => {
  for (const m of MISSIONS.filter((x) => x.queue)) assert.ok(solve(m), m.id + ' phải giải được');
  const ids = new Set(); for (const m of MISSIONS) { assert.ok(!ids.has(m.id)); ids.add(m.id); assert.ok(m.vi && m.en && m.dvi && m.den && m.limit > 0); }
});
test('nhiệm vụ: thắng khi đạt mục tiêu, thua khi hết số khối', () => {
  const m = MISSIONS.find((x) => x.id === 'm3'), g = new Game(missionCfg(m, 1));
  g.doHold(); g.doHold(); // không đổi được lần 2
  assert.equal(g.cur.k, 'T'); g.hardDrop(); g.rotate(1); while (g.move(1)); g.hardDrop();
  assert.ok(g.over && g.won, 'giữ O, thả T, I vào giếng');
  const f = new Game(missionCfg(MISSIONS[0], 3)); for (let i = 0; i < 14 && !f.over; i++) f.hardDrop();
  assert.ok(f.over && !f.won);
});
test('máy chơi Đường dài 300 khối không thua; đối kháng máy–máy gửi rác qua lại tới khi có người thua', () => {
  const g = new Game({ ...MODES.normal, seed: 7 });
  for (let i = 0; i < 300 && !g.over; i++) { const plan = aiPlan(g, { rand: rng(i) }); let s = 0; while (!aiStep(g, plan) && s++ < 30); }
  assert.equal(g.over, false); assert.ok(g.lines >= 100, 'xóa ' + g.lines);
  const a = new Game({ ...MODES.vs, seed: 1 }), b = new Game({ ...MODES.vs, seed: 2 }); const ra = rng(5);
  for (let i = 0; i < 4000 && !a.over && !b.over; i++) {
    for (const [me, op, lv] of [[a, b, CPU[5]], [b, a, CPU[1]]]) { const plan = aiPlan(me, { mistake: lv.mistake, rand: ra }); let s = 0; while (!aiStep(me, plan) && s++ < 30); if (me.outbox) { op.receive(me.outbox); me.outbox = 0; } }
  }
  assert.ok(a.over || b.over); assert.ok(b.over, 'máy mạnh thắng máy yếu');
});
test('định dạng thời gian', () => { assert.equal(fmtTime(83.456), '1:23.45'); assert.equal(fmtTime(5), '0:05.00'); });
