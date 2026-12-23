// Chiến Hồn – thư viện ảnh hiệu ứng điện ảnh (vẽ sẵn một lần bằng nhiễu fbm vào canvas phụ, cache theo màu).
// Mọi hiệu ứng chiêu/va chạm chỉ drawImage các ảnh này (xoay/co giãn) – không gradient, không shadowBlur mỗi khung.
// Nguyên tắc nhìn: khối có thể tích (khói cuộn, lửa có lưỡi, băng có mặt cắt khúc xạ), mép mờ dần thật, cộng sáng có kiềm chế.
import { rgba } from './paint.js';

const TAU = Math.PI * 2;
const C = new Map();
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const cache = (k, fn) => { let v = C.get(k); if (!v) { v = fn(); C.set(k, v); } return v; };
const hex = (h) => { h = String(h || '#ffffff'); if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; const n = parseInt(h.slice(1, 7), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---------- nhiễu giá trị (tuần hoàn để ảnh lặp không nối vết) ----------
function h2(i, j, s) { let n = (i * 374761393 + j * 668265263 + s * 2246822519) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function vn(x, y, s, P) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  // (hiệu năng) không tạo hàm bao mỗi lần gọi: ảnh 128² × 3 tầng gọi vn ~50 nghìn lần → rác GC và khựng lúc chiêu mới xuất hiện lần đầu
  let x0 = xi, x1 = xi + 1, y0 = yi, y1 = yi + 1; if (P) { x0 = ((x0 % P) + P) % P; x1 = ((x1 % P) + P) % P; y0 = ((y0 % P) + P) % P; y1 = ((y1 % P) + P) % P; }
  const a = h2(x0, y0, s), b = h2(x1, y0, s), c = h2(x0, y1, s), d = h2(x1, y1, s), ab = a + (b - a) * u;
  return ab + (c + (d - c) * u - ab) * v; }
function fbm(x, y, s, oct, P) { let a = 0, amp = 0.5, f = 1, n = 0; for (let o = 0; o < oct; o++) { a += vn(x * f, y * f, s + o * 17, P ? P * f : 0) * amp; n += amp; amp *= 0.5; f *= 2; } return a / n; }
// tạo ảnh từ hàm điểm ảnh → [r,g,b,a] (0..255)
function paintPx(w, h, fn) { const c = mk(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, o = [0, 0, 0, 0];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { fn(i, j, o); const k = (j * w + i) * 4; d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = o[3]; }
  x.putImageData(im, 0, 0); return c; }

// (perf đợt 20) ảnh "hình dạng × màu": độ phủ a và độ ngả trắng wh không phụ thuộc màu → tính 1 lần (Float32), mỗi màu mới chỉ còn
// một vòng trộn rẻ (trước: mỗi màu mới chạy lại exp/pow cho 9 nghìn điểm ảnh → khựng 5–20 ms giữa trận khi màu đòn đánh mới xuất hiện)
const SHP = new Map();
function tintPx(sk, w, h, field, col) { let F = SHP.get(sk); if (!F) { const A = new Float32Array(w * h), Wh = new Float32Array(w * h), o = [0, 0];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { field(i, j, o); A[j * w + i] = o[0]; Wh[j * w + i] = o[1]; } SHP.set(sk, F = { A, Wh }); }
  const [r, g, b] = hex(col), A = F.A, Wh = F.Wh; return paintPx(w, h, (i, j, o) => { const k = j * w + i, wh = Wh[k]; o[0] = r + (255 - r) * wh; o[1] = g + (255 - g) * wh; o[2] = b + (255 - b) * wh; o[3] = A[k] * 255; }); }
// ---------- quầng sáng mềm (Gauss): lõi không cháy trắng, đuôi dài mờ ----------
export const bloomS = (col) => cache('bl' + col, () => { const c = mk(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32), [r, gg, b] = hex(col);
  for (let i = 0; i <= 12; i++) { const t = i / 12, a = 0.78 * Math.exp(-t * t * 9) + 0.22 * Math.exp(-t * t * 2.6) * (1 - t); g.addColorStop(t, 'rgba(' + r + ',' + gg + ',' + b + ',' + (t >= 1 ? 0 : a).toFixed(3) + ')'); }
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; });

// ---------- khói / bụi có thể tích: mặt nạ fbm + đổ bóng trong (sáng trên, tối dưới) ----------
const SMK = [];
function smokeMask(v) { if (SMK[v]) return SMK[v]; const N = 96, A = new Float32Array(N * N), L = new Float32Array(N * N), s = 31 + v * 101;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u0 = i / N * 2 - 1, w0 = j / N * 2 - 1, du = fbm(i / N * 1.6 + v * 3, j / N * 1.6, s + 9, 3) - 0.5, dw = fbm(i / N * 1.6, j / N * 1.6 + v * 3, s + 19, 3) - 0.5, u = u0 + du * 0.7, w = w0 + dw * 0.7;
    const r = Math.hypot(u * 1.05, w), n = fbm(i / N * 3.2 + v * 7, j / N * 3.2, s, 5), n2 = fbm(i / N * 6 + 3, j / N * 6 + v, s + 5, 3);
    const edge = 1 - sst(0.15 + n * 0.5, 0.95, r), a = Math.max(0, Math.min(1, edge * (0.35 + n * 1.25) - 0.1)) * (1 - sst(0.85, 1, Math.hypot(u0, w0))); A[j * N + i] = a * a * (3 - 2 * a);
    L[j * N + i] = Math.max(0, Math.min(1, 0.62 - w * 0.3 + (n2 - 0.5) * 0.7 + (n - 0.5) * 0.4)); }
  return (SMK[v] = { A, L, N }); }
// col: màu khói; v: biến thể 0..3. Phần sáng ngả về màu nhạt hơn, phần tối về màu sậm (khối cuộn)
// (perf) gọi theo từng hạt khói mỗi khung: tra mảng theo màu thay vì dựng chuỗi khoá + closure mỗi lần (đỡ ~200 KB/s rác)
// (đợt 30) màu khói pha trộn liên tục (#e8f4ee, #e8efe8, #e2ebe4…) → mỗi sắc gần giống lại vẽ một bộ ảnh mới giữa trận (vòng lặp từng điểm ảnh = khựng).
// Lượng tử hoá kênh màu theo bậc 16: mắt không phân biệt được, bộ đệm dùng chung
const SMQ = new Map(), q16 = (x) => Math.min(255, Math.round(x / 16) * 16);
const smQ = (col) => { let q = SMQ.get(col); if (q) return q; const [r, g, b] = hex(col); q = '#' + ((1 << 24) | (q16(r) << 16) | (q16(g) << 8) | q16(b)).toString(16).slice(1); if (SMQ.size > 2000) SMQ.clear(); SMQ.set(col, q); return q; };
const SMC = new Map(); export const smokeS = (col, v) => { let a = SMC.get(col); if (!a) { if (SMC.size > 3000) SMC.clear(); const qc = smQ(col); a = SMC.get(qc); if (!a) SMC.set(qc, a = []); SMC.set(col, a); } const i = v & 3; return a[i] || (a[i] = smokeS0(smQ(col), i)); };
const smokeS0 = (col, v) => cache('sm' + col + (v & 3), () => { const M = smokeMask(v & 3), [r, g, b] = hex(col), N = M.N;
  return paintPx(N, N, (i, j, o) => { const k = j * N + i, l = M.L[k], f = 0.55 + l * 0.75, hi = Math.max(0, l - 0.7) * 0.5; o[0] = Math.min(255, r * f + 255 * hi * 0.3); o[1] = Math.min(255, g * f + 255 * hi * 0.3); o[2] = Math.min(255, b * f + 255 * hi * 0.3); o[3] = M.A[k] * 255; }); });

// ---------- lửa: hình lưỡi uốn theo nhiễu (domain warp), dải nhiệt lõi trắng-vàng → cam → đỏ sẫm → trong suốt ----------
// neo chân ở (0.5, 0.78) giống ảnh cũ; ngọn chỉ lên trên
let FV = 0, CV = 0, TF = 0;
export function vfxFrame(t) { FV = 0; CV = 0; TF = (t * 13) | 0; }
function flameTex(c0, c1, v) { const W = 48, H = 96, yb = H * 0.78, s = 7 + v * 53, [r0, g0, b0] = hex(c0), [r1, g1, b1] = hex(c1), dk = [r1 * 0.62, g1 * 0.36, b1 * 0.28];
  return paintPx(W, H, (i, j, o) => { const u = (i + 0.5) / W * 2 - 1, y = (yb - j) / yb; // y: 0 ở chân, 1 ở ngọn
    const wx = (fbm(u * 1.4 + v * 3, y * 2.2 - v, s, 4) - 0.5), sway = wx * 1.25 * Math.max(0, y) + Math.sin(y * 4.2 + v * 1.7) * 0.14 * y;
    let d; if (y >= 0) { const wdt = 0.8 * Math.pow(Math.max(0, 1 - y), 0.85) * (0.7 + 0.6 * fbm(y * 3 + v, u * 0.5, s + 11, 3)) + 0.02; d = Math.abs(u - sway) / wdt; } else d = Math.hypot(u / 0.8, y / 0.32);
    const n = fbm(u * 3 + v * 5, y * 6 - v * 2, s + 3, 4), body = (1 - d) * (y >= 0 ? 1 - Math.pow(y, 1.4) * 0.7 : 1) + (n - 0.5) * (0.45 + Math.max(0, y) * 0.6);
    const t = sst(0.0, 0.85, body), a = sst(0.02, 0.32, body) * (y > 0.82 ? Math.max(0, 1 - (y - 0.82) / 0.18) : 1);
    const k1 = sst(0.05, 0.5, t), k2 = sst(0.48, 0.95, t);
    o[0] = mix(mix(dk[0], r1, k1), r0, k2); o[1] = mix(mix(dk[1], g1, k1), g0, k2); o[2] = mix(mix(dk[2], b1, k1), b0, k2); o[3] = Math.max(0, Math.min(1, a)) * 255; }); }
export const flameS = (c0, c1) => { const v = (FV++ + TF) & 3; return cache('fl' + c0 + c1 + v, () => flameTex(c0, c1, v)); };
// đốm lửa (hạt): khối nhiễu nhỏ theo nhiệt độ 0 nóng .. 2 nguội
export const fireBallS = (k, v) => cache('fb' + k + (v & 3), () => { const N = 48, s = 91 + (v & 3) * 13, P = [['#fff2cc', '#ffb24a'], ['#ffb04a', '#e0561c'], ['#e0561c', '#5a1808']][k], [r0, g0, b0] = hex(P[0]), [r1, g1, b1] = hex(P[1]);
  return paintPx(N, N, (i, j, o) => { const u = i / N * 2 - 1, w = j / N * 2 - 1, r = Math.hypot(u, w * 1.1), n = fbm(i / N * 3 + v, j / N * 3, s, 4), b = (1 - r) * 1.3 + (n - 0.5) * 0.9, t = sst(0.1, 0.9, b), a = sst(0.0, 0.45, b);
    o[0] = mix(r1, r0, t); o[1] = mix(g1, g0, t); o[2] = mix(b1, b0, t); o[3] = a * (k === 2 ? 0.8 : 1) * 255; }); });

// ---------- băng: tinh thể nhiều mặt cắt, khúc xạ bên trong, mép sáng mảnh, chân phủ sương giá ----------
// 48x128, mũi ở (24, 0), chân ở y=128 (tỉ lệ như ảnh cũ 24x64)
function crystTex(c, dk, v) { const W = 48, H = 128, cv = mk(W, H), x = cv.getContext('2d'), R = (() => { let a = 977 + v * 7919; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  const tipX = 24 + (R() - 0.5) * 6, sh = 18 + R() * 16, lw = 4 + R() * 3, rw = 44 - R() * 3, mx = tipX + (R() - 0.5) * 6;
  const L = [[tipX, 1], [lw + 3 + R() * 3, sh + 4], [lw + R() * 3, sh + 30 + R() * 30], [lw, H], [rw, H], [rw - R() * 3, sh + 24 + R() * 36], [rw - 2 - R() * 3, sh], [tipX, 1]];
  const path = () => { x.beginPath(); x.moveTo(L[0][0], L[0][1]); for (let i = 1; i < L.length; i++) x.lineTo(L[i][0], L[i][1]); x.closePath(); };
  // thân: sâu dần về chân (màu sậm), trong mờ ở giữa
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, rgba(c, 0.94)); g.addColorStop(0.35, rgba(c, 0.8)); g.addColorStop(0.8, rgba(dk, 0.82)); g.addColorStop(1, rgba(dk, 0.92)); x.fillStyle = g; path(); x.fill();
  x.save(); path(); x.clip();
  // mặt trái (đón sáng) và mặt phải (bóng)
  g = x.createLinearGradient(lw, 0, mx, 0); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0.08)'); x.fillStyle = g; x.beginPath(); x.moveTo(tipX, 0); x.lineTo(lw, sh + 4); x.lineTo(lw, H); x.lineTo(mx, H); x.lineTo(mx + 1, sh + 8); x.closePath(); x.fill();
  g = x.createLinearGradient(mx, 0, rw, 0); g.addColorStop(0, rgba(dk, 0.05)); g.addColorStop(1, rgba(dk, 0.55)); x.fillStyle = g; x.beginPath(); x.moveTo(tipX, 0); x.lineTo(mx + 1, sh + 8); x.lineTo(mx, H); x.lineTo(rw + 2, H); x.lineTo(rw, sh); x.closePath(); x.fill();
  // dải khúc xạ chéo + vân nứt bên trong
  for (let k = 0; k < 3; k++) { const y0 = sh + R() * (H - sh), a = 0.06 + R() * 0.1; x.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')'; x.beginPath(); x.moveTo(0, y0); x.lineTo(W, y0 - 14 - R() * 12); x.lineTo(W, y0 - 8 - R() * 8); x.lineTo(0, y0 + 5 + R() * 4); x.fill(); }
  x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 0.7; for (let k = 0; k < 4; k++) { let px = lw + R() * (rw - lw), py = sh + R() * (H - sh); x.beginPath(); x.moveTo(px, py); for (let s2 = 0; s2 < 3; s2++) { px += (R() - 0.5) * 12; py += -4 - R() * 12; x.lineTo(px, py); } x.stroke(); }
  x.strokeStyle = rgba(dk, 0.5); x.lineWidth = 0.8; x.beginPath(); x.moveTo(mx + 1, sh + 8); x.lineTo(mx, H); x.stroke();
  // sương giá ở chân
  const im = x.getImageData(0, 0, W, H), d = im.data; for (let j = (H * 0.72) | 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; if (!d[k + 3]) continue; const f = sst(0.72, 1, j / H) * fbm(i / 6, j / 6, 13 + v, 3); d[k] = mix(d[k], 240, f); d[k + 1] = mix(d[k + 1], 248, f); d[k + 2] = mix(d[k + 2], 255, f); }
  x.putImageData(im, 0, 0); x.restore();
  // mép sáng mảnh: cạnh trái + sống giữa
  x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 1; x.beginPath(); x.moveTo(lw, H * 0.85); x.lineTo(lw + 2, sh + 4); x.lineTo(tipX, 1.5); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,0.6)'; x.beginPath(); x.moveTo(tipX, 2); x.lineTo(mx + 1, sh + 8); x.lineTo(mx, H * 0.6); x.stroke();
  x.strokeStyle = rgba(dk, 0.6); x.beginPath(); x.moveTo(tipX, 1); x.lineTo(rw, sh); x.lineTo(rw, H); x.stroke();
  return cv; }
export const crystS = (c, dk) => { const v = (CV++) % 3; return cache('cr' + c + dk + v, () => crystTex(c, dk, v)); };

// ---------- đá: khối gồ ghề có vân nhiễu, sáng góc trên trái, viền sậm mảnh (không phải viền đen dày) ----------
// (hiệu năng) trường sáng fbm của từng dạng đá tính một lần, màu mới chỉ nhân lại
const RKL = [];
export const rockS = (v, c) => cache('rk' + v + c, () => { const N = 64, R = (() => { let a = v * 977 + 5; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })(), P = [];
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + R() * 0.4, rr = 20 + R() * 9; P.push(32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr * 0.88); }
  const cv = mk(N, N), x = cv.getContext('2d'); x.fillStyle = c; x.beginPath(); for (let i = 0; i < P.length; i += 2) x.lineTo(P[i], P[i + 1]); x.closePath(); x.fill();
  // mặt vát: mỗi điểm thuộc mặt của hạt Voronoi gần nhất, mặt có pháp tuyến riêng (sáng trên-trái) → khối đá có góc cạnh, khe giữa các mặt tối
  const im = x.getImageData(0, 0, N, N), d = im.data; let LT = RKL[v]; if (!LT) { LT = RKL[v] = new Float32Array(N * N); const S = []; for (let k = 0; k < 9; k++) { const a = R() * TAU, rr = 6 + R() * 22; S.push(32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr, (R() - 0.5) * 1.6, (R() - 0.5) * 1.6); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let b1 = 1e9, b2 = 1e9, bk = 0; for (let k = 0; k < S.length; k += 4) { const dd = (i - S[k]) ** 2 + (j - S[k + 1]) ** 2; if (dd < b1) { b2 = b1; b1 = dd; bk = k; } else if (dd < b2) b2 = dd; }
      const sph = 1 - ((i - 32) * 0.55 + (j - 32) * 0.8) / 48, fc = 1 - S[bk + 2] * 0.16 - S[bk + 3] * 0.2, n = fbm(i / 6 + v * 3, j / 6, 77 + v, 3), edge = Math.sqrt(b2) - Math.sqrt(b1);
      LT[j * N + i] = Math.max(0.2, Math.min(1.35, sph * fc * (edge < 1.2 ? 0.62 : 1) * 0.92 + (n - 0.5) * 0.5)); } }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4; if (!d[k + 3]) continue; const lit = LT[j * N + i]; d[k] = Math.min(255, d[k] * lit); d[k + 1] = Math.min(255, d[k + 1] * lit); d[k + 2] = Math.min(255, d[k + 2] * lit); }
  x.putImageData(im, 0, 0);
  x.globalCompositeOperation = 'source-atop'; x.strokeStyle = 'rgba(18,10,6,0.5)'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(P[4], P[5]); x.lineTo(P[4] * 0.6 + 13, P[5] * 0.6 + 14 + R() * 4); x.lineTo(P[6] * 0.5 + 18, P[7] * 0.5 + 19); x.stroke();
  const g = x.createLinearGradient(14, 12, 50, 54); g.addColorStop(0, 'rgba(255,244,220,0.14)'); g.addColorStop(0.45, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,6,4,0.6)'); x.fillStyle = g; x.fillRect(0, 0, N, N);
  x.globalCompositeOperation = 'source-over'; x.strokeStyle = 'rgba(18,12,10,0.5)'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i < P.length; i += 2) x.lineTo(P[i], P[i + 1]); x.closePath(); x.stroke(); return cv; });
