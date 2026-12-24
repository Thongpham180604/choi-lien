// Chiến Hồn 3D – hình dùng chung của hiệu ứng (tạo một lần; mỗi lô Inst giữ một bản sao vì có thuộc tính iX riêng).
import * as T from '../../vendor/three.min.js';
import { Builder, MAT, rgb, xf, G } from '../geo.js';

const strip = (n, fn) => { const g = new T.BufferGeometry(), p = [], U = [], N = [], I = []; for (let i = 0; i <= n; i++) { const [a, b, na, nb] = fn(i / n); p.push(...a, ...b); U.push(i / n, 1, i / n, 0); N.push(...(na || [0, 0, 1]), ...(nb || na || [0, 0, 1])); } for (let i = 0; i < n; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
// ống mở: uv.x quanh vòng, uv.y theo chiều cao (r0 đáy, r1 đỉnh, cao 1, đáy tại y=0)
function tube(r0, r1, seg, rows, twist = 0) { const g = new T.BufferGeometry(), p = [], U = [], N = [], I = []; for (let j = 0; j <= rows; j++) { const v = j / rows, r = r0 + (r1 - r0) * v; for (let i = 0; i <= seg; i++) { const u = i / seg, a = u * Math.PI * 2 + twist * v; p.push(Math.cos(a) * r, v, Math.sin(a) * r); N.push(Math.cos(a), 0.2, Math.sin(a)); U.push(u, v); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }

export function makeShapes() {
  // lưỡi gió (hình lưỡi liềm trong mặt phẳng XY, phình về +X): uv.y = 1 ở mép ngoài sáng
  const cres = strip(28, (u) => { const a = (u - 0.5) * 2.5, w = 0.46 * Math.pow(Math.cos(a * 1.24), 0.8); return [[Math.cos(a) - 0.8, Math.sin(a), 0], [Math.cos(a) * (1 - Math.max(0, w)) - 0.8, Math.sin(a) * (1 - Math.max(0, w)), 0]]; });
  // vòng phẳng trong mặt phẳng XZ (bán kính 1, dày 0.5): uv.y = bán kính trong→ngoài
  const ring = strip(40, (u) => { const a = u * Math.PI * 2; return [[Math.cos(a), 0, Math.sin(a)], [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [0, 1, 0]]; });
  // cột sóng dọc +X, dài 1, bán kính 1: uv.x dọc chiều dài
  const beam = (() => { const g = new T.CylinderGeometry(1, 1, 1, 18, 6, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0); const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i), u.getX(i)); return g; })();
  const plane = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const orb = new T.IcosahedronGeometry(1, 3);
  const twister = tube(0.22, 1, 28, 10, 2.4);
  const aura = tube(0.55, 0.32, 22, 6, 0);
  const ghost = new T.SphereGeometry(1, 10, 8);
  // khối đặc
  const shard = new T.CylinderGeometry(0.02, 0.34, 1, 6, 1).translate(0, 0.5, 0);
  const rock = (() => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.32 * Math.abs(Math.sin(p.getX(i) * 9 + p.getY(i) * 7 + p.getZ(i) * 5)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; })();
  const ball = new T.SphereGeometry(1, 14, 10);
  const box = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(1, 1, 1, 10, 1);
  // đầu rồng: khối ghép (mõm hướng +X)
  const db = new Builder(false), gc = rgb('#ffffff'); db.geo(G.sph, xf(0, 0, 0, 0, 0, 0, 0.55, 0.42, 0.42), gc, MAT.gold); db.geo(G.box, xf(0.62, -0.02, 0, 0, 0, -0.12, 0.8, 0.26, 0.42), gc, MAT.gold); db.geo(G.box, xf(0.5, -0.32, 0, 0, 0, -0.42, 0.8, 0.13, 0.34), gc, MAT.gold);
  for (const z of [-1, 1]) { db.geo(G.cone5, xf(-0.45, 0.42, z * 0.24, z * 0.35, 0, 0.95, 0.07, 0.95, 0.07), gc, MAT.gold); db.geo(G.cone5, xf(-0.42, -0.06, z * 0.44, z * 1.1, 0, 1.2, 0.2, 0.7, 0.09), gc, MAT.gold); for (let i = 0; i < 4; i++) db.geo(G.cone5, xf(0.4 + i * 0.17, -0.19, z * 0.16, Math.PI, 0, 0, 0.035, 0.15, 0.035), gc, MAT.gold); }
  const dragon = db.build(); for (const k of Object.keys(dragon.attributes)) if (k !== 'position' && k !== 'normal') dragon.deleteAttribute(k); if (!dragon.attributes.normal) dragon.computeVertexNormals();
  return { cres, ring, beam, plane, orb, twister, aura, ghost, shard, rock, ball, box, cyl, dragon };
}
