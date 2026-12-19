// Ô Nhị Phân: mọi màn có lời giải hợp luật và lời giải là duy nhất (không bắt người chơi đoán)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../games/nhi-phan/main.js', import.meta.url), 'utf8');
const LV = JSON.parse(src.match(/LV = (\{.*?\});/s)[1]);
function count(str, cap = 2) { const n = Math.round(Math.sqrt(str.length)), g = [...str].map((c) => (c === '.' ? -1 : +c)); let found = 0;
  const okLine = (get) => { let c0 = 0, c1 = 0; for (let j = 0; j < n; j++) { const v = get(j); if (v === 0) c0++; if (v === 1) c1++; if (j >= 2 && v >= 0 && get(j - 1) === v && get(j - 2) === v) return false; } return c0 <= n / 2 && c1 <= n / 2; };
  const okAt = (i) => { const y = (i / n) | 0, x = i % n; return okLine((j) => g[y * n + j]) && okLine((j) => g[j * n + x]); };
  const uniq = () => { const rows = new Set(), cols = new Set(); for (let k = 0; k < n; k++) { rows.add(g.slice(k * n, k * n + n).join('')); cols.add([...Array(n).keys()].map((j) => g[j * n + k]).join('')); } return rows.size === n && cols.size === n; };
  (function rec(i) { if (found >= cap) return; if (i === n * n) { if (uniq()) found++; return; } if (g[i] >= 0) { if (okAt(i)) rec(i + 1); return; } for (const v of [0, 1]) { g[i] = v; if (okAt(i)) rec(i + 1); } g[i] = -1; })(0);
  return found; }
test('nhị phân: mỗi màn có đúng một lời giải', () => {
  for (const [m, list] of Object.entries(LV)) list.forEach((str, i) => { const c = count(str); assert.ok(c >= 1, m + ' màn ' + (i + 1) + ' vô nghiệm'); assert.equal(c, 1, m + ' màn ' + (i + 1) + ' có nhiều lời giải'); });
});
