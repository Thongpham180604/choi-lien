// Chiến Hồn – Bảo khố: trang bị rơi ra có độ hiếm, chỉ số phụ, bộ (set), rèn/tẩy luyện/thăng phẩm, phân giải ra Hồn thạch.
// Dữ liệu thuần + hàm thuần (chạy được bằng node để mô phỏng). Lưu ở S.gear = { inv: [món], eq: { ô: uid }, sh: hồn thạch, n: bộ đếm uid, st: thống kê }.
// Một món: { u: uid, s: ô, b: id mẫu (vũ khí / giáp / nhẫn), r: độ hiếm 0–5 (5 = Thần thoại), t: bậc 0–9 (nguồn rơi), lv: cấp rèn, af: [[chỉ số, giá trị]], set, lk: khoá, sp: hồn thạch đã đổ vào, nw: mới,
//   aw: thức tỉnh 0–3 (món Huyền thoại+ đã rèn tối đa), en: hệ phù phép (chỉ vũ khí: id ELEMS → trong trận cầm bản hệ của vũ khí) }
// Áp vào trận: vũ khí rèn chỉ có tác dụng khi đúng là vũ khí đang cầm; mũ/giáp/giày/bùa khi đúng món giáp đang mặc (thay chỉ số gốc của món đó); nhẫn luôn có tác dụng.
import { WEAPONS, WEAPON, ARMORS, ARMOR, ELEMS, asetBonus, GROUP_PAS } from './data.js';
import { S, persist, owns, grant, addGold, hooks } from './state.js';

