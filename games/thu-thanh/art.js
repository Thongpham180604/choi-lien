// Thủ Thành – nét vẽ thủ tục (canvas): tháp, quái, lính, anh hùng. Mọi hình được vẽ 1 lần vào bộ nhớ đệm theo cỡ ô hiện tại
// (sprite cache), mỗi khung hình chỉ drawImage → mượt trên iPhone kể cả khi có hàng trăm quái.
// Đơn vị vẽ: 1 = 1 ô. Ánh sáng từ góc trên-trái.

// ---------- màu ----------
const PC = new Map();
function rgb(h) { let v = PC.get(h); if (!v) { if (h[0] === '#') { const n = parseInt(h.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; } else v = (h.match(/\d+/g) || [0, 0, 0]).slice(0, 3).map(Number); PC.set(h, v); } return v; }
export function sh(h, k) { const [r, g, b] = rgb(h); const f = (c) => Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)); return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')'; }
export function rgba(h, a) { const [r, g, b] = rgb(h); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; }
const TAU = Math.PI * 2;

// ---------- bộ nhớ đệm ----------
let K = 40; const cache = new Map();
export function setScale(k) { k = Math.max(8, Math.min(200, Math.round(k))); if (k !== K) { K = k; cache.clear(); } }
export const scaleK = () => K;
export function sprite(key, w, h, ax, ay, paint) {
  let c = cache.get(key); if (c) return c;
  const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(w * K)); cv.height = Math.max(1, Math.ceil(h * K));
  const x = cv.getContext('2d'); x.scale(K, K); x.translate(ax, ay); x.lineJoin = 'round'; x.lineCap = 'round'; paint(x);
  c = { cv, w, h, ax, ay }; cache.set(key, c); return c;
}
// vẽ sprite tại (sx, sy) px CSS, s = px/ô
export function put(ctx, sp, sx, sy, s, flip, sc = 1) {
  if (flip) { ctx.save(); ctx.translate(sx, sy); ctx.scale(-1, 1); ctx.drawImage(sp.cv, -sp.ax * s * sc, -sp.ay * s * sc, sp.w * s * sc, sp.h * s * sc); ctx.restore(); }
  else ctx.drawImage(sp.cv, sx - sp.ax * s * sc, sy - sp.ay * s * sc, sp.w * s * sc, sp.h * s * sc);
}
// ánh sáng mềm (dùng với 'lighter')
export function glowSprite(c) { return sprite('glow' + c, 2, 2, 1, 1, (x) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgba(c, 0.9)); g.addColorStop(0.35, rgba(c, 0.38)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); }); }
export function shadowSprite() { return sprite('shadow', 2, 1, 1, 0.5, (x) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(10,8,25,.42)'); g.addColorStop(0.6, 'rgba(10,8,25,.22)'); g.addColorStop(1, 'rgba(10,8,25,0)'); x.save(); x.scale(1, 0.5); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill(); x.restore(); }); }

// ---------- nét cơ bản ----------
function ball(x, cx, cy, r, c, o = {}) {
  const g = x.createRadialGradient(cx - r * 0.38, cy - r * 0.42, r * 0.08, cx, cy, r * 1.05);
  g.addColorStop(0, sh(c, o.hi == null ? 0.45 : o.hi)); g.addColorStop(0.55, c); g.addColorStop(1, sh(c, -0.42));
  x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, r * (o.sx || 1), r * (o.sy || 1), o.rot || 0, 0, TAU); x.fill();
  if (o.line !== false) { x.strokeStyle = sh(c, -0.62); x.lineWidth = o.lw || 0.035; x.stroke(); }
}
function poly(x, pts, c, o = {}) {
  x.beginPath(); for (let i = 0; i < pts.length; i += 2) i ? x.lineTo(pts[i], pts[i + 1]) : x.moveTo(pts[i], pts[i + 1]); x.closePath();
  if (o.grad) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); } const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, sh(c, 0.3)); g.addColorStop(1, sh(c, -0.35)); x.fillStyle = g; } else x.fillStyle = c;
  x.fill(); if (o.line !== false) { x.strokeStyle = o.stroke || sh(c, -0.6); x.lineWidth = o.lw || 0.03; x.stroke(); }
}
function rr(x, X, Y, w, h, r, c, o = {}) {
  const g = x.createLinearGradient(X, Y, X + w, Y + h); g.addColorStop(0, sh(c, o.hi == null ? 0.28 : o.hi)); g.addColorStop(1, sh(c, -0.3));
  x.fillStyle = o.flat ? c : g; x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); if (o.line !== false) { x.strokeStyle = sh(c, -0.6); x.lineWidth = o.lw || 0.03; x.stroke(); }
}
// trụ đứng (thân tháp): elip đáy + thân + elip đỉnh, chiếu sáng trái
function cyl(x, cx, y0, y1, rw, c, o = {}) {
  const ry = rw * 0.32, g = x.createLinearGradient(cx - rw, 0, cx + rw, 0);
  g.addColorStop(0, sh(c, 0.18)); g.addColorStop(0.35, sh(c, 0.32)); g.addColorStop(0.75, c); g.addColorStop(1, sh(c, -0.45));
  const tw = o.taper ? rw * o.taper : rw;
  x.fillStyle = g; x.beginPath(); x.moveTo(cx - rw, y0); x.lineTo(cx - tw, y1); x.ellipse(cx, y1, tw, ry * tw / rw, 0, Math.PI, 0, false); x.lineTo(cx + rw, y0); x.ellipse(cx, y0, rw, ry, 0, 0, Math.PI, false); x.closePath(); x.fill();
  x.strokeStyle = sh(c, -0.6); x.lineWidth = 0.03; x.stroke();
  if (o.top !== false) { x.fillStyle = sh(c, o.topK == null ? 0.22 : o.topK); x.beginPath(); x.ellipse(cx, y1, tw, ry * tw / rw, 0, 0, TAU); x.fill(); x.stroke(); }
  if (o.bricks) { x.save(); x.beginPath(); x.moveTo(cx - rw, y0); x.lineTo(cx - tw, y1); x.lineTo(cx + tw, y1); x.lineTo(cx + rw, y0); x.ellipse(cx, y0, rw, ry, 0, 0, Math.PI, false); x.clip(); x.strokeStyle = 'rgba(0,0,0,.16)'; x.lineWidth = 0.018; const n = Math.round((y0 - y1) / 0.13); for (let i = 1; i <= n; i++) { const yy = y0 - i * (y0 - y1) / (n + 0.4); x.beginPath(); x.ellipse(cx, yy, rw, ry, 0, 0, Math.PI); x.stroke(); for (let j = 0; j < 4; j++) { const a = (j + (i & 1) * 0.5) / 4 * Math.PI, bx = cx + Math.cos(a) * rw; x.beginPath(); x.moveTo(bx, yy + Math.sin(a) * ry); x.lineTo(bx, yy + Math.sin(a) * ry - (y0 - y1) / (n + 0.4)); x.stroke(); } } x.restore(); }
}
function eyes(x, cx, cy, r, o = {}) {
  const sp = r * (o.sp || 0.9);
  for (const s of [-1, 1]) { x.fillStyle = o.white || '#fff'; x.beginPath(); x.ellipse(cx + s * sp * 0.5, cy, r * 0.42, r * (o.tall || 0.5), 0, 0, TAU); x.fill(); x.strokeStyle = 'rgba(30,20,40,.5)'; x.lineWidth = 0.02; x.stroke();
    x.fillStyle = o.pupil || '#24182e'; x.beginPath(); x.arc(cx + s * sp * 0.5 + r * 0.12, cy + r * 0.06, r * 0.22, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + s * sp * 0.5 + r * 0.04, cy - r * 0.1, r * 0.08, 0, TAU); x.fill(); }
  if (o.angry) { x.strokeStyle = '#24182e'; x.lineWidth = r * 0.14; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * sp * 0.95, cy - r * 0.62); x.lineTo(cx + s * sp * 0.12, cy - r * 0.38); x.stroke(); } }
}
function glowDot(x, cx, cy, r, c) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, rgba(c, 0.95)); g.addColorStop(0.4, rgba(c, 0.45)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }
function blade(x, x0, y0, x1, y1, w, c) { x.strokeStyle = sh(c, -0.5); x.lineWidth = w + 0.03; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.strokeStyle = c; x.lineWidth = w; x.stroke(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = w * 0.3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); }

