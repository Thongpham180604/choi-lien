// Chiến Hồn – bước chân thật (đợt 13): đi bộ / chạy / bước thủ (shuffle) / lùi nhanh / dừng – bàn chân bám đất theo toạ độ thế giới.
// Dựa trên số liệu dáng đi người (Perry, Winter): pha chống ~60 % khi đi, ~40 % khi chạy (có pha bay); gót chạm đất (mũi vểnh ~15–20°)
// → bàn chân áp đất → nhón gót từ ~50 % pha chống → đạp mũi rời đất (gập bàn ~35–50°); trọng tâm thấp nhất lúc hai chân cùng chạm (đi bộ),
// thấp nhất giữa pha chống (chạy); nhịp bước tăng theo tốc độ, sải bước tăng chậm hơn (∝ √v khi đi).
// Thế thủ: chân trước bước trước, chân sau theo sau (lùi: chân sau lùi trước), hai chân không bắt chéo, bề rộng thế giữ nguyên, gót sau nhón.
// Mỗi bàn chân có "điểm neo" (vị trí mắt cá khi bàn chân áp phẳng, toạ độ thế giới); khi lăn gót/mũi mắt cá xoay quanh gót hoặc ô mũi chân
// (điểm đó đứng yên trên đất) – không bao giờ trượt. Chân đang vung đi theo cung từ chỗ nhấc tới chỗ đặt (dự đoán theo vận tốc thân).
import { J, solve } from './pose.js';
const R = Math.PI / 180;
const cl = (u) => (u < 0 ? 0 : u > 1 ? 1 : u), ss = (u) => { u = cl(u); return u * u * (3 - 2 * u); }, lerp = (a, b, u) => a + (b - a) * u;
// độ lệch mắt cá khi bàn chân lăn: phi > 0 nhón gót (xoay quanh ô mũi chân), phi < 0 vểnh mũi (xoay quanh gót) – hình bàn chân: gót (-5, 2.2), ô mũi (11, 2.2)
const RK = [0, 0];
export function rock(phi) {
  if (!phi) { RK[0] = RK[1] = 0; return RK; }
  const a = phi * R, c = Math.cos(a), s = Math.sin(a), px = phi > 0 ? -11 : 5, py = -2.2;
  RK[0] = px * c - py * s - px; RK[1] = px * s + py * c - py; return RK; }
// IK chân (gối gập về trước); cho phép duỗi gần thẳng (gối ~7°) như người thật khi đi
const LMX = 79.85;
export function legIK2(out, i, x, y) { const d = Math.min(LMX, Math.hypot(x, y)), al = Math.atan2(x, y) / R, be = Math.acos(d / 80) / R; out[i] = al + be; out[i + 1] = al - be; }
// gót sau nhón trong thế thủ: cổ chân gập mu tối đa ~22° khi chịu lực; ống chân đổ tới hơn thế thì gót phải nhấc
export const DFX = 22;
export function heelUp(shin) { return Math.max(0, Math.min(55, -shin - DFX)); }

