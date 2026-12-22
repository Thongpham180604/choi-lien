// Thủ Giường – dựng lưới khối theo đoạn 16³: gộp mặt tham lam + che khuất góc (AO)
// Không cấp phát trong vòng lặp nóng: chép đoạn + viền 1 ô vào mảng đệm 18³, ghi đỉnh vào bộ đệm dùng lại.
import { B, BLOCKS } from './data.js';
import { CS } from './world.js';

// bảng tra nhanh thuộc tính khối
const OPA = new Uint8Array(256), TRN = new Uint8Array(256), MES = new Uint8Array(256), GLO = new Uint8Array(256), GLS = new Uint8Array(256), LOW = new Uint8Array(256);
const SHP = new Uint8Array(256), CUT = new Uint8Array(256); // [world] CUT: khối cắt alpha (lá, cây cỏ) → bộ đệm riêng để phần đặc vẽ không cần discard (early-Z)
// 1 = chữ thập (cây cỏ), 2 = cột mảnh, 3 = đèn lồng
const TT = new Int32Array(256 * 3); // ô vân [trên, cạnh, dưới]
for (let i = 0; i < BLOCKS.length; i++) {
  const k = BLOCKS[i]; if (!k || k.air) continue;
  SHP[i] = k.shape === 'cross' ? 1 : k.shape === 'post' ? 2 : k.shape === 'lantern' ? 3 : 0;
  MES[i] = k.nomesh || k.low || SHP[i] ? 0 : 1; CUT[i] = k.cut && !k.glass && !SHP[i] ? 1 : 0; TRN[i] = k.glass || k.cut ? 1 : 0; OPA[i] = MES[i] && !TRN[i] ? 1 : 0; GLO[i] = k.glow ? 1 : 0; GLS[i] = k.glass ? 1 : 0; LOW[i] = k.low && !k.nomesh ? 1 : 0;
  TT[i * 3] = k.t[0]; TT[i * 3 + 1] = k.t[1]; TT[i * 3 + 2] = k.t[2];
}
const P = CS + 2, PP = P * P;
const pad = new Uint8Array(P * P * P); // đệm có viền
const STR = [1, PP, P]; // bước theo trục x, y, z trong đệm
const mask = new Int32Array(CS * CS);
const occ = new Uint8Array(3 * CS), lo = [0, 0, 0], hi = [0, 0, 0]; // [world] lớp có khối theo trục x/y/z → bỏ qua lớp trống (đoạn thưa: thác, cây, đảo nhỏ)
const AOF = [0.5, 0.68, 0.84, 1];
// [tggfx] ánh sáng khối mềm: đèn lồng / đèn đá / dung nham / neon / pha lê toả vũng sáng màu, lan qua ô trống (BFS),
// làm mượt theo đỉnh như AO. Giá trị sáng đỉnh = nền (0..2.3) + 8·(mức 0..36 + 64·màu) – trình đổ bóng địa hình tự giải mã.
const LEM = new Uint8Array(256), LHU = new Uint8Array(256); // mức phát (0..13), màu: 0 ấm · 1 lam · 2 hồng · 3 lục
{ const S = (b, l, h) => { if (b != null && BLOCKS[b]) { LEM[b] = l; LHU[b] = h; } };
  // nguồn lớn (đèn) toả xa; khối phát sáng dày đặc (đá nham, mũ nấm, cụm pha lê) chỉ hắt sáng sát bên → lưới vẫn gộp được
  S(B.LANTERN, 12, 0); S(B.LAMP, 11, 0); S(B.LAVA, 10, 0); S(B.CRYS, 6, 1); S(B.EMER, 6, 3); S(B.SHROOM, 7, 3); S(B.NEON_C, 8, 1); S(B.NEON_M, 7, 2); }
