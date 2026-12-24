// Chiến Hồn 3D – dựng MỌI vũ khí của data.js/xdata.js thành mô hình 3D low-poly chi tiết (lưỡi vát cạnh, rãnh máu, chắn tay,
// chuôi quấn dây, đầu cán, đầu búa, súng có nòng/báng, cung có dây, khiên, quạt, móng, xích…) theo đúng thông số vẽ 2D
// (draw.t/len/w/c/curve/guard/tip/both/twin/shield…, wpn.js WV/gripOf) để tầm với nhìn thấy khớp hộp đánh.
// Hệ toạ độ: gốc = tâm nắm tay phải, +y về phía mũi/nòng, +x = mép sắc (súng: phía trên khi ngắm), z = mặt phẳng lưỡi. Đơn vị px 2D.
import * as T from '../../vendor/three.min.js';
import { Mk, M, GX, G, xf, col, mixc, tone, lumc, glowM } from './kit.js';
import { weaponSpec, specKey, bladeProfile, ELC, RAR_C, HILT, JPH, WCAP, WSC, TSC } from './spec.js';

const STEEL = '#cfd5de', DSTEEL = '#5c6068', IRON = '#3e3f45', BRASS = '#c9a24c', BRONZE = '#a8763a', GOLD = '#e3b452', SILVER = '#d8dde6', WOOD = '#6e4a2e', LEATH = '#4a2c20', CORD = '#2a2440';
const PI = Math.PI;
// thép theo màu vẽ (như wpn.js steelOf): sáng → thép bóng, tối → thép nhuộm đen, có màu → thép ngả màu nhẹ
function steelOf(c) { const l = lumc(c); const base = l > 0.62 ? col(STEEL) : l < 0.3 ? col('#4a4c54') : mixc(STEEL, '#5c6068', (0.62 - l) / 0.32); return mixc(base, c, l > 0.62 ? 0.12 : 0.3); }
function woodOf(c) { const m = mixc(mixc(c, [lumc(c), lumc(c), lumc(c)], 0.45), WOOD, 0.35); return lumc(m) > 0.55 ? tone(m, -0.2) : m; }

// bảng màu của một món theo thông số + hệ + độ hiếm + rèn + thức tỉnh
function palette(S) {
  const c = col(S.c), E = S.el && ELC[S.el];
  let steel = steelOf(c); if (E) steel = mixc(steel, E[0], 0.42);
  const glowC = E ? col(E[2]) : S.glowC ? col(S.glowC) : null, acc = E ? col(E[1]) : S.glowC ? col(S.glowC) : col('#b8302a');
  const fit = S.r >= 4 ? col(GOLD) : S.r >= 3 ? col(SILVER) : col(BRASS), gemC = S.r >= 2 ? col(RAR_C[S.r]) : glowC || col('#c8302a');
  const gk = (glowC ? (E ? 1.15 : 0.95) : 0) + S.forge * 1.1 + S.aw * 0.45 + (S.r >= 5 ? 0.6 : 0);
  return { c, steel, edge: tone(steel, 0.55), dark: tone(steel, -0.5), flat: steel, fit, iron: col(IRON), wrap: E ? mixc(LEATH, E[1], 0.3) : col(LEATH), cord: E ? mixc(CORD, E[2], 0.35) : col(CORD), gem: gemC, gemM: [0.2, 0.12, 0.9 + S.r * 0.25 + S.aw * 0.3], glowC, acc, gk, mythic: S.r >= 5 };
}
const gm = (k) => glowM(Math.max(0.6, k));

// ---------------- phần chung ----------------
function grip(m, y0, y1, r, wrap, o = {}) { // chuôi quấn: lõi + các vòng dây chéo
  const L = y1 - y0; m.cyl(0, (y0 + y1) / 2, 0, r, L, o.core || tone(wrap, -0.25), M.leather, 0, 0, 0, G.cyl8);
  const n = Math.max(2, Math.round(L / (o.step || 2.4))); for (let i = 0; i < n; i++) { const y = y0 + (i + 0.5) / n * L; m.geo(GX.torL, xf(0, y, 0, PI / 2 + (i % 2 ? 0.32 : -0.32), 0, 0, r * 1.02, r * 1.02, r * 1.4), wrap, o.mat || M.cord); }
}
function band(m, y, h, r, c, mat = M.gold, g = G.cyl8) { m.cyl(0, y, 0, r, h, c, mat, 0, 0, 0, g); }
function inlay(m, S, Pf, y0, th, k0 = 0.08, k1 = 0.8) { // khảm hệ / vân sáng dọc lưỡi, hai mặt
  const p = S.pal; if (!p.glowC && !p.mythic && !S.aw) return; const c = p.glowC || p.gem, mat = gm(0.9 + p.gk), n = Pf.n, el = S.el, mid = (i) => (Pf.top[i] + Pf.bot[i]) / 2;
  const pts = []; for (let i = Math.round(k0 * n); i <= Math.round(k1 * n); i++) { const u = i / n, w = (Pf.top[i] - Pf.bot[i]) / 2; let off = 0; if (el === 'loi') off = (i % 2 ? 0.3 : -0.3) * w; else if (el === 'thuy' || el === 'phong') off = Math.sin(u * 22) * 0.25 * w; pts.push([mid(i) + off, y0 + Pf.y[i], Math.max(0.12, w * 0.12)]); void u; }
  for (const sz of [1, -1]) for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if ((el === 'doc' || el === 'huyet') && i % 2) continue; m.rod([a[0], a[1], sz * (th * 0.82)], [b[0], b[1], sz * (th * 0.82)], a[2], c, mat, GX.cyl6); }
}
function collar(m, S, y, r) { const p = S.pal; if (!p.glowC && S.r < 3) return; band(m, y, 1.4, r, p.glowC ? mixc(p.fit, p.glowC, 0.5) : p.fit, p.glowC ? gm(0.6 + p.gk * 0.5) : M.gold, G.cyl8); }
function awRunes(m, S, y0, y1, r) { // thức tỉnh: vòng ấn sáng quanh chuôi/cán (1–3 vòng)
  if (!S.aw) return; const c = S.pal.glowC || S.pal.gem; for (let i = 0; i < S.aw; i++) { const y = y0 + (y1 - y0) * (i + 1) / (S.aw + 1); m.geo(GX.torT, xf(0, y, 0, PI / 2, 0, 0, r, r, r * 1.6), c, gm(1.6 + S.aw * 0.4)); } }
function pommelGem(m, S, y, r) { if (S.r >= 2 || S.pal.glowC) m.gem(0, y, 0, r, S.pal.gem, S.pal.gemM); }

