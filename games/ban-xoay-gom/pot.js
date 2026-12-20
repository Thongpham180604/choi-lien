// Mô hình bình gốm trên bàn xoay: mặt cắt bán kính theo độ cao, giữ nguyên thể tích đất khi nặn.
export const N = 48, RMAX = 150, HMAX = 300, HMIN = 30;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// hình mẫu: hàm bán kính (tỉ lệ RMAX) theo u∈[0,1] và chiều cao (tỉ lệ HMAX)
export const SHAPES = [
  { id: 'bowl', vi: 'Bát', en: 'Bowl', h: 0.36, f: (u) => 0.42 + 0.5 * Math.sqrt(u), price: 18, rep: 0 },
  { id: 'cup', vi: 'Ly', en: 'Cup', h: 0.5, f: (u) => 0.34 + 0.08 * u, price: 16, rep: 0 },
  { id: 'pencil', vi: 'Ống bút', en: 'Pencil pot', h: 0.66, f: (u) => 0.3 + 0.02 * Math.sin(u * 9), price: 20, rep: 0 },
  { id: 'jar', vi: 'Hũ', en: 'Jar', h: 0.6, f: (u) => 0.34 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 1.12)) * (u < 0.9 ? 1 : 0.8) + 0.04, price: 26, rep: 3 },
  { id: 'plate', vi: 'Đĩa', en: 'Plate', h: 0.14, f: (u) => 0.55 + 0.42 * Math.pow(u, 0.6), price: 24, rep: 3 },
  { id: 'vase', vi: 'Bình hoa', en: 'Vase', h: 0.95, f: (u) => 0.18 + 0.38 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08)), 1.6) + 0.17 * sm(0.82, 1, u), price: 38, rep: 6 },
  { id: 'teapot', vi: 'Thân ấm', en: 'Teapot body', h: 0.5, f: (u) => 0.16 + 0.48 * Math.sqrt(Math.max(0, Math.sin(Math.PI * (0.08 + u * 0.84)))), price: 34, rep: 10 },
  { id: 'bottle', vi: 'Chai', en: 'Bottle', h: 0.98, f: (u) => u < 0.5 ? 0.46 : 0.12 + 0.34 * (1 - sm(0.5, 0.78, u)), price: 44, rep: 10 },
  { id: 'amphora', vi: 'Bình cổ', en: 'Amphora', h: 1, f: (u) => 0.14 + 0.46 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.2)), 0.8) * (1 - 0.25 * u) + 0.12 * sm(0.9, 1, u), price: 52, rep: 15 },
  { id: 'gourd', vi: 'Hồ lô', en: 'Gourd', h: 0.96, f: (u) => 0.12 + (u < 0.55 ? 0.42 * Math.sin(Math.PI * u / 0.55) : 0.28 * Math.sin(Math.PI * (u - 0.5) / 0.5)), price: 58, rep: 15 }
];
export function targetPot(shape) { const r = new Float32Array(N); for (let i = 0; i < N; i++) r[i] = Math.max(6, shape.f((i + 0.5) / N) * RMAX); return { r, H: shape.h * HMAX }; }
export function volume(p) { let s = 0; for (let i = 0; i < N; i++) s += p.r[i] * p.r[i]; return s * p.H / N; }
// cục đất ban đầu: hình trụ thấp có cùng thể tích với mẫu
export function lump(V) { const H = 110, r0 = Math.sqrt(V / H); const r = new Float32Array(N); for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; r[i] = r0 * (0.92 + 0.1 * Math.sin(Math.PI * u) - 0.06 * u * u); } const p = { r, H }; normalize(p, V); return p; }
export function normalize(p, V) {
  let m = 0; for (let i = 0; i < N; i++) m += p.r[i] * p.r[i]; m /= N;
  let H = V / Math.max(1, m);
  if (H > HMAX) H = HMAX; if (H < HMIN) H = HMIN;
  const k = Math.sqrt(V / (H * m)); if (Math.abs(k - 1) > 1e-4) for (let i = 0; i < N; i++) p.r[i] = Math.min(RMAX, Math.max(5, p.r[i] * k));
  p.H = H;
}
// nặn: ngón tay tại (dx: khoảng cách tới trục, y: độ cao) – kéo bán kính quanh đó về dx
export function shape(p, V, dx, y, dt, power = 1, brush = 26) {
  const sy = p.H / N; let touched = false;
  for (let i = 0; i < N; i++) {
    const yi = (i + 0.5) * sy, d = (yi - y) / brush; if (Math.abs(d) > 2.2) continue;
    const w = Math.exp(-d * d), r = p.r[i];
    if (Math.abs(dx - r) > 46) continue; // ngón tay phải chạm sát thành
    const k = 1 - Math.exp(-dt * 7 * power * w);
    p.r[i] = Math.max(5, Math.min(RMAX, r + (dx - r) * k)); touched = true;
  }
  if (touched) { smooth(p, 0.25 * dt * 10); normalize(p, V); }
  return touched;
}
export function smooth(p, k) { k = Math.min(0.5, k); const r = p.r, o = Float32Array.from(r); for (let i = 1; i < N - 1; i++) r[i] = o[i] + (o[i - 1] + o[i + 1] - 2 * o[i]) * k * 0.5; }
// mức khớp hình: IoU hai mặt cắt (so theo độ cao tuyệt đối)
export function widthAt(p, y) { if (y < 0 || y > p.H) return 0; const f = y / p.H * N - 0.5, i = Math.max(0, Math.min(N - 1, Math.floor(f))), j = Math.min(N - 1, i + 1), t = Math.max(0, Math.min(1, f - i)); return p.r[i] * (1 - t) + p.r[j] * t; }
export function match(p, q) { let a = 0, b = 0; const top = Math.max(p.H, q.H); for (let k = 0; k < 120; k++) { const y = (k + 0.5) / 120 * top, x = widthAt(p, y), z = widthAt(q, y); a += Math.min(x, z); b += Math.max(x, z); } return b ? a / b : 0; }
// giá bán: hình dạng × men theo yêu cầu
export function priceFor(shapeDef, m, glazeOk, bandsOk, clayMul = 1) { const q = Math.max(0, (m - 0.5) / 0.5); return Math.round(shapeDef.price * (0.3 + 1.4 * q * q) * (glazeOk ? 1.25 : 1) * (bandsOk ? 1.15 : 1) * clayMul); }
