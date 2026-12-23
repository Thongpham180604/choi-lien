// Chiến Hồn: index.html phải nạp sẵn (modulepreload) đúng toàn bộ cây import tĩnh của main.js – thiếu file nào thì
// file đó chỉ được tải sau khi mô-đun cha về (thêm một vòng mạng trước khi vào menu); thừa file thì tải phí.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'games', 'chien-hon');
const RX = /(?:^|[;\s})])(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?['"](\.\/[^'"\s]+\.js)['"]/g;
test('modulepreload = cây import tĩnh của main.js', () => {
  const seen = new Set(['main.js']), q = ['main.js'];
  while (q.length) { const src = fs.readFileSync(path.join(DIR, q.shift()), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of src.matchAll(RX)) { const d = m[1].slice(2); if (!seen.has(d)) { seen.add(d); q.push(d); } } }
  seen.delete('main.js');
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  const pre = new Set([...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]));
  assert.deepEqual([...pre].sort(), [...seen].sort());
});
