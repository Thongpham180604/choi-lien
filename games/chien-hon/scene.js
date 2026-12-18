// Chiến Hồn – bối cảnh, camera, đạn/chiêu, hiệu ứng.
import { ragWanted, ragStart, ragStep, flinch } from './rag.js';
import { MAP, BEASTS, SKILL } from './data.js';
const TURN_T = 0.13;
import { drawHuman, drawBeast, visOf, stepPose, rgba, shade } from './paint.js';

const OUT = '#14101f';
const TAU = Math.PI * 2;
function srand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- vẽ nền từng bản đồ lên canvas phụ (lớp xa, lớp giữa) ----------
const TW = 1600, LH = 620;
function mk(w, h, s) { const c = document.createElement('canvas'); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); const x = c.getContext('2d'); x.scale(s, s); return [c, x]; }
function mountains(x, r, base, amp, n, col, jag) { x.fillStyle = col; x.beginPath(); x.moveTo(0, LH); let px = 0; x.lineTo(0, base); for (let i = 0; i <= n; i++) { const xx = (i / n) * TW, yy = base - amp * (0.4 + r() * 0.6); if (jag) { x.lineTo(xx - TW / n / 2, yy); } else x.quadraticCurveTo(px + (xx - px) / 2, yy - amp * 0.3, xx, base - amp * 0.3 * r()); px = xx; } x.lineTo(TW, base); x.lineTo(TW, LH); x.closePath(); x.fill(); }
function peaks(x, r, base, amp, n, col, snow) { const pts = []; for (let i = 0; i <= n; i++) pts.push([i / n * TW, base - (i % 2 ? amp * (0.5 + r() * 0.5) : amp * 0.15 * r())]); pts[n][1] = pts[0][1];
  x.fillStyle = col; x.beginPath(); x.moveTo(0, LH); for (const [a, b] of pts) x.lineTo(a, b); x.lineTo(TW, LH); x.closePath(); x.fill();
  if (snow) { x.fillStyle = snow; for (let i = 1; i < n; i += 2) { const [a, b] = pts[i], [a0, b0] = pts[i - 1], [a1, b1] = pts[i + 1]; const k = 0.3; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (a1 - a) * k, b + (b1 - b) * k); x.lineTo(a + (a1 - a) * k * 0.5, b + (b1 - b) * k * 0.8); x.lineTo(a + (a0 - a) * k * 0.4, b + (b0 - b) * k * 0.9); x.lineTo(a + (a0 - a) * k, b + (b0 - b) * k); x.closePath(); x.fill(); } } }
function pagoda(x, cx, base, s, col) { x.fillStyle = col; for (let i = 0; i < 4; i++) { const w = (70 - i * 13) * s, y = base - i * 38 * s; x.fillRect(cx - w * 0.36, y - 30 * s, w * 0.72, 30 * s); x.beginPath(); x.moveTo(cx - w * 0.62, y - 26 * s); x.quadraticCurveTo(cx - w * 0.3, y - 34 * s, cx, y - 46 * s); x.quadraticCurveTo(cx + w * 0.3, y - 34 * s, cx + w * 0.62, y - 26 * s); x.lineTo(cx + w * 0.5, y - 22 * s); x.lineTo(cx - w * 0.5, y - 22 * s); x.closePath(); x.fill(); } x.fillRect(cx - 2 * s, base - 4 * 38 * s - 40 * s, 4 * s, 26 * s); }
function torii(x, cx, base, s, col) { x.fillStyle = col; x.fillRect(cx - 34 * s, base - 90 * s, 7 * s, 90 * s); x.fillRect(cx + 27 * s, base - 90 * s, 7 * s, 90 * s); x.fillRect(cx - 40 * s, base - 76 * s, 80 * s, 6 * s); x.beginPath(); x.moveTo(cx - 52 * s, base - 96 * s); x.quadraticCurveTo(cx, base - 88 * s, cx + 52 * s, base - 96 * s); x.lineTo(cx + 48 * s, base - 86 * s); x.quadraticCurveTo(cx, base - 80 * s, cx - 48 * s, base - 86 * s); x.closePath(); x.fill(); }
function tree(x, r, cx, base, s, trunk, leaf, blossom) { x.strokeStyle = trunk; x.lineCap = 'round'; x.lineWidth = 10 * s; x.beginPath(); x.moveTo(cx, base); x.quadraticCurveTo(cx - 10 * s, base - 60 * s, cx + 6 * s, base - 110 * s); x.stroke(); x.lineWidth = 5 * s; x.beginPath(); x.moveTo(cx + 2 * s, base - 70 * s); x.lineTo(cx + 40 * s, base - 110 * s); x.moveTo(cx - 2 * s, base - 80 * s); x.lineTo(cx - 36 * s, base - 120 * s); x.stroke();
  for (let i = 0; i < 9; i++) { x.fillStyle = i % 3 === 0 && blossom ? blossom : leaf; x.beginPath(); x.arc(cx + (r() - 0.5) * 110 * s, base - 120 * s + (r() - 0.5) * 60 * s, (22 + r() * 20) * s, 0, TAU); x.fill(); } }
function pine(x, cx, base, s, col, snow) { for (let i = 0; i < 4; i++) { const w = (44 - i * 9) * s, y = base - i * 26 * s; x.fillStyle = col; x.beginPath(); x.moveTo(cx - w, y); x.lineTo(cx, y - 44 * s); x.lineTo(cx + w, y); x.closePath(); x.fill(); if (snow) { x.fillStyle = snow; x.beginPath(); x.moveTo(cx - w * 0.5, y - 22 * s); x.lineTo(cx, y - 44 * s); x.lineTo(cx + w * 0.5, y - 22 * s); x.quadraticCurveTo(cx, y - 28 * s, cx - w * 0.5, y - 22 * s); x.fill(); } } x.fillStyle = '#3a2a2a'; x.fillRect(cx - 4 * s, base, 8 * s, 10 * s); }
function building(x, r, bx, base, w, h, col, win) { x.fillStyle = col; x.fillRect(bx, base - h, w, h); if (win) for (let yy = base - h + 12; yy < base - 10; yy += 16) for (let xx = bx + 8; xx < bx + w - 10; xx += 14) if (r() < 0.42) { x.fillStyle = win[(r() * win.length) | 0]; x.fillRect(xx, yy, 7, 9); } }

const PAINT = {
  temple(far, mid, r) {
    far.fillStyle = 'rgba(255,240,200,0.95)'; far.beginPath(); far.arc(1150, 330, 90, 0, TAU); far.fill(); far.fillStyle = 'rgba(255,220,160,0.35)'; far.beginPath(); far.arc(1150, 330, 140, 0, TAU); far.fill();
    mountains(far, r, 470, 150, 7, '#c86a7a', false); mountains(far, r, 520, 110, 9, '#9a4a6a', false);
    for (let i = 0; i < 3; i++) { far.fillStyle = 'rgba(255,200,170,0.35)'; far.fillRect(0, 470 + i * 30, TW, 6); }
    mountains(mid, r, 600, 70, 6, '#5a2a4a', false); pagoda(mid, 380, 600, 1.4, '#3a1a34'); pagoda(mid, 1200, 600, 0.9, '#4a2240'); torii(mid, 760, 600, 1.2, '#2a1028'); torii(mid, 1500, 600, 0.8, '#3a1a34');
    for (let i = 0; i < 12; i++) { mid.fillStyle = '#2a1028'; const xx = r() * TW; mid.fillRect(xx, 560, 4, 40); mid.fillStyle = '#ffb36a'; mid.beginPath(); mid.arc(xx + 2, 556, 6, 0, TAU); mid.fill(); }
  },
  bamboo(far, mid, r) {
    far.fillStyle = 'rgba(255,255,240,0.6)'; far.beginPath(); far.arc(400, 260, 70, 0, TAU); far.fill();
    mountains(far, r, 480, 160, 6, '#a8d4b0', false); mountains(far, r, 540, 100, 8, '#8cc49c', false);
    for (let i = 0; i < 50; i++) { const xx = r() * TW, w = 6 + r() * 6; far.fillStyle = rgba('#5f9a6f', 0.5 + r() * 0.3); far.fillRect(xx, 200 + r() * 200, w, LH); }
    for (let i = 0; i < 40; i++) { const xx = r() * TW, w = 10 + r() * 10, c = r() < 0.5 ? '#2f6a44' : '#3a7a4e'; mid.fillStyle = c; mid.fillRect(xx, -20, w, LH + 20); mid.fillStyle = shade(c, -0.3); for (let y = 30 + r() * 60; y < LH; y += 70 + r() * 40) mid.fillRect(xx - 1, y, w + 2, 4);
      mid.fillStyle = '#4f9a5c'; for (let k = 0; k < 4; k++) { const ly = 40 + r() * 400, s = r() < 0.5 ? -1 : 1; mid.beginPath(); mid.moveTo(xx + w / 2, ly); mid.quadraticCurveTo(xx + w / 2 + s * 30, ly - 10, xx + w / 2 + s * 46, ly + 6); mid.quadraticCurveTo(xx + w / 2 + s * 24, ly + 2, xx + w / 2, ly); mid.fill(); } }
  },
  roof(far, mid, r) {
    for (let i = 0; i < 120; i++) { far.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')'; far.fillRect(r() * TW, r() * 320, 1.6, 1.6); }
    far.fillStyle = '#fff6d8'; far.beginPath(); far.arc(1250, 150, 48, 0, TAU); far.fill(); far.fillStyle = '#2a2050'; far.beginPath(); far.arc(1270, 140, 44, 0, TAU); far.fill();
    for (let xx = 0; xx < TW; xx += 40 + r() * 50) building(far, r, xx, 560, 40 + r() * 60, 120 + r() * 260, '#2a2450', ['#ffd38a', '#8ad8ff', '#ff8ac0']);
    for (let xx = -20; xx < TW; xx += 90 + r() * 90) { const w = 90 + r() * 110, h = 60 + r() * 170; building(mid, r, xx, 600, w, h, '#1a1636', ['#ffcf6a', '#5ad8ff']); if (r() < 0.5) { mid.fillStyle = '#1a1636'; mid.fillRect(xx + w * 0.6, 600 - h - 30, 22, 30); mid.fillRect(xx + w * 0.6 - 4, 600 - h - 34, 30, 6); }
      if (r() < 0.45) { const c = ['#ff4a8a', '#4af2ff', '#c8ff4a'][(r() * 3) | 0]; mid.strokeStyle = c; mid.lineWidth = 3; mid.strokeRect(xx + 10, 600 - h + 14, 26, 48); mid.fillStyle = rgba(c, 0.25); mid.fillRect(xx + 6, 600 - h + 10, 34, 56); }
      if (r() < 0.3) { mid.strokeStyle = '#1a1636'; mid.lineWidth = 2; mid.beginPath(); mid.moveTo(xx + w * 0.3, 600 - h); mid.lineTo(xx + w * 0.3, 600 - h - 50); mid.stroke(); mid.fillStyle = '#ff4a4a'; mid.beginPath(); mid.arc(xx + w * 0.3, 600 - h - 50, 3, 0, TAU); mid.fill(); } }
  },
  snow(far, mid, r) {
    peaks(far, r, 470, 260, 10, '#a8c4e8', '#ffffff'); peaks(far, r, 540, 160, 12, '#8aacd8', '#f2f8ff');
    for (let i = 0; i < 24; i++) pine(mid, r() * TW, 600 - r() * 30, 0.8 + r() * 0.7, '#2f4a5a', '#ffffff');
    mid.fillStyle = '#f2f8ff'; mid.beginPath(); mid.moveTo(0, 600); for (let xx = 0; xx <= TW; xx += 80) mid.lineTo(xx, 590 - r() * 18); mid.lineTo(TW, 620); mid.lineTo(0, 620); mid.fill();
  },
  volcano(far, mid, r) {
    far.fillStyle = '#4a1a1a'; far.beginPath(); far.moveTo(500, 520); far.lineTo(760, 200); far.lineTo(860, 200); far.lineTo(1120, 520); far.closePath(); far.fill();
    far.strokeStyle = '#ff7a2a'; far.lineWidth = 6; far.beginPath(); far.moveTo(800, 205); far.quadraticCurveTo(780, 330, 720, 420); far.moveTo(830, 205); far.quadraticCurveTo(870, 340, 940, 450); far.stroke(); far.fillStyle = 'rgba(255,120,40,0.4)'; far.beginPath(); far.arc(810, 190, 60, 0, TAU); far.fill();
    mountains(far, r, 540, 90, 8, '#3a1212', true);
    for (let i = 0; i < 14; i++) { const xx = r() * TW, w = 30 + r() * 50, h = 80 + r() * 200; mid.fillStyle = '#2a0e0e'; mid.beginPath(); mid.moveTo(xx, 600); mid.lineTo(xx + w * 0.2, 600 - h); mid.lineTo(xx + w * 0.7, 600 - h - 10); mid.lineTo(xx + w, 600); mid.fill(); mid.strokeStyle = 'rgba(255,110,40,0.7)'; mid.lineWidth = 2; mid.beginPath(); mid.moveTo(xx + w * 0.4, 600 - h * 0.6); mid.lineTo(xx + w * 0.5, 600 - h * 0.3); mid.lineTo(xx + w * 0.4, 600); mid.stroke(); }
  },
  storm(far, mid, r) {
    for (let i = 0; i < 26; i++) { far.fillStyle = rgba(r() < 0.5 ? '#2a3048' : '#3a4060', 0.7); far.beginPath(); far.ellipse(r() * TW, 60 + r() * 180, 120 + r() * 160, 30 + r() * 30, 0, 0, TAU); far.fill(); }
    mountains(far, r, 500, 180, 6, '#2c3048', true); mountains(far, r, 550, 100, 9, '#23263a', true);
    for (let i = 0; i < 10; i++) { const xx = r() * TW; mid.strokeStyle = '#151726'; mid.lineCap = 'round'; mid.lineWidth = 8; mid.beginPath(); mid.moveTo(xx, 600); mid.lineTo(xx + 6, 470); mid.stroke(); mid.lineWidth = 4; mid.beginPath(); mid.moveTo(xx + 4, 520); mid.lineTo(xx + 40, 470); mid.lineTo(xx + 50, 440); mid.moveTo(xx + 5, 490); mid.lineTo(xx - 30, 450); mid.stroke(); }
    for (let i = 0; i < 8; i++) { const xx = r() * TW; mid.fillStyle = '#1b1d2e'; mid.beginPath(); mid.moveTo(xx, 600); mid.lineTo(xx + 20, 540 - r() * 60); mid.lineTo(xx + 70, 560); mid.lineTo(xx + 90, 600); mid.fill(); }
  },
  sakura(far, mid, r) {
    far.fillStyle = 'rgba(255,255,255,0.8)'; far.beginPath(); far.arc(1100, 220, 60, 0, TAU); far.fill();
    far.fillStyle = '#c89ab8'; far.beginPath(); far.moveTo(200, 520); far.lineTo(620, 240); far.lineTo(700, 236); far.lineTo(1100, 520); far.fill(); far.fillStyle = '#fff'; far.beginPath(); far.moveTo(560, 282); far.lineTo(620, 240); far.lineTo(700, 236); far.lineTo(760, 282); far.lineTo(700, 270); far.lineTo(660, 290); far.lineTo(620, 272); far.fill();
    mountains(far, r, 550, 80, 8, '#e8a8c8', false);
    for (let i = 0; i < 9; i++) tree(mid, r, 80 + i * 180 + r() * 60, 600, 0.9 + r() * 0.6, '#4a2a3a', '#f6a6c5', '#ffd0e4');
    torii(mid, 900, 600, 1, '#c8303a');
  },
  void(far, mid, r) {
    for (let i = 0; i < 200; i++) { far.fillStyle = 'rgba(255,255,255,' + (0.2 + r() * 0.8) + ')'; const s = r() * 2; far.fillRect(r() * TW, r() * 560, s, s); }
    for (let i = 0; i < 5; i++) { far.fillStyle = rgba(['#6a4ad8', '#d84ab8', '#4a8ad8'][i % 3], 0.12); far.beginPath(); far.ellipse(r() * TW, 100 + r() * 300, 260, 90, r(), 0, TAU); far.fill(); }
    far.fillStyle = '#b48aff'; far.beginPath(); far.arc(300, 180, 40, 0, TAU); far.fill(); far.strokeStyle = 'rgba(220,200,255,0.6)'; far.lineWidth = 3; far.beginPath(); far.ellipse(300, 180, 70, 14, -0.3, 0, TAU); far.stroke();
    for (let i = 0; i < 8; i++) { const xx = r() * TW, yy = 180 + r() * 300, w = 60 + r() * 90; mid.fillStyle = '#2a1f50'; mid.beginPath(); mid.moveTo(xx - w, yy); mid.lineTo(xx + w, yy); mid.lineTo(xx + w * 0.3, yy + w * 0.9); mid.lineTo(xx - w * 0.4, yy + w * 0.6); mid.closePath(); mid.fill(); mid.fillStyle = '#4a3a8a'; mid.fillRect(xx - w, yy - 6, w * 2, 8); mid.fillStyle = 'rgba(180,140,255,0.8)'; mid.fillRect(xx - 6, yy + w * 0.3, 4, 4); }
  }
};

