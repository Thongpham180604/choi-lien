// Chiến Hồn – vẽ nhân vật, quái thú và vũ khí (vector, không ảnh).
import { ragLocal, secondary } from './rag.js';
import { POSE, N, solve, J, lerpP, ease, easeOut, STYLE, follow, castPose, castKey, CAST, CAST_TW, pickVar } from './pose.js';
import { SKILL } from './data.js';
import { ARMOR, BEASTS } from './data.js';

const R = Math.PI / 180;
const shadeCache = new Map();
export function shade(hex, k) {
  const key = hex + k; let v = shadeCache.get(key); if (v) return v; if (shadeCache.size > 6000) shadeCache.clear();
  let c = hex.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  v = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; shadeCache.set(key, v); return v;
}
export function rgba(hex, a) { const key = hex + '@' + a; let v = shadeCache.get(key); if (v) return v; if (shadeCache.size > 6000) shadeCache.clear(); let c = hex.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; v = 'rgba(' + parseInt(c.slice(0, 2), 16) + ',' + parseInt(c.slice(2, 4), 16) + ',' + parseInt(c.slice(4, 6), 16) + ',' + a + ')'; shadeCache.set(key, v); return v; }
const OUT = '#14101f', OL = 'rgba(16,10,22,0.86)';
const SKINS = ['#f3d2b5', '#e8b98f', '#c98d63', '#8d5a3b', '#f6e0c8'];
const HAIRS = ['spiky', 'short', 'tied', 'long', 'mohawk', 'swept'];
const HAIRC = ['#1e1a2a', '#3a2a20', '#f2d16a', '#e8536f', '#ffffff', '#5a8fe0', '#7a4a2a', '#2a2a3a'];
export const LOOKS = { SKINS, HAIRS, HAIRC };
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
// trộn hai màu hex → hex (có bộ nhớ đệm), dùng để làm màu vải trầm, da thuộc, kim loại
function hx2(c) { c = c.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
const mixCache = new Map();
function mix(a, b, t) { const key = a + b + t; let v = mixCache.get(key); if (v) return v; const A = hx2(a), B = hx2(b); v = '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join(''); mixCache.set(key, v); return v; }
// vải trầm: bớt bão hoà + tối nhẹ (không loè loẹt kiểu đồ chơi)
function mute(c) { if (!c || c[0] !== '#') return c; const key = c + '~'; let v = mixCache.get(key); if (v) return v; const A = hx2(c), l = A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15; v = '#' + A.map((x) => Math.round(Math.max(0, Math.min(255, (x + (l - x) * 0.3) * 0.88))).toString(16).padStart(2, '0')).join(''); mixCache.set(key, v); return v; }
const HAIRS_AI = ['spiky', 'short', 'tied', 'long', 'mohawk', 'swept', 'topknot', 'shaved', 'braid', 'wild', 'short', 'topknot'];
const HAIRC_AI = ['#1e1a2a', '#3a2a20', '#2a2a3a', '#7a4a2a', '#d8d4cc', '#1e1a2a', '#5a3a2a', '#8a8580', '#a83a2a', '#3a2a20'];
const PANTS = ['#2a2638', '#3a3226', '#262a30', '#3b2a2a', '#2c3328', '#1e1e24', '#4a3f33', '#33303a'];
const BEARDS = [null, null, 'stubble', 'goatee', 'full', 'mustache', null, 'stubble', 'full', null];
const BODY_AI = ['gi', 'gi', 'vest', 'coat', 'leather', 'bare', 'gi', 'leather', 'coat', 'bare', 'mail'];
const HEAD_AI = [null, null, null, null, null, 'cowl', 'mask', 'band', 'helm', 'conical', 'wrap', null, 'cowl', 'wrap'];
const BODY_BOSS = ['plate', 'mail', 'coat', 'leather', 'bare', 'plate'];
const HEAD_BOSS = ['helm', 'oni', 'cowl', 'horns', null, 'oni', 'helm'];
export function lookFor(f) {
  if (f.look) return f.look;
  const h = hash(f.name || f.id);
  return { skin: SKINS[h % 5], hair: HAIRS_AI[(h >>> 3) % HAIRS_AI.length], hairC: HAIRC_AI[(h >>> 7) % HAIRC_AI.length], outfit: f.col, pants: PANTS[(h >>> 11) % PANTS.length] };
}
// nét riêng từng đấu sĩ máy (theo tên): râu, sẹo, vẽ mặt, vóc người, trang phục & mũ khi không mặc giáp
const extCache = new WeakMap();
function extOf(f) {
  let e = extCache.get(f); if (e && e.n === f.name) return e;
  const h = hash((f.name || f.id || '') + '#'), ai = f.ctrl === 'ai' && !f.dummy, boss = ai && f.boss;
  e = { n: f.name, beard: ai ? BEARDS[h % BEARDS.length] : null, scar: ai && (h >>> 4) % 5 === 0, paint: ai && (h >>> 7) % 7 === 0 ? ((h >>> 9) % 2 ? '#8a1a1a' : '#1a1418') : null,
    boss, build: ai ? 0.94 + ((h >>> 12) % 5) * 0.035 + (boss ? 0.06 : 0) : 1, body: null, head: undefined, under: ['#3a3430', '#2a2c34', '#4a3a2c', '#2e2a26'][(h >>> 15) % 4] };
  if (ai) { e.body = boss ? BODY_BOSS[(h >>> 17) % BODY_BOSS.length] : BODY_AI[(h >>> 17) % BODY_AI.length]; e.head = boss ? HEAD_BOSS[(h >>> 21) % HEAD_BOSS.length] : HEAD_AI[(h >>> 21) % HEAD_AI.length]; }
  extCache.set(f, e); return e;
}

// ---------- trạng thái hiển thị riêng từng đấu sĩ ----------
export function visOf(vis, f) {
  let v = vis.get(f.id);
  if (!v) { v = { p: Float32Array.from(POSE.guard), tgt: new Float32Array(N), run: 0, trail: [], scarf: null, flash: 0, hp: f.hp, hpLag: f.hp, en: f.en, blink: 0, bob: 0, wing: 0, after: [], lastSt: '', seed: Math.random() * 10 }; vis.set(f.id, v); }
  return v;
}
// súng dài (bắn tỉa, hoa cải, tiểu liên, phóng lựu, pháo vác vai): áp báng vào vai, cúi má ngắm; súng máy/phun lửa vẫn ôm ngang hông
function rifle(d) { return d.t === 'gun' && !d.barrels && !d.tank && !d.twin && (d.scope || d.wide || d.tube || (d.len || 30) >= 36); }
function guardPose(f) { const w = f.w, d = w.draw || {}; if (w.kind === 'gun') return rifle(d) ? POSE.guardRifle : POSE.guardGun; if (w.g === 'heavy') return POSE.guardHeavy; const s = styleOf(f);
  if (s === 'katana') return POSE.guardKatana; if (s === 'great') return POSE.guardGreat; if (s === 'dagger') return POSE.guardDagger; if (s === 'whip') return POSE.guardWhip; if (s === 'fan') return POSE.guardFan; if (s === 'nun') return POSE.guardNun;
  if (d.t === 'pole') return POSE.guardPole; if (d.shield) return POSE.guardShield; if (w.g === 'hand') return POSE.guardFist; return POSE.guard; }

// thế đỡ theo cách cầm: dao găm cầm ngược đỡ bằng sống lưỡi dọc cẳng tay, roi/quạt không lật ngược vũ khí trong tay
function blockPose(f, out) { out.set(POSE.block); const s = styleOf(f);
  if (s === 'dagger') out[11] = -14; else if (s === 'whip') { out[11] = 70; out[4] = 30; out[5] = 120; }
  else if (s === 'fan') { out[4] = -14; out[5] = 40; out[11] = 176; } else if (s === 'nun') out[11] = 200;
  else if (f.w.g === 'heavy' || s === 'great') { out[2] = 58; out[3] = 150; out[4] = 40; out[5] = 140; out[11] = 166; }
  return out; }
// ---------- đứng thủ: thở, dồn trọng tâm, chỉnh lại tay cầm, ăn mừng khi thắng ----------
// sổ đấu sĩ chính đang được vẽ (đội, còn sống?) – để biết hiệp đã ngã ngũ mà không cần móc vào trận đấu
const ROSTER = new Map(); let rosterT = 0;
function roster(f, now) { if (f.main === false || f.clone || f.team == null) return; let r = ROSTER.get(f.id); if (!r) { if (ROSTER.size > 48) ROSTER.clear(); r = { team: 0, dead: false, t: 0 }; ROSTER.set(f.id, r); } r.team = f.team; r.dead = !!f.dead; r.t = now;
  if (now - rosterT > 2000) { rosterT = now; for (const [id, q] of ROSTER) if (now - q.t > 1500) ROSTER.delete(id); } }
function wonRound(f, now) { if (f.dead || f.main === false || f.clone || f.beast) return false; let dead = false;
  for (const r of ROSTER.values()) { if (r.team === f.team || now - r.t > 400) continue; if (!r.dead) return false; dead = true; } return dead; }
const WINP = new Float32Array(N), ZANP = new Float32Array(N);
// thế ăn mừng theo nhóm vũ khí: kiếm – giơ kiếm chào rồi vẩy máu hạ kiếm; tay không – ôm quyền cúi chào; nặng – chống vũ khí xuống đất; cán dài – dựng cán; súng – gác súng lên vai
function winPose(f, out, u) { const s = styleOf(f), w = f.w, d = w.draw || {};
  out.set([2, -6, 30, 120, 20, 110, 10, -2, -10, -16, 0, 150, 0]);
  if (w.kind === 'gun') { out[2] = 24; out[3] = 162; out[4] = 40; out[5] = 120; out[11] = 160; out[1] = -10; return; }
  if (w.g === 'hand' || s === 'fist') { const b = ease(clamp01((u - 0.2) / 0.4)); out[2] = 26; out[3] = 138; out[4] = 30; out[5] = 134; out[0] = 4 + 12 * b; out[1] = 2 + 10 * b; out[11] = 120; return; }
  if (w.g === 'heavy' || s === 'great') { const gs = s === 'great' ? 1 : 0; out[2] = 22 + 10 * gs; out[3] = 62 + 14 * gs; out[4] = 18 + 10 * gs; out[5] = 64 + 14 * gs; out[11] = 4 + 6 * gs; out[0] = -4; out[1] = -10; return; }
  if (d.t === 'pole') { out[2] = 24; out[3] = 150; out[4] = 10; out[5] = 40; out[11] = 178; out[1] = -8; return; }
  // kiếm/dao/roi…: 0–0.45 giơ thẳng trước mặt chào, sau đó vẩy chéo xuống rồi giữ thấp bên hông
  const a = ease(clamp01(u / 0.3)), b = ease(clamp01((u - 0.45) / 0.18));
  out[2] = 30 + 34 * a - 30 * b; out[3] = 120 + 46 * a - 110 * b; out[11] = 150 + 30 * a - 125 * b; out[0] = 2 - 2 * a + 4 * b; out[1] = -6 + 6 * b;
  if (d.twin || s === 'claw') { out[4] = out[2] - 6; out[5] = out[3] - 6; } }
function idlePose(f, v, out, dt) {
  const g = guardPose(f), s = styleOf(f), w = f.w, heavy = w.g === 'heavy' || s === 'great', fist = s === 'fist';
  v.clk = (v.clk || 0) + dt; const T = v.clk + v.seed * 3, pers = 0.8 + (v.seed % 1) * 0.4;
  // nhịp thở: chậm, sâu với vũ khí nặng; võ tay nhún nảy như võ sĩ quyền anh
  const bf = (heavy ? 0.62 : fist ? 0.95 : 0.78) * pers, br = Math.sin(T * bf * 2 * Math.PI), bounce = fist ? Math.max(0, Math.sin(T * 2 * Math.PI * 1.9)) : 0;
  out.set(g); const d = (br + 1) * (heavy ? 1.9 : 1.4) + bounce * 2.6;
  out[6] += d; out[7] -= d * 1.2; out[8] += d * 0.8; out[9] -= d * 1.1;
  // ngực phồng khi hít vào: vai nâng, đầu ngẩng nhẹ, tay theo nhịp
  out[0] += br * 1.1; out[1] -= br * 1.4; out[2] += br * 2.2 + Math.sin(T * 1.3) * 1.2; out[3] += br * 2.6; out[4] += br * 1.8; out[5] += br * 2; out[11] += Math.sin(T * bf * 2 * Math.PI + 0.7) * (heavy ? 1.5 : 2.5);
  // dồn trọng tâm chậm giữa hai chân (chu kỳ ~7 s)
  const ws = Math.sin(T * 0.9 + v.seed) * 0.5 + Math.sin(T * 0.37) * 0.5; out[6] += ws * 3.4; out[7] -= ws * 2; out[8] -= ws * 2.6; out[9] -= ws * 1.4; out[0] += ws * 1.6; out[10] += Math.abs(ws) * 1.2;
  let k = 16;
  if (f.st === 'idle' && f.ground && Math.abs(f.vx) < 20) v.idleT = (v.idleT || 0) + dt; else v.idleT = 0;
  // đứng lâu: thỉnh thoảng chỉnh lại tay cầm / rũ tay / gác lại vũ khí (0.8 s, cách nhau 4–6 s)
  if (v.idleT > 2.4) { const per = 4 + (v.seed % 2), q = (v.idleT - 2.4) % per; if (q < 0.8) { const e = Math.sin(Math.PI * q / 0.8), j = Math.sin(q * 26) * e;
    if (w.kind === 'gun') { out[11] += 26 * e; out[2] += 10 * e; out[3] += 18 * e; out[1] += 10 * e; }
    else if (fist) { out[2] -= 30 * e; out[3] -= 60 * e + j * 10; out[1] += 8 * e; out[0] -= 3 * e; }
    else if (heavy) { const h = Math.sin(Math.PI * Math.min(1, q / 0.4)); out[11] += 18 * h; out[2] += 10 * h; out[3] += 12 * h; out[10] += 3 * e; out[0] -= 3 * e; }
    else { out[11] -= 34 * e; out[3] -= 22 * e; out[4] -= 14 * e; out[5] -= 34 * e; out[1] += 9 * e; } k = 20; } }
  // thắng hiệp: thở ra, hạ vũ khí (tàn tâm) rồi làm thế ăn mừng riêng
  const now = performance.now(); if (f.st === 'idle' && wonRound(f, now)) v.winT = (v.winT || 0) + dt; else v.winT = 0;
  if (v.winT > 0.45) { const u = v.winT - 0.45, z = ease(clamp01(u / 0.5));
    copyZan(ZANP, g); winPose(f, WINP, clamp01((u - 0.7) / 1.6)); lerpP(out, out, ZANP, z); if (u > 0.7) lerpP(out, out, WINP, ease(clamp01((u - 0.7) / 0.5)));
    out[1] += br * 1.5; k = u > 0.7 ? 12 : 8; v.twT = 0; }
  return k; }
// tàn tâm: hạ vai, thả lỏng tay, mũi vũ khí chúc xuống, đứng thẳng hơn
function copyZan(o, g) { o.set(g); o[0] = 2; o[1] = 4; o[2] = g[2] - 10; o[3] = g[3] - 30; o[4] = g[4] - 8; o[5] = g[5] - 24; o[11] = g[11] - 50; o[10] = 2; o[6] = 16; o[7] = -4; o[8] = -14; o[9] = -22; }
// Chọn tư thế đích từ trạng thái lõi
const CASTG = Float32Array.from([18, -4, 70, 90, 70, 90, 46, -2, -44, -54, 12, 90, 0]);
// nhóm vũ khí → bộ đòn riêng
function styleOf(f) { const d = f.w.draw || {}, t = d.t, id = f.w.tpl || f.w.base || f.w.id;
  if (id === 'rapier') return 'rapier'; if (id === 'katana' || id === 'energy') return 'katana';
  if (id === 'dagger' || (t === 'blade' && !d.twin && (d.len || 70) <= 40)) return 'dagger'; if (id === 'great' || t === 'saw') return 'great';
  if (t === 'whip') return 'whip'; if (t === 'fan') return 'fan'; if (t === 'chain') return 'nun'; if (t === 'cleaver') return 'cleaver';
  if (t === 'none' || t === 'gaunt' || t === 'tonfa') return f.w.g === 'hand' ? 'fist' : null;
  if (t === 'claw' || d.twin || t === 'katar') return 'claw';
  if (f.w.g === 'heavy') return 'heavy'; if (f.w.g === 'pole') return 'pole';
  if (d.shield) return 'shield'; return null; }
// chuỗi động lực: chân & hông khởi động trước, thân theo sau, cánh tay rồi cẳng tay, vũ khí sau cùng (như roi quất)
const LAG = [0.06, 0.16, 0.12, 0.24, 0.1, 0.2, 0, 0.04, 0, 0.04, 0, 0.3, 0];
function chain(out, a, b, u, fn) { for (let i = 0; i < N; i++) { const l = LAG[i], k = fn(Math.max(0, Math.min(1, (u - l) / (1 - l)))); out[i] = a[i] + (b[i] - a[i]) * k; } }
// góc vũ khí đi đường ngắn nhất (±180°) – khi thu đòn/đứng thủ không vung vòng dài trông như một đòn nữa
const wrapA = (d) => d - 360 * Math.round(d / 360);
const outQ = (u) => 1 - (1 - u) * (1 - u), accW = (u) => Math.pow(u, 1.7), clamp01 = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
const TMPP = new Float32Array(N);
// IK chân: bàn chân (x, y) so với khớp hông → góc đùi/cẳng (gối luôn gập về trước)
function legIK(out, i, x, y) { const d = Math.min(79.2, Math.hypot(x, y)), al = Math.atan2(x, y) / R, be = Math.acos(d / 80) / R; out[i] = al + be; out[i + 1] = al - be; }
// bám chân sau khi ra đòn: ghi vị trí bàn chân sau (toạ độ thế giới) lúc bắt đầu đòn, giữ nó đứng yên trên đất suốt lúc vung
// (thân lao tới, hông xoay, chân trước bước – chân trụ không trượt theo); quá tầm với thì bàn chân bị kéo lê theo
const PLK = new Float32Array(N);
function plantStart(f, v) { v.plant = null; const m = f.mv; if (!f.ground || f.beast || f.fly || !m || m.dive) return;
  solve(v.p); v.plant = (f.x || 0) + (J[20] + (v.lunge || 0)) * (f.sc || 1) * f.face; v.plantW = 0; }
function applyPlant(f, v, dt) {
  const m = f.mv; if (f.st !== 'atk' || !m || v.plant == null || !f.ground) { v.plant = null; return; }
  const rec = v.rec || m.a1, w = f.t < rec ? 1 : 1 - ease((f.t - rec) / Math.max(0.01, m.dur - rec)); if (w <= 0) return;
  v.plantW = Math.min(w, (v.plantW || 0) + dt / 0.05); const p = v.p, sc = (f.sc || 1) * f.face;
  solve(p); const G = Math.max(J[17], J[21]), hx = J[0] - 3, dy = G - J[1]; if (dy > 78 || dy < 30) return;
  let bx = (v.plant - (f.x || 0)) / sc - (v.lunge || 0); const lim = Math.sqrt(78 * 78 - dy * dy);
  if (bx - hx > lim * 0.55) bx = hx + lim * 0.55; if (bx - hx < -lim) { bx = hx - lim; v.plant = (f.x || 0) + (bx + (v.lunge || 0)) * sc; }
  legIK(PLK, 8, bx - hx, dy); const k = v.plantW; p[8] += (PLK[8] - p[8]) * k; p[9] += (PLK[9] - p[9]) * k; }
// một chân theo pha φ∈[0,1): φ<duty chống đất – bàn chân lùi đều đúng bằng vận tốc thân (không trượt); còn lại nhấc lên vung tới
function stepLeg(out, i, ph, duty, S, H, lift) {
  if (ph < duty) { legIK(out, i, S * (0.5 - ph / duty), H); return; }
  const u = (ph - duty) / (1 - duty), e = u * u * (3 - 2 * u); legIK(out, i, S * (e - 0.5), H - lift * Math.sin(Math.PI * Math.pow(u, 0.75)));
}
// dáng đi/chạy: sải bước & nhịp theo vận tốc thật, tay vung ngược chân, thân nhún và đổ tới theo tốc độ
function gait(f, v, out, dt, g, blk) {
  const sc = f.sc || 1, spd = Math.abs(f.vx), fw = f.vx * f.face >= 0 ? 1 : -1, w = f.w, d = w.draw || {}, gun = w.kind === 'gun', heavy = w.g === 'heavy' || styleOf(f) === 'great';
  const sp = Math.min(1.15, spd / 340), r = Math.min(1, sp), run = blk ? 0 : clamp01((sp - 0.45) / 0.4);
  const S = (blk ? 34 : 40 + 30 * r) * (fw < 0 ? 0.8 : 1) * (heavy ? 0.9 : 1), duty = blk ? 0.66 : 0.62 - 0.26 * run;
  v.ph = (((v.ph || 0) + fw * spd * duty / (S * sc) * dt) % 1 + 1) % 1;
  const ph = v.ph, bob = 0.5 + 0.5 * Math.cos(4 * Math.PI * (ph - duty / 2)), ap = Math.cos(2 * Math.PI * ph);
  out.set(g);
  out[10] = (blk ? g[10] + 4 : 3 + 4 * run) + bob * (blk ? 1 : 1.5 + 3 * run) * (heavy ? 1.4 : 1);
  const H = 80 - out[10], lift = blk ? 6 : 8 + 18 * run;
  stepLeg(out, 6, ph, duty, S, H, lift); stepLeg(out, 8, (ph + 0.5) % 1, duty, S, H, lift);
  if (blk) return;
  out[0] = (fw > 0 ? g[0] * 0.3 + 3 + 13 * r + (heavy ? 4 : 0) : -3) + bob * 1.5 * r; out[1] = g[1] - out[0] * 0.35;
  const a = 0.35 + 0.65 * r;
  if (!gun && (d.t === 'none' || d.t === 'gaunt' || d.t === 'claw' || d.t === 'katar' || d.t === 'tonfa')) { out[2] = 28 - ap * 38 * a; out[3] = out[2] + 92 + 14 * r; out[4] = 22 + ap * 38 * a; out[5] = out[4] + 92 + 14 * r; v.twT = -0.12 * ap * a; }
  else if (!gun && !heavy && w.g !== 'pole' && styleOf(f) !== 'katana') { out[4] = 10 + ap * 40 * a; out[5] = out[4] + 58 + 30 * r; out[2] = g[2] - ap * 8 * a; out[3] = g[3] - ap * 8 * a; out[11] = g[11] - ap * 6 * a; v.twT = -0.08 * ap * a; }
  else { const b = (bob - 0.5) * (heavy ? 5 : 3) * a; out[2] = g[2] + b; out[3] = g[3] + b * 1.4; out[4] = g[4] + b; out[5] = g[5] + b * 1.4; if (!gun) out[11] = g[11] + b * (heavy ? 1.6 : 1); }
}
// trúng đòn theo lực & hướng: nhẹ → giật đầu; vừa → bật vai/gập bụng; nặng → cả người bật ngửa, lùi chân loạng choạng
function hitPose(f, v, out, g) {
  const t = f.t, stun = Math.max(0.12, f.stun || 0.3);
  if (v.hk === 'gb') { // phá thủ
    if (t < 0.16) lerpP(out, g, POSE.guardBreak, easeOut(t / 0.16));
    else { lerpP(out, POSE.guardBreak, POSE.dazed, ease((t - 0.16) / 0.32)); const q = clamp01((t - 0.3) / 0.3), s1 = Math.sin(t * 6.5);
      out[0] += s1 * 4 * q; out[1] += Math.sin(t * 6.5 + 1.2) * 7 * q; const dk = (Math.sin(t * 9) + 1) * 2.5 * q; out[6] += dk; out[7] -= dk * 1.2; out[8] += dk * 0.8; out[9] -= dk; out[11] += s1 * 6 * q; }
    const r = clamp01((stun - t) / 0.24); if (r < 1) lerpP(out, g, out, ease(r)); return 50; }
  if (v.hk === 'par') { // bị gạt: tay vũ khí bật ngược, người lùi, rồi thủ lại
    lerpP(TMPP, g, POSE.guardBreak, 0.7);
    if (t < 0.1) lerpP(out, g, TMPP, easeOut(t / 0.1)); else lerpP(out, TMPP, g, ease((t - 0.1) / Math.max(0.1, stun - 0.1)) * 0.9);
    return 60; }
  const s = v.hS || 0, back = v.hB !== false, tr = 0.035;
  // đường bao lực: bật rất nhanh, giữ theo độ choáng, nhả dần
  const hold = s * stun * 0.35, e0 = t < tr ? t / tr : clamp01(1 - (t - tr - hold) / Math.max(0.12, stun * (0.55 + 0.3 * s))), e = e0 * e0 * (3 - 2 * e0);
  if (s < 0.4) { // nhẹ: giật đầu, vai bật, tay lệch khỏi thế thủ
    out.set(g); const k = (0.55 + s) * e;
    if (!back) { out[0] += 14 * k; out[1] -= 18 * k; out[2] -= 16 * k; out[4] -= 20 * k; }
    else if (v.hitV) { out[0] += 16 * k; out[1] += 12 * k; out[2] -= 14 * k; out[3] -= 40 * k; out[4] -= 6 * k; out[5] -= 50 * k; out[10] += 4 * k; }
    else { out[1] -= 34 * k; out[0] -= 14 * k; out[2] += 12 * k; out[3] += 18 * k; out[4] -= 18 * k; out[5] -= 10 * k; out[11] += 16 * k; out[6] -= 4 * k; out[7] -= 2 * k; out[8] -= 4 * k; out[10] += 2 * k; }
    return 70; }
  const H = !back ? POSE.dashsk : s >= 0.72 ? POSE.stagger : v.hitV ? POSE.hitGut : POSE.hit;
  lerpP(out, g, H, e);
  if (!back) { out[1] -= 18 * e; out[2] = -40 * e + g[2] * (1 - e); out[3] = out[2] + 30; }
  // lùi chân: chân sau lùi chống, chân trước kéo lê theo – chỉ khi đứng đất và đòn đủ nặng
  if (back && f.ground && s >= 0.55) {
    const p1 = clamp01((t - 0.03) / 0.16), p2 = clamp01((t - 0.15) / 0.2), b1 = Math.sin(Math.PI * p1), b2 = Math.sin(Math.PI * p2);
    out[8] -= 12 * p1 * e + 6 * b1; out[9] -= 12 * p1 * e + 16 * b1; out[6] -= 14 * p2 * e - 12 * b2; out[7] -= 14 * p2 * e + 16 * b2; }
  return 46;
}
export function targetPose(f, v, dt) {
  const out = v.tgt, st = f.st;
  v.tw = null; v.hop = 0; v.twT = 0; v.lungeT = 0;
  // nhận diện đòn mới trúng (kể cả trúng liên tiếp khi đang choáng): loại phản ứng, lực, hướng
  if (st === 'hit' && (v.hs !== 'hit' || f.t < (v.hT || 0))) {
    v.hk = v.hs === 'block' && f.stun >= 1 ? 'gb' : v.hs === 'atk' && (f.parried || (Math.abs(f.stun - 0.7) < 1e-4 && f.vx * f.face < -100)) ? 'par' : '';
    v.hS = clamp01(Math.max((f.stun - 0.2) / 0.45, (Math.abs(f.vx) - 120) / 400)); v.hB = Math.abs(f.vx) > 20 ? f.vx * f.face < 0 : v.hitDir ? v.hitDir !== f.face : true; v.hitV = Math.random() < 0.4 ? 1 : 0; }
  v.hT = f.t; if (v.hs !== st) v.hs0 = v.hs; v.hs = st;
  if (f.wallT && !v.wallP && st === 'hit') v.wallS = 0.3; v.wallP = f.wallT;
  if ((f.parries || 0) > (v.par0 || 0)) v.parT = 0.3; v.par0 = f.parries || 0;
  const airNow = !f.ground && !f.fly; if (airNow && !v.inAir) { v.jo = st === 'air' && f.vx * f.face > 250 && f.vy < -300 && !f.beast ? f.face : 0; v.joV = -f.vy; v.joP = 0; } if (!airNow || st !== 'air') v.jo = 0; v.inAir = airNow;
  let k = 22;
  if (f.dead) { lerpP(out, POSE.down, POSE.down, 0); k = 10; }
  else if (st === 'atk' && f.mv) {
    const m = f.mv, t = f.t;
    // đòn mới: chụp tư thế hiện tại làm điểm khởi lấy đà (nối liền từ thế thủ / chạy / đỡ / theo đà đòn trước – không giật về thế thủ rồi mới vung)
    if (v.mvRef !== m || t < v.lastT) { v.mvRef = m; v.vr = f.beast || f.w.kind === 'gun' ? null : pickVar(m.pose, f.w.g === 'hand', Math.random()); (v.org || (v.org = new Float32Array(N))).set(v.p); v.org[12] = 0; plantStart(f, v); }
    v.lastT = t;
    const vr = v.vr, st3 = STYLE[styleOf(f)], tri = vr ? vr.tri : st3 && st3[m.pose], pp = tri || POSE[m.pose] || POSE.punch, fo = tri ? tri[2] : follow(pp);
    const a0 = m.a0, a1 = m.a1, rec = a1 + (m.dur - a1) * 0.38, g = guardPose(f), wpn = f.w.kind !== 'gun' && f.w.g !== 'hand', heavyW = f.w.g === 'heavy' || styleOf(f) === 'great';
    // khung giờ hình ảnh khớp khung trúng đòn: lấy đà [0,ts) → vung [ts,a0) chạm đích đúng lúc a0 (lúc sát thương được tính) → xuyên qua [a0,a1) → theo đà → thu về
    let S = Math.min(0.15, Math.max(0.38 * a0, 0.03)); if (m.chgOk) S = Math.min(S, 0.39 * a0); S = Math.min(S, a0); const ts = a0 - S; v.ts = ts; v.rec = rec;
    // gồng đòn nặng (giữ phím): siết thêm đà, run tay theo lực gồng
    if (m.chgOk && f.chgT > 0 && f.in && f.in.hvyH && t <= a0 * 0.6 + 1e-4) v.chgM = m;
    const coiled = v.chgM === m;
    const o = v.org || g, dW = pp[0][11] - o[11], dWs = Math.abs(dW) > 200 ? wrapA(dW) : dW;
    if (coiled && t < ts) { const q = Math.min(1, (f.chgT || 0) / 0.6), n = Math.sin(performance.now() / 1000 * 57 + v.seed) * (0.6 + q) * (m.full ? 1.4 : 1);
      for (let i = 0; i < N; i++) out[i] = pp[0][i] + (i <= 5 || i === 0 ? (pp[0][i] - g[i]) * 0.14 * q : 0);
      out[11] = o[11] + dWs * (1 + 0.12 * q); out[10] += 5 * q; out[6] += 6 * q; out[7] -= 7 * q; out[8] += 5 * q; out[9] -= 6 * q; out[1] += 4 * q;
      out[2] += n * 1.6; out[4] -= n * 1.4; out[3] += n * 2; out[11] += n * 2.4; out[0] += n * 0.5; k = 34; }
    else if (t < ts) { const u = Math.min(1, t / Math.max(0.01, ts) * 1.2); chain(out, o, pp[0], u, ease); if (wpn) out[11] = o[11] + dWs * ease(u) + dWs * 0.1 * Math.sin(Math.PI * Math.min(1, t / Math.max(0.01, ts))); else out[11] = o[11] + dWs * ease(u); }
    else if (t < a0) { const us = (t - ts) / S; let src = pp[0];
      if (coiled) { const q = Math.min(1, (f.chgT || 0) / 0.6); for (let i = 0; i < N; i++) TMPP[i] = pp[0][i] + (i <= 5 ? (pp[0][i] - g[i]) * 0.14 * q : 0); TMPP[10] += 5 * q; src = TMPP; }
      chain(out, src, pp[1], us, outQ); const w0 = pp[0][11], wl = clamp01((us - LAG[11]) / (1 - LAG[11])); out[11] = w0 + (pp[1][11] - w0) * (wpn ? accW(wl) : outQ(wl)); }
    else if (t < a1) { const u = (t - a0) / Math.max(0.01, a1 - a0), kk = (m.multi ? 0.8 : 0.55) * outQ(u); lerpP(out, pp[1], fo, kk);
      if (m.id === 'saw') { const j = Math.sin(t * 95); out[2] += j * 2; out[4] += j * 2; out[11] += j * 2.5; out[0] += j * 0.8; } }
    else if (t < rec) { const k0 = m.multi ? 0.8 : 0.55, u = (t - a1) / Math.max(0.01, rec - a1); lerpP(out, pp[1], fo, k0 + (1 - k0) * easeOut(u)); }
    else { const u = ease((t - rec) / Math.max(0.01, m.dur - rec)); lerpP(out, fo, g, u); let dr = wrapA(g[11] - fo[11]);
      // vũ khí nặng thu về vai: nâng lên qua phía trước, không quét vòng xuống đất/qua chân
      if (heavyW && dr < -120) dr += 360; out[11] = fo[11] + dr * u; }
    // dồn trọng tâm: lùi người khi lấy đà, bước dồn tới khi vung, hạ gối lúc chạm
    if ((f.ground || f.dead) && !m.dive && f.w.kind !== 'gun') { const heavy = heavyW ? 1.5 : 1, L = (m.back ? -8 : m.pose === 'kick' || m.pose === 'sweep' ? 5 : f.w.g === 'hand' ? 12 : 15) * heavy;
      v.lungeT = t < ts ? -5 * heavy * ease(Math.min(1, t / Math.max(0.01, ts))) : t < a0 ? -5 * heavy + (L + 5 * heavy) * outQ((t - ts) / S) : t < rec ? L : L * (1 - ease((t - rec) / Math.max(0.01, m.dur - rec)));
      const sk = (t < ts ? ease(Math.min(1, t / Math.max(0.01, ts))) * 0.6 : t < a0 ? 0.6 + 0.4 * ((t - ts) / S) : t < rec ? 1 : 1 - ease((t - rec) / Math.max(0.01, m.dur - rec))) * 5 * heavy;
      if (m.pose !== 'kick' && m.pose !== 'uppercut' && m.pose !== 'sweep') { out[6] += sk; out[7] -= sk * 1.2; out[8] += sk * 0.8; out[9] -= sk * 1.1; } }
    k = coiled ? k : 80;
    // vặn hông-vai: lấy đà xoay người ra sau, ra đòn bung về trước, rồi thu về (tay không vặn mạnh hơn)
    if (!m.dive && f.w.kind !== 'gun' && !f.beast) { const amp = f.w.g === 'hand' ? 0.62 : heavyW ? 0.5 : 0.4, kick = m.pose === 'kick' ? 0.4 : 1;
      v.twT = (t < ts ? -0.75 * ease(Math.min(1, t / Math.max(0.01, ts))) : t < a0 ? -0.75 + 1.75 * outQ((t - ts) / S) : t < rec ? 1 : 1 - ease((t - rec) / Math.max(0.01, m.dur - rec))) * amp * kick; }
    if (vr) { const u = ease(t / Math.max(0.02, m.a1)), hu = Math.min(1, t / Math.max(0.02, rec));
      if (vr.rot) out[12] = t < rec ? vr.rot * u : 0;
      if (vr.tw) v.tw = t < m.a1 + 0.02 ? vr.tw * u : null;
      if (vr.hop && (f.ground || f.fly)) v.hop = vr.hop * Math.sin(Math.PI * hu); }
  } else if (st === 'block') { blockPose(f, out); k = 40; if (v.bk > 0) { const q = v.bk / 0.14; out[0] -= 8 * q; out[2] -= 10 * q; out[4] -= 8 * q; out[1] += 6 * q; out[11] -= 6 * q; }
    if (Math.abs(f.vx) > 15) { gait(f, v, TMPP, dt, POSE.block, true); for (let i = 6; i <= 10; i++) out[i] = TMPP[i]; }
    // gạt đỡ đúng lúc: hất vũ khí đối thủ lệch ra, nhích chân tới
    if (v.parT > 0) { const u = 1 - v.parT / 0.3, e = u < 0.22 ? easeOut(u / 0.22) : 1 - ease((u - 0.22) / 0.78); lerpP(out, out, POSE.parry, e); v.lungeT = 7 * e; k = 90; } }
  else if (st === 'hit') { const g = guardPose(f);
    if (f.air && !f.ground) { lerpP(out, POSE.hit, POSE.fall, 0.5); k = 40; } else k = hitPose(f, v, out, g);
    v.twT = v.hk ? 0 : v.hitV ? 0.3 : -0.35 * (0.5 + (v.hS || 0));
    if (v.wallS > 0) { const u = 1 - v.wallS / 0.3, e = u < 0.18 ? u / 0.18 : 1 - ease((u - 0.18) / 0.82); lerpP(out, out, POSE.wallSplat, e); out[1] += Math.sin(u * Math.PI * 2) * 10 * e; k = 90; } }
  else if (st === 'down') { out.set(POSE.down); k = 18; }
  else if (st === 'getup') { const u = f.t / 0.35; if (u < 0.45) lerpP(out, POSE.down, POSE.kneel, ease(u / 0.45)); else lerpP(out, POSE.kneel, guardPose(f), ease((u - 0.45) / 0.55)); k = 60; }
  else if (st === 'dodge') { if (f.dodgeDir === f.face) { out.set(POSE.roll); out[12] = 360 * ease(f.t / 0.3); } else out.set(POSE.backstep); k = 60; }
  else if (st === 'cast') { // gom lực (vặn người ra sau, hạ trọng tâm, tay run vì dồn khí) → xuất chiêu bùng nổ từ hông ra tay (chuỗi động lực)
    const sk = SKILL[f.skillId], ck = castKey(sk), cp = CAST[ck], u = f.castT > 0 ? Math.min(1, f.t / f.castT) : 1, R0 = 0.62, twA = CAST_TW[ck] || 0.3;
    if (u < R0) { const q = ease(u / R0), n = Math.sin(performance.now() / 1000 * 50 + v.seed) * q;
      out.set(cp[0]); out[10] += 3 * q; out[6] += 3 * q; out[7] -= 3.6 * q; out[8] += 2.4 * q; out[9] -= 3 * q; out[2] += n * 1.4; out[3] += n * 2; out[4] -= n * 1.2; out[5] -= n * 1.6;
      v.twT = -0.6 * twA * q; v.lungeT = -4 * q; k = 30; }
    else { const e = (u - R0) / (1 - R0); chain(out, cp[0], cp[1], e, easeOut); const ov = 0.1 * Math.sin(Math.PI * Math.min(1, e * 1.2));
      for (let i = 0; i < 12; i++) out[i] += (cp[1][i] - cp[0][i]) * ov; v.twT = twA * (-0.6 + 1.4 * easeOut(e)); v.lungeT = -4 + 12 * easeOut(e); k = 90; }
    v.rel = 0.3; v.relP = cp[1]; v.relTw = twA * 0.8; }
  else if (st === 'chan') { const sk = SKILL[f.skillId], ck = castKey(sk); if (f.dash) out.set(POSE.dashsk); else if (sk && sk.t === 'gatling') { const a = Math.sin(f.t * 42); out.set(CASTG); out[2] = 70 + a * 25; out[3] = 90 + a * 10; out[4] = 70 - a * 25; out[5] = 90 - a * 10; out[0] = 18 + a * 4; }
    else if (ck === 'barrage') { // liên hoàn: hai tay luân phiên đâm chưởng theo nhịp đạn, hông xoay theo tay ra đòn
      const cp = CAST.barrage, ph = f.t / 0.07, a = 0.5 - 0.5 * Math.cos(Math.PI * ph); out.set(cp[1]);
      const sw = a;
      out[2] = cp[0][2] + (cp[1][2] - cp[0][2]) * sw; out[3] = cp[0][3] + (cp[1][3] - cp[0][3]) * sw; out[4] = cp[1][4] + (cp[0][4] - cp[1][4]) * sw; out[5] = cp[1][5] + (cp[0][5] - cp[1][5]) * sw; out[0] += (sw - 0.5) * 6; v.twT = (sw - 0.5) * 0.7; k = 70; }
    else { out.set(castPose(sk)[1]); const tr = Math.sin(f.t * 60) * 1.2; out[0] += tr; out[2] += tr; out[4] -= tr; } if (ck !== 'barrage') k = 40; }
  else if (st === 'shoot') { const fp = f.w.fire.p, d = f.w.draw || {}; out.set(fp === 'arrow' && d.t === 'bow' ? POSE.bowAim : d.t === 'none' ? POSE.throwW[1] : rifle(d) ? POSE.shootRifle : POSE.shoot); out[0] -= 4; k = 60;
    // giật súng: nòng hất lên, vai bật ra sau, người lùi nhẹ – súng nặng giật mạnh hơn
    if (f.w.kind === 'gun' && fp !== 'arrow') { const big = d.tube || d.wide || d.barrels || (f.w.dmg || 0) > 60 ? 1.8 : d.t === 'gun' && (d.len || 30) < 26 ? 0.7 : 1, r = Math.exp(-f.t * 26) * big;
      out[2] += 10 * r; out[3] += 16 * r; out[11] += 14 * r; out[0] -= 6 * r; out[1] -= 4 * r; out[4] += 8 * r; out[5] += 10 * r; v.lungeT = -5 * r; k = 120; } }
  else if (!f.ground && !f.fly) { // bật nhảy duỗi người, lên đỉnh co gối, rơi xuống duỗi chân đón đất
    const apex = 1 - Math.min(1, Math.abs(f.vy) / 420); if (f.vy > 250) lerpP(out, POSE.air, POSE.fall, Math.min(1, (f.vy - 250) / 450)); else lerpP(out, POSE.air, POSE.tuck, apex * 0.85); k = 16;
    // nhảy vượt qua đầu (đà chạy mạnh): ôm gối lộn một vòng trên không, mở người trước khi chạm đất
    if (v.jo) { v.joP = Math.max(v.joP, clamp01((f.vy + v.joV) / (2 * v.joV))); const u = clamp01((v.joP - 0.06) / 0.74), tk = Math.sin(Math.PI * Math.min(1, u * 1.05));
      lerpP(out, out, POSE.jumpOver, tk); out[12] = 360 * ease(u) * v.jo * f.face; k = 40; } }
  else if (st === 'run') { gait(f, v, out, dt, guardPose(f), false); v.runBl = Math.min(1, (v.runBl || 0) + dt / 0.15); k = 26; }
  else { k = idlePose(f, v, out, dt); }
  if (st !== 'run') v.runBl = 0;
  if (v.rel > 0 && st !== 'cast') { v.rel -= dt; if (st === 'chan') v.rel = 0.3; else if (st === 'idle' || st === 'run' || st === 'air') { const r = Math.min(1, v.rel / 0.3); lerpP(out, out, v.relP, r); v.twT = (v.relTw || 0) * r; k = Math.max(k, 24); } else v.rel = 0; }
  return k;
}
export function stepPose(f, v, dt) {
  roster(f, performance.now());
  const k0 = targetPose(f, v, dt), p = v.p, t = v.tgt;
  // vào trạng thái mới: tốc độ bám tăng dần trong ~60 ms (không giật tư thế ở khung đầu); trúng đòn thì bật ngay
  if (f.st !== v.rs) { v.rs = f.st; v.rsT = 0; } else v.rsT = (v.rsT || 0) + dt;
  const k = f.st === 'hit' || f.st === 'dodge' ? k0 : k0 * Math.min(1, 0.3 + 0.7 * v.rsT / 0.06), a = 1 - Math.exp(-k * dt);
  v.twist = (v.twist || 0) + ((v.twT || 0) - (v.twist || 0)) * (1 - Math.exp(-(f.st === 'atk' ? 34 : 14) * dt));
  v.lunge = (v.lunge || 0) + ((v.lungeT || 0) - (v.lunge || 0)) * (1 - Math.exp(-(f.st === 'atk' ? 30 : 10) * dt));
  if (v.bk > 0) v.bk -= dt; if (v.parT > 0) v.parT -= dt; if (v.wallS > 0) v.wallS -= dt;
  // quay mặt giữa không trung khi đang lộn: đổi dấu góc lộn để chiều xoay ngoài màn hình liền mạch
  if (v.face0 != null && v.face0 !== f.face && p[12]) p[12] = -p[12]; v.face0 = f.face;
  const air = !f.ground && !f.fly; if (v.wasAir && !air && !f.dead && f.st !== 'down') v.land = 0.2; v.wasAir = air;
  if (v.land > 0) { v.land -= dt; const d = Math.sin(Math.max(0, v.land) / 0.2 * Math.PI) * 12; t[6] += d; t[7] -= d * 1.3; t[8] += d; t[9] -= d * 1.2; t[0] += d * 0.5; }
  // góc vũ khí: luôn đuổi theo đích bằng đường ngắn nhất (đường vung dài của đòn đã nằm sẵn trong đích từng khung)
  p[11] = t[11] - wrapA(t[11] - p[11]);
  const rb = f.st === 'run' ? v.runBl || 0 : 0, al = a + (1 - a) * rb * 0.85;
  for (let i = 0; i < N; i++) { let d = t[i] - p[i]; if (i === 12 && Math.abs(d) > 180 && t[i] === 0) { p[i] = 0; continue; } p[i] += d * (i >= 6 && i <= 10 ? al : a); }
  // lúc vung → xuyên qua: bám sát đích để chạm đúng khung trúng đòn
  if (f.st === 'atk' && f.mv && f.t >= (v.ts != null ? v.ts : f.mv.a0) - 0.01 && f.t <= f.mv.a1 + 0.03) for (let i = 0; i < N; i++) p[i] += (t[i] - p[i]) * 0.85;
  applyPlant(f, v, dt);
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
// mức chi tiết: HI khi nhân vật hiện to trên màn hình (≥2 px thiết bị / đơn vị), nhỏ hơn thì bỏ nét li ti không thấy được
let HI = true;
function limb(ctx, ax, ay, bx, by, cx, cy, w, col, dk, O, flat) {
  limbPts(ax, ay, bx, by, cx, cy, w); limbPath(ctx);
  ctx.strokeStyle = O; ctx.lineWidth = 2.3; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
  if (flat) return;
  // đổ bóng mềm theo khối tròn: phía khuất sáng tối dần, phía hứng sáng sáng nhẹ (không bóng loáng như nhựa)
  const sd = LNX[2] * LX + LNY[2] * LY > 0 ? -1 : 1, wm = Math.max(LW[1], LW[3]);
  const band = (k, lw, c) => { const W0 = (sd * k > 0 ? LWP : LWM)[0]; ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(LPX[0] + LNX[0] * W0 * sd * k, LPY[0] + LNY[0] * W0 * sd * k); side(ctx, sd, k, false); ctx.stroke(); };
  if (HI) { band(0.5, wm * 0.8, 'rgba(8,4,16,0.14)'); band(0.76, wm * 0.42, 'rgba(8,4,16,0.2)'); band(-0.42, wm * 0.46, 'rgba(255,246,232,0.08)'); }
  else band(0.62, wm * 0.62, 'rgba(8,4,16,0.24)');
  ctx.globalCompositeOperation = 'lighter'; band(0.95, Math.max(0.9, wm * 0.16), RIMS); ctx.globalCompositeOperation = 'source-over';
}
// đoạn ngắn (cổ tay, cổ giày): từ điểm u trên đoạn b→c tới c
const CW = [0, 0, 0, 0, 0];
function cuff(ctx, bx, by, cx, cy, u, w1, w2, col, O) {
  const sx = bx + (cx - bx) * u, sy = by + (cy - by) * u; CW[0] = w1; CW[1] = w1 * 0.98; CW[2] = (w1 + w2) / 2; CW[3] = w2 * 1.02; CW[4] = w2; limbPts(sx, sy, (sx + cx) / 2, (sy + cy) / 2, cx, cy, CW);
  limbPath(ctx); ctx.strokeStyle = O; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
}
// tấm giáp/ống bọc dọc một đoạn (a→b) từ u0 tới u1, rộng w0→w1 (nửa bề rộng); lưu hình học vào SG để vẽ phản quang
const SG = { sx: 0, sy: 0, ex: 0, ey: 0, nx: 0, ny: 0, dx: 0, dy: 0, lit: 1 };
function slab(ctx, ax, ay, bx, by, u0, u1, w0, w1, col, O) {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, tx = dx / l, ty = dy / l, nx = -ty, ny = tx, sx = ax + dx * u0, sy = ay + dy * u0, ex = ax + dx * u1, ey = ay + dy * u1;
  ctx.beginPath(); ctx.moveTo(sx + nx * w0, sy + ny * w0); ctx.lineTo(ex + nx * w1, ey + ny * w1); ctx.quadraticCurveTo(ex + tx * 2.2, ey + ty * 2.2, ex - nx * w1, ey - ny * w1); ctx.lineTo(sx - nx * w0, sy - ny * w0); ctx.quadraticCurveTo(sx - tx * 1.6, sy - ty * 1.6, sx + nx * w0, sy + ny * w0); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.7; ctx.stroke();
  SG.sx = sx; SG.sy = sy; SG.ex = ex; SG.ey = ey; SG.nx = nx; SG.ny = ny; SG.dx = tx; SG.dy = ty; SG.lit = nx * LX + ny * LY > 0 ? 1 : -1;
}
// vệt sáng dọc tấm giáp ở phía hứng sáng (k = vị trí theo bề rộng), add = cộng sáng kiểu kim loại
function slabHL(ctx, w0, w1, k, c, lw, add) {
  const s = SG.lit * k; if (add) ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath();
  ctx.moveTo(SG.sx + SG.nx * w0 * s + SG.dx * 1.5, SG.sy + SG.ny * w0 * s + SG.dy * 1.5); ctx.lineTo(SG.ex + SG.nx * w1 * s - SG.dx * 1, SG.ey + SG.ny * w1 * s - SG.dy * 1); ctx.stroke(); if (add) ctx.globalCompositeOperation = 'source-over';
}
// thân người: ngực, eo, mông, vai tròn – toạ độ theo trục sống lưng u và pháp tuyến n (+n = phía trước)
const TW = [-0.1, 11.5, 12, 0.08, 12, 13, 0.34, 9.6, 10, 0.62, 14.6, 12, 0.86, 14, 14.6, 1.02, 10, 12];
function torsoPath(ctx, x0, y0, ux, uy, nx, ny, k) {
  if (k && k !== 1) { nx *= k; ny *= k; }
  ctx.beginPath(); ctx.moveTo(x0 + ux * TW[0] + nx * TW[1], y0 + uy * TW[0] + ny * TW[1]);
  for (let i = 3; i < 18; i += 3) { const ax = x0 + ux * TW[i] + nx * TW[i + 1], ay = y0 + uy * TW[i] + ny * TW[i + 1]; if (i < 15) { const j = i + 3, bx = x0 + ux * TW[j] + nx * TW[j + 1], by = y0 + uy * TW[j] + ny * TW[j + 1]; ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); } else ctx.lineTo(ax, ay); }
  ctx.quadraticCurveTo(x0 + ux * 1.16, y0 + uy * 1.16, x0 + ux * TW[15] - nx * TW[17], y0 + uy * TW[15] - ny * TW[17]);
  for (let i = 12; i >= 0; i -= 3) { const ax = x0 + ux * TW[i] - nx * TW[i + 2], ay = y0 + uy * TW[i] - ny * TW[i + 2]; if (i > 0) { const j = i - 3, bx = x0 + ux * TW[j] - nx * TW[j + 2], by = y0 + uy * TW[j] - ny * TW[j + 2]; ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); } else ctx.lineTo(ax, ay); }
  ctx.closePath();
}

// ---------- bàn tay: nắm đấm có đốt ngón + ngón cái, hoặc xoè khi tung chiêu ----------
function hand(ctx, x, y, a, col, O, flat, open, kind) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.lineJoin = 'round';
  const big = kind === 2 ? 1.12 : 1; if (big !== 1) ctx.scale(big, big);
  ctx.beginPath(); ctx.moveTo(-3, -4); ctx.quadraticCurveTo(2, -5.4, 6.2, -4.4); ctx.quadraticCurveTo(8.8, -2.2, 8.4, 1); ctx.quadraticCurveTo(7.8, 4.6, 4.2, 4.8); ctx.lineTo(-2.6, 4.2); ctx.quadraticCurveTo(-4.4, 0, -3, -4); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.4; ctx.stroke();
  if (open) { ctx.lineCap = 'round'; for (let i = 0; i < 4; i++) { const yy = -3 + i * 2.2; ctx.strokeStyle = O; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(7, yy); ctx.lineTo(12.5 - Math.abs(i - 1.5), yy + (i - 1.5) * 0.7); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); } }
  if (!flat) {
    // đốt ngón tay
    if (HI) { ctx.strokeStyle = kind === 2 ? 'rgba(10,8,16,0.55)' : 'rgba(40,16,10,0.4)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (const yy of [-1.6, 0.7, 2.8]) { ctx.moveTo(open ? 6.6 : 4.6, yy); ctx.lineTo(open ? 8 : 8.4, yy + 0.2); }
    if (kind === 2) { ctx.moveTo(0.6, -4.6); ctx.quadraticCurveTo(1.8, 0, 0.6, 4.4); ctx.moveTo(3.2, -4.8); ctx.quadraticCurveTo(4.4, 0, 3.2, 4.6); } // phiến găng sắt
    else if (kind === 1) { ctx.moveTo(-2.2, -2.6); ctx.quadraticCurveTo(1.2, -1.6, 4.4, -2.2); } // đường chỉ găng da
    ctx.stroke(); }
    ctx.fillStyle = kind === 2 ? 'rgba(255,250,235,0.42)' : kind === 1 ? 'rgba(255,235,210,0.18)' : 'rgba(255,240,225,0.26)'; ctx.beginPath(); ctx.ellipse(6.6, -2.6, 1.6, 1, 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = kind ? shade(col.startsWith('#') ? col : '#6a5040', -0.12) : shade(col.startsWith('#') ? col : '#d8a882', -0.06); ctx.strokeStyle = kind === 2 ? 'rgba(10,8,16,0.6)' : 'rgba(40,16,10,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(2.4, -3.6, 3.6, 1.7, -0.15, 0, 7); ctx.fill(); ctx.stroke();
    if (kind === 2) { ctx.fillStyle = 'rgba(255,250,235,0.5)'; ctx.beginPath(); ctx.arc(5.6, -3.6, 0.7, 0, 7); ctx.arc(5.6, 3.6, 0.7, 0, 7); ctx.fill(); } }
  ctx.restore();
}
// băng quấn cổ tay (dấu ấn võ sĩ)
function wraps(ctx, ex, ey, hx, hy, w, O, u0, u1, n, col) {
  if (u0 == null) { u0 = 0.7; u1 = 0.96; n = 4; col = '#d9cfbb'; }
  const sx = ex + (hx - ex) * u0, sy = ey + (hy - ey) * u0, tx = ex + (hx - ex) * u1, ty = ey + (hy - ey) * u1;
  ctx.lineCap = 'butt'; ctx.strokeStyle = O; ctx.lineWidth = w + 2.2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  const dx = tx - sx, dy = ty - sy, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, sd = nx * LX + ny * LY > 0 ? -1 : 1;
  if (HI) { ctx.strokeStyle = 'rgba(30,18,10,0.16)'; ctx.lineWidth = w * 0.4; ctx.beginPath(); ctx.moveTo(sx + nx * w * 0.3 * sd, sy + ny * w * 0.3 * sd); ctx.lineTo(tx + nx * w * 0.3 * sd, ty + ny * w * 0.3 * sd); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(70,52,36,0.55)'; ctx.lineWidth = 0.8; ctx.beginPath();
  for (let i = 0; i < n; i++) { const u = (i + 0.3) / n, px = sx + dx * u, py = sy + dy * u; ctx.moveTo(px + nx * w * 0.5, py + ny * w * 0.5); ctx.lineTo(px - nx * w * 0.5 + dx * 0.6 / n, py - ny * w * 0.5 + dy * 0.6 / n); } ctx.stroke(); ctx.lineCap = 'round';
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
      ctx.strokeStyle = '#3a2820'; ctx.lineWidth = 3.4; ctx.stroke();
      // quấn chuôi hình thoi + núm chuôi kim loại
      ctx.strokeStyle = '#7a5a40'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 4; i++) { const t0 = -10 + i * 4; ctx.moveTo(hx + ux * t0 + nx * 1.6, hy + uy * t0 + ny * 1.6); ctx.lineTo(hx + ux * (t0 + 2.6) - nx * 1.6, hy + uy * (t0 + 2.6) - ny * 1.6); } ctx.stroke();
      ctx.fillStyle = '#8a8478'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(hx - ux * 12, hy - uy * 12, 2.4, 0, 7); ctx.fill(); ctx.stroke();
      const bx = hx + ux * 7, by = hy + uy * 7, W2 = (d.w || 6) / 2;
      if (d.guard) { ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(bx + nx * 9, by + ny * 9); ctx.lineTo(bx - nx * 9, by - ny * 9); ctx.stroke(); ctx.strokeStyle = d.guard === 2 ? '#c8a650' : '#6e6658'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,248,225,0.5)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(bx + nx * 8 - ux * 0.6, by + ny * 8 - uy * 0.6); ctx.lineTo(bx - nx * 2 - ux * 0.6, by - ny * 2 - uy * 0.6); ctx.stroke(); }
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
        // mặt vát lưỡi (sáng) phía lưỡi sắc, sống lưng tối, rãnh máu giữa thân kiếm, ánh loé gần mũi
        ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = Math.max(1, W2 * 0.7); ctx.beginPath(); ctx.moveTo(bx + nx * W2 * 0.45, by + ny * W2 * 0.45); ctx.quadraticCurveTo(bx + ux * L * 0.55 + nx * (W2 * 0.45 + curve), by + uy * L * 0.55 + ny * (W2 * 0.45 + curve), bx + ux * L * 0.9 + nx * curve * 0.75, by + uy * L * 0.9 + ny * curve * 0.75); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = Math.max(0.9, W2 * 0.45); ctx.beginPath(); ctx.moveTo(bx - nx * W2 * 0.62, by - ny * W2 * 0.62); ctx.quadraticCurveTo(bx + ux * L * 0.55 + nx * (curve - W2 * 0.62), by + uy * L * 0.55 + ny * (curve - W2 * 0.62), bx + ux * L * 0.92 + nx * curve * 0.62, by + uy * L * 0.92 + ny * curve * 0.62); ctx.stroke();
        if (d.t !== 'cleaver') { ctx.strokeStyle = 'rgba(20,20,30,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(bx + ux * 3, by + uy * 3); ctx.quadraticCurveTo(bx + ux * L * 0.35 + nx * curve * 0.4, by + uy * L * 0.35 + ny * curve * 0.4, bx + ux * L * 0.6 + nx * curve * 0.8, by + uy * L * 0.6 + ny * curve * 0.8); ctx.stroke(); }
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(bx + ux * L * 0.8 + nx * curve * 0.8, by + uy * L * 0.8 + ny * curve * 0.8, 1.3, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
        if (d.t === 'saw') { ctx.fillStyle = '#3a3a44'; for (let i = 1; i < 8; i++) { const px = bx + ux * L * i / 8, py = by + uy * L * i / 8, o = ((time * 40 + i) % 2) - 1; ctx.beginPath(); ctx.moveTo(px - nx * W2, py - ny * W2); ctx.lineTo(px - nx * (W2 + 5) + ux * (3 + o), py - ny * (W2 + 5) + uy * (3 + o)); ctx.lineTo(px - nx * W2 + ux * 6, py - ny * W2 + uy * 6); ctx.fill(); } }
      }
      if (d.twin) drawTwin(ctx, f);
      if (d.shield) {} // khiên vẽ riêng
      tipOut[0] = ex; tipOut[1] = ey; tipOut[2] = bx + ux * L * 0.35; tipOut[3] = by + uy * L * 0.35; break;
    }
    case 'pole': {
      const back = d.both ? L * 0.45 : L * 0.25, ex = hx + ux * (L - back), ey = hy + uy * (L - back), sx = hx - ux * back, sy = hy - uy * back;
      ctx.strokeStyle = OUT; ctx.lineWidth = (d.w || 4) + 3; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = d.w || 4; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = Math.max(0.8, (d.w || 4) * 0.3); ctx.beginPath(); ctx.moveTo(sx - nx * (d.w || 4) * 0.22, sy - ny * (d.w || 4) * 0.22); ctx.lineTo(ex - nx * (d.w || 4) * 0.22, ey - ny * (d.w || 4) * 0.22); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,245,225,0.22)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(sx + nx * (d.w || 4) * 0.25, sy + ny * (d.w || 4) * 0.25); ctx.lineTo(ex + nx * (d.w || 4) * 0.25, ey + ny * (d.w || 4) * 0.25); ctx.stroke();
      ctx.lineCap = 'butt'; ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = (d.w || 4) + 1.4; ctx.beginPath(); for (const o of [-14, 10]) { ctx.moveTo(hx + ux * o, hy + uy * o); ctx.lineTo(hx + ux * (o + 4), hy + uy * (o + 4)); } ctx.stroke(); ctx.lineCap = 'round';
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
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(2, 6, 3.4, 0, Math.PI); ctx.stroke(); // vòng cò
  ctx.strokeStyle = 'rgba(255,250,235,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-6, -4.6); ctx.lineTo(L * 0.62 - 2, -4.6); ctx.stroke(); // phản quang thân súng
  ctx.fillStyle = '#121018'; ctx.fillRect(L * 1.01 - 1, d.wide ? -5 : -3, 2, d.wide ? 5 : 3); // miệng nòng
  ctx.restore();
}

