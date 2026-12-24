// Bed War – hồ sơ người chơi: cấp độ, kinh nghiệm, mở khoá trang phục/hào quang, thống kê, thành tích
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
const DEF = { xp: 0, level: 1, skin: 'scout', tone: 0, aura: 'none', killfx: 'poof', rp: 0, title: 'rookie', bedfx: 'splinter', dance: 'cheer', stats: { matches: 0, wins: 0, kills: 0, finals: 0, beds: 0, deaths: 0, placed: 0, broken: 0, voids: 0, time: 0, best: 0, mvps: 0, missions: 0 }, camp: {}, prac: {}, daily: {},
  set: { sens: 1, fov: 78, cam: 0, autoJump: true, invertY: false, quality: -1, qAuto1: true, bob: true, shake: true, dmgNum: true, hints: true, autoSprint: false }, seen: {} };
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
// ---------- [w31] hạng, nhiệm vụ ngày, danh hiệu, hiệu ứng phá giường, màn ăn mừng – mở khoá đều bằng chơi game ----------
// điều kiện mở khoá chung: { lvl } cấp · { stat, n } thống kê tích luỹ · { ach } thành tích · { rank } bậc hạng · { ms } số nhiệm vụ đã nhận
export const BEDFX = [
  { id: 'splinter', vi: 'Vụn gỗ', en: 'Splinters', ic: '🪵', how: { lvl: 0 } },
  { id: 'confetti', vi: 'Pháo giấy', en: 'Confetti pop', ic: '🎉', how: { lvl: 5 } },
  { id: 'flame', vi: 'Cột lửa', en: 'Fire pillar', ic: '🔥', how: { stat: 'beds', n: 5 } },
  { id: 'frost', vi: 'Băng vỡ', en: 'Shattered ice', ic: '❄️', how: { ms: 6 } },
  { id: 'thunder', vi: 'Sét giáng', en: 'Thunder strike', ic: '⚡', how: { lvl: 15 } },
  { id: 'gold', vi: 'Mưa vàng', en: 'Gold shower', ic: '🪙', how: { rank: 3 } },
  { id: 'void', vi: 'Hố đen', en: 'Black hole', ic: '🌀', how: { stat: 'beds', n: 40 } },
];
export const DANCES = [
  { id: 'cheer', vi: 'Giơ tay chào', en: 'Cheer', ic: '🙌', how: { lvl: 0 } },
  { id: 'fireworks', vi: 'Pháo hoa', en: 'Fireworks', ic: '🎆', how: { lvl: 4 } },
  { id: 'spin', vi: 'Xoay vòng', en: 'Spin', ic: '🌪️', how: { stat: 'wins', n: 5 } },
  { id: 'hop', vi: 'Nhảy cẫng', en: 'Happy hops', ic: '🐇', how: { ms: 3 } },
  { id: 'rain', vi: 'Mưa khối len', en: 'Wool rain', ic: '🧶', how: { lvl: 11 } },
  { id: 'dragon', vi: 'Rồng khói', en: 'Smoke dragon', ic: '🐉', how: { rank: 4 } },
  { id: 'crown', vi: 'Vương miện', en: 'Crowned', ic: '👑', how: { stat: 'wins', n: 50 } },
];
export const TITLES = [
  { id: 'rookie', vi: 'Tân binh', en: 'Rookie', how: { lvl: 0 } },
  { id: 'builder', vi: 'Thợ xây', en: 'Builder', how: { stat: 'placed', n: 500 } },
  { id: 'hunter', vi: 'Thợ săn', en: 'Hunter', how: { stat: 'kills', n: 50 } },
  { id: 'breaker', vi: 'Kẻ phá giường', en: 'Bed Breaker', how: { stat: 'beds', n: 10 } },
  { id: 'reaper', vi: 'Thần chết', en: 'Reaper', how: { stat: 'finals', n: 40 } },
  { id: 'abyss', vi: 'Chúa vực thẳm', en: 'Abyss Lord', how: { stat: 'voids', n: 30 } },
  { id: 'star', vi: 'Ngôi sao trận', en: 'Match Star', how: { stat: 'mvps', n: 5 } },
  { id: 'veteran', vi: 'Lão làng', en: 'Veteran', how: { stat: 'matches', n: 60 } },
  { id: 'diligent', vi: 'Siêng năng', en: 'Dedicated', how: { ms: 12 } },
  { id: 'champ', vi: 'Nhà vô địch', en: 'Champion', how: { stat: 'wins', n: 25 } },
  { id: 'untouch', vi: 'Bất khả xâm phạm', en: 'Untouchable', how: { ach: 'flawless' } },
  { id: 'madman', vi: 'Kẻ điên cuồng', en: 'Madman', how: { ach: 'insane' } },
  { id: 'architect', vi: 'Kiến trúc sư', en: 'Architect', how: { ach: 'builder' } },
  { id: 'master', vi: 'Cao thủ', en: 'Master', how: { rank: 5 } },
  { id: 'legend', vi: 'Huyền thoại', en: 'Legend', how: { lvl: 40 } },
];
// bậc hạng: điểm hạng (RP) tích theo trận; mỗi bậc 3 phân hạng III → I, không tụt khỏi bậc đã đạt
export const RANKS = [
  { vi: 'Đồng', en: 'Bronze', col: '#d08a4c', ic: '🥉', at: 0 },
  { vi: 'Bạc', en: 'Silver', col: '#c9d3df', ic: '🥈', at: 150 },
  { vi: 'Vàng', en: 'Gold', col: '#ffd24a', ic: '🥇', at: 350 },
  { vi: 'Bạch kim', en: 'Platinum', col: '#7ff0e0', ic: '💠', at: 650 },
  { vi: 'Kim cương', en: 'Diamond', col: '#8cc8ff', ic: '💎', at: 1000 },
  { vi: 'Cao thủ', en: 'Master', col: '#ff7ad9', ic: '👑', at: 1500 },
];
export function rankOf(rp) {
  rp = Math.max(0, rp | 0); let t = 0; while (t + 1 < RANKS.length && rp >= RANKS[t + 1].at) t++;
  const lo = RANKS[t].at, hi = t + 1 < RANKS.length ? RANKS[t + 1].at : lo + 600; const span = (hi - lo) / 3;
  const div = Math.min(2, Math.floor((rp - lo) / span)); const dLo = lo + div * span, dHi = dLo + span;
  return { t, div, roman: ['III', 'II', 'I'][div], r: RANKS[t], rp, lo: Math.round(dLo), hi: Math.round(dHi), k: Math.max(0, Math.min(1, (rp - dLo) / span)), top: t === RANKS.length - 1 };
}
// điểm hạng một trận: thắng cộng nhiều, thua trừ nhẹ (bậc cao trừ nhiều hơn), chơi tốt được thưởng; không tụt dưới sàn bậc hiện tại
export function rpDelta(rp, m) {
  const r = rankOf(rp); const perf = Math.min(14, m.kills + m.finals * 2 + m.beds * 4);
  let d = m.won ? 18 + (m.diff | 0) * 4 + Math.max(0, (m.nT | 0) - 2) * 2 + perf : -(6 + r.t * 3) + Math.round(perf * 0.6) + Math.max(0, (m.nT | 0) - (m.rank | 0)) * 3;
  if (!m.won) d = Math.min(d, 6);
  const floor = RANKS[r.t].at; if (rp + d < floor) d = floor - rp;
  return d;
}
// nhiệm vụ ngày: 3 nhiệm vụ cố định theo ngày (ai cũng giống nhau trong ngày), tiến độ cộng sau mỗi trận, bấm Nhận để lấy XP
export const MISSIONS = [
  { id: 'play3', k: 'played', n: 3, xp: 60, vi: 'Chơi {n} trận', en: 'Play {n} matches', ic: '🎮' },
  { id: 'win1', k: 'won', n: 1, xp: 80, vi: 'Thắng {n} trận', en: 'Win {n} match', ic: '🏆' },
  { id: 'win2', k: 'won', n: 2, xp: 150, vi: 'Thắng {n} trận', en: 'Win {n} matches', ic: '🏆' },
  { id: 'kill10', k: 'kills', n: 10, xp: 70, vi: 'Hạ gục {n} kẻ địch', en: 'Eliminate {n} enemies', ic: '⚔️' },
  { id: 'kill25', k: 'kills', n: 25, xp: 140, vi: 'Hạ gục {n} kẻ địch', en: 'Eliminate {n} enemies', ic: '⚔️' },
  { id: 'final3', k: 'finals', n: 3, xp: 90, vi: '{n} lần hạ gục cuối', en: '{n} final kills', ic: '☠️' },
  { id: 'bed1', k: 'beds', n: 1, xp: 70, vi: 'Phá {n} giường địch', en: 'Break {n} enemy bed', ic: '🛏️' },
  { id: 'bed3', k: 'beds', n: 3, xp: 150, vi: 'Phá {n} giường địch', en: 'Break {n} enemy beds', ic: '🛏️' },
  { id: 'place150', k: 'placed', n: 150, xp: 60, vi: 'Đặt {n} khối', en: 'Place {n} blocks', ic: '🧱' },
  { id: 'void3', k: 'voids', n: 3, xp: 90, vi: 'Hất {n} kẻ địch xuống vực', en: 'Knock {n} enemies into the void', ic: '🌌' },
  { id: 'flaw1', k: 'flawless', n: 1, xp: 160, vi: 'Thắng mà không chết lần nào', en: 'Win without dying', ic: '🛡️' },
  { id: 'hard1', k: 'hardwin', n: 1, xp: 130, vi: 'Thắng máy Khó trở lên', en: 'Beat Hard bots or harder', ic: '🔥' },
];
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export function pickMissions(day) {
  const pool = MISSIONS.slice(); let h = hash('tg' + day); const out = [];
  while (out.length < 3 && pool.length) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; const m = pool.splice(h % pool.length, 1)[0]; if (out.some((o) => o.k === m.k)) continue; out.push(m); }
  return out;
}
export function missionsToday(prof, day) {
  if (!prof.ms || prof.ms.day !== day) prof.ms = { day, list: pickMissions(day).map((m) => ({ id: m.id, p: 0, c: 0 })) };
  return prof.ms.list.map((s) => ({ s, m: MISSIONS.find((m) => m.id === s.id) })).filter((x) => x.m);
}
// m: { played, won, kills, finals, beds, placed, voids, flawless, hardwin } của một trận → trả về nhiệm vụ vừa xong
export function trackMissions(prof, day, m) {
  const done = [];
  for (const { s, m: M } of missionsToday(prof, day)) { if (s.p >= M.n) continue; s.p = Math.min(M.n, s.p + (+m[M.k] || 0)); if (s.p >= M.n) done.push(M); }
  return done;
}
export function claimMission(prof, day, id) {
  const x = missionsToday(prof, day).find((q) => q.s.id === id); if (!x || x.s.c || x.s.p < x.m.n) return 0;
  x.s.c = 1; prof.stats.missions = (prof.stats.missions || 0) + 1; return x.m.xp;
}
export const missionText = (M, T) => T(M.vi, M.en).replace('{n}', M.n);
export function isOpen(prof, how, ach) {
  if (!how) return true; const s = prof.stats || {};
  if (how.lvl != null && prof.level < how.lvl) return false;
  if (how.stat && (s[how.stat] || 0) < how.n) return false;
  if (how.ms != null && (s.missions || 0) < how.ms) return false;
  if (how.rank != null && rankOf(prof.rp || 0).t < how.rank) return false;
  if (how.ach && !(ach && ach[how.ach])) return false;
  return true;
}
export function howText(how, T) {
  if (!how) return '';
  if (how.lvl != null && !how.stat) return T('Cấp ', 'Lv ') + how.lvl;
  if (how.stat) return ({ beds: T('Phá {n} giường', 'Break {n} beds'), wins: T('Thắng {n} trận', 'Win {n} matches'), kills: T('{n} hạ gục', '{n} kills'), finals: T('{n} hạ gục cuối', '{n} final kills'), placed: T('Đặt {n} khối', 'Place {n} blocks'), voids: T('Hất {n} xuống vực', '{n} void knockouts'), mvps: T('{n} lần MVP', '{n}× MVP'), matches: T('Chơi {n} trận', 'Play {n} matches') }[how.stat] || how.stat).replace('{n}', how.n);
  if (how.ms != null) return T('Nhận {n} nhiệm vụ', 'Claim {n} missions').replace('{n}', how.ms);
  if (how.rank != null) return T('Hạng ', 'Rank ') + T(RANKS[how.rank].vi, RANKS[how.rank].en);
  if (how.ach) return T('Thành tích', 'Achievement');
  return '';
}
// tiến độ (0..1) tới mốc mở khoá – để vẽ thanh nhỏ dưới ô bị khoá
export function howProg(prof, how) {
  if (!how) return 1; const s = prof.stats || {};
  if (how.stat) return Math.min(1, (s[how.stat] || 0) / how.n); if (how.ms != null) return Math.min(1, (s.missions || 0) / how.ms);
  if (how.lvl != null) return Math.min(1, prof.level / Math.max(1, how.lvl)); if (how.rank != null) return Math.min(1, (prof.rp || 0) / RANKS[how.rank].at);
  return 0;
}
// MVP: điểm đóng góp (hạ gục cuối, giường nặng ký hơn)
export const mvpScore = (q) => (q.kills | 0) * 2 + (q.finals | 0) * 4 + (q.beds | 0) * 7 + Math.min(4, ((q.placed | 0) / 60) | 0) - (q.deaths | 0) * 0.5;
// đồ được mở khoá giữa hai trạng thái hồ sơ (trước/sau trận) – cho màn kết quả
export function newlyOpen(before, after, ach) {
  const out = [];
  for (const [kind, list] of [['title', TITLES], ['bedfx', BEDFX], ['dance', DANCES]]) for (const o of list) if (!isOpen(before, o.how, ach) && isOpen(after, o.how, ach)) out.push([kind, o]);
  return out;
}
// ---------- [w31] hiệu ứng phá giường / ăn mừng chiến thắng (main.js gọi; sc = Scene của draw.js) ----------
// sc.sparks(x,y,z,col,n,spd,life,size,grav) · sc.smoke(x,y,z,n,size,spd,life,shade) · sc.blockBurst(x,y,z,b,n,cx,cy,cz,pow)
// play(name,x,y,z) = Audio.play · flash(o) = app.fx2.push({k:'flash',...}) (main.js thêm t0)
export function bedFx(kind, sc, x, y, z, col, play, flash) {
  if (!sc || !kind || kind === 'splinter') return;
  if (kind === 'confetti') { for (const c of [[1, 0.35, 0.6], [0.3, 0.8, 1], [1, 0.9, 0.3], [0.5, 1, 0.5]]) sc.sparks(x, y + 1, z, c, 14, 6, 1.6, 0.09, 3); play('confetti', x, y, z); }
  else if (kind === 'flame') { for (let k = 0; k < 7; k++) sc.sparks(x, y + k * 0.55, z, k < 3 ? [1, 0.75, 0.2] : [1, 0.4, 0.12], 10, 1.2, 0.9 + k * 0.05, 0.13, -3); sc.smoke(x, y + 3, z, 6, 0.2, 1.2, 1.2, 0.55); flash({ x, y: y + 1, z, r: 2.2, col: '255,160,60' }); play('fireball', x, y, z); }
  else if (kind === 'frost') { sc.sparks(x, y + 0.8, z, [0.7, 0.95, 1], 44, 5, 1.2, 0.1, 4); sc.sparks(x, y + 0.8, z, [1, 1, 1], 20, 2, 1.6, 0.06, -0.5); flash({ x, y: y + 0.8, z, r: 1.8, col: '200,240,255' }); play('freeze', x, y, z); }
  else if (kind === 'thunder') { for (let k = 0; k < 16; k++) sc.sparks(x + (Math.random() - 0.5) * 0.6, y + k * 0.8, z + (Math.random() - 0.5) * 0.6, [0.8, 0.9, 1], 3, 0.4, 0.45, 0.14, 0); sc.sparks(x, y + 0.3, z, [0.8, 0.9, 1], 26, 6, 0.6, 0.07, 6); flash({ x, y: y + 2, z, r: 3, col: '210,225,255' }); play('snipe', x, y, z); play('explode', x, y, z); }
  else if (kind === 'gold') { sc.sparks(x, y + 3.2, z, [1, 0.85, 0.3], 56, 2.6, 1.6, 0.11, 6); sc.sparks(x, y + 1, z, [1, 1, 0.7], 18, 4, 0.8, 0.06, 2); play('sparkle', x, y, z); play('buy', x, y, z); }
  else if (kind === 'void') { sc.sparks(x, y + 1, z, [0.6, 0.3, 1], 40, 1.2, 1.8, 0.15, -1); sc.sparks(x, y + 1, z, [0.25, 0.1, 0.45], 30, 0.6, 2, 0.18, -0.4); flash({ x, y: y + 1, z, r: 2, col: '170,110,255' }); play('blink', x, y, z); }
}
// i = lượt nổ 0..3 (main.js gọi 4 lần cách nhau ~0,6 s); wool = khối len màu đội
export function victoryFx(kind, sc, x, y, z, col, play, flash, i, wool) {
  if (!sc || !kind) return; const hy = y + 2.3;
  if (kind === 'cheer') { sc.sparks(x, hy, z, [1, 0.95, 0.6], 16, 2.2, 1, 0.07, -1); if (!i) play('sparkle', x, y, z); }
  else if (kind === 'fireworks') { const a = i * 2.1, fx = x + Math.cos(a) * 2.5, fz = z + Math.sin(a) * 2.5, fy = y + 6 + (i % 2); for (const c of [col, [1, 0.9, 0.3], [0.5, 0.9, 1]]) sc.sparks(fx, fy, fz, c, 22, 6, 1.2, 0.08, 2.5); flash({ x: fx, y: fy, z: fz, r: 1.6, col: '255,230,180' }); play('firework', fx, fy, fz); }
  else if (kind === 'spin') { for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + i; sc.sparks(x + Math.cos(a) * 1.4, y + 0.3 + i * 0.5, z + Math.sin(a) * 1.4, col, 3, 0.6, 0.9, 0.1, -2); } if (!i) play('dash', x, y, z); }
  else if (kind === 'hop') { for (const c of [[1, 0.35, 0.6], [0.3, 0.8, 1], [1, 0.9, 0.3]]) sc.sparks(x, y + 0.2, z, c, 10, 4, 1, 0.08, 6); play('pad', x, y, z); }
  else if (kind === 'rain') { for (let k = 0; k < 3; k++) sc.blockBurst(Math.floor(x + (Math.random() - 0.5) * 4), Math.floor(y + 5 + Math.random() * 2), Math.floor(z + (Math.random() - 0.5) * 4), wool, 6); if (!i) play('confetti', x, y, z); }
  else if (kind === 'dragon') { for (let k = 0; k < 14; k++) { const a = k * 0.45 + i * 1.6, r = 1.6 - k * 0.05; sc.sparks(x + Math.cos(a) * r, y + 0.4 + k * 0.28, z + Math.sin(a) * r, k < 10 ? [0.92, 0.94, 1] : [1, 0.6, 0.25], 2, 0.25, 1.4, 0.15, -0.6); } sc.sparks(x, y + 4.4, z, [1, 0.5, 0.2], 14, 2, 0.8, 0.1, -1); if (!i) play('dragon', x, y, z); }
  else if (kind === 'crown') { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; sc.sparks(x + Math.cos(a) * 0.45, hy + 0.35, z + Math.sin(a) * 0.45, [1, 0.85, 0.3], 2, 0.3, 0.8, 0.09, -0.5); } sc.sparks(x, hy + 0.6, z, [1, 1, 0.8], 10, 1.5, 1, 0.06, -1); if (!i) play('levelup', x, y, z); }
}
