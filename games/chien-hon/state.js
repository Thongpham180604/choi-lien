// Chiến Hồn – dữ liệu lưu của người chơi
import { WEAPONS, SKILLS, ARMORS, WEAPON, SKILL, ARMOR, TRAIN, SKILL_MAX, MAP, GROUP_PAS } from './data.js';
// Hub có thể vắng (chạy test bằng node): dùng kho tạm trong bộ nhớ
const W = typeof window !== 'undefined' ? window : null;
const MEM = {};
const Hub = (W && W.Hub) || { get: (k, d) => (k in MEM ? JSON.parse(MEM[k]) : d), set: (k, v) => { MEM[k] = JSON.stringify(v); return true; } };
// v: dấu tương thích cũ – bản cũ chỉ nạp save có v === 1 (khác thì xoá trắng!), nên LUÔN giữ v = 1.
// sv: phiên bản lược đồ thật; tăng khi đổi cấu trúc và thêm bước nâng cấp vào migrate().
const VERSION = 1;
export const SCHEMA = 3; // 3: giáp 6 ô (găng, áo choàng) + bộ giáp, đồ rèn Thần thoại / thức tỉnh / phù phép
// ngoại hình mặc định: võ sĩ thật (búi tóc, áo võ màu chàm sẫm, khăn đỏ sẫm) – không tóc dựng kiểu hoạt hình
const LOOK0 = { skin: '#d6a57e', hair: 'topknot', hairC: '#1c1816', fit: 'ronin', outfitC: '#3a4058', pantsC: '#22212a', scarf: '#9e1f2a', belt: '#1c1a20' };
const OLD_LOOK = (L) => L && L.hair === 'spiky' && L.hairC === '#1e1a2a' && L.skin === '#f3d2b5' && !L.fit && !L.outfitC && !L.beard && !L.mark;
export function fresh() {
  return { v: VERSION, sv: SCHEMA, gold: 150, owned: { w: WEAPONS.filter((w) => !w.price).map((w) => w.id), s: SKILLS.filter((s) => !s.price).map((s) => s.id), a: [] },
    slv: {}, wlv: {}, train: { hp: 0, atk: 0, en: 0, def: 0 },
    load: { w: 'sword', s: ['beam', 'orb', 'blink'], gear: [], col: '#e8536f', look: { ...LOOK0 } }, lookV: 2,
    loadP: null,
    load2: { w: 'katana', s: ['fire', 'blink', 'shield'], gear: [], col: '#5ad8ff', look: { skin: '#c99a72', hair: 'tied', hairC: '#2e2219', fit: 'shadow', outfitC: '#2a2830', pantsC: '#18171c', scarf: '#5a1a24', belt: '#3a3440' } },
    camp: { stars: {}, obj: {}, chest: {}, fail: {} }, chal: {}, tw: { fl: 0 }, adv: null, stats: { wins: 0, losses: 0, kills: 0, parries: 0, maxCombo: 0, bosses: 0, played: 0, pdodges: 0, perfect: 0, flaw: 0, hardW: 0, legendW: 0, wst: 0, wstBest: 0, mw: {} },
    best: { surv: 0, squad: 0, tower: 0 },
    opt: { quality: 1, diff: 2, map: 'temple', rounds: 3, squadN: 3, bars: 1 }, name: '',
    wm: {}, cos: {}, ach: {}, titles: {}, title: '', tut: null, daily: null, weekly: null, rank: null, prog: { bestStreak: 0, freeze: 0, weeks: 0, sDays: {} } };
}
// ---------- nâng cấp / làm sạch dữ liệu lưu: mọi save cũ, hỏng hoặc của bản mới hơn đều nạp được ----------
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const num = (v, d, min = -Infinity) => (typeof v === 'number' && isFinite(v) ? Math.max(min, v) : d);
const str = (v, d) => (typeof v === 'string' ? v : d);
function numMap(o, min = 0) { const r = {}; if (isObj(o)) for (const k in o) { const v = o[k]; if (typeof v === 'number' && isFinite(v)) r[k] = Math.max(min, v); } return r; }
function mergeNums(def, raw) { const r = { ...def }; if (isObj(raw)) for (const k in raw) { if (isObj(def[k])) r[k] = numMap(raw[k]); else if (typeof raw[k] === 'number' && isFinite(raw[k])) r[k] = Math.max(0, raw[k]); else if (!(k in def)) r[k] = raw[k]; } return r; }
// giữ cả id chưa biết (đồ của bản mới hơn); validLoad lọc khi dùng
function ids(list, base) { const out = base.slice(); if (Array.isArray(list)) for (const id of list) if (typeof id === 'string' && !out.includes(id)) out.push(id); return out; }
function loadout(def, raw) {
  if (!isObj(raw)) return def && JSON.parse(JSON.stringify(def));
  const r = { ...def, ...raw };
  // id lạ (đồ đã bỏ / của bản mới hơn) bị loại khỏi bộ trang bị: màn Trang bị đọc thẳng WEAPON[L.w]
  r.w = typeof raw.w === 'string' && WEAPON[raw.w] ? raw.w : def.w; r.s = Array.isArray(raw.s) ? [...new Set(raw.s.filter((x) => typeof x === 'string' && SKILL[x]))].slice(0, 4) : def.s.slice();
  r.gear = Array.isArray(raw.gear) ? [...new Set(raw.gear.filter((x) => typeof x === 'string' && ARMOR[x]))] : []; r.col = str(raw.col, def.col);
  // chỉ bổ sung trường bắt buộc (da, tóc, màu tóc): người chơi đã chọn 'theo màu áo' thì không bị gắn lại bộ đồ mặc định
  const req = { skin: def.look.skin, hair: def.look.hair, hairC: def.look.hairC }; r.look = { ...req, ...strMap(raw.look, req) }; return r;
}
// ngoại hình: chỉ giữ giá trị chuỗi (save hỏng có thể chứa số/null làm sập bộ vẽ); id lạ của bản mới hơn vẫn giữ.
// null = "không có" (vd. râu) được giữ cho các trường tuỳ chọn, trừ trường bắt buộc có mặc định (da, tóc, màu tóc)
function strMap(o, req) { const r = {}; if (isObj(o)) for (const k in o) { const v = o[k]; if (typeof v === 'string' || (v === null && !(k in req))) r[k] = v; } return r; }
// tuỳ chọn: giá trị ngoài miền hợp lệ (save hỏng / bản cũ) trả về mặc định
const ROUNDS = [1, 3, 5];
function options(def, raw) {
  const o = { ...def, ...(isObj(raw) ? raw : {}) }, int = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
  o.diff = int(o.diff, 0, 4, def.diff); o.squadN = int(o.squadN, 2, 5, def.squadN); o.quality = int(o.quality, 0, 1, def.quality);
  if (!ROUNDS.includes(o.rounds)) o.rounds = def.rounds; if (typeof o.map !== 'string' || !MAP[o.map]) o.map = def.map;
  return o;
}
const ADV0 = () => ({ region: 0, unlocked: 0, lv: 1, xp: 0, boss: {}, bounty: {}, kills: 0 });
export const RANK0 = () => ({ pts: 0, best: 0, w: 0, l: 0, streak: 0, sid: null, sPeak: 0, sw: 0, sm: 0, sClaim: [], hist: [], pend: null, seasons: 0 });
export function migrate(raw) {
  const b = fresh();
  if (!isObj(raw)) { b.loadP = JSON.parse(JSON.stringify(b.load)); return b; }
  const s = { ...raw }; // giữ cả khoá lạ (dữ liệu của bản mới hơn) để không mất khi lưu lại
  s.v = VERSION; const from = num(raw.sv, 1); s.sv = Math.max(SCHEMA, from);
  s.gold = Math.round(num(raw.gold, b.gold, 0));
  const ro = isObj(raw.owned) ? raw.owned : {};
  s.owned = { ...ro, w: ids(ro.w, b.owned.w), s: ids(ro.s, b.owned.s), a: ids(ro.a, []) };
  s.slv = numMap(raw.slv, 1); s.wlv = numMap(raw.wlv); s.train = { ...b.train, ...numMap(raw.train) };
  s.load = loadout(b.load, raw.load); s.load2 = loadout(b.load2, raw.load2); s.loadP = loadout(s.load, raw.loadP);
  // save cũ còn nguyên ngoại hình mặc định cũ (tóc dựng): đổi sang ngoại hình mặc định mới, một lần
  if (!raw.lookV) for (const k of ['load', 'loadP']) if (s[k] && OLD_LOOK(s[k].look)) s[k].look = { ...LOOK0 };
  // lookV 2: save từ trước tủ đồ (không có bộ trang phục) vẫn mang tóc dựng màu mặc định cũ / áo hồng theo màu nhân vật → đổi sang ngoại hình võ sĩ thật
  if (!(raw.lookV >= 2)) for (const k of ['load', 'loadP']) { const L = s[k] && s[k].look; if (!L) continue;
    if (L.hair === 'spiky' && (L.hairC === '#1e1a2a' || !L.fit)) { L.hair = LOOK0.hair; L.hairC = LOOK0.hairC; if (L.skin === '#f3d2b5') L.skin = LOOK0.skin; }
    if (!L.fit && !L.outfitC) { L.fit = LOOK0.fit; L.outfitC = LOOK0.outfitC; L.pantsC = LOOK0.pantsC; if (!L.scarf) L.scarf = LOOK0.scarf; if (!L.belt) L.belt = LOOK0.belt; } }
  s.lookV = 2;
  s.camp = { ...(isObj(raw.camp) ? raw.camp : {}), stars: numMap(raw.camp && raw.camp.stars), obj: numMap(raw.camp && raw.camp.obj), chest: numMap(raw.camp && raw.camp.chest), ns: numMap(raw.camp && raw.camp.ns), nob: numMap(raw.camp && raw.camp.nob), fail: numMap(raw.camp && raw.camp.fail) }; // fail: số lần thua liền từng trận (mở Trợ lực)
  // Tháp Thiên Tầng: fl = tầng cao nhất đã vượt
  s.tw = { fl: Math.floor(num(isObj(raw.tw) ? raw.tw.fl : 0, 0, 0)) }; // ns/nob: sao/mục tiêu Ác Mộng
  s.chal = isObj(raw.chal) ? { ...raw.chal } : {};
  s.adv = isObj(raw.adv) ? { ...ADV0(), ...raw.adv, boss: isObj(raw.adv.boss) ? raw.adv.boss : {}, bounty: isObj(raw.adv.bounty) ? raw.adv.bounty : {} } : null;
  // số của phiêu lưu: save hỏng có chuỗi/null (vd. lv: "x") → so sánh NaN ở progression.achCheck mở trọn thành tựu và cộng vàng oan ngay lúc khởi động
  if (s.adv) { const A = s.adv, D = ADV0(); for (const k of ['region', 'unlocked', 'lv', 'xp', 'kills']) A[k] = Math.floor(num(A[k], D[k], 0)); A.lv = Math.max(1, A.lv); A.region = Math.min(A.region, A.unlocked);
    for (const k of ['pot', 'potMax']) if (k in A) A[k] = Math.floor(num(A[k], 3, 0)); if ('relic' in A) A.relic = numMap(A.relic); if ('stat' in A) A.stat = numMap(A.stat); }
  s.stats = mergeNums(b.stats, raw.stats); s.best = mergeNums(b.best, raw.best);
  s.opt = options(b.opt, raw.opt); s.name = str(raw.name, '').slice(0, 14);
  s.wm = numMap(raw.wm); s.cos = isObj(raw.cos) ? { ...raw.cos } : {}; s.ach = numMap(raw.ach); s.titles = numMap(raw.titles); s.title = str(raw.title, '');
  s.daily = isObj(raw.daily) && Array.isArray(raw.daily.q) ? raw.daily : null;
  s.weekly = isObj(raw.weekly) && Array.isArray(raw.weekly.q) ? raw.weekly : null;
  if (isObj(raw.rank)) { const R = { ...RANK0(), ...raw.rank }; for (const k of ['pts', 'best', 'w', 'l', 'streak', 'sPeak', 'sw', 'sm', 'seasons']) R[k] = num(R[k], 0, 0); if (!Array.isArray(R.sClaim)) R.sClaim = []; if (!Array.isArray(R.hist)) R.hist = []; s.rank = R; } else s.rank = null;
  s.prog = { ...b.prog, ...(isObj(raw.prog) ? raw.prog : {}) }; if (!isObj(s.prog.sDays)) s.prog.sDays = {}; for (const k of ['bestStreak', 'freeze', 'weeks']) s.prog[k] = num(s.prog[k], 0, 0);
  // các bước nâng cấp theo lược đồ
  if (from < 2) { s.prog.bestStreak = Math.max(s.prog.bestStreak || 0, (s.daily && s.daily.streak) || 0); }
  // 3: mỗi ô giáp chỉ một món (bộ đồ cũ có thể mang 2 món cùng ô – giữ món mặc sau cùng, như màn Trang bị vẫn làm); đồ rèn cũ: chưa thức tỉnh, chưa phù phép
  if (from < 3) { for (const k of ['load', 'load2', 'loadP']) { const L = s[k]; if (!L || !Array.isArray(L.gear)) continue; const by = {}; for (const id of L.gear) by[ARMOR[id].slot] = id; L.gear = L.gear.filter((id) => by[ARMOR[id].slot] === id); }
    if (isObj(s.gear) && Array.isArray(s.gear.inv)) s.gear = { ...s.gear, inv: s.gear.inv.map((it) => (isObj(it) ? { aw: 0, en: null, ...it } : it)) }; }
  return s;
}
function load() {
  let raw = null; try { raw = Hub.get('save', null); } catch (e) { raw = null; }
  const s = migrate(raw);
  // sao lưu một lần trước khi nâng cấp lược đồ (khôi phục được nếu có lỗi)
  if (isObj(raw) && num(raw.sv, 1) < SCHEMA) try { Hub.set('save_bak' + num(raw.sv, 1), raw); } catch (e) { /* đầy bộ nhớ */ }
  return s;
}
export const S = load();
// chỉ dùng cho test: nạp lại S từ một bản lưu thô
export function _reload(raw) { for (const k of Object.keys(S)) delete S[k]; Object.assign(S, migrate(raw)); return S; }
let tm = 0; export function persist(now) { clearTimeout(tm); tm = 0; if (now) Hub.set('save', S); else tm = setTimeout(() => { tm = 0; Hub.set('save', S); }, 300); }
if (W && W.addEventListener) W.addEventListener('pagehide', () => Hub.set('save', S));
// iPhone/Android: chuyển app rồi bị hệ điều hành đóng hẳn thường KHÔNG có pagehide, hẹn giờ 300 ms cũng bị đóng băng → ghi ngay lần lưu đang chờ khi trang bị ẩn
if (W && W.document && W.document.addEventListener) W.document.addEventListener('visibilitychange', () => { if (W.document.hidden && tm) persist(true); });
export const owns = (k, id) => S.owned[k].includes(id);
export function grant(k, id) { if (!owns(k, id)) S.owned[k].push(id); persist(); }
// phần thưởng mở khoá của từng trận chiến dịch (trận thứ g tính từ đầu): xen kẽ vũ khí / chiêu / giáp, rẻ → xịn
let RW = null;
export function campIndex(CAMPAIGN, ch, fi) { let g = 0; for (let i = 0; i < ch; i++) g += CAMPAIGN[i].fights.length; return g + fi; }
export function campTotal(CAMPAIGN) { return CAMPAIGN.reduce((a, c) => a + c.fights.length, 0); }
export function campReward(g, total) {
  if (!RW) { const by = (a, b) => a.r - b.r || a.price - b.price; RW = { w: WEAPONS.filter((x) => x.price).sort(by), s: SKILLS.filter((x) => x.price).sort(by), a: ARMORS.filter((x) => x.price).sort(by) }; }
  const k = ['w', 's', 'a'][g % 3], L = RW[k], per = Math.ceil(total / 3), i = Math.min(L.length - 1, Math.floor(Math.floor(g / 3) * L.length / per + L.length / per / 2));
  return L.length ? { k, id: L[i].id, it: L[i] } : null;
}
export function addGold(n) { S.gold = Math.max(0, Math.round(S.gold + n)); persist(); }
export function trainLv(id) { return S.train[id] || 0; }
export const skLv = (id) => S.slv[id] || 1;
export const wLv = (id) => S.wlv[id] || 0;
export const WMAX = 10;
export const wUpCost = (w, lv) => Math.round((w.price || 180) * 0.35 * (lv + 1) + 90 * (lv + 1) * (lv + 1) * 0.6);
// Đảm bảo bộ trang bị hợp lệ với đồ đang có (chế độ cần sở hữu)
export function validLoad(L, ownedOnly) {
  const out = { ...L, s: (L.s || []).filter((id) => SKILL[id] && (!ownedOnly || owns('s', id))).slice(0, 4), gear: (L.gear || []).filter((id) => ARMOR[id] && (!ownedOnly || owns('a', id))) };
  if (!WEAPON[out.w] || (ownedOnly && !owns('w', out.w))) out.w = 'sword'; return out;
}
// móc do progression.js gắn vào (tránh import vòng): hooks.title() → { txt, c } danh hiệu đang đeo
export const hooks = { title: null, gx: null }; // gx: gear.js – tổng chỉ số trang bị rèn của bộ Chiến dịch
// Thông số đấu sĩ của người chơi cho Battle.fighter
export function playerSpec(L, opt) {
  const o = opt || {}, prog = o.progress !== false, lv = (o.level || 1);
  const slv = {}; for (const id of L.s) slv[id] = prog ? skLv(id) : 1;
  const ttl = prog && o.title !== false && hooks.title ? hooks.title() : null;
  return { w: L.w, s: L.s, slv, gear: L.gear, col: L.col, look: { ...L.look, outfit: L.col, pants: '#2a2638', cos: prog ? wCos(L.w) : null, ttl: ttl ? ttl.txt : '', ttlC: ttl ? ttl.c : '' }, gx: o.gear && hooks.gx ? hooks.gx(L) : null, pas: prog ? mPas(L.w) : [], train: prog ? S.train : {}, dmgMul: (prog ? (1 + 0.06 * wLv(L.w)) * (1 + 0.02 * mStars(L.w)) : 1) * (1 + 0.03 * (lv - 1)), hp: 1 + 0.04 * (lv - 1), name: o.name || 'Bạn' };
}
// ---------- thông thạo vũ khí: thắng nhiều bằng một loại vũ khí → sao, mỗi sao +2% sát thương ----------
export const MSTEP = [3, 10, 25, 50, 100];
const mkey = (id) => { const w = WEAPON[id]; return w ? w.base || w.id : id; };
export const mPts = (id) => (S.wm && S.wm[mkey(id)]) || 0;
export const mStars = (id) => { const p = mPts(id); let s = 0; for (const t of MSTEP) if (p >= t) s++; return s; };
export const mNext = (id) => MSTEP.find((t) => mPts(id) < t) || null;
export function mAdd(id, v) { if (!S.wm) S.wm = {}; const k = mkey(id), before = mStars(id); S.wm[k] = Math.round(((S.wm[k] || 0) + v) * 10) / 10; persist(); return mStars(id) > before; }
// thông thạo 5 sao: vũ khí thành Hồn khí – mở nội tại của nhóm vũ khí (data.js GROUP_PAS)
export const mPas = (id) => { const w = WEAPON[id]; return w && mStars(id) >= 5 && GROUP_PAS[w.g] ? [GROUP_PAS[w.g]] : []; };
export const mStarTxt = (id) => { const s = mStars(id); return '★'.repeat(s) + '☆'.repeat(5 - s); };

