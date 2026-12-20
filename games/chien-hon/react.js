// Chiến Hồn – phản ứng trúng đòn (chỉ hình vẽ; lõi trận đấu logic.js vẫn quyết định trạng thái, thời gian choáng, vị trí).
// Loại phản ứng chọn theo lực / hướng / độ cao điểm trúng:
//  nhẹ     – đầu giật ngửa, vai bật, người trượt lùi trên hai bàn chân
//  thân    – đòn vào bụng: gập người ở thắt lưng, tay ôm bụng, hông lùi, gối chùng, "nghẹt thở" rồi gượng thẳng lại
//  thấp    – đòn quét / chém chân: gối khuỵu, hông sụp, thân chúi tới, tay dang giữ thăng bằng
//  nặng    – loạng choạng: bật ngửa, tay quờ quạng giữ thăng bằng, lùi 2–3 bước hụt rồi gượng lại
//  sau lưng – bị đẩy chúi tới, đầu giật ngược (trễ theo thân), tay văng ra sau, chân bước tới đỡ
//  trên không – thân xoay theo hướng lực (tung hứng), tay chân văng theo quán tính; sắp chạm đất thì thả cho ragdoll (hông chạm trước)
//  đứng dậy – lật nghiêng, chống tay, co gối về quỳ một gối, đẩy tay lên đùi đứng dậy (nằm sấp: chống hai tay đẩy người lên)
//  đỡ đòn – thế thủ bị dội về sát người, thân ngả, chân sau chống, hai bàn chân trượt trên nền
import { solve } from './pose.js';
const cl = (u) => (u < 0 ? 0 : u > 1 ? 1 : u), sm = (u) => { u = cl(u); return u * u * (3 - 2 * u); }, eo = (u) => { u = cl(u); return 1 - (1 - u) * (1 - u) * (1 - u); };
const bump = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u));
const wrap = (d) => d - 360 * Math.round(d / 360);
// tư thế tham chiếu (độ, cùng quy ước pose.js)
const P = (a) => Float32Array.from(a);
const AIR_UP = P([-14, -20, 96, 126, -44, -20, 34, -22, 2, -54, 0, 0, 0]);   // bị hất lên: ưỡn ngực, đầu ngửa, tay văng lên/ra sau, gối co
const AIR_DN = P([-4, -12, 118, 140, 100, 128, 70, 30, 46, -4, 0, 0, 0]);    // đang rơi: hông dẫn, chân đưa tới, tay giơ lên trước (sắp đập đất)
const GU_LIE = P([0, 4, 2, 8, -8, -2, 8, 0, -4, -6, 0, 0, 0]);         // nằm ngửa: tay xuôi theo thân (không giơ lên trời)
const GU_SIT = P([34, 18, 20, 70, -60, -60, 112, 14, 96, -10, 0, 0, 0]);       // ngồi dậy: cuộn thân, gối ôm ngực, tay sau chống đất phía sau
const GU_KN = P([30, 6, 34, 22, -18, 40, 88, -4, 6, -88, 0, 0, 0]);          // quỳ một gối: chân trước chống, gối sau chạm đất, tay trước tì lên gối
const GU_PR = P([-4, -24, 176, 180, 170, 176, 20, 0, -10, -20, 0, 0, 0]);    // nằm sấp: hai tay chống ngang vai
const GU_PK = P([62, -20, 70, 30, 40, 10, 120, 6, 100, -60, 0, 0, 0]);       // sấp → co gối dưới bụng, tay đẩy đất
for (const K of [GU_KN, GU_PK]) { K[10] = 0; K[10] -= solve(K); }

