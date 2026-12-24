// Chiến Hồn 3D – mặc giáp cho Rig: đủ 6 ô (mũ, giáp thân, găng, giày, áo choàng, bùa) theo kiểu hình look.t của data.js ARMORS
// (band, conical, mask, hood, horns, crown, kabuto, halo, helm, cowl, wrap, oni · gi, vest, coat, fur, plate, mail, cloak, regalia, leather ·
// wrap, bracer, glove, gauntlet, talon · sandal, boot · shawl, raincape, scarf, cloak, mantle, cape, sash, banner, wings · bùa),
// màu c / c2 / trim / chất liệu mat / phát sáng glow của bộ, hiệu ứng bộ đủ 5 món, ánh thần thoại; thêm vũ khí tay trái (khiên, song đao,
// song súng) và vũ khí đeo tay (găng, móng, katar, tonfa). Tất cả dựng trong tư thế nghỉ của body.js, gắn trọng số vào CÙNG bộ xương của Rig
// → một SkinnedMesh duy nhất (một lượt vẽ, hai lượt ở phong cách Thủy mặc), áo choàng/vạt áo bám theo dây vải Verlet sẵn có.
import * as T from '../../vendor/three.min.js';
import { ARMOR, ASET } from '../../../data.js';
import { Mk, M, GX, G, xf, col, mixc, tone, glowM, append } from './kit.js';
import { weaponGeo } from './weapon.js';
import { RAR_C } from './spec.js';
import { buildBody } from '../body.js';

const PI = Math.PI, B = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, uaR: 5, faR: 6, haR: 7, uaL: 8, faL: 9, haL: 10, thR: 11, shR: 12, ftR: 13, thL: 14, shL: 15, ftL: 16 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// thân (body.js T0): [y, tâm x, bán kính x, bán kính z]
const T0 = [[79, 0, 10.4, 13.4], [86, -0.4, 10.6, 13.4], [93, -0.2, 9.4, 12], [99, 0, 8.9, 11.4], [106, 0.4, 9.8, 12.8], [113, 0.8, 11, 14.8], [120, 1, 11.8, 16.2], [127, 0.3, 11, 16.6], [132, -0.6, 8.8, 14.6], [135.5, -1, 6.6, 9.4], [138, -1, 5.2, 6]];
const ARM = [[137.5, 3.4], [135.6, 5.8], [131, 7.1], [124, 6.7], [115, 5.7], [107, 5.9], [102, 6.2], [97, 6.4], [94.6, 5.2], [86, 4.2], [77, 3.4]];
const LEG = [[90, 4.6], [84, 6.2], [76, 7.2], [68, 7.7], [60, 7.4], [50, 6.7], [44, 6.5], [38, 6.7], [31, 6.6], [27, 5.6], [24, 6.1], [14, 4.8], [8, 4.6]];
const lerpT = (A, y, k) => { let i = 0; while (i < A.length - 2 && (k ? A[i + 1][0] > y : A[i + 1][0] < y)) i++; const a = A[i], c = A[i + 1], u = clamp((y - a[0]) / (c[0] - a[0]), 0, 1); return a.map((v, j) => v + (c[j] - v) * u); };
const MATK = { cloth: M.cloth, bamboo: [0, 0.7, 0], leather: M.leather, fur: M.fur, iron: M.iron, bronze: M.bronze, silk: M.silk, lacquer: M.lacq, voidsteel: [0.9, 0.32, 0], gold: M.gold, starsilver: [0.95, 0.22, 0] };
const METAL = new Set(['iron', 'bronze', 'voidsteel', 'gold', 'starsilver']);

class Dresser {
  constructor(rig) { const K = rig.K || { bk: 1, sw: 17 }; this.bk = K.bk; this.sw = K.sw; this.cls = rig.cls || 'kiem'; this.aw = this.cls === 'bua' ? 1.42 : this.cls === 'thuong' ? 1.08 : 1; this.lw = this.cls === 'bua' ? 1.22 : 1.02; this.m = new Mk(true); this.b = this.m.b;
    const ch = (rig.S && rig.S.chains) || []; this.skirt = ch.filter((c) => c.kind === 'skirt'); this.scarf = ch.filter((c) => c.kind === 'scarf'); this.sash = ch.filter((c) => c.kind === 'sash'); }
  // ---- bề mặt thân ----
  at(y) { const [, cx, rx, rz] = lerpT(T0, y); return [cx * this.bk, rx * this.bk, rz * this.bk]; }
  tw(y) { const h = (a, c, i, j) => { const u = clamp((y - a) / (c - a), 0, 1); return [[i, 1 - u], [j, u]]; }; return y < 98 ? h(84, 98, 0, 1) : y < 114 ? h(98, 114, 1, 2) : y < 136 ? [[2, 1]] : h(136, 141, 2, 3); }
  ring(y, off, c, m, o = {}) { const [cx, rx, rz] = this.at(y); return { y, x: cx + (o.dx || 0), rx: rx + off * (o.kx ?? 1), rz: rz + off, e: o.e || 2.3, c, m, w: o.w || this.tw(y), f: o.f, dy: o.dy }; }
  shell(rows, seg = 22, o = {}) { this.b.loft(rows, seg, o); }
  // ---- tay: s = 1 phải, −1 trái ----
  armW(s, y) { const ua = s > 0 ? B.uaR : B.uaL; if (y < 78) return [[ua + 2, 1]]; const u = clamp((109 - y) / 12, 0, 1); return [[ua, 1 - u], [ua + 1, u]]; }
  armR(s, y, off, c, m, k = 1) { const r = lerpT(ARM, y, 1)[1] * this.aw * k + off, z = s * this.sw + (y > 125 ? -s * (y - 125) * 0.12 : 0); return { y, z, rx: r, rz: r, e: 2.1, c, m, w: this.armW(s, y) }; }
  // ---- chân ----
  legW(s, y) { const th = s > 0 ? B.thR : B.thL; if (y < 7) return [[th + 2, 1]]; const u = clamp((52 - y) / 14, 0, 1); return [[th, 1 - u], [th + 1, u]]; }
  legR(s, y, off, c, m, k = 1) { const r = lerpT(LEG, y, 1)[1] * this.lw * k + off; return { y, z: s * 8, rx: r, rz: r * 0.96, e: 2.1, c, m, w: this.legW(s, y) }; }
  // ---- trọng số vạt áo theo dây vải quanh hông (góc a quanh trục thân, u 0..1 dọc dây) ----
  skirtW(a, u, top = 0.12) { const S = this.skirt, n = S.length; if (!n) return [[0, 1]]; const f = ((a / (PI * 2)) % 1 + 1) % 1 * n, i = Math.floor(f) % n, j = (i + 1) % n, k = f - Math.floor(f), nn = S[i].n, q = clamp(u, 0, 1) * nn - 0.5, n0 = clamp(Math.floor(q), 0, nn - 1), n1 = Math.min(nn - 1, n0 + 1), h = clamp(q - n0, 0, 1), t = Math.max(0, 1 - u / top);
    if (t > 0) return [[0, t], [S[i].b0 + n0, (1 - k) * (1 - t)], [S[j].b0 + n0, k * (1 - t)]];
    return [[S[i].b0 + n0, (1 - k) * (1 - h)], [S[j].b0 + n0, k * (1 - h)], [S[i].b0 + n1, (1 - k) * h], [S[j].b0 + n1, k * h]]; }
  skirtLen() { return this.skirt.length ? this.skirt[0].n * this.skirt[0].len : 40; }
}

