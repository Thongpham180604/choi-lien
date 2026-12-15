// Lật Thẻ Trí Nhớ – logic thuần.
export const SYMBOLS = ['🍎', '🍋', '🍇', '🍉', '🥕', '🌽', '🐱', '🐶', '🐸', '🐼', '🦊', '🐙', '🌸', '🌵', '⭐', '🌙', '🚀', '⚽'];
export const SIZES = { easy: [4, 3], medium: [4, 4], hard: [6, 4] };

export function deal(mode, rand = Math.random) {
  const [c, r] = SIZES[mode];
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
