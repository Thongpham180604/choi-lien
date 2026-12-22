// Tiến Lên Miền Nam – luật bài và máy chơi.
// Lá bài = số 0..51 = hạng*4 + chất. Hạng 0..12 = 3,4,…,K,A,2. Chất 0..3 = ♠ ♣ ♦ ♥ (bích < chuồn < rô < cơ).
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
export const SUITS = ['♠', '♣', '♦', '♥'];
export const rank = (c) => c >> 2;
export const suit = (c) => c & 3;
export const label = (c) => RANKS[rank(c)] + SUITS[suit(c)];

export function deal(rng = Math.random) {
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return [0, 1, 2, 3].map((p) => d.slice(p * 13, p * 13 + 13).sort((a, b) => a - b));
}

// Loại bộ: single, pair, triple, quad (tứ quý), seq (sảnh), dseq (đôi thông). top = lá lớn nhất.
export function classify(cards) {
  const n = cards.length; if (!n) return null;
  const cs = cards.slice().sort((a, b) => a - b), top = cs[n - 1];
  const rs = cs.map(rank);
  const same = rs.every((r) => r === rs[0]);
  if (n === 1) return { type: 'single', len: 1, top };
  if (same && n <= 4) return { type: ['', '', 'pair', 'triple', 'quad'][n], len: n, top };
  if (n >= 3 && !rs.includes(12) && rs.every((r, i) => !i || r === rs[i - 1] + 1)) return { type: 'seq', len: n, top };
  if (n >= 6 && n % 2 === 0 && !rs.includes(12)) {
    for (let i = 0; i < n; i += 2) { if (rs[i] !== rs[i + 1]) return null; if (i && rs[i] !== rs[i - 2] + 1) return null; }
    return { type: 'dseq', len: n / 2, top };
  }
  return null;
}
// a có chặt / đè được b không (b = bộ đang trên bàn, null = được đánh tự do)
export function beats(a, b) {
  if (!a) return false;
  if (!b) return true;
  if (a.type === b.type && a.len === b.len) return a.top > b.top;
  const two = rank(b.top) === 12;
  if (b.type === 'single' && two) return a.type === 'quad' || a.type === 'dseq';
  if (b.type === 'pair' && two) return a.type === 'quad' || (a.type === 'dseq' && a.len >= 4);
  if (b.type === 'dseq' && b.len === 3) return a.type === 'quad' || (a.type === 'dseq' && a.len >= 4);
  if (b.type === 'quad') return a.type === 'dseq' && a.len >= 4;
  return false;
}
export const isChop = (a, b) => !!b && beats(a, b) && a.type !== b.type;

// Liệt kê các bộ có thể đánh từ một tay bài.
export function combos(hand) {
  const by = Array.from({ length: 13 }, () => []);
  for (const c of hand) by[rank(c)].push(c);
  by.forEach((l) => l.sort((a, b) => a - b));
  const out = [];
  for (const l of by) {
    for (const c of l) out.push([c]);
    if (l.length >= 2) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) out.push([l[i], l[j]]);
    if (l.length >= 3) { out.push(l.slice(0, 3)); if (l.length === 4) { out.push([l[0], l[1], l[3]]); out.push([l[0], l[2], l[3]]); out.push([l[1], l[2], l[3]]); } }
    if (l.length === 4) out.push(l.slice());
  }
  for (let s = 0; s < 12; s++) {
    for (let e = s; e < 12 && by[e].length; e++) {
      const len = e - s + 1;
      if (len >= 3) for (const topC of by[e]) out.push(by.slice(s, e).map((l) => l[0]).concat(topC));
    }
    for (let e = s; e < 12 && by[e].length >= 2; e++) {
      const len = e - s + 1;
      if (len >= 3) {
        const base = by.slice(s, e).flatMap((l) => l.slice(0, 2));
        const l = by[e];
        out.push(base.concat(l.length > 2 ? [l[0], l[l.length - 1]] : l.slice(0, 2)));
      }
    }
  }
  return out.map((cards) => ({ cards, c: classify(cards) })).filter((x) => x.c);
}