export const LIGHT_LEM = LEM, LIGHT_HUE = LHU;
const LM = 10, RD = CS + 2 * LM + 2, RDD = RD * RD, R0 = (LM + 1) * (RDD + RD + 1); // vùng sáng = đoạn ± LM, thêm viền 1 ô chặn (luôn đục)
const lf = new Uint8Array(RD * RDD), lh = new Uint8Array(RD * RDD), lo2 = new Uint8Array(RD * RDD), RSTR = [1, RDD, RD];
const NB6 = [1, -1, RD, -RD, RDD, -RDD], WB6 = [1, -1, 0, 0, 0, 0], BK = []; for (let i = 0; i < 16; i++) BK.push([]);
const BORDER = new Uint8Array(RD * RDD); for (let y = 0; y < RD; y++) for (let z = 0; z < RD; z++) for (let x = 0; x < RD; x++) if (!x || !y || !z || x === RD - 1 || y === RD - 1 || z === RD - 1) BORDER[y * RDD + z * RD + x] = 1;
// khoảng cách L1 từ mỗi ô vùng tới hộp mẫu (đoạn ± 1): ánh sáng không thể tới hộp với mức còn lại ≥ 2 thì khỏi lan tiếp
const DIST = new Uint8Array(RD * RDD); { const a = LM, b = LM + CS + 1; const dd = (v) => (v < a ? a - v : v > b ? v - b : 0); for (let y = 0; y < RD; y++) for (let z = 0; z < RD; z++) for (let x = 0; x < RD; x++) DIST[y * RDD + z * RD + x] = Math.min(255, dd(x) + dd(y) + dd(z)); }
const lmask = new Int32Array(CS * CS);
let lit = false;
// chỉ mục nguồn sáng của thế giới (quét 1 lần; world.set huỷ khi đặt/phá khối phát sáng)
function emitters(w) {
  if (w._em) return w._em; const d = w.d, out = []; for (let i = 0; i < d.length; i++) if (d[i] && LEM[d[i]]) out.push(i); return (w._em = Int32Array.from(out));
}
// lan sáng BFS đọc thẳng mảng thế giới (chỉ các ô được chạm tới); viền vùng + phần ngoài thế giới bị chặn bằng mảng lo2
function lightField(w, ox, oy, oz) {
  const em = emitters(w); if (!em.length) return false;
  const sx = w.sx, sz = w.sz, sy = w.sy, d = w.d, bx = ox - LM - 1, by = oy - LM - 1, bz = oz - LM - 1; let top = 0, any = false;
  for (let k = 0; k < em.length; k++) {
    const i = em[k], x = i % sx, z = ((i / sx) | 0) % sz, y = (i / (sx * sz)) | 0; const rx = x - bx, ry = y - by, rz = z - bz;
    if (rx < 1 || ry < 1 || rz < 1 || rx >= RD - 1 || ry >= RD - 1 || rz >= RD - 1) continue;
    if (DIST[ry * RDD + rz * RD + rx] > LEM[d[i]] - 2) continue;
    if (!any) {
      any = true; lf.fill(0); lo2.set(BORDER);
      // phần vùng nằm ngoài thế giới: chặn (hiếm – chỉ đoạn sát mép)
      if (bx < 0 || by < 0 || bz < 0 || bx + RD > sx || by + RD > sy || bz + RD > sz) for (let ry2 = 0; ry2 < RD; ry2++) { const Y = by + ry2, yo = Y < 0 || Y >= sy; for (let rz2 = 0; rz2 < RD; rz2++) { const Z = bz + rz2, zo = yo || Z < 0 || Z >= sz; const o = ry2 * RDD + rz2 * RD; for (let rx2 = 0; rx2 < RD; rx2++) { const X = bx + rx2; if (zo || X < 0 || X >= sx) lo2[o + rx2] = 1; } } }
    }
    const ri = ry * RDD + rz * RD + rx, l = LEM[d[i]]; if (lf[ri] >= l) continue; lf[ri] = l; lh[ri] = LHU[d[i]]; BK[l].push(ri, i); if (l > top) top = l;
  }
  if (!any) return false;
  WB6[2] = sx; WB6[3] = -sx; WB6[4] = sx * sz; WB6[5] = -sx * sz;
  // hàng đợi theo mức (sáng nhất trước) → mỗi ô chỉ xử lý 1 lần
  for (let l = top; l >= 1; l--) {
    const Q = BK[l], nl = l - 1, NQ = BK[nl];
    for (let h = 0; h < Q.length; h += 2) {
      const ri = Q[h]; if (lf[ri] !== l) continue; if (!nl) continue; const hu = lh[ri], wi = Q[h + 1];
      for (let n = 0; n < 6; n++) { const ni = ri + NB6[n]; if (lf[ni] >= nl || lo2[ni] || DIST[ni] > nl - 2) continue; const nw = wi + WB6[n]; if (OPA[d[nw]]) continue; lf[ni] = nl; lh[ni] = hu; NQ.push(ni, nw); }
    }
    Q.length = 0;
  }
  BK[0].length = 0;
  return true;
}
// mức sáng (0..60) + màu của một ô (toạ độ trong đoạn) – dùng cho cây cỏ / cột / hộp thấp
function cellLight(x, y, z) { if (!lit) return 0; const ri = R0 + y * RDD + z * RD + x; const l = lf[ri]; return l > 4 ? 8 * (l * 4 - 16 + 64 * lh[ri]) : 0; }

