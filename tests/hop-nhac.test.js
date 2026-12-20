import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROWS, ALBUMS, PER, INSTR, level, empty, check, starsFor, encode, decode } from '../games/hop-nhac/songs.js';

test('hop-nhac: 40 giai điệu hợp lệ, tất định, kết ở nốt Đô', () => {
  const names = new Set();
  for (let a = 0; a < ALBUMS.length; a++) for (let i = 0; i < PER; i++) {
    const L = level(a, i), L2 = level(a, i);
    assert.equal(encode(L.g), encode(L2.g));
    assert.ok(L.cols >= 4 && L.cols <= 16);
    names.add(L.name.vi);
    L.g.forEach((col, c) => {
      const n = col.filter(Boolean).length;
      assert.ok(n <= (L.poly ? 2 : 1), `${a}-${i} cột ${c} có ${n} nốt`);
      col.forEach((on, r) => { if (on) assert.ok(L.range.includes(r) || L.poly, `${a}-${i} nốt ngoài tầm`); });
    });
    assert.ok(L.g[0].some(Boolean), 'nhịp đầu phải có nốt');
    const last = L.g[L.cols - 1]; assert.ok(last[0] || last[7], `${a}-${i} không kết ở Đô`);
    assert.ok(L.g.filter((c) => c.some(Boolean)).length >= Math.ceil(L.cols * 0.7));
  }
  assert.equal(names.size, ALBUMS.length * PER);
});
test('hop-nhac: kiểm tra, sao, mã hóa băng', () => {
  const L = level(2, 5), mine = empty(L.cols);
  assert.ok(!check(mine, L.g).every(Boolean));
  for (let c = 0; c < L.cols; c++) mine[c] = L.g[c].slice();
  assert.ok(check(mine, L.g).every(Boolean));
  assert.equal(starsFor(1, 0), 3); assert.equal(starsFor(3, 0), 2); assert.equal(starsFor(5, 0), 1); assert.equal(starsFor(1, 1), 2); assert.equal(starsFor(9, 4), 1);
  assert.equal(encode(decode(encode(L.g), L.cols)), encode(L.g));
  assert.equal(decode('', 16).length, 16); assert.equal(decode('', 16)[0].length, ROWS);
  // nhạc cụ cuối mở được bằng số sao tối đa
  assert.ok(INSTR.every((it) => it.need <= ALBUMS.length * PER * 3));
  assert.ok(ALBUMS.every((A, k) => k === 0 || A.need <= k * PER * 3 * 0.75));
});
