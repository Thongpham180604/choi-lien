// Thủ Giường – dựng lưới mô hình: hộp có UV da, vật phẩm ép khối từ pixel, khối, giường
import { sprite, SKIN_UV } from './atlas.js';
import { BLOCKS, B, ITEMS, TEAMS } from './data.js';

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
export function skinBox(mb, x0, y0, z0, x1, y1, z1, key, inflate = 0) {
  const [u, v, w, h, d] = SKIN_UV[key]; const S = 64;
  const R = { top: [u + d, v, w, d], bottom: [u + d + w, v, w, d], right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + d + w + d, v + d, w, h] };
  const e = 0.02 / S;
  mb.box(x0 - inflate, y0 - inflate, z0 - inflate, x1 + inflate, y1 + inflate, z1 + inflate, (k) => { const r = R[k]; return { uv: [(r[0] + e) / S, (r[1] + e) / S, (r[0] + r[2] - e) / S, (r[1] + r[3] - e) / S] }; });
}
// mô hình nhân vật: 1 px = P đơn vị; các phần có gốc xoay tại 0
export const PX = 1.8 / 32;
export function buildCharacter() {
  const P = PX, parts = {};
  const mk = (fn) => { const mb = new MB(); fn(mb); return mb.build(); };
  parts.head = mk((mb) => skinBox(mb, -4 * P, 0, -4 * P, 4 * P, 8 * P, 4 * P, 'head'));
  parts.hat = mk((mb) => skinBox(mb, -4 * P, 0, -4 * P, 4 * P, 8 * P, 4 * P, 'hat', 0.5 * P));
  parts.body = mk((mb) => skinBox(mb, -4 * P, 0, -2 * P, 4 * P, 12 * P, 2 * P, 'body'));
  parts.arm = mk((mb) => skinBox(mb, -2 * P, -10 * P, -2 * P, 2 * P, 2 * P, 2 * P, 'arm'));
  parts.leg = mk((mb) => skinBox(mb, -2 * P, -12 * P, -2 * P, 2 * P, 0, 2 * P, 'leg'));
  return parts;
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
  const mb = new MB(); const wood = tileUV(5), sheet = tileUV(50 + team), pil = tileUV(54);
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
export function buildOutline() { const mb = new MB(); const t = [WT[0], WT[1], WT[0], WT[1]], c = [0.05, 0.05, 0.08], e = 0.006, w = 0.018, o = -0.004, l = 1.008;
  const bar = (x0, y0, z0, x1, y1, z1) => mb.box(x0, y0, z0, x1, y1, z1, () => ({ uv: t, col: c }));
  for (const a of [o - e, l - w]) for (const b of [o - e, l - w]) { bar(o, a, b, l, a + w + e, b + w + e); bar(a, o, b, a + w + e, l, b + w + e); bar(a, b, o, a + w + e, b + w + e, l); }
  return mb.build(); }
