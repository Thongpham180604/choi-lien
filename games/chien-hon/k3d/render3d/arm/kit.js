// Bộ dựng hình thủ tục cho vũ khí/giáp: mọi khối gom vào một Builder (geo.js) → một lưới, một lượt vẽ.
// Thêm: khung toạ độ lồng nhau (push/pop), tiện tròn (lathe), ống theo đường (tube), tấm vát cạnh từ đa giác (slab),
// lưỡi rèn nhiều mặt vát + rãnh máu (blade). Màu là [r,g,b] tuyến tính 0..1, chất liệu M.* = [kim loại, nhám, phát sáng].
import * as T from '../../vendor/three.min.js';
import { Builder, rgb, xf, seg, G } from '../geo.js';

export { rgb, xf, seg, G };
export const M = { steel: [0.95, 0.24, 0], edge: [1, 0.1, 0], dsteel: [0.9, 0.42, 0], iron: [0.85, 0.55, 0], gold: [0.97, 0.3, 0], bronze: [0.92, 0.38, 0], silver: [0.97, 0.2, 0],
  wood: [0, 0.72, 0], lacq: [0.05, 0.3, 0], leather: [-0.3, 0.66, 0], cord: [-0.2, 0.82, 0], cloth: [-0.2, 0.86, 0], fur: [-0.4, 0.96, 0], bone: [0, 0.5, 0], horn: [0.05, 0.38, 0], stone: [0, 0.92, 0],
  plastic: [0.05, 0.42, 0], rubber: [0, 0.9, 0], glass: [0.3, 0.06, 0.15], crystal: [0.2, 0.08, 0.55], paper: [0, 0.9, 0.05], silk: [-0.5, 0.45, 0.02], feather: [-0.4, 0.8, 0], skin: [-0.1, 0.62, 0],
  gem: [0.2, 0.12, 1.1], glow: [0, 0.6, 1.6], hot: [0, 0.7, 2.6], energy: [0, 0.5, 3.2] };
