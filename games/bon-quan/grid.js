// Tiện ích vẽ/chọn ô cho các game cờ lưới (dùng cùng board.js)
export const COL = { 1: '#7b68c8', 2: '#e8536f', 1.5: '#a99be0', 2.5: '#f6a6c5', ink: '#352d5c', mute: '#655e85', bg: '#fcf8f5', sel: '#f2c14e' };
export function cellAt(x, y, ox, oy, cs, cols, rows = cols) { const c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); return c >= 0 && r >= 0 && c < cols && r < rows ? r * cols + c : null; }
const SHD = {};
function darker(c) { if (SHD[c]) return SHD[c]; const n = parseInt(c.slice(1), 16), f = (v) => Math.round(v * 0.68); return (SHD[c] = 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'); }
export function piece(ctx, x, y, r, p, faded) {
  ctx.globalAlpha = faded ? 0.4 : 1;
  ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.24, r, r * 0.92, 0, 0, 7); ctx.fill();
  const c = COL[p] || '#9aa0b5', gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(0.32, c); gr.addColorStop(1, darker(c));
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.beginPath(); ctx.arc(x, y, r * 0.72, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
  ctx.globalAlpha = 1;
}
export function dot(ctx, x, y, r = 6, c = '#6c58bf') { ctx.fillStyle = c; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
export function ring(ctx, x, y, r, c = COL.sel, w = 3) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }
export function board(ctx, ox, oy, cs, cols, rows, a = '#f3eefb', b = '#e9e1f7', rad = 12) {
  ctx.save(); ctx.beginPath(); ctx.roundRect(ox - 6, oy - 6, cs * cols + 12, cs * rows + 12, rad); ctx.fillStyle = '#d8cdef'; ctx.fill();
  ctx.beginPath(); ctx.roundRect(ox, oy, cs * cols, cs * rows, rad - 4); ctx.clip();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { ctx.fillStyle = (r + c) % 2 ? b : a; ctx.fillRect(ox + c * cs, oy + r * cs, cs, cs); }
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
  ctx.fillStyle = o.bg || '#fff'; ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.2); ctx.fill();
  if (o.ring) { ctx.strokeStyle = o.ring; ctx.lineWidth = 3; ctx.stroke(); }
  ctx.fillStyle = o.pip || (v === 1 ? '#e8536f' : '#352d5c');
  for (const [a, b] of PIPS[v] || []) { ctx.beginPath(); ctx.arc(a * s * 0.26, b * s * 0.26, s * (v === 1 ? 0.12 : 0.09), 0, 7); ctx.fill(); }
  ctx.restore();
}
export function button(ctx, x, y, w, h, label, o = {}) {
  ctx.globalAlpha = o.disabled ? 0.4 : 1; ctx.fillStyle = o.bg || '#7b68c8'; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.font = '800 ' + (o.size || 15) + 'px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = o.fg || '#fff'; let tx = x + w / 2;
  if (o.icon === 'die') { const tw = ctx.measureText(label).width, ds = Math.min(h * 0.52, 20); tx += ds / 2 + 3; die(ctx, tx - tw / 2 - ds / 2 - 6, y + h / 2, ds, 5, { pip: '#352d5c' }); ctx.fillStyle = o.fg || '#fff'; ctx.font = '800 ' + (o.size || 15) + 'px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; }
  ctx.fillText(label, tx, y + h / 2 + (o.size || 15) * 0.36); ctx.globalAlpha = 1;
}
export const inRect = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
