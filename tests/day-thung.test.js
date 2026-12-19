// Đẩy Thùng: mọi màn đều giải được (BFS theo vị trí thùng + vùng người đứng tới được)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../games/day-thung/main.js', import.meta.url), 'utf8');
const LV = JSON.parse(src.match(/LV = (\[\[.*?\]\]);/s)[1]);
function solvable(str) { const rows = str.split('\n'), w = rows[0].length, cells = rows.join(''), wall = [...cells].map((c) => c === '#'), goal = [...cells].map((c) => '.*+'.includes(c));
  const box0 = [], p0 = [...cells].findIndex((c) => '@+'.includes(c)); [...cells].forEach((c, i) => { if ('$*'.includes(c)) box0.push(i); });
  const dead = [...cells].map((c, i) => !wall[i] && !goal[i] && ((wall[i - 1] || wall[i + 1]) && (wall[i - w] || wall[i + w])));
  const reach = (p, bs) => { const set = new Set([p]), q = [p]; for (let i = 0; i < q.length; i++) for (const d of [1, -1, w, -w]) { const n = q[i] + d; if (!wall[n] && !bs.has(n) && !set.has(n)) { set.add(n); q.push(n); } } return set; };
  const key = (r, bs) => Math.min(...r) + '|' + [...bs].sort((a, b) => a - b).join(',');
  const start = new Set(box0), seen = new Set([key(reach(p0, start), start)]), q = [[p0, start]];
  for (let i = 0; i < q.length && i < 400000; i++) { const [p, bs] = q[i]; if ([...bs].every((b) => goal[b])) return true; const r = reach(p, bs);
    for (const b of bs) for (const d of [1, -1, w, -w]) { if (!r.has(b - d)) continue; const t = b + d; if (wall[t] || bs.has(t) || dead[t]) continue; const nb = new Set(bs); nb.delete(b); nb.add(t); const k = key(reach(b, nb), nb); if (!seen.has(k)) { seen.add(k); q.push([b, nb]); } } }
  return false; }
test('đẩy thùng: mọi màn giải được', () => {
  assert.ok(LV.length >= 20);
  LV.forEach(([str], i) => assert.ok(solvable(str), 'màn ' + (i + 1) + ' không giải được'));
});
