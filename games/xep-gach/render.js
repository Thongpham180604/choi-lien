// Xếp Gạch Rơi – vẽ bàn chơi. Ô gạch vẽ sẵn thành sprite theo cỡ ô × DPR; lớp nền và lớp chồng gạch vẽ sẵn,
// mỗi khung chỉ dán lại vài ảnh + khối đang rơi + hiệu ứng (không cấp phát mảng/đối tượng mới mỗi khung).
import { W, H, HID, ROWS, SHAPES, dropDistance } from './logic.js';

const PAL = {
  I: ['#5ee7f2', '#17a5c9', '#0b6f92'], O: ['#ffe066', '#f2b51c', '#b87b06'], T: ['#c792ff', '#8c4bf0', '#5a22b0'],
  S: ['#7cf07a', '#33b952', '#1d7d36'], Z: ['#ff7a8c', '#e23b5c', '#a3173a'], J: ['#6f9dff', '#3565e6', '#1d3ca8'],
  L: ['#ffb259', '#f07a1f', '#b0500a'], G: ['#a4a1bd', '#6e6b8a', '#47445e']
};
const CBP = {
  I: ['#8fd6ff', '#56b4e9', '#2f7fae'], O: ['#fff58a', '#f0e442', '#a89d10'], T: ['#f0a8d0', '#cc79a7', '#8e4874'],
  S: ['#3fd0a8', '#009e73', '#00664a'], Z: ['#ff9a4d', '#d55e00', '#8f3f00'], J: ['#4da3e0', '#0072b2', '#004a75'],
  L: ['#ffc94d', '#e69f00', '#9b6b00'], G: ['#b0b0b8', '#7a7a86', '#4e4e58']
};
const FONT = '"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",sans-serif';
export const col = (k, cb) => (cb ? CBP : PAL)[k] || PAL.G;

function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }

// ---- sprite ô gạch ----
const spriteCache = new Map();
export function clearSprites() { spriteCache.clear(); }
export function sprite(k, px, kind, cb) {
  const key = k + '|' + px + '|' + kind + '|' + (cb ? 1 : 0);
  let s = spriteCache.get(key); if (s) return s;
  s = document.createElement('canvas'); s.width = s.height = Math.max(2, px);
  const c = s.getContext('2d'), [hi, mid, lo] = col(k, cb), p = px, r = Math.max(1, p * 0.16);
  if (kind === 'ghost') {
    c.globalAlpha = 0.2; c.fillStyle = mid; rr(c, p * 0.06, p * 0.06, p * 0.88, p * 0.88, r); c.fill();
    c.globalAlpha = 0.85; c.lineWidth = Math.max(1, p * 0.07); c.strokeStyle = hi; rr(c, p * 0.1, p * 0.1, p * 0.8, p * 0.8, r * 0.8); c.stroke();
  } else {
    const g = c.createLinearGradient(0, 0, p, p); g.addColorStop(0, hi); g.addColorStop(0.55, mid); g.addColorStop(1, lo);
    c.fillStyle = g; rr(c, p * 0.03, p * 0.03, p * 0.94, p * 0.94, r); c.fill();
    // vát cạnh: trên-trái sáng, dưới-phải tối
    const b = p * 0.15;
    c.fillStyle = 'rgba(255,255,255,.32)'; c.beginPath(); c.moveTo(p * 0.08, p * 0.08); c.lineTo(p * 0.92, p * 0.08); c.lineTo(p - b, b); c.lineTo(b, b); c.lineTo(b, p - b); c.lineTo(p * 0.08, p * 0.92); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.moveTo(p * 0.92, p * 0.92); c.lineTo(p * 0.08, p * 0.92); c.lineTo(b, p - b); c.lineTo(p - b, p - b); c.lineTo(p - b, b); c.lineTo(p * 0.92, p * 0.08); c.closePath(); c.fill();
    // mặt trong
    const f = c.createLinearGradient(0, b, 0, p - b); f.addColorStop(0, hi); f.addColorStop(1, mid);
    c.globalAlpha = 0.55; c.fillStyle = f; rr(c, b, b, p - 2 * b, p - 2 * b, r * 0.5); c.fill(); c.globalAlpha = 1;
    // bóng sáng
    c.fillStyle = 'rgba(255,255,255,.38)'; c.beginPath(); c.ellipse(p * 0.36, p * 0.3, p * 0.2, p * 0.09, -0.5, 0, Math.PI * 2); c.fill();
    if (k === 'G') { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(p * 0.3, p * 0.45, p * 0.4, p * 0.1); }
    c.lineWidth = Math.max(1, p * 0.04); c.strokeStyle = 'rgba(10,6,30,.45)'; rr(c, p * 0.03, p * 0.03, p * 0.94, p * 0.94, r); c.stroke();
    if (kind === 'lit') { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,255,255,.5)'; rr(c, 0, 0, p, p, r); c.fill(); }
    if (cb && k !== 'G') { c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(0,0,0,.5)'; c.font = '800 ' + Math.round(p * 0.46) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k, p / 2, p / 2 + p * 0.03); }
  }
  spriteCache.set(key, s);
  return s;
}

// ---- bố cục một bàn (đơn vị px CSS) ----
// v: { x, y (góc trên-trái hàng nhìn thấy đầu tiên), c (cỡ ô), lay: 'col1'|'col2'|'mini', side panels... }
export function boardRect(v) { return { x: v.x, y: v.y, w: W * v.c, h: H * v.c }; }

export class Renderer {
  constructor(cv) { this.cv = cv; this.ctx = cv.getContext('2d', { alpha: true }); this.dpr = 1; this.views = []; this.bg = null; this.t = 0; }
  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (this.cv.width !== pw) this.cv.width = pw; if (this.cv.height !== ph) this.cv.height = ph;
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.bg = null; clearSprites(); for (const v of this.views) v.stack = null;
  }
}

