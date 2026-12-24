// Chiến Hồn 3D – ngoại hình người chơi trên thân 3D (đợt 40): mỗi lựa chọn của thẻ Ngoại hình (ui.js / state.js look) thành hình 3D thật.
//  • lookN(look)   – chuẩn hoá look của logic/ui (skin, hair, hairC, outfitC|outfit, pantsC|pants, scarf, belt, eye, beard, mark, build) → bảng màu + kiểu
//  • lookKey3(look) – khoá bộ đệm thân (rig.js shapeOf): chỉ những trường đổi hình 3D
//  • headwear(ctx) – tóc (16 kiểu), râu (7 kiểu), dấu trên mặt (7 kiểu) dựng vào lưới thân (body.js), cùng xương đầu
import { MAT, rgb, xf, seg, G } from './geo.js';

export const HAIRS3 = ['spiky', 'short', 'tied', 'long', 'mohawk', 'swept', 'topknot', 'undercut', 'ponytail', 'bun', 'braid', 'wild', 'curly', 'dreads', 'shaved', 'bald'];
export const BEARDS3 = ['stubble', 'mustache', 'goatee', 'chin', 'full', 'fork', 'long'];
export const MARKS3 = ['scar', 'paint', 'tiger', 'tears', 'sigil', 'tattoo', 'patch'];
// vóc người: [bk độ dày thân, sw độ rộng vai, sc tỉ lệ hình] (bk/sw nằm trong khoá giáp của arm → giáp vẫn vừa người; sc chỉ là hình, không đổi va chạm)
export const BUILD3 = { avg: [1, 1, 1], lean: [0.84, 0.9, 1.02], stocky: [1.14, 1.08, 0.93], heavy: [1.32, 1.16, 1.02], tall: [0.95, 0.98, 1.09] };

const HEX = /^#[0-9a-f]{6}$/i, hx = (c) => (typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : null);
const h2 = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)], toH = (a) => '#' + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
// vải nhuộm thật (như paint.js mute, nhẹ tay hơn vì ánh sáng 3D tự làm trầm): dìm bớt màu quá chói
function cloth(c) { const A = h2(c), l = A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15, mx = Math.max(...A), mn = Math.min(...A), sat = mx ? (mx - mn) / mx : 0, k = 0.12 + sat * 0.25, d = 0.92 - Math.max(0, l - 170) / 255 * 0.25;
  return toH(A.map((x, i) => (x + (l - x) * k) * d + [2, 1, -2][i])); }
function skinT(c) { const A = h2(c), l = A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15; return toH(A.map((x, i) => (x + (l - x) * 0.1) * 0.96 + [2, 0, -2][i])); }
function hairT(c) { const A = h2(c), l = A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15, mx = Math.max(...A), mn = Math.min(...A), sat = mx ? (mx - mn) / mx : 0, k = 0.18 + sat * 0.3, d = 0.94 - Math.max(0, l - 180) / 255 * 0.2;
  return toH(A.map((x) => (x + (l - x) * k) * d)); }

// null = không có look riêng (đấu sĩ máy không look) → giữ bảng màu phe của body.js
export function lookN(L) {
  if (!L || typeof L !== 'object') return null;
  const skin = hx(L.skin), hairC = hx(L.hairC), main = hx(L.outfitC) || hx(L.outfit), dark = hx(L.pantsC) || hx(L.pants);
  if (!skin && !hairC && !main && !L.hair) return null;
  const sc = L.scarf === null ? null : hx(L.scarf), bt = hx(L.belt), eye = hx(L.eye);
  return { skin: skin && skinT(skin), hairC: hairC && hairT(hairC), main: main && cloth(main), dark: dark && cloth(dark), belt: bt && cloth(bt), scarf: L.scarf === null ? null : sc ? cloth(sc) : undefined, eye,
    hair: HAIRS3.includes(L.hair) ? L.hair : 'short', beard: BEARDS3.includes(L.beard) ? L.beard : null, mark: MARKS3.includes(L.mark) ? L.mark : null, build: BUILD3[L.build] ? L.build : 'avg' };
}
export function lookKey3(L) {
  const n = L && lookN(L); if (!n) return '';
  return [n.skin, n.hairC, n.main, n.dark, n.belt, n.scarf === null ? '-' : n.scarf || '', n.eye, n.hair, n.beard, n.mark, n.build].join(',');
}

