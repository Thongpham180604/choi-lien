// Chiến Hồn – đồ vật thế giới Phiêu lưu (đợt 8): quầy rèn, tàng kinh các, tiệm giáp, võ đường, bảng truy nã, đá dịch chuyển, chiếu ẩn sĩ,
// đài thách đấu, cổng đá, miếu, rương, xe hàng rong, cột kết giới, cổng trại. Vẽ tả thực (gỗ có vân, ngói, đá, vải, sắt) MỘT LẦN ra ảnh đệm theo
// ánh sáng của bản đồ (scene.light), rồi mỗi khung chỉ drawImage + vài lớp sáng động rẻ (lửa lò, đèn lồng, nến, khắc văn phát quang).
// Kèm bộ kí hiệu nét mảnh cho HUD (đồng xu, bình thuốc, ấn, bảng, cuộn, miếu…) thay cho emoji.
const RS = 2.6; // điểm ảnh đệm trên mỗi đơn vị thế giới
const SPR = new Map(); let SPRK = null;
const TAU = Math.PI * 2;
// ---------- màu ----------
const HX = new Map();
function hx(c) { let v = HX.get(c); if (v) return v; let s = String(c).replace('#', ''); if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; v = [parseInt(s.slice(0, 2), 16) || 0, parseInt(s.slice(2, 4), 16) || 0, parseInt(s.slice(4, 6), 16) || 0]; HX.set(c, v); return v; }
const h2 = (x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0');
export function mx(a, b, t) { const A = hx(a), B = hx(b); return '#' + h2(A[0] + (B[0] - A[0]) * t) + h2(A[1] + (B[1] - A[1]) * t) + h2(A[2] + (B[2] - A[2]) * t); }
export function al(c, a) { const A = hx(c); return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + (Math.round(Math.max(0, Math.min(1, a)) * 100) / 100) + ')'; }
const dk = (c, k) => mx(c, '#000000', k), lt = (c, k) => mx(c, '#ffffff', k);
// màu dữ liệu (đôi khi chói) → dịu về xám cùng độ sáng
export function calm(c, k) { const A = hx(c), l = A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15; k = k == null ? 0.5 : k; return '#' + h2(A[0] + (l - A[0]) * k) + h2(A[1] + (l - A[1]) * k) + h2(A[2] + (l - A[2]) * k); }
let rs = 1; const rnd = () => { rs = (rs * 16807) % 2147483647; return (rs - 1) / 2147483646; };
// ---------- vật liệu ----------
const WOOD = '#5a412c', WOOD_D = '#3a2a1e', WOOD_L = '#7a5a3c', IRON = '#3c3d42', STONE = '#77716a', PAPER = '#d9ceb4', INK = '#2a2420', ROPE = '#a08a5e', CLOTH = '#6e6250';
let LS = 1; // phía có đèn (+1 phải, −1 trái) – dùng để đặt vệt sáng trên cột/khối khi dựng ảnh
function lg(ctx, x0, y0, x1, y1, st) { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < st.length; i += 2) g.addColorStop(st[i], st[i + 1]); return g; }
function edge(ctx, w) { ctx.strokeStyle = 'rgba(12,9,8,0.55)'; ctx.lineWidth = w || 0.8; ctx.stroke(); }
// cột/xà gỗ: bóng trụ (sáng phía đèn), vân dọc
function beam(ctx, x, y, w, h, c, vert) {
  ctx.beginPath(); ctx.rect(x, y, w, h);
  ctx.fillStyle = vert ? lg(ctx, LS > 0 ? x : x + w, 0, LS > 0 ? x + w : x, 0, [0, dk(c, 0.45), 0.55, c, 0.85, lt(c, 0.12), 1, dk(c, 0.2)]) : lg(ctx, 0, y, 0, y + h, [0, lt(c, 0.12), 0.35, c, 1, dk(c, 0.45)]); ctx.fill(); edge(ctx, 0.6);
  ctx.strokeStyle = al(dk(c, 0.55), 0.35); ctx.lineWidth = 0.5; ctx.beginPath(); const n = Math.max(1, Math.round((vert ? w : h) / 3));
  for (let i = 1; i <= n; i++) { const u = i / (n + 1); if (vert) { const xx = x + w * u; ctx.moveTo(xx, y + 2); ctx.bezierCurveTo(xx + (rnd() - 0.5) * 1.4, y + h * 0.3, xx + (rnd() - 0.5) * 1.4, y + h * 0.7, xx, y + h - 2); } else { const yy = y + h * u; ctx.moveTo(x + 2, yy); ctx.bezierCurveTo(x + w * 0.3, yy + (rnd() - 0.5) * 1.4, x + w * 0.7, yy + (rnd() - 0.5) * 1.4, x + w - 2, yy); } } ctx.stroke();
}
// ván ghép: các tấm ngang/dọc có khe, vân, đầu đinh
function planks(ctx, x, y, w, h, c, vert, n) {
  n = n || Math.max(2, Math.round((vert ? w : h) / 9)); const s = (vert ? w : h) / n;
  for (let i = 0; i < n; i++) { const cc = mx(c, i % 2 ? '#2a2018' : '#8a6a4a', 0.06 + rnd() * 0.1); if (vert) beam(ctx, x + i * s, y, s, h, cc, false); else beam(ctx, x, y + i * s, w, s, cc, false); }
  ctx.fillStyle = 'rgba(14,10,8,0.6)'; for (let i = 0; i < n; i++) { const p = i * s + s / 2; if (vert) { ctx.fillRect(x + p - 0.6, y + 2, 1.2, 1.2); ctx.fillRect(x + p - 0.6, y + h - 3.2, 1.2, 1.2); } else { ctx.fillRect(x + 2, y + p - 0.6, 1.2, 1.2); ctx.fillRect(x + w - 3.2, y + p - 0.6, 1.2, 1.2); } }
}
// mái ngói cong: mặt mái + hàng ngói ống + diềm mái có đầu ngói tròn, góc mái vểnh
function roof(ctx, x0, x1, yr, ye, c, up) {
  up = up == null ? 8 : up; const mid = (x0 + x1) / 2, w = x1 - x0;
  ctx.beginPath(); ctx.moveTo(x0 - 4, ye - up); ctx.quadraticCurveTo(x0 + w * 0.12, ye + 2, x0 + w * 0.22, ye); ctx.lineTo(x1 - w * 0.22, ye); ctx.quadraticCurveTo(x1 - w * 0.12, ye + 2, x1 + 4, ye - up);
  ctx.quadraticCurveTo(x1 - w * 0.1, ye - (ye - yr) * 0.55, mid + w * 0.18, yr); ctx.lineTo(mid - w * 0.18, yr); ctx.quadraticCurveTo(x0 + w * 0.1, ye - (ye - yr) * 0.55, x0 - 4, ye - up); ctx.closePath();
  ctx.fillStyle = lg(ctx, 0, yr, 0, ye, [0, lt(c, 0.1), 0.6, c, 1, dk(c, 0.35)]); ctx.fill(); edge(ctx, 0.8);
  ctx.save(); ctx.clip(); ctx.lineWidth = 1.6; for (let x = x0 - 4; x < x1 + 6; x += 6.4) { const k = (x - mid) / (w / 2); ctx.strokeStyle = al(dk(c, 0.5), 0.55); ctx.beginPath(); ctx.moveTo(x + k * 4, yr - 2); ctx.quadraticCurveTo(x + k * 6, (yr + ye) / 2, x + k * 9, ye + 4); ctx.stroke(); ctx.strokeStyle = al(lt(c, 0.25), 0.28); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x + 2 + k * 4, yr - 2); ctx.quadraticCurveTo(x + 2 + k * 6, (yr + ye) / 2, x + 2 + k * 9, ye + 4); ctx.stroke(); ctx.lineWidth = 1.6; } ctx.restore();
  // nóc mái
  ctx.beginPath(); ctx.rect(mid - w * 0.2, yr - 4, w * 0.4, 5); ctx.fillStyle = lg(ctx, 0, yr - 4, 0, yr + 1, [0, lt(c, 0.12), 1, dk(c, 0.4)]); ctx.fill(); edge(ctx, 0.6);
  // diềm: dải tối + đầu ngói tròn
  ctx.fillStyle = dk(c, 0.45); ctx.beginPath(); ctx.moveTo(x0 + w * 0.18, ye - 1); ctx.lineTo(x1 - w * 0.18, ye - 1); ctx.lineTo(x1 - w * 0.18, ye + 2.6); ctx.lineTo(x0 + w * 0.18, ye + 2.6); ctx.fill();
  for (let x = x0 + w * 0.2; x < x1 - w * 0.2; x += 6.4) { ctx.fillStyle = lg(ctx, 0, ye - 1, 0, ye + 4, [0, lt(c, 0.15), 1, dk(c, 0.5)]); ctx.beginPath(); ctx.arc(x, ye + 1.2, 2.4, 0, TAU); ctx.fill(); }
}
// mái vải bạt: mép trên thẳng, mép dưới võng thành múi, nếp gấp tối/sáng xen kẽ
function awning(ctx, x0, x1, y0, y1, c, n) {
  n = n || 5; const w = (x1 - x0) / n;
  ctx.beginPath(); ctx.moveTo(x0 - 4, y0); ctx.lineTo(x1 + 4, y0); ctx.lineTo(x1, y1); for (let i = n - 1; i >= 0; i--) ctx.quadraticCurveTo(x0 + (i + 0.5) * w, y1 + 7, x0 + i * w, y1); ctx.closePath();
  ctx.fillStyle = lg(ctx, 0, y0, 0, y1 + 6, [0, dk(c, 0.3), 0.4, c, 1, lt(c, 0.06)]); ctx.fill(); edge(ctx, 0.7);
  ctx.save(); ctx.clip(); for (let i = 0; i < n; i++) { const xm = x0 + (i + 0.5) * w; ctx.fillStyle = lg(ctx, xm - w / 2, 0, xm + w / 2, 0, [0, al(dk(c, 0.5), 0.45), 0.25, 'rgba(0,0,0,0)', 0.6, al(lt(c, 0.25), 0.25), 1, al(dk(c, 0.5), 0.4)]); ctx.fillRect(xm - w / 2, y0, w, y1 - y0 + 8); }
  ctx.strokeStyle = al(dk(c, 0.5), 0.5); ctx.lineWidth = 0.6; ctx.setLineDash([1.6, 1.4]); ctx.beginPath(); ctx.moveTo(x0, y0 + 3); ctx.lineTo(x1, y0 + 3); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
}
// khối đá đẽo: góc mẻ, mặt trên sáng, vết rạn
function block(ctx, x, y, w, h, c) {
  const j = () => (rnd() - 0.5) * 1.6; ctx.beginPath(); ctx.moveTo(x + 1 + j(), y + j()); ctx.lineTo(x + w - 1 + j(), y + j()); ctx.lineTo(x + w + j() * 0.5, y + 2); ctx.lineTo(x + w + j() * 0.5, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x + j() * 0.5, y + 2); ctx.closePath();
  const cc = mx(c, rnd() < 0.5 ? '#5a5048' : '#9a948a', rnd() * 0.25); ctx.fillStyle = lg(ctx, LS > 0 ? x : x + w, y, LS > 0 ? x + w : x, y + h, [0, dk(cc, 0.35), 0.6, cc, 1, lt(cc, 0.1)]); ctx.fill(); edge(ctx, 0.6);
  ctx.fillStyle = al(lt(cc, 0.3), 0.3); ctx.fillRect(x + 1, y + 0.4, w - 2, 1.4);
  if (rnd() < 0.6) { ctx.strokeStyle = 'rgba(14,10,8,0.35)'; ctx.lineWidth = 0.5; ctx.beginPath(); const sx = x + w * (0.2 + rnd() * 0.6); ctx.moveTo(sx, y + 1); ctx.lineTo(sx + (rnd() - 0.5) * 4, y + h * 0.5); ctx.lineTo(sx + (rnd() - 0.5) * 6, y + h * 0.8); ctx.stroke(); }
}
function masonry(ctx, x, y, w, h, c, bh) { bh = bh || 9; let row = 0; for (let yy = y + h - bh; yy > y - 0.1; yy -= bh, row++) { let xx = x - (row % 2 ? bh * 0.8 : 0); while (xx < x + w) { const bw = bh * (1.4 + rnd() * 0.9), x0 = Math.max(x, xx), x1 = Math.min(x + w, xx + bw); if (x1 - x0 > 2) block(ctx, x0, Math.max(y, yy), x1 - x0, Math.min(bh, yy + bh - y), c); xx += bw; } } }
function paper(ctx, x, y, w, h, rot, face) {
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, -h / 2 + 0.6); ctx.lineTo(w / 2 - 0.4, h / 2); ctx.lineTo(-w / 2 + 0.6, h / 2 - 0.4); ctx.closePath();
  ctx.fillStyle = lg(ctx, 0, -h / 2, 0, h / 2, [0, lt(PAPER, 0.08), 1, dk(PAPER, 0.18)]); ctx.fill(); edge(ctx, 0.4);
  ctx.strokeStyle = al(INK, 0.75); ctx.lineWidth = 0.7;
  if (face) { ctx.beginPath(); ctx.ellipse(0, -h * 0.14, w * 0.18, h * 0.16, 0, 0, TAU); ctx.moveTo(-w * 0.26, h * 0.12); ctx.quadraticCurveTo(0, -h * 0.02, w * 0.26, h * 0.12); ctx.stroke(); ctx.fillStyle = al(INK, 0.6); ctx.fillRect(-w * 0.1, -h * 0.18, w * 0.06, h * 0.03); ctx.fillRect(w * 0.04, -h * 0.18, w * 0.06, h * 0.03); }
  ctx.lineWidth = 0.6; ctx.beginPath(); const y0 = face ? h * 0.22 : -h * 0.34; for (let yy = y0; yy < h / 2 - 2; yy += 2.6) { const l = w * (0.5 + rnd() * 0.3); ctx.moveTo(-l / 2, yy); ctx.lineTo(l / 2, yy); } ctx.stroke();
  if (rnd() < 0.7) { ctx.fillStyle = 'rgba(138,42,34,0.8)'; ctx.fillRect(w * 0.12, h / 2 - 5, 3.4, 3.4); }
  ctx.fillStyle = '#2a2622'; ctx.beginPath(); ctx.arc(0, -h / 2 + 1.6, 0.8, 0, TAU); ctx.fill(); ctx.restore();
}
function ironRim(ctx, x, y, w, h, c) { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fillStyle = lg(ctx, 0, y, 0, y + h, [0, lt(c || IRON, 0.25), 0.4, c || IRON, 1, dk(c || IRON, 0.5)]); ctx.fill(); edge(ctx, 0.5); }
function rivetR(ctx, x, y, r, c) { ctx.fillStyle = dk(c || IRON, 0.3); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = al(lt(c || IRON, 0.5), 0.7); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, TAU); ctx.fill(); }
function rope(ctx, x0, y0, x1, y1, sag, w) { ctx.lineCap = 'round'; ctx.strokeStyle = dk(ROPE, 0.4); ctx.lineWidth = w + 0.8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1); ctx.stroke(); ctx.strokeStyle = ROPE; ctx.lineWidth = w; ctx.stroke();
  ctx.strokeStyle = al(dk(ROPE, 0.5), 0.6); ctx.lineWidth = 0.5; ctx.beginPath(); const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.4); for (let i = 0; i <= n; i++) { const u = i / n, x = (1 - u) * (1 - u) * x0 + 2 * u * (1 - u) * (x0 + x1) / 2 + u * u * x1, y = (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * ((y0 + y1) / 2 + sag) + u * u * y1; ctx.moveTo(x - w * 0.4, y - w * 0.4); ctx.lineTo(x + w * 0.2, y + w * 0.5); } ctx.stroke(); }
