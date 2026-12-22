// Cá Sấu Tức Giận – vẽ bằng canvas: cá sấu nhìn chính diện, bàn tay + găng, đồ ăn, cảnh nền, cầu gỗ.
import { HEAD_W, UP, DN, DROOP, rimUp, rimDn, KINDS } from './logic.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function shade(hex, k) { // k>0 sáng hơn, k<0 tối hơn
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (k > 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
export { rr };

// ---------- Cảnh nền (vẽ một lần vào canvas phụ) ----------
export const SCENES = [
  { sky: ['#8fd3ff', '#d7f2ff'], far: '#6fae7a', near: '#4f8f55', water: ['#3f9c8f', '#1f6a6a'], glint: 'rgba(255,255,255,.35)', fog: 'rgba(255,255,255,.12)', sun: '#fff6c8', dock: '#a8743f' },
  { sky: ['#ff9e6b', '#ffd59a'], far: '#a5674f', near: '#6f4a3d', water: ['#c77a5c', '#5a3a4a'], glint: 'rgba(255,230,170,.45)', fog: 'rgba(255,200,150,.14)', sun: '#fff0b0', dock: '#93603a' },
  { sky: ['#a8e6ff', '#e9fbff'], far: '#9ccfb9', near: '#d8d2c0', water: ['#47c1d6', '#1d7ea0'], glint: 'rgba(255,255,255,.5)', fog: 'rgba(255,255,255,.1)', sun: '#ffffff', dock: '#b88a54', zoo: true },
  { sky: ['#1d2a52', '#3c4a7a'], far: '#22324f', near: '#16243a', water: ['#22476a', '#0c1d33'], glint: 'rgba(190,220,255,.3)', fog: 'rgba(120,150,220,.12)', sun: '#f4f1d0', dock: '#6b4a32', night: true }
];
export function paintScene(ctx, W, H, zone, horizon, seed) {
  const S = SCENES[zone] || SCENES[0];
  let r = seed || 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const g = ctx.createLinearGradient(0, 0, 0, horizon); g.addColorStop(0, S.sky[0]); g.addColorStop(1, S.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizon + 2);
  // mặt trời / trăng
  const sx = W * 0.78, sy = horizon * 0.38, sr = Math.min(W, H) * 0.06;
  const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 4); sg.addColorStop(0, S.sun); sg.addColorStop(0.25, S.sun + '88'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, horizon);
  ctx.fillStyle = S.sun; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
  if (S.night) { for (let i = 0; i < 70; i++) { ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + rnd() * 0.6) + ')'; ctx.fillRect(rnd() * W, rnd() * horizon * 0.8, 1.5, 1.5); } ctx.fillStyle = S.sky[0]; ctx.beginPath(); ctx.arc(sx - sr * 0.4, sy - sr * 0.2, sr * 0.85, 0, TAU); ctx.fill(); }
  // đồi xa
  ctx.fillStyle = S.far; ctx.beginPath(); ctx.moveTo(0, horizon);
  for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, horizon - 18 - Math.sin(x * 0.011 + 1) * 14 - Math.sin(x * 0.031) * 6);
  ctx.lineTo(W, horizon); ctx.fill();
  if (S.zoo) { // hàng rào vườn thú + cây cọ chậu
    ctx.fillStyle = '#e9e2cf'; ctx.fillRect(0, horizon - 26, W, 26);
    ctx.fillStyle = '#c9bfa6'; for (let x = 0; x < W; x += 34) ctx.fillRect(x, horizon - 26, 4, 26);
    ctx.fillStyle = '#b5a888'; ctx.fillRect(0, horizon - 4, W, 4);
  }
  // cây ven bờ
  const trees = Math.ceil(W / 70);
  for (let i = 0; i < trees; i++) {
    const x = (i + rnd() * 0.6) * (W / trees), h = horizon * (0.25 + rnd() * 0.3), w = 30 + rnd() * 40;
    if (S.zoo) { ctx.fillStyle = '#8a6a44'; ctx.fillRect(x - 3, horizon - h * 0.8, 6, h * 0.8); ctx.fillStyle = S.near; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(x + Math.cos(k * 1.3) * w * 0.5, horizon - h * 0.8, w * 0.55, 8, k * 1.3, 0, TAU); ctx.fill(); } continue; }
    ctx.fillStyle = S.near; ctx.beginPath(); ctx.ellipse(x, horizon - h * 0.55, w, h * 0.55, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(S.near.length === 7 ? S.near : '#4f8f55', 0.12); ctx.beginPath(); ctx.ellipse(x - w * 0.3, horizon - h * 0.7, w * 0.5, h * 0.3, 0, 0, TAU); ctx.fill();
  }
  // nước
  const wg = ctx.createLinearGradient(0, horizon, 0, H); wg.addColorStop(0, S.water[0]); wg.addColorStop(1, S.water[1]);
  ctx.fillStyle = wg; ctx.fillRect(0, horizon, W, H - horizon);
  ctx.fillStyle = S.fog; ctx.fillRect(0, horizon, W, 10);
  // lau sậy hai bên
  for (let side = 0; side < 2; side++) for (let i = 0; i < 9; i++) {
    const x = side ? W - rnd() * W * 0.12 : rnd() * W * 0.12, h = 40 + rnd() * 70, y = horizon + 6 + rnd() * 20;
    ctx.strokeStyle = S.night ? '#1d3a3a' : '#4d7d3a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (side ? -8 : 8), y - h * 0.6, x + (side ? -4 : 4), y - h); ctx.stroke();
    if (rnd() < 0.5) { ctx.fillStyle = S.night ? '#3a2e2a' : '#7a4a2a'; ctx.beginPath(); ctx.ellipse(x + (side ? -4 : 4), y - h + 8, 3.5, 10, 0, 0, TAU); ctx.fill(); }
  }
  // lá súng
  for (let i = 0; i < 7; i++) {
    const x = rnd() * W, y = horizon + (H - horizon) * (0.1 + rnd() * 0.75), rx = 14 + rnd() * 14;
    ctx.fillStyle = S.night ? '#2b5a44' : '#5cae4a'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.4, 0, 0.25, TAU - 0.25); ctx.lineTo(x, y); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 1; ctx.stroke();
    if (rnd() < 0.35) { ctx.fillStyle = S.night ? '#d9b8e8' : '#ff9ec7'; ctx.beginPath(); ctx.arc(x + rx * 0.3, y - 3, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffe680'; ctx.beginPath(); ctx.arc(x + rx * 0.3, y - 3, 1.6, 0, TAU); ctx.fill(); }
  }
}
// gợn sóng động
export function waterFx(ctx, W, H, horizon, t, zone) {
  const S = SCENES[zone] || SCENES[0];
  ctx.strokeStyle = S.glint; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const y = horizon + 14 + ((i * 53.7) % (H - horizon)), x = ((i * 137.1 + t * (8 + (i % 3) * 4)) % (W + 80)) - 40, w = 16 + (i % 4) * 9;
    ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 1.3 + i);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w / 2, y - 2, x + w, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (S.night) for (let i = 0; i < 14; i++) { // đom đóm
    const x = (W * ((i * 0.137 + 0.05) % 1)) + Math.sin(t * 0.7 + i * 2) * 30, y = horizon * (0.5 + (i % 5) * 0.12) + Math.cos(t * 0.9 + i) * 20 + (i > 7 ? (H - horizon) * 0.3 : 0);
    const a = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2 + i * 1.7));
    const g = ctx.createRadialGradient(x, y, 0, x, y, 9); g.addColorStop(0, 'rgba(230,255,140,' + a + ')'); g.addColorStop(1, 'rgba(230,255,140,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 9, y - 9, 18, 18);
  }
}