// bảng màu một món: c chính, c2 phụ, trim viền, chất liệu, phát sáng
function palOf(L, it, D) { const set = L.set ? ASET[L.set] : null, n = set ? D.counts[L.set] || 0 : 0, full = n >= 5, myth = !!(L.myth || (set && set.myth) || (it && it.r >= 5));
  const glowC = L.glow ? col(L.glow) : null, gk = (glowC ? (full ? 1.6 : myth ? 1.1 : 0.55) : 0) + (it ? (it.glow || 0) * 0.8 + (it.aw || 0) * 0.3 : 0);
  return { c: col(L.c || '#8a6a5a'), c2: col(L.c2 || '#2a2620'), trim: col(L.trim || '#8a7a5a'), mat: MATK[L.mat] || M.cloth, metal: METAL.has(L.mat), mk: L.mat || 'cloth', glowC, gk, gm: glowC && gk > 0.2 ? glowM(gk) : null, full, myth, set: L.set, rar: it && it.r != null ? col(RAR_C[it.r]) : null, r: it ? it.r || 0 : 0 }; }
const trimM = (p) => (p.gm && (p.full || p.myth) ? p.gm : p.metal || p.mk === 'lacquer' ? M.gold : M.cloth);
const trimC = (p) => (p.gm && (p.full || p.myth) ? mixc(p.trim, p.glowC, 0.6) : p.trim);

// ================= MŨ =================
function head(D, L, p) { const m = D.m, hw = [[B.head, 1]]; m.weight(hw); const t = L.t, c = p.c, mt = p.mat, tr = trimC(p), tm = trimM(p);
  const cap = (y0, y1, x, rx, rz, cc, mm, o = {}) => { const R = []; const n = 7; for (let i = 0; i <= n; i++) { const u = i / n, a = u * PI / 2, y = y0 + (y1 - y0) * Math.sin(a), k = Math.cos(a); R.push({ y, x, rx: rx * Math.max(0.05, k), rz: rz * Math.max(0.05, k), e: 2.2, c: cc, m: mm, w: hw, f: o.f }); } D.shell(R, 22, { open: 'bottom' }); D.shell(R.map((r) => ({ ...r, rx: r.rx - 0.6, rz: r.rz - 0.6, c: tone(cc, -0.5) })), 22, { open: 'bottom', flip: true }); };
  const ringH = (y, h, x, rx, rz, cc, mm) => D.shell([{ y: y - h / 2, x, rx, rz, e: 2.2, c: cc, m: mm, w: hw }, { y: y + h / 2, x, rx, rz, e: 2.2, c: cc, m: mm, w: hw }], 22, { open: true });
  const band = (y, h, off, cc, mm) => { ringH(y, h, -0.4, 10.9 + off, 9.9 + off, cc, mm); D.shell([{ y: y + h / 2, x: -0.4, rx: 10.9 + off, rz: 9.9 + off, e: 2.2, c: cc, m: mm, w: hw }, { y: y + h / 2, x: -0.4, rx: 10.2, rz: 9.2, e: 2.2, c: cc, m: mm, w: hw }], 22, { open: true }); };
  switch (t) {
    case 'band': { band(158.5, 3.4, 0.4, c, M.cloth); for (const s of [-1, 1]) m.tube([[-10.6, 158.6, s * 1.4], [-14, 154, s * 3.6], [-17, 146, s * 5], [-19, 139, s * 5.4]], (u) => 1.1 - u * 0.4, 5, c, M.cloth, { flat: 0.35 }); m.ball(-10.9, 158.5, 0, 1.8, 1.8, 1.8, tone(c, -0.15), M.cloth, GX.ballL); if (p.rar && p.r >= 2) m.gem(10.6, 158.6, 0, 1.2, p.rar); break; }
    case 'conical': { const R = []; for (let i = 0; i <= 8; i++) { const u = i / 8; R.push({ y: 160 + u * 15, x: -0.5, rx: 24 * (1 - u) + 0.6, rz: 24 * (1 - u) + 0.6, e: 2, c: i % 2 ? c : tone(c, -0.18), m: [0, 0.8, 0], w: hw }); } D.shell(R, 26, { open: true }); D.shell(R.map((r) => ({ ...r, y: r.y - 0.8, c: tone(c, -0.45) })), 26, { open: true, flip: true }); band(160, 2, 0.2, tone(c, -0.35), M.cord); m.tube([[6, 160, -8.6], [9.6, 148, -5], [10.4, 142, 0], [9.6, 148, 5], [6, 160, 8.6]], 0.3, 4, '#4a3a2a', M.cord); break; }
    case 'mask': { cap(155, 172, -0.6, 11.2, 10.2, c, M.cloth); D.shell([{ y: 139.5, x: 3.4, rx: 7.2, rz: 7.4, e: 2.2, c, m: M.cloth, w: hw }, { y: 146, x: 3.2, rx: 9.6, rz: 8.6, e: 2.2, c, m: M.cloth, w: hw }, { y: 151.2, x: 2.2, rx: 10.4, rz: 9.2, e: 2.2, c, m: M.cloth, w: hw }], 20, { open: true }); band(155.6, 1.6, 0.3, p.c2, M.cloth); for (const s of [-1, 1]) m.tube([[-10.8, 156, s * 1.4], [-15, 151, s * 2.6], [-19, 143, s * 3]], (u) => 1 - u * 0.4, 5, p.c2, M.cloth, { flat: 0.35 }); break; }
    case 'hood': case 'cowl': { const fur = t === 'hood'; cap(150, 174, -4.6, 12.6, 12.4, c, fur ? M.fur : M.cloth); D.shell([{ y: 132, x: -6, rx: 13, rz: 15, e: 2.3, c, m: fur ? M.fur : M.cloth, w: [[B.chest, 1]] }, { y: 141, x: -5, rx: 12.4, rz: 13.2, e: 2.3, c, m: fur ? M.fur : M.cloth, w: [[B.neck, 1]] }, { y: 150, x: -4.6, rx: 12.6, rz: 12.4, e: 2.2, c, m: fur ? M.fur : M.cloth, w: hw }], 22, { open: true });
      if (fur) for (let i = 0; i < 22; i++) { const a = -PI * 0.8 + i / 21 * PI * 1.6, y = 150 + Math.cos(a) * 12.4, z = Math.sin(a) * 12, x = 6.4 - (1 - Math.cos(a)) * 1.4; m.weight(y < 141 ? [[B.neck, 1]] : hw); m.geo(G.cone5, xf(x, y, z, a, 0, -PI / 2 + 0.25, 2, 4.4 + (i % 3), 2), i % 2 ? tone(c, 0.1) : tone(c, -0.12), M.fur); } break; }
    case 'horns': case 'helm': case 'oni': {
      const iron = p.metal ? c : mixc('#6a6e78', c, 0.5); cap(157, 174, -0.8, 12, 11, iron, p.metal ? p.mat : M.iron); band(157.6, 2.8, 0.8, tr, tm); m.box(9.4, 165, 0, 4, 12, 2.4, tone(iron, 0.15), M.iron); // gờ giữa trán
      for (const s of [-1, 1]) D.shell([{ y: 158, x: -3, rx: 11.6, rz: 11, e: 2.2, c: iron, m: M.iron, w: hw, f: (a) => (Math.cos(a) > 0.5 ? 0.88 : 1) }, { y: 147, x: -3.6, rx: 12.6, rz: 12.6, e: 2.2, c: tone(iron, -0.2), m: M.iron, w: hw, f: (a) => (Math.cos(a) > 0.5 ? 0.8 : 1) }], 20, { open: true }), void s;
      if (t !== 'helm') for (const s of [-1, 1]) { const big = t === 'oni' ? 0.7 : 1, hc = L.c && t === 'horns' && (L.set === 'dragon' || L.c === '#d8a830') ? col('#fff0c8') : col('#e8dcc0'); m.tube([[0, 167, s * 9], [2, 173, s * 15 * big], [6, 181 * (big < 1 ? 0.97 : 1), s * 19 * big], [12, 186, s * 18 * big]], (u) => 2.8 * (1 - u * 0.85), 7, (u) => mixc(hc, '#3a2a20', 1 - u), M.horn); }
      if (t === 'oni') { m.slab([[-9, -6], [9, -6], [10, 4], [5, 9], [-5, 9], [-10, 4]], 2, 0.6, '#b8202a', M.lacq, xf(11, 149, 0, 0, PI / 2, 0), { edge: '#2a1a14' }); for (const s of [-1, 1]) m.geo(GX.cone4, xf(12.4, 144, s * 3, 0, 0, PI, 1, 3.4, 1), '#f2f0e8', M.bone); }
      if (p.gm) for (const s of [-1, 1]) m.gem(9.6, 162, s * 4.8, 1, p.glowC, p.gm); break; }
    case 'crown': {
      const jade = L.c === '#f6a6c5' || L.set === 'blossom'; ringH(161, 3, -0.4, 11, 10, c, jade ? M.gold : p.mat || M.gold); for (let i = 0; i < (jade ? 7 : 9); i++) { const a = -PI * 0.55 + i / (jade ? 6 : 8) * PI * 1.1, x = Math.cos(a) * 11 - 0.4, z = Math.sin(a) * 10;
        if (jade) m.geo(GX.ballL, xf(x, 164.4, z, 0, 0, 0, 1.6, 1.6, 1.6), i % 2 ? col('#fff0f6') : c, M.silk); else m.geo(GX.cone4, xf(x, 165.4 + (i === 4 ? 2.6 : 0), z, 0, -a, 0, 1.3, 5.6 + (i === 4 ? 4 : 0), 0.9), c, M.gold); }
      m.slab([[-3, 0], [0, 5], [3, 0], [0, -2]], 1.2, 0.3, c, M.gold, xf(10.8, 162, 0, 0, PI / 2, 0)); m.gem(11.6, 163, 0, 1.4, p.glowC || p.rar || col('#5ad8ff'), p.gm || M.gem);
      if (L.set === 'storm') for (const s of [-1, 1]) m.slab([[0, 0], [3, 4], [1.2, 4], [4, 9], [-0.6, 3.4], [1, 3.4]], 0.8, 0.2, p.glowC || c, p.gm || M.gold, xf(2, 162, s * 10.4, 0, s * 1.3, 0));
      if (jade) for (const s of [-1, 1]) m.tube([[-6, 162, s * 8], [-9, 150, s * 9], [-10, 138, s * 9]], 0.3, 4, '#fff0f6', M.silk); break; }
    case 'kabuto': {
      cap(157, 175, -0.8, 12.6, 11.6, c, M.lacq); for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2; m.tube(Array.from({ length: 6 }, (_, i) => { const u = i / 5, aa = u * PI / 2; return [-0.8 + Math.cos(a) * 12.7 * Math.cos(aa), 157 + 18 * Math.sin(aa), Math.sin(a) * 11.7 * Math.cos(aa)]; }), 0.3, 4, tr, M.gold, { cap: false }); }
      band(157.4, 2, 1.2, tr, M.gold); for (let i = 0; i < 4; i++) D.shell([{ y: 156 - i * 3.6, x: -4 - i, rx: 12 + i * 1.6, rz: 13 + i * 2, e: 2.2, c: i % 2 ? tone(c, -0.25) : c, m: M.lacq, w: hw, f: (a) => (Math.cos(a) > 0.45 ? 0.75 : 1) }, { y: 152.6 - i * 3.6, x: -4.6 - i, rx: 13 + i * 1.6, rz: 14.2 + i * 2, e: 2.2, c: tr, m: M.gold, w: hw, f: (a) => (Math.cos(a) > 0.45 ? 0.75 : 1) }], 18, { open: true });
      for (const s of [-1, 1]) { m.tube([[10.6, 162, s * 1.4], [13, 168, s * 5], [13.6, 178, s * 9], [12, 186, s * 11]], (u) => 1.3 - u * 0.8, 5, tr, M.gold, { flat: 0.4 }); m.slab([[0, 0], [5, 1], [6, 5], [1, 4]], 1, 0.3, c, M.lacq, xf(4, 155, s * 12.4, 0, s * 0.9, 0), { edge: tr }); }
      m.ball(11.6, 161, 0, 2, 2, 1.2, tr, M.gold); break; }
    case 'halo': { band(159, 1.4, 0.2, c, p.mat); m.gem(10.8, 159.5, 0, 1.1, p.glowC || c, p.gm || M.gem); const gc = p.glowC || c; m.geo(GX.torT, xf(-6, 182, 0, PI / 2 - 0.35, 0, 0, 10, 10, 10), gc, glowM(2.2 + p.gk)); m.geo(GX.torT, xf(-6, 182, 0, PI / 2 - 0.35, 0, 0, 7.6, 7.6, 6), tone(gc, 0.4), glowM(1.6 + p.gk));
      for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; m.geo(GX.cone4, xf(-6 + Math.cos(a) * 11.6 * Math.cos(0.35), 182 + Math.sin(0.35) * Math.cos(a) * 11.6 * 0, Math.sin(a) * 11.6, 0, -a, PI / 2, 0.7, 3, 0.4), gc, glowM(2)); } break; }
    case 'wrap': { cap(158, 176, -0.8, 12.2, 11.2, c, M.cloth); for (let i = 0; i < 4; i++) ringH(158 + i * 3.3, 3, -0.8, 12.4 - i * 0.6, 11.4 - i * 0.6, i % 2 ? tone(c, -0.12) : c, M.cloth); m.tube([[-11, 160, 0], [-15, 155, 1], [-18, 146, 1.6]], (u) => 2 - u, 5, c, M.cloth, { flat: 0.4 }); break; }
  }
}