function jar(ctx, x, y, r, h, c) { ctx.beginPath(); ctx.moveTo(x - r * 0.45, y - h); ctx.quadraticCurveTo(x - r * 1.2, y - h * 0.6, x - r * 0.7, y); ctx.lineTo(x + r * 0.7, y); ctx.quadraticCurveTo(x + r * 1.2, y - h * 0.6, x + r * 0.45, y - h); ctx.closePath();
  ctx.fillStyle = lg(ctx, LS > 0 ? x - r : x + r, 0, LS > 0 ? x + r : x - r, 0, [0, dk(c, 0.45), 0.6, c, 0.85, lt(c, 0.22), 1, dk(c, 0.1)]); ctx.fill(); edge(ctx, 0.6); ctx.beginPath(); ctx.ellipse(x, y - h, r * 0.48, r * 0.16, 0, 0, TAU); ctx.fillStyle = dk(c, 0.4); ctx.fill(); }
function sack(ctx, x, y, r, c) { ctx.beginPath(); ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x - r * 1.15, y - r * 1.3, x - r * 0.2, y - r * 1.6); ctx.lineTo(x - r * 0.4, y - r * 2); ctx.lineTo(x + r * 0.3, y - r * 2.05); ctx.lineTo(x + r * 0.2, y - r * 1.6); ctx.quadraticCurveTo(x + r * 1.2, y - r * 1.2, x + r, y); ctx.closePath();
  ctx.fillStyle = lg(ctx, x - r, 0, x + r, 0, [0, dk(c, LS > 0 ? 0.4 : 0), 1, dk(c, LS > 0 ? 0 : 0.4)]); ctx.fill(); edge(ctx, 0.6); ctx.strokeStyle = dk(ROPE, 0.3); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - r * 0.3, y - r * 1.62); ctx.lineTo(x + r * 0.3, y - r * 1.65); ctx.stroke(); }
