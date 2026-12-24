// Bed War – vẽ thủ tục: atlas khối 16×16, hình vật phẩm pixel, da nhân vật, biểu tượng HTML
import { TEAMS, ITEMS, TIER_COL, BLOCKS, B, woolOf } from './data.js';
import { hash3 } from './math.js';
import { itemVox } from './models.js'; // [arsenal] biểu tượng 3D từ chính mô hình voxel

const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// ---------- atlas khối ----------
// Vân 16×16 vẽ thủ tục, khớp mép (lặp liền), dùng bảng màu bậc thang thay vì nhiễu thô → sắc nét mà không lấm tấm.
export function buildAtlas() {
  const cv = mk(256, 256), ctx = cv.getContext('2d', { willReadFrequently: true });
  const img = ctx.createImageData(256, 256), D = img.data;
  const put = (tile, x, y, r, g, b, a = 255) => { x &= 15; y &= 15; const px = (tile % 16) * 16 + x, py = (tile >> 4) * 16 + y, i = (py * 256 + px) * 4; D[i] = cl(r); D[i + 1] = cl(g); D[i + 2] = cl(b); D[i + 3] = a; };
  const putc = (tile, x, y, c, a) => put(tile, x, y, c[0], c[1], c[2], a == null ? (c[3] == null ? 255 : c[3]) : a);
  const get = (tile, x, y) => { x &= 15; y &= 15; const i = (((tile >> 4) * 16 + y) * 256 + (tile % 16) * 16 + x) * 4; return [D[i], D[i + 1], D[i + 2], D[i + 3]]; };
  const N = (x, y, s) => hash3(x & 15, y & 15, s);
  // nhiễu giá trị lặp theo ô 16 px: cell = cỡ ô lưới (1,2,4,8)
  const vn = (x, y, cell, s) => {
    const n = 16 / cell, gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const h = (a, b) => hash3(((a % n) + n) % n, ((b % n) + n) % n, s * 131 + cell);
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (h(x0, y0) * (1 - sx) + h(x0 + 1, y0) * sx) * (1 - sy) + (h(x0, y0 + 1) * (1 - sx) + h(x0 + 1, y0 + 1) * sx) * sy;
  };
  const fbm = (x, y, s, w = [0.5, 0.3, 0.2]) => vn(x + 0.5, y + 0.5, 8, s) * w[0] + vn(x + 0.5, y + 0.5, 4, s + 1) * w[1] + vn(x + 0.5, y + 0.5, 2, s + 2) * w[2];
  const pal = (...hs) => hs.map(hx);
  const pick = (P, t) => P[Math.max(0, Math.min(P.length - 1, Math.floor(t * P.length)))];
  const shadeC = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const fill = (tile, fn) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = fn(x, y); if (c) putc(tile, x, y, c); } };
  // viền vát kiểu khối chế tác: sáng trên-trái, tối dưới-phải
  const bevel = (tile, k1 = 1.18, k2 = 0.72, w = 1) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = get(tile, x, y); let k = 1; if (x < w || y < w) k = k1; if (x > 15 - w || y > 15 - w) k = k2; if (k !== 1) putc(tile, x, y, shadeC(c, k), c[3]); } };

  // 0 cỏ trên: cụm lá cỏ 4 sắc + vài ngọn sáng
  const GR = pal('#4b8f35', '#59a33f', '#66b548', '#74c352', '#8ad264');
  fill(0, (x, y) => { const t = fbm(x, y, 11) * 0.75 + N(x, y, 12) * 0.25; let c = pick(GR, t * 1.05 - 0.02); if (N(x, y, 13) > 0.93) c = GR[4]; if (N(x, y, 14) < 0.05) c = GR[0]; return c; });
  // 2 đất
  const DI = pal('#6b4a30', '#7c573a', '#8b6444', '#98704d');
  fill(2, (x, y) => { const t = fbm(x, y, 21) * 0.7 + N(x, y, 22) * 0.3; return pick(DI, t); });
  for (let k = 0; k < 5; k++) { const x = (N(k, 1, 23) * 16) | 0, y = (N(k, 2, 23) * 16) | 0; putc(2, x, y, hx('#a88866')); putc(2, x + 1, y, hx('#b9997a')); putc(2, x, y + 1, hx('#5a3e28')); putc(2, x + 1, y + 1, hx('#6b4a30')); }
  // 1 cỏ cạnh: đất + mép cỏ rủ xuống không đều + bóng dưới mép
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const edge = 3 + Math.round(vn(x + 0.5, 0.5, 4, 31) * 2 + N(x, 0, 32) * 1.6);
    if (y < edge) { const t = fbm(x, y, 11) * 0.7 + N(x, y, 33) * 0.3; putc(1, x, y, y === edge - 1 ? GR[0] : pick(GR, t * 0.9 + (y === 0 ? 0.15 : 0))); }
    else putc(1, x, y, y === edge ? shadeC(get(2, x, y), 0.78) : get(2, x, y));
  }
  // 3 đá tự nhiên: mảng lớn mềm + vết nứt mảnh
  const ST = pal('#6e7178', '#7c8088', '#8a8e96', '#989ca4', '#a7abb2');
  fill(3, (x, y) => pick(ST, fbm(x, y, 41, [0.45, 0.35, 0.2]) * 1.1 - 0.05));
  for (let k = 0; k < 3; k++) { let x = N(k, 0, 42) * 16, y = N(k, 1, 42) * 16, a = N(k, 2, 42) * 6.28; for (let i = 0; i < 6; i++) { putc(3, x | 0, y | 0, shadeC(ST[0], 0.85)); putc(3, (x | 0) + 1, y | 0, ST[3]); a += (N(k, i, 43) - 0.5) * 1.4; x += Math.cos(a); y += Math.sin(a); } }
  // 4 đá khối (mua được): khối đá đẽo có viền vát + ô khắc giữa
  const RK = pal('#80858d', '#8c9199', '#979ca4', '#a2a7ae');
  fill(4, (x, y) => pick(RK, fbm(x, y, 51) * 0.6 + N(x, y, 52) * 0.4));
  bevel(4, 1.2, 0.68);
  for (let i = 3; i < 13; i++) { putc(4, i, 3, shadeC(RK[0], 0.82)); putc(4, 3, i, shadeC(RK[0], 0.82)); putc(4, i, 12, shadeC(RK[3], 1.12)); putc(4, 12, i, shadeC(RK[3], 1.12)); }
  // 5 ván gỗ: 4 tấm, vân gỗ chạy ngang, mạch nối so le, mỗi tấm sắc hơi khác
  const PL = pal('#8a5c32', '#9b6a3b', '#ab7845', '#ba8650');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const row = y >> 2, p = y & 3, joint = (row * 7 + 3) % 16; const bk = 0.94 + N(row, x < joint ? 0 : 1, 54) * 0.12;
    const grain = vn(x * 0.35 + 0.5, row * 4 + 0.5, 4, 55 + row) * 0.6 + N(x, y, 56) * 0.4; let c = pick(PL, grain);
    if (p === 3) c = shadeC(PL[0], 0.66); else if (p === 0) c = shadeC(c, 1.08);
    if (x === joint && p !== 3) c = shadeC(PL[0], 0.72);
    putc(5, x, y, shadeC(c, bk));
  }
  // 6 thân cây cạnh: vỏ có rãnh dọc; 7 mặt cắt: vòng tuổi + vỏ viền
  const BK = pal('#4a3320', '#5b3f27', '#6b4b2f', '#7a5737');
  fill(6, (x, y) => { const g = vn(x + 0.5, y * 0.25 + 0.5, 4, 61) * 0.5 + N(x, 0, 62) * 0.3 + N(x, y, 63) * 0.2; let c = pick(BK, g); if ((x + Math.round(vn(0.5, y + 0.5, 4, 64) * 2)) % 4 === 0) c = shadeC(BK[0], 0.8); return c; });
  const RG = pal('#a47a4a', '#b88b55', '#c89a62');
  fill(7, (x, y) => { if (Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) > 6.6) return pick(BK, N(x, y, 65)); const d = Math.hypot(x - 7.5, y - 7.5) + (vn(x + 0.5, y + 0.5, 4, 66) - 0.5) * 0.9; const ring = Math.floor(d * 0.85) % 2; let c = ring ? RG[1] : RG[2]; if (Math.floor(d * 0.85) !== Math.floor((d + 0.45) * 0.85)) c = shadeC(RG[0], 0.86); if (d < 1) c = shadeC(RG[0], 0.9); return shadeC(c, 0.97 + N(x, y, 67) * 0.06); });
  // 8 lá: chùm lá 4 sắc, lỗ thủng thưa
  const LF = pal('#2f6a2a', '#3b7d32', '#4a913b', '#5ea547');
  fill(8, (x, y) => { const k = vn(x + 0.5, y + 0.5, 2, 81); const h = N(x, y, 82); if (h < 0.025 && k < 0.5) return [0, 0, 0, 0]; let c = pick(LF, k * 0.7 + h * 0.3); if (h > 0.92) c = shadeC(LF[3], 1.15); return c; });
  // 9 cát: hạt mịn + gợn sóng nhẹ
  const SA = pal('#d8be84', '#e0c78f', '#e7d09b', '#eed9a8');
  fill(9, (x, y) => { const w = Math.sin((x * 0.5 + y + vn(x + 0.5, y + 0.5, 8, 91) * 3) * 1.1) * 0.12; return pick(SA, N(x, y, 92) * 0.55 + w + 0.25); });
  // 10/11 sa thạch (khối chịu nổ): đá vàng nhạt rỗ nhỏ, cạnh vát, mặt bên có dải
  const SS = pal('#cdb57c', '#d8c088', '#e1ca94', '#e9d3a0');
  fill(10, (x, y) => { let c = pick(SS, fbm(x, y, 101) * 0.6 + N(x, y, 102) * 0.4); if (N(x, y, 103) > 0.94) c = shadeC(SS[0], 0.8); return c; });
  bevel(10, 1.1, 0.8);
  fill(11, (x, y) => { let c = pick(SS, fbm(x, y, 111) * 0.6 + N(x, y, 112) * 0.4); if (N(x, y, 113) > 0.95) c = shadeC(SS[0], 0.8); if (y === 0) c = shadeC(c, 1.12); if (y === 3 || y === 15) c = shadeC(SS[0], 0.78); if (y === 4) c = shadeC(c, 1.08); return c; });
  // 12 hắc ngọc: đen tím, mặt kính có vệt sáng tím chéo
  const OB = pal('#160f26', '#1f1535', '#291c45', '#342456');
  fill(12, (x, y) => { let c = pick(OB, fbm(x, y, 121) * 0.75 + N(x, y, 122) * 0.25); const v = vn(x + 0.5, y + 0.5, 4, 123); if (v > 0.66) c = mixC(c, hx('#7446c4'), Math.min(1, (v - 0.66) * 2.4)); const st = (x - y + 32) % 11; if (st === 0 && v > 0.4) c = mixC(c, hx('#b48cff'), 0.55); if (N(x, y, 124) > 0.97) c = hx('#c7a8ff'); return c; });
  // 13 kính: khung góc + vệt phản chiếu, gần trong suốt
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const f = x === 0 || y === 0 || x === 15 || y === 15; const corner = (x < 3 || x > 12) && (y < 3 || y > 12) && f;
    const st = (x + y === 9 || x + y === 10 || x + y === 13) && x > 1 && y > 1 && x < 14 && y < 14;
    put(13, x, y, f ? 196 : 222, f ? 228 : 242, f ? 240 : 255, corner ? 255 : f ? 200 : st ? 150 : 38);
  }
  // 14 lõi đảo (đá gốc): hỗn độn tối
  const CO = pal('#2c2c33', '#3c3c45', '#4d4d57', '#62626d');
  fill(14, (x, y) => pick(CO, vn(x + 0.5, y + 0.5, 2, 141) * 0.6 + N(x, y, 142) * 0.4));
  // 16..19 len đội + 30 len trắng: mũi đan chữ V thành hàng, mềm
  // [tgB] len: sợi xoăn mềm (mỗi ô 2×2 là một búi sợi chéo sáng/tối), mảng bông lớn rất nhẹ, mép khối hơi tối như len dày → mềm mại, không ra vảy
  const wool = (tile, col) => {
    const b = hx(col), lum = (b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11) / 255;
    const amp = lum > 0.8 ? 0.7 : 1; // len trắng/sáng: giảm tương phản để không lấm tấm
    fill(tile, (x, y) => {
      const cx = x >> 1, cy = y >> 1, h = N(cx + (cy & 1) * 3, cy, tile * 5 + 1), d = h < 0.5 ? (x & 1) === (y & 1) : (x & 1) !== (y & 1);
      let k = 0.95 + (fbm(x, y, tile * 3 + 7, [0.6, 0.4, 0]) - 0.5) * 0.16 + (d ? 0.09 : -0.055);
      const s = N(x, y, tile * 11); if (s > 0.955) k += 0.08; else if (s < 0.05) k -= 0.1;
      if (x === 0 || y === 0) k += 0.03; if (x === 15 || y === 15) k -= 0.07;
      k = 1 + (k - 1) * amp;
      const c = shadeC(b, k); if (k < 1) { const g = (c[0] + c[1] + c[2]) / 3; return mixC(c, [c[0] * 1.06 - g * 0.06, c[1] * 1.06 - g * 0.06, c[2] * 1.06 - g * 0.06], 0.6); } return c;
    });
  };
  TEAMS.forEach((t) => wool(BLOCKS[t.wool].t[0], t.col)); wool(30, '#e9ecef');
  // 20 tuyết trên, 21 tuyết cạnh
  // [tgB] tuyết: gờ đụn mềm ánh lam ở chỗ trũng + hạt lấp lánh (trước đây gần như trắng phẳng, cháy sáng dưới nắng)
  const SN = pal('#c6d4e8', '#d3dfee', '#dfe8f3', '#e9f0f8', '#f2f7fc', '#fbfdff');
  fill(20, (x, y) => { const t = fbm(x, y, 201, [0.55, 0.3, 0.15]) * 0.75 + N(x, y, 202) * 0.25; let c = pick(SN, t * 1.15 - 0.08); const sp = N(x, y, 203); if (sp > 0.965) c = [255, 255, 255]; else if (sp < 0.02) c = hx('#b8c8e0'); return c; });
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const edge = 4 + Math.round(vn(x + 0.5, 0.5, 4, 211) * 2 + N(x, 0, 212) * 1.2); if (y < edge) putc(21, x, y, get(20, x, y)); else putc(21, x, y, y === edge ? shadeC(get(2, x, y), 0.8) : get(2, x, y)); }
  // 22 băng: xanh nhạt, vệt nứt trắng chéo
  const IC = pal('#86b9ea', '#93c4f0', '#a2cff5', '#b2dafa');
  fill(22, (x, y) => { let c = pick(IC, fbm(x, y, 221) * 0.8 + N(x, y, 222) * 0.2); const d = (x * 2 + y + 16) % 13; if (d === 0) c = hx('#e4f4ff'); if (d === 1) c = shadeC(c, 1.06); return c; });
  // 23/24 bazan: mặt trên lục giác mờ, cạnh cột dọc
  const BA = pal('#3e3a44', '#4a4551', '#56505e', '#625b6b');
  { const seeds = []; for (let k = 0; k < 6; k++) seeds.push([N(k, 0, 233) * 16, N(k, 1, 233) * 16, k]);
    fill(23, (x, y) => { let d1 = 1e9, d2 = 1e9, id = 0; for (const [sx, sy, k] of seeds) for (let ox = -16; ox <= 16; ox += 16) for (let oy = -16; oy <= 16; oy += 16) { const d = Math.hypot(x + 0.5 - sx - ox, y + 0.5 - sy - oy); if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d; } if (d2 - d1 < 1.1) return shadeC(BA[0], 0.75); const c = pick(BA, 0.25 + N(id, 3, 234) * 0.5 + (N(x, y, 232) - 0.5) * 0.3); return d2 - d1 < 2 ? shadeC(c, 1.1) : c; }); }
  fill(24, (x, y) => { const c = pick(BA, vn(x + 0.5, y * 0.2 + 0.5, 4, 241) * 0.6 + N(x, y, 242) * 0.4); return x % 5 === 0 ? shadeC(BA[0], 0.78) : x % 5 === 1 ? shadeC(c, 1.08) : c; });
  // 25 đá nham phát sáng: đá tối, khe dung nham cam vàng
  fill(25, (x, y) => { const v = vn(x + 0.5, y + 0.5, 4, 251) * 0.7 + vn(x + 0.5, y + 0.5, 2, 252) * 0.3; const crack = Math.abs(v - 0.5); return crack < 0.05 ? hx('#ffd060') : crack < 0.1 ? hx('#ff8a20') : crack < 0.14 ? hx('#b8401a') : pick(pal('#2a1414', '#361a18', '#42201c'), N(x, y, 253)); });
  // 26/27 bệ máy phát: kim loại rãnh
  const MT = pal('#5a606c', '#646b78', '#6f7684');
  fill(26, (x, y) => { const e = x < 2 || y < 2 || x > 13 || y > 13; const g = (x === 5 || x === 10 || y === 5 || y === 10) && !e; return e ? shadeC(pick(MT, N(x, y, 261)), 1.3) : g ? shadeC(MT[0], 0.7) : pick(MT, N(x, y, 262) * 0.6 + 0.2); });
  bevel(26, 1.1, 0.75);
  fill(27, (x, y) => y < 2 ? shadeC(MT[2], 1.35) : y > 13 ? shadeC(MT[0], 0.7) : (x % 4 === 1 && y > 4 && y < 12) ? (y === 5 || y === 11 ? hx('#2aa8c8') : hx('#6ff0ff')) : pick(MT, N(x, y, 271)));
  // 28 gạch đá: viên so le, vữa tối, cạnh sáng
  const BR = pal('#767a80', '#82868c', '#8e9298');
  fill(28, (x, y) => { const row = y >> 2, off = (row & 1) * 4, bx = (x + off) & 7, by = y & 3; if (by === 3 || bx === 7) return shadeC(BR[0], 0.62); let c = pick(BR, N((x + off) >> 3, row, 281) * 0.5 + N(x, y, 282) * 0.5); if (by === 0 || bx === 0) c = shadeC(c, 1.12); if (by === 2) c = shadeC(c, 0.92); return c; });
  // 29 mỏ pha lê: đá + tinh thể xanh lam có điểm sáng
  fill(29, (x, y) => { const k = vn(x + 0.5, y + 0.5, 2, 291); if (k > 0.66) { const t = (k - 0.66) * 3; return t > 0.7 ? hx('#e6fdff') : t > 0.35 ? hx('#5ee9ff') : hx('#1f8fb0'); } return pick(pal('#3e4656', '#4a5364', '#566073'), N(x, y, 292)); });
  // 31 bẫy gai (mặt trên)
  fill(31, (x, y) => { const sx = x & 3, sy = y & 3; if ((sx === 1 || sx === 2) && (sy === 1 || sy === 2)) return sx === 1 && sy === 1 ? hx('#eef1f4') : sx === 2 && sy === 2 ? hx('#7a8088') : hx('#b8bec6'); return pick(pal('#4c5058', '#555a62'), N(x, y, 311)); });
  // 32/33 đá rêu
  fill(32, (x, y) => { const m = vn(x + 0.5, y + 0.5, 4, 321) * 0.7 + N(x, y, 322) * 0.3; return m > 0.45 ? pick(GR, (m - 0.45) * 1.6) : get(3, x, y); });
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const edge = 2 + Math.round(vn(x + 0.5, 0.5, 4, 331) * 4); const m = y < edge || (y < edge + 3 && N(x, y, 332) > 0.7); putc(33, x, y, m ? pick(GR, N(x, y, 333) * 0.6) : get(3, x, y)); }
  // 34 đèn đá: khối phát sáng ấm có lõi
  fill(34, (x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); const v = vn(x + 0.5, y + 0.5, 4, 341); if (d > 6.5) return hx('#b07a2a'); return v > 0.6 ? hx('#fff6cf') : v > 0.4 ? hx('#ffe08a') : hx('#f0b850'); });
  // 35 mỏ ngọc lục
  fill(35, (x, y) => { const k = vn(x + 0.5, y + 0.5, 2, 351); if (k > 0.68) { const t = (k - 0.68) * 3.2; return t > 0.7 ? hx('#c8ffdc') : t > 0.35 ? hx('#38e07b') : hx('#14904a'); } return pick(pal('#3c4842', '#47544d', '#526158'), N(x, y, 352)); });
  // 36 khối sắt / 37 khối vàng: tấm kim loại bóng có rãnh
  const metal = (tile, P) => { fill(tile, (x, y) => { let c = pick(P, 0.35 + (vn(x + 0.5, y + 0.5, 8, tile) - 0.5) * 0.5 + (x + y < 12 ? 0.15 : 0)); if (y === 7 && x > 1 && x < 14) c = shadeC(P[0], 0.85); if (y === 8 && x > 1 && x < 14) c = shadeC(P[3], 1.05); return c; }); bevel(tile, 1.15, 0.7); };
  metal(36, pal('#b9c0c9', '#ccd2da', '#dde2e8', '#eef1f5')); metal(37, pal('#e3a91c', '#f2be2e', '#fbd04a', '#ffe27a'));
  // 38 mây đặc
  fill(38, (x, y) => pick(pal('#e8edf4', '#f0f4f8', '#f8fafc'), fbm(x, y, 381)));
  // 40..47 vết nứt: các tia nứt từ tâm lan dần ra (đen trong suốt)
  for (let s = 0; s < 8; s++) {
    fill(40 + s, () => [0, 0, 0, 0]);
    const rays = 3 + s; const len = 2 + s * 1.15;
    for (let k = 0; k < rays; k++) { let x = 7.5 + (N(k, 9, 401) - 0.5) * 2, y = 7.5 + (N(k, 8, 401) - 0.5) * 2, a = k / rays * 6.283 + N(k, 0, 402) * 0.8; for (let i = 0; i < len; i++) { put(40 + s, x | 0, y | 0, 18, 14, 12, 210); if (i > 1 && N(k, i, 404) > 0.75) put(40 + s, (x | 0) + 1, y | 0, 18, 14, 12, 150); a += (N(k, i, 403) - 0.5) * 0.9; x += Math.cos(a); y += Math.sin(a); if (x < 0 || y < 0 || x > 15.9 || y > 15.9) break; } }
  }
  // 48/49 thùng nổ: cạnh sọc cảnh báo, trên có ngòi
  fill(48, (x, y) => { if (y >= 6 && y <= 9) return ((x + y) >> 1) % 2 ? hx('#26262c') : hx('#f5c82a'); if (y === 5 || y === 10) return hx('#5a1410'); const c = pick(pal('#a8302a', '#b8382f', '#c64036'), N(x, y, 481) * 0.5 + vn(x + 0.5, y + 0.5, 4, 482) * 0.5); return (x === 0 || x === 15) ? shadeC(c, 0.7) : y === 0 ? shadeC(c, 1.15) : y === 15 ? shadeC(c, 0.7) : c; });
  fill(49, (x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 2.2) return hx('#2a2a2e'); if (d < 3) return hx('#d9d2c0'); const c = pick(pal('#a02c26', '#b0342d', '#be3c34'), N(x, y, 491)); return (x === 0 || y === 0 || x === 15 || y === 15) ? shadeC(c, 0.7) : c; });
  // 50..53 chăn giường theo đội (sọc chần bông), 54 gối
  TEAMS.forEach((t, i) => { const b = hx(t.col); fill(t.sheet, (x, y) => { let k = 1 + (N(x, y, 501 + i) - 0.5) * 0.06; if (x === 1 || x === 14) k = 0.72; else if ((y % 5) === 2) k = 1.16; else if ((y % 5) === 3) k = 0.9; return shadeC(b, k); }); });
  fill(54, (x, y) => (x === 0 || x === 15 || y === 0 || y === 15) ? hx('#d4d6d0') : shadeC(hx('#f4f4ee'), 1 - Math.hypot(x - 7.5, y - 7.5) * 0.012));
  // ---------- [world] ô vân bản đồ mới (56..103) ----------
  {
    const clear = (tile) => fill(tile, () => [0, 0, 0, 0]);
    // 64 nước chảy: sọc dọc xanh + bọt trắng (cuộn dọc trong shader)
    const WA = pal('#2f7fd6', '#3a90e4', '#4aa3ef', '#62b8f6', '#8fd3ff');
    fill(64, (x, y) => { const s = vn(x * 2 + 0.5, y * 0.35 + 0.5, 4, 641) * 0.7 + N(x, 0, 642) * 0.3; let c = pick(WA, s); if (s > 0.78) c = hx('#d8f3ff'); if (x % 5 === 0) c = shadeC(c, 0.9); return c; });
    // 65 dung nham chảy: cam vàng nóng + mảng nguội đỏ sẫm
    fill(65, (x, y) => { const v = vn(x + 0.5, y * 0.5 + 0.5, 4, 651) * 0.65 + vn(x + 0.5, y + 0.5, 2, 652) * 0.35; return v > 0.62 ? hx('#fff1a0') : v > 0.48 ? hx('#ffb028') : v > 0.34 ? hx('#ff6a14') : hx('#b8300e'); });
    // 66..68 hoa: thân lá xanh + cánh màu; 69 cỏ cao; 70 nấm sáng; 71 cụm pha lê; 72 bụi khô; 73 kẹo mút
    const stem = (tile, h0) => { for (let y = h0; y < 16; y++) { putc(tile, 7, y, hx('#3f8a32')); if (y > 11 && N(y, 1, tile) > 0.4) putc(tile, 8, y, hx('#4d9e3a')); } putc(tile, 6, 12, hx('#5fb043')); putc(tile, 5, 11, hx('#5fb043')); putc(tile, 9, 13, hx('#5fb043')); putc(tile, 10, 12, hx('#6cc04d')); };
    const flower = (tile, petal, center) => { clear(tile); stem(tile, 7); const P = hx(petal), C = hx(center); for (const [dx, dy] of [[0, -2], [-2, 0], [2, 0], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [-1, 0], [1, 0], [0, 1]]) putc(tile, 7 + dx, 5 + dy, shadeC(P, 0.9 + (dy < 0 ? 0.2 : 0))); putc(tile, 7, 5, C); putc(tile, 8, 4, shadeC(P, 1.25)); };
    flower(66, '#e8413e', '#ffd84a'); flower(67, '#ffd23a', '#e07b16'); flower(68, '#5d8bff', '#f4f6ff');
    clear(69); for (let k = 0; k < 7; k++) { let x = 2 + k * 2 + (N(k, 0, 691) * 2 | 0), top = 3 + (N(k, 1, 691) * 7 | 0); for (let y = 15; y >= top; y--) { const lean = Math.round((15 - y) * (N(k, 2, 691) - 0.5) * 0.35); putc(69, x + lean, y, pick(GR, 0.2 + (15 - y) / 16)); } }
    clear(70); for (const [cx, cy, r] of [[5, 9, 3], [11, 11, 2.2]]) { for (let y = cy; y < 16; y++) putc(70, cx, y, hx('#e8e2cf')); for (let y = -r; y <= 0; y++) for (let x = -r - 1; x <= r + 1; x++) if (x * x / ((r + 1) * (r + 1)) + y * y / (r * r) <= 1) putc(70, cx + x, cy + y, y === 0 ? hx('#46d7a8') : (N(x, y, 701) > 0.7 ? hx('#d8fff0') : hx('#5af0c0'))); }
    clear(71); for (const [cx, w0, top, col] of [[7, 2, 1, '#7ef3ff'], [3, 1, 6, '#b07bff'], [12, 1, 5, '#5ee9ff']]) for (let y = top; y < 16; y++) { const w = Math.min(w0, (y - top) * 0.6); for (let x = -Math.ceil(w); x <= Math.ceil(w); x++) putc(71, cx + x, y, x < 0 ? shadeC(hx(col), 1.2) : x > 0 ? shadeC(hx(col), 0.75) : (y - top) < 2 ? hx('#ffffff') : hx(col)); }
    clear(72); { const br = (x, y, a, n) => { for (let i = 0; i < n; i++) { putc(72, x | 0, y | 0, hx(i < 2 ? '#6b4a2c' : '#8f6a3f')); x += Math.cos(a); y -= Math.sin(a); a += (N(i, n, 721) - 0.5) * 0.8; if (i === 3) br(x, y, a + 0.7, n - 4); } }; br(7, 15, 1.4, 9); br(8, 15, 2.0, 8); br(8, 15, 0.9, 8); }
    clear(73); for (let y = 8; y < 16; y++) putc(73, 7, y, hx('#f6f2ea')); for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 4.5); if (d < 4.4) { const a = Math.atan2(y - 4.5, x - 7.5) + d * 0.9; putc(73, x, y, (Math.floor(a / 1.05 + 6) % 2) ? hx('#ff5fa8') : hx('#fff4fa')); } }
    // 74 đường lát đá cuội
    { const seeds = []; for (let k = 0; k < 9; k++) seeds.push([N(k, 0, 741) * 16, N(k, 1, 741) * 16, k]);
      fill(74, (x, y) => { let d1 = 1e9, d2 = 1e9, id = 0; for (const [sx, sy, k] of seeds) for (let ox = -16; ox <= 16; ox += 16) for (let oy = -16; oy <= 16; oy += 16) { const d = Math.hypot(x + 0.5 - sx - ox, y + 0.5 - sy - oy); if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d; } if (d2 - d1 < 1) return hx('#67625a'); const c = pick(pal('#8a857c', '#979288', '#a39e93', '#b0aa9e'), N(id, 2, 742) * 0.7 + N(x, y, 743) * 0.3); return d1 < 1.6 ? shadeC(c, 1.1) : c; }); }
    // 75 cẩm thạch trắng có vân xám, 76 cột rãnh dọc
    fill(75, (x, y) => { const v = Math.abs(vn(x + 0.5 + y * 0.6, y + 0.5, 4, 751) - 0.5); let c = pick(pal('#e6e2da', '#eeeae3', '#f5f2ec', '#fbf9f5'), N(x, y, 752) * 0.6 + 0.3); if (v < 0.04) c = hx('#b9b4ad'); else if (v < 0.07) c = hx('#d3cec6'); return c; }); bevel(75, 1.04, 0.86);
    fill(76, (x, y) => { const f = x % 4; let c = get(75, x, y); if (f === 0) c = shadeC(c, 0.8); else if (f === 1) c = shadeC(c, 1.06); if (y < 2 || y > 13) c = y === 0 || y === 15 ? hx('#d9b44a') : get(75, x, y); return c; });
    // 77 ngói: vảy so le
    fill(77, (x, y) => { const row = y >> 2, off = (row & 1) * 2, sx = (x + off) & 3, sy = y & 3; let c = pick(pal('#3c4f6a', '#465b78', '#506686'), N((x + off) >> 2, row, 771)); if (sy === 3) c = shadeC(c, 0.62); else if (sx === 0) c = shadeC(c, 0.8); else if (sy === 0) c = shadeC(c, 1.18); return c; });
    // 78/79 đất nung dải ngang
    fill(78, (x, y) => { const b = Math.floor((y + vn(x + 0.5, 0.5, 8, 781) * 2) / 4) % 2; return shadeC(hx(b ? '#b5553a' : '#a24a33'), 0.94 + N(x, y, 782) * 0.12); });
    fill(79, (x, y) => { const b = Math.floor((y + vn(x + 0.5, 0.5, 8, 791) * 2) / 3) % 3; return shadeC(hx(b === 0 ? '#d98a45' : b === 1 ? '#e7a35a' : '#c97a3c'), 0.94 + N(x, y, 792) * 0.12); });
    // 80/81 đất nấm (tím xám, đốm sáng), cạnh rủ
    const MY = pal('#5e4a6e', '#6b5580', '#786290', '#8a74a4');
    fill(80, (x, y) => { let c = pick(MY, fbm(x, y, 801) * 0.7 + N(x, y, 802) * 0.3); if (N(x, y, 803) > 0.95) c = hx('#c8f6e4'); return c; });
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const edge = 3 + Math.round(vn(x + 0.5, 0.5, 4, 811) * 3); putc(81, x, y, y < edge ? get(80, x, y) : y === edge ? shadeC(get(2, x, y), 0.75) : get(2, x, y)); }
    // 82 mũ nấm đỏ chấm trắng, 85 mũ lam phát sáng, 83 thân, 84 mặt cắt/đáy mũ
    fill(82, (x, y) => { const s = vn(x + 0.5, y + 0.5, 4, 821); if (s > 0.68) return hx(s > 0.75 ? '#fff8ec' : '#efe2cf'); return pick(pal('#b8242a', '#c92e30', '#d83a36', '#e44c40'), fbm(x, y, 822)); });
    fill(85, (x, y) => { const s = vn(x + 0.5, y + 0.5, 4, 851); if (s > 0.7) return hx('#e6fdff'); return pick(pal('#2a62c8', '#3474dc', '#418aec', '#5aa6f6'), fbm(x, y, 852)); });
    fill(83, (x, y) => { const g = vn(x + 0.5, y * 0.3 + 0.5, 4, 831); return pick(pal('#d8d0bc', '#e2dbc8', '#ebe5d4', '#f3eee2'), g * 0.7 + N(x, y, 832) * 0.3); });
    fill(84, (x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); const a = Math.atan2(y - 7.5, x - 7.5); return (Math.floor(a * 5) % 2 && d > 2) ? hx('#cfc3a8') : hx('#e6dcc4'); });
    // 86 đồng thau có đinh tán, 87 đồng xanh rỉ, 88 bánh răng, 89 gạch đỏ, 90 ống đồng
    const BRS = pal('#9c6f22', '#b5852c', '#c99a3a', '#dcb253');
    fill(86, (x, y) => { let c = pick(BRS, 0.3 + (vn(x + 0.5, y + 0.5, 8, 861) - 0.5) * 0.6 + (x + y < 14 ? 0.15 : 0)); if ((x === 2 || x === 13) && (y === 2 || y === 13)) c = hx('#ffe29a'); return c; }); bevel(86, 1.2, 0.68);
    fill(87, (x, y) => { const v = vn(x + 0.5, y + 0.5, 4, 871) * 0.7 + N(x, y, 872) * 0.3; return v > 0.55 ? pick(pal('#3f9c86', '#52b49a', '#6fcdb0'), (v - 0.55) * 2.2) : pick(pal('#9a5a30', '#b06a3a', '#c27b47'), v * 1.6); }); bevel(87, 1.12, 0.75);
    fill(88, (x, y) => { const d = Math.hypot(x - 7.5, y - 7.5), a = Math.atan2(y - 7.5, x - 7.5); const tooth = Math.cos(a * 8) > 0.2; if (d < 2) return hx('#3a2a14'); if (d < 5.2 || (d < 7 && tooth)) return shadeC(pick(BRS, 0.6), d < 3 ? 1.2 : 1 + (Math.cos(a - 2.3) * 0.15)); return shadeC(get(86, x, y), 0.7); });
    fill(89, (x, y) => { const row = y >> 2, off = (row & 1) * 4, bx = (x + off) & 7, by = y & 3; if (by === 3 || bx === 7) return hx('#cfc6b4'); return shadeC(pick(pal('#8e3426', '#a23d2c', '#b44a35'), N((x + off) >> 3, row, 891) * 0.6 + N(x, y, 892) * 0.4), by === 0 ? 1.1 : 1); });
    fill(90, (x, y) => { const k = 0.7 + Math.sin((x / 15) * Math.PI) * 0.5; let c = shadeC(BRS[2], k); if (y === 0 || y === 1 || y === 14 || y === 15) c = shadeC(BRS[0], k * 1.1); return c; });
    // 91 kem phủ (hồng, rắc cốm), 92 cạnh bánh có kem chảy, 93 bánh xốp
    const SPR = ['#ffe15a', '#5fd7ff', '#8cff7a', '#ffffff', '#b07bff'];
    fill(91, (x, y) => { let c = pick(pal('#ff9ccc', '#ffaad4', '#ffb9dc', '#ffc8e4'), fbm(x, y, 911)); const s = N(x, y, 912); if (s > 0.93) c = hx(SPR[(N(x, y, 913) * 5) | 0]); return c; });
    fill(93, (x, y) => { let c = pick(pal('#e8b86a', '#efc47a', '#f4ce88', '#f8d898'), N(x, y, 931) * 0.5 + vn(x + 0.5, y + 0.5, 2, 932) * 0.5); if (N(x, y, 933) > 0.9) c = shadeC(c, 0.85); return c; });
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const drip = 3 + Math.round(vn(x + 0.5, 0.5, 4, 921) * 5 + (N(x, 0, 922) > 0.8 ? 3 : 0)); putc(92, x, y, y < drip ? get(91, x, y) : y === drip ? shadeC(get(93, x, y), 0.8) : get(93, x, y)); }
    // 94 sô-cô-la thanh, 95 kẹo sọc chéo, 96 mặt kẹo xoắn
    fill(94, (x, y) => { const e = (x & 7) === 0 || (y & 7) === 0, e2 = (x & 7) === 7 || (y & 7) === 7; return e ? hx('#7a4a2c') : e2 ? hx('#3e2212') : pick(pal('#55301b', '#5d3520', '#663b24'), N(x, y, 941)); });
    fill(95, (x, y) => ((x + y) >> 2) % 2 ? shadeC(hx('#e8323c'), 0.95 + N(x, y, 951) * 0.1) : shadeC(hx('#fbf6f0'), 0.96 + N(x, y, 952) * 0.06));
    fill(96, (x, y) => { const d = Math.hypot(x - 7.5, y - 7.5), a = Math.atan2(y - 7.5, x - 7.5) + d * 0.7; return (Math.floor(a / 1.05 + 6) % 2) ? hx('#e8323c') : hx('#fbf6f0'); });
    // 97/98 neon: khung tối + ống sáng
    const neon = (tile, c1, c2) => fill(tile, (x, y) => { const e = Math.min(x, y, 15 - x, 15 - y); if (e === 0) return hx('#1a1628'); if (e === 1) return hx(c2); if (e === 2) return hx('#ffffff'); return shadeC(hx(c1), 0.55 + vn(x + 0.5, y + 0.5, 8, tile) * 0.25); });
    neon(97, '#1aa7c8', '#6ff4ff'); neon(98, '#b0287e', '#ff7ad8');
    // 99 đèn lồng: khung sắt đen + kính sáng ấm; 100 nắp
    fill(99, (x, y) => { if (x < 2 || x > 13 || y < 1 || y > 14 || x === 7 || x === 8) return hx('#2c2a30'); const d = Math.hypot(x - 7.5, y - 8); return d < 3 ? hx('#fff4c8') : d < 5 ? hx('#ffd36a') : hx('#f0a33a'); });
    fill(100, (x, y) => (x < 2 || x > 13 || y < 2 || y > 13) ? hx('#3a383e') : hx('#4a474f'));
    // 101 lá hoa đào, 102 lá kim, 103 lá vàng
    const leaves = (tile, P, hole, s) => fill(tile, (x, y) => { const k = vn(x + 0.5, y + 0.5, 2, s); const h = N(x, y, s + 1); if (h < hole && k < 0.5) return [0, 0, 0, 0]; let c = pick(P, k * 0.7 + h * 0.3); if (h > 0.93) c = shadeC(P[P.length - 1], 1.12); return c; });
    leaves(101, pal('#d86c9c', '#e884b0', '#f29cc2', '#fbb8d4'), 0.015, 1011);
    leaves(102, pal('#1f4a2e', '#275a37', '#2f6a40', '#3a7a4a'), 0.012, 1021);
    leaves(103, pal('#c9861c', '#dc9e26', '#ecb835', '#f8d258'), 0.015, 1031);
  }
  // 254 bóng tròn mờ
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5) / 8; put(254, x, y, 0, 0, 0, cl(Math.max(0, 1 - d) * 1.6 * 150)); }
  // 255 trắng tinh (cho mô hình tô màu theo đỉnh)
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(255, x, y, 255, 255, 255);
  ctx.putImageData(img, 0, 0);
  return cv;
}
export function tileCanvas(atlas, tile) { const c = mk(16, 16); c.getContext('2d').drawImage(atlas, (tile % 16) * 16, (tile >> 4) * 16, 16, 16, 0, 0, 16, 16); return c; }

