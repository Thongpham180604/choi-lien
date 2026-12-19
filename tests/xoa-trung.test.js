import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const dataOf = (slug) => JSON.parse(/^const DATA = (\{.*\});$/m.exec(readFileSync(new URL('../games/' + slug + '/main.js', import.meta.url), 'utf8'))[1]);

test('Xoá Số Trùng: 90 màn – lời giải không còn số trùng, ô đen không kề nhau, ô trắng liền một khối', () => {
  const D = dataOf('xoa-trung');
  for (const [m, n] of [['s5', 5], ['s6', 6], ['s8', 8]]) D[m].forEach((L, i) => {
    const g = [...L.g].map(Number), s = [...L.s].map(Number), nb = (c) => { const x = c % n, y = (c / n) | 0, o = []; if (x) o.push(c - 1); if (x < n - 1) o.push(c + 1); if (y) o.push(c - n); if (y < n - 1) o.push(c + n); return o; };
    for (let k = 0; k < n; k++) { const r = [], c = []; for (let j = 0; j < n; j++) { if (!s[k * n + j]) r.push(g[k * n + j]); if (!s[j * n + k]) c.push(g[j * n + k]); }
      assert.equal(new Set(r).size, r.length, `${m}#${i} hàng ${k}`); assert.equal(new Set(c).size, c.length, `${m}#${i} cột ${k}`); }
    for (let c = 0; c < n * n; c++) if (s[c]) for (const d of nb(c)) assert.ok(!s[d], `${m}#${i} ô đen kề nhau ${c}`);
    const st = s.indexOf(0), seen = new Set([st]), q = [st]; while (q.length) for (const d of nb(q.pop())) if (!s[d] && !seen.has(d)) { seen.add(d); q.push(d); }
    assert.equal(seen.size, s.filter((v) => !v).length, `${m}#${i} ô trắng bị chia cắt`); });
});