// cột đá trồi lên (Thổ): khối thuôn gồ ghề, vân lớp, chân phủ đất vụn. Neo chân giữa (0.5, 1)
export const spireS = (c, v) => cache('sp' + c + v, () => { const W = 64, H = 160, R = (() => { let a = 4111 + v * 331; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })(), cv = mk(W, H), x = cv.getContext('2d');
  const Lp = [], Rp = []; for (let k = 0; k <= 8; k++) { const t = k / 8, w = (1 - Math.pow(t, 1.3)) * 28 + 2; Lp.push(32 - w + (R() - 0.5) * 6 + t * (v - 1) * 6, H - t * (H - 4)); Rp.push(32 + w + (R() - 0.5) * 6 + t * (v - 1) * 6, H - t * (H - 4)); }
  x.fillStyle = c; x.beginPath(); x.moveTo(Lp[0], Lp[1]); for (let k = 0; k < Lp.length; k += 2) x.lineTo(Lp[k], Lp[k + 1]); for (let k = Rp.length - 2; k >= 0; k -= 2) x.lineTo(Rp[k], Rp[k + 1]); x.closePath(); x.fill();
  const im = x.getImageData(0, 0, W, H), d = im.data; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; if (!d[k + 3]) continue; const n = fbm(i / 10 + v, j / 7, 55 + v, 4), strata = Math.sin(j / 9 + n * 4) * 0.06, lit = 1.15 - (i / W) * 0.55 + (n - 0.5) * 0.5 + strata - sst(0.85, 1, j / H) * 0.25; d[k] *= lit; d[k + 1] *= lit; d[k + 2] *= lit; }
  x.putImageData(im, 0, 0); x.strokeStyle = 'rgba(18,12,10,0.5)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(Lp[0], Lp[1]); for (let k = 0; k < Lp.length; k += 2) x.lineTo(Lp[k], Lp[k + 1]); for (let k = Rp.length - 2; k >= 0; k -= 2) x.lineTo(Rp[k], Rp[k + 1]); x.stroke();
  x.strokeStyle = 'rgba(255,236,200,0.3)'; x.beginPath(); for (let k = 2; k < Lp.length - 2; k += 2) x.lineTo(Lp[k] + 3, Lp[k + 1]); x.stroke(); return cv; });