// ---------- nền móng tháp theo cấp ----------
function plinth(x, lv, br, accent) {
  // bóng đổ kéo về phải-dưới
  x.fillStyle = 'rgba(12,8,30,.32)'; x.beginPath(); x.ellipse(0.08, 0.3, 0.6, 0.24, 0.12, 0, TAU); x.fill();
  if (lv === 1) { // gò đất + cọc gỗ
    ball(x, 0, 0.2, 0.52, '#8a6a44', { sy: 0.34, hi: 0.2 });
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.05 + i / 8 * 0.9), px = Math.cos(a) * 0.46, py = 0.2 + Math.sin(a) * 0.16; rr(x, px - 0.035, py - 0.16, 0.07, 0.2, 0.02, '#a67c4e', { lw: 0.02 }); }
  } else {
    const c = lv >= 4 ? '#b3aec2' : '#a7a19a';
    cyl(x, 0, 0.26, 0.08, 0.54, c, { bricks: true });
    if (lv >= 3) { x.strokeStyle = lv >= 4 ? '#f2c14e' : '#d8b25a'; x.lineWidth = 0.045; x.beginPath(); x.ellipse(0, 0.08, 0.54, 0.17, 0, 0, Math.PI); x.stroke(); }
    if (lv >= 4) for (const s of [-1, 1]) { ball(x, s * 0.42, 0.2, 0.07, accent, { line: false, hi: 0.6 }); }
  }
}
// ---------- thân tháp (tĩnh) ----------
const TOWER_PAINT = {
  archer(x, lv, br) {
    const wood = '#a5743f', roof = br === 1 ? '#5a6a8a' : br === 0 ? '#3f8a5a' : lv >= 3 ? '#b8453a' : '#9a5a3a';
    if (lv === 1) { for (const s of [-1, 1]) { blade(x, s * 0.3, 0.15, s * 0.22, -0.75, 0.08, wood); } blade(x, -0.32, -0.2, 0.32, -0.45, 0.05, wood); blade(x, 0.32, -0.2, -0.32, -0.45, 0.05, wood); rr(x, -0.36, -0.85, 0.72, 0.14, 0.03, '#8a5a32'); return; }
    cyl(x, 0, 0.12, -0.72, 0.36, lv >= 3 ? '#c9c0b0' : '#b8ab92', { bricks: true, taper: 0.88, top: false });
    rr(x, -0.06, -0.45, 0.12, 0.2, 0.06, '#2a2034'); // khe bắn
    cyl(x, 0, -0.72, -0.84, 0.42, lv >= 3 ? '#d8d0c2' : '#c2b59c', { topK: 0.1 });
    for (let i = 0; i < 5; i++) { const a = Math.PI * (0.1 + i * 0.2); rr(x, Math.cos(a) * 0.36 - 0.06, -0.84 + Math.sin(a) * 0.12 - 0.12, 0.12, 0.13, 0.02, lv >= 3 ? '#e2dacd' : '#cbbfa6', { lw: 0.02 }); }
    if (lv >= 3) { blade(x, 0.28, -0.84, 0.28, -1.35, 0.03, '#6a4a2a'); poly(x, [0.29, -1.35, 0.58, -1.27, 0.29, -1.17], roof); }
  },
  cannon(x, lv, br) {
    const st = lv >= 3 ? '#8f8a9a' : '#8d857a';
    if (lv === 1) { for (let i = 0; i < 6; i++) { const a = Math.PI * (1 + i / 5); ball(x, Math.cos(a) * 0.38, -0.05 + Math.sin(a) * 0.12, 0.13, '#b49a6a', { sy: 0.7 }); } return; }
    cyl(x, 0, 0.12, -0.3, 0.46, st, { bricks: true, topK: -0.05 });
    x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(0, -0.3, 0.34, 0.11, 0, 0, TAU); x.fill();
    for (let i = 0; i < 6; i++) { const a = Math.PI * (0.05 + i / 5 * 0.9); rr(x, Math.cos(a) * 0.4 - 0.07, -0.3 + Math.sin(a) * 0.13 - 0.12, 0.14, 0.13, 0.02, sh(st, 0.15), { lw: 0.02 }); }
    if (br === 0) { x.fillStyle = '#c84a3a'; x.fillRect(-0.46, -0.08, 0.92, 0.05); }
    if (br === 1) for (const s of [-1, 1]) ball(x, s * 0.34, 0.02, 0.09, '#3a3a48');
  },
  mage(x, lv, br) {
    const st = lv >= 3 ? '#cfc6e6' : '#bdb2d6', roof = br === 0 ? '#3a2a6a' : br === 1 ? '#c8562a' : '#6a4fc8';
    cyl(x, 0, 0.12, lv === 1 ? -0.5 : -0.85, 0.28, st, { bricks: lv > 1, taper: 0.82, top: false });
    const top = lv === 1 ? -0.5 : -0.85;
    for (let i = 0; i < 2; i++) { const yy = top + 0.28 + i * 0.28; x.fillStyle = br === 1 ? '#ffb04a' : '#b49aff'; x.beginPath(); x.roundRect(-0.05, yy, 0.1, 0.14, 0.05); x.fill(); glowDot(x, 0, yy + 0.07, 0.14, br === 1 ? '#ff8a2a' : '#9a7aff'); }
    // mái chóp
    x.save(); poly(x, [-0.36, top + 0.04, 0, top - (lv >= 3 ? 0.62 : 0.48), 0.36, top + 0.04], roof, { grad: true }); x.restore();
    x.fillStyle = sh(roof, -0.3); x.beginPath(); x.ellipse(0, top + 0.04, 0.36, 0.1, 0, 0, TAU); x.fill();
    if (lv >= 3) { x.fillStyle = '#f2c14e'; x.beginPath(); x.arc(0, top - (lv >= 3 ? 0.62 : 0.48), 0.05, 0, TAU); x.fill(); }
    if (lv >= 4) for (const s of [-1, 1]) { blade(x, s * 0.36, 0.05, s * 0.36, -0.55, 0.06, st); ball(x, s * 0.36, -0.6, 0.07, br === 1 ? '#ff7a2a' : '#8a6aff', { line: false }); }
  },
  frost(x, lv, br) {
    const ic = br === 0 ? '#9ad8ff' : br === 1 ? '#5ab0ff' : '#8ccff5';
    const shard = (cx, by, h, w, c) => { poly(x, [cx - w, by, cx - w * 0.6, by - h * 0.75, cx, by - h, cx + w * 0.6, by - h * 0.75, cx + w, by], c, { grad: true, stroke: sh(c, -0.4) }); x.strokeStyle = 'rgba(255,255,255,.65)'; x.lineWidth = 0.02; x.beginPath(); x.moveTo(cx - w * 0.3, by - 0.05); x.lineTo(cx - w * 0.1, by - h * 0.85); x.stroke(); };
    const H = [0.6, 0.85, 1.05, 1.2, 1.3][lv - 1];
    shard(-0.25, 0.05, H * 0.55, 0.12, sh(ic, -0.1)); shard(0.27, 0.06, H * 0.6, 0.12, sh(ic, -0.15));
    shard(0, 0.1, H, 0.2, ic);
    if (lv >= 3) { shard(-0.12, 0.14, H * 0.4, 0.09, sh(ic, 0.2)); shard(0.14, 0.16, H * 0.45, 0.09, sh(ic, 0.15)); }
  },
  barracks(x, lv, br) {
    const wall = lv >= 3 ? '#d8cdb8' : '#c8b494', roof = br === 0 ? '#4a5a7a' : br === 1 ? '#e8d8a0' : lv >= 2 ? '#a84a3a' : '#8a6a3a';
    rr(x, -0.48, -0.42, 0.96, 0.58, 0.04, wall);
    if (lv >= 2) { x.strokeStyle = 'rgba(0,0,0,.14)'; x.lineWidth = 0.02; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(-0.48, -0.42 + i * 0.145); x.lineTo(0.48, -0.42 + i * 0.145); x.stroke(); } }
    poly(x, [-0.58, -0.4, 0, -0.95, 0.58, -0.4], roof, { grad: true });
    x.strokeStyle = sh(roof, -0.4); x.lineWidth = 0.02; for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(-0.58 + i * 0.116, -0.4 - i * 0.11 * 0); x.lineTo(-0.58 + i * 0.116 + (0.58 - i * 0.116) * 0.15, -0.4 - 0.08); x.stroke(); }
    rr(x, -0.14, -0.2, 0.28, 0.36, [0.14, 0.14, 0, 0], '#5a3a24'); x.fillStyle = '#f2c14e'; x.beginPath(); x.arc(0.08, 0.0, 0.025, 0, TAU); x.fill();
    // khiên huy hiệu
    const sc = br === 0 ? '#7a9ad8' : br === 1 ? '#f2d04e' : '#e8536f';
    poly(x, [-0.4, -0.3, -0.24, -0.3, -0.24, -0.12, -0.32, -0.04, -0.4, -0.12], sc); poly(x, [0.24, -0.3, 0.4, -0.3, 0.4, -0.12, 0.32, -0.04, 0.24, -0.12], sc);
    blade(x, 0.4, -0.65, 0.4, -1.25, 0.03, '#6a4a2a');
  },
  storm(x, lv, br) {
    const cu = br === 1 ? '#c8a03a' : '#c87a3a', mt = '#6a6a7e';
    rr(x, -0.1, -0.95 - lv * 0.05, 0.2, 1.05 + lv * 0.05, 0.05, mt);
    const n = 2 + Math.min(lv, 4);
    for (let i = 0; i < n; i++) { const yy = -0.05 - i * (0.85 + lv * 0.05) / n; x.fillStyle = sh(cu, -0.25); x.beginPath(); x.ellipse(0, yy + 0.03, 0.3 - i * 0.025, 0.09, 0, 0, TAU); x.fill(); ball(x, 0, yy, 0.3 - i * 0.025, cu, { sy: 0.28, lw: 0.02 }); }
    for (const s of [-1, 1]) blade(x, s * 0.34, 0.12, s * 0.2, -0.35, 0.05, mt);
  },
  venom(x, lv, br) {
    const wd = '#7a5a3a', liq = br === 1 ? '#c8e83a' : '#6ad84a';
    for (const s of [-1, 1]) blade(x, s * 0.3, 0.15, s * 0.24, -0.35, 0.06, wd);
    const top = lv >= 3 ? -0.62 : -0.5;
    cyl(x, 0, -0.15, top, 0.38, lv >= 2 ? '#7a6a5a' : '#8a6a4a', { top: false });
    x.strokeStyle = '#4a4a54'; x.lineWidth = 0.05; for (const yy of [-0.22, top + 0.08]) { x.beginPath(); x.ellipse(0, yy, 0.38, 0.12, 0, 0, Math.PI); x.stroke(); }
    x.fillStyle = sh(liq, -0.3); x.beginPath(); x.ellipse(0, top, 0.38, 0.12, 0, 0, TAU); x.fill(); x.fillStyle = liq; x.beginPath(); x.ellipse(0, top + 0.01, 0.32, 0.095, 0, 0, TAU); x.fill();
    glowDot(x, 0, top, 0.35, liq);
    if (lv >= 4) { blade(x, -0.3, top - 0.05, -0.55, -0.1, 0.05, '#4a4a54'); }
  },
  mortar(x, lv, br) {
    const st = br === 1 ? '#7a7a8a' : '#8a8a6e';
    for (let i = 0; i < 8; i++) { const a = Math.PI * (1 + i / 7); ball(x, Math.cos(a) * 0.42, -0.08 + Math.sin(a) * 0.15, 0.13, lv >= 3 ? '#a0987a' : '#b49a6a', { sy: 0.62 }); }
    cyl(x, 0, 0.12, -0.12, 0.42, st, { topK: -0.1, bricks: lv >= 2 });
    for (let i = 0; i < 5; i++) { const a = Math.PI * (0.05 + i / 4 * 0.9); ball(x, Math.cos(a) * 0.42, -0.04 + Math.sin(a) * 0.15, 0.12, '#b8a074', { sy: 0.6 }); }
    if (br === 0) { x.fillStyle = '#e8603a'; for (const s of [-1, 1]) { rr(x, s * 0.36 - 0.06, -0.3, 0.12, 0.24, 0.05, '#c84a2a'); } }
  },
  sniper(x, lv, br) {
    const wd = '#6a5a3a', H = 0.9 + lv * 0.1;
    for (const s of [-1, 1]) blade(x, s * 0.28, 0.14, s * 0.14, -H, 0.06, wd);
    for (let i = 1; i < 4; i++) { const yy = 0.14 - i * (H + 0.14) / 4; blade(x, -0.26 + i * 0.03, yy, 0.26 - i * 0.03, yy - 0.12, 0.035, wd); blade(x, 0.26 - i * 0.03, yy, -0.26 + i * 0.03, yy - 0.12, 0.035, wd); }
    rr(x, -0.3, -H - 0.12, 0.6, 0.14, 0.03, '#7a6a48');
    x.fillStyle = br === 1 ? '#7a4a3a' : '#4a6a4a'; x.beginPath(); x.moveTo(-0.32, -H - 0.1); x.quadraticCurveTo(0, -H - 0.42, 0.32, -H - 0.1); x.closePath(); x.fill(); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 0.02; x.stroke();
  },
  flame(x, lv, br) {
    const mt = br === 1 ? '#4a5a8a' : '#7a5a4a', tank = br === 1 ? '#3a8ad8' : '#c84a2a';
    cyl(x, 0, 0.12, -0.42, 0.38, mt, { topK: 0.05 });
    for (const s of [-1, 1]) { cyl(x, s * 0.3, 0.08, -0.38 - lv * 0.04, 0.12, tank, {}); }
    x.strokeStyle = '#f2c14e'; x.lineWidth = 0.035; x.beginPath(); x.ellipse(0, -0.2, 0.38, 0.12, 0, 0, Math.PI); x.stroke();
    glowDot(x, 0, -0.1, 0.12, br === 1 ? '#5ab0ff' : '#ff7a2a');
  },
  banner(x, lv, br) {
    const st = '#b0a898';
    cyl(x, 0, 0.12, -0.16, 0.34, st, { bricks: true });
    if (br === 0) for (const s of [-1, 1]) { cyl(x, s * 0.36, 0.14, -0.08, 0.13, '#a8543a', { topK: 0.5 }); }
    if (br === 1) for (let i = 0; i < 5; i++) ball(x, -0.3 + i * 0.15, 0.08 - (i % 2) * 0.03, 0.06, '#f2c14e', { lw: 0.015 });
    blade(x, 0, -0.16, 0, -1.4 - lv * 0.06, 0.05, '#7a5a3a'); ball(x, 0, -1.42 - lv * 0.06, 0.06, '#f2c14e', { line: false });
  }
};
export function towerSprite(id, lv, br, accent) {
  return sprite('t' + id + lv + br, 1.5, 2.3, 0.75, 1.85, (x) => { plinth(x, lv, br, accent); TOWER_PAINT[id](x, lv, br); });
}
// đầu xoay (nòng pháo, súng…) – vẽ hướng sang phải (+x)
export function headSprite(id, lv, br) {
  return sprite('h' + id + lv + br, 1.4, 1.0, 0.5, 0.5, (x) => {
    if (id === 'cannon') { const c = br === 0 ? '#3a3448' : '#4a4a5a', L = 0.42 + lv * 0.04, w = br === 0 ? 0.13 : 0.1; rr(x, -0.12, -w, L + 0.12, w * 2, w * 0.6, c, { hi: 0.4 }); rr(x, L - 0.06, -w - 0.03, 0.1, w * 2 + 0.06, 0.03, sh(c, -0.2)); ball(x, 0, 0, 0.17, sh(c, 0.1)); if (br === 1) { rr(x, -0.05, -w - 0.09, L * 0.8, 0.08, 0.03, c); } }
    else if (id === 'mortar') { const c = br === 1 ? '#4a4a5a' : '#5a5a3a'; rr(x, -0.05, -0.16, 0.38, 0.32, 0.08, c, { hi: 0.4 }); x.fillStyle = '#1a1420'; x.beginPath(); x.ellipse(0.33, 0, 0.05, 0.14, 0, 0, TAU); x.fill(); }
    else if (id === 'sniper') { blade(x, -0.2, 0, 0.62 + lv * 0.03, 0, 0.05, '#3a3a44'); rr(x, -0.05, -0.11, 0.2, 0.06, 0.02, '#2a2a30'); glowDot(x, 0.14, -0.08, 0.05, '#7ae0ff'); ball(x, -0.15, 0.02, 0.12, br === 0 ? '#4a6a4a' : '#6a4a3a'); }
    else if (id === 'flame') { rr(x, -0.05, -0.08, 0.5, 0.16, 0.05, '#5a5a66', { hi: 0.45 }); rr(x, 0.4, -0.1, 0.1, 0.2, 0.03, '#3a3a44'); ball(x, 0, 0, 0.13, '#7a7a88'); }
  });
}

