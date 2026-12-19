// Chiến Hồn – vẽ nhân vật, quái thú và vũ khí (vector, không ảnh).
import { ragLocal, secondary } from './rag.js';
import { POSE, N, solve, J, lerpP, ease, easeOut, STYLE, follow, castPose, castKey, CAST, CAST_TW, pickVar, track } from './pose.js';
import { SKILL, weaponClass, MOVES } from './data.js';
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
const OUT = '#14101f', OL = 'rgba(20,13,14,0.6)';
// 5 tông da đầu giữ nguyên thứ tự (đấu sĩ máy & NPC chọn theo % 5); thêm tông mới ở cuối
const SKINS = ['#f3d2b5', '#e8b98f', '#c98d63', '#8d5a3b', '#f6e0c8', '#dcae86', '#b27a52', '#6e4430', '#4e3226', '#e9c4a4'];
const HAIRS = ['spiky', 'short', 'tied', 'long', 'mohawk', 'swept'];
const HAIRC = ['#1e1a2a', '#3a2a20', '#f2d16a', '#e8536f', '#ffffff', '#5a8fe0', '#7a4a2a', '#2a2a3a', '#8a2e22', '#b8b2a8', '#c8a46a', '#4a2a3a', '#5a5a52', '#3a4a5a'];
// Tuỳ biến mở rộng (giữ HAIRS cũ cho tương thích; giao diện mới đọc *_ALL + *_NAMES)
const HAIRS_ALL = [...HAIRS, 'topknot', 'undercut', 'ponytail', 'bun', 'braid', 'wild', 'curly', 'dreads', 'shaved', 'bald'];
const HAIR_NAMES = { spiky: ['Dựng', 'Spiky'], short: ['Ngắn', 'Short'], tied: ['Buộc', 'Tied'], long: ['Dài', 'Long'], mohawk: ['Mohawk', 'Mohawk'], swept: ['Vuốt', 'Swept'], topknot: ['Búi Đỉnh', 'Topknot'], undercut: ['Cạo Hai Bên', 'Undercut'], ponytail: ['Đuôi Ngựa', 'Ponytail'], bun: ['Búi Sau', 'Low Bun'], braid: ['Bím', 'Braid'], wild: ['Bờm Rối', 'Wild Mane'], curly: ['Xoăn', 'Curly'], dreads: ['Tết Lọn', 'Locs'], shaved: ['Húi Cua', 'Buzz Cut'], bald: ['Trọc', 'Bald'] };
const BEARDS_ALL = [null, 'stubble', 'mustache', 'goatee', 'chin', 'full', 'fork', 'long'];
const BEARD_NAMES = { none: ['Không', 'None'], stubble: ['Râu Lún Phún', 'Stubble'], mustache: ['Ria Rủ', 'Drooping Mustache'], goatee: ['Râu Dê', 'Goatee'], chin: ['Quai Nón', 'Chinstrap'], full: ['Râu Rậm', 'Full Beard'], fork: ['Râu Tết', 'Braided Beard'], long: ['Râu Dài', 'Sage Beard'] };
const MARKS = [null, 'scar', 'paint', 'tiger', 'tears', 'sigil', 'tattoo', 'patch'];
const MARK_NAMES = { none: ['Không', 'None'], scar: ['Sẹo Mắt', 'Eye Scar'], paint: ['Dải Sơn Mắt', 'Eye Band'], tiger: ['Vằn Hổ', 'Tiger Stripes'], tears: ['Lệ Máu', 'Blood Tears'], sigil: ['Ấn Trán', 'Brow Sigil'], tattoo: ['Hình Xăm', 'Tattoo'], patch: ['Bịt Mắt', 'Eyepatch'] };
const EYES = ['#2a1e1a', '#4a3a2a', '#3a5a7a', '#4a6a3a', '#7a6a4a', '#6a6a78'];
// bộ màu trang phục: áo / quần / khăn / đai (look.outfitC, pantsC, scarf, belt) – tông trầm, không loè loẹt
const OUTFITS = [
  { id: 'ronin', vi: 'Lãng Khách', en: 'Ronin', outfitC: '#3a4058', pantsC: '#22212a', scarf: '#9e1f2a', belt: '#1c1a20' },
  { id: 'monk', vi: 'Thiền Sư', en: 'Monk', outfitC: '#b0702c', pantsC: '#5a3a22', scarf: '#e0d2b0', belt: '#4a2a1a' },
  { id: 'shadow', vi: 'Bóng Đêm', en: 'Shadow', outfitC: '#2a2830', pantsC: '#18171c', scarf: '#5a1a24', belt: '#3a3440' },
  { id: 'snow', vi: 'Tuyết Sơn', en: 'Snowpeak', outfitC: '#d4d2cc', pantsC: '#3a3d48', scarf: '#3a5a8a', belt: '#2a2c34' },
  { id: 'jade', vi: 'Ngọc Bích', en: 'Jade', outfitC: '#3a6a52', pantsC: '#22302a', scarf: '#c8a24a', belt: '#1a2620' },
  { id: 'ember', vi: 'Hoả Ngục', en: 'Ember', outfitC: '#8a2a1e', pantsC: '#2a1c18', scarf: '#e0a03a', belt: '#1a1210' },
  { id: 'dune', vi: 'Cát Bụi', en: 'Dune', outfitC: '#a08a68', pantsC: '#4a3f33', scarf: '#6a2a22', belt: '#3a2a1e' },
  { id: 'royal', vi: 'Hoàng Tộc', en: 'Royal', outfitC: '#4a2a68', pantsC: '#1e1828', scarf: '#d8b45a', belt: '#2a1a10' }
];
export const LOOKS = { SKINS, HAIRS, HAIRC, HAIRS_ALL, HAIR_NAMES, BEARDS: BEARDS_ALL, BEARD_NAMES, MARKS, MARK_NAMES, EYES, OUTFITS };
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
// trộn hai màu hex → hex (có bộ nhớ đệm), dùng để làm màu vải trầm, da thuộc, kim loại
function hx2(c) { c = c.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
const mixCache = new Map();
function mix(a, b, t) { const key = a + b + t; let v = mixCache.get(key); if (v) return v; const A = hx2(a), B = hx2(b); v = '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join(''); mixCache.set(key, v); return v; }
// vải trầm: bớt bão hoà + tối nhẹ (không loè loẹt kiểu đồ chơi)
function mute(c) { if (!c || c[0] !== '#') return c; const key = c + '~'; let v = mixCache.get(key); if (v) return v; const A = hx2(c), l = A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15, mx = Math.max(A[0], A[1], A[2]), mn = Math.min(A[0], A[1], A[2]), sat = mx ? (mx - mn) / mx : 0;
  // vải nhuộm thật: kéo về xám theo độ bão hoà (màu càng chói càng bị dìm), nén độ sáng vào dải trung tính, ngả ấm nhẹ (vải cũ, bụi)
  const k = 0.3 + sat * 0.42, dk = 0.86 - Math.max(0, l - 150) / 255 * 0.3; v = '#' + A.map((x, i) => Math.round(Math.max(0, Math.min(255, ((x + (l - x) * k) * dk) + [3, 1, -3][i]))).toString(16).padStart(2, '0')).join(''); mixCache.set(key, v); return v; }
// tóc thật: màu nhuộm chói bị dìm mạnh hơn vải (tóc hồng/xanh vẫn nhận ra nhưng như tóc nhuộm, không như nhựa)
// da thật: bớt hồng/bão hoà, hạ sáng nhẹ (da dưới nắng, không như sơn búp bê)
function skinTone(c) { if (!c || c[0] !== '#') return c; const key = c + '%'; let v = mixCache.get(key); if (v) return v; const A = hx2(c), l = A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15;
  v = '#' + A.map((x, i) => Math.round(Math.max(0, Math.min(255, (x + (l - x) * 0.14) * 0.93 + [2, 0, -3][i]))).toString(16).padStart(2, '0')).join(''); mixCache.set(key, v); return v; }
function hairTone(c) { if (!c || c[0] !== '#') return c; const key = c + '^'; let v = mixCache.get(key); if (v) return v; const A = hx2(c), l = A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15, mx = Math.max(A[0], A[1], A[2]), mn = Math.min(A[0], A[1], A[2]), sat = mx ? (mx - mn) / mx : 0;
  const k = 0.25 + sat * 0.4, dk = 0.9 - Math.max(0, l - 170) / 255 * 0.25; v = '#' + A.map((x) => Math.round(Math.max(0, Math.min(255, (x + (l - x) * k) * dk))).toString(16).padStart(2, '0')).join(''); mixCache.set(key, v); return v; }
// đấu sĩ máy: kiểu tóc đời thường của võ sĩ (cắt ngắn, buộc sau, búi đỉnh…); tóc dựng/mohawk chỉ còn là lựa chọn của người chơi
const HAIRS_AI = ['short', 'tied', 'topknot', 'long', 'shaved', 'swept', 'topknot', 'shaved', 'braid', 'ponytail', 'short', 'topknot', 'undercut', 'ponytail', 'bun', 'curly', 'dreads', 'bald', 'undercut', 'bun', 'tied', 'short', 'wild'];
const HAIRC_AI = ['#1a1614', '#2e221a', '#221e1e', '#5a3a24', '#a8a49c', '#161414', '#4a3022', '#6e6a64', '#6a2e1e', '#2a2018', '#3a2a20', '#8a847a', '#1e1a18', '#4a3a2a'];
const MARKS_AI = [null, null, null, null, null, 'tiger', 'tears', 'sigil', 'tattoo', 'patch', null, null, 'tattoo', null];
const PANTS = ['#2a2830', '#3a3226', '#262a2e', '#352a28', '#2c3128', '#1e1e22', '#463c32', '#302e32'];
const BEARDS = [null, null, 'stubble', 'goatee', 'full', 'mustache', null, 'stubble', 'full', null, 'chin', 'fork', 'long', null];
const BODY_AI = ['gi', 'gi', 'vest', 'coat', 'leather', 'bare', 'gi', 'leather', 'coat', 'bare', 'mail'];
const HEAD_AI = [null, null, null, null, null, 'cowl', 'mask', 'band', 'helm', 'conical', 'wrap', null, 'cowl', 'wrap'];
const BODY_BOSS = ['plate', 'mail', 'coat', 'leather', 'bare', 'plate'];
const HEAD_BOSS = ['helm', 'oni', 'cowl', 'horns', null, 'oni', 'helm'];
export function lookFor(f) {
  if (f.look) return f.look;
  const h = hash(f.name || f.id);
  return { skin: SKINS[h % 9], hair: HAIRS_AI[(h >>> 3) % HAIRS_AI.length], hairC: HAIRC_AI[(h >>> 7) % HAIRC_AI.length], outfit: f.col, pants: PANTS[(h >>> 11) % PANTS.length] };
}
// nét riêng từng đấu sĩ máy (theo tên): râu, sẹo, vẽ mặt, vóc người, trang phục & mũ khi không mặc giáp
const extCache = new WeakMap();
function extOf(f) {
  let e = extCache.get(f); if (e && e.n === f.name) return e;
  // hình xem trước ở màn Trang bị ('pv', 'pvface') là người chơi dù fighter() mặc định ctrl = 'ai'
  const h = hash((f.name || f.id || '') + '#'), ai = f.ctrl === 'ai' && !f.dummy && f.name !== 'pv' && f.name !== 'pvface', boss = ai && f.boss;
  e = { n: f.name, beard: ai ? BEARDS[h % BEARDS.length] : null, scar: ai && (h >>> 4) % 5 === 0, paint: ai && (h >>> 7) % 7 === 0 ? ((h >>> 9) % 2 ? '#8a1a1a' : '#1a1418') : null, mark: null,
    boss, build: ai ? 0.94 + ((h >>> 12) % 5) * 0.035 + (boss ? 0.06 : 0) : 1, body: null, head: undefined, under: ['#3a3430', '#2a2c34', '#4a3a2c', '#2e2a26'][(h >>> 15) % 4] };
  if (ai) { e.mark = e.scar ? 'scar' : e.paint ? 'paint' : MARKS_AI[(h >>> 23) % MARKS_AI.length]; e.body = boss ? BODY_BOSS[(h >>> 17) % BODY_BOSS.length] : BODY_AI[(h >>> 17) % BODY_AI.length]; e.head = boss ? HEAD_BOSS[(h >>> 21) % HEAD_BOSS.length] : HEAD_AI[(h >>> 21) % HEAD_AI.length]; }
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
  const bf = (heavy ? 0.24 : fist ? 0.34 : 0.28) * pers, br = Math.sin(T * bf * 2 * Math.PI), bounce = fist ? 0.5 + 0.5 * Math.sin(T * 2 * Math.PI * 0.9) : 0;
  out.set(g); const d = (br + 1) * (heavy ? 1.2 : 0.9) + bounce * 1.1;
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
// chân trụ: 8 = chân sau (mặc định), 6 = chân trước (đá bằng chân sau), -1 = không bám (đòn bay / xoay người / trượt)
const PLANT = { rhKick: 6, spinKick: -1, heelFin: -1, riseKick: -1, flyKick: -1, slide: -1, rise: -1, wakeRoll: -1 };
function plantStart(f, v) { v.plant = null; const m = f.mv; if (!f.ground || f.beast || f.fly || !m || m.dive) return; const li = PLANT[m.id] != null ? PLANT[m.id] : 8; if (li < 0) return;
  solve(v.p); v.plI = li; v.plant = (f.x || 0) + (J[li === 6 ? 16 : 20] + (v.lunge || 0)) * (f.sc || 1) * f.face; v.plantW = 0; }
function applyPlant(f, v, dt) {
  const m = f.mv; if (f.st !== 'atk' || !m || v.plant == null || !f.ground) { v.plant = null; return; }
  const rec = v.rec || m.a1, w = f.t < rec ? 1 : 1 - ease((f.t - rec) / Math.max(0.01, m.dur - rec)); if (w <= 0) return;
  v.plantW = Math.min(w, (v.plantW || 0) + dt / 0.05); const p = v.p, sc = (f.sc || 1) * f.face;
  const li = v.plI || 8, fr = li === 6;
  solve(p); const G = Math.max(J[17], J[21]), hx = J[0] + (fr ? 3 : -3), dy = G - J[1]; if (dy > 78 || dy < 30) return;
  let bx = (v.plant - (f.x || 0)) / sc - (v.lunge || 0); const lim = Math.sqrt(78 * 78 - dy * dy);
  if (fr) { if (bx - hx < -lim * 0.55) bx = hx - lim * 0.55; if (bx - hx > lim) { bx = hx + lim; v.plant = (f.x || 0) + (bx + (v.lunge || 0)) * sc; } }
  else { if (bx - hx > lim * 0.55) bx = hx + lim * 0.55; if (bx - hx < -lim) { bx = hx - lim; v.plant = (f.x || 0) + (bx + (v.lunge || 0)) * sc; } }
  legIK(PLK, li, bx - hx, dy); const k = v.plantW; p[li] += (PLK[li] - p[li]) * k; p[li + 1] += (PLK[li + 1] - p[li + 1]) * k; }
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
  // chân chống phải với tới hai đầu sải bước mà không duỗi quá (duỗi quá → bàn chân bị kéo trượt): hạ hông vừa đủ, gối luôn hơi chùng
  out[10] = Math.max(out[10], 80 - Math.sqrt(78.5 * 78.5 - S * S * 0.25));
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
    else { out[1] += 16 * k; out[0] -= 10 * k; out[2] -= 6 * k; out[3] += 10 * k; out[4] -= 14 * k; out[5] -= 10 * k; out[11] += 10 * k; out[6] -= 4 * k; out[7] -= 2 * k; out[8] -= 4 * k; out[10] += 2 * k; }
    return 70; }
  const H = !back ? POSE.hitBack : s >= 0.72 ? POSE.stagger : v.hitV ? POSE.hitGut : POSE.hit;
  lerpP(out, g, H, e * (0.75 + 0.25 * s));
  // tay vẫn nắm chặt vũ khí: góc vũ khí đi theo cẳng tay (không văng lưỡi ra ngang)
  out[11] = out[3] + (g[11] - g[3]) + 12 * e;
  // gối khuỵu đỡ lực theo lực đòn, hông hạ
  out[10] += 4 * s * e; out[6] += 6 * s * e; out[7] -= 4 * s * e;
  // lùi chân: chân sau lùi chống, chân trước kéo lê theo – chỉ khi đứng đất và đòn đủ nặng
  if (back && f.ground && s >= 0.55) {
    // bước 1: chân sau lùi đón lực (nhấc gót, đặt xuống); bước 2: chân trước kéo về theo – thế đứng hẹp lại, trọng tâm dồn về sau rồi lấy lại
    const p1 = ease(clamp01((t - 0.02) / 0.13)), p2 = ease(clamp01((t - 0.12) / 0.16)), b1 = Math.sin(Math.PI * p1), b2 = Math.sin(Math.PI * p2), q = 0.6 + 0.5 * s;
    out[8] -= (8 * p1 * e + 4 * b1) * q; out[9] -= (8 * p1 * e + 12 * b1) * q; out[6] -= (10 * p2 * e - 10 * b2) * q; out[7] -= (8 * p2 * e + 12 * b2) * q; }
  return 46;
}
// ---------- đòn đặc biệt: nội suy theo chuỗi khung (pose.js TRK) ----------
const TKA = new Float32Array(N), TKB = new Float32Array(N);
const KEZ = { e: ease, o: outQ, l: (u) => u };
// góc vũ khí của một khung theo cách cầm (wp)
function kW(k, P, g) { return k.wp === 'rel' ? P[3] + (g[11] - g[3]) : k.wp === 'fore' ? P[3] : k.wp === 'pick' && !k.g ? P[3] - 90 : k.wp === 'pick' ? g[11] : P[11]; }
// thời điểm của khung: phần trước a1 co giãn theo tốc độ vũ khí, phần thu đòn giãn theo thời lượng thật (vũ khí nặng thu lâu hơn – logic.js startMove)
function kT(v, m, u) { const n = v.tkA1n; return u <= n ? u / n * m.a1 : m.a1 + (u - n) / (1 - n) * (m.dur - m.a1); }
function trackSetup(f, v, m, K) { const b = MOVES[m.id]; v.tkA1n = b ? b.a[1] / b.dur : m.a1 / m.dur; let ts = 0, rec = m.a1;
  for (let i = 0; i < K.length; i++) if (kT(v, m, K[i].u) >= m.a0 - 1e-4) { ts = i ? kT(v, m, K[i - 1].u) : 0; break; }
  for (let i = 0; i < K.length; i++) if (kT(v, m, K[i].u) > m.a1 + 1e-4) { rec = kT(v, m, K[i].u); break; }
  v.tkTs = ts; v.tkRec = rec; v.tkL0 = v.lunge || 0; v.tkW0 = v.twist || 0;
  // đòn lướt xa / trên không: chân không bám đất tại chỗ
  if (m.id === 'iai' || m.id === 'backstab' || m.id === 'poke' || m.id === 'crush' || m.id === 'grab' || m.id === 'grabT') v.plant = null; }
function trackPose(f, v, m, K, t, out, g, heavyW, wpn) {
  let i = 0; while (i < K.length && t >= kT(v, m, K[i].u)) i++;
  const org = v.org || g;
  if (i >= K.length) { const k = K[K.length - 1], P = k.g ? g : k.p; out.set(P); out[11] = kW(k, P, g); v.lungeT = k.L; v.twT = k.tw; if (k.sp) v.tw = k.sp; return; }
  const kb = K[i], ka = i ? K[i - 1] : null, uA = ka ? kT(v, m, ka.u) : 0, s = clamp01((t - uA) / Math.max(0.005, kT(v, m, kb.u) - uA)), fn = KEZ[kb.e] || ease;
  const A = ka ? (ka.g ? g : ka.p) : org, B = kb.g ? g : kb.p;
  chain(out, A, B, s, fn);
  const wA = ka ? kW(ka, A, g) : org[11], wB0 = kW(kb, B, g); let dW = wB0 - wA;
  if (!ka || kb.g) { dW = wrapA(dW); if (kb.g && heavyW && dW < -120) dW += 360; }
  const wl = clamp01((s - LAG[11]) / (1 - LAG[11])); out[11] = wA + dW * (kb.e === 'o' && wpn ? accW(wl) : fn(wl));
  const e = fn(s), L0 = ka ? ka.L : v.tkL0, W0 = ka ? ka.tw : v.tkW0;
  v.lungeT = L0 + (kb.L - L0) * e; v.twT = W0 + (kb.tw - W0) * e;
  // xoay người quanh trục dọc (đòn xoay thật): scene.js vẽ theo v.tw
  const s0 = ka && ka.sp || 0; if (s0 || kb.sp) v.tw = s0 + ((kb.sp || 0) - s0) * e;
  const h0 = ka ? ka.hop : 0; if (f.ground && (h0 || kb.hop)) v.hop = h0 + (kb.hop - h0) * e;
  // đứng lặng sau nhát bạt đao: run rất nhẹ, như nín thở
  if (kb.trem) { const n = Math.sin(t * 31 + v.seed) * 0.6; out[2] += n; out[3] += n * 1.4; out[11] += n * 1.6; out[1] += n * 0.4; } }
// thế bạt đao (đao trong vỏ) – gồng đòn nặng của nhóm đao dần thu về thế này
let IAI0 = null;
function iaiCoil(out, q) { if (!IAI0) IAI0 = track('iai', 'd')[0].p; const k = ease(clamp01((q - 0.25) / 0.6)); if (k <= 0) return;
  for (let i = 0; i < 11; i++) out[i] += (IAI0[i] - out[i]) * k; out[11] += wrapA(IAI0[11] - out[11]) * k; }
// đòn chân: tay cầm vũ khí theo nhóm – võ tay giữ thế quyền theo khung; vũ khí một tay: tay vũ khí giữ thế thủ, tay sau vung giữ thăng bằng;
// vũ khí hai tay / súng / khiên: ôm vũ khí sát người (dựng đứng trước vai), cả hai tay theo thân
const CARRY = { katana: P13([16, -2, 22, 158, 12, 150, 0, 0, 0, 0, 0, 172, 0]), great: P13([16, -2, 18, 160, 8, 152, 0, 0, 0, 0, 0, 176, 0]), pole: P13([16, -2, 26, 150, 10, 128, 0, 0, 0, 0, 0, 172, 0]),
  gun: P13([10, 0, 26, 150, 14, 140, 0, 0, 0, 0, 0, 150, 0]), rifle: P13([10, 0, 24, 140, 30, 116, 0, 0, 0, 0, 0, 140, 0]) };
function P13(a) { return Float32Array.from(a); }
function armCat(f) { const w = f.w, d = w.draw || {}, s = styleOf(f);
  if (w.kind === 'gun') return d.t === 'bow' || d.t === 'xbow' || d.t === 'none' ? 'one' : 'two';
  if (w.g === 'hand') return 'fist'; if (d.shield) return 'shield';
  return !d.twin && (w.g === 'heavy' || d.t === 'pole' || d.t === 'bat' || s === 'katana' || s === 'great') ? 'two' : 'one'; }
function carryOf(f, g) { const w = f.w, d = w.draw || {}, s = styleOf(f);
  if (w.kind === 'gun') return d.t === 'bow' || d.t === 'xbow' || d.t === 'none' ? g : rifle(d) ? CARRY.rifle : CARRY.gun;
  if (w.g === 'heavy') return g; if (s === 'katana' || s === 'great') return CARRY[s]; if (d.t === 'pole' || d.t === 'bat') return CARRY.pole; return g; }
function kickArms(f, v, m, K, t, out, g) {
  const cat = armCat(f); if (cat === 'fist') { out[11] = out[3] + (g[11] - g[3]); return; }
  const c = carryOf(f, g), n = K.length, t0 = kT(v, m, K[0].u), tl = n > 1 ? kT(v, m, K[n - 2].u) : 0, te = kT(v, m, K[n - 1].u);
  const cw = Math.min(ease(clamp01(t / Math.max(0.01, t0))), K[n - 1].g && t > tl ? 1 - ease(clamp01((t - tl) / Math.max(0.01, te - tl))) : 1);
  const d = -(out[0] - c[0]) * 0.7; // tay bám theo thân khi ngả người
  const a = (i, x) => { out[i] += (x - out[i]) * cw; };
  a(2, c[2] + d); a(3, c[3] + d); out[11] += (c[11] + d - out[11]) * cw;
  if (cat !== 'one') { a(4, c[4] + d); a(5, c[5] + d); } }
// sổ đấu sĩ đang vẽ (để biết đòn cao của đối thủ vừa bay qua đầu người đang ngồi – lách đầu)
const REG = new Map();
const CRL = Float32Array.from([0, 0, 0, 0, 0, 0, 80, -12, 24, -78, 0, 0, 0]);
// thế đỡ thấp theo cách cầm: [tayTrước trên, dưới, tay sau trên, dưới, góc vũ khí] – lưỡi/cán chúc xuống chắn trước ống chân
const LOWG = { one: [40, 112, 30, 140, 22], two: [44, 92, 36, 86, 26], fist: [44, 84, 34, 92, null], shield: [30, 150, 46, 66, 130], gun: [48, 84, 40, 88, 64] };
function crouchPose(f, v, out, dt, blk, k) {
  v.crW = Math.min(1, (v.crW || 0) + dt / 0.12); const s = styleOf(f), cat = f.w.kind === 'gun' ? 'gun' : armCat(f);
  // chân: gối trước gập sâu, gối sau gần chạm đất, gót sau nhón; thân đổ tới che bụng
  out[6] = CRL[6]; out[7] = CRL[7]; out[8] = CRL[8]; out[9] = CRL[9];
  if (Math.abs(f.vx) > 15) { const q = Math.sin((v.clk || 0) * 9) * 7; out[6] += q; out[7] += q * 0.6; out[8] -= q; out[9] -= q * 0.4; }
  out[0] += 8; out[1] += 2;
  if (blk) { const L = LOWG[cat === 'one' && s === 'dagger' ? 'fist' : cat] || LOWG.one, g3 = out[3]; out[2] = L[0]; out[3] = L[1]; out[4] = L[2]; out[5] = L[3]; out[0] += 6;
    out[11] = L[4] == null ? out[11] + (out[3] - g3) : L[4]; if (v.bk > 0) { const q = v.bk / 0.14; out[0] -= 6 * q; out[2] -= 6 * q; out[11] -= 8 * q; } }
  out[10] = 0; out[10] -= solve(out);
  // đòn cao lướt qua đầu: rụt cổ, cúi thấp thêm rồi trở lại
  for (const g of REG.values()) { const m = g.mv; if (g !== f && g.st === 'atk' && m && m.ducked && v.dkM !== m && g.team !== f.team && Math.abs(g.x - f.x) < 260) { v.dkM = m; v.duckT = 0.32; } }
  if (v.duckT > 0) { const u = 1 - v.duckT / 0.32, e = u < 0.25 ? easeOut(u / 0.25) : 1 - ease((u - 0.25) / 0.75); out[0] += 12 * e; out[1] += 16 * e; out[2] += 8 * e; out[4] += 8 * e; v.twT = -0.2 * e; return 70; }
  return blk ? 24 : 18; }
// lăn dậy (đang nằm + né): lùi – lăn ngửa qua vai ra sau, gối ôm ngực, kết thúc ở thế ngồi thủ; tới – cuộn người bật ngồi dậy, trượt tới
const BALL = Float32Array.from([40, 10, 60, 150, 50, 150, 118, -20, 104, -30, 0, 120, 0]);
function wakeRoll(f, v, out) {
  const u = clamp01(f.t / 0.3), back = f.dodgeDir !== f.face, g = guardPose(f);
  lerpP(out, POSE.down, BALL, easeOut(clamp01(u / 0.25))); out[12] = 0;
  if (u > 0.62) { TMPP.set(g); for (let i = 6; i < 10; i++) TMPP[i] = CRL[i]; TMPP[0] = g[0] + 14; TMPP[10] = 0; TMPP[10] -= solve(TMPP); TMPP[11] = g[11]; lerpP(out, out, TMPP, ease((u - 0.62) / 0.38)); }
  out[11] = wrapA(out[11] - g[11]) + g[11];
  out[12] = back ? -90 - 270 * ease(clamp01(u / 0.85)) : -90 + 90 * ease(clamp01(u / 0.7));
  v.pivY = -20 - 26 * Math.sin(Math.PI * Math.min(1, u * 1.1)); v.pivK = ease(clamp01((u - 0.7) / 0.3)); v.plant = null;
  return 45; }
// bật dậy nhanh: co gối, lăn nghiêng lên một gối, tay chống đất → bật đứng vào thế thủ
const QRK = Float32Array.from([30, 4, 60, 40, 40, 30, 96, -10, 30, -86, 0, 110, 0]);
function quickRise(f, v, out) {
  const u = clamp01((f.t - 0.12) / 0.23), g = guardPose(f);
  if (!QRK.ok) { QRK.ok = 1; QRK[10] -= solve(QRK); }
  if (u < 0.45) { lerpP(out, BALL, QRK, ease(u / 0.45)); out[12] = -90 + 90 * easeOut(u / 0.45); }
  else { lerpP(out, QRK, g, ease((u - 0.45) / 0.55)); out[12] = 0; }
  out[11] = g[11] + wrapA(out[11] - g[11]);
  if (u < 0.45) { v.pivY = -22 - 10 * u / 0.45; v.pivK = ease(clamp01(u / 0.45)); }
  return 45; }
// đứng dậy thường: từ nằm ngửa co gối, lật nghiêng ngồi dậy (thân cuộn, tay chống) → lên một gối → đẩy chân trụ đứng vào thế thủ (trọng tâm đổ tới rồi mới thẳng người)
function getUp(f, v, out) {
  const u = clamp01(f.t / 0.35), g = guardPose(f);
  if (!QRK.ok) { QRK.ok = 1; QRK[10] -= solve(QRK); }
  if (u < 0.34) { const e = ease(u / 0.34); lerpP(out, POSE.down, BALL, e); out[12] = -90 + 48 * e; v.pivY = -12 - 10 * e; v.pivK = 0; }
  else if (u < 0.66) { const e = ease((u - 0.34) / 0.32); lerpP(out, BALL, QRK, e); out[12] = -42 + 42 * e; v.pivY = -22; v.pivK = e; }
  else { const e = ease((u - 0.66) / 0.34); lerpP(out, QRK, g, e); out[12] = 0; out[0] += 10 * Math.sin(Math.PI * e); out[1] -= 6 * Math.sin(Math.PI * e); }
  out[11] = g[11] + wrapA(out[11] - g[11]);
  return 55; }
export function targetPose(f, v, dt) {
  const out = v.tgt, st = f.st;
  v.tw = null; v.hop = 0; v.twT = 0; v.lungeT = 0;
  // nhận diện đòn mới trúng (kể cả trúng liên tiếp khi đang choáng): loại phản ứng, lực, hướng
  if (st === 'hit' && (v.hs !== 'hit' || f.t < (v.hT || 0))) {
    v.hk = v.hs === 'block' && f.stun >= 1 ? 'gb' : v.hs === 'atk' && (f.parried || (Math.abs(f.stun - 0.7) < 1e-4 && f.vx * f.face < -100)) ? 'par' : '';
    v.hS = clamp01(Math.max((f.stun - 0.2) / 0.45, (Math.abs(f.vx) - 120) / 400)); v.hB = Math.abs(f.vx) > 20 ? f.vx * f.face < 0 : v.hitDir ? v.hitDir !== f.face : true; v.hitV = Math.random() < 0.4 ? 1 : 0; v.hImp = v.hk ? 0 : 1; }
  if (st === 'getup' && v.hs !== 'getup') v.qr = v.hs === 'down' && f.t > 0.08 ? 1 : 0; // bật dậy nhanh (logic đặt f.t = 0.12)
  v.hT = f.t; if (v.hs !== st) v.hs0 = v.hs; v.hs = st; v.pivY = null;
  if (f.wallT && !v.wallP && st === 'hit') v.wallS = 0.3; v.wallP = f.wallT;
  if ((f.parries || 0) > (v.par0 || 0)) v.parT = 0.3; v.par0 = f.parries || 0;
  const airNow = !f.ground && !f.fly; if (airNow && !v.inAir) { v.jo = st === 'air' && f.vx * f.face > 250 && f.vy < -300 && !f.beast ? f.face : 0; v.joV = -f.vy; v.joP = 0; } if (!airNow || st !== 'air') v.jo = 0; v.inAir = airNow;
  let k = 22;
  if (f.dead) { lerpP(out, POSE.down, POSE.down, 0); k = 10; }
  else if (st === 'atk' && f.mv) {
    const m = f.mv, t = f.t;
    // đòn mới: chụp tư thế hiện tại làm điểm khởi lấy đà (nối liền từ thế thủ / chạy / đỡ / theo đà đòn trước – không giật về thế thủ rồi mới vung)
    const trk = f.beast || (f.w.kind === 'gun' && !m.leg) ? null : track(m.id, f.w.kind === 'gun' ? 'gun' : styleOf(f));
    if (v.mvRef !== m || t < v.lastT) { v.mvRef = m; v.vr = trk || f.beast || f.w.kind === 'gun' ? null : pickVar(m.pose, f.w.g === 'hand', Math.random()); (v.org || (v.org = new Float32Array(N))).set(v.p); v.org[12] = 0; plantStart(f, v); if (trk) trackSetup(f, v, m, trk); }
    v.lastT = t;
    if (trk) { const g = guardPose(f), heavyW = f.w.g === 'heavy' || styleOf(f) === 'great'; trackPose(f, v, m, trk, t, out, g, heavyW, f.w.g !== 'hand' && f.w.kind !== 'gun'); if (m.leg && !f.beast) kickArms(f, v, m, trk, t, out, g); v.ts = v.tkTs; v.rec = v.tkRec; k = 80; } else {
    const vr = v.vr, st3 = STYLE[styleOf(f)], tri = vr ? vr.tri : st3 && st3[m.pose], pp = tri || POSE[m.pose] || POSE.punch, fo = tri ? tri[2] : follow(pp);
    const a0 = m.a0, a1 = m.a1, rec = a1 + (m.dur - a1) * 0.38, g = guardPose(f), wpn = f.w.kind !== 'gun' && f.w.g !== 'hand', heavyW = f.w.g === 'heavy' || styleOf(f) === 'great';
    // khung giờ hình ảnh khớp khung trúng đòn: lấy đà [0,ts) → vung [ts,a0) chạm đích đúng lúc a0 (lúc sát thương được tính) → xuyên qua [a0,a1) → theo đà → thu về
    let S = Math.min(0.15, Math.max(0.38 * a0, 0.03)); if (m.chgOk) S = Math.min(S, 0.39 * a0); S = Math.min(S, a0); const ts = a0 - S; v.ts = ts; v.rec = rec;
    // gồng đòn nặng (giữ phím): siết thêm đà, run tay theo lực gồng
    if (m.chgOk && f.chgT > 0 && f.in && f.in.hvyH && t <= a0 * 0.6 + 1e-4) v.chgM = m;
    const coiled = v.chgM === m, kat = coiled && f.ground && weaponClass(f.w) === 'katana';
    const o = v.org || g, dW = pp[0][11] - o[11], dWs = Math.abs(dW) > 200 ? wrapA(dW) : dW;
    if (coiled && t < ts) { const q = Math.min(1, (f.chgT || 0) / 0.6), n = Math.sin(performance.now() / 1000 * 57 + v.seed) * (0.6 + q) * (m.full ? 1.4 : 1);
      for (let i = 0; i < N; i++) out[i] = pp[0][i] + (i <= 5 || i === 0 ? (pp[0][i] - g[i]) * 0.14 * q : 0);
      out[11] = o[11] + dWs * (1 + 0.12 * q); out[10] += 5 * q; out[6] += 6 * q; out[7] -= 7 * q; out[8] += 5 * q; out[9] -= 6 * q; out[1] += 4 * q;
      if (kat) iaiCoil(out, q);
      out[2] += n * 1.6; out[4] -= n * 1.4; out[3] += n * 2; out[11] += n * 2.4; out[0] += n * 0.5; k = 34; }
    else if (t < ts) { const u = Math.min(1, t / Math.max(0.01, ts) * 1.2); chain(out, o, pp[0], u, ease); if (wpn) out[11] = o[11] + dWs * ease(u) + dWs * 0.1 * Math.sin(Math.PI * Math.min(1, t / Math.max(0.01, ts))); else out[11] = o[11] + dWs * ease(u); }
    else if (t < a0) { const us = (t - ts) / S; let src = pp[0];
      if (coiled) { const q = Math.min(1, (f.chgT || 0) / 0.6); for (let i = 0; i < N; i++) TMPP[i] = pp[0][i] + (i <= 5 ? (pp[0][i] - g[i]) * 0.14 * q : 0); TMPP[10] += 5 * q; if (kat) { TMPP[11] = o[11] + dWs * (1 + 0.12 * q); TMPP[6] += 6 * q; TMPP[7] -= 7 * q; TMPP[8] += 5 * q; TMPP[9] -= 6 * q; TMPP[1] += 4 * q; iaiCoil(TMPP, q); } src = TMPP; }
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
    }
  } else if (st === 'block') { blockPose(f, out); k = 40; if (v.bk > 0) { const q = v.bk / 0.14; out[0] -= 8 * q; out[2] -= 10 * q; out[4] -= 8 * q; out[1] += 6 * q; out[11] -= 6 * q; }
    if (Math.abs(f.vx) > 15) { gait(f, v, TMPP, dt, POSE.block, true); for (let i = 6; i <= 10; i++) out[i] = TMPP[i]; }
    // gạt đỡ đúng lúc: hất vũ khí đối thủ lệch ra, nhích chân tới
    if (v.parT > 0) { const u = 1 - v.parT / 0.3, e = u < 0.22 ? easeOut(u / 0.22) : 1 - ease((u - 0.22) / 0.78); lerpP(out, out, POSE.parry, e); v.lungeT = 7 * e; k = 90; } }
  else if (st === 'hit') { const g = guardPose(f);
    if (f.air && !f.ground) { lerpP(out, POSE.hit, POSE.fall, 0.5); k = 40; } else k = hitPose(f, v, out, g);
    v.twT = v.hk ? 0 : v.hitV ? 0.3 : -0.35 * (0.5 + (v.hS || 0));
    if (v.wallS > 0) { const u = 1 - v.wallS / 0.3, e = u < 0.18 ? u / 0.18 : 1 - ease((u - 0.18) / 0.82); lerpP(out, out, POSE.wallSplat, e); out[1] += Math.sin(u * Math.PI * 2) * 10 * e; k = 90; } }
  else if (st === 'down') { out.set(POSE.down); k = 18; }
  else if (st === 'getup' && v.qr) k = quickRise(f, v, out);
  else if (st === 'getup') k = getUp(f, v, out);
  else if (st === 'dodge' && f.wakeRoll) k = wakeRoll(f, v, out);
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
    out[11] += wrapA(guardPose(f)[11] - POSE.guard[11]); // giữ cách cầm của thế thủ (dao cầm ngược, búa vác vai…)
    // nhảy vượt qua đầu (đà chạy mạnh): ôm gối lộn một vòng trên không, mở người trước khi chạm đất
    if (v.jo) { v.joP = Math.max(v.joP, clamp01((f.vy + v.joV) / (2 * v.joV))); const u = clamp01((v.joP - 0.06) / 0.74), tk = Math.sin(Math.PI * Math.min(1, u * 1.05));
      lerpP(out, out, POSE.jumpOver, tk); out[12] = 360 * ease(u) * v.jo * f.face; k = 40; } }
  else if (st === 'run') { gait(f, v, out, dt, guardPose(f), false); v.runBl = Math.min(1, (v.runBl || 0) + dt / 0.15); k = 26; }
  else { k = idlePose(f, v, out, dt); }
  // ngồi thủ / ngồi đỡ thấp: hạ dần (stepPose làm mượt), lách đầu khi đòn cao bay qua
  if (f.crouch && f.ground && !f.dead && (st === 'idle' || st === 'block' || st === 'run')) k = crouchPose(f, v, out, dt, st === 'block', k); else v.crW = 0;
  if (st !== 'run') v.runBl = 0;
  if (f.ground && !f.dead && (st === 'run' || st === 'idle')) {
    // bước lướt: hạ thấp, đổ người theo hướng lướt, tay giữ thế thủ gọn (không vung như chạy)
    if (f.stepT > 0) { const e = clamp01(1 - f.stepT / 0.2), w = Math.min(1, e / 0.25, f.stepT / 0.06), fw = (f.stepDir || f.face) === f.face, S = fw ? POSE.stepF : POSE.stepB, g = guardPose(f);
      out[0] += (S[0] - out[0]) * w; out[1] += (S[1] - out[1]) * w; for (let i = 6; i <= 10; i++) out[i] += (S[i] - out[i]) * w;
      for (let i = 2; i <= 5; i++) out[i] += (g[i] - out[i]) * w; out[11] += wrapA(g[11] - out[11]) * w; v.twT = (fw ? 0.3 : -0.25) * w; v.runBl = 0; k = Math.max(k, 50); }
    // chạm đất mạnh (landT): khuỵu đỡ lực, hạ tay, rồi đứng lên
    if (f.landT > 0) { const w = Math.min(1, f.landT / 0.08), S = POSE.landC;
      for (let i = 6; i <= 10; i++) out[i] += (S[i] - out[i]) * w; out[0] += (S[0] - out[0]) * w * 0.7; out[1] -= 4 * w; out[2] -= 10 * w; out[4] -= 8 * w; out[3] -= 6 * w; out[5] -= 6 * w; v.runBl = 0; k = Math.max(k, 36); } }
  if (v.rel > 0 && st !== 'cast') { v.rel -= dt; if (st === 'chan') v.rel = 0.3; else if (st === 'idle' || st === 'run' || st === 'air') { const r = Math.min(1, v.rel / 0.3), rp = v.relP;
      // nhả thế xuất chiêu: tay đi đường ngắn nhất về thế thủ (tay vung ra sau qua đầu thì hạ về phía sau, không quét vòng qua trước mặt)
      for (let i = 0; i < N; i++) if (i !== 2 && i !== 3 && i !== 4 && i !== 5) out[i] += (rp[i] - out[i]) * r;
      for (let i = 2; i <= 4; i += 2) { const sh = 360 * Math.round((rp[i] - out[i]) / 360); out[i] += (rp[i] - sh - out[i]) * r; out[i + 1] += (rp[i + 1] - sh - out[i + 1]) * r; }
      v.twT = (v.relTw || 0) * r; k = Math.max(k, 24); } else v.rel = 0; }
  return k;
}
// tỉ lệ tần số lò xo theo khớp: [nghiêng, đầu, tayT trên, tayT dưới, tayS trên, tayS dưới, đùiT, cẳngT, đùiS, cẳngS, hạ hông, vũ khí, xoay]
const SPM = Float32Array.from([0.88, 0.7, 0.8, 0.68, 0.78, 0.66, 1.3, 1.3, 1.3, 1.3, 1.25, 0.6, 1]);
// khi ra đòn: chuỗi động lực đã nằm trong đích (chain/LAG) – lò xo cứng hơn, chênh lệch ít hơn để không mất biên độ vung
const SPA = Float32Array.from([1, 0.9, 1, 0.92, 1, 0.92, 1.3, 1.3, 1.3, 1.3, 1.25, 0.88, 1]);
// xung lực trúng đòn: đầu giật, thân bật, tay văng, vũ khí lệch – lò xo kéo về (giảm chấn tới hạn, không nảy)
function applyHitImpulse(v, pv) { const s = 0.45 + (v.hS || 0) * 0.9, b = v.hB === false ? -1 : 1, g = v.hitV ? 1 : 0;
  pv[0] += (g ? 160 : -230 * b) * s; pv[1] += (g ? -120 : 340 * b) * s; pv[2] -= 140 * s; pv[3] -= 170 * s; pv[4] -= 190 * s; pv[5] -= 220 * s;
  pv[10] += 50 * s; pv[11] += 260 * s * (v.seed % 2 > 1 ? 1 : -1); pv[6] -= 40 * s * b; pv[8] -= 30 * s * b; }
export function stepPose(f, v, dt) {
  roster(f, performance.now()); if (!f.beast) { if (REG.size > 64) REG.clear(); REG.set(f.id, f); }
  const k0 = targetPose(f, v, dt), p = v.p, t = v.tgt;
  // vào trạng thái mới: tốc độ bám tăng dần trong ~60 ms (không giật tư thế ở khung đầu); trúng đòn thì bật ngay
  if (f.st !== v.rs) { v.rs = f.st; v.rsT = 0; } else v.rsT = (v.rsT || 0) + dt;
  // ngồi xuống / đứng lên (cùng trạng thái): hạ/nâng người mượt, không giật ở khung đầu
  if (!!f.crouch !== !!v.crs) { v.crs = !!f.crouch; v.crT = 0; } else v.crT = (v.crT || 0) + dt;
  let k = f.st === 'hit' || f.st === 'dodge' ? k0 : k0 * Math.min(1, 0.3 + 0.7 * v.rsT / 0.06); if (v.crT < 0.2 && (f.st === 'idle' || f.st === 'block')) k = Math.min(k, 10 + 200 * v.crT);
  v.twist = (v.twist || 0) + ((v.twT || 0) - (v.twist || 0)) * (1 - Math.exp(-(f.st === 'atk' ? 34 : 14) * dt));
  v.lunge = (v.lunge || 0) + ((v.lungeT || 0) - (v.lunge || 0)) * (1 - Math.exp(-(f.st === 'atk' ? 30 : 10) * dt));
  if (v.duckT > 0) v.duckT -= dt; if (v.bk > 0) v.bk -= dt; if (v.parT > 0) v.parT -= dt; if (v.wallS > 0) v.wallS -= dt;
  // quay mặt giữa không trung khi đang lộn: đổi dấu góc lộn để chiều xoay ngoài màn hình liền mạch
  if (v.face0 != null && v.face0 !== f.face && p[12]) p[12] = -p[12]; v.face0 = f.face;
  const air = !f.ground && !f.fly; if (v.wasAir && !air && !f.dead && f.st !== 'down') v.land = 0.2; v.wasAir = air;
  if (v.land > 0) { v.land -= dt; const d = Math.sin(Math.max(0, v.land) / 0.2 * Math.PI) * 12; t[6] += d; t[7] -= d * 1.3; t[8] += d; t[9] -= d * 1.2; t[0] += d * 0.5; }
  // góc vũ khí: luôn đuổi theo đích bằng đường ngắn nhất (đường vung dài của đòn đã nằm sẵn trong đích từng khung)
  p[11] = t[11] - wrapA(t[11] - p[11]);
  // tay: nếu đích lệch quá nửa vòng (vd. tay vung ra sau qua đầu) thì quy cả cánh tay về cùng vòng – xoay đường ngắn, không quét qua trước
  for (let i = 2; i <= 5; i++) { const d = t[i] - p[i]; if (d > 180 || d < -180) p[i] += 360 * Math.round(d / 360); }
  // lò xo – giảm chấn tới hạn cho từng khớp (không vọt, không nảy): khởi động có gia tốc (ease-in), dừng êm (ease-out), giữ quán tính khi đích đổi đột ngột.
  // tần số riêng theo nhóm: chân & hông nhanh nhất (hông dẫn), thân, đầu, cánh tay, cẳng tay, vũ khí chậm nhất (vai theo sau, vũ khí đi tiếp theo đà)
  const pv = v.pv || (v.pv = new Float32Array(N)), tp = v.tpv || (v.tpv = Float32Array.from(t));
  if (v.hImp) { applyHitImpulse(v, pv); v.hImp = 0; }
  const rb = f.st === 'run' ? v.runBl || 0 : 0, W0 = 2.1 * k, mulA = f.st === 'atk' ? SPA : SPM;
  for (let i = 0; i < N; i++) {
    if (i === 12 && Math.abs(t[i] - p[i]) > 180 && t[i] === 0) { p[i] = 0; pv[i] = 0; continue; }
    const w = W0 * mulA[i], e = p[i] - t[i], j = pv[i] + w * e, x = Math.exp(-w * dt);
    p[i] = t[i] + (e + j * dt) * x; pv[i] = (pv[i] - w * j * dt) * x;
    // chạy: chân bám đúng quỹ đạo bước (bàn chân chống không trượt)
    if (rb > 0 && i >= 6 && i <= 10) { const q = rb * 0.97; p[i] += (t[i] - p[i]) * q; pv[i] += ((t[i] - tp[i]) / Math.max(dt, 1e-3) - pv[i]) * q; }
  }
  // lúc vung → xuyên qua: bám sát đích để chạm đúng khung trúng đòn; vận tốc = vận tốc của đích → ra khỏi cửa sổ vẫn mang đà (theo đà tự nhiên)
  if (f.st === 'atk' && f.mv && f.t >= (v.ts != null ? v.ts : f.mv.a0) - 0.01 && f.t <= f.mv.a1 + 0.03) for (let i = 0; i < N; i++) { p[i] += (t[i] - p[i]) * 0.85; const tv = (i === 11 || (i >= 2 && i <= 5) ? wrapA(t[i] - tp[i]) : t[i] - tp[i]) / Math.max(dt, 1e-3); pv[i] = Math.max(-2400, Math.min(2400, tv)) * 0.8; }
  for (let i = 0; i < N; i++) { const lim = i === 11 ? 3000 : 1800; if (pv[i] > lim) pv[i] = lim; else if (pv[i] < -lim) pv[i] = -lim; }
  tp.set(t);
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
// đổi sáng/tối một màu bất kỳ ('#hex' hoặc 'rgb()/rgba()') – có bộ nhớ đệm
const toneC = new Map();
function tone(c, k) { const key = c + '|' + k; let v = toneC.get(key); if (v) return v; if (toneC.size > 3000) toneC.clear();
  let A, al = 1; if (c[0] === '#') A = hx2(c); else { const m = c.match(/[\d.]+/g); if (!m || m.length < 3) return c; A = [+m[0], +m[1], +m[2]]; if (m.length > 3) al = +m[3]; }
  const r = A.map((x) => Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k)); v = al < 1 ? 'rgba(' + r.join(',') + ',' + al + ')' : 'rgb(' + r.join(',') + ')'; toneC.set(key, v); return v; }
const LG = new Map();
function limbGrad(ctx, col) { let g = LG.get(col); if (g) return g; if (LG.size > 400) LG.clear();
  g = ctx.createLinearGradient(1, 0, -1, 0); g.addColorStop(0, tone(col, -0.46)); g.addColorStop(0.3, tone(col, -0.34)); g.addColorStop(0.47, tone(col, -0.08)); g.addColorStop(0.72, col); g.addColorStop(0.9, tone(col, 0.1)); g.addColorStop(1, tone(col, 0.02)); LG.set(col, g); return g; }
function limb(ctx, ax, ay, bx, by, cx, cy, w, col, dk, O, flat, cloth) {
  limbPts(ax, ay, bx, by, cx, cy, w); limbPath(ctx);
  if (flat || !HI) { ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.stroke(); if (flat) return; }
  // ánh sáng định hướng mạnh: dải màu ngang chi – mặt khuất tối hẳn, vùng chuyển mềm, mặt hứng sáng ấm (một lần tô, không vẽ sọc)
  const sd = LNX[2] * LX + LNY[2] * LY > 0 ? -1 : 1, wm = Math.max(LW[1], LW[3]);
  if (HI) { let qx = cx - ax, qy = cy - ay; const ql = Math.hypot(qx, qy); let nx, ny; if (ql > 6) { nx = -qy / ql; ny = qx / ql; } else { nx = LNX[2]; ny = LNY[2]; }
    if ((nx * LX + ny * LY) > 0) { nx = -nx; ny = -ny; } // n hướng về phía khuất sáng
    const mx = (ax + cx) / 2 * 0.5 + bx * 0.5, my = (ay + cy) / 2 * 0.5 + by * 0.5, W = wm * 0.62 + (ql > 6 ? Math.abs((bx - (ax + cx) / 2) * nx + (by - (ay + cy) / 2) * ny) * 0.5 : 0);
    // dải màu dựng sẵn theo màu (hệ toạ độ đơn vị), đặt bằng phép biến đổi lúc tô → không tạo gradient mới mỗi khung
    ctx.save(); ctx.transform(nx * W, ny * W, -ny * W, nx * W, mx, my); ctx.fillStyle = limbGrad(ctx, col); ctx.fill(); ctx.restore();
    if (cloth && CLOTH) { ctx.fillStyle = CLOTH; ctx.fill(); } ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.stroke(); }
  const band = (k, lw, c) => { const W0 = (sd * k > 0 ? LWP : LWM)[0]; ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(LPX[0] + LNX[0] * W0 * sd * k, LPY[0] + LNY[0] * W0 * sd * k); side(ctx, sd, k, false); ctx.stroke(); };
  if (!HI) band(0.62, wm * 0.62, 'rgba(10,6,14,0.3)');
  band(0.86, 0.8, RIMS);
}
// hoạ tiết vải (sợi dệt + hạt nhiễu), dựng một lần, phủ mờ lên áo quần để không còn mặt nhựa trơn
let CLOTH = null, clothTried = false;
function clothPattern(ctx) {
  if (clothTried) return CLOTH; clothTried = true;
  try { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'); let sd = 7;
    const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 900; i++) { const x = rnd() * 48, y = rnd() * 48, d = rnd(); g.fillStyle = d < 0.5 ? 'rgba(0,0,0,' + (0.1 + d * 0.16).toFixed(3) + ')' : 'rgba(255,245,230,' + ((d - 0.5) * 0.14).toFixed(3) + ')'; g.fillRect(x, y, 1 + (rnd() < 0.3), 1); }
    g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 1; g.beginPath(); for (let i = -48; i < 96; i += 3) { g.moveTo(i, 0); g.lineTo(i + 48, 48); } g.stroke();
    g.strokeStyle = 'rgba(255,240,220,0.035)'; g.beginPath(); for (let i = -48; i < 96; i += 4) { g.moveTo(i, 48); g.lineTo(i + 48, 0); } g.stroke();
    const p = ctx.createPattern(c, 'repeat'); if (p && p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix([0.3, 0, 0, 0.3, 0, 0])); CLOTH = p || null; } catch (err) { CLOTH = null; }
  return CLOTH;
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
const TW = [-0.1, 12, 13, 0.08, 12.6, 13.8, 0.36, 10.6, 10.8, 0.64, 16.2, 13.8, 0.88, 16, 17.4, 1.04, 9.4, 12.6];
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
  const big = kind === 2 ? 1.2 : 1.07; ctx.scale(big, big);
  // nắm đấm: mu bàn tay dốc, bốn đốt ngón cuộn (gờ khớp), ngón cái ép ngang đốt giữa
  ctx.beginPath(); ctx.moveTo(-3.2, -4.2); ctx.quadraticCurveTo(1.6, -5.6, 5.6, -4.8); ctx.quadraticCurveTo(8, -4.6, 8.6, -2.6); ctx.quadraticCurveTo(9.2, -1.4, 8.7, -0.2); ctx.quadraticCurveTo(9.3, 1, 8.6, 2.2); ctx.quadraticCurveTo(8.6, 4.4, 6.4, 4.8); ctx.quadraticCurveTo(2, 5.4, -2.4, 4.2); ctx.quadraticCurveTo(-4.2, 0, -3.2, -4.2); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1; ctx.stroke();
  if (open) { ctx.lineCap = 'round'; for (let i = 0; i < 4; i++) { const yy = -3 + i * 2.2; ctx.strokeStyle = O; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(7, yy); ctx.lineTo(12.4 - Math.abs(i - 1.5), yy + (i - 1.5) * 0.7); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke(); } }
  if (!flat) {
    ctx.fillStyle = kind === 2 ? 'rgba(6,4,10,0.34)' : 'rgba(40,14,10,0.26)'; ctx.beginPath(); ctx.moveTo(-2.6, 1.2); ctx.quadraticCurveTo(3, 2.4, 8.8, 1.2); ctx.quadraticCurveTo(8.6, 4.4, 6.4, 4.8); ctx.quadraticCurveTo(2, 5.4, -2.4, 4.2); ctx.closePath(); ctx.fill(); // mặt dưới khuất sáng
    if (HI) { ctx.strokeStyle = kind === 2 ? 'rgba(10,8,16,0.55)' : 'rgba(40,16,10,0.42)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (const yy of [-1.4, 1, 3.2]) { ctx.moveTo(open ? 6.6 : 5.6, yy); ctx.lineTo(open ? 8 : 8.6, yy + 0.2); }
    if (kind === 2) { ctx.moveTo(0.6, -4.6); ctx.quadraticCurveTo(1.8, 0, 0.6, 4.4); ctx.moveTo(3.2, -4.8); ctx.quadraticCurveTo(4.4, 0, 3.2, 4.6); } // phiến găng sắt
    else if (kind === 1) { ctx.moveTo(-2.2, -2.6); ctx.quadraticCurveTo(1.2, -1.6, 4.4, -2.2); } // đường chỉ găng da
    else { ctx.moveTo(-1.6, -3.4); ctx.quadraticCurveTo(1.6, -4.2, 4.6, -3.8); } // gân mu bàn tay
    ctx.stroke(); }
    ctx.fillStyle = kind === 2 ? 'rgba(255,250,235,0.36)' : kind === 1 ? 'rgba(255,235,210,0.14)' : 'rgba(255,236,215,0.2)'; ctx.beginPath(); ctx.ellipse(6.4, -3.2, 1.8, 0.9, 0.2, 0, 7); ctx.fill(); // gờ khớp đốt ngón bắt sáng
    ctx.fillStyle = tone(col, kind ? -0.14 : -0.1); ctx.strokeStyle = kind === 2 ? 'rgba(10,8,16,0.5)' : 'rgba(40,16,10,0.4)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-0.4, -4.4); ctx.quadraticCurveTo(3.6, -5.6, 6.4, -2.4); ctx.quadraticCurveTo(4.2, -2, 1.2, -2.6); ctx.closePath(); ctx.fill(); ctx.stroke(); // ngón cái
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
  const n = 10, Lk = 6.2; let S = v.sc; if (!S) { S = v.sc = { p: new Float32Array(n * 2), q: new Float32Array(n * 2), t: time }; for (let i = 0; i < n; i++) { S.p[i * 2] = S.q[i * 2] = ax - i * Lk; S.p[i * 2 + 1] = S.q[i * 2 + 1] = ay; } }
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
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = P[b * 2] - P[a * 2], dy = P[b * 2 + 1] - P[a * 2 + 1], l = Math.hypot(dx, dy) || 1, w = 4.6 * (1 - i / n * 0.6) * (0.85 + 0.15 * Math.sin(i * 1.7 + P[1] * 0.1));
    L.push(P[i * 2] - dy / l * w, P[i * 2 + 1] + dx / l * w); R2.push(P[i * 2] + dy / l * w, P[i * 2 + 1] - dx / l * w); }
  ctx.beginPath(); ctx.moveTo(L[0], L[1]); for (let i = 1; i < n; i++) ctx.lineTo(L[i * 2], L[i * 2 + 1]);
  const ex = P[(n - 1) * 2], ey = P[(n - 1) * 2 + 1], px = P[(n - 2) * 2], py = P[(n - 2) * 2 + 1]; ctx.lineTo(ex + (ex - px) * 0.9 - (ey - py) * 0.2, ey + (ey - py) * 0.9 + (ex - px) * 0.2); ctx.lineTo(ex, ey); ctx.lineTo(ex + (ex - px) * 0.9 + (ey - py) * 0.2, ey + (ey - py) * 0.9 - (ex - px) * 0.2);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R2[i * 2], R2[i * 2 + 1]); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = c; ctx.fill();
  if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(R2[0], R2[1]); for (let i = 1; i < n; i++) ctx.lineTo(R2[i * 2] * 0.75 + P[i * 2] * 0.25, R2[i * 2 + 1] * 0.75 + P[i * 2 + 1] * 0.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(L[0], L[1]); for (let i = 1; i < n; i++) ctx.lineTo(L[i * 2] * 0.7 + P[i * 2] * 0.3, L[i * 2 + 1] * 0.7 + P[i * 2 + 1] * 0.3); ctx.stroke(); }
}
// ---------- vũ khí ----------
// vẽ vũ khí tại tay (hx,hy) theo góc a (độ). Trả về đầu mũi [x,y] và điểm giữa để vẽ vệt chém.
// Mọi hình vẽ trong hệ toạ độ riêng của vũ khí: +x dọc theo vũ khí (từ tay ra mũi), +y = pháp tuyến n.
const tipOut = [0, 0, 0, 0];
// biến thể hình dáng theo loại gốc (vũ khí hệ nguyên tố dùng chung hình với món gốc)
const WV = { katana: 'jp', nodachi: 'jp', wakizashi: 'jp', nichirin: 'jp', thunderk: 'jp', senbon: 'jp', hyorin: 'jp', ninjato: 'jp', willow: 'jp', sabre: 'sabre', scim: 'sabre', kusanagi: 'jian', peach: 'wood', bamboo: 'bamboo', flamberge: 'flame', bone: 'bone', crystal: 'crystal', obsid: 'glass', gladius: 'leaf', kukri: 'kukri', karam: 'kukri', dagger: 'dagger', stiletto: 'stiletto', butterfly: 'dagger', zangetsu: 'giant', antisword: 'giant', yoru: 'giant', dragonc: 'giant', great: 'great', claymore: 'great', zweih: 'great', samehada: 'scale', chainsaw: 'chainsaw', lumbersaw: 'chainsaw',
  lance: 'lance', harpoon: 'harpoon', serpent: 'serpent', pike: 'spear', spear: 'spear', fork: 'fork', ji: 'ji', naginata: 'naginata', guandao: 'guandao', halberd: 'halberd', triscythe: 'triscythe', pick: 'pick', warpick: 'pick', daxe: 'daxe', battleaxe: 'daxe', tomahawk: 'tomahawk', bisento: 'bisento', wrench: 'wrench', anvil: 'anvil', sledge: 'sledge', forge: 'forge', gada: 'gada', tetsubo: 'tetsubo', mstar: 'mstar', magestaff: 'orb', kama: 'sickle', broom: 'broom', monkstaff: 'rings', ruyi: 'gold', powerpole: 'gold',
  oar: 'oar', pillar: 'pillar', club: 'club', pipe: 'pipe', shovel: 'shovel', guitar: 'guitar', sign: 'sign', meteorh: 'meteor', flail: 'flail', yoyo: 'yoyo', ironchain: 'chain', kusari: 'kusari', sansetsu: 'three', chainf: 'links', umbrella: 'umbrella', featherfan: 'feather', ironfan: 'iron', tessen: 'iron', bigwok: 'wok',
  revolver: 'revolver', magnum: 'revolver', derringer: 'derringer', shotgun: 'pump', dbarrel: 'double', blunder: 'blunder', rifle: 'rifle', sniper: 'rifle', hunter: 'hunter', smg: 'smg', pdw: 'smg', nailgun: 'smg', assault: 'assault', grenade: 'drum', bazooka: 'tube', handcan: 'tube', firework: 'tube', minigun: 'mini', gatlingb: 'mini', longbow: 'long', compound: 'compound', sling: 'sling', quincyb: 'spirit', repeater: 'repeater',
  tower: 'tower', buckler: 'buckler', legion: 'legion', mirror: 'mirror', spikesh: 'spiked', axeshield: 'axeshield', sshield: 'heater' };
