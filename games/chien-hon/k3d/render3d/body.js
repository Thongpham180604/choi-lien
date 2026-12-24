// Thân hình ba môn phái: một lưới có khung xương, dựng thủ tục trong tư thế nghỉ (đứng thẳng, tay buông). Đơn vị px, x = phía trước, y = lên, z = bên phải.
import { Builder, MAT, rgb, xf, seg, G } from './geo.js';
import { lookN, headwear, BUILD3 } from './look3.js';

export const B = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, uaR: 5, faR: 6, haR: 7, uaL: 8, faL: 9, haL: 10, thR: 11, shR: 12, ftR: 13, thL: 14, shL: 15, ftL: 16 };
export const NB = 17;
export const SKC = 10; // số dây xương quanh vạt áo
// tâm nắm tay (trục cầm chạy theo +x của xương bàn tay) so với cổ tay, px trong tư thế nghỉ – rig.js đặt vũ khí đúng vào lòng nắm
export const GRIP = { x: 0.8, y: -5.6 };
export const REST = { hip: 85, neck: 138, sh: 133, elb: 103, wri: 76, knee: 45, ank: 6, hipW: 8 };

// màu hai phe: ta (đỏ thẫm – ngà) và địch (chàm đen – ngọc)
const PAL = {
  kiem: [{ main: '#a81d26', sub: '#efe3cc', dark: '#2b2230', trim: '#d9a94a', sash: '#efe3cc', hair: '#1b1518', skin: '#e2b08a', boot: '#2a2026', tail: '#d3323c' },
    { main: '#27304f', sub: '#8fb8ae', dark: '#171a28', trim: '#a9b7c4', sash: '#5fa596', hair: '#15131a', skin: '#cf9d78', boot: '#15161f', tail: '#5fa596' }],
  thuong: [{ main: '#a3222c', sub: '#d9b066', dark: '#33272c', trim: '#e0b45a', sash: '#c8323c', hair: '#1a1416', skin: '#d9a47c', boot: '#33262a', tail: '#d3323c' },
    { main: '#2c3b52', sub: '#7f98a8', dark: '#1a1f2c', trim: '#9fb4bd', sash: '#4f9a8c', hair: '#141218', skin: '#c99672', boot: '#1a1c26', tail: '#4f9a8c' }],
  bua: [{ main: '#8f2a26', sub: '#d8c3a0', dark: '#3a2a26', trim: '#cf9d46', sash: '#b8252f', hair: '#2a1a14', skin: '#c98f66', boot: '#3a2a22', tail: '#b8252f' },
    { main: '#2f3a4a', sub: '#a7b3b4', dark: '#1d222c', trim: '#92a4ae', sash: '#3f7f76', hair: '#cfd2d0', skin: '#a9775a', boot: '#1f2129', tail: '#3f7f76' }]
};
export const BUILD = { kiem: { bk: 1, sw: 17, sc: 1 }, thuong: { bk: 1.06, sw: 18.5, sc: 1.02 }, bua: { bk: 1.3, sw: 24, sc: 1.07 } };