export const RARS = [
  { vi: 'Thường', en: 'Common', c: '#b9b2a4', aff: 0, mul: 1, max: 4 },
  { vi: 'Tinh xảo', en: 'Fine', c: '#86c47e', aff: 1, mul: 1.18, max: 6 },
  { vi: 'Hiếm', en: 'Rare', c: '#6ea9ea', aff: 2, mul: 1.4, max: 8 },
  { vi: 'Sử thi', en: 'Epic', c: '#b784ef', aff: 3, mul: 1.68, max: 10 },
  { vi: 'Huyền thoại', en: 'Legendary', c: '#efb84e', aff: 4, mul: 2, max: 12 },
  { vi: 'Thần thoại', en: 'Mythic', c: '#ff5a7a', aff: 5, mul: 2.3, max: 15 }
];
export const RMAX = RARS.length - 1, AW_MAX = 3;
export const GSLOTS = [['wpn', 'Vũ khí', 'Weapon'], ['head', 'Mũ', 'Head'], ['body', 'Giáp', 'Body'], ['hands', 'Găng', 'Gloves'], ['feet', 'Giày', 'Feet'], ['back', 'Áo choàng', 'Cape'], ['charm', 'Bùa', 'Amulet'], ['ring', 'Nhẫn', 'Ring']];
// chỉ số: tên, đơn vị, trọng số "lực chiến", khoảng chỉ số phụ ở bậc 0
export const STAT = {
  hp: ['Máu', 'Health', '%', 1, [3, 6]], dmg: ['Sát thương', 'Damage', '%', 1.4, [2, 4]], def: ['Kháng sát thương', 'Damage resist', '%', 1.6, [1.5, 3]],
  spd: ['Tốc độ', 'Speed', '%', 0.8, [1.5, 3.5]], en: ['Hồi khí', 'Ki regen', '%', 0.35, [4, 8]], cr: ['Chí mạng', 'Crit chance', '%', 1.6, [1, 2.5]],
  ls: ['Hút máu', 'Lifesteal', '%', 3, [0.5, 1.2]], ki: ['Khí khởi đầu', 'Starting ki', '', 0.25, [6, 12]], jump: ['Nhảy', 'Jump', '%', 0.3, [0, 0]]
};
const AFK = ['hp', 'dmg', 'def', 'spd', 'en', 'cr', 'ls', 'ki'];
// trần tổng (để trang bị không phá vỡ trận)
export const CAP = { def: 45, cr: 35, ls: 12, spd: 30, ki: 70 };
export const RINGS = [
  ['n0', 'Nhẫn Đồng', 'Bronze Ring', 0, { cr: 1.5 }, '#b5874f'], ['n1', 'Nhẫn Ngọc Bích', 'Jade Ring', 1, { hp: 3, cr: 1 }, '#5fb47a'],
  ['n2', 'Nhẫn Huyết Thạch', 'Bloodstone Ring', 2, { ls: 1 }, '#c8303a'], ['n3', 'Nhẫn Hổ Phách', 'Amber Ring', 3, { dmg: 3, cr: 1 }, '#e09a3a'],
  ['n4', 'Nhẫn Lôi Văn', 'Thunder-script Ring', 4, { cr: 2.5, en: 4 }, '#e8d24e'], ['n5', 'Nhẫn Băng Tâm', 'Frostheart Ring', 5, { def: 2, cr: 2 }, '#9fe3ff'],
  ['n6', 'Nhẫn Long Cốt', 'Dragonbone Ring', 6, { dmg: 4, ls: 1 }, '#e8e0c8'], ['n7', 'Nhẫn Hư Không', 'Void Ring', 7, { cr: 3, dmg: 3 }, '#b48aff']
].map(([id, vi, en, r, st, c]) => ({ id, vi, en, r, st, c, slot: 'ring' }));
export const RING = Object.fromEntries(RINGS.map((x) => [x.id, x]));
// bộ trang bị: 2 món / 4 món cùng bộ (ở các ô khác nhau) → thưởng thêm
export const SETS = [
  { id: 'phong', vi: 'Thanh Phong', en: 'Clear Wind', c: '#8fd8c0', b2: { spd: 6, cr: 4 }, b4: { dmg: 10, en: 15 } },
  { id: 'thiet', vi: 'Thiết Huyết', en: 'Iron Blood', c: '#d0604e', b2: { hp: 10 }, b4: { def: 8, ls: 3 } },
  { id: 'loi', vi: 'Lôi Đình', en: 'Thunderclap', c: '#e8d060', b2: { en: 15, ki: 10 }, b4: { cr: 8, dmg: 6 } },
  { id: 'hu', vi: 'Hư Không', en: 'Voidwalker', c: '#a890f0', b2: { ki: 20, def: 3 }, b4: { dmg: 8, hp: 8 } },
  { id: 'huyet', vi: 'Huyết Thệ', en: 'Blood Oath', c: '#d83a52', b2: { ls: 1.5 }, b4: { dmg: 6, hp: 6 } },
  { id: 'kim', vi: 'Kim Chung', en: 'Golden Bell', c: '#e8c060', b2: { def: 4 }, b4: { hp: 10, ki: 10 } }
];
// thưởng 6 món (8 ô trang bị): thêm cho mọi bộ ấn
const B6 = { phong: { spd: 5, cr: 4 }, thiet: { def: 5, hp: 8 }, loi: { cr: 5, en: 10 }, hu: { dmg: 6, ki: 10 }, huyet: { ls: 2, cr: 3 }, kim: { def: 4, hp: 8 } };
for (const X of SETS) X.b6 = B6[X.id];
export const SET = Object.fromEntries(SETS.map((x) => [x.id, x]));
export const INV_MAX = 80;