const STEELC = '#c9d0de', IRON = '#4a4852', GOLD = '#c8a04a', GRIP = '#3a2820', WRAP = '#7a5a40';
// đường gấp khúc kín từ mảng toạ độ phẳng
function poly(ctx, P, n) { ctx.beginPath(); ctx.moveTo(P[0], P[1]); for (let i = 2; i < (n || P.length); i += 2) ctx.lineTo(P[i], P[i + 1]); ctx.closePath(); }
function fillO(ctx, fill, lw) { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = lw || 1.8; ctx.stroke(); }
// thanh tròn (cán, ống): viền, màu, sọc tối phía dưới, vệt sáng phía trên
function rod(ctx, x0, x1, w, c, flat, mat) {
  ctx.lineCap = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = w + 3; ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x1, 0); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); if (flat) return;
  ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = w * 0.36; ctx.beginPath(); ctx.moveTo(x0, w * 0.3); ctx.lineTo(x1, w * 0.3); ctx.stroke();
  if (mat === 1) { ctx.strokeStyle = 'rgba(40,22,8,0.3)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let k = 0; k < 2; k++) { const y = -w * 0.12 + k * w * 0.22; ctx.moveTo(x0 + 6 + k * 9, y); ctx.lineTo(x1 - 8 - k * 7, y + 0.2); } ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = mat === 2 ? 'rgba(255,250,235,0.45)' : 'rgba(255,245,225,0.2)'; ctx.lineWidth = mat === 2 ? 1.1 : 0.9; ctx.beginPath(); ctx.moveTo(x0 + 2, -w * 0.26); ctx.lineTo(x1 - 2, -w * 0.26); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round';
}
// quấn chuôi bằng dây/da: sọc chéo
function gripWrap(ctx, x0, x1, w, c, flat) { rod(ctx, x0, x1, w, c, flat, 0); if (flat) return; ctx.strokeStyle = WRAP; ctx.lineWidth = 0.9; ctx.beginPath(); for (let x = x0 + 1.5; x < x1 - 1; x += 3.2) { ctx.moveTo(x, -w * 0.5); ctx.lineTo(x + 1.8, w * 0.5); } ctx.stroke(); }
// phản quang kim loại cho một mặt đã có đường dẫn (path) hiện hành: dải tối phía dưới + viền sáng cộng
function metalHL(ctx, x0, x1, y, c2) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = c2 || 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
function glint(ctx, x, y, r) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(x, y, r || 1.3, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
// lưỡi kiếm theo mẫu: mảng mép trên (+y) và mép dưới (-y) lấy mẫu dọc chiều dài
const BT = new Float32Array(48), BB = new Float32Array(48);
function bladeProfile(v, L, W2, curve, t) {
  const n = 11; for (let i = 0; i <= n; i++) { const u = i / n; let c = 0, h = W2;
    if (v === 'jp' || v === 'sabre') { c = -curve * 7 * u * u; const tp = v === 'jp' ? 0.1 : 0.16; h = W2 * (u > 1 - tp ? Math.max(0, (1 - u) / tp) : 1); }
    else if (v === 'kukri') { c = 7 * u * u - 2 * u; h = W2 * (0.62 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.1))); if (u > 0.88) h *= (1 - u) / 0.12; }
    else if (v === 'leaf') { h = W2 * (0.85 + 0.3 * Math.sin(Math.PI * u * 0.9)); if (u > 0.78) h *= (1 - u) / 0.22; }
    else if (v === 'flame') { h = W2 * (1 + 0.28 * Math.sin(u * 22)) * (u > 0.86 ? (1 - u) / 0.14 : 1); }
    else if (v === 'stiletto') h = W2 * (1 - u * 0.9);
    else if (v === 'dagger') { h = W2 * (1 - u * 0.25); if (u > 0.7) h *= (1 - u) / 0.3; }
    else if (t === 'cleaver') { h = W2 * (curve ? 1 + 0.35 * u : 1); c = curve ? -W2 * 0.25 * u * u : 0; }
    else { const tp = Math.min(0.4, W2 * 2.2 / L); if (u > 1 - tp) h = W2 * (1 - u) / tp; }
    BT[i * 2] = BB[i * 2] = u * L; BT[i * 2 + 1] = c + h; BB[i * 2 + 1] = c - h * (v === 'jp' || v === 'sabre' ? 0.9 : 1); }
  if (t === 'cleaver') { BT[n * 2 + 1] = BT[n * 2 + 1]; BB[n * 2 + 1] = curve ? BT[n * 2 + 1] - W2 * 0.9 : BB[n * 2 + 1]; }
  return n;
}
function bladePath(ctx, n, x0) { ctx.beginPath(); ctx.moveTo(x0 + BT[0], BT[1]); for (let i = 1; i <= n; i++) ctx.lineTo(x0 + BT[i * 2], BT[i * 2 + 1]); for (let i = n; i >= 0; i--) ctx.lineTo(x0 + BB[i * 2], BB[i * 2 + 1]); ctx.closePath(); }
// đường giữa lưỡi (từ k0 tới k1 phần chiều dài), lệch theo tỉ lệ s ∈ [-1,1] giữa hai mép
function bladeLine(ctx, n, x0, s, k0, k1) { const a = Math.round(k0 * n), b = Math.round(k1 * n); for (let i = a; i <= b; i++) { const y = (BT[i * 2 + 1] + BB[i * 2 + 1]) / 2 + (BT[i * 2 + 1] - BB[i * 2 + 1]) / 2 * s; if (i === a) ctx.moveTo(x0 + BT[i * 2], y); else ctx.lineTo(x0 + BT[i * 2], y); } }
function drawBlade(ctx, d, v, L, W2, c, time, flat, active) {
  const big = v === 'giant' || v === 'great', gl = big ? 19 : v === 'jp' && L > 90 ? 17 : 11, bx = 7;
  // chuôi + núm
  if (v === 'chainsaw') { // máy cưa xích: thân máy, tay cầm, lam cưa, xích chạy
    ctx.fillStyle = IRON; ctx.beginPath(); ctx.rect(-12, -7, 22, 13); fillO(ctx, d.c, 1.8); ctx.fillStyle = '#2a2830'; ctx.beginPath(); ctx.rect(-10, -11, 12, 5); fillO(ctx, '#2a2830', 1.4);
    if (!flat) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-12, 1, 22, 5); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(-8 + i * 4, -5); ctx.lineTo(-8 + i * 4, 0); } ctx.stroke(); metalHL(ctx, -10, 8, -5.6, 'rgba(255,250,235,0.35)'); }
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(10 + L, -3); ctx.arc(10 + L, 0, 3.6, -Math.PI / 2, Math.PI / 2); ctx.lineTo(10, 4); ctx.closePath(); fillO(ctx, '#9aa0ac', 1.8);
    if (!flat) { ctx.fillStyle = '#2a2830'; const o = (time * 60) % 4; for (let x = 12 + o; x < 8 + L; x += 4) { ctx.beginPath(); ctx.moveTo(x, -3.6); ctx.lineTo(x + 2, -6.4); ctx.lineTo(x + 3, -3.6); ctx.moveTo(x + 1, 3.6); ctx.lineTo(x - 1, 6.4); ctx.lineTo(x - 2, 3.6); ctx.fill(); } metalHL(ctx, 12, 8 + L, -1.6, 'rgba(255,255,255,0.35)'); }
    return 10 + L + 3; }
  gripWrap(ctx, -gl, 6, 3.6, GRIP, flat);
  ctx.fillStyle = v === 'jp' ? '#2a2620' : '#8a8478'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-gl - 1, 0, v === 'jp' ? 2 : 2.6, 0, 7); ctx.fill(); ctx.stroke();
  // chắn tay: kiếm Nhật (tsuba tròn), kiếm liễu (vòng cung che tay), chữ thập
  if (v === 'jp') { ctx.fillStyle = '#2a2620'; ctx.beginPath(); ctx.ellipse(bx - 1, 0, 1.9, 6.6, 0, 0, 7); fillO(ctx, '#2a2620', 1.2); if (!flat) { ctx.strokeStyle = GOLD; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(bx - 1, 0, 1.3, 5.6, 0, 0, 7); ctx.stroke(); ctx.fillStyle = GOLD; ctx.fillRect(bx + 0.6, -2.4, 2.6, 4.8); } }
  else if (d.guard === 2) { ctx.strokeStyle = OUT; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(bx, -8); ctx.lineTo(bx, 8); ctx.moveTo(bx, 6); ctx.quadraticCurveTo(-4, 12, -gl, 3); ctx.stroke(); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke(); if (!flat) { ctx.strokeStyle = GOLD; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(bx + 2, 3, 2.6, 4, 0, 0, 7); ctx.stroke(); } }
  else if (d.guard) { const gw = big ? 12 : 9, gc = d.guard === 2 ? GOLD : v === 'giant' ? '#3a3640' : '#6e6658'; ctx.beginPath(); ctx.moveTo(bx - 1.6, -gw); ctx.quadraticCurveTo(bx + 1, -gw - 1.6, bx + 1.6, -gw + 1); ctx.lineTo(bx + 1.6, gw - 1); ctx.quadraticCurveTo(bx + 1, gw + 1.6, bx - 1.6, gw); ctx.closePath(); fillO(ctx, gc, 1.5);
    if (!flat) { metalHL(ctx, bx - 1, bx - 1, 0, null); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,248,225,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(bx - 0.6, -gw + 1.4); ctx.lineTo(bx - 0.6, 2); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } }
  else { ctx.fillStyle = '#6e6658'; ctx.fillRect(bx - 2, -W2 - 1, 3, W2 * 2 + 2); }
  if (d.t === 'saber') { // kiếm năng lượng: chuôi kim loại có rãnh, lưỡi sáng
    if (!flat) { ctx.fillStyle = '#8a8e98'; ctx.fillRect(-gl, -2.6, gl + 7, 5.2); ctx.fillStyle = '#2a2830'; for (let x = -gl + 2; x < 4; x += 3) ctx.fillRect(x, -2.6, 1.2, 5.2); }
    const pu = 0.9 + Math.sin(time * 40) * 0.1; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = rgba(c, 0.3); ctx.lineWidth = W2 * 4.6 * pu; ctx.beginPath(); ctx.moveTo(bx + 2, 0); ctx.lineTo(bx + L, 0); ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = W2 * 2; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = W2 * 0.9; ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; return bx + L; }
  const n = bladeProfile(v, L, W2, d.curve || 0, d.t);
  const wood = v === 'wood' || v === 'bamboo', mat = v === 'crystal' ? rgba(c, 0.78) : c;
  bladePath(ctx, n, bx); ctx.fillStyle = mat; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = big ? 2.2 : 1.9; ctx.stroke();
  if (d.t === 'saw' && v !== 'chainsaw') { ctx.fillStyle = '#3a3a44'; ctx.beginPath(); for (let i = 1; i < 9; i++) { const x = bx + L * i / 9, y = BB[Math.round(i / 9 * n) * 2 + 1], o = active ? ((time * 40 + i) % 2) - 1 : 0; ctx.moveTo(x, y); ctx.lineTo(x + 2 + o, y - 5); ctx.lineTo(x + 5, y); } ctx.fill(); }
  if (flat) return bx + L;
  ctx.lineCap = 'round';
  if (wood) { ctx.strokeStyle = 'rgba(50,30,10,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); bladeLine(ctx, n, bx, 0.3, 0, 0.85); bladeLine(ctx, n, bx, -0.35, 0.05, 0.8); ctx.stroke();
    if (v === 'bamboo') { ctx.strokeStyle = 'rgba(40,40,10,0.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); for (const u of [0.3, 0.62]) { ctx.moveTo(bx + L * u, -W2); ctx.lineTo(bx + L * u, W2); } ctx.stroke(); }
    return bx + L; }
  // nửa lưỡi phía sống tối hơn (mặt vát), mép sắc sáng, rãnh máu, vân sóng (kiếm Nhật)
  ctx.fillStyle = v === 'glass' ? 'rgba(0,0,0,0.35)' : 'rgba(10,12,24,0.2)'; ctx.beginPath(); bladeLine(ctx, n, bx, -1, 0, 1); for (let i = n; i >= 0; i--) { const y = (BT[i * 2 + 1] + BB[i * 2 + 1]) / 2; ctx.lineTo(bx + BT[i * 2], y); } ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = v === 'glass' ? 'rgba(200,170,255,0.5)' : 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(0.8, Math.min(1.6, W2 * 0.35)); ctx.beginPath(); bladeLine(ctx, n, bx, 0.72, 0.02, 0.97); ctx.stroke();
  if (v === 'jp') { ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i <= n; i++) { const y = (BT[i * 2 + 1] + BB[i * 2 + 1]) / 2 + (BT[i * 2 + 1] - BB[i * 2 + 1]) * (0.12 + 0.08 * Math.sin(i * 2.1)); i ? ctx.lineTo(bx + BT[i * 2], y) : ctx.moveTo(bx + BT[0], y); } ctx.stroke(); }
  if (v === 'crystal') { ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 1; i < n; i += 2) { ctx.moveTo(bx + BT[i * 2], BT[i * 2 + 1]); ctx.lineTo(bx + BB[(i + 1) * 2], BB[(i + 1) * 2 + 1]); } ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';
  if (W2 >= 3 && v !== 'jp' && v !== 'sabre' && d.t !== 'cleaver' && v !== 'kukri' && v !== 'crystal') { ctx.strokeStyle = 'rgba(20,20,30,0.35)'; ctx.lineWidth = Math.min(1.6, W2 * 0.25); ctx.beginPath(); bladeLine(ctx, n, bx, -0.05, 0.03, 0.6); ctx.stroke(); }
  if (v === 'bone') { ctx.fillStyle = 'rgba(70,50,30,0.35)'; for (let i = 2; i < n; i += 3) { ctx.beginPath(); ctx.arc(bx + BT[i * 2], (BT[i * 2 + 1] + BB[i * 2 + 1]) / 2, 1.4, 0, 7); ctx.fill(); } }
  if (v === 'scale') { ctx.strokeStyle = 'rgba(10,20,40,0.45)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 1; i < n; i++) for (let k = -1; k <= 1; k++) { const x = bx + BT[i * 2], y = k * W2 * 0.55 + (i % 2) * 2; ctx.moveTo(x - 3, y - 2); ctx.lineTo(x, y); ctx.lineTo(x - 3, y + 2); } ctx.stroke(); }
  glint(ctx, bx + BT[Math.round(n * 0.8) * 2], (BT[Math.round(n * 0.8) * 2 + 1] + BB[Math.round(n * 0.8) * 2 + 1]) / 2 + W2 * 0.3, 1.3);
  return bx + L;
}
// đầu cán dài (hệ toạ độ riêng, x = đầu cán)
function drawHead(ctx, tip, v, x, flat, mc) {
  const M = mc || STEELC; ctx.lineJoin = 'round';
  switch (v || tip) {
    case 'spear': case 'harpoon': case 'lance': case 'serpent': {
      if (v === 'lance') { poly(ctx, [x - 4, -6, x + 34, 0, x - 4, 6]); fillO(ctx, M, 1.8); if (!flat) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; poly(ctx, [x - 4, 0, x + 34, 0, x - 4, 6]); ctx.fill(); metalHL(ctx, x, x + 26, -2.6); } return x + 34; }
      ctx.fillStyle = IRON; ctx.fillRect(x - 6, -2.6, 8, 5.2);
      if (v === 'serpent') { ctx.beginPath(); ctx.moveTo(x, -3.6); for (let i = 1; i <= 8; i++) { const u = i / 8; ctx.lineTo(x + u * 30, Math.sin(u * Math.PI * 3) * 2.6 * (1 - u * 0.5) - 3.8 * (1 - u)); } for (let i = 7; i >= 1; i--) { const u = i / 8; ctx.lineTo(x + u * 30, Math.sin(u * Math.PI * 3) * 2.6 * (1 - u * 0.5) + 3.8 * (1 - u)); } ctx.lineTo(x, 3.6); ctx.closePath(); fillO(ctx, M, 1.6);
        if (!flat) { ctx.strokeStyle = 'rgba(20,20,30,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 0; i <= 7; i++) { const u = i / 8; i ? ctx.lineTo(x + u * 30, Math.sin(u * Math.PI * 3) * 2.6 * (1 - u * 0.5)) : ctx.moveTo(x, 0); } ctx.stroke(); } return x + 30; }
      ctx.beginPath(); ctx.moveTo(x, -2.4); ctx.quadraticCurveTo(x + 8, -6, x + 14, -4.6); ctx.lineTo(x + 25, 0); ctx.lineTo(x + 14, 4.6); ctx.quadraticCurveTo(x + 8, 6, x, 2.4); ctx.closePath(); fillO(ctx, M, 1.7);
      if (v === 'harpoon') { ctx.beginPath(); ctx.moveTo(x + 8, -4.6); ctx.lineTo(x + 2, -9); ctx.lineTo(x + 6, -3.6); ctx.moveTo(x + 8, 4.6); ctx.lineTo(x + 2, 9); ctx.lineTo(x + 6, 3.6); fillO(ctx, M, 1.3); }
      if (!flat) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.moveTo(x + 1, 0); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 14, 4.4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(20,20,30,0.4)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x + 2, 0); ctx.lineTo(x + 22, 0); ctx.stroke(); metalHL(ctx, x + 6, x + 18, -2.6);
        ctx.strokeStyle = '#8a1e22'; ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(x - 5, 0); ctx.quadraticCurveTo(x - 9, 3 + i, x - 14 + i, 6 + i * 1.6); } ctx.stroke(); }
      return x + 25; }
    case 'trident': case 'fork': {
      const fk = v === 'fork', sp = fk ? 5 : 7, pl = fk ? 18 : 16; ctx.strokeStyle = OUT; ctx.lineWidth = fk ? 4 : 5; ctx.beginPath(); ctx.moveTo(x, -sp - 1); ctx.quadraticCurveTo(x - 3, 0, x, sp + 1);
      for (const o of fk ? [-sp, 0, sp] : [-sp, 0, sp]) { ctx.moveTo(x - 2, o * 0.9); ctx.lineTo(x + (o ? pl : pl + 6), o); } ctx.stroke(); ctx.strokeStyle = fk ? '#8a8a8a' : M; ctx.lineWidth = fk ? 2 : 2.8; ctx.stroke();
      if (!fk) { ctx.fillStyle = M; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; for (const o of [-sp, 0, sp]) { const L2 = o ? pl : pl + 6; ctx.beginPath(); ctx.moveTo(x + L2 - 2, o - 2.6); ctx.lineTo(x + L2 + 4, o); ctx.lineTo(x + L2 - 2, o + 2.6); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
      return x + pl + 8; }
    case 'glaive': case 'naginata': case 'guandao': case 'bisento': {
      const big = v === 'guandao' || v === 'bisento', len = v === 'naginata' ? 34 : big ? 34 : 30, wd = big ? 13 : 8;
      ctx.fillStyle = IRON; ctx.fillRect(x - 5, -3, 7, 6);
      ctx.beginPath(); ctx.moveTo(x, -3); ctx.quadraticCurveTo(x + len * 0.5, -wd - 2, x + len, -wd * 0.8 - (v === 'naginata' ? 6 : 2)); ctx.quadraticCurveTo(x + len * 0.7, wd * 0.2, x + len * 0.2, 3.6); ctx.lineTo(x, 3); ctx.closePath(); fillO(ctx, M, 1.7);
      if (v === 'guandao') { ctx.beginPath(); ctx.moveTo(x + len * 0.3, 3); ctx.lineTo(x + len * 0.24, 8); ctx.lineTo(x + len * 0.42, 2.4); fillO(ctx, M, 1.2); }
      if (!flat) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 3, -3.6); ctx.quadraticCurveTo(x + len * 0.5, -wd, x + len - 2, -wd * 0.8 - (v === 'naginata' ? 5 : 1.4)); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.moveTo(x + 2, 1); ctx.quadraticCurveTo(x + len * 0.6, -wd * 0.2, x + len - 1, -wd * 0.8 - (v === 'naginata' ? 5 : 1.4)); ctx.quadraticCurveTo(x + len * 0.7, wd * 0.2, x + len * 0.2, 3.6); ctx.closePath(); ctx.fill(); if (big) { ctx.fillStyle = '#7a1e22'; ctx.beginPath(); ctx.arc(x - 6, 4, 3, 0, 7); ctx.fill(); } }
      return x + len; }
    case 'halberd': { // rìu + mũi giáo + móc sau
      ctx.beginPath(); ctx.moveTo(x - 2, -2); ctx.lineTo(x + 26, 0); ctx.lineTo(x - 2, 2); ctx.closePath(); fillO(ctx, M, 1.5);
      ctx.beginPath(); ctx.moveTo(x - 8, 2); ctx.lineTo(x - 10, 14); ctx.quadraticCurveTo(x - 3, 17, x + 6, 15); ctx.lineTo(x + 3, 2); ctx.closePath(); fillO(ctx, M, 1.6);
      ctx.beginPath(); ctx.moveTo(x - 6, -2); ctx.lineTo(x - 12, -10); ctx.lineTo(x - 2, -2.4); fillO(ctx, M, 1.3);
      if (!flat) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x - 8, 3, 10, 4); metalHL(ctx, x - 8, x + 4, 14.6); metalHL(ctx, x, x + 20, -0.6); } return x + 26; }
    case 'ji': { const e = drawHead(ctx, 'spear', 'spear', x, flat, M); ctx.beginPath(); ctx.moveTo(x - 4, 2); ctx.quadraticCurveTo(x + 4, 16, x + 12, 18); ctx.quadraticCurveTo(x + 4, 10, x + 4, 2); ctx.closePath(); fillO(ctx, M, 1.5); if (!flat) metalHL(ctx, x, x + 6, 5); return e; }
    case 'scythe': case 'triscythe': {
      const n2 = v === 'triscythe' ? 3 : 1; ctx.fillStyle = IRON; ctx.fillRect(x - 6, -3, 8, 6);
      for (let k = 0; k < n2; k++) { const o = k * 9, s2 = 1 - k * 0.22; ctx.beginPath(); ctx.moveTo(x - o, 0); ctx.quadraticCurveTo(x - o + 16 * s2, -30 * s2, x - o - 6, -46 * s2); ctx.quadraticCurveTo(x - o + 6, -26 * s2, x - o - 4, -3); ctx.closePath(); fillO(ctx, k ? shade(M, -0.1) : M, 1.7);
        if (!flat) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - o + 1, -2); ctx.quadraticCurveTo(x - o + 13 * s2, -28 * s2, x - o - 5, -44 * s2); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } }
      return x + 4; }
    case 'sickle': { ctx.fillStyle = IRON; ctx.fillRect(x - 5, -2.6, 6, 5.2); ctx.beginPath(); ctx.moveTo(x - 2, -2); ctx.quadraticCurveTo(x + 14, -6, x + 15, -24); ctx.quadraticCurveTo(x + 6, -10, x - 2, 3); ctx.closePath(); fillO(ctx, M, 1.6); if (!flat) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, -2.6); ctx.quadraticCurveTo(x + 12, -6, x + 14, -21); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } return x + 15; }
    case 'axe': case 'daxe': case 'tomahawk': case 'pick': {
      ctx.fillStyle = IRON; ctx.beginPath(); ctx.rect(x - 4, -4, 9, 8); fillO(ctx, IRON, 1.4);
      if (v === 'pick') { ctx.beginPath(); ctx.moveTo(x - 1, 3); ctx.quadraticCurveTo(x + 4, 16, x - 6, 26); ctx.quadraticCurveTo(x + 7, 16, x + 5, 3); ctx.closePath(); fillO(ctx, M, 1.6); ctx.beginPath(); ctx.rect(x - 2, -10, 6, 7); fillO(ctx, M, 1.4); if (!flat) metalHL(ctx, x + 1, x + 1, 6); return x + 6; }
      const sm = v === 'tomahawk' ? 0.7 : 1, S2 = (sg) => { ctx.beginPath(); ctx.moveTo(x - 2, sg * 3); ctx.lineTo(x - 7 * sm, sg * 16 * sm); ctx.quadraticCurveTo(x + 3, sg * 23 * sm, x + 13 * sm, sg * 17 * sm); ctx.lineTo(x + 5, sg * 3); ctx.closePath(); fillO(ctx, M, 1.7);
        if (!flat) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.moveTo(x - 2, sg * 3); ctx.lineTo(x + 5, sg * 3); ctx.lineTo(x + 6, sg * 10 * sm); ctx.lineTo(x - 4, sg * 10 * sm); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(x - 6 * sm, sg * 16.6 * sm); ctx.quadraticCurveTo(x + 3, sg * 22 * sm, x + 12 * sm, sg * 16.4 * sm); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } };
      S2(1); if (v === 'daxe') S2(-1); else if (v === 'tomahawk') { ctx.beginPath(); ctx.moveTo(x - 1, -3); ctx.lineTo(x + 2, -12); ctx.lineTo(x + 4, -3); fillO(ctx, M, 1.3); }
      return x + 6; }
    case 'hammer': case 'sledge': case 'forge': case 'wrench': case 'anvil': {
      if (v === 'wrench') { ctx.beginPath(); ctx.moveTo(x - 6, -4); ctx.lineTo(x + 4, -9); ctx.lineTo(x + 14, -8); ctx.lineTo(x + 14, -3); ctx.lineTo(x + 6, -3); ctx.lineTo(x + 6, 3); ctx.lineTo(x + 14, 3); ctx.lineTo(x + 14, 8); ctx.lineTo(x + 4, 9); ctx.lineTo(x - 6, 4); ctx.closePath(); fillO(ctx, M === STEELC ? '#9aa0b0' : M, 1.7); if (!flat) metalHL(ctx, x - 4, x + 12, -6.6); return x + 14; }
      if (v === 'anvil') { poly(ctx, [x - 2, -8, x + 2, -8, x + 4, -14, x + 16, -14, x + 16, 12, x + 10, 12, x + 10, 22, x + 4, 22, x + 4, 12, x - 2, 12]); fillO(ctx, '#4a4a54', 1.9); if (!flat) { metalHL(ctx, x + 15, x + 15, 0); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 13, -13, 2.4, 24); } return x + 16; }
      const hw = v === 'sledge' ? 9 : v === 'forge' ? 7 : 9, hh = v === 'sledge' ? 15 : v === 'forge' ? 13 : 18; ctx.beginPath(); ctx.rect(x - 2, -hh, hw * 2 - 2, hh * 2); fillO(ctx, '#6a6480', 2);
      if (v === 'forge') { ctx.beginPath(); ctx.moveTo(x, -hh); ctx.lineTo(x + 6, -hh - 8); ctx.lineTo(x + 12, -hh); fillO(ctx, '#6a6480', 1.4); }
      if (!flat) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 2, 2, hw * 2 - 2, hh - 2); ctx.fillStyle = '#4a4458'; ctx.fillRect(x - 3, -hh, 3, hh * 2); ctx.fillRect(x + hw * 2 - 5, -hh, 3, hh * 2); metalHL(ctx, x + 1, x + hw * 2 - 6, -hh + 1.4); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,250,235,0.3)'; ctx.fillRect(x + hw * 2 - 4, -hh + 1, 1.2, hh * 2 - 2); ctx.globalCompositeOperation = 'source-over'; }
      return x + hw * 2; }
    case 'mace': case 'mstar': case 'gada': case 'orb': case 'tetsubo': {
      if (v === 'orb') { ctx.strokeStyle = OUT; ctx.lineWidth = 3.6; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(x - 2, s * 2); ctx.quadraticCurveTo(x + 4, s * 12, x + 14, s * 6); } ctx.stroke(); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = M === STEELC ? '#8a6ad8' : M; ctx.beginPath(); ctx.arc(x + 9, 0, 6.4, 0, 7); fillO(ctx, ctx.fillStyle, 1.4); if (!flat) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(220,200,255,0.4)'; ctx.beginPath(); ctx.arc(x + 9, 0, 9.6, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(x + 7, -2.4, 1.8, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; } return x + 16; }
      if (v === 'tetsubo') { ctx.beginPath(); ctx.moveTo(x - 30, -4); ctx.lineTo(x + 6, -6.4); ctx.quadraticCurveTo(x + 10, 0, x + 6, 6.4); ctx.lineTo(x - 30, 4); ctx.closePath(); fillO(ctx, '#2a2a34', 1.8); if (!flat) { ctx.fillStyle = '#9a9ea8'; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x - 26 + i * 6 + (s > 0 ? 3 : 0), s * 3.6, 1.2, 0, 7); ctx.fill(); } metalHL(ctx, x - 28, x + 4, -4.2, 'rgba(255,255,255,0.25)'); } return x + 9; }
      const cx = x + 9, R2 = v === 'gada' ? 11 : 9; ctx.fillStyle = v === 'gada' ? '#c8a04a' : '#5a5470';
      if (v === 'mstar') { ctx.beginPath(); for (let i = 0; i < 10; i++) { const an = i * Math.PI / 5; ctx.moveTo(cx + Math.cos(an - 0.22) * 8, Math.sin(an - 0.22) * 8); ctx.lineTo(cx + Math.cos(an) * 16, Math.sin(an) * 16); ctx.lineTo(cx + Math.cos(an + 0.22) * 8, Math.sin(an + 0.22) * 8); } fillO(ctx, '#8a8e98', 1.3); ctx.beginPath(); ctx.arc(cx, 0, R2, 0, 7); fillO(ctx, '#5a5470', 1.8); }
      else if (v === 'gada') { ctx.beginPath(); ctx.arc(cx + 2, 0, R2, 0, 7); fillO(ctx, '#c8a04a', 1.9); ctx.beginPath(); ctx.moveTo(cx + 12, -2.6); ctx.lineTo(cx + 19, 0); ctx.lineTo(cx + 12, 2.6); fillO(ctx, '#c8a04a', 1.3); if (!flat) { ctx.strokeStyle = 'rgba(80,50,0,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); for (const o of [-6, 0, 6]) { ctx.moveTo(cx + 2 + o * 0.4, -R2 + 1); ctx.quadraticCurveTo(cx + 2 + o * 1.4, 0, cx + 2 + o * 0.4, R2 - 1); } ctx.stroke(); } }
      else { for (let i = 0; i < 6; i++) { const an = i * Math.PI / 3 + 0.5; ctx.beginPath(); ctx.moveTo(cx + Math.cos(an - 0.3) * 6, Math.sin(an - 0.3) * 6); ctx.lineTo(cx + Math.cos(an) * 13, Math.sin(an) * 13); ctx.lineTo(cx + Math.cos(an + 0.3) * 6, Math.sin(an + 0.3) * 6); fillO(ctx, '#7a7488', 1.3); } ctx.beginPath(); ctx.arc(cx, 0, 8, 0, 7); fillO(ctx, '#5a5470', 1.8); }
      if (!flat) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(cx + 2, 2, R2 * 0.7, 0, Math.PI); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,250,235,0.4)'; ctx.beginPath(); ctx.ellipse(cx - 1, -R2 * 0.45, R2 * 0.4, R2 * 0.2, -0.3, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
      return cx + R2 + (v === 'gada' ? 8 : 4); }
    case 'anchor': { ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x - 30, -12); ctx.lineTo(x - 30, 12); ctx.moveTo(x + 2, 0); ctx.quadraticCurveTo(x + 4, 20, x - 12, 22); ctx.moveTo(x + 2, 0); ctx.quadraticCurveTo(x + 4, -20, x - 12, -22); ctx.stroke(); ctx.strokeStyle = '#5a6078'; ctx.lineWidth = 4.2; ctx.stroke();
      ctx.fillStyle = '#5a6078'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x - 14, s * 22); ctx.lineTo(x - 8, s * 28); ctx.lineTo(x - 6, s * 18); ctx.closePath(); fillO(ctx, '#5a6078', 1.5); }
      ctx.beginPath(); ctx.moveTo(x - 2, -4); ctx.lineTo(x + 8, 0); ctx.lineTo(x - 2, 4); fillO(ctx, '#5a6078', 1.3); if (!flat) { metalHL(ctx, x - 30, x - 30, 0); } return x + 8; }
  }
  return x;
}
function drawPole(ctx, d, v, L, c, time, flat) {
  const back = d.both ? L * 0.45 : L * 0.25, x0 = -back, x1 = L - back, w = d.w || 4, gold = v === 'gold';
  if (v === 'tetsubo') { rod(ctx, x0, x1 - 30, w, c, flat, 0); } else rod(ctx, x0, x1, w, c, flat, gold ? 2 : 1);
  if (!flat) { ctx.lineCap = 'butt'; ctx.strokeStyle = '#2e2018'; ctx.lineWidth = w + 1.4; ctx.beginPath(); for (const o of d.both ? [-16, 10] : [-14, 10]) { ctx.moveTo(o, 0); ctx.lineTo(o + 5, 0); } ctx.stroke(); ctx.strokeStyle = WRAP; ctx.lineWidth = 0.8; ctx.beginPath(); for (const o of [-14, 10]) for (let k = 0; k < 3; k++) { ctx.moveTo(o + k * 1.8, -w / 2 - 0.6); ctx.lineTo(o + 1 + k * 1.8, w / 2 + 0.6); } ctx.stroke(); ctx.lineCap = 'round'; }
  if (d.both) { const cap = gold ? '#e0b84a' : v === 'rings' ? '#a8865a' : '#9a8a6a'; for (const [px, s] of [[x0, -1], [x1, 1]]) { ctx.lineCap = 'butt'; ctx.strokeStyle = OUT; ctx.lineWidth = w + 3.4; ctx.beginPath(); ctx.moveTo(px - s * 8, 0); ctx.lineTo(px + s * 0.6, 0); ctx.stroke(); ctx.strokeStyle = cap; ctx.lineWidth = w + 1; ctx.stroke(); if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(px - s * 3, -w / 2 - 0.4); ctx.lineTo(px - s * 3, w / 2 + 0.4); ctx.stroke(); metalHL(ctx, px - s * 7, px, -w * 0.3); } ctx.lineCap = 'round'; } }
  if (v === 'broom') { ctx.beginPath(); ctx.moveTo(x1 - 2, -2.6); ctx.lineTo(x1 + 20, -9); ctx.quadraticCurveTo(x1 + 24, 0, x1 + 20, 9); ctx.lineTo(x1 - 2, 2.6); ctx.closePath(); fillO(ctx, '#c8a85a', 1.6); if (!flat) { ctx.strokeStyle = 'rgba(80,50,10,0.45)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let k = -3; k <= 3; k++) { ctx.moveTo(x1 + 2, k * 0.6); ctx.lineTo(x1 + 21, k * 2.4); } ctx.stroke(); ctx.strokeStyle = '#7a1e22'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x1 + 3, -3.4); ctx.lineTo(x1 + 3, 3.4); ctx.stroke(); } return x1 + 22; }
  if (v === 'rings') { ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x1 + 6, 0, 6, 9, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = '#c8a04a'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.lineWidth = 1.4; for (const o of [-5, 0, 5]) { ctx.beginPath(); ctx.arc(x1 + 8 + Math.abs(o) * 0.3, o + Math.sin(time * 9 + o) * 0.8, 2.6, 0, 7); ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.stroke(); ctx.strokeStyle = '#c8a04a'; ctx.lineWidth = 1.2; ctx.stroke(); } return x1 + 12; }
  if (!d.tip && !d.both) return x1;
  return d.tip ? drawHead(ctx, d.tip, v === 'gold' || v === 'rings' ? null : v, x1, flat, d.both ? null : null) : x1;
}
function drawBat(ctx, d, v, L, c, flat) {
  switch (v) {
    case 'oar': rod(ctx, -10, L * 0.55, 4.4, c, flat, 1); ctx.beginPath(); ctx.moveTo(L * 0.5, -3); ctx.quadraticCurveTo(L * 0.7, -9, L, -8); ctx.quadraticCurveTo(L + 4, 0, L, 8); ctx.quadraticCurveTo(L * 0.7, 9, L * 0.5, 3); ctx.closePath(); fillO(ctx, c, 1.8); if (!flat) { ctx.strokeStyle = 'rgba(50,30,10,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(L * 0.56, 0); ctx.lineTo(L - 2, 0); ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(L * 0.6, 1, L * 0.38, 6); } return L;
    case 'pillar': { ctx.beginPath(); ctx.rect(L * 0.18, -8, L * 0.82, 16); fillO(ctx, '#8a8a8a', 2); rod(ctx, -10, L * 0.2, 5, '#6a6a6a', flat, 0); ctx.beginPath(); ctx.rect(L * 0.16, -10, 6, 20); fillO(ctx, '#9a9a9a', 1.6); ctx.beginPath(); ctx.rect(L - 6, -10, 7, 20); fillO(ctx, '#9a9a9a', 1.6);
      if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); for (const y of [-4, 0, 4]) { ctx.moveTo(L * 0.2 + 6, y); ctx.lineTo(L - 7, y); } ctx.moveTo(L * 0.6, -8); ctx.lineTo(L * 0.64, -2); ctx.lineTo(L * 0.6, 4); ctx.stroke(); metalHL(ctx, L * 0.2 + 6, L - 7, -6.6, 'rgba(255,255,255,0.25)'); } return L; }
    case 'club': { ctx.beginPath(); ctx.moveTo(-10, -2.4); ctx.lineTo(L * 0.4, -4); ctx.quadraticCurveTo(L * 0.8, -9, L - 2, -8); ctx.quadraticCurveTo(L + 5, 0, L - 2, 8); ctx.quadraticCurveTo(L * 0.8, 9, L * 0.4, 4); ctx.lineTo(-10, 2.4); ctx.closePath(); fillO(ctx, c, 1.9);
      if (!flat) { ctx.fillStyle = 'rgba(30,16,6,0.4)'; for (const [x, y] of [[0.55, -4], [0.7, 4], [0.85, -3], [0.95, 3]]) { ctx.beginPath(); ctx.ellipse(L * x, y, 2, 1.4, 0, 0, 7); ctx.fill(); } ctx.fillStyle = '#9a9ea8'; for (const [x, y] of [[0.62, -7], [0.78, 7.6], [0.9, -7.6]]) { ctx.beginPath(); ctx.moveTo(L * x - 1.4, y * 0.85); ctx.lineTo(L * x, y * 1.35); ctx.lineTo(L * x + 1.4, y * 0.85); ctx.fill(); } metalHL(ctx, L * 0.3, L - 4, -5, 'rgba(255,240,220,0.2)'); } return L; }
    case 'pipe': rod(ctx, -10, L, 6, '#8a93a8', flat, 2); ctx.beginPath(); ctx.rect(L - 6, -5.6, 7, 11.2); fillO(ctx, '#6a7088', 1.6); ctx.beginPath(); ctx.rect(L * 0.45, -4.6, 5, 9.2); fillO(ctx, '#6a7088', 1.4); if (!flat) { ctx.fillStyle = 'rgba(140,70,30,0.45)'; ctx.beginPath(); ctx.ellipse(L * 0.7, 1.4, 5, 1.6, 0, 0, 7); ctx.ellipse(L * 0.25, -1, 3, 1.2, 0, 0, 7); ctx.fill(); } return L + 1;
    case 'shovel': rod(ctx, -8, L * 0.7, 3.6, '#8a6440', flat, 1); ctx.strokeStyle = OUT; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(-14, 0); ctx.lineTo(-8, 5); ctx.stroke(); ctx.strokeStyle = '#3a3a44'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(L * 0.66, -3); ctx.lineTo(L * 0.74, -9); ctx.lineTo(L - 4, -9); ctx.quadraticCurveTo(L + 4, 0, L - 4, 9); ctx.lineTo(L * 0.74, 9); ctx.lineTo(L * 0.66, 3); ctx.closePath(); fillO(ctx, '#8a93a8', 1.8); if (!flat) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(L * 0.74, 1, L * 0.22, 7); metalHL(ctx, L * 0.74, L - 4, -7.4); } return L;
    case 'guitar': rod(ctx, -10, L * 0.55, 4, '#3a2a20', flat, 0); ctx.fillStyle = '#2a1a14'; ctx.fillRect(-14, -3.6, 6, 7.2);
      ctx.beginPath(); ctx.moveTo(L * 0.5, -6); ctx.quadraticCurveTo(L * 0.62, -12, L * 0.72, -8); ctx.quadraticCurveTo(L * 0.8, -6, L * 0.86, -11); ctx.quadraticCurveTo(L + 6, -10, L + 2, 0); ctx.quadraticCurveTo(L + 6, 10, L * 0.86, 11); ctx.quadraticCurveTo(L * 0.8, 6, L * 0.72, 8); ctx.quadraticCurveTo(L * 0.62, 12, L * 0.5, 6); ctx.closePath(); fillO(ctx, c, 2);
      if (!flat) { ctx.fillStyle = '#1a1214'; ctx.beginPath(); ctx.arc(L * 0.74, 0, 3, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(240,235,220,0.6)'; ctx.lineWidth = 0.5; ctx.beginPath(); for (const y of [-1.2, 0, 1.2]) { ctx.moveTo(-12, y); ctx.lineTo(L * 0.9, y); } ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(L * 0.92, -5, 4, 2, 0, 0, 7); ctx.fill(); } return L + 4;
    case 'sign': rod(ctx, -10, L * 0.78, 3.2, '#9aa0b0', flat, 2); ctx.save(); ctx.translate(L * 0.86, 0); ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = Math.PI / 8 + i * Math.PI / 4; ctx.lineTo(Math.cos(an) * 13, Math.sin(an) * 13); } ctx.closePath(); fillO(ctx, c, 2); if (!flat) { ctx.strokeStyle = '#f2ece0'; ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = Math.PI / 8 + i * Math.PI / 4; ctx.lineTo(Math.cos(an) * 10.6, Math.sin(an) * 10.6); } ctx.closePath(); ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(6, 5, 2, 0, 7); ctx.fill(); } ctx.restore(); return L + 4;
  }
  // gậy bóng chày: thon dần, núm cuối, quấn băng ở tay cầm
  ctx.beginPath(); ctx.moveTo(-10, -2.2); ctx.lineTo(L * 0.3, -2.8); ctx.quadraticCurveTo(L * 0.6, -5.6, L - 2, -5.4); ctx.quadraticCurveTo(L + 2, 0, L - 2, 5.4); ctx.quadraticCurveTo(L * 0.6, 5.6, L * 0.3, 2.8); ctx.lineTo(-10, 2.2); ctx.closePath(); fillO(ctx, c, 1.9);
  ctx.beginPath(); ctx.ellipse(-11, 0, 1.6, 3.6, 0, 0, 7); fillO(ctx, c, 1.4);
  if (!flat) { ctx.strokeStyle = '#2a2830'; ctx.lineWidth = 4.6; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(4, 0); ctx.stroke(); ctx.lineCap = 'round'; ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.moveTo(L * 0.3, 0.6); ctx.quadraticCurveTo(L * 0.6, 4, L - 2, 4); ctx.lineTo(L - 2, 5.2); ctx.quadraticCurveTo(L * 0.6, 5.4, L * 0.3, 2.8); ctx.closePath(); ctx.fill(); metalHL(ctx, L * 0.35, L - 4, -3.6, 'rgba(255,245,225,0.3)'); }
  return L;
}
// khiên các kiểu (vẽ ở tay sau)
const SHC = { heater: ['#4e5a72', '#8a8e98'], tower: ['#5a5e68', '#9aa0b0'], buckler: ['#6a4a2e', '#9a8e7a'], legion: ['#8a2a2e', '#c8a04a'], mirror: ['#b8c0cc', '#e8ecf2'], spiked: ['#4a2a2e', '#8a8e98'], axeshield: ['#6a5a3a', '#c8a46a'] };
function drawShield(ctx, x, y, flat, v) {
  v = SHC[v] ? v : 'heater'; const [bc, rc] = SHC[v]; ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.fillStyle = bc;
  const shape = (k) => { ctx.beginPath();
    if (v === 'tower') { ctx.moveTo(-12 * k, -30 * k); ctx.quadraticCurveTo(0, -33 * k, 12 * k, -30 * k); ctx.lineTo(12 * k, 28 * k); ctx.quadraticCurveTo(0, 31 * k, -12 * k, 28 * k); ctx.closePath(); }
    else if (v === 'legion') { ctx.moveTo(-11 * k, -27 * k); ctx.quadraticCurveTo(0, -30 * k, 11 * k, -27 * k); ctx.lineTo(11 * k, 27 * k); ctx.quadraticCurveTo(0, 30 * k, -11 * k, 27 * k); ctx.closePath(); }
    else if (v === 'buckler' || v === 'mirror' || v === 'spiked') { const r = v === 'buckler' ? 15 : 19; ctx.ellipse(0, 0, r * k * 0.72, r * k, 0, 0, 7); }
    else { ctx.moveTo(0, -24 * k); ctx.quadraticCurveTo(15 * k, -22 * k, 14 * k, 0); ctx.quadraticCurveTo(12 * k, 18 * k, 0, 26 * k); ctx.quadraticCurveTo(-12 * k, 18 * k, -14 * k, 0); ctx.quadraticCurveTo(-15 * k, -22 * k, 0, -24 * k); } };
  if (v === 'spiked') { ctx.fillStyle = '#8a8e98'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.moveTo(Math.cos(a - 0.2) * 12, Math.sin(a - 0.2) * 17); ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 25); ctx.lineTo(Math.cos(a + 0.2) * 12, Math.sin(a + 0.2) * 17); } ctx.fill(); ctx.stroke(); ctx.fillStyle = bc; }
  if (v === 'axeshield') { ctx.fillStyle = '#c9d0de'; ctx.beginPath(); ctx.moveTo(10, -22); ctx.quadraticCurveTo(26, 0, 10, 22); ctx.lineTo(8, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = bc; }
  shape(1); ctx.fill(); ctx.stroke();
  if (!flat) { ctx.strokeStyle = rc; ctx.lineWidth = 2.2; shape(0.88); ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.save(); shape(0.86); ctx.clip(); ctx.fillRect(-20, -34, 20, 68); ctx.restore();
    if (v === 'legion') { ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-7, -18); ctx.lineTo(7, -10); ctx.moveTo(7, -18); ctx.lineTo(-7, -10); ctx.moveTo(-7, 18); ctx.lineTo(7, 10); ctx.moveTo(7, 18); ctx.lineTo(-7, 10); ctx.stroke(); }
    else if (v === 'tower') { ctx.strokeStyle = 'rgba(20,16,24,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); for (const yy of [-14, 0, 14]) { ctx.moveTo(-10, yy); ctx.lineTo(10, yy); } ctx.stroke(); ctx.fillStyle = '#c8c4b8'; for (const yy of [-14, 0, 14]) for (const xx of [-9, 9]) { ctx.beginPath(); ctx.arc(xx, yy, 1, 0, 7); ctx.fill(); } }
    else if (v === 'mirror') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(2, -16); ctx.lineTo(-8, 8); ctx.lineTo(-12, 4); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    else if (v === 'heater') { ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 18); ctx.moveTo(-9, -4); ctx.lineTo(9, -4); ctx.stroke(); }
    if (v !== 'mirror') { ctx.fillStyle = '#9a9ea8'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, v === 'heater' ? -4 : 0, v === 'buckler' ? 5 : 3.6, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,240,0.45)'; ctx.beginPath(); ctx.arc(-1, v === 'heater' ? -5 : -1, 1.2, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,250,235,0.26)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(5, -20); ctx.quadraticCurveTo(11, -14, 11, -2); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(20,16,24,0.4)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(5, 4); ctx.lineTo(9, 10); ctx.moveTo(-6, 8); ctx.lineTo(-3, 14); ctx.stroke(); }
  else { ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 18); ctx.stroke(); }
  ctx.restore();
}
export function drawWeapon(ctx, w, hx, hy, a, f, active, time) {
  const d = w.draw || { t: 'none' }, ux = Math.sin(a * R), uy = Math.cos(a * R), nx = -uy, ny = ux, v = WV[w.base || w.id] || null;
  tipOut[0] = hx + ux * 30; tipOut[1] = hy + uy * 30; tipOut[2] = hx; tipOut[3] = hy;
  const L = d.len || 40, c = d.c || '#ccc';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const loc = () => { ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * R + Math.PI / 2); };
  switch (d.t) {
    case 'blade': case 'saber': case 'saw': case 'cleaver': {
      loc(); const e = drawBlade(ctx, d, v || (d.t === 'saw' ? null : (d.len || 70) <= 40 && !d.curve ? 'dagger' : null), L, (d.w || 6) / 2, c, time || 0, false, active); ctx.restore();
      const bx = hx + ux * 7, by = hy + uy * 7; tipOut[0] = hx + ux * e; tipOut[1] = hy + uy * e; tipOut[2] = bx + ux * L * 0.35; tipOut[3] = by + uy * L * 0.35; break; }
    case 'pole': { loc(); drawPole(ctx, d, v, L, c, time || 0, false); ctx.restore();
      const back = d.both ? L * 0.45 : L * 0.25, ex = hx + ux * (L - back), ey = hy + uy * (L - back); tipOut[0] = ex + ux * 14; tipOut[1] = ey + uy * 14; tipOut[2] = hx + ux * (L - back) * 0.5; tipOut[3] = hy + uy * (L - back) * 0.5; break; }
    case 'whip': {
      const reach = active ? (w.reach || 160) * 0.95 : 26, segs = 10, heavyEnd = v === 'meteor' || v === 'flail' || v === 'yoyo'; let px = hx, py = hy;
      const pts = WPTS; for (let i = 1; i <= segs; i++) { const u = i / segs, wav = Math.sin(time * 18 + u * 6) * (active ? 8 : 4) * u * (heavyEnd ? 0.4 : 1); const ax = active ? a : 10 + u * 20; const ux2 = Math.sin(ax * R), uy2 = Math.cos(ax * R); px = hx + ux2 * reach * u + -uy2 * wav; py = hy + uy2 * reach * u + ux2 * wav + (active ? 0 : u * u * (heavyEnd ? 14 : 8)); pts[i * 2 - 2] = px; pts[i * 2 - 1] = py; }
      const chainy = v === 'chain' || v === 'kusari' || heavyEnd;
      ctx.strokeStyle = OUT; ctx.lineWidth = chainy ? 3.6 : 4.4; ctx.beginPath(); ctx.moveTo(hx, hy); for (let i = 0; i < segs * 2; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke();
      if (chainy) { ctx.strokeStyle = '#9aa0b0'; ctx.lineWidth = 1.8; ctx.setLineDash([2.2, 1.6]); ctx.stroke(); ctx.setLineDash([]); }
      else { ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.stroke(); if (HI) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8; ctx.setLineDash([1.6, 2]); ctx.stroke(); ctx.setLineDash([]); } }
      const ex = pts[segs * 2 - 2], ey = pts[segs * 2 - 1];
      if (v === 'meteor' || v === 'flail') { ctx.save(); ctx.translate(ex, ey); if (v === 'flail') { ctx.fillStyle = '#8a8e98'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 + time * 3; ctx.moveTo(Math.cos(an - 0.25) * 6, Math.sin(an - 0.25) * 6); ctx.lineTo(Math.cos(an) * 12, Math.sin(an) * 12); ctx.lineTo(Math.cos(an + 0.25) * 6, Math.sin(an + 0.25) * 6); } ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.stroke(); }
        ctx.beginPath(); ctx.arc(0, 0, v === 'meteor' ? 9 : 7, 0, 7); fillO(ctx, v === 'meteor' ? '#5a5470' : '#4a4852', 1.9); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,250,235,0.35)'; ctx.beginPath(); ctx.ellipse(-2.4, -2.6, 3, 1.8, -0.5, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.restore(); }
      else if (v === 'yoyo') { ctx.save(); ctx.translate(ex, ey); ctx.rotate(time * 12); ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); fillO(ctx, c, 1.9); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke(); ctx.fillStyle = '#e8e4d8'; ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, 7); ctx.fill(); ctx.restore(); }
      else if (v === 'kusari') { ctx.beginPath(); ctx.arc(ex, ey, 4.2, 0, 7); fillO(ctx, '#4a4852', 1.6); }
      else if (d.tip === 'sickle') { ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.atan2(ey - pts[segs * 2 - 3], ex - pts[segs * 2 - 4])); ctx.beginPath(); ctx.moveTo(-2, 0); ctx.quadraticCurveTo(10, -2, 13, -12); ctx.quadraticCurveTo(6, -4, 0, 3); ctx.closePath(); fillO(ctx, '#dfe6f2', 1.5); metalHL(ctx, 2, 8, -3); ctx.restore(); }
      else if (c === '#5fb47a') { ctx.fillStyle = '#c8f0a0'; for (let i = 2; i < segs * 2; i += 4) { ctx.beginPath(); ctx.arc(pts[i], pts[i + 1], 1.8, 0, 7); ctx.fill(); } }
      else { ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + (ex - pts[segs * 2 - 4]) * 0.6, ey + (ey - pts[segs * 2 - 3]) * 0.6 + 2); ctx.stroke(); }
      ctx.strokeStyle = OUT; ctx.lineWidth = 5.4; ctx.beginPath(); ctx.moveTo(hx - ux * 10, hy - uy * 10); ctx.lineTo(hx + ux * 4, hy + uy * 4); ctx.stroke(); ctx.strokeStyle = v === 'kusari' ? '#3a3a44' : '#6b4f3a'; ctx.lineWidth = 3.2; ctx.stroke(); ctx.strokeStyle = WRAP; ctx.lineWidth = 0.8; ctx.beginPath(); for (let k = -8; k < 3; k += 2.6) { ctx.moveTo(hx + ux * k + nx * 1.5, hy + uy * k + ny * 1.5); ctx.lineTo(hx + ux * (k + 1.4) - nx * 1.5, hy + uy * (k + 1.4) - ny * 1.5); } ctx.stroke();
      if (v === 'kusari') { loc(); drawHead(ctx, 'sickle', 'sickle', 2, false); ctx.restore(); }
      tipOut[0] = ex; tipOut[1] = ey; tipOut[2] = pts[8]; tipOut[3] = pts[9]; break; }
    case 'bat': { loc(); drawBat(ctx, d, v, L, c, false); ctx.restore(); const ex = hx + ux * L, ey = hy + uy * L; tipOut[0] = ex; tipOut[1] = ey; tipOut[2] = hx + ux * L * 0.4; tipOut[3] = hy + uy * L * 0.4; break; }
    case 'pan': { loc(); rod(ctx, -6, 26, 3.4, '#5a4636', false, 1); ctx.translate(42, 0); const wok = v === 'wok';
      ctx.beginPath(); ctx.ellipse(0, 0, 16, wok ? 19 : 16, 0, 0, 7); fillO(ctx, c, 2.2); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(1, 0, 12, wok ? 15 : 12.4, 0, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 0, 14.4, wok ? 17.4 : 14.4, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      if (wok) { ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(14, 15, 4, -1, 1.6); ctx.stroke(); } ctx.restore(); const cx = hx + ux * 42, cy = hy + uy * 42; tipOut[0] = cx + ux * 14; tipOut[1] = cy + uy * 14; tipOut[2] = hx + ux * 26; tipOut[3] = hy + uy * 26; break; }
    case 'fan': { ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * R + Math.PI); const open = active ? 1 : 0.55, rr = v === 'umbrella' ? 30 : 34;
      if (v === 'umbrella') { // ô: cán thẳng, móc cầm, tán vòm có nan; mở rộng khi tung đòn
        ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 48); ctx.stroke(); ctx.strokeStyle = '#5a4636'; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(-4, -6, 4, 0, Math.PI); ctx.stroke(); ctx.strokeStyle = '#5a4636'; ctx.lineWidth = 2; ctx.stroke();
        const wd = 6 + open * 16, ry = 22 - open * 6; ctx.beginPath(); ctx.moveTo(0, 48); ctx.quadraticCurveTo(wd * 0.9, 46, wd, ry); for (let i = 1; i <= 4; i++) { const x0 = wd - (i - 0.5) * wd / 2, x1 = wd - i * wd / 2; ctx.quadraticCurveTo(x0, ry + 5, x1, ry); } ctx.quadraticCurveTo(-wd * 0.9, 46, 0, 48); ctx.closePath(); fillO(ctx, c, 2);
        if (HI) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i <= 4; i++) { const x1 = wd - i * wd / 2; ctx.moveTo(0, 48); ctx.quadraticCurveTo(x1 * 0.7, 40, x1, ry); } ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.moveTo(0, 48); ctx.quadraticCurveTo(wd * 0.9, 46, wd, ry); ctx.quadraticCurveTo(wd * 0.75, ry + 5, wd / 2, ry); ctx.quadraticCurveTo(wd * 0.4, 40, 0, 48); ctx.fill(); }
        ctx.restore(); tipOut[0] = hx + ux * 50; tipOut[1] = hy + uy * 50; tipOut[2] = hx + ux * 22; tipOut[3] = hy + uy * 22; break; }
      ctx.beginPath(); ctx.moveTo(0, 0); if (v === 'feather') { const n2 = 9; for (let i = 0; i <= n2; i++) { const an = Math.PI / 2 - 1.2 * open + i * 2.4 * open / n2; ctx.lineTo(Math.cos(an) * (rr + 4), Math.sin(an) * (rr + 4)); ctx.lineTo(Math.cos(an + 0.12 * open) * (rr - 3), Math.sin(an + 0.12 * open) * (rr - 3)); } } else ctx.arc(0, 0, rr, Math.PI / 2 - 1.2 * open, Math.PI / 2 + 1.2 * open); ctx.closePath(); fillO(ctx, c, 2);
      if (HI) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let i = -3; i < 3; i += 2) { const an = Math.PI / 2 + i * 0.34 * open; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, rr, an, an + 0.34 * open); ctx.closePath(); ctx.fill(); } }
      ctx.strokeStyle = v === 'iron' ? 'rgba(20,20,30,0.6)' : 'rgba(60,40,20,0.65)'; ctx.lineWidth = v === 'iron' ? 1.6 : 1; ctx.beginPath(); for (let i = -3; i <= 3; i++) { const an = Math.PI / 2 + i * 0.34 * open; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(an) * (rr - 1), Math.sin(an) * (rr - 1)); } ctx.stroke();
      if (v === 'iron') metalHL(ctx, -rr * 0.3, rr * 0.3, rr * 0.92, 'rgba(255,250,235,0.35)');
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, rr * 0.4, Math.PI / 2 - 1.2 * open, Math.PI / 2 + 1.2 * open); ctx.stroke();
      ctx.fillStyle = GOLD; ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); tipOut[0] = hx + ux * 36; tipOut[1] = hy + uy * 36; tipOut[2] = hx + ux * 14; tipOut[3] = hy + uy * 14; break; }
    case 'chain': { // côn: đoạn cán gỗ nối xích; tam khúc có 3 đoạn
      const segL = v === 'three' ? 17 : 22, sx = hx + ux * segL, sy = hy + uy * segL, a2 = a + (active ? 0 : 50) + Math.sin(time * 9) * 20, u2 = Math.sin(a2 * R), v2 = Math.cos(a2 * R);
      const stick = (x0, y0, x1, y1) => { ctx.strokeStyle = OUT; ctx.lineWidth = (d.w || 6) + 1.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = (d.w || 6) - 1.4; ctx.stroke(); if (HI) { ctx.strokeStyle = 'rgba(255,240,220,0.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 + nx * 1.2, y0 + ny * 1.2); ctx.lineTo(x1 + nx * 1.2, y1 + ny * 1.2); ctx.stroke(); } ctx.fillStyle = '#9aa0b5'; ctx.beginPath(); ctx.arc(x1, y1, 1.8, 0, 7); ctx.fill(); };
      const link = (x0, y0, x1, y1) => { ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = '#9aa0b5'; ctx.lineWidth = 1.4; ctx.setLineDash([1.6, 1.2]); ctx.stroke(); ctx.setLineDash([]); };
      if (v === 'links') { link(hx - ux * 4, hy - uy * 4, sx + u2 * 30, sy + v2 * 30); ctx.beginPath(); ctx.arc(sx + u2 * 32, sy + v2 * 32, 5, 0, 7); fillO(ctx, '#6a6a7a', 1.6); tipOut[0] = sx + u2 * 34; tipOut[1] = sy + v2 * 34; tipOut[2] = sx; tipOut[3] = sy; break; }
      stick(hx - ux * 6, hy - uy * 6, sx, sy); link(sx, sy, sx + u2 * 6, sy + v2 * 6);
      let ex = sx + u2 * (segL + 12), ey = sy + v2 * (segL + 12); stick(sx + u2 * 6, sy + v2 * 6, ex, ey);
      if (v === 'three') { const a3 = a2 + (active ? 0 : 40) + Math.sin(time * 9 + 1) * 25, u3 = Math.sin(a3 * R), v3 = Math.cos(a3 * R); link(ex, ey, ex + u3 * 5, ey + v3 * 5); stick(ex + u3 * 5, ey + v3 * 5, ex + u3 * (segL + 5), ey + v3 * (segL + 5)); ex += u3 * (segL + 5); ey += v3 * (segL + 5); }
      tipOut[0] = ex; tipOut[1] = ey; tipOut[2] = sx; tipOut[3] = sy; break; }
    case 'gaunt': case 'claw': case 'katar': case 'tonfa': break; // vẽ cùng bàn tay
    case 'gun': drawGun(ctx, d, v, hx, hy, a, time, f); break;
    case 'bow': drawBow(ctx, d, v, hx, hy, a, f, time); break;
    case 'xbow': drawGun(ctx, { len: 30, c, t: 'xbow' }, v, hx, hy, a, time, f); break;
  }
  // hào quang hệ nguyên tố
  if (d.glow) { const pu = Math.round(Math.sin((time || 0) * 9) * 4) / 4, none = d.t === 'none' || d.t === 'gaunt' || d.t === 'claw' || d.t === 'katar' || d.t === 'tonfa'; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (!none) { ctx.strokeStyle = rgba(d.glow, 0.26 + pu * 0.1); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(hx + ux * 6, hy + uy * 6); ctx.lineTo(tipOut[0], tipOut[1]); ctx.stroke(); }
    ctx.fillStyle = rgba(d.glow, 0.45 + pu * 0.15); ctx.beginPath(); ctx.arc(none ? hx : tipOut[0], none ? hy : tipOut[1], none ? 11 + pu * 2 : 5 + pu * 2, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  return tipOut;
}
const WPTS = new Float32Array(24);
function drawTwin() {}
function drawBow(ctx, d, v, hx, hy, a, f, time) {
  const c = d.c || '#8a6440', pull = f && f.st === 'shoot' ? 0 : 6; ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * R + Math.PI / 2); // +x hướng bắn
  if (v === 'sling') { // ná cao su
    ctx.strokeStyle = OUT; ctx.lineWidth = 5.4; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(4, 0); ctx.lineTo(12, -9); ctx.moveTo(4, 0); ctx.lineTo(12, 9); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 3.2; ctx.stroke();
    ctx.strokeStyle = '#6a4a3a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(12, -9); ctx.lineTo(-2 - pull, 0); ctx.lineTo(12, 9); ctx.stroke(); ctx.restore(); return; }
  const R2 = v === 'long' ? 36 : 30, sp = v === 'long' ? 1.2 : 1.15, lim = (s) => { ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-6 + 4, s * R2 * 0.6, -6 - 6, s * R2 * 0.95); if (v !== 'long' && v !== 'compound') ctx.quadraticCurveTo(-6 - 8, s * R2 * 1.05, -6 - 4, s * R2 * 1.12); };
  ctx.strokeStyle = OUT; ctx.lineWidth = 5.2; lim(1); ctx.stroke(); lim(-1); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 3; lim(1); ctx.stroke(); lim(-1); ctx.stroke();
  if (HI) { ctx.strokeStyle = 'rgba(255,240,220,0.25)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-4.6, 2); ctx.quadraticCurveTo(-3, R2 * 0.5, -10, R2 * 0.9); ctx.moveTo(-4.6, -2); ctx.quadraticCurveTo(-3, -R2 * 0.5, -10, -R2 * 0.9); ctx.stroke(); }
  const ty = v === 'long' || v === 'compound' ? R2 * 0.95 : R2 * 1.12, tx = v === 'long' || v === 'compound' ? -12 : -10;
  if (v === 'compound') { ctx.fillStyle = '#8a8e98'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(tx, s * ty, 3.4, 0, 7); fillO(ctx, '#8a8e98', 1.2); } ctx.strokeStyle = '#2a2830'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(tx, -ty); ctx.lineTo(tx - 2, ty); ctx.stroke(); }
  ctx.strokeStyle = v === 'spirit' ? '#cfefff' : '#e8e4d8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tx, -ty); ctx.lineTo(-8 - pull, 0); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(-6, -5); ctx.lineTo(-6, 5); ctx.stroke(); ctx.strokeStyle = '#3a2820'; ctx.lineWidth = 3.6; ctx.stroke(); ctx.lineCap = 'round';
  if (pull && f && f.st !== 'shoot') { ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-8 - pull, 0); ctx.lineTo(18, 0); ctx.stroke(); ctx.strokeStyle = '#a8865a'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = '#c9d0de'; ctx.beginPath(); ctx.moveTo(18, -2.4); ctx.lineTo(23, 0); ctx.lineTo(18, 2.4); ctx.fill(); ctx.fillStyle = '#c8c0b0'; ctx.beginPath(); ctx.moveTo(-10 - pull, 0); ctx.lineTo(-6 - pull, -2.6); ctx.lineTo(-3 - pull, 0); ctx.lineTo(-6 - pull, 2.6); ctx.fill(); }
  ctx.restore();
}
// súng: hệ toạ độ +x theo nòng, +y xuống; dựng hình theo kiểu (lục, ổ quay, săn, bắn tỉa, tiểu liên, trường, ống phóng, súng máy, phun lửa, năng lượng)
function drawGun(ctx, d, v, hx, hy, a, time, f) {
  const L = d.len || 30, c = d.c || '#4a4560', dk = shade(c, -0.3), metal = '#3a3a44', wood = '#6b4f3a';
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * R + Math.PI / 2); ctx.lineJoin = 'round';
  const rr = (x, y, w, h, fc, lw) => { ctx.beginPath(); ctx.rect(x, y, w, h); fillO(ctx, fc, lw || 1.6); };
  const hl = (x0, x1, y) => { if (HI) metalHL(ctx, x0, x1, y, 'rgba(255,250,235,0.3)'); };
  const grip = (x, ang, fc) => { ctx.beginPath(); ctx.moveTo(x - 3, 1); ctx.lineTo(x + 4, 1); ctx.lineTo(x + 4 - ang, 13); ctx.quadraticCurveTo(x - 1 - ang, 15, x - 4 - ang, 12); ctx.closePath(); fillO(ctx, fc, 1.6); if (HI) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let k = 0; k < 3; k++) { ctx.moveTo(x - 2 - ang * (0.3 + k * 0.2), 4 + k * 3); ctx.lineTo(x + 3 - ang * (0.3 + k * 0.2), 4 + k * 3); } ctx.stroke(); } };
  const guard = () => { ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(6, 3, 3.2, 0, Math.PI); ctx.stroke(); };
  const stock = (x, fc, cheek) => { ctx.beginPath(); ctx.moveTo(x, -4); ctx.lineTo(x - 22, -3); ctx.lineTo(x - 24, 7); ctx.quadraticCurveTo(x - 10, 6, x - 2, 3); ctx.closePath(); fillO(ctx, fc, 1.6); if (HI) { hl(x - 20, x - 2, -2.6); if (cheek) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x - 18, -3, 12, 2); } } };
  if (d.t === 'xbow') { // nỏ: báng gỗ, cánh cung thép, dây, mũi tên; nỏ liên châu có hộp tên
    stock(4, wood, 0); rr(-2, -3.6, L + 6, 6, wood); if (v === 'repeater') rr(6, -10, 16, 6.4, '#5a4030');
    ctx.strokeStyle = OUT; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(L - 4, -18); ctx.quadraticCurveTo(L + 6, -2, L - 4, 18); ctx.stroke(); ctx.strokeStyle = '#7a7e88'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L - 4, -18); ctx.lineTo(8, -1); ctx.lineTo(L - 4, 18); ctx.stroke(); ctx.fillStyle = '#c9d0de'; ctx.beginPath(); ctx.moveTo(L + 6, -3); ctx.lineTo(L + 11, -1); ctx.lineTo(L + 6, 1); ctx.fill(); ctx.strokeStyle = '#a8865a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(8, -1); ctx.lineTo(L + 6, -1); ctx.stroke(); guard(); ctx.restore(); return; }
  const sci = d.coil, kind = v || (d.barrels ? 'mini' : d.tank ? 'flame' : d.tube ? 'tube' : d.scope ? 'rifle' : d.wide ? 'pump' : d.mag ? 'smg' : 'pistol');
  switch (kind) {
    case 'pistol': case 'derringer': case 'revolver': {
      if (kind === 'revolver') { grip(-1, 4, wood); rr(-6, -6, 14, 7, c); ctx.beginPath(); ctx.rect(1, -6.4, 9, 8.6); fillO(ctx, dk, 1.5); if (HI) { ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(4, -6); ctx.lineTo(4, 2); ctx.moveTo(7, -6); ctx.lineTo(7, 2); ctx.stroke(); } rr(10, -5.4, L * 0.75, 4.2, c); ctx.fillStyle = OUT; ctx.fillRect(L * 0.75 + 7, -7.4, 2, 2); hl(-4, L * 0.75 + 8, -4.6); }
      else { grip(-1, 3, kind === 'derringer' ? '#8a6a3a' : dk); rr(-6, -6, L * 0.85, 6.4, c); if (HI) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let k = 0; k < 4; k++) { ctx.moveTo(-4 + k * 1.6, -5.4); ctx.lineTo(-4 + k * 1.6, -1.2); } ctx.stroke(); } rr(L * 0.85 - 6, -4.6, 4, 3.4, dk); hl(-4, L * 0.85 - 7, -5); }
      guard(); ctx.fillStyle = '#121018'; ctx.fillRect(L * 0.85 - 3, -4, 1.4, 2); break; }
    case 'smg': case 'assault': {
      if (kind === 'assault') stock(-6, dk, 0); else { ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(-16, -2); ctx.lineTo(-16, 5); ctx.stroke(); ctx.strokeStyle = metal; ctx.lineWidth = 1.2; ctx.stroke(); }
      grip(0, 3, dk); rr(-8, -6, L * 0.6 + 8, 8, c); ctx.beginPath(); ctx.moveTo(L * 0.22, 2); ctx.lineTo(L * 0.22 + 6, 2); ctx.lineTo(L * 0.22 + (kind === 'assault' ? 10 : 7), 15); ctx.lineTo(L * 0.22 + (kind === 'assault' ? 4 : 1), 15); ctx.closePath(); fillO(ctx, metal, 1.5);
      rr(L * 0.6, -5, L * 0.3, 5.6, kind === 'assault' ? dk : metal); rr(L * 0.88, -3.6, L * 0.16, 2.6, metal); ctx.fillStyle = OUT; ctx.fillRect(4, -8.4, 8, 2.4); if (HI) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let x = L * 0.62; x < L * 0.88; x += 2.6) { ctx.moveTo(x, -4); ctx.lineTo(x, -0.4); } ctx.stroke(); } hl(-6, L * 0.6, -5); guard(); break; }
    case 'rifle': case 'hunter': {
      stock(-6, kind === 'hunter' ? wood : dk, 1); grip(-2, 4, kind === 'hunter' ? wood : dk); rr(-6, -5.6, L * 0.5, 8, c); rr(L * 0.44, -4.2, L * 0.62, 3.6, metal);
      if (kind === 'hunter') rr(L * 0.4, -2, L * 0.36, 4.6, wood); ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(L * 0.2, -1); ctx.lineTo(L * 0.2 + 3, 3.6); ctx.stroke();
      if (d.scope) { rr(L * 0.02, -12.6, L * 0.38, 5, '#2a2a3a'); ctx.beginPath(); ctx.rect(L * 0.38, -14, 3, 7.8); fillO(ctx, '#2a2a3a', 1.2); ctx.beginPath(); ctx.rect(L * 0.02 - 2, -13.6, 3, 7); fillO(ctx, '#2a2a3a', 1.2); ctx.fillStyle = '#5ad8ff'; ctx.fillRect(L * 0.4 - 0.4, -12.4, 1.6, 3.6); ctx.fillStyle = OUT; ctx.fillRect(L * 0.12, -8, 2, 2.4); ctx.fillRect(L * 0.28, -8, 2, 2.4); hl(L * 0.04, L * 0.38, -11.6); }
      hl(-4, L * 0.44, -4.6); guard(); break; }
    case 'pump': case 'double': case 'blunder': {
      stock(-6, wood, 0); grip(-2, 4, wood); rr(-6, -6, 16, 8.6, c); rr(10, -5.4, L * 0.92, kind === 'double' ? 6.4 : 3.6, metal);
      if (kind === 'double' && HI) { ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(11, -2.2); ctx.lineTo(L * 0.92 + 9, -2.2); ctx.stroke(); }
      if (kind === 'pump') { rr(L * 0.38, -1.8, L * 0.3, 4.6, wood); if (HI) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let x = L * 0.4; x < L * 0.66; x += 2.2) { ctx.moveTo(x, -1.4); ctx.lineTo(x, 2.4); } ctx.stroke(); } }
      if (kind === 'blunder') { ctx.beginPath(); ctx.moveTo(L * 0.92 + 4, -5.4); ctx.lineTo(L * 0.92 + 12, -9); ctx.lineTo(L * 0.92 + 12, 4); ctx.lineTo(L * 0.92 + 4, 0); ctx.closePath(); fillO(ctx, '#a8864a', 1.5); }
      hl(12, L * 0.92 + 8, -4.6); guard(); break; }
    case 'tube': case 'drum': {
      const r = L > 50 ? 7.6 : 6.4, x0 = -L * 0.32; ctx.beginPath(); ctx.rect(x0, -r - 2, L * 1.15, r * 2); fillO(ctx, c, 1.8); ctx.beginPath(); ctx.rect(x0 - 2, -r - 3.4, 6, r * 2 + 2.8); fillO(ctx, dk, 1.4); ctx.beginPath(); ctx.rect(x0 + L * 1.15 - 4, -r - 3.6, 7, r * 2 + 3.2); fillO(ctx, dk, 1.4);
      if (kind === 'drum' || v === 'drum') { ctx.beginPath(); ctx.arc(L * 0.2, 4, 7, 0, 7); fillO(ctx, metal, 1.6); }
      grip(2, 2, metal); ctx.beginPath(); ctx.rect(L * 0.3, r - 2, 4, 8); fillO(ctx, metal, 1.2); ctx.beginPath(); ctx.rect(L * 0.1, -r - 7, 7, 5); fillO(ctx, metal, 1.2);
      if (HI) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x0 + 3, 1, L * 1.15 - 6, r - 3); ctx.fillStyle = '#ffd34e'; ctx.fillRect(L * 0.72, -r - 2, 3, r * 2); hl(x0 + 4, x0 + L * 1.15 - 4, -r); } guard(); break; }
    case 'mini': {
      const sp = (f && f.spin || 0) * time * 30; ctx.beginPath(); ctx.rect(-10, -9, L * 0.5, 16); fillO(ctx, c, 1.8); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-4, -9); ctx.quadraticCurveTo(4, -17, 12, -9); ctx.stroke(); ctx.strokeStyle = metal; ctx.lineWidth = 1.4; ctx.stroke();
      for (let i = 0; i < 3; i++) { const k = (i + Math.floor(sp)) % 3; rr(L * 0.4, -7 + i * 4.4, L * 0.66, 3.6, k === 0 ? '#9aa0b8' : k === 1 ? '#6a7088' : '#4a5068', 1.2); } rr(L * 0.42, -8.6, 4, 15, metal); rr(L * 0.9, -8.6, 4, 15, metal);
      ctx.fillStyle = '#b8903e'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.rect(4 + i * 3.2, 7 + i * 1.6, 2.4, 4); ctx.fill(); } grip(2, 2, metal); hl(-8, L * 0.5 - 12, -7.6); break; }
    case 'flame': {
      ctx.beginPath(); ctx.ellipse(L * 0.16, 8, 10, 6, 0, 0, 7); fillO(ctx, '#a8402a', 1.8); if (HI) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L * 0.16 - 6, 3); ctx.lineTo(L * 0.16 - 6, 13); ctx.moveTo(L * 0.16 + 6, 3); ctx.lineTo(L * 0.16 + 6, 13); ctx.stroke(); metalHL(ctx, L * 0.16 - 7, L * 0.16 + 6, 3.6, 'rgba(255,240,220,0.4)'); }
      grip(-2, 3, metal); rr(-8, -6, L * 0.6, 8, c); rr(L * 0.5, -4, L * 0.5, 4.4, metal); rr(L * 0.96, -5.4, 4, 7, '#6a6a74');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,150,60,0.9)'; ctx.beginPath(); ctx.arc(L + 3, -1.6, 2 + Math.sin(time * 30), 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; hl(-6, L * 0.6 - 10, -5); guard(); break; }
  }
  if (sci) { // súng năng lượng: cuộn dây sáng + lõi phát quang ở miệng nòng
    ctx.strokeStyle = c === '#7ab8ff' ? '#cfefff' : '#d0b8ff'; ctx.lineWidth = 1.6; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(L * 0.32 + i * 5, -1.6, 2.4, 6.4, 0, 0, 7); ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(c, 0.5 + Math.round(Math.sin(time * 20) * 4) / 20); ctx.beginPath(); ctx.arc(L * 1.04, -1.6, 4, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore();
}

// ---------- quần áo, đầu ----------
const DREAD = [-3, -14.4, -7.6, -12.8, -11, -9.4, -12.8, -4.6, -12.4, 0.6];
function drawHair(ctx, look, hx, hy, face, t, flat) {
  const c = hairTone(look.hairC || '#2a2030'), st = look.hair;
  if (st === 'bald') { if (flat || !HI) return; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,240,225,0.13)'; ctx.beginPath(); ctx.ellipse(hx + 2, hy - 10.6, 5.6, 2.6, 0.25, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; return; }
  if (st === 'undercut') { // hai bên cạo sát (chân tóc mờ), phần đỉnh dày vuốt ngược ra sau
    if (!flat) { ctx.fillStyle = rgba(c.length === 4 ? '#ffffff' : c, 0.3); ctx.beginPath(); ctx.moveTo(hx + 8.6, hy - 7.6); ctx.lineTo(hx - 13.2, hy - 8); ctx.quadraticCurveTo(hx - 13.8, hy - 1, hx - 12.6, hy + 3); ctx.lineTo(hx - 8.6, hy + 2.6); ctx.lineTo(hx - 6.6, hy - 3.2); ctx.lineTo(hx + 1, hy - 5.4); ctx.closePath(); ctx.fill(); } }
  if (st === 'mohawk' && !flat) { ctx.fillStyle = rgba(c.length === 4 ? '#ffffff' : c, 0.26); ctx.beginPath(); ctx.moveTo(hx + 9, hy - 8.6); ctx.quadraticCurveTo(hx + 2, hy - 14.6, hx - 6, hy - 14); ctx.quadraticCurveTo(hx - 13.6, hy - 11, hx - 12.8, hy + 2); ctx.lineTo(hx - 8.6, hy + 2.6); ctx.lineTo(hx - 6.6, hy - 3.2); ctx.lineTo(hx + 0.4, hy - 5.6); ctx.lineTo(hx + 2.6, hy - 6.6); ctx.closePath(); ctx.fill(); }
  if (st === 'shaved') { if (flat) return; ctx.fillStyle = rgba(c.length === 4 ? '#ffffff' : c, 0.34); ctx.beginPath(); ctx.moveTo(hx + 9.6, hy - 8); ctx.quadraticCurveTo(hx + 4, hy - 15.6, hx - 4, hy - 14.8); ctx.quadraticCurveTo(hx - 13.6, hy - 12, hx - 12.8, hy + 2); ctx.lineTo(hx - 8.6, hy + 2.6); ctx.lineTo(hx - 6.6, hy - 3.2); ctx.lineTo(hx + 0.4, hy - 5.6); ctx.lineTo(hx + 1, hy - 0.6); ctx.lineTo(hx + 2.6, hy - 6.6); ctx.closePath(); ctx.fill(); return; }
  if (flat) ctx.fillStyle = c; else { const g = ctx.createLinearGradient(hx + 6, hy - 26, hx - 10, hy + 8); g.addColorStop(0, shade(c, 0.2)); g.addColorStop(0.45, c); g.addColorStop(1, shade(c, -0.42)); ctx.fillStyle = g; } ctx.strokeStyle = flat ? OL : rgba(mix(c.length === 4 ? '#ffffff' : c, '#0a0608', 0.62), 0.85); ctx.lineWidth = 0.9;
  ctx.beginPath();
  const crop = () => { ctx.moveTo(hx + 10.4, hy - 6.4); ctx.quadraticCurveTo(hx + 9.4, hy - 14.6, hx + 0.4, hy - 15.6); ctx.quadraticCurveTo(hx - 12.6, hy - 15.4, hx - 13.6, hy - 3.6); ctx.lineTo(hx - 12.8, hy + 3.6); ctx.lineTo(hx - 10.2, hy + 4.6); ctx.lineTo(hx - 9, hy - 0.8); ctx.lineTo(hx - 6.6, hy - 3.6); ctx.lineTo(hx - 0.6, hy - 5.4); ctx.lineTo(hx + 0.6, hy + 0.6); ctx.lineTo(hx + 2.2, hy - 6); ctx.lineTo(hx + 5.6, hy - 7.6); ctx.lineTo(hx + 7.4, hy - 6.4); ctx.closePath(); };
  switch (st) {
    case 'spiky': // tóc dựng rối (ngắn, lọn nhọn tự nhiên – không kiểu hoạt hình)
      ctx.moveTo(hx + 10.6, hy - 5.6); ctx.lineTo(hx + 12.8, hy - 9.6); ctx.lineTo(hx + 8.8, hy - 10.8); ctx.lineTo(hx + 9.8, hy - 15.6); ctx.lineTo(hx + 4.2, hy - 14); ctx.lineTo(hx + 2.6, hy - 19); ctx.lineTo(hx - 1.8, hy - 15.6); ctx.lineTo(hx - 6.6, hy - 19.4); ctx.lineTo(hx - 8, hy - 14.6); ctx.lineTo(hx - 13.8, hy - 15.6); ctx.lineTo(hx - 12.6, hy - 10.6); ctx.lineTo(hx - 16.8, hy - 7.2); ctx.lineTo(hx - 13.4, hy - 3.8); ctx.lineTo(hx - 15.2, hy + 1.6); ctx.lineTo(hx - 11.6, hy + 2.4); ctx.lineTo(hx - 9.6, hy + 5.2); ctx.lineTo(hx - 8.6, hy - 0.6); ctx.lineTo(hx - 6.6, hy - 3.6); ctx.lineTo(hx - 0.6, hy - 5.4); ctx.lineTo(hx + 0.6, hy + 0.4); ctx.lineTo(hx + 2.2, hy - 6); ctx.lineTo(hx + 5.6, hy - 7.6); ctx.lineTo(hx + 7.6, hy - 6.2); break;
    case 'short': crop(); break;
    case 'topknot': crop(); ctx.moveTo(hx - 0.4, hy - 18.6); ctx.ellipse(hx - 4.6, hy - 18.4, 4.4, 3.4, -0.35, 0, Math.PI * 2); break;
    case 'braid': { crop(); const sw = Math.sin(t * 5.5) * 2.4; for (let i = 0; i < 5; i++) { const bx = hx - 13 - i * 1.6 + sw * i * 0.3, by = hy + 1 + i * 4.6; ctx.moveTo(bx + 2.8, by); ctx.ellipse(bx, by, 2.8 - i * 0.25, 3, 0.3, 0, Math.PI * 2); } break; }
    case 'wild': { const sw = Math.sin(t * 5) * 1.6; ctx.moveTo(hx + 11, hy - 5); ctx.lineTo(hx + 13, hy - 12); ctx.lineTo(hx + 6, hy - 12.5); ctx.lineTo(hx + 6.4, hy - 19); ctx.lineTo(hx - 1, hy - 15.4); ctx.lineTo(hx - 4, hy - 19); ctx.lineTo(hx - 8, hy - 15); ctx.lineTo(hx - 15, hy - 16); ctx.lineTo(hx - 14, hy - 10); ctx.lineTo(hx - 22, hy - 6); ctx.lineTo(hx - 16, hy - 2); ctx.lineTo(hx - 21, hy + 6 + sw); ctx.lineTo(hx - 14, hy + 5); ctx.lineTo(hx - 17, hy + 15 + sw); ctx.lineTo(hx - 10, hy + 8); ctx.lineTo(hx - 9, hy + 15 + sw); ctx.lineTo(hx - 6, hy + 4); ctx.lineTo(hx - 6, hy - 3); ctx.lineTo(hx + 1, hy - 6); break; }
    case 'tied': { ctx.arc(hx - 1, hy - 2.4, 13.4, Math.PI * 0.9, Math.PI * 1.85); ctx.quadraticCurveTo(hx + 10.6, hy - 6.2, hx + 6.4, hy - 6.2); ctx.lineTo(hx + 2.4, hy - 5.6); ctx.lineTo(hx + 1, hy + 0.4); ctx.lineTo(hx - 0.6, hy - 4.6); ctx.lineTo(hx - 12, hy + 6); ctx.closePath(); ctx.fill(); ctx.stroke(); const sw = Math.sin(t * 6) * 4; ctx.beginPath(); ctx.moveTo(hx - 12, hy - 6); ctx.quadraticCurveTo(hx - 28, hy - 6 + sw, hx - 30, hy + 12 + sw); ctx.quadraticCurveTo(hx - 22, hy + 2, hx - 12, hy - 1); break; }
    case 'long': ctx.arc(hx - 1, hy - 2.4, 13.4, Math.PI * 0.9, Math.PI * 1.85); ctx.quadraticCurveTo(hx + 10.6, hy - 6.2, hx + 6.4, hy - 6.2); ctx.lineTo(hx + 2.4, hy - 5.6); ctx.lineTo(hx + 1, hy + 0.4); ctx.lineTo(hx - 0.6, hy - 4.6); ctx.lineTo(hx - 2, hy - 3); ctx.lineTo(hx - 6, hy + 26 + Math.sin(t * 5) * 2); ctx.lineTo(hx - 16, hy + 22); ctx.lineTo(hx - 14, hy + 4); break;
    case 'mohawk': ctx.moveTo(hx + 8, hy - 10.6); ctx.lineTo(hx + 7.4, hy - 17); ctx.lineTo(hx + 2.4, hy - 16.4); ctx.lineTo(hx - 0.6, hy - 20.6); ctx.lineTo(hx - 5, hy - 16.8); ctx.lineTo(hx - 9.4, hy - 19); ctx.lineTo(hx - 11, hy - 14); ctx.lineTo(hx - 15.6, hy - 12.4); ctx.lineTo(hx - 12.6, hy - 8.4); ctx.quadraticCurveTo(hx - 4, hy - 12.6, hx + 8, hy - 10.6); break;
    case 'swept': ctx.moveTo(hx + 12, hy - 2); ctx.quadraticCurveTo(hx + 14, hy - 18, hx - 2, hy - 16); ctx.lineTo(hx - 24, hy - 10); ctx.lineTo(hx - 14, hy - 4); ctx.lineTo(hx - 22, hy + 4); ctx.lineTo(hx - 12, hy + 6); ctx.lineTo(hx - 6, hy - 4); ctx.lineTo(hx + 4, hy - 8); break;
    case 'undercut': ctx.moveTo(hx + 11.6, hy - 7.4); ctx.quadraticCurveTo(hx + 10.6, hy - 19.6, hx + 0.6, hy - 19.8); ctx.quadraticCurveTo(hx - 10.6, hy - 19.8, hx - 16.4, hy - 12.4); ctx.lineTo(hx - 14.4, hy - 11.6); ctx.lineTo(hx - 15.4, hy - 8.4); ctx.quadraticCurveTo(hx - 4, hy - 12.2, hx + 4.4, hy - 9.6); ctx.lineTo(hx + 8.4, hy - 8.4); break;
    case 'ponytail': { crop(); const sw = Math.sin(t * 5.6) * 2.6; ctx.moveTo(hx - 9, hy - 14.6); ctx.quadraticCurveTo(hx - 21, hy - 18 + sw * 0.3, hx - 24.6 + sw * 0.5, hy - 5); ctx.quadraticCurveTo(hx - 26 + sw, hy + 8, hx - 21.4 + sw * 1.4, hy + 18); ctx.quadraticCurveTo(hx - 21.6 + sw * 0.6, hy + 4, hx - 14.6, hy - 9); ctx.closePath(); break; }
    case 'bun': crop(); ctx.moveTo(hx - 8.4, hy - 6.6); ctx.ellipse(hx - 13.8, hy - 6.4, 5.4, 5, 0.2, 0, Math.PI * 2); break;
    case 'curly': { const cx = hx - 1, cy = hy - 2.4; let a = -0.2 * Math.PI; ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      for (let i = 0; i < 9; i++) { const a2 = a - 0.125 * Math.PI, am = (a + a2) / 2; ctx.quadraticCurveTo(cx + Math.cos(am) * 18.4, cy + Math.sin(am) * 18, cx + Math.cos(a2) * 14.6, cy + Math.sin(a2) * 14.4); a = a2; }
      ctx.lineTo(hx - 10, hy + 5.6); ctx.lineTo(hx - 8.6, hy - 0.6); ctx.lineTo(hx - 2, hy - 5); ctx.lineTo(hx + 4, hy - 6.6); ctx.lineTo(hx + 8, hy - 6.8); break; }
    case 'dreads': crop(); break;
  }
  ctx.closePath(); ctx.fill(); ctx.stroke(); if (!flat && HI) hairStrands(ctx, c, hx, hy, st);
  if (st === 'dreads') { // lọn tết dày rủ sau gáy
    const sw = Math.sin(t * 5) * 1.6, S0 = DREAD; ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? (flat ? c : shade(c, 0.04)) : OL; ctx.lineWidth = pass ? 2.8 : 4.8; ctx.beginPath();
      for (let i = 0; i < S0.length; i += 2) { const x = hx + S0[i], y = hy + S0[i + 1], k = i / 2; ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 4 - k, y + 10, x - 5 - k * 1.6 + sw * (1 + k * 0.3), y + 21 - k * 1.4); } ctx.stroke(); } }
  if (st === 'ponytail' || st === 'bun') { ctx.strokeStyle = '#7a1e22'; ctx.lineWidth = 2; ctx.beginPath(); if (st === 'bun') { ctx.moveTo(hx - 10, hy - 11); ctx.lineTo(hx - 17.4, hy - 1.6); } else { ctx.moveTo(hx - 12.2, hy - 15.2); ctx.lineTo(hx - 14.6, hy - 10.8); } ctx.stroke(); }
  if (flat || !HI) return;
  if (st === 'curly') { ctx.strokeStyle = 'rgba(0,0,0,0.26)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i < 7; i++) { const x = hx - 10 + (i % 4) * 5.4, y = hy - 13 + (i >> 2) * 6; ctx.moveTo(x + 2.2, y); ctx.arc(x, y, 2.2, 0, 4.2); } ctx.stroke(); return; }
  if (st === 'topknot') { ctx.strokeStyle = '#7a1e22'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx - 2.6, hy - 15.4); ctx.lineTo(hx - 1.2, hy - 17.8); ctx.stroke(); }
}
// sợi tóc theo hướng chải (cắt trong khối tóc) + ánh bóng tóc phía trên – khối tóc mềm, có chất sợi
function hairStrands(ctx, c, hx, hy, st) {
  // không cắt (clip): sợi kết thúc trong khối tóc (bán kính < vành tóc)
  ctx.lineCap = 'round'; const px = hx + 3, py = hy - 14.2; ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.75; ctx.beginPath();
  for (let i = 0; i < 9; i++) { const th = -1.15 - i * 0.24, r = 12.2, ex = hx - 1 + Math.cos(th) * r, ey = hy - 2 + Math.sin(th) * r, cx = (px + ex) / 2 + Math.cos(th) * 2.6, cy = (py + ey) / 2 + Math.sin(th) * 2.6;
    ctx.moveTo(px - i * 0.5, py + i * 0.3); ctx.quadraticCurveTo(cx, cy, ex, ey); }
  ctx.stroke();
  ctx.strokeStyle = rgba(mix(c.length === 4 ? '#ffffff' : c, '#fff4e4', 0.45), 0.3); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(hx - 0.6, hy - 1.6, 11.6, -2.05, -1.1); ctx.stroke();
}
const STEEL = '#5f636d';
function drawHeadgear(ctx, lk, hx, hy, t, vx, flat) {
  if (!lk) return; const c = mute(lk.c); ctx.strokeStyle = OL; ctx.lineWidth = 1.3;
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
  const hurt = f.st === 'hit' || f.dead || f.st === 'down', hc = hairTone(look.hairC || '#2a2030'), dk = 'rgba(46,18,14,';
  // hốc mắt sâu dưới gờ mày (bóng đậm – ánh mắt nghiêm, không mắt to hoạt hình)
  ctx.fillStyle = dk + '0.3)'; ctx.beginPath(); ctx.ellipse(hx + 8.8, hy - 1.4, 3.6, 2.3, -0.08, 0, 7); ctx.fill();
  if (hurt) { ctx.strokeStyle = 'rgba(24,12,12,0.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx + 6.6, hy - 1.6); ctx.quadraticCurveTo(hx + 8.6, hy - 0.4, hx + 10.8, hy - 1.4); ctx.stroke(); }
  else { const gold = f.fx && f.fx.gold, rg = f.fx && f.fx.rage > 0, glow = rg || (e.boss && !gold);
    ctx.fillStyle = '#cfc4b6'; ctx.beginPath(); ctx.moveTo(hx + 6.8, hy - 1.3); ctx.quadraticCurveTo(hx + 8.8, hy - 2.7, hx + 10.9, hy - 1.5); ctx.quadraticCurveTo(hx + 8.8, hy - 0.2, hx + 6.8, hy - 1.3); ctx.fill();
    ctx.fillStyle = rg ? '#ff3a2a' : gold ? '#3ac0a0' : e.boss ? '#d8962e' : look.eye || '#2a1e1a'; ctx.beginPath(); ctx.arc(hx + 9.3, hy - 1.45, 1.05, 0, 7); ctx.fill();
    if (glow) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rg ? 'rgba(255,60,40,0.5)' : 'rgba(255,160,60,0.32)'; ctx.beginPath(); ctx.ellipse(hx + 9.6, hy - 1.5, rg ? 5 : 3.4, rg ? 2 : 1.4, -0.1, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.strokeStyle = 'rgba(20,10,10,0.9)'; ctx.lineWidth = 1.15; ctx.beginPath(); ctx.moveTo(hx + 6.4, hy - 1.2); ctx.quadraticCurveTo(hx + 8.8, hy - 3.1, hx + 11.2, hy - 1.6); ctx.stroke(); // mi trên dày
    if (HI) { ctx.strokeStyle = dk + '0.45)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(hx + 7.2, hy - 0.4); ctx.quadraticCurveTo(hx + 9, hy + 0.3, hx + 10.6, hy - 0.8); ctx.moveTo(hx + 6.8, hy - 3.6); ctx.quadraticCurveTo(hx + 8.8, hy - 4.4, hx + 10.6, hy - 3.4); ctx.stroke(); } }
  // mày rậm ngắn, hạ thấp sát mắt (cau mày)
  ctx.fillStyle = shade(hc.length === 4 ? '#3a3030' : hc, -0.3); ctx.beginPath(); ctx.moveTo(hx + 5.4, hy - 5); ctx.quadraticCurveTo(hx + 8.6, hy - 6.2, hx + 12.2, hy - 3.9); ctx.lineTo(hx + 11.8, hy - 3.1); ctx.quadraticCurveTo(hx + 8.6, hy - 4.8, hx + 5.6, hy - 4); ctx.closePath(); ctx.fill();
  // cánh mũi + bóng dưới mũi, nếp mũi-má, nếp nhăn giữa mày
  ctx.strokeStyle = dk + '0.55)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx + 11, hy + 3.6); ctx.quadraticCurveTo(hx + 10.8, hy + 4.9, hx + 12.4, hy + 4.9); ctx.stroke();
  if (HI) { ctx.strokeStyle = dk + '0.22)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx + 10.4, hy + 4.4); ctx.quadraticCurveTo(hx + 9.4, hy + 6.4, hx + 9.9, hy + 8.6); ctx.moveTo(hx + 11.4, hy - 4.6); ctx.lineTo(hx + 11, hy - 6.4); ctx.stroke(); }
  if (!maskLow) { ctx.strokeStyle = dk + '0.7)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(hx + 10.2, hy + 7.6); ctx.quadraticCurveTo(hx + 11.4, hy + 7.3, hx + 12.5, hy + 7.4); ctx.stroke(); // miệng mím
    if (HI) { ctx.fillStyle = dk + '0.16)'; ctx.beginPath(); ctx.ellipse(hx + 11.2, hy + 9.4, 1.6, 0.6, 0, 0, 7); ctx.fill(); } }
  const mk = look.mark !== undefined ? look.mark : e.mark, beard = look.beard !== undefined ? look.beard : e.beard;
  if (mk === 'paint') { ctx.fillStyle = rgba(look.markC || e.paint || '#1a1418', 0.6); ctx.beginPath(); ctx.moveTo(hx + 2, hy - 4.4); ctx.lineTo(hx + 13, hy - 4); ctx.lineTo(hx + 12.6, hy + 0.8); ctx.lineTo(hx + 2, hy + 1.4); ctx.closePath(); ctx.fill(); }
  else if (mk && mk !== 'scar') faceMark(ctx, mk, look.markC, hx, hy);
  if (mk === 'scar') { ctx.strokeStyle = 'rgba(120,50,50,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx + 5.4, hy - 9.4); ctx.lineTo(hx + 9.8, hy + 3.6); ctx.stroke(); ctx.strokeStyle = 'rgba(255,225,205,0.45)'; ctx.lineWidth = 0.6; ctx.stroke(); ctx.strokeStyle = 'rgba(120,50,50,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i < 3; i++) { const x = hx + 6.4 + i * 1.3, y = hy - 6.4 + i * 3.8; ctx.moveTo(x - 1.3, y + 0.5); ctx.lineTo(x + 1.3, y - 0.5); } ctx.stroke(); }
  if (beard && !maskLow) drawBeard(ctx, beard, hc, hx, hy, f);
}
// dấu ấn trên mặt (người chơi chọn, hoặc đấu sĩ máy theo tên)
function faceMark(ctx, mk, mc, hx, hy) {
  switch (mk) {
    case 'tiger': ctx.fillStyle = rgba(mc || '#1a1216', 0.62); ctx.beginPath(); for (let i = 0; i < 3; i++) { const x = hx + 3.6 + i * 2.2, y = hy + 1.6 + i * 2.4; ctx.moveTo(x + 3.4, y - 0.6); ctx.quadraticCurveTo(x - 1, y - 1.4, x - 5.6 + i, y + 0.6); ctx.quadraticCurveTo(x - 0.6, y + 0.6, x + 3.4, y + 0.6); } ctx.fill(); break;
    case 'tears': ctx.strokeStyle = rgba(mc || '#8a1a1a', 0.75); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(hx + 6.6, hy + 0.6); ctx.quadraticCurveTo(hx + 6.2, hy + 4, hx + 5.4, hy + 8.4); ctx.moveTo(hx + 8.4, hy + 0.8); ctx.quadraticCurveTo(hx + 8.2, hy + 3.4, hx + 7.6, hy + 6.2); ctx.stroke(); break;
    case 'sigil': ctx.fillStyle = rgba(mc || '#9e1f2a', 0.85); ctx.beginPath(); ctx.moveTo(hx + 8.6, hy - 12.4); ctx.lineTo(hx + 9.8, hy - 10.2); ctx.lineTo(hx + 8.6, hy - 8); ctx.lineTo(hx + 7.4, hy - 10.2); ctx.closePath(); ctx.fill(); break;
    case 'tattoo': ctx.strokeStyle = rgba(mc || '#1e2a4a', 0.6); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx + 4.6, hy - 9.6); ctx.quadraticCurveTo(hx + 0.6, hy - 6, hx + 1.6, hy - 0.6); ctx.quadraticCurveTo(hx + 2.6, hy + 4.6, hx + 6.6, hy + 7.4);
      ctx.moveTo(hx + 1.2, hy - 4); ctx.lineTo(hx + 4.2, hy - 4.8); ctx.moveTo(hx + 1.8, hy + 1); ctx.lineTo(hx + 4.6, hy + 1.6); ctx.moveTo(hx + 3.4, hy + 4.6); ctx.lineTo(hx + 5.6, hy + 3.6); ctx.stroke(); break;
    case 'patch': ctx.strokeStyle = '#1a1416'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx + 4.6, hy - 4.2); ctx.lineTo(hx - 11.6, hy - 8.6); ctx.moveTo(hx + 5, hy + 0.4); ctx.lineTo(hx - 3, hy + 3.4); ctx.stroke();
      ctx.fillStyle = '#1e1a1c'; ctx.beginPath(); ctx.ellipse(hx + 7.8, hy - 1.8, 3.8, 3.2, -0.1, 0, 7); ctx.fill(); if (HI) { ctx.strokeStyle = 'rgba(255,240,220,0.16)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(hx + 7.8, hy - 1.8, 2.6, 3.6, 5.2); ctx.stroke(); } break;
  }
}
function drawBeard(ctx, b, c, hx, hy, f) {
  if (b === 'stubble') { ctx.fillStyle = rgba(c.length === 4 ? '#ffffff' : c, 0.3); ctx.beginPath(); ctx.moveTo(hx - 2.6, hy + 3); ctx.quadraticCurveTo(hx - 1.6, hy + 11, hx + 4.6, hy + 13.4); ctx.quadraticCurveTo(hx + 9.6, hy + 14, hx + 11.2, hy + 9.6); ctx.lineTo(hx + 11.6, hy + 5); ctx.lineTo(hx + 7.2, hy + 5.4); ctx.lineTo(hx + 6.6, hy + 8.6); ctx.quadraticCurveTo(hx + 3, hy + 8, hx + 1.4, hy + 3.6); ctx.closePath(); ctx.fill(); return; }
  const g = shade(c, -0.08); ctx.fillStyle = g; ctx.strokeStyle = rgba(mix(c.length === 4 ? '#ffffff' : c, '#0a0608', 0.6), 0.8); ctx.lineWidth = 0.8; ctx.beginPath();
  if (b === 'full') { const sw = Math.sin((f.vx || 0) * 0.01) * 1.5; ctx.moveTo(hx - 2.8, hy + 1.6); ctx.quadraticCurveTo(hx - 2.4, hy + 12, hx + 3 + sw, hy + 19); ctx.quadraticCurveTo(hx + 7 + sw, hy + 19.4, hx + 9.6, hy + 15); ctx.quadraticCurveTo(hx + 12, hy + 11, hx + 12.2, hy + 5); ctx.lineTo(hx + 7.2, hy + 5.2); ctx.quadraticCurveTo(hx + 6.4, hy + 8.4, hx + 8.6, hy + 9); ctx.lineTo(hx + 10, hy + 8.8); ctx.lineTo(hx + 7.2, hy + 10.4); ctx.quadraticCurveTo(hx + 3, hy + 9, hx + 1.2, hy + 2.6); ctx.closePath(); }
  else if (b === 'goatee') { ctx.moveTo(hx + 6, hy + 8.8); ctx.quadraticCurveTo(hx + 6.6, hy + 15, hx + 9.4, hy + 15.6); ctx.quadraticCurveTo(hx + 11.4, hy + 13, hx + 11, hy + 9); ctx.closePath(); ctx.moveTo(hx + 7, hy + 6.8); ctx.quadraticCurveTo(hx + 9.6, hy + 4.6, hx + 12, hy + 5.8); ctx.lineTo(hx + 11.8, hy + 6.8); ctx.quadraticCurveTo(hx + 9.6, hy + 6.2, hx + 7, hy + 7.8); ctx.closePath(); }
  else if (b === 'chin') { ctx.moveTo(hx - 3.4, hy - 1); ctx.quadraticCurveTo(hx - 2.8, hy + 11, hx + 4.6, hy + 14.6); ctx.quadraticCurveTo(hx + 10, hy + 15.2, hx + 12, hy + 10.8); ctx.lineTo(hx + 10.4, hy + 10); ctx.quadraticCurveTo(hx + 8.4, hy + 12.4, hx + 5, hy + 12.2); ctx.quadraticCurveTo(hx + 0.4, hy + 10, hx - 0.6, hy - 1); ctx.closePath(); }
  else if (b === 'long' || b === 'fork') { const sw = Math.sin(performance.now() * 0.003) * 1.2, L = b === 'long' ? 31 : 21; ctx.moveTo(hx - 2.8, hy + 1.6); ctx.quadraticCurveTo(hx - 2.6, hy + 14, hx + 2.6 + sw, hy + L); ctx.quadraticCurveTo(hx + 5.6 + sw, hy + L + 2, hx + 7 + sw, hy + L - 3); ctx.quadraticCurveTo(hx + 12.6, hy + 13, hx + 12.2, hy + 5); ctx.lineTo(hx + 7.2, hy + 5.2); ctx.quadraticCurveTo(hx + 6.4, hy + 8.4, hx + 8.6, hy + 9); ctx.lineTo(hx + 10, hy + 8.8); ctx.lineTo(hx + 7.2, hy + 10.4); ctx.quadraticCurveTo(hx + 3, hy + 9, hx + 1.2, hy + 2.6); ctx.closePath(); }
  else if (b === 'mustache') { const sw = Math.sin(performance.now() * 0.004) * 0.8; ctx.moveTo(hx + 12.4, hy + 5.4); ctx.quadraticCurveTo(hx + 9, hy + 4.4, hx + 7, hy + 7); ctx.quadraticCurveTo(hx + 5.6, hy + 12, hx + 5 + sw, hy + 17); ctx.lineTo(hx + 6.2 + sw, hy + 17); ctx.quadraticCurveTo(hx + 7.2, hy + 11, hx + 8.6, hy + 7.8); ctx.quadraticCurveTo(hx + 10.4, hy + 6.6, hx + 12.4, hy + 6.8); ctx.closePath(); }
  ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.7; ctx.beginPath();
  if (b === 'full' || b === 'long' || b === 'fork') { const L = b === 'long' ? 12 : b === 'fork' ? 3 : 0; for (let i = 0; i < 4; i++) { ctx.moveTo(hx + i * 2.4, hy + 8 + i * 0.6); ctx.quadraticCurveTo(hx + 1 + i * 2.4, hy + 13 + L * 0.5, hx + 2.6 + i * 1.6, hy + 17 + L - i * 0.6); } } ctx.stroke();
  if (b === 'fork') { ctx.lineCap = 'round'; for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? g : OL; ctx.lineWidth = pass ? 2.4 : 4.2; ctx.beginPath(); ctx.moveTo(hx + 3.6, hy + 20); ctx.lineTo(hx + 3, hy + 29); ctx.moveTo(hx + 7.6, hy + 19); ctx.lineTo(hx + 8.2, hy + 28); ctx.stroke(); }
    ctx.fillStyle = '#b8a070'; ctx.fillRect(hx + 1.6, hy + 25, 2.8, 1.8); ctx.fillRect(hx + 6.8, hy + 24.4, 2.8, 1.8); }
}

const JZ = [0, 0, 0, 9, 10, -9, -10, 6, 7, -6, -7, 9, -9];
// bề rộng chi (người lớn ~7,5 đầu): vai-delta dày, bắp tay/cẳng tay chắc, đùi to, bắp chân nổi phía sau; [phía sau ×5, phía trước ×5]
const AW = [13.6, 12.4, 8.4, 10.6, 6.8, 13, 13.6, 8.6, 11.8, 6.6], LGW = [18, 16.4, 11.2, 14.6, 8.2, 17, 18.4, 12.2, 11.4, 8.6];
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
function pauldron(ctx, x, y, ax, ay, kind, c, O, flat, sz, trim, spk) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(ay, ax)); ctx.scale(sz, sz); ctx.lineJoin = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 1.6;
  if (spk && kind === 'metal') { // gai nhọn trên vai trùm (vẽ trước để chân gai nằm dưới tấm giáp)
    ctx.fillStyle = flat ? c : '#3a3640'; ctx.beginPath(); ctx.moveTo(-8.6, 1.4); ctx.lineTo(-17.4, 9.6); ctx.lineTo(-5.4, 7.4); ctx.moveTo(-3.4, 7.6); ctx.lineTo(-7.4, 18.4); ctx.lineTo(1.4, 9.4); ctx.fill(); ctx.stroke();
  }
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
// ---------- đầu người thật: hộp sọ, trán, gờ mày, sống mũi, môi, cằm vuông, góc hàm (mặt nhìn nghiêng 3/4 về +x) ----------
const HEADK = 0.74, HGR = new Map(), TGR = new Map(); let WG = null;
function headPath(ctx, hx, hy) {
  ctx.beginPath(); ctx.moveTo(hx + 9.4, hy - 10.2);
  ctx.quadraticCurveTo(hx + 11.7, hy - 7.4, hx + 11.6, hy - 4.6); // trán
  ctx.quadraticCurveTo(hx + 12.5, hy - 3.4, hx + 11.7, hy - 2.1); // gờ mày
  ctx.quadraticCurveTo(hx + 11.2, hy - 1.2, hx + 11.6, hy - 0.4); // hốc mắt
  ctx.quadraticCurveTo(hx + 13.4, hy + 1.8, hx + 14.4, hy + 3.5); // sống mũi
  ctx.quadraticCurveTo(hx + 14.5, hy + 4.7, hx + 12.7, hy + 4.8); // chóp mũi
  ctx.lineTo(hx + 12.5, hy + 5.7);
  ctx.quadraticCurveTo(hx + 13.2, hy + 6.4, hx + 12.7, hy + 7.2); // môi trên
  ctx.lineTo(hx + 12.3, hy + 7.5);
  ctx.quadraticCurveTo(hx + 12.9, hy + 8.3, hx + 12.1, hy + 9.1); // môi dưới
  ctx.quadraticCurveTo(hx + 11.4, hy + 9.6, hx + 11.9, hy + 10.6);
  ctx.quadraticCurveTo(hx + 12.5, hy + 12.9, hx + 10.2, hy + 13.7); // cằm
  ctx.quadraticCurveTo(hx + 5.6, hy + 14.1, hx + 1.2, hy + 10.6); // dưới hàm → góc hàm
  ctx.quadraticCurveTo(hx - 1.4, hy + 8.4, hx - 4.6, hy + 7.8);
  ctx.quadraticCurveTo(hx - 12.4, hy + 5, hx - 12.6, hy - 3.2); // gáy, sau sọ
  ctx.quadraticCurveTo(hx - 12, hy - 14.2, hx - 1.4, hy - 14.7);
  ctx.quadraticCurveTo(hx + 6.4, hy - 14.6, hx + 9.4, hy - 10.2); ctx.closePath();
}
function headShade(ctx, hx, hy, skin, C) {
  // bóng lõi sau má/thái dương (đường chuyển sáng-tối), bóng dưới hàm, gò má, tai
  if (HI) { ctx.fillStyle = 'rgba(40,14,10,0.16)'; ctx.beginPath(); ctx.moveTo(hx + 2.4, hy + 9.6); ctx.quadraticCurveTo(hx + 7, hy + 12.4, hx + 11.6, hy + 11.8); ctx.quadraticCurveTo(hx + 10.6, hy + 13.6, hx + 7.4, hy + 13.6); ctx.quadraticCurveTo(hx + 4.4, hy + 13, hx + 2.4, hy + 9.6); ctx.fill(); // dưới hàm
    ctx.fillStyle = 'rgba(50,18,12,0.14)'; ctx.beginPath(); ctx.moveTo(hx + 4.2, hy + 3); ctx.quadraticCurveTo(hx + 8, hy + 6.2, hx + 10.6, hy + 4.6); ctx.quadraticCurveTo(hx + 9.6, hy + 8.4, hx + 5.6, hy + 7.4); ctx.closePath(); ctx.fill(); } // hõm dưới gò má
  // tai: vành + hõm trong, nằm giữa đầu sau góc hàm
  ctx.fillStyle = C(shade(skin, -0.2)); ctx.strokeStyle = 'rgba(40,16,12,0.55)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(hx - 1.34, hy - 1.02); ctx.quadraticCurveTo(hx - 4.95, hy - 2.66, hx - 4.79, hy + 1.44); ctx.quadraticCurveTo(hx - 4.46, hy + 4.39, hx - 1.84, hy + 4.22); ctx.quadraticCurveTo(hx - 2.16, hy + 1.6, hx - 1.34, hy - 1.02); ctx.fill(); ctx.stroke();
  if (HI) { ctx.strokeStyle = 'rgba(50,18,14,0.45)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(hx - 2.2, hy - 0.2); ctx.quadraticCurveTo(hx - 4, hy - 0.9, hx - 3.8, hy + 1.6); ctx.quadraticCurveTo(hx - 3.4, hy + 2.8, hx - 2.6, hy + 2.5); ctx.stroke(); }
  ctx.strokeStyle = RIMS; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx - 4.6, hy + 7.4); ctx.quadraticCurveTo(hx - 12, hy + 4.6, hx - 12.2, hy - 3.2); ctx.stroke();
}
// Vẽ nhân vật hình người. ctx đã dịch tới chân nhân vật, đã lật theo hướng nhìn.
export function drawHuman(ctx, f, v, time, opt) {
  const p = v.dp || v.p; let foot = solve(p);
  { const m = ctx.getTransform(); HI = Math.hypot(m.a, m.b) >= 2; } if (!clothTried) clothPattern(ctx);
  const rag = v.rag;
  // lăn dậy / bật dậy: xoay cả người quanh hông, hông đặt ở độ cao v.pivY (xoay thẳng trên khớp để trộn được với ragdoll đang nhả)
  if (v.pivY != null && (f.st === 'dodge' || f.st === 'getup')) { const a = p[12] * R, c = Math.cos(a), sn = Math.sin(a), px = J[0], py = J[1], ty = v.pivY + (v.pivK ? (py - Math.max(0, foot) - v.pivY) * v.pivK : 0);
    for (let i = 0; i < 26; i += 2) { const dx = J[i] - px, dy = J[i + 1] - py; J[i] = c * dx - sn * dy; J[i + 1] = sn * dx + c * dy + ty; } }
  if (rag) { // ngã vật lý: lấy khớp từ mô phỏng, trộn dần về tư thế khi đứng dậy
    const L = ragLocal(f, v, f.rx != null ? f.rx : f.x, f.ry != null ? f.ry : f.y), u = rag.blend > 0 ? ease(Math.min(1, rag.blend)) : 0;
    for (let i = 0; i < 26; i++) J[i] = L[i] + (J[i] - L[i]) * u;
  }
  // xoay quanh trục dọc khi quay người: x' = x·cosθ + z·sinθ (z = chiều sâu của từng khớp)
  const yw = !rag && v.yaw && !(opt && opt.sil) ? v.yaw : null; let hipF = J[0] + 3, hipB = J[0] - 3;
  if (yw) { const k = yw[0], zs = yw[1]; for (let i = 0; i < 13; i++) J[i * 2] = J[i * 2] * k + JZ[i] * zs; hipF = J[0] + 3 * k + 6 * zs; hipB = J[0] - 3 * k - 6 * zs; }
  const look = lookFor(f), skin = skinTone(look.skin || '#d6a57e'), gear = f.gear || [], e = extOf(f);
  let body = null, head = null, feet = null, charm = null; for (const id of gear) { const a = ARMOR[id]; if (!a) continue; if (a.slot === 'body') body = a.look; else if (a.slot === 'head') head = a.look; else if (a.slot === 'feet') feet = a.look; else charm = a; }
  // trang phục: giáp đang mặc, hoặc bộ đồ riêng của đấu sĩ máy
  const bt = body ? body.t : e.body || 'gi', acc = mute(look.outfitC || look.outfit || f.col || '#8a6a5a'), metal = bt === 'plate' || bt === 'regalia';
  const top = body ? mute(body.c) : bt === 'plate' ? mix(STEEL, acc, 0.16) : bt === 'mail' ? '#6a6c72' : bt === 'leather' ? mix(acc, '#4a3426', 0.62) : bt === 'coat' ? mix(acc, '#1c1a22', 0.3) : bt === 'vest' ? mix(acc, '#7a8a52', 0.5) : bt === 'bare' ? skin : acc;
  if (!head && e.head) { const hc = e.head === 'helm' ? STEEL : e.head === 'oni' ? '#7a1e1e' : e.head === 'cowl' ? mix(acc, '#1a1820', 0.45) : e.head === 'wrap' ? mix(acc, '#c8b898', 0.55) : e.head === 'band' ? '#7a1e22' : e.head === 'mask' ? '#24222c' : e.head === 'conical' ? '#b8a070' : '#4a3a34'; head = HG[e.head] || (HG[e.head] = {}); head.t = e.head; head.c = hc; }
  const pants = metal ? mix(top, '#000000', 0.5) : mute(look.pantsC || look.pants || '#2a2638');
  const white = opt && opt.flash === true, sil = opt && opt.sil, hk = flK(opt);
  const C = (c) => (white ? '#ffffff' : sil ? sil : hk ? hitTint(c, hk) : c), O = white ? '#ffffff' : sil ? sil : OL;
  RIMS = rgba(mix((opt && typeof opt.rim === 'string' && opt.rim[0] === '#' ? opt.rim : '#ffd9aa'), '#ffffff', 0.35), 0.16); RIMG = rgba((opt && opt.rim) || '#ffd9aa', 0.14);
  const bk = e.build; for (let i = 0; i < 10; i++) { AWs[i] = AW[i] * bk; LGWs[i] = LGW[i] * (0.5 + bk * 0.5); }
  // vặn người khi ra đòn: vai/tay xoay theo hông, chân xoay ít hơn
  const tw = !rag && !yw && !(opt && opt.sil) && v.twist ? Math.sin(v.twist) : 0;
  if (tw) { for (let i = 3; i < 13; i++) J[i * 2] += JZ[i] * tw * (i >= 7 && i <= 10 ? 0.35 : 1.1); hipF += 4 * tw; hipB -= 4 * tw; }
  ctx.save();
  const rot = rag || v.pivY != null ? 0 : p[12]; const lift = !rag && (f.ground || f.dead) && v.pivY == null ? -foot : 0; ctx.translate(0, lift > 0 ? 0 : lift);
  if (rot) { const cy = J[1]; ctx.translate(0, cy + (f.st === 'down' || f.dead ? 62 : 0)); ctx.rotate(rot * R); ctx.translate(0, -cy); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const tc = (k) => C(shade(top, k)), flat = white || sil;
  // áo choàng / đuôi áo phía sau
  const boss = f.boss && !f.clone && !sil;
  // trùm: quầng khí u ám toả quanh thân (ảnh đệm sẵn, chỉ một lần vẽ ảnh) + tàn lửa bốc lên
  if (boss && !white && !false) bossAura(ctx, f, J, time, v.seed);
  const capeT = body && (bt === 'cloak' || bt === 'regalia') ? bt : boss ? 'cape' : body && bt === 'coat' ? bt : !body && e.body && f.boss && bt !== 'bare' ? 'cape' : null;
  if (capeT === 'cape') { // áo choàng trùm: dài, gấu rách tua, lót trong màu tối
    const sw = Math.sin(time * 4 + v.seed) * 4 - Math.max(-14, Math.min(14, (f.vx || 0) * f.face * 0.03)) * 1.6, cc = mix(acc, '#100c14', 0.55), hy = J[1] + 46;
    ctx.fillStyle = C(cc); ctx.strokeStyle = O; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(J[2] - 2, J[3] + 2); ctx.quadraticCurveTo(J[0] - 24 + sw, J[1] - 4, J[0] - 34 + sw * 1.6, hy - 4);
    for (let i = 1; i <= 6; i++) { const u = i / 6, x = J[0] - 34 + sw * 1.6 + (34 + 6 - sw * 0.8) * u, y = hy - 4 + Math.sin(u * Math.PI) * 6 + (i % 2 ? 7 : 0) + Math.sin(time * 6 + i * 1.7) * 1.4; ctx.lineTo(x, y); }
    ctx.lineTo(J[0] + 6, J[1] + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(J[2] - 2, J[3] + 16); ctx.quadraticCurveTo(J[0] - 8 + sw * 0.5, J[1] + 10, J[0] - 8 + sw * 0.9, hy + 4); ctx.stroke();
      if (HI) { ctx.strokeStyle = rgba('#c8a24a', 0.7); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(J[2] - 2, J[3] + 3); ctx.quadraticCurveTo(J[0] - 22 + sw, J[1] - 3, J[0] - 32 + sw * 1.6, hy - 6); ctx.stroke(); } }
  } else if (capeT) {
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
    if (two && f.st !== 'hit' && f.st !== 'down' && f.st !== 'dodge' && f.st !== 'cast' && f.st !== 'chan' && !(f.st === 'atk' && f.mv && f.mv.pose === 'kick' && !f.mv.leg)) {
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
  const pauK = metal || (boss && bt !== 'fur') ? 'metal' : bt === 'mail' || bt === 'leather' ? 'leather' : bt === 'fur' ? 'fur' : bt === 'vest' ? 'bamboo' : null;
  const pauC = metal ? top : boss && bt !== 'fur' ? mix(STEEL, acc, 0.22) : bt === 'fur' ? '#e2dacb' : bt === 'vest' ? top : '#4e382a', trim = bt === 'regalia' || boss ? '#c8a04a' : null, pz = boss ? 1.1 : 1;
  const legM = feet ? (feet.t === 'sandal' ? 'sandal' : 'boot') : metal ? 'greave' : bt === 'coat' || bt === 'mail' ? 'boot' : 'wrap';
  const bootC = feet ? mix(mute(feet.c), '#2a2420', 0.4) : legM === 'greave' ? top : legM === 'boot' ? '#30261f' : '#262229';
  const armBack = C(shade(slC, -0.36)), skinBack = C(shade(skin, -0.3));
  const bare = sleeve === 1;
  // khăn choàng (dấu ấn riêng): người chơi khăn đỏ thẫm, một số đối thủ có khăn theo màu áo
  const hh = hash(f.name || f.id || ''), scC = look.scarf ? mix(look.scarf, mute(look.scarf), 0.5) : f.ctrl !== 'ai' ? '#8a2228' : !f.clone && hh % 3 === 0 && !metal ? shade(acc, -0.35) : null;
  let scS = null; if (scC && !sil && capeT !== 'cape' && !(body && (body.t === 'cloak' || body.t === 'regalia'))) { scS = scarfStep(v, f, J[2] - 3, J[3] + 3, time); drawScarf(ctx, scS, C(scC), O, flat); }
  limb(ctx, J[24], J[25], J[10], J[11], J[12], J[13], AWs, armBack, null, O, flat);
  const castH = f.st === 'cast' || f.st === 'chan';
  if (bare) { cuff(ctx, J[10], J[11], J[12], J[13], 0.6, 7.6, 6.4, skinBack, O); if (!flat) wraps(ctx, J[10], J[11], J[12], J[13], 6.6, O); }
  else if (!sleeve && !flat && !bracer) wraps(ctx, J[10], J[11], J[12], J[13], 6.4, O);
  if (bracer && (HI || metal)) { slab(ctx, J[10], J[11], J[12], J[13], 0.32, 0.86, 4.6, 4, C(shade(bracer, -0.3)), O); }
  if (pauK && (HI || pauK === 'metal' || pauK === 'fur')) pauldron(ctx, J[24], J[25], J[10] - J[24], J[11] - J[25], pauK, C(shade(pauC, -0.3)), O, flat || !HI, 0.85 * pz, trim, boss);
  if (f.w.draw && f.w.draw.t === 'gaunt') handWeapon(ctx, 'gaunt', f.w.draw, f.w.base || f.w.id, J[12], J[13], Math.atan2(J[13] - J[11], J[12] - J[10]), C, O, flat, true); else hand(ctx, J[12], J[13], Math.atan2(J[13] - J[11], J[12] - J[10]), glove ? C(shade(gloveC, -0.3)) : skinBack, O, flat, castH, glove);
  const pantsBack = C(shade(pants, -0.36));
  drawLeg(ctx, hipB, J[1], J[18], J[19], J[20], J[21], pantsBack, legM, C(shade(bootC, -0.3)), O, flat, feet, true, skinBack);
  // vũ khí phụ ở tay sau (song kiếm, song súng, khiên)
  const dw = f.w.draw || {};
  if (dw.twin && !white) { const a2 = p[11] + 25; drawWeapon(ctx, { draw: { ...dw, twin: 0 }, id: f.w.base || f.w.id }, J[12], J[13], a2, f, false, time); }
  // chân trước (vẽ trước thân để vạt áo phủ lên gốc đùi)
  drawLeg(ctx, hipF, J[1], J[14], J[15], J[16], J[17], C(pants), legM, C(bootC), O, flat, feet, false, C(skin));
  // thân
  const x0 = J[0], y0 = J[1], ux = J[2] - J[0], uy = J[3] - J[1], ln = Math.hypot(ux, uy) || 1, nx = -uy / ln, ny = ux / ln, tk = 0.6 + bk * 0.4;
  const X = (u, s) => x0 + ux * u + nx * s * tk, Y = (u, s) => y0 + uy * u + ny * s * tk;
  // cổ (vẽ trước thân để cổ áo che chân cổ)
  { const nx2 = (J[2] + J[4]) / 2 + (J[4] - J[2]) * 0.12, ny2 = (J[3] + J[5]) / 2 + (J[5] - J[3]) * 0.12; ctx.lineCap = 'round';
    ctx.strokeStyle = O; ctx.lineWidth = 12.6 * tk; ctx.beginPath(); ctx.moveTo(J[2], J[3]); ctx.lineTo(nx2, ny2); ctx.stroke(); ctx.strokeStyle = C(shade(skin, -0.16)); ctx.lineWidth = 11 * tk; ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(40,14,10,0.3)'; ctx.lineWidth = 4.6 * tk; ctx.beginPath(); ctx.moveTo(J[2] - nx * 3, J[3] - ny * 3); ctx.lineTo(nx2 - nx * 3.4, ny2 - ny * 3.4); ctx.stroke(); // gáy khuất sáng
      if (HI) { ctx.strokeStyle = 'rgba(40,14,10,0.22)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(J[2] + nx * 4, J[3] + ny * 4); ctx.lineTo(nx2 - nx * 1, ny2 - ny * 1); ctx.stroke(); } } } // cơ ức đòn chũm
  torsoPath(ctx, x0, y0, ux, uy, nx, ny, tk);
  if (flat) ctx.fillStyle = tc(0);
  else { const mx = x0 + ux * 0.5, my = y0 + uy * 0.5, gk = top + (metal ? 'm' : bt === 'bare' ? 'b' : '') + hk; let g = TGR.get(gk); if (!g) { if (TGR.size > 200) TGR.clear(); g = ctx.createLinearGradient(-1, 0, 1, 0); TGR.set(gk, g);
    if (metal) { g.addColorStop(0, shade(top, -0.6)); g.addColorStop(0.3, shade(top, -0.3)); g.addColorStop(0.55, top); g.addColorStop(0.7, shade(top, 0.4)); g.addColorStop(0.8, shade(top, 0.05)); g.addColorStop(1, shade(top, -0.25)); }
    else { const sk = bt === 'bare'; g.addColorStop(0, shade(top, -0.52)); g.addColorStop(0.36, shade(top, -0.36)); g.addColorStop(0.5, shade(top, -0.1)); g.addColorStop(0.74, top); g.addColorStop(0.9, shade(top, sk ? 0.1 : 0.12)); g.addColorStop(1, shade(top, -0.04)); } }
    ctx.save(); ctx.transform(nx * 15.5, ny * 15.5, -ny * 15.5, nx * 15.5, mx, my); ctx.fillStyle = g; ctx.fill(); ctx.restore(); }
  if (flat) ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.3; ctx.stroke();
  if (!flat) {
    // cắt theo thân chỉ khi cần (chi tiết lớn hoặc giáp có hoạ tiết tràn mép); áo vải ở cỡ nhỏ thì vẽ thẳng cho nhẹ
    const clip = HI || !(bt === 'gi' || bt === 'cloak' || bt === 'fur' || metal); ctx.save(); if (clip) ctx.clip(); ctx.lineCap = 'round';
    if (bt === 'mail') { const mp = mailPattern(ctx); if (mp) { ctx.fillStyle = mp; ctx.fill(); } }
    else if (HI && !metal && bt !== 'bare' && clothPattern(ctx)) { ctx.fillStyle = CLOTH; ctx.fill(); }
    // bóng ở eo (khối ngực nhô ra)
    if (!WG) { WG = ctx.createLinearGradient(0, 0, 0.45, 0); WG.addColorStop(0, 'rgba(8,4,16,0.32)'); WG.addColorStop(1, 'rgba(8,4,16,0)'); } ctx.save(); ctx.transform(ux, uy, -uy, ux, x0, y0); ctx.fillStyle = WG; ctx.fill(); ctx.restore();
    torsoDetail(ctx, bt, X, Y, top, acc, skin, e, time, f, v);
    // bóng đổ của tay trước lên thân (AO), bóng cằm xuống cổ áo
    const sx = J[22], sy = J[23], ak = clip ? 1 : 0.3, ex = sx + (J[6] - sx) * ak, ey = sy + (J[7] - sy) * ak; ctx.strokeStyle = 'rgba(10,4,16,0.22)'; ctx.lineWidth = (clip ? 15 : 11) * bk; ctx.beginPath(); ctx.moveTo(sx - 2.6, sy + 4.4); ctx.lineTo(ex - 2.6, ey + 4.4); ctx.stroke();
    if (HI) { ctx.fillStyle = 'rgba(10,4,16,0.22)'; ctx.beginPath(); ctx.ellipse(X(1, 3), Y(1, 3), 8, 5, Math.atan2(uy, ux), 0, 7); ctx.fill(); }
    ctx.restore();
    // viền sáng sau lưng + vai
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = RIMS; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 3; i < 18; i += 3) { const k = i === 15 ? 0.7 : 0.9, x = X(TW[i], -TW[i + 2] * k), y = Y(TW[i], -TW[i + 2] * k); if (i === 3) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
  }
  torsoOver(ctx, bt, X, Y, top, acc, C, O, flat, time, f, v, J, nx, ny);
  if (boss && bt !== 'regalia') { // vạt áo trước của trùm: tấm vải dày viền vàng, phù hiệu, đung đưa theo bước
    const ax = J[0] + (J[14] - J[0]) * 0.72 - x0, ay = J[1] + (J[15] - J[1]) * 0.72 - y0, sw = Math.sin(time * 5 + v.seed) * 1.6 - Math.max(-8, Math.min(8, (f.vx || 0) * f.face * 0.02));
    const ax0 = X(0.05, 1), ay0 = Y(0.05, 1), ax1 = X(0.05, 13), ay1 = Y(0.05, 13), bx0 = ax0 + ax + sw, by0 = ay0 + ay, bx1 = ax1 + ax * 0.94 + sw, by1 = ay1 + ay * 0.94, mx = (bx0 + bx1) / 2 + ax * 0.12, my = (by0 + by1) / 2 + ay * 0.12;
    ctx.fillStyle = C(mix(acc, '#120c10', 0.5)); ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.lineTo(bx0, by0); ctx.lineTo(mx, my); ctx.lineTo(bx1, by1); ctx.lineTo(ax1, ay1); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flat) { ctx.strokeStyle = '#b8903e'; ctx.lineWidth = 1.1; ctx.beginPath(); const k = 0.16, ix0 = ax0 + (ax1 - ax0) * k, iy0 = ay0 + (ay1 - ay0) * k, ix1 = ax1 - (ax1 - ax0) * k, iy1 = ay1 - (ay1 - ay0) * k; ctx.moveTo(ix0, iy0); ctx.lineTo(bx0 + (bx1 - bx0) * k, by0 + (by1 - by0) * k); ctx.lineTo(mx - ax * 0.05, my - ay * 0.05); ctx.lineTo(bx1 - (bx1 - bx0) * k, by1 - (by1 - by0) * k); ctx.lineTo(ix1, iy1); ctx.stroke();
      const ex = (ax0 + ax1) / 2 + ax * 0.4 + sw * 0.4, ey = (ay0 + ay1) / 2 + ay * 0.4; ctx.fillStyle = '#c8a04a'; ctx.beginPath(); ctx.moveTo(ex, ey - 3.4); ctx.lineTo(ex + 2.6, ey); ctx.lineTo(ex, ey + 3.4); ctx.lineTo(ex - 2.6, ey); ctx.closePath(); ctx.fill();
    } }
  if (scS) { ctx.fillStyle = C(tone(scC, -0.15)); ctx.strokeStyle = O; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(J[2] + 1, J[3] + 2, 7.6, 3.8, Math.atan2(J[3] - J[1], J[2] - J[0]) + Math.PI / 2, 0, 7); ctx.fill(); ctx.stroke(); if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(J[2] - 5, J[3] + 1); ctx.quadraticCurveTo(J[2], J[3] + 4, J[2] + 6, J[3] + 1); ctx.stroke(); } }
  if (charm && !white) { ctx.fillStyle = charm.look.c; ctx.beginPath(); ctx.arc(X(0.1, 9), Y(0.1, 9) + 6, 3.2, 0, 7); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.3; ctx.stroke(); if (!flat) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(X(0.1, 9) - 1, Y(0.1, 9) + 5, 1, 0, 7); ctx.fill(); } }
  // tấm che đùi (giáp) – phủ lên gốc đùi trước
  if (metal || bt === 'mail') tassets(ctx, J[0], J[1], J[14], J[15], hipF, metal, top, C, O, flat);
  // đầu: nhỏ (≈1/7,5 chiều cao), đặt cao hơn một chút cho cổ lộ ra; nghiêng theo cổ
  const ndx = J[4] - J[2], ndy = J[5] - J[3], nl = Math.hypot(ndx, ndy) || 1, hx = J[4] + ndx / nl * 2.4, hy = J[5] + ndy / nl * 2.4;
  const hRot = Math.max(-1.3, Math.min(1.3, Math.atan2(ndx, -ndy) * (rag || f.st === 'down' || f.dead ? 1 : 0.45)));
  ctx.save(); ctx.translate(hx, hy); if (hRot) ctx.rotate(hRot); ctx.scale(HEADK, HEADK); ctx.translate(-hx, -hy);
  headPath(ctx, hx, hy); ctx.lineJoin = 'round';
  if (flat) { ctx.fillStyle = C(skin); ctx.fill(); } else { const sc = C(skin); let g = HGR.get(sc); if (!g) { if (HGR.size > 200) HGR.clear(); g = ctx.createLinearGradient(11, -6, -12, 4); g.addColorStop(0, tone(sc, 0.1)); g.addColorStop(0.36, sc); g.addColorStop(0.5, tone(sc, -0.1)); g.addColorStop(0.6, tone(sc, -0.3)); g.addColorStop(1, tone(sc, -0.46)); HGR.set(sc, g); }
    ctx.save(); ctx.translate(hx, hy); ctx.fillStyle = g; ctx.fill(); ctx.restore(); } ctx.strokeStyle = O; ctx.lineWidth = 1.5; ctx.stroke();
  if (!flat) headShade(ctx, hx, hy, skin, C);
  const ht = head && head.t, maskLow = ht === 'mask' || ht === 'oni';
  if (!white && !sil) drawFace(ctx, f, look, e, hx, hy, skin, maskLow);
  if (!sil) { const lk = f.fx && f.fx.gold ? { ...look, hairC: '#e8c060', hair: look.hair === 'bald' || look.hair === 'shaved' ? 'short' : look.hair } : look; const hl = white ? { ...lk, hairC: '#fff' } : lk; if (!(ht === 'hood' || ht === 'horns' || ht === 'kabuto' || ht === 'cowl' || ht === 'helm' || (ht === 'wrap' && lk.hair !== 'long' && lk.hair !== 'tied' && lk.hair !== 'braid'))) drawHair(ctx, hl, hx, hy, 1, time, flat);
    // mũ sắt/mũ trùm: tóc dài, đuôi ngựa, bím, tết lọn vẫn thò ra dưới vành sau gáy (cắt phần trên đầu)
    else if (ht !== 'cowl' && (lk.hair === 'long' || lk.hair === 'ponytail' || lk.hair === 'braid' || lk.hair === 'dreads' || lk.hair === 'tied')) { ctx.save(); ctx.beginPath(); ctx.rect(hx - 40, hy + (ht === 'hood' ? 6 : 2), 33, 44); ctx.clip(); drawHair(ctx, hl, hx, hy, 1, time, flat); ctx.restore(); } if (!white) drawHeadgear(ctx, head, hx, hy, time, f.vx, flat); }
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
  if (pauK) pauldron(ctx, J[22] + (J[6] - J[22]) * (pauK === 'fur' ? 0.12 : 0), J[23] + (J[7] - J[23]) * (pauK === 'fur' ? 0.12 : 0), J[6] - J[22], J[7] - J[23], pauK, C(pauC), O, flat, (pauK === 'fur' ? 0.72 : 1) * pz, trim, boss);
  // bàn tay / găng
  const fa = Math.atan2(J[9] - J[7], J[8] - J[6]);
  if (wt === 'gaunt') handWeapon(ctx, wt, dw, f.w.base || f.w.id, J[8], J[9], fa, C, O, flat, false);
  else hand(ctx, J[8], J[9], fa, glove ? C(gloveC) : C(skin), O, flat, castH && f.w.g === 'hand', glove);
  if ((wt === 'claw' || wt === 'katar' || wt === 'tonfa') && !white) handWeapon(ctx, wt, dw, f.w.base || f.w.id, J[8], J[9], fa, C, O, flat, false);
  if (dw.shield && !white) drawShield(ctx, J[12] + 6, J[13] - 4, flat, WV[f.w.base || f.w.id]);
  ctx.restore();
  return tip;
}
// vũ khí đeo tay (găng, vuốt, dao đẩy, côn tonfa) – hệ toạ độ bàn tay: +x hướng cẳng tay → nắm đấm
const GV = { spikek: 'spike', brassk: 'brass', stoneg: 'stone', pyrog: 'pyro', onepunchg: 'glove' };
function handWeapon(ctx, wt, dw, id, x, y, fa, C, O, flat, back) {
  const c = dw.c || '#8a93a8', col = C(back ? shade(c, -0.3) : c); ctx.save(); ctx.translate(x, y); ctx.rotate(fa); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (wt === 'gaunt') { const g = GV[id];
    if (g === 'stone') { stone(ctx, 2, 0, 10, 8.6, 0, col, O, flat || back, 3.3); ctx.restore(); return; }
    poly(ctx, [-15, -5.6, -3, -6.6, -3, 6.6, -15, 5.6]); ctx.fillStyle = C(back ? shade(c, -0.45) : shade(c, -0.2)); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, -6.6); ctx.quadraticCurveTo(4, -8.6, 9.6, -5.4); ctx.quadraticCurveTo(12.6, 0, 9.6, 5.4); ctx.quadraticCurveTo(4, 8, -4, 6.6); ctx.closePath(); ctx.fillStyle = g === 'glove' ? C(back ? '#6a1a20' : '#b8262e') : col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.8; ctx.stroke();
    if (!flat && !back) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); if (g === 'glove') { ctx.moveTo(-12, -2); ctx.lineTo(-6, 2); ctx.moveTo(-12, 2); ctx.lineTo(-6, -2); } else { for (const xx of [1.6, 5.4]) { ctx.moveTo(xx, -7); ctx.quadraticCurveTo(xx + 1.6, 0, xx, 7); } ctx.moveTo(-14, 0); ctx.lineTo(-4, 0); } ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = g === 'pyro' ? 'rgba(255,150,80,0.7)' : 'rgba(255,250,235,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-2, -5.6); ctx.quadraticCurveTo(5, -7.2, 9.4, -3.6); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    if (g === 'spike') { ctx.fillStyle = C('#d8dce6'); ctx.beginPath(); for (const yy of [-4.4, -1.4, 1.6, 4.6]) { ctx.moveTo(10, yy - 1.4); ctx.lineTo(15.6, yy); ctx.lineTo(10, yy + 1.4); } ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 0.9; ctx.stroke(); }
    else if (g === 'brass') { ctx.strokeStyle = O; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(10.6, -6); ctx.quadraticCurveTo(13, 0, 10.6, 6); ctx.stroke(); ctx.strokeStyle = C('#e0b45a'); ctx.lineWidth = 1.8; ctx.stroke(); }
    else if (g === 'pyro' && !flat) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,120,50,0.35)'; ctx.beginPath(); ctx.arc(9, 0, 7, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore(); return; }
  if (wt === 'claw') { poly(ctx, [-12, -5.4, -4, -5.8, -4, 5.8, -12, 5.4]); ctx.fillStyle = C(shade(c, -0.35)); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.4; ctx.stroke(); const hook = id === 'hookc' ? 5 : 2;
    for (const o of [-3.8, 0, 3.8]) { ctx.beginPath(); ctx.moveTo(4, o - 1.4); ctx.quadraticCurveTo(16, o * 1.4 - 2.4, 26, o * 1.8 - hook); ctx.quadraticCurveTo(16, o * 1.4 + 0.6, 4, o + 1.4); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.3; ctx.stroke(); }
    if (!flat) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (const o of [-3.8, 0, 3.8]) { ctx.moveTo(6, o - 0.8); ctx.quadraticCurveTo(16, o * 1.4 - 2, 23, o * 1.8 - hook); } ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore(); tipOut[0] = x + Math.cos(fa) * 26; tipOut[1] = y + Math.sin(fa) * 26; tipOut[2] = x; tipOut[3] = y; return; }
  if (wt === 'katar') { ctx.strokeStyle = O; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-14, -5.6); ctx.lineTo(4, -5.6); ctx.moveTo(-14, 5.6); ctx.lineTo(4, 5.6); ctx.stroke(); ctx.strokeStyle = C('#8a8478'); ctx.lineWidth = 1.5; ctx.stroke();
    poly(ctx, [4, -4.6, 31, 0, 4, 4.6]); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.stroke();
    if (!flat) { ctx.fillStyle = 'rgba(10,12,24,0.22)'; poly(ctx, [4, 0, 31, 0, 4, 4.6]); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(6, -2.6); ctx.lineTo(27, -0.4); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore(); tipOut[0] = x + Math.cos(fa) * 30; tipOut[1] = y + Math.sin(fa) * 30; tipOut[2] = x; tipOut[3] = y; return; }
  if (wt === 'tonfa') { ctx.strokeStyle = O; ctx.lineWidth = 7.4; ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(-30, 6); ctx.moveTo(2, 6); ctx.lineTo(2, 0); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 4.6; ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(255,245,225,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(10, 4.6); ctx.lineTo(-28, 4.6); ctx.stroke(); ctx.fillStyle = col; ctx.strokeStyle = O; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(2, -1, 2.4, 0, 7); ctx.fill(); ctx.stroke(); } ctx.restore(); return; }
  ctx.restore();
}
const HG = {};
// quầng khí trùm: ảnh gradient dựng một lần cho mỗi màu, vẽ bằng drawImage (rẻ), cộng vài tàn lửa bốc lên
const auraC = new Map();
function auraSprite(col) {
  let c = auraC.get(col); if (c !== undefined) return c; c = null;
  try { c = document.createElement('canvas'); c.width = 96; c.height = 128; const g = c.getContext('2d'), A = hx2(col), dk = mix(col, '#0a0610', 0.72), D = hx2(dk);
    g.translate(48, 66); g.scale(1, 1.36); const rg = g.createRadialGradient(0, 4, 3, 0, 0, 47); rg.addColorStop(0, 'rgba(' + A + ',0.34)'); rg.addColorStop(0.42, 'rgba(' + D + ',0.3)'); rg.addColorStop(0.75, 'rgba(' + D + ',0.12)'); rg.addColorStop(1, 'rgba(' + D + ',0)');
    g.fillStyle = rg; g.fillRect(-48, -48, 96, 96); } catch (err) { c = null; }
  auraC.set(col, c); return c;
}
function bossAura(ctx, f, J, time, seed) {
  const col = typeof f.col === 'string' && f.col[0] === '#' ? f.col : '#ff6a3a', sp = auraSprite(col), pu = 0.82 + Math.sin(time * 2.6 + seed) * 0.14;
  if (sp) { const a = ctx.globalAlpha; ctx.globalAlpha = a * pu; ctx.drawImage(sp, J[0] - 50, J[1] - 100, 100, 140); ctx.globalAlpha = a; }
  if (!HI) return;
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(shadeH(col, 0.45), 0.7); ctx.beginPath(); // tàn lửa: một đường dẫn, nhỏ dần khi bay lên
  for (let i = 0; i < 6; i++) { const ph = (time * 0.55 + i * 0.173 + seed * 0.37) % 1, x = J[0] + Math.sin(i * 2.4 + time * 1.3) * (14 + i * 3) - ph * 10, y = J[1] + 40 - ph * 150, r = 1.8 * (1 - ph) + 0.2; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); }
  ctx.fill(); ctx.globalCompositeOperation = 'source-over';
}
// chi tiết trên thân (đã cắt theo đường viền thân): vạt áo, nếp vải, lớp giáp, cơ bắp
function torsoDetail(ctx, bt, X, Y, top, acc, skin, e, time, f, v) {
  const ln = (u1, s1, u2, s2) => { ctx.moveTo(X(u1, s1), Y(u1, s1)); ctx.lineTo(X(u2, s2), Y(u2, s2)); };
  const qd = (u1, s1, uc, sc, u2, s2) => { ctx.moveTo(X(u1, s1), Y(u1, s1)); ctx.quadraticCurveTo(X(uc, sc), Y(uc, sc), X(u2, s2), Y(u2, s2)); };
  if (bt === 'gi' || bt === 'cloak' || bt === 'fur') {
    if (!HI) { ctx.strokeStyle = 'rgba(6,3,8,0.5)'; ctx.lineWidth = 4.4; ctx.beginPath(); qd(1.06, -4, 0.66, 13.4, 0.1, 9.4); ctx.stroke(); ctx.strokeStyle = bt === 'gi' ? shade(top, -0.22) : '#d8cfbe'; ctx.lineWidth = 3.2; ctx.stroke();
      ctx.strokeStyle = 'rgba(8,4,16,0.24)'; ctx.lineWidth = 1.2; ctx.beginPath(); qd(0.8, -5, 0.52, -1, 0.3, 6); qd(0.7, -10, 0.46, -7, 0.22, -3); ctx.stroke(); return; }
    // ngực hở chữ V giữa hai vạt áo (da khuất trong bóng cổ áo)
    ctx.fillStyle = shade(skin, -0.2); ctx.beginPath(); ctx.moveTo(X(1.04, 1), Y(1.04, 1)); ctx.quadraticCurveTo(X(0.86, 9), Y(0.86, 9), X(0.66, 14.4), Y(0.66, 14.4)); ctx.lineTo(X(0.66, 22), Y(0.66, 22)); ctx.lineTo(X(1.06, 22), Y(1.06, 22)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(60,24,18,0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); qd(0.82, 15.6, 0.78, 12.6, 0.84, 10.4); ctx.stroke(); // rãnh ngực
    // nếp vải: chéo từ nách xuống nút đai, chùng phồng trên đai (áo nhét đai), nếp ngang dưới bả vai
    ctx.strokeStyle = 'rgba(6,3,8,0.3)'; ctx.lineWidth = 1.1; ctx.beginPath(); qd(0.84, -6, 0.56, -1, 0.2, 9); qd(0.74, -11, 0.48, -6, 0.16, 2); qd(0.3, -12, 0.2, -9, 0.12, -11.4); qd(0.32, -3, 0.22, -1, 0.13, -3.6); qd(0.3, 6, 0.2, 7.4, 0.13, 5.4); qd(0.66, -15, 0.62, -10, 0.66, -6); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,228,0.08)'; ctx.lineWidth = 1.6; ctx.beginPath(); qd(0.82, -3.8, 0.55, 1.2, 0.24, 10.4); qd(0.31, -8, 0.21, -5, 0.14, -7.4); ctx.stroke();
    // vạt áo chéo: dải viền vải dày (cổ áo võ phục) từ gáy vắt qua ngực xuống đai – không viền đen
    ctx.strokeStyle = 'rgba(6,3,8,0.5)'; ctx.lineWidth = 4.8; ctx.beginPath(); qd(1.06, -4, 0.66, 13.4, 0.1, 9.4); ctx.stroke();
    ctx.strokeStyle = bt === 'gi' ? shade(top, -0.22) : '#d8cfbe'; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = 'rgba(255,246,232,0.14)'; ctx.lineWidth = 0.8; ctx.beginPath(); qd(1.06, -3, 0.67, 14.4, 0.1, 10.4); ctx.stroke();
  } else if (bt === 'vest') {
    ctx.fillStyle = mute(e.under); ctx.beginPath(); ctx.moveTo(X(0.86, -20), Y(0.86, -20)); ctx.lineTo(X(0.84, 20), Y(0.84, 20)); ctx.lineTo(X(1.3, 20), Y(1.3, 20)); ctx.lineTo(X(1.3, -20), Y(1.3, -20)); ctx.closePath(); ctx.fill();
    const rows = [0.06, 0.24, 0.42, 0.6, 0.78, 0.88];
    ctx.strokeStyle = 'rgba(20,28,8,0.42)'; ctx.lineWidth = 0.8; ctx.beginPath();
    for (let r = 0; r < rows.length - 1; r++) { const u0 = rows[r], u1 = rows[r + 1], of = r % 2 ? 1.8 : 0; for (let s = -16 + of; s < 19; s += 3.6) ln(u0, s, u1, s); }
    ctx.stroke(); ctx.strokeStyle = OL; ctx.lineWidth = 1.2; ctx.beginPath(); for (const u of rows) ln(u, -20, u, 20); ctx.stroke();
    if (HI) { ctx.strokeStyle = 'rgba(255,255,220,0.16)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let r = 0; r < rows.length - 1; r++) ln(rows[r + 1] - 0.025, -20, rows[r + 1] - 0.025, 20); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(200,176,122,0.45)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (const u of rows) for (let s = -14; s < 18; s += 7) { ln(u - 0.02, s - 1, u + 0.02, s + 1); ln(u - 0.02, s + 1, u + 0.02, s - 1); } ctx.stroke();
  } else if (bt === 'coat' || bt === 'leather') {
    // đường nẹp trước + khuy, nếp ở eo, dây đeo chéo bằng da
    ctx.strokeStyle = 'rgba(8,4,16,0.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); qd(0.98, 9, 0.5, 11.5, -0.1, 10); ctx.stroke();
    if (bt === 'coat') { ctx.fillStyle = '#b8a070'; for (const u of [0.38, 0.56, 0.74]) { ctx.beginPath(); ctx.ellipse(X(u, 10.6), Y(u, 10.6), 1.6, 1, 0, 0, 7); ctx.fill(); } ctx.strokeStyle = 'rgba(8,4,16,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); qd(0.26, -8, 0.2, -4, 0.15, 0); qd(0.26, 2, 0.2, 5, 0.15, 8); ctx.stroke(); }
    else { ctx.strokeStyle = 'rgba(235,205,165,0.28)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let u = 0.08; u < 0.95; u += 0.07) ln(u, 9.6, u + 0.03, 9.2); for (let s = -14; s < 16; s += 3) ln(0.56, s, 0.53, s + 1.5); ctx.stroke(); ctx.strokeStyle = 'rgba(8,4,16,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ln(0.55, -20, 0.55, 20); ctx.stroke(); }
    ctx.lineCap = 'butt'; ctx.strokeStyle = OL; ctx.lineWidth = 5.2; ctx.beginPath(); ln(1.06, -13, 0.02, 14); ctx.stroke(); ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = 'rgba(255,225,185,0.2)'; ctx.lineWidth = 0.8; ctx.beginPath(); ln(1.06, -12, 0.02, 15); ctx.stroke(); ctx.lineCap = 'round';
    ctx.fillStyle = '#a8a090'; ctx.strokeStyle = OL; ctx.lineWidth = 1; ctx.beginPath(); ctx.rect(X(0.56, 0.6) - 2.4, Y(0.56, 0.6) - 2.4, 4.8, 4.8); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#3a2a1e'; ctx.fillRect(X(0.56, 0.6) - 1, Y(0.56, 0.6) - 1, 2, 2);
  } else if (bt === 'bare') {
    // thân trần: khối ngực (bóng dưới cơ ngực), xương đòn, sáu múi mờ, cơ răng cưa, rãnh cơ lưng xô; bóng lõi dọc lưng
    const dkc = 'rgba(60,22,14,', ltc = 'rgba(255,236,214,';
    ctx.fillStyle = dkc + '0.26)'; ctx.beginPath(); ctx.moveTo(X(0.86, 16), Y(0.86, 16)); ctx.quadraticCurveTo(X(0.62, 17), Y(0.62, 17), X(0.6, 6), Y(0.6, 6)); ctx.quadraticCurveTo(X(0.66, 11), Y(0.66, 11), X(0.86, 16), Y(0.86, 16)); ctx.fill(); // bóng dưới cơ ngực
    ctx.fillStyle = dkc + '0.2)'; ctx.beginPath(); ctx.moveTo(X(0.96, -14), Y(0.96, -14)); ctx.quadraticCurveTo(X(0.6, -6), Y(0.6, -6), X(0.16, -10), Y(0.16, -10)); ctx.lineTo(X(0.1, -16), Y(0.1, -16)); ctx.lineTo(X(1, -18), Y(1, -18)); ctx.closePath(); ctx.fill(); // lưng khuất sáng
    ctx.strokeStyle = dkc + '0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ln(0.97, 6, 0.9, 13); qd(0.52, 10.6, 0.36, 11.8, 0.14, 10.6); ln(0.46, 7.4, 0.47, 12.4); ln(0.34, 7.6, 0.35, 12.2); ln(0.23, 8, 0.24, 11.8); qd(0.7, -12, 0.5, -8.4, 0.3, -9.8); qd(0.6, 3.6, 0.54, 5.6, 0.52, 7.6); qd(0.52, 2.6, 0.46, 4.6, 0.44, 6.8); ctx.stroke();
    ctx.strokeStyle = ltc + '0.16)'; ctx.lineWidth = 1.6; ctx.beginPath(); qd(0.96, 2, 0.9, 9, 0.8, 13.6); qd(0.5, 12.6, 0.36, 13.4, 0.18, 12.4); qd(0.6, 8, 0.52, 6, 0.5, 2); ctx.stroke();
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
  const gi = bt === 'gi', sash = bt === 'bare', bw = sash ? 5.6 : gi ? 4 : 3.8, by = 0.08, bc = f.look && f.look.belt && (gi || sash) ? f.look.belt : gi ? '#1c1a20' : sash ? acc : bt === 'regalia' ? '#3a2a1e' : '#2e2018';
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
  limb(ctx, hx, hy, kx, ky, kx + (fx - kx) * 0.9, ky + (fy - ky) * 0.9, LGWs, pc, null, O, flat, true);
  const ax = kx - hx, ay = ky - hy, l1 = Math.hypot(ax, ay) || 1, n1x = -ay / l1, n1y = ax / l1, bx = fx - kx, by = fy - ky, l2 = Math.hypot(bx, by) || 1, n2x = -by / l2, n2y = bx / l2;
  if (!flat && HI) { // nếp quần vải rộng: nếp chéo đùi (từ đũng xuống gối), nếp dồn sau khoeo, nếp chùng trên băng ống chân
    const t1x = ax / l1, t1y = ay / l1, t2x = bx / l2, t2y = by / l2;
    const fold = (x0, y0, cx, cy, x1, y1, w) => { ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); };
    ctx.strokeStyle = 'rgba(6,3,8,0.28)'; ctx.lineWidth = 1; ctx.beginPath();
    fold(hx + n1x * 6, hy + n1y * 6, hx + ax * 0.4 + n1x * 1, hy + ay * 0.4 + n1y * 1, hx + ax * 0.78 - n1x * 6, hy + ay * 0.78 - n1y * 6);
    fold(hx + ax * 0.3 + n1x * 7, hy + ay * 0.3 + n1y * 7, hx + ax * 0.62 + n1x * 2, hy + ay * 0.62 + n1y * 2, hx + ax * 0.92 - n1x * 5, hy + ay * 0.92 - n1y * 5);
    for (const k of [0.82, 0.93]) { const px = hx + ax * k, py = hy + ay * k; fold(px + n1x * 7, py + n1y * 7, px + n1x * 5 + t1x * 3.4, py + n1y * 5 + t1y * 3.4, px + n1x * 2.4 + t1x * 4.2, py + n1y * 2.4 + t1y * 4.2); }
    { const px = kx + bx * 0.1, py = ky + by * 0.1; fold(px + n2x * 5.6, py + n2y * 5.6, px + n2x * 3 + t2x * 2, py + n2y * 3 + t2y * 2, px, py); }
    if (m === 'wrap' || m === 'sandal') for (const k of [0.36, 0.44]) { const px = kx + bx * k, py = ky + by * k; fold(px - n2x * 5.4, py - n2y * 5.4, px + t2x * 2.2, py + t2y * 2.2, px + n2x * 5.4, py + n2y * 5.4); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,220,0.09)'; ctx.lineWidth = 1.3; ctx.beginPath();
    fold(hx + n1x * 5.6 + t1x * 1.4, hy + n1y * 5.6 + t1y * 1.4, hx + ax * 0.42 - n1x * 0.6, hy + ay * 0.42 - n1y * 0.6, hx + ax * 0.8 - n1x * 6.6, hy + ay * 0.8 - n1y * 6.6);
    ctx.stroke(); }
  if ((m === 'wrap' || m === 'sandal') && !flat) { wraps(ctx, kx, ky, fx, fy, 8.6, O, 0.52, 0.97, 5, back ? '#6e675c' : '#9a9080'); }
  else if (m === 'boot') { cuff(ctx, kx, ky, kx + bx * 0.93, ky + by * 0.93, 0.5, 11.4, 10.4, bc, O);
    if (!flat && HI) { const sx = kx + bx * 0.54, sy = ky + by * 0.54; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(sx + bx / l2 * 2.6 + n2x * 5.2, sy + by / l2 * 2.6 + n2y * 5.2); ctx.lineTo(sx + bx / l2 * 2.6 - n2x * 5.2, sy + by / l2 * 2.6 - n2y * 5.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,220,0.13)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let i = 0; i < 3; i++) { const u = 0.66 + i * 0.09, px = kx + bx * u - n2x * 3.6, py = ky + by * u - n2y * 3.6; ctx.moveTo(px - n2x * 1.6 - bx / l2 * 1.2, py - n2y * 1.6 - by / l2 * 1.2); ctx.lineTo(px + n2x * 1.6 + bx / l2 * 1.2, py + n2y * 1.6 + by / l2 * 1.2); ctx.moveTo(px - n2x * 1.6 + bx / l2 * 1.2, py - n2y * 1.6 + by / l2 * 1.2); ctx.lineTo(px + n2x * 1.6 - bx / l2 * 1.2, py + n2y * 1.6 - by / l2 * 1.2); } ctx.stroke();
      if (!back) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,240,220,0.18)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(sx + n2x * 3 + bx / l2 * 4, sy + n2y * 3 + by / l2 * 4); ctx.lineTo(fx + n2x * 3 - bx / l2 * 4, fy + n2y * 3 - by / l2 * 4); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } } }
  else if (m === 'greave') { slab(ctx, kx, ky, fx, fy, 0.1, 0.9, 6.4, 5, bc, O);
    if (!flat && (HI || !back)) { slabHL(ctx, 6.4, 5, 0.4, back ? 'rgba(255,248,230,0.18)' : 'rgba(255,248,230,0.42)', 1.3, true); ctx.strokeStyle = 'rgba(8,4,16,0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(SG.sx + SG.dx * 2, SG.sy + SG.dy * 2); ctx.lineTo(SG.ex - SG.dx * 2, SG.ey - SG.dy * 2); ctx.stroke(); }
    // ốp gối
    ctx.fillStyle = bc; ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(kx - (n1x + n2x) * 1.4, ky - (n1y + n2y) * 1.4, 5.6, 6.6, Math.atan2(by, bx), 0, 7); ctx.fill(); ctx.stroke();
    if (!flat && HI) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = back ? 'rgba(255,250,235,0.12)' : 'rgba(255,250,235,0.34)'; ctx.beginPath(); ctx.ellipse(kx - (n1x + n2x) * 2.4 + 1, ky - (n1y + n2y) * 2.4 - 1.6, 2.2, 1.3, 0.4, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; } }
  drawFoot(ctx, fx, fy, m === 'sandal' ? skinC : bc, O, m === 'greave' ? 'sabaton' : m === 'wrap' ? 'tabi' : m, flat, back);
}
function drawFoot(ctx, x, y, c, O, m, flat, back) {
  // bàn chân thật (~1,1 đầu): gót tròn, mu bàn chân dốc lên cổ chân, mũi chân dẹt; đế dày
  const footP = () => { ctx.beginPath(); ctx.moveTo(x - 4.4, y - 7.2); ctx.quadraticCurveTo(x - 7.6, y - 4.2, x - 6.8, y + 0.4); ctx.quadraticCurveTo(x - 6.4, y + 2.2, x - 3.4, y + 2.2); ctx.lineTo(x + 13.6, y + 2.2);
    ctx.quadraticCurveTo(x + 17.4, y + 2, x + 16.8, y - 0.6); ctx.quadraticCurveTo(x + 15.8, y - 3, x + 11, y - 3.8); ctx.quadraticCurveTo(x + 5.6, y - 4.8, x + 3.2, y - 7.6); ctx.closePath(); };
  footP(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.1; ctx.stroke();
  if (flat) return;
  ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgba(8,4,8,0.55)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x - 5.8, y + 1.2); ctx.lineTo(x + 14.6, y + 1.2); ctx.stroke(); ctx.lineCap = 'round'; // đế
  if (m === 'sandal') { ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x + 2.4, y - 5.6); ctx.lineTo(x + 7, y + 0.6); ctx.moveTo(x + 7.4, y - 4); ctx.lineTo(x + 3.4, y + 0.6); ctx.moveTo(x - 4.6, y - 5); ctx.lineTo(x - 1, y + 0.6); ctx.stroke(); }
  else if (m === 'tabi') { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x + 11.6, y - 3.6); ctx.lineTo(x + 12.2, y + 0.8); ctx.moveTo(x - 2, y - 6.6); ctx.quadraticCurveTo(x + 1, y - 4.4, x + 4.4, y - 6); ctx.stroke(); }
  else if (m === 'sabaton') { ctx.strokeStyle = 'rgba(0,0,0,0.42)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (const k of [2, 6, 10]) { ctx.moveTo(x + k, y - 6.6 + k * 0.32); ctx.quadraticCurveTo(x + k + 1.4, y - 2, x + k + 0.6, y + 0.8); } ctx.stroke(); }
  else { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x + 2, y - 6.4); ctx.quadraticCurveTo(x + 9, y - 3.4, x + 15.4, y - 1.4); ctx.stroke(); } // đường may mũi giày
  if (HI) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = m === 'sabaton' ? (back ? 'rgba(255,250,235,0.14)' : 'rgba(255,250,235,0.36)') : back ? 'rgba(255,240,220,0.05)' : 'rgba(255,240,220,0.12)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(x + 3.6, y - 6.2); ctx.quadraticCurveTo(x + 7, y - 4.2, x + 12, y - 3.2); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
}