// tường đất (Thổ Tường): phiến đá-đất nén dựng đứng, mép sứt, đỉnh vỡ lởm chởm, vân lớp trầm tích ngang, sáng trái tối phải,
// chân sậm ẩm đất. Neo chân giữa (0.5, 1). 64x220
export const slabS = (c, v) => cache('sl' + c + v, () => { const W = 64, H = 220, R = (() => { let a = 7331 + v * 977; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })(), cv = mk(W, H), x = cv.getContext('2d');
  const P = []; const n = 11; for (let k = 0; k <= n; k++) P.push([6 + (R() - 0.5) * 4 + (k / n) * 2, H - k / n * (H - 26)]);
  const top = [[8, 30], [13, 20 + R() * 6], [21, 24], [28, 14 + R() * 6], [36, 18 + R() * 4], [44, 12 + R() * 8], [51, 22], [58, 28]]; const Q = []; for (let k = n; k >= 0; k--) Q.push([58 + (R() - 0.5) * 4 - (k / n) * 2, H - k / n * (H - 26)]);
  x.fillStyle = c; x.beginPath(); x.moveTo(2, H); for (const p of P) x.lineTo(p[0], p[1]); for (const p of top) x.lineTo(p[0], p[1]); for (const p of Q) x.lineTo(p[0], p[1]); x.lineTo(62, H); x.closePath(); x.fill();
  const im = x.getImageData(0, 0, W, H), d = im.data; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; if (!d[k + 3]) continue;
    const nn = fbm(i / 9 + v * 5, j / 6, 91 + v, 4), st = Math.sin(j / 7 + nn * 5) * 0.07 + (fbm(i / 30, j / 3.5, 17 + v, 2) - 0.5) * 0.22, side = 1.08 - (i / W) * 0.55, base = 1 - sst(0.8, 1, j / H) * 0.45, lit = (side + (nn - 0.5) * 0.55 + st) * base;
    d[k] = Math.min(255, d[k] * lit); d[k + 1] = Math.min(255, d[k + 1] * lit); d[k + 2] = Math.min(255, d[k + 2] * lit * 0.96); }
  x.putImageData(im, 0, 0);
  x.globalCompositeOperation = 'source-atop'; x.strokeStyle = 'rgba(16,10,6,0.45)'; x.lineWidth = 1; for (let k = 0; k < 6; k++) { let px = 10 + R() * 44, py = 30 + R() * (H - 50); x.beginPath(); x.moveTo(px, py); for (let s2 = 0; s2 < 4; s2++) { px += (R() - 0.5) * 14; py += 5 + R() * 12; x.lineTo(px, py); } x.stroke(); }
  x.strokeStyle = 'rgba(255,236,206,0.22)'; x.lineWidth = 1.2; x.beginPath(); for (const p of P) x.lineTo(p[0] + 2, p[1]); x.stroke(); x.beginPath(); for (const p of top) x.lineTo(p[0], p[1] + 1.5); x.stroke();
  x.globalCompositeOperation = 'source-over'; x.strokeStyle = 'rgba(14,10,8,0.55)'; x.lineWidth = 1.2; x.beginPath(); for (const p of top) x.lineTo(p[0], p[1]); for (const p of Q) x.lineTo(p[0], p[1]); x.stroke(); return cv; });