// ---------- hình vật phẩm 16×16 ----------
// trả về mảng 256 màu [r,g,b,a] (null = trống)
export function sprite(id, team = 0) {
  const it = ITEMS[id]; const P = new Array(256).fill(null);
  const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < 16 && y < 16) P[y * 16 + x] = typeof col === 'string' ? hx(col) : col; };
  const line = (x0, y0, x1, y1, col) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), col); };
  const shade = (h, k) => { const c = hx(h); return [cl(c[0] * k), cl(c[1] * k), cl(c[2] * k)]; };
  const wood = '#8a5a2b', woodD = '#5e3b1a';
  const s = it ? it.sprite : id;
  const tier = it && it.tier != null ? it.tier : 2;
  const tc = TIER_COL[tier] || '#ccc';
  switch (s) {
    case 'sword': {
      for (let i = 0; i < 9; i++) { set(5 + i, 10 - i, tc); set(6 + i, 10 - i, shade(tc, 0.72)); set(5 + i, 9 - i, shade(tc, 1.18)); }
      set(14, 1, shade(tc, 1.2)); line(2, 9, 6, 13, '#4a3a2a'); line(3, 9, 6, 12, '#d9a440'); line(1, 14, 4, 11, wood); set(0, 15, '#d9a440'); set(1, 15, woodD);
      break; }
    case 'spear': {
      line(1, 14, 11, 4, wood); line(2, 14, 11, 5, woodD); for (let i = 0; i < 4; i++) { set(11 + i, 4 - i, '#dfe6ee'); set(12 + i, 4 - i, '#9aa4b0'); set(11 + i, 3 - i, '#ffffff'); }
      set(10, 3, '#9aa4b0'); set(12, 5, '#9aa4b0'); set(5, 10, '#d04040'); set(6, 9, '#d04040'); break; }
    case 'baxe': case 'axe': {
      const big = s === 'baxe'; line(2, 14, 11, 5, wood); line(3, 14, 12, 5, woodD);
      const hc = big ? '#c8d0da' : tc; const r = big ? 5 : 3;
      for (let y = -r; y <= r; y++) for (let x = 0; x <= r; x++) if (x * x * 0.6 + y * y * 0.8 <= r * r * 0.9) set(9 + x - (y > 0 ? 0 : 0), 4 + y + 0, x === r - 1 || x === r ? shade(hc, 1.15) : hc);
      if (big) { for (let y = -3; y <= 3; y++) set(7, 6 + y, '#8a929c'); } break; }
    case 'pick': {
      line(2, 14, 10, 6, wood); line(3, 14, 11, 6, woodD);
      for (let i = 0; i < 6; i++) { set(4 + i, 2 + (i > 3 ? i - 3 : 0) * 0 + Math.round(Math.abs(i - 2.5) * 0.5), tc); }
      line(3, 3, 7, 1, tc); line(7, 1, 12, 1, tc); line(12, 1, 14, 5, tc); line(13, 2, 14, 6, shade(tc, 0.7)); line(3, 4, 7, 2, shade(tc, 0.75)); line(8, 2, 12, 2, shade(tc, 0.8)); set(10, 4, '#555'); set(9, 5, '#555'); break; }
    case 'shears': {
      line(3, 12, 11, 4, '#e8ecf0'); line(4, 12, 12, 4, '#a8b0b8'); line(3, 4, 11, 12, '#d8dde2'); line(4, 4, 12, 12, '#98a0a8');
      for (const [cx, cy] of [[3, 13], [12, 13]]) { set(cx - 1, cy, '#d04040'); set(cx + 1, cy, '#d04040'); set(cx, cy - 1, '#d04040'); set(cx, cy + 1, '#d04040'); } break; }
    case 'stick': { line(2, 14, 13, 3, '#c98a3e'); line(3, 14, 14, 3, '#8a5a2b'); set(13, 2, '#ffe070'); set(14, 2, '#ffe070'); set(12, 3, '#ffe070'); break; }
    case 'hammer': { line(3, 14, 9, 8, wood); line(4, 14, 10, 8, woodD); for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) { const px = 7 + x - (y >> 1), py = 1 + y + (x >> 1); set(px, py, (x === 0 || y === 0) ? '#9fe7ff' : (x === 7 || y === 5) ? '#3a5f8a' : '#5f9fd6'); } set(10, 4, '#ffff88'); set(11, 4, '#ffff88'); break; }
    case 'bow': {
      for (let i = 0; i < 13; i++) { const t = i / 12, x = 3 + Math.round(Math.sin(t * Math.PI) * 9 * 0.7) + Math.round(t * 9), y = 13 - Math.round(t * 12); set(x, y, i % 4 === 0 ? woodD : wood); }
      line(3, 13, 12, 1, '#eeeeee'); break; }
    case 'xbow': {
      line(2, 13, 10, 5, wood); line(3, 13, 11, 5, woodD); line(4, 3, 12, 11, '#6a6e76'); line(5, 3, 13, 11, '#4a4e56'); line(4, 4, 7, 8, '#ddd'); line(8, 8, 12, 12, '#ddd'); set(11, 4, '#e9eef4'); set(12, 3, '#ffffff'); break; }
    case 'arrow': { line(2, 13, 12, 3, '#a07040'); set(13, 2, '#e9eef4'); set(12, 2, '#b0b8c0'); set(13, 3, '#b0b8c0'); set(14, 1, '#ffffff'); set(1, 13, '#f0f0f0'); set(2, 14, '#f0f0f0'); set(1, 14, '#ff5050'); set(3, 14, '#f0f0f0'); set(1, 12, '#f0f0f0'); break; }
    case 'fireball': { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 8.5); if (d < 5.5) set(x, y, d < 2 ? '#fff6a0' : d < 3.5 ? '#ffb02e' : '#ff5a1f'); else if (d < 6.5 && hash3(x, y, 9) > 0.5) set(x, y, '#d02a10'); } set(7, 1, '#ff8a20'); set(8, 2, '#ffb02e'); set(6, 2, '#ff5a1f'); break; }
    case 'bomb': { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 9); if (d < 5) set(x, y, (x < 6 && y < 8) ? '#5a5f6e' : '#262833'); } set(10, 4, '#8a6a40'); set(11, 3, '#8a6a40'); set(12, 2, '#ffd040'); set(13, 1, '#ff7020'); set(12, 1, '#fff0a0'); break; }
    case 'seed': { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot((x - 7.5) * 1.15, y - 8.5); if (d < 5) set(x, y, d < 2.5 ? '#ffe9a8' : '#e0b860'); } line(8, 4, 10, 1, '#4caf50'); set(11, 1, '#7ddc6a'); set(9, 1, '#7ddc6a'); set(6, 7, '#fff7d8'); break; }
    case 'blink': { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.abs(x - 7.5) + Math.abs(y - 7.5); if (d < 6.5) set(x, y, d < 2.5 ? '#f0d8ff' : d < 4.5 ? '#b26bff' : '#6a2fb8'); } break; }
    case 'snowball': { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 5) set(x, y, (x + y < 13) ? '#ffffff' : '#cfe0f0'); } break; }
    case 'tnt': { for (let y = 3; y < 15; y++) for (let x = 2; x < 14; x++) set(x, y, (y >= 7 && y <= 10) ? (((x + y) >> 1) % 2 ? '#26262c' : '#f5c728') : (x === 2 || y === 3) ? '#e2604f' : '#b8382a'); line(8, 3, 9, 0, '#8a6a40'); set(10, 0, '#ffd040'); break; }
    case 'wand': { line(2, 14, 10, 6, '#6a4a8a'); line(3, 14, 11, 6, '#4a2f6a'); for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) if (Math.abs(x - 2.5) + Math.abs(y - 2.5) < 3.2) set(9 + x, 1 + y, (x + y < 4) ? '#e8fbff' : '#7fd8ff'); break; }
    case 'hook': { line(2, 14, 8, 8, '#a08060'); line(3, 14, 9, 8, '#806040'); line(8, 8, 11, 2, '#c0c8d0'); line(11, 2, 14, 4, '#c0c8d0'); line(14, 4, 13, 6, '#e0e6ec'); line(8, 8, 5, 4, '#c0c8d0'); line(5, 4, 6, 2, '#e0e6ec'); break; }
    case 'shield': { const tcl = TEAMS[team].col; for (let y = 1; y < 15; y++) for (let x = 2; x < 14; x++) { const w = y < 9 ? 6 : 6 - (y - 9) * 1.1; if (Math.abs(x - 7.5) < w) set(x, y, Math.abs(x - 7.5) > w - 1.2 || y === 1 ? '#c8ccd2' : (Math.abs(x - 7.5) < 1 || (y >= 6 && y <= 7)) ? '#f5f5f5' : tcl); } break; }
    case 'potion': { const c = it ? it.col : '#ff4a6a'; for (let y = 6; y < 15; y++) for (let x = 3; x < 13; x++) { const d = Math.hypot(x - 7.5, y - 10); if (d < 4.6) set(x, y, d > 3.8 ? '#d8e4ee' : y < 8 ? '#e8f4ff' : (x < 6 && y < 11) ? shade(c, 1.35) : c); } for (let y = 2; y < 6; y++) { set(6, y, '#d8e4ee'); set(9, y, '#d8e4ee'); set(7, y, y < 4 ? '#e8f4ff' : c); set(8, y, y < 4 ? '#e8f4ff' : c); } for (let x = 6; x < 10; x++) set(x, 1, '#8a5a2b'); break; }
    case 'apple': { for (let y = 3; y < 15; y++) for (let x = 2; x < 14; x++) { const d = Math.hypot(x - 7.5, (y - 9) * 1.1); if (d < 5.6) set(x, y, (x < 6 && y < 8) ? '#fff2a0' : d > 4.6 ? '#c88a10' : '#f5c728'); } line(8, 3, 9, 1, '#6a4a2a'); set(10, 2, '#5ccf4a'); set(11, 2, '#5ccf4a'); break; }
    case 'trapit': { for (let x = 1; x < 15; x++) { set(x, 13, '#6a6e76'); set(x, 14, '#4a4e56'); } for (let k = 0; k < 4; k++) { const cx = 2 + k * 4; line(cx, 12, cx + 1, 6, '#e0e6ec'); line(cx + 2, 12, cx + 1, 6, '#a8b0b8'); } break; }
    case 'ingot_iron': case 'ingot_gold': { const g = s === 'ingot_gold'; const a = g ? '#ffe070' : '#f4f8fc', b = g ? '#f0b020' : '#c8d0da', c = g ? '#b07a10' : '#8a929c'; for (let y = 5; y < 12; y++) for (let x = 1; x < 15; x++) { const sl = (y - 5); if (x < 2 + sl * 0.4 || x > 14 - sl * 0.4) continue; set(x, y, y < 7 ? a : y > 9 ? c : b); } break; }
    case 'gem_crys': case 'gem_em': { const g = s === 'gem_em'; const a = g ? '#b8ffd0' : '#e0fcff', b = g ? '#38e07b' : '#5ee9ff', c = g ? '#14904a' : '#1a8aa8'; for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) { const d = Math.abs(x - 7.5) * (g ? 1 : 1.25) + Math.abs(y - 7.5) * (g ? 1.2 : 0.95); if (d < 6.8) set(x, y, d > 5.6 ? c : (x < 7 && y < 7) ? a : b); } break; }
    case 'armor': { for (let y = 2; y < 15; y++) for (let x = 2; x < 14; x++) { const sh = y < 6 && (x < 5 || x > 10); const body = x >= 4 && x <= 11; if ((sh || body) && !(y < 4 && x > 5 && x < 10)) set(x, y, (x === 7 || x === 8) && y > 5 ? '#a8b0b8' : '#d8dee6'); } break; }
    default: { for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) set(x, y, '#ff00ff'); }
  }
  return P;
}

