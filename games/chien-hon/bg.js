// Chiến Hồn – phông nền đấu trường: vẽ thủ tục (không ảnh ngoài) một lần khi nạp bản đồ thành 6 lớp thị sai
// (trời → núi xa → điểm nhấn → tầng giữa → cận cảnh → mép võ đài), phối cảnh không khí, viền sáng theo hướng nguồn sáng,
// cộng danh sách vật thể động rẻ tiền (cờ vải, đèn lồng chập chờn, sương trôi) để scene.js vẽ mỗi khung.
const TAU = Math.PI * 2;
export const TW = 1600, LH = 620;
export function srand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const HX = new Map();
function hx(h) { let v = HX.get(h); if (!v) { let c = h.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; v = [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; HX.set(h, v); } return v; }
const ca = (h, a) => { const c = hx(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; };
const toH = (A) => '#' + A.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hx(a), B = hx(b); return toH(A.map((v, i) => v + (B[i] - v) * t)); };
const sh = (h, k) => (k >= 0 ? mix(h, '#ffffff', k) : mix(h, '#000000', -k));
// (perf) canvas dùng được cả trong luồng phụ (bgw.js: OffscreenCanvas) lẫn luồng chính (thẻ canvas như cũ)
function cnv(w, h) { if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; } return new OffscreenCanvas(w, h); }
function mk(w, h, s) { const c = cnv(Math.max(1, Math.ceil(w * s)), Math.max(1, Math.ceil(h * s))); const x = c.getContext('2d'); x.scale(s, s); return [c, x]; }
const wrapOff = (cx, w) => (cx - w < 0 ? [0, TW] : cx + w > TW ? [0, -TW] : [0]);
const over = (x) => { x.globalCompositeOperation = 'source-over'; };

// ---------- lớp thị sai: par = hệ số trượt ngang, zk/yk = mức theo zoom / độ cao camera, y0 = cắt bỏ phần trên trống, res = độ phân giải tương đối ----------
export const LAYERS = [
  { par: 0.02, zk: 0.08, yk: 0.06, y0: 0, res: 0.5, d: 0 },
  { par: 0.07, zk: 0.16, yk: 0.14, y0: 150, res: 0.65, d: 0.16 },
  { par: 0.15, zk: 0.26, yk: 0.24, y0: 150, res: 0.75, d: 0.34 },
  { par: 0.27, zk: 0.4, yk: 0.36, y0: 210, res: 0.85, d: 0.52 },
  { par: 0.44, zk: 0.56, yk: 0.52, y0: 150, res: 0.95, d: 0.74 },
  { par: 0.68, zk: 0.78, yk: 0.72, y0: 380, res: 1, d: 0.92 }
];

// ---------- bảng hình ảnh theo bản đồ (scene.js đọc): hướng bóng, viền sáng, sương, màu bụi/mép đất/bệ, hạt môi trường ----------
// ldir: hướng + độ dài bóng đổ (âm: bóng ngả trái, tức nguồn sáng bên phải). L: véc-tơ về phía nguồn sáng (viền sáng nền vẽ sẵn)
export const VIS = {
  temple: { birds: 1, birdC: 'rgba(60,30,44,0.5)', key: '#ffc890', keyK: 0.85, ldir: -0.9, L: [1, -0.45], rim: '#ffd9a0', rimA: 0.55, hz: 0.5, day: 0.85, sun: [1180, 400], dust: '#c8b8a8', top: '#6a4a5a', plat: '#5a3a3a', mist: '#ffcf9a', mistA: 0.45, amb: [['dust', 34], ['leafo', 9]] },
  bamboo: { birds: 1, birdC: 'rgba(30,44,36,0.45)', key: '#fff2d0', keyK: 0.7, ldir: 0.8, L: [-1, -0.6], rim: '#fffbe0', rimA: 0.45, hz: 0.55, day: 0.75, sun: [380, 230], dust: '#b8b090', top: '#4f7a4a', plat: '#7a5a34', mist: '#d8f0d0', mistA: 0.6, amb: [['dust', 26], ['leaf', 16]] },
  roof: { key: '#c8c0ff', keyK: 0.45, ldir: -0.3, L: [1, -0.8], rim: '#b8b0ff', rimA: 0.4, hz: 0.42, dust: '#6a6488', top: '#3a3460', plat: '#2c2650', mist: '#8a7ac8', mistA: 0.35, amb: [['drizzle', 56]], wet: 0.5 },
  snow: { birds: 1, birdC: 'rgba(36,42,56,0.5)', key: '#f0f4ff', keyK: 0.6, ldir: -0.5, L: [1, -0.5], rim: '#ffffff', rimA: 0.5, hz: 0.55, day: 0.4, sun: [1150, 170], dust: '#ffffff', top: '#ffffff', plat: '#dfe9f8', mist: '#ffffff', mistA: 0.6, amb: [['snow', 64]] },
  volcano: { key: '#ff8a4a', keyK: 0.8, ldir: 0, L: [0, 1], rim: '#ff7a3a', rimA: 0.55, hz: 0.3, dust: '#5a3a3a', top: '#4a1e1a', plat: '#3a1a1a', mist: '#ff9a6a', mistA: 0.6, amb: [['ember', 34], ['ash', 24]] },
  storm: { key: '#c0c8e0', keyK: 0.45, ldir: 0, L: [-0.5, -1], rim: '#b8c4ee', rimA: 0.3, hz: 0.42, dust: '#8a8ea8', top: '#353a54', plat: '#5a3a3a', mist: '#b8c0d8', mistA: 0.6, amb: [['rain', 110]], wet: 0.6 },
  sakura: { birds: 1, birdC: 'rgba(70,50,60,0.45)', key: '#fff0e8', keyK: 0.65, ldir: -0.55, L: [1, -0.5], rim: '#fff4f8', rimA: 0.5, hz: 0.5, day: 0.45, sun: [1120, 220], dust: '#e8c0d0', top: '#8a5a6a', plat: '#5a3a3a', mist: '#ffe0ee', mistA: 0.6, amb: [['petal', 40]] },
  void: { key: '#c8a8ff', keyK: 0.55, ldir: 0, L: [-0.7, -0.7], rim: '#b48aff', rimA: 0.5, hz: 0.38, dust: '#8a7ad8', top: '#5a3fb0', plat: '#3a2a7a', mist: '#8a6ae8', mistA: 0.6, amb: [['mote', 44]] },
  desert: { birds: 1, birdC: 'rgba(50,30,30,0.5)', key: '#ffb070', keyK: 0.9, ldir: -1, L: [1, -0.25], rim: '#ffc07a', rimA: 0.6, hz: 0.5, day: 0.7, sun: [1130, 470], dust: '#d8a878', top: '#a8704a', plat: '#7a5a40', mist: '#f0a878', mistA: 0.45, amb: [['dust', 40], ['sand', 30]], ambC: { dust: '#ffd4a0' } },
  cavern: { key: '#8ae8ff', keyK: 0.55, ldir: 0, L: [0.35, -1], rim: '#9af0ff', rimA: 0.45, hz: 0.4, dust: '#5a8a9a', top: '#2a4050', plat: '#24384a', mist: '#4ab8d8', mistA: 0.4, amb: [['mote', 40], ['drip', 10]], ambC: { mote: '#8af0ff' }, y0: [0, 0, 0, 0, 0, 380] },
  shrine: { key: '#a8b8e0', keyK: 0.45, ldir: 0, L: [0.4, -1], rim: '#9ab0d8', rimA: 0.3, hz: 0.45, dust: '#6a7088', top: '#3a3e50', plat: '#4a3a3a', mist: '#7a88a8', mistA: 0.45, amb: [['rain', 90]], wet: 1 },
  dojo: { key: '#fff2dc', keyK: 0.7, ldir: 0.5, L: [-1, -0.7], rim: '#fff6e4', rimA: 0.45, hz: 0.26, day: 0.6, sun: [300, 170], dust: '#c8b496', top: '#4e3a2a', plat: '#6a4e38', mist: '#e6dccb', mistA: 0.26, amb: [['dust', 30], ['leafo', 5]], birds: 1, birdC: 'rgba(40,38,40,0.5)', ambC: { dust: '#fff0d4' } },
  field: { birds: 1, birdC: 'rgba(26,24,24,0.6)', key: '#f0e4c8', keyK: 0.55, ldir: 0.35, L: [-1, -0.7], rim: '#f4e6c8', rimA: 0.35, hz: 0.62, day: 0.3, sun: [430, 250], dust: '#9a9480', top: '#4a4638', plat: '#4a4034', mist: '#d8d4c4', mistA: 0.75, amb: [['ash', 30], ['dust', 16]], ambC: { dust: '#e8e0c8' } }
};

// ánh sáng cho nhân vật (paint.js đọc qua opt.light) – xem /tmp/ad/cam/LIGHT.md
export function lightOf(id) { const V = VIS[id] || VIS.temple, g = GR[id] || GR.temple, n = Math.hypot(V.L[0], V.L[1]) || 1;
  return { x: V.L[0] / n, y: V.L[1] / n, key: V.key || V.rim, k: V.keyK != null ? V.keyK : 0.6, rim: V.rim, rimA: V.rimA, amb: g[1], ambK: 0.25 + g[2], fog: V.mist, ldir: V.ldir || 0 }; }

// ---------- công cụ vẽ ----------
// độ cao dãy núi: tổng các sóng sin có tần số nguyên lần chu kỳ TW → lớp nền lặp liền mạch
function ridge(r, oct, k0) { const H = []; let k = k0; for (let i = 0; i < oct; i++) { H.push([k, r() * TAU, 1 / (i + 1) ** 1.7]); k = Math.round(k * (1.9 + r() * 0.5)) + 1; }
  const f = (xx) => { let v = 0; for (const [kk, p, a] of H) v += Math.sin(xx * kk * TAU / TW + p) * a; return v; }; let lo = 1e9, hi = -1e9; for (let xx = 0; xx < TW; xx += 8) { const v = f(xx); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return (xx) => ((f(xx) - lo) / (hi - lo || 1)) * 2 - 1; }
// dãy núi: dải màu dọc + mặt sườn hứng sáng / khuất sáng theo độ dốc (lx: +1 nắng từ phải, −1 từ trái) + vệt xói mòn
function range(x, r, o) { const f = ridge(r, o.oct || 5, o.k || 2), f2 = ridge(r, 3, (o.k || 2) * 5 + 3), j = o.jag || 0, st = o.step || 6, pts = [];
  for (let xx = 0; xx <= TW + st; xx += st) { const v = f(Math.min(xx, TW)), u = Math.pow((v + 1) / 2, 1.3), h = o.hf ? o.hf(xx, f2) : u * (1 - j * 0.35) + j * 0.35 * u * (1 - Math.abs(f2(Math.min(xx, TW)))); pts.push(xx, o.base - o.amp * h); }
  const g = x.createLinearGradient(0, o.base - o.amp, 0, o.base + (o.fall || 60)); g.addColorStop(0, o.col[0]); g.addColorStop(1, o.col[1]); x.fillStyle = g;
  x.beginPath(); x.moveTo(0, LH); for (let i = 0; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.lineTo(TW, LH); x.closePath(); x.fill();
  // tuyết phủ đỉnh: dày theo độ cao vượt tuyến tuyết, mép dưới thành các "ngón" chảy dọc khe núi; mặt khuất sáng được lớp sườn bên dưới phủ tối → tuyết bóng xanh lạnh
  if (o.snow) { const S = o.snow, n = pts.length / 2, p0 = r() * 6, p1 = r() * 6, fq = S.fq || 0.045, B = [];
    for (let i = 0; i < n; i++) { const xx = pts[i * 2], yy = pts[i * 2 + 1], d = S.line - yy; if (d <= 0) { B.push(yy); continue; } const fg = Math.pow(0.5 + 0.3 * Math.sin(xx * fq + p0) + 0.2 * Math.sin(xx * fq * 2.7 + p1), 1.6); B.push(S.line - (S.ext || 60) * 0.25 + (S.ext || 60) * fg * Math.min(1, d / 50) + 2); }
    x.fillStyle = S.col; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 1; i < n; i++) x.lineTo(pts[i * 2], pts[i * 2 + 1] - 0.5); for (let i = n - 1; i >= 0; i--) x.lineTo(pts[i * 2], B[i]); x.fill();
    if (S.rock) { x.fillStyle = S.rock; for (let i = 0; i < 60; i++) { const k = Math.floor(r() * n), yy = pts[k * 2 + 1], b = B[k]; if (b - yy < 12) continue; const py = yy + (b - yy) * (0.3 + r() * 0.6), px = pts[k * 2]; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 2 + r() * 4, py + 8 + r() * 18); x.lineTo(px - 1 - r() * 2, py + 6 + r() * 10); x.fill(); } } }
  // núi đơn khối (núi lửa): ánh sáng chuyển dần theo bề ngang thay cho chia mặt sườn theo từng gợn nhỏ
  if (o.soft) { const [a0, a1, cl, cd, la, da] = o.soft; x.save(); x.beginPath(); x.moveTo(0, LH); for (let i = 0; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.lineTo(TW, LH); x.clip();
    const g2 = x.createLinearGradient(a0, 0, a1, 0); g2.addColorStop(0, ca(cd, da)); g2.addColorStop(0.45, ca(cd, 0)); g2.addColorStop(0.55, ca(cl, 0)); g2.addColorStop(1, ca(cl, la)); x.fillStyle = g2; x.fillRect(0, o.base - o.amp, TW, o.amp + 80);
    // sống núi chính từ đỉnh toả xuống: mặt khuất sáng bên kia sống tối hẳn (đọc ra khối núi), mép sống uốn theo nhiễu
    for (const [sx, sy, ex, ey, d, a] of o.spur || []) { x.fillStyle = ca(cd, a); x.beginPath(); x.moveTo(sx, sy); const n = 9; for (let k = 1; k <= n; k++) { const u = k / n; x.lineTo(sx + (ex - sx) * u + (r() - 0.5) * 14 * u, sy + (ey - sy) * Math.pow(u, 0.9)); } x.lineTo(ex + d * 900, ey); x.lineTo(sx + d * 900, sy - 40); x.lineTo(sx, sy - 40); x.fill(); }
    const g3 = x.createLinearGradient(0, o.base - o.amp, 0, o.base + 40); g3.addColorStop(0, ca(cd, 0)); g3.addColorStop(1, ca(cd, da * 0.8)); x.fillStyle = g3; x.fillRect(0, o.base - o.amp, TW, o.amp + 80); x.restore(); }
  if (o.lx) { const dep = o.dep || o.amp * 0.9, gl = x.createLinearGradient(0, o.base - o.amp, 0, o.base + 20), gs = x.createLinearGradient(0, o.base - o.amp, 0, o.base + 20);
    gl.addColorStop(0, ca(o.lit || '#ffffff', o.litA || 0.22)); gl.addColorStop(1, ca(o.lit || '#ffffff', 0)); gs.addColorStop(0, ca(o.dark || '#000000', o.darkA || 0.16)); gs.addColorStop(1, ca(o.dark || '#000000', 0));
    // mặt sườn theo từng đỉnh: sống núi chạy chéo từ đỉnh xuống chân chia mặt hứng nắng / mặt khuất
    const n = pts.length / 2, X = (k) => pts[k * 2], Y = (k) => pts[k * 2 + 1], fb = o.base + 22;
    const walk = (k, d) => { let j = k; while (j + d > 0 && j + d < n - 1 && Y(j + d) >= Y(j) - 0.01) j += d; return j; };
    for (let k = 1; k < n - 1; k++) { if (!(Y(k) < Y(k - 1) && Y(k) <= Y(k + 1))) continue;
      for (const d of [-1, 1]) { const j = walk(k, d); if (Y(j) - Y(k) < o.amp * 0.06) continue; const lit = d === o.lx, sx2 = X(k) + (X(j) - X(k)) * (0.18 + r() * 0.2);
        x.fillStyle = lit ? gl : gs; x.beginPath(); x.moveTo(X(k), Y(k)); for (let q = k + d; q !== j + d; q += d) x.lineTo(X(q), Y(q)); x.lineTo(X(j) + (X(j) - X(k)) * 0.3, fb); x.lineTo(sx2, fb); x.closePath(); x.fill(); } }
    x.globalAlpha = 1;
    // vệt xói mòn chạy xuống từ đỉnh
    if (o.gully) { x.strokeStyle = ca(o.dark || '#000000', o.gully); x.lineWidth = 1.2; for (let i = 2; i < pts.length - 2; i += 2) if (pts[i + 1] < pts[i - 1] && pts[i + 1] < pts[i + 3] && r() < 0.8) { const px = pts[i], py = pts[i + 1]; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(px + (k - 1) * 4, py + 4); x.quadraticCurveTo(px + (k - 1) * 14 + (r() - 0.5) * 10, py + dep * 0.3, px + (k - 1) * 24 + (r() - 0.5) * 20, py + dep * (0.4 + r() * 0.4)); x.stroke(); } } } }
  if (o.rim) { x.strokeStyle = ca(o.rim, o.rimA || 0.35); x.lineWidth = o.rimW || 1.6; x.beginPath(); for (let i = 0; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1] + 0.8); x.stroke(); }
  return (xx) => { const i = Math.max(0, Math.min(pts.length / 2 - 1, Math.round(xx / st))); return pts[i * 2 + 1]; }; }
// phủ sương lên phần đã vẽ (không làm đặc vùng trong suốt) – phối cảnh không khí giữa các dãy
function fogBand(x, y0, y1, col, a) { x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, ca(col, 0)); g.addColorStop(1, ca(col, a)); x.fillStyle = g; x.fillRect(0, y0, TW, LH - y0); over(x); }
function bglow(x, cx, cy, rad, col, a, add) { if (add) x.globalCompositeOperation = 'lighter'; for (const dx of wrapOff(cx, rad)) { const g = x.createRadialGradient(cx + dx, cy, 0, cx + dx, cy, rad); g.addColorStop(0, ca(col, a)); g.addColorStop(0.35, ca(col, a * 0.4)); g.addColorStop(1, ca(col, 0)); x.fillStyle = g; x.fillRect(cx + dx - rad, cy - rad, rad * 2, rad * 2); } over(x); }
let skyTop = '#000000';
function skyG(x, stops) { skyTop = stops[0][1]; const g = x.createLinearGradient(0, 0, 0, LH); for (const [t, c] of stops) g.addColorStop(t, c); x.fillStyle = g; x.fillRect(0, 0, TW, LH); }
function stars(x, r, n, y1, a) { for (let i = 0; i < n; i++) { x.fillStyle = 'rgba(255,255,255,' + ((0.2 + r() * 0.7) * (a || 1)).toFixed(2) + ')'; const s = r() < 0.92 ? 1.2 : 2.2, yy = r() * r() * y1; x.fillRect(r() * TW, yy, s, s); } }
function sun(x, cx, cy, rad, core, halo, a) { bglow(x, cx, cy, rad * 9, halo, 0.38 * a, 1); bglow(x, cx, cy, rad * 3.2, halo, 0.6 * a, 1); const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, core); g.addColorStop(1, ca(core, 0.85)); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, TAU); x.fill(); }
// tia nắng xuyên mây (cộng sáng)
function rays(x, sx, sy, col, a, n, a0, a1, len) { x.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const an = a0 + (a1 - a0) * (i + 0.5) / n + Math.sin(i * 7.3) * 0.03, w = 0.025 + (i % 3) * 0.018, gg = x.createLinearGradient(sx, sy, sx + Math.cos(an) * len, sy + Math.sin(an) * len); gg.addColorStop(0, ca(col, a)); gg.addColorStop(1, ca(col, 0)); x.fillStyle = gg; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(an - w) * len, sy + Math.sin(an - w) * len); x.lineTo(sx + Math.cos(an + w) * len, sy + Math.sin(an + w) * len); x.closePath(); x.fill(); } over(x); }
// mây kiểu sơn dầu: mảng tối phía dưới, mảng sáng lệch về phía nguồn sáng (under: ánh sáng hắt từ dưới lên)
// mây kiểu sơn dầu mềm: nhiều mảng khói mờ (ảnh mẫu tròn mềm) – thân tối phía dưới, mép sáng lệch về phía nguồn sáng, đáy phẳng; không viền cứng
const PUFF = new Map();
function puffImg(col) { let c = PUFF.get(col); if (!c) { c = cnv(64, 64); const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, ca(col, 1)); g.addColorStop(0.45, ca(col, 0.55)); g.addColorStop(0.75, ca(col, 0.18)); g.addColorStop(1, ca(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); PUFF.set(col, c); } return c; }
function cloud(x, r0, cx, cy, w, h, cL, cS, a, under) { const r = srand(Math.round(cx * 7 + cy * 13 + w)), n = 6 + Math.round(w / 16), B = [];
  for (let i = 0; i < n; i++) { const u = r(), bulge = Math.sin(u * Math.PI), rr = h * (0.35 + r() * 0.55) * (0.5 + bulge * 0.8); B.push([cx + (u - 0.5) * w * 1.05, cy - bulge * h * (0.15 + r() * 0.55) + rr * 0.2, rr]); }
  const s = under ? 1 : -1, S = puffImg(cS), L = puffImg(cL), M = puffImg(mix(cS, cL, 0.5));
  for (const dx of wrapOff(cx, w)) { x.globalAlpha = a * 0.55; for (const [bx, by, br] of B) x.drawImage(S, bx + dx - br * 2.2, by - br * 1.1, br * 4.4, br * 2.2);
    x.globalAlpha = a * 0.45; for (const [bx, by, br] of B) x.drawImage(M, bx + dx - br * 1.7, by + s * br * 0.15 - br * 0.85, br * 3.4, br * 1.7);
    x.globalAlpha = a * 0.5; for (const [bx, by, br] of B) if (r() < 0.75) x.drawImage(L, bx + dx - br * 1.3 + br * 0.2, by + s * br * 0.38 - br * 0.6, br * 2.6, br * 1.2); }
  x.globalAlpha = 1; }
function streaks(x, r, n, y0, y1, cols, a) { for (let i = 0; i < n; i++) { const cx = r() * TW, cy = y0 + r() * (y1 - y0), w = 160 + r() * 360, h = 3 + r() * 8; x.fillStyle = ca(cols[i % cols.length], a * (0.5 + r() * 0.5)); for (const dx of wrapOff(cx, w)) { x.beginPath(); x.ellipse(cx + dx, cy, w / 2, h, 0, 0, TAU); x.fill(); } } }
function birds(x, r, n, cx, cy, sp, col) { x.strokeStyle = col; x.lineWidth = 1.3; for (let i = 0; i < n; i++) { const bx = cx + (r() - 0.5) * sp * 2, by = cy + (r() - 0.5) * sp * 0.5, s = 3 + r() * 4; x.beginPath(); x.moveTo(bx - s, by - s * 0.5); x.quadraticCurveTo(bx - s * 0.4, by - s * 0.7, bx, by); x.quadraticCurveTo(bx + s * 0.4, by - s * 0.7, bx + s, by - s * 0.5); x.stroke(); } }
// mái cong kiểu Á Đông (đầu đao vểnh)
function roofCurve(x, cx, y, w, h, col) { x.fillStyle = col; x.beginPath(); x.moveTo(cx - w * 0.62, y); x.quadraticCurveTo(cx - w * 0.36, y - h * 0.3, cx - w * 0.26, y - h); x.lineTo(cx + w * 0.26, y - h); x.quadraticCurveTo(cx + w * 0.36, y - h * 0.3, cx + w * 0.62, y); x.quadraticCurveTo(cx + w * 0.5, y + h * 0.12, cx + w * 0.42, y + h * 0.18); x.lineTo(cx - w * 0.42, y + h * 0.18); x.quadraticCurveTo(cx - w * 0.5, y + h * 0.12, cx - w * 0.62, y); x.closePath(); x.fill(); }
function pagoda(x, cx, base, s, col, n, win) { n = n || 4; x.fillStyle = col; for (let i = 0; i < n; i++) { const w = (74 - i * (52 / n)) * s, y = base - i * 38 * s; x.fillStyle = col; x.fillRect(cx - w * 0.34, y - 30 * s, w * 0.68, 30 * s); if (win) { x.fillStyle = win; x.fillRect(cx - w * 0.2, y - 22 * s, w * 0.4, 12 * s); } roofCurve(x, cx, y - 26 * s, w * 1.02, 14 * s, col); } x.fillStyle = col; x.fillRect(cx - 1.5 * s, base - n * 38 * s - 44 * s, 3 * s, 36 * s); for (let k = 0; k < 5; k++) x.fillRect(cx - (5 - k) * 0.8 * s, base - n * 38 * s - 20 * s - k * 5 * s, (5 - k) * 1.6 * s, 2 * s); }
// điện thờ: thềm đá, hàng cột, mái hai tầng, cửa sáng ấm (lit) – trả về toạ độ cửa
function hall(x, cx, base, s, col, lit, roofC) { const w = 260 * s; x.fillStyle = sh(col, -0.15); x.fillRect(cx - w * 0.62, base - 14 * s, w * 1.24, 14 * s); x.fillRect(cx - w * 0.56, base - 24 * s, w * 1.12, 10 * s);
  x.fillStyle = col; x.fillRect(cx - w * 0.46, base - 96 * s, w * 0.92, 72 * s);
  if (lit) { const g = x.createLinearGradient(0, base - 90 * s, 0, base - 24 * s); g.addColorStop(0, sh(lit, -0.2)); g.addColorStop(1, lit); x.fillStyle = g; for (let i = 0; i < 5; i++) x.fillRect(cx - w * 0.4 + i * w * 0.17, base - 84 * s, w * 0.12, 60 * s); x.strokeStyle = ca('#000000', 0.35); x.lineWidth = 1.4 * s; for (let i = 0; i < 5; i++) for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(cx - w * 0.4 + i * w * 0.17, base - 84 * s + k * 15 * s); x.lineTo(cx - w * 0.4 + i * w * 0.17 + w * 0.12, base - 84 * s + k * 15 * s); x.stroke(); } }
  x.fillStyle = sh(col, -0.25); for (let i = 0; i <= 6; i++) x.fillRect(cx - w * 0.46 + i * w * 0.92 / 6 - 4 * s, base - 100 * s, 8 * s, 76 * s);
  roofCurve(x, cx, base - 98 * s, w * 1.5, 34 * s, roofC || sh(col, -0.3)); x.fillStyle = col; x.fillRect(cx - w * 0.3, base - 150 * s, w * 0.6, 22 * s); roofCurve(x, cx, base - 146 * s, w * 0.95, 30 * s, roofC || sh(col, -0.3));
  x.fillRect(cx - w * 0.27, base - 178 * s, w * 0.54, 4 * s); }
function torii(x, cx, base, s, col, hi) { x.fillStyle = col; x.fillRect(cx - 34 * s, base - 90 * s, 7 * s, 90 * s); x.fillRect(cx + 27 * s, base - 90 * s, 7 * s, 90 * s); x.fillRect(cx - 40 * s, base - 76 * s, 80 * s, 6 * s); x.fillRect(cx - 2.5 * s, base - 86 * s, 5 * s, 10 * s); x.beginPath(); x.moveTo(cx - 54 * s, base - 98 * s); x.quadraticCurveTo(cx, base - 88 * s, cx + 54 * s, base - 98 * s); x.lineTo(cx + 48 * s, base - 86 * s); x.quadraticCurveTo(cx, base - 80 * s, cx - 48 * s, base - 86 * s); x.closePath(); x.fill();
  x.fillStyle = sh(col, -0.45); x.fillRect(cx - 35 * s, base - 8 * s, 9 * s, 8 * s); x.fillRect(cx + 26 * s, base - 8 * s, 9 * s, 8 * s); x.beginPath(); x.moveTo(cx - 54 * s, base - 98 * s); x.quadraticCurveTo(cx, base - 88 * s, cx + 54 * s, base - 98 * s); x.lineTo(cx + 54 * s, base - 101 * s); x.quadraticCurveTo(cx, base - 91 * s, cx - 54 * s, base - 101 * s); x.closePath(); x.fill();
  if (hi) { x.fillStyle = hi; x.fillRect(cx + 32 * s, base - 88 * s, 2 * s, 80 * s); x.fillRect(cx - 29 * s, base - 88 * s, 2 * s, 80 * s); } }
// đèn đá (tōrō): light = màu lửa → đẩy vào danh sách đèn chập chờn
function lantern(P, i, cx, base, s, col, light) { const x = P.L[i]; x.fillStyle = col; x.fillRect(cx - 3 * s, base - 34 * s, 6 * s, 34 * s); x.fillRect(cx - 9 * s, base - 4 * s, 18 * s, 4 * s); x.beginPath(); x.moveTo(cx - 13 * s, base - 44 * s); x.lineTo(cx, base - 54 * s); x.lineTo(cx + 13 * s, base - 44 * s); x.closePath(); x.fill(); x.fillRect(cx - 8 * s, base - 44 * s, 16 * s, 11 * s); x.fillRect(cx - 1.5 * s, base - 58 * s, 3 * s, 5 * s);
  if (light) { bglow(x, cx, base - 39 * s, 26 * s, light, 0.5, 1); x.fillStyle = sh(light, 0.4); x.fillRect(cx - 4 * s, base - 42 * s, 8 * s, 6 * s); P.prop(i, { k: 'lamp', x: cx, y: base - 39 * s, r: 34 * s, c: light, a: 0.5 }); } }
// đèn lồng giấy treo (chōchin)
function chochin(P, i, cx, cy, s, col, light) { const x = P.L[i]; x.fillStyle = '#1a1010'; x.fillRect(cx - 5 * s, cy - 13 * s, 10 * s, 3 * s); x.fillRect(cx - 5 * s, cy + 10 * s, 10 * s, 3 * s); const g = x.createRadialGradient(cx - 2 * s, cy - 2 * s, 1, cx, cy, 11 * s); g.addColorStop(0, sh(col, 0.55)); g.addColorStop(0.7, col); g.addColorStop(1, sh(col, -0.35)); x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, 8 * s, 11 * s, 0, 0, TAU); x.fill(); x.strokeStyle = ca('#000000', 0.25); x.lineWidth = 0.8 * s; for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(cx - 8 * s * Math.cos(k * 0.45), cy + k * 4 * s); x.lineTo(cx + 8 * s * Math.cos(k * 0.45), cy + k * 4 * s); x.stroke(); }
  if (light) P.prop(i, { k: 'lamp', x: cx, y: cy, r: 30 * s, c: light, a: 0.55 }); }
