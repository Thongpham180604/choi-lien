// Hiệu ứng vẽ dùng riêng (quân 3D, khung bàn, vòng nước vừa đi) – tách khỏi board.js để board.js giữ giống hệt bản chung của nhóm
// ---- Quân cờ nổi khối 3D (bóng đổ mềm, chuyển sắc, viền vát, đốm sáng) – vẽ sẵn thành ảnh nhỏ theo màu/cỡ/độ nét rồi dùng lại: sắc nét ở mọi DPR, không tạo gradient mỗi khung ----
export function shade(hex, k) { // k > 0 sáng hơn, k < 0 tối hơn
  let h = hex.replace('#', ''); if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  const n = parseInt(h.slice(0, 6), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
}
const SPR = new Map();
function sprite(col, r, sc, flat) {
  const key = col + '|' + Math.round(r * sc * 2) + '|' + (flat ? 1 : 0); let s = SPR.get(key); if (s) return s;
  if (SPR.size > 400) SPR.clear();
  const R = r * sc, pad = Math.ceil(R * 0.35) + 2, size = Math.ceil(R * 2 + pad * 2), c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), cx = size / 2, cy = size / 2 - R * 0.06;
  // bóng đổ mềm
  const sh = x.createRadialGradient(cx, cy + R * 0.28, R * 0.5, cx, cy + R * 0.28, R * 1.22); sh.addColorStop(0, 'rgba(25,18,60,.34)'); sh.addColorStop(1, 'rgba(25,18,60,0)');
  x.fillStyle = sh; x.beginPath(); x.ellipse(cx, cy + R * 0.28, R * 1.22, R * 1.12, 0, 0, 7); x.fill();
  // cạnh dày (tạo khối)
  if (!flat) { x.fillStyle = shade(col, -0.42); x.beginPath(); x.arc(cx, cy + R * 0.1, R, 0, 7); x.fill(); }
  // mặt chính chuyển sắc
  const g = x.createRadialGradient(cx - R * 0.35, cy - R * 0.45, R * 0.1, cx, cy, R * 1.05); g.addColorStop(0, shade(col, 0.38)); g.addColorStop(0.55, col); g.addColorStop(1, shade(col, -0.22));
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * (flat ? 1 : 0.96), 0, 7); x.fill();
  // vòng vát bên trong
  x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = Math.max(1, R * 0.07); x.beginPath(); x.arc(cx, cy, R * 0.72, 0, 7); x.stroke();
  x.strokeStyle = shade(col, -0.3); x.globalAlpha = 0.5; x.lineWidth = Math.max(1, R * 0.05); x.beginPath(); x.arc(cx, cy + R * 0.02, R * 0.66, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); x.globalAlpha = 1;
  // đốm sáng
  const sp = x.createRadialGradient(cx - R * 0.34, cy - R * 0.42, 0, cx - R * 0.34, cy - R * 0.42, R * 0.55); sp.addColorStop(0, 'rgba(255,255,255,.75)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = sp; x.beginPath(); x.arc(cx - R * 0.34, cy - R * 0.42, R * 0.55, 0, 7); x.fill();
  s = { c, size, sc }; SPR.set(key, s); return s;
}
// orb(ctx, x, y, r, màu, { a: độ mờ, flat, scale }) – r tính theo toạ độ game
export function orb(ctx, x, y, r, col, o = {}) {
  if (!(r > 0)) return;
  const t = ctx.getTransform(), sc = Math.max(1, Math.hypot(t.a, t.b) * (o.scale || 1)), s = sprite(col, r, sc, o.flat), d = s.size / sc;
  const a0 = ctx.globalAlpha; if (o.a != null) ctx.globalAlpha = a0 * o.a;
  ctx.drawImage(s.c, x - d / 2, y + r * 0.06 * 1 - d / 2, d, d);
  ctx.globalAlpha = a0;
}
// nền bàn có khung vát + bóng trong (thay cho khung phẳng)
export function frame(ctx, x, y, w, h, r, col = '#d8cdef') {
  ctx.save();
  ctx.shadowColor = 'rgba(30,20,70,.28)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, shade(col, 0.18)); g.addColorStop(1, shade(col, -0.16));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, h - 2, r - 1); ctx.stroke();
}
// vòng nhấp nháy đánh dấu nước vừa đi
export function lastMark(ctx, x, y, r, t, col = '#f2c14e') {
  const k = 0.5 + 0.5 * Math.sin(t * 5); ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.45 + 0.4 * k; ctx.lineWidth = 2.5; ctx.setLineDash([r * 0.5, r * 0.32]); ctx.lineDashOffset = -t * 18; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.restore();
}
