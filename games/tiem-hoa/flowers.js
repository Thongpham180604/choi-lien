// Vẽ hoa bằng vector cho Tiệm Hoa Bông (không dùng ảnh/emoji).
import { shade } from './kit.js';
import { FLOWERS, WRAPS, RIBBONS } from './shop.js';
export { FLOWERS, WRAPS, RIBBONS };
export function flower(ctx, id, x, y, r, rot = 0) {
  const f = FLOWERS.find((q) => q.id === id) || FLOWERS[0], c = f.c;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  if (id === 'rose') {
    const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r); g.addColorStop(0, shade(c, -0.35)); g.addColorStop(1, shade(c, 0.1));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(c, -0.45); ctx.lineWidth = Math.max(1, r * 0.09); ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const rr = r * (0.82 - k * 0.2); ctx.beginPath(); ctx.arc(0, 0, rr, k * 1.7, k * 1.7 + 3.6); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.4, r * 0.3, r * 0.15, -0.6, 0, 7); ctx.fill();
  } else if (id === 'daisy' || id === 'sun') {
    const n = id === 'sun' ? 16 : 12, pc = id === 'sun' ? c : '#ffffff';
    for (let k = 0; k < n; k++) { const a = k / n * 6.283; ctx.save(); ctx.rotate(a); ctx.fillStyle = k % 2 ? pc : shade(pc, -0.08); ctx.beginPath(); ctx.ellipse(r * 0.55, 0, r * 0.45, r * (id === 'sun' ? 0.16 : 0.18), 0, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
    const cc = id === 'sun' ? '#6b3e1a' : '#ffcc33'; const g = ctx.createRadialGradient(-r * 0.1, -r * 0.1, 1, 0, 0, r * 0.4); g.addColorStop(0, shade(cc, 0.3)); g.addColorStop(1, shade(cc, -0.2)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * (id === 'sun' ? 0.42 : 0.3), 0, 7); ctx.fill();
    if (id === 'sun') { ctx.fillStyle = 'rgba(255,220,120,.35)'; for (let k = 0; k < 10; k++) { const a = k * 2.4, d = r * 0.25 * Math.sqrt(k / 10); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.04, 0, 7); ctx.fill(); } }
  } else if (id === 'tulip') {
    ctx.fillStyle = shade(c, -0.15); ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.2); ctx.quadraticCurveTo(-r * 0.9, r * 0.9, 0, r * 0.9); ctx.quadraticCurveTo(r * 0.9, r * 0.9, r * 0.8, -r * 0.2); ctx.lineTo(r * 0.45, -r * 0.9); ctx.lineTo(r * 0.15, -r * 0.35); ctx.lineTo(0, -r * 0.95); ctx.lineTo(-r * 0.15, -r * 0.35); ctx.lineTo(-r * 0.45, -r * 0.9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-r * 0.25, -r * 0.6); ctx.quadraticCurveTo(-r * 0.55, r * 0.7, 0, r * 0.85); ctx.quadraticCurveTo(r * 0.55, r * 0.7, r * 0.25, -r * 0.6); ctx.lineTo(0, -r * 0.95); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(-r * 0.15, 0, r * 0.08, r * 0.45, 0.1, 0, 7); ctx.fill();
  } else if (id === 'lav') {
    for (let k = 0; k < 9; k++) { const yy = r * 0.9 - k * r * 0.22, w = r * (0.32 - k * 0.022); ctx.fillStyle = k % 2 ? c : shade(c, -0.15); ctx.beginPath(); ctx.ellipse(-w * 0.6, yy, w * 0.6, w * 0.45, -0.4, 0, 7); ctx.ellipse(w * 0.6, yy - r * 0.05, w * 0.6, w * 0.45, 0.4, 0, 7); ctx.fill(); }
  } else if (id === 'lily') {
    for (let k = 0; k < 6; k++) { ctx.save(); ctx.rotate(k * 1.047 + 0.3); const g = ctx.createLinearGradient(0, 0, r, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, c); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * 0.5, -r * 0.32, r * 1.05, 0); ctx.quadraticCurveTo(r * 0.5, r * 0.32, 0, 0); ctx.fill(); ctx.strokeStyle = shade(c, -0.3); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(r * 0.15, 0); ctx.lineTo(r * 0.7, 0); ctx.stroke(); ctx.restore(); }
    ctx.strokeStyle = '#7a4a1a'; ctx.lineWidth = 1.2; ctx.fillStyle = '#c0601a'; for (let k = 0; k < 5; k++) { const a = k * 1.25; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45); ctx.stroke(); ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, r * 0.07, 0, 7); ctx.fill(); }
  } else if (id === 'carn') {
    for (let L = 0; L < 3; L++) { const rr = r * (1 - L * 0.28); ctx.fillStyle = L % 2 ? shade(c, 0.15) : shade(c, -0.08 * L); ctx.beginPath(); for (let k = 0; k <= 28; k++) { const a = k / 28 * 6.283, q = rr * (k % 2 ? 0.84 : 1); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.fill(); }
  } else if (id === 'hyd') {
    for (let k = 0; k < 13; k++) { const a = k * 2.4, d = r * 0.72 * Math.sqrt((k + 0.5) / 13), px = Math.cos(a) * d, py = Math.sin(a) * d, s2 = r * 0.24; ctx.fillStyle = k % 3 ? c : shade(c, 0.25); for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.arc(px + Math.cos(q * 1.57 + a) * s2 * 0.5, py + Math.sin(q * 1.57 + a) * s2 * 0.5, s2 * 0.48, 0, 7); ctx.fill(); } ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, s2 * 0.15, 0, 7); ctx.fill(); }
  } else if (id === 'orch') {
    ctx.fillStyle = shade(c, 0.2); for (let k = 0; k < 5; k++) { ctx.save(); ctx.rotate(k * 1.256 - 1.57); ctx.beginPath(); ctx.ellipse(r * 0.5, 0, r * 0.5, r * 0.3, 0, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = shade(c, -0.25); ctx.beginPath(); ctx.ellipse(0, r * 0.35, r * 0.3, r * 0.38, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(0, -r * 0.02, r * 0.12, 0, 7); ctx.fill();
  } else if (id === 'peony') {
    for (let L = 0; L < 4; L++) { const rr = r * (1 - L * 0.22), n = 7 - L; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + L * 0.5; ctx.fillStyle = shade(c, -0.05 * L + (k % 2 ? 0.06 : 0)); ctx.beginPath(); ctx.arc(Math.cos(a) * rr * 0.45, Math.sin(a) * rr * 0.45, rr * 0.55, 0, 7); ctx.fill(); } }
    ctx.fillStyle = '#ffd86a'; ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, 7); ctx.fill();
  }
  ctx.restore();
}
export function leaf(ctx, x, y, r, rot, c = '#4a9a4a') { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * 0.5, -r * 0.35, r, 0); ctx.quadraticCurveTo(r * 0.5, r * 0.35, 0, 0); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(r * 0.1, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke(); ctx.restore(); }
// bó hoa: stems = [id...], wrap, ribbon
export function bouquet(ctx, b, x, y, s, t = 0) {
  const n = b.stems.length, top = y - 120 * s;
  // cành
  ctx.strokeStyle = '#3f8a3f'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
  const pos = b.stems.map((id, i) => { const a = n > 1 ? (i / (n - 1) - 0.5) * Math.min(1.6, 0.35 * n) : 0, row = i % 2; return [x + Math.sin(a) * (60 + row * 14) * s, top - Math.cos(a) * (22 + row * 12) * s + (row ? 14 * s : 0)]; });
  pos.forEach(([px, py]) => { ctx.beginPath(); ctx.moveTo(x, y + 30 * s); ctx.quadraticCurveTo(x + (px - x) * 0.3, y - 40 * s, px, py); ctx.stroke(); });
  pos.forEach(([px, py], i) => leaf(ctx, lerp(x, px, 0.55), lerp(y, py, 0.55), 22 * s, (px < x ? Math.PI + 0.5 : -0.5), i % 2 ? '#3f8a3f' : '#5aac52'));
  // hoa (từ sau ra trước)
  pos.map((p, i) => [p, i]).sort((a, b2) => a[0][1] - b2[0][1]).forEach(([[px, py], i]) => flower(ctx, b.stems[i], px, py + Math.sin(t * 2 + i) * 1.5 * s, 20 * s, Math.sin(i * 1.7) * 0.3));
  // giấy gói
  if (b.wrap) { const w = WRAPS.find((q) => q.id === b.wrap); const g = ctx.createLinearGradient(x - 70 * s, 0, x + 70 * s, 0); g.addColorStop(0, shade(w.c, -0.2)); g.addColorStop(0.45, shade(w.c, 0.15)); g.addColorStop(1, shade(w.c, -0.25)); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - 78 * s, y - 78 * s); ctx.lineTo(x - 50 * s, y - 92 * s); ctx.lineTo(x - 18 * s, y - 70 * s); ctx.lineTo(x + 18 * s, y - 92 * s); ctx.lineTo(x + 50 * s, y - 72 * s); ctx.lineTo(x + 78 * s, y - 86 * s); ctx.lineTo(x + 12 * s, y + 46 * s); ctx.lineTo(x - 12 * s, y + 46 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 18 * s, y - 70 * s); ctx.lineTo(x, y + 40 * s); ctx.lineTo(x + 18 * s, y - 88 * s); ctx.stroke(); }
  if (b.ribbon) { const rc = RIBBONS.find((q) => q.id === b.ribbon).c; ctx.fillStyle = rc; ctx.strokeStyle = shade(rc, -0.3); ctx.lineWidth = 1; const ry = y + 8 * s;
    ctx.beginPath(); ctx.ellipse(x - 14 * s, ry, 14 * s, 8 * s, -0.4, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x + 14 * s, ry, 14 * s, 8 * s, 0.4, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 3 * s, ry); ctx.lineTo(x - 12 * s, ry + 26 * s); ctx.lineTo(x - 4 * s, ry + 22 * s); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 3 * s, ry); ctx.lineTo(x + 12 * s, ry + 26 * s); ctx.lineTo(x + 4 * s, ry + 22 * s); ctx.fill(); ctx.beginPath(); ctx.arc(x, ry, 5 * s, 0, 7); ctx.fill(); }
}
const lerp = (a, b, t) => a + (b - a) * t;