// cây tán tròn: lớp tối → lớp chính → lớp sáng phía có nắng (lx)
// cây thật: thân thuôn có vỏ, cành phân nhánh đệ quy, tán là hàng nghìn nét lá nhỏ (không khối tròn, không viền) gom theo đầu cành;
// sắc độ lá theo hướng sáng (lx) + độ sâu trong tán; khe hở để trời lọt qua. rng riêng theo vị trí → bản lặp ở mép ghép khít
// lá/cánh hoa nhỏ: lục giác dẹt nhọn hai đầu (chỉ lineTo) – trông như elip ở cỡ 2–5 px nhưng dựng đường nhanh hơn ~10 lần (tán cây có hàng nghìn lá)
function leaf6(x, cx, cy, rr, a, k) { const c = Math.cos(a) * rr, s = Math.sin(a) * rr, w = (k || 0.6) * 0.92, ux = -s * w, uy = c * w;
  x.moveTo(cx + c, cy + s); x.lineTo(cx + c * 0.38 + ux, cy + s * 0.38 + uy); x.lineTo(cx - c * 0.38 + ux, cy - s * 0.38 + uy); x.lineTo(cx - c, cy - s); x.lineTo(cx - c * 0.38 - ux, cy - s * 0.38 - uy); x.lineTo(cx + c * 0.38 - ux, cy + s * 0.38 - uy); }
const LEAFB = 48 * 4;
function tree(x, r0, cx, base, s, trunk, leaf, blossom, light, lx) { lx = lx || 1; const r = srand(Math.round((((cx % TW) + TW) % TW) * 131 + base * 7 + s * 1000));
  const lit = light || blossom || sh(leaf, 0.35), T5 = [mix(leaf, '#0a0810', 0.55), mix(leaf, '#0a0810', 0.32), mix(leaf, '#0a0810', 0.12), mix(leaf, lit, 0.3), mix(leaf, lit, 0.62)], tips = [];
  const bark = mix(trunk, '#000000', 0.15), barkL = mix(trunk, lit, 0.25);
  const seg = (px, py, ex, ey, w0, w1, bend) => { const dx = ex - px, dy = ey - py, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, mx = (px + ex) / 2 + nx * bend, my = (py + ey) / 2 + ny * bend;
    x.fillStyle = bark; x.beginPath(); x.moveTo(px + nx * w0, py + ny * w0); x.quadraticCurveTo(mx + nx * (w0 + w1) / 2, my + ny * (w0 + w1) / 2, ex + nx * w1, ey + ny * w1); x.lineTo(ex - nx * w1, ey - ny * w1); x.quadraticCurveTo(mx - nx * (w0 + w1) / 2, my - ny * (w0 + w1) / 2, px - nx * w0, py - ny * w0); x.closePath(); x.fill();
    if (w0 > 1.6 * s) { x.strokeStyle = ca(barkL, 0.45); x.lineWidth = Math.max(0.6, w0 * 0.28); x.beginPath(); const sd = lx > 0 ? -1 : 1; x.moveTo(px - nx * w0 * 0.55 * sd, py - ny * w0 * 0.55 * sd); x.quadraticCurveTo(mx - nx * w0 * 0.5 * sd, my - ny * w0 * 0.5 * sd, ex - nx * w1 * 0.5 * sd, ey - ny * w1 * 0.5 * sd); x.stroke(); } };
  const br = (px, py, an, len, w, d) => { const ex = px + Math.sin(an) * len, ey = py - Math.cos(an) * len; seg(px, py, ex, ey, w, w * 0.66, (r() - 0.5) * len * 0.22);
    if (d <= 0) { tips.push([ex, ey, len]); return; } if (d <= 3 && r() < 0.8) tips.push([(px + ex) / 2 + (r() - 0.5) * len * 0.5, (py + ey) / 2, len * (d <= 2 ? 0.8 : 1.1)]);
    const k = d >= 5 ? 2 : 2 + (r() < 0.5 ? 1 : 0), spr = d >= 4 ? 0.95 : 0.55; for (let i = 0; i < k; i++) br(ex, ey, an * 0.75 + (i - (k - 1) / 2) * (spr + r() * 0.3) + (r() - 0.5) * 0.35, len * (0.72 + r() * 0.16), w * 0.66, d - 1); };
  br(cx, base + 2, (r() - 0.5) * 0.12, 40 * s, 6.5 * s, 5);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [a, b] of tips) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
  const ccx = (x0 + x1) / 2, ccy = (y0 + y1) / 2, RX = (x1 - x0) / 2 + 16 * s, RY = (y1 - y0) / 2 + 16 * s, P5 = [[], [], [], [], []], lxn = lx / Math.hypot(lx, 0.9), lyn = -0.9 / Math.hypot(lx, 0.9);
  // khối lá: mỗi đầu cành một chùm; sắc độ = vị trí chùm trong tán (hướng sáng) + vị trí lá trong chùm (mặt trên sáng, mặt dưới tối) → đọc thành các khối lá có hình khối
  for (const [tx, ty, L] of tips) { const R = (8 + r() * 9) * s + L * 0.2, n = Math.round(18 + R / s * 2), cv = ((tx - ccx) / RX * lxn + (ty - ccy) / RY * lyn) * 0.8 + (r() - 0.5) * 0.3;
    for (let i = 0; i < n; i++) { const an = r() * TAU, d = Math.sqrt(r()) * R, ox = Math.cos(an) * d * 1.2, oy = Math.sin(an) * d * 0.8, px = tx + ox, py = ty + oy - R * 0.2;
      const v = cv + (ox / R * lxn * 0.6 - oy / R * 0.9) * 0.9 + (r() - 0.5) * 0.35;
      P5[v < -0.7 ? 0 : v < -0.15 ? 1 : v < 0.3 ? 2 : v < 0.75 ? 3 : 4].push(px, py, (1.5 + r() * 2.4) * s, r() * Math.PI); } }
  for (let k = 0; k < 5; k++) { const A = P5[k]; if (!A.length) continue; x.fillStyle = T5[k]; for (let j = 0; j < A.length; j += LEAFB) { x.beginPath(); for (let i = j, e = Math.min(A.length, j + LEAFB); i < e; i += 4) leaf6(x, A[i], A[i + 1], A[i + 2], A[i + 3]); x.fill(); } }
  if (blossom) { x.fillStyle = ca(blossom, 0.6); x.beginPath(); for (let k = 3; k < 5; k++) { const A = P5[k]; for (let i = 0; i < A.length; i += 16) { leaf6(x, A[i], A[i + 1], A[i + 2] * 0.55, A[i + 3] * 2, 0.9); } } x.fill(); } }
// tùng/thông thật: thân thẳng, các cành rủ xuống thành tầng lởm chởm (nét kim), mặt hứng sáng nhạt hơn, tuyết đọng trên mặt cành
function pine(x, cx, base, s, col, snow, lx) { const sd = lx || 1, r = srand(Math.round((((cx % TW) + TW) % TW) * 97 + base * 3 + s * 500)), H = 150 * s * (0.85 + r() * 0.3), dk = mix(col, '#06080e', 0.4), lt = mix(col, '#ffffff', 0.12);
  x.fillStyle = mix(col, '#1a1210', 0.55); x.beginPath(); x.moveTo(cx - 3 * s, base + 4 * s); x.lineTo(cx - 0.7 * s, base - H); x.lineTo(cx + 0.7 * s, base - H); x.lineTo(cx + 3 * s, base + 4 * s); x.closePath(); x.fill();
  // cành rủ: mỗi cành một chùm kim lởm chởm; độ dài cành ngẫu nhiên mạnh (cây thật không đều), khoảng cách tầng không đều
  const B = []; let y = base - H; while (y < base - H * 0.08) { const u = (y - (base - H)) / H; for (const side of [-1, 1]) { if (r() < 0.12) continue; const w = (5 + u * 44) * s * (0.55 + r() * 0.6); B.push([y + r() * 3 * s, w, side]); } y += (4 + r() * 7) * s * (0.6 + u * 0.7); }
  const shape = (ax, ay, w, side, k) => { const ex = ax + side * w, ey = ay + w * (0.22 + r() * 0.2); x.moveTo(ax, ay - 1.5 * s); x.quadraticCurveTo(ax + side * w * 0.6, ay - 2.5 * s * k, ex, ey);
    const nn = Math.max(3, Math.round(w / (3 * s))); for (let j = nn; j >= 0; j--) { const u = j / nn, px = ax + (ex - ax) * u, py = ay + (ey - ay) * u; x.lineTo(px + side * 1.3 * s, py + (2 + r() * 5) * s * (0.5 + u) * k); x.lineTo(px - side * 1.2 * s, py + r() * 1.5 * s); } x.closePath(); };
  x.fillStyle = dk; x.beginPath(); for (const [by, w, side] of B) shape(cx, by, w, side, 1.15); x.fill();
  x.fillStyle = col; x.beginPath(); for (const [by, w, side] of B) if (side === sd ? r() < 0.9 : r() < 0.45) shape(cx + side * w * 0.1, by - 1.5 * s, w * 0.85, side, 0.7); x.fill();
  x.fillStyle = lt; x.beginPath(); for (const [by, w, side] of B) if (side === sd && r() < 0.55) shape(cx + side * w * 0.35, by - 2.5 * s, w * 0.6, side, 0.45); x.fill();
  if (snow) { x.fillStyle = snow; x.beginPath(); for (const [by, w, side] of B) { if (r() < 0.25) continue; const a0 = 0.1 + r() * 0.3, a1 = Math.min(1, a0 + 0.2 + r() * 0.45), ey = by + w * 0.3;
      const X = (u) => cx + side * w * u, Y = (u) => by - 2 * s + (ey - by) * u * u; x.moveTo(X(a0), Y(a0)); x.quadraticCurveTo(X((a0 + a1) / 2), Y((a0 + a1) / 2) - 2.2 * s, X(a1), Y(a1)); x.quadraticCurveTo(X((a0 + a1) / 2), Y((a0 + a1) / 2) + 1.2 * s, X(a0), Y(a0)); } x.fill(); } }
// tuyết tùng cao (sugi) – thân thẳng, tán tầng nhọn
function cedar(x, r, cx, base, h, w, col) { x.fillStyle = sh(col, -0.2); x.fillRect(cx - w * 0.06, base - h, w * 0.12, h); x.fillStyle = col; const n = 9; for (let i = 0; i < n; i++) { const u = i / n, y = base - h * 0.25 - u * h * 0.78, ww = w * (1 - u * 0.85) * (0.8 + r() * 0.3); x.beginPath(); x.moveTo(cx - ww, y + 10); x.quadraticCurveTo(cx - ww * 0.3, y - 4, cx, y - 26); x.quadraticCurveTo(cx + ww * 0.3, y - 4, cx + ww, y + 10); x.quadraticCurveTo(cx, y + 2, cx - ww, y + 10); x.fill(); } }
function building(x, r, bx, base, w, h, col, win, wa) { const g = x.createLinearGradient(0, base - h, 0, base); g.addColorStop(0, sh(col, 0.06)); g.addColorStop(1, sh(col, -0.12)); x.fillStyle = g; x.fillRect(bx, base - h, w, h);
  // cửa sổ: đa số tắt; đèn sợi đốt ấm, thỉnh thoảng ánh lạnh; độ sáng khác nhau, rèm che nửa → mặt tiền như ảnh chụp đêm, không lưới ô màu
  if (win) { const fl = 16, cw = 14; for (let yy = base - h + 12; yy < base - 10; yy += fl) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(bx, yy - 3, w, 1); for (let xx = bx + 8; xx < bx + w - 10; xx += cw) { const v = r(); if (v > 0.3) { x.fillStyle = ca(sh(col, -0.25), 0.6); x.fillRect(xx, yy, 7, 9); continue; }
    const c0 = win[(r() * win.length) | 0], c = mix(c0, r() < 0.75 ? '#e8b070' : '#a8b8c8', 0.55); x.globalAlpha = (wa || 1) * (0.35 + r() * 0.55); x.fillStyle = c; x.fillRect(xx, yy, 7, 9); if (r() < 0.4) { x.fillStyle = ca('#000000', 0.35); x.fillRect(xx, yy, 7, 3 + r() * 4); } x.globalAlpha = 1; } } }
  x.fillStyle = 'rgba(255,255,255,0.04)'; x.fillRect(bx, base - h, 2, h); x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(bx + w - 3, base - h, 3, h); }
function deadTree(x, r, cx, base, s, col, depth) { x.strokeStyle = col; x.lineCap = 'round'; const br = (px, py, an, len, w, d) => { const ex = px + Math.sin(an) * len, ey = py - Math.cos(an) * len; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.sin(an + 0.3) * len * 0.5, py - Math.cos(an + 0.3) * len * 0.5, ex, ey); x.stroke(); if (d > 0) { const k = 2 + (r() < 0.4 ? 1 : 0); for (let i = 0; i < k; i++) br(ex, ey, an + (r() - 0.5) * 1.5, len * (0.55 + r() * 0.2), w * 0.62, d - 1); } };
  br(cx, base, (r() - 0.5) * 0.3, 70 * s, 9 * s, depth || 3); }
// tinh thể: 3 mặt (mặt khuất tối, mặt hứng sáng, mặt vát đỉnh sáng nhất), lõi đậm dần về chân, sống cạnh sáng mảnh – đọc thành khối trong suốt, không phải mảng phẳng
// tinh thể thạch anh: thân lăng trụ (2 mặt thấy được: mặt khuất tối, mặt đón sáng), đầu nhọn có mặt vát riêng, sống cạnh sáng, lõi phát sáng từ chân lên, vết rạn bên trong
function crystal(x, cx, base, h, w, col, a, tilt) { const t = tilt || 0, L = Math.hypot(t * h, h), ux = t * h / L, uy = -h / L, nx = -uy, ny = ux, P = (k, m) => [cx + ux * h * k * (L / h) + nx * w * m, base + uy * h * k * (L / h) + ny * w * m];
  const sk = 0.7, B0 = P(0, -1), B1 = P(0, 0.18), B2 = P(0, 1), S0 = P(sk, -0.92), S1 = P(sk * 1.04, 0.2), S2 = P(sk, 0.9), T = P(1, 0.05), F = (pts, f) => { x.fillStyle = f; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) x.lineTo(pts[k][0], pts[k][1]); x.closePath(); x.fill(); };
  const g = x.createLinearGradient(0, base - h, 0, base); g.addColorStop(0, ca(sh(col, 0.05), a)); g.addColorStop(1, ca(sh(col, -0.55), a)); F([B0, S0, T, S2, B2], g);
  F([B0, S0, S1, B1], ca(sh(col, -0.5), a * 0.55)); F([S0, T, S1], ca(sh(col, -0.25), a * 0.5));
  const g2 = x.createLinearGradient(0, base - h, 0, base); g2.addColorStop(0, ca(sh(col, 0.6), a * 0.55)); g2.addColorStop(1, ca(sh(col, 0.15), a * 0.12)); F([B1, S1, S2, B2], g2); F([S1, T, S2], ca(sh(col, 0.75), a * 0.6));
  x.globalCompositeOperation = 'lighter'; const c0 = P(0.2, 0), gl = x.createRadialGradient(c0[0], c0[1], 0, c0[0], c0[1], Math.max(w, h * 0.5)); gl.addColorStop(0, ca(col, 0.35 * a)); gl.addColorStop(1, ca(col, 0)); F([B0, S0, T, S2, B2], gl);
  x.strokeStyle = ca(sh(col, 0.85), 0.55 * a); x.lineWidth = Math.max(0.6, w * 0.07); x.beginPath(); x.moveTo(B1[0], B1[1]); x.lineTo(S1[0], S1[1]); x.lineTo(T[0], T[1]); x.lineTo(S2[0], S2[1]); x.stroke();
  if (h > 40) { x.strokeStyle = ca('#ffffff', 0.18 * a); x.lineWidth = Math.max(0.5, w * 0.04); const q1 = P(0.25, -0.5), q2 = P(0.45, 0.4), q3 = P(0.55, -0.2); x.beginPath(); x.moveTo(q1[0], q1[1]); x.lineTo(q2[0], q2[1]); x.lineTo(q3[0], q3[1]); x.stroke(); }
  over(x); }
// đảo đá nổi: mặt trên phẳng có mép sáng, đáy lởm chởm nhiều mặt vát (mặt hướng sáng nhạt, mặt khuất tối), vân đá ngang, rễ/thạch nhũ rủ ở mũi đáy
function isle(x, r, cx, yy, w, D, top, dark, lip, glow) { const pts = []; for (let k = 0; k <= 10; k++) { const u = k / 10; pts.push([cx - w + 2 * w * u + (k % 10 ? (r() - 0.5) * w * 0.08 : 0), yy + D * Math.pow(Math.sin(u * Math.PI), 0.75) * (k % 10 ? 0.6 + r() * 0.55 : 0)]); }
  const g = x.createLinearGradient(0, yy, 0, yy + D); g.addColorStop(0, top); g.addColorStop(1, dark); x.fillStyle = g; x.beginPath(); x.moveTo(cx - w, yy); for (const [a, b] of pts) x.lineTo(a, b); x.closePath(); x.fill();
  for (let k = 1; k < 10; k++) { const [a, b] = pts[k], [a2, b2] = pts[k + 1], lit = k < 5; x.fillStyle = lit ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.22)'; x.beginPath(); x.moveTo(a, yy + 4); x.lineTo(a, b); x.lineTo(a2, b2); x.lineTo(a + (a2 - a) * 0.5, yy + 4); x.fill(); }
  x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 1; for (let k = 1; k <= 3; k++) { const y = yy + D * k * 0.16, ww = w * (1 - k * 0.2); x.beginPath(); x.moveTo(cx - ww, y); x.quadraticCurveTo(cx, y + (r() - 0.5) * 6, cx + ww, y + (r() - 0.5) * 4); x.stroke(); }
  x.fillStyle = dark; const tip = pts[5]; for (let k = 0; k < 3; k++) { const tx = tip[0] + (k - 1) * w * 0.18, ty = tip[1] - 6 - k * 4, L = 8 + r() * D * 0.3; x.beginPath(); x.moveTo(tx - 3, ty); x.lineTo(tx + 3, ty); x.lineTo(tx, ty + L); x.fill(); }
  x.fillStyle = lip; x.fillRect(cx - w, yy - 4, w * 2, 5); if (glow) { x.fillStyle = glow; x.fillRect(cx - w, yy - 5, w * 2, 1.4); } }
function rock(x, r, cx, base, w, h, col, lx, hi) { const n = 7, P = []; for (let i = 0; i <= n; i++) { const u = i / n, a = Math.PI * u; P.push([cx - Math.cos(a) * w * (0.9 + r() * 0.2), base - Math.sin(a) * h * (0.75 + r() * 0.35)]); }
  x.fillStyle = col; x.beginPath(); x.moveTo(cx - w, base); for (const [a, b] of P) x.lineTo(a, b); x.lineTo(cx + w, base); x.closePath(); x.fill();
  x.fillStyle = hi || ca('#ffffff', 0.12); x.beginPath(); const sd = lx >= 0 ? 1 : -1; x.moveTo(cx, base - h * 0.9); for (const [a, b] of P) if ((a - cx) * sd > 0) x.lineTo(a, b); x.lineTo(cx + sd * w * 0.3, base - h * 0.2); x.closePath(); x.fill(); }
function grass(x, r, x0, x1, base, col, h, dens) { x.strokeStyle = col; x.lineCap = 'round'; x.lineWidth = 1.6; x.beginPath(); for (let xx = x0; xx < x1; xx += dens || 4) { const hh = h * (0.4 + r() * 0.8), lean = (r() - 0.5) * hh * 0.6; x.moveTo(xx, base); x.quadraticCurveTo(xx + lean * 0.3, base - hh * 0.6, xx + lean, base - hh); } x.stroke(); }
function column(x, cx, base, h, w, col, broken, r, lx) { x.fillStyle = col; x.fillRect(cx - w * 0.62, base - w * 0.3, w * 1.24, w * 0.3); x.fillRect(cx - w / 2, base - h, w, h - w * 0.3);
  const sd = lx >= 0 ? 1 : -1; x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(sd > 0 ? cx - w / 2 : cx + w * 0.1, base - h, w * 0.4, h); x.fillStyle = 'rgba(0,0,0,0.12)'; for (let k = 1; k < 4; k++) x.fillRect(cx - w / 2 + k * w / 4, base - h, 1.2, h);
  if (broken) { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(cx - w, base - h - 2); for (let k = 0; k <= 6; k++) x.lineTo(cx - w / 2 + k * w / 6, base - h + 4 + r() * w * 0.9); x.lineTo(cx + w, base - h - 2); x.closePath(); x.fill(); over(x); }
  else { x.fillStyle = col; x.fillRect(cx - w * 0.7, base - h - w * 0.3, w * 1.4, w * 0.32); x.fillRect(cx - w * 0.6, base - h - w * 0.05, w * 1.2, w * 0.1); } }
// vải treo / cờ: phần tĩnh (cột, xà) vẽ sẵn, phần vải là vật thể động
function banner(P, i, cx, base, s, pole, c, c2, h) { const x = P.L[i], hh = (h || 150) * s; x.fillStyle = pole; x.fillRect(cx - 2.5 * s, base - hh - 30 * s, 5 * s, hh + 30 * s); x.fillRect(cx - 2.5 * s, base - hh - 24 * s, 32 * s, 3.5 * s); x.beginPath(); x.arc(cx, base - hh - 32 * s, 4 * s, 0, TAU); x.fill();
  P.prop(i, { k: 'ban', x: cx + 2 * s, y: base - hh - 22 * s, w: 26 * s, h: hh * 0.62, c, c2: c2 || sh(c, -0.35), ph: P.r() * 6 }); }
function warflag(P, i, cx, base, s, pole, c, h) { const x = P.L[i], hh = (h || 200) * s; x.strokeStyle = pole; x.lineWidth = 3.2 * s; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, base); x.lineTo(cx + 4 * s, base - hh); x.stroke(); x.fillStyle = pole; x.beginPath(); x.moveTo(cx + 4 * s, base - hh - 12 * s); x.lineTo(cx + 1 * s, base - hh); x.lineTo(cx + 7 * s, base - hh); x.closePath(); x.fill();
  P.prop(i, { k: 'flag', x: cx + 4 * s, y: base - hh + 4 * s, w: 46 * s, h: 26 * s, c, c2: sh(c, -0.35), ph: P.r() * 6 }); }
function stalactites(x, r, y, n, len, w, col, x0, x1) { x.fillStyle = col; for (let i = 0; i < n; i++) { const cx = (x0 || 0) + r() * ((x1 || TW) - (x0 || 0)), L = len * (0.3 + r() * r() * 1.2), ww = w * (0.5 + r() * 0.7); for (const dx of wrapOff(cx, ww)) { x.beginPath(); x.moveTo(cx + dx - ww, y - 2); x.quadraticCurveTo(cx + dx - ww * 0.3, y + L * 0.5, cx + dx + (r() - 0.5) * 4, y + L); x.quadraticCurveTo(cx + dx + ww * 0.3, y + L * 0.5, cx + dx + ww, y - 2); x.closePath(); x.fill(); } } }
function spears(x, r, cx, base, n, s, col, tilt) { x.strokeStyle = col; x.fillStyle = col; x.lineCap = 'round'; for (let i = 0; i < n; i++) { const bx = cx + (r() - 0.5) * 60 * s, an = (tilt || 0) + (r() - 0.5) * 0.7, L = (60 + r() * 70) * s, ex = bx + Math.sin(an) * L, ey = base - Math.cos(an) * L; x.lineWidth = (1.6 + r()) * s; x.beginPath(); x.moveTo(bx, base); x.lineTo(ex, ey); x.stroke(); if (r() < 0.7) { x.beginPath(); x.moveTo(ex + Math.sin(an) * 12 * s, ey - Math.cos(an) * 12 * s); x.lineTo(ex + Math.cos(an) * 2.5 * s, ey + Math.sin(an) * 2.5 * s); x.lineTo(ex - Math.cos(an) * 2.5 * s, ey - Math.sin(an) * 2.5 * s); x.closePath(); x.fill(); } } }
// dây đèn lồng / dây cờ võng xuống giữa hai điểm
function sagLine(x, x0, y0, x1, y1, sag, col, w) { x.strokeStyle = col; x.lineWidth = w || 1.2; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag * 2, x1, y1); x.stroke(); return (u) => { const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u, my = Math.max(y0, y1) + sag * 2; return [a * x0 + b * (x0 + x1) / 2 + c * x1, a * y0 + b * my + c * y1]; }; }
function pflags(P, i, x0, y0, x1, y1, sag, n, cols) { const f = sagLine(P.L[i], x0, y0, x1, y1, sag, 'rgba(40,30,30,0.7)', 1); P.prop(i, { k: 'pf', x: x0, y: y0, x1, y1, sag, n, cols, ph: P.r() * 6 }); return f; }
function lampLine(P, i, x0, y0, x1, y1, sag, n, col, light, s) { const f = sagLine(P.L[i], x0, y0, x1, y1, sag, 'rgba(20,14,14,0.8)', 1.2); for (let k = 1; k < n; k++) { const [a, b] = f(k / n); chochin(P, i, a, b + 12 * s, s, col, light); } }

// ---------- sân tập võ đường (luyện tập / hướng dẫn) ----------
// mái ngói: mặt mái tô dải màu + hàng ngói ống dọc (sáng/tối xen kẽ), bờ nóc, đầu đao vểnh nhẹ
function tileRoof(x, cx, y, w, h, col, lx, ov) { const o = ov || 0.16, L = cx - w / 2, Rr = cx + w / 2, top = y - h, tw = w * 0.36;
  const P = () => { x.beginPath(); x.moveTo(L - w * o, y + 4); x.quadraticCurveTo(L - w * o * 0.2, y - h * 0.08, L + w * 0.1, y - h * 0.32); x.lineTo(cx - tw / 2, top); x.lineTo(cx + tw / 2, top); x.lineTo(Rr - w * 0.1, y - h * 0.32); x.quadraticCurveTo(Rr + w * o * 0.2, y - h * 0.08, Rr + w * o, y + 4); x.quadraticCurveTo(cx, y - h * 0.06, L - w * o, y + 4); x.closePath(); };
  const g = x.createLinearGradient(0, top, 0, y + 4); g.addColorStop(0, sh(col, 0.12)); g.addColorStop(0.7, col); g.addColorStop(1, sh(col, -0.25)); P(); x.fillStyle = g; x.fill();
  x.save(); P(); x.clip(); const st = 5.5; for (let xx = L - w * o; xx < Rr + w * o; xx += st) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(xx, top, 1.6, h + 10); x.fillStyle = 'rgba(255,250,235,0.07)'; x.fillRect(xx + 2.2, top, 1.4, h + 10); }
  const sg = x.createLinearGradient(lx < 0 ? L : Rr, 0, cx, 0); sg.addColorStop(0, 'rgba(255,245,225,0.16)'); sg.addColorStop(1, 'rgba(255,245,225,0)'); x.fillStyle = sg; x.fillRect(L - w * o, top, w * (1 + 2 * o), h + 10); x.restore();
  x.fillStyle = sh(col, -0.4); x.fillRect(cx - tw / 2 - 6, top - 5, tw + 12, 6); x.fillStyle = 'rgba(255,248,230,0.18)'; x.fillRect(cx - tw / 2 - 6, top - 5, tw + 12, 1.2);
  for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(cx + sd * (tw / 2 + 6), top - 5); x.quadraticCurveTo(cx + sd * (tw / 2 + 14), top - 10, cx + sd * (tw / 2 + 16), top - 14); x.lineTo(cx + sd * (tw / 2 + 12), top + 1); x.closePath(); x.fillStyle = sh(col, -0.4); x.fill(); }
  x.strokeStyle = 'rgba(10,8,8,0.55)'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(L - w * o, y + 4); x.quadraticCurveTo(cx, y - h * 0.06, Rr + w * o, y + 4); x.stroke(); }
