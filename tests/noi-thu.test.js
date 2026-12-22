// Nối Thú Cưng: đường nối ≤ 2 lần rẽ (kể cả vòng ngoài viền), 9 kiểu trượt ô, bàn luôn giải được, xáo bàn giải được, thông số độ khó
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as L from '../games/noi-thu/logic.js';

const at = (g, [x, y]) => g[y][x];
function bends(p) { let n = 0; for (let i = 1; i + 1 < p.length; i++) { const d1 = [Math.sign(p[i][0] - p[i - 1][0]), Math.sign(p[i][1] - p[i - 1][1])], d2 = [Math.sign(p[i + 1][0] - p[i][0]), Math.sign(p[i + 1][1] - p[i][1])]; if (d1[0] !== d2[0] || d1[1] !== d2[1]) n++; } return n; }
// mọi đoạn của đường phải thẳng, chỉ đi qua ô trống hoặc vòng ngoài viền
function validPath(g, p) {
  const R = g.length, C = g[0].length;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i]; if (x0 !== x1 && y0 !== y1) return false;
    const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0); let x = x0 + dx, y = y0 + dy;
    while (x !== x1 || y !== y1) { if (x < -1 || y < -1 || x > C || y > R) return false; if (x >= 0 && y >= 0 && x < C && y < R && g[y][x] >= 0) return false; x += dx; y += dy; }
  }
  return true;
}

test('đường nối: thẳng, 1 góc, 2 góc, vòng ngoài viền, bị chặn', () => {
  const g = L.blank(10, 6);
  g[2][1] = g[2][6] = 3; let p = L.path(g, [1, 2], [6, 2]); assert.ok(p); assert.equal(bends(p), 0);
  g[0][0] = g[4][3] = 4; p = L.path(g, [0, 0], [3, 4]); assert.ok(p && bends(p) <= 1 && validPath(g, p));
  // ô kề nhau luôn nối được
  g[5][8] = g[5][9] = 6; assert.ok(L.path(g, [8, 5], [9, 5]));
  // vòng ngoài viền: hai ô ở hàng trên cùng, giữa bị chặn → đi lên viền (2 góc)
  const h = L.blank(8, 5); h[0][1] = h[0][6] = 7; for (let x = 2; x < 6; x++) h[0][x] = 9; for (let x = 0; x < 8; x++) if (x !== 1 && x !== 6) h[1][x] = 8; h[1][1] = h[1][6] = 8;
  p = L.path(h, [1, 0], [6, 0]); assert.ok(p, 'đi vòng phía trên viền'); assert.equal(bends(p), 2); assert.ok(p.some(([, y]) => y === -1)); assert.ok(validPath(h, p));
  // cột trái và cột phải đi vòng viền trái/phải
  const v = L.blank(6, 6); for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) v[y][x] = 9; v[0][0] = 1; v[5][0] = 1; p = L.path(v, [0, 0], [0, 5]); assert.ok(p && p.some(([x]) => x === -1) && bends(p) === 2);
  // cần 3 góc → không được
  const w = L.blank(8, 8); w[3][3] = w[3][6] = 4; w[3][4] = 9; for (let x = 0; x < 8; x++) { if (x !== 3 && x !== 6) { w[2][x] = 9; w[4][x] = 9; } } w[2][3] = w[4][3] = w[2][6] = w[4][6] = 9;
  assert.equal(L.path(w, [3, 3], [6, 3]), null);
  // khác loại / cùng ô / ô trống → null
  assert.equal(L.path(g, [1, 2], [0, 0]), null); assert.equal(L.path(g, [1, 2], [1, 2]), null); assert.equal(L.path(g, [5, 5], [6, 5]), null);
});

