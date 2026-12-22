// Thủ Giường – trang phục nhân vật: da 64×64 hai lớp (lớp trong + lớp ngoài nổi 3D), giáp theo cấp, mặt có chớp mắt.
// Vẽ thẳng vào ImageData (nhanh: ~0,2 ms/bộ) rồi đặt vào ô của bản đồ da.
import { TEAMS } from './data.js';
import { hash3 } from './math.js';

// bố cục [u, v, rộng, cao, sâu] – lớp ngoài (…2) phồng ra 3D; tay/chân trái riêng (cho phép bất đối xứng)
export const SKIN_UV = {
  head: [0, 0, 8, 8, 8], hat: [32, 0, 8, 8, 8],
  leg: [0, 16, 4, 12, 4], body: [16, 16, 8, 12, 4], arm: [40, 16, 4, 12, 4],
  leg2: [0, 32, 4, 12, 4], body2: [16, 32, 8, 12, 4], arm2: [40, 32, 4, 12, 4],
  lleg2: [0, 48, 4, 12, 4], lleg: [16, 48, 4, 12, 4], larm: [32, 48, 4, 12, 4], larm2: [48, 48, 4, 12, 4],
};
// vùng phụ: mí mắt (0,0) 8×2 · miếng giáp vai (24,0) 8×8
export const LID_UV = [0, 0, 8, 2], PAD_UV = [24, 0, 8, 8], WHITE_UV = [61 / 64, 5 / 64];

export const SKINS = [
  { id: 'scout', vi: 'Trinh sát', en: 'Scout', lvl: 0 },
  { id: 'farmer', vi: 'Nông dân nón lá', en: 'Rice farmer', lvl: 2 },
  { id: 'knight', vi: 'Hiệp sĩ', en: 'Knight', lvl: 3 },
  { id: 'chef', vi: 'Đầu bếp', en: 'Chef', lvl: 4 },
  { id: 'ninja', vi: 'Nhẫn giả', en: 'Shadow', lvl: 5 },
  { id: 'cat', vi: 'Mèo mun', en: 'Black cat', lvl: 7 },
  { id: 'robot', vi: 'Người máy', en: 'Robot', lvl: 8 },
  { id: 'warrior', vi: 'Võ sĩ', en: 'Duelist', lvl: 9 },
  { id: 'bear', vi: 'Gấu nâu', en: 'Bear', lvl: 11 },
  { id: 'northman', vi: 'Chiến binh phương Bắc', en: 'Northman', lvl: 13 },
  { id: 'astro', vi: 'Phi hành gia', en: 'Astronaut', lvl: 14 },
  { id: 'neon', vi: 'Tay đua neon', en: 'Neon runner', lvl: 15 },
  { id: 'frost', vi: 'Băng hậu', en: 'Frost queen', lvl: 17 },
  { id: 'pirate', vi: 'Hải tặc', en: 'Corsair', lvl: 18 },
  { id: 'panda', vi: 'Gấu trúc', en: 'Panda', lvl: 20 },
  { id: 'mage', vi: 'Pháp sư', en: 'Mage', lvl: 22 },
  { id: 'sandking', vi: 'Vua sa mạc', en: 'Sand king', lvl: 24 },
  { id: 'diver', vi: 'Thợ lặn', en: 'Deep diver', lvl: 26 },
  { id: 'golem', vi: 'Thạch nhân', en: 'Stone golem', lvl: 27 },
  { id: 'magma', vi: 'Người dung nham', en: 'Magma', lvl: 30 },
  { id: 'dragon', vi: 'Long kỵ', en: 'Dragon rider', lvl: 33 },
  { id: 'phantom', vi: 'Bóng ma', en: 'Phantom', lvl: 36 },
  { id: 'monarch', vi: 'Quốc vương', en: 'Monarch', lvl: 39 },
  { id: 'seraph', vi: 'Thiên sứ', en: 'Seraph', lvl: 42 },
];
const TONES = ['#f2c7a0', '#d9a27a', '#a86d48', '#6e4630', '#f7d9bd'];
// màu giáp theo cấp: [chính, sáng, tối, viền]
const ARM = [null, ['#8d949c', '#b8bec6', '#5a6068', '#6e757d'], ['#dfe5ec', '#ffffff', '#98a2ae', '#b8c2cc'], ['#4fd6e4', '#b8fbff', '#1f8fa0', '#2fb4c4'], ['#3b3050', '#7a68a0', '#16111f', '#2a2238']]; // [gear2] cấp 4: giáp hắc ngọc (tím đen)

const hexC = new Map();
function hx(c) { let v = hexC.get(c); if (!v) { v = c === 'clear' ? [0, 0, 0, 0] : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255]; hexC.set(c, v); } return v; }
const mul = (c, k) => { const a = hx(c); return '#' + [0, 1, 2].map((i) => Math.max(0, Math.min(255, a[i] * k | 0)).toString(16).padStart(2, '0')).join(''); };
const mix = (c, d, k) => { const a = hx(c), b = hx(d); return '#' + [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k).toString(16).padStart(2, '0')).join(''); };

let IMG = null, BUF = null, SEED = 1;
// ---- bộ vẽ ----
const px = (u, v, c) => { if (u < 0 || v < 0 || u > 63 || v > 63) return; const a = hx(c), i = (v * 64 + u) * 4; BUF[i] = a[0]; BUF[i + 1] = a[1]; BUF[i + 2] = a[2]; BUF[i + 3] = a[3]; };
const f = (u, v, w, h, c) => { for (let y = v; y < v + h; y++) for (let x = u; x < u + w; x++) px(x, y, c); };
// nhiễu nhẹ có hạt (ổn định theo vị trí) + tô sáng hàng trên – kiểu điểm ảnh, không lấm tấm
const n = (u, v, w, h, c, amt = 12, s = 3) => { const a = hx(c); for (let y = v; y < v + h; y++) for (let x = u; x < u + w; x++) { const r = (hash3(x, y, s + SEED * 7) - 0.5) * amt; const i = (y * 64 + x) * 4; BUF[i] = a[0] + r; BUF[i + 1] = a[1] + r; BUF[i + 2] = a[2] + r; BUF[i + 3] = a[3]; } };
const sh = (u, v, w, h, k) => { for (let y = v; y < v + h; y++) for (let x = u; x < u + w; x++) { const i = (y * 64 + x) * 4; if (!BUF[i + 3]) continue; BUF[i] *= k; BUF[i + 1] *= k; BUF[i + 2] *= k; } };
const clr = (u, v, w, h) => f(u, v, w, h, 'clear');
// duyệt các mặt của một hộp: fn(mặt, u, v, w, h)
const FACES = ['top', 'bottom', 'right', 'front', 'left', 'back'];
function part(key, fn) { const [u, v, w, h, d] = SKIN_UV[key]; const R = { top: [u + d, v, w, d], bottom: [u + d + w, v, w, d], right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + d + w + d, v + d, w, h] }; for (const F of FACES) { const r = R[F]; fn(F, r[0], r[1], r[2], r[3]); } }
const SIDE = (F) => F !== 'top' && F !== 'bottom';
// vòng quanh chi (4 mặt bên) từ hàng r, cao k
const ring = (key, r, k, c, amt = 0) => part(key, (F, u, v, w) => { if (SIDE(F)) (amt ? n(u, v + r, w, k, c, amt, 31) : f(u, v + r, w, k, c)); });
const both = (k, fn) => { fn(k); fn('l' + k); };
const limbs = (k, fn) => both(k, (key) => part(key, fn));