// ---------- kho ----------
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const fin = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const SLOTSET = new Set(GSLOTS.map((x) => x[0]));
export function baseOf(it) { return it.s === 'wpn' ? WEAPON[it.b] : it.s === 'ring' ? RING[it.b] : ARMOR[it.b]; }
function clean(it) {
  if (!isObj(it) || !SLOTSET.has(it.s) || typeof it.u !== 'string') return null; const b = baseOf(it); if (!b || (it.s !== 'wpn' && it.s !== 'ring' && b.slot !== it.s)) return null;
  const r = Math.max(0, Math.min(RMAX, Math.floor(fin(it.r, 0)))), af = Array.isArray(it.af) ? it.af.filter((a) => Array.isArray(a) && STAT[a[0]] && isFinite(a[1])).slice(0, 6) : [];
  const lv = Math.max(0, Math.min(RARS[r].max, Math.floor(fin(it.lv, 0)))), aw = r >= 4 ? Math.max(0, Math.min(AW_MAX, Math.floor(fin(it.aw, 0)))) : 0;
  const en = it.s === 'wpn' && typeof it.en === 'string' && ELEMS.some((e) => e.id === it.en) && WEAPON[it.b + '_' + it.en] ? it.en : null; // save cũ: không có aw/en → 0 / null
  return { ...it, r, t: Math.max(0, Math.min(9, Math.floor(fin(it.t, 0)))), lv, af, set: SET[it.set] ? it.set : null, lk: it.lk ? 1 : 0, sp: Math.max(0, fin(it.sp, 0)), aw, en };
}
// làm sạch / tạo kho (save cũ không có → kho trống + gói khởi đầu một lần)
export function GS() {
  let G = S.gear;
  if (!isObj(G) || !G._ok) {
    const raw = isObj(G) ? G : {}; G = S.gear = { inv: [], eq: {}, sh: Math.max(0, Math.floor(fin(raw.sh, 0))), n: Math.max(1, Math.floor(fin(raw.n, 1))), st: isObj(raw.st) ? { ...raw.st } : {}, gift: raw.gift ? 1 : 0 }; Object.defineProperty(G, '_ok', { value: 1 }); // dấu đã làm sạch: không lưu (mỗi lần nạp lại làm sạch lại)
    if (Array.isArray(raw.inv)) for (const x of raw.inv) { const c = clean(x); if (c && !G.inv.some((y) => y.u === c.u)) G.inv.push(c); }
    if (isObj(raw.eq)) for (const k in raw.eq) if (SLOTSET.has(k) && G.inv.some((y) => y.u === raw.eq[k] && y.s === k)) G.eq[k] = raw.eq[k];
    for (const k of ['up', 'salv', 'asc', 'rr', 'leg', 'got', 'myth', 'aw', 'ench']) G.st[k] = Math.max(0, Math.floor(fin(G.st[k], 0)));
  }
  return G;
}
export const byU = (u) => GS().inv.find((x) => x.u === u) || null;

// ---------- chỉ số ----------
const r1 = (v) => Math.round(v * 10) / 10;
// chỉ số chính theo mẫu + độ hiếm + cấp rèn (+ bậc với vũ khí / nhẫn)
export function mainStats(it) {
  const R = RARS[it.r], b = baseOf(it), out = {}; if (!b) return out; const up = (1 + 0.07 * it.lv) * (1 + 0.08 * (it.aw || 0));
  if (it.s === 'wpn') { out.dmg = r1((3 + 0.55 * it.t) * R.mul * up); return out; }
  const k = it.s === 'ring' ? R.mul * (1 + 0.1 * it.t) : 0.75 + 0.15 * it.r;
  for (const s in b.st) { const v = b.st[s]; out[s] = v < 0 ? v : r1(v * k * up); }
  return out;
}
export function affStats(it) { const out = {}, up = (1 + 0.025 * it.lv) * (1 + 0.05 * (it.aw || 0)); for (const [k, v] of it.af) out[k] = r1((out[k] || 0) + v * up); return out; }
export function itemStats(it) { const a = mainStats(it), b = affStats(it); for (const k in b) a[k] = r1((a[k] || 0) + b[k]); return a; }
export function power(st) { let p = 0; for (const k in st) p += st[k] * (STAT[k] ? STAT[k][3] : 0); return Math.round(p * 10); }
export const itemPower = (it) => power(itemStats(it));
const add = (o, st, m = 1) => { for (const k in st) o[k] = (o[k] || 0) + st[k] * m; return o; };