// o.cap: đội mũ/giáp đầu của arm (dressRig) → bỏ nón lá, mũ trụ liền thân và búi tóc trên đỉnh để mũ không chồng lên
export function buildBody(cls, side, o = {}) {
  const cap = !!o.cap, lod = o.lod | 0, GS = lod ? G.sphL : G.sph, SG = (n) => (lod ? Math.max(6, Math.round(n * 0.62)) : n);
  // o.look (đợt 40): ngoại hình của người chơi / đấu sĩ có look → màu da, tóc, áo, quần, đai, khăn, mắt + kiểu tóc/râu/dấu mặt/vóc người thật
  const N = lookN(o.look), P = { ...PAL[cls][side] }; if (N) { if (N.skin) P.skin = N.skin; if (N.hairC) P.hair = N.hairC; if (N.main) { P.main = N.main; P.sub = '#' + [1, 3, 5].map((i) => Math.round(parseInt(N.main.slice(i, i + 2), 16) * 0.66 + 6).toString(16).padStart(2, '0')).join(''); /* vạt trước / cổ áo: cùng màu áo, sẫm hơn (không còn mảng ngà của bảng màu phe) */ } if (N.dark) { P.dark = N.dark; const d = N.dark, lu = (parseInt(d.slice(1, 3), 16) * 0.3 + parseInt(d.slice(3, 5), 16) * 0.55 + parseInt(d.slice(5, 7), 16) * 0.15) / 255; if (lu < 0.3) P.boot = d; } /* quần sáng màu: giữ ủng da sẫm */ if (N.belt) P.sash = N.belt; if (N.scarf) P.tail = N.scarf; }
  const BV = N ? BUILD3[N.build] : null, K = BV ? { ...BUILD[cls], bk: BUILD[cls].bk * BV[0], sw: BUILD[cls].sw * BV[1], sc: BUILD[cls].sc * BV[2] } : BUILD[cls], bk = K.bk, b = new Builder(true), col = {}; for (const k in P) col[k] = rgb(P[k]);
  const mix = (a, c, u) => a.map((v, i) => v + (c[i] - v) * u), dk = (a, u) => a.map((v) => v * (1 - u));
  const chains = []; // dây mềm: { anchor xương, điểm gắn, số đốt, dài đốt, … } – xương của dây nối tiếp sau NB
  let nb = NB; const chain = (o) => { o.b0 = nb; nb += o.n; chains.push(o); return o; };
  const W1 = (i) => [[i, 1]];
  // ống trơn theo đường cong (ngón tay, ngón cái, lông mày): pts [[x,y,z]…], r(u) bán kính, đầu bo tròn
  const tubeP = (pts, rr, c, m, w, sides = 7) => { const v0 = b.count, i0 = b.i.length, n = pts.length, T3 = [0, 0, 0], U = [0, 0, 0], W3 = [0, 0, 0];
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[Math.min(n - 1, i + 1)], r0 = pts[Math.max(0, i - 1)]; for (let k = 0; k < 3; k++) T3[k] = q[k] - r0[k]; let l = Math.hypot(...T3) || 1; for (let k = 0; k < 3; k++) T3[k] /= l;
      const ref = Math.abs(T3[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]; U[0] = T3[1] * ref[2] - T3[2] * ref[1]; U[1] = T3[2] * ref[0] - T3[0] * ref[2]; U[2] = T3[0] * ref[1] - T3[1] * ref[0]; l = Math.hypot(...U); for (let k = 0; k < 3; k++) U[k] /= l;
      W3[0] = T3[1] * U[2] - T3[2] * U[1]; W3[1] = T3[2] * U[0] - T3[0] * U[2]; W3[2] = T3[0] * U[1] - T3[1] * U[0]; const r = rr(i / (n - 1));
      for (let k = 0; k < sides; k++) { const a = k / sides * Math.PI * 2, ca = Math.cos(a) * r, sa = Math.sin(a) * r; b.vert(p[0] + U[0] * ca + W3[0] * sa, p[1] + U[1] * ca + W3[1] * sa, p[2] + U[2] * ca + W3[2] * sa, c, m, w); } }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = v0 + i * sides + k, e = v0 + i * sides + (k + 1) % sides; b.i.push(a, e, a + sides, e, e + sides, a + sides); }
    for (const end of [0, 1]) { const p = pts[end ? n - 1 : 0], q = pts[end ? n - 2 : 1], d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], l = Math.hypot(...d) || 1, r = rr(end) * 0.85, ct = b.vert(p[0] + d[0] / l * r, p[1] + d[1] / l * r, p[2] + d[2] / l * r, c, m, w), base = v0 + (end ? n - 1 : 0) * sides;
      for (let k = 0; k < sides; k++) { const a = base + k, e = base + (k + 1) % sides; if (end) b.i.push(a, ct, e); else b.i.push(a, e, ct); } }
    b.smooth(v0, i0);
    // hướng mặt: tam giác đầu tiên phải quay ra ngoài trục
    { const I = b.i, P = b.p, a = I[i0] * 3, c1 = I[i0 + 1] * 3, d1 = I[i0 + 2] * 3, nx = (P[c1 + 1] - P[a + 1]) * (P[d1 + 2] - P[a + 2]) - (P[c1 + 2] - P[a + 2]) * (P[d1 + 1] - P[a + 1]), ny = (P[c1 + 2] - P[a + 2]) * (P[d1] - P[a]) - (P[c1] - P[a]) * (P[d1 + 2] - P[a + 2]), nz = (P[c1] - P[a]) * (P[d1 + 1] - P[a + 1]) - (P[c1 + 1] - P[a + 1]) * (P[d1] - P[a]), p0 = pts[0];
      if (nx * (P[a] - p0[0]) + ny * (P[a + 1] - p0[1]) + nz * (P[a + 2] - p0[2]) < 0) { for (let k = i0; k < I.length; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; } b.smooth(v0, i0); } } };
  // bàn tay nắm quanh một cán tròn chạy dọc +x (ngón trỏ phía mũi vũ khí), mu bàn tay quay ra ngoài, ngón cái ôm phía trong
  const fist = (z, s, hs, hc, hm, ha) => { const fx = GRIP.x, fy = REST.wri + GRIP.y, w = W1(ha), R = 2.55 * hs;
    b.geo(G.sphL, xf(fx + 0.2, fy + 0.3, z + s * 0.5 * hs, 0, 0, 0, 4.5 * hs, 2.9 * hs, 2.6 * hs), hc, hm, w); // lõi nắm
    b.loft([{ y: REST.wri + 0.9, x: 0.3, z: z + s * 0.2, rx: 2.9 * hs, rz: 2.1 * hs, e: 2.2, c: hc, m: hm, w }, { y: REST.wri - 2, x: 0.5, z: z + s * 1.1 * hs, rx: 3.9 * hs, rz: 2.2 * hs, e: 2.4, c: hc, m: hm, w }, { y: fy + 0.9, x: fx, z: z + s * 1.8 * hs, rx: 4.4 * hs, rz: 1.7 * hs, e: 2.6, c: hc, m: hm, w }], SG(12)); // mu bàn tay
    b.geo(G.sphL, xf(fx - 0.2, fy + 2.4 * hs, z - s * 1.5 * hs, 0, 0, 0, 3.8 * hs, 2.8 * hs, 1.7 * hs), hc, hm, w); // gò lòng bàn tay
    if (lod) { b.geo(G.sphL, xf(fx, fy - 0.6, z, 0, 0, 0, 4.4 * hs, 3 * hs, 3 * hs), hc, hm, w); return; }
    const knk = dk(hc, 0.1);
    for (let i = 0; i < 4; i++) { const x = fx + (1.5 - i) * 2.12 * hs, th1 = [1.72, 1.8, 1.74, 1.6][i] * Math.PI, rf = (i === 3 ? 0.86 : 1.02) * hs, pts = [];
      for (let k = 0; k <= 8; k++) { const th = 0.56 * Math.PI + (th1 - 0.56 * Math.PI) * k / 8, rr = R * (1 - 0.1 * Math.sin(k / 8 * Math.PI)); pts.push([x + (k / 8) * 0.25 * (1.5 - i), fy + rr * Math.cos(th), z + s * rr * Math.sin(th)]); }
      tubeP(pts, (u) => rf * (1.05 - 0.2 * u) * (u < 0.12 ? 1.1 : 1), i % 2 ? hc : knk, hm, w, 7); }
    tubeP([[fx + 0.4, fy + 4.4 * hs, z - s * 2.2 * hs], [fx + 2.2 * hs, fy + 2.7 * hs, z - s * 3.1 * hs], [fx + 3.6 * hs, fy + 0.9 * hs, z - s * 3.0 * hs], [fx + 4.4 * hs, fy - 0.5 * hs, z - s * 2.0 * hs], [fx + 4.6 * hs, fy - 1.2 * hs, z - s * 0.9 * hs]], (u) => (1.35 - 0.45 * u) * hs, hc, hm, w, 7); // ngón cái
  };
  // ---- thân ----
  const tw = (y) => { const h = (a, c, i, j) => { const u = Math.max(0, Math.min(1, (y - a) / (c - a))); return [[i, 1 - u], [j, u]]; }; return y < 98 ? h(84, 98, 0, 1) : y < 114 ? h(98, 114, 1, 2) : [[2, 1]]; };
  const bare = cls === 'bua', armor = cls === 'thuong', tc = bare ? col.skin : col.main, tm = bare ? MAT.skin : armor ? MAT.iron : MAT.cloth;
  const T0 = [[79, 0, 10.4, 13.4], [86, -0.4, 10.6, 13.4], [93, -0.2, 9.4, 12], [99, 0, 8.9, 11.4], [106, 0.4, 9.8, 12.8], [113, 0.8, 11, 14.8], [120, 1, 11.8, 16.2], [127, 0.3, 11, 16.6], [132, -0.6, 8.8, 14.6], [135.5, -1, 6.6, 9.4], [138, -1, 5.2, 6]];
  const at = (y) => { let i = 0; while (i < T0.length - 2 && T0[i + 1][0] < y) i++; const a = T0[i], c = T0[i + 1], u = Math.max(0, Math.min(1, (y - a[0]) / (c[0] - a[0]))); return [a[1] + (c[1] - a[1]) * u, a[2] + (c[2] - a[2]) * u, a[3] + (c[3] - a[3]) * u]; };
  const surf = (y, ang, off = 0) => { const [cx, rx, rz] = at(y), c = Math.cos(ang), s = Math.sin(ang), e = 2 / 2.3; return [cx * bk + Math.sign(c) * Math.pow(Math.abs(c), e) * (rx * bk + off), y, Math.sign(s) * Math.pow(Math.abs(s), e) * (rz * bk + off)]; };
  const R = []; const push = (y, off, c, m) => { const [cx, rx, rz] = at(y); R.push({ y, x: cx * bk, rx: rx * bk + off, rz: rz * bk + off, e: 2.3, c, m, w: tw(y) }); };
  if (armor) { // giáp phiến: các dải chồng nhau
    push(79, 0, col.dark, MAT.cloth); push(97, 0, col.dark, MAT.cloth); const n = 7; for (let i = 0; i < n; i++) { const y0 = 98 + i * 5.1, y1 = y0 + 5.1, c = i % 2 ? col.main : dk(col.main, 0.22); push(y0, 2.6, i === 0 ? col.trim : c, MAT.lacquer); push(y1 - 0.9, 1.2, c, MAT.lacquer); push(y1 - 0.8, 1.5, col.trim, MAT.gold); push(y1, 1.5, col.trim, MAT.gold); }
    push(135.5, 0.6, col.dark, MAT.cloth); push(138, 0.4, col.dark, MAT.cloth);
  } else for (const t of T0) push(t[0], 0, t[0] < 92 ? col.dark : tc, t[0] < 92 ? MAT.cloth : tm);
  b.loft(R, SG(22));
  // cổ + đầu
  b.loft([{ y: 132, x: -1.5, rx: 5.2 * Math.sqrt(bk), rz: 5.4 * Math.sqrt(bk), c: col.skin, m: MAT.skin, w: [[2, 1]] }, { y: 138, x: -0.6, rx: 4.6 * Math.sqrt(bk), rz: 4.8 * Math.sqrt(bk), c: col.skin, m: MAT.skin, w: [[3, 1]] }, { y: 146, x: 0.8, rx: 4.6 * Math.sqrt(bk), rz: 4.8 * Math.sqrt(bk), c: col.skin, m: MAT.skin, w: [[4, 1]] }], SG(12));
  const hw = W1(B.head), sk = (y, x, rx, rz, e) => ({ y, x, rx, rz, e: e || 2.2, c: col.skin, m: MAT.skin, w: hw }), jw = bare ? 1.14 : 1;
  // đầu: nhiều vòng hơn, cằm thon chữ V, gò má; màu da có má ửng, hốc mắt và dưới cằm tối hơn (AO theo đỉnh)
  const HV = [0, 0], HR = [[140.4, 5.2, 2.4, 2.2, 2.2, 0.05], [141.4, 5.3, 3.9, 3.6, 2.3, 0.12], [143, 4.7, 5.6, 5.2, 2.4, 0.2], [145.4, 3.8, 7.2, 6.7, 2.4, 0.2], [148, 2.9, 8.5, 7.6, 2.35, 0.13], [150.6, 2.1, 9.3, 8.1, 2.3, 0.06], [153.6, 1.5, 9.7, 8.4, 2.25, 0], [157, 1, 9.8, 8.5, 2.2, 0], [160.2, 0.6, 9.4, 8.2, 2.15, 0], [163, 0.3, 8.3, 7.4, 2.1, 0], [165.2, 0.1, 6.6, 6, 2.05, 0], [166.7, 0, 4.4, 4, 2, 0], [167.5, 0, 1.8, 1.6, 2, 0]];
  { const v0 = b.count, blush = rgb(side ? '#c98a78' : '#e08b78'), jawF = (k) => (a) => { const c0 = Math.cos(a); return c0 > 0 ? 1 - k * c0 * c0 * Math.sin(a) * Math.sin(a) * 3.2 : 1 - k * 0.15 * c0 * c0; };
    const hk = (y, x, rx, rz, e, k) => ({ y, x, rx, rz, e: e || 2.2, c: (a) => { const ca = Math.cos(a), sa = Math.abs(Math.sin(a)); const bl = ca > 0 ? Math.max(0, 1 - Math.abs(sa - 0.62) * 3.2) * Math.max(0, 1 - Math.abs(y - 150) / 4.5) : 0; return mix(col.skin, blush, bl * 0.3); }, m: MAT.skin, w: hw, f: k ? jawF(k) : undefined });
    HV[0] = v0; b.loft([hk(140.4, 5.2, 2.4 * jw, 2.2 * jw, 2.2, 0.05), hk(141.4, 5.3, 3.9 * jw, 3.6 * jw, 2.3, 0.12), hk(143, 4.7, 5.6 * jw, 5.2 * jw, 2.4, 0.2), hk(145.4, 3.8, 7.2 * jw, 6.7 * jw, 2.4, 0.2), hk(148, 2.9, 8.5 * jw, 7.6 * jw, 2.35, 0.13), hk(150.6, 2.1, 9.3, 8.1, 2.3, 0.06),
      hk(153.6, 1.5, 9.7, 8.4, 2.25), hk(157, 1, 9.8, 8.5, 2.2), hk(160.2, 0.6, 9.4, 8.2, 2.15), hk(163, 0.3, 8.3, 7.4, 2.1), hk(165.2, 0.1, 6.6, 6, 2.05), hk(166.7, 0, 4.4, 4, 2), hk(167.5, 0, 1.8, 1.6, 2)], SG(28));
    const AO = [[10, 153.2, 3.9, 3.4, 0.16], [10, 153.2, -3.9, 3.4, 0.16], [11.8, 147.4, 0, 2.6, 0.18], [8.6, 141.2, 0, 6.5, 0.3], [10.6, 145.4, 2.4, 1.6, 0.14], [10.6, 145.4, -2.4, 1.6, 0.14]];
    for (let k = v0; k < b.count; k++) { const x = b.p[k * 3], y = b.p[k * 3 + 1], z = b.p[k * 3 + 2]; let d = 0; for (const [ax, ay, az, r, kk] of AO) { const q = Math.hypot(x - ax, y - ay, z - az) / r; if (q < 1) d += kk * (1 - q * q); } if (d > 0) { const f = Math.max(0.6, 1 - d); b.c[k * 3] *= f; b.c[k * 3 + 1] *= f; b.c[k * 3 + 2] *= f * 0.97; } } HV[1] = b.count; }
  const ink = rgb('#17110f'), white = rgb('#efe6da'), iris = N && N.eye ? mix(rgb(N.eye), [1, 1, 1], 0.18).map((v) => Math.min(1, v * 1.35)) : rgb(side ? '#5fd0b4' : '#5a2a1a'), pup = rgb('#0c0808'), lip = mix(col.skin, rgb('#a04a40'), 0.45);
  for (const s of [-1, 1]) {
    b.geo(GS, xf(9.45, 152.9, s * 3.75, 0, -s * 0.32, 0, 0.95, 1.22, 1.8), white, MAT.skin, hw); // nhãn cầu lún vào mặt
    b.geo(G.sphL, xf(10.32, 152.8, s * 3.5, 0, -s * 0.32, 0, 0.5, 1.08, 0.98), iris, side ? [0, 0.4, 0.55] : [0, 0.3, 0], hw);
    b.geo(G.sphL, xf(10.62, 152.8, s * 3.42, 0, -s * 0.32, 0, 0.3, 0.58, 0.52), pup, [0, 0.2, 0], hw);
    b.geo(G.sphL, xf(10.84, 153.3, s * 3.15, 0, 0, 0, 0.15, 0.24, 0.24), rgb('#ffffff'), [0, 0.2, 0.9], hw); // ánh mắt
    const lid = []; for (let i = 0; i <= 6; i++) { const t = i / 3 - 1; lid.push([10.55 - 0.75 * t * t, 154.05 + 0.55 * (1 - t * t) + (t * s > 0.5 ? 0.25 : 0), s * (3.75 + t * 1.95)]); } tubeP(lid, (u) => 0.44 * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05))), ink, MAT.hair, hw, 6); // mi trên
    const lo = []; for (let i = 0; i <= 4; i++) { const t = i / 2 - 1; lo.push([10.35 - 0.6 * t * t, 151.55 - 0.3 * (1 - t * t), s * (3.75 + t * 1.6)]); } tubeP(lo, () => 0.2, dk(col.skin, 0.18), MAT.skin, hw, 5); // bọng mắt dưới
    const bw = bare ? 1.35 : 1, br = []; for (let i = 0; i <= 6; i++) { const t = i / 6; br.push([11.05 - t * t * 1.9, 155.7 + t * 1.3 - t * t * 0.3 + (bare ? -0.2 : 0), s * (1.25 + t * 5.1)]); } tubeP(br, (u) => (0.78 - 0.42 * u) * bw, col.hair, MAT.hair, hw, 6); // lông mày xếch
    b.geo(G.sphL, xf(0.8, 151.6, s * 8.75, 0, s * 0.25, 0, 1.9, 2.9, 1.05), dk(col.skin, 0.06), MAT.skin, hw); b.geo(G.sphL, xf(0.9, 151.4, s * 9.3, 0, 0, 0, 1.1, 1.8, 0.4), dk(col.skin, 0.25), MAT.skin, hw); // tai
    b.geo(G.sphL, xf(11.15, 148.45, s * 0.95, 0, 0, 0, 0.55, 0.5, 0.62), dk(col.skin, 0.05), MAT.skin, hw); // cánh mũi
  }
  tubeP([[10.6, 154.4, 0], [11.2, 152.4, 0], [11.8, 150.3, 0], [12.15, 149.2, 0]], (u) => 0.5 + 0.42 * u, mix(col.skin, rgb('#b06a4a'), 0.08), MAT.skin, hw, 8); b.geo(GS, xf(11.85, 148.9, 0, 0, 0, 0, 0.92, 0.9, 0.95), mix(col.skin, rgb('#b06a4a'), 0.12), MAT.skin, hw); // sống mũi + đầu mũi
  { const ml = []; for (let i = 0; i <= 8; i++) { const zz = (i / 4 - 1) * 2.15; ml.push([10.95 - 0.2 * zz * zz, 145.55 + 0.1 * zz * zz - (Math.abs(zz) > 1.8 ? 0.15 : 0), zz]); } tubeP(ml, () => 0.27, rgb('#6a2e28'), MAT.skin, hw, 5); b.geo(G.sphL, xf(10.6, 144.75, 0, 0, 0, 0, 0.65, 0.5, 1.6), lip, MAT.skin, hw); } // miệng
  // tóc
  const hr = (y, x, rx, rz) => ({ y, x, rx, rz, e: 2.1, c: col.hair, m: MAT.hair, w: hw });
  const hat = !N && cls === 'kiem' && side === 1 && !cap, helm = !N && armor && !cap;
  if (!N && (!bare || side)) b.loft([hr(144.6, -5.8, 4.6, 5.8), hr(147, -5, 6.4, 7.6), hr(150, -3.9, 8.2, 8.9), hr(153.5, -2.7, 9.7, 9.4), hr(157, -1.6, 10.5, 9.6), hr(160.5, -0.8, 10.6, 9.5), hr(163.8, -0.4, 9.8, 8.8), hr(166.4, -0.4, 8.1, 7.4), hr(168.6, -0.4, 5.6, 5.1), hr(170.2, -0.4, 2.4, 2.2)].map((r, i) => ({ ...r, f: (a) => 1 + 0.025 * Math.sin(a * 9 + i) * (i > 1 ? 1 : 0), c: (a) => (Math.cos(a * 9 + i * 0.7) > 0.6 ? dk(col.hair, -0.25).map((v) => Math.min(1, v + 0.03)) : col.hair) })), SG(30));
  if (!N && (!bare || side) && !hat && !helm) { const hl = []; for (let i = 0; i <= 14; i++) { const ph = (i / 14 * 2 - 1) * 1.35, yy = 161.6 - 3.2 * Math.pow(Math.abs(ph) / 1.35, 1.6), r = 9.55 - (yy - 158) * 0.25; hl.push([0.7 + Math.cos(ph) * (r + 0.15), yy, Math.sin(ph) * (r * 0.87 + 0.15)]); } tubeP(hl, (u) => 0.95 + 0.35 * Math.sin(u * Math.PI), col.hair, MAT.hair, hw, 6); } // chân tóc trơn che đường cắt
  if (!N && !helm && !(bare && !side)) for (const [z, l, a] of [[-6.4, 10, 0.5], [6.4, 10, 0.5], [-3.6, 7.5, 0.95], [4.2, 8.5, 0.85], [-1, 6.5, 1.1], [-8, 13, 0.1], [8, 13, 0.1]]) { const x0 = 7.6 - Math.abs(z) * 0.55, y0 = 163.4 - Math.abs(z) * 0.3, pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([x0 + Math.sin(a) * l * 0.55 * t - t * t * 1.2, y0 - l * t * (0.7 + 0.3 * Math.cos(a)), z * (1.06 + t * 0.1)]); } tubeP(pts, (u) => 1.3 * (1 - u * 0.85), col.hair, MAT.hair, hw, 6); } // tóc mái rủ, thuôn
  let knot = null;
  if (!N && cls === 'kiem' && !hat && !cap) { b.geo(GS, xf(-6, 168, 0, 0, 0, 0.6, 3.6, 4.4, 3.6), col.hair, MAT.hair, hw); b.geo(G.tor, xf(-5.2, 166.4, 0, Math.PI / 2, 0.5, 0, 3.4, 3.4, 4.5), col.trim, MAT.gold, hw); knot = [-8.6, 169, 0]; }
  if (hat) { // nón lá che mặt
    const st = rgb('#c9b184'), s2 = rgb('#a08858'), rg = []; for (let i = 0; i <= 8; i++) { const u = i / 8; rg.push({ y: 158.5 + u * 15, x: 0, rx: 25 * (1 - u) + 0.6, rz: 25 * (1 - u) + 0.6, e: 2, c: i % 2 ? st : s2, m: MAT.wood, w: hw }); }
    b.loft(rg, SG(26), { open: true }); b.loft(rg.map((q) => ({ ...q, y: q.y - 0.8, c: rgb('#5a4a32') })), SG(26), { open: true, flip: true }); b.loft([{ y: 157.6, rx: 25.4, rz: 25.4, e: 2, c: s2, m: MAT.wood, w: hw }, { y: 159.2, rx: 25.2, rz: 25.2, e: 2, c: s2, m: MAT.wood, w: hw }], SG(26), { open: true }); knot = [-9, 157, 0];
    b.loft([{ y: 140, x: 4.6, rx: 5.6, rz: 5.6, c: col.dark, w: hw }, { y: 148.4, x: 2.6, rx: 9.5, rz: 8.3, c: col.dark, w: hw }], SG(16)); // khăn che nửa mặt
  }
  if (helm) { const hm = (y, x, r1, r2, c, m) => ({ y, x, rx: r1, rz: r2, e: 2.1, c, m, w: hw }), iron = mix(rgb('#8b8f98'), col.main, 0.25);
    b.loft([hm(157.2, -0.8, 11.9, 10.8, col.trim, MAT.gold), hm(159.6, -0.8, 11.9, 10.8, col.trim, MAT.gold), hm(159.8, -0.8, 11.3, 10.2, iron, MAT.steel), hm(164, -0.6, 10.7, 9.8, iron, MAT.steel), hm(168.6, -0.6, 7.8, 7.2, iron, MAT.steel), hm(171.6, -0.6, 2.4, 2.4, col.trim, MAT.gold), hm(176, -0.6, 1.4, 1.4, col.trim, MAT.gold)], 20);
    for (let i = 0; i < 3; i++) b.loft([{ y: 157 - i * 4, x: -4.4 - i, rx: 9 + i * 1.3, rz: 10.4 + i * 1.6, e: 2.2, c: i % 2 ? dk(col.main, 0.25) : col.main, m: MAT.lacquer, w: hw, f: (a) => (Math.cos(a) > 0.35 ? 0.7 : 1) }, { y: 152.4 - i * 4, x: -5 - i, rx: 10 + i * 1.3, rz: 11.4 + i * 1.6, e: 2.2, c: col.trim, m: MAT.gold, w: hw, f: (a) => (Math.cos(a) > 0.35 ? 0.7 : 1) }], SG(16), { open: true });
    for (const s of [-1, 1]) b.geo(G.cone5, xf(10, 164, s * 4.4, s * 0.55, 0, -0.35, 1.1, 12, 1.1), col.trim, MAT.gold, hw); knot = [-0.6, 176, 0]; }
  if (bare && !N) { // râu rậm + búi tóc chiến binh
    const br = col.hair; for (let i = 0; i < 13; i++) { const a = (i - 6) / 6, l = 13 - Math.abs(a) * 5.5, x0 = 9.4 - Math.abs(a) * 5.6, y0 = 146.4 - Math.abs(a) * 0.6 + Math.abs(a) ** 2 * 4.6, pts = []; for (let k = 0; k <= 5; k++) { const t = k / 5; pts.push([x0 + t * 1.6 - t * t * 2.6, y0 - l * t, a * 7.6 * (1 - t * 0.25)]); } tubeP(pts, (u) => 2.7 * (1 - u * 0.75), i % 2 ? br : dk(br, 0.18), MAT.hair, hw, 6); }
    for (const sg of [-1, 1]) tubeP([[12, 147.4, 0], [11.6, 147.1, sg * 1.8], [10.6, 146.2, sg * 3.4], [9.6, 144.2, sg * 4.3]], (u) => 1.05 - u * 0.55, br, MAT.hair, hw, 6);; if (!side && !cap) { b.geo(G.dome, xf(-1, 163, 0, 0, 0, 0.25, 7.4, 5.4, 4), br, MAT.hair, hw); b.geo(GS, xf(-5, 170, 0, 0, 0, 0.7, 2.8, 4.6, 2.8), br, MAT.hair, hw); knot = [-7, 171.5, 0]; } else { b.geo(G.tor, xf(0, 158.5, 0, Math.PI / 2, 0, 0, 10.9, 9.8, 7), col.sash, MAT.cloth, hw); knot = [-9.6, 158, 0]; }
  }
  // ---- cổ áo chéo, đai, dây đeo ----
  const strip = (pts, wid, c, m, off) => { const v0 = b.count, i0 = b.i.length; pts.forEach(([y, a], i) => { const q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(0, i - 1)], dy = q[0] - r[0], da = (q[1] - r[1]) * 12, l = Math.hypot(dy, da) || 1, ny = -da / l * wid, na = dy / l * wid / 12;
    for (const [s, o] of [[-1, 0], [-1, off], [1, off], [1, 0]]) { const pt = surf(y + ny * s, a + na * s, o); b.vert(pt[0], pt[1], pt[2], c, m, tw(y)); } });
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 3; k++) { const a = v0 + i * 4 + k, d = a + 4; b.i.push(a, a + 1, d, a + 1, d + 1, d); } b.smooth(v0, i0); // hai mặt nên chiều nào cũng được
    // bảo đảm pháp tuyến hướng ra ngoài
    for (let k = v0; k < b.count; k++) { const x = b.p[k * 3], z = b.p[k * 3 + 2]; if (b.n[k * 3] * x + b.n[k * 3 + 2] * z < 0) { b.n[k * 3] *= -1; b.n[k * 3 + 1] *= -1; b.n[k * 3 + 2] *= -1; } } };
  const line = (y0, a0, y1, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => [y0 + (y1 - y0) * i / n, a0 + (a1 - a0) * i / n]);
  if (cls === 'kiem') { strip(line(136, 1.2, 98, -0.75), 2.3, col.sub, MAT.cloth, 1.3); strip(line(136, -1.2, 112, -0.05), 2.3, col.sub, MAT.cloth, 1); strip(line(136, 1.32, 98, -0.52), 0.7, col.trim, MAT.gold, 1.7); }
  if (bare) { strip(line(133, 1.0, 96, -0.9, 12), 3, col.dark, MAT.leather, 1.6); strip(line(133, Math.PI - 1.0, 96, Math.PI + 0.9, 12), 3, col.dark, MAT.leather, 1.6); b.geo(G.cyl, xf(...surf(117, 0.18, 2), 0, 0, Math.PI / 2, 4.2, 1.6, 4.2), col.trim, MAT.gold, W1(2));
    for (const s of [-1, 1]) b.geo(GS, xf(8.6 * bk, 121.8, s * 6.9 * bk, 0, -s * 0.3, 0.12, 3.6, 5.2, 7.2 * bk), col.skin, MAT.skin, W1(2)); // cơ ngực
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, fr = Math.cos(a), q = surf(131.5, a, 1); b.geo(G.cone5, xf(q[0] * 1.02, 133 - fr * 1.6, q[2] * 1.04, Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9, 4.4, 13 + (i % 3) * 2.4, 4.4), i % 2 ? col.sub : dk(col.sub, 0.22), MAT.fur, W1(2)); } }
  if (armor) { b.geo(G.cyl, xf(...surf(119, 0, 2.6), 0, 0, Math.PI / 2, 5.4, 2, 5.4), col.trim, MAT.gold, W1(2)); b.geo(GS, xf(...surf(119, 0, 4), 0, 0, 0, 2, 3, 3), rgb(side ? '#69d8bd' : '#ff5a4a'), [0, 0.3, 0.9], W1(2)); }
  const by = bare ? 91 : 92.5, bh = bare ? 11 : 7.5, bo = bare ? 3 : 2.1; { const Rb = []; for (const [u, o] of [[0, 0.4], [0.08, 1], [0.92, 1], [1, 0.4]]) { const y = by + bh * u, [cx, rx, rz] = at(y); Rb.push({ y, x: cx * bk, rx: rx * bk + bo * o, rz: rz * bk + bo * o, e: 2.3, c: bare ? col.dark : col.sash, m: bare ? MAT.leather : MAT.cloth, w: tw(y - 5) }); } b.loft(Rb, SG(22), { open: true }); }
  if (bare) { b.geo(G.cyl, xf(...surf(96, 0, 3.4), 0, 0, Math.PI / 2, 7.6, 2.4, 7.6), col.trim, MAT.gold, W1(1)); b.geo(G.tor, xf(...surf(96, 0, 4.6), 0, Math.PI / 2, 0, 4.6, 4.6, 4), col.dark, MAT.iron, W1(1)); }
  else { b.geo(GS, xf(...surf(96, 0.35, 2.4), 0, 0, 0, 2.6, 3.4, 3.8), col.sash, MAT.cloth, W1(1)); strip([[99.6, 0], [99.6, 1], [99.6, 2], [99.6, 3], [99.6, 4], [99.6, 5], [99.6, 6.283]], 0.8, col.trim, MAT.gold, 2.6); }
  // ---- tay ----
  const aw = bare ? 1.42 : armor ? 1.08 : 1, sw = K.sw;
  for (const s of [1, -1]) { const ua = s > 0 ? B.uaR : B.uaL, fa = ua + 1, ha = ua + 2, z = s * sw, ew = (y) => { const u = Math.max(0, Math.min(1, (109 - y) / 12)); return [[ua, 1 - u], [fa, u]]; };
    const sl = bare ? col.skin : cls === 'kiem' ? col.main : col.dark, sm = bare ? MAT.skin : MAT.cloth, a = (y, r, c, m, r2) => ({ y, z: z + (y > 125 ? -s * (y - 125) * 0.12 : 0), rx: r * aw, rz: (r2 || r) * aw, e: 2.1, c, m, w: ew(y) });
    b.loft([a(137.5, 3.4, sl, sm), a(135.6, 5.8, sl, sm), a(131, 7.1, sl, sm), a(124, 6.7, sl, sm), a(115, 5.7, sl, sm), a(107, cls === 'kiem' ? 5.9 : 5.1, sl, sm), a(102, cls === 'kiem' ? 6.2 : 5.2, sl, sm), a(97, cls === 'kiem' ? 6.4 : 5.5, sl, sm), a(94.6, cls === 'kiem' ? 5 : 5.2, sl, sm), a(86, 4.2, sl, sm), a(77, 3.4, sl, sm)], SG(20));
    // bao tay
    const gc = bare ? col.sub : armor ? col.main : col.dark, gm = bare ? MAT.cloth : armor ? MAT.lacquer : MAT.leather; const g = (y, r, c, m) => a(y, r, c, m);
    b.loft([g(95.4, 5.7, armor ? col.trim : gc, armor ? MAT.gold : gm), g(94.2, 5.9, armor ? col.trim : gc, armor ? MAT.gold : gm), g(94, 5.5, gc, gm), g(88, 5, gc, gm), g(82, 4.4, gc, gm), g(78.4, 4.2, gc, gm), g(78.2, 4.6, col.trim, MAT.gold), g(76.6, 4.6, col.trim, MAT.gold)], SG(18));
    if (bare) for (let i = 0; i < 4; i++) b.geo(G.tor, xf(0, 92.5 - i * 3.6, z, Math.PI / 2, 0.1 * (i % 2 ? 1 : -1), 0, 6.6 - i * 0.35, 6.6 - i * 0.35, 4), dk(col.sub, 0.14), MAT.cloth, W1(fa));
    // bàn tay nắm
    const hc = bare ? col.skin : armor ? col.dark : col.skin, hm = armor ? MAT.leather : MAT.skin, hs = bare ? 1.28 : 1;
    fist(z, s, hs, hc, hm, ha);
    // giáp vai
    if (armor) for (let i = 0; i < 3; i++) b.loft([{ y: 139 - i * 5.4, z: z + s * (1.4 + i * 1), rx: 6 + i * 1.6, rz: 4.6 + i * 1.3, e: 2.2, c: i % 2 ? dk(col.main, 0.2) : col.main, m: MAT.lacquer, w: W1(ua) }, { y: 134.4 - i * 5.4, z: z + s * (2.2 + i * 1), rx: 9.8 + i * 0.9, rz: 8 + i * 0.7, e: 2.2, c: i % 2 ? dk(col.main, 0.2) : col.main, m: MAT.lacquer, w: W1(ua) }, { y: 133 - i * 5.4, z: z + s * (2.2 + i * 1), rx: 10 + i * 0.9, rz: 8.2 + i * 0.7, e: 2.2, c: col.trim, m: MAT.gold, w: W1(ua) }], SG(16), { open: 'bottom' });
    if (bare && s < 0) { b.geo(G.dome, xf(0, 128.5, z - 1.5, -0.35, 0, 0, 13, 12, 12), mix(rgb('#7c7f88'), col.main, 0.35), MAT.iron, W1(ua)); b.geo(G.tor, xf(0, 129, z - 1.5, Math.PI / 2 - 0.35, 0, 0, 12.8, 12, 6), col.trim, MAT.gold, W1(ua)); for (const [x, y, zz, rx] of [[0, 142, -5, -0.4], [6, 138, -8, -0.8], [-6, 138, -8, -0.8]]) b.geo(G.cone5, xf(x, y, z + zz, rx, 0, x ? -Math.sign(x) * 0.4 : 0, 2.2, 9, 2.2), col.trim, MAT.gold, W1(ua)); }
    if (cls === 'kiem') b.geo(GS, xf(0, 130.6, z - s * 0.9, 0, 0, s * 0.18, 6.6, 6.4, 6.2), col.main, MAT.cloth, [[ua, 0.8], [2, 0.2]]);
  }
  // ---- chân ----
  const lw = bare ? 1.22 : 1.02;
  for (const s of [1, -1]) { const th = s > 0 ? B.thR : B.thL, sh = th + 1, ft = th + 2, z = s * REST.hipW, kw = (y) => { const u = Math.max(0, Math.min(1, (52 - y) / 14)); return [[th, 1 - u], [sh, u]]; }, l = (y, r, c, m) => ({ y, z, rx: r * lw, rz: r * lw * 0.96, e: 2.1, c, m, w: kw(y) });
    b.loft([l(90, 4.6, col.dark), l(84, 6.2, col.dark), l(76, 7.2, col.dark), l(68, 7.7, col.dark), l(60, 7.4, col.dark), l(50, 6.7, col.dark), l(44, 6.5, col.dark), l(38, 6.7, col.dark), l(31, 6.6, col.dark), l(27, 5.6, col.dark)], 14, { open: 'bottom' });
    b.loft([l(33, 6.9, col.trim, MAT.gold), l(31.6, 7, col.trim, MAT.gold), l(31.4, 6.4, armor ? col.main : col.boot, armor ? MAT.lacquer : MAT.leather), l(24, 6.1, armor ? col.main : col.boot, armor ? MAT.lacquer : MAT.leather), l(14, 4.8, col.boot, MAT.leather), l(8, 4.6, col.boot, MAT.leather), l(4, 5, col.boot, MAT.leather)], 14);
    if (armor || bare) b.geo(GS, xf(4.6, 45, z, 0, 0, 0, 4.4, 5.6, 5), armor ? col.trim : col.dark, armor ? MAT.gold : MAT.leather, W1(sh));
    b.geo(GS, xf(5.2, 4, z, 0, 0, 0, 10.4 * (bare ? 1.12 : 1), 4.4, 4.9 * (bare ? 1.15 : 1)), col.boot, MAT.leather, W1(ft)); b.geo(G.sphL, xf(-1.6, 4.4, z, 0, 0, 0, 5.4, 5, 4.6), col.boot, MAT.leather, W1(ft)); b.geo(G.box, xf(4.4, 0.7, z, 0, 0, 0, 19, 1.5, 8.6), dk(col.boot, 0.4), MAT.leather, W1(ft)); b.geo(G.sphL, xf(14.4, 5.4, z, 0, 0, 0.5, 2.6, 2, 2.4), col.trim, MAT.gold, W1(ft));
  }
  // ---- vạt áo: SKC dây xương quanh hông ----
  const len = cls === 'kiem' ? 56 : armor ? 44 : 30, nn = 3, y0 = 93, sr = (u) => [(10.6 + u * (cls === 'kiem' ? 7.5 : 5.5)) * bk, (13.8 + u * (cls === 'kiem' ? 6.5 : 5)) * bk];
  const sk0 = nb; for (let i = 0; i < SKC; i++) { const a = i / SKC * Math.PI * 2, [r1, r2] = sr(0), [q1, q2] = sr(1); chain({ kind: 'skirt', bone: 0, n: nn, len: len / nn, at: [Math.cos(a) * r1, y0, Math.sin(a) * r2], dir: [Math.cos(a) * (q1 - r1) / len, -1, Math.sin(a) * (q2 - r2) / len], stiff: armor ? 0.2 : 0.085, damp: 0.9, ang: a, legs: 1, rad: 4.4 }); }
  { const rows = armor ? 15 : 8, wAt = (a, u) => { const f = ((a / (Math.PI * 2)) % 1 + 1) % 1 * SKC, i = Math.floor(f) % SKC, j = (i + 1) % SKC, k = f - Math.floor(f), q = u * nn - 0.5, n0 = Math.max(0, Math.min(nn - 1, Math.floor(q))), n1 = Math.min(nn - 1, n0 + 1), h = Math.max(0, Math.min(1, q - n0)), top = Math.max(0, 1 - u * 5); if (top > 0) return [[0, top], [sk0 + i * nn, (1 - k) * (1 - top)], [sk0 + j * nn, k * (1 - top)]];
      return [[sk0 + i * nn + n0, (1 - k) * (1 - h)], [sk0 + j * nn + n0, k * (1 - h)], [sk0 + i * nn + n1, (1 - k) * h], [sk0 + j * nn + n1, k * h]]; };
    const hem = (a) => (bare ? 0.72 + 0.28 * Math.abs(Math.sin(a * 6.5)) : armor ? 1 : 0.93 + 0.07 * Math.cos(a * 2)), out = [], inn = [];
    for (let i = 0; i <= rows; i++) { const u = i / rows, [r1, r2] = sr(u), edge = u > 0.92, c = armor ? (i % 3 === 0 ? dk(col.main, 0.45) : i % 3 === 1 ? col.main : i % 2 ? dk(col.main, 0.05) : col.main) : bare ? (i % 2 ? col.sub : dk(col.sub, 0.2)) : edge ? col.trim : (a) => (Math.cos(a) > 0.72 ? col.sub : Math.abs(Math.sin(a * SKC / 2)) > 0.94 ? dk(col.main, 0.25) : col.main), m = armor ? MAT.lacquer : bare ? MAT.fur : edge ? MAT.gold : MAT.cloth;
      const mk = (o, cc, mm) => ({ y: y0 - len * u, rx: r1 + o, rz: r2 + o, e: 2.1, c: cc, m: mm, w: (a) => wAt(a, u), dy: (a) => len * u * (1 - hem(a)), f: (a) => 1 + 0.035 * u * Math.cos(a * SKC) });
      if (!armor && !bare && edge) out.push(mk(0.1, (a) => (Math.cos(a) > 0.72 ? col.sub : col.main), MAT.cloth)); out.push(mk(armor && i % 3 === 2 ? 1.1 : 0, c, m)); if (armor && i % 3 === 2) { out.push(mk(1.3, col.trim, MAT.gold)); const q = mk(1.4, col.trim, MAT.gold); q.y -= 0.7; out.push(q); const q2 = mk(0.2, dk(col.main, 0.5), MAT.lacquer); q2.y -= 0.8; out.push(q2); } inn.unshift(mk(-0.9, dk(col.dark, 0.2), MAT.cloth)); }
    b.loft([...out, ...inn], SG(40), { open: true }); }
  // ---- dây mềm: dải đai, tóc, khăn ----
  const ribbon = (c, wid, thick, colr, m, taper) => { const rg = [], [ax, ay, az] = c.at, D = c.dir, dl = Math.hypot(...D), L = c.n * c.len, st = c.n * 3; const v0 = b.count, i0 = b.i.length, X = c.flat || [0, 0, 1]; void rg;
    for (let i = 0; i <= st; i++) { const u = i / st, q = u * c.n - 0.5, n0 = Math.max(0, Math.min(c.n - 1, Math.floor(q))), n1 = Math.min(c.n - 1, n0 + 1), h = Math.max(0, Math.min(1, q - n0)), w = [[c.b0 + n0, 1 - h], [c.b0 + n1, h]], px = ax + D[0] / dl * L * u, py = ay + D[1] / dl * L * u, pz = az + D[2] / dl * L * u, ww = wid * (taper ? taper(u) : 1), tt = thick * (taper ? Math.max(0.35, taper(u)) : 1), Y = [X[1] * D[2] - X[2] * D[1], X[2] * D[0] - X[0] * D[2], X[0] * D[1] - X[1] * D[0]], yl = Math.hypot(...Y) || 1;
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, cx = Math.cos(a) * ww, cy = Math.sin(a) * tt; b.vert(px + X[0] * cx + Y[0] / yl * cy, py + X[1] * cx + Y[1] / yl * cy, pz + X[2] * cx + Y[2] / yl * cy, typeof colr === 'function' ? colr(u) : colr, m, w); } }
    for (let i = 0; i < st; i++) for (let k = 0; k < 8; k++) { const a = v0 + i * 8 + k, e = v0 + i * 8 + (k + 1) % 8; b.i.push(a, e, a + 8, e, e + 8, a + 8); }
    b.smooth(v0, i0); let s = 0; for (let k = 0; k < 8; k++) { const q = v0 + 8 + k; s += (b.p[q * 3] - (ax + D[0] / dl * L / st)) * b.n[q * 3] + (b.p[q * 3 + 1] - (ay + D[1] / dl * L / st)) * b.n[q * 3 + 1] + (b.p[q * 3 + 2] - (az + D[2] / dl * L / st)) * b.n[q * 3 + 2]; }
    if (s < 0) { for (let k = i0; k < b.i.length; k += 3) { const t = b.i[k + 1]; b.i[k + 1] = b.i[k + 2]; b.i[k + 2] = t; } b.smooth(v0, i0); } };
  const tip = (c) => (u) => (u > 0.93 ? col.trim : c);
  if (!bare) for (const [a, L] of [[0.5, 4], [0.24, 3]]) { const q = surf(94, a, 3.4), c = chain({ kind: 'sash', bone: 0, n: L, len: 11, at: q, dir: [0.1, -1, 0], stiff: 0.02, damp: 0.93, legs: 1, rad: 5 }); ribbon(c, 2.8, 0.6, tip(col.sash), MAT.cloth); }
  if (knot) { const c = chain({ kind: 'hair', bone: B.head, n: 4, len: helm ? 8.5 : 9.5, at: knot, dir: [-0.8, helm ? 0.1 : -0.6, 0], stiff: helm ? 0.05 : 0.03, damp: 0.92, rad: 3, torso: 1 });
    if (helm) ribbon(c, 2.6, 2.6, col.tail, MAT.fur, (u) => 0.5 + 1.1 * Math.sin(Math.min(1, u * 1.2 + 0.1) * Math.PI * 0.9)); else if (hat) ribbon(c, 2.2, 0.6, tip(col.tail), MAT.cloth); else ribbon(c, 2.6, 2.4, col.hair, MAT.hair, (u) => (1 - u * u) * 1.15 + 0.12);
    if (!helm && !hat && cls === 'kiem') for (const s of [-1, 1]) { const d = chain({ kind: 'tie', bone: B.head, n: 4, len: 9, at: [knot[0] + 1.5, knot[1] - 1.5, s * 1.6], dir: [-0.9, -0.4, s * 0.3], stiff: 0.012, damp: 0.94, rad: 2, torso: 1 }); ribbon(d, 1.7, 0.45, tip(col.tail), MAT.cloth); } }
  // khăn quàng sau gáy: dấu ấn của người chơi · địch có khăn ngọc
  { const noSc = N && N.scarf === null; if (!noSc) b.loft([{ y: 133.4, x: -0.8, rx: 7.6 * Math.sqrt(bk), rz: 8.6 * Math.sqrt(bk), c: col.tail, w: W1(2) }, { y: 136.6, x: -0.4, rx: 8.2 * Math.sqrt(bk), rz: 9 * Math.sqrt(bk), c: col.tail, w: W1(2) }, { y: 140.4, x: 0, rx: 6.8 * Math.sqrt(bk), rz: 7.4 * Math.sqrt(bk), c: dk(col.tail, 0.12), w: W1(3) }], SG(16));
    for (const [z, L] of bare ? [[0, 5]] : [[-3.4, 6], [3.6, 5]]) { const c = chain({ kind: 'scarf', bone: 2, n: L, len: 12.5, at: [-9.4 * Math.sqrt(bk), 134.5, z], dir: [-1, -0.5, z * 0.03], stiff: 0.012, damp: 0.945, rad: 5, torso: 1 }); if (!noSc) ribbon(c, bare ? 6 : 4.6, 0.7, tip(col.tail), MAT.cloth, (u) => 0.75 + 0.35 * u); } }
  // (đợt 40) tóc / râu / dấu mặt theo ngoại hình – dây tóc nối SAU vạt áo, đai, khăn → chỉ số xương vạt áo (giáp arm dùng) không đổi
  if (N) headwear({ b, tubeP, ribbon, chain, col, hw, GS, SG, lod, cap, look: N, headV: HV, HR, jw, mix, dk, B, tip });
  return { geo: b.build(), chains, bones: nb, K, col, tris: b.i.length / 3, look: N };
}
void seg;