// ---------- trúng đòn trên mặt đất ----------
function kind(v) {
  const s = v.hS || 0, back = v.hB !== false, lvl = v.hL || 'mid';
  if (!back) return 'behind'; if (lvl === 'low') return 'low';
  if (s >= 0.72) return 'stagger'; if (v.hitV) return s < 0.4 ? 'lbody' : 'body'; return s < 0.4 ? 'light' : 'mid';
}
const KS = { light: 0, lbody: 1, mid: 2, body: 3, low: 4, stagger: 5, behind: 6 };
// trả về hệ số bám lò xo (k) – hoặc 0 nếu không xử lý (để paint.js dùng cách cũ)
export function rxHit(f, v, out, g) {
  const t = f.t, stun = Math.max(0.12, f.stun || 0.3), tc = v.hcl || 0;
  if (v.rxN !== f.hitN || v.rxK == null || v.rxT0 > f.t) { v.rxN = f.hitN; v.rxK = kind(v); v.rxS = v.hS || 0; v.rxAlt = (v.rxAlt || 0) ^ 1; v.hImp = 0;
    // xung vận tốc khớp đúng loại đòn (thay cho xung chung): giật ngay khung chạm, lò xo kéo về
    const pv = v.pv; if (pv) { const q = 0.5 + v.rxS, K = v.rxK;
      if (K === 'body' || K === 'lbody') { pv[0] += 260 * q; pv[1] += 160 * q; pv[10] += 60 * q; }
      else if (K === 'low') { pv[10] += 140 * q; pv[6] += 120 * q; pv[0] += 120 * q; }
      else if (K === 'behind') { pv[0] += 300 * q; pv[1] -= 260 * q; pv[2] -= 200 * q; pv[4] -= 200 * q; }
      else { pv[0] -= 220 * q; pv[1] -= 420 * q; pv[2] -= 160 * q; pv[3] -= 200 * q; pv[4] -= 120 * q; } } }
  v.rxT0 = f.t; const K = v.rxK, s = v.rxS || 0;
  out.set(g);
  // đường bao: bật ngay ở khung chạm (đồng hồ hình ảnh chạy cả lúc khựng hình), giữ theo độ choáng, nhả mềm, vọt nhẹ qua rồi về
  const a = eo(tc / 0.035), hold = 0.03 + stun * (K === 'body' ? 0.4 : K === 'stagger' ? 0.25 : 0.18) * (0.5 + s), u = cl((t - hold) / Math.max(0.1, stun - hold + 0.06)), rel = 1 - sm(u), e = a * rel;
  const ov = -0.18 * bump(u) * a; // vọt ngược nhẹ khi gượng lại (có khối lượng)
  const vx = Math.abs(f.vx || 0);
  // trượt trên hai bàn chân khi bị đẩy lùi (không lê từng bước); loạng choạng thì chỉ trượt nhịp đầu rồi bước hụt
  v.rxSkid = f.ground && vx > 40 && (K !== 'stagger' && K !== 'behind' ? t < stun * 0.8 : t < 0.08) ? 0.05 : 0;
  let L = 0, kk = tc < 0.07 ? 90 : 50;
  if (K === 'light' || K === 'mid') { // đầu giật ngửa, đầu trễ một nhịp sau thân (roi), vai bật, tay rời thế
    const m = K === 'light' ? 0.75 + 1.2 * s : 1.3 + 0.9 * s, hw = eo(tc / 0.05) * rel, hb = bump(cl((tc - 0.04) / 0.22)) * 0.3 * rel;
    out[0] += (-7 * e + 3 * ov) * m; out[1] += (-16 * hw + 10 * hb) * m; out[2] += (-12 + (K === 'mid' ? 30 : 0)) * e * m * 0.8; out[3] += (-14 + (K === 'mid' ? 34 : 0)) * e * m * 0.8;
    out[4] += -12 * e * m; out[5] += -16 * e * m; out[10] += 2 * e * m; out[6] -= 4 * e * m; out[7] -= 2 * e * m; out[8] -= 3 * e * m; out[9] -= 3 * e * m; L = -3 * e * m;
  } else if (K === 'body' || K === 'lbody') { // gập người: thân đổ tới, cằm gục, khuỷu khép ôm bụng, hông lùi, gối chùng
    const m = K === 'lbody' ? 0.45 + 0.8 * s : 0.8 + 0.4 * s, hl = eo((tc - 0.03) / 0.09) * rel; // đầu gục trễ sau thân
    out[0] += 30 * e * m + 6 * ov; out[1] += (-6 * a * (1 - hl) + 26 * hl) * m;
    const w = e * Math.min(1, m); out[2] += (4 - out[2]) * w; out[3] += (62 - out[3]) * w; out[4] += (0 - out[4]) * w; out[5] += (74 - out[5]) * w;
    out[6] += 16 * e * m; out[7] -= 8 * e * m; out[8] += 12 * e * m; out[9] -= 10 * e * m; out[10] += 8 * e * m; L = -7 * e * m;
  } else if (K === 'low') { // gối khuỵu: chân bị đánh gập, hông sụp, thân chúi tới, tay dang lấy thăng bằng
    const m = 0.8 + 0.6 * s, k2 = eo((tc - 0.02) / 0.1) * rel; // gối sau khuỵu theo sau một nhịp
    out[6] += 26 * e * m; out[7] -= 34 * e * m; out[8] += 14 * k2 * m; out[9] -= 30 * k2 * m; out[10] += 6 * e * m;
    out[0] += 16 * e * m + 4 * ov; out[1] += (6 * e - 10 * k2) * m;
    out[2] += 36 * e * m; out[3] += 6 * e * m; out[4] -= 44 * k2 * m; out[5] -= 34 * k2 * m; L = -2 * e;
  } else if (K === 'stagger') { // bật ngửa → quờ tay giữ thăng bằng → lùi bước hụt (chân sau đón, chân trước kéo theo) → gượng thẳng, cúi tới lấy lại trọng tâm
    const m = 0.9 + 0.3 * s, sl = Math.max(0.5, stun), dec = 1 - sm((t - 0.05) / (sl * 0.95)), fl = a * dec;
    const lean = -26 * a * (1 - sm((t - 0.1) / (sl * 0.55))) + 10 * bump(cl((t - sl * 0.45) / (sl * 0.55))) * a;
    out[0] += lean * m; out[1] += (-22 * eo(tc / 0.05) * (1 - sm((t - 0.06) / 0.2)) + 8 * bump(cl((t - 0.08) / 0.3))) * m;
    const w = t * 11 + (v.rxAlt ? 0.9 : 0), hv = f.w.g === 'heavy' || (f.w.wt || 0) >= 0.6 ? 0.45 : 1; // quờ tay (vũ khí nặng: tay bị khối nặng ghì lại, vung ít): hai tay vẽ vòng ngược pha, tắt dần
    out[2] += (26 + 22 * Math.sin(w)) * fl * m * hv; out[3] += (30 + 30 * Math.sin(w + 0.7)) * fl * m * hv;
    out[4] += (-48 + 30 * Math.sin(w + 2.6)) * fl * m; out[5] += (-28 + 40 * Math.sin(w + 3.3)) * fl * m;
    // bước hụt: (1) chân sau lùi đón lực, (2) chân trước kéo về, (3) chân sau chống lại – nhấc gối thấy rõ
    const s1 = cl((t - 0.05) / 0.14), s2 = cl((t - 0.17) / 0.15), s3 = cl((t - 0.31) / 0.14), b1 = bump(s1), b2 = bump(s2), b3 = sl > 0.55 ? bump(s3) : 0;
    out[8] -= (14 * sm(s1) - 4 * sm(s3)) * dec * m + 10 * b1 + 6 * b3; out[9] -= (8 * sm(s1)) * dec * m + 26 * b1 + 16 * b3;
    out[6] -= 10 * sm(s2) * dec * m - 16 * b2; out[7] -= 24 * b2 + 4 * sm(s2) * dec;
    out[10] += (6 * fl + 3 * (b1 + b2)) * m; L = -6 * fl;
    kk = tc < 0.07 ? 90 : 60;
  } else { // sau lưng: chúi tới, đầu giật ngược (thân đi trước), tay văng ra sau, chân trước bước tới chống
    const m = 0.8 + 0.6 * s, hl = eo((tc - 0.04) / 0.12) * rel, st = cl((t - 0.04) / 0.16);
    out[0] += 26 * e * m + 4 * ov; out[1] += (-14 * a * (1 - hl) + 16 * hl) * m;
    out[2] += -44 * e * m; out[3] += -40 * e * m; out[4] += -40 * e * m; out[5] += -30 * e * m;
    out[6] += (14 * sm(st) * rel + 14 * bump(st)) * m; out[7] -= 18 * bump(st) * m; out[8] -= 6 * e * m; out[10] += 4 * e * m; L = 6 * e * m;
  }
  // tay vẫn nắm vũ khí: góc vũ khí đi theo cẳng tay trước
  out[11] = out[3] + (g[11] - g[3]) + (K === 'stagger' ? 10 : 6) * e;
  v.lungeT = L; if (bad(out)) { out.set(g); v.lungeT = 0; }
  return kk;
}
// an toàn: không bao giờ để NaN lọt vào tư thế (vẽ hỏng cả khung hình)
function bad(o) { for (let i = 0; i < 13; i++) if (!Number.isFinite(o[i])) return true; return false; }