// ---------- quái ----------
// mỗi hàm vẽ quay mặt sang phải; f = khung (0/1), gốc = chân
const EP = {
  slime(x, c, f, k = 1) { const sq = f ? 0.06 : 0; x.save(); x.scale(k, k); ball(x, 0, -0.27 + sq, 0.32, c, { sx: 1 + sq, sy: 0.85 - sq, hi: 0.55 }); x.globalAlpha = 0.5; ball(x, -0.1, -0.38, 0.08, '#ffffff', { line: false }); x.globalAlpha = 1; eyes(x, 0.06, -0.3 + sq, 0.13); x.restore(); },
  slimelet(x, c, f) { EP.slime(x, c, f, 0.62); },
  mother(x, c, f) { EP.slime(x, c, f, 1.25); x.globalAlpha = 0.45; ball(x, -0.12, -0.2, 0.09, '#d8ffe0', { line: false }); ball(x, 0.14, -0.15, 0.07, '#d8ffe0', { line: false }); x.globalAlpha = 1; },
  kingslime(x, c, f) { EP.slime(x, c, f, 2.2); poly(x, [-0.32, -1.1, -0.34, -1.4, -0.18, -1.24, 0, -1.48, 0.18, -1.24, 0.34, -1.4, 0.32, -1.1], '#f2c14e'); ball(x, 0, -1.2, 0.05, '#e8536f', { line: false }); },
  runner(x, c, f) {
    const l = f ? 0.1 : -0.1; blade(x, -0.06, -0.25, -0.06 + l, 0, 0.08, '#5a4a3a'); blade(x, 0.08, -0.25, 0.08 - l, 0, 0.08, '#5a4a3a');
    ball(x, 0, -0.34, 0.17, '#7a5a3a', { sy: 1.1 }); ball(x, 0.02, -0.6, 0.19, c);
    poly(x, [-0.14, -0.66, -0.4, -0.78, -0.16, -0.56], c); poly(x, [0.16, -0.66, 0.36, -0.8, 0.18, -0.56], c);
    eyes(x, 0.07, -0.62, 0.09, { pupil: '#a81a1a' }); blade(x, 0.14, -0.38, 0.38, -0.5, 0.04, '#c8ccd8');
  },
  orc(x, c, f) {
    const l = f ? 0.08 : -0.08; blade(x, -0.12, -0.25, -0.12 + l, 0, 0.12, '#4a3a2a'); blade(x, 0.12, -0.25, 0.12 - l, 0, 0.12, '#4a3a2a');
    ball(x, 0, -0.42, 0.3, '#6a6a7a', { sy: 0.9 }); x.strokeStyle = '#8a8a9a'; x.lineWidth = 0.03; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(0, -0.42, 0.3, -0.4 + i * 0.3, 0.1 + i * 0.3); x.stroke(); }
    ball(x, 0.04, -0.76, 0.2, c); poly(x, [-0.2, -0.82, 0, -1.02, 0.22, -0.84, 0.24, -0.74, -0.2, -0.74], '#7a7a8a'); eyes(x, 0.1, -0.74, 0.08, { pupil: '#e8a020', angry: true });
    poly(x, [0.08, -0.62, 0.1, -0.56, 0.06, -0.58], '#f0f0e0'); blade(x, 0.25, -0.35, 0.45, -0.85, 0.05, '#6a4a2a'); poly(x, [0.4, -0.95, 0.62, -0.88, 0.58, -0.72, 0.44, -0.78], '#b8bcc8');
  },
  wolf(x, c, f) {
    const l = f ? 0.1 : -0.1; for (const [px, s] of [[-0.25, 1], [-0.15, -1], [0.15, 1], [0.25, -1]]) blade(x, px, -0.25, px + l * s, 0, 0.07, sh(c, -0.3));
    ball(x, 0, -0.32, 0.3, c, { sx: 1.3, sy: 0.6 }); poly(x, [-0.36, -0.36, -0.62, -0.52 + (f ? 0.05 : 0), -0.4, -0.28], c);
    ball(x, 0.38, -0.46, 0.17, c); poly(x, [0.46, -0.48, 0.66, -0.42, 0.5, -0.36], sh(c, 0.1)); poly(x, [0.28, -0.56, 0.32, -0.74, 0.42, -0.58], c);
    eyes(x, 0.44, -0.5, 0.06, { pupil: '#d8a020', sp: 0.6 }); x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(0.65, -0.43, 0.03, 0, TAU); x.fill();
  },
  bat(x, c, f) {
    const w = f ? -0.3 : 0.15;
    for (const s of [-1, 1]) poly(x, [0, -0.1, s * 0.55, w - 0.15, s * 0.45, w + 0.02, s * 0.3, -0.02, s * 0.15, 0.04], sh(c, -0.15));
    ball(x, 0, -0.05, 0.16, c); poly(x, [-0.1, -0.15, -0.14, -0.3, -0.02, -0.18], c); poly(x, [0.1, -0.15, 0.14, -0.3, 0.02, -0.18], c);
    eyes(x, 0, -0.06, 0.07, { white: '#ffe04a', pupil: '#a81a1a' });
  },
  wyvern(x, c, f) {
    const w = f ? -0.45 : 0.1;
    poly(x, [-0.1, -0.1, -0.6, w - 0.25, -0.5, w, -0.3, w + 0.08, -0.15, 0.02], sh(c, -0.2));
    ball(x, 0, 0, 0.26, c, { sx: 1.4, sy: 0.7 }); poly(x, [-0.3, 0, -0.72, 0.1, -0.34, 0.1], c);
    ball(x, 0.42, -0.12, 0.15, c, { sx: 1.3 }); poly(x, [0.36, -0.24, 0.3, -0.42, 0.44, -0.24], '#e8e0c0');
    poly(x, [0.1, -0.1, 0.55, w - 0.3, 0.5, w + 0.02, 0.32, w + 0.12, 0.16, 0.04], sh(c, 0.05));
    eyes(x, 0.48, -0.15, 0.06, { white: '#ffd04a', sp: 0.5 });
  },
  shaman(x, c, f) {
    poly(x, [-0.26, 0, -0.16, -0.6, 0.16, -0.6, 0.26, 0], c, { grad: true }); x.fillStyle = sh(c, -0.35); x.fillRect(-0.22, -0.12, 0.44, 0.06);
    ball(x, 0.02, -0.72, 0.16, '#7ab06a'); poly(x, [-0.2, -0.74, 0, -1.08, 0.22, -0.74], sh(c, -0.25)); eyes(x, 0.08, -0.72, 0.07, { white: '#ffef8a' });
    blade(x, 0.3, 0.02, 0.36, -1.0, 0.04, '#6a4a2a'); ball(x, 0.36, -1.04, 0.08, '#e8e0d0'); glowDot(x, 0.36, -1.04, 0.2, '#c87aff');
  },
  warden(x, c, f) {
    const l = f ? 0.07 : -0.07; blade(x, -0.1, -0.25, -0.1 + l, 0, 0.1, '#3a3a4a'); blade(x, 0.1, -0.25, 0.1 - l, 0, 0.1, '#3a3a4a');
    ball(x, 0, -0.45, 0.24, '#6a7088', { sy: 1.1 }); ball(x, 0, -0.8, 0.16, '#8a90a8'); x.fillStyle = '#1a1a24'; x.fillRect(-0.02, -0.84, 0.16, 0.05);
    poly(x, [0.12, -0.9, 0.42, -0.9, 0.44, -0.4, 0.27, -0.12, 0.1, -0.4], c, { grad: true }); x.strokeStyle = '#a8d8ff'; x.lineWidth = 0.035; x.beginPath(); x.moveTo(0.27, -0.8); x.lineTo(0.27, -0.3); x.moveTo(0.16, -0.6); x.lineTo(0.38, -0.6); x.stroke(); glowDot(x, 0.27, -0.6, 0.2, '#7ab8ff');
  },
  golem(x, c, f, k = 1) {
    x.save(); x.scale(k, k); const l = f ? 0.06 : -0.06;
    ball(x, -0.18 + l, -0.15, 0.16, sh(c, -0.1)); ball(x, 0.18 - l, -0.15, 0.16, sh(c, -0.1));
    poly(x, [-0.42, -0.3, -0.36, -0.82, 0, -0.95, 0.38, -0.82, 0.44, -0.3, 0.1, -0.2], c, { grad: true });
    ball(x, -0.48, -0.5, 0.16, sh(c, 0.05)); ball(x, 0.5, -0.45, 0.17, sh(c, 0.05));
    x.strokeStyle = '#ffb04a'; x.lineWidth = 0.03; x.beginPath(); x.moveTo(-0.1, -0.85); x.lineTo(0.02, -0.6); x.lineTo(-0.08, -0.4); x.moveTo(0.2, -0.7); x.lineTo(0.28, -0.5); x.stroke();
    glowDot(x, 0.1, -0.78, 0.1, '#ffb04a'); glowDot(x, 0.26, -0.78, 0.1, '#ffb04a'); x.fillStyle = '#5a9a4a'; x.beginPath(); x.ellipse(-0.2, -0.9, 0.12, 0.04, -0.2, 0, TAU); x.fill(); x.restore();
  },
  colossus(x, c, f) { EP.golem(x, c, f, 1.9); glowDot(x, 0.19, -1.48, 0.25, '#ff5a2a'); },
  ghost(x, c, f) {
    x.globalAlpha = 0.85; const g = x.createLinearGradient(0, -0.8, 0, 0); g.addColorStop(0, '#f0f8ff'); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g;
    x.beginPath(); x.moveTo(-0.26, -0.5); x.quadraticCurveTo(-0.26, -0.85, 0, -0.86); x.quadraticCurveTo(0.26, -0.85, 0.26, -0.5); x.lineTo(0.22, -0.1); x.quadraticCurveTo(0.12, f ? -0.02 : -0.16, 0.04, -0.12); x.quadraticCurveTo(-0.06, f ? -0.2 : -0.04, -0.14, -0.12); x.quadraticCurveTo(-0.22, f ? -0.02 : -0.18, -0.28, -0.08); x.closePath(); x.fill();
    x.globalAlpha = 1; x.fillStyle = '#2a3a6a'; x.beginPath(); x.ellipse(-0.02, -0.6, 0.05, 0.08, 0, 0, TAU); x.ellipse(0.13, -0.6, 0.05, 0.08, 0, 0, TAU); x.fill(); x.beginPath(); x.ellipse(0.06, -0.44, 0.05, 0.06, 0, 0, TAU); x.fill();
  },
  imp(x, c, f) {
    const l = f ? 0.08 : -0.08; blade(x, -0.07, -0.2, -0.07 + l, 0, 0.07, sh(c, -0.4)); blade(x, 0.07, -0.2, 0.07 - l, 0, 0.07, sh(c, -0.4));
    x.strokeStyle = sh(c, -0.2); x.lineWidth = 0.05; x.beginPath(); x.moveTo(-0.12, -0.3); x.quadraticCurveTo(-0.45, -0.25, -0.4, -0.55); x.stroke(); glowDot(x, -0.4, -0.6, 0.14, '#ffb03a');
    ball(x, 0, -0.38, 0.22, c); poly(x, [-0.12, -0.52, -0.2, -0.78, -0.02, -0.58], '#3a1a1a'); poly(x, [0.12, -0.54, 0.24, -0.78, 0.18, -0.52], '#3a1a1a');
    eyes(x, 0.08, -0.42, 0.09, { white: '#ffe04a', angry: true }); x.strokeStyle = '#3a1010'; x.lineWidth = 0.03; x.beginPath(); x.arc(0.1, -0.3, 0.07, 0.2, 2.6); x.stroke();
  },
  yeti(x, c, f) {
    const l = f ? 0.08 : -0.08; ball(x, -0.18 + l, -0.14, 0.15, sh(c, -0.1)); ball(x, 0.18 - l, -0.14, 0.15, sh(c, -0.1));
    ball(x, 0, -0.52, 0.42, c, { sy: 0.95 }); for (let i = 0; i < 7; i++) { const a = Math.PI * (1.1 + i * 0.13); poly(x, [Math.cos(a) * 0.42, -0.52 + Math.sin(a) * 0.4, Math.cos(a + 0.08) * 0.52, -0.52 + Math.sin(a + 0.08) * 0.5, Math.cos(a + 0.16) * 0.42, -0.52 + Math.sin(a + 0.16) * 0.4], c, { line: false }); }
    ball(x, 0.2, -0.62, 0.18, '#a8c8e0', { sy: 0.85 }); eyes(x, 0.22, -0.66, 0.08, { pupil: '#2a6aa8', angry: true }); poly(x, [0.16, -0.54, 0.2, -0.48, 0.24, -0.54], '#fff');
    ball(x, 0.44, -0.36, 0.13, sh(c, -0.05));
  },
  beetle(x, c, f) {
    const l = f ? 0.06 : -0.06; for (const [px, s] of [[-0.2, 1], [0, -1], [0.2, 1]]) blade(x, px, -0.12, px + l * s + 0.05, 0, 0.04, '#2a1a1a');
    ball(x, 0.32, -0.18, 0.12, '#3a2a2a'); ball(x, 0, -0.22, 0.3, c, { sy: 0.7 }); x.strokeStyle = sh(c, -0.5); x.lineWidth = 0.025; x.beginPath(); x.moveTo(0, -0.43); x.lineTo(0, -0.02); x.stroke();
    ball(x, -0.05, -0.48, 0.1, '#3a3a3a'); x.strokeStyle = '#6a5a3a'; x.lineWidth = 0.025; x.beginPath(); x.moveTo(-0.05, -0.58); x.quadraticCurveTo(0.02, -0.7, -0.08, -0.74); x.stroke(); glowDot(x, -0.08, -0.75, 0.1, '#ffd04a');
    eyes(x, 0.36, -0.2, 0.05, { white: '#ff6a3a', sp: 0.7 });
  },
  mole(x, c, f) {
    const l = f ? 0.06 : -0.06; blade(x, -0.1, -0.15, -0.1 + l, 0, 0.08, sh(c, -0.3)); blade(x, 0.1, -0.15, 0.1 - l, 0, 0.08, sh(c, -0.3));
    ball(x, 0, -0.34, 0.27, c, { sy: 1.05 }); ball(x, 0.2, -0.34, 0.1, '#f0b0a0'); ball(x, 0.3, -0.33, 0.04, '#d87a7a', { line: false });
    rr(x, -0.12, -0.52, 0.32, 0.1, 0.04, '#5a4a3a'); for (const ex of [-0.02, 0.12]) { ball(x, ex, -0.47, 0.065, '#8ad8f0', { lw: 0.03 }); }
    for (let i = 0; i < 3; i++) blade(x, 0.26, -0.2 + i * 0.04, 0.36, -0.14 + i * 0.05, 0.02, '#e8e0d0');
  },
  knight(x, c, f) {
    const l = f ? 0.1 : -0.1; const hc = '#3a3040';
    for (const [px, s] of [[-0.3, 1], [-0.2, -1], [0.2, 1], [0.3, -1]]) blade(x, px, -0.3, px + l * s, 0, 0.07, sh(hc, -0.2));
    ball(x, 0, -0.38, 0.32, hc, { sx: 1.35, sy: 0.55 }); ball(x, 0.42, -0.6, 0.12, hc, { sx: 1.5, rot: 0.5 }); x.fillStyle = '#e84a3a'; x.beginPath(); x.arc(0.48, -0.64, 0.03, 0, TAU); x.fill();
    poly(x, [-0.4, -0.45, -0.58, -0.3 + (f ? 0.06 : 0), -0.42, -0.3], '#1a1420');
    ball(x, -0.02, -0.68, 0.17, c, { sy: 1.2 }); ball(x, 0, -0.92, 0.12, '#5a5a6a'); x.fillStyle = '#ff4a3a'; x.fillRect(0.02, -0.95, 0.1, 0.03);
    poly(x, [-0.05, -1.04, 0.0, -1.22, 0.05, -1.04], '#c83a3a'); blade(x, 0.1, -0.7, 0.7, -0.95, 0.03, '#b8bcc8');
  },
  blackdrake(x, c, f) {
    x.save(); x.scale(2, 2); EP.wyvern(x, c, f); x.restore(); glowDot(x, 0.95, -0.28, 0.3, '#ff7a2a');
  },
  lich(x, c, f) {
    x.save(); x.scale(1.7, 1.7); const fl = f ? 0.03 : 0;
    poly(x, [-0.3, -0.05 - fl, -0.18, -0.7, 0.18, -0.7, 0.3, -0.05 - fl, 0.1, -0.15, -0.1, -0.05], c, { grad: true });
    ball(x, 0.02, -0.82, 0.15, '#e8e4d8'); x.fillStyle = '#2a1a3a'; x.beginPath(); x.arc(-0.02, -0.84, 0.04, 0, TAU); x.arc(0.08, -0.84, 0.04, 0, TAU); x.fill(); glowDot(x, -0.02, -0.84, 0.07, '#7affd8'); glowDot(x, 0.08, -0.84, 0.07, '#7affd8');
    poly(x, [-0.14, -0.94, -0.16, -1.1, -0.06, -1.0, 0.02, -1.14, 0.1, -1.0, 0.2, -1.1, 0.18, -0.94], '#f2c14e');
    blade(x, 0.3, -0.1, 0.32, -1.1, 0.035, '#4a3a5a'); glowDot(x, 0.32, -1.14, 0.2, '#9a7aff'); ball(x, 0.32, -1.14, 0.06, '#c8b0ff', { line: false }); x.restore();
  }
};
// khung vẽ vừa sát từng loại (ít điểm ảnh trong suốt → vẽ nhanh hơn)
const ESZ = { slimelet: [0.6, 0.6], slime: [0.85, 0.75], runner: [0.95, 1.0], bat: [1.3, 0.8], imp: [1.0, 1.0], mole: [0.9, 0.8], beetle: [1.0, 0.95], ghost: [0.7, 1.0], wolf: [1.45, 0.9], orc: [1.4, 1.2], shaman: [0.9, 1.35], mother: [1.0, 0.9], warden: [1.0, 1.1], golem: [1.4, 1.15], yeti: [1.2, 1.1], knight: [1.6, 1.4], wyvern: [1.7, 1.1], kingslime: [1.9, 1.9], colossus: [2.6, 2.2], blackdrake: [3.4, 2.2], lich: [1.4, 2.4] };
export function enemySprite(e, c, f, white) {
  const z = ESZ[e] || [1, 1.05], w = z[0], h = z[1];
  const base = sprite('e' + e + f, w, h, w / 2, h - 0.12, (x) => EP[e](x, c, f));
  if (!white) return base;
  return sprite('w' + e + f + white, w, h, base.ax, base.ay, (x) => { x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(base.cv, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = white; x.fillRect(0, 0, 9999, 9999); });
}

// ---------- lính, anh hùng ----------
// "Bông": thân tròn bông xù (linh vật của game) đội mũ giáp
function puff(x, c, r, cy) {
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; ball(x, Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.72, r * 0.38, c, { line: false, hi: 0.5 }); }
  ball(x, 0, cy, r * 0.86, c, { hi: 0.6, lw: 0.02 });
}
const UP = {
  sol(x, f, a, v) { // v: 0 gỗ, 1 thép, 2 hiệp sĩ, 3 thánh kỵ
    const body = ['#f4e6d0', '#e8e4f0', '#d8e2f4', '#fff4dc'][v], helm = ['#a87a4a', '#9aa0b8', '#6a7aa8', '#e8c860'][v];
    const l = f ? 0.06 : -0.06; blade(x, -0.08, -0.12, -0.08 + l, 0, 0.06, '#5a4a3a'); blade(x, 0.08, -0.12, 0.08 - l, 0, 0.06, '#5a4a3a');
    puff(x, body, 0.22, -0.3); ball(x, 0, -0.42, 0.16, helm, { sy: 0.75 }); x.fillStyle = sh(helm, -0.3); x.fillRect(-0.16, -0.42, 0.32, 0.04);
    if (v >= 2) poly(x, [-0.02, -0.55, 0.02, -0.72, 0.08, -0.54], v === 3 ? '#fff' : '#e84a5a');
    eyes(x, 0.05, -0.3, 0.06, { sp: 0.9 });
    const sa = a ? -0.2 : -0.9; blade(x, 0.18, -0.3, 0.18 + Math.cos(sa) * 0.32, -0.3 + Math.sin(sa) * 0.32, 0.035, v === 3 ? '#f2d04e' : '#d8dce8');
    poly(x, [-0.3, -0.38, -0.12, -0.38, -0.12, -0.2, -0.21, -0.1, -0.3, -0.2], v === 3 ? '#f2c14e' : v === 2 ? '#5a7ad8' : '#c84a3a');
  },
  mil(x, f, a) {
    const l = f ? 0.06 : -0.06; blade(x, -0.08, -0.12, -0.08 + l, 0, 0.06, '#5a4a3a'); blade(x, 0.08, -0.12, 0.08 - l, 0, 0.06, '#5a4a3a');
    puff(x, '#f2e0c0', 0.2, -0.28); poly(x, [-0.2, -0.38, 0, -0.56, 0.2, -0.38], '#c8a860'); eyes(x, 0.05, -0.28, 0.055);
    blade(x, 0.16, a ? -0.2 : 0, a ? 0.55 : 0.26, a ? -0.35 : -0.72, 0.03, '#8a6a3a'); poly(x, a ? [0.55, -0.35, 0.66, -0.42, 0.6, -0.3] : [0.24, -0.72, 0.27, -0.86, 0.3, -0.72], '#c8ccd8');
  },
  knight(x, f, a) {
    const l = f ? 0.07 : -0.07; blade(x, -0.1, -0.15, -0.1 + l, 0, 0.08, '#4a3a4a'); blade(x, 0.1, -0.15, 0.1 - l, 0, 0.08, '#4a3a4a');
    poly(x, [-0.12, -0.5, -0.45, -0.12 + (f ? 0.04 : 0), -0.1, -0.2], '#e8536f');
    puff(x, '#fff0f4', 0.3, -0.42); ball(x, 0, -0.62, 0.22, '#c0c4d8', { sy: 0.7 }); x.fillStyle = '#5a5a7a'; x.fillRect(-0.2, -0.6, 0.4, 0.05); poly(x, [-0.04, -0.76, 0.02, -1.0, 0.1, -0.76], '#e8536f');
    eyes(x, 0.07, -0.42, 0.08);
    const sa = a ? 0.1 : -1.1; blade(x, 0.25, -0.4, 0.25 + Math.cos(sa) * 0.5, -0.4 + Math.sin(sa) * 0.5, 0.05, '#e8ecf8'); glowDot(x, 0.25 + Math.cos(sa) * 0.5, -0.4 + Math.sin(sa) * 0.5, 0.12, '#ffffff');
    poly(x, [-0.42, -0.5, -0.18, -0.5, -0.18, -0.24, -0.3, -0.1, -0.42, -0.24], '#f2c14e'); ball(x, -0.3, -0.36, 0.05, '#e8536f', { line: false });
  },
  ranger(x, f, a) {
    const l = f ? 0.07 : -0.07; blade(x, -0.08, -0.15, -0.08 + l, 0, 0.07, '#3a4a2a'); blade(x, 0.08, -0.15, 0.08 - l, 0, 0.07, '#3a4a2a');
    poly(x, [-0.1, -0.5, -0.36, -0.1, 0.0, -0.18], '#2a7a4a'); puff(x, '#f0fff0', 0.27, -0.4); poly(x, [-0.26, -0.48, 0, -0.88, 0.26, -0.48, 0, -0.56], '#3fb47a'); eyes(x, 0.07, -0.4, 0.075);
    x.strokeStyle = '#8a5a2a'; x.lineWidth = 0.045; x.beginPath(); x.arc(0.24, -0.42, 0.3, -1.2, 1.2); x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 0.012; x.beginPath(); x.moveTo(0.24 + Math.cos(-1.2) * 0.3, -0.42 + Math.sin(-1.2) * 0.3); x.lineTo(a ? 0.1 : 0.24 + 0.1, -0.42); x.lineTo(0.24 + Math.cos(1.2) * 0.3, -0.42 + Math.sin(1.2) * 0.3); x.stroke();
  },
  pyro(x, f, a) {
    poly(x, [-0.28, 0, -0.18, -0.48, 0.18, -0.48, 0.28, 0], '#c8562a', { grad: true }); puff(x, '#fff4e0', 0.25, -0.5); poly(x, [-0.3, -0.58, 0.04, -1.05, 0.3, -0.58], '#f29c3c', { grad: true }); eyes(x, 0.07, -0.5, 0.07);
    blade(x, 0.28, 0, 0.3, -0.95, 0.04, '#6a3a2a'); glowDot(x, 0.3, -1.0, a ? 0.35 : 0.22, '#ff8a2a'); ball(x, 0.3, -1.0, 0.06, '#ffd04a', { line: false });
  }
};
export function unitSprite(kind, f, a, v = 0) { return sprite('u' + kind + f + a + v, 1.4, 1.4, 0.6, 1.2, (x) => UP[kind](x, f, a, v)); }

