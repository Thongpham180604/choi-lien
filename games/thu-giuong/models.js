// Thủ Giường – dựng lưới mô hình: hộp có UV da, vật phẩm ép khối từ pixel, khối, giường
import { sprite, SKIN_UV, LID_UV, PAD_UV, WHITE_UV } from './atlas.js';
import { BLOCKS, B, ITEMS, TEAMS, TIER_COL } from './data.js';

const WT = [(15 * 16 + 8) / 256, (15 * 16 + 8) / 256]; // điểm trắng trong atlas
export class MB { // bộ dựng lưới: 11 float/đỉnh
  constructor() { this.v = []; this.i = []; this.n = 0; }
  quad(a, b, c, d, n, uv, col = [1, 1, 1]) { // a=trên-trái b=trên-phải c=dưới-phải d=dưới-trái; uv=[u0,v0,u1,v1]
    const base = this.n; const U = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    [a, b, c, d].forEach((p, k) => this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], U[k][0], U[k][1], col[0], col[1], col[2]));
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3); this.n += 4;
  }
  // hộp với từng mặt: f(face) -> {uv, col}
  box(x0, y0, z0, x1, y1, z1, f) {
    const F = {
      front: [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0], [0, 0, -1]],
      back: [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1], [0, 0, 1]],
      right: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [1, 0, 0]],
      left: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0], [-1, 0, 0]],
      top: [[x1, y1, z1], [x0, y1, z1], [x0, y1, z0], [x1, y1, z0], [0, 1, 0]],
      bottom: [[x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [0, -1, 0]],
    };
    for (const k in F) { const r = f(k); if (!r) continue; const q = F[k]; this.quad(q[0], q[1], q[2], q[3], q[4], r.uv, r.col); }
  }
  build() { return { v: new Float32Array(this.v), i: new Uint16Array(this.i) }; }
}
// UV theo bố cục da (64×64, ảnh 1 ô) → 0..1 của ô
export function skinBox(mb, x0, y0, z0, x1, y1, z1, key, inflate = 0, mask = null) {
  const [u, v, w, h, d] = SKIN_UV[key]; const S = 64;
  const R = { top: [u + d, v, w, d], bottom: [u + d + w, v, w, d], right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + d + w + d, v + d, w, h] };
  const e = 0.02 / S;
  mb.box(x0 - inflate, y0 - inflate, z0 - inflate, x1 + inflate, y1 + inflate, z1 + inflate, (k) => { if (mask && !mask(key, k)) return null; const r = R[k]; return { uv: [(r[0] + e) / S, (r[1] + e) / S, (r[0] + r[2] - e) / S, (r[1] + r[3] - e) / S] }; });
}
// mô hình nhân vật: 1 px = P đơn vị; các phần có gốc xoay tại 0. Mỗi phần = lớp trong + lớp ngoài phồng (áo khoác/giáp) trong 1 lưới → 1 lệnh vẽ.
export const PX = 1.8 / 32;
const uvRect = (r) => { const e = 0.02; return [(r[0] + e) / 64, (r[1] + e) / 64, (r[0] + r[2] - e) / 64, (r[1] + r[3] - e) / 64]; };
// mask(key, mặt): lớp ngoài chỉ dựng mặt có điểm ảnh (theo bộ trang phục)
// gộp lưới phụ kiện (màu đỉnh) vào lưới phần cơ thể, UV trỏ vào điểm trắng của da
function mergeAcc(a, b) {
  if (!b) return a; const v = new Float32Array(a.v.length + b.v.length); v.set(a.v); v.set(b.v, a.v.length);
  for (let j = a.v.length; j < v.length; j += 11) { v[j + 6] = WHITE_UV[0]; v[j + 7] = WHITE_UV[1]; }
  const n0 = a.v.length / 11, i = new Uint16Array(a.i.length + b.i.length); i.set(a.i); for (let k = 0; k < b.i.length; k++) i[a.i.length + k] = b.i[k] + n0; return { v, i };
}
// acc: { head, body } lưới phụ kiện (buildAccessory) – gộp luôn để không tốn thêm lệnh vẽ
export function buildCharacter(mask = null, acc = null) {
  const P = PX, parts = {}, O = 0.3 * P;
  const mk = (fn) => { const mb = new MB(); fn(mb); return mb.build(); };
  const limb = (mb, k, k2, y0, y1) => { skinBox(mb, -2 * P, y0, -2 * P, 2 * P, y1, 2 * P, k); skinBox(mb, -2 * P, y0, -2 * P, 2 * P, y1, 2 * P, k2, O, mask); };
  // miếng giáp vai (lệch ra ngoài vai)
  const pad = (mb, sd) => { const uv = uvRect(PAD_UV); const xi = sd > 0 ? -1.4 * P : -3.1 * P, xo = sd > 0 ? 3.1 * P : 1.4 * P; mb.box(xi, -1.8 * P, -2.9 * P, xo, 3.0 * P, 2.9 * P, () => ({ uv })); };
  parts.head = mergeAcc(mk((mb) => { skinBox(mb, -4 * P, 0, -4 * P, 4 * P, 8 * P, 4 * P, 'head'); skinBox(mb, -4 * P, 0, -4 * P, 4 * P, 8 * P, 4 * P, 'hat', 0.5 * P, mask); }), acc && acc.head);
  parts.body = mergeAcc(mk((mb) => { skinBox(mb, -4 * P, 0, -2 * P, 4 * P, 12 * P, 2 * P, 'body'); skinBox(mb, -4 * P, 0, -2 * P, 4 * P, 12 * P, 2 * P, 'body2', O, mask); }), acc && acc.body);
  parts.arm = mk((mb) => limb(mb, 'arm', 'arm2', -10 * P, 2 * P));
  parts.larm = mk((mb) => limb(mb, 'larm', 'larm2', -10 * P, 2 * P));
  parts.armA = mk((mb) => { limb(mb, 'arm', 'arm2', -10 * P, 2 * P); pad(mb, 1); });
  parts.larmA = mk((mb) => { limb(mb, 'larm', 'larm2', -10 * P, 2 * P); pad(mb, -1); });
  parts.leg = mk((mb) => limb(mb, 'leg', 'leg2', -12 * P, 0));
  parts.lleg = mk((mb) => limb(mb, 'lleg', 'lleg2', -12 * P, 0));
  // mí mắt (chớp/nheo): mặt phẳng ngay trước mặt, hàng mắt 3–4
  parts.lid = mk((mb) => { const z = -4 * P - 0.04 * P; mb.quad([4 * P, 5 * P, z], [-4 * P, 5 * P, z], [-4 * P, 3 * P, z], [4 * P, 3 * P, z], [0, 0, -1], uvRect(LID_UV)); });
  return parts;
}
// phụ kiện 3D theo trang phục (gắn vào đầu / thân): voxel 1 = PX, voxel (x,y,z) chiếm [x, x+1]·PX; đầu: x,z ∈ [-4,4), y ∈ [0,8); thân: x ∈ [-4,4), y ∈ [0,12), z ∈ [-2,2)
export function buildAccessory(skin, team) {
  const T = TEAMS[team] ? TEAMS[team].col : '#e5484d'; const H = new Vox(), Bd = new Vox();
  const disc = (V, y, r, col, hole = -1) => { for (let x = -Math.ceil(r) - 1; x <= Math.ceil(r); x++) for (let z = -Math.ceil(r) - 1; z <= Math.ceil(r); z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d <= r && d > hole) V.set(x, y, z, typeof col === 'function' ? col(x, z, d) : col); } };
  switch (skin) {
    case 'farmer': for (let i = 0; i < 6; i++) disc(H, 7 + i, 7.2 - i * 1.35, (x, z, d) => (i === 1 && d > 3.2 ? T : (x + z + i) % 3 === 0 ? '#c9ad5a' : '#e6cf80')); break;
    case 'mage': disc(H, 8, 6.2, (x, z, d) => (d > 5.2 ? '#3a2a72' : '#4a3a8a')); for (let i = 0; i < 9; i++) disc(H, 9 + i, 4.1 - i * 0.42, i === 0 ? '#ffd24a' : '#4a3a8a'); H.set(0, 18, 1, '#ffd24a'); break;
    case 'northman': for (const sd of [1, -1]) { const P0 = [[5, 5], [6, 6], [6, 7], [7, 8], [7, 9], [7, 10], [6, 11]]; P0.forEach(([x, y], i) => { const xx = sd > 0 ? x - 1 : -x; H.set(xx, y, -1, i > 4 ? '#ffffff' : '#ece2c4'); H.set(xx, y, 0, i > 4 ? '#f4f0e4' : '#d8ccaa'); }); } break;
    case 'monarch': for (let a = 0; a < 20; a++) { const an = a / 20 * 6.283; const x = Math.round(Math.cos(an) * 4.2 - 0.5), z = Math.round(Math.sin(an) * 4.2 - 0.5); H.set(x, 8, z, '#e8b830'); H.set(x, 9, z, '#ffd24a'); if (a % 4 === 0) { H.set(x, 10, z, '#ffd24a'); H.set(x, 11, z, '#fff0a0'); } } H.set(-1, 9, -5, '#e0405a'); H.set(0, 9, -5, '#e0405a'); break;
    case 'seraph': for (let a = 0; a < 28; a++) { const an = a / 28 * 6.283; H.set(Math.round(Math.cos(an) * 3.6 - 0.5), 11, Math.round(Math.sin(an) * 3.6 - 0.5), '#fff27a'); } break;
    case 'cat': for (const sd of [-1, 1]) { const x0 = sd > 0 ? 1 : -4; H.box(x0, 8, -2, x0 + 2, 8, 0, '#26232a'); H.box(x0 + (sd > 0 ? 0 : 1), 9, -2, x0 + (sd > 0 ? 1 : 2), 9, -1, '#26232a'); H.set(x0 + (sd > 0 ? 0 : 2), 10, -2, '#26232a'); H.set(x0 + 1, 8, -3, '#ff9ab0'); } break;
    case 'bear': case 'panda': { const c = skin === 'bear' ? '#6a4226' : '#1e1e22'; for (const x0 of [-5, 2]) { H.box(x0, 7, -1, x0 + 2, 9, 0, c); H.set(x0 + 1, 8, -2, skin === 'bear' ? '#c99a6a' : '#3a3a40'); } break; }
    case 'chef': for (let i = 0; i < 6; i++) disc(H, 8 + i, i < 2 ? 4.1 : 4.6 + (i === 4 ? 0.4 : 0), (x, z) => ((x + z + i) % 4 === 0 ? '#e8e8e4' : '#ffffff')); break;
    case 'robot': H.box(-1, 8, -1, 0, 10, 0, '#6c7684'); H.box(-1, 11, -1, 0, 12, 0, T); break;
    case 'dragon': for (const sd of [1, -1]) for (let i = 0; i < 5; i++) { const x = sd > 0 ? 2 : -3; H.set(x, 8 + (i >> 1), 1 + i, i > 2 ? '#fffbe8' : '#e8e0c0'); } break;
    case 'pirate': disc(H, 8, 5.6, (x, z, d) => (d > 4.8 ? '#121216' : '#1e1e24')); disc(H, 9, 4.4, '#1e1e24'); disc(H, 10, 3.2, '#1e1e24'); H.set(-1, 10, -4, '#f0f0f0'); H.set(0, 10, -4, '#f0f0f0'); H.set(-1, 9, -5, T); H.set(0, 9, -5, T); break;
    case 'knight': for (let z = -2; z <= 4; z++) { const h = z < 0 ? 2 : z < 3 ? 3 : 2; H.box(-1, 8, z, 0, 8 + h, z, (x, y) => (y > 8 + h - 1 ? T : y === 8 ? '#9aa0a8' : T)); } break;
    case 'neon': for (const [x, z, h] of [[-3, -2, 3], [0, -3, 4], [2, -1, 3], [-2, 1, 4], [1, 2, 3], [-1, -1, 2]]) H.box(x, 8, z, x + 1, 8 + h - 1, z + 1, (xx, y) => (y >= 8 + h - 1 ? '#ffb0f0' : '#ff3ad0')); break;
    case 'warrior': H.box(-2, 6, 4, 1, 8, 5, '#1a1412'); H.box(-1, 9, 4, 0, 9, 5, '#2a2018'); H.set(-1, 7, 6, T); H.set(0, 7, 6, T); break;
    case 'frost': for (const [x, h] of [[-4, 2], [-2, 3], [0, 4], [1, 4], [3, 3], [5, 2]]) { const xx = x > 0 ? x - 1 : x; H.box(xx, 8, -4, xx, 8 + h - 1, -4, (a, y) => (y === 8 + h - 1 ? '#ffffff' : '#9ae4ff')); } break;
    case 'sandking': for (const sd of [-1, 1]) { const x = sd > 0 ? 4 : -5; for (let y = -3; y <= 7; y++) for (let z = -3; z <= 2; z++) if (y > 0 || z < 1) H.set(x, y, z, (y & 1) ? '#ffd24a' : T); } break;
    case 'phantom': H.box(-2, 8, -1, 1, 8, 3, '#2a2a40'); H.box(-1, 9, 1, 0, 9, 4, '#2a2a40'); H.set(-1, 10, 4, '#2a2a40'); break;
    case 'diver': for (const z of [-5]) { H.box(-3, 1, z, 2, 6, z, (x, y) => (x === -3 || x === 2 || y === 1 || y === 6 ? '#e0a850' : null)); } H.box(-1, 8, -1, 0, 9, 0, '#e0a850'); break;
    case 'scout': Bd.box(-3, 3, 2, 2, 10, 3, (x, y) => (y === 10 ? '#9a7044' : y === 6 ? T : '#7a5634')); Bd.box(-2, 4, 4, 1, 6, 4, '#6a4a2e'); Bd.box(-3, 1, 2, 2, 2, 3, '#e6e0d0'); break;
    case 'astro': Bd.box(-3, 2, 2, 2, 10, 3, (x, y) => (y === 10 ? '#ffffff' : x === -3 || x === 2 ? '#c8ccd4' : '#dfe3ea')); Bd.set(-2, 8, 4, T); Bd.set(1, 8, 4, T); break;
    case 'diver_': break;
  }
  const out = (V) => (V.m.size ? V.mesh(PX, 0.06, 0.5, 0.5, 0.5) : null);
  return { head: out(H), body: out(Bd) };
}
// [w31gfx] áo choàng sau lưng (trang phục cấp cao): tấm vải 1 px, gốc xoay = mép trên sát vai sau (0,0,0), rủ xuống −y.
// voxel (x,y,z) chiếm [x,x+1]·PX; rộng 8 px ở vai → 10 px ở gấu; UV trỏ vào điểm trắng của da → vẽ chung kết cấu + uvt với nhân vật (không đổi trạng thái)
const CAPES = {
  knight: (T) => ({ main: T, dark: kc(T, 0.62), trim: '#c8ccd4', clasp: '#e8c65a', len: 15 }),
  frost: () => ({ main: '#9ae4ff', dark: '#5bb8e8', trim: '#ffffff', clasp: '#e6fbff', len: 16, flake: '#f4fdff', jag: true }),
  mage: () => ({ main: '#4a3a8a', dark: '#2e2460', trim: '#ffd24a', clasp: '#ffd24a', len: 16, flake: '#ffe78a' }),
  sandking: (T) => ({ main: T, dark: kc(T, 0.6), trim: '#ffd24a', clasp: '#ffd24a', len: 15, stripe: '#ffd24a' }),
  dragon: () => ({ main: '#a8242c', dark: '#5e1218', trim: '#e8b830', clasp: '#e8e0c0', len: 15, jag: true }),
  phantom: () => ({ main: '#2a2a40', dark: '#15151f', trim: '#4a3a7a', clasp: '#8a7ad8', len: 17, tatter: true }),
  monarch: () => ({ main: '#b0182a', dark: '#6e0e1a', trim: '#fbf8f0', clasp: '#ffd24a', len: 17, ermine: true }),
  seraph: () => ({ main: '#fbf8f0', dark: '#d8d2c0', trim: '#ffd24a', clasp: '#fff27a', len: 16 }),
};
export function buildCape(skin, team) {
  const f = CAPES[skin]; if (!f) return null;
  const T = TEAMS[team] ? TEAMS[team].col : '#e5484d', o = f(T), V = new Vox(), L = o.len;
  for (let r = 1; r <= L; r++) { // r = hàng thứ r tính từ vai (y = −r)
    const half = 4 + (r > L * 0.45 ? 1 : 0), y = -r;
    for (let x = -half; x < half; x++) {
      const edge = x === -half || x === half - 1, bottom = r >= L - 1;
      if (o.tatter && r >= L - 3 && hsh(x, r, 7) < (r - L + 4) * 0.28) continue; // gấu rách
      if (o.jag && r === L && (x & 1)) continue; // gấu răng cưa
      let c = (x + r) % 5 === 0 ? kc(o.main, 0.92) : o.main; // nếp vải
      if (Math.abs(x + 0.5) > half - 2.5 && !edge) c = kc(o.main, 0.86);
      if (o.stripe && (r % 5 === 2)) c = o.stripe;
      if (o.flake && hsh(x, r, 3) > 0.93 && r > 2 && r < L - 2) c = o.flake;
      if (edge) c = o.trim;
      if (bottom) c = o.ermine ? ((x + r) % 3 === 0 ? '#1a1a1e' : o.trim) : o.trim;
      if (o.ermine && edge && (r % 4 === 1)) c = '#1a1a1e';
      if (r === 1) c = o.dark;
      V.set(x, y, 0, c);
    }
  }
  V.set(-3, -1, -1, o.clasp); V.set(2, -1, -1, o.clasp); // khuy cài trên vai
  const m = V.mesh(PX, 0.05, 0.5, 0.5, 0.5);
  for (let j = 0; j < m.v.length; j += 11) { m.v[j + 6] = WHITE_UV[0]; m.v[j + 7] = WHITE_UV[1]; }
  return m;
}
// vật phẩm: ép khối hình pixel 16×16 thành lưới dày 1 px, kích thước 1×1
export function buildSprite(id, team = 0) {
  const Pm = sprite(id, team); const mb = new MB(); const s = 1 / 16, th = 1 / 16;
  const at = (x, y) => (x < 0 || y < 0 || x > 15 || y > 15) ? null : Pm[y * 16 + x];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const p = at(x, y); if (!p) continue; const col = [p[0] / 255, p[1] / 255, p[2] / 255];
    const x0 = x * s - 0.5, x1 = x0 + s, y1 = 0.5 - y * s, y0 = y1 - s, z0 = -th / 2, z1 = th / 2;
    mb.box(x0, y0, z0, x1, y1, z1, (k) => {
      if (k === 'left' && at(x - 1, y)) return null; if (k === 'right' && at(x + 1, y)) return null;
      if (k === 'top' && at(x, y - 1)) return null; if (k === 'bottom' && at(x, y + 1)) return null;
      return { uv: [WT[0], WT[1], WT[0], WT[1]], col };
    });
  }
  return mb.build();
}
const tileUV = (t, inset = 0.02) => { const u = (t % 16) * 16, v = (t >> 4) * 16; return [(u + inset) / 256, (v + inset) / 256, (u + 16 - inset) / 256, (v + 16 - inset) / 256]; };
export function buildBlock(blockId, tiles) {
  const t = tiles || BLOCKS[blockId].t; const mb = new MB();
  mb.box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, (k) => ({ uv: tileUV(k === 'top' ? t[0] : k === 'bottom' ? t[2] : t[1]) }));
  return mb.build();
}
export function buildCrack(stage) { const mb = new MB(); const e = 0.505; mb.box(-e, -e, -e, e, e, e, () => ({ uv: tileUV(40 + stage) })); return mb.build(); }
// giường 2 khối dọc +Z (0..1 × 0..2)
export function buildBed(team) {
  const mb = new MB(); const wood = tileUV(5), sheet = tileUV(TEAMS[team].sheet), pil = tileUV(54);
  const col = [1, 1, 1];
  // chân + khung
  for (const [x, z] of [[0.05, 0.05], [0.8, 0.05], [0.05, 1.8], [0.8, 1.8]]) mb.box(x, 0, z, x + 0.15, 0.2, z + 0.15, () => ({ uv: wood, col: [0.8, 0.7, 0.6] }));
  mb.box(0.02, 0.18, 0.02, 0.98, 0.3, 1.98, () => ({ uv: wood, col }));
  // đệm & chăn
  mb.box(0.04, 0.3, 0.04, 0.96, 0.5, 1.96, (k) => ({ uv: sheet, col: k === 'top' ? [1, 1, 1] : [0.9, 0.9, 0.9] }));
  mb.box(0.03, 0.42, 0.7, 0.97, 0.56, 1.97, (k) => ({ uv: sheet, col: [1.05, 1.05, 1.05] }));
  // gối + đầu giường
  mb.box(0.12, 0.5, 0.08, 0.88, 0.64, 0.5, () => ({ uv: pil, col }));
  mb.box(0.0, 0.0, -0.04, 1.0, 0.78, 0.08, (k) => ({ uv: wood, col: [0.92, 0.8, 0.68] }));
  mb.box(0.12, 0.78, -0.03, 0.88, 0.86, 0.07, (k) => ({ uv: wood, col: [1.05, 0.92, 0.8] }));
  mb.box(0.0, 0.0, 1.92, 1.0, 0.42, 2.0, (k) => ({ uv: wood, col: [0.85, 0.74, 0.62] }));
  return mb.build();
}
// tinh thể máy phát (bát diện vuông)
export function buildGem(col) {
  const mb = new MB(); const c = col; const t = tileUV(255);
  const top = [0, 0.5, 0], bot = [0, -0.5, 0], R = 0.32; const ring = [[R, 0, 0], [0, 0, R], [-R, 0, 0], [0, 0, -R]];
  for (let k = 0; k < 4; k++) { const a = ring[k], b = ring[(k + 1) % 4];
    const out = (n, p) => (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0 ? [-n[0], -n[1], -n[2]] : n);
    const n1 = out(norm(cross(sub(b, top), sub(a, top))), [a[0] + b[0], 0.3, a[2] + b[2]]); mb.quad(top, top, a, b, n1, t, [c[0] * 1.15, c[1] * 1.15, c[2] * 1.15]);
    const n2 = out(norm(cross(sub(a, bot), sub(b, bot))), [a[0] + b[0], -0.3, a[2] + b[2]]); mb.quad(bot, bot, b, a, n2, t, c); }
  return mb.build();
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// khối lập phương trắng đơn vị (hạt, mũi tên, đạn) – tô bằng màu đỉnh
export function buildUnit() { const mb = new MB(); const t = [WT[0], WT[1], WT[0], WT[1]]; mb.box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, () => ({ uv: t })); return mb.build(); }
// bóng tròn mờ (ô 254)
export function buildShadow() { const mb = new MB(); const t = tileUV(254, 0.5); mb.quad([-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [0, 1, 0], t, [0, 0, 0]); return mb.build(); }
// khung viền khối đang nhắm (12 cạnh mảnh)
// [tggfx] độ dày tuỳ chọn: main.js chọn bản theo khoảng cách → viền luôn mảnh ~2 px trên màn hình
export function buildOutline(th = 0.024) { const mb = new MB(); const t = [WT[0], WT[1], WT[0], WT[1]], c = [0.05, 0.05, 0.08], e = th * 0.25, w = th * 0.75, o = -0.004, l = 1.008;
  const bar = (x0, y0, z0, x1, y1, z1) => mb.box(x0, y0, z0, x1, y1, z1, () => ({ uv: t, col: c }));
  for (const a of [o - e, l - w]) for (const b of [o - e, l - w]) { bar(o, a, b, l, a + w + e, b + w + e); bar(a, o, b, a + w + e, l, b + w + e); bar(a, b, o, a + w + e, b + w + e, l); }
  return mb.build(); }

// ================= mô hình vật phẩm khối voxel (cầm tay) =================
// Hệ toạ độ vật phẩm: 1 voxel = PX (bằng 1 px da nhân vật); gốc (0,0,0) = giữa chỗ nắm tay;
// +Y = dọc theo cán/lưỡi, ±Z = mặt phẳng (độ dày), +X = phía lưỡi rìu/dây cung.
const hexc = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const C = (c) => (typeof c === 'string' ? hexc(c) : c);
const kc = (c, k) => { c = C(c); return [Math.min(1.25, c[0] * k), Math.min(1.25, c[1] * k), Math.min(1.25, c[2] * k)]; };
const hsh = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export class Vox {
  constructor() { this.m = new Map(); }
  k(x, y, z) { return ((x + 64) << 14) | ((y + 64) << 7) | (z + 64); }
  set(x, y, z, c) { if (c == null) { this.m.delete(this.k(x, y, z)); return; } this.m.set(this.k(x, y, z), [x, y, z, C(c)]); }
  has(x, y, z) { return this.m.has(this.k(x, y, z)); }
  // hộp bao gồm 2 đầu; c: màu hoặc hàm (x,y,z) → màu
  box(x0, y0, z0, x1, y1, z1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const col = typeof c === 'function' ? c(x, y, z) : c; if (col) this.set(x, y, z, col); } }
  // lưới: chỉ mặt lộ ra; màu nhiễu nhẹ theo voxel (kiểu pixel-art) + mặt trên sáng hơn chút
  mesh(scale = PX, jit = 0.07, ox = 0, oy = 0, oz = 0) {
    const mb = new MB(); const t = [WT[0], WT[1], WT[0], WT[1]];
    for (const [x, y, z, c] of this.m.values()) {
      const n = 1 + (hsh(x, y, z) - 0.5) * jit * 2;
      const s = scale, X0 = (x - 0.5 + ox) * s, X1 = X0 + s, Y0 = (y - 0.5 + oy) * s, Y1 = Y0 + s, Z0 = (z - 0.5 + oz) * s, Z1 = Z0 + s;
      mb.box(X0, Y0, Z0, X1, Y1, Z1, (f) => {
        if (f === 'left' && this.has(x - 1, y, z)) return null; if (f === 'right' && this.has(x + 1, y, z)) return null;
        if (f === 'top' && this.has(x, y + 1, z)) return null; if (f === 'bottom' && this.has(x, y - 1, z)) return null;
        if (f === 'front' && this.has(x, y, z - 1)) return null; if (f === 'back' && this.has(x, y, z + 1)) return null;
        const k = n * (f === 'top' ? 1.06 : f === 'bottom' ? 0.86 : 1);
        return { uv: t, col: [c[0] * k, c[1] * k, c[2] * k] };
      });
    }
    return mb.build();
  }
}
const WOOD = ['#9a6634', '#7c4f26', '#5e3a1a'];
const woodAt = (y, z = 0) => (((y + (z & 1)) % 3 + 3) % 3 === 0 ? WOOD[1] : (y & 1) ? WOOD[0] : kc(WOOD[0], 0.93));
const wrapAt = (y) => ((y & 1) ? '#4a2f1c' : '#6b4429');
const tierCols = (tier) => { const tc = TIER_COL[tier] || '#ccc'; return { base: kc(tc, 0.84), lite: kc(tc, 1.06), dark: kc(tc, 0.5), mid: kc(tc, 0.66) }; };
function sphere(V, cx, cy, cz, r, colf) { const R = Math.ceil(r); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) { const d = Math.hypot(x + 0.5 - 0.5, y, z); if (d <= r) V.set(cx + x, cy + y, cz + z, colf(x, y, z, d / r)); } }
// thân cán gỗ 2×2
const handle = (V, y0, y1, colf = woodAt) => V.box(-1, y0, -1, 0, y1, 0, (x, y, z) => kc(colf(y, z), x === -1 ? 1.04 : 0.96));