const DAY = { temple: 0.9, bamboo: 0.8, sakura: 0.45, snow: 0.4, volcano: 0.7 };
// hậu kỳ lớp nền (vẽ một lần khi đổi bản đồ): sương phủ theo chiều sâu, ánh sáng trời, hạt sơn để bớt phẳng
function grade(x, m, k, r) {
  x.save(); x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, k ? 330 : 120, 0, k ? 610 : 560); g.addColorStop(0, rgba(m.fog, 0)); g.addColorStop(1, rgba(m.fog, k ? 0.26 : 0.55)); x.fillStyle = g; x.fillRect(0, 0, TW, LH);
  const t = x.createLinearGradient(0, 0, 0, LH); t.addColorStop(0, rgba(m.sky[1], k ? 0.1 : 0.22)); t.addColorStop(0.5, rgba(m.sky[1], 0)); x.fillStyle = t; x.fillRect(0, 0, TW, LH);
  x.globalCompositeOperation = 'source-over';
  const day = !k && DAY[m.id]; if (day) { const sx = TW * 0.72, sy = 200; x.globalCompositeOperation = 'lighter';
    const g2 = x.createRadialGradient(sx, sy, 0, sx, sy, 520); g2.addColorStop(0, rgba(m.fog, 0.5 * day)); g2.addColorStop(0.3, rgba(m.fog, 0.18 * day)); g2.addColorStop(1, rgba(m.fog, 0)); x.fillStyle = g2; x.fillRect(sx - 520, 0, 1040, LH);
    for (let i = 0; i < 9; i++) { const an = -0.05 + i * 0.12 + Math.sin(i * 7.3) * 0.04, w = 0.02 + (i % 3) * 0.012, gg = x.createLinearGradient(sx, sy, sx - Math.sin(an) * 600, sy + Math.cos(an) * 600); gg.addColorStop(0, rgba(m.fog, 0.22 * day)); gg.addColorStop(1, rgba(m.fog, 0)); x.fillStyle = gg; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx - Math.sin(an - w) * 700, sy + Math.cos(an - w) * 700); x.lineTo(sx - Math.sin(an + w) * 700, sy + Math.cos(an + w) * 700); x.closePath(); x.fill(); }
    x.globalCompositeOperation = 'source-atop'; }
  for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)'; const s2 = 1 + r() * 2.2; x.fillRect(r() * TW, r() * LH, s2, s2); }
  x.restore();
}
// tiền cảnh mờ phía trước (cỏ, đá, cành) – tạo chiều sâu như phim
function foreLayer(id, m, bs, r) {
  const W2 = 1800, H2 = 220, [c, x] = mk(W2, H2, Math.min(1, bs)), col = shade(m.ground, -0.55);
  x.fillStyle = col; x.strokeStyle = col; x.lineCap = 'round';
  for (let xx = 0; xx < W2; xx += 140 + r() * 260) {
    const kind = r(); x.beginPath();
    if (id === 'bamboo' && kind < 0.5) { x.fillRect(xx, 0, 22, H2); continue; }
    if (kind < 0.55) { for (let i = 0; i < 14; i++) { const bx = xx + (r() - 0.5) * 70, h = 50 + r() * 110, lean = (r() - 0.5) * 50; x.lineWidth = 3 + r() * 4; x.beginPath(); x.moveTo(bx, H2); x.quadraticCurveTo(bx + lean * 0.3, H2 - h * 0.6, bx + lean, H2 - h); x.stroke(); } }
    else { const w = 90 + r() * 140, h = 40 + r() * 70; x.moveTo(xx - w / 2, H2); x.quadraticCurveTo(xx - w * 0.45, H2 - h, xx, H2 - h * 1.05); x.quadraticCurveTo(xx + w * 0.5, H2 - h * 0.9, xx + w / 2, H2); x.closePath(); x.fill(); }
  }
  if (typeof x.filter === 'string') { const [c2, x2] = mk(W2, H2, Math.min(1, bs)); x2.filter = 'blur(3px)'; x2.drawImage(c, 0, 0, W2, H2); return c2; }
  return c;
}