// ---------- đạn ----------
export function arrowSprite() { return sprite('arrow', 0.7, 0.2, 0.55, 0.1, (x) => { blade(x, -0.4, 0, 0.05, 0, 0.03, '#8a5a2a'); poly(x, [0.05, -0.05, 0.14, 0, 0.05, 0.05], '#d8dce8', { lw: 0.01 }); poly(x, [-0.4, 0, -0.48, -0.06, -0.33, 0, -0.48, 0.06], '#f4f0f0', { lw: 0.01 }); }); }
export function ballSprite(c = '#2a2434', r = 0.11) { return sprite('ball' + c + r, r * 2.4, r * 2.4, r * 1.2, r * 1.2, (x) => ball(x, 0, 0, r, c, { hi: 0.6 })); }
export function iconCanvas(paint, px = 64) { const cv = document.createElement('canvas'); cv.width = cv.height = px; const x = cv.getContext('2d'); x.scale(px, px); x.lineJoin = 'round'; x.lineCap = 'round'; paint(x); return cv; }
// ảnh nhỏ cho DOM (thẻ tháp, xem trước đợt): vẽ thẳng không qua cache
export function towerIcon(id, lv = 3, br = -1, px = 96) { return iconCanvas((x) => { x.translate(0.5, 0.8); x.scale(0.42, 0.42); plinth(x, lv, br, '#f2c14e'); TOWER_PAINT[id](x, lv, br); if (headIds.has(id)) { x.save(); x.translate(0, id === 'mortar' ? -0.25 : id === 'cannon' ? -0.42 : id === 'flame' ? -0.5 : -1.4 - lv * 0.1); x.rotate(-0.5); paintHead(x, id, lv, br); x.restore(); } else paintTop(x, id, lv, br); }, px); }
export function enemyIcon(e, c, px = 64) { const big = /kingslime|colossus|blackdrake|lich/.test(e); return iconCanvas((x) => { x.translate(0.5, big ? 0.92 : 0.86); x.scale(big ? 0.34 : 0.72, big ? 0.34 : 0.72); EP[e](x, c, 0); }, px); }
export function unitIcon(kind, px = 64) { return iconCanvas((x) => { x.translate(0.5, 0.92); x.scale(0.8, 0.8); UP[kind](x, 0, 0, 0); }, px); }
const headIds = new Set(['cannon', 'mortar', 'sniper', 'flame']);
function paintHead(x, id, lv, br) { const s = headSprite(id, lv, br); x.drawImage(s.cv, -s.ax, -s.ay, s.w, s.h); }
// phần trên động (không xoay) vẽ tĩnh cho biểu tượng
function paintTop(x, id, lv, br) {
  if (id === 'archer') { x.save(); x.translate(0, lv === 1 ? -0.85 : -0.84); UP.ranger(x, 0, 0); x.restore(); }
  if (id === 'mage') { const y = (lv === 1 ? -0.5 : -0.85) - (lv >= 3 ? 0.62 : 0.48) - 0.25; glowDot(x, 0, y, 0.3, br === 1 ? '#ff8a2a' : br === 0 ? '#c87aff' : '#9a7aff'); ball(x, 0, y, 0.1, br === 1 ? '#ffb04a' : '#d8c8ff', { line: false }); }
  if (id === 'frost') { glowDot(x, 0, -1.2, 0.35, '#bfe6ff'); }
  if (id === 'storm') { glowDot(x, 0, -1.1, 0.4, '#c8a0ff'); ball(x, 0, -1.1, 0.12, '#efe6ff', { line: false }); }
  if (id === 'banner') { const h = -1.4 - lv * 0.06; poly(x, [0, h + 0.05, 0.62, h + 0.12, 0.55, h + 0.38, 0, h + 0.5], br === 1 ? '#f2c14e' : br === 0 ? '#c84a3a' : '#e8536f'); }
  if (id === 'barracks') { poly(x, [0.4, -1.25, 0.72, -1.17, 0.4, -1.07], '#e8536f'); }
}
export { TOWER_PAINT, EP, UP, ball, glowDot, blade, poly, rr, puff };
