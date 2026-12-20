import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const dir = new URL('../games/danh-bong-chay/', import.meta.url).pathname;
const meta = JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8'));
const src = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');

test('danh-bong-chay: game.json đầy đủ trường và song ngữ', () => {
  for (const k of ['name', 'name_en', 'desc', 'desc_en', 'cat', 'duration', 'help', 'help_en', 'controls', 'achievements', 'order', 'players']) assert.ok(meta[k] != null, 'thiếu ' + k);
  assert.ok(meta.order >= 230 && meta.order <= 239);
  assert.ok(meta.achievements.length >= 6 && meta.achievements.length <= 10);
  for (const a of meta.achievements) for (const k of ['id', 'name', 'name_en', 'desc', 'desc_en']) assert.ok(a[k], a.id + ' thiếu ' + k);
});
test('danh-bong-chay: mọi thành tựu đều được mở trong mã và ngược lại', () => {
  const used = new Set([...src.matchAll(/Hub\.unlock\('([a-z0-9]+)'\)/g)].map((m) => m[1]));
  const ids = new Set(meta.achievements.map((a) => a.id));
  for (const id of ids) assert.ok(used.has(id), 'chưa unlock: ' + id);
  for (const id of used) assert.ok(ids.has(id), 'unlock lạ: ' + id);
});
test('danh-bong-chay: tệp cần thiết có mặt và gọn nhẹ', () => {
  let total = 0;
  for (const f of ['index.html', 'cover.svg', 'main.js', 'ak.js', 'style.css']) { assert.ok(fs.existsSync(path.join(dir, f)), f); }
  for (const f of fs.readdirSync(dir)) total += fs.statSync(path.join(dir, f)).size;
  assert.ok(total < 1024 * 1024, 'quá 1 MB');
  assert.ok(src.includes('window.__t'));
});