// bộ đệm đỉnh/chỉ số dùng lại (tự nới)
class Buf {
  constructor() { this.v = new Float32Array(7 * 4096); this.i = new Uint16Array(6 * 1024); this.nv = 0; this.ni = 0; this.n = 0; }
  reset() { this.nv = 0; this.ni = 0; this.n = 0; }
  room(nv, ni) {
    if (this.nv + nv > this.v.length) { const a = new Float32Array(Math.max(this.v.length * 2, this.nv + nv)); a.set(this.v.subarray(0, this.nv)); this.v = a; }
    if (this.ni + ni > this.i.length) { const a = new Uint16Array(Math.max(this.i.length * 2, this.ni + ni)); a.set(this.i.subarray(0, this.ni)); this.i = a; }
  }
  pack() { if (!this.ni) return null; return { v: this.v.slice(0, this.nv), i: this.i.slice(0, this.ni), n: this.ni }; }
}
const OPQ = new Buf(), TRB = new Buf(), CTB = new Buf(), XTB = new Buf(); // CTB: khối lá (cắt alpha) · XTB: cây cỏ chữ thập, cột, hộp thấp
const pos = [0, 0, 0], L4 = [0, 0, 0, 0];
const O0 = PP + P + 1;
// nhanh: đoạn trống?
function empty(w, ox, oy, oz) {
  const sx = w.sx, sz = w.sz, d = w.d;
  for (let y = oy; y < oy + CS; y++) for (let z = oz; z < oz + CS; z++) { const r = (y * sz + z) * sx + ox; for (let x = 0; x < CS; x++) if (d[r + x]) return false; }
  return true;
}

function fill(w, ox, oy, oz) {
  const sx = w.sx, sy = w.sy, sz = w.sz, d = w.d;
  const x0 = ox - 1 >= 0, x1 = ox + CS < sx;
  for (let y = -1; y <= CS; y++) {
    const Y = oy + y;
    for (let z = -1; z <= CS; z++) {
      const Z = oz + z, o = (y + 1) * PP + (z + 1) * P;
      if (Y < 0 || Y >= sy || Z < 0 || Z >= sz) { pad.fill(0, o, o + P); continue; }
      const row = (Y * sz + Z) * sx + ox;
      pad.set(d.subarray(row, row + CS), o + 1);
      pad[o] = x0 ? d[row - 1] : 0; pad[o + P - 1] = x1 ? d[row + CS] : 0;
    }
  }
  occ.fill(0);
  for (let y = 0; y < CS; y++) for (let z = 0; z < CS; z++) {
    const o = (y + 1) * PP + (z + 1) * P + 1; let any = 0;
    for (let x = 0; x < CS; x++) if (pad[o + x]) { any = 1; occ[x] = 1; }
    if (any) { occ[CS + y] = 1; occ[2 * CS + z] = 1; }
  }
  for (let d = 0; d < 3; d++) { let a = 0, b = CS - 1; while (a < CS && !occ[d * CS + a]) a++; while (b > a && !occ[d * CS + b]) b--; lo[d] = a; hi[d] = b + 1; }
  return true;
}