// ---------- kiếm hồn (Vạn Kiếm): lưỡi thẳng hai lưỡi có rãnh máu, chắn kiếm nhỏ, chuôi quấn; thép lạnh trong mờ, mép sáng mảnh. Mũi ở dưới (16, 156) ----------
export const ghostBladeS = (col) => cache('gb' + col, () => { const W = 32, H = 160, cv = mk(W, H), x = cv.getContext('2d'), [r, g, b] = hex(col);
  // chuôi + chắn
  x.fillStyle = '#2a2430'; x.fillRect(13.5, 2, 5, 26); x.fillStyle = 'rgba(200,190,170,0.5)'; for (let k = 0; k < 6; k++) x.fillRect(13.5, 4 + k * 4, 5, 1);
  x.fillStyle = '#8a8478'; x.beginPath(); x.ellipse(16, 3, 3.4, 2.6, 0, 0, TAU); x.fill();
  const gg = x.createLinearGradient(0, 28, 0, 34); gg.addColorStop(0, '#c8c0b0'); gg.addColorStop(1, '#5a5650'); x.fillStyle = gg; x.beginPath(); x.moveTo(3, 30); x.lineTo(29, 30); x.lineTo(27, 34); x.lineTo(5, 34); x.closePath(); x.fill();
  // lưỡi
  const bl = x.createLinearGradient(10, 0, 22, 0); bl.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',0.95)'); bl.addColorStop(0.45, 'rgba(255,255,255,0.98)'); bl.addColorStop(0.55, 'rgba(' + ((r * 0.6) | 0) + ',' + ((g * 0.62) | 0) + ',' + ((b * 0.7) | 0) + ',0.95)'); bl.addColorStop(1, 'rgba(' + ((r * 0.45) | 0) + ',' + ((g * 0.48) | 0) + ',' + ((b * 0.55) | 0) + ',0.95)');
  x.fillStyle = bl; x.beginPath(); x.moveTo(11, 34); x.lineTo(21, 34); x.lineTo(20.5, 132); x.lineTo(16, 157); x.lineTo(11.5, 132); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(40,44,56,0.55)'; x.lineWidth = 1; x.beginPath(); x.moveTo(16, 38); x.lineTo(16, 118); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(11.2, 35); x.lineTo(11.7, 132); x.lineTo(16, 156); x.stroke();
  x.strokeStyle = 'rgba(20,20,28,0.6)'; x.beginPath(); x.moveTo(20.8, 35); x.lineTo(20.3, 132); x.lineTo(16, 156); x.stroke(); return cv; });