// ================= GIÁP THÂN =================
function body(D, L, p) { const m = D.m, t = L.t, c = p.c, c2 = p.c2, tr = trimC(p), tm = trimM(p), mt = p.mat;
  const torso = (y0, y1, off, cf, mm, step = 4, o = {}) => { const R = []; for (let y = y0; y <= y1 + 0.01; y += step) R.push(D.ring(Math.min(y, y1), off + (o.offY ? o.offY(y) : 0), typeof cf === 'function' ? (a) => cf(a, y) : cf, mm)); D.shell(R, 22, { open: o.open ?? true }); };
  const collar = (h = 4, cc = tr, mm = tm, off = 1.8) => D.shell([D.ring(133.5, off, cc, mm), D.ring(136.5, off - 0.2, cc, mm), D.ring(139, off - 1.2, cc, mm, { w: [[B.neck, 1]] })], 18, { open: true });
  const belt = (y, h, cc, mm, off = 2.6, knot) => { D.shell([D.ring(y - h / 2, off - 0.6, cc, mm), D.ring(y - h / 2 + 0.6, off, cc, mm), D.ring(y + h / 2 - 0.6, off, cc, mm), D.ring(y + h / 2, off - 0.6, cc, mm)], 22, { open: true }); if (knot) { const [cx, rx] = D.at(y); m.weight([[B.pelvis, 1]]); m.ball(cx + rx + off + 0.6, y, 2.6, 2.4, 2.8, 2.2, knot, M.cloth, GX.ballL); for (const s of [-1, 1]) m.tube([[cx + rx + off + 0.6, y - 1, 2.6 + s], [cx + rx + off + 1.6, y - 8, 3.4 + s * 2], [cx + rx + off + 1, y - 16, 3.6 + s * 2.4]], (u) => 1.2 - u * 0.4, 5, knot, M.cloth, { flat: 0.4 }); } };
  const sleeves = (y1, cc, mm, off = 1.4, flare = 0) => { for (const s of [1, -1]) { const R = []; for (const y of [137.5, 135.6, 131, 124, 115, 107, 102, 97].filter((v) => v >= y1)) R.push(D.armR(s, y, off + (y < 110 ? flare * (110 - y) / 12 : 0), cc, mm)); if (R.length > 1) D.shell(R, 14, { open: true }); } };
  const lapels = (cc) => (a, y) => { const fr = Math.cos(a), sd = Math.sin(a); const k = (y - 98) / 38; return fr > 0.55 && Math.abs(sd - (k - 0.5) * 0.9) < 0.22 ? cc : null; };
  const pauld = (cc, mm, big = 1, spikes = 0) => { for (const s of [1, -1]) { const ua = s > 0 ? B.uaR : B.uaL; m.weight([[ua, 1]]); for (let i = 0; i < 3; i++) { const R = [], z = s * D.sw; for (let k = 0; k <= 4; k++) { const u = k / 4, a = u * PI / 2; R.push({ y: 128 - i * 4.4 + Math.sin(a) * 8 * big, x: 0, z: z + s * 1.4, rx: (9.4 + i * 0.8) * big * Math.cos(a) * D.aw + 0.3, rz: (9.6 + i) * big * Math.cos(a) * D.aw + 0.3, e: 2.2, c: k === 0 ? tr : i % 2 ? tone(cc, -0.15) : cc, m: k === 0 ? tm : mm, w: [[ua, 1]] }); } D.shell(R, 16, { open: 'bottom' }); }
      if (spikes) for (let k = 0; k < spikes; k++) m.geo(GX.cone4, xf((k - (spikes - 1) / 2) * 4, 136 * big + 2, s * (D.sw + 4), 0, 0, s * 0.4, 1.4, 7, 1.4), tr, tm); } };
  const tassets = (len, cc, mm, n = 6, rows = 3) => { for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * PI * 2; if (Math.cos(a) < -0.7) continue; for (let r = 0; r < rows; r++) { const u0 = r / rows, u1 = (r + 1) / rows, y0 = 92 - len * u0, y1 = 92 - len * u1, [cx, rx, rz] = D.at(92); const pts = [];
        for (const [u, y] of [[u0, y0], [u1, y1]]) for (const da of [-0.32, 0.32]) { const aa = a + da, R2 = 1 + u * 0.32; pts.push([cx + Math.cos(aa) * (rx + 3.4 + r * 0.6) * R2, y, Math.sin(aa) * (rz + 3.4 + r * 0.6) * R2, aa, u]); }
        const b = D.b, v0 = b.count, i0 = b.i.length, cc2 = r === rows - 1 ? tr : r % 2 ? tone(cc, -0.2) : cc, mm2 = r === rows - 1 ? tm : mm; for (const q of pts) { const w = D.skirtW(q[3], q[4] * len / D.skirtLen()); b.vert(q[0], q[1], q[2], cc2, mm2, w); } b.i.push(v0, v0 + 2, v0 + 1, v0 + 1, v0 + 2, v0 + 3); b.smooth(v0, i0);
        // mặt sau
        const v1 = b.count; for (const q of pts) b.vert(q[0] * 0.97, q[1], q[2] * 0.97, tone(cc2, -0.4), mm2, D.skirtW(q[3], q[4] * len / D.skirtLen())); b.i.push(v1, v1 + 1, v1 + 2, v1 + 1, v1 + 3, v1 + 2); b.smooth(v1, i0 + 6); } } };
  const skirtC = (len, cc, mm, off = 3, o = {}) => { const rows = 6, out = []; for (let i = 0; i <= rows; i++) { const u = i / rows, y = 93 - len * u, [cx, rx, rz] = D.at(93), sp = 1 + u * (o.flare ?? 0.4); out.push({ y, x: cx, rx: (rx + off) * sp, rz: (rz + off) * sp, e: 2.2, c: o.cf ? (a) => o.cf(a, u) : cc, m: mm, w: (a) => D.skirtW(a, u * len / D.skirtLen()), f: o.f }); } D.shell(out, 28, { open: true }); D.shell(out.map((r) => ({ ...r, rx: r.rx - 0.5, rz: r.rz - 0.5, c: tone(cc, -0.45) })), 28, { open: true, flip: true }); };
  m.weight([[B.chest, 1]]);
  switch (t) {
    case 'gi': torso(96, 136, 1.4, (a, y) => lapels(tone(c2, 0))(a, y) || (Math.cos(a) > 0.55 && Math.abs(Math.sin(a) - ((y - 98) / 38 - 0.5) * 0.9) < 0.32 ? tone(c, -0.2) : c), M.cloth); sleeves(108, c, M.cloth, 1.6, 2.4); belt(95, 5, c2, M.cloth, 2.8, c2); skirtC(Math.min(30, D.skirtLen() * 0.7), c, M.cloth, 2.6, { flare: 0.3 }); break;
    case 'vest': torso(94, 134, 1.8, (a, y) => (Math.abs(Math.sin(a * 9)) < 0.18 ? tone(c, -0.3) : (Math.round(y) % 8 < 1 ? tr : c)), MATK.bamboo); for (let k = 0; k < 18; k++) { const a = k / 18 * PI * 2; const [cx, rx, rz] = D.at(115); m.weight(D.tw(115)); m.box(cx + Math.cos(a) * (rx + 2.4), 114, Math.sin(a) * (rz + 2.4), 1.2, 38, 2.6, k % 2 ? c : tone(c, -0.12), MATK.bamboo, 0, -a, 0); } belt(95, 4, c2, M.cord, 3.2); collar(3, tr, M.cord, 1.6); break;
    case 'coat': torso(94, 136, 1.6, (a, y) => (Math.cos(a) > 0.9 && y < 132 ? tone(c, -0.3) : c), M.leather); sleeves(84, c, M.leather, 1.4, 1); collar(5, tone(c, -0.1), M.leather, 2.6); D.shell([D.ring(136, 2.6, c2, M.leather), D.ring(141, 3.4, c2, M.leather, { w: [[B.neck, 1]] })], 18, { open: true }); belt(96, 4, c2, M.leather, 2.6); skirtC(D.skirtLen() * 1.05, c, M.leather, 3, { flare: 0.45, cf: (a, u) => (Math.cos(a) > 0.92 ? tone(c, -0.35) : u > 0.9 ? tr : c) }); for (let i = 0; i < 5; i++) { m.weight(D.tw(124 - i * 6)); const [cx, rx] = D.at(124 - i * 6); m.ball(cx + rx + 2, 124 - i * 6, 0.6, 0.8, 0.8, 0.6, tr, M.gold, GX.ballL); } break;
    case 'fur': torso(94, 134, 2, c, M.leather); for (let i = 0; i < 30; i++) { const a = i / 30 * PI * 2, [cx, rx, rz] = D.at(131); m.weight([[B.chest, 1]]); m.geo(G.cone5, xf(cx + Math.cos(a) * (rx + 2), 129, Math.sin(a) * (rz + 2.6), Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9, 4.6, 12 + (i % 3) * 3, 4.6), i % 2 ? c : tone(c, -0.14), M.fur); } belt(95, 5, c2, M.leather, 2.6); sleeves(115, tone(c, -0.05), M.fur, 2, 0); break;
    case 'plate': case 'regalia': case 'mail': {
      const reg = t === 'regalia', mail = t === 'mail', lam = L.mat === 'lacquer', base = reg ? mixc(c, '#24212c', 0.2) : c;
      if (lam) { for (let i = 0; i < 8; i++) torso(98 + i * 4.6, 98 + i * 4.6 + 4.6, 2.4 + (i % 2) * 0.3, i % 2 ? base : tone(base, -0.2), M.lacq, 2.3); for (let i = 0; i < 8; i++) torso(98 + i * 4.6 + 4.2, 98 + i * 4.6 + 4.6, 2.9, tr, M.gold, 0.4); }
      else if (mail) torso(94, 134, 1.8, (a, y) => ((Math.round(a * 14) + Math.round(y / 1.6)) % 2 ? tone(c, 0.12) : tone(c, -0.12)), M.iron, 2);
      else { torso(98, 134, 2.6, (a, y) => (Math.cos(a) > 0.97 && y < 130 ? tone(base, 0.25) : y > 131 ? tr : base), reg ? mt : METAL.has(L.mat) ? mt : M.iron, 3, { offY: (y) => (y > 112 && y < 128 ? 0.8 : 0) }); }
      pauld(reg ? base : mixc(base, '#8a8e98', mail ? 0.6 : 0.1), reg ? mt : M.iron, reg ? 1.2 : 1, reg ? 3 : 0); collar(4, tr, tm, 2.4); belt(96, 4.4, reg ? tr : c2, reg ? tm : M.leather, 3);
      tassets(reg ? 30 : 22, base, METAL.has(L.mat) ? mt : lam ? M.lacq : M.iron, reg ? 7 : 6, 3);
      if (reg || p.gm) { m.weight([[B.chest, 1]]); const [cx, rx] = D.at(121); m.slab([[-5, 0], [0, 6], [5, 0], [0, -6]], 1.2, 0.4, tr, tm, xf(cx + rx + 3, 121, 0, 0, PI / 2, 0)); m.gem(cx + rx + 3.8, 121, 0, 2, p.glowC || p.rar || col('#c8203a'), p.gm || M.gem); }
      if (p.gm && (p.full || p.myth)) { m.weight([[B.chest, 1]]); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const y = 104 + i * 6, [cx, rx, rz] = D.at(y), a = s * (0.55 + i * 0.06); m.box(cx + Math.cos(a) * (rx + 3.2), y, Math.sin(a) * (rz + 3.2), 0.7, 4.6, 0.6, p.glowC, p.gm, 0, -a, s * 0.4); } }
      if (L.set === 'magma') { m.weight([[B.chest, 1]]); for (let i = 0; i < 9; i++) { const y = 102 + i * 3.4, a = Math.sin(i * 2.3) * 1.2, [cx, rx, rz] = D.at(y); m.box(cx + Math.cos(a) * (rx + 3.3), y, Math.sin(a) * (rz + 3.3), 0.5, 2.6, 0.5, '#ff7a3a', glowM(2.4), 0, -a, i * 0.7); } }
      break; }
    case 'cloak': { torso(94, 136, 1.8, (a, y) => (Math.cos(a) > 0.86 ? c2 : c), M.silk); sleeves(88, c, M.silk, 1.6, 4); collar(4, tr, M.gold, 2.2); belt(96, 5, c2, M.silk, 2.6, tr); skirtC(D.skirtLen() * 1.12, c, M.silk, 2.8, { flare: 0.6, cf: (a, u) => (u > 0.88 ? tr : Math.cos(a) > 0.9 ? c2 : c) });
      if (L.set === 'blossom') { for (let i = 0; i < 10; i++) { const y = 104 + (i * 7.3) % 30, a = (i * 1.9) % (PI * 2), [cx, rx, rz] = D.at(y); m.weight(D.tw(y)); for (let k = 0; k < 5; k++) m.geo(GX.ballL, xf(cx + Math.cos(a) * (rx + 2.4), y + Math.sin(k * 1.256) * 1.2, Math.sin(a) * (rz + 2.4) + Math.cos(k * 1.256) * 1.2, 0, 0, 0, 0.9, 0.9, 0.5), '#fff0f6', M.silk); } } break; }
    case 'leather': torso(96, 134, 1.4, (a) => (Math.abs(Math.sin(a * 4)) < 0.1 ? tone(c, -0.3) : c), M.leather); belt(96, 4, tone(c, -0.3), M.leather, 2.4); for (const s of [-1, 1]) m.tube([[6, 134, s * 9], [11, 118, 0], [8, 98, -s * 10]], 0.9, 5, tone(c, -0.3), M.leather); break;
  }
}