test('đường nối ngẫu nhiên: luôn ≤ 2 góc và chỉ qua ô trống (so với tìm kiếm vét cạn)', () => {
  const r = L.rng(11);
  for (let t = 0; t < 300; t++) {
    const C = 4 + Math.floor(r() * 6), R = 3 + Math.floor(r() * 5), g = L.blank(C, R);
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) if (r() < 0.55) g[y][x] = 9;
    const a = [Math.floor(r() * C), Math.floor(r() * R)], b = [Math.floor(r() * C), Math.floor(r() * R)]; if (a[0] === b[0] && a[1] === b[1]) continue;
    g[a[1]][a[0]] = g[b[1]][b[0]] = 1;
    const p = L.path(g, a, b);
    // vét cạn: thử mọi điểm gấp (cx, cy) với dạng ngang-dọc-ngang và dọc-ngang-dọc
    let brute = false; const free = (x, y) => x < 0 || y < 0 || x >= C || y >= R || g[y][x] < 0 || (x === a[0] && y === a[1]) || (x === b[0] && y === b[1]);
    const clearLine = (x0, y0, x1, y1) => { const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0); let x = x0, y = y0; while (x !== x1 || y !== y1) { x += dx; y += dy; if ((x !== x1 || y !== y1) && !free(x, y)) return false; if (x === x1 && y === y1 && !(x === b[0] && y === b[1]) && !free(x, y)) return false; } return true; };
    for (let k = -1; k <= Math.max(C, R) && !brute; k++) {
      if (k <= R) { const c1 = [a[0], k], c2 = [b[0], k]; if ((k === a[1] || free(...c1)) && (k === b[1] || free(...c2)) && clearLine(a[0], a[1], c1[0], c1[1]) && clearLine(c1[0], c1[1], c2[0], c2[1]) && clearLine(c2[0], c2[1], b[0], b[1])) brute = true; }
      if (k <= C && !brute) { const c1 = [k, a[1]], c2 = [k, b[1]]; if ((k === a[0] || free(...c1)) && (k === b[0] || free(...c2)) && clearLine(a[0], a[1], c1[0], c1[1]) && clearLine(c1[0], c1[1], c2[0], c2[1]) && clearLine(c2[0], c2[1], b[0], b[1])) brute = true; }
    }
    assert.equal(!!p, brute, 'khác vét cạn ở lần ' + t);
    if (p) { assert.ok(bends(p) <= 2); assert.ok(validPath(g, p)); assert.deepEqual(p[0], a); assert.deepEqual(p[p.length - 1], b); }
  }
});

test('trượt ô: 9 kiểu, giữ nguyên số ô, dồn đúng hướng, báo đúng các bước di chuyển', () => {
  const r = L.rng(5);
  for (let m = 0; m < L.GRAVITY_N; m++) for (let t = 0; t < 30; t++) {
    const g = L.blank(8, 6); for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) if (r() < 0.5) g[y][x] = Math.floor(r() * 5);
    const before = L.clone(g), mv = L.gravity(g, m);
    assert.deepEqual(g.flat().filter((v) => v >= 0).sort(), before.flat().filter((v) => v >= 0).sort());
    for (const [fx, fy, tx, ty] of mv) { assert.equal(g[ty][tx], before[fy][fx]); assert.ok(fx === tx || fy === ty, 'chỉ trượt theo một trục'); }
    const col = (x, y0, y1) => { const o = []; for (let y = y0; y <= y1; y++) o.push(g[y][x]); return o; }, row = (y, x0, x1) => g[y].slice(x0, x1 + 1);
    const packedEnd = (a) => { let seen = false; for (const v of a) { if (v >= 0) seen = true; else if (seen) return false; } return true; }; // trống ở đầu, đầy ở cuối
    const packedStart = (a) => packedEnd(a.slice().reverse());
    for (let x = 0; x < 8; x++) {
      if (m === 1) assert.ok(packedEnd(col(x, 0, 5))); if (m === 2) assert.ok(packedStart(col(x, 0, 5)));
      if (m === 5) { assert.ok(packedEnd(col(x, 0, 2))); assert.ok(packedStart(col(x, 3, 5))); }
      if (m === 6) { assert.ok(packedStart(col(x, 0, 2))); assert.ok(packedEnd(col(x, 3, 5))); }
    }
    for (let y = 0; y < 6; y++) {
      if (m === 3) assert.ok(packedStart(row(y, 0, 7))); if (m === 4) assert.ok(packedEnd(row(y, 0, 7)));
      if (m === 7) { assert.ok(packedEnd(row(y, 0, 3))); assert.ok(packedStart(row(y, 4, 7))); }
      if (m === 8) { assert.ok(packedStart(row(y, 0, 3))); assert.ok(packedEnd(row(y, 4, 7))); }
    }
    if (m === 0) { assert.deepEqual(g, before); assert.equal(mv.length, 0); }
  }
});

test('xoay bàn: chuyển vị + đổi hướng trượt cho kết quả tương đương', () => {
  const r = L.rng(9);
  for (let m = 0; m < 9; m++) { const g = L.blank(7, 5); for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) if (r() < 0.6) g[y][x] = Math.floor(r() * 4);
    const a = L.clone(g), b = L.transpose(g); L.gravity(a, m); L.gravity(b, L.TRANSPOSE_G[m]); assert.deepEqual(L.transpose(b), a, 'kiểu ' + m); assert.equal(L.TRANSPOSE_G[L.TRANSPOSE_G[m]], m); }
});