// ---------- vệt thon mềm (đầu sáng bên phải), mặt cắt Gauss ----------
export const streakS = (col) => cache('st' + col, () => tintPx('st', 128, 16, (i, j, o) => { const u = i / 127, w = (j + 0.5) / 16 * 2 - 1, al = Math.pow(u, 1.8) * Math.min(1, (1 - u) * 14 + 0.2), a = al * Math.exp(-w * w * 7), core = Math.exp(-w * w * 40) * Math.pow(u, 3) * 0.6;
  o[0] = Math.min(1, a); o[1] = core; }, col));
// mặt cắt dải chưởng (theo trục y): Gauss, lõi ngả trắng có chừng mực
export const beamS = (col) => cache('bm' + col, () => { const [r, g, b] = hex(col); return paintPx(4, 64, (i, j, o) => { const w = (j + 0.5) / 64 * 2 - 1, a = 0.85 * Math.exp(-w * w * 5.5), core = Math.exp(-w * w * 26) * 0.7;
  o[0] = mix(r, 255, core); o[1] = mix(g, 255, core); o[2] = mix(b, 255, core); o[3] = Math.min(1, a + core * 0.2) * 255; }); });
// vòng sóng xung kích: vành Gauss mỏng, mật độ lổn nhổn theo góc (không phải nét tròn đều)
// (hiệu năng) mặt nạ alpha (fbm 5 tầng, ~15–30 ms) vẽ MỘT lần rồi nhuộm màu bằng source-in (~0,1 ms) → màu đòn mới giữa trận không còn khựng
let RGM = null;
export const ringS = (col) => cache('rg' + col, () => { const [r, g, b] = hex(col), N = 128; if (!RGM) RGM = paintPx(N, N, (i, j, o) => { const u = i / N * 2 - 1, w = j / N * 2 - 1, rr = Math.hypot(u, w), an = Math.atan2(w, u), n = fbm((an / TAU + 0.5) * 12, rr * 3, 5, 3, 12);
  const a = (Math.exp(-Math.pow((rr - 0.82) / 0.07, 2)) * 0.9 + Math.exp(-Math.pow((rr - 0.72) / 0.2, 2)) * 0.18) * (0.35 + n * 0.95) * (rr > 1 ? 0 : 1); o[0] = 255; o[1] = 255; o[2] = 255; o[3] = Math.min(1, a) * 255; });
  const c = mk(N, N), x = c.getContext('2d'); x.drawImage(RGM, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')'; x.fillRect(0, 0, N, N); return c; });
// giọt/bọt chất lỏng nhỏ có điểm loá
export const bubS = (col) => cache('bb' + col, () => { const [r, g, b] = hex(col); return paintPx(32, 32, (i, j, o) => { const u = i / 32 * 2 - 1, w = j / 32 * 2 - 1, rr = Math.hypot(u, w), rim = Math.exp(-Math.pow((rr - 0.7) / 0.12, 2)), hl = Math.exp(-(Math.pow(u + 0.3, 2) + Math.pow(w + 0.35, 2)) * 40);
  o[0] = mix(r, 255, hl); o[1] = mix(g, 255, hl); o[2] = mix(b, 255, hl); o[3] = Math.min(1, (rr < 0.8 ? 0.18 : 0) + rim * 0.75 + hl) * (rr > 0.92 ? 0 : 1) * 255; }); });
// bụi/hạt đất bay mịn (một chấm nhoè mềm, nhiều hạt nhỏ)
export const grainS = (col) => cache('gr' + col, () => { const [r, g, b] = hex(col); return paintPx(48, 48, (i, j, o) => { const u = i / 48 * 2 - 1, w = j / 48 * 2 - 1, rr = Math.hypot(u, w), n = h2(i, j, 3), m = n > 0.86 ? 1 : 0, a = (1 - sst(0.3, 1, rr)) * (m * 0.9 + 0.12);
  o[0] = r; o[1] = g; o[2] = b; o[3] = a * 255; }); });

// ---------- tia chớp phân nhánh (dịch điểm giữa) – mảnh, lõi trắng 1px, quầng hẹp ----------
const BP = [];
function seg(r, x0, y0, x1, y1, d, amp, out, br) { if (d === 0) { out.push(x0, y0, x1, y1); return; } const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, o = (r() - 0.5) * amp;
  const px = mx + nx * o, py = my + ny * o; seg(r, x0, y0, px, py, d - 1, amp * 0.55, out, br); seg(r, px, py, x1, y1, d - 1, amp * 0.55, out, br);
  if (br && d >= 2 && r() < 0.42) { const a = Math.atan2(y1 - y0, x1 - x0) + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.7), l2 = L * (0.25 + r() * 0.35); seg(r, px, py, px + Math.cos(a) * l2, py + Math.sin(a) * l2, d - 2, amp * 0.4, br, null); } }