// ================= GĂNG =================
function hands(D, L, p) { const m = D.m, t = L.t, c = p.c, tr = trimC(p), tm = trimM(p), mt = p.metal ? p.mat : t === 'gauntlet' || t === 'talon' ? M.iron : M.leather;
  for (const s of [1, -1]) { const ha = s > 0 ? B.haR : B.haL, z = s * D.sw, hs = D.cls === 'bua' ? 1.28 : 1;
    const cuff = (y0, y1, off, cc, mm, flare = 0) => { const R = []; for (let y = y1; y >= y0 - 0.01; y -= 3) R.push(D.armR(s, y, off + (y > y1 - 3 ? flare : 0), cc, mm)); D.shell(R, 14, { open: true }); };
    if (t === 'wrap') { cuff(77, 92, 1, c, M.cloth); for (let i = 0; i < 4; i++) { m.weight([[ha, 1]]); m.geo(GX.torL, xf(0.2, 68.5 + i * 2.3, z, PI / 2 + (i % 2 ? 0.3 : -0.3), 0, 0, 4.6 * hs, 4.2 * hs, 4.6), i % 2 ? c : tone(c, -0.1), M.cloth); } continue; }
    if (t === 'bracer') { cuff(78, 95, 1.6, c, mt === M.leather && L.mat === 'bamboo' ? MATK.bamboo : p.metal || L.mat === 'lacquer' ? p.mat : M.leather, 1); for (const y of [81, 87, 93]) { const R = [D.armR(s, y - 0.8, 2.3, tr, tm), D.armR(s, y + 0.8, 2.3, tr, tm)]; D.shell(R, 14, { open: true }); } continue; }
    // găng che bàn tay
    m.weight([[ha, 1]]); m.ball(0.4, 71.2, z, 5 * hs, 5.9 * hs, 4.3 * hs, c, mt); for (let i = 0; i < 4; i++) m.ball(3.1 * hs * (1 - i * 0.08) - 1.2, 71.4 - (i - 1.5) * 2 * hs, z - s * 2.2 * hs, 3.1 * hs, 1.6 * hs, 2.2 * hs, t === 'glove' ? tone(c, -0.08) : tone(c, 0.12), mt, GX.ballL);
    if (t === 'glove') { cuff(77, 88, 1.4, c, mt, 1.2); if (L.set === 'star' || L.set === 'blossom') for (let k = 0; k < 3; k++) { m.weight([[ha, 1]]); m.ball(-3.4, 70 + k * 2, z + s * 2, 0.5, 0.5, 0.5, p.glowC || tr, p.gm || M.gold, GX.ballL); } }
    else { cuff(77, 95, 2, c, mt, 2.2); for (const y of [80, 86]) D.shell([D.armR(s, y - 0.6, 2.6, tr, tm), D.armR(s, y + 0.6, 2.6, tr, tm)], 14, { open: true }); m.weight([[ha, 1]]); for (let i = 0; i < 4; i++) m.box(3.6 * hs, 69 + i * 2 * hs, z - s * 2, 2.2, 1.8 * hs, 4.6 * hs, tr, tm);
      if (p.gm) { m.weight(D.armW(s, 88)); m.gem(0, 88, z + s * (5.2 * D.aw + 2), 1, p.glowC, p.gm); }
      if (t === 'talon') { m.weight([[ha, 1]]); for (let i = 0; i < 4; i++) m.geo(GX.cone4, xf(4.6 * hs, 69 - (i - 1.5) * 2 * hs, z - s * 2.6, 0, 0, -PI / 2 - 0.6, 0.9, 6, 0.9), tr, tm); } }
  } }

