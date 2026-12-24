// Động tác 3D theo cơ học người thật cho các họ vũ khí cầm tay (đợt 37 – melee2). Chạy trong hệ nhân vật của Rig (px: x tới trước, y lên, z sang phải),
// sau khi bản 2D (stepPose) đã cho nhịp và tầm đòn: ở đây chỉ dựng lại QUỸ ĐẠO tay và độ vặn thân cho đúng người thật.
// - Quyền (tay không, găng, tonfa): jab/cross thẳng từ thế thủ ra đúng tầm (duỗi hết tay đúng khung chạm), vai bên đấm dồn tới nhờ vặn hông,
//   tay kia áp cằm, rút tay về theo đúng đường ra; móc ngang khuỷu ngang vai; móc ngược hạ vai rồi bật lên, khuỷu gập; đấm bổ (overhand) vòng trên xuống.
// Không cấp phát mỗi khung: mọi vectơ tạm là biến mô-đun / trường của rig.
import * as T from '../vendor/three.min.js';
import { VARS } from '../../pose.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, u) => a + (b - a) * u;
const S5 = (u) => { u = clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); }; // smootherstep: vận tốc hình chuông như cú đấm thật
const EO = (u, p) => 1 - Math.pow(1 - clamp(u, 0, 1), p || 2.4);
const _t = new T.Vector3(), _s = new T.Vector3(), _g = new T.Vector3(), _m = new T.Vector3();
const ARM = 57.8;
const TL = { cross1: 0.3, jab: 0.22, body: 0.25, cross: 0.26, hook: 0.4, upper: 0.48, over: 0.4 }; // phần thời gian nạp trước khi phóng tay (theo a0)
const DROP = { cross1: 3, jab: 2, body: 4, cross: 2, hook: 0, upper: 36, over: -8 }; // vai → cổ tay (px) của khung xương 3D (30.4 + 27.4)

// họ quyền: tay không / găng / tonfa / găng gai… (draw.t none|gaunt|tonfa thuộc nhóm hand)
export function boxFam(w) { const t = w && w.draw && w.draw.t; return !!w && w.g === 'hand' && (t === 'none' || t === 'gaunt' || t === 'tonfa' || !t); }
// móng / katar: đâm thẳng từ hông như cú đấm thẳng (lưỡi nối dài nắm đấm), móc ngược như uppercut
const bladeFist = (w) => { const t = w && w.draw && w.draw.t; return !!w && w.g === 'hand' && (t === 'claw' || t === 'katar'); };
// loại cú đấm theo tư thế 2D + biến thể: tay (1 = phải, −1 = trái) và quỹ đạo
function punchKind(m, v, w) { const p = m.pose, vr = v.vr;
  if (bladeFist(w)) return p === 'thrust' ? { h: 1, k: m.id === 'rapid' ? 'jab' : 'cross1' } : p === 'uppercut' ? { h: 1, k: 'upper' } : null;
  if (p === 'punch') { if (vr && VARS.punch && vr === VARS.punch[0]) return { h: 1, k: 'hook' }; if (vr && VARS.punch && vr === VARS.punch[1]) return { h: 1, k: 'body' }; return { h: 1, k: m.duck ? 'body' : 'jab' }; }
  if (p === 'punch2') { if (vr && VARS.punch2 && vr === VARS.punch2[0]) return { h: -1, k: 'over' }; return { h: -1, k: 'cross' }; }
  if (p === 'uppercut') return { h: 1, k: 'upper' };
  return null; }

// trước khi dựng vai: độ vặn thân (rad, cộng vào psi ngực; hông theo 60 %) của cú đấm đang ra – trả về null nếu không phải cú đấm
export function boxPre(r, f, v, m, on, dt) { const B = r.bx || (r.bx = { m: null, K: null, tw: 0, w: 0, on: 0, lR: new T.Vector3(), lL: new T.Vector3(), gR: new T.Vector3(36, 4, -5), gL: new T.Vector3(10, 4, -3), live: 0 });
  let tw = 0, K = null;
  if (on && (boxFam(f.w) || bladeFist(f.w)) && v.mvRef === m && !m.leg && !f.mv.nohit) { K = m === B.m ? B.K : punchKind(m, v, f.w);
    if (K) { const t = f.t, a0 = m.a0, du = m.dur, tl = a0 < 0.07 ? 0 : a0 * TL[K.k], hd = Math.min(0.03, (m.a1 - a0) * 0.35), s = K.h, big = K.k === 'hook' ? 0.8 : K.k === 'cross' || K.k === 'over' || K.k === 'cross1' ? 0.7 : K.k === 'upper' ? 0.5 : 0.42, ld = -0.18 * big / 0.5;
      // nạp: vai bên đấm lùi nhẹ → vặn hông bung vai tới đúng khung chạm → giữ một nhịp → trả về theo nhịp rút tay
      const q = t < tl ? ld * S5(t / tl) : t < a0 ? lerp(ld, big, S5((t - tl) / (a0 - tl))) : t < a0 + hd ? big : big * (1 - EO((t - a0 - hd) / Math.max(0.04, du - a0 - hd), 2));
      tw = s * q; } }
  B.tw += (tw - B.tw) * Math.min(1, dt * 40); B.K = K; return K; }

