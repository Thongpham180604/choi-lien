// Thử Thách Trí Tuệ: 720 câu đố đều hợp lệ và giải được
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../games/tri-tue/logic.js';
const all = (f) => { for (let d = 0; d < 3; d++) for (let lv = 0; lv < L.LEVELS; lv++) f(d, lv); };
const a1 = (t) => t.split(' / ').map((w) => w.split('-').map((n) => String.fromCharCode(64 + +n)).join('')).join(' ');
test('mật mã: giải ngược luôn ra đáp án (vi và en)', () => all((d, lv) => { for (const lang of ['vi', 'en']) {
  const c = L.genCipher(d, lv, lang); let x;
  if (c.kind === 'a1') x = a1(c.text); else if (c.kind === 'rev') x = [...c.text].reverse().join(''); else if (c.kind.startsWith('caesar')) x = L.caesar(c.text, -c.k);
  else if (c.kind === 'atbash') x = L.atbash(c.text); else if (c.kind === 'a1rev') x = [...a1(c.text)].reverse().join(''); else x = L.atbash(c.text).split(' ').map((w) => [...w].reverse().join('')).join(' ');
  assert.equal(x, c.ans, d + '/' + lv + '/' + lang); assert.ok(L.TOPIC_NAMES[c.topic]); } }));
test('két sắt: mã đúng độ dài, gợi ý đúng/sai chỗ chuẩn', () => {
  all((d, lv) => { const s = L.genSafe(d, lv); assert.equal(s.code.length, s.len); assert.ok(s.code.every((v) => v < s.base)); if (!s.rep) assert.equal(new Set(s.code).size, s.len); });
  assert.deepEqual(L.feedback([1, 2, 3, 4], [1, 3, 2, 9]), { exact: 1, near: 2 });
  assert.deepEqual(L.feedback([1, 1, 2, 2], [2, 1, 1, 3]), { exact: 1, near: 2 });
});
test('dãy số, phép tính hình, quy luật hình: 4 đáp án khác nhau, có đáp án đúng', () => all((d, lv) => {
  const q = L.genSeq(d, lv); assert.equal(new Set(q.opts).size, 4); assert.ok(q.opts.includes(q.ans));
  const e = L.genEmoji(d, lv); assert.equal(new Set(e.opts).size, 4); assert.ok(e.eqs.every((x) => x.val >= 0)); assert.equal(e.ans, L.evalT(e.q, e.vals));
  const m = L.genMatrix(d, lv); assert.equal(m.opts.length, 4); assert.equal(m.opts[m.ansIdx], m.ans); assert.equal(m.cells.length, 8);
}));
test('tắt đèn, tranh ô số, ống nước: đều có lời giải', () => all((d, lv) => {
  const g = L.genLights(d, lv), x = g.g.slice(); g.sol.forEach((v, i) => v && L.press(x, g.n, i)); assert.ok(x.every((v) => !v)); assert.ok(g.g.some(Boolean));
  const n = L.genNono(d, lv); assert.ok(L.nonoSolved(n, n.sol));
  const p = L.genPipes(d, lv); assert.equal(L.pipesReach(p.sol, p.n, p.src).size, p.n * p.n); assert.ok(L.pipesReach(p.cur, p.n, p.src).size < p.n * p.n); assert.ok(p.sol.every(Boolean));
}));
test('cùng màn luôn ra cùng câu đố, sao tính đúng', () => {
  assert.deepEqual(L.genNono(2, 7), L.genNono(2, 7)); assert.deepEqual(L.genSeq(1, 3), L.genSeq(1, 3));
  assert.equal(L.stars(0, 0), 3); assert.equal(L.stars(1, 0), 2); assert.equal(L.stars(3, 5), 1);
});