// ================= GIÀY =================
function feet(D, L, p) { const m = D.m, t = L.t, c = p.c, tr = trimC(p), tm = trimM(p), mt = p.metal ? p.mat : L.mat === 'lacquer' ? M.lacq : M.leather, plated = p.metal || L.mat === 'lacquer';
  for (const s of [1, -1]) { const ft = s > 0 ? B.ftR : B.ftL, z = s * 8, sb = D.cls === 'bua' ? 1.14 : 1;
    if (t === 'sandal') { m.weight([[ft, 1]]); m.box(4.6, 0.8, z, 20 * sb, 1.6, 9.4 * sb, tone(c, -0.15), [0, 0.8, 0]); for (const x of [10, 4, -2]) m.geo(GX.torL, xf(x, 3.4, z, PI / 2, 0, PI / 2, 3.6, 5.2 * sb, 3), c, M.cord); m.weight(D.legW(s, 10)); m.geo(GX.torL, xf(0, 10, z, PI / 2, 0, 0, 5.4, 5.2, 3), c, M.cord); continue; }
    // ủng
    const top = plated ? 40 : 30, R = []; for (let y = top; y >= 9; y -= 4) R.push(D.legR(s, y, 1.4 + (y > top - 3 ? 1 : 0), y > top - 3 ? tr : c, y > top - 3 ? tm : mt)); D.shell(R, 14, { open: true });
    m.weight([[ft, 1]]); m.ball(5.4, 4.4, z, 11.4 * sb, 5.2, 5.6 * sb, c, mt); m.ball(-1.6, 5, z, 6, 5.6, 5.2, c, mt, GX.ballL); m.box(4.6, 0.8, z, 21 * sb, 1.6, 10 * sb, tone(c, -0.5), [0, 0.85, 0]);
    if (plated) { m.weight(D.legW(s, 45)); m.ball(5.6, 45, z, 5, 6, 5.4, tr, tm); m.weight(D.legW(s, 30)); m.box(5.2, 30, z, 2.4, 20, 7, tone(c, 0.12), mt); m.weight([[ft, 1]]); for (let i = 0; i < 3; i++) m.box(9 + i * 2.2, 6.4 - i * 0.6, z, 2, 4, 9.4 * sb, i % 2 ? c : tr, i % 2 ? mt : tm, 0, 0, -0.5); }
    if (L.set === 'storm' || L.set === 'star' || L.set === 'void') { m.weight(D.legW(s, 20)); for (const sg of [-1, 1]) m.slab([[0, 0], [-6, 3], [-10, 9], [-3, 4]], 0.6, 0.2, p.glowC || tr, p.gm || tm, xf(-4, 18, z + sg * 6, 0, sg * 0.4, 0)); }
  } }