export class Scene {
  constructor() { this.layers = null; this.mapId = null; this.cam = { x: 0, y: 0, z: 1, tx: 0, ty: 0, tz: 1 }; this.shake = 0; this.fx = []; this.parts = []; this.nums = []; this.vis = new Map(); this.time = 0; this.flash = 0; this.flashC = '#fff'; this.amb = []; this.bolt = 0; this.koT = 0; this.texts = []; this.quality = 1; }
  setMap(id, s) {
    const m = MAP[id] || MAP.temple; this.map = m; const bs = Math.max(0.75, Math.min(1.5, s * (this.quality ? 0.85 : 0.55)));
    if (this.mapId === id && this.bgScale === bs) return; this.mapId = id; this.bgScale = bs;
    const [fc, fx] = mk(TW, LH, bs), [mc, mx] = mk(TW, LH, bs), r = srand(id.length * 977 + id.charCodeAt(0));
    PAINT[id](fx, mx, r); grade(fx, m, 0, r); grade(mx, m, 1, r); this.layers = [fc, mc]; this.amb = []; this.vis.clear();
    this.fore = foreLayer(id, m, bs, r); this.glow = null;
  }
  reset() { this.fx.length = 0; this.parts.length = 0; this.nums.length = 0; this.texts.length = 0; this.vis.clear(); this.koT = 0; this.flash = 0; }
  // ---------- camera ----------
  frame(b, focus, vw, vh, dt, adv) {
    const c = this.cam; let x0 = 1e9, x1 = -1e9, ytop = 0;
    const list = focus && focus.length ? focus : b.f.filter((f) => f.main && !f.dead);
    for (const f of list) { const fx = f.rx != null ? f.rx : f.x, fy = f.ry != null ? f.ry : f.y; x0 = Math.min(x0, fx); x1 = Math.max(x1, fx); ytop = Math.min(ytop, fy); }
    if (x0 > x1) { x0 = -100; x1 = 100; }
    const spanW = Math.max(adv ? 1050 : 0, x1 - x0 + 420), zW = vw / spanW, zH = (vh * 0.78) / (Math.max(0, -ytop) + 260);
    c.tz = Math.max(adv ? 0.62 : 0.5, Math.min(vw < 700 ? 0.92 : 1.08, Math.min(zW, zH))); c.tx = (x0 + x1) / 2; c.ty = Math.min(0, ytop + 120) * 0.55;
    const half = vw / 2 / c.tz; c.tx = Math.max(-b.W + half - 60, Math.min(b.W - half + 60, c.tx)); if (half > b.W + 60) c.tx = 0;
    const k = 1 - Math.exp(-dt * 6); c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k; c.z += (c.tz - c.z) * (1 - Math.exp(-dt * 3.5));
  }
  // ---------- sự kiện từ lõi ----------
  event(e, b) {
    const P = this.parts;
    switch (e.k) {
      case 'hit': { if (b && e.f != null) { const tf = b.f.find((q) => q.id === e.f); if (tf && !tf.beast) flinch(visOf(this.vis, tf), e.big ? 2 : 1, e.dir, tf.face); } const n = e.big ? 14 : 7; for (let i = 0; i < n; i++) { const a = (Math.random() - 0.5) * 2.2 + (e.dir > 0 ? 0 : Math.PI), s = 260 + Math.random() * (e.big ? 700 : 400); P.push({ t: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.22 + Math.random() * 0.15, l0: 0.3, c: i % 3 ? '#fff' : e.c }); }
        this.fx.push({ t: 'ring', x: e.x, y: e.y, life: e.big ? 0.32 : 0.2, l0: e.big ? 0.32 : 0.2, r: e.big ? 70 : 38, c: e.c });
        this.fx.push({ t: 'impact', x: e.x, y: e.y, life: e.big ? 0.14 : 0.1, l0: e.big ? 0.14 : 0.1, s: e.big ? 1.5 : 1, a: Math.random() * 6, dir: e.dir || 1 });
        for (let i = 0; i < (e.big ? 10 : 5); i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4 + (e.dir || 1) * 0.5, sp = 200 + Math.random() * 520; P.push({ t: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 1800, life: 0.35 + Math.random() * 0.3, l0: 0.6, c: '#ffb04a' }); }
        if (e.big) { this.cam.z *= 1.025; for (let i = 0; i < 6; i++) P.push({ t: 'dust', x: e.x + (Math.random() - 0.5) * 50, y: 0, vx: (Math.random() - 0.5) * 220, vy: -40 - Math.random() * 60, g: 0, life: 0.6, l0: 0.6, r: 10 + Math.random() * 8, c: this.dustC() }); }
        if (e.big) this.fx.push({ t: 'slash', x: e.x, y: e.y, life: 0.16, l0: 0.16, a: (Math.random() - 0.5) * 1.2, c: '#fff', s: 1.2 });
        this.nums.push({ x: e.x + (Math.random() - 0.5) * 20, y: e.y - 30, v: e.dmg, life: 0.85, big: e.big, c: e.team === 0 ? '#ff7a8a' : '#fff4b0', combo: e.combo });
        const vv = this.vis.get(e.f); if (vv) vv.flash = 0.07; break; }
      case 'block': if (b) { let bf = null, bd = 1e9; for (const q of b.f) { const d = Math.abs(q.x - e.x); if (q.st === 'block' && d < bd) { bd = d; bf = q; } } if (bf && !bf.beast) visOf(this.vis, bf).bk = 0.14; } this.fx.push({ t: 'shield', x: e.x, y: e.y, life: 0.2, l0: 0.2, c: e.c }); for (let i = 0; i < 4; i++) P.push({ t: 'spark', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 400, vy: -Math.random() * 300, life: 0.2, l0: 0.2, c: '#bfe8ff' }); break;
      case 'counter': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.3, l0: 0.3, r: 80, c: '#ffb04a' }); this.shake = Math.max(this.shake, 6); break;
      case 'cancel': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.25, l0: 0.25, r: 60, c: e.c || '#fff' }); break;
      case 'chg': this.parts.push({ t: 'spark', x: e.x + (Math.random() - 0.5) * 80, y: e.y + (Math.random() - 0.5) * 90, vx: 0, vy: -60, g: 0, life: 0.35, l0: 0.35, c: e.c || '#ffd34e', r: 3 }); break;
      case 'chgfull': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.4, l0: 0.4, r: 110, c: '#ffd34e' }); this.texts.push({ s: 'TỤ LỰC ĐẦY!', en: 'FULL CHARGE!', x: e.x, y: e.y - 90, life: 0.8, c: '#ffd34e', sz: 22 }); break;
      case 'slam': this.shake = Math.max(this.shake, 10); this.fx.push({ t: 'ring', x: e.x, y: e.y - 10, life: 0.35, l0: 0.35, r: 120, c: '#e0b45a' }); break;
      case 'pdodge': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.5, l0: 0.5, r: 150, c: '#9fe3ff' }); this.flash = 0.1; this.flashC = '#9fe3ff'; break;
      case 'rage': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.6, l0: 0.6, r: 220, c: '#ff3a4a' }); this.flash = 0.12; this.flashC = '#ff3a4a'; break;
      case 'parry': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.35, l0: 0.35, r: 90, c: '#fff' }); this.texts.push({ s: 'ĐỠ HOÀN HẢO!', en: 'PARRY!', x: e.x, y: e.y - 70, life: 0.9, c: '#9ff', sz: 26 }); this.flash = 0.08; this.flashC = '#fff'; break;
      case 'shake': this.shake = Math.max(this.shake, e.v); break;
      case 'text': this.texts.push({ s: e.s, en: e.en, x: e.x, y: e.y, life: 1.1, c: e.c || '#fff', sz: 26, screen: e.screen }); break;
      case 'boom': { this.fx.push({ t: 'boom', x: e.x, y: e.y, life: 0.5, l0: 0.5, r: e.r, c: e.c }); for (let i = 0; i < 18; i++) { const a = Math.random() * TAU, s = 100 + Math.random() * 500; P.push({ t: 'ember', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 200, g: 900, life: 0.5 + Math.random() * 0.5, l0: 1, c: Math.random() < 0.5 ? '#ffd34e' : '#ff7a3a', r: 3 + Math.random() * 3 }); }
        for (let i = 0; i < 10; i++) P.push({ t: 'smoke', x: e.x + (Math.random() - 0.5) * e.r, y: e.y + (Math.random() - 0.5) * e.r * 0.5, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 60, life: 0.9 + Math.random() * 0.6, l0: 1.5, r: 20 + Math.random() * 26, c: '#3a3040' }); this.flash = Math.max(this.flash, e.r > 150 ? 0.12 : 0.05); this.flashC = '#ffe8c0'; break; }
      case 'land': for (let i = 0; i < (e.big ? 10 : 4); i++) P.push({ t: 'dust', x: e.x + (Math.random() - 0.5) * 30, y: e.y, vx: (Math.random() - 0.5) * 240, vy: -Math.random() * 60, life: 0.4, l0: 0.4, r: 6 + Math.random() * 8, c: this.dustC() }); break;
      case 'jump': for (let i = 0; i < 5; i++) P.push({ t: 'dust', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 40, life: 0.35, l0: 0.35, r: 5 + Math.random() * 6, c: this.dustC() }); break;
      case 'jump2': this.fx.push({ t: 'ring2', x: e.x, y: e.y + 30, life: 0.25, l0: 0.25, r: 34, c: e.c }); break;
      case 'shock': this.fx.push({ t: 'shock', x: e.x, y: e.y, life: 0.4, l0: 0.4, r: 150, c: e.c }); for (let i = 0; i < 12; i++) P.push({ t: 'dust', x: e.x, y: 0, vx: (Math.random() - 0.5) * 600, vy: -Math.random() * 200, life: 0.5, l0: 0.5, r: 8 + Math.random() * 10, c: this.dustC() }); break;
      case 'dash': this.fx.push({ t: 'speed', x: e.x, y: e.y, d: e.d, life: 0.25, l0: 0.25, c: e.c }); break;
      case 'cast': this.fx.push({ t: 'circle', x: e.x, f: e.f, life: Math.max(0.35, e.t + 0.2), l0: Math.max(0.35, e.t + 0.2), c: e.c }); break;
      case 'aura': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.5, l0: 0.5, r: 160, c: e.c }); if (e.gold) { this.flash = 0.18; this.flashC = '#fff2a8'; } break;
      case 'poof': for (let i = 0; i < 10; i++) P.push({ t: 'smoke', x: e.x + (Math.random() - 0.5) * 40, y: e.y + (Math.random() - 0.5) * 60, vx: (Math.random() - 0.5) * 120, vy: -30 - Math.random() * 60, life: 0.5, l0: 0.6, r: 14 + Math.random() * 12, c: '#e8e4f0' }); break;
      case 'after': this.fx.push({ t: 'after', x: e.x, y: e.y, f: e.f, face: e.face, life: 0.3, l0: 0.3, c: e.c }); break;
      case 'spike': this.fx.push({ t: 'spike', x: e.x, life: 0.7, l0: 0.7, c: e.c }); for (let i = 0; i < 4; i++) P.push({ t: 'spark', x: e.x, y: -20, vx: (Math.random() - 0.5) * 300, vy: -200 - Math.random() * 300, life: 0.3, l0: 0.3, c: '#e8f8ff' }); break;
      case 'bolt': this.fx.push({ t: 'bolt', x: e.x, life: 0.3, l0: 0.3, c: e.c || '#f2e14e', seed: Math.random() * 1000 }); this.flash = Math.max(this.flash, 0.08); this.flashC = '#fffbe0'; this.bolt = 0.15; break;
      case 'hand': this.fx.push({ t: 'hand', x: e.x, life: 0.9, l0: 0.9, c: e.c }); break;
      case 'coffin': this.fx.push({ t: 'coffin', x: e.x, life: 2.2, l0: 2.2, c: e.c, w: e.w }); break;
      case 'sand': this.fx.push({ t: 'sand', x: e.x, life: 1.4, l0: 1.4, c: e.c }); break;
      case 'blackfire': this.fx.push({ t: 'blackfire', x: e.x, life: 1.2, l0: 1.2, c: e.c }); break;
      case 'crush': this.fx.push({ t: 'ring', x: e.x, y: -70, life: 0.3, l0: 0.3, r: 80, c: e.c }); break;
      case 'wave': this.fx.push({ t: 'wave', x: e.x, y: e.y, r: e.r, kind: e.kind, life: 0.55, l0: 0.55, c: e.c }); if (e.kind === 'flash') { this.flash = 0.35; this.flashC = '#fffbe0'; } if (e.kind === 'quake') for (let i = 0; i < 24; i++) P.push({ t: 'rock', x: e.x + (Math.random() - 0.5) * e.r * 2, y: 0, vx: (Math.random() - 0.5) * 100, vy: -200 - Math.random() * 400, g: 1400, life: 0.8, l0: 0.8, r: 4 + Math.random() * 5, c: '#8a6a4a' }); break;
      case 'slashfx': this.fx.push({ t: 'slash', x: e.x, y: e.y, life: e.big ? 0.3 : 0.18, l0: e.big ? 0.3 : 0.18, a: (Math.random() - 0.5) * 1.4, c: e.c, s: e.big ? 2.4 : 1.6 }); break;
      case 'log': this.fx.push({ t: 'log', x: e.x, y: e.y, life: 1, l0: 1, c: e.c }); break;
      case 'rise': this.fx.push({ t: 'ring2', x: e.x, y: -10, life: 0.3, l0: 0.3, r: 60, c: e.c }); for (let i = 0; i < 10; i++) P.push({ t: 'rock', x: e.x + (Math.random() - 0.5) * 50, y: 0, vx: (Math.random() - 0.5) * 200, vy: -200 - Math.random() * 300, g: 1400, life: 0.6, l0: 0.6, r: 4 + Math.random() * 4, c: '#8a6a4a' }); break;
      case 'crumble': for (let i = 0; i < 14; i++) P.push({ t: 'rock', x: e.x + (Math.random() - 0.5) * 40, y: -Math.random() * 180, vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 200, g: 1400, life: 0.7, l0: 0.7, r: 5 + Math.random() * 6, c: '#8a6a4a' }); break;
      case 'geyser': this.fx.push({ t: 'geyser', x: e.x, life: 0.7, l0: 0.7, c: '#ff7a3a' }); break;
      case 'zap': this.fx.push({ t: 'zap', pts: e.pts, life: 0.14, l0: 0.14, c: e.c, seed: Math.random() * 100 }); break;
      case 'muzzle': this.fx.push({ t: 'muzzle', x: e.x, y: e.y, d: e.d, life: e.p === 'flame' ? 0.03 : 0.07, l0: 0.07, p: e.p, rot: Math.random() }); if (e.p === 'bullet' || e.p === 'pellet' || e.p === 'rail') { P.push({ t: 'shell', x: e.x - e.d * 14, y: e.y, vx: -e.d * (80 + Math.random() * 80), vy: -200 - Math.random() * 100, g: 1600, life: 0.6, l0: 0.6, r: 2, c: '#e8c66a' }); if (this.quality) for (let i = 0; i < 2; i++) P.push({ t: 'smoke', x: e.x + e.d * (6 + i * 8), y: e.y, vx: e.d * (30 + Math.random() * 40), vy: -30 - Math.random() * 30, g: 0, life: 0.5, l0: 0.5, r: 5 + i * 2, c: '#c8c0c8' }); } break;
      case 'pop': for (let i = 0; i < 5; i++) P.push({ t: 'spark', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 300, vy: (Math.random() - 0.5) * 300, life: 0.15, l0: 0.15, c: e.c || '#fff' }); break;
      case 'clink': for (let i = 0; i < 3; i++) P.push({ t: 'spark', x: e.x, y: -10, vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 200, life: 0.2, l0: 0.2, c: '#fff' }); break;
      case 'ward': this.fx.push({ t: 'hex', x: e.x, y: e.y, life: 0.25, l0: 0.25, c: e.c }); break;
      case 'armor': this.fx.push({ t: 'ring2', x: e.x, y: e.y, life: 0.15, l0: 0.15, r: 40, c: '#ffb04a' }); break;
      case 'die': if (e.main || e.boss) { this.flash = 0.1; this.flashC = '#fff'; } break;
      case 'ko': this.koT = 2.4; break;
    }
  }
  dustC() { const id = this.mapId; return id === 'snow' ? '#ffffff' : id === 'volcano' ? '#5a3a3a' : id === 'void' ? '#8a7ad8' : id === 'sakura' ? '#e8c0d0' : '#c8b8a8'; }

  toWorld(sx, sy) { const v = this.view; return v ? [(sx - v.cx) / v.z + v.x, (sy - v.gy) / v.z + v.y] : [0, 0]; }
  // ---------- vẽ toàn cảnh ----------
  draw(ctx, b, vw, vh, dt, opt) {
    this.time += dt; const T = this.time, c = this.cam, m = this.map || MAP.temple;
    const sh = this.shake > 0.2 ? this.shake : 0; this.shake *= Math.pow(0.0008, dt);
    const shx = sh ? (Math.random() - 0.5) * sh * 1.6 : 0, shy = sh ? (Math.random() - 0.5) * sh * 1.6 : 0;
    const z = c.z, gy = vh > vw ? vh * 0.62 : vh * 0.86, cx = vw / 2;
    const WX = (x) => (x - c.x) * z + cx + shx, WY = (y) => gy + (y - c.y) * z + shy;
    this.view = { z, gy, cx, x: c.x, y: c.y };
    // trời
    const g = ctx.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, m.sky[0]); g.addColorStop(0.65, m.sky[1]); g.addColorStop(1, m.sky[2]); ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
    if (this.bolt > 0) { this.bolt -= dt; ctx.fillStyle = 'rgba(230,235,255,' + this.bolt * 3 + ')'; ctx.fillRect(0, 0, vw, vh); }
    if (m.hz === 'storm' && Math.random() < dt * 0.25) this.bolt = 0.12;
    // lớp nền
    if (this.layers) {
      const par = [0.12, 0.4], zl = [1 + (z - 1) * 0.25, 1 + (z - 1) * 0.55];
      for (let i = 0; i < 2; i++) { const L = this.layers[i], s = zl[i], w = TW * s, h = LH * s, base = gy + (-c.y * z * (i ? 0.5 : 0.2)) + shy * 0.5;
        let ox = (-(c.x * z * par[i]) % w + w) % w - w; for (let x = ox; x < vw; x += w) ctx.drawImage(L, x, base - h, w + 1, h); }
    }
    // sương mù chân trời
    const fg = ctx.createLinearGradient(0, gy - 140 * z, 0, gy); fg.addColorStop(0, rgba(m.fog, 0)); fg.addColorStop(1, rgba(m.fog, 0.35)); ctx.fillStyle = fg; ctx.fillRect(0, gy - 140 * z, vw, 140 * z);
    // mặt đất
    this.drawGround(ctx, b, vw, vh, WX, WY, z, gy + shy);
    // bệ
    for (const [px, py, pw] of b.plats) this.drawPlat(ctx, WX(px - pw / 2), WY(py), pw * z, z);
    // vạch cảnh báo
    for (const mk of b.marks) this.drawMark(ctx, mk, WX, WY, z);
    // tường đất
    for (const w of b.walls) this.drawWall(ctx, w, WX, WY, z);
    if (opt && opt.under) opt.under(ctx, WX, WY, z);
    // bóng đổ
    if (!this.shSpr) { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(64, 16, 2, 64, 16, 64); g.addColorStop(0, 'rgba(6,2,12,0.62)'); g.addColorStop(0.35, 'rgba(6,2,12,0.42)'); g.addColorStop(1, 'rgba(6,2,12,0)'); x.setTransform(1, 0, 0, 0.25, 0, 12); x.fillStyle = g; x.fillRect(0, -48, 128, 128); this.shSpr = c; }
    for (const f of b.f) { if (f.dead && f.deadT > 2.5 && !f.main) continue; const hgt = Math.max(0, -(f.ry != null ? f.ry : f.y)), s = Math.max(0.3, 1 - hgt / 500), w = 46 * f.sc * z * s * (f.beast === 'golem' ? 1.4 : 1) * (f.st === 'down' ? 1.5 : 1), h = 11 * z * s; ctx.globalAlpha = Math.min(1, 0.5 + s * 0.5); ctx.drawImage(this.shSpr, WX(f.rx != null ? f.rx : f.x) - w, WY(0) + 2 - h, w * 2, h * 2); }
    ctx.globalAlpha = 1;
    // hiệu ứng nền (vòng phép dưới chân…)
    this.drawFx(ctx, b, WX, WY, z, dt, 0);
    // đấu sĩ
    const order = b.f.slice().sort((a, c2) => (a.main ? 1 : 0) - (c2.main ? 1 : 0));
    this._b = b; for (const f of order) this.drawFighter(ctx, f, WX, WY, z, dt, opt);
    // dấu mục tiêu đang khoá
    if (opt && opt.lt && !opt.lt.dead) { const f = opt.lt, x = WX(f.rx != null ? f.rx : f.x), yb = WY(f.ry != null ? f.ry : f.y), top = yb - ((f.hh || 150) * f.sc + 34) * z - Math.abs(Math.sin(T * 5)) * 6 * z, k = Math.max(0.7, z);
      ctx.save(); ctx.strokeStyle = 'rgba(255,214,90,0.85)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, yb + 2, 38 * f.sc * z, 9 * z, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffd65a'; ctx.strokeStyle = 'rgba(60,30,0,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, top + 12 * k); ctx.lineTo(x - 9 * k, top); ctx.lineTo(x + 9 * k, top); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    // đạn/chiêu
    for (const p of b.p) this.drawProj(ctx, p, WX, WY, z, T);
    this.drawFx(ctx, b, WX, WY, z, dt, 1);
    this.drawParts(ctx, WX, WY, z, dt);
    this.drawAmbient(ctx, vw, vh, dt, gy);
    if (this.fore && this.quality) { const F = this.fore, k = 1.35, h = Math.min(vh * 0.2, 220 * z * 0.9), w = h * 1800 / 220, base = vh + 6; let ox = (-(c.x * z * k + shx * 1.4) % w + w) % w - w; ctx.globalAlpha = 0.92; for (let x = ox; x < vw; x += w) ctx.drawImage(F, x, base - h, w + 1, h); ctx.globalAlpha = 1; }
    this.drawNums(ctx, WX, WY, z, dt, opt);
    if (opt && opt.over) opt.over(ctx, WX, WY, z);
    if (this.flash > 0) { ctx.fillStyle = rgba(this.flashC, Math.min(0.6, this.flash * 4)); ctx.fillRect(0, 0, vw, vh); this.flash -= dt; }
    // viền tối nhẹ
    if (this.quality) { // ảnh viền tối vẽ sẵn ở độ phân giải thấp rồi phóng to: rẻ hơn tô gradient toàn màn hình mỗi khung
      const k = vw / vh; if (!this.vig || this.vigK !== k) { const h = 90, w = Math.round(h * k), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), g = x.createRadialGradient(w / 2, h * 0.55, h * 0.45, w / 2, h * 0.55, h * 1.05); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,6,24,0.38)'); x.fillStyle = g; x.fillRect(0, 0, w, h); this.vig = c; this.vigK = k; }
      ctx.drawImage(this.vig, 0, 0, vw, vh); }
  }
  drawGround(ctx, b, vw, vh, WX, WY, z, gy) {
    const m = this.map, id = this.mapId, gg = ctx.createLinearGradient(0, gy, 0, vh); gg.addColorStop(0, shade(m.ground, 0.12)); gg.addColorStop(0.25, m.ground); gg.addColorStop(1, shade(m.ground, -0.45)); ctx.fillStyle = gg; ctx.fillRect(0, gy, vw, vh - gy);
    const sh2 = ctx.createLinearGradient(0, gy, 0, gy + 46 * z); sh2.addColorStop(0, rgba(m.fog, 0.32)); sh2.addColorStop(1, rgba(m.fog, 0)); ctx.fillStyle = sh2; ctx.fillRect(0, gy, vw, 46 * z);
    const top = id === 'snow' ? '#ffffff' : id === 'volcano' ? '#4a1e1a' : id === 'bamboo' ? '#4f7a4a' : id === 'sakura' ? '#8a5a6a' : id === 'void' ? '#5a3fb0' : id === 'roof' ? '#3a3460' : id === 'storm' ? '#353a54' : '#6a4a5a';
    ctx.fillStyle = top; ctx.fillRect(0, gy - 2, vw, Math.max(5, 9 * z));
    // hoa văn nền chạy theo camera
    const step = (id === 'roof' ? 60 : id === 'temple' ? 90 : 120) * z, x0 = ((WX(0) % step) + step) % step - step;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let x = x0; x < vw; x += step) { if (id === 'roof') { ctx.moveTo(x, gy + 8 * z); ctx.lineTo(x - 30 * z, vh); } else if (id === 'temple') { ctx.moveTo(x, gy + 8 * z); ctx.lineTo(x, gy + 40 * z); ctx.moveTo(x + step / 2, gy + 40 * z); ctx.lineTo(x + step / 2, vh); } else { ctx.moveTo(x, gy + 14 * z); ctx.lineTo(x + 26 * z, gy + 14 * z); } }
    ctx.stroke(); if (id === 'temple') { ctx.beginPath(); ctx.moveTo(0, gy + 40 * z); ctx.lineTo(vw, gy + 40 * z); ctx.stroke(); }
    if (id === 'volcano') { ctx.globalCompositeOperation = 'lighter'; const pulse = 0.5 + Math.sin(this.time * 2) * 0.2; ctx.strokeStyle = 'rgba(255,110,40,' + pulse + ')'; ctx.lineWidth = 3 * z; ctx.beginPath(); for (let x = x0; x < vw; x += step) { ctx.moveTo(x + 10 * z, gy + 12 * z); ctx.lineTo(x + 40 * z, gy + 30 * z); ctx.lineTo(x + 30 * z, gy + 60 * z); } ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    if (id === 'void') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(160,120,255,0.25)'; for (let x = x0; x < vw; x += step) ctx.fillRect(x, gy + 4 * z, 30 * z, 2); ctx.globalCompositeOperation = 'source-over'; }
    if (id === 'snow') { ctx.fillStyle = 'rgba(160,200,255,0.35)'; ctx.fillRect(0, gy + 7 * z, vw, 3 * z); }
    // mép bản đồ
    const L = WX(-b.W), Rr = WX(b.W); ctx.fillStyle = 'rgba(10,6,24,0.55)'; if (L > 0) ctx.fillRect(0, 0, L, vh); if (Rr < vw) ctx.fillRect(Rr, 0, vw - Rr, vh);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); if (L > 0) { ctx.moveTo(L, 0); ctx.lineTo(L, vh); } if (Rr < vw) { ctx.moveTo(Rr, 0); ctx.lineTo(Rr, vh); } ctx.stroke();
  }
  drawPlat(ctx, x, y, w, z) {
    const id = this.mapId, h = 16 * z; const col = id === 'snow' ? '#dfe9f8' : id === 'volcano' ? '#3a1a1a' : id === 'void' ? '#3a2a7a' : id === 'roof' ? '#2c2650' : id === 'bamboo' ? '#7a5a34' : '#5a3a3a';
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 6 * z, y + h, w - 12 * z, 8 * z);
    ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x + 2, y + 2, w - 4, 3 * z);
    if (id === 'bamboo') { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); for (let i = 1; i < 6; i++) { ctx.moveTo(x + w * i / 6, y); ctx.lineTo(x + w * i / 6, y + h); } ctx.stroke(); }
    if (id === 'void') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(180,140,255,0.4)'; ctx.fillRect(x, y + h - 3 * z, w, 3 * z); ctx.globalCompositeOperation = 'source-over'; }
  }
  drawMark(ctx, mk, WX, WY, z) {
    const a = Math.max(0, Math.min(1, 1 - mk.t / 1.2)), x = WX(mk.x), y = WY(0), w = (mk.w || 80) * z;
    const c = mk.k === 'lava' ? '#ff7a3a' : mk.k === 'storm' || mk.k === 'bolt' ? '#f2e14e' : mk.c || '#ff5a6a';
    ctx.fillStyle = rgba(c, 0.12 + a * 0.25); ctx.beginPath(); ctx.ellipse(x, y, w / 2, 10 * z, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(c, 0.5 + a * 0.5); ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -this.time * 30; ctx.stroke(); ctx.setLineDash([]);
    if (mk.k === 'bolt' || mk.k === 'storm' || mk.k === 'meteor') { ctx.fillStyle = rgba(c, 0.06 + a * 0.1); ctx.fillRect(x - w / 2, 0, w, y); }
  }
  drawWall(ctx, w, WX, WY, z) {
    const x = WX(w.x), y = WY(0), h = w.h * z * Math.min(1, (5 - w.t) * 6 + 0.1), ww = 40 * z;
    ctx.fillStyle = '#8a6a44'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x - ww / 2, y); ctx.lineTo(x - ww / 2 + 4 * z, y - h); ctx.lineTo(x + ww / 2 - 4 * z, y - h - 6 * z); ctx.lineTo(x + ww / 2, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 1; i < 5; i++) { ctx.moveTo(x - ww / 2 + 2, y - h * i / 5); ctx.lineTo(x + ww / 2 - 2, y - h * i / 5 + 4); } ctx.stroke();
    const dmg = 1 - w.hp / w.max; if (dmg > 0.3) { ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(x - 6 * z, y - h * 0.7); ctx.lineTo(x + 2 * z, y - h * 0.5); ctx.lineTo(x - 4 * z, y - h * 0.3); ctx.stroke(); }
  }
  drawFighter(ctx, f, WX, WY, z, dt, opt) {
    const v = visOf(this.vis, f); if (f.dead && f.deadT > 2.5 && !f.main) return;
    if (!f.beast) { stepPose(f, v, dt);
      const b = this._b;
      if (ragWanted(f)) { if (!v.rag || v.rag.blend > 0) ragStart(f, v, b ? b.grav : 1); ragStep(f, v, dt, b && b.W); }
      else if (v.rag) { v.rag.blend += dt / 0.3; ragStep(f, v, dt, b && b.W); if (v.rag.blend >= 1) v.rag = null; } }
    v.flash -= dt;
    const x = WX(f.rx != null ? f.rx : f.x), y = WY(f.ry != null ? f.ry : f.y), s = f.sc * z * (f.fx.titan ? 1.12 : 1);
    // hào quang
    if (f.fx.aura || f.fx.gold || f.fx.titan || f.fx.rage) this.drawAura(ctx, f, x, y, s);
    // vệt chém
    if (v.trail.length > 2 && !f.beast) this.drawTrail(ctx, v, WX, WY, f);
    // quay người: lật dần qua ~0.13 s thay vì lật tức thì
    if (v.face == null) v.face = f.face;
    if (v.face !== f.face) { v.face = f.face; v.turn = v.rag || f.dead ? 0 : TURN_T; }
    // quay người: người thật xoay quanh trục dọc (tay chân trước/sau tách theo chiều sâu), không lật như tờ giấy
    let fx = f.face, th = 0; if (v.turn > 0) { v.turn -= dt; const u = 1 - Math.max(0, v.turn) / TURN_T; th = Math.PI * (u * u * (3 - 2 * u)); fx = -f.face; }
    if (v.tw != null) th += Math.PI * 2 * v.tw;
    v.yaw = null; if (th) { const c = Math.cos(th), sn = Math.sin(th); if (c < 0) fx = -fx;
      if (f.beast) fx *= Math.max(0.3, Math.abs(c)); else v.yaw = [Math.abs(c), c >= 0 ? sn : -sn]; }
    ctx.save(); ctx.translate(x + (v.lunge || 0) * s * f.face, y - (v.hop || 0) * s); ctx.scale(s * fx, s);
    if (f.clone) ctx.globalAlpha = 0.72; if (f.inv > 0 && f.st === 'dodge') ctx.globalAlpha = 0.6;
    if (f.fx.slow) ctx.filter = 'none';
    let tip = null;
    if (f.beast) drawBeast(ctx, f, v, this.time, { flash: v.flash > 0 });
    else tip = drawHuman(ctx, f, v, this.time, { flash: v.flash > 0, rim: this.map && this.map.fog });
    ctx.restore(); ctx.globalAlpha = 1;
    // lưu vệt chém đầu vũ khí (toạ độ thế giới)
    const atk = f.st === 'atk' && f.mv && !f.mv.dive && f.t > f.mv.a0 * 0.6 && f.t < f.mv.a1 + 0.06;
    if (tip && atk && f.w.kind !== 'gun') { const sx = fx * s, k = 1 / z, hy = -(v.hop || 0) * s * k; v.trail.push([f.x + (tip[0] * sx) * k + (v.lunge || 0) * f.sc * f.face, f.y + hy + tip[1] * s * k, f.x + (tip[2] * sx) * k + (v.lunge || 0) * f.sc * f.face, f.y + hy + tip[3] * s * k, 0.2]); if (v.trail.length > 16) v.trail.shift(); }
    for (const t of v.trail) t[4] -= dt; while (v.trail.length && v.trail[0][4] <= 0) v.trail.shift();
    // trạng thái
    if (f.fx.shield) { ctx.strokeStyle = rgba('#7affc8', 0.5 + Math.sin(this.time * 8) * 0.2); ctx.lineWidth = 2.5; ctx.fillStyle = 'rgba(122,255,200,0.08)'; ctx.beginPath(); ctx.ellipse(x, y - f.hh * 0.55 * s, 46 * s, f.hh * 0.62 * s, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    if (f.fx.burn && Math.random() < dt * 30) this.parts.push({ t: 'ember', x: f.x + (Math.random() - 0.5) * 30, y: f.y - Math.random() * f.hh * f.sc, vx: 0, vy: -120, g: 0, life: 0.5, l0: 0.5, c: f.fx.burnDps > 20 ? '#4a2a6a' : '#ff7a3a', r: 3 + Math.random() * 3 });
    if (f.fx.heal && Math.random() < dt * 14) this.parts.push({ t: 'plus', x: f.x + (Math.random() - 0.5) * 40, y: f.y - Math.random() * 120, vx: 0, vy: -70, g: 0, life: 0.7, l0: 0.7, c: '#7cf29a', r: 4 });
    if (f.fx.root) { ctx.strokeStyle = '#8a5ad8'; ctx.lineWidth = 3 * z; ctx.beginPath(); ctx.ellipse(x, y - 8 * z, 24 * z, 7 * z, 0, 0, TAU); ctx.stroke(); }
    if (f.fx.slow) { ctx.fillStyle = 'rgba(160,220,255,0.25)'; ctx.beginPath(); ctx.ellipse(x, y - f.hh * 0.5 * s, 26 * s, f.hh * 0.55 * s, 0, 0, TAU); ctx.fill(); }
    if (f.fx.sub) { ctx.font = 'bold ' + (16 * z | 0) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText('🪵', x, y - (f.hh + 24) * s); }
    // thanh máu nhỏ trên đầu (quái, đồng đội, máy phụ)
    if (opt && opt.bars && !f.dead && (f.beast || !f.main || opt.bars === 'all') && f.hp < f.maxHp) { const bw = 50 * z, bx = x - bw / 2, by = y - (f.hh * f.sc + 18) * z; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6); ctx.fillStyle = f.team === 0 ? '#7cf29a' : '#ff5a6a'; ctx.fillRect(bx, by, bw * f.hp / f.maxHp, 4); }
    if (opt && opt.names && f.lvTag && !f.dead) { ctx.font = '600 ' + Math.max(10, 12 * z | 0) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = f.boss ? '#ffd34e' : '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3; const ty = y - (f.hh * f.sc + 26) * z; ctx.strokeText(f.lvTag, x, ty); ctx.fillText(f.lvTag, x, ty); }
  }
  drawAura(ctx, f, x, y, s) {
    const T = this.time, gold = f.fx.gold, titan = f.fx.titan, c = gold ? '#ffd34e' : titan ? '#b48aff' : '#ff4a5a';
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (titan) { ctx.fillStyle = 'rgba(180,138,255,0.16)'; ctx.beginPath(); ctx.ellipse(x, y - 110 * s, 80 * s, 130 * s, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(200,170,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + f.face * 10 * s, y - 210 * s, 22 * s, 0, TAU); ctx.moveTo(x - 60 * s, y - 170 * s); ctx.lineTo(x + 60 * s, y - 170 * s); ctx.stroke(); }
    const n = 9; ctx.fillStyle = rgba(c, gold ? 0.32 : 0.24);
    ctx.beginPath(); for (let i = 0; i <= n; i++) { const u = i / n, ang = Math.PI * (0.15 + u * 0.7), fl = 1 + Math.sin(T * 14 + i * 2.3) * 0.18; const r = (gold ? 74 : 62) * s * fl; const px = x + Math.cos(ang + Math.PI) * 44 * s * (u < 0.5 ? 1 : -1) * Math.abs(Math.cos(ang)) * 1.6, py = y - 70 * s - Math.sin(ang) * r; if (i === 0) ctx.moveTo(x - 40 * s, y); ctx.lineTo(px + (u - 0.5) * 30 * s, py - (i % 2) * 22 * s); } ctx.lineTo(x + 40 * s, y); ctx.closePath(); ctx.fill();
    if (Math.random() < 0.5) this.parts.push({ t: 'ember', x: f.x + (Math.random() - 0.5) * 50, y: f.y - Math.random() * 120, vx: 0, vy: -260, g: 0, life: 0.35, l0: 0.35, c, r: 2.5 });
    ctx.restore();
  }
  drawTrail(ctx, v, WX, WY, f) {
    // vệt chém hình lưỡi liềm (nội suy Catmull-Rom cho mượt): đuôi mờ, mép trước sắc và sáng
    const t = v.trail, n = t.length, d = f.w.draw || {}; if (n < 2) return;
    const c = d.t === 'saber' ? d.c : f.fx.gold ? '#ffd34e' : f.fx.rage ? '#ff6a5a' : d.glow || '#d8e4ff';
    const O = this._tO || (this._tO = []), I = this._tI || (this._tI = []), A = this._tA || (this._tA = []); O.length = I.length = A.length = 0;
    const cr = (p0, p1, p2, p3, u) => { const u2 = u * u, u3 = u2 * u; return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3); };
    for (let i = 0; i < n - 1; i++) { const a = t[Math.max(0, i - 1)], b2 = t[i], c2 = t[i + 1], e = t[Math.min(n - 1, i + 2)];
      for (let s = 0; s < 4; s++) { const u = s / 4; O.push(WX(cr(a[0], b2[0], c2[0], e[0], u)), WY(cr(a[1], b2[1], c2[1], e[1], u))); I.push(WX(cr(a[2], b2[2], c2[2], e[2], u)), WY(cr(a[3], b2[3], c2[3], e[3], u))); A.push(b2[4] + (c2[4] - b2[4]) * u); } }
    const l = t[n - 1]; O.push(WX(l[0]), WY(l[1])); I.push(WX(l[2]), WY(l[3])); A.push(l[4]);
    const m = A.length; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < m; i++) { const k = Math.max(0, A[i] / 0.2), u = i / (m - 1), al = (0.04 + 0.4 * u * u) * k;
      ctx.fillStyle = rgba(c, al.toFixed(3)); ctx.beginPath(); ctx.moveTo(O[i * 2 - 2], O[i * 2 - 1]); ctx.lineTo(O[i * 2], O[i * 2 + 1]); ctx.lineTo(I[i * 2], I[i * 2 + 1]); ctx.lineTo(I[i * 2 - 2], I[i * 2 - 1]); ctx.closePath(); ctx.fill(); }
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; for (let i = Math.max(1, m - 18); i < m; i++) { const u = (i - (m - 18)) / 18, k = Math.max(0, A[i] / 0.2); ctx.globalAlpha = Math.max(0, Math.min(1, u)) * k; ctx.lineWidth = 0.6 + u * 2.6; ctx.beginPath(); ctx.moveTo(O[i * 2 - 2], O[i * 2 - 1]); ctx.lineTo(O[i * 2], O[i * 2 + 1]); ctx.stroke(); }
    ctx.restore();
  }
  drawProj(ctx, p, WX, WY, z, T) {
    const x = WX(p.x), y = WY(p.y), c = p.c || '#fff', k = p.k; ctx.save();
    const glow = (r, col, a) => { ctx.fillStyle = rgba(col, a); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
    switch (k) {
      case 'bullet': case 'pellet': { ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = k === 'pellet' ? 2.4 : 3; ctx.lineCap = 'round'; const vx = p.vx, vy = p.vy, L = Math.hypot(vx, vy) || 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx / L * 26 * z, y - vy / L * 26 * z); ctx.stroke(); ctx.strokeStyle = rgba('#ffb04a', 0.6); ctx.lineWidth = 1.2; ctx.stroke(); break; }
      case 'rail': { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(140,220,255,0.6)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sign(p.vx) * 160 * z, y); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); break; }
      case 'flame': { ctx.globalCompositeOperation = 'lighter'; const age = 1 - p.life / (p.life0 || 0.4), r = (8 + age * 26) * z; glow(r, age < 0.4 ? '#ffd34e' : '#ff5a2a', 0.5 * (1 - age)); glow(r * 0.5, '#fff6c8', 0.5 * (1 - age)); break; }
      case 'grenade': case 'bomb': { ctx.fillStyle = k === 'bomb' ? '#2a2a34' : '#4f6a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9 * z, 0, TAU); ctx.fill(); ctx.stroke(); if (k === 'bomb') { ctx.strokeStyle = '#d8b07a'; ctx.beginPath(); ctx.moveTo(x + 3 * z, y - 8 * z); ctx.quadraticCurveTo(x + 8 * z, y - 16 * z, x + 12 * z, y - 14 * z); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; glow((4 + Math.random() * 3) * z, '#ffd34e', 0.9); ctx.translate(12 * z, -14 * z); } break; }
      case 'rocket': { const d = Math.sign(p.vx) || 1; ctx.translate(x, y); ctx.scale(d, 1); ctx.fillStyle = '#6a7a5a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(18 * z, 0); ctx.lineTo(8 * z, -6 * z); ctx.lineTo(-14 * z, -6 * z); ctx.lineTo(-14 * z, 6 * z); ctx.lineTo(8 * z, 6 * z); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,170,60,0.8)'; ctx.beginPath(); ctx.moveTo(-14 * z, -5 * z); ctx.lineTo((-30 - Math.random() * 14) * z, 0); ctx.lineTo(-14 * z, 5 * z); ctx.fill(); if (Math.random() < 0.7) this.parts.push({ t: 'smoke', x: p.x - d * 20, y: p.y, vx: 0, vy: -20, life: 0.5, l0: 0.6, r: 8, c: '#8a8090' }); break; }
      case 'frost': { ctx.globalCompositeOperation = 'lighter'; glow(10 * z, '#9fe3ff', 0.5); ctx.fillStyle = '#fff'; ctx.translate(x, y); ctx.rotate(T * 8); ctx.fillRect(-5 * z, -1, 10 * z, 2); ctx.fillRect(-1, -5 * z, 2, 10 * z); break; }
      case 'plasma': { ctx.globalCompositeOperation = 'lighter'; glow(16 * z, '#b48aff', 0.35); glow(9 * z, '#d8c4ff', 0.7); glow(4 * z, '#ffffff', 1); ctx.strokeStyle = 'rgba(180,138,255,0.5)'; ctx.lineWidth = 6 * z; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sign(p.vx) * 40 * z, y); ctx.stroke(); break; }
      case 'arrow': case 'kunai': { const a = Math.atan2(p.vy, p.vx); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = OUT; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-28 * z, 0); ctx.lineTo(8 * z, 0); ctx.stroke(); ctx.strokeStyle = k === 'arrow' ? '#c8a070' : '#4a4560'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#dfe6f2'; ctx.beginPath(); ctx.moveTo(14 * z, 0); ctx.lineTo(4 * z, -4 * z); ctx.lineTo(4 * z, 4 * z); ctx.fill(); if (k === 'arrow') { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(-28 * z, 0); ctx.lineTo(-20 * z, -5 * z); ctx.lineTo(-16 * z, 0); ctx.lineTo(-20 * z, 5 * z); ctx.fill(); } break; }
      case 'star': case 'boomerang': { ctx.translate(x, y); ctx.rotate(T * 22); ctx.fillStyle = k === 'star' ? '#c9d0de' : '#c97a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); if (k === 'star') for (let i = 0; i < 8; i++) { const r = (i % 2 ? 4 : 12) * z, a = i * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } else { ctx.moveTo(-16 * z, -10 * z); ctx.quadraticCurveTo(0, 2 * z, 16 * z, -10 * z); ctx.lineTo(12 * z, -2 * z); ctx.quadraticCurveTo(0, 10 * z, -12 * z, -2 * z); } ctx.closePath(); ctx.fill(); ctx.stroke(); break; }
      case 'kiball': case 'disc': { ctx.globalCompositeOperation = 'lighter'; if (k === 'disc') { ctx.translate(x, y); ctx.scale(1, 0.4); ctx.strokeStyle = rgba(c, 0.9); ctx.lineWidth = 5 * z; ctx.beginPath(); ctx.arc(0, 0, p.r * z, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); } else { glow(p.r * 1.8 * z, c, 0.35); glow(p.r * z, c, 0.8); glow(p.r * 0.5 * z, '#fff', 1); } break; }
      case 'fireball': case 'flamefist': { ctx.globalCompositeOperation = 'lighter'; const r = p.r * z, d = Math.sign(p.vx) || 1; for (let i = 0; i < 5; i++) { ctx.fillStyle = rgba(i < 2 ? '#ff5a2a' : '#ffb04a', 0.35); ctx.beginPath(); ctx.arc(x - d * i * r * 0.5, y + Math.sin(T * 30 + i) * 3, r * (1 - i * 0.14), 0, TAU); ctx.fill(); } glow(r * 0.55, '#fff6c8', 0.9);
        if (k === 'flamefist') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(255,200,120,0.9)'; ctx.strokeStyle = '#7a2a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x + d * r * 0.3, y, r * 0.45, r * 0.38, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
        if (Math.random() < 0.6) this.parts.push({ t: 'ember', x: p.x, y: p.y, vx: -d * 60, vy: -60, g: 0, life: 0.4, l0: 0.4, c: '#ff8a3a', r: 3 }); break; }
      case 'orb': case 'raikiri': case 'kick': { ctx.globalCompositeOperation = 'lighter'; const r = p.r * z * (k === 'kick' ? 1.4 : 1);
        if (k === 'orb') { glow(r * 1.6, c, 0.25); glow(r, c, 0.55); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y, r * (0.4 + i * 0.25), T * 18 + i * 2, T * 18 + i * 2 + 2.4); ctx.stroke(); } glow(r * 0.35, '#fff', 1); }
        else if (k === 'raikiri') { glow(r * 1.6, c, 0.3); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x, y); let px = x, py = y; for (let j = 0; j < 4; j++) { px += (Math.random() - 0.5) * 20 * z - (p.face || 1) * 8 * z; py += (Math.random() - 0.5) * 22 * z; ctx.lineTo(px, py); } ctx.stroke(); } glow(r * 0.6, '#fff', 0.9); }
        else { ctx.strokeStyle = rgba(c, 0.6); ctx.lineWidth = 4; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x, y, r * (1 - i * 0.2), r * 0.5, 0, T * 20 + i, T * 20 + i + 4); ctx.stroke(); } }
        break; }
      case 'beam': case 'omega': { const L = p.len * z, w = p.w * z * (0.85 + Math.sin(T * 40) * 0.08), d = p.face || 1, fade = Math.min(1, p.life * 5); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(d, 1);
        ctx.fillStyle = rgba(c, 0.35 * fade); ctx.beginPath(); ctx.ellipse(0, 0, w * 0.9, w * 0.9, 0, 0, TAU); ctx.fill(); ctx.fillRect(0, -w * 0.6, L, w * 1.2);
        ctx.fillStyle = rgba(c, 0.7 * fade); ctx.fillRect(0, -w * 0.38, L, w * 0.76); ctx.fillStyle = rgba('#ffffff', 0.95 * fade); ctx.fillRect(0, -w * 0.16, L, w * 0.32); ctx.beginPath(); ctx.arc(L, 0, w * 0.5, 0, TAU); ctx.fill();
        for (let i = 0; i < 6; i++) { const px = ((T * 1600 + i * 260) % Math.max(1, L)); ctx.fillStyle = rgba('#ffffff', 0.5 * fade); ctx.fillRect(px, (Math.random() - 0.5) * w, 40 * z, 2); } break; }
      case 'fist': case 'gatling': { const d = p.face || 1, L = (p.len || 0) * z; ctx.translate(x, y); ctx.scale(d, 1);
        if (k === 'fist') { ctx.strokeStyle = OUT; ctx.lineWidth = 12 * z; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.stroke(); ctx.strokeStyle = '#f3d2b5'; ctx.lineWidth = 8.5 * z; ctx.stroke(); ctx.fillStyle = '#f3d2b5'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(L, 0, 22 * z, 19 * z, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(c, 0.6); ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(L - 40 * z - i * 30 * z, -24 * z + i * 18 * z); ctx.lineTo(L - 80 * z - i * 30 * z, -24 * z + i * 18 * z); ctx.stroke(); } }
        else { for (let i = 0; i < 10; i++) { const px = 30 * z + Math.random() * L, py = (Math.random() - 0.5) * 70 * z; ctx.strokeStyle = 'rgba(20,16,31,0.6)'; ctx.lineWidth = 7 * z; ctx.beginPath(); ctx.moveTo(0, py * 0.3); ctx.lineTo(px, py); ctx.stroke(); ctx.fillStyle = '#f6c08a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(px, py, 10 * z, 0, TAU); ctx.fill(); ctx.stroke(); } }
        break; }
      case 'dragon': case 'water': { const s = p.seg, col = p.tint ? c : k === 'water' ? '#5ab8ff' : '#ff7a3a', col2 = p.tint ? '#ffffff' : k === 'water' ? '#d8f2ff' : '#ffd34e'; if (s.length < 4) break; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 40 * z; ctx.beginPath(); ctx.moveTo(WX(s[0]), WY(s[1])); for (let i = 2; i < s.length; i += 2) ctx.lineTo(WX(s[i]), WY(s[i + 1])); ctx.stroke(); ctx.strokeStyle = rgba(col2, 0.7); ctx.lineWidth = 14 * z; ctx.stroke();
        ctx.globalCompositeOperation = 'source-over'; const d = Math.sign(p.vx) || 1; ctx.translate(x, y); ctx.scale(d, 1); ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-14 * z, -18 * z); ctx.lineTo(30 * z, -10 * z); ctx.lineTo(40 * z, 0); ctx.lineTo(26 * z, 6 * z); ctx.lineTo(34 * z, 16 * z); ctx.lineTo(-10 * z, 16 * z); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6 * z, -16 * z); ctx.lineTo(-24 * z, -34 * z); ctx.lineTo(4 * z, -18 * z); ctx.fillStyle = col2; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(14 * z, -6 * z, 3.4 * z, 0, TAU); ctx.fill(); break; }
      case 'tornado': case 'twister': { ctx.globalCompositeOperation = 'lighter'; const h = (p.h || 170) * z, w = (p.w || 70) * z; for (let i = 0; i < 9; i++) { const u = i / 8, yy = y + h / 2 - u * h, ww = w * (0.25 + u * 0.75) / 2; ctx.strokeStyle = rgba(c, 0.25 + u * 0.3); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x + Math.sin(T * 10 + i) * 8 * z, yy, ww, ww * 0.25, 0, T * 12 + i, T * 12 + i + 4.6); ctx.stroke(); }
        if (k === 'twister') { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = T * 16 + i * 2.1; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * w * 0.4, y + Math.sin(a * 0.7) * h * 0.3); ctx.lineTo(x + Math.cos(a) * w * 0.4 + 26 * z, y + Math.sin(a * 0.7) * h * 0.3 - 12 * z); ctx.stroke(); } } break; }
      case 'crescent': case 'antislash': { const d = Math.sign(p.vx) || 1, h = (p.h || 120) * z; ctx.translate(x, y); ctx.scale(d, 1); if (k === 'crescent') ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = k === 'antislash' ? 'rgba(20,16,31,0.92)' : rgba(c, 0.55); ctx.beginPath(); ctx.moveTo(-h * 0.1, -h / 2); ctx.quadraticCurveTo(h * 0.45, 0, -h * 0.1, h / 2); ctx.quadraticCurveTo(h * 0.18, 0, -h * 0.1, -h / 2); ctx.fill();
        ctx.strokeStyle = k === 'antislash' ? '#ff3a5a' : '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-h * 0.1, -h / 2); ctx.quadraticCurveTo(h * 0.45, 0, -h * 0.1, h / 2); ctx.stroke(); break; }
      case 'chain': { ctx.strokeStyle = '#3a2a5a'; ctx.lineWidth = 6 * z; ctx.setLineDash([8 * z, 4 * z]); const o = p.owner; ctx.beginPath(); ctx.moveTo(WX(o.x + o.face * 30), WY(o.y - 88)); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x + Math.sign(p.vx) * 14 * z, y); ctx.lineTo(x, y - 7 * z); ctx.lineTo(x, y + 7 * z); ctx.fill(); break; }
      case 'sword': { ctx.translate(x, y); ctx.fillStyle = '#dfe6f2'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-4 * z, -40 * z); ctx.lineTo(4 * z, -40 * z); ctx.lineTo(4 * z, 22 * z); ctx.lineTo(0, 34 * z); ctx.lineTo(-4 * z, 22 * z); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8c66a'; ctx.fillRect(-10 * z, -42 * z, 20 * z, 4 * z); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(200,220,255,0.3)'; ctx.fillRect(-3 * z, -100 * z, 6 * z, 60 * z); break; }
      case 'rock': { ctx.translate(x, y); ctx.rotate(T * 4); ctx.fillStyle = '#7a6a8a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = (22 + (i % 3) * 5) * z; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(180,138,255,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 32 * z, 0, TAU); ctx.fill(); break; }
      case 'meteor': case 'spirit': { const r = p.r * z, d = Math.sign(p.vx) || 1; ctx.globalCompositeOperation = 'lighter'; const tc = p.tint ? c : k === 'spirit' ? '#9fe3ff' : '#ff7a3a';
        ctx.fillStyle = rgba(tc, 0.25); ctx.beginPath(); ctx.moveTo(x - d * r * 0.6, y - r); ctx.lineTo(x - d * r * 6, y - r * 5); ctx.lineTo(x + d * r * 0.6, y + r); ctx.fill(); glow(r * 1.5, tc, 0.4);
        if (k === 'meteor') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#5a3a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.2); ctx.lineTo(x, y + r * 0.2); ctx.lineTo(x + r * 0.3, y - r * 0.5); ctx.stroke(); }
        else { glow(r, '#d8f6ff', 0.8); glow(r * 0.5, '#ffffff', 1); } break; }
      case 'well': { ctx.translate(x, y); const r = 70 * z * (1 + Math.sin(T * 10) * 0.05); ctx.fillStyle = 'rgba(10,6,24,0.85)'; ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { ctx.strokeStyle = rgba(c, 0.5 - i * 0.1); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r * (0.5 + i * 0.22), -T * 8 + i, -T * 8 + i + 3.6); ctx.stroke(); } break; }
      default: { ctx.globalCompositeOperation = 'lighter'; glow((p.r || 8) * z, c, 0.8); }
    }
    ctx.restore();
  }
  drawFx(ctx, b, WX, WY, z, dt, layer) {
    const L = this.fx; let w = 0;
    for (let i = 0; i < L.length; i++) { const e = L[i]; if (layer === 1) e.life -= dt; if (e.life <= 0) continue; L[w++] = e;
      const u = 1 - e.life / e.l0, bg = e.t === 'circle' || e.t === 'shock' || e.t === 'after' || e.t === 'spike' || e.t === 'hand' || e.t === 'coffin' || e.t === 'sand' || e.t === 'geyser' || e.t === 'log';
      if ((layer === 0) !== bg) continue;
      ctx.save();
      switch (e.t) {
        case 'ring': case 'ring2': ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(e.c, (1 - u) * 0.9); ctx.lineWidth = (e.t === 'ring2' ? 3 : 5) * (1 - u) + 1; ctx.beginPath(); ctx.arc(WX(e.x), WY(e.y), e.r * z * (0.3 + u * 0.9), 0, TAU); ctx.stroke(); break;
        case 'slash': { ctx.globalCompositeOperation = 'lighter'; ctx.translate(WX(e.x), WY(e.y)); ctx.rotate(e.a); const L2 = 120 * z * e.s * (0.6 + u * 0.4); ctx.fillStyle = rgba(e.c, 1 - u); ctx.beginPath(); ctx.moveTo(-L2, 0); ctx.quadraticCurveTo(0, -10 * z * (1 - u) * e.s, L2, 0); ctx.quadraticCurveTo(0, 6 * z * (1 - u), -L2, 0); ctx.fill(); break; }
        case 'shield': { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(e.c, 1 - u); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(WX(e.x), WY(e.y), 30 * z, -1.2, 1.2); ctx.stroke(); break; }
        case 'hex': { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(e.c, 1 - u); ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * TAU; ctx.lineTo(WX(e.x) + Math.cos(a) * 50 * z, WY(e.y) + Math.sin(a) * 60 * z); } ctx.stroke(); break; }
        case 'boom': { ctx.globalCompositeOperation = 'lighter'; const r = e.r * z * (0.4 + easeO(u) * 0.8); ctx.fillStyle = rgba('#fff6c8', (1 - u) * 0.8); ctx.beginPath(); ctx.arc(WX(e.x), WY(e.y), r * 0.6, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(e.c === '#fff' ? '#ff8a3a' : e.c, (1 - u) * 0.5); ctx.beginPath(); ctx.arc(WX(e.x), WY(e.y), r, 0, TAU); ctx.fill(); ctx.strokeStyle = rgba('#ffffff', (1 - u) * 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(WX(e.x), WY(e.y), r * 1.2, 0, TAU); ctx.stroke(); break; }
        case 'shock': { ctx.strokeStyle = rgba(e.c || '#fff', 1 - u); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(WX(e.x), WY(0), e.r * z * u, 14 * z * u, 0, Math.PI, TAU); ctx.stroke(); break; }
        case 'speed': { ctx.strokeStyle = rgba('#ffffff', (1 - u) * 0.7); ctx.lineWidth = 2; for (let k = 0; k < 5; k++) { const yy = WY(e.y) + (k - 2) * 14 * z, xx = WX(e.x) - e.d * k * 8 * z; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx - e.d * 60 * z * (1 - u), yy); ctx.stroke(); } break; }
        case 'circle': { const f = b.f.find((q) => q.id === e.f), x = WX(f ? f.x : e.x), y = WY(f ? f.y : 0), r = 70 * z * Math.min(1, u * 4); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(1, 0.28); ctx.rotate(this.time * 3);
          ctx.strokeStyle = rgba(e.c, 0.8 * (1 - u * 0.6)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, TAU); ctx.stroke(); ctx.beginPath(); for (let k = 0; k <= 6; k++) { const a = k * TAU / 6 * 2; ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); } ctx.stroke(); break; }
        case 'after': { const f = b.f.find((q) => q.id === e.f); if (!f || f.beast) break; ctx.globalAlpha = (1 - u) * 0.5; const v = visOf(this.vis, f); ctx.translate(WX(e.x), WY(e.y)); ctx.scale(f.sc * z * e.face, f.sc * z); drawHuman(ctx, f, v, this.time, { sil: e.c, noWeapon: true }); break; }
        case 'spike': { const h = Math.min(1, u * 6) * (1 - Math.max(0, u - 0.7) / 0.3) * 110 * z, x = WX(e.x), y = WY(0); ctx.fillStyle = '#cfefff'; ctx.strokeStyle = '#5a8ab0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 18 * z, y); ctx.lineTo(x - 4 * z, y - h); ctx.lineTo(x + 3 * z, y - h * 0.7); ctx.lineTo(x + 16 * z, y); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(x - 8 * z, y); ctx.lineTo(x - 4 * z, y - h); ctx.lineTo(x - 2 * z, y); ctx.fill(); break; }
        case 'bolt': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(0), r = srandF(e.seed + ((this.time * 30) | 0)); ctx.strokeStyle = rgba(e.c, 1 - u); ctx.lineWidth = 10 * (1 - u); ctx.beginPath(); let px = x, py = 0; ctx.moveTo(px, py); while (py < y) { py += 30; px = x + (r() - 0.5) * 40; ctx.lineTo(px, Math.min(py, y)); } ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,' + (1 - u) + ')'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = rgba(e.c, (1 - u) * 0.5); ctx.beginPath(); ctx.ellipse(x, y, 70 * z, 16 * z, 0, 0, TAU); ctx.fill(); break; }
        case 'hand': { const x = WX(e.x), y = WY(0), rise = Math.min(1, u * 5) * (1 - Math.max(0, u - 0.7) / 0.3), h = 150 * z * rise; ctx.fillStyle = '#9a7a54'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x - 30 * z, y); ctx.lineTo(x - 26 * z, y - h * 0.7); for (let k = 0; k < 4; k++) { const fx = x - 26 * z + k * 16 * z; ctx.lineTo(fx, y - h); ctx.lineTo(fx + 10 * z, y - h); ctx.lineTo(fx + 12 * z, y - h * 0.72); } ctx.lineTo(x + 34 * z, y - h * 0.55); ctx.lineTo(x + 30 * z, y); ctx.closePath(); ctx.fill(); ctx.stroke(); break; }
        case 'coffin': { const x = WX(e.x), y = WY(0), a = Math.min(1, u * 8) * (1 - Math.max(0, u - 0.85) / 0.15); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(190,235,255,0.55)'; ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 38 * z, y); ctx.lineTo(x - 44 * z, y - 120 * z); ctx.lineTo(x - 10 * z, y - 175 * z); ctx.lineTo(x + 30 * z, y - 160 * z); ctx.lineTo(x + 42 * z, y - 60 * z); ctx.lineTo(x + 34 * z, y); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(x - 20 * z, y - 140 * z); ctx.lineTo(x - 30 * z, y - 60 * z); ctx.stroke(); break; }
        case 'sand': { const x = WX(e.x), y = WY(0), a = Math.min(1, u * 5) * (1 - Math.max(0, u - 0.8) / 0.2); ctx.globalAlpha = a; for (let k = 0; k < 7; k++) { ctx.fillStyle = k % 2 ? '#e0c08a' : '#c9a46a'; ctx.beginPath(); ctx.ellipse(x + Math.sin(this.time * 6 + k) * 10 * z, y - k * 22 * z, (44 - k * 3) * z, 16 * z, 0, 0, TAU); ctx.fill(); } break; }
        case 'blackfire': { const x = WX(e.x), y = WY(0); for (let k = 0; k < 6; k++) { const fl = Math.sin(this.time * 20 + k * 2) * 8; ctx.fillStyle = k % 2 ? 'rgba(20,10,30,0.85)' : 'rgba(80,30,110,0.6)'; ctx.beginPath(); ctx.moveTo(x - 40 * z + k * 14 * z, y); ctx.quadraticCurveTo(x - 46 * z + k * 14 * z, y - 60 * z, x - 32 * z + k * 14 * z + fl, y - (110 + fl * 3) * z * (1 - u * 0.5)); ctx.quadraticCurveTo(x - 24 * z + k * 14 * z, y - 50 * z, x - 26 * z + k * 14 * z, y); ctx.fill(); } break; }
        case 'wave': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), r = e.r * z * easeO(u); if (e.kind === 'haki') { for (let k = 0; k < 3; k++) { ctx.strokeStyle = rgba(k % 2 ? '#1a0a1a' : e.c, (1 - u) * 0.8); ctx.globalCompositeOperation = k % 2 ? 'source-over' : 'lighter'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, r * (1 - k * 0.2), 0, TAU); ctx.stroke(); } }
          else if (e.kind === 'quake') { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba('#3a2a1a', 1 - u); ctx.lineWidth = 4; ctx.beginPath(); for (let k = -6; k <= 6; k++) { ctx.moveTo(x + k * r / 6, WY(0)); ctx.lineTo(x + k * r / 6 + 14 * z, WY(0) + 10 * z); } ctx.stroke(); }
          else { ctx.fillStyle = rgba(e.c, (1 - u) * 0.3); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = rgba('#ffffff', 1 - u); ctx.lineWidth = 4; ctx.stroke(); } break; }
        case 'log': { const x = WX(e.x), y = WY(e.y) - 50 * z + u * u * 50 * z; ctx.translate(x, y); ctx.rotate(u * 2); ctx.globalAlpha = 1 - Math.max(0, u - 0.7) / 0.3; ctx.fillStyle = '#a07444'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(-14 * z, -40 * z, 28 * z, 80 * z); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#d8b07a'; ctx.beginPath(); ctx.ellipse(0, -40 * z, 14 * z, 5 * z, 0, 0, TAU); ctx.fill(); ctx.stroke(); break; }
        case 'geyser': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(0), h = 300 * z * Math.min(1, u * 4) * (1 - u); ctx.fillStyle = 'rgba(255,120,40,0.7)'; ctx.fillRect(x - 24 * z, y - h, 48 * z, h); ctx.fillStyle = 'rgba(255,230,150,0.8)'; ctx.fillRect(x - 9 * z, y - h, 18 * z, h); break; }
        case 'zap': { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(e.c, 1 - u); ctx.lineWidth = 3; ctx.beginPath(); const P = e.pts; for (let k = 0; k < P.length - 1; k++) { const [x0, y0] = P[k], [x1, y1] = P[k + 1]; ctx.moveTo(WX(x0), WY(y0)); for (let j = 1; j <= 6; j++) { const t = j / 6; ctx.lineTo(WX(x0 + (x1 - x0) * t) + (j < 6 ? (Math.random() - 0.5) * 18 : 0), WY(y0 + (y1 - y0) * t) + (j < 6 ? (Math.random() - 0.5) * 18 : 0)); } } ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke(); break; }
        case 'impact': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), q = Math.max(0, e.life / e.l0), R = (26 + (1 - q) * 30) * z * e.s;
          ctx.fillStyle = 'rgba(255,250,235,' + (0.9 * q).toFixed(2) + ')'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = e.a + i * Math.PI / 4, r1 = i % 2 ? R * 0.45 : R, r0 = R * 0.09; ctx.moveTo(x + Math.cos(an - 0.12) * r0, y + Math.sin(an - 0.12) * r0); ctx.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); ctx.lineTo(x + Math.cos(an + 0.12) * r0, y + Math.sin(an + 0.12) * r0); } ctx.fill();
          ctx.fillStyle = 'rgba(255,220,160,' + (0.5 * q).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(x, y, R * 0.32, 0, TAU); ctx.fill(); break; }
        case 'muzzle': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), d = e.d, L = (22 + e.rot * 14) * z, q = Math.max(0, e.life / e.l0);
          ctx.fillStyle = 'rgba(255,170,60,' + (0.35 * q).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(x + d * 6 * z, y, 16 * z, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,225,140,0.95)'; ctx.beginPath(); ctx.moveTo(x, y - 5 * z); ctx.lineTo(x + d * L * 0.45, y - 9 * z * (0.6 + e.rot * 0.5)); ctx.lineTo(x + d * L * 0.55, y - 3 * z); ctx.lineTo(x + d * L, y); ctx.lineTo(x + d * L * 0.55, y + 3 * z); ctx.lineTo(x + d * L * 0.45, y + 9 * z * (1.1 - e.rot * 0.5)); ctx.lineTo(x, y + 5 * z); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x + d * 7 * z, y, 7 * z, 3.4 * z, 0, 0, TAU); ctx.fill(); break; }
      }
      ctx.restore();
    }
    if (layer === 1) L.length = w;
  }
  drawParts(ctx, WX, WY, z, dt) {
    const P = this.parts; let w = 0; if (P.length > 700) P.splice(0, P.length - 700);
    for (let i = 0; i < P.length; i++) { const p = P[i]; p.life -= dt; if (p.life <= 0) continue; P[w++] = p; p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t === 'dust') { p.vx *= 0.92; } if ((p.t === 'rock' || p.t === 'shell' || (p.t === 'spark' && p.g)) && p.y > 0) { p.y = 0; p.vy *= -0.3; p.vx *= 0.6; }
      const a = Math.max(0, p.life / p.l0), x = WX(p.x), y = WY(p.y);
      switch (p.t) {
        case 'spark': ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(p.c, a); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.03 * z, y - p.vy * 0.03 * z); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; break;
        case 'ember': ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(p.c, a); ctx.beginPath(); ctx.arc(x, y, p.r * z, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; break;
        case 'plus': ctx.fillStyle = rgba(p.c, a); ctx.fillRect(x - 4 * z, y - 1.2 * z, 8 * z, 2.4 * z); ctx.fillRect(x - 1.2 * z, y - 4 * z, 2.4 * z, 8 * z); break;
        case 'smoke': ctx.fillStyle = rgba(p.c, a * 0.5); ctx.beginPath(); ctx.arc(x, y, p.r * z * (1.6 - a * 0.6), 0, TAU); ctx.fill(); break;
        case 'dust': ctx.fillStyle = rgba(p.c, a * 0.55); ctx.beginPath(); ctx.arc(x, y, p.r * z * (1.5 - a * 0.5), 0, TAU); ctx.fill(); break;
        case 'rock': case 'shell': ctx.fillStyle = p.c; ctx.fillRect(x - p.r * z, y - p.r * z, p.r * 2 * z, p.r * 2 * z); break;
      }
    }
    P.length = w;
  }
  drawAmbient(ctx, vw, vh, dt, gy) {
    const id = this.mapId, A = this.amb, kind = id === 'snow' ? 'snow' : id === 'sakura' ? 'petal' : id === 'volcano' ? 'ember' : id === 'storm' ? 'rain' : id === 'bamboo' ? 'leaf' : id === 'void' ? 'mote' : id === 'temple' ? 'mote2' : null;
    if (!kind) return; const max = this.quality ? (kind === 'rain' ? 90 : 46) : 18;
    while (A.length < max) A.push({ x: Math.random() * vw, y: Math.random() * vh, s: 0.5 + Math.random(), ph: Math.random() * 6 });
    const T = this.time; ctx.save();
    for (const p of A) {
      if (kind === 'rain') { p.y += 900 * p.s * dt; p.x -= 200 * dt; } else if (kind === 'ember' || kind === 'mote') { p.y -= 40 * p.s * dt; p.x += Math.sin(T + p.ph) * 20 * dt; } else { p.y += 50 * p.s * dt; p.x += (Math.sin(T * 1.3 + p.ph) * 40 - 20) * dt; }
      if (p.y > vh + 10) { p.y = -10; p.x = Math.random() * vw; } if (p.y < -10) { p.y = vh + 10; p.x = Math.random() * vw; } if (p.x < -10) p.x = vw + 10; if (p.x > vw + 10) p.x = -10;
      switch (kind) {
        case 'snow': ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6 + p.s * 1.6, 0, TAU); ctx.fill(); break;
        case 'petal': ctx.fillStyle = 'rgba(255,180,210,0.9)'; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(T * 2 + p.ph); ctx.beginPath(); ctx.ellipse(0, 0, 4 * p.s + 2, 2.2, 0, 0, TAU); ctx.fill(); ctx.restore(); break;
        case 'leaf': ctx.fillStyle = 'rgba(120,180,90,0.8)'; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(T * 1.5 + p.ph); ctx.beginPath(); ctx.ellipse(0, 0, 5 * p.s + 2, 2, 0, 0, TAU); ctx.fill(); ctx.restore(); break;
        case 'ember': ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,140,60,' + (0.5 + Math.sin(T * 5 + p.ph) * 0.3) + ')'; ctx.fillRect(p.x, p.y, 2.5, 2.5); ctx.globalCompositeOperation = 'source-over'; break;
        case 'mote': case 'mote2': ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = kind === 'mote' ? 'rgba(190,160,255,' + (0.4 + Math.sin(T * 3 + p.ph) * 0.3) + ')' : 'rgba(255,220,170,' + (0.25 + Math.sin(T * 2 + p.ph) * 0.2) + ')'; ctx.fillRect(p.x, p.y, 2, 2); ctx.globalCompositeOperation = 'source-over'; break;
        case 'rain': ctx.strokeStyle = 'rgba(180,200,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 5, p.y - 18); ctx.stroke(); break;
      }
    }
    ctx.restore();
  }
  drawNums(ctx, WX, WY, z, dt, opt) {
    const N = this.nums; let w = 0; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const n of N) { n.life -= dt; if (n.life <= 0) continue; N[w++] = n; n.y -= 70 * dt; const a = Math.min(1, n.life * 3), s = n.big ? 26 : 18, pop = 1 + Math.max(0, n.life - 0.7) * 3;
      ctx.font = '900 ' + (s * pop * Math.max(0.75, z) | 0) + 'px system-ui, sans-serif'; ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(20,16,31,0.9)'; ctx.lineWidth = 4; ctx.strokeText(n.v, WX(n.x), WY(n.y)); ctx.fillStyle = n.c; ctx.fillText(n.v, WX(n.x), WY(n.y)); }
    N.length = w;
    const T2 = this.texts; w = 0; const en = opt && opt.en;
    for (const t of T2) { t.life -= dt; if (t.life <= 0) continue; T2[w++] = t; const a = Math.min(1, t.life * 3); ctx.globalAlpha = a; ctx.font = '900 ' + t.sz + 'px system-ui, sans-serif'; const x = t.screen ? ctx.canvas.width / (opt.scale || 1) / 2 : WX(t.x), y = t.screen ? 120 : WY(t.y) - (1.1 - t.life) * 30;
      ctx.strokeStyle = 'rgba(20,16,31,0.9)'; ctx.lineWidth = 5; const s = en && t.en ? t.en : t.s; ctx.strokeText(s, x, y); ctx.fillStyle = t.c; ctx.fillText(s, x, y); }
    T2.length = w; ctx.globalAlpha = 1;
  }
}
const easeO = (u) => 1 - (1 - u) * (1 - u) * (1 - u);
function srandF(seed) { let a = seed | 0; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; }
export { TW };
