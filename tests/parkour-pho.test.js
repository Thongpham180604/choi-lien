import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, readdirSync } from 'node:fs';

const dir = new URL('../games/parkour-pho/', import.meta.url);
const src = readFileSync(new URL('main.js', dir), 'utf8');
const meta = JSON.parse(readFileSync(new URL('game.json', dir), 'utf8'));

test('thành tích khai báo khớp với Hub.unlock trong mã', () => {
  const used = new Set([...src.matchAll(/Hub\.unlock\('([a-z0-9]+)'\)/g)].map((m) => m[1]));
  const decl = new Set(meta.achievements.map((a) => a.id));
  for (const id of used) assert.ok(decl.has(id), 'chưa khai báo ' + id);
  for (const id of decl) assert.ok(used.has(id), 'không dùng ' + id);
  assert.ok(decl.size >= 6 && decl.size <= 10);
});
test('game.json đủ trường song ngữ và gói nhỏ hơn 1MB', () => {
  for (const k of ['name', 'name_en', 'desc', 'desc_en', 'help', 'help_en']) assert.ok(meta[k] && meta[k].length > 3, k);
  for (const k of ['keyboard', 'keyboard_en', 'touch', 'touch_en']) assert.ok(meta.controls[k], k);
  assert.equal(meta.order, 257);
  const size = readdirSync(dir).reduce((s, f) => s + statSync(new URL(f, dir)).size, 0);
  assert.ok(size < 1e6, 'size ' + size);
});
test('mái nhà đủ dài so với cú nhảy dài nhất ở tốc độ tối đa', () => {
  // cú nhảy dài nhất ~ 1.05 s bay; sinh màn đảm bảo mái >= v * 1.15
  assert.match(src, /Math\.max\(v \* 1\.15/);
  assert.match(src, /x > b\.x1 - 250/, 'không đặt chướng ngại sát mép mái');
});
