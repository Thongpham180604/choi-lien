// Thủ Giường – dựng lưới khối theo đoạn 16³: gộp mặt tham lam + che khuất góc (AO)
import { BLOCKS } from './data.js';
import { CS } from './world.js';

const SHADE = [0.78, 0.78, 1.0, 0.52, 0.64, 0.64]; // -X +X ... đặt theo [d][s]
// bảng tra nhanh thuộc tính khối
const OPA = new Uint8Array(256), TRN = new Uint8Array(256), MES = new Uint8Array(256), GLO = new Uint8Array(256), GLS = new Uint8Array(256);
for (let i = 0; i < BLOCKS.length; i++) { const k = BLOCKS[i]; if (!k || k.air) continue; MES[i] = k.nomesh || k.low ? 0 : 1; TRN[i] = k.glass || k.cut ? 1 : 0; OPA[i] = MES[i] && !TRN[i] ? 1 : 0; GLO[i] = k.glow ? 1 : 0; GLS[i] = k.glass ? 1 : 0; }

class Buf { constructor() { this.v = []; this.i = []; this.n = 0; } }
export function meshChunk(w, cx, cy, cz) {
  const ox = cx * CS, oy = cy * CS, oz = cz * CS;
  const opq = new Buf(), trn = new Buf();
  const g = (x, y, z) => w.get(x, y, z);
  const mask = new Int32Array(CS * CS);
  const p = [0, 0, 0], q = [0, 0, 0];
  let any = false;
  // nhanh: đoạn trống?
  for (let y = oy; y < oy + CS && !any; y++) for (let z = oz; z < oz + CS && !any; z++) for (let x = ox; x < ox + CS; x++) if (w.d[(y * w.sz + z) * w.sx + x]) { any = true; break; }
  if (!any) return null;
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3, v = (d + 2) % 3;
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < CS; i++) {
        // tạo mặt nạ
        let cnt = 0;
        for (let b = 0; b < CS; b++) for (let a = 0; a < CS; a++) {
          p[d] = i; p[u] = a; p[v] = b;
          const X = ox + p[0], Y = oy + p[1], Z = oz + p[2];
          const bl = g(X, Y, Z); let key = 0;
          if (bl && MES[bl]) {
            q[0] = X; q[1] = Y; q[2] = Z; q[d] += s;
            const nb = g(q[0], q[1], q[2]);
            if (!(OPA[nb] || (nb === bl && TRN[bl]))) {
              // AO 4 góc
              let ao = 0, uni = true, first = -1;
              for (let c = 0; c < 4; c++) {
                const du = (c === 1 || c === 2) ? 1 : -1, dv = (c >= 2) ? 1 : -1;
                const r1 = [q[0], q[1], q[2]]; r1[u] += du; const s1 = OPA[g(r1[0], r1[1], r1[2])];
                const r2 = [q[0], q[1], q[2]]; r2[v] += dv; const s2 = OPA[g(r2[0], r2[1], r2[2])];
                const r3 = [q[0], q[1], q[2]]; r3[u] += du; r3[v] += dv; const s3 = OPA[g(r3[0], r3[1], r3[2])];
                const val = (s1 && s2) ? 0 : 3 - (s1 + s2 + s3);
                if (first < 0) first = val; else if (val !== first) uni = false;
                ao |= val << (c * 2);
              }
              if (GLS[bl]) { ao = 0xff; uni = true; }
              const k = BLOCKS[bl]; const tile = d === 1 ? (s > 0 ? k.t[0] : k.t[2]) : k.t[1];
              key = 1 + tile + (ao << 8) + (uni ? 0 : 1 << 16) + (TRN[bl] && GLS[bl] ? 1 << 17 : 0) + (GLO[bl] ? 1 << 18 : 0);
              cnt++;
            }
          }
          mask[b * CS + a] = key;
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
          emit(key & (1 << 17) ? trn : opq, key, d, s, i, a, b, wd, ht, ox, oy, oz);
          a += wd;
        }
      }
    }
  }
  // khối thấp (bẫy): hộp đơn giản
  for (let y = oy; y < oy + CS; y++) for (let z = oz; z < oz + CS; z++) for (let x = ox; x < ox + CS; x++) {
    const bl = g(x, y, z); if (!bl) continue; const k = BLOCKS[bl]; if (!k.low || k.nomesh) continue;
    lowBox(opq, x, y, z, k.low, k.t);
  }
  return { opq: pack(opq), trn: pack(trn) };
}
const AOF = [0.5, 0.68, 0.84, 1];
function emit(buf, key, d, s, i, a, b, wd, ht, ox, oy, oz) {
  const tile = (key - 1) & 0xff, ao = (key >> 8) & 0xff, glow = key & (1 << 18);
  const u = (d + 1) % 3, v = (d + 2) % 3;
  const shade = d === 1 ? (s > 0 ? 1.0 : 0.5) : d === 0 ? 0.8 : 0.66;
  const base = buf.n; const pos = [0, 0, 0];
  const L = [];
  for (let c = 0; c < 4; c++) {
    const cu = (c === 1 || c === 2) ? 1 : 0, cv = c >= 2 ? 1 : 0;
    pos[d] = i + (s > 0 ? 1 : 0); pos[u] = a + cu * wd; pos[v] = b + cv * ht;
    const X = ox + pos[0], Y = oy + pos[1], Z = oz + pos[2];
    // toạ độ vân: mặt cạnh: ngang theo x hoặc z, dọc = -y
    let tu, tv;
    if (d === 1) { tu = X; tv = Z; } else if (d === 0) { tu = Z * s; tv = -Y; } else { tu = -X * s; tv = -Y; }
    const aov = ao === 0xff ? 3 : (ao >> (c * 2)) & 3;
    const l = glow ? 2 + shade * 0.3 : shade * AOF[aov];
    L.push(aov);
    buf.v.push(X, Y, Z, tu, tv, tile, l);
  }
  buf.n += 4;
  // hướng tam giác: s quyết định chiều quay mặt; lật đường chéo theo AO
  const flip = L[0] + L[2] < L[1] + L[3];
  let idx = flip ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3];
  if (s < 0) idx = [idx[0], idx[2], idx[1], idx[3], idx[5], idx[4]];
  for (const k of idx) buf.i.push(base + k);
}
function lowBox(buf, x, y, z, h, t) {
  const F = [
    [[0, h, 0], [0, h, 1], [1, h, 1], [1, h, 0], t[0], 1.0, 'y'],
    [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1], t[2], 0.5, 'y'],
    [[0, 0, 0], [0, 0, 1], [0, h, 1], [0, h, 0], t[1], 0.8, 'x'],
    [[1, 0, 1], [1, 0, 0], [1, h, 0], [1, h, 1], t[1], 0.8, 'x'],
    [[1, 0, 0], [0, 0, 0], [0, h, 0], [1, h, 0], t[1], 0.66, 'z'],
    [[0, 0, 1], [1, 0, 1], [1, h, 1], [0, h, 1], t[1], 0.66, 'z'],
  ];
  for (const f of F) {
    const base = buf.n;
    for (let c = 0; c < 4; c++) { const P = f[c]; const X = x + P[0], Y = y + P[1], Z = z + P[2]; const tu = f[6] === 'y' ? X : f[6] === 'x' ? Z : X; const tv = f[6] === 'y' ? Z : -Y; buf.v.push(X, Y, Z, tu, tv, f[4], f[5]); }
    buf.n += 4; buf.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}
function pack(b) { if (!b.n) return null; return { v: new Float32Array(b.v), i: new Uint16Array(b.i), n: b.i.length }; }
