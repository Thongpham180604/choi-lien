// Thủ Giường – vẽ thủ tục: atlas khối 16×16, hình vật phẩm pixel, da nhân vật, biểu tượng HTML
import { TEAMS, ITEMS, TIER_COL, BLOCKS, B } from './data.js';
import { hash3 } from './math.js';

const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// ---------- atlas khối ----------
export function buildAtlas() {
  const cv = mk(256, 256), ctx = cv.getContext('2d');
  const img = ctx.createImageData(256, 256), D = img.data;
  const put = (tile, x, y, r, g, b, a = 255) => { const px = (tile % 16) * 16 + x, py = (tile >> 4) * 16 + y, i = (py * 256 + px) * 4; D[i] = cl(r); D[i + 1] = cl(g); D[i + 2] = cl(b); D[i + 3] = a; };
  const N = (x, y, s) => hash3(x, y, s);
  const noise = (tile, base, v, s, fn) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const n = (N(x, y, s) - 0.5) * v; let c = [base[0] + n, base[1] + n, base[2] + n]; if (fn) c = fn(x, y, c, N(x, y, s + 7)) || c; put(tile, x, y, c[0], c[1], c[2], c[3] == null ? 255 : c[3]); } };
  // 0 cỏ trên
  noise(0, [92, 168, 66], 34, 1, (x, y, c, r) => r > 0.86 ? [c[0] + 30, c[1] + 34, c[2] + 10] : r < 0.1 ? [c[0] - 18, c[1] - 20, c[2] - 8] : c);
  // 2 đất
  noise(2, [134, 94, 62], 30, 2, (x, y, c, r) => r > 0.9 ? [c[0] - 28, c[1] - 22, c[2] - 16] : r < 0.06 ? [150, 140, 128] : c);
  // 1 cỏ cạnh = đất + viền cỏ lượn sóng
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const edge = 3 + ((N(x, 0, 3) * 2.6) | 0); const n = (N(x, y, 4) - 0.5) * 30;
    if (y < edge) put(1, x, y, 92 + n, 168 + n + (y === edge - 1 ? -22 : 0), 66 + n * 0.5); else { const r = N(x, y, 2); put(1, x, y, 134 + n - (r > 0.9 ? 26 : 0), 94 + n - (r > 0.9 ? 22 : 0), 62 + n); }
  }
  // 3 đá tự nhiên
  noise(3, [128, 130, 136], 26, 5, (x, y, c, r) => { const k = N(x >> 1, y >> 1, 6); return k > 0.8 ? [c[0] - 22, c[1] - 22, c[2] - 20] : k < 0.12 ? [c[0] + 16, c[1] + 16, c[2] + 18] : c; });
  // 4 đá khối (viên vát cạnh)
  noise(4, [150, 152, 158], 14, 7, (x, y, c) => { const e = x === 0 || y === 0, d = x === 15 || y === 15; return e ? [c[0] + 26, c[1] + 26, c[2] + 26] : d ? [c[0] - 34, c[1] - 34, c[2] - 30] : (x === 7 && y > 0 && y < 15 && false) ? c : c; });
  for (let i = 3; i < 13; i++) { put(4, i, 3, 175, 177, 183); put(4, i, 12, 118, 120, 126); put(4, 3, i, 175, 177, 183); put(4, 12, i, 118, 120, 126); }
  // 5 ván gỗ: 4 tấm ngang
  noise(5, [176, 128, 74], 16, 8, (x, y, c) => { const p = y & 3; const seam = p === 3; const off = ((y >> 2) * 5) % 16; const nail = (x === (off + 1) % 16 || x === (off + 13) % 16) && p === 1; return seam ? [c[0] - 46, c[1] - 40, c[2] - 30] : nail ? [92, 64, 40] : [c[0] + Math.sin(x * 0.9 + (y >> 2) * 2) * 8, c[1] + Math.sin(x * 0.9 + (y >> 2) * 2) * 6, c[2]]; });
  // 6 thân cây cạnh, 7 mặt cắt
  noise(6, [104, 76, 50], 20, 9, (x, y, c, r) => (x % 4 === 0 || r > 0.88) ? [c[0] - 26, c[1] - 20, c[2] - 14] : c);
  noise(7, [184, 144, 92], 12, 10, (x, y, c) => { const d = Math.hypot(x - 7.5, y - 7.5); if (d > 7) return [104, 76, 50]; return (Math.round(d) % 3 === 0) ? [c[0] - 30, c[1] - 26, c[2] - 20] : c; });
  // 8 lá (lỗ hổng)
  noise(8, [66, 142, 60], 16, 11, (x, y, c) => { const k = N(x >> 1, y >> 1, 12); return k < 0.1 ? [0, 0, 0, 0] : k > 0.78 ? [c[0] + 22, c[1] + 30, c[2] + 10] : k < 0.3 ? [c[0] - 16, c[1] - 22, c[2] - 10] : c; });
  // 9 cát
  noise(9, [226, 204, 146], 22, 12, (x, y, c, r) => r > 0.92 ? [c[0] - 30, c[1] - 30, c[2] - 26] : c);
  // 10/11 sa thạch
  noise(10, [222, 196, 132], 12, 13, (x, y, c) => (x === 0 || y === 0 || x === 15 || y === 15) ? [c[0] - 24, c[1] - 24, c[2] - 20] : c);
  noise(11, [214, 186, 124], 12, 14, (x, y, c) => (y === 3 || y === 12) ? [c[0] - 30, c[1] - 30, c[2] - 24] : (y < 3) ? [c[0] + 12, c[1] + 12, c[2] + 10] : c);
  // 12 hắc ngọc: tím sẫm vân pha lê
  noise(12, [40, 26, 64], 18, 15, (x, y, c, r) => { const k = Math.abs(Math.sin(x * 0.7 + y * 1.3) + Math.cos(y * 0.5 - x * 0.9)); return k < 0.18 ? [138, 92, 220] : r > 0.93 ? [96, 66, 160] : c; });
  // 13 kính (trong mờ, khung)
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const f = x === 0 || y === 0 || x === 15 || y === 15; const gl = (x - y === 4 || x - y === 5 || x - y === -6) && x > 1 && x < 14; put(13, x, y, f ? 190 : 214, f ? 226 : 240, f ? 240 : 255, f ? 255 : gl ? 140 : 54); }
  // 14 lõi đảo (đá gốc, không phá được)
  noise(14, [70, 70, 78], 46, 16, (x, y, c, r) => r > 0.7 ? [c[0] - 30, c[1] - 30, c[2] - 26] : c);
  // 16..19 len đội, 30 len trắng
  const wool = (tile, col) => { const b = hx(col); noise(tile, b, 18, 17 + tile, (x, y, c) => { const k = ((x + (y >> 1)) % 4 === 0) ? -18 : ((x + y) % 4 === 2 ? 10 : 0); return [c[0] + k, c[1] + k, c[2] + k]; }); };
  TEAMS.forEach((t, i) => wool(16 + i, t.col)); wool(30, '#eef0f2');
  // 20/21 tuyết
  noise(20, [240, 246, 252], 10, 21, (x, y, c, r) => r > 0.9 ? [214, 226, 240] : c);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const edge = 4 + ((N(x, 0, 22) * 2.4) | 0); const n = (N(x, y, 23) - 0.5) * 20; if (y < edge) put(21, x, y, 240 + n * 0.3, 246 + n * 0.3, 252); else put(21, x, y, 134 + n, 94 + n, 62 + n); }
  // 22 băng
  noise(22, [150, 200, 246], 16, 24, (x, y, c) => ((x + y * 2) % 11 === 0) ? [220, 240, 255] : c);
  // 23/24 bazan
  noise(23, [96, 88, 98], 18, 25, (x, y, c) => (Math.hypot(x - 7.5, y - 7.5) % 5 < 0.8) ? [c[0] - 16, c[1] - 16, c[2] - 14] : c);
  noise(24, [88, 80, 90], 16, 26, (x, y, c) => (x % 5 === 0) ? [c[0] - 18, c[1] - 18, c[2] - 16] : c);
  // 25 đá nham phát sáng
  noise(25, [70, 30, 26], 20, 27, (x, y, c) => { const k = Math.sin(x * 0.8 + N(x, y, 28) * 2) + Math.cos(y * 0.7); return k > 1.1 ? [255, 150, 40] : k > 0.7 ? [220, 80, 30] : c; });
  // 26/27 bệ máy (kim loại có rãnh)
  noise(26, [96, 102, 112], 10, 29, (x, y, c) => { const e = x < 2 || y < 2 || x > 13 || y > 13; const g = (x === 5 || x === 10 || y === 5 || y === 10) && !e; return e ? [c[0] + 24, c[1] + 24, c[2] + 26] : g ? [60, 64, 72] : c; });
  noise(27, [86, 90, 100], 10, 30, (x, y, c) => (y < 2) ? [140, 146, 156] : (y > 13) ? [56, 60, 68] : (x % 4 === 1 && y > 4 && y < 12) ? [60, 230, 255] : c);
  // 28 gạch đá
  noise(28, [120, 122, 126], 14, 31, (x, y, c) => { const row = y >> 2, off = (row & 1) * 4; return (y % 4 === 3 || (x + off) % 8 === 7) ? [c[0] - 34, c[1] - 34, c[2] - 32] : c; });
  // 29 mỏ pha lê
  noise(29, [70, 80, 100], 20, 32, (x, y, c) => { const k = N(x >> 1, y >> 1, 33); return k > 0.72 ? [80 + k * 120, 220, 255] : c; });
  // 31 bẫy gai (mặt trên)
  noise(31, [90, 92, 98], 10, 34, (x, y, c) => ((x % 4 === 1 || x % 4 === 2) && (y % 4 === 1 || y % 4 === 2)) ? ((x % 4 === 1 && y % 4 === 1) ? [230, 232, 236] : [160, 164, 170]) : c);
  // 32/33 đá rêu
  noise(32, [96, 130, 78], 30, 35, (x, y, c, r) => r < 0.3 ? [124, 126, 130] : c);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const n = (N(x, y, 36) - 0.5) * 24; const moss = y < 3 + N(x, 0, 37) * 4; put(33, x, y, moss ? 96 + n : 126 + n, moss ? 134 + n : 128 + n, moss ? 76 + n : 134 + n); }
  // 34 đèn đá
  noise(34, [250, 214, 120], 30, 38, (x, y, c, r) => r < 0.25 ? [200, 140, 60] : r > 0.8 ? [255, 246, 200] : c);
  // 35 mỏ ngọc lục
  noise(35, [70, 84, 76], 20, 39, (x, y, c) => { const k = N(x >> 1, y >> 1, 40); return k > 0.74 ? [40, 220 + k * 30, 110] : c; });
  // 36 khối sắt, 37 khối vàng
  noise(36, [214, 220, 228], 10, 41, (x, y, c) => (x === 0 || y === 0) ? [244, 248, 252] : (x === 15 || y === 15) ? [150, 156, 166] : (y === 7 && x > 2 && x < 13) ? [180, 186, 196] : c);
  noise(37, [250, 204, 60], 12, 42, (x, y, c) => (x === 0 || y === 0) ? [255, 240, 150] : (x === 15 || y === 15) ? [196, 140, 20] : (y === 7 && x > 2 && x < 13) ? [220, 170, 40] : c);
  // 38 mây
  noise(38, [246, 248, 252], 8, 43);
  // 40..47 vết nứt (đen, trong suốt)
  for (let s = 0; s < 8; s++) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(40 + s, x, y, 0, 0, 0, 0);
    const cracks = 2 + s * 2;
    for (let k = 0; k < cracks; k++) { let x = 8 + (N(k, s, 50) - 0.5) * 6, y = 8 + (N(k, s, 51) - 0.5) * 6; const a = N(k, 0, 52) * 6.28; const len = 3 + s + N(k, s, 53) * 4; let ang = a;
      for (let i = 0; i < len; i++) { put(40 + s, Math.max(0, Math.min(15, x | 0)), Math.max(0, Math.min(15, y | 0)), 20, 16, 14, 230); ang += (N(k, i, 54) - 0.5) * 1.2; x += Math.cos(ang); y += Math.sin(ang); } }
  }
  // 48/49 thùng nổ: cạnh sọc cảnh báo, trên có ngòi
  noise(48, [196, 52, 40], 14, 55, (x, y, c) => (y >= 6 && y <= 9) ? (((x + y) >> 1) % 2 ? [30, 30, 34] : [250, 206, 40]) : (y === 0 || y === 15 || x === 0 || x === 15) ? [120, 30, 24] : c);
  noise(49, [176, 46, 36], 14, 56, (x, y, c) => (Math.hypot(x - 7.5, y - 7.5) < 2.5) ? [40, 40, 40] : (x === 0 || y === 0 || x === 15 || y === 15) ? [120, 30, 24] : c);
  // 50..53 chăn giường theo đội, 54 gối
  TEAMS.forEach((t, i) => { const b = hx(t.col); noise(50 + i, b, 14, 57 + i, (x, y, c) => (x === 2 || x === 13) ? [c[0] * 0.75, c[1] * 0.75, c[2] * 0.75] : ((y % 6) === 2 && x > 3 && x < 12) ? [c[0] + 30, c[1] + 30, c[2] + 30] : c); });
  noise(54, [244, 244, 236], 8, 61, (x, y, c) => (x === 0 || x === 15 || y === 0 || y === 15) ? [214, 214, 206] : c);
  // 254 bóng tròn mờ
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5) / 8; put(254, x, y, 0, 0, 0, cl(Math.max(0, 1 - d) * 1.6 * 150)); }
  // 255 trắng tinh (cho mô hình tô màu theo đỉnh)
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(255, x, y, 255, 255, 255);
  ctx.putImageData(img, 0, 0);
  return cv;
}
export function tileCanvas(atlas, tile) { const c = mk(16, 16); c.getContext('2d').drawImage(atlas, (tile % 16) * 16, (tile >> 4) * 16, 16, 16, 0, 0, 16, 16); return c; }