// ---------------- KIẾM / ĐAO ----------------
function buildBlade(m, S) {
  const p = S.pal, v = S.shape, id = S.id;
  if (v === 'chainsaw') return chainsaw(m, S); if (v === 'saber') return saberE(m, S);
  const L = S.L, big = v === 'giant' || v === 'great' || v === 'zweih' || v === 'scale' || v === 'yoru';
  const W = Math.max(0.8, Math.min((S.W || 6) / 2 * 0.85, WCAP[v] || 2.5)) * WSC, gl = (v === 'jp' && JPH[id]) || HILT[v] || 10, x1 = 4.5, x0 = x1 - gl;
  const th = Math.max(0.42, Math.min(big ? 2 : 1.3, W * (v === 'rapier' || v === 'stiletto' ? 0.7 : 0.24))) * TSC;
  const wood = v === 'wood' || v === 'bamboo', bone = v === 'bone', glass = v === 'glass', crys = v === 'crystal';
  let flat = wood ? woodOf(S.c) : bone ? col('#d8ceb6') : glass ? col('#2a2430') : crys ? mixc('#b7c9d4', S.c, 0.35) : p.steel; if (v === 'bamboo') flat = col('#b7a46a');
  const edge = wood || bone ? tone(flat, 0.15) : glass ? col('#6a5a80') : crys ? tone(flat, 0.5) : p.mythic ? mixc(p.edge, p.gem, 0.35) : p.edge;
  const mat = wood ? M.wood : bone ? M.bone : glass ? M.glass : crys ? M.crystal : M.steel, emat = wood ? M.wood : bone ? M.bone : glass ? M.glass : crys ? M.crystal : p.mythic || S.aw >= 2 ? glowM(0.25 + S.aw * 0.15) : M.edge;
  // ---- chuôi ----
  let bx = x1 + 1.4; const gw = (big ? 2 : 1.6) * 1.1;
  if (v === 'jp' || v === 'tanto' || v === 'willow' || v === 'odm') {
    if (v === 'odm') { m.cyl(0, (x0 + x1) / 2, 0, 2.1, gl, '#5a5e66', M.steel, 0, 0, 0, GX.cyl10); m.box(-3.2, x0 + 5, 0, 3.4, 4, 1.4, '#3a3c42', M.steel); band(m, x1 + 0.6, 1.4, 2.6, '#7a7e86', M.steel); bx = x1 + 1.4; }
    else { const r = (v === 'tanto' ? 1.6 : 1.75) * 1.12, cord = id === 'senbon' ? col('#5a2a3a') : id === 'nichirin' ? col('#1e2230') : id === 'thunderk' ? col('#3a3020') : id === 'hyorin' ? col('#26303e') : p.cord;
      grip(m, x0 + 1.6, x1 - 1, r, cord, { core: '#e8e0cc', step: 2.2, mat: M.cord }); band(m, x0 + 0.8, 1.8, r + 0.18, '#2c2a2a', M.iron); band(m, x1 - 0.5, 1.2, r + 0.22, '#2c2a2a', M.iron);
      m.box(r * 0.95, x0 + 7, 0, 0.8, 2.6, 1.2, p.fit, M.gold); // menuki
      const tr = (v === 'tanto' ? 2.6 : v === 'willow' ? 3.2 : 4.1) * 1.15; m.geo(GX.disc, xf(0, x1 + 1, 0, 0, 0, 0, tr * 0.95, 1.1, tr * 0.82), v === 'willow' ? p.fit : '#2e2b2a', v === 'willow' ? M.gold : M.iron); // tsuba
      band(m, x1 + 0.3, 0.5, tr * 0.55, p.fit); band(m, x1 + 1.8, 0.5, tr * 0.55, p.fit); m.box(0, x1 + 3.4, 0, W * 2 + 0.4, 3, th * 2.4, '#b08a48', M.gold); bx = x1 + 2.1; }
  } else if (v === 'sabre' || v === 'scim') {
    grip(m, x0 + 1.5, x1, 1.7, '#3a2a22'); m.ball(0, x0 + 0.6, 0, 2, 2.2, 2, tone(p.fit, -0.1), M.gold);
    m.box(0.4, x1 + 0.6, 0, 9.6, 1.6, 2.4, p.fit, M.gold); if (v === 'sabre') m.tube([[3.6, x1 + 0.6, 0], [6.4, x1 - 3, 0], [6, x0 + 4, 0], [2.4, x0 + 1.4, 0]], 0.55, 6, p.fit, M.gold); bx = x1 + 1.6;
  } else if (v === 'rapier') {
    m.cyl(0, (x0 + x1) / 2 + 0.8, 0, 1.45, gl - 1.6, '#3a3230', M.leather); for (let y = x0 + 2; y < x1; y += 1.1) m.geo(GX.torT, xf(0, y, 0, PI / 2 + 0.4, 0, 0, 1.5, 1.5, 2), '#c8b890', M.silver);
    m.ball(0, x0 + 0.6, 0, 2.2, 2.4, 2.2, DSTEEL, M.steel); m.rod([-9, x1 + 1, 0], [9, x1 + 1, 0], 0.65, DSTEEL, M.steel); // quillon
    m.geo(GX.hemi, xf(0, x1 + 2.6, 0, PI, 0, 0, 5.6, 3.2, 5.6), DSTEEL, M.steel); // chén che tay
    m.tube([[-0.5, x1 + 1, 0], [-5, x1 - 2, 0], [-4.6, x0 + 4, 0], [-1.2, x0 + 1.2, 0]], 0.6, 6, DSTEEL, M.steel); // vòng che đốt
    m.tube([[2, x1 + 1, 2], [5, x1 + 4, 3], [4, x1 + 1, 4.5]], 0.45, 5, DSTEEL, M.steel, { cap: true }); m.tube([[2, x1 + 1, -2], [5, x1 + 4, -3], [4, x1 + 1, -4.5]], 0.45, 5, DSTEEL, M.steel); bx = x1 + 3.4;
  } else if (v === 'kukri' || v === 'machete' || v === 'cleaver') {
    const r = (v === 'cleaver' ? 2.2 : 1.9) * 1.1, hc = v === 'kukri' ? '#4a3022' : v === 'machete' ? '#2e2a28' : '#5a3e2a';
    m.lathe([[x0 - 0.8, 0.2], [x0, r * 1.1], [x0 + gl * 0.4, r * 1.2], [x1, r]], 8, hc, M.wood, { rz: 0.7 }); for (const u of v === 'kukri' ? [0.5] : [0.25, 0.7]) m.cyl(0, x0 + gl * u, 0, 0.55, r * 1.6, p.fit, M.gold, PI / 2, 0, 0, GX.cyl6);
    if (v === 'kukri') band(m, x1 + 0.6, 1.2, r + 0.4, p.fit); bx = x1 + (v === 'kukri' ? 1.2 : 0.4);
  } else if (v === 'dao' || v === 'falchion') {
    grip(m, x0 + 1.2, x1 - 0.4, 1.8, '#3a2620'); m.ball(0, x0 + 0.4, 0, 1.8, 2.2, 1.8, BRONZE, M.bronze);
    if (v === 'dao') m.geo(GX.disc, xf(0, x1 + 0.7, 0, 0, 0, 0, W + 2.8, 1.4, W * 0.6 + 2), BRONZE, M.bronze); else m.box(0, x1 + 0.6, 0, 12, 1.6, 2.6, DSTEEL, M.steel);
    // tua đỏ ở núm (đao Trung Hoa)
    if (v === 'dao') for (let i = 0; i < 5; i++) m.geo(G.cone5, xf(-0.8 + i * 0.4, x0 - 4.5, (i - 2) * 0.5, PI + (i - 2) * 0.1, 0, 0, 0.9, 8, 0.9), i % 2 ? '#b0202a' : '#7a1820', M.cloth); bx = x1 + 1.4;
  } else if (v === 'butterfly') {
    grip(m, x0 + 1, x1, 1.7, '#3a2620'); m.rod([3.8, x1 + 0.4, 0], [-3.6, x1 + 0.4, 0], 0.7, p.fit, M.gold); m.tube([[-3.6, x1 + 0.4, 0], [-5.6, x1 - 3, 0], [-4, x0 + 3, 0], [-1.4, x0 + 1, 0]], 0.6, 6, p.fit, M.gold); bx = x1 + 0.8;
  } else if (v === 'wood' || v === 'bamboo') {
    if (v === 'bamboo') { m.cyl(0, (x0 + x1) / 2 + 0.5, 0, 2, gl + 1, '#e8e0cc', M.wood, 0, 0, 0, GX.cyl10); band(m, x0, 2, 2.2, '#3a2a22', M.wood); m.geo(GX.disc, xf(0, x1 + 1.6, 0, 0, 0, 0, 3.6, 1, 3), '#2a2420', M.wood); bx = x1 + 2.4; }
    else { grip(m, x0 + 1, x1, 1.6, '#5a2a22'); m.box(0, x1 + 0.8, 0, 8, 1.6, 2.6, tone(BRONZE, -0.1), M.bronze); m.ball(0, x0 + 0.4, 0, 2, 2, 2, BRONZE, M.bronze); m.tube([[0, x0 - 0.6, 0], [-1.6, x0 - 4, 0.4], [-2.4, x0 - 9, 0.6]], 0.45, 5, '#9a1e24', M.cloth); bx = x1 + 1.6; }
  } else if (v === 'jian') {
    grip(m, x0 + 1, x1, 1.6, '#24242a'); m.slab([[-3.2, 0], [-2.4, 1.6], [0, 2.4], [2.4, 1.6], [3.2, 0], [2.6, -1], [-2.6, -1]], 2.4, 0.4, BRONZE, M.bronze, xf(0, x1 + 1, 0, 0, 0, 0)); m.box(0, x0 + 0.2, 0, 4.6, 2.2, 2.6, BRONZE, M.bronze);
    m.tube([[0, x0 - 1, 0], [-1, x0 - 5, 0.5], [-1.6, x0 - 11, 0]], 0.5, 5, '#c8302a', M.cloth); bx = x1 + 2.2;
  } else if (v === 'leaf') {
    m.cyl(0, (x0 + x1) / 2, 0, 1.7, gl - 2, '#c8b89a', M.bone, 0, 0, 0, GX.cyl10); m.ball(0, x0 + 0.4, 0, 2.6, 2.4, 2.4, '#6a4a30', M.wood); m.ball(0, x1 + 0.4, 0, W + 2, 1.8, 2.4, '#6a4a30', M.wood); bx = x1 + 1.4;
  } else if (v === 'stiletto' || v === 'dagger') {
    grip(m, x0 + 1.2, x1, 1.45, '#3a2a22'); m.ball(0, x0 + 0.5, 0, 1.6, 1.9, 1.6, DSTEEL, M.steel); m.box(0, x1 + 0.8, 0, 10, 1.5, 2, DSTEEL, M.steel); bx = x1 + 1.5;
  } else { // kiếm châu Âu / đại kiếm / kiếm khổng lồ
    const gc = bone ? '#d8ceb6' : glass ? '#2a2430' : v === 'giant' || v === 'yoru' || v === 'scale' ? '#24222a' : '#3e2b22', guard = v === 'great' || v === 'zweih' || v === 'flame' ? 15 : v === 'long' ? 11.5 : v === 'giant' ? W + 4 : v === 'yoru' ? 13 : v === 'scale' ? W + 1 : v === 'short' ? 8 : 9.5;
    if (v === 'scale') { m.cyl(0, (x0 + x1) / 2, 0, 2.3, gl, '#3a4050', M.leather, 0, 0, 0, GX.cyl10); for (let y = x0 + 2; y < x1; y += 3) m.ball(2.2, y, 0, 0.7, 0.7, 0.7, '#c8d0e0', M.bone); }
    else if (bone) m.cyl(0, (x0 + x1) / 2, 0, gw, gl - 1, gc, M.bone, 0, 0, 0, GX.cyl10); else grip(m, x0 + 1.4, x1, gw, gc, { step: 2 });
    if (v === 'giant') for (let i = 0; i < 3; i++) m.tube([[0, x0 + 4 + i * 6, 0], [-2 - i, x0 - 4 + i * 3, 1], [-4 - i * 2, x0 - 12, 0.5]], 0.45, 5, '#c8c4bc', M.cloth); // vải quấn bay
    if (v === 'zweih') { grip(m, x1 + 1.6, x1 + 14, 1.5, '#3a2a22'); for (const s of [-1, 1]) m.slab([[0, 0], [s * 5, 1], [s * 6, 3.4], [s * 4.4, 2.2], [s * 1.4, 2.6]], 1.2, 0.3, DSTEEL, M.steel, xf(0, x1 + 13, 0)); }
    const pc = bone ? '#c8bca0' : v === 'giant' || v === 'yoru' || v === 'scale' ? '#2a2a30' : '#6c6e72';
    if (v === 'great' || v === 'zweih' || v === 'long' || v === 'flame') m.lathe([[x0 - 3.8, 0.4], [x0 - 3.2, 2.2], [x0 - 1.2, 2.7], [x0 + 0.4, 1.8], [x0 + 1.4, 1.6]], 10, pc, M.steel);
    else if (v === 'arming' || v === 'broad') { m.geo(GX.disc, xf(0, x0 + 0.5, 0, 0, 0, PI / 2, 3.4, 1.8, 3.4), pc, M.steel); m.box(0, x0 - 1.2, 0, 1.6, 1.4, 1.6, tone(pc, -0.2), M.steel); }
    else m.ball(0, x0 + 0.5, 0, 1.9, 2.9, 1.9, pc, M.steel);
    pommelGem(m, S, x0 - 0.4, 1.1);
    const gC = v === 'giant' || v === 'yoru' || v === 'scale' ? '#2c2c32' : bone ? '#c8bca0' : S.r >= 4 ? p.fit : col('#7d8086'), gM = S.r >= 4 ? M.gold : M.steel, x = x1 + 0.2, tg = big ? 2 : 1.5;
    if (v === 'short') { m.tube([[-7.5, x + 3, 0], [-5, x + 0.6, 0], [0, x, 0], [5, x + 0.6, 0], [7.5, x + 3, 0]], 0.85, 6, gC, gM); }
    else if (v === 'great' && guard > 13) { m.tube([[-guard, x + 4, 0], [-guard * 0.5, x + 1.4, 0], [0, x + 0.8, 0], [guard * 0.5, x + 1.4, 0], [guard, x + 4, 0]], 1.1, 6, gC, gM); for (const s of [-1, 1]) m.ball(s * guard, x + 4.6, 0, 1.3, 1.3, 1.3, gC, gM); }
    else { m.box(0, x + tg / 2, 0, guard * 2, tg, tg * 1.5, gC, gM); for (const s of [-1, 1]) m.ball(s * guard, x + tg / 2, 0, tg * 0.8, tg * 0.9, tg, gC, gM); }
    if (v === 'arming' || v === 'long' || v === 'great' || v === 'zweih' || v === 'broad') m.slab([[-W - 1.1, 0], [0, 2.4], [W + 1.1, 0], [0, -0.4]], th * 3, 0.3, gC, gM, xf(0, x + tg * 0.8, 0)); // ecusson
    if (v === 'broad') { m.tube([[guard - 0.4, x + 0.8, 0], [guard + 1.6, x - 1, 0], [7.4, x0 + 2, 0], [1.4, x0 + 1.4, 0]], 0.6, 6, gC, gM); m.tube([[3, x + 0.8, 0], [6.6, x - 2, 0], [6, x0 + 6, 0], [1.4, x0 + 1.4, 0]], 0.42, 5, gC, gM); }
    if (v === 'yoru') m.geo(GX.torL, xf(0, x + 1, 0, 0, 0, 0, 2.6, 2.6, 2.6), '#8a7040', M.gold);
    bx = x + tg;
  }
  // ---- lưỡi ----
  const P = bladeProfile(v === 'serrate' ? 'serrate' : v, L, W, S.curve || 1, v === 'flame' ? 30 : 18), single = S.single;
  const fuller = !single && !glass && !crys && !wood && !bone && v !== 'stiletto' && v !== 'flame' && v !== 'rapier' && W >= 1.6 ? [v === 'zweih' ? 0.12 : 0.03, v === 'long' || v === 'great' || v === 'zweih' ? 0.62 : v === 'leaf' ? 0.5 : 0.7] : null;
  const jp = v === 'jp' || v === 'tanto' || v === 'willow' || v === 'odm';
  m.blade(P, { y0: bx, th, single, ridge: jp ? -0.38 : v === 'sabre' || v === 'scim' ? -0.25 : v === 'kukri' ? -0.15 : v === 'cleaver' || v === 'machete' || v === 'giant' || v === 'scale' ? 0.45 : v === 'dao' || v === 'falchion' || v === 'butterfly' ? 0.25 : 0,
    fuller, flat, edge, spine: jp ? tone(flat, -0.25) : tone(flat, -0.1), fuller: tone(flat, -0.35), hamon: jp ? mixc(edge, '#ffffff', 0.5) : null, mat, emat });
  if (v === 'serrate') for (let i = 1; i < 13; i++) { const u = i / 14, j = Math.round(u * P.n), y = bx + L * u; m.geo(GX.cone4, xf(P.bot[j] - 0.8, y, 0, 0, PI / 4, PI / 2 + 0.25, 1.6, 2.6, th * 0.8), tone(flat, -0.2), M.steel); }
  if (v === 'scale') for (let i = 1; i < 9; i++) for (const s of [-1, 1]) { const y = bx + L * i / 10; m.geo(GX.cone4, xf(P.top[Math.round(i / 10 * P.n)] - 1.4 - (i % 2) * 2, y, s * th * 0.9, s * 0.6, 0, -0.5, 1.3, 3, 0.5), '#3a5070', M.steel); }
  if (v === 'bamboo') for (const u of [0.25, 0.5, 0.75]) { const j = Math.round(u * P.n); m.box((P.top[j] + P.bot[j]) / 2, bx + L * u, 0, (P.top[j] - P.bot[j]) + 0.4, 0.8, th * 2.6, '#7a6a3a', M.wood); }
  if (crys) m.rod([0, bx + 2, 0], [0, bx + L * 0.85, 0], th * 0.5, S.glowC ? col(S.glowC) : '#bfe8ff', glowM(1.4), GX.cyl6);
  if (id === 'gunblade') { m.cyl(-W * 0.8, bx - 2, 0, 1.4, 6, IRON, M.iron, 0, 0, 0, GX.cyl10); m.box(-3.4, bx - 6, 0, 1, 4, 1, IRON, M.iron, 0, 0, 0.5); } // cò súng trong chuôi
  collar(m, S, bx + 0.6, W + 0.6); inlay(m, S, P, bx, th); awRunes(m, S, x0 + 2, x1 - 1, 2.1);
  if (S.r >= 5 || S.aw >= 3) m.rod([P.top[2] + 0.1, bx + P.y[2], 0], [P.top[Math.round(P.n * 0.8)] + 0.1, bx + P.y[Math.round(P.n * 0.8)], 0], 0.22, p.glowC || p.gem, gm(2.2), GX.cyl6);
  return { tip: bx + L, base: bx + L * 0.35, back: -x0, kind: S.kind };
}
function chainsaw(m, S) { // thân máy nhựa sơn, tay cầm vòng, lam cưa, xích
  const L = S.L, c = col(S.c); m.box(-1, -1, 0, 9, 16, 7, c, M.plastic); m.box(-1, 7.5, 0, 7, 3, 6, tone(c, -0.4), M.plastic); m.tube([[-4.5, -7, 0], [-9, -2, 0], [-9, 5, 0], [-4.5, 8, 0]], 0.9, 6, '#2a2a2c', M.rubber);
  m.cyl(2, -2, 3.8, 2.4, 1.4, '#2a2a2c', M.iron, PI / 2, 0, 0, GX.cyl10); m.box(0, 8 + L * 0.47, 0, 7, L * 0.94, 1.2, '#9aa0aa', M.steel); m.geo(GX.disc, xf(0, 8 + L * 0.94, 0, PI / 2, 0, 0, 3.5, 1.2, 3.5), '#9aa0aa', M.steel);
  for (let i = 0; i < 22; i++) { const u = i / 21, y = 9 + u * L * 0.9; for (const s of [-1, 1]) m.box(s * 3.8, y, 0, 1.2, 1.6, 1.6, '#3a3a40', M.iron, 0, 0, s * 0.4); }
  collar(m, S, 9, 4); return { tip: 8 + L, base: 8 + L * 0.4, back: 8, kind: 'blade' };
}
function saberE(m, S) { // kiếm quang tử: chuôi kim loại gia công, lưỡi năng lượng lõi trắng + vỏ màu
  const L = S.L, c = col(S.c); m.cyl(0, -2, 0, 1.9, 16, '#9aa0aa', M.steel, 0, 0, 0, GX.cyl10); for (let i = 0; i < 6; i++) band(m, -8 + i * 2, 0.8, 2.1, '#2a2a30', M.rubber, GX.cyl10); band(m, 6.4, 1.6, 2.4, '#5a5e66', M.steel, GX.cyl10); m.box(2.2, 2, 0, 1, 3, 1.2, '#c8302a', glowM(1)); band(m, -10.4, 1.4, 2.2, '#5a5e66', M.steel, GX.cyl10);
  m.cyl(0, 7 + L / 2, 0, 0.85, L, tone(c, 0.85), M.energy, 0, 0, 0, GX.cyl6); m.cyl(0, 7 + L / 2, 0, 1.7, L + 1, c, glowM(2.2), 0, 0, 0, GX.cyl10); m.ball(0, 7 + L + 0.4, 0, 1.7, 1.7, 1.7, c, glowM(2.2), GX.ballL);
  if (S.twin === false) void 0; return { tip: 7 + L, base: 7 + L * 0.4, back: 11, kind: 'blade' };
}

// ---------------- CÁN DÀI ----------------
const SOCK = (m, y, len, r, c = IRON) => m.lathe([[y - len, r], [y - len * 0.35, r * 1.05], [y, r * 0.78]], 8, c, M.iron);
function shaftOf(S) { const p = S.pal, v = S.shape; if (v === 'gold') return [col('#b8302a'), M.lacq]; if (v === 'sledge') return [woodOf('#a07a4a'), M.wood]; if (v === 'wrench') return [col('#6a6e76'), M.steel]; if (v === 'tetsubo' || v === 'anchor') return [tone(p.c, -0.2), M.iron]; if (v === 'anvil') return [col('#4a3a2a'), M.wood];
  if (v === 'orb' || v === 'rings') return [woodOf(S.c), M.wood]; const l = lumc(p.c); return l < 0.22 ? [tone(p.c, 0.1), M.lacq] : [woodOf(S.c), M.wood]; }
function poleBack(S) { const L = S.L, d = S.d, v = S.shape; let back = d.both ? L * 0.45 : L * 0.25, fwd = L - back; // = wpn.js poleSpec
  switch (v) { case 'spear': case 'harpoon': case 'serpent': case 'trident': case 'fork': case 'lance': back = Math.min(78, Math.max(back, 196 - fwd - 26)); break; case 'pike': back = 86; break;
    case 'naginata': case 'glaive': case 'guandao': case 'bisento': case 'halberd': case 'ji': back = Math.min(80, Math.max(back, 214 - fwd - 44)); break; case 'scythe': case 'triscythe': back = Math.max(back, 150 - fwd); break;
    case 'axe': case 'pick': case 'mace': case 'wrench': back = 8; fwd = L - 8 + 2; break; case 'tomahawk': back = 6; fwd = 40; break; case 'kama': case 'sickle': back = 5; fwd = 36; break; case 'forge': back = 7; fwd = 46; break; case 'mstar': back = 9; fwd = 66; break;
    case 'gada': back = 18; fwd = 64; break; case 'battleaxe': back = 26; fwd = 80; break; case 'daxe': back = 22; fwd = 74; break; case 'hammer': back = 30; fwd = 62; break; case 'sledge': back = 28; fwd = 62; break; case 'tetsubo': back = 30; fwd = 82; break; case 'anvil': back = 28; fwd = 70; break; case 'anchor': back = 30; fwd = 70; break;
    case 'bo': case 'rings': case 'gold': case 'broom': case 'orb': { const tot = v === 'broom' ? 136 : v === 'orb' ? 150 : v === 'gold' ? Math.max(176, L * 1.2) : 172; back = tot * (d.both ? 0.45 : 0.3); fwd = tot - back; if (v === 'broom') { back = tot * 0.3; fwd = tot - back - 24; } break; } }
  return [back, fwd]; }
function headSteel(S) { const p = S.pal; return lumc(p.c) > 0.5 ? p.steel : mixc(STEEL, p.el ? p.steel : STEEL, 0.5); }
function bladeHead(m, S, y0, len, wid, o = {}) { // lưỡi cán dài dùng chung bộ lưỡi vát
  const P = bladeProfile(o.v || 'leaf', len, wid, 1, 14); if (o.prof) o.prof(P); const st = headSteel(S);
  m.blade(P, { y0, th: Math.max(0.5, wid * 0.22) * TSC, single: !!o.single, ridge: o.ridge, fuller: null, flat: st, edge: S.pal.mythic ? mixc(tone(st, 0.55), S.pal.gem, 0.3) : tone(st, 0.55), spine: tone(st, -0.15), mat: M.steel, emat: M.edge });
  inlay(m, S, P, y0, Math.max(0.5, wid * 0.22) * TSC, 0.1, 0.7); return P; }