// ---------- phần thưởng thông thạo theo sao: hiệu ứng trang trí (không cộng chỉ số ngoài +2%/sao sẵn có) ----------
// Bảng màu vệt chém: c1 = lõi sáng, c2 = viền/đuôi. at = số sao cần để mở.
export const TRAILS = [
  { id: 'steel', vi: 'Thép bạc', en: 'Silver steel', c1: '#f4f1ea', c2: '#8a93a8', at: 1 },
  { id: 'ember', vi: 'Than hồng', en: 'Ember', c1: '#ffe2b0', c2: '#d8452a', at: 2 },
  { id: 'frost', vi: 'Sương giá', en: 'Frost', c1: '#eafcff', c2: '#4aa8e0', at: 2 },
  { id: 'jade', vi: 'Ngọc bích', en: 'Jade', c1: '#e6ffe9', c2: '#2fa36b', at: 3 },
  { id: 'violet', vi: 'Tử khí', en: 'Violet haze', c1: '#f1e4ff', c2: '#7a46d8', at: 3 },
  { id: 'blood', vi: 'Huyết nguyệt', en: 'Blood moon', c1: '#ffd9d4', c2: '#a3121f', at: 4 },
  { id: 'sun', vi: 'Kim ô', en: 'Golden crow', c1: '#fff6d0', c2: '#e0a21c', at: 5 },
  { id: 'void', vi: 'Hư không', en: 'Void', c1: '#d8d4ff', c2: '#1a1240', at: 5 }
];
export const TRAIL = Object.fromEntries(TRAILS.map((t) => [t.id, t]));
// mỗi mốc sao mở gì (để hiển thị)
export const MREW = [
  { at: 1, vi: 'Vệt chém lưu quang (màu Thép bạc)', en: 'Light-trail on swings (Silver steel)' },
  { at: 2, vi: 'Vệt chém dài hơn · màu Than hồng, Sương giá', en: 'Longer trail · Ember, Frost colours' },
  { at: 3, vi: 'Tia lửa khi trúng đòn · màu Ngọc bích, Tử khí', en: 'Impact sparks · Jade, Violet colours' },
  { at: 4, vi: 'Lưỡi vũ khí toả sáng · màu Huyết nguyệt', en: 'Glowing blade · Blood moon colour' },
  { at: 5, vi: 'Hồn khí: hào quang vũ khí, mở nội tại nhóm vũ khí · màu Kim ô, Hư không', en: 'Soul weapon: weapon aura and its weapon-group passive · Golden crow, Void colours' }
];
export const trailsFor = (id) => { const st = mStars(id); return TRAILS.filter((t) => t.at <= st); };
export function setTrail(id, tid) { const k = mkey(id), t = TRAIL[tid]; if (!t || t.at > mStars(id)) return false; S.cos[k] = tid; persist(); return true; }
// dữ liệu cho bộ vẽ: null khi chưa có sao. len: hệ số độ dài vệt (1–1.5), spark/glow/aura: bật hiệu ứng
export function wCos(id) {
  const st = mStars(id); if (!st) return null;
  const sel = TRAIL[S.cos && S.cos[mkey(id)]], t = sel && sel.at <= st ? sel : TRAIL.steel;
  return { stars: st, trail: t.id, c1: t.c1, c2: t.c2, len: 1 + 0.125 * (st - 1), spark: st >= 3, glow: st >= 4, aura: st >= 5 };
}

