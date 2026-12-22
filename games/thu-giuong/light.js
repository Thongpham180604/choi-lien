// Thủ Giường – [tggfx] ánh sáng khối toàn thế giới (đèn lồng, đèn đá, dung nham, neon, pha lê)
// Trường sáng w._lf (mức 0..12) + w._lh (màu 0 ấm · 1 lam · 2 hồng · 3 lục) tính 1 lần (BFS theo mức, sáng nhất trước),
// rồi cập nhật cục bộ khi khối đổi: gom các ô đổi, tính lại hộp ± LR quanh chúng (đúng vì ánh sáng không đi xa hơn LR).
// Bộ dựng lưới chỉ việc đọc mảng → không tốn BFS cho từng đoạn.
import { B, BLOCKS } from './data.js';

export const LEM = new Uint8Array(256), LHU = new Uint8Array(256), LOPA = new Uint8Array(256);
{ const S = (b, l, h) => { if (b != null && BLOCKS[b]) { LEM[b] = l; LHU[b] = h; } };
  // nguồn lớn (đèn) toả xa; khối phát sáng dày đặc (đá nham, mũ nấm, cụm pha lê) không phát → lưới vẫn gộp được
  S(B.LANTERN, 12, 0); S(B.LAMP, 11, 0); S(B.LAVA, 10, 0); S(B.CRYS, 6, 1); S(B.EMER, 6, 3); S(B.SHROOM, 7, 3); S(B.NEON_C, 8, 1); S(B.NEON_M, 7, 2);
  // chặn sáng = khối đặc vẽ đủ 6 mặt (giống mặt nạ đục của bộ dựng lưới)
  for (let i = 0; i < BLOCKS.length; i++) { const k = BLOCKS[i]; if (!k || k.air) continue; const shp = k.shape === 'cross' || k.shape === 'post' || k.shape === 'lantern'; if (!(k.nomesh || k.low || shp) && !(k.glass || k.cut)) LOPA[i] = 1; }
}
export const LR = 12; // tầm xa nhất (mức phát lớn nhất)
// hàng đợi theo mức: mảng Int32 cấp sẵn + bộ đếm (không cấp phát/thu gom mỗi lần lan sáng)
const BK = [], BN = new Int32Array(16); for (let i = 0; i <= 15; i++) BK.push(new Int32Array(1024));
function bpush(l, i) { let a = BK[l]; if (BN[l] >= a.length) { const b = new Int32Array(a.length * 2); b.set(a); BK[l] = a = b; } a[BN[l]++] = i; }

