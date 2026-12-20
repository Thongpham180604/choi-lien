import { orb, frame, shade } from './board.js';
// Tiện ích vẽ/chọn ô cho các game cờ lưới (dùng cùng board.js)
export const COL = { 1: '#7b68c8', 2: '#e8536f', 1.5: '#a99be0', 2.5: '#f6a6c5', ink: '#352d5c', mute: '#655e85', bg: '#fcf8f5', sel: '#f2c14e' };
export function cellAt(x, y, ox, oy, cs, cols, rows = cols) { const c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); return c >= 0 && r >= 0 && c < cols && r < rows ? r * cols + c : null; }
export function piece(ctx, x, y, r, p, faded) { orb(ctx, x, y, r, COL[p] || p, { a: faded ? 0.4 : 1 }); }
export function dot(ctx, x, y, r = 6, c = '#6c58bf') { const k = 0.85 + 0.15 * Math.sin(performance.now() / 260); ctx.fillStyle = c; ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.arc(x, y, r * 1.9 * k, 0, 7); ctx.fill(); ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(x, y, r * k, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
export function ring(ctx, x, y, r, c = COL.sel, w = 3) { ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 10; ctx.strokeStyle = c; ctx.lineWidth = w + 0.5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.restore(); }
export function board(ctx, ox, oy, cs, cols, rows, a = '#f3eefb', b = '#e9e1f7', rad = 12) {
  ctx.save(); frame(ctx, ox - 7, oy - 7, cs * cols + 14, cs * rows + 14, rad, '#cfc2ec');
  ctx.beginPath(); ctx.roundRect(ox, oy, cs * cols, cs * rows, rad - 4); ctx.clip();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { ctx.fillStyle = (r + c) % 2 ? b : a; ctx.fillRect(ox + c * cs, oy + r * cs, cs, cs); }
  const ig = ctx.createLinearGradient(0, oy, 0, oy + cs * rows); ig.addColorStop(0, 'rgba(255,255,255,.22)'); ig.addColorStop(0.5, 'rgba(255,255,255,0)'); ig.addColorStop(1, 'rgba(40,30,90,.08)'); ctx.fillStyle = ig; ctx.fillRect(ox, oy, cs * cols, cs * rows);
  ctx.strokeStyle = 'rgba(40,30,90,.16)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(ox + 1, oy + 1, cs * cols - 2, cs * rows - 2, rad - 4); ctx.stroke();
  ctx.restore();
}
// Chọn quân rồi chọn đích: trả về [from, to] hoặc null (cập nhật ui.sel)
export function pick2(c, s, ui, mine, moves) {
  if (c == null) { ui.sel = null; return null; }
  if (mine(c)) { ui.sel = ui.sel === c ? null : c; return null; }
  if (ui.sel == null) return null;
  const m = moves.find((q) => q[0] === ui.sel && q[1] === c); if (!m) { ui.sel = null; return null; }
  return m;
}
// Xúc xắc
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
export function die(ctx, x, y, s, v, o = {}) {
  ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot);
  ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.roundRect(-s / 2 + 2, -s / 2 + 4, s, s, s * 0.2); ctx.fill();
  { const dg = ctx.createLinearGradient(0, -s / 2, 0, s / 2); dg.addColorStop(0, o.bg || '#fff'); dg.addColorStop(1, shade(o.bg || '#ffffff', -0.1)); ctx.fillStyle = dg; } ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.2); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.12)'; ctx.lineWidth = 1; ctx.stroke();
  if (o.ring) { ctx.strokeStyle = o.ring; ctx.lineWidth = 3; ctx.stroke(); }
  ctx.fillStyle = o.pip || (v === 1 ? '#e8536f' : '#352d5c');
  for (const [a, b] of PIPS[v] || []) { ctx.beginPath(); ctx.arc(a * s * 0.26, b * s * 0.26, s * (v === 1 ? 0.12 : 0.09), 0, 7); ctx.fill(); }
  ctx.restore();
}
export function button(ctx, x, y, w, h, label, o = {}) {
  ctx.globalAlpha = o.disabled ? 0.4 : 1; const bc = o.bg || '#7b68c8'; ctx.fillStyle = shade(bc, -0.3); ctx.beginPath(); ctx.roundRect(x, y + 3, w, h, h / 2); ctx.fill(); const bg2 = ctx.createLinearGradient(0, y, 0, y + h); bg2.addColorStop(0, shade(bc, 0.15)); bg2.addColorStop(1, bc); ctx.fillStyle = bg2; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.font = '800 ' + (o.size || 15) + 'px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = o.fg || '#fff'; let tx = x + w / 2;
  if (o.icon === 'die') { const tw = ctx.measureText(label).width, ds = Math.min(h * 0.52, 20); tx += ds / 2 + 3; die(ctx, tx - tw / 2 - ds / 2 - 6, y + h / 2, ds, 5, { pip: '#352d5c' }); ctx.fillStyle = o.fg || '#fff'; ctx.font = '800 ' + (o.size || 15) + 'px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; }
  ctx.fillText(label, tx, y + h / 2 + (o.size || 15) * 0.36); ctx.globalAlpha = 1;
}
export const inRect = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
