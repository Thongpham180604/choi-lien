// Tranh Bí Ẩn: mọi tranh giải được hoàn toàn bằng suy luận theo từng hàng/cột (không phải đoán)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../games/tranh-an/main.js', import.meta.url), 'utf8');
const LV = JSON.parse(src.match(/LV = (\{.*?\});/s)[1]);
const clues = (a) => { const o = []; let c = 0; for (const v of a) { if (v) c++; else if (c) { o.push(c); c = 0; } } if (c) o.push(c); return o; };
function lineSolve(line, cl) { // line: -1 chưa biết, 0 trống, 1 tô → trả về dòng đã suy ra được thêm
  const n = line.length, can0 = new Array(n).fill(false), can1 = new Array(n).fill(false), cur = new Array(n).fill(0);
  (function place(k, start) { if (k === cl.length) { for (let i = start; i < n; i++) if (line[i] === 1) return; for (let i = 0; i < n; i++) { if (i >= start) cur[i] = 0; (cur[i] ? can1 : can0)[i] = true; } return; }
    for (let s = start; s + cl[k] <= n; s++) { let ok = true; for (let i = start; i < s; i++) if (line[i] === 1) { ok = false; break; } if (!ok) break;
      for (let i = s; i < s + cl[k]; i++) if (line[i] === 0) { ok = false; break; } if (!ok) continue; if (s + cl[k] < n && line[s + cl[k]] === 1) continue;
      for (let i = start; i < s; i++) cur[i] = 0; for (let i = s; i < s + cl[k]; i++) cur[i] = 1; if (s + cl[k] < n) cur[s + cl[k]] = 0; place(k + 1, s + cl[k] + 1); } })(0, 0);
  return line.map((v, i) => (v >= 0 ? v : can1[i] && !can0[i] ? 1 : can0[i] && !can1[i] ? 0 : -1)); }
function logical(pic) { const n = Math.round(Math.sqrt(pic.length)), sol = [...pic].map((c) => (c === '#' ? 1 : 0)), g = new Array(n * n).fill(-1);
  const R = [...Array(n).keys()].map((y) => clues(sol.slice(y * n, y * n + n))), C = [...Array(n).keys()].map((x) => clues([...Array(n).keys()].map((y) => sol[y * n + x])));
  for (let changed = true; changed;) { changed = false;
    for (let y = 0; y < n; y++) { const l = lineSolve(g.slice(y * n, y * n + n), R[y]); l.forEach((v, x) => { if (g[y * n + x] !== v) { g[y * n + x] = v; changed = true; } }); }
    for (let x = 0; x < n; x++) { const l = lineSolve([...Array(n).keys()].map((y) => g[y * n + x]), C[x]); l.forEach((v, y) => { if (g[y * n + x] !== v) { g[y * n + x] = v; changed = true; } }); } }
  return g.every((v, i) => v === sol[i]); }
test('tranh bí ẩn: mọi tranh suy luận ra được', () => {
  for (const [m, list] of Object.entries(LV)) list.forEach(([name, pic], i) => assert.ok(logical(pic), m + ' tranh ' + (i + 1) + ' (' + name + ') phải đoán'));
});
