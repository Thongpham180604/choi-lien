import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, SENTENCES, norm, genWords, genSentences, genWeak, genCustom, wordOk, charStates, result, consistency, rank } from '../games/luyen-go/logic.js';

function rng(seed) { return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); }
test('kho từ và câu đủ lớn, không rỗng, dạng NFC', () => {
  assert.ok(WORDS.vi.length >= 250 && WORDS.en.length >= 500);
  assert.ok(SENTENCES.vi.length >= 50 && SENTENCES.en.length >= 50);
  for (const l of ['vi', 'en']) {
    for (const w of WORDS[l]) { assert.ok(w && !/\s/.test(w), w); assert.equal(w, w.normalize('NFC')); }
    for (const s of SENTENCES[l]) assert.match(s, /[.!?]$/, s);
  }
});
test('tạo bài: đủ số từ, có dấu câu/số khi bật', () => {
  const r = rng(1);
  assert.equal(genWords('vi', 50, {}, r).length, 50);
  const p = genWords('en', 200, { punct: true, numbers: true }, r);
  assert.ok(p.some((w) => /[.,]/.test(w)));
  assert.ok(p.some((w) => /^\d+$/.test(w)));
  assert.match(p[0], /^[A-Z0-9"(]/);
  assert.match(p[p.length - 1], /[.?!]$/);
  const s = genSentences('vi', 3, r);
  assert.ok(s.length >= 6);
  assert.ok(genWeak('en', ['q', 'z'], 30, r).every((w) => /[qz]/.test(w)));
  assert.deepEqual(genCustom('  xin   chào\nbạn  '), ['xin', 'chào', 'bạn']);
});
test('so khớp có dấu, và chế độ cho phép gõ không dấu', () => {
  assert.equal(wordOk('Việt', 'Việt', false), true);
  assert.equal(wordOk('Viet', 'Việt', false), false);
  assert.equal(wordOk('Viet', 'Việt', true), true);
  assert.equal(wordOk('Vie', 'Việt', true), false);
  assert.deepEqual(charStates('cqtx', 'cat', false), ['ok', 'bad', 'ok', 'extra']);
  assert.deepEqual(charStates('c', 'cat', false), ['ok', 'todo', 'todo']);
  assert.equal(norm('Đường'), 'Duong');
});
test('tính tốc độ: 60 giây gõ đúng 10 từ 4 chữ = 10 wpm', () => {
  const words = Array.from({ length: 10 }, () => ({ target: 'test', typed: 'test', done: true }));
  const r = result({ words, secs: 60, keys: { ok: 50, bad: 0 } });
  assert.equal(r.wpm, 10); assert.equal(r.raw, 10); assert.equal(r.acc, 100); assert.equal(r.cpm, 50); assert.equal(r.wordsOk, 10);
});
test('từ sai không được tính vào wpm nhưng vẫn tính vào raw; đếm lỗi', () => {
  const words = [{ target: 'hello', typed: 'hello', done: true }, { target: 'world', typed: 'wrld', done: true }, { target: 'abc', typed: 'abcd', done: true }];
  const r = result({ words, secs: 12, keys: { ok: 14, bad: 2 } });
  assert.equal(r.wpm, round(6 / 5 / 0.2));
  assert.equal(r.raw, round((6 + 5 + 5) / 5 / 0.2));
  assert.equal(r.wordsBad, 2); assert.equal(r.extra, 1);
  assert.equal(r.acc, 87.5);
});
function round(x) { return Math.round(x * 10) / 10; }
test('độ đều tay và xếp loại', () => {
  assert.equal(consistency([50, 50, 50]), 100);
  assert.ok(consistency([10, 90, 20, 80]) < 50);
  assert.equal(rank(105)[2], 'Siêu tốc'); assert.equal(rank(10)[2], 'Mới tập');
});