export function meshChunk(w, cx, cy, cz) {
  const ox = cx * CS, oy = cy * CS, oz = cz * CS;
  if (oy + CS > w.sy || empty(w, ox, oy, oz) || !fill(w, ox, oy, oz)) return null;
  OPQ.reset(); TRB.reset(); CTB.reset(); XTB.reset();
  lit = lightField(w, ox, oy, oz);
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3, v = (d + 2) % 3;
    const sd = STR[d], su = STR[u], sv = STR[v], rd = RSTR[d], ru = RSTR[u], rv = RSTR[v];
    for (let s = -1; s <= 1; s += 2) {
      const sn = s * sd; const ti = d === 1 ? (s > 0 ? 0 : 2) : 1;
      for (let i = 0; i < CS; i++) {
        if (!occ[d * CS + i]) continue;
        // tạo mặt nạ
        let cnt = 0;
        const a0 = lo[u], a1 = hi[u], b0 = lo[v], b1 = hi[v];
        for (let b = b0; b < b1; b++) {
          for (let a = a0; a < a1; a++) {
            const o = O0 + i * sd + a * su + b * sv;
            const bl = pad[o]; let key = 0;
            if (bl && MES[bl]) {
              const q = o + sn; const nb = pad[q];
              if (!(OPA[nb] || (nb === bl && TRN[bl]))) {
                let ao = 0, uni = true, first = -1;
                if (GLS[bl] || (d === 1 && s < 0 && !LOW[nb])) ao = 0xff; // [world] mặt đáy: bỏ AO → gộp mảng lớn (đáy đảo ít tam giác hơn nhiều)
                else {
                  for (let c = 0; c < 4; c++) {
                    const du = (c === 1 || c === 2) ? su : -su, dv = c >= 2 ? sv : -sv;
                    const s1 = OPA[pad[q + du]], s2 = OPA[pad[q + dv]], s3 = OPA[pad[q + du + dv]];
                    const val = (s1 && s2) ? 0 : 3 - (s1 + s2 + s3);
                    if (first < 0) first = val; else if (val !== first) uni = false;
                    ao |= val << (c * 2);
                  }
                }
                let lm = 0;
                if (lit && !GLO[bl]) { // [tggfx] ánh sáng khối theo đỉnh: trung bình các ô trống quanh góc (như AO)
                  const rq = R0 + (i + s) * rd + a * ru + b * rv; const l0 = lf[rq];
                  let best = l0, hu = lh[rq];
                  for (let c = 0; c < 4; c++) {
                    const du = (c === 1 || c === 2) ? su : -su, dv = c >= 2 ? sv : -sv, eu = (c === 1 || c === 2) ? ru : -ru, ev = c >= 2 ? rv : -rv;
                    const o1 = OPA[pad[q + du]], o2 = OPA[pad[q + dv]], o3 = OPA[pad[q + du + dv]];
                    let sum = l0, n = 1; if (!o1) { const l = lf[rq + eu]; sum += l; n++; if (l > best) { best = l; hu = lh[rq + eu]; } } if (!o2) { const l = lf[rq + ev]; sum += l; n++; if (l > best) { best = l; hu = lh[rq + ev]; } }
                    if (!(o1 && o2) && !o3) { const l = lf[rq + eu + ev]; sum += l; n++; if (l > best) { best = l; hu = lh[rq + eu + ev]; } }
                    lm |= Math.max(0, Math.min(52, Math.round(sum * 4 / n)) - 16) << (c * 6); // ánh sáng yếu (< mức 4) bỏ qua → mặt xa đèn vẫn gộp được
                  }
                  if (lm) { lm |= hu << 24; uni = false; }
                }
                lmask[b * CS + a] = lm;
                key = 1 + TT[bl * 3 + ti] + (ao << 8) + (uni ? 0 : 1 << 16) + (TRN[bl] && GLS[bl] ? 1 << 17 : 0) + (GLO[bl] ? 1 << 18 : 0) + (CUT[bl] ? 1 << 19 : 0);
                cnt++;
              }
            }
            mask[b * CS + a] = key;
          }
        }
        if (!cnt) continue;
        // gộp tham lam
        for (let b = b0; b < b1; b++) for (let a = a0; a < a1;) {
          const key = mask[b * CS + a]; if (!key) { a++; continue; }
          let wd = 1, ht = 1;
          if (!(key & (1 << 16))) {
            while (a + wd < CS && mask[b * CS + a + wd] === key) wd++;
            outer: while (b + ht < CS) { for (let k = 0; k < wd; k++) if (mask[(b + ht) * CS + a + k] !== key) break outer; ht++; }
          }
          for (let y2 = 0; y2 < ht; y2++) for (let x2 = 0; x2 < wd; x2++) mask[(b + y2) * CS + a + x2] = 0;
          emit(key & (1 << 17) ? TRB : key & (1 << 19) ? CTB : OPQ, key, d, s, i, a, b, wd, ht, ox, oy, oz, (key & (1 << 16)) ? lmask[b * CS + a] : 0);
          a += wd;
        }
      }
    }
  }
  // khối thấp (bẫy): hộp đơn giản
  for (let y = 0; y < CS; y++) { if (!occ[CS + y]) continue; for (let z = 0; z < CS; z++) { if (!occ[2 * CS + z]) continue; for (let x = 0; x < CS; x++) {
    const bl = pad[(y + 1) * PP + (z + 1) * P + x + 1]; if (!bl) continue;
    if (SHP[bl]) { shape(SHP[bl] === 1 ? XTB : OPQ, bl, ox + x, oy + y, oz + z, (y + 1) * PP + (z + 1) * P + x + 1, GLO[bl] ? 0 : cellLight(x, y, z)); continue; }
    if (!LOW[bl]) continue;
    const k = BLOCKS[bl]; lowBox(OPQ, ox + x, oy + y, oz + z, k.low, k.t, cellLight(x, y, z));
  } } }
  return { opq: OPQ.pack(), trn: TRB.pack(), cut: CTB.pack(), xp: XTB.pack() };
}
function emit(buf, key, d, s, i, a, b, wd, ht, ox, oy, oz, lm) {
  const lhu = lm ? 64 * ((lm >> 24) & 3) : 0;
  const tile = (key - 1) & 0xff, ao = (key >> 8) & 0xff, glow = key & (1 << 18);
  const u = (d + 1) % 3, v = (d + 2) % 3;
  const shade = d === 1 ? (s > 0 ? 1.0 : 0.5) : d === 0 ? 0.8 : 0.66;
  buf.room(28, 6);
  const base = buf.n; const V = buf.v; let o = buf.nv;
  for (let c = 0; c < 4; c++) {
    const cu = (c === 1 || c === 2) ? 1 : 0, cv = c >= 2 ? 1 : 0;
    pos[d] = i + (s > 0 ? 1 : 0); pos[u] = a + cu * wd; pos[v] = b + cv * ht;
    const X = ox + pos[0], Y = oy + pos[1], Z = oz + pos[2];
    // toạ độ vân: mặt cạnh: ngang theo x hoặc z, dọc = -y
    let tu, tv;
    if (d === 1) { tu = X; tv = Z; } else if (d === 0) { tu = Z * s; tv = -Y; } else { tu = -X * s; tv = -Y; }
    const aov = ao === 0xff ? 3 : (ao >> (c * 2)) & 3;
    L4[c] = aov;
    V[o++] = X; V[o++] = Y; V[o++] = Z; V[o++] = tu; V[o++] = tv; V[o++] = tile; V[o++] = glow ? 2 + shade * 0.3 : shade * AOF[aov] + (lm ? 8 * (((lm >> (c * 6)) & 63) + lhu) : 0);
  }
  buf.nv = o; buf.n += 4;
  // hướng tam giác: s quyết định chiều quay mặt; lật đường chéo theo AO
  const flip = L4[0] + L4[2] < L4[1] + L4[3];
  const I = buf.i; let j = buf.ni;
  if (flip) { if (s > 0) { I[j++] = base + 1; I[j++] = base + 2; I[j++] = base + 3; I[j++] = base + 1; I[j++] = base + 3; I[j++] = base; } else { I[j++] = base + 1; I[j++] = base + 3; I[j++] = base + 2; I[j++] = base + 1; I[j++] = base; I[j++] = base + 3; } }
  else if (s > 0) { I[j++] = base; I[j++] = base + 1; I[j++] = base + 2; I[j++] = base; I[j++] = base + 2; I[j++] = base + 3; }
  else { I[j++] = base; I[j++] = base + 2; I[j++] = base + 1; I[j++] = base; I[j++] = base + 3; I[j++] = base + 2; }
  buf.ni = j;
}
const LB = [ // [đỉnh 4×3 (y=1 nghĩa là h)], ô vân (0 trên,1 cạnh,2 dưới), sáng, trục vân
  [[0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0], 0, 1.0, 'y'], [[0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1], 2, 0.5, 'y'],
  [[0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0], 1, 0.8, 'x'], [[1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1], 1, 0.8, 'x'],
  [[1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0], 1, 0.66, 'z'], [[0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1], 1, 0.66, 'z'],
];
function lowBox(buf, x, y, z, h, t, cl = 0) {
  for (const f of LB) {
    buf.room(28, 6); const base = buf.n; const V = buf.v; let o = buf.nv; const P4 = f[0];
    for (let c = 0; c < 4; c++) { const X = x + P4[c * 3], Y = y + P4[c * 3 + 1] * h, Z = z + P4[c * 3 + 2]; const tu = f[3] === 'z' ? X : f[3] === 'x' ? Z : X; const tv = f[3] === 'y' ? Z : -Y; V[o++] = X; V[o++] = Y; V[o++] = Z; V[o++] = tu; V[o++] = tv; V[o++] = t[f[1]]; V[o++] = f[2] + cl; }
    buf.nv = o; buf.n += 4; const nn = BXN[LB.indexOf(f)]; quadO(buf, nn[0], nn[1], nn[2]);
  }
}