// ---- mặt (ô trước của đầu, góc trên-trái (u,v)) ----
function face(u, v, o) {
  const eye = o.eye || '#1e2230', wh = o.white || '#ffffff', brow = o.brow;
  if (o.eyes !== false) {
    f(u + 1, v + 3, 2, 2, wh); f(u + 5, v + 3, 2, 2, wh);
    px(u + 2, v + 3, o.iris || mix(eye, '#ffffff', 0.25)); px(u + 2, v + 4, eye); px(u + 5, v + 3, o.iris || mix(eye, '#ffffff', 0.25)); px(u + 5, v + 4, eye);
    if (brow) { f(u + 1, v + 2, 2, 1, brow); f(u + 5, v + 2, 2, 1, brow); }
  }
  if (o.nose !== false) { px(u + 3, v + 5, mul(o.skin, 0.9)); px(u + 4, v + 5, mul(o.skin, 0.86)); }
  if (o.mouth) { f(u + 3, v + 6, 2, 1, o.mouth); px(u + 2, v + 6, mul(o.skin, 0.88)); px(u + 5, v + 6, mul(o.skin, 0.88)); }
  if (o.blush) { px(u + 1, v + 5, mix(o.skin, '#ff7a8a', 0.35)); px(u + 6, v + 5, mix(o.skin, '#ff7a8a', 0.35)); }
}
// mí mắt (chớp / nheo): cột 1-2, 5-6 – hàng 0 màu da, hàng 1 hàng mi
function lids(skin, lash) { clr(0, 0, 8, 2); for (const c of [1, 2, 5, 6]) { px(c, 0, mul(skin, 0.93)); px(c, 1, lash || mul(skin, 0.55)); } }
// tóc
function hair(col, style) {
  const d = mul(col, 0.78);
  part('head', (F, u, v, w, h) => {
    if (style === 'none') return;
    if (F === 'top') { n(u, v, w, h, col, 16, 6); if (style === 'spiky') for (let x = 0; x < w; x += 2) px(u + x, v + (x & 2 ? 1 : 3), d); }
    else if (F === 'back') { n(u, v, w, style === 'long' ? 8 : style === 'bun' ? 6 : 5, col, 16, 6); f(u, v + (style === 'long' ? 7 : style === 'bun' ? 5 : 4), w, 1, d); }
    else if (F === 'left' || F === 'right') { const k = style === 'long' ? 7 : 3; n(u, v, w, k, col, 16, 6); f(F === 'right' ? u + w - 2 : u, v + k, 2, style === 'long' ? 1 : 2, col); }
    else if (F === 'front') { n(u, v, w, style === 'long' ? 2 : 2, col, 14, 6); if (style === 'spiky') { px(u + 2, v + 2, col); px(u + 5, v + 2, col); } if (style === 'long') { f(u, v + 2, 1, 4, col); f(u + 7, v + 2, 1, 4, col); } if (style === 'short') px(u + 6, v + 2, col); }
  });
  if (style === 'bun') part('hat', (F, u, v, w, h) => { if (F === 'top') f(u + 2, v + 4, 4, 3, col); if (F === 'back') { f(u + 2, v, 4, 2, col); px(u + 3, v + 2, d); } });
}
// thân/tay/chân cơ bản
function clothes(o) {
  const { skin } = o;
  part('body', (F, u, v, w, h) => {
    n(u, v, w, h, o.shirt, 12, 12);
    if (SIDE(F)) { sh(u, v + h - 1, w, 1, 0.82); }
    if (F === 'front' && o.neck !== false) { f(u + 3, v, 2, 1, skin); if (o.neck === 'v') px(u + 3, v + 1, skin), px(u + 4, v + 1, skin); }
    if (o.belt && SIDE(F)) { f(u, v + 8, w, 1, o.belt); if (F === 'front') px(u + 3, v + 8, o.buckle || '#e0b040'); }
    if (o.pantsTop && SIDE(F)) n(u, v + 9, w, 3, o.pants, 10, 12);
  });
  limbs('arm', (F, u, v, w, h) => {
    n(u, v, w, h, o.sleeveCol || o.shirt, 12, 15);
    const sl = o.sleeve === 'short' ? 4 : o.sleeve === 'none' ? 0 : 12;
    if (sl < 12 && F !== 'top') n(u, v + sl, w, h - sl, skin, 8, 16);
    if (sl === 12 && o.cuff && SIDE(F)) f(u, v + 8, w, 1, o.cuff);
    if (o.glove && F !== 'top') { n(u, v + 9, w, 3, o.glove, 10, 17); if (F === 'bottom') n(u, v, w, h, o.glove, 10, 17); }
    else if (F === 'bottom') n(u, v, w, h, sl === 12 && !o.bareHands ? mul(o.sleeveCol || o.shirt, 0.8) : skin, 8, 16);
    if (SIDE(F) && sl === 12 && !o.glove && !o.cuffless) { n(u, v + 10, w, 2, skin, 8, 16); }
  });
  limbs('leg', (F, u, v, w, h) => {
    n(u, v, w, h, o.pants, 10, 18);
    if (F === 'top') return;
    if (SIDE(F)) sh(u, v, w, 1, 0.8);
    const sk = o.boots ? 5 : 3; n(u, v + h - sk, w, sk, o.shoes, 8, 19); if (SIDE(F)) f(u, v + h - 1, w, 1, mul(o.shoes, 0.7)); if (F === 'bottom') n(u, v, w, h, mul(o.shoes, 0.75), 8, 19);
    if (o.boots && SIDE(F)) f(u, v + h - sk, w, 1, mul(o.shoes, 1.25));
  });
}
// giáp theo cấp (lớp ngoài): áo giáp ngực, giáp vai, quần giáp + ủng; viền màu đội
function armour(tier, T) {
  const A = ARM[Math.min(tier, 4)]; if (!A) return; const [c, li, dk, ed] = A; const amt = tier === 1 ? 6 : 10;
  const plate = (u, v, w, h, s) => { n(u, v, w, h, c, amt, s); if (tier === 1) { const m = mix(c, dk, 0.4); for (let y = v + 1; y < v + h; y += 2) for (let x = u + (y >> 1 & 1); x < u + w; x += 2) px(x, y, m); } f(u, v, w, 1, li); };
  part('body2', (F, u, v, w, h) => {
    if (F === 'bottom') return; if (F === 'top') { plate(u, v, w, h, 41); return; }
    plate(u, v, w, 9, 42); f(u, v + 8, w, 1, ed);
    if (F === 'front' || F === 'back') { f(u, v + 3, w, 1, T); if (tier >= 2) { px(u + 1, v + 1, li); px(u + w - 2, v + 1, li); f(u + 3, v + 4, 2, 4, mul(c, 1.06)); px(u + 3, v + 5, li); } if (tier === 3) { px(u + 2, v + 6, '#ffffff'); px(u + 5, v + 2, '#ffffff'); } if (tier >= 4) f(u + 3, v + 4, 2, 3, '#fff6c0'); }
    else { f(u, v + 3, w, 1, T); }
  });
  both('arm2', (key) => part(key, (F, u, v, w, h) => { if (F === 'bottom') return; if (F === 'top') { plate(u, v, w, h, 43); return; } plate(u, v, w, 4, 44); f(u, v + 3, w, 1, ed); if (tier >= 2) f(u, v + 9, w, 2, mix(c, '#000000', 0.15)), f(u, v + 9, w, 1, li); }));
  both('leg2', (key) => part(key, (F, u, v, w, h) => {
    if (F === 'top' || F === 'bottom') return; plate(u, v, w, 6, 45); f(u, v + 5, w, 1, ed); if (F === 'front') px(u + 1, v + 3, tier >= 2 ? li : dk);
    n(u, v + 8, w, 4, mul(c, 0.9), amt, 46); f(u, v + 8, w, 1, li); f(u, v + 11, w, 1, dk);
  }));
  // miếng vai 3D
  const [pu, pv, pw, ph] = PAD_UV; n(pu, pv, pw, ph, c, amt, 47); f(pu, pv, pw, 1, li); f(pu, pv + ph - 2, pw, 1, T); f(pu, pv + ph - 1, pw, 1, dk); if (tier >= 2) { px(pu + 2, pv + 3, li); px(pu + 5, pv + 3, li); }
}