// vẽ ngay (ctx đang ở chế độ cộng sáng). w: độ dày lõi; col: quầng; r: hàm ngẫu nhiên có hạt giống
export function boltDraw(ctx, r, x0, y0, x1, y1, w, col, a, depth) { const M = BP, B = vfxB; M.length = 0; B.length = 0; const L = Math.hypot(x1 - x0, y1 - y0);
  seg(r, x0, y0, x1, y1, depth || 6, L * 0.28, M, B); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const line = (A) => { ctx.beginPath(); for (let i = 0; i < A.length; i += 4) { ctx.moveTo(A[i], A[i + 1]); ctx.lineTo(A[i + 2], A[i + 3]); } };
  line(M); ctx.globalAlpha = a * 0.16; ctx.strokeStyle = col; ctx.lineWidth = w * 7; ctx.stroke(); ctx.globalAlpha = a * 0.42; ctx.lineWidth = w * 2.6; ctx.stroke(); ctx.globalAlpha = a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w; ctx.stroke();
  if (B.length) { line(B); ctx.globalAlpha = a * 0.3; ctx.strokeStyle = col; ctx.lineWidth = w * 2.2; ctx.stroke(); ctx.globalAlpha = a * 0.75; ctx.strokeStyle = '#f4f8ff'; ctx.lineWidth = Math.max(0.6, w * 0.55); ctx.stroke(); }
  ctx.globalAlpha = 1; }
const vfxB = [];

// ---------- màu chữ trầm: kéo mọi màu chữ nổi về ngà / than hồng (không vàng chanh, không hồng kẹo) ----------
const TONE = new Map();
export function toneC(c) { let v = TONE.get(c); if (v) return v; const [r, g, b] = hex(c), mx = Math.max(r, g, b), mn = Math.min(r, g, b), warm = r >= b;
  const base = warm ? (r > 200 && g > 170 ? [236, 224, 200] : [222, 150, 108]) : [200, 214, 226], k = 0.72; v = 'rgb(' + Math.round(mix(r, base[0], k)) + ',' + Math.round(mix(g, base[1], k)) + ',' + Math.round(mix(b, base[2], k)) + ')'; if (mx - mn < 30) v = 'rgb(236,228,212)'; TONE.set(c, v); return v; }

// vẽ sẵn các ảnh nặng (gọi khi nạp bản đồ) để trận không khựng lần đầu dùng
export function vfxWarm(dust) { for (let v = 0; v < 4; v++) { smokeS('#3a3034', v); smokeS(dust, v); smokeS('#c8c0c8', v); } for (let k = 0; k < 3; k++) for (let v = 0; v < 4; v++) fireBallS(k, v); bloomS('#ffe6b8'); bloomS('#ffc070'); ringS('#fff4dc'); }
// ảnh của các chiêu đang mang (gọi đầu trận): tường đất, kiếm hồn, hào quang vàng – vẽ sẵn để lần dùng đầu không khựng
// (perf đợt 20) lúc rảnh ở menu: dựng trước các mặt nạ nhiễu dùng chung (khói 4 biến thể, vành sóng, sao loé, vệt, đốm lửa) – mỗi lần
// rảnh một món → trận đầu tiên không còn khựng 20–60 ms khi cú đánh/khói đầu tiên xuất hiện
export function vfxIdle() { const R = window.requestIdleCallback; if (!R) return; const J = [() => ringS('#fff4dc'), () => starS('#ffe8c0'), () => streakS('#fff4e0'), () => bloomS('#ffe6b8')];
  for (let v = 0; v < 4; v++) J.push(() => smokeS('#3a3034', v)); for (let k = 0; k < 3; k++) for (let v = 0; v < 4; v++) J.push(() => fireBallS(k, v));
  const step = (d) => { let n = 0; while (J.length && (!n++ || d.timeRemaining() > 8)) { try { J.shift()(); } catch (e) { /* bỏ qua */ } } if (J.length) R(step, { timeout: 1500 }); }; R(step, { timeout: 1500 }); }
export function vfxWarmSk(ids) { for (const id of ids || []) { const b = String(id).replace(/_max$/, ''); if (b === 'wall') for (let v = 0; v < 2; v++) slabS('#8a6a44', v); if (b === 'blades') { ghostBladeS('#dfe6f2'); streakS('#cfe0ff'); } if (b === 'gold') { bloomS('#e0a45c'); streakS('#e8a440'); streakS('#fff0d0'); bloomS('#e8a848'); } } }