// võ đường: nền đá, sàn hiên gỗ, hàng cột, vách trát vữa trắng khung gỗ, cửa giấy shoji kéo mở (trong tối ấm), mái ngói hai tầng, biển gỗ
function dojoHall(P, i, cx, base, s, lx) { const x = P.L[i], w = 520 * s, h = 118 * s, wood = '#3e2e24', woodL = '#5a4334', plaster = '#c8bea9', L = cx - w / 2;
  x.fillStyle = '#6c665c'; x.fillRect(L - 30 * s, base - 16 * s, w + 60 * s, 16 * s); x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(L - 30 * s, base - 16 * s, w + 60 * s, 2);
  x.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 0; k < 18; k++) x.fillRect(L - 30 * s + k * (w + 60 * s) / 18, base - 16 * s, 1.5, 16 * s);
  for (let k = 0; k < 4; k++) { x.fillStyle = k % 2 ? '#5e584e' : '#666056'; x.fillRect(cx - 50 * s + k * 4 * s, base - (4 + k * 4) * s, 100 * s - k * 8 * s, 4 * s); }
  x.fillStyle = woodL; x.fillRect(L - 14 * s, base - 26 * s, w + 28 * s, 10 * s); x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(L - 14 * s, base - 17 * s, w + 28 * s, 2 * s);
  const wy = base - 26 * s - h; x.fillStyle = plaster; x.fillRect(L, wy, w, h * 0.42);
  const sg = x.createLinearGradient(0, wy, 0, wy + h * 0.42); sg.addColorStop(0, 'rgba(60,40,30,0.35)'); sg.addColorStop(0.5, 'rgba(60,40,30,0)'); x.fillStyle = sg; x.fillRect(L, wy, w, h * 0.42);
  const dy = wy + h * 0.42, dh = h * 0.58, nb = 8, bw = w / nb; x.fillStyle = '#1e1410'; x.fillRect(L, dy, w, dh);
  const gl = x.createLinearGradient(0, dy, 0, dy + dh); gl.addColorStop(0, 'rgba(150,100,60,0.5)'); gl.addColorStop(1, 'rgba(60,36,22,0.2)'); x.fillStyle = gl; x.fillRect(L, dy, w, dh);
  for (let k = 0; k < nb; k++) { const bx = L + k * bw, open = k === 2 || k === 3 || k === 5; if (open) { x.fillStyle = 'rgba(210,160,100,0.12)'; x.fillRect(bx + bw * 0.25, dy + dh * 0.55, bw * 0.5, dh * 0.45); x.fillStyle = 'rgba(40,26,18,0.9)'; x.fillRect(bx + bw * 0.42, dy + dh * 0.1, 3 * s, dh * 0.75); x.fillRect(bx + bw * 0.62, dy + dh * 0.1, 3 * s, dh * 0.75); continue; }
    x.fillStyle = '#d8ccb2'; x.fillRect(bx + 3 * s, dy + 2 * s, bw - 6 * s, dh - 4 * s); x.fillStyle = 'rgba(120,90,60,0.14)'; x.fillRect(bx + 3 * s, dy + dh * 0.55, bw - 6 * s, dh * 0.45);
    x.strokeStyle = 'rgba(70,52,40,0.85)'; x.lineWidth = 1.1 * s; x.beginPath(); for (let q = 1; q < 4; q++) { x.moveTo(bx + 3 * s + q * (bw - 6 * s) / 4, dy + 2 * s); x.lineTo(bx + 3 * s + q * (bw - 6 * s) / 4, dy + dh - 2 * s); } for (let q = 1; q < 6; q++) { x.moveTo(bx + 3 * s, dy + q * dh / 6); x.lineTo(bx + bw - 3 * s, dy + q * dh / 6); } x.stroke();
    x.fillStyle = wood; x.fillRect(bx + 3 * s, dy + dh - 7 * s, bw - 6 * s, 5 * s); }
  x.fillStyle = wood; for (let k = 0; k <= nb; k++) { const px = L + k * bw - 4 * s; x.fillRect(px, wy - 4 * s, 8 * s, h + 4 * s); x.fillStyle = lx < 0 ? 'rgba(255,240,220,0.14)' : 'rgba(0,0,0,0.2)'; x.fillRect(px, wy, 2 * s, h); x.fillStyle = wood; }
  x.fillRect(L - 6 * s, wy - 4 * s, w + 12 * s, 7 * s); x.fillRect(L - 6 * s, dy - 3 * s, w + 12 * s, 6 * s);
  x.fillStyle = 'rgba(0,0,0,0.38)'; x.fillRect(L - 12 * s, wy + 3 * s, w + 24 * s, 16 * s);
  tileRoof(x, cx, wy - 2 * s, w * 1.12, 52 * s, '#3c3d43', lx, 0.08);
  const uy = wy - 54 * s; x.fillStyle = plaster; x.fillRect(cx - w * 0.3, uy - 30 * s, w * 0.6, 32 * s); x.fillStyle = wood; for (let k = 0; k <= 6; k++) x.fillRect(cx - w * 0.3 + k * w * 0.1 - 2.5 * s, uy - 30 * s, 5 * s, 32 * s); x.fillRect(cx - w * 0.3, uy - 32 * s, w * 0.6, 4 * s);
  tileRoof(x, cx, uy - 28 * s, w * 0.78, 58 * s, '#383940', lx, 0.1);
  { const bw2 = 74 * s, bh = 22 * s, by = wy - 2 * s - 50 * s * 0.45; x.fillStyle = '#2a1d16'; x.fillRect(cx - bw2 / 2 - 3 * s, by - 3 * s, bw2 + 6 * s, bh + 6 * s); x.fillStyle = '#5a3f2c'; x.fillRect(cx - bw2 / 2, by, bw2, bh); x.fillStyle = 'rgba(240,226,200,0.85)';
    for (let k = 0; k < 3; k++) { const gx = cx - bw2 / 2 + bw2 * (0.22 + k * 0.28); x.fillRect(gx - 4 * s, by + 5 * s, 8 * s, 1.6 * s); x.fillRect(gx - 0.8 * s, by + 4 * s, 1.6 * s, 14 * s); x.fillRect(gx - 5 * s, by + 11 * s, 10 * s, 1.4 * s); x.fillRect(gx - 3.5 * s + (k % 2) * 4 * s, by + 15 * s, 3 * s, 1.4 * s); } }
  for (const sd of [-1, 1]) { const lxp = cx + sd * (w / 2 - bw * 0.5); chochin(P, i, lxp, wy + 26 * s, s * 1.1, '#d8cbb0', null); }
}
// cọc đấm (makiwara): cọc gỗ vuông chôn đất, đầu quấn rơm buộc dây
function makiwara(x, cx, base, s, lx) { const h = 96 * s, w = 9 * s; const g = x.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); g.addColorStop(0, lx < 0 ? '#8a6a4c' : '#4a3626'); g.addColorStop(1, lx < 0 ? '#4a3626' : '#8a6a4c'); x.fillStyle = g;
  x.beginPath(); x.moveTo(cx - w / 2, base); x.lineTo(cx - w * 0.3, base - h); x.lineTo(cx + w * 0.3, base - h); x.lineTo(cx + w / 2, base); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(30,20,14,0.35)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(cx - 1, base); x.lineTo(cx - 0.5, base - h); x.stroke();
  const sy = base - h + 2 * s, sh2 = 26 * s; x.fillStyle = '#b8a070'; x.fillRect(cx - w * 0.55, sy, w * 1.1, sh2); x.strokeStyle = 'rgba(80,60,30,0.6)'; x.lineWidth = 0.7; x.beginPath(); for (let k = 0; k < 9; k++) { x.moveTo(cx - w * 0.55, sy + k * sh2 / 9); x.lineTo(cx + w * 0.55, sy + k * sh2 / 9 + 1.5); } x.stroke();
  x.fillStyle = '#3a2a1e'; for (const u of [0.18, 0.55, 0.88]) x.fillRect(cx - w * 0.6, sy + sh2 * u, w * 1.2, 1.6 * s);
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(cx, base, w * 1.4, 2.2 * s, 0, 0, TAU); x.fill(); }
// giá vũ khí: khung gỗ hai trụ, thanh ngang có khấc, kiếm gỗ / gậy / giáo dựng nghiêng
function weaponRack(x, r, cx, base, s, lx) { const w = 120 * s, h = 92 * s, wd = '#4a3828', L = cx - w / 2; x.fillStyle = wd; x.fillRect(L, base - h, 7 * s, h); x.fillRect(L + w - 7 * s, base - h, 7 * s, h); x.fillRect(L - 6 * s, base - h - 6 * s, w + 12 * s, 7 * s); x.fillRect(L, base - h * 0.35, w, 5 * s); x.fillRect(L - 8 * s, base - 4 * s, 22 * s, 4 * s); x.fillRect(L + w - 14 * s, base - 4 * s, 22 * s, 4 * s);
  x.fillStyle = 'rgba(255,240,210,0.15)'; x.fillRect(L - 6 * s, base - h - 6 * s, w + 12 * s, 1.2);
  for (let k = 0; k < 9; k++) { const bx = L + 12 * s + k * (w - 24 * s) / 8, kind = k % 3, tl = (r() - 0.5) * 0.08; x.save(); x.translate(bx, base - h * 0.35); x.rotate(tl);
    if (kind === 0) { x.fillStyle = '#7a5a3a'; x.fillRect(-2.2 * s, -h * 1.05, 4.4 * s, h * 1.25); x.fillStyle = 'rgba(255,240,210,0.18)'; x.fillRect(-2.2 * s, -h * 1.05, 1.2 * s, h * 1.25); }
    else if (kind === 1) { x.fillStyle = '#6a4c30'; x.beginPath(); x.moveTo(-2 * s, h * 0.2); x.lineTo(-2.4 * s, -h * 0.62); x.quadraticCurveTo(-1.2 * s, -h * 0.82, 1.6 * s, -h * 0.86); x.lineTo(2 * s, -h * 0.6); x.lineTo(2 * s, h * 0.2); x.closePath(); x.fill(); x.fillStyle = '#1e1612'; x.fillRect(-3.6 * s, -h * 0.06, 7.2 * s, 2.4 * s); x.fillStyle = '#2a2220'; x.fillRect(-2.2 * s, -h * 0.04, 4.4 * s, h * 0.24); }
    else { x.fillStyle = '#5e4630'; x.fillRect(-1.6 * s, -h * 1.25, 3.2 * s, h * 1.45); x.fillStyle = '#8a8e94'; x.beginPath(); x.moveTo(-2.4 * s, -h * 1.25); x.lineTo(0, -h * 1.25 - 16 * s); x.lineTo(2.4 * s, -h * 1.25); x.closePath(); x.fill(); x.fillStyle = '#7a2a24'; x.fillRect(-2.2 * s, -h * 1.22, 4.4 * s, 4 * s); }
    x.restore(); } }
// bia rơm (tameshigiri): cuộn chiếu rơm dựng trên cọc gỗ đế chữ thập
function strawTarget(x, cx, base, s) { const h = 70 * s; x.fillStyle = '#3a2c20'; x.fillRect(cx - 1.6 * s, base - h * 0.62, 3.2 * s, h * 0.62); x.fillRect(cx - 14 * s, base - 3 * s, 28 * s, 3 * s);
  const ty = base - h, tw = 9 * s, g = x.createLinearGradient(cx - tw, 0, cx + tw, 0); g.addColorStop(0, '#7a6a44'); g.addColorStop(0.4, '#c8b484'); g.addColorStop(1, '#6a5a38'); x.fillStyle = g; x.fillRect(cx - tw, ty, tw * 2, h * 0.45);
  x.strokeStyle = 'rgba(70,52,26,0.5)'; x.lineWidth = 0.6; x.beginPath(); for (let k = -3; k <= 3; k++) { x.moveTo(cx + k * tw / 3.5, ty); x.lineTo(cx + k * tw / 3.5, ty + h * 0.45); } x.stroke();
  x.fillStyle = '#3a2a1a'; x.fillRect(cx - tw - 0.5, ty + h * 0.12, tw * 2 + 1, 1.4 * s); x.fillRect(cx - tw - 0.5, ty + h * 0.32, tw * 2 + 1, 1.4 * s);
  x.fillStyle = '#d8c89a'; x.beginPath(); x.ellipse(cx, ty, tw, 2.4 * s, 0, 0, TAU); x.fill(); x.fillStyle = 'rgba(90,70,40,0.6)'; x.beginPath(); x.ellipse(cx, ty, tw * 0.5, 1.2 * s, 0, 0, TAU); x.fill(); }
// trống lớn (taiko) trên giá gỗ
function taiko(x, cx, base, s, lx) { const R2 = 27 * s, cy = base - 44 * s; x.fillStyle = '#33261c'; x.fillRect(cx - 30 * s, cy + 8 * s, 6 * s, base - cy - 8 * s); x.fillRect(cx + 24 * s, cy + 8 * s, 6 * s, base - cy - 8 * s); x.fillRect(cx - 36 * s, base - 4 * s, 72 * s, 4 * s); x.fillRect(cx - 32 * s, cy + 6 * s, 64 * s, 4 * s);
  x.fillStyle = '#5a2c1c'; x.beginPath(); x.arc(cx + lx * -3 * s, cy, R2 * 1.04, 0, TAU); x.fill();
  const g = x.createRadialGradient(cx + lx * 8 * s, cy - 8 * s, 2, cx, cy, R2); g.addColorStop(0, '#d6caa8'); g.addColorStop(1, '#a8987a'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R2 * 0.92, 0, TAU); x.fill();
  x.strokeStyle = '#2a1a12'; x.lineWidth = 2.2 * s; x.beginPath(); x.arc(cx, cy, R2 * 0.95, 0, TAU); x.stroke(); x.fillStyle = '#1a1410'; for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; x.beginPath(); x.arc(cx + Math.cos(a) * R2 * 0.98, cy + Math.sin(a) * R2 * 0.98, 1.1 * s, 0, TAU); x.fill(); }
  x.fillStyle = 'rgba(60,40,30,0.16)'; x.beginPath(); x.arc(cx, cy, R2 * 0.35, 0, TAU); x.fill(); }
// thùng nước gỗ đai tre + gáo
function barrel(x, cx, base, s, lx) { const w = 22 * s, h = 28 * s, g = x.createLinearGradient(cx - w, 0, cx + w, 0); g.addColorStop(0, lx < 0 ? '#8a6c4c' : '#4a3626'); g.addColorStop(1, lx < 0 ? '#4a3626' : '#8a6c4c'); x.fillStyle = g; x.fillRect(cx - w, base - h, w * 2, h);
  x.strokeStyle = 'rgba(30,20,14,0.4)'; x.lineWidth = 0.7; x.beginPath(); for (let k = -3; k <= 3; k++) { x.moveTo(cx + k * w / 3.5, base - h); x.lineTo(cx + k * w / 3.5, base); } x.stroke(); x.fillStyle = '#4a4a2a'; x.fillRect(cx - w - 1, base - h * 0.82, w * 2 + 2, 2.4 * s); x.fillRect(cx - w - 1, base - h * 0.22, w * 2 + 2, 2.4 * s);
  x.fillStyle = '#2a3036'; x.beginPath(); x.ellipse(cx, base - h, w, 3.2 * s, 0, 0, TAU); x.fill(); x.fillStyle = 'rgba(200,210,220,0.3)'; x.fillRect(cx - w * 0.5, base - h - 0.6 * s, w * 0.6, 1); x.strokeStyle = '#6a5034'; x.lineWidth = 1.6 * s; x.beginPath(); x.moveTo(cx + 4 * s, base - h); x.lineTo(cx + w + 10 * s, base - h - 16 * s); x.stroke(); }
// tường rào trát vữa: chân đá, thân vữa trắng ố, khung gỗ, mái ngói chạy dọc
function yardWall(x, r, y, h, col) { x.fillStyle = '#5e5850'; x.fillRect(0, y - 16, TW, 16); for (let k = 0; k < 60; k++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.06)'; x.fillRect(r() * TW, y - 16 + r() * 14, 10 + r() * 30, 1.5); }
  x.fillStyle = col; x.fillRect(0, y - h, TW, h - 16); const g = x.createLinearGradient(0, y - h, 0, y - 16); g.addColorStop(0, 'rgba(50,40,30,0.32)'); g.addColorStop(0.25, 'rgba(50,40,30,0)'); g.addColorStop(1, 'rgba(70,60,40,0.22)'); x.fillStyle = g; x.fillRect(0, y - h, TW, h - 16);
  for (let k = 0; k < 40; k++) { const px = r() * TW, w = 20 + r() * 80; x.fillStyle = 'rgba(80,70,50,' + (0.04 + r() * 0.06).toFixed(3) + ')'; x.fillRect(px, y - 16 - r() * 20, w, 4 + r() * 18); }
  x.fillStyle = '#3a2c22'; for (let xx = 0; xx < TW; xx += 100) x.fillRect(xx, y - h, 7, h - 16); x.fillRect(0, y - h * 0.55, TW, 4);
  x.fillStyle = '#34353a'; x.beginPath(); x.moveTo(0, y - h + 2); x.lineTo(TW, y - h + 2); x.lineTo(TW, y - h - 9); x.lineTo(0, y - h - 9); x.fill(); x.fillStyle = '#26272c'; x.fillRect(0, y - h - 13, TW, 5); x.fillStyle = 'rgba(255,248,230,0.16)'; x.fillRect(0, y - h - 13, TW, 1.2);
  x.fillStyle = 'rgba(0,0,0,0.3)'; for (let xx = 0; xx < TW; xx += 5) x.fillRect(xx, y - h - 8, 1.4, 9); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(0, y - h + 2, TW, 6); }

