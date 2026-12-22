// Chiến Hồn – nhiệm vụ ngày/tuần, chuỗi ngày chơi, thông thạo vũ khí, võ đài xếp hạng theo mùa
import { S, persist, addGold, RANK0 } from './state.js';

// đồng hồ thay được (test)
let clock = () => new Date();
export const _setClock = (f) => { clock = f || (() => new Date()); };

// ---------- ngày / tuần (theo giờ máy, không cần mạng) ----------
const dkey = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
const dnum = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const knum = (k) => { const m = /^(\d+)-(\d+)-(\d+)$/.exec(k || ''); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : null; };
// tuần bắt đầu thứ Hai: số ngày của thứ Hai đầu tuần
const wnum = (d) => dnum(d) - ((d.getDay() + 6) % 7);
function seedRand(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
function pick(pool, n, seed) { const r = seedRand(seed), p = pool.slice(), out = []; while (out.length < n && p.length) { const i = Math.floor(r() * p.length); out.push({ id: p[i].id, p: 0, c: false }); p.splice(i, 1); } return out; }

// ---------- nhiệm vụ hằng ngày ----------
// max: tiến độ là giá trị lớn nhất (không cộng dồn). Vàng cân với thu nhập trận: thắng 1 trận ≈ 60–150 vàng.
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
  { id: 'flaw', vi: 'Thắng {n} trận còn trên 75% máu', en: 'Win {n} match above 75% HP', n: 1, g: 160 },
  { id: 'hard', vi: 'Thắng {n} trận ở độ khó Đại sư trở lên', en: 'Win {n} match on Master or harder', n: 1, g: 200 },
  { id: 'squad', vi: 'Thắng {n} trận Một chọi đội', en: 'Win {n} Squad fights', n: 2, g: 170 },
  { id: 'surv', vi: 'Trụ tới đợt {n} trong Sinh tồn', en: 'Reach wave {n} in Survival', n: 6, g: 160, max: 1 },
  { id: 'wst', vi: 'Thắng liền {n} trận không thua', en: 'Win {n} matches in a row', n: 3, g: 180, max: 1 },
  { id: 'exp', vi: 'Vượt {n} tầng Viễn chinh', en: 'Clear {n} Expedition floors', n: 4, g: 170 },
  { id: 'forge', vi: 'Rèn / tẩy luyện trang bị {n} lần', en: 'Forge or reroll gear {n} times', n: 3, g: 130 },
  { id: 'salv', vi: 'Phân giải {n} trang bị', en: 'Salvage {n} pieces of gear', n: 4, g: 110 }
];
// nhiệm vụ tuần: mục tiêu lớn, thưởng ≈ 3 nhiệm vụ ngày
export const WPOOL = [
  { id: 'win', vi: 'Thắng {n} trận', en: 'Win {n} matches', n: 20, g: 500 },
  { id: 'kill', vi: 'Hạ gục {n} đối thủ', en: 'Knock out {n} foes', n: 80, g: 450 },
  { id: 'parry', vi: 'Đỡ hoàn hảo {n} lần', en: 'Perfect-parry {n} times', n: 40, g: 500 },
  { id: 'pdodge', vi: 'Né hoàn hảo {n} lần', en: 'Perfect-dodge {n} times', n: 25, g: 450 },
  { id: 'boss', vi: 'Hạ {n} trùm', en: 'Defeat {n} bosses', n: 5, g: 600 },
  { id: 'rank', vi: 'Thắng {n} trận Xếp hạng', en: 'Win {n} Ranked matches', n: 10, g: 600 },
  { id: 'flaw', vi: 'Thắng {n} trận còn trên 75% máu', en: 'Win {n} matches above 75% HP', n: 6, g: 500 },
  { id: 'mob', vi: 'Hạ {n} quái trong Phiêu lưu', en: 'Defeat {n} Adventure monsters', n: 150, g: 500 },
  { id: 'skill', vi: 'Dùng chiêu {n} lần', en: 'Use skills {n} times', n: 200, g: 400 },
  { id: 'dealt', vi: 'Gây {n} sát thương', en: 'Deal {n} damage', n: 80000, g: 450 },
  { id: 'hard', vi: 'Thắng {n} trận ở độ khó Đại sư trở lên', en: 'Win {n} matches on Master or harder', n: 6, g: 650 },
  { id: 'modes', vi: 'Thắng ở {n} chế độ khác nhau', en: 'Win in {n} different modes', n: 4, g: 550 },
  { id: 'combo', vi: 'Đạt combo {n} đòn', en: 'Land a {n}-hit combo', n: 25, g: 500, max: 1 },
  { id: 'wst', vi: 'Thắng liền {n} trận không thua', en: 'Win {n} matches in a row', n: 6, g: 600, max: 1 },
  { id: 'surv', vi: 'Trụ tới đợt {n} trong Sinh tồn', en: 'Reach wave {n} in Survival', n: 12, g: 500, max: 1 },
  { id: 'exp', vi: 'Vượt {n} tầng Viễn chinh', en: 'Clear {n} Expedition floors', n: 25, g: 600 },
  { id: 'forge', vi: 'Rèn / tẩy luyện trang bị {n} lần', en: 'Forge or reroll gear {n} times', n: 15, g: 500 },
  { id: 'gearE', vi: 'Nhận {n} trang bị Sử thi trở lên', en: 'Obtain {n} Epic-or-better items', n: 2, g: 650 }
];
export const DAILY_BONUS = 150, WEEKLY_BONUS = 400;
const QI = Object.fromEntries(QPOOL.map((q) => [q.id, q])), WI = Object.fromEntries(WPOOL.map((q) => [q.id, q]));
const okList = (L, I) => Array.isArray(L) && L.every((q) => q && I[q.id]);