// ==================== Dải chưởng có cấu trúc (đợt 11) ====================
// Thay "thanh sáng trắng phẳng" bằng cột năng lượng nhiều lớp: vỏ rối (dòng chảy kéo dài theo trục, mép xơ), sợi plasma xoắn
// (nhiễu gợn – ridged), lõi hẹp, và dải méo khí nóng (gợn sáng/tối rất nhạt ở trên/dưới luồng). Tất cả lặp liền theo trục x
// để cuộn bằng drawImage – không gradient/không shadowBlur mỗi khung.
const BW = 256, BH = 64;
// vỏ rối: luồng xơ kéo dài, sáng dần vào trong; v: biến thể
const turbD = (col, v) => ({ key: 'bt' + col + (v & 1), w: BW, h: BH, mk: () => { const [r, g, b] = hex(col), s = 211 + (v & 1) * 37;
  return (i, j, o) => { const u = i / BW, y = (j + 0.5) / BH * 2 - 1, wx = fbm(u * 4, y * 1.2 + 3, s + 5, 3, 4) - 0.5;
    const yy = y + (fbm(u * 8 + wx, y * 2 + 7, s + 9, 3, 8) - 0.5) * 0.55, n = fbm(u * 4 + wx * 1.6, yy * 2.4 + 11, s, 4, 4), env = Math.exp(-yy * yy * 3.2);
    const a = Math.max(0, Math.min(1, env * (n * 1.9 - 0.42))) * (1 - sst(0.6, 0.97, Math.abs(y))), hot = Math.max(0, Math.min(1, (n - 0.5) * 2.2)) * Math.exp(-yy * yy * 9);
    o[0] = mix(r, 255, hot * 0.6); o[1] = mix(g, 255, hot * 0.6); o[2] = mix(b, 255, hot * 0.6); o[3] = a * 255; }; } });
export const beamTurbS = (col, v) => C.get('bt' + col + (v & 1)) || getTex(turbD(col, v));
// sợi plasma: vài đường sáng mảnh uốn lượn (nhiễu gợn), tập trung gần trục
const filD = (col, v) => ({ key: 'bf' + col + (v & 1), w: BW, h: BH, mk: () => { const [r, g, b] = hex(col), s = 401 + (v & 1) * 53;
  return (i, j, o) => { const u = i / BW, y = (j + 0.5) / BH * 2 - 1, n = fbm(u * 3, y * 1.4 + 5, s, 4, 3), rd = 1 - Math.abs(n * 2 - 1), st = Math.pow(rd, 10) * Math.exp(-y * y * 4.5);
    const n2 = fbm(u * 6 + 2, y * 3 + 1, s + 21, 3, 6), st2 = Math.pow(1 - Math.abs(n2 * 2 - 1), 14) * Math.exp(-y * y * 2.5) * 0.6, a = Math.min(1, st * 1.4 + st2) * (1 - sst(0.6, 0.97, Math.abs(y)));
    o[0] = mix(r, 255, Math.min(1, st * 1.2)); o[1] = mix(g, 255, Math.min(1, st * 1.2)); o[2] = mix(b, 255, Math.min(1, st * 1.2)); o[3] = a * 255; }; } });
export const beamFilS = (col, v) => C.get('bf' + col + (v & 1)) || getTex(filD(col, v));
// méo khí nóng: gợn ngang lượn sóng, nửa sáng nửa tối, rất nhạt (vẽ chồng thường, ở mép trên/dưới luồng)
const ripD = { key: 'rp', w: BW, h: 32, mk: () => (i, j, o) => { const u = i / BW, y = (j + 0.5) / 32, n = fbm(u * 4, y * 2 + 3, 77, 3, 4), s = Math.sin((y * 2.5 + n * 2.2 + Math.sin(u * TAU * 3) * 0.2) * Math.PI);
  const env = Math.pow(Math.sin(y * Math.PI), 2), a = Math.pow(Math.abs(s), 1.4) * env * 0.3, lit = s > 0; o[0] = lit ? 255 : 60; o[1] = lit ? 250 : 56; o[2] = lit ? 240 : 64; o[3] = a * 255; } };
export const rippleS = () => C.get('rp') || getTex(ripD);
// đầu luồng thon: cùng mặt cắt Gauss nhưng nở dần từ miệng chưởng (tránh mép đứng cắt ngang)
export const beamCapS = (col, k) => cache('bc' + col + k, () => { const [r, g, b] = hex(col); return paintPx(64, 64, (i, j, o) => { const u = (i + 0.5) / 64, w = (j + 0.5) / 64 * 2 - 1, f = 0.22 + 0.78 * sst(0, 0.9, u), ww = w / f, a = 0.85 * Math.exp(-ww * ww * k) * sst(0, 0.55, u), core = Math.exp(-ww * ww * k * 4.7) * 0.7 * sst(0, 0.4, u);
  o[0] = mix(r, 255, core); o[1] = mix(g, 255, core); o[2] = mix(b, 255, core); o[3] = Math.min(1, a + core * 0.2) * 255; }); });
// vệt cháy sém trên đất: dải than loang lổ (mép xơ), giữa sậm; neo giữa
export const scorchS = (v) => cache('sc' + (v & 1), () => paintPx(256, 32, (i, j, o) => { const u = i / 256 * 2 - 1, y = (j + 0.5) / 32 * 2 - 1, n = fbm(i / 256 * 6, j / 32 * 1.5 + v * 3, 613 + v, 4), m = fbm(i / 256 * 14, j / 32 * 3, 617 + v, 3);
  const e = 1 - sst(0.55 - n * 0.25, 1, Math.abs(u)), a = Math.max(0, Math.min(1, (1 - sst(0.35, 1.0, Math.abs(y) / (0.5 + n * 0.6))) * e * (0.55 + m * 0.7)));
  const t = 10 + m * 22; o[0] = t + 6; o[1] = t; o[2] = t - 4 > 0 ? t - 4 : 0; o[3] = a * 235; }));
// mảnh than hồng âm ỉ trên vệt cháy (cộng sáng)
export const emberLineS = (col) => cache('el' + col, () => { const [r, g, b] = hex(col); return paintPx(256, 16, (i, j, o) => { const u = i / 256 * 2 - 1, y = (j + 0.5) / 16 * 2 - 1, n = fbm(i / 256 * 16, j / 16 * 2, 733, 3), sp = Math.pow(Math.max(0, n - 0.48) * 2.6, 2);
  const a = sp * Math.exp(-y * y * 5) * (1 - sst(0.5, 1, Math.abs(u))); o[0] = mix(r, 255, sp * 0.4); o[1] = mix(g, 230, sp * 0.3); o[2] = b; o[3] = Math.min(1, a) * 255; }); });