// ---------- tham số dáng theo tốc độ ----------
// spd: tốc độ (đơn vị cục bộ/giây), dir: +1 tiến (về phía mặt), -1 lùi; gd: 0..1 đang thủ thế (1) / đi thường (0); wt: sức nặng vũ khí; light: võ tay / dao găm
// hm: vị trí mắt cá chân trước/sau trong thế thủ (so với hông), H0: độ cao hông trong thế thủ, rb: góc nhón gót sau trong thế thủ
const GP = { f: 0, duty: 0.6, tsw: 0.3, h0: 0, h1: 0, lift: 6, hs: 0, to: 30, sH: 0.15, hOff: 0.5, b0: 0, b1: 0, Hn: 78, cmp: 0, dip: 1.5, wR: 0, wB: 0, wS: 0, wW: 1, run: 0, ex: 1 };
export function gaitParams(v, spd, dir, gd, wt, light, h0, h1, H0, rb, dash) {
  const P = v.gp || (v.gp = { ...GP }), fwd = dir > 0;
  const heavy = cl(wt), lt = light ? 1 : 0;
  // trọng số các kiểu bước
  let wR = fwd ? ss((spd - (gd > 0.5 ? 175 : 195)) / 75) : 0, wB = fwd ? 0 : ss((spd - (gd > 0.5 ? 150 : 210)) / 90);
  if (dash) { wR = 0; wB = 0; }
  const rest = Math.max(0, 1 - wR - wB), wS = rest * gd, wW = rest * (1 - gd);
  P.wR = wR; P.wB = wB; P.wS = wS; P.wW = wW; P.run = wR;
  const s = Math.max(spd, 1);
  // quãng một chu kỳ (hai bước) & các thông số từng kiểu
  const Lw = Math.max(54, 122 * Math.sqrt(s / 140)) * (1 + 0.1 * heavy), Lr = 192 * Math.pow(s / 340, 0.6) * (1 + 0.05 * heavy), Ls = (dash ? 40 + 0.18 * s : 23 + 0.11 * s) * (1 + 0.1 * heavy - 0.08 * lt), Lb = 58 + 0.2 * s;
  const L = wW * Lw + wR * Lr + wS * Ls + wB * Lb;
  P.f = s / L;
  P.duty = wW * 0.61 + wR * (0.4 - 0.05 * cl((spd - 250) / 90)) + wS * 0.64 + wB * 0.55;
  // thời gian vung chân: theo nhịp, nhưng không chậm hơn ~0.42 s (đi rất chậm: bước vẫn nhanh gọn, hai chân đứng lâu hơn) và không nhanh hơn ~0.09 s
  P.tsw = dash ? 0.1 : Math.max(0.09 + 0.03 * wS, Math.min(0.42 - 0.26 * wS, (1 - P.duty) / P.f * (1 - 0.35 * wS)));
  // lệch pha hai chân: đi/chạy so le nửa chu kỳ; bước thủ – chân sau theo ngay sau khi chân dẫn đặt xuống (bước – kéo), lùi thì chân sau dẫn
  const lg = dash ? 0.45 : Math.min(0.5, Math.max(0.5 - 0.2 * wS, P.tsw * P.f + 0.06)); P.o0 = fwd ? 0 : lg; P.o1 = fwd ? lg : 0;
  const k = cl(spd / 150);
  P.lift = wW * (6.5 + 4 * k) + wR * (27 - 7 * heavy) + wS * (3.4 + 1.6 * lt - 0.8 * heavy + (dash ? 3 : 0)) + wB * (9 - 2 * heavy);
  // góc bàn chân lúc chạm đất (âm = gót chạm trước, mũi vểnh; dương = mũi chạm trước khi lùi) và lúc rời đất
  P.hs = wW * (fwd ? -(8 + 11 * k) : 8) + wR * -7 + wS * (fwd ? -4 : 12) + wB * 16;
  P.to = wW * (30 + 12 * k) + wR * 50 + wS * (dash ? 34 : 20 + 6 * lt) + wB * 30;
  P.sH = wW * 0.17 + wR * 0.1 + wS * 0.22 + wB * 0.18; P.hOff = wW * 0.5 + wR * 0.42 + wS * 0.58 + wB * 0.45;
  // gót nền khi chống (thế thủ: gót sau nhón)
  P.b0 = wB * 6; P.b1 = (wS + wB) * rb;
  // vị trí "nhà" của từng bàn chân so với hông
  const nh0 = fwd ? 2 : 0, nh1 = fwd ? -2 : 0, bh = 0.45;
  P.h0 = wW * nh0 + wR * (nh0 + 3) + wS * h0 + wB * lerp(h0, 2, bh); P.h1 = wW * nh1 + wR * (nh1 + 3) + wS * h1 + wB * lerp(h1, -2, bh);
  // độ cao hông: đi thường gần duỗi; thủ thế: như thế thủ; chạy: gối chùng, nén giữa pha chống
  P.Hn = wW * (79.3 - 1.2 * heavy) + wR * (76.6 - 1.8 * heavy) + wS * (H0 - 0.4 - 1.2 * heavy - (dash ? 4 : 0)) + wB * (H0 - 2.2);
  P.cmp = wR * (4.2 + 1.6 * heavy) + wB * 2.6; P.dip = wW * (1.6 + 1.4 * heavy) + wS * (1.3 + 1.5 * heavy) + wB * 0.6;
  // vung chân: chạy giữ gót sau lâu hơn rồi quất cẳng tới (gót đá lên mông)
  P.ex = 1 + 0.1 * wR; P.dash = !!dash;
  return P; }