function buildPole(m, S) {
  const p = S.pal, v = S.shape, [back, fwd] = poleBack(S), r = Math.max(1.5, (S.W || 5) * 0.36) * 1.15, [sc, sm] = shaftOf(S), st = headSteel(S);
  const short = back < 12; let top = fwd, tip = fwd + 20, kind = S.kind;
  const shaft = (y0, y1, rr = r, c = sc, mm = sm) => { m.cyl(0, (y0 + y1) / 2, 0, rr, y1 - y0, c, mm, 0, 0, 0, GX.cyl10); };
  const butt = () => { m.lathe([[-back - 3.2, 0.2], [-back - 2.6, r * 0.9], [-back, r * 1.12], [-back + 3, r * 1.05]], 8, p.iron, M.iron); };
  const grips = () => { if (short) { grip(m, -back + 1, Math.min(fwd - 20, 16), r * 1.05, p.wrap); return; } for (const y of [-back * 0.75, 0]) grip(m, y - 6, y + 6, r * 1.04, p.wrap, { step: 2.6 }); };
  switch (v) {
    case 'spear': case 'pike': case 'harpoon': case 'serpent': case 'lance': {
      shaft(-back, fwd); butt(); grips();
      if (v === 'lance') { SOCK(m, fwd + 4, 10, 2.4); m.lathe([[fwd + 3, 3], [fwd + 14, 2.6], [fwd + 43, 0.05]], 10, st, M.steel, { flat: true }); m.lathe([[-4, 0.4], [-1, 9], [2, 10], [3, 2.4]], 16, p.fit, M.gold); tip = fwd + 43; break; }
      const hl = v === 'pike' ? 20 : v === 'serpent' ? 32 : 28, hw = (v === 'pike' ? 1.9 : 2.6) * WSC; SOCK(m, fwd + 2, 10, 2.1);
      bladeHead(m, S, fwd + 1, hl, hw, { v: v === 'serpent' ? 'flame' : 'leaf', prof: v === 'serpent' ? (P) => { for (let i = 0; i <= P.n; i++) { const u = i / P.n, s = Math.sin(u * PI * 3) * 2.2 * (1 - u * 0.4), w = hw * (1 - u) * 0.8 + 0.3 * (1 - u); P.top[i] = s + w; P.bot[i] = s - w; } } : null });
      if (v === 'spear') for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; m.geo(G.cone5, xf(Math.cos(a) * 2.4, fwd - 9 - (i % 3), Math.sin(a) * 2.4, Math.sin(a) * 0.34 + PI, 0, -Math.cos(a) * 0.34, 1.5, 13 + (i % 3) * 3, 1.5), i % 2 ? mixc('#c8282e', p.acc, p.glowC ? 0.5 : 0) : '#8a1820', M.fur); }
      if (v === 'harpoon') for (const s of [-1, 1]) m.slab([[0, 0], [s * 4.4, -6], [s * 1.2, -1]], 1, 0.25, st, M.steel, xf(0, fwd + 10, 0));
      if (S.id === 'drilllance') for (let i = 0; i < 4; i++) m.geo(GX.torT, xf(0, fwd + 6 + i * 4, 0, PI / 2 + 0.5, 0, 0, 3 - i * 0.5, 3 - i * 0.5, 2), p.fit, M.gold);
      collar(m, S, fwd - 1, r + 0.6); tip = fwd + 1 + hl; break; }
    case 'trident': case 'fork': {
      shaft(-back, fwd); butt(); grips(); const fk = v === 'fork', sp = (fk ? 4.2 : 5.2) * 1.1, pl = fk ? 22 : 20, rr = (fk ? 0.75 : 1.05) * 1.3; SOCK(m, fwd + 2, 9, 2);
      m.tube([[-sp, fwd + 7, 0], [-sp * 0.7, fwd + 2.4, 0], [0, fwd + 1, 0], [sp * 0.7, fwd + 2.4, 0], [sp, fwd + 7, 0]], 1.2, 6, fk ? '#6a6a6c' : st, M.steel);
      m.lathe([[fwd + 5, rr], [fwd + pl + 3, rr * 0.8], [fwd + pl + 7, 0.05]], 6, fk ? '#6a6a6c' : st, M.steel, { flat: true });
      for (const o of [-sp, sp]) { m.push(xf(o, 0, 0)); m.lathe([[fwd + 5, rr], [fwd + pl - 2, rr * 0.8], [fwd + pl + 2, 0.05]], 6, fk ? '#6a6a6c' : st, M.steel, { flat: true }); if (!fk) m.slab([[0, 0], [o > 0 ? -2 : 2, -3.4], [0, -1.4]], 0.8, 0.2, st, M.steel, xf(0, fwd + pl - 2, 0)); m.pop(); }
      collar(m, S, fwd - 1, r + 0.6); tip = fwd + pl + 7; break; }
    case 'naginata': case 'glaive': case 'guandao': case 'bisento': {
      shaft(-back, fwd); butt(); grips(); const big = v === 'guandao' || v === 'bisento', len = v === 'naginata' ? 48 : big ? 50 : 40, wd = (v === 'bisento' ? 7 : big ? 5.6 : 3.2) * WSC;
      if (v === 'naginata') { band(m, fwd - 6, 2.4, r + 0.5, p.iron, M.iron); m.geo(GX.disc, xf(0, fwd - 1, 0, 0, 0, 0, 3.6, 1.2, 3.4), '#2e2b2a', M.iron); band(m, fwd + 0.4, 2, r + 0.3, p.fit); } else SOCK(m, fwd + 3, 11, 2.4);
      bladeHead(m, S, fwd + 1, len, wd, { v: v === 'naginata' ? 'jp' : 'dao', single: true, ridge: v === 'naginata' ? -0.38 : 0.2, prof: (P) => { for (let i = 0; i <= P.n; i++) { const u = i / P.n, c = -(v === 'naginata' ? 6 : 9) * u * u, w = wd * (big ? 0.7 + 0.5 * Math.sin(PI * Math.min(1, u * 1.1)) : 1 - u * 0.2), k = u > 0.85 ? (1 - u) / 0.15 : 1; P.top[i] = c + w * Math.sqrt(k); P.bot[i] = c - wd * 0.55 * k * k; } } });
      if (v === 'guandao') { m.slab([[0, 0], [-5, -3], [-3.6, 1], [-1, 3]], 1.2, 0.3, st, M.steel, xf(-wd * 0.6, fwd + 9, 0)); m.geo(GX.torL, xf(0, fwd + 2, 0, PI / 2, 0, 0, 3, 3, 3), p.fit, M.gold); for (let i = 0; i < 9; i++) m.geo(G.cone5, xf(0.4 * (i - 4), fwd - 2, 0.3 * (i % 3), PI + (i - 4) * 0.08, 0, 0, 1.2, 11, 1.2), i % 2 ? '#c8282e' : '#8a1820', M.fur); }
      collar(m, S, fwd - 2, r + 0.6); tip = fwd + len; break; }
    case 'halberd': {
      shaft(-back, fwd); butt(); grips(); SOCK(m, fwd + 2, 18, 2.1); bladeHead(m, S, fwd + 1, 30, 1.6 * WSC, { v: 'stiletto' });
      m.slab([[-1, 2], [-3, 17], [2, 19.5], [9, 15], [5, 9], [6, 2]], 2.2, 0.5, st, M.steel, xf(0, fwd - 4, 0, 0, 0, -PI / 2), { edge: tone(st, 0.5) });
      m.slab([[0, 0], [-7, -8], [-5.6, -8.6], [3, -1.8]], 1.6, 0.4, st, M.steel, xf(0, fwd - 8, 0, 0, 0, -PI / 2)); collar(m, S, fwd - 6, r + 0.6); tip = fwd + 31; break; }
    case 'ji': {
      shaft(-back, fwd); butt(); grips(); SOCK(m, fwd + 2, 10, 2.1); bladeHead(m, S, fwd + 1, 28, 2.6 * WSC); m.slab([[0, 0], [7, 13], [18, 15], [10, 9], [10, 0]], 1.8, 0.45, st, M.steel, xf(1.8, fwd - 3, 0, 0, 0, -PI / 2 + 0.05), { edge: tone(st, 0.5) });
      for (let i = 0; i < 10; i++) m.geo(G.cone5, xf(Math.cos(i) * 2.2, fwd - 10, Math.sin(i) * 2.2, PI + Math.sin(i) * 0.3, 0, Math.cos(i) * 0.3, 1.4, 13, 1.4), i % 2 ? '#c8282e' : '#8a1820', M.fur); tip = fwd + 29; break; }
    case 'scythe': case 'triscythe': { // lưỡi hái vuông góc cán, mũi cong về người cầm
      shaft(-back, fwd + 2); butt(); grips(); const n2 = v === 'triscythe' ? 3 : 1; band(m, fwd - 3, 5, r + 0.5, p.iron, M.iron);
      for (let k = 0; k < n2; k++) { const s2 = 1 - k * 0.2, BL = 58 * s2; const P = bladeProfile('jp', BL, 4.2 * WSC * s2, 1, 16); for (let i = 0; i <= P.n; i++) { const u = i / P.n, c = 14 * s2 * u * u; P.top[i] += c; P.bot[i] = P.bot[i] * 0.9 + c; }
        m.push(xf(0, fwd - k * 8, 0, 0, 0, PI / 2 + 0.12)); m.push(xf(0, 0, 0, PI, 0, 0)); m.blade(P, { y0: 1, th: 0.9 * TSC, single: true, ridge: -0.3, flat: st, edge: tone(st, 0.55), spine: tone(st, -0.2), mat: M.steel, emat: M.edge }); inlay(m, S, P, 1, 0.9 * TSC, 0.1, 0.6); m.pop(); m.pop(); }
      if (S.both) { m.cyl(0, -back - 4, 0, r * 0.9, 8, p.iron, M.iron); m.geo(GX.cone8, xf(0, -back - 12, 0, PI, 0, 0, r * 1.1, 9, r * 1.1), st, M.steel); }
      tip = fwd + 10; break; }
    case 'sickle': case 'kama': {
      shaft(-back, fwd); grip(m, -back + 1, fwd - 8, r * 1.05, p.wrap); band(m, fwd - 1, 3, r + 0.4, p.iron, M.iron);
      const P = bladeProfile('jp', 22, 2.8 * WSC, 1, 12); for (let i = 0; i <= P.n; i++) { const u = i / P.n, c = 8 * u * u; P.top[i] += c; P.bot[i] += c; }
      m.push(xf(0, fwd + 1, 0, PI, 0, PI / 2 + 0.2)); m.blade(P, { y0: 0, th: 0.8 * TSC, single: true, flat: st, edge: tone(st, 0.55), spine: tone(st, -0.2), mat: M.steel, emat: M.edge }); m.pop(); collar(m, S, fwd - 3, r + 0.5); tip = fwd + 16; break; }
    case 'axe': case 'battleaxe': case 'daxe': case 'tomahawk': case 'pick': {
      shaft(-back, fwd + 4); butt(); grips(); const sm = (v === 'tomahawk' ? 0.62 : v === 'battleaxe' ? 1.25 : v === 'daxe' ? 1.05 : 1) * 1.1, x = fwd;
      m.box(0, x, 0, 6.6 * sm, 7.5 * sm, 4.4, p.iron, M.iron); // mắt rìu
      const bit = (sg) => m.slab([[-3 * sm, 3], [-3 * sm, 10 * sm], [-12 * sm, 16.5 * sm], [-2 * sm, 20.5 * sm], [7 * sm, 17.5 * sm], [3.5 * sm, 9 * sm], [3.5 * sm, 3]].map(([a, b]) => [a, b * sg]), 2.6, 0.9, st, M.steel, xf(0, x, 0, 0, 0, -PI / 2), { edge: tone(st, 0.6), bs: 1 });
      if (v === 'pick') { m.push(xf(0, x, 0, 0, 0, -PI / 2)); m.lathe([[2, 2.4], [14, 1.4], [24, 0.05]], 6, st, M.steel, { flat: true }); m.pop(); m.box(-5, x, 0, 6, 4.6, 4.6, st, M.steel, 0, 0, PI / 2); }
      else { bit(1); if (v === 'daxe') bit(-1); else if (v === 'tomahawk') { m.push(xf(0, x, 0, 0, 0, PI / 2)); m.lathe([[2.4, 1.6], [10, 0.05]], 5, st, M.steel, { flat: true }); m.pop(); } else m.box(-5.4 * sm, x, 0, 3.4 * sm, 6.4 * sm, 4, p.iron, M.iron); }
      if (S.pal.glowC && S.id === 'emberaxe') for (let i = 0; i < 4; i++) m.box(9 + i * 2.6, x + 1 - i, 0, 1.2, 4, 2.7, S.pal.glowC, M.hot, 0, 0, 0.3);
      collar(m, S, x - 5, r + 0.5); tip = x + 4; break; }
    case 'hammer': case 'sledge': case 'forge': {
      shaft(-back, fwd); butt(); grips(); const hh = (v === 'forge' ? 8.5 : v === 'sledge' ? 12 : 15) * 1.1, hw = (v === 'forge' ? 4.6 : v === 'sledge' ? 6 : 7.2) * 1.1, x = fwd + hw * 0.4;
      const hc = mixc(v === 'sledge' ? '#55585e' : '#4c4e54', p.steel, 0.25); m.push(xf(0, x, 0, 0, 0, PI / 2));
      m.cyl(0, 0, 0, hw, hh * 2 - 3, hc, M.iron, 0, 0, 0, G.cyl8); for (const s of [-1, 1]) { m.cyl(0, s * (hh - 1.2), 0, hw * 1.06, 2.2, p.fit, M.gold, 0, 0, 0, G.cyl8); if (v !== 'forge' || s < 0) m.cyl(0, s * (hh + 0.6), 0, hw * 0.92, 1.6, tone(hc, 0.3), M.steel, 0, 0, 0, G.cyl8); }
      if (v === 'forge') m.geo(GX.cone4, xf(0, hh + 3, 0, 0, PI / 4, 0, hw * 1.1, 7, 2.2), tone(hc, 0.2), M.steel); m.pop();
      for (const s of [-1, 1]) m.gem(0, x, s * hw * 0.95, 1.6, S.pal.gem, S.pal.gemM);
      if (S.id === 'thundermaul') for (let i = 0; i < 3; i++) m.rod([-hh + 3 + i * 3, x + 2, hw + 0.2], [-hh + 4 + i * 3, x - 2, hw + 0.2], 0.4, '#f2e14e', glowM(2));
      tip = x + hw; break; }
    case 'wrench': { shaft(-back, fwd); grips(); m.slab([[-5, -3], [2, -8], [12, -8], [13, -6.5], [13, -3.2], [5, -3.2], [5, 3.2], [13, 3.2], [13, 6.5], [12, 8], [2, 8], [-5, 3]], 4, 1, '#7c8088', M.steel, xf(0, fwd + 2, 0, 0, 0, PI / 2)); tip = fwd + 15; kind = 'blunt'; break; }
    case 'anvil': { shaft(-back, fwd); butt(); grips(); m.slab([[-2, -6], [2, -6], [4, -12], [16, -12], [16, 10], [10, 10], [10, 20], [4, 20], [4, 10], [-2, 10]], 9, 1.2, '#3e3f44', M.iron, xf(0, fwd, 0, 0, 0, PI / 2), { edge: '#6a6c72' }); tip = fwd + 17; break; }
    case 'mace': case 'mstar': case 'gada': case 'tetsubo': case 'orb': {
      shaft(-back, fwd); butt(); grips();
      if (v === 'orb') { const gc = S.glowC ? col(S.glowC) : lumc(p.c) > 0.15 ? p.c : col('#7a6ad0'); for (const s of [-1, 1]) m.tube([[0, fwd - 2, 0], [s * 3, fwd + 4, 0], [s * 6, fwd + 11, 0], [s * 3, fwd + 17, 0]], 0.8, 6, p.fit, M.gold); m.ball(0, fwd + 10, 0, 5.4, 5.4, 5.4, gc, glowM(1.6 + p.gk)); m.ball(0, fwd + 10, 0, 3, 3, 3, tone(gc, 0.6), glowM(3)); tip = fwd + 18; break; }
      if (v === 'tetsubo') { m.lathe([[fwd - 46, r * 1.3], [fwd, 4.8], [fwd + 3, 4.2], [fwd + 5, 0.1]], 8, tone(p.c, -0.1), M.iron); for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) { const y = fwd - 42 + i * 5, rr = r * 1.3 + (y - fwd + 46) / 46 * 3.5, a = k / 6 * PI * 2 + i * 0.5; m.geo(GX.cone4, xf(Math.cos(a) * rr, y, Math.sin(a) * rr, Math.sin(a) * PI / 2, 0, -Math.cos(a) * PI / 2, 0.9, 2, 0.9), '#8a8c90', M.steel); } tip = fwd + 5; break; }
      if (v === 'gada') { const cx = fwd + 9, rr = 8.6; band(m, fwd - 1, 3.4, 2.8, '#7c6236', M.bronze); band(m, fwd + 1.6, 1.6, 3.6, tone('#7c6236', -0.15), M.bronze); m.lathe(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * PI; return [cx - Math.cos(a) * rr, Math.sin(a) * rr + 0.01]; }), 12, mixc('#a8823a', p.fit, 0.3), M.bronze); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; m.geo(GX.torT, xf(0, cx, 0, 0, a, 0, rr * 1.02, rr * 1.02, rr * 1.02), '#6a5022', M.bronze); } m.geo(GX.cone8, xf(0, cx + rr + 2, 0, 0, 0, 0, 1.8, 5, 1.8), GOLD, M.gold); tip = cx + rr + 4.6; break; }
      const cx = fwd + 6.5, rr = (v === 'mstar' ? 6.4 : 5.6) * 1.1, sp = v === 'mstar' ? 4.4 : 2.6; band(m, fwd - 1, 3, r + 0.6, p.iron, M.iron);
      if (v === 'mace') { m.ball(0, cx, 0, rr * 0.7, rr * 0.9, rr * 0.7, '#4a4b50', M.iron); for (let k = 0; k < 7; k++) { const a = k / 7 * PI * 2; m.slab([[0, -rr * 0.9], [rr * 0.95, -rr * 0.3], [rr * 0.85, rr * 0.5], [0, rr * 0.95]], 1.1, 0.3, st, M.steel, xf(0, cx, 0, 0, a, 0), { edge: tone(st, 0.4) }); } m.geo(GX.cone8, xf(0, cx + rr + 1, 0, 0, 0, 0, 1.6, 3.4, 1.6), st, M.steel); }
      else { m.ball(0, cx, 0, rr, rr, rr, '#4a4b50', M.iron); const pts = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7], [0.7, 0, 0.7], [-0.7, 0, 0.7], [0.7, 0, -0.7], [-0.7, 0, -0.7], [0.6, -0.6, 0.5], [-0.6, -0.6, -0.5]];
        for (const [a, b, c] of pts) { const d = new T.Vector3(a, b, c).normalize(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d); m.geo(GX.cone4, new T.Matrix4().compose(new T.Vector3(d.x * (rr + sp * 0.4), cx + d.y * (rr + sp * 0.4), d.z * (rr + sp * 0.4)), q, new T.Vector3(1.3, sp * 1.3, 1.3)), st, M.steel); } }
      collar(m, S, fwd - 3, r + 0.6); tip = cx + rr + sp; break; }
    case 'anchor': {
      shaft(-back, fwd, r * 1.2, tone(p.c, -0.2), M.iron); grips(); const ac = mixc('#4a4c52', p.c, 0.3), x = fwd;
      m.rod([-12, x - 40, 0], [12, x - 40, 0], 2, ac, M.iron); // ngáng neo
      m.tube([[0, x + 2, 0], [8, x - 2, 0], [16, x - 10, 0], [20, x - 16, 0]], 2.4, 8, ac, M.iron); m.tube([[0, x + 2, 0], [-8, x - 2, 0], [-16, x - 10, 0], [-20, x - 16, 0]], 2.4, 8, ac, M.iron);
      for (const s of [-1, 1]) m.slab([[0, 0], [s * 7, -2], [s * 2, 6]], 2.4, 0.6, ac, M.iron, xf(s * 19, x - 17, 0)); m.geo(GX.torL, xf(0, x + 6, 0, 0, 0, 0, 3.6, 3.6, 3.6), ac, M.iron); tip = x + 8; break; }
    case 'bo': case 'rings': case 'gold': case 'broom': {
      const ec = v === 'gold' ? col(GOLD) : p.iron; shaft(-back, fwd); for (const y of [-back, fwd]) { band(m, y + (y > 0 ? -4 : 4), 8, r + 0.35, ec, v === 'gold' ? M.gold : M.iron, GX.cyl10); band(m, y + (y > 0 ? -9 : 9), 1.2, r + 0.5, ec, M.gold, GX.cyl10); }
      grip(m, -8, 8, r * 1.04, p.wrap, { step: 2.6 });
      if (v === 'rings') { m.lathe([[fwd - 2, 0.6], [fwd + 2, 6], [fwd + 10, 7], [fwd + 16, 3], [fwd + 18, 0.4]], 10, p.fit, M.gold, { open: true }); for (let i = 0; i < 6; i++) m.geo(GX.tor, xf((i % 2 ? 1 : -1) * 5.4, fwd + 4 + Math.floor(i / 2) * 4, 0, 0, PI / 2, 0, 2.6, 2.6, 2.6), p.fit, M.gold); tip = fwd + 18; }
      else if (v === 'broom') { band(m, fwd + 1, 4, r + 0.8, '#7a5a2a', M.cord); for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; m.geo(GX.cone4, xf(Math.cos(a) * 2.4, fwd + 14, Math.sin(a) * 2.4, -Math.sin(a) * 0.25 + PI, 0, Math.cos(a) * 0.25, 1.4, 26, 1.4), i % 2 ? '#c8a860' : '#a88a48', M.wood); } tip = fwd + 26; }
      else tip = fwd + 2;
      awRunes(m, S, -6, 6, r + 0.8); break; }
    default: shaft(-back, fwd); tip = fwd;
  }
  return { tip, base: tip * 0.5, back, kind };
}

