import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Đọc khối DATA trong main.js của một game giải đố (JSON thuần)
const dataOf = (slug) => JSON.parse(/^const DATA = (\{.*\});$/m.exec(readFileSync(new URL('../games/' + slug + '/main.js', import.meta.url), 'utf8'))[1]);
const vis = (a) => { let m = 0, k = 0; for (const v of a) if (v > m) { m = v; k++; } return k; };

test('Tòa Nhà: 90 màn – lời giải là hình vuông Latin, khớp mọi số bên lề và mọi ô cho sẵn', () => {
  const D = dataOf('toa-nha'); let n = 0;
  for (const [m, size] of [['s4', 4], ['s5', 5], ['s6', 6]]) {
    assert.equal(D[m].length, 30);
    D[m].forEach((L, i) => { const s = [...L.s].map(Number), c = [...L.c].map(Number), g = [...L.g].map(Number); n++;
      for (let k = 0; k < size; k++) { const row = s.slice(k * size, k * size + size), col = [...Array(size)].map((_, y) => s[y * size + k]);
        assert.equal(new Set(row).size, size, `${m}#${i} hàng ${k}`); assert.equal(new Set(col).size, size, `${m}#${i} cột ${k}`); }
      for (let k = 0; k < 4 * size; k++) { if (!c[k]) continue; const side = (k / size) | 0, j = k % size; let a;
        if (side === 0) a = [...Array(size)].map((_, y) => s[y * size + j]); else if (side === 1) a = [...Array(size)].map((_, y) => s[(size - 1 - y) * size + j]); else if (side === 2) a = s.slice(j * size, j * size + size); else a = s.slice(j * size, j * size + size).reverse();
        assert.equal(vis(a), c[k], `${m}#${i} gợi ý ${k}`); }
      g.forEach((v, k) => { if (v) assert.equal(v, s[k], `${m}#${i} ô cho sẵn ${k}`); }); });
  }
  assert.equal(n, 90);
});

test('Bộ khung dùng chung trong nhóm g5 giống hệt nhau ở mọi game (mỗi game tự chạy độc lập)', () => {
  const groups = { 'puzzle.js': ['toa-nha', 'xoa-trung', 'tong-vi-tri', 'nhiet-ke', 'hai-quan', 'to-diem', 'lan-khoi', 'o-vung', 'tong-o', 'nam-cham'],
    'arcade.js': ['lan-tuyet', 'vong-dom-dom', 'ban-bong-bay', 'xe-doi-doc', 'nhay-hanh-tinh', 'lo-cot-xoay', 'be-ghi-tau', 'boi-ban', 'nhay-du', 'lan-ngoc'],
    'turns.js': ['bi-a', 'phi-tieu', 'lan-ki', 'bi-da-bang', 'ban-bi', 'bi-sat', 'nem-tui', 'nem-vong', 'thia-lia', 'phao-binh'],
    'board.js': ['kim-tu-thap', 'bon-dac-diem', 'caro-long', 'co-truot', 'den-giao-thong', 'trat-tu'] };
  for (const [f, slugs] of Object.entries(groups)) { const ref = readFileSync(new URL('../games/' + slugs[0] + '/' + f, import.meta.url), 'utf8');
    for (const s of slugs) assert.equal(readFileSync(new URL('../games/' + s + '/' + f, import.meta.url), 'utf8'), ref, s + '/' + f); }
});
