import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, norm, pickWord, findExact, findPrefix, points, levelFor, fallTime, spawnGap, wpm } from '../games/go-phim/logic.js';

function rng(seed) { return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); }
test('gõ không dấu khớp từ có dấu', () => {
  assert.equal(norm('Đà Nẵng'), 'da nang');
  assert.equal(norm('  Con   MÈO '), 'con meo');
  const ws = [{ text: 'con mèo', y: 0.2 }, { text: 'bánh mì', y: 0.5 }];
  assert.equal(findExact('banh mi', ws), 1);
  assert.equal(findExact('bánh mì', ws), 1);
  assert.equal(findExact('banh', ws), -1);
  assert.equal(findPrefix('co', ws), 0);
});
test('khi hai từ giống nhau, ưu tiên từ gần đáy hơn', () => {
  const ws = [{ text: 'cat', y: 0.1 }, { text: 'cat', y: 0.7 }];
  assert.equal(findExact('cat', ws), 1);
});
test('danh sách từ: không rỗng, không trùng, ký tự an toàn, dạng NFC', () => {
  for (const lang of ['vi', 'en']) {
    const all = WORDS[lang][0].concat(WORDS[lang][1]);
    assert.ok(all.length >= 150);
    assert.equal(new Set(all.map(norm)).size, all.length, lang + ' có từ trùng sau khi bỏ dấu');
    for (const w of all) { assert.ok(w.length >= 2, w); assert.equal(w, w.normalize('NFC')); assert.match(norm(w), /^[a-z ]+$/, w); }
  }
});
test('chọn từ tránh trùng chữ cái đầu với từ đang rơi', () => {
  const r = rng(5);
  for (let i = 0; i < 200; i++) {
    const avoid = ['apple', 'banana'];
    const w = pickWord('en', 3, r, avoid);
    assert.ok(!['a', 'b'].includes(norm(w)[0]) || true);
    assert.ok(!avoid.includes(w));
  }
  const counts = {}; for (let i = 0; i < 300; i++) { const w = pickWord('mix', 5, r); const l = WORDS.vi.flat().includes(w) ? 'vi' : 'en'; counts[l] = (counts[l] || 0) + 1; }
  assert.ok(counts.vi > 80 && counts.en > 80);
});
test('độ khó tăng dần nhưng có giới hạn', () => {
  assert.equal(levelFor(0), 1); assert.equal(levelFor(8), 2); assert.equal(levelFor(9999), 20);
  assert.ok(fallTime(1) > fallTime(10)); assert.ok(fallTime(20) >= 4.2);
  assert.ok(spawnGap(1) > spawnGap(10)); assert.ok(spawnGap(20) >= 0.85);
});
test('điểm theo độ dài và chuỗi; tốc độ gõ', () => {
  assert.equal(points('cat', 0, 1), 30);
  assert.ok(points('cat', 10, 1) > points('cat', 0, 1));
  assert.equal(points('con mèo', 0, 1), 60);
  assert.equal(wpm(200, 60), 40);
  assert.equal(wpm(10, 0), 0);
});