// sau khi dựng vai: quỹ đạo hai tay (hệ nhân vật) – hR/hL/eR/eL là đích IK; wd: hướng nắm đấm
export function boxHands(r, f, v, m, P, hR, hL, eR, eL, wd, we, sc) { const B = r.bx, K = B && B.K;
  // thế thủ của chính bản 2D (đo lúc đứng thủ) – cú đấm rút về đúng chỗ đó
  if (!K) { if ((f.st === 'idle' || f.st === 'run') && f.ground) { B && B.gR.lerp(_t.subVectors(hR, P.shR), 0.2); B && B.gL.lerp(_t.subVectors(hL, P.shL), 0.2); } if (B) B.live = 0; return false; }
  const t = f.t, a0 = m.a0, du = m.dur, tl = a0 < 0.07 ? 0 : a0 * TL[K.k], hd = Math.min(0.03, (m.a1 - a0) * 0.35), s = K.h, sh = s > 0 ? P.shR : P.shL, sh2 = s > 0 ? P.shL : P.shR;
  const H = s > 0 ? hR : hL, E = s > 0 ? eR : eL, H2 = s > 0 ? hL : hR, E2 = s > 0 ? eL : eR, G = s > 0 ? B.gR : B.gL, G2 = s > 0 ? B.gL : B.gR, last = s > 0 ? B.lR : B.lL, last2 = s > 0 ? B.lL : B.lR;
  // điểm khởi: đòn mới → tay đang ở đâu (đầu ra của khung trước nếu vừa đấm, không thì tư thế 2D) tính theo vai
  if (B.m !== m) { B.m = m; B.st = B.st || new T.Vector3(); B.st2 = B.st2 || new T.Vector3(); if (B.live) { B.st.copy(last); B.st2.copy(last2); } else { B.st.subVectors(H, sh); B.st2.subVectors(H2, sh2); } }
  // đích: cao theo vùng trúng (đầu / thân / thấp), tay duỗi ~96 % tầm, nắm về đường giữa
  const hb = m.hb, cy = -(hb[1] + hb[3] * 0.5) * (f.sc || 1), lo = K.k === 'body' || m.duck;
  if (K.k === 'jab' || K.k === 'cross' || K.k === 'body' || K.k === 'cross1') { const ty = lo ? Math.min(sh.y - 26, cy) : Math.max(sh.y - 6, Math.min(sh.y + 3, cy + 30)), tz = -s * 1.5, dy = ty - sh.y, dz = tz - sh.z, R2 = ARM * (m.id === 'rapid' ? 0.84 : 0.96), dx = Math.sqrt(Math.max(36, R2 * R2 - dy * dy - dz * dz));
    _t.set(sh.x + dx, ty, tz); }
  else if (K.k === 'hook') _t.set(sh.x + 30, sh.y - 1, -s * 10); // khuỷu ngang vai, cẳng tay ngang, nắm qua đường giữa
  else if (K.k === 'upper') _t.set(sh.x + 36, sh.y + 8, -s * 3); // nắm tới cằm đối thủ, khuỷu gập ~90°, lòng bàn tay ngửa về mình
  else _t.set(sh.x + 44, sh.y - 12, -s * 4); // đấm bổ: vòng trên vai rồi chúi xuống mặt đối thủ
  // vị trí theo nhịp: nạp (chùng nhẹ) → phóng (vận tốc hình chuông, chạm đúng a0) → giữ → rút theo đường cũ về thế thủ
  const st = _s.copy(B.st).add(sh); let u, x, y, z;
  if (t < tl) { const q = S5(t / tl); x = st.x - 3 * q; y = st.y - DROP[K.k] * q; if (K.k === 'upper') { x -= 2 * q; z += -s * 4 * q; } z = st.z + (K.k === 'hook' ? s * 8 : 0) * q; H.set(x, y, z); }
  else if (t < a0) { u = (t - tl) / Math.max(0.01, a0 - tl); u = a0 < 0.07 ? 0.8 * u + 0.2 * S5(u) : 0.45 * u + 0.55 * S5(u); // đòn cực nhanh (≤ 4 khung): chia đều quãng đường cho từng khung
    const ox = st.x - 3, oy = st.y - DROP[K.k], oz = st.z + (K.k === 'hook' ? s * 8 : 0) - (K.k === 'upper' ? s * 4 : 0), ox2 = K.k === 'upper' ? ox - 2 : ox;
    H.set(lerp(ox2, _t.x, u), lerp(oy, _t.y, u), lerp(oz, _t.z, u));
    // cung đường: móc ngang vòng ra ngoài rồi vào, móc ngược đi lên theo hình chữ J, đấm bổ vồng lên trên vai
    const b = Math.sin(Math.PI * u); if (K.k === 'hook') { H.z += s * 12 * b; H.x -= 6 * b; } else if (K.k === 'upper') { H.x -= 6 * b; H.y -= 4 * b; } else if (K.k === 'over') { H.y += 16 * b; H.z += s * 4 * b; } }
  else if (t < a0 + hd) H.copy(_t);
  else { u = EO((t - a0 - hd) / Math.max(0.04, (du - a0 - hd) * 0.9), 2.2); _g.copy(G).add(sh); H.set(lerp(_t.x, _g.x, u), lerp(_t.y, _g.y, u) - 4 * Math.sin(Math.PI * u), lerp(_t.z, _g.z, u)); }
  // khuỷu: thẳng → khuỷu xuôi xuống hơi mở; móc ngang → khuỷu nâng ngang vai ra ngoài; móc ngược → khuỷu dưới nắm
  _m.addVectors(sh, H).multiplyScalar(0.5);
  if (K.k === 'hook') E.set(_m.x - 4, sh.y + 2, sh.z + s * 16); else if (K.k === 'upper') E.set(H.x - 8, H.y - 26, lerp(sh.z, H.z, 0.5) + s * 5); else E.set(_m.x - 2, _m.y - 12, _m.z + s * 5);
  // tay kia: áp cằm (nắm trước má, khuỷu khép che sườn) – từ chỗ đang ở dời về trong nửa đầu đòn, cuối đòn về thế thủ
  const k2 = t < a0 ? S5(t / Math.max(0.01, a0)) : 1 - S5((t - a0 - hd) / Math.max(0.04, du - a0 - hd));
  _g.set(P.neck.x + 12, P.neck.y - 4, P.neck.z - s * 8); _s.copy(B.st2).add(sh2); _t.copy(G2).add(sh2);
  const kk = t < a0 ? k2 : 1; H2.set(lerp(t < a0 ? _s.x : _t.x, _g.x, kk * 0.85 + 0.15 * k2), lerp(t < a0 ? _s.y : _t.y, _g.y, kk * 0.85 + 0.15 * k2), lerp(t < a0 ? _s.z : _t.z, _g.z, kk * 0.85 + 0.15 * k2));
  if (t >= a0) { const r2 = 1 - k2; H2.set(lerp(_g.x, _t.x, r2), lerp(_g.y, _t.y, r2), lerp(_g.z, _t.z, r2)); }
  E2.set(lerp(sh2.x, H2.x, 0.4) - 4, Math.min(sh2.y, H2.y) - 22, sh2.z + (H2.z - sh2.z) * 0.3 - s * 4);
  // nắm đấm thẳng theo cẳng tay (cổ tay không gập)
  wd.subVectors(H, E).normalize();
  B.lR.subVectors(hR, P.shR); B.lL.subVectors(hL, P.shL); B.live = 1; void we; void sc; return true; }
