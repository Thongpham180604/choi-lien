// Chiến Hồn – nhiệm vụ hằng ngày, chuỗi ngày chơi, thông thạo vũ khí, võ đài xếp hạng
import { S, persist, addGold } from './state.js';

// ---------- nhiệm vụ hằng ngày ----------
export const QPOOL = [
  { id: 'win', vi: 'Thắng {n} trận', en: 'Win {n} matches', n: 3, g: 150 },
  { id: 'kill', vi: 'Hạ gục {n} đối thủ', en: 'Knock out {n} foes', n: 12, g: 140 },
  { id: 'parry', vi: 'Đỡ hoàn hảo {n} lần', en: 'Perfect-parry {n} times', n: 5, g: 150 },
  { id: 'pdodge', vi: 'Né hoàn hảo {n} lần', en: 'Perfect-dodge {n} times', n: 4, g: 150 },
  { id: 'combo', vi: 'Đạt combo {n} đòn', en: 'Land a {n}-hit combo', n: 12, g: 130, max: 1 },
  { id: 'skill', vi: 'Dùng chiêu {n} lần', en: 'Use skills {n} times', n: 25, g: 110 },
  { id: 'rage', vi: 'Kích Nộ Hồn {n} lần', en: 'Trigger Soul Rage {n} times', n: 3, g: 130 },
  { id: 'mob', vi: 'Hạ {n} quái trong Phiêu lưu', en: 'Defeat {n} monsters in Adventure', n: 20, g: 180 },
  { id: 'boss', vi: 'Thắng {n} trận Đấu trùm hoặc hạ trùm vùng', en: 'Beat {n} boss (Boss Rush or region boss)', n: 1, g: 220 },
  { id: 'dealt', vi: 'Gây {n} sát thương', en: 'Deal {n} damage', n: 6000, g: 120 },
  { id: 'rank', vi: 'Thắng {n} trận Xếp hạng', en: 'Win {n} Ranked matches', n: 2, g: 180 },
  { id: 'flaw', vi: 'Thắng {n} trận còn trên 75% máu', en: 'Win {n} match above 75% HP', n: 1, g: 160 }
];
const QI = Object.fromEntries(QPOOL.map((q) => [q.id, q]));
const dkey = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
function seedRand(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
export function daily() {
  const now = new Date(), day = dkey(now);
  if (!S.daily || S.daily.day !== day) {
    const prev = S.daily, y = new Date(now); y.setDate(y.getDate() - 1);
    const streak = prev && prev.day === dkey(y) ? (prev.streak || 1) + 1 : 1;
    const r = seedRand(day + (S.name || '')), pool = QPOOL.slice(), q = [];
    while (q.length < 3) { const i = Math.floor(r() * pool.length); q.push({ id: pool[i].id, p: 0, c: false }); pool.splice(i, 1); }
    S.daily = { day, streak, q, bonus: false }; persist();
  }
  return S.daily;
}
export const qInfo = (id) => QI[id];
export const qText = (q, L) => (L === 'en' ? QI[q.id].en : QI[q.id].vi).replace('{n}', QI[q.id].n.toLocaleString());
export function qAdd(id, v = 1) { const D = daily(); let ch = false; for (const q of D.q) { if (q.id !== id || q.c) continue; const I = QI[id], np = Math.min(I.n, I.max ? Math.max(q.p, v) : q.p + v); if (np !== q.p) { q.p = np; ch = true; } } if (ch) persist(); }
export const qReady = () => daily().q.filter((q) => !q.c && q.p >= QI[q.id].n).length + (daily().bonus ? 0 : 1);
export function qClaim(i) { const D = daily(), q = D.q[i]; if (!q || q.c || q.p < QI[q.id].n) return 0; q.c = true; const g = QI[q.id].g; addGold(g); if (D.q.every((x) => x.c)) { addGold(150); return g + 150; } return g; }
export const streakGold = (s) => 40 + 30 * Math.min(6, (s || 1) - 1);
export function claimStreak() { const D = daily(); if (D.bonus) return 0; D.bonus = true; const g = streakGold(D.streak); addGold(g); return g; }

export { MSTEP, mPts, mStars, mNext, mAdd, mStarTxt } from './state.js';

// ---------- võ đài xếp hạng ----------
export const TIERS = [
  { vi: 'Đồng', en: 'Bronze', c: '#c98a4e', at: 0, lv: 2 },
  { vi: 'Bạc', en: 'Silver', c: '#c9d0de', at: 100, lv: 3 },
  { vi: 'Vàng', en: 'Gold', c: '#ffd34e', at: 250, lv: 4 },
  { vi: 'Bạch Kim', en: 'Platinum', c: '#7ae0d0', at: 450, lv: 6 },
  { vi: 'Kim Cương', en: 'Diamond', c: '#7ab8ff', at: 700, lv: 7 },
  { vi: 'Cao Thủ', en: 'Master', c: '#b48aff', at: 1000, lv: 8 },
  { vi: 'Huyền Thoại', en: 'Legend', c: '#ff5a6a', at: 1400, lv: 10 }
];
export const rankPts = () => (S.rank && S.rank.pts) || 0;
export const tierOf = (p = rankPts()) => { let t = 0; for (let i = 0; i < TIERS.length; i++) if (p >= TIERS[i].at) t = i; return t; };
// đối thủ theo bậc: cấp máy, hệ số máu và sát thương
export function rankFoe(t) { const T = TIERS[t]; return { lv: T.lv, hp: 0.82 + t * 0.12, dmg: 0.72 + t * 0.09 }; }
export function rankResult(win) {
  if (!S.rank) S.rank = { pts: 0, best: 0, w: 0, l: 0, streak: 0 };
  const R = S.rank, t0 = tierOf(R.pts); let d;
  if (win) { R.w++; R.streak = Math.max(1, R.streak + 1); d = 25 + Math.min(15, (R.streak - 1) * 5); }
  else { R.l++; R.streak = 0; d = -(12 + t0 * 2); }
  // không rớt xuống dưới mốc của bậc hiện tại (bảo vệ bậc)
  R.pts = Math.max(TIERS[t0].at, R.pts + d); if (!win && R.pts === TIERS[t0].at) d = 0;
  const t1 = tierOf(R.pts), up = t1 > t0; if (R.pts > R.best) R.best = R.pts; persist();
  return { d, pts: R.pts, tier: t1, up, gold: win ? 45 + t0 * 25 + (up ? 200 + t1 * 100 : 0) : 10 };
}