// ---------------- GẬY / CHẢO ----------------
function buildBat(m, S) {
  const v = S.shape, L = S.L, c = col(S.c), p = S.pal;
  switch (v) {
    case 'oar': m.cyl(0, L * 0.35, 0, 1.8, L * 0.85, woodOf(S.c), M.wood, 0, 0, 0, GX.cyl10); m.slab([[-6, 0], [-7.5, 22], [-5, 30], [5, 30], [7.5, 22], [6, 0], [1.8, -8], [-1.8, -8]], 1.8, 0.6, tone(woodOf(S.c), 0.1), M.wood, xf(0, L * 0.72, 0)); break;
    case 'pillar': m.lathe([[-12, 2.6], [-10, 2.6], [4, 3], [8, 7], [10, 7.6], [L - 8, 7.6], [L - 6, 8.6], [L, 8.6], [L, 0.1]], 12, mixc('#9a9a98', c, 0.4), M.stone, { flat: false }); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; m.cyl(Math.cos(a) * 7.7, (L + 10) / 2, Math.sin(a) * 7.7, 0.7, L - 22, '#6a6a68', M.stone, 0, 0, 0, GX.cyl6); } break;
    case 'club': m.lathe([[-12, 2.1], [0, 2.6], [L * 0.5, 4.2], [L * 0.85, 6.4], [L, 5], [L + 2, 0.1]], 10, woodOf(S.c), M.wood); for (let i = 0; i < 7; i++) { const y = L * (0.45 + i * 0.07), a = i * 2.3; m.ball(Math.cos(a) * 4.8, y, Math.sin(a) * 4.8, 1.8, 2.2, 1.8, tone(woodOf(S.c), -0.15), M.wood, GX.ballL); } break;
    case 'pipe': m.cyl(0, L * 0.45, 0, 2.2, L * 1.05, '#8a93a8', M.steel, 0, 0, 0, GX.cyl10); m.cyl(0, L - 1, 0, 2.9, 5, '#6a7080', M.iron, 0, 0, 0, GX.cyl10); m.cyl(0, -10, 0, 2.9, 4, '#6a7080', M.iron, 0, 0, 0, GX.cyl10); m.geo(GX.tor, xf(0, L * 0.3, 0, PI / 2, 0, 0, 2.4, 2.4, 3), '#5a3020', M.rubber); break;
    case 'shovel': m.cyl(0, L * 0.4, 0, 1.8, L * 0.9, woodOf('#8a6440'), M.wood, 0, 0, 0, GX.cyl10); m.geo(GX.tor, xf(0, -12, 0, 0, 0, 0, 3.4, 3.4, 3.4), '#3a3a40', M.iron); m.slab([[-8, 0], [-8.6, 18], [0, 26], [8.6, 18], [8, 0], [2, -4], [-2, -4]], 1.2, 0.4, '#8a93a8', M.steel, xf(0, L * 0.82, 0), { edge: '#c8d0dc' }); break;
    case 'guitar': { m.cyl(0, L * 0.3, 0, 1.6, L * 0.75, '#3a2a1a', M.wood, 0, 0, 0, GX.cyl10); m.box(0, -12, 0, 4, 9, 2, '#2a1a10', M.wood); const g = (y, rx) => m.geo(GX.disc, xf(0, y, 0, PI / 2, 0, 0, rx, 4.4, rx * 1.15), c, M.lacq); g(L * 0.68, 9); g(L * 0.88, 7); m.geo(GX.disc, xf(0, L * 0.72, 2.3, PI / 2, 0, 0, 2.6, 0.4, 2.6), '#1a1210', M.wood); for (let i = 0; i < 6; i++) m.rod([-1.2 + i * 0.5, -6, 1.8], [-1.2 + i * 0.5, L * 0.78, 2.4], 0.1, '#e8e0d0', M.silver, GX.cyl6); break; }
    case 'sign': m.cyl(0, L * 0.4, 0, 1.5, L * 0.9, '#8a93a8', M.steel, 0, 0, 0, GX.cyl10); { const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + PI / 8; pts.push([Math.cos(a) * 13, Math.sin(a) * 13]); } m.slab(pts, 1.2, 0.3, c, M.lacq, xf(0, L * 0.86, 2, 0, 0, 0), { edge: '#f2f2f2' }); m.slab(pts.map(([a, b]) => [a * 0.85, b * 0.85]), 0.4, 0, '#f2f2f2', M.lacq, xf(0, L * 0.86, 2.8)); m.slab(pts.map(([a, b]) => [a * 0.78, b * 0.78]), 0.4, 0, c, M.lacq, xf(0, L * 0.86, 3.1)); } break;
    default: m.lathe([[-12, 0.4], [-11.4, 2.4], [-10, 1.9], [0, 1.7], [L * 0.45, 2.4], [L * 0.8, 4.2], [L - 1, 4.3], [L, 3.2], [L + 0.4, 0.2]], 12, woodOf(S.c), M.wood); grip(m, -10, 4, 1.95, '#2a2a30', { step: 1.6, mat: M.rubber });
  }
  if (S.id === 'bat' || v === 'bat') void 0; collar(m, S, 6, 2.4); awRunes(m, S, -8, 2, 2.6); void p;
  return { tip: L, base: L * 0.4, back: 12, kind: 'blunt' };
}
function buildPan(m, S) { const wok = S.shape === 'wok', r = wok ? 18 : 14.5, pc = mixc('#2c2c30', S.c, 0.25);
  m.cyl(0, 6, 0, 1.9, 32, '#3a2a20', M.wood, 0, 0, 0, GX.cyl10); band(m, 23, 4, 1.8, '#2a2a2c', M.iron); m.cyl(0, 27, 0, 1.4, 6, '#2a2a2c', M.iron);
  m.push(xf(0, 30 + r, 0, PI / 2, 0, 0)); m.lathe([[0, 0.1], [-0.6, r * 0.7], [-2.6, r * 0.96], [-4.4, r], [-4.6, r * 0.92], [-2.2, r * 0.86], [-1, r * 0.6], [-0.9, 0.1]], 18, pc, M.iron, { open: true }); m.pop();
  if (wok) m.geo(GX.tor, xf(0, 30 + r * 2 + 2, -1.6, 0, 0, 0, 3, 3, 3), '#3a2a20', M.wood);
  return { tip: 30 + r * 2, base: 24, back: 10, kind: 'blunt' }; }

// ---------------- ROI / XÍCH / CÔN ----------------
function buildWhip(m, S) { const v = S.shape, c = col(S.c), p = S.pal, L = 74;
  const hd = (m) => {
  // cán cầm
  const hc = v === 'kusari' || v === 'meteor' || v === 'flail' ? woodOf('#6b4f3a') : v === 'chain' ? col('#3a3a40') : tone(c, -0.35);
  if (v === 'kusari') { m.cyl(0, 2, 0, 1.7, 22, hc, M.wood, 0, 0, 0, GX.cyl10); const P = bladeProfile('jp', 18, 2.6 * WSC, 1, 10); for (let i = 0; i <= P.n; i++) { const u = i / P.n; P.top[i] += 7 * u * u; P.bot[i] += 7 * u * u; } m.push(xf(0, 12, 0, PI, 0, PI / 2 + 0.2)); m.blade(P, { y0: 0, th: 0.7, single: true, flat: p.steel, edge: p.edge, spine: p.dark, mat: M.steel, emat: M.edge }); m.pop(); }
  else if (v !== 'yoyo' && v !== 'urumi') { m.lathe([[-9, 0.3], [-8.4, 2.4], [-6, 2], [6, 1.8], [8, 2.3], [9, 1.4]], 10, hc, M.leather); grip(m, -6, 6, 1.9, p.wrap); }
    if (v === 'urumi') { m.cyl(0, 0, 0, 1.8, 14, '#5a4a3a', M.leather, 0, 0, 0, GX.cyl10); m.box(0, 7.5, 0, 9, 1.6, 2.6, p.fit, M.gold); } };
  hd(m);
  // đường roi: cong chữ S buông xuống phía trước
  const pts = [], n = 18, y0 = v === 'kusari' ? -8 : 9; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([-Math.sin(u * PI * 1.2) * 10 * u - u * u * 8, y0 + (v === 'kusari' ? -1 : 1) * u * L * 0.9, Math.sin(u * PI * 2) * 3 * u]); }
  if (v === 'chain' || v === 'kusari' || v === 'meteor' || v === 'flail' || v === 'yoyo') { const ln = v === 'yoyo' ? 0 : 1, cc = v === 'yoyo' ? col('#e8e0d0') : mixc('#8a93a8', c, 0.25);
    if (ln) for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), i % 2 ? PI / 2 : 0)); m.geo(GX.tor, new T.Matrix4().compose(new T.Vector3(...mid), q, new T.Vector3(l * 0.42, l * 0.62, l * 0.42)).multiply(new T.Matrix4().makeRotationX(PI / 2)), cc, M.iron); }
    else m.tube(pts, 0.25, 4, cc, M.cord);
    const e = pts[n]; if (v === 'meteor' || v === 'flail' || v === 'kusari') { const rr = v === 'kusari' ? 2.6 : 5; m.ball(e[0], e[1] + (v === 'kusari' ? -rr : rr) * 0.6, e[2], rr, rr, rr, v === 'kusari' ? '#4a4b50' : mixc('#4a4b50', c, 0.3), M.iron); if (v === 'flail') for (let k = 0; k < 10; k++) { const d = new T.Vector3(Math.cos(k * 2.4), Math.sin(k * 1.7), Math.cos(k * 1.1)).normalize(); m.geo(GX.cone4, new T.Matrix4().compose(new T.Vector3(e[0] + d.x * 5.6, e[1] + 3 + d.y * 5.6, e[2] + d.z * 5.6), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d), new T.Vector3(1, 3, 1)), p.steel, M.steel); } }
    if (v === 'yoyo') { m.geo(GX.disc, xf(e[0], e[1], e[2], PI / 2, 0, 0, 6, 2, 6), c, M.plastic); m.geo(GX.disc, xf(e[0], e[1], e[2] + 2.2, PI / 2, 0, 0, 6, 2, 6), c, M.plastic); m.geo(GX.disc, xf(0, 0, 0, PI / 2, 0, 0, 1.2, 1, 1.2), '#e8e0d0', M.cloth); } }
  else if (v === 'urumi') { for (const o of [-1.4, 0, 1.4]) m.tube(pts.map(([x, y, z], i) => [x + o * (1 - i / n), y, z + o * 0.6]), (u) => 0.9 * (1 - u * 0.6), 3, p.steel, M.steel, { flat: 0.25 }); }
  else { // roi da / roi gai
    m.tube(pts, (u) => 1.5 * (1 - u * 0.8) + 0.2, 6, v === 'thorn' ? mixc(c, '#2a5a2a', 0.3) : tone(c, -0.2), M.leather); if (v === 'thorn') for (let i = 1; i < n; i++) { const a = pts[i]; m.geo(GX.cone4, xf(a[0], a[1], a[2], 0, 0, (i % 2 ? 1 : -1) * 1.2, 0.5, 2.4, 0.5), '#d8e0a0', M.bone); } }
  const hm = new Mk(false); hd(hm); const rope = ropeWhip(S, v, c, p, hm.build());
  const e = pts[n]; if (v === 'kusari') return { tip: 20, base: 6, back: 9, kind: 'whip', flex: pts, auto: 1, rope }; // liềm xích: mũi = mũi liềm (vệt chém), quả nặng ở đầu xích phía dưới
  return { tip: e[1], tipX: e[0], tipZ: e[2] || 0, base: L * 0.3, back: 9, kind: 'whip', flex: pts, rope };
}
function buildChain(m, S) { const v = S.shape, c = woodOf(S.c), L = S.L, p = S.pal, n = v === 'three' ? 3 : v === 'links' ? 0 : 2;
  if (v === 'links') { // xích quấn tay + quả tạ
    for (let i = 0; i < 10; i++) m.geo(GX.tor, xf(Math.sin(i * 0.9) * 3.4, -6 + i * 1.6, Math.cos(i * 0.9) * 3.4, PI / 2 + (i % 2) * 0.6, 0, i * 0.9, 1.4, 1.4, 1.4), '#8a93a8', M.iron);
    for (let i = 0; i < 12; i++) m.geo(GX.tor, xf(0, 10 + i * 2.6, 0, i % 2 ? PI / 2 : 0, 0, 0, 1.3, 1.8, 1.3), '#8a93a8', M.iron); m.ball(0, 44, 0, 4, 4, 4, '#4a4b50', M.iron); return { tip: 48, base: 20, back: 0, kind: 'chain' }; }
  const sl = L * 0.9 * (n === 3 ? 0.75 : 1), rr = Math.max(1.8, (S.W || 6) * 0.34);
  const stick = (y0, y1) => { m.lathe([[y0, rr * 0.8], [y0 + 1, rr], [y1 - 1, rr * 0.92], [y1, rr * 0.7]], 8, c, M.wood); band(m, y0 + 2.4, 1, rr + 0.15, p.fit); band(m, y1 - 2.4, 1, rr + 0.15, p.fit); };
  stick(-sl * 0.35, sl * 0.65); let y = sl * 0.65; const hm = new Mk(false); { const m0 = m; m = hm; stick(-sl * 0.35, sl * 0.65); m = m0; }
  for (let k = 1; k < n; k++) { for (let i = 0; i < 4; i++) m.geo(GX.tor, xf(0, y + 1 + i * 1.6, 0, i % 2 ? PI / 2 : 0, 0, 0, 0.8, 1.2, 0.8), '#8a93a8', M.iron); y += 7; m.push(xf(0, y, 0, 0, 0, 0.35 * k)); stick(0, sl); m.pop(); y += sl * Math.cos(0.35 * k); }
  return { tip: y, base: sl * 0.4, back: sl * 0.35, kind: 'chain', rope: ropeNun(n, sl, rr, c, p, stick, hm.build(), (mm) => { m = mm; }) }; }