// chuỗi ngày: mốc thưởng một lần (cộng khi nhận thưởng chuỗi hôm đó)
export const STREAK_MS = [{ d: 3, g: 100 }, { d: 7, g: 300 }, { d: 14, g: 600 }, { d: 30, g: 1200 }, { d: 60, g: 2000 }, { d: 100, g: 3000 }];
export const FREEZE_MAX = 2; // bùa giữ chuỗi: nhận 1 bùa mỗi 7 ngày liên tiếp, tự dùng khi lỡ đúng 1 ngày
export function daily() {
  const now = clock(), day = dkey(now);
  if (!S.daily || S.daily.day !== day || !okList(S.daily.q, QI)) {
    const prev = S.daily && S.daily.day !== day ? S.daily : null, P = S.prog, gap = prev ? dnum(now) - knum(prev.day) : null;
    // đồng hồ máy lùi về trước (đổi giờ / chỉnh tay): giữ nguyên ngày cũ, không làm mới nhiệm vụ (chống nhận thưởng lặp)
    if (prev && gap != null && gap < 0 && okList(prev.q, QI)) return S.daily;
    let streak = 1, saved = false;
    if (prev && gap === 1) streak = (prev.streak || 1) + 1;
    else if (prev && gap === 2 && (P.freeze || 0) > 0) { P.freeze--; streak = (prev.streak || 1) + 1; saved = true; }
    else if (S.daily && S.daily.day === day) streak = S.daily.streak || 1; // chỉ sửa danh sách hỏng
    if (prev && streak > 1 && streak % 7 === 0) P.freeze = Math.min(FREEZE_MAX, (P.freeze || 0) + 1);
    P.bestStreak = Math.max(P.bestStreak || 0, streak);
    S.daily = { day, streak, q: pick(QPOOL, 3, day + (S.name || '')), bonus: S.daily && S.daily.day === day ? !!S.daily.bonus : false, saved }; persist();
  }
  return S.daily;
}
export function weekly() {
  const wk = wnum(clock());
  if (S.weekly && typeof S.weekly.wk === 'number' && S.weekly.wk > wk && okList(S.weekly.q, WI)) return S.weekly; // đồng hồ lùi
  if (!S.weekly || S.weekly.wk !== wk || !okList(S.weekly.q, WI)) { S.weekly = { wk, q: pick(WPOOL, 3, 'w' + wk + (S.name || '')), bonus: false }; persist(); }
  return S.weekly;
}
export const weekLeft = () => { const d = clock(); return 7 - ((d.getDay() + 6) % 7); }; // số ngày còn lại kể cả hôm nay
export const qInfo = (id) => QI[id];
export const wInfo = (id) => WI[id];
const fmt = (I, L) => (L === 'en' ? I.en : I.vi).replace('{n}', I.n.toLocaleString());
export const qText = (q, L) => (QI[q.id] ? fmt(QI[q.id], L) : '');
export const wText = (q, L) => (WI[q.id] ? fmt(WI[q.id], L) : '');
function bump(list, I, id, v) {
  let ch = false;
  for (const q of list) {
    if (q.id !== id || q.c) continue; const D = I[id];
    if (id === 'modes') { if (!Array.isArray(q.m)) q.m = []; if (!q.m.includes(v)) { q.m.push(v); q.p = Math.min(D.n, q.m.length); ch = true; } continue; }
    const np = Math.min(D.n, D.max ? Math.max(q.p, v) : q.p + v); if (np !== q.p) { q.p = np; ch = true; }
  }
  return ch;
}
// id 'modes': v là tên chế độ
export function qAdd(id, v = 1) { const a = bump(daily().q, QI, id, v), b = bump(weekly().q, WI, id, v); if (a || b) persist(); }
export const qReady = () => daily().q.filter((q) => !q.c && q.p >= QI[q.id].n).length + (daily().bonus ? 0 : 1);
export const wReady = () => weekly().q.filter((q) => !q.c && q.p >= WI[q.id].n).length;
export function qClaim(i) { const D = daily(), q = D.q[i]; if (!q || q.c || q.p < QI[q.id].n) return 0; q.c = true; const g = QI[q.id].g; addGold(g); if (D.q.every((x) => x.c)) { addGold(DAILY_BONUS); return g + DAILY_BONUS; } return g; }
export function wClaim(i) { const D = weekly(), q = D.q[i]; if (!q || q.c || q.p < WI[q.id].n) return 0; q.c = true; let g = WI[q.id].g; if (D.q.every((x) => x.c) && !D.bonus) { D.bonus = true; g += WEEKLY_BONUS; S.prog.weeks = (S.prog.weeks || 0) + 1; } addGold(g); return g; }
export const streakGold = (s) => 40 + 30 * Math.min(6, (s || 1) - 1);
// mốc chuỗi đã đạt nhưng chưa nhận (bùa / vàng)
export const streakMsDue = (s = daily().streak) => STREAK_MS.filter((m) => s >= m.d && !S.prog.sDays[m.d]);
export const nextStreakMs = (s = daily().streak) => STREAK_MS.find((m) => s < m.d) || null;
export function claimStreak() { const D = daily(); if (D.bonus) return 0; D.bonus = true; let g = streakGold(D.streak); for (const m of streakMsDue(D.streak)) { S.prog.sDays[m.d] = 1; g += m.g; } addGold(g); return g; }