// ================= ÁO CHOÀNG (lưng) =================
function back(D, L, p) { const m = D.m, t = L.t, c = p.c, c2 = p.c2, tr = trimC(p), tm = trimM(p); const sc = D.scarf;
  // áo choàng buông từ vai xuống: phần trên bám ngực/lưng, phần dưới bám các dây vạt sau hông (lắc theo chân, gió) – u dọc (0 vai → 1 gấu), t ngang (−1 → 1)
  const sheet = (len, w0, w1, cf, mm, o = {}) => { const b = D.b, rows = o.rows || 12, cols = o.cols || 10, y0 = o.y0 || 134, SL = D.skirtLen();
    const wOf = (y, phi) => { const top = D.tw(Math.max(y, 84)); if (y >= 100 || !D.skirt.length) return top; const k = clamp((100 - y) / 14, 0, 1), sk = D.skirtW(phi, Math.max(0, (93 - y) / SL), 0.01); const acc = new Map(); for (const [bi, ww] of top) acc.set(bi, (acc.get(bi) || 0) + ww * (1 - k)); for (const [bi, ww] of sk) acc.set(bi, (acc.get(bi) || 0) + ww * k); return [...acc].filter((q) => q[1] > 1e-4).sort((x, y) => y[1] - x[1]).slice(0, 4); };
    for (const side of [1, -1]) { const v0 = b.count, i0 = b.i.length;
      for (let i = 0; i <= rows; i++) { const u = i / rows, y = y0 - len * u, [cx, rx, rz] = D.at(clamp(y, 79, 133)), off = 2.4 + (side > 0 ? 0.5 : 0) + u * 2, pm = 1.25 * (1 - u) + 0.62 * u, wide = (w0 + (w1 - w0) * u) / Math.max(1, Math.sin(pm) * (rz + off));
        for (let j = 0; j <= cols; j++) { const tt = j / cols * 2 - 1, phi = PI - tt * pm; let x = cx + Math.cos(phi) * (rx + off) - u * 5 - (o.bulge || 0) * Math.cos(tt * PI / 2) * u, z = Math.sin(phi) * (rz + off) * wide, yy = y + (o.hemY ? o.hemY(tt, u) : 0);
          if (o.wave) x -= Math.sin(tt * PI * 2.5) * o.wave * u;
          b.vert(x, yy, z, col(cf(tt, u, side)), mm, wOf(y, phi)); } }
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = v0 + i * (cols + 1) + j, bb = a + 1, cc = a + cols + 1, d = cc + 1; b.i.push(a, bb, cc, bb, d, cc); }
      b.smooth(v0, i0); let s = 0; for (let k = v0; k < b.count; k++) s += b.n[k * 3]; if ((s > 0) === (side > 0)) { for (let k = v0 * 3; k < b.n.length; k++) b.n[k] = -b.n[k]; for (let t = i0; t < b.i.length; t += 3) { const q = b.i[t + 1]; b.i[t + 1] = b.i[t + 2]; b.i[t + 2] = q; } } } };
  const neckRing = (cc, mm, off = 2.6, h = 3) => { m.weight([[B.chest, 1]]); D.shell([D.ring(133 - h, off + 1.2, cc, mm), D.ring(133, off + 0.6, cc, mm), D.ring(136, off - 0.6, cc, mm), D.ring(138.6, off - 2, cc, mm, { w: [[B.neck, 1]] })], 18, { open: true }); };
  const clasp = (cc) => { m.weight([[B.chest, 1]]); for (const s of [-1, 1]) { const [cx, rx, rz] = D.at(131); void rz; m.ball(cx + rx * 0.6 + 2, 131, s * 7.6, 1.8, 1.8, 1.2, cc, p.gm || M.gold); } };
  const hem = (cc) => (tt, u) => (u > 0.9 ? tr : cc);
  switch (t) {
    case 'cape': case 'mantle': case 'cloak': case 'raincape': case 'wings': {
      const len = t === 'mantle' ? 52 : t === 'raincape' ? 58 : t === 'wings' ? 72 : 74, w0 = D.sw * (t === 'mantle' ? 0.95 : 0.85), w1 = t === 'wings' ? D.sw * 2.1 : D.sw * 1.25;
      const cf = t === 'raincape' ? (tt, u) => (Math.round(u * 10 + tt * 3) % 2 ? c : tone(c, -0.2)) : t === 'wings' ? (tt, u) => (Math.abs(Math.sin(tt * 3.2)) < 0.12 ? tr : u > 0.92 ? tone(c, -0.3) : c) : (tt, u, side) => (side < 0 ? (u > 0.9 ? tr : c2) : u > 0.92 ? tr : c);
      sheet(len, w0, w1, cf, t === 'raincape' ? [0, 0.85, 0] : t === 'cloak' || t === 'cape' ? M.cloth : M.silk, { hemY: t === 'wings' ? (tt, u) => u * Math.abs(Math.sin(tt * PI * 1.5)) * 10 : t === 'raincape' ? (tt, u) => u * Math.abs(Math.sin(tt * 9)) * 4 : null, bulge: 1.4, wave: t === 'wings' ? 0 : 0.8 });
      if (t === 'raincape') { m.weight([[B.chest, 1]]); for (let i = 0; i < 22; i++) { const a = PI / 2 + (i / 21) * PI, [cx, rx, rz] = D.at(130); m.geo(G.cone5, xf(cx + Math.cos(a) * (rx + 3.6), 126, Math.sin(a) * (rz + 4), Math.sin(a) * 2.1, 0, -Math.cos(a) * 2.1, 3, 16, 2), i % 2 ? c : tone(c, -0.18), [0, 0.85, 0]); } }
      if (t === 'mantle' || t === 'cloak') neckRing(t === 'mantle' ? tone(c, -0.1) : c, t === 'mantle' ? M.fur : M.cloth, 3, 5); else neckRing(tone(c, -0.15), M.cloth, 2.2, 2);
      if (t === 'mantle' && (L.set === 'magma' || p.glowC)) { m.weight([[B.chest, 1]]); for (let i = 0; i < 12; i++) { const a = PI * 0.55 + i / 11 * PI * 0.9, [cx, rx, rz] = D.at(132); m.ball(cx + Math.cos(a) * (rx + 5), 133, Math.sin(a) * (rz + 5), 0.7, 0.7, 0.7, p.glowC || '#ff7a3a', glowM(1.6 + p.gk), GX.ballL); } }
      if (t === 'cloak') { m.weight([[B.chest, 1]]); D.shell([{ y: 134, x: -10, rx: 6, rz: 9, e: 2.2, c, m: M.cloth, w: [[B.chest, 1]] }, { y: 142, x: -12, rx: 5.6, rz: 9.6, e: 2.2, c: tone(c, -0.12), m: M.cloth, w: [[B.neck, 1]] }, { y: 147, x: -11, rx: 3, rz: 6, e: 2.2, c: tone(c, -0.2), m: M.cloth, w: [[B.neck, 1]] }], 16); }
      if (t === 'wings') { m.weight([[B.chest, 1]]); for (const s of [-1, 1]) m.tube([[-10, 132, s * 6], [-16, 142, s * 16], [-20, 150, s * 26], [-22, 146, s * 34]], (u) => 1.4 - u * 0.8, 5, tr, M.horn); }
      if (L.set === 'star') { m.weight([[B.chest, 1]]); } clasp(tr); break; }
    case 'scarf': case 'shawl': { neckRing(c, M.cloth, t === 'shawl' ? 4.2 : 2.6, t === 'shawl' ? 7 : 3);
      if (t === 'shawl') { m.weight([[B.chest, 1]]); D.shell([D.ring(118, 2.6, c, M.cloth, { f: (a) => (Math.cos(a) > 0.2 ? 0.0001 + 0 : 1) }), D.ring(126, 3.6, c, M.cloth), D.ring(132, 4.6, c, M.cloth)].map((r) => ({ ...r, f: undefined })), 20, { open: true }); }
      for (const ch of sc) { const d = new T.Vector3(...ch.dir).normalize(), L0 = ch.n * ch.len * (t === 'shawl' ? 0.55 : 1.05), b = D.b, v0 = b.count, i0 = b.i.length, st = 12;
        for (let i = 0; i <= st; i++) { const u = i / st, P = new T.Vector3(...ch.at).addScaledVector(d, L0 * u), q = clamp(u * L0 / ch.len - 0.5, 0, ch.n - 1), n0 = Math.floor(q), n1 = Math.min(ch.n - 1, n0 + 1), h = q - n0, w = [[ch.b0 + n0, 1 - h], [ch.b0 + n1, h]], wd = (t === 'shawl' ? 7 : 4) * (0.8 + u * 0.4);
          for (const [zz, xx] of [[-wd, 0.5], [wd, 0.5], [wd, -0.5], [-wd, -0.5]]) b.vert(P.x + xx, P.y, P.z + zz, col(u > 0.9 ? tr : c), M.cloth, w); }
        for (let i = 0; i < st; i++) for (let k = 0; k < 4; k++) { const a = v0 + i * 4 + k, e = v0 + i * 4 + (k + 1) % 4; b.i.push(a, e, a + 4, e, e + 4, a + 4); } b.smooth(v0, i0); m.fixDir(v0, i0); }
      break; }
    case 'sash': { // dải lụa bay vòng sau lưng (kiểu thiên y)
      m.weight([[B.chest, 1]]); const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16, a = -PI * 0.55 + u * PI * 1.1; pts.push([-14 - Math.cos(a) * 10, 146 + Math.cos(a) * 6, Math.sin(a) * (D.sw + 14)]); } m.tube(pts, 1, 6, c, M.silk, { flat: 0.3 });
      for (const s of [-1, 1]) { m.weight(D.armW(s, 100)); m.tube([[-6, 138, s * (D.sw + 12)], [-4, 116, s * (D.sw + 13)], [-2, 92, s * (D.sw + 14)], [2, 70, s * (D.sw + 13)]], (u) => 1 + u * 0.4, 6, (u) => (u > 0.9 ? tr : c), M.silk, { flat: 0.3 }); }
      if (p.glowC) { m.weight([[B.chest, 1]]); for (let i = 2; i < 15; i += 3) m.ball(pts[i][0], pts[i][1], pts[i][2], 0.8, 0.8, 0.8, p.glowC, glowM(1.4 + p.gk), GX.ballL); } break; }
    case 'banner': { m.weight([[B.chest, 1]]); const [cx, rx] = D.at(122), x = cx - rx - 3; m.cyl(x, 150, 0, 0.9, 70, '#3a2a20', M.wood, 0, 0, 0, GX.cyl10); m.geo(GX.cone8, xf(x, 186, 0, 0, 0, 0, 1.3, 4, 1.3), tr, M.gold); m.box(x, 113, 0, 3, 3, 12, '#3a2a20', M.leather);
      m.box(x - 0.5, 160, -0.5 - 9, 0.5, 40, 18, c, M.cloth); m.box(x - 0.5, 175, -9, 0.6, 2, 19, tr, M.gold); m.ball(x - 0.9, 160, -9, 0.3, 6, 6, tr, M.cloth, GX.ballL); m.cyl(x, 181, -9, 0.6, 19, '#3a2a20', M.wood, PI / 2, 0, 0, GX.cyl6); break; }
  } }

