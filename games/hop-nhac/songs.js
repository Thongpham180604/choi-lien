// Hộp Nhạc Ký Ức – dữ liệu & luật thuần (không phụ thuộc DOM).
export const ROWS = 8; // Đô Rê Mi Fa Son La Si Đố (C5..C6)
export const FREQ = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5];
export const NAME_VI = ['Đô', 'Rê', 'Mi', 'Fa', 'Son', 'La', 'Si', 'Đố'];
export const NAME_EN = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C\u2032'];
export const NCOL = ['#ff5a5f', '#ff9f43', '#ffd23f', '#7bd389', '#3ec1d3', '#4d7cfe', '#a66cff', '#ff6fb5'];
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const W1 = ['Mưa', 'Gió', 'Trăng', 'Sương', 'Nắng', 'Sóng', 'Mây', 'Lá', 'Sao', 'Chim'], E1 = ['Rain', 'Wind', 'Moon', 'Mist', 'Sun', 'Wave', 'Cloud', 'Leaf', 'Star', 'Bird'];
const W2 = ['sớm mai', 'đầu ngõ', 'trên đồi', 'bên sông', 'mùa thu', 'cuối phố', 'ngoài hiên', 'qua làng', 'giữa đêm', 'trên mái'], E2 = ['at dawn', 'in the lane', 'on the hill', 'by the river', 'in autumn', 'down the street', 'on the porch', 'over the village', 'at midnight', 'on the roof'];
export const ALBUMS = [
  { vi: 'Hộp gỗ nhỏ', en: 'Little wooden box', c: '#c9874a', need: 0 },
  { vi: 'Đồng hồ cổ', en: 'Old clock', c: '#4d7cfe', need: 12 },
  { vi: 'Vườn chuông', en: 'Garden of bells', c: '#3fa66a', need: 32 },
  { vi: 'Lâu đài pha lê', en: 'Crystal castle', c: '#a66cff', need: 56 }
];
export const PER = 10;
export const INSTR = [
  { id: 'box', vi: 'Hộp nhạc', en: 'Music box', need: 0 },
  { id: 'mar', vi: 'Đàn gỗ', en: 'Marimba', need: 15 },
  { id: 'bell', vi: 'Chuông', en: 'Bells', need: 35 },
  { id: 'harp', vi: 'Đàn hạc', en: 'Harp', need: 55 },
  { id: 'kal', vi: 'Đàn ngón cái', en: 'Thumb piano', need: 80 },
  { id: 'glass', vi: 'Ly pha lê', en: 'Glass harp', need: 100 }
];

// sinh giai điệu cho màn (album a, màn i) – tất định
export function level(a, i) {
  const r = rng(9001 + a * 131 + i * 17), n = a * PER + i;
  const len = [4, 4, 5, 5, 6, 6, 6, 8, 8, 8][i] * (a === 0 ? 1 : 1) + [0, 2, 4, 6][a];
  const cols = Math.min(16, len);
  const range = a === 0 ? (i < 4 ? [0, 2, 4] : [0, 1, 2, 4]) : a === 1 ? [0, 1, 2, 3, 4] : a === 2 ? [0, 1, 2, 3, 4, 5, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
  const rest = a >= 2 ? 0.12 : 0, poly = a === 3 && i >= 2;
  const g = []; let cur = range[Math.floor(r() * Math.min(3, range.length))];
  for (let c = 0; c < cols; c++) {
    const col = new Array(ROWS).fill(false);
    const last = c === cols - 1;
    if (!last && c > 0 && g[c - 1].some(Boolean) && r() < rest) { g.push(col); continue; }
    if (last) cur = r() < 0.5 && range.includes(7) ? 7 : 0;
    col[cur] = true;
    if (poly && c % 4 === 0) { const h = range.filter((x) => Math.abs(x - cur) >= 2 && Math.abs(x - cur) <= 4); if (h.length) col[h[Math.floor(r() * h.length)]] = true; }
    g.push(col);
    // bước giai điệu: chủ yếu liền bậc
    const idx = range.indexOf(cur), roll = r(); let d = roll < 0.4 ? 1 : roll < 0.75 ? -1 : roll < 0.87 ? 2 : roll < 0.95 ? -2 : 0;
    let ni = idx + d; if (ni < 0) ni = 1; if (ni >= range.length) ni = range.length - 2; cur = range[Math.max(0, ni)];
  }
  const k1 = (n * 3) % 10, k2 = (n + Math.floor(n / 10) * 3 + 1) % 10; const name = { vi: W1[k1] + ' ' + W2[k2], en: E1[k1] + ' ' + E2[k2] };
  const bpm = [96, 108, 116, 124][a] + (i % 3) * 4;
  return { a, i, cols, g, range, poly, step: 60 / bpm / (a >= 2 ? 2 : 1) * (a >= 2 ? 1.6 : 1), name, hint0: a === 0 };
}
export const empty = (cols) => Array.from({ length: cols }, () => new Array(ROWS).fill(false));
export function colOk(a, b) { for (let r = 0; r < ROWS; r++) if (!!a[r] !== !!b[r]) return false; return true; }
export function check(mine, target) { return target.map((col, c) => colOk(mine[c] || [], col)); }
export function starsFor(checks, hints) { const s = checks <= 1 ? 3 : checks <= 3 ? 2 : 1; return Math.max(1, s - hints); }
// mã hóa bản nhạc: mỗi cột 1 ký tự base32 hai byte → chuỗi hex
export function encode(g) { return g.map((col) => col.reduce((v, on, r) => v | (on ? 1 << r : 0), 0).toString(16).padStart(2, '0')).join(''); }
export function decode(s, cols) { const g = empty(cols); for (let c = 0; c < cols && c * 2 < s.length; c++) { const v = parseInt(s.substr(c * 2, 2), 16) || 0; for (let r = 0; r < ROWS; r++) g[c][r] = !!(v & (1 << r)); } return g; }