// ---------- quái thú ----------
const shadeH = (c, k) => (k < 0 ? mix(c, '#000000', -k) : mix(c, '#ffffff', k));
// nhịp đòn của quái: BA[0] lấy đà (0→1), BA[1] tung đòn → thu về
const BA = [0, 0];
function beastAtk(f) {
  BA[0] = BA[1] = 0; if (f.st !== 'atk' || !f.mv) return BA;
  const m = f.mv, t = f.t, a0 = Math.max(0.02, m.a0 || 0.2), a1 = Math.max(a0 + 0.02, m.a1 || a0 + 0.1), dur = Math.max(a1 + 0.02, m.dur || a1 + 0.2);
  if (t < a0) BA[0] = ease(t / a0); else if (t < a1) { const u = (t - a0) / (a1 - a0); BA[0] = 1 - u; BA[1] = easeOut(u); } else BA[1] = 1 - ease(Math.min(1, (t - a1) / (dur - a1)));
  return BA;
}
// mắt phát sáng (lõi + quầng cộng sáng + điểm loé)
function glowEye(ctx, x, y, rx, ry, rot, col, hurt) {
  ctx.fillStyle = hurt ? '#2a1418' : col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, 7); ctx.fill(); if (hurt) return;
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(col, 0.32); ctx.beginPath(); ctx.ellipse(x, y, rx * 2.4 + 1, ry * 2.4 + 1, rot, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,250,230,0.85)'; ctx.beginPath(); ctx.arc(x + rx * 0.25, y - ry * 0.15, Math.max(0.5, Math.min(rx, ry) * 0.5), 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
}
// IK 2 đoạn: khớp giữa → IKX, IKY (s = chiều gập)
let IKX = 0, IKY = 0;
function ik2(ax, ay, bx, by, l1, l2, s) { const dx = bx - ax, dy = by - ay, d = Math.max(1, Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01)), a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))), b = Math.atan2(dy, dx) + s * a; IKX = ax + Math.cos(b) * l1; IKY = ay + Math.sin(b) * l1; }
// quầng khí cho hồn ma (dùng chung bộ đệm ảnh của quầng trùm)
const WL_F = [10, 8.4, 6.2, 5, 4], WL_H = [14, 12.4, 7, 5.6, 4.6], WL_B = [7, 6, 4.2, 3.4, 2.6];
function wolfLeg(ctx, sx, sy, px, py, front, col, O, flat, lift) {
  let kx, ky, hx = px - 2, hy = py - 7; if (front) { ik2(sx, sy, hx, hy, 20, 19, 1); kx = IKX; ky = IKY; } else { hx = px - 7 - lift * 0.3; hy = py - 13 + lift * 0.2; ik2(sx, sy, hx, hy, 20, 18, -1); kx = IKX; ky = IKY; }
  const th = front ? 9 : 12.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = O; ctx.lineWidth = th + 3.2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(kx, ky); ctx.stroke(); ctx.lineWidth = 7.6; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(hx, hy); ctx.lineTo(px - 2, py - 3); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = th; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(kx, ky); ctx.stroke(); ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(hx, hy); ctx.lineTo(px - 2, py - 3); ctx.stroke();
  if (!flat && HI) { ctx.strokeStyle = 'rgba(8,4,16,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(kx - 1.6, ky); ctx.lineTo(hx - 1.4, hy); ctx.stroke(); }
  ctx.fillStyle = col; ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(px - 6, py - 4); ctx.quadraticCurveTo(px + 1, py - 6.4, px + 6.6, py - 1.2); ctx.lineTo(px + 6, py); ctx.lineTo(px - 6.4, py); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!flat) { ctx.strokeStyle = '#1a1416'; ctx.lineWidth = 1.2; ctx.beginPath(); for (const o of [2.4, 4.6, 6.6]) { ctx.moveTo(px + o - 1, py - 1.4); ctx.lineTo(px + o + 1.4, py + 0.4); } ctx.stroke(); }
}
function drawWolf(ctx, f, v, time, C, O, flat, hurt) {
  const c0 = mute(f.col || '#8a90a8'), fur = C(c0), dk = C(shade(c0, -0.42)), far = C(shade(c0, -0.3)), [wd, hk] = beastAtk(f);
  const spd = Math.abs(f.vx || 0), air = !f.ground && !f.fly, run = !air && spd > 30 ? Math.min(1, spd / 280) : 0, rec = f.st === 'hit' ? Math.exp(-f.t * 8) : 0;
  const ph = ((time * (0.9 + 1.5 * run) + v.seed) % 1) * Math.PI * 2, br = Math.sin(time * 3 + v.seed);
  const bx = -5 * wd + 15 * hk - 9 * rec, by = 5 * wd - 3 * hk + (run ? Math.sin(ph * 2) * 2.4 * run : br * 0.8) + (air ? -4 : 0), tilt = -0.07 * wd + 0.06 * hk - 0.12 * rec + (air ? -0.12 * Math.sign(f.vy || 0) : 0);
  const ct = Math.cos(tilt), st = Math.sin(tilt), P = (x, y) => { PX = bx + x * ct - (y + 44) * st; PY = by - 44 + x * st + (y + 44) * ct; };
  // vị trí bàn chân: phi nước đại (cặp trước lệch pha cặp sau), đứng thì bám đất
  const S = 20 * run, L = 11 * run, paw = (base, o) => { if (air) return [base + o * 0.4, -10 + Math.abs(o) * 0.2]; const q = ph + o; return [base + bx * 0.35 + Math.cos(q) * S, -Math.max(0, Math.sin(q)) * L]; };
  const pF1 = paw(22, 0), pF2 = paw(15, 0.7), pH1 = paw(-22, Math.PI), pH2 = paw(-29, Math.PI + 0.7);
  P(-24, -44); const hx = PX, hy = PY; P(16, -42); const sx = PX, sy = PY;
  // chân phía xa (tối hơn)
  wolfLeg(ctx, sx - 5, sy, pF2[0], pF2[1], true, far, O, flat, 0); wolfLeg(ctx, hx - 4, hy, pH2[0], pH2[1], false, far, O, flat, -pH2[1]);
  // đuôi rậm, buông thấp (thế rình)
  const tw = Math.sin(time * 4 + v.seed) * 4 + run * 10; P(-34, -48); const tx = PX, ty = PY;
  ctx.fillStyle = fur; ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx, ty - 3); ctx.quadraticCurveTo(tx - 22, ty - 2 + tw * 0.3, tx - 26 - run * 6, ty + 22 - tw - run * 10); ctx.lineTo(tx - 22, ty + 16 - tw * 0.8 - run * 8); ctx.lineTo(tx - 20 - run * 4, ty + 26 - tw - run * 10); ctx.quadraticCurveTo(tx - 12, ty + 6, tx + 2, ty + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  // thân: lưng có lông dựng (bờm gáy), ngực sâu, eo thắt, mông nở
  ctx.fillStyle = fur; ctx.beginPath(); P(22, -62); ctx.moveTo(PX, PY);
  const back = [14, -60, 8, -63, 2, -58, -4, -60, -10, -56, -16, -57, -24, -53, -32, -52]; for (let i = 0; i < back.length; i += 2) { P(back[i], back[i + 1] - (i % 4 ? 0 : 1.5 * (1 + rec))); ctx.lineTo(PX, PY); }
  P(-42, -48); const c1x = PX, c1y = PY; P(-38, -30); ctx.quadraticCurveTo(c1x, c1y, PX, PY);
  P(-26, -28); ctx.lineTo(PX, PY); P(-12, -38); const c2x = PX, c2y = PY; P(6, -32); ctx.quadraticCurveTo(c2x, c2y, PX, PY);
  const ruff = [14, -27, 18, -31, 22, -28, 26, -34, 29, -33, 30, -40, 33, -44]; for (let i = 0; i < ruff.length; i += 2) { P(ruff[i], ruff[i + 1]); ctx.lineTo(PX, PY); }
  P(32, -54); ctx.lineTo(PX, PY); ctx.closePath(); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 2.2; ctx.stroke();
  if (!flat) { // bụng tối, sống lưng sáng, thớ lông ở vai & đùi
    ctx.fillStyle = 'rgba(8,4,12,0.3)'; ctx.beginPath(); P(-36, -38); ctx.moveTo(PX, PY); P(-20, -40); ctx.lineTo(PX, PY); P(-4, -40); const qx = PX, qy = PY; P(14, -36); ctx.quadraticCurveTo(qx, qy, PX, PY); P(26, -36); ctx.lineTo(PX, PY); P(22, -30); ctx.lineTo(PX, PY); P(6, -32); ctx.lineTo(PX, PY); P(-12, -38); ctx.lineTo(PX, PY); P(-26, -29); ctx.lineTo(PX, PY); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = RIMS; ctx.lineWidth = 1.4; ctx.beginPath(); P(20, -60); ctx.moveTo(PX, PY); for (let i = 2; i < back.length - 2; i += 2) { P(back[i], back[i + 1] + 1.6); ctx.lineTo(PX, PY); } ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    if (HI) { ctx.strokeStyle = dk; ctx.lineWidth = 1; ctx.beginPath(); const T = [18, -50, 12, -44, 12, -54, 6, -48, -18, -48, -24, -42, -26, -46, -30, -38, -2, -52, -8, -47]; for (let i = 0; i < T.length; i += 4) { P(T[i], T[i + 1]); ctx.moveTo(PX, PY); P(T[i + 2], T[i + 3]); ctx.lineTo(PX, PY); } ctx.stroke(); } }
  // chân phía gần
  wolfLeg(ctx, hx, hy, pH1[0], pH1[1], false, fur, O, flat, -pH1[1]); wolfLeg(ctx, sx, sy, pF1[0], pF1[1], true, fur, O, flat, 0);
  // đầu: cúi thấp, mõm dài, nhe nanh; lấy đà thì ngóc lên há rộng, cắn thì vươn tới
  P(30, -54); const jaw = hurt ? 0.08 : 0.1 + 0.42 * wd + 0.1 * hk * (1 - hk) * 4 + (run ? 0.08 : 0), ha = 0.2 - 0.32 * wd + 0.16 * hk + 0.3 * rec + br * 0.02;
  ctx.save(); ctx.translate(PX + 4, PY + 2); ctx.rotate(ha + tilt); ctx.lineJoin = 'round';
  ctx.fillStyle = far; ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(-4, -22 - wd * 2); ctx.lineTo(2, -10); ctx.fill(); ctx.stroke(); // tai xa
  ctx.fillStyle = '#2a0e12'; ctx.beginPath(); ctx.moveTo(2, 1); ctx.lineTo(26, 0); ctx.lineTo(26 * Math.cos(jaw) + 2, 2 + 26 * Math.sin(jaw)); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(2, 3); ctx.rotate(jaw); ctx.fillStyle = dk; ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(21, -2.4); ctx.quadraticCurveTo(23, 0, 20, 2.6); ctx.lineTo(2, 5.4); ctx.quadraticCurveTo(-6, 5, -8, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!flat) { ctx.fillStyle = '#e8e2d0'; ctx.beginPath(); ctx.moveTo(17, -2.4); ctx.lineTo(18.4, -6.4); ctx.lineTo(19.6, -2.4); ctx.moveTo(9, -2.2); ctx.lineTo(10, -4.4); ctx.lineTo(11, -2.2); ctx.moveTo(13, -2.3); ctx.lineTo(14, -4); ctx.lineTo(15, -2.3); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = fur; ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-11, -10); ctx.quadraticCurveTo(-4, -13, 4, -11); ctx.quadraticCurveTo(9, -9.6, 12, -6.6); ctx.lineTo(25, -4.6); ctx.quadraticCurveTo(29, -4, 29.4, -1); ctx.lineTo(28, 1.4); ctx.lineTo(7, 2); ctx.lineTo(0, 6); ctx.lineTo(-6, 4); ctx.lineTo(-9, 9); ctx.lineTo(-12, 3); ctx.lineTo(-17, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(-9, -25 - wd * 2); ctx.lineTo(-1, -12); ctx.fill(); ctx.stroke(); // tai gần, cụp ra sau
  if (!flat) { ctx.fillStyle = '#121014'; ctx.beginPath(); ctx.ellipse(28, -2.6, 2.2, 1.7, 0.2, 0, 7); ctx.fill();
    if (!hurt) { ctx.fillStyle = '#e8e2d0'; ctx.beginPath(); ctx.moveTo(21, 1.4); ctx.lineTo(22.2, 6 + jaw * 4); ctx.lineTo(23.4, 1.2); ctx.moveTo(14, 1.6); ctx.lineTo(14.8, 3.8); ctx.lineTo(15.6, 1.6); ctx.fill(); }
    ctx.strokeStyle = 'rgba(8,4,12,0.55)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(2, -8.6); ctx.lineTo(11, -5.4); if (HI) { ctx.moveTo(15, -4.4); ctx.quadraticCurveTo(17, -2.8, 16, -1); ctx.moveTo(18.4, -4.2); ctx.quadraticCurveTo(20, -2.6, 19.2, -1); } ctx.stroke();
    glowEye(ctx, 7.4, -6.2, 2.3, 1.05, 0.2, '#ffb02a', hurt);
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = RIMG; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-10, -10); ctx.quadraticCurveTo(-3, -12.6, 4, -10.8); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore();
}
let PX = 0, PY = 0;
// chất nhầy độc: khối bán trong, xương mắc kẹt bên trong, nhiều mắt, miệng răng cưa, nhỏ giọt
const OOZE_L = [0, 0.07, -0.05, 0.08, -0.03, 0.06, -0.07, 0.05, 0];
function drawOoze(ctx, f, v, time, C, O, flat, hurt) {
  const col = f.col || '#7cf29a', m = mute(col), [wd, hk] = beastAtk(f), rec = f.st === 'hit' ? Math.exp(-f.t * 8) : 0;
  const sq = Math.sin(time * 3.4 + v.seed) * 0.05 + wd * 0.2 - hk * 0.22 + rec * 0.15, w = 36 * (1 + sq), h = 50 * (1 - sq) + hk * 8, lean = hk * 12 - wd * 6 - rec * 8;
  // vũng nhầy dưới chân
  ctx.fillStyle = C(rgba(mix(m, '#000000', 0.5), 0.55)); ctx.beginPath(); ctx.ellipse(lean * 0.3, -1, w * 1.15, 4.4, 0, 0, 7); ctx.fill();
  const path = () => { ctx.beginPath(); ctx.moveTo(-w - 2, 0); for (let i = 0; i <= 8; i++) { const a = Math.PI + i / 8 * Math.PI, r = 1 + OOZE_L[i] * Math.sin(time * 2.6 + i * 1.9 + v.seed) * 1.4, y = Math.sin(a) * h * r, x = Math.cos(a) * w * r + lean * (-y / h);
      if (i === 0) ctx.lineTo(x, y); else { const a0 = Math.PI + (i - 0.5) / 8 * Math.PI; ctx.quadraticCurveTo(Math.cos(a0) * w * 1.06 + lean * (-Math.sin(a0)), Math.sin(a0) * h * 1.06, x, y); } }
    ctx.lineTo(w + 2, 0); ctx.quadraticCurveTo(0, 4, -w - 2, 0); ctx.closePath(); };
  path(); ctx.strokeStyle = O; ctx.lineWidth = 2.2; ctx.stroke();
  if (flat) { ctx.fillStyle = C(m); ctx.fill(); }
  else { const g = ctx.createRadialGradient(-w * 0.25 + lean * 0.5, -h * 0.62, 2, 0, -h * 0.45, Math.max(w, h) * 1.05); g.addColorStop(0, C(rgba(shadeH(m, 0.25), 0.9))); g.addColorStop(0.5, C(rgba(m, 0.86))); g.addColorStop(1, C(rgba(shadeH(m, -0.55), 0.94))); ctx.fillStyle = g; ctx.fill();
    // vật mắc kẹt bên trong: đầu lâu + xương, lõi tối
    ctx.fillStyle = 'rgba(10,8,6,0.28)'; ctx.beginPath(); ctx.ellipse(lean * 0.4 - 4, -h * 0.42, w * 0.42, h * 0.26, 0.2, 0, 7); ctx.fill();
    const sx = -w * 0.3 + lean * 0.4, sy = -h * 0.36 + Math.sin(time * 1.3 + v.seed) * 2; ctx.fillStyle = 'rgba(222,212,190,0.5)'; ctx.beginPath(); ctx.arc(sx, sy, 5.6, 0, 7); ctx.fill(); ctx.fillRect(sx - 3, sy + 3, 6, 3.4);
    ctx.fillStyle = 'rgba(20,14,12,0.6)'; ctx.beginPath(); ctx.arc(sx - 2, sy - 0.4, 1.5, 0, 7); ctx.arc(sx + 2.2, sy - 0.4, 1.5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(222,212,190,0.42)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx + 8, sy + 10); ctx.lineTo(sx + 20, sy + 4); ctx.moveTo(sx - 6, sy + 14); ctx.lineTo(sx + 4, sy + 20); ctx.stroke();
    // bọt khí nổi lên
    ctx.strokeStyle = rgba(shadeH(m, 0.5), 0.5); ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i < 3; i++) { const u = (time * 0.4 + i * 0.37 + v.seed) % 1, bx = Math.sin(i * 3.1 + time) * w * 0.4, by = -6 - u * h * 0.8, r = 1.2 + i * 0.6; ctx.moveTo(bx + r, by); ctx.arc(bx, by, r, 0, 7); } ctx.stroke();
    // bóng ướt
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,240,0.32)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(lean * 0.4, -h * 0.42, w * 0.74, h * 0.48, 0, Math.PI * 1.14, Math.PI * 1.38); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,240,0.4)'; ctx.beginPath(); ctx.ellipse(-w * 0.42 + lean * 0.5, -h * 0.72, 2.2, 4, 0.5, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  // miệng răng cưa (há khi lấy đà) + chùm mắt lệch nhau
  const mo = 2 + wd * 9 + (hk > 0.5 ? (1 - hk) * 6 : 0), mx = w * 0.5 + lean * 0.5, my = -h * 0.34;
  ctx.fillStyle = C('#1a0a0c'); ctx.beginPath(); ctx.ellipse(mx, my, w * 0.32, mo, -0.12, 0, 7); ctx.fill();
  if (!flat) { ctx.fillStyle = '#e8e0c8'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const x = mx - w * 0.26 + i * w * 0.1; ctx.moveTo(x, my - mo + 0.6); ctx.lineTo(x + 1.4, my - mo + 3.6 + wd * 1.6); ctx.lineTo(x + 2.8, my - mo + 0.4); ctx.moveTo(x + 1, my + mo - 0.6); ctx.lineTo(x + 2.2, my + mo - 3.2 - wd * 1.4); ctx.lineTo(x + 3.4, my + mo - 0.4); } ctx.fill();
    const ec = mix(shadeH(col, 0.3), '#f2e85a', 0.55), ey = -h * 0.62, el = lean * 0.62; glowEye(ctx, w * 0.36 + el, ey, 3.2, 2.2, -0.2, ec, hurt); glowEye(ctx, w * 0.6 + el, ey + 6, 2, 1.4, -0.3, ec, hurt); glowEye(ctx, w * 0.14 + el, ey - 4, 1.6, 1.2, 0, ec, hurt);
    // giọt nhỏ xuống
    ctx.fillStyle = C(rgba(m, 0.85)); for (let i = 0; i < 3; i++) { const u = (time * 0.7 + i * 0.41 + v.seed * 0.3) % 1, x = (i - 1) * w * 0.62 + lean * 0.2, y = -h * 0.18 * (1 - Math.abs(i - 1) * 0.4) + u * 6; ctx.beginPath(); ctx.moveTo(x - 2, y - 4); ctx.quadraticCurveTo(x - 2.4, y + 2 + u * 4, x, y + 3 + u * 5); ctx.quadraticCurveTo(x + 2.4, y + 2 + u * 4, x + 2, y - 4); ctx.fill(); } }
}
// dơi quỷ: màng cánh có xương ngón, tai to, mũi lá, nanh dài, mắt đỏ rực, móng quặp
const BATF = [1, 0.62, 0.3];
function drawBatB(ctx, f, v, time, C, O, flat, hurt) {
  const c0 = mute(f.col || '#5a4a7a'), body = C(shade(c0, -0.1)), mem = C(rgba(shadeH(c0, -0.42), 0.92)), bone = C(shade(c0, 0.12)), [wd, hk] = beastAtk(f), rec = f.st === 'hit' ? Math.exp(-f.t * 8) : 0;
  const flap = Math.sin(time * (hk ? 26 : 14) + v.seed), fl = flap * (1 - wd * 0.6) + wd * 0.9, by = -34 + flap * 2.4 + wd * -4 + hk * 6, lean = hk * 0.5 - wd * 0.25 - rec * 0.4;
  ctx.save(); ctx.translate(hk * 12, by); ctx.rotate(lean);
  for (const s of [-1, 1]) { // cánh xa trước (tối hơn)
    const k = s < 0 ? 0.82 : 1, ex = s * 20 * k, ey = -14 - fl * 12, wx = s * 34 * k, wy = -8 - fl * 20;
    const tips = [s * 56 * k, -2 - fl * 26, s * 50 * k, 16 - fl * 12, s * 32 * k, 22 - fl * 4];
    ctx.fillStyle = s < 0 ? C(rgba(shadeH(c0, -0.55), 0.95)) : mem; ctx.strokeStyle = O; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(s * 4, -6); ctx.lineTo(ex, ey); ctx.lineTo(wx, wy); ctx.lineTo(tips[0], tips[1]);
    for (let i = 0; i < 3; i++) { const nx = i < 2 ? tips[i * 2 + 2] : s * 6, ny = i < 2 ? tips[i * 2 + 3] : 10, mx2 = (tips[i * 2] + nx) / 2, my2 = (tips[i * 2 + 1] + ny) / 2; ctx.quadraticCurveTo(mx2 - s * 5 * BATF[i], my2 - 5, nx, ny); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flat) { ctx.strokeStyle = s < 0 ? C(shade(c0, -0.2)) : bone; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(s * 4, -6); ctx.lineTo(ex, ey); ctx.lineTo(wx, wy); for (let i = 0; i < 3; i++) { ctx.moveTo(wx, wy); ctx.lineTo(tips[i * 2], tips[i * 2 + 1]); } ctx.stroke();
      ctx.fillStyle = '#e8e0d0'; ctx.beginPath(); ctx.moveTo(wx, wy - 1); ctx.lineTo(wx + s * 2, wy - 6); ctx.lineTo(wx + s * 2.6, wy); ctx.fill(); } }
  // thân lông, chân móng quặp
  ctx.strokeStyle = O; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-3, 10); ctx.lineTo(-5, 20); ctx.moveTo(3, 10); ctx.lineTo(4, 20); ctx.stroke(); ctx.strokeStyle = body; ctx.lineWidth = 1.8; ctx.stroke();
  if (!flat) { ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 1; ctx.beginPath(); for (const x of [-5, 4]) { ctx.moveTo(x - 1.6, 20); ctx.quadraticCurveTo(x, 23, x + 2, 21); ctx.moveTo(x, 20); ctx.quadraticCurveTo(x + 1.6, 23.4, x + 3.4, 21.6); } ctx.stroke(); }
  ctx.fillStyle = body; ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2, r = i % 2 ? 1 : 1.12; ctx.lineTo(Math.cos(a) * 10 * r, 1 + Math.sin(a) * 13 * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!flat) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(-3, 4, 5, 9, 0.1, 0, 7); ctx.fill(); }
  // đầu: tai nhọn to, mũi lá, há mồm khi lao cắn
  const hy = -15, jaw = 1.5 + wd * 4 + hk * 2;
  ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(-7, hy - 2); ctx.lineTo(-13, hy - 22); ctx.lineTo(-2, hy - 8); ctx.moveTo(7, hy - 2); ctx.lineTo(12, hy - 22); ctx.lineTo(2, hy - 8); ctx.fill(); ctx.stroke();
  if (!flat) { ctx.fillStyle = C('#5a2630'); ctx.beginPath(); ctx.moveTo(-6.6, hy - 5); ctx.lineTo(-11, hy - 17); ctx.lineTo(-4, hy - 8); ctx.moveTo(6.6, hy - 5); ctx.lineTo(10.4, hy - 17); ctx.lineTo(4, hy - 8); ctx.fill(); }
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, hy, 8.4, 8, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C('#1a0a0e'); ctx.beginPath(); ctx.ellipse(0, hy + 5, 4.6, jaw, 0, 0, 7); ctx.fill();
  if (!flat) { ctx.fillStyle = '#ece6d8'; ctx.beginPath(); ctx.moveTo(-3.6, hy + 4); ctx.lineTo(-2.6, hy + 8 + wd * 2); ctx.lineTo(-1.6, hy + 4); ctx.moveTo(1.6, hy + 4); ctx.lineTo(2.6, hy + 8 + wd * 2); ctx.lineTo(3.6, hy + 4); ctx.fill();
    ctx.fillStyle = C(shade(c0, -0.35)); ctx.beginPath(); ctx.moveTo(-2.4, hy + 3); ctx.lineTo(0, hy - 3); ctx.lineTo(2.4, hy + 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,4,12,0.6)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-6.4, hy - 4.6); ctx.lineTo(-1.6, hy - 2.4); ctx.moveTo(6.4, hy - 4.6); ctx.lineTo(1.6, hy - 2.4); ctx.stroke();
    glowEye(ctx, -3.6, hy - 1.6, 1.7, 1.1, 0.3, '#ff3a3a', hurt); glowEye(ctx, 3.6, hy - 1.6, 1.7, 1.1, -0.3, '#ff3a3a', hurt); }
  ctx.restore();
}
// người đá: khối đá góc cạnh mặt trên sáng, khe nứt rực lửa/linh quang, rêu, nắm đấm tảng
function slab4(ctx, P, i, n, fill, O) { ctx.beginPath(); ctx.moveTo(P[i], P[i + 1]); for (let k = 2; k < n * 2; k += 2) ctx.lineTo(P[i + k], P[i + k + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (O) ctx.stroke(); }
const GP = new Float32Array(40);
function stone(ctx, cx, cy, rx, ry, rot, col, O, flat, seed) { // tảng đá đa giác + mặt vát sáng phía trên
  const n = 7, ca = Math.cos(rot), sa = Math.sin(rot);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.3, r = 0.86 + 0.14 * Math.sin(seed * 3.7 + i * 2.3), x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r; GP[i * 2] = cx + x * ca - y * sa; GP[i * 2 + 1] = cy + x * sa + y * ca; }
  ctx.strokeStyle = O; ctx.lineWidth = 2; slab4(ctx, GP, 0, n, col, O);
  if (flat) return;
  ctx.fillStyle = 'rgba(255,248,230,0.16)'; ctx.beginPath(); ctx.moveTo(GP[8], GP[9]); ctx.lineTo(GP[10], GP[11]); ctx.lineTo(GP[12], GP[13]); ctx.lineTo(cx + (GP[12] - cx) * 0.35, cy + (GP[13] - cy) * 0.35 - ry * 0.1); ctx.lineTo(cx + (GP[8] - cx) * 0.4, cy + (GP[9] - cy) * 0.4); ctx.closePath(); ctx.fill();
}
function drawGolem(ctx, f, v, time, C, O, flat, hurt) {
  const c0 = mute(f.col || '#8a7a6a'), A = hx2(c0), warm = A[0] >= A[2], glow = warm ? '#ff8a3a' : '#6ad8ff', rock = C(c0), rockD = C(shade(c0, -0.32)), [wd, hk] = beastAtk(f), rec = f.st === 'hit' ? Math.exp(-f.t * 7) : 0;
  const walk = Math.abs(f.vx || 0) > 20 ? Math.sin(time * 6 + v.seed) : 0, br = Math.sin(time * 1.8 + v.seed), bob = Math.abs(walk) * 3 + wd * 6 - hk * 5 + br * 0.8, lean = 0.14 * hk - 0.1 * wd - 0.08 * rec;
  const pu = 0.55 + 0.3 * Math.sin(time * 3.2 + v.seed) + wd * 0.3, gA = rgba(glow, Math.min(1, Math.round(pu * 10) / 10));
  const joint = (x, y, r) => { if (flat) return; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(glow, 0.22); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; };
  const arm = (sx, sy, fx, fy, col, sd) => { ik2(sx, sy, fx, fy, 40, 38, sd); const ex = IKX, ey = IKY; joint(ex, ey, 4.5);
    stone(ctx, (sx + ex) / 2, (sy + ey) / 2, 13, 21, Math.atan2(ey - sy, ex - sx) - Math.PI / 2, col, O, flat, sd + 4); stone(ctx, (ex + fx) / 2, (ey + fy) / 2, 12, 20, Math.atan2(fy - ey, fx - ex) - Math.PI / 2, col, O, flat, sd + 6);
    stone(ctx, fx, fy, 17, 15, Math.atan2(fy - ey, fx - ex) - Math.PI / 2, col, O, flat, sd + 9);
    if (!flat) { ctx.strokeStyle = 'rgba(8,4,12,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = -1; i <= 1; i++) { ctx.moveTo(fx + 4 + i * 4, fy - 6); ctx.lineTo(fx + 6 + i * 4, fy + 1); } ctx.stroke(); } };
  // chân ngắn mập, bàn chân phẳng
  stone(ctx, -12 + walk * 4, -28, 11, 15, 0.12, rockD, O, flat, 1); stone(ctx, -14 + walk * 6, -8 - Math.max(0, walk) * 5, 15, 9, 0, rockD, O, flat, 11);
  ctx.save(); ctx.translate(0, -44 + bob); ctx.rotate(lean); ctx.translate(0, 44);
  const up = wd, sl = hk, fxB = -20 + 14 * up + 44 * sl + walk * 6, fyB = -22 - 150 * up + 10 * sl, fxF = 40 + 2 * up + 26 * sl - walk * 6, fyF = -24 - 152 * up + 12 * sl;
  stone(ctx, -22, -112, 15, 13, 0.3, rockD, O, flat, 3); arm(-22, -108, fxB, fyB, rockD, -1);
  ctx.restore(); stone(ctx, 12 - walk * 4, -28, 12, 15, -0.08, rock, O, flat, 2); stone(ctx, 14 - walk * 6, -8 - Math.max(0, -walk) * 5, 16, 9, 0, rock, O, flat, 12);
  ctx.save(); ctx.translate(0, -44 + bob); ctx.rotate(lean); ctx.translate(0, 44);
  stone(ctx, 0, -46, 20, 11, 0, rockD, O, flat, 13);
  // thân gù: khối ngực đa giác lớn, mặt trên sáng, sườn tối
  ctx.strokeStyle = O; ctx.lineWidth = 2.4; const T = GT; slab4(ctx, T, 0, 8, rock, O);
  if (!flat) { ctx.fillStyle = 'rgba(255,248,230,0.15)'; ctx.beginPath(); ctx.moveTo(T[8], T[9]); ctx.lineTo(T[10], T[11]); ctx.lineTo(T[12], T[13]); ctx.lineTo(-10, -100); ctx.lineTo(14, -100); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(8,4,12,0.3)'; ctx.beginPath(); ctx.moveTo(T[14], T[15]); ctx.lineTo(T[0], T[1]); ctx.lineTo(-4, -52); ctx.lineTo(-14, -84); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,4,12,0.45)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-10, -100); ctx.lineTo(-14, -84); ctx.lineTo(-4, -52); ctx.moveTo(14, -100); ctx.lineTo(26, -78); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = gA; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(6, -98); ctx.lineTo(-2, -86); ctx.lineTo(4, -76); ctx.lineTo(-4, -62); ctx.moveTo(-2, -86); ctx.lineTo(-14, -80); ctx.moveTo(4, -76); ctx.lineTo(18, -72); ctx.lineTo(24, -60); ctx.stroke();
    ctx.fillStyle = rgba(glow, 0.28); ctx.beginPath(); ctx.arc(4, -82, 8 + pu * 2, 0, 7); ctx.fill(); ctx.fillStyle = rgba(glow, 0.85); ctx.beginPath(); ctx.moveTo(4, -89); ctx.lineTo(9, -82); ctx.lineTo(4, -75); ctx.lineTo(-1, -82); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  // đầu nhỏ cúi thấp về trước dưới vai, mày đá che, khe mắt rực
  stone(ctx, 30, -100, 11, 10, 0.15, rock, O, flat, 6);
  if (!flat) { ctx.fillStyle = '#100a0c'; ctx.beginPath(); ctx.moveTo(28, -102); ctx.lineTo(41, -101); ctx.lineTo(40, -97.4); ctx.lineTo(29, -98.4); ctx.closePath(); ctx.fill(); glowEye(ctx, 36, -99.6, 3.4, 1.1, 0.06, glow, hurt);
    ctx.fillStyle = rockD; ctx.beginPath(); ctx.moveTo(24, -106); ctx.lineTo(42, -104); ctx.lineTo(41, -101.4); ctx.lineTo(25, -102.6); ctx.closePath(); ctx.fill(); }
  // vai gần to + rêu, tay gần
  stone(ctx, 14, -114, 17, 14, -0.25, rock, O, flat, 7);
  if (!flat && HI) { ctx.strokeStyle = C('#3e4a26'); ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 7; i++) { const x = 2 + i * 3.6, y = -126 + Math.abs(i - 3) * 1.6; ctx.moveTo(x, y); ctx.lineTo(x + 1, y - 3 - (i % 2) * 2); } ctx.stroke(); }
  arm(22, -104, fxF, fyF, rock, -1);
  ctx.restore();
}
const GT = [-20, -50, 16, -52, 26, -76, 26, -102, 12, -120, -14, -122, -30, -108, -34, -80];
// hồn ma: áo choàng trùm đầu rách tua, khoảng tối trong mũ, đôi mắt rực, bàn tay xương vươn tới
function drawWraith(ctx, f, v, time, C, O, flat, hurt, white) {
  const col = f.col || '#9fe3ff', robe = C(rgba(mix(mute(col), '#0a0c16', 0.66), 0.94)), robeL = C(rgba(mix(mute(col), '#0a0c16', 0.45), 0.9)), [wd, hk] = beastAtk(f), cast = f.st === 'cast' || f.st === 'chan', rec = f.st === 'hit' ? Math.exp(-f.t * 8) : 0;
  const bob = Math.sin(time * 2.2 + v.seed) * 4, reach = Math.max(hk, cast ? 0.8 : 0), lean = 0.12 * hk - 0.08 * wd - 0.15 * rec;
  if (!white) { const sp = auraSprite(col); if (sp) { const a = ctx.globalAlpha; ctx.globalAlpha = a * (0.7 + Math.sin(time * 3 + v.seed) * 0.15); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(sp, -44, -128 + bob, 88, 112); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; } }
  ctx.save(); ctx.translate(0, bob); ctx.rotate(lean);
  // tay xa (tối), vươn theo tay gần
  { const fx2 = 10 + 12 * reach, fy2 = -60 - 10 * reach; ctx.fillStyle = C(rgba(mix(mute(col), '#05060c', 0.8), 0.95)); ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, -88); ctx.quadraticCurveTo(fx2 * 0.4, -80, fx2, fy2 - 4); ctx.lineTo(fx2 + 2, fy2 + 4); ctx.quadraticCurveTo(fx2 * 0.4 - 4, -66, -6, -70); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // tua áo phía sau bay theo gió
  ctx.fillStyle = robe; ctx.strokeStyle = O; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-4, -96); ctx.quadraticCurveTo(-18, -70, -22, -46);
  for (let i = 0; i < 5; i++) { const x = -22 + i * 9.6, w2 = Math.sin(time * 6 + i * 1.3 + v.seed) * 3.4, y = -26 - (i % 2) * 9 + w2 - i * 1.6; ctx.lineTo(x - 2 - (4 - i) * 1.4, y); ctx.lineTo(x + 3.4, -36 - i * 1.4 + w2 * 0.5); }
  ctx.quadraticCurveTo(22, -60, 14, -84); ctx.quadraticCurveTo(12, -96, 6, -104); ctx.quadraticCurveTo(-8, -110, -16, -100); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-6, -84); ctx.quadraticCurveTo(-12, -60, -12, -34); ctx.moveTo(4, -80); ctx.quadraticCurveTo(4, -56, 2, -36); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-16, -100); ctx.quadraticCurveTo(-8, -110, 6, -104); ctx.quadraticCurveTo(12, -96, 14, -84); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
  // mũ trùm: khoảng tối, mắt rực
  ctx.fillStyle = robeL; ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -84); ctx.quadraticCurveTo(-20, -110, -2, -114); ctx.lineTo(-22, -118); ctx.quadraticCurveTo(10, -122, 16, -98); ctx.quadraticCurveTo(18, -86, 12, -78); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C('#05040a'); ctx.beginPath(); ctx.moveTo(14, -100); ctx.quadraticCurveTo(4, -104, 2, -92); ctx.quadraticCurveTo(3, -80, 12, -80); ctx.quadraticCurveTo(17, -90, 14, -100); ctx.fill();
  if (!flat) { const ec = shadeH(col, 0.35); glowEye(ctx, 8.6, -93, 2.2, 1.1, 0.15, ec, hurt); glowEye(ctx, 13.2, -93.6, 1.6, 0.9, 0.15, ec, hurt);
  }
  // tay áo + bàn tay xương: buông khi lơ lửng, vươn tới khi tấn công / niệm phép
  const sx = 4, sy = -84, hx2_ = 18 + 16 * reach - 6 * wd, hy2_ = -64 - 14 * reach - 6 * wd;
  ctx.fillStyle = robe; ctx.strokeStyle = O; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(sx - 4, sy - 4); ctx.quadraticCurveTo((sx + hx2_) / 2, (sy + hy2_) / 2 - 8, hx2_ - 2, hy2_ - 6); ctx.lineTo(hx2_ + 2, hy2_ + 5); ctx.quadraticCurveTo((sx + hx2_) / 2, (sy + hy2_) / 2 + 8, sx + 2, sy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!flat) { const spread = 0.25 + reach * 0.5 + wd * 0.4, ba = Math.atan2(hy2_ - sy, hx2_ - sx) + (reach ? -0.1 : 0.8); ctx.strokeStyle = 'rgba(16,10,20,0.9)'; ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? '#d8d2c0' : 'rgba(16,10,20,0.9)'; ctx.lineWidth = pass ? 1.1 : 2.6; ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = ba + (i - 1.5) * spread * 0.45, l1 = 6, l2 = 5 + (i === 1 || i === 2 ? 1.5 : 0), k1x = hx2_ + Math.cos(a) * l1, k1y = hy2_ + Math.sin(a) * l1; ctx.moveTo(hx2_, hy2_); ctx.lineTo(k1x, k1y); ctx.lineTo(k1x + Math.cos(a + 0.5 - reach * 0.3) * l2, k1y + Math.sin(a + 0.5 - reach * 0.3) * l2); } ctx.stroke(); } }
  ctx.restore();
}
export function drawBeast(ctx, f, v, time, opt) {
  const sp = f.beast, white = opt && opt.flash === true, hk = flK(opt), C = (c) => (white ? '#fff' : hk ? hitTint(c, hk) : c), O = white ? '#fff' : OUT, hurt = f.st === 'hit' || f.dead;
  { const m = ctx.getTransform(); HI = Math.hypot(m.a, m.b) >= 2; }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 2.4;
  const a0 = ctx.globalAlpha; if (f.dead) ctx.globalAlpha = a0 * Math.max(0, 1 - f.deadT * 0.8);
  if (f.dead && sp !== 'spirit' && sp !== 'bat') { ctx.save(); ctx.translate(0, -2); ctx.rotate(-Math.min(1, (f.deadT || 0) * 3) * (sp === 'golem' ? 0.25 : 0.5)); }
  if (sp === 'slime') drawOoze(ctx, f, v, time, C, O, white, hurt);
  else if (sp === 'wolf') drawWolf(ctx, f, v, time, C, O, white, hurt);
  else if (sp === 'bat') drawBatB(ctx, f, v, time, C, O, white, hurt);
  else if (sp === 'golem') drawGolem(ctx, f, v, time, C, O, white, hurt);
  else if (sp === 'spirit') drawWraith(ctx, f, v, time, C, O, white, hurt, white);
  if (f.dead && sp !== 'spirit' && sp !== 'bat') ctx.restore();
  ctx.globalAlpha = a0;
}
export { BEASTS };