// ---------- bộ bước ----------
// v.gs: trạng thái 2 bàn chân [{pl, ax, sx, sy, sp, u, ts, tst}] – pl: đang chống; ax: điểm neo (thế giới); s*: lúc nhấc chân
function mkF() { return { pl: true, ax: 0, sx: 0, sy: 0, sp: 0, u: 0, ts: 0, tst: 0.3, pph: 0, ph: 0, sk: false, tx: 0 }; }
const LX = [0, 0], LY = [0, 0], PT = [0, 0];
// v.gp: tham số; v.gvw: vận tốc thân (thế giới, đv/giây); v.gHome: vị trí nhà khi dừng (null = theo tham số); v.gSet: đang dừng (đặt chân về nhà)
// trả về true nếu đã xử lý chân (footLock không chạy)
export function locoStep(f, v, p, dt, on, homes) {
  const st = f.st, ok = f.ground && !f.dead && !f.beast && !f.fly && !v.rag && v.pivY == null && !(v.hop > 0.5) && v.tw == null && !v.yaw && !p[12] && !f.crouch && (st === 'run' || st === 'idle' || st === 'block') && v.winT <= 0.03;
  const L = v.fl2 || (v.fl2 = [null, null]);
  if (!ok || (!on && !v.loco)) { if (v.loco) { stopLoco(f, v, p); } return false; }
  const G = v.gs || (v.gs = [mkF(), mkF()]), P = v.gp; if (!P) return false;
  const sc = (f.sc || 1) * f.face, X = f.rx != null ? f.rx : f.x || 0, tw = v.twist ? Math.sin(v.twist) * 2.45 : 0, off = (v.lunge || 0) - (v.sv || 0) * 0.7;
  const dxk = (k) => (k ? -tw : tw), toW = (lx, k) => X + (lx + dxk(k) + off) * sc, toL = (wx, k) => (wx - X) / sc - off - dxk(k);
  // đổi hướng mặt: hai bàn chân giữ chỗ, đổi vai trò (chân gần máy quay đổi bên) → đổi trạng thái, lệch pha nửa chu kỳ
  if (v.gFace != null && v.gFace !== f.face && v.loco) { const t = G[0]; G[0] = G[1]; G[1] = t; v.ph = ((v.ph || 0) + 0.5) % 1; }
  v.gFace = f.face;
  const fr = !v.loco; // khung đầu: lấy vị trí bàn chân hiện tại
  solve(p); const H0p = 80 - p[10];
  if (fr) {
    for (let k = 0; k < 2; k++) { const F = G[k], ax = J[k ? 20 : 16], ay = J[k ? 21 : 17], fp = v.fp ? v.fp[k] : 0, rk = rock(fp);
      // vị trí neo: mắt cá khi bàn chân áp phẳng (trừ phần lăn hiện tại); ưu tiên điểm ghim của footLock
      const lp = L[k]; F.ax = lp && lp.u < 0 ? lp.x : toW(ax - rk[0], k); F.pl = true; F.u = 0; F.ts = 0.2; F.tst = 0.4; F.sk = false; F.sp = fp; }
    v.gH = 80 - p[10]; v.gHv = 0; v.loco = 1; v.gSetT = 0;
    // chân bước trước: thủ thế – chân dẫn theo hướng đi (tiến: chân trước, lùi: chân sau); đi/chạy – chân đang ở phía sau hướng đi
    const lx0 = toL(G[0].ax, 0), lx1 = toL(G[1].ax, 1), dirW = Math.sign(v.gvw || 0) * f.face || 1;
    const shuf = P.wS + P.wB > 0.5, lead = (lx0 - lx1) * dirW >= 0 ? 0 : 1, k0 = shuf ? lead : 1 - lead;
    if (on) v.ph = ((P.duty - (k0 ? P.o1 : P.o0) - 0.001) % 1 + 1) % 1; }
  // nhịp: dừng thì vẫn chạy nhịp đặt chân về nhà
  if (!on && v.gOn0 && Math.abs(v.gvw || 0) > 200 * (f.sc || 1)) v.gBrk = 0.32;
  // vừa dừng: chân đang vung đổi đích về chỗ đứng – bắt đầu lại cung bước từ vị trí hiện tại (không giật)
  if (!on && v.gOn0 && v.loco) for (let k = 0; k < 2; k++) { const F = G[k]; if (F.pl || F.lx == null) continue; F.sx = toW(F.lx, k); F.sy = F.ly; F.sp = F.lp; F.u = 0; F.tsw = (v.gd || 0) > 0.5 ? 0.15 : 0.22; }
  v.gOn0 = on;
  const set = !on, fS = P.wS + P.wB > 0.3 || (v.gd || 0) > 0.5 ? 2.2 : 1.7, fq = set ? fS : Math.max(P.f, 0.5);
  const duty = set ? 0.6 : P.duty, tsw = set ? ((v.gd || 0) > 0.5 ? 0.15 : 0.22) : P.tsw;
  v.ph = ((v.ph || 0) + fq * dt) % 1;
  const vw = set ? 0 : v.gvw || 0, vl = vw / sc, vReal = f.vx || 0; // vận tốc cục bộ (+ = tiến)
  const Tst = Math.max(0.06, 1 / fq - tsw), a = vl * Tst / 2;
  let allSet = true;
  // dừng: chân lệch xa chỗ đứng thủ nhất bước trước, ngay lập tức; chân kia theo ngay sau khi chân này đặt xuống
  let pick = -1;
  if (set && G[0].pl && G[1].pl) { v.gLand = (v.gLand || 0) + dt; if (v.gLand > 0.03) { let best = 3.5; for (let k = 0; k < 2; k++) { const e = Math.abs(toL(G[k].ax, k) - (homes ? homes[k] : k ? P.h1 : P.h0)); if (e > best) { best = e; pick = k; } } } } else v.gLand = 0;
  // bước thủ: chân dẫn đặt ngắn hơn một chút, chân theo dài hơn → bề rộng thế trung bình giữ đúng thế thủ
  const dS = set ? 0 : 0.1 * (P.wS + P.wB * 0.5) * vl / fq, lead = vl >= 0 ? 0 : 1;
  for (let k = 0; k < 2; k++) {
    const F = G[k], ph = (v.ph + (set ? (k ? 0.5 : 0) : k ? P.o1 : P.o0)) % 1, pp = F.ph; F.ph = ph;
    const home = set ? (homes ? homes[k] : k ? P.h1 : P.h0) : (k ? P.h1 : P.h0) + (k === lead ? -dS : dS), base = set ? (homes ? homes[2 + k] : 0) : k ? P.b1 : P.b0;
    // nhấc chân khi pha đi qua mốc "duty"
    const cross = set ? k === pick : !fr || on ? (pp <= ph ? pp < duty && ph >= duty : pp < duty || ph >= duty) : false;
    if (F.pl && (cross || F.pend)) { F.pend = false;
      const want = home + a, cur = toL(F.ax, k), err = Math.abs(cur - want);
      // khi dừng: chân đã ở đúng chỗ thì đứng yên; đang đi rất chậm: lệch ít cũng không bước
      if (set ? err < 3.5 : err < 1.5 && Math.abs(vl) < 8) F.sk = true;
      else if (!G[1 - k].pl && P.wR + P.wB < 0.3 && !set) F.pend = true; // không bao giờ hai chân cùng rời đất khi đi / bước thủ: chờ chân kia đặt xuống
      else { F.pl = false; F.u = 0; const rk = rock(F.sp); F.sx = F.ax + rk[0] * sc; F.sy = rk[1]; F.tsw = tsw; F.tx = F.ax; } }
    if (F.pl) {
      F.ts += dt; F.tst = Tst;
      // lăn bàn chân trong pha chống: gót → áp phẳng → nhón gót → đạp mũi
      const s = cl(F.ts / Math.max(0.05, Tst)), hs = set ? base : P.hs, to = set ? base : P.to;
      let phi = base;
      if (s < P.sH) phi = lerp(F.hs0 != null ? F.hs0 : hs, base, ss(s / P.sH));
      else if (s > P.hOff && !set && Math.abs(vl) > 4) phi = base + (to - base) * Math.pow(cl((s - P.hOff) / (1 - P.hOff)), 1.6);
      // gót sau đứng lâu khi dừng: trở về nền từ từ
      F.sp += (phi - F.sp) * (s < P.sH || set ? 1 - Math.exp(-dt / 0.05) : 1);
      // chân chống bị kéo quá xa sau thân (tăng tốc gấp): nhấc sớm nếu chân kia đang chống
      const lx = toL(F.ax, k) + rock(F.sp)[0], hj = k ? -3 : 3;
      if (Math.abs(lx - hj) > (set ? 46 : 52) && (G[1 - k].pl || P.wR + P.wB > 0.3)) { F.pl = false; F.u = 0; const rk = rock(F.sp); F.sx = F.ax + rk[0] * sc; F.sy = rk[1]; F.tsw = Math.max(0.09, tsw * 0.8); F.tx = F.ax; }
    }
    if (!F.pl) {
      // vung chân bám nhịp: phải đặt xuống trước khi pha quay về 0 (nhấc trễ → vung nhanh hơn để kịp nhịp)
      let rt = 1 / F.tsw; if (!set) { const left = (1 - ph) / fq, need = (1 - F.u) / Math.max(0.03, left); if (ph >= duty - 0.02) rt = P.tsw >= (1 - duty) / fq * 0.97 ? Math.max(need, 1 / 0.45) : Math.max(1 / P.tsw, need); }
      F.u = Math.min(1, F.u + dt * rt); const u = F.u;
      // điểm đặt chân: vị trí hông lúc chạm + nhà + nửa sải pha chống (chân lướt dưới thân đều hai phía)
      // đích: vị trí hông lúc chạm đất + nhà + nửa sải; bước lướt (thân trượt tới rồi dừng): theo quãng trượt còn lại của thân
      const rem = (1 - u) / rt; let glide = P.dash ? vw * (1 - Math.pow(0.05, Math.max(0, f.stepT || 0))) / 3 + vw * 0.012 : set ? vReal * Math.min(rem, 0.08) : vw * rem; let tgt = X + glide + (home + (P.dash ? 0 : a) + dxk(k) + off) * sc, hs = set ? base : P.hs;
      if (u > 0.86 && F.tfix != null) tgt = F.tfix; else if (u > 0.86) F.tfix = tgt; else F.tfix = null;
      F.tx = tgt; F.lt = P.dash ? toL(tgt, k) - (X - X) : home + a; const rk = rock(hs), ex = set ? 1 : P.ex, e = ss(Math.pow(Math.min(1, u / 0.86), ex)); // tới trên chỗ đặt trước rồi hạ chân (không quệt đất)
      const wx = F.sx + (tgt + rk[0] * sc - F.sx) * e;
      LX[k] = toL(wx, k); { const hj = k ? -3 : 3, lim2 = 62; if (LX[k] - hj > lim2) LX[k] = hj + lim2; else if (LX[k] - hj < -lim2) LX[k] = hj - lim2; } LY[k] = lerp(F.sy, rk[1], ss(u)) - (set ? 4 : P.lift) * Math.sin(Math.PI * Math.pow(u, 0.65));
      // bàn chân trên không: từ góc đạp → gần phẳng giữa chừng (nhấc mũi qua đất) → góc chạm đất
      const mid = 4 + 14 * P.wR;
      PT[k] = u < 0.4 ? lerp(F.sp, mid, ss(u / 0.4)) : lerp(mid, hs, ss((u - 0.4) / 0.6));
      // mũi / gót chân không quệt đất khi bàn chân đang gập
      if (u < 0.92) { const sn = Math.sin(PT[k] * R), cs = Math.cos(PT[k] * R) - 1, low = Math.max(LY[k] + 11 * sn + 2.2 * cs, LY[k] - 5 * sn + 2.2 * cs), c = 1.6 * Math.sin(Math.PI * u); if (low > -c) LY[k] -= low + c; }
      if (u >= 1) { F.pl = true; F.ax = toW(LX[k] - rk[0], k); F.ts = 0; F.sp = hs; F.hs0 = hs; F.sk = false; }
      allSet = false;
    } else {
      const rk = rock(F.sp); LX[k] = toL(F.ax, k) + rk[0]; LY[k] = rk[1]; PT[k] = F.sp;
      if (set && Math.abs(toL(F.ax, k) - home) > 3.5) allSet = false;
      if (set && Math.abs(F.sp - base) > 2) allSet = false;
    }
  }
  // ---------- độ cao hông ----------
  // danh định theo kiểu bước + chùng gối khi đón lực (đi), nén giữa pha chống (chạy); bay: rơi tự do
  let Hn = set ? H0p : P.Hn, anyPl = false;
  for (let k = 0; k < 2; k++) { const F = G[k]; if (!F.pl) continue; anyPl = true; const s = cl(F.ts / Math.max(0.05, F.tst));
    if (!set) { Hn -= P.dip * (s < 0.35 ? Math.sin(Math.PI * s / 0.35) : 0); Hn -= P.cmp * Math.sin(Math.PI * s) * (G[1 - k].pl ? 0.5 : 1); } }
  if (v.land > 0 && v.land0) { const u = 1 - Math.max(0, v.land) / v.land0, pr = u < 0.2 ? u / 0.2 : 1 - ss((u - 0.2) / 0.8); Hn -= pr * 9 * (v.landA || 0.5); }
  if (v.gBrk > 0) { v.gBrk -= dt; Hn -= 3.2 * Math.sin(Math.PI * cl(1 - v.gBrk / 0.32)); }
  let H;
  if (!anyPl && !set) { v.gHv -= 1150 * dt; H = v.gH + v.gHv * dt; if (H < Hn - 6) { H = Hn - 6; v.gHv = 0; } }
  else { const w = 1 - Math.exp(-dt / 0.045); H = v.gH + (Hn - v.gH) * w; }
  // ràng buộc: chân đang chống phải với tới đất (hạ hông mềm, không giật); chân sắp chạm đất góp dần vào ràng buộc
  let lim = 1e9;
  for (let k = 0; k < 2; k++) { const F = G[k], hj = k ? -3 : 3, dx = LX[k] - hj; let m;
    if (F.pl) m = Math.sqrt(Math.max(0, LMX * LMX - dx * dx)) - LY[k];
    else { const rk = rock(set ? 0 : P.hs), tx = (F.lt != null ? F.lt : toL(F.tx, k)) + rk[0] - hj, wgt = ss((F.u - 0.55) / 0.45); if (wgt <= 0) continue; m = Math.sqrt(Math.max(0, LMX * LMX - tx * tx)) - rk[1] + (1 - wgt) * 30; }
    lim = lim > 1e8 ? m : Math.min(lim, m) - Math.pow(Math.max(0, 2.5 - Math.abs(lim - m)), 2) / 10; }
  if (H > lim) { H = lim; }
  // không bao giờ khuỵu sâu hơn ~10 đv dưới độ cao danh định (thà để bàn chân hơi hổng còn hơn xoạc chân)
  if (H < Hn - 10) H = Hn - 10;
  const Hp = v.gH; v.gHv = anyPl || set ? (H - Hp) / Math.max(dt, 1e-3) : v.gHv; v.gH = H;
  // ---------- IK hai chân ----------
  p[10] = 80 - H;
  const fp = v.fp || (v.fp = new Float32Array(2));
  for (let k = 0; k < 2; k++) { const hj = k ? -3 : 3; legIK2(p, k ? 8 : 6, LX[k] - hj, H + LY[k]); fp[k] = PT[k]; G[k].lx = LX[k]; G[k].ly = LY[k]; G[k].lp = PT[k]; }
  // tín hiệu vung tay (chân trước ở trước nhất → +1) & nhún
  { const amp = Math.max(14, Math.abs(a) * 2 + 4), d0 = (LX[0] - LX[1]) - (P.h0 - P.h1); v.gAp = Math.max(-1, Math.min(1, d0 / amp)); v.gBob = cl((H - (P.Hn - P.cmp - P.dip - 2)) / (P.cmp + P.dip + 3)); }
  v.lg = v.lg || new Float32Array(5); v.lg[0] = p[6]; v.lg[1] = p[7]; v.lg[2] = p[8]; v.lg[3] = p[9]; v.lg[4] = p[10]; v.lgT = 0;
  // đã đặt chân xong khi dừng → trả cho footLock
  if (set) { v.gSetT = (v.gSetT || 0) + dt; if (allSet || v.gSetT > 1.2) stopLoco(f, v, p); } else v.gSetT = 0;
  return true; }