// ================= BÙA =================
function charm(D, L, p, it) { const m = D.m, c = p.c; m.weight([[B.chest, 1]]); const [cx, rx, rz] = D.at(127);
  const pts = []; for (let i = 0; i <= 14; i++) { const a = -PI * 0.42 + i / 14 * PI * 0.84; const y = 136 - Math.cos(a) * 12; const [cx2, rx2, rz2] = D.at(y); pts.push([cx2 + Math.cos(a) * (rx2 + 1.8), y, Math.sin(a) * (rz2 + 1.8)]); } void rz;
  m.tube([pts[0], ...pts.slice(1)], 0.3, 4, '#3a2a20', M.cord, { cap: false }); const y = 124, [cx3, rx3] = D.at(y), x = cx3 + rx3 + 2.2; const gl = it && (it.r >= 4 || it.aw) ? glowM(1.4 + (it.glow || 0)) : glowM(0.7), rc = it && it.r >= 2 ? col(RAR_C[it.r]) : col('#c8a24c');
  m.geo(GX.torL, xf(x, y, 0, 0, PI / 2, 0, 2.6, 2.6, 2), rc, M.gold); m.gem(x + 0.5, y, 0, 2, c, gl); void cx; void rx; }

// ================= vũ khí tay trái / đeo tay =================
function wpnParts(D, w, vis, noOff) { if (!w) return 0; const R = weaponGeo(w, vis ? { vis } : {}); if (!R.off) return 0; const b = D.b, O = R.off, sw = D.sw;
  if (O.hand) { for (const s of [1, -1]) { const g = s > 0 ? O.right.geo : O.geo, ha = s > 0 ? B.haR : B.haL, fa = ha - 1, m = new T.Matrix4().makeTranslation(0.2, 71.6, s * sw); append(b, g, m, (v) => (v.y > 75.5 ? (v.y > 79 ? [[fa, 1]] : [[fa, (v.y - 75.5) / 3.5], [ha, 1 - (v.y - 75.5) / 3.5]]) : [[ha, 1]])); } return 1; }
  if (noOff) return 0;
  if (O.kind === 'shield') { const m = new T.Matrix4().makeTranslation(0.4, 72, -sw).multiply(O.mat4); append(b, O.geo, m, [[B.faL, 1]]); return 1; }
  const m = new T.Matrix4().makeTranslation(0.4, 72, -sw).multiply(O.mat4); append(b, O.geo, m, [[B.haL, 1]]); return 1; }

