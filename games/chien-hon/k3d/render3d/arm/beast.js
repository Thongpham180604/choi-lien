// Chiến Hồn 3D – quái thú (data.js BEASTS: nhớt, sói, dơi, người đá, hồn ma): mỗi con MỘT SkinnedMesh (một lượt vẽ, + viền ở Thủy mặc)
// với bộ xương nhỏ chạy bằng hoạt ảnh thủ tục theo trạng thái trận (đứng, chạy, vồ/đập theo nhịp vào đòn–ra đòn như paint.js beastAtk, trúng đòn, gục).
// Màu lấy từ f.col (màu vùng đất – data.js REGIONS.tint) như bản 2D; mắt phát sáng, vết nứt dung nham/băng của người đá.
import * as T from '../../vendor/three.min.js';
import { BEASTS } from '../../../data.js';
import { surface, outline, LOOKS } from '../looks.js';
import { Mk, M, GX, G, xf, col, mixc, tone, glowM } from './kit.js';

const PI = Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), easeOut = (t) => 1 - (1 - t) * (1 - t);
const DEF = { slime: '#5a6a3a', wolf: '#8a8a86', bat: '#4a3a40', golem: '#7a7064', spirit: '#9ab8c8' };
// nhịp đòn của quái (giống paint.js beastAtk): [gồng 0..1, vồ 0..1]
export function beastAtk(f) { const o = [0, 0]; if (!f || f.st !== 'atk' || !f.mv) return o; const m = f.mv, t = f.t || 0, a0 = Math.max(0.02, m.a0 || 0.2), a1 = Math.max(a0 + 0.02, m.a1 || a0 + 0.1), dur = Math.max(a1 + 0.02, m.dur || a1 + 0.2);
  if (t < a0) o[0] = ease(t / a0); else if (t < a1) { const u = (t - a0) / (a1 - a0); o[0] = 1 - u; o[1] = easeOut(u); } else o[1] = 1 - ease(Math.min(1, (t - a1) / (dur - a1))); return o; }

// gán lại trọng số xương cho các đỉnh [v0, hết) theo hàm vị trí
function reweight(b, v0, fn) { for (let k = v0; k < b.count; k++) { const w = fn(b.p[k * 3], b.p[k * 3 + 1], b.p[k * 3 + 2]).filter((q) => q[1] > 1e-4).slice(0, 4); let s = 0; for (const q of w) s += q[1]; for (let j = 0; j < 4; j++) { b.si[k * 4 + j] = w[j] ? w[j][0] : 0; b.sw[k * 4 + j] = w[j] ? w[j][1] / s : 0; } } }
const bl = (a, b, u) => [[a, 1 - clamp(u, 0, 1)], [b, clamp(u, 0, 1)]];

