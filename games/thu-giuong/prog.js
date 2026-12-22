// Thủ Giường – hồ sơ người chơi: cấp độ, kinh nghiệm, mở khoá trang phục/hào quang, thống kê, thành tích
import { SKINS } from './atlas.js';
const Hub = window.Hub;
export const AURAS = [
  { id: 'none', vi: 'Không', en: 'None', col: null, lvl: 0 },
  { id: 'ember', vi: 'Than hồng', en: 'Ember', col: [1, 0.55, 0.2], lvl: 2 },
  { id: 'frost', vi: 'Sương giá', en: 'Frost', col: [0.55, 0.9, 1], lvl: 4 },
  { id: 'leaf', vi: 'Lá non', en: 'Sprout', col: [0.45, 1, 0.45], lvl: 7 },
  { id: 'royal', vi: 'Hoàng kim', en: 'Royal gold', col: [1, 0.85, 0.3], lvl: 10 },
  { id: 'void', vi: 'Hư không', en: 'Void', col: [0.7, 0.4, 1], lvl: 13 },
  { id: 'rose', vi: 'Hoa hồng', en: 'Rose', col: [1, 0.45, 0.7], lvl: 16 },
  { id: 'storm', vi: 'Sấm sét', en: 'Storm', col: [0.75, 0.85, 1], lvl: 20 },
  { id: 'rainbow', vi: 'Cầu vồng', en: 'Rainbow', col: 'rainbow', lvl: 25 },
];
export const KILLFX = [
  { id: 'poof', vi: 'Khói', en: 'Poof', lvl: 0 },
  { id: 'confetti', vi: 'Hoa giấy', en: 'Confetti', lvl: 6 },
  { id: 'firework', vi: 'Pháo hoa', en: 'Firework', lvl: 12 },
  { id: 'hearts', vi: 'Trái tim', en: 'Hearts', lvl: 17 },
  { id: 'lightning', vi: 'Sét đánh', en: 'Lightning', lvl: 24 },
  { id: 'blocks', vi: 'Mưa khối', en: 'Block rain', lvl: 30 },
];
const DEF = { xp: 0, level: 1, skin: 'scout', tone: 0, aura: 'none', killfx: 'poof', stats: { matches: 0, wins: 0, kills: 0, finals: 0, beds: 0, deaths: 0, placed: 0, broken: 0, voids: 0, time: 0, best: 0 }, camp: {}, prac: {}, daily: {},
  set: { sens: 1, fov: 78, cam: 0, autoJump: true, invertY: false, quality: -1, qAuto1: true, bob: true, shake: true, hints: true, autoSprint: false }, seen: {} };
export function loadProfile() { const p = Hub.get('profile', null); const o = JSON.parse(JSON.stringify(DEF)); if (p) { Object.assign(o, p); o.stats = Object.assign({}, DEF.stats, p.stats || {}); o.set = Object.assign({}, DEF.set, p.set || {}); if (!(p.set && p.set.qAuto1)) { o.set.quality = -1; o.set.qAuto1 = true; } /* [tgB] chuyển 1 lần sang chất lượng Tự động (giữ 60 khung/giây, nâng đồ hoạ khi máy dư sức) */ o.camp = p.camp || {}; o.prac = p.prac || {}; o.daily = p.daily || {}; o.seen = p.seen || {}; } return o; }
export function saveProfile(p) { Hub.set('profile', p); }
export const xpNeed = (lv) => 120 + (lv - 1) * 45;
export function addXp(prof, n) {
  prof.xp += n; let ups = 0;
  while (prof.xp >= xpNeed(prof.level)) { prof.xp -= xpNeed(prof.level); prof.level++; ups++; }
  return ups;
}
export function unlockedAt(lvl) { const out = []; for (const s of SKINS) if (s.lvl === lvl) out.push(['skin', s]); for (const a of AURAS) if (a.lvl === lvl) out.push(['aura', a]); for (const k of KILLFX) if (k.lvl === lvl) out.push(['killfx', k]); return out; }
export function nextUnlock(lvl) { let best = null; for (const list of [SKINS, AURAS, KILLFX]) for (const s of list) if (s.lvl > lvl && (!best || s.lvl < best.lvl)) best = s; return best; }