// ---------- trúng đòn trên không (tung hứng) ----------
// góc xoay toàn thân (độ, + = chúi tới) tích phân theo vận tốc góc; mỗi cú trúng cộng xung theo hướng lực và độ cao điểm trúng
export function rxAir(f, v, out, dt) {
  const s = f.sc || 1;
  if (!v.rxAir || v.rxAN !== f.hitN) { const first = !v.rxAir; v.rxAir = 1; v.rxAN = f.hitN;
    const F = f.hitForce != null ? f.hitForce : 0.5, fwd = f.hitDir === f.face ? 1 : -1, hy = f.hitY != null ? f.hitY : 0.6;
    // đòn từ trước đẩy ngửa (xoay ngược), đánh trúng chân/thấp lật mạnh hơn (chân bị hất); từ sau lưng thì chúi tới
    const w = (70 + 170 * F) * (0.75 + (0.75 - Math.min(0.75, hy))) * (fwd > 0 ? 0.8 : 1);
    if (first) { v.rxRot = v.p ? (v.p[12] || 0) : 0; v.rxW = 0; }
    v.rxW = (v.rxW || 0) * 0.4 + fwd * w; v.rxJ = 0; v.rxJF = F; v.rxJB = v.hitV ? 1 : 0; v.rxFw = fwd; }
  // xoay theo đà; khi đang rơi, thân tự "gượng" về góc tiếp đất có hông thấp nhất (ngã ngửa ~ -45°, chúi tới ~ +35°) – không lộn ngược cắm đầu
  v.rxJ += dt; const dn = (f.vy || 0) > 0, rT = v.rxFw > 0 ? 35 : -45;
  v.rxW += ((dn ? 16 : 4) * (rT - v.rxRot) - (dn ? 4 : 1.2) * v.rxW) * dt; v.rxRot += v.rxW * dt;
  if (v.rxRot > 100) { v.rxRot = 100; v.rxW = Math.min(v.rxW, 0); } else if (v.rxRot < -110) { v.rxRot = -110; v.rxW = Math.max(v.rxW, 0); }
  // lên: tay chân bị kéo theo sau thân (trễ quán tính); xuống: hông dẫn, chân và tay đưa lên trước đón đất
  const q = sm(((f.vy || 0) + 250) / 750), j = v.rxJ, jf = Math.exp(-j * 7) * (0.5 + (v.rxJF || 0));
  for (let i = 0; i < 12; i++) out[i] = AIR_UP[i] + (AIR_DN[i] - AIR_UP[i]) * q;
  // khi rơi: tay giơ ra trước-lên theo hướng THẾ GIỚI (đón đất), không theo thân đang xoay – tránh tay/kiếm chĩa thẳng lên trời
  { const r = Math.max(-100, Math.min(60, v.rxRot)) * (0.75 + 0.25 * q); out[2] += r; out[3] += r; out[4] += r; out[5] += r; }
  // giãy: tay chân quờ quạng nhẹ (tắt dần), không cứng như tấm ván
  const fl = Math.sin(j * 13) * 10 * Math.exp(-j * 2.2); out[2] += fl; out[4] -= fl * 1.2; out[3] += fl * 1.4; out[6] += fl * 0.6; out[8] -= fl * 0.7;
  // cú trúng mới giữa không trung: gập / bật thân giật một nhịp
  if (v.rxJB) { out[0] += 28 * jf; out[1] += 18 * jf; out[6] += 30 * jf; out[8] += 26 * jf; } else { out[0] -= 18 * jf; out[1] -= 26 * jf; out[2] += 20 * jf; out[4] -= 24 * jf; }
  out[11] = out[3] + 14; out[12] = v.rxRot; if (bad(out)) { out.set(AIR_DN); out[12] = 0; v.rxRot = v.rxW = 0; }
  v.lungeT = 0; return 70;
}
export function rxAirEnd(v) { v.rxAir = 0; }
// ragdoll nhận đà xoay của pha tung hứng (độ/giây, toạ độ cục bộ)
export function rxSpin(v) { return v.rxAir ? v.rxW || 0 : 0; }