const ITEM_BUILD = {
  sword(V, it) {
    const T = tierCols(it.tier); const woodBlade = it.tier === 0;
    // núm chuôi
    V.box(-2, -5, -1, 1, -5, 0, '#e0b040'); V.box(-1, -6, -1, 0, -6, 0, '#b8862a'); V.set(-1, -5, -2, '#f2d070'); V.set(0, -5, 1, '#9a6a1c');
    // chuôi quấn da
    V.box(-1, -4, -1, 0, 2, 0, (x, y) => wrapAt(y));
    // chắn tay: rộng, dày, hai đầu vểnh lên
    V.box(-5, 3, -2, 4, 3, 1, (x, y, z) => (Math.abs(x + 0.5) > 3.5 ? '#c08a24' : z === -2 || z === 1 ? '#e8b840' : '#d4a030'));
    V.box(-4, 4, -1, 3, 4, 0, '#b8862a'); V.set(-6, 4, -1, '#e8b840'); V.set(-6, 4, 0, '#c08a24'); V.set(5, 4, -1, '#e8b840'); V.set(5, 4, 0, '#c08a24');
    V.set(-1, 3, -3, '#ff3b52'); V.set(0, 3, -3, '#c0182e'); V.set(-1, 3, 2, '#ff3b52'); V.set(0, 3, 2, '#c0182e');
    // lưỡi: rộng 4, dày 2, sống giữa tối (rãnh), mép sáng; mũi thon
    const L = 19;
    for (let y = 5; y <= L; y++) for (let x = -2; x <= 1; x++) for (let z = -1; z <= 0; z++) {
      let col;
      if (woodBlade) col = (x === -2 || x === 1) ? kc(WOOD[0], 1.12) : woodAt(y, x);
      else col = (x === -2 || x === 1) ? T.lite : (y < L - 3 && x === -1 ? T.mid : T.base);
      if (!woodBlade && y === 5 + ((y * 7) % 11) && x === 1) col = kc(T.lite, 1.1);
      V.set(x, y, z, col);
    }
    V.box(-1, L + 1, -1, 0, L + 1, 0, woodBlade ? kc(WOOD[0], 1.1) : T.lite); V.set(-1, L + 2, -1, woodBlade ? WOOD[0] : T.lite); V.set(0, L + 2, 0, woodBlade ? WOOD[1] : T.base);
    if (it.tier === 3) for (let y = 7; y < L - 2; y += 3) { V.set(-1, y, -2, '#bff8ff'); V.set(0, y + 1, 1, '#bff8ff'); }
  },
  spear(V) {
    V.box(-1, -10, -1, 0, 20, 0, (x, y, z) => (y % 6 === 0 ? '#3e2614' : woodAt(y, z)));
    V.box(-1, -11, -1, 0, -11, 0, '#7a7f88');
    V.box(-2, 19, -2, 1, 20, 1, '#c02a2a'); V.box(-2, 17, -2, 1, 18, 1, (x, y, z) => ((x + z + y) & 1 ? '#e04848' : '#9a1e1e'));
    // mũi giáo hình lá
    const W = [2, 3, 3, 3, 2, 2, 1, 1, 0];
    W.forEach((w, i) => { const y = 21 + i; for (let x = -w; x < w || (w === 0 && x <= 0); x++) { if (w === 0) { V.set(-1, y, -1, '#ffffff'); V.set(0, y, 0, '#ffffff'); break; } const edge = x === -w || x === w - 1; V.box(x, y, -1, x, y, 0, edge ? '#f4f8fc' : x === -1 ? '#9aa4b0' : '#c8d0da'); } });
  },
  axe(V, it, _t, big) {
    const T = big ? { base: C('#c8d0da'), lite: C('#f4f8fc'), dark: C('#7a828c'), mid: C('#a8b0ba') } : tierCols(it.tier);
    const top = big ? 18 : 15;
    handle(V, -5, top);
    V.box(-1, -6, -1, 0, -6, 0, WOOD[2]);
    if (big) {
      // rìu chiến 2 lưỡi
      for (const sd of [1, -1]) for (let i = 0; i < 6; i++) { const h = [2, 3, 4, 5, 6, 6][i]; const x = sd > 0 ? 1 + i : -2 - i; for (let y = top - 3 - h; y <= top - 3 + h; y++) V.box(x, y, -1, x, y, 0, i === 5 ? T.lite : i === 4 ? T.mid : (y === top - 3 ? T.dark : T.base)); }
      V.box(-2, top - 4, -2, 1, top - 2, 1, '#6a6e76'); V.box(-1, top + 1, -1, 0, top + 3, 0, (x, y) => (y === top + 3 ? T.lite : T.base));
    } else {
      // lưỡi rìu về +X, sống nhỏ về -X
      const prof = [[1, 2], [2, 2], [3, 3], [4, 3], [5, 4]]; // [x, nửa cao]
      for (const [x, h] of prof) for (let y = top - 2 - h; y <= top - 2 + h; y++) V.box(x, y, -1, x, y, 0, x === 5 ? T.lite : x === 4 ? T.mid : T.base);
      V.box(-3, top - 3, -1, -2, top - 1, 0, T.dark); V.box(-1, top - 4, -2, 0, top - 1, 1, (x, y, z) => (y & 1 ? '#3e2614' : T.dark));
      V.box(-1, top + 1, -1, 0, top + 1, 0, T.dark);
    }
  },
  pick(V, it) {
    const T = tierCols(it.tier); const top = 14;
    handle(V, -5, top); V.box(-1, -6, -1, 0, -6, 0, WOOD[2]);
    // đầu cuốc cong
    for (let x = -8; x <= 7; x++) { const ax = Math.abs(x + 0.5); const y = top + 1 - (ax > 5 ? Math.round((ax - 5) * 1.2) : 0); V.box(x, y, -1, x, y + (ax < 6 ? 1 : 0), 0, ax > 6.5 ? T.lite : (y + (ax < 6 ? 1 : 0)) > top + 1 ? T.mid : T.base); }
    V.box(-8, top - 3, -1, -8, top - 1, 0, T.lite); V.box(7, top - 3, -1, 7, top - 1, 0, T.lite);
    V.box(-2, top, -2, 1, top + 2, 1, T.dark); V.box(-1, top - 1, -1, 0, top - 1, 0, '#3e2614');
  },
  hammer(V) {
    handle(V, -6, 12, (y, z) => (y % 4 === 0 ? '#2e5f8a' : woodAt(y, z))); V.box(-1, -7, -1, 0, -7, 0, '#e0b040');
    V.box(-5, 12, -3, 4, 18, 2, (x, y, z) => { const e = x === -5 || x === 4; if (e) return (y === 12 || y === 18) ? '#a07a20' : '#e0b040'; if (y === 12 || y === 18 || z === -3 || z === 2) return y === 18 ? '#9fe7ff' : '#3a6fa8'; return '#5f9fd6'; });
    // rune sét phát sáng hai mặt
    for (const z of [-4, 3]) { V.set(-1, 16, z, '#fff27a'); V.set(0, 15, z, '#fff27a'); V.set(-1, 14, z, '#ffe040'); V.set(0, 13, z, '#ffe040'); }
  },
  stick(V) {
    V.box(-1, -5, -1, 0, 14, 0, (x, y, z) => ((y + x) % 4 === 0 ? '#e8a84e' : x === -1 ? '#c98a3e' : '#a86c2c'));
    sphere(V, 0, 17, 0, 2.2, (x, y, z, d) => (d < 0.5 ? '#ffffff' : y > 0 && x < 1 ? '#fff6a0' : '#ffcc33'));
  },
  wand(V) {
    V.box(-1, -5, -1, 0, 10, 0, (x, y, z) => (y % 5 === 0 ? '#d8b0ff' : x === -1 ? '#7a5aa0' : '#4a2f6a'));
    V.box(-2, 9, -2, 1, 10, 1, '#c0c8d8'); V.set(-2, 11, -2, '#c0c8d8'); V.set(1, 11, 1, '#c0c8d8'); V.set(1, 11, -2, '#c0c8d8'); V.set(-2, 11, 1, '#c0c8d8');
    for (let y = 11; y <= 19; y++) { const r = y < 15 ? (y - 10) * 0.55 : (20 - y) * 0.45; for (let x = -3; x <= 2; x++) for (let z = -3; z <= 2; z++) if (Math.abs(x + 0.5) + Math.abs(z + 0.5) <= r + 0.5) V.set(x, y, z, (y > 15 || x + z < -2) ? '#f0fdff' : (x + z > 0) ? '#3ab8f0' : '#7fd8ff'); }
  },
  hook(V) {
    handle(V, -5, 5); V.box(-1, -6, -1, 0, -6, 0, WOOD[2]); V.box(-2, 3, -2, 1, 5, 1, (x, y) => (y & 1 ? '#6a4a2a' : '#8a6a40'));
    for (let y = 6; y <= 9; y++) V.set(y & 1 ? -1 : 0, y, y & 1 ? 0 : -1, '#9aa4b0');
    V.box(-1, 10, -1, 0, 16, 0, (x, y) => (x === -1 ? '#e0e6ec' : '#a8b0b8'));
    V.box(1, 16, -1, 3, 17, 0, '#c8d0da'); V.box(4, 11, -1, 5, 16, 0, (x, y) => (y < 13 ? '#f4f8fc' : '#b8c0c8')); V.box(2, 11, -1, 3, 12, 0, '#f4f8fc');
    V.box(-3, 16, -1, -2, 17, 0, '#c8d0da'); V.box(-5, 12, -1, -4, 16, 0, '#b8c0c8'); V.set(-3, 12, -1, '#f4f8fc'); V.set(-3, 12, 0, '#f4f8fc');
  },
  shears(V) {
    for (const [sx, z, a, b] of [[1, -1, '#e8ecf0', '#a8b0b8'], [-1, 0, '#d8dde2', '#98a0a8']]) {
      for (let y = 0; y <= 10; y++) { const x = Math.round(-sx * (y - 2) * 0.28) + (sx > 0 ? 0 : -1); V.box(x, y, z, x + 1, y, z, y > 8 ? b : a); }
      for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; V.set(Math.round(sx * 2.5 + Math.cos(an) * 2.2) + (sx > 0 ? 0 : -1), Math.round(-3 + Math.sin(an) * 2.2), z, '#d03a3a'); }
    }
    V.set(-1, 2, -2, '#6a6e76'); V.set(-1, 2, 1, '#6a6e76');
  },
  bow(V, it) {
    // thân cung trong mặt XY, dây phía +X; nắm giữa · [tgA26] it.col: màu bịt đầu cung + vân (cung lực / cung lực đấm)
    for (let y = -11; y <= 11; y++) { const t = y / 11; const x = Math.round(3.6 * t * t - (Math.abs(y) < 4 ? 0 : 0)); const c = Math.abs(y) <= 2 ? wrapAt(y) : (Math.abs(y) % 4 === 0 ? WOOD[2] : WOOD[0]);
      V.box(x - 1, y, -1, x, y, 0, c); if (Math.abs(y) > 2 && Math.abs(y) < 10) V.set(x - 2 + (y % 2 === 0 ? 1 : 0), y, -1, null); }
    V.box(-2, -2, -1, -2, 2, 0, '#4a2f1c');
    const tc = (it && it.col) || '#e0b040';
    for (const s of [1, -1]) { V.box(3, s * 11, -1, 4, s * 11, 0, tc); V.set(4, s * 12, -1, it && it.col ? kc(tc, 1.2) : '#f2d070'); V.set(4, s * 12, 0, it && it.col ? kc(tc, 0.75) : '#c08a24'); if (it && it.col) { const y = s * 6, x = Math.round(3.6 * (y / 11) ** 2); V.box(x - 1, y, -1, x, y, 0, tc); } }
    V.set(-3, 0, -1, tc); V.set(-3, 0, 0, tc);
  },
  xbow(V) {
    // báng dọc +Y (mũi), mặt trên +Z
    V.box(-1, -8, -1, 0, 9, 0, (x, y, z) => (y < -3 ? (y & 1 ? WOOD[1] : WOOD[0]) : z === 0 ? kc(WOOD[0], 1.1) : WOOD[1]));
    V.box(-1, -11, -2, 0, -8, 1, WOOD[1]); V.box(-1, -11, -3, 0, -9, -3, WOOD[2]);
    V.box(-1, -3, -3, 0, -2, -2, '#3a3e46'); V.set(-1, -1, -3, '#6a6e76');
    V.box(-1, 2, 1, 0, 9, 1, '#4a4e56'); // rãnh tên
    // cánh nỏ (thép) cong về sau
    for (let x = -9; x <= 8; x++) { const ax = Math.abs(x + 0.5); const y = 9 - Math.round(ax * ax * 0.045); V.box(x, y, -1, x, y, 0, ax > 7 ? '#f4f8fc' : ax < 2 ? '#3a3e46' : '#7a828c'); }
    V.box(-2, 8, -2, 1, 10, 1, '#3a3e46');
    // dây đã lên + mũi tên nạp sẵn
    for (let x = -8; x <= 7; x++) { const ax = Math.abs(x + 0.5); const y = Math.round(3 + (ax / 8) * 3.6); V.set(x, y, 1, '#eeeeee'); }
    V.box(0, 3, 2, 0, 12, 2, '#a07040'); V.set(0, 13, 2, '#e9eef4'); V.set(0, 14, 2, '#ffffff'); V.set(-1, 13, 2, '#9aa4b0'); V.set(1, 13, 2, '#9aa4b0');
  },
  shield(V, it, team) {
    const tc = C(TEAMS[team].col);
    if (it && it.id === 'shield2') { shieldTower(V, tc); return; } // [gear2]
    if (it && it.id === 'shield3') { shieldThorn(V, tc); return; }
    for (let y = -9; y <= 8; y++) { const w = y > -3 ? 7 : 7 - Math.round((-3 - y) * 0.9); for (let x = -w; x < w; x++) {
      const rim = x === -w || x === w - 1 || y === 8 || (y < -2 && (x === -w + 1 || x === w - 2) && false) || y === -9 + Math.max(0, 0);
      const bot = y === -9 || (w < 7 && (x <= -w || x >= w - 1));
      const cross = Math.abs(x + 0.5) < 1.2 || (y >= 1 && y <= 2);
      const col = rim || bot ? '#c8ccd2' : cross ? '#f5f5f5' : ((x + y) % 5 === 0 ? kc(tc, 0.9) : tc);
      V.set(x, y, 0, kc(col, 0.88)); V.set(x, y, 1, col);
      if (rim || bot) V.set(x, y, 2, '#e8ecf0'); } }
    V.box(-2, 0, 2, 1, 3, 3, '#e0b040'); V.box(-1, 1, 4, 0, 2, 4, '#f2d070'); // núm khiên
    V.box(-3, -1, -2, 2, 0, -2, '#5e3a1a'); V.box(-3, -1, -1, -3, 0, -1, '#5e3a1a'); V.box(2, -1, -1, 2, 0, -1, '#5e3a1a'); // quai sau
  },
  fireball(V) { sphere(V, 0, 0, 0, 3.6, (x, y, z, d) => (d < 0.45 ? '#fffbd0' : d < 0.72 ? '#ffd24a' : (hsh(x, y, z) > 0.55 ? '#ff7a1f' : '#ff4a12'))); for (let i = 0; i < 6; i++) V.set(Math.round(hsh(i, 1, 2) * 4 - 2), 4 + (i % 2), Math.round(hsh(i, 3, 4) * 4 - 2), i % 2 ? '#ff9a30' : '#ffd24a'); },
  bomb(V) { sphere(V, 0, 0, 0, 3.6, (x, y, z, d) => (x < 0 && y > 0 && z < 0 ? '#5a5f6e' : d > 0.85 ? '#1e2028' : '#2c2f3a')); V.box(-1, 3, -1, 0, 4, 0, '#8a929c'); V.set(0, 5, 0, '#8a6a40'); V.set(1, 6, 0, '#8a6a40'); V.set(1, 7, 0, '#ffd040'); V.set(2, 7, 0, '#ff7020'); V.set(1, 8, 0, '#fff0a0'); },
  seed(V) { sphere(V, 0, 0, 0, 3, (x, y, z, d) => (d < 0.5 ? '#fff7d8' : x + y > 1 ? '#f0cc70' : '#d0a850')); V.box(0, 3, 0, 0, 4, 0, '#4caf50'); V.set(1, 5, 0, '#7ddc6a'); V.set(-1, 5, 0, '#7ddc6a'); V.set(0, 5, 1, '#5ccf4a'); },
  blink(V) { for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) for (let z = -2; z <= 2; z++) { const d = Math.abs(x) + Math.abs(y) + Math.abs(z) * 1.6; if (d <= 4.5) V.set(x, y, z, d < 1.8 ? '#f6e8ff' : d < 3.2 ? '#b26bff' : '#6a2fb8'); } },
  bugegg(V) { for (let y = -4; y <= 4; y++) for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { const d = (x / 3.2) ** 2 + (y / (y > 0 ? 4.2 : 3.6)) ** 2 + (z / 3.2) ** 2; if (d <= 1) V.set(x, y, z, hsh(x, y, z) > 0.78 ? '#5a6270' : x + y - z > 2 ? '#eef1f5' : '#b8c0cc'); } }, // [tgA26] trứng bọ gặm
  snowball(V) { sphere(V, 0, 0, 0, 3, (x, y, z) => (x + y - z > 1 ? '#ffffff' : hsh(x, y, z) > 0.6 ? '#dbe8f4' : '#f4f9ff')); },
  potion(V, it) {
    const c = C(it.col || '#ff4a6a');
    sphere(V, 0, 0, 0, 3.7, (x, y, z, d) => (d > 0.82 ? (y > 1 ? '#e8f4ff' : kc(c, 0.75)) : y > 1 ? '#d8ecff' : (x < 0 && y > -2 && z < 0) ? kc(c, 1.35) : c));
    V.box(-1, 3, -1, 0, 5, 0, (x, y) => (y === 3 ? kc(c, 1.15) : '#cfe6f6')); V.box(-2, 6, -2, 1, 6, 1, '#e8f4ff'); V.box(-1, 7, -1, 0, 8, 0, '#8a5a2b');
    V.set(-2, 1, -4, '#ffffff'); V.set(-3, 0, -3, '#ffffff');
  },
  apple(V) { sphere(V, 0, 0, 0, 3.7, (x, y, z, d) => (x < 0 && y > 0 && z < 0 ? '#fff2a0' : d > 0.88 ? '#d49a10' : '#f5c728')); V.set(0, 3, 0, null); V.box(0, 3, 0, 0, 5, 0, '#6a4a2a'); V.box(1, 5, 0, 2, 5, 1, '#5ccf4a'); V.set(3, 6, 1, '#7ddc6a'); },
  arrow(V, it) {
    const tip = it && it.col ? C(it.col) : null; // [arsenal] tên đặc biệt: mũi + lông màu
    V.box(0, -9, 0, 0, 9, 0, (x, y) => (y & 1 ? '#a07040' : '#b8844c'));
    V.box(-1, 10, -1, 1, 10, 1, tip ? kc(tip, 0.8) : '#9aa4b0'); V.box(0, 11, -1, 0, 11, 1, tip || '#c8d0da'); V.box(-1, 11, 0, 1, 11, 0, tip || '#c8d0da'); V.set(0, 12, 0, tip ? kc(tip, 1.25) : '#ffffff');
    if (tip) { V.box(-1, 8, -1, 1, 9, 1, (x, y, z) => (x && z ? null : kc(tip, 0.65))); }
    for (let y = -9; y <= -5; y++) { const f = y === -9 || y === -5 ? 1 : 2; for (let i = 1; i <= f; i++) { const fc = y === -7 ? (tip || '#ff5050') : '#f0f0f0'; V.set(i, y, 0, fc); V.set(-i, y, 0, fc); V.set(0, y, i, tip && y === -7 ? tip : '#e0e0e0'); V.set(0, y, -i, tip && y === -7 ? tip : '#e0e0e0'); } }
  },
  trapit(V) { V.box(-5, -2, -5, 4, -1, 4, (x, y) => (y === -1 ? '#6a6e76' : '#4a4e56')); for (const [x, z] of [[-3, -3], [2, -3], [-3, 2], [2, 2], [0, 0]]) { V.box(x - 1, 0, z - 1, x, 1, z, '#c8d0da'); V.box(x - 1, 2, z - 1, x, 3, z - 1, '#e0e6ec'); V.set(x, 4, z, '#ffffff'); } },
};
// ================= [arsenal] mô hình voxel cho vũ khí / thiết bị mới =================
const STEEL = { lite: '#f2f6fa', base: '#c9d1da', mid: '#9aa4b0', dark: '#5f6873' };
const lerpc = (a, b, k) => { a = C(a); b = C(b); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
// khối nhỏ (cạnh n voxel) có viền sáng/tối như một khối thật thu nhỏ
function miniBlock(V, x0, y0, z0, n, col) { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) { const e = (x === 0 || x === n - 1) + (y === 0 || y === n - 1) + (z === 0 || z === n - 1); V.set(x0 + x, y0 + y, z0 + z, kc(col, e >= 2 ? 0.78 : y === n - 1 ? 1.12 : 1)); } }
function cyl(V, cx, cz, y0, y1, r, colf) { const R = Math.ceil(r); for (let y = y0; y <= y1; y++) for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d <= r) V.set(cx + x, y, cz + z, colf(x, y, z, d / r)); } }
Object.assign(ITEM_BUILD, {
  dagger(V) {
    V.box(-1, -6, -1, 0, -6, 0, '#e0b040'); V.set(-1, -7, -1, '#f2d070'); V.set(0, -7, 0, '#b8862a');
    V.box(-1, -5, -1, 0, 0, 0, (x, y) => (y & 1 ? '#2b2f3a' : '#4a3a5a'));
    V.box(-4, 1, -1, 3, 1, 0, (x) => (Math.abs(x + 0.5) > 2.5 ? '#c08a24' : '#3a3e48')); V.set(-4, 2, -1, '#e8b840'); V.set(3, 2, 0, '#e8b840'); V.set(-1, 1, -2, '#9b5cff'); V.set(0, 1, 1, '#9b5cff');
    const W = [2, 2, 2, 2, 2, 2, 1, 1, 1, 0];
    W.forEach((w, i) => { const y = 2 + i; if (!w) { V.set(-1, y, -1, STEEL.lite); V.set(0, y, 0, STEEL.lite); return; } for (let x = -w; x < w; x++) for (let z = -1; z <= 0; z++) V.set(x, y, z, x === -w ? STEEL.lite : x === w - 1 ? STEEL.base : (x === -1 && i < 7 ? STEEL.mid : STEEL.base)); });
  },
  katana(V) {
    V.box(-1, -10, -1, 0, -10, 0, '#c8a040');
    V.box(-1, -9, -1, 0, 1, 0, (x, y, z) => (((y + x + z) & 1) ? '#f0ece0' : '#1c1c28'));
    for (let x = -3; x <= 2; x++) for (let z = -3; z <= 2; z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d < 3.1) V.set(x, 2, z, d > 2.3 ? '#a07a20' : '#e0b040'); }
    V.box(-1, 3, -1, 0, 3, 0, '#f2d070');
    const L = 27;
    for (let y = 4; y <= L; y++) { const t = (y - 4) / (L - 4), off = -Math.round(t * t * 2.6); for (let x = -1; x <= 0; x++) for (let z = -1; z <= 0; z++) { const edge = x === 0; const wave = Math.sin(y * 1.3) > 0.2; V.set(x + off, y, z, edge ? (wave ? '#ffffff' : '#e4ecf4') : (y % 5 === 0 ? '#8a96a4' : '#a8b4c2')); } }
    V.set(-3, L + 1, -1, '#ffffff'); V.set(-3, L + 1, 0, '#f2f6fa');
  },
  scythe(V) {
    V.box(-1, -15, -1, 0, 14, 0, (x, y, z) => (y >= -3 && y <= 0 ? wrapAt(y) : y % 7 === 0 ? '#2a2236' : kc('#4a3a5e', x === -1 ? 1.1 : 0.9)));
    V.box(-1, -16, -1, 0, -16, 0, '#c8d0ff'); V.box(-2, 14, -2, 1, 16, 1, (x, y) => (y === 15 ? '#c8d0ff' : '#5a4a72'));
    for (let i = 0; i <= 13; i++) { const x = 1 + i, t = i / 13, yTop = 17 - Math.round(t * t * 8), h = Math.max(1, Math.round(4 - t * 3));
      for (let y = yTop - h + 1; y <= yTop; y++) for (let z = -1; z <= 0; z++) V.set(x, y, z, y === yTop - h + 1 ? '#f4f8ff' : y === yTop ? '#8a90c8' : lerpc('#c9d4ff', '#a7b4f0', t)); }
    V.box(-4, 15, -1, -2, 16, 0, '#8a90c8'); V.set(-5, 16, -1, '#c9d4ff');
    V.set(5, 16, -2, '#e6dcff'); V.set(6, 16, -2, '#b9a6ff'); V.set(5, 15, 1, '#e6dcff'); V.set(6, 15, 1, '#b9a6ff'); // ấn trăng
  },
  mace(V) {
    handle(V, -8, 7, (y, z) => (y % 5 === 0 ? '#6a6e76' : woodAt(y, z))); V.box(-1, -9, -1, 0, -9, 0, '#6a6e76'); V.set(-1, -10, -1, '#9aa4b0');
    for (let y = 8; y <= 15; y++) for (let x = -4; x <= 3; x++) for (let z = -4; z <= 3; z++) { const d = Math.hypot(x + 0.5, (y - 11.5) * 1.0, z + 0.5); if (d <= 3.4) V.set(x, y, z, d > 2.8 ? '#4a505c' : '#6a7280'); }
    for (const [x, z] of [[-5, -1], [-5, 0], [4, -1], [4, 0], [-1, -5], [0, -5], [-1, 4], [0, 4]]) for (let y = 9; y <= 14; y++) V.set(x, y, z, y === 9 || y === 14 ? '#c9d1da' : '#e8eef4');
    V.box(-1, 16, -1, 0, 17, 0, '#e8eef4'); V.set(-1, 18, -1, '#ffffff'); V.set(0, 12, -5, '#ff5a3a'); V.set(-1, 11, 4, '#ff5a3a');
  },
  flail(V) {
    handle(V, -7, 3, (y, z) => (y >= -4 && y <= 0 ? wrapAt(y) : woodAt(y, z))); V.box(-1, -8, -1, 0, -8, 0, '#b8862a'); V.box(-2, 4, -2, 1, 5, 1, '#6a6e76'); V.box(-1, 6, -1, 0, 6, 0, '#9aa4b0');
    for (let k = 1; k <= 6; k++) { const x = Math.round(k * 1.1), y = 6 + Math.round(k * 1.55); V.set(x, y, k & 1 ? -1 : 0, k & 1 ? '#c9d1da' : '#8a929c'); V.set(x, y + 1, k & 1 ? 0 : -1, '#aab2bc'); }
    const cx = 8, cy = 18; sphere(V, cx, cy, 0, 3.3, (x, y, z, d) => (x < 0 && y > 0 ? '#5a606c' : d > 0.8 ? '#2c3038' : '#3e434d'));
    for (const [dx, dy, dz] of [[4, 0, 0], [-4, 0, 0], [0, 4, 0], [0, -4, 0], [0, 0, 4], [0, 0, -4], [3, 3, 0], [-3, 3, 0], [3, -3, 0], [-3, -3, 0], [0, 3, 3], [0, 3, -3]]) { V.set(cx + dx, cy + dy, dz, '#e8eef4'); V.set(cx + Math.round(dx * 1.25), cy + Math.round(dy * 1.25), Math.round(dz * 1.25), '#ffffff'); }
  },
  trident(V) {
    V.box(-1, -16, -1, 0, 18, 0, (x, y, z) => (y % 6 === 0 ? '#e0b040' : kc('#2f6f86', x === -1 ? 1.12 : 0.9)));
    V.box(-1, -17, -1, 0, -17, 0, '#8fe0ff'); V.set(-1, -18, -1, '#e8fbff');
    V.box(-5, 19, -1, 4, 20, 0, (x, y) => (y === 20 ? '#f2d070' : '#c08a24')); V.box(-2, 18, -2, 1, 18, 1, '#e0b040'); V.set(-1, 19, -2, '#5ee9ff'); V.set(0, 19, 1, '#5ee9ff');
    const pr = (x0, top) => { for (let y = 21; y <= top; y++) V.box(x0, y, -1, x0 + 1, y, 0, y >= top - 1 ? '#e8fbff' : '#8fe0ff'); V.set(x0, top + 1, -1, '#ffffff'); };
    pr(-1, 30); pr(-5, 26); pr(3, 26); V.set(-6, 24, -1, '#bff4ff'); V.set(-6, 24, 0, '#8fe0ff'); V.set(5, 24, -1, '#bff4ff'); V.set(5, 24, 0, '#8fe0ff');
  },
  saw(V) {
    handle(V, -7, 2, (y) => (y & 1 ? '#2a2d34' : '#353944')); V.box(-1, -8, -1, 0, -8, 0, '#ff8a1f'); V.set(1, -2, -1, '#ff8a1f'); V.set(1, -1, -1, '#ff8a1f');
    V.box(-4, 3, -2, 3, 7, 1, (x, y, z) => (y === 5 && (x & 1) ? '#2a2d34' : x === -4 || x === 3 ? '#d86a10' : '#ff8a1f'));
    const cy = 13, R = 6.6;
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const d = Math.hypot(x + 0.5, y + 0.5); if (d > R + 0.6) continue; const a = Math.atan2(y + 0.5, x + 0.5); const tooth = d > R - 0.4; if (tooth && Math.sin(a * 14) < 0) continue;
      const col = d < 1.6 ? '#2a2d34' : d < 2.4 ? '#ff8a1f' : tooth ? '#ffffff' : ((Math.round(a * 4) & 1) ? '#c9d1da' : '#aeb7c2'); V.set(x, cy + y, -1, col); V.set(x, cy + y, 0, kc(col, 0.9)); }
    V.box(-5, 6, -2, 4, 7, -2, '#d86a10'); // tấm chắn
  },
  tribow(V, it) {
    ITEM_BUILD.bow(V, it);
    for (let y = -9; y <= 9; y++) { const t = y / 9; const x = Math.round(3.0 * t * t) - 3; V.box(x, y, -1, x, y, 0, Math.abs(y) % 3 === 0 ? '#2f6f86' : '#3d8aa6'); }
    for (const y of [-2, 0, 2]) { V.set(5, y, -1, '#c9d1da'); V.set(6, y, -1, '#f2f6fa'); }
    V.set(-4, 0, -1, '#5ee9ff'); V.set(-4, 0, 0, '#5ee9ff');
  },
  sniper(V) {
    V.box(-1, -12, -1, 0, 14, 0, (x, y, z) => (y < -5 ? (y & 1 ? '#3a2a1e' : '#4e3826') : z === 0 ? '#5a6070' : '#3e434d'));
    V.box(-1, -15, -2, 0, -12, 1, '#3a2a1e'); V.box(-1, -15, -3, 0, -13, -3, '#2a1e14');
    V.box(-1, -4, -3, 0, -3, -2, '#2a2d34'); V.set(-1, -2, -3, '#6a6e76');
    V.box(-1, 2, 1, 0, 14, 1, '#2a2d34');
    for (let x = -11; x <= 10; x++) { const ax = Math.abs(x + 0.5); const y = 14 - Math.round(ax * ax * 0.04); V.box(x, y, -1, x, y, 0, ax > 9 ? '#f2f6fa' : ax < 2 ? '#2a2d34' : '#7a8490'); }
    V.box(-2, 13, -2, 1, 15, 1, '#2a2d34');
    for (let x = -10; x <= 9; x++) { const ax = Math.abs(x + 0.5); V.set(x, Math.round(6 + (ax / 10) * 7.5), 1, '#eeeeee'); }
    // ống ngắm
    cyl(V, -1, 3, -4, 6, 1.6, (x, y, z, d) => (y === -4 || y === 6 ? '#5ee9ff' : d > 0.7 ? '#1c1f26' : '#3a3e48'));
    V.box(-1, -1, 2, 0, -1, 2, '#2a2d34'); V.box(-1, 3, 2, 0, 3, 2, '#2a2d34');
  },
  sling(V) {
    handle(V, -7, 1, (y) => (y & 1 ? '#6b4429' : '#4a2f1c')); V.box(-1, -8, -1, 0, -8, 0, WOOD[2]);
    for (let k = 0; k <= 7; k++) { const y = 2 + k, ox = Math.round(k * 0.55); V.box(-1 - ox - 1, y, -1, -1 - ox, y, 0, woodAt(y)); V.box(ox, y, -1, ox + 1, y, 0, woodAt(y + 1)); }
    V.box(-7, 10, -1, -6, 10, 0, '#e8b840'); V.box(5, 10, -1, 6, 10, 0, '#e8b840');
    for (let x = -5; x <= 4; x++) V.set(x, 9 - Math.round(Math.abs(x + 0.5) < 2 ? 1 : 0), 1, x >= -2 && x <= 1 ? '#7a4a2a' : '#e04848');
  },
  boomer(V) {
    const arm = (ax, ay) => { for (let i = 0; i <= 7; i++) { const cx = Math.round(ax * i), cy = Math.round(ay * i); const nx = -ay, ny = ax; for (let w = -1; w <= 1; w++) { const x = cx + Math.round(nx * w), y = cy + Math.round(ny * w); V.set(x, y, -1, w === 1 ? STEEL.lite : i % 3 === 1 ? '#2f9fb8' : '#c8864a'); V.set(x, y, 0, w === 1 ? STEEL.base : i % 3 === 1 ? '#257f94' : '#a86c38'); } } };
    arm(Math.cos(1.9), Math.sin(1.9)); arm(Math.cos(0.25), Math.sin(0.25)); V.set(0, 0, -2, '#ff8a1f'); V.set(0, 0, 1, '#ff8a1f');
  },
  javelin(V) {
    V.box(0, -14, 0, 0, 16, 0, (x, y) => (y % 4 === 0 ? '#8a5a2b' : '#c8945a'));
    V.box(-1, -2, -1, 1, 2, 1, (x, y, z) => (x === 0 && z === 0 ? null : (y & 1 ? '#4a2f1c' : '#6b4429'))); 
    const W = [1, 2, 2, 2, 1, 1, 0]; W.forEach((w, i) => { const y = 17 + i; for (let x = -w; x <= w; x++) V.set(x, y, 0, x === -w ? STEEL.lite : x === w ? STEEL.mid : STEEL.base); if (w) V.set(0, y, -1, STEEL.base); });
    for (let y = -14; y <= -10; y++) { V.set(1, y, 0, y === -12 ? '#ff5050' : '#f0f0f0'); V.set(-1, y, 0, y === -12 ? '#ff5050' : '#f0f0f0'); V.set(0, y, 1, '#e0e0e0'); V.set(0, y, -1, '#e0e0e0'); }
  },
  sticky(V) {
    sphere(V, 0, 0, 0, 3.2, (x, y, z, d) => (y > 1 ? '#2c2f3a' : x < 0 && y > -1 && z < 0 ? '#a8f080' : d > 0.85 ? '#3fae2a' : '#6fd64a'));
    for (const [x, z, l] of [[-2, 1, 2], [1, -2, 3], [2, 2, 1]]) for (let k = 1; k <= l; k++) V.set(x, -2 - k, z, '#5fc23e');
    V.box(-1, 3, -1, 0, 4, 0, '#8a929c'); V.set(0, 5, 0, '#ff3b3b'); V.set(-1, 5, -1, '#ff7a6a');
  },
  smoke(V) {
    cyl(V, 0, 0, -4, 4, 2.6, (x, y, z, d) => (y === 0 || y === 1 ? '#2f9fb8' : y === -4 ? '#4a505c' : d > 0.75 ? '#6a7280' : '#8a929c'));
    cyl(V, 0, 0, 5, 5, 1.6, () => '#3e434d'); V.box(-1, 6, -1, 0, 6, 0, '#c9d1da'); V.box(1, 6, 0, 3, 6, 0, '#c9d1da'); V.set(4, 5, 0, '#e8b840'); V.set(4, 7, 0, '#e8b840'); V.set(5, 6, 0, '#e8b840');
  },
  flare(V) {
    cyl(V, 0, 0, -5, 4, 2.1, (x, y, z, d) => (y === -5 ? '#4a505c' : ((y + 6) >> 1) & 1 ? '#ff3b3b' : '#ffffff'));
    cyl(V, 0, 0, 5, 6, 1.6, (x, y) => (y === 6 ? '#fff6a0' : '#ffcc33')); V.set(0, 7, 0, '#ffffff'); V.set(-1, 7, -1, '#fff6a0');
  },
  cluster(V) {
    for (const [cx, cy, cz] of [[-2, -1, -1], [2, -1, 0], [0, -1, 2], [0, 2, 0]]) sphere(V, cx, cy, cz, 2.1, (x, y, z, d) => (x < 0 && y > 0 ? '#6a6070' : d > 0.8 ? '#2a1e2a' : '#4a3a4e'));
    for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2; V.set(Math.round(Math.cos(an) * 3.4), 0, Math.round(Math.sin(an) * 3.4), '#e0b040'); }
    V.box(0, 4, 0, 0, 5, 0, '#8a6a40'); V.set(0, 6, 0, '#ffd040'); V.set(1, 6, 0, '#ff7020');
  },
  frostbomb(V) {
    sphere(V, 0, 0, 0, 3.0, (x, y, z, d) => (x < 0 && y > 0 && z < 0 ? '#ffffff' : d > 0.8 ? '#6fcfee' : '#a8ecff'));
    for (const [dx, dy, dz] of [[4, 0, 0], [-4, 0, 0], [0, 4, 0], [0, -4, 0], [0, 0, 4], [0, 0, -4], [3, 3, 0], [-3, -3, 0], [0, 3, -3], [0, -3, 3]]) { V.set(dx, dy, dz, '#e8fbff'); V.set(Math.round(dx * 0.75), Math.round(dy * 0.75), Math.round(dz * 0.75), '#bff4ff'); }
  },
  towerkit(V, it, team) {
    // tháp canh thu nhỏ: thân 3×3 khối (mỗi khối 2 voxel), 4 tầng, lỗ châu mai, cửa, cờ đội
    const tc = C(TEAMS[team].col);
    for (let y = 0; y < 4; y++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if (i === 0 && j === 0 && y < 3) continue; miniBlock(V, i * 2 - 1, y * 2 - 5, j * 2 - 1, 2, ((i + j + y) & 1) ? tc : kc(tc, 1.12)); }
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) miniBlock(V, i * 2 - 1, 3, j * 2 - 1, 2, kc(tc, 0.86));
    V.box(-1, -5, 2, 0, -3, 2, '#3a2616'); V.set(-3, -1, 2, '#1c2030'); V.set(2, -1, 2, '#1c2030');
    V.box(-1, 5, -1, -1, 9, -1, '#6b4429'); V.box(0, 7, -1, 3, 9, -1, (x, y) => (y === 9 || x === 3 ? '#ffffff' : TEAMS[team].col)); V.box(0, 8, -1, 1, 8, -1, '#ffcc33');
  },
  wallkit(V, it, team) {
    const tc = C(TEAMS[team].col);
    for (let y = 0; y < 3; y++) for (let k = -2; k <= 2; k++) miniBlock(V, k * 2 - 1, y * 2 - 3, -1, 2, ((k + y) & 1) ? tc : kc(tc, 1.12));
    for (const k of [-2, 0, 2]) miniBlock(V, k * 2 - 1, 3, -1, 2, kc(tc, 0.85));
    V.box(-6, -4, -2, 5, -4, 1, '#6a6e76');
  },
  padkit(V) {
    cyl(V, 0, 0, -1, 0, 4.6, (x, y, z, d) => (d > 0.86 ? '#2a2d34' : y === 0 ? ((Math.abs(x + 0.5) + Math.max(0, -z) * 0.0) < 100 ? '#3fcf6e' : '#3fcf6e') : '#2c8a4a'));
    for (let k = 0; k < 3; k++) for (let x = -2; x <= 1; x++) { const z = 1 - k * 2 - Math.round(Math.abs(x + 0.5) * 0.8); V.set(x, 1, z, '#eafff0'); }
    cyl(V, 0, 0, -5, -2, 2.2, (x, y) => (y & 1 ? '#c9d1da' : '#7a8490')); cyl(V, 0, 0, -6, -6, 3.4, () => '#3e434d');
  },
  turretkit(V, it, team) { buildTurretVox(V, team, true); },
  gluejar(V) {
    cyl(V, 0, 0, -4, 3, 2.8, (x, y, z, d) => (d > 0.78 ? (x < 0 && z < 0 ? '#e8f8ff' : '#bfe4f2') : y < 1 ? (y === 0 ? '#ffe070' : '#f5c728') : '#d8f0fa'));
    cyl(V, 0, 0, 4, 5, 2.2, (x, y) => (y === 5 ? '#c8945a' : '#a07040')); V.set(3, -1, 0, '#f5c728'); V.set(3, -2, 0, '#f5c728'); V.set(3, -3, 0, '#e0b020');
  },
  raft(V) {
    for (const [cx, cy, cz, r] of [[0, 0, 0, 3.2], [-3, -1, 1, 2.4], [3, -1, -1, 2.6], [1, 1, 3, 2.2], [-1, 1, -3, 2.2]]) sphere(V, cx, cy, cz, r, (x, y) => (y > 1 ? '#ffffff' : y < -1 ? '#d6e2ee' : '#f2f7fc'));
    for (let a = 0; a < 20; a++) { const an = a / 20 * Math.PI * 2; V.set(Math.round(Math.cos(an) * 5.2), -2, Math.round(Math.sin(an) * 5.2), a & 1 ? '#ff5a3a' : '#ffffff'); }
  },
  capple(V) { sphere(V, 0, 0, 0, 3.7, (x, y, z, d) => (x < 0 && y > 0 && z < 0 ? '#e8fdff' : d > 0.88 ? '#1a9ab8' : ((x + y + z) & 1 ? '#5ee9ff' : '#3fd6f2'))); V.set(0, 3, 0, null); V.box(0, 3, 0, 0, 5, 0, '#6a4a2a'); V.box(1, 5, 0, 2, 5, 1, '#a8ffef'); V.set(3, 6, 1, '#e8fffa'); V.set(-2, 1, -4, '#ffffff'); },
  armor(V) {
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 5; x++) { const sh = y > 2 && (x < -3 || x > 2); const body = x >= -4 && x <= 3; if (!(sh || body)) continue; if (y > 4 && x > -3 && x < 2) continue; const col = (x === -1 || x === 0) && y < 3 ? '#a8b0b8' : y === -6 ? '#9aa4b0' : '#d8dee6'; V.set(x, y, -1, col); V.set(x, y, 0, kc(col, 0.86)); }
    V.set(-1, 1, -2, '#5ee9ff'); V.set(0, 1, -2, '#3fb8d6');
  },
  ingot_iron(V) { ingot(V, '#f4f8fc', '#c8d0da', '#8a929c'); },
  ingot_gold(V) { ingot(V, '#ffe070', '#f0b020', '#b07a10'); },
  gem_crys(V) { gemV(V, '#e0fcff', '#5ee9ff', '#1a8aa8', 1.25); },
  gem_em(V) { gemV(V, '#b8ffd0', '#38e07b', '#14904a', 0.85); },
  hawk(V) { buildHawkVox(V, 1, true); },
  // ================= [gear2] vũ khí / đồ mới =================
  lance(V, it, team) {
    const tc = C(TEAMS[team] ? TEAMS[team].col : '#e5484d');
    V.box(-1, -9, -1, 0, 0, 0, (x, y) => (y === -9 ? '#e0b040' : wrapAt(y))); // cán nắm
    cyl(V, 0, 0, 1, 2, 3.4, (x, y, z, d) => (d > 0.78 ? '#e0b040' : y === 2 ? '#c9d1da' : '#9aa4b0')); // chắn tay hình phễu
    cyl(V, 0, 0, 3, 3, 2.6, () => '#c9d1da');
    for (let y = 4; y <= 27; y++) { const r = Math.max(0.75, 2.4 * (1 - (y - 4) / 25) + 0.35); cyl(V, 0, 0, y, y, r, (x, yy, z) => { const a = Math.atan2(z + 0.5, x + 0.5) + y * 0.45; return Math.sin(a * 2) > 0.3 ? kc(tc, y > 22 ? 1.15 : 1) : (y > 22 ? '#f2f6fa' : '#e8e2d4'); }); }
    V.set(-1, 28, -1, '#ffffff');
  },
  whip(V) {
    handle(V, -7, 1, (y) => (y & 1 ? '#3a2416' : '#5a3a22')); V.box(-1, -8, -1, 0, -8, 0, '#c08a24'); V.box(-2, 2, -2, 1, 2, 1, '#9aa4b0');
    // xích uốn chữ S về phía +Y rồi cong về +X, đuôi là móc thép
    for (let k = 0; k < 18; k++) { const t = k / 17; const x = Math.round(Math.sin(t * Math.PI * 1.6) * 3.2 + t * 4), y = 3 + Math.round(t * 16); V.set(x, y, k & 1 ? -1 : 0, k & 1 ? '#c9d1da' : '#8a929c'); V.set(x - (k & 1), y, k & 1 ? 0 : -1, '#aab2bc'); }
    V.box(7, 19, -1, 8, 20, 0, '#f2f6fa'); V.set(9, 21, -1, '#ffffff'); V.set(8, 21, 0, '#c9d1da');
  },
  fang(V) {
    V.box(-1, -6, -1, 0, -6, 0, '#5a1018'); V.set(-1, -7, -1, '#ff3b52');
    V.box(-1, -5, -1, 0, 1, 0, (x, y) => (y & 1 ? '#2a1418' : '#4a1a22'));
    V.box(-4, 2, -1, 3, 2, 0, (x) => (Math.abs(x + 0.5) > 2.5 ? '#ff3b52' : '#3a1218')); V.set(-5, 3, -1, '#c0182e'); V.set(4, 3, 0, '#c0182e'); V.set(-1, 2, -2, '#ff6a7a'); V.set(0, 2, 1, '#ff6a7a');
    const L = 18;
    for (let y = 3; y <= L; y++) { const t = (y - 3) / (L - 3), off = Math.round(t * t * 1.5); for (let x = -2; x <= 1; x++) for (let z = -1; z <= 0; z++) { if (y > L - 3 && x < -1 + (y - L + 3)) continue; V.set(x + off, y, z, x === 1 ? '#ffd8dc' : x === -2 ? '#7a0c18' : (y % 4 === 0 ? '#e02a40' : '#b8142a')); } }
    for (let y = 5; y < L - 2; y += 3) V.set(-3 + Math.round(((y - 3) / (L - 3)) ** 2 * 1.5), y, -1, '#f4f0e8'); // răng nanh dọc sống
    V.set(2, L, -1, '#ffffff'); V.set(2, L, 0, '#ffe8ea');
  },
  repeater(V, it) {
    ITEM_BUILD.xbow(V, it);
    V.box(-2, -2, 2, 1, 5, 4, (x, y, z) => (y === 5 || x === -2 || x === 1 ? '#3a3e46' : z === 4 ? '#5a606c' : '#4a4e56')); // hộp băng đạn
    for (const x of [-1, 0]) { V.set(x, 6, 3, '#e9eef4'); V.set(x, 7, 3, '#ffffff'); }
    V.box(-3, -6, -2, -3, -4, -2, '#e0b040'); V.set(-4, -5, -2, '#f2d070'); // tay quay nạp
  },
  knife(V) {
    for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; V.set(Math.round(Math.cos(an) * 1.6 - 0.5), -7 + Math.round(Math.sin(an) * 1.6), 0, '#c9d1da'); }
    V.box(-1, -5, -1, 0, -1, 0, (x, y) => (y & 1 ? '#2a2d34' : '#7a2430'));
    V.box(-2, 0, -1, 1, 0, 0, '#5f6873');
    const W = [2, 2, 2, 1, 1, 1, 0]; W.forEach((w, i) => { const y = 1 + i; if (!w) { V.set(-1, y, -1, STEEL.lite); V.set(0, y, 0, STEEL.lite); return; } for (let x = -w; x < w; x++) for (let z = -1; z <= 0; z++) V.set(x, y, z, x === -w ? STEEL.lite : x === w - 1 ? STEEL.mid : STEEL.base); });
  },
  taxe(V) {
    handle(V, -4, 8); V.box(-1, -5, -1, 0, -5, 0, '#c02a2a');
    const prof = [[1, 2], [2, 2], [3, 3], [4, 3]]; for (const [x, h] of prof) for (let y = 7 - h; y <= 7 + h; y++) V.box(x, y, -1, x, y, 0, x === 4 ? STEEL.lite : x === 3 ? STEEL.base : STEEL.mid);
    V.box(-2, 6, -1, -2, 8, 0, STEEL.dark); V.box(-1, 5, -2, 0, 9, 1, (x, y) => (y & 1 ? '#3e2614' : STEEL.dark)); V.set(-1, 9, -1, '#c02a2a');
  },
  web(V) {
    sphere(V, 0, 0, 0, 3.4, (x, y, z, d) => (hsh(x, y, z) > 0.62 && d > 0.6 ? null : d > 0.8 ? '#f4f4f0' : (x + y + z) & 1 ? '#dcdcd6' : '#ffffff'));
    for (const [dx, dy, dz] of [[4, 1, 0], [-4, 0, 1], [0, 4, 0], [1, -4, 0], [0, 1, 4], [0, 0, -4]]) { V.set(dx, dy, dz, '#ffffff'); V.set(Math.round(dx * 1.3), Math.round(dy * 1.3), Math.round(dz * 1.3), '#e8e8e2'); }
    V.set(0, 0, -5, '#3a2a40'); V.set(1, 0, -5, '#3a2a40'); V.set(0, 1, -5, '#ff3b3b'); // nhện nhỏ
  },
  golemkit(V, it, team) { buildGolemVox(V, team, 'all', 1); },
  recall(V) {
    for (let y = -5; y <= 5; y++) for (let x = -4; x <= 4; x++) for (let z = -2; z <= 1; z++) { const d = Math.abs(x + 0.5) * 1.1 + Math.abs(y) * 0.8 + Math.abs(z + 0.5) * 1.6; if (d <= 4.6) V.set(x, y, z, d < 1.8 ? '#eafff4' : (x + y) > 1 ? '#2fbf8a' : d < 3.2 ? '#7cf2c4' : '#44d8a2'); }
    for (let a = 0; a < 18; a++) { const an = a / 18 * Math.PI * 2; V.set(Math.round(Math.cos(an) * 4.6 - 0.5), Math.round(Math.sin(an) * 5.6), 0, a & 1 ? '#e0b040' : '#f2d070'); }
    V.box(-1, 6, -1, 0, 7, 0, '#e0b040'); V.set(-1, 8, -1, '#f2d070');
  },
  compass(V) {
    for (let y = -6; y <= 5; y++) for (let x = -6; x <= 5; x++) { const d = Math.hypot(x + 0.5, y + 0.5); if (d > 6.2) continue; V.set(x, y, 0, d > 5.2 ? '#b8862a' : '#e0b040'); if (d <= 5.2) V.set(x, y, 1, d > 4.6 ? '#c08a24' : ((x === -1 || x === 0) && Math.abs(y + 0.5) > 3.8) || ((y === -1 || y === 0) && Math.abs(x + 0.5) > 3.8) ? '#3a2a14' : '#f4ecd8'); }
    for (let k = 0; k <= 4; k++) { V.set(-1 + (k > 2 ? 0 : 0), k, 2, '#e5484d'); V.set(0, k, 2, '#c0182e'); V.set(-1, -k - 1, 2, '#3a3e46'); V.set(0, -k - 1, 2, '#5a606c'); }
    V.set(-1, 0, 3, '#f2d070'); V.box(-1, 6, 0, 0, 7, 0, '#b8862a');
  },
  milk(V) {
    cyl(V, 0, 0, -5, 2, 3.0, (x, y, z, d) => (d > 0.8 ? (y > 0 ? '#e8f4ff' : '#f6f6f0') : y > 0 ? '#eef6ff' : (x < 0 && z < 0 ? '#ffffff' : '#f2f0e6')));
    cyl(V, 0, 0, 3, 4, 1.6, () => '#e8f4ff'); cyl(V, 0, 0, 5, 6, 1.9, (x, y) => (y === 6 ? '#7fd8ff' : '#3d8bff'));
    V.box(-3, -2, -3, 2, -1, -3, '#3d8bff'); V.set(-1, -1, -4, '#ffffff'); V.set(0, -2, -4, '#ffffff'); // nhãn
  },
  boots(V, it) {
    const c = C(it && it.col ? it.col : '#8a5a34'), d = kc(c, 0.7), l = kc(c, 1.15);
    for (const ox of [-5, 2]) { V.box(ox, -6, -1, ox + 3, 3, 2, (x, y, z) => (y === 3 ? l : z === -1 ? kc(c, 0.92) : c)); V.box(ox, -6, -5, ox + 3, -3, -2, (x, y, z) => (y === -3 ? l : c)); V.box(ox, -7, -5, ox + 3, -7, 2, '#2a2d34');
      if (it && it.boots === 1) { V.set(ox - 1, 2, 0, '#ffffff'); V.set(ox - 2, 3, 0, '#e8f4ff'); V.set(ox - 2, 1, 1, '#ffffff'); } else { V.box(ox, -5, 3, ox + 3, -4, 3, '#9aa4b0'); V.set(ox + 1, 0, -2, d); } }
  },
});
function ingot(V, a, b, c) { for (let y = 0; y < 4; y++) { const s = 3 - y; for (let x = -6 + (y > 0 ? 1 : 0); x <= 5 - (y > 0 ? 1 : 0); x++) for (let z = -3 + (y >> 1); z <= 2 - (y >> 1); z++) V.set(x, y - 2, z, y === 3 ? a : (z === -3 + (y >> 1)) ? b : c); void s; } }
function gemV(V, a, b, c, st) { for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) for (let z = -2; z <= 1; z++) { const d = Math.abs(x + 0.5) * st + Math.abs(y) * (2 - st) * 0.8 + Math.abs(z + 0.5) * 1.2; if (d < 5.2) V.set(x, y, z, d > 4.2 ? c : (x < 0 && y > 0) ? a : b); } }
// tháp canh: chân ba càng + thân + nòng (head=false: cả khối; true: phần đầu dùng riêng)
function buildTurretVox(V, team, all, part) {
  const tc = C(TEAMS[team].col);
  if (all || part === 'base') {
    for (const [dx, dz] of [[-4, -3], [3, -3], [0, 4]]) for (let k = 0; k <= 5; k++) { const x = Math.round(dx * (1 - k / 6)), z = Math.round(dz * (1 - k / 6)), c = k === 0 ? '#2a2d34' : '#5a606c'; V.set(x, k - 7, z, c); V.set(x - Math.sign(dx), k - 7, z, c); V.set(x, k - 7, z - Math.sign(dz), c); }
    cyl(V, 0, 0, -2, -1, 2.6, (x, y) => (y === -1 ? kc(tc, 0.9) : '#3e434d'));
  }
  if (all || part === 'head') {
    const oy = all ? 0 : -2;
    V.box(-3, oy, -3, 2, oy + 4, 2, (x, y, z) => (y === oy + 4 ? kc(tc, 1.1) : x === -3 || x === 2 ? kc(tc, 0.85) : z === -3 ? '#2a2d34' : tc));
    V.box(-2, oy + 1, -4, 1, oy + 2, -4, '#ffe070'); // mắt cảm biến phía trước (-Z)
    for (const x of [-2, 1]) V.box(x, oy + 2, -10, x, oy + 3, -4, (xx, y, z) => (z === -10 ? '#2a2d34' : z & 1 ? '#7a8490' : '#a8b0ba'));
    V.box(-1, oy + 5, -1, 0, oy + 6, 0, '#9aa4b0'); V.set(-1, oy + 7, -1, '#ff3b3b');
  }
}
function buildHawkVox(V, team, all, part) {
  const body = '#8a5a34', wing = '#6b4429', lite = '#e8d8b8', beak = '#ffb020';
  if (all || part === 'body') {
    sphere(V, 0, 0, 0, 2.2, (x, y, z) => (y > 0 ? '#a06a3c' : lite)); V.box(-1, 0, -4, 0, 2, -3, '#a06a3c'); V.set(-1, 2, -4, '#ffffff'); V.set(0, 2, -4, '#ffffff'); V.box(-1, 1, -5, 0, 1, -5, beak); V.set(-1, 0, -6, beak);
    for (let k = 0; k < 4; k++) V.box(-1 - (k > 1), -1 + 0, 3 + k, 0 + (k > 1), 0, 3 + k, k & 1 ? '#5a3a20' : body); // đuôi
    V.set(-2, 3, -3, TEAMS[team].col); V.set(1, 3, -3, TEAMS[team].col);
  }
  for (const sd of [-1, 1]) if (all || part === (sd < 0 ? 'wingL' : 'wingR')) for (let i = 0; i < 8; i++) { const x = sd < 0 ? -2 - i : 1 + i; const ln = 3 - Math.floor(i / 3); for (let z = -1; z < -1 + ln + (i < 3 ? 1 : 0); z++) V.set(x, Math.round(i * 0.25), z, i > 5 ? '#3e2614' : (i + z) & 1 ? wing : '#7c5030'); }
}
// [gear2] khiên tháp sắt: chữ nhật cao, đinh tán, dải màu đội
function shieldTower(V, tc) {
  for (let y = -12; y <= 11; y++) for (let x = -7; x < 7; x++) {
    const rim = x === -7 || x === 6 || y === -12 || y === 11, rivet = (Math.abs(x + 0.5) === 5.5 && (y % 5 === 0)) || (Math.abs(y + 0.5) > 10 && (x & 1));
    const band = y >= -2 && y <= 2; const col = rim ? '#7a828c' : rivet ? '#f2f6fa' : band ? tc : ((x + y * 3) % 7 === 0 ? '#8a929c' : '#a8b0ba');
    V.set(x, y, 0, kc(col, 0.85)); V.set(x, y, 1, col); if (rim) V.set(x, y, 2, '#c9d1da');
  }
  V.box(-2, -1, 2, 1, 2, 3, '#e0b040'); V.box(-1, 0, 4, 0, 1, 4, '#f2d070'); V.box(-3, -2, -2, 2, 0, -2, '#3a2a1e'); V.box(-3, -2, -1, -3, 0, -1, '#3a2a1e'); V.box(2, -2, -1, 2, 0, -1, '#3a2a1e');
}
// [gear2] khiên gai: tròn nhỏ, gai thép phía trước
function shieldThorn(V, tc) {
  for (let y = -7; y <= 6; y++) for (let x = -7; x <= 6; x++) { const d = Math.hypot(x + 0.5, y + 0.5); if (d > 6.9) continue; const col = d > 5.8 ? '#5f6873' : d < 2 ? '#c9d1da' : ((Math.round(Math.atan2(y + 0.5, x + 0.5) * 2.5) & 1) ? tc : kc(tc, 0.7)); V.set(x, y, 0, kc(col, 0.85)); V.set(x, y, 1, col); }
  for (let a = 0; a < 8; a++) { const an = a / 8 * Math.PI * 2, x = Math.round(Math.cos(an) * 4.3 - 0.5), y = Math.round(Math.sin(an) * 4.3 - 0.5); V.set(x, y, 2, '#c9d1da'); V.set(x, y, 3, '#f2f6fa'); }
  V.box(-1, -1, 2, 0, 0, 3, '#c9d1da'); V.box(-1, -1, 4, 0, 0, 5, '#e8eef4'); V.set(-1, -1, 6, '#ffffff');
  V.box(-3, -1, -1, 2, 0, -1, '#3a2a1e');
}
// [gear2] người đá canh: thân (chân + mình + đầu) và cánh tay riêng để vung; part: 'all' | 'body' | 'arm'
function buildGolemVox(V, team, part, mini) {
  const tc = C(TEAMS[team] ? TEAMS[team].col : '#e5484d'); const st = (x, y, z) => { const h = hsh(x, y, z); return h > 0.86 ? '#5c8a3a' : h > 0.6 ? '#8a8a84' : h > 0.3 ? '#9c9a92' : '#aaa79e'; };
  if (part === 'all' || part === 'body') {
    for (const ox of [-4, 1]) V.box(ox, 0, -2, ox + 2, 7, 1, (x, y, z) => (y === 0 ? '#5a5650' : st(x, y, z)));
    V.box(-6, 8, -3, 5, 17, 2, (x, y, z) => (y === 13 && z === -3 ? tc : (y === 12 || y === 14) && z === -3 && Math.abs(x + 0.5) < 4 ? kc(tc, 0.75) : st(x, y, z)));
    V.box(-3, 18, -3, 2, 23, 2, (x, y, z) => st(x, y, z)); V.box(-2, 20, -4, -1, 20, -4, '#7cf2ff'); V.box(0, 20, -4, 1, 20, -4, '#7cf2ff'); V.box(-1, 18, -4, 0, 19, -4, '#6a665e'); // mắt sáng, mũi
    if (part === 'all') for (const ox of [-9, 6]) V.box(ox, 5, -2, ox + 2, 17, 1, (x, y, z) => (y < 7 ? '#6a665e' : st(x, y, z)));
  }
  if (part === 'arm') V.box(-1, -12, -2, 1, 0, 1, (x, y, z) => (y < -10 ? '#6a665e' : y === -6 ? tc : st(x, y, z)));
  void mini;
}
// mô hình thiết bị đặt trên bản đồ (tháp canh, bệ phóng, bẫy keo, ưng) – vẽ bởi gear.js
export function buildGearMeshes(team) {
  const m = (f, sc = PX) => { const V = new Vox(); f(V); return V.mesh(sc, 0.06); };
  return {
    tBase: m((V) => buildTurretVox(V, team, false, 'base'), 1 / 12), tHead: m((V) => buildTurretVox(V, team, false, 'head'), 1 / 12),
    pad: m((V) => { cyl(V, 0, 0, 0, 1, 7.4, (x, y, z, d) => (d > 0.88 ? '#2a2d34' : y === 1 ? (((Math.round(Math.hypot(x + 0.5, z + 0.5) * 1.2)) & 1) ? '#3fcf6e' : '#2c8a4a') : '#3e434d')); for (let k = 0; k < 3; k++) for (let x = -3; x <= 2; x++) V.set(x, 2, 2 - k * 3 - Math.round(Math.abs(x + 0.5) * 0.9), '#eafff0'); for (let a = 0; a < 6; a++) { const an = a / 6 * Math.PI * 2; V.set(Math.round(Math.cos(an) * 6), 2, Math.round(Math.sin(an) * 6), TEAMS[team].col); } }, 1 / 16),
    glue: m((V) => { for (let x = -7; x <= 6; x++) for (let z = -7; z <= 6; z++) { const d = Math.hypot(x + 0.5, z + 0.5) + Math.sin(Math.atan2(z, x) * 5) * 0.8; if (d < 6.2) V.set(x, 0, z, d > 4.8 ? '#d8a820' : '#f5c728'); if (d < 2.5 && (x + z) & 1) V.set(x, 1, z, '#ffe070'); } }, 1 / 16),
    gBody: m((V) => buildGolemVox(V, team, 'body'), 1 / 12), gArm: m((V) => buildGolemVox(V, team, 'arm'), 1 / 12),
    web: m((V) => { for (let x = -7; x <= 6; x++) for (let z = -7; z <= 6; z++) { const d = Math.hypot(x + 0.5, z + 0.5), a = Math.atan2(z + 0.5, x + 0.5); const spoke = Math.abs(Math.sin(a * 4)) < 0.16, ring = Math.abs(d - 2.2) < 0.45 || Math.abs(d - 4.4) < 0.45 || Math.abs(d - 6.3) < 0.4; if (d < 6.9 && (spoke || ring)) V.set(x, 0, z, ring && spoke ? '#ffffff' : '#e6e6e0'); } }, 1 / 14),
    hBody: m((V) => buildHawkVox(V, team, false, 'body'), 1 / 14), hWingL: m((V) => buildHawkVox(V, team, false, 'wingL'), 1 / 14), hWingR: m((V) => buildHawkVox(V, team, false, 'wingR'), 1 / 14),
  };
}
// vòm bảo hộ giường: cầu thấp đa giác (vẽ trong suốt)
export function buildDome() {
  const mb = new MB(); const t = [WT[0], WT[1], WT[0], WT[1]]; const N = 16, M = 8;
  const P = (i, j) => { const th = i / N * Math.PI * 2, ph = j / M * Math.PI / 2; return [Math.cos(th) * Math.cos(ph), Math.sin(ph), Math.sin(th) * Math.cos(ph)]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = P(i, j + 1), b = P(i + 1, j + 1), c = P(i + 1, j), d = P(i, j); const n = P(i + 0.5, j + 0.5); mb.quad(a, b, c, d, n, t, [1, 1, 1]); }
  return mb.build();
}
export const hasItemModel = (id) => { const it = ITEMS[id]; const s = (it && it.sprite) || id; return s === 'baxe' || !!ITEM_BUILD[s]; };
// [arsenal] khối voxel của vật phẩm (dùng cho biểu tượng 3D)
export function itemVox(id, team = 0) {
  const it = ITEMS[id] || { sprite: id }; const V = new Vox(); const s = it.sprite || id;
  if (s === 'baxe') ITEM_BUILD.axe(V, it, team, true); else if (ITEM_BUILD[s]) ITEM_BUILD[s](V, it, team); else voxSprite(V, id, team);
  return V;
}
// voxel hoá hình 16×16 (dày 2, mép sáng/tối) – cho vật phẩm chưa có mẫu riêng
function voxSprite(V, id, team) {
  const P = sprite(id, team);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const p = P[y * 16 + x]; if (!p) continue; const c = [p[0] / 255, p[1] / 255, p[2] / 255]; V.set(x - 8, 15 - y - 8, -1, c); V.set(x - 8, 15 - y - 8, 0, kc(c, 0.85)); }
}
export function buildItem(id, team = 0) {
  const it = ITEMS[id] || { sprite: id }; const V = new Vox(); const s = it.sprite || id;
  const f = s === 'baxe' ? (v) => ITEM_BUILD.axe(v, it, team, true) : ITEM_BUILD[s] ? (v) => ITEM_BUILD[s](v, it, team) : null;
  if (f) f(V); else voxSprite(V, id, team);
  return V.mesh(PX, 0.08);
}