// ---------- quần áo, đầu ----------
function drawHair(ctx, look, hx, hy, face, t, flat) {
  const c = look.hairC || '#2a2030', st = look.hair;
  if (st === 'shaved') { if (flat) return; ctx.fillStyle = rgba(c.length === 4 ? '#ffffff' : c, 0.34); ctx.beginPath(); ctx.moveTo(hx + 9.6, hy - 8); ctx.quadraticCurveTo(hx + 4, hy - 15.6, hx - 4, hy - 14.8); ctx.quadraticCurveTo(hx - 13.6, hy - 12, hx - 12.8, hy + 2); ctx.lineTo(hx - 8.6, hy + 2.6); ctx.lineTo(hx - 6.6, hy - 3.2); ctx.lineTo(hx + 0.4, hy - 5.6); ctx.lineTo(hx + 1, hy - 0.6); ctx.lineTo(hx + 2.6, hy - 6.6); ctx.closePath(); ctx.fill(); return; }
  if (flat) ctx.fillStyle = c; else { const g = ctx.createLinearGradient(hx + 6, hy - 26, hx - 10, hy + 8); g.addColorStop(0, shade(c, 0.2)); g.addColorStop(0.45, c); g.addColorStop(1, shade(c, -0.42)); ctx.fillStyle = g; } ctx.strokeStyle = OL; ctx.lineWidth = 1.6;
  ctx.beginPath();
  const crop = () => { ctx.moveTo(hx + 10.4, hy - 6.4); ctx.quadraticCurveTo(hx + 9.4, hy - 14.6, hx + 0.4, hy - 15.6); ctx.quadraticCurveTo(hx - 12.6, hy - 15.4, hx - 13.6, hy - 3.6); ctx.lineTo(hx - 12.8, hy + 3.6); ctx.lineTo(hx - 10.2, hy + 4.6); ctx.lineTo(hx - 9, hy - 0.8); ctx.lineTo(hx - 6.6, hy - 3.6); ctx.lineTo(hx - 0.6, hy - 5.4); ctx.lineTo(hx + 0.6, hy + 0.6); ctx.lineTo(hx + 2.2, hy - 6); ctx.lineTo(hx + 5.6, hy - 7.6); ctx.lineTo(hx + 7.4, hy - 6.4); ctx.closePath(); };
  switch (st) {
    case 'spiky': ctx.moveTo(hx + 10, hy - 4); ctx.lineTo(hx + 16, hy - 12); ctx.lineTo(hx + 7, hy - 13); ctx.lineTo(hx + 8, hy - 24); ctx.lineTo(hx - 1, hy - 15); ctx.lineTo(hx - 6, hy - 27); ctx.lineTo(hx - 9, hy - 14); ctx.lineTo(hx - 21, hy - 19); ctx.lineTo(hx - 14, hy - 7); ctx.lineTo(hx - 24, hy - 2); ctx.lineTo(hx - 12, hy + 2); ctx.lineTo(hx - 16, hy + 10); ctx.lineTo(hx - 6, hy + 4); ctx.lineTo(hx - 2, hy - 6); break;
    case 'short': crop(); break;
    case 'topknot': crop(); ctx.moveTo(hx - 0.4, hy - 18.6); ctx.ellipse(hx - 4.6, hy - 18.4, 4.4, 3.4, -0.35, 0, Math.PI * 2); break;
    case 'braid': { crop(); const sw = Math.sin(t * 5.5) * 2.4; for (let i = 0; i < 5; i++) { const bx = hx - 13 - i * 1.6 + sw * i * 0.3, by = hy + 1 + i * 4.6; ctx.moveTo(bx + 2.8, by); ctx.ellipse(bx, by, 2.8 - i * 0.25, 3, 0.3, 0, Math.PI * 2); } break; }
    case 'wild': { const sw = Math.sin(t * 5) * 1.6; ctx.moveTo(hx + 11, hy - 5); ctx.lineTo(hx + 13, hy - 12); ctx.lineTo(hx + 6, hy - 12.5); ctx.lineTo(hx + 6.4, hy - 19); ctx.lineTo(hx - 1, hy - 15.4); ctx.lineTo(hx - 4, hy - 21); ctx.lineTo(hx - 8, hy - 15); ctx.lineTo(hx - 16, hy - 17); ctx.lineTo(hx - 14, hy - 10); ctx.lineTo(hx - 22, hy - 6); ctx.lineTo(hx - 16, hy - 2); ctx.lineTo(hx - 21, hy + 6 + sw); ctx.lineTo(hx - 14, hy + 5); ctx.lineTo(hx - 17, hy + 15 + sw); ctx.lineTo(hx - 10, hy + 8); ctx.lineTo(hx - 9, hy + 15 + sw); ctx.lineTo(hx - 6, hy + 4); ctx.lineTo(hx - 6, hy - 3); ctx.lineTo(hx + 1, hy - 6); break; }
    case 'tied': { ctx.arc(hx - 1, hy - 2, 13.5, Math.PI * 0.9, Math.PI * 2.02); ctx.lineTo(hx + 6, hy - 6); ctx.lineTo(hx - 12, hy + 6); ctx.closePath(); ctx.fill(); ctx.stroke(); const sw = Math.sin(t * 6) * 4; ctx.beginPath(); ctx.moveTo(hx - 12, hy - 6); ctx.quadraticCurveTo(hx - 28, hy - 6 + sw, hx - 30, hy + 12 + sw); ctx.quadraticCurveTo(hx - 22, hy + 2, hx - 12, hy - 1); break; }
    case 'long': ctx.arc(hx - 1, hy - 2, 13.5, Math.PI * 0.9, Math.PI * 2.02); ctx.lineTo(hx + 6, hy - 6); ctx.lineTo(hx - 2, hy - 3); ctx.lineTo(hx - 6, hy + 26 + Math.sin(t * 5) * 2); ctx.lineTo(hx - 16, hy + 22); ctx.lineTo(hx - 14, hy + 4); break;
    case 'mohawk': ctx.moveTo(hx + 6, hy - 10); ctx.lineTo(hx + 4, hy - 24); ctx.lineTo(hx - 3, hy - 17); ctx.lineTo(hx - 8, hy - 26); ctx.lineTo(hx - 11, hy - 16); ctx.lineTo(hx - 19, hy - 20); ctx.lineTo(hx - 14, hy - 6); ctx.lineTo(hx - 4, hy - 11); break;
    case 'swept': ctx.moveTo(hx + 12, hy - 2); ctx.quadraticCurveTo(hx + 14, hy - 18, hx - 2, hy - 16); ctx.lineTo(hx - 24, hy - 10); ctx.lineTo(hx - 14, hy - 4); ctx.lineTo(hx - 22, hy + 4); ctx.lineTo(hx - 12, hy + 6); ctx.lineTo(hx - 6, hy - 4); ctx.lineTo(hx + 4, hy - 8); break;
  }
  ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat || !HI) return;
  // sợi tóc + ánh tóc
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(hx - 12, hy - 4); ctx.quadraticCurveTo(hx - 6, hy - 12, hx + 2, hy - 13); ctx.moveTo(hx - 8, hy + 1); ctx.quadraticCurveTo(hx - 4, hy - 7, hx + 6, hy - 9); ctx.moveTo(hx - 11, hy + 2); ctx.quadraticCurveTo(hx - 9, hy - 8, hx - 2, hy - 12); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,248,235,0.13)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx - 7, hy - 12.6); ctx.quadraticCurveTo(hx - 1, hy - 15.2, hx + 5, hy - 13.2); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
  if (st === 'topknot') { ctx.strokeStyle = '#7a1e22'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx - 2.6, hy - 15.4); ctx.lineTo(hx - 1.2, hy - 17.8); ctx.stroke(); }
}
const STEEL = '#5f636d';
function drawHeadgear(ctx, lk, hx, hy, t, vx, flat) {
  if (!lk) return; const c = lk.c; ctx.strokeStyle = OL; ctx.lineWidth = 1.8;
  switch (lk.t) {
    case 'band': { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx + 12, hy - 7); ctx.lineTo(hx + 12, hy - 2.6); ctx.lineTo(hx - 13, hy - 1); ctx.lineTo(hx - 13, hy - 7); ctx.closePath(); ctx.fill(); ctx.stroke(); const sw = Math.sin(t * 9) * 4 - Math.min(10, Math.abs(vx) * 0.02);
      ctx.beginPath(); ctx.moveTo(hx - 13, hy - 5); ctx.quadraticCurveTo(hx - 24, hy - 6 + sw, hx - 32, hy - 2 + sw * 1.5); ctx.lineTo(hx - 30, hy + 2 + sw); ctx.quadraticCurveTo(hx - 22, hy - 1, hx - 13, hy - 2); ctx.fill(); ctx.stroke();
      if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx + 11, hy - 4.6); ctx.lineTo(hx - 12, hy - 3.6); ctx.stroke(); ctx.fillStyle = '#b8bcc8'; ctx.fillRect(hx + 2, hy - 6.5, 7, 4); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(hx + 4, hy - 5.4, 3, 1.6); } break; }
    case 'conical': ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx - 30, hy - 6); ctx.lineTo(hx + 1, hy - 25); ctx.lineTo(hx + 30, hy - 6); ctx.quadraticCurveTo(hx, hy - 2, hx - 30, hy - 6); ctx.fill(); ctx.stroke(); if (flat) break;
      ctx.strokeStyle = 'rgba(40,24,8,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = -3; i <= 3; i++) { ctx.moveTo(hx + 1, hy - 24); ctx.lineTo(hx + i * 9, hy - 4.6); } ctx.moveTo(hx - 18, hy - 12.6); ctx.lineTo(hx + 19, hy - 12.6); ctx.moveTo(hx - 9, hy - 18.6); ctx.lineTo(hx + 10, hy - 18.6); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.moveTo(hx - 30, hy - 6); ctx.quadraticCurveTo(hx, hy - 2, hx + 30, hy - 6); ctx.quadraticCurveTo(hx, hy - 6, hx - 30, hy - 6); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,24,0.7)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(hx - 6, hy - 4); ctx.quadraticCurveTo(hx - 1, hy + 10, hx + 5, hy + 12.4); ctx.stroke(); break;
    case 'mask': ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx + 13.4, hy + 0.6); ctx.lineTo(hx + 13, hy + 9); ctx.quadraticCurveTo(hx, hy + 16, hx - 11, hy + 6); ctx.lineTo(hx - 12, hy - 1); ctx.lineTo(hx + 4, hy + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!flat) { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx + 12, hy + 2); ctx.quadraticCurveTo(hx + 6, hy + 4, hx - 2, hy + 3); ctx.moveTo(hx + 11, hy + 7); ctx.quadraticCurveTo(hx + 4, hy + 9, hx - 4, hy + 7); ctx.stroke(); } break;
    case 'hood': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(hx - 1, hy - 1, 17, Math.PI * 0.75, Math.PI * 2.1); ctx.lineTo(hx + 10, hy - 4); ctx.arc(hx, hy, 11, -0.2, Math.PI * 0.9, true); ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat) break;
      ctx.fillStyle = shade(c, 0.12); for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(hx - 16 + i * 6.4, hy - 13 - Math.sin(i * 1.3) * 4, 3.4, 0, 7); ctx.fill(); } ctx.strokeStyle = 'rgba(60,50,40,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI * (0.85 + i * 0.2); ctx.moveTo(hx - 1 + Math.cos(a) * 12, hy - 1 + Math.sin(a) * 12); ctx.lineTo(hx - 1 + Math.cos(a + 0.08) * 16, hy - 1 + Math.sin(a + 0.08) * 16); } ctx.stroke(); break;
    case 'horns': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(hx, hy - 2, 14.5, Math.PI, Math.PI * 2); ctx.lineTo(hx + 14, hy + 1); ctx.lineTo(hx - 14, hy + 1); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = flat ? c : '#d8ccb4'; for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(hx + s * 8, hy - 12); ctx.quadraticCurveTo(hx + s * 22, hy - 16, hx + s * 20, hy - 32); ctx.quadraticCurveTo(hx + s * 14, hy - 20, hx + s * 2, hy - 15); ctx.fill(); ctx.stroke(); }
      if (!flat) { ctx.strokeStyle = 'rgba(90,70,40,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (const s of [1, -1]) for (let i = 1; i < 4; i++) { const u = i / 4; ctx.moveTo(hx + s * (8 + 12 * u), hy - 12 - 8 * u); ctx.lineTo(hx + s * (4 + 12 * u), hy - 15 - 8 * u); } ctx.stroke(); helmShine(ctx, hx, hy, 14); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(hx - 14, hy - 2.4, 28, 3); } break;
    case 'crown': ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx - 12, hy - 8); ctx.lineTo(hx - 13, hy - 22); ctx.lineTo(hx - 6, hy - 14); ctx.lineTo(hx, hy - 26); ctx.lineTo(hx + 6, hy - 14); ctx.lineTo(hx + 13, hy - 22); ctx.lineTo(hx + 12, hy - 8); ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat) break; ctx.fillStyle = '#5ad8ff'; ctx.beginPath(); ctx.arc(hx, hy - 12, 2.6, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(80,50,0,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx - 12, hy - 10); ctx.lineTo(hx + 12, hy - 10); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,250,210,0.5)'; ctx.beginPath(); ctx.moveTo(hx - 11, hy - 19); ctx.lineTo(hx - 10, hy - 10); ctx.moveTo(hx + 1, hy - 23); ctx.lineTo(hx + 1, hy - 15); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; break;
    case 'kabuto': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(hx, hy - 1, 15, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(hx + 18, hy + 2); ctx.lineTo(hx - 20, hy + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 1; i < 5; i++) { const a = Math.PI * (1.02 + i * 0.19); ctx.moveTo(hx + Math.cos(a) * 15, hy - 1 + Math.sin(a) * 15); ctx.lineTo(hx + Math.cos(a) * 6, hy - 1 + Math.sin(a) * 6); } ctx.moveTo(hx - 19, hy + 3); ctx.lineTo(hx + 17, hy); ctx.stroke(); helmShine(ctx, hx, hy + 1, 15); }
      ctx.fillStyle = flat ? c : '#d8b45a'; ctx.beginPath(); ctx.moveTo(hx + 2, hy - 14); ctx.quadraticCurveTo(hx + 16, hy - 26, hx + 22, hy - 36); ctx.quadraticCurveTo(hx + 12, hy - 22, hx - 4, hy - 13); ctx.fill(); ctx.stroke(); break;
    case 'halo': ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(c, 0.5); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(hx - 2, hy - 24 + Math.sin(t * 3) * 1.5, 14, 4, -0.1, 0, 7); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; break;
    case 'cowl': { // mũ trùm vải: phủ đầu, rủ xuống gáy, bóng tối che mắt
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx + 10.6, hy - 8.6); ctx.quadraticCurveTo(hx + 4, hy - 19.6, hx - 7, hy - 17.4); ctx.quadraticCurveTo(hx - 19.6, hy - 12, hx - 18, hy + 5); ctx.quadraticCurveTo(hx - 16, hy + 16, hx - 5, hy + 18.6); ctx.lineTo(hx + 3, hy + 15.6); ctx.quadraticCurveTo(hx - 2.6, hy + 6, hx - 0.6, hy - 4); ctx.quadraticCurveTo(hx + 3, hy - 9.6, hx + 10.6, hy - 8.6); ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat) break;
      ctx.fillStyle = 'rgba(8,4,14,0.42)'; ctx.beginPath(); ctx.moveTo(hx - 0.6, hy - 4); ctx.quadraticCurveTo(hx + 3, hy - 9.6, hx + 10.6, hy - 8.6); ctx.lineTo(hx + 13.4, hy - 4.4); ctx.lineTo(hx + 13.6, hy - 1); ctx.quadraticCurveTo(hx + 6, hy - 3.6, hx - 0.6, hy + 1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx - 4, hy - 14); ctx.quadraticCurveTo(hx - 12, hy - 4, hx - 10, hy + 12); ctx.moveTo(hx - 1, hy + 2); ctx.quadraticCurveTo(hx - 6, hy + 8, hx - 3, hy + 16); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,245,230,0.14)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx + 9.6, hy - 9.6); ctx.quadraticCurveTo(hx + 3, hy - 18, hx - 8, hy - 16.2); ctx.stroke(); break; }
    case 'helm': { // mũ sắt hở mặt: chóp, vành, thanh che mũi, tấm che má, lưới gáy
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx - 15, hy + 1); ctx.arc(hx - 0.6, hy - 2.6, 14.6, Math.PI * 0.98, Math.PI * 2.0); ctx.lineTo(hx + 14.6, hy - 3.4); ctx.lineTo(hx + 12.6, hy - 2.4); ctx.lineTo(hx + 12.6, hy + 5); ctx.lineTo(hx + 10.4, hy + 5.4); ctx.lineTo(hx + 10, hy - 2.6); ctx.lineTo(hx + 3.4, hy - 2.8); ctx.lineTo(hx + 3, hy + 10); ctx.lineTo(hx - 3, hy + 12); ctx.lineTo(hx - 6, hy + 4); ctx.lineTo(hx - 15.6, hy + 9); ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat) break;
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx - 15, hy - 2); ctx.lineTo(hx + 14, hy - 5); ctx.moveTo(hx - 1, hy - 17); ctx.quadraticCurveTo(hx + 2, hy - 10, hx + 1, hy - 3); ctx.stroke();
      helmShine(ctx, hx, hy - 1, 14.6); ctx.fillStyle = 'rgba(255,250,235,0.55)'; ctx.beginPath(); for (const x of [-11, -6, -1, 4, 9]) { ctx.moveTo(hx + x + 0.7, hy - 3.6 - x * 0.1); ctx.arc(hx + x, hy - 3.6 - x * 0.1, 0.7, 0, 7); } ctx.fill(); break; }
    case 'oni': { // mặt nạ quỷ nửa dưới (menpo) sơn mài đỏ
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(hx + 1, hy + 0.6); ctx.lineTo(hx + 10, hy + 0.4); ctx.lineTo(hx + 14.8, hy + 2); ctx.lineTo(hx + 13.2, hy + 6.4); ctx.lineTo(hx + 12.6, hy + 12); ctx.quadraticCurveTo(hx + 9, hy + 16.6, hx + 3.4, hy + 15.6); ctx.lineTo(hx - 2.6, hy + 11); ctx.lineTo(hx - 3.4, hy + 3.6); ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat) break;
      ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); for (let i = 0; i < 4; i++) { const x = hx + 7 + i * 1.6; ctx.moveTo(x, hy + 8.4); ctx.lineTo(x + 0.8, hy + 10.4); ctx.lineTo(x + 1.6, hy + 8.4); } ctx.fill(); ctx.strokeStyle = '#140a0a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx + 6.4, hy + 8.4); ctx.lineTo(hx + 13, hy + 8.2); ctx.stroke();
      ctx.strokeStyle = '#1a1010'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(hx + 12, hy + 5.6); ctx.quadraticCurveTo(hx + 8, hy + 5, hx + 4.6, hy + 8.4); ctx.quadraticCurveTo(hx + 3, hy + 10, hx + 1.6, hy + 9.6); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,220,200,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx + 13.8, hy + 2.6); ctx.lineTo(hx + 12.4, hy + 6); ctx.moveTo(hx + 11.6, hy + 12.4); ctx.quadraticCurveTo(hx + 9, hy + 15, hx + 5, hy + 14.8); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; break; }
    case 'wrap': { // khăn quấn đầu, đuôi khăn bay sau gáy
      const sw = Math.sin(t * 7) * 3 - Math.min(8, Math.abs(vx) * 0.016); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(hx - 1, hy - 2.4, 14, Math.PI * 0.94, Math.PI * 2.0); ctx.lineTo(hx + 12.4, hy - 5.6); ctx.quadraticCurveTo(hx, hy - 4.4, hx - 14.6, hy + 1); ctx.closePath(); ctx.moveTo(hx - 12, hy - 4); ctx.quadraticCurveTo(hx - 20, hy + 2 + sw, hx - 22, hy + 12 + sw); ctx.lineTo(hx - 17, hy + 10 + sw * 0.6); ctx.quadraticCurveTo(hx - 15, hy + 2, hx - 12, hy + 1); ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat) break;
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx + 10, hy - 11); ctx.quadraticCurveTo(hx - 2, hy - 8, hx - 12, hy - 1); ctx.moveTo(hx + 5, hy - 15); ctx.quadraticCurveTo(hx - 4, hy - 11, hx - 13, hy - 7); ctx.moveTo(hx - 4, hy - 16); ctx.quadraticCurveTo(hx - 10, hy - 12, hx - 14, hy - 10); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,245,225,0.16)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx + 9, hy - 12.6); ctx.quadraticCurveTo(hx, hy - 17.6, hx - 9, hy - 14); ctx.stroke(); break; }
  }
}
function helmShine(ctx, hx, hy, r) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,250,235,0.32)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx - 0.6, hy - 2.6, r - 3, Math.PI * 1.45, Math.PI * 1.85); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
// mặt: hốc mắt, mày rậm, sống mũi, gò má, nếp mũi-má (trưởng thành, không mắt to kiểu hoạt hình)
function drawFace(ctx, f, look, e, hx, hy, skin, maskLow) {
  const hurt = f.st === 'hit' || f.dead || f.st === 'down', hc = look.hairC || '#2a2030';
  if (HI) { ctx.fillStyle = 'rgba(70,28,24,0.2)'; ctx.beginPath(); ctx.ellipse(hx + 7.4, hy - 2.4, 4.6, 2.8, -0.12, 0, 7); ctx.fill(); } // hốc mắt
  if (hurt) { ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx + 4, hy - 2.4); ctx.quadraticCurveTo(hx + 7, hy - 0.4, hx + 10, hy - 2); ctx.stroke(); }
  else { const gold = f.fx && f.fx.gold, rg = f.fx && f.fx.rage > 0, glow = rg || (e.boss && !gold);
    ctx.fillStyle = '#e6dcd0'; ctx.beginPath(); ctx.moveTo(hx + 4.4, hy - 1.6); ctx.quadraticCurveTo(hx + 7.4, hy - 3.4, hx + 10.2, hy - 2); ctx.quadraticCurveTo(hx + 7.4, hy + 0.2, hx + 4.4, hy - 1.6); ctx.fill();
    ctx.fillStyle = rg ? '#ff3a2a' : gold ? '#28c8a8' : e.boss ? '#e8a23a' : look.eye || '#2a1e1a'; ctx.beginPath(); ctx.arc(hx + 7.8, hy - 1.7, 1.35, 0, 7); ctx.fill();
    if (glow) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rg ? 'rgba(255,60,40,0.55)' : 'rgba(255,170,60,0.4)'; ctx.beginPath(); ctx.ellipse(hx + 8.6, hy - 1.8, rg ? 6 : 4, rg ? 2.4 : 1.8, -0.1, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.strokeStyle = OUT; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(hx + 3.8, hy - 1.6); ctx.quadraticCurveTo(hx + 7.4, hy - 4, hx + 10.8, hy - 2.4); ctx.stroke(); // mi trên
    if (HI) { ctx.strokeStyle = 'rgba(70,30,26,0.4)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx + 5, hy - 0.2); ctx.quadraticCurveTo(hx + 7.6, hy + 0.8, hx + 10, hy - 0.8); ctx.stroke(); } }
  // mày rậm, xếch xuống phía mũi (ánh mắt quyết liệt)
  ctx.fillStyle = shade(hc.length === 4 ? '#3a3030' : hc, -0.35); ctx.beginPath(); ctx.moveTo(hx + 2.4, hy - 6.8); ctx.quadraticCurveTo(hx + 7, hy - 8.2, hx + 11.8, hy - 4.6); ctx.lineTo(hx + 11.2, hy - 3.6); ctx.quadraticCurveTo(hx + 7, hy - 6.2, hx + 2.6, hy - 5.2); ctx.closePath(); ctx.fill();
  // sống mũi, cánh mũi, bóng dưới mũi
  ctx.strokeStyle = shade(skin, -0.4); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx + 11.6, hy - 1); ctx.lineTo(hx + 13.4, hy + 2.6); ctx.lineTo(hx + 11.4, hy + 3.2); ctx.stroke();
  if (HI) { ctx.fillStyle = 'rgba(70,28,24,0.22)'; ctx.beginPath(); ctx.moveTo(hx + 9.8, hy + 3); ctx.quadraticCurveTo(hx + 11.4, hy + 4.6, hx + 13, hy + 3.2); ctx.lineTo(hx + 11.4, hy + 3.4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,28,24,0.14)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx + 9.8, hy + 3.4); ctx.quadraticCurveTo(hx + 8.8, hy + 5.2, hx + 9, hy + 6.8); ctx.stroke(); // nếp mũi-má
  ctx.fillStyle = 'rgba(70,28,24,0.1)'; ctx.beginPath(); ctx.moveTo(hx + 1.6, hy + 3.6); ctx.quadraticCurveTo(hx + 5.4, hy + 6.6, hx + 8.4, hy + 4.4); ctx.quadraticCurveTo(hx + 5, hy + 4.8, hx + 1.6, hy + 3.6); ctx.fill(); } // bóng dưới gò má
  if (!maskLow) { ctx.strokeStyle = shade(skin, -0.48); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(hx + 7.6, hy + 7.4); ctx.quadraticCurveTo(hx + 9.2, hy + 7.1, hx + 10.8, hy + 7.4); ctx.stroke();
    if (HI) { ctx.strokeStyle = 'rgba(70,28,24,0.2)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(hx + 8.4, hy + 9.2); ctx.lineTo(hx + 10.2, hy + 9.1); ctx.stroke(); } }
  if (e.paint) { ctx.fillStyle = rgba(e.paint, 0.6); ctx.beginPath(); ctx.moveTo(hx + 2, hy - 4.4); ctx.lineTo(hx + 13, hy - 4); ctx.lineTo(hx + 12.6, hy + 0.8); ctx.lineTo(hx + 2, hy + 1.4); ctx.closePath(); ctx.fill(); }
  if (e.scar) { ctx.strokeStyle = 'rgba(120,50,50,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx + 5.4, hy - 9.4); ctx.lineTo(hx + 9.8, hy + 3.6); ctx.stroke(); ctx.strokeStyle = 'rgba(255,225,205,0.45)'; ctx.lineWidth = 0.6; ctx.stroke(); ctx.strokeStyle = 'rgba(120,50,50,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i < 3; i++) { const x = hx + 6.4 + i * 1.3, y = hy - 6.4 + i * 3.8; ctx.moveTo(x - 1.3, y + 0.5); ctx.lineTo(x + 1.3, y - 0.5); } ctx.stroke(); }
  if (e.beard && !maskLow) drawBeard(ctx, e.beard, hc, hx, hy, f);
}
function drawBeard(ctx, b, c, hx, hy, f) {
  if (b === 'stubble') { ctx.fillStyle = rgba(c.length === 4 ? '#ffffff' : c, 0.3); ctx.beginPath(); ctx.moveTo(hx - 2.6, hy + 3); ctx.quadraticCurveTo(hx - 1.6, hy + 11, hx + 4.6, hy + 13.4); ctx.quadraticCurveTo(hx + 9.6, hy + 14, hx + 11.2, hy + 9.6); ctx.lineTo(hx + 11.6, hy + 5); ctx.lineTo(hx + 7.2, hy + 5.4); ctx.lineTo(hx + 6.6, hy + 8.6); ctx.quadraticCurveTo(hx + 3, hy + 8, hx + 1.4, hy + 3.6); ctx.closePath(); ctx.fill(); return; }
  const g = shade(c, -0.08); ctx.fillStyle = g; ctx.strokeStyle = OL; ctx.lineWidth = 1.2; ctx.beginPath();
  if (b === 'full') { const sw = Math.sin((f.vx || 0) * 0.01) * 1.5; ctx.moveTo(hx - 2.8, hy + 1.6); ctx.quadraticCurveTo(hx - 2.4, hy + 12, hx + 3 + sw, hy + 19); ctx.quadraticCurveTo(hx + 7 + sw, hy + 19.4, hx + 9.6, hy + 15); ctx.quadraticCurveTo(hx + 12, hy + 11, hx + 12.2, hy + 5); ctx.lineTo(hx + 7.2, hy + 5.2); ctx.quadraticCurveTo(hx + 6.4, hy + 8.4, hx + 8.6, hy + 9); ctx.lineTo(hx + 10, hy + 8.8); ctx.lineTo(hx + 7.2, hy + 10.4); ctx.quadraticCurveTo(hx + 3, hy + 9, hx + 1.2, hy + 2.6); ctx.closePath(); }
  else if (b === 'goatee') { ctx.moveTo(hx + 6, hy + 8.8); ctx.quadraticCurveTo(hx + 6.6, hy + 15, hx + 9.4, hy + 15.6); ctx.quadraticCurveTo(hx + 11.4, hy + 13, hx + 11, hy + 9); ctx.closePath(); ctx.moveTo(hx + 7, hy + 6.8); ctx.quadraticCurveTo(hx + 9.6, hy + 4.6, hx + 12, hy + 5.8); ctx.lineTo(hx + 11.8, hy + 6.8); ctx.quadraticCurveTo(hx + 9.6, hy + 6.2, hx + 7, hy + 7.8); ctx.closePath(); }
  else if (b === 'mustache') { const sw = Math.sin(performance.now() * 0.004) * 0.8; ctx.moveTo(hx + 12.4, hy + 5.4); ctx.quadraticCurveTo(hx + 9, hy + 4.4, hx + 7, hy + 7); ctx.quadraticCurveTo(hx + 5.6, hy + 12, hx + 5 + sw, hy + 17); ctx.lineTo(hx + 6.2 + sw, hy + 17); ctx.quadraticCurveTo(hx + 7.2, hy + 11, hx + 8.6, hy + 7.8); ctx.quadraticCurveTo(hx + 10.4, hy + 6.6, hx + 12.4, hy + 6.8); ctx.closePath(); }
  ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.7; ctx.beginPath();
  if (b === 'full') { for (let i = 0; i < 4; i++) { ctx.moveTo(hx + i * 2.4, hy + 8 + i * 0.6); ctx.quadraticCurveTo(hx + 1 + i * 2.4, hy + 13, hx + 2.6 + i * 2, hy + 17 - i * 0.6); } } ctx.stroke();
}

const JZ = [0, 0, 0, 9, 10, -9, -10, 6, 7, -6, -7, 9, -9];
const AW = [10.4, 10.8, 7.4, 9.6, 6.2, 10.4, 12, 7.2, 8.6, 6.2], LGW = [14.4, 14.2, 9.8, 14.2, 7.6, 14.4, 16.8, 11, 10.4, 8];
const AWs = new Float64Array(10), LGWs = new Float64Array(10);
// hoạ tiết giáp lưới (tạo một lần, phóng nhỏ để nét mịn)
let mailPat = null;
function mailPattern(ctx) {
  if (mailPat !== null) return mailPat; mailPat = 0;
  try { const c = document.createElement('canvas'); c.width = 24; c.height = 20; const g = c.getContext('2d'); g.lineWidth = 3.2;
    const P = [[0, 0], [24, 0], [12, 10], [0, 20], [24, 20]]; g.strokeStyle = 'rgba(12,10,18,0.55)'; for (const [x, y] of P) { g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke(); }
    g.strokeStyle = 'rgba(255,250,232,0.3)'; g.lineWidth = 2.2; for (const [x, y] of P) { g.beginPath(); g.arc(x, y - 1.5, 6.2, Math.PI * 1.1, Math.PI * 1.75); g.stroke(); }
    const p = ctx.createPattern(c, 'repeat'); if (p && p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix([0.25, 0, 0, 0.25, 0, 0])); mailPat = p || 0; } catch (err) { mailPat = 0; }
  return mailPat;
}
// giáp vai nhiều lớp: x dọc cánh tay trên (xuống khuỷu), y ngang
function pauldron(ctx, x, y, ax, ay, kind, c, O, flat, sz, trim) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(ay, ax)); ctx.scale(sz, sz); ctx.lineJoin = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 1.6;
  if (kind === 'fur') { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 8.6 : 10.6; i ? ctx.lineTo(-1 + Math.cos(a) * r, Math.sin(a) * r * 1.05) : ctx.moveTo(-1 + r, 0); } ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(60,50,40,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3; ctx.moveTo(-1 + Math.cos(a) * 3, Math.sin(a) * 3); ctx.lineTo(-1 + Math.cos(a) * 8.6, Math.sin(a) * 8.6); } ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(1.6, 2, 6, 6.6, 0, 0, 7); ctx.fill(); }
    ctx.restore(); return; }
  const n = kind === 'metal' ? (HI ? 3 : 2) : kind === 'bamboo' ? 2 : 1;
  for (let i = n - 1; i >= 1; i--) { const xi = 2 + i * 4.4, w = 9.8 - i * 0.9; ctx.fillStyle = i % 2 ? shade(c, -0.12) : c; ctx.beginPath(); ctx.moveTo(xi - 4.6, -w); ctx.lineTo(xi, -w); ctx.quadraticCurveTo(xi + 4.6, 0, xi, w); ctx.lineTo(xi - 4.6, w); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flat && HI) { ctx.strokeStyle = kind === 'metal' ? 'rgba(255,248,230,0.4)' : 'rgba(255,240,200,0.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xi - 0.6, -w + 1.4); ctx.quadraticCurveTo(xi + 3.2, 0, xi - 0.6, w - 1.4); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 1.6; } }
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-6.4, -8.6); ctx.quadraticCurveTo(-12.6, 0, -6.4, 8.6); ctx.lineTo(2, 10); ctx.quadraticCurveTo(7, 0, 2, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!flat) {
    if (kind === 'metal') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,250,235,0.3)'; ctx.beginPath(); ctx.ellipse(-4.4, -2.6, 3.8, 1.8, 0.5, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,248,230,0.38)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(1.4, -8.4); ctx.quadraticCurveTo(5.4, 0, 1.4, 8.4); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(-1, 4.6, 4.6, 3, 0, 0, 7); ctx.fill(); }
    else if (kind === 'leather') { ctx.strokeStyle = 'rgba(230,200,160,0.35)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-5.4, -7); ctx.quadraticCurveTo(-10.4, 0, -5.4, 7); ctx.moveTo(0.6, -8); ctx.quadraticCurveTo(4.6, 0, 0.6, 8); ctx.stroke(); ctx.fillStyle = 'rgba(220,210,190,0.75)'; ctx.beginPath(); ctx.arc(-3, -5, 0.9, 0, 7); ctx.arc(-3, 5, 0.9, 0, 7); ctx.fill(); }
    else if (kind === 'bamboo') { ctx.strokeStyle = 'rgba(30,40,10,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let k = -6; k <= 6; k += 3) { ctx.moveTo(-8, k); ctx.lineTo(3, k * 1.1); } ctx.stroke(); }
    if (trim) { ctx.strokeStyle = trim; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-6.4, -8.6); ctx.quadraticCurveTo(-12.6, 0, -6.4, 8.6); ctx.stroke(); } }
  ctx.restore();
}
// chớp trúng đòn: màu bị làm nhạt + sáng lên về phía trắng ngà (mức k đã lượng tử hoá → bộ nhớ đệm nhỏ), giữ nguyên alpha
const flC = new Map();
function hitTint(c, k) { if (typeof c !== 'string') return c; const key = c + k; let v = flC.get(key); if (v) return v; if (flC.size > 4000) flC.clear();
  let A, al = ''; if (c[0] === '#') A = hx2(c); else { const m = c.match(/[\d.]+/g); if (!m || m.length < 3) return c; A = [+m[0], +m[1], +m[2]]; if (m.length > 3) al = ',' + m[3]; }
  const l = A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15, W = [244, 236, 226];
  v = (al ? 'rgba(' : 'rgb(') + A.map((x, i) => { const d = x + (l - x) * k * 1.2; return Math.round(d + (W[i] - d) * k); }).join(',') + al + ')'; flC.set(key, v); return v; }
