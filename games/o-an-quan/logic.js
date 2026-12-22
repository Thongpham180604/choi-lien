// Ô Ăn Quan – luật dân gian phổ biến.
// Vòng 12 ô: 0 = quan trái, 1..5 = dân bên A (dưới, trái→phải), 6 = quan phải, 7..11 = dân bên B (trên, phải→trái).
// Quan có 1 viên quan lớn (tính 10 điểm) và có thể chứa thêm dân rơi vào.
export const QUAN = [0, 6];
export const SIDE = { a: [1, 2, 3, 4, 5], b: [7, 8, 9, 10, 11] };
export const isQuan = (i) => i === 0 || i === 6;
export function newGame() {
  const cells = new Array(12).fill(5); cells[0] = 0; cells[6] = 0;
  return { cells, big: { 0: true, 6: true }, score: { a: 0, b: 0 }, debt: { a: 0, b: 0 }, turn: 'a', over: false };
}
export const clone = (s) => ({ cells: s.cells.slice(), big: { ...s.big }, score: { ...s.score }, debt: { ...s.debt }, turn: s.turn, over: s.over });
const nxt = (i, d) => (i + d + 12) % 12;
const has = (s, i) => s.cells[i] > 0 || (isQuan(i) && s.big[i]);
export const value = (s, i) => s.cells[i] + (isQuan(i) && s.big[i] ? 10 : 0);
export function legalMoves(s, side = s.turn) {
  const out = [];
  for (const i of SIDE[side]) if (s.cells[i] > 0) { out.push({ i, d: 1 }); out.push({ i, d: -1 }); }
  return out;
}
// Hết quan, tàn dân: hai ô quan đều trống.
export function quanGone(s) { return !has(s, 0) && !has(s, 6); }
// Đầu lượt: nếu 5 ô của mình trống thì phải rải 5 dân từ điểm đã ăn (thiếu thì vay đối thủ).
export function refill(s, side = s.turn) {
  if (SIDE[side].some((i) => s.cells[i] > 0)) return false;
  const other = side === 'a' ? 'b' : 'a';
  for (const i of SIDE[side]) {
    if (s.score[side] > 0) s.score[side]--;
    else { s.score[other]--; s.debt[side]++; }
    s.cells[i] = 1;
  }
  return true;
}
// Đi một nước. Trả về { log } – danh sách sự kiện để vẽ hoạt cảnh.
export function play(s, m) {
  const side = s.turn, log = [];
  let i = m.i, guard = 0;
  let hand = s.cells[i]; s.cells[i] = 0; log.push({ t: 'pick', i, n: hand });
  for (;;) {
    while (hand > 0) { i = nxt(i, m.d); s.cells[i]++; hand--; log.push({ t: 'drop', i }); }
    const j = nxt(i, m.d);
    if (++guard > 60) break;
    if (isQuan(j)) break; // gặp ô quan: mất lượt
    if (s.cells[j] > 0) { hand = s.cells[j]; s.cells[j] = 0; i = j; log.push({ t: 'pick', i: j, n: hand }); continue; }
    // ô kế trống: ăn ô sau đó, rồi tiếp tục nếu xen kẽ trống – có
    let e = j;
    for (;;) {
      const k = nxt(e, m.d);
      if (!has(s, k)) break;
      const got = value(s, k);
      s.score[side] += got;
      log.push({ t: 'cap', i: k, n: got, quan: isQuan(k) && s.big[k] });
      s.cells[k] = 0; if (isQuan(k)) s.big[k] = false;
      const e2 = nxt(k, m.d);
      if (has(s, e2)) break;
      e = e2;
    }
    break;
  }
  s.turn = side === 'a' ? 'b' : 'a';
  if (quanGone(s)) finish(s, log);
  else if (!legalMoves(s).length) {
    // người đến lượt hết dân: rải từ điểm; nếu cả hai không còn gì thì kết thúc
    const total = s.score[s.turn] + s.score[s.turn === 'a' ? 'b' : 'a'];
    if (total < 5) finish(s, log); else { refill(s); log.push({ t: 'refill', side: s.turn }); }
  }
  return { log };
}
function finish(s, log) {
  for (const sd of ['a', 'b']) for (const i of SIDE[sd]) { s.score[sd] += s.cells[i]; s.cells[i] = 0; }
  for (const q of QUAN) { s.cells[q] = 0; }
  s.over = true; log.push({ t: 'end' });
}
export function winner(s) { return s.score.a > s.score.b ? 'a' : s.score.b > s.score.a ? 'b' : null; }

// AI: minimax theo hiệu điểm (+ dân còn trên bàn bên mình), độ sâu theo mức.
function evalS(s, me) {
  const o = me === 'a' ? 'b' : 'a';
  let v = s.score[me] - s.score[o];
  if (!s.over) for (const i of SIDE[me]) v += s.cells[i] * 0.3; else v *= 2;
  if (!s.over) for (const i of SIDE[o]) v -= s.cells[i] * 0.3;
  return v;
}
function mm(s, depth, me, alpha, beta) {
  if (depth === 0 || s.over) return evalS(s, me);
  const ms = legalMoves(s);
  if (!ms.length) return evalS(s, me);
  const maxing = s.turn === me;
  let best = maxing ? -Infinity : Infinity;
  for (const m of ms) {
    const c = clone(s); play(c, m);
    const v = mm(c, depth - 1, me, alpha, beta);
    if (maxing) { best = Math.max(best, v); alpha = Math.max(alpha, v); } else { best = Math.min(best, v); beta = Math.min(beta, v); }
    if (beta <= alpha) break;
  }
  return best;
}
export function bestMove(s, level = 'medium', rand = Math.random) {
  const ms = legalMoves(s); if (!ms.length) return null;
  const depth = typeof level === 'number' ? level : level === 'easy' ? 1 : level === 'hard' ? 7 : 3; // [w21] Khó: 5 → 7 lớp (mô phỏng 30 ván, khai cuộc ngẫu nhiên: thắng AI 5 lớp cũ 18–11)
  const scored = ms.map((m) => { const c = clone(s); play(c, m); return { m, v: mm(c, depth - 1, s.turn, -Infinity, Infinity) + (level === 'easy' ? rand() * 6 : rand() * 0.01) }; });
  scored.sort((a, b) => b.v - a.v);
  return scored[0].m;
}