const PAINT = {
  dojo(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r, lx = -1;
    // trời sáng sớm hơi sương: xanh xám nhạt → ngà ấm sát chân trời; nắng xiên từ trái
    skyG(S, [[0, '#5c6f84'], [0.35, '#93a1ad'], [0.7, '#d4c8b2'], [1, '#e8d4b4']]);
    sun(S, 300, 170, 40, '#fffaf0', '#f6e8cc', 0.55);
    for (let i = 0; i < 9; i++) cloud(S, r, r() * TW, 60 + r() * 190, 240 + r() * 300, 40, '#eee8dc', '#9aa2aa', 0.42);
    rays(S, 300, 170, '#fff4dc', 0.035, 6, 0.05, Math.PI * 0.45, 900);
    range(A, r, { base: 480, amp: 150, col: ['#97a2ac', '#b2b8b6'], jag: 0.1, k: 2, oct: 4, lx, lit: '#fffaf0', litA: 0.26, dark: '#5a6676', darkA: 0.14 });
    fogBand(A, 300, 500, '#e4e0d4', 0.6);
    const hb = range(B, r, { base: 540, amp: 120, col: ['#6f7a70', '#87908a'], jag: 0.15, k: 3, lx, lit: '#f4f0dc', litA: 0.22, dark: '#2a3438', darkA: 0.18 });
    for (let i = 0; i < 26; i++) { const cx = r() * TW; for (const dx of wrapOff(cx, 40)) tree(B, r, cx + dx, hb(cx) + 14, 0.32 + r() * 0.16, '#3a4038', r() < 0.5 ? '#56625a' : '#4c5850', null, '#a8b0a0', lx); }
    pagoda(B, 1330, hb(1330) + 10, 0.42, '#4c4e52', 3);
    fogBand(B, 400, 600, '#e4dccb', 0.34);
    // tầng giữa: tán thông / phong sau tường, mái võ đường, tường rào trát vữa chạy suốt
    for (let i = 0; i < 12; i++) { const cx = r() * TW; if (Math.abs(cx - 800) < 300) continue; for (const dx of wrapOff(cx, 90)) tree(C, r, cx + dx, 560, 0.75 + r() * 0.3, '#2e2620', r() < 0.25 ? '#7a4a30' : '#3e5040', null, '#c8c4a0', lx); }
    yardWall(C, r, 604, 74, '#c2b8a2');
    dojoHall(P, 2, 800, 604, 1, lx);
    fogBand(C, 500, 620, '#e4dccb', 0.08);
    // sân tập: giá vũ khí, cọc đấm, bia rơm, trống, đèn đá, cờ dọc (nobori) bay trong gió
    weaponRack(D, r, 300, 606, 1, lx); for (const cx of [1150, 1200, 1250]) makiwara(D, cx, 608, 1, lx);
    strawTarget(D, 520, 608, 1); strawTarget(D, 560, 608, 0.9); strawTarget(D, 1440, 608, 1.05);
    taiko(D, 1010, 608, 1, lx); lantern(P, 3, 120, 608, 1.25, '#6a665e', null); lantern(P, 3, 1560, 608, 1.25, '#6a665e', null);
    for (const [cx, c] of [[420, '#b4aa94'], [690, '#2c2a2e'], [1330, '#b4aa94']]) { D.fillStyle = '#2e241c'; D.fillRect(cx - 2, 430, 4, 178); D.fillRect(cx - 2, 432, 26, 3); P.prop(3, { k: 'ban', x: cx + 2, y: 434, w: 22, h: 120, c, c2: c === '#2c2a2e' ? '#1e1c20' : '#958b76', ph: r() * 6, ink: c === '#2c2a2e' ? '#d8ccb0' : '#2a2420' }); }
    for (let i = 0; i < 4; i++) { const cx = r() * TW; for (const dx of wrapOff(cx, 60)) grass(D, r, cx + dx - 50, cx + dx + 50, 609, 'rgba(70,74,52,0.8)', 9, 4); }
    // mép sàn: thanh gỗ viền sàn tập, bao rơm, thùng nước, kiếm gỗ dựa
    E.fillStyle = '#4e3a2a'; E.fillRect(0, 610, TW, 10); E.fillStyle = 'rgba(255,240,215,0.07)'; E.fillRect(0, 610, TW, 1); E.fillStyle = 'rgba(0,0,0,0.3)'; for (let xx = 0; xx < TW; xx += 160) E.fillRect(xx, 610, 1.5, 10);
    barrel(E, 860, 612, 1, lx); barrel(E, 205, 612, 0.85, lx);
    for (const cx of [620, 1520]) { for (let k = 0; k < 3; k++) { const bx = cx + (k - 1) * 30, by = 612 - (k === 1 ? 0 : 0); E.fillStyle = k % 2 ? '#7e6a44' : '#74603c'; E.beginPath(); E.ellipse(bx, by - 11, 16, 11, 0, 0, TAU); E.fill(); E.strokeStyle = 'rgba(200,176,120,0.3)'; E.lineWidth = 0.7; E.beginPath(); for (let q = -3; q <= 3; q++) { E.moveTo(bx - 14, by - 11 + q * 2.6); E.quadraticCurveTo(bx, by - 13 + q * 3, bx + 14, by - 11 + q * 2.6); } E.stroke(); E.strokeStyle = 'rgba(40,28,14,0.7)'; E.lineWidth = 1.4; E.beginPath(); E.moveTo(bx - 5, by - 21); E.lineTo(bx - 5, by - 1); E.moveTo(bx + 5, by - 21); E.lineTo(bx + 5, by - 1); E.stroke(); } E.fillStyle = '#806c46'; E.beginPath(); E.ellipse(cx - 15, 590, 16, 10, 0, 0, TAU); E.fill(); }
    P.mist(1, 520, 90, 0.5, 4); P.mist(2, 570, 70, 0.4, 7); P.mist(3, 606, 40, 0.3, 11);
  },
  temple(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#5a3a78'], [0.3, '#c86a78'], [0.55, '#f6a070'], [0.75, '#ffd49a'], [1, '#ffe8c0']]);
    sun(S, 1180, 400, 56, '#fff2c8', '#ffc880', 1);
    streaks(S, r, 14, 90, 330, ['#ffcfa8', '#f29a8e', '#ffe6c8', '#b86a8a'], 0.5);
    for (let i = 0; i < 6; i++) cloud(S, r, 200 + r() * 1200, 120 + r() * 160, 200 + r() * 200, 30, '#ffcaa0', '#a8607a', 0.55, 1);
    rays(S, 1180, 400, '#ffe0a8', 0.12, 9, Math.PI * 0.5, Math.PI * 0.98, 900);
    birds(S, r, 9, 940, 250, 120, 'rgba(80,36,60,0.6)');
    const hA = range(A, r, { base: 470, amp: 170, col: ['#e2a096', '#f2c2a6'], jag: 0.3, k: 3, lx: 1, lit: '#fff0d0', litA: 0.3, dark: '#a05a7a', darkA: 0.18, gully: 0.06 });
    pagoda(A, 260, hA(260) + 6, 0.3, '#c98a90'); pagoda(A, 1420, hA(1420) + 6, 0.22, '#d09496');
    fogBand(A, 330, 500, '#ffcf9a', 0.55);
    const h2 = range(B, r, { base: 530, amp: 110, col: ['#bc6676', '#cc8a8c'], jag: 0.15, k: 2, lx: 1, lit: '#ffd8b0', litA: 0.3, dark: '#6a2a4a', darkA: 0.22 });
    // điểm nhấn: cột đá dựng đứng mang chùa trên đỉnh, đón nắng chiều bên phải
    const cl = (cx, top, w, col) => { B.fillStyle = col; B.beginPath(); B.moveTo(cx - w * 0.75, h2(cx) + 30); for (let k = 0; k <= 8; k++) { const u = k / 8; B.lineTo(cx - w * (0.75 - u * 0.3) + (r() - 0.5) * 10, h2(cx) + 30 - (h2(cx) + 30 - top) * u); } B.lineTo(cx + w * 0.42, top + 4); for (let k = 8; k >= 0; k--) { const u = k / 8; B.lineTo(cx + w * (0.75 - u * 0.3) + (r() - 0.5) * 10, h2(cx) + 30 - (h2(cx) + 30 - top) * u); } B.closePath(); B.fill();
      const g = B.createLinearGradient(cx, 0, cx + w * 0.7, 0); g.addColorStop(0, ca('#ffd0a0', 0)); g.addColorStop(1, ca('#ffd0a0', 0.35)); B.globalCompositeOperation = 'source-atop'; B.fillStyle = g; B.fillRect(cx, top, w * 0.8, h2(cx) - top + 30); over(B); };
    cl(420, 270, 120, '#8a4a62'); pagoda(B, 420, 274, 0.62, '#5a2a46', 5, '#ffc070'); for (let i = 0; i < 5; i++) pine(B, 365 + i * 26 + r() * 8, 276, 0.3 + r() * 0.12, '#4a2a40', null, 1);
    cl(560, 380, 70, '#9a5468'); pine(B, 560, 384, 0.4, '#5a2a46');
    fogBand(B, 430, 580, '#ffcf9a', 0.5);
    range(C, r, { base: 566, amp: 62, col: ['#8a3e5e', '#a0566a'], k: 3, lx: 1, lit: '#ffb890', litA: 0.25 });
    hall(C, 1050, 556, 0.5, '#6a2e48', '#ffb060', '#4a1e38'); pagoda(C, 1260, 560, 0.72, '#5a2a46', 4);
    for (let i = 0; i < 9; i++) { const cx = r() * TW; if (Math.abs(cx - 1050) < 120) continue; for (const dx of wrapOff(cx, 80)) tree(C, r, cx + dx, 578, 0.5 + r() * 0.25, '#4a1e38', '#8a3a50', null, '#c8605a', 1); }
    fogBand(C, 500, 600, '#ffcf9a', 0.35);
    // cận cảnh: tường chùa mái ngói, cây phong đỏ, cổng torii lớn
    { D.fillStyle = '#4a1e36'; D.fillRect(0, 556, TW, 44); D.fillStyle = '#2e1024'; D.beginPath(); D.moveTo(0, 552); for (let xx = 0; xx <= TW; xx += 40) D.lineTo(xx, 546 + Math.sin(xx * 0.05) * 1.5); D.lineTo(TW, 562); D.lineTo(0, 562); D.closePath(); D.fill(); D.fillStyle = 'rgba(255,200,150,0.22)'; D.fillRect(0, 546, TW, 2); D.strokeStyle = 'rgba(0,0,0,0.25)'; D.lineWidth = 1; D.beginPath(); for (let xx = 0; xx < TW; xx += 9) { D.moveTo(xx, 548); D.lineTo(xx, 561); } D.stroke(); D.fillStyle = 'rgba(0,0,0,0.18)'; for (let xx = 30; xx < TW; xx += 120) D.fillRect(xx, 562, 6, 38); }
    for (const cx of [140, 560, 1180, 1480]) tree(D, r, cx, 600, 1.15 + r() * 0.3, '#2a0e20', '#8a2a34', null, '#f0784a', 1);
    torii(D, 820, 600, 1.75, '#7a1e2a', 'rgba(255,190,140,0.5)');
    E.fillStyle = '#3a1830'; E.fillRect(0, 604, TW, 16); E.fillStyle = 'rgba(255,190,140,0.2)'; E.fillRect(0, 604, TW, 1.5);
    for (let xx = 20; xx < TW; xx += 64) { E.fillStyle = '#2e1228'; E.fillRect(xx, 584, 10, 22); E.fillRect(xx - 3, 580, 16, 5); } E.fillStyle = '#2e1228'; E.fillRect(0, 590, TW, 4);
    for (let i = 0; i < 5; i++) lantern(P, 5, 120 + i * 330, 604, 1.15, '#24101e', '#ffb36a');
    banner(P, 5, 300, 606, 1.05, '#24101e', '#b8323a', null, 130); banner(P, 5, 960, 606, 1.05, '#24101e', '#c8a040', null, 130); banner(P, 5, 1360, 606, 1.05, '#24101e', '#b8323a', null, 130);
    grass(E, r, 0, TW, 606, 'rgba(60,24,40,0.9)', 10, 7);
    P.mist(2, 548, 70, 0.55, 6); P.mist(3, 590, 46, 0.4, 10);
  },
  bamboo(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#a8d4b8'], [0.45, '#d8efd8'], [0.8, '#f2fbe8'], [1, '#f8fff0']]);
    sun(S, 380, 230, 46, '#fffff0', '#f8ffe0', 0.8);
    streaks(S, r, 8, 120, 300, ['#ffffff', '#e8f6e0'], 0.4);
    rays(S, 380, 230, '#fffff0', 0.14, 9, -0.1, Math.PI * 0.6, 900);
    range(A, r, { base: 460, amp: 190, col: ['#b0d8ba', '#d0ead0'], jag: 0.25, k: 2, lx: -1, lit: '#ffffff', litA: 0.3, dark: '#6a9a80', darkA: 0.14, gully: 0.05 });
    fogBand(A, 330, 520, '#e8f6dc', 0.6);
    range(B, r, { base: 530, amp: 110, col: ['#90c49e', '#acd6b2'], k: 3, lx: -1, lit: '#f4ffe8', litA: 0.25 });
    pagoda(B, 1180, 470, 0.4, '#6a9a7a', 3);
    for (let i = 0; i < 46; i++) { const xx = r() * TW, w = 3 + r() * 2; B.fillStyle = r() < 0.5 ? '#9ac8a4' : '#86b892'; B.fillRect(xx, 260 + r() * 140, w, LH); }
    fogBand(B, 300, 600, '#e4f4dc', 0.5);
    // tầng giữa: thân trúc + bức tường cổng trăng (nhìn xuyên qua vòng tròn thấy sương phía sau)
    for (let i = 0; i < 34; i++) { const xx = r() * TW, w = 5 + r() * 3, col = r() < 0.5 ? '#6aa07a' : '#5a946c'; C.fillStyle = col; C.fillRect(xx, 120 + r() * 120, w, LH); C.fillStyle = sh(col, -0.2); for (let y = 200 + r() * 60; y < LH; y += 50 + r() * 30) C.fillRect(xx - 0.5, y, w + 1, 2); C.fillStyle = 'rgba(255,255,230,0.25)'; C.fillRect(xx + (P.V.L[0] < 0 ? 0 : w - 1.5), 120, 1.5, LH); }
    { const cx = 840, top = 470; C.fillStyle = '#e8eadc'; C.fillRect(cx - 220, top, 440, 140); C.fillStyle = 'rgba(0,0,0,0.12)'; C.fillRect(cx + 40, top, 180, 140); roofCurve(C, cx, top + 2, 470, 16, '#3a4a44'); C.fillStyle = '#4a5a52'; C.fillRect(cx - 230, top + 2, 460, 4);
      C.globalCompositeOperation = 'destination-out'; C.beginPath(); C.arc(cx, top + 86, 58, 0, TAU); C.fill(); C.fillRect(cx - 58, top + 86, 116, 60); over(C); C.strokeStyle = '#7a8a7e'; C.lineWidth = 5; C.beginPath(); C.arc(cx, top + 86, 60, Math.PI, TAU); C.moveTo(cx - 60, top + 86); C.lineTo(cx - 60, LH); C.moveTo(cx + 60, top + 86); C.lineTo(cx + 60, LH); C.stroke();
      for (let k = 0; k < 2; k++) { C.fillStyle = '#c8ccbc'; C.fillRect(cx - 190 + k * 300, top + 30, 70, 50); C.strokeStyle = '#5a6a62'; C.lineWidth = 2; C.strokeRect(cx - 190 + k * 300, top + 30, 70, 50); C.beginPath(); for (let q = 1; q < 4; q++) { C.moveTo(cx - 190 + k * 300 + q * 17.5, top + 30); C.lineTo(cx - 190 + k * 300 + q * 17.5, top + 80); } C.moveTo(cx - 190 + k * 300, top + 55); C.lineTo(cx - 120 + k * 300, top + 55); C.stroke(); } }
    fogBand(C, 380, 620, '#e8f6dc', 0.3);
    for (let i = 0; i < 30; i++) { const xx = r() * TW; if (Math.abs(xx - 840) < 90) continue; const w = 11 + r() * 10, c = r() < 0.5 ? '#2f6a44' : '#3a7a4e';
      for (const dx of wrapOff(xx, w + 50)) { const X = xx + dx, g = D.createLinearGradient(X, 0, X + w, 0); g.addColorStop(0, sh(c, 0.28)); g.addColorStop(0.35, c); g.addColorStop(1, sh(c, -0.4)); D.fillStyle = g; D.fillRect(X, 140, w, LH);
        const rr = srand(i * 31 + 7); for (let y = 160 + rr() * 60; y < LH; y += 70 + rr() * 40) { D.fillStyle = sh(c, -0.45); D.fillRect(X - 1, y, w + 2, 3); D.fillStyle = 'rgba(255,255,230,0.2)'; D.fillRect(X, y + 3, w, 1.5); }
        for (let k = 0; k < 4; k++) { const ly = 170 + rr() * 300, s = rr() < 0.5 ? -1 : 1; D.fillStyle = rr() < 0.4 ? '#5fae6a' : '#4a9a5c'; for (let q = 0; q < 3; q++) { const L = 34 + q * 8, dy = q * 7 - 6; D.beginPath(); D.moveTo(X + w / 2, ly); D.quadraticCurveTo(X + w / 2 + s * L * 0.6, ly + dy - 8, X + w / 2 + s * L, ly + dy + 8); D.quadraticCurveTo(X + w / 2 + s * L * 0.5, ly + dy + 2, X + w / 2, ly); D.fill(); } } } }
    D.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const sx = r() * TW, w = 30 + r() * 50, g = D.createLinearGradient(0, 150, 0, LH); g.addColorStop(0, 'rgba(255,255,220,0.16)'); g.addColorStop(1, 'rgba(255,255,220,0)'); D.fillStyle = g; for (const dx of wrapOff(sx, 200)) { D.beginPath(); D.moveTo(sx + dx, 150); D.lineTo(sx + dx + w, 150); D.lineTo(sx + dx + w + 160, LH); D.lineTo(sx + dx + 180, LH); D.closePath(); D.fill(); } } over(D);
    for (let xx = 0; xx < TW; xx += 50 + r() * 70) { const w = 26 + r() * 40, h = 10 + r() * 16; E.fillStyle = '#2a5638'; E.beginPath(); E.ellipse(xx, 612, w, h, 0, Math.PI, TAU); E.fill(); grass(E, r, xx - w * 0.6, xx + w * 0.6, 610, '#3a6e46', h + 12, 5); }
    for (let i = 0; i < 4; i++) rock(E, r, 200 + i * 400 + r() * 100, 612, 26 + r() * 14, 18 + r() * 10, '#4a5a4a', -1, 'rgba(200,230,160,0.25)');
    { E.strokeStyle = '#5a4428'; E.lineWidth = 4; E.beginPath(); for (let xx = 0; xx < TW; xx += 46) { E.moveTo(xx, 612); E.lineTo(xx, 566); } E.moveTo(0, 578); E.lineTo(TW, 578); E.moveTo(0, 594); E.lineTo(TW, 594); E.stroke(); E.strokeStyle = 'rgba(255,240,200,0.3)'; E.lineWidth = 1; E.beginPath(); E.moveTo(0, 576.5); E.lineTo(TW, 576.5); E.stroke(); }
    lantern(P, 5, 620, 612, 1.1, '#5a6a5a', null); lantern(P, 5, 1320, 612, 1.1, '#5a6a5a', null);
    for (const cx of [230, 1010, 1500]) P.prop(5, { k: 'ban', x: cx, y: 570, w: 9, h: 46, c: '#f4f2e4', c2: '#c8c8b4', ph: r() * 6 });
    P.mist(2, 540, 90, 0.6, 5); P.mist(3, 600, 60, 0.45, 9);
  },
  roof(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#0a0822'], [0.45, '#221a50'], [0.8, '#43347a'], [1, '#6a4a90']]);
    stars(S, r, 260, 420);
    sun(S, 1250, 150, 44, '#fff6d8', '#a8a0ff', 0.7); S.fillStyle = 'rgba(160,150,190,0.25)'; for (let i = 0; i < 6; i++) { S.beginPath(); S.arc(1236 + r() * 30, 136 + r() * 30, 4 + r() * 7, 0, TAU); S.fill(); }
    cloud(S, r, 520, 210, 380, 40, '#4a4080', '#221c50', 0.6); cloud(S, r, 1100, 260, 320, 34, '#6a5aa0', '#2e2860', 0.5); cloud(S, r, 1300, 180, 200, 20, '#8a80c8', '#3a3270', 0.5);
    for (let xx = 0; xx < TW; xx += 26 + r() * 34) building(A, r, xx, 560, 30 + r() * 46, 90 + r() * 170, '#463c80', ['#8a7ac8', '#7a8ac8'], 0.45);
    fogBand(A, 380, 560, '#7a4a9a', 0.55); bglow(A, 400, 560, 360, '#ff6ab0', 0.2, 1); bglow(A, 1200, 560, 300, '#5ad8ff', 0.16, 1);
    for (let xx = 0; xx < TW; xx += 40 + r() * 50) { if (Math.abs(xx - 520) < 80) continue; building(B, r, xx, 580, 40 + r() * 60, 120 + r() * 220, '#2a2452', ['#ffd38a', '#8ad8ff', '#ff8ac0']); }
    // điểm nhấn: tháp cao nhiều tầng mái cong, đèn hiệu đỏ trên đỉnh
    { const cx = 520; let y = 580, w = 120; B.fillStyle = '#231e48'; for (let k = 0; k < 6; k++) { const h = 56 - k * 3; B.fillStyle = '#231e48'; B.fillRect(cx - w / 2, y - h, w, h); for (let q = 0; q < 4; q++) for (let p = 0; p < (w / 16 | 0); p++) if (r() < 0.55) { B.fillStyle = r() < 0.7 ? '#ffd38a' : '#ff9ac0'; B.fillRect(cx - w / 2 + 6 + p * 16, y - h + 8 + q * 12, 7, 6); } roofCurve(B, cx, y - h, w * 1.15, 12, '#1a1638'); y -= h + 8; w *= 0.86; }
      B.fillStyle = '#1a1638'; B.fillRect(cx - 2, y - 70, 4, 72); P.prop(2, { k: 'lamp', x: cx, y: y - 72, r: 26, c: '#ff3a3a', a: 0.8, blink: 1 }); bglow(B, cx, y + 120, 160, '#ff8ac0', 0.12, 1); }
    fogBand(B, 420, 600, '#4a3f7a', 0.4);
    for (let xx = -20; xx < TW; xx += 90 + r() * 90) { const w = 80 + r() * 110, h = 50 + r() * 150; building(C, r, xx, 600, w, h, '#1c1838', ['#ffcf6a', '#5ad8ff', '#ff8ac0']);
      if (r() < 0.45) { const c = ['#ff4a8a', '#4af2ff', '#c8ff4a'][(r() * 3) | 0]; bglow(C, xx + 23, 600 - h + 38, 70, c, 0.2, 1); C.strokeStyle = c; C.lineWidth = 2.5; C.strokeRect(xx + 10, 600 - h + 14, 26, 48); P.prop(3, { k: 'neon', x: xx + 23, y: 600 - h + 38, w: 30, h: 52, c, ph: r() * 9 }); } }
    fogBand(C, 470, 620, '#4a3f7a', 0.35);
    // cận cảnh: nhà mái ngói cong, bồn nước, ăng-ten, biển hiệu
    for (let xx = 30; xx < TW; xx += 230 + r() * 120) { const w = 150 + r() * 70, h = 70 + r() * 70, base = 600; D.fillStyle = '#16122c'; D.fillRect(xx, base - h, w, h); for (let q = 0; q < 3; q++) if (r() < 0.7) { D.fillStyle = r() < 0.6 ? '#ffc870' : '#7ad8ff'; D.fillRect(xx + 14 + q * (w - 30) / 3, base - h + 18, 16, 20); D.fillStyle = 'rgba(0,0,0,0.35)'; D.fillRect(xx + 21 + q * (w - 30) / 3, base - h + 18, 2, 20); }
      roofCurve(D, xx + w / 2, base - h, w * 1.25, 30, '#0e0c20'); D.fillStyle = 'rgba(184,176,255,0.28)'; D.fillRect(xx + w * 0.2, base - h - 30, w * 0.6, 1.5);
      if (r() < 0.5) { const tx = xx + w * 0.7; D.fillStyle = '#0e0c20'; D.fillRect(tx, base - h - 70, 34, 30); D.fillRect(tx + 3, base - h - 40, 3, 14); D.fillRect(tx + 28, base - h - 40, 3, 14); D.beginPath(); D.moveTo(tx - 2, base - h - 70); D.lineTo(tx + 17, base - h - 84); D.lineTo(tx + 36, base - h - 70); D.fill(); }
      else { D.strokeStyle = '#0e0c20'; D.lineWidth = 2; D.beginPath(); D.moveTo(xx + w * 0.3, base - h - 20); D.lineTo(xx + w * 0.3, base - h - 80); D.moveTo(xx + w * 0.3 - 12, base - h - 66); D.lineTo(xx + w * 0.3 + 12, base - h - 66); D.stroke(); P.prop(4, { k: 'lamp', x: xx + w * 0.3, y: base - h - 80, r: 14, c: '#ff4a4a', a: 0.9, blink: 1 }); } }
    D.strokeStyle = 'rgba(8,6,20,0.85)'; D.lineWidth = 1.3; for (let i = 0; i < 8; i++) { const x0 = r() * TW, y0 = 430 + r() * 100, x1 = x0 + 140 + r() * 200, y1 = 430 + r() * 100; for (const dx of wrapOff(x0, x1 - x0 + 20)) { D.beginPath(); D.moveTo(x0 + dx, y0); D.quadraticCurveTo((x0 + x1) / 2 + dx, Math.max(y0, y1) + 30, x1 + dx, y1); D.stroke(); } }
    // mép mái: lan can, cục điều hoà, dây phơi đồ, dây đèn lồng
    E.fillStyle = '#100c22'; E.fillRect(0, 596, TW, 24); E.fillStyle = 'rgba(184,176,255,0.22)'; E.fillRect(0, 596, TW, 1.5);
    E.strokeStyle = '#100c22'; E.lineWidth = 2; E.beginPath(); for (let xx = 0; xx < TW; xx += 22) { E.moveTo(xx, 596); E.lineTo(xx, 572); } E.moveTo(0, 572); E.lineTo(TW, 572); E.stroke();
    for (const cx of [180, 900, 1380]) { E.fillStyle = '#1a1632'; E.fillRect(cx, 560, 54, 36); E.strokeStyle = 'rgba(184,176,255,0.2)'; E.lineWidth = 1; E.beginPath(); E.arc(cx + 27, 578, 12, 0, TAU); E.stroke(); }
    lampLine(P, 5, 380, 520, 760, 530, 18, 6, '#e8463a', '#ff8a50', 0.9);
    lampLine(P, 5, 1040, 528, 1300, 516, 14, 4, '#e8463a', '#ff8a50', 0.9);
    { const f = sagLine(E, 1460, 540, 1700, 548, 8, 'rgba(10,8,20,0.9)', 1); for (let k = 1; k < 4; k++) { const [a, b] = f(k / 4); P.prop(5, { k: 'ban', x: a - 10, y: b, w: 18, h: 30, c: ['#c84a5a', '#d8d0c0', '#4a7ac8'][k - 1], c2: null, ph: r() * 6 }); } }
    P.mist(2, 560, 80, 0.4, 7); P.mist(3, 590, 50, 0.3, 12);
  },
  snow(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#7aa8e0'], [0.45, '#bcd6f6'], [0.8, '#e8f2ff'], [1, '#f6faff']]);
    sun(S, 1150, 170, 34, '#ffffff', '#ffffff', 0.6);
    streaks(S, r, 8, 90, 280, ['#ffffff', '#e0ecff'], 0.45);
    // dãy núi tuyết xa: sống núi lởm chởm, tuyết phủ theo độ cao, mặt khuất nắng xanh lạnh
    range(A, r, { base: 450, amp: 250, col: ['#a4b8d4', '#c8d6ea'], jag: 0.55, k: 3, oct: 6, lx: 1, lit: '#ffffff', litA: 0.3, dark: '#3c5c90', darkA: 0.34, gully: 0.05, snow: { line: 330, ext: 70, col: '#eef4fc', rock: 'rgba(110,130,170,0.35)' } });
    fogBand(A, 250, 470, '#f2f8ff', 0.55);
    // điểm nhấn: đỉnh chính sừng sững (vai núi hai bên, sườn phải hứng nắng sớm), sông băng chảy xuống khe
    const cxS = 700; range(B, r, { base: 540, amp: 400, col: ['#8ca4c8', '#a8bcd8'], k: 2, oct: 4, step: 5, soft: [cxS - 520, cxS + 520, '#fff8ee', '#26467a', 0.3, 0.3], spur: [[cxS, 140, cxS - 150, 560, -1, 0.32], [cxS + 60, 250, cxS + 160, 560, -1, 0.12], [cxS - 230, 330, cxS - 330, 560, -1, 0.1]],
      hf: (xx, f2) => { const d = Math.abs(xx - cxS) / 520, sd = Math.abs(xx - cxS - 230) / 160; return Math.max(0, Math.pow(Math.max(0, 1 - d), 1.7) * 0.95 + Math.max(0, 1 - sd) * 0.12 + 0.05 * f2(xx) * Math.max(0, 1 - d)); },
      snow: { line: 300, ext: 110, col: '#f6f9ff', fq: 0.06, rock: 'rgba(90,110,150,0.4)' } });
    fogBand(B, 330, 560, '#f2f8ff', 0.5);
    range(C, r, { base: 566, amp: 110, col: ['#7a96bc', '#8aa4c8'], jag: 0.3, k: 4, lx: 1, lit: '#ffffff', litA: 0.25, dark: '#2a4a7a', darkA: 0.3, snow: { line: 505, ext: 30, col: '#eef4ff' } });
    // tu viện trên vách
    { C.fillStyle = '#5a6a8a'; C.beginPath(); C.moveTo(1040, 600); C.lineTo(1060, 470); C.lineTo(1250, 460); C.lineTo(1290, 600); C.closePath(); C.fill(); hall(C, 1150, 466, 0.42, '#8a4a44', null, '#3a2a3a'); C.fillStyle = '#ffffff'; C.fillRect(1090, 393, 120, 3); pagoda(C, 1265, 462, 0.45, '#7a4440', 3); pflags(P, 3, 1060, 430, 1240, 400, 10, 9, ['#9a5448', '#b09a58', '#56709a', '#5a8a72', '#ddd8cc']); }
    for (let i = 0; i < 40; i++) pine(C, r() * TW, 590 - r() * 14, 0.3 + r() * 0.15, '#7a98b8', '#eef4ff', 1);
    fogBand(C, 470, 610, '#ffffff', 0.35);
    for (let i = 0; i < 22; i++) { const cx = r() * TW, s = 0.8 + r() * 0.8; for (const dx of wrapOff(cx, 50 * s)) pine(D, cx + dx, 600 - r() * 30, s, '#2f4a5a', '#ffffff', 1); }
    for (let i = 0; i < 6; i++) rock(D, r, r() * TW, 602, 40 + r() * 40, 30 + r() * 26, '#5a6a80', 1, 'rgba(255,255,255,0.75)');
    D.fillStyle = '#d8e4f6'; D.beginPath(); D.moveTo(0, 604); for (let xx = 0; xx <= TW; xx += 40) D.lineTo(xx, 596 - Math.abs(Math.sin(xx * 0.004 * TAU / 2.5)) * 14); D.lineTo(TW, 620); D.lineTo(0, 620); D.fill();
    E.fillStyle = '#eef4ff'; E.beginPath(); E.moveTo(0, 620); for (let xx = 0; xx <= TW; xx += 60) E.lineTo(xx, 604 - r() * 10); E.lineTo(TW, 620); E.closePath(); E.fill();
    for (let xx = 40; xx < TW; xx += 90 + r() * 60) { E.fillStyle = '#4a3a34'; E.fillRect(xx, 568, 7, 44); E.fillStyle = '#ffffff'; E.beginPath(); E.ellipse(xx + 3.5, 568, 6, 3, 0, 0, TAU); E.fill(); }
    for (let i = 0; i < 4; i++) rock(E, r, 200 + i * 380 + r() * 80, 614, 30, 20, '#6a7a90', 1, 'rgba(255,255,255,0.85)');
    pflags(P, 5, 280, 548, 620, 556, 12, 12, ['#9a5448', '#b09a58', '#56709a', '#5a8a72', '#ddd8cc']); pflags(P, 5, 1100, 552, 1400, 546, 12, 10, ['#56709a', '#ddd8cc', '#9a5448', '#5a8a72', '#b09a58']);
    P.mist(2, 520, 90, 0.55, 6); P.mist(3, 590, 60, 0.45, 10);
  },
  volcano(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#120606'], [0.4, '#341010'], [0.75, '#7a2a14'], [1, '#c84a1a']]);
    bglow(S, 810, 300, 600, '#ff6a2a', 0.35, 1);
    for (let i = 0; i < 12; i++) cloud(S, r, r() * TW, 50 + r() * 200, 260 + r() * 260, 54, '#8a3a1e', '#1a0a0a', 0.9, 1);
    range(A, r, { base: 520, amp: 130, col: ['#401814', '#52221a'], jag: 0.6, k: 3, rim: '#ff7a3a', rimA: 0.35, lx: 1, lit: '#ff6a2a', litA: 0.12, dark: '#000000', darkA: 0.2 });
    fogBand(A, 380, 560, '#ff7a3a', 0.28);
    // núi lửa chính: thân tô dải màu, dòng dung nham phát sáng nhiều lớp, cột khói cuộn
    { const g = B.createLinearGradient(0, 200, 0, 560); g.addColorStop(0, '#2a0e0e'); g.addColorStop(1, '#4a1a12'); B.fillStyle = g; B.beginPath(); B.moveTo(420, 560); B.quadraticCurveTo(700, 330, 760, 205); B.lineTo(860, 205); B.quadraticCurveTo(930, 340, 1200, 560); B.closePath(); B.fill();
      B.fillStyle = 'rgba(0,0,0,0.25)'; B.beginPath(); B.moveTo(830, 205); B.lineTo(860, 205); B.quadraticCurveTo(930, 340, 1200, 560); B.lineTo(940, 560); B.closePath(); B.fill();
      B.globalCompositeOperation = 'lighter'; B.lineCap = 'round'; const lv = (w, c) => { B.strokeStyle = c; B.lineWidth = w; B.beginPath(); B.moveTo(800, 208); B.quadraticCurveTo(780, 330, 720, 430); B.lineTo(690, 540); B.moveTo(832, 208); B.quadraticCurveTo(872, 340, 960, 470); B.moveTo(815, 210); B.quadraticCurveTo(830, 300, 815, 380); B.stroke(); };
      lv(18, 'rgba(255,90,30,0.18)'); lv(7, 'rgba(255,120,40,0.55)'); lv(2.5, 'rgba(255,230,150,0.9)'); over(B);
      bglow(B, 810, 200, 120, '#ff8a3a', 0.7, 1); P.prop(2, { k: 'lamp', x: 810, y: 205, r: 110, c: '#ff7a2a', a: 0.35, slow: 1 });
      for (let i = 0; i < 10; i++) { const u = i / 9; cloud(B, r, 800 - u * 280 + (r() - 0.5) * 40, 180 - u * 170, 90 + u * 170, 40 + u * 30, '#9a4224', '#2a1618', 0.88 - u * 0.25, 1); } }
    range(B, r, { base: 572, amp: 70, col: ['#2e1010', '#3a1410'], jag: 0.7, k: 4, lx: 1, rim: '#ff6a2a', rimA: 0.3 });
    fogBand(B, 470, 600, '#ff7a3a', 0.25);
    // lò rèn khổng lồ: tháp đá, miệng lò rực, ống khói
    { const cx = 1240; C.fillStyle = '#221010'; C.fillRect(cx - 150, 470, 300, 140); C.fillRect(cx - 120, 400, 70, 80); C.fillRect(cx + 40, 380, 80, 100); C.fillRect(cx - 30, 330, 40, 150);
      for (const [tx, ty] of [[cx - 120, 400], [cx + 40, 380]]) for (let k = 0; k < 4; k++) C.fillRect(tx + k * 20, ty - 10, 10, 10);
      for (const [fx, fy] of [[cx - 90, 540], [cx, 530], [cx + 90, 540]]) { C.fillStyle = '#ff8a2a'; C.beginPath(); C.moveTo(fx - 22, fy + 40); C.lineTo(fx - 22, fy); C.quadraticCurveTo(fx, fy - 22, fx + 22, fy); C.lineTo(fx + 22, fy + 40); C.fill(); C.fillStyle = '#ffd890'; C.fillRect(fx - 12, fy + 8, 24, 32); bglow(C, fx, fy + 16, 60, '#ff7a2a', 0.5, 1); P.prop(3, { k: 'lamp', x: fx, y: fy + 18, r: 50, c: '#ff7a2a', a: 0.45 }); }
      C.strokeStyle = '#140808'; C.lineWidth = 3; C.beginPath(); C.moveTo(cx - 150, 480); C.quadraticCurveTo(cx - 250, 540, cx - 330, 470); C.moveTo(cx + 150, 470); C.quadraticCurveTo(cx + 230, 520, cx + 300, 450); C.stroke();
      for (let i = 0; i < 4; i++) cloud(C, r, cx - 10 + i * 10, 300 - i * 50, 60 + i * 40, 26 + i * 8, '#5a2a22', '#201214', 0.7 - i * 0.12);
      for (const [bx, by, bh] of [[cx - 140, 474, 70], [cx - 60, 474, 56], [cx + 120, 474, 64]]) { C.fillStyle = '#140808'; C.fillRect(bx - 3, by - 3, 22, 4); P.prop(3, { k: 'ban', x: bx, y: by, w: 16, h: bh, c: '#5a1a12', c2: '#2a0a08', ph: r() * 6 }); } }
    for (let i = 0; i < 6; i++) { const xx = 80 + i * 150 + r() * 40, h = 60 + r() * 90; C.fillStyle = '#261010'; C.beginPath(); C.moveTo(xx - 30, 610); C.lineTo(xx - 6, 610 - h); C.lineTo(xx + 14, 610 - h - 8); C.lineTo(xx + 34, 610); C.fill(); }
    fogBand(C, 500, 620, '#ff7a3a', 0.2);
    // cụm cột bazan (đá nguội nứt lục giác) trên dốc đá vụn: cột so le bậc thang (giữa cao), mặt đỉnh lục giác hắt ánh miệng núi, mặt trái tối, mặt phải hắt dung nham, vết nứt ngang
    for (let i = 0; i < 7; i++) { const n = 4 + Math.floor(r() * 4), cw = 15 + r() * 6, H0 = 50 + r() * 100, xx = r() * TW, X0 = xx - n * cw / 2;
      for (const dx of wrapOff(xx, n * cw)) { let X = X0 + dx; const mid = (n - 1) / 2;
        for (let k = 0; k < n; k++) { const w = cw * (0.85 + r() * 0.3), h = H0 * (1 - Math.pow(Math.abs(k - mid) / (mid + 1), 1.3) * 0.75) * (0.6 + r() * 0.6), top = 604 - h, sk = (k < mid ? -1 : 1) * (2 + r() * 3);
          D.fillStyle = '#1c0b09'; D.fillRect(X, top, w, h); D.fillStyle = '#0e0605'; D.fillRect(X, top, w * 0.4, h); D.fillStyle = 'rgba(255,255,255,0.03)'; D.fillRect(X + w * 0.4, top, 1, h);
          D.fillStyle = '#5a2618'; D.beginPath(); D.moveTo(X - 0.5, top + sk * 0.4); D.lineTo(X + w * 0.4, top - 2.5); D.lineTo(X + w + 0.5, top - sk * 0.4); D.lineTo(X + w * 0.6, top + 2.5); D.closePath(); D.fill();
          D.fillStyle = 'rgba(0,0,0,0.55)'; for (let y = top + 14 + r() * 16; y < 596; y += 18 + r() * 30) { const lft = r() < 0.5; D.fillRect(X + (lft ? 0 : w * 0.4), y, w * (lft ? 0.4 : 0.6), 1.4); }
          D.globalCompositeOperation = 'lighter'; const hh = Math.min(h, 110), gl = D.createLinearGradient(0, 604 - hh, 0, 604); gl.addColorStop(0, 'rgba(255,90,30,0)'); gl.addColorStop(1, 'rgba(255,100,40,0.5)'); D.fillStyle = gl; D.fillRect(X + w * 0.4, 604 - hh, w * 0.6, hh);
          if (r() < 0.35) { D.fillStyle = 'rgba(255,140,60,0.75)'; D.fillRect(X + w - 0.8, 604 - h * (0.15 + r() * 0.35), 1.6, h * 0.2); } over(D); X += w; }
        // dốc đá vụn dưới chân cụm
        const L = X0 + dx - 26, R = X + 26; D.fillStyle = '#160807'; D.beginPath(); D.moveTo(L, 606); for (let u = 0; u <= 8; u++) { const px = L + (R - L) * u / 8, e = 1 - Math.abs(u / 8 - 0.5) * 2; D.lineTo(px, 604 - e * 34 - r() * 8); } D.lineTo(R, 606); D.closePath(); D.fill();
        D.fillStyle = 'rgba(255,110,50,0.18)'; for (let u = 0; u < 10; u++) D.fillRect(L + r() * (R - L), 590 + r() * 14, 2 + r() * 4, 1.2); } }
    { D.globalCompositeOperation = 'lighter'; const g = D.createLinearGradient(0, 520, 0, 610); g.addColorStop(0, 'rgba(255,90,30,0)'); g.addColorStop(1, 'rgba(255,110,40,0.4)'); D.fillStyle = g; D.fillRect(0, 520, TW, 100); over(D); }
    for (let i = 0; i < 7; i++) rock(E, r, r() * TW, 616, 30 + r() * 30, 20 + r() * 20, '#1a0a0a', 0, 'rgba(255,120,60,0.2)');
    for (const cx of [260, 860, 1420]) { E.fillStyle = '#140808'; E.beginPath(); E.moveTo(cx - 16, 616); E.lineTo(cx - 4, 580); E.lineTo(cx + 4, 580); E.lineTo(cx + 16, 616); E.fill(); E.fillRect(cx - 18, 570, 36, 12); E.fillStyle = '#ffb050'; E.fillRect(cx - 14, 566, 28, 5); P.prop(5, { k: 'lamp', x: cx, y: 562, r: 40, c: '#ff8a30', a: 0.65 }); P.prop(5, { k: 'fire', x: cx, y: 568, w: 14, h: 26, c: '#ff8a30' }); }
    E.fillStyle = '#1a0a0a'; E.fillRect(0, 612, TW, 8);
    P.mist(2, 560, 70, 0.35, 8); P.mist(4, 596, 50, 0.3, 14);
  },
  storm(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#10131f'], [0.45, '#262b42'], [0.8, '#40466a'], [1, '#585e80']]);
    for (let i = 0; i < 12; i++) cloud(S, r, r() * TW, 40 + r() * 120, 300 + r() * 260, 60, '#4a5274', '#1c2034', 0.88);
    bglow(S, 1000, 160, 280, '#c8d0ff', 0.14, 1);
    for (let i = 0; i < 10; i++) cloud(S, r, r() * TW, 150 + r() * 130, 240 + r() * 220, 44, '#5e6890', '#2a3048', 0.72);
    S.fillStyle = 'rgba(170,180,215,0.07)'; for (let i = 0; i < 9; i++) { const sx = r() * TW, w = 60 + r() * 120; for (const dx of wrapOff(sx, 260)) { S.beginPath(); S.moveTo(sx + dx, 200); S.lineTo(sx + dx + w, 200); S.lineTo(sx + dx + w - 140, LH); S.lineTo(sx + dx - 140, LH); S.closePath(); S.fill(); } }
    range(A, r, { base: 490, amp: 200, col: ['#3e4462', '#4e5676'], jag: 0.7, k: 2, lx: -1, lit: '#b8c4ee', litA: 0.14, dark: '#10121e', darkA: 0.2, gully: 0.08 });
    fogBand(A, 330, 520, '#8a90b0', 0.42);
    const h2 = range(B, r, { base: 540, amp: 120, col: ['#2c3048', '#3a4060'], jag: 0.6, k: 3, lx: -1, lit: '#a8b4e0', litA: 0.14 });
    // điểm nhấn: pháo đài đổ nát trên vách đá, một ô cửa còn le lói lửa
    { const cx = 1080, top = 330; B.fillStyle = '#262a40'; B.beginPath(); B.moveTo(cx - 180, h2(cx - 180) + 20); B.lineTo(cx - 120, top + 40); B.lineTo(cx + 110, top + 30); B.lineTo(cx + 190, h2(cx + 190) + 20); B.closePath(); B.fill();
      B.fillStyle = '#1e2236'; B.fillRect(cx - 110, top - 30, 200, 70); for (let k = 0; k < 10; k++) if (k !== 6 && k !== 7) B.fillRect(cx - 110 + k * 20, top - 42, 12, 14);
      B.fillRect(cx - 40, top - 150, 54, 130); B.beginPath(); B.moveTo(cx - 46, top - 150); B.lineTo(cx - 30, top - 176); B.lineTo(cx - 10, top - 160); B.lineTo(cx + 2, top - 186); B.lineTo(cx + 20, top - 150); B.closePath(); B.fill();
      B.fillRect(cx + 60, top - 90, 40, 70); B.fillStyle = '#ffb060'; B.fillRect(cx - 18, top - 110, 8, 14); P.prop(2, { k: 'lamp', x: cx - 14, y: top - 103, r: 22, c: '#ffa050', a: 0.6 }); }
    fogBand(B, 420, 580, '#8a90b0', 0.32);
    range(C, r, { base: 570, amp: 60, col: ['#23263a', '#2a2e44'], jag: 0.4, k: 5 });
    { const cx = 420; C.fillStyle = '#1e2134'; C.fillRect(cx - 80, 450, 26, 140); C.fillRect(cx + 54, 470, 26, 120); C.beginPath(); C.moveTo(cx - 84, 456); C.quadraticCurveTo(cx, 400, cx + 84, 476); C.lineTo(cx + 84, 488); C.quadraticCurveTo(cx, 420, cx - 84, 470); C.closePath(); C.fill(); C.globalCompositeOperation = 'destination-out'; C.beginPath(); C.arc(cx + 30, 440, 22, 0, TAU); C.fill(); over(C); }
    for (let i = 0; i < 8; i++) { const xx = r() * TW; C.fillStyle = '#1b1d2e'; C.beginPath(); C.moveTo(xx, 600); C.lineTo(xx + 20, 540 - r() * 60); C.lineTo(xx + 70, 560); C.lineTo(xx + 90, 600); C.fill(); }
    fogBand(C, 470, 620, '#8a90b0', 0.3);
    for (let i = 0; i < 7; i++) deadTree(D, r, 100 + i * 220 + r() * 80, 600, 1 + r() * 0.6, '#131522', 4);
    for (let i = 0; i < 5; i++) { const xx = 160 + i * 300 + r() * 60, h = 70 + r() * 50; D.fillStyle = '#181a2a'; D.beginPath(); D.moveTo(xx - 16, 600); D.lineTo(xx - 12, 600 - h); D.lineTo(xx + 4, 600 - h - 8); D.lineTo(xx + 16, 600 - h + 4); D.lineTo(xx + 18, 600); D.fill(); }
    D.fillStyle = '#141624'; for (let xx = 0; xx < TW; xx += 5) { const h = 6 + r() * 16; D.beginPath(); D.moveTo(xx, 602); D.lineTo(xx + 2 + (r() - 0.5) * 6, 602 - h); D.lineTo(xx + 3, 602); D.fill(); }
    for (let i = 0; i < 6; i++) rock(E, r, r() * TW, 616, 26 + r() * 30, 18 + r() * 16, '#121422', -1, 'rgba(170,185,230,0.14)');
    E.strokeStyle = '#141626'; E.lineWidth = 4; E.beginPath(); for (let xx = 600; xx < 1000; xx += 60) { E.moveTo(xx, 616); E.lineTo(xx + (r() - 0.5) * 10, 572 + r() * 10); } E.moveTo(600, 586); E.lineTo(760, 590); E.moveTo(840, 584); E.lineTo(960, 580); E.stroke();
    banner(P, 5, 1240, 618, 1, '#141626', '#4a5070', '#2a2e44', 140); banner(P, 5, 220, 618, 0.9, '#141626', '#6a2a2e', '#3a1618', 120);
    grass(E, r, 0, TW, 618, 'rgba(26,30,48,0.95)', 14, 5);
    P.mist(1, 500, 90, 0.4, 5); P.mist(2, 560, 80, 0.45, 9); P.mist(3, 600, 50, 0.4, 14);
  },
  sakura(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#f0a8c8'], [0.45, '#ffd8e8'], [0.8, '#fff0f6'], [1, '#fff6f8']]);
    sun(S, 1120, 220, 48, '#ffffff', '#fff0f4', 0.75);
    for (let i = 0; i < 7; i++) cloud(S, r, r() * TW, 110 + r() * 140, 220 + r() * 220, 40, '#ffffff', '#f2c0d6', 0.72);
    // núi lửa phủ tuyết xa (điểm nhấn): sườn lõm thoai thoải, miệng núi bằng, tuyết chảy thành rãnh; sườn phải đón nắng
    { const cxV = 660; range(A, r, { base: 560, amp: 330, col: ['#a888b0', '#d8b4cc'], k: 2, oct: 4, step: 4, soft: [cxV - 560, cxV + 560, '#fff4f6', '#5a3a70', 0.3, 0.3], spur: [[cxV - 20, 236, cxV - 170, 560, -1, 0.18], [cxV + 90, 300, cxV + 260, 560, -1, 0.08]],
      hf: (xx, f2) => { const d = Math.abs(xx - cxV) / 560; if (d >= 1) return 0.02 + 0.02 * f2(xx); const h = Math.pow(1 - d, 2.1) * 1.08; return Math.min(0.93 + 0.01 * f2(xx * 3), h + 0.015 * f2(xx) * (1 - d)) + 0.02; },
      snow: { line: 330, ext: 90, col: '#fbf6fa', fq: 0.07, rock: 'rgba(150,110,150,0.25)' } }); }
    fogBand(A, 360, 540, '#ffe0ee', 0.6);
    range(B, r, { base: 540, amp: 70, col: ['#d898b8', '#e8b4cc'], k: 3, lx: 1, lit: '#fff0f6', litA: 0.3 });
    for (let i = 0; i < 70; i++) { const cx = r() * TW, rr = 12 + r() * 20; B.fillStyle = ca(r() < 0.5 ? '#e6a8c4' : '#f0bcd2', 0.9); B.beginPath(); B.arc(cx, 532 - r() * 18, rr, 0, TAU); B.fill(); }
    { const cx = 1240, base = 500; B.fillStyle = '#c8a0b8'; B.beginPath(); B.moveTo(cx - 90, base + 30); B.lineTo(cx - 70, base - 10); B.lineTo(cx + 70, base - 10); B.lineTo(cx + 90, base + 30); B.fill(); for (let k = 0; k < 4; k++) { const w = 120 - k * 24, y = base - 10 - k * 30; B.fillStyle = '#f6eef2'; B.fillRect(cx - w * 0.36, y - 24, w * 0.72, 24); roofCurve(B, cx, y - 22, w, 13, '#6a5a78'); } }
    fogBand(B, 460, 580, '#ffe0ee', 0.4);
    range(C, r, { base: 572, amp: 46, col: ['#c8889c', '#d89cb0'], k: 4 });
    for (let i = 0; i < 12; i++) { const cx = r() * TW; for (const dx of wrapOff(cx, 60)) tree(C, r, cx + dx, 584, 0.5 + r() * 0.2, '#6a3a50', '#e8a0c0', null, '#ffd0e2', 1); }
    torii(C, 420, 584, 0.6, '#b83a44');
    fogBand(C, 500, 620, '#ffe0ee', 0.3);
    for (let i = 0; i < 7; i++) { const cx = 80 + i * 230 + r() * 60; if (Math.abs(cx - 900) < 110) continue; for (const dx of wrapOff(cx, 90)) tree(D, r, cx + dx, 600, 1.05 + r() * 0.55, '#4a2a3a', '#ee98bc', '#ffd0e4', '#ffc4dc', 1); }
    torii(D, 900, 600, 1.15, '#c8303a', 'rgba(255,220,220,0.45)');
    // hàng rào đền + đèn đá + cờ nobori
    E.fillStyle = '#5a3a46'; E.fillRect(0, 606, TW, 14); E.strokeStyle = '#4a2e3a'; E.lineWidth = 3; E.beginPath(); for (let xx = 0; xx < TW; xx += 18) { E.moveTo(xx, 606); E.lineTo(xx, 586); } E.moveTo(0, 590); E.lineTo(TW, 590); E.stroke(); E.fillStyle = 'rgba(255,230,240,0.35)'; E.fillRect(0, 589, TW, 1.2);
    for (let i = 0; i < 4; i++) lantern(P, 5, 160 + i * 420 + r() * 40, 610, 1.05, '#7a6a72', null);
    for (const [cx, c] of [[360, '#f6f0ea'], [1030, '#c8303a'], [1460, '#f6f0ea']]) banner(P, 5, cx, 610, 1, '#3a2a30', c, c === '#c8303a' ? '#8a1e28' : '#d8c8c8', 140);
    E.fillStyle = '#ffc6dc'; for (let i = 0; i < 160; i++) E.fillRect(r() * TW, 606 + r() * 10, 3, 1.6);
    P.mist(2, 548, 80, 0.5, 6); P.mist(3, 600, 46, 0.4, 10);
  },
  void(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#04020f'], [0.5, '#120a30'], [0.85, '#24164e'], [1, '#30205e']]);
    for (let i = 0; i < 8; i++) bglow(S, r() * TW, 80 + r() * 380, 200 + r() * 220, ['#6a4ad8', '#d84ab8', '#4a8ad8'][i % 3], 0.17, 1);
    stars(S, r, 300, 600);
    for (let i = 0; i < 9; i++) { const sx = r() * TW, sy = r() * 420; bglow(S, sx, sy, 12, '#d8c8ff', 0.6, 1); S.fillStyle = 'rgba(255,255,255,0.7)'; S.fillRect(sx - 7, sy - 0.5, 14, 1); S.fillRect(sx - 0.5, sy - 7, 1, 14); }
    // điểm nhấn: nhật thực toàn phần treo trên hư không – đĩa trăng đen, vầng nhật hoa mảnh toả tia không đều, "hạt kim cương" sáng ở mép, tinh vân mờ phía sau
    { const cx = 930, cy = 250, R = 46; bglow(S, cx, cy, 340, '#6a4ac8', 0.22, 1); bglow(S, cx, cy, 150, '#c8b0ff', 0.3, 1);
      S.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const an = r() * TAU, L = R * (1.6 + r() * r() * 3.2), w = 0.04 + r() * 0.09, g = S.createRadialGradient(cx, cy, R * 0.9, cx, cy, L); g.addColorStop(0, ca('#f4ecff', 0.28 + r() * 0.2)); g.addColorStop(1, ca('#9a7aff', 0)); S.fillStyle = g;
        S.beginPath(); S.moveTo(cx + Math.cos(an - w) * R, cy + Math.sin(an - w) * R); S.quadraticCurveTo(cx + Math.cos(an) * L * 0.6, cy + Math.sin(an) * L * 0.6, cx + Math.cos(an + (r() - 0.5) * 0.1) * L, cy + Math.sin(an) * L); S.lineTo(cx + Math.cos(an + w) * R, cy + Math.sin(an + w) * R); S.fill(); }
      { const g = S.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.5); g.addColorStop(0, 'rgba(255,250,255,0.95)'); g.addColorStop(0.12, 'rgba(230,214,255,0.55)'); g.addColorStop(1, 'rgba(150,120,255,0)'); S.fillStyle = g; S.beginPath(); S.arc(cx, cy, R * 1.5, 0, TAU); S.fill(); }
      over(S); S.fillStyle = '#05030c'; S.beginPath(); S.arc(cx, cy, R, 0, TAU); S.fill(); { const g = S.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 0, cx, cy, R); g.addColorStop(0, 'rgba(60,50,90,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); S.fillStyle = g; S.beginPath(); S.arc(cx, cy, R, 0, TAU); S.fill(); }
      const ba = -0.7; bglow(S, cx + Math.cos(ba) * R, cy + Math.sin(ba) * R, 26, '#ffffff', 0.9, 1); bglow(S, cx + Math.cos(ba) * R, cy + Math.sin(ba) * R, 70, '#d8c8ff', 0.35, 1);
      S.globalCompositeOperation = 'lighter'; S.fillStyle = 'rgba(255,255,255,0.5)'; const bx = cx + Math.cos(ba) * R, by = cy + Math.sin(ba) * R; S.fillRect(bx - 30, by - 0.6, 60, 1.2); S.fillRect(bx - 0.6, by - 18, 1.2, 36); over(S); }
    for (let i = 0; i < 16; i++) { const xx = r() * TW, yy = 280 + r() * 240, w = 12 + r() * 26; isle(A, r, xx, yy, w, w * 1.1, 'rgba(56,42,116,0.85)', 'rgba(20,14,48,0.85)', 'rgba(90,70,170,0.8)', 'rgba(170,140,255,0.35)'); }
    // đảo nổi lớn mang đền hoang, thác đổ vào hư không
    { const cx = 340, yy = 400, w = 230; isle(B, r, cx, yy, w, 200, '#3a2a6a', '#100a26', '#4a3a8a', 'rgba(180,150,255,0.4)');
      pagoda(B, cx - 40, yy - 4, 0.75, '#22184a', 4, '#b48aff'); for (let k = 0; k < 3; k++) { B.fillStyle = '#22184a'; column(B, cx + 90 + k * 40, yy - 4, 70 - k * 18, 12, '#2a1e58', k > 0, r, -1); }
      B.globalCompositeOperation = 'lighter'; const gw = B.createLinearGradient(0, yy, 0, yy + 240); gw.addColorStop(0, 'rgba(180,160,255,0.6)'); gw.addColorStop(1, 'rgba(180,160,255,0)'); B.fillStyle = gw; B.fillRect(cx + w - 30, yy, 14, 240); B.fillRect(cx + w - 12, yy, 5, 200); over(B); }
    for (let i = 0; i < 6; i++) { const xx = 700 + r() * 800, yy = 300 + r() * 160, w = 30 + r() * 40; isle(B, r, xx, yy, w, w * 1.2, '#30245e', '#120c2a', '#3a2c70', 'rgba(150,120,255,0.4)'); }
    for (let i = 0; i < 7; i++) { const xx = r() * TW, yy = 300 + r() * 220, w = 60 + r() * 80; for (const dx of wrapOff(xx, w)) { const X = xx + dx; isle(C, srand(xx * 7 | 0), X, yy, w, w * 0.9, '#3a2a68', '#140e30', '#4a3a8a', 'rgba(190,160,255,0.45)');
      bglow(C, X, yy - 2, w * 0.9, '#9a7aff', 0.12, 1);
      for (let k = 0; k < 3; k++) crystal(C, X - w * 0.6 + k * w * 0.5 + r() * 10, yy - 6, 14 + r() * 26, 5 + r() * 5, '#b48aff', 0.8); } }
    for (let i = 0; i < 9; i++) { const xx = 60 + i * 180 + r() * 60, h = 120 + r() * 200, w = 16 + r() * 18; crystal(D, xx, 604, h, w, '#5a3aa8', 0.95, (r() - 0.5) * 0.3); crystal(D, xx + w * 1.3, 604, h * 0.5, w * 0.6, '#7a5ad0', 0.95, 0.2); bglow(D, xx, 604 - h * 0.6, w * 3, '#b48aff', 0.18, 1); }
    for (let i = 0; i < 5; i++) { const cx = 140 + i * 330 + r() * 50, h = 40 + r() * 50; column(E, cx, 616, h, 18, '#1e1640', true, r, -1); E.fillStyle = '#c8a8ff'; E.fillRect(cx - 3, 616 - h * 0.6, 6, 6); P.prop(5, { k: 'lamp', x: cx, y: 616 - h * 0.6 + 3, r: 22, c: '#b48aff', a: 0.7, slow: 1 }); }
    E.fillStyle = '#140e2c'; E.fillRect(0, 612, TW, 8);
    P.mist(2, 580, 80, 0.3, 6); P.mist(4, 600, 50, 0.3, 12);
  },
  desert(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#241c4a'], [0.28, '#5a3468'], [0.5, '#c05862'], [0.68, '#f2945a'], [0.84, '#ffcc80'], [1, '#ffe6aa']]);
    stars(S, r, 60, 160, 0.6);
    sun(S, 1130, 470, 74, '#fff0c0', '#ff9a50', 1);
    streaks(S, r, 16, 200, 420, ['#ffb080', '#e0708a', '#ffd0a0', '#9a4a78'], 0.55);
    rays(S, 1130, 470, '#ffd090', 0.12, 9, Math.PI * 0.55, Math.PI * 1.02, 1000);
    // mesa phẳng đỉnh mờ xa
    { A.fillStyle = '#c88a8a'; for (const [cx, w, h] of [[200, 220, 90], [560, 140, 120], [1460, 260, 80], [880, 90, 60]]) { A.beginPath(); A.moveTo(cx - w, 540); A.lineTo(cx - w * 0.7, 520 - h); A.lineTo(cx + w * 0.6, 520 - h - 4); A.lineTo(cx + w, 540); A.closePath(); A.fill(); A.fillStyle = 'rgba(255,200,150,0.3)'; A.fillRect(cx - w * 0.7, 520 - h, w * 1.3, 3); A.fillStyle = '#c88a8a'; } }
    range(A, r, { base: 540, amp: 50, col: ['#d8968a', '#e4a890'], k: 2, oct: 3 });
    fogBand(A, 380, 560, '#f0a878', 0.55);
    const hd = range(B, r, { base: 560, amp: 70, col: ['#c87a5a', '#b86a50'], k: 2, oct: 3, lx: 1, lit: '#ffd090', litA: 0.4, dark: '#6a3050', darkA: 0.25 });
    // điểm nhấn: đầu tượng khổng lồ vùi nửa trong cát + cổng vòm đổ
    { const cx = 420, by = hd(420) + 10; B.fillStyle = '#8a5048'; B.beginPath(); B.moveTo(cx - 110, by); B.quadraticCurveTo(cx - 120, by - 120, cx - 60, by - 170); B.quadraticCurveTo(cx + 10, by - 210, cx + 70, by - 160); B.lineTo(cx + 90, by - 120); B.lineTo(cx + 104, by - 110); B.lineTo(cx + 92, by - 96); B.lineTo(cx + 100, by - 70); B.quadraticCurveTo(cx + 70, by - 50, cx + 80, by); B.closePath(); B.fill();
      B.fillStyle = 'rgba(255,190,120,0.35)'; B.beginPath(); B.moveTo(cx + 20, by - 200); B.quadraticCurveTo(cx + 60, by - 180, cx + 70, by - 160); B.lineTo(cx + 104, by - 110); B.lineTo(cx + 100, by - 70); B.quadraticCurveTo(cx + 70, by - 50, cx + 80, by); B.lineTo(cx + 50, by); B.quadraticCurveTo(cx + 60, by - 100, cx + 20, by - 200); B.fill();
      B.fillStyle = 'rgba(40,10,30,0.5)'; B.beginPath(); B.ellipse(cx + 52, by - 120, 14, 5, -0.1, 0, TAU); B.fill(); B.fillRect(cx + 70, by - 72, 18, 3); B.strokeStyle = 'rgba(40,10,30,0.45)'; B.lineWidth = 2; B.beginPath(); B.moveTo(cx - 30, by - 180); B.lineTo(cx - 10, by - 120); B.lineTo(cx - 24, by - 60); B.stroke();
      B.fillStyle = '#d08a62'; B.beginPath(); B.moveTo(cx - 200, by + 30); B.quadraticCurveTo(cx - 60, by - 40, cx + 160, by + 30); B.fill();
      const ax = 860, ay = hd(860) + 10; B.fillStyle = '#8a5048'; B.fillRect(ax - 90, ay - 170, 40, 170); B.fillRect(ax + 50, ay - 110, 40, 110); B.beginPath(); B.moveTo(ax - 96, ay - 170); B.lineTo(ax - 44, ay - 170); B.quadraticCurveTo(ax, ay - 210, ax + 30, ay - 196); B.lineTo(ax + 24, ay - 180); B.quadraticCurveTo(ax - 10, ay - 196, ax - 50, ay - 150); B.lineTo(ax - 96, ay - 150); B.closePath(); B.fill(); B.fillStyle = 'rgba(255,190,120,0.32)'; B.fillRect(ax - 56, ay - 170, 6, 170); B.fillRect(ax + 84, ay - 110, 6, 110); }
    fogBand(B, 430, 600, '#f0a878', 0.35);
    // dãy cột đền đổ nát + tháp đá nhọn
    { const base = 590; C.fillStyle = '#6a3a3a'; C.fillRect(560, base - 12, 560, 14); for (let k = 0; k < 9; k++) { const cx = 590 + k * 64, br = k === 2 || k === 5 || k === 6; column(C, cx, base - 10, br ? 60 + r() * 50 : 150, 20, '#7a4440', br, r, 1); }
      C.fillStyle = '#6a3a3a'; C.fillRect(570, base - 176, 140, 16); C.fillRect(820, base - 176, 70, 14); C.fillRect(1030, base - 176, 100, 16);
      C.fillStyle = '#6a3a3a'; C.beginPath(); C.moveTo(1330, base); C.lineTo(1338, base - 220); C.lineTo(1350, base - 236); C.lineTo(1362, base - 220); C.lineTo(1370, base); C.fill(); C.fillStyle = 'rgba(255,190,120,0.35)'; C.fillRect(1358, base - 220, 6, 220); }
    range(C, r, { base: 610, amp: 40, col: ['#b86a50', '#a85a44'], k: 3, oct: 3, lx: 1, lit: '#ffc080', litA: 0.35 });
    fogBand(C, 480, 620, '#f0a878', 0.3);
    { const hn = range(D, r, { base: 610, amp: 70, col: ['#9a5440', '#7a4032'], k: 2, oct: 3, lx: 1, lit: '#ffb070', litA: 0.45, dark: '#3a1830', darkA: 0.3 });
      for (const [cx, h, br] of [[160, 240, 1], [300, 150, 1], [1250, 280, 0], [1420, 190, 1]]) column(D, cx, hn(cx) + 20, h, 34, '#5a2e30', br, r, 1);
      D.fillStyle = '#5a2e30'; D.fillRect(1200, hn(1250) - 274, 130, 22);
      D.fillStyle = '#4a2428'; D.beginPath(); D.moveTo(560, 620); D.lineTo(560, 470); D.lineTo(600, 460); D.lineTo(610, 500); D.lineTo(660, 496); D.lineTo(670, 470); D.lineTo(720, 476); D.lineTo(720, 620); D.fill(); D.globalCompositeOperation = 'destination-out'; D.beginPath(); D.moveTo(612, 620); D.lineTo(612, 545); D.quadraticCurveTo(640, 512, 668, 545); D.lineTo(668, 620); D.fill(); over(D); }
    for (let i = 0; i < 6; i++) { const cx = r() * TW; E.fillStyle = '#5a3030'; E.beginPath(); E.ellipse(cx, 612, 22 + r() * 16, 12 + r() * 8, (r() - 0.5) * 0.4, 0, TAU); E.fill(); E.fillStyle = 'rgba(255,180,110,0.3)'; E.beginPath(); E.ellipse(cx + 4, 606, 14, 5, 0, 0, TAU); E.fill(); }
    E.fillStyle = '#8a4a36'; E.beginPath(); E.moveTo(0, 620); for (let xx = 0; xx <= TW; xx += 40) E.lineTo(xx, 612 - Math.sin(xx * 0.01) * 4 - r() * 3); E.lineTo(TW, 620); E.closePath(); E.fill();
    for (const [cx, c] of [[260, '#9a2a3a'], [980, '#3a3a7a'], [1500, '#9a2a3a']]) banner(P, 5, cx, 614, 1.05, '#3a1e1e', c, null, 150);
    for (const cx of [640, 1260]) { E.fillStyle = '#2a1414'; E.beginPath(); E.moveTo(cx - 12, 614); E.lineTo(cx - 4, 584); E.lineTo(cx + 4, 584); E.lineTo(cx + 12, 614); E.fill(); E.fillRect(cx - 16, 576, 32, 10); P.prop(5, { k: 'lamp', x: cx, y: 570, r: 40, c: '#ff9a40', a: 0.6 }); P.prop(5, { k: 'fire', x: cx, y: 576, w: 12, h: 24, c: '#ff9a40' }); }
    P.mist(2, 570, 60, 0.4, 14); P.mist(4, 604, 40, 0.3, 24);
  },
  cavern(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#03070c'], [0.5, '#0a1a24'], [0.85, '#123040'], [1, '#1a4050']]);
    // vách hang xa có mạch tinh thể phát sáng + giếng trời hắt tia sáng xuống
    for (let i = 0; i < 5; i++) range(S, r, { base: 160 + i * 90, amp: 120, col: [mix('#081420', '#18384a', i / 5), mix('#0a1822', '#1a3a4a', i / 5)], jag: 0.4, k: 2 + i, oct: 4 });
    S.globalCompositeOperation = 'lighter'; S.strokeStyle = 'rgba(90,220,255,0.35)'; S.lineWidth = 1.2; for (let i = 0; i < 26; i++) { let px = r() * TW, py = 150 + r() * 380; S.beginPath(); S.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 40; py += 8 + r() * 14; S.lineTo(px, py); } S.stroke(); } over(S);
    { S.fillStyle = '#000000'; S.fillRect(0, 0, TW, 40); const g = S.createRadialGradient(1060, 10, 0, 1060, 10, 140); g.addColorStop(0, 'rgba(230,250,255,1)'); g.addColorStop(1, 'rgba(160,230,255,0)'); S.fillStyle = g; S.beginPath(); S.ellipse(1060, 10, 140, 40, 0, 0, TAU); S.fill(); rays(S, 1060, 0, '#c8f4ff', 0.22, 7, Math.PI * 0.42, Math.PI * 0.62, 700); }
    stalactites(S, r, 30, 70, 80, 14, '#06101a');
    range(A, r, { base: 520, amp: 160, col: ['#14303e', '#1a3a48'], jag: 0.5, k: 3, lx: 1, lit: '#7ae0ff', litA: 0.12, dark: '#000000', darkA: 0.25 });
    stalactites(A, r, 150, 40, 120, 18, '#0e222e');
    for (let i = 0; i < 18; i++) crystal(A, r() * TW, 520 - r() * 60, 20 + r() * 30, 5 + r() * 5, r() < 0.5 ? '#4ad8ff' : '#a87aff', 0.5);
    fogBand(A, 360, 560, '#2a7a98', 0.45);
    // điểm nhấn: cụm pha lê khổng lồ bên hồ ngầm
    { B.fillStyle = '#0c2430'; B.fillRect(0, 540, TW, 80); const g = B.createLinearGradient(0, 540, 0, 600); g.addColorStop(0, 'rgba(90,210,255,0.4)'); g.addColorStop(1, 'rgba(20,60,90,0.2)'); B.fillStyle = g; B.fillRect(0, 548, TW, 60);
      B.globalCompositeOperation = 'lighter'; for (let i = 0; i < 50; i++) { B.fillStyle = 'rgba(160,240,255,' + (0.1 + r() * 0.25).toFixed(2) + ')'; B.fillRect(r() * TW, 552 + r() * 50, 20 + r() * 60, 1.2); } over(B);
      const cx = 560, by = 548; bglow(B, cx, by - 120, 260, '#6ae0ff', 0.32, 1); for (const [dx, h, w, c, t] of [[-80, 160, 26, '#3aa8d8', -0.25], [0, 270, 40, '#5ad0ff', 0.05], [60, 200, 30, '#8a6ae8', 0.2], [-30, 120, 22, '#7af0ff', -0.1], [120, 110, 20, '#5ad0ff', 0.35], [-140, 90, 18, '#8a6ae8', -0.4]]) crystal(B, cx + dx, by, h, w, c, 0.92, t);
      B.globalCompositeOperation = 'lighter'; B.globalAlpha = 0.35; for (const [dx, h, w, c, t] of [[0, 270, 40, '#5ad0ff', 0.05], [60, 200, 30, '#8a6ae8', 0.2]]) { B.save(); B.translate(0, by * 2 + 6); B.scale(1, -0.5); crystal(B, cx + dx, by, h, w, c, 0.6, t); B.restore(); } B.globalAlpha = 1; over(B);
      P.prop(2, { k: 'lamp', x: cx, y: by - 140, r: 160, c: '#6ae0ff', a: 0.22, slow: 1 }); }
    for (let i = 0; i < 10; i++) { const cx = 800 + r() * 700; crystal(B, cx, 548, 30 + r() * 50, 8 + r() * 8, r() < 0.5 ? '#3a98c8' : '#7a5ad8', 0.85, (r() - 0.5) * 0.4); }
    fogBand(B, 400, 600, '#2a7a98', 0.3);
    // cột thạch nhũ nối trần – nền
    for (let i = 0; i < 7; i++) { const cx = 100 + i * 230 + r() * 60, w = 30 + r() * 30; for (const dx of wrapOff(cx, w * 2)) { const X = cx + dx, g = C.createLinearGradient(X - w, 0, X + w, 0); g.addColorStop(0, '#1e3a48'); g.addColorStop(0.6, '#10222c'); g.addColorStop(1, '#0a161e'); C.fillStyle = g; C.beginPath(); C.moveTo(X - w * 1.8, 0); C.quadraticCurveTo(X - w * 0.3, 260, X - w * 0.5, 330); C.quadraticCurveTo(X - w * 0.2, 420, X - w * 1.6, 620); C.lineTo(X + w * 1.6, 620); C.quadraticCurveTo(X + w * 0.2, 420, X + w * 0.5, 330); C.quadraticCurveTo(X + w * 0.3, 260, X + w * 1.8, 0); C.closePath(); C.fill(); } }
    stalactites(C, r, 0, 30, 160, 20, '#0e1e28');
    for (let i = 0; i < 12; i++) { const cx = r() * TW; crystal(C, cx, 600, 30 + r() * 50, 8 + r() * 8, r() < 0.5 ? '#3aa8d8' : '#8a6ae8', 0.85, (r() - 0.5) * 0.5); }
    fogBand(C, 300, 620, '#1a5a78', 0.28);
    stalactites(D, r, 0, 22, 230, 34, '#060e14');
    for (const cx of [60, 1540]) { D.fillStyle = '#060e14'; D.beginPath(); D.moveTo(cx - 140, 0); D.quadraticCurveTo(cx - 40, 300, cx - 90, 620); D.lineTo(cx + 90, 620); D.quadraticCurveTo(cx + 40, 300, cx + 140, 0); D.closePath(); D.fill(); }
    for (let i = 0; i < 8; i++) { const cx = 160 + i * 180 + r() * 60, h = 40 + r() * 60; D.fillStyle = '#0a161e'; D.beginPath(); D.moveTo(cx - 24, 604); D.quadraticCurveTo(cx - 6, 604 - h * 0.6, cx, 604 - h); D.quadraticCurveTo(cx + 6, 604 - h * 0.6, cx + 24, 604); D.fill(); }
    E.fillStyle = '#0a141c'; E.beginPath(); E.moveTo(0, 620); for (let xx = 0; xx <= TW; xx += 30) E.lineTo(xx, 610 - r() * 8); E.lineTo(TW, 620); E.fill();
    for (let i = 0; i < 6; i++) { const cx = 110 + i * 270 + r() * 60, c = i % 2 ? '#6ae0ff' : '#b08aff'; for (let k = 0; k < 4; k++) crystal(E, cx + (k - 1.5) * 12, 614, 22 + r() * 34, 6 + r() * 4, c, 0.9, (k - 1.5) * 0.2); P.prop(5, { k: 'lamp', x: cx, y: 596, r: 36, c, a: 0.5, slow: 1 }); }
    P.mist(1, 540, 70, 0.3, 4); P.mist(2, 560, 60, 0.35, 6); P.mist(4, 604, 40, 0.3, 10);
  },
  shrine(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#070a14'], [0.45, '#141c2e'], [0.8, '#24304a'], [1, '#34405a']]);
    bglow(S, 1200, 140, 220, '#c8d4ff', 0.2, 1);
    for (let i = 0; i < 12; i++) cloud(S, r, r() * TW, 60 + r() * 220, 260 + r() * 260, 50, '#3a4662', '#141a2a', 0.85);
    { const hr = range(A, r, { base: 500, amp: 160, col: ['#2a3448', '#34405a'], jag: 0.3, k: 2, lx: 1, lit: '#8a9ac8', litA: 0.12 }); A.fillStyle = '#222c3e'; for (let xx = 0; xx < TW; xx += 9) { const y = hr(xx); A.beginPath(); A.moveTo(xx - 6, y + 14); A.lineTo(xx, y - 10 - r() * 10); A.lineTo(xx + 6, y + 14); A.fill(); } }
    fogBand(A, 320, 540, '#5a6888', 0.5);
    // điểm nhấn: chính điện trên thềm đá, cửa giấy rực ánh nến
    { const cx = 820, base = 520; B.fillStyle = '#1e2434'; for (let k = 0; k < 8; k++) B.fillRect(cx - 80 - k * 18, base + k * 9, 160 + k * 36, 9); B.fillStyle = 'rgba(255,190,110,0.18)'; for (let k = 0; k < 8; k++) B.fillRect(cx - 80 - k * 18, base + k * 9, 160 + k * 36, 1.5);
      hall(B, cx, base, 0.95, '#3a2a30', '#ffb060', '#141824'); bglow(B, cx, base - 60, 220, '#ff9a40', 0.25, 1); P.prop(2, { k: 'lamp', x: cx, y: base - 55, r: 160, c: '#ff9a40', a: 0.22, slow: 1 });
      for (const dx of [-170, 170]) chochin(P, 2, cx + dx * 0.7, base - 70, 1.2, '#e84a2a', '#ff9a50');
      pagoda(B, 1300, 560, 0.85, '#1e2434', 5); for (let i = 0; i < 12; i++) { const xx = r() * TW; if (Math.abs(xx - 820) < 220) continue; cedar(B, r, xx, 600, 200 + r() * 120, 40 + r() * 20, '#1a2232'); } }
    fogBand(B, 420, 620, '#5a6888', 0.38);
    for (let i = 0; i < 9; i++) { const xx = r() * TW; if (Math.abs(xx - 820) < 160) continue; cedar(C, r, xx, 620, 230 + r() * 90, 46 + r() * 22, '#121a26'); }
    for (let i = 0; i < 6; i++) lantern(P, 3, 140 + i * 280 + r() * 40, 604, 0.8, '#1e2430', '#ffb060');
    fogBand(C, 460, 620, '#5a6888', 0.3);
    // torii lớn + dây đèn lồng giấy đỏ + thân tuyết tùng cổ thụ có dây shimenawa
    torii(D, 380, 610, 1.8, '#a8281e', 'rgba(255,170,110,0.4)');
    lampLine(P, 4, 470, 448, 1160, 456, 24, 8, '#d83a24', '#ff9a50', 1);
    { const cx = 1380, w = 46; D.fillStyle = '#100c10'; D.fillRect(cx - w / 2, 330, w, 290); D.beginPath(); D.moveTo(cx - w / 2, 332); D.lineTo(cx - w * 1.6, 300); D.lineTo(cx + w * 1.4, 296); D.lineTo(cx + w / 2, 332); D.fill(); D.fillStyle = 'rgba(255,255,255,0.05)'; D.fillRect(cx - w / 2 + 4, 330, 3, 290); D.strokeStyle = '#d8ccb0'; D.lineWidth = 6; D.beginPath(); D.moveTo(cx - w / 2 - 4, 420); D.quadraticCurveTo(cx, 436, cx + w / 2 + 4, 420); D.stroke(); D.fillStyle = '#f0ece0'; for (let k = 0; k < 3; k++) { const zx = cx - 14 + k * 14; D.beginPath(); D.moveTo(zx, 428); D.lineTo(zx + 6, 434); D.lineTo(zx, 440); D.lineTo(zx + 6, 448); D.lineTo(zx + 2, 448); D.lineTo(zx - 4, 440); D.lineTo(zx + 2, 434); D.lineTo(zx - 4, 428); D.fill(); } }
    E.fillStyle = '#141820'; E.fillRect(0, 610, TW, 10); E.strokeStyle = '#1a1e28'; E.lineWidth = 3; E.beginPath(); for (let xx = 0; xx < TW; xx += 26) { E.moveTo(xx, 612); E.lineTo(xx, 588); } E.moveTo(0, 592); E.lineTo(TW, 592); E.stroke();
    for (let i = 0; i < 4; i++) lantern(P, 5, 220 + i * 400 + r() * 50, 614, 1.2, '#2a2e38', '#ffb060');
    { const cx = 1000; E.fillStyle = '#2a1e18'; E.fillRect(cx - 50, 556, 100, 6); E.fillRect(cx - 46, 556, 5, 56); E.fillRect(cx + 41, 556, 5, 56); for (let k = 0; k < 6; k++) { E.fillStyle = k % 2 ? '#c8a070' : '#b89060'; E.beginPath(); E.moveTo(cx - 40 + k * 14, 564); E.lineTo(cx - 34 + k * 14, 560); E.lineTo(cx - 28 + k * 14, 564); E.lineTo(cx - 28 + k * 14, 578); E.lineTo(cx - 40 + k * 14, 578); E.fill(); } }
    P.mist(1, 520, 80, 0.4, 4); P.mist(2, 600, 60, 0.4, 7); P.mist(3, 610, 50, 0.35, 11);
  },
  field(P) {
    const [S, A, B, C, D, E] = P.L, r = P.r;
    skyG(S, [[0, '#7a7c78'], [0.4, '#a8a698'], [0.75, '#cdc8b4'], [1, '#dcd6c2']]);
    sun(S, 430, 250, 44, '#fff8e8', '#f0e4c8', 0.55);
    for (let i = 0; i < 9; i++) cloud(S, r, r() * TW, 70 + r() * 200, 280 + r() * 260, 46, '#c8c4b4', '#8a8880', 0.55);
    rays(S, 430, 250, '#fff4d8', 0.05, 7, Math.PI * 0.1, Math.PI * 0.6, 900);
    birds(S, r, 7, 1000, 200, 160, 'rgba(30,28,30,0.55)'); birds(S, r, 4, 1200, 150, 60, 'rgba(30,28,30,0.45)');
    range(A, r, { base: 500, amp: 110, col: ['#a8a496', '#b8b4a4'], k: 2, oct: 4, lx: -1, lit: '#fff8e0', litA: 0.2 });
    fogBand(A, 380, 540, '#d8d4c4', 0.6);
    const hb = range(B, r, { base: 540, amp: 80, col: ['#8a8676', '#9a9686'], k: 3, oct: 4, lx: -1, lit: '#fff4d8', litA: 0.2 });
    // điểm nhấn: thành luỹ đổ nát với cổng tháp – mờ trong sương
    { const cx = 1060, by = hb(1060) + 30; B.fillStyle = '#6a685e'; B.fillRect(cx - 300, by - 70, 600, 70); for (let k = 0; k < 30; k++) if (r() < 0.75) B.fillRect(cx - 300 + k * 20, by - 82, 12, 14); B.globalCompositeOperation = 'destination-out'; B.beginPath(); B.moveTo(cx + 120, by - 90); B.lineTo(cx + 150, by - 30); B.lineTo(cx + 190, by - 50); B.lineTo(cx + 230, by - 90); B.fill(); over(B);
      B.fillStyle = '#5e5c54'; B.fillRect(cx - 70, by - 170, 140, 170); roofCurve(B, cx, by - 168, 190, 30, '#4a4840'); B.fillRect(cx - 50, by - 230, 100, 50); roofCurve(B, cx, by - 226, 150, 26, '#4a4840'); B.globalCompositeOperation = 'destination-out'; B.beginPath(); B.moveTo(cx - 26, by); B.lineTo(cx - 26, by - 60); B.quadraticCurveTo(cx, by - 90, cx + 26, by - 60); B.lineTo(cx + 26, by); B.fill(); B.beginPath(); B.moveTo(cx + 10, by - 236); B.lineTo(cx + 60, by - 190); B.lineTo(cx + 40, by - 250); B.fill(); over(B);
      for (const dx of [-300, 280]) { B.fillStyle = '#5e5c54'; B.fillRect(cx + dx - 20, by - 120, 40, 120); } }
    fogBand(B, 400, 600, '#d8d4c4', 0.5);
    const hc = range(C, r, { base: 580, amp: 60, col: ['#6a6656', '#5e5a4c'], k: 2, oct: 3, lx: -1, lit: '#f4ecd0', litA: 0.18 });
    // máy bắn đá gãy + rừng cờ trận
    { const cx = 380, by = hc(380) + 10; C.strokeStyle = '#3a3630'; C.lineWidth = 7; C.lineCap = 'round'; C.beginPath(); C.moveTo(cx - 60, by); C.lineTo(cx, by - 110); C.lineTo(cx + 60, by); C.moveTo(cx - 70, by - 4); C.lineTo(cx + 70, by - 4); C.stroke(); C.lineWidth = 5; C.beginPath(); C.moveTo(cx - 90, by - 60); C.lineTo(cx + 110, by - 170); C.stroke(); C.lineWidth = 2; C.beginPath(); C.moveTo(cx + 110, by - 170); C.lineTo(cx + 116, by - 120); C.stroke(); C.fillStyle = '#3a3630'; C.fillRect(cx - 104, by - 70, 26, 22);
      for (let k = 0; k < 7; k++) { const fx = 640 + k * 110 + r() * 40; warflag(P, 3, fx, hc(fx) + 8, 0.8 + r() * 0.2, '#3a3630', ['#7a2a24', '#3a4a6a', '#8a6a2a'][k % 3], 200); } }
    fogBand(C, 470, 620, '#d8d4c4', 0.42);
    for (let i = 0; i < 5; i++) deadTree(D, r, 120 + i * 330 + r() * 80, 604, 1 + r() * 0.35, '#2e2c28', 4);
    for (let i = 0; i < 6; i++) spears(D, r, 200 + i * 260 + r() * 60, 606, 6, 1.2, '#2a2824', (r() - 0.5) * 0.6);
    { const cx = 860; D.strokeStyle = '#2e2c28'; D.lineWidth = 5; D.beginPath(); D.arc(cx, 560, 40, 0, TAU); D.stroke(); D.lineWidth = 3; D.beginPath(); for (let k = 0; k < 8; k++) { const a = k * TAU / 8; D.moveTo(cx, 560); D.lineTo(cx + Math.cos(a) * 40, 560 + Math.sin(a) * 40); } D.stroke(); }
    D.fillStyle = '#3a3830'; D.beginPath(); D.moveTo(0, 620); for (let xx = 0; xx <= TW; xx += 30) D.lineTo(xx, 604 - r() * 6); D.lineTo(TW, 620); D.fill();
    E.fillStyle = '#2a2822'; E.fillRect(0, 612, TW, 8);
    for (let i = 0; i < 6; i++) spears(E, r, 120 + i * 280 + r() * 60, 616, 4, 1.4, '#1e1c1a', (r() - 0.5) * 0.8);
    for (const cx of [520, 1150]) { E.fillStyle = '#2a2622'; E.beginPath(); E.ellipse(cx, 600, 22, 22, 0.3, 0, TAU); E.fill(); E.strokeStyle = 'rgba(220,210,180,0.3)'; E.lineWidth = 2; E.beginPath(); E.arc(cx, 600, 18, 0, TAU); E.stroke(); E.fillStyle = 'rgba(220,210,180,0.35)'; E.beginPath(); E.arc(cx, 600, 4, 0, TAU); E.fill(); }
    warflag(P, 5, 300, 618, 1.05, '#1e1c1a', '#7a2a24', 165); warflag(P, 5, 1400, 618, 1.05, '#1e1c1a', '#3a4a6a', 150);
    grass(E, r, 0, TW, 618, 'rgba(40,38,30,0.9)', 16, 5);
    P.mist(1, 520, 90, 0.5, 4); P.mist(2, 570, 90, 0.6, 7); P.mist(3, 600, 70, 0.55, 11); P.mist(4, 612, 50, 0.4, 16);
  }
};

