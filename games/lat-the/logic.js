// Lật Thẻ Trí Nhớ – logic thuần.
export const SYMBOLS = ['🍎', '🍋', '🍇', '🍉', '🥕', '🌽', '🐱', '🐶', '🐸', '🐼', '🦊', '🐙', '🌸', '🌵', '⭐', '🌙', '🚀', '⚽'];
export const SIZES = { easy: [4, 3], medium: [4, 4], hard: [6, 4] };

// Hành trình: 30 màn, lưới lớn dần và thêm luật (xem trước, giới hạn thời gian, tráo thẻ)
const JSIZE = [[3, 2], [4, 2], [4, 3], [4, 3], [4, 4], [4, 4], [5, 4], [5, 4], [6, 4], [6, 4], [6, 5], [6, 5], [6, 6], [6, 6]];
export function journey(n) {
  const size = JSIZE[Math.min(JSIZE.length - 1, Math.floor(n * JSIZE.length / 22))], pairs = size[0] * size[1] / 2;
  return {
    n, size, pairs,
    peek: n < 6 ? 2.5 : n < 12 ? 1.2 : 0, // giây xem trước toàn bộ thẻ
    time: n >= 9 ? Math.round(pairs * (8 - Math.min(3.5, (n - 9) * 0.25))) : 0, // giới hạn giây
    shuffle: n >= 15 ? Math.max(3, 6 - Math.floor((n - 15) / 5)) : 0, // cứ bấy nhiêu lần sai thì tráo hai thẻ úp
    three: Math.ceil(pairs * 1.5), two: Math.ceil(pairs * 2.2) // số lượt tối đa cho 3★ / 2★
  };
}
export const JOURNEY_LEN = 30;
export function starsFor(spec, moves) { return moves <= spec.three ? 3 : moves <= spec.two ? 2 : 1; }
// Tráo hai thẻ còn úp (không đụng thẻ đang mở hay đã ghép). Trả về cặp chỉ số đã tráo hoặc null.
export function swapHidden(state, rand = Math.random) {
  const idx = state.cards.map((c, i) => (!c.done && !c.up ? i : -1)).filter((i) => i >= 0);
  if (idx.length < 3) return null;
  const a = idx[Math.floor(rand() * idx.length)]; let b = a;
  for (let k = 0; k < 20 && (b === a || state.cards[b].k === state.cards[a].k); k++) b = idx[Math.floor(rand() * idx.length)];
  if (b === a || state.cards[b].k === state.cards[a].k) return null;
  [state.cards[a], state.cards[b]] = [state.cards[b], state.cards[a]];
  return [a, b];
}
export function deal(mode, rand = Math.random) {
  const [c, r] = Array.isArray(mode) ? mode : SIZES[mode];
  const pairs = (c * r) / 2;
  const pool = SYMBOLS.slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const deck = [];
  pool.slice(0, pairs).forEach((s, k) => { deck.push({ s, k }, { s, k }); });
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return deck.map((d) => ({ s: d.s, k: d.k, up: false, done: false }));
}

// Lật một thẻ. state = { cards, open: [chỉ số], moves, matched }.
// Trả về 'ignore' | 'first' | 'match' | 'miss'
export function flip(state, i) {
  const c = state.cards[i];
  if (!c || c.done || c.up || state.open.length >= 2) return 'ignore';
  c.up = true;
  state.open.push(i);
  if (state.open.length === 1) return 'first';
  state.moves++;
  const [a, b] = state.open;
  if (state.cards[a].k === state.cards[b].k) {
    state.cards[a].done = state.cards[b].done = true;
    state.open = [];
    state.matched++;
    return 'match';
  }
  return 'miss';
}
export function hideOpen(state) { for (const i of state.open) state.cards[i].up = false; state.open = []; }
export function won(state) { return state.cards.every((c) => c.done); }
