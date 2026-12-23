// Tiến trình dài hạn: sao, mở khóa, cây nâng cấp. Thuần (lưu/đọc qua hàm get/set truyền vào).
import { MAPS, CAMPAIGN, META, META_COST, TOWERS, HEROES } from './data.js';

export function fresh() { return { v: 2, best: {}, hardWin: {}, endless: {}, meta: {}, hero: 'knight', seen: 0 }; }
// đọc lưu trữ (chuyển dữ liệu cũ: Hub 'stars' [4 bản đồ])
export function load(get) {
  let s = get('save2', null);
  if (!s || s.v !== 2) {
    s = fresh(); const old = get('stars', null);
    if (Array.isArray(old)) old.forEach((v, i) => { if (v > 0 && MAPS[i]) s.best[i] = [0, Math.min(3, v | 0), 0]; });
  }
  for (const k of ['best', 'hardWin', 'endless', 'meta']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  if (!HEROES.some((h) => h.id === s.hero)) s.hero = 'knight';
  return s;
}
export const won = (s, m) => !!(s.best[m] && s.best[m].some((v) => v > 0));
export const mapStars = (s, m) => (s.best[m] ? Math.max(...s.best[m]) : 0);
// số bản đồ chiến dịch đã mở: bản đồ đầu + mỗi bản đồ thắng mở bản kế tiếp
export function reach(s) { let r = 0; CAMPAIGN.forEach((m, ci) => { if (won(s, m)) r = Math.max(r, ci + 1); }); return Math.min(CAMPAIGN.length - 1, r); }
export const mapOpen = (s, m) => CAMPAIGN.indexOf(m) <= reach(s);
export const towerOpen = (s, ti) => TOWERS[ti].unlock <= reach(s);
export const heroOpen = (s, h) => h.unlock <= reach(s);
export const endlessOpen = (s, m) => won(s, m);
// sao: tối đa 3 theo mạng + 1 thắng Khó + 1 đợt 25 vô tận
export function totalStars(s) { let n = 0; for (const m of MAPS.map((x) => x.id)) { n += mapStars(s, m); if (s.hardWin[m]) n++; if ((s.endless[m] || 0) >= 25) n++; } return n; }
export const maxStars = () => MAPS.length * 5;
export const rank = (s, id) => Math.max(0, Math.min(3, s.meta[id] | 0));
export function spent(s) { let n = 0; for (const m of META) for (let r = 0; r < rank(s, m.id); r++) n += META_COST[r]; return n; }
export const avail = (s) => totalStars(s) - spent(s);
export function buyMeta(s, id) { const r = rank(s, id); if (r >= 3 || avail(s) < META_COST[r]) return false; s.meta[id] = r + 1; return true; }
export function resetMeta(s) { s.meta = {}; }
export function starsFor(lives, max) { const f = lives / max; return lives <= 0 ? 0 : f >= 0.9 ? 3 : f >= 0.5 ? 2 : 1; }
// ghi kết quả ván; trả về { newStars }
export function record(s, m, diff, stars, endlessWave) {
  const before = totalStars(s);
  if (endlessWave != null) s.endless[m] = Math.max(s.endless[m] || 0, endlessWave);
  else if (stars > 0) { const b = s.best[m] || [0, 0, 0]; b[diff] = Math.max(b[diff] || 0, stars); s.best[m] = b; if (diff === 2) s.hardWin[m] = true; }
  return { newStars: totalStars(s) - before };
}
// hệ số áp vào trận
export function mods(s) {
  const v = (id) => { const r = rank(s, id); return r ? META.find((m) => m.id === id).v[r - 1] : 0; };
  const dmg = {}; TOWERS.forEach((t) => (dmg[t.id] = 1));
  for (const m of META) if (m.tw) for (const id of m.tw) dmg[id] += v(m.id);
  return { startGold: v('gold'), lives: v('lives'), cost: 1 - v('eng'), dmg, chill: v('chill'), soldierHp: 1 + v('drill'), respawn: 1 - v('drill') * 0.6,
    sell: rank(s, 'salvage') ? v('salvage') : 0.6, meteor: 1 + v('meteor'), meteorCd: 1 - rank(s, 'meteor') * 0.1, militia: 1 + v('militia'), militiaN: rank(s, 'militia') >= 3 ? 1 : 0, hero: 1 + v('hero') };
}
export const NOMODS = mods(fresh());
