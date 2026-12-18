// Chiến Hồn – dữ liệu lưu của người chơi
import { WEAPONS, SKILLS, ARMORS, WEAPON, SKILL, ARMOR, TRAIN, SKILL_MAX } from './data.js';
const Hub = window.Hub;
const VERSION = 1;
function fresh() {
  return { v: VERSION, gold: 150, owned: { w: WEAPONS.filter((w) => !w.price).map((w) => w.id), s: SKILLS.filter((s) => !s.price).map((s) => s.id), a: [] },
    slv: {}, wlv: {}, train: { hp: 0, atk: 0, en: 0, def: 0 },
    load: { w: 'sword', s: ['beam', 'orb', 'blink'], gear: [], col: '#e8536f', look: { skin: '#f3d2b5', hair: 'spiky', hairC: '#1e1a2a' } },
    loadP: null,
    load2: { w: 'katana', s: ['fire', 'blink', 'shield'], gear: [], col: '#5ad8ff', look: { skin: '#e8b98f', hair: 'tied', hairC: '#5a8fe0' } },
    camp: { stars: {} }, adv: null, stats: { wins: 0, losses: 0, kills: 0, parries: 0, maxCombo: 0, bosses: 0, played: 0 }, best: { surv: 0, squad: 0 },
    opt: { quality: 1, diff: 2, map: 'temple', rounds: 3, squadN: 3, bars: 1 }, name: '' };
}
function load() { const raw = Hub.get('save', null); const b = fresh(); if (!raw || raw.v !== VERSION) return b; const s = Object.assign(b, raw); s.owned = Object.assign(fresh().owned, raw.owned || {}); s.opt = Object.assign(fresh().opt, raw.opt || {}); s.stats = Object.assign(fresh().stats, raw.stats || {}); s.load = Object.assign(fresh().load, raw.load || {}); s.load2 = Object.assign(fresh().load2, raw.load2 || {}); s.best = Object.assign(fresh().best, raw.best || {}); return s; }
export const S = load();
// bộ đồ riêng cho Chiến dịch + Phiêu lưu (chỉ đồ đã sở hữu); S.load là bộ đồ chế độ tự do (mở hết)
if (!S.loadP) S.loadP = JSON.parse(JSON.stringify(S.load));
let tm = 0; export function persist(now) { clearTimeout(tm); if (now) Hub.set('save', S); else tm = setTimeout(() => Hub.set('save', S), 300); }
window.addEventListener('pagehide', () => Hub.set('save', S));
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
// Thông số đấu sĩ của người chơi cho Battle.fighter
export function playerSpec(L, opt) {
  const o = opt || {}, prog = o.progress !== false, lv = (o.level || 1);
  const slv = {}; for (const id of L.s) slv[id] = prog ? skLv(id) : 1;
  return { w: L.w, s: L.s, slv, gear: L.gear, col: L.col, look: { ...L.look, outfit: L.col, pants: '#2a2638' }, train: prog ? S.train : {}, dmgMul: (prog ? (1 + 0.06 * wLv(L.w)) * (1 + 0.02 * mStars(L.w)) : 1) * (1 + 0.03 * (lv - 1)), hp: 1 + 0.04 * (lv - 1), name: o.name || 'Bạn' };
}
// ---------- thông thạo vũ khí: thắng nhiều bằng một loại vũ khí → sao, mỗi sao +2% sát thương ----------
export const MSTEP = [3, 10, 25, 50, 100];
const mkey = (id) => { const w = WEAPON[id]; return w ? w.base || w.id : id; };
export const mPts = (id) => (S.wm && S.wm[mkey(id)]) || 0;
export const mStars = (id) => { const p = mPts(id); let s = 0; for (const t of MSTEP) if (p >= t) s++; return s; };
export const mNext = (id) => MSTEP.find((t) => mPts(id) < t) || null;
export function mAdd(id, v) { if (!S.wm) S.wm = {}; const k = mkey(id), before = mStars(id); S.wm[k] = Math.round(((S.wm[k] || 0) + v) * 10) / 10; persist(); return mStars(id) > before; }
export const mStarTxt = (id) => { const s = mStars(id); return '★'.repeat(s) + '☆'.repeat(5 - s); };

export { TRAIN, SKILL_MAX };