export { MSTEP, mPts, mStars, mNext, mAdd, mStarTxt, TRAILS, MREW, wCos, setTrail, trailsFor } from './state.js';

// ---------- võ đài xếp hạng ----------
export const TIERS = [
  { vi: 'Đồng', en: 'Bronze', c: '#b98a62', at: 0, lv: 2 },
  { vi: 'Bạc', en: 'Silver', c: '#bfc2c4', at: 100, lv: 3 },
  { vi: 'Vàng', en: 'Gold', c: '#cdb27a', at: 250, lv: 4 },
  { vi: 'Bạch Kim', en: 'Platinum', c: '#a9c2ba', at: 450, lv: 6 },
  { vi: 'Kim Cương', en: 'Diamond', c: '#9fb6cc', at: 700, lv: 7 },
  { vi: 'Cao Thủ', en: 'Master', c: '#a998c4', at: 1000, lv: 8 },
  { vi: 'Huyền Thoại', en: 'Legend', c: '#d9705a', at: 1400, lv: 10 }
];
// ---------- mùa giải: mỗi tháng dương lịch một mùa ----------
// Hết mùa: thưởng theo bậc cao nhất trong mùa (phải đấu ít nhất 1 trận), hạ mềm 2 bậc, danh hiệu mùa từ bậc Vàng.
export const SEASONS = [
  ['Mùa Khai Xuân', 'Season of First Spring'], ['Mùa Đào Hoa', 'Season of Peach Blossom'], ['Mùa Thanh Minh', 'Season of Clear Light'],
  ['Mùa Sấm Hạ', 'Season of Summer Thunder'], ['Mùa Liệt Dương', 'Season of the Blazing Sun'], ['Mùa Hỏa Vân', 'Season of Fire Clouds'],
  ['Mùa Thu Phong', 'Season of Autumn Wind'], ['Mùa Trăng Rằm', 'Season of the Full Moon'], ['Mùa Sương Giáng', 'Season of Frostfall'],
  ['Mùa Lập Đông', 'Season of Winter’s Gate'], ['Mùa Băng Tuyết', 'Season of Ice and Snow'], ['Mùa Tất Niên', 'Season of Year’s End']
];
export const SEASON_GOLD = [150, 300, 550, 900, 1400, 2000, 3000];
// mốc số trận thắng trong mùa (nhận một lần mỗi mùa)
export const SEASON_WINS = [{ n: 3, g: 150 }, { n: 10, g: 350 }, { n: 20, g: 600 }, { n: 35, g: 1000 }];
export const seasonId = (d = clock()) => d.getFullYear() * 12 + d.getMonth();
export const seasonName = (sid = seasonId(), L) => { const s = SEASONS[((sid % 12) + 12) % 12]; return (L === 'en' ? s[1] : s[0]) + ' ' + Math.floor(sid / 12); };
export function seasonDaysLeft(d = clock()) { const end = new Date(d.getFullYear(), d.getMonth() + 1, 1); return Math.max(1, Math.round((dnum(end) - dnum(d)))); }
function R0() { if (!S.rank) S.rank = RANK0(); const R = S.rank; for (const k in RANK0()) if (R[k] === undefined) R[k] = RANK0()[k]; return R; }
// gọi trước mọi truy cập điểm hạng: chuyển mùa nếu sang tháng mới
export function seasonCheck() {
  const R = R0(), cur = seasonId();
  if (R.sid == null) { R.sid = cur; R.sPeak = tierOf(R.pts, true); persist(); return null; }
  if (typeof R.sid !== 'number' || !isFinite(R.sid)) { R.sid = cur; persist(); return null; }
  if (R.sid >= cur) return null; // cùng mùa, hoặc đồng hồ máy lùi: không chuyển mùa (tránh nhận thưởng mùa lặp)
  if (R.pend) addGold(R.pend.gold); // phần thưởng mùa trước chưa nhận: tự cộng
  R.pend = null;
  if (R.sm > 0) {
    const peak = Math.max(R.sPeak || 0, tierOf(R.pts, true));
    // mốc thắng trong mùa đã đạt nhưng quên nhận: gộp vào thưởng cuối mùa thay vì mất trắng
    const wg = SEASON_WINS.reduce((a, m, i) => a + (R.sw >= m.n && !R.sClaim.includes(i) ? m.g : 0), 0);
    R.pend = { sid: R.sid, peak, gold: SEASON_GOLD[peak] + wg };
    if (wg) R.pend.wins = wg;
    R.hist.push({ sid: R.sid, peak, pts: R.pts, w: R.sw }); if (R.hist.length > 24) R.hist.shift();
    R.seasons = (R.seasons || 0) + 1;
    if (peak >= 2) S.titles['sz' + peak] = 1;
  }
  const t = tierOf(R.pts, true); R.pts = TIERS[Math.max(0, t - 2)].at; R.streak = 0;
  R.sid = cur; R.sPeak = tierOf(R.pts, true); R.sw = 0; R.sm = 0; R.sClaim = [];
  persist(); return R.pend;
}
export function claimSeason() { const R = R0(); if (!R.pend) return 0; const g = R.pend.gold; R.pend = null; addGold(g); return g; }
export function claimSeasonWins(i) { const R = R0(), M = SEASON_WINS[i]; if (!M || R.sw < M.n || R.sClaim.includes(i)) return 0; R.sClaim.push(i); addGold(M.g); return M.g; }
export function seasonReady() { if (!S.rank) return 0; const R = S.rank; return (R.pend ? 1 : 0) + SEASON_WINS.filter((m, i) => R.sw >= m.n && !(R.sClaim || []).includes(i)).length; }
export const rankPts = () => { if (S.rank) seasonCheck(); return (S.rank && S.rank.pts) || 0; };
export const tierOf = (p, raw) => { if (p == null) p = raw ? 0 : rankPts(); let t = 0; for (let i = 0; i < TIERS.length; i++) if (p >= TIERS[i].at) t = i; return t; };
// đối thủ theo bậc: cấp máy, hệ số máu và sát thương
export function rankFoe(t) { const T = TIERS[t]; return { lv: T.lv, hp: 0.82 + t * 0.12, dmg: 0.72 + t * 0.09 }; }
export function rankResult(win) {
  R0(); seasonCheck();
  const R = S.rank, t0 = tierOf(R.pts, true); let d;
  R.sm++;
  if (win) { R.w++; R.sw++; R.streak = Math.max(1, R.streak + 1); d = 25 + Math.min(15, (R.streak - 1) * 5); }
  else { R.l++; R.streak = 0; d = -(12 + t0 * 2); }
  // không rớt xuống dưới mốc của bậc hiện tại (bảo vệ bậc)
  R.pts = Math.max(TIERS[t0].at, R.pts + d); if (!win && R.pts === TIERS[t0].at) d = 0;
  const t1 = tierOf(R.pts, true), up = t1 > t0; if (R.pts > R.best) R.best = R.pts; R.sPeak = Math.max(R.sPeak || 0, t1); persist();
  return { d, pts: R.pts, tier: t1, up, gold: win ? 45 + t0 * 25 + (up ? 200 + t1 * 100 : 0) : 10 };
}