// ---- dây động (Rig mô phỏng Verlet): lưới thẳng dọc +y từ điểm nối (px), gán xương theo độ cao từng đỉnh ----
// Y: độ cao các nút (xương j đặt ở nút j, hướng về nút j+1) · rigid: [[y0, y1, j]] đoạn cứng gán trọn một xương (khúc côn, quả nặng)
function skinRope(g, Y, rigid) { const P = g.attributes.position, n = Y.length - 1, N = P.count, si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const y = P.getY(i); let j = 0; while (j < n - 1 && y >= Y[j + 1]) j++; let r = null; for (const R of rigid) if (y >= R[0] - 1e-3 && y <= R[1] + 1e-3) r = R;
    if (r) { si[i * 4] = r[2]; sw[i * 4] = 1; continue; } const f = clamp01((y - Y[j]) / (Y[j + 1] - Y[j]));
    if (f < 0.5 && j > 0) { si[i * 4] = j; sw[i * 4] = 0.5 + f; si[i * 4 + 1] = j - 1; sw[i * 4 + 1] = 0.5 - f; }
    else if (f >= 0.5 && j < n - 1 && y <= Y[n]) { si[i * 4] = j; sw[i * 4] = 1.5 - f; si[i * 4 + 1] = j + 1; sw[i * 4 + 1] = f - 0.5; }
    else { si[i * 4] = j; sw[i * 4] = 1; } }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); return g; }
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
// roi / xích / liềm xích / chuỳ sao băng / chuỳ xích / yo-yo / kiếm mềm: dây dài theo tầm đánh thật, đầu nặng ở cuối
// mass: khối lượng nút cuối (so với một mắt dây) · bend: độ cứng uốn từ gốc → ngọn · drag: cản không khí
function ropeWhip(S, v, c, p, geoH) { const r = new Mk(false), heavy = v === 'meteor' || v === 'flail', chainy = v === 'chain' || v === 'kusari' || heavy,
    Lr = v === 'flail' ? 46 : v === 'urumi' ? 112 : v === 'yoyo' ? 108 : chainy ? 118 : 128, n = v === 'flail' ? 5 : 12, Y = [], pts = [];
  for (let j = 0; j <= n; j++) Y.push(Lr * j / n); for (let i = 0; i <= 36; i++) pts.push([0, Lr * i / 36, 0]);
  const cc = v === 'yoyo' ? col('#e8e0d0') : mixc('#8a93a8', c, 0.25); let head = 1, bend = [0.5, 0.06], rad = 0.6;
  if (chainy) { const ln = Math.max(2.2, Lr / 44); for (let i = 0; i * ln < Lr - 0.5; i++) { const y = (i + 0.5) * ln; r.geo(GX.tor, new T.Matrix4().compose(new T.Vector3(0, y, 0), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), i % 2 ? PI / 2 : 0), new T.Vector3(ln * 0.42, ln * 0.62, ln * 0.42)).multiply(new T.Matrix4().makeRotationX(PI / 2)), cc, M.iron); }
    bend = [0.02, 0.0]; rad = 1.2;
    if (heavy) { const rr = 5; r.ball(0, Lr + rr * 0.8, 0, rr, rr, rr, mixc('#4a4b50', c, 0.3), M.iron); if (v === 'flail') for (let k = 0; k < 10; k++) { const d = new T.Vector3(Math.cos(k * 2.4), Math.sin(k * 1.7), Math.cos(k * 1.1)).normalize(); r.geo(GX.cone4, new T.Matrix4().compose(new T.Vector3(d.x * 5.6, Lr + rr * 0.8 + d.y * 5.6, d.z * 5.6), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d), new T.Vector3(1, 3, 1)), p.steel, M.steel); } head = v === 'flail' ? 5 : 7; rad = 5; }
    else if (v === 'kusari') { const rr = 2.6; r.ball(0, Lr + rr * 0.6, 0, rr, rr * 1.3, rr, '#4a4b50', M.iron); head = 3; rad = 2.6; } else { head = 1.4; } }
  else if (v === 'yoyo') { r.tube(pts, 0.25, 4, cc, M.cord); r.geo(GX.disc, xf(0, Lr + 6, -1.1, PI / 2, 0, 0, 6, 2, 6), c, M.plastic); r.geo(GX.disc, xf(0, Lr + 6, 1.1, PI / 2, 0, 0, 6, 2, 6), c, M.plastic); bend = [0, 0]; head = 3; rad = 6; }
  else if (v === 'urumi') { for (const o of [-1.4, 0, 1.4]) r.tube(pts.map(([x, y, z], i) => [x + o * (1 - i / 36), y, z + o * 0.6]), (u) => 0.9 * (1 - u * 0.6), 3, p.steel, M.steel, { flat: 0.25 }); bend = [0.55, 0.22]; head = 1; rad = 1; }
  else { r.tube(pts, (u) => 1.5 * (1 - u * 0.8) + 0.2, 6, v === 'thorn' ? mixc(c, '#2a5a2a', 0.3) : tone(c, -0.2), M.leather); r.tube([[0, Lr, 0], [0, Lr + 4, 0], [0, Lr + 9, 0]], 0.25, 3, '#e8e0d0', M.cord); // ngọn roi + tua nổ (cracker)
    if (v === 'thorn') for (let i = 1; i < 36; i += 2) r.geo(GX.cone4, xf(0, Lr * i / 36, 0, 0, 0, (i % 4 > 1 ? 1 : -1) * 1.2, 0.5, 2.4, 0.5), '#d8e0a0', M.bone); bend = [0.45, 0.05]; head = 1; rad = 0.5; }
  const geo = skinRope(r.build(), Y, [[Lr + 0.01, 1e4, n - 1]]);
  return { geo, geoH, Y, anchor: v === 'kusari' ? [0, -8, 0] : v === 'yoyo' ? [0, 0, 0] : [0, v === 'urumi' ? 7 : 9, 0], dir: v === 'kusari' ? -1 : 1, head, bend, rad: rad, drag: v === 'urumi' ? 0.06 : chainy ? 0.02 : 0.035, kind: v };
}
// côn nhị khúc / tam khúc: khúc 1 trong tay (lưới tay cầm), xích ngắn, các khúc sau là đoạn cứng giữa hai nút
function ropeNun(n, sl, rr, c, p, stick, geoH, setM) { const r = new Mk(false), Y = [0], rigid = []; let y = 0; const lk = 3.6;
  setM(r); for (let k = 1; k < n; k++) { for (let i = 0; i < 2; i++) { r.geo(GX.tor, xf(0, y + 1 + i * 1.8, 0, i % 2 ? PI / 2 : 0, 0, 0, 0.8, 1.2, 0.8), '#8a93a8', M.iron); y += lk; Y.push(y); }
    stick(y, y + sl); rigid.push([y, y + sl, Y.length - 1]); y += sl; Y.push(y); }
  const geo = skinRope(r.build(), Y, rigid); return { geo, geoH, Y, anchor: [0, sl * 0.65, 0], dir: 1, head: 1, bend: [0, 0], rad: rr, drag: 0.015, kind: 'nun', rigid: rigid.map((R) => R[2]) };
}
// ---------------- QUẠT ----------------
function buildFan(m, S) { const v = S.shape, c = col(S.c), p = S.pal, R = 37, a0 = -1.05, a1 = 1.05, nr = v === 'feather' ? 9 : 13;
  if (v === 'umbrella') { m.cyl(0, 20, 0, 1, 60, '#3a3a40', M.steel, 0, 0, 0, GX.cyl6); m.lathe([[-12, 1.4], [-6, 1.6]], 8, '#5a3a2a', M.wood); m.push(xf(0, 48, 0, 0, 0, 0)); m.lathe([[0, 30], [4, 22], [7.5, 10], [8.6, 0.1]], 16, c, M.silk, { open: true }); m.lathe([[0.15, 30], [4.1, 22], [7.6, 10]], 16, tone(c, -0.3), M.silk, { open: true }); for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2; m.rod([0, 8.6, 0], [Math.cos(a) * 30, 0, Math.sin(a) * 30], 0.25, '#2a2a30', M.steel, GX.cyl6); } m.pop(); return { tip: 57, base: 30, back: 12, kind: 'fan' }; }
  const leaf = v === 'iron' ? mixc('#5a5470', c, 0.5) : v === 'feather' ? col('#f6f2e8') : c, rib = v === 'iron' ? col('#2a2a30') : col('#2a1a14');
  m.cyl(0, 0, 0, 1.4, 3.6, p.fit, M.gold, PI / 2, 0, 0, GX.cyl10); // chốt
  for (let i = 0; i < nr; i++) { const a = a0 + (a1 - a0) * i / (nr - 1), dx = Math.sin(a), dy = Math.cos(a);
    if (v === 'feather') { m.push(xf(dx * R * 0.5, dy * R * 0.5, i * 0.05, 0, 0, -a)); m.lathe([[-R * 0.5, 0.2], [-R * 0.1, 4.2], [R * 0.3, 4], [R * 0.5, 0.2]], 6, i % 2 ? leaf : tone(leaf, -0.1), M.feather, { rz: 0.15 }); m.pop(); m.rod([0, 0, 0], [dx * R * 0.98, dy * R * 0.98, 0], 0.3, '#c8b890', M.bone, GX.cyl6); continue; }
    m.rod([0, 0, 0], [dx * R, dy * R, 0], 0.45, rib, v === 'iron' ? M.iron : M.wood, GX.cyl6); }
  if (v !== 'feather') { // mặt giấy/lụa/sắt gấp nếp: dải tam giác xen kẽ cao thấp
    const k0 = 8, nseg = (nr - 1) * 2; const pts = []; for (let i = 0; i <= nseg; i++) { const a = a0 + (a1 - a0) * i / nseg, z = i % 2 ? 0.9 : -0.2; pts.push([Math.sin(a), Math.cos(a), z]); }
    for (let i = 0; i < nseg; i++) { const A = pts[i], B = pts[i + 1], cc = i % 2 ? leaf : tone(leaf, -0.22); const mm = v === 'iron' ? M.iron : M.paper; const q = [m.V(A[0] * k0, A[1] * k0, A[2], cc, mm), m.V(A[0] * R, A[1] * R, A[2], cc, mm), m.V(B[0] * k0, B[1] * k0, B[2], cc, mm), m.V(B[0] * R, B[1] * R, B[2], cc, mm)], b = m.b, i0 = b.i.length; b.i.push(q[0], q[1], q[2], q[1], q[3], q[2], q[0], q[2], q[1], q[1], q[2], q[3]); b.smooth(q[0], i0); }
    if (v === 'warfan' || v === 'iron') { const ac = p.glowC || (v === 'iron' ? col('#c8a24c') : col('#f2e8d8')); for (let i = 0; i < 12; i++) { const a = a0 + (a1 - a0) * (i + 0.5) / 12; m.ball(Math.sin(a) * R * 0.84, Math.cos(a) * R * 0.84, 1, 0.9, 0.9, 0.5, ac, p.glowC ? gm(1 + p.gk) : M.gold, GX.ballL); } m.ball(0, R * 0.55, 1.1, 4, 4, 0.6, v === 'iron' ? '#c8a24c' : '#c8282e', v === 'iron' ? M.gold : M.cloth, GX.ballL); }
    if (v === 'iron') for (let i = 0; i < nr; i++) { const a = a0 + (a1 - a0) * i / (nr - 1); m.geo(GX.cone4, xf(Math.sin(a) * (R + 1.6), Math.cos(a) * (R + 1.6), 0, 0, 0, -a, 1, 3.6, 0.6), p.steel, M.steel); } }
  m.tube([[0, -1, 0], [0.4, -5, 0], [1.4, -10, 0.4]], 0.5, 5, p.glowC || col('#c8282e'), M.cloth); m.ball(1.6, -11, 0.4, 1.2, 1.6, 1.2, p.glowC || col('#c8282e'), M.cloth, GX.ballL);
  return { tip: R, base: R * 0.4, back: 4, kind: 'fan' }; }