// ---------- hậu kỳ từng lớp (một lần khi nạp bản đồ) ----------
// viền sáng theo hướng nguồn sáng: điểm ảnh thuộc hình mà điểm lệch về phía nguồn sáng không thuộc hình → mép hứng sáng
// soft: viền mềm rộng (≥ 4 px) dựng ở nửa độ phân giải rồi phóng lên khi ghép – rẻ hơn ~4 lần, mép vốn đã nhoè nên không thấy khác
function rimPass(l, lx, ly, col, a, w, t, soft) { const c = l.c, k = soft ? 0.5 : 1, W = Math.ceil(c.width * k), H = Math.ceil(c.height * k), n = Math.hypot(lx, ly) || 1, dx = lx / n * w * l.s * k, dy = ly / n * w * l.s * k;
  if (t.width !== W || t.height !== H) { t.width = W; t.height = H; } const tx = t.getContext('2d'); tx.setTransform(1, 0, 0, 1, 0, 0);
  tx.globalCompositeOperation = 'copy'; tx.drawImage(c, 0, 0, W, H); tx.globalCompositeOperation = 'source-in'; tx.fillStyle = col; tx.fillRect(0, 0, W, H);
  tx.globalCompositeOperation = 'destination-out'; for (const q of [-1, 0, 1]) if (!q || Math.abs(dx) > 0.01) tx.drawImage(c, -dx + q * W, -dy, W, H);
  if (dy > 0) tx.fillRect(0, H - dy - 1, W, dy + 2); else if (dy < 0) tx.fillRect(0, 0, W, -dy + 1);
  const x = l.x; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.drawImage(t, 0, 0, W, H, 0, 0, c.width, c.height); x.restore(); }