// ---------- hình vật phẩm 16×16 ----------
// trả về mảng 256 màu [r,g,b,a] (null = trống)
export function sprite(id, team = 0) {
  const it = ITEMS[id]; const P = new Array(256).fill(null);
  const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < 16 && y < 16) P[y * 16 + x] = typeof col === 'string' ? hx(col) : col; };
  const line = (x0, y0, x1, y1, col) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), col); };
  const shade = (h, k) => { const c = hx(h); return [cl(c[0] * k), cl(c[1] * k), cl(c[2] * k)]; };
  const wood = '#8a5a2b', woodD = '#5e3b1a';
  const s = it ? it.sprite : id;
  const tier = it && it.tier != null ? it.tier : 2;
  const tc = TIER_COL[tier] || '#ccc';
  switch (s) {
    case 'sword': {
      for (let i = 0; i < 9; i++) { set(5 + i, 10 - i, tc); set(6 + i, 10 - i, shade(tc, 0.72)); set(5 + i, 9 - i, shade(tc, 1.18)); }
      set(14, 1, shade(tc, 1.2)); line(2, 9, 6, 13, '#4a3a2a'); line(3, 9, 6, 12, '#d9a440'); line(1, 14, 4, 11, wood); set(0, 15, '#d9a440'); set(1, 15, woodD);
      break; }
    case 'spear': {
      line(1, 14, 11, 4, wood); line(2, 14, 11, 5, woodD); for (let i = 0; i < 4; i++) { set(11 + i, 4 - i, '#dfe6ee'); set(12 + i, 4 - i, '#9aa4b0'); set(11 + i, 3 - i, '#ffffff'); }
      set(10, 3, '#9aa4b0'); set(12, 5, '#9aa4b0'); set(5, 10, '#d04040'); set(6, 9, '#d04040'); break; }
    case 'baxe': case 'axe': {
      const big = s === 'baxe'; line(2, 14, 11, 5, wood); line(3, 14, 12, 5, woodD);
      const hc = big ? '#c8d0da' : tc; const r = big ? 5 : 3;
      for (let y = -r; y <= r; y++) for (let x = 0; x <= r; x++) if (x * x * 0.6 + y * y * 0.8 <= r * r * 0.9) set(9 + x - (y > 0 ? 0 : 0), 4 + y + 0, x === r - 1 || x === r ? shade(hc, 1.15) : hc);
      if (big) { for (let y = -3; y <= 3; y++) set(7, 6 + y, '#8a929c'); } break; }
    case 'pick': {
      line(2, 14, 10, 6, wood); line(3, 14, 11, 6, woodD);
      for (let i = 0; i < 6; i++) { set(4 + i, 2 + (i > 3 ? i - 3 : 0) * 0 + Math.round(Math.abs(i - 2.5) * 0.5), tc); }
      line(3, 3, 7, 1, tc); line(7, 1, 12, 1, tc); line(12, 1, 14, 5, tc); line(13, 2, 14, 6, shade(tc, 0.7)); line(3, 4, 7, 2, shade(tc, 0.75)); line(8, 2, 12, 2, shade(tc, 0.8)); set(10, 4, '#555'); set(9, 5, '#555'); break; }
    case 'shears': {
      line(3, 12, 11, 4, '#e8ecf0'); line(4, 12, 12, 4, '#a8b0b8'); line(3, 4, 11, 12, '#d8dde2'); line(4, 4, 12, 12, '#98a0a8');
      for (const [cx, cy] of [[3, 13], [12, 13]]) { set(cx - 1, cy, '#d04040'); set(cx + 1, cy, '#d04040'); set(cx, cy - 1, '#d04040'); set(cx, cy + 1, '#d04040'); } break; }
    case 'stick': { line(2, 14, 13, 3, '#c98a3e'); line(3, 14, 14, 3, '#8a5a2b'); set(13, 2, '#ffe070'); set(14, 2, '#ffe070'); set(12, 3, '#ffe070'); break; }
    case 'hammer': { line(3, 14, 9, 8, wood); line(4, 14, 10, 8, woodD); for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) { const px = 7 + x - (y >> 1), py = 1 + y + (x >> 1); set(px, py, (x === 0 || y === 0) ? '#9fe7ff' : (x === 7 || y === 5) ? '#3a5f8a' : '#5f9fd6'); } set(10, 4, '#ffff88'); set(11, 4, '#ffff88'); break; }
    case 'bow': {
      for (let i = 0; i < 13; i++) { const t = i / 12, x = 3 + Math.round(Math.sin(t * Math.PI) * 9 * 0.7) + Math.round(t * 9), y = 13 - Math.round(t * 12); set(x, y, i % 4 === 0 ? woodD : wood); }
      line(3, 13, 12, 1, '#eeeeee'); break; }
    case 'xbow': {
      line(2, 13, 10, 5, wood); line(3, 13, 11, 5, woodD); line(4, 3, 12, 11, '#6a6e76'); line(5, 3, 13, 11, '#4a4e56'); line(4, 4, 7, 8, '#ddd'); line(8, 8, 12, 12, '#ddd'); set(11, 4, '#e9eef4'); set(12, 3, '#ffffff'); break; }
    case 'arrow': { line(2, 13, 12, 3, '#a07040'); set(13, 2, '#e9eef4'); set(12, 2, '#b0b8c0'); set(13, 3, '#b0b8c0'); set(14, 1, '#ffffff'); set(1, 13, '#f0f0f0'); set(2, 14, '#f0f0f0'); set(1, 14, '#ff5050'); set(3, 14, '#f0f0f0'); set(1, 12, '#f0f0f0'); break; }
    case 'fireball': { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 8.5); if (d < 5.5) set(x, y, d < 2 ? '#fff6a0' : d < 3.5 ? '#ffb02e' : '#ff5a1f'); else if (d < 6.5 && hash3(x, y, 9) > 0.5) set(x, y, '#d02a10'); } set(7, 1, '#ff8a20'); set(8, 2, '#ffb02e'); set(6, 2, '#ff5a1f'); break; }
    case 'bomb': { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 9); if (d < 5) set(x, y, (x < 6 && y < 8) ? '#5a5f6e' : '#262833'); } set(10, 4, '#8a6a40'); set(11, 3, '#8a6a40'); set(12, 2, '#ffd040'); set(13, 1, '#ff7020'); set(12, 1, '#fff0a0'); break; }
    case 'seed': { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot((x - 7.5) * 1.15, y - 8.5); if (d < 5) set(x, y, d < 2.5 ? '#ffe9a8' : '#e0b860'); } line(8, 4, 10, 1, '#4caf50'); set(11, 1, '#7ddc6a'); set(9, 1, '#7ddc6a'); set(6, 7, '#fff7d8'); break; }
    case 'blink': { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.abs(x - 7.5) + Math.abs(y - 7.5); if (d < 6.5) set(x, y, d < 2.5 ? '#f0d8ff' : d < 4.5 ? '#b26bff' : '#6a2fb8'); } break; }
    case 'snowball': { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 5) set(x, y, (x + y < 13) ? '#ffffff' : '#cfe0f0'); } break; }
    case 'tnt': { for (let y = 3; y < 15; y++) for (let x = 2; x < 14; x++) set(x, y, (y >= 7 && y <= 10) ? (((x + y) >> 1) % 2 ? '#26262c' : '#f5c728') : (x === 2 || y === 3) ? '#e2604f' : '#b8382a'); line(8, 3, 9, 0, '#8a6a40'); set(10, 0, '#ffd040'); break; }
    case 'wand': { line(2, 14, 10, 6, '#6a4a8a'); line(3, 14, 11, 6, '#4a2f6a'); for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) if (Math.abs(x - 2.5) + Math.abs(y - 2.5) < 3.2) set(9 + x, 1 + y, (x + y < 4) ? '#e8fbff' : '#7fd8ff'); break; }
    case 'hook': { line(2, 14, 8, 8, '#a08060'); line(3, 14, 9, 8, '#806040'); line(8, 8, 11, 2, '#c0c8d0'); line(11, 2, 14, 4, '#c0c8d0'); line(14, 4, 13, 6, '#e0e6ec'); line(8, 8, 5, 4, '#c0c8d0'); line(5, 4, 6, 2, '#e0e6ec'); break; }
    case 'shield': { const tcl = TEAMS[team].col; for (let y = 1; y < 15; y++) for (let x = 2; x < 14; x++) { const w = y < 9 ? 6 : 6 - (y - 9) * 1.1; if (Math.abs(x - 7.5) < w) set(x, y, Math.abs(x - 7.5) > w - 1.2 || y === 1 ? '#c8ccd2' : (Math.abs(x - 7.5) < 1 || (y >= 6 && y <= 7)) ? '#f5f5f5' : tcl); } break; }
    case 'potion': { const c = it ? it.col : '#ff4a6a'; for (let y = 6; y < 15; y++) for (let x = 3; x < 13; x++) { const d = Math.hypot(x - 7.5, y - 10); if (d < 4.6) set(x, y, d > 3.8 ? '#d8e4ee' : y < 8 ? '#e8f4ff' : (x < 6 && y < 11) ? shade(c, 1.35) : c); } for (let y = 2; y < 6; y++) { set(6, y, '#d8e4ee'); set(9, y, '#d8e4ee'); set(7, y, y < 4 ? '#e8f4ff' : c); set(8, y, y < 4 ? '#e8f4ff' : c); } for (let x = 6; x < 10; x++) set(x, 1, '#8a5a2b'); break; }
    case 'apple': { for (let y = 3; y < 15; y++) for (let x = 2; x < 14; x++) { const d = Math.hypot(x - 7.5, (y - 9) * 1.1); if (d < 5.6) set(x, y, (x < 6 && y < 8) ? '#fff2a0' : d > 4.6 ? '#c88a10' : '#f5c728'); } line(8, 3, 9, 1, '#6a4a2a'); set(10, 2, '#5ccf4a'); set(11, 2, '#5ccf4a'); break; }
    case 'trapit': { for (let x = 1; x < 15; x++) { set(x, 13, '#6a6e76'); set(x, 14, '#4a4e56'); } for (let k = 0; k < 4; k++) { const cx = 2 + k * 4; line(cx, 12, cx + 1, 6, '#e0e6ec'); line(cx + 2, 12, cx + 1, 6, '#a8b0b8'); } break; }
    case 'ingot_iron': case 'ingot_gold': { const g = s === 'ingot_gold'; const a = g ? '#ffe070' : '#f4f8fc', b = g ? '#f0b020' : '#c8d0da', c = g ? '#b07a10' : '#8a929c'; for (let y = 5; y < 12; y++) for (let x = 1; x < 15; x++) { const sl = (y - 5); if (x < 2 + sl * 0.4 || x > 14 - sl * 0.4) continue; set(x, y, y < 7 ? a : y > 9 ? c : b); } break; }
    case 'gem_crys': case 'gem_em': { const g = s === 'gem_em'; const a = g ? '#b8ffd0' : '#e0fcff', b = g ? '#38e07b' : '#5ee9ff', c = g ? '#14904a' : '#1a8aa8'; for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) { const d = Math.abs(x - 7.5) * (g ? 1 : 1.25) + Math.abs(y - 7.5) * (g ? 1.2 : 0.95); if (d < 6.8) set(x, y, d > 5.6 ? c : (x < 7 && y < 7) ? a : b); } break; }
    case 'armor': { for (let y = 2; y < 15; y++) for (let x = 2; x < 14; x++) { const sh = y < 6 && (x < 5 || x > 10); const body = x >= 4 && x <= 11; if ((sh || body) && !(y < 4 && x > 5 && x < 10)) set(x, y, (x === 7 || x === 8) && y > 5 ? '#a8b0b8' : '#d8dee6'); } break; }
    default: { for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) set(x, y, '#ff00ff'); }
  }
  return P;
}