// ---- hiệu ứng (tái dùng đối tượng) ----
export class Fx {
  constructor() { this.parts = []; this.nP = 0; this.pops = []; this.flash = []; this.collapse = null; this.lockFlash = null; this.trail = null; this.shake = 0; this.danger = 0; this.bump = 0; }
  part(x, y, vx, vy, life, color, size) {
    let p = this.parts[this.nP]; if (!p) { p = {}; this.parts[this.nP] = p; } this.nP++;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.t = 0; p.life = life; p.c = color; p.s = size;
  }
  update(dt) {
    let j = 0;
    for (let i = 0; i < this.nP; i++) { const p = this.parts[i]; p.t += dt; if (p.t >= p.life) continue; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 22 * dt; p.vx *= 1 - 1.5 * dt; if (j !== i) { this.parts[i] = this.parts[j]; this.parts[j] = p; } j++; }
    this.nP = j;
    j = 0; for (const q of this.pops) { q.t += dt; if (q.t < q.life) this.pops[j++] = q; } this.pops.length = j;
    j = 0; for (const f of this.flash) { f.t += dt; if (f.t < 0.32) this.flash[j++] = f; } this.flash.length = j;
    if (this.collapse) { this.collapse.t += dt; if (this.collapse.t >= this.collapse.d) this.collapse = null; }
    if (this.lockFlash) { this.lockFlash.t += dt; if (this.lockFlash.t > 0.2) this.lockFlash = null; }
    if (this.trail) { this.trail.t += dt; if (this.trail.t > 0.22) this.trail = null; }
    this.shake = Math.max(0, this.shake - dt * 30); this.bump = Math.max(0, this.bump - dt * 9);
  }
}

// vẽ lớp chồng gạch (hàng HID-2 .. ROWS-1) vào canvas riêng
export function drawStack(v, dpr, cb) {
  const c = v.c, px = Math.max(2, Math.round(c * dpr)), wpx = W * px, hpx = (H + 2) * px;
  if (!v.stack || v.stack.width !== wpx || v.stack.height !== hpx) { v.stack = document.createElement('canvas'); v.stack.width = wpx; v.stack.height = hpx; v.stackCtx = v.stack.getContext('2d'); }
  const s = v.stackCtx, b = v.game.board; s.clearRect(0, 0, wpx, hpx);
  for (let y = HID - 2; y < ROWS; y++) for (let x = 0; x < W; x++) { const k = b[y][x]; if (k) s.drawImage(sprite(k, px, 'n', cb), x * px, (y - HID + 2) * px); }
  v.ver = v.game.ver; v.stackPx = px;
}

