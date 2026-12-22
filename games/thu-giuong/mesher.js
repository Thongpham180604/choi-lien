// Thủ Giường – dựng lưới khối theo đoạn 16³: gộp mặt tham lam + che khuất góc (AO)
// Không cấp phát trong vòng lặp nóng: chép đoạn + viền 1 ô vào mảng đệm 18³, ghi đỉnh vào bộ đệm dùng lại.
import { B, BLOCKS } from './data.js';
import { CS } from './world.js';
import { worldLight } from './light.js';

// bảng tra nhanh thuộc tính khối
const OPA = new Uint8Array(256), TRN = new Uint8Array(256), MES = new Uint8Array(256), GLO = new Uint8Array(256), GLS = new Uint8Array(256), LOW = new Uint8Array(256);
const SHP = new Uint8Array(256), CUT = new Uint8Array(256), SWY = new Uint8Array(256); // [world] CUT: khối cắt alpha (lá, cây cỏ) → bộ đệm riêng để phần đặc vẽ không cần discard (early-Z)
// 1 = chữ thập (cây cỏ), 2 = cột mảnh, 3 = đèn lồng
const TT = new Int32Array(256 * 3); // ô vân [trên, cạnh, dưới]
for (let i = 0; i < BLOCKS.length; i++) {
  const k = BLOCKS[i]; if (!k || k.air) continue;
  SHP[i] = k.shape === 'cross' ? 1 : k.shape === 'post' ? 2 : k.shape === 'lantern' ? 3 : 0;
  MES[i] = k.nomesh || k.low || SHP[i] ? 0 : 1; CUT[i] = k.cut && !k.glass && !SHP[i] ? 1 : 0; TRN[i] = k.glass || k.cut ? 1 : 0; OPA[i] = MES[i] && !TRN[i] ? 1 : 0; GLO[i] = k.glow ? 1 : 0; GLS[i] = k.glass ? 1 : 0; LOW[i] = k.low && !k.nomesh ? 1 : 0;
  SWY[i] = SHP[i] === 1 && !k.glow && i !== B.LOLLI ? 1 : 0; // [tgB] cây cỏ đung đưa theo gió (đỉnh quad lắc trong shader đỉnh)
  TT[i * 3] = k.t[0]; TT[i * 3 + 1] = k.t[1]; TT[i * 3 + 2] = k.t[2];
}
const P = CS + 2, PP = P * P;
const pad = new Uint8Array(P * P * P); // đệm có viền
const STR = [1, PP, P]; // bước theo trục x, y, z trong đệm
const mask = new Int32Array(CS * CS);
const occ = new Uint8Array(3 * CS), lo = [0, 0, 0], hi = [0, 0, 0]; // [world] lớp có khối theo trục x/y/z → bỏ qua lớp trống (đoạn thưa: thác, cây, đảo nhỏ)
const AOF = [0.5, 0.68, 0.84, 1];
// [tgB] mã mặt gói vào aTile: aTile = ô + 256·mã · mã 0..5 = pháp tuyến (+x,−x,+y,−y,+z,−z), 6 = gốc cây cỏ, 7 = ngọn cây cỏ (lắc),
// +8 = lá (rung nhẹ). Trình đổ bóng tự giải mã → có pháp tuyến chính xác cho ánh nắng theo hướng ở mọi mức đồ hoạ.
export const FACE_CODE = (d, s) => d * 2 + (s > 0 ? 0 : 1);
const BXC = [2, 3, 1, 0, 5, 4]; // mã mặt theo thứ tự BX/LB (trên, dưới, −x, +x, −z, +z)
// [tggfx] ánh sáng khối mềm (light.js: trường sáng toàn thế giới): vũng sáng màu quanh đèn, làm mượt theo đỉnh như AO.
// Giá trị sáng đỉnh = nền (0..2.3) + 8·(mức 0..36 + 64·màu) – trình đổ bóng địa hình tự giải mã.
export { LEM as LIGHT_LEM, LHU as LIGHT_HUE } from './light.js';
const lpad = new Uint8Array(P * P * P), hpad = new Uint8Array(P * P * P); // mức sáng + màu, cùng bố cục với pad
const lmask = new Int32Array(CS * CS);
let lit = false;
function lightPad(w, ox, oy, oz) {
  const lf = worldLight(w), lh = w._lh, sx = w.sx, sy = w.sy, sz = w.sz; let any = 0;
  const x0 = ox - 1 >= 0, x1 = ox + CS < sx;
  for (let y = -1; y <= CS; y++) { const Y = oy + y;
    for (let z = -1; z <= CS; z++) { const Z = oz + z, o = (y + 1) * PP + (z + 1) * P;
      if (Y < 0 || Y >= sy || Z < 0 || Z >= sz) { lpad.fill(0, o, o + P); continue; }
      const row = (Y * sz + Z) * sx + ox;
      for (let x = 0; x < CS; x++) { const v = lf[row + x]; lpad[o + 1 + x] = v; if (v) { any = 1; hpad[o + 1 + x] = lh[row + x]; } }
      const a = x0 ? lf[row - 1] : 0, b = x1 ? lf[row + CS] : 0; lpad[o] = a; lpad[o + P - 1] = b; if (a) { any = 1; hpad[o] = lh[row - 1]; } if (b) { any = 1; hpad[o + P - 1] = lh[row + CS]; }
    } }
  return any === 1;
}
// mức sáng (0..60) + màu của một ô (toạ độ trong đoạn) – dùng cho cây cỏ / cột / hộp thấp
function cellLight(x, y, z) { if (!lit) return 0; const o = (y + 1) * PP + (z + 1) * P + x + 1; const l = lpad[o]; return l > 4 ? 8 * (l * 4 - 16 + 64 * hpad[o]) : 0; }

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
      for (let k = 0; k < CS; k++) pad[o + 1 + k] = d[row + k];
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
  lit = lightPad(w, ox, oy, oz);
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3, v = (d + 2) % 3;
    const sd = STR[d], su = STR[u], sv = STR[v];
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
                  const l0 = lpad[q];
                  let best = l0, hu = hpad[q];
                  for (let c = 0; c < 4; c++) {
                    const du = (c === 1 || c === 2) ? su : -su, dv = c >= 2 ? sv : -sv;
                    const o1 = OPA[pad[q + du]], o2 = OPA[pad[q + dv]], o3 = OPA[pad[q + du + dv]];
                    let sum = l0, n = 1; if (!o1) { const l = lpad[q + du]; sum += l; n++; if (l > best) { best = l; hu = hpad[q + du]; } } if (!o2) { const l = lpad[q + dv]; sum += l; n++; if (l > best) { best = l; hu = hpad[q + dv]; } }
                    if (!(o1 && o2) && !o3) { const l = lpad[q + du + dv]; sum += l; n++; if (l > best) { best = l; hu = hpad[q + du + dv]; } }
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
  const tile = ((key - 1) & 0xff) + 256 * (d * 2 + (s > 0 ? 0 : 1) + (key & (1 << 19) ? 8 : 0)), ao = (key >> 8) & 0xff, glow = key & (1 << 18);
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
  for (let fi = 0; fi < 6; fi++) { const f = LB[fi];
    buf.room(28, 6); const base = buf.n; const V = buf.v; let o = buf.nv; const P4 = f[0];
    for (let c = 0; c < 4; c++) { const X = x + P4[c * 3], Y = y + P4[c * 3 + 1] * h, Z = z + P4[c * 3 + 2]; const tu = f[3] === 'z' ? X : f[3] === 'x' ? Z : X; const tv = f[3] === 'y' ? Z : -Y; V[o++] = X; V[o++] = Y; V[o++] = Z; V[o++] = tu; V[o++] = tv; V[o++] = t[f[1]] + 256 * BXC[fi]; V[o++] = f[2] + cl; }
    buf.nv = o; buf.n += 4; const nn = BXN[fi]; quadO(buf, nn[0], nn[1], nn[2]);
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
      for (let c = 0; c < 4; c++) { const p = P4[c]; const u = (side ? (c === 0 || c === 3 ? 1 : 0) : (c === 1 || c === 2 ? 1 : 0)); V[o++] = x + p[0] + jx; V[o++] = y + p[1] * sc; V[o++] = z + p[2] + jz; V[o++] = u; V[o++] = -p[1]; V[o++] = t[1] + 256 * (p[1] && SWY[bl] ? 7 : 6); V[o++] = (p[1] ? L1 : L0) + cl; }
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
      V[o++] = X; V[o++] = Y; V[o++] = Z; V[o++] = ax === 'z' ? X : ax === 'x' ? Z : X; V[o++] = ax === 'y' ? Z : -Y; V[o++] = t[f === 0 ? 0 : f === 1 ? 2 : 1] + 256 * BXC[f]; V[o++] = glow ? 2 + BXS[f] * 0.3 : BXS[f] + cl;
    }
    buf.nv = o; buf.n += 4; const nn = BXN[f]; quadO(buf, nn[0], nn[1], nn[2]);
  }
}