// biểu tượng HTML (dataURL) cho vật phẩm: sprite phóng to, hoặc khối vẽ đẳng cự
const iconCache = new Map();
export function itemIcon(atlas, id, team = 0) {
  const key = id + ':' + team; if (iconCache.has(key)) return iconCache.get(key);
  const it = ITEMS[id]; const c = mk(64, 64), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  let blockId = null; if (it && (it.kind === 'block')) blockId = it.block === 'team' ? B.WOOL0 + team : it.block;
  if (id === 'tnt') blockId = -1;
  if (blockId != null) {
    const t = blockId === -1 ? [49, 48, 48] : BLOCKS[blockId].t;
    const top = tileCanvas(atlas, t[0]), side = tileCanvas(atlas, t[1]);
    // đẳng cự: mặt trên, trái, phải
    x.save(); x.setTransform(1.75, 0.875, -1.75, 0.875, 32, 4); x.drawImage(top, 0, 0); x.restore();
    x.save(); x.setTransform(1.75, 0.875, 0, 1.95, 4, 18); x.drawImage(side, 0, 0); x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 0, 16, 16); x.restore();
    x.save(); x.setTransform(1.75, -0.875, 0, 1.95, 32, 32); x.drawImage(side, 0, 0); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, 0, 16, 16); x.restore();
  } else {
    const P = sprite(id, team);
    // viền tối 1 px để nổi trên nền
    for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) { if (P[y * 16 + xx]) continue; let nb = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = xx + dx, b = y + dy; if (a >= 0 && b >= 0 && a < 16 && b < 16 && P[b * 16 + a]) nb = true; } if (nb) { x.fillStyle = 'rgba(10,12,20,.55)'; x.fillRect(xx * 4, y * 4, 4, 4); } }
    for (let i = 0; i < 256; i++) { const p = P[i]; if (!p) continue; x.fillStyle = 'rgb(' + p[0] + ',' + p[1] + ',' + p[2] + ')'; x.fillRect((i % 16) * 4, (i >> 4) * 4, 4, 4); }
  }
  const u = c.toDataURL(); iconCache.set(key, u); return u;
}