function replay(g0, mode, seq) { const g = L.clone(g0); for (const [a, b] of seq) { assert.equal(at(g, a), at(g, b), 'cùng loại'); assert.ok(L.path(g, a, b), 'nối được'); g[a[1]][a[0]] = g[b[1]][b[0]] = -1; L.gravity(g, mode); } return L.empty(g); }
test('bàn mới luôn giải được (đúng kiểu trượt của màn), mỗi loại số chẵn ô', () => {
  for (const d of L.DIFFS) for (let n = 0; n < 40; n += 3) {
    const s = L.levelSpec(d, n), res = L.generate(s.cols, s.rows, s.kinds, s.gravity, L.rng(1000 + n));
    assert.equal(res.g.length, s.rows); assert.equal(res.g[0].length, s.cols); assert.equal(L.count(res.g), s.cols * s.rows);
    const cnt = {}; res.g.flat().forEach((v) => (cnt[v] = (cnt[v] || 0) + 1)); for (const k in cnt) assert.equal(cnt[k] % 2, 0);
    assert.equal(Object.keys(cnt).length, s.kinds);
    assert.ok(res.solvable && replay(res.g, s.gravity, res.seq), d + ' màn ' + (n + 1) + ' giải được theo lời giải dựng sẵn');
    assert.ok(L.anyPair(res.g), 'có nước đi ngay từ đầu');
  }
});
test('xáo bàn: giữ đúng các con thú, vẫn giải được', () => {
  const r = L.rng(77);
  for (let m = 0; m < 9; m++) { const s = L.levelSpec('hard', 30), res = L.generate(s.cols, s.rows, s.kinds, m, r); const g = res.g;
    for (let i = 0; i < 18; i++) { const p = L.anyPair(g, r); if (!p) break; g[p[0][1]][p[0][0]] = g[p[1][1]][p[1][0]] = -1; L.gravity(g, m); }
    const bag = g.flat().filter((v) => v >= 0).sort().join(), occ = g.map((row) => row.map((v) => v >= 0));
    const seq = L.shuffle(g, r, m); assert.ok(seq); assert.equal(g.flat().filter((v) => v >= 0).sort().join(), bag); assert.deepEqual(g.map((row) => row.map((v) => v >= 0)), occ);
    assert.ok(L.anyPair(g)); assert.ok(replay(g, m, seq), 'bàn sau khi xáo giải được'); }
});
test('độ khó khác nhau rõ ràng và tăng dần theo màn', () => {
  const e = L.levelSpec('easy', 0), n = L.levelSpec('normal', 0), h = L.levelSpec('hard', 0);
  assert.ok(e.cols * e.rows < n.cols * n.rows && n.cols * n.rows < h.cols * h.rows);
  assert.ok(e.kinds < n.kinds && n.kinds < h.kinds);
  assert.ok(e.time / (e.cols * e.rows) > n.time / (n.cols * n.rows) && n.time / (n.cols * n.rows) > h.time / (h.cols * h.rows));
  assert.ok(e.hints > n.hints && n.hints > h.hints && e.mixes > h.mixes); assert.ok(e.bonus > n.bonus && h.bonus === 0 && h.wrongPen > 0);
  assert.equal(e.gravity, 0); assert.ok(h.gravity > 0, 'Khó: màn nào cũng trượt');
  for (const d of L.DIFFS) { const a = L.levelSpec(d, 0), b = L.levelSpec(d, 35), c = L.levelSpec(d, 60); assert.ok(b.time < a.time && b.kinds > a.kinds); assert.ok(c.time <= b.time); }
  const used = new Set(); for (let i = 0; i < 36; i++) used.add(L.gravityFor('normal', i)); assert.equal(used.size, 9, 'Thường dùng đủ 9 kiểu trượt');
  for (let i = 0; i < 36; i++) assert.ok([0, 1, 2, 3, 4].includes(L.gravityFor('easy', i)), 'Dễ chỉ trượt 4 hướng đơn giản');
  assert.equal(L.stars(50, 100), 3); assert.equal(L.stars(25, 100), 2); assert.equal(L.stars(5, 100), 1); assert.equal(L.stars(32, 100, 'hard'), 3); assert.equal(L.stars(32, 100, 'normal'), 2);
  assert.ok(L.matchScore(5) > L.matchScore(1) && L.matchScore(1, 2) === 2 * L.matchScore(1));
});
test('game.json: đủ trường, nhiều thành tích, không nhắc tên game khác', () => {
  const meta = JSON.parse(fs.readFileSync(new URL('../games/noi-thu/game.json', import.meta.url)));
  for (const k of ['name', 'name_en', 'desc', 'desc_en', 'help', 'help_en', 'controls', 'achievements', 'players']) assert.ok(meta[k] != null, k);
  assert.ok(meta.achievements.length >= 8 && meta.achievements.length <= 10); assert.deepEqual(meta.players, [1, 2]);
  const src = ['game.json', 'main.js', 'logic.js', 'art.js'].map((f) => fs.readFileSync(new URL('../games/noi-thu/' + f, import.meta.url), 'utf8')).join('\n').toLowerCase();
  for (const bad of ['pikachu', 'onet', 'pokemon', 'mahjong']) assert.ok(!src.includes(bad), bad);
  const main = fs.readFileSync(new URL('../games/noi-thu/main.js', import.meta.url), 'utf8');
  for (const id of meta.achievements.map((a) => a.id)) assert.ok(main.includes("unlock('" + id + "')"), 'thành tích ' + id + ' có cách mở');
});