// món đang thật sự có tác dụng với bộ đồ L (vũ khí / giáp phải khớp mẫu đang dùng)
export function activeItems(L) {
  const G = GS(), out = [];
  for (const [s] of GSLOTS) { const it = G.eq[s] && byU(G.eq[s]); if (!it) continue;
    if (s === 'wpn' ? L && L.w === it.b : s === 'ring' ? true : L && (L.gear || []).includes(it.b)) out.push(it); }
  return out;
}
export function setCounts(items) { const c = {}; for (const it of items) if (it.set) c[it.set] = (c[it.set] || 0) + 1; return c; }
export function setBonus(items) { const c = setCounts(items), o = {}; for (const id in c) { const X = SET[id]; if (c[id] >= 2) add(o, X.b2); if (c[id] >= 4) add(o, X.b4); if (c[id] >= 6 && X.b6) add(o, X.b6); } return o; }
// nội tại thức tỉnh của vũ khí rèn (theo nhóm vũ khí)
export const AW_PAS = GROUP_PAS;
export const awPas = (it) => (it && it.s === 'wpn' && it.aw >= 1 && WEAPON[it.b] ? AW_PAS[WEAPON[it.b].g] || null : null);
// dữ liệu vẽ của một món rèn (bộ vẽ / thẻ món): rc màu độ hiếm, glow 0–1 theo cấp rèn, aw thức tỉnh, ench + ec hệ phù phép, look của mẫu (giáp: set/mat/c2/trim/glow/fx)
export function itemLook(it) { if (!it) return null; const b = baseOf(it), R = RARS[it.r] || RARS[0], e = it.en ? ELEMS.find((x) => x.id === it.en) : null;
  return { r: it.r, rc: R.c, myth: it.r >= RMAX ? 1 : 0, lv: it.lv, glow: R.max ? Math.round(it.lv / R.max * 100) / 100 : 0, aw: it.aw || 0, ench: it.en || null, ec: e ? e.c : null, look: b && b.look ? b.look : null, draw: b && b.draw ? b.draw : null }; }
// tổng chỉ số trang bị cho trận: giáp mặc nhưng không phải đồ rèn vẫn tính chỉ số gốc của danh mục
// Thêm (không đếm như chỉ số, không liệt kê): o.pas nội tại (bộ giáp đủ 5 món + thức tỉnh vũ khí) · o.ench hệ phù phép của vũ khí đang cầm · o.vis dữ liệu vẽ vũ khí rèn
export function gearTotal(L) {
  const act = activeItems(L), o = { hp: 0, def: 0, spd: 0, jump: 0, en: 0, dmg: 0, cr: 0, ls: 0, ki: 0 }, inst = new Set(act.map((x) => x.b)), seen = new Set();
  for (const id of (L && L.gear) || []) { const a = ARMOR[id]; if (!a || seen.has(a.slot)) continue; seen.add(a.slot); if (!inst.has(id)) add(o, a.st); }
  for (const it of act) add(o, itemStats(it)); add(o, setBonus(act));
  const AB = asetBonus((L && L.gear) || []); add(o, AB.st);
  for (const k in CAP) o[k] = Math.min(CAP[k], o[k]); for (const k in o) o[k] = r1(o[k]);
  const w = act.find((x) => x.s === 'wpn'), pas = AB.pas.slice(), ap = awPas(w); if (ap && !pas.includes(ap)) pas.push(ap);
  Object.defineProperty(o, 'pas', { value: pas }); Object.defineProperty(o, 'ench', { value: (w && w.en) || null }); Object.defineProperty(o, 'vis', { value: w ? itemLook(w) : null });
  return o;
}
hooks.gx = (L) => gearTotal(L);

// ---------- rơi đồ ----------
const RW = [100, 42, 14, 3.6, 0.7, 0.07];
export function rollRar(luck, min, rand) { const R = rand || Math.random, w = RW.map((x, i) => x * Math.pow(1 + Math.max(0, luck || 0), i)); let s = w.reduce((a, b) => a + b, 0) * R(), r = 0; for (; r < RMAX; r++) { s -= w[r]; if (s < 0) break; } return Math.max(min || 0, Math.min(RMAX, r)); }
const near = (list, tr, R) => { let best = []; for (let d = 0; d <= 8 && !best.length; d++) best = list.filter((x) => Math.abs((x.r || 0) - tr) <= d); return best[Math.floor(R() * best.length)]; };
let WB = null;
function wpnBase(t, R) {
  if (!WB) WB = WEAPONS.filter((w) => !w.el && !w.base);
  const ownedW = WB.filter((w) => owns('w', w.id) && (w.r || 0) <= t + 1);
  if (ownedW.length && R() < 0.55) return ownedW[Math.floor(R() * ownedW.length)];
  return near(WB, Math.min(7, Math.round(t * 0.8)), R);
}
export function rollAff(it, n, R, skip) { const have = new Set(it.af.map((a) => a[0]).concat(skip || [])), pool = AFK.filter((k) => !have.has(k)), sc = 1 + 0.15 * it.t, lg = it.r >= 5 ? 1.25 : it.r >= 4 ? 1.12 : 1;
  for (let i = 0; i < n && pool.length; i++) { const k = pool.splice(Math.floor(R() * pool.length), 1)[0], [lo, hi] = STAT[k][4]; it.af.push([k, r1((lo + (hi - lo) * R()) * sc * lg)]); } }