// [w21] Số "lượt cần để hết bài" (ước lượng tham lam): sảnh dài ≥3 gom lá lẻ, còn lại mỗi hạng là 1 bộ; heo (2) tính nửa vì thường thắng lượt.
export function parts(hand) {
  const cnt = new Array(13).fill(0); for (const c of hand) cnt[rank(c)]++;
  let n = 0;
  for (;;) { // tìm sảnh dài nhất có ≥2 lá lẻ
    let best = null;
    for (let s0 = 0; s0 < 12; s0++) { if (!cnt[s0]) continue; let e = s0; while (e + 1 < 12 && cnt[e + 1]) e++; if (e - s0 + 1 >= 3) { let singles = 0; for (let r = s0; r <= e; r++) if (cnt[r] === 1) singles++; if (singles >= 2 && (!best || e - s0 > best[1] - best[0])) best = [s0, e]; } }
    if (!best) break; for (let r = best[0]; r <= best[1]; r++) cnt[r]--; n++;
  }
  for (let r = 0; r < 12; r++) if (cnt[r]) n++;
  return n + cnt[12] * 0.5;
}
// Máy chọn nước: trả về mảng lá bài hoặc null (bỏ lượt).
// ctx: { last (bộ trên bàn | null), mustHave (lá bắt buộc, ví dụ 3♠ ván đầu), minOpp (ít bài nhất của đối thủ), level }
export function aiChoose(hand, ctx = {}) {
  const all = combos(hand).filter((x) => beats(x.c, ctx.last) && (ctx.mustHave == null || x.cards.includes(ctx.mustHave)));
  if (!all.length) return null;
  if (all.some((x) => x.cards.length === hand.length)) return all.find((x) => x.cards.length === hand.length).cards; // đánh hết bài
  const cnt = {}; for (const c of hand) cnt[rank(c)] = (cnt[rank(c)] || 0) + 1;
  const inSeq = new Set();
  for (const x of combos(hand)) if (x.c.type === 'seq' || x.c.type === 'dseq') for (const c of x.cards) inSeq.add(rank(c));
  const danger = (ctx.minOpp ?? 13) <= 2;
  const lateGame = hand.length <= 5 || (ctx.minOpp ?? 13) <= 4;
  const cost = (x) => {
    let k = rank(x.c.top) * 10 + suit(x.c.top);
    const strong = x.cards.some((c) => rank(c) === 12) || x.c.type === 'quad' || x.c.type === 'dseq';
    if (strong && !lateGame) k += 400;
    // phá đôi/ba/sảnh
    for (const c of x.cards) {
      const used = x.cards.filter((d) => rank(d) === rank(c)).length;
      if (cnt[rank(c)] > used && cnt[rank(c)] >= 2 && x.c.type !== 'seq') k += 25;
      if (x.c.type !== 'seq' && x.c.type !== 'dseq' && inSeq.has(rank(c))) k += 8;
    }
    if (!ctx.last) k -= x.cards.length * 12; // dẫn: ưu tiên đẩy nhiều lá nhỏ
    if (!ctx.last && danger && x.c.type === 'single') k += 300 - rank(x.c.top) * 30; // đối thủ sắp hết: tránh đánh lẻ nhỏ
    if (ctx.last && danger) k -= 50;
    if (ctx.level === 'expert') { const rest = hand.filter((c) => !x.cards.includes(c)); k += parts(rest) * 50; }
    return k;
  };
  all.sort((a, b) => cost(a) - cost(b));
  let pick = all[0];
  if (ctx.level === 'easy') pick = all[Math.floor((ctx.rand || Math.random)() * Math.min(3, all.length))];
  // theo bài: giữ heo / bom nếu chưa cần
  if (ctx.last && cost(pick) >= 400 && !lateGame && !ctx.mustHave) return null;
  if (ctx.last && !danger && ctx.level !== 'hard' && ctx.level !== 'expert' && rank(pick.c.top) >= 11 && ctx.last && rank(ctx.last.top) <= 6 && hand.length > 8) return null;
  return pick.cards;
}

// Bộ máy ván bài (dùng chung cho giao diện và kiểm thử).
export function newRound(hands, leader, first) {
  return { hands, turn: leader, last: null, lastBy: -1, passed: [false, false, false, false], out: [], first, log: [] };
}
export function active(st, p) { return st.hands[p].length > 0; }
export function nextTurn(st) {
  for (let k = 1; k <= 4; k++) {
    const p = (st.turn + k) % 4;
    if (!active(st, p)) continue;
    if (p === st.lastBy) { st.turn = p; newTrick(st); return; }
    if (!st.passed[p]) { st.turn = p; return; }
  }
  // người đánh cuối đã hết bài: người kế tiếp còn bài được đánh mới
  let p = st.lastBy;
  do { p = (p + 1) % 4; } while (!active(st, p));
  st.turn = p; newTrick(st);
}
function newTrick(st) { st.last = null; st.lastBy = -1; st.passed = [false, false, false, false]; }
export function play(st, p, cards) {
  const c = classify(cards);
  if (p !== st.turn || !c || !beats(c, st.last)) return false;
  if (st.first != null && !cards.includes(st.first)) return false;
  if (!cards.every((x) => st.hands[p].includes(x))) return false;
  st.hands[p] = st.hands[p].filter((x) => !cards.includes(x));
  const chop = isChop(c, st.last);
  st.log.push({ p, cards, chop });
  st.last = c; st.lastBy = p; st.first = null; st.lastCards = cards;
  if (!st.hands[p].length) st.out.push(p);
  if (st.out.length >= 3) { for (let q = 0; q < 4; q++) if (!st.out.includes(q)) st.out.push(q); return true; }
  // người vừa hết bài: các người khác tiếp tục đè; nếu không ai đè, lượt mới cho người kế
  if (!st.hands[p].length) {
    // khi người cuối đã hết, nếu mọi người khác đã bỏ thì người kế được đánh mới
    const others = [0, 1, 2, 3].filter((q) => q !== p && active(st, q) && !st.passed[q]);
    if (!others.length) { let q = p; do { q = (q + 1) % 4; } while (!active(st, q)); st.turn = q; newTrick(st); return true; }
  }
  nextTurn(st);
  return true;
}
export function pass(st, p) {
  if (p !== st.turn || !st.last) return false;
  st.passed[p] = true;
  st.log.push({ p, pass: true });
  nextTurn(st);
  return true;
}
export const over = (st) => st.out.length >= 4;