// ---------- da nhân vật 64×64 ----------
// bố cục hộp: đầu 8×8×8 (0,0) · thân 8×12×4 (16,16) · tay 4×12×4 (40,16) · chân 4×12×4 (0,16) · mũ/lớp ngoài đầu (32,0)
export const SKIN_UV = { head: [0, 0, 8, 8, 8], body: [16, 16, 8, 12, 4], arm: [40, 16, 4, 12, 4], leg: [0, 16, 4, 12, 4], hat: [32, 0, 8, 8, 8] };
export const SKINS = [
  { id: 'scout', vi: 'Trinh sát', en: 'Scout', lvl: 0 },
  { id: 'knight', vi: 'Hiệp sĩ', en: 'Knight', lvl: 3 },
  { id: 'ninja', vi: 'Nhẫn giả', en: 'Shadow', lvl: 5 },
  { id: 'robot', vi: 'Người máy', en: 'Robot', lvl: 8 },
  { id: 'bear', vi: 'Gấu nâu', en: 'Bear', lvl: 11 },
  { id: 'astro', vi: 'Phi hành gia', en: 'Astronaut', lvl: 14 },
  { id: 'pirate', vi: 'Hải tặc', en: 'Corsair', lvl: 18 },
  { id: 'mage', vi: 'Pháp sư', en: 'Mage', lvl: 22 },
  { id: 'golem', vi: 'Thạch nhân', en: 'Stone golem', lvl: 27 },
  { id: 'dragon', vi: 'Long kỵ', en: 'Dragon rider', lvl: 33 },
];
const SKIN_TONES = ['#f2c7a0', '#d9a27a', '#a86d48', '#6e4630', '#f7d9bd'];
// vẽ da vào ctx tại (ox,oy) kích thước 64
export function paintSkin(ctx, ox, oy, skinId, team, armor, tone = 0, seed = 1) {
  const T = TEAMS[team] || TEAMS[0];
  const fill = (u, v, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(ox + u, oy + v, w, h); };
  const px = (u, v, col) => fill(u, v, 1, 1, col);
  const noisy = (u, v, w, h, col, amt = 14, s = 3) => { const b = hx(col); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = (hash3(u + x, v + y, s + seed) - 0.5) * amt; px(u + x, v + y, 'rgb(' + cl(b[0] + n) + ',' + cl(b[1] + n) + ',' + cl(b[2] + n) + ')'); } };
  // phủ cả bố cục hộp: fn(face, u, v, w, h)
  const box = (key, fn) => { const [u, v, w, h, d] = SKIN_UV[key]; fn('top', u + d, v, w, d); fn('bottom', u + d + w, v, w, d); fn('right', u, v + d, d, h); fn('front', u + d, v + d, w, h); fn('left', u + d + w, v + d, d, h); fn('back', u + d + w + d, v + d, w, h); };
  ctx.clearRect(ox, oy, 64, 64);
  const skin = SKIN_TONES[tone % SKIN_TONES.length];
  const tc = T.col, tcd = 'rgb(' + hx(T.col).map((c) => c * 0.62 | 0).join(',') + ')';
  const armorCol = [null, '#8f969e', '#dde3ea', '#56dbe8'][armor || 0];
  let shirt = tc, pants = '#3a3f52', shoes = '#2a2420', hair = '#3b2a1e';
  const S = skinId;
  if (S === 'ninja') { shirt = '#23252e'; pants = '#1b1d24'; hair = '#16171c'; }
  if (S === 'robot') { shirt = '#9aa6b4'; pants = '#6c7684'; shoes = '#4a5260'; }
  if (S === 'bear') { shirt = '#7a4e2c'; pants = '#6a4226'; shoes = '#4a2e1a'; }
  if (S === 'astro') { shirt = '#eef1f5'; pants = '#dfe3ea'; shoes = '#9aa0aa'; }
  if (S === 'pirate') { shirt = '#efe6d2'; pants = '#3a2c22'; shoes = '#20160f'; hair = '#20140c'; }
  if (S === 'mage') { shirt = '#3a2a6a'; pants = '#2e2256'; shoes = '#1e163a'; hair = '#d8d8e8'; }
  if (S === 'golem') { shirt = '#7e8288'; pants = '#6a6e74'; shoes = '#55585e'; }
  if (S === 'dragon') { shirt = '#2f6a4a'; pants = '#244e38'; shoes = '#1a3828'; }
  const faceCol = S === 'robot' ? '#b8c2ce' : S === 'bear' ? '#8a5a34' : S === 'golem' ? '#8e9298' : S === 'dragon' ? '#4fa070' : skin;
  // --- đầu ---
  box('head', (f, u, v, w, h) => {
    noisy(u, v, w, h, faceCol, S === 'golem' ? 34 : 10, 5);
    if (f === 'top' || f === 'back' || ((f === 'left' || f === 'right') && true)) {
      if (S === 'scout' || S === 'knight' || S === 'pirate' || S === 'mage' || S === 'astro') { if (f === 'top') noisy(u, v, w, h, hair, 18, 6); else if (f === 'back') noisy(u, v, w, 5, hair, 18, 6); else fill(u, v, w, 3, hair); }
    }
    if (f === 'front') {
      if (S !== 'ninja' && S !== 'astro') { if (S === 'scout' || S === 'pirate' || S === 'mage' || S === 'knight') fill(u, v, w, 2, hair); }
      const ey = v + 4;
      if (S === 'robot') { fill(u + 1, v + 3, 6, 2, '#1c2430'); fill(u + 1, v + 3, 2, 2, '#5ef0ff'); fill(u + 5, v + 3, 2, 2, '#5ef0ff'); fill(u + 2, v + 6, 4, 1, '#3a4452'); }
      else if (S === 'ninja') { noisy(u, v, w, h, '#23252e', 8, 7); fill(u + 1, v + 3, 6, 2, skin); px(u + 2, v + 3, '#fff'); px(u + 2, v + 4, '#14161c'); px(u + 5, v + 3, '#fff'); px(u + 5, v + 4, '#14161c'); fill(u, v + 2, w, 1, tc); }
      else if (S === 'astro') { fill(u, v, w, h, '#eef1f5'); fill(u + 1, v + 2, 6, 5, '#26405e'); fill(u + 2, v + 3, 2, 1, '#7ac8ff'); px(u + 6, v + 5, '#7ac8ff'); }
      else { // mắt to có điểm sáng
        fill(u + 1, ey - 1, 2, 2, '#ffffff'); fill(u + 5, ey - 1, 2, 2, '#ffffff'); px(u + 2, ey - 1, '#1e2230'); px(u + 2, ey, '#1e2230'); px(u + 5, ey - 1, '#1e2230'); px(u + 5, ey, '#1e2230');
        if (S === 'bear') { fill(u + 3, v + 5, 2, 2, '#c99a6a'); px(u + 3, v + 5, '#2a1a10'); px(u + 4, v + 5, '#2a1a10'); }
        else if (S === 'golem') { fill(u + 1, ey - 1, 2, 2, '#ffb030'); fill(u + 5, ey - 1, 2, 2, '#ffb030'); fill(u + 2, v + 6, 4, 1, '#55585e'); }
        else if (S === 'dragon') { fill(u + 1, ey - 1, 2, 2, '#ffe060'); fill(u + 5, ey - 1, 2, 2, '#ffe060'); px(u + 2, ey - 1, '#201a08'); px(u + 5, ey - 1, '#201a08'); fill(u + 2, v + 6, 4, 1, '#2a6044'); }
        else { fill(u + 3, v + 6, 2, 1, '#b06a5a'); px(u + 1, v + 5, '#e8a090'); px(u + 6, v + 5, '#e8a090'); }
        if (S === 'pirate') { fill(u + 4, ey - 1, 3, 2, '#141414'); fill(u, ey - 2, w, 1, '#141414'); }
      }
      // băng đô màu đội (trừ vài bộ có mũ riêng)
      if (S === 'scout') fill(u, v + 1, w, 1, tc);
    }
    if ((f === 'left' || f === 'right' || f === 'back') && S === 'scout') fill(u, v + 1, w, 1, tc);
    if (S === 'ninja' && f !== 'bottom') { if (f !== 'front') noisy(u, v, w, h, '#23252e', 8, 7); fill(u, v + 2, w, 1, tc); }
    if (S === 'astro' && f !== 'front') noisy(u, v, w, h, '#eef1f5', 8, 8);
    if (S === 'bear' && f === 'top') { fill(u, v, 2, 2, '#5a3a20'); fill(u + 6, v, 2, 2, '#5a3a20'); }
  });
  // lớp mũ (hat) – vẽ lớn hơn đầu 1 chút
  box('hat', (f, u, v, w, h) => {
    if (S === 'knight') { if (f !== 'bottom') { noisy(u, v, w, h, '#b9c0c8', 16, 9); if (f === 'front') { fill(u, v + 3, w, 1, '#30343a'); fill(u + 1, v + 4, 6, 4, 'rgba(0,0,0,0)'); ctx.clearRect(ox + u + 1, oy + v + 4, 6, 4); fill(u + 3, v, 2, 3, tc); } if (f === 'top') fill(u + 3, v, 2, h, tc); } }
    else if (S === 'pirate') { if (f === 'top') noisy(u, v, w, h, '#1e1e24', 10, 10); else if (f !== 'bottom') { fill(u, v, w, 3, '#1e1e24'); fill(u, v + 2, w, 1, tc); } }
    else if (S === 'mage') { if (f === 'top') noisy(u, v, w, h, '#4a3a8a', 12, 11); else if (f !== 'bottom') { fill(u, v, w, 3, '#4a3a8a'); fill(u, v + 2, w, 1, '#ffd24a'); } }
    else if (S === 'dragon') { if (f === 'top') { fill(u + 1, v + 1, 1, 2, '#e8e0c0'); fill(u + 6, v + 1, 1, 2, '#e8e0c0'); } }
    else if (S === 'robot') { if (f === 'top') { fill(u + 3, v + 3, 2, 2, tc); } }
  });
  // --- thân ---
  box('body', (f, u, v, w, h) => {
    noisy(u, v, w, h, shirt, 12, 12);
    if (S === 'scout' || S === 'knight' || S === 'golem') { if (f === 'front' || f === 'back') { fill(u, v + 8, w, 1, '#3a2a1a'); px(u + 3, v + 8, '#e0b040'); } }
    if (S === 'scout' && f === 'front') { fill(u + 2, v, 4, 1, skin); fill(u + 3, v + 1, 2, 1, skin); }
    if (S !== 'scout' && (f === 'front' || f === 'back')) { fill(u, v + 4, w, 2, tc); }
    if (S === 'scout' && (f === 'front' || f === 'back')) { fill(u + 1, v + 2, 1, 6, tcd); fill(u + 6, v + 2, 1, 6, tcd); }
    if (S === 'robot' && f === 'front') { fill(u + 2, v + 7, 4, 3, '#3a4452'); px(u + 3, v + 8, '#5ef0ff'); px(u + 4, v + 8, '#ff5a5a'); }
    if (S === 'astro' && f === 'front') { fill(u + 2, v + 7, 4, 3, '#3a4a6a'); px(u + 3, v + 8, '#5ef0ff'); }
    if (S === 'pirate' && f === 'front') { fill(u + 3, v, 2, 6, '#c8a070'); fill(u, v + 8, w, 1, '#2a1a0a'); px(u + 4, v + 8, '#ffd24a'); }
    if (S === 'mage' && f === 'front') { fill(u + 3, v, 2, h, '#ffd24a'); }
    if (S === 'bear' && f === 'front') noisy(u + 2, v + 3, 4, 7, '#a8784c', 10, 13);
    if (S === 'dragon') { if (f === 'front') { for (let y = 0; y < h; y += 2) fill(u + 2, v + y, 4, 1, '#3f8a60'); } if (f === 'back') { fill(u + 1, v + 1, 2, 5, '#a8e0c0'); fill(u + 5, v + 1, 2, 5, '#a8e0c0'); } }
    if (S === 'golem' && (f === 'front' || f === 'back')) { px(u + 2, v + 3, '#55585e'); px(u + 5, v + 9, '#55585e'); fill(u + 3, v + 2, 2, 2, '#ff9a30'); }
    if (armorCol) { if (f !== 'bottom' && f !== 'top') { noisy(u, v, w, 8, armorCol, 16, 14); fill(u, v + 3, w, 1, tc); if (f === 'front') { fill(u + 3, v + 1, 2, 6, 'rgba(255,255,255,.35)'); } } else noisy(u, v, w, h, armorCol, 16, 14); }
  });
  // --- tay ---
  box('arm', (f, u, v, w, h) => {
    noisy(u, v, w, h, S === 'robot' ? '#9aa6b4' : S === 'bear' ? '#7a4e2c' : S === 'astro' ? '#eef1f5' : S === 'golem' ? '#7e8288' : S === 'dragon' ? '#2f6a4a' : shirt, 12, 15);
    if (f !== 'top') { if (S === 'scout' || S === 'pirate') noisy(u, v + 5, w, h - 5, skin, 10, 16); }
    if (f === 'bottom') noisy(u, v, w, h, S === 'robot' ? '#6c7684' : S === 'bear' ? '#5a3a20' : S === 'golem' ? '#66696e' : skin, 10, 16);
    if (S === 'astro' && f !== 'top' && f !== 'bottom') fill(u, v + 9, w, 3, '#9aa0aa');
    if (S === 'ninja' && f !== 'top' && f !== 'bottom') fill(u, v + 8, w, 1, tc);
    if (armorCol && f !== 'bottom') noisy(u, v, w, 4, armorCol, 16, 17);
    if (!armorCol && f !== 'bottom' && f !== 'top' && S !== 'scout') fill(u, v + 1, w, 1, tc);
  });
  // --- chân ---
  box('leg', (f, u, v, w, h) => {
    noisy(u, v, w, h, pants, 10, 18);
    if (f !== 'top') fill(u, v + h - 3, w, 3, shoes);
    if (f === 'bottom') noisy(u, v, w, h, shoes, 8, 19);
    if (S === 'scout' && f !== 'top' && f !== 'bottom') fill(u, v, w, 1, '#3a2a1a');
    if (armorCol && f !== 'bottom' && f !== 'top') { noisy(u, v + 1, w, 6, armorCol, 16, 20); fill(u, v + h - 3, w, 3, armorCol === '#56dbe8' ? '#2aa8b8' : '#6a7078'); }
  });
}
