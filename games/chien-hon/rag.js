// Chiến Hồn – ngã vật lý (ragdoll) và chuyển động phụ (giật đầu khi trúng đòn, dồn trọng tâm).
// Chỉ ảnh hưởng hình vẽ: lõi trận đấu (logic.js) vẫn quyết định vị trí, sát thương, thời gian ngã/đứng dậy.
import { solve, J } from './pose.js';

// 13 điểm theo thứ tự cặp trong J: 0 hông, 1 cổ, 2 đầu, 3 khuỷu trước, 4 tay trước, 5 khuỷu sau, 6 tay sau, 7 gối trước, 8 bàn chân trước, 9 gối sau, 10 bàn chân sau, 11 vai trước, 12 vai sau
const NP = 13;
const RAD = [7, 7, 12, 4, 4, 4, 4, 5, 4, 5, 4, 5, 5];
// [a, b, độ cứng] – thân + đầu gần như cứng, tay chân là các khớp tự do
const LINKS = [[0, 1, 1], [1, 2, 1], [1, 11, 1], [1, 12, 1], [0, 11, 1], [0, 12, 1], [0, 2, 0.6],
  [11, 3, 1], [3, 4, 1], [12, 5, 1], [5, 6, 1], [0, 7, 1], [7, 8, 1], [0, 9, 1], [9, 10, 1]];
// khớp không gập quá: [đầu chi, gốc chi, tỉ lệ tối thiểu so với chiều dài duỗi thẳng]
const MINS = [[0, 8, 0.5], [0, 10, 0.5], [11, 4, 0.35], [12, 6, 0.35], [7, 9, 0.15]];

// trên không: pha tung hứng do react.js tạo dáng (xoay theo lực); ragdoll nhận lại khi đang rơi gần mặt đất → hông/lưng chạm đất trước theo đà xoay
export function ragWanted(f) { return !f.beast && (f.dead || f.st === 'down' || (f.st === 'hit' && f.air && !f.ground && f.vy > 0 && f.t > 0.1 && f.y > -78 * (f.sc || 1))); }

// khớp cục bộ của tư thế đang vẽ, kể cả góc xoay toàn thân p[12] (xoay quanh hông như drawHuman)
function localPoints(v) { const p = v.dp || v.p; solve(p); const o = new Float32Array(NP * 2), a = (p[12] || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), hx = J[0], hy = J[1];
  for (let i = 0; i < NP; i++) { const dx = J[i * 2] - hx, dy = J[i * 2 + 1] - hy; o[i * 2] = hx + c * dx - sn * dy; o[i * 2 + 1] = hy + sn * dx + c * dy; } return o; }

// Bắt đầu ngã: lấy tư thế đang vẽ, đặt vào thế giới, gán vận tốc theo cú đánh.
export function ragStart(f, v, grav) {
  const L = localPoints(v), s = f.sc, fc = f.face, P = new Float32Array(NP * 2), Q = new Float32Array(NP * 2);
  const vx = f.vx || 0, vy = f.vy || 0, dir = v.hitDir || -fc, kick = Math.min(1.6, 0.6 + Math.hypot(vx, vy) / 900);
  const dt = 1 / 120, cont = v.rxAir && !f.dead, w = cont ? (v.rxW || 0) * fc * Math.PI / 180 : 0, hx = f.x + L[0] * fc * s, hy = f.y + L[1] * s;
  for (let i = 0; i < NP; i++) {
    const wx = f.x + L[i * 2] * fc * s, wy = f.y + L[i * 2 + 1] * s; P[i * 2] = wx; P[i * 2 + 1] = wy;
    const h = -L[i * 2 + 1] / 130; // 0 ở chân, ~1 ở đầu: thân trên văng mạnh hơn, chân bị kéo theo → người xoay ngã tự nhiên
    // nối tiếp pha tung hứng: giữ nguyên vận tốc thân + đà xoay (không thêm cú hất mới)
    const ivx = cont ? vx - w * (wy - hy) : vx + dir * (h * 260 - 60) * kick, ivy = cont ? vy + w * (wx - hx) : vy - (1 - h) * 120 * kick;
    Q[i * 2] = wx - ivx * dt; Q[i * 2 + 1] = wy - ivy * dt;
  }
  const rest = LINKS.map(([a, b]) => Math.hypot(P[a * 2] - P[b * 2], P[a * 2 + 1] - P[b * 2 + 1]));
  const mins = MINS.map(([a, b, k], i) => { const full = i < 2 ? (40 + 40) * s : i < 4 ? (30 + 27) * s : 10 * s; return full * k; });
  v.rag = { P, Q, rest, mins, s, face: fc, grav, acc: 0, blend: 0, lvx: vx, lvy: vy, t: 0, out: new Float32Array(NP * 2), settle: 0, imp: 0, impX: 0, thudT: 0 };
}
// điểm nặng (hông, cổ, đầu, vai) – khi đập xuống đất mới tính là "thân chạm đất" (bụi, rung nhẹ)
const HEAVY = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1];
// nảy và ma sát theo khối lượng: thân gần như không nảy, tay chân nảy nhẹ
const BOUNCE = [0.04, 0.04, 0.08, 0.15, 0.17, 0.15, 0.17, 0.1, 0.13, 0.1, 0.13, 0.05, 0.05];