// ---------- chất liệu tranh vẽ (dùng chung mọi bản đồ, dựng một lần mỗi phiên/luồng) ----------
// NZ: nhiễu giá trị lặp liền theo chiều ngang (đệm 2 cột) → phóng to mượt thành vệt loang như lớp sơn lót; BR: ô nét cọ 320×160 (TW chia hết) lặp liền
let NZ = null, BR = null;
function nzC(w, h, seed) { const W2 = w + 4, c = cnv(W2, h), x = c.getContext('2d'), r = srand(seed), D = x.createImageData(W2, h), v = new Float32Array(w * h);
  for (let k = 0; k < w * h; k++) v[k] = r(); for (let y = 0; y < h; y++) for (let j = 0; j < W2; j++) { const g = Math.round(v[y * w + ((j - 2 + w) % w)] * 255), o = (y * W2 + j) * 4; D.data[o] = D.data[o + 1] = D.data[o + 2] = g; D.data[o + 3] = 255; }
  x.putImageData(D, 0, 0); return c; }
function brushTile() { const c = cnv(320, 160), x = c.getContext('2d'), r = srand(4242); x.lineCap = 'round';
  for (let k = 0; k < 520; k++) { const px = r() * 320, py = r() * 160, L = 6 + r() * 22, an = -0.5 + (r() - 0.5) * 0.7, lt = r() < 0.5; x.strokeStyle = lt ? 'rgba(255,255,255,' + (0.05 + r() * 0.12).toFixed(3) + ')' : 'rgba(0,0,0,' + (0.06 + r() * 0.14).toFixed(3) + ')'; x.lineWidth = 1 + r() * 3.2;
    for (const dx of [-320, 0, 320]) for (const dy of [-160, 0, 160]) { const ax = px + dx, ay = py + dy; if (ax + L < 0 || ax - L > 320 || ay + L < 0 || ay - L > 160) continue; x.beginPath(); x.moveTo(ax - Math.cos(an) * L / 2, ay - Math.sin(an) * L / 2); x.quadraticCurveTo(ax, ay + (r() - 0.5) * 3, ax + Math.cos(an) * L / 2, ay + Math.sin(an) * L / 2); x.stroke(); } }
  return c; }
// (perf) mọi thứ dựng trên một ảnh xám trung tính nửa độ phân giải (vẽ thường, rẻ) rồi phủ lên lớp bằng ĐÚNG MỘT lần soft-light (xám 50% = không đổi)
let PT = null;
function paintTex(x, l, i, d, y0, V, g0) { const W = l.c.width, H = l.c.height, s = l.s, w2 = Math.ceil(W / 2), h2 = Math.ceil(H / 2);
  if (!NZ) NZ = [nzC(36, 14, 77), nzC(150, 58, 91)]; if (!BR) BR = brushTile();
  const T = PT || (PT = cnv(w2, h2)); if (T.width !== w2 || T.height !== h2) { T.width = w2; T.height = h2; } const t = T.getContext('2d'); t.setTransform(1, 0, 0, 1, 0, 0); t.globalAlpha = 1; t.globalCompositeOperation = 'source-over'; t.fillStyle = '#808080'; t.fillRect(0, 0, w2, h2); t.imageSmoothingEnabled = true; t.imageSmoothingQuality = 'high';
  // vệt loang lớn (mây sơn) + vệt nhỏ; lớp gần đậm hơn, trời rất nhẹ
  const kA = i ? 0.5 + d * 0.25 : 0.26; for (let j = 0; j < 2; j++) { const N = NZ[j]; t.globalAlpha = kA * (j ? 0.55 : 1); t.drawImage(N, 2, 0, N.width - 4, N.height, 0, 0, w2, h2); }
  // ánh nắng/ánh trăng loang theo chiều ngang (hàm tuần hoàn TW → lặp liền): sáng ấm phía nguồn, tối lạnh phía khuất – tạo khối cho cả mảng nền phẳng
  { const sx = V.sun ? V.sun[0] : TW / 2 + V.L[0] * TW * 0.3, g = t.createLinearGradient(0, 0, w2, 0), kc = V.key || V.rim;
    for (let k = 0; k <= 8; k++) { const u = k / 8, dd = Math.abs(((u * TW - sx) / TW + 1.5) % 1 - 0.5) * 2, w = Math.pow(1 - dd, 2); g.addColorStop(u, w > 0.5 ? ca(kc, (w - 0.5) * 1.2) : ca(g0[1], (0.5 - w) * 1.1)); }
    t.globalAlpha = Math.min(1, (V.keyK || 0.6) * (i ? 0.8 + d * 0.5 : 1.05)); t.fillStyle = g; t.fillRect(0, 0, w2, h2); }
  // nét cọ: chỉ ở lớp có vật (không ở trời), đậm dần về gần; toạ độ thế giới → lặp liền theo TW
  if (i) { t.globalAlpha = 0.3 + d * 0.4; t.setTransform(s / 2, 0, 0, s / 2, 0, -y0 * s / 2); t.fillStyle = t.createPattern(BR, 'repeat'); t.fillRect(0, y0, TW, LH - y0); }
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'soft-light'; x.imageSmoothingEnabled = true; x.drawImage(T, 0, 0, w2, h2, 0, 0, W, H); x.restore(); over(x); }
let RT = null, RM = null; // canvas tạm dùng chung cho rimPass / mặt nạ alpha khi chỉnh màu (không cấp phát lại mỗi lớp)
// chỉnh màu kiểu phim (một lần khi nạp): giảm bão hoà, bóng ngả lạnh / sáng ngả ấm, phối cảnh không khí, nén tương phản theo độ xa,
// mờ theo chiều sâu (thu nhỏ rồi phóng lại – chạy mọi trình duyệt, không cần ctx.filter). Nền luôn nhạt & mềm hơn người đấu.
const GR = { temple: [0.42, '#5a5c8a', 0.16], bamboo: [0.38, '#3a5a6a', 0.14], roof: [0.55, '#30365a', 0.12], snow: [0.22, '#6a7aa0', 0.12], volcano: [0.3, '#3a2030', 0.12], storm: [0.25, '#30384e', 0.12],
  sakura: [0.45, '#6a6a8e', 0.14], void: [0.6, '#2a2a4a', 0.12], desert: [0.32, '#5a4a6a', 0.14], cavern: [0.52, '#1a3040', 0.12], shrine: [0.3, '#283048', 0.12], field: [0.2, '#4a4a54', 0.1], dojo: [0.2, '#3e3a48', 0.2] };
function grade(l, i, m, V, r, id) { const x = l.x, d = l.d, y0 = l.y0, g0 = V.gr || GR[id] || GR.temple, W = l.c.width, H = l.c.height;
  const M = RM || (RM = cnv(300, 150)); if (M.width !== W || M.height !== H) { M.width = W; M.height = H; } const mx = M.getContext('2d'); mx.setTransform(1, 0, 0, 1, 0, 0); mx.globalCompositeOperation = 'copy'; mx.drawImage(l.c, 0, 0);
  if (i > 0) { const t = RT || (RT = cnv(300, 150));
    // phối cảnh không khí: lớp càng xa càng ngả về màu sương, chân lớp đọng sương
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = ca(m.fog, V.hz * 0.5 * Math.pow(1 - d, 1.3)); x.fillRect(0, y0, TW, LH - y0);
    const g = x.createLinearGradient(0, Math.max(y0, LH - 220), 0, LH); g.addColorStop(0, ca(V.mist, 0)); g.addColorStop(1, ca(V.mist, V.hz * 0.5 * (1 - d * 0.75))); x.fillStyle = g; x.fillRect(0, y0, TW, LH - y0); over(x);
    // viền sáng mảnh & mềm (không viền tối – đó là thứ làm nền trông như tranh hoạt hình)
    const [lx, ly] = V.L; rimPass(l, lx, ly, V.rim, V.rimA * (0.25 + 0.35 * d), 1.2 + d, t); rimPass(l, lx, ly, V.rim, V.rimA * 0.16 * (0.4 + d), 7, t, 1); }
  // chất liệu tranh vẽ (một lần, rẻ): loang màu tần số thấp + nét cọ xiên theo hướng sáng (mẫu lặp liền), ánh nắng loang từ phía nguồn sáng
  paintTex(x, l, i, d, y0, V, g0);
  // chỉnh màu: giảm bão hoà (xa giảm thêm), bóng lạnh phía dưới (nhân), nâng nền về màu sương (nén tương phản)
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'saturation'; x.fillStyle = 'rgba(128,128,128,' + Math.min(0.85, g0[0] + (1 - d) * 0.16).toFixed(3) + ')'; x.fillRect(0, 0, W, H);
  { x.globalCompositeOperation = 'multiply'; const gg = x.createLinearGradient(0, 0, 0, H); gg.addColorStop(0, ca(g0[1], 0)); gg.addColorStop(1, ca(g0[1], g0[2] + d * 0.12)); x.fillStyle = gg; x.fillRect(0, 0, W, H); }
  if (i > 0) { x.globalCompositeOperation = 'screen'; x.fillStyle = ca(mix(m.fog, '#808080', 0.4), 0.05 + (1 - d) * 0.1); x.fillRect(0, 0, W, H); }
  x.globalCompositeOperation = 'destination-in'; x.drawImage(M, 0, 0); x.restore(); over(x);
  // mờ theo chiều sâu
  const f = 1 + Math.pow(1 - d, 1.5) * 1.9; if (f > 1.12) { const w2 = Math.max(1, Math.round(W / f)), h2 = Math.max(1, Math.round(H / f)); if (M.width !== w2 || M.height !== h2) { M.width = w2; M.height = h2; } const m2 = M.getContext('2d'); m2.imageSmoothingQuality = 'high'; m2.globalCompositeOperation = 'copy'; m2.drawImage(l.c, 0, 0, w2, h2);
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'copy'; x.imageSmoothingQuality = 'high'; x.drawImage(M, 0, 0, w2, h2, 0, 0, W, H); x.restore(); over(x); } }

// ---------- nạp bản đồ: vẽ các lớp, trả về { layers, props, mists, fore, gtile } ----------
export function bakeMap(id, m, bs, q) {
  const V = VIS[id] || VIS.temple, r = srand(id.length * 977 + id.charCodeAt(0) * 31 + id.charCodeAt(id.length - 1)), y0s = V.y0 || LAYERS.map((l) => l.y0), L = [], C = [];
  LAYERS.forEach((sp, i) => { const y0 = y0s[i], s = bs * sp.res * (q ? 1 : 0.8), [c, x] = mk(TW, LH - y0, s); x.translate(0, -y0); C.push({ c, x, y0, s, par: sp.par, zk: sp.zk, yk: sp.yk, d: sp.d }); L.push(x); });
  const props = [], mists = [], P = { L, r, m, V, prop: (i, o) => { o.L = i; props.push(o); }, mist: (i, y, h, a, sp) => mists.push({ L: i, y, h, a, sp }) };
  (PAINT[id] || PAINT.temple)(P);
  { const g0 = (V.gr || GR[id] || GR.temple)[0], gr = (c) => { const A = hx(c), m3 = (A[0] + A[1] + A[2]) / 3; return toH([m3, m3, m3]); }, dz = (c, k) => (typeof c === 'string' && c[0] === '#' ? mix(c, gr(c), k) : c);
    for (const p of props) { const k = p.k === 'lamp' || p.k === 'fire' || p.k === 'neon' ? g0 * 0.45 : g0 * 0.85; p.c = dz(p.c, k); if (p.c2) p.c2 = dz(p.c2, k); if (p.cols) p.cols = p.cols.map((c) => dz(c, k)); } }
  C.forEach((l, i) => grade(l, i, m, V, r, id));
  // gộp trời + núi xa (thị sai gần như nhau) thành một ảnh; chất lượng thấp gộp thêm lớp điểm nhấn; bỏ phần trong suốt phía trên mỗi lớp → ít điểm ảnh phải tô mỗi khung
  const merge = (ls, res, sp) => { const s = bs * res * (q ? 1 : 0.8), [c, x] = mk(TW, LH, s); for (const l of ls) x.drawImage(l.c, 0, l.y0, TW, LH - l.y0); return { c, y0: 0, s, par: sp.par, zk: sp.zk, yk: sp.yk, d: sp.d }; };
  const shift = () => { for (const p of props) p.L = Math.max(0, p.L - 1); for (const p of mists) p.L = Math.max(0, p.L - 1); };
  const far = { par: 0.09, zk: 0.18, yk: 0.16, d: 0.2 };
  let layers = [merge(C.slice(0, 3), 0.75, far), ...C.slice(3)]; shift(); shift();
  if (!q) { layers = [merge(layers.slice(0, 2), 0.7, far), ...layers.slice(2)]; shift(); mists.length = 0; }
  // dải sương rơi vào cùng một lớp (sau khi gộp lớp xa) → gộp thành một dải cao hơn: mỗi dải là 2 lần vẽ gần hết bề ngang màn hình mỗi khung
  for (let i = 0; i < mists.length; i++) for (let j = mists.length - 1; j > i; j--) { const A = mists[i], B = mists[j]; if (A.L !== B.L) continue;
    const top = Math.min(A.y - A.h * 0.8, B.y - B.h * 0.8), bot = Math.max(A.y + A.h * 0.8, B.y + B.h * 0.8); A.y = (top + bot) / 2; A.h = (bot - top) / 1.6; A.a = Math.max(A.a, B.a) * 0.92; A.sp = (A.sp + B.sp) / 2; mists.splice(j, 1); }
  for (let i = 1; i < layers.length; i++) trimLayer(layers[i]);
  layers[0].parts = [[0, 0, layers[0].c.width, layers[0].c.height]];
  RT = null; RM = null;
  for (const l of layers) delete l.x; for (const l of C) delete l.x;
  return { layers, props, mists, V, skyTop, fore: foreLayer(id, m, bs, r), gtile: groundTile(id, m, Math.min(1.25, bs), r) };
}

// ---------- cắt phần trong suốt (một lần khi nạp) ----------
// Đọc kênh alpha từ bản thu nhỏ 1/2 (đọc ngược GPU → CPU ít hơn 4 lần), cắt hàng trống phía trên (l.c, l.y0 như cũ),
// rồi chia lớp thành dải dọc ~128 px, mỗi dải giữ các đoạn hàng có nội dung (bỏ trời trống trên núi, khoảng trống giữa trần và nền hang);
// dải kề nhau có đoạn gần giống được gộp. Kết quả l.parts = [[sx, sy, sw, sh], …] theo điểm ảnh của l.c – dùng với blitLayer().
const AK = 2, SWL = 64, GAP = 10, MRG = 2;
function trimLayer(l) {
  const W = l.c.width, H = l.c.height, w = Math.ceil(W / AK), h = Math.ceil(H / AK), sc = cnv(w, h);
  const sx = sc.getContext('2d', { willReadFrequently: true }); sx.drawImage(l.c, 0, 0, w, h); const D = sx.getImageData(0, 0, w, h).data;
  const occ = (x0, x1, y) => { for (let k = (y * w + x0) * 4 + 3, e = (y * w + x1) * 4; k < e; k += 4) if (D[k] > 1) return true; return false; };
  let t = 0; while (t < h && !occ(0, w, t)) t++;
  t = Math.max(0, t - MRG) * AK; if (t > 8) { const c = cnv(W, H - t); c.getContext('2d').drawImage(l.c, 0, -t); l.c = c; l.y0 += t / l.s; }
  const t2 = t / AK, H2 = l.c.height;
  // các đoạn hàng có nội dung của từng dải (toạ độ ảnh thu nhỏ, đã bù phần cắt trên)
  const strips = [];
  for (let x0 = 0; x0 < w; x0 += SWL) { const x1 = Math.min(w, x0 + SWL), runs = []; let y = Math.floor(t2), s0 = -1, lastOcc = -1e9;
    for (; y < h; y++) if (occ(x0, x1, y)) { if (s0 < 0) s0 = y; else if (y - lastOcc > GAP) { runs.push([s0, lastOcc]); s0 = y; } lastOcc = y; }
    if (s0 >= 0) runs.push([s0, lastOcc]); strips.push({ x0, x1, runs }); }
  const same = (a, b) => a.length === b.length && a.every((r, i) => Math.abs(r[0] - b[i][0]) < 12 && Math.abs(r[1] - b[i][1]) < 12);
  // đường nối chỉ được nằm ở cột mà phần hàng chung toàn trong suốt hoặc toàn đặc (nếu không, 1 px chồng mép sẽ đậm hơn ở vùng bán trong suốt)
  const semi = (x, y0, y1) => { let n = 0; for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) { const a = D[(y * w + x) * 4 + 3]; if (a > 6 && a < 245 && ++n > 6) return true; } return false; };
  const seamOk = (p, s) => { for (const r of p.runs) for (const q of s.runs) if (Math.max(r[0], q[0]) <= Math.min(r[1], q[1]) && (semi(s.x0 - 1, Math.max(r[0], q[0]) - MRG, Math.min(r[1], q[1]) + MRG) || semi(s.x0, Math.max(r[0], q[0]) - MRG, Math.min(r[1], q[1]) + MRG))) return false; return true; };
  const union = (a, b) => { if (a.length === b.length) return a.map((r, i) => [Math.min(r[0], b[i][0]), Math.max(r[1], b[i][1])]); const all = a.concat(b); return all.length ? [[Math.min(...all.map((r) => r[0])), Math.max(...all.map((r) => r[1]))]] : []; };
  const merged = []; for (const s of strips) { const p = merged[merged.length - 1]; if (p && (same(p.runs, s.runs) || !seamOk(p, s))) { p.x1 = s.x1; p.runs = union(p.runs, s.runs); } else merged.push({ x0: s.x0, x1: s.x1, runs: s.runs.map((r) => r.slice()) }); }
  const parts = [];
  for (const s of merged) for (const [a, b] of s.runs) { const X0 = s.x0 * AK, X1 = Math.min(W, s.x1 * AK), Y0 = Math.max(0, (a - MRG) * AK - t), Y1 = Math.min(H2, (b + 1 + MRG) * AK - t); if (Y1 > Y0 && X1 > X0) parts.push([X0, Y0, X1 - X0, Y1 - Y0]); }
  l.parts = parts;
}
// vẽ một lớp đã cắt mảnh: cùng tham số với drawImage(L.c, x, top, w, h) nhưng bỏ qua vùng trong suốt (ít điểm ảnh phải tô hơn 15–60% tuỳ bản đồ)
export function blitLayer(ctx, L, x, top, w, h) {
  const P = L.parts, c = L.c; if (!P) { ctx.drawImage(c, x, top, w, h); return; }
  const kx = w / c.width, ky = h / c.height, W = c.width;
  // mảnh trong lấn sang phải 1 px nguồn (cùng tỉ lệ) để không hở đường nối
  for (let i = 0; i < P.length; i++) { const p = P[i], sw = Math.min(W - p[0], p[2] + 1); ctx.drawImage(c, p[0], p[1], sw, p[3], x + p[0] * kx, top + p[1] * ky, sw * kx, p[3] * ky); }
}

