// Chiến Hồn – vẽ nhân vật, quái thú và vũ khí (vector, không ảnh).
import { ragLocal, secondary } from './rag.js';
import { rxHit, rxAir, rxGetUp, rxBlock } from './react.js'; // react hook
import { POSE, N, solve, J, lerpP, ease, easeOut, STYLE, follow, castPose, castKey, CAST, CAST_TW, pickVar, track, BLOCK, GUARD2, CS, castStyleId, castKeys, castSide, castStow, castPhases, armTo, CAST_WK, CARRYP } from './pose.js';
import { SKILL, weaponClass, MOVES } from './data.js';
import { ARMOR, BEASTS } from './data.js';
import { locoStep, footRoll, gaitParams, heelUp } from './gait.js';
// (đợt 30) mảng hằng cho vòng lặp vẽ mỗi khung – không tạo mảng mới mỗi lần
const LA0_paint = [-1.4, 1, 3.2], LA1_paint = [-2.1, 0, 2.1], LA2_paint = [-3.15, -1.05, 1.05, 3.15], LA3_paint = [-11, -6, -1, 4, 9], LA4_paint = [0.42, 0.64], LA5_paint = [0.45, 0.7], LA6_paint = [0.25, 0.75], LA7_paint = [-3.6, 0, 3.6], LA8_paint = [-4.2, -1.4, 1.4, 4.2], LA9_paint = [-3, 0, 3], LA10_paint = [-4, 0, 4], LA11_paint = [-1, 1], LA12_paint = [5, 6.6], LA13_paint = [0.38, 0.56, 0.74], LA14_paint = [0.53, 0.41, 0.29, 0.18], LA15_paint = [0.47, 0.35, 0.235], LA16_paint = [0, 1, 2], LA17_paint = [0.3, 0.2, 0.1], LA18_paint = [0.28, 0.18, 0.08], LA19_paint = [0.3, 0.2, 0.1, 0.62], LA20_paint = [-13, 12], LA21_paint = [0.34, 0.68], LA22_paint = [0.82, 0.93], LA23_paint = [0.36, 0.44], LA24_paint = [-0.62, 0, 0.62], LA25_paint = [0.86, 0.9], LA26_paint = [2, 6, 10], LA27_paint = [5.6, 7.6], LA28_paint = [-5, 4], LA29_paint = [-12, -4, 6], LA30_paint = [-8, 2];

const R = Math.PI / 180;
// (hiệu năng) bộ nhớ đệm hai tầng màu → hệ số: tra cứu không ghép chuỗi khoá (hàng trăm lần mỗi khung → bớt rác GC); trần 6000 mục như cũ
const shadeCache = new Map(), RGC = new Map(); let shN = 0;
const shGet = (M, a, b) => { const m = M.get(a); return m && m.get(b); };
const shSet = (M, a, b, v) => { if (shN > 6000) { shadeCache.clear(); RGC.clear(); shN = 0; } let m = M.get(a); if (!m) M.set(a, m = new Map()); m.set(b, v); shN++; return v; };
export function shade(hex, k) {
  let v = shGet(shadeCache, hex, k); if (v) return v;
  let c = hex.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  v = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; return shSet(shadeCache, hex, k, v);
}
export function rgba(hex, a) { let v = shGet(RGC, hex, a); if (v) return v; let c = hex.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; v = 'rgba(' + parseInt(c.slice(0, 2), 16) + ',' + parseInt(c.slice(2, 4), 16) + ',' + parseInt(c.slice(4, 6), 16) + ',' + a + ')'; return shSet(RGC, hex, a, v); }
const OUT = '#14101f', OL = 'rgba(20,13,14,0.6)';
// 5 tông da đầu giữ nguyên thứ tự (đấu sĩ máy & NPC chọn theo % 5); thêm tông mới ở cuối
const SKINS = ['#f3d2b5', '#e8b98f', '#c98d63', '#8d5a3b', '#f6e0c8', '#dcae86', '#b27a52', '#6e4430', '#4e3226', '#e9c4a4'];
const HAIRS = ['spiky', 'short', 'tied', 'long', 'mohawk', 'swept'];
const HAIRC = ['#1e1a2a', '#3a2a20', '#f2d16a', '#e8536f', '#ffffff', '#5a8fe0', '#7a4a2a', '#2a2a3a', '#8a2e22', '#b8b2a8', '#c8a46a', '#4a2a3a', '#5a5a52', '#3a4a5a'];
// Tuỳ biến mở rộng (giữ HAIRS cũ cho tương thích; giao diện mới đọc *_ALL + *_NAMES)
const HAIRS_ALL = [...HAIRS, 'topknot', 'undercut', 'ponytail', 'bun', 'braid', 'wild', 'curly', 'dreads', 'shaved', 'bald'];
const HAIR_NAMES = { spiky: ['Tóc Rối', 'Tousled'], short: ['Ngắn', 'Short'], tied: ['Buộc', 'Tied'], long: ['Dài', 'Long'], mohawk: ['Mohawk', 'Mohawk'], swept: ['Vuốt Ngược', 'Slicked Back'], topknot: ['Búi Đỉnh', 'Topknot'], undercut: ['Cạo Hai Bên', 'Undercut'], ponytail: ['Đuôi Ngựa', 'Ponytail'], bun: ['Búi Sau', 'Low Bun'], braid: ['Bím', 'Braid'], wild: ['Bờm Rối', 'Wild Mane'], curly: ['Xoăn', 'Curly'], dreads: ['Tết Lọn', 'Locs'], shaved: ['Húi Cua', 'Buzz Cut'], bald: ['Trọc', 'Bald'] };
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
// vóc người (đợt 9): w bề ngang chi/vai, t độ dày thân/cổ, h chiều cao hiển thị, b bụng (người nặng ký)
const SHAPES = { avg: { w: 1, t: 1, h: 1, b: 0 }, lean: { w: 0.9, t: 0.9, h: 1.03, b: 0 }, heavy: { w: 1.1, t: 1.14, h: 1, b: 1 }, stocky: { w: 1.08, t: 1.08, h: 0.965, b: 0.35 }, tall: { w: 0.97, t: 0.98, h: 1.045, b: 0 } };
const BUILDS = ['avg', 'lean', 'stocky', 'heavy', 'tall'];
const BUILD_NAMES = { avg: ['Cân Đối', 'Balanced'], lean: ['Mảnh Khảnh', 'Lean'], stocky: ['Chắc Nịch', 'Stocky'], heavy: ['Vạm Vỡ', 'Heavy'], tall: ['Cao Lớn', 'Tall'] };
const SHAPE_AI = ['avg', 'avg', 'lean', 'heavy', 'stocky', 'tall', 'avg', 'lean', 'stocky', 'tall', 'heavy', 'avg'], SHAPE_BOSS = ['heavy', 'tall', 'stocky', 'tall'];
export const LOOKS = { SKINS, HAIRS, HAIRC, HAIRS_ALL, HAIR_NAMES, BEARDS: BEARDS_ALL, BEARD_NAMES, MARKS, MARK_NAMES, EYES, OUTFITS, BUILDS, BUILD_NAMES };
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
// trộn hai màu hex → hex (có bộ nhớ đệm), dùng để làm màu vải trầm, da thuộc, kim loại
function hx2(c) { c = c.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
const mixCache = new Map();
// (hiệu năng) khoá ba tầng a → b → t (không ghép chuỗi mỗi lần tra); trần 8000 mục
const MXC = new Map(); let mxN = 0;
function mix(a, b, t) { let m1 = MXC.get(a), m2 = m1 && m1.get(b), v = m2 && m2.get(t); if (v) return v; const A = hx2(a), B = hx2(b); v = '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join('');
  if (++mxN > 8000) { MXC.clear(); mxN = 1; m1 = m2 = null; } if (!m1) MXC.set(a, m1 = new Map()); if (!m2) m1.set(b, m2 = new Map()); m2.set(t, v); return v; }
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
// nhận diện trùm chiến dịch (đợt 11): mỗi trùm một bộ dạng riêng, thật – tuổi tác, râu tóc, giáp theo xuất thân (không còn chung một bộ vai sắt + áo choàng)
// h: mũ, b: thân, bd: râu, sh: vóc, hc: màu mũ, cape: màu áo choàng (null = không), lk: tóc/da
const BID = [
  [['Đao Sư Bạch Hổ', 'White Tiger Master'], { b: 'fur', h: 'band', hc: '#d8d2c4', bd: 'long', sh: 'tall', mk: 'scar', cape: null, lk: { skin: '#c98d63', hair: 'topknot', hairC: '#d8d4cc', outfit: '#d8d2c4', pants: '#2a2622' } }],
  [['Xạ Thủ Bóng Đêm', 'Night Marksman'], { b: 'coat', h: 'conical', hc: '#5a5040', bd: 'stubble', sh: 'lean', mk: null, cape: null, lk: { skin: '#dcae86', hair: 'tied', hairC: '#1a1614', outfit: '#2a3440', pants: '#1e2026' } }],
  [['Pháp Sư Băng Hà', 'Glacier Mage'], { b: 'cloak', h: 'cowl', hc: '#4a5a66', bd: 'long', sh: 'tall', mk: 'sigil', cape: '#3a4a58', lk: { skin: '#f6e0c8', hair: 'long', hairC: '#c8ccd0', outfit: '#6a8090', pants: '#22262c' } }],
  [['Chiến Thần Dung Nham', 'Magma Warlord'], { b: 'plate', h: 'horns', hc: '#3a2a26', bd: 'full', sh: 'heavy', mk: 'scar', cape: '#3a1a14', lk: { skin: '#8d5a3b', hair: 'shaved', hairC: '#4a2a1a', outfit: '#8a3a1e', pants: '#1e1614' } }],
  [['Chúa Tể Sấm Sét', 'Storm Sovereign'], { b: 'regalia', h: 'kabuto', hc: '#3a3428', bd: 'fork', sh: 'tall', mk: null, cape: '#4a3a1a', lk: { skin: '#e8b98f', hair: 'topknot', hairC: '#2a2420', outfit: '#8a7a3a', pants: '#1e1c1a' } }],
  [['Hư Không Vương', 'King of the Void'], { b: 'regalia', h: 'halo', hc: '#2a2232', bd: null, sh: 'tall', mk: 'sigil', cape: '#1e1428', lk: { skin: '#dcae86', hair: 'long', hairC: '#121014', outfit: '#4a3a6a', pants: '#141218' } }]
];
const BOSS_ID = {}; for (const [ns, d] of BID) for (const nm of ns) BOSS_ID[nm] = d;
export function lookFor(f) {
  if (f.look) return f.look;
  if (f.boss && BOSS_ID[f.name]) return BOSS_ID[f.name].lk;
  const h = hash(f.name || f.id);
  return { skin: SKINS[h % 9], hair: HAIRS_AI[(h >>> 3) % HAIRS_AI.length], hairC: HAIRC_AI[(h >>> 7) % HAIRC_AI.length], outfit: f.col, pants: PANTS[(h >>> 11) % PANTS.length] };
}
// nét riêng từng đấu sĩ máy (theo tên): râu, sẹo, vẽ mặt, vóc người, trang phục & mũ khi không mặc giáp
const extCache = new WeakMap();
export function extOf(f) {
  let e = extCache.get(f); if (e && e.n === f.name) return e;
  // hình xem trước ở màn Trang bị ('pv', 'pvface') là người chơi dù fighter() mặc định ctrl = 'ai'
  const h = hash((f.name || f.id || '') + '#'), ai = f.ctrl === 'ai' && !f.dummy && f.name !== 'pv' && f.name !== 'pvface', boss = ai && f.boss;
  e = { n: f.name, beard: ai ? BEARDS[h % BEARDS.length] : null, scar: ai && (h >>> 4) % 5 === 0, paint: ai && (h >>> 7) % 7 === 0 ? ((h >>> 9) % 2 ? '#8a1a1a' : '#1a1418') : null, mark: null,
    boss, build: ai ? 0.97 + ((h >>> 12) % 5) * 0.015 + (boss ? 0.04 : 0) : 1, body: null, head: undefined, under: ['#3a3430', '#2a2c34', '#4a3a2c', '#2e2a26'][(h >>> 15) % 4] };
  // vóc người: đấu sĩ máy theo tên (gầy, vạm vỡ, chắc nịch, cao lớn…), người chơi theo look.build
  const lb = f.look && f.look.build, sh = SHAPES[ai ? (boss ? SHAPE_BOSS[(h >>> 25) % SHAPE_BOSS.length] : SHAPE_AI[(h >>> 25) % SHAPE_AI.length]) : lb] || SHAPES.avg;
  e.tk = sh.t * (0.6 + e.build * 0.4); e.build *= sh.w; e.hS = sh.h; e.belly = sh.b;
  const bi = boss && BOSS_ID[f.name];
  if (bi) { const sh2 = SHAPES[bi.sh] || SHAPES.avg; e.build = 1.04 * sh2.w; e.tk = sh2.t; e.hS = sh2.h; e.belly = sh2.b; e.beard = bi.bd; e.mark = bi.mk; e.paint = null; e.body = bi.b; e.head = bi.h; e.hc = bi.hc; e.cape = bi.cape; e.bid = 1; extCache.set(f, e); return e; }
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
const isScythe = (w) => { const d = w.draw || {}; return d.t === 'pole' && !d.both && (d.tip === 'scythe' || /scythe/.test(w.base || w.id)); };
function guardPose(f) { const w = f.w, d = w.draw || {}; if (w.kind === 'gun') return rifle(d) ? POSE.guardRifle : POSE.guardGun; if (w.g === 'heavy') return oneCarry(f) ? POSE.guardHeavy1 : POSE.guardHeavy; const s = styleOf(f);
  if (s === 'rapier') return STYLE.rapier.guard; if (s === 'katana') return POSE.guardKatana; if (s === 'great') return POSE.guardGreat; if (s === 'dagger') return POSE.guardDagger; if (s === 'whip') return POSE.guardWhip; if (s === 'fan') return POSE.guardFan; if (s === 'nun') return POSE.guardNun;
  if (d.t === 'pole') return d.both && !d.tip ? POSE.guardStaff : isScythe(w) ? POSE.guardScythe : POSE.guardPole; if (d.shield) return POSE.guardShield; if (w.g === 'hand') return POSE.guardFist; return POSE.guard; }

// thế đỡ theo cách cầm: dao găm cầm ngược đỡ bằng sống lưỡi dọc cẳng tay, roi/quạt không lật ngược vũ khí trong tay
function blockPose(f, out) { const s = styleOf(f), w = f.w, d = w.draw || {};
  if (w.kind === 'gun') { out.set(POSE.block); return out; }
  // đỡ theo cách cầm: kiếm chắn chéo trên đầu (không dựng thẳng lưỡi trước mặt), vũ khí hai tay đưa cán ngang chéo, khiên đẩy ra, tay không ôm đầu
  const k = s === 'dagger' ? 'dagger' : s === 'fist' ? 'fist' : d.shield ? 'shield' : w.g === 'heavy' || s === 'great' ? 'heavy' : d.t === 'pole' || d.t === 'bat' ? 'pole' : s === 'katana' ? 'two' : 'one';
  out.set(BLOCK[k]);
  if (s === 'whip') { out[11] = 70; } else if (s === 'fan') { out[4] = -14; out[5] = 40; out[11] = 150; } else if (s === 'nun') out[11] = 200; else if (s === 'claw' && d.twin) { out[4] = out[2] - 8; out[5] = out[3] - 10; }
  return out; }
// ---------- đứng thủ: thở, dồn trọng tâm, chỉnh lại tay cầm, ăn mừng khi thắng ----------
// sổ đấu sĩ chính đang được vẽ (đội, còn sống?) – để biết hiệp đã ngã ngũ mà không cần móc vào trận đấu
const ROSTER = new Map(); let rosterT = 0;
function roster(f, now) { if (f.main === false || f.clone || f.team == null) return; let r = ROSTER.get(f.id); if (!r) { if (ROSTER.size > 48) ROSTER.clear(); r = { team: 0, dead: false, t: 0 }; ROSTER.set(f.id, r); } r.team = f.team; r.dead = !!f.dead; r.t = now;
  if (now - rosterT > 2000) { rosterT = now; for (const [id, q] of ROSTER) if (now - q.t > 1500) ROSTER.delete(id); } }
function wonRound(f, now) { if (f.dead || f.main === false || f.clone || f.beast) return false; let dead = false;
  for (const r of ROSTER.values()) { if (r.team === f.team || now - r.t > 400) continue; if (!r.dead) return false; dead = true; } return dead; }
const WINP = new Float32Array(N), ZANP = new Float32Array(N), G2T = new Float32Array(N), ZRL = new Float32Array(N);
// thế ăn mừng theo nhóm vũ khí: kiếm – giơ kiếm chào rồi vẩy máu hạ kiếm; tay không – ôm quyền cúi chào; nặng – chống vũ khí xuống đất; cán dài – dựng cán; súng – gác súng lên vai
function winPose(f, out, u) { const s = styleOf(f), w = f.w, d = w.draw || {};
  out.set([2, -6, 30, 120, 20, 110, 10, -2, -10, -16, 0, 150, 0]);
  if (w.kind === 'gun') { out[2] = 24; out[3] = 162; out[4] = 40; out[5] = 120; out[11] = 160; out[1] = -10; return; }
  if (w.g === 'hand' || s === 'fist') { const b = ease(clamp01((u - 0.2) / 0.4)); out[2] = 26; out[3] = 138; out[4] = 30; out[5] = 134; out[0] = 4 + 12 * b; out[1] = 2 + 10 * b; out[11] = 120; return; }
  if (w.g === 'heavy' || s === 'great') { const gs = s === 'great' ? 1 : 0; out[2] = 22 + 10 * gs; out[3] = 62 + 14 * gs; out[4] = 18 + 10 * gs; out[5] = 64 + 14 * gs; out[11] = 4 + 6 * gs; out[0] = -4; out[1] = -10; return; }
  if (d.t === 'pole') { out[2] = 24; out[3] = 150; out[4] = 10; out[5] = 40; out[11] = 178; out[1] = -8; return; }
  // kiếm/dao/roi…: 0–0.45 giơ thẳng trước mặt chào, sau đó vẩy chéo xuống rồi giữ thấp bên hông
  const a = ease(clamp01(u / 0.22)), b = ease(clamp01((u - 0.62) / 0.16));
  out[2] = 30 + 34 * a - 30 * b; out[3] = 120 + 46 * a - 110 * b; out[11] = 150 + 30 * a - 125 * b; out[0] = 2 - 2 * a + 4 * b; out[1] = -6 + 6 * b;
  if (d.twin || s === 'claw') { out[4] = out[2] - 6; out[5] = out[3] - 6; } }
function idlePose(f, v, out, dt) {
  const g = guardPose(f), s = styleOf(f), w = f.w, heavy = w.g === 'heavy' || s === 'great', fist = s === 'fist';
  v.clk = (v.clk || 0) + dt; const T = v.clk + v.seed * 3, pers = 0.8 + (v.seed % 1) * 0.4;
  // nhịp thở: chậm, sâu với vũ khí nặng; võ tay nhún nảy như võ sĩ quyền anh
  const bf = (heavy ? 0.24 : fist ? 0.34 : 0.28) * pers, br = Math.sin(T * bf * 2 * Math.PI), bounce = fist ? 0.5 + 0.5 * Math.sin(T * 2 * Math.PI * 0.9) : 0;
  // đổi thế thủ khi đứng lâu (dò đòn): chuyển chậm ~0.6 s giữa thế chính và thế phụ, mỗi đấu sĩ một nhịp riêng
  const g2k = w.kind === 'gun' ? null : fist ? 'fist' : s === 'katana' ? 'katana' : s === 'great' ? 'great' : w.g === 'heavy' ? 'heavy' : (w.draw || {}).t === 'pole' ? 'pole' : s == null ? 'one' : null;
  const per = 6 + (v.seed % 3), alt = g2k && f.st === 'idle' && !f.crouch && (v.idleT || 0) > 2.6 && Math.floor(((v.idleT || 0) - 2.6) / per + 0.5 + (v.seed % 1) * 0.5) % 2 === 1 ? 1 : 0;
  v.gW = (v.gW || 0) + (alt - (v.gW || 0)) * (1 - Math.exp(-3.2 * dt));
  if (g2k && v.gW > 0.002) { lerpA(G2T, g, GUARD2[g2k], ease(v.gW)); G2T[11] = g[11] + (GUARD2[g2k][11] - g[11]) * ease(v.gW); out.set(G2T); } else out.set(g);
  // ngoài trận (v.relax): đứng thả lỏng – hai bàn chân rộng ~ hông, gối gần thẳng, người thẳng, vai thả, vũ khí hạ
  const rl = v.relax || 0; if (rl > 0.01) { copyZan(ZRL, g); legIK(ZRL, 6, 7, 78.2); legIK(ZRL, 8, -9, 78.2); ZRL[10] = 1.8; ZRL[0] = 2.5; ZRL[1] = -2; const e = ease(rl), w0 = out[11]; lerpA(out, out, ZRL, e); out[11] = w0 + wrapA(ZRL[11] - w0) * e; }
  const d = ((br + 1) * (heavy ? 1.2 : 0.9) + bounce * 1.1 * (1 - rl)) * (1 - 0.55 * rl);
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
  // nhịp (giây thời gian vẽ; K.O. có 0.9 s quay chậm ×0.3): 0.06 thở ra tàn tâm → 0.3 vào thế ăn mừng → tư thế đẹp nhất giữ trong khung máy quay đẩy vào người thắng (~1.1–2.0 s thật sau K.O.)
  if (v.winT > 0.03) { const u = v.winT - 0.03, z = ease(clamp01(u / 0.2));
    copyZan(ZANP, g); winPose(f, WINP, clamp01((u - 0.12) / 1.7)); lerpP(out, out, ZANP, z); if (u > 0.12) lerpP(out, out, WINP, ease(clamp01((u - 0.12) / 0.35)));
    out[1] += br * 1.5; k = u > 0.12 ? 16 : 10; v.twT = 0; }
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
function chain(out, a, b, u, fn) { for (let i = 0; i < N; i++) { const l = LAG[i], k = fn(Math.max(0, Math.min(1, (u - l) / (1 - l)))), d = b[i] - a[i]; out[i] = a[i] + (i >= 2 && i <= 5 ? d - 360 * Math.round(d / 360) : d) * k; } }
// nội suy tư thế, tay đi đường ngắn nhất (cùng một tư thế tay có thể ghi bằng hai góc lệch 360°)
function lerpA(out, a, b, u) { for (let i = 0; i < N; i++) { const d = b[i] - a[i]; out[i] = a[i] + (i >= 2 && i <= 5 ? d - 360 * Math.round(d / 360) : d) * u; } return out; }
// góc vũ khí đi đường ngắn nhất (±180°) – khi thu đòn/đứng thủ không vung vòng dài trông như một đòn nữa
const wrapA = (d) => d - 360 * Math.round(d / 360);
// vung vũ khí: tay đi gần như đều tới khung chạm (nhanh nhất lúc chạm, không phanh gấp ngay trước đích rồi giật ở khung trúng)
const swE = (u) => u * (1.3 - 0.3 * u);
const outQ = (u) => 1 - (1 - u) * (1 - u), accW = (u) => Math.pow(u, 1.35), clamp01 = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
const TMPP = new Float32Array(N);
// chiều chém của đòn (để bản 3D xoay lưỡi đi trước): +1 góc vũ khí tăng (hất lên), −1 giảm (bổ xuống), 0 đâm thẳng
function cutSign(d) { return Math.abs(d) < 25 ? 0 : d > 0 ? 1 : -1; }
// tư thế lấy đà thật sự dùng: kéo tư thế đỉnh đà A về phía tư thế chạm B (hệ số k) sao cho nhát vung trong S giây và pha nạp trong ts giây
// không vượt tốc độ quay rate (°/s) – đòn vũ khí nặng có thời gian nên k = 1 (nạp hết tầm), đòn kiếm nhẹ 4–6 khung nạp ngắn
function windUp(out, A, B, o, S, ts, rate) { let k = 1; if (rate > 0) { const arc = Math.abs(B[11] - A[11]) || 1, k1 = Math.min(1, rate * S / 1.35 / arc), lim = rate * Math.max(ts, 1 / 60) / 1.5;
    let best = k1, bv = 1e9; for (let q = k1; q >= 0.3 - 1e-6; q -= 0.05) { const w = B[11] + (A[11] - B[11]) * q, d = Math.abs(w - o[11]) > 200 ? Math.abs(wrapA(w - o[11])) : Math.abs(w - o[11]), x = Math.max(0, d - lim); if (x < bv - 1e-3) { bv = x; best = q; } if (x <= 0) break; } k = Math.max(0.3, best); }
  for (let i = 0; i < N; i++) { const d = A[i] - B[i]; out[i] = B[i] + (i >= 2 && i <= 5 ? d - 360 * Math.round(d / 360) : d) * k; } out[11] = B[11] + (A[11] - B[11]) * k; return k; }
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
// dáng đi/chạy (đợt 13): bàn chân do bộ bước gait.js đặt theo toạ độ thế giới (không trượt); ở đây: tham số dáng, thân, đầu, tín hiệu cho tay
// đi thường (ngoài trận / vào sàn): người thẳng, gót chạm trước, tay vung; trong trận: bước thủ (chân dẫn bước trước, chân sau theo), chạy thủ khi nhanh, lùi nhanh kiểu lùi bước ngắn
const GH = new Float32Array(N);
function gait(f, v, out, dt, g, blk, vxO) {
  const vx = vxO != null ? vxO : f.vx, sc = f.sc || 1, spd = Math.abs(vx) / sc, fw = vx * f.face >= 0 ? 1 : -1, w = f.w, d = w.draw || {}, gun = w.kind === 'gun', heavy = w.g === 'heavy' || styleOf(f) === 'great';
  const sp = Math.min(1.15, spd / 340), r = Math.min(1, sp), s = styleOf(f);
  const pw = blk ? 0 : vxO != null ? 1 : v.relax || 0, light = !gun && (w.g === 'hand' || s === 'fist' || s === 'dagger'), wt = heavy ? Math.max(0.65, w.wt || 0) : Math.min(0.5, (w.wt || 0) * 0.6);
  // nhà của hai bàn chân & độ cao hông theo thế thủ (đi thường: theo tư thế thả lỏng)
  GH.set(g); solve(GH); const h0 = J[16], h1 = J[20], H0 = 80 - g[10] - Math.max(J[17], J[21]);
  if (f.stepT > 0) v.gDash = 0.12; else if (v.gDash > 0) v.gDash -= dt;
  const P = gaitParams(v, spd, fw, 1 - pw, wt, light, h0, h1, H0, heelUp(g[9]), v.gDash > 0 && !blk);
  v.gvw = vx; v.gOn = 1; v.gd = 1 - pw;
  const run = P.run;
  out.set(g);
  if (v.lg && v.loco) { out[6] = v.lg[0]; out[7] = v.lg[1]; out[8] = v.lg[2]; out[9] = v.lg[3]; out[10] = v.lg[4]; }
  const bob = v.gBob != null ? v.gBob : 0.5, ap = v.gAp || 0;
  if (blk) return;
  // thân: đi thường đổ ~3–5°, chạy 9–14° (vũ khí nặng đổ thêm), bước thủ giữ độ nghiêng thế thủ, lùi nhanh: ngực trùm trên mũi chân
  const lean = P.wW * (2.5 + 3 * r + (heavy ? 1.5 : 0)) + P.wR * (11 + 3 * r + (heavy ? 3 : 0)) + P.wS * (g[0] + 1) + P.wB * (g[0] + 3);
  out[0] = lean - (bob - 0.5) * (P.wR * 2.6 + P.wW * 1 + P.wS * 0.8);
  // đầu giữ thẳng (mắt nhìn ngang) – thủ thế: cằm thu như tư thế thủ
  out[1] = (P.wS + P.wB) * (g[1] - (out[0] - g[0]) * 0.6) + (P.wW + P.wR) * (-0.72 * out[0] + 1);
  // hông – vai vặn ngược chiều chân (đi thường, chạy)
  v.twT = -0.07 * ap * (P.wW + P.wR);
  gaitArms(f, v, out, g, r, run, fw, bob, ap, pw);
}
// ---------- tay khi di chuyển (đợt 13, tách khỏi gait) ----------
// trong trận: giữ nguyên thế thủ, chỉ nhún theo bước; chạy thật mới vung tay tự do. Ngoài trận / đi dò (pw): cầm/vác vũ khí như người thật
// (kiếm một tay buông thấp mũi chúc trước, đao cầm một tay hạ mũi, đại kiếm & búa vác vai, giáo/côn dựng đứng cạnh người), tay rảnh đung đưa ngược chân.
function gaitArms(f, v, out, g, r, run, fw, bob, ap, pw) {
  const w = f.w, d = w.draw || {}, gun = w.kind === 'gun', heavy = w.g === 'heavy' || styleOf(f) === 'great';
  // tay: đi bộ giữa trận giữ nguyên thế thủ (chỉ nhún theo bước) – chỉ khi chạy thật mới vung tay; lùi thì không bao giờ vung
  const a = 0.35 + 0.65 * r, sw = fw > 0 ? clamp01(run * 1.4) : 0, hb = (bob - 0.5) * (heavy ? 5 : 3) * (0.4 + 0.6 * r);
  for (let i = 2; i <= 5; i++) TMPG[i] = g[i] + hb * (i % 2 ? 1.4 : 1); TMPG[11] = g[11] + (gun ? 0 : hb * (heavy ? 1.6 : 1));
  if (!gun && (d.t === 'none' || d.t === 'gaunt' || d.t === 'claw' || d.t === 'katar' || d.t === 'tonfa')) { out[2] = 28 - ap * 38 * a; out[3] = out[2] + 92 + 14 * r; out[4] = 22 + ap * 38 * a; out[5] = out[4] + 92 + 14 * r; v.twT = -0.12 * ap * a; }
  else if (!gun && !heavy && w.g !== 'pole' && styleOf(f) !== 'katana') { out[4] = 10 + ap * 40 * a; out[5] = out[4] + 58 + 30 * r; out[2] = g[2] - ap * 8 * a; out[3] = g[3] - ap * 8 * a; out[11] = g[11] - ap * 6 * a; v.twT = -0.08 * ap * a; }
  else { out[2] = TMPG[2]; out[3] = TMPG[3]; out[4] = TMPG[4]; out[5] = TMPG[5]; out[11] = TMPG[11]; }
  for (let i = 2; i <= 5; i++) out[i] = TMPG[i] + (out[i] - TMPG[i]) * sw; out[11] = TMPG[11] + (out[11] - TMPG[11]) * sw;
  // đi dò: vai thả, vũ khí hạ mũi xuống, tay sau buông thõng (người thật đi chậm không gồng thế thủ)
  v.pwA = pw; if (pw > 0) { const C = carryPose(f); const q = ease(pw);
    if (C) { for (let i = 2; i <= 5; i++) out[i] += wrapA(C.p[i] - out[i]) * q; out[11] += wrapA(C.p[11] - out[11]) * q;
      // đung đưa tay khi đi: tay rảnh ±18°, tay cầm vũ khí buông thấp đưa ít (vũ khí theo cẳng tay), tay vác vai gần như không đưa
      const sF = C.sw * pw, sB = (C.free ? 18 : 6) * pw * (0.6 + 0.4 * r); out[2] -= ap * sF; out[3] -= ap * sF * 1.15; out[11] -= ap * sF * (C.hang ? 1.1 : 0.3); out[4] += ap * sB; out[5] += ap * sB * 1.25; }
    else { copyZan(ZANG, g); const q2 = pw * 0.75; for (let i = 2; i <= 5; i++) out[i] += (ZANG[i] - out[i]) * q2; out[11] += wrapA(ZANG[11] - out[11]) * q2; out[4] += ap * 10 * pw; out[5] += ap * 12 * pw; } }
}
const TMPG = new Float32Array(N), ZANG = new Float32Array(N);
const CPK = { p: null, sw: 0, free: true, hang: true };
function carryPose(f) { const w = f.w, d = w.draw || {}, s = styleOf(f), t = d.t; if (w.kind === 'gun' || s === 'fist' || t === 'none' || t === 'gaunt' || t === 'claw' || t === 'katar' || t === 'tonfa' || f.beast) return null;
  let k = 'one'; if (w.g === 'heavy') k = 'heavy'; else if (s === 'great') k = 'great'; else if (t === 'pole') k = 'pole'; else if (s === 'katana') k = 'katana'; else if (s === 'dagger') k = 'dagger';
  else if (d.shield) k = 'shield'; else if (d.twin) k = 'twin'; else if (t === 'whip' || t === 'chain' || s === 'nun') k = 'limp';
  CPK.p = CARRYP[k]; CPK.sw = k === 'heavy' || k === 'great' || k === 'pole' ? 2 : 9; CPK.free = k !== 'twin' && k !== 'shield'; CPK.hang = k !== 'heavy' && k !== 'great' && k !== 'pole'; return CPK; }
// đi / chạy thả lỏng (ngoài trận): tay rảnh vung ngược chân cùng bên (vai ±20° khi đi, ±35° khi chạy, khuỷu ~20° → ~85° khi chạy);
// tay cầm vũ khí một tay vung nửa biên độ; vũ khí hai tay / súng / khiên: tay giữ nguyên (không vung)
function relaxSwing(f, v, out, q) {
  const P = v.gp; if (!P || f.w.kind === 'gun') return; const cat = armCat(f); if (cat !== 'one' && cat !== 'fist') return;
  const ap = v.gAp || 0, R = P.wR, A = 20 + 16 * R, fl = 18 + 66 * R, b = 6 + 10 * R, k = q;
  const sw = (i, j, s, keepW) => { const up = b + s * ap * A, fo = up + fl + 10 * Math.max(0, s * ap) * (1 + R);
    if (keepW) { const d = s * ap * A * 0.4 * k; out[i] += d; out[j] += d; out[11] += d; } else { out[i] += (up - out[i]) * k; out[j] += (fo - out[j]) * k; } };
  sw(4, 5, 1, false); sw(2, 3, -1, cat === 'one'); }
// trúng đòn theo lực & hướng: nhẹ → giật đầu; vừa → bật vai/gập bụng; nặng → cả người bật ngửa, lùi chân loạng choạng
function hitPose(f, v, out, g) {
  const t = f.t, stun = Math.max(0.12, f.stun || 0.3);
  if (v.hk === 'gb') { // phá thủ
    if (t < 0.16) lerpA(out, g, POSE.guardBreak, easeOut(t / 0.16));
    else { lerpA(out, POSE.guardBreak, POSE.dazed, ease((t - 0.16) / 0.32)); const q = clamp01((t - 0.3) / 0.3), s1 = Math.sin(t * 6.5);
      out[0] += s1 * 4 * q; out[1] += Math.sin(t * 6.5 + 1.2) * 7 * q; const dk = (Math.sin(t * 9) + 1) * 2.5 * q; out[6] += dk; out[7] -= dk * 1.2; out[8] += dk * 0.8; out[9] -= dk; out[11] += s1 * 6 * q; }
    const r = clamp01((stun - t) / 0.24); if (r < 1) lerpA(out, g, out, ease(r)); return 50; }
  if (v.hk === 'clash') { // va kiếm: hai lưỡi dội vào nhau – tay vũ khí bật ngược lên sau, thân ngửa, chân sau lùi chống; lưỡi còn rung, rồi về thế
    const u = clamp01(t / stun), e = u < 0.18 ? easeOut(u / 0.18) : 1 - ease((u - 0.18) / 0.82), vib = Math.sin(t * 72) * 7 * Math.exp(-t * 9);
    out.set(g); out[2] += 34 * e; out[3] += 44 * e; out[11] += 40 * e + vib; out[0] -= 12 * e; out[1] -= 9 * e; out[4] -= 18 * e; out[5] -= 10 * e;
    out[8] -= 12 * e; out[9] -= 8 * e; out[6] -= 4 * e; out[10] += 3 * e; return 80; }
  if (v.hk === 'par') { // bị gạt: tay vũ khí bật ngược, người lùi, rồi thủ lại
    lerpA(TMPP, g, POSE.guardBreak, 0.7);
    if (t < 0.1) lerpA(out, g, TMPP, easeOut(t / 0.1)); else lerpA(out, TMPP, g, ease((t - 0.1) / Math.max(0.1, stun - 0.1)) * 0.9);
    return 60; }
  { const rk = rxHit(f, v, out, g); if (rk) return rk; } // react hook
  const s = v.hS || 0, back = v.hB !== false, lvl = v.hL || 'mid';
  // đường bao lực: bật NGAY ở khung chạm (đồng hồ hình ảnh v.hcl chạy cả trong lúc khựng hình – f.t đứng yên), giữ theo độ choáng, nhả dần theo thời gian trận
  const ea = easeOut(clamp01((v.hcl || 0) / 0.028)), hold = 0.03 + s * stun * 0.3, r0 = clamp01(1 - (t - hold) / Math.max(0.14, stun * (0.55 + 0.3 * s))), e = ea * r0 * r0 * (3 - 2 * r0);
  if (s < 0.4) { // nhẹ: giật đầu, vai bật, tay lệch khỏi thế thủ – hướng theo độ cao điểm trúng
    out.set(g); const k = (0.8 + 1.4 * s) * e;
    if (!back) { out[0] += 14 * k; out[1] -= 18 * k; out[2] -= 16 * k; out[4] -= 20 * k; out[10] += 2 * k; }
    else if (lvl === 'low') { out[6] -= 16 * k; out[7] -= 10 * k; out[10] += 6 * k; out[0] += 9 * k; out[1] -= 8 * k; out[2] += 12 * k; out[3] += 8 * k; out[4] -= 16 * k; out[5] -= 26 * k; }
    else if (v.hitV) { out[0] += 16 * k; out[1] -= 10 * k; out[2] -= 14 * k; out[3] -= 40 * k; out[4] -= 6 * k; out[5] -= 50 * k; out[10] += 4 * k; }
    else { out[1] += 22 * k; out[0] -= 12 * k; out[2] -= 8 * k; out[3] += 12 * k; out[4] -= 16 * k; out[5] -= 12 * k; out[11] += 10 * k; out[6] -= 4 * k; out[7] -= 2 * k; out[8] -= 4 * k; out[10] += 2 * k; }
    return 90; }
  const H = !back ? POSE.hitBack : lvl === 'low' ? POSE.hitLow : s >= 0.72 ? POSE.stagger : v.hitV ? POSE.hitGut : POSE.hit;
  lerpA(out, g, H, e * (0.78 + 0.22 * s));
  // tay vẫn nắm chặt vũ khí: góc vũ khí đi theo cẳng tay (không văng lưỡi ra ngang)
  out[11] = out[3] + (g[11] - g[3]) + 12 * e;
  // gối khuỵu đỡ lực theo lực đòn, hông hạ
  out[10] += 4 * s * e; out[6] += 6 * s * e; out[7] -= 4 * s * e;
  // lùi chân: chân sau lùi chống, chân trước kéo lê theo – chỉ khi đứng đất và đòn đủ nặng
  if (back && f.ground && s >= 0.55) {
    // bước 1: chân sau lùi đón lực (nhấc gót, đặt xuống); bước 2: chân trước kéo về theo – thế đứng hẹp lại, trọng tâm dồn về sau rồi lấy lại
    const p1 = ease(clamp01((t - 0.02) / 0.13)), p2 = ease(clamp01((t - 0.12) / 0.16)), b1 = Math.sin(Math.PI * p1), b2 = Math.sin(Math.PI * p2), q = 0.6 + 0.5 * s;
    out[8] -= (8 * p1 * e + 4 * b1) * q; out[9] -= (8 * p1 * e + 12 * b1) * q; out[6] -= (10 * p2 * e - 10 * b2) * q; out[7] -= (8 * p2 * e + 12 * b2) * q; }
  return v.hcl < 0.07 ? 90 : 46;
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
  // chiều chém ở khung chạm (bản 3D xoay lưỡi theo): góc vũ khí khoá trước → khoá chạm
  { const g = guardPose(f); let i = 0; while (i < K.length - 1 && kT(v, m, K[i].u) < m.a0 - 1e-4) i++; const kb = K[i], ka = i ? K[i - 1] : null; v.cutS = ka ? cutSign(kW(kb, kb.g ? g : kb.p, g) - kW(ka, ka.g ? g : ka.p, g)) : 0; }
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
// đao/đại kiếm/cán dài khi đá: giữ thế chūdan/pflug thu gọn trước bụng (mũi chĩa đối thủ), không dựng lưỡi trước mặt
const CARRY = { katana: POSE.guardKatana, great: POSE.guardGreat, pole: POSE.guardPole,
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
  lerpA(out, POSE.down, BALL, easeOut(clamp01(u / 0.25))); out[12] = 0;
  if (u > 0.62) { TMPP.set(g); for (let i = 6; i < 10; i++) TMPP[i] = CRL[i]; TMPP[0] = g[0] + 14; TMPP[10] = 0; TMPP[10] -= solve(TMPP); TMPP[11] = g[11]; lerpA(out, out, TMPP, ease((u - 0.62) / 0.38)); }
  out[11] = wrapA(out[11] - g[11]) + g[11];
  out[12] = back ? -90 - 270 * ease(clamp01(u / 0.85)) : -90 + 90 * ease(clamp01(u / 0.7));
  v.pivY = -20 - 26 * Math.sin(Math.PI * Math.min(1, u * 1.1)); v.pivK = ease(clamp01((u - 0.7) / 0.3)); v.plant = null;
  return 45; }
// bật dậy nhanh: co gối, lăn nghiêng lên một gối, tay chống đất → bật đứng vào thế thủ
const QRK = Float32Array.from([30, 4, 60, 40, 40, 30, 96, -10, 30, -86, 0, 110, 0]);
function quickRise(f, v, out) {
  const u = clamp01((f.t - 0.12) / 0.23), g = guardPose(f);
  if (!QRK.ok) { QRK.ok = 1; QRK[10] -= solve(QRK); }
  if (u < 0.45) { lerpA(out, BALL, QRK, ease(u / 0.45)); out[12] = -90 + 90 * easeOut(u / 0.45); }
  else { lerpA(out, QRK, g, ease((u - 0.45) / 0.55)); out[12] = 0; }
  out[11] = g[11] + wrapA(out[11] - g[11]); { const W = riseW(f); if (W != null) { const e = u < 0.45 ? 1 : 1 - ease((u - 0.45) / 0.55); let d = wrapA(W - g[11]); if (W === 12 && d > 60) d -= 360; out[11] = g[11] + d * e; } }
  if (u < 0.45) { v.pivY = -22 - 10 * u / 0.45; v.pivK = ease(clamp01(u / 0.45)); }
  return 45; }
// góc vũ khí (toạ độ thế giới – lúc xoay quanh hông khớp đã xoay sẵn, vũ khí thì không) khi đang dậy: không bao giờ chĩa mũi lên trời;
// vũ khí nặng/cán dài chống xuống đất làm điểm tựa, kiếm/dao để thấp mũi hướng về đối thủ
function riseW(f) { const s = styleOf(f), w = f.w; return w.kind === 'gun' ? 96 : w.g === 'heavy' || s === 'great' || (w.draw || {}).t === 'pole' ? 12 : w.g === 'hand' ? null : 70; }
const KIP1 = Float32Array.from([34, 14, 150, 160, 140, 150, 150, -40, 140, -36, 0, 120, 0]), KNEEL = Float32Array.from([26, 6, 40, 100, 30, 80, 96, -10, 30, -86, 0, 90, 0]);
// đứng dậy thường: từ nằm ngửa co gối, lật nghiêng ngồi dậy (thân cuộn, tay chống) → lên một gối → đẩy chân trụ đứng vào thế thủ (trọng tâm đổ tới rồi mới thẳng người)
// biến thể theo vũ khí: võ tay – bật lưng (kip-up); vũ khí nặng / cán dài – chống vũ khí xuống đất đẩy người lên
function getUp(f, v, out) {
  const u = clamp01(f.t / 0.35), g = guardPose(f), s = styleOf(f), W = riseW(f), plant = W === 12;
  if (!QRK.ok) { QRK.ok = 1; QRK[10] -= solve(QRK); }
  if (!KNEEL.ok) { KNEEL.ok = 1; KNEEL[10] -= solve(KNEEL); }
  if ((f.w.g === 'hand' || s === 'fist') && f.w.kind !== 'gun') { // bật lưng: cuộn gối sát ngực, lăn ngược lên vai, đạp bật người lên thành thế ngồi rồi đứng
    if (u < 0.38) { const e = ease(u / 0.38); lerpA(out, POSE.down, KIP1, e); out[12] = -90 - 28 * e; v.pivY = -12 - 4 * e; v.pivK = 0; }
    else if (u < 0.72) { const e = easeOut((u - 0.38) / 0.34); lerpA(out, KIP1, QRK, e); out[12] = -118 + 118 * e; v.pivY = -16 - 18 * Math.sin(Math.PI * e); v.pivK = ease(e); }
    else { const e = ease((u - 0.72) / 0.28); lerpA(out, QRK, g, e); out[12] = 0; out[0] += 8 * Math.sin(Math.PI * e); }
    return 70; }
  const K = plant ? KNEEL : QRK;
  if (u < 0.34) { const e = ease(u / 0.34); lerpA(out, POSE.down, BALL, e); out[12] = -90 + 48 * e; v.pivY = -12 - 10 * e; v.pivK = 0; if (W != null) out[11] = 84 + (W - 84) * e; }
  else if (u < 0.66) { const e = ease((u - 0.34) / 0.32); lerpA(out, BALL, K, e); out[12] = -42 + 42 * e; v.pivY = -22; v.pivK = e; if (W != null) out[11] = W;
    if (plant) { out[2] = 40 - 10 * e; out[3] = 40 + 30 * e; out[4] = 44 - 10 * e; out[5] = 50 + 26 * e; out[0] += 6 * e; } }
  else { const e = ease((u - 0.66) / 0.34); lerpA(out, K, g, e); out[12] = 0; out[0] += 10 * Math.sin(Math.PI * e); out[1] -= 6 * Math.sin(Math.PI * e); if (W != null) { let d = wrapA(g[11] - W); if (plant && d < -60) d += 360; out[11] = W + d * e; } return 55; }
  if (W == null) out[11] = g[11] + wrapA(out[11] - g[11]);
  return 55; }
// cầm hai tay: tay sau nắm đúng điểm cán theo độ dài chuôi thật (wpn.js gripOf) – góc tay sau trong đích khớp với tay vẽ (không giật khi IK lúc vẽ bật/tắt)
function twoHanded(f) { const w = f.w, d = w.draw || {}; if (w.kind === 'gun' || d.twin || d.shield || f.beast) return false; const s = styleOf(f); return w.g === 'heavy' || d.t === 'pole' || d.t === 'bat' || s === 'katana' || s === 'great'; }
// khuỷu gập đúng chiều giải phẫu (cẳng tay xoay về trước so với cánh tay) – chọn nghiệm IK liên tục, không lật khuỷu giữa đường vung
function bendOk(sx, sy, dx, dy, u) { const ex = sx + Math.sin(u * R) * 30, ey = sy + Math.cos(u * R) * 30, d = Math.atan2(sx + dx - ex, sy + dy - ey) / R - u; return d - 360 * Math.round(d / 360) >= 0; }
// điểm tay sau dọc cán (tính từ tâm nắm tay trước g theo hướng u): vị trí chuẩn off2, nếu vai sau không với tới thì trượt dọc cán trong [lo, hi] tới chỗ với được gần nhất
// → hai tay luôn nằm trên cán (không rời cán khi vung/chạy), khoảng cách hai tay cố định khi với tới được (vũ khí cứng)
function twoOff(f, gx, gy, ux, uy, sx, sy) { const G = gripOf(f.w) || {}, d = f.w.draw || {}, off = G.off2 != null && G.off2 !== 0 ? G.off2 : d.t === 'pole' ? -16 : -10, lo = G.lo != null && G.lo !== 0 ? G.lo : off, hi = G.hi != null && G.hi !== 0 ? G.hi : off;
  const px = gx - sx, py = gy - sy, b = px * ux + py * uy, c = px * px + py * py - 55.8 * 55.8, disc = b * b - c; if (disc < 0) return null;
  const r = Math.sqrt(disc), a = Math.max(lo, -b - r), z = Math.min(hi, -b + r); if (a > z) return null; return Math.max(a, Math.min(z, off)); }
// rìu/chuỳ cán ngắn vác vai: một tay giữ đuôi cán, tay kia tự do (người thật không ôm hai tay khi vác) – chỉ nắm thêm tay khi ra đòn/đỡ
function oneCarry(f) { const w = f.w; return w.g === 'heavy' && (w.draw || {}).t === 'pole' && ((gripOf(w) || {}).back || 99) < 12; }
function gripWant(f, v) { const st = f.st; if (!twoHanded(f) || st === 'hit' || st === 'down' || st === 'dodge' || st === 'getup' || ((st === 'cast' || st === 'chan') && !castGrip(v)) || (v.wS || 0) > 0.02 || (st === 'atk' && f.mv && f.mv.pose === 'kick' && !f.mv.leg)) return false;
  if ((v.pwA || 0) > 0.35 && (st === 'run' || st === 'idle') && carryPose(f)) return false; // đi đường: thả tay sau khỏi cán
  return !(oneCarry(f) && (st === 'idle' || st === 'run') && !f.crouch && !(f.stepT > 0)); }
function twoGrip(f, v, out) {
  const st = f.st; solve(out); const a = out[11] * R, sx = J[24], sy = J[25], off = twoOff(f, J[8], J[9], Math.sin(a), Math.cos(a), sx, sy); if (off == null) return;
  const gx = J[8] + Math.sin(a) * off, gy = J[9] + Math.cos(a) * off;
  let dx = gx - sx, dy = gy - sy; const dd = Math.hypot(dx, dy) || 1, dc = Math.min(56.5, Math.max(8, dd)); dx *= dc / dd; dy *= dc / dd;
  const base = Math.atan2(dx, dy) / R, al = Math.acos(Math.max(-1, Math.min(1, (900 + dc * dc - 729) / (60 * dc)))) / R;
  const sc = (u) => (bendOk(sx, sy, dx, dy, u) ? 0 : 50) + (v.tgU != null && v.tgS === st ? Math.abs(wrapA(u - v.tgU)) : 0);
  const u = sc(base + al) <= sc(base - al) ? base + al : base - al; v.tgU = u; v.tgS = st; const ex = sx + Math.sin(u * R) * 30, ey = sy + Math.cos(u * R) * 30;
  const U = u - 360 * Math.round((u - out[4]) / 360), fo = Math.atan2(sx + dx - ex, sy + dy - ey) / R;
  out[4] = U; out[5] = fo - 360 * Math.round((fo - U) / 360); }
// ---------- vào sàn đầu hiệp: đi bộ vào vị trí, dừng, trình vũ khí (chào kiếm / ôm quyền / chống búa / dựng gậy) rồi vào thế thủ ----------
// main.js đặt f.intro = số giây còn lại của pha mở màn (0 khi trận bắt đầu); lõi trận đấu đứng yên nên chỉ hình vẽ đi (v.lunge lùi về sau rồi về 0)
const INTRO_W = 80, INTRO_P = 0.85, INTRO_G = 0.3, PRESP = new Float32Array(N), ZANI = new Float32Array(N);
function introPose(f, v, out, dt) {
  const T = f.intro, g = guardPose(f); copyZan(ZANI, g);
  const D = Math.min(110, Math.max(0, T - INTRO_P) * INTRO_W); v.lungeT = -D; v.lungeI = 1;
  if (D > 0.5 && D < 110) { gait(f, v, out, dt, ZANI, false, INTRO_W * f.face); v.walkI = 1; return 30; }
  v.walkI = 0;
  const s = styleOf(f), heavy = f.w.g === 'heavy' || s === 'great', fist = f.w.g === 'hand' || s === 'fist';
  winPose(f, PRESP, fist ? 0.62 : heavy ? 1 : 0.34);
  if (T > INTRO_P) { out.set(ZANI); return 20; }
  if (T > INTRO_G) { const u = ease(clamp01((INTRO_P - T) / ((INTRO_P - INTRO_G) * 0.62))); lerpA(out, ZANI, PRESP, u); out[11] = ZANI[11] + (PRESP[11] - ZANI[11]) * u;
    // giữ thế trình: thở sâu một nhịp
    const br = Math.sin(Math.PI * clamp01((INTRO_P - T) / (INTRO_P - INTRO_G))); out[1] -= 2 * br; out[0] -= 1.5 * br; return 26; }
  const u = easeOut(clamp01((INTRO_G - T) / INTRO_G)); lerpA(out, PRESP, g, u); let dr = wrapA(g[11] - PRESP[11]); if (heavy && dr < -120) dr += 360; out[11] = PRESP[11] + dr * u;
  // vào thế: hạ trọng tâm dứt khoát
  const d = Math.sin(Math.PI * u) * 6; out[6] += d; out[7] -= d * 1.2; out[8] += d * 0.8; out[9] -= d; out[0] += d * 0.5;
  return 46;
}
// ---------- nhảy: nén – đạp đất – bay – với chân – tiếp đất ----------
// Lõi trận đấu bật người lên ngay khung bấm; hình vẽ dựng lại pha giậm như người thật: 1) nén gối, hạ hông, tay vung ra sau (~3 khung),
// 2) duỗi hông-gối-cổ chân: bàn chân VẪN bám điểm giậm cho tới khi chân duỗi hết, thân đuổi kịp vị trí thật, 3) rời đất: gối trước co, chân sau duỗi;
// đỉnh: co gối vừa phải; rơi: duỗi chân xuống đón đất, càng gần đất càng thẳng chân. Toạ độ: gốc vẽ (y=0) ở độ cao h của lõi, mặt đất ở y = +h.
const JLD = new Float32Array(N);
// lộn người trên không chỉ khi thật sự nhảy qua đầu đối thủ đang đứng sát phía trước, và chỉ với vũ khí nhẹ (búa/đại kiếm/cán dài/súng: nhảy thẳng, không lộn)
function flipOk(f) { const s = styleOf(f), w = f.w; if (w.kind === 'gun' || w.g === 'heavy' || w.g === 'pole' || s === 'great' || s === 'shield') return false;
  for (const g of REG.values()) if (g !== f && g.team !== f.team && !g.dead && g.ground && (g.x - f.x) * f.face > 0 && Math.abs(g.x - f.x) < 200) return true; return false; }
// nhảy kép = lộn nhào thật (đợt 30): ôm gối gọn → xoay trọn 360° quanh trọng tâm (nhanh nhất khi co người, chậm lại khi mở người) → duỗi chân đón đất.
// Lộn trước mặc định; đang lùi (vận tốc ngược hướng nhìn) thì lộn ngửa ra sau. Thời lượng theo thời gian rơi còn lại để mở người xong trước khi chạm đất.
const FLIPT = Float32Array.from([34, 18, 72, 34, 58, 26, 128, -4, 112, -16, 0, 100, 0]); // ôm gối: đùi sát ngực, tay ôm cẳng chân, đầu cúi
function flipStart(f, v) { if (f.beast || f.fly) return; const g = 2760, h = Math.max(0, (v.gy != null ? v.gy : 0) - f.y), vy = f.vy || 0, tl = (-vy + Math.sqrt(vy * vy + 2 * g * h)) / g;
  v.sm = (f.vx || 0) * f.face < -60 ? -1 : 1; v.smT = 0; v.smD = Math.max(0.34, Math.min(0.56, tl * 0.74)) * (f.w.g === 'heavy' ? 1.08 : 1); v.smL = 0; }
// đường xoay: mở người lúc bật (chậm) → co gối (nhanh nhất, bảo toàn mô-men) → mở người (chậm lại)
const flipAng = (u) => { const x = clamp01((u - 0.04) / 0.86); return 360 * x * x * x * (x * (x * 6 - 15) + 10); };
function flipEnd(v, ground) { v.sm = 0; const p = v.p; if (p) { p[12] = ground ? 0 : wrapA(p[12]); if (v.pv) v.pv[12] = 0; } }
function airPose(f, v, out, dt) {
  const g = guardPose(f), sc = f.sc || 1, s = styleOf(f), heavy = f.w.g === 'heavy' || s === 'great', h = v.gy != null ? Math.max(0, (v.gy - f.y) / sc) : 99;
  const apex = 1 - Math.min(1, Math.abs(f.vy) / 420);
  if (f.vy > 250) lerpA(out, POSE.air, POSE.fall, Math.min(1, (f.vy - 250) / 450)); else lerpA(out, POSE.air, POSE.tuck, apex * 0.7);
  out[11] += wrapA(g[11] - POSE.guard[11]); // giữ cách cầm của thế thủ (dao cầm ngược, búa vác vai…)
  // tay vũ khí không vung tự do: giữ gần thế thủ (người thật không buông thế khi nhảy giữa trận)
  const ga = f.w.kind === 'gun' ? 0.75 : 0.5; for (let i = 2; i <= 5; i++) out[i] += (g[i] + 360 * Math.round((out[i] - g[i]) / 360) - out[i]) * ga; out[11] += wrapA(g[11] - out[11]) * ga * 0.8;
  let k = 18;
  // rơi gần đất: duỗi hai chân xuống đón, gối hơi chùng sẵn để hấp lực; thân hơi đổ tới
  if (f.vy > 120 && h < 70) { const q = ease(clamp01((70 - h) / 60)); out[6] += (16 - out[6]) * q; out[7] += (-4 - out[7]) * q; out[8] += (-18 - out[8]) * q; out[9] += (-30 - out[9]) * q; out[0] += (10 - out[0]) * q * 0.6; k = 30; }
  // nhảy kép: cuộn gối gọn lấy đà lần hai rồi mở người
  if (v.sm) { const u = clamp01(v.smT / v.smD), tk = u < 0.2 ? easeOut(u / 0.2) : u < 0.64 ? 1 : 1 - ease((u - 0.64) / 0.32), w = out[11];
    lerpA(out, out, FLIPT, tk); out[11] = w + wrapA(FLIPT[11] - w) * tk * 0.35; out[12] = v.p[12]; return 60; }
  if (v.djT != null && v.djT < 0.34) { const u = v.djT / 0.34, e = Math.sin(Math.PI * Math.min(1, u * 1.15)); lerpA(out, out, POSE.tuck, e * 0.9); out[0] += 10 * e; out[1] += 6 * e; k = 40; }
  // nhảy vượt qua đầu (đà chạy mạnh): ôm gối lộn một vòng trên không, mở người trước khi chạm đất
  if (v.jo) { v.joP = Math.max(v.joP, clamp01((f.vy + v.joV) / (2 * v.joV))); const u = clamp01((v.joP - 0.06) / 0.74), tk = Math.sin(Math.PI * Math.min(1, u * 1.05));
    lerpA(out, out, POSE.jumpOver, tk); out[12] = 360 * ease(u) * v.jo * f.face; k = 40; }
  const jT = v.jT; if (jT == null || f.beast || v.jo) return k;
  const L = heavy ? 0.075 : 0.055, C = heavy ? 0.1 : 0.085; if (jT >= L + C + 0.06) return k;
  // pha giậm: thân nén xuống rồi duỗi; bàn chân ghim ở điểm giậm (theo toạ độ thế giới) tới khi chân duỗi hết
  solve(g); const gf = Math.max(J[17], J[21]), hs = gf - J[1], fxF = J[16], fxB = J[20];
  const dL = (heavy ? 15 : 11) * (f.w.wt > 0.6 ? 1.15 : 1), A0 = hs - dL, A1 = 80 + h;
  const A = jT < L ? hs - dL * easeOut(jT / L) : A0 + (A1 - A0) * ease(clamp01((jT - L) / C));
  const lk = jT < L ? easeOut(jT / L) : 1 - ease(clamp01((jT - L) / (C * 0.8))); // độ nén của thân trên
  const ex = jT < L ? 0 : clamp01((jT - L) / C); // độ duỗi (tay vung lên, thân thẳng)
  // thân trên: nén – đổ tới, cúi đầu, tay vung ra sau; duỗi – thẳng người, tay vung lên theo đà
  JLD.set(out); for (let i = 0; i < 6; i++) JLD[i] = g[i] + 360 * Math.round((out[i] - g[i]) / 360);
  JLD[0] = g[0] + 16; JLD[1] = g[1] + 8; JLD[2] = g[2] - 18; JLD[3] = g[3] - 22; JLD[4] = g[4] - 30; JLD[5] = g[5] - 30; JLD[11] = g[11] - 14;
  for (let i = 0; i < 6; i++) out[i] += (JLD[i] - out[i]) * lk; out[11] += wrapA(JLD[11] - out[11]) * lk;
  if (ex > 0 && ex < 1) { const sw = Math.sin(Math.PI * ex); out[0] -= 6 * sw; out[2] += 14 * sw; out[4] += 18 * sw; }
  // chân: IK tới điểm giậm (đất ở dưới hông A đơn vị), quá tầm với thì thả dần về dáng bay
  const dx = v.gx != null ? (f.x - v.gx) * f.face / sc : 0; out[10] = 80 + h - A;
  for (let q = 0; q < 2; q++) { const i = q ? 8 : 6, hx = q ? -3 : 3, fx = (q ? fxB : fxF) - dx, d = Math.hypot(fx - hx, A);
    const w = clamp01((d - 74) / 10); const a0 = out[i], a1 = out[i + 1]; legIK(out, i, fx - hx, A);
    out[i] += (a0 - out[i]) * w; out[i + 1] += (a1 - out[i + 1]) * w; }
  return 120;
}
// =====================================================================================================================
// ---------- TUNG CHIÊU (đợt 12): thế tay thật theo từng chiêu – gom lực (tay về thế, cất vũ khí) → giữ dồn khí → bung chiêu đúng lúc chiêu bắn ra → theo đà, rút lại vũ khí ----------
// Khung giờ tham khảo game đối kháng: bung 4–6 khung (0,05–0,1 s), tay về thế ~0,1–0,16 s, theo đà thu về ~0,25 s; tổng gồng 0,25–0,6 s (tối thượng ≤ 0,9 s, data.js/gen.js)
const CSB = new Float32Array(N), CSS = new Float32Array(N);
// vị trí bàn tay trước khi tra/rút vũ khí (so với hông, y lên) và góc vũ khí lúc cất (so với trục thân, độ)
function stowKind(f) { const d = f.w.draw || {}, t = d.t; return t === 'blade' || t === 'saw' || t === 'cleaver' || t === 'saber' ? 'blade' : 'shaft'; }
function stowHand(f, m) { return m === 'hip' ? [10, 2] : stowKind(f) === 'blade' ? [-6, 60] : [-10, 46]; }
// tay trước cầm vũ khí hạ thấp trong lúc tay sau tung chiêu một tay: [x, y (so với hông, y lên), góc vũ khí]; null = vác vai như thế thủ
function restArm(f) { const w = f.w, d = w.draw || {}, s = styleOf(f), t = d.t;
  if (w.kind === 'gun') return t === 'bow' || t === 'xbow' ? [16, 18, 176] : rifle(d) || d.barrels || d.tank || d.tube ? [14, 14, 54] : [16, 12, 28];
  if (w.g === 'heavy' || s === 'great' || t === 'bat' || t === 'pan') return [12, 34, 200]; // vác lên vai bằng tay trước: đầu búa / lưỡi đại kiếm tựa sau vai
  if (t === 'pole') return [22, 28, 174];
  if (s === 'katana') return [12, 10, -46];
  if (t === 'whip') return [14, 10, 14]; if (t === 'fan') return [14, 12, 24];
  return [16, 10, 38]; }
// chiêu bằng vũ khí: khung lấy từ bộ đòn của vũ khí; tay không / súng: chém bằng sống bàn tay theo khung kiếm một tay
const WKC = new Map();
function wpnKeys(f, cs) { const s = styleOf(f) || 'one', key = cs.mv + s + (f.w.kind === 'gun' ? 'g' : f.w.g === 'hand' ? 'h' : ''); let r = WKC.get(key); if (r) return r;
  const S3 = STYLE[s], bare = f.w.g === 'hand' || f.w.kind === 'gun' || (f.w.draw || {}).t === 'none' || !f.w.draw;
  const pr = CAST_WK[cs.mv] || (S3 && S3[cs.mv]) || POSE[cs.mv] || POSE.slashDown, w0 = Float32Array.from(pr[0]), w1 = Float32Array.from(pr[1]);
  if (cs.crouch) { w0[0] = 26; w0[1] = -8; w0[10] = 22; w0[6] = 56; w0[7] = -20; w0[8] = -40; w0[9] = -70; w1[6] = 60; w1[7] = -6; w1[8] = -50; w1[9] = -60; }
  const sh = bare ? [['knife', null, 1], ['fist', null, 1]] : [null, null];
  r = { W: { p: w0, sh, tw: -0.8, L: -5 }, R: { p: w1, sh, tw: 0.9, L: 12 }, bare }; WKC.set(key, r); return r; }
// hai bàn tay áp nhau ở thế khoá (ấn, cầm cổ tay, ôm cầu): độ lệch tay sau so với tay trước (toạ độ cục bộ, y xuống) – IK lại tay sau lúc vẽ để hai tay chạm đúng
function keyJoin(k) { if (k._jo !== undefined) return k._jo; if (!k.p) return (k._jo = null); solve(k.p); const dx = J[12] - J[8], dy = J[13] - J[9];
  k._jo = k.join ? [k.join[0], -k.join[1]] : Math.hypot(dx, dy) < 14 ? [dx, dy] : null; return k._jo; }
// (đợt 14) thế một tay bằng tay sau: tay sau là tay tung chiêu – KHÔNG kéo nó về ôm cán (trước đây đại kiếm/đao/giáo giữ tay sau trên chuôi nên tay tung chiêu không giơ lên được)
function castGrip(v) { const cs = v.ccs; return !!cs && (cs.need === 'keep' || (cs.need === 'wpn' && !(v.cK && v.cK.bare))) && !v.cStow; }
function castSetup(f, v, id, cs) {
  v.cid = id; v.ccs = cs; v.cSide = castSide(f.w, cs); v.cK = cs.W ? castKeys(id, v.cSide) : wpnKeys(f, cs); v.cStow = f.beast ? null : castStow(f.w, cs);
  (v.cOrg || (v.cOrg = new Float32Array(N))).set(v.p); v.cOrg[12] = 0; v.crT = 0; v.cRel = 0; v.cSeal = 0;
  v.wHold = !v.cStow && f.w.kind !== 'gun' && f.w.g !== 'hand' && !((f.w.draw || {}).t === 'none'); }
function castPoseT(f, v, out, dt) {
  const st = f.st, sk = SKILL[f.skillId], id = castStyleId(sk), cs = CS[id] || CS.palm1, T = Math.max(0.04, f.castT || 0.3), t = f.t;
  if ((st === 'cast' && (v.cst !== 'cast' || t < (v.clt || 0) - 1e-6 || v.cid !== id)) || !v.cK || v.cid !== id) castSetup(f, v, id, cs);
  v.cst = st; v.clt = t; v.crT = 0;
  const K = v.cK, W = K.W, Rk = K.R, ph = castPhases(cs, T), g = ph[0], tR = ph[1], r0 = T - tR, one = cs.need === 'one' && v.cSide === 'B';
  const nz = Math.sin(performance.now() / 1000 * 47 + v.seed), nz2 = Math.sin(performance.now() / 1000 * 31 + v.seed * 2.3);
  let tw = 0, L = 0, kk = 60, sh = null, jo = null, jn = 0, rel = 0;
  if (st === 'cast') {
    if (t < g) { const u = t / g; chain(out, v.cOrg, W.p, u, ease);
      if (v.cStow) { // tay trước mang vũ khí về chỗ cất (hông / sau vai) rồi mới vào thế
        const sp = stowHand(f, v.cStow); CSS.set(out); armTo(CSS, 0, sp[0], sp[1]);
        if (u < 0.5) { const e = ease(u / 0.5); for (let i = 2; i <= 3; i++) { const d = CSS[i] - v.cOrg[i]; out[i] = v.cOrg[i] + (d - 360 * Math.round(d / 360)) * e; } }
        else { const e = ease((u - 0.5) / 0.5); for (let i = 2; i <= 3; i++) { const d = W.p[i] - CSS[i]; out[i] = CSS[i] + (d - 360 * Math.round(d / 360)) * e; } }
        if (u >= 0.42) v.wSt = 1; }
      tw = W.tw * ease(u); L = W.L * ease(u); kk = 70; sh = u > 0.55 ? W.sh : null; jo = keyJoin(W); jn = jo ? ease(clamp01((u - 0.45) / 0.4)) : 0; v.castPh = 0; v.castK = 0; }
    else if (t < r0) { const q = clamp01((t - g) / Math.max(0.02, r0 - g)), qe = ease(q), a = (0.35 + 1.15 * q) * (cs.hold || 1), br = Math.sin((t - g) * 10 + v.seed) * (1 - 0.6 * q);
      const pre = r0 - g > 0.12 ? ease(clamp01((t - (r0 - 0.08)) / 0.08)) : 0; // nhịp cuối trước khi bung: cuộn người thêm một chút (lấy đà)
      out.set(W.p); out[10] += 5 * qe; out[6] += 4 * qe; out[7] -= 4.8 * qe; out[8] += 3.2 * qe; out[9] -= 4 * qe; // dồn khí: trọng tâm chìm dần, gối khuỵu thêm
      out[0] += br * 1.1 - 2.5 * pre; out[1] -= br * 1.4 + 2 * qe; // thở sâu theo nhịp rồi nín lại khi gần bung
      out[2] += nz * 1.1 * a; out[3] += nz * 1.6 * a; out[4] -= nz2 * 1 * a; out[5] -= nz2 * 1.4 * a; out[0] += nz * 0.4 * a; out[1] += nz2 * 0.5 * a; // tay run vì dồn lực (tăng dần)
      if (cs.need === 'keep' && cs.hold > 1) { out[10] += nz2 * 0.7 * a; out[6] += nz * 0.8 * a; } // bộc phát khí: run cả người
      if (cs.seals) { const sq = Math.floor((t - g) / 0.09) % 3; out[3] += sq === 1 ? 14 : sq === 2 ? -10 : 0; out[5] += sq === 1 ? 14 : sq === 2 ? -10 : 0; v.cSeal = sq; }
      tw = W.tw * (1 + 0.25 * pre); L = W.L - 2 * pre; kk = 46; sh = W.sh; jo = keyJoin(W); jn = jo ? 1 : 0; v.castPh = 1; v.castK = q; }
    else { const e = clamp01((t - r0) / Math.max(0.01, tR)); chain(out, W.p, Rk.p, e, easeOut); const ov = 0.12 * Math.sin(Math.PI * Math.min(1, e * 1.25));
      for (let i = 0; i < 12; i++) out[i] += (Rk.p[i] - W.p[i]) * ov;
      tw = W.tw + (Rk.tw - W.tw) * easeOut(e); L = W.L + (Rk.L - W.L) * (easeOut(e) + ov * 1.5); kk = 150; sh = e > 0.3 ? Rk.sh : W.sh; rel = 1; v.castPh = 2; v.castK = 1;
      const a = keyJoin(W), b = keyJoin(Rk); if (a && b) { jo = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e]; jn = 1; } else if (a) { jo = a; jn = 1 - clamp01(e / 0.4); } else if (b) { jo = b; jn = clamp01((e - 0.5) / 0.5); } }
  } else { // đang tung (kênh): giữ thế xuất chiêu, chịu giật của chiêu; lao tới: chân chạy nước rút
    out.set(Rk.p); tw = Rk.tw; L = Rk.L; sh = Rk.sh; kk = 60; rel = 1; jo = keyJoin(Rk); jn = jo ? 1 : 0; v.castPh = 3; v.castK = 1;
    if (cs.chan === 'dash' || f.dash) { const D = POSE.dashsk; for (let i = 6; i <= 10; i++) out[i] = D[i]; out[0] = Math.max(out[0], 26); out[1] = Math.min(out[1], -8); L = 0; }
    else if (cs.chan === 'gatling' || (sk && sk.t === 'gatling')) { const a = Math.sin(f.t * 42), sp = 0.5 + 0.5 * a; CSB.set(W.p); armTo(CSB, 0, 56, 40 + a * 4); armTo(CSB, 1, 54, 36 - a * 4); armTo(out, 0, 14 + 42 * sp, 38); armTo(out, 1, 54 - 42 * sp, 36);
      out[0] = Rk.p[0] + a * 4; tw = a * 0.5; jo = null; jn = 0; kk = 90; }
    else if (cs.chan === 'barrage') { const ph2 = f.t / 0.07, a = 0.5 - 0.5 * Math.cos(Math.PI * ph2); armTo(out, 0, 14 + 42 * a, 40); armTo(out, 1, 56 - 42 * a, 38); out[0] += (a - 0.5) * 6; tw = (a - 0.5) * 0.7; jo = null; jn = 0; kk = 80;
      sh = [['palm', a > 0.5 ? 120 : 170, 1], ['palm', a > 0.5 ? 170 : 120, 1]]; }
    else { // giật của chưởng (đợt 14): lúc chiêu bật ra thân bị đẩy ngửa, tay giật về; rồi ghì người tì vào luồng chưởng – chân sau duỗi chống, gối trước khuỵu, bàn chân trượt lùi dần; tay run mạnh dần
      const tc = f.t, imp = Math.exp(-tc / 0.08) * Math.min(1, tc / 0.015 + 0.3), br = ease(Math.min(1, tc / 0.3)), w = (0.6 + 0.9 * Math.min(1, tc / 0.7)) * (1 + Math.sin(tc * 61) * 0.45);
      out[0] += -9 * imp + 4 * br; out[1] += 7 * imp - 2 * br; out[2] -= 9 * imp; out[4] -= 9 * imp; out[3] -= 6 * imp; out[5] -= 6 * imp;
      out[10] += 3 * br; out[6] += 3 * br; out[7] -= 5 * br; out[8] -= 7 * br; out[9] -= 7 * br;
      out[2] += nz * 0.9 * w; out[4] += nz * 0.9 * w; out[3] += nz2 * 0.8 * w; out[5] += nz2 * 0.8 * w; out[0] += nz2 * 0.3 * w;
      L = Rk.L - 7 * imp - 4 * br; kk = 120 - 60 * br; }
  }
  // tay trước giữ vũ khí hạ thấp khi tay sau tung chiêu một tay
  if (one && !f.beast) { const ra = restArm(f); if (ra) { armTo(out, 0, ra[0], ra[1]); out[11] = ra[2]; } else { const gp = guardPose(f); out[2] = gp[2]; out[3] = gp[3]; out[11] = gp[11]; } }
  else if (cs.need === 'keep' && v.wHold) { const gp = guardPose(f), d0 = gp[11] - gp[3]; out[11] = out[3] + d0; } // giữ cách cầm (cổ tay khoá theo cẳng tay)
  else if (cs.need === 'wpn' && !K.bare) { /* góc vũ khí đã nằm trong khung đòn */ }
  else if (v.cStow && st === 'cast' && t < g) { const u = t / g; if (u < 0.5) { const sa = stowAngW(f, v.cStow, out); out[11] = stowA(v.cStow, v.cOrg[11], sa, ease(u / 0.5)); } }
  v.hsF = sh ? (one || (cs.need !== 'two' && v.wHold && cs.need !== 'one') ? null : sh[0]) : null; v.hsB = sh ? sh[1] : null;
  if (cs.need === 'wpn' && !K.bare) v.hsF = v.hsB = null;
  v.jo = jo; v.jn = jn; v.cRel = rel; v.twT = tw; v.lungeT = L;
  return kk; }
// góc vũ khí (độ, quy ước tư thế) lúc nằm ở chỗ cất, theo trục thân của tư thế p
// (đợt 14) đường quay của vũ khí khi tra/rút ở sau lưng: lưỡi đi vòng qua phía trên vai (dựng đứng rồi chúc ra sau) – không quét ngang qua đầu/thân
function stowD(m, a0, a1) { let d = wrapA(a1 - a0); if (m !== 'back') return d; const k = ((50 - a0) % 360 + 360) % 360, hit = d >= 0 ? k <= d : (360 - k) % 360 <= -d; // tránh quét qua hướng chúc trước-dưới (≈50°: xuyên qua thân, chân)
  if (hit) d -= Math.sign(d || 1) * 360; return d; }
// góc vũ khí theo tiến độ s (0..1) trên đường stowD: sau lưng thì dựng đứng lưỡi trước (35 % đầu), giữ đứng khi tay đưa chuôi lên vai, rồi mới chúc ra sau
function stowA(m, a0, a1, s) { const d = stowD(m, a0, a1); if (m !== 'back') return a0 + d * s; const k = d >= 0 ? ((180 - a0) % 360 + 360) % 360 : -(((a0 - 180) % 360 + 360) % 360);
  if (Math.abs(k) > Math.abs(d)) return a0 + d * s; return a0 + k * Math.min(1, s / 0.35) + (d - k) * ease(clamp01((s - 0.62) / 0.38)); }
function stowAngW(f, m, p) { solve(p); const ta = Math.atan2(J[2] - J[0], J[3] - J[1]) / R; return ta + (m === 'hip' ? 126 : stowKind(f) === 'blade' ? (((f.w.draw && f.w.draw.len) || 60) >= 90 ? 140 : 156) : 22); }
// sau chiêu: theo đà (giữ thế xuất rồi thả dần về thế thủ ~0,26 s) + rút vũ khí (tay trước với về chỗ cất, nắm, kéo về thế)
function castRecover(f, v, out, dt, k) {
  // đợt 14: rút vũ khí thấy rõ (tay với về chuôi ~40 %, nắm, kéo ra về thế) – dài hơn khoá đánh của lõi (castRegrip 0,12/0,18 s); đánh sớm thì vũ khí bật về tay ngay
  const st = f.st, K = v.cK, RD = 0.32, rg = v.cStow ? (v.cStow === 'back' ? 0.3 : 0.24) : 0; v.crT = (v.crT || 0) + dt; const t = v.crT; v.castPh = 4; v.castK = Math.max(0, 1 - t / RD);
  if (st === 'hit' || st === 'down' || st === 'dodge' || st === 'atk' || st === 'shoot' || st === 'getup' || f.dead) { v.cid = null; v.wSt = 0; v.hsF = v.hsB = null; v.jn = 0; v.cRel = 0; v.castPh = -1; v.castK = 0; return k; }
  const r = 1 - ease(Math.min(1, t / RD)), rp = K && K.R && K.R.p;
  if (rp && (st === 'idle' || st === 'run' || st === 'air' || st === 'block')) {
    for (let i = 0; i < N; i++) if (i < 2 || i > 5) { if (i === 11 && v.cStow) continue; out[i] += (rp[i] - out[i]) * r * (st === 'block' ? 0.5 : 1); }
    for (let i = 2; i <= 4; i += 2) { const sh = 360 * Math.round((rp[i] - out[i]) / 360); out[i] += (rp[i] - sh - out[i]) * r; out[i + 1] += (rp[i + 1] - sh - out[i + 1]) * r; }
    v.twT = (K.R.tw || 0) * 0.8 * r; k = Math.max(k, 30); }
  if (rg && (v.wS || 0) > 0.01) { // rút vũ khí: tay trước với về bao/sau vai (nửa đầu), nắm lấy rồi kéo về thế thủ
    const u = Math.min(1, t / rg), reach = u < 0.4 ? ease(u / 0.4) : u < 0.5 ? 1 : 1 - ease((u - 0.5) / 0.5); CSS.set(out); const sp = stowHand(f, v.cStow); armTo(CSS, 0, sp[0], sp[1]);
    for (let i = 2; i <= 3; i++) { const d = CSS[i] - out[i]; out[i] += (d - 360 * Math.round(d / 360)) * reach; }
    out[11] = stowA(v.cStow, out[11], stowAngW(f, v.cStow, out), reach); if (t >= rg * 0.45) v.wSt = 0; k = Math.max(k, 70); }
  else if (!rg) v.wSt = 0;
  const sh = K && K.R && K.R.sh; if (sh && r > 0.45) { v.hsF = v.wS > 0.5 || !v.wHold ? sh[0] : null; v.hsB = sh[1]; if (v.ccs && v.ccs.need === 'one' && v.cSide === 'B') v.hsF = null; } else { v.hsF = v.hsB = null; }
  if (v.ccs && v.ccs.need === 'wpn' && !(K && K.bare)) v.hsF = v.hsB = null;
  v.jn = 0; v.cRel = 0;
  if (t > Math.max(RD, rg) + 0.02) { v.cid = null; v.wSt = 0; v.castPh = -1; v.castK = 0; }
  return k; }
// lưỡi/cán không cắm xuyên sàn: mũi vũ khí dài chạm đất thì dừng ở mặt đất (lưỡi lướt sát nền, không chui xuống) – búa/chuỳ được tì đầu xuống đất
const GWT = { blade: 1, saw: 1, cleaver: 1, saber: 1, pole: 1, bat: 1 };
function groundW(f, out) { const w = f.w, d = w.draw || {}; if (w.kind === 'gun' || !GWT[d.t] || d.twin) return; const G = gripOf(w); if (!G || !G.reach) return;
  const gy = solve(out), hy = J[9], L = G.reach - (d.tip === 'hammer' || d.tip === 'mace' || d.tip === 'axe' ? 4 : 0), lim = gy - 1 - hy; if (lim >= L) return;
  const c = Math.cos(out[11] * R); if (c * L <= lim) return; const a = Math.acos(Math.max(-1, Math.min(1, lim / L))) / R, s = Math.sin(out[11] * R) >= 0 ? 1 : -1;
  const base = out[11] - wrapA(out[11]); out[11] = base + s * a; }
// ---- đợt 14 (atk): theo đà có quán tính & thu thế như người thật ----
// theo đà: sau khung chạm, khối nặng nhất còn đi tiếp rồi mới bị cơ kéo dừng (vọt quá đích theo đà rồi lắng về) – vũ khí nhẹ: cổ tay bẻ quá rồi khoá lại;
// vũ khí nặng: lưỡi/đầu búa đã tới đích nhưng thân, hông bị đà kéo chúi thêm; tay không: không vọt (đòn đấm thu về nhanh)
const OS_I = [0, 1, 2, 3, 4, 5, 10, 11];
function followOS(f, out, A, F, u, wpn, heavyW, m) { if (f.w.kind === 'gun' || m.pose === 'kick' || m.pose === 'sweep') return;
  const b = 6.75 * u * (1 - u) * (1 - u); if (b <= 0) return;
  for (const i of OS_I) { let amp; if (!wpn) amp = i <= 1 || i === 10 ? 0.25 : 0; else if (heavyW) amp = i <= 1 || i === 10 ? 0.55 : i === 11 ? 0 : 0.14; else amp = i === 11 ? 0.42 : i === 3 || i === 5 ? 0.3 : 0.2;
    if (!amp) continue; const d = i >= 2 && i <= 5 || i === 11 ? wrapA(F[i] - A[i]) : F[i] - A[i]; out[i] += d * amp * b; }
  // vũ khí nặng: sức nặng kéo người chúi & hạ thêm sau khi chạm (dồn trọng lượng vào chân trước)
  if (heavyW && wpn) { out[0] += 5 * b; out[10] += 4 * b; out[6] += 3 * b; out[7] -= 4 * b; } }
// thu thế: không đi thẳng về thế thủ theo đường nội suy (trông như một đòn nữa) – đá: co gối lại (re-chamber) rồi mới đặt chân;
// vũ khí nặng: kéo cán sát ngực, dùng hông nâng đầu búa lên vai (không vung tay duỗi thẳng ra trước); kiếm: thu chuôi về trước bụng theo cung ngắn
const RCP = new Float32Array(N);
function rechamber(f, out, u, wpn, heavyW, m) { if (f.w.kind === 'gun' || f.beast) return; const b = Math.sin(Math.PI * u); if (b <= 0.001) return;
  if (m.pose === 'kick' && !m.leg && f.w.g === 'hand') { out[7] -= 62 * b * (1 - 0.4 * u); out[6] += 10 * b; out[0] += 4 * b; return; }
  if (!wpn || m.pose === 'kick' || m.pose === 'sweep') return;
  RCP.set(out); if (heavyW) { armTo(RCP, 0, 20, 36); out[0] -= 4 * b; out[10] -= 2 * b; } else armTo(RCP, 0, 30, 34);
  const k = (heavyW ? 0.85 : 0.45) * b; out[2] += wrapA(RCP[2] - out[2]) * k; out[3] += wrapA(RCP[3] - out[3]) * k; }
export function targetPose(f, v, dt) {
  const out = v.tgt, st = f.st;
  v.tw = null; v.hop = 0; v.twT = 0; v.lungeT = 0; v.pwA = 0;
  // nhận diện đòn mới trúng (kể cả trúng liên tiếp khi đang choáng): loại phản ứng, lực, hướng
  if (st === 'hit' && (v.hs !== 'hit' || f.t < (v.hT || 0))) {
    v.hk = f.clashT != null && f.clashT === f.hitT ? 'clash' : v.hs === 'block' && f.stun >= 1 ? 'gb' : v.hs === 'atk' && (f.parried || (Math.abs(f.stun - 0.7) < 1e-4 && f.vx * f.face < -100)) ? 'par' : '';
    v.hS = clamp01(Math.max((f.stun - 0.2) / 0.45, (Math.abs(f.vx) - 120) / 400)); v.hB = Math.abs(f.vx) > 20 ? f.vx * f.face < 0 : v.hitDir ? v.hitDir !== f.face : true; v.hitV = f.hitY != null && f.hitN !== v.hvN ? (f.hitLvl !== 'high' && f.hitY < 0.66 ? 1 : 0) : Math.random() < 0.4 ? 1 : 0; v.hvN = f.hitN; v.hImp = v.hk ? 0 : 1;
    if (f.hitForce != null) v.hS = Math.max(v.hS, clamp01((f.hitForce - 0.15) / 0.75)); v.hL = f.hitLvl || 'mid'; v.hcl = dt; }
  else if (st === 'hit') v.hcl = (v.hcl || 0) + dt;
  // đòn nặng vặn xoắn vai (f.hitSpin): ghi xung khi có cú trúng mới, tắt dần ~0.35 s, hơi vọt ngược rồi về
  if ((f.hitN || 0) !== (v.spN || 0)) { v.spN = f.hitN || 0; v.spA = f.hitSpin || 0; v.spT = 0; } else v.spT = (v.spT || 0) + dt;
  if (st === 'getup' && v.hs !== 'getup') v.qr = v.hs === 'down' && f.t > 0.08 ? 1 : 0; // bật dậy nhanh (logic đặt f.t = 0.12)
  v.hT = f.t; if (v.hs !== st) v.hs0 = v.hs; v.hs = st; v.pivY = null;
  if (f.wallT && !v.wallP && st === 'hit') v.wallS = 0.3; v.wallP = f.wallT;
  if ((f.parries || 0) > (v.par0 || 0)) v.parT = 0.3; v.par0 = f.parries || 0;
  // nhử đòn: rút thế lấy đà về giật cục (vai co, vũ khí kéo ngược, trọng tâm lùi) – đọc được là "giả"
  if ((f.feints || 0) > (v.fn0 || 0)) v.fnT = 0.32; v.fn0 = f.feints || 0;
  // đỡ trúng: lực dội theo sức nặng đòn (f.blkForce) – đòn nặng đẩy vai, tay, vũ khí lùi sát mặt, gối khuỵu, chân sau chống
  if ((f.blkN || 0) !== (v.bn0 || 0)) { v.bn0 = f.blkN || 0; v.bkF = clamp01(f.blkForce != null ? f.blkForce : 0.3); v.bkR0 = v.bkR = 0.12 + 0.24 * v.bkF; }
  const airNow = !f.ground && !f.fly; if (airNow && !v.inAir) { v.jo = st === 'air' && f.vx * f.face > 250 && f.vy < -300 && !f.beast && flipOk(f) ? f.face : 0; v.joV = -f.vy; v.joP = 0;
    // cất nhảy thật (không phải rơi khỏi bục / bị hất): ghi điểm giậm chân để vẽ pha nén – đạp đất
    v.jT = st === 'air' && f.vy < -300 && v.gy != null ? 0 : null; v.jJ = f.jumps || 0; v.fallV = 0; }
  if (!airNow || st !== 'air') v.jo = 0; v.inAir = airNow;
  if (!airNow) { v.gy = f.y; v.gx = f.x; v.jT = null; } else { if (v.jT != null) v.jT += dt; if (f.vy > (v.fallV || 0)) v.fallV = f.vy;
    if ((f.jumps || 0) > (v.jJ || 0)) { v.jJ = f.jumps; v.djT = 0; v.jT = null; flipStart(f, v); } if (v.djT != null) v.djT += dt; }
  // thắng hiệp: đồng hồ ăn mừng chạy cả khi đang thu đòn cuối (vào thế ngay khi đứng yên, không chờ thêm)
  if (!f.dead && wonRound(f, performance.now())) v.winT = (v.winT || 0) + (st === 'idle' ? dt : dt * 0.6); else v.winT = 0;
  // ngoài trận (NPC thong thả, không có đối thủ trong ~700 đv – lõi trận ghi f.foeD): thả lỏng – đi bộ tự nhiên thay cho bước thủ
  { const fd = f.foeD, want = f.calm || (fd != null && (fd > 760 || (fd > 640 && (v.relax || 0) > 0.5))) ? 1 : 0; v.relax = (v.relax || 0) + (want - (v.relax || 0)) * (1 - Math.exp(-dt / 0.35)); if (Math.abs(v.relax - want) < 0.002) v.relax = want; }
  let k = 22;
  if (f.dead) { lerpA(out, POSE.down, POSE.down, 0); k = 10; }
  else if (st === 'atk' && f.mv) {
    const m = f.mv, t = f.t;
    // đòn mới: chụp tư thế hiện tại làm điểm khởi lấy đà (nối liền từ thế thủ / chạy / đỡ / theo đà đòn trước – không giật về thế thủ rồi mới vung)
    const trk = f.beast || (f.w.kind === 'gun' && !m.leg) ? null : track(m.id, f.w.kind === 'gun' ? 'gun' : styleOf(f));
    if (v.mvRef !== m || t < v.lastT) { v.mvRef = m; v.wuM = null; v.cutS = 0; v.vr = trk || f.beast || f.w.kind === 'gun' ? null : pickVar(m.pose, f.w.g === 'hand', Math.random()); (v.org || (v.org = new Float32Array(N))).set(v.p); v.org[12] = 0; plantStart(f, v); if (trk) trackSetup(f, v, m, trk); }
    v.lastT = t;
    if (trk) { const g = guardPose(f), heavyW = f.w.g === 'heavy' || styleOf(f) === 'great'; trackPose(f, v, m, trk, t, out, g, heavyW, f.w.g !== 'hand' && f.w.kind !== 'gun'); if (m.leg && !f.beast) kickArms(f, v, m, trk, t, out, g); v.ts = v.tkTs; v.rec = v.tkRec; k = 80; } else {
    const vr = v.vr, st3 = STYLE[styleOf(f)], tri = vr ? vr.tri : st3 && st3[m.pose], pp = tri || POSE[m.pose] || POSE.punch, fo = tri ? tri[2] : follow(pp);
    const a0 = m.a0, a1 = m.a1, rec = a1 + (m.dur - a1) * 0.38, g = guardPose(f), wpn = f.w.kind !== 'gun' && f.w.g !== 'hand', heavyW = f.w.g === 'heavy' || styleOf(f) === 'great';
    // khung giờ hình ảnh khớp khung trúng đòn: lấy đà [0,ts) → vung [ts,a0) chạm đích đúng lúc a0 (lúc sát thương được tính) → xuyên qua [a0,a1) → theo đà → thu về
    let S = Math.min(0.15, Math.max(0.42 * a0, 0.03)); if (heavyW) S = Math.max(S, Math.min(0.075, 0.6 * a0)); if (m.chgOk) S = Math.min(S, heavyW ? 0.45 * a0 : 0.39 * a0);
    // đòn rất nhanh (vũ khí nhẹ, chạm < ~7 khung): lấy đà ngắn hơn nên dành nhiều thời gian hơn cho nhát vung (như người thật: nạp ít, chém gọn)
    if (wpn && !heavyW && !m.chgOk && a0 < 0.13) S = Math.max(S, Math.min(0.15, 0.55 * a0));
    S = Math.min(S, a0 - Math.min(a0 * 0.4, 1 / 60)); const ts = a0 - S; v.ts = ts; v.rec = rec;
    // gồng đòn nặng (giữ phím): siết thêm đà, run tay theo lực gồng
    if (m.chgOk && f.chgT > 0 && f.in && f.in.hvyH && t <= a0 * 0.6 + 1e-4) v.chgM = m;
    const coiled = v.chgM === m, kat = coiled && f.ground && weaponClass(f.w) === 'katana';
    // biên độ lấy đà theo thời gian có thật: tốc độ quay vũ khí không vượt sức người (nhẹ ~3000°/s; vũ khí nặng có đủ thời gian nạp hết tầm, trọng lực kéo đầu búa) – đòn nhanh nạp ngắn, đòn nặng nạp hết tầm
    if (v.wuM !== m) { v.wuM = m; v.cutS = cutSign(pp[1][11] - pp[0][11]); windUp(v.wu || (v.wu = new Float32Array(N)), pp[0], pp[1], v.org || g, S, ts, wpn ? (heavyW ? 2800 : 3000) : /^(chain|claw)$/.test((f.w.draw || {}).t || '') ? 3200 : 0); }
    const P0 = coiled ? pp[0] : v.wu;
    const o = v.org || g, dW = P0[11] - o[11], dWs = Math.abs(dW) > 200 ? wrapA(dW) : dW;
    if (coiled && t < ts) { const q = Math.min(1, (f.chgT || 0) / 0.6), n = Math.sin(performance.now() / 1000 * 57 + v.seed) * (0.6 + q) * (m.full ? 1.4 : 1);
      for (let i = 0; i < N; i++) out[i] = pp[0][i] + (i <= 5 || i === 0 ? (pp[0][i] - g[i]) * 0.14 * q : 0);
      out[11] = o[11] + dWs * (1 + 0.12 * q); out[10] += 5 * q; out[6] += 6 * q; out[7] -= 7 * q; out[8] += 5 * q; out[9] -= 6 * q; out[1] += 4 * q;
      if (kat) iaiCoil(out, q);
      out[2] += n * 1.6; out[4] -= n * 1.4; out[3] += n * 2; out[11] += n * 2.4; out[0] += n * 0.5; k = 34; }
    else if (t < ts) { const u = Math.min(1, t / Math.max(0.01, ts) * 1.2); chain(out, o, P0, u, ease); if (wpn) out[11] = o[11] + dWs * ease(u) + dWs * 0.1 * Math.sin(Math.PI * Math.min(1, t / Math.max(0.01, ts))); else out[11] = o[11] + dWs * ease(u); }
    else if (t < a0) { const us = (t - ts) / S; let src = P0;
      if (coiled) { const q = Math.min(1, (f.chgT || 0) / 0.6); for (let i = 0; i < N; i++) TMPP[i] = pp[0][i] + (i <= 5 ? (pp[0][i] - g[i]) * 0.14 * q : 0); TMPP[10] += 5 * q; if (kat) { TMPP[11] = o[11] + dWs * (1 + 0.12 * q); TMPP[6] += 6 * q; TMPP[7] -= 7 * q; TMPP[8] += 5 * q; TMPP[9] -= 6 * q; TMPP[1] += 4 * q; iaiCoil(TMPP, q); } src = TMPP; }
      chain(out, src, pp[1], us, wpn ? swE : outQ); const w0 = coiled ? pp[0][11] : src[11], wl = clamp01((us - LAG[11]) / (1 - LAG[11])); out[11] = w0 + (pp[1][11] - w0) * (wpn ? accW(wl) : outQ(wl)); }
    // theo đà một nhịp liền từ khung chạm tới hết theo đà: nhanh nhất ngay sau chạm rồi chậm dần đều (không khựng ở cuối cửa sổ trúng rồi lại tăng tốc)
    else if (!m.multi && t < rec) { const u = (t - a0) / Math.max(0.01, rec - a0); lerpA(out, pp[1], fo, 1 - (1 - u) * (1 - u) * (1 - u)); followOS(f, out, pp[1], fo, u, wpn, heavyW, m); }
    else if (t < a1) { const u = (t - a0) / Math.max(0.01, a1 - a0), kk = 0.8 * outQ(u); lerpA(out, pp[1], fo, kk);
      if (m.id === 'saw') { const j = Math.sin(t * 95); out[2] += j * 2; out[4] += j * 2; out[11] += j * 2.5; out[0] += j * 0.8; } }
    else if (t < rec) { const k0 = m.multi ? 0.8 : 0.55, u = (t - a1) / Math.max(0.01, rec - a1); lerpA(out, pp[1], fo, k0 + (1 - k0) * easeOut(u)); }
    else { const r = (t - rec) / Math.max(0.01, m.dur - rec), u = ease(r); lerpA(out, fo, g, u); let dr = wrapA(g[11] - fo[11]);
      // hông & chân về thế trước, tay theo sau (thân dẫn) – vũ khí nặng: đầu búa còn kéo thấp khi người đứng dậy, rồi mới hất lên vai
      if (!m.multi) { const ub = ease(Math.min(1, r * 1.4)); for (let i = 0; i < N; i++) if (i <= 1 || (i >= 6 && i <= 10)) out[i] = fo[i] + (g[i] - fo[i]) * ub; }
      // vũ khí nặng thu về vai: nâng lên qua phía trước, không quét vòng xuống đất/qua chân
      if (heavyW && dr < -120) dr += 360; out[11] = fo[11] + dr * (heavyW && wpn ? 0.08 * r + 0.92 * ease(clamp01((r - 0.22) / 0.66)) : u); rechamber(f, out, u, wpn, heavyW, m); }
    // dồn trọng tâm: lùi người khi lấy đà, bước dồn tới khi vung, hạ gối lúc chạm
    if ((f.ground || f.dead) && !m.dive && f.w.kind !== 'gun') { const heavy = heavyW ? 1.5 : 1, L = (m.back ? -8 : m.pose === 'kick' || m.pose === 'sweep' ? 5 : f.w.g === 'hand' ? 12 : 15) * heavy;
      v.lungeT = t < ts ? -5 * heavy * ease(Math.min(1, t / Math.max(0.01, ts))) : t < a0 ? -5 * heavy + (L + 5 * heavy) * outQ((t - ts) / S) : t < rec ? L : L * (1 - ease((t - rec) / Math.max(0.01, m.dur - rec)));
      const sk = (t < ts ? ease(Math.min(1, t / Math.max(0.01, ts))) * 0.6 : t < a0 ? 0.6 + 0.4 * ((t - ts) / S) : t < rec ? 1 : 1 - ease((t - rec) / Math.max(0.01, m.dur - rec))) * 5 * heavy;
      if (m.pose !== 'kick' && m.pose !== 'uppercut' && m.pose !== 'sweep') { out[6] += sk; out[7] -= sk * 1.2; out[8] += sk * 0.8; out[9] -= sk * 1.1; } }
    k = coiled ? k : 80;
    // vặn hông-vai: lấy đà xoay người ra sau, ra đòn bung về trước, rồi thu về (tay không vặn mạnh hơn)
    if (!m.dive && f.w.kind !== 'gun' && !f.beast) { const amp = f.w.g === 'hand' ? 0.62 : heavyW ? 0.5 : 0.4, kick = m.pose === 'kick' ? 0.4 : 1;
      v.twT = (t < ts ? -0.75 * ease(Math.min(1, t / Math.max(0.01, ts))) : t < a0 ? -0.75 + 1.75 * outQ(clamp01(((t - ts) / S - 0.12) / 0.88)) : t < rec ? 1 : 1 - ease((t - rec) / Math.max(0.01, m.dur - rec))) * amp * kick; } // vai bung sau hông một nhịp (hông dẫn)
    if (vr) { const u = ease(t / Math.max(0.02, m.a1)), hu = Math.min(1, t / Math.max(0.02, rec));
      if (vr.rot) out[12] = t < rec ? vr.rot * u : 0;
      if (vr.tw) v.tw = t < m.a1 + 0.02 ? vr.tw * u : null;
      if (vr.hop && (f.ground || f.fly)) v.hop = vr.hop * Math.sin(Math.PI * hu); }
    }
    // nén người trước khi bung đòn (đọc được cả với vũ khí rất nhanh): hạ trọng tâm, gối chùng, vai lùi, hông-vai vặn ngược – khối lớn của thân
    // báo trước đòn trong 1–2 khung đầu (không kéo giãn hình); nhả hết đúng lúc chạm (tư thế chạm đích giữ nguyên)
    if (!f.beast && !m.dive && (f.ground || f.fly) && t < m.a0 && f.w.kind !== 'gun') { const ts = Math.min(v.ts != null ? v.ts : m.a0 * 0.6, m.a0 - 0.004), a0 = m.a0;
      const rise = easeOut(clamp01(t / Math.max(1 / 60, Math.min(a0 < 0.1 ? ts * 0.45 : ts, 0.05)))), fall = t < ts ? 1 : 1 - ease((t - ts) / Math.max(0.004, a0 - ts)), amp = (m.leg ? 0.5 : 0.7) + 0.5 * clamp01((0.14 - a0) / 0.08), c = rise * fall * amp;
      out[0] -= (m.back ? -3 : 4) * c; out[1] += 3 * c; out[10] += 3.5 * c; if (!m.leg) { out[6] += 3 * c; out[7] -= 3.6 * c; out[8] += 2.4 * c; out[9] -= 3.3 * c; }
      // vũ khí rất nhanh (chạm < 6 khung): co khuỷu kéo tay về sát thân ngay khung đầu – thấy được "nạp" dù chỉ 2–3 khung
      const fa = m.leg || f.w.g === 'hand' ? 0 : clamp01((0.1 - a0) / 0.035) * rise * fall; if (fa > 0) { out[2] -= 12 * fa; out[3] -= 18 * fa; out[11] -= 14 * fa; out[0] -= 3 * fa; }
      v.twT -= (m.back ? -0.2 : 0.3) * c; v.coil = c; } else v.coil = 0;
    if ((f.ground || f.dead) && !f.beast && !m.dive) groundW(f, out);
  } else if (st === 'block') { blockPose(f, out); k = 40; if (v.bk > 0 && !(v.bkR > 0)) { const q = v.bk / 0.14; out[0] -= 8 * q; out[2] -= 10 * q; out[4] -= 8 * q; out[1] += 6 * q; out[11] -= 6 * q; }
    if (v.bkR > 0) k = rxBlock(f, v, out); // react hook
    if (Math.abs(f.vx) > 15 && !(v.rxSkid > 0)) { gait(f, v, TMPP, dt, POSE.block, true); for (let i = 6; i <= 10; i++) out[i] = TMPP[i]; }
    // gạt đỡ đúng lúc: hất vũ khí đối thủ lệch ra, nhích chân tới
    if (v.parT > 0) { const u = 1 - v.parT / 0.3, e = u < 0.22 ? easeOut(u / 0.22) : 1 - ease((u - 0.22) / 0.78); lerpA(out, out, POSE.parry, e); v.lungeT = 7 * e; k = 90; } }
  else if (st === 'hit') { const g = guardPose(f);
    if (f.air && !f.ground) k = rxAir(f, v, out, dt); /* react hook */ else k = hitPose(f, v, out, g);
    v.twT = v.hk ? 0 : v.hitV ? 0.3 : -0.35 * (0.5 + (v.hS || 0));
    if (v.wallS > 0) { const u = 1 - v.wallS / 0.3, e = u < 0.18 ? u / 0.18 : 1 - ease((u - 0.18) / 0.82); lerpA(out, out, POSE.wallSplat, e); out[1] += Math.sin(u * Math.PI * 2) * 10 * e; k = 90; } }
  else if (st === 'down') { out.set(POSE.down); k = 18; }
  else if (st === 'getup' && v.qr) k = quickRise(f, v, out);
  else if (st === 'getup') k = f.w.g === 'hand' && f.w.kind !== 'gun' && !v.rxProne ? getUp(f, v, out) : rxGetUp(f, v, out, guardPose(f), riseW(f)); // react hook
  else if (st === 'dodge' && f.wakeRoll) k = wakeRoll(f, v, out);
  else if (st === 'dodge') { if (f.dodgeDir === f.face) { out.set(POSE.roll); out[12] = 360 * ease(f.t / 0.3); } else out.set(POSE.backstep); k = 60; }
  else if (st === 'cast' || st === 'chan') k = castPoseT(f, v, out, dt);
  else if (st === 'shoot') { const fp = f.w.fire.p, d = f.w.draw || {}; out.set(fp === 'arrow' && d.t === 'bow' ? POSE.bowAim : d.t === 'none' ? POSE.throwW[1] : rifle(d) ? POSE.shootRifle : POSE.shoot); out[0] -= 4; k = 60;
    // giật súng: nòng hất lên, vai bật ra sau, người lùi nhẹ – súng nặng giật mạnh hơn
    if (f.w.kind === 'gun' && fp !== 'arrow') { const big = d.tube || d.wide || d.barrels || (f.w.dmg || 0) > 60 ? 1.8 : d.t === 'gun' && (d.len || 30) < 26 ? 0.7 : 1, r = Math.exp(-f.t * 26) * big;
      out[2] += 10 * r; out[3] += 16 * r; out[11] += 14 * r; out[0] -= 6 * r; out[1] -= 4 * r; out[4] += 8 * r; out[5] += 10 * r; v.lungeT = -5 * r; k = 120; } }
  else if (!f.ground && !f.fly) k = airPose(f, v, out, dt);
  else if (st === 'run') { gait(f, v, out, dt, guardPose(f), false); if ((v.relax || 0) > 0.01 && !(f.stepT > 0) && !carryPose(f)) relaxSwing(f, v, out, v.relax); v.runBl = Math.min(1, (v.runBl || 0) + dt / 0.15); k = 26; }
  else if (f.intro > 0 && f.ground && !f.beast && st === 'idle') k = introPose(f, v, out, dt);
  else { k = idlePose(f, v, out, dt); v.lungeI = 0; v.walkI = 0;
    if (v.fnT > 0) { const u = 1 - v.fnT / 0.32, e = u < 0.28 ? easeOut(u / 0.28) : 1 - ease((u - 0.28) / 0.72);
      out[0] -= 8 * e; out[1] -= 6 * e; out[2] -= 14 * e; out[3] -= 10 * e; out[11] -= 16 * e; out[4] += 8 * e; out[6] -= 5 * e; out[8] -= 4 * e; out[10] += 2 * e; v.lungeT = -7 * e; v.twT = 0.18 * e; k = 70; } }
  // ngồi thủ / ngồi đỡ thấp: hạ dần (stepPose làm mượt), lách đầu khi đòn cao bay qua
  if (f.crouch && f.ground && !f.dead && (st === 'idle' || st === 'block' || st === 'run')) k = crouchPose(f, v, out, dt, st === 'block', k); else v.crW = 0;
  if (st !== 'run') v.runBl = 0;
  // bị thân người khác ủi (f.shoved): đổ người tì vào lực đẩy, hạ trọng tâm, chân sau duỗi chống, bàn chân trượt
  v.shW = (v.shW || 0) + ((f.shoved > 0 && f.ground && !f.dead && (st === 'idle' || st === 'block' || st === 'run') && !f.crouch ? 1 : 0) - (v.shW || 0)) * (1 - Math.exp(-14 * dt));
  if (v.shW > 0.01) { const w = v.shW; out[0] += 10 * w; out[1] -= 4 * w; out[10] += 5 * w; out[6] += 8 * w; out[7] -= 4 * w; out[8] -= 12 * w; out[9] -= 10 * w; out[2] += 6 * w; out[4] += 8 * w; v.twT += 0.15 * w; }
  // xoắn thân do lực đòn (sau khi đã chọn tư thế trúng đòn): vai trước bị hất ra sau, hông theo ~40 % (scene vẽ qua v.twist)
  if (v.spA && v.spT < 0.6) { const t = v.spT, e = Math.exp(-t / 0.14) * Math.cos(t * 11); v.twT -= v.spA * 0.62 * e; out[0] -= v.spA * 6 * e; out[1] += v.spA * 8 * e; }
  // quay người tại chỗ: hạ hông, thu vũ khí sát thân khi xoay qua (không quét lưỡi ngang), vai dẫn – hai bàn chân bước đổi chỗ (footLock)
  if (v.trnT > 0 && f.ground && !f.dead) { const u = 1 - v.trnT / 0.2, e = Math.sin(Math.PI * u); out[6] += 6 * e; out[7] -= 7 * e; out[8] += 5 * e; out[9] -= 6 * e; out[2] -= 10 * e; out[3] -= 16 * e; out[4] -= 8 * e; out[11] -= 18 * e; out[0] -= 3 * e; k = Math.max(k, 40); }
  { const gw = !f.dead && gripWant(f, v); if (gw) twoGrip(f, v, out); v.gk = (v.gk == null ? 1 : v.gk) + ((gw ? 1 : 0) - (v.gk == null ? 1 : v.gk)) * (1 - Math.exp(-18 * dt)); }
  if (f.ground && !f.dead && (st === 'run' || st === 'idle')) {
    // bước lướt: hạ thấp, đổ người theo hướng lướt, tay giữ thế thủ gọn (không vung như chạy)
    if (f.stepT > 0) { const e = clamp01(1 - f.stepT / 0.2), w = Math.min(1, e / 0.25, f.stepT / 0.06), fw = (f.stepDir || f.face) === f.face, S = fw ? POSE.stepF : POSE.stepB, g = guardPose(f);
      out[0] += (S[0] - out[0]) * w; out[1] += (S[1] - out[1]) * w; for (let i = 6; i <= 10; i++) out[i] += (S[i] - out[i]) * w;
      for (let i = 2; i <= 5; i++) out[i] += (g[i] - out[i]) * w; out[11] += wrapA(g[11] - out[11]) * w; v.twT = (fw ? 0.3 : -0.25) * w; v.runBl = 0; k = Math.max(k, 50); }
    // chạm đất mạnh (landT): khuỵu đỡ lực, hạ tay, rồi đứng lên
    if (f.landT > 0) { const w = Math.min(1, f.landT / 0.08), S = POSE.landC;
      for (let i = 6; i <= 10; i++) out[i] += (S[i] - out[i]) * w; out[0] += (S[0] - out[0]) * w * 0.7; out[1] -= 4 * w; out[2] -= 10 * w; out[4] -= 8 * w; out[3] -= 6 * w; out[5] -= 6 * w; v.runBl = 0; k = Math.max(k, 36); } }
  if (v.cid && st !== 'cast' && st !== 'chan') k = castRecover(f, v, out, dt, k); else if (st !== 'cast' && st !== 'chan') { v.hsF = v.hsB = null; v.jn = 0; v.cRel = 0; v.castPh = -1; v.castK = 0; }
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
  if (v.sm && (f.ground || f.dead || f.fly || f.st === 'hit' || f.st === 'down' || f.st === 'dodge')) flipEnd(v, f.ground || f.st === 'dodge');
  const k0 = targetPose(f, v, dt), p = v.p, t = v.tgt;
  // vào trạng thái mới: tốc độ bám tăng dần trong ~60 ms (không giật tư thế ở khung đầu); trúng đòn thì bật ngay
  if (f.st !== v.rs) { v.rs = f.st; v.rsT = 0; } else v.rsT = (v.rsT || 0) + dt;
  // ngồi xuống / đứng lên (cùng trạng thái): hạ/nâng người mượt, không giật ở khung đầu
  if (!!f.crouch !== !!v.crs) { v.crs = !!f.crouch; v.crT = 0; } else v.crT = (v.crT || 0) + dt;
  let k = f.st === 'hit' || f.st === 'dodge' || (f.main && (f.st === 'atk' || f.st === 'block')) ? k0 : k0 * Math.min(1, 0.3 + 0.7 * v.rsT / 0.06); if (v.crT < 0.2 && (f.st === 'idle' || f.st === 'block')) k = Math.min(k, 10 + 200 * v.crT);
  v.twist = (v.twist || 0) + ((v.twT || 0) - (v.twist || 0)) * (1 - Math.exp(-(f.st === 'atk' ? 34 : 14) * dt));
  v.lunge = (v.lunge || 0) + ((v.lungeT || 0) - (v.lunge || 0)) * (1 - Math.exp(-(f.st === 'atk' ? 30 : 10) * dt));
  if (v.lungeI) v.lunge = v.lungeT; // đi vào sàn: vị trí vẽ bám đúng quãng đi (bước chân không trượt)
  if (v.duckT > 0) v.duckT -= dt; if (v.fnT > 0) v.fnT -= dt; if (v.trnT > 0) v.trnT -= dt; if (v.bkR > 0) v.bkR -= dt; if (v.bk > 0) v.bk -= dt; if (v.parT > 0) v.parT -= dt; if (v.wallS > 0) v.wallS -= dt;
  // quay mặt giữa không trung khi đang lộn: đổi dấu góc lộn để chiều xoay ngoài màn hình liền mạch
  if (v.face0 != null && v.face0 !== f.face) { if (p[12]) p[12] = -p[12]; if (v.sm) v.sm = -v.sm; if (f.ground && !f.dead && (f.st === 'idle' || f.st === 'run' || f.st === 'block')) v.trnT = 0.2; } v.face0 = f.face;
  // tiếp đất: gối khuỵu hấp lực theo tốc độ rơi và sức nặng vũ khí – nén nhanh (~50 ms) rồi đứng lên chậm; thân đổ tới, tay hạ, đầu gục theo quán tính
  const air = !f.ground && !f.fly; if (v.wasAir && !air && !f.dead && f.st !== 'down') { const a = clamp01(((v.fallV || 600) - 250) / 900) * (1 + (f.w.wt || 0) * 0.35); v.landA = Math.min(1.3, 0.25 + a); if (v.smL) { v.landA = Math.max(v.landA, 0.8); v.smL = 0; } v.land0 = v.land = 0.16 + 0.16 * Math.min(1, a) + (v.landA >= 0.8 ? 0.04 : 0); } v.wasAir = air;
  if (v.land > 0) { v.land -= dt; const u = 1 - Math.max(0, v.land) / v.land0, pr = u < 0.2 ? easeOut(u / 0.2) : 1 - ease((u - 0.2) / 0.8), d = pr * 26 * v.landA;
    t[6] += d; t[7] -= d * 1.35; t[8] += d * 0.9; t[9] -= d * 1.25; t[0] += d * 0.55; t[1] += d * 0.4; t[2] -= d * 0.5; t[4] -= d * 0.6; t[11] -= d * 0.3; }
  // góc vũ khí: luôn đuổi theo đích bằng đường ngắn nhất (đường vung dài của đòn đã nằm sẵn trong đích từng khung)
  p[11] = t[11] - wrapA(t[11] - p[11]);
  // tay: nếu đích lệch quá nửa vòng (vd. tay vung ra sau qua đầu) thì quy cả cánh tay về cùng vòng – xoay đường ngắn, không quét qua trước
  for (let i = 2; i <= 5; i++) { const d = t[i] - p[i]; if (d > 180 || d < -180) p[i] += 360 * Math.round(d / 360); }
  // lò xo – giảm chấn tới hạn cho từng khớp (không vọt, không nảy): khởi động có gia tốc (ease-in), dừng êm (ease-out), giữ quán tính khi đích đổi đột ngột.
  // tần số riêng theo nhóm: chân & hông nhanh nhất (hông dẫn), thân, đầu, cánh tay, cẳng tay, vũ khí chậm nhất (vai theo sau, vũ khí đi tiếp theo đà)
  const pv = v.pv || (v.pv = new Float32Array(N)), tp = v.tpv || (v.tpv = Float32Array.from(t));
  if (v.hImp) { applyHitImpulse(v, pv); v.hImp = 0; }
  const rb = v.loco ? 1 : f.st === 'run' ? v.runBl || 0 : v.walkI ? 1 : 0, W0 = 2.1 * k, mulA = f.st === 'atk' ? SPA : SPM;
  for (let i = 0; i < N; i++) {
    if (i === 12 && Math.abs(t[i] - p[i]) > 180 && t[i] === 0) { p[i] = 0; pv[i] = 0; continue; }
    const w = W0 * mulA[i], e = p[i] - t[i], j = pv[i] + w * e, x = Math.exp(-w * dt);
    p[i] = t[i] + (e + j * dt) * x; pv[i] = (pv[i] - w * j * dt) * x;
    // chạy: chân bám đúng quỹ đạo bước (bàn chân chống không trượt)
    if (rb > 0 && i >= 6 && i <= 10) { const q = rb * 0.97; p[i] += (t[i] - p[i]) * q; pv[i] += ((t[i] - tp[i]) / Math.max(dt, 1e-3) - pv[i]) * q; }
  }
  // lúc vung → xuyên qua: bám sát đích để chạm đúng khung trúng đòn; vận tốc = vận tốc của đích → ra khỏi cửa sổ vẫn mang đà (theo đà tự nhiên)
  // bung chiêu: tay bám sát đích (chưởng ra đúng khung chiêu bắn), giữ đà của đích
  if (v.cRel && f.st === 'cast') for (let i = 0; i < N; i++) { p[i] += (t[i] - p[i]) * 0.7; const tv = (i === 11 || (i >= 2 && i <= 5) ? wrapA(t[i] - tp[i]) : t[i] - tp[i]) / Math.max(dt, 1e-3); pv[i] = Math.max(-2400, Math.min(2400, tv)) * 0.6; }
  if (f.st === 'atk' && f.mv && f.t >= (v.ts != null ? v.ts : f.mv.a0) - 0.01 && f.t <= f.mv.a1 + 0.03) for (let i = 0; i < N; i++) { p[i] += (t[i] - p[i]) * 0.85; const tv = (i === 11 || (i >= 2 && i <= 5) ? wrapA(t[i] - tp[i]) : t[i] - tp[i]) / Math.max(dt, 1e-3); pv[i] = Math.max(-2400, Math.min(2400, tv)) * 0.8; }
  for (let i = 0; i < N; i++) { const lim = i === 11 ? 3000 : 1800; if (pv[i] > lim) pv[i] = lim; else if (pv[i] < -lim) pv[i] = -lim; }
  // lộn nhào: góc xoay theo thời gian (không qua lò xo – đúng 360° rồi về 0 liền mạch); đang ra đòn trên không thì lộn nốt nhanh hơn
  if (v.sm) { v.smT += dt * (f.st === 'air' ? 1 : 2.4); const u = v.smT / v.smD; if (u >= 1) { v.sm = 0; v.smL = 1; p[12] = t[12] = 0; } else { p[12] = t[12] = v.sm * flipAng(u); } pv[12] = 0; }
  tp.set(t);
  applyPlant(f, v, dt);
  secondary(f, v, dt);
  // bước chân: đang di chuyển (hoặc đang đặt chân về thế sau khi dừng) → bộ bước gait.js; còn lại → ghim chân footLock
  { let hm = null; if (v.loco && !v.gOn) { solve(v.tgt); hm = HMS; hm[0] = J[16]; hm[1] = J[20]; hm[2] = Math.min(heelUp(v.tgt[7]) * 0.6, 20); hm[3] = heelUp(v.tgt[9]); }
    if (!locoStep(f, v, v.dp, dt, !!v.gOn, hm)) footLock(f, v, dt); v.gOn = 0; footRoll(f, v, v.dp, dt); }
  // vũ khí trượt vào/ra chỗ cất (~0,05 s) – không bao giờ biến mất/xuất hiện tức thì
  if (!v.cStow) v.wSt = 0; { const w0 = v.wS || 0, tg = v.wSt || 0; v.wS = Math.abs(tg - w0) < 0.002 ? tg : w0 + (tg - w0) * (1 - Math.exp(-dt / (f.st === 'hit' || f.st === 'down' ? 0.025 : 0.04))); }
}
// ---------- bám chân (chống trượt chân) ----------
// Bàn chân đang chạm đất được ghim tại chỗ (toạ độ thế giới) trong tư thế vẽ (v.dp); khi tư thế muốn dời nó quá vài px
// (dừng chạy, đổi thế, lùi khi bị đánh, bước dồn khi ra đòn) thì nhấc chân bước tới chỗ mới theo cung (0.12 s) thay vì lê trên đất.
// Bị đẩy rất mạnh thì để chân trượt theo (lê thật). Chỉ sửa góc đùi/cẳng của tư thế vẽ – không đổi hông, tay, vũ khí.
const FL_TH = [6, 8]; // chỉ số khớp đùi: chân trước 6, chân sau 8
const HMS = new Float32Array(4);
function footLock(f, v, dt) {
  const p = v.dp; if (!p) return; const st = f.st, m = f.mv;
  // quay mặt tại chỗ: hai bàn chân giữ nguyên chỗ trên đất, chân gần máy quay đổi bên → đổi ghim của hai chân (mỗi chân chỉ chỉnh một bước ngắn)
  if (v.flFace != null && v.flFace !== f.face && v.fl2) { const L2 = v.fl2, t = L2[0]; L2[0] = L2[1]; L2[1] = t; const O2 = v.flO; if (O2) { let q = O2[0]; O2[0] = O2[2]; O2[2] = q; q = O2[1]; O2[1] = O2[3]; O2[3] = q; } }
  v.flFace = f.face;
  const ok = !(v.rxSkid > 0) /* react hook */ && f.ground && !f.dead && !f.beast && !f.fly && !v.rag && v.pivY == null && !(v.hop > 0.5) && v.tw == null && !v.yaw && !p[12] && st !== 'dodge' && st !== 'down' && st !== 'getup' && st !== 'air' && !(st === 'atk' && m && (m.leg && PLANT[m.id] === -1 || m.dive)) && Math.abs(f.vx || 0) < (f.stepT > 0 ? 700 : 380);
  const L = v.fl2 || (v.fl2 = [null, null]), O = v.flO || (v.flO = new Float32Array(4));
  // nhả ghim: phần sửa góc chân tắt dần ~0.1 s (không giật về tư thế gốc)
  const fade = () => { const q = Math.exp(-dt / 0.045); for (let i = 0; i < 4; i++) { O[i] *= q; p[6 + i] += O[i]; } };
  if (!ok) { L[0] = L[1] = null; fade(); return; }
  const g = solve(p), sc = (f.sc || 1) * f.face, X = f.rx != null ? f.rx : f.x || 0, tw = v.twist ? Math.sin(v.twist) * 2.45 : 0, off = (v.lunge || 0) - (v.sv || 0) * 0.7;
  const hipY = J[1];
  for (let k = 0; k < 2; k++) {
    const ti = FL_TH[k], fx = J[k ? 20 : 16], fy = J[k ? 21 : 17], h = g - fy, dx = k ? -tw : tw;
    const want = X + (fx + dx + off) * sc;
    let s = L[k];
    if (h > 1.2 || !s) { if (h > 1.2) L[k] = null; else L[k] = { x: want, sx: 0, tx: 0, u: -1 }; const q = Math.exp(-dt / 0.045); O[k * 2] *= q; O[k * 2 + 1] *= q; p[ti] += O[k * 2]; p[ti + 1] += O[k * 2 + 1]; continue; } // tư thế nhấc chân (đá, bước chạy): không can thiệp
    const err = want - s.x, other = L[1 - k];
    // bắt đầu bước: lệch quá ngưỡng (đòn bước dồn: ngưỡng thấp để chân bước rõ)
    // chỉ nhấc khi chân kia đang đứng vững (không bao giờ hai chân cùng rời đất); không bước được mà lệch quá xa thì để chân lê theo
    if (s.u < 0 && Math.abs(err) > (st === 'atk' ? 5 : 7)) { if (other && other.u < 0) { s.u = 0; s.sx = s.x; } else if (Math.abs(err) > 26) s.x = want - Math.sign(err) * 26; }
    let wx = s.x, lift = 0;
    if (s.u >= 0) { s.u = Math.min(1, s.u + dt / (Math.abs(err) > 26 ? 0.15 : 0.12)); s.tx = want; const e = s.u * s.u * (3 - 2 * s.u); wx = s.sx + (s.tx - s.sx) * e; lift = Math.sin(Math.PI * s.u) * Math.min(10, 4 + Math.abs(s.tx - s.sx) * 0.2);
      if (s.u >= 1) { s.x = s.tx; s.u = -1; wx = s.x; lift = 0; } else s.x = wx; }
    // về toạ độ cục bộ rồi IK lại chân (gối gập về trước); quá tầm với thì thả cho chân theo thân
    const lx = (wx - X) / sc - off - dx, hx = J[0] + (k ? -3 : 3), dyy = fy - lift - hipY, d = Math.hypot(lx - hx, dyy);
    if (d > 79.5 && s.u < 0) { s.u = 0; s.sx = s.x; }
    const a0 = p[ti], a1 = p[ti + 1]; legIK(p, ti, lx - hx, dyy);
    if (!(p[ti] === p[ti]) || p[ti] - p[ti + 1] < -3) { p[ti] = a0 + O[k * 2]; p[ti + 1] = a1 + O[k * 2 + 1]; s.x = want; s.u = -1; continue; }
    O[k * 2] = p[ti] - a0; O[k * 2 + 1] = p[ti + 1] - a1;
  }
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
let LX = 0.5, LY = -0.866; const LPX = new Float64Array(5), LPY = new Float64Array(5), LNX = new Float64Array(5), LNY = new Float64Array(5), LW = new Float64Array(5), LWP = new Float64Array(5), LWM = new Float64Array(5);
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
let RIMS = 'rgba(255,217,170,0.6)', RIMG = 'rgba(255,217,170,0.15)', RIMK = '';
// mức chi tiết: HI khi nhân vật hiện to trên màn hình (≥2 px thiết bị / đơn vị), nhỏ hơn thì bỏ nét li ti không thấy được
let HI = true;
// đổi sáng/tối một màu bất kỳ ('#hex' hoặc 'rgb()/rgba()') – có bộ nhớ đệm
const toneC = new Map();
function tone(c, k) { const key = c + '|' + k; let v = toneC.get(key); if (v) return v; if (toneC.size > 3000) toneC.clear();
  let A, al = 1; if (c[0] === '#') A = hx2(c); else { const m = c.match(/[\d.]+/g); if (!m || m.length < 3) return c; A = [+m[0], +m[1], +m[2]]; if (m.length > 3) al = +m[3]; }
  const r = A.map((x) => Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k)); v = al < 1 ? 'rgba(' + r.join(',') + ',' + al + ')' : 'rgb(' + r.join(',') + ')'; toneC.set(key, v); return v; }
// ánh sáng bản đồ cho người (cùng nguồn với quái thú – opt.light): mặt khuất ngả về màu môi trường (trời/bóng lạnh), mặt hứng sáng ngả về màu nắng chính
let LKEY = '', LKC = [255, 255, 255], LAC = [0, 0, 0];
function setLight(Lt, sx) {
  if (!Lt) { LX = 0.5 * sx; LY = -0.866; LKEY = ''; LKC = [255, 255, 255]; LAC = [0, 0, 0]; return; }
  const n = Math.hypot(Lt.x, Lt.y) || 1; LX = Lt.x / n * sx; LY = Lt.y / n;
  if (Lt.__k == null) { const k = hx2(Lt.key || '#ffffff'), a = hx2(Lt.amb || '#000000');
    // màu bóng: môi trường rất tối (giữ độ tương phản), màu sáng: nắng chính pha trắng
    Lt.__kc = k.map((x) => Math.round(x * 0.55 + 255 * 0.45)); Lt.__ac = a.map((x) => Math.round(x * 0.22)); Lt.__k = 'L' + Lt.__kc.join('.') + Lt.__ac.join('.'); }
  LKEY = Lt.__k; LKC = Lt.__kc; LAC = Lt.__ac; }
// tông theo ánh sáng: k < 0 → về màu bóng môi trường, k > 0 → về màu nắng (bộ nhớ đệm theo nguồn sáng)
function lt(c, k) { if (!LKEY) return tone(c, k); const key = c + '|' + k + LKEY; let v = toneC.get(key); if (v) return v; if (toneC.size > 3000) toneC.clear();
  let A, al = 1; if (c[0] === '#') A = hx2(c); else { const m = c.match(/[\d.]+/g); if (!m || m.length < 3) return c; A = [+m[0], +m[1], +m[2]]; if (m.length > 3) al = +m[3]; }
  const T = k < 0 ? LAC : LKC, q = Math.abs(k); const r = A.map((x, i) => Math.round(x + (T[i] - x) * q)); v = al < 1 ? 'rgba(' + r.join(',') + ',' + al + ')' : 'rgb(' + r.join(',') + ')'; toneC.set(key, v); return v; }
const LG = new Map();
function limbGrad(ctx, col) { const key = col + LKEY; let g = LG.get(key); if (g) return g; if (LG.size > 400) LG.clear();
  g = ctx.createLinearGradient(1, 0, -1, 0); g.addColorStop(0, lt(col, -0.5)); g.addColorStop(0.3, lt(col, -0.37)); g.addColorStop(0.47, lt(col, -0.09)); g.addColorStop(0.72, col); g.addColorStop(0.9, lt(col, 0.1)); g.addColorStop(1, lt(col, 0.02)); LG.set(key, g); return g; }
function limb(ctx, ax, ay, bx, by, cx, cy, w, col, dk, O, flat, cloth) {
  limbPts(ax, ay, bx, by, cx, cy, w); limbPath(ctx);
  if (flat) { ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.stroke(); return; }
  // ánh sáng định hướng mạnh: dải màu ngang chi – mặt khuất tối hẳn, vùng chuyển mềm, mặt hứng sáng ấm (một lần tô, không vẽ sọc)
  // (đợt 14) cả ở cỡ nhỏ (điện thoại) cũng tô dải khối này thay cho nét bóng phẳng – chi tròn khối ở mọi mức zoom, cùng số lệnh vẽ
  const sd = LNX[2] * LX + LNY[2] * LY > 0 ? -1 : 1, wm = Math.max(LW[1], LW[3]);
  if (!HI) { ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.stroke(); const W1 = (sd > 0 ? LWP : LWM)[0]; ctx.strokeStyle = 'rgba(10,6,14,0.3)'; ctx.lineWidth = wm * 0.62; ctx.beginPath(); ctx.moveTo(LPX[0] + LNX[0] * W1 * sd * 0.62, LPY[0] + LNY[0] * W1 * sd * 0.62); side(ctx, sd, 0.62, false); ctx.stroke(); }
  else { let qx = cx - ax, qy = cy - ay; const ql = Math.hypot(qx, qy); let nx, ny; if (ql > 6) { nx = -qy / ql; ny = qx / ql; } else { nx = LNX[2]; ny = LNY[2]; }
    if ((nx * LX + ny * LY) > 0) { nx = -nx; ny = -ny; } // n hướng về phía khuất sáng
    const mx = (ax + cx) / 2 * 0.5 + bx * 0.5, my = (ay + cy) / 2 * 0.5 + by * 0.5, W = wm * 0.62 + (ql > 6 ? Math.abs((bx - (ax + cx) / 2) * nx + (by - (ay + cy) / 2) * ny) * 0.5 : 0);
    // dải màu dựng sẵn theo màu (hệ toạ độ đơn vị), đặt bằng phép biến đổi lúc tô → không tạo gradient mới mỗi khung
    ctx.save(); ctx.transform(nx * W, ny * W, -ny * W, nx * W, mx, my); ctx.fillStyle = limbGrad(ctx, col); ctx.fill(); ctx.restore();
    if (cloth && CLOTH && HI) { ctx.fillStyle = CLOTH; ctx.fill(); if (WR > 0.1) dustFill(ctx, 0.62); } ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.stroke(); }
  const W0 = (sd * 0.86 > 0 ? LWP : LWM)[0]; ctx.strokeStyle = RIMS; ctx.lineWidth = HI ? 1.05 : 1.2; ctx.beginPath(); ctx.moveTo(LPX[0] + LNX[0] * W0 * sd * 0.86, LPY[0] + LNY[0] * W0 * sd * 0.86); side(ctx, sd, 0.86, false); ctx.stroke();
}
// hoạ tiết vải (sợi dệt + hạt nhiễu), dựng một lần, phủ mờ lên áo quần để không còn mặt nhựa trơn
let CLOTH = null, clothTried = false;
function clothPattern(ctx) {
  if (clothTried) return CLOTH; clothTried = true;
  try { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'); let sd = 7;
    const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 900; i++) { const x = rnd() * 48, y = rnd() * 48, d = rnd(); g.fillStyle = d < 0.5 ? 'rgba(0,0,0,' + (0.1 + d * 0.16).toFixed(3) + ')' : 'rgba(255,245,230,' + ((d - 0.5) * 0.06).toFixed(3) + ')'; g.fillRect(x, y, 1 + (rnd() < 0.3), 1); }
    g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 1; g.beginPath(); for (let i = -48; i < 96; i += 3) { g.moveTo(i, 0); g.lineTo(i + 48, 48); } g.stroke();
    g.strokeStyle = 'rgba(255,240,220,0.035)'; g.beginPath(); for (let i = -48; i < 96; i += 4) { g.moveTo(i, 48); g.lineTo(i + 48, 0); } g.stroke();
    const p = ctx.createPattern(c, 'repeat'); if (p && p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix([0.3, 0, 0, 0.3, 0, 0])); CLOTH = p || null; } catch (err) { CLOTH = null; }
  return CLOTH;
}
// hao mòn trận đấu (đợt 11): bụi đất bám dần, vết trầy, vải rách theo lượng máu đã mất (không máu me) – WR 0…1 đặt trong drawHuman
let WR = 0, DUST = null, dustTried = false;
function dustPattern(ctx) {
  if (dustTried) return DUST; dustTried = true;
  try { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 40; i++) { const x = rnd() * 64, y = rnd() * 64, r = 2 + rnd() * 5; const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'rgba(150,128,98,' + (0.12 + rnd() * 0.16).toFixed(2) + ')'); rg.addColorStop(1, 'rgba(150,128,98,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 700; i++) { const d = rnd(); g.fillStyle = d < 0.6 ? 'rgba(170,148,116,' + (0.2 + d * 0.4).toFixed(2) + ')' : 'rgba(60,46,32,' + (0.15 + (d - 0.6) * 0.5).toFixed(2) + ')'; g.fillRect(rnd() * 64, rnd() * 64, 1, 1); }
    const p = ctx.createPattern(c, 'repeat'); if (p && p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix([0.4, 0, 0, 0.4, 0, 0])); DUST = p || null; } catch (err) { DUST = null; }
  return DUST;
}
function dustFill(ctx, k) { if (WR < 0.1 || !HI || !DUST) return; const a = ctx.globalAlpha; ctx.globalAlpha = a * Math.min(0.85, (WR - 0.05) * k); ctx.fillStyle = DUST; ctx.fill(); ctx.globalAlpha = a; }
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
const TW = [-0.1, 12, 13.2, 0.08, 12.6, 14.6, 0.36, 10.2, 10, 0.64, 16.6, 14.8, 0.86, 16, 18, 1.04, 9.4, 12.6];
// thân người nặng ký: bụng nhô phía trước, eo dày; TWC trỏ tới bảng đang dùng cho nhân vật đang vẽ
const TWB = new Float64Array(18); let TWC = TW;
function torsoTable(b) { if (!b) return TW; for (let i = 0; i < 18; i++) TWB[i] = TW[i]; TWB[1] += 1.6 * b; TWB[4] += 2.6 * b; TWB[7] += 4.2 * b; TWB[8] += 1.4 * b; TWB[10] += 1.2 * b; TWB[5] += 0.8 * b; return TWB; }
function torsoPath(ctx, x0, y0, ux, uy, nx, ny, k) {
  if (k && k !== 1) { nx *= k; ny *= k; }
  ctx.beginPath(); ctx.moveTo(x0 + ux * TWC[0] + nx * TWC[1], y0 + uy * TWC[0] + ny * TWC[1]);
  for (let i = 3; i < 18; i += 3) { const ax = x0 + ux * TWC[i] + nx * TWC[i + 1], ay = y0 + uy * TWC[i] + ny * TWC[i + 1]; if (i < 15) { const j = i + 3, bx = x0 + ux * TWC[j] + nx * TWC[j + 1], by = y0 + uy * TWC[j] + ny * TWC[j + 1]; ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); } else ctx.lineTo(ax, ay); }
  // (đợt 14) đỉnh thân: xương đòn cong lên hõm cổ, chân cổ, rồi dốc cơ thang lõm xuống bả vai sau (không còn nắp vòm tròn như búp bê)
  ctx.quadraticCurveTo(x0 + ux * 1.1 + nx * 6.4, y0 + uy * 1.1 + ny * 6.4, x0 + ux * 1.15 + nx * 3, y0 + uy * 1.15 + ny * 3); ctx.lineTo(x0 + ux * 1.19 - nx * 3.6, y0 + uy * 1.19 - ny * 3.6);
  ctx.quadraticCurveTo(x0 + ux * 1.05 - nx * 6.8, y0 + uy * 1.05 - ny * 6.8, x0 + ux * TWC[15] - nx * TWC[17], y0 + uy * TWC[15] - ny * TWC[17]);
  for (let i = 12; i >= 0; i -= 3) { const ax = x0 + ux * TWC[i] - nx * TWC[i + 2], ay = y0 + uy * TWC[i] - ny * TWC[i + 2]; if (i > 0) { const j = i - 3, bx = x0 + ux * TWC[j] - nx * TWC[j + 2], by = y0 + uy * TWC[j] - ny * TWC[j + 2]; ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); } else ctx.lineTo(ax, ay); }
  ctx.closePath();
}

// ---------- bàn tay: nắm đấm có đốt ngón + ngón cái, hoặc xoè khi tung chiêu ----------
function hand(ctx, x, y, a, col, O, flat, open, kind, hw) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.lineJoin = 'round';
  const big = kind === 2 ? 1.2 : 1.07; ctx.scale(big, big);
  if (open) { openHand(ctx, col, O, flat, kind); ctx.restore(); return; }
  // nắm đấm: mu bàn tay dốc, bốn đốt ngón cuộn (gờ khớp), ngón cái ép ngang đốt giữa
  ctx.beginPath(); ctx.moveTo(-3.2, -4.2); ctx.quadraticCurveTo(1.6, -5.6, 5.6, -4.8); ctx.quadraticCurveTo(8, -4.6, 8.6, -2.6); ctx.quadraticCurveTo(9.2, -1.4, 8.7, -0.2); ctx.quadraticCurveTo(9.3, 1, 8.6, 2.2); ctx.quadraticCurveTo(8.6, 4.4, 6.4, 4.8); ctx.quadraticCurveTo(2, 5.4, -2.4, 4.2); ctx.quadraticCurveTo(-4.2, 0, -3.2, -4.2); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1; ctx.stroke();
  if (open) { ctx.lineCap = 'round'; for (let i = 0; i < 4; i++) { const yy = -3 + i * 2.2; ctx.strokeStyle = O; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(7, yy); ctx.lineTo(12.4 - Math.abs(i - 1.5), yy + (i - 1.5) * 0.7); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke(); } }
  if (!flat) {
    ctx.fillStyle = kind === 2 ? 'rgba(6,4,10,0.34)' : 'rgba(40,14,10,0.26)'; ctx.beginPath(); ctx.moveTo(-2.6, 1.2); ctx.quadraticCurveTo(3, 2.4, 8.8, 1.2); ctx.quadraticCurveTo(8.6, 4.4, 6.4, 4.8); ctx.quadraticCurveTo(2, 5.4, -2.4, 4.2); ctx.closePath(); ctx.fill(); // mặt dưới khuất sáng
    if (HI) { ctx.strokeStyle = kind === 2 ? 'rgba(10,8,16,0.55)' : 'rgba(40,16,10,0.42)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (const yy of LA0_paint) { ctx.moveTo(open ? 6.6 : 5.6, yy); ctx.lineTo(open ? 8 : 8.6, yy + 0.2); }
    if (kind === 2) { ctx.moveTo(0.6, -4.6); ctx.quadraticCurveTo(1.8, 0, 0.6, 4.4); ctx.moveTo(3.2, -4.8); ctx.quadraticCurveTo(4.4, 0, 3.2, 4.6); } // phiến găng sắt
    else if (kind === 1) { ctx.moveTo(-2.2, -2.6); ctx.quadraticCurveTo(1.2, -1.6, 4.4, -2.2); } // đường chỉ găng da
    else { ctx.moveTo(-1.6, -3.4); ctx.quadraticCurveTo(1.6, -4.2, 4.6, -3.8); } // gân mu bàn tay
    ctx.stroke(); }
    ctx.fillStyle = kind === 2 ? 'rgba(255,250,235,0.36)' : kind === 1 ? 'rgba(255,235,210,0.14)' : 'rgba(255,236,215,0.2)'; ctx.beginPath(); ctx.ellipse(6.4, -3.2, 1.8, 0.9, 0.2, 0, 7); ctx.fill(); // gờ khớp đốt ngón bắt sáng
    ctx.fillStyle = tone(col, kind ? -0.14 : -0.1); ctx.strokeStyle = kind === 2 ? 'rgba(10,8,16,0.5)' : 'rgba(40,16,10,0.4)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-0.4, -4.4); ctx.quadraticCurveTo(3.6, -5.6, 6.4, -2.4); ctx.quadraticCurveTo(4.2, -2, 1.2, -2.6); ctx.closePath(); ctx.fill(); ctx.stroke(); // ngón cái
    if (kind === 2) { ctx.fillStyle = 'rgba(255,250,235,0.5)'; ctx.beginPath(); ctx.arc(5.6, -3.6, 0.7, 0, 7); ctx.arc(5.6, 3.6, 0.7, 0, 7); ctx.fill(); } }
  // nắm cán (đợt 13): ngón cái vòng qua mặt cán phía lưỡi, đầu ngón tì lên đốt giữa ngón trỏ – đọc rõ "bàn tay ôm cán" chứ không phải nắm đấm rỗng
  if (hw != null && !open) { let lt = hw - a; lt -= 2 * Math.PI * Math.round(lt / (2 * Math.PI));
    if (lt < -0.45 && lt > -2.7) { const cx = Math.cos(lt), cy = Math.sin(lt), tx = GPX + cx * 3.6, ty = GPY + cy * 3.6 - 0.4, bx = 0.6, by = -3.2, mx = (bx + tx) / 2 - 0.4, my = Math.min(by, ty) - 1.1;
      ctx.lineCap = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 4.1; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
      ctx.strokeStyle = flat ? col : tone(col, kind ? -0.05 : 0.04); ctx.lineWidth = 2.7; ctx.stroke();
      if (!flat && HI) { ctx.fillStyle = kind === 2 ? 'rgba(255,250,235,0.45)' : kind ? 'rgba(255,235,210,0.18)' : 'rgba(255,236,220,0.5)'; ctx.beginPath(); ctx.ellipse(tx - cx * 0.6, ty - cy * 0.6 - 0.3, 0.9, 0.55, lt, 0, 7); ctx.fill(); } } }
  ctx.restore();
}
// bàn tay xoè khi tung chiêu (đợt 11): cổ tay ngửa ra sau, lòng bàn tay đẩy về trước; bốn ngón hai đốt hơi cong, xoè nhẹ, ngón út ngắn; ngón cái dang ra – vẽ ngón xa trước (tối) rồi ngón gần
const OH_A = [-0.36, -0.12, 0.1, 0.32], OH_L = [7.2, 8.8, 8.4, 6.4];
function openHand(ctx, col, O, flat, kind) {
  const dA = -1.05, kx = Math.cos(dA) * 7.2, ky = Math.sin(dA) * 7.2, px = -Math.sin(dA), py = Math.cos(dA); // khớp đốt ngón (giữa), pháp tuyến bề ngang bàn tay
  const sh = flat ? col : tone(col, kind === 2 ? -0.22 : -0.2), dk = kind === 2 ? 'rgba(6,4,10,0.5)' : 'rgba(46,16,10,0.42)';
  // ngón (từ út → trỏ: út ở phía sau/xa)
  for (let i = 3; i >= 0; i--) { const a = dA + OH_A[i], L = OH_L[i], bx = kx + px * (i - 1.5) * 2.1 * -1, by = ky + py * (i - 1.5) * 2.1 * -1, a2 = a + 0.22, m1 = L * 0.55,
      mx = bx + Math.cos(a) * m1, my = by + Math.sin(a) * m1, tx = mx + Math.cos(a2) * (L - m1), ty = my + Math.sin(a2) * (L - m1), w = i === 3 ? 1.35 : 1.6;
    ctx.lineCap = 'round'; ctx.strokeStyle = O; ctx.lineWidth = w * 2 + 1.3; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = i >= 2 ? sh : col; ctx.lineWidth = w * 2; ctx.stroke(); ctx.lineWidth = w * 1.5; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke();
    if (!flat && HI) { ctx.strokeStyle = dk; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(mx + Math.cos(a + 1.57) * w, my + Math.sin(a + 1.57) * w); ctx.lineTo(mx - Math.cos(a + 1.57) * w * 0.4, my - Math.sin(a + 1.57) * w * 0.4); ctx.stroke(); // nếp đốt
      if (!kind) { ctx.fillStyle = 'rgba(255,236,220,0.45)'; ctx.beginPath(); ctx.ellipse(tx - Math.cos(a2) * 0.9, ty - Math.sin(a2) * 0.9, 0.9, 0.6, a2, 0, 7); ctx.fill(); } } } // móng
  // lòng/mu bàn tay: khối thang từ cổ tay tới hàng đốt ngón
  ctx.beginPath(); ctx.moveTo(-2.6, -3.6); ctx.lineTo(kx - px * 4.6, ky - py * 4.6); ctx.quadraticCurveTo(kx + Math.cos(dA) * 1.4, ky + Math.sin(dA) * 1.4, kx + px * 4.2, ky + py * 4.2); ctx.quadraticCurveTo(4.4, 3.4, 1.6, 4.2); ctx.quadraticCurveTo(-2.6, 4, -3.4, 0.6); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1; ctx.stroke();
  if (!flat) { ctx.fillStyle = kind === 2 ? 'rgba(6,4,10,0.3)' : 'rgba(40,14,10,0.22)'; ctx.beginPath(); ctx.moveTo(-2.8, 0.6); ctx.quadraticCurveTo(2, 0, kx + px * 4.2, ky + py * 4.2); ctx.quadraticCurveTo(4.4, 3.4, 1.6, 4.2); ctx.quadraticCurveTo(-2.6, 4, -2.8, 0.6); ctx.fill(); // gò bàn tay khuất
    if (HI) { ctx.strokeStyle = dk; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(kx - px * 3.6, ky - py * 3.6); ctx.quadraticCurveTo(kx + Math.cos(dA) * 0.6, ky + Math.sin(dA) * 0.6, kx + px * 3.4, ky + py * 3.4); ctx.stroke(); } } // nếp hàng đốt ngón
  // ngón cái: dang về trước–xuống, hai đốt
  { const a = dA + 0.95, bx = 1.6, by = 2.2, m = 3.4, mx = bx + Math.cos(a) * m, my = by + Math.sin(a) * m, a2 = a - 0.35, tx = mx + Math.cos(a2) * 3.4, ty = my + Math.sin(a2) * 3.4;
    ctx.strokeStyle = O; ctx.lineWidth = 4.8; ctx.beginPath(); ctx.moveTo(bx - 1, by - 1); ctx.lineTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.stroke();
    if (!flat && HI) { ctx.strokeStyle = dk; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(bx + 0.6, by + 1.6); ctx.quadraticCurveTo(mx - 0.4, my + 1, tx, ty + 0.8); ctx.stroke(); } }
}
// bàn tay nắm cán: xoay cổ tay để các ngón quấn vuông góc với cán (ngón cái phía lưỡi), giới hạn ±32° quanh hướng cẳng tay (độ lệch cổ tay thật)
function gripA(fa, wDeg) { let d = Math.PI - wDeg * R - fa; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); if (Math.abs(d) > Math.PI / 2) { d += Math.PI; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); } return fa + Math.max(-0.56, Math.min(0.56, d)); }
// đợt 13 – nắm cán như người thật: cán chạy CHÉO lòng bàn tay (gốc ngón trỏ → mô út), nên trục bàn tay lệch với cán 40°–100° (cầm xuôi: lưỡi phía ngón cái)
// hoặc −140°…−75° (cầm ngược: lưỡi ra phía ngón út). Cổ tay chỉ gập/nghiêng tối đa ±34° so với cẳng tay → không bao giờ "gãy cổ tay".
// Điểm khớp tay trong tư thế (J[8], J[12]) là TÂM NẮM (chỗ cán xuyên qua nắm tay); cổ tay lùi lại GPX dọc trục bàn tay → cẳng tay vẽ tới cổ tay.
const GPX = 4.7, GPY = 0.5; let WPX = 0, WPY = 0;
function wristA(fa, wDeg) { const be = Math.atan2(Math.cos(wDeg * R), Math.sin(wDeg * R)), P2 = 2 * Math.PI; let ps = fa - be; ps -= P2 * Math.round(ps / P2);
  const tg = ps > -0.4 ? Math.max(0.7, Math.min(1.75, ps)) : Math.max(-2.45, Math.min(-1.31, ps)); let b = be + tg - fa; b -= P2 * Math.round(b / P2); return fa + Math.max(-0.6, Math.min(0.6, b)); }
function wristAt(x, y, a, kind) { const k = kind === 2 ? 1.2 : 1.07; WPX = x - (Math.cos(a) * GPX - Math.sin(a) * GPY) * k; WPY = y - (Math.sin(a) * GPX + Math.cos(a) * GPY) * k; }
// tay xa (phía sau cán): lòng bàn tay khuất sau cán, các đầu ngón cuộn vòng qua mặt cán hướng về người xem → vẽ SAU vũ khí, chỉ phần ngón đè lên cán
function fingerWrap(ctx, x, y, a, wDeg, col, O, flat, kind) {
  const u = Math.atan2(Math.cos(wDeg * R), Math.sin(wDeg * R)), k = kind === 2 ? 1.2 : 1.07; ctx.save(); ctx.translate(x, y); ctx.rotate(u); ctx.scale(k, k);
  // hệ toạ độ cán: +x dọc cán về phía lưỡi; bốn đốt ngón giữa xếp dọc cán, mỗi đốt là một dải cong ngang cán
  const sd = Math.sin(a - u) >= 0 ? 1 : -1; // phía mu bàn tay (cổ tay) so với cán
  ctx.beginPath(); ctx.moveTo(-4.4, -1.6 * sd); ctx.quadraticCurveTo(-4.6, 2.4 * sd, -2.6, 2.9 * sd); ctx.lineTo(3, 2.9 * sd); ctx.quadraticCurveTo(4.8, 2.4 * sd, 4.4, -1.6 * sd); ctx.quadraticCurveTo(0, -2.6 * sd, -4.4, -1.6 * sd); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 0.9; ctx.stroke();
  if (!flat) { ctx.strokeStyle = kind === 2 ? 'rgba(6,4,10,0.5)' : 'rgba(40,14,10,0.42)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (const xx of LA1_paint) { ctx.moveTo(xx, -1.9 * sd); ctx.quadraticCurveTo(xx + 0.3, 0.6 * sd, xx, 2.8 * sd); } ctx.stroke();
    if (!kind) { ctx.fillStyle = 'rgba(255,232,214,0.32)'; ctx.beginPath(); for (const xx of LA2_paint) ctx.ellipse(xx, 2.1 * sd, 0.7, 0.5, 0, 0, 7); ctx.fill(); } }
  ctx.restore(); }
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
// khăn choàng (đợt 11): vải nặng mô phỏng verlet trong toạ độ nhân vật, có QUÁN TÍNH THẾ GIỚI (thân chạy → khăn ở lại phía sau rồi bị kéo theo),
// trọng lực thật, cản gió, gió nhẹ; va chạm với lưng/đầu (khăn không bao giờ cuộn qua đầu hay xuyên ngực) – lúc đứng yên rủ xuống sau lưng
const SC_N = 8, SC_L = 4.9;
function scarfStep(v, f, ax, ay, time, dux, duy, bw) {
  const n = SC_N, Lk = SC_L, sc = f.sc || 1, fc = f.face || 1, wx = (f.rx != null ? f.rx : f.x || 0), wy = (f.ry != null ? f.ry : f.y || 0);
  let S = v.sc; if (!S || !S.p || S.p.length !== n * 2) { S = v.sc = { p: new Float32Array(n * 2), q: new Float32Array(n * 2), t: time, wx, wy, fc }; for (let i = 0; i < n; i++) { S.p[i * 2] = S.q[i * 2] = ax - i * Lk * 0.35; S.p[i * 2 + 1] = S.q[i * 2 + 1] = ay + i * Lk * 0.93; } }
  let dt = time - S.t; S.t = time; if (!(dt > 0)) { S.p[0] = ax; S.p[1] = ay; return S; } dt = Math.min(0.033, dt);
  // dịch chuyển gốc toạ độ của nhân vật trong thế giới → điểm khăn lùi lại tương ứng (toạ độ cục bộ đã lật theo hướng nhìn)
  let mx = (wx - S.wx) * fc / sc, my = (wy - S.wy) / sc; S.wx = wx; S.wy = wy;
  if (S.fc !== fc) { S.fc = fc; mx = 0; } // quay người: khăn giữ phía sau lưng (toạ độ cục bộ đã lật theo thân) – không quét xuyên ngực
  if (Math.abs(mx) > 60 || Math.abs(my) > 60) { mx = 0; my = 0; } // dịch chuyển tức thời (dịch chỗ, hồi sinh) → bỏ qua
  // thân đang xoay cả người (lộn nhào, bị hất xoay): khăn giữ hướng trong thế giới → quay ngược điểm khăn quanh điểm buộc, trọng lực/đà đổi sang hệ thân
  const rr = v.sm ? ((v.dp || v.p)[12] || 0) : 0, rd = wrapA(rr - (S.r || 0)); S.r = rr; let gx = 0, gy = 1;
  if (rr) { const a = -rr * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a); gx = -sn; gy = c; const t0 = mx; mx = c * t0 - sn * my; my = sn * t0 + c * my;
    if (Math.abs(rd) > 0.01 && Math.abs(rd) < 90) { const b = -rd * Math.PI / 180, cb = Math.cos(b), sb = Math.sin(b); for (let i = 1; i < n; i++) { const k = i * 2;
      let dx = S.p[k] - ax, dy = S.p[k + 1] - ay; S.p[k] = ax + cb * dx - sb * dy; S.p[k + 1] = ay + sb * dx + cb * dy;
      dx = S.q[k] - ax; dy = S.q[k + 1] - ay; S.q[k] = ax + cb * dx - sb * dy; S.q[k + 1] = ay + sb * dx + cb * dy; } } }
  const g = 980 * dt * dt, br = Math.sin(time * 1.7 + (v.seed || 0)) * 0.5 + 0.5, wind = (-30 - br * 40) * dt * dt;
  for (let i = 1; i < n; i++) { const k = i * 2, x = S.p[k] - mx, y = S.p[k + 1] - my, qx = S.q[k] - mx, qy = S.q[k + 1] - my;
    const vx = Math.max(-9, Math.min(9, (x - qx) * 0.965)), vy = Math.max(-9, Math.min(9, (y - qy) * 0.965)); S.q[k] = x; S.q[k + 1] = y;
    S.p[k] = x + vx + wind * (0.6 + i / n) + Math.sin(time * 6.3 + i * 1.1) * 18 * dt * dt * (i / n); S.p[k + 1] = y + vy + g * gy; if (gx) S.p[k] += g * gx; }
  S.p[0] = ax; S.p[1] = ay;
  for (let i = 2; i < n; i++) { const a = (i - 1) * 2, z = (i - 2) * 2, b = i * 2; S.p[b] += (S.p[a] * 2 - S.p[z] - S.p[b]) * 0.1; S.p[b + 1] += (S.p[a + 1] * 2 - S.p[z + 1] - S.p[b + 1]) * 0.1; } // độ cứng uốn nhẹ: vải dày không gập ngược
  for (let it = 0; it < 2; it++) for (let i = 1; i < n; i++) { const a = (i - 1) * 2, b = i * 2; let dx = S.p[b] - S.p[a], dy = S.p[b + 1] - S.p[a + 1]; const d = Math.hypot(dx, dy) || 0.01; S.p[b] = S.p[a] + dx / d * Lk; S.p[b + 1] = S.p[a + 1] + dy / d * Lk;
    // va chạm: khăn luôn ở sau mặt phẳng gáy–lưng (tường sau điểm buộc, nghiêng theo thân) và không vượt lên trên điểm buộc → không cuộn qua đầu, không xuyên ngực
    const lx = S.p[b] - ax, ly = S.p[b + 1] - ay, wx = -2.5 - Math.max(0, Math.min(1, (ly + 4) / 10)) * 7.5 * bw + dux * ly * 0.5; if (ly < -3) S.p[b + 1] = ay - 3; if (ly > -6 && ly < 46 && lx > wx) S.p[b] = ax + wx; }
  return S;
}
let CSW = 0, CSL = 0, CRA = 0, CRC = 1, CRS = 0, CRX = 0, CRY = 0;
// điểm tự do của áo choàng xoay quanh hông theo độ trễ CRA (rad) – vải đi sau thân khi lộn người
function crx(x, y) { return CRA ? CRX + CRC * (x - CRX) - CRS * (y - CRY) : x; }
function cry(x, y) { return CRA ? CRY + CRS * (x - CRX) + CRC * (y - CRY) : y; }
// lò xo vải chung (vạt áo, áo choàng, đuôi đai, đuôi khăn trán): độ lệch theo quán tính hông trong thế giới, tắt dần – thay cho sin cứng
function clothSpring(v, f, time) {
  const sc = f.sc || 1, fc = f.face || 1, X = (f.rx != null ? f.rx : f.x || 0), Y = (f.ry != null ? f.ry : f.y || 0); let C = v.cs;
  if (!C || Math.abs(time - C.t) > 0.25) C = v.cs = { x: X, y: Y, a: 0, av: 0, b: 0, bv: 0, t: time, out: 0, lift: 0 };
  const dt = Math.min(0.05, time - C.t); if (dt > 0) { const vx = (X - C.x) / dt * fc / sc, vy = (Y - C.y) / dt / sc, ta = Math.max(-22, Math.min(22, -vx * 0.045)), tb = Math.max(-10, Math.min(14, -vy * 0.02));
    const r = v.sm ? (v.dp || v.p)[12] || 0 : 0, w = v.sm ? wrapA(r - (C.r || 0)) / dt : 0, lt = Math.max(-26, Math.min(26, w * 0.02)); C.r = r; // lộn nhào: vạt áo choàng trễ sau chiều xoay
    C.rl = (C.rl || 0) + (lt - (C.rl || 0)) * (1 - Math.exp(-dt * (v.sm ? 14 : 8)));
    C.av += ((ta - C.a) * 60 - C.av * 6) * dt; C.a += C.av * dt; C.bv += ((tb - C.b) * 50 - C.bv * 6) * dt; C.b += C.bv * dt; C.x = X; C.y = Y; C.t = time; }
  C.out = Math.max(-24, Math.min(24, C.a)); C.lift = Math.max(-10, Math.min(14, C.b)); C.lag = Math.abs(C.rl || 0) > 0.3 ? -(C.rl || 0) * R : 0; return C;
}
const SCL = new Float32Array(SC_N * 2), SCR = new Float32Array(SC_N * 2);
function drawScarf(ctx, S, c, O, flat) {
  // dải vải dệt dày: rộng ở gốc, thon nhẹ, xoắn (bề rộng co lại ở chỗ vải lật mặt), đuôi tua sợi; mặt trong tối hơn, nếp gấp dọc
  const P = S.p, n = SC_N;
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = P[b * 2] - P[a * 2], dy = P[b * 2 + 1] - P[a * 2 + 1], l = Math.hypot(dx, dy) || 1, tw = 0.62 + 0.38 * Math.abs(Math.cos(i * 0.9 + (P[(n - 1) * 2] - P[0]) * 0.05)), w = (4.4 - i * 0.16) * tw;
    SCL[i * 2] = P[i * 2] - dy / l * w; SCL[i * 2 + 1] = P[i * 2 + 1] + dx / l * w; SCR[i * 2] = P[i * 2] + dy / l * w; SCR[i * 2 + 1] = P[i * 2 + 1] - dx / l * w; }
  ctx.beginPath(); ctx.moveTo(SCL[0], SCL[1]); for (let i = 1; i < n; i++) ctx.quadraticCurveTo(SCL[i * 2 - 2] * 0.5 + SCL[i * 2] * 0.5, SCL[i * 2 - 1] * 0.5 + SCL[i * 2 + 1] * 0.5, SCL[i * 2], SCL[i * 2 + 1]);
  const ex = P[(n - 1) * 2], ey = P[(n - 1) * 2 + 1], px = P[(n - 2) * 2], py = P[(n - 2) * 2 + 1], tx = (ex - px) / SC_L, ty = (ey - py) / SC_L;
  // đầu khăn cắt ngang hơi lệch + tua sợi ngắn
  ctx.lineTo(SCL[(n - 1) * 2] + tx * 1.6, SCL[(n - 1) * 2 + 1] + ty * 1.6); ctx.lineTo(SCR[(n - 1) * 2] + tx * 0.6, SCR[(n - 1) * 2 + 1] + ty * 0.6);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(SCR[i * 2], SCR[i * 2 + 1]); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = c; ctx.fill();
  if (flat) return;
  if (HI && CLOTH) { ctx.fillStyle = CLOTH; ctx.fill(); }
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(SCR[0] * 0.7 + P[0] * 0.3, SCR[1] * 0.7 + P[1] * 0.3); for (let i = 1; i < n; i++) ctx.lineTo(SCR[i * 2] * 0.7 + P[i * 2] * 0.3, SCR[i * 2 + 1] * 0.7 + P[i * 2 + 1] * 0.3); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(P[2], P[3]); for (let i = 2; i < n; i++) ctx.lineTo(P[i * 2] + (SCL[i * 2] - P[i * 2]) * 0.2, P[i * 2 + 1] + (SCL[i * 2 + 1] - P[i * 2 + 1]) * 0.2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,225,0.14)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(SCL[0] * 0.75 + P[0] * 0.25, SCL[1] * 0.75 + P[1] * 0.25); for (let i = 1; i < n; i++) ctx.lineTo(SCL[i * 2] * 0.75 + P[i * 2] * 0.25, SCL[i * 2 + 1] * 0.75 + P[i * 2 + 1] * 0.25); ctx.stroke();
  if (HI) { ctx.strokeStyle = c; ctx.lineWidth = 0.7; ctx.beginPath(); const bx = SCL[(n - 1) * 2] + tx * 1.4, by = SCL[(n - 1) * 2 + 1] + ty * 1.4, cx = SCR[(n - 1) * 2] + tx * 0.5, cy = SCR[(n - 1) * 2 + 1] + ty * 0.5;
    for (let k = 0; k < 7; k++) { const u = (k + 0.5) / 7, x = bx + (cx - bx) * u, y = by + (cy - by) * u, L = 1.1 + ((k * 7) % 3) * 0.35; ctx.moveTo(x, y); ctx.lineTo(x + tx * L + ty * 0.4, y + ty * L - tx * 0.4); } ctx.stroke(); }
}
// ---------- vũ khí ---------- (vẽ trong wpn.js: tỉ lệ & chất liệu thật)
import { drawWeapon, drawShield, WV, tipOut, gripOf } from './wpn.js';
export { drawWeapon };
function poly(ctx, P, n) { ctx.beginPath(); ctx.moveTo(P[0], P[1]); for (let i = 2; i < (n || P.length); i += 2) ctx.lineTo(P[i], P[i + 1]); ctx.closePath(); }

// ---------- quần áo, đầu ----------
// ---------- tóc thật (đợt 9): khối tóc theo hộp sọ, mép tóc thành lọn không đều, chân tóc mềm, sợi chải theo hướng, bóng tóc theo nguồn sáng ----------
// hộp sọ ≈ đường tròn tâm (HCX, HCY) bán kính HR (toạ độ đầu, mặt nhìn về +x); góc canvas (y xuống): trán ≈ -0.7, đỉnh -π/2, sau gáy -π
const HCX = -1.2, HCY = -2.6, HR = 12.3;
// đường chân tóc phía mặt (trán → thái dương → tóc mai → vòng trên tai → gáy)
const HL_STD = [8.9, -9.5, 6.7, -8.1, 4.6, -7.1, 3.7, -4.6, 3.5, -1.4, 3.1, 0.6, 2.0, 0.4, 1.0, -1.7, -1.5, -3.0, -4.3, -2.6, -5.5, 1.4, -6.5, 5.8, -8.4, 7.4];
// chân tóc cao (tóc vuốt ngược / búi): trán rộng hơn, mai ngắn
const HL_BACK = [8.4, -10.4, 6.2, -8.9, 4.2, -7.8, 3.2, -4.8, 3.0, -1.4, 2.4, 0.9, 1.2, 0.8, 0.5, -1.6, -1.5, -3.0, -4.3, -2.6, -5.5, 1.4, -6.5, 5.8, -8.4, 7.4];
let HGX = 1, HGY = -0.6; // hướng sáng trong hệ toạ độ đầu (drawHuman đặt)
const hrn = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
const hpt = (a, r) => [HCX + Math.cos(a) * r, HCY + Math.sin(a) * r];
// mép ngoài khối tóc: từ góc a0 (trán) vòng qua đỉnh tới a1 (gáy); prof(u) = độ dày tóc; bump = độ lởm chởm của lọn; skew = lọn ngả theo chiều chải
function hOuter(ctx, prof, a0, a1, n, seed, bump, skew) {
  for (let i = 0; i <= n; i++) { const u = i / n, a = a0 + (a1 - a0) * u, r = HR + prof(u) + (i && i < n ? (hrn(i, seed) - 0.5) * bump * 0.6 : 0), p = hpt(a, r);
    if (!i) { ctx.lineTo(p[0], p[1]); continue; }
    const am = a0 + (a1 - a0) * (u - 0.5 / n) + skew, rm = HR + prof(u - 0.5 / n) + bump * (0.35 + 0.65 * hrn(i + 7, seed)), q = hpt(am, rm); ctx.quadraticCurveTo(q[0], q[1], p[0], p[1]); }
}
// chân tóc: đi ngược từ gáy về trán (làm mềm bằng trung điểm)
function hLine(ctx, P) { const n = P.length; ctx.lineTo(P[n - 2], P[n - 1]); for (let i = n - 2; i >= 4; i -= 2) { ctx.quadraticCurveTo(P[i - 2], P[i - 1], (P[i - 2] + P[i - 4]) / 2, (P[i - 1] + P[i - 3]) / 2); } ctx.lineTo(P[0], P[1]); }
// một lọn tóc thon (gốc rộng w, đuôi nhọn), uốn qua điểm (cx, cy)
function hLock(ctx, x0, y0, cx, cy, x1, y1, w) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w;
  ctx.moveTo(x0 + nx, y0 + ny); ctx.quadraticCurveTo(cx + nx * 0.55, cy + ny * 0.55, x1, y1); ctx.quadraticCurveTo(cx - nx * 0.55, cy - ny * 0.55, x0 - nx, y0 - ny); ctx.closePath(); }
// đuôi tóc mềm (đuôi ngựa, tóc dài, bím, bờm): chuỗi điểm rủ theo trọng lực, lệch theo quán tính đầu (sw, rad)
const TP = new Float64Array(24);
function hTail(n, x0, y0, a0, seg, sw, curl) { let x = x0, y = y0, a = a0; TP[0] = x; TP[1] = y;
  for (let i = 1; i <= n; i++) { const k = i / n; a += (curl || 0) / n + sw * (0.35 + k) / n * 1.6; a += (0 - a) * 0.18 * k; x += Math.sin(a) * seg; y += Math.cos(a) * seg; TP[i * 2] = x; TP[i * 2 + 1] = y; } }
function hTailPath(ctx, n, w0, w1, tip) { // dải thon theo TP, nửa bề rộng w0 → w1, đầu nhọn tip
  const L = [], R = [];
  for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = TP[b * 2] - TP[a * 2], dy = TP[b * 2 + 1] - TP[a * 2 + 1], l = Math.hypot(dx, dy) || 1, w = w0 + (w1 - w0) * Math.pow(i / n, 0.8);
    L.push(TP[i * 2] - dy / l * w, TP[i * 2 + 1] + dx / l * w); R.push(TP[i * 2] + dy / l * w, TP[i * 2 + 1] - dx / l * w); }
  ctx.moveTo(L[0], L[1]); for (let i = 1; i <= n; i++) ctx.quadraticCurveTo(L[i * 2 - 2], L[i * 2 - 1], (L[i * 2 - 2] + L[i * 2]) / 2, (L[i * 2 - 1] + L[i * 2 + 1]) / 2);
  const ex = TP[n * 2], ey = TP[n * 2 + 1], dx = ex - TP[n * 2 - 2], dy = ey - TP[n * 2 - 1]; ctx.lineTo(L[n * 2], L[n * 2 + 1]); ctx.lineTo(ex + dx * (tip || 0.6), ey + dy * (tip || 0.6)); ctx.lineTo(R[n * 2], R[n * 2 + 1]);
  for (let i = n - 1; i >= 0; i--) ctx.quadraticCurveTo(R[i * 2 + 2], R[i * 2 + 3], (R[i * 2 + 2] + R[i * 2]) / 2, (R[i * 2 + 3] + R[i * 2 + 1]) / 2);
  ctx.lineTo(R[0], R[1]); ctx.closePath(); }
// sợi trong đuôi tóc (song song đường giữa, lệch ngang)
function hTailStrands(ctx, n, w0, w1, k) { for (const o of k) { ctx.moveTo(TP[0] + o * w0 * 0.3, TP[1]); for (let i = 1; i <= n; i++) { const a = Math.max(0, i - 1), dx = TP[i * 2] - TP[a * 2], dy = TP[i * 2 + 1] - TP[a * 2 + 1], l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * i / n) * o; ctx.lineTo(TP[i * 2] - dy / l * w, TP[i * 2 + 1] + dx / l * w); } } }
const HSTY = {}; // hồ sơ độ dày theo kiểu
const prof = (top, front, back, nape) => (u) => { const m = u < 0.3 ? front + (top - front) * (u / 0.3) : u < 0.7 ? top + (back - top) * ((u - 0.3) / 0.4) : back + (nape - back) * ((u - 0.7) / 0.3); return m; };
HSTY.short = { p: prof(1.9, 1.5, 1.5, 0.7), b: 0.7, sk: 0.03, n: 16, hl: HL_STD, fl: 'back' };
HSTY.spiky = { p: prof(3.2, 2.6, 2.4, 0.9), b: 1.6, sk: 0.09, n: 15, hl: HL_STD, fl: 'up', fringe: 1 };     // tóc rối ngắn (lọn so le, không chĩa nhọn)
HSTY.wild = { p: prof(4.4, 3.4, 4.2, 3.2), b: 2.6, sk: 0.12, n: 15, hl: HL_STD, fl: 'back', fringe: 2 };
HSTY.curly = { p: prof(4.6, 3.8, 4.4, 2.2), b: 2.4, sk: 0, n: 18, hl: HL_STD, fl: 'curl' };
HSTY.topknot = { p: prof(1.2, 1.0, 1.1, 0.5), b: 0, sk: 0, n: 12, hl: HL_BACK, fl: 'knot' };
HSTY.tied = { p: prof(1.5, 1.2, 1.4, 0.6), b: 0.2, sk: 0, n: 12, hl: HL_BACK, fl: 'back' };
HSTY.ponytail = { p: prof(1.4, 1.1, 1.4, 0.6), b: 0.2, sk: 0, n: 12, hl: HL_BACK, fl: 'pony' };
HSTY.bun = { p: prof(1.3, 1.1, 1.4, 0.8), b: 0.2, sk: 0, n: 12, hl: HL_BACK, fl: 'back' };
HSTY.braid = { p: prof(1.4, 1.1, 1.4, 0.7), b: 0.2, sk: 0, n: 12, hl: HL_BACK, fl: 'back' };
HSTY.long = { p: prof(2.4, 2.0, 2.6, 2.4), b: 0.6, sk: 0.03, n: 14, hl: HL_STD, fl: 'back' };
HSTY.swept = { p: prof(3.0, 2.6, 2.6, 1.8), b: 0.8, sk: 0.06, n: 14, hl: HL_BACK, fl: 'back' };
HSTY.dreads = { p: prof(2.4, 2.0, 2.4, 1.4), b: 1.2, sk: 0, n: 14, hl: HL_BACK, fl: 'back' };
HSTY.undercut = { p: prof(3.4, 2.8, 2.4, 0), b: 0.7, sk: 0.05, n: 13, hl: HL_BACK, fl: 'back', top: 1 }; // chỉ phần đỉnh, hai bên cạo
HSTY.mohawk = { p: prof(4.6, 2.2, 3.6, 0.4), b: 1.4, sk: 0.1, n: 14, hl: HL_BACK, fl: 'back', top: 2 };    // dải tóc giữa thấp, chải ngược
const HGRD = new Map();
// phần cạo sát / chân tóc lún phún: lớp màu tóc mờ trên da theo đường chân tóc
function hShadow(ctx, c, a, hl) { ctx.fillStyle = rgba(c, a); ctx.beginPath(); ctx.moveTo(hl[0], hl[1]); hOuter(ctx, () => 0.15, -0.72, -3.95, 8, 1, 0, 0); hLine(ctx, hl); ctx.closePath(); ctx.fill(); }
function drawHair(ctx, look, hx, hy, sw, t, flat, part) {
  if (!part) part = 3; // 1: phần sau đầu (đuôi, búi sau, lọn tết – động), 2: khối tóc chính (tĩnh, đệm được), 3: cả hai
  const c0 = hairTone(look.hairC || '#2a2030'), c = c0.length === 4 ? '#ffffff' : c0, st = look.hair;
  ctx.save(); ctx.translate(hx, hy); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const OLH = flat ? OL : rgba(mix(c, '#0a0608', 0.66), 0.9);
  if (st === 'bald' || st === 'shaved') { if (!(part & 2)) { ctx.restore(); return; }
    if (!flat && HI) { if (st === 'shaved') hShadow(ctx, c, 0.32, HL_BACK);
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,240,225,0.12)'; ctx.beginPath(); ctx.ellipse(HCX + HGX * 6.2, HCY - 8 + HGY * 2, 5.4, 2.4, 0.3 + HGX * 0.1, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore(); return; }
  const S = HSTY[st] || HSTY.short;
  // phần sau đầu: đuôi/búi/tóc dài vẽ trước (nằm sau khối tóc chính)
  const sway = Math.max(-1.2, Math.min(1.2, sw || 0));
  let tailN = 0; if (part & 1) {
  if (st === 'long') { hTail(5, -9.6, -6, -0.3, 6.4, sway, -0.1); tailN = 5; }
  else if (st === 'wild') { hTail(4, -10.4, -4, -0.5, 5.4, sway, -0.1); tailN = 4; }
  else if (st === 'tied') { hTail(4, -12.6, -6.2, -0.75, 4.6, sway, 0.45); tailN = 4; }
  else if (st === 'ponytail') { hTail(5, -11.8, -11.4, -0.95, 5.6, sway, 0.75); tailN = 5; }
  else if (st === 'braid') { hTail(5, -12, -2.6, -0.16, 5.2, sway * 0.7, 0); tailN = 5; } }
  const fillG = () => { if (flat) return c0 === '#fff' ? '#fff' : c; const key = c + LKEY; let g = HGRD.get(key); if (!g) { if (HGRD.size > 120) HGRD.clear(); g = ctx.createLinearGradient(1, 0, -1, 0);
      g.addColorStop(0, lt(c, 0.16)); g.addColorStop(0.3, c); g.addColorStop(0.62, lt(c, -0.3)); g.addColorStop(1, lt(c, -0.5)); HGRD.set(key, g); } return g; };
  const paint = () => { if (flat) { ctx.fillStyle = fillG(); ctx.fill(); return; } ctx.save(); ctx.translate(HCX, HCY - 3); ctx.transform(HGX * 15, HGY * 15, -HGY * 15, HGX * 15, 0, 0); ctx.fillStyle = fillG(); ctx.fill(); ctx.restore(); };
  if (tailN && (part & 1)) { ctx.beginPath(); const w0 = st === 'long' ? 6.6 : st === 'wild' ? 6.4 : st === 'braid' ? 2.8 : 2.7, w1 = st === 'long' ? 4.6 : st === 'wild' ? 3.4 : st === 'braid' ? 1.6 : 1.1;
    if (st === 'braid') { // bím: các múi tết so le
      for (let i = 0; i < tailN; i++) { const x = (TP[i * 2] + TP[i * 2 + 2]) / 2, y = (TP[i * 2 + 1] + TP[i * 2 + 3]) / 2, a = Math.atan2(TP[i * 2 + 3] - TP[i * 2 + 1], TP[i * 2 + 2] - TP[i * 2]), w = w0 - (w0 - w1) * i / tailN; ctx.moveTo(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4); ctx.ellipse(x, y, 3.4, w, a, 0, 7); } }
    else hTailPath(ctx, tailN, w0, w1, st === 'wild' ? 0.9 : 0.6);
    paint(); ctx.strokeStyle = OLH; ctx.lineWidth = 0.8; ctx.stroke();
    if (!flat && !HI && st !== 'braid') { ctx.strokeStyle = rgba(mix(c, '#000000', 0.6), 0.5); ctx.lineWidth = 1; ctx.beginPath(); hTailStrands(ctx, tailN, w0, w1, [-0.3, 0.4]); ctx.stroke(); } // lọn tóc tách khối cả ở cỡ nhỏ
    if (!flat && HI) { ctx.strokeStyle = rgba(mix(c, '#000000', 0.6), 0.4); ctx.lineWidth = 0.6; ctx.beginPath();
      if (st === 'braid') for (let i = 0; i < tailN; i++) { const x = (TP[i * 2] + TP[i * 2 + 2]) / 2, y = (TP[i * 2 + 1] + TP[i * 2 + 3]) / 2; ctx.moveTo(x - 2, y - 1.6); ctx.quadraticCurveTo(x, y + 0.6, x + 2.2, y - 1.2); }
      else hTailStrands(ctx, tailN, w0, w1, [-0.55, -0.1, 0.35, 0.7]);
      ctx.stroke(); ctx.strokeStyle = rgba(mix(c, '#fff4e0', 0.5), 0.22); ctx.lineWidth = 0.8; ctx.beginPath(); hTailStrands(ctx, tailN, w0, w1, [-0.35, 0.15]); ctx.stroke(); }
    if (st === 'wild' && !flat) { // vài lọn rời rủ xuống
      ctx.beginPath(); for (let i = 0; i < 3; i++) { const k = 0.4 + i * 0.25, j = Math.floor(k * tailN), x = TP[j * 2], y = TP[j * 2 + 1]; hLock(ctx, x - 2, y, x - 4 - i + sway * 2, y + 4, x - 3 - i * 1.4 + sway * 3, y + 8 + i, 1.3); } paint(); }
  }
  if (st === 'bun' && (part & 1)) { ctx.beginPath(); ctx.ellipse(-13.6, -6.6, 4.8, 5, 0.25, 0, 7); paint(); ctx.strokeStyle = OLH; ctx.lineWidth = 0.8; ctx.stroke();
    if (!flat && HI) { ctx.strokeStyle = rgba(mix(c, '#000000', 0.6), 0.45); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(-13.6, -6.6, 3.2, -2.2, 0.6); ctx.moveTo(-15.6, -9.4); ctx.quadraticCurveTo(-12, -8, -11.6, -3.6); ctx.stroke(); } }
  if (st === 'dreads' && (part & 1)) { // lọn tết dày rủ sau gáy, đung đưa theo quán tính
    ctx.lineCap = 'round'; for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? (flat ? c : lt(c, 0.04)) : OLH; ctx.lineWidth = pass ? 2.6 : 4.2; ctx.beginPath();
      for (let k = 0; k < 5; k++) { const a = -1.9 - k * 0.38, p = hpt(a, HR + 1.4), x = p[0], y = p[1]; ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 4 - k, y + 9, x - 4 - k * 1.4 + sway * (3 + k), y + 20 - k * 1.2); } ctx.stroke(); } }
  if (!(part & 2)) { ctx.restore(); return; }
  if (st === 'undercut' || st === 'mohawk') { if (!flat && HI) hShadow(ctx, c, 0.3, HL_BACK); }
  // khối tóc chính
  ctx.beginPath(); const hl = S.hl, a1 = S.top === 2 ? -3.0 : S.top ? -2.85 : -3.95, a0 = st === 'mohawk' ? -0.92 : -0.72, dep = S.top === 2 ? 2.4 : 4.6;
  if (S.top) { const q = hpt(a0, HR - dep); ctx.moveTo(q[0], q[1]); } else ctx.moveTo(hl[0], hl[1]);
  hOuter(ctx, S.p, a0, a1, S.n, st.length * 7 + 3, S.b, S.sk);
  if (S.top) ctx.arc(HCX, HCY, HR - dep, a1, a0, false); // kiểu cạo hai bên: mép dưới phần tóc đỉnh ôm theo sọ
  else hLine(ctx, hl);
  ctx.closePath(); paint();
  if (!flat) {
    ctx.save(); ctx.clip();
    // bóng đổ của khối tóc lên phía dưới (gần chân tóc) + sợi chải theo hướng
    const dk = rgba(mix(c, '#000000', 0.62), 0.42), li = lt(mix(c, '#fff4e2', 0.3), 0.5), la0 = ctx.globalAlpha;
    if (HI) {
      ctx.strokeStyle = dk; ctx.lineWidth = 0.45; ctx.beginPath(); const sd = st.length * 3 + 1;
      if (S.fl === 'curl') { for (let i = 0; i < 14; i++) { const a = -0.8 - i * 0.2, r = HR + 0.6 + hrn(i, sd) * 3, p = hpt(a, r); ctx.moveTo(p[0] + 1.6, p[1]); ctx.arc(p[0], p[1], 1.6, 0, 4.4); }
        for (let i = 0; i < 6; i++) { const x = -8 + i * 2.6, y = -7 + hrn(i, 9) * 3; ctx.moveTo(x + 1.6, y); ctx.arc(x, y, 1.6, 0, 4.2); } }
      else {
        const T = S.fl === 'knot' ? [-4.6, -15.4] : S.fl === 'pony' ? [-10.6, -12.4] : S.fl === 'up' ? [-6, -16] : [-13.6, -3.4];
        for (let i = 0; i < 22; i++) { // gốc sợi: dọc chân tóc trước + vòng trán; ngọn hội về điểm chải T
          const u = (i * 0.618) % 1, j = Math.min(hl.length / 2 - 2, Math.floor(u * 9)), fx = hl[j * 2] + (hl[j * 2 + 2] - hl[j * 2]) * (u * 9 - j), fy = hl[j * 2 + 1] + (hl[j * 2 + 3] - hl[j * 2 + 1]) * (u * 9 - j);
          const sx = i % 2 ? fx : hpt(-0.8 - u * 0.9, HR + 0.4)[0], sy = i % 2 ? fy : hpt(-0.8 - u * 0.9, HR + 0.4)[1], e = 0.55 + hrn(i, sd) * 0.4;
          const ex = sx + (T[0] - sx) * e + (hrn(i + 4, sd) - 0.5) * 3, ey = sy + (T[1] - sy) * e + (hrn(i + 6, sd) - 0.5) * 3, mx = (sx + ex) / 2, my = (sy + ey) / 2, ox = mx - HCX, oy = my - HCY, ol = Math.hypot(ox, oy) || 1;
          ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx + ox / ol * 2.2, my + oy / ol * 2.2, ex, ey); if (i === 7) { ctx.stroke(); ctx.lineWidth = 1.7; ctx.globalAlpha = la0 * 0.35; ctx.beginPath(); } } }
      ctx.stroke(); ctx.globalAlpha = la0;
      // ánh bóng tóc: dải sợi sáng đứt quãng phía hứng sáng
      const la = Math.atan2(HGY, HGX), sa = Math.max(-2.6, Math.min(-0.5, la)); ctx.strokeStyle = li; ctx.globalAlpha = la0 * 0.3; ctx.lineWidth = 0.7; ctx.beginPath();
      for (let i = 0; i < 9; i++) { const r = HR - 1.5 + (S.p(0.4) + 1.5) * (0.15 + hrn(i, 5) * 0.8), a = sa + 0.55 - i * 0.11 + (hrn(i, 3) - 0.5) * 0.2, p = hpt(a, r); ctx.moveTo(p[0], p[1]); ctx.arc(HCX, HCY, r, a, a - 0.1 - hrn(i, 8) * 0.22, true); }
      ctx.stroke(); ctx.globalAlpha = la0;
    }
    // chân tóc mềm: vệt mờ dọc mép trong (không còn mép cứng như mũ)
    ctx.restore();
    if (!S.top && HI) { ctx.strokeStyle = rgba(c, 0.35); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hl[0], hl[1]); for (let i = 2; i < 12; i += 2) ctx.lineTo(hl[i], hl[i + 1]); ctx.stroke();
      ctx.strokeStyle = rgba(c, 0.5); ctx.lineWidth = 0.5; ctx.beginPath(); for (let i = 0; i < 10; i += 2) { const x = hl[i], y = hl[i + 1]; ctx.moveTo(x, y); ctx.lineTo(x + 0.9, y + 1.1); } ctx.stroke(); }
  }
  ctx.strokeStyle = OLH; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hpt(a0, HR + S.p(0))[0], hpt(a0, HR + S.p(0))[1]); hOuter(ctx, S.p, a0, a1, S.n, st.length * 7 + 3, S.b, S.sk); ctx.stroke();
  // lọn mái rủ trước trán (tóc rối / bờm)
  if (S.fringe && !flat) { ctx.beginPath(); const n = S.fringe === 2 ? 3 : 2; for (let i = 0; i < n; i++) { const x = 8.2 - i * 2.6, y = -10.6 - i * 1.3; hLock(ctx, x - 2, y - 1.4, x + 0.8, y + 0.6, x + 1.2 - i * 0.3, y + 2.8 + (S.fringe === 2 ? 1.4 : 0) - i * 0.4, 1.3); } paint(); }
  // búi đỉnh + dây buộc; dây buộc đuôi ngựa / tóc buộc
  if (st === 'topknot') { ctx.beginPath(); ctx.ellipse(-4.4, -17.8, 4.2, 3.3, -0.3, 0, 7); paint(); ctx.strokeStyle = OLH; ctx.lineWidth = 0.8; ctx.stroke();
    if (!flat) { if (HI) { ctx.strokeStyle = rgba(mix(c, '#000000', 0.6), 0.45); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(-4.4, -17.8, 2.4, -2.6, 0.4); ctx.stroke(); ctx.strokeStyle = rgba(mix(c, '#fff4e2', 0.5), 0.25); ctx.beginPath(); ctx.arc(-4, -18.4, 2.6, -1.9, -0.6); ctx.stroke(); }
      ctx.strokeStyle = '#6a1c20'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6.4, -15.2); ctx.quadraticCurveTo(-4.4, -14, -2.4, -15.4); ctx.stroke(); } }
  if (!flat && (st === 'ponytail' || st === 'tied' || st === 'bun')) { const x = st === 'ponytail' ? -11 : st === 'tied' ? -12 : -10.4, y = st === 'ponytail' ? -12.2 : st === 'tied' ? -6.4 : -6.4; ctx.strokeStyle = '#5a1a1e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 0.6, y - 2.2); ctx.lineTo(x + 0.6, y + 2.2); ctx.stroke(); }
  ctx.restore();
}
const STEEL = '#5f636d';
// ---------- mũ / giáp đầu (đợt 11): đồ thật theo lịch sử – mũ trụ gân (suji-bachi) có lá che gáy buộc dây, mũ sắt mũi che, vòng trán rèn, mũ trùm lông ----------
// gradient kim loại / sơn mài trong hệ toạ độ đầu (sáng trên-trước, tối sau-dưới), đệm theo màu
const HGG = new Map();
function hgGrad(ctx, c, k) { const key = c + (k || 0) + LKEY; let g = HGG.get(key); if (g) return g; if (HGG.size > 160) HGG.clear();
  g = ctx.createLinearGradient(7, -17, -11, 6); const m = k === 1; // m: kim loại sáng bóng, còn lại: sơn mài / da
  g.addColorStop(0, lt(c, m ? 0.42 : 0.22)); g.addColorStop(0.22, lt(c, m ? 0.12 : 0.06)); g.addColorStop(0.5, c); g.addColorStop(0.78, lt(c, -0.3)); g.addColorStop(1, lt(c, -0.55)); HGG.set(key, g); return g; }
function hgEdge(ctx, w) { ctx.strokeStyle = 'rgba(14,10,12,0.78)'; ctx.lineWidth = w || 1.1; ctx.stroke(); }
// chuông mũ trụ: vòm sọ + vành dưới (độ sâu d), trả về để vẽ gân
function bowlPath(ctx, r, d) { ctx.beginPath(); ctx.moveTo(-15.6, 2.2 + d); ctx.bezierCurveTo(-17.4, -10, -9.6, -18.6, -0.6, -18.4); ctx.bezierCurveTo(8.4, -18.2, 13.4, -12, 13.6, -4.6); ctx.lineTo(13.4, -3.2); ctx.quadraticCurveTo(0, -4.4 + d * 0.3, -15.6, 2.2 + d); ctx.closePath(); }
// lá che gáy (shikoro): n lá sơn mài xếp chồng, buộc dây màu (odoshi)
function shikoro(ctx, c, lace, n, flat) {
  for (let i = n - 1; i >= 0; i--) { const y0 = -3.6 + i * 3.9, sp = i * 1.7; ctx.beginPath(); ctx.moveTo(1 - i * 0.6, y0); ctx.quadraticCurveTo(-8, y0 + 0.6, -17.6 - sp, y0 + 4.6 + i * 0.6); ctx.lineTo(-18 - sp, y0 + 8.6 + i * 0.4); ctx.quadraticCurveTo(-7.6, y0 + 4.8, 0.4 - i * 0.5, y0 + 4.6); ctx.closePath();
    ctx.fillStyle = flat ? c : hgGrad(ctx, c, 0); ctx.fill(); hgEdge(ctx, 0.9);
    if (flat) continue; ctx.strokeStyle = lace; ctx.lineWidth = 0.9; ctx.beginPath(); for (let k = 0; k < 6; k++) { const u = k / 5.6, x = -0.6 - u * (16.4 + sp), y = y0 + 1.2 + u * u * 4.2; ctx.moveTo(x, y); ctx.lineTo(x - 0.3, y + 2.6); } ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,226,0.2)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(0.4 - i * 0.6, y0 + 0.5); ctx.quadraticCurveTo(-8, y0 + 1.1, -17 - sp, y0 + 5); ctx.stroke(); } }
// lá ngoặt hai bên (fukigaeshi) + vành che trán (mabizashi)
function kabutoFront(ctx, c, trim, flat) {
  ctx.beginPath(); ctx.moveTo(4.6, -5.6); ctx.quadraticCurveTo(12, -6.4, 17, -3.2); ctx.quadraticCurveTo(12.6, -3.6, 4.2, -2.8); ctx.closePath(); ctx.fillStyle = flat ? c : hgGrad(ctx, c, 0); ctx.fill(); hgEdge(ctx, 0.9);
  ctx.beginPath(); ctx.moveTo(-0.6, -5.6); ctx.quadraticCurveTo(4.4, -6.2, 5.8, -2.6); ctx.quadraticCurveTo(5, 2.6, 1.6, 4.4); ctx.quadraticCurveTo(-1.6, 0.6, -0.6, -5.6); ctx.closePath(); ctx.fillStyle = flat ? c : hgGrad(ctx, c, 0); ctx.fill(); hgEdge(ctx, 0.9);
  if (flat) return; ctx.strokeStyle = trim; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -5); ctx.quadraticCurveTo(4.2, -5.4, 5.2, -2.6); ctx.quadraticCurveTo(4.5, 1.8, 1.8, 3.6); ctx.stroke();
  ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(2.6, -1.4, 1.1, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(20,12,8,0.5)'; ctx.beginPath(); ctx.arc(2.6, -1.4, 0.45, 0, 7); ctx.fill(); }
function sujiBowl(ctx, c, flat, ribs) {
  bowlPath(ctx, 15, 0); ctx.fillStyle = flat ? c : hgGrad(ctx, c, 1); ctx.fill(); hgEdge(ctx, 1.1); if (flat) return;
  ctx.save(); ctx.clip(); ctx.lineWidth = 0.7;
  for (let i = 0; i < ribs; i++) { const u = (i + 0.5) / ribs, x1 = -15.4 + u * 28.8, y1 = 1.6 - u * 6.2; ctx.strokeStyle = 'rgba(10,8,10,0.4)'; ctx.beginPath(); ctx.moveTo(-1.4, -18.6); ctx.quadraticCurveTo((x1 - 1.4) * 0.7, -15 + u * 2, x1, y1); ctx.stroke(); ctx.strokeStyle = 'rgba(255,246,228,0.22)'; ctx.beginPath(); ctx.moveTo(-0.9, -18.6); ctx.quadraticCurveTo((x1 - 0.9) * 0.7 + 0.6, -15 + u * 2, x1 + 0.6, y1); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,250,236,0.3)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(-1, -4, 11.6, Math.PI * 1.36, Math.PI * 1.7); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  ctx.fillStyle = '#8a7444'; ctx.beginPath(); ctx.ellipse(-1.3, -18.4, 2.6, 1.1, -0.06, 0, 7); ctx.fill(); hgEdge(ctx, 0.6); // vòng chóp (tehen)
  ctx.strokeStyle = 'rgba(14,10,12,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(13.4, -3.4); ctx.quadraticCurveTo(0, -4.6, -15.4, 1.8); ctx.stroke(); // gờ vành chuông
  ctx.fillStyle = 'rgba(240,230,205,0.75)'; ctx.beginPath(); for (let k = 0; k < 6; k++) { const u = k / 5, x = 11 - u * 25, y = -3.3 + u * 4.6 - Math.sin(u * 3.1) * 0.8; ctx.moveTo(x + 0.55, y); ctx.arc(x, y, 0.55, 0, 7); } ctx.fill(); }
function drawHeadgear(ctx, lk, hx, hy, t, sw, flat) {
  if (!lk) return; const c = mute(lk.c); ctx.save(); ctx.translate(hx, hy); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = OL; ctx.lineWidth = 1.3; sw = Math.max(-1.3, Math.min(1.3, sw || 0));
  switch (lk.t) {
    case 'band': { // khăn trán (hachimaki): ôm theo sọ, nút buộc sau gáy, hai đuôi rủ xuống, lay theo quán tính đầu
      const bc = mix(c, '#5a1a1e', 0.55); ctx.fillStyle = flat ? bc : hgGrad(ctx, bc, 0); ctx.beginPath(); ctx.moveTo(11.4, -9.2); ctx.quadraticCurveTo(12.3, -7.2, 11.9, -5.2); ctx.quadraticCurveTo(-1, -3.2, -13.4, -1.6); ctx.lineTo(-13.6, -6.4); ctx.quadraticCurveTo(-1, -9.4, 11.4, -9.2); ctx.closePath(); ctx.fill(); hgEdge(ctx, 0.9);
      for (let k = 0; k < 2; k++) { const a = 1.25 + k * 0.38 - sw * 0.55, L = 11.5 - k * 2.4, x0 = -13.6, y0 = -4.2, x1 = x0 + Math.cos(a) * L * -0.55 - 2, y1 = y0 + Math.sin(a) * L * 0.6, x2 = x0 - Math.cos(a) * L * 0.9 - 3 - k, y2 = y0 + Math.sin(a) * L;
        ctx.beginPath(); ctx.moveTo(x0 + 0.6, y0 - 1.6); ctx.quadraticCurveTo(x1 + 1.6, y1, x2 + 1.3, y2); ctx.lineTo(x2 - 1.4, y2 + 0.6); ctx.quadraticCurveTo(x1 - 1.4, y1, x0 - 0.8, y0 + 1.6); ctx.closePath(); ctx.fillStyle = flat ? bc : lt(bc, k ? -0.25 : -0.1); ctx.fill(); hgEdge(ctx, 0.8); }
      ctx.fillStyle = flat ? bc : lt(bc, -0.12); ctx.beginPath(); ctx.ellipse(-13.8, -4, 2.2, 2.6, 0.3, 0, 7); ctx.fill(); hgEdge(ctx, 0.8);
      if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(10.6, -7.2); ctx.quadraticCurveTo(-1, -5.6, -12.6, -3.8); ctx.moveTo(6, -8.6); ctx.lineTo(4.4, -5.2); ctx.moveTo(-4, -7.4); ctx.lineTo(-6, -3.6); ctx.stroke(); }
      break; }
    case 'conical': ctx.fillStyle = flat ? c : hgGrad(ctx, c, 0); ctx.beginPath(); ctx.moveTo(-30, -6); ctx.lineTo(1, -25); ctx.lineTo(30, -6); ctx.quadraticCurveTo(0, -2, -30, -6); ctx.fill(); ctx.stroke(); if (flat) break;
      ctx.strokeStyle = 'rgba(40,24,8,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = -3; i <= 3; i++) { ctx.moveTo(1, -24); ctx.lineTo(i * 9, -4.6); } ctx.moveTo(-18, -12.6); ctx.lineTo(19, -12.6); ctx.moveTo(-9, -18.6); ctx.lineTo(10, -18.6); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.moveTo(-30, -6); ctx.quadraticCurveTo(0, -2, 30, -6); ctx.quadraticCurveTo(0, -6, -30, -6); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,24,0.7)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.quadraticCurveTo(-1, 10, 5, 12.4); ctx.stroke(); break;
    case 'mask': ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(13.4, 0.6); ctx.lineTo(13, 9); ctx.quadraticCurveTo(0, 16, -11, 6); ctx.lineTo(-12, -1); ctx.lineTo(4, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!flat) { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(12, 2); ctx.quadraticCurveTo(6, 4, -2, 3); ctx.moveTo(11, 7); ctx.quadraticCurveTo(4, 9, -4, 7); ctx.stroke(); } break;
    case 'hood': { // mũ trùm da lót lông: vải da phủ đầu rủ xuống gáy, viền lông quanh mặt
      const lc = mix(c, '#4a3a2c', 0.55); ctx.fillStyle = flat ? lc : hgGrad(ctx, lc, 0); ctx.beginPath(); ctx.moveTo(10.6, -9.6); ctx.quadraticCurveTo(4, -21, -8, -18.4); ctx.quadraticCurveTo(-21, -12, -19, 6); ctx.quadraticCurveTo(-17, 17, -5, 19.6); ctx.lineTo(3, 16); ctx.quadraticCurveTo(-2.6, 6, -0.6, -4); ctx.quadraticCurveTo(3, -10, 10.6, -9.6); ctx.closePath(); ctx.fill(); hgEdge(ctx, 1.1);
      if (flat) break; ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-5, -15); ctx.quadraticCurveTo(-13, -4, -11, 13); ctx.moveTo(-10, -12); ctx.quadraticCurveTo(-17, 0, -15, 12); ctx.stroke();
      // viền lông: dải lông dày quanh mép mũ (nét tròn mềm) + sợi lông toả ra ngoài, sáng ở ngọn
      const fc = mix(c, '#efe6d6', 0.25); ctx.beginPath(); ctx.moveTo(11.4, -9.6); ctx.quadraticCurveTo(3, -12.4, -0.6, -6); ctx.quadraticCurveTo(-3.2, 2, 0.4, 11); ctx.quadraticCurveTo(1.8, 14.6, 4, 16.6);
      ctx.strokeStyle = 'rgba(30,24,18,0.7)'; ctx.lineWidth = 6.6; ctx.stroke(); ctx.strokeStyle = lt(fc, -0.12); ctx.lineWidth = 5.2; ctx.stroke(); ctx.strokeStyle = lt(fc, 0.12); ctx.lineWidth = 2.2; ctx.stroke();
      ctx.lineWidth = 0.6; for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? rgba(fc, 0.55) : 'rgba(60,48,36,0.4)'; ctx.beginPath();
        for (let k = 0; k < 44; k++) { const u = k / 43, x = u < 0.3 ? 11.4 - u / 0.3 * 12 : u < 0.7 ? -0.6 - Math.sin((u - 0.3) / 0.4 * Math.PI) * 2.4 : 0.4 + (u - 0.7) / 0.3 * 3.6, y = u < 0.3 ? -9.6 + Math.sin(u / 0.3 * Math.PI) * -2.4 + u / 0.3 * 3.6 : u < 0.7 ? -6 + (u - 0.7 + 0.4) / 0.4 * 17 : 11 + (u - 0.7) / 0.3 * 5.6, a = (k * 2.4) % 6.28, L = 1.6 + (k % 3) * 0.6, o = pass ? 0.4 : 0;
          ctx.moveTo(x + o, y); ctx.lineTo(x + Math.cos(a) * L + o, y + Math.sin(a) * L); } ctx.stroke(); }
      break; }
    case 'horns': { // mũ trụ sơn đen gắn cặp sừng trâu thật (wakidate) + lá che gáy
      const hc = mix(c, '#2a2226', 0.5), lace = '#6a1e1e'; shikoro(ctx, hc, lace, 4, flat); sujiBowl(ctx, hc, flat, 9);
      ctx.beginPath(); ctx.moveTo(-1.8, -13); ctx.bezierCurveTo(2, -22, -1, -30, -11.6, -33.2); ctx.bezierCurveTo(-5.4, -28.4, -4.6, -21.6, -6.4, -12.4); ctx.closePath(); // sừng xa (tối)
      ctx.fillStyle = flat ? '#2a2420' : '#1c1814'; ctx.fill(); hgEdge(ctx, 0.8);
      ctx.beginPath(); ctx.moveTo(4.4, -13.6); ctx.bezierCurveTo(11.6, -21, 9.4, -32, -2.6, -36.4); ctx.bezierCurveTo(4, -30.4, 3.4, -22.6, -2.2, -12.8); ctx.closePath(); // sừng gần
      if (flat) ctx.fillStyle = '#3a3028'; else { const g = ctx.createLinearGradient(4, -14, -14, -38); g.addColorStop(0, '#3e342a'); g.addColorStop(0.45, '#2a221c'); g.addColorStop(1, '#8a7a62'); ctx.fillStyle = g; } ctx.fill(); hgEdge(ctx, 0.9);
      if (!flat) { ctx.strokeStyle = 'rgba(255,240,215,0.16)'; ctx.lineWidth = 0.5; ctx.beginPath(); for (let k = 1; k < 7; k++) { const u = k / 7, x = 1 + Math.sin(u * 2.6) * 6.4 - u * u * 4, y = -13.4 - u * 22; ctx.moveTo(x + 2.6 - u * 2, y - 0.6); ctx.lineTo(x - 2.6 + u, y + 0.8); } ctx.stroke();
        ctx.fillStyle = '#8a7444'; ctx.beginPath(); ctx.ellipse(0.6, -12.6, 3.8, 1.6, -0.3, 0, 7); ctx.fill(); hgEdge(ctx, 0.6); }
      kabutoFront(ctx, hc, '#a8884a', flat); break; }
    case 'crown': { // vòng trán rèn (circlet): dải sắt mảnh ôm sọ, tấm che trán chạm hoa văn sấm, dây da buộc sau gáy
      const mc = mix(c, '#6a6a6e', 0.35); ctx.beginPath(); ctx.moveTo(11.6, -9.6); ctx.quadraticCurveTo(12.4, -8.4, 12.2, -7.2); ctx.quadraticCurveTo(-0.6, -5.8, -13.6, -3); ctx.lineTo(-13.8, -5.6); ctx.quadraticCurveTo(-0.8, -8.8, 11.6, -9.6); ctx.closePath(); ctx.fillStyle = flat ? mc : hgGrad(ctx, mc, 1); ctx.fill(); hgEdge(ctx, 0.8);
      ctx.beginPath(); ctx.moveTo(5.2, -11.6); ctx.quadraticCurveTo(9.6, -13.4, 12.6, -10.6); ctx.lineTo(12.8, -6.4); ctx.quadraticCurveTo(9, -5.2, 5, -6.2); ctx.closePath(); ctx.fillStyle = flat ? mc : hgGrad(ctx, mix(mc, '#8a6a3a', 0.3), 1); ctx.fill(); hgEdge(ctx, 0.9);
      if (flat) break; ctx.strokeStyle = 'rgba(20,14,10,0.6)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(9.8, -11.6); ctx.lineTo(8.2, -9); ctx.lineTo(10, -8.8); ctx.lineTo(8.6, -6.4); ctx.stroke(); // khắc tia sấm
      ctx.fillStyle = 'rgba(245,232,200,0.8)'; ctx.beginPath(); ctx.arc(6.2, -9.4, 0.55, 0, 7); ctx.arc(12, -8.4, 0.55, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,248,230,0.4)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(6, -11.2); ctx.quadraticCurveTo(9.4, -12.6, 12.2, -10.4); ctx.moveTo(4, -8.6); ctx.quadraticCurveTo(-4, -7.6, -12.6, -5.2); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-13.6, -4.2); ctx.quadraticCurveTo(-16 - sw * 2, -1, -15.4 - sw * 3, 4.6); ctx.moveTo(-13.6, -4.2); ctx.quadraticCurveTo(-14.6 - sw * 2, 0, -13.2 - sw * 2.4, 3.4); ctx.stroke(); break; }
    case 'kabuto': { // mũ trụ gân (suji-bachi) sơn mài, lá che gáy bốn lớp buộc dây, vành trán, lá ngoặt, trang trí trán hình trăng lưỡi liềm mạ vàng
      const hc = mix(c, '#2a2628', 0.35), lace = '#2a3a6a'; shikoro(ctx, hc, lace, 4, flat); sujiBowl(ctx, hc, flat, 11); kabutoFront(ctx, hc, '#b8984e', flat);
      ctx.beginPath(); ctx.moveTo(7.6, -10.4); ctx.bezierCurveTo(13, -14, 14.8, -20, 13.2, -25.6); ctx.bezierCurveTo(12.6, -19.6, 10, -15.4, 6.2, -13.2); ctx.closePath(); ctx.fillStyle = flat ? '#a8884a' : hgGrad(ctx, '#b8984e', 1); ctx.fill(); hgEdge(ctx, 0.7);
      break; }
    case 'halo': { // mũ trụ cao sơn mài đen tím, trang trí trán đĩa mặt trời mạ vàng (nichirin) – thay vầng hào quang
      const hc = mix(c, '#1e1a24', 0.62), lace = mix(c, '#3a2050', 0.5); shikoro(ctx, hc, lace, 5, flat); sujiBowl(ctx, hc, flat, 13); kabutoFront(ctx, hc, '#c8a45a', flat);
      ctx.strokeStyle = '#6a5636'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(8.4, -10.6); ctx.lineTo(10, -17); ctx.stroke();
      ctx.beginPath(); ctx.arc(10.6, -22.6, 6.2, 0, 7); ctx.arc(10.6, -22.6, 3.4, 0, 7, true); ctx.fillStyle = flat ? '#c8a45a' : hgGrad(ctx, '#c8a45a', 1); ctx.fill('evenodd'); hgEdge(ctx, 0.7);
      if (!flat) { ctx.strokeStyle = 'rgba(60,40,10,0.5)'; ctx.lineWidth = 0.4; ctx.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; ctx.moveTo(10.6 + Math.cos(a) * 3.6, -22.6 + Math.sin(a) * 3.6); ctx.lineTo(10.6 + Math.cos(a) * 6, -22.6 + Math.sin(a) * 6); } ctx.stroke(); }
      break; }
    case 'cowl': { // mũ trùm vải: phủ đầu, rủ xuống gáy, bóng tối che mắt
      ctx.fillStyle = flat ? c : hgGrad(ctx, c, 0); ctx.beginPath(); ctx.moveTo(10.6, -8.6); ctx.quadraticCurveTo(4, -19.6, -7, -17.4); ctx.quadraticCurveTo(-19.6, -12, -18, 5); ctx.quadraticCurveTo(-16, 16, -5, 18.6); ctx.lineTo(3, 15.6); ctx.quadraticCurveTo(-2.6, 6, -0.6, -4); ctx.quadraticCurveTo(3, -9.6, 10.6, -8.6); ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat) break;
      ctx.fillStyle = 'rgba(8,4,14,0.42)'; ctx.beginPath(); ctx.moveTo(-0.6, -4); ctx.quadraticCurveTo(3, -9.6, 10.6, -8.6); ctx.lineTo(13.4, -4.4); ctx.lineTo(13.6, -1); ctx.quadraticCurveTo(6, -3.6, -0.6, 1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-4, -14); ctx.quadraticCurveTo(-12, -4, -10, 12); ctx.moveTo(-1, 2); ctx.quadraticCurveTo(-6, 8, -3, 16); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,245,230,0.14)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(9.6, -9.6); ctx.quadraticCurveTo(3, -18, -8, -16.2); ctx.stroke(); break; }
    case 'helm': { // mũ sắt hở mặt (spangenhelm): chóp ghép bốn mảnh tán đinh, thanh che mũi, tấm che má treo bản lề, lưới gáy
      const mc = mix(c, '#5a5c62', 0.3);
      if (!flat) { const mp = mailPattern(ctx); ctx.beginPath(); ctx.moveTo(-15.4, 0); ctx.quadraticCurveTo(-17.6, 9, -13, 15); ctx.lineTo(-4, 15.4); ctx.quadraticCurveTo(-6, 6, -6, 2); ctx.closePath(); ctx.fillStyle = '#4a4c52'; ctx.fill(); if (mp) { ctx.fillStyle = mp; ctx.fill(); } hgEdge(ctx, 0.9); }
      ctx.beginPath(); ctx.moveTo(-15.4, 1); ctx.bezierCurveTo(-16.6, -11, -9, -18.8, -0.6, -18.6); ctx.bezierCurveTo(8.6, -18.4, 13.6, -11, 14.2, -3.6); ctx.lineTo(12.4, -2.6); ctx.lineTo(12.6, 5.2); ctx.lineTo(10.4, 5.6); ctx.lineTo(10, -2.6); ctx.quadraticCurveTo(0, -3.6, -15.4, 1); ctx.closePath(); ctx.fillStyle = flat ? mc : hgGrad(ctx, mc, 1); ctx.fill(); hgEdge(ctx, 1.1);
      ctx.beginPath(); ctx.moveTo(3.6, -2.8); ctx.lineTo(4.4, 9.4); ctx.quadraticCurveTo(1, 12.6, -2.6, 11.6); ctx.lineTo(-4.6, 2.4); ctx.closePath(); ctx.fillStyle = flat ? mc : hgGrad(ctx, mc, 1); ctx.fill(); hgEdge(ctx, 0.9); // tấm che má
      if (flat) break; ctx.strokeStyle = 'rgba(10,8,10,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-0.6, -18.4); ctx.quadraticCurveTo(3, -10, 2.6, -3.2); ctx.moveTo(-0.8, -18.4); ctx.quadraticCurveTo(-9.6, -10, -11.4, -0.4); ctx.stroke();
      ctx.strokeStyle = '#6e604a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-15, -0.4); ctx.quadraticCurveTo(0, -4.8, 13.6, -4); ctx.stroke(); // vành đồng
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,250,235,0.34)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(-1, -4.6, 11.4, Math.PI * 1.38, Math.PI * 1.72); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(245,238,220,0.7)'; ctx.beginPath(); for (const x of LA3_paint) { const y = -2.8 - x * 0.1 - (Math.abs(x) < 5 ? 1 : 0); ctx.moveTo(x + 0.6, y); ctx.arc(x, y, 0.6, 0, 7); } ctx.moveTo(1.2, 8); ctx.arc(0.6, 8, 0.6, 0, 7); ctx.fill(); break; }
    case 'oni': { // mặt nạ quỷ nửa dưới (menpo) sơn mài đỏ
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(1, 0.6); ctx.lineTo(10, 0.4); ctx.lineTo(14.8, 2); ctx.lineTo(13.2, 6.4); ctx.lineTo(12.6, 12); ctx.quadraticCurveTo(9, 16.6, 3.4, 15.6); ctx.lineTo(-2.6, 11); ctx.lineTo(-3.4, 3.6); ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat) break;
      ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); for (let i = 0; i < 4; i++) { const x = 7 + i * 1.6; ctx.moveTo(x, 8.4); ctx.lineTo(x + 0.8, 10.4); ctx.lineTo(x + 1.6, 8.4); } ctx.fill(); ctx.strokeStyle = '#140a0a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(6.4, 8.4); ctx.lineTo(13, 8.2); ctx.stroke();
      ctx.strokeStyle = '#1a1010'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(12, 5.6); ctx.quadraticCurveTo(8, 5, 4.6, 8.4); ctx.quadraticCurveTo(3, 10, 1.6, 9.6); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,220,200,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(13.8, 2.6); ctx.lineTo(12.4, 6); ctx.moveTo(11.6, 12.4); ctx.quadraticCurveTo(9, 15, 5, 14.8); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; break; }
    case 'wrap': { // khăn quấn đầu, đuôi khăn rủ sau gáy, lay theo quán tính
      ctx.fillStyle = flat ? c : hgGrad(ctx, c, 0); ctx.beginPath(); ctx.arc(-1, -2.4, 14, Math.PI * 0.94, Math.PI * 2.0); ctx.lineTo(12.4, -5.6); ctx.quadraticCurveTo(0, -4.4, -14.6, 1); ctx.closePath(); ctx.moveTo(-12, -4); ctx.quadraticCurveTo(-20 - sw * 3, 2, -21 - sw * 5, 12); ctx.lineTo(-16 - sw * 4, 10.4); ctx.quadraticCurveTo(-15, 2, -12, 1); ctx.closePath(); ctx.fill(); ctx.stroke(); if (flat) break;
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(10, -11); ctx.quadraticCurveTo(-2, -8, -12, -1); ctx.moveTo(5, -15); ctx.quadraticCurveTo(-4, -11, -13, -7); ctx.moveTo(-4, -16); ctx.quadraticCurveTo(-10, -12, -14, -10); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,245,225,0.16)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(9, -12.6); ctx.quadraticCurveTo(0, -17.6, -9, -14); ctx.stroke(); break; }
  }
  ctx.restore();
}
// mũ tĩnh (không có phần bay theo thời gian) → đệm thành ảnh như đầu
const HGS = new Map(); const HG_DYN = { band: 1, wrap: 1, crown: 1 };
function headgearSprite(ctx, lk) {
  const m = ctx.getTransform(), dpu = Math.hypot(m.a, m.b); if (!(dpu > 0.3)) return null;
  const res = Math.min(9, Math.pow(2, Math.ceil(Math.log2(dpu) * 2) / 2)), key = lk.t + lk.c + LKEY + res; let sp = HGS.get(key); if (sp) return sp;
  try { const c = document.createElement('canvas'); c.width = Math.ceil(80 * res); c.height = Math.ceil(76 * res); const g = c.getContext('2d'); if (!g) return null; g.setTransform(res, 0, 0, res, 40 * res, 46 * res); const hi = HI; HI = res >= 2; drawHeadgear(g, lk, 0, 0, 0, 0, false); HI = hi;
    sp = c; HGS.set(key, sp); if (HGS.size > 24) HGS.delete(HGS.keys().next().value); return sp; } catch (err) { return null; }
}
// mặt: hốc mắt, mày rậm, sống mũi, gò má, nếp mũi-má (trưởng thành, không mắt to kiểu hoạt hình)
// nét mặt theo trạng thái (đợt 9): 0 bình thường, 1 chớp mắt, 2 hét khi tung đòn (kiai), 3 đau (nhắm nghiến, nhăn mặt), 4 gục (mắt nhắm, hàm trễ), 5 nghiến răng (thủ / ghìm lực)
function faceExpr(f, v, time) {
  if (f.dead || f.st === 'down') return 4;
  if (f.st === 'hit') return 3;
  if (f.st === 'atk' && f.mv) { const a0 = f.mv.a0 || 0, a1 = f.mv.a1 || a0; return f.t >= a0 - 0.07 && f.t <= a1 + 0.14 ? 2 : 5; }
  if (f.st === 'cast' || f.st === 'chan') return 2;
  if (f.st === 'block' || f.st === 'getup') return 5;
  const ph = (time * 0.23 + (v.seed || 0) * 0.137) % 1; return ph < 0.03 || (ph > 0.52 && ph < 0.535) ? 1 : 0;
}
// độ trễ hàm khi há miệng (headPath dùng): 0 ngậm, ~1.8 hét
const JAW = [0, 0, 2.5, 1.7, 1.0, 0];
function drawFace(ctx, f, look, e, hx, hy, skin, maskLow, ex) {
  const hc = hairTone(look.hairC || '#2a2030'), dk = 'rgba(46,18,14,', jd = JAW[ex] || 0;
  const closed = ex === 1 || ex === 3 || ex === 4, squint = ex === 2 || ex === 5;
  // hốc mắt sâu dưới gờ mày (bóng mềm hai lớp)
  ctx.fillStyle = dk + '0.18)'; ctx.beginPath(); ctx.ellipse(hx + 8.6, hy - 1.6, 4.2, 2.9, -0.08, 0, 7); ctx.fill();
  ctx.fillStyle = dk + '0.16)'; ctx.beginPath(); ctx.ellipse(hx + 9.2, hy - 2.4, 2.8, 1.5, -0.1, 0, 7); ctx.fill();
  if (closed) { // mí nhắm: đường cong xuống + mi; đau thì nhắm nghiến (nếp nhăn đuôi mắt, gò má đẩy lên)
    ctx.strokeStyle = 'rgba(26,12,10,0.85)'; ctx.lineWidth = ex === 3 ? 1.1 : 0.9; ctx.beginPath(); ctx.moveTo(hx + 6.8, hy - 1.2); ctx.quadraticCurveTo(hx + 8.8, ex === 3 ? hy - 0.6 : hy + 0.1, hx + 11, hy - 1.3); ctx.stroke();
    if (ex === 3 && HI) { ctx.strokeStyle = dk + '0.5)'; ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(hx + 6.4, hy - 0.8); ctx.lineTo(hx + 5.2, hy - 0.2); ctx.moveTo(hx + 6.5, hy - 0.1); ctx.lineTo(hx + 5.4, hy + 0.9); ctx.moveTo(hx + 7.4, hy + 0.5); ctx.quadraticCurveTo(hx + 8.8, hy + 1.3, hx + 10.4, hy + 0.4); ctx.moveTo(hx + 7.2, hy - 2.6); ctx.quadraticCurveTo(hx + 8.8, hy - 3.4, hx + 10.6, hy - 2.6); ctx.stroke(); } }
  else { const gold = f.fx && f.fx.gold, rg = f.fx && f.fx.rage > 0, glow = rg || (e.boss && !gold), lo = squint ? 0.55 : 0; // lo: mí trên sụp (nheo mắt)
    ctx.fillStyle = '#d2c6b6'; ctx.beginPath(); ctx.moveTo(hx + 6.8, hy - 1.3); ctx.quadraticCurveTo(hx + 8.8, hy - 2.7 + lo, hx + 10.9, hy - 1.5 + lo * 0.3); ctx.quadraticCurveTo(hx + 8.8, hy - 0.15, hx + 6.8, hy - 1.3); ctx.fill();
    ctx.fillStyle = rg ? '#ff3a2a' : gold ? '#3ac0a0' : e.boss ? '#d8962e' : look.eye || '#2a1e1a'; ctx.beginPath(); ctx.ellipse(hx + 9.5, hy - 1.35 + lo * 0.25, 0.95, 1.1 - lo * 0.3, 0, 0, 7); ctx.fill();
    if (HI && !glow) { ctx.fillStyle = 'rgba(255,250,240,0.7)'; ctx.beginPath(); ctx.arc(hx + 9.8, hy - 1.8 + lo * 0.3, 0.28, 0, 7); ctx.fill(); } // ánh mắt
    if (glow) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rg ? 'rgba(255,60,40,0.5)' : 'rgba(255,160,60,0.32)'; ctx.beginPath(); ctx.ellipse(hx + 9.6, hy - 1.5, rg ? 5 : 3.4, rg ? 2 : 1.4, -0.1, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    // mí trên dày (bóng mi đổ xuống tròng trắng), mí dưới mảnh, nếp mí
    ctx.strokeStyle = 'rgba(22,10,8,0.88)'; ctx.lineWidth = 0.95; ctx.beginPath(); ctx.moveTo(hx + 6.5, hy - 1.2); ctx.quadraticCurveTo(hx + 8.8, hy - 3.05 + lo, hx + 11.2, hy - 1.6 + lo * 0.3); ctx.stroke();
    if (HI) { ctx.fillStyle = 'rgba(40,16,10,0.22)'; ctx.beginPath(); ctx.moveTo(hx + 6.9, hy - 1.3); ctx.quadraticCurveTo(hx + 8.8, hy - 2.7 + lo, hx + 10.9, hy - 1.5 + lo * 0.3); ctx.quadraticCurveTo(hx + 8.8, hy - 1.9 + lo, hx + 6.9, hy - 1.3); ctx.fill();
      ctx.strokeStyle = dk + '0.4)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(hx + 7.2, hy - 0.45); ctx.quadraticCurveTo(hx + 9, hy + 0.25, hx + 10.6, hy - 0.85); ctx.moveTo(hx + 7, hy - 3.5 + lo * 0.6); ctx.quadraticCurveTo(hx + 8.8, hy - 4.3 + lo * 0.7, hx + 10.6, hy - 3.3 + lo * 0.6); ctx.stroke(); } }
  // mày: gốc dày (phía sống mũi) thon dần ra đuôi; cau xuống khi đánh/thủ, nhướn và chụm khi đau, thả lỏng khi gục
  { const bIn = ex === 2 || ex === 5 ? 1.0 : ex === 3 ? -0.9 : ex === 4 ? -0.3 : 0, bOut = ex === 3 ? 0.7 : ex === 2 ? -0.2 : 0, bc = shade(hc === '#fff' ? '#3a3030' : hc, -0.25);
    ctx.fillStyle = rgba(hc === '#fff' ? '#3a3030' : hc, 0.86); ctx.beginPath(); ctx.moveTo(hx + 5.4, hy - 4.6 + bOut); ctx.quadraticCurveTo(hx + 8.4, hy - 6.2 + (bIn + bOut) * 0.5, hx + 12.1, hy - 4.6 + bIn); ctx.lineTo(hx + 12, hy - 3.5 + bIn); ctx.quadraticCurveTo(hx + 8.8, hy - 4.9 + (bIn + bOut) * 0.5, hx + 5.6, hy - 4.3 + bOut); ctx.closePath(); ctx.fill();
    if (HI) { ctx.strokeStyle = rgba(hc === '#fff' ? '#3a3030' : hc, 0.5); ctx.lineWidth = 0.4; ctx.beginPath(); for (let i = 0; i < 5; i++) { const x = hx + 6.4 + i * 1.2, y = hy - 4.7 + (bIn * i + bOut * (4 - i)) / 4 * 0.9 - (i > 1 && i < 4 ? 0.5 : 0); ctx.moveTo(x, y + 0.5); ctx.lineTo(x - 0.9, y - 0.3); } ctx.stroke(); }
    if (bIn > 0.5 && HI) { ctx.strokeStyle = dk + '0.42)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(hx + 11.6, hy - 5.2); ctx.lineTo(hx + 11.1, hy - 7); ctx.moveTo(hx + 10.6, hy - 5.4); ctx.lineTo(hx + 10.2, hy - 6.6); ctx.stroke(); } // nếp cau giữa mày
    if (ex === 3 && HI) { ctx.strokeStyle = dk + '0.34)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(hx + 6.4, hy - 7.6); ctx.quadraticCurveTo(hx + 8.6, hy - 8.4, hx + 10.6, hy - 7.6); ctx.stroke(); } } // nếp trán khi đau
  // cánh mũi + bóng dưới mũi, nếp mũi-má (sâu hơn khi gắng sức)
  ctx.strokeStyle = dk + '0.55)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx + 11, hy + 3.6); ctx.quadraticCurveTo(hx + 10.8, hy + 4.9, hx + 12.4, hy + 4.9); ctx.stroke();
  if (HI) { ctx.strokeStyle = dk + (ex >= 2 && ex !== 4 ? '0.4)' : '0.22)'); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx + 10.4, hy + 4.4); ctx.quadraticCurveTo(hx + 9.2, hy + 6.6, hx + 9.7, hy + 8.8 + jd * 0.4); ctx.stroke(); }
  if (!maskLow) {
    if (jd > 0.3) { // miệng há: khoang tối, hàm răng trên, môi dưới hạ theo hàm
      ctx.fillStyle = '#2a0e0c'; ctx.beginPath(); ctx.moveTo(hx + 10, hy + 7.3); ctx.quadraticCurveTo(hx + 11.4, hy + 6.9, hx + 12.6, hy + 7.1); ctx.lineTo(hx + 12.4, hy + 7.4 + jd); ctx.quadraticCurveTo(hx + 11.2, hy + 7.9 + jd, hx + 10.3, hy + 7.6 + jd * 0.6); ctx.closePath(); ctx.fill();
      if (ex !== 4) { ctx.fillStyle = '#d8ccb8'; ctx.beginPath(); ctx.moveTo(hx + 10.8, hy + 7.25); ctx.lineTo(hx + 12.5, hy + 7.15); ctx.lineTo(hx + 12.45, hy + 7.85); ctx.lineTo(hx + 10.9, hy + 7.8); ctx.closePath(); ctx.fill(); if (ex === 3) { ctx.beginPath(); ctx.moveTo(hx + 11, hy + 7.2 + jd); ctx.lineTo(hx + 12.4, hy + 7.0 + jd); ctx.lineTo(hx + 12.35, hy + 7.4 + jd); ctx.lineTo(hx + 11.1, hy + 7.6 + jd); ctx.closePath(); ctx.fill(); } } }
    else if (ex === 5) { // nghiến răng: môi kéo căng, lộ một dải răng
      ctx.fillStyle = '#cfc2ae'; ctx.beginPath(); ctx.moveTo(hx + 10.6, hy + 7.2); ctx.lineTo(hx + 12.5, hy + 7.05); ctx.lineTo(hx + 12.5, hy + 8); ctx.lineTo(hx + 10.7, hy + 7.9); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,16,12,0.75)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(hx + 10.6, hy + 7.55); ctx.lineTo(hx + 12.5, hy + 7.5); ctx.moveTo(hx + 11.4, hy + 7.2); ctx.lineTo(hx + 11.4, hy + 7.9); ctx.moveTo(hx + 12, hy + 7.15); ctx.lineTo(hx + 12, hy + 7.95); ctx.stroke();
      ctx.strokeStyle = dk + '0.7)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx + 10.6, hy + 7.2); ctx.quadraticCurveTo(hx + 9.9, hy + 7.6, hx + 10.7, hy + 7.95); ctx.stroke(); }
    else { ctx.strokeStyle = dk + '0.7)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(hx + 10.2, hy + 7.6); ctx.quadraticCurveTo(hx + 11.4, hy + 7.3, hx + 12.5, hy + 7.4); ctx.stroke(); } // miệng mím
    if (HI) { ctx.fillStyle = dk + '0.16)'; ctx.beginPath(); ctx.ellipse(hx + 11.2, hy + 9.4 + jd, 1.6, 0.6, 0, 0, 7); ctx.fill(); } }
  const mk = look.mark !== undefined ? look.mark : e.mark, beard = look.beard !== undefined ? look.beard : e.beard;
  if (mk === 'paint') { ctx.fillStyle = rgba(look.markC || e.paint || '#1a1418', 0.6); ctx.beginPath(); ctx.moveTo(hx + 2, hy - 4.4); ctx.lineTo(hx + 13, hy - 4); ctx.lineTo(hx + 12.6, hy + 0.8); ctx.lineTo(hx + 2, hy + 1.4); ctx.closePath(); ctx.fill(); }
  else if (mk && mk !== 'scar') faceMark(ctx, mk, look.markC, hx, hy);
  if (mk === 'scar') { ctx.strokeStyle = 'rgba(120,50,50,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx + 5.4, hy - 9.4); ctx.lineTo(hx + 9.8, hy + 3.6); ctx.stroke(); ctx.strokeStyle = 'rgba(255,225,205,0.45)'; ctx.lineWidth = 0.6; ctx.stroke(); ctx.strokeStyle = 'rgba(120,50,50,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i < 3; i++) { const x = hx + 6.4 + i * 1.3, y = hy - 6.4 + i * 3.8; ctx.moveTo(x - 1.3, y + 0.5); ctx.lineTo(x + 1.3, y - 0.5); } ctx.stroke(); }
  if (beard && !maskLow) drawBeard(ctx, beard, hc, hx, hy, f, jd);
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
// râu (đợt 11): khối râu theo xương hàm – phần dưới môi/cằm hạ theo độ há hàm (jd), ria mép bám môi trên; kết cấu sợi (sợi tối/sáng theo hướng mọc), mép dưới lởm chởm; vẽ trong ảnh đệm đầu nên chi tiết không tốn khung hình
const BD = {
  full: [-1.6, -0.8, 1.2, 4.6, 3.4, 8.6, 7.2, 9.8, 9.6, 8.8, 11.2, 9.8, 12.8, 10.6, 12.9, 13.6, 11.6, 16.6, 8.4, 18.6, 4.6, 18.2, 0.6, 15.4, -2.6, 10.6, -3.6, 4.4],
  long: [-1.6, -0.8, 1.2, 4.6, 3.4, 8.6, 7.2, 9.8, 9.6, 8.8, 11.2, 9.8, 12.8, 10.6, 13, 15, 11.6, 22, 9, 29, 6.4, 31.6, 4.6, 27, 1.6, 20, -1.6, 13, -3.6, 4.4],
  fork: [-1.6, -0.8, 1.2, 4.6, 3.4, 8.6, 7.2, 9.8, 9.6, 8.8, 11.2, 9.8, 12.8, 10.6, 12.9, 14, 11.6, 19, 9.4, 21.6, 6, 21, 2.6, 17.6, -1.4, 12, -3.6, 4.4],
  chin: [-2.6, -0.8, -0.6, 4.6, 2.6, 9.4, 6.6, 11.6, 10.2, 11.6, 12.2, 10.6, 12.9, 12.4, 11.8, 15.6, 8.4, 16.2, 4, 14.4, 0.4, 10.6, -2.6, 4.6, -3.8, 0],
  goatee: [8.6, 9.4, 10.6, 9.6, 12.4, 10.4, 12.7, 13, 11.6, 16.6, 9.6, 17.4, 8.2, 15, 7.8, 11.4]
};
const BDP = new Float64Array(64);
function beardPts(P, jd) { const n = P.length; for (let i = 0; i < n; i += 2) { const x = P[i], y = P[i + 1], k = y > 8.4 ? Math.max(0, Math.min(1, (x + 1.5) / 10)) : 0; BDP[i] = x - k * jd * 0.25; BDP[i + 1] = y + k * jd; } return n; }
function beardPath(ctx, hx, hy, n, rag) { ctx.beginPath(); const mx = (i) => (BDP[i] + BDP[(i + 2) % n]) / 2, my = (i) => (BDP[i + 1] + BDP[(i + 3) % n]) / 2; ctx.moveTo(hx + mx(n - 2), hy + my(n - 2));
  for (let i = 0; i < n; i += 2) { let x = BDP[i], y = BDP[i + 1]; if (rag && y > 11 && i % 4 === 2) { y += 1.6; x -= 0.4; } ctx.quadraticCurveTo(hx + x, hy + y, hx + mx(i), hy + my(i)); } ctx.closePath(); }
function beardStrands(ctx, hx, hy, n, c, cnt, len, ang, seed) { // sợi râu cắt theo khối (đã clip): tối trước, sáng sau
  let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (let i = 0; i < n; i += 2) { x0 = Math.min(x0, BDP[i]); x1 = Math.max(x1, BDP[i]); y0 = Math.min(y0, BDP[i + 1]); y1 = Math.max(y1, BDP[i + 1]); }
  for (let pass = 0; pass < 3; pass++) { ctx.strokeStyle = pass === 0 ? rgba(mix(c, '#000000', 0.55), 0.55) : pass === 1 ? rgba(mix(c, '#000000', 0.3), 0.5) : rgba(mix(c, '#fff4e4', 0.45), 0.45); ctx.lineWidth = pass === 2 ? 0.42 : 0.55; ctx.beginPath();
    for (let i = 0; i < cnt; i++) { const r1 = hrn(i + pass * 97, seed), r2 = hrn(i * 3 + pass, seed + 1), x = x0 + r1 * (x1 - x0), y = y0 + r2 * (y1 - y0), a = ang + (hrn(i, seed + 2) - 0.5) * 0.5 - (x - 6) * 0.03, L = len * (0.6 + hrn(i, seed + 3) * 0.8);
      if (pass === 2 && x < (x0 + x1) * 0.5 - 1) continue; ctx.moveTo(hx + x, hy + y); ctx.quadraticCurveTo(hx + x + Math.cos(a) * L * 0.5 + 0.4, hy + y + Math.sin(a) * L * 0.5, hx + x + Math.cos(a) * L, hy + y + Math.sin(a) * L); } ctx.stroke(); } }
function mustache(ctx, hx, hy, c, droop, flat) { // ria mép: phủ môi trên, hai đuôi rủ qua khoé miệng
  ctx.beginPath(); ctx.moveTo(hx + 12.6, hy + 5.1); ctx.quadraticCurveTo(hx + 13.4, hy + 6.4, hx + 12.8, hy + 7.1); ctx.quadraticCurveTo(hx + 11.2, hy + 6.7, hx + 10.2, hy + 7.4); ctx.quadraticCurveTo(hx + 9.2, hy + 8.4 + droop * 0.5, hx + 8.6 + droop * 0.06, hy + 8.6 + droop);
  ctx.quadraticCurveTo(hx + 8, hy + 8.4 + droop * 0.4, hx + 8.4, hy + 6.8); ctx.quadraticCurveTo(hx + 9.6, hy + 5, hx + 12.6, hy + 5.1); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
  ctx.strokeStyle = rgba(mix(c, '#0a0608', 0.6), 0.7); ctx.lineWidth = 0.5; ctx.stroke(); if (flat) return;
  ctx.strokeStyle = rgba(mix(c, '#000000', 0.45), 0.6); ctx.lineWidth = 0.4; ctx.beginPath(); for (let i = 0; i < 6; i++) { const x = hx + 12.2 - i * 0.7, y = hy + 5.4 + i * 0.12; ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 0.8, y + 1.2, x - 1.4 - (i > 3 ? 0.4 : 0), y + 2 + (i > 3 ? droop * 0.5 : 0)); } ctx.stroke();
  ctx.strokeStyle = rgba(mix(c, '#fff4e4', 0.5), 0.4); ctx.beginPath(); ctx.moveTo(hx + 12.4, hy + 5.4); ctx.quadraticCurveTo(hx + 11, hy + 5.6, hx + 9.6, hy + 6.6); ctx.stroke(); }
function drawBeard(ctx, b, c, hx, hy, f, jd) {
  jd = jd || 0; const cc = c.length === 4 ? '#ffffff' : c, seed = b.length * 7 + 3;
  if (b === 'stubble') { const n = beardPts(BD.chin, jd); BDP[0] = -2.6; beardPath(ctx, hx, hy, n, false); ctx.fillStyle = rgba(cc, 0.16); ctx.fill(); if (HI) { ctx.save(); ctx.clip(); ctx.fillStyle = rgba(mix(cc, '#000000', 0.2), 0.45);
      for (let i = 0; i < 140; i++) { const x = -3 + hrn(i, 5) * 16.5, y = -0.5 + hrn(i, 6) * 17; ctx.fillRect(hx + x, hy + y + (y > 8.4 ? jd * Math.max(0, Math.min(1, (x + 1.5) / 10)) : 0), 0.32, 0.32); } ctx.restore(); }
    ctx.fillStyle = rgba(cc, 0.22); ctx.beginPath(); ctx.moveTo(hx + 12.6, hy + 5.2); ctx.quadraticCurveTo(hx + 10.4, hy + 5.6, hx + 9.6, hy + 7.2); ctx.lineTo(hx + 10.4, hy + 7.2); ctx.quadraticCurveTo(hx + 11.4, hy + 6.6, hx + 12.8, hy + 6.8); ctx.closePath(); ctx.fill(); return; }
  if (b === 'mustache') { mustache(ctx, hx, hy, cc, 7.4, !HI); // ria rủ dài (kiểu tướng): hai dải buông xuống qua cằm
    ctx.beginPath(); ctx.moveTo(hx + 8.8, hy + 8.4); ctx.quadraticCurveTo(hx + 8, hy + 12, hx + 8.4, hy + 16.6 + jd * 0.3); ctx.lineTo(hx + 9.4, hy + 16 + jd * 0.3); ctx.quadraticCurveTo(hx + 9.2, hy + 12, hx + 9.8, hy + 8.4); ctx.closePath(); ctx.fillStyle = mix(cc, '#000000', 0.08); ctx.fill(); return; }
  const P = BD[b] || BD.full, n = beardPts(P, jd), g = mix(cc, '#000000', 0.1);
  beardPath(ctx, hx, hy, n, b !== 'goatee');
  if (!HI) { ctx.fillStyle = g; ctx.fill(); }
  else { const gr = ctx.createLinearGradient(hx + 13, hy + 4, hx - 2, hy + 18); gr.addColorStop(0, lt(g, 0.12)); gr.addColorStop(0.45, g); gr.addColorStop(1, lt(g, -0.42)); ctx.fillStyle = gr; ctx.fill(); }
  ctx.strokeStyle = rgba(mix(cc, '#0a0608', 0.62), 0.75); ctx.lineWidth = 0.6; ctx.stroke();
  if (HI) { ctx.save(); ctx.clip(); const big = b === 'long' ? 1.4 : 1; beardStrands(ctx, hx, hy, n, g, b === 'goatee' ? 18 : b === 'chin' ? 34 : Math.round(52 * big), 3.6 * big, 1.66, seed);
    ctx.fillStyle = 'rgba(30,12,8,0.22)'; ctx.beginPath(); ctx.ellipse(hx + 3, hy + 6 + jd * 0.3, 5, 3.4, 0.5, 0, 7); ctx.fill(); ctx.restore(); } // khuất dưới gò má
  if (b === 'fork') { // hai bím râu buộc vòng đồng
    ctx.lineCap = 'round'; const y0 = hy + 18.6 + jd; for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? g : OL; ctx.lineWidth = pass ? 2.4 : 3.8; ctx.beginPath(); ctx.moveTo(hx + 5.4 - jd * 0.2, y0); ctx.lineTo(hx + 4.8 - jd * 0.2, y0 + 8.6); ctx.moveTo(hx + 9 - jd * 0.2, y0 - 0.6); ctx.lineTo(hx + 9.6 - jd * 0.2, y0 + 7.8); ctx.stroke(); }
    ctx.fillStyle = '#9a8458'; ctx.fillRect(hx + 3.6 - jd * 0.2, y0 + 4.6, 2.6, 1.6); ctx.fillRect(hx + 8 - jd * 0.2, y0 + 4, 2.6, 1.6); }
  if (b !== 'chin') mustache(ctx, hx, hy, mix(cc, '#000000', 0.04), b === 'goatee' ? 0.6 : 1.6, !HI);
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
let HWEAR = 0; const HEADK = 0.74, HGR = new Map(), TGR = new Map(); let WG = null;
function headPath(ctx, hx, hy, jd) {
  const j = jd || 0;
  ctx.beginPath(); ctx.moveTo(hx + 9.4, hy - 10.2);
  ctx.quadraticCurveTo(hx + 11.7, hy - 7.4, hx + 11.6, hy - 4.6); // trán
  ctx.quadraticCurveTo(hx + 12.5, hy - 3.4, hx + 11.7, hy - 2.1); // gờ mày
  ctx.quadraticCurveTo(hx + 11.2, hy - 1.2, hx + 11.6, hy - 0.4); // hốc mắt
  ctx.quadraticCurveTo(hx + 13.4, hy + 1.8, hx + 14.4, hy + 3.5); // sống mũi
  ctx.quadraticCurveTo(hx + 14.5, hy + 4.7, hx + 12.7, hy + 4.8); // chóp mũi
  ctx.lineTo(hx + 12.5, hy + 5.7);
  ctx.quadraticCurveTo(hx + 13.2, hy + 6.4, hx + 12.7, hy + 7.2); // môi trên
  ctx.lineTo(hx + 12.3 - j * 0.1, hy + 7.5 + j * 0.9);
  ctx.quadraticCurveTo(hx + 12.9 - j * 0.25, hy + 8.3 + j, hx + 12.1 - j * 0.25, hy + 9.1 + j); // môi dưới (hạ theo hàm)
  ctx.quadraticCurveTo(hx + 11.4 - j * 0.25, hy + 9.6 + j, hx + 11.9 - j * 0.25, hy + 10.6 + j);
  ctx.quadraticCurveTo(hx + 12.5 - j * 0.25, hy + 12.9 + j, hx + 10.2 - j * 0.2, hy + 13.7 + j); // cằm
  ctx.quadraticCurveTo(hx + 5.6, hy + 14.1 + j * 0.7, hx + 1.2, hy + 10.6 + j * 0.25); // dưới hàm → góc hàm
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
// ---------- đầu (sọ, mặt, khối tóc): vẽ vector; headSprite đệm kết quả thành ảnh ----------
function headCore(ctx, f, v, look, e, hx, hy, skin, C, O, flat, white, sil, ex, maskLow, hair, hsw, time) {
  headPath(ctx, hx, hy, maskLow ? 0 : JAW[ex]); ctx.lineJoin = 'round';
  if (flat) { ctx.fillStyle = C(skin); ctx.fill(); } else { const sc = C(skin), hk2 = sc + LKEY; let g = HGR.get(hk2); if (!g) { if (HGR.size > 200) HGR.clear(); g = ctx.createLinearGradient(1, 0, -1, 0); g.addColorStop(0, lt(sc, 0.1)); g.addColorStop(0.36, sc); g.addColorStop(0.5, lt(sc, -0.1)); g.addColorStop(0.6, lt(sc, -0.3)); g.addColorStop(1, lt(sc, -0.46)); HGR.set(hk2, g); }
    // hướng sáng trong hệ toạ độ đầu (đã nghiêng), pha chút thiên hướng mặt-trước để mặt luôn đọc được khi ngược sáng
    let gx = HGX + 0.8, gy = HGY - 0.1; const gl = Math.hypot(gx, gy) || 1; gx = gx / gl * 12.5; gy = gy / gl * 12.5;
    ctx.save(); ctx.translate(hx - 0.5, hy - 1); ctx.transform(gx, gy, -gy, gx, 0, 0); ctx.fillStyle = g; ctx.fill(); ctx.restore(); }
  ctx.strokeStyle = flat ? O : rgba(mix(skin, '#140806', 0.74), 0.85); ctx.lineWidth = 1.1; ctx.stroke();
  if (!flat) headShade(ctx, hx, hy, skin, C);
  if (!flat && HWEAR) { ctx.fillStyle = 'rgba(120,98,72,' + (0.12 + HWEAR * 0.08) + ')'; ctx.beginPath(); ctx.ellipse(hx + 5.6, hy + 4.6, 4.2, 2.6, 0.4, 0, 7); ctx.ellipse(hx + 3, hy - 9.6, 3.4, 1.8, -0.2, 0, 7); ctx.fill();
    if (HWEAR > 1) { ctx.strokeStyle = 'rgba(150,64,48,0.42)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(hx + 9.6, hy - 7.6); ctx.lineTo(hx + 7.6, hy - 6.4); ctx.moveTo(hx + 9.8, hy - 6.8); ctx.lineTo(hx + 8, hy - 5.8); ctx.stroke(); ctx.fillStyle = 'rgba(110,60,70,0.16)'; ctx.beginPath(); ctx.ellipse(hx + 7.4, hy + 3.2, 2.4, 1.6, 0.3, 0, 7); ctx.fill(); } }
  if (!white && !sil) drawFace(ctx, f, look, e, hx, hy, skin, maskLow, ex);
  if (hair) drawHair(ctx, look, hx, hy, hsw, time, flat, 2);
}
// ảnh đệm đầu: khung (−HSX…+HSW−HSX) × (−HSY…) theo đơn vị đầu; độ phân giải theo bậc nửa quãng tám của tỉ lệ màn hình
const HSX = 22, HSY = 25, HSW = 42, HSH = 60, HC = new Map(); let HCACHE = typeof document !== 'undefined';
function headSprite(ctx, f, v, look, e, skin, C, ex, maskLow, hair, hk, hsw, time) {
  const m = ctx.getTransform(), dpu = Math.hypot(m.a, m.b); if (!(dpu > 0.3)) return null;
  // (đợt 30) chống "đánh nhau với bộ đệm": độ phân giải có trễ (máy quay zoom ra vào không tạo lại ảnh mỗi nhịp), hướng sáng 0,4 rad/bậc
  const rt = Math.min(9, Math.pow(2, Math.ceil(Math.log2(dpu) * 2) / 2)); if (!v.hRes || rt > v.hRes || rt < v.hRes * 0.6) v.hRes = rt; const res = v.hRes, la = Math.round(Math.atan2(HGY, HGX) / 0.5);
  const fx = f.fx || {}, key = (look.skin || '') + (look.hair || '') + (look.hairC || '') + (look.beard || '') + (look.mark || '') + (look.markC || '') + (look.eye || '') + '|' + e.beard + e.mark + e.paint + (e.boss ? 1 : 0) + '|' + (fx.gold ? 1 : 0) + (fx.rage > 0 ? 1 : 0) + ex + (maskLow ? 1 : 0) + (hair ? 1 : 0) + HWEAR + hk + LKEY + RIMS + '|' + la + '|' + res;
  let sp = HC.get(key); if (sp) { HC.delete(key); HC.set(key, sp); return sp; }
  try { const c = document.createElement('canvas'); c.width = Math.ceil(HSW * res); c.height = Math.ceil(HSH * res); const g = c.getContext('2d'); if (!g) { HCACHE = false; return null; }
    g.setTransform(res, 0, 0, res, HSX * res, HSY * res); const hi = HI, gx = HGX, gy = HGY; HI = res >= 2; HGX = Math.cos(la * 0.5); HGY = Math.sin(la * 0.5);
    headCore(g, f, v, look, e, 0, 0, skin, C, OL, false, false, false, ex, maskLow, hair, hsw, time); HI = hi; HGX = gx; HGY = gy;
    sp = { c }; HC.set(key, sp); if (HC.size > 96) HC.delete(HC.keys().next().value); return sp; } catch (err) { HCACHE = false; return null; }
}
// Vẽ nhân vật hình người. ctx đã dịch tới chân nhân vật, đã lật theo hướng nhìn.
// =====================================================================================================================
// ---------- tung chiêu (đợt 12): bàn tay theo thế, vũ khí cất/rút, điểm phát chiêu ----------
const CH = new Float32Array(10);
// hướng ngón tay (độ, quy ước tư thế) → góc canvas; cổ tay chỉ gập ±95° quanh hướng cẳng tay
function fingerA(fa, deg) { if (deg == null) return fa; let a = Math.atan2(Math.cos(deg * R), Math.sin(deg * R)), d = a - fa; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); return fa + Math.max(-1.66, Math.min(1.66, d)); }
// ngón: [độ xoè, độ cong] theo hình tay; ngón cái [góc dang, cong]
const CHS = { palm: [1.6, 0.14, -0.95, 0.25], claw: [2.3, 0.8, -1.05, 0.55], cup: [0.7, 1.3, -0.6, 0.95], knife: [0.12, 0.04, -0.28, 0.1], seal: [0.1, 0.02, -0.3, 0.1] };
const CF_Y = [-2.7, -0.9, 0.9, 2.6], CF_L = [7.4, 8.3, 7.8, 6.2], CF_W = [1.55, 1.6, 1.5, 1.3], CF_S = [-0.12, -0.04, 0.04, 0.12];
// bàn tay tung chiêu: spec = [hình, hướng ngón, phía lòng bàn tay ±1]; vẽ trong hệ +x = hướng ngón, lòng bàn tay quay về +y (lật theo phía)
function castHand(ctx, x, y, fa, spec, col, O, flat, kind, back) {
  const sh = spec[0], a = fingerA(fa, spec[1]);
  if (sh === 'fist' || sh === 'grip' || sh === 'pinch') { hand(ctx, x, y, spec[1] == null ? fa : a, col, O, flat, false, kind); return; }
  if (sh === 'point' || sh === 'two') { hand(ctx, x, y, a, col, O, flat, false, kind); ctx.save(); ctx.translate(x, y); ctx.rotate(a); const k = kind === 2 ? 1.2 : 1.07; ctx.scale(k, (spec[2] || 1) * k); ctx.lineCap = 'round';
    for (let i = sh === 'two' ? 1 : 0; i >= 0; i--) { const yy = -3 + i * 2.3; ctx.strokeStyle = O; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(6.4, yy); ctx.lineTo(15.4 - i * 0.6, yy + 0.4); ctx.stroke(); ctx.strokeStyle = i ? (flat ? col : tone(col, -0.12)) : col; ctx.lineWidth = 3.1; ctx.stroke();
      if (!flat && HI && !kind) { ctx.fillStyle = 'rgba(255,236,220,0.45)'; ctx.beginPath(); ctx.ellipse(14.4 - i * 0.6, yy - 0.2, 0.9, 0.6, 0, 0, 7); ctx.fill(); } }
    ctx.restore(); return; }
  const P = CHS[sh] || CHS.palm, sp = P[0], cu = P[1], sd = spec[2] || 1, dk = kind === 2 ? 'rgba(6,4,10,0.5)' : 'rgba(46,16,10,0.42)', shc = flat ? col : tone(col, kind === 2 ? -0.22 : -0.2);
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); const k = kind === 2 ? 1.18 : 1.06; ctx.scale(k, sd * k); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // ngón: út (xa) → trỏ (gần); mỗi ngón hai đốt, cong về phía lòng bàn tay
  for (let i = 3; i >= 0; i--) { const L = CF_L[i], a1 = CF_S[i] * sp + cu * 0.42, a2 = CF_S[i] * sp + cu * 1.22, bx = 4.6, by = CF_Y[i] * (0.9 + sp * 0.06), m = L * 0.55,
      mx = bx + Math.cos(a1) * m, my = by + Math.sin(a1) * m, tx = mx + Math.cos(a2) * (L - m), ty = my + Math.sin(a2) * (L - m), w = CF_W[i];
    ctx.strokeStyle = O; ctx.lineWidth = w * 2 + 1.3; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = i >= 2 ? shc : col; ctx.lineWidth = w * 2; ctx.stroke();
    if (!flat && HI) { ctx.strokeStyle = dk; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(mx - Math.sin(a1) * w, my + Math.cos(a1) * w); ctx.lineTo(mx + Math.sin(a1) * w * 0.4, my - Math.cos(a1) * w * 0.4); ctx.stroke();
      if (!kind) { ctx.fillStyle = 'rgba(255,236,220,0.42)'; ctx.beginPath(); ctx.ellipse(tx - Math.cos(a2) * 0.9, ty - Math.sin(a2) * 0.9, 0.9, 0.6, a2, 0, 7); ctx.fill(); } } }
  // lòng / mu bàn tay
  ctx.beginPath(); ctx.moveTo(-2.8, -3.4); ctx.quadraticCurveTo(1, -4.4, 5, -3.6); ctx.quadraticCurveTo(5.9, 0, 5, 3.4); ctx.quadraticCurveTo(1, 4.2, -2.8, 3.2); ctx.quadraticCurveTo(-3.8, 0, -2.8, -3.4); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1; ctx.stroke();
  if (!flat) { ctx.fillStyle = kind === 2 ? 'rgba(6,4,10,0.3)' : 'rgba(40,14,10,0.22)'; ctx.beginPath(); ctx.moveTo(-2.8, 0.8); ctx.quadraticCurveTo(1.6, 1.6, 5.4, 1); ctx.quadraticCurveTo(5.4, 3, 5, 3.4); ctx.quadraticCurveTo(1, 4.2, -2.8, 3.2); ctx.closePath(); ctx.fill();
    if (HI) { ctx.strokeStyle = dk; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(4.6, -3); ctx.quadraticCurveTo(5.6, 0, 4.6, 3); ctx.stroke(); } }
  // ngón cái: dang ra phía mu, hai đốt
  { const ta = P[2], tc = P[3], bx = 0.6, by = -3.2, m = 3.6, mx = bx + Math.cos(ta) * m, my = by + Math.sin(ta) * m, a2 = ta + tc, tx = mx + Math.cos(a2) * 3.4, ty = my + Math.sin(a2) * 3.4;
    ctx.strokeStyle = O; ctx.lineWidth = 4.8; ctx.beginPath(); ctx.moveTo(bx - 0.8, by + 0.6); ctx.lineTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke(); ctx.strokeStyle = back ? shc : col; ctx.lineWidth = 3.5; ctx.stroke(); }
  ctx.restore(); }
// IK tay sau tới đúng tay trước + độ lệch khoá (hai lòng bàn tay áp nhau / nắm cổ tay), khuỷu gập đúng chiều
function castJoin(v) { const tx = J[8] + v.jo[0], ty = J[9] + v.jo[1], sx = J[24], sy = J[25], L1 = 30, L2 = 27, dx = tx - sx, dy = ty - sy, d = Math.min((L1 + L2) * 0.995, Math.max(8, Math.hypot(dx, dy))), b = Math.atan2(dy, dx), al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  let ex = sx + Math.cos(b + al) * L1, ey = sy + Math.sin(b + al) * L1; { const uA = Math.atan2(ex - sx, ey - sy) / R, fA = Math.atan2(tx - ex, ty - ey) / R, bd = fA - uA; if (bd - 360 * Math.round(bd / 360) < 0) { ex = sx + Math.cos(b - al) * L1; ey = sy + Math.sin(b - al) * L1; } }
  const hx = ex + (tx - ex) * Math.min(1, L2 / (Math.hypot(tx - ex, ty - ey) || 1)), hy = ey + (ty - ey) * Math.min(1, L2 / (Math.hypot(tx - ex, ty - ey) || 1)), w = Math.min(1, v.jn);
  J[10] += (ex - J[10]) * w; J[11] += (ey - J[11]) * w; J[12] += (hx - J[12]) * w; J[13] += (hy - J[13]) * w; }
// vũ khí lúc cất: hông = giắt/tra bao chéo sau hông, chuôi ra trước; sau lưng = lưỡi chúc xuống, chuôi nhô qua vai (kiếm lớn) hoặc cán chéo lưng, đầu nhô trên vai (búa, giáo, súng, cung)
const SXF = { x: 0, y: 0, a: 0, x2: 0, y2: 0, a2: 0, layer: 'hand', s: 0 };
function stowXf(f, v, wAng) { const m = v.cStow, ux = J[2] - J[0], uy = J[3] - J[1], ul = Math.hypot(ux, uy) || 1, tx = ux / ul, ty = uy / ul, nx = -ty, ny = tx, ta = Math.atan2(tx, ty) / R, bl = stowKind(f) === 'blade';
  // nx,ny: pháp tuyến hướng ra trước ngực (nhân vật nhìn sang phải)
  const fx = nx > 0 ? 1 : -1; let px, py, a;
  if (m === 'hip') { px = J[0] + nx * fx * 7 + tx * 4; py = J[1] + ny * fx * 7 + ty * 4; a = ta + 126; }
  else if (bl) { const L = (f.w.draw && f.w.draw.len) || 60; px = J[2] - nx * fx * 6 - tx * 4; py = J[3] - ny * fx * 6 - ty * 4; a = ta + (L >= 90 ? 140 : 156); }
  else { const L = (f.w.draw && f.w.draw.len) || 60; px = J[0] + tx * 30 - nx * fx * 7 - tx * Math.max(0, L * 0.5 - 40); py = J[1] + ty * 30 - ny * fx * 7 - ty * Math.max(0, L * 0.5 - 40); a = ta + 22; }
  const s = ease(Math.min(1, v.wS)); SXF.s = s; SXF.x = J[8] + (px - J[8]) * s; SXF.y = J[9] + (py - J[9]) * s; SXF.a = stowA(m, wAng, a, s);
  SXF.x2 = SXF.x - tx * 3; SXF.y2 = SXF.y - ty * 3; SXF.a2 = SXF.a + (m === 'hip' ? -12 : 10); SXF.layer = s < 0.5 ? 'hand' : m === 'back' ? 'back' : 'hip'; return SXF; }
// vẽ vũ khí ở chỗ cất (+ bao kiếm khi đã tra vào hông)
function drawStowed(ctx, f, v, so, time, flat) { const w = f.w, d = w.draw || {};
  if (d.twin) drawWeapon(ctx, { draw: { ...d, twin: 0 }, id: w.base || w.id }, so.x2, so.y2, so.a2, f, false, time);
  drawWeapon(ctx, w, so.x, so.y, so.a, f, false, time);
  if (so.s > 0.75 && v.cStow === 'hip' && (d.t === 'blade' || d.t === 'saber') && !flat) sheath(ctx, d, so.x, so.y, so.a, (so.s - 0.75) / 0.25); }
// bao kiếm: ống sơn mài sẫm phủ lưỡi, đai buộc, chuôi bịt đồng ở mũi
function sheath(ctx, d, x, y, a, k) { const L = (d.len || 60) * 0.96, W = Math.max(2.2, Math.min(5.2, (d.w || 6) * 0.48 + 1.4)), ux = Math.sin(a * R), uy = Math.cos(a * R);
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(uy, ux)); ctx.globalAlpha *= k; const c = d.curve ? 3 : 0;
  ctx.beginPath(); ctx.moveTo(6, -W); ctx.quadraticCurveTo(L * 0.55, -W - c, L, -W * 0.7 - c); ctx.quadraticCurveTo(L + 2.2, 0 - c, L, W * 0.7 - c); ctx.quadraticCurveTo(L * 0.55, W - c, 6, W); ctx.closePath();
  ctx.fillStyle = '#231a1c'; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 1; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,210,0.16)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(8, -W * 0.55); ctx.quadraticCurveTo(L * 0.55, -W * 0.55 - c, L - 3, -W * 0.4 - c); ctx.stroke();
  ctx.fillStyle = '#8a6a3a'; ctx.fillRect(6, -W - 0.4, 2.4, W * 2 + 0.8); ctx.beginPath(); ctx.moveTo(L - 7, -W * 0.8 - c); ctx.lineTo(L + 1.6, -W * 0.5 - c); ctx.lineTo(L + 1.6, W * 0.5 - c); ctx.lineTo(L - 7, W * 0.8 - c); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5a2a22'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(14, -W - 0.6); ctx.lineTo(14, W + 0.6); ctx.moveTo(19, -W - 0.6); ctx.lineTo(19, W + 0.6); ctx.stroke();
  ctx.restore(); }
// điểm tay / điểm phát chiêu trong hệ toạ độ của drawFighter (trước biến đổi cục bộ của drawHuman) – scene đổi ra toạ độ thế giới
function castLocal(f, v, tip, hS, lift, rot, cy, ex) {
  const H = v.hl || (v.hl = new Float32Array(6)), cs = v.ccs, side = v.cSide === 'B' ? 1 : 0;
  let ox, oy; const fx = side ? CH[2] : CH[0], fy = side ? CH[3] : CH[1], exx = side ? CH[6] : CH[4], exy = side ? CH[7] : CH[5], fl = Math.hypot(fx - exx, fy - exy) || 1;
  const org = cs ? cs.org : 'C', sp = v.hsF || v.hsB, ext = sp && (sp[0] === 'point' || sp[0] === 'two') ? 14 : sp && sp[0] === 'fist' ? 8 : 7;
  if (org === 'mid') { ox = (CH[0] + CH[2]) / 2; oy = (CH[1] + CH[3]) / 2; const hx = ((CH[0] - CH[4]) + (CH[2] - CH[6])) / 2, hy = ((CH[1] - CH[5]) + (CH[3] - CH[7])) / 2, hl = Math.hypot(hx, hy) || 1; ox += hx / hl * 5; oy += hy / hl * 5; }
  else if (org === 'mouth') { ox = CH[8] + 10; oy = CH[9] + 4; } else if (org === 'eye') { ox = CH[8] + 9; oy = CH[9] - 2; }
  else if (org === 'up') { ox = (CH[0] + CH[2]) / 2; oy = Math.min(CH[1], CH[3]) - (f.st === 'cast' && v.cRel ? 6 : 24); }
  else if (org === 'S') { ox = side ? CH[0] : CH[2]; oy = side ? CH[1] : CH[3]; }
  else if (org === 'W' && tip) { ox = tip[2]; oy = tip[3]; }
  else { ox = fx + (fx - exx) / fl * ext; oy = fy + (fy - exy) / fl * ext; }
  const P = [CH[0], CH[1], CH[2], CH[3], ox, oy];
  for (let i = 0; i < 6; i += 2) { let x = P[i], y = P[i + 1]; if (rot) { const c = Math.cos(rot * R), s2 = Math.sin(rot * R), dx = x, dy = y - cy; x = c * dx - s2 * dy; y = s2 * dx + c * dy + cy + ex; } y += lift; H[i] = x * hS; H[i + 1] = y * hS; }
  v.hlT = performance.now(); }
// găng/bao tay (ô giáp 'hands'): ống bảo vệ cẳng tay từ giữa cẳng tới cổ tay – vải quấn có vòng quấn chéo, bao mây/da có dây buộc, giáp tay kim loại có nẹp viền; móng vuốt ở mu bàn tay
function armGuard(ctx, ex, ey, hx, hy, L, C, O, flat, bk) {
  const t = L.t, dx = hx - ex, dy = hy - ey, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, a0 = t === 'wrap' ? 0.5 : t === 'glove' ? 0.66 : 0.38, a1 = t === 'glove' ? 0.9 : 0.88;
  const x0 = ex + dx * a0, y0 = ey + dy * a0, x1 = ex + dx * a1, y1 = ey + dy * a1, w = t === 'gauntlet' || t === 'talon' ? 5.2 : t === 'wrap' ? 4.2 : 4.7, nx = -uy * w, ny = ux * w, c = mute(L.c), c0 = bk ? shade(c, -0.28) : c;
  ctx.fillStyle = C(c0); ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0 + nx * 0.92, y0 + ny * 0.92); ctx.lineTo(x1 + nx, y1 + ny); ctx.lineTo(x1 - nx, y1 - ny); ctx.lineTo(x0 - nx * 0.92, y0 - ny * 0.92); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (flat) return;
  const tr = L.trim || shade(c, -0.4), c2 = L.c2 && L.c2 !== L.c ? L.c2 : tr;
  if (t === 'wrap') { ctx.strokeStyle = rgba(shade(c, -0.35), 0.8); ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i < 4; i++) { const u = (i + 0.5) / 4, px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u; ctx.moveTo(px + nx - ux * 2, py + ny - uy * 2); ctx.lineTo(px - nx + ux * 2, py - ny + uy * 2); } ctx.stroke(); }
  else { ctx.strokeStyle = C(bk ? shade(c2, -0.25) : c2); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x1 + nx * 1.05, y1 + ny * 1.05); ctx.lineTo(x1 - nx * 1.05, y1 - ny * 1.05); ctx.moveTo(x0 + nx, y0 + ny); ctx.lineTo(x0 - nx, y0 - ny); ctx.stroke();
    if (t === 'bracer') { ctx.lineWidth = 0.9; ctx.strokeStyle = rgba(shade(c, -0.45), 0.8); ctx.beginPath(); for (let i = 1; i < 3; i++) { const u = i / 3, px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u; ctx.moveTo(px + nx, py + ny); ctx.lineTo(px - nx, py - ny); } ctx.stroke(); }
    else { ctx.fillStyle = rgba('#ffffff', bk ? 0.1 : 0.22); ctx.beginPath(); ctx.moveTo(x0 + nx * 0.7, y0 + ny * 0.7); ctx.lineTo(x1 + nx * 0.75, y1 + ny * 0.75); ctx.lineTo(x1 + nx * 0.3, y1 + ny * 0.3); ctx.lineTo(x0 + nx * 0.3, y0 + ny * 0.3); ctx.closePath(); ctx.fill(); } }
  if (L.glow && !bk) { ctx.strokeStyle = rgba(L.glow, 0.55); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 - nx * 0.2, y0 - ny * 0.2); ctx.lineTo(x1 - nx * 0.2, y1 - ny * 0.2); ctx.stroke(); }
  if (t === 'talon') { ctx.fillStyle = C(shade(c2, 0.1)); ctx.strokeStyle = O; ctx.lineWidth = 0.9; for (let i = -1; i <= 1; i++) { const bx = hx + ux * 3 + (-uy) * i * 2.6, by = hy + uy * 3 + ux * i * 2.6; ctx.beginPath(); ctx.moveTo(bx - uy * 1.2, by + ux * 1.2); ctx.lineTo(bx + ux * 7.5, by + uy * 7.5 + 1.5); ctx.lineTo(bx + uy * 1.2, by - ux * 1.2); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
}
// cờ cắm lưng (ô 'back', kiểu banner): cán tre dọc sống lưng, lá cờ dài phấp phới theo lò xo vải
function backBanner(ctx, J, L, C, O, flat, time, v) {
  const sx = J[2] - 6, sy = J[3] + 26, ex2 = J[2] - 10, ey2 = J[3] - 46, c = mute(L.c), sw = Math.sin(time * 3 + (v.seed || 0)) * 2.5 + CSW * 0.5;
  ctx.strokeStyle = O; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex2, ey2); ctx.stroke(); ctx.strokeStyle = C('#3a2a1c'); ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = C(c); ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(ex2, ey2 + 1); ctx.lineTo(ex2 - 15 + sw, ey2 + 2 + sw * 0.2); ctx.quadraticCurveTo(ex2 - 17 + sw * 1.4, ey2 + 18, ex2 - 14 + sw * 1.8, ey2 + 34); ctx.lineTo(ex2 + 1.5, ey2 + 32); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!flat) { ctx.fillStyle = C(L.trim || '#d8b45a'); ctx.beginPath(); ctx.arc(ex2 - 7 + sw * 0.9, ey2 + 14, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ex2 - 3, ey2 + 4); ctx.lineTo(ex2 - 2 + sw * 0.3, ey2 + 30); ctx.stroke(); }
}
export function drawHuman(ctx, f, v, time, opt) {
  const p = v.dp || v.p; let foot = solve(p);
  { const m = ctx.getTransform(); HI = Math.hypot(m.a, m.b) >= 2; setLight(opt && opt.light, m.a * m.d - m.b * m.c < 0 ? -1 : 1); } if (!clothTried) clothPattern(ctx);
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
  let body = null, head = null, feet = null, charm = null, hands = null, back = null; for (const id of gear) { const a = ARMOR[id]; if (!a) continue; const sl = a.slot; if (sl === 'body') body = a.look; else if (sl === 'head') head = a.look; else if (sl === 'feet') feet = a.look; else if (sl === 'hands') hands = a.look; else if (sl === 'back') back = a.look; else if (sl === 'charm') charm = a; }
  const bkT = back ? back.t : null, bkCape = bkT === 'cape' || bkT === 'mantle' || bkT === 'wings' ? 'cape' : bkT === 'cloak' || bkT === 'raincape' ? 'cloak' : null, bkScarf = bkT === 'scarf' || bkT === 'shawl' || bkT === 'sash';
  // trang phục: giáp đang mặc, hoặc bộ đồ riêng của đấu sĩ máy
  const bt = body ? body.t : e.body || 'gi', acc = mute(look.outfitC || look.outfit || f.col || '#8a6a5a'), metal = bt === 'plate' || bt === 'regalia';
  const top = body ? (bt === 'regalia' ? mix(mute(body.c), '#24212c', 0.42) : mute(body.c)) : bt === 'plate' ? mix(STEEL, acc, 0.16) : bt === 'mail' ? '#6a6c72' : bt === 'leather' ? mix(acc, '#4a3426', 0.62) : bt === 'coat' ? mix(acc, '#1c1a22', 0.3) : bt === 'vest' ? mix(acc, '#7a8a52', 0.5) : bt === 'bare' ? skin : acc;
  if (!head && e.head) { const hc = e.hc ? e.hc : e.head === 'helm' ? STEEL : e.head === 'oni' ? '#7a1e1e' : e.head === 'cowl' ? mix(acc, '#1a1820', 0.45) : e.head === 'wrap' ? mix(acc, '#c8b898', 0.55) : e.head === 'band' ? '#7a1e22' : e.head === 'mask' ? '#24222c' : e.head === 'conical' ? '#b8a070' : '#4a3a34'; head = HG[e.head] || (HG[e.head] = {}); head.t = e.head; head.c = hc; }
  const pants = metal ? mix(top, '#000000', 0.5) : mute(look.pantsC || look.pants || '#2a2638');
  const white = opt && opt.flash === true, sil = opt && opt.sil, hk = flK(opt);
  const C = (c) => (white ? '#ffffff' : sil ? sil : hk ? hitTint(c, hk) : c), O = white ? '#ffffff' : sil ? sil : OL;
  // (đợt 26) viền sáng theo nguồn sáng của bản đồ (màu rim + độ mạnh rimA): nhân vật tách khỏi nền như tranh vẽ có đèn ngược, mỗi bản đồ một sắc
  { const Lt = opt && opt.light, rc = Lt && Lt.rim ? Lt.rim : (opt && typeof opt.rim === 'string' && opt.rim[0] === '#' ? opt.rim : '#ffd9aa'), ra0 = Lt && Lt.rimA != null ? Lt.rimA : 0.3, rk = rc + ra0;
    if (rk !== RIMK) { RIMK = rk; RIMS = rgba(mix(rc, '#ffffff', 0.15), Math.min(0.42, 0.16 + ra0 * 0.36)); RIMG = rgba(rc, Math.min(0.3, 0.1 + ra0 * 0.2)); } }
  WR = 0; if (!(opt && (opt.flash === true || opt.sil)) && !f.dummy && f.maxHp > 0 && !f.clone) { if (f.hp >= f.maxHp) v.wr = 0; v.wr = Math.max(v.wr || 0, Math.min(1, 1 - f.hp / f.maxHp)); WR = v.wr; if (WR > 0.1 && !dustTried) dustPattern(ctx); }
  const bk = e.build; for (let i = 0; i < 10; i++) { AWs[i] = AW[i] * bk; LGWs[i] = LGW[i] * (0.5 + bk * 0.5); }
  // vặn người khi ra đòn: vai/tay xoay theo hông, chân xoay ít hơn
  const tw = !rag && !yw && !(opt && opt.sil) && v.twist ? Math.sin(v.twist) : 0;
  if (tw) { for (let i = 3; i < 13; i++) J[i * 2] += JZ[i] * tw * (i >= 7 && i <= 10 ? 0.35 : 1.1); hipF += 4 * tw; hipB -= 4 * tw; }
  ctx.save(); const hS = e.hS || 1; if (hS !== 1) ctx.scale(hS, hS); // vóc cao/thấp: phóng quanh gót chân
  const rot = rag || v.pivY != null ? 0 : p[12]; const lift = !rag && (f.ground || f.dead) && v.pivY == null ? -foot : 0; ctx.translate(0, lift > 0 ? 0 : lift);
  if (!(white || sil) && !rag && f.ground && !f.dead && v.pivY == null && f.st !== 'down' && lift <= 0) { footAO(ctx, J[20], J[21], foot); footAO(ctx, J[16], J[17], foot); } // bóng tiếp đất
  if (rot) { if (v.sm) { const cx = (J[0] + J[2] + J[14] + J[18]) * 0.25, cy = (J[1] + J[3] + J[15] + J[19]) * 0.25; ctx.translate(cx, cy); ctx.rotate(rot * R); ctx.translate(-cx, -cy); }
    else { const cy = J[1]; ctx.translate(0, cy + (f.st === 'down' || f.dead ? 62 : 0)); ctx.rotate(rot * R); ctx.translate(0, -cy); } }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const tc = (k) => C(shade(top, k)), flat = white || sil;
  // áo choàng / đuôi áo phía sau
  const boss = f.boss && !f.clone && !sil;
  // trùm: quầng khí u ám toả quanh thân (ảnh đệm sẵn, chỉ một lần vẽ ảnh) + tàn lửa bốc lên
  if (boss && !white && !false) bossAura(ctx, f, J, time, v.seed);
  { const cs = flat || rag ? null : clothSpring(v, f, time); CSW = cs ? cs.out : 0; CSL = cs ? cs.lift : 0; CRA = cs ? cs.lag : 0; if (CRA) { CRC = Math.cos(CRA); CRS = Math.sin(CRA); CRX = J[0]; CRY = J[1]; } }
  const capeT = bkCape && !sil ? (body && bt === 'regalia' && bkCape === 'cloak' ? 'regalia' : bkCape) : body && (bt === 'cloak' || bt === 'regalia') ? bt : boss && e.bid ? (e.cape ? 'cape' : bt === 'cloak' || bt === 'coat' ? bt : null) : boss ? 'cape' : body && bt === 'coat' ? bt : !body && e.body && f.boss && bt !== 'bare' ? 'cape' : null;
  if (capeT === 'cape') { // áo choàng trùm: dài, gấu rách tua, lót trong màu tối
    const sw = Math.sin(time * 1.7 + v.seed) * 1.6 + CSW * 1.5, cc = back && bkCape ? mute(back.c) : e.cape || mix(acc, '#100c14', 0.55), hy = J[1] + 46 - CSL * 0.8;
    ctx.fillStyle = C(cc); ctx.strokeStyle = O; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(J[2] - 2, J[3] + 2); { const x = J[0] - 34 + sw * 1.6, y = hy - 4; ctx.quadraticCurveTo(J[0] - 24 + sw, J[1] - 4, crx(x, y), cry(x, y)); }
    for (let i = 1; i <= 6; i++) { const u = i / 6, x = J[0] - 34 + sw * 1.6 + (34 + 6 - sw * 0.8) * u, y = hy - 4 + Math.sin(u * Math.PI) * 6 + (i % 2 ? 7 : 0) + Math.sin(time * 6 + i * 1.7) * 1.4; ctx.lineTo(crx(x, y), cry(x, y)); }
    ctx.lineTo(J[0] + 6, J[1] + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(J[2] - 2, J[3] + 16); ctx.quadraticCurveTo(J[0] - 8 + sw * 0.5, J[1] + 10, J[0] - 8 + sw * 0.9, hy + 4); ctx.stroke();
      if (HI || (back && bkCape)) { ctx.strokeStyle = rgba(back && bkCape ? (bkT === 'cape' && back.c2 === back.c ? back.trim : back.c2) : '#c8a24a', 0.7); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(J[2] - 2, J[3] + 3); ctx.quadraticCurveTo(J[0] - 22 + sw, J[1] - 3, J[0] - 32 + sw * 1.6, hy - 6); ctx.stroke(); } }
  } else if (capeT) {
    const sw = Math.sin(time * 1.9 + v.seed) * 1.8 + CSW * 1.4, len = capeT === 'coat' ? 46 : 70, cc = back && bkCape ? (bkT === 'raincape' ? mix(mute(back.c), '#8a7a4a', 0.35) : mute(back.c)) : capeT === 'coat' ? shade(top, -0.2) : capeT === 'regalia' ? '#6a1622' : capeT === 'cape' ? mix(acc, '#100c14', 0.5) : shade(top, -0.15);
    const tx0 = J[0] - 26 + sw * 1.5, ty0 = J[1] + len - 30 - CSL * 0.9, mx0 = J[0] - 8 + sw, my0 = J[1] + len - 26, tx = crx(tx0, ty0), ty = cry(tx0, ty0), mx = crx(mx0, my0), my = cry(mx0, my0);
    ctx.fillStyle = C(cc); ctx.strokeStyle = O; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(J[2] - 4, J[3] + 4); ctx.quadraticCurveTo(J[0] - 22 + sw, J[1] + 10, tx, ty); ctx.lineTo((tx + mx) / 2 + 1, (ty + my) / 2 + 3); ctx.lineTo(mx, my); ctx.lineTo(J[0] + 4, J[1] + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(J[2] - 6, J[3] + 12); ctx.quadraticCurveTo(J[0] - 14 + sw * 0.6, J[1] + 8, (tx + mx) / 2, (ty + my) / 2); ctx.moveTo(J[2] - 2, J[3] + 14); ctx.quadraticCurveTo(J[0] - 6 + sw * 0.4, J[1] + 10, mx + 2, my - 4); ctx.stroke();
      if (capeT === 'regalia' || (back && bkCape)) { ctx.strokeStyle = back && bkCape ? back.trim : '#c8a24a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo((tx + mx) / 2 + 1, (ty + my) / 2 + 3); ctx.lineTo(mx, my); ctx.stroke(); } }
  }
  if (bkT === 'banner' && !sil) backBanner(ctx, J, back, C, O, flat, time, v);
  // tay sau, chân sau
  // cầm hai tay: vũ khí nặng, cán dài, súng lớn → tay sau nắm vào cán/thân súng (IK hai đoạn)
  const wAng = rag ? Math.atan2(J[8] - J[6], J[9] - J[7]) / R + 10 : yw ? Math.atan2(Math.sin(p[11] * R) * Math.max(0.25, yw[0]), Math.cos(p[11] * R)) / R : p[11];
  let twoG = false; { const d = f.w.draw || {}, gun = f.w.kind === 'gun', two = !rag && !(opt && opt.noWeapon) && !d.twin && !d.shield && (gun ? d.t !== 'bow' && d.t !== 'xbow' : f.w.g === 'heavy' || d.t === 'pole' || d.t === 'bat' || styleOf(f) === 'katana' || styleOf(f) === 'great');
    const gk = gun ? 1 : v.gk == null ? 1 : v.gk;
    if (two && (gun ? f.st !== 'hit' && f.st !== 'down' && f.st !== 'dodge' && ((f.st !== 'cast' && f.st !== 'chan') || castGrip(v)) && !((v.wS || 0) > 0.02) && !(f.st === 'atk' && f.mv && f.mv.pose === 'kick' && !f.mv.leg) : gk > 0.02 && (gk < 0.98 || gripWant(f, v)))) {
      const ux = Math.sin(wAng * R), uy = Math.cos(wAng * R), off = gun ? (rifle(d) ? (d.len || 30) * 0.42 : (d.len || 30) >= 34 || d.wide || d.tube || d.barrels ? 15 : 3) : twoOff(f, J[8], J[9], ux, uy, J[24], J[25]), gx = J[8] + ux * (off || 0), gy = J[9] + uy * (off || 0), sx = J[24], sy = J[25];
      const L1 = 30, L2 = 27, dx = gx - sx, dy = gy - sy, dd = Math.hypot(dx, dy);
      if (off != null && dd < (L1 + L2) * 0.99 && dd > 8) { const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * dd)))), base = Math.atan2(dy, dx);
        // khuỷu tay sau gập đúng chiều (cùng nghiệm với twoGrip trong đích) – không lật khuỷu giữa đường vung
        let ex = sx + Math.cos(base + a) * L1, ey = sy + Math.sin(base + a) * L1; const ex2 = sx + Math.cos(base - a) * L1, ey2 = sy + Math.sin(base - a) * L1;
        { const uA = Math.atan2(ex - sx, ey - sy) / R, fA = Math.atan2(gx - ex, gy - ey) / R, bd = fA - uA; if (bd - 360 * Math.round(bd / 360) < 0) { ex = ex2; ey = ey2; } }
        J[10] += (ex - J[10]) * gk; J[11] += (ey - J[11]) * gk; J[12] += (gx - J[12]) * gk; J[13] += (gy - J[13]) * gk; twoG = !gun && gk > 0.55; } } }
  // tung chiêu: hai bàn tay khoá vào nhau (song chưởng, kết ấn, nắm cổ tay) – IK lại tay sau tới đúng tay trước sau khi vặn người
  if (!rag && v.jn > 0.02 && v.jo && (f.st === 'cast' || f.st === 'chan')) castJoin(v);
  // vũ khí đang cất (hông / sau lưng) hoặc đang tra – rút: vị trí, góc theo trục thân
  const wSo = !rag && !(opt && opt.noWeapon) && (v.wS || 0) > 0.01 && v.cStow ? stowXf(f, v, wAng) : null;
  CH[0] = J[8]; CH[1] = J[9]; CH[2] = J[12]; CH[3] = J[13]; CH[4] = J[6]; CH[5] = J[7]; CH[6] = J[10]; CH[7] = J[11]; CH[8] = J[4]; CH[9] = J[5];
  // tay áo / bao tay / giáp vai theo loại đồ
  const sleeve = bt === 'bare' || bt === 'leather' ? 0 : bt === 'coat' || bt === 'mail' || metal ? 2 : 1; // 0 cởi trần, 1 tay lửng + băng quấn, 2 tay dài
  const slC = bt === 'vest' ? mute(e.under) : bt === 'mail' ? mute(e.under) : metal ? pants : sleeve ? top : skin;
  const hdT = hands ? hands.t : null, glove = hdT ? (hdT === 'gauntlet' || hdT === 'talon' ? 2 : hdT === 'bracer' ? (metal ? 2 : 0) : 1) : metal ? 2 : bt === 'coat' || bt === 'mail' ? 1 : 0, gloveC = hdT && hdT !== 'bracer' ? mute(hands.c) : metal ? top : '#3e2c22';
  const bracer = metal ? top : bt === 'mail' || bt === 'leather' || bt === 'fur' ? '#4a3426' : null;
  // (đợt 29) giáp Sử thi / Huyền thoại (v.gv do scene.js tính từ kho đồ): viền kim loại màu độ hiếm trên vai, cổ áo, đai + ngọc ngực
  const AR = v.gv ? v.gv.ar : 0, RT = AR >= 4 ? '#d8aa4e' : AR >= 3 ? '#9c82cc' : null;
  const pauK = metal || (boss && !e.bid && bt !== 'fur') ? 'metal' : bt === 'mail' || bt === 'leather' ? 'leather' : bt === 'fur' ? 'fur' : bt === 'vest' ? 'bamboo' : null;
  const pauC = metal ? top : boss && bt !== 'fur' ? mix(STEEL, acc, 0.22) : bt === 'fur' ? '#e2dacb' : bt === 'vest' ? top : '#4e382a', trim = RT || (bt === 'regalia' || boss ? '#c8a04a' : null), pz = boss ? 1.1 : 1;
  const legM = feet ? (feet.t === 'sandal' ? 'sandal' : 'boot') : metal ? 'greave' : bt === 'coat' || bt === 'mail' ? 'boot' : 'wrap';
  const bootC = feet ? mix(mute(feet.c), '#2a2420', 0.62) : legM === 'greave' ? top : legM === 'boot' ? '#30261f' : '#262229';
  const armBack = C(shade(slC, -0.36)), skinBack = C(shade(skin, -0.3));
  const bare = sleeve === 1;
  // khăn choàng (dấu ấn riêng): người chơi khăn đỏ thẫm, một số đối thủ có khăn theo màu áo
  const hh = hash(f.name || f.id || ''), scC = back && bkScarf ? mute(back.c) : f.dummy ? null : look.scarf ? mix(look.scarf, mute(look.scarf), 0.5) : f.ctrl !== 'ai' ? '#8a2228' : !f.clone && hh % 3 === 0 && !metal ? shade(acc, -0.35) : null;
  let scS = null; if (scC && !sil && capeT !== 'cape' && !(body && (body.t === 'cloak' || body.t === 'regalia'))) { { const sx = J[0] - J[2], sy = J[1] - J[3], sl = Math.hypot(sx, sy) || 1, dux = sx / sl, duy = sy / sl, k = 7 * (e.tk || 1); scS = scarfStep(v, f, J[2] - duy * k + dux * 2, J[3] + dux * k + duy * 2, time, dux, duy, (e.tk || 1) * Math.min(1.1, e.build)); } drawScarf(ctx, scS, C(scC), O, flat); }
  const hsB = v.hsB && !(f.w.draw && f.w.draw.twin && !wSo && v.wHold) ? v.hsB : null, gB = f.w.draw && f.w.draw.t === 'gaunt';
  // tay sau nắm cán (hai tay) hoặc vũ khí thứ hai (song kiếm): cổ tay lùi khỏi tâm nắm, góc cổ tay theo cán
  // (đợt 24) tay sau đang buông cán (trúng đòn, chuyển thế…) mà bàn tay lại nằm ngay trên đường cán → nắm hẳn vào cán (ngón quấn qua cán)
  // thay vì cán vẽ xuyên qua nắm tay
  let nearG = false; { const dw0 = f.w.draw || {}; if (!twoG && !rag && !(opt && opt.noWeapon) && !hsB && !gB && !white && !sil && !wSo && twoHanded(f) && !dw0.twin) {
    const g = gripOf(f.w), ux = Math.sin(wAng * R), uy = Math.cos(wAng * R), dx = J[12] - J[8], dy = J[13] - J[9], al = dx * ux + dy * uy, pp = dx * uy - dy * ux;
    if (Math.abs(pp) < 7 && Math.abs(al) > 8 && al > -(g.back || 0) + 2 && al < Math.min(g.reach || 0, 70)) { J[12] = J[8] + ux * al; J[13] = J[9] + uy * al; nearG = true; } } }
  const dwB = f.w.draw || {}, gripB = !hsB && !gB && !rag && !(opt && opt.noWeapon) && (twoG || nearG || (dwB.twin && !wSo && !white && dwB.t !== 'claw' && dwB.t !== 'katar' && dwB.t !== 'tonfa' && dwB.t !== 'none')), wB = twoG || nearG ? wAng : p[11] + 25;
  const gBx = J[12], gBy = J[13], haB = gripB ? wristA(Math.atan2(J[13] - J[11], J[12] - J[10]), wB) : Math.atan2(J[13] - J[11], J[12] - J[10]);
  if (gripB) { wristAt(gBx, gBy, haB, glove); J[12] = WPX; J[13] = WPY; }
  limb(ctx, J[24], J[25], J[10], J[11], J[12], J[13], AWs, armBack, null, O, flat); if (hdT) armGuard(ctx, J[10], J[11], J[12], J[13], hands, C, O, flat, true);
  const castH = f.st === 'cast' || f.st === 'chan';
  const hem = bare && (bt === 'gi' || bt === 'vest' || bt === 'cloak') && !gB;
  if (hem) sleeveHem(ctx, J[10], J[11], J[12], J[13], armBack, O, flat, CSW);
  if (bare) { cuff(ctx, J[10], J[11], J[12], J[13], 0.6, 7.6, 6.4, skinBack, O); if (!flat) wraps(ctx, J[10], J[11], J[12], J[13], 6.6, O); }
  else if (!sleeve && !flat && !bracer) wraps(ctx, J[10], J[11], J[12], J[13], 6.4, O);
  if (bracer && (HI || metal)) { slab(ctx, J[10], J[11], J[12], J[13], 0.32, 0.86, 4.6, 4, C(shade(bracer, -0.3)), O); }
  if (pauK && (HI || pauK === 'metal' || pauK === 'fur')) pauldron(ctx, J[24], J[25], J[10] - J[24], J[11] - J[25], pauK, C(shade(pauC, -0.3)), O, flat || !HI, 0.85 * pz, trim, false);
  if (hsB && !(gB && hsB[0] === 'fist')) castHand(ctx, J[12], J[13], Math.atan2(J[13] - J[11], J[12] - J[10]), hsB, gB ? C(shade(f.w.draw.c || '#8a93a8', -0.3)) : glove ? C(shade(gloveC, -0.3)) : skinBack, O, flat, gB ? 2 : glove, true);
  else if (gB) handWeapon(ctx, 'gaunt', f.w.draw, f.w.base || f.w.id, J[12], J[13], Math.atan2(J[13] - J[11], J[12] - J[10]), C, O, flat, true); else hand(ctx, J[12], J[13], haB, glove ? C(shade(gloveC, -0.3)) : skinBack, O, flat, castH, glove);
  J[12] = gBx; J[13] = gBy;
  const x0 = J[0], y0 = J[1], ux = J[2] - J[0], uy = J[3] - J[1], ln = Math.hypot(ux, uy) || 1, nx = -uy / ln, ny = ux / ln, tk = e.tk || 1; TWC = torsoTable(e.belly);
  const X = (u, s) => x0 + ux * u + nx * s * tk, Y = (u, s) => y0 + uy * u + ny * s * tk;
  const pantsBack = C(shade(pants, -0.36));
  drawLeg(ctx, hipB, J[1], J[18], J[19], J[20], J[21], pantsBack, legM, C(shade(bootC, -0.3)), O, flat, feet, true, skinBack, !rag && v.fp ? v.fp[1] : 0);
  // vạt áo dưới đai (đợt 14): tấm sau theo đùi sau
  const skL = bt === 'gi' ? 21 : bt === 'coat' ? 30 : bt === 'cloak' ? 22 : 0, bossFlap = boss && bt !== 'regalia' && (!e.bid || bt === 'plate');
  if (skL && !(bt === 'coat' && capeT)) skirt(ctx, X, Y, ux, uy, hipB, J[1], J[18], J[19], -13.4 * tk, 0, skL, C(shade(top, -0.3)), O, flat, CSW * 0.45);
  // vũ khí phụ ở tay sau (song kiếm, song súng, khiên)
  const dw = f.w.draw || {};
  if (dw.twin && !white && !wSo) { const a2 = p[11] + 25; drawWeapon(ctx, { draw: { ...dw, twin: 0 }, id: f.w.base || f.w.id }, J[12], J[13], a2, f, false, time); if (gripB) fingerWrap(ctx, J[12], J[13], haB, a2, glove ? C(shade(gloveC, -0.3)) : skinBack, O, flat, glove); }
  // vũ khí đeo sau lưng (nằm sau thân)
  if (wSo && !white && wSo.layer === 'back') drawStowed(ctx, f, v, wSo, time, flat);
  // chân trước (vẽ trước thân để vạt áo phủ lên gốc đùi)
  drawLeg(ctx, hipF, J[1], J[14], J[15], J[16], J[17], C(pants), legM, C(bootC), O, flat, feet, false, C(skin), !rag && v.fp ? v.fp[0] : 0);
  // thân
  // cổ (vẽ trước thân để cổ áo che chân cổ)
  { const nx2 = (J[2] + J[4]) / 2 + (J[4] - J[2]) * 0.12, ny2 = (J[3] + J[5]) / 2 + (J[5] - J[3]) * 0.12; ctx.lineCap = 'round';
    ctx.strokeStyle = O; ctx.lineWidth = 12.6 * tk; ctx.beginPath(); ctx.moveTo(J[2], J[3]); ctx.lineTo(nx2, ny2); ctx.stroke(); ctx.strokeStyle = C(shade(skin, -0.16)); ctx.lineWidth = 11 * tk; ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(40,14,10,0.3)'; ctx.lineWidth = 4.6 * tk; ctx.beginPath(); ctx.moveTo(J[2] - nx * 3, J[3] - ny * 3); ctx.lineTo(nx2 - nx * 3.4, ny2 - ny * 3.4); ctx.stroke(); // gáy khuất sáng
      if (HI) { ctx.strokeStyle = 'rgba(40,14,10,0.22)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(J[2] + nx * 4, J[3] + ny * 4); ctx.lineTo(nx2 - nx * 1, ny2 - ny * 1); ctx.stroke(); } } } // cơ ức đòn chũm
  torsoPath(ctx, x0, y0, ux, uy, nx, ny, tk);
  if (flat) ctx.fillStyle = tc(0);
  else { const mx = x0 + ux * 0.5, my = y0 + uy * 0.5, gk = top + (metal ? 'm' : bt === 'bare' ? 'b' : '') + hk + LKEY; let g = TGR.get(gk); if (!g) { if (TGR.size > 200) TGR.clear(); g = ctx.createLinearGradient(-1, 0, 1, 0); TGR.set(gk, g);
    if (metal) { g.addColorStop(0, lt(top, -0.6)); g.addColorStop(0.3, lt(top, -0.3)); g.addColorStop(0.55, top); g.addColorStop(0.7, lt(top, 0.4)); g.addColorStop(0.8, lt(top, 0.05)); g.addColorStop(1, lt(top, -0.25)); }
    else { const sk = bt === 'bare'; g.addColorStop(0, lt(top, -0.52)); g.addColorStop(0.36, lt(top, -0.36)); g.addColorStop(0.5, lt(top, -0.1)); g.addColorStop(0.74, top); g.addColorStop(0.9, lt(top, sk ? 0.1 : 0.12)); g.addColorStop(1, lt(top, -0.04)); } }
    // trục sáng của thân: pháp tuyến ngực nghiêng về phía nguồn sáng bản đồ (liên tục – không lật đột ngột khi nguồn sáng ở sau lưng)
    const nl = nx * LX + ny * LY; let gx = nx * nl * 1.5 + LX * 0.6, gy = ny * nl * 1.5 + LY * 0.6; const gl = Math.hypot(gx, gy) || 1; gx = gx / gl * 15.5; gy = gy / gl * 15.5;
    ctx.save(); ctx.transform(gx, gy, -gy, gx, mx, my); ctx.fillStyle = g; ctx.fill(); ctx.restore(); }
  if (flat) ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.3; ctx.stroke();
  if (!flat) {
    // cắt theo thân chỉ khi cần (chi tiết lớn hoặc giáp có hoạ tiết tràn mép); áo vải ở cỡ nhỏ thì vẽ thẳng cho nhẹ
    // giáp kim loại (lá/phiến rộng ±22) luôn cắt theo thân – trước đây ở cỡ nhỏ các hàng vảy tràn qua mép thân thành sọc sáng
    const clip = HI || !(bt === 'gi' || bt === 'cloak' || bt === 'fur'); ctx.save(); if (clip) ctx.clip(); ctx.lineCap = 'round';
    if (bt === 'mail') { const mp = mailPattern(ctx); if (mp) { ctx.fillStyle = mp; ctx.fill(); } }
    else if (HI && !metal && bt !== 'bare' && clothPattern(ctx)) { ctx.fillStyle = CLOTH; ctx.fill(); }
    // bóng ở eo (khối ngực nhô ra)
    if (!WG) { WG = ctx.createLinearGradient(0, 0, 0.45, 0); WG.addColorStop(0, 'rgba(8,4,16,0.32)'); WG.addColorStop(1, 'rgba(8,4,16,0)'); } ctx.save(); ctx.transform(ux, uy, -uy, ux, x0, y0); ctx.fillStyle = WG; ctx.fill(); ctx.restore();
    torsoDetail(ctx, bt, X, Y, top, acc, skin, e, time, f, v);
    if (WR > 0.1 && HI) torsoWear(ctx, bt, X, Y, skin, metal, v);
    if (RT && bt !== 'bare') rarTrim(ctx, X, Y, C, RT, AR, HI);
    // bóng đổ của tay trước lên thân (AO), bóng cằm xuống cổ áo
    const sx = J[22], sy = J[23], ak = clip ? 1 : 0.3, ex = sx + (J[6] - sx) * ak, ey = sy + (J[7] - sy) * ak; ctx.strokeStyle = 'rgba(10,4,16,0.22)'; ctx.lineWidth = (clip ? 15 : 11) * bk; ctx.beginPath(); ctx.moveTo(sx - 2.6, sy + 4.4); ctx.lineTo(ex - 2.6, ey + 4.4); ctx.stroke();
    if (HI) { ctx.fillStyle = 'rgba(10,4,16,0.22)'; ctx.beginPath(); ctx.ellipse(X(1, 3), Y(1, 3), 8, 5, Math.atan2(uy, ux), 0, 7); ctx.fill(); }
    ctx.restore();
    // viền sáng sau lưng + vai
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = RIMS; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 3; i < 18; i += 3) { const k = i === 15 ? 0.7 : 0.9, x = X(TWC[i], -TWC[i + 2] * k), y = Y(TWC[i], -TWC[i + 2] * k); if (i === 3) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
  }
  if (skL && !bossFlap) skirt(ctx, X, Y, ux, uy, hipF, J[1], J[14], J[15], -1, 13.8 * tk, skL, C(shade(top, -0.04)), O, flat, CSW * 0.4);
  torsoOver(ctx, bt, X, Y, top, acc, C, O, flat, time, f, v, J, nx, ny);
  if (bossFlap) { // vạt áo trước của trùm: tấm vải dày viền vàng, phù hiệu, đung đưa theo bước
    const ax = J[0] + (J[14] - J[0]) * 0.72 - x0, ay = J[1] + (J[15] - J[1]) * 0.72 - y0, sw = Math.sin(time * 2 + v.seed) * 0.8 + Math.max(-8, Math.min(8, CSW * 0.4));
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
  { const cr = Math.cos(-hRot), sr = Math.sin(-hRot); HGX = LX * cr - LY * sr; HGY = LX * sr + LY * cr; }
  // quán tính tóc/đuôi tóc: lò xo tắt dần theo vận tốc đầu (chạy, trúng đòn, ra đòn → tóc văng theo rồi lắng lại)
  let hsw = 0; if (!flat && !rag) { const sc = f.sc || 1, X = (f.rx != null ? f.rx : f.x || 0) * (f.face || 1) / sc + hx, Y = (f.ry != null ? f.ry : f.y || 0) / sc + hy; let H = v.hsp;
    if (!H || Math.abs(time - H.t) > 0.25) H = v.hsp = { x: X, y: Y, a: 0, av: 0, t: time };
    const dt = Math.min(0.05, time - H.t); if (dt > 0) { const vx = (X - H.x) / dt, vy = (Y - H.y) / dt, tg = Math.max(-1.1, Math.min(1.1, -vx * 0.0019 + Math.abs(vy) * 0.0006));
      H.av += ((tg - H.a) * 70 - H.av * 7.5) * dt; H.a = Math.max(-1.3, Math.min(1.3, H.a + H.av * dt)); H.x = X; H.y = Y; H.t = time; } hsw = H.a; }
  ctx.save(); ctx.translate(hx, hy); if (hRot) ctx.rotate(hRot); ctx.scale(HEADK, HEADK); ctx.translate(-hx, -hy);
  HWEAR = flat ? 0 : WR > 0.75 ? 2 : WR > 0.45 ? 1 : 0;
  const ex = flat ? 0 : faceExpr(f, v, time), ht = head && head.t, maskLow = ht === 'mask' || ht === 'oni';
  const lk = f.fx && f.fx.gold ? { ...look, hairC: '#e8c060', hair: look.hair === 'bald' || look.hair === 'shaved' ? 'short' : look.hair } : look, hl = white ? { ...lk, hairC: '#fff' } : lk;
  // tóc: 1 = đầy đủ; 2 = mũ che đầu nhưng tóc dài/đuôi vẫn thò ra sau gáy (cắt); 0 = không thấy
  const hm = sil ? 0 : !(ht === 'hood' || ht === 'horns' || ht === 'kabuto' || ht === 'halo' || ht === 'cowl' || ht === 'helm' || (ht === 'wrap' && lk.hair !== 'long' && lk.hair !== 'tied' && lk.hair !== 'braid')) ? 1
    : ht !== 'cowl' && (lk.hair === 'long' || lk.hair === 'ponytail' || lk.hair === 'braid' || lk.hair === 'dreads' || lk.hair === 'tied') ? 2 : 0;
  if (hm === 1) drawHair(ctx, hl, hx, hy, hsw, time, flat, 1); // đuôi tóc (động) nằm sau đầu
  // đầu + mặt + khối tóc: ảnh đệm theo (ngoại hình, nét mặt, ánh sáng, độ phân giải) – vẽ vector một lần, mỗi khung chỉ dán ảnh
  const spr = !flat && HCACHE && !hk ? headSprite(ctx, f, v, hl, e, skin, C, ex, maskLow, hm === 1, hk, hsw, time) : null;
  if (spr) ctx.drawImage(spr.c, hx - HSX, hy - HSY, HSW, HSH);
  else headCore(ctx, f, v, hl, e, hx, hy, skin, C, O, flat, white, sil, ex, maskLow, hm === 1, hsw, time);
  if (hm === 2) { ctx.save(); ctx.beginPath(); ctx.rect(hx - 40, hy + (ht === 'hood' ? 6 : 2), 33, 44); ctx.clip(); drawHair(ctx, hl, hx, hy, hsw, time, flat); ctx.restore(); }
  if (!sil && !white && head) { const hs = !flat && HCACHE && !HG_DYN[head.t] ? headgearSprite(ctx, head) : null; if (hs) ctx.drawImage(hs, hx - 40, hy - 46, 80, 76); else drawHeadgear(ctx, head, hx, hy, time, hsw, flat); }
  ctx.restore();
  // tay trước + vũ khí
  const armF = C(shade(slC, -0.06)), wt = dw.t || 'none';
  if (wSo && !white && wSo.layer !== 'back') drawStowed(ctx, f, v, wSo, time, flat);
  const tip = (opt && opt.noWeapon) || white || wSo ? null : drawWeapon(ctx, f.w, J[8], J[9], wAng, f, f.st === 'atk' && f.mv && f.t >= f.mv.a0 - 0.02 && f.t <= f.mv.a1 + 0.05, time);
  if (tip && (twoG || nearG) && gripB) fingerWrap(ctx, gBx, gBy, haB, wAng, glove ? C(shade(gloveC, -0.3)) : skinBack, O, flat, glove);
  // tay trước nắm cán: tâm nắm = J[8]; cổ tay lùi theo trục bàn tay (góc cổ tay trong giới hạn giải phẫu) → cẳng tay vẽ tới cổ tay
  const hsF = v.hsF && (!v.wHold || (wSo && v.wS > 0.5) || f.w.g === 'hand' || wt === 'none') ? v.hsF : null;
  const gripN = !!tip && !hsF && f.w.kind !== 'gun' && wt !== 'none' && wt !== 'claw' && wt !== 'katar' && wt !== 'tonfa' && wt !== 'gaunt' && (f.w.g !== 'hand' || wt === 'chain');
  const gNx = J[8], gNy = J[9], haN = gripN ? wristA(Math.atan2(J[9] - J[7], J[8] - J[6]), wAng) : 0;
  if (gripN) { wristAt(gNx, gNy, haN, glove); J[8] = WPX; J[9] = WPY; }
  // vệt nhoè chuyển động: bóng mờ tay trước ở khung trước khi ra đòn nhanh
  const fast = !flat && f.st === 'atk' && f.mv && f.t >= f.mv.a0 - 0.02 && f.t <= f.mv.a1 + 0.04;
  if (fast && v.gh) { ctx.globalAlpha *= 0.28; limb(ctx, v.gh[0], v.gh[1], v.gh[2], v.gh[3], v.gh[4], v.gh[5], AWs, armF, armF, 'rgba(0,0,0,0)', true); ctx.globalAlpha /= 0.28; }
  if (!v.gh) v.gh = new Float32Array(6); v.gh[0] = J[22]; v.gh[1] = J[23]; v.gh[2] = J[6]; v.gh[3] = J[7]; v.gh[4] = J[8]; v.gh[5] = J[9];
  limb(ctx, J[22], J[23], J[6], J[7], J[8], J[9], AWs, armF, null, O, flat); if (hdT) armGuard(ctx, J[6], J[7], J[8], J[9], hands, C, O, flat, false);
  if (!pauK && HI) deltoid(ctx, J[22], J[23], J[6], J[7], AWs[0], armF, O, flat, sleeve > 0);
  if (hem && wt !== 'gaunt') sleeveHem(ctx, J[6], J[7], J[8], J[9], armF, O, flat, CSW);
  if (!flat && sleeve === 0 && bt === 'bare') { // bắp tay: rãnh cơ delta / nhị đầu
    const ax = J[6] - J[22], ay = J[7] - J[23], al = Math.hypot(ax, ay) || 1, qx = -ay / al, qy = ax / al; ctx.strokeStyle = 'rgba(70,28,20,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(J[22] + ax * 0.12 + qx * 4, J[23] + ay * 0.12 + qy * 4); ctx.quadraticCurveTo(J[22] + ax * 0.4 + qx * 1, J[23] + ay * 0.4 + qy * 1, J[22] + ax * 0.5 - qx * 4, J[23] + ay * 0.5 - qy * 4); ctx.stroke(); }
  if (bare && wt !== 'gaunt') { cuff(ctx, J[6], J[7], J[8], J[9], 0.6, 7.8, 6.6, C(shade(skin, -0.04)), O); const cx = J[6] + (J[8] - J[6]) * 0.6, cy = J[7] + (J[9] - J[7]) * 0.6, ax = J[8] - J[6], ay = J[9] - J[7], al = Math.hypot(ax, ay) || 1;
    ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - ay / al * 6.4, cy + ax / al * 6.4); ctx.lineTo(cx + ay / al * 6.4, cy - ax / al * 6.4); ctx.stroke();
    if (!flat) { ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(cx - ay / al * 5 + ax / al * 2, cy + ax / al * 5 + ay / al * 2); ctx.lineTo(cx + ay / al * 5 + ax / al * 2, cy - ax / al * 5 + ay / al * 2); ctx.stroke(); wraps(ctx, J[6], J[7], J[8], J[9], 6.8, O); }
    if (bt === 'fur') { ctx.strokeStyle = O; ctx.lineWidth = 6.4; ctx.beginPath(); ctx.moveTo(cx - ay / al * 6, cy + ax / al * 6); ctx.lineTo(cx + ay / al * 6, cy - ax / al * 6); ctx.stroke(); ctx.strokeStyle = C('#e2dacb'); ctx.lineWidth = 4.4; ctx.stroke(); } }
  else if (!sleeve && !flat && !bracer && wt !== 'gaunt') wraps(ctx, J[6], J[7], J[8], J[9], 6.6, O);
  if (bracer && wt !== 'gaunt') { slab(ctx, J[6], J[7], J[8], J[9], 0.3, 0.86, 4.8, 4.1, C(bracer), O);
    if (!flat) { if (metal) { slabHL(ctx, 4.8, 4.1, 0.45, 'rgba(255,250,235,0.45)', 1.3, true); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (const u of LA4_paint) { const px = J[6] + (J[8] - J[6]) * u, py = J[7] + (J[9] - J[7]) * u; ctx.moveTo(px + SG.nx * 4.6, py + SG.ny * 4.6); ctx.lineTo(px - SG.nx * 4.6, py - SG.ny * 4.6); } ctx.stroke(); if (trim) { ctx.strokeStyle = trim; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(SG.ex + SG.nx * 4, SG.ey + SG.ny * 4); ctx.lineTo(SG.ex - SG.nx * 4, SG.ey - SG.ny * 4); ctx.stroke(); } }
      else { slabHL(ctx, 4.8, 4.1, 0.5, 'rgba(255,230,200,0.16)', 1.2); ctx.strokeStyle = 'rgba(20,12,8,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (const u of LA5_paint) { const px = J[6] + (J[8] - J[6]) * u, py = J[7] + (J[9] - J[7]) * u; ctx.moveTo(px + SG.nx * 4.8, py + SG.ny * 4.8); ctx.lineTo(px - SG.nx * 4.8, py - SG.ny * 4.8); } ctx.stroke(); ctx.fillStyle = '#a89a80'; for (const u of LA5_paint) { const px = J[6] + (J[8] - J[6]) * u, py = J[7] + (J[9] - J[7]) * u; ctx.fillRect(px + SG.nx * 1.4 * SG.lit - 1, py + SG.ny * 1.4 * SG.lit - 1, 2, 2); } } } }
  if (pauK) pauldron(ctx, J[22] + (J[6] - J[22]) * (pauK === 'fur' ? 0.12 : 0), J[23] + (J[7] - J[23]) * (pauK === 'fur' ? 0.12 : 0), J[6] - J[22], J[7] - J[23], pauK, C(pauC), O, flat, (pauK === 'fur' ? 0.72 : 1) * pz, trim, false);
  // bàn tay / găng
  const fa = Math.atan2(J[9] - J[7], J[8] - J[6]);
  if (hsF && !(wt === 'gaunt' && hsF[0] === 'fist')) castHand(ctx, J[8], J[9], fa, hsF, wt === 'gaunt' ? C(dw.c || '#8a93a8') : glove ? C(gloveC) : C(skin), O, flat, wt === 'gaunt' ? 2 : glove, false);
  else if (wt === 'gaunt') handWeapon(ctx, wt, dw, f.w.base || f.w.id, J[8], J[9], fa, C, O, flat, false);
  else hand(ctx, J[8], J[9], gripN ? haN : fa, glove ? C(gloveC) : C(skin), O, flat, castH && f.w.g === 'hand', glove, gripN && wt !== 'chain' && wt !== 'whip' ? Math.atan2(Math.cos(wAng * R), Math.sin(wAng * R)) : null);
  if (gripN) { J[8] = gNx; J[9] = gNy; }
  if ((wt === 'claw' || ((wt === 'katar' || wt === 'tonfa') && !wSo)) && !white && !(hsF && hsF[0] !== 'fist' && wt !== 'claw')) handWeapon(ctx, wt, dw, f.w.base || f.w.id, J[8], J[9], hsF && hsF[1] != null ? fingerA(fa, hsF[1]) : fa, C, O, flat, false);
  if (dw.shield && !white) drawShield(ctx, J[12] + 6, J[13] - 4, flat, WV[f.w.base || f.w.id]);
  ctx.restore();
  if (tip && hS !== 1) for (let i = 0; i < 4; i++) tip[i] *= hS;
  castLocal(f, v, tip, hS, lift > 0 ? 0 : lift, rot, J[1], f.st === 'down' || f.dead ? 62 : 0);
  return tip;
}
// vũ khí đeo tay (găng, vuốt, dao đẩy, côn tonfa) – hệ toạ độ bàn tay: +x hướng cẳng tay → nắm đấm
const GV = { spikek: 'spike', brassk: 'brass', stoneg: 'stone', pyrog: 'pyro', onepunchg: 'glove' };
// vũ khí đeo tay (đợt 8): chất liệu thật như wpn.js – thép rèn có bóng trụ, da thuộc khâu chỉ, gỗ cứng có vân, đồng thau ngả xỉn
const HWG = new Map();
const HW_STEEL = '#9aa1a8', HW_IRON = '#4a4c52', HW_BRASS = '#a3834a', HW_LEATHER = '#4a3326', HW_WOOD = '#6a4a30';
function hwMetal(c) { const A = hx2(c), l = (A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15) / 255, s = (Math.max(...A) - Math.min(...A)) / 255; return s > 0.35 ? mix(HW_IRON, c, 0.12) : l > 0.6 ? HW_STEEL : l < 0.35 ? HW_IRON : mix(HW_IRON, HW_STEEL, (l - 0.35) / 0.25); }
// gradient trụ theo trục y cục bộ (ánh sáng từ phía trên cánh tay), lưu đệm theo màu + phạm vi + tay sau
let HWC = (c) => c, HWT = '';
function hwCyl(ctx, c, y0, y1, back, gloss) { const k = c + y0 + '|' + y1 + (back ? 'b' : '') + (gloss ? 'g' : '') + HWT; let g = HWG.get(k); if (g) return g; if (HWG.size > 400) HWG.clear();
  const C = HWC; g = ctx.createLinearGradient(0, y0, 0, y1); const d = back ? 0.3 : 0; g.addColorStop(0, C(mix(c, '#000000', 0.25 + d))); g.addColorStop(0.22, C(gloss ? mix(c, '#fff8ea', back ? 0.12 : 0.38) : mix(c, '#fff4e0', back ? 0.04 : 0.14))); g.addColorStop(0.5, C(mix(c, '#000000', d))); g.addColorStop(1, C(mix(c, '#000000', 0.55 + d * 0.5))); HWG.set(k, g); return g; }
function hwEdge(ctx, w) { ctx.strokeStyle = 'rgba(12,10,10,0.6)'; ctx.lineWidth = w || 0.8; ctx.stroke(); }
function rivet(ctx, x, y, r, c) { ctx.fillStyle = HWC(mix(c, '#000000', 0.35)); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,248,232,0.55)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.4, 0, 7); ctx.fill(); }
function hwBracer(ctx, x0, x1, r0, r1, back, C, lc) { // ống tay da: hình thang, chỉ khâu và hai đai
  const c = lc || HW_LEATHER; poly(ctx, [x0, -r0, x1, -r1, x1, r1, x0, r0]); ctx.fillStyle = hwCyl(ctx, c, -r1, r1, back); ctx.fill(); hwEdge(ctx, 0.7);
  if (!back && HI) { ctx.strokeStyle = 'rgba(214,196,160,0.35)'; ctx.lineWidth = 0.45; ctx.setLineDash([1.2, 1]); ctx.beginPath(); ctx.moveTo(x0 + 1, -r0 + 1.2); ctx.lineTo(x1 - 1, -r1 + 1.2); ctx.stroke(); ctx.setLineDash([]); }
  for (const u of LA6_paint) { const x = x0 + (x1 - x0) * u, r = r0 + (r1 - r0) * u; ctx.beginPath(); ctx.rect(x - 1, -r - 0.3, 2, r * 2 + 0.6); ctx.fillStyle = hwCyl(ctx, '#2a1e16', -r, r, back); ctx.fill(); }
}
function handWeapon(ctx, wt, dw, id, x, y, fa, C, O, flat, back) {
  const c0 = dw.c || '#8a93a8'; HWC = C; HWT = C('#808080'); ctx.save(); ctx.translate(x, y); ctx.rotate(fa); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (flat) { const col = C(c0); ctx.fillStyle = col; ctx.beginPath(); if (wt === 'tonfa') { ctx.rect(-30, 3.6, 42, 4.8); ctx.rect(0.6, -1, 2.8, 6); } else { ctx.ellipse(2, 0, 10, 7, 0, 0, 7); if (wt === 'claw') ctx.rect(4, -5, 22, 10); if (wt === 'katar') ctx.rect(4, -4.6, 27, 9.2); } ctx.fill(); ctx.restore(); if (wt === 'claw' || wt === 'katar') { const L = wt === 'claw' ? 26 : 30; tipOut[0] = x + Math.cos(fa) * L; tipOut[1] = y + Math.sin(fa) * L; tipOut[2] = x; tipOut[3] = y; } return; }
  if (wt === 'gaunt') { const g = GV[id];
    if (g === 'stone') { STC = C; stone(ctx, 2, 0, 10, 8.6, 0, mix(c0, '#6a6058', 0.4), O, false, 3.3); STC = null; ctx.restore(); return; }
    if (g === 'glove') { // găng da bò thuộc đỏ sẫm: khối đệm tròn, cổ găng buộc dây
      const lc = mix('#5a1a1c', c0, 0.2); hwBracer(ctx, -15, -4, 5.4, 6.2, back, C, mix('#3a1416', c0, 0.12));
      ctx.beginPath(); ctx.moveTo(-5, -7); ctx.bezierCurveTo(2, -10, 11, -8.6, 12, -2); ctx.bezierCurveTo(12.6, 4, 7, 8.4, -1, 7.6); ctx.lineTo(-5, 7); ctx.closePath(); ctx.fillStyle = hwCyl(ctx, lc, -9, 8, back, true); ctx.fill(); hwEdge(ctx, 0.8);
      if (!back && HI) { ctx.strokeStyle = 'rgba(10,4,4,0.4)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-1, -7.6); ctx.quadraticCurveTo(7, -6.4, 9.6, 1); ctx.stroke(); ctx.strokeStyle = 'rgba(230,214,190,0.55)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(-12 + i * 2.6, -5.6); ctx.lineTo(-10.6 + i * 2.6, 5.6); } ctx.stroke(); }
      ctx.restore(); return; }
    const met = (g === 'brass' ? HW_BRASS : g === 'pyro' ? '#3a3a3e' : g === 'spike' ? mix(HW_IRON, '#6a5a3a', 0.25) : hwMetal(c0));
    // ống tay da + găng da dưới lớp thép
    hwBracer(ctx, -15, -3.4, 5.4, 6.4, back, C);
    ctx.beginPath(); ctx.moveTo(-4.4, -6.6); ctx.quadraticCurveTo(4, -8.8, 9.8, -5.6); ctx.quadraticCurveTo(12.8, 0, 9.8, 5.6); ctx.quadraticCurveTo(4, 8, -4.4, 6.6); ctx.closePath(); ctx.fillStyle = hwCyl(ctx, '#3a2a20', -8, 8, back); ctx.fill(); hwEdge(ctx, 0.7);
    if (g === 'brass') { // vòng đồng thau bốn lỗ ôm đốt tay
      ctx.beginPath(); ctx.moveTo(7, -7.4); ctx.quadraticCurveTo(13.6, -4, 13.4, 0); ctx.quadraticCurveTo(13.6, 4, 7, 7.4); ctx.lineTo(9.4, 0); ctx.closePath(); ctx.fillStyle = hwCyl(ctx, met, -7.4, 7.4, back, true); ctx.fill(); hwEdge(ctx, 0.7);
      if (!back) { ctx.strokeStyle = 'rgba(30,20,8,0.55)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (const yy of LA7_paint) { ctx.moveTo(10.6, yy); ctx.lineTo(13, yy); } ctx.stroke(); }
      ctx.restore(); return; }
    // lá thép chồng vảy trên mu bàn tay (3 lá cong) + chỏm đốt tay
    for (let i = 2; i >= 0; i--) { const x0 = -6 + i * 4.4; ctx.beginPath(); ctx.moveTo(x0, -7.2 + i * 0.2); ctx.quadraticCurveTo(x0 + 3.4, -8.4, x0 + 5.6, -6.6 + i * 0.4); ctx.lineTo(x0 + 5.6, 6.6 - i * 0.4); ctx.quadraticCurveTo(x0 + 3.4, 8.2, x0, 7.2 - i * 0.2); ctx.closePath(); ctx.fillStyle = hwCyl(ctx, met, -8, 8, back, true); ctx.fill(); hwEdge(ctx, 0.6); }
    ctx.beginPath(); ctx.moveTo(7.6, -6.4); ctx.quadraticCurveTo(13, -3.4, 12.8, 0); ctx.quadraticCurveTo(13, 3.4, 7.6, 6.4); ctx.closePath(); ctx.fillStyle = hwCyl(ctx, met, -6.4, 6.4, back, true); ctx.fill(); hwEdge(ctx, 0.7);
    if (!back) { rivet(ctx, -3.4, -5.2, 0.7, met); rivet(ctx, 1, -5.6, 0.7, met); rivet(ctx, 5.4, -5.4, 0.7, met);
      if (HI) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = g === 'pyro' ? 'rgba(255,140,70,0.5)' : 'rgba(255,248,232,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(8.4, -5); ctx.quadraticCurveTo(12, -2.6, 12.2, 0); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } }
    if (g === 'spike') { ctx.fillStyle = hwCyl(ctx, HW_STEEL, -6, 6, back, true); ctx.beginPath(); for (const yy of LA8_paint) { ctx.moveTo(12, yy - 1.2); ctx.lineTo(16.4, yy); ctx.lineTo(12, yy + 1.2); } ctx.fill(); hwEdge(ctx, 0.5); }
    else if (g === 'pyro') { ctx.fillStyle = '#100c0a'; for (const yy of LA9_paint) ctx.fillRect(-12, yy - 0.6, 7, 1.2); if (!back) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,120,40,' + (0.35 + 0.15 * Math.sin(performance.now() * 0.012)).toFixed(2) + ')'; for (const yy of LA9_paint) ctx.fillRect(-11.6, yy - 0.4, 6.2, 0.8); ctx.globalCompositeOperation = 'source-over'; } }
    ctx.restore(); return; }
  const blade = hwMetal(c0);
  if (wt === 'claw') { // ba lưỡi vuốt cong rèn liền thanh ngang, buộc vào ống tay da
    hwBracer(ctx, -13, -3, 5, 5.8, back, C);
    ctx.beginPath(); ctx.rect(-3.6, -6.6, 4.2, 13.2); ctx.fillStyle = hwCyl(ctx, HW_IRON, -6.6, 6.6, back); ctx.fill(); hwEdge(ctx, 0.6);
    const hook = id === 'hookc' ? 5 : 2;
    for (const o of LA10_paint) { ctx.beginPath(); ctx.moveTo(0.4, o - 1.3); ctx.quadraticCurveTo(14, o * 1.35 - 2.6, 26, o * 1.8 - hook); ctx.quadraticCurveTo(15, o * 1.35 + 0.4, 0.4, o + 1.3); ctx.closePath(); ctx.fillStyle = hwCyl(ctx, blade, o - 2, o + 2, back, true); ctx.fill(); hwEdge(ctx, 0.55);
      if (!back && HI) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,250,240,0.5)'; ctx.lineWidth = 0.45; ctx.beginPath(); ctx.moveTo(3, o - 0.8); ctx.quadraticCurveTo(14, o * 1.35 - 2.2, 24, o * 1.8 - hook); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } }
    if (!back) { rivet(ctx, -1.4, -4.4, 0.6, HW_IRON); rivet(ctx, -1.4, 4.4, 0.6, HW_IRON); }
    ctx.restore(); tipOut[0] = x + Math.cos(fa) * 26; tipOut[1] = y + Math.sin(fa) * 26; tipOut[2] = x; tipOut[3] = y; return; }
  if (wt === 'katar') { // khung chữ H: hai thanh dọc theo cẳng tay, tay nắm ngang trong lòng bàn tay, lưỡi tam giác có gân giữa
    for (const s of LA11_paint) { ctx.beginPath(); ctx.rect(-15, s * 5.6 - 1, 19, 2); ctx.fillStyle = hwCyl(ctx, blade, s * 5.6 - 1, s * 5.6 + 1, back, true); ctx.fill(); hwEdge(ctx, 0.5); }
    ctx.beginPath(); ctx.rect(2.4, -6.8, 3, 13.6); ctx.fillStyle = hwCyl(ctx, HW_BRASS, -6.8, 6.8, back, true); ctx.fill(); hwEdge(ctx, 0.6);
    ctx.beginPath(); ctx.moveTo(5.4, -4.8); ctx.lineTo(31, -0.3); ctx.lineTo(31, 0.3); ctx.lineTo(5.4, 4.8); ctx.closePath(); ctx.fillStyle = hwCyl(ctx, blade, -4.8, 4.8, back, true); ctx.fill(); hwEdge(ctx, 0.6);
    if (!back) { ctx.fillStyle = 'rgba(10,12,18,0.25)'; ctx.beginPath(); ctx.moveTo(5.4, 0); ctx.lineTo(31, 0); ctx.lineTo(5.4, 4.8); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(20,20,24,0.5)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(29, 0); ctx.stroke();
      if (HI) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,250,240,0.55)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(6.4, -4.2); ctx.lineTo(29.6, -0.4); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } }
    ctx.restore(); tipOut[0] = x + Math.cos(fa) * 30; tipOut[1] = y + Math.sin(fa) * 30; tipOut[2] = x; tipOut[3] = y; return; }
  if (wt === 'tonfa') { // gỗ cứng (hoặc thép cho hộ uyển): thân dọc cẳng tay, chuôi ngang trong nắm tay, chụp đầu
    const steel = id === 'bracer', mat = steel ? blade : mix(HW_WOOD, c0, 0.15);
    ctx.beginPath(); ctx.moveTo(12.4, 3.6); ctx.lineTo(-29, 3.6); ctx.quadraticCurveTo(-31, 6, -29, 8.4); ctx.lineTo(12.4, 8.4); ctx.quadraticCurveTo(14, 6, 12.4, 3.6); ctx.fillStyle = hwCyl(ctx, mat, 3.6, 8.4, back, steel); ctx.fill(); hwEdge(ctx, 0.6);
    ctx.beginPath(); ctx.rect(0.8, -3.6, 3, 7.6); ctx.fillStyle = hwCyl(ctx, mat, -3.6, 4, back); ctx.fill(); hwEdge(ctx, 0.5); ctx.beginPath(); ctx.ellipse(2.3, -3.6, 2, 1.2, 0, 0, 7); ctx.fillStyle = C(mat); ctx.fill(); hwEdge(ctx, 0.5);
    if (!back && HI) { ctx.strokeStyle = steel ? 'rgba(20,20,24,0.3)' : 'rgba(30,16,8,0.35)'; ctx.lineWidth = 0.4; ctx.beginPath(); for (const yy of LA12_paint) { ctx.moveTo(10, yy); ctx.bezierCurveTo(-4, yy - 0.5, -14, yy + 0.6, -27, yy); } ctx.stroke(); ctx.beginPath(); ctx.rect(-29.6, 3.6, 2.2, 4.8); ctx.fillStyle = hwCyl(ctx, HW_IRON, 3.6, 8.4, back, true); ctx.fill(); }
    ctx.restore(); return; }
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
// hao mòn trên thân (đã cắt theo thân): bụi; WR>0,3 trầy xước; WR>0,55 vải rách lộ da (áo vải) / móp & xước sáng (giáp kim loại)
const WEAR_P = [0.62, 6, 0.4, -7, 0.28, 9, 0.78, -2, 0.5, 2];
// viền giáp hiếm: cổ áo chữ V + đai viền kim loại (nét tối lót dưới, nét màu, chỉ sáng), ngọc hình thoi trên ngực có điểm loé
function rarTrim(ctx, X, Y, C, c, ar, hi) {
  const V = (w) => { ctx.beginPath(); ctx.moveTo(X(1.02, -6.5), Y(1.02, -6.5)); ctx.lineTo(X(0.8, w), Y(0.8, w)); ctx.lineTo(X(1.02, 6.5), Y(1.02, 6.5)); ctx.moveTo(X(0.1, -12), Y(0.1, -12)); ctx.lineTo(X(0.1, 12), Y(0.1, 12)); };
  V(0.6); ctx.strokeStyle = 'rgba(14,8,6,0.55)'; ctx.lineWidth = 2.6; ctx.stroke(); V(0.2); ctx.strokeStyle = C(c); ctx.lineWidth = 1.5; ctx.stroke();
  if (hi) { V(-0.3); ctx.strokeStyle = C(shade(c, 0.55)); ctx.lineWidth = 0.5; ctx.stroke(); }
  const gx = X(0.66, 0.6), gy = Y(0.66, 0.6), r = ar >= 4 ? 3.3 : 2.7, gc = ar >= 4 ? '#ffd86a' : '#c69cff';
  ctx.beginPath(); ctx.moveTo(gx, gy - r * 1.3); ctx.lineTo(gx + r, gy); ctx.lineTo(gx, gy + r * 1.3); ctx.lineTo(gx - r, gy); ctx.closePath(); ctx.fillStyle = C(shade(c, -0.25)); ctx.fill(); ctx.strokeStyle = 'rgba(14,8,6,0.6)'; ctx.lineWidth = 0.7; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(gx, gy - r * 0.8); ctx.lineTo(gx + r * 0.6, gy); ctx.lineTo(gx, gy + r * 0.8); ctx.lineTo(gx - r * 0.6, gy); ctx.closePath(); ctx.fillStyle = C(gc); ctx.fill();
  ctx.fillStyle = 'rgba(255,252,240,0.9)'; ctx.beginPath(); ctx.arc(gx - r * 0.2, gy - r * 0.35, r * 0.22, 0, 7); ctx.fill();
}
function torsoWear(ctx, bt, X, Y, skin, metal, v) {
  const sd = (v.seed || 0) * 0.37; if (bt !== 'bare' && !metal) dustFill(ctx, 1.25); else if (bt === 'bare') dustFill(ctx, 0.7); else dustFill(ctx, 0.55);
  if (WR > 0.3) { const n = WR > 0.7 ? 5 : WR > 0.5 ? 4 : 2; ctx.lineWidth = metal ? 0.6 : 0.8; ctx.beginPath(); ctx.strokeStyle = metal ? 'rgba(255,248,232,0.55)' : bt === 'bare' ? 'rgba(150,60,44,0.4)' : 'rgba(200,184,160,0.28)';
    for (let i = 0; i < n; i++) { const u = WEAR_P[(i * 2) % 10] + Math.sin(sd + i) * 0.05, w = WEAR_P[(i * 2 + 1) % 10] + Math.cos(sd * 2 + i) * 2; for (let k = 0; k < 3; k++) { ctx.moveTo(X(u + k * 0.012, w - 3), Y(u + k * 0.012, w - 3)); ctx.lineTo(X(u - 0.05 + k * 0.012, w + 3), Y(u - 0.05 + k * 0.012, w + 3)); } } ctx.stroke(); }
  if (WR > 0.55) { const u = 0.3 + Math.sin(sd) * 0.05, w = 1 + Math.cos(sd) * 3;
    if (metal) { ctx.fillStyle = 'rgba(10,8,14,0.32)'; ctx.beginPath(); ctx.ellipse(X(u, w), Y(u, w), 3.2, 2, 0.6, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,248,232,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(X(u, w) + 0.4, Y(u, w) + 0.6, 2.6, 0.2, 1.8); ctx.stroke(); }
    else if (bt !== 'bare') { // vết rách: mép xơ, lộ da (hoặc áo lót) bên dưới
      const L = WR > 0.75 ? 1.35 : 1, tx = (k, s2) => X(u + k * 0.13 * L, w + s2 - k * 4 * L), ty = (k, s2) => Y(u + k * 0.13 * L, w + s2 - k * 4 * L);
      ctx.beginPath(); ctx.moveTo(tx(-1, 0), ty(-1, 0)); for (let k = -0.6; k <= 1.01; k += 0.4) ctx.lineTo(tx(k, 1.6 + (k * 10 % 2 ? 0.6 : 0)), ty(k, 1.6)); ctx.lineTo(tx(1.2, 0), ty(1.2, 0)); for (let k = 1; k >= -0.61; k -= 0.4) ctx.lineTo(tx(k, -1.4 - (k * 10 % 2 ? 0.5 : 0)), ty(k, -1.4)); ctx.closePath();
      ctx.fillStyle = shade(skin, -0.28); ctx.fill(); ctx.strokeStyle = 'rgba(14,8,6,0.55)'; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.strokeStyle = 'rgba(230,214,190,0.3)'; ctx.lineWidth = 0.4; ctx.beginPath(); for (let k = -0.8; k <= 1.1; k += 0.3) { ctx.moveTo(tx(k, 1.6), ty(k, 1.6)); ctx.lineTo(tx(k + 0.05, 0.6), ty(k + 0.05, 0.6)); ctx.moveTo(tx(k, -1.4), ty(k, -1.4)); ctx.lineTo(tx(k - 0.05, -0.5), ty(k - 0.05, -0.5)); } ctx.stroke(); } }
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
    if (bt === 'coat') { ctx.fillStyle = '#b8a070'; for (const u of LA13_paint) { ctx.beginPath(); ctx.ellipse(X(u, 10.6), Y(u, 10.6), 1.6, 1, 0, 0, 7); ctx.fill(); } ctx.strokeStyle = 'rgba(8,4,16,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); qd(0.26, -8, 0.2, -4, 0.15, 0); qd(0.26, 2, 0.2, 5, 0.15, 8); ctx.stroke(); }
    else { ctx.strokeStyle = 'rgba(235,205,165,0.28)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let u = 0.08; u < 0.95; u += 0.07) ln(u, 9.6, u + 0.03, 9.2); for (let s = -14; s < 16; s += 3) ln(0.56, s, 0.53, s + 1.5); ctx.stroke(); ctx.strokeStyle = 'rgba(8,4,16,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ln(0.55, -20, 0.55, 20); ctx.stroke(); }
    ctx.lineCap = 'butt'; ctx.strokeStyle = OL; ctx.lineWidth = 5.2; ctx.beginPath(); ln(1.06, -13, 0.02, 14); ctx.stroke(); ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = 'rgba(255,225,185,0.2)'; ctx.lineWidth = 0.8; ctx.beginPath(); ln(1.06, -12, 0.02, 15); ctx.stroke(); ctx.lineCap = 'round';
    ctx.fillStyle = '#a8a090'; ctx.strokeStyle = OL; ctx.lineWidth = 1; ctx.beginPath(); ctx.rect(X(0.56, 0.6) - 2.4, Y(0.56, 0.6) - 2.4, 4.8, 4.8); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#3a2a1e'; ctx.fillRect(X(0.56, 0.6) - 1, Y(0.56, 0.6) - 1, 2, 2);
  } else if (bt === 'bare') {
    // thân trần (đợt 14): khối cơ bằng mảng sáng–tối mềm thay cho nét mảnh – ngực nhô, bụng sáu múi, cơ chéo, răng cưa, bả vai, rãnh lưng
    const dkc = 'rgba(60,22,14,', ltc = 'rgba(255,236,214,', P = (u, s2) => ctx.lineTo(X(u, s2), Y(u, s2)), M = (u, s2) => ctx.moveTo(X(u, s2), Y(u, s2)), Q = (uc, sc, u, s2) => ctx.quadraticCurveTo(X(uc, sc), Y(uc, sc), X(u, s2), Y(u, s2));
    ctx.fillStyle = dkc + '0.2)'; ctx.beginPath(); M(0.96, -14); Q(0.6, -6, 0.16, -10); P(0.1, -16); P(1, -18); ctx.closePath(); ctx.fill(); // lưng khuất sáng
    ctx.fillStyle = dkc + '0.3)'; ctx.beginPath(); M(0.88, 17); Q(0.62, 18, 0.58, 5); Q(0.66, 11, 0.88, 17); ctx.fill(); // bóng dưới cơ ngực
    ctx.fillStyle = dkc + '0.16)'; ctx.beginPath(); M(0.62, 4); Q(0.4, 3, 0.12, 7); P(0.12, 10.4); Q(0.36, 7.4, 0.6, 7.6); ctx.closePath(); ctx.fill(); // rãnh cơ chéo bên sườn
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = ltc + '0.13)'; ctx.beginPath(); M(0.96, 4); Q(0.84, 6, 0.74, 10); Q(0.72, 15, 0.8, 16.6); Q(0.92, 16, 0.98, 11); ctx.closePath(); ctx.fill(); // mặt trên cơ ngực bắt sáng
    ctx.fillStyle = ltc + '0.1)'; ctx.beginPath(); for (const u of LA14_paint) { M(u + 0.05, 10); Q(u + 0.07, 14.6, u, 14.4); Q(u - 0.02, 11.4, u + 0.05, 10); } ctx.fill(); // múi bụng
    ctx.fillStyle = ltc + '0.08)'; ctx.beginPath(); M(0.9, -15); Q(0.82, -8, 0.66, -13); Q(0.76, -16, 0.9, -15); ctx.fill(); // bả vai
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = dkc + '0.36)'; ctx.lineWidth = HI ? 1 : 1.3; ctx.beginPath(); M(0.97, 6); P(0.9, 13); for (const u of LA15_paint) { M(u, 9.6); Q(u - 0.01, 12, u + 0.01, 14.6); } M(0.6, 9.4); Q(0.36, 10.4, 0.12, 9.4);
    M(0.72, -12); Q(0.5, -8.4, 0.3, -9.8); for (const k of LA16_paint) { const u = 0.68 - k * 0.07; M(u, 3.4 + k * 0.4); Q(u - 0.02, 5.4, u - 0.04, 7.4); } M(0.22, 13.4); Q(0.12, 12, 0.05, 8.6); ctx.stroke();
    if (HI) { ctx.strokeStyle = ltc + '0.16)'; ctx.lineWidth = 1.6; ctx.beginPath(); M(0.96, 2); Q(0.9, 9, 0.8, 13.6); ctx.stroke(); }
    if (e.paint) { ctx.strokeStyle = rgba(e.paint, 0.5); ctx.lineWidth = 2.4; ctx.beginPath(); qd(0.9, -10, 0.7, 0, 0.75, 14); qd(0.8, -10, 0.6, 0, 0.66, 14); ctx.stroke(); }
  } else if (bt === 'mail') {
    ctx.fillStyle = shade(acc, -0.2); ctx.beginPath(); ctx.moveTo(X(1.02, 6), Y(1.02, 6)); ctx.lineTo(X(1.02, 24), Y(1.02, 24)); ctx.lineTo(X(-0.2, 24), Y(-0.2, 24)); ctx.lineTo(X(-0.2, 5), Y(-0.2, 5)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c8a24a'; ctx.lineWidth = 1.2; ctx.beginPath(); ln(1.02, 7, -0.2, 6); ctx.stroke(); ctx.strokeStyle = 'rgba(8,4,16,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); qd(0.9, 12, 0.5, 9, 0.1, 12); ctx.stroke();
    ctx.lineCap = 'butt'; ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 3; ctx.beginPath(); ln(1.06, -6, 0.62, -9); ln(1.06, 4, 0.66, 6.6); ctx.stroke(); ctx.lineCap = 'round';
  } else if (bt === 'regalia') { // giáp lá (lamellar) kiểu đại khải: hàng vảy sơn mài nhỏ buộc dây lụa màu, gờ trên mỗi hàng bắt sáng, viền mạ
    // (đợt 30) gom theo kiểu nét: 2 lần tô + 3 lần vẽ nét cho cả giáp thay vì 4 lệnh × mỗi hàng (≈ 36 → 5 lệnh vẽ mỗi người)
    const lace = mix(acc, '#3a1830', 0.45), rows = HI ? 9 : 6, hR = 0.9 / rows, quad = (u0, u1) => { ctx.moveTo(X(u0, -22), Y(u0, -22)); ctx.lineTo(X(u0, 22), Y(u0, 22)); ctx.lineTo(X(u1, 22), Y(u1, 22)); ctx.lineTo(X(u1, -22), Y(u1, -22)); ctx.closePath(); };
    for (let par = 0; par < 2; par++) { ctx.fillStyle = par ? 'rgba(0,0,0,0.12)' : 'rgba(255,240,220,0.04)'; ctx.beginPath(); for (let r = par; r < rows; r += 2) { const u0 = 0.98 - r * hR; quad(u0, u0 - hR); } ctx.fill(); }
    ctx.strokeStyle = 'rgba(8,4,12,0.55)'; ctx.lineWidth = 0.9; ctx.beginPath();
    for (let r = 0; r < rows; r++) { const u0 = 0.98 - r * hR, u1 = u0 - hR; ln(u1, -22, u1, 22); if (HI) for (let k = -20 + (r % 2) * 1.4; k < 21; k += 2.8) ln(u0 - 0.01, k, u1 + 0.01, k); } ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,246,228,0.2)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let r = 0; r < rows; r++) { const u0 = 0.98 - r * hR - 0.012; ln(u0, -22, u0, 22); } ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    if (HI) { ctx.strokeStyle = lace; ctx.lineWidth = 0.9; ctx.beginPath(); for (let r = 0; r < rows; r++) { const u0 = 0.98 - r * hR, um = u0 - hR / 2; for (let k = -19; k < 21; k += 5.6) { ctx.moveTo(X(u0 - 0.015, k - 1), Y(u0 - 0.015, k - 1)); ctx.lineTo(X(um, k + 0.4), Y(um, k + 0.4)); ctx.lineTo(X(u0 - 0.015, k + 1.8), Y(u0 - 0.015, k + 1.8)); } } ctx.stroke(); }
    ctx.strokeStyle = '#b8984e'; ctx.lineWidth = 1.2; ctx.beginPath(); ln(0.98, -22, 0.98, 22); ctx.stroke();
    ctx.strokeStyle = lace; ctx.lineWidth = 2.6; ctx.beginPath(); ln(1.04, 9, 0.04, 13); ctx.stroke(); ctx.strokeStyle = 'rgba(255,240,220,0.18)'; ctx.lineWidth = 0.7; ctx.beginPath(); ln(1.04, 8.2, 0.04, 12.2); ctx.stroke(); // dây buộc mép trước
  } else if (bt === 'plate') { // giáp ngực rèn: phiến ngực cong có gờ sống, tấm bụng chồng (plackart), ba lá váy giáp, đinh tán viền, vệt bóng kim loại
    const W = HI ? 18 : 10, V = HI ? 12 : 9;
    ctx.strokeStyle = OL; ctx.lineWidth = 1.3; ctx.beginPath(); for (const u of LA17_paint) qd(u, -W, u + 0.04, 2, u, W); qd(0.62, -W, 0.5, 4, 0.56, W); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,248,230,0.26)'; ctx.lineWidth = 1.1; ctx.beginPath(); for (const u of LA18_paint) qd(u, -W, u + 0.04, 2, u, W); qd(0.6, -W, 0.48, 4, 0.54, W); ctx.stroke();
    ctx.fillStyle = 'rgba(255,250,240,0.26)'; ctx.beginPath(); ctx.ellipse(X(0.76, 8), Y(0.76, 8), 7, 2.2, Math.atan2(Y(1, 0) - Y(0, 0), X(1, 0) - X(0, 0)), 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,248,230,0.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); qd(0.98, V - 1.6, 0.74, V + 2.6, 0.62, V); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    if (HI) { ctx.strokeStyle = 'rgba(8,4,16,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); qd(0.98, V - 4, 0.74, V - 0.4, 0.62, V - 2.4); ctx.stroke(); // gờ sống ngực
      ctx.fillStyle = 'rgba(230,225,215,0.75)'; ctx.beginPath(); for (const u of LA19_paint) for (const sv of LA20_paint) { const x = X(u + 0.012, sv), y = Y(u + 0.012, sv); ctx.moveTo(x + 0.9, y); ctx.arc(x, y, 0.9, 0, 7); } ctx.fill();
      ctx.strokeStyle = 'rgba(90,40,24,0.22)'; ctx.lineWidth = 2.2; ctx.beginPath(); qd(0.86, -14, 0.8, -8, 0.7, -12); qd(0.42, -12, 0.38, -6, 0.33, -9); ctx.stroke(); } // gỉ ở mép khuất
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
  const gi = bt === 'gi', sash = bt === 'bare', bw = sash ? 5.6 : gi ? 4 : 3.8, by = 0.08, bc = f.look && f.look.belt && (gi || sash) ? f.look.belt : gi ? '#1c1a20' : sash ? mix(mute(acc), '#2a2420', 0.42) : bt === 'regalia' ? '#3a2a1e' : '#2e2018';
  ctx.lineCap = 'butt'; ctx.strokeStyle = O; ctx.lineWidth = bw + 2.6; ctx.beginPath(); ctx.moveTo(X(by, -12.4), Y(by, -12.4)); ctx.quadraticCurveTo(X(by + 0.02, 0), Y(by + 0.02, 0), X(by, 12.4), Y(by, 12.4)); ctx.stroke(); ctx.strokeStyle = C(bc); ctx.lineWidth = bw; ctx.stroke(); ctx.lineCap = 'round';
  if (!flat && HI) { ctx.strokeStyle = 'rgba(255,245,230,0.14)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(X(by + 0.03, -12), Y(by + 0.03, -12)); ctx.quadraticCurveTo(X(by + 0.05, 0), Y(by + 0.05, 0), X(by + 0.03, 12), Y(by + 0.03, 12)); ctx.stroke(); }
  const kx = X(by + 0.01, 10.6), ky = Y(by + 0.01, 10.6);
  if (gi || sash) { // nút thắt đai phía trước, hai đuôi đai rủ xuống, bay theo chuyển động
    { const sw = Math.sin(time * 2.3 + v.seed) * 0.8, dr = Math.max(-14, Math.min(14, CSW * 0.75)), lf = CSL * 0.6, L = sash ? 1.1 : 0.72;
      // (đợt 14) đuôi đai là dải vải dẹt: thon dần, xoắn nhẹ (mặt sáng/tối đổi bên), đầu cắt xéo có tua – không còn ống tròn
      const w = sash ? 2.5 : 1.7, c2 = C(bc);
      ribbon(ctx, kx, ky, kx - 2 + dr * 0.4, ky + 7 * L - sw - lf, kx - 4 + dr * 1.2, ky + 15 * L - sw - Math.abs(dr) * 0.6 - lf, w * 0.9, w * 0.75, C(shade(bc, -0.25)), O, flat);
      ribbon(ctx, kx, ky, kx + 3 + dr * 0.4, ky + 8 * L + sw - lf, kx + 1 + dr, ky + 18 * L + sw - Math.abs(dr) * 0.5 - lf, w, w * 0.8, c2, O, flat);
      ctx.fillStyle = C(bc); ctx.strokeStyle = O; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(kx, ky, 2.8, 2.2, 0.4, 0, 7); ctx.fill(); ctx.stroke(); }
  } else { ctx.fillStyle = C(bt === 'regalia' ? '#d8b45a' : '#9a9488'); ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.rect(kx - 2.8, ky - 2.8, 5.6, 5.6); ctx.fill(); ctx.stroke(); if (!flat) { ctx.fillStyle = C(bc); ctx.fillRect(kx - 1.2, ky - 1.2, 2.4, 2.4); }
    if (!flat && (bt === 'leather' || bt === 'coat')) { ctx.fillStyle = '#3e2c20'; ctx.strokeStyle = O; ctx.lineWidth = 1.2; const px = X(by - 0.06, -6), py = Y(by - 0.06, -6); ctx.beginPath(); ctx.rect(px - 3.4, py - 1, 6.8, 7); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(255,225,185,0.25)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px - 3, py + 1.6); ctx.lineTo(px + 3, py + 1.6); ctx.stroke(); } }
}
// ---------- đợt 14: vải có trọng lượng + khối cơ ----------
// tô một hình đã dựng path bằng dải sáng của chi (gradient dựng sẵn theo màu, đặt bằng phép biến đổi): n = pháp tuyến bề ngang, W = nửa bề rộng
function volFill(ctx, col, mx, my, nx, ny, W) { if ((nx * LX + ny * LY) > 0) { nx = -nx; ny = -ny; } ctx.save(); ctx.transform(nx * W, ny * W, -ny * W, nx * W, mx, my); ctx.fillStyle = limbGrad(ctx, col); ctx.fill(); ctx.restore(); }
// vạt áo dưới đai (áo võ, áo khoác): một tấm trước phủ đùi trước, một tấm sau phủ đùi sau; rủ theo hướng đùi + trọng lực, lò xo vải (CSW/CSL) làm vạt
// văng theo quán tính khi chạy, lùi, nhảy. s0/s1: mép trên theo bề ngang thân; L: độ dài vạt
function skirt(ctx, X, Y, ux, uy, hx, hy, kx, ky, s0, s1, L, col, O, flat, sw) {
  const ul = Math.hypot(ux, uy) || 1, dnx = -ux / ul, dny = -uy / ul; let tx = kx - hx, ty = ky - hy; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
  let dx = dnx * 0.5 + tx * 0.5, dy = dny * 0.5 + ty * 0.5 + 0.12; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const ax = X(0.07, s0), ay = Y(0.07, s0), bx = X(0.07, s1), by = Y(0.07, s1), ox = dx * L + sw, oy = dy * L - Math.abs(sw) * 0.22 - CSL * 0.35;
  const fl = 1.12, cx = (ax + bx) / 2, cy = (ay + by) / 2, a2x = cx + (ax - cx) * fl + ox, a2y = cy + (ay - cy) * fl + oy, b2x = cx + (bx - cx) * fl + ox, b2y = cy + (by - cy) * fl + oy;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + a2x) / 2 - dy * 1.2, (ay + a2y) / 2 + dx * 1.2, a2x, a2y);
  ctx.quadraticCurveTo((a2x + b2x) / 2 + dx * 2.4, (a2y + b2y) / 2 + dy * 2.4, b2x, b2y); ctx.quadraticCurveTo((bx + b2x) / 2 + dy * 1.2, (by + b2y) / 2 - dx * 1.2, bx, by); ctx.closePath();
  if (flat) { ctx.fillStyle = col; ctx.fill(); return; }
  if (!HI) { ctx.fillStyle = col; ctx.fill(); } else volFill(ctx, col, cx + ox * 0.5, cy + oy * 0.5, (bx - ax) / (Math.hypot(bx - ax, by - ay) || 1), (by - ay) / (Math.hypot(bx - ax, by - ay) || 1), Math.hypot(bx - ax, by - ay) * 0.55);
  ctx.strokeStyle = O; ctx.lineWidth = 1.2; ctx.stroke();
  // nếp vải: hai nếp rủ từ đai xuống gấu (vải dày gập), gấu sẫm hơn
  ctx.strokeStyle = 'rgba(6,3,8,0.32)'; ctx.lineWidth = HI ? 1 : 1.3; ctx.beginPath();
  for (const k of LA21_paint) { const px = ax + (bx - ax) * k, py = ay + (by - ay) * k, qx = a2x + (b2x - a2x) * (k + 0.04), qy = a2y + (b2y - a2y) * (k + 0.04); ctx.moveTo(px + dx * 3, py + dy * 3); ctx.quadraticCurveTo((px + qx) / 2 + sw * 0.15, (py + qy) / 2, qx, qy); }
  ctx.stroke(); ctx.strokeStyle = 'rgba(6,3,8,0.28)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a2x - dx * 1.2, a2y - dy * 1.2); ctx.quadraticCurveTo((a2x + b2x) / 2 + dx * 1.2, (a2y + b2y) / 2 + dy * 1.2, b2x - dx * 1.2, b2y - dy * 1.2); ctx.stroke();
}
// gấu tay áo võ: miệng tay áo loe rộng, phía dưới (trọng lực) chùng xuống, lòng tay áo tối – cẳng tay thò ra từ trong
function sleeveHem(ctx, ex, ey, wx, wy, col, O, flat, sw) {
  let tx = wx - ex, ty = wy - ey; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; let nx = -ty, ny = tx; if (ny < 0) { nx = -nx; ny = -ny; } // n: phía rủ xuống
  const u0 = 0.32, u1 = 0.6, sg = 0.6 + ny * 1.6, px = ex + tx * l * u0, py = ey + ty * l * u0, qx = ex + tx * l * u1 + sw * 0.12, qy = ey + ty * l * u1 + ny * sg * 0.5;
  const w0 = 5.2, wu = 6.1, wd = 6.3 + sg;
  ctx.beginPath(); ctx.moveTo(px - nx * w0, py - ny * w0); ctx.lineTo(qx - nx * wu, qy - ny * wu); ctx.quadraticCurveTo(qx + tx * 2.4, qy + ty * 2.4, qx + nx * wd + tx * 1.4, qy + ny * wd + ty * 1.4); ctx.quadraticCurveTo(px + tx * l * 0.2 + nx * (w0 + sg), py + ty * l * 0.2 + ny * (w0 + sg), px + nx * w0, py + ny * w0); ctx.closePath();
  if (flat) { ctx.fillStyle = col; ctx.fill(); return; }
  ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.fillStyle = 'rgba(8,4,8,0.78)'; ctx.beginPath(); ctx.ellipse(qx + tx * 0.6 + nx * (wd - wu) * 0.5, qy + ty * 0.6 + ny * (wd - wu) * 0.5, 1.5, (wu + wd) * 0.46, Math.atan2(ty, tx), 0, 7); ctx.fill(); // lòng tay áo
  ctx.strokeStyle = 'rgba(6,3,8,0.34)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px + nx * 3 - tx * 2, py + ny * 3 - ty * 2); ctx.quadraticCurveTo((px + qx) / 2 + nx * 5.4, (py + qy) / 2 + ny * 5.4, qx + nx * (wd - 1.6), qy + ny * (wd - 1.6)); ctx.stroke(); // nếp chùng dưới
}
// cơ delta: khối tròn trùm khớp vai, phủ lên gốc cánh tay (vai ngang, không còn ống tay cắm vào thân)
function deltoid(ctx, sx, sy, ex, ey, w, col, O, flat, seam) {
  let tx = ex - sx, ty = ey - sy; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = -ty, ny = tx, cx = sx + tx * l * 0.13, cy = sy + ty * l * 0.13, a = l * 0.3, b = w * 0.53, ang = Math.atan2(ty, tx);
  ctx.beginPath(); ctx.ellipse(cx, cy, a, b, ang, 0, 7);
  if (flat) { ctx.fillStyle = col; ctx.fill(); return; }
  volFill(ctx, col, cx + tx * a * 0.3, cy + ty * a * 0.3, nx, ny, b * 1.15);
  // mép trên tròn của vai (viền mờ) + rãnh bám cơ phía khuỷu – không viền kín để khối vai liền vào cánh tay
  ctx.strokeStyle = seam ? 'rgba(20,13,14,0.4)' : 'rgba(60,24,16,0.22)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(cx, cy, a, b, ang, 2.5, 3.8); ctx.stroke();
  ctx.strokeStyle = seam ? 'rgba(6,3,8,0.4)' : 'rgba(60,24,16,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, cy, a, b, ang, -0.75, 0.75); ctx.stroke();
}
// dải vải dẹt theo đường cong bậc hai (đuôi đai, dây buộc): rộng w0 → w1, đầu cắt xéo có tua, nếp xoắn tối giữa dải
function ribbon(ctx, x0, y0, cx, cy, x1, y1, w0, w1, col, O, flat) {
  const n = 6; ctx.beginPath();
  for (let pass = 0; pass < 2; pass++) for (let j = 0; j <= n; j++) { const i = pass ? n - j : j, t = i / n, a = 1 - t, x = a * a * x0 + 2 * a * t * cx + t * t * x1, y = a * a * y0 + 2 * a * t * cy + t * t * y1;
    let dx = 2 * a * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * a * (cy - y0) + 2 * t * (y1 - cy); const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    const w = (w0 + (w1 - w0) * t) * (1 - 0.35 * Math.sin(t * 3.4) ** 2) * (pass ? -1 : 1), ex = pass === 0 && i === n ? dx * 1.6 : 0, ey = pass === 0 && i === n ? dy * 1.6 : 0; ctx.lineTo(x - dy * w + ex, y + dx * w + ey);
    if (pass === 0 && i === n) { ctx.lineTo(x + dx * 0.4, y + dy * 0.4 + 0.6); } }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.1; ctx.stroke(); if (flat) return;
  ctx.strokeStyle = 'rgba(6,3,8,0.4)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo((x0 + cx) / 2, (y0 + cy) / 2); ctx.quadraticCurveTo(cx + (x1 - cx) * 0.3 + 0.6, cy + (y1 - cy) * 0.3, x1 - 0.4, y1 - 1); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,244,228,0.16)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x0 + 0.8, y0 + 2); ctx.quadraticCurveTo(cx - 0.8, cy, (cx + x1) / 2 - 0.9, (cy + y1) / 2); ctx.stroke();
}
// bóng tiếp đất dưới bàn chân (ambient occlusion): đậm khi bàn chân chạm đất, nhạt dần khi nhấc lên
function footAO(ctx, x, y, gy) { const h = gy - y; if (h > 14) return; const k = 1 - Math.max(0, h) / 14; ctx.fillStyle = 'rgba(6,4,6,' + (0.34 * k).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(x + 5, gy + 2.4, 13 - h * 0.3, 2.6, 0, 0, 7); ctx.fill(); }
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
function drawLeg(ctx, hx, hy, kx, ky, fx, fy, pc, m, bc, O, flat, feet, back, skinC, pitch) {
  limb(ctx, hx, hy, kx, ky, kx + (fx - kx) * 0.9, ky + (fy - ky) * 0.9, LGWs, pc, null, O, flat, true);
  const ax = kx - hx, ay = ky - hy, l1 = Math.hypot(ax, ay) || 1, n1x = -ay / l1, n1y = ax / l1, bx = fx - kx, by = fy - ky, l2 = Math.hypot(bx, by) || 1, n2x = -by / l2, n2y = bx / l2;
  if (!flat && HI) { // nếp quần vải rộng: nếp chéo đùi (từ đũng xuống gối), nếp dồn sau khoeo, nếp chùng trên băng ống chân
    const t1x = ax / l1, t1y = ay / l1, t2x = bx / l2, t2y = by / l2;
    const fold = (x0, y0, cx, cy, x1, y1, w) => { ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); };
    ctx.strokeStyle = 'rgba(6,3,8,0.28)'; ctx.lineWidth = 1; ctx.beginPath();
    fold(hx + n1x * 6, hy + n1y * 6, hx + ax * 0.4 + n1x * 1, hy + ay * 0.4 + n1y * 1, hx + ax * 0.78 - n1x * 6, hy + ay * 0.78 - n1y * 6);
    fold(hx + ax * 0.3 + n1x * 7, hy + ay * 0.3 + n1y * 7, hx + ax * 0.62 + n1x * 2, hy + ay * 0.62 + n1y * 2, hx + ax * 0.92 - n1x * 5, hy + ay * 0.92 - n1y * 5);
    for (const k of LA22_paint) { const px = hx + ax * k, py = hy + ay * k; fold(px + n1x * 7, py + n1y * 7, px + n1x * 5 + t1x * 3.4, py + n1y * 5 + t1y * 3.4, px + n1x * 2.4 + t1x * 4.2, py + n1y * 2.4 + t1y * 4.2); }
    { const px = kx + bx * 0.1, py = ky + by * 0.1; fold(px + n2x * 5.6, py + n2y * 5.6, px + n2x * 3 + t2x * 2, py + n2y * 3 + t2y * 2, px, py); }
    if (m === 'wrap' || m === 'sandal') for (const k of LA23_paint) { const px = kx + bx * k, py = ky + by * k; fold(px - n2x * 5.4, py - n2y * 5.4, px + t2x * 2.2, py + t2y * 2.2, px + n2x * 5.4, py + n2y * 5.4); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,220,0.09)'; ctx.lineWidth = 1.3; ctx.beginPath();
    fold(hx + n1x * 5.6 + t1x * 1.4, hy + n1y * 5.6 + t1y * 1.4, hx + ax * 0.42 - n1x * 0.6, hy + ay * 0.42 - n1y * 0.6, hx + ax * 0.8 - n1x * 6.6, hy + ay * 0.8 - n1y * 6.6);
    ctx.stroke(); }
  if (m === 'wrap' || m === 'sandal') { // ống quần bó vào xà cạp: vải dồn phồng trên mép băng, nếp gom về chỗ buộc (đợt 14)
    const tx = bx / l2, ty = by / l2, wA = LGWs[3] * 0.5, P = (u, w) => kx + tx * l2 * u + n2x * w, Qy = (u, w) => ky + ty * l2 * u + n2y * w;
    if (!flat) { ctx.strokeStyle = 'rgba(6,3,8,0.34)'; ctx.lineWidth = HI ? 0.9 : 1.2; ctx.beginPath(); for (const w of LA24_paint) { ctx.moveTo(P(0.42, w * wA), Qy(0.42, w * wA)); ctx.quadraticCurveTo(P(0.5, w * wA * 0.9 + 0.5), Qy(0.5, w * wA * 0.9 + 0.5), P(0.55, w * 3.2), Qy(0.55, w * 3.2)); } ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,220,0.1)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(P(0.45, -wA * 0.25), Qy(0.45, -wA * 0.25)); ctx.quadraticCurveTo(P(0.51, -wA * 0.5), Qy(0.51, -wA * 0.5), P(0.54, -3.4), Qy(0.54, -3.4)); ctx.stroke(); }
    if (!flat) { wraps(ctx, kx, ky, fx, fy, 8.6, O, 0.54, 0.97, 5, back ? '#6e675c' : '#9a9080'); ctx.strokeStyle = 'rgba(6,3,8,0.4)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(P(0.565, -4.6), Qy(0.565, -4.6)); ctx.lineTo(P(0.565, 4.6), Qy(0.565, 4.6)); ctx.stroke(); } }
  else if (m === 'boot') { // ủng da: ống thẳng miệng phẳng có viền gập, ôm sát bắp chân, nếp nhăn ở cổ chân
    slab(ctx, kx, ky, fx, fy, 0.46, 0.97, 6.3, 5.4, bc, O);
    if (!flat) { slabHL(ctx, 6.3, 5.4, 0.55, back ? 'rgba(255,236,210,0.07)' : 'rgba(255,236,210,0.16)', 1.4, false); const r0 = 0.46, r1 = 0.54, ax0 = kx + bx * r0, ay0 = ky + by * r0, ax1 = kx + bx * r1, ay1 = ky + by * r1;
      ctx.fillStyle = tone(bc, 0.1); ctx.strokeStyle = O; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax0 + n2x * 6.8, ay0 + n2y * 6.8); ctx.lineTo(ax1 + n2x * 6.5, ay1 + n2y * 6.5); ctx.lineTo(ax1 - n2x * 6.5, ay1 - n2y * 6.5); ctx.lineTo(ax0 - n2x * 6.8, ay0 - n2y * 6.8); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (HI) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (const u of LA25_paint) { const px = kx + bx * u, py = ky + by * u; ctx.moveTo(px + n2x * 5, py + n2y * 5); ctx.quadraticCurveTo(px + bx / l2 * 1.4, py + by / l2 * 1.4, px - n2x * 4.6, py - n2y * 4.6); } ctx.stroke(); } }
    if (!flat && HI) { const sx = kx + bx * 0.54, sy = ky + by * 0.54; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(sx + bx / l2 * 2.6 + n2x * 5.2, sy + by / l2 * 2.6 + n2y * 5.2); ctx.lineTo(sx + bx / l2 * 2.6 - n2x * 5.2, sy + by / l2 * 2.6 - n2y * 5.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,220,0.13)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let i = 0; i < 3; i++) { const u = 0.66 + i * 0.09, px = kx + bx * u - n2x * 3.6, py = ky + by * u - n2y * 3.6; ctx.moveTo(px - n2x * 1.6 - bx / l2 * 1.2, py - n2y * 1.6 - by / l2 * 1.2); ctx.lineTo(px + n2x * 1.6 + bx / l2 * 1.2, py + n2y * 1.6 + by / l2 * 1.2); ctx.moveTo(px - n2x * 1.6 + bx / l2 * 1.2, py - n2y * 1.6 + by / l2 * 1.2); ctx.lineTo(px + n2x * 1.6 - bx / l2 * 1.2, py + n2y * 1.6 - by / l2 * 1.2); } ctx.stroke();
      if (!back) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,240,220,0.18)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(sx + n2x * 3 + bx / l2 * 4, sy + n2y * 3 + by / l2 * 4); ctx.lineTo(fx + n2x * 3 - bx / l2 * 4, fy + n2y * 3 - by / l2 * 4); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; } } }
  else if (m === 'greave') { slab(ctx, kx, ky, fx, fy, 0.1, 0.9, 6.4, 5, bc, O);
    if (!flat && (HI || !back)) { slabHL(ctx, 6.4, 5, 0.4, back ? 'rgba(255,248,230,0.18)' : 'rgba(255,248,230,0.42)', 1.3, true); ctx.strokeStyle = 'rgba(8,4,16,0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(SG.sx + SG.dx * 2, SG.sy + SG.dy * 2); ctx.lineTo(SG.ex - SG.dx * 2, SG.ey - SG.dy * 2); ctx.stroke(); }
    // ốp gối
    ctx.fillStyle = bc; ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(kx - (n1x + n2x) * 1.4, ky - (n1y + n2y) * 1.4, 5.6, 6.6, Math.atan2(by, bx), 0, 7); ctx.fill(); ctx.stroke();
    if (!flat && HI) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = back ? 'rgba(255,250,235,0.12)' : 'rgba(255,250,235,0.34)'; ctx.beginPath(); ctx.ellipse(kx - (n1x + n2x) * 2.4 + 1, ky - (n1y + n2y) * 2.4 - 1.6, 2.2, 1.3, 0.4, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; } }
  if (WR > 0.62 && !flat && HI && !back && m !== 'greave') { // ống quần rách ở gối: mảng da lộ ra, mép vải xơ
    const cx = kx - n1x * 1.2 + ax / l1 * -2, cy = ky - n1y * 1.2 + ay / l1 * -2, r = WR > 0.8 ? 4.4 : 3.4; ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = r * (i % 2 ? 0.7 : 1.05); ctx.lineTo(cx + Math.cos(a) * rr * 1.2, cy + Math.sin(a) * rr * 0.85); } ctx.closePath();
    ctx.fillStyle = tone(skinC, -0.14); ctx.fill(); ctx.strokeStyle = 'rgba(14,8,6,0.5)'; ctx.lineWidth = 0.6; ctx.stroke(); ctx.fillStyle = 'rgba(120,60,40,0.25)'; ctx.beginPath(); ctx.ellipse(cx + 0.6, cy + 0.4, 1.6, 1, 0.4, 0, 7); ctx.fill(); }
  drawFoot(ctx, fx, fy, m === 'sandal' ? skinC : bc, O, m === 'greave' ? 'sabaton' : m === 'wrap' ? 'tabi' : m, flat, back, pitch);
}
function drawFoot(ctx, x, y, c, O, m, flat, back, pitch) {
  // lăn bàn chân (gót nhấc / mũi vểnh) quanh mắt cá – bộ bước đã nâng mắt cá đúng bằng độ lăn nên gót hoặc ô mũi chân vẫn nằm trên đất
  if (pitch && Math.abs(pitch) > 0.2) { ctx.save(); ctx.translate(x, y); ctx.rotate(pitch * R); ctx.translate(-x, -y); drawFoot(ctx, x, y, c, O, m, flat, back, 0); ctx.restore(); return; }
  // bàn chân thật (~1,1 đầu): gót tròn, mu bàn chân dốc lên cổ chân, mũi chân dẹt; đế dày
  const footP = () => { ctx.beginPath(); ctx.moveTo(x - 4.4, y - 7.2); ctx.quadraticCurveTo(x - 7.6, y - 4.2, x - 6.8, y + 0.4); ctx.quadraticCurveTo(x - 6.4, y + 2.2, x - 3.4, y + 2.2); ctx.lineTo(x + 13.6, y + 2.2);
    ctx.quadraticCurveTo(x + 17.4, y + 2, x + 16.8, y - 0.6); ctx.quadraticCurveTo(x + 15.8, y - 3, x + 11, y - 3.8); ctx.quadraticCurveTo(x + 5.6, y - 4.8, x + 3.2, y - 7.6); ctx.closePath(); };
  footP(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 1.1; ctx.stroke();
  if (flat) return;
  ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgba(8,4,8,0.55)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x - 5.8, y + 1.2); ctx.lineTo(x + 14.6, y + 1.2); ctx.stroke(); ctx.lineCap = 'round'; // đế
  if (m === 'sandal') { ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x + 2.4, y - 5.6); ctx.lineTo(x + 7, y + 0.6); ctx.moveTo(x + 7.4, y - 4); ctx.lineTo(x + 3.4, y + 0.6); ctx.moveTo(x - 4.6, y - 5); ctx.lineTo(x - 1, y + 0.6); ctx.stroke(); }
  else if (m === 'tabi') { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x + 11.6, y - 3.6); ctx.lineTo(x + 12.2, y + 0.8); ctx.moveTo(x - 2, y - 6.6); ctx.quadraticCurveTo(x + 1, y - 4.4, x + 4.4, y - 6); ctx.stroke(); }
  else if (m === 'sabaton') { ctx.strokeStyle = 'rgba(0,0,0,0.42)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (const k of LA26_paint) { ctx.moveTo(x + k, y - 6.6 + k * 0.32); ctx.quadraticCurveTo(x + k + 1.4, y - 2, x + k + 0.6, y + 0.8); } ctx.stroke(); }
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
// ---------- quái thú (đợt 8): kiểu tả thực – không viền đen dày, khối theo ánh sáng bản đồ (opt.light), lông/đá/màng có chất liệu ----------
// BL: ánh sáng hiện hành đổi sang hệ cục bộ của con quái (x nhân f.face); gradient lưu đệm theo (loài, màu, hướng, ánh sáng)
const BL0 = { x: 0.6, y: -0.8, key: '#f0e4c8', k: 0.6, rim: '#ffd9aa', rimA: 0.4, amb: '#2a3040', ambK: 0.4, fog: '#a0a0a0', ldir: 0 };
let BL = BL0, BLX = 0.6, BLY = -0.8, BGC = null; const BGW = new WeakMap();
const BED = 'rgba(14,10,12,0.5)'; // mép tối mềm thay cho viền đen
// gradient tuyến tính theo hướng sáng trong hộp (cx, cy, r): phía khuất pha màu bóng (amb), phía sáng pha màu đèn (key)
function litG(ctx, key, base, cx, cy, r, C, dk, lt) {
  const k = key + base + (C.hk || 0); let g = BGC.get(k); if (g) return g; if (BGC.size > 300) BGC.clear();
  const L = BL, sh = mix(shadeH(base, -(dk == null ? 0.42 : dk)), L.amb, Math.min(0.6, L.ambK * 0.7)), hi = mix(shadeH(base, 0.08), L.key, Math.min(0.42, (lt == null ? 0.3 : lt) * L.k));
  g = ctx.createLinearGradient(cx - BLX * r, cy - BLY * r, cx + BLX * r, cy + BLY * r); g.addColorStop(0, C(sh)); g.addColorStop(0.5, C(base)); g.addColorStop(1, C(hi)); BGC.set(k, g); return g;
}
// đoạn chi thon: hình viên thuốc có hai đầu tròn, bán kính wa → wb (nối vào đường dẫn đang mở)
function tap(ctx, ax, ay, bx, by, wa, wb) {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, a = Math.atan2(dy, dx);
  ctx.moveTo(ax + nx * wa, ay + ny * wa); ctx.lineTo(bx + nx * wb, by + ny * wb); ctx.arc(bx, by, wb, a + Math.PI / 2, a - Math.PI / 2, true); ctx.lineTo(ax - nx * wa, ay - ny * wa); ctx.arc(ax, ay, wa, a - Math.PI / 2, a + Math.PI / 2, true); ctx.closePath();
}
// đường cong mượt qua dãy điểm (trung điểm + bezier bậc hai), khép kín
function smooth(ctx, P, n) { n = n || P.length; const mx = (i) => (P[i % n] + P[(i + 2) % n]) / 2, my = (i) => (P[(i + 1) % n] + P[(i + 3) % n]) / 2;
  ctx.moveTo(mx(n - 2), my(n - 2)); for (let i = 0; i < n; i += 2) ctx.quadraticCurveTo(P[i], P[i + 1], mx(i), my(i)); ctx.closePath(); }
// viền sáng ngược (ánh sáng môi trường) dọc một dãy điểm
function rimLine(ctx, P, a, w) { if (!(BL.rimA > 0)) return; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(BL.rim, Math.min(0.5, a * BL.rimA)); ctx.lineWidth = w || 1.2; ctx.beginPath(); ctx.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) ctx.lineTo(P[i], P[i + 1]); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
// mắt thú: nhỏ, hơi phát sáng (phản quang tapetum), không to tròn kiểu hoạt hình
function beastEye(ctx, x, y, r, col, hurt, rot) {
  ctx.fillStyle = '#0c0808'; ctx.beginPath(); ctx.ellipse(x, y, r * 1.5, r * 0.95, rot || 0, 0, 7); ctx.fill(); if (hurt) return;
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x + r * 0.15, y, r, r * 0.62, rot || 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#0a0606'; ctx.beginPath(); ctx.ellipse(x + r * 0.2, y, r * 0.32, r * 0.55, 0, 0, 7); ctx.fill();
  if (HI) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(col, 0.1); ctx.beginPath(); ctx.arc(x, y, r * 2, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,250,235,0.7)'; ctx.beginPath(); ctx.arc(x + r * 0.55, y - r * 0.3, Math.max(0.35, r * 0.24), 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
}
// đốm mắt phát quang nhỏ (không lòng trắng): lõi + quầng mờ
function glint(ctx, x, y, r, col, hurt) { if (hurt) return; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(col, 0.2); ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 7); ctx.fill(); ctx.fillStyle = rgba(col, 0.9); ctx.beginPath(); ctx.ellipse(x, y, r * 1.3, r * 0.8, 0, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
// ---- sói: tỉ lệ sói xám thật – chân dài, ngực sâu, eo thon, bờm gáy dày, mõm dài; lưng sẫm, bụng/má/chân nhạt (màu ngụy trang tự nhiên) ----
let PX = 0, PY = 0;
const WFUR = [], WTUFT = [];
for (let i = 0; i < 46; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, w = (Math.sin(i * 78.233) * 12345.678) % 1; WFUR.push(-34 + Math.abs(u) * 64, -56 + Math.abs(w) * 24, i % 3); }
function wolfLegP(ctx, sx, sy, px, py, front, lift) {
  if (front) { const wx = px - 1, wy = py - 7; ik2(sx, sy, wx, wy, 19, 17, 1); const ex = IKX, ey = IKY; tap(ctx, sx, sy, ex, ey, 8.6, 5); tap(ctx, ex, ey, wx, wy, 4.6, 3.1); tap(ctx, wx, wy, px + 3, py - 2.2, 3, 2.6); }
  else { const hx = px - 6 - lift * 0.3, hy = py - 13 + lift * 0.2; ik2(sx, sy, hx, hy, 21, 19, -1); const kx = IKX, ky = IKY; tap(ctx, sx, sy, kx, ky, 10, 5.6); tap(ctx, kx, ky, hx, hy, 5.2, 3.2); tap(ctx, hx, hy, px + 1, py - 2.4, 3.1, 2.6); }
  ctx.moveTo(px + 9, py); ctx.ellipse(px + 3.4, py - 2, 5.6, 2.4, 0, 0, Math.PI * 2);
}
function drawWolf(ctx, f, v, time, C, O, flat, hurt) {
  const c0 = mute(f.col || '#8a8a86'), [wd, hk] = beastAtk(f), back = shadeH(c0, -0.34), pale = mix(c0, '#e4dccb', 0.55), legC = mix(c0, '#c8bfae', 0.14);
  const spd = Math.abs(f.vx || 0), air = !f.ground && !f.fly, run = !air && spd > 30 ? Math.min(1, spd / 280) : 0, rec = f.st === 'hit' ? Math.exp(-f.t * 8) : 0;
  const ph = ((time * (0.9 + 1.5 * run) + v.seed) % 1) * Math.PI * 2, br = Math.sin(time * 2.6 + v.seed);
  const bx = -6 * wd + 16 * hk - 9 * rec, by = 5 * wd - 3 * hk + (run ? Math.sin(ph * 2) * 2.4 * run : br * 0.7) + (air ? -4 : 0), tilt = -0.07 * wd + 0.06 * hk - 0.12 * rec + (air ? -0.12 * Math.sign(f.vy || 0) : 0);
  const ct = Math.cos(tilt), st = Math.sin(tilt), P = (x, y) => { PX = bx + x * ct - (y + 44) * st; PY = by - 44 + x * st + (y + 44) * ct; };
  const S = 22 * run, Lf = 12 * run, paw = (base, o) => { if (air) return [base + o * 0.4, -10 + Math.abs(o) * 0.2]; const q = ph + o; return [base + bx * 0.35 + Math.cos(q) * S, -Math.max(0, Math.sin(q)) * Lf]; };
  const pF1 = paw(22, 0), pF2 = paw(14, 0.7), pH1 = paw(-24, Math.PI), pH2 = paw(-31, Math.PI + 0.7);
  P(-26, -46); const hx = PX, hy = PY; P(17, -44); const sx = PX, sy = PY;
  const W = flat ? '#ffffff' : null;
  // chân phía xa: tối hơn, hơi nhạt vào nền
  ctx.beginPath(); wolfLegP(ctx, sx - 5, sy + 1, pF2[0], pF2[1], true, 0); wolfLegP(ctx, hx - 4, hy + 1, pH2[0], pH2[1], false, -pH2[1]); ctx.fillStyle = W || C(mix(shadeH(legC, -0.45), BL.amb, 0.25)); ctx.fill();
  // đuôi rậm buông thấp, chóp sẫm
  const tw = Math.sin(time * 3 + v.seed) * 3 + run * 10 - hk * 4; P(-36, -50); const tx = PX, ty = PY;
  ctx.beginPath(); ctx.moveTo(tx + 2, ty - 4); ctx.bezierCurveTo(tx - 16, ty - 4 + tw * 0.2, tx - 24 - run * 8, ty + 10 - run * 10, tx - 22 - run * 10, ty + 30 - tw - run * 14);
  ctx.lineTo(tx - 18 - run * 8, ty + 25 - tw - run * 12); ctx.lineTo(tx - 16 - run * 8, ty + 31 - tw - run * 12); ctx.bezierCurveTo(tx - 12, ty + 16, tx - 6, ty + 8, tx + 3, ty + 6); ctx.closePath();
  ctx.fillStyle = W || litG(ctx, 'wt', c0, tx - 10, ty + 10, 22, C); ctx.fill();
  if (!flat && HI) { ctx.strokeStyle = C(rgba(shadeH(c0, -0.6), 0.5)); ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 5; i++) { const u = i / 5; ctx.moveTo(tx - 6 - u * 14, ty + 2 + u * 20 - tw * u); ctx.lineTo(tx - 10 - u * 16, ty + 8 + u * 22 - tw * u); } ctx.stroke(); }
  // thân: đường cong mượt + gai lông ở gáy, ngực, bụng
  const body = [34, -57, 26, -64, 18, -63, 10, -61, -2, -57, -14, -56, -26, -56, -36, -53, -41, -46, -40, -37, -33, -33, -22, -37, -10, -37, 2, -35, 12, -29, 20, -28, 28, -33, 34, -42];
  const BP = WTUFT; BP.length = 0; for (let i = 0; i < body.length; i += 2) { P(body[i], body[i + 1]); BP.push(PX, PY); }
  ctx.beginPath(); smooth(ctx, BP); ctx.fillStyle = W || litG(ctx, 'wb', c0, bx - 2, by - 46, 34, C); ctx.fill();
  if (!flat) {
    ctx.save(); ctx.clip();
    // yên lưng sẫm + bụng nhạt
    ctx.fillStyle = C(rgba(back, 0.75)); ctx.beginPath(); P(36, -60); ctx.moveTo(PX, PY); for (let i = 2; i < 16; i += 2) ctx.lineTo(BP[i], BP[i + 1]); P(-38, -44); ctx.lineTo(PX, PY); P(-20, -48); ctx.quadraticCurveTo(PX, PY - 2, PX + 10, PY - 2); P(14, -52); ctx.quadraticCurveTo(PX - 8, PY, PX, PY); P(30, -48); ctx.lineTo(PX, PY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C(rgba(pale, 0.55)); ctx.beginPath(); P(-30, -30); ctx.moveTo(PX, PY); P(-18, -41); ctx.quadraticCurveTo(PX, PY, PX + 4, PY + 1); P(6, -41); ctx.lineTo(PX, PY); P(20, -38); ctx.quadraticCurveTo(PX, PY, PX + 6, PY - 6); P(36, -38); ctx.lineTo(PX, PY); P(36, -24); ctx.lineTo(PX, PY); ctx.closePath(); ctx.fill();
    // thớ lông: nét ngắn chéo xuống sau, sẫm và sáng xen kẽ
    if (HI) { ctx.lineWidth = 0.9; for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C(rgba(shadeH(c0, 0.3), 0.35)) : C(rgba(shadeH(c0, -0.55), 0.45)); ctx.beginPath(); for (let i = 0; i < WFUR.length; i += 3) { if (pass ? WFUR[i + 2] !== 2 : WFUR[i + 2] === 2) continue; P(WFUR[i], WFUR[i + 1]); ctx.moveTo(PX, PY); P(WFUR[i] - 4, WFUR[i + 1] + 3); ctx.lineTo(PX, PY); } ctx.stroke(); } }
    // khối vai & đùi (cơ) – bóng mềm
    ctx.fillStyle = C(rgba(shadeH(c0, -0.5), 0.28)); ctx.beginPath(); P(-30, -40); ctx.moveTo(PX, PY); P(-22, -52); ctx.quadraticCurveTo(PX - 10, PY, PX, PY); P(-14, -44); ctx.quadraticCurveTo(PX, PY + 6, PX - 8, PY + 8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); P(12, -38); ctx.moveTo(PX, PY); P(18, -54); ctx.quadraticCurveTo(PX - 8, PY + 4, PX, PY); P(24, -40); ctx.quadraticCurveTo(PX, PY, PX - 4, PY + 6); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = BED; ctx.lineWidth = 0.8; ctx.beginPath(); smooth(ctx, BP); ctx.stroke();
    // gai lông bờm gáy + ngực (răng cưa mềm ra ngoài thân)
    ctx.strokeStyle = C(rgba(back, 0.9)); ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i < 9; i++) { const u = i / 8; P(32 - u * 30, -61 + Math.abs(u - 0.35) * 5); ctx.moveTo(PX, PY); P(32 - u * 30 - 3.4, -64.4 + Math.abs(u - 0.35) * 5 - (i % 2) * 1.2); ctx.lineTo(PX, PY); } ctx.stroke();
    ctx.strokeStyle = C(rgba(pale, 0.85)); ctx.lineWidth = 1.1; ctx.beginPath(); for (let i = 0; i < 5; i++) { P(31 - i * 3.6, -34 + i * 1.6); ctx.moveTo(PX, PY); P(29.4 - i * 3.6, -28.6 + i * 1.6); ctx.lineTo(PX, PY); } ctx.stroke();
    rimLine(ctx, BP.slice(0, 16), 0.9, 1.3);
  }
  // chân phía gần
  ctx.beginPath(); wolfLegP(ctx, hx, hy, pH1[0], pH1[1], false, -pH1[1]); wolfLegP(ctx, sx, sy, pF1[0], pF1[1], true, 0); ctx.fillStyle = W || litG(ctx, 'wl', shadeH(legC, -0.08), bx, by - 22, 26, C, 0.55, 0.18); ctx.fill();
  if (!flat) {
    ctx.fillStyle = C('#1a1614'); ctx.beginPath(); for (const p of [pF1, pH1]) { for (const o of LA27_paint) { ctx.moveTo(p[0] + o, p[1] - 1); ctx.lineTo(p[0] + o + 2.2, p[1] + 0.2); ctx.lineTo(p[0] + o, p[1] + 0.2); } } ctx.fill(); }
  // đầu: cúi thấp; lấy đà thì ngóc lên nhe nanh (nhăn mũi), cắn thì vươn tới
  P(31, -56); const jaw = hurt ? 0.06 : 0.04 + 0.46 * wd + 0.1 * hk * (1 - hk) * 4 + (run ? 0.12 : 0), ha = 0.22 - 0.3 * wd + 0.14 * hk + 0.3 * rec + br * 0.02, snarl = Math.min(1, wd * 1.6 + hk * 0.8);
  ctx.save(); ctx.translate(PX + 3, PY + 2); ctx.rotate(ha + tilt);
  // tai xa
  ctx.fillStyle = W || C(shadeH(c0, -0.45)); ctx.beginPath(); ctx.moveTo(-8, -10); ctx.quadraticCurveTo(-8.4, -17, -5 - snarl * 6, -22 + snarl * 6); ctx.quadraticCurveTo(-1.4, -16, 0, -11.6); ctx.closePath(); ctx.fill();
  // hàm dưới (xoay quanh khớp hàm)
  ctx.save(); ctx.translate(-1, 3); ctx.rotate(jaw);
  ctx.fillStyle = flat ? '#fff' : C('#3a1416'); ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(24, -3.6); ctx.lineTo(22, -0.4); ctx.lineTo(2, 0.4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(23, -2.6); ctx.quadraticCurveTo(25, -0.6, 22, 1.8); ctx.quadraticCurveTo(10, 4.6, -2, 5.6); ctx.quadraticCurveTo(-8, 4, -8, 0); ctx.closePath(); ctx.fillStyle = W || C(mix(pale, c0, 0.4)); ctx.fill();
  if (!flat) { ctx.strokeStyle = C('#1c1012'); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-4, -1.6); ctx.lineTo(22, -2.4); ctx.stroke();
    if (jaw > 0.12) { ctx.fillStyle = '#e6dfcc'; ctx.beginPath(); ctx.moveTo(19, -2.6); ctx.lineTo(20, -7.4); ctx.lineTo(21.4, -2.6); for (let i = 0; i < 4; i++) { const x = 8 + i * 2.6; ctx.moveTo(x, -2.4); ctx.lineTo(x + 0.8, -4); ctx.lineTo(x + 1.6, -2.4); } ctx.fill(); } }
  ctx.restore();
  // sọ + mõm
  ctx.beginPath(); ctx.moveTo(-15, 2); ctx.bezierCurveTo(-16.5, -8, -10, -13.4, -2, -13.6); ctx.quadraticCurveTo(6, -13.6, 11, -9.6); ctx.quadraticCurveTo(20, -7.4, 28, -5.8); ctx.quadraticCurveTo(31.6, -5, 31.2, -1.6); ctx.quadraticCurveTo(30.4, 0.6, 26, 1); ctx.quadraticCurveTo(16, 1.6, 8, 3);
  ctx.quadraticCurveTo(2, 7, -4, 8.5); ctx.lineTo(-7, 12); ctx.lineTo(-9, 8.4); ctx.lineTo(-12.6, 10.4); ctx.lineTo(-13.6, 6.4); ctx.closePath(); ctx.fillStyle = W || litG(ctx, 'wh', c0, 6, -4, 18, C); ctx.fill();
  ctx.quadraticCurveTo(2, 6, -3, 8); ctx.lineTo(-7, 12); ctx.lineTo(-9, 7); ctx.lineTo(-14, 10); ctx.lineTo(-15, 5); ctx.closePath(); ctx.fillStyle = W || litG(ctx, 'wh', c0, 6, -4, 18, C); ctx.fill();
  if (!flat) { ctx.save(); ctx.clip();
    ctx.fillStyle = C(rgba(pale, 0.7)); ctx.beginPath(); ctx.moveTo(30, 1); ctx.quadraticCurveTo(14, -1, 4, 2); ctx.quadraticCurveTo(-4, 4, -10, 10); ctx.lineTo(-2, 14); ctx.lineTo(32, 6); ctx.closePath(); ctx.fill(); // má, môi dưới nhạt
    ctx.fillStyle = C(rgba(back, 0.6)); ctx.beginPath(); ctx.moveTo(-16, -6); ctx.quadraticCurveTo(-4, -16, 12, -10); ctx.lineTo(14, -6.6); ctx.quadraticCurveTo(4, -8.6, 0, -6.4); ctx.quadraticCurveTo(-8, -4, -16, -2); ctx.closePath(); ctx.fill(); // trán sẫm
    if (snarl > 0.05) { ctx.strokeStyle = C(rgba(shadeH(c0, -0.6), 0.7 * snarl)); ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(15 + i * 2.6, -7.4 + i * 0.3); ctx.quadraticCurveTo(16.4 + i * 2.6, -5.6, 15.6 + i * 2.6, -4); } ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = BED; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = C('#141010'); ctx.beginPath(); ctx.ellipse(29.4, -3.4, 2.4, 1.9, 0.2, 0, 7); ctx.fill(); // mũi da
    if (HI) { ctx.fillStyle = 'rgba(255,250,240,0.35)'; ctx.beginPath(); ctx.ellipse(29.6, -4.4, 1, 0.5, 0.2, 0, 7); ctx.fill(); }
    ctx.strokeStyle = C('#1c1012'); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(29.6, 0.6); ctx.quadraticCurveTo(20, 1.2 + snarl * 1.2, 9, 2.6); ctx.stroke(); // khoé môi
    if (!hurt) { ctx.fillStyle = '#e6dfcc'; ctx.beginPath(); ctx.moveTo(22.6, 0.8); ctx.lineTo(23.4, 4.2 + snarl * 1.6); ctx.lineTo(24.4, 0.8); if (snarl > 0.3) { ctx.moveTo(17, 1.2); ctx.lineTo(17.6, 3); ctx.lineTo(18.4, 1.2); } ctx.fill(); }
    beastEye(ctx, 8.4, -7.6, 1.5, '#d89a2a', hurt, 0.25);
    ctx.strokeStyle = C(rgba(shadeH(c0, -0.7), 0.8)); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(5, -9.6); ctx.quadraticCurveTo(8.6, -10.6 + snarl, 12, -9); ctx.stroke(); // mày
    rimLine(ctx, [-12, -11, -4, -14, 6, -12.4, 12, -9], 1, 1.1); }
  // tai gần: dựng, cụp ra sau khi gầm gừ
  ctx.beginPath(); ctx.moveTo(-10.4, -9.6); ctx.quadraticCurveTo(-11.4, -17, -8.6 - snarl * 7, -23.4 + snarl * 8); ctx.quadraticCurveTo(-3.6, -17.4, -2, -12.4); ctx.closePath(); ctx.fillStyle = W || C(shadeH(c0, -0.18)); ctx.fill();
  if (!flat) { ctx.fillStyle = C(rgba(mix(pale, '#6a4a40', 0.3), 0.8)); ctx.beginPath(); ctx.moveTo(-8.6, -11); ctx.quadraticCurveTo(-9.2, -16.4, -8 - snarl * 6, -20.4 + snarl * 7); ctx.quadraticCurveTo(-5, -16, -3.6, -12.4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = BED; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-10.4, -9.6); ctx.quadraticCurveTo(-11.4, -17, -8.6 - snarl * 7, -23.4 + snarl * 8); ctx.quadraticCurveTo(-3.6, -17.4, -2, -12.4); ctx.stroke(); }
  ctx.restore();
}
// ---- chất nhầy đầm lầy: khối nhớt sệt nửa trong, ánh sáng xuyên qua (lõi sáng hơn mép), xương mắc kẹt, bọt khí, miệng mở khi vồ ----
const OOZE_L = [0, 0.09, -0.06, 0.1, -0.04, 0.08, -0.08, 0.06, 0];
function drawOoze(ctx, f, v, time, C, O, flat, hurt) {
  const col = f.col || '#5a6a3a', m = mix(mute(col), '#1a1a14', 0.35), [wd, hk] = beastAtk(f), rec = f.st === 'hit' ? Math.exp(-f.t * 8) : 0;
  const sq = Math.sin(time * 2.8 + v.seed) * 0.045 + wd * 0.2 - hk * 0.22 + rec * 0.15, w = 38 * (1 + sq), h = 46 * (1 - sq) + hk * 8, lean = hk * 14 - wd * 6 - rec * 8;
  // vũng nhớt + bóng tiếp đất
  ctx.fillStyle = flat ? '#fff' : C(rgba(shadeH(m, -0.55), 0.7)); ctx.beginPath(); ctx.ellipse(lean * 0.3 + 2, -0.5, w * 1.25, 4, 0, 0, 7); ctx.fill();
  const path = () => { ctx.beginPath(); ctx.moveTo(-w - 3, 0); for (let i = 0; i <= 8; i++) { const a = Math.PI + i / 8 * Math.PI, r = 1 + OOZE_L[i] * Math.sin(time * 2.2 + i * 1.9 + v.seed) * 1.4, y = Math.sin(a) * h * r * (i === 6 ? 1.06 : 1), x = Math.cos(a) * w * r + lean * (-y / h);
      if (i === 0) ctx.lineTo(x, y); else { const a0 = Math.PI + (i - 0.5) / 8 * Math.PI; ctx.quadraticCurveTo(Math.cos(a0) * w * 1.07 + lean * (-Math.sin(a0)), Math.sin(a0) * h * 1.07, x, y); } }
    ctx.lineTo(w + 3, 0); ctx.quadraticCurveTo(w * 0.5, 2.4, 0, 1); ctx.quadraticCurveTo(-w * 0.5, 2.4, -w - 3, 0); ctx.closePath(); };
  path();
  if (flat) { ctx.fillStyle = '#fff'; ctx.fill(); return; }
  { const lx = BLX * w * 0.35, ly = Math.min(0, BLY) * h * 0.3; const g = ctx.createRadialGradient(lean * 0.4 + lx, -h * 0.5 + ly, 2, lean * 0.3, -h * 0.42, Math.max(w, h) * 1.1);
    g.addColorStop(0, C(rgba(mix(shadeH(m, 0.32), BL.key, 0.2 * BL.k), 0.92))); g.addColorStop(0.45, C(rgba(m, 0.9))); g.addColorStop(1, C(rgba(mix(shadeH(m, -0.62), BL.amb, 0.3), 0.96))); ctx.fillStyle = g; ctx.fill(); }
  ctx.save(); ctx.clip();
  // vật mắc kẹt: sọ người + xương sườn, mờ trong lớp nhớt
  const sx = -w * 0.28 + lean * 0.4, sy = -h * 0.34 + Math.sin(time * 1.1 + v.seed) * 2;
  ctx.fillStyle = C('rgba(214,204,182,0.26)'); ctx.beginPath(); ctx.ellipse(sx, sy, 6.4, 5.6, -0.3, 0, 7); ctx.fill(); ctx.fillRect(sx - 2.6, sy + 3.4, 6, 3.2);
  ctx.fillStyle = 'rgba(12,10,8,0.34)'; ctx.beginPath(); ctx.ellipse(sx - 2.2, sy - 0.4, 1.7, 1.4, 0, 0, 7); ctx.ellipse(sx + 2.4, sy - 0.2, 1.7, 1.4, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = C('rgba(214,204,182,0.22)'); ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(sx + 10 + i * 4, sy + 6); ctx.quadraticCurveTo(sx + 14 + i * 4, sy + 13, sx + 10 + i * 4, sy + 20); } ctx.moveTo(sx + 9, sy + 5); ctx.lineTo(sx + 26, sy + 4); ctx.stroke();
  // dải đặc sệt sẫm bên dưới + tầng sáng phía trên (khối lượng)
  ctx.fillStyle = C(rgba(shadeH(m, -0.6), 0.4)); ctx.beginPath(); ctx.ellipse(lean * 0.2, -2, w * 1.1, h * 0.28, 0, 0, 7); ctx.fill();
  // bọt khí nổi lên
  ctx.strokeStyle = C(rgba(shadeH(m, 0.45), 0.45)); ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 0; i < 4; i++) { const u = (time * 0.35 + i * 0.29 + v.seed) % 1, bx = Math.sin(i * 3.1 + time * 0.7) * w * 0.45 + lean * 0.3, by = -4 - u * h * 0.85, r = 0.9 + i * 0.5; ctx.moveTo(bx + r, by); ctx.arc(bx, by, r, 0, 7); } ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = BED; ctx.lineWidth = 0.8; path(); ctx.stroke();
  // bóng ướt: vệt phản chiếu đèn chính (phía sáng) + vài đốm
  ctx.globalCompositeOperation = 'lighter'; const sxh = BLX >= 0 ? 1 : -1;
  ctx.strokeStyle = rgba(mix(BL.key, '#ffffff', 0.5), 0.18 + 0.2 * BL.k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(lean * 0.4, -h * 0.44, w * 0.74, h * 0.46, 0, sxh > 0 ? Math.PI * 1.6 : Math.PI * 1.12, sxh > 0 ? Math.PI * 1.86 : Math.PI * 1.38); ctx.stroke();
  ctx.fillStyle = rgba(mix(BL.key, '#ffffff', 0.6), 0.22 + 0.25 * BL.k); ctx.beginPath(); ctx.ellipse(sxh * w * 0.36 + lean * 0.6, -h * 0.74, 2.4, 1.2, sxh * 0.6, 0, 7); ctx.ellipse(sxh * w * 0.5 + lean * 0.4, -h * 0.58, 1, 0.6, 0, 0, 7); ctx.fill();
  rimLine(ctx, [-w * 0.95, -h * 0.25, -w * 0.7, -h * 0.75, -w * 0.2 + lean * 0.5, -h * 1.0], 0.8, 1.3); ctx.globalCompositeOperation = 'source-over';
  // miệng: khe khép khi nghỉ, há thành hốc tối với răng xương khi vồ
  const mo = 1 + wd * 9 + (hk > 0.5 ? (1 - hk) * 6 : 0), mx = w * 0.52 + lean * 0.55, my = -h * 0.36;
  ctx.fillStyle = C('#140a08'); ctx.beginPath(); ctx.moveTo(mx - w * 0.3, my); ctx.quadraticCurveTo(mx, my - mo * 1.2, mx + w * 0.3, my - 1); ctx.quadraticCurveTo(mx, my + mo, mx - w * 0.3, my); ctx.fill();
  if (mo > 3) { ctx.fillStyle = 'rgba(220,210,186,0.85)'; ctx.beginPath(); for (let i = 0; i < 5; i++) { const x = mx - w * 0.22 + i * w * 0.11, t = Math.sin(i * 2.3) * 0.8; ctx.moveTo(x, my - mo * 0.7 + t); ctx.lineTo(x + 1, my - mo * 0.2 + t + 1.6); ctx.lineTo(x + 2, my - mo * 0.7 + t); ctx.moveTo(x + 1, my + mo * 0.6); ctx.lineTo(x + 2, my + mo * 0.1 - 1); ctx.lineTo(x + 3, my + mo * 0.6); } ctx.fill(); }
  // hai đốm mắt chìm, ánh vàng đục
  const ec = mix(shadeH(m, 0.4), '#d8c86a', 0.6), ey = -h * 0.64, el = lean * 0.6; glint(ctx, w * 0.38 + el, ey, 1.3, ec, hurt); glint(ctx, w * 0.6 + el, ey + 4.6, 1, ec, hurt);
  // sợi nhớt nhỏ giọt từ mép
  ctx.fillStyle = C(rgba(m, 0.85)); for (let i = 0; i < 3; i++) { const u = (time * 0.6 + i * 0.41 + v.seed * 0.3) % 1, x = (i - 1) * w * 0.66 + lean * 0.2, y = -h * 0.16 * (1 - Math.abs(i - 1) * 0.4) + u * 6; ctx.beginPath(); ctx.moveTo(x - 1.6, y - 4); ctx.quadraticCurveTo(x - 2, y + 2 + u * 4, x, y + 3 + u * 5); ctx.quadraticCurveTo(x + 2, y + 2 + u * 4, x + 1.6, y - 4); ctx.fill(); }
}
// ---- dơi khổng lồ: màng cánh da mỏng nửa trong có gân, xương ngón dài, thân lông, mặt mũi lá, tai lớn có nếp ----
const BATF = [1, 0.62, 0.3];
function drawBatB(ctx, f, v, time, C, O, flat, hurt) {
  const c0 = mix(mute(f.col || '#4a3a40'), '#2a2024', 0.25), body = shadeH(c0, -0.05), [wd, hk] = beastAtk(f), rec = f.st === 'hit' ? Math.exp(-f.t * 8) : 0, W = flat ? '#ffffff' : null;
  const flap = Math.sin(time * (hk ? 24 : 11) + v.seed), fl = flap * (1 - wd * 0.6) + wd * 0.9, by = -34 + flap * 2.4 + wd * -4 + hk * 6, lean = hk * 0.5 - wd * 0.25 - rec * 0.4;
  ctx.save(); ctx.translate(hk * 12, by); ctx.rotate(lean);
  for (const s of LA11_paint) { // cánh xa trước (tối hơn, nhỏ hơn do phối cảnh)
    const k = s < 0 ? 0.8 : 1, ex = s * 18 * k, ey = -14 - fl * 12, wx = s * 33 * k, wy = -10 - fl * 20;
    const tips = [s * 60 * k, -4 - fl * 28, s * 54 * k, 16 - fl * 13, s * 34 * k, 24 - fl * 5];
    ctx.beginPath(); ctx.moveTo(s * 4, -6); ctx.lineTo(ex, ey); ctx.lineTo(wx, wy); ctx.lineTo(tips[0], tips[1]);
    for (let i = 0; i < 3; i++) { const nx = i < 2 ? tips[i * 2 + 2] : s * 5, ny = i < 2 ? tips[i * 2 + 3] : 12, mx2 = (tips[i * 2] + nx) / 2, my2 = (tips[i * 2 + 1] + ny) / 2; ctx.quadraticCurveTo(mx2 - s * 6 * BATF[i], my2 - 6, nx, ny); }
    ctx.closePath();
    if (W) { ctx.fillStyle = W; ctx.fill(); continue; }
    { const g = ctx.createLinearGradient(s * 4, -8, tips[2], tips[3]); const mc = s < 0 ? mix(shadeH(c0, -0.5), BL.amb, 0.3) : shadeH(c0, -0.25); g.addColorStop(0, C(rgba(mc, 0.97))); g.addColorStop(0.6, C(rgba(mix(mc, '#6a3a34', 0.25), 0.86))); g.addColorStop(1, C(rgba(mix(mc, BL.key, 0.15 * BL.k), 0.72))); ctx.fillStyle = g; ctx.fill(); }
    ctx.strokeStyle = BED; ctx.lineWidth = 0.7; ctx.stroke();
    if (HI && s > 0) { ctx.strokeStyle = C(rgba(shadeH(c0, -0.6), 0.45)); ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i < 3; i++) { const tx = tips[i * 2], ty = tips[i * 2 + 1]; ctx.moveTo(wx + (tx - wx) * 0.3, wy + (ty - wy) * 0.3); ctx.quadraticCurveTo(wx + (tx - wx) * 0.5 + 3, wy + (ty - wy) * 0.6 + 4, (tx + (i < 2 ? tips[i * 2 + 2] : s * 5)) / 2, (ty + (i < 2 ? tips[i * 2 + 3] : 12)) / 2 - 2); } ctx.stroke(); }
    // xương cánh: cánh tay, ngón dài thon dần
    ctx.strokeStyle = C(s < 0 ? shadeH(c0, -0.3) : mix(c0, '#8a7470', 0.35)); ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(s * 4, -6); ctx.lineTo(ex, ey); ctx.lineTo(wx, wy); ctx.stroke(); ctx.lineWidth = 0.95; ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(wx, wy); ctx.lineTo(tips[i * 2], tips[i * 2 + 1]); } ctx.stroke();
    ctx.fillStyle = C('#d8cfc0'); ctx.beginPath(); ctx.moveTo(wx, wy - 0.6); ctx.lineTo(wx + s * 1.6, wy - 5); ctx.lineTo(wx + s * 2.2, wy); ctx.fill(); // vuốt ngón cái
  }
  // chân sau quặp
  ctx.strokeStyle = W || C(shadeH(c0, -0.2)); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-3, 10); ctx.lineTo(-5, 20); ctx.moveTo(3, 10); ctx.lineTo(4, 20); ctx.stroke();
  if (!flat) { ctx.strokeStyle = '#d8cfc0'; ctx.lineWidth = 0.8; ctx.beginPath(); for (const x of LA28_paint) { ctx.moveTo(x - 1.4, 20); ctx.quadraticCurveTo(x, 23, x + 2, 21); ctx.moveTo(x, 20); ctx.quadraticCurveTo(x + 1.4, 23.4, x + 3.2, 21.6); } ctx.stroke(); }
  // thân lông: viền tua lông mềm
  ctx.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2, r = i % 2 ? 1 : 1.09; ctx.lineTo(Math.cos(a) * 10.4 * r, 1 + Math.sin(a) * 13 * r); } ctx.closePath(); ctx.fillStyle = W || litG(ctx, 'bb', body, 0, 0, 13, C, 0.5, 0.25); ctx.fill();
  if (!flat && HI) { ctx.strokeStyle = C(rgba(shadeH(c0, 0.25), 0.35)); ctx.lineWidth = 0.7; ctx.beginPath(); for (let i = 0; i < 9; i++) { const x = -6 + (i % 3) * 5, y = -6 + ((i / 3) | 0) * 7; ctx.moveTo(x, y); ctx.lineTo(x - 1, y + 3); } ctx.stroke(); }
  // đầu: tai lớn có nếp, mũi lá, há mồm khi lao cắn
  const hy = -15, jaw = 1.2 + wd * 4 + hk * 2;
  ctx.beginPath(); ctx.moveTo(-6.5, hy - 2); ctx.quadraticCurveTo(-14, hy - 12, -12, hy - 23); ctx.quadraticCurveTo(-6, hy - 16, -2, hy - 8); ctx.moveTo(6.5, hy - 2); ctx.quadraticCurveTo(13.6, hy - 12, 11.6, hy - 23); ctx.quadraticCurveTo(6, hy - 16, 2, hy - 8); ctx.fillStyle = W || C(shadeH(c0, -0.12)); ctx.fill();
  if (!flat) { ctx.fillStyle = C(rgba('#6a3a3a', 0.8)); ctx.beginPath(); ctx.moveTo(-6, hy - 5); ctx.quadraticCurveTo(-11.4, hy - 12, -11, hy - 19); ctx.quadraticCurveTo(-6.4, hy - 13, -3.4, hy - 8); ctx.moveTo(6, hy - 5); ctx.quadraticCurveTo(11, hy - 12, 10.6, hy - 19); ctx.quadraticCurveTo(6.2, hy - 13, 3.4, hy - 8); ctx.fill();
    ctx.strokeStyle = C(rgba(shadeH(c0, -0.6), 0.6)); ctx.lineWidth = 0.6; ctx.beginPath(); for (const s of LA11_paint) for (let i = 0; i < 3; i++) { ctx.moveTo(s * (5 + i * 1.2), hy - 8 - i * 3); ctx.lineTo(s * (8 + i * 0.8), hy - 9 - i * 3); } ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(0, hy, 8, 7.6, 0, 0, 7); ctx.fillStyle = W || litG(ctx, 'bh', c0, 0, hy, 8, C, 0.5, 0.25); ctx.fill();
  if (!flat) {
    ctx.fillStyle = C('#140a0c'); ctx.beginPath(); ctx.ellipse(0, hy + 5, 4.2, jaw, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e6dfcc'; ctx.beginPath(); ctx.moveTo(-3.2, hy + 4); ctx.lineTo(-2.4, hy + 7.4 + wd * 2); ctx.lineTo(-1.6, hy + 4); ctx.moveTo(1.6, hy + 4); ctx.lineTo(2.4, hy + 7.4 + wd * 2); ctx.lineTo(3.2, hy + 4); ctx.fill();
    ctx.fillStyle = C(shadeH(c0, -0.4)); ctx.beginPath(); ctx.moveTo(-2.6, hy + 3); ctx.quadraticCurveTo(0, hy - 5, 2.6, hy + 3); ctx.quadraticCurveTo(0, hy + 1.6, -2.6, hy + 3); ctx.fill(); // mũi lá
    ctx.strokeStyle = C(rgba(shadeH(c0, -0.7), 0.7)); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-6, hy - 4); ctx.lineTo(-1.6, hy - 2.2); ctx.moveTo(6, hy - 4); ctx.lineTo(1.6, hy - 2.2); ctx.stroke();
    beastEye(ctx, -3.6, hy - 1.4, 1.1, '#c84a2a', hurt, 0.3); beastEye(ctx, 3.6, hy - 1.4, 1.1, '#c84a2a', hurt, -0.3);
    rimLine(ctx, [-8, hy - 2, -6, hy - 6, -2, hy - 8], 0.9, 1); }
  ctx.restore();
}
// ---- người đá: khối đá thô nhiều cạnh, mặt hứng sáng theo hướng đèn, vân tầng, khe nứt rực, rêu ----
function slab4(ctx, P, i, n, fill, O) { ctx.beginPath(); ctx.moveTo(P[i], P[i + 1]); for (let k = 2; k < n * 2; k += 2) ctx.lineTo(P[i + k], P[i + k + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (O) ctx.stroke(); }
const GP = new Float32Array(40);
let STC = null; // C hiện hành cho tảng đá (màu khi trúng đòn)
function stone(ctx, cx, cy, rx, ry, rot, col, O, flat, seed) {
  const n = 9, ca = Math.cos(rot), sa = Math.sin(rot);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.3, r = 0.84 + 0.16 * Math.sin(seed * 3.7 + i * 2.3) + 0.05 * Math.sin(seed * 9.1 + i * 5.7), x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r; GP[i * 2] = cx + x * ca - y * sa; GP[i * 2 + 1] = cy + x * sa + y * ca; }
  if (flat) { ctx.fillStyle = col; slab4(ctx, GP, 0, n, col, null); return; }
  const C = STC || ((c) => c), r = Math.max(rx, ry), g = ctx.createLinearGradient(cx - BLX * r, cy - BLY * r, cx + BLX * r * 0.8, cy + BLY * r * 0.8);
  g.addColorStop(0, C(mix(shadeH(col, -0.5), BL.amb, Math.min(0.5, BL.ambK * 0.6)))); g.addColorStop(0.55, C(col)); g.addColorStop(1, C(mix(shadeH(col, 0.14), BL.key, 0.3 * BL.k)));
  slab4(ctx, GP, 0, n, g, null); ctx.strokeStyle = BED; ctx.lineWidth = 0.9; ctx.stroke();
  // mặt vát hứng sáng: tam giác giữa tâm và cạnh phía đèn
  if (HI) { let bi = 0, bd = -9; for (let i = 0; i < n; i++) { const d = (GP[i * 2] - cx) * BLX + (GP[i * 2 + 1] - cy) * BLY; if (d > bd) { bd = d; bi = i; } } const j = (bi + 1) % n, k = (bi + n - 1) % n;
    ctx.fillStyle = C(rgba(mix('#ffffff', BL.key, 0.6), 0.07 + 0.1 * BL.k)); ctx.beginPath(); ctx.moveTo(GP[k * 2], GP[k * 2 + 1]); ctx.lineTo(GP[bi * 2], GP[bi * 2 + 1]); ctx.lineTo(GP[j * 2], GP[j * 2 + 1]); ctx.lineTo(cx + (GP[bi * 2] - cx) * 0.3, cy + (GP[bi * 2 + 1] - cy) * 0.3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,8,8,0.3)'; ctx.lineWidth = 0.7; ctx.beginPath(); const s2 = (seed * 7.3) % 1; ctx.moveTo(GP[2] * 0.7 + cx * 0.3, GP[3] * 0.7 + cy * 0.3); ctx.lineTo(cx + (s2 - 0.5) * rx * 0.6, cy + ry * 0.1); ctx.lineTo(GP[10] * 0.6 + cx * 0.4, GP[11] * 0.6 + cy * 0.4); ctx.stroke(); }
}
function drawGolem(ctx, f, v, time, C, O, flat, hurt) {
  const c0 = mute(f.col || '#7a7064'), A = hx2(c0), warm = A[0] >= A[2], glow = warm ? '#e8762a' : '#58c0e8', rock = c0, rockD = mix(shadeH(c0, -0.3), BL.amb, 0.2), [wd, hk] = beastAtk(f), rec = f.st === 'hit' ? Math.exp(-f.t * 7) : 0;
  STC = flat ? null : C; const rk = flat ? '#ffffff' : rock, rkD = flat ? '#ffffff' : rockD;
  const walk = Math.abs(f.vx || 0) > 20 ? Math.sin(time * 5 + v.seed) : 0, br = Math.sin(time * 1.5 + v.seed), bob = Math.abs(walk) * 3 + wd * 6 - hk * 5 + br * 0.8, lean = 0.14 * hk - 0.1 * wd - 0.08 * rec;
  const pu = 0.5 + 0.25 * Math.sin(time * 2.4 + v.seed) + wd * 0.35, gA = rgba(glow, Math.min(0.9, Math.round(pu * 10) / 10));
  const joint = (x, y, r) => { if (flat) return; ctx.fillStyle = 'rgba(8,6,6,0.6)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(glow, 0.16 * pu); ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; };
  const arm = (sx, sy, fx, fy, col, sd) => { ik2(sx, sy, fx, fy, 40, 38, sd); const ex = IKX, ey = IKY; joint(ex, ey, 6);
    stone(ctx, (sx + ex) / 2, (sy + ey) / 2, 13, 21, Math.atan2(ey - sy, ex - sx) - Math.PI / 2, col, O, flat, sd + 4); stone(ctx, (ex + fx) / 2, (ey + fy) / 2, 12, 20, Math.atan2(fy - ey, fx - ex) - Math.PI / 2, col, O, flat, sd + 6);
    stone(ctx, fx, fy, 17, 15, Math.atan2(fy - ey, fx - ex) - Math.PI / 2, col, O, flat, sd + 9);
    if (!flat) { ctx.strokeStyle = 'rgba(8,4,6,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = -1; i <= 1; i++) { ctx.moveTo(fx + 4 + i * 4, fy - 6); ctx.lineTo(fx + 6 + i * 4, fy + 1); } ctx.stroke(); } };
  // chân ngắn mập, bàn chân phẳng
  stone(ctx, -12 + walk * 4, -28, 11, 15, 0.12, rkD, O, flat, 1); stone(ctx, -14 + walk * 6, -8 - Math.max(0, walk) * 5, 15, 9, 0, rkD, O, flat, 11);
  ctx.save(); ctx.translate(0, -44 + bob); ctx.rotate(lean); ctx.translate(0, 44);
  const up = wd, sl = hk, fxB = -20 + 14 * up + 44 * sl + walk * 6, fyB = -22 - 150 * up + 10 * sl, fxF = 40 + 2 * up + 26 * sl - walk * 6, fyF = -24 - 152 * up + 12 * sl;
  stone(ctx, -22, -112, 15, 13, 0.3, rkD, O, flat, 3); arm(-22, -108, fxB, fyB, rkD, -1);
  ctx.restore(); stone(ctx, 12 - walk * 4, -28, 12, 15, -0.08, rk, O, flat, 2); stone(ctx, 14 - walk * 6, -8 - Math.max(0, -walk) * 5, 16, 9, 0, rk, O, flat, 12);
  ctx.save(); ctx.translate(0, -44 + bob); ctx.rotate(lean); ctx.translate(0, 44);
  stone(ctx, 0, -46, 20, 11, 0, rkD, O, flat, 13);
  // thân gù: khối ngực lớn, đường dẫn mượt có răng cưa nhẹ
  const T = GT; ctx.beginPath(); smooth(ctx, T);
  if (flat) { ctx.fillStyle = '#fff'; ctx.fill(); }
  else { ctx.fillStyle = litG(ctx, 'gt', rock, 0, -86, 40, C, 0.5, 0.32); ctx.fill(); ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(10,8,8,0.2)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 0; i < 4; i++) { const y = -108 + i * 15 + (i % 2) * 3; ctx.moveTo(-36, y + 5); ctx.lineTo(-14, y + (i % 2) * 3); ctx.lineTo(4, y + 2); ctx.lineTo(30, y - 1); } ctx.stroke(); // vân tầng
    ctx.fillStyle = 'rgba(10,8,8,0.28)'; ctx.beginPath(); ctx.ellipse(-26, -70, 16, 30, 0.2, 0, 7); ctx.fill();
    ctx.restore(); ctx.strokeStyle = BED; ctx.lineWidth = 1; ctx.beginPath(); smooth(ctx, T); ctx.stroke();
    ctx.strokeStyle = 'rgba(8,4,6,0.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(6, -110); ctx.lineTo(-2, -88); ctx.lineTo(4, -76); ctx.lineTo(-4, -60); ctx.moveTo(-2, -88); ctx.lineTo(-16, -80); ctx.moveTo(4, -76); ctx.lineTo(18, -72); ctx.lineTo(24, -60); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = gA; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = rgba(glow, 0.16 * pu); ctx.beginPath(); ctx.arc(2, -84, 10, 0, 7); ctx.fill(); ctx.fillStyle = rgba(glow, 0.55 * pu); ctx.beginPath(); ctx.moveTo(2, -90); ctx.lineTo(5, -84); ctx.lineTo(2, -78); ctx.lineTo(-1, -84); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    rimLine(ctx, [-30, -104, -14, -120, 12, -118, 26, -100], 0.6, 1.1); }
  // đầu nhỏ cúi thấp dưới vai, mày đá che, khe mắt rực
  stone(ctx, 30, -100, 11, 10, 0.15, rk, O, flat, 6);
  if (!flat) { ctx.fillStyle = '#0c0808'; ctx.beginPath(); ctx.moveTo(28, -102); ctx.lineTo(41, -101); ctx.lineTo(40, -97.4); ctx.lineTo(29, -98.4); ctx.closePath(); ctx.fill(); glowEye(ctx, 36, -99.6, 2.6, 0.8, 0.06, glow, hurt);
    ctx.fillStyle = C(rockD); ctx.beginPath(); ctx.moveTo(24, -106); ctx.lineTo(42, -104); ctx.lineTo(41, -101.4); ctx.lineTo(25, -102.6); ctx.closePath(); ctx.fill(); }
  // vai gần to + rêu, tay gần
  stone(ctx, 14, -114, 17, 14, -0.25, rk, O, flat, 7);
  if (!flat && HI) { ctx.strokeStyle = C(rgba('#3a4426', 0.75)); ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 12; i++) { const x = 0 + i * 2.4, y = -125 + Math.abs(i - 5) * 1.1; ctx.moveTo(x, y + 2); ctx.lineTo(x + 0.6 - (i % 2), y - 1.4 - (i % 3) * 0.8); } ctx.stroke(); }
  arm(22, -104, fxF, fyF, rk, -1);
  ctx.restore(); STC = null;
}
const GT = [-20, -50, -2, -52, 16, -52, 26, -66, 27, -86, 26, -102, 12, -120, -2, -123, -14, -122, -30, -108, -36, -92, -34, -72];
// ---- hồn ma: áo choàng mục rữa lơ lửng, vạt dưới tan vào sương, trong mũ trùm là gương mặt hốc hác, bàn tay xương dài ----
function drawWraith(ctx, f, v, time, C, O, flat, hurt, white) {
  const col = f.col || '#9ab8c8', mc = mute(col), robeC = mix(mc, '#0c0e16', 0.7), [wd, hk] = beastAtk(f), cast = f.st === 'cast' || f.st === 'chan', rec = f.st === 'hit' ? Math.exp(-f.t * 8) : 0, W = flat ? '#ffffff' : null;
  const bob = Math.sin(time * 1.8 + v.seed) * 4, reach = Math.max(hk, cast ? 0.8 : 0), lean = 0.12 * hk - 0.08 * wd - 0.15 * rec;
  if (!white) { const sp = auraSprite(mix(mc, '#202838', 0.3)); if (sp) { const a = ctx.globalAlpha; ctx.globalAlpha = a * (0.45 + Math.sin(time * 2.4 + v.seed) * 0.1); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(sp, -44, -128 + bob, 88, 112); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; } }
  ctx.save(); ctx.translate(0, bob); ctx.rotate(lean);
  // tay xa
  { const fx2 = 10 + 12 * reach, fy2 = -60 - 10 * reach; ctx.fillStyle = W || C(rgba(shadeH(robeC, -0.4), 0.92)); ctx.beginPath(); ctx.moveTo(-6, -88); ctx.quadraticCurveTo(fx2 * 0.4, -80, fx2, fy2 - 4); ctx.lineTo(fx2 + 2, fy2 + 4); ctx.quadraticCurveTo(fx2 * 0.4 - 4, -66, -6, -70); ctx.closePath(); ctx.fill(); }
  // áo choàng: vạt dưới rách tua, mờ dần xuống dưới
  ctx.beginPath(); ctx.moveTo(-4, -98); ctx.quadraticCurveTo(-20, -72, -24, -44);
  for (let i = 0; i < 7; i++) { const x = -24 + i * 7.2, w2 = Math.sin(time * 4 + i * 1.3 + v.seed) * 3.4, y = -18 - (i % 2) * 10 + w2 - i * 1.2; ctx.lineTo(x - 1 - (6 - i) * 0.8, y); ctx.lineTo(x + 2.6, -34 - i * 1.2 + w2 * 0.5); }
  ctx.quadraticCurveTo(22, -60, 14, -86); ctx.quadraticCurveTo(12, -98, 6, -106); ctx.quadraticCurveTo(-8, -112, -16, -102); ctx.closePath();
  if (W) { ctx.fillStyle = W; ctx.fill(); }
  else { const g = ctx.createLinearGradient(0, -110, 0, -18); g.addColorStop(0, C(rgba(mix(robeC, BL.key, 0.08 * BL.k), 0.96))); g.addColorStop(0.55, C(rgba(robeC, 0.9))); g.addColorStop(1, C(rgba(mix(robeC, mc, 0.3), 0))); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4; ctx.beginPath(); for (const x0 of LA29_paint) { ctx.moveTo(x0 + 4, -92); ctx.quadraticCurveTo(x0 - 4, -64, x0 - 2, -26); } ctx.stroke();
    ctx.strokeStyle = C(rgba(mix(mc, '#ffffff', 0.2), 0.12)); ctx.lineWidth = 1; ctx.beginPath(); for (const x0 of LA30_paint) { ctx.moveTo(x0 + 4, -94); ctx.quadraticCurveTo(x0 - 3, -66, x0 - 1, -30); } ctx.stroke(); ctx.restore();
    rimLine(ctx, [-16, -102, -8, -111, 6, -106, 12, -96, 14, -84], 1, 1.4); }
  // mũ trùm sâu
  ctx.beginPath(); ctx.moveTo(-14, -84); ctx.quadraticCurveTo(-20, -110, -4, -116); ctx.quadraticCurveTo(-14, -120, -20, -122); ctx.quadraticCurveTo(10, -126, 16, -100); ctx.quadraticCurveTo(18, -88, 12, -78); ctx.closePath(); ctx.fillStyle = W || litG(ctx, 'wr', mix(robeC, mc, 0.18), 0, -100, 20, C, 0.5, 0.2); ctx.fill();
  ctx.fillStyle = W || C('#040408'); ctx.beginPath(); ctx.moveTo(15, -101); ctx.quadraticCurveTo(3, -106, 1, -93); ctx.quadraticCurveTo(2, -80, 12, -79); ctx.quadraticCurveTo(18, -90, 15, -101); ctx.fill();
  if (!flat) { // gương mặt hốc hác chìm trong bóng: gò má xương, hốc mắt sâu có đốm sáng
    const fg = ctx.createLinearGradient(14, -96, 4, -86); fg.addColorStop(0, C(rgba(mix(mc, '#d8d0c0', 0.6), 0.38))); fg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(14, -98); ctx.quadraticCurveTo(7, -99, 6, -92); ctx.quadraticCurveTo(6, -84, 12, -82); ctx.quadraticCurveTo(15, -90, 14, -98); ctx.fill();
    const ec = shadeH(mc, 0.3); glint(ctx, 9.8, -93.2, 0.75, ec, hurt); glint(ctx, 13.4, -93.5, 0.55, ec, hurt); }
  // tay áo + bàn tay xương dài
  const sx = 4, sy = -84, hx2_ = 18 + 16 * reach - 6 * wd, hy2_ = -64 - 14 * reach - 6 * wd;
  ctx.beginPath(); ctx.moveTo(sx - 4, sy - 4); ctx.quadraticCurveTo((sx + hx2_) / 2, (sy + hy2_) / 2 - 8, hx2_ - 2, hy2_ - 6); ctx.lineTo(hx2_ + 1, hy2_ + 2); ctx.lineTo(hx2_ - 3, hy2_ + 6); ctx.quadraticCurveTo((sx + hx2_) / 2, (sy + hy2_) / 2 + 8, sx + 2, sy + 10); ctx.closePath(); ctx.fillStyle = W || C(rgba(robeC, 0.95)); ctx.fill();
  if (!flat) { const spread = 0.25 + reach * 0.5 + wd * 0.4, ba = Math.atan2(hy2_ - sy, hx2_ - sx) + (reach ? -0.1 : 0.8); ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C('#c8c0ae') : 'rgba(16,10,14,0.7)'; ctx.lineWidth = pass ? 0.9 : 1.9; ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = ba + (i - 1.5) * spread * 0.45, l1 = 7, l2 = 6 + (i === 1 || i === 2 ? 2 : 0), k1x = hx2_ + Math.cos(a) * l1, k1y = hy2_ + Math.sin(a) * l1; ctx.moveTo(hx2_, hy2_); ctx.lineTo(k1x, k1y); ctx.lineTo(k1x + Math.cos(a + 0.6 - reach * 0.3) * l2, k1y + Math.sin(a + 0.6 - reach * 0.3) * l2); } ctx.stroke(); } }
  ctx.restore();
}
// ---------- mộc nhân phòng tập (đợt 30): cọc gỗ cắm trên đế chữ thập, thân bó rơm buộc dây, tay đòn gỗ ngang, đầu bao bố ----------
// Không đi, không ngã: trúng đòn thì rung lắc quanh chân đế (lò xo tắt dần theo lực và hướng đòn), tay đòn lắc lư trễ nhịp, nháy sáng nhẹ.
export function postStep(f, v, dt) {
  if ((f.hitN || 0) !== (v.poN || 0)) { const F = f.hitForce != null ? f.hitForce : 0.4, hy = f.hitY != null ? f.hitY : 0.6, dir = (f.hitDir || -f.face) * f.face;
    v.poN = f.hitN || 0; v.pwv = (v.pwv || 0) + dir * (1.4 + 3.2 * F) * (0.6 + hy * 0.6); v.pav = (v.pav || 0) - dir * (5 + 9 * F); v.poH = 1; }
  const w = v.pw || 0, a = v.pa || 0; v.pwv = (v.pwv || 0) + (-150 * w - 5.5 * (v.pwv || 0)) * dt; v.pw = Math.max(-0.42, Math.min(0.42, w + v.pwv * dt));
  v.pav = (v.pav || 0) + (-260 * a - 7 * (v.pav || 0)) * dt; v.pa = Math.max(-0.6, Math.min(0.6, a + v.pav * dt)); if (v.poH > 0) v.poH = Math.max(0, v.poH - dt * 5);
}
const PBY = [-121, -100, -78], PBW = [16.5, 18.5, 15.5], PSTR = ['#c4a462', '#a8884a', '#d4b876', '#8e7038'];
// thân bó rơm (đường viền dùng lại cho mảng tối bên phải)
function postTorso(ctx) { ctx.beginPath(); ctx.moveTo(-9, -132); ctx.quadraticCurveTo(-21, -130, -19, -112); ctx.quadraticCurveTo(-16, -92, -14, -72); ctx.quadraticCurveTo(-15, -64, -12, -60); ctx.lineTo(12, -60); ctx.quadraticCurveTo(15, -64, 14, -72); ctx.quadraticCurveTo(16, -92, 19, -112); ctx.quadraticCurveTo(21, -130, 9, -132); ctx.closePath(); }
export function drawPost(ctx, f, v, time, opt) {
  const fk = Math.max(opt && typeof opt.flash === 'number' ? opt.flash : 0, (v.poH || 0) * 0.4), white = opt && opt.flash === true, sil = opt && opt.sil, flat = white || sil;
  const C = (c) => (white ? '#ffffff' : sil ? sil : fk > 0.05 ? mix(c, '#fff0d0', Math.round(Math.min(0.6, fk) * 10) / 10) : c), O = white ? '#ffffff' : sil ? sil : OL;
  const pw = v.pw || 0, pa = v.pa || 0;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 1.7;
  // đế: hai thanh gỗ bắt chéo (thanh sau tối hơn) + khối nêm chân cọc
  ctx.fillStyle = C('#3e2c1e'); ctx.beginPath(); ctx.moveTo(-28, -3); ctx.lineTo(-24, -9); ctx.lineTo(26, -9); ctx.lineTo(30, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C('#5a4230'); ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(-38, -6); ctx.lineTo(38, -6); ctx.lineTo(42, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C('#4a3626'); ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(-7, -16); ctx.lineTo(7, -16); ctx.lineTo(9, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(0, -14); ctx.rotate(pw); ctx.translate(0, 14);
  // cọc gỗ tròn: mặt sáng trái, tối phải, vân dọc
  ctx.fillStyle = C('#6a4a30'); ctx.fillRect(-4.5, -134, 9, 122); if (!flat) { ctx.fillStyle = 'rgba(30,18,8,0.35)'; ctx.fillRect(1.5, -134, 3, 122); ctx.fillStyle = 'rgba(255,226,180,0.16)'; ctx.fillRect(-3.5, -134, 2, 122); } ctx.strokeRect(-4.5, -134, 9, 122);
  // tay đòn (cọc ngang xuyên vai, lắc trễ nhịp): tay sau vẽ trước thân
  const arm = (side) => { ctx.save(); ctx.translate(side * 6, -114); ctx.rotate(pa * side * 0.5 + side * 0.1 - 0.06); const L = 34;
    ctx.fillStyle = C(side < 0 ? '#4e3624' : '#6e4e32'); ctx.beginPath(); ctx.moveTo(0, -3.2); ctx.lineTo(side * L, -2.6); ctx.quadraticCurveTo(side * (L + 3), 0, side * L, 2.6); ctx.lineTo(0, 3.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    // đầu tay quấn rơm buộc dây
    ctx.fillStyle = C(side < 0 ? '#9a7c44' : '#c0a062'); ctx.beginPath(); ctx.ellipse(side * (L - 6), 0, 7.5, 5.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!flat) { ctx.strokeStyle = C('#5e4220'); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(side * (L - 9), -5); ctx.lineTo(side * (L - 9), 5); ctx.moveTo(side * (L - 3), -5); ctx.lineTo(side * (L - 3), 5); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 1.7; }
    ctx.restore(); };
  arm(-1);
  // thân rơm: nền + sợi rơm + mảng tối phải + vệt sáng trái
  ctx.fillStyle = C('#b8985a'); postTorso(ctx); ctx.fill();
  if (!flat) { ctx.save(); postTorso(ctx); ctx.clip(); ctx.lineWidth = 1.1; for (let i = 0; i < 11; i++) { const x = -17 + i * 3.4, b = Math.sin(i * 2.3) * 2.4; ctx.strokeStyle = C(PSTR[i & 3]); ctx.beginPath(); ctx.moveTo(x * 0.6, -133); ctx.quadraticCurveTo(x + b, -100, x * 0.75, -58); ctx.stroke(); }
    ctx.fillStyle = 'rgba(50,30,10,0.26)'; ctx.fillRect(6, -134, 16, 76); ctx.fillStyle = 'rgba(255,236,190,0.16)'; ctx.fillRect(-20, -134, 7, 76); ctx.restore(); }
  ctx.strokeStyle = O; ctx.lineWidth = 1.7; postTorso(ctx); ctx.stroke();
  // dây buộc ngang (hơi cong theo khối tròn)
  for (let i = 0; i < 3; i++) { const y = PBY[i], hw = PBW[i]; ctx.fillStyle = C('#5a3e22'); ctx.beginPath(); ctx.moveTo(-hw, y - 2); ctx.quadraticCurveTo(0, y + 1.5, hw, y - 2); ctx.lineTo(hw, y + 1.5); ctx.quadraticCurveTo(0, y + 5, -hw, y + 1.5); ctx.closePath(); ctx.fill(); }
  // bia vải đỏ đính trước ngực (điểm ngắm), mép sờn
  if (!flat) { ctx.fillStyle = C('#8a2a24'); ctx.beginPath(); ctx.moveTo(-7, -96); ctx.lineTo(9, -97); ctx.lineTo(8, -83); ctx.lineTo(-6, -82); ctx.closePath(); ctx.fill(); ctx.fillStyle = C('#d8c8a0'); ctx.beginPath(); ctx.arc(1, -89.5, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = C('#8a2a24'); ctx.beginPath(); ctx.arc(1, -89.5, 1.5, 0, Math.PI * 2); ctx.fill(); }
  // rơm tưa ở mép dưới, đung đưa theo cú lắc
  if (!flat) { ctx.strokeStyle = C('#9a7a40'); ctx.lineWidth = 1.1; ctx.beginPath(); for (let i = 0; i < 8; i++) { const x = -12 + i * 3.4; ctx.moveTo(x, -61); ctx.lineTo(x + Math.sin(i * 1.7) * 1.5 - pw * 14, -53 - (i & 1) * 2.5); } ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 1.7; }
  arm(1);
  // đầu: bó rơm tròn buộc cổ, khăn vải chàm quấn trán – hai đuôi khăn bay theo cú lắc
  ctx.save(); ctx.translate(0, -132); ctx.rotate(pw * 0.6 + pa * 0.1);
  ctx.fillStyle = C('#5a3e22'); ctx.fillRect(-5, -4, 10, 5);
  ctx.fillStyle = C('#b8985a'); ctx.beginPath(); ctx.ellipse(0, -16, 12, 13.5, 0, 0, Math.PI * 2); ctx.fill();
  if (!flat) { ctx.save(); ctx.beginPath(); ctx.ellipse(0, -16, 12, 13.5, 0, 0, Math.PI * 2); ctx.clip(); ctx.lineWidth = 1; for (let i = 0; i < 6; i++) { ctx.strokeStyle = C(PSTR[i & 3]); ctx.beginPath(); ctx.moveTo(-10 + i * 4, -30); ctx.quadraticCurveTo(-11 + i * 4.4, -16, -9 + i * 3.6, -2); ctx.stroke(); } ctx.fillStyle = 'rgba(50,30,10,0.26)'; ctx.fillRect(4, -30, 10, 28); ctx.restore(); }
  ctx.strokeStyle = O; ctx.beginPath(); ctx.ellipse(0, -16, 12, 13.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = C('#2e3a56'); ctx.beginPath(); ctx.moveTo(-12.5, -22); ctx.quadraticCurveTo(0, -26, 12.5, -22); ctx.lineTo(12.2, -17); ctx.quadraticCurveTo(0, -21, -12.2, -17); ctx.closePath(); ctx.fill(); ctx.stroke();
  { const sw = Math.sin(time * 2.2 + (v.seed || 0)) * 1.5 - pw * 30 - pa * 6; ctx.beginPath(); ctx.moveTo(-12, -21); ctx.quadraticCurveTo(-20, -20 + sw * 0.3, -27 + sw * 0.4, -14 + sw); ctx.lineTo(-25 + sw * 0.4, -11 + sw); ctx.quadraticCurveTo(-18, -16, -12, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, -20); ctx.quadraticCurveTo(-17, -15, -21 + sw * 0.3, -6 + sw * 0.8); ctx.lineTo(-18 + sw * 0.3, -6 + sw * 0.8); ctx.quadraticCurveTo(-14, -14, -12, -18); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore(); ctx.restore(); return null;
}
export function drawBeast(ctx, f, v, time, opt) {
  const sp = f.beast, white = opt && opt.flash === true, hk = flK(opt), C = (c) => (white ? '#fff' : hk ? hitTint(c, hk) : c), O = white ? '#fff' : OUT, hurt = f.st === 'hit' || f.dead; C.hk = hk;
  { const m = ctx.getTransform(); HI = Math.hypot(m.a, m.b) >= 2; }
  // ánh sáng bản đồ → hệ cục bộ (ctx đã lật theo f.face)
  BL = (opt && opt.light) || BL0; const fc = f.face < 0 ? -1 : 1; BLX = BL.x * fc; BLY = BL.y; { let M = BGW.get(BL); if (!M) { M = [new Map(), new Map()]; BGW.set(BL, M); } BGC = M[fc > 0 ? 0 : 1]; }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 2.4;
  const a0 = ctx.globalAlpha; if (f.dead) ctx.globalAlpha = a0 * Math.max(0, 1 - f.deadT * 0.8);
  if (f.dead && sp !== 'spirit' && sp !== 'bat') { ctx.save(); ctx.translate(0, -2); ctx.rotate(-Math.min(1, (f.deadT || 0) * 3) * (sp === 'golem' ? 0.25 : 0.5)); }
  if (sp === 'slime') drawOoze(ctx, f, v, time, C, O, white, hurt);
  else if (sp === 'wolf') drawWolf(ctx, f, v, time, C, O, white, hurt);
  else if (sp === 'bat') drawBatB(ctx, f, v, time, C, O, white, hurt);
  else if (sp === 'golem') drawGolem(ctx, f, v, time, C, O, white, hurt);
  else if (sp === 'spirit') drawWraith(ctx, f, v, time, C, O, white, hurt, white);
  if (f.dead && sp !== 'spirit' && sp !== 'bat') ctx.restore();
  ctx.globalAlpha = a0; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
}
export { BEASTS };
