// Thủ Giường – dựng lưới khối theo đoạn 16³: gộp mặt tham lam + che khuất góc (AO)
// Không cấp phát trong vòng lặp nóng: chép đoạn + viền 1 ô vào mảng đệm 18³, ghi đỉnh vào bộ đệm dùng lại.
import { BLOCKS } from './data.js';
import { CS } from './world.js';

// bảng tra nhanh thuộc tính khối
const OPA = new Uint8Array(256), TRN = new Uint8Array(256), MES = new Uint8Array(256), GLO = new Uint8Array(256), GLS = new Uint8Array(256), LOW = new Uint8Array(256);
const TT = new Int32Array(256 * 3); // ô vân [trên, cạnh, dưới]
for (let i = 0; i < BLOCKS.length; i++) {
  const k = BLOCKS[i]; if (!k || k.air) continue;
  MES[i] = k.nomesh || k.low ? 0 : 1; TRN[i] = k.glass || k.cut ? 1 : 0; OPA[i] = MES[i] && !TRN[i] ? 1 : 0; GLO[i] = k.glow ? 1 : 0; GLS[i] = k.glass ? 1 : 0; LOW[i] = k.low && !k.nomesh ? 1 : 0;
  TT[i * 3] = k.t[0]; TT[i * 3 + 1] = k.t[1]; TT[i * 3 + 2] = k.t[2];
}
const P = CS + 2, PP = P * P;
const pad = new Uint8Array(P * P * P); // đệm có viền
const STR = [1, PP, P]; // bước theo trục x, y, z trong đệm
const mask = new Int32Array(CS * CS);
const AOF = [0.5, 0.68, 0.84, 1];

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
const OPQ = new Buf(), TRB = new Buf();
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
  return true;
}

export function meshChunk(w, cx, cy, cz) {
  const ox = cx * CS, oy = cy * CS, oz = cz * CS;
  if (oy + CS > w.sy || empty(w, ox, oy, oz) || !fill(w, ox, oy, oz)) return null;
  OPQ.reset(); TRB.reset();
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3, v = (d + 2) % 3;
    const sd = STR[d], su = STR[u], sv = STR[v];
    for (let s = -1; s <= 1; s += 2) {
      const sn = s * sd; const ti = d === 1 ? (s > 0 ? 0 : 2) : 1;
      for (let i = 0; i < CS; i++) {
        // tạo mặt nạ
        let cnt = 0;
        for (let b = 0; b < CS; b++) {
          for (let a = 0; a < CS; a++) {
            const o = O0 + i * sd + a * su + b * sv;
            const bl = pad[o]; let key = 0;
            if (bl && MES[bl]) {
              const q = o + sn; const nb = pad[q];
              if (!(OPA[nb] || (nb === bl && TRN[bl]))) {
                let ao = 0, uni = true, first = -1;
                if (GLS[bl]) ao = 0xff;
                else {
                  for (let c = 0; c < 4; c++) {
                    const du = (c === 1 || c === 2) ? su : -su, dv = c >= 2 ? sv : -sv;
                    const s1 = OPA[pad[q + du]], s2 = OPA[pad[q + dv]], s3 = OPA[pad[q + du + dv]];
                    const val = (s1 && s2) ? 0 : 3 - (s1 + s2 + s3);
                    if (first < 0) first = val; else if (val !== first) uni = false;
                    ao |= val << (c * 2);
                  }
                }
                key = 1 + TT[bl * 3 + ti] + (ao << 8) + (uni ? 0 : 1 << 16) + (TRN[bl] && GLS[bl] ? 1 << 17 : 0) + (GLO[bl] ? 1 << 18 : 0);
                cnt++;
              }
            }
            mask[b * CS + a] = key;
          }
        }
        if (!cnt) continue;
        // gộp tham lam
        for (let b = 0; b < CS; b++) for (let a = 0; a < CS;) {
          const key = mask[b * CS + a]; if (!key) { a++; continue; }
          let wd = 1, ht = 1;
          if (!(key & (1 << 16))) {
            while (a + wd < CS && mask[b * CS + a + wd] === key) wd++;
            outer: while (b + ht < CS) { for (let k = 0; k < wd; k++) if (mask[(b + ht) * CS + a + k] !== key) break outer; ht++; }
          }
          for (let y2 = 0; y2 < ht; y2++) for (let x2 = 0; x2 < wd; x2++) mask[(b + y2) * CS + a + x2] = 0;
          emit(key & (1 << 17) ? TRB : OPQ, key, d, s, i, a, b, wd, ht, ox, oy, oz);
          a += wd;
        }
      }
    }
  }
  // khối thấp (bẫy): hộp đơn giản
  for (let y = 0; y < CS; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const bl = pad[(y + 1) * PP + (z + 1) * P + x + 1]; if (!bl || !LOW[bl]) continue;
    const k = BLOCKS[bl]; lowBox(OPQ, ox + x, oy + y, oz + z, k.low, k.t);
  }
  return { opq: OPQ.pack(), trn: TRB.pack() };
}
function emit(buf, key, d, s, i, a, b, wd, ht, ox, oy, oz) {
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
    V[o++] = X; V[o++] = Y; V[o++] = Z; V[o++] = tu; V[o++] = tv; V[o++] = tile; V[o++] = glow ? 2 + shade * 0.3 : shade * AOF[aov];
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
function lowBox(buf, x, y, z, h, t) {
  for (const f of LB) {
    buf.room(28, 6); const base = buf.n; const V = buf.v; let o = buf.nv; const P4 = f[0];
    for (let c = 0; c < 4; c++) { const X = x + P4[c * 3], Y = y + P4[c * 3 + 1] * h, Z = z + P4[c * 3 + 2]; const tu = f[3] === 'z' ? X : f[3] === 'x' ? Z : X; const tv = f[3] === 'y' ? Z : -Y; V[o++] = X; V[o++] = Y; V[o++] = Z; V[o++] = tu; V[o++] = tv; V[o++] = t[f[1]]; V[o++] = f[2]; }
    buf.nv = o; buf.n += 4; const I = buf.i; let j = buf.ni; I[j++] = base; I[j++] = base + 1; I[j++] = base + 2; I[j++] = base; I[j++] = base + 2; I[j++] = base + 3; buf.ni = j;
  }
}
