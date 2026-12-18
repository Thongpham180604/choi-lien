// Chiến Hồn – vẽ nhân vật, quái thú và vũ khí (vector, không ảnh).
import { ragLocal, secondary } from './rag.js';
import { POSE, N, solve, J, lerpP, ease, easeOut, STYLE, follow, castPose, pickVar } from './pose.js';
import { SKILL } from './data.js';
import { ARMOR, BEASTS } from './data.js';

const R = Math.PI / 180;
const shadeCache = new Map();
export function shade(hex, k) {
  const key = hex + k; let v = shadeCache.get(key); if (v) return v;
  let c = hex.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  v = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; shadeCache.set(key, v); return v;
}
export function rgba(hex, a) { const key = hex + '@' + a; let v = shadeCache.get(key); if (v) return v; let c = hex.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; v = 'rgba(' + parseInt(c.slice(0, 2), 16) + ',' + parseInt(c.slice(2, 4), 16) + ',' + parseInt(c.slice(4, 6), 16) + ',' + a + ')'; shadeCache.set(key, v); return v; }
const OUT = '#14101f', OL = 'rgba(18,12,28,0.92)';
const SKINS = ['#f3d2b5', '#e8b98f', '#c98d63', '#8d5a3b', '#f6e0c8'];
const HAIRS = ['spiky', 'short', 'tied', 'long', 'mohawk', 'swept'];
const HAIRC = ['#1e1a2a', '#3a2a20', '#f2d16a', '#e8536f', '#ffffff', '#5a8fe0', '#7a4a2a', '#2a2a3a'];
export const LOOKS = { SKINS, HAIRS, HAIRC };
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
export function lookFor(f) {
  if (f.look) return f.look;
  const h = hash(f.name || f.id);
  return { skin: SKINS[h % 5], hair: HAIRS[(h >> 3) % HAIRS.length], hairC: HAIRC[(h >> 7) % HAIRC.length], outfit: f.col, pants: '#2a2638' };
}

// ---------- trạng thái hiển thị riêng từng đấu sĩ ----------
export function visOf(vis, f) {
  let v = vis.get(f.id);
  if (!v) { v = { p: Float32Array.from(POSE.guard), tgt: new Float32Array(N), run: 0, trail: [], scarf: null, flash: 0, hp: f.hp, hpLag: f.hp, en: f.en, blink: 0, bob: 0, wing: 0, after: [], lastSt: '', seed: Math.random() * 10 }; vis.set(f.id, v); }
  return v;
}
function guardPose(f) { const w = f.w; if (w.kind === 'gun') return POSE.guardGun; if (w.g === 'heavy') return POSE.guardHeavy; if (styleOf(f) === 'katana') return POSE.guardKatana; if (w.draw && w.draw.t === 'pole') return POSE.guardPole; if (w.draw && w.draw.shield) return POSE.guardShield; if (w.g === 'hand') return POSE.guardFist; return POSE.guard; }

// Chọn tư thế đích từ trạng thái lõi
const CASTG = Float32Array.from([18, -4, 70, 90, 70, 90, 46, -2, -44, -54, 12, 90, 0]);
// nhóm vũ khí → bộ đòn riêng
function styleOf(f) { const d = f.w.draw || {}, t = d.t, id = f.w.tpl || f.w.base || f.w.id;
  if (id === 'rapier') return 'rapier'; if (id === 'katana' || id === 'energy') return 'katana';
  if (t === 'none' || t === 'gaunt' || t === 'tonfa') return f.w.g === 'hand' ? 'fist' : null;
  if (t === 'claw' || d.twin || t === 'katar') return 'claw';
  if (f.w.g === 'heavy') return 'heavy'; if (f.w.g === 'pole' && t !== 'whip') return 'pole';
  if (d.shield) return 'shield'; return null; }
// chuỗi động lực: chân & hông khởi động trước, thân theo sau, cánh tay rồi cẳng tay, vũ khí sau cùng (như roi quất)
const LAG = [0.06, 0.16, 0.12, 0.24, 0.1, 0.2, 0, 0.04, 0, 0.04, 0, 0.3, 0];
function chain(out, a, b, u, fn) { for (let i = 0; i < N; i++) { const l = LAG[i], k = fn(Math.max(0, Math.min(1, (u - l) / (1 - l)))); out[i] = a[i] + (b[i] - a[i]) * k; } }
export function targetPose(f, v, dt) {
  const out = v.tgt, st = f.st;
  v.tw = null; v.hop = 0; v.twT = 0; v.lungeT = 0;
  if (st === 'hit' && v.hs !== 'hit') v.hitV = Math.random() < 0.5 ? 1 : 0; v.hs = st;
  let k = 22;
  if (f.dead) { lerpP(out, POSE.down, POSE.down, 0); k = 10; }
  else if (st === 'atk' && f.mv) {
    const m = f.mv, t = f.t;
    if (v.mvRef !== m || t < v.lastT) { v.mvRef = m; v.vr = f.beast || f.w.kind === 'gun' ? null : pickVar(m.pose, f.w.g === 'hand', Math.random()); }
    v.lastT = t;
    const vr = v.vr, st3 = STYLE[styleOf(f)], tri = vr ? vr.tri : st3 && st3[m.pose], pp = tri || POSE[m.pose] || POSE.punch, fo = tri ? tri[2] : follow(pp);
    const rec = m.a1 + (m.dur - m.a1) * 0.38;
    // nhịp đòn có trọng lượng: lấy đà chậm rồi giữ, ra đòn bật nhanh, vũ khí trễ sau cổ tay rồi quất qua, theo đà quá đà rồi mới thu
    const ua = t / Math.max(0.01, m.a0), us = (t - m.a0) / Math.max(0.01, m.a1 - m.a0), g = guardPose(f), wpn = f.w.kind !== 'gun' && f.w.g !== 'hand';
    if (t < m.a0) { chain(out, g, pp[0], Math.min(1, ua * 1.25), ease); if (wpn) out[11] = g[11] + (pp[0][11] - g[11]) * ease(Math.min(1, ua * 1.25)) + (pp[0][11] - g[11]) * 0.12 * Math.sin(Math.PI * Math.min(1, ua)); }
    else if (t < m.a1) { chain(out, pp[0], pp[1], us, (u) => 1 - (1 - u) * (1 - u)); if (wpn) out[11] = pp[0][11] + (pp[1][11] - pp[0][11]) * Math.min(1, us * us * 1.6); }
    else if (t < rec) { const ur = easeOut((t - m.a1) / Math.max(0.01, rec - m.a1)); lerpP(out, pp[1], fo, ur); if (wpn) out[11] = pp[1][11] + (fo[11] - pp[1][11]) * 1.6 * Math.sin(Math.min(1, ur) * Math.PI * 0.62) ; }
    else lerpP(out, fo, g, ease((t - rec) / Math.max(0.01, m.dur - rec)));
    // dồn trọng tâm: lùi người khi lấy đà, bước dồn tới khi ra đòn, hạ gối lúc chạm
    if ((f.ground || f.dead) && !m.dive && f.w.kind !== 'gun') { const heavy = f.w.g === 'heavy' ? 1.5 : 1, L = (m.back ? -8 : m.pose === 'kick' || m.pose === 'sweep' ? 5 : f.w.g === 'hand' ? 12 : 15) * heavy;
      v.lungeT = t < m.a0 ? -5 * heavy * ease(ua) : t < m.a1 ? -5 * heavy + (L + 5 * heavy) * (1 - (1 - us) * (1 - us)) : t < rec ? L : L * (1 - ease((t - rec) / Math.max(0.01, m.dur - rec)));
      const sk = (t < m.a0 ? ease(ua) * 0.6 : t < rec ? 1 : 1 - ease((t - rec) / Math.max(0.01, m.dur - rec))) * 5 * heavy;
      if (m.pose !== 'kick' && m.pose !== 'uppercut' && m.pose !== 'sweep') { out[6] += sk; out[7] -= sk * 1.2; out[8] += sk * 0.8; out[9] -= sk * 1.1; } }
    k = 80;
    // vặn hông-vai: lấy đà xoay người ra sau, ra đòn bung về trước, rồi thu về (tay không vặn mạnh hơn)
    if (!m.dive && f.w.kind !== 'gun' && !f.beast) { const amp = f.w.g === 'hand' ? 0.62 : f.w.g === 'heavy' ? 0.5 : 0.4, kick = m.pose === 'kick' ? 0.4 : 1;
      v.twT = (t < m.a0 ? -0.75 * ease(t / Math.max(0.01, m.a0)) : t < m.a1 ? -0.75 + 1.75 * easeOut((t - m.a0) / Math.max(0.01, m.a1 - m.a0)) : t < rec ? 1 : 1 - ease((t - rec) / Math.max(0.01, m.dur - rec))) * amp * kick; }
    if (vr) { const u = ease(t / Math.max(0.02, m.a1)), hu = Math.min(1, t / Math.max(0.02, rec));
      if (vr.rot) out[12] = t < rec ? vr.rot * u : 0;
      if (vr.tw) v.tw = t < m.a1 + 0.02 ? vr.tw * u : null;
      if (vr.hop && (f.ground || f.fly)) v.hop = vr.hop * Math.sin(Math.PI * hu); }
  } else if (st === 'block') { out.set(POSE.block); k = 40; if (v.bk > 0) { const q = v.bk / 0.14; out[0] -= 8 * q; out[2] -= 10 * q; out[4] -= 8 * q; out[1] += 6 * q; out[11] -= 6 * q; }
    if (Math.abs(f.vx) > 15) { v.run += Math.abs(f.vx) * dt / (60 * (f.sc || 1)) * Math.PI; const s = Math.sin(v.run), c = Math.cos(v.run); out[6] = 22 + s * 18; out[7] = out[6] - 10 - Math.max(0, c) * 40; out[8] = -22 - s * 18; out[9] = out[8] - 10 - Math.max(0, -c) * 40; out[10] += Math.abs(s) * 3; } }
  else if (st === 'hit') { if (f.air && !f.ground) lerpP(out, POSE.hit, POSE.fall, 0.5); else out.set(f.stun > 0.45 ? POSE.stagger : v.hitV ? POSE.hitGut : POSE.hit); k = 40; v.twT = v.hitV ? 0.3 : -0.35; }
  else if (st === 'down') { out.set(POSE.down); k = 18; }
  else if (st === 'getup') { const u = f.t / 0.35; if (u < 0.45) lerpP(out, POSE.down, POSE.kneel, ease(u / 0.45)); else lerpP(out, POSE.kneel, guardPose(f), ease((u - 0.45) / 0.55)); k = 60; }
  else if (st === 'dodge') { if (f.dodgeDir === f.face) { out.set(POSE.roll); out[12] = 360 * ease(f.t / 0.3); } else out.set(POSE.backstep); k = 60; }
  else if (st === 'cast') { const cp = castPose(SKILL[f.skillId]), u = f.castT > 0 ? Math.min(1, f.t / f.castT) : 1; lerpP(out, cp[0], cp[1], u < 0.7 ? 0 : ease((u - 0.7) / 0.3)); v.rel = 0.26; v.relP = cp[1]; k = u < 0.7 ? 26 : 70; }
  else if (st === 'chan') { const sk = SKILL[f.skillId]; if (f.dash) out.set(POSE.dashsk); else if (sk && sk.t === 'gatling') { const a = Math.sin(f.t * 42); out.set(CASTG); out[2] = 70 + a * 25; out[3] = 90 + a * 10; out[4] = 70 - a * 25; out[5] = 90 - a * 10; out[0] = 18 + a * 4; } else { out.set(castPose(sk)[1]); const tr = Math.sin(f.t * 60) * 1.2; out[0] += tr; out[2] += tr; out[4] -= tr; } k = 40; }
  else if (st === 'shoot') { const fp = f.w.fire.p; out.set(fp === 'arrow' && f.w.draw.t === 'bow' ? POSE.bowAim : (f.w.draw.t === 'none' ? POSE.throwW[1] : POSE.shoot)); out[0] -= 4; k = 60;
    // giật súng: nòng hất lên, vai bật ra sau, người lùi nhẹ – súng nặng giật mạnh hơn
    if (f.w.kind === 'gun' && fp !== 'arrow') { const d = f.w.draw || {}, big = d.tube || d.wide || d.barrels || (f.w.dmg || 0) > 60 ? 1.8 : d.t === 'gun' && (d.len || 30) < 26 ? 0.7 : 1, r = Math.exp(-f.t * 26) * big;
      out[2] += 10 * r; out[3] += 16 * r; out[11] += 14 * r; out[0] -= 6 * r; out[1] -= 4 * r; out[4] += 8 * r; out[5] += 10 * r; v.lungeT = -5 * r; k = 120; } }
  else if (!f.ground && !f.fly) { // bật nhảy duỗi người, lên đỉnh co gối, rơi xuống duỗi chân đón đất
    const apex = 1 - Math.min(1, Math.abs(f.vy) / 420); if (f.vy > 250) lerpP(out, POSE.air, POSE.fall, Math.min(1, (f.vy - 250) / 450)); else lerpP(out, POSE.air, POSE.tuck, apex * 0.85); k = 16; }
  else if (st === 'run') {
    // nhịp bước theo quãng đường thật (chân không trượt), đi chậm bước ngắn, chạy nhanh bước dài + nhún hông
    const spd = Math.abs(f.vx), sp = Math.min(1.15, spd / 340), back = f.vx * f.face < 0 ? -1 : 1, stride = (70 + 60 * Math.min(1, sp)) * (f.sc || 1);
    v.run += (spd * dt / stride) * Math.PI * back;
    const s = Math.sin(v.run), c = Math.cos(v.run), g = guardPose(f), gun = f.w.kind === 'gun', a = 0.45 + 0.55 * Math.min(1, sp);
    out.set(g);
    out[0] = (back > 0 ? 4 + 13 * sp : -4) + c * 1.5 * sp; out[1] = -out[0] * 0.35;
    out[10] = 3 + Math.abs(s) * 6 * a - (sp > 0.8 ? 2 : 0);
    out[6] = 6 + s * 40 * a; out[7] = out[6] - 12 - Math.max(0, c) * 78 * a;
    out[8] = 6 - s * 40 * a; out[9] = out[8] - 12 - Math.max(0, -c) * 78 * a;
    if (!gun && f.w.g === 'hand') { out[2] = 30 - s * 42 * a; out[3] = out[2] + 95 + sp * 10; out[4] = 22 + s * 42 * a; out[5] = out[4] + 95 + sp * 10; }
    else if (!gun) { out[4] = 8 + s * 44 * a; out[5] = out[4] + 70; out[2] = g[2] - s * 6 * a; out[3] = g[3] - s * 6 * a; }
    else { out[4] = g[4] + s * 6 * a; out[5] = g[5] + s * 6 * a; }
    k = 26;
  } else { // thế thủ: nhún gối theo nhịp, tay đung đưa nhẹ, thở
    out.set(guardPose(f)); const ph = performance.now() / 1000 * 5.4 + v.seed, br = Math.sin(ph), d = (br + 1) * 2.6;
    out[6] += d; out[7] -= d * 1.2; out[8] += d * 0.8; out[9] -= d * 1.1; out[0] += br * 1.2; out[1] -= br * 0.8;
    out[2] += Math.sin(ph + 0.6) * 2.4; out[3] += Math.sin(ph + 0.9) * 3.2; out[4] += Math.sin(ph + 1.2) * 2; out[11] += Math.sin(ph + 0.7) * 2.5; k = 16; }
  if (v.rel > 0 && st !== 'cast') { v.rel -= dt; if (st === 'idle' || st === 'run' || st === 'air' || st === 'chan') { lerpP(out, out, v.relP, Math.min(1, v.rel / 0.26)); k = Math.max(k, 24); } else v.rel = 0; }
  return k;
}
export function stepPose(f, v, dt) {
  const k = targetPose(f, v, dt), a = 1 - Math.exp(-k * dt), p = v.p, t = v.tgt;
  v.twist = (v.twist || 0) + ((v.twT || 0) - (v.twist || 0)) * (1 - Math.exp(-(f.st === 'atk' ? 34 : 14) * dt));
  v.lunge = (v.lunge || 0) + ((v.lungeT || 0) - (v.lunge || 0)) * (1 - Math.exp(-(f.st === 'atk' ? 30 : 10) * dt));
  if (v.bk > 0) v.bk -= dt;
  const air = !f.ground && !f.fly; if (v.wasAir && !air && !f.dead && f.st !== 'down') v.land = 0.2; v.wasAir = air;
  if (v.land > 0) { v.land -= dt; const d = Math.sin(Math.max(0, v.land) / 0.2 * Math.PI) * 12; t[6] += d; t[7] -= d * 1.3; t[8] += d; t[9] -= d * 1.2; t[0] += d * 0.5; }
  for (let i = 0; i < N; i++) { let d = t[i] - p[i]; if (i === 12 && Math.abs(d) > 180 && t[i] === 0) { p[i] = 0; continue; } p[i] += d * a; }
  if (f.st === 'atk' && f.mv && f.t >= f.mv.a0 - 0.01 && f.t <= f.mv.a1 + 0.03) for (let i = 0; i < N; i++) p[i] += (t[i] - p[i]) * 0.6;
  secondary(f, v, dt);
}