// src: { t: bậc 0–9, luck, min: độ hiếm tối thiểu, set: id bộ ưu tiên, slot }
export function makeItem(src, rand) {
  const R = rand || Math.random, t = Math.max(0, Math.min(9, Math.round(src.t || 0)));
  let r = Math.min(src.max != null ? src.max : RMAX, rollRar(src.luck, src.min, R)); if (r >= 5 && t < 6 && !(src.min >= 5)) r = 4; // Thần thoại chỉ rơi ở bậc 6+
  const s = src.slot || (R() < 0.18 ? 'wpn' : GSLOTS[1 + Math.floor(R() * (GSLOTS.length - 1))][0]);
  const b = s === 'wpn' ? wpnBase(t, R) : s === 'ring' ? near(RINGS, Math.min(7, Math.round(t * 0.8)), R) : near(ARMORS.filter((a) => a.slot === s), Math.min(7, Math.round(t * 0.8)), R);
  const it = { u: '', s, b: b.id, r, t, lv: 0, af: [], set: null, lk: 0, sp: 0, nw: 1, aw: 0, en: null };
  rollAff(it, RARS[r].aff, R, Object.keys(mainStats(it)));
  if (r >= 2 && R() < [0, 0, 0.45, 0.7, 1, 1][r]) it.set = SET[src.set] ? src.set : SETS[Math.floor(R() * SETS.length)].id;
  return it;
}
// thêm vào kho (kho đầy → tự phân giải món thường chưa khoá, cũ nhất)
export function gain(it) {
  const G = GS(); it.u = 'g' + G.n++; G.inv.push(it); G.st.got++; if (it.r >= 5) G.st.myth++; if (it.r >= 4) { G.st.leg++; const H = typeof window !== 'undefined' && window.Hub; if (H && H.unlock) H.unlock('legendgear'); }
  if (it.s === 'wpn' && !owns('w', it.b)) grant('w', it.b); else if (it.s !== 'wpn' && it.s !== 'ring' && !owns('a', it.b)) grant('a', it.b);
  while (G.inv.length > INV_MAX) { const eqd = new Set(Object.values(G.eq)), v = G.inv.filter((x) => !x.lk && !eqd.has(x.u) && x !== it).sort((a, b) => a.r - b.r || itemPower(a) - itemPower(b))[0]; if (!v) break; salvage(v.u, true); }
  persist(); return it;
}
export function drop(src, rand) { return gain(makeItem(src, rand)); }