// ---------- đứng dậy ----------
// u: 0..1 trên quãng đứng dậy; trả về k (độ cứng bám) – đặt v.pivY / v.pivK như getUp cũ (drawHuman xoay khớp quanh hông)
export function rxGetUp(f, v, out, g, W) {
  const u = cl(f.t / 0.35);
  if (v.rxPr == null || f.t < 0.02) v.rxPr = v.rxProne ? 1 : 0;
  if (v.rxPr) { // nằm sấp: chống hai tay đẩy thân lên, co gối dưới bụng, đứng dậy
    if (u < 0.4) { const e = sm(u / 0.4); lerp(out, GU_PR, GU_PK, e); out[12] = 90 - 50 * e; v.pivY = -10 - 18 * e; v.pivK = 0; }
    else if (u < 0.72) { const e = sm((u - 0.4) / 0.32); lerp(out, GU_PK, GU_KN, e); out[12] = 40 * (1 - e); v.pivY = -28; v.pivK = e; }
    else { const e = sm((u - 0.72) / 0.28); lerp(out, GU_KN, g, e); out[12] = 0; out[0] += 8 * bump(e); }
  } else { // nằm ngửa: lật nghiêng ngồi dậy, tay sau chống đất → quỳ một gối, tay trước tì gối → đẩy đứng lên (trọng tâm đổ tới rồi thẳng người)
    if (u < 0.36) { const e = sm(u / 0.36); lerp(out, GU_LIE, GU_SIT, e); out[12] = -90 + 50 * e; v.pivY = -12 - 8 * e; v.pivK = 0; }
    else if (u < 0.68) { const e = sm((u - 0.36) / 0.32); lerp(out, GU_SIT, GU_KN, e); out[12] = -40 * (1 - e); v.pivY = -20; v.pivK = e; }
    else { const e = sm((u - 0.68) / 0.32); lerp(out, GU_KN, g, e); out[12] = 0; out[0] += 10 * bump(e); out[1] -= 6 * bump(e); }
  }
  // vũ khí: nặng/cán dài chống đất làm điểm tựa, kiếm hạ thấp mũi hướng đối thủ, rồi về thế thủ
  if (W != null) { const e = u < 0.68 ? 0 : sm((u - 0.68) / 0.32); let d = wrap(g[11] - W); if (W === 12 && d < -60) d += 360; out[11] = W + d * e; }
  else out[11] = g[11] + wrap(out[11] - g[11]);
  // khung đầu: vũ khí đang vẽ theo bàn tay ragdoll – đặt luôn góc đích (không quét lưỡi qua đầu khi lò xo đuổi theo)
  if (f.t < 0.04 && v.p) { v.p[11] = out[11]; if (v.pv) v.pv[11] = 0; }
  return u < 0.68 ? 60 : 55;
}
function lerp(o, a, b, e) { for (let i = 0; i < 13; i++) { const d = b[i] - a[i]; o[i] = a[i] + (i >= 2 && i <= 5 ? wrap(d) : d) * e; } }

