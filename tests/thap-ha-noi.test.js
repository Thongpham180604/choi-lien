// Tháp Hà Nội: công thức số nước tối thiểu (chế độ Xáo trộn) khớp với BFS
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../games/thap-ha-noi/main.js', import.meta.url), 'utf8');
const optimal = new Function('return ' + src.match(/function optimal[^\n]*/)[0])();
function bfs(pos, n) { const enc = (p) => p.slice(1).join(''), goal = '2'.repeat(n), seen = new Map([[enc(pos), 0]]), q = [pos];
  for (let i = 0; i < q.length; i++) { const p = q[i], d = seen.get(enc(p)); if (enc(p) === goal) return d; const top = [0, 0, 0].map((_, k) => { for (let x = 1; x <= n; x++) if (p[x] === k) return x; return 99; });
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b && top[a] < top[b]) { const np = p.slice(); np[top[a]] = b; const k = enc(np); if (!seen.has(k)) { seen.set(k, d + 1); q.push(np); } } }
  return -1; }
test('tháp hà nội: số nước tối thiểu đúng với mọi thế ngẫu nhiên', () => {
  for (let t = 0; t < 300; t++) { const n = 1 + (t % 6), pos = [0]; for (let d = 1; d <= n; d++) pos.push(Math.floor(Math.random() * 3)); assert.equal(optimal(pos, n, 2), bfs(pos, n), JSON.stringify(pos)); }
});