// ---------------------------------------------------------------------------------------------------------------------
// ctx (body.js): { b, tubeP, ribbon, chain, col, hw, GS, SG, lod, cap, look: lookN, headV: [v0, v1], HR (vòng đầu), jw, mix, dk, B, tip }
export function headwear(X) {
  const { b, tubeP, ribbon, chain, col, hw, GS, SG, lod, cap, look: N, HR, jw, mix, dk, B } = X, hc = col.hair, hcD = dk(hc, 0.22), hcL = mix(hc, [1, 1, 1], 0.12);
  // điểm trên da đầu: y (px), góc a (0 = chính diện, +π/2 = bên phải +z), off = nhô ra khỏi da
  const headPt = (y, a, off = 0) => { let i = 0; while (i < HR.length - 2 && HR[i + 1][0] < y) i++; const r0 = HR[i], r1 = HR[i + 1], u = Math.max(0, Math.min(1, (y - r0[0]) / (r1[0] - r0[0]))), L = (k) => r0[k] + (r1[k] - r0[k]) * u;
    const cx = L(1), rx = L(2) * (i < 5 ? jw : 1), rz = L(3) * (i < 5 ? jw : 1), e = 2 / L(4), kk = L(5), ca = Math.cos(a), sa = Math.sin(a), f = kk ? (ca > 0 ? 1 - kk * ca * ca * sa * sa * 3.2 : 1 - kk * 0.15 * ca * ca) : 1;
    return [cx + Math.sign(ca) * Math.pow(Math.abs(ca), e) * (rx * f + off), y, Math.sign(sa) * Math.pow(Math.abs(sa), e) * (rz * f + off)]; };
  const tint = (mask, c, k) => { const [v0, v1] = X.headV; for (let q = v0; q < v1; q++) { const m = mask(b.p[q * 3], b.p[q * 3 + 1], b.p[q * 3 + 2]); if (m <= 0) continue; const t = Math.min(1, m) * k; for (let j = 0; j < 3; j++) b.c[q * 3 + j] += (c[j] - b.c[q * 3 + j]) * t; } };
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  // chân tóc: phía trước ~161, hai bên ~150, sau gáy ~142
  const hairMask = (x, y) => clamp01((y - (161 - (10.6 - x) * 1.02)) / 1.6);
  const H = N.hair;
  // ---- mũ tóc (lưới phủ sọ, lùi ra sau để lộ mặt) ----
  const CAP = [[144.6, -5.8, 4.6, 5.8], [147, -5, 6.4, 7.6], [150, -3.9, 8.2, 8.9], [153.5, -2.7, 9.7, 9.4], [157, -1.6, 10.5, 9.6], [160.5, -0.8, 10.6, 9.5], [163.8, -0.4, 9.8, 8.8], [166.4, -0.4, 8.1, 7.4], [168.6, -0.4, 5.6, 5.1], [170.2, -0.4, 2.4, 2.2]];
  const capLoft = (k = 1, from = 0, o = {}) => { const R = CAP.slice(from).map(([y, x, rx, rz], i) => ({ y: o.lift ? 157 + (y - 157) * o.lift : y, x, rx: rx * k + (o.grow || 0), rz: rz * k + (o.grow || 0), e: 2.1, m: MAT.hair, w: hw,
      f: (a) => 1 + (o.rough || 0.025) * Math.sin(a * 9 + i) * (i + from > 1 ? 1 : 0), c: (a) => (Math.cos(a * 9 + i * 0.7) > 0.6 ? hcL : hc) }));
    b.loft(R, SG(30)); };
  const fringe = (len = 1, set) => { for (const [z, l, a] of set || [[-6.4, 10, 0.5], [6.4, 10, 0.5], [-3.6, 7.5, 0.95], [4.2, 8.5, 0.85], [-1, 6.5, 1.1], [-8, 13, 0.1], [8, 13, 0.1]]) { const L = l * len, x0 = 7.6 - Math.abs(z) * 0.55, y0 = 163.4 - Math.abs(z) * 0.3, pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([x0 + Math.sin(a) * L * 0.55 * t - t * t * 1.2, y0 - L * t * (0.7 + 0.3 * Math.cos(a)), z * (1.06 + t * 0.1)]); } tubeP(pts, (u) => 1.3 * (1 - u * 0.85), hc, MAT.hair, hw, 6); } };
  const hairline = () => { const hl = []; for (let i = 0; i <= 14; i++) { const ph = (i / 14 * 2 - 1) * 1.35, yy = 161.6 - 3.2 * Math.pow(Math.abs(ph) / 1.35, 1.6), r = 9.55 - (yy - 158) * 0.25; hl.push([0.7 + Math.cos(ph) * (r + 0.15), yy, Math.sin(ph) * (r * 0.87 + 0.15)]); } tubeP(hl, (u) => 0.95 + 0.35 * Math.sin(u * Math.PI), hc, MAT.hair, hw, 6); };
  const cone = (a, c, r, colr) => b.geo(G.cone5, seg(a[0], a[1], a[2], c[0], c[1], c[2], r), colr || hc, MAT.hair, hw);
  // dây tóc mềm (đuôi ngựa, bím, tóc dài): xương riêng theo đầu, chạm thân thì trượt ra (rig.js torso)
  const tail = (at, n, len, wid, th, dir, colr, stiff = 0.03, taper) => { const c = chain({ kind: 'hair', bone: B.head, n, len, at, dir, stiff, damp: 0.92, rad: Math.max(2.4, wid), torso: 1 }); ribbon(c, wid, th, colr || hc, MAT.hair, taper || ((u) => (1 - u * u) * 1.1 + 0.15)); return c; };
  const shavedTint = (k = 0.55, extra) => tint((x, y, z) => hairMask(x, y) * (extra ? extra(x, y, z) : 1), mix(dk(hc, 0.1), col.skin, 0.12), k);
  const top = !cap; // mũ giáp: chỉ phần tóc dưới mũ (mái, đuôi), bỏ phần trên đỉnh
  switch (H) {
    case 'bald': break;
    case 'shaved': shavedTint(0.9); break;
    case 'undercut': shavedTint(0.5, (x, y) => (y < 158.5 ? 1 : 0)); if (top) { capLoft(1, 4, { grow: 0.2 }); for (const z of [-3, 0, 3]) tubeP([[8.6, 163.5, z], [5.5, 167.4, z * 1.05], [0, 169.6, z * 1.1], [-5.5, 168, z * 1.08]], (u) => 1.8 - u * 0.9, hc, MAT.hair, hw, 6); } else capLoft(0.98, 2); break;
    case 'mohawk': shavedTint(0.6); if (top) for (let i = 0; i <= 8; i++) { const t = i / 8, an = -0.35 + t * 2.15, r = 9.4, px = 0.4 + Math.cos(an) * r, py = 160 + Math.sin(an) * r * 0.95, L = 7.5 + 3.4 * Math.sin(t * Math.PI); cone([px, py, 0], [px + Math.cos(an) * L - 1.2, py + Math.sin(an) * L + 1.5, 0], 2.1 - t * 0.3, i % 2 ? hc : hcL); } break;
    case 'spiky': capLoft(1); fringe(0.7); if (top) { const S = [[0.2, 1.0, 9], [0.7, 0.6, 8], [-0.7, 0.6, 8], [1.4, 0.3, 7], [-1.4, 0.3, 7], [2.1, 0.45, 8], [-2.1, 0.45, 8], [2.8, 0.7, 7], [3.14, 0.35, 8], [0, 0.15, 7], [1.0, 1.2, 7], [-1.0, 1.2, 7], [2.4, 1.1, 7]];
        for (const [az, el, L] of S) { const d = [Math.cos(el) * Math.cos(az) * 0.85, Math.sin(el), Math.cos(el) * Math.sin(az)], o = [0.2 + d[0] * 8.6, 160 + d[1] * 8.6, d[2] * 8.2]; cone(o, [o[0] + d[0] * L - 1.6, o[1] + d[1] * L + 1.2, o[2] + d[2] * L], 2.6); } } break;
    case 'swept': capLoft(1, 0, { lift: 1.06 }); if (top) for (const z of [-6.4, -3.8, -1.3, 1.3, 3.8, 6.4]) { const az = Math.abs(z); tubeP([[8.9 - az * 0.35, 163.8 - az * 0.25, z], [6.4 - az * 0.3, 168 - az * 0.2, z * 1.05], [1, 170.4 - az * 0.25, z * 1.08], [-5, 168.6 - az * 0.3, z * 1.08], [-9.6, 162, z * 1.05]], (u) => 1.9 - u * 0.8, z > 0 ? hc : hcL, MAT.hair, hw, 6); } break;
    case 'wild': capLoft(1.08, 0, { grow: 0.6, rough: 0.07 }); fringe(1.25); hairline(); if (!lod) for (let i = 0; i < 16; i++) { const az = -2.7 + i / 15 * 5.4, el = 0.1 + 0.55 * ((i * 7) % 5) / 4, d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], o = [-0.8 + d[0] * 9.4, 158 + d[1] * 9, d[2] * 9.4], L = 8 + (i % 3) * 2.5;
        tubeP([o, [o[0] + d[0] * L * 0.5, o[1] + d[1] * L * 0.3 - 1, o[2] + d[2] * L * 0.55], [o[0] + d[0] * L - 1.5, o[1] - L * 0.35, o[2] + d[2] * L * 1.05]], (u) => 2.3 * (1 - u * 0.8), i % 2 ? hc : hcD, MAT.hair, hw, 6); } break;
    case 'curly': capLoft(1, 0, { grow: 0.3 }); if (top) { const n = lod ? 18 : 40; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, el = Math.asin(1 - 1.25 * t), az = i * 2.39996; if (Math.cos(az) > 0.35 && el < 0.55) continue; const R = 10.4, o = [-0.6 + Math.cos(el) * Math.cos(az) * R * 0.98, 158.5 + Math.sin(el) * R * 1.05, Math.cos(el) * Math.sin(az) * R * 0.93]; b.geo(G.sphL, xf(o[0], o[1], o[2], az, 0, el, 2.5, 2.3, 2.5), i % 3 ? hc : hcL, MAT.hair, hw); } }
      for (const z of [-5, -2, 1.5, 4.5]) b.geo(G.sphL, xf(7.3 - Math.abs(z) * 0.4, 162.2 - Math.abs(z) * 0.3, z, 0, 0, 0, 2.2, 2, 2.2), hc, MAT.hair, hw); break;
    case 'dreads': capLoft(1, 0, { grow: 0.2 }); hairline(); for (let i = 0; i < (lod ? 8 : 14); i++) { const az = Math.PI * (0.42 + (i / ((lod ? 8 : 14) - 1)) * 1.16), o = [Math.cos(az) * 9.6 - 1.4, 157 - Math.abs(Math.sin(az)) * 1.5, Math.sin(az) * 9.6], L = 17 + (i % 3) * 3;
        tubeP([o, [o[0] + Math.cos(az) * 2.5, o[1] - L * 0.45, o[2] * 1.08], [o[0] + Math.cos(az) * 3.2 - 0.8, o[1] - L, o[2] * 1.12]], (u) => 1.25 - u * 0.25, i % 2 ? hc : hcD, MAT.hair, hw, 6); } break;
    default: { // các kiểu có mũ tóc + mái
      capLoft(1); hairline(); fringe(H === 'short' ? 0.55 : H === 'long' ? 1.25 : 1);
      if (H === 'topknot' && top) { b.geo(GS, xf(-6, 168, 0, 0, 0, 0.6, 3.6, 4.4, 3.6), hc, MAT.hair, hw); b.geo(G.tor, xf(-5.2, 166.4, 0, Math.PI / 2, 0.5, 0, 3.4, 3.4, 4.5), col.trim, MAT.gold, hw); tail([-8.6, 169, 0], 4, 9.5, 2.6, 2.4, [-0.8, -0.6, 0]);
        if (N.scarf !== null && !lod) for (const s of [-1, 1]) { const d = chain({ kind: 'tie', bone: B.head, n: 4, len: 9, at: [-7.1, 167.5, s * 1.6], dir: [-0.9, -0.4, s * 0.3], stiff: 0.012, damp: 0.94, rad: 2, torso: 1 }); ribbon(d, 1.7, 0.45, X.tip(col.tail), MAT.cloth); } }
      if (H === 'tied') { b.geo(GS, xf(-9.6, 151.5, 0, 0, 0, 0.4, 2.6, 2.6, 2.8), hc, MAT.hair, hw); b.geo(G.tor, xf(-10.3, 150.6, 0, 0, Math.PI / 2, 0.5, 2, 2, 3), col.tail || col.trim, MAT.cloth, hw); tail([-10.6, 150, 0], 3, 7, 2, 1.8, [-0.35, -1, 0]); }
      if (H === 'ponytail') { b.geo(GS, xf(-9.4, 161.5, 0, 0, 0, 0.6, 3, 3.2, 3), hc, MAT.hair, hw); b.geo(G.tor, xf(-10.6, 160.6, 0, 0, Math.PI / 2, 0.9, 2.3, 2.3, 3.4), col.tail || col.trim, MAT.cloth, hw); tail([-11.4, 160, 0], 5, 9.5, 2.8, 2.6, [-0.7, -0.75, 0]); }
      if (H === 'bun') { b.geo(GS, xf(-10.4, 154, 0, 0, 0, 0.3, 4.2, 4, 4.4), hc, MAT.hair, hw); b.geo(G.tor, xf(-9.2, 154, 0, 0, Math.PI / 2, 0.3, 4, 4, 3), hcD, MAT.hair, hw); b.geo(G.cyl8, xf(-11.2, 156.6, 0, 0.9, 0, 0, 0.45, 13, 0.45), col.trim, MAT.gold, hw); }
      if (H === 'braid') { b.geo(G.tor, xf(-10.2, 151, 0, 0, Math.PI / 2, 0.4, 2.1, 2.1, 3), col.tail || col.trim, MAT.cloth, hw); tail([-10.6, 150.5, 0], 6, 8, 2.1, 2.1, [-0.3, -1, 0], (u) => ((u * 12) % 2 < 1 ? hc : hcD), 0.04, (u) => 1 - u * 0.35); }
      if (H === 'long') { for (const z of lod ? [-3, 3] : [-5.4, 0, 5.4]) tail([-8.4, 155, z], 4, 9.5, lod ? 5.4 : 4.2, 1.3, [-0.3, -1, z * 0.04], null, 0.02, (u) => 1 - u * 0.25);
        for (const s of [-1, 1]) tubeP([[2.6, 157, s * 9.8], [1.8, 150, s * 10.2], [1.4, 143, s * 9.6], [1.2, 138, s * 8.6]], (u) => 2.1 - u * 0.8, hc, MAT.hair, hw, 7); }
    }
  }
  // ---- râu (màu tóc) ----
  const BD = N.beard, br = hc;
  const must = (r = 1) => { for (const s of [-1, 1]) tubeP([[11.55, 146.75, s * 0.3], [11.35, 146.35, s * 1.6], [10.75, 145.4, s * 2.9], [9.95, 143.7, s * 3.55], [9.5, 141.9, s * 3.7]], (u) => (0.8 - u * 0.42) * r, br, MAT.hair, hw, 6); };
  const strands = (lenK = 1, fold = 0) => { for (let i = 0; i < (lod ? 7 : 13); i++) { const a = (i - (lod ? 3 : 6)) / (lod ? 3 : 6), l = (13 - Math.abs(a) * 5.5) * lenK, x0 = 9.4 * jw - Math.abs(a) * 5.6, y0 = 146.4 - Math.abs(a) * 0.6 + Math.abs(a) ** 2 * 4.6, pts = []; for (let k = 0; k <= 5; k++) { const t = k / 5; pts.push([x0 + t * 1.6 - t * t * (2.6 + fold), y0 - l * t, a * 7.6 * jw * (1 - t * (0.25 + fold * 0.12))]); } tubeP(pts, (u) => 2.7 * (1 - u * 0.75), i % 2 ? br : dk(br, 0.18), MAT.hair, hw, 6); } };
  if (BD === 'stubble') tint((x, y, z) => clamp01((148.4 - y) / 1.4) * clamp01((x - 1.5) / 2.5) * (Math.abs(z) < 2.4 && y > 143.6 && y < 146.3 && x > 9.6 ? 0.25 : 1), mix(dk(br, 0.05), col.skin, 0.2), 0.42);
  else if (BD === 'mustache') must(1.05);
  else if (BD === 'goatee') { must(0.62); tubeP([[9.4, 142.2, 0], [9.9, 140, 0], [9.6, 137.6, 0], [8.9, 135.6, 0]], (u) => 2.1 - u * 1.6, br, MAT.hair, hw, 7); b.geo(G.sphL, xf(10.65, 143.7, 0, 0, 0, 0, 0.45, 0.8, 0.9), br, MAT.hair, hw); }
  else if (BD === 'chin') { const pts = []; for (let i = 0; i <= 12; i++) { const a = (i / 6 - 1) * 1.38, y = 141.4 + 9.6 * Math.pow(Math.abs(a) / 1.38, 1.7); pts.push(headPt(y, a, 0.55)); } tubeP(pts, () => 1.05, br, MAT.hair, hw, 6); }
  else if (BD === 'full') { strands(1); must(1.1); }
  else if (BD === 'fork') { strands(0.62); must(1); for (const s of [-1, 1]) { tubeP([[9.4, 139.5, s * 1.6], [9.6, 135, s * 2], [9.1, 131, s * 2.4], [8.4, 128.6, s * 2.5]], (u) => 1.6 - u * 0.6, br, MAT.hair, hw, 7); b.geo(G.tor, xf(9.1, 131.5, s * 2.4, Math.PI / 2, 0, 0, 1.4, 1.4, 2.4), col.trim, MAT.gold, hw); } }
  else if (BD === 'long') { strands(1.75, 1.2); must(1.1); }
  // ---- dấu trên mặt ----
  const M = N.mark, sk = col.skin;
  if (M === 'scar') { const c = mix(sk, rgb('#a8483e'), 0.62), pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(headPt(158.4 - t * 9.4, 0.31 + t * 0.12, 0.22 + 0.15 * Math.sin(t * Math.PI))); } tubeP(pts, (u) => 0.42 - 0.18 * Math.abs(u - 0.5), c, MAT.skin, hw, 6);
    for (const t of [0.25, 0.55, 0.8]) { const p = headPt(158.4 - t * 9.4, 0.31 + t * 0.12, 0.3); tubeP([[p[0], p[1] + 0.1, p[2] - 0.9], [p[0] + 0.15, p[1], p[2]], [p[0], p[1] - 0.1, p[2] + 0.9]], () => 0.2, c, MAT.skin, hw, 5); } }
  if (M === 'paint') { const c = rgb('#7a1418'); for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 6; i++) { const a = s * (0.6 + i / 6 * 0.95); pts.push(headPt(153.3 - i * 0.15, a, 0.35)); } tubeP(pts, (u) => 1.35 - u * 0.4, c, MAT.cloth, hw, 7); }
    const br2 = []; for (let i = 0; i <= 4; i++) br2.push(headPt(154.2, (i / 4 - 0.5) * 0.36, 0.45)); tubeP(br2, () => 0.95, c, MAT.cloth, hw, 6);
    for (const s of [-1, 1]) { const lid = []; for (let i = 0; i <= 5; i++) lid.push(headPt(155.2, s * (0.13 + i / 5 * 0.5), 0.35)); tubeP(lid, () => 0.75, c, MAT.cloth, hw, 6); } }
  if (M === 'tiger') { const c = rgb('#1a1210'); for (const s of [-1, 1]) for (const [y, dy, a0] of [[151.6, -0.9, 0.62], [149.6, -1.1, 0.6], [147.6, -1.2, 0.66]]) { const pts = []; for (let i = 0; i <= 4; i++) { const t = i / 4; pts.push(headPt(y + dy * t, s * (a0 + 0.55 * t), 0.3)); } tubeP(pts, (u) => 0.55 * (1 - u * 0.8), c, MAT.cloth, hw, 5); } }
  if (M === 'tears') { const c = rgb('#9a1420'); for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 4; i++) { const t = i / 4; pts.push(headPt(151.1 - t * 5.2, s * (0.36 + 0.06 * t), 0.3)); } tubeP(pts, (u) => 0.32 + 0.12 * u, c, MAT.glow.map((v, i) => (i === 2 ? 0.15 : v)), hw, 5); const e = pts[4]; b.geo(G.sphL, xf(e[0], e[1] - 0.2, e[2], 0, 0, 0, 0.55, 0.75, 0.55), c, MAT.skin, hw); } }
  if (M === 'sigil') { const p = headPt(159.2, 0, 0.2), c = rgb('#c22a2a'), g = rgb('#e0b04a'); b.geo(G.box, xf(p[0], p[1], 0, Math.PI / 4, 0, 0, 0.5, 2.3, 2.3), c, [0, 0.4, 0.55], hw); b.geo(G.box, xf(p[0] + 0.2, p[1], 0, Math.PI / 4, 0, 0, 0.4, 1, 1), g, MAT.gold, hw);
    b.geo(G.sphL, xf(p[0] - 0.05, p[1] - 2.4, 0, 0, 0, 0, 0.3, 0.45, 0.45), c, MAT.skin, hw); }
  if (M === 'tattoo') { const c = rgb('#1d3442'), sw = (pts, r) => tubeP(pts.map(([y, a]) => headPt(y, a, 0.3)), (u) => r * (1 - u * 0.6), c, MAT.cloth, hw, 5);
    sw([[159, -0.62], [157.2, -0.85], [155, -1.0], [152.4, -0.98], [150.2, -0.82], [148.6, -0.66]], 0.5); sw([[155, -1.0], [154.2, -1.22], [152.8, -1.28], [151.6, -1.16]], 0.4); sw([[150.2, -0.82], [148.8, -1.02], [147.2, -1.06]], 0.38); sw([[157.2, -0.85], [158.3, -1.08], [157.8, -1.25]], 0.34); }
  if (M === 'patch') { const p = headPt(153, 0.36, 0.2), c = rgb('#151214'); b.geo(GS, xf(p[0] - 0.2, 153.1, p[2], 0, -0.36, 0, 0.9, 2.6, 2.5), c, MAT.leather, hw);
    const st = []; for (let i = 0; i <= 10; i++) { const t = i / 10; st.push(headPt(154.6 + t * 4.6, 0.55 + t * 2.4, 0.55)); } tubeP(st, () => 0.42, c, MAT.leather, hw, 5);
    const s2 = []; for (let i = 0; i <= 10; i++) { const t = i / 10; s2.push(headPt(154.8 + t * 6.2, 0.2 - t * 2.9, 0.55)); } tubeP(s2, () => 0.42, c, MAT.leather, hw, 5); }
}