// ---------- lò rèn ----------
export const upCost = (it) => ({ g: Math.round((50 + 22 * it.t) * (1 + it.r * 0.45) * (it.lv + 1)), sh: Math.ceil((it.lv + 1) * (1 + it.r) * 1.2) });
export const ascCost = (it) => ({ g: [300, 700, 1500, 3000, 6000][it.r] || 0, sh: [20, 45, 90, 180, 360][it.r] || 0 });
export const awCost = (it) => ({ g: [4000, 8000, 15000][it.aw || 0] || 0, sh: [150, 300, 600][it.aw || 0] || 0 });
export const enCost = (it) => ({ g: 400 + 250 * it.r, sh: 15 + 10 * it.r });
export const canAwaken = (it) => !!it && it.r >= 4 && it.lv >= RARS[it.r].max && (it.aw || 0) < AW_MAX;
export const rrCost = (it) => ({ g: 80 * (1 + it.r), sh: 6 + 6 * it.r });
export const salvVal = (it) => ({ g: [15, 30, 60, 120, 250, 500][it.r], sh: [3, 7, 16, 36, 80, 160][it.r] + Math.floor(it.sp * 0.6) });
const can = (c) => S.gold >= c.g && GS().sh >= c.sh;
const pay = (it, c) => { addGold(-c.g); GS().sh -= c.sh; it.sp += c.sh; };
export function upgrade(u) { const it = byU(u); if (!it || it.lv >= RARS[it.r].max) return false; const c = upCost(it); if (!can(c)) return false; pay(it, c); it.lv++; GS().st.up++; persist(); return true; }
export function ascend(u, rand) { const it = byU(u); if (!it || it.r >= RMAX || it.lv < RARS[it.r].max) return false; const c = ascCost(it); if (!can(c)) return false; pay(it, c); it.r++; rollAff(it, it.r >= 4 ? 1 : 1, rand || Math.random, Object.keys(mainStats(it)));
  if (it.r === 2 && !it.set) it.set = SETS[Math.floor((rand || Math.random)() * SETS.length)].id; GS().st.asc++; if (it.r === 4) GS().st.leg++; if (it.r === 5) GS().st.myth++; persist(); return true; }
// thức tỉnh: món Huyền thoại / Thần thoại đã rèn tối đa → +8% chỉ số chính, +5% chỉ số phụ mỗi bậc; vũ khí thức tỉnh mở nội tại theo nhóm (AW_PAS)
export function awaken(u) { const it = byU(u); if (!canAwaken(it)) return false; const c = awCost(it); if (!can(c)) return false; pay(it, c); it.aw = (it.aw || 0) + 1; GS().st.aw++; persist(); return true; }
// phù phép hệ cho vũ khí rèn (el = id ELEMS, null = gỡ phép – miễn phí): trong trận cầm bản hệ của vũ khí (hiệu ứng trúng đòn + màu hệ)
export function enchant(u, el) { const it = byU(u); if (!it || it.s !== 'wpn') return false; if (el == null) { it.en = null; persist(); return true; }
  if (!ELEMS.some((e) => e.id === el) || !WEAPON[it.b + '_' + el] || it.en === el) return false; const c = enCost(it); if (!can(c)) return false; pay(it, c); it.en = el; GS().st.ench++; persist(); return true; }
// xem trước chỉ số sau khi rèn / thăng phẩm / thức tỉnh (cho màn Lò rèn): { now, next } – next null khi không làm được
export function preview(it, k) { if (!it) return null; const now = itemStats(it); let nx = null;
  if (k === 'up' && it.lv < RARS[it.r].max) nx = { ...it, lv: it.lv + 1 }; else if (k === 'aw' && canAwaken(it)) nx = { ...it, aw: (it.aw || 0) + 1 }; else if (k === 'asc' && it.r < RMAX && it.lv >= RARS[it.r].max) nx = { ...it, r: it.r + 1 };
  return { now, next: nx ? itemStats(nx) : null, pNow: power(now), pNext: nx ? itemPower(nx) : null }; }