// biểu tượng HTML (dataURL) cho vật phẩm: khối vẽ đẳng cự; vật phẩm khác = chính mô hình voxel cầm tay chiếu 3/4 (khớp 100% với đồ trong tay)
const iconCache = new Map();
// góc nhìn theo loại mô hình: rz xoay trong mặt phẳng (dài → chéo lên phải), ry/rx để lộ độ dày
const ROUND = { rz: 0, ry: 0.62, rx: 0.42 }, FLAT = { rz: 0, ry: 0.42, rx: 0.16 }, LONG = { rz: -0.785, ry: 0.5, rx: 0.28 };
const ICON_VIEW = { bugegg: ROUND, fireball: ROUND, bomb: ROUND, seed: ROUND, blink: ROUND, snowball: ROUND, potion: ROUND, apple: ROUND, capple: ROUND, sticky: ROUND, smoke: ROUND, flare: ROUND, cluster: ROUND, frostbomb: ROUND,
  towerkit: { rz: 0, ry: 0.62, rx: 0.36 }, wallkit: { rz: 0, ry: 0.55, rx: 0.4 }, padkit: { rz: 0, ry: 0.6, rx: 0.62 }, turretkit: { rz: 0, ry: 2.4, rx: 0.38 }, gluejar: ROUND, raft: { rz: 0, ry: 0.5, rx: 0.5 }, trapit: { rz: 0, ry: 0.7, rx: 0.6 },
  shield: FLAT, armor: FLAT, ingot_iron: { rz: 0, ry: 0.5, rx: 0.55 }, ingot_gold: { rz: 0, ry: 0.5, rx: 0.55 }, gem_crys: FLAT, gem_em: FLAT, boomer: { rz: -0.3, ry: 0.4, rx: 0.3 }, hawk: { rz: 0, ry: 0.5, rx: 0.9 },
  flail: { rz: -0.6, ry: 0.5, rx: 0.28 }, saw: { rz: -0.5, ry: 0.4, rx: 0.2 }, sling: { rz: -0.5, ry: 0.4, rx: 0.2 },
  // [gear2]
  web: ROUND, recall: FLAT, compass: FLAT, milk: ROUND, golemkit: { rz: 0, ry: 2.6, rx: 0.3 }, boots: { rz: 0, ry: 0.9, rx: 0.3 }, whip: { rz: -0.45, ry: 0.45, rx: 0.25 }, taxe: { rz: -0.6, ry: 0.5, rx: 0.28 }, knife: { rz: -0.785, ry: 0.45, rx: 0.3 } };