// ---------- dựng ảnh đệm ----------
function bake(w, h, ax, ay, L, fn) {
  const c = document.createElement('canvas'); c.width = Math.ceil(w * RS); c.height = Math.ceil(h * RS); const ctx = c.getContext('2d'); ctx.scale(RS, RS); ctx.translate(ax, ay); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  rs = 12345; LS = L.x >= 0 ? 1 : -1; fn(ctx);
  // ánh sáng bản đồ phủ lên ảnh: phía khuất pha màu bóng, phía đèn pha màu đèn; chân vật tối dần (chạm đất)
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop'; const W = c.width, H = c.height, lx = L.x || 0, ly = L.y || 0;
  ctx.fillStyle = lg(ctx, W / 2 - lx * W * 0.6, H / 2 - ly * H * 0.6, W / 2 + lx * W * 0.6, H / 2 + ly * H * 0.6, [0, al(L.amb || '#202830', Math.min(0.5, (L.ambK || 0.4) * 0.55)), 0.5, 'rgba(0,0,0,0)', 1, al(L.key || '#ffffff', 0.12 + 0.12 * (L.k || 0.6))]); ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = lg(ctx, 0, (ay - 14) * RS, 0, ay * RS, [0, 'rgba(0,0,0,0)', 1, 'rgba(8,6,6,0.4)']); ctx.fillRect(0, 0, W, H);
  if (L.fog) { ctx.fillStyle = al(L.fog, 0.06); ctx.fillRect(0, 0, W, H); }
  ctx.globalCompositeOperation = 'source-over'; return { c, w, h, ax, ay };
}
const BUILD = {
  smith: (L) => bake(220, 200, 110, 188, L, (ctx) => {
    beam(ctx, -90, -156, 8, 156, WOOD_D, true); beam(ctx, 82, -156, 8, 156, WOOD_D, true);
    // lò rèn đá + chụp hút khói
    masonry(ctx, -74, -58, 58, 58, STONE, 10); ctx.beginPath(); ctx.moveTo(-70, -58); ctx.lineTo(-58, -104); ctx.lineTo(-34, -104); ctx.lineTo(-20, -58); ctx.closePath(); ctx.save(); ctx.clip(); masonry(ctx, -72, -106, 56, 48, '#6a645c', 8); ctx.restore(); ctx.beginPath(); ctx.moveTo(-70, -58); ctx.lineTo(-58, -104); ctx.lineTo(-34, -104); ctx.lineTo(-20, -58); edge(ctx, 0.7);
    masonry(ctx, -56, -146, 20, 42, '#5e5852', 7);
    ctx.beginPath(); ctx.moveTo(-60, -20); ctx.lineTo(-60, -38); ctx.quadraticCurveTo(-45, -48, -30, -38); ctx.lineTo(-30, -20); ctx.closePath(); ctx.fillStyle = '#120a06'; ctx.fill(); // miệng lò
    ironRim(ctx, -76, -60, 62, 3);
    // ống bễ da
    ctx.beginPath(); ctx.moveTo(-14, -24); ctx.lineTo(8, -30); ctx.lineTo(10, -14); ctx.lineTo(-14, -16); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -30, 0, -14, [0, '#5a4030', 1, '#2a1c14']); ctx.fill(); edge(ctx); ctx.strokeStyle = 'rgba(14,10,8,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (const x of [-6, 0]) { ctx.moveTo(x, -28); ctx.lineTo(x + 1, -15); } ctx.stroke(); beam(ctx, 8, -26, 14, 3, WOOD_L);
    // gốc cây + đe sắt
    ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(32, -28); ctx.lineTo(56, -28); ctx.lineTo(58, 0); ctx.closePath(); ctx.fillStyle = lg(ctx, 30, 0, 58, 0, [0, '#3a2a1c', 0.6, '#5a4230', 1, '#3a2a1c']); ctx.fill(); edge(ctx); ctx.beginPath(); ctx.ellipse(44, -28, 12, 2.6, 0, 0, TAU); ctx.fillStyle = '#7a6046'; ctx.fill(); edge(ctx, 0.5);
    ctx.beginPath(); ctx.moveTo(34, -28); ctx.lineTo(54, -28); ctx.lineTo(50, -34); ctx.lineTo(56, -38); ctx.lineTo(68, -39); ctx.quadraticCurveTo(76, -41, 82, -44); ctx.quadraticCurveTo(76, -45, 66, -46); ctx.lineTo(26, -46); ctx.lineTo(24, -40); ctx.lineTo(36, -36); ctx.closePath();
    ctx.fillStyle = lg(ctx, 0, -46, 0, -28, [0, '#8a8c92', 0.2, '#4a4c52', 1, '#1c1c20']); ctx.fill(); edge(ctx);
    // thùng tôi nước
    ctx.beginPath(); ctx.moveTo(60, 0); ctx.lineTo(58, -34); ctx.lineTo(80, -34); ctx.lineTo(78, 0); ctx.closePath(); ctx.fillStyle = lg(ctx, 58, 0, 80, 0, [0, '#2e2218', 0.6, '#5a4230', 1, '#2e2218']); ctx.fill(); edge(ctx); for (const y of [-30, -8]) ironRim(ctx, 58.4, y, 21.4, 2.2);
    // xà ngang + bạt + dụng cụ treo
    beam(ctx, -96, -160, 192, 8, WOOD); awning(ctx, -100, 100, -168, -134, CLOTH, 6);
    for (const [x, k] of [[-6, 0], [6, 1], [18, 2]]) { ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, -134); ctx.lineTo(x, -126); ctx.stroke();
      if (k === 0) { beam(ctx, x - 1, -126, 2.2, 22, WOOD_L, true); ctx.beginPath(); ctx.rect(x - 5, -106, 10, 6); ctx.fillStyle = lg(ctx, 0, -106, 0, -100, [0, '#7a7c82', 1, '#2a2a2e']); ctx.fill(); edge(ctx, 0.5); }
      else if (k === 1) { ctx.strokeStyle = '#2c2c30'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, -126); ctx.lineTo(x - 3, -98); ctx.moveTo(x, -126); ctx.lineTo(x + 3, -98); ctx.stroke(); }
      else { ctx.strokeStyle = '#3a3a40'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, -112, 7, 0, TAU); ctx.stroke(); } }
  }),
  scroll: (L) => bake(220, 220, 110, 206, L, (ctx) => {
    masonry(ctx, -84, -10, 168, 10, '#6a645c', 10);
    beam(ctx, -76, -158, 8, 148, '#4a2420', true); beam(ctx, 68, -158, 8, 148, '#4a2420', true);
    // tủ kệ ô vuông đầy đầu cuộn giấy
    ctx.beginPath(); ctx.rect(-62, -118, 80, 108); ctx.fillStyle = lg(ctx, 0, -118, 0, -10, [0, '#3a2618', 1, '#24160e']); ctx.fill(); edge(ctx);
    for (let r = 0; r < 5; r++) for (let q = 0; q < 4; q++) { const x = -58 + q * 19, y = -114 + r * 20.4; ctx.fillStyle = '#140c08'; ctx.fillRect(x, y, 17, 18);
      const n = 2 + ((r * 3 + q) % 3); for (let k = 0; k < n; k++) { const cx = x + 4 + (k % 3) * 4.8 + (k > 2 ? 2 : 0), cy = y + 14 - ((k / 3) | 0) * 5.6, cc = ['#cfc2a4', '#b8a888', '#c8b090', '#a89878'][(k + r + q) % 4]; ctx.fillStyle = cc; ctx.beginPath(); ctx.arc(cx, cy, 2.3, 0, TAU); ctx.fill(); ctx.fillStyle = dk(cc, 0.45); ctx.beginPath(); ctx.arc(cx, cy, 0.8, 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y, 17, 3); }
    beam(ctx, -64, -120, 84, 4, '#4a2e1c'); beam(ctx, -64, -12, 84, 4, '#4a2e1c'); beam(ctx, -64, -120, 4, 110, '#4a2e1c', true); beam(ctx, 16, -120, 4, 110, '#4a2e1c', true);
    // bàn thấp + cuộn mở + nghiên mực
    beam(ctx, 26, -30, 40, 4, WOOD); beam(ctx, 29, -26, 3, 16, WOOD_D, true); beam(ctx, 60, -26, 3, 16, WOOD_D, true);
    ctx.beginPath(); ctx.rect(30, -33, 26, 3.4); ctx.fillStyle = PAPER; ctx.fill(); edge(ctx, 0.4); ctx.fillStyle = '#b8a888'; ctx.fillRect(28.6, -34, 2.6, 5); ctx.fillRect(55.4, -34, 2.6, 5); ctx.fillStyle = '#1c1a1a'; ctx.fillRect(58, -33.6, 6, 3.6);
    // tranh chữ treo
    ctx.beginPath(); ctx.rect(38, -142, 18, 56); ctx.fillStyle = lg(ctx, 0, -142, 0, -86, [0, '#d4c8ac', 1, '#b8a888']); ctx.fill(); edge(ctx, 0.5); ctx.fillStyle = '#3a2a20'; ctx.fillRect(36, -144, 22, 2.6); ctx.fillRect(36, -87, 22, 2.6);
    ctx.strokeStyle = al(INK, 0.85); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(44, -134); ctx.quadraticCurveTo(50, -130, 47, -122); ctx.moveTo(43, -116); ctx.lineTo(51, -114); ctx.moveTo(47, -112); ctx.quadraticCurveTo(45, -102, 49, -96); ctx.stroke(); ctx.fillStyle = 'rgba(138,42,34,0.85)'; ctx.fillRect(49, -93, 3.4, 3.4);
    roof(ctx, -98, 98, -200, -156, '#3e4248', 10); beam(ctx, -84, -160, 168, 6, '#4a2420');
  }),
  armor: (L) => bake(220, 200, 110, 188, L, (ctx) => {
    beam(ctx, -90, -150, 8, 150, WOOD_D, true); beam(ctx, 82, -150, 8, 150, WOOD_D, true);
    // giá vũ khí chữ A: giáo, đao có vỏ
    ctx.save(); ctx.translate(-48, 0); beam(ctx, -26, -76, 52, 4, WOOD); for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 24, 0); ctx.rotate(s * 0.1); beam(ctx, -2, -82, 4, 82, WOOD_D, true); ctx.restore(); }
    for (const [x, len, k] of [[-18, 150, 'spear'], [-8, 120, 'sword'], [2, 140, 'spear'], [12, 104, 'sword'], [20, 132, 'spear']]) { ctx.save(); ctx.translate(x, -2); ctx.rotate(-0.08 + (x % 3) * 0.02);
      if (k === 'spear') { beam(ctx, -1.2, -len, 2.4, len, '#6a4a30', true); ctx.beginPath(); ctx.moveTo(-2, -len); ctx.lineTo(0, -len - 16); ctx.lineTo(2, -len); ctx.closePath(); ctx.fillStyle = lg(ctx, -2, 0, 2, 0, [0, '#4a4c52', 0.5, '#b8bcc2', 1, '#5a5c62']); ctx.fill(); edge(ctx, 0.4); ironRim(ctx, -1.8, -len, 3.6, 3); }
      else { ctx.beginPath(); ctx.rect(-2.2, -len + 22, 4.4, len - 24); ctx.fillStyle = lg(ctx, -2.2, 0, 2.2, 0, [0, '#1a1414', 0.5, '#3a2a26', 1, '#1a1414']); ctx.fill(); edge(ctx, 0.4); ctx.fillStyle = '#2a2420'; ctx.fillRect(-1.8, -len, 3.6, 20); ctx.strokeStyle = 'rgba(200,190,170,0.5)'; ctx.lineWidth = 0.5; ctx.beginPath(); for (let y = -len + 2; y < -len + 19; y += 3) { ctx.moveTo(-1.8, y); ctx.lineTo(1.8, y + 1.5); } ctx.stroke(); ctx.fillStyle = '#6a5a3a'; ctx.fillRect(-4, -len + 20, 8, 2.4); }
      ctx.restore(); } ctx.restore();
    // giá giáp: giáp lá ghép dây, vai, mũ trụ
    ctx.save(); ctx.translate(-2, 0); beam(ctx, -2, -150, 4, 150, WOOD_D, true); beam(ctx, -14, -2, 28, 3, WOOD_D); beam(ctx, -26, -124, 52, 4, WOOD_D);
    const LAM = '#4a4a50', LACE = '#6a2e24'; for (let r = 0; r < 6; r++) { const y = -120 + r * 10, w = 34 - Math.abs(r - 2) * 2.4; ctx.beginPath(); ctx.rect(-w / 2, y, w, 10.4); ctx.fillStyle = lg(ctx, 0, y, 0, y + 10.4, [0, '#7a7c84', 0.3, LAM, 1, '#202024']); ctx.fill(); edge(ctx, 0.5);
      ctx.strokeStyle = al(LACE, 0.9); ctx.lineWidth = 0.7; ctx.beginPath(); for (let x = -w / 2 + 3; x < w / 2; x += 3.4) { ctx.moveTo(x, y + 1); ctx.lineTo(x, y + 9); } ctx.stroke(); }
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 15, -124); ctx.quadraticCurveTo(s * 30, -124, s * 30, -100); ctx.lineTo(s * 18, -98); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -124, 0, -98, [0, '#6a6c74', 1, '#1c1c20']); ctx.fill(); edge(ctx, 0.6); ctx.strokeStyle = al(LACE, 0.8); ctx.lineWidth = 0.6; ctx.beginPath(); for (let k = 0; k < 3; k++) { ctx.moveTo(s * (16 + k * 4), -122 + k); ctx.lineTo(s * (19 + k * 4), -100); } ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-12, -128); ctx.quadraticCurveTo(-13, -150, 0, -150); ctx.quadraticCurveTo(13, -150, 12, -128); ctx.lineTo(16, -124); ctx.lineTo(-16, -124); ctx.closePath(); ctx.fillStyle = lg(ctx, LS > 0 ? -12 : 12, 0, LS > 0 ? 12 : -12, 0, [0, '#1c1c20', 0.6, '#55575e', 0.85, '#9a9ca2', 1, '#3a3a40']); ctx.fill(); edge(ctx, 0.6); for (let k = -2; k <= 2; k++) rivetR(ctx, k * 4.4, -134 + Math.abs(k) * 1.4, 0.7);
    ctx.restore();
    // khiên dựa cột
    ctx.save(); ctx.translate(74, -26); ctx.rotate(0.12); ctx.beginPath(); ctx.ellipse(0, 0, 13, 22, 0, 0, TAU); ctx.fillStyle = lg(ctx, -13, 0, 13, 0, [0, '#2a1c14', 0.6, '#5a3e28', 1, '#3a2a1c']); ctx.fill(); edge(ctx); ctx.strokeStyle = '#3c3d42'; ctx.lineWidth = 2; ctx.stroke(); rivetR(ctx, 0, 0, 3.4); ctx.restore();
    beam(ctx, -96, -154, 192, 8, WOOD); awning(ctx, -100, 100, -162, -132, '#3a3e44', 6);
  }),
  train: (L) => bake(220, 200, 110, 188, L, (ctx) => {
    beam(ctx, -90, -150, 8, 150, WOOD_D, true); beam(ctx, 82, -150, 8, 150, WOOD_D, true);
    // mộc nhân: thân gỗ tròn, ba tay và một chân, chân đế hai thanh ngang
    ctx.save(); ctx.translate(-48, 0); beam(ctx, -30, -46, 60, 4, WOOD_D); beam(ctx, -30, -12, 60, 4, WOOD_D);
    ctx.beginPath(); ctx.rect(-9, -124, 18, 118); ctx.fillStyle = lg(ctx, LS > 0 ? -9 : 9, 0, LS > 0 ? 9 : -9, 0, [0, '#2a1c12', 0.55, '#6a4a30', 0.8, '#8a6644', 1, '#3a2818']); ctx.fill(); edge(ctx); ctx.beginPath(); ctx.ellipse(0, -124, 9, 2.2, 0, 0, TAU); ctx.fillStyle = '#7a5a3c'; ctx.fill(); edge(ctx, 0.4);
    ctx.strokeStyle = 'rgba(20,12,8,0.4)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (const x of [-4, 2, 6]) { ctx.moveTo(x, -122); ctx.bezierCurveTo(x - 1, -90, x + 1, -50, x, -8); } ctx.stroke();
    for (const [y, a, l] of [[-96, -0.25, 26], [-94, 0.18, 24], [-74, 0.05, 22]]) { ctx.save(); ctx.translate(6, y); ctx.rotate(a); beam(ctx, 0, -2.2, l, 4.4, '#6a4a30'); ctx.restore(); }
    ctx.save(); ctx.translate(6, -44); ctx.rotate(0.5); beam(ctx, 0, -2.6, 24, 5.2, '#6a4a30'); ctx.translate(24, 0); ctx.rotate(1.1); beam(ctx, 0, -2.6, 16, 5.2, '#5a3e28'); ctx.restore(); ctx.restore();
    // trụ đấm quấn dây rơm
    ctx.save(); ctx.translate(-6, 0); beam(ctx, -3, -96, 6, 96, WOOD_L, true); ctx.fillStyle = lg(ctx, -5, 0, 5, 0, [0, '#6a5a3a', 0.6, '#b8a070', 1, '#6a5a3a']); ctx.fillRect(-4.6, -96, 9.2, 22); ctx.strokeStyle = 'rgba(40,30,16,0.6)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let y = -94; y < -74; y += 2.2) { ctx.moveTo(-4.6, y); ctx.lineTo(4.6, y + 1.2); } ctx.stroke(); ctx.restore();
    // giá côn gậy
    beam(ctx, 56, -60, 24, 4, WOOD); beam(ctx, 56, -18, 24, 4, WOOD); for (const x of [59, 65, 71, 77]) beam(ctx, x - 1.4, -126 + (x % 5), 2.8, 124 - (x % 5), '#7a5a38', true);
    // mái ván + cờ vải treo (ấn tròn thêu)
    beam(ctx, -96, -154, 192, 7, WOOD); ctx.save(); ctx.beginPath(); ctx.moveTo(-104, -150); ctx.lineTo(104, -150); ctx.lineTo(96, -172); ctx.lineTo(-96, -172); ctx.closePath(); ctx.clip(); planks(ctx, -104, -172, 208, 22, '#5a4634', true, 26); ctx.restore(); ctx.beginPath(); ctx.moveTo(-104, -150); ctx.lineTo(104, -150); ctx.lineTo(96, -172); ctx.lineTo(-96, -172); ctx.closePath(); edge(ctx);
    ctx.beginPath(); ctx.moveTo(26, -147); ctx.lineTo(52, -147); ctx.lineTo(52, -96); ctx.lineTo(39, -102); ctx.lineTo(26, -96); ctx.closePath(); ctx.fillStyle = lg(ctx, 26, 0, 52, 0, [0, '#3a1814', 0.5, '#5a2620', 1, '#3a1814']); ctx.fill(); edge(ctx, 0.6);
    ctx.strokeStyle = 'rgba(214,196,160,0.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(39, -126, 7, 0.3, TAU - 0.2); ctx.stroke();
  }),
  bounty: (L) => bake(160, 200, 80, 188, L, (ctx) => {
    beam(ctx, -50, -150, 7, 150, WOOD_D, true); beam(ctx, 43, -150, 7, 150, WOOD_D, true);
    ctx.save(); ctx.beginPath(); ctx.rect(-60, -134, 120, 72); ctx.clip(); planks(ctx, -60, -134, 120, 72, '#5e4632', false, 6); ctx.restore(); ctx.beginPath(); ctx.rect(-60, -134, 120, 72); edge(ctx);
    beam(ctx, -64, -138, 128, 5, WOOD_D); beam(ctx, -64, -64, 128, 5, WOOD_D);
    const SH = [[-54, -128, 22, 28, -0.05, true], [-28, -126, 24, 30, 0.04, true], [0, -130, 22, 26, -0.02, false], [26, -127, 24, 31, 0.06, true], [-44, -96, 26, 26, 0.03, false], [-12, -94, 22, 24, -0.06, false], [18, -93, 30, 24, 0.02, false]];
    for (const [x, y, w, h, r, f] of SH) paper(ctx, x, y, w, h, r, f);
    // mái đầu hồi lợp ván
    ctx.beginPath(); ctx.moveTo(-74, -142); ctx.lineTo(0, -168); ctx.lineTo(74, -142); ctx.lineTo(70, -138); ctx.lineTo(0, -162); ctx.lineTo(-70, -138); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -168, 0, -138, [0, '#5a4634', 1, '#2a1e14']); ctx.fill(); edge(ctx);
    ctx.save(); ctx.beginPath(); ctx.moveTo(-74, -142); ctx.lineTo(0, -168); ctx.lineTo(74, -142); ctx.lineTo(70, -138); ctx.lineTo(0, -162); ctx.lineTo(-70, -138); ctx.closePath(); ctx.clip(); ctx.strokeStyle = 'rgba(14,10,8,0.45)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let x = -74; x < 74; x += 5) { ctx.moveTo(x, -170); ctx.lineTo(x, -136); } ctx.stroke(); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-50, -10); ctx.lineTo(50, -10); ctx.lineTo(50, -6); ctx.lineTo(-50, -6); edge(ctx, 0.4);
  }),
  way: (L) => bake(100, 210, 50, 200, L, (ctx) => {
    block(ctx, -38, -14, 76, 14, '#625c56'); block(ctx, -30, -22, 60, 9, '#6e6862');
    ctx.beginPath(); ctx.moveTo(-21, -22); ctx.lineTo(-17, -150); ctx.quadraticCurveTo(0, -168, 17, -150); ctx.lineTo(21, -22); ctx.closePath();
    ctx.fillStyle = lg(ctx, LS > 0 ? -21 : 21, 0, LS > 0 ? 21 : -21, 0, [0, '#3a3836', 0.55, '#6e6a64', 0.85, '#8a8680', 1, '#4a4844']); ctx.fill(); edge(ctx);
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(14,10,8,0.3)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let k = 0; k < 6; k++) { const y = -40 - k * 19 + rnd() * 6; ctx.moveTo(-22, y); ctx.lineTo(-6 + rnd() * 10, y + rnd() * 4 - 2); } ctx.stroke();
    ctx.fillStyle = 'rgba(70,84,50,0.55)'; for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.ellipse(-18 + rnd() * 36, -24 - rnd() * 26, 1.6 + rnd() * 3, 1 + rnd() * 2, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(190,190,170,0.18)'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.ellipse(-14 + rnd() * 28, -60 - rnd() * 80, 2 + rnd() * 3, 1.4 + rnd() * 2, 0, 0, TAU); ctx.fill(); } ctx.restore();
    // hoa văn khắc chìm (rãnh tối; lớp phát sáng vẽ động)
    ctx.strokeStyle = 'rgba(10,8,8,0.6)'; ctx.lineWidth = 1.6; waystoneGlyph(ctx); ctx.strokeStyle = 'rgba(200,196,186,0.2)'; ctx.lineWidth = 0.6; ctx.save(); ctx.translate(0.6, 0.8); waystoneGlyph(ctx); ctx.restore();
  }),
  sage: (L) => bake(170, 150, 85, 140, L, (ctx) => {
    // chiếu cói
    ctx.beginPath(); ctx.moveTo(-64, 0); ctx.lineTo(-56, -8); ctx.lineTo(60, -8); ctx.lineTo(66, 0); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -8, 0, 0, [0, '#8a7a50', 1, '#5a4c30']); ctx.fill(); edge(ctx, 0.6);
    ctx.strokeStyle = 'rgba(40,30,16,0.45)'; ctx.lineWidth = 0.5; ctx.beginPath(); for (let x = -60; x < 64; x += 2.4) { ctx.moveTo(x, -7.6); ctx.lineTo(x + 1.6, -0.4); } ctx.stroke(); ctx.fillStyle = '#3a2a1c'; ctx.fillRect(-64, -1.6, 130, 1.6);
    // bồ đoàn
    ctx.beginPath(); ctx.ellipse(-6, -9, 15, 4.6, 0, 0, TAU); ctx.fillStyle = lg(ctx, 0, -14, 0, -4, [0, '#5a4a3e', 1, '#2a2018']); ctx.fill(); edge(ctx, 0.5);
    // bàn trà + ấm + chén
    beam(ctx, 22, -22, 34, 4, WOOD); beam(ctx, 24, -18, 3, 10, WOOD_D, true); beam(ctx, 51, -18, 3, 10, WOOD_D, true);
    ctx.beginPath(); ctx.ellipse(34, -28, 6.6, 6, 0, Math.PI, 0); ctx.lineTo(40.6, -22); ctx.lineTo(27.4, -22); ctx.closePath(); ctx.fillStyle = lg(ctx, 27, 0, 41, 0, [0, '#2a2420', 0.6, '#5a4a40', 1, '#2a2420']); ctx.fill(); edge(ctx, 0.5); ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(40, -27); ctx.quadraticCurveTo(45, -30, 46, -34); ctx.stroke(); ctx.beginPath(); ctx.arc(34, -35, 1.4, 0, TAU); ctx.fillStyle = '#2a2420'; ctx.fill();
    for (const x of [46, 51]) { ctx.beginPath(); ctx.moveTo(x - 2.4, -26); ctx.lineTo(x + 2.4, -26); ctx.lineTo(x + 1.6, -22); ctx.lineTo(x - 1.6, -22); ctx.closePath(); ctx.fillStyle = '#c8bca4'; ctx.fill(); edge(ctx, 0.4); }
    // cột đèn lồng giấy (ánh sáng vẽ động)
    beam(ctx, -60, -132, 3.4, 132, WOOD_D, true); beam(ctx, -66, -6, 16, 6, WOOD_D);
    ctx.beginPath(); ctx.rect(-68, -130, 18.6, 2); ctx.fillStyle = '#1c1410'; ctx.fill(); ctx.beginPath(); ctx.moveTo(-67, -128); ctx.quadraticCurveTo(-71, -116, -67, -104); ctx.lineTo(-51, -104); ctx.quadraticCurveTo(-47, -116, -51, -128); ctx.closePath(); ctx.fillStyle = '#c8a070'; ctx.fill(); edge(ctx, 0.5);
    ctx.strokeStyle = 'rgba(60,36,20,0.5)'; ctx.lineWidth = 0.5; ctx.beginPath(); for (let y = -125; y < -105; y += 3.4) { ctx.moveTo(-68, y); ctx.lineTo(-50, y); } ctx.stroke(); ctx.fillStyle = '#1c1410'; ctx.fillRect(-66, -104, 14.6, 2);
  }),
  altar: (L) => bake(150, 180, 75, 170, L, (ctx) => {
    block(ctx, -56, -14, 112, 14, '#5e5852'); block(ctx, -46, -40, 92, 26, '#6a645e'); block(ctx, -38, -52, 76, 12, '#77716a');
    ctx.strokeStyle = 'rgba(10,8,8,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.rect(-30, -36, 60, 18); ctx.stroke();
    // lư đồng ba chân
    for (const x of [-14, 0, 14]) { ctx.strokeStyle = '#2a2016'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x * 0.7, -64); ctx.lineTo(x, -52); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-20, -76); ctx.lineTo(20, -76); ctx.quadraticCurveTo(18, -60, 0, -60); ctx.quadraticCurveTo(-18, -60, -20, -76); ctx.closePath(); ctx.fillStyle = lg(ctx, LS > 0 ? -20 : 20, 0, LS > 0 ? 20 : -20, 0, [0, '#2a1e12', 0.6, '#6a5232', 0.85, '#9a7a48', 1, '#3a2a18']); ctx.fill(); edge(ctx); ironRim(ctx, -21, -78, 42, 3, '#5a4428');
    for (const s of [-1, 1]) { ctx.strokeStyle = '#4a3820'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(s * 22, -72, 3, 0, TAU); ctx.stroke(); }
    // cờ đuôi nheo trên cán
    beam(ctx, 44, -150, 3, 138, WOOD_D, true); ctx.beginPath(); ctx.moveTo(47, -146); ctx.lineTo(70, -142); ctx.lineTo(66, -100); ctx.lineTo(47, -104); ctx.closePath(); ctx.fillStyle = lg(ctx, 47, 0, 70, 0, [0, '#3a1612', 1, '#5a2420']); ctx.fill(); edge(ctx, 0.5);
    ctx.strokeStyle = 'rgba(176,140,80,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(58, -124, 6, 0, TAU); ctx.moveTo(58, -130); ctx.lineTo(58, -118); ctx.stroke();
  }),
  portal: (L) => bake(220, 270, 110, 260, L, (ctx) => {
    for (const s of [-1, 1]) { const x = s * 66 - 11; block(ctx, x - 6, -14, 34, 14, '#5e5852'); ctx.beginPath(); ctx.rect(x, -226, 22, 212); ctx.fillStyle = lg(ctx, LS > 0 ? x : x + 22, 0, LS > 0 ? x + 22 : x, 0, [0, '#34322e', 0.55, '#6a665e', 0.85, '#86827a', 1, '#44423e']); ctx.fill(); edge(ctx);
      ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(12,10,8,0.3)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let y = -210; y < -14; y += 26 + rnd() * 10) { ctx.moveTo(x, y); ctx.lineTo(x + 22, y + rnd() * 2); } ctx.stroke(); ctx.fillStyle = 'rgba(70,84,50,0.5)'; for (let k = 0; k < 10; k++) { ctx.beginPath(); ctx.ellipse(x + rnd() * 22, -16 - rnd() * 50, 2 + rnd() * 2, 1.2 + rnd(), 0, 0, TAU); ctx.fill(); } ctx.restore(); }
    beam(ctx, -84, -200, 168, 10, '#5e5a54');
    ctx.beginPath(); ctx.moveTo(-104, -236); ctx.quadraticCurveTo(0, -226, 104, -236); ctx.lineTo(98, -222); ctx.quadraticCurveTo(0, -214, -98, -222); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -236, 0, -214, [0, '#8a867e', 0.4, '#5e5a54', 1, '#2e2c28']); ctx.fill(); edge(ctx);
    block(ctx, -8, -222, 16, 22, '#6a665e');
  }),
  shrine: (L, acc) => bake(120, 160, 60, 150, L, (ctx) => {
    block(ctx, -40, -12, 80, 12, '#5e5852'); block(ctx, -32, -20, 64, 9, '#6a645e');
    ctx.beginPath(); ctx.rect(-24, -82, 48, 62); ctx.fillStyle = lg(ctx, LS > 0 ? -24 : 24, 0, LS > 0 ? 24 : -24, 0, [0, '#3e3a36', 0.6, '#706a62', 1, '#5a5650']); ctx.fill(); edge(ctx);
    ctx.beginPath(); ctx.moveTo(-12, -30); ctx.lineTo(-12, -60); ctx.quadraticCurveTo(0, -70, 12, -60); ctx.lineTo(12, -30); ctx.closePath(); ctx.fillStyle = '#0e0a08'; ctx.fill(); edge(ctx, 0.5);
    ctx.beginPath(); ctx.moveTo(-42, -80); ctx.quadraticCurveTo(-20, -86, -8, -104); ctx.lineTo(8, -104); ctx.quadraticCurveTo(20, -86, 42, -80); ctx.lineTo(38, -74); ctx.lineTo(-38, -74); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -104, 0, -74, [0, '#7a766e', 1, '#34302c']); ctx.fill(); edge(ctx);
    ctx.fillStyle = 'rgba(70,84,50,0.55)'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.ellipse(-36 + rnd() * 72, -78 - rnd() * 8, 2 + rnd() * 3, 1 + rnd(), 0, 0, TAU); ctx.fill(); }
    // dây thừng + dải vải màu của miếu
    rope(ctx, -26, -74, 26, -74, 5, 2.2); ctx.fillStyle = mx(calm(acc || '#a04030', 0.55), '#2a2420', 0.25); ctx.beginPath(); ctx.moveTo(-5, -70); ctx.lineTo(5, -70); ctx.lineTo(4, -48); ctx.lineTo(0, -51); ctx.lineTo(-4, -48); ctx.closePath(); ctx.fill(); edge(ctx, 0.4);
    ctx.fillStyle = PAPER; for (const x of [-16, 14]) { ctx.beginPath(); ctx.moveTo(x, -72); ctx.lineTo(x + 3, -66); ctx.lineTo(x, -62); ctx.lineTo(x + 3, -56); ctx.lineTo(x + 1, -56); ctx.lineTo(x - 2, -62); ctx.lineTo(x + 1, -66); ctx.lineTo(x - 2, -72); ctx.closePath(); ctx.fill(); }
    // bát hương + chén lễ
    ctx.beginPath(); ctx.moveTo(-8, -20); ctx.lineTo(8, -20); ctx.lineTo(6, -26); ctx.lineTo(-6, -26); ctx.closePath(); ctx.fillStyle = '#5a4a32'; ctx.fill(); edge(ctx, 0.4); ctx.strokeStyle = '#8a3a2a'; ctx.lineWidth = 0.6; ctx.beginPath(); for (const x of [-2, 0, 2]) { ctx.moveTo(x, -26); ctx.lineTo(x * 1.5, -38); } ctx.stroke();
  }),
  cart: (L) => bake(200, 170, 100, 160, L, (ctx) => {
    // càng xe
    ctx.save(); ctx.translate(46, -40); ctx.rotate(0.22); beam(ctx, 0, -2, 54, 4, WOOD); ctx.restore();
    // thùng xe
    ctx.save(); ctx.beginPath(); ctx.rect(-60, -62, 110, 26); ctx.clip(); planks(ctx, -60, -62, 110, 26, '#5a4230', false, 3); ctx.restore(); ctx.beginPath(); ctx.rect(-60, -62, 110, 26); edge(ctx); ironRim(ctx, -61, -38, 112, 3);
    // mái bạt trên hai cột
    beam(ctx, -58, -126, 4, 64, WOOD_D, true); beam(ctx, 44, -126, 4, 64, WOOD_D, true);
    // hàng hoá: chum, bao tải, hòm, bó vải
    jar(ctx, -44, -62, 9, 20, '#7a5a3a'); jar(ctx, -28, -62, 7, 15, '#4a5a4a'); sack(ctx, -10, -62, 9, '#8a7a5a'); jar(ctx, 8, -62, 8, 22, '#6a4a3a');
    ctx.beginPath(); ctx.rect(18, -78, 22, 16); ctx.fillStyle = lg(ctx, 0, -78, 0, -62, [0, '#4a3424', 1, '#2a1c12']); ctx.fill(); edge(ctx, 0.5); ironRim(ctx, 18, -78, 22, 2.2, '#6a5a3a');
    ctx.beginPath(); ctx.ellipse(30, -84, 11, 5, 0, 0, TAU); ctx.fillStyle = lg(ctx, 0, -89, 0, -79, [0, '#6a7a8a', 1, '#2a3440']); ctx.fill(); edge(ctx, 0.5);
    awning(ctx, -70, 58, -136, -114, '#8a7e66', 5);
    // bánh xe nan gỗ
    const wx = -4, wy = -24, R = 24; ctx.beginPath(); ctx.arc(wx, wy, R, 0, TAU); ctx.arc(wx, wy, R - 4, 0, TAU, true); ctx.fillStyle = lg(ctx, wx - R, 0, wx + R, 0, [0, '#2a1c12', 0.6, '#5a4230', 1, '#2a1c12']); ctx.fill(); edge(ctx, 0.6);
    ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 2.4; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; ctx.moveTo(wx + Math.cos(a) * 4, wy + Math.sin(a) * 4); ctx.lineTo(wx + Math.cos(a) * (R - 3), wy + Math.sin(a) * (R - 3)); } ctx.stroke();
    ctx.strokeStyle = IRON; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(wx, wy, R, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(wx, wy, 5, 0, TAU); ctx.fillStyle = '#2a2a2e'; ctx.fill(); rivetR(ctx, wx, wy, 2);
    // đèn lồng treo đầu cột (ánh sáng vẽ động)
    ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(49, -114); ctx.lineTo(56, -112); ctx.lineTo(56, -106); ctx.stroke(); ctx.beginPath(); ctx.ellipse(56, -99, 5, 7, 0, 0, TAU); ctx.fillStyle = '#b88a5a'; ctx.fill(); edge(ctx, 0.5);
  }),
  pillar: (L) => bake(60, 240, 30, 230, L, (ctx) => {
    block(ctx, -22, -14, 44, 14, '#5a5650'); ctx.beginPath(); ctx.rect(-14, -200, 28, 186); ctx.fillStyle = lg(ctx, LS > 0 ? -14 : 14, 0, LS > 0 ? 14 : -14, 0, [0, '#2e2c2a', 0.55, '#5e5a54', 0.85, '#7a766e', 1, '#3a3834']); ctx.fill(); edge(ctx);
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(12,10,8,0.3)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let y = -186; y < -14; y += 24) { ctx.moveTo(-14, y); ctx.lineTo(14, y + 1); } ctx.stroke(); ctx.restore();
    block(ctx, -20, -214, 40, 14, '#6a665e'); block(ctx, -16, -222, 32, 8, '#77716a');
  }),
  campgate: (L) => bake(130, 200, 65, 190, L, (ctx) => {
    beam(ctx, -50, -150, 8, 150, '#4a3424', true); beam(ctx, 42, -150, 8, 150, '#4a3424', true); beam(ctx, -60, -160, 120, 7, '#4a3424');
    rope(ctx, -46, -138, 46, -138, 12, 4.4);
    ctx.fillStyle = PAPER; for (const x of [-24, 0, 24]) { const y = -134 + (x === 0 ? 4 : 0); ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x + 3, y); ctx.lineTo(x + 3, y + 7); ctx.lineTo(x + 6, y + 7); ctx.lineTo(x + 6, y + 15); ctx.lineTo(x + 2, y + 15); ctx.lineTo(x + 2, y + 9); ctx.lineTo(x - 2, y + 9); ctx.closePath(); ctx.fill(); edge(ctx, 0.3); }
  }),
  // ---------- đợt 9: đồ vật của các bãi quái ngoài đồng ----------
  campfire: (L) => bake(150, 70, 75, 62, L, (ctx) => { // đống lửa trại: vòng đá, củi chéo, kiềng ba chân treo nồi, cuộn chăn, bao tải
    ctx.beginPath(); ctx.ellipse(0, -2, 26, 5, 0, 0, TAU); ctx.fillStyle = 'rgba(30,24,20,0.55)'; ctx.fill(); // tro
    for (let k = 0; k < 9; k++) { const a = Math.PI + (k / 8) * Math.PI, x = Math.cos(a) * 24, y = -2 + Math.sin(a) * -3.6 - 1; ctx.beginPath(); ctx.ellipse(x, y, 5.4 + rnd() * 2, 3.6 + rnd(), 0, 0, TAU); const c = mx(STONE, '#4a4440', rnd() * 0.5); ctx.fillStyle = lg(ctx, 0, y - 4, 0, y + 3, [0, lt(c, 0.15), 1, dk(c, 0.4)]); ctx.fill(); edge(ctx, 0.5); }
    for (const [a, l, c] of [[0.35, 34, '#4a3424'], [-0.4, 32, '#5a412c'], [0.05, 26, '#3a2a1e']]) { ctx.save(); ctx.translate(0, -5); ctx.rotate(a); beam(ctx, -l / 2, -2.4, l, 4.8, c); ctx.fillStyle = '#1a120c'; ctx.beginPath(); ctx.arc(l / 2 - 1, 0, 2.2, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = 'rgba(160,60,20,0.55)'; ctx.beginPath(); ctx.ellipse(0, -5, 9, 2.4, 0, 0, TAU); ctx.fill(); // than hồng
    ctx.strokeStyle = WOOD_D; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(0, -46); ctx.lineTo(20, 0); ctx.moveTo(0, -46); ctx.lineTo(3, 0); ctx.stroke(); // kiềng
    ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, -32); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -32); ctx.lineTo(8, -32); ctx.quadraticCurveTo(10, -22, 0, -20); ctx.quadraticCurveTo(-10, -22, -8, -32); ctx.fillStyle = lg(ctx, -8, 0, 8, 0, [0, '#1c1c20', 0.6, '#4a4a50', 1, '#1c1c20']); ctx.fill(); edge(ctx, 0.5);
    // cuộn chăn + bao tải bên cạnh
    ctx.beginPath(); ctx.ellipse(46, -6, 16, 6, 0, 0, TAU); ctx.fillStyle = lg(ctx, 0, -12, 0, 0, [0, '#6a5a44', 1, '#3a3024']); ctx.fill(); edge(ctx, 0.5); ctx.strokeStyle = ROPE; ctx.lineWidth = 1; ctx.beginPath(); for (const x of [38, 54]) { ctx.moveTo(x, -12); ctx.lineTo(x, 0); } ctx.stroke();
    sack(ctx, -48, 0, 8, '#7a6a4a'); jar(ctx, -60, 0, 5, 12, '#5a4030');
  }),
  den: (L) => bake(170, 70, 85, 64, L, (ctx) => { // hang sói: đá tảng, xương vương vãi
    const rock = (x, w, h, c) => { ctx.beginPath(); ctx.moveTo(x - w / 2, 0); ctx.lineTo(x - w * 0.42, -h * 0.6); ctx.quadraticCurveTo(x - w * 0.2, -h * 1.05, x + w * 0.05, -h); ctx.quadraticCurveTo(x + w * 0.4, -h * 0.9, x + w / 2, -h * 0.35); ctx.lineTo(x + w / 2, 0); ctx.closePath(); ctx.fillStyle = lg(ctx, LS > 0 ? x - w / 2 : x + w / 2, -h, LS > 0 ? x + w / 2 : x - w / 2, 0, [0, dk(c, 0.45), 0.6, c, 1, lt(c, 0.12)]); ctx.fill(); edge(ctx, 0.7);
      ctx.strokeStyle = 'rgba(14,10,8,0.3)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x - w * 0.1, -h * 0.9); ctx.lineTo(x, -h * 0.5); ctx.lineTo(x - w * 0.15, -h * 0.2); ctx.stroke(); };
    rock(-50, 56, 40, '#6a645c'); rock(-14, 40, 26, '#5e5852'); rock(48, 46, 30, '#706a62');
    ctx.lineCap = 'round'; for (const [x, a, l] of [[6, 0.2, 16], [18, -0.5, 12], [-30, 0.9, 10], [28, 1.3, 14], [-2, -1.1, 9]]) { ctx.save(); ctx.translate(x, -2); ctx.rotate(a); ctx.strokeStyle = '#4a4438'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-l / 2, 0); ctx.lineTo(l / 2, 0); ctx.stroke(); ctx.strokeStyle = '#cfc4ac'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = '#d8cdb4'; for (const e of [-l / 2, l / 2]) { ctx.beginPath(); ctx.arc(e, -0.8, 1.6, 0, TAU); ctx.arc(e, 0.8, 1.6, 0, TAU); ctx.fill(); } ctx.restore(); }
    ctx.beginPath(); ctx.ellipse(-4, -4, 5, 4, 0, 0, TAU); ctx.fillStyle = '#c8bca2'; ctx.fill(); edge(ctx, 0.4); ctx.fillStyle = '#2a2420'; ctx.beginPath(); ctx.arc(-6, -4.6, 1, 0, TAU); ctx.arc(-2.4, -4.6, 1, 0, TAU); ctx.fill(); // sọ nhỏ
  }),
  graves: (L) => bake(170, 100, 85, 92, L, (ctx) => { // bãi mộ hoang: bia đá, một bia nghiêng, bát hương, cỏ khô
    const stele = (x, w, h, a, c) => { ctx.save(); ctx.translate(x, 0); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -h + w * 0.3); ctx.quadraticCurveTo(0, -h - w * 0.25, w / 2, -h + w * 0.3); ctx.lineTo(w / 2, 0); ctx.closePath(); ctx.fillStyle = lg(ctx, LS > 0 ? -w / 2 : w / 2, 0, LS > 0 ? w / 2 : -w / 2, 0, [0, dk(c, 0.45), 0.6, c, 1, lt(c, 0.15)]); ctx.fill(); edge(ctx, 0.7);
      ctx.strokeStyle = 'rgba(20,16,12,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let y = -h + w * 0.5; y < -h * 0.3; y += 5) { ctx.moveTo(-1.6, y); ctx.lineTo(1.6, y); } ctx.stroke(); ctx.fillStyle = 'rgba(70,90,60,0.35)'; ctx.fillRect(-w / 2, -6, w, 6); ctx.restore(); };
    block(ctx, -58, -6, 30, 6, '#5a5650'); stele(-43, 18, 54, -0.05, '#6e6a62'); stele(-6, 14, 40, 0.16, '#62605a'); block(ctx, 22, -5, 34, 5, '#5a5650'); stele(39, 20, 64, 0.02, '#77736a');
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(22, 0); ctx.lineTo(20, -7); ctx.lineTo(12, -7); ctx.closePath(); ctx.fillStyle = '#5a4a32'; ctx.fill(); edge(ctx, 0.4); ctx.strokeStyle = '#8a3a2a'; ctx.lineWidth = 0.6; ctx.beginPath(); for (const x of [14, 16, 18]) { ctx.moveTo(x, -7); ctx.lineTo(x + (x - 16) * 0.6, -18); } ctx.stroke();
    ctx.strokeStyle = '#7a6a48'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let k = 0; k < 22; k++) { const x = -70 + rnd() * 140; ctx.moveTo(x, 0); ctx.lineTo(x + (rnd() - 0.5) * 6, -4 - rnd() * 9); } ctx.stroke();
  }),
  // đợt 14 – bí mật: arg = kiểu*2 + đã tìm. 0 ụ đá đánh dấu chỗ chôn hũ, 1 bia cổ phủ rêu khắc chữ, 2 khám thờ đá nhỏ có cửa gỗ
  secret: (L, a) => bake(120, 120, 60, 112, L, (ctx) => { const k = a >> 1, got = a & 1, moss = 'rgba(78,96,58,0.5)';
    const stone = (x, y, w, h, c) => { ctx.beginPath(); ctx.ellipse(x, y - h / 2, w / 2, h / 2, 0, 0, TAU); ctx.fillStyle = lg(ctx, x - w / 2 * LS, y - h, x + w / 2 * LS, y, [0, lt(c, 0.14), 0.5, c, 1, dk(c, 0.45)]); ctx.fill(); edge(ctx, 0.6); };
    if (k === 0) { ctx.beginPath(); ctx.ellipse(got ? 14 : 4, 0, 30, 5, 0, 0, TAU); ctx.fillStyle = got ? '#2a2018' : '#4a3a2a'; ctx.fill();
      if (got) { jar(ctx, 18, -1, 6, 10, '#6a4a30'); ctx.fillStyle = '#14100c'; ctx.beginPath(); ctx.ellipse(18, -10, 3.2, 1.2, 0, 0, TAU); ctx.fill(); for (const [x, y, w, h, c] of [[-26, 0, 16, 10, '#6a645c'], [-12, 0, 13, 9, '#5e5852'], [-34, 0, 10, 7, '#57524c'], [-20, -8, 10, 7, '#706a62']]) stone(x, y, w, h, c); }
      else { for (const [x, y, w, h, c] of [[-10, 0, 20, 12, '#6a645c'], [10, 0, 18, 11, '#5e5852'], [0, -10, 16, 11, '#706a62'], [2, -19, 11, 8, '#77716a'], [-18, 0, 10, 7, '#57524c']]) stone(x, y, w, h, c); ctx.strokeStyle = '#8a3a2a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(2, -26); ctx.quadraticCurveTo(10, -30, 14, -22); ctx.stroke(); } // dải vải đỏ buộc trên ụ đá
      ctx.strokeStyle = '#6a6a40'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let j = 0; j < 10; j++) { const x = -36 + rnd() * 72; ctx.moveTo(x, 0); ctx.lineTo(x + (rnd() - 0.5) * 5, -3 - rnd() * 7); } ctx.stroke(); }
    else if (k === 1) { block(ctx, -24, -7, 48, 7, '#57524c'); const w = 30, h = 86; ctx.save(); ctx.translate(0, -6); ctx.rotate(0.04); ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -h + 8); ctx.quadraticCurveTo(0, -h - 8, w / 2, -h + 8); ctx.lineTo(w / 2, 0); ctx.closePath();
      ctx.fillStyle = lg(ctx, -w / 2 * LS, 0, w / 2 * LS, 0, [0, dk('#7a756a', 0.45), 0.55, '#7a756a', 1, lt('#7a756a', 0.16)]); ctx.fill(); edge(ctx, 0.8);
      ctx.strokeStyle = got ? 'rgba(200,164,100,0.55)' : 'rgba(22,18,14,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); for (let c2 = -1; c2 <= 1; c2++) for (let y = -h + 16; y < -16; y += 7 + (c2 + 1)) { ctx.moveTo(c2 * 7 - 2, y); ctx.lineTo(c2 * 7 + 2, y); } ctx.stroke();
      ctx.fillStyle = moss; ctx.beginPath(); ctx.ellipse(-8, -h + 12, 10, 5, 0.4, 0, TAU); ctx.ellipse(10, -6, 9, 8, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    else { block(ctx, -26, -10, 52, 10, '#5e5852'); block(ctx, -22, -58, 44, 48, '#6e6a62'); ctx.beginPath(); ctx.moveTo(-30, -58); ctx.lineTo(0, -74); ctx.lineTo(30, -58); ctx.closePath(); ctx.fillStyle = '#4a4640'; ctx.fill(); edge(ctx, 0.7);
      ctx.fillStyle = '#120e0c'; ctx.fillRect(-12, -50, 24, 36); if (got) { ctx.fillStyle = '#5a412c'; ctx.fillRect(-20, -50, 8, 36); ctx.fillRect(12, -50, 8, 36); ctx.fillStyle = '#2a2018'; ctx.fillRect(-4, -22, 8, 4); }
      else { planks(ctx, -12, -50, 24, 36, WOOD_D, true, 2); ctx.fillStyle = '#b8924a'; ctx.beginPath(); ctx.arc(0, -32, 1.8, 0, TAU); ctx.fill(); } ctx.fillStyle = moss; ctx.beginPath(); ctx.ellipse(-18, -60, 9, 4, 0.2, 0, TAU); ctx.ellipse(22, -8, 8, 5, 0, 0, TAU); ctx.fill(); }
  }),
  rubble: (L) => bake(150, 40, 75, 36, L, (ctx) => { for (let k = 0; k < 7; k++) { const x = -56 + k * 17 + (rnd() - 0.5) * 6, w = 10 + rnd() * 12, h = 5 + rnd() * 8; block(ctx, x, -h, w, h, k % 2 ? '#6a645c' : '#57524c'); } }),
  lantern: (L) => bake(40, 80, 20, 76, L, (ctx) => { // đèn đá
    block(ctx, -12, -8, 24, 8, '#625c56'); ctx.beginPath(); ctx.rect(-4, -40, 8, 32); ctx.fillStyle = lg(ctx, -4, 0, 4, 0, [0, '#3a3834', 1, '#6e6a64']); ctx.fill(); edge(ctx);
    block(ctx, -10, -46, 20, 6, '#6e6862'); ctx.beginPath(); ctx.rect(-8, -60, 16, 14); ctx.fillStyle = '#5e5a54'; ctx.fill(); edge(ctx); ctx.fillStyle = '#100a06'; ctx.fillRect(-5, -57, 10, 9);
    ctx.beginPath(); ctx.moveTo(-16, -60); ctx.quadraticCurveTo(0, -64, 16, -60); ctx.lineTo(4, -70); ctx.lineTo(-4, -70); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -70, 0, -60, [0, '#7a766e', 1, '#3a3834']); ctx.fill(); edge(ctx);
  }),
};
function chestBody(L, tier) { return bake(80, 52, 40, 46, L, (ctx) => {
  const B = [['#5a3e28', IRON, '#6a6a6e'], ['#2e3034', '#55585e', '#8a8e94'], ['#241814', '#8a6a2e', '#c8a050']][tier], [c, band, hi] = B;
  ctx.beginPath(); ctx.rect(-30, -34, 60, 34); ctx.fillStyle = lg(ctx, 0, -34, 0, 0, [0, lt(c, 0.1), 1, dk(c, 0.35)]); ctx.fill(); edge(ctx);
  if (tier === 0) { ctx.save(); ctx.beginPath(); ctx.rect(-30, -34, 60, 34); ctx.clip(); planks(ctx, -30, -34, 60, 34, c, false, 3); ctx.restore(); }
  if (tier === 2) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(255,240,220,0.08)'; ctx.fillRect(-28, -32, 56, 4); ctx.globalCompositeOperation = 'source-over'; }
  for (const x of [-22, 16]) ironRim(ctx, x, -34, 6, 34, band);
  if (tier) { for (const [x, y] of [[-30, -34], [24, -34], [-30, -6], [24, -6]]) { ctx.beginPath(); ctx.rect(x, y, 6, 6); ctx.fillStyle = lg(ctx, 0, y, 0, y + 6, [0, hi, 1, dk(band, 0.4)]); ctx.fill(); edge(ctx, 0.4); } for (let x = -26; x < 28; x += 8) rivetR(ctx, x, -3, 0.7, band); }
  ctx.beginPath(); ctx.rect(-5, -30, 10, 12); ctx.fillStyle = lg(ctx, 0, -30, 0, -18, [0, hi, 1, dk(band, 0.4)]); ctx.fill(); edge(ctx, 0.5); ctx.fillStyle = '#0c0a08'; ctx.beginPath(); ctx.arc(0, -25.6, 1.4, 0, TAU); ctx.fill(); ctx.fillRect(-0.6, -25, 1.2, 3);
}); }
function chestLid(L, tier) { return bake(68, 22, 2, 18, L, (ctx) => { // trục bản lề ở (0, 0) = mép sau nắp
  const B = [['#5a3e28', IRON, '#6a6a6e'], ['#2e3034', '#55585e', '#8a8e94'], ['#241814', '#8a6a2e', '#c8a050']][tier], [c, band] = B;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -8); ctx.quadraticCurveTo(30, -18, 60, -8); ctx.lineTo(60, 0); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -16, 0, 0, [0, lt(c, 0.18), 1, dk(c, 0.25)]); ctx.fill(); edge(ctx);
  ctx.save(); ctx.clip(); for (const x of [8, 46]) ironRim(ctx, x, -18, 6, 18, band); ctx.restore(); ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(30, -18, 60, -8); ctx.strokeStyle = al(lt(c, 0.4), 0.4); ctx.lineWidth = 0.8; ctx.stroke();
}); }
// ảnh đệm theo bản đồ (scene.light); đổi bản đồ thì dựng lại khi cần
export function sprite(kind, L, mapId, arg) {
  if (SPRK !== mapId) { SPR.clear(); SPRK = mapId; }
  const k = kind + (arg != null ? '|' + arg : ''); let s = SPR.get(k); if (s !== undefined) return s;
  try { s = kind === 'chest' ? chestBody(L, arg) : kind === 'lid' ? chestLid(L, arg) : BUILD[kind] ? BUILD[kind](L, arg) : null; } catch (e) { s = null; }
  SPR.set(k, s); return s;
}
export function drawSprite(c, s, x, gy, z, a) { if (!s) return; if (a != null && a < 1) { const g = c.globalAlpha; c.globalAlpha = g * a; c.drawImage(s.c, x - s.ax * z, gy - s.ay * z, s.w * z, s.h * z); c.globalAlpha = g; } else c.drawImage(s.c, x - s.ax * z, gy - s.ay * z, s.w * z, s.h * z); }
// ---------- ánh sáng động (rẻ: vài hình cộng sáng) ----------
const GLW = new Map();
function glowSpr(col) { let c = GLW.get(col); if (c) return c; c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, al(col, 0.55)); g.addColorStop(0.35, al(col, 0.2)); g.addColorStop(1, al(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); GLW.set(col, c); return c; }
export function glow(c, x, y, r, col, a) { const g = c.globalAlpha, o = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; c.globalAlpha = g * a; c.drawImage(glowSpr(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = g; c.globalCompositeOperation = o; }
// ngọn lửa nhỏ (nến, lò, lư): hai lớp hình giọt nước rung theo thời gian
export function flame(c, x, y, h, t, seed, col) {
  const f = 0.85 + 0.15 * Math.sin(t * 13 + seed) + 0.08 * Math.sin(t * 29 + seed * 2), sw = Math.sin(t * 7 + seed) * h * 0.12, o = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
  for (const [k, cc, a] of [[1, col || '#d8682a', 0.55], [0.6, '#ffc070', 0.75], [0.3, '#fff0c8', 0.85]]) { const hh = h * f * k, w = h * 0.28 * k + 0.6; c.fillStyle = al(cc, a); c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 1.1, y - hh * 0.45, x + sw * k, y - hh); c.quadraticCurveTo(x + w * 1.1, y - hh * 0.45, x + w, y); c.quadraticCurveTo(x, y + w * 0.5, x - w, y); c.fill(); }
  c.globalCompositeOperation = o;
}
export function waystoneGlyph(c) { c.beginPath(); c.arc(0, -104, 9, 0, TAU); c.moveTo(0, -122); c.lineTo(0, -60); c.moveTo(-8, -82); c.lineTo(8, -82); c.moveTo(-6, -72); c.lineTo(0, -66); c.lineTo(6, -72); c.moveTo(-5, -110); c.lineTo(5, -98); c.stroke(); }
// ---------- kí hiệu nét mảnh cho HUD (không emoji): vẽ trong ô cỡ s, tâm (x, y), nét màu col ----------
export function glyph(c, k, x, y, s, col, fillC, lw) {
  c.save(); c.translate(x, y); const u = s / 12; c.scale(u, u); c.lineWidth = lw || 1.25; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col; c.fillStyle = fillC || col; c.beginPath();
  switch (k) {
    case 'coin': c.arc(0, 0, 5.4, 0, TAU); c.stroke(); c.beginPath(); c.rect(-1.6, -1.6, 3.2, 3.2); c.stroke(); break; // đồng tiền lỗ vuông
    case 'flask': c.moveTo(-1.6, -5.6); c.lineTo(1.6, -5.6); c.moveTo(-1.2, -5.6); c.lineTo(-1.2, -2.6); c.quadraticCurveTo(-5, -1, -4.4, 2.6); c.quadraticCurveTo(-3.6, 5.6, 0, 5.6); c.quadraticCurveTo(3.6, 5.6, 4.4, 2.6); c.quadraticCurveTo(5, -1, 1.2, -2.6); c.lineTo(1.2, -5.6); c.stroke(); break;
    case 'seal': c.moveTo(0, -6); c.lineTo(4.6, 0); c.lineTo(0, 6); c.lineTo(-4.6, 0); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(0, -2.6); c.lineTo(2, 0); c.lineTo(0, 2.6); c.lineTo(-2, 0); c.closePath(); c.fill(); break;
    case 'sealE': c.moveTo(0, -6); c.lineTo(4.6, 0); c.lineTo(0, 6); c.lineTo(-4.6, 0); c.closePath(); c.stroke(); break;
    case 'board': c.rect(-5, -4.4, 10, 7.4); c.moveTo(-3.6, 3); c.lineTo(-3.6, 6); c.moveTo(3.6, 3); c.lineTo(3.6, 6); c.moveTo(-3, -2); c.lineTo(0, -2); c.moveTo(-3, 0.4); c.lineTo(2.6, 0.4); c.stroke(); break;
    case 'scroll': c.moveTo(-4, -5); c.lineTo(4, -5); c.lineTo(4, 5); c.lineTo(-4, 5); c.moveTo(-5.4, -5); c.lineTo(5.4, -5); c.moveTo(-5.4, 5); c.lineTo(5.4, 5); c.moveTo(-2, -2); c.lineTo(2, -2); c.moveTo(-2, 0.6); c.lineTo(2, 0.6); c.stroke(); break;
    case 'sword': c.moveTo(-5, 5); c.lineTo(4.6, -4.6); c.moveTo(-4.4, 1.6); c.lineTo(-1.6, 4.4); c.stroke(); break;
    case 'shield': c.moveTo(0, -5.6); c.lineTo(4.6, -3.6); c.quadraticCurveTo(4.6, 3, 0, 5.8); c.quadraticCurveTo(-4.6, 3, -4.6, -3.6); c.closePath(); c.stroke(); break;
    case 'drop': c.moveTo(0, -5.8); c.quadraticCurveTo(4.8, 0.6, 4, 2.6); c.arc(0, 2.4, 4, 0.05, Math.PI - 0.05); c.quadraticCurveTo(-4.8, 0.6, 0, -5.8); c.stroke(); break;
    case 'moon': c.arc(0, 0, 5.4, 0, TAU); c.stroke(); c.beginPath(); c.arc(1.6, -0.6, 4.6, 0, TAU); c.fill(); break;
    case 'blades': c.moveTo(-5, 5); c.lineTo(4.6, -4.6); c.moveTo(5, 5); c.lineTo(-4.6, -4.6); c.stroke(); break;
    case 'gate': c.moveTo(-6, -4.6); c.lineTo(6, -4.6); c.moveTo(-4, -4.6); c.lineTo(-4, 5.4); c.moveTo(4, -4.6); c.lineTo(4, 5.4); c.moveTo(-4.6, -2); c.lineTo(4.6, -2); c.stroke(); break;
    case 'chest': c.rect(-5, -2, 10, 7); c.moveTo(-5, -2); c.quadraticCurveTo(0, -6.4, 5, -2); c.moveTo(0, 0); c.lineTo(0, 2); c.stroke(); break;
    case 'shrine': c.moveTo(-6, -2); c.lineTo(0, -6); c.lineTo(6, -2); c.moveTo(-4, -2); c.lineTo(-4, 5); c.lineTo(4, 5); c.lineTo(4, -2); c.stroke(); break;
    case 'cart': c.arc(-1, 3, 2.6, 0, TAU); c.moveTo(-6, -1); c.lineTo(5, -1); c.lineTo(6, 2); c.moveTo(-6, -1); c.lineTo(-6, -4); c.stroke(); break;
    case 'crown': c.moveTo(-5, 4); c.lineTo(5, 4); c.lineTo(5.4, -3); c.lineTo(2.4, 0); c.lineTo(0, -4.6); c.lineTo(-2.4, 0); c.lineTo(-5.4, -3); c.closePath(); c.stroke(); break;
    case 'talk': c.moveTo(-5.4, -4); c.lineTo(5.4, -4); c.lineTo(5.4, 2.4); c.lineTo(-1, 2.4); c.lineTo(-3.4, 5); c.lineTo(-3, 2.4); c.lineTo(-5.4, 2.4); c.closePath(); c.stroke(); break;
    case 'xp': c.moveTo(0, -6); c.quadraticCurveTo(0.8, -0.8, 6, 0); c.quadraticCurveTo(0.8, 0.8, 0, 6); c.quadraticCurveTo(-0.8, 0.8, -6, 0); c.quadraticCurveTo(-0.8, -0.8, 0, -6); c.stroke(); break; // tia sáng bốn cánh
    case 'relic': c.arc(0, 1, 4.6, 0, TAU); c.moveTo(-2, -3.4); c.lineTo(0, -6); c.lineTo(2, -3.4); c.stroke(); c.beginPath(); c.arc(-1.4, -0.2, 1.2, 0, TAU); c.fill(); break; // ngọc bội có dây
    default: c.arc(0, 0, 3, 0, TAU); c.stroke();
  }
  c.restore();
}
export const glowImg = glowSpr;