// ================= mặc =================
const CACHE = new Map();
function lookKey(rig, items, w, vis, ext) { return [rig.cls, rig.side, rig.K ? rig.K.bk + ':' + rig.K.sw : '', items.map((x) => x.a.id + ':' + (x.it ? (x.it.r | 0) + '.' + (x.it.aw | 0) + '.' + Math.round((x.it.glow || 0) * 4) : '')).join(','), w ? w.id : '', vis ? (vis.r | 0) + '.' + (vis.aw | 0) + '.' + (vis.ench || '') : '', ext ? (ext.head || '') + '/' + (ext.body || '') + '/' + (ext.cape || '') : ''].join('|'); }
// look: { gear: [id], items: { slot: {look?, r, glow, aw} }, vis, w, ext: { head, body, cape, hc } } – mặc định đọc từ rig.f
export function dressGeo(rig, look = {}) {
  const f = rig.f || {}, ids = look.gear || f.gear || [], items = [], seen = new Set(); for (const id of ids) { const a = ARMOR[id]; if (!a || seen.has(a.slot)) continue; seen.add(a.slot); items.push({ a, it: (look.items && look.items[a.slot]) || null }); }
  const w = look.w || f.w || null, vis = look.vis || (f.gx && f.gx.vis) || null, ext = look.ext || null;
  const key = lookKey(rig, items, w, vis, ext) + (look.noOff ? '|n' : ''); let R = CACHE.get(key); if (R) return R;
  const D = new Dresser(rig); D.counts = {}; for (const { a } of items) if (a.set) D.counts[a.set] = (D.counts[a.set] || 0) + 1;
  const fx = new Set(); let best = null, glow = 0;
  for (const { a, it } of items) { const L = a.look || {}, p = palOf(L, it, D); glow = Math.max(glow, p.gk); if (L.fx && p.full) fx.add(L.fx); if (p.myth && L.glow) fx.add('myth');
    switch (a.slot) { case 'head': head(D, L, p); break; case 'body': body(D, L, p); break; case 'hands': hands(D, L, p); break; case 'feet': feet(D, L, p); break; case 'back': back(D, L, p); break; case 'charm': charm(D, L, p, it); break; } }
  // đấu sĩ máy / trùm không mặc giáp: dùng dáng mặc định (paint.js extOf: head/body/cape)
  if (ext) { const fake = (t, c) => ({ t, c: c || '#5a4a3a', c2: '#2a2620', trim: '#8a7a5a', mat: t === 'plate' || t === 'regalia' || t === 'helm' || t === 'horns' ? 'iron' : t === 'mail' ? 'iron' : 'cloth' });
    if (ext.head && !seen.has('head')) head(D, fake(ext.head, ext.hc), palOf(fake(ext.head, ext.hc), null, D)); if (ext.body && !seen.has('body') && ext.body !== 'bare') body(D, fake(ext.body, ext.bc), palOf(fake(ext.body, ext.bc), null, D)); if (ext.cape && !seen.has('back')) back(D, fake('cape', ext.cape), palOf(fake('cape', ext.cape), null, D)); }
  for (const id in D.counts) { const n = D.counts[id]; if (!best || n > best.n) best = { id, n, myth: !!(ASET[id] && ASET[id].myth) }; }
  const hasOff = wpnParts(D, w, vis, look.noOff);
  const geo = D.m.tris ? D.m.build() : null; R = { geo, tris: D.m.tris, set: best, fx: [...fx], glow, off: hasOff }; CACHE.set(key, R); if (CACHE.size > 120) CACHE.delete(CACHE.keys().next().value); return R;
}
// rig: Rig của kit hoặc của core ({ root?, mesh, skel, mat, imat?, ink?, f, cls, side, S?, K? }). opts.offhand: true = vẽ cả khiên / vũ khí tay trái
// trong lưới giáp (mặc định: chỉ khi Rig không có attach – Rig của core gắn userData.offhand của buildWeapon3D). Găng/móng/katar luôn nằm trong lưới giáp.
const BODY = new Map();
function rigShape(rig) { if (rig.S && rig.S.chains) return rig; const k = (rig.cls || 'kiem') + (rig.side | 0); let S = BODY.get(k); if (!S) BODY.set(k, S = buildBody(rig.cls || 'kiem', rig.side | 0)); return { ...rig, S, K: rig.K || S.K, cls: rig.cls || 'kiem' }; }
export function dressRig(rig, look, opts = {}) {
  const R0 = rigShape(rig), offhand = opts.offhand ?? !rig.attach; let L0 = look || {}, R = null, mesh = null, ink = null; const host = (rig.root && rig.root.isObject3D ? rig.root : null) || (rig.stage && rig.stage.scene);
  const make = () => { R = dressGeo(R0, { ...L0, noOff: !offhand }); if (mesh) { host && host.remove(mesh, ink); mesh = ink = null; } if (!R.geo) return;
    mesh = new T.SkinnedMesh(R.geo, rig.mat); mesh.frustumCulled = false; mesh.bind(rig.skel, new T.Matrix4()); mesh.castShadow = true; mesh.receiveShadow = true;
    const im = rig.imat || (rig.ink && rig.ink.material); if (im) { ink = new T.SkinnedMesh(R.geo, im); ink.frustumCulled = false; ink.bind(rig.skel, new T.Matrix4()); ink.renderOrder = -1; ink.visible = false; } if (host) { host.add(mesh); if (ink) host.add(ink); } };
  make();
  const D = { get mesh() { return mesh || new T.Object3D(); }, get ink() { return ink; }, get tris() { return R.tris; }, get set() { return R.set; }, get fx() { return R.fx; }, get glow() { return R.glow; },
    update() { if (!mesh) return; const on = rig.mesh ? rig.mesh.visible : true; mesh.visible = on; if (rig.mat && mesh.material !== rig.mat) mesh.material = rig.mat; if (ink) { const im = rig.imat || (rig.ink && rig.ink.material); if (im) ink.material = im; ink.visible = on && !!(rig.ink ? rig.ink.visible : rig.look && rig.look.toon); } },
    // đổi vũ khí (găng/móng/khiên nằm trong lưới giáp) hoặc đổi đồ: dựng lại từ bộ đệm (rẻ khi đã gặp)
    setWeapon(w) { L0 = { ...L0, w }; make(); }, setLook(look2) { L0 = { ...look2 }; make(); },
    dispose() { if (mesh && host) { host.remove(mesh); if (ink) host.remove(ink); } mesh = ink = null; } };
  return D;
}
export function dressCacheSize() { return CACHE.size; }