// ---------- đỡ đòn ----------
// thế thủ dội về sát người theo lực đỡ, thân ngả, gối trước chùng, chân sau duỗi chống, hai bàn chân trượt (v.rxSkid) – rồi đứng vững lại
export function rxBlock(f, v, out) {
  const u = 1 - v.bkR / v.bkR0, F = v.bkF, e = u < 0.14 ? eo(u / 0.14) : 1 - sm((u - 0.14) / 0.86), a = (0.6 + 1.4 * F) * e;
  out[0] -= 10 * a; out[1] += 4 * a; out[2] -= 18 * a; out[3] += 8 * a; out[4] -= 14 * a; out[5] += 6 * a; out[11] += 10 * a; out[10] += 3 * a; // khuỷu bị dồn về sau, cẳng tay dựng lên – lưỡi bị đè sát mặt
  const kb = (0.4 + F) * e; out[6] += 9 * kb; out[7] -= 8 * kb; out[8] -= 10 * kb; out[9] -= 8 * kb;
  v.lungeT = -(3 + 9 * F) * e;
  v.rxSkid = f.ground && Math.abs(f.vx || 0) > 30 && u < 0.9 ? 0.05 : 0;
  return 90;
}
// v.rxSkid > 0: bàn chân trượt theo thân (đỡ / bị đẩy lùi) – paint.js footLock bỏ ghim chân; rag.js secondary() đếm lùi