function stopLoco(f, v, p) {
  v.loco = 0; const G = v.gs, L = v.fl2 || (v.fl2 = [null, null]); if (!G) return;
  // giao điểm neo cho footLock (bàn chân đang chống); chân đang vung để footLock tự xử lý
  for (let k = 0; k < 2; k++) { const F = G[k]; L[k] = F.pl ? { x: F.ax, sx: 0, tx: 0, u: -1 } : null; F.hs0 = null; }
  if (v.flO) v.flO.fill(0); }
// lăn bàn chân khi không bước (đứng thủ, ra đòn, trúng đòn): gót sau nhón theo độ đổ của ống chân; bàn chân trên không duỗi nhẹ mũi
export function footRoll(f, v, p, dt) {
  const fp = v.fp || (v.fp = new Float32Array(2)); if (v.loco) return;
  const air = !f.ground && !f.fly, k0 = 1 - Math.exp(-dt / 0.06); if (f.beast || v.rag) { fp[0] = fp[1] = 0; return; }
  const g = solve(p); const hipY = J[1];
  for (let k = 0; k < 2; k++) { const i = k ? 8 : 6, ay = J[k ? 21 : 17], lifted = air || g - ay > 4 || p[12] || v.pivY != null;
    const want = lifted ? (f.st === 'down' || f.dead ? 0 : 14) : k ? heelUp(p[i + 1]) : Math.min(heelUp(p[i + 1]) * 0.6, 20) - Math.max(0, Math.min(18, (p[i + 1] - 40) * 0.8));
    fp[k] += (want - fp[k]) * k0;
    if (lifted || Math.abs(fp[k]) < 0.3) continue;
    // nhấc mắt cá theo độ lăn (điểm tựa gót / ô mũi đứng yên trên đất)
    const rk = rock(fp[k]), hj = k ? -3 : 3, ax = J[k ? 20 : 16] + rk[0], yy = ay + rk[1] - hipY;
    legIK2(p, i, ax - hj, yy); }
}