export const glowM = (k) => [0, 0.5, k];
const C = new T.Color();
export const col = (c) => (Array.isArray(c) ? c : (C.set(c), [C.r, C.g, C.b]));
export const mixc = (a, b, t) => { a = col(a); b = col(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const tone = (a, k) => { a = col(a); return k >= 0 ? [a[0] + (1 - a[0]) * k, a[1] + (1 - a[1]) * k, a[2] + (1 - a[2]) * k] : [a[0] * (1 + k), a[1] * (1 + k), a[2] * (1 + k)]; };
export const lumc = (a) => { a = col(a); return a[0] * 0.3 + a[1] * 0.55 + a[2] * 0.15; };

// khối dùng chung thêm (ít mặt – điện thoại)
export const GX = { cyl6: new T.CylinderGeometry(1, 1, 1, 6), cyl10: new T.CylinderGeometry(1, 1, 1, 10), cyl16: new T.CylinderGeometry(1, 1, 1, 16), cone4: new T.ConeGeometry(1, 1, 4), cone8: new T.ConeGeometry(1, 1, 8),
  gem: new T.IcosahedronGeometry(1, 0), ball: new T.SphereGeometry(1, 12, 8), ballL: new T.SphereGeometry(1, 8, 6), tor: new T.TorusGeometry(1, 0.18, 6, 16), torT: new T.TorusGeometry(1, 0.1, 5, 20), torL: new T.TorusGeometry(1, 0.22, 6, 12),
  hemi: new T.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), disc: new T.CylinderGeometry(1, 1, 1, 20), box: G.box };
const _m = new T.Matrix4(), _v = new T.Vector3(), _n = new T.Vector3(), _nm = new T.Matrix3();

export class Mk {
  constructor(skin) { this.b = new Builder(!!skin); this.M = new T.Matrix4(); this.st = []; this.w = skin ? [[0, 1]] : null; }
  push(m) { this.st.push(this.M.clone()); this.M.multiply(m); return this; }
  pop() { this.M = this.st.pop(); return this; }
  at(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { return this.push(xf(x, y, z, rx, ry, rz, s, s, s)); }
  weight(w) { this.w = w; return this; }
  // khối Three.js có sẵn đặt bằng ma trận cục bộ
  geo(g, m, c, mat) { this.b.geo(g, _m.multiplyMatrices(this.M, m), col(c), mat, this.w); return this; }
  box(x, y, z, sx, sy, sz, c, mat, rx = 0, ry = 0, rz = 0) { return this.geo(G.box, xf(x, y, z, rx, ry, rz, sx, sy, sz), c, mat); }
  cyl(x, y, z, r, h, c, mat, rx = 0, ry = 0, rz = 0, g = G.cyl8, r2) { return this.geo(g, xf(x, y, z, rx, ry, rz, r, h, r2 ?? r), c, mat); }
  ball(x, y, z, rx, ry, rz, c, mat, g = GX.ball) { return this.geo(g, xf(x, y, z, 0, 0, 0, rx, ry ?? rx, rz ?? rx), c, mat); }
  gem(x, y, z, r, c, mat = M.gem) { return this.geo(GX.gem, xf(x, y, z, 0.3, 0.2, 0, r, r * 1.25, r * 0.8), c, mat); }
  // thanh nối hai điểm (bán kính r, khối g)
  rod(a, b, r, c, mat, g = G.cyl8) { return this.geo(g, seg(a[0], a[1], a[2], b[0], b[1], b[2], r), c, mat); }
  // đỉnh có biến đổi theo khung hiện tại
  V(x, y, z, c, mat) { _v.set(x, y, z).applyMatrix4(this.M); return this.b.vert(_v.x, _v.y, _v.z, c, mat, this.w); }
  // tiện tròn quanh trục y: P = [[y, r, màu?, chất?]…]; seg cạnh; các vòng liền nhau, pháp tuyến trơn
  lathe(P, seg, c, mat, o = {}) { const b = this.b, v0 = b.count, i0 = b.i.length, n = seg, rz = o.rz || 1, ph = o.ph || 0, seam = [];
    for (const p of P) { const cc = col(p[2] || c), mm = p[3] || mat, first = b.count; for (let k = 0; k <= n; k++) { const a = ph + k / n * Math.PI * 2; this.V(Math.cos(a) * p[1], p[0], Math.sin(a) * p[1] * rz, cc, mm); } seam.push([first, first + n]); }
    for (let q = 0; q < P.length - 1; q++) for (let k = 0; k < n; k++) { const a = v0 + q * (n + 1) + k, bb = a + 1, cc = a + n + 1, d = cc + 1; b.i.push(a, cc, bb, bb, cc, d); }
    if (!o.open) for (const end of [0, 1]) { const p = P[end ? P.length - 1 : 0]; if (p[1] < 0.02) continue; const base = v0 + (end ? P.length - 1 : 0) * (n + 1), ct = this.V(0, p[0], 0, col(p[2] || c), p[3] || mat); for (let k = 0; k < n; k++) { const a = base + k; if (end) b.i.push(a, ct, a + 1); else b.i.push(a, a + 1, ct); } }
    if (o.flat) this.flatShade(v0, i0); else b.smooth(v0, i0, seam); this.fixDir(v0, i0); return this; }
  // ống bán kính r(u) theo đường gấp khúc pts [[x,y,z]…] (khung song song – không xoắn)
  tube(pts, r, seg, c, mat, o = {}) { const b = this.b, v0 = b.count, i0 = b.i.length, n = pts.length, up = new T.Vector3(...(o.up || [0, 0, 1])), seam = [];
    const P = pts.map((p) => new T.Vector3(...p)); let side = new T.Vector3();
    for (let i = 0; i < n; i++) { const tg = new T.Vector3().subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); if (i === 0) side.crossVectors(tg, up); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.addScaledVector(tg, -side.dot(tg)).normalize(); const bin = new T.Vector3().crossVectors(tg, side), u = i / (n - 1), rr = typeof r === 'function' ? r(u) : r, cc = col(typeof c === 'function' ? c(u, i) : c), first = b.count;
      for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, ca = Math.cos(a) * rr, sa = Math.sin(a) * rr * (o.flat || 1); this.V(P[i].x + side.x * ca + bin.x * sa, P[i].y + side.y * ca + bin.y * sa, P[i].z + side.z * ca + bin.z * sa, cc, mat); } seam.push([first, first + seg]); }
    for (let q = 0; q < n - 1; q++) for (let k = 0; k < seg; k++) { const a = v0 + q * (seg + 1) + k, bb = a + 1, cc = a + seg + 1, d = cc + 1; b.i.push(a, bb, cc, bb, d, cc); }
    if (o.cap !== false) for (const end of [0, 1]) { const i = end ? n - 1 : 0, rr = typeof r === 'function' ? r(end) : r; if (rr < 0.02) continue; const base = v0 + i * (seg + 1), ct = this.V(P[i].x, P[i].y, P[i].z, col(typeof c === 'function' ? c(end, i) : c), mat); for (let k = 0; k < seg; k++) { const a = base + k; if (end) b.i.push(a, a + 1, ct); else b.i.push(a, ct, a + 1); } }
    b.smooth(v0, i0, seam); this.fixDir(v0, i0, P); return this; }
  // tấm phẳng từ đa giác 2D (mặt phẳng xy), dày th theo z, vát cạnh bv – ExtrudeGeometry của Three.js
  slab(poly, th, bv, c, mat, m, o = {}) { const s = new T.Shape(); poly.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); if (o.holes) for (const h of o.holes) { const hp = new T.Shape(); h.forEach((p, i) => (i ? hp.lineTo(p[0], p[1]) : hp.moveTo(p[0], p[1]))); s.holes.push(hp); }
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.01, th - bv * 2), bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv * (o.bs ?? 0.8), bevelSegments: o.bseg || 1, curveSegments: o.cs || 6 }); g.translate(0, 0, -(th - bv * 2) / 2);
    const cc = col(c), cf = o.edge ? col(o.edge) : null; // màu mép vát khác mặt
    if (cf) { const P = g.attributes.position, N = g.attributes.normal; const fn = (V, k) => (Math.abs(N.getZ(k)) > 0.85 ? cc : cf); void P; this.b.geo(g, _m.multiplyMatrices(this.M, m || new T.Matrix4()), fn, mat, this.w); }
    else this.geo(g, m || new T.Matrix4(), cc, mat); g.dispose(); return this; }
  // đổi sang pháp tuyến phẳng (cạnh sắc) cho đoạn đỉnh vừa thêm: tách đỉnh theo tam giác
  flatShade(v0, i0) { const b = this.b, I = b.i.slice(i0); b.i.length = i0; const cp = (k) => { const id = b.count; for (const A of [b.p, b.n, b.c, b.m]) A.push(A[k * 3], A[k * 3 + 1], A[k * 3 + 2]); if (b.skin) { for (let j = 0; j < 4; j++) { b.si.push(b.si[k * 4 + j]); b.sw.push(b.sw[k * 4 + j]); } } return id; };
    for (let t = 0; t < I.length; t += 3) { const a = cp(I[t]), c1 = cp(I[t + 1]), d = cp(I[t + 2]); b.i.push(a, c1, d); const p = b.p, ux = p[c1 * 3] - p[a * 3], uy = p[c1 * 3 + 1] - p[a * 3 + 1], uz = p[c1 * 3 + 2] - p[a * 3 + 2], vx = p[d * 3] - p[a * 3], vy = p[d * 3 + 1] - p[a * 3 + 1], vz = p[d * 3 + 2] - p[a * 3 + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; for (const q of [a, c1, d]) { b.n[q * 3] = x; b.n[q * 3 + 1] = y; b.n[q * 3 + 2] = z; } }
    // đỉnh cũ không còn dùng: để nguyên (rẻ hơn dọn) – chỉ thêm ít byte
    void v0; }
  // bảo đảm tam giác quay mặt ra ngoài (so pháp tuyến với tâm khối)
  fixDir(v0, i0, P) { const b = this.b; let cx = 0, cy = 0, cz = 0, n = 0; for (let k = v0; k < b.count; k++) { cx += b.p[k * 3]; cy += b.p[k * 3 + 1]; cz += b.p[k * 3 + 2]; n++; } if (!n) return; cx /= n; cy /= n; cz /= n; void P;
    let s = 0; for (let t = i0; t < b.i.length; t += 3) { const a = b.i[t], c1 = b.i[t + 1], d = b.i[t + 2], p = b.p, ux = p[c1 * 3] - p[a * 3], uy = p[c1 * 3 + 1] - p[a * 3 + 1], uz = p[c1 * 3 + 2] - p[a * 3 + 2], vx = p[d * 3] - p[a * 3], vy = p[d * 3 + 1] - p[a * 3 + 1], vz = p[d * 3 + 2] - p[a * 3 + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; s += x * (p[a * 3] - cx) + y * (p[a * 3 + 1] - cy) + z * (p[a * 3 + 2] - cz); }
    if (s < 0) for (let t = i0; t < b.i.length; t += 3) { const q = b.i[t + 1]; b.i[t + 1] = b.i[t + 2]; b.i[t + 2] = q; }
    // pháp tuyến cũng phải hướng ra
    let sn = 0; for (let k = v0; k < b.count; k++) sn += b.n[k * 3] * (b.p[k * 3] - cx) + b.n[k * 3 + 1] * (b.p[k * 3 + 1] - cy) + b.n[k * 3 + 2] * (b.p[k * 3 + 2] - cz); if (sn < 0) for (let k = v0 * 3; k < b.n.length; k++) b.n[k] = -b.n[k]; }
  // ---- lưỡi rèn: tiết diện nhiều mặt vát, mép mài sáng, rãnh máu, gờ shinogi; đỉnh mỗi dải riêng → cạnh vát sắc nét ----
  // P: bladeProfile; o: { th: dày sống, single: một lưỡi (mép +x), ridge: vị trí gờ (-1..1), fuller: [u0,u1], col: {flat, edge, spine, fuller, hamon}, mat, y0 }
  blade(P, o) { const b = this.b, n = P.n, y0 = o.y0 || 0, th = o.th, single = !!o.single, cF = col(o.flat), cE = col(o.edge), cS = col(o.spine || o.flat), cU = col(o.fuller || tone(o.flat, -0.35)), cH = o.hamon ? col(o.hamon) : null, mF = o.mat || M.steel, mE = o.emat || M.edge;
    // tiết diện: [s (-1 sống/mép dưới … 1 mép trên), z (độ dày tương đối), vai trò]
    const fu = o.fuller, rg = o.ridge ?? (single ? -0.35 : 0);
    const S = single ? [[-1, 0.62, 'S'], [rg, 1, 'F'], [0.42, 0.5, 'H'], [1, 0, 'E']] : fu ? [[-1, 0, 'E'], [-0.6, 0.48, 'F'], [-0.3, 0.86, 'F'], [-0.12, 0.6, 'U'], [0.12, 0.6, 'U'], [0.3, 0.86, 'F'], [0.6, 0.48, 'E'], [1, 0, 'E']] : [[-1, 0, 'E'], [-0.62, 0.45, 'F'], [0, 1, 'F'], [0.62, 0.45, 'E'], [1, 0, 'E']];
    const thk = (i) => { const u = i / n; return th * (o.taper ? 1 - u * o.taper : 1 - u * 0.45) * Math.max(0.16, Math.min(1, (P.top[i] - P.bot[i]) / (o.wref || (P.top[0] - P.bot[0]) || 1) * 1.4)); };
    const pt = (i, j, sz) => { const s = S[j][0], mid = (P.top[i] + P.bot[i]) / 2, half = (P.top[i] - P.bot[i]) / 2, x = mid + s * half; let z = S[j][1]; const u = i / n; if (fu && S[j][2] === 'U' && (u < fu[0] || u > fu[1])) z = 0.95; if (fu && j > 0 && j < S.length - 1 && S[j][2] === 'F' && (u < fu[0] || u > fu[1])) z = Math.max(z, 0.9); return [x, y0 + P.y[i], z * thk(i) * sz]; };
    const roleC = (r, u) => (r === 'E' ? cE : r === 'S' ? cS : r === 'U' ? (fu && u >= fu[0] && u <= fu[1] ? cU : cF) : r === 'H' ? (cH || cE) : cF);
    for (const sz of [1, -1]) for (let j = 0; j < S.length - 1; j++) { const v0 = b.count, i0 = b.i.length, r = S[j + 1][2] === 'E' && S[j][2] !== 'F' ? 'E' : S[j][2] === 'E' && j === 0 ? 'E' : S[j + 1][2] === 'E' ? (single ? 'H' : 'E') : S[j][2] === 'U' || S[j + 1][2] === 'U' ? 'U' : S[j][2] === 'S' ? 'F' : 'F';
      for (let i = 0; i <= n; i++) { const u = i / n, cc = roleC(r, u), mm = r === 'E' || r === 'H' ? mE : mF; const a = pt(i, j, sz), c2 = pt(i, j + 1, sz); this.V(a[0], a[1], a[2], cc, mm); this.V(c2[0], c2[1], c2[2], cc, mm); }
      for (let i = 0; i < n; i++) { const a = v0 + i * 2; b.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.flatStrip(v0, i0); this.fixStrip(v0, i0, [0, 0, sz]); }
    if (single) { const v0 = b.count, i0 = b.i.length; for (let i = 0; i <= n; i++) { const a = pt(i, 0, 1), c2 = pt(i, 0, -1); this.V(a[0], a[1], a[2], cS, mF); this.V(c2[0], c2[1], c2[2], cS, mF); } for (let i = 0; i < n; i++) { const a = v0 + i * 2; b.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.flatStrip(v0, i0); this.fixStrip(v0, i0, [-1, 0, 0]); }
    // nắp gốc lưỡi
    { const v0 = b.count; for (let j = 0; j < S.length; j++) { const a = pt(0, j, 1); this.V(a[0], a[1], a[2], cF, mF); } for (let j = S.length - 1; j >= 0; j--) { const a = pt(0, j, -1); this.V(a[0], a[1], a[2], cF, mF); } const m = b.count - v0; for (let k = 1; k < m - 1; k++) b.i.push(v0, v0 + k + 1, v0 + k); for (let k = v0; k < b.count; k++) { _n.set(0, -1, 0).transformDirection(this.M); b.n[k * 3] = _n.x; b.n[k * 3 + 1] = _n.y; b.n[k * 3 + 2] = _n.z; } }
    return this; }
  // pháp tuyến mỗi dải: trơn dọc chiều dài, phẳng ngang (mặt vát)
  flatStrip(v0, i0) { this.b.smooth(v0, i0); }
  fixStrip(v0, i0, ax) { const b = this.b; _n.set(ax[0], ax[1], ax[2]).transformDirection(this.M); let s = 0; for (let k = v0; k < b.count; k++) s += b.n[k * 3] * _n.x + b.n[k * 3 + 1] * _n.y + b.n[k * 3 + 2] * _n.z; if (s < 0) { for (let k = v0 * 3; k < b.n.length; k++) b.n[k] = -b.n[k]; for (let t = i0; t < b.i.length; t += 3) { const q = b.i[t + 1]; b.i[t + 1] = b.i[t + 2]; b.i[t + 2] = q; } } }
  get tris() { return this.b.i.length / 3; }
  build() { return this.b.build(); }
}
// chép lưới đã dựng (BufferGeometry của Builder) vào một Builder khác qua ma trận m, gắn trọng số xương w
export function append(dst, geo, m, w) { const P = geo.attributes.position, N = geo.attributes.normal, Cc = geo.attributes.color, A = geo.attributes.aMat, base = dst.count; _nm.getNormalMatrix(m); const flip = m.determinant() < 0;
  for (let k = 0; k < P.count; k++) { _v.fromBufferAttribute(P, k).applyMatrix4(m); const id = dst.vert(_v.x, _v.y, _v.z, [Cc.getX(k), Cc.getY(k), Cc.getZ(k)], [A.getX(k), A.getY(k), A.getZ(k)], typeof w === 'function' ? w(_v) : w); _n.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize(); dst.n[id * 3] = _n.x; dst.n[id * 3 + 1] = _n.y; dst.n[id * 3 + 2] = _n.z; }
  const I = geo.index; for (let k = 0; k < I.count; k += 3) { const a = base + I.getX(k), b = base + I.getX(k + 1), c = base + I.getX(k + 2); if (flip) dst.i.push(a, c, b); else dst.i.push(a, b, c); } }