// ---------- từng loài: { bones: [[tên, cha, x, y, z]], build(m, C) } – toạ độ px, mặt hướng +x ----------
const SP = {
  slime: { bones: [['root', -1, 0, 0, 0], ['top', 0, 0, 36, 0], ['mouth', 1, 26, 30, 0]],
    build(m, C) { const b = m.b, v0 = b.count, c = C.c, dk = tone(c, -0.45), lt = tone(c, 0.35), R = [];
      for (let i = 0; i <= 12; i++) { const u = i / 12, y = 2 + u * 66, r = (u < 0.15 ? 34 + u * 40 : 40 * Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.15) / 0.85, 2.2)))) + 0.4; R.push({ y, x: -u * 4, rx: Math.max(0.5, r), rz: Math.max(0.5, r * 0.92), e: 2, c: (a) => mixc(mixc(dk, c, clamp(u * 2.2, 0, 1)), lt, clamp((u - 0.55) * 1.6, 0, 1) * (0.6 + 0.4 * Math.cos(a))), m: [0.05, 0.18, 0.06], w: [[0, 1]], f: (a) => 1 + 0.06 * Math.sin(a * 5 + u * 7) * u }); }
      b.loft(R, 26); m.weight([[0, 1]]); for (let k = 0; k < 7; k++) { const a = k * 2.4; m.ball(Math.cos(a) * 16 - 4, 18 + k * 5, Math.sin(a) * 16, 3 + (k % 3), 3 + (k % 3), 3 + (k % 3), mixc(c, '#ffffff', 0.25), [0.1, 0.1, 0.25], GX.ballL); } // bọt bên trong
      reweight(b, v0, (x, y) => bl(0, 1, (y - 10) / 40));
      m.weight([[2, 1]]); for (const s of [-1, 1]) { m.ball(30, 42, s * 9, 4.6, 6.4, 4, '#f4f0e2', M.bone); m.ball(33.4, 42, s * 9, 2.2, 3.6, 2.2, C.eye, glowM(1.6)); } m.ball(32, 28, 0, 6, 2.4, 9, tone(c, -0.6), [0, 0.6, 0]); return { tip: [34, 30, 0] }; } },
  wolf: { bones: [['pelvis', -1, -28, 48, 0], ['chest', 0, 16, 50, 0], ['neck', 1, 34, 56, 0], ['head', 2, 48, 66, 0], ['jaw', 3, 52, 60, 0], ['tail1', 0, -44, 52, 0], ['tail2', 5, -60, 44, 0],
      ['flU', 1, 22, 42, 8], ['flL', 7, 24, 22, 8], ['frU', 1, 22, 42, -8], ['frL', 9, 24, 22, -8], ['blU', 0, -30, 42, 8], ['blL', 11, -36, 24, 8], ['brU', 0, -30, 42, -8], ['brL', 13, -36, 24, -8]],
    build(m, C) { const b = m.b, c = C.c, dk = tone(c, -0.4), pale = mixc(c, '#e4dccb', 0.55), fur = M.fur; let v0 = b.count;
      m.ball(-26, 48, 0, 22, 16, 14, c, fur); m.ball(14, 50, 0, 26, 20, 16, c, fur); m.tube([[-30, 44, 0], [-6, 42, 0], [18, 44, 0]], (u) => 12 + u * 4, 12, pale, fur, { flat: 0.95 }); m.ball(-6, 52, 0, 22, 13, 12, tone(c, -0.08), fur);
      for (let i = 0; i < 16; i++) { const a = -PI * 0.9 + i / 15 * PI * 1.8; m.geo(G.cone5, xf(30 + Math.cos(a) * 3, 58 + Math.sin(a) * 4 * 0 + Math.cos(a) * 10, Math.sin(a) * 13, Math.sin(a) * 1.2, 0, -PI / 2 - 0.5 + Math.cos(a) * 0.4, 5, 14, 4), i % 2 ? c : tone(c, -0.15), fur); } // bờm cổ
      for (let i = 0; i < 9; i++) m.geo(G.cone5, xf(-30 + i * 6, 64 - Math.abs(i - 4) * 0.8, 0, 0, 0, 0.35, 3.2, 7, 2.6), tone(c, -0.2), fur); // gáy lưng
      reweight(b, v0, (x) => bl(0, 1, (x + 14) / 26)); v0 = b.count;
      m.tube([[28, 54, 0], [40, 62, 0]], 10, 10, c, fur); reweight(b, v0, (x) => bl(1, 2, (x - 28) / 10)); v0 = b.count;
      m.ball(48, 68, 0, 11.5, 10, 9.6, c, fur); m.tube([[52, 66, 0], [64, 63, 0], [72, 61.5, 0]], (u) => 6.2 - u * 2.4, 10, (u) => mixc(c, pale, u * 0.6), fur, { flat: 0.85 }); m.ball(73, 62, 0, 2.4, 2, 2.4, '#141012', [0, 0.3, 0]);
      for (const s of [-1, 1]) { m.geo(GX.cone4, xf(44, 80, s * 6, s * 0.25, 0, 0.2, 3.6, 10, 2), dk, fur); m.ball(56, 69.5, s * 5.4, 1.6, 1.2, 1.2, C.eye, glowM(2)); m.geo(G.cone5, xf(46, 62, s * 9, 0, 0, -0.8, 3, 9, 2), pale, fur); }
      reweight(b, v0, () => [[3, 1]]); v0 = b.count;
      m.tube([[52, 60, 0], [62, 57.4, 0], [70, 57, 0]], (u) => 3.8 - u * 1.4, 8, pale, fur, { flat: 0.6 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.geo(GX.cone4, xf(58 + i * 4.4, 59.6, s * 2.6, PI, 0, 0, 0.7, 2.6, 0.7), '#f4f0e2', M.bone); for (const s of [-1, 1]) m.geo(GX.cone4, xf(70, 64.6, s * 3, 0, 0, PI, 0.9, 3.6, 0.9), '#f4f0e2', M.bone);
      reweight(b, v0, () => [[4, 1]]); v0 = b.count;
      m.tube([[-42, 52, 0], [-52, 50, 0], [-62, 43, 0], [-70, 34, 0]], (u) => 5 + Math.sin(u * PI) * 4 - u * 3, 10, (u) => mixc(c, pale, u > 0.8 ? 0.7 : 0), fur); reweight(b, v0, (x) => bl(5, 6, (-x - 46) / 14)); v0 = b.count;
      for (const [u0, l0, x, z, back] of [[7, 8, 22, 8, 0], [9, 10, 22, -8, 0], [11, 12, -30, 8, 1], [13, 14, -30, -8, 1]]) { const kx = back ? -6 : 2; v0 = b.count;
        m.tube([[x, 48, z], [x + kx, 24, z], [x + (back ? 0 : 1), 4, z]], (u) => (back ? 8 : 6) * (1 - u * 0.45), 8, (u) => mixc(c, dk, u), fur); if (back) m.ball(x - 2, 40, z, 10, 12, 6, c, fur); m.ball(x + 3, 2.6, z, 5, 2.6, 3.6, dk, fur);
        reweight(b, v0, (xx, y) => bl(u0, l0, (32 - y) / 14)); }
      return { tip: [70, 58, 0] }; } },
  bat: { bones: [['body', -1, 0, 44, 0], ['head', 0, 6, 56, 0], ['wl1', 0, 0, 50, 6], ['wl2', 2, 4, 52, 30], ['wr1', 0, 0, 50, -6], ['wr2', 4, 4, 52, -30], ['feet', 0, -2, 34, 0]],
    build(m, C) { const b = m.b, c = C.c, mem = mixc(c, '#c06070', 0.2), dk = tone(c, -0.4); let v0 = b.count;
      m.ball(0, 44, 0, 10, 13, 9, c, M.fur); m.ball(-2, 34, 0, 6, 6, 5, dk, M.fur); reweight(b, v0, () => [[0, 1]]); v0 = b.count;
      m.ball(6, 57, 0, 8, 7.4, 7.4, c, M.fur); m.tube([[11, 56, 0], [15, 54, 0]], 3.4, 8, tone(c, 0.1), M.fur); for (const s of [-1, 1]) { m.geo(GX.cone4, xf(4, 66, s * 4.4, s * 0.3, 0, 0.15, 3, 9, 1.6), dk, M.fur); m.ball(11.6, 59, s * 3.4, 1.4, 1.4, 1.2, C.eye, glowM(2.2)); m.geo(GX.cone4, xf(14, 51, s * 1.4, 0, 0, PI, 0.6, 3, 0.6), '#f4f0e2', M.bone); }
      reweight(b, v0, () => [[1, 1]]); v0 = b.count;
      for (const s of [-1, 1]) { const P = [[0, 50, 6], [5, 54, 20], [3, 56, 34], [-2, 54, 50], [-6, 48, 64]], F = [[-14, 40, 58], [-18, 36, 44], [-16, 36, 30], [-10, 40, 16], [-4, 42, 8]]; v0 = b.count;
        m.tube(P.map((p) => [p[0], p[1], s * p[2]]), (u) => 1.8 - u * 1.2, 5, dk, M.leather); for (const q of [[3, 56, 34, -16, 36, 30], [-2, 54, 50, -18, 36, 44], [-6, 48, 64, -14, 40, 58]]) m.tube([[q[0], q[1], s * q[2]], [q[3], q[4], s * q[5]]], 0.8, 4, dk, M.leather);
        const ring = [...P, ...F], vv = []; for (const side of [1, -1]) { const s0 = b.count; for (const p of ring) b.vert(p[0], p[1] + side * 0.3, s * p[2], mem, [0, 0.55, 0], [[0, 1]]); vv.push(s0); }
        const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cy = ring.reduce((a, p) => a + p[1], 0) / ring.length, cz = ring.reduce((a, p) => a + p[2], 0) / ring.length, i0 = b.i.length;
        for (const [k, side] of [[0, 1], [1, -1]]) { const ct = b.vert(cx, cy + side * 0.3, s * cz, tone(mem, -0.1), [0, 0.55, 0], [[0, 1]]); for (let j = 0; j < ring.length; j++) { const a = vv[k] + j, bb = vv[k] + (j + 1) % ring.length; if ((side > 0) !== (s > 0)) b.i.push(a, bb, ct); else b.i.push(a, ct, bb); } }
        b.smooth(vv[0], i0); reweight(b, v0, (x, y, z) => bl(s > 0 ? 2 : 4, s > 0 ? 3 : 5, (Math.abs(z) - 14) / 22)); }
      v0 = b.count; for (const s of [-1, 1]) m.tube([[-2, 32, s * 3], [-3, 26, s * 3.4]], 1, 5, dk, M.leather); reweight(b, v0, () => [[6, 1]]); return { tip: [15, 52, 0] }; } },
  golem: { bones: [['pelvis', -1, 0, 50, 0], ['chest', 0, 0, 80, 0], ['head', 1, 8, 104, 0], ['uaR', 1, 0, 94, 28], ['faR', 3, 4, 70, 32], ['uaL', 1, 0, 94, -28], ['faL', 5, 4, 70, -32], ['thR', 0, 0, 46, 13], ['shR', 7, 2, 24, 14], ['thL', 0, 0, 46, -13], ['shL', 9, 2, 24, -14]],
    build(m, C) { const b = m.b, c = C.c, dk = tone(c, -0.35), gl = C.crack, rock = [0, 0.92, 0]; let v0 = b.count; const R = (x, y, z, sx, sy, sz, cc, rx = 0, ry = 0, rz = 0) => m.geo(GX.gem, xf(x, y, z, rx, ry, rz, sx, sy, sz), cc, rock);
      R(0, 52, 0, 16, 12, 18, dk, 0.3, 0.2, 0.1); R(0, 80, 0, 22, 20, 26, c, 0.1, 0.5, 0.2); R(4, 92, 0, 18, 12, 30, tone(c, 0.08), 0.6, 0.1, 0.3); R(-8, 86, 0, 14, 16, 20, dk, 0.2, 1, 0);
      for (let i = 0; i < 6; i++) m.box(14 + (i % 2) * 2, 70 + i * 4.6, -10 + (i * 7) % 20, 1.2, 4.4, 1.2, gl, glowM(2.2 + C.gk), 0, 0, 0.6 * (i % 2 ? 1 : -1)); m.ball(18, 82, 0, 4, 4, 4, gl, glowM(2.4 + C.gk), GX.gem);
      for (let i = 0; i < 6; i++) m.geo(GX.gem, xf(-4 + (i % 3) * 4, 100 + (i % 2) * 4, -16 + i * 6.4, i, i * 2, 0, 3.4, 4.4, 3.4), i % 2 ? tone(c, 0.12) : c, rock); // vai đá
      reweight(b, v0, (x, y) => bl(0, 1, (y - 56) / 18)); v0 = b.count;
      R(8, 108, 0, 9, 9, 10, c, 0.4, 0.7, 0.1); for (const s of [-1, 1]) m.box(15.4, 108, s * 3.6, 1.2, 1.8, 3, gl, glowM(3 + C.gk)); reweight(b, v0, () => [[2, 1]]); v0 = b.count;
      for (const [ua, fa, s] of [[3, 4, 1], [5, 6, -1]]) { v0 = b.count; R(0, 94, s * 30, 11, 12, 11, c, 0.5, 0.2, 0.4); R(2, 82, s * 31, 8, 12, 8, dk, 0.1, 0.4, 0.1); R(4, 66, s * 32, 9, 12, 9, c, 0.3, 0.8, 0.2); R(8, 50, s * 33, 13, 12, 13, tone(c, 0.05), 0.7, 0.3, 0.5); m.box(10, 66, s * 37, 1, 6, 1, gl, glowM(2 + C.gk), 0.5, 0, 0.3);
        reweight(b, v0, (x, y) => bl(ua, fa, (82 - y) / 8)); }
      for (const [th, sh, s] of [[7, 8, 1], [9, 10, -1]]) { v0 = b.count; R(0, 40, s * 13, 10, 12, 10, c, 0.2, 0.4, 0.1); R(2, 22, s * 14, 9, 12, 9, dk, 0.5, 0.2, 0.3); R(6, 6, s * 14, 13, 6, 10, c, 0.1, 0.1, 0); reweight(b, v0, (x, y) => bl(th, sh, (34 - y) / 8)); }
      return { tip: [10, 48, 33] }; } },
  spirit: { bones: [['root', -1, 0, 50, 0], ['chest', 0, 0, 80, 0], ['head', 1, 4, 100, 0], ['uaR', 1, 2, 88, 14], ['faR', 3, 10, 74, 18], ['uaL', 1, 2, 88, -14], ['faL', 5, 10, 74, -18], ['hem1', 0, -2, 36, 0], ['hem2', 7, -6, 18, 0]],
    build(m, C) { const b = m.b, c = C.c, robe = mixc(c, '#0c0e16', 0.62), lt = mixc(c, '#ffffff', 0.25); let v0 = b.count; const Rg = [];
      for (let i = 0; i <= 12; i++) { const u = i / 12, y = 4 + u * 94, r = 6 + Math.sin(Math.min(1, u * 1.25) * PI * 0.62) * 12 + (u < 0.25 ? (0.25 - u) * 26 : 0); Rg.push({ y, x: -u * 2, rx: r, rz: r * 0.92, e: 2, c: (a) => mixc(robe, c, clamp((0.35 - u) * 2.4, 0, 1) * 0.7), m: [0, 0.75, u < 0.3 ? 0.35 * (0.3 - u) / 0.3 : 0], w: [[0, 1]], dy: i === 0 ? (a) => Math.abs(Math.sin(a * 3.5)) * 14 : null }); }
      b.loft(Rg, 22, { open: 'bottom' }); b.loft(Rg.map((r) => ({ ...r, rx: r.rx - 0.6, rz: r.rz - 0.6, c: tone(robe, -0.5) })), 22, { open: 'bottom', flip: true });
      reweight(b, v0, (x, y) => (y < 50 ? bl(8, 7, (y - 14) / 26).map(([bi, w]) => [bi, w]).concat([[0, clamp((y - 30) / 20, 0, 1)]]) : bl(0, 1, (y - 56) / 22))); v0 = b.count;
      // mũ trùm + mặt tối + mắt
      const H = []; for (let i = 0; i <= 7; i++) { const u = i / 7, a = u * PI / 2; H.push({ y: 92 + Math.sin(a) * 22, x: 2, rx: 13 * Math.cos(a) + 0.3, rz: 12 * Math.cos(a) + 0.3, e: 2, c: robe, m: [0, 0.75, 0], w: [[2, 1]], f: (aa) => (Math.cos(aa) > 0.6 && i < 5 ? 0.6 : 1) }); }
      b.loft(H, 20); m.weight([[2, 1]]); m.ball(8, 100, 0, 6, 8, 7.4, '#05060a', [0, 1, 0]); for (const s of [-1, 1]) m.ball(13.4, 101, s * 3.4, 1.4, 2.2, 1.2, C.eye, glowM(3 + C.gk)); m.geo(GX.cone8, xf(-8, 116, 0, 0, 0, 0.9, 4, 12, 4), robe, [0, 0.75, 0]);
      reweight(b, v0, () => [[2, 1]]);
      for (const [ua, fa, s] of [[3, 4, 1], [5, 6, -1]]) { v0 = b.count; m.tube([[2, 90, s * 13], [6, 80, s * 17], [12, 70, s * 19]], (u) => 4 + u * 3, 10, robe, [0, 0.75, 0], { cap: false }); m.ball(14, 68, s * 19, 3, 3.6, 3, lt, glowM(1 + C.gk), GX.ballL); for (let k = 0; k < 3; k++) m.geo(GX.cone4, xf(17, 66 - k * 1.4, s * (18 + k * 1.6), 0, 0, -PI / 2 - 0.4, 0.7, 6, 0.7), lt, glowM(0.8));
        reweight(b, v0, (x, y) => bl(ua, fa, (84 - y) / 10)); }
      // lồng đèn hồn (tay trái) – lửa lạnh
      v0 = b.count; m.weight([[6, 1]]); m.tube([[14, 68, -19], [16, 58, -21]], 0.3, 4, '#2a2420', M.cord); m.lathe([[50, 0.4], [51.4, 4.2], [55, 5], [58.6, 4.2], [60, 0.4]].map(([y, r]) => [y - 0, r]), 10, mixc(c, '#ff9a5a', 0.4), glowM(1.4 + C.gk), { rz: 1 }); reweight(b, v0, () => [[6, 1]]);
      // lathe tạo quanh gốc toạ độ – dời ra tay trái
      for (let k = v0; k < b.count; k++) { if (b.p[k * 3 + 1] < 61 && Math.hypot(b.p[k * 3], b.p[k * 3 + 2]) < 6) { b.p[k * 3] += 16; b.p[k * 3 + 2] += -21; } }
      return { tip: [14, 70, 19] }; } },
};

const GEO = new Map();
function geoOf(sp, colr) { const key = sp + colr; let R = GEO.get(key); if (R) return R; const S = SP[sp], c = col(colr), A = col(colr), warm = A[0] >= A[2];
  const C = { c, eye: sp === 'spirit' ? col('#9af0ff') : sp === 'golem' ? col(warm ? '#ffb04a' : '#8ae8ff') : col('#ffd23a'), crack: col(warm ? '#ff7a2a' : '#58c0e8'), gk: 0 };
  const m = new Mk(true); const o = S.build(m, C) || {}; const geo = m.build(); geo.computeBoundingSphere(); R = { geo, tris: m.tris, tip: o.tip || [20, 40, 0] }; GEO.set(key, R); return R; }

// spec: tên loài ('wolf') hoặc võ sĩ f (f.beast, f.col, f.sc); opts: { look, stage }
export function buildBeast3D(spec, opts = {}) {
  const f0 = typeof spec === 'string' ? { beast: spec } : spec && spec.kind ? { ...(spec.f || {}), beast: spec.kind } : spec || {}, sp = SP[f0.beast] ? f0.beast : 'slime', BD = BEASTS[sp] || {}, colr = f0.col && f0.col[0] === "#" ? f0.col : DEF[sp]; let look = (spec && spec.kind && spec.look) || opts.look || (opts.stage && opts.stage.look) || LOOKS.vohiep;
  const G0 = geoOf(sp, colr), group = new T.Group(), bones = [], S = SP[sp].bones, rest = [];
  for (const [, p, x, y, z] of S) { const bn = new T.Bone(); const pp = p >= 0 ? S[p] : null; bn.position.set(x - (pp ? pp[2] : 0), y - (pp ? pp[3] : 0), z - (pp ? pp[4] : 0)); rest.push(bn.position.clone()); bones.push(bn); if (p >= 0) bones[p].add(bn); }
  const mat = surface(look, { rim: 0.9 }), mesh = new T.SkinnedMesh(G0.geo, mat), sc = (f0.sc || BD.sc || 1) * 0.01; mesh.add(bones[0]); mesh.updateMatrixWorld(true); const skel = new T.Skeleton(bones); mesh.bind(skel); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  let ink = null; const imat = outline(2.6); ink = new T.SkinnedMesh(G0.geo, imat); ink.bind(skel, mesh.bindMatrix); ink.frustumCulled = false; ink.renderOrder = -1; ink.visible = !!look.toon;
  const root = new T.Group(); root.scale.setScalar(sc); root.add(mesh, ink); group.add(root); if (opts.stage && opts.stage.scene) opts.stage.scene.add(group);
  const tipL = new T.Vector3(...G0.tip), tipW = new T.Vector3(); let ph = 0, yaw = null, dead = 0, hurt = 0, bob = 0;
  const EU = new T.Euler(), QT = new T.Quaternion(), Q = (i, x, y, z) => bones[i].quaternion.setFromEuler(EU.set(x, y, z)), QM = (i, x, y, z) => bones[i].quaternion.multiply(QT.setFromEuler(EU.set(x, y, z))); // không cấp phát mỗi khung
  const sp0 = { tail: 0, tv: 0, yv: 0, lean: 0, hy: 0, hv: 0 }; let yawP = null; const P = (i, x, y, z) => bones[i].position.set(rest[i].x + x, rest[i].y + y, rest[i].z + z);
  const B = { group, obj: group, mesh, ink, bones, tris: G0.tris, species: sp, tip: tipW, userData: { kind: 'beast', species: sp },
    // f: võ sĩ quái (st, t, mv, vx, face, dead, fly…); X,Y,Z vị trí thế giới (đơn vị Three); axYaw hướng trục đấu
    // hai cách gọi: update(f, dt, time) – core tự đặt obj.position / rotation.y; hoặc update(f, X, Y, Z, axYaw, dt, gdt, time) – tự đặt vị trí
    update(f = {}, X = 0, Y = 0, Z = 0, axYaw = 0, dt = 1 / 60, gdt = dt, time = 0) {
      const self = arguments.length > 3; if (!self) { dt = X || 1 / 60; gdt = dt; time = Y || 0; }
      const [wd, hk] = beastAtk(f), st = f.st || 'idle', sp2 = Math.min(1.6, Math.abs(f.vx || 0) / 260); ph += gdt * (4 + sp2 * 9); bob += gdt;
      const tgt = axYaw + (f.face < 0 ? PI : 0); if (yaw === null) yaw = tgt; let dy = tgt - yaw; dy -= PI * 2 * Math.round(dy / (PI * 2)); yaw += dy * (1 - Math.exp(-dt * 14));
      // vận tốc quay → nghiêng người vào vòng cua, đuôi văng theo quán tính (lò xo)
      const yv = yawP === null || dt <= 0 ? 0 : clamp((yaw - yawP) / dt, -12, 12); yawP = yaw; sp0.yv += (yv - sp0.yv) * Math.min(1, dt * 8); if (gdt > 0) { sp0.tv += (-sp0.yv * 0.09 - sp0.tail) * 160 * gdt - sp0.tv * 11 * gdt; sp0.tail += sp0.tv * gdt; }
      if (f.hitN !== sp0.hn) { if (sp0.hn !== undefined && st === 'hit') sp0.hv += 6; sp0.hn = f.hitN; } if (gdt > 0) { sp0.hv += (-sp0.hy * 220 - sp0.hv * 15) * gdt; sp0.hy += sp0.hv * gdt; }
      if (self) { group.position.set(X, Y, Z); group.rotation.set(0, yaw, 0); } hurt = st === 'hit' ? Math.exp(-(f.t || 0) * 8) : hurt * Math.exp(-dt * 10); dead = f.dead ? Math.min(1, dead + dt * 2.4) : Math.max(0, dead - dt * 3);
      for (let i = 0; i < bones.length; i++) { bones[i].quaternion.identity(); bones[i].position.copy(rest[i]); bones[i].scale.set(1, 1, 1); }
      const s = Math.sin(ph), c2 = Math.cos(ph), br = Math.sin(bob * 2.2);
      const cyc = ph / (PI * 2), bank = clamp(-sp0.yv * 0.05, -0.25, 0.25), H = sp0.hy; // H: giật lùi khi trúng đòn (lò xo)
      if (sp === 'slime') { // nhảy cóc: nén lấy đà → vươn cao, chồm tới → bay → đáp bẹp xuống rồi nảy
        const g = sp2 > 0.05 ? Math.min(1, sp2 * 1.4) : 0, u = cyc % 1, air = Math.max(0, Math.sin(Math.min(1, u / 0.6) * PI)) * (u < 0.6 ? 1 : 0), land = u >= 0.6 ? Math.sin((u - 0.6) / 0.4 * PI) : 0, pre = u > 0.85 ? (u - 0.85) / 0.15 : 0;
        const sq = 0.06 * br * (1 - g) + g * (land * 0.28 + pre * 0.16 - air * 0.18) + wd * 0.18 - hk * 0.12 + hurt * 0.2 + H * 0.05; bones[0].scale.set(1 + sq, 1 - sq * 1.3, 1 + sq);
        P(0, hk * 18 - H * 6, g * air * 22 + hk * 10, 0); Q(0, bank, 0, -hk * 0.35 + wd * 0.2 + hurt * 0.3 - g * air * 0.18 + g * land * 0.08); P(1, wd * -4 + hk * 8 - g * air * 4, 0, 0); P(2, hk * 6, 0, 0); bones[2].scale.set(1, 1 + hk * 0.8, 1); }
      if (sp === 'wolf') { // chạy: nước kiệu (chậm) → phi nước đại xoay vòng (nhanh) – chân trụ quét về sau, chân bước gập khớp rồi vươn tới; sống lưng co duỗi, đầu giữ thăng bằng
        const g = sp2 > 0.05 ? Math.min(1.2, sp2) : 0, gal = clamp((sp2 - 0.55) / 0.4, 0, 1), PH = [[0, 0.5, 0.5, 0], [0, 0.12, 0.55, 0.67]], leg = [7, 9, 11, 13], ang = [];
        for (let L = 0; L < 4; L++) { const off = PH[0][L] + (PH[1][L] - PH[0][L]) * gal, u = ((cyc + off) % 1 + 1) % 1, stance = 0.42 + 0.1 * (1 - gal), fr = L < 2, A = (fr ? 0.6 : 0.55) * (0.7 + gal * 0.5);
          let up, lo; if (u < stance) { const v = u / stance; up = A * (1 - 2 * v); lo = fr ? 0.1 * Math.sin(v * PI) : -0.15 * Math.sin(v * PI); } else { const v = (u - stance) / (1 - stance), e = v * v * (3 - 2 * v); up = A * (-1 + 2 * e); lo = (fr ? 1.25 : -1.1) * Math.sin(v * PI) * (0.6 + gal * 0.4); }
          ang.push(u < stance ? 1 : 0); Q(leg[L], bank * (L % 2 ? -0.4 : 0.4), 0, up * g); Q(leg[L] + 1, 0, 0, lo * g); }
        const fx = Math.sin(cyc * PI * 2) * gal, bobY = (Math.abs(Math.sin(cyc * PI * 2)) * 5 * gal + Math.abs(Math.sin(cyc * PI * 4)) * 2.5 * (1 - gal)) * g, pitch = fx * 0.12 * g;
        P(0, hk * 22 - wd * 8 - H * 10, bobY + br * 0.6 - wd * 5 - g * 2, 0); Q(0, bank, 0, pitch - wd * 0.1 + hk * 0.12 - hurt * 0.2 + H * 0.15); Q(1, bank * 0.5, 0, -pitch * 1.6 + wd * 0.12 - H * 0.1); // lưng co (chân dồn) – duỗi (vươn)
        Q(2, 0, 0, -wd * 0.4 + hk * 0.2 + br * 0.03 + pitch * 0.9 - g * 0.12 + H * 0.2); Q(3, 0, -sp0.yv * 0.04, -wd * 0.2 + hk * 0.15 + pitch * 0.5 + g * 0.1 + (st === 'idle' ? Math.sin(bob * 0.7) * Math.max(0, Math.sin(bob * 0.23)) * 0.12 : 0)); Q(4, 0, 0, -(hk * 0.7 + wd * 0.25 + g * 0.12 * Math.max(0, fx) + (st === 'idle' ? Math.max(0, br) * 0.08 : 0)));
        Q(5, 0, Math.sin(bob * (st === 'idle' ? 3 : 5)) * (0.3 - g * 0.15) + sp0.tail, 0.3 - g * 0.55 + hurt * 0.5 + pitch * 1.2); Q(6, 0, Math.sin(bob * 5 - 0.8) * 0.35 + sp0.tail * 1.5, -0.2 - g * 0.15 - fx * 0.2); }
      if (sp === 'bat') { const fr = st === 'atk' ? 22 : 14 + sp2 * 4, fa = bob * fr, fl = Math.sin(fa); // vỗ cánh: đập xuống nâng thân, cánh ngoài trễ pha (gập ở nhịp nâng)
        P(0, hk * 18 - H * 8, Math.sin(bob * 3) * 3 - Math.cos(fa) * 2.6, 0); Q(0, bank * 2, 0, -hk * 0.5 + wd * 0.3 - hurt * 0.3 - sp2 * 0.25 + H * 0.3); Q(2, fl * 0.9 - 0.1, 0, 0); Q(3, Math.sin(fa - 0.9) * 0.6 + Math.max(0, fl) * 0.2, 0, 0); Q(4, -fl * 0.9 + 0.1, 0, 0); Q(5, -Math.sin(fa - 0.9) * 0.6 - Math.max(0, fl) * 0.2, 0, 0); Q(1, 0, sp0.yv * 0.05, -hk * 0.3 + Math.sin(bob * 1.7) * 0.06); Q(6, 0, 0, 0.3 + sp2 * 0.4 + Math.sin(fa + 1) * 0.1); }
      if (sp === 'golem') { const g = sp2 > 0.05 ? Math.min(1.2, sp2) : 0, s1 = Math.sin(ph * 0.8), c1 = Math.cos(ph * 0.8), stomp = Math.pow(Math.abs(c1), 6); // bước nặng: dồn trọng tâm sang chân trụ, thân lắc ngang, giậm xuống (rung), tay đung đưa ngược chân
        Q(7, 0, 0, s1 * 0.45 * g); Q(8, 0, 0, -Math.max(0, s1) * 0.7 * g); Q(9, 0, 0, -s1 * 0.45 * g); Q(10, 0, 0, -Math.max(0, -s1) * 0.7 * g); P(0, -H * 8, Math.abs(c1) * 3.5 * g - stomp * 2.5 * g + br * 0.6 - hk * 6, s1 * 3 * g);
        const up = wd * 2.6 - hk * 3.3; Q(3, -0.15, 0, up - s1 * 0.4 * g); Q(4, 0, 0, wd * 0.6 + hk * 0.2 + 0.15 * g); Q(5, 0.15, 0, up + s1 * 0.4 * g); Q(6, 0, 0, wd * 0.6 + hk * 0.2 + 0.15 * g);
        Q(0, s1 * 0.07 * g + bank, 0, 0); Q(1, -s1 * 0.05 * g, s1 * 0.1 * g, -wd * 0.25 + hk * 0.45 - hurt * 0.25 + H * 0.12 + g * 0.08); Q(2, 0, -s1 * 0.06 * g - sp0.yv * 0.03, -hk * 0.2 - g * 0.05); }
      if (sp === 'spirit') { const cast = st === 'cast' || st === 'chan'; P(0, hk * 14 - H * 8, Math.sin(bob * 2.4) * 4, 0); Q(0, bank, 0, -sp2 * 0.25 - hk * 0.2 - hurt * 0.3 + H * 0.2); Q(7, 0, 0, Math.sin(bob * 3) * 0.15 + sp2 * 0.5); Q(8, 0, 0, Math.sin(bob * 3 + 1) * 0.25 + sp2 * 0.6);
        const ar = cast ? 1.2 : wd * 0.6 + hk * 1.5; Q(3, 0, 0, ar); Q(4, 0, 0, cast ? 0.3 : 0.2); Q(5, 0, 0, cast ? 1.2 : 0.2 + Math.sin(bob * 2) * 0.1); Q(6, 0, 0, 0.3); Q(2, 0, 0, Math.sin(bob * 1.3) * 0.08 - hk * 0.1); }
      if (dead > 0) { const d = ease(dead); if (sp === 'bat' || sp === 'spirit') { bones[0].position.y -= d * (sp === 'bat' ? 40 : 30); QM(0, d * 1.4, 0, 0); if (sp === 'spirit') bones[0].scale.multiplyScalar(1 - d * 0.6); }
        else if (sp === 'slime') bones[0].scale.set(1 + d * 0.5, 1 - d * 0.8, 1 + d * 0.5); else { bones[0].quaternion.premultiply(QT.setFromEuler(EU.set(d * PI / 2, 0, 0))); bones[0].position.y -= d * (sp === 'golem' ? 30 : 30); bones[0].position.z += d * 10; } }
      mat.u.uFlash.value.set(1, 0.95, 0.9).multiplyScalar(hurt * 0.9); if (mat.u.uDis) mat.u.uDis.value = sp === 'spirit' && dead > 0 ? dead : 0; ink.visible = !!look.toon && !(f.vanish || f.gone); mesh.visible = !(f.vanish || f.gone);
      if (imat.u) imat.u.uAsp.value = (opts.stage && opts.stage.aspect) || 1; group.updateMatrixWorld(true); tipW.copy(tipL); const tb = sp === 'wolf' ? 4 : sp === 'golem' ? 4 : sp === 'spirit' ? 4 : sp === 'bat' ? 1 : 2; tipW.x -= S[tb][2]; tipW.y -= S[tb][3]; tipW.z -= S[tb][4]; tipW.applyMatrix4(bones[tb].matrixWorld);
    },
    setLook(lk) { look = lk; },
    dispose() { if (group.parent) group.parent.remove(group); mat.dispose(); imat.dispose(); skel.dispose(); } };
  return B;
}
export function beastSpecies() { return Object.keys(SP); }