// Mô phỏng (Verlet, bước cố định 1/120 s)
export function ragStep(f, v, dt, W) {
  const r = v.rag; if (!r) return; r.t += dt;
  // nhả ragdoll khi đứng dậy: trộn nhanh (~0,13 s) để thấy rõ động tác dậy; khi còn nằm: ghi nằm sấp (đầu ở phía trước hông) hay nằm ngửa
  if (r.blend > 0) r.blend += dt * 4.5; else v.rxProne = (r.P[4] - r.P[0]) * r.face > 8 ? 1 : 0;
  // cú đánh mới trúng khi đang ngã (tung hứng) → truyền vận tốc mới vào cơ thể
  const dvx = (f.vx || 0) - r.lvx, dvy = (f.vy || 0) - r.lvy; r.lvx = f.vx || 0; r.lvy = f.vy || 0;
  const jolt = !!v.jolt && (Math.abs(dvx) > 60 || dvy < -100); v.jolt = false;
  r.imp = 0; r.thudT -= dt;
  r.acc += Math.min(dt, 0.05); const h = 1 / 120, g = 3050 * r.grav; // trọng lực hơi mạnh hơn thực tế màn hình: rơi dứt khoát, không lơ lửng
  const gvx = (f.ground || f.dead) && !(f.vy < -1) ? (f.vx || 0) * h : 0; // thân đang trượt trên nền (lõi trận đấu): điểm chạm đất trượt theo, ma sát kéo về vận tốc trượt
  const st0 = r.settle0 == null && r.t > 0.5 ? (r.settle0 = r.t) : r.settle0, ts = f.dead && f.main && !f.clone && st0 != null ? r.t - Math.max(1.0, st0 + 0.5) : -1;
  const sg = ts < 0 ? 0 : ts < 0.5 ? Math.sin(Math.PI / 2 * ts / 0.5) : ts < 0.95 ? 0.94 + 0.06 * Math.sin(ts * 31) : ts < 1.25 ? 1 - (ts - 0.95) / 0.3 : 0;
  // ngủ: đã nằm yên hẳn → ngừng mô phỏng (không trôi / rung lăn tăn) cho tới khi có lực mới
  if ((r.zz || 0) > 0.3 && !jolt && sg <= 0 && (f.dead || f.ground) && Math.abs(f.vx || 0) < 1) r.acc = 0;
  while (r.acc >= h) { r.acc -= h;
    const { P, Q } = r;
    for (let i = 0; i < NP; i++) {
      const x = P[i * 2], y = P[i * 2 + 1]; let vx = (x - Q[i * 2]) * 0.9993, vy = (y - Q[i * 2 + 1]) * 0.9993;
      if (jolt) { vx += dvx * h; vy += dvy * h * (0.6 + 0.4 * (i === 2 ? 1.4 : 1)); }
      Q[i * 2] = x; Q[i * 2 + 1] = y; P[i * 2] = x + vx; P[i * 2 + 1] = y + vy + g * h * h;
    }
    if (jolt) r.settle = 0;
    // ma sát khớp: tay chân không vung tự do như dây thừng (giảm chuyển động tương đối giữa hai đầu xương)
    for (let k = 7; k < LINKS.length; k++) { const a = LINKS[k][0], b = LINKS[k][1]; for (let c = 0; c < 2; c++) { const dv = ((P[a * 2 + c] - Q[a * 2 + c]) - (P[b * 2 + c] - Q[b * 2 + c])) * 0.025; Q[a * 2 + c] += dv; Q[b * 2 + c] -= dv; } }
    for (let it = 0; it < 7; it++) {
      for (let k = 0; k < LINKS.length; k++) { const L = LINKS[k], a = L[0], b = L[1], st = L[2]; const ax = P[a * 2], ay = P[a * 2 + 1], bx = P[b * 2], by = P[b * 2 + 1], dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.001, df = (d - r.rest[k]) / d * 0.5 * st;
        P[a * 2] += dx * df; P[a * 2 + 1] += dy * df; P[b * 2] -= dx * df; P[b * 2 + 1] -= dy * df; }
      for (let k = 0; k < MINS.length; k++) { const M = MINS[k], a = M[0], b = M[1], m = r.mins[k]; const dx = P[b * 2] - P[a * 2], dy = P[b * 2 + 1] - P[a * 2 + 1], d = Math.hypot(dx, dy) || 0.001; if (d >= m) continue; const df = (d - m) / d * 0.5;
        P[a * 2] += dx * df; P[a * 2 + 1] += dy * df; P[b * 2] -= dx * df; P[b * 2 + 1] -= dy * df; }
      kneeHint(r);
      for (let i = 0; i < NP; i++) { const rr = RAD[i] * r.s, gy = -rr; if (P[i * 2 + 1] > gy) { const vin = P[i * 2 + 1] - Q[i * 2 + 1]; P[i * 2 + 1] = gy; const vx = P[i * 2] - Q[i * 2];
          // ma sát mặt đất: thân nặng trượt ngắn rồi dừng hẳn, không lướt như trên băng
          Q[i * 2] = P[i * 2] - gvx - (Math.abs(vx - gvx) < 0.35 ? 0 : (vx - gvx) * (HEAVY[i] ? 0.32 : 0.5)); // ma sát nghỉ: trượt rất chậm thì dính hẳn if (Q[i * 2 + 1] < gy) Q[i * 2 + 1] = gy + (gy - Q[i * 2 + 1]) * BOUNCE[i];
          if (it === 0 && HEAVY[i] && vin > r.imp * h) { r.imp = vin / h; r.impX = P[i * 2]; } }
        if (W) { const lim = W - rr; if (P[i * 2] > lim) { P[i * 2] = lim; Q[i * 2] = lim + (P[i * 2] - Q[i * 2]) * 0; } else if (P[i * 2] < -lim) { P[i * 2] = -lim; Q[i * 2] = -lim; } } }
    }
    // còn tỉnh (bị hạ đo ván, chưa K.O.): cơ còn căng – co một gối lên, không nằm thẳng đơ như khúc gỗ
    if (!f.dead && r.t > 0.2) { const k = 0.05 * Math.min(1, (r.t - 0.2) / 0.3); for (let q = 0; q < 2; q++) { const i = q ? 9 : 7, ty = -(q ? 14 : 36) * r.s; if (P[i * 2 + 1] > ty) P[i * 2 + 1] += (ty - P[i * 2 + 1]) * k; } }
    // gục K.O. (đấu sĩ chính): ~1 s sau khi nằm yên cố gượng dậy – chống tay nâng vai, ngẩng đầu – rồi kiệt sức đổ xuống lại (thua cuộc, không bất động như vật vô tri)
    if (sg > 0) { const k = 0.05 * sg; for (let q = 0; q < 4; q++) { const i = STR[q], ty = -STRH[q] * r.s; if (P[i * 2 + 1] > ty) P[i * 2 + 1] += (ty - P[i * 2 + 1]) * k; } }
    // chiếu cứng độ dài xương (đầu-cổ, tay, chân) sau va đất: không bao giờ giãn như cao su
    hardLen(r);
    // nằm yên: vận tốc rất nhỏ trên mặt đất → hãm dần tới đứng hẳn (không rung lăn tăn)
    if (r.t > 0.6) { let m = 0; for (let i = 0; i < NP * 2; i++) m = Math.max(m, Math.abs(P[i] - Q[i])); if (m < 0.25) { const k = m < 0.08 ? 0.5 : 0.8; for (let i = 0; i < NP * 2; i++) Q[i] = P[i] - (P[i] - Q[i]) * k; } }
    // dây neo mềm: giữ hông gần vị trí của lõi trận đấu để lúc đứng dậy không bị lệch
    const tx = f.x - P[0], ty = Math.min(0, f.y - 80 * r.s * 0.2) - P[1]; const kx = f.dead && r.t > 1.2 ? 0 : f.ground || f.dead ? 0.01 : 0.03, ky = f.ground || f.dead ? 0 : 0.02;
    if (Math.abs(tx) > 4) for (let i = 0; i < NP; i++) { P[i * 2] += tx * kx; Q[i * 2] += tx * kx; }
    if (ky && Math.abs(ty) > 30) for (let i = 0; i < NP; i++) { P[i * 2 + 1] += ty * ky; Q[i * 2 + 1] += ty * ky; }
  }
  { let m = 0; for (let i = 0; i < NP * 2; i++) m = Math.max(m, Math.abs(r.P[i] - r.Q[i])); r.zz = m < 0.1 && r.t > 0.6 ? (r.zz || 0) + dt : 0; }
  // tốc độ va đất lớn nhất của thân trong khung này (px/s) – cảnh dùng để tung bụi khi người đổ xuống
  if (r.imp > 260 && r.thudT <= 0) { r.thudT = 0.18; return r.imp; }
  return 0;
}
const STR = [1, 2, 11, 12], STRH = [30, 40, 28, 24]; // cổ, đầu, hai vai: độ cao gượng dậy (đơn vị cục bộ)
const KNEES = [7, 8, 9, 10]; // [gối, bàn chân] trái, phải – hằng số module (không tạo mảng mỗi bước 120 Hz)
// chuỗi [gốc, ngọn, chỉ số LINKS]: ngọn được đặt lại đúng độ dài từ gốc (gốc → khuỷu/gối → bàn tay/bàn chân, cổ → đầu)
const HARD = [[1, 2, 1], [11, 3, 7], [3, 4, 8], [12, 5, 9], [5, 6, 10], [0, 7, 11], [7, 8, 12], [0, 9, 13], [9, 10, 14]];
function hardLen(r) { const P = r.P;
  for (let k = 0; k < HARD.length; k++) { const H = HARD[k], a = H[0], b = H[1], L = r.rest[H[2]]; const dx = P[b * 2] - P[a * 2], dy = P[b * 2 + 1] - P[a * 2 + 1], d = Math.hypot(dx, dy) || 0.001;
    if (Math.abs(d - L) < 0.05) continue; const g = -RAD[b] * r.s; P[b * 2] = P[a * 2] + dx / d * L; P[b * 2 + 1] = Math.min(g, P[a * 2 + 1] + dy / d * L); } }