// [world] khối hình đặc biệt: chữ thập 2 mặt chéo · cột mảnh · đèn lồng nhỏ
const BX = [[0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0], [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1], [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0], [1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1], [1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1]];
const BXS = [1.0, 0.5, 0.8, 0.8, 0.66, 0.66];
function quadI(buf) { const base = buf.n - 4, I = buf.i; let j = buf.ni; I[j++] = base; I[j++] = base + 1; I[j++] = base + 2; I[j++] = base; I[j++] = base + 2; I[j++] = base + 3; buf.ni = j; }
// quad hướng ra ngoài (ngược chiều kim đồng hồ nhìn từ ngoài) để vẽ cùng khối đặc có loại mặt sau: (nx,ny,nz) = pháp tuyến mong muốn
function quadO(buf, nx, ny, nz) {
  const base = buf.n - 4, V = buf.v, o = base * 7; const ax = V[o + 7] - V[o], ay = V[o + 8] - V[o + 1], az = V[o + 9] - V[o + 2], bx = V[o + 14] - V[o], by = V[o + 15] - V[o + 1], bz = V[o + 16] - V[o + 2];
  const d = (ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz; const I = buf.i; let j = buf.ni;
  if (d >= 0) { I[j++] = base; I[j++] = base + 1; I[j++] = base + 2; I[j++] = base; I[j++] = base + 2; I[j++] = base + 3; } else { I[j++] = base; I[j++] = base + 2; I[j++] = base + 1; I[j++] = base; I[j++] = base + 3; I[j++] = base + 2; }
  buf.ni = j;
}
const BXN = [[0, 1, 0], [0, -1, 0], [-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1]];
function shape(buf, bl, x, y, z, pi, cl = 0) {
  const k = BLOCKS[bl], t = k.t, glow = GLO[bl], kind = SHP[bl];
  if (kind === 1) {
    // lệch nhẹ theo vị trí để cụm cỏ không thẳng hàng; ánh sáng dưới tối hơn (giả bóng gốc)
    const h = ((x * 73856093) ^ (z * 19349663)) >>> 0, jx = ((h & 7) - 3.5) * 0.03, jz = (((h >> 3) & 7) - 3.5) * 0.03, sc = 0.86 + ((h >> 6) & 3) * 0.05;
    const L0 = glow ? 2.1 : 0.62, L1 = glow ? 2.3 : 1.0;
    for (let q = 0; q < 2; q++) { const side = 0; // địa hình vẽ không loại mặt sau → mỗi mặt chéo chỉ cần 1 quad
      buf.room(28, 6); const V = buf.v; let o = buf.nv;
      const ax = q ? 0.85 : 0.15, az = 0.15, bx = q ? 0.15 : 0.85, bz = 0.85;
      const P4 = side ? [[bx, 0, bz], [ax, 0, az], [ax, 1, az], [bx, 1, bz]] : [[ax, 0, az], [bx, 0, bz], [bx, 1, bz], [ax, 1, az]];
      for (let c = 0; c < 4; c++) { const p = P4[c]; const u = (side ? (c === 0 || c === 3 ? 1 : 0) : (c === 1 || c === 2 ? 1 : 0)); V[o++] = x + p[0] + jx; V[o++] = y + p[1] * sc; V[o++] = z + p[2] + jz; V[o++] = u; V[o++] = -p[1]; V[o++] = t[1]; V[o++] = (p[1] ? L1 : L0) + cl; }
      buf.nv = o; buf.n += 4; quadI(buf);
    }
    return;
  }
  // hộp: cột (rộng 6/16) hoặc đèn lồng (rộng 8/16, cao 10/16); nối cột với hàng xóm cùng loại bằng thanh ngang
  const lan = kind === 3, r = lan ? 0.25 : 0.19, x0 = x + 0.5 - r, z0 = z + 0.5 - r, x1 = x + 0.5 + r, z1 = z + 0.5 + r, y1 = y + (lan ? 0.62 : 1);
  box(buf, x0, y, z0, x1, y1, z1, t, glow, cl);
  if (lan) { box(buf, x + 0.31, y1, z + 0.31, x + 0.69, y1 + 0.08, z + 0.69, [t[2], t[2], t[2]], 0); return; }
  // thanh ngang của hàng rào (chỉ +x, +z để không vẽ trùng)
  if (pad[pi + 1] === bl) { box(buf, x1, y + 0.55, z + 0.44, x + 1.5 - r, y + 0.72, z + 0.56, t, glow, cl); box(buf, x1, y + 0.2, z + 0.44, x + 1.5 - r, y + 0.36, z + 0.56, t, glow, cl); }
  if (pad[pi + P] === bl) { box(buf, x + 0.44, y + 0.55, z1, x + 0.56, y + 0.72, z + 1.5 - r, t, glow, cl); box(buf, x + 0.44, y + 0.2, z1, x + 0.56, y + 0.36, z + 1.5 - r, t, glow, cl); }
}
function box(buf, x0, y0, z0, x1, y1, z1, t, glow, cl = 0) {
  for (let f = 0; f < 6; f++) {
    buf.room(28, 6); const V = buf.v; let o = buf.nv; const P4 = BX[f], ax = f < 2 ? 'y' : f < 4 ? 'x' : 'z';
    for (let c = 0; c < 4; c++) {
      const X = P4[c * 3] ? x1 : x0, Y = P4[c * 3 + 1] ? y1 : y0, Z = P4[c * 3 + 2] ? z1 : z0;
      V[o++] = X; V[o++] = Y; V[o++] = Z; V[o++] = ax === 'z' ? X : ax === 'x' ? Z : X; V[o++] = ax === 'y' ? Z : -Y; V[o++] = t[f === 0 ? 0 : f === 1 ? 2 : 1]; V[o++] = glow ? 2 + BXS[f] * 0.3 : BXS[f] + cl;
    }
    buf.nv = o; buf.n += 4; const nn = BXN[f]; quadO(buf, nn[0], nn[1], nn[2]);
  }
}