// ---- từng bộ trang phục: { base, x(ctx) } ----
const O = {
  scout(o) { o.hair = '#3b2a1e'; o.hs = 'short'; o.shirt = o.T; o.sleeve = 'short'; o.belt = '#4a3424';
    o.x = () => { part('head', (F, u, v, w) => { if (SIDE(F)) f(u, v + 1, w, 1, o.T); });
      part('body', (F, u, v, w, h) => { if (F === 'front' || F === 'back') { f(u + 1, v, 1, 8, o.TD); f(u + 6, v, 1, 8, o.TD); } if (F === 'back') n(u + 2, v + 1, 4, 6, '#6a4a2e', 10, 51); });
      part('body2', (F, u, v, w) => { if (F === 'back') { n(u + 2, v + 1, 4, 6, '#7a5634', 10, 52); f(u + 2, v + 1, 4, 1, '#9a7044'); px(u + 3, v + 3, '#e0b040'); } }); } },
  farmer(o) { o.hair = '#1e1612'; o.hs = 'short'; o.shirt = '#d8c9a4'; o.pants = '#2e2a26'; o.shoes = '#5a4a36'; o.sleeve = 'long'; o.cuffless = false;
    o.x = () => { part('hat', (F, u, v, w, h) => { if (F === 'top') { n(u, v, w, h, '#e9d48a', 14, 61); f(u + 3, v + 3, 2, 2, '#f6e6a8'); } else if (SIDE(F)) { n(u, v, w, 2, '#d9c070', 12, 62); f(u, v + 2, w, 1, o.T); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') { f(u + 3, v, 2, 12, mul(o.shirt, 0.9)); px(u + 3, v + 3, '#8a7a5a'); px(u + 3, v + 7, '#8a7a5a'); } if (SIDE(F)) f(u, v + 8, w, 1, o.T); }); } },
  knight(o) { o.hair = '#6a4a2a'; o.hs = 'short'; o.shirt = o.T; o.pants = '#4a4f5c'; o.sleeve = 'long'; o.sleeveCol = '#8e959e'; o.belt = '#3a2a1a'; o.glove = '#6e757d'; o.boots = true; o.shoes = '#5a6068';
    o.x = () => { part('hat', (F, u, v, w, h) => { if (F === 'bottom') return; n(u, v, w, h, '#b9c0c8', 14, 9); if (F === 'front') { clr(u + 1, v + 3, 6, 5); f(u, v + 3, w, 1, '#30343a'); f(u + 3, v, 2, 3, o.T); } else if (F === 'top') f(u + 3, v, 2, h, o.T); else f(u, v + 7, w, 1, '#8a9098'); });
      part('body', (F, u, v, w, h) => { if (F === 'front') { f(u + 2, v + 1, 4, 6, '#f0f0f0'); f(u + 3, v + 1, 2, 6, o.T); f(u + 2, v + 3, 4, 1, o.T); } }); } },
  chef(o) { o.hair = '#5a3a22'; o.hs = 'short'; o.shirt = '#f4f4f0'; o.pants = '#2a2a30'; o.shoes = '#1a1a1e'; o.sleeve = 'long'; o.mouth = '#9a5048';
    o.x = () => { part('hat', (F, u, v, w, h) => { if (F === 'top') n(u, v, w, h, '#ffffff', 8, 71); else if (SIDE(F)) { n(u, v, w, 3, '#fafafa', 8, 72); f(u, v + 3, w, 1, o.T); } });
      part('head', (F, u, v) => { if (F === 'front') { f(u + 2, v + 6, 4, 1, '#3a2418'); px(u + 1, v + 5, '#3a2418'); px(u + 6, v + 5, '#3a2418'); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') { px(u + 2, v + 2, '#c8c8c4'); px(u + 2, v + 5, '#c8c8c4'); px(u + 5, v + 2, '#c8c8c4'); px(u + 5, v + 5, '#c8c8c4'); f(u + 3, v, 2, 2, o.T); } });
      part('body2', (F, u, v, w, h) => { if (F === 'front') { n(u + 1, v + 7, 6, 5, '#ffffff', 6, 73); f(u + 1, v + 7, 6, 1, o.T); } }); } },
  ninja(o) { o.hair = '#16171c'; o.hs = 'short'; o.shirt = '#23252e'; o.pants = '#1b1d24'; o.shoes = '#121318'; o.sleeve = 'long'; o.glove = '#1b1d24'; o.mouth = null; o.blush = false;
    o.x = () => { part('head', (F, u, v, w, h) => { if (F === 'bottom') return; if (F === 'front') { n(u, v, w, 3, '#23252e', 8, 7); n(u, v + 5, w, 3, '#23252e', 8, 7); f(u, v + 2, w, 1, o.T); } else { n(u, v, w, h, '#23252e', 8, 7); if (SIDE(F)) f(u, v + 2, w, 1, o.T); } if (F === 'back') { f(u + 3, v + 3, 2, 4, o.T); } });
      part('body', (F, u, v, w) => { if (F === 'front') for (let i = 0; i < 8; i++) px(u + i, v + i + 1 > 11 ? 11 : v + i + 1, o.TD); if (SIDE(F)) f(u, v + 8, w, 1, o.T); });
      part('body2', (F, u, v) => { if (F === 'back') { for (let i = 0; i < 9; i++) px(u + 1 + (i * 6 / 9 | 0), v + 9 - i, '#9aa4b0'); px(u + 1, v + 10, '#6a4a2a'); } }); } },
  cat(o) { o.face = '#26232a'; o.hair = '#26232a'; o.hs = 'none'; o.shirt = o.T; o.pants = '#26232a'; o.shoes = '#1a181e'; o.sleeve = 'long'; o.sleeveCol = '#26232a'; o.glove = '#38343e'; o.eye = '#2a1a00'; o.white = '#f5d040'; o.iris = '#2a1a00'; o.mouth = null; o.blush = false; o.lash = '#121014';
    o.x = () => { part('head', (F, u, v, w, h) => { if (F === 'front') { f(u + 3, v + 5, 2, 1, '#ff9ab0'); px(u + 2, v + 6, '#cfcfd8'); px(u + 5, v + 6, '#cfcfd8'); f(u + 3, v + 6, 2, 1, '#3a363e'); } });
      part('hat', (F, u, v, w, h) => { if (F === 'top') { f(u, v + 4, 2, 2, '#26232a'); f(u + 6, v + 4, 2, 2, '#26232a'); } if (F === 'front') { f(u, v, 2, 1, '#26232a'); f(u + 6, v, 2, 1, '#26232a'); px(u + 1, v, '#ff9ab0'); px(u + 6, v, '#ff9ab0'); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') n(u + 2, v + 2, 4, 6, '#3a363e', 8, 81); if (SIDE(F)) f(u, v, w, 1, o.TD); }); } },
  robot(o) { o.face = '#b8c2ce'; o.hs = 'none'; o.shirt = '#9aa6b4'; o.pants = '#6c7684'; o.shoes = '#4a5260'; o.sleeve = 'long'; o.glove = '#6c7684'; o.eyes = false; o.mouth = null; o.blush = false; o.noLids = true; o.nose = false;
    o.x = () => { part('head', (F, u, v, w, h) => { if (F === 'front') { f(u + 1, v + 2, 6, 3, '#1c2430'); f(u + 1, v + 3, 2, 1, '#5ef0ff'); f(u + 5, v + 3, 2, 1, '#5ef0ff'); for (let x = 2; x < 6; x++) px(u + x, v + 6, x & 1 ? '#3a4452' : '#8a96a4'); } if (SIDE(F) && F !== 'front') { f(u + 2, v + 3, 3, 3, '#7a8694'); px(u + 3, v + 4, o.T); } });
      part('hat', (F, u, v) => { if (F === 'top') { f(u + 3, v + 3, 2, 2, '#4a5260'); } if (F === 'front' || F === 'back') { px(u + 3, v, '#4a5260'); px(u + 4, v, '#4a5260'); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') { f(u + 2, v + 2, 4, 4, '#3a4452'); px(u + 3, v + 3, '#5ef0ff'); px(u + 4, v + 3, '#ff5a5a'); px(u + 3, v + 4, '#8aff8a'); px(u + 4, v + 4, o.T); } if (SIDE(F)) { f(u, v + 7, w, 1, o.T); f(u, v + 9, w, 1, '#6c7684'); } });
      ring('arm', 4, 1, '#6c7684'); ring('larm', 4, 1, '#6c7684'); ring('leg', 5, 1, '#4a5260'); ring('lleg', 5, 1, '#4a5260'); } },
  warrior(o) { o.hair = '#1a1412'; o.hs = 'bun'; o.shirt = '#efe9dc'; o.pants = '#2e2a3a'; o.shoes = '#3a2a1e'; o.sleeve = 'long'; o.belt = o.T; o.buckle = o.T; o.brow = '#1a1412';
    o.x = () => { part('head', (F, u, v, w) => { if (SIDE(F)) f(u, v + 1, w, 1, o.T); });
      part('body', (F, u, v, w, h) => { if (F === 'front') { for (let i = 0; i < 6; i++) { px(u + 1 + (i >> 1), v + i, mul(o.shirt, 0.8)); px(u + 6 - (i >> 1), v + i, mul(o.shirt, 0.8)); } } });
      part('body2', (F, u, v, w, h) => { if (SIDE(F)) { n(u, v + 9, w, 3, o.TD, 8, 91); f(u, v + 9, w, 1, o.T); } });
      both('leg2', (k) => part(k, (F, u, v, w) => { if (SIDE(F)) { n(u, v, w, 4, o.TD, 8, 92); } })); } },
  bear(o) { o.face = '#7a4e2c'; o.hs = 'none'; o.shirt = '#7a4e2c'; o.pants = '#6a4226'; o.shoes = '#4a2e1a'; o.sleeve = 'long'; o.glove = '#5a3a20'; o.mouth = null; o.blush = false; o.lash = '#3a2210';
    o.x = () => { part('head', (F, u, v, w, h) => { if (F === 'front') { f(u + 2, v + 5, 4, 3, '#c99a6a'); f(u + 3, v + 5, 2, 1, '#2a1a10'); px(u + 3, v + 7, '#5a3420'); px(u + 4, v + 7, '#5a3420'); } });
      part('hat', (F, u, v, w, h) => { if (F === 'front') { f(u, v, 2, 2, '#6a4226'); f(u + 6, v, 2, 2, '#6a4226'); px(u + 1, v + 1, '#c99a6a'); px(u + 6, v + 1, '#c99a6a'); } if (F === 'top') { f(u, v + 5, 2, 2, '#6a4226'); f(u + 6, v + 5, 2, 2, '#6a4226'); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') n(u + 2, v + 3, 4, 7, '#a8784c', 10, 13); });
      part('body2', (F, u, v, w) => { if (SIDE(F)) f(u, v + 1, w, 1, o.T); if (F === 'front') { px(u + 3, v + 2, o.TD); px(u + 4, v + 2, o.TD); } }); } },
  northman(o) { o.hair = '#c8742a'; o.hs = 'long'; o.shirt = '#5a4634'; o.pants = '#3a2e24'; o.shoes = '#6a5a4a'; o.boots = true; o.sleeve = 'none'; o.belt = '#2a1e14'; o.brow = '#a85a1a'; o.mouth = null;
    o.x = () => { part('head', (F, u, v, w, h) => { if (F === 'front') { f(u + 1, v + 6, 6, 2, '#c8742a'); f(u + 2, v + 5, 4, 1, '#c8742a'); px(u + 3, v + 6, '#7a3a20'); px(u + 4, v + 6, '#7a3a20'); px(u + 3, v + 7, '#a85a1a'); } });
      part('hat', (F, u, v, w, h) => { if (F === 'bottom') return; if (F === 'top') n(u, v, w, h, '#8a929c', 10, 101); else { n(u, v, w, 2, '#8a929c', 10, 101); f(u, v + 2, w, 1, '#5a626c'); } if (F === 'front') { f(u + 3, v + 2, 2, 3, '#8a929c'); } if (F === 'left' || F === 'right') { f(u + 2, v + 0, 2, 1, '#f0e8d0'); } });
      part('body2', (F, u, v, w, h) => { if (SIDE(F)) { n(u, v, w, 3, '#d8c8a8', 22, 102); } if (F === 'front') { f(u + 2, v + 3, 4, 4, o.T); px(u + 3, v + 4, o.TL); } });
      ring('arm', 6, 1, '#3a2a1e'); ring('larm', 6, 1, '#3a2a1e'); } },
  astro(o) { o.hs = 'none'; o.shirt = '#eef1f5'; o.pants = '#dfe3ea'; o.shoes = '#9aa0aa'; o.boots = true; o.sleeve = 'long'; o.glove = '#9aa0aa'; o.eyes = false; o.mouth = null; o.noLids = true; o.nose = false; o.blush = false;
    o.x = () => { part('head', (F, u, v, w, h) => { if (F === 'bottom') return; n(u, v, w, h, '#eef1f5', 6, 8); if (F === 'front') { f(u + 1, v + 2, 6, 5, '#1e3450'); f(u + 2, v + 3, 2, 1, '#9ad8ff'); px(u + 2, v + 4, '#5aa8e8'); px(u + 6, v + 5, '#5aa8e8'); } if (F === 'left' || F === 'right') { f(u + 3, v + 3, 2, 2, o.T); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') { f(u + 2, v + 3, 4, 3, '#3a4a6a'); px(u + 3, v + 4, '#5ef0ff'); px(u + 4, v + 4, '#ff5a5a'); } if (SIDE(F)) f(u, v + 8, w, 1, o.T); });
      part('body2', (F, u, v, w, h) => { if (F === 'back') { n(u + 1, v + 1, 6, 8, '#c8ccd4', 6, 111); f(u + 1, v + 1, 6, 1, '#ffffff'); f(u + 2, v + 4, 1, 3, o.T); f(u + 5, v + 4, 1, 3, o.T); } });
      ring('arm', 3, 1, o.T); ring('larm', 3, 1, o.T); } },
  neon(o) { o.hair = '#ff3ad0'; o.hs = 'spiky'; o.shirt = '#15161e'; o.pants = '#1d1f2a'; o.shoes = '#e8e8f0'; o.sleeve = 'long'; o.eye = '#1a0a30'; o.brow = '#c02aa0';
    o.x = () => { part('head', (F, u, v) => { if (F === 'front') { f(u + 1, v + 3, 6, 1, '#20d8ff'); f(u, v + 3, 1, 1, '#1a1c26'); f(u + 7, v + 3, 1, 1, '#1a1c26'); } });
      part('body', (F, u, v, w, h) => { if (SIDE(F)) { f(u, v + 2, w, 1, o.T); f(u, v + 9, w, 1, '#20d8ff'); } if (F === 'front') { px(u + 1, v + 4, '#20d8ff'); px(u + 2, v + 5, '#20d8ff'); px(u + 3, v + 6, '#20d8ff'); } });
      part('body2', (F, u, v, w, h) => { if (F === 'front') { f(u, v, 2, 9, '#262838'); f(u + 6, v, 2, 9, '#262838'); f(u + 1, v, 1, 9, o.T); } else if (F === 'back' || F === 'left' || F === 'right') { n(u, v, w, 9, '#262838', 6, 121); f(u, v + 8, w, 1, o.T); } });
      ring('arm', 8, 1, '#20d8ff'); ring('larm', 8, 1, '#20d8ff'); ring('leg', 3, 1, o.T); ring('lleg', 3, 1, o.T); } },
  frost(o) { o.hair = '#eaf6ff'; o.hs = 'long'; o.shirt = '#7ec8f0'; o.pants = '#5aa8d8'; o.shoes = '#d8f0ff'; o.sleeve = 'long'; o.eye = '#1a5a9a'; o.mouth = '#8a6aa8'; o.blush = true;
    o.x = () => { part('hat', (F, u, v, w, h) => { if (F === 'front') { for (const x of [1, 3, 4, 6]) px(u + x, v + 1, '#bff4ff'); px(u + 3, v, '#ffffff'); px(u + 4, v, '#ffffff'); f(u + 1, v + 2, 6, 1, '#9ad8f8'); px(u + 3, v + 2, o.T); px(u + 4, v + 2, o.T); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') { f(u + 3, v, 2, 12, '#eaf6ff'); px(u + 3, v + 3, o.T); px(u + 4, v + 6, o.T); } });
      part('body2', (F, u, v, w, h) => { if (SIDE(F)) { n(u, v + 9, w, 3, '#bfe6fa', 8, 131); f(u, v + 11, w, 1, '#ffffff'); } if (F === 'back') n(u, v, w, 12, '#bfe6fa', 6, 132); });
      ring('arm', 9, 1, '#ffffff'); ring('larm', 9, 1, '#ffffff'); } },
  pirate(o) { o.hair = '#20140c'; o.hs = 'long'; o.shirt = '#efe6d2'; o.pants = '#3a2c22'; o.shoes = '#20160f'; o.boots = true; o.sleeve = 'long'; o.belt = '#2a1a0a'; o.buckle = '#ffd24a'; o.brow = '#20140c';
    o.x = () => { part('head', (F, u, v) => { if (F === 'front') { f(u + 4, v + 3, 3, 2, '#141414'); f(u, v + 2, 8, 1, '#141414'); f(u + 2, v + 6, 4, 1, '#20140c'); } });
      part('hat', (F, u, v, w, h) => { if (F === 'top') n(u, v, w, h, '#1e1e24', 10, 10); else if (SIDE(F)) { f(u, v, w, 2, '#1e1e24'); f(u, v + 2, w, 1, o.T); if (F === 'front') { px(u + 3, v, '#f0f0f0'); px(u + 4, v, '#f0f0f0'); } } });
      part('body', (F, u, v, w, h) => { if (F === 'front') { f(u + 3, v, 2, 5, '#c8a070'); } });
      part('body2', (F, u, v, w, h) => { if (F === 'front') { f(u, v, 2, 12, o.TD); f(u + 6, v, 2, 12, o.TD); px(u + 1, v + 2, '#ffd24a'); px(u + 6, v + 2, '#ffd24a'); px(u + 1, v + 5, '#ffd24a'); px(u + 6, v + 5, '#ffd24a'); } else if (SIDE(F)) n(u, v, w, 12, o.TD, 8, 141); });
      part('arm2', (F, u, v, w, h) => { if (SIDE(F)) n(u, v, w, 9, o.TD, 8, 142); }); part('larm2', (F, u, v, w, h) => { if (SIDE(F)) n(u, v, w, 9, o.TD, 8, 142); }); } },
  panda(o) { o.face = '#f4f4f2'; o.hs = 'none'; o.shirt = '#f4f4f2'; o.pants = '#1e1e22'; o.shoes = '#141416'; o.sleeve = 'long'; o.sleeveCol = '#1e1e22'; o.glove = '#141416'; o.mouth = null; o.blush = true; o.lash = '#141416';
    o.x = () => { part('head', (F, u, v) => { if (F === 'front') { f(u + 1, v + 3, 2, 2, '#1e1e22'); f(u + 5, v + 3, 2, 2, '#1e1e22'); px(u + 2, v + 3, '#ffffff'); px(u + 5, v + 3, '#ffffff'); f(u + 3, v + 5, 2, 1, '#1e1e22'); px(u + 3, v + 6, '#5a3a3a'); px(u + 4, v + 6, '#5a3a3a'); } });
      part('hat', (F, u, v, w, h) => { if (F === 'front') { f(u, v, 2, 2, '#1e1e22'); f(u + 6, v, 2, 2, '#1e1e22'); } if (F === 'top') { f(u, v + 6, 2, 2, '#1e1e22'); f(u + 6, v + 6, 2, 2, '#1e1e22'); } });
      part('body', (F, u, v, w, h) => { if (SIDE(F)) f(u, v, w, 3, '#1e1e22'); });
      part('body2', (F, u, v, w, h) => { if (SIDE(F)) { f(u, v + 3, w, 1, o.T); } if (F === 'front') { px(u + 3, v + 4, o.TL); px(u + 4, v + 4, o.TL); } }); } },
  mage(o) { o.hair = '#d8d8e8'; o.hs = 'long'; o.shirt = '#3a2a6a'; o.pants = '#2e2256'; o.shoes = '#1e163a'; o.sleeve = 'long'; o.sleeveCol = '#3a2a6a'; o.cuff = '#ffd24a'; o.brow = '#b8b8c8'; o.mouth = null;
    o.x = () => { part('head', (F, u, v) => { if (F === 'front') { f(u + 1, v + 6, 6, 2, '#e8e8f0'); f(u + 2, v + 5, 4, 1, '#e8e8f0'); px(u + 3, v + 6, '#6a5a7a'); px(u + 4, v + 6, '#6a5a7a'); } });
      part('hat', (F, u, v, w, h) => { if (F === 'top') { n(u, v, w, h, '#4a3a8a', 12, 11); f(u + 3, v + 3, 2, 2, '#ffd24a'); } else if (SIDE(F)) { f(u, v, w, 2, '#4a3a8a'); f(u, v + 2, w, 1, '#ffd24a'); if (F === 'front') px(u + 4, v, '#ffd24a'); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') { f(u + 3, v, 2, h, '#ffd24a'); px(u + 3, v + 3, o.T); px(u + 4, v + 3, o.T); } });
      part('body2', (F, u, v, w, h) => { if (F === 'back' || F === 'left' || F === 'right') { n(u, v, w, 12, o.TD, 10, 151); f(u, v + 11, w, 1, '#ffd24a'); } if (F === 'front') { f(u, v, 1, 12, o.TD); f(u + 7, v, 1, 12, o.TD); } }); } },
  sandking(o) { o.hair = '#1a1410'; o.hs = 'none'; o.shirt = '#f0e0b8'; o.pants = '#e8d8b0'; o.shoes = '#a87a30'; o.sleeve = 'none'; o.belt = o.T; o.buckle = '#ffd24a'; o.eye = '#1a1410'; o.brow = '#1a1410';
    o.x = () => { part('head', (F, u, v) => { if (F === 'front') { px(u, v + 4, '#1a1410'); px(u + 7, v + 4, '#1a1410'); } });
      part('hat', (F, u, v, w, h) => { if (F === 'bottom') return; const st = (x) => ((x >> 0) & 1 ? '#ffd24a' : o.T); if (F === 'top') { n(u, v, w, h, '#ffd24a', 10, 161); } else { for (let x = 0; x < w; x++) f(u + x, v, 1, F === 'front' ? 2 : 7, st(x)); if (F === 'front') { f(u, v + 2, w, 1, '#ffd24a'); f(u + 3, v, 2, 2, '#4fd6e4'); } } });
      part('body', (F, u, v, w, h) => { if (SIDE(F)) { f(u, v, w, 2, '#ffd24a'); for (let x = 0; x < w; x += 2) px(u + x, v + 2, '#4fd6e4'); } });
      ring('arm', 6, 2, '#ffd24a'); ring('larm', 6, 2, '#ffd24a'); } },
  diver(o) { o.hs = 'none'; o.shirt = '#2a2e38'; o.pants = '#2a2e38'; o.shoes = '#f0c020'; o.boots = true; o.sleeve = 'long'; o.glove = '#f0c020'; o.eyes = false; o.mouth = null; o.noLids = true; o.nose = false; o.blush = false;
    o.x = () => { part('head', (F, u, v, w, h) => { if (F === 'bottom') return; n(u, v, w, h, '#c88a3a', 14, 171); if (F === 'front') { f(u + 1, v + 1, 6, 6, '#a06a24'); f(u + 2, v + 2, 4, 4, '#2a5a7a'); px(u + 2, v + 2, '#9ad8ff'); px(u + 3, v + 2, '#6ab0d8'); } if (F === 'left' || F === 'right') { f(u + 2, v + 2, 4, 4, '#a06a24'); f(u + 3, v + 3, 2, 2, '#2a5a7a'); } if (F === 'top') { f(u + 2, v + 2, 4, 4, '#e0a850'); } });
      part('body', (F, u, v, w, h) => { if (SIDE(F)) { f(u, v + 1, w, 1, o.T); f(u, v + 7, w, 1, o.T); } });
      part('body2', (F, u, v, w, h) => { if (F === 'back') { n(u + 1, v, 6, 10, '#e8c030', 10, 172); f(u + 1, v, 6, 1, '#ffffff'); f(u + 3, v + 2, 2, 6, '#c09820'); } }); } },
  golem(o) { o.face = '#8e9298'; o.hs = 'none'; o.shirt = '#7e8288'; o.pants = '#6a6e74'; o.shoes = '#55585e'; o.sleeve = 'long'; o.glove = '#66696e'; o.white = '#ffb030'; o.eye = '#ff6a10'; o.iris = '#ffd060'; o.mouth = null; o.blush = false; o.nose = false; o.lash = '#55585e'; o.rough = 30;
    o.x = () => { part('head', (F, u, v) => { if (F === 'front') { f(u + 2, v + 6, 4, 1, '#55585e'); px(u + 1, v + 1, '#55585e'); px(u + 6, v + 2, '#a8acb2'); } });
      part('body', (F, u, v, w, h) => { if (F === 'front' || F === 'back') { px(u + 2, v + 3, '#55585e'); px(u + 5, v + 9, '#55585e'); f(u + 3, v + 2, 2, 2, '#ff9a30'); px(u + 3, v + 2, '#ffe080'); } if (SIDE(F)) f(u, v + 6, w, 1, o.T); });
      part('body2', (F, u, v, w, h) => { if (F === 'top') n(u, v, w, h, '#4e8a3a', 20, 181); if (SIDE(F)) { for (let x = 0; x < w; x++) if (hash3(x, u, 9) > 0.4) f(u + x, v, 1, 1 + (hash3(x, v, 3) * 2 | 0), '#4e8a3a'); } }); } },
  magma(o) { o.face = '#2a1e1a'; o.hs = 'none'; o.shirt = '#2a1e1a'; o.pants = '#22181a'; o.shoes = '#1a1214'; o.sleeve = 'long'; o.glove = '#3a2420'; o.white = '#ffb030'; o.eye = '#ff3a10'; o.iris = '#fff080'; o.mouth = '#ff6a10'; o.blush = false; o.nose = false; o.lash = '#1a1214';
    const crack = (key, s) => part(key, (F, u, v, w, h) => { if (F === 'bottom') return; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = hash3(x + u, y + v, s); if (q > 0.86) px(u + x, v + y, q > 0.95 ? '#fff080' : '#ff7a10'); } });
    o.x = () => { for (const k of ['head', 'body', 'arm', 'larm', 'leg', 'lleg']) crack(k, 191); part('body', (F, u, v, w) => { if (SIDE(F)) f(u, v + 8, w, 1, o.T); }); part('hat', (F, u, v, w, h) => { if (F === 'top') for (let i = 0; i < 6; i++) px(u + 1 + i, v + 2 + (i * 5 % 4), i & 1 ? '#ff7a10' : '#ffd040'); }); } },
  dragon(o) { o.face = '#4fa070'; o.hs = 'none'; o.shirt = '#2f6a4a'; o.pants = '#244e38'; o.shoes = '#1a3828'; o.sleeve = 'long'; o.glove = '#244e38'; o.white = '#ffe060'; o.eye = '#201a08'; o.iris = '#201a08'; o.mouth = '#2a6044'; o.blush = false; o.lash = '#2a6044';
    o.x = () => { part('head', (F, u, v, w) => { if (F === 'front') { f(u + 2, v + 6, 4, 1, '#2a6044'); px(u + 2, v + 7, '#f0f0e0'); px(u + 5, v + 7, '#f0f0e0'); } if (F === 'top' || F === 'back') for (let y = 0; y < 8; y += 2) px(u + 3 + (y & 2 ? 1 : 0), v + y, '#e8c040'); });
      part('hat', (F, u, v, w, h) => { if (F === 'top') { f(u + 1, v + 1, 1, 2, '#e8e0c0'); f(u + 6, v + 1, 1, 2, '#e8e0c0'); } if (F === 'front') { px(u + 1, v, '#e8e0c0'); px(u + 6, v, '#e8e0c0'); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') { for (let y = 0; y < h; y += 2) f(u + 2, v + y, 4, 1, '#3f8a60'); } if (F === 'back') { f(u + 1, v + 1, 2, 5, '#a8e0c0'); f(u + 5, v + 1, 2, 5, '#a8e0c0'); } });
      part('body2', (F, u, v, w, h) => { if (F === 'back') { for (let i = 0; i < 5; i++) { f(u + i % 2, v + i * 2, 3, 1, mul(o.T, 0.8)); f(u + 5 - i % 2, v + i * 2, 3, 1, mul(o.T, 0.8)); } } if (SIDE(F) && F !== 'back') f(u, v + 8, w, 1, o.T); }); } },
  phantom(o) { o.face = '#d8dcec'; o.hs = 'none'; o.shirt = '#2a2a40'; o.pants = '#24243a'; o.shoes = '#18182a'; o.sleeve = 'long'; o.glove = '#d8dcec'; o.white = '#1a1a2a'; o.eye = '#80e8ff'; o.iris = '#d0ffff'; o.mouth = '#1a1a2a'; o.blush = false; o.nose = false; o.lash = '#9aa0b8';
    o.x = () => { part('hat', (F, u, v, w, h) => { if (F === 'bottom') return; if (F === 'front') { f(u, v, w, 2, '#2a2a40'); f(u, v, 1, 8, '#2a2a40'); f(u + 7, v, 1, 8, '#2a2a40'); } else n(u, v, w, h, '#2a2a40', 8, 201); if (SIDE(F)) f(u, v + h - 1, w, 1, o.T); });
      part('body2', (F, u, v, w, h) => { if (F === 'bottom' || F === 'top') return; n(u, v, w, 12, '#2a2a40', 8, 202); if (F === 'front') { clr(u + 2, v, 4, 6); } for (let x = 0; x < w; x += 2) px(u + x, v + 11, 'clear'); f(u, v + 1, w, 1, o.T); });
      both('arm2', (k) => part(k, (F, u, v, w, h) => { if (SIDE(F)) { n(u, v, w, 9, '#2a2a40', 8, 203); px(u + 1, v + 8, 'clear'); } })); } },
  monarch(o) { o.hair = '#e8c070'; o.hs = 'short'; o.shirt = o.T; o.pants = '#f0f0f0'; o.shoes = '#2a1a10'; o.boots = true; o.sleeve = 'long'; o.belt = '#ffd24a'; o.buckle = '#e0405a'; o.brow = '#c8a050';
    o.x = () => { part('hat', (F, u, v, w, h) => { if (F === 'bottom' || F === 'top') return; for (let x = 0; x < w; x++) { f(u + x, v + 1, 1, 2, '#ffd24a'); if (!(x % 3)) px(u + x, v, '#ffe680'); } if (F === 'front') { px(u + 3, v + 1, '#e0405a'); px(u + 4, v + 1, '#4f8aff'); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') { f(u + 3, v, 2, 8, '#ffd24a'); px(u + 3, v + 2, '#ffffff'); px(u + 4, v + 5, '#ffffff'); } });
      part('body2', (F, u, v, w, h) => { if (F === 'back' || F === 'left' || F === 'right') { n(u, v, w, 12, '#b01e30', 8, 211); f(u, v, w, 1, '#ffffff'); for (let x = 0; x < w; x += 2) px(u + x, v + 1, '#1a1a1a'); } if (F === 'front') { f(u, v, 1, 12, '#b01e30'); f(u + 7, v, 1, 12, '#b01e30'); f(u, v, w, 1, '#ffffff'); } });
      both('arm2', (k) => part(k, (F, u, v, w) => { if (SIDE(F)) { f(u, v + 8, w, 1, '#ffd24a'); } })); } },
  seraph(o) { o.hair = '#fff2c0'; o.hs = 'long'; o.shirt = '#fbfaf6'; o.pants = '#f0eee8'; o.shoes = '#e8d070'; o.sleeve = 'long'; o.belt = '#ffd24a'; o.buckle = o.T; o.eye = '#2a6ab0'; o.mouth = '#c87a7a'; o.blush = true;
    o.x = () => { part('hat', (F, u, v, w, h) => { if (F === 'top') { f(u + 1, v + 1, 6, 1, '#fff27a'); f(u + 1, v + 6, 6, 1, '#fff27a'); f(u + 1, v + 1, 1, 6, '#fff27a'); f(u + 6, v + 1, 1, 6, '#fff27a'); } });
      part('body', (F, u, v, w, h) => { if (F === 'front') { f(u + 3, v, 2, 8, o.TL); } });
      part('body2', (F, u, v, w, h) => { if (F === 'back') { for (let y = 0; y < 10; y++) { const k = Math.min(3, 1 + (y >> 2)); f(u, v + y, k, 1, y & 1 ? '#ffffff' : '#eef4ff'); f(u + w - k, v + y, k, 1, y & 1 ? '#ffffff' : '#eef4ff'); } } if (SIDE(F) && F !== 'back') f(u, v + 8, w, 1, o.T); }); } },
};

// vẽ da vào ctx tại (ox,oy) kích thước 64 – giữ chữ ký cũ
export function paintSkin(ctx, ox, oy, skinId, team, armor, tone = 0, seed = 1) {
  if (!IMG) { IMG = new ImageData(64, 64); BUF = IMG.data; }
  paintBuf(skinId, team, armor, tone, seed);
  ctx.putImageData(IMG, ox, oy);
}
// mặt nào của lớp ngoài có điểm ảnh (để bỏ mặt trống khi dựng lưới → bớt tô điểm ảnh thừa)
const MASKS = new Map();
export function skinMask(skinId, armored) {
  const k = skinId + (armored ? '|a' : ''); let m = MASKS.get(k); if (m) return m;
  if (!IMG) { IMG = new ImageData(64, 64); BUF = IMG.data; }
  paintBuf(skinId, 0, armored ? 2 : 0, 0, 1); const set = new Set();
  for (const key in SKIN_UV) part(key, (F, u, v, w, h) => { for (let y = v; y < v + h; y++) for (let x = u; x < u + w; x++) if (BUF[(y * 64 + x) * 4 + 3]) { set.add(key + F); return; } });
  m = (key, F) => set.has(key + F); MASKS.set(k, m); return m;
}
function paintBuf(skinId, team, armor, tone, seed) {
  BUF.fill(0); SEED = seed;
  const Tm = TEAMS[team] || TEAMS[0]; const T = Tm.col;
  const skin = TONES[(tone | 0) % TONES.length];
  const o = { T, TD: mul(T, 0.62), TL: mix(T, '#ffffff', 0.35), skin, hair: '#3b2a1e', hs: 'short', shirt: T, pants: '#3a3f52', shoes: '#2a2420', sleeve: 'long', mouth: '#a85a50', blush: true };
  (O[skinId] || O.scout)(o);
  const fc = o.face || skin; o.skin = fc;
  // đầu
  part('head', (F, u, v, w, h) => { n(u, v, w, h, fc, o.rough || 9, 5); if (F === 'bottom') sh(u, v, w, h, 0.85); });
  hair(o.hair || '#3b2a1e', o.hs);
  part('head', (F, u, v) => { if (F === 'front') face(u, v, { skin: fc, eye: o.eye, white: o.white, iris: o.iris, brow: o.brow === undefined ? (o.hs !== 'none' ? mul(o.hair, 0.7) : null) : o.brow, mouth: o.mouth, blush: o.blush, eyes: o.eyes, nose: o.nose }); });
  clothes(o);
  if (o.x) o.x();
  if (armor) armour(armor, T);
  // bóng tiếp xúc: phần trên chân dưới thân, phía trong tay
  for (const k of ['leg', 'lleg']) part(k, (F, u, v, w) => { if (SIDE(F)) sh(u, v, w, 1, 0.85); });
  if (o.noLids || o.eyes === false) clr(0, 0, 8, 2); else lids(fc, o.lash);
  f(60, 4, 2, 2, '#ffffff'); // điểm trắng: phụ kiện voxel (màu đỉnh) vẽ chung vân da → không đổi vân
}
// bộ có mắt nhắm được (dùng để chớp mắt)
export const NO_BLINK = new Set(['robot', 'astro', 'diver']);