export { TRAIN, SKILL_MAX };

// ---------- chiến dịch: mục tiêu sao (nhớ riêng từng mục tiêu qua mọi lần đấu) và rương sao mỗi chương ----------
// S.camp.obj[key] = bit mục tiêu đã đạt (bit 0 = mục tiêu 1…) · sao = 1 (thắng) + số mục tiêu đã đạt; save cũ (sao theo máu) giữ nguyên số sao cũ
export const campKey = (ch, fi) => ch + '-' + fi;
// nm = Ác Mộng: sao / mục tiêu lưu riêng ở S.camp.ns / S.camp.nob
const cst = (nm) => (nm ? S.camp.ns || (S.camp.ns = {}) : S.camp.stars), cob = (nm) => (nm ? S.camp.nob || (S.camp.nob = {}) : S.camp.obj || (S.camp.obj = {}));
export const campBits = (key, nm) => cob(nm)[key] || 0;
export function campObjDone(key, i, nm) { const b = campBits(key, nm); if (b & (1 << i)) return true; const st = cst(nm)[key] || 0; return !nm && !b && st >= i + 2; } // save cũ: 2 sao = mục tiêu 1, 3 sao = cả hai
export function campRecord(key, win, res, nm) {
  const ST = cst(nm), OB = cob(nm), prev = ST[key] || 0, b0 = campBits(key, nm); let b = b0;
  if (win) (res || []).forEach((r, i) => { if (r.ok) b |= 1 << i; });
  const objN = (res || []).length, got = [0, 1].filter((i) => campObjDone(key, i, nm) || (b & (1 << i))).length;
  const stars = win ? Math.min(3, 1 + Math.max(got, 0)) : 0; if (b !== b0) OB[key] = b;
  const best = Math.max(prev, stars); if (win) ST[key] = best;
  return { stars: win ? best : 0, prev, newObj: (res || []).map((r, i) => !!(r.ok && win && !(b0 & (1 << i)) && !(!nm && prev >= i + 2 && !b0))), objN };
}
export const chapStars = (ci, n, nm) => { let s = 0; const ST = cst(nm); for (let fi = 0; fi < (n || 5); fi++) s += ST[campKey(ci, fi)] || 0; return s; };
// Ác Mộng của chương mở khi đã thắng cả 5 trận thường của chương đó
export const nmOpen = (ci, C) => (C ? C[ci].fights.length : 5) > 0 && Array.from({ length: C ? C[ci].fights.length : 5 }, (_, fi) => S.camp.stars[campKey(ci, fi)] || 0).every((x) => x > 0);
// rương sao: 5★ vàng · 10★ vàng nhiều hơn · 15★ bí kíp (+1 cấp rèn luyện miễn phí, theo chương) + vàng
export const CHEST_AT = [5, 10, 15];
const BK_STAT = ['hp', 'atk', 'def', 'en', 'hp', 'atk'];
export function chestReward(ci, i) { const g = [100 + 50 * ci, 220 + 100 * ci, 300 + 150 * ci][i]; return i === 2 ? { gold: g, train: BK_STAT[ci % BK_STAT.length] } : { gold: g }; }
export const chestGot = (ci, i) => !!(((S.camp.chest && S.camp.chest[ci]) || 0) & (1 << i));
export const chestReady = (ci) => CHEST_AT.filter((n, i) => chapStars(ci) >= n && !chestGot(ci, i)).length;
export function chestClaim(ci, i) {
  if (chestGot(ci, i) || chapStars(ci) < CHEST_AT[i]) return null; if (!S.camp.chest) S.camp.chest = {}; S.camp.chest[ci] = ((S.camp.chest[ci] || 0) | (1 << i));
  const R = chestReward(ci, i); let gold = R.gold, tr = null;
  if (R.train) { const lv = S.train[R.train] || 0; if (lv < 10) { S.train[R.train] = lv + 1; tr = R.train; } else gold += 400; } // đã tối đa → đổi vàng
  addGold(gold); persist(true); return { gold, train: tr };
}
// trận chiến dịch tiếp theo cần đánh (chưa thắng lần nào) – null khi đã thắng hết
export function campNext(C) { for (let ci = 0; ci < C.length; ci++) for (let fi = 0; fi < C[ci].fights.length; fi++) if (!S.camp.stars[campKey(ci, fi)]) return { ch: ci, fi }; return null; }