// danh sách chỉ số các nguồn sáng (cho đèn điểm của mô hình) – huỷ khi đặt/phá nguồn
export function emitters(w) {
  if (w._em) return w._em; const d = w.d, out = []; for (let i = 0; i < d.length; i++) if (d[i] && LEM[d[i]]) out.push(i); return (w._em = Int32Array.from(out));
}
// lan sáng theo hàng đợi mức, giới hạn trong hộp [x0,x1)×[y0,y1)×[z0,z1)
function flood(w, x0, y0, z0, x1, y1, z1, top) {
  const sx = w.sx, sxz = sx * w.sz, d = w.d, lf = w._lf, lh = w._lh;
  for (let l = top; l >= 1; l--) {
    const nl = l - 1;
    for (let h = 0; h < BN[l]; h++) {
      const i = BK[l][h]; if (lf[i] !== l || !nl) continue; const hu = lh[i];
      const x = i % sx, z = ((i / sx) | 0) % w.sz, y = (i / sxz) | 0;
      if (x > x0) { const j = i - 1; if (lf[j] < nl && !LOPA[d[j]]) { lf[j] = nl; lh[j] = hu; bpush(nl, j); } }
      if (x < x1 - 1) { const j = i + 1; if (lf[j] < nl && !LOPA[d[j]]) { lf[j] = nl; lh[j] = hu; bpush(nl, j); } }
      if (z > z0) { const j = i - sx; if (lf[j] < nl && !LOPA[d[j]]) { lf[j] = nl; lh[j] = hu; bpush(nl, j); } }
      if (z < z1 - 1) { const j = i + sx; if (lf[j] < nl && !LOPA[d[j]]) { lf[j] = nl; lh[j] = hu; bpush(nl, j); } }
      if (y > y0) { const j = i - sxz; if (lf[j] < nl && !LOPA[d[j]]) { lf[j] = nl; lh[j] = hu; bpush(nl, j); } }
      if (y < y1 - 1) { const j = i + sxz; if (lf[j] < nl && !LOPA[d[j]]) { lf[j] = nl; lh[j] = hu; bpush(nl, j); } }
    }
    BN[l] = 0;
  }
  BN[0] = 0;
}
// trường sáng của cả thế giới (tính lười, 1 lần mỗi bản đồ)
export function worldLight(w) {
  if (w._lf) { if (w._lq && w._lq.length) flushLight(w); return w._lf; }
  const n = w.d.length; w._lf = new Uint8Array(n); w._lh = new Uint8Array(n); w._lq = [];
  const d = w.d, lf = w._lf, lh = w._lh; let top = 0;
  const em = emitters(w); for (let k = 0; k < em.length; k++) { const i = em[k], l = LEM[d[i]]; lf[i] = l; lh[i] = LHU[d[i]]; bpush(l, i); if (l > top) top = l; }
  if (top) flood(w, 0, 0, 0, w.sx, w.sy, w.sz, top);
  return lf;
}
// world.set báo khối đổi: chỉ ghi nhận khi có ánh sáng quanh đó (hoặc là nguồn sáng) – tính lại gộp ở lần dựng lưới sau
export function noteLight(w, x, y, z, ob, nb) {
  if (LEM[ob] || LEM[nb]) w._em = null;
  const lf = w._lf; if (!lf) return;
  if (!LEM[ob] && !LEM[nb] && LOPA[ob] === LOPA[nb]) return;
  const i = (y * w.sz + z) * w.sx + x, sx = w.sx, sxz = sx * w.sz;
  if (!LEM[ob] && !LEM[nb] && !lf[i] && !(x > 0 && lf[i - 1]) && !(x < sx - 1 && lf[i + 1]) && !(z > 0 && lf[i - sx]) && !(z < w.sz - 1 && lf[i + sx]) && !(y > 0 && lf[i - sxz]) && !(y < w.sy - 1 && lf[i + sxz])) return;
  w._lq.push(x, y, z);
}
// tính lại vùng quanh các ô đã đổi; trả về hộp ô có ánh sáng thay đổi (để đánh dấu đoạn) hoặc null
export function flushLight(w) {
  const q = w._lq; if (!q || !q.length) return null;
  let ax = 1e9, ay = 1e9, az = 1e9, bx = -1e9, by = -1e9, bz = -1e9;
  for (let k = 0; k < q.length; k += 3) { ax = Math.min(ax, q[k]); bx = Math.max(bx, q[k]); ay = Math.min(ay, q[k + 1]); by = Math.max(by, q[k + 1]); az = Math.min(az, q[k + 2]); bz = Math.max(bz, q[k + 2]); }
  q.length = 0;
  const sx = w.sx, sy = w.sy, sz = w.sz, d = w.d, lf = w._lf, lh = w._lh;
  const x0 = Math.max(0, ax - LR), y0 = Math.max(0, ay - LR), z0 = Math.max(0, az - LR), x1 = Math.min(sx, bx + LR + 1), y1 = Math.min(sy, by + LR + 1), z1 = Math.min(sz, bz + LR + 1);
  const nx = x1 - x0, ny = y1 - y0, nz = z1 - z0, old = w._lold && w._lold.length >= nx * ny * nz ? w._lold : (w._lold = new Uint8Array(nx * ny * nz * 1.5 | 0));
  // xoá hộp (giữ bản cũ để so), gieo lại: nguồn trong hộp + ô sáng ngay ngoài viền hộp (ánh sáng từ ngoài chảy vào)
  let top = 0, o = 0;
  for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) { const r = (y * sz + z) * sx; for (let x = x0; x < x1; x++, o++) { const i = r + x; old[o] = lf[i]; lf[i] = 0; const b = d[i]; if (b && LEM[b]) { lf[i] = LEM[b]; lh[i] = LHU[b]; bpush(LEM[b], i); if (LEM[b] > top) top = LEM[b]; } } }
  const seed = (x, y, z, ix, iy, iz) => { // ô ngoài (x,y,z) sáng → ô trong (ix,iy,iz)
    const j = (y * sz + z) * sx + x, l = lf[j] - 1; if (l <= 0) return; const i = (iy * sz + iz) * sx + ix; if (LOPA[d[i]] || lf[i] >= l) return; lf[i] = l; lh[i] = lh[j]; bpush(l, i); if (l > top) top = l;
  };
  for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) { if (x0 > 0) seed(x0 - 1, y, z, x0, y, z); if (x1 < sx) seed(x1, y, z, x1 - 1, y, z); }
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (z0 > 0) seed(x, y, z0 - 1, x, y, z0); if (z1 < sz) seed(x, y, z1, x, y, z1 - 1); }
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { if (y0 > 0) seed(x, y0 - 1, z, x, y0, z); if (y1 < sy) seed(x, y1, z, x, y1 - 1, z); }
  if (top) flood(w, x0, y0, z0, x1, y1, z1, top);
  // hộp các ô đổi mức sáng
  let cx0 = 1e9, cy0 = 1e9, cz0 = 1e9, cx1 = -1, cy1 = -1, cz1 = -1; o = 0;
  for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) { const r = (y * sz + z) * sx; for (let x = x0; x < x1; x++, o++) if (old[o] !== lf[r + x]) { if (x < cx0) cx0 = x; if (x > cx1) cx1 = x; if (y < cy0) cy0 = y; if (y > cy1) cy1 = y; if (z < cz0) cz0 = z; if (z > cz1) cz1 = z; } }
  if (cx1 < 0) return null;
  // đánh dấu đoạn (cả đoạn kề vì mẫu sáng đọc ô viền ±1)
  for (let a = (cx0 - 1) >> 4; a <= (cx1 + 1) >> 4; a++) for (let b = (cy0 - 1) >> 4; b <= (cy1 + 1) >> 4; b++) for (let c = (cz0 - 1) >> 4; c <= (cz1 + 1) >> 4; c++) w.markDirty(a, b, c);
  return [cx0, cy0, cz0, cx1, cy1, cz1];
}
