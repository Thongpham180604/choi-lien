// Thủ Giường – toán ma trận nhỏ (cột chính, kiểu WebGL)
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
export function m4() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; }
export function ident(m) { m.fill(0); m[0] = m[5] = m[10] = m[15] = 1; return m; }
export function persp(m, fovy, asp, n, f) {
  const t = 1 / Math.tan(fovy / 2); m.fill(0);
  m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m;
}
const MR = new Float32Array(16), IR = new Float32Array(16); // [flow] bộ đệm tạm dùng lại (mul/invert gọi hàng trăm lần mỗi khung)
export function mul(o, a, b) {
  const r = MR;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    r[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3];
  }
  o.set(r); return o;
}
// ma trận nhìn từ mắt (x,y,z) với yaw (quay quanh Y, 0 = nhìn về -Z) và pitch
export function viewYP(m, x, y, z, yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // trục camera: right, up, back
  const rx = cy, ry = 0, rz = -sy;
  const fx = -sy * cp, fy = sp, fz = -cy * cp; // hướng nhìn
  const bx = -fx, by = -fy, bz = -fz;
  const ux = by * rz - bz * ry, uy = bz * rx - bx * rz, uz = bx * ry - by * rx;
  m[0] = rx; m[1] = ux; m[2] = bx; m[3] = 0;
  m[4] = ry; m[5] = uy; m[6] = by; m[7] = 0;
  m[8] = rz; m[9] = uz; m[10] = bz; m[11] = 0;
  m[12] = -(rx * x + ry * y + rz * z); m[13] = -(ux * x + uy * y + uz * z); m[14] = -(bx * x + by * y + bz * z); m[15] = 1;
  return m;
}
export function lookDir(yaw, pitch) { const cp = Math.cos(pitch); return [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp]; }
export function invert(o, a) {
  const b = IR;
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!det) return o; det = 1 / det;
  b[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; b[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  b[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; b[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  b[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; b[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  b[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; b[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  b[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; b[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  b[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; b[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  b[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; b[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  b[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; b[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  o.set(b); return o;
}
// biến đổi mô hình: dịch + quay Y + quay X (+ quay Z) + co giãn → ghi vào m
export function trs(m, x, y, z, ry, rx, rz, sx, sy, sz) {
  const cy = Math.cos(ry), sY = Math.sin(ry), cx = Math.cos(rx || 0), sX = Math.sin(rx || 0), cz = Math.cos(rz || 0), sZ = Math.sin(rz || 0);
  // R = Ry * Rx * Rz
  const r00 = cy * cz + sY * sX * sZ, r01 = cx * sZ, r02 = -sY * cz + cy * sX * sZ;
  const r10 = -cy * sZ + sY * sX * cz, r11 = cx * cz, r12 = sY * sZ + cy * sX * cz;
  const r20 = sY * cx, r21 = -sX, r22 = cy * cx;
  m[0] = r00 * sx; m[1] = r01 * sx; m[2] = r02 * sx; m[3] = 0;
  m[4] = r10 * sy; m[5] = r11 * sy; m[6] = r12 * sy; m[7] = 0;
  m[8] = r20 * sz; m[9] = r21 * sz; m[10] = r22 * sz; m[11] = 0;
  m[12] = x; m[13] = y; m[14] = z; m[15] = 1;
  return m;
}
export function xform(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
// rng có hạt giống
export function rngOf(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function hash3(x, y, z) { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