// ---------- vẽ một chi (2 đoạn) ----------
function seg2(ctx, x1, y1, x2, y2, x3, y3, w1, w2, col, out) {
  ctx.strokeStyle = out; ctx.lineWidth = w1 + 3.4; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.lineWidth = w2 + 3.4; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.lineWidth = w2; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
}
function circ(ctx, x, y, r, fill, out) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (out) { ctx.strokeStyle = out; ctx.lineWidth = 1.5; ctx.stroke(); } }

// ---------- chi có khối (thon ở khớp, phình ở bắp, đổ bóng mặt khuất, viền sáng mặt hứng sáng) ----------
const LX = 0.5, LY = -0.866, LPX = new Float64Array(5), LPY = new Float64Array(5), LNX = new Float64Array(5), LNY = new Float64Array(5), LW = new Float64Array(5), LWP = new Float64Array(5), LWM = new Float64Array(5);
function limbPts(ax, ay, bx, by, cx, cy, w) {
  let u1x = bx - ax, u1y = by - ay; const l1 = Math.hypot(u1x, u1y) || 1; u1x /= l1; u1y /= l1;
  let u2x = cx - bx, u2y = cy - by; const l2 = Math.hypot(u2x, u2y) || 1; u2x /= l2; u2y /= l2;
  let nbx = -u1y - u2y, nby = u1x + u2x; const lb = Math.hypot(nbx, nby); if (lb < 0.35) { nbx = -u1y; nby = u1x; } else { nbx /= lb; nby /= lb; }
  LPX[0] = ax; LPY[0] = ay; LPX[1] = ax + (bx - ax) * 0.42; LPY[1] = ay + (by - ay) * 0.42; LPX[2] = bx; LPY[2] = by; LPX[3] = bx + (cx - bx) * 0.38; LPY[3] = by + (cy - by) * 0.38; LPX[4] = cx; LPY[4] = cy;
  LNX[0] = LNX[1] = -u1y; LNY[0] = LNY[1] = u1x; LNX[2] = nbx; LNY[2] = nby; LNX[3] = LNX[4] = -u2y; LNY[3] = LNY[4] = u2x;
  const two = w.length >= 10; for (let i = 0; i < 5; i++) { LWP[i] = w[i] * 0.5; LWM[i] = (two ? w[i + 5] : w[i]) * 0.5; LW[i] = (LWP[i] + LWM[i]) * 0.5; }
}
// đường viền một phía: s = +1 / -1, k = tỉ lệ độ rộng
function side(ctx, s, k, rev) {
  const m = k * s, Wd = s > 0 ? LWP : LWM; let i = rev ? 4 : 0; const d = rev ? -1 : 1;
  ctx.lineTo(LPX[i] + LNX[i] * Wd[i] * m, LPY[i] + LNY[i] * Wd[i] * m);
  for (let n = 0; n < 3; n++) { i += d; const ax = LPX[i] + LNX[i] * Wd[i] * m, ay = LPY[i] + LNY[i] * Wd[i] * m, j = i + d, bx = LPX[j] + LNX[j] * Wd[j] * m, by = LPY[j] + LNY[j] * Wd[j] * m; ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); }
  i += d; ctx.lineTo(LPX[i] + LNX[i] * Wd[i] * m, LPY[i] + LNY[i] * Wd[i] * m);
}
function limbPath(ctx) {
  ctx.beginPath(); ctx.moveTo(LPX[0] + LNX[0] * LWP[0], LPY[0] + LNY[0] * LWP[0]); side(ctx, 1, 1, false);
  const a2 = Math.atan2(LNY[4], LNX[4]); ctx.arc(LPX[4], LPY[4], LW[4], a2, a2 - Math.PI, true);
  side(ctx, -1, 1, true); const a0 = Math.atan2(-LNY[0], -LNX[0]); ctx.arc(LPX[0], LPY[0], LW[0], a0, a0 - Math.PI, true); ctx.closePath();
}
// vẽ một chi 2 đoạn: w = [gốc, bắp trên, khớp, bắp dưới, cuối]
let RIMS = 'rgba(255,217,170,0.6)', RIMG = 'rgba(255,217,170,0.15)';
function limb(ctx, ax, ay, bx, by, cx, cy, w, col, dk, O, flat) {
  limbPts(ax, ay, bx, by, cx, cy, w); limbPath(ctx);
  ctx.strokeStyle = O; ctx.lineWidth = 2.8; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
  if (flat) return;
  // đổ bóng mềm theo khối tròn: phía khuất sáng tối dần, phía hứng sáng sáng nhẹ (không bóng loáng như nhựa)
  const sd = LNX[2] * LX + LNY[2] * LY > 0 ? -1 : 1, wm = Math.max(LW[1], LW[3]);
  const band = (k, lw, c) => { const W0 = (sd * k > 0 ? LWP : LWM)[0]; ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(LPX[0] + LNX[0] * W0 * sd * k, LPY[0] + LNY[0] * W0 * sd * k); side(ctx, sd, k, false); ctx.stroke(); };
  band(0.5, wm * 0.8, 'rgba(8,4,16,0.13)'); band(0.74, wm * 0.42, 'rgba(8,4,16,0.18)');
  band(-0.45, wm * 0.5, 'rgba(255,246,232,0.07)');
  ctx.globalCompositeOperation = 'lighter'; band(0.95, Math.max(1, wm * 0.2), RIMS); ctx.globalCompositeOperation = 'source-over';
}
// đoạn ngắn (cổ tay, cổ giày): từ điểm u trên đoạn b→c tới c
function cuff(ctx, bx, by, cx, cy, u, w1, w2, col, O) {
  const sx = bx + (cx - bx) * u, sy = by + (cy - by) * u; limbPts(sx, sy, (sx + cx) / 2, (sy + cy) / 2, cx, cy, [w1, w1 * 0.98, (w1 + w2) / 2, w2 * 1.02, w2]);
  limbPath(ctx); ctx.strokeStyle = O; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
}
// thân người: ngực, eo, mông, vai tròn – toạ độ theo trục sống lưng u và pháp tuyến n (+n = phía trước)
const TW = [-0.1, 11.5, 12, 0.08, 12, 13, 0.34, 9.6, 10, 0.62, 14.6, 12, 0.86, 14, 14.6, 1.02, 10, 12];
function torsoPath(ctx, x0, y0, ux, uy, nx, ny) {
  ctx.beginPath(); ctx.moveTo(x0 + ux * TW[0] + nx * TW[1], y0 + uy * TW[0] + ny * TW[1]);
  for (let i = 3; i < 18; i += 3) { const ax = x0 + ux * TW[i] + nx * TW[i + 1], ay = y0 + uy * TW[i] + ny * TW[i + 1]; if (i < 15) { const j = i + 3, bx = x0 + ux * TW[j] + nx * TW[j + 1], by = y0 + uy * TW[j] + ny * TW[j + 1]; ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); } else ctx.lineTo(ax, ay); }
  ctx.quadraticCurveTo(x0 + ux * 1.16, y0 + uy * 1.16, x0 + ux * TW[15] - nx * TW[17], y0 + uy * TW[15] - ny * TW[17]);
  for (let i = 12; i >= 0; i -= 3) { const ax = x0 + ux * TW[i] - nx * TW[i + 2], ay = y0 + uy * TW[i] - ny * TW[i + 2]; if (i > 0) { const j = i - 3, bx = x0 + ux * TW[j] - nx * TW[j + 2], by = y0 + uy * TW[j] - ny * TW[j + 2]; ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); } else ctx.lineTo(ax, ay); }
  ctx.closePath();
}