// gối gập về phía trước của cơ thể (đỡ bị gập ngược trông gãy chân)
function kneeHint(r) {
  const P = r.P, hx = P[0], hy = P[1], nx = P[2], ny = P[3];
  let ux = nx - hx, uy = ny - hy; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
  const fx = -uy * r.face, fy = ux * r.face; // hướng "phía trước" vuông góc với thân
  for (let j = 0; j < 4; j += 2) { const k = KNEES[j], ft = KNEES[j + 1];
    const mx = (hx + P[ft * 2]) / 2, my = (hy + P[ft * 2 + 1]) / 2, d = (P[k * 2] - mx) * fx + (P[k * 2 + 1] - my) * fy;
    if (d < 0) { P[k * 2] -= fx * d * 0.35; P[k * 2 + 1] -= fy * d * 0.35; }
  }
}

// Đổi điểm thế giới sang toạ độ vẽ cục bộ của nhân vật (đã dịch tới ox, oy và lật theo hướng)
export function ragLocal(f, v, ox, oy) {
  const r = v.rag, o = r.out, s = f.sc * (f.fx && f.fx.titan ? 1.12 : 1), fc = f.face;
  for (let i = 0; i < NP; i++) { o[i * 2] = (r.P[i * 2] - ox) * fc / s; o[i * 2 + 1] = (r.P[i * 2 + 1] - oy) / s; }
  return o;
}