const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const CORN = [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]];
function rotM(v) { const cz = Math.cos(v.rz), sz = Math.sin(v.rz), cy = Math.cos(v.ry), sy = Math.sin(v.ry), cx = Math.cos(v.rx), sx = Math.sin(v.rx);
  // R = Rx · Ry · Rz
  const Rz = [cz, -sz, 0, sz, cz, 0, 0, 0, 1], Ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy], Rx = [1, 0, 0, 0, cx, -sx, 0, sx, cx];
  const m = (A, B) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return o; };
  return m(Rx, m(Ry, Rz)); }
function voxIcon(x, Z, id, team) {
  const it = ITEMS[id]; const s = (it && it.sprite) || id; const V = itemVox(id, team); const R = rotM(ICON_VIEW[s] || LONG);
  const ap = (p) => [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2], R[6] * p[0] + R[7] * p[1] + R[8] * p[2]];
  const L = [-0.42, 0.72, 0.55]; const ll = Math.hypot(L[0], L[1], L[2]); L[0] /= ll; L[1] /= ll; L[2] /= ll;
  const NF = FACES.map(ap); const polys = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [vx, vy, vz, c] of V.m.values()) {
    const jit = 1 + (hash3(vx, vy, vz) - 0.5) * 0.08;
    for (let f = 0; f < 6; f++) {
      const n = NF[f]; if (n[2] <= 0.02) continue; const d = FACES[f]; if (V.has(vx + d[0], vy + d[1], vz + d[2])) continue;
      const pts = CORN[f].map((k) => ap([vx + k[0] * 0.5, vy + k[1] * 0.5, vz + k[2] * 0.5])); let dz = 0;
      for (const p of pts) { dz += p[2]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
      const sh = (0.58 + 0.55 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2])) * jit;
      polys.push([dz / 4, pts, cl(c[0] * 255 * sh), cl(c[1] * 255 * sh), cl(c[2] * 255 * sh)]);
    }
  }
  polys.sort((a, b) => a[0] - b[0]);
  const m = Z * 0.11, sc = Math.min((Z - 2 * m) / Math.max(1, x1 - x0), (Z - 2 * m) / Math.max(1, y1 - y0), Z / 11);
  const ox = Z / 2 - (x0 + x1) / 2 * sc, oy = Z / 2 + (y0 + y1) / 2 * sc;
  const A = mk(Z, Z), a = A.getContext('2d'); a.lineJoin = 'round'; a.lineWidth = Math.max(1, sc * 0.06);
  for (const [, pts, r, g, b] of polys) { const col = 'rgb(' + r + ',' + g + ',' + b + ')'; a.fillStyle = col; a.strokeStyle = col; a.beginPath(); a.moveTo(ox + pts[0][0] * sc, oy - pts[0][1] * sc); for (let i = 1; i < 4; i++) a.lineTo(ox + pts[i][0] * sc, oy - pts[i][1] * sc); a.closePath(); a.fill(); a.stroke(); }
  // bóng đổ + viền tối (nổi trên mọi nền thẻ cửa hàng / ô đồ)
  const S = mk(Z, Z), sx = S.getContext('2d'); sx.drawImage(A, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#0a0c14'; sx.fillRect(0, 0, Z, Z);
  const k = Z / 64; x.globalAlpha = 0.34; x.drawImage(S, 2 * k, 3 * k); x.globalAlpha = 0.75;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) x.drawImage(S, dx * k, dy * k);
  x.globalAlpha = 1; x.drawImage(A, 0, 0);
}
// 128 px để vẫn sắc ở DPR 3
export function itemIcon(atlas, id, team = 0) {
  const key = id + ':' + team; if (iconCache.has(key)) return iconCache.get(key);
  const it = ITEMS[id]; const Z = 128, k = Z / 64; const c = mk(Z, Z), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  let blockId = null; if (it && (it.kind === 'block')) blockId = it.block === 'team' ? woolOf(team) : it.block;
  if (id === 'tnt') blockId = -1;
  if (blockId != null) {
    const t = blockId === -1 ? [49, 48, 48] : BLOCKS[blockId].t;
    const top = tileCanvas(atlas, t[0]), side = tileCanvas(atlas, t[1]);
    // bóng mềm dưới khối
    const g = x.createRadialGradient(32 * k, 58 * k, 2, 32 * k, 58 * k, 26 * k); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 40 * k, Z, 24 * k);
    // đẳng cự: mặt trên, trái, phải
    x.save(); x.setTransform(1.75 * k, 0.875 * k, -1.75 * k, 0.875 * k, 32 * k, 4 * k); x.drawImage(top, 0, 0); x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(0, 0, 16, 16); x.restore();
    x.save(); x.setTransform(1.75 * k, 0.875 * k, 0, 1.95 * k, 4 * k, 18 * k); x.drawImage(side, 0, 0); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, 0, 16, 16); x.restore();
    x.save(); x.setTransform(1.75 * k, -0.875 * k, 0, 1.95 * k, 32 * k, 32 * k); x.drawImage(side, 0, 0); x.fillStyle = 'rgba(0,0,0,.38)'; x.fillRect(0, 0, 16, 16); x.restore();
    // cạnh sáng phía trên
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = k; x.beginPath(); x.moveTo(4 * k, 18 * k); x.lineTo(32 * k, 4 * k); x.lineTo(60 * k, 18 * k); x.stroke();
  } else voxIcon(x, Z, id, team);
  const u = c.toDataURL(); iconCache.set(key, u); return u;
}
// làm nóng bộ đệm biểu tượng dần dần lúc rảnh (không giật khi mở cửa hàng lần đầu)
export function warmIcons(atlas, ids, team = 0) {
  const q = ids.filter((id) => !iconCache.has(id + ':' + team)); const ric = typeof requestIdleCallback === 'function' ? requestIdleCallback : (f) => setTimeout(() => f({ timeRemaining: () => 6 }), 30);
  const work = (dl) => { while (q.length && dl.timeRemaining() > 3) itemIcon(atlas, q.shift(), team); if (q.length) ric(work); };
  if (q.length) ric(work);
}

// ---------- da nhân vật 64×64: xem skins.js ----------
export { SKIN_UV, SKINS, paintSkin, LID_UV, PAD_UV, NO_BLINK, skinMask, WHITE_UV } from './skins.js';
