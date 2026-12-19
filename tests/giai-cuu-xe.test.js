// Giải Cứu Xe: mọi màn giải được và số nước chuẩn không thấp hơn lời giải tối ưu (để 3 sao luôn khả thi)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../games/giai-cuu-xe/main.js', import.meta.url), 'utf8');
const LV = JSON.parse(src.match(/LV = (\[\[.*?\]\]);/s)[1]);
const N = 6;
function cars(g) { const o = {}; [...g].forEach((ch, i) => { if (ch !== '.') (o[ch] = o[ch] || []).push(i); }); return Object.entries(o).map(([ch, c]) => ({ ch, c, h: c.length > 1 && c[1] - c[0] === 1 })); }
function solve(start) { // BFS: một lần trượt (bao xa cũng được) = 1 nước
  const seen = new Map([[start, 0]]), q = [start];
  for (let i = 0; i < q.length; i++) { const g = q[i], d = seen.get(g); if (g[16] === 'A' && g[17] === 'A') return d;
    for (const { ch, c, h } of cars(g)) { const st = h ? 1 : N; for (const dir of [-1, 1]) { const a = [...g]; let cells = c.slice();
      for (;;) { const head = dir < 0 ? cells[0] - st : cells[cells.length - 1] + st; if (head < 0 || head >= N * N || (h && ((head / N) | 0) !== ((cells[0] / N) | 0)) || a[head] !== '.') break;
        cells.forEach((k) => (a[k] = '.')); cells = cells.map((k) => k + dir * st); cells.forEach((k) => (a[k] = ch)); const s = a.join(''); if (!seen.has(s)) { seen.set(s, d + 1); q.push(s); } } } } }
  return -1; }
test('giải cứu xe: mọi màn có lời giải, chuẩn ≥ tối ưu', () => {
  assert.ok(LV.length >= 30);
  LV.forEach(([g, par], i) => { assert.equal(g.length, 36); const best = solve(g); assert.ok(best > 0, 'màn ' + (i + 1) + ' không giải được'); assert.ok(par >= best, 'màn ' + (i + 1) + ': chuẩn ' + par + ' < tối ưu ' + best); });
});