// ---------- bệ đứng (scene.js vẽ mỗi khung bằng 1 drawImage): ảnh vẽ sẵn theo vật liệu thật của từng bản đồ, toạ độ thế giới ----------
// mặt trên bệ = y 0, mép trái = x 0, mặt đất = y H. g = lớp phát sáng (nửa độ phân giải) cộng sáng & nhấp nháy khi vẽ (dung nham, pha lê, bùa chú, đèn lồng)
const PPX = 46, PPT = 60;
export function platSprite(id, pw, H, k) {
  const V = VIS[id] || VIS.temple, lx = V.L[0] >= 0 ? 1 : -1, r = srand(Math.round(pw * 31 + H * 7) + id.length * 977 + id.charCodeAt(0)), W = pw + PPX * 2, Ht = H + PPT + 18;
  const [c, x] = mk(W, Ht, k); x.translate(PPX, PPT); let g = null, gx = null;
  const G = () => { if (!gx) { [g, gx] = mk(W, Ht, k * 0.5); gx.translate(PPX, PPT); gx.globalCompositeOperation = 'lighter'; } return gx; };
  (PLAT[id] || PLAT.storm)(x, pw, H, r, lx, V, G);
  // cắt vùng trong suốt (khoảng trống giữa hai chân giàn, trời phía trên): mỗi khung chỉ tô các mảnh có hình (đỡ 40–70% điểm ảnh)
  const S = { c, s: k, y0: 0 }; trimLayer(S); let Gl = null; if (g) { Gl = { c: g, s: k * 0.5, y0: 0 }; trimLayer(Gl); }
  return { L: S, G: Gl, ox: PPX, oy: PPT, w: W, h: Ht };
}
// gỗ/đá khối: mặt hứng sáng sáng hơn, mặt khuất tối, thớ chạy dọc chiều dài, nứt đầu gỗ – không viền đen
function postV(x, x0, y0, w, h, col, lx, r, o) { o = o || {}; const g = x.createLinearGradient(x0, 0, x0 + w, 0), L = sh(col, o.lit || 0.22), D = sh(col, -0.45);
  g.addColorStop(0, lx > 0 ? D : L); g.addColorStop(0.5, col); g.addColorStop(1, lx > 0 ? L : D); x.fillStyle = g;
  if (o.round) { x.beginPath(); x.moveTo(x0 + (r() - 0.5) * 1.5, y0); x.lineTo(x0 + w + (r() - 0.5) * 1.5, y0); x.lineTo(x0 + w + (r() - 0.5) * 2, y0 + h); x.lineTo(x0 + (r() - 0.5) * 2, y0 + h); x.fill(); } else x.fillRect(x0, y0, w, h);
  if (o.grain !== 0) { x.strokeStyle = ca('#000000', 0.22); x.lineWidth = 0.5; x.beginPath(); for (let i = 0; i < Math.max(2, w / 3); i++) { let gx = x0 + 1 + r() * (w - 2); x.moveTo(gx, y0 + r() * 6); for (let yy = y0; yy < y0 + h; yy += 9) { gx += (r() - 0.5) * 0.7; x.lineTo(Math.max(x0 + 0.5, Math.min(x0 + w - 0.5, gx)), yy); } } x.stroke(); }
  if (o.knots) for (let i = 0; i < o.knots; i++) { const ky = y0 + 10 + r() * (h - 20), kx = x0 + w * (0.3 + r() * 0.4); x.fillStyle = ca('#000000', 0.35); x.beginPath(); x.ellipse(kx, ky, w * 0.14, 2.2, 0, 0, TAU); x.fill(); } }
function beamH(x, x0, y0, w, h, col, r, o) { o = o || {}; const g = x.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, sh(col, o.lit || 0.2)); g.addColorStop(0.35, col); g.addColorStop(1, sh(col, -0.42)); x.fillStyle = g; x.fillRect(x0, y0, w, h);
  x.strokeStyle = ca('#000000', 0.2); x.lineWidth = 0.5; x.beginPath(); for (let i = 0; i < Math.max(2, h / 2.6); i++) { let gy = y0 + 1 + r() * (h - 2); x.moveTo(x0 + r() * 8, gy); for (let xx = x0; xx <= x0 + w; xx += 12) { gy += (r() - 0.5) * 0.6; x.lineTo(xx, Math.max(y0 + 0.5, Math.min(y0 + h - 0.5, gy))); } } x.stroke();
  x.fillStyle = ca('#ffffff', 0.08); x.fillRect(x0, y0, w, 0.8); }
function strut(x, x0, y0, x1, y1, t, col, lx) { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * t / 2, ny = dx / L * t / 2, g = x.createLinearGradient(x0 + nx, y0 + ny, x0 - nx, y0 - ny);
  g.addColorStop(0, sh(col, lx * nx > 0 ? 0.18 : -0.35)); g.addColorStop(1, sh(col, lx * nx > 0 ? -0.35 : 0.18)); x.fillStyle = g; x.beginPath(); x.moveTo(x0 + nx, y0 + ny); x.lineTo(x1 + nx, y1 + ny); x.lineTo(x1 - nx, y1 - ny); x.lineTo(x0 - nx, y0 - ny); x.fill(); }
function lash(x, cx, cy, w, h, col) { x.strokeStyle = col; x.lineWidth = 1.1; x.beginPath(); for (let k = 0; k < 4; k++) { const yy = cy - h / 2 + (k + 0.5) * h / 4; x.moveTo(cx - w / 2, yy - 1.4); x.lineTo(cx + w / 2, yy + 1.4); } x.stroke(); x.strokeStyle = ca('#ffffff', 0.12); x.lineWidth = 0.5; x.beginPath(); for (let k = 0; k < 4; k++) { const yy = cy - h / 2 + (k + 0.5) * h / 4 - 0.6; x.moveTo(cx - w / 2, yy - 1.4); x.lineTo(cx + w / 2, yy + 1.4); } x.stroke(); }
// sàn ván nhìn ngang hơi từ trên: dải mặt ván (mạch nối, sáng mòn) + dầm diềm + đầu dầm ngang nhô ra
function deck(x, pw, col, r, o) { o = o || {}; const top = o.top || 4, fh = o.fh || 11, ov = o.ov || 6;
  x.fillStyle = sh(col, 0.28); x.fillRect(-ov, -top, pw + ov * 2, top); x.fillStyle = ca('#000000', 0.32); let xx = -ov; while (xx < pw + ov) { xx += 16 + r() * 22; x.fillRect(xx, -top, 0.9, top); }
  x.fillStyle = ca('#ffffff', 0.1); x.fillRect(-ov, -top, pw + ov * 2, 0.8);
  beamH(x, -ov, 0, pw + ov * 2, fh, col, r); x.fillStyle = ca('#000000', 0.35); for (const e of [-ov, pw + ov - 1.2]) x.fillRect(e, 0, 1.2, fh);
  // đầu dầm ngang (thấy mặt cắt) ngay dưới diềm
  if (o.joist !== 0) for (let xx2 = 14; xx2 < pw - 8; xx2 += 30 + r() * 8) { x.fillStyle = sh(col, -0.25); x.fillRect(xx2, fh, 7, 5); x.fillStyle = ca('#000000', 0.3); x.fillRect(xx2, fh + 4, 7, 1); x.strokeStyle = ca('#000000', 0.25); x.lineWidth = 0.5; x.beginPath(); x.arc(xx2 + 3.5, fh + 2.5, 1.6, 0, TAU); x.stroke(); }
  // bóng của sàn đổ lên khung bên dưới
  const g = x.createLinearGradient(0, fh, 0, fh + 22); g.addColorStop(0, ca('#000000', 0.32)); g.addColorStop(1, ca('#000000', 0)); x.fillStyle = g; x.fillRect(-ov, fh, pw + ov * 2, 22); return fh; }
// giàn chân gỗ: 2 cột + thanh chống chéo dưới sàn + giằng chéo chữ X thấp; chân cột có đá kê
function trestle(x, pw, H, fh, col, r, lx, o) { o = o || {}; const pwid = o.pw || 10, us = o.us || [0.1, 0.9 - pwid / pw];
  for (const u of us) { const px = pw * u; postV(x, px, fh, pwid, H - fh, col, lx, r, { knots: 2, round: o.round }); if (o.stone !== 0) { x.fillStyle = o.stone || '#4a4646'; x.beginPath(); x.moveTo(px - 5, H + 1); x.lineTo(px - 3, H - 6); x.lineTo(px + pwid + 3, H - 7); x.lineTo(px + pwid + 5, H + 1); x.fill(); x.fillStyle = ca('#ffffff', 0.1); x.fillRect(px - 3, H - 7, pwid + 6, 1); } }
  const [a, b] = us.map((u) => pw * u); strut(x, a + pwid, fh + 30, a + pwid + 30, fh + 1, 5, col, lx); strut(x, b, fh + 30, b - 30, fh + 1, 5, col, lx);
  if (H > 90) { const y0 = fh + (H - fh) * 0.38, y1 = H - 10; strut(x, a + pwid, y0, b, y1, 5, sh(col, -0.15), lx); strut(x, b, y0, a + pwid, y1, 5, sh(col, -0.08), lx); x.fillStyle = sh(col, -0.3); x.beginPath(); x.arc((a + b + pwid) / 2, (y0 + y1) / 2, 2.2, 0, TAU); x.fill(); }
  return [a, b, pwid]; }
const PLAT = {
  // gỗ xám dầm mưa, mặt ván loáng nước, dây thừng & mảnh vải rách buộc cột
  storm(x, pw, H, r, lx, V) { const col = '#4c4844', fh = 11; const [a, b, pw2] = trestle(x, pw, H, fh, col, r, lx, { stone: '#34363e' }); deck(x, pw, col, r, { fh });
    x.fillStyle = ca('#c8d4f0', 0.28); for (let i = 0; i < 6; i++) x.fillRect(r() * pw, -3.2, 8 + r() * 26, 0.9); for (const e of [a, b]) { x.fillStyle = ca('#c8d4f0', 0.18); x.fillRect(e + (lx > 0 ? pw2 - 2 : 0), fh, 2, H - fh); }
    lash(x, b + pw2 / 2, fh + 8, pw2 + 3, 10, '#6a5a44'); x.fillStyle = '#3e4a5c'; x.beginPath(); x.moveTo(b + pw2, fh + 6); x.quadraticCurveTo(b + pw2 + 14, fh + 30, b + pw2 + 8, fh + 58); x.lineTo(b + pw2 + 3, fh + 50); x.lineTo(b + pw2 + 1, fh + 62); x.quadraticCurveTo(b + pw2 + 2, fh + 30, b + pw2, fh + 14); x.fill();
    // nước nhỏ giọt dưới mép sàn
    x.fillStyle = ca('#d8e4ff', 0.55); for (let xx = 8; xx < pw; xx += 22 + r() * 30) x.fillRect(xx, fh + 0.5, 1, 2 + r() * 3); },
  // giàn chiến trường: cột gỗ tròn thô buộc thừng, khiên tròn treo diềm, tên cắm, vải cờ rách
  field(x, pw, H, r, lx) { const col = '#52463a', fh = 12; const [a, b, pw2] = trestle(x, pw, H, fh, col, r, lx, { pw: 12, round: 1, stone: 0 });
    for (const e of [a, b]) { x.fillStyle = sh(col, -0.1); x.beginPath(); x.moveTo(e - 1, fh); x.lineTo(e + pw2 / 2, fh - 26); x.lineTo(e + pw2 + 1, fh); x.fill(); lash(x, e + pw2 / 2, fh + 6, pw2 + 3, 12, '#7a6a4a'); }
    deck(x, pw, col, r, { fh, top: 5 });
    // khiên tròn treo diềm
    for (const u of [0.32, 0.68]) { const cx = pw * u, cy = fh + 2, R = 15; const g = x.createRadialGradient(cx - lx * 4, cy - 4, 2, cx, cy, R); g.addColorStop(0, '#7a5a3a'); g.addColorStop(1, '#3a2a1e'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
      x.strokeStyle = '#6a6460'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, R - 1, 0, TAU); x.stroke(); x.fillStyle = '#8a8480'; x.beginPath(); x.arc(cx, cy, 3.5, 0, TAU); x.fill(); x.strokeStyle = ca('#000000', 0.3); x.lineWidth = 0.8; x.beginPath(); x.moveTo(cx - R + 3, cy); x.lineTo(cx + R - 3, cy); x.stroke(); }
    x.strokeStyle = '#2a2420'; x.lineWidth = 1.4; for (const [ex, ey, an] of [[a + 6, fh + 50, -0.5], [b + 4, fh + 80, 0.6], [pw * 0.5, fh + 4, -0.2]]) { x.beginPath(); x.moveTo(ex, ey); x.lineTo(ex + Math.cos(an) * 28, ey + Math.sin(an) * 28 - 6); x.stroke(); x.fillStyle = '#d8d0c0'; x.beginPath(); x.moveTo(ex + Math.cos(an) * 28, ey + Math.sin(an) * 28 - 6); x.lineTo(ex + Math.cos(an) * 34, ey + Math.sin(an) * 34 - 10); x.lineTo(ex + Math.cos(an) * 33, ey + Math.sin(an) * 33 - 3); x.fill(); } },
  // chòi gác gỗ phủ tuyết: lớp tuyết dày bo tròn trên sàn, rủ qua mép, nhũ băng, tuyết đọng mặt hứng gió của cột & thanh chống, đống tuyết chân cột
  snow(x, pw, H, r, lx) { const col = '#4e3c30', fh = 11, sn = '#f6f9ff', sd = '#b4c6e0'; const [a, b, pw2] = trestle(x, pw, H, fh, col, r, lx, { stone: 0 }); deck(x, pw, col, r, { fh });
    for (const e of [a, b]) { x.fillStyle = sn; x.fillRect(e + (lx > 0 ? pw2 - 3 : 0), fh + 6, 3, H - fh - 30); x.fillStyle = sn; x.beginPath(); x.ellipse(e + pw2 / 2, H - 2, 22, 8, 0, Math.PI, TAU); x.fill(); x.fillStyle = ca(sd, 0.6); x.beginPath(); x.ellipse(e + pw2 / 2 - lx * 6, H - 1, 16, 4, 0, Math.PI, TAU); x.fill(); }
    // nhũ băng
    for (let xx = -4; xx < pw + 4; xx += 5 + r() * 9) { const L = 3 + r() * r() * 16; const g = x.createLinearGradient(0, fh, 0, fh + L); g.addColorStop(0, 'rgba(230,240,255,0.95)'); g.addColorStop(1, 'rgba(200,220,255,0.3)'); x.fillStyle = g; x.beginPath(); x.moveTo(xx - 1.4, fh); x.lineTo(xx + 1.4, fh); x.lineTo(xx, fh + L); x.fill(); }
    // nắp tuyết: mép trên lượn, dày 8–12, rủ qua hai đầu; bóng xanh lạnh ở mặt dưới
    const pts = []; for (let xx = -10; xx <= pw + 10; xx += 8) pts.push(xx, -4 - 7 - Math.sin(xx * 0.07 + r()) * 1.6 - r() * 1.5);
    x.fillStyle = sd; x.beginPath(); x.moveTo(-12, 2); for (let i = 0; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1] + 1.5); x.lineTo(pw + 12, 2); x.quadraticCurveTo(pw + 14, 7, pw + 9, 8); x.lineTo(-9, 8); x.quadraticCurveTo(-14, 7, -12, 2); x.fill();
    x.fillStyle = sn; x.beginPath(); x.moveTo(-11, 0); for (let i = 0; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.lineTo(pw + 11, 0); x.quadraticCurveTo(pw + 12, 3, pw + 8, 4); x.lineTo(-8, 4); x.quadraticCurveTo(-12, 3, -11, 0); x.fill();
    x.fillStyle = ca('#ffffff', 0.9); for (let i = 0; i < pts.length - 2; i += 2) x.fillRect(pts[i], pts[i + 1] - 0.6, 8, 1); x.fillStyle = ca('#9ab0d8', 0.5); for (let i = 0; i < 10; i++) x.fillRect(r() * pw, -6 + r() * 6, 3 + r() * 8, 0.7); },
  // giàn tre: 3 cây tre ngang buộc thừng, đầu cắt vát thấy lòng ống, chân tre nhô quá sàn có đốt, thanh chống chéo
  bamboo(x, pw, H, r, lx) { const cul = '#a09a5a', dk = '#5e5a2e', rope = '#8a7048', R = 4.6;
    const culm = (x0, y0, x1, y1, rr, col) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, g = x.createLinearGradient(x0 + nx * rr, y0 + ny * rr, x0 - nx * rr, y0 - ny * rr); g.addColorStop(0, sh(col, -0.4)); g.addColorStop(0.35, sh(col, 0.25)); g.addColorStop(0.55, col); g.addColorStop(1, sh(col, -0.5)); x.fillStyle = g;
      x.beginPath(); x.moveTo(x0 + nx * rr, y0 + ny * rr); x.lineTo(x1 + nx * rr, y1 + ny * rr); x.lineTo(x1 - nx * rr, y1 - ny * rr); x.lineTo(x0 - nx * rr, y0 - ny * rr); x.fill();
      x.strokeStyle = ca('#2a2a10', 0.55); x.lineWidth = 1.2; x.beginPath(); const st = 30 + r() * 8; for (let d = 10 + r() * 20; d < L - 4; d += st) { const cx = x0 + dx * d / L, cy = y0 + dy * d / L; x.moveTo(cx + nx * rr, cy + ny * rr); x.lineTo(cx - nx * rr, cy - ny * rr); } x.stroke();
      x.strokeStyle = ca('#fff8d0', 0.25); x.lineWidth = 0.6; x.beginPath(); for (let d = 10; d < L - 4; d += st) { const cx = x0 + dx * (d + 1.4) / L, cy = y0 + dy * (d + 1.4) / L; x.moveTo(cx + nx * rr * 0.8, cy + ny * rr * 0.8); x.lineTo(cx - nx * rr * 0.8, cy - ny * rr * 0.8); } x.stroke(); };
    const cut = (cx, cy, rr) => { x.fillStyle = '#c8c08a'; x.beginPath(); x.ellipse(cx, cy, rr * 0.45, rr, 0, 0, TAU); x.fill(); x.fillStyle = '#3a3418'; x.beginPath(); x.ellipse(cx, cy, rr * 0.28, rr * 0.7, 0, 0, TAU); x.fill(); };
    const us = [0.08, 0.92]; for (const u of us) { const px = pw * u; culm(px, -24, px, H, 5.2, sh(cul, -0.06)); x.fillStyle = '#c8c08a'; x.beginPath(); x.ellipse(px, -24, 5.2, 1.8, 0, 0, TAU); x.fill(); x.fillStyle = '#3a3418'; x.beginPath(); x.ellipse(px, -24, 3.4, 1.1, 0, 0, TAU); x.fill(); }
    const a = pw * us[0], b = pw * us[1]; culm(a + 3, 22, b - 3, H - 14, 3, sh(cul, -0.15)); culm(b - 3, 22, a + 3, H - 14, 3, sh(cul, -0.1)); culm(a, H * 0.62, b, H * 0.62, 3.2, sh(cul, -0.12));
    for (let k = 0; k < 3; k++) { const yy = -R + k * R * 1.9 + 0.5; culm(-12, yy, pw + 12, yy, R, k === 0 ? cul : sh(cul, -0.08 * k)); cut(-12, yy, R); cut(pw + 12, yy, R); }
    const g = x.createLinearGradient(0, 10, 0, 30); g.addColorStop(0, ca('#000000', 0.3)); g.addColorStop(1, ca('#000000', 0)); x.fillStyle = g; x.fillRect(-12, 10, pw + 24, 20);
    for (const px of [a, b, pw * 0.5]) lash(x, px, 3, 13, 14, rope); lash(x, a, H * 0.62, 10, 8, rope); lash(x, b, H * 0.62, 10, 8, rope);
    // nhành lá tre rủ
    x.fillStyle = '#5a7a3a'; for (let k = 0; k < 5; k++) { const lx0 = b + 6, ly0 = -14 + k * 3, an = 0.5 + k * 0.32; x.beginPath(); x.moveTo(lx0, ly0); x.quadraticCurveTo(lx0 + Math.cos(an) * 10 + 2, ly0 + Math.sin(an) * 10 - 3, lx0 + Math.cos(an) * 20, ly0 + Math.sin(an) * 20); x.quadraticCurveTo(lx0 + Math.cos(an) * 10 - 2, ly0 + Math.sin(an) * 10 + 3, lx0, ly0); x.fill(); } },
  // hiên mái phố: sàn gỗ sơn tối trên đấu củng, diềm ngói ống (đầu ngói tròn), đầu đao vểnh, cột sơn chân đá, đèn lồng giấy treo giữa (sáng nhấp nháy)
  roof(x, pw, H, r, lx, V, G) { const wood = '#3a2426', fh = 9; const us = [0.12, 0.88 - 11 / pw];
    for (const u of us) { const px = pw * u; postV(x, px, fh + 20, 11, H - fh - 20, '#4a2a2a', lx, r, { knots: 0 }); x.fillStyle = '#3a3640'; x.fillRect(px - 4, H - 8, 19, 8); x.fillStyle = ca('#ffffff', 0.1); x.fillRect(px - 4, H - 8, 19, 1); }
    const [a, b] = us.map((u) => pw * u); beamH(x, a - 6, H * 0.55, b - a + 23, 7, '#3a2224', r);
    // đấu củng (khối gỗ xếp bậc) đỡ sàn trên đầu cột
    for (const px of [a, b]) { for (let k = 0; k < 3; k++) { const w = 15 + k * 9, yy = fh + 20 - (k + 1) * 6; beamH(x, px + 5.5 - w / 2, yy, w, 6, k % 2 ? '#5a3a30' : '#4a2c28', r); } }
    // diềm ngói: lớp ngói xám xanh dày, hàng đầu ngói tròn, hai đầu đao vểnh
    const ty = fh + 1; x.fillStyle = '#26242e'; x.beginPath(); x.moveTo(-14, -2); x.lineTo(pw + 14, -2); x.quadraticCurveTo(pw + 22, ty + 2, pw + 30, ty - 10); x.lineTo(pw + 28, ty + 6); x.lineTo(-28, ty + 6); x.lineTo(-30, ty - 10); x.quadraticCurveTo(-22, ty + 2, -14, -2); x.fill();
    x.fillStyle = ca('#a8a0d8', 0.22); for (let xx = -20; xx < pw + 20; xx += 6) x.fillRect(xx, 0, 3, ty + 2); x.fillStyle = '#34323e'; for (let xx = -22; xx < pw + 24; xx += 6) { x.beginPath(); x.arc(xx + 1.5, ty + 6, 2.8, 0, TAU); x.fill(); } x.fillStyle = ca('#d0c8ff', 0.25); for (let xx = -22; xx < pw + 24; xx += 6) x.fillRect(xx, ty + 4, 2, 1);
    deck(x, pw, wood, r, { fh: 0.01, top: 5, joist: 0, ov: 12 }); x.fillStyle = '#5a1e1e'; x.fillRect(-12, -2, pw + 24, 2);
    // đèn lồng giấy treo giữa
    const cx = pw / 2, cy = ty + 34; x.strokeStyle = '#120c10'; x.lineWidth = 1; x.beginPath(); x.moveTo(cx, ty + 6); x.lineTo(cx, cy - 12); x.stroke(); x.fillStyle = '#1a1012'; x.fillRect(cx - 5, cy - 13, 10, 3); x.fillRect(cx - 5, cy + 10, 10, 3);
    const lg = x.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 11); lg.addColorStop(0, '#ffd8a0'); lg.addColorStop(0.6, '#d8503a'); lg.addColorStop(1, '#6a1a1a'); x.fillStyle = lg; x.beginPath(); x.ellipse(cx, cy, 8.5, 11, 0, 0, TAU); x.fill();
    x.strokeStyle = ca('#000000', 0.3); x.lineWidth = 0.6; for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(cx - 8.5 * Math.cos(k * 0.45), cy + k * 4); x.lineTo(cx + 8.5 * Math.cos(k * 0.45), cy + k * 4); x.stroke(); }
    x.strokeStyle = '#d8b060'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(cx, cy + 13); x.lineTo(cx, cy + 22); x.stroke();
    const g = G(); { const gg = g.createRadialGradient(cx, cy, 0, cx, cy, 60); gg.addColorStop(0, 'rgba(255,170,90,0.55)'); gg.addColorStop(0.3, 'rgba(255,120,60,0.2)'); gg.addColorStop(1, 'rgba(255,100,40,0)'); g.fillStyle = gg; g.fillRect(cx - 60, cy - 60, 120, 120); } },
  // xà đá sa thạch trên hai cột tròn có rãnh: mép sứt, nứt, cát đọng trên đỉnh & chân cột
  desert(x, pw, H, r, lx) { const st = '#a88462', th = 16, cw = 22, us = [0.12, 0.88 - cw / pw];
    for (const u of us) { const px = pw * u, top = th + 9; postV(x, px, top, cw, H - top - 10, st, lx, r, { grain: 0, lit: 0.18 }); x.strokeStyle = ca('#3a2418', 0.3); x.lineWidth = 1; x.beginPath(); for (let k = 1; k < 5; k++) { x.moveTo(px + cw * k / 5, top); x.lineTo(px + cw * k / 5, H - 10); } x.stroke();
      for (let yy = top + 30; yy < H - 20; yy += 34 + r() * 10) { x.fillStyle = ca('#2a1810', 0.35); x.fillRect(px - 0.5, yy, cw + 1, 1.2); x.fillStyle = ca('#ffe8c0', 0.12); x.fillRect(px, yy + 1.2, cw, 0.8); }
      beamH(x, px - 5, th, cw + 10, 9, sh(st, -0.05), r); beamH(x, px - 6, H - 10, cw + 12, 10, sh(st, -0.1), r);
      x.fillStyle = '#c8a070'; x.beginPath(); x.moveTo(px - 16, H + 1); x.quadraticCurveTo(px + cw / 2, H - 12, px + cw + 18, H + 1); x.fill(); }
    // xà: khối đá dài, mép trên/dưới sứt mẻ, vết nứt chéo, mặt sáng phía nguồn sáng
    const L = -10, R2 = pw + 10; x.fillStyle = st; x.beginPath(); x.moveTo(L, 0); for (let xx = L; xx <= R2; xx += 6) x.lineTo(xx, -1 + (r() < 0.15 ? r() * 3 : 0)); x.lineTo(R2, 2); x.lineTo(R2 + 1, th - 3); for (let xx = R2; xx >= L; xx -= 6) x.lineTo(xx, th - (r() < 0.25 ? r() * 4 : 0)); x.lineTo(L - 1, th - 4); x.fill();
    { const g = x.createLinearGradient(0, 0, 0, th); g.addColorStop(0, ca('#fff0d0', 0.3)); g.addColorStop(0.3, ca('#fff0d0', 0)); g.addColorStop(1, ca('#2a1408', 0.4)); x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(L - 2, -2, R2 - L + 4, th + 2); const g2 = x.createLinearGradient(L, 0, R2, 0); g2.addColorStop(lx > 0 ? 0 : 1, ca('#2a1408', 0.2)); g2.addColorStop(lx > 0 ? 1 : 0, ca('#ffd8a0', 0.18)); x.fillStyle = g2; x.fillRect(L - 2, -2, R2 - L + 4, th + 2); x.globalCompositeOperation = 'source-over'; }
    x.strokeStyle = ca('#2a1408', 0.5); x.lineWidth = 0.8; for (let i = 0; i < 3; i++) { let cx = L + 20 + r() * (R2 - L - 40), cy = 0; x.beginPath(); x.moveTo(cx, cy); while (cy < th - 2) { cx += (r() - 0.5) * 5; cy += 2 + r() * 2; x.lineTo(cx, cy); } x.stroke(); }
    for (let i = 0; i < 30; i++) { x.fillStyle = ca(r() < 0.5 ? '#2a1408' : '#fff0d0', 0.15); x.fillRect(L + r() * (R2 - L), r() * th, 1.5 + r() * 3, 1 + r()); }
    x.fillStyle = '#d8b080'; x.beginPath(); x.moveTo(L - 2, 0.5); x.quadraticCurveTo(L + 14, -6, L + 34, 0.5); x.fill(); x.beginPath(); x.moveTo(R2 - 50, 0.5); x.quadraticCurveTo(R2 - 20, -5, R2 + 2, 0.5); x.fill(); x.fillStyle = ca('#fff0d0', 0.4); x.fillRect(L, -0.5, R2 - L, 0.8); },
  // tấm lưới sắt rèn treo xích: khung đinh tán, khe lưới hắt ánh dung nham từ dưới (lớp phát sáng nhấp nháy)
  volcano(x, pw, H, r, lx, V, G) { const ir = '#2e2624', th = 12;
    beamH(x, -6, 0, pw + 12, th, ir, r, { lit: 0.25 }); for (let xx = 4; xx < pw - 4; xx += 9) { const gg = x.createLinearGradient(0, 3, 0, th - 3); gg.addColorStop(0, '#140c0a'); gg.addColorStop(1, '#5a1e10'); x.fillStyle = gg; x.fillRect(xx, 3, 5, th - 6); }
    x.fillStyle = '#4a3a36'; for (let xx = 0; xx <= pw; xx += 18) { x.beginPath(); x.arc(xx, 1.8, 1.3, 0, TAU); x.arc(xx, th - 1.8, 1.3, 0, TAU); x.fill(); }
    x.fillStyle = '#3a2e2a'; x.fillRect(-8, -3, pw + 16, 3); x.fillStyle = ca('#ffb080', 0.25); x.fillRect(-8, -3, pw + 16, 0.8);
    for (const u of [0.1, 0.9]) { const px = pw * u; x.fillStyle = '#1e1816'; x.beginPath(); x.moveTo(px - 6, -3); x.lineTo(px, -14); x.lineTo(px + 6, -3); x.fill(); x.strokeStyle = '#4a3a36'; x.lineWidth = 1.6; x.beginPath(); x.arc(px, -15, 3.2, 0, TAU); x.stroke(); }
    // gỉ & muội
    for (let i = 0; i < 26; i++) { x.fillStyle = ca(r() < 0.5 ? '#6a2a1a' : '#000000', 0.25); x.fillRect(r() * pw, r() * th, 2 + r() * 6, 1 + r() * 2); }
    const g = G(); g.fillStyle = 'rgba(230,80,30,0.42)'; for (let xx = 4; xx < pw - 4; xx += 9) g.fillRect(xx, 3 + (xx % 3), 5, th - 7); for (let k = 0; k < 4; k++) { const cx = pw * (k + 0.5) / 4, gg = g.createRadialGradient(cx, th, 0, cx, th, pw * 0.2); gg.addColorStop(0, 'rgba(255,110,40,0.28)'); gg.addColorStop(1, 'rgba(255,90,30,0)'); g.fillStyle = gg; g.save(); g.translate(cx, th); g.scale(1, 0.35); g.translate(-cx, -th); g.fillRect(cx - pw * 0.2, th - pw * 0.2, pw * 0.4, pw * 0.4); g.restore(); } g.fillStyle = 'rgba(255,120,50,0.3)'; g.fillRect(-6, th - 1.5, pw + 12, 1.5); },
  // gờ đá tự nhiên trên trụ đá (măng đá nối thạch nhũ), mặt đá ướt hắt ánh xanh, cụm pha lê mọc ở chân & mép (lớp phát sáng)
  cavern(x, pw, H, r, lx, V, G) { const rk = '#34444e', cx = pw * 0.5;
    // trụ đá thắt eo
    const pts = []; for (let k = 0; k <= 10; k++) { const u = k / 10, w = 18 + Math.pow(Math.abs(u - 0.55) * 2, 1.6) * 34 + (r() - 0.5) * 6; pts.push(u, w); }
    const g = x.createLinearGradient(cx - 50, 0, cx + 50, 0); g.addColorStop(lx > 0 ? 0 : 1, sh(rk, -0.45)); g.addColorStop(0.5, rk); g.addColorStop(lx > 0 ? 1 : 0, sh(rk, 0.18)); x.fillStyle = g;
    x.beginPath(); for (let i = 0; i < pts.length; i += 2) x.lineTo(cx - pts[i + 1], 10 + (H - 10) * pts[i]); for (let i = pts.length - 2; i >= 0; i -= 2) x.lineTo(cx + pts[i + 1] * 0.9, 10 + (H - 10) * pts[i]); x.fill();
    x.strokeStyle = ca('#0a1418', 0.35); x.lineWidth = 1; x.beginPath(); for (let k = 0; k < 9; k++) { const yy = 20 + r() * (H - 30); x.moveTo(cx - 30, yy); x.quadraticCurveTo(cx, yy + (r() - 0.5) * 8, cx + 30, yy + (r() - 0.5) * 6); } x.stroke();
    x.strokeStyle = ca('#9af0ff', 0.25); x.lineWidth = 1.2; x.beginPath(); for (let k = 0; k < 6; k++) { const yy = 20 + r() * (H - 40), xx = cx + lx * (8 + r() * 10); x.moveTo(xx, yy); x.lineTo(xx + lx * 2, yy + 14 + r() * 20); } x.stroke();
    // gờ đá: mặt trên phẳng, đáy lởm chởm
    x.fillStyle = sh(rk, -0.1); x.beginPath(); x.moveTo(-10, -2); for (let xx = -10; xx <= pw + 10; xx += 10) x.lineTo(xx, -3 - r() * 2); x.lineTo(pw + 12, 4); for (let xx = pw + 10; xx >= -10; xx -= 7) x.lineTo(xx, 12 + r() * 10 + (Math.abs(xx - cx) < 50 ? 8 : 0)); x.lineTo(-12, 5); x.fill();
    { const gl = x.createLinearGradient(0, -5, 0, 26); gl.addColorStop(0, ca('#bff6ff', 0.3)); gl.addColorStop(0.2, ca('#bff6ff', 0)); gl.addColorStop(1, ca('#000000', 0.35)); x.globalCompositeOperation = 'source-atop'; x.fillStyle = gl; x.fillRect(-14, -6, pw + 28, 34); x.globalCompositeOperation = 'source-over'; }
    // thạch nhũ nhỏ dưới gờ
    x.fillStyle = sh(rk, -0.2); for (let i = 0; i < 7; i++) { const sx = r() * pw, L = 6 + r() * 14; x.beginPath(); x.moveTo(sx - 3, 14); x.lineTo(sx + 3, 14); x.lineTo(sx, 14 + L); x.fill(); }
    const gx = G(); const cl = (bx, by, s, dir) => { for (let k = 0; k < 4; k++) { const h = (16 + r() * 22) * s, w = (3.5 + r() * 2.5) * s, an = dir * (0.25 + k * 0.22) + (r() - 0.5) * 0.3, tx = bx + Math.sin(an) * h, ty = by - Math.cos(an) * h;
        for (const [c2, kk] of [[x, 0], [gx, 1]]) { c2.fillStyle = kk ? 'rgba(110,220,255,0.22)' : k % 2 ? '#5aa8c8' : '#7ab8d8'; c2.beginPath(); c2.moveTo(bx - Math.cos(an) * w, by - Math.sin(an) * w); c2.lineTo(tx, ty); c2.lineTo(bx + Math.cos(an) * w, by + Math.sin(an) * w); c2.fill(); }
        x.fillStyle = 'rgba(220,248,255,0.35)'; x.beginPath(); x.moveTo(bx - Math.cos(an) * w * 0.2, by); x.lineTo(tx, ty); x.lineTo(bx - Math.cos(an) * w, by - Math.sin(an) * w); x.fill(); } };
    cl(cx - 30, H - 1, 1.1, -1); cl(cx + 28, H - 1, 0.9, 1); cl(cx - 4, H - 1, 0.7, 0.2); },
  // đảo đá trôi: khối đá phân tầng thu nhọn, rễ treo, phù văn rạn phát sáng tím, vài mảnh đá vụn lơ lửng
  void(x, pw, H, r, lx, V, G) { const rk = '#2c2452', cx = pw / 2, D = Math.min(90, H * 0.45);
    const pts = [[-10, 0]]; for (let k = 1; k < 9; k++) { const u = k / 9, xx = -10 + (pw + 20) * u, dd = D * Math.pow(Math.sin(u * Math.PI), 0.8) * (0.75 + r() * 0.4); pts.push([xx, dd]); } pts.push([pw + 10, 0]);
    const g = x.createLinearGradient(0, 0, 0, D); g.addColorStop(0, '#3e3474'); g.addColorStop(1, '#120e28'); x.fillStyle = g; x.beginPath(); x.moveTo(-12, -2); for (const [a, b] of pts) x.lineTo(a, b); x.lineTo(pw + 12, -2); x.fill();
    x.globalCompositeOperation = 'source-atop'; for (let k = 0; k < 7; k++) { const yy = D * (0.12 + k * 0.13) + (r() - 0.5) * 6, x0 = r() * pw * 0.5, x1 = x0 + pw * (0.3 + r() * 0.7); x.fillStyle = ca(k % 2 ? '#0a0818' : '#6a58b0', k % 2 ? 0.35 : 0.18); x.beginPath(); x.moveTo(x0, yy); x.quadraticCurveTo((x0 + x1) / 2, yy + (r() - 0.5) * 8, x1, yy + (r() - 0.5) * 5); x.lineTo(x1, yy + 2 + r() * 2); x.quadraticCurveTo((x0 + x1) / 2, yy + 3, x0, yy + 1.5); x.fill(); }
    for (let k = 1; k < pts.length - 2; k++) { const [a, b] = pts[k], [a2, b2] = pts[k + 1], lit = (k < pts.length / 2) === (lx < 0); x.fillStyle = lit ? 'rgba(200,180,255,0.1)' : 'rgba(0,0,0,0.3)'; x.beginPath(); x.moveTo(a + (r() - 0.5) * 8, 3); x.lineTo(a, b); x.lineTo(a2, b2); x.lineTo(a + (a2 - a) * (0.3 + r() * 0.4), b * 0.3); x.fill(); x.strokeStyle = 'rgba(10,8,24,0.4)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - 0.5) * 10, b * 0.35); x.stroke(); }
    { const gs = x.createLinearGradient(-10, 0, pw + 10, 0); gs.addColorStop(lx > 0 ? 0 : 1, ca('#000000', 0.35)); gs.addColorStop(lx > 0 ? 1 : 0, ca('#b8a0ff', 0.14)); x.fillStyle = gs; x.fillRect(-12, -6, pw + 24, D + 6); } x.globalCompositeOperation = 'source-over';
    x.fillStyle = sh(rk, 0.25); x.fillRect(-12, -4, pw + 24, 5); x.fillStyle = ca('#d8c8ff', 0.35); x.fillRect(-12, -4, pw + 24, 1);
    x.strokeStyle = '#1a1430'; x.lineWidth = 1; for (let i = 0; i < 6; i++) { const rx = 10 + r() * (pw - 20), ry = D * 0.3 + r() * D * 0.4; x.beginPath(); x.moveTo(rx, ry); x.quadraticCurveTo(rx + (r() - 0.5) * 10, ry + 14, rx + (r() - 0.5) * 8, ry + 22 + r() * 20); x.stroke(); }
    for (let i = 0; i < 4; i++) { const sx = cx + (r() - 0.5) * pw * 0.8, sy = D + 14 + r() * 40, s = 4 + r() * 7; x.fillStyle = '#241e48'; x.beginPath(); x.moveTo(sx - s, sy); x.lineTo(sx + s, sy - 1); x.lineTo(sx + s * 0.3, sy + s * 1.3); x.fill(); x.fillStyle = ca('#b8a0ff', 0.4); x.fillRect(sx - s, sy - 1, s * 2, 1); }
    const gx = G(); gx.strokeStyle = 'rgba(190,150,255,0.95)'; gx.lineWidth = 1.6; x.strokeStyle = '#d8c8ff'; x.lineWidth = 0.8;
    // vết rạn phù văn: một vết chính chạy xiên + nhánh rẽ, toạ độ ngẫu nhiên (không đều nhau)
    const crack = (px, py, len, dir, w) => { const path = [[px, py]]; for (let q = 0; q < len; q++) { px += dir * (3 + r() * 6) + (r() - 0.5) * 5; py += 3 + r() * 5; path.push([px, py]); } for (const [c2, k2] of [[gx, 1.8], [x, 0.7]]) { c2.lineWidth = w * k2; c2.beginPath(); path.forEach(([a, b], j) => (j ? c2.lineTo(a, b) : c2.moveTo(a, b))); c2.stroke(); } return path; };
    const p1 = crack(pw * (0.25 + r() * 0.15), 1, 7, 1, 1); crack(p1[3][0], p1[3][1], 4, -1, 0.7); if (pw > 150) { const p2 = crack(pw * (0.62 + r() * 0.12), 1, 5, -1, 0.9); crack(p2[2][0], p2[2][1], 3, 1, 0.6); }
    gx.fillStyle = 'rgba(150,110,255,0.35)'; gx.fillRect(-12, -5, pw + 24, 3); }
};
PLAT.wood = PLAT.storm;