// thân của cú đấm: bản 2D đổ người ~30° và khuỵu ~20 cm cho mỗi cú jab (dễ đọc ở 2D) – người thật chỉ nghiêng 5–10°, hạ hông vài phân,
// sức đến từ vặn hông. Giữ ~40 % độ lệch thân/chân so với tư thế lúc bắt đầu đòn (tay do boxHands dựng riêng).
const BODY_I = [0, 1, 6, 7, 8, 9, 10];
export function boxBody(r, f, v, p) { const m = f.mv, B = r.bx; if (!B) return;
  const on = f.st === 'atk' && m && !m.leg && !v.rag && v.mvRef === m && (boxFam(f.w) || bladeFist(f.w)) && punchKind(m, v, f.w);
  if (!on) { B.pm = null; B.plive = 0; return; }
  if (B.pm !== m) { B.pm = m; B.p0 = B.p0 || new Float32Array(13); if (!B.pl || !B.plive) B.p0.set(p); else B.p0.set(B.pl); }
  const k = 0.4; for (const i of BODY_I) p[i] = B.p0[i] + (p[i] - B.p0[i]) * k;
  (B.pl || (B.pl = new Float32Array(13))).set(p); B.plive = 1; }
export function boxBodyOff(r) { if (r.bx) r.bx.plive = 0; }
