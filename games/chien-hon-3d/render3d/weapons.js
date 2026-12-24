// Vũ khí dựng theo tham số (chuôi, lưỡi, dài, rộng) lấy từ w.draw và gripOf() của bản 2D nên tầm với nhìn thấy khớp hộp đánh.
// Gốc toạ độ = chỗ tay cầm, trục +y = về phía mũi, +x = cạnh sắc.
import { Builder, MAT, rgb, xf, G } from './geo.js';
import { gripOf } from '../../chien-hon/wpn.js';

function blade(b, y0, y1, w, th, c, edge, m, o = {}) { // lưỡi tiết diện thoi, thuôn về mũi
  const n = 10, v0 = b.count, i0 = b.i.length, R = [];
  for (let i = 0; i <= n; i++) { const u = i / n, y = y0 + (y1 - y0) * u, k = o.shape ? o.shape(u) : u < 0.82 ? 1 - u * 0.22 : (1 - 0.82 * 0.22) * Math.sqrt(Math.max(0, (1 - u) / 0.18)), cx = o.curve ? o.curve * u * u : 0; R.push([y, w * k, th * (0.35 + 0.65 * k), cx]); }
  // mỗi mặt phẳng có đỉnh riêng → cạnh sắc
  for (const [sx, sz, ix, iz] of [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]]) { const base = b.count; for (const [y, ww, tt, cx] of R) { b.vert(cx + sx * ww, y, sz * tt, sx ? edge : c, m); b.vert(cx + ix * ww, y, iz * tt, ix ? edge : c, m); } for (let i = 0; i < n; i++) { const a = base + i * 2; b.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  b.smooth(v0, i0);
}
export function buildWeapon(w, side) {
  const b = new Builder(false), g = gripOf(w), steel = rgb('#dfe5ee'), edge = rgb('#ffffff'), gold = rgb(side ? '#9fb0ba' : '#dcae55'), wrap = rgb(side ? '#24443f' : '#7a1c24'), dark = rgb('#241c1c'), jew = rgb(side ? '#58e0bd' : '#ff5540'), glow = [0, 0.4, 1.5];
  const id = w.base || w.id; let tip = g.reach, base = 12, kind = 'blade';
  if (w.g === 'heavy') { // búa tạ
    kind = 'blunt'; const top = g.reach; b.geo(G.cyl, xf(0, (top - 6 - g.back) / 2, 0, 0, 0, 0, 1.9, top - 6 + g.back, 1.9), rgb('#4a3226'), MAT.wood); for (let i = 0; i < 6; i++) b.geo(G.tor, xf(0, -g.back + 8 + i * 5, 0, Math.PI / 2, 0, 0, 2.1, 2.1, 5), wrap, MAT.leather);
    b.geo(G.sph, xf(0, -g.back, 0, 0, 0, 0, 3.4), gold, MAT.gold);
    const hy = top - 13, iron = rgb(side ? '#59616d' : '#5d5653'), oct = G.cyl8; b.geo(oct, xf(0, hy, 0, 0, 0, Math.PI / 2, 12.5, 30, 12.5), iron, MAT.iron); for (const s of [-1, 1]) { b.geo(oct, xf(s * 13.4, hy, 0, 0, 0, Math.PI / 2, 13.8, 4, 13.8), gold, MAT.gold); b.geo(oct, xf(s * 19, hy, 0, 0, 0, Math.PI / 2, 12.6, 8, 12.6), iron, MAT.iron); b.geo(oct, xf(s * 23.4, hy, 0, 0, 0, Math.PI / 2, 9.4, 2, 9.4), dark, MAT.iron); }
    for (const s of [-1, 1]) { b.geo(G.cyl, xf(0, hy, s * 12.2, Math.PI / 2, 0, 0, 6, 2, 6), gold, MAT.gold); b.geo(G.sph, xf(0, hy, s * 12.8, 0, 0, 0, 4, 4, 1.8), jew, glow); }
    b.geo(G.cone, xf(0, top + 1, 0, 0, 0, 0, 3, 9, 3), gold, MAT.gold); b.geo(G.cyl, xf(0, hy - 14, 0, 0, 0, 0, 3.6, 5, 3.6), gold, MAT.gold); base = hy - 14; tip = top + 2;
  } else if (w.draw.t === 'pole') { // thương
    const sh = g.reach - 27; b.geo(G.cyl8, xf(0, (sh - g.back) / 2, 0, 0, 0, 0, 1.55, sh + g.back, 1.55), rgb(side ? '#2c2f3c' : '#6b2a22'), MAT.lacquer); b.geo(G.cone, xf(0, -g.back - 3, 0, Math.PI, 0, 0, 2, 8, 2), gold, MAT.gold);
    for (const y of [-g.back + 6, -30, -4, 26, sh - 12]) b.geo(G.cyl8, xf(0, y, 0, 0, 0, 0, 2, 3, 2), gold, MAT.gold);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; b.geo(G.cone5, xf(Math.cos(a) * 3.2, sh - 7, Math.sin(a) * 3.2, Math.sin(a) * 0.34 + Math.PI, 0, -Math.cos(a) * 0.34, 1.7, 17 + (i % 3) * 3, 1.7), i % 2 ? rgb(side ? '#4f9a8c' : '#d3323c') : rgb(side ? '#33695f' : '#8f1c26'), MAT.fur); }
    b.geo(G.cyl8, xf(0, sh + 1, 0, 0, 0, 0, 2.8, 7, 2.8), gold, MAT.gold); b.geo(G.sph, xf(0, sh + 1, 2.4, 0, 0, 0, 1.5), jew, glow);
    blade(b, sh + 3, g.reach + 2, 5.4, 1.35, steel, edge, MAT.steel, { shape: (u) => (u < 0.24 ? 0.4 + u * 2.5 : Math.pow(Math.max(0, 1 - (u - 0.24) / 0.76), 0.72)) }); base = sh - 8; tip = g.reach + 2; kind = 'pierce';
    for (const s of [-1, 1]) b.geo(G.cone5, xf(s * 5.4, sh + 7.5, 0, 0, 0, -s * 0.75, 1.3, 9, 0.8), steel, MAT.steel);
  } else { // kiếm
    const L = g.reach, wd = Math.max(3.1, (w.draw.w || 6) * 0.56); blade(b, 6, L, wd, 1.15, steel, edge, MAT.steel, { curve: w.draw.curve ? 6 : 0 }); b.geo(G.box, xf(0, 6 + L * 0.36, 0, 0, 0, 0, 1, L * 0.64, 2.05), rgb('#aeb9ca'), MAT.steel);
    b.geo(G.cyl8, xf(0, -2, 0, 0, 0, 0, 1.75, 17, 1.6), wrap, MAT.leather); for (let i = 0; i < 5; i++) b.geo(G.tor, xf(0, -8 + i * 3, 0, Math.PI / 2, 0.16, 0, 1.75, 1.75, 2.6), gold, MAT.gold);
    b.geo(G.sph, xf(0, 7, 0, 0, 0, 0, 4.2, 2.7, 2.4), gold, MAT.gold); for (const s of [-1, 1]) { b.geo(G.cone5, xf(s * 6, 8.4, 0, 0, 0, -s * 1.05, 1.9, 9, 1.6), gold, MAT.gold); b.geo(G.sph, xf(0, 7.2, s * 2, 0, 0, 0, 1.6, 1.6, 1.1), jew, glow); }
    b.geo(G.sph, xf(0, -11.6, 0, 0, 0, 0, 2.6, 2.2, 2.4), gold, MAT.gold); base = 14; tip = L;
  }
  void id; return { geo: b.build(), tip, base, off2: g.two ? g.off2 : 0, back: g.back, kind, tris: b.i.length / 3 };
}