// ---------- Cầu gỗ phía dưới ----------
// w20: cầu gỗ tĩnh → vẽ sẵn vào ảnh rời, mỗi khung chỉ 1 lần drawImage (trước: ~5 dải màu + hàng chục đường vân mỗi khung)
let dockC = null, dockK = '';
export function drawDock(ctx, x0, x1, top, H, zone) {
  const m = ctx.getTransform(), sc = Math.min(2, Math.max(1, Math.abs(m.a))), key = [x0, x1, top, H, zone, sc].join(',');
  if (dockK !== key) { dockK = key; dockC = dockC || document.createElement('canvas'); dockC.width = Math.ceil((x1 - x0) * sc); dockC.height = Math.ceil((H - top + 8) * sc); const g = dockC.getContext('2d'); g.setTransform(sc, 0, 0, sc, -x0 * sc, -(top - 8) * sc); g.clearRect(x0, top - 8, x1 - x0, H - top + 8); paintDock(g, x0, x1, top, H, zone); }
  ctx.drawImage(dockC, x0, top - 8, x1 - x0, H - top + 8);
}
function paintDock(ctx, x0, x1, top, H, zone) {
  const base = (SCENES[zone] || SCENES[0]).dock, w = x1 - x0;
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(x0, top - 6, w, 8);
  const ph = Math.max(18, (H - top) / 4.2);
  for (let i = 0, y = top; y < H; i++, y += ph) {
    const g = ctx.createLinearGradient(0, y, 0, y + ph); g.addColorStop(0, shade(base, 0.12 - (i % 2) * 0.06)); g.addColorStop(1, shade(base, -0.12 - (i % 2) * 0.06));
    ctx.fillStyle = g; ctx.fillRect(x0, y, w, ph - 2);
    ctx.fillStyle = 'rgba(40,20,5,.45)'; ctx.fillRect(x0, y + ph - 2, w, 2);
    ctx.strokeStyle = 'rgba(60,30,10,.18)'; ctx.lineWidth = 1;
    for (let k = 0; k < 3; k++) { const yy = y + ph * (0.3 + k * 0.22); ctx.beginPath(); ctx.moveTo(x0, yy); for (let x = x0; x <= x1; x += 40) ctx.lineTo(x, yy + Math.sin(x * 0.05 + i * 3 + k) * 1.5); ctx.stroke(); }
    ctx.fillStyle = 'rgba(30,20,10,.55)';
    for (let x = x0 + ((i * 37) % 60) + 20; x < x1; x += 120) { ctx.beginPath(); ctx.arc(x, y + 6, 1.8, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x, y + ph - 8, 1.8, 0, TAU); ctx.fill(); }
  }
  ctx.fillStyle = shade(base, 0.25); ctx.fillRect(x0, top - 2, w, 3);
}
// thùng vứt đồ
export function drawBin(ctx, x, y, r, hot, t) {
  ctx.save(); ctx.translate(x, y);
  if (hot) { ctx.fillStyle = 'rgba(255,90,90,' + (0.25 + 0.15 * Math.sin(t * 12)) + ')'; ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, TAU); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, r * 0.95, r * 0.9, r * 0.22, 0, 0, TAU); ctx.fill();
  const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, '#5b6b76'); g.addColorStop(0.45, '#a9b9c4'); g.addColorStop(1, '#4b5962');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.55); ctx.lineTo(r * 0.8, -r * 0.55); ctx.lineTo(r * 0.62, r * 0.95); ctx.lineTo(-r * 0.62, r * 0.95); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.5; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * r * 0.4, -r * 0.4); ctx.lineTo(k * r * 0.32, r * 0.85); ctx.stroke(); }
  ctx.fillStyle = '#2d363d'; ctx.beginPath(); ctx.ellipse(0, -r * 0.55, r * 0.8, r * 0.22, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c9d6de'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, -r * 0.55, r * 0.8, r * 0.22, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}
// thùng gỗ chứa món kế tiếp
export function drawCrate(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, r * 0.7, r * 1.25, r * 0.22, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c58a4a'; rr(ctx, -r * 1.2, -r * 0.35, r * 2.4, r * 1.05, 6); ctx.fill();
  ctx.fillStyle = '#9b6531'; ctx.fillRect(-r * 1.2, -r * 0.35, r * 2.4, r * 0.18); ctx.fillRect(-r * 1.2, r * 0.25, r * 2.4, r * 0.12);
  ctx.strokeStyle = 'rgba(60,30,10,.4)'; ctx.lineWidth = 1.5; rr(ctx, -r * 1.2, -r * 0.35, r * 2.4, r * 1.05, 6); ctx.stroke();
  ctx.restore();
}

// ---------- Đồ ăn ----------
export function drawItem(ctx, item, x, y, r, rot, t, fuse) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
  const k = r / 22;
  ctx.scale(k, k);
  switch (item) {
    case 'steak': case 'gold': {
      const gold = item === 'gold';
      ctx.fillStyle = gold ? '#fff2a8' : '#f4e2c8';
      ctx.beginPath(); ctx.moveTo(-20, -8); ctx.bezierCurveTo(-24, -22, 4, -26, 16, -16); ctx.bezierCurveTo(28, -6, 24, 16, 6, 20); ctx.bezierCurveTo(-12, 24, -26, 10, -20, -8); ctx.fill();
      const g = ctx.createRadialGradient(-2, -2, 2, 0, 0, 22);
      if (gold) { g.addColorStop(0, '#fff6b0'); g.addColorStop(0.5, '#f2c230'); g.addColorStop(1, '#b8860b'); } else { g.addColorStop(0, '#e0505a'); g.addColorStop(0.7, '#b02a38'); g.addColorStop(1, '#7c1a26'); }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-16, -7); ctx.bezierCurveTo(-19, -18, 3, -21, 13, -13); ctx.bezierCurveTo(23, -5, 19, 13, 5, 16); ctx.bezierCurveTo(-10, 19, -21, 8, -16, -7); ctx.fill();
      ctx.strokeStyle = gold ? 'rgba(140,90,0,.45)' : 'rgba(255,200,200,.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-10, -4); ctx.quadraticCurveTo(0, 2, 12, -6); ctx.moveTo(-8, 6); ctx.quadraticCurveTo(2, 10, 10, 4); ctx.stroke();
      ctx.fillStyle = gold ? '#fffbe0' : '#fbf3e4'; ctx.beginPath(); ctx.ellipse(-3, 2, 4, 6, 0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(-6, -10, 6, 2.5, -0.4, 0, TAU); ctx.fill();
      if (gold) for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1, sx = Math.cos(a) * 24, sy = Math.sin(a * 1.3) * 20, ss = 3 + 2 * Math.sin(t * 6 + i); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(sx, sy - ss); ctx.lineTo(sx + ss * 0.3, sy); ctx.lineTo(sx, sy + ss); ctx.lineTo(sx - ss * 0.3, sy); ctx.fill(); ctx.beginPath(); ctx.moveTo(sx - ss, sy); ctx.lineTo(sx, sy + ss * 0.3); ctx.lineTo(sx + ss, sy); ctx.lineTo(sx, sy - ss * 0.3); ctx.fill(); }
      break;
    }
    case 'drum': {
      ctx.fillStyle = '#f4efe6'; rr(ctx, -4, 6, 8, 18, 3); ctx.fill();
      ctx.beginPath(); ctx.arc(-4, 25, 4.5, 0, TAU); ctx.arc(4, 25, 4.5, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(-5, -10, 2, 0, -4, 20); g.addColorStop(0, '#f7c46a'); g.addColorStop(0.6, '#d98b32'); g.addColorStop(1, '#9a5518');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-6, 10); ctx.bezierCurveTo(-22, 0, -18, -24, 0, -24); ctx.bezierCurveTo(18, -24, 22, 0, 6, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(-7, -14, 5, 3, -0.6, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(120,60,10,.35)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-8 + i * 4, -4 + (i % 2) * 6, 1.4, 0, TAU); ctx.fill(); }
      break;
    }
    case 'fish': {
      ctx.rotate(-Math.PI / 2);
      const g = ctx.createLinearGradient(0, -12, 0, 12); g.addColorStop(0, '#5b8fc7'); g.addColorStop(0.5, '#a9d3f2'); g.addColorStop(1, '#e9f4fb');
      ctx.fillStyle = '#4a7fb5'; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-26, -11); ctx.lineTo(-24, 0); ctx.lineTo(-26, 11); ctx.closePath(); ctx.fill();
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(2, 0, 20, 11, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#4a7fb5'; ctx.beginPath(); ctx.moveTo(-2, -10); ctx.quadraticCurveTo(4, -17, 10, -10); ctx.fill();
      ctx.strokeStyle = 'rgba(40,80,130,.35)'; ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-6 + i * 6, 0, 5, -1, 1); ctx.stroke(); }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(13, -3, 3.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#1a2a3a'; ctx.beginPath(); ctx.arc(13.6, -3, 1.8, 0, TAU); ctx.fill();
      break;
    }
    case 'sausage': {
      ctx.rotate(0.5);
      const g = ctx.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, '#8e2a1c'); g.addColorStop(0.4, '#d8573a'); g.addColorStop(1, '#7a2014');
      ctx.fillStyle = g; rr(ctx, -8, -22, 16, 44, 8); ctx.fill();
      ctx.strokeStyle = '#5a170e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, -27); ctx.moveTo(0, 22); ctx.lineTo(0, 27); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.4)'; rr(ctx, -4, -16, 3, 24, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(60,10,5,.35)'; ctx.lineWidth = 1.5; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-6, i * 10 - 2); ctx.lineTo(6, i * 10 + 2); ctx.stroke(); }
      break;
    }
    case 'pepper': {
      ctx.rotate(0.35 + Math.sin(t * 9) * 0.05);
      const g = ctx.createLinearGradient(-10, 0, 10, 0); g.addColorStop(0, '#a5121c'); g.addColorStop(0.45, '#ff3b2f'); g.addColorStop(1, '#9a0f18');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-8, -14); ctx.bezierCurveTo(-12, 4, -6, 18, 6, 26); ctx.bezierCurveTo(2, 14, 10, 0, 9, -14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3c9a3a'; ctx.beginPath(); ctx.ellipse(0, -15, 10, 4.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2d7a2c'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -17); ctx.quadraticCurveTo(2, -25, 7, -27); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(-4, -4, 2, 7, 0.15, 0, TAU); ctx.fill();
      break;
    }
    case 'bomb': {
      const pulse = fuse != null && fuse < 1.2 ? Math.max(0, Math.sin(t * 30)) : 0;
      const g = ctx.createRadialGradient(-6, -6, 2, 0, 2, 22); g.addColorStop(0, pulse ? '#ff6a5a' : '#6a6f7a'); g.addColorStop(0.5, '#2a2d35'); g.addColorStop(1, '#0d0e12');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 3, 18, 0, TAU); ctx.fill();
      ctx.fillStyle = '#4a4e58'; rr(ctx, -6, -19, 12, 7, 2); ctx.fill();
      const fl = fuse != null ? clamp(fuse / 3.4, 0, 1) : 1;
      ctx.strokeStyle = '#c9a26a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -19);
      const ex = 4 + 8 * fl, ey = -19 - 12 * fl; ctx.quadraticCurveTo(2, -26 * fl - 19 * (1 - fl), ex, ey); ctx.stroke();
      if (fuse != null) { const sr = 4 + Math.random() * 4; ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(ex, ey, sr * 0.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, sr * 0.3, 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-7, -4, 5, 3, -0.7, 0, TAU); ctx.fill();
      break;
    }
  }
  ctx.restore();
}