export function reroll(u, i, rand) { const it = byU(u); if (!it || !it.af[i]) return false; const c = rrCost(it); if (!can(c)) return false; pay(it, c); const old = it.af.splice(i, 1)[0]; rollAff(it, 1, rand || Math.random, Object.keys(mainStats(it)).concat(old[0])); const nw = it.af.pop(); it.af.splice(i, 0, nw || old); GS().st.rr++; persist(); return true; }
export function salvage(u, quiet) { const G = GS(), it = byU(u); if (!it || it.lk) return null; const v = salvVal(it); G.inv = G.inv.filter((x) => x !== it); for (const k in G.eq) if (G.eq[k] === u) delete G.eq[k]; G.sh += v.sh; addGold(v.g); G.st.salv++; if (!quiet) persist(); return v; }
export function salvageMany(maxR) { const G = GS(), eqd = new Set(Object.values(G.eq)), list = G.inv.filter((x) => !x.lk && !eqd.has(x.u) && x.r <= maxR); let g = 0, sh = 0; for (const it of list) { const v = salvage(it.u, true); if (v) { g += v.g; sh += v.sh; } } persist(); return { n: list.length, g, sh }; }
export function lock(u) { const it = byU(u); if (it) { it.lk = it.lk ? 0 : 1; persist(); } }
// mặc: vũ khí → đổi vũ khí của bộ Chiến dịch · giáp → thay món cùng ô · nhẫn chỉ cần gắn
export function equip(u) {
  const G = GS(), it = byU(u); if (!it) return false; const L = S.loadP; G.eq[it.s] = u; it.nw = 0;
  if (it.s === 'wpn') { if (!owns('w', it.b)) grant('w', it.b); L.w = it.b; }
  else if (it.s !== 'ring') { if (!owns('a', it.b)) grant('a', it.b); L.gear = (L.gear || []).filter((g) => ARMOR[g] && ARMOR[g].slot !== it.s).concat(it.b); }
  persist(); return true;
}
export function unequip(s) { const G = GS(), it = G.eq[s] && byU(G.eq[s]); delete G.eq[s]; if (it && s !== 'wpn' && s !== 'ring') S.loadP.gear = (S.loadP.gear || []).filter((g) => g !== it.b); persist(); }
// gói khởi đầu (một lần): 3 món thường để màn Bảo khố không trống
export function starter() { const G = GS(); if (G.gift) return []; G.gift = 1; const R = Math.random, out = [];
  const w = gain({ u: '', s: 'wpn', b: (S.loadP && WEAPON[S.loadP.w] && !WEAPON[S.loadP.w].el ? S.loadP.w : 'sword'), r: 1, t: 0, lv: 0, af: [], set: null, lk: 0, sp: 0, nw: 1 }); rollAff(w, 1, R, ['dmg']); out.push(w);
  out.push(drop({ t: 0, slot: 'ring', min: 1, max: 1 }, R), drop({ t: 0, slot: 'body', max: 1 }, R)); G.sh += 20; for (const it of out) if (it.s === 'wpn' || it.s === 'ring' || !(S.loadP.gear || []).some((g) => ARMOR[g] && ARMOR[g].slot === it.s)) equip(it.u); persist(); return out; }
// mặc món mạnh nhất cho từng ô (vũ khí: chỉ xét món đúng vũ khí đang cầm, để không tự đổi lối đánh)
export function autoEquip() { const G = GS(), L = S.loadP; let n = 0;
  for (const [s] of GSLOTS) { const cand = G.inv.filter((x) => x.s === s && (s !== 'wpn' || x.b === L.w)); if (!cand.length) continue; const best = cand.reduce((a, b) => (itemPower(b) > itemPower(a) ? b : a));
    const cur = G.eq[s] && byU(G.eq[s]), curOn = cur && (s === 'wpn' ? cur.b === L.w : s === 'ring' || (L.gear || []).includes(cur.b));
    const catP = s !== 'wpn' && s !== 'ring' ? (L.gear || []).map((g) => ARMOR[g]).filter((a) => a && a.slot === s).reduce((m, a) => Math.max(m, power(a.st)), 0) : 0;
    if ((!curOn || itemPower(best) > itemPower(cur)) && itemPower(best) > catP && best !== cur) { equip(best.u); n++; } }
  persist(); return n; }
export const newCount = () => GS().inv.filter((x) => x.nw).length;
// (đợt 29 · bộ vẽ) độ hiếm của đồ đang mặc để vẽ hào quang: vũ khí rèn đúng món đang cầm (wr), món giáp hiếm nhất đang mặc (ar). Chỉ đọc, không tạo kho.
export function visRar(wid, gear) {
  const G = S.gear; if (!G || !G.eq || !Array.isArray(G.inv)) return null; let wr = 0, ar = 0; const W = WEAPON[wid], wb = W && (W.base || W.id);
  for (const s in G.eq) { const it = G.inv.find((x) => x.u === G.eq[s]); if (!it) continue;
    if (s === 'wpn') { if (it.b === wid || it.b === wb) wr = it.r | 0; } else if ((s === 'head' || s === 'body' || s === 'feet') && gear && gear.includes(it.b)) ar = Math.max(ar, it.r | 0); }
  return { wr, ar };
}
