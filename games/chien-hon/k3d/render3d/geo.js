// Dựng hình thủ tục: gom nhiều khối vào MỘT lưới (một lượt vẽ) với màu đỉnh, chất liệu theo đỉnh (kim loại, nhám, phát sáng) và trọng số xương.
import * as T from '../vendor/three.min.js';

const C = new T.Color(), V = new T.Vector3(), NM = new T.Matrix3(), M4 = new T.Matrix4();
// aMat.x âm = mã chất cho ánh sáng riêng (looks.js): −0.1 da, −0.2 vải, −0.3 da thuộc, −0.4 tóc/lông, −0.5 lụa (kim loại = 0 với vật liệu phi kim)
export const MAT = { cloth: [-0.2, 0.86, 0], skin: [-0.1, 0.62, 0], hair: [-0.4, 0.5, 0], leather: [-0.3, 0.66, 0], steel: [0.92, 0.3, 0], iron: [0.85, 0.48, 0], gold: [0.95, 0.34, 0], stone: [0, 0.9, 0], wood: [0, 0.74, 0], roof: [0.1, 0.55, 0], glow: [0, 0.6, 1.6], fur: [-0.4, 0.96, 0], lacquer: [0.05, 0.34, 0] };
export const rgb = (c) => { C.set(c); return [C.r, C.g, C.b]; };

export class Builder {
  constructor(skin) { this.skin = !!skin; this.p = []; this.n = []; this.c = []; this.m = []; this.si = []; this.sw = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, col, mat, w) {
    this.p.push(x, y, z); this.n.push(0, 1, 0); this.c.push(col[0], col[1], col[2]); this.m.push(mat[0], mat[1], mat[2]);
    if (this.skin) { let s = 0; const a = w.slice(0, 4); for (const q of a) s += q[1]; for (let k = 0; k < 4; k++) { this.si.push(a[k] ? a[k][0] : 0); this.sw.push(a[k] ? a[k][1] / s : 0); } }
    return this.count - 1;
  }
  // pháp tuyến trơn cho các đỉnh từ v0, tam giác từ i0; seam: [[a, b]…] cặp đỉnh trùng chỗ ở đường nối
  smooth(v0, i0, seam) {
    const n = this.n, p = this.p, I = this.i; for (let k = v0 * 3; k < n.length; k++) n[k] = 0;
    for (let k = i0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } }
    if (seam) for (const [a, b] of seam) for (let k = 0; k < 3; k++) { const s = n[a * 3 + k] + n[b * 3 + k]; n[a * 3 + k] = n[b * 3 + k] = s; }
    for (let k = v0 * 3; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; }
  }
  // Ống qua các vòng ngang. ring: { y, x, z, rx, rz, e (độ vuông: 2 = elip), c, m, w } – c có thể là hàm (góc 0..1) → màu
  loft(rings, seg = 16, o = {}) {
    const v0 = this.count, i0 = this.i.length, seam = [], per = seg + 1;
    for (const r of rings) { const e = 2 / (r.e || 2.2), first = this.count;
      for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), f = r.f ? r.f(a) : 1;
        this.vert((r.x || 0) + Math.sign(ca) * Math.pow(Math.abs(ca), e) * r.rx * f, r.y + (r.dy ? r.dy(a) : 0), (r.z || 0) + Math.sign(sa) * Math.pow(Math.abs(sa), e) * r.rz * f, typeof r.c === 'function' ? r.c(a) : r.c, r.m || MAT.cloth, typeof r.w === 'function' ? r.w(a) : r.w); }
      seam.push([first, first + seg]); }
    const up = rings[rings.length - 1].y > rings[0].y !== !!o.flip;
    for (let q = 0; q < rings.length - 1; q++) for (let k = 0; k < seg; k++) { const a = v0 + q * per + k, b = a + 1, c = a + per, d = c + 1; if (up) this.i.push(a, c, b, b, c, d); else this.i.push(a, b, c, b, d, c); }
    for (const end of [0, 1]) { if (o.open === true || (o.open === 'top' && end) || (o.open === 'bottom' && !end)) continue; const r = rings[end ? rings.length - 1 : 0], base = v0 + (end ? rings.length - 1 : 0) * per, col = typeof r.c === 'function' ? r.c(0) : r.c, ct = this.vert(r.x || 0, r.y, r.z || 0, col, r.m || MAT.cloth, typeof r.w === 'function' ? r.w(0) : r.w);
      for (let k = 0; k < seg; k++) { const a = base + k, b = a + 1; if (!!end === up) this.i.push(a, ct, b); else this.i.push(a, b, ct); } }
    this.smooth(v0, i0, seam); return this;
  }
  // Khối có sẵn của Three.js, đặt bằng ma trận, gắn cứng vào một xương (hoặc theo w)
  geo(g, mat4, col, mat, w) {
    const base = this.count, P = g.attributes.position, N = g.attributes.normal; NM.getNormalMatrix(mat4); const flip = mat4.determinant() < 0;
    for (let k = 0; k < P.count; k++) { V.fromBufferAttribute(P, k).applyMatrix4(mat4); const c = typeof col === 'function' ? col(V, k) : col, id = this.vert(V.x, V.y, V.z, c, mat || MAT.cloth, typeof w === 'function' ? w(V) : w); V.fromBufferAttribute(N, k).applyMatrix3(NM).normalize(); this.n[id * 3] = V.x; this.n[id * 3 + 1] = V.y; this.n[id * 3 + 2] = V.z; }
    const ix = g.index; const cnt = ix ? ix.count : P.count; for (let k = 0; k < cnt; k += 3) { const a = base + (ix ? ix.getX(k) : k), b = base + (ix ? ix.getX(k + 1) : k + 1), c = base + (ix ? ix.getX(k + 2) : k + 2); if (flip) this.i.push(a, c, b); else this.i.push(a, b, c); }
    return this;
  }
  build() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new T.Float32BufferAttribute(this.m, 3));
    if (this.skin) { g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.sw, 4)); }
    g.setIndex(this.count > 65535 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1)); return g;
  }
}
// ma trận từ vị trí, góc Euler (radian), tỉ lệ
const E = new T.Euler(), Q = new T.Quaternion(), P0 = new T.Vector3(), S0 = new T.Vector3();
export function xf(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { return new T.Matrix4().compose(P0.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S0.set(sx, sy, sz)); }
// ma trận đưa trục y đơn vị thành đoạn a→b
export function seg(ax, ay, az, bx, by, bz, r = 1) { const d = new T.Vector3(bx - ax, by - ay, bz - az), L = d.length(); return new T.Matrix4().compose(new T.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.divideScalar(L || 1)), new T.Vector3(r, L, r)); }
export const G = { box: new T.BoxGeometry(1, 1, 1), sph: new T.SphereGeometry(1, 16, 12), sphL: new T.SphereGeometry(1, 10, 8), cyl: new T.CylinderGeometry(1, 1, 1, 14), cyl8: new T.CylinderGeometry(1, 1, 1, 8), cone: new T.ConeGeometry(1, 1, 12), cone5: new T.ConeGeometry(1, 1, 5), tor: new T.TorusGeometry(1, 0.22, 8, 20), dome: new T.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2) };
// xoay quanh trục đứng trước, rồi mới nghiêng (mái tường, mái dốc)
export function xyaw(x, y, z, yaw, tilt, sx, sy, sz) { return new T.Matrix4().makeTranslation(x, y, z).multiply(new T.Matrix4().makeRotationY(yaw)).multiply(new T.Matrix4().makeRotationX(tilt)).multiply(new T.Matrix4().makeScale(sx, sy, sz)); }
export { M4 };