// ---------------- SÚNG ----------------
function buildGun(m, S) {
  const v = S.shape, c = col(S.c), L = S.L, p = S.pal, met = mixc('#2e3036', c, 0.35), dk = tone(met, -0.35), wd = woodOf(lumc(c) > 0.25 && c[0] > c[2] ? S.c : '#7a5434'), gl = p.glowC;
  const barrel = (y0, y1, r, x = 3.6, cc = met, z = 0) => { m.cyl(x, (y0 + y1) / 2, z, r, y1 - y0, cc, M.dsteel, 0, 0, 0, GX.cyl10); m.cyl(x, y1 - 0.2, z, r * 0.55, 0.6, '#08080a', M.rubber, 0, 0, 0, GX.cyl10); };
  const pgrip = (y = 0, cc = '#2a2420', ang = 0.28) => { m.box(-3.2, y - 1, 0, 6.4, 3.6, 2.6, cc, M.plastic, 0, 0, ang); m.box(-1.6, y - 0.4, 0, 3, 3.8, 2.8, cc, M.plastic, 0, 0, ang); m.tube([[1.6, y + 2.4, 0], [-0.4, y + 3.6, 0], [-1.4, y + 2.2, 0]], 0.35, 5, dk, M.dsteel); };
  const stock = (y0, len, cc, mat) => m.slab([[0, 0], [-len, -1.6], [-len, -6.4], [-len + 3, -6.6], [-6, -2.6], [0, -2.6]], 3, 0.8, cc, mat, xf(4.6, y0, 0, 0, 0, -PI / 2, -1, 1, 1)); // báng súng chĩa RA SAU tay cầm (trước đây lật nhầm ra trước, chồng lên nòng)
  let tip = L, two = false, tx = 3.6; // tx: trục nòng (x) – r.tip của Rig là ĐÚNG miệng nòng (đạn/lửa đầu nòng bay ra từ đây)
  switch (v) {
    case 'pistol': case 'derringer': { const l = v === 'derringer' ? 12 : 18; m.box(3.2, l / 2 - 3, 0, 3.6, l + 2, 2.6, met, M.dsteel); barrel(l - 4, l + 0.6, 1.2, 3.4); pgrip(-3, v === 'derringer' ? '#c9a46a' : '#2a2420'); m.box(5.2, l - 1, 0, 0.8, 1, 0.6, dk, M.dsteel); tip = l + 0.6; tx = 3.4; break; }
    case 'revolver': { barrel(2, 21, 1.5, 3.4); m.box(4.6, 11, 0, 0.9, 19, 1.6, met, M.dsteel); m.cyl(3.4, 2, 0, 3.2, 6, met, M.dsteel, 0, 0, 0, G.cyl8); for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; m.cyl(3.4 + Math.cos(a) * 2, 5.1, Math.sin(a) * 2, 0.6, 0.4, '#08080a', M.rubber); } m.box(2.6, -2, 0, 4.4, 4, 2.6, met, M.dsteel); pgrip(-3, wd); m.box(6, -2.6, 0, 1.6, 1.6, 1, dk, M.dsteel, 0, 0, 0.6); tip = 21; tx = 3.4; break; }
    case 'smg': case 'assault': { const l = v === 'assault' ? 34 : 24; m.box(3.6, l * 0.35, 0, 5, l * 0.9, 3, met, M.dsteel); barrel(l * 0.75, l + 2, 1.1, 3.6); pgrip(-2); m.box(-4, 5, 0, 7, 3.2, 2.4, dk, M.dsteel, 0, 0, -0.18); m.box(6.8, l * 0.3, 0, 1.2, 8, 1.2, dk, M.dsteel); stock(-4, v === 'assault' ? 22 : 14, dk, M.dsteel); if (v === 'assault') m.box(1, l * 0.6, 0, 3, 12, 3.6, dk, M.plastic); tip = l + 2; two = true; break; }
    case 'rifle': case 'hunter': case 'pump': case 'double': case 'blunder': {
      const l = L * 0.95, wide = v === 'pump' || v === 'double' || v === 'blunder'; m.box(3.4, 6, 0, 5.4, 18, 3, met, M.dsteel); if (v === 'double') { barrel(8, l, 1.5, 3.2, met, -1.5); barrel(8, l, 1.5, 3.2, met, 1.5); } else if (v === 'blunder') { m.at(3.6, 0, 0); m.lathe([[8, 1.6], [l - 6, 1.8], [l, 3.6]], 10, BRASS, M.gold); m.lathe([[l - 0.3, 2.9], [l - 4, 1.4]], 10, '#08080a', M.rubber, { open: true }); m.pop(); } else barrel(8, l, wide ? 1.7 : 1.15, 3.6);
      m.slab([[0, 0], [-26, -1.4], [-27, -7], [-22, -7.4], [-9, -3.4], [-2, -4.6], [0, -2]], 3.2, 0.9, v === 'rifle' && lumc(c) < 0.3 ? dk : wd, v === 'rifle' && lumc(c) < 0.3 ? M.plastic : M.wood, xf(4.6, -2, 0, 0, 0, -PI / 2, -1, 1, 1));
      m.box(1.6, l * 0.5, 0, 3, l * 0.38, 3.2, v === 'pump' ? tone(wd, -0.2) : wd, M.wood); m.tube([[1.4, 1.2, 0], [-0.6, 2.6, 0], [-1.6, 1.4, 0]], 0.35, 5, dk, M.dsteel);
      if (S.d.scope || v === 'hunter') { m.cyl(7.6, 10, 0, 1.5, 14, '#1a1a1e', M.dsteel, 0, 0, 0, GX.cyl10); for (const y of [3, 17]) m.cyl(7.6, y, 0, 2, 2.4, '#1a1a1e', M.dsteel, 0, 0, 0, GX.cyl10); m.geo(GX.disc, xf(7.6, 18.3, 0, 0, 0, 0, 1.6, 0.2, 1.6), '#5ab8ff', glowM(0.8)); }
      tip = l; tx = v === 'double' ? 3.2 : 3.6; two = true; break; }
    case 'mini': { for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; barrel(10, L, 0.95, 3.6 + Math.cos(a) * 2.6, met, Math.sin(a) * 2.6); } for (const y of [14, L - 4]) m.cyl(3.6, y, 0, 3.8, 1.6, dk, M.dsteel, 0, 0, 0, GX.cyl10); m.box(3.6, 3, 0, 9, 14, 8, dk, M.dsteel); m.cyl(-3, 6, 4.6, 3.6, 8, '#4a5a3a', M.plastic, 0, 0, PI / 2, GX.cyl10); m.tube([[0, -4, 0], [-6, -2, 0], [-7, 6, 0], [-3, 10, 0]], 0.8, 6, '#2a2a2c', M.rubber); pgrip(-3); tip = L; two = true; break; }
    case 'flame': { m.cyl(3.6, 14, 0, 2.4, 26, met, M.dsteel, 0, 0, 0, GX.cyl10); m.lathe([[26, 2.4], [L - 6, 2], [L - 2, 3], [L, 2.6]], 10, dk, M.dsteel); m.cyl(3.6, L - 1, 0, 1.8, 1, '#ff7a3a', M.hot, 0, 0, 0, GX.cyl10); m.cyl(-2.4, 8, 0, 4, 18, '#7a3a2a', M.lacq, 0, 0, 0, GX.cyl10); m.ball(-2.4, 17, 0, 4, 2.2, 4, '#7a3a2a', M.lacq); m.tube([[-2.4, 17.5, 0], [1, 20, 0], [3.6, 22, 0]], 0.7, 5, '#2a2a2c', M.rubber); pgrip(-3); stock(-4, 14, dk, M.dsteel); tip = L; two = true; break; }
    case 'tube': case 'drum': case 'cannon': {
      if (v === 'drum') { m.cyl(3.4, 14, 0, 2.6, 30, met, M.dsteel, 0, 0, 0, GX.cyl10); m.cyl(3.4, 4, 0, 5.6, 7, dk, M.dsteel, 0, 0, PI / 2, GX.cyl10); for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; m.cyl(3.4 + Math.cos(a) * 3.6, 7.6, Math.sin(a) * 3.6, 1, 0.4, '#08080a', M.rubber); } pgrip(-3); stock(-4, 14, dk, M.dsteel); tip = 29; tx = 3.4; }
      else if (v === 'cannon') { m.lathe([[-8, 3.6], [-4, 4.2], [20, 3.4], [L * 0.8, 3.8], [L * 0.8 + 2, 4.6]], 12, '#3a3a44', M.iron); m.cyl(3.6, 6, 0, 1.2, 8, wd, M.wood, PI / 2, 0, 0); m.tube([[-4, -6, 0], [-5, -10, 0.6]], 0.4, 4, '#e8c88a', M.cord); tip = L * 0.8 + 2; tx = 0; }
      else { m.cyl(4, L * 0.4, 0, 4.2, L * 1.1, c, M.plastic, 0, 0, 0, GX.cyl10); m.cyl(4, L * 0.95, 0, 4.8, 3, dk, M.dsteel, 0, 0, 0, GX.cyl10); m.cyl(4, -L * 0.15, 0, 4.8, 3, dk, M.dsteel, 0, 0, 0, GX.cyl10); m.geo(GX.disc, xf(4, L * 0.97 + 1.6, 0, 0, 0, 0, 3.6, 0.3, 3.6), '#08080a', M.rubber); m.box(9, 6, 0, 2.4, 6, 1.6, '#1a1a1e', M.dsteel); pgrip(-3); m.box(-1.6, 14, 0, 6, 3, 2.6, dk, M.plastic); if (S.id === 'firework') for (let i = 0; i < 5; i++) m.box(4 + (i - 2) * 1.6, L * 0.4, 4.4, 0.8, 4, 0.4, i % 2 ? '#f2e14e' : '#5ad8ff', M.cloth); tip = L * 0.97 + 1.75; tx = 4; }
      two = true; break; }
    case 'sci': { // súng khoa học: thân bo tròn, cuộn dây phát sáng
      const g2 = gl || col(S.c); m.lathe([[-4, 1.6], [-2, 3.6], [8, 3.8], [16, 3.2], [L * 0.75, 2.2], [L * 0.8, 2.6], [L * 0.85, 1.4]], 12, mixc('#e8ecf2', c, 0.3), M.plastic, { rz: 0.8 });
      for (let i = 0; i < 4; i++) m.geo(GX.torL, xf(0, 18 + i * 3.4, 0, PI / 2, 0, 0, 3.2, 3.2, 2.6), g2, glowM(1.6)); m.cyl(0, L * 0.8, 0, 1, 6, tone(g2, 0.6), glowM(2.4), 0, 0, 0, GX.cyl6); pgrip(-6, '#2a2a34');
      if (S.id === 'laser' || S.id === 'railg') { m.box(0, L * 0.4, 3, 2, L * 0.5, 1.2, '#1a1a24', M.dsteel); m.rod([0, 10, 3.6], [0, L * 0.7, 3.6], 0.4, g2, glowM(2)); }
      if (S.id === 'tesla') for (let k = 0; k < 3; k++) m.geo(GX.cone4, xf(Math.cos(k * 2.1) * 2.6, L * 0.84, Math.sin(k * 2.1) * 2.6, 0, 0, Math.cos(k * 2.1) * -0.4, 0.6, 5, 0.6), '#c8c8d0', M.steel); tip = L * 0.85; tx = 0; two = (L >= 50); // cụm nòng nằm ở x=0 (sci)
      break; }
    case 'xbow': case 'repeater': {
      m.box(2.8, 10, 0, 3.4, 34, 3, wd, M.wood); m.box(2.8, -9, 0, 3.4, 8, 3, tone(wd, -0.2), M.wood); m.rod([2.8, 20, -15], [2.8, 22, 0], 1, tone(wd, -0.1), M.wood); m.rod([2.8, 22, 0], [2.8, 20, 15], 1, tone(wd, -0.1), M.wood); m.rod([2.8, 20, -15], [2.8, 6, 0], 0.18, '#e8e0d0', M.cord, GX.cyl6); m.rod([2.8, 6, 0], [2.8, 20, 15], 0.18, '#e8e0d0', M.cord, GX.cyl6);
      m.box(4.6, 17.5, 0, 0.6, 21, 0.6, '#3a3a40', M.iron); m.geo(GX.cone4, xf(4.6, 29.2, 0, 0, 0, 0, 0.8, 2.4, 0.8), p.steel, M.steel); for (const sz of [-1, 1]) m.box(4.6, 8.4, sz * 0.7, 0.2, 2.4, 1, '#b8302a', M.feather); pgrip(-2, wd);
      if (v === 'repeater') m.box(7.6, 8, 0, 4, 14, 2.6, tone(wd, -0.25), M.wood); m.geo(GX.torL, xf(2.8, 28.6, 0, PI / 2, 0, 0, 2.4, 2.4, 3), '#3a3a40', M.iron); m.box(4.8, 6, 0, 1.2, 1.6, 2, '#3a3a40', M.iron); m.box(0.6, 3.6, 0, 2.6, 0.6, 0.6, '#3a3a40', M.iron, 0, 0, 0.3); for (const z of [-15, 15]) m.ball(2.8, 20, z, 1.2, 1.2, 1.2, '#3a3a40', M.iron); tip = 30.4; tx = 4.6; two = S.id !== 'wristbow'; break; }
    default: { m.box(3, 8, 0, 4, 20, 2.6, met, M.dsteel); barrel(14, 22, 1.2); pgrip(-3); tip = 22; }
  }
  gunDetail(m, S, v, tip, tx, met, dk, wd);
  if (gl && v !== 'sci') m.rod([5.8, 2, 1.6], [5.8, tip * 0.7, 1.6], 0.3, gl, gm(1.2 + p.gk)); if (S.r >= 3) m.gem(0.6, 2, 1.8, 0.8, p.gem, p.gemM);
  return { tip, tipX: tx, base: tip * 0.5, back: 0, kind: 'gun', two };
}
// chi tiết cơ khí chung cho súng (vòng cò, cò, đầu ruồi/thước ngắm, miệng nòng, khoá nòng, băng đạn, ray, vòng đai nòng, dây đeo…) – vài trăm tam giác, đúng hệ trục nòng (x = trên)
function gunDetail(m, S, v, tip, tx, met, dk, wd) { const bl = '#0b0b0d', hi = tone(met, 0.25);
  if (v === 'flame' || v === 'cannon' || v === 'sci' || v === 'xbow' || v === 'repeater') { if (v === 'flame' || v === 'sci') { m.geo(GX.torL, xf(-1.6, 2.3, 0, 0, 0, 0, 2.1, 2.3, 2.6), dk, M.dsteel); m.box(-1, 2.6, 0, 1.6, 0.5, 0.5, bl, M.dsteel, 0, 0, 0.5); } return; }
  // vòng cò + cò
  m.geo(GX.torL, xf(-1.3, 2.1, 0, 0, 0, 0, 1.45, 1.6, 1.8), dk, M.dsteel); m.box(-0.8, 2.2, 0, 1.5, 0.4, 0.4, bl, M.dsteel, 0, 0, 0.45);
  // miệng nòng: vành tiện + lỗ tối
  const mr = v === 'mini' ? 0 : v === 'double' ? 0 : v === 'tube' ? 4.9 : v === 'drum' ? 2.9 : v === 'blunder' ? 0 : v === 'pistol' || v === 'derringer' ? 1.35 : v === 'revolver' ? 1.65 : 1.35;
  if (mr) { m.cyl(tx, tip - 0.7, 0, mr, 1.4, hi, M.steel, 0, 0, 0, GX.cyl10); m.geo(GX.disc, xf(tx, tip + 0.02, 0, 0, 0, 0, mr * 0.55, 0.06, mr * 0.55), bl, M.rubber); }
  // đầu ruồi + thước ngắm
  if (v !== 'tube' && v !== 'mini' && v !== 'drum') { m.box(tx + 1.6, tip - 2, 0, 1.4, 1, 0.5, dk, M.dsteel); m.box(tx + 2.4, v === 'pistol' || v === 'derringer' || v === 'revolver' ? 1 : 4.5, 0, 1, 1.2, 1.8, dk, M.dsteel); m.box(tx + 2.9, v === 'pistol' || v === 'derringer' || v === 'revolver' ? 1 : 4.5, 0, 0.6, 1.2, 0.5, bl, M.rubber); }
  if (v === 'pistol' || v === 'derringer') { for (let i = 0; i < 5; i++) m.box(4.4, -1.2 + i * 0.9, 0, 0.5, 0.35, 2.7, dk, M.dsteel); m.box(4.2, -2.6, 0, 1.4, 1.4, 1.2, dk, M.dsteel, 0, 0, 0.5); for (const z of [-1.45, 1.45]) m.box(-3.2, -3.8, z, 4.6, 2.6, 0.3, v === 'derringer' ? '#e8d6a8' : tone(wd, -0.2), M.wood, 0, 0, 0.28); m.box(3.2, 4, 1.35, 1.6, 2.2, 0.2, bl, M.rubber); } // khe bấm, búa, ốp báng, cửa thoát vỏ
  if (v === 'revolver') { m.box(4.4, -1.6, 0, 1.6, 1.2, 1, dk, M.dsteel, 0, 0, 0.6); for (const z of [-1.4, 1.4]) m.box(-3.4, -4, z, 4.8, 2.8, 0.3, tone(wd, -0.15), M.wood, 0, 0, 0.28); m.rod([2.2, 12, 0], [2.2, 19.6, 0], 0.5, met, M.dsteel, GX.cyl6); }
  if (v === 'smg' || v === 'assault') { const l = v === 'assault' ? 34 : 24, curved = v === 'assault'; m.box(-4.2, 8.5, 0, 7.5, 3.2, 2.1, dk, M.dsteel, 0, 0, curved ? 0.2 : 0.06); if (curved) m.box(-9, 9.8, 0, 3.4, 3.4, 2.1, dk, M.dsteel, 0, 0, 0.4);
    for (let i = 0; i < Math.round(l * 0.35); i++) m.box(6.3, 2 + i * 1.3, 0, 0.5, 0.6, 2.2, bl, M.dsteel); m.box(5.4, 6, 1.6, 1.4, 3.6, 0.2, bl, M.rubber); m.rod([4.6, 4.5, 1.5], [4.6, 4.5, 3.2], 0.35, hi, M.steel, GX.cyl6); m.cyl(tx, l * 0.75, 0, 1.6, 0.9, dk, M.dsteel, 0, 0, 0, GX.cyl10); }
  if (v === 'rifle' || v === 'hunter' || v === 'pump' || v === 'double') { const l = S.L * 0.95; m.rod([5, 3.6, 1.5], [4.4, 4.4, 3.4], 0.35, hi, M.steel, GX.cyl6); m.ball(4.3, 4.5, 3.6, 0.7, 0.7, 0.7, hi, M.steel); // tay khoá nòng
    for (const y of [l * 0.42, l * 0.72]) m.cyl(2.7, y, 0, 2.3, 1, '#9a8a5a', M.bronze, 0, 0, PI / 2 * 0, GX.cyl10); m.geo(GX.torL, xf(-0.6, l * 0.42, 0, 0, PI / 2, 0, 0.9, 0.9, 0.9), dk, M.dsteel); m.geo(GX.torL, xf(-2, -16, 0, 0, PI / 2, 0, 0.9, 0.9, 0.9), dk, M.dsteel); // đai nòng, khuyên dây đeo
    m.box(0.4, -18, 0, 2, 7, 3.4, tone(wd, -0.25), M.leather); if (v === 'pump') for (let i = 0; i < 6; i++) m.cyl(1.6, l * 0.38 + i * 1.6, 0, 1.95, 0.5, tone(wd, -0.35), M.wood, 0, 0, 0, GX.cyl10); } // đệm má, rãnh tay bơm
  if (v === 'tube') { m.box(-2.6, S.L * 0.3, 0, 5, 2.4, 2.4, '#1a1a1e', M.plastic, 0, 0, 0.3); for (const y of [S.L * 0.15, S.L * 0.62]) m.cyl(4, y, 0, 4.4, 1.6, '#e8c040', M.plastic, 0, 0, 0, GX.cyl10); m.box(8.6, S.L * 0.5, 0, 1.6, 4, 1, '#1a1a1e', M.dsteel); }
  if (v === 'mini') { m.rod([8, 6, -3], [8, 6, 3], 0.5, '#2a2a2c', M.rubber, GX.cyl6); for (const z of [-3, 3]) m.rod([3.6, 6, z], [8, 6, z], 0.45, dk, M.dsteel, GX.cyl6); }
  if (v === 'drum') { m.box(-2.6, 12, 0, 4.4, 2.2, 2.2, '#1a1a1e', M.plastic, 0, 0, 0.3); }
}
// ---------------- CUNG ----------------
function buildBow(m, S) { const v = S.shape, c = col(S.c), L = (S.L || 60) * 1.05, h = L / 2, p = S.pal, wd = woodOf(S.c), gl = p.glowC;
  if (v === 'sling') { m.tube([[0, -2, 0], [3, 8, 0], [5, 14, 0]], 1, 6, wd, M.wood); m.tube([[0, -2, 0], [-3, 8, 0], [-5, 14, 0]], 1, 6, wd, M.wood); m.cyl(0, -7, 0, 1.3, 10, wd, M.wood); m.tube([[5, 14, 0], [2, 8, -1], [0, 4, -1.5], [-2, 8, -1], [-5, 14, 0]], 0.4, 4, '#c97a3a', M.leather); return { tip: 16, base: 8, back: 12, kind: 'bow' }; }
  const lim = []; const n = 12; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, a = Math.abs(u); let y = 0; if (v === 'compound') y = 4 * a - a * a * 2; else if (v === 'long') y = a * a * 6; else y = a * a * 7 - (a > 0.8 ? (a - 0.8) * 14 : 0) * (v === 'spirit' ? 0 : 1); lim.push([u * h, y * (v === 'spirit' ? 1.4 : 1), 0]); }
  const lc = v === 'spirit' ? (gl || c) : v === 'compound' ? col('#3a3a44') : wd; m.tube(lim, (u) => (Math.abs(u - 0.5) < 0.1 ? 1.8 : 1.15 - Math.abs(u - 0.5) * 0.9), 6, lc, v === 'spirit' ? glowM(2) : v === 'compound' ? M.plastic : M.wood, { up: [0, 0, 1], flat: 0.55 });
  m.cyl(0, 0, 0, 1.9, 8, p.wrap, M.leather, 0, 0, PI / 2, GX.cyl10); const e0 = lim[0], e1 = lim[n], str = { a: [e0[0], e0[1], 0], b: [e1[0], e1[1], 0], rest: [0, -4, 0], c: v === 'spirit' ? tone(gl || c, 0.6) : col('#e8e0d0'), glow: v === 'spirit' ? 2.4 : 0 }; // dây cung: Rig dựng dây động (kéo cong về tay), ảnh tĩnh thêm ở weaponGeo
  if (v === 'compound') for (const s of [-1, 1]) { m.geo(GX.disc, xf(s * h, lim[s < 0 ? 0 : n][1], 0, PI / 2, 0, 0, 2.4, 0.8, 2.4), '#9aa0aa', M.steel); m.box(s * 3, 1.5, 0, 2, 6, 1.6, '#9aa0aa', M.steel); }
  for (const sx of [-1, 1]) { const e = lim[sx < 0 ? 0 : n]; m.ball(e[0], e[1], 0, 0.9, 1.4, 0.9, v === 'spirit' ? (gl || c) : col('#e8dcc0'), v === 'spirit' ? glowM(2) : M.horn); m.cyl(sx * 4.6, 0.2, 0, 1.6, 0.6, '#c9a24c', M.gold, 0, 0, PI / 2, GX.cyl10); } // mấu cánh (sừng), đai kim loại hai đầu tay cầm
  m.box(0.6, 1.6, 1.4, 3, 1.2, 0.6, '#3a2a22', M.leather); m.geo(GX.cone4, xf(1.4, 1.6, 1.7, 0, 0, -PI / 2, 0.5, 1.2, 0.5), '#e8dcc0', M.horn); // đế tựa tên
  if (gl && v !== 'spirit') for (const s of [-1, 1]) m.rod([s * 3, 0.6, 1.2], [s * h * 0.8, lim[Math.round(n / 2 + s * n * 0.4)][1] + 0.2, 1.2], 0.22, gl, gm(1.2 + p.gk));
  if (v === 'recurve3' || S.id === 'tribow') void 0; return { tip: 6, base: 0, back: 0, kind: 'bow', str }; }