// tiền cảnh mờ phía trước (cỏ, đá, cành…) – tạo chiều sâu như phim
function foreLayer(id, m, bs, r) {
  const W2 = 1800, H2 = 220, [c, x] = mk(W2, H2, Math.min(1, bs)), col = sh(m.ground, -0.6);
  x.fillStyle = col; x.strokeStyle = col; x.lineCap = 'round';
  for (let xx = 0; xx < W2; xx += 160 + r() * 280) {
    const kind = r(); x.beginPath();
    if (id === 'bamboo' && kind < 0.5) { x.fillRect(xx, 0, 22, H2); continue; }
    if (id === 'dojo') { if (kind < 0.45) { x.fillRect(xx - 8, H2 - 150, 16, 150); x.fillRect(xx - 12, H2 - 156, 24, 8); x.lineWidth = 4; x.beginPath(); x.moveTo(xx + 8, H2 - 120); x.quadraticCurveTo(xx + 90, H2 - 96, xx + 170, H2 - 118); x.stroke(); } else if (kind < 0.7) { for (let k = 0; k < 3; k++) { x.beginPath(); x.ellipse(xx + k * 44, H2 - 26, 30, 26, 0, 0, TAU); x.fill(); } } continue; }
    if (id === 'cavern' && kind < 0.5) { const w = 30 + r() * 30, h = 120 + r() * 80; x.moveTo(xx - w, H2); x.quadraticCurveTo(xx - 6, H2 - h * 0.6, xx, H2 - h); x.quadraticCurveTo(xx + 6, H2 - h * 0.6, xx + w, H2); x.fill(); continue; }
    if ((id === 'field' || id === 'desert') && kind < 0.35) { x.lineWidth = 5; for (let i = 0; i < 3; i++) { const bx = xx + (r() - 0.5) * 50, an = (r() - 0.5) * 0.8; x.beginPath(); x.moveTo(bx, H2); x.lineTo(bx + Math.sin(an) * 200, H2 - Math.cos(an) * 200); x.stroke(); } continue; }
    if (id === 'shrine' && kind < 0.3) { x.fillRect(xx - 6, H2 - 120, 12, 120); x.fillRect(xx - 22, H2 - 150, 44, 30); x.beginPath(); x.moveTo(xx - 34, H2 - 150); x.lineTo(xx, H2 - 178); x.lineTo(xx + 34, H2 - 150); x.fill(); continue; }
    if (kind < 0.55) { for (let i = 0; i < 14; i++) { const bx = xx + (r() - 0.5) * 70, h = 50 + r() * 110, lean = (r() - 0.5) * 50; x.lineWidth = 3 + r() * 4; x.beginPath(); x.moveTo(bx, H2); x.quadraticCurveTo(bx + lean * 0.3, H2 - h * 0.6, bx + lean, H2 - h); x.stroke(); } }
    else { const w = 90 + r() * 140, h = 40 + r() * 70; x.moveTo(xx - w / 2, H2); x.quadraticCurveTo(xx - w * 0.45, H2 - h, xx, H2 - h * 1.05); x.quadraticCurveTo(xx + w * 0.5, H2 - h * 0.9, xx + w / 2, H2); x.closePath(); x.fill(); }
  }
  if (typeof x.filter === 'string') { const [c2, x2] = mk(W2, H2, Math.min(1, bs)); x2.filter = 'blur(3px)'; x2.drawImage(c, 0, 0, W2, H2); return c2; }
  return c;
}
// vân mặt đất (lặp ngang, bám theo thế giới): đá lát, cỏ, tuyết, mái ngói… vẽ sẵn một lần
export const GTW = 512, GTH = 150;
function groundTile(id, m, s, r) {
  const [c, x] = mk(GTW, GTH, s), dk = (a) => 'rgba(0,0,0,' + a + ')', lt = (a) => 'rgba(255,255,255,' + a + ')';
  const pebbles = (n, col, y0, y1) => { for (let i = 0; i < n; i++) { const px = r() * GTW, py = y0 + r() * (y1 - y0), rr = 1.5 + r() * 3.5 * (0.5 + (py - y0) / (y1 - y0)); for (const dx of px < 8 ? [0, GTW] : px > GTW - 8 ? [0, -GTW] : [0]) { x.fillStyle = col; x.beginPath(); x.ellipse(px + dx, py, rr * 1.4, rr * 0.7, 0, 0, TAU); x.fill(); x.fillStyle = lt(0.08); x.fillRect(px + dx - rr * 0.6, py - rr * 0.6, rr, 1); } } };
  const tufts = (n, col, h) => { x.strokeStyle = col; x.lineWidth = 1.4; x.lineCap = 'round'; for (let i = 0; i < n; i++) { const px = 4 + r() * (GTW - 8), py = 6 + r() * 4; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(px + k * 2, py); x.quadraticCurveTo(px + k * 2 + (r() - 0.5) * 6, py - h * 0.5, px + k * 2 + (r() - 0.5) * 8, py - h * (0.5 + r() * 0.6)); x.stroke(); } } };
  // đá lát thật: bề rộng chia hết chu kỳ ô (lặp liền), mỗi phiến một sắc độ + loang màu, vát mép trên sáng / mép dưới tối, mạch vữa sâu, nứt & sứt góc
  const slabs = (a1, a2, glint) => { const NS = [8, 6, 5, 4, 4, 3, 3, 2, 2]; let y = 6; for (let row = 0; y < GTH; row++) { const h = 9 + row * 6.5, n = NS[Math.min(row, NS.length - 1)], w = GTW / n, off = row % 2 ? w * (0.35 + r() * 0.3) : 0;
      for (let k = -1; k < n; k++) { const xx = off + k * w, v = r(); x.fillStyle = v < 0.5 ? lt(a1 * (0.3 + v * 1.6)) : dk(a2 * (0.4 + (v - 0.5) * 2)); x.fillRect(xx + 1.5, y + 1.5, w - 3, h - 3);
        for (let q = 0; q < 3; q++) { x.fillStyle = r() < 0.5 ? lt(0.025) : dk(0.05); x.beginPath(); x.ellipse(xx + r() * w, y + r() * h, 6 + r() * w * 0.25, 2 + r() * h * 0.3, 0, 0, TAU); x.fill(); }
        x.fillStyle = lt(0.07); x.fillRect(xx + 2, y + 1.5, w - 4, 1); x.fillStyle = dk(0.22); x.fillRect(xx + 2, y + h - 3, w - 4, 1.5);
        if (glint && r() < 0.5) { x.fillStyle = lt(glint); x.fillRect(xx + w * 0.2, y + h * 0.35, w * 0.45, 1); }
        if (r() < 0.3) { x.strokeStyle = dk(0.35); x.lineWidth = 0.9; x.beginPath(); let cx2 = xx + w * (0.2 + r() * 0.6), cy2 = y + 2; x.moveTo(cx2, cy2); while (cy2 < y + h - 3) { cx2 += (r() - 0.5) * 8; cy2 += 2 + r() * 3; x.lineTo(cx2, cy2); } x.stroke(); }
        if (r() < 0.35) { x.fillStyle = dk(0.4); x.beginPath(); x.moveTo(xx + 1, y + 1); x.lineTo(xx + 5 + r() * 5, y + 1); x.lineTo(xx + 1, y + 4 + r() * 4); x.fill(); } }
      x.fillStyle = dk(0.45); x.fillRect(0, y + h - 1.5, GTW, 2); for (let k = -1; k < n; k++) x.fillRect(off + k * w - 0.5, y, 2, h); y += h; } };
  { const g = x.createLinearGradient(0, 0, 0, 30); g.addColorStop(0, lt(0.06)); g.addColorStop(1, lt(0)); x.fillStyle = g; x.fillRect(0, 0, GTW, 30); }
  if (id === 'temple') { slabs(0.035, 0.06); pebbles(10, dk(0.25), 10, 60); for (let i = 0; i < 16; i++) { x.fillStyle = ca(r() < 0.5 ? '#c8603a' : '#e89048', 0.7); x.save(); x.translate(r() * GTW, 8 + r() * (GTH - 8)); x.rotate(r() * TAU); x.beginPath(); x.ellipse(0, 0, 4, 2, 0, 0, TAU); x.fill(); x.restore(); } }
  else if (id === 'bamboo') { pebbles(40, dk(0.25), 12, GTH); for (let i = 0; i < 40; i++) { x.fillStyle = ca(r() < 0.5 ? '#6a8a3a' : '#8a7a3a', 0.45); x.save(); x.translate(r() * GTW, 14 + r() * (GTH - 14)); x.rotate(r() * TAU); x.beginPath(); x.ellipse(0, 0, 5, 1.8, 0, 0, TAU); x.fill(); x.restore(); } tufts(26, '#5a8a4a', 14); }
  else if (id === 'roof') { let y = 6; for (let row = 0; y < GTH; row++) { const h = 9 + row * 5, w = 22 + row * 6; for (let xx = row % 2 ? -w / 2 : 0; xx < GTW + w; xx += w) { x.fillStyle = dk(0.25); x.beginPath(); x.ellipse(xx + w / 2, y + h, w / 2, h * 0.35, 0, Math.PI, TAU); x.fill(); x.fillStyle = lt(0.06); x.fillRect(xx + 2, y + 1, w - 4, 1.2); } y += h; } }
  else if (id === 'snow') { for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(120,150,210,0.12)'; const px = r() * GTW, py = 14 + r() * (GTH - 14); x.beginPath(); x.ellipse(px, py, 40 + r() * 60, 3 + r() * 5, 0, 0, TAU); x.fill(); } for (let i = 0; i < 90; i++) { x.fillStyle = lt(0.9); x.fillRect(r() * GTW, 4 + r() * GTH, 1.4, 1.4); } pebbles(8, 'rgba(70,90,120,0.3)', 20, GTH); }
  else if (id === 'volcano') { for (let i = 0; i < 26; i++) { const px = r() * GTW, py = 10 + r() * (GTH - 10), w = 20 + r() * 40; x.fillStyle = r() < 0.5 ? lt(0.03) : dk(0.18); x.beginPath(); x.moveTo(px, py); x.lineTo(px + w, py + 2); x.lineTo(px + w * 0.8, py + 8 + w * 0.15); x.lineTo(px - 4, py + 6 + w * 0.1); x.closePath(); x.fill(); } pebbles(30, dk(0.35), 10, GTH); x.fillStyle = 'rgba(255,120,50,0.25)'; for (let i = 0; i < 30; i++) x.fillRect(r() * GTW, 6 + r() * GTH, 1.5, 1.5); }
  else if (id === 'storm') { pebbles(36, dk(0.3), 10, GTH); for (let i = 0; i < 8; i++) { const px = r() * GTW, py = 24 + r() * (GTH - 30), w = 30 + r() * 50; x.fillStyle = 'rgba(150,165,210,0.13)'; x.beginPath(); x.ellipse(px, py, w, 3 + w * 0.05, 0, 0, TAU); x.fill(); x.fillStyle = 'rgba(220,230,255,0.12)'; x.fillRect(px - w * 0.5, py - 1, w * 0.6, 1); } tufts(30, '#2a3044', 16); }
  else if (id === 'sakura') { tufts(30, '#6a4a5a', 12); pebbles(20, dk(0.2), 12, GTH); for (let i = 0; i < 70; i++) { x.fillStyle = ca(r() < 0.6 ? '#ffb6d0' : '#ffd8e6', 0.7); x.save(); x.translate(r() * GTW, 6 + r() * GTH); x.rotate(r() * TAU); x.beginPath(); x.ellipse(0, 0, 3.2, 1.6, 0, 0, TAU); x.fill(); x.restore(); } }
  else if (id === 'void') { let y = 8; for (let row = 0; y < GTH; row++) { const h = 12 + row * 8, w = 90 + row * 24; x.strokeStyle = 'rgba(150,120,255,0.16)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, y + h); x.lineTo(GTW, y + h); for (let xx = (row % 2) * w / 2; xx < GTW; xx += w) { x.moveTo(xx, y); x.lineTo(xx, y + h); } x.stroke(); y += h; } for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(190,160,255,' + (0.2 + r() * 0.4).toFixed(2) + ')'; x.fillRect(r() * GTW, 6 + r() * GTH, 1.5, 1.5); } }
  else if (id === 'desert') { x.strokeStyle = dk(0.12); x.lineWidth = 1.2; for (let i = 0; i < 26; i++) { const py = 8 + r() * GTH, px = r() * GTW, w = 60 + r() * 120; for (const dx of [0, -GTW, GTW]) { x.beginPath(); x.moveTo(px + dx, py); x.quadraticCurveTo(px + dx + w / 2, py - 3, px + dx + w, py + 1); x.stroke(); } } x.fillStyle = lt(0.06); for (let i = 0; i < 14; i++) x.fillRect(r() * GTW, 8 + r() * GTH, 30 + r() * 50, 1); for (let i = 0; i < 5; i++) { const px = r() * (GTW - 80), py = 30 + r() * 90, w = 40 + r() * 40; x.fillStyle = 'rgba(80,40,30,0.25)'; x.fillRect(px, py, w, w * 0.25); x.fillStyle = lt(0.08); x.fillRect(px, py, w, 1.5); } pebbles(16, dk(0.22), 10, GTH); }
  else if (id === 'cavern') { pebbles(40, dk(0.35), 8, GTH); for (let i = 0; i < 10; i++) { const px = r() * GTW, py = 20 + r() * (GTH - 30), w = 30 + r() * 60; x.fillStyle = 'rgba(90,200,240,0.1)'; x.beginPath(); x.ellipse(px, py, w, 3, 0, 0, TAU); x.fill(); } for (let i = 0; i < 40; i++) { x.fillStyle = ca(r() < 0.5 ? '#7ae8ff' : '#b89aff', 0.4 + r() * 0.4); x.fillRect(r() * GTW, 6 + r() * GTH, 1.5, 1.5); } }
  else if (id === 'shrine') { slabs(0.03, 0.08, 0.1); for (let i = 0; i < 8; i++) { const px = r() * GTW, py = 20 + r() * (GTH - 30), w = 30 + r() * 50; x.fillStyle = 'rgba(160,180,230,0.12)'; x.beginPath(); x.ellipse(px, py, w, 3 + w * 0.04, 0, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,190,120,0.1)'; x.fillRect(px - w * 0.3, py - 0.5, w * 0.5, 1); } }
  else if (id === 'dojo') { // sàn gỗ ván ngang: ván dài so le, thớ gỗ lượn, mắt gỗ, đinh ở mối nối, khe tối, mặt ván mòn bóng ở giữa
    let y = 4; for (let row = 0; y < GTH; row++) { const h = 7 + row * 4.2, n = [4, 3, 4, 3, 2, 3, 2, 2, 2][Math.min(row, 8)], w = GTW / n, off = (row * 0.37 % 1) * w;
      for (let k = -1; k < n; k++) { const xx = off + k * w, v = r(); x.fillStyle = v < 0.5 ? lt(0.02 + v * 0.07) : dk(0.03 + (v - 0.5) * 0.16); x.fillRect(xx + 1, y + 0.8, w - 2, h - 1.6);
        x.strokeStyle = dk(0.12 + r() * 0.08); x.lineWidth = 0.6; x.beginPath(); const ng = 2 + Math.round(h / 6); for (let q = 0; q < ng; q++) { const gy = y + 1.5 + (h - 3) * (q + 0.5) / ng, ph = r() * 6, am = 0.4 + r() * h * 0.06; x.moveTo(xx + 2, gy); for (let t = 1; t <= 8; t++) x.lineTo(xx + 2 + (w - 4) * t / 8, gy + Math.sin(ph + t * 0.9) * am); } x.stroke();
        if (r() < 0.22) { const kx = xx + 10 + r() * (w - 20), ky = y + h * (0.3 + r() * 0.4); x.fillStyle = dk(0.28); x.beginPath(); x.ellipse(kx, ky, 2.2 + h * 0.12, 0.8 + h * 0.05, 0, 0, TAU); x.fill(); x.strokeStyle = dk(0.14); x.lineWidth = 0.5; x.beginPath(); x.ellipse(kx, ky, 5 + h * 0.2, 1.6 + h * 0.08, 0, 0, TAU); x.stroke(); }
        x.fillStyle = lt(0.06); x.fillRect(xx + 1.5, y + 0.8, w - 3, 0.8); x.fillStyle = dk(0.3); x.fillRect(xx - 0.6, y, 1.4, h); x.fillStyle = dk(0.4); x.fillRect(xx + 3, y + h * 0.3, 1, 1); x.fillRect(xx + 3, y + h * 0.7, 1, 1); }
      x.fillStyle = dk(0.42); x.fillRect(0, y + h - 0.9, GTW, 1.4); y += h; }
    { const g = x.createLinearGradient(0, 0, 0, GTH); g.addColorStop(0, lt(0.05)); g.addColorStop(0.5, lt(0)); x.fillStyle = g; x.fillRect(0, 0, GTW, GTH); }
    for (let i = 0; i < 8; i++) { const px = r() * GTW, py = 20 + r() * (GTH - 30), w = 30 + r() * 60; x.fillStyle = dk(0.06); x.beginPath(); x.ellipse(px, py, w, 2 + w * 0.05, 0, 0, TAU); x.fill(); }
    for (let i = 0; i < 60; i++) { x.fillStyle = ca('#d8c8a0', 0.18 + r() * 0.2); x.fillRect(r() * GTW, 4 + r() * GTH, 1.2, 0.8); } }
  else if (id === 'field') { pebbles(30, dk(0.3), 10, GTH); tufts(40, '#4a4a3a', 14); x.strokeStyle = 'rgba(30,26,22,0.6)'; x.lineWidth = 1.4; for (let i = 0; i < 10; i++) { const px = 10 + r() * (GTW - 20), py = 20 + r() * (GTH - 30), an = -0.6 - r() * 0.8; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * 14, py + Math.sin(an) * 14); x.stroke(); } for (let i = 0; i < 8; i++) { x.fillStyle = dk(0.12); x.beginPath(); x.ellipse(r() * GTW, 20 + r() * (GTH - 20), 20 + r() * 30, 4, 0, 0, TAU); x.fill(); } }
  // hạt & loang vật liệu chung (bụi, mòn, ẩm) – mặt đất không bao giờ phẳng màu
  for (let i = 0; i < 40; i++) { const px = r() * GTW, py = 4 + r() * GTH, rw = 10 + r() * 40; for (const dx of px < rw ? [0, GTW] : px > GTW - rw ? [0, -GTW] : [0]) { x.fillStyle = r() < 0.55 ? dk(0.05 + r() * 0.06) : lt(0.03); x.beginPath(); x.ellipse(px + dx, py, rw, rw * 0.22, 0, 0, TAU); x.fill(); } }
  for (let i = 0; i < 1400; i++) { x.fillStyle = r() < 0.55 ? dk(0.1 + r() * 0.12) : lt(0.04 + r() * 0.05); const sz = 0.6 + r() * 1.3; x.fillRect(r() * GTW, 2 + r() * GTH, sz, sz * 0.7); }
  return c;
}

// ---------- ảnh xem trước đấu trường (màn chọn bản đồ ở ui.js): dựng nhỏ từ chính các lớp nền thật, lưu localStorage → lần sau hiện tức thì ----------
// mapThumb(m, cb): có sẵn thì trả về dataURL ngay; chưa có thì trả null, xếp hàng dựng lúc rảnh (mỗi lượt rảnh 1 bản đồ, ~0,1–0,5 s) rồi gọi cb(url)
const THK = 'ch.mth.3.', THQ = [], THW = new Map(); let thBusy = 0;
export function mapThumb(m, cb) {
  try { const u = localStorage.getItem(THK + m.id); if (u) return u; localStorage.removeItem('ch.mth.2.' + m.id); } catch (e) { /* chế độ riêng tư */ }
  if (cb) { if (!THW.has(m.id)) { THW.set(m.id, []); THQ.push(m); } THW.get(m.id).push(cb); thPump(); } return null; }
function thPump() { if (thBusy || !THQ.length) return; thBusy = 1; const idle = window.requestIdleCallback || ((f) => setTimeout(f, 80));
  idle(() => { const m = THQ.shift(); let url = null; try { url = thRender(m); localStorage.setItem(THK + m.id, url); } catch (e) { /* đầy bộ nhớ: vẫn trả ảnh */ }
    const cbs = THW.get(m.id) || []; THW.delete(m.id); thBusy = 0; for (const f of cbs) try { if (url) f(url); } catch (e) { /* */ } thPump(); }, { timeout: 2000 }); }
function thRender(m, w = 384, h = 216) {
  const B = bakeMap(m.id, m, 0.4, 0), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), s = w / 1180, gy = h * 0.86;
  x.fillStyle = B.skyTop; x.fillRect(0, 0, w, h);
  for (const L of B.layers) { const lw = TW * s, lh = (LH - L.y0) * s, top = gy - lh; for (let ox = w / 2 - lw / 2 - lw; ox < w; ox += lw) blitLayer(x, L, ox, top, lw + 1, lh); }
  const g = x.createLinearGradient(0, gy, 0, h); g.addColorStop(0, sh(m.ground, 0.08)); g.addColorStop(1, sh(m.ground, -0.5)); x.fillStyle = g; x.fillRect(0, gy, w, h - gy);
  x.globalAlpha = 0.5; x.drawImage(B.gtile, 0, 0, B.gtile.width, B.gtile.height * 0.4, 0, gy, w, h - gy); x.globalAlpha = 1;
  const v = x.createRadialGradient(w / 2, h * 0.55, h * 0.3, w / 2, h * 0.55, h * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.82); }
