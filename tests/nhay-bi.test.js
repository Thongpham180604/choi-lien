// Nhảy Bi: mọi màn có thể kết thúc với đúng một viên bi
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../games/nhay-bi/main.js', import.meta.url), 'utf8');
const LV = JSON.parse(src.match(/const LV = (\[.*?\]);/s)[1]);
const N = 7, ok = (x, y) => x >= 0 && y >= 0 && x < N && y < N && ((x >= 2 && x <= 4) || (y >= 2 && y <= 4));
function solvable(b) { const bad = new Set();
  return (function rec(b, left) { if (left === 1) return true; const k = b.join(''); if (bad.has(k)) return false;
    for (let c = 0; c < N * N; c++) if (b[c]) { const x = c % N, y = (c / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const tx = x + 2 * dx, ty = y + 2 * dy, m = (y + dy) * N + x + dx, t = ty * N + tx; if (ok(tx, ty) && b[m] && !b[t]) { const n = b.slice(); n[c] = 0; n[m] = 0; n[t] = 1; if (rec(n, left - 1)) return true; } } }
    bad.add(k); return false; })(b, b.filter(Boolean).length); }
test('nhảy bi: mọi màn giải được', () => { assert.ok(LV.length >= 30); LV.forEach((s, i) => assert.ok(solvable([...s].map(Number)), 'màn ' + (i + 1))); });