// ---------- bàn tay: nắm đấm có đốt ngón + ngón cái, hoặc xoè khi tung chiêu ----------
function hand(ctx, x, y, a, col, O, flat, open) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-3, -4); ctx.quadraticCurveTo(2, -5.4, 6.2, -4.4); ctx.quadraticCurveTo(8.8, -2.2, 8.4, 1); ctx.quadraticCurveTo(7.8, 4.6, 4.2, 4.8); ctx.lineTo(-2.6, 4.2); ctx.quadraticCurveTo(-4.4, 0, -3, -4); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.4; ctx.stroke();
  if (open) { ctx.lineCap = 'round'; for (let i = 0; i < 4; i++) { const yy = -3 + i * 2.2; ctx.strokeStyle = O; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(7, yy); ctx.lineTo(12.5 - Math.abs(i - 1.5), yy + (i - 1.5) * 0.7); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); } }
  if (!flat) { ctx.strokeStyle = 'rgba(40,16,10,0.4)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (const yy of [-1.6, 0.7, 2.8]) { ctx.moveTo(open ? 6.6 : 4.6, yy); ctx.lineTo(open ? 8 : 8.4, yy + 0.2); } ctx.stroke();
    ctx.fillStyle = 'rgba(255,240,225,0.28)'; ctx.beginPath(); ctx.ellipse(6.6, -2.6, 1.6, 1, 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = shade(col.startsWith('#') ? col : '#d8a882', -0.06); ctx.strokeStyle = 'rgba(40,16,10,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(2.4, -3.6, 3.6, 1.7, -0.15, 0, 7); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
// băng quấn cổ tay (dấu ấn võ sĩ)
function wraps(ctx, ex, ey, hx, hy, w, O) {
  const sx = ex + (hx - ex) * 0.7, sy = ey + (hy - ey) * 0.7, tx = ex + (hx - ex) * 0.96, ty = ey + (hy - ey) * 0.96;
  ctx.lineCap = 'butt'; ctx.strokeStyle = O; ctx.lineWidth = w + 2.4; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.strokeStyle = '#e6dccb'; ctx.lineWidth = w; ctx.stroke();
  const dx = tx - sx, dy = ty - sy, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; ctx.strokeStyle = 'rgba(90,70,50,0.5)'; ctx.lineWidth = 0.9; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const u = (i + 0.3) / 4, px = sx + dx * u, py = sy + dy * u; ctx.moveTo(px + nx * w * 0.5, py + ny * w * 0.5); ctx.lineTo(px - nx * w * 0.5 + dx * 0.12, py - ny * w * 0.5 + dy * 0.12); } ctx.stroke(); ctx.lineCap = 'round';
}
// khăn choàng: chuỗi điểm mô phỏng (verlet) trong toạ độ nhân vật, bay ngược hướng chạy, phấp phới theo gió
function scarfStep(v, f, ax, ay, time) {
  const n = 11, Lk = 7.6; let S = v.sc; if (!S) { S = v.sc = { p: new Float32Array(n * 2), q: new Float32Array(n * 2), t: time }; for (let i = 0; i < n; i++) { S.p[i * 2] = S.q[i * 2] = ax - i * Lk; S.p[i * 2 + 1] = S.q[i * 2 + 1] = ay; } }
  const dt = Math.min(0.033, Math.max(0, time - S.t)); S.t = time; if (!dt) return S;
  const wind = -Math.max(-500, Math.min(500, (f.vx || 0) * f.face)) * 1.1 - 240, up = -(f.vy || 0) * 0.35;
  for (let i = 1; i < n; i++) { const x = S.p[i * 2], y = S.p[i * 2 + 1], vx = Math.max(-6, Math.min(6, (x - S.q[i * 2]) * 0.9)), vy = Math.max(-6, Math.min(6, (y - S.q[i * 2 + 1]) * 0.9)); S.q[i * 2] = x; S.q[i * 2 + 1] = y;
    S.p[i * 2] = x + vx + (wind + Math.sin(time * 9 + i * 0.9) * 90) * dt * dt; S.p[i * 2 + 1] = y + vy + (380 + up + Math.cos(time * 7 + i) * 120) * dt * dt; }
  S.p[0] = ax; S.p[1] = ay;
  for (let i = 2; i < n; i++) { const a = (i - 1) * 2, z = (i - 2) * 2, b = i * 2, tx = S.p[a] * 2 - S.p[z], ty = S.p[a + 1] * 2 - S.p[z + 1]; S.p[b] += (tx - S.p[b]) * 0.22; S.p[b + 1] += (ty - S.p[b + 1]) * 0.22; }
  for (let i = 1; i < n; i++) { const a = (i - 1) * 2, b = i * 2, dx = S.p[b] - S.p[a], dy = S.p[b + 1] - S.p[a + 1], d = Math.hypot(dx, dy) || 0.01; S.p[b] = S.p[a] + dx / d * Lk; S.p[b + 1] = S.p[a + 1] + dy / d * Lk; }
  return S;
}
function drawScarf(ctx, S, c, O, flat) {
  // dải vải phẳng: rộng ở gốc, thon dần, đuôi xẻ hai; mặt trên sáng, mặt dưới tối, không viền dày
  const P = S.p, n = P.length / 2, L = [], R2 = [];
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = P[b * 2] - P[a * 2], dy = P[b * 2 + 1] - P[a * 2 + 1], l = Math.hypot(dx, dy) || 1, w = 5.4 * (1 - i / n * 0.45) * (0.85 + 0.15 * Math.sin(i * 1.7 + P[1] * 0.1));
    L.push(P[i * 2] - dy / l * w, P[i * 2 + 1] + dx / l * w); R2.push(P[i * 2] + dy / l * w, P[i * 2 + 1] - dx / l * w); }
  ctx.beginPath(); ctx.moveTo(L[0], L[1]); for (let i = 1; i < n; i++) ctx.lineTo(L[i * 2], L[i * 2 + 1]);
  const ex = P[(n - 1) * 2], ey = P[(n - 1) * 2 + 1], px = P[(n - 2) * 2], py = P[(n - 2) * 2 + 1]; ctx.lineTo(ex + (ex - px) * 0.9 - (ey - py) * 0.2, ey + (ey - py) * 0.9 + (ex - px) * 0.2); ctx.lineTo(ex, ey); ctx.lineTo(ex + (ex - px) * 0.9 + (ey - py) * 0.2, ey + (ey - py) * 0.9 - (ex - px) * 0.2);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R2[i * 2], R2[i * 2 + 1]); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = c; ctx.fill();
  if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(R2[0], R2[1]); for (let i = 1; i < n; i++) ctx.lineTo(R2[i * 2] * 0.75 + P[i * 2] * 0.25, R2[i * 2 + 1] * 0.75 + P[i * 2 + 1] * 0.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(L[0], L[1]); for (let i = 1; i < n; i++) ctx.lineTo(L[i * 2] * 0.7 + P[i * 2] * 0.3, L[i * 2 + 1] * 0.7 + P[i * 2 + 1] * 0.3); ctx.stroke(); }
}
// ---------- vũ khí ----------
// vẽ vũ khí tại tay (hx,hy) theo góc a (độ). Trả về đầu mũi [x,y] và điểm giữa để vẽ vệt chém
const tipOut = [0, 0, 0, 0];
export function drawWeapon(ctx, w, hx, hy, a, f, active, time) {
  const d = w.draw || { t: 'none' }, ux = Math.sin(a * R), uy = Math.cos(a * R), nx = -uy, ny = ux, sc = 1;
  tipOut[0] = hx + ux * 30; tipOut[1] = hy + uy * 30; tipOut[2] = hx; tipOut[3] = hy;
  const L = (d.len || 40) * sc, c = d.c || '#ccc';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (d.t) {
    case 'blade': case 'saber': case 'saw': case 'cleaver': {
      // chuôi
      ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(hx - ux * 11, hy - uy * 11); ctx.lineTo(hx + ux * 6, hy + uy * 6); ctx.stroke();
      ctx.strokeStyle = '#4a3428'; ctx.lineWidth = 3.4; ctx.stroke();
      const bx = hx + ux * 7, by = hy + uy * 7, W2 = (d.w || 6) / 2;
      if (d.guard) { ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(bx + nx * 9, by + ny * 9); ctx.lineTo(bx - nx * 9, by - ny * 9); ctx.stroke(); ctx.strokeStyle = d.guard === 2 ? '#e8c66a' : '#8a7a5a'; ctx.lineWidth = 2.6; ctx.stroke(); }
      const ex = bx + ux * L, ey = by + uy * L;
      if (d.t === 'saber') {
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(c, 0.35); ctx.lineWidth = W2 * 4.4; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = c; ctx.lineWidth = W2 * 2; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = W2 * 0.9; ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      } else {
        const curve = d.curve ? 7 : 0;
        ctx.beginPath(); ctx.moveTo(bx + nx * W2, by + ny * W2);
        if (curve) ctx.quadraticCurveTo(bx + ux * L * 0.55 + nx * (W2 + curve), by + uy * L * 0.55 + ny * (W2 + curve), ex + nx * curve * 0.6, ey + ny * curve * 0.6);
        else ctx.lineTo(ex - ux * W2 * (d.t === 'cleaver' ? 0 : 2.2) + nx * W2, ey - uy * W2 * (d.t === 'cleaver' ? 0 : 2.2) + ny * W2);
        if (d.t === 'cleaver') ctx.lineTo(ex - nx * W2, ey - ny * W2); else ctx.lineTo(ex, ey);
        if (curve) ctx.quadraticCurveTo(bx + ux * L * 0.55 + nx * (curve - W2), by + uy * L * 0.55 + ny * (curve - W2), bx - nx * W2, by - ny * W2);
        else ctx.lineTo(bx - nx * W2, by - ny * W2);
        ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bx + nx * W2 * 0.4, by + ny * W2 * 0.4); ctx.lineTo(bx + ux * L * 0.85 + nx * (W2 * 0.4 + curve * 0.5), by + uy * L * 0.85 + ny * (W2 * 0.4 + curve * 0.5)); ctx.stroke();
        if (d.t === 'saw') { ctx.fillStyle = '#3a3a44'; for (let i = 1; i < 8; i++) { const px = bx + ux * L * i / 8, py = by + uy * L * i / 8, o = ((time * 40 + i) % 2) - 1; ctx.beginPath(); ctx.moveTo(px - nx * W2, py - ny * W2); ctx.lineTo(px - nx * (W2 + 5) + ux * (3 + o), py - ny * (W2 + 5) + uy * (3 + o)); ctx.lineTo(px - nx * W2 + ux * 6, py - ny * W2 + uy * 6); ctx.fill(); } }
      }
      if (d.twin) drawTwin(ctx, f);
      if (d.shield) {} // khiên vẽ riêng
      tipOut[0] = ex; tipOut[1] = ey; tipOut[2] = bx + ux * L * 0.35; tipOut[3] = by + uy * L * 0.35; break;
    }
    case 'pole': {
      const back = d.both ? L * 0.45 : L * 0.25, ex = hx + ux * (L - back), ey = hy + uy * (L - back), sx = hx - ux * back, sy = hy - uy * back;
      ctx.strokeStyle = OUT; ctx.lineWidth = (d.w || 4) + 3; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = d.w || 4; ctx.stroke();
      if (d.both) { ctx.strokeStyle = '#e8c66a'; ctx.lineWidth = (d.w || 4) + 1; for (const [px, py] of [[sx, sy], [ex, ey]]) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - ux * 7 * (px === sx ? -1 : 1), py - uy * 7 * (px === sx ? -1 : 1)); ctx.stroke(); } }
      drawTip(ctx, d.tip, ex, ey, ux, uy, nx, ny); tipOut[0] = ex + ux * 14; tipOut[1] = ey + uy * 14; tipOut[2] = hx + ux * (L - back) * 0.5; tipOut[3] = hy + uy * (L - back) * 0.5; break;
    }
    case 'whip': {
      const reach = active ? (w.reach || 160) * 0.95 : 26, segs = 10; let px = hx, py = hy; ctx.strokeStyle = OUT; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(hx, hy);
      const pts = []; for (let i = 1; i <= segs; i++) { const u = i / segs, wav = Math.sin(time * 18 + u * 6) * (active ? 8 : 4) * u; const ax = active ? a : 10 + u * 20; const ux2 = Math.sin(ax * R), uy2 = Math.cos(ax * R); px = hx + ux2 * reach * u + -uy2 * wav; py = hy + uy2 * reach * u + ux2 * wav + (active ? 0 : u * u * 8); pts.push(px, py); ctx.lineTo(px, py); }
      ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 2.2; ctx.stroke();
      if (d.tip === 'sickle') { const ex = pts[pts.length - 2], ey = pts[pts.length - 1]; ctx.fillStyle = '#dfe6f2'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(ex, ey, 10, -0.5, 2.2); ctx.lineTo(ex, ey); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else if (c === '#5fb47a') { ctx.fillStyle = '#c8f0a0'; for (let i = 2; i < pts.length; i += 4) { ctx.beginPath(); ctx.arc(pts[i], pts[i + 1], 1.8, 0, 7); ctx.fill(); } }
      ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hx - ux * 9, hy - uy * 9); ctx.lineTo(hx + ux * 4, hy + uy * 4); ctx.stroke(); ctx.strokeStyle = '#6b4f3a'; ctx.lineWidth = 3; ctx.stroke();
      tipOut[0] = pts[pts.length - 2]; tipOut[1] = pts[pts.length - 1]; tipOut[2] = pts[8]; tipOut[3] = pts[9]; break;
    }
    case 'bat': { const ex = hx + ux * L, ey = hy + uy * L; ctx.strokeStyle = OUT; ctx.lineCap = 'round'; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(hx + ux * L * 0.35, hy + uy * L * 0.35); ctx.lineTo(ex, ey); ctx.stroke(); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(hx - ux * 8, hy - uy * 8); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = c; ctx.lineWidth = 9.5; ctx.beginPath(); ctx.moveTo(hx + ux * L * 0.35, hy + uy * L * 0.35); ctx.lineTo(ex, ey); ctx.stroke(); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx - ux * 8, hy - uy * 8); ctx.lineTo(ex, ey); ctx.stroke(); tipOut[0] = ex; tipOut[1] = ey; tipOut[2] = hx + ux * L * 0.4; tipOut[3] = hy + uy * L * 0.4; break; }
    case 'pan': { const ex = hx + ux * 26, ey = hy + uy * 26; ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(hx - ux * 6, hy - uy * 6); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = '#5a4636'; ctx.lineWidth = 3.4; ctx.stroke(); const cx = ex + ux * 16, cy = ey + uy * 16; ctx.save(); ctx.translate(cx, cy); ctx.rotate(-a * R); ctx.beginPath(); ctx.ellipse(0, 0, 8, 17, 0, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.ellipse(-2, -3, 3, 9, 0, 0, 7); ctx.fill(); ctx.restore(); tipOut[0] = cx + ux * 14; tipOut[1] = cy + uy * 14; tipOut[2] = ex; tipOut[3] = ey; break; }
    case 'fan': { ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * R + Math.PI); const open = active ? 1 : 0.55; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 34, Math.PI / 2 - 1.2 * open, Math.PI / 2 + 1.2 * open); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; for (let i = -3; i <= 3; i++) { const an = Math.PI / 2 + i * 0.34 * open; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(an) * 33, Math.sin(an) * 33); ctx.stroke(); } ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill(); ctx.restore(); tipOut[0] = hx + ux * 36; tipOut[1] = hy + uy * 36; tipOut[2] = hx + ux * 14; tipOut[3] = hy + uy * 14; break; }
    case 'chain': { const sx = hx + ux * 22, sy = hy + uy * 22; ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(hx - ux * 6, hy - uy * 6); ctx.lineTo(sx, sy); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 4.4; ctx.stroke(); const a2 = a + (active ? 0 : 50) + Math.sin(time * 9) * 20, u2 = Math.sin(a2 * R), v2 = Math.cos(a2 * R), ex = sx + u2 * 34, ey = sy + v2 * 34; ctx.strokeStyle = '#9aa0b5'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + u2 * 7, sy + v2 * 7); ctx.stroke(); ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(sx + u2 * 7, sy + v2 * 7); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 4.4; ctx.stroke(); tipOut[0] = ex; tipOut[1] = ey; tipOut[2] = sx; tipOut[3] = sy; break; }
    case 'gaunt': case 'claw': case 'katar': case 'tonfa': break; // vẽ cùng bàn tay
    case 'gun': drawGun(ctx, d, hx, hy, a, ux, uy, nx, ny, time, f); break;
    case 'bow': { ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * R + Math.PI / 2); ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-8, 0, 30, -1.15, 1.15); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke(); const pull = f.st === 'shoot' ? 0 : 6; ctx.strokeStyle = '#eee'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-8 + Math.cos(-1.15) * 30, Math.sin(-1.15) * 30); ctx.lineTo(-8 - pull, 0); ctx.lineTo(-8 + Math.cos(1.15) * 30, Math.sin(1.15) * 30); ctx.stroke(); ctx.restore(); break; }
    case 'xbow': drawGun(ctx, { len: 30, c, t: 'xbow' }, hx, hy, a, ux, uy, nx, ny, time, f); break;
  }
  // hào quang hệ nguyên tố
  if (d.glow) { const pu = Math.round(Math.sin((time || 0) * 9) * 4) / 4, none = d.t === 'none' || d.t === 'gaunt' || d.t === 'claw' || d.t === 'katar' || d.t === 'tonfa'; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (!none) { ctx.strokeStyle = rgba(d.glow, 0.26 + pu * 0.1); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(hx + ux * 6, hy + uy * 6); ctx.lineTo(tipOut[0], tipOut[1]); ctx.stroke(); }
    ctx.fillStyle = rgba(d.glow, 0.45 + pu * 0.15); ctx.beginPath(); ctx.arc(none ? hx : tipOut[0], none ? hy : tipOut[1], none ? 11 + pu * 2 : 5 + pu * 2, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  return tipOut;
}
function drawTwin() {}
function drawTip(ctx, tip, x, y, ux, uy, nx, ny) {
  ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.beginPath();
  switch (tip) {
    case 'spear': ctx.moveTo(x + nx * 5, y + ny * 5); ctx.lineTo(x + ux * 24, y + uy * 24); ctx.lineTo(x - nx * 5, y - ny * 5); ctx.closePath(); ctx.fillStyle = '#dfe6f2'; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ux * 8 + nx * 6, y - uy * 8 + ny * 6); ctx.lineTo(x - ux * 8 - nx * 4, y - uy * 8 - ny * 4); ctx.fill(); return;
    case 'trident': for (const o of [-8, 0, 8]) { ctx.moveTo(x + nx * o, y + ny * o); ctx.lineTo(x + nx * o + ux * (o ? 16 : 22), y + ny * o + uy * (o ? 16 : 22)); } ctx.moveTo(x + nx * 8, y + ny * 8); ctx.lineTo(x - nx * 8, y - ny * 8); ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#a8d8ff'; ctx.lineWidth = 2.6; ctx.stroke(); return;
    case 'glaive': ctx.moveTo(x - ux * 4, y - uy * 4); ctx.quadraticCurveTo(x + nx * 16 + ux * 10, y + ny * 16 + uy * 10, x + ux * 32, y + uy * 32); ctx.lineTo(x - nx * 4 + ux * 6, y - ny * 4 + uy * 6); ctx.closePath(); ctx.fillStyle = '#dfe6f2'; ctx.fill(); ctx.stroke(); return;
    case 'scythe': ctx.moveTo(x, y); ctx.quadraticCurveTo(x - nx * 30 + ux * 18, y - ny * 30 + uy * 18, x - nx * 46 - ux * 6, y - ny * 46 - uy * 6); ctx.quadraticCurveTo(x - nx * 26 + ux * 6, y - ny * 26 + uy * 6, x - ux * 4, y - uy * 4); ctx.closePath(); ctx.fillStyle = '#cfc8e8'; ctx.fill(); ctx.stroke(); return;
    case 'axe': ctx.moveTo(x - ux * 4, y - uy * 4); ctx.lineTo(x + nx * 4 - ux * 4, y + ny * 4 - uy * 4); ctx.quadraticCurveTo(x + nx * 24 + ux * 6, y + ny * 24 + uy * 6, x + nx * 18 + ux * 20, y + ny * 18 + uy * 20); ctx.lineTo(x + ux * 8, y + uy * 8); ctx.closePath(); ctx.fillStyle = '#c9d0de'; ctx.fill(); ctx.stroke(); return;
    case 'hammer': { const cx = x + ux * 6, cy = y + uy * 6; ctx.moveTo(cx + nx * 18 - ux * 9, cy + ny * 18 - uy * 9); ctx.lineTo(cx + nx * 18 + ux * 9, cy + ny * 18 + uy * 9); ctx.lineTo(cx - nx * 18 + ux * 9, cy - ny * 18 + uy * 9); ctx.lineTo(cx - nx * 18 - ux * 9, cy - ny * 18 - uy * 9); ctx.closePath(); ctx.fillStyle = '#6a6480'; ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.moveTo(cx + nx * 16 - ux * 6, cy + ny * 16 - uy * 6); ctx.lineTo(cx - nx * 16 - ux * 6, cy - ny * 16 - uy * 6); ctx.stroke(); return; }
    case 'mace': { const cx = x + ux * 10, cy = y + uy * 10; ctx.fillStyle = '#5a5470'; for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; ctx.moveTo(cx + Math.cos(an) * 9, cy + Math.sin(an) * 9); ctx.lineTo(cx + Math.cos(an + 0.2) * 17, cy + Math.sin(an + 0.2) * 17); ctx.lineTo(cx + Math.cos(an + 0.4) * 9, cy + Math.sin(an + 0.4) * 9); } ctx.fill(); ctx.stroke(); circ(ctx, cx, cy, 11, '#7a7090', OUT); return; }
    case 'anchor': { const cx = x + ux * 4, cy = y + uy * 4; ctx.lineWidth = 6; ctx.moveTo(cx + nx * 22 - ux * 10, cy + ny * 22 - uy * 10); ctx.quadraticCurveTo(cx + ux * 22, cy + uy * 22, cx - nx * 22 - ux * 10, cy - ny * 22 - uy * 10); ctx.stroke(); ctx.strokeStyle = '#6a7090'; ctx.lineWidth = 3.6; ctx.stroke(); ctx.beginPath(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; circ(ctx, x - ux * 60, y - uy * 60, 6, null, '#8a90b0'); return; }
  }
}
function drawGun(ctx, d, hx, hy, a, ux, uy, nx, ny, time, f) {
  const L = d.len || 30, c = d.c || '#4a4560';
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * R + Math.PI / 2);
  // hệ toạ độ: +x theo nòng, +y xuống
  ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.fillStyle = c;
  const rr = (x, y, w, h) => { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke(); };
  if (d.t === 'xbow') { ctx.fillStyle = '#6b4f3a'; rr(-10, -4, L + 8, 7); ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(L - 4, -18); ctx.quadraticCurveTo(L + 6, -2, L - 4, 18); ctx.stroke(); ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L - 4, -18); ctx.lineTo(4, -1); ctx.lineTo(L - 4, 18); ctx.stroke(); ctx.restore(); return; }
  ctx.fillStyle = shade(c, -0.25); rr(-4, 2, 8, 12); // báng cầm
  ctx.fillStyle = c; rr(-8, -6, L * 0.62 + 6, 10); // thân
  if (d.barrels) { const sp = (f.spin || 0) * time * 30; for (let i = 0; i < 3; i++) { ctx.fillStyle = i === Math.floor(sp % 3) ? '#8a90b0' : '#5a6080'; rr(L * 0.55, -6 + i * 3.6, L * 0.5, 3.4); } }
  else { ctx.fillStyle = shade(c, -0.15); rr(L * 0.5, d.wide ? -6 : -4, L * 0.52, d.wide ? 7 : 5); if (d.wide) { ctx.fillStyle = '#6b4f3a'; rr(-L * 0.35, -5, L * 0.3, 8); } }
  if (d.scope) { ctx.fillStyle = '#2a2a3a'; rr(L * 0.1, -12, L * 0.35, 5); ctx.fillStyle = '#5ad8ff'; ctx.fillRect(L * 0.45 - 2, -11, 2, 3); }
  if (d.mag) { ctx.fillStyle = '#2a2a3a'; rr(L * 0.25, 4, 6, 12); }
  if (d.tank) { ctx.fillStyle = '#c84a2a'; ctx.beginPath(); ctx.ellipse(L * 0.2, 9, 9, 6, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff9a3a'; ctx.beginPath(); ctx.arc(L * 1.02 + 2, -1.5, 2 + Math.sin(time * 30), 0, 7); ctx.fill(); }
  if (d.tube) { ctx.fillStyle = shade(c, 0.1); rr(-L * 0.3, -9, L * 1.15, 14); ctx.fillStyle = '#ffd34e'; ctx.fillRect(L * 0.82, -9, 3, 14); }
  if (d.coil) { ctx.strokeStyle = c === '#7ab8ff' ? '#cfefff' : '#d0b8ff'; ctx.lineWidth = 1.6; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(L * 0.3 + i * 5, -1, 6, 0, 7); ctx.stroke(); } ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(c, 0.5 + Math.sin(time * 20) * 0.2); ctx.beginPath(); ctx.arc(L * 1.02, -1.5, 4, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  if (d.twin) {} // súng thứ hai ở tay sau
  ctx.restore();
}

// ---------- quần áo, đầu ----------
function drawHair(ctx, look, hx, hy, face, t, flat) {
  const c = look.hairC || '#2a2030', st = look.hair; if (flat) ctx.fillStyle = c; else { const g = ctx.createLinearGradient(hx + 6, hy - 26, hx - 10, hy + 8); g.addColorStop(0, shade(c, 0.22)); g.addColorStop(0.45, c); g.addColorStop(1, shade(c, -0.4)); ctx.fillStyle = g; } ctx.strokeStyle = OL; ctx.lineWidth = 1.8;
  ctx.beginPath();
  switch (st) {
    case 'spiky': ctx.moveTo(hx + 10, hy - 4); ctx.lineTo(hx + 16, hy - 12); ctx.lineTo(hx + 7, hy - 13); ctx.lineTo(hx + 8, hy - 24); ctx.lineTo(hx - 1, hy - 15); ctx.lineTo(hx - 6, hy - 27); ctx.lineTo(hx - 9, hy - 14); ctx.lineTo(hx - 21, hy - 19); ctx.lineTo(hx - 14, hy - 7); ctx.lineTo(hx - 24, hy - 2); ctx.lineTo(hx - 12, hy + 2); ctx.lineTo(hx - 16, hy + 10); ctx.lineTo(hx - 6, hy + 4); ctx.lineTo(hx - 2, hy - 6); break;
    case 'short': ctx.arc(hx - 1, hy - 2, 13.5, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(hx + 8, hy - 5); ctx.lineTo(hx - 2, hy - 7); ctx.lineTo(hx - 10, hy + 6); ctx.lineTo(hx - 14, hy + 4); break;
    case 'tied': { ctx.arc(hx - 1, hy - 2, 13.5, Math.PI * 0.9, Math.PI * 2.02); ctx.lineTo(hx + 6, hy - 6); ctx.lineTo(hx - 12, hy + 6); ctx.closePath(); ctx.fill(); ctx.stroke(); const sw = Math.sin(t * 6) * 4; ctx.beginPath(); ctx.moveTo(hx - 12, hy - 6); ctx.quadraticCurveTo(hx - 28, hy - 6 + sw, hx - 30, hy + 12 + sw); ctx.quadraticCurveTo(hx - 22, hy + 2, hx - 12, hy - 1); break; }
    case 'long': ctx.arc(hx - 1, hy - 2, 13.5, Math.PI * 0.9, Math.PI * 2.02); ctx.lineTo(hx + 6, hy - 6); ctx.lineTo(hx - 2, hy - 3); ctx.lineTo(hx - 6, hy + 26 + Math.sin(t * 5) * 2); ctx.lineTo(hx - 16, hy + 22); ctx.lineTo(hx - 14, hy + 4); break;
    case 'mohawk': ctx.moveTo(hx + 6, hy - 10); ctx.lineTo(hx + 4, hy - 24); ctx.lineTo(hx - 3, hy - 17); ctx.lineTo(hx - 8, hy - 26); ctx.lineTo(hx - 11, hy - 16); ctx.lineTo(hx - 19, hy - 20); ctx.lineTo(hx - 14, hy - 6); ctx.lineTo(hx - 4, hy - 11); break;
    case 'swept': ctx.moveTo(hx + 12, hy - 2); ctx.quadraticCurveTo(hx + 14, hy - 18, hx - 2, hy - 16); ctx.lineTo(hx - 24, hy - 10); ctx.lineTo(hx - 14, hy - 4); ctx.lineTo(hx - 22, hy + 4); ctx.lineTo(hx - 12, hy + 6); ctx.lineTo(hx - 6, hy - 4); ctx.lineTo(hx + 4, hy - 8); break;
  }
  ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat) return;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx - 12, hy - 4); ctx.quadraticCurveTo(hx - 6, hy - 12, hx + 2, hy - 13); ctx.moveTo(hx - 8, hy + 1); ctx.quadraticCurveTo(hx - 4, hy - 7, hx + 6, hy - 9); ctx.stroke();
}
function drawHeadgear(ctx, lk, hx, hy, t, vx) {
  if (!lk) return; const c = lk.c; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
  switch (lk.t) {
    case 'band': { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx + 12, hy - 7); ctx.lineTo(hx + 12, hy - 2); ctx.lineTo(hx - 13, hy - 1); ctx.lineTo(hx - 13, hy - 7); ctx.closePath(); ctx.fill(); ctx.stroke(); const sw = Math.sin(t * 9) * 4 - Math.min(10, Math.abs(vx) * 0.02);
      ctx.beginPath(); ctx.moveTo(hx - 13, hy - 5); ctx.quadraticCurveTo(hx - 24, hy - 6 + sw, hx - 32, hy - 2 + sw * 1.5); ctx.lineTo(hx - 30, hy + 2 + sw); ctx.quadraticCurveTo(hx - 22, hy - 1, hx - 13, hy - 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#d8dce8'; ctx.fillRect(hx + 2, hy - 6.5, 7, 4.5); break; }
    case 'conical': ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx - 30, hy - 6); ctx.lineTo(hx + 1, hy - 26); ctx.lineTo(hx + 30, hy - 6); ctx.quadraticCurveTo(hx, hy - 2, hx - 30, hy - 6); ctx.fill(); ctx.stroke(); ctx.strokeStyle = shade(c, -0.3); ctx.lineWidth = 1; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(hx + 1, hy - 25); ctx.lineTo(hx + i * 12, hy - 5); ctx.stroke(); } break;
    case 'mask': ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx + 13, hy - 1); ctx.lineTo(hx + 13, hy + 9); ctx.quadraticCurveTo(hx, hy + 16, hx - 11, hy + 6); ctx.lineTo(hx - 12, hy - 1); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case 'hood': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(hx - 1, hy - 1, 17, Math.PI * 0.75, Math.PI * 2.1); ctx.lineTo(hx + 10, hy - 4); ctx.arc(hx, hy, 11, -0.2, Math.PI * 0.9, true); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(hx - 15 + i * 7, hy - 13 - Math.sin(i * 1.3) * 4, 3.4, 0, 7); ctx.fill(); } break;
    case 'horns': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(hx, hy - 2, 14.5, Math.PI, Math.PI * 2); ctx.lineTo(hx + 14, hy + 1); ctx.lineTo(hx - 14, hy + 1); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#eee4d0'; for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(hx + s * 8, hy - 12); ctx.quadraticCurveTo(hx + s * 22, hy - 16, hx + s * 20, hy - 32); ctx.quadraticCurveTo(hx + s * 14, hy - 20, hx + s * 2, hy - 15); ctx.fill(); ctx.stroke(); } break;
    case 'crown': ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx - 12, hy - 8); ctx.lineTo(hx - 13, hy - 22); ctx.lineTo(hx - 6, hy - 14); ctx.lineTo(hx, hy - 26); ctx.lineTo(hx + 6, hy - 14); ctx.lineTo(hx + 13, hy - 22); ctx.lineTo(hx + 12, hy - 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#5ad8ff'; ctx.beginPath(); ctx.arc(hx, hy - 12, 2.6, 0, 7); ctx.fill(); break;
    case 'kabuto': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(hx, hy - 1, 15, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(hx + 18, hy + 2); ctx.lineTo(hx - 20, hy + 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8c66a'; ctx.beginPath(); ctx.moveTo(hx + 2, hy - 14); ctx.quadraticCurveTo(hx + 16, hy - 26, hx + 22, hy - 36); ctx.quadraticCurveTo(hx + 12, hy - 22, hx - 4, hy - 13); ctx.fill(); ctx.stroke(); break;
    case 'halo': ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(c, 0.5); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(hx - 2, hy - 24 + Math.sin(t * 3) * 1.5, 14, 4, -0.1, 0, 7); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; break;
  }
}

const JZ = [0, 0, 0, 9, 10, -9, -10, 6, 7, -6, -7, 9, -9];
const AW = [10.4, 10.8, 7.4, 9.6, 6.2, 10.4, 12, 7.2, 8.6, 6.2], LGW = [14.4, 14.2, 9.8, 14.2, 7.6, 14.4, 16.8, 11, 10.4, 8];
// Vẽ nhân vật hình người. ctx đã dịch tới chân nhân vật, đã lật theo hướng nhìn.
export function drawHuman(ctx, f, v, time, opt) {
  const p = v.dp || v.p; let foot = solve(p);
  const rag = v.rag;
  if (rag) { // ngã vật lý: lấy khớp từ mô phỏng, trộn dần về tư thế khi đứng dậy
    const L = ragLocal(f, v, f.rx != null ? f.rx : f.x, f.ry != null ? f.ry : f.y), u = rag.blend > 0 ? ease(Math.min(1, rag.blend)) : 0;
    for (let i = 0; i < 26; i++) J[i] = L[i] + (J[i] - L[i]) * u;
  }
  // xoay quanh trục dọc khi quay người: x' = x·cosθ + z·sinθ (z = chiều sâu của từng khớp)
  const yw = !rag && v.yaw && !(opt && opt.sil) ? v.yaw : null; let hipF = J[0] + 3, hipB = J[0] - 3;
  if (yw) { const k = yw[0], zs = yw[1]; for (let i = 0; i < 13; i++) J[i * 2] = J[i * 2] * k + JZ[i] * zs; hipF = J[0] + 3 * k + 6 * zs; hipB = J[0] - 3 * k - 6 * zs; }
  const look = lookFor(f), skin = look.skin, gear = f.gear || [];
  let body = null, head = null, feet = null, charm = null; for (const id of gear) { const a = ARMOR[id]; if (!a) continue; if (a.slot === 'body') body = a.look; else if (a.slot === 'head') head = a.look; else if (a.slot === 'feet') feet = a.look; else charm = a; }
  const top = body ? body.c : look.outfit, pants = body && (body.t === 'plate' || body.t === 'regalia') ? shade(body.c, -0.45) : look.pants || '#2a2638';
  const white = opt && opt.flash, sil = opt && opt.sil;
  const C = (c) => (white ? '#ffffff' : sil ? sil : c), O = white ? '#ffffff' : sil ? sil : OL;
  RIMS = rgba((opt && opt.rim) || '#ffd9aa', 0.55); RIMG = rgba((opt && opt.rim) || '#ffd9aa', 0.14);
  // vặn người khi ra đòn: vai/tay xoay theo hông (kiểu Shadow Fight), chân xoay ít hơn
  const tw = !rag && !yw && !(opt && opt.sil) && v.twist ? Math.sin(v.twist) : 0;
  if (tw) { for (let i = 3; i < 13; i++) J[i * 2] += JZ[i] * tw * (i >= 7 && i <= 10 ? 0.35 : 1.1); hipF += 4 * tw; hipB -= 4 * tw; }
  ctx.save();
  const rot = rag ? 0 : p[12]; const lift = !rag && (f.ground || f.dead) ? -foot : 0; ctx.translate(0, lift > 0 ? 0 : lift);
  if (rot) { const cy = J[1]; ctx.translate(0, cy + (f.st === 'down' || f.dead ? 62 : 0)); ctx.rotate(rot * R); ctx.translate(0, -cy); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const tc = (k) => C(shade(top, k));
  // áo choàng / đuôi áo phía sau
  if (body && (body.t === 'cloak' || body.t === 'regalia' || body.t === 'coat')) {
    const sw = Math.sin(time * 5 + v.seed) * 5 - Math.max(-14, Math.min(14, f.vx * f.face * 0.03)) * 1.5, len = body.t === 'coat' ? 46 : 70;
    ctx.fillStyle = body.t === 'coat' ? tc(-0.2) : C(body.t === 'regalia' ? '#8a1a2a' : shade(body.c, -0.15)); ctx.strokeStyle = O; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(J[2] - 4, J[3] + 4); ctx.quadraticCurveTo(J[0] - 22 + sw, J[1] + 10, J[0] - 26 + sw * 1.5, J[1] + len - 30); ctx.lineTo(J[0] - 8 + sw, J[1] + len - 26); ctx.lineTo(J[0] + 4, J[1] + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // tay sau, chân sau
  // cầm hai tay: vũ khí nặng, cán dài, súng lớn → tay sau nắm vào cán/thân súng (IK hai đoạn)
  const wAng = rag ? Math.atan2(J[8] - J[6], J[9] - J[7]) / R + 10 : yw ? Math.atan2(Math.sin(p[11] * R) * Math.max(0.25, yw[0]), Math.cos(p[11] * R)) / R : p[11];
  { const d = f.w.draw || {}, gun = f.w.kind === 'gun', two = !rag && !(opt && opt.noWeapon) && !d.twin && !d.shield && (gun ? d.t !== 'bow' && d.t !== 'xbow' : f.w.g === 'heavy' || d.t === 'pole' || d.t === 'bat' || styleOf(f) === 'katana');
    if (two && f.st !== 'hit' && f.st !== 'down' && f.st !== 'dodge' && f.st !== 'cast' && f.st !== 'chan' && !(f.st === 'atk' && f.mv && f.mv.pose === 'kick')) {
      const ux = Math.sin(wAng * R), uy = Math.cos(wAng * R), off = gun ? ((d.len || 30) >= 34 || d.wide || d.tube || d.barrels ? 15 : 3) : d.t === 'pole' ? -16 : d.t === 'blade' || d.t === 'saber' ? -8 : -10, gx = J[8] + ux * off, gy = J[9] + uy * off, sx = J[24], sy = J[25];
      const L1 = 30, L2 = 27, dx = gx - sx, dy = gy - sy, dd = Math.hypot(dx, dy);
      if (dd < (L1 + L2) * 0.99 && dd > 8) { const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * dd)))), base = Math.atan2(dy, dx);
        let ex = sx + Math.cos(base + a) * L1, ey = sy + Math.sin(base + a) * L1; const ex2 = sx + Math.cos(base - a) * L1, ey2 = sy + Math.sin(base - a) * L1; if (ey2 > ey) { ex = ex2; ey = ey2; }
        J[10] = ex; J[11] = ey; J[12] = gx; J[13] = gy; } } }
  const armBack = C(shade(top, -0.35)), skinBack = C(shade(skin, -0.25));
  const bt = body ? body.t : 'gi', bare = bt === 'gi' || bt === 'vest' || bt === 'fur' || bt === 'cloak', flat = white || sil;
  // khăn choàng (dấu ấn riêng): người chơi khăn đỏ thẫm, một số đối thủ có khăn theo màu áo
  const hh = hash(f.name || f.id || ''), scC = look.scarf || (f.ctrl !== 'ai' ? '#b8222f' : !f.clone && hh % 3 === 0 ? shade(look.outfit || '#666', -0.35) : null);
  let scS = null; if (scC && !sil && !(body && (body.t === 'cloak' || body.t === 'regalia'))) { const ln0 = Math.hypot(J[2] - J[0], J[3] - J[1]) || 1; scS = scarfStep(v, f, J[2] - 4 * (-(J[3] - J[1]) / ln0) * 0 - 3, J[3] + 3, time); drawScarf(ctx, scS, C(scC), O, flat); }
  limb(ctx, J[24], J[25], J[10], J[11], J[12], J[13], AW, armBack, C(shade(top, -0.52)), O, flat);
  const castH = f.st === 'cast' || f.st === 'chan';
  if (bare) { cuff(ctx, J[10], J[11], J[12], J[13], 0.6, 7.6, 6.4, skinBack, O); if (!flat) wraps(ctx, J[10], J[11], J[12], J[13], 6.6, O); }
  if (f.w.draw && f.w.draw.t === 'gaunt') circ(ctx, J[12], J[13], 5, C(shade(f.w.draw.c, -0.3)), O); else hand(ctx, J[12], J[13], Math.atan2(J[13] - J[11], J[12] - J[10]), skinBack, O, flat, castH);
  const pantsBack = C(shade(pants, -0.3)), bootC = feet ? feet.c : '#2a2234';
  limb(ctx, hipB, J[1], J[18], J[19], J[20], J[21], LGW, pantsBack, C(shade(pants, -0.5)), O, flat);
  if (!feet || feet.t !== 'sandal') cuff(ctx, J[18], J[19], J[20], J[21], 0.58, 11, 10, C(shade(bootC, -0.3)), O);
  drawFoot(ctx, J[20], J[21], C(shade(bootC, -0.3)), O, feet);
  // vũ khí phụ ở tay sau (song kiếm, song súng, khiên)
  const dw = f.w.draw || {};
  if (dw.twin && !white) { const a2 = p[11] + 25; drawWeapon(ctx, { draw: { ...dw, twin: 0 } }, J[12], J[13], a2, f, false, time); }
  // thân
  const ux = J[2] - J[0], uy = J[3] - J[1], ln = Math.hypot(ux, uy) || 1, nx = -uy / ln, ny = ux / ln;
  // cổ (vẽ trước thân để cổ áo che chân cổ)
  if (!flat) { ctx.strokeStyle = O; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(J[2], J[3]); ctx.lineTo((J[2] + J[4]) / 2, (J[3] + J[5]) / 2); ctx.stroke(); ctx.strokeStyle = shade(skin, -0.28); ctx.lineWidth = 7.4; ctx.stroke(); }
  torsoPath(ctx, J[0], J[1], ux, uy, nx, ny); ctx.strokeStyle = O; ctx.lineWidth = 3; ctx.stroke();
  if (flat) ctx.fillStyle = tc(0);
  else { const mx = J[0] + ux * 0.5, my = J[1] + uy * 0.5, g = ctx.createLinearGradient(mx - nx * 14, my - ny * 14 + 6, mx + nx * 15, my + ny * 15 - 6);
    g.addColorStop(0, shade(top, -0.45)); g.addColorStop(0.32, shade(top, -0.16)); g.addColorStop(0.66, top); g.addColorStop(0.86, shade(top, 0.16)); g.addColorStop(1, shade(top, -0.06)); ctx.fillStyle = g; }
  ctx.fill();
  if (!flat) { // viền sáng sau lưng + vai
    ctx.strokeStyle = RIMS; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 3; i < 18; i += 3) { const k = i === 15 ? 0.7 : 0.82, x = J[0] + ux * TW[i] - nx * TW[i + 2] * k, y = J[1] + uy * TW[i] - ny * TW[i + 2] * k; if (i === 3) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
    // bóng ở eo (khối ngực nhô ra)
    const wg = ctx.createLinearGradient(J[0], J[1], J[0] + ux * 0.45, J[1] + uy * 0.45); wg.addColorStop(0, 'rgba(8,4,16,0.3)'); wg.addColorStop(1, 'rgba(8,4,16,0)'); ctx.fillStyle = wg; torsoPath(ctx, J[0], J[1], ux, uy, nx, ny); ctx.fill(); }
  if (!flat) { // bóng dưới ngực + nếp áo
    ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(J[0] + ux * 0.5 + nx * 12, J[1] + uy * 0.5 + ny * 12); ctx.quadraticCurveTo(J[0] + ux * 0.44 + nx * 4, J[1] + uy * 0.44 + ny * 4, J[0] + ux * 0.47 - nx * 3, J[1] + uy * 0.47 - ny * 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(J[0] + ux * 0.22 + nx * 8, J[1] + uy * 0.22 + ny * 8); ctx.quadraticCurveTo(J[0] + ux * 0.27, J[1] + uy * 0.27, J[0] + ux * 0.2 - nx * 7, J[1] + uy * 0.2 - ny * 7); ctx.stroke(); }
  // chi tiết áo
  ctx.lineWidth = 1.6;
  if (bt === 'gi' || bt === 'fur' || bt === 'cloak') { // vạt áo chéo có viền, cổ áo dày
    const ax2 = J[2] - nx * 3 - ux * 0.02, ay2 = J[3] - ny * 3 - uy * 0.02, bx2 = J[0] + ux * 0.1 + nx * 9, by2 = J[1] + uy * 0.1 + ny * 9;
    ctx.lineCap = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(ax2, ay2); ctx.quadraticCurveTo(J[0] + ux * 0.62 + nx * 13, J[1] + uy * 0.62 + ny * 13, bx2, by2); ctx.stroke();
    ctx.strokeStyle = C(bt === 'gi' ? shade(top, -0.42) : '#ffffff'); ctx.lineWidth = 2.8; ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.9; ctx.stroke(); ctx.strokeStyle = 'rgba(8,4,16,0.22)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(J[0] + ux * 0.5 - nx * 8, J[1] + uy * 0.5 - ny * 8); ctx.quadraticCurveTo(J[0] + ux * 0.35 - nx * 3, J[1] + uy * 0.35 - ny * 3, J[0] + ux * 0.18 - nx * 9, J[1] + uy * 0.18 - ny * 9); ctx.moveTo(J[0] + ux * 0.4 + nx * 10, J[1] + uy * 0.4 + ny * 10); ctx.quadraticCurveTo(J[0] + ux * 0.3 + nx * 6, J[1] + uy * 0.3 + ny * 6, J[0] + ux * 0.14 + nx * 9, J[1] + uy * 0.14 + ny * 9); ctx.stroke(); } }
  if (bt === 'vest' || bt === 'mail') { ctx.strokeStyle = C(shade(top, -0.4)); for (let i = 1; i < 4; i++) { const u = i / 4; ctx.beginPath(); ctx.moveTo(J[0] + ux * u - nx * 10, J[1] + uy * u - ny * 10); ctx.lineTo(J[0] + ux * u + nx * 11, J[1] + uy * u + ny * 11); ctx.stroke(); } }
  if (bt === 'plate' || bt === 'regalia' || bt === 'mail') { ctx.fillStyle = C(shade(top, 0.15)); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(J[22] + 1, J[23] + 2, 9, 7, Math.atan2(uy, ux), 0, 7); ctx.fill(); ctx.stroke(); if (bt === 'regalia') { ctx.strokeStyle = C('#e8c66a'); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(J[2] + nx * 10, J[3] + ny * 10); ctx.lineTo(J[0] + ux * 0.5, J[1] + uy * 0.5); ctx.lineTo(J[2] - nx * 10, J[3] - ny * 10); ctx.stroke(); } }
  if (bt === 'fur') { ctx.fillStyle = C('#ffffff'); for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(J[2] + nx * i * 5, J[3] + ny * i * 5 + 2, 4.5, 0, 7); ctx.fill(); } }
  // đai lưng
  ctx.strokeStyle = O; ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(J[0] - nx * 11 + ux * 0.08, J[1] - ny * 11 + uy * 0.08); ctx.lineTo(J[0] + nx * 11 + ux * 0.08, J[1] + ny * 11 + uy * 0.08); ctx.stroke();
  const belt = bt === 'gi' ? '#1a1a22' : bt === 'regalia' ? '#e8c66a' : shade(top, -0.5); ctx.strokeStyle = C(belt); ctx.lineWidth = 3.6; ctx.stroke();
  if (bt === 'gi' && !white) { const sw = Math.sin(time * 8 + v.seed) * 3, dr = Math.max(-18, Math.min(18, -(f.vx || 0) * f.face * 0.03)), lf = (f.vy || 0) * -0.012; ctx.strokeStyle = C(belt); ctx.lineWidth = 2.8; ctx.beginPath();
    ctx.moveTo(J[0] - nx * 9, J[1] - ny * 9); ctx.quadraticCurveTo(J[0] - nx * 13 - 3 + dr * 0.4, J[1] - ny * 13 + 8 + sw - lf, J[0] - nx * 14 - 5 + dr, J[1] - ny * 14 + 20 + sw - Math.abs(dr) * 0.5 - lf);
    ctx.moveTo(J[0] - nx * 9, J[1] - ny * 9); ctx.quadraticCurveTo(J[0] - nx * 12 - 7 + dr * 0.4, J[1] - ny * 12 + 6 - sw - lf, J[0] - nx * 12 - 11 + dr * 1.2, J[1] - ny * 12 + 16 - sw - Math.abs(dr) * 0.6 - lf); ctx.stroke(); }
  if (scS) { ctx.fillStyle = C(scC); ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(J[2] + 1, J[3] + 2, 8.6, 4.6, Math.atan2(J[3] - J[1], J[2] - J[0]) + Math.PI / 2, 0, 7); ctx.fill(); ctx.stroke(); if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(J[2] - 5, J[3] + 1); ctx.quadraticCurveTo(J[2], J[3] + 4, J[2] + 6, J[3] + 1); ctx.stroke(); } }
  if (charm && !white) { ctx.fillStyle = charm.look.c; ctx.beginPath(); ctx.arc(J[0] + nx * 9 + ux * 0.1, J[1] + ny * 9 + uy * 0.1 + 6, 3.5, 0, 7); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.4; ctx.stroke(); }
  // chân trước
  limb(ctx, hipF, J[1], J[14], J[15], J[16], J[17], LGW, C(pants), C(shade(pants, -0.34)), O, flat);
  if (!feet || feet.t !== 'sandal') { cuff(ctx, J[14], J[15], J[16], J[17], 0.58, 11.4, 10.4, C(bootC), O); if (!flat) { ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.4; ctx.beginPath(); const bx = J[14] + (J[16] - J[14]) * 0.6, by = J[15] + (J[17] - J[15]) * 0.6; ctx.moveTo(bx + 3, by + 1); ctx.lineTo(J[16] + 3, J[17] - 4); ctx.stroke(); } }
  drawFoot(ctx, J[16], J[17], C(bootC), O, feet);
  if (body && body.t === 'plate') { ctx.fillStyle = C(shade(top, 0.05)); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(J[14], J[15], 6, 7, 0, 0, 7); ctx.fill(); ctx.stroke(); }
  // đầu
  const hx = J[4], hy = J[5];
  if (look.hair === 'long' || look.hair === 'tied') {} // tóc vẽ sau đầu cũng ổn
  // đầu: sọ hơi bầu dục + hàm + mũi, đổ bóng tròn cho có khối
  ctx.save(); ctx.translate(hx, hy); ctx.scale(0.86, 0.86); ctx.translate(-hx, -hy);
  const headP = () => { ctx.beginPath(); ctx.ellipse(hx - 0.8, hy - 1.6, 12, 13, 0, 0, Math.PI * 2); ctx.closePath(); ctx.moveTo(hx - 1, hy + 10.5); ctx.quadraticCurveTo(hx + 6, hy + 14.5, hx + 9.6, hy + 11.4); ctx.quadraticCurveTo(hx + 12, hy + 8, hx + 11.6, hy + 4.6); ctx.lineTo(hx + 13.8, hy + 2.6); ctx.lineTo(hx + 11.6, hy - 2.4); ctx.lineTo(hx + 4, hy - 1); ctx.closePath(); };
  headP(); ctx.strokeStyle = O; ctx.lineWidth = 3; ctx.stroke();
  if (flat) ctx.fillStyle = C(skin); else { const g = ctx.createRadialGradient(hx + 5, hy - 5, 1.5, hx + 1, hy, 16); g.addColorStop(0, shade(skin, 0.14)); g.addColorStop(0.55, skin); g.addColorStop(1, shade(skin, -0.38)); ctx.fillStyle = g; }
  ctx.fill(); ctx.beginPath(); ctx.ellipse(hx - 0.8, hy - 1.6, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
  if (!flat) { // tai, gò má, bóng hàm, viền sáng sau gáy
    ctx.fillStyle = shade(skin, -0.16); ctx.strokeStyle = OL; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(hx - 4, hy + 1.5, 2.4, 3.4, 0.15, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(60,20,20,0.16)'; ctx.beginPath(); ctx.moveTo(hx + 1, hy + 4); ctx.quadraticCurveTo(hx + 4, hy + 13, hx + 10, hy + 11); ctx.quadraticCurveTo(hx + 5, hy + 10, hx + 1, hy + 4); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = RIMS; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(hx - 0.8, hy - 1.6, 11.6, 12.6, 0, Math.PI * 0.55, Math.PI * 0.95); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
  if (!white && !sil) {
    const hurt = f.st === 'hit' || f.dead || f.st === 'down';
    if (hurt) { ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx + 4, hy - 3.4); ctx.quadraticCurveTo(hx + 7, hy - 1, hx + 10, hy - 2.6); ctx.stroke(); }
    else { const gold = f.fx && f.fx.gold; ctx.fillStyle = '#efe8e0'; ctx.beginPath(); ctx.moveTo(hx + 4, hy - 1.6); ctx.quadraticCurveTo(hx + 7.4, hy - 3.6, hx + 10.4, hy - 2.2); ctx.quadraticCurveTo(hx + 7.4, hy + 0.4, hx + 4, hy - 1.6); ctx.fill(); const rg = f.fx && f.fx.rage > 0; ctx.fillStyle = rg ? '#ff3a2a' : gold ? '#28c8a8' : look.eye || '#1e1a2a'; ctx.beginPath(); ctx.arc(hx + 7.6, hy - 1.8, 1.5, 0, 7); ctx.fill(); if (rg) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,60,40,0.55)'; ctx.beginPath(); ctx.ellipse(hx + 9, hy - 2, 6, 2.4, -0.1, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
      ctx.strokeStyle = OUT; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(hx + 3.6, hy - 1.8); ctx.quadraticCurveTo(hx + 7.4, hy - 4, hx + 10.8, hy - 2.2); ctx.stroke(); }
    ctx.strokeStyle = shade(look.hairC || '#2a2030', -0.3); ctx.lineWidth = 2.1; ctx.beginPath(); ctx.moveTo(hx + 2.6, hy - 6.6); ctx.quadraticCurveTo(hx + 7, hy - 6.4, hx + 11.4, hy - 4.2); ctx.stroke();
    ctx.strokeStyle = shade(skin, -0.42); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(hx + 11.8, hy - 0.6); ctx.lineTo(hx + 13.4, hy + 2.6); ctx.lineTo(hx + 11.4, hy + 3); ctx.moveTo(hx + 7.4, hy + 7.2); ctx.lineTo(hx + 10.6, hy + 6.8); ctx.stroke();
  }
  if (!sil) { const lk = f.fx && f.fx.gold ? { ...look, hairC: '#ffd34e', hair: 'spiky' } : look; if (!(head && (head.t === 'hood' || head.t === 'horns' || head.t === 'kabuto'))) drawHair(ctx, white ? { ...lk, hairC: '#fff' } : lk, hx, hy, 1, time, flat); if (!white) drawHeadgear(ctx, head, hx, hy, time, f.vx); }
  ctx.restore();
  // tay trước + vũ khí
  const armF = tc(-0.08), wt = dw.t || 'none';
  const tip = (opt && opt.noWeapon) || white ? null : drawWeapon(ctx, f.w, J[8], J[9], wAng, f, f.st === 'atk' && f.mv && f.t >= f.mv.a0 - 0.02 && f.t <= f.mv.a1 + 0.05, time);
  // vệt nhoè chuyển động: bóng mờ tay trước ở khung trước khi ra đòn nhanh
  const fast = !flat && f.st === 'atk' && f.mv && f.t >= f.mv.a0 - 0.02 && f.t <= f.mv.a1 + 0.04;
  if (fast && v.gh) { ctx.globalAlpha *= 0.28; limb(ctx, v.gh[0], v.gh[1], v.gh[2], v.gh[3], v.gh[4], v.gh[5], AW, armF, armF, 'rgba(0,0,0,0)', true); ctx.globalAlpha /= 0.28; }
  if (!v.gh) v.gh = new Float32Array(6); v.gh[0] = J[22]; v.gh[1] = J[23]; v.gh[2] = J[6]; v.gh[3] = J[7]; v.gh[4] = J[8]; v.gh[5] = J[9];
  limb(ctx, J[22], J[23], J[6], J[7], J[8], J[9], AW, armF, tc(-0.36), O, flat);
  if (bare && wt !== 'gaunt') { cuff(ctx, J[6], J[7], J[8], J[9], 0.6, 7.8, 6.6, C(shade(skin, -0.04)), O); const cx = J[6] + (J[8] - J[6]) * 0.6, cy = J[7] + (J[9] - J[7]) * 0.6, ax = J[8] - J[6], ay = J[9] - J[7], al = Math.hypot(ax, ay) || 1;
    ctx.strokeStyle = O; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(cx - ay / al * 6.4, cy + ax / al * 6.4); ctx.lineTo(cx + ay / al * 6.4, cy - ax / al * 6.4); ctx.stroke(); if (!flat) wraps(ctx, J[6], J[7], J[8], J[9], 6.8, O); }
  if (body && (body.t === 'plate' || body.t === 'regalia' || body.t === 'mail' || body.t === 'fur')) { ctx.fillStyle = tc(0.15); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(J[22] + 2, J[23] + 3, 9, 7.5, 0.3, 0, 7); ctx.fill(); ctx.stroke(); }
  // bàn tay / găng
  const fa = Math.atan2(J[9] - J[7], J[8] - J[6]);
  if (wt === 'gaunt') { ctx.fillStyle = C(dw.c); ctx.strokeStyle = O; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(J[8], J[9], 8.5, 7.5, fa, 0, 7); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(J[8], J[9], 5, fa - 1, fa + 0.4); ctx.stroke(); }
  else hand(ctx, J[8], J[9], fa, C(skin), O, flat, castH && f.w.g === 'hand');
  if (wt === 'claw' && !white) { ctx.strokeStyle = OUT; ctx.lineWidth = 3.6; for (const o of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(J[8] + Math.cos(fa) * 4, J[9] + Math.sin(fa) * 4 + o); ctx.lineTo(J[8] + Math.cos(fa) * 24, J[9] + Math.sin(fa) * 24 + o * 1.6); ctx.stroke(); } ctx.strokeStyle = dw.c; ctx.lineWidth = 1.6; for (const o of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(J[8] + Math.cos(fa) * 4, J[9] + Math.sin(fa) * 4 + o); ctx.lineTo(J[8] + Math.cos(fa) * 24, J[9] + Math.sin(fa) * 24 + o * 1.6); ctx.stroke(); } tipOut[0] = J[8] + Math.cos(fa) * 26; tipOut[1] = J[9] + Math.sin(fa) * 26; tipOut[2] = J[8]; tipOut[3] = J[9]; }
  if (wt === 'katar' && !white) { ctx.fillStyle = dw.c; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; const cx = Math.cos(fa), sy = Math.sin(fa); ctx.beginPath(); ctx.moveTo(J[8] - sy * 4, J[9] + cx * 4); ctx.lineTo(J[8] + cx * 30, J[9] + sy * 30); ctx.lineTo(J[8] + sy * 4, J[9] - cx * 4); ctx.closePath(); ctx.fill(); ctx.stroke(); tipOut[0] = J[8] + cx * 30; tipOut[1] = J[9] + sy * 30; tipOut[2] = J[8]; tipOut[3] = J[9]; }
  if (wt === 'tonfa' && !white) { ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(J[8] + Math.cos(fa) * 12, J[9] + Math.sin(fa) * 12); ctx.lineTo(J[8] - Math.cos(fa) * 30, J[9] - Math.sin(fa) * 30); ctx.stroke(); ctx.strokeStyle = dw.c; ctx.lineWidth = 4.4; ctx.stroke(); }
  if (dw.shield && !white) { ctx.save(); ctx.translate(J[12] + 6, J[13] - 4); ctx.fillStyle = '#5a6a8a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(15, -22, 14, 0); ctx.quadraticCurveTo(12, 18, 0, 26); ctx.quadraticCurveTo(-12, 18, -14, 0); ctx.quadraticCurveTo(-15, -22, 0, -24); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#e8c66a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 18); ctx.moveTo(-9, -4); ctx.lineTo(9, -4); ctx.stroke(); ctx.restore(); }
  // tóc vàng toả sáng khi biến hình
  ctx.restore();
  return tip;
}
function drawFoot(ctx, x, y, c, O, feet) {
  ctx.fillStyle = c; ctx.strokeStyle = O; ctx.lineWidth = 1.5; ctx.beginPath();
  if (feet && feet.t === 'sandal') { ctx.moveTo(x - 5, y - 1); ctx.lineTo(x + 10, y - 1); ctx.lineTo(x + 10, y + 2); ctx.lineTo(x - 5, y + 2); }
  else { ctx.moveTo(x - 5, y - 6); ctx.lineTo(x + 5, y - 5); ctx.quadraticCurveTo(x + 13, y - 3, x + 13, y + 1.5); ctx.lineTo(x - 6, y + 2); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!feet || feet.t !== 'sandal') { ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 5, y + 1); ctx.lineTo(x + 12, y + 0.8); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x - 1, y - 5); ctx.lineTo(x + 4, y - 3); ctx.moveTo(x + 1, y - 6); ctx.lineTo(x + 6, y - 2.6); ctx.stroke(); }
}