// Giật đầu, dồn trọng tâm, bị đẩy lùi: lò xo nhỏ cộng vào tư thế đang vẽ
// fl: ngửa/chúi thân · sv: thân bị đẩy lệch khỏi chân (đơn vị cục bộ) · tq: vặn xoắn vai/hông
export function secondary(f, v, dt) {
  if (v.fl == null) { v.fl = 0; v.flv = 0; v.ln = 0; v.lnv = 0; v.lvx = f.vx || 0; v.sv = 0; v.svv = 0; v.tq = 0; v.tqv = 0; v.hN = f.hitN || 0; v.bN = f.blkN || 0; }
  if (v.rxSkid > 0) v.rxSkid -= dt; if (v.rxAir && !(f.st === 'hit' && f.air && !f.ground) && !v.rag) v.rxAir = 0; // react.js: trượt chân / pha tung hứng
  v._ph = 1; // lõi trận đấu cung cấp lực / hướng / độ cao điểm trúng → phản ứng thân tính ở đây (flinch() chỉ còn đánh dấu)
  if ((f.hitN || 0) !== v.hN) { v.hN = f.hitN || 0; impulse(f, v); }
  if ((f.blkN || 0) !== v.bN) { v.bN = f.blkN || 0; const F = f.blkForce || 0.2, s = f.hitDir === f.face ? -1 : 1; v.flv += s * (6 + F * 14); v.svv += s * F * 45; }
  const acc = Math.max(-4000, Math.min(4000, ((f.vx || 0) - v.lvx) / Math.max(dt, 1 / 240))); v.lvx = f.vx || 0;
  const tl = f.ground && (f.st === 'run' || f.st === 'idle' || f.st === 'block') ? Math.max(-9, Math.min(9, acc * f.face * 0.006)) : 0;
  // khựng hình (thời gian trận đứng yên lúc trúng đòn): lò xo phụ chạy chậm lại → giữ dáng va chạm, nhả ra khi trận chạy tiếp
  const frz = (f.st === 'hit' || f.st === 'atk') && f.t === v.sLT; v.sLT = f.t;
  const d = Math.min(dt, 1 / 30) * (frz ? 0.3 : 1);
  // lò xo tắt dần (hơi vọt qua rồi về) → cảm giác có khối lượng
  v.lnv += ((tl - v.ln) * 160 - v.lnv * 20) * d; v.ln += v.lnv * d;
  v.flv += (-v.fl * 260 - v.flv * 28) * d; v.fl += v.flv * d;
  // đẩy lùi: lò xo cứng hơn, tắt nhanh (thân dồn về sau rồi chân kéo theo), xoắn: lò xo chậm hơn, nặng
  v.svv += (-v.sv * 170 - v.svv * 22) * d; v.sv += v.svv * d;
  v.tqv += (-v.tq * 120 - v.tqv * 19) * d; v.tq += v.tqv * d;
  const p = v.dp || (v.dp = new Float32Array(v.p.length)), k = v.fl, sv = v.sv, tq = v.tq; p.set(v.p);
  if (Math.abs(k) + Math.abs(v.ln) + Math.abs(sv) * 0.05 + Math.abs(tq) < 0.002) return;
  p[0] += v.ln - k * 16 - sv * 0.9; p[1] += k * 22; p[2] -= k * 18 - tq * 14; p[4] -= k * 24 + tq * 20; p[10] += Math.abs(k) * 4 + Math.abs(sv) * 0.25;
  // chân trước bị kéo lê theo thân, chân sau trụ lại
  p[6] -= sv * 0.6; p[8] += sv * 0.3; p[12] += tq * 6;
}
// phản ứng thân theo vật lý cú đánh (f.hitForce 0..1, f.hitDir hướng lực, f.hitY độ cao điểm trúng, f.hitSpin xoắn thân):
// đòn trúng đầu bật ngửa mạnh, đòn trúng thân đẩy lệch thân khỏi chân, đòn thấp (quét chân) làm thân chúi về phía trước; đòn nặng vặn xoắn vai
function impulse(f, v) {
  const F = f.hitForce || 0.2, hy = f.hitY != null ? f.hitY : 0.6, low = f.hitLvl === 'low', s = f.hitDir === f.face ? -1 : 1, pw = 0.75 + F * 2.9;
  v.flv += s * (12 + pw * 9) * (low ? -0.45 : 0.55 + hy * 0.65);
  v.svv += s * Math.max(0, pw - 1.0) * 55 * (low ? 0.4 : 1);
  v.tqv += (f.hitSpin || 0) * 7;
  v.hitDir = f.hitDir;
}
// trúng đòn trực diện → ngửa ra sau; bị đánh sau lưng → chúi về trước. power ~1 (nhẹ) … 4 (rất nặng)
export function flinch(v, power, dir, face) { v.jolt = true; if (v._ph) { v.hitDir = dir; return; } if (v.fl == null) return; const s = dir === face ? -1 : 1;
  v.flv += s * (12 + power * 9);
  // đòn nặng mới làm thân lệch thấy rõ; đòn nhẹ gần như chỉ giật đầu
  const hv = Math.max(0, power - 1.2); v.svv += s * hv * 55; v.tqv += (Math.random() < 0.5 ? -1 : 1) * hv * 2.2;
  v.hitDir = dir; }
// vị trí + vận tốc bàn tay trước trong mô phỏng (toạ độ thế giới) – để thả rơi vũ khí khi gục
export function ragHand(v) { const r = v.rag; if (!r) return null; const P = r.P, Q = r.Q; return [P[8], P[9], (P[8] - Q[8]) * 120, (P[9] - Q[9]) * 120, P[0], P[1]]; }
