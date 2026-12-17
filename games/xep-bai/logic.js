// Xếp Bài – logic thuần của solitaire kiểu Klondike.
export const red = (c) => c.s === 1 || c.s === 2;
export function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
export function deal(r) {
  const d = []; for (let s = 0; s < 4; s++) for (let k = 1; k <= 13; k++) d.push({ s, r: k, up: false });
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  const tab = []; for (let i = 0; i < 7; i++) { tab.push([]); for (let j = 0; j <= i; j++) { const c = d.pop(); c.up = j === i; tab[i].push(c); } }
  return { stock: d, waste: [], found: [[], [], [], []], tab };
}
export const canTab = (c, pile) => (pile.length ? (pile[pile.length - 1].up && red(pile[pile.length - 1]) !== red(c) && pile[pile.length - 1].r === c.r + 1) : c.r === 13);
export const canFound = (c, f) => (f.length ? f[f.length - 1].s === c.s && f[f.length - 1].r === c.r - 1 : c.r === 1);
export const validRun = (cards) => cards.every((c, i) => c.up && (i === 0 || (red(c) !== red(cards[i - 1]) && cards[i - 1].r === c.r + 1)));
export const won = (g) => g.found.every((f) => f.length === 13);
export const canAuto = (g) => !g.stock.length && !g.waste.length && g.tab.every((p) => p.every((c) => c.up));
