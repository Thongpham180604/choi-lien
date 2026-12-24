// Thân hình ba môn phái: một lưới có khung xương, dựng thủ tục trong tư thế nghỉ (đứng thẳng, tay buông). Đơn vị px, x = phía trước, y = lên, z = bên phải.
import { Builder, MAT, rgb, xf, seg, G } from './geo.js';

export const B = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, uaR: 5, faR: 6, haR: 7, uaL: 8, faL: 9, haL: 10, thR: 11, shR: 12, ftR: 13, thL: 14, shL: 15, ftL: 16 };
export const NB = 17;
export const SKC = 10; // số dây xương quanh vạt áo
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
  const cap = !!o.cap;
  const P = PAL[cls][side], K = BUILD[cls], bk = K.bk, b = new Builder(true), col = {}; for (const k in P) col[k] = rgb(P[k]);
  const mix = (a, c, u) => a.map((v, i) => v + (c[i] - v) * u), dk = (a, u) => a.map((v) => v * (1 - u));
  const chains = []; // dây mềm: { anchor xương, điểm gắn, số đốt, dài đốt, … } – xương của dây nối tiếp sau NB
  let nb = NB; const chain = (o) => { o.b0 = nb; nb += o.n; chains.push(o); return o; };
  const W1 = (i) => [[i, 1]];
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
  b.loft(R, 22);
  // cổ + đầu
  b.loft([{ y: 132, x: -1.5, rx: 5.2 * Math.sqrt(bk), rz: 5.4 * Math.sqrt(bk), c: col.skin, m: MAT.skin, w: [[2, 1]] }, { y: 138, x: -0.6, rx: 4.6 * Math.sqrt(bk), rz: 4.8 * Math.sqrt(bk), c: col.skin, m: MAT.skin, w: [[3, 1]] }, { y: 146, x: 0.8, rx: 4.6 * Math.sqrt(bk), rz: 4.8 * Math.sqrt(bk), c: col.skin, m: MAT.skin, w: [[4, 1]] }], 12);
  const hw = W1(B.head), sk = (y, x, rx, rz, e) => ({ y, x, rx, rz, e: e || 2.2, c: col.skin, m: MAT.skin, w: hw }), jw = bare ? 1.14 : 1;
  b.loft([sk(140.6, 5, 2.8 * jw, 2.6 * jw), sk(142.4, 4.8, 4.9 * jw, 4.6 * jw, 2.5), sk(146, 3.4, 7.4 * jw, 6.7 * jw, 2.4), sk(150, 2.2, 9 * jw, 7.9), sk(154.5, 1.4, 9.6, 8.3), sk(159.5, 0.8, 9.6, 8.4), sk(164, 0.2, 7.9, 7.1), sk(167, 0, 4.4, 4)], 20);
  const ink = rgb('#17110f'), white = rgb('#f4ece0'), iris = rgb(side ? '#7fe0c4' : '#5a2a1a');
  for (const s of [-1, 1]) {
    b.geo(G.sphL, xf(10.1, 152.8, s * 3.7, 0, -s * 0.3, 0, 0.9, 1.25, 2.1), white, MAT.skin, hw);
    b.geo(G.sphL, xf(10.55, 152.8, s * 3.5, 0, -s * 0.3, 0, 0.8, 1.3, 1.05), iris, side ? [0, 0.5, 0.5] : MAT.skin, hw);
    b.geo(G.box, xf(10.5, 154.2, s * 3.8, s * 0.16, -s * 0.32, 0, 1.2, 0.6, 4.8), ink, MAT.hair, hw);           // mi trên
    b.geo(G.box, xf(10.7, 156.1, s * 3.9, s * 0.3, -s * 0.32, 0, 1.3, bare ? 1.5 : 0.95, 5), col.hair, MAT.hair, hw); // lông mày xếch
    b.geo(G.sphL, xf(1, 151.6, s * 8.6, 0, 0, 0, 1.9, 2.8, 1.1), col.skin, MAT.skin, hw);
  }
  b.geo(G.cone5, xf(11.4, 149.8, 0, 0, 0, -0.32, 1.35, 5, 1.25), mix(col.skin, rgb('#b06a4a'), 0.15), MAT.skin, hw);
  b.geo(G.box, xf(10.1, 145.4, 0, 0, 0, 0, 0.9, 0.55, 3.6), rgb('#7a3a30'), MAT.skin, hw);
  // tóc
  const hr = (y, x, rx, rz) => ({ y, x, rx, rz, e: 2.1, c: col.hair, m: MAT.hair, w: hw });
  const hat = cls === 'kiem' && side === 1 && !cap, helm = armor && !cap;
  if (!bare || side) b.loft([hr(145, -5.6, 4.8, 6), hr(149, -4.2, 7.4, 8.3), hr(154, -2.6, 9.6, 9.3), hr(159, -1, 10.4, 9.5), hr(163.5, -0.4, 9.7, 8.7), hr(167.4, -0.4, 7, 6.4), hr(170, -0.4, 2.6, 2.4)], 18);
  if (!helm && !(bare && !side)) for (const [z, l, a] of [[-6.6, 10, 0.5], [6.6, 10, 0.5], [-4.2, 7, 0.95], [4.6, 8, 0.85], [-7.8, 13, 0.1], [7.8, 13, 0.1]]) b.geo(G.cone5, xf(7.4 - Math.abs(z) * 0.55 + Math.sin(a) * 2, 160.5 - l * 0.36, z * 1.04, 0, 0, Math.PI + a * 0.55, 1.6, l, 1.5), col.hair, MAT.hair, hw);
  let knot = null;
  if (cls === 'kiem' && !hat && !cap) { b.geo(G.sph, xf(-6, 168, 0, 0, 0, 0.6, 3.6, 4.4, 3.6), col.hair, MAT.hair, hw); b.geo(G.tor, xf(-5.2, 166.4, 0, Math.PI / 2, 0.5, 0, 3.4, 3.4, 4.5), col.trim, MAT.gold, hw); knot = [-8.6, 169, 0]; }
  if (hat) { // nón lá che mặt
    const st = rgb('#c9b184'), s2 = rgb('#a08858'), rg = []; for (let i = 0; i <= 8; i++) { const u = i / 8; rg.push({ y: 158.5 + u * 15, x: 0, rx: 25 * (1 - u) + 0.6, rz: 25 * (1 - u) + 0.6, e: 2, c: i % 2 ? st : s2, m: MAT.wood, w: hw }); }
    b.loft(rg, 26, { open: true }); b.loft(rg.map((q) => ({ ...q, y: q.y - 0.8, c: rgb('#5a4a32') })), 26, { open: true, flip: true }); b.loft([{ y: 157.6, rx: 25.4, rz: 25.4, e: 2, c: s2, m: MAT.wood, w: hw }, { y: 159.2, rx: 25.2, rz: 25.2, e: 2, c: s2, m: MAT.wood, w: hw }], 26, { open: true }); knot = [-9, 157, 0];
    b.loft([{ y: 140, x: 4.6, rx: 5.6, rz: 5.6, c: col.dark, w: hw }, { y: 148.4, x: 2.6, rx: 9.5, rz: 8.3, c: col.dark, w: hw }], 16); // khăn che nửa mặt
  }
  if (helm) { const hm = (y, x, r1, r2, c, m) => ({ y, x, rx: r1, rz: r2, e: 2.1, c, m, w: hw }), iron = mix(rgb('#8b8f98'), col.main, 0.25);
    b.loft([hm(157.2, -0.8, 11.9, 10.8, col.trim, MAT.gold), hm(159.6, -0.8, 11.9, 10.8, col.trim, MAT.gold), hm(159.8, -0.8, 11.3, 10.2, iron, MAT.steel), hm(164, -0.6, 10.7, 9.8, iron, MAT.steel), hm(168.6, -0.6, 7.8, 7.2, iron, MAT.steel), hm(171.6, -0.6, 2.4, 2.4, col.trim, MAT.gold), hm(176, -0.6, 1.4, 1.4, col.trim, MAT.gold)], 20);
    for (let i = 0; i < 3; i++) b.loft([{ y: 157 - i * 4, x: -4.4 - i, rx: 9 + i * 1.3, rz: 10.4 + i * 1.6, e: 2.2, c: i % 2 ? dk(col.main, 0.25) : col.main, m: MAT.lacquer, w: hw, f: (a) => (Math.cos(a) > 0.35 ? 0.7 : 1) }, { y: 152.4 - i * 4, x: -5 - i, rx: 10 + i * 1.3, rz: 11.4 + i * 1.6, e: 2.2, c: col.trim, m: MAT.gold, w: hw, f: (a) => (Math.cos(a) > 0.35 ? 0.7 : 1) }], 16, { open: true });
    for (const s of [-1, 1]) b.geo(G.cone5, xf(10, 164, s * 4.4, s * 0.55, 0, -0.35, 1.1, 12, 1.1), col.trim, MAT.gold, hw); knot = [-0.6, 176, 0]; }
  if (bare) { // râu rậm + búi tóc chiến binh
    const br = col.hair; for (let i = 0; i < 11; i++) { const a = (i - 5) / 5, l = 13 - Math.abs(a) * 5; b.geo(G.cone5, xf(8.4 - Math.abs(a) * 5.4, 143.4 - l * 0.32 + Math.abs(a) * 3.4, a * 7.4, a * 0.2, 0, Math.PI + 0.28, 2.6, l, 2.4), i % 2 ? br : dk(br, 0.18), MAT.hair, hw); }
    b.geo(G.box, xf(10.6, 147.3, 0, 0, 0, 0, 1.6, 1.3, 7), br, MAT.hair, hw); if (!side && !cap) { b.geo(G.dome, xf(-1, 163, 0, 0, 0, 0.25, 7.4, 5.4, 4), br, MAT.hair, hw); b.geo(G.sph, xf(-5, 170, 0, 0, 0, 0.7, 2.8, 4.6, 2.8), br, MAT.hair, hw); knot = [-7, 171.5, 0]; } else { b.geo(G.tor, xf(0, 158.5, 0, Math.PI / 2, 0, 0, 10.9, 9.8, 7), col.sash, MAT.cloth, hw); knot = [-9.6, 158, 0]; }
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
    for (const s of [-1, 1]) b.geo(G.sph, xf(9.6 * bk, 121.5, s * 7.4 * bk, 0, -s * 0.35, 0, 4.6, 5.4, 7.4 * bk), col.skin, MAT.skin, W1(2)); // cơ ngực
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, fr = Math.cos(a), q = surf(131.5, a, 1); b.geo(G.cone5, xf(q[0] * 1.02, 133 - fr * 1.6, q[2] * 1.04, Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9, 4.4, 13 + (i % 3) * 2.4, 4.4), i % 2 ? col.sub : dk(col.sub, 0.22), MAT.fur, W1(2)); } }
  if (armor) { b.geo(G.cyl, xf(...surf(119, 0, 2.6), 0, 0, Math.PI / 2, 5.4, 2, 5.4), col.trim, MAT.gold, W1(2)); b.geo(G.sph, xf(...surf(119, 0, 4), 0, 0, 0, 2, 3, 3), rgb(side ? '#69d8bd' : '#ff5a4a'), [0, 0.3, 0.9], W1(2)); }
  const by = bare ? 91 : 92.5, bh = bare ? 11 : 7.5, bo = bare ? 3 : 2.1; { const Rb = []; for (const [u, o] of [[0, 0.4], [0.08, 1], [0.92, 1], [1, 0.4]]) { const y = by + bh * u, [cx, rx, rz] = at(y); Rb.push({ y, x: cx * bk, rx: rx * bk + bo * o, rz: rz * bk + bo * o, e: 2.3, c: bare ? col.dark : col.sash, m: bare ? MAT.leather : MAT.cloth, w: tw(y - 5) }); } b.loft(Rb, 22, { open: true }); }
  if (bare) { b.geo(G.cyl, xf(...surf(96, 0, 3.4), 0, 0, Math.PI / 2, 7.6, 2.4, 7.6), col.trim, MAT.gold, W1(1)); b.geo(G.tor, xf(...surf(96, 0, 4.6), 0, Math.PI / 2, 0, 4.6, 4.6, 4), col.dark, MAT.iron, W1(1)); }
  else { b.geo(G.sph, xf(...surf(96, 0.35, 2.4), 0, 0, 0, 2.6, 3.4, 3.8), col.sash, MAT.cloth, W1(1)); strip([[99.6, 0], [99.6, 1], [99.6, 2], [99.6, 3], [99.6, 4], [99.6, 5], [99.6, 6.283]], 0.8, col.trim, MAT.gold, 2.6); }
  // ---- tay ----
  const aw = bare ? 1.42 : armor ? 1.08 : 1, sw = K.sw;
  for (const s of [1, -1]) { const ua = s > 0 ? B.uaR : B.uaL, fa = ua + 1, ha = ua + 2, z = s * sw, ew = (y) => { const u = Math.max(0, Math.min(1, (109 - y) / 12)); return [[ua, 1 - u], [fa, u]]; };
    const sl = bare ? col.skin : cls === 'kiem' ? col.main : col.dark, sm = bare ? MAT.skin : MAT.cloth, a = (y, r, c, m, r2) => ({ y, z: z + (y > 125 ? -s * (y - 125) * 0.12 : 0), rx: r * aw, rz: (r2 || r) * aw, e: 2.1, c, m, w: ew(y) });
    b.loft([a(137.5, 3.4, sl, sm), a(135.6, 5.8, sl, sm), a(131, 7.1, sl, sm), a(124, 6.7, sl, sm), a(115, 5.7, sl, sm), a(107, cls === 'kiem' ? 5.9 : 5.1, sl, sm), a(102, cls === 'kiem' ? 6.2 : 5.2, sl, sm), a(97, cls === 'kiem' ? 6.4 : 5.5, sl, sm), a(94.6, cls === 'kiem' ? 5 : 5.2, sl, sm), a(86, 4.2, sl, sm), a(77, 3.4, sl, sm)], 14);
    // bao tay
    const gc = bare ? col.sub : armor ? col.main : col.dark, gm = bare ? MAT.cloth : armor ? MAT.lacquer : MAT.leather; const g = (y, r, c, m) => a(y, r, c, m);
    b.loft([g(95.4, 5.7, armor ? col.trim : gc, armor ? MAT.gold : gm), g(94.2, 5.9, armor ? col.trim : gc, armor ? MAT.gold : gm), g(94, 5.5, gc, gm), g(88, 5, gc, gm), g(82, 4.4, gc, gm), g(78.4, 4.2, gc, gm), g(78.2, 4.6, col.trim, MAT.gold), g(76.6, 4.6, col.trim, MAT.gold)], 14);
    if (bare) for (let i = 0; i < 4; i++) b.geo(G.tor, xf(0, 92.5 - i * 3.6, z, Math.PI / 2, 0.1 * (i % 2 ? 1 : -1), 0, 6.6 - i * 0.35, 6.6 - i * 0.35, 4), dk(col.sub, 0.14), MAT.cloth, W1(fa));
    // bàn tay nắm
    const hc = bare ? col.skin : armor ? col.dark : col.skin, hm = armor ? MAT.leather : MAT.skin, hs = bare ? 1.28 : 1;
    b.geo(G.sph, xf(0.2, 71.6, z, 0, 0, 0, 4.1 * hs, 5 * hs, 3.3 * hs), hc, hm, W1(ha)); for (let i = 0; i < 4; i++) b.geo(G.sphL, xf(2.8 * hs * (1 - i * 0.08) - 1.2, 71.4 - (i - 1.5) * 2 * hs, z - s * 2.2 * hs, 0, 0, 0, 2.7 * hs, 1.25 * hs, 1.8 * hs), hc, hm, W1(ha)); b.geo(G.sphL, xf(3.2 * hs, 74, z + s * 0.6, 0.3 * s, 0, 0.5, 1.4 * hs, 2.9 * hs, 1.4 * hs), hc, hm, W1(ha));
    // giáp vai
    if (armor) for (let i = 0; i < 3; i++) b.loft([{ y: 139 - i * 5.4, z: z + s * (1.4 + i * 1), rx: 6 + i * 1.6, rz: 4.6 + i * 1.3, e: 2.2, c: i % 2 ? dk(col.main, 0.2) : col.main, m: MAT.lacquer, w: W1(ua) }, { y: 134.4 - i * 5.4, z: z + s * (2.2 + i * 1), rx: 9.8 + i * 0.9, rz: 8 + i * 0.7, e: 2.2, c: i % 2 ? dk(col.main, 0.2) : col.main, m: MAT.lacquer, w: W1(ua) }, { y: 133 - i * 5.4, z: z + s * (2.2 + i * 1), rx: 10 + i * 0.9, rz: 8.2 + i * 0.7, e: 2.2, c: col.trim, m: MAT.gold, w: W1(ua) }], 16, { open: 'bottom' });
    if (bare && s < 0) { b.geo(G.dome, xf(0, 128.5, z - 1.5, -0.35, 0, 0, 13, 12, 12), mix(rgb('#7c7f88'), col.main, 0.35), MAT.iron, W1(ua)); b.geo(G.tor, xf(0, 129, z - 1.5, Math.PI / 2 - 0.35, 0, 0, 12.8, 12, 6), col.trim, MAT.gold, W1(ua)); for (const [x, y, zz, rx] of [[0, 142, -5, -0.4], [6, 138, -8, -0.8], [-6, 138, -8, -0.8]]) b.geo(G.cone5, xf(x, y, z + zz, rx, 0, x ? -Math.sign(x) * 0.4 : 0, 2.2, 9, 2.2), col.trim, MAT.gold, W1(ua)); }
    if (cls === 'kiem') b.geo(G.sph, xf(0, 131.4, z - s * 0.4, 0, 0, 0, 7.4, 6.2, 6.9), col.main, MAT.cloth, W1(ua));
  }
  // ---- chân ----
  const lw = bare ? 1.22 : 1.02;
  for (const s of [1, -1]) { const th = s > 0 ? B.thR : B.thL, sh = th + 1, ft = th + 2, z = s * REST.hipW, kw = (y) => { const u = Math.max(0, Math.min(1, (52 - y) / 14)); return [[th, 1 - u], [sh, u]]; }, l = (y, r, c, m) => ({ y, z, rx: r * lw, rz: r * lw * 0.96, e: 2.1, c, m, w: kw(y) });
    b.loft([l(90, 4.6, col.dark), l(84, 6.2, col.dark), l(76, 7.2, col.dark), l(68, 7.7, col.dark), l(60, 7.4, col.dark), l(50, 6.7, col.dark), l(44, 6.5, col.dark), l(38, 6.7, col.dark), l(31, 6.6, col.dark), l(27, 5.6, col.dark)], 14, { open: 'bottom' });
    b.loft([l(33, 6.9, col.trim, MAT.gold), l(31.6, 7, col.trim, MAT.gold), l(31.4, 6.4, armor ? col.main : col.boot, armor ? MAT.lacquer : MAT.leather), l(24, 6.1, armor ? col.main : col.boot, armor ? MAT.lacquer : MAT.leather), l(14, 4.8, col.boot, MAT.leather), l(8, 4.6, col.boot, MAT.leather), l(4, 5, col.boot, MAT.leather)], 14);
    if (armor || bare) b.geo(G.sph, xf(4.6, 45, z, 0, 0, 0, 4.4, 5.6, 5), armor ? col.trim : col.dark, armor ? MAT.gold : MAT.leather, W1(sh));
    b.geo(G.sph, xf(5.2, 4, z, 0, 0, 0, 10.4 * (bare ? 1.12 : 1), 4.4, 4.9 * (bare ? 1.15 : 1)), col.boot, MAT.leather, W1(ft)); b.geo(G.sphL, xf(-1.6, 4.4, z, 0, 0, 0, 5.4, 5, 4.6), col.boot, MAT.leather, W1(ft)); b.geo(G.box, xf(4.4, 0.7, z, 0, 0, 0, 19, 1.5, 8.6), dk(col.boot, 0.4), MAT.leather, W1(ft)); b.geo(G.sphL, xf(14.4, 5.4, z, 0, 0, 0.5, 2.6, 2, 2.4), col.trim, MAT.gold, W1(ft));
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
    b.loft([...out, ...inn], 40, { open: true }); }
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
  { b.loft([{ y: 133.4, x: -0.8, rx: 7.6 * Math.sqrt(bk), rz: 8.6 * Math.sqrt(bk), c: col.tail, w: W1(2) }, { y: 136.6, x: -0.4, rx: 8.2 * Math.sqrt(bk), rz: 9 * Math.sqrt(bk), c: col.tail, w: W1(2) }, { y: 140.4, x: 0, rx: 6.8 * Math.sqrt(bk), rz: 7.4 * Math.sqrt(bk), c: dk(col.tail, 0.12), w: W1(3) }], 16);
    for (const [z, L] of bare ? [[0, 5]] : [[-3.4, 6], [3.6, 5]]) { const c = chain({ kind: 'scarf', bone: 2, n: L, len: 12.5, at: [-9.4 * Math.sqrt(bk), 134.5, z], dir: [-1, -0.5, z * 0.03], stiff: 0.012, damp: 0.945, rad: 5, torso: 1 }); ribbon(c, bare ? 6 : 4.6, 0.7, tip(col.tail), MAT.cloth, (u) => 0.75 + 0.35 * u); } }
  return { geo: b.build(), chains, bones: nb, K, col, tris: b.i.length / 3 };
}
void seg;
