// Phản Xạ Nhanh – các hàm thuần cho 5 bài thử.
export const TESTS = [
  { id: 'reaction', icon: '⚡', lower: true, unit: 'ms' },
  { id: 'aim', icon: '🎯', lower: true, unit: 'ms' },
  { id: 'number', icon: '🔢', lower: false, unit: '' },
  { id: 'sequence', icon: '🟪', lower: false, unit: '' },
  { id: 'chimp', icon: '🐵', lower: false, unit: '' }
];
export const mean = (a) => (a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : 0);
// Bỏ lượt nhanh nhất và chậm nhất khi có từ 5 lượt (giảm nhiễu)
export function trimmedMean(a) { if (a.length < 5) return mean(a); const b = a.slice().sort((x, y) => x - y).slice(1, -1); return mean(b); }
export function rate(id, v) {
  const t = {
    reaction: [[180, 'S'], [230, 'A'], [280, 'B'], [350, 'C']],
    aim: [[380, 'S'], [480, 'A'], [600, 'B'], [750, 'C']],
    number: [[11, 'S'], [9, 'A'], [7, 'B'], [5, 'C']],
    sequence: [[13, 'S'], [10, 'A'], [7, 'B'], [4, 'C']],
    chimp: [[14, 'S'], [11, 'A'], [8, 'B'], [6, 'C']]
  }[id];
  const lower = TESTS.find((x) => x.id === id).lower;
  for (const [lim, g] of t) if (lower ? v <= lim : v >= lim) return g;
  return 'D';
}
export function digits(n, rand = Math.random) { let s = String(1 + Math.floor(rand() * 9)); while (s.length < n) s += Math.floor(rand() * 10); return s; }
export function nextSeq(seq, cells = 9, rand = Math.random) { return seq.concat(Math.floor(rand() * cells)); }
// Chimp test: chọn n ô khác nhau trong lưới cols×rows
export function chimpCells(n, cells, rand = Math.random) {
  const pool = [...Array(cells).keys()];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, n);
}
