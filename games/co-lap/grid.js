// Tiện ích vẽ/chọn ô cho các game cờ lưới (dùng cùng board.js)
export const COL = { 1: '#7b68c8', 2: '#e8536f', 1.5: '#a99be0', 2.5: '#f6a6c5', ink: '#352d5c', mute: '#655e85', bg: '#fcf8f5', sel: '#f2c14e' };
export function cellAt(x, y, ox, oy, cs, cols, rows = cols) { const c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); return c >= 0 && r >= 0 && c < cols && r < rows ? r * cols + c : null; }
export function piece(ctx, x, y, r, p, faded) {
  ctx.globalAlpha = faded ? 0.4 : 1;
  ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.22, r, r * 0.92, 0, 0, 7); ctx.fill();
  ctx.fillStyle = COL[p]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.34, 0, 7); ctx.fill();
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