// ---------- quái thú ----------
export function drawBeast(ctx, f, v, time, opt) {
  const sp = f.beast, white = opt && opt.flash, C = (c) => (white ? '#fff' : c), O = white ? '#fff' : OUT, s = 1;
  const atk = f.st === 'atk' && f.mv ? Math.min(1, f.t / Math.max(0.01, f.mv.a1)) : 0, hurt = f.st === 'hit' || f.dead;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 2.4;
  if (f.dead) { ctx.globalAlpha *= Math.max(0, 1 - f.deadT * 0.8); }
  if (sp === 'slime') {
    const sq = Math.sin(time * 6 + v.seed) * 0.08 + (atk ? -0.25 * Math.sin(atk * Math.PI) : 0), w = 34 * (1 + sq), h = 52 * (1 - sq);
    const c = f.col || '#7cf29a'; ctx.fillStyle = C(c); ctx.beginPath(); ctx.moveTo(-w, 0); ctx.quadraticCurveTo(-w - 4, -h * 0.75, 0, -h); ctx.quadraticCurveTo(w + 4, -h * 0.75, w, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!white) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(-w * 0.35, -h * 0.68, 6, 10, -0.5, 0, 7); ctx.fill(); ctx.fillStyle = shade(c, -0.3); ctx.beginPath(); ctx.ellipse(0, -4, w * 0.8, 5, 0, 0, 7); ctx.fill();
      eyes(ctx, w * 0.25, -h * 0.55, hurt, 5); }
  } else if (sp === 'wolf') {
    const run = Math.abs(f.vx) > 30 ? Math.sin(time * 16) : 0, lunge = atk ? Math.sin(atk * Math.PI) * 10 : 0, c = f.col || '#8a90a8';
    // chân
    ctx.strokeStyle = O; ctx.lineWidth = 7.5; for (const [x, ph] of [[-26, 0], [-16, Math.PI], [16, Math.PI], [26, 0]]) { const sw = run * 12 * Math.sin(ph + time * 0); ctx.beginPath(); ctx.moveTo(x, -34); ctx.lineTo(x + sw * (ph ? -1 : 1), -2); ctx.stroke(); }
    ctx.strokeStyle = C(shade(c, -0.25)); ctx.lineWidth = 4.6; for (const [x, ph] of [[-26, 0], [-16, Math.PI], [16, Math.PI], [26, 0]]) { const sw = run * 12; ctx.beginPath(); ctx.moveTo(x, -34); ctx.lineTo(x + sw * (ph ? -1 : 1), -2); ctx.stroke(); }
    // đuôi
    ctx.fillStyle = C(c); ctx.beginPath(); ctx.moveTo(-34, -44); ctx.quadraticCurveTo(-58, -60 + Math.sin(time * 8) * 6, -62, -40); ctx.quadraticCurveTo(-48, -44, -34, -36); ctx.fill(); ctx.stroke();
    // thân
    ctx.beginPath(); ctx.ellipse(0, -44, 38, 16, 0, 0, 7); ctx.fill(); ctx.stroke();
    if (!white) { ctx.fillStyle = shade(c, 0.35); ctx.beginPath(); ctx.ellipse(4, -36, 26, 6, 0, 0, 7); ctx.fill(); }
    // đầu
    ctx.save(); ctx.translate(34 + lunge, -54); ctx.rotate(atk ? -0.2 : 0); ctx.fillStyle = C(c); ctx.strokeStyle = O; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(-8, -24); ctx.lineTo(-2, -12); ctx.lineTo(4, -22); ctx.lineTo(6, -10); ctx.lineTo(28, -2); ctx.lineTo(26, 6 + (atk ? 6 * Math.sin(atk * Math.PI) : 0)); ctx.lineTo(8, 8); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!white) { ctx.fillStyle = '#1e1a2a'; ctx.beginPath(); ctx.arc(28, -2, 2.6, 0, 7); ctx.fill(); ctx.fillStyle = hurt ? '#fff' : '#ffd34e'; ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(13, -5); ctx.lineTo(7, -2); ctx.fill(); if (atk) { ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(12 + i * 5, 3); ctx.lineTo(14 + i * 5, 8); ctx.lineTo(16 + i * 5, 3); ctx.fill(); } } }
    ctx.restore();
  } else if (sp === 'bat') {
    const flap = Math.sin(time * 22 + v.seed), c = f.col || '#5a4a7a';
    ctx.fillStyle = C(shade(c, -0.2)); for (const s2 of [1, -1]) { ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(s2 * 22, -52 - flap * 18, s2 * 46, -38 - flap * 22); ctx.lineTo(s2 * 36, -30 - flap * 10); ctx.lineTo(s2 * 30, -22 - flap * 8); ctx.lineTo(s2 * 20, -24 - flap * 4); ctx.lineTo(s2 * 10, -20); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = C(c); ctx.beginPath(); ctx.ellipse(0, -28, 12, 15, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-8, -40); ctx.lineTo(-6, -52); ctx.lineTo(-1, -42); ctx.moveTo(8, -40); ctx.lineTo(6, -52); ctx.lineTo(1, -42); ctx.fill(); ctx.stroke();
    if (!white) { ctx.fillStyle = hurt ? '#fff' : '#ff5a6a'; ctx.beginPath(); ctx.arc(4, -32, 2.4, 0, 7); ctx.arc(-3, -32, 2.4, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-3, -22); ctx.lineTo(-1, -17); ctx.lineTo(1, -22); ctx.moveTo(2, -22); ctx.lineTo(4, -17); ctx.lineTo(6, -22); ctx.fill(); }
  } else if (sp === 'golem') {
    const c = f.col || '#8a7a6a', stomp = Math.abs(f.vx) > 20 ? Math.sin(time * 7) : 0, raise = atk ? (atk < 0.7 ? atk / 0.7 : 1) : 0, slam = f.st === 'atk' && f.mv && f.t > f.mv.a0;
    ctx.fillStyle = C(shade(c, -0.25)); rock(ctx, -18 + stomp * 4, -34, 16, 34); rock(ctx, 10 - stomp * 4, -34, 16, 34);
    ctx.fillStyle = C(c); rock(ctx, -30, -112, 60, 80); rock(ctx, -16, -140, 34, 30);
    if (!white) { ctx.fillStyle = '#5ad8ff'; ctx.globalAlpha *= 0.85 + Math.sin(time * 4) * 0.15; ctx.fillRect(-4, -130, 12, 5); ctx.fillStyle = 'rgba(90,216,255,0.7)'; ctx.beginPath(); ctx.moveTo(-10, -90); ctx.lineTo(0, -70); ctx.lineTo(10, -90); ctx.lineTo(0, -82); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
    const ay = slam ? -40 : -100 - raise * 60; ctx.fillStyle = C(shade(c, 0.1)); rock(ctx, 22, ay, 26, 38); rock(ctx, -50, slam ? -40 : -96 - raise * 56, 24, 36);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-20, -100); ctx.lineTo(-6, -84); ctx.lineTo(-12, -60); ctx.moveTo(14, -104); ctx.lineTo(20, -80); ctx.stroke();
  } else if (sp === 'spirit') {
    const c = f.col || '#9fe3ff', bob = Math.sin(time * 3 + v.seed) * 4;
    ctx.globalCompositeOperation = white ? 'source-over' : 'lighter'; ctx.fillStyle = rgba(c, 0.25); ctx.beginPath(); ctx.arc(0, -60 + bob, 34, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = C(rgba(c, 0.9)); ctx.beginPath(); ctx.moveTo(-22, -60 + bob); ctx.quadraticCurveTo(-24, -96 + bob, 0, -98 + bob); ctx.quadraticCurveTo(24, -96 + bob, 22, -60 + bob);
    for (let i = 0; i < 5; i++) { const x = 22 - i * 11, w2 = Math.sin(time * 8 + i) * 4; ctx.quadraticCurveTo(x - 3, -28 + bob + w2 - (i % 2) * 10, x - 11, -40 + bob); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = O; ctx.stroke();
    if (!white) { ctx.fillStyle = '#1e1a2a'; ctx.beginPath(); ctx.ellipse(-6, -74 + bob, 3.6, 5.6, 0, 0, 7); ctx.ellipse(8, -74 + bob, 3.6, 5.6, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(1, -62 + bob, 4, hurt ? 1.5 : 4, 0, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function rock(ctx, x, y, w, h) { ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.lineTo(x + w - 3, y + 2); ctx.lineTo(x + w, y + h - 4); ctx.lineTo(x + w - 5, y + h); ctx.lineTo(x + 3, y + h - 1); ctx.lineTo(x, y + 5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
function eyes(ctx, x, y, hurt, r) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.3, 0, 0, 7); ctx.ellipse(x + r * 2.6, y, r, r * 1.3, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#1e1a2a'; if (hurt) { ctx.fillRect(x - r, y - 1, r * 2, 2); ctx.fillRect(x + r * 1.6, y - 1, r * 2, 2); } else { ctx.beginPath(); ctx.arc(x + 1.5, y + 1, r * 0.55, 0, 7); ctx.arc(x + r * 2.6 + 1.5, y + 1, r * 0.55, 0, 7); ctx.fill(); } }
export { BEASTS };