// ---------- Bàn tay ----------
export const GLOVE_LOOK = {
  bare: { fill: '#f3c28f', dark: '#c98d5a', cuff: null },
  garden: { fill: '#79c157', dark: '#4e8f33', cuff: '#f4f0e0', dots: '#ffd34d' },
  mitt: { fill: '#e8553f', dark: '#a8311f', cuff: '#f6e9d6', mitten: true, quilt: true },
  robot: { fill: '#b9c6d2', dark: '#6f7f8d', cuff: '#4a5866', bolts: true, led: '#46e0ff' },
  knight: { fill: '#cfd6de', dark: '#7d8894', cuff: '#8b6a3a', plates: true },
  gold: { fill: '#f2c230', dark: '#a87a10', cuff: '#fff1b0', shine: true }
};
// (x,y) = giữa lòng bàn tay, ang = góc (0 = chĩa lên), hs = tỉ lệ
export function drawArm(ctx, bx, by, x, y, hs, sleeve) {
  const dx = x - bx, dy = y - by, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  const w0 = 34 * hs, w1 = 24 * hs, ex = x - dx / len * 20 * hs, ey = y - dy / len * 20 * hs;
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath(); ctx.moveTo(bx + nx * w0 + 8, by + ny * w0 + 10); ctx.lineTo(ex + nx * w1 + 8, ey + ny * w1 + 10); ctx.lineTo(ex - nx * w1 + 8, ey - ny * w1 + 10); ctx.lineTo(bx - nx * w0 + 8, by - ny * w0 + 10); ctx.fill();
  const g = ctx.createLinearGradient(bx + nx * w0, by + ny * w0, bx - nx * w0, by - ny * w0); g.addColorStop(0, shade(sleeve, -0.25)); g.addColorStop(0.4, sleeve); g.addColorStop(1, shade(sleeve, -0.35));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(bx + nx * w0, by + ny * w0); ctx.lineTo(ex + nx * w1, ey + ny * w1); ctx.lineTo(ex - nx * w1, ey - ny * w1); ctx.lineTo(bx - nx * w0, by - ny * w0); ctx.closePath(); ctx.fill();
  // sọc áo
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 5 * hs;
  for (let k = 0.25; k < 1; k += 0.25) { const px = bx + dx * k * 0.9, py = by + dy * k * 0.9, w = (w0 + (w1 - w0) * k) * 0.95; ctx.beginPath(); ctx.moveTo(px + nx * w, py + ny * w); ctx.lineTo(px - nx * w, py - ny * w); ctx.stroke(); }
  // cổ tay áo
  ctx.fillStyle = shade(sleeve, -0.3); ctx.beginPath(); ctx.ellipse(ex, ey, w1 * 1.05, 7 * hs, Math.atan2(ny, nx), 0, TAU); ctx.fill();
}
// vẽ phần sau của bàn tay (lòng bàn tay, ngón cái) – trước khi vẽ món đồ
export function drawHandBack(ctx, x, y, ang, hs, glove, f) {
  const L = GLOVE_LOOK[glove] || GLOVE_LOOK.bare;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(hs, hs);
  // cổ tay
  ctx.fillStyle = L.cuff || L.fill; rr(ctx, -15, 8, 30, 16, 6); ctx.fill();
  if (L.cuff) { ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(-15, 18, 30, 3); }
  const g = ctx.createLinearGradient(-18, 0, 18, 0); g.addColorStop(0, L.dark); g.addColorStop(0.45, L.fill); g.addColorStop(1, shade(L.fill.length === 7 ? L.fill : '#f3c28f', -0.15));
  ctx.fillStyle = g; rr(ctx, -18, -26, 36, 40, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1.5; ctx.stroke();
  if (f.soot) { ctx.fillStyle = 'rgba(30,25,25,' + Math.min(0.7, f.soot) + ')'; rr(ctx, -18, -26, 36, 40, 13); ctx.fill(); }
  ctx.restore();
}
// ngón tay ôm lấy món đồ – vẽ sau món đồ
export function drawHandFront(ctx, x, y, ang, hs, glove, f, t) {
  const L = GLOVE_LOOK[glove] || GLOVE_LOOK.bare, grip = f.grip == null ? 1 : f.grip;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(hs, hs);
  const fill = L.fill, dark = L.dark;
  if (L.mitten) {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(-19, -12); ctx.bezierCurveTo(-22, -40 - 6 * grip, 22, -40 - 6 * grip, 19, -12); ctx.lineTo(19, 0); ctx.lineTo(-19, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
    if (L.quilt) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.2; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 8 - 10, -2); ctx.lineTo(i * 8 + 10, -32); ctx.moveTo(i * 8 + 10, -2); ctx.lineTo(i * 8 - 10, -32); ctx.stroke(); } }
    // ngón cái găng
    ctx.fillStyle = shade(fill, -0.1); ctx.beginPath(); ctx.ellipse(-20, -14, 7, 13, -0.5, 0, TAU); ctx.fill(); ctx.strokeStyle = dark; ctx.stroke();
  } else {
    // 4 ngón cong ôm đồ
    for (let i = 0; i < 4; i++) {
      const fx = -13 + i * 8.7, top = -38 - (i === 1 || i === 2 ? 4 : 0) + (1 - grip) * -8;
      const fg = ctx.createLinearGradient(fx - 4, 0, fx + 4, 0); fg.addColorStop(0, dark); fg.addColorStop(0.5, fill); fg.addColorStop(1, dark);
      ctx.fillStyle = fg; rr(ctx, fx - 4.3, top, 8.6, -top - 14, 4.3); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 1; ctx.stroke();
      if (L.plates || L.bolts) { ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.moveTo(fx - 4, top + 9); ctx.lineTo(fx + 4, top + 9); ctx.moveTo(fx - 4, top + 17); ctx.lineTo(fx + 4, top + 17); ctx.stroke(); }
      else if (glove === 'bare') { ctx.fillStyle = 'rgba(255,255,255,.55)'; rr(ctx, fx - 2.5, top + 2, 5, 4, 2); ctx.fill(); }
      if (L.dots) { ctx.fillStyle = L.dots; ctx.beginPath(); ctx.arc(fx, top + 9, 1.6, 0, TAU); ctx.fill(); }
    }
    // ngón cái
    ctx.fillStyle = fill; ctx.save(); ctx.translate(-17, -10); ctx.rotate(-0.7); rr(ctx, -5, -18, 10, 22, 5); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.stroke(); ctx.restore();
  }
  if (L.bolts) { ctx.fillStyle = '#56636f'; for (const [bx, by] of [[-11, -4], [11, -4], [-11, 8], [11, 8]]) { ctx.beginPath(); ctx.arc(bx, by, 1.8, 0, TAU); ctx.fill(); } ctx.fillStyle = L.led; ctx.shadowColor = L.led; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(0, 2, 3, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; }
  if (L.plates) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-12, -2); ctx.quadraticCurveTo(0, -8, 12, -2); ctx.stroke(); ctx.fillStyle = '#c9a44a'; ctx.beginPath(); ctx.arc(0, 4, 3, 0, TAU); ctx.fill(); }
  if (L.shine) { const a = (t * 1.5) % 3; if (a < 1) { ctx.fillStyle = 'rgba(255,255,255,' + (0.6 * Math.sin(a * Math.PI)) + ')'; ctx.beginPath(); ctx.moveTo(-18 + a * 40, -30); ctx.lineTo(-10 + a * 40, -30); ctx.lineTo(-22 + a * 40, 10); ctx.lineTo(-30 + a * 40, 10); ctx.fill(); } }
  if (f.bandage) { // băng gạc sau khi bị cắn
    ctx.fillStyle = '#fbfbf6'; ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(0, -30 + i * 11); ctx.rotate(0.12 * (i % 2 ? 1 : -1)); rr(ctx, -21, -5, 42, 10, 3); ctx.fill(); ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = 'rgba(220,40,50,.75)'; ctx.beginPath(); ctx.arc(6, -18, 4, 0, TAU); ctx.arc(-7, -8, 3, 0, TAU); ctx.fill();
  }
  if (f.soot) { ctx.fillStyle = 'rgba(30,25,25,' + Math.min(0.7, f.soot) + ')'; ctx.fillRect(-20, -44, 40, 44); }
  ctx.restore();
}