// ---------------- VŨ KHÍ NÉM ----------------
function buildThrow(m, S) { const v = S.shape, p = S.pal, st = p.steel;
  const star = (pts, r) => { const P = []; for (let i = 0; i < pts * 2; i++) { const a = i / (pts * 2) * PI * 2, rr = i % 2 ? r * 0.32 : r; P.push([Math.cos(a) * rr, Math.sin(a) * rr]); } m.slab(P, 0.9, 0.3, st, M.steel, xf(0, 6, 0), { edge: tone(st, 0.5), holes: [Array.from({ length: 8 }, (_, i) => [Math.cos(-i / 8 * PI * 2) * 1.1, Math.sin(-i / 8 * PI * 2) * 1.1])] }); };
  const kunai = (x, y, z, rz) => { m.push(xf(x, y, z, 0, 0, rz)); m.cyl(0, 0, 0, 0.9, 9, '#2a2420', M.cord); m.geo(GX.tor, xf(0, -6, 0, 0, 0, 0, 1.6, 1.6, 1.6), DSTEEL, M.steel); const P = bladeProfile('leaf', 12, 2.2, 1, 8); m.blade(P, { y0: 4.5, th: 0.5, flat: st, edge: tone(st, 0.5), mat: M.steel, emat: M.edge }); m.pop(); };
  switch (v) {
    case 'star': star(4, 6); m.push(xf(1.4, -1, -1.4, 0.3, 0, 0.4)); star(4, 6); m.pop(); return { tip: 12, base: 4, back: 0, kind: 'throw' };
    case 'star4': star(4, 7.5); return { tip: 13, base: 4, back: 0, kind: 'throw' };
    case 'kunai': case 'dart': kunai(0, 0, 0, 0); if (v === 'kunai') kunai(-1.4, -1, 1.2, 0.25); return { tip: 17, base: 6, back: 6, kind: 'throw' };
    case 'kunai3': kunai(0, 0, 0, 0); m.box(1.6, -2, 0, 2, 5, 0.1, '#f2e8d0', M.paper); m.box(1.6, -2, 0.06, 1.2, 3.6, 0.1, '#c8302a', M.paper); return { tip: 17, base: 6, back: 6, kind: 'throw' };
    case 'blowpipe': m.cyl(0, 10, 0, 1.3, 40, woodOf('#8a6440'), M.wood, 0, 0, 0, GX.cyl10); band(m, -6, 2, 1.6, p.fit); band(m, 28, 2, 1.6, p.fit); return { tip: 30, base: 10, back: 10, kind: 'throw' };
    case 'javelin': m.cyl(0, 10, 0, 1.3, 80, woodOf('#8a6440'), M.wood, 0, 0, 0, GX.cyl10); grip(m, -4, 6, 1.4, p.wrap); bladeHead(m, S, 49, 14, 2); return { tip: 63, base: 30, back: 30, kind: 'throw' };
    case 'boomer': m.tube([[-1, 0, 0], [6, 8, 0], [16, 12, 0]], 1.6, 6, woodOf('#b07a4a'), M.wood, { flat: 0.4 }); m.tube([[-1, 0, 0], [8, -3, 0], [18, -2, 0]], 1.6, 6, woodOf('#b07a4a'), M.wood, { flat: 0.4 }); for (const y of [4, 8]) m.box(4 + y * 0.4, y * 0.6, 0.65, 2, 0.6, 0.1, '#e8c88a', M.paper); return { tip: 16, base: 6, back: 0, kind: 'throw' };
    case 'taxe': m.cyl(0, 6, 0, 1.1, 20, woodOf('#8a5a3a'), M.wood); m.slab([[-1, 0], [-1, 5], [5, 7], [6, -1], [2, -2]], 1.4, 0.4, st, M.steel, xf(1, 15, 0), { edge: tone(st, 0.5) }); return { tip: 18, base: 10, back: 4, kind: 'throw' };
    case 'chakram': { m.geo(GX.torT, xf(0, 9, 0, 0, 0, 0, 9, 9, 9), st, M.steel); m.lathe([[-0.5, 7.4], [0, 9.6], [0.5, 7.4]], 24, tone(st, 0.4), M.edge, { open: true, flat: true }); m.push(xf(0, 9, 0, PI / 2, 0, 0)); m.lathe([[-0.6, 8.2], [0, 10.4], [0.6, 8.2], [0, 7.8]], 24, tone(st, 0.4), M.edge, { open: true }); m.pop(); if (p.glowC) m.geo(GX.torT, xf(0, 9, 0, PI / 2, 0, 0, 7.6, 7.6, 7.6), p.glowC, gm(1.5)); return { tip: 19, base: 4, back: 0, kind: 'throw' }; }
    case 'bomb': m.ball(0, 4, 0, 4.6, 4.6, 4.6, '#26262c', M.iron); m.cyl(0, 9, 0, 1.3, 1.6, '#8a7a5a', M.iron); m.tube([[0, 9.6, 0], [1, 11, 0], [2.4, 12, 0.6]], 0.3, 4, '#c8a86a', M.cord); m.ball(2.6, 12.2, 0.6, 0.7, 0.7, 0.7, '#ffb040', M.hot); return { tip: 9, base: 4, back: 0, kind: 'throw' };
    case 'molotov': m.lathe([[-2, 3.4], [6, 3.6], [8, 1.6], [12, 1.2], [13, 0.9]], 10, '#3a6a3a', M.glass); m.tube([[0, 13, 0], [0.6, 16, 0.6], [2, 17, 0]], 0.5, 4, '#e8e0d0', M.cloth); m.ball(2.2, 17.4, 0, 0.9, 1.4, 0.9, '#ff9040', M.hot); return { tip: 14, base: 4, back: 2, kind: 'throw' };
    case 'bolas': for (const [x, y] of [[0, 0], [6, 10], [-6, 10]]) m.ball(x, y + 6, 0, 2.8, 2.8, 2.8, '#6a5a4a', M.stone); m.tube([[0, 6, 0], [0, 10, 0], [6, 16, 0]], 0.3, 4, '#c8a86a', M.cord); m.tube([[0, 10, 0], [-6, 16, 0]], 0.3, 4, '#c8a86a', M.cord); return { tip: 16, base: 6, back: 0, kind: 'throw' };
    case 'spirit': m.ball(0, 6, 0, 2, 2, 2, p.glowC || '#9fe3ff', glowM(3), GX.ballL); return { tip: 8, base: 4, back: 0, kind: 'throw' };
  }
  return { tip: 10, base: 4, back: 0, kind: 'throw' }; }

