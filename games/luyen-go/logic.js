// Luyện Gõ Phím – tạo bài gõ và tính kết quả (thuần, kiểm thử được).
import { WORDS, SENTENCES } from './words.js';
export { WORDS, SENTENCES };

export function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D'); }
const pick = (a, r) => a[Math.floor(r() * a.length)];
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

// Danh sách từ ngẫu nhiên; tùy chọn thêm dấu câu (viết hoa đầu câu, , . ? !) và số.
export function genWords(lang, n, opt = {}, r = Math.random) {
  const src = WORDS[lang], out = [];
  let newSentence = true;
  for (let i = 0; i < n; i++) {
    let w = pick(src, r);
    // tránh lặp lại ngay từ vừa gõ
    if (out.length && norm(out[out.length - 1]).toLowerCase().replace(/[^a-z]/g, '') === norm(w)) w = pick(src, r);
    if (opt.numbers && r() < 0.12) w = String(Math.floor(r() * (r() < 0.5 ? 100 : 10000)));
    if (opt.punct) {
      if (newSentence) { w = cap(w); newSentence = false; }
      const k = r();
      if (k < 0.08) { w += '.'; newSentence = true; } else if (k < 0.14) w += ','; else if (k < 0.16) { w += '?'; newSentence = true; } else if (k < 0.17) { w += '!'; newSentence = true; }
      else if (k < 0.18) w = '"' + w + '"'; else if (k < 0.19) w = '(' + w + ')';
    }
    out.push(w);
  }
  if (opt.punct && !/[.?!]$/.test(out[out.length - 1])) out[out.length - 1] += '.';
  return out;
}
// Câu: lấy ngẫu nhiên các câu không trùng nhau, trả về danh sách từ.
export function genSentences(lang, count, r = Math.random) {
  const src = SENTENCES[lang], idx = src.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const words = [];
  for (let i = 0; i < count; i++) words.push(...src[idx[i % idx.length]].split(/\s+/));
  return words;
}
// Luyện phím hay sai: ưu tiên những từ chứa các ký tự đó.
export function genWeak(lang, chars, n, r = Math.random) {
  const want = [...new Set(chars.map((c) => c.toLowerCase()))].filter(Boolean);
  const pool = WORDS[lang].filter((w) => want.some((c) => w.toLowerCase().includes(c)));
  const src = pool.length >= 8 ? pool : WORDS[lang];
  return Array.from({ length: n }, () => pick(src, r));
}
// Văn bản tự nhập
export function genCustom(text) { return String(text || '').normalize('NFC').trim().split(/\s+/).filter(Boolean).slice(0, 1000); }

const same = (a, b, lenient) => a === b || (lenient && norm(a) === norm(b));
export function wordOk(typed, target, lenient) { return typed.length === target.length && [...typed].every((c, i) => same(c, target[i], lenient)); }
// So từng ký tự để tô màu: ok | bad | extra; phần còn thiếu là 'todo'
export function charStates(typed, target, lenient) {
  const out = [];
  for (let i = 0; i < Math.max(typed.length, target.length); i++) {
    if (i >= typed.length) out.push('todo');
    else if (i >= target.length) out.push('extra');
    else out.push(same(typed[i], target[i], lenient) ? 'ok' : 'bad');
  }
  return out;
}
// Đếm ký tự của một từ đã gõ xong
export function countWord(typed, target, lenient) {
  let ok = 0, bad = 0, extra = 0, missed = 0;
  const st = charStates(typed, target, lenient);
  for (const s of st) { if (s === 'ok') ok++; else if (s === 'bad') bad++; else if (s === 'extra') extra++; else missed++; }
  return { ok, bad, extra, missed };
}
// Kết quả. words: [{ target, typed, done }]; secs: thời gian; keys: { ok, bad } phím đúng/sai; samples: raw wpm mỗi giây
export function result({ words, secs, keys = { ok: 0, bad: 0 }, samples = [], lenient = false }) {
  let correctChars = 0, rawChars = 0, ok = 0, bad = 0, extra = 0, missed = 0, wordsOk = 0, wordsBad = 0;
  for (const w of words) {
    if (!w.typed && !w.done) continue;
    const c = countWord(w.typed, w.target, lenient);
    ok += c.ok; bad += c.bad; extra += c.extra;
    const space = w.done ? 1 : 0;
    rawChars += w.typed.length + space;
    if (wordOk(w.typed, w.target, lenient)) { correctChars += w.target.length + space; wordsOk++; }
    else if (w.done) { missed += c.missed; wordsBad++; }
  }
  const min = Math.max(secs, 0.001) / 60;
  const wpm = correctChars / 5 / min, raw = rawChars / 5 / min;
  const tk = keys.ok + keys.bad;
  const acc = tk ? keys.ok / tk * 100 : (ok + bad + extra ? ok / (ok + bad + extra) * 100 : 0);
  return { wpm: round1(wpm), raw: round1(raw), acc: round1(acc), cpm: Math.round(correctChars / min), consistency: consistency(samples), ok, bad, extra, missed, wordsOk, wordsBad, secs: round1(secs) };
}
const round1 = (x) => Math.round(x * 10) / 10;
export function consistency(samples) {
  const s = samples.filter((x) => x > 0);
  if (s.length < 2) return 100;
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  const sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / s.length);
  return Math.max(0, Math.min(100, Math.round((1 - sd / mean) * 100)));
}
// Mức xếp loại theo tốc độ
export function rank(wpm) {
  const R = [[100, '🚀', 'Siêu tốc', 'Lightning'], [80, '🏆', 'Chuyên nghiệp', 'Pro'], [60, '⚡', 'Rất nhanh', 'Very fast'], [40, '👍', 'Nhanh', 'Fast'], [25, '🙂', 'Trung bình', 'Average'], [0, '🐢', 'Mới tập', 'Beginner']];
  return R.find((x) => wpm >= x[0]);
}
