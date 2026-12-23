// Sinh đợt quái tất định (cùng bản đồ + đợt → cùng đội hình) để xem trước đợt chính xác. Thuần, không DOM.
import { ENEMIES, MAPS, CAMPAIGN, DIFFS } from './data.js';

export function rng32(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// "Độ nguy hiểm" mỗi con (để chia ngân sách đợt)
export const THREAT = { slime: 1, runner: 1, orc: 3.2, wolf: 2.2, bat: 1.8, wyvern: 5.5, shaman: 2.6, mother: 4.2, slimelet: 0.6, warden: 3, golem: 13, ghost: 2.4, imp: 1.9, yeti: 7, beetle: 2.4, mole: 2.8, knight: 7 };
const ALL = ['slime', 'runner', 'wolf', 'bat', 'orc', 'imp', 'mole', 'beetle', 'ghost', 'shaman', 'warden', 'mother', 'wyvern', 'yeti', 'knight', 'golem'];
const BOSSES = ['kingslime', 'colossus', 'blackdrake', 'lich'];

export const campaignIndex = (mapIdx) => Math.max(0, CAMPAIGN.indexOf(mapIdx));
// hệ số máu theo đợt / bản đồ / độ khó
export function hpMul(mapIdx, w, diff = 1, endless = false) {
  const ci = campaignIndex(mapIdx), base = 1 + 0.045 * w + 0.0026 * w * w + (endless && w > 20 ? 0.002 * Math.pow(w - 20, 2.4) : 0);
  return base * (1 + 0.015 * ci) * DIFFS[diff].hp;
}
export function budget(mapIdx, w, endless = false) { const ci = campaignIndex(mapIdx); return (8 + 2.4 * w + 0.1 * w * w) * (1 + 0.03 * ci) * (endless ? 1.1 : 1); }
// quái có thể xuất hiện ở đợt w
export function poolAt(map, w, endless = false) {
  if (endless) { const n = Math.min(ALL.length, 3 + Math.floor(w / 2)); const s = new Set(map.pool.slice(0, 2)); for (let i = 0; i < n; i++) s.add(ALL[i]); return [...s]; }
  const N = map.waves, out = [];
  map.pool.forEach((e, k) => { const at = k === 0 ? 0 : Math.round(1 + (k - 1) * (N * 0.72 - 1) / Math.max(1, map.pool.length - 2)) + (k === 1 ? 1 : 0); if (w >= at) out.push(e); });
  return out;
}
// Trả về { spawns: [{ t, e, path, boss }], dur, boss } – t giây tính từ đầu đợt
export function makeWave(mapIdx, w, diff = 1, endless = false) {
  const map = MAPS[mapIdx], np = map.paths.length, r = rng32(mapIdx * 7919 + w * 104729 + (endless ? 99991 : 0) + 17);
  const pool = poolAt(map, w, endless), spawns = [];
  const last = !endless && w === map.waves - 1, bossW = endless ? (w + 1) % 10 === 0 : last;
  let B = budget(mapIdx, w, endless) * (!endless && w === Math.floor(map.waves / 2) ? 1.35 : 1);
  if (bossW) B *= 0.55;
  const ng = Math.min(pool.length, 1 + (w >= 3 ? 1 : 0) + (w >= 8 ? 1 : 0));
  // chọn loại: ưu tiên loại mới nhất được mở + ngẫu nhiên
  const picks = [];
  const newest = pool[pool.length - 1];
  if (w > 0 && !picks.includes(newest)) picks.push(newest);
  let guard = 0; while (picks.length < ng && guard++ < 40) { const e = pool[Math.floor(r() * pool.length)]; if (!picks.includes(e)) picks.push(e); }
  if (!picks.length) picks.push(pool[0]);
  let t0 = 0;
  picks.forEach((e, gi) => {
    const share = B / picks.length, n = Math.max(1, Math.round(share / THREAT[e])), D = ENEMIES[e];
    const gap = Math.max(0.35, Math.min(2.4, (0.5 + THREAT[e] * 0.11) / Math.sqrt(D.sp)));
    for (let i = 0; i < n; i++) spawns.push({ t: t0 + i * gap, e, path: (gi + i) % np, boss: false });
    t0 += n * gap * 0.55 + 1.5;
  });
  if (bossW) {
    const be = endless ? BOSSES[Math.floor(w / 10) % BOSSES.length] : map.boss;
    spawns.push({ t: t0 + 2, e: be, path: 0, boss: true });
  }
  spawns.sort((a, b) => a.t - b.t);
  return { spawns, dur: spawns.length ? spawns[spawns.length - 1].t : 0, boss: bossW };
}
// Xem trước: [[loại, số lượng], …]
export function preview(wave) { const m = new Map(); for (const s of wave.spawns) m.set(s.e, (m.get(s.e) || 0) + 1); return [...m]; }