// ---------------- VŨ KHÍ TAY (dựng theo khung bàn tay nghỉ: tay buông, +y về khuỷu, nắm tay ở gốc, mặt đấm hướng −y, đốt ngón hướng +x) ----------------
// s = 1 tay phải (z+ là phía ngoài), −1 tay trái
export function buildHandPiece(m, S, s) { const v = S.shape, p = S.pal, c = col(S.c), id = S.id, st = mixc(p.steel, c, 0.35), gl = p.glowC;
  const cuff = (cc, mm, len = 16, r = 5.4) => { m.lathe([[0.5, r * 0.92], [3, r], [len, r * 1.08], [len + 1.4, r * 1.16]], 12, cc, mm); };
  switch (v) {
    case 'fist': { const wc = gl ? mixc('#efe6d6', gl, 0.35) : col('#efe6d6'); for (let i = 0; i < 5; i++) m.geo(GX.torL, xf(0.1, 2 + i * 2.6, 0, PI / 2 + (i % 2 ? 0.25 : -0.25), 0, 0, 4.6 - i * 0.1, 4.6 - i * 0.1, 3.8), wc, gl ? gm(0.5 + p.gk * 0.5) : M.cloth); m.box(0.4, -1.5, 0, 9.4, 3, 7.4, wc, M.cloth); return; }
    case 'gaunt': {
      if (id === 'brassk') { m.box(3.6, -1.6, -s * 0.6, 2.4, 7.6, 2.4, GOLD, M.gold); for (let i = 0; i < 4; i++) m.geo(GX.tor, xf(2.6, -4.6 + i * 2.2, -s * 1.8, 0, PI / 2, 0, 1.4, 1.4, 1.6), GOLD, M.gold); return; }
      if (id === 'onepunchg') { m.ball(0.6, -1.2, 0, 6.4, 7.4, 5.8, '#d8282e', M.leather); cuff('#d8282e', M.leather, 9, 5.6); m.box(0, 9.6, 0, 11, 2, 11, '#f2f2f2', M.cloth); return; }
      cuff(st, M.steel, 15, 5.6); for (let i = 0; i < 3; i++) m.lathe([[4 + i * 4, 6.2], [6 + i * 4, 6.4]], 12, i % 2 ? st : p.fit, i % 2 ? M.steel : M.gold, { open: true });
      m.ball(0.4, -0.8, 0, 5.4, 6, 4.8, st, M.steel); for (let i = 0; i < 4; i++) m.box(3.8, -4.4 + i * 2.2, -s * 0.8, 2.4, 2, 5, tone(st, 0.15), M.steel); // đốt ngón thép
      if (id === 'spikek' || id === 'gaunt') for (let i = 0; i < 4; i++) m.geo(GX.cone4, xf(5.6, -4.4 + i * 2.2, -s * 0.8, 0, 0, -PI / 2, 0.9, id === 'spikek' ? 4 : 2.2, 0.9), p.steel, M.steel);
      if (id === 'stoneg') for (let i = 0; i < 7; i++) m.geo(GX.gem, xf(Math.cos(i) * 5, -2 + i * 2.2, Math.sin(i * 1.7) * 4.4, i, i * 0.5, 0, 2.6, 2.6, 2.6), '#7a6a5a', M.stone);
      if (id === 'pyrog' || id === 'stormknuckle' || gl) for (let i = 0; i < 3; i++) m.box(-s * 0.2, 5 + i * 3, s * 6.1, 2.6, 0.9, 0.5, gl || '#ff7a3a', gm(1.8 + p.gk));
      if (id === 'pilefist') { m.cyl(0, 13, -s * 5.6, 2.4, 18, '#5a5048', M.iron, 0, 0, 0, GX.cyl10); m.cyl(0, 1, -s * 5.6, 1.4, 8, p.steel, M.steel, 0, 0, 0, GX.cyl10); m.geo(GX.cone8, xf(0, -4, -s * 5.6, PI, 0, 0, 2.2, 4, 2.2), p.steel, M.steel); }
      return; }
    case 'tonfa': { const wc = id === 'bracer' ? col('#8a93a8') : woodOf(S.c), mm = id === 'bracer' ? M.steel : M.wood; m.cyl(-4.2, 12, 0, 1.8, 40, wc, mm, 0, 0, 0, GX.cyl10); m.cyl(-1, -1, 0, 1.6, 8, wc, mm, 0, 0, PI / 2, GX.cyl10); m.ball(-4.2, -8, 0, 1.9, 1.9, 1.9, wc, mm, GX.ballL);
      if (id === 'bracer') { cuff('#6a7080', M.steel, 14, 5.4); m.geo(GX.cone4, xf(-4.2, 34, 0, 0, PI / 4, 0, 1.6, 6, 0.8), p.steel, M.steel); } return; }
    case 'claw': { cuff(mixc('#3a2a22', c, 0.15), M.leather, 12, 5.2); m.box(2.6, -1, 0, 4, 8, 7, p.fit, M.gold); const n = id === 'mantis' ? 1 : 3, len = id === 'mantis' ? 26 : id === 'hookc' ? 16 : 18;
      for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 2.4, P = bladeProfile('jp', len, id === 'mantis' ? 2.4 : 1.2, 1, 10); for (let k = 0; k <= P.n; k++) { const u = k / P.n, cv = (id === 'hookc' ? 8 : id === 'eagle' || id === 'tigerc' ? 5 : 3) * u * u; P.top[k] += cv; P.bot[k] += cv; }
        m.push(xf(3.2, -2, z, 0, 0, PI)); m.blade(P, { y0: 0, th: 0.55, single: true, flat: id === 'eagle' ? col(GOLD) : mixc(p.steel, c, 0.3), edge: tone(p.steel, 0.5), spine: p.dark, mat: id === 'eagle' ? M.gold : M.steel, emat: M.edge }); m.pop(); } return; }
    case 'katar': { // khung chữ H + lưỡi tam giác dọc hướng đấm
      for (const zz of [-3.8, 3.8]) m.box(0, 4, zz, 2.6, 16, 0.9, p.fit, M.gold); m.cyl(0, -1, 0, 1, 8, p.fit, M.gold, PI / 2, 0, 0, GX.cyl6); m.cyl(0, 2.4, 0, 1, 8, p.fit, M.gold, PI / 2, 0, 0, GX.cyl6);
      const len = id === 'bagh' ? 7 : id === 'tekko' ? 10 : 26, P = bladeProfile('leaf', len, id === 'bagh' ? 1 : 3.4, 1, 10);
      if (id === 'bagh') for (let i = 0; i < 4; i++) { m.push(xf(2, -4, -4.5 + i * 3, 0, 0, PI)); m.blade(P, { y0: 0, th: 0.4, flat: p.steel, edge: p.edge, mat: M.steel, emat: M.edge }); m.pop(); }
      else { m.push(xf(0, -4, 0, PI / 2, PI, 0)); m.blade(P, { y0: 0, th: 0.8, flat: mixc(p.steel, c, 0.2), edge: p.edge, fuller: [0.05, 0.6], mat: M.steel, emat: M.edge }); m.pop(); } return; }
  }
}

// ---------------- KHIÊN (tay trái). Khung: mặt khiên hướng +z, cao theo y, rộng theo x, tâm ở gốc ----------------
export function buildShield(m, S) { const v = S.shieldV || 'heater', p = S.pal, c = col(S.c), gl = p.glowC, rim = S.r >= 4 ? col(GOLD) : p.fit;
  const boss = (r, cc = p.steel) => { m.ball(0, 0, 1.4, r, r, r * 0.6, cc, M.steel); };
  switch (v) {
    case 'tower': { const P = [[-14, -26], [14, -26], [15, 22], [0, 28], [-15, 22]]; m.slab(P, 3, 1, mixc('#6a6e78', c, 0.5), M.iron, null, { edge: rim }); for (const y of [-14, 0, 14]) m.box(0, y, 1.6, 28, 1.6, 0.6, tone(c, -0.3), M.iron); for (let i = 0; i < 10; i++) m.ball(i % 2 ? 13 : -13, -24 + Math.floor(i / 2) * 11, 1.6, 0.7, 0.7, 0.5, rim, M.gold, GX.ballL); break; }
    case 'buckler': { m.push(xf(0, 0, 0, PI / 2, 0, 0)); m.lathe([[0, 15.6], [0.8, 16.2], [1.8, 14], [2.6, 6], [4.6, 4.4], [5.6, 0.1]], 20, mixc(BRONZE, c, 0.5), M.bronze); m.pop(); m.geo(GX.torL, xf(0, 0, 0.6, 0, 0, 0, 15.6, 15.6, 3), rim, M.gold); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; m.ball(Math.cos(a) * 11, Math.sin(a) * 11, 2.6, 0.8, 0.8, 0.6, rim, M.gold, GX.ballL); } if (S.id === 'discshield') for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2; m.geo(GX.cone4, xf(Math.cos(a) * 16.8, Math.sin(a) * 16.8, 0, 0, 0, a - PI / 2, 1.2, 3, 0.5), p.steel, M.steel); } break; }
    case 'legion': { const P = []; for (let i = 0; i <= 8; i++) { const a = -0.6 + i / 8 * 1.2; P.push([Math.sin(a) * 16, Math.cos(a) * 2 - 2]); } const g = new T.Matrix4(); void g; for (let i = 0; i < 6; i++) { const x0 = -15 + i * 5, x1 = x0 + 5, z0 = -Math.pow(x0 / 16, 2) * 5, z1 = -Math.pow(x1 / 16, 2) * 5; m.box((x0 + x1) / 2, 0, (z0 + z1) / 2, 5.2, 54, 2, c, M.lacq, 0, Math.atan2(z1 - z0, 5), 0); } m.box(0, 26.6, -1.2, 32, 1.6, 2.6, rim, M.gold); m.box(0, -26.6, -1.2, 32, 1.6, 2.6, rim, M.gold); boss(5, rim); for (const s of [-1, 1]) m.slab([[0, 0], [8, 3], [12, 0], [8, -3]], 0.6, 0.2, rim, M.gold, xf(s * 3, s * 12, 1, 0, 0, s > 0 ? 0 : PI)); break; }
    case 'mirror': { m.push(xf(0, 0, 0, PI / 2, 0, 0)); m.lathe([[0, 18], [1.2, 18.6], [2, 17], [2.4, 0.1]], 24, '#d8dde8', M.silver); m.pop(); m.geo(GX.disc, xf(0, 0, 2.5, PI / 2, 0, 0, 15, 0.3, 15), '#eef4ff', [1, 0.04, gl ? 0.35 : 0.1]); m.geo(GX.torL, xf(0, 0, 1.2, 0, 0, 0, 17.6, 17.6, 3), rim, M.gold); if (gl) m.geo(GX.torT, xf(0, 0, 2.8, 0, 0, 0, 12, 12, 2), gl, gm(1.8 + p.gk)); m.slab([[0, 6], [3, 0], [0, -6], [-3, 0]], 0.6, 0.1, gl || rim, gl ? gm(1.6) : M.gold, xf(0, 0, 2.8)); break; }
    case 'spiked': { m.push(xf(0, 0, 0, PI / 2, 0, 0)); m.lathe([[0, 16.4], [1, 17], [2.2, 14], [3.2, 0.1]], 20, mixc('#5a4040', c, 0.5), M.iron); m.pop(); m.geo(GX.torL, xf(0, 0, 0.8, 0, 0, 0, 16.6, 16.6, 3), p.iron, M.iron); m.geo(GX.cone8, xf(0, 0, 6, PI / 2, 0, 0, 2.6, 7, 2.6), p.steel, M.steel); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; m.geo(GX.cone4, xf(Math.cos(a) * 11, Math.sin(a) * 11, 3.6, PI / 2, 0, 0, 1.2, 4, 1.2), p.steel, M.steel); } break; }
    case 'axeshield': { const P = [[-13, -18], [13, -18], [14, 14], [0, 24], [-14, 14]]; m.slab(P, 2.6, 0.8, mixc('#8a6a3a', c, 0.5), M.wood, null, { edge: rim }); m.slab([[0, 0], [10, -6], [14, 2], [10, 10], [0, 6]], 1.2, 0.4, p.steel, M.steel, xf(13, 2, 0), { edge: tone(p.steel, 0.5) }); boss(4); break; }
    default: { // heater: khiên tam giác cong, viền, phù hiệu
      const P = [[-15, 16], [15, 16], [14.6, 2], [11, -10], [0, -22], [-11, -10], [-14.6, 2]]; m.slab(P, 2.8, 0.9, c, M.lacq, null, { edge: rim }); m.slab(P.map(([a, b]) => [a * 0.82, b * 0.82 + 0.6]), 0.6, 0.15, tone(c, -0.25), M.lacq, xf(0, 0, 1.4));
      m.slab([[-2, 9], [2, 9], [2, 2], [8, 2], [8, -2], [2, -2], [2, -14], [-2, -14], [-2, -2], [-8, -2], [-8, 2], [-2, 2]], 0.6, 0.15, gl || rim, gl ? gm(1 + p.gk) : M.gold, xf(0, 0, 1.9));
    }
  }
  // dây đeo / tay nắm phía sau
  m.box(0, 4, -2.2, 3, 7, 1.4, '#3a2a20', M.leather); m.box(0, -6, -2.2, 3, 5, 1.4, '#3a2a20', M.leather);
}

// ---------------- tổng hợp + bộ nhớ đệm ----------------
const CACHE = new Map(); let TRI = 0;
const EMPTY = (() => { const g = new T.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['aMat', 3]]) g.setAttribute(k, new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0].slice(0, 9), n)); g.setIndex([0, 0, 0]); return g; })();
// phần tay trái: ma trận đưa khung vũ khí vào khung xương bàn tay trái (nghỉ: +y về khuỷu, +x hướng gập, z sang phải)
const OFF_BLADE = new T.Matrix4().makeRotationZ(-PI / 2), OFF_GUN = new T.Matrix4().makeRotationX(PI), OFF_SHIELD = new T.Matrix4().compose(new T.Vector3(0, 11, -7.2), new T.Quaternion().setFromEuler(new T.Euler(0, PI, 0)), new T.Vector3(1, 1, 1));
export function weaponGeo(w, opts = {}) {
  const S = weaponSpec(w, opts), key = specKey(S) + (opts.lod ? '|l' : ''); let R = CACHE.get(key); if (R) return R;
  S.pal = palette(S); const m = new Mk(false); let info;
  if (S.hands) info = { tip: 4, base: 0, back: 0, kind: S.mainKind };
  else switch (S.mainKind) {
    case 'blade': case 'pierce': info = S.t === 'pole' ? buildPole(m, S) : buildBlade(m, S); break;
    case 'pole': case 'blunt': info = S.t === 'bat' ? buildBat(m, S) : S.t === 'pan' ? buildPan(m, S) : buildPole(m, S); break;
    case 'whip': info = buildWhip(m, S); break; case 'chain': info = buildChain(m, S); break; case 'fan': info = buildFan(m, S); break;
    case 'gun': info = buildGun(m, S); break; case 'bow': info = buildBow(m, S); break; case 'throw': info = buildThrow(m, S); break;
    default: info = { tip: 4, base: 0, back: 0, kind: 'fist' };
  }
  let geo = m.tris ? m.build() : EMPTY, geoN = null;
  if (info.str) { const t = info.str; geoN = geo; m.rod(t.a, t.rest, 0.16, t.c, t.glow ? glowM(t.glow) : M.cord, GX.cyl6); m.rod(t.rest, t.b, 0.16, t.c, t.glow ? glowM(t.glow) : M.cord, GX.cyl6); geo = m.build(); } // geoN: cung không dây (Rig tự vẽ dây động)
  // mũi thật: lưỡi cong (katana, đao, liềm), rìu, quạt… → điểm xa nhất theo trục +y của lưới (r.tip của Rig = mũi lưỡi thật cho vệt chém)
  if (geo !== EMPTY && info.tipX == null && (/^(blade|pierce|pole|blunt|fan|throw|chain)$/.test(info.kind || S.mainKind) && !info.flex || info.auto)) { const P = geo.attributes.position.array; let my = -1e9; for (let i = 1; i < P.length; i += 3) if (P[i] > my) my = P[i]; let sx = 0, sz = 0, n = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > my - 1) { sx += P[i]; sz += P[i + 2]; n++; } if (n && my > info.tip * 0.6) { info.tip = my; info.tipX = sx / n; info.tipZ = sz / n; } }
  // tay trái
  let off = null;
  if (S.shield) { const o = new Mk(false); buildShield(o, S); off = { geo: o.build(), mat4: OFF_SHIELD, tris: o.tris, kind: 'shield' }; }
  else if (S.twin && !S.hands) { off = { geo, mat4: S.mainKind === 'gun' ? OFF_GUN : OFF_BLADE, tris: m.tris, kind: S.mainKind }; }
  if (S.hands) { const o = new Mk(false); buildHandPiece(o, S, -1); const r = new Mk(false); buildHandPiece(r, S, 1); off = { geo: o.build(), mat4: new T.Matrix4(), tris: o.tris, kind: S.mainKind, hand: true, right: { geo: r.build(), tris: r.tris } }; }
  const g = S.g; R = { geo, geoN, str: info.str || null, tip: info.tip, tipX: info.tipX || 0, tipZ: info.tipZ || 0, base: info.base, off2: S.two || info.two ? (S.mainKind === 'gun' ? g.off2 || 20 : g.off2) : 0, back: info.back ?? g.back, kind: S.kind === 'shield' ? 'shield' : info.kind, twoHand: !!(S.two || info.two), tris: m.tris + (off ? off.tris : 0), len: info.tip,
    hands: S.hands, off, glow: S.pal.gk, glowC: S.pal.glowC, spec: { id: S.wid, shape: S.shape, kind: S.mainKind, el: S.el, r: S.r, aw: S.aw }, flex: info.flex || null, rope: info.rope || null };
  if (CACHE.size > 600) for (const k of CACHE.keys()) { CACHE.delete(k); if (CACHE.size < 500) break; } // chỉ quên khoá (lưới đang dùng vẫn sống; Rig tự dispose)
  CACHE.set(key, R); TRI += R.tris; return R;
}
// mũi tên đặt trên dây (Rig): gốc = khấc tên ở dây, +y về mũi; dài L px. Một lưới cho mọi cung (màu lông theo hệ)
const ARROWS = new Map();
export function arrowGeo(L = 66, glowC = null) { const k = L + '|' + (glowC ? glowC.join(',') : ''); let g = ARROWS.get(k); if (g) return g; const m = new Mk(false), fl = glowC || col('#b8302a');
  m.cyl(0, L / 2, 0, 0.42, L, '#a8865a', M.wood, 0, 0, 0, GX.cyl6); m.cyl(0, 0.6, 0, 0.55, 1.4, '#2a2420', M.horn, 0, 0, 0, GX.cyl6); // thân tre + khấc
  m.geo(GX.cone4, xf(0, L + 2.4, 0, 0, PI / 4, 0, 1.25, 5, 0.5), '#8a8e96', M.steel); m.cyl(0, L - 0.4, 0, 0.6, 1.2, '#3a3a40', M.iron, 0, 0, 0, GX.cyl6); // mũi thép dẹt + đai
  for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; m.slab([[0, 0], [1.6, 1.4], [1.9, 8], [0, 9.5]], 0.12, 0.05, i ? '#e8dcc0' : fl, glowC ? glowM(1.4) : M.feather, xf(Math.cos(a) * 0.4, 2.4, Math.sin(a) * 0.4, 0, -a, 0, 1, 1, 1)); } // ba lông đuôi
  g = m.build(); ARROWS.set(k, g); return g; }
export function weaponCacheStats() { return { n: CACHE.size, tris: TRI }; }
export { EMPTY };
