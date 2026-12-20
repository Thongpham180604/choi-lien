// Tiện ích vẽ/chọn ô cho các game cờ lưới (dùng cùng board.js)
export const COL = { 1: '#7b68c8', 2: '#e8536f', 1.5: '#a99be0', 2.5: '#f6a6c5', ink: '#352d5c', mute: '#655e85', bg: '#fcf8f5', sel: '#f2c14e' };
export function cellAt(x, y, ox, oy, cs, cols, rows = cols) { const c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); return c >= 0 && r >= 0 && c < cols && r < rows ? r * cols + c : null; }
const DK = { 1: '#4f3d9e', 2: '#b8344f', 1.5: '#7b68c8', 2.5: '#e07a98' };
// Quân cờ bóng bẩy: bóng đổ, viền đáy tối, gradient tròn và đốm sáng – nhìn như quân nhựa thật
export function piece(ctx, x, y, r, p, faded) {
  ctx.save(); ctx.globalAlpha = faded ? 0.4 : 1;
  ctx.fillStyle = 'rgba(40,30,80,.22)'; ctx.beginPath(); ctx.ellipse(x + r * 0.06, y + r * 0.3, r * 0.98, r * 0.86, 0, 0, 7); ctx.fill();
  ctx.fillStyle = DK[p] || '#352d5c'; ctx.beginPath(); ctx.arc(x, y + r * 0.1, r, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(0.18, COL[p] || '#999'); g.addColorStop(1, DK[p] || COL[p] || '#666');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - r * 0.04, r * 0.96, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = Math.max(1, r * 0.08); ctx.beginPath(); ctx.arc(x, y - r * 0.04, r * 0.66, 0, 7); ctx.stroke();
  ctx.restore();
}
export function dot(ctx, x, y, r = 6, c = '#6c58bf') { ctx.fillStyle = c; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
export function ring(ctx, x, y, r, c = COL.sel, w = 3) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }
export function board(ctx, ox, oy, cs, cols, rows, a = '#f3eefb', b = '#e9e1f7', rad = 12) {
  const w = cs * cols, h = cs * rows; ctx.save();
  ctx.shadowColor = 'rgba(53,45,92,.28)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; ctx.beginPath(); ctx.roundRect(ox - 8, oy - 8, w + 16, h + 16, rad + 2);
  const fr = ctx.createLinearGradient(0, oy - 8, 0, oy + h + 8); fr.addColorStop(0, '#cdbff0'); fr.addColorStop(1, '#a998d9'); ctx.fillStyle = fr; ctx.fill(); ctx.restore(); ctx.save();
  ctx.beginPath(); ctx.roundRect(ox, oy, w, h, rad - 4); ctx.clip();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { ctx.fillStyle = (r + c) % 2 ? b : a; ctx.fillRect(ox + c * cs, oy + r * cs, cs, cs); }
  const sh = ctx.createLinearGradient(0, oy, 0, oy + 14); sh.addColorStop(0, 'rgba(53,45,92,.14)'); sh.addColorStop(1, 'rgba(53,45,92,0)'); ctx.fillStyle = sh; ctx.fillRect(ox, oy, w, 14);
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