// ---------- Cá sấu ----------
// c: {x,y,s,o,kind,phase,t,...}, P: bảng màu, look: {lx,ly} hướng nhìn, tm: thời gian
export function drawCroc(ctx, c, P, tm, look, opt) {
  const s = c.s, x = c.x, y = c.y, o = Math.max(0, c.o), W = HEAD_W * s, hw = W / 2;
  const baby = c.kind === 'b', king = c.kind === 'k';
  const warn = c.phase === 'warn', angry = c.phase === 'miss' || c.phase === 'spit' || c.mood > 0.3, happy = c.phase === 'chew' && c.fed !== 'pepper' && c.fed !== 'bomb';
  const shiver = warn ? Math.sin(tm * 70) * 1.6 * s : 0;
  const rise = c.rise == null ? 1 : c.rise;
  const lift = o * UP * s;
  ctx.save();
  if (rise < 1) { ctx.translate(0, (1 - rise) * 160 * s); ctx.globalAlpha = Math.min(1, rise * 1.5); }
  ctx.translate(shiver, 0);
  const skin = P[0], dark = P[1], belly = P[2], scute = P[3], eyeC = P[4];
  const headTop = y - (baby ? 100 : 112) * s - lift;

  // --- thân + đuôi phía sau (lưng nhô khỏi mặt nước, đuôi uốn sang bên)
  const tailSide = c.x > (opt && opt.cx || 0) ? 1 : -1, tw = Math.sin(tm * 1.6 + c.x) * 0.25 + (c.twitch || 0) * Math.sin(tm * 40);
  const by = headTop + 26 * s;
  ctx.strokeStyle = dark; ctx.lineCap = 'round';
  ctx.lineWidth = 30 * s; ctx.beginPath(); ctx.moveTo(x, by);
  ctx.bezierCurveTo(x + tailSide * 80 * s, by - 60 * s, x + tailSide * (150 + 30 * tw) * s, by - 20 * s, x + tailSide * (200 + 40 * tw) * s, by - (50 + 34 * tw) * s); ctx.stroke();
  ctx.lineWidth = 12 * s; ctx.strokeStyle = scute; ctx.setLineDash([5 * s, 8 * s]); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(x, by, 84 * s, 52 * s, 0, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = scute;
  for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) { const bx = x + i * 24 * s, yy = by - (40 - r * 16) * s + Math.abs(i) * 7 * s; ctx.beginPath(); ctx.ellipse(bx, yy, 8 * s, 5.5 * s, 0, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.ellipse(x, by, (90 + 6 * Math.sin(tm * 2)) * s, 8 * s, 0, Math.PI, TAU); ctx.stroke();

  // --- hàm dưới (cằm)
  const dn = o * DN * s;
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.moveTo(x - hw - 6 * s, y);
  for (let i = 0; i <= 16; i++) { const u = -1 + i / 8; ctx.lineTo(x + u * hw, rimDn(c, u, o)); }
  ctx.lineTo(x + hw + 6 * s, y); ctx.bezierCurveTo(x + hw + 4 * s, y + 50 * s + dn, x + hw * 0.55, y + 88 * s + dn, x, y + 92 * s + dn);
  ctx.bezierCurveTo(x - hw * 0.55, y + 88 * s + dn, x - hw - 4 * s, y + 50 * s + dn, x - hw - 6 * s, y); ctx.fill();
  const bg = ctx.createLinearGradient(0, y + dn, 0, y + 92 * s + dn); bg.addColorStop(0, belly); bg.addColorStop(1, shade(belly.length === 7 ? belly : '#d9e7a2', -0.2));
  ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(x, y + 52 * s + dn, hw * 0.72, 34 * s, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 1.5 * s; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x + i * 22 * s, y + 24 * s + dn); ctx.lineTo(x + i * 26 * s, y + 82 * s + dn); ctx.stroke(); }
  // mặt nước cắt ngang cằm
  ctx.fillStyle = opt && opt.water ? opt.water : 'rgba(40,120,120,.55)';
  ctx.beginPath(); ctx.ellipse(x, y + 80 * s + dn * 0.6, hw * 1.15, 22 * s, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.ellipse(x, y + 74 * s + dn * 0.6, hw * (1.05 + 0.03 * Math.sin(tm * 2.4)), 16 * s, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();

  // --- lòng miệng
  if (o > 0.02) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const u = -1 + i / 12; ctx.lineTo(x + u * hw, rimUp(c, u, o)); }
    for (let i = 24; i >= 0; i--) { const u = -1 + i / 12; ctx.lineTo(x + u * hw, rimDn(c, u, o)); }
    ctx.closePath();
    const mg = ctx.createRadialGradient(x, y - lift * 0.2, 4 * s, x, y, hw);
    mg.addColorStop(0, '#3a0610'); mg.addColorStop(0.45, '#8e1f33'); mg.addColorStop(1, '#d9566c');
    ctx.fillStyle = mg; ctx.fill();
    ctx.clip();
    // vòm họng
    ctx.strokeStyle = 'rgba(255,170,180,.28)'; ctx.lineWidth = 3 * s;
    for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.ellipse(x, y - lift * 0.15, hw * (0.25 + k * 0.17), lift * (0.18 + k * 0.17), 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    // cổ họng
    const tg = ctx.createRadialGradient(x, y - 6 * s * o, 0, x, y - 6 * s * o, 40 * s); tg.addColorStop(0, '#0a0003'); tg.addColorStop(1, 'rgba(10,0,3,0)');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(x, y - 6 * s * o, 46 * s, 30 * s * o, 0, 0, TAU); ctx.fill();
    // lưỡi
    const ty = rimDn(c, 0, o) - 10 * s * o;
    const lg = ctx.createLinearGradient(0, ty - 22 * s, 0, ty + 12 * s); lg.addColorStop(0, '#ff9aa8'); lg.addColorStop(1, '#d9566c');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(x, ty, hw * 0.52, 24 * s * Math.max(0.35, o), 0, Math.PI, TAU); ctx.ellipse(x, ty, hw * 0.52, 8 * s, 0, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = 'rgba(150,30,50,.5)'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(x, ty - 18 * s * o); ctx.lineTo(x, ty + 2 * s); ctx.stroke();
    // nước dãi
    if (opt && opt.drool) {
      ctx.strokeStyle = 'rgba(220,245,255,.75)'; ctx.lineWidth = 2.2 * s;
      for (const u of [-0.45, 0.38]) { const ux = x + u * hw, top = rimUp(c, u, o) + 10 * s, bot = rimDn(c, u, o) - 4 * s, mid = top + (bot - top) * (0.55 + 0.1 * Math.sin(tm * 3 + u * 9));
        ctx.beginPath(); ctx.moveTo(ux, top); ctx.quadraticCurveTo(ux + 5 * s * Math.sin(tm * 2 + u), mid, ux, bot); ctx.stroke();
        ctx.fillStyle = 'rgba(220,245,255,.8)'; ctx.beginPath(); ctx.arc(ux, mid, 3 * s, 0, TAU); ctx.fill(); }
    }
    // đồ ăn trên lưỡi
    if (c.food && opt && opt.drawFood) opt.drawFood(c.food, x + (c.foodX || 0) * s, ty - 14 * s, 26 * s, c.foodRot || 0);
    ctx.restore();
    // viền lợi
    ctx.strokeStyle = '#b8344a'; ctx.lineWidth = 4 * s; ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const u = -1 + i / 12; ctx.lineTo(x + u * hw, rimUp(c, u, o) + 1 * s); } ctx.stroke();
    ctx.beginPath(); for (let i = 0; i <= 24; i++) { const u = -1 + i / 12; ctx.lineTo(x + u * hw, rimDn(c, u, o) - 1 * s); } ctx.stroke();
  }

  // --- đầu trên (mõm + sọ), nâng lên khi há
  const rc = rimUp(c, 0, o);
  const hg = ctx.createLinearGradient(0, headTop, 0, rc); hg.addColorStop(0, shade(skin.length === 7 ? skin : '#5aa04a', 0.08)); hg.addColorStop(1, skin);
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.moveTo(x - hw - 6 * s, y + 1 * s);
  for (let i = 0; i <= 24; i++) { const u = -1 + i / 12; ctx.lineTo(x + u * hw, rimUp(c, u, o)); }
  ctx.lineTo(x + hw + 6 * s, y + 1 * s);
  ctx.bezierCurveTo(x + hw + 8 * s, y - 34 * s - lift * 0.6, x + hw * 0.78, headTop + 26 * s, x + hw * 0.46, headTop + 8 * s);
  ctx.quadraticCurveTo(x, headTop - 4 * s, x - hw * 0.46, headTop + 8 * s);
  ctx.bezierCurveTo(x - hw * 0.78, headTop + 26 * s, x - hw - 8 * s, y - 34 * s - lift * 0.6, x - hw - 6 * s, y + 1 * s);
  ctx.fill();
  // vảy sần
  ctx.fillStyle = 'rgba(0,0,0,.09)';
  for (let i = 0; i < 9; i++) { const u = -0.7 + (i % 5) * 0.35 + (i > 4 ? 0.17 : 0), vy = rc - (i > 4 ? 72 : 50) * s; ctx.beginPath(); ctx.ellipse(x + u * hw * 0.8, vy, 11 * s, 7 * s, 0, 0, TAU); ctx.fill(); }
  // mõm phía trước + lỗ mũi
  ctx.fillStyle = shade(skin.length === 7 ? skin : '#5aa04a', 0.12); ctx.beginPath(); ctx.ellipse(x, rc - 24 * s, 56 * s, 22 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = dark;
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + sx * 17 * s, rc - 30 * s, 6 * s, (c.phase === 'chew' || angry ? 7 : 4.5) * s, sx * 0.4, 0, TAU); ctx.fill(); }
  if (c.soot > 0) { ctx.fillStyle = 'rgba(25,20,22,' + Math.min(0.6, c.soot / 4) + ')'; ctx.beginPath(); ctx.ellipse(x, rc - 50 * s, hw * 0.9, 55 * s, 0, 0, TAU); ctx.fill(); }
  if (c.fire > 0 || (c.phase === 'chew' && c.fed === 'pepper')) { ctx.fillStyle = 'rgba(255,60,40,.25)'; ctx.beginPath(); ctx.ellipse(x, rc - 50 * s, hw * 0.95, 60 * s, 0, 0, TAU); ctx.fill(); }
  // má hồng khi vui
  if (happy) { ctx.fillStyle = 'rgba(255,120,150,.45)'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + sx * hw * 0.62, rc - 18 * s, 18 * s, 10 * s, 0, 0, TAU); ctx.fill(); } }

  // --- răng
  const nT = baby ? 7 : 11;
  const tooth = (tx, ty, dir, L, bw) => { ctx.beginPath(); ctx.moveTo(tx - bw, ty - dir * 2 * s); ctx.quadraticCurveTo(tx - bw * 0.3, ty + dir * L * 0.6, tx, ty + dir * L); ctx.quadraticCurveTo(tx + bw * 0.3, ty + dir * L * 0.6, tx + bw, ty - dir * 2 * s); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  ctx.fillStyle = '#fffbea'; ctx.strokeStyle = 'rgba(120,100,60,.35)'; ctx.lineWidth = 1.2 * s;
  for (let i = 0; i < nT; i++) { const u = -0.86 + i * (1.72 / (nT - 1)); const L = (baby ? 10 : 15 + ((i * 7) % 3) * 3) * s; tooth(x + u * hw, rimDn(c, u, o) + 2 * s, -1, L, 5.2 * s); }
  for (let i = 0; i < nT - 1; i++) { const u = -0.86 + (i + 0.5) * (1.72 / (nT - 1)); const L = (baby ? 11 : 16 + ((i * 5) % 3) * 4) * s; tooth(x + u * hw, rimUp(c, u, o) - 2 * s, 1, L, 5.6 * s); }

  // --- mắt
  const ey = headTop + 2 * s, er = (baby ? 26 : 21) * s, ex = hw * (baby ? 0.5 : 0.56);
  const lidT = c.blink > 0 ? 1 : happy ? 1 : warn ? 0.48 + 0.04 * Math.sin(tm * 30) : angry ? 0.35 : c.phase === 'rest' ? 0.12 : 0;
  for (const sx of [-1, 1]) {
    const cx = x + sx * ex, cy = ey;
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(cx, cy, er * 1.42, 0, TAU); ctx.fill(); // gò mắt nhô trên đỉnh đầu
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(cx - er * 0.3, cy - er * 0.5, er * 0.9, Math.PI * 1.1, Math.PI * 1.9); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(cx, cy, er * 1.12, 0, TAU); ctx.fill();
    if (happy && c.blink <= 0) { // mắt cười ^ ^
      ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy + 6 * s, er * 0.7, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      continue;
    }
    const eg = ctx.createRadialGradient(cx - er * 0.3, cy - er * 0.3, 1, cx, cy, er); eg.addColorStop(0, shade(eyeC, 0.5)); eg.addColorStop(1, warn ? '#ff5a3a' : eyeC);
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(cx, cy, er, 0, TAU); ctx.fill();
    // con ngươi dọc nhìn theo bàn tay
    const lx = look ? clamp((look.x - cx) / 200, -1, 1) * er * 0.38 : 0, ly = look ? clamp((look.y - cy) / 200, -1, 1) * er * 0.3 : 0;
    const pw = (warn ? 2.2 : angry ? 3 : c.phase === 'open' || c.phase === 'opening' ? (baby ? 7 : 5.5) : 4) * s;
    ctx.fillStyle = '#120a06'; ctx.beginPath(); ctx.ellipse(cx + lx, cy + ly, pw, er * 0.78, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(cx - er * 0.35, cy - er * 0.38, er * 0.2, 0, TAU); ctx.fill();
    if (baby) { ctx.beginPath(); ctx.arc(cx + er * 0.3, cy + er * 0.25, er * 0.1, 0, TAU); ctx.fill(); }
    // mí mắt
    if (lidT > 0) {
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, er + 0.5, 0, TAU); ctx.clip();
      ctx.fillStyle = skin; ctx.fillRect(cx - er - 1, cy - er - 1, er * 2 + 2, er * 2 * lidT + 1);
      if (warn || angry) { ctx.fillStyle = skin; ctx.fillRect(cx - er - 1, cy + er - er * 0.5 * lidT, er * 2 + 2, er); }
      ctx.restore();
      ctx.strokeStyle = dark; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(cx - er, cy - er + er * 2 * lidT); ctx.lineTo(cx + er, cy - er + er * 2 * lidT); ctx.stroke();
    }
    // lông mày giận
    if (warn || angry) { ctx.strokeStyle = '#1a120a'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - sx * er * 1.15, cy - er * 1.25); ctx.lineTo(cx + sx * er * 0.9, cy - er * 0.55); ctx.stroke(); }
  }
  // vương miện
  if (king) {
    const cy = headTop - 8 * s; ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#a87a10'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(x - 36 * s, cy + 14 * s); ctx.lineTo(x - 40 * s, cy - 18 * s); ctx.lineTo(x - 20 * s, cy - 2 * s); ctx.lineTo(x, cy - 26 * s); ctx.lineTo(x + 20 * s, cy - 2 * s); ctx.lineTo(x + 40 * s, cy - 18 * s); ctx.lineTo(x + 36 * s, cy + 14 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff3d6e'; ctx.beginPath(); ctx.arc(x, cy + 4 * s, 5 * s, 0, TAU); ctx.fill(); ctx.fillStyle = '#3dc8ff'; ctx.beginPath(); ctx.arc(x - 22 * s, cy + 6 * s, 3.5 * s, 0, TAU); ctx.arc(x + 22 * s, cy + 6 * s, 3.5 * s, 0, TAU); ctx.fill();
  }
  ctx.restore();
  return { headTop, eyeY: ey };
}
// chỉ phần hàm trên + răng trên (vẽ đè lên bàn tay khi bị cắn)
export function drawUpperJawOver(ctx, c, P) {
  const s = c.s, x = c.x, y = c.y, hw = HEAD_W * s / 2, N = 20;
  ctx.fillStyle = P[0];
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N, w = Math.sqrt(Math.max(0, 1 - u * u)); ctx.lineTo(x + u * (hw + 6 * s), rimUp(c, u, 0) - (6 + 34 * w) * s); }
  for (let i = N; i >= 0; i--) { const u = -1 + 2 * i / N, w = Math.sqrt(Math.max(0, 1 - u * u)); ctx.lineTo(x + u * (hw + 6 * s), rimDn(c, u, 0) + (4 + 12 * w) * s); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2 * s; ctx.beginPath();
  for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N; ctx.lineTo(x + u * hw, rimUp(c, u, 0)); } ctx.stroke();
  ctx.fillStyle = '#fffbea'; ctx.strokeStyle = 'rgba(120,100,60,.35)'; ctx.lineWidth = 1.2 * s;
  const nT = c.kind === 'b' ? 7 : 11;
  for (let i = 0; i < nT - 1; i++) { const u = -0.86 + (i + 0.5) * (1.72 / (nT - 1)), tx = x + u * hw, ty = rimUp(c, u, 0) - 2 * s, L = 16 * s, bw = 5.6 * s; ctx.beginPath(); ctx.moveTo(tx - bw, ty); ctx.lineTo(tx, ty + L); ctx.lineTo(tx + bw, ty); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  for (let i = 0; i < nT; i++) { const u = -0.86 + i * (1.72 / (nT - 1)), tx = x + u * hw, ty = rimDn(c, u, 0) + 2 * s, L = 14 * s, bw = 5.2 * s; ctx.beginPath(); ctx.moveTo(tx - bw, ty); ctx.lineTo(tx, ty - L); ctx.lineTo(tx + bw, ty); ctx.closePath(); ctx.fill(); ctx.stroke(); }
}
// đồng hồ vòng trên đầu
export function drawTimer(ctx, x, y, r, frac, hidden, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,25,35,.55)'; ctx.beginPath(); ctx.arc(x, y, r + 3, 0, TAU); ctx.fill();
  if (hidden) { ctx.fillStyle = '#fff'; ctx.font = '800 ' + Math.round(r * 1.25) + 'px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', x, y + 1); ctx.restore(); return; }
  const col = frac > 0.5 ? '#5be37a' : frac > 0.25 ? '#ffd24a' : '#ff5a4a';
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = r * 0.36; ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, TAU); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, r * 0.72, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(frac, 0, 1)); ctx.stroke();
  if (frac < 0.25) { ctx.fillStyle = col; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 25); ctx.beginPath(); ctx.arc(x, y, r * 0.25, 0, TAU); ctx.fill(); }
  ctx.restore();
}
export function drawBubble(ctx, x, y, r, item, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x - r * 0.9, y + r * 1.1, r * 0.16, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x - r * 0.6, y + r * 0.75, r * 0.26, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
  drawItem(ctx, item, x, y, r * 0.62, 0, t);
  ctx.restore();
}
