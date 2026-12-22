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
// [w20] Bàn cờ gỗ cao cấp, vẽ sẵn một lần cho mỗi cỡ/độ phân giải (trước: vẽ lại khung có shadowBlur + từng ô mỗi khung hình)
// a/b: màu ô sáng/tối – giữ màu game truyền vào; mặc định (tím nhạt cũ) đổi thành gỗ phong ấm cho có chiều sâu
const BCACHE = new Map();
export function board(ctx, ox, oy, cs, cols, rows, a = '#f3eefb', b = '#e9e1f7', rad = 12) {
  if (a === '#f3eefb' && b === '#e9e1f7') { a = '#f4e4c6'; b = '#e3c798'; }
  const t = ctx.getTransform(), sc = Math.min(3, Math.max(1, Math.hypot(t.a, t.b))), w = cs * cols, h = cs * rows, m = 22;
  const key = [ox, oy, cs, cols, rows, a, b, rad, sc.toFixed(3)].join('|'); let c = BCACHE.get(key);
  if (!c) { if (BCACHE.size > 12) BCACHE.clear(); c = document.createElement('canvas'); c.width = Math.ceil((w + 2 * m) * sc); c.height = Math.ceil((h + 2 * m) * sc); const x = c.getContext('2d'); x.scale(sc, sc); x.translate(m - ox, m - oy);
    const X = ox - 9, Y = oy - 9, FW = w + 18, FH = h + 18;
    x.save(); x.shadowColor = 'rgba(40,22,8,.35)'; x.shadowBlur = 16; x.shadowOffsetY = 6; x.fillStyle = '#6b4325'; x.beginPath(); x.roundRect(X, Y, FW, FH, rad); x.fill(); x.restore();
    const fg = x.createLinearGradient(X, Y, X + FW * 0.3, Y + FH); fg.addColorStop(0, '#9a6538'); fg.addColorStop(0.5, '#7a4b28'); fg.addColorStop(1, '#5c361b'); x.fillStyle = fg; x.beginPath(); x.roundRect(X, Y, FW, FH, rad); x.fill();
    x.strokeStyle = 'rgba(255,225,180,.35)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(X + 1.5, Y + 1.5, FW - 3, FH - 3, rad - 1.5); x.stroke();
    x.strokeStyle = 'rgba(40,20,5,.25)'; x.lineWidth = 1; for (let k = 0; k < 6; k++) { x.beginPath(); const yy = Y + 3 + k * 1.1; x.moveTo(X + rad, yy); x.lineTo(X + FW - rad, yy + Math.sin(k) * 0.8); x.stroke(); }
    x.save(); x.beginPath(); x.roundRect(ox, oy, w, h, Math.max(2, rad - 5)); x.clip();
    let sd = cols * 31 + rows * 17; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { const px = ox + q * cs, py = oy + r * cs; x.fillStyle = (r + q) % 2 ? b : a; x.fillRect(px, py, cs + 0.5, cs + 0.5);
      x.strokeStyle = (r + q) % 2 ? 'rgba(120,70,20,.10)' : 'rgba(150,100,40,.07)'; x.lineWidth = 1; const vert = (r + q) % 2 === 0; for (let k = 0; k < 4; k++) { const o = (k + 0.5 + rnd() * 0.5) * cs / 4.2; x.beginPath(); if (vert) { x.moveTo(px + o, py); x.bezierCurveTo(px + o + 2, py + cs * 0.4, px + o - 2, py + cs * 0.6, px + o + 1, py + cs); } else { x.moveTo(px, py + o); x.bezierCurveTo(px + cs * 0.4, py + o + 2, px + cs * 0.6, py + o - 2, px + cs, py + o + 1); } x.stroke(); } }
    const ig = x.createLinearGradient(0, oy, 0, oy + h); ig.addColorStop(0, 'rgba(255,255,255,.20)'); ig.addColorStop(0.45, 'rgba(255,255,255,0)'); ig.addColorStop(1, 'rgba(60,30,10,.10)'); x.fillStyle = ig; x.fillRect(ox, oy, w, h);
    const vg = x.createRadialGradient(ox + w / 2, oy + h / 2, Math.min(w, h) * 0.35, ox + w / 2, oy + h / 2, Math.hypot(w, h) * 0.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(60,30,10,.14)'); x.fillStyle = vg; x.fillRect(ox, oy, w, h);
    x.restore(); x.strokeStyle = 'rgba(40,20,5,.45)'; x.lineWidth = 2; x.beginPath(); x.roundRect(ox - 1, oy - 1, w + 2, h + 2, Math.max(2, rad - 4)); x.stroke();
    BCACHE.set(key, c); }
  ctx.drawImage(c, ox - m, oy - m, w + 2 * m, h + 2 * m);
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