// tia lửa va kiếm (hình sao 4 cánh dài/ngắn, lõi trắng, chân màu): dùng cho va kiếm / gạt / đỡ hoàn hảo
export const starS = (col) => cache('sr' + col, () => tintPx('sr', 96, 96, (i, j, o) => { const u = (i + 0.5) / 96 * 2 - 1, w = (j + 0.5) / 96 * 2 - 1, au = Math.abs(u), aw = Math.abs(w);
  const sx = Math.exp(-aw * aw * 900) * Math.pow(1 - Math.min(1, au), 2.2), sy = Math.exp(-au * au * 900) * Math.pow(1 - Math.min(1, aw), 2.2) * 0.75, d = Math.hypot(u, w), c = Math.exp(-d * d * 60), h = Math.exp(-d * d * 9) * 0.35;
  o[0] = Math.min(1, sx + sy + c + h); o[1] = Math.min(1, c * 1.4 + (sx + sy) * 0.6); }, col));
// giọt mưa bắn (vệt ngắn thon, sáng lạnh) – vẽ xoay theo vận tốc
export const dropS = () => cache('dr', () => paintPx(16, 4, (i, j, o) => { const u = i / 15, y = (j + 0.5) / 4 * 2 - 1, a = Math.pow(u, 1.5) * Math.exp(-y * y * 3); o[0] = 225; o[1] = 236; o[2] = 248; o[3] = a * 255; }));

// khối chất lỏng cuộn (nước/máu/độc): khối cầu có thể tích – xoáy nhiễu bên trong, sáng trên-trái, tối dưới-phải, mép hơi sáng
// (khúc xạ), bờ rìa không tròn đều. Vẽ hai bản xoay ngược nhau để thấy cuộn chảy. Neo giữa.
const massD = (col, dk, v) => ({ key: 'ms' + col + dk + (v & 1), w: 96, h: 96, mk: () => { const [r, g, b] = hex(col), [r2, g2, b2] = hex(dk), N = 96, s = 811 + (v & 1) * 29;
  return (i, j, o) => { const u = (i + 0.5) / N * 2 - 1, w = (j + 0.5) / N * 2 - 1, rr = Math.hypot(u, w), an = Math.atan2(w, u), sw = an + rr * 2.2;
    const n = fbm(Math.cos(sw) * rr * 2.2 + 5, Math.sin(sw) * rr * 2.2 + 5, s, 4), e = fbm((an / TAU + 0.5) * 8, 1.3, s + 3, 3, 8), edge = 0.78 + (e - 0.5) * 0.22;
    const a = 1 - sst(edge - 0.1, edge + 0.04, rr), lit = Math.max(0, Math.min(1, 0.55 - (u + w) * 0.32 + (n - 0.5) * 0.9)), fr = sst(edge - 0.22, edge, rr) * Math.max(0, -(u + w) * 0.7 + 0.3);
    const vein = Math.pow(1 - Math.abs(n * 2 - 1), 8) * 0.5;
    o[0] = Math.min(255, mix(r2, r, lit) + 255 * (fr * 0.5 + vein * 0.4)); o[1] = Math.min(255, mix(g2, g, lit) + 255 * (fr * 0.5 + vein * 0.4)); o[2] = Math.min(255, mix(b2, b, lit) + 255 * (fr * 0.5 + vein * 0.4)); o[3] = a * (0.82 + lit * 0.18) * 255; }; } });
export const massS = (col, dk, v) => C.get('ms' + col + dk + (v & 1)) || getTex(massD(col, dk, v));

// ---------- vẽ sẵn theo lát thời gian ----------
// ảnh nhiễu lớn (dải chưởng, khối chất lỏng) tốn 20–70 ms mỗi ảnh trên máy bàn → vẽ từng hàng điểm ảnh, mỗi khung chỉ trong ngân sách ms;
// nếu cần dùng ngay khi chưa xong thì hoàn tất đồng bộ phần còn lại
const WQ = [], JOBS = new Map();
function runJob(J, dl) { const { w, h, fn, im } = J, d = im.data, o = [0, 0, 0, 0];
  while (J.j < h) { const j = J.j++; for (let i = 0; i < w; i++) { fn(i, j, o); const k = (j * w + i) * 4; d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = o[3]; } if (performance.now() > dl) return false; }
  J.x.putImageData(im, 0, 0); C.set(J.key, J.c); JOBS.delete(J.key); return true; }
function getTex(D) { let v = C.get(D.key); if (v) return v; const J = JOBS.get(D.key); if (J) { runJob(J, Infinity); return J.c; } v = paintPx(D.w, D.h, D.mk()); C.set(D.key, v); return v; }
function prep(D) { if (C.has(D.key) || JOBS.has(D.key)) return; const c = mk(D.w, D.h), x = c.getContext('2d'), J = { key: D.key, c, x, im: x.createImageData(D.w, D.h), j: 0, fn: D.mk(), w: D.w, h: D.h }; JOBS.set(D.key, J); WQ.push(J); }
export const prepBeam = (c1, c2, c0, dk) => { prep(turbD(c1, 0)); prep(filD(c2, 0)); prep(turbD(c1, 1)); prep(filD(c0, 1)); prep(ripD); if (dk) prep(turbD(dk, 0)); };
export const prepMass = (c, dk, c2, dk2) => { prep(massD(c, dk, 0)); prep(massD(c2, dk2, 1)); };
export function vfxQueue(fn) { WQ.push(fn); }
export function vfxPump(ms) { if (!WQ.length) return 0; const dl = performance.now() + ms;
  while (WQ.length && performance.now() < dl) { const it = WQ[0]; if (typeof it === 'function') { WQ.shift(); try { it(); } catch (e) { /* bỏ qua */ } } else if (!JOBS.has(it.key) || runJob(it, dl)) WQ.shift(); } return WQ.length; }