// nền tĩnh của một bàn (khung, lưới) – vẽ vào lớp nền chung
export function drawBoardBg(ctx, v, o) {
  const c = v.c, x = v.x, y = v.y, w = W * c, h = H * c, m = Math.max(3, c * 0.18);
  // bóng đổ + khung kính
  ctx.save();
  ctx.shadowColor = 'rgba(8,4,30,.55)'; ctx.shadowBlur = c * 1.1; ctx.shadowOffsetY = c * 0.3;
  const fr = ctx.createLinearGradient(0, y - m, 0, y + h + m); fr.addColorStop(0, o.accent2); fr.addColorStop(1, o.accent);
  ctx.fillStyle = fr; rr(ctx, x - m, y - m, w + 2 * m, h + 2 * m, m * 1.6); ctx.fill();
  ctx.restore();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#120e2c'); g.addColorStop(1, '#1d1844');
  ctx.fillStyle = g; rr(ctx, x, y, w, h, m * 0.7); ctx.fill();
  // ánh sáng mờ giữa bàn
  const rg = ctx.createRadialGradient(x + w / 2, y + h * 0.75, 0, x + w / 2, y + h * 0.75, h * 0.7); rg.addColorStop(0, 'rgba(120,100,255,.13)'); rg.addColorStop(1, 'rgba(120,100,255,0)');
  ctx.fillStyle = rg; ctx.fillRect(x, y, w, h);
  if (o.grid) {
    ctx.strokeStyle = 'rgba(255,255,255,.055)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 1; i < W; i++) { const gx = Math.round(x + i * c) + 0.5; ctx.moveTo(gx, y + 1); ctx.lineTo(gx, y + h - 1); }
    for (let j = 1; j < H; j++) { const gy = Math.round(y + j * c) + 0.5; ctx.moveTo(x + 1, gy); ctx.lineTo(x + w - 1, gy); }
    ctx.stroke();
  }
  // vạch giới hạn trên
  ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(x, y, w, Math.max(1, c * 0.06));
}

export function panelBox(ctx, x, y, w, h, title, c) {
  ctx.fillStyle = 'rgba(16,12,40,.78)'; rr(ctx, x, y, w, h, c * 0.35); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, c * 0.35); ctx.stroke();
  if (title) { ctx.fillStyle = 'rgba(220,214,255,.72)'; ctx.font = '800 ' + Math.max(10, Math.round(c * 0.42)) + 'px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(title, x + c * 0.35, y + c * 0.3); }
}

// khối nhỏ trong ô Giữ / Tiếp theo, căn giữa vùng (x, y, w, h)
const BOUNDS = {};
for (const k in SHAPES) { const cs = SHAPES[k][0]; let a = 9, b = -9, c2 = 9, d = -9; for (const [x, y] of cs) { a = Math.min(a, x); b = Math.max(b, x); c2 = Math.min(c2, y); d = Math.max(d, y); } BOUNDS[k] = [a, b, c2, d]; }
export function mini(ctx, k, x, y, w, h, s, dpr, alpha, cb) {
  const [a, b, c2, d] = BOUNDS[k], px = Math.max(2, Math.round(s * dpr)), ox = x + (w - (b - a + 1) * s) / 2, oy = y + (h - (d - c2 + 1) * s) / 2, im = sprite(k, px, 'n', cb);
  ctx.globalAlpha = alpha;
  for (const [cx, cy] of SHAPES[k][0]) ctx.drawImage(im, ox + (cx - a) * s, oy + (cy - c2) * s, s, s);
  ctx.globalAlpha = 1;
}
export { FONT, rr };