const flK = (o) => { const f = o && o.flash; return typeof f === 'number' && f > 0.02 ? Math.max(1, Math.round(f * 4)) * 0.09 : 0; };
// Vẽ nhân vật hình người. ctx đã dịch tới chân nhân vật, đã lật theo hướng nhìn.
export function drawHuman(ctx, f, v, time, opt) {
  const p = v.dp || v.p; let foot = solve(p);
  { const m = ctx.getTransform(); HI = Math.hypot(m.a, m.b) >= 2; }
  const rag = v.rag;
  if (rag) { // ngã vật lý: lấy khớp từ mô phỏng, trộn dần về tư thế khi đứng dậy
    const L = ragLocal(f, v, f.rx != null ? f.rx : f.x, f.ry != null ? f.ry : f.y), u = rag.blend > 0 ? ease(Math.min(1, rag.blend)) : 0;
    for (let i = 0; i < 26; i++) J[i] = L[i] + (J[i] - L[i]) * u;
  }
  // xoay quanh trục dọc khi quay người: x' = x·cosθ + z·sinθ (z = chiều sâu của từng khớp)
  const yw = !rag && v.yaw && !(opt && opt.sil) ? v.yaw : null; let hipF = J[0] + 3, hipB = J[0] - 3;
  if (yw) { const k = yw[0], zs = yw[1]; for (let i = 0; i < 13; i++) J[i * 2] = J[i * 2] * k + JZ[i] * zs; hipF = J[0] + 3 * k + 6 * zs; hipB = J[0] - 3 * k - 6 * zs; }
  const look = lookFor(f), skin = look.skin, gear = f.gear || [], e = extOf(f);
  let body = null, head = null, feet = null, charm = null; for (const id of gear) { const a = ARMOR[id]; if (!a) continue; if (a.slot === 'body') body = a.look; else if (a.slot === 'head') head = a.look; else if (a.slot === 'feet') feet = a.look; else charm = a; }
  // trang phục: giáp đang mặc, hoặc bộ đồ riêng của đấu sĩ máy
  const bt = body ? body.t : e.body || 'gi', acc = mute(look.outfit || f.col || '#8a6a5a'), metal = bt === 'plate' || bt === 'regalia';
  const top = body ? mute(body.c) : bt === 'plate' ? mix(STEEL, acc, 0.16) : bt === 'mail' ? '#6a6c72' : bt === 'leather' ? mix(acc, '#4a3426', 0.62) : bt === 'coat' ? mix(acc, '#1c1a22', 0.3) : bt === 'vest' ? mix(acc, '#7a8a52', 0.5) : bt === 'bare' ? skin : acc;
  if (!head && e.head) { const hc = e.head === 'helm' ? STEEL : e.head === 'oni' ? '#7a1e1e' : e.head === 'cowl' ? mix(acc, '#1a1820', 0.45) : e.head === 'wrap' ? mix(acc, '#c8b898', 0.55) : e.head === 'band' ? '#7a1e22' : e.head === 'mask' ? '#24222c' : e.head === 'conical' ? '#b8a070' : '#4a3a34'; head = HG[e.head] || (HG[e.head] = {}); head.t = e.head; head.c = hc; }
  const pants = metal ? mix(top, '#000000', 0.5) : mute(look.pants || '#2a2638');
  const white = opt && opt.flash === true, sil = opt && opt.sil, hk = flK(opt);
  const C = (c) => (white ? '#ffffff' : sil ? sil : hk ? hitTint(c, hk) : c), O = white ? '#ffffff' : sil ? sil : OL;
  RIMS = rgba((opt && opt.rim) || '#ffd9aa', 0.42); RIMG = rgba((opt && opt.rim) || '#ffd9aa', 0.14);
  const bk = e.build; for (let i = 0; i < 10; i++) { AWs[i] = AW[i] * bk; LGWs[i] = LGW[i] * (0.5 + bk * 0.5); }
  // vặn người khi ra đòn: vai/tay xoay theo hông (kiểu Shadow Fight), chân xoay ít hơn
  const tw = !rag && !yw && !(opt && opt.sil) && v.twist ? Math.sin(v.twist) : 0;
  if (tw) { for (let i = 3; i < 13; i++) J[i * 2] += JZ[i] * tw * (i >= 7 && i <= 10 ? 0.35 : 1.1); hipF += 4 * tw; hipB -= 4 * tw; }
  ctx.save();
  const rot = rag ? 0 : p[12]; const lift = !rag && (f.ground || f.dead) ? -foot : 0; ctx.translate(0, lift > 0 ? 0 : lift);
  if (rot) { const cy = J[1]; ctx.translate(0, cy + (f.st === 'down' || f.dead ? 62 : 0)); ctx.rotate(rot * R); ctx.translate(0, -cy); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const tc = (k) => C(shade(top, k)), flat = white || sil;
  // áo choàng / đuôi áo phía sau
  const capeT = body && (bt === 'cloak' || bt === 'regalia' || bt === 'coat') ? bt : !body && e.body && f.boss && bt !== 'bare' ? 'cape' : null;
  if (capeT) {
    const sw = Math.sin(time * 5 + v.seed) * 5 - Math.max(-14, Math.min(14, f.vx * f.face * 0.03)) * 1.5, len = capeT === 'coat' ? 46 : 70, cc = capeT === 'coat' ? shade(top, -0.2) : capeT === 'regalia' ? '#6a1622' : capeT === 'cape' ? mix(acc, '#100c14', 0.5) : shade(top, -0.15);
    const tx = J[0] - 26 + sw * 1.5, ty = J[1] + len - 30, mx = J[0] - 8 + sw, my = J[1] + len - 26;
    ctx.fillStyle = C(cc); ctx.strokeStyle = O; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(J[2] - 4, J[3] + 4); ctx.quadraticCurveTo(J[0] - 22 + sw, J[1] + 10, tx, ty); ctx.lineTo((tx + mx) / 2 + 1, (ty + my) / 2 + 3); ctx.lineTo(mx, my); ctx.lineTo(J[0] + 4, J[1] + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(J[2] - 6, J[3] + 12); ctx.quadraticCurveTo(J[0] - 14 + sw * 0.6, J[1] + 8, (tx + mx) / 2, (ty + my) / 2); ctx.moveTo(J[2] - 2, J[3] + 14); ctx.quadraticCurveTo(J[0] - 6 + sw * 0.4, J[1] + 10, mx + 2, my - 4); ctx.stroke();
      if (capeT === 'regalia') { ctx.strokeStyle = '#c8a24a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo((tx + mx) / 2 + 1, (ty + my) / 2 + 3); ctx.lineTo(mx, my); ctx.stroke(); } }
  }
  // tay sau, chân sau
  // cầm hai tay: vũ khí nặng, cán dài, súng lớn → tay sau nắm vào cán/thân súng (IK hai đoạn)
  const wAng = rag ? Math.atan2(J[8] - J[6], J[9] - J[7]) / R + 10 : yw ? Math.atan2(Math.sin(p[11] * R) * Math.max(0.25, yw[0]), Math.cos(p[11] * R)) / R : p[11];
  { const d = f.w.draw || {}, gun = f.w.kind === 'gun', two = !rag && !(opt && opt.noWeapon) && !d.twin && !d.shield && (gun ? d.t !== 'bow' && d.t !== 'xbow' : f.w.g === 'heavy' || d.t === 'pole' || d.t === 'bat' || styleOf(f) === 'katana' || styleOf(f) === 'great');
    if (two && f.st !== 'hit' && f.st !== 'down' && f.st !== 'dodge' && f.st !== 'cast' && f.st !== 'chan' && !(f.st === 'atk' && f.mv && f.mv.pose === 'kick')) {
      const ux = Math.sin(wAng * R), uy = Math.cos(wAng * R), off = gun ? (rifle(d) ? (d.len || 30) * 0.42 : (d.len || 30) >= 34 || d.wide || d.tube || d.barrels ? 15 : 3) : d.t === 'pole' ? -16 : styleOf(f) === 'great' ? -13 : d.t === 'blade' || d.t === 'saber' ? -8 : -10, gx = J[8] + ux * off, gy = J[9] + uy * off, sx = J[24], sy = J[25];
      const L1 = 30, L2 = 27, dx = gx - sx, dy = gy - sy, dd = Math.hypot(dx, dy);
      if (dd < (L1 + L2) * 0.99 && dd > 8) { const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * dd)))), base = Math.atan2(dy, dx);
        let ex = sx + Math.cos(base + a) * L1, ey = sy + Math.sin(base + a) * L1; const ex2 = sx + Math.cos(base - a) * L1, ey2 = sy + Math.sin(base - a) * L1; if (ey2 > ey) { ex = ex2; ey = ey2; }
        J[10] = ex; J[11] = ey; J[12] = gx; J[13] = gy; } } }
  // tay áo / bao tay / giáp vai theo loại đồ
  const sleeve = bt === 'bare' || bt === 'leather' ? 0 : bt === 'coat' || bt === 'mail' || metal ? 2 : 1; // 0 cởi trần, 1 tay lửng + băng quấn, 2 tay dài
  const slC = bt === 'vest' ? mute(e.under) : bt === 'mail' ? mute(e.under) : metal ? pants : sleeve ? top : skin;
  const glove = metal ? 2 : bt === 'coat' || bt === 'mail' ? 1 : 0, gloveC = metal ? top : '#3e2c22';
  const bracer = metal ? top : bt === 'mail' || bt === 'leather' || bt === 'fur' ? '#4a3426' : null;
  const pauK = metal ? 'metal' : bt === 'mail' || bt === 'leather' ? 'leather' : bt === 'fur' ? 'fur' : bt === 'vest' ? 'bamboo' : null;
  const pauC = metal ? top : bt === 'fur' ? '#e2dacb' : bt === 'vest' ? top : '#4e382a', trim = bt === 'regalia' ? '#d8b45a' : null;
  const legM = feet ? (feet.t === 'sandal' ? 'sandal' : 'boot') : metal ? 'greave' : bt === 'coat' || bt === 'mail' ? 'boot' : 'wrap';
  const bootC = feet ? mute(feet.c) : legM === 'greave' ? top : legM === 'boot' ? '#30261f' : '#262229';
  const armBack = C(shade(slC, -0.3)), skinBack = C(shade(skin, -0.25));
  const bare = sleeve === 1;
  // khăn choàng (dấu ấn riêng): người chơi khăn đỏ thẫm, một số đối thủ có khăn theo màu áo
  const hh = hash(f.name || f.id || ''), scC = look.scarf || (f.ctrl !== 'ai' ? '#9e1f2a' : !f.clone && hh % 3 === 0 && !metal ? shade(acc, -0.35) : null);
  let scS = null; if (scC && !sil && !(body && (body.t === 'cloak' || body.t === 'regalia'))) { scS = scarfStep(v, f, J[2] - 3, J[3] + 3, time); drawScarf(ctx, scS, C(scC), O, flat); }
  limb(ctx, J[24], J[25], J[10], J[11], J[12], J[13], AWs, armBack, null, O, flat);
  const castH = f.st === 'cast' || f.st === 'chan';
  if (bare) { cuff(ctx, J[10], J[11], J[12], J[13], 0.6, 7.6, 6.4, skinBack, O); if (!flat) wraps(ctx, J[10], J[11], J[12], J[13], 6.6, O); }
  else if (!sleeve && !flat && !bracer) wraps(ctx, J[10], J[11], J[12], J[13], 6.4, O);
  if (bracer && (HI || metal)) { slab(ctx, J[10], J[11], J[12], J[13], 0.32, 0.86, 4.6, 4, C(shade(bracer, -0.3)), O); }
  if (pauK && (HI || pauK === 'metal' || pauK === 'fur')) pauldron(ctx, J[24], J[25], J[10] - J[24], J[11] - J[25], pauK, C(shade(pauC, -0.3)), O, flat || !HI, 0.85, trim);
  if (f.w.draw && f.w.draw.t === 'gaunt') circ(ctx, J[12], J[13], 5, C(shade(f.w.draw.c, -0.3)), O); else hand(ctx, J[12], J[13], Math.atan2(J[13] - J[11], J[12] - J[10]), glove ? C(shade(gloveC, -0.3)) : skinBack, O, flat, castH, glove);
  const pantsBack = C(shade(pants, -0.3));
  drawLeg(ctx, hipB, J[1], J[18], J[19], J[20], J[21], pantsBack, legM, C(shade(bootC, -0.3)), O, flat, feet, true, skinBack);
  // vũ khí phụ ở tay sau (song kiếm, song súng, khiên)
  const dw = f.w.draw || {};
  if (dw.twin && !white) { const a2 = p[11] + 25; drawWeapon(ctx, { draw: { ...dw, twin: 0 } }, J[12], J[13], a2, f, false, time); }
  // chân trước (vẽ trước thân để vạt áo phủ lên gốc đùi)
  drawLeg(ctx, hipF, J[1], J[14], J[15], J[16], J[17], C(pants), legM, C(bootC), O, flat, feet, false, C(skin));
  // thân
  const x0 = J[0], y0 = J[1], ux = J[2] - J[0], uy = J[3] - J[1], ln = Math.hypot(ux, uy) || 1, nx = -uy / ln, ny = ux / ln, tk = 0.6 + bk * 0.4;
  const X = (u, s) => x0 + ux * u + nx * s * tk, Y = (u, s) => y0 + uy * u + ny * s * tk;
  // cổ (vẽ trước thân để cổ áo che chân cổ)
  if (!flat) { ctx.strokeStyle = O; ctx.lineWidth = 10.6 * tk; ctx.beginPath(); ctx.moveTo(J[2], J[3]); ctx.lineTo((J[2] + J[4]) / 2, (J[3] + J[5]) / 2); ctx.stroke(); ctx.strokeStyle = shade(skin, -0.28); ctx.lineWidth = 8 * tk; ctx.stroke(); if (HI) { ctx.strokeStyle = 'rgba(40,14,10,0.25)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(J[2] + nx * 2, J[3] + ny * 2); ctx.lineTo((J[2] + J[4]) / 2 + nx * 2.6, (J[3] + J[5]) / 2 + ny * 2.6); ctx.stroke(); } }
  torsoPath(ctx, x0, y0, ux, uy, nx, ny, tk); ctx.strokeStyle = O; ctx.lineWidth = 2.4; ctx.stroke();
  if (flat) ctx.fillStyle = tc(0);
  else { const mx = x0 + ux * 0.5, my = y0 + uy * 0.5, g = ctx.createLinearGradient(mx - nx * 14, my - ny * 14 + 6, mx + nx * 15, my + ny * 15 - 6);
    if (metal) { g.addColorStop(0, shade(top, -0.55)); g.addColorStop(0.3, shade(top, -0.22)); g.addColorStop(0.58, top); g.addColorStop(0.72, shade(top, 0.38)); g.addColorStop(0.82, shade(top, 0.05)); g.addColorStop(1, shade(top, -0.2)); }
    else { g.addColorStop(0, shade(top, -0.45)); g.addColorStop(0.32, shade(top, -0.16)); g.addColorStop(0.66, top); g.addColorStop(0.86, shade(top, bt === 'bare' ? 0.1 : 0.14)); g.addColorStop(1, shade(top, -0.06)); }
    ctx.fillStyle = g; }
  ctx.fill();
  if (!flat) {
    // cắt theo thân chỉ khi cần (chi tiết lớn hoặc giáp có hoạ tiết tràn mép); áo vải ở cỡ nhỏ thì vẽ thẳng cho nhẹ
    const clip = HI || !(bt === 'gi' || bt === 'cloak' || bt === 'fur' || metal); ctx.save(); if (clip) ctx.clip(); ctx.lineCap = 'round';
    if (bt === 'mail') { const mp = mailPattern(ctx); if (mp) { ctx.fillStyle = mp; ctx.fill(); } }
    // bóng ở eo (khối ngực nhô ra)
    const wg = ctx.createLinearGradient(x0, y0, x0 + ux * 0.45, y0 + uy * 0.45); wg.addColorStop(0, 'rgba(8,4,16,0.32)'); wg.addColorStop(1, 'rgba(8,4,16,0)'); ctx.fillStyle = wg; ctx.fill();
    torsoDetail(ctx, bt, X, Y, top, acc, skin, e, time, f, v);
    // bóng đổ của tay trước lên thân (AO), bóng cằm xuống cổ áo
    const sx = J[22], sy = J[23], ak = clip ? 1 : 0.3, ex = sx + (J[6] - sx) * ak, ey = sy + (J[7] - sy) * ak; ctx.strokeStyle = 'rgba(10,4,16,0.22)'; ctx.lineWidth = (clip ? 15 : 11) * bk; ctx.beginPath(); ctx.moveTo(sx - 2.6, sy + 4.4); ctx.lineTo(ex - 2.6, ey + 4.4); ctx.stroke();
    if (HI) { ctx.fillStyle = 'rgba(10,4,16,0.22)'; ctx.beginPath(); ctx.ellipse(X(1, 3), Y(1, 3), 8, 5, Math.atan2(uy, ux), 0, 7); ctx.fill(); }
    ctx.restore();
    // viền sáng sau lưng + vai
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = RIMS; ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 3; i < 18; i += 3) { const k = i === 15 ? 0.7 : 0.84, x = X(TW[i], -TW[i + 2] * k), y = Y(TW[i], -TW[i + 2] * k); if (i === 3) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
  }
  torsoOver(ctx, bt, X, Y, top, acc, C, O, flat, time, f, v, J, nx, ny);
  if (scS) { ctx.fillStyle = C(scC); ctx.strokeStyle = O; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(J[2] + 1, J[3] + 2, 8.6, 4.6, Math.atan2(J[3] - J[1], J[2] - J[0]) + Math.PI / 2, 0, 7); ctx.fill(); ctx.stroke(); if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(J[2] - 5, J[3] + 1); ctx.quadraticCurveTo(J[2], J[3] + 4, J[2] + 6, J[3] + 1); ctx.stroke(); } }
  if (charm && !white) { ctx.fillStyle = charm.look.c; ctx.beginPath(); ctx.arc(X(0.1, 9), Y(0.1, 9) + 6, 3.2, 0, 7); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.3; ctx.stroke(); if (!flat) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(X(0.1, 9) - 1, Y(0.1, 9) + 5, 1, 0, 7); ctx.fill(); } }
  // tấm che đùi (giáp) – phủ lên gốc đùi trước
  if (metal || bt === 'mail') tassets(ctx, J[0], J[1], J[14], J[15], hipF, metal, top, C, O, flat);
  // đầu
  const hx = J[4], hy = J[5];
  ctx.save(); ctx.translate(hx, hy); ctx.scale(0.86, 0.86); ctx.translate(-hx, -hy);
  const headP = () => { ctx.beginPath(); ctx.ellipse(hx - 0.8, hy - 1.6, 12, 13, 0, 0, Math.PI * 2); ctx.closePath(); ctx.moveTo(hx - 1, hy + 10.5); ctx.quadraticCurveTo(hx + 6, hy + 14.8, hx + 9.8, hy + 11.6); ctx.quadraticCurveTo(hx + 12, hy + 8, hx + 11.6, hy + 4.6); ctx.lineTo(hx + 13.8, hy + 2.6); ctx.lineTo(hx + 11.8, hy - 2.4); ctx.lineTo(hx + 4, hy - 1); ctx.closePath(); };
  headP(); ctx.strokeStyle = O; ctx.lineWidth = 2.4; ctx.stroke();
  if (flat) ctx.fillStyle = C(skin); else { const g = ctx.createRadialGradient(hx + 5, hy - 5, 1.5, hx + 1, hy, 16); g.addColorStop(0, shade(skin, 0.12)); g.addColorStop(0.55, skin); g.addColorStop(1, shade(skin, -0.4)); ctx.fillStyle = g; }
  ctx.fill(); ctx.beginPath(); ctx.ellipse(hx - 0.8, hy - 1.6, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
  if (!flat) { // tai, bóng hàm, viền sáng sau gáy
    ctx.fillStyle = shade(skin, -0.16); ctx.strokeStyle = OL; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(hx - 4, hy + 1.5, 2.4, 3.4, 0.15, 0, 7); ctx.fill(); ctx.stroke(); if (HI) { ctx.strokeStyle = 'rgba(60,20,20,0.3)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(hx - 4, hy + 1.5, 1.3, -1, 1.6); ctx.stroke(); }
    ctx.fillStyle = 'rgba(60,20,20,0.18)'; ctx.beginPath(); ctx.moveTo(hx + 1, hy + 4); ctx.quadraticCurveTo(hx + 4, hy + 13.4, hx + 10, hy + 11.4); ctx.quadraticCurveTo(hx + 5, hy + 10, hx + 1, hy + 4); ctx.fill();
    if (HI) { ctx.fillStyle = 'rgba(60,20,20,0.16)'; ctx.beginPath(); ctx.moveTo(hx - 2, hy + 11); ctx.quadraticCurveTo(hx + 5, hy + 15, hx + 9.8, hy + 11.6); ctx.quadraticCurveTo(hx + 4, hy + 12.6, hx - 2, hy + 11); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = RIMS; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(hx - 0.8, hy - 1.6, 11.6, 12.6, 0, Math.PI * 0.55, Math.PI * 0.95); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
  const ht = head && head.t, maskLow = ht === 'mask' || ht === 'oni';
  if (!white && !sil) drawFace(ctx, f, look, e, hx, hy, skin, maskLow);
  if (!sil) { const lk = f.fx && f.fx.gold ? { ...look, hairC: '#ffd34e', hair: 'spiky' } : look; if (!(ht === 'hood' || ht === 'horns' || ht === 'kabuto' || ht === 'cowl' || ht === 'helm' || (ht === 'wrap' && lk.hair !== 'long' && lk.hair !== 'tied' && lk.hair !== 'braid'))) drawHair(ctx, white ? { ...lk, hairC: '#fff' } : lk, hx, hy, 1, time, flat); if (!white) drawHeadgear(ctx, head, hx, hy, time, f.vx, flat); }
  ctx.restore();
  // tay trước + vũ khí
  const armF = C(shade(slC, -0.06)), wt = dw.t || 'none';
  const tip = (opt && opt.noWeapon) || white ? null : drawWeapon(ctx, f.w, J[8], J[9], wAng, f, f.st === 'atk' && f.mv && f.t >= f.mv.a0 - 0.02 && f.t <= f.mv.a1 + 0.05, time);
  // vệt nhoè chuyển động: bóng mờ tay trước ở khung trước khi ra đòn nhanh
  const fast = !flat && f.st === 'atk' && f.mv && f.t >= f.mv.a0 - 0.02 && f.t <= f.mv.a1 + 0.04;
  if (fast && v.gh) { ctx.globalAlpha *= 0.28; limb(ctx, v.gh[0], v.gh[1], v.gh[2], v.gh[3], v.gh[4], v.gh[5], AWs, armF, armF, 'rgba(0,0,0,0)', true); ctx.globalAlpha /= 0.28; }
  if (!v.gh) v.gh = new Float32Array(6); v.gh[0] = J[22]; v.gh[1] = J[23]; v.gh[2] = J[6]; v.gh[3] = J[7]; v.gh[4] = J[8]; v.gh[5] = J[9];
  limb(ctx, J[22], J[23], J[6], J[7], J[8], J[9], AWs, armF, null, O, flat);
  if (!flat && sleeve === 0 && bt === 'bare') { // bắp tay: rãnh cơ delta / nhị đầu
    const ax = J[6] - J[22], ay = J[7] - J[23], al = Math.hypot(ax, ay) || 1, qx = -ay / al, qy = ax / al; ctx.strokeStyle = 'rgba(70,28,20,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(J[22] + ax * 0.12 + qx * 4, J[23] + ay * 0.12 + qy * 4); ctx.quadraticCurveTo(J[22] + ax * 0.4 + qx * 1, J[23] + ay * 0.4 + qy * 1, J[22] + ax * 0.5 - qx * 4, J[23] + ay * 0.5 - qy * 4); ctx.stroke(); }
  if (bare && wt !== 'gaunt') { cuff(ctx, J[6], J[7], J[8], J[9], 0.6, 7.8, 6.6, C(shade(skin, -0.04)), O); const cx = J[6] + (J[8] - J[6]) * 0.6, cy = J[7] + (J[9] - J[7]) * 0.6, ax = J[8] - J[6], ay = J[9] - J[7], al = Math.hypot(ax, ay) || 1;
    ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - ay / al * 6.4, cy + ax / al * 6.4); ctx.lineTo(cx + ay / al * 6.4, cy - ax / al * 6.4); ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(cx - ay / al * 5 + ax / al * 2, cy + ax / al * 5 + ay / al * 2); ctx.lineTo(cx + ay / al * 5 + ax / al * 2, cy - ax / al * 5 + ay / al * 2); ctx.stroke(); wraps(ctx, J[6], J[7], J[8], J[9], 6.8, O); }
    if (bt === 'fur') { ctx.strokeStyle = O; ctx.lineWidth = 6.4; ctx.beginPath(); ctx.moveTo(cx - ay / al * 6, cy + ax / al * 6); ctx.lineTo(cx + ay / al * 6, cy - ax / al * 6); ctx.stroke(); ctx.strokeStyle = C('#e2dacb'); ctx.lineWidth = 4.4; ctx.stroke(); } }
  else if (!sleeve && !flat && !bracer && wt !== 'gaunt') wraps(ctx, J[6], J[7], J[8], J[9], 6.6, O);
  if (bracer && wt !== 'gaunt') { slab(ctx, J[6], J[7], J[8], J[9], 0.3, 0.86, 4.8, 4.1, C(bracer), O);
    if (!flat) { if (metal) { slabHL(ctx, 4.8, 4.1, 0.45, 'rgba(255,250,235,0.45)', 1.3, true); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (const u of [0.42, 0.64]) { const px = J[6] + (J[8] - J[6]) * u, py = J[7] + (J[9] - J[7]) * u; ctx.moveTo(px + SG.nx * 4.6, py + SG.ny * 4.6); ctx.lineTo(px - SG.nx * 4.6, py - SG.ny * 4.6); } ctx.stroke(); if (trim) { ctx.strokeStyle = trim; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(SG.ex + SG.nx * 4, SG.ey + SG.ny * 4); ctx.lineTo(SG.ex - SG.nx * 4, SG.ey - SG.ny * 4); ctx.stroke(); } }
      else { slabHL(ctx, 4.8, 4.1, 0.5, 'rgba(255,230,200,0.16)', 1.2); ctx.strokeStyle = 'rgba(20,12,8,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (const u of [0.45, 0.7]) { const px = J[6] + (J[8] - J[6]) * u, py = J[7] + (J[9] - J[7]) * u; ctx.moveTo(px + SG.nx * 4.8, py + SG.ny * 4.8); ctx.lineTo(px - SG.nx * 4.8, py - SG.ny * 4.8); } ctx.stroke(); ctx.fillStyle = '#a89a80'; for (const u of [0.45, 0.7]) { const px = J[6] + (J[8] - J[6]) * u, py = J[7] + (J[9] - J[7]) * u; ctx.fillRect(px + SG.nx * 1.4 * SG.lit - 1, py + SG.ny * 1.4 * SG.lit - 1, 2, 2); } } } }
  if (pauK) pauldron(ctx, J[22] + (J[6] - J[22]) * (pauK === 'fur' ? 0.12 : 0), J[23] + (J[7] - J[23]) * (pauK === 'fur' ? 0.12 : 0), J[6] - J[22], J[7] - J[23], pauK, C(pauC), O, flat, pauK === 'fur' ? 0.72 : 1, trim);
  // bàn tay / găng
  const fa = Math.atan2(J[9] - J[7], J[8] - J[6]);
  if (wt === 'gaunt') { ctx.fillStyle = C(dw.c); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(J[8], J[9], 8.5, 7.5, fa, 0, 7); ctx.fill(); ctx.stroke(); if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(J[8], J[9], 5.6, 7, fa, -1.2, 1.2); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(J[8], J[9], 5, fa - 1, fa + 0.4); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } }
  else hand(ctx, J[8], J[9], fa, glove ? C(gloveC) : C(skin), O, flat, castH && f.w.g === 'hand', glove);
  if (wt === 'claw' && !white) { ctx.strokeStyle = OUT; ctx.lineWidth = 3.6; for (const o of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(J[8] + Math.cos(fa) * 4, J[9] + Math.sin(fa) * 4 + o); ctx.lineTo(J[8] + Math.cos(fa) * 24, J[9] + Math.sin(fa) * 24 + o * 1.6); ctx.stroke(); } ctx.strokeStyle = dw.c; ctx.lineWidth = 1.6; for (const o of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(J[8] + Math.cos(fa) * 4, J[9] + Math.sin(fa) * 4 + o); ctx.lineTo(J[8] + Math.cos(fa) * 24, J[9] + Math.sin(fa) * 24 + o * 1.6); ctx.stroke(); } tipOut[0] = J[8] + Math.cos(fa) * 26; tipOut[1] = J[9] + Math.sin(fa) * 26; tipOut[2] = J[8]; tipOut[3] = J[9]; }
  if (wt === 'katar' && !white) { ctx.fillStyle = dw.c; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; const cx = Math.cos(fa), sy = Math.sin(fa); ctx.beginPath(); ctx.moveTo(J[8] - sy * 4, J[9] + cx * 4); ctx.lineTo(J[8] + cx * 30, J[9] + sy * 30); ctx.lineTo(J[8] + sy * 4, J[9] - cx * 4); ctx.closePath(); ctx.fill(); ctx.stroke(); if (!flat) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(J[8] + cx * 6, J[9] + sy * 6); ctx.lineTo(J[8] + cx * 26, J[9] + sy * 26); ctx.stroke(); } tipOut[0] = J[8] + cx * 30; tipOut[1] = J[9] + sy * 30; tipOut[2] = J[8]; tipOut[3] = J[9]; }
  if (wt === 'tonfa' && !white) { ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(J[8] + Math.cos(fa) * 12, J[9] + Math.sin(fa) * 12); ctx.lineTo(J[8] - Math.cos(fa) * 30, J[9] - Math.sin(fa) * 30); ctx.stroke(); ctx.strokeStyle = dw.c; ctx.lineWidth = 4.4; ctx.stroke(); }
  if (dw.shield && !white) drawShield(ctx, J[12] + 6, J[13] - 4, flat);
  ctx.restore();
  return tip;
}
const HG = {};
// khiên: gỗ bọc viền sắt, núm sắt giữa, vết xước
function drawShield(ctx, x, y, flat) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#4e5a72'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(15, -22, 14, 0); ctx.quadraticCurveTo(12, 18, 0, 26); ctx.quadraticCurveTo(-12, 18, -14, 0); ctx.quadraticCurveTo(-15, -22, 0, -24); ctx.fill(); ctx.stroke();
  if (!flat) { ctx.strokeStyle = '#8a8e98'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -21.6); ctx.quadraticCurveTo(12.6, -19.6, 11.8, 0); ctx.quadraticCurveTo(10, 16, 0, 23); ctx.quadraticCurveTo(-10, 16, -11.8, 0); ctx.quadraticCurveTo(-12.6, -19.6, 0, -21.6); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.moveTo(0, -21); ctx.quadraticCurveTo(-12, -19, -11.4, 0); ctx.quadraticCurveTo(-10, 15, 0, 22); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = '#c8a24a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 18); ctx.moveTo(-9, -4); ctx.lineTo(9, -4); ctx.stroke();
  if (!flat) { ctx.fillStyle = '#9a9ea8'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, -4, 3.6, 0, 7); ctx.fill(); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,240,0.5)'; ctx.beginPath(); ctx.arc(-1, -5, 1.2, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,250,235,0.28)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(6, -20); ctx.quadraticCurveTo(12.4, -14, 12, -2); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(20,16,24,0.4)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(5, 4); ctx.lineTo(9, 10); ctx.moveTo(-6, 8); ctx.lineTo(-3, 14); ctx.stroke(); }
  ctx.restore();
}
// chi tiết trên thân (đã cắt theo đường viền thân): vạt áo, nếp vải, lớp giáp, cơ bắp
function torsoDetail(ctx, bt, X, Y, top, acc, skin, e, time, f, v) {
  const ln = (u1, s1, u2, s2) => { ctx.moveTo(X(u1, s1), Y(u1, s1)); ctx.lineTo(X(u2, s2), Y(u2, s2)); };
  const qd = (u1, s1, uc, sc, u2, s2) => { ctx.moveTo(X(u1, s1), Y(u1, s1)); ctx.quadraticCurveTo(X(uc, sc), Y(uc, sc), X(u2, s2), Y(u2, s2)); };
  if (bt === 'gi' || bt === 'cloak' || bt === 'fur') {
    if (!HI) { ctx.strokeStyle = OL; ctx.lineWidth = 4; ctx.beginPath(); qd(1.0, -3, 0.62, 13, 0.1, 9); ctx.stroke(); ctx.strokeStyle = bt === 'gi' ? shade(top, -0.4) : '#e2dacb'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(8,4,16,0.24)'; ctx.lineWidth = 1.2; ctx.beginPath(); qd(0.8, -5, 0.52, -1, 0.3, 6); qd(0.7, -10, 0.46, -7, 0.22, -3); ctx.stroke(); return; }
    // ngực hở chữ V giữa hai vạt áo
    ctx.fillStyle = shade(skin, -0.12); ctx.beginPath(); ctx.moveTo(X(1.04, -2), Y(1.04, -2)); ctx.quadraticCurveTo(X(0.8, 8), Y(0.8, 8), X(0.56, 13), Y(0.56, 13)); ctx.lineTo(X(0.56, 22), Y(0.56, 22)); ctx.lineTo(X(1.06, 22), Y(1.06, 22)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70,28,20,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); qd(0.66, 16, 0.64, 12, 0.7, 9); ctx.stroke();
    ctx.strokeStyle = shade(top, -0.28); ctx.lineWidth = 2.4; ctx.beginPath(); qd(1.02, 7, 0.82, 12, 0.64, 16); ctx.stroke();
    // vạt áo ngoài có viền dày
    ctx.strokeStyle = OL; ctx.lineWidth = 4.4; ctx.beginPath(); qd(1.0, -3, 0.62, 13, 0.1, 9); ctx.stroke();
    ctx.strokeStyle = bt === 'gi' ? shade(top, -0.4) : '#e2dacb'; ctx.lineWidth = 2.8; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.8; ctx.stroke();
    // nếp vải chéo từ nách xuống eo, và nếp sáng bên cạnh
    ctx.strokeStyle = 'rgba(8,4,16,0.24)'; ctx.lineWidth = 1.2; ctx.beginPath(); qd(0.8, -5, 0.52, -1, 0.3, 6); qd(0.7, -10, 0.46, -7, 0.22, -3); qd(0.42, 12, 0.3, 9, 0.16, 11); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,250,240,0.1)'; ctx.lineWidth = 1.4; ctx.beginPath(); qd(0.78, -2.6, 0.52, 1.4, 0.32, 8); qd(0.68, -7.6, 0.46, -4.6, 0.24, -0.6); ctx.stroke();
    // lưng: nếp ngang dưới bả vai
    ctx.strokeStyle = 'rgba(8,4,16,0.2)'; ctx.lineWidth = 1; ctx.beginPath(); qd(0.62, -14, 0.58, -9, 0.6, -5); ctx.stroke();
  } else if (bt === 'vest') {
    ctx.fillStyle = mute(e.under); ctx.beginPath(); ctx.moveTo(X(0.86, -20), Y(0.86, -20)); ctx.lineTo(X(0.84, 20), Y(0.84, 20)); ctx.lineTo(X(1.3, 20), Y(1.3, 20)); ctx.lineTo(X(1.3, -20), Y(1.3, -20)); ctx.closePath(); ctx.fill();
    const rows = [0.06, 0.24, 0.42, 0.6, 0.78, 0.88];
    ctx.strokeStyle = 'rgba(20,28,8,0.42)'; ctx.lineWidth = 0.8; ctx.beginPath();
    for (let r = 0; r < rows.length - 1; r++) { const u0 = rows[r], u1 = rows[r + 1], of = r % 2 ? 1.8 : 0; for (let s = -16 + of; s < 19; s += 3.6) ln(u0, s, u1, s); }
    ctx.stroke(); ctx.strokeStyle = OL; ctx.lineWidth = 1.2; ctx.beginPath(); for (const u of rows) ln(u, -20, u, 20); ctx.stroke();
    if (HI) { ctx.strokeStyle = 'rgba(255,255,220,0.16)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let r = 0; r < rows.length - 1; r++) ln(rows[r + 1] - 0.025, -20, rows[r + 1] - 0.025, 20); ctx.stroke(); }
    ctx.strokeStyle = '#c8b07a'; ctx.lineWidth = 0.9; ctx.beginPath(); for (const u of rows) for (let s = -14; s < 18; s += 7) { ln(u - 0.02, s - 1, u + 0.02, s + 1); ln(u - 0.02, s + 1, u + 0.02, s - 1); } ctx.stroke();
  } else if (bt === 'coat' || bt === 'leather') {
    // đường nẹp trước + khuy, nếp ở eo, dây đeo chéo bằng da
    ctx.strokeStyle = 'rgba(8,4,16,0.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); qd(0.98, 9, 0.5, 11.5, -0.1, 10); ctx.stroke();
    if (bt === 'coat') { ctx.fillStyle = '#b8a070'; for (const u of [0.38, 0.56, 0.74]) { ctx.beginPath(); ctx.ellipse(X(u, 10.6), Y(u, 10.6), 1.6, 1, 0, 0, 7); ctx.fill(); } ctx.strokeStyle = 'rgba(8,4,16,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); qd(0.26, -8, 0.2, -4, 0.15, 0); qd(0.26, 2, 0.2, 5, 0.15, 8); ctx.stroke(); }
    else { ctx.strokeStyle = 'rgba(235,205,165,0.28)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let u = 0.08; u < 0.95; u += 0.07) ln(u, 9.6, u + 0.03, 9.2); for (let s = -14; s < 16; s += 3) ln(0.56, s, 0.53, s + 1.5); ctx.stroke(); ctx.strokeStyle = 'rgba(8,4,16,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ln(0.55, -20, 0.55, 20); ctx.stroke(); }
    ctx.lineCap = 'butt'; ctx.strokeStyle = OL; ctx.lineWidth = 5.2; ctx.beginPath(); ln(1.06, -13, 0.02, 14); ctx.stroke(); ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = 'rgba(255,225,185,0.2)'; ctx.lineWidth = 0.8; ctx.beginPath(); ln(1.06, -12, 0.02, 15); ctx.stroke(); ctx.lineCap = 'round';
    ctx.fillStyle = '#a8a090'; ctx.strokeStyle = OL; ctx.lineWidth = 1; ctx.beginPath(); ctx.rect(X(0.56, 0.6) - 2.4, Y(0.56, 0.6) - 2.4, 4.8, 4.8); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#3a2a1e'; ctx.fillRect(X(0.56, 0.6) - 1, Y(0.56, 0.6) - 1, 2, 2);
  } else if (bt === 'bare') {
    // cơ ngực, xương đòn, cơ bụng, cơ lưng xô
    ctx.strokeStyle = 'rgba(80,30,20,0.34)'; ctx.lineWidth = 1.4; ctx.beginPath(); qd(0.74, 16, 0.55, 11, 0.6, 1); ctx.stroke();
    ctx.strokeStyle = 'rgba(80,30,20,0.22)'; ctx.lineWidth = 1; ctx.beginPath(); ln(0.96, 7, 0.68, 8.6); qd(0.5, 9.6, 0.32, 10.4, 0.14, 10); ln(0.42, 4, 0.43, 12.6); ln(0.3, 5, 0.31, 12.4); qd(0.7, -11, 0.5, -8, 0.3, -9.6); ln(0.56, 0, 0.5, 3); ln(0.48, -0.6, 0.42, 2.4); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,225,0.2)'; ctx.lineWidth = 1.4; ctx.beginPath(); qd(0.97, -3, 0.99, 3, 0.95, 9); qd(0.76, 13, 0.62, 10, 0.66, 3); ctx.stroke();
    if (e.paint) { ctx.strokeStyle = rgba(e.paint, 0.5); ctx.lineWidth = 2.4; ctx.beginPath(); qd(0.9, -10, 0.7, 0, 0.75, 14); qd(0.8, -10, 0.6, 0, 0.66, 14); ctx.stroke(); }
  } else if (bt === 'mail') {
    ctx.fillStyle = shade(acc, -0.2); ctx.beginPath(); ctx.moveTo(X(1.02, 6), Y(1.02, 6)); ctx.lineTo(X(1.02, 24), Y(1.02, 24)); ctx.lineTo(X(-0.2, 24), Y(-0.2, 24)); ctx.lineTo(X(-0.2, 5), Y(-0.2, 5)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c8a24a'; ctx.lineWidth = 1.2; ctx.beginPath(); ln(1.02, 7, -0.2, 6); ctx.stroke(); ctx.strokeStyle = 'rgba(8,4,16,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); qd(0.9, 12, 0.5, 9, 0.1, 12); ctx.stroke();
    ctx.lineCap = 'butt'; ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 3; ctx.beginPath(); ln(1.06, -6, 0.62, -9); ln(1.06, 4, 0.66, 6.6); ctx.stroke(); ctx.lineCap = 'round';
  } else if (bt === 'plate' || bt === 'regalia') {
    const tr = bt === 'regalia' ? '#d8b45a' : null, W = HI ? 18 : 10, V = HI ? 12 : 9;
    // các phiến giáp bụng chồng lên nhau, đường sống giữa ngực, đinh tán
    ctx.strokeStyle = OL; ctx.lineWidth = 1.3; ctx.beginPath(); for (const u of [0.36, 0.25, 0.14]) qd(u, -W, u + 0.04, 2, u, W); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,248,230,0.26)'; ctx.lineWidth = 1.1; ctx.beginPath(); for (const u of [0.34, 0.23, 0.12]) qd(u, -W, u + 0.04, 2, u, W); ctx.stroke();
    ctx.fillStyle = 'rgba(255,250,240,0.3)'; ctx.beginPath(); ctx.ellipse(X(0.64, 7), Y(0.64, 7), 6, 2.4, Math.atan2(Y(1, 0) - Y(0, 0), X(1, 0) - X(0, 0)), 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,248,230,0.32)'; ctx.lineWidth = 1; ctx.beginPath(); qd(0.98, V - 2.4, 0.62, V + 1.6, 0.4, V - 0.4); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    if (HI) { ctx.strokeStyle = 'rgba(8,4,16,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); qd(0.98, 6, 0.62, 10, 0.4, 8); ctx.stroke(); }
    if (HI) { ctx.fillStyle = tr || 'rgba(230,225,215,0.75)'; ctx.beginPath(); for (const u of [0.36, 0.25, 0.14]) for (const s of [-12, 13]) { const x = X(u + 0.01, s), y = Y(u + 0.01, s); ctx.moveTo(x + 0.9, y); ctx.arc(x, y, 0.9, 0, 7); } ctx.fill(); }
    if (tr) { ctx.strokeStyle = tr; ctx.lineWidth = 1.5; ctx.beginPath(); ln(1.0, V, 0.5, 2); ln(0.5, 2, 1.0, -V); qd(0.4, -W, 0.44, 2, 0.4, W); ctx.stroke();
      ctx.fillStyle = '#8a3ad8'; ctx.strokeStyle = OL; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(X(0.62, 7), Y(0.62, 7), 2.6, 0, 7); ctx.fill(); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(200,150,255,' + (0.35 + Math.sin(time * 3) * 0.12).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(X(0.62, 7), Y(0.62, 7), 4.4, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  }
}
// lớp phủ ngoài thân (không cắt): đai lưng + nút thắt, cổ áo, khăn lông, cổ giáp
function torsoOver(ctx, bt, X, Y, top, acc, C, O, flat, time, f, v, J, nx, ny) {
  // cổ áo / choàng vai
  if (bt === 'fur' || bt === 'cloak') { const fur = bt === 'fur', c = fur ? '#e2dacb' : shade(top, 0.06); ctx.fillStyle = C(c); ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(1.08, -13), Y(1.08, -13));
    ctx.quadraticCurveTo(X(1.12, -2), Y(1.12, -2), X(1.02, 9), Y(1.02, 9)); const n = 7; for (let i = 0; i <= n; i++) { const s = 10 - i * 24 / n, u = fur ? (i % 2 ? 0.8 : 0.72) : 0.66 + Math.sin(i * 1.7) * 0.04; ctx.lineTo(X(u, s), Y(u, s)); } ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flat) { ctx.strokeStyle = fur ? 'rgba(80,70,55,0.35)' : 'rgba(8,4,16,0.22)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i < 6; i++) { const s = -10 + i * 4.6; ctx.moveTo(X(1.04, s), Y(1.04, s)); ctx.lineTo(X(fur ? 0.84 : 0.72, s + 1), Y(fur ? 0.84 : 0.72, s + 1)); } ctx.stroke();
      if (!fur) { ctx.fillStyle = '#c8a24a'; ctx.beginPath(); ctx.arc(X(1.0, 11), Y(1.0, 11), 2, 0, 7); ctx.fill(); } } }
  else if (bt === 'coat') { ctx.fillStyle = C(shade(top, -0.12)); ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(0.92, -10), Y(0.92, -10)); ctx.lineTo(X(1.16, -8), Y(1.16, -8)); ctx.lineTo(X(1.18, 4), Y(1.18, 4)); ctx.lineTo(X(0.96, 10), Y(0.96, 10)); ctx.quadraticCurveTo(X(1.02, 0), Y(1.02, 0), X(0.92, -10), Y(0.92, -10)); ctx.fill(); ctx.stroke(); }
  else if (bt === 'plate' || bt === 'regalia') { ctx.fillStyle = C(shade(top, -0.08)); ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(0.94, -11), Y(0.94, -11)); ctx.quadraticCurveTo(X(1.14, 0), Y(1.14, 0), X(0.96, 11), Y(0.96, 11)); ctx.lineTo(X(1.08, 7), Y(1.08, 7)); ctx.quadraticCurveTo(X(1.2, -1), Y(1.2, -1), X(1.06, -8), Y(1.06, -8)); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flat) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,248,230,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(1.06, -6), Y(1.06, -6)); ctx.quadraticCurveTo(X(1.16, 0), Y(1.16, 0), X(1.05, 6), Y(1.05, 6)); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } }
  else if (bt === 'mail') { ctx.fillStyle = C('#4a3426'); ctx.strokeStyle = O; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(0.96, -10), Y(0.96, -10)); ctx.quadraticCurveTo(X(1.12, 0), Y(1.12, 0), X(0.98, 10), Y(0.98, 10)); ctx.lineTo(X(1.08, 6), Y(1.08, 6)); ctx.quadraticCurveTo(X(1.16, -1), Y(1.16, -1), X(1.06, -8), Y(1.06, -8)); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // đai lưng
  const gi = bt === 'gi', sash = bt === 'bare', bw = sash ? 5.6 : gi ? 4 : 3.8, by = 0.08, bc = gi ? '#1c1a20' : sash ? acc : bt === 'regalia' ? '#3a2a1e' : '#2e2018';
  ctx.lineCap = 'butt'; ctx.strokeStyle = O; ctx.lineWidth = bw + 2.6; ctx.beginPath(); ctx.moveTo(X(by, -12.4), Y(by, -12.4)); ctx.quadraticCurveTo(X(by + 0.02, 0), Y(by + 0.02, 0), X(by, 12.4), Y(by, 12.4)); ctx.stroke(); ctx.strokeStyle = C(bc); ctx.lineWidth = bw; ctx.stroke(); ctx.lineCap = 'round';
  if (!flat && HI) { ctx.strokeStyle = 'rgba(255,245,230,0.14)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(X(by + 0.03, -12), Y(by + 0.03, -12)); ctx.quadraticCurveTo(X(by + 0.05, 0), Y(by + 0.05, 0), X(by + 0.03, 12), Y(by + 0.03, 12)); ctx.stroke(); }
  const kx = X(by + 0.01, 10.6), ky = Y(by + 0.01, 10.6);
  if (gi || sash) { // nút thắt đai phía trước, hai đuôi đai rủ xuống, bay theo chuyển động
    { const sw = Math.sin(time * 8 + v.seed) * 2, dr = Math.max(-14, Math.min(14, -(f.vx || 0) * f.face * 0.025)), lf = (f.vy || 0) * -0.01, L = sash ? 1.1 : 0.72;
      ctx.strokeStyle = O; ctx.lineWidth = (sash ? 4.2 : 2.6) + 2; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.quadraticCurveTo(kx + 3 + dr * 0.4, ky + 8 * L + sw - lf, kx + 1 + dr, ky + 18 * L + sw - Math.abs(dr) * 0.5 - lf); ctx.moveTo(kx, ky); ctx.quadraticCurveTo(kx - 2 + dr * 0.4, ky + 7 * L - sw - lf, kx - 4 + dr * 1.2, ky + 15 * L - sw - Math.abs(dr) * 0.6 - lf); ctx.stroke();
      ctx.strokeStyle = C(bc); ctx.lineWidth = sash ? 4.2 : 2.6; ctx.stroke();
      ctx.fillStyle = C(bc); ctx.strokeStyle = O; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(kx, ky, 2.8, 2.2, 0.4, 0, 7); ctx.fill(); ctx.stroke(); }
  } else { ctx.fillStyle = C(bt === 'regalia' ? '#d8b45a' : '#9a9488'); ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.rect(kx - 2.8, ky - 2.8, 5.6, 5.6); ctx.fill(); ctx.stroke(); if (!flat) { ctx.fillStyle = C(bc); ctx.fillRect(kx - 1.2, ky - 1.2, 2.4, 2.4); }
    if (!flat && (bt === 'leather' || bt === 'coat')) { ctx.fillStyle = '#3e2c20'; ctx.strokeStyle = O; ctx.lineWidth = 1.2; const px = X(by - 0.06, -6), py = Y(by - 0.06, -6); ctx.beginPath(); ctx.rect(px - 3.4, py - 1, 6.8, 7); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(255,225,185,0.25)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px - 3, py + 1.6); ctx.lineTo(px + 3, py + 1.6); ctx.stroke(); } }
}
// tấm che đùi treo từ đai xuống (giáp phiến hoặc váy lưới)
function tassets(ctx, x0, y0, kx, ky, hx, metal, top, C, O, flat) {
  const c = metal ? top : '#6a6c72';
  slab(ctx, hx, y0 - 4, kx, ky, 0.02, 0.44, 7.2, 8.4, C(shade(c, -0.05)), O);
  if (flat) return;
  if (!HI) return;
  if (!metal) { const mp = mailPattern(ctx); if (mp) { ctx.fillStyle = mp; ctx.fill(); } ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(SG.ex + SG.nx * 8.4, SG.ey + SG.ny * 8.4); ctx.lineTo(SG.ex - SG.nx * 8.4, SG.ey - SG.ny * 8.4); ctx.stroke(); return; }
  ctx.strokeStyle = OL; ctx.lineWidth = 1.1; ctx.beginPath(); const u = 0.5, mx = SG.sx + (SG.ex - SG.sx) * u, my = SG.sy + (SG.ey - SG.sy) * u; ctx.moveTo(mx + SG.nx * 7.8, my + SG.ny * 7.8); ctx.lineTo(mx - SG.nx * 7.8, my - SG.ny * 7.8); ctx.stroke();
  slabHL(ctx, 7.2, 8.4, 0.5, 'rgba(255,248,230,0.36)', 1.2, true);
}
// chân: quần có nếp gấp ở khoeo/gối; ống chân quấn vải, ủng da, hoặc giáp ống quyển kim loại
function drawLeg(ctx, hx, hy, kx, ky, fx, fy, pc, m, bc, O, flat, feet, back, skinC) {
  limb(ctx, hx, hy, kx, ky, fx, fy, LGWs, pc, null, O, flat);
  const ax = kx - hx, ay = ky - hy, l1 = Math.hypot(ax, ay) || 1, n1x = -ay / l1, n1y = ax / l1, bx = fx - kx, by = fy - ky, l2 = Math.hypot(bx, by) || 1, n2x = -by / l2, n2y = bx / l2;
  if (!flat && HI) { ctx.strokeStyle = 'rgba(8,4,16,0.3)'; ctx.lineWidth = 1; ctx.beginPath();
    for (const k of [0.74, 0.86]) { const px = hx + ax * k, py = hy + ay * k; ctx.moveTo(px + n1x * 6, py + n1y * 6); ctx.quadraticCurveTo(px + ax / l1 * 3, py + ay / l1 * 3, px - n1x * 1.6, py - n1y * 1.6 + 2); }
    ctx.moveTo(hx - n1x * 6 + ax * 0.1, hy - n1y * 6 + ay * 0.1); ctx.quadraticCurveTo(hx + ax * 0.3 - n1x * 2, hy + ay * 0.3 - n1y * 2, hx + ax * 0.42 + n1x * 1.6, hy + ay * 0.42 + n1y * 1.6);
    if (m !== 'boot') { const px = kx + bx * 0.22, py = ky + by * 0.22; ctx.moveTo(px - n2x * 5, py - n2y * 5); ctx.quadraticCurveTo(px + bx / l2 * 2, py + by / l2 * 2, px + n2x * 2, py + n2y * 2); }
    ctx.stroke(); }
  if ((m === 'wrap' || m === 'sandal') && !flat) { wraps(ctx, kx, ky, fx, fy, 8.8, O, 0.5, 0.97, 5, back ? '#9a917e' : '#c6bca6'); }
  else if (m === 'boot') { cuff(ctx, kx, ky, fx, fy, 0.54, 11.4, 10.4, bc, O);
    if (!flat && HI) { const sx = kx + bx * 0.54, sy = ky + by * 0.54; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(sx + bx / l2 * 2.6 + n2x * 5.2, sy + by / l2 * 2.6 + n2y * 5.2); ctx.lineTo(sx + bx / l2 * 2.6 - n2x * 5.2, sy + by / l2 * 2.6 - n2y * 5.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,220,0.25)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 0; i < 3; i++) { const u = 0.66 + i * 0.09, px = kx + bx * u - n2x * 3.6, py = ky + by * u - n2y * 3.6; ctx.moveTo(px - n2x * 1.6 - bx / l2 * 1.2, py - n2y * 1.6 - by / l2 * 1.2); ctx.lineTo(px + n2x * 1.6 + bx / l2 * 1.2, py + n2y * 1.6 + by / l2 * 1.2); ctx.moveTo(px - n2x * 1.6 + bx / l2 * 1.2, py - n2y * 1.6 + by / l2 * 1.2); ctx.lineTo(px + n2x * 1.6 - bx / l2 * 1.2, py + n2y * 1.6 - by / l2 * 1.2); } ctx.stroke();
      if (!back) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,240,220,0.18)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(sx + n2x * 3 + bx / l2 * 4, sy + n2y * 3 + by / l2 * 4); ctx.lineTo(fx + n2x * 3 - bx / l2 * 4, fy + n2y * 3 - by / l2 * 4); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } } }
  else if (m === 'greave') { slab(ctx, kx, ky, fx, fy, 0.1, 0.9, 6.4, 5, bc, O);
    if (!flat && (HI || !back)) { slabHL(ctx, 6.4, 5, 0.4, back ? 'rgba(255,248,230,0.18)' : 'rgba(255,248,230,0.42)', 1.3, true); ctx.strokeStyle = 'rgba(8,4,16,0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(SG.sx + SG.dx * 2, SG.sy + SG.dy * 2); ctx.lineTo(SG.ex - SG.dx * 2, SG.ey - SG.dy * 2); ctx.stroke(); }
    // ốp gối
    ctx.fillStyle = bc; ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(kx - (n1x + n2x) * 1.4, ky - (n1y + n2y) * 1.4, 5.6, 6.6, Math.atan2(by, bx), 0, 7); ctx.fill(); ctx.stroke();
    if (!flat && HI) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = back ? 'rgba(255,250,235,0.12)' : 'rgba(255,250,235,0.34)'; ctx.beginPath(); ctx.ellipse(kx - (n1x + n2x) * 2.4 + 1, ky - (n1y + n2y) * 2.4 - 1.6, 2.2, 1.3, 0.4, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; } }
  drawFoot(ctx, fx, fy, m === 'sandal' ? skinC : bc, O, m === 'greave' ? 'sabaton' : m === 'wrap' ? 'tabi' : m, flat, back);
}
function drawFoot(ctx, x, y, c, O, m, flat, back) {
  ctx.fillStyle = c; ctx.strokeStyle = O; ctx.lineWidth = 1.5; ctx.beginPath();
  if (m === 'sandal' || m === 'tabi') { ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 4, y - 4.4); ctx.quadraticCurveTo(x + 12.6, y - 2.6, x + 12.8, y + 1.5); ctx.lineTo(x - 5.6, y + 2); }
  else { ctx.moveTo(x - 5, y - 6); ctx.lineTo(x + 5, y - 5); ctx.quadraticCurveTo(x + 13, y - 3, x + 13, y + 1.5); ctx.lineTo(x - 6, y + 2); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  if (flat) return;
  if (m === 'sandal') { ctx.strokeStyle = '#a8885a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 6, y + 1.6); ctx.lineTo(x + 13, y + 1.6); ctx.stroke(); ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + 2, y - 4.6); ctx.lineTo(x + 6, y + 1); ctx.moveTo(x + 6, y - 3.6); ctx.lineTo(x + 3, y + 1); ctx.stroke(); return; }
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(x - 5.4, y + 1); ctx.lineTo(x + 12.4, y + 0.8); ctx.stroke();
  if (m === 'tabi') { ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x + 8.6, y - 3); ctx.lineTo(x + 9.4, y + 1); ctx.stroke(); }
  else if (m === 'sabaton') { ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x + 3, y - 5.2); ctx.lineTo(x + 3.6, y + 1); ctx.moveTo(x + 7, y - 4.4); ctx.lineTo(x + 7.4, y + 1); ctx.stroke(); if (!HI) return; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = back ? 'rgba(255,250,235,0.14)' : 'rgba(255,250,235,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 4.6, y - 4.4); ctx.quadraticCurveTo(x + 10, y - 3.4, x + 11.6, y - 1); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; return; }
  if (HI) { ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x + 1, y - 4.4); ctx.quadraticCurveTo(x + 8, y - 3.6, x + 11, y - 1.4); ctx.stroke(); }
}

// ---------- quái thú ----------
export function drawBeast(ctx, f, v, time, opt) {
  const sp = f.beast, white = opt && opt.flash === true, hk = flK(opt), C = (c) => (white ? '#fff' : hk ? hitTint(c, hk) : c), O = white ? '#fff' : OUT, s = 1;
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
