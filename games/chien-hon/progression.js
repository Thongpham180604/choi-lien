// Chiến Hồn – tiến trình dài hạn: thành tựu nhiều bậc, danh hiệu, tổng kết trận, màn hình Tiến trình
import { WEAPON, CAMPAIGN, ADV_RELICS, ASETS } from './data.js';
import { S, persist, addGold, hooks, MSTEP, mStars, mPts, mNext, TRAILS, MREW, trailsFor, setTrail, wCos } from './state.js';
import { qAdd, weekly, wInfo, wText, wClaim, weekLeft, WEEKLY_BONUS, TIERS, tierOf, rankPts, seasonCheck, seasonName, seasonId, seasonDaysLeft, claimSeason, claimSeasonWins, wReady, seasonReady, SEASON_WINS, SEASON_GOLD, daily, STREAK_MS, nextStreakMs, FREEZE_MAX } from './quests.js';

const W = typeof window !== 'undefined' ? window : null;
const Hub = (W && W.Hub) || { t: (vi) => vi, lang: () => 'vi', toast: () => {} };
const T = (vi, en) => Hub.t(vi, en);
const LL = (o) => (Hub.lang() === 'en' ? o.en || o.vi : o.vi);

// ---------- danh hiệu ----------
// q: độ hiếm 0–3 (màu). Danh hiệu mùa giải sz2..sz6 mở khi kết thúc mùa ở bậc đó trở lên.
const QC = ['#bdb8ae', '#8eaec2', '#a596c0', '#cdb27a'];
export const TITLES = {
  vet: { vi: 'Bách Chiến', en: 'Hundred-Fight Veteran', q: 1 }, unc: { vi: 'Vạn Thắng', en: 'Unconquered', q: 3 },
  reaper: { vi: 'Tử Thần Võ Đài', en: 'Arena Reaper', q: 2 },
  wall: { vi: 'Thiết Bích', en: 'Iron Wall', q: 1 }, turn: { vi: 'Phản Thiên', en: 'Heaven Turner', q: 3 },
  ghost: { vi: 'Vô Ảnh', en: 'Shadowless', q: 3 },
  chain: { vi: 'Liên Hoàn', en: 'Endless Chain', q: 2 },
  untouch: { vi: 'Bất Tử Thân', en: 'Untouchable', q: 1 }, flawless: { vi: 'Không Tì Vết', en: 'Flawless One', q: 3 },
  bossbane: { vi: 'Diệt Trùm', en: 'Bossbane', q: 1 }, dragon: { vi: 'Đồ Long', en: 'Dragonslayer', q: 3 },
  nemesis: { vi: 'Khắc Tinh', en: 'Nemesis', q: 2 },
  arms: { vi: 'Vạn Binh', en: 'Armsmaster', q: 2 },
  soul: { vi: 'Hồn Khí', en: 'Soulbound', q: 1 }, saint: { vi: 'Binh Thánh', en: 'Weapon Saint', q: 3 },
  wargod: { vi: 'Võ Thần', en: 'War God', q: 3 }, guard: { vi: 'Lão Tướng', en: 'Old Guard', q: 2 },
  steady: { vi: 'Bền Chí', en: 'Steadfast', q: 1 }, undying: { vi: 'Bất Diệt', en: 'Undying', q: 3 },
  iron: { vi: 'Kỷ Luật Thép', en: 'Iron Discipline', q: 2 },
  unbroken: { vi: 'Bất Khuất', en: 'Unbroken', q: 2 }, allstar: { vi: 'Trọn Sao', en: 'All-Star', q: 2 },
  wander: { vi: 'Du Hiệp', en: 'Wandering Hero', q: 2 }, seeker: { vi: 'Tầm Bí Khách', en: 'Secret Seeker', q: 2 }, warden: { vi: 'Trấn Thủ', en: 'Warden of the Land', q: 1 }, liberator: { vi: 'Bình Định Thiên Hạ', en: 'Pacifier of the Realm', q: 3 }, relic: { vi: 'Tầm Bảo Nhân', en: 'Relic Hunter', q: 2 }, unbeaten: { vi: 'Bất Bại', en: 'Undefeated', q: 3 },
  climber: { vi: 'Đăng Tháp', en: 'Tower Climber', q: 1 }, skyward: { vi: 'Thiên Tầng Khách', en: 'Skyward Wanderer', q: 3 },
  sz2: { vi: 'Đấu Sĩ Vàng', en: 'Gold Duelist', q: 1, c: TIERS[2].c }, sz3: { vi: 'Đấu Sĩ Bạch Kim', en: 'Platinum Duelist', q: 2, c: TIERS[3].c },
  sz4: { vi: 'Đấu Sĩ Kim Cương', en: 'Diamond Duelist', q: 2, c: TIERS[4].c }, sz5: { vi: 'Cao Thủ Mùa Giải', en: 'Season Master', q: 3, c: TIERS[5].c },
  sz6: { vi: 'Huyền Thoại Mùa Giải', en: 'Season Legend', q: 3, c: TIERS[6].c },
  mythsmith: { vi: 'Thần Binh Chủ', en: 'Mythforged', q: 3 }, awakener: { vi: 'Hồn Binh Tỉnh', en: 'Soul Awakener', q: 3 }, regalia: { vi: 'Toàn Giáp', en: 'Full Regalia', q: 2 }
};
const tColor = (id) => (TITLES[id] && (TITLES[id].c || QC[TITLES[id].q])) || '#fff';
export const titleList = () => Object.keys(TITLES).filter((id) => S.titles[id]);
export function setTitle(id) { if (id && !S.titles[id]) return false; S.title = id || ''; persist(); return true; }
export function curTitle() { const id = S.title; return id && S.titles[id] && TITLES[id] ? { id, txt: LL(TITLES[id]), c: tColor(id) } : null; }
hooks.title = curTitle;

// ---------- thành tựu nhiều bậc ----------
const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
// đợt 14 – bí mật (bitmask 3 bit mỗi vùng) và vùng đã chinh phục trọn trong Phiêu lưu
const secCount = () => Object.values((S.adv && S.adv.sec) || {}).reduce((a, m) => a + (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1), 0);
const conqCount = () => Object.values((S.adv && S.adv.mast) || {}).filter(Boolean).length;
const starTotal = () => Object.keys(S.wm || {}).reduce((a, k) => a + mStars(k), 0);
const soulCount = () => Object.keys(S.wm || {}).filter((k) => mStars(k) >= MSTEP.length).length;
const st = (k) => S.stats[k] || 0;
// mỗi nhánh: n = mốc từng bậc, g = vàng thưởng, t = danh hiệu theo chỉ số bậc
// trang bị (gear.js lưu S.gear.st) và bộ giáp danh mục đã có đủ món
const gst = (k) => (S.gear && S.gear.st && Number.isFinite(S.gear.st[k]) ? S.gear.st[k] : 0);
const setsOwned = () => { const own = new Set((S.owned && S.owned.a) || []); return ASETS.filter((X) => X.p.every((id) => own.has(id))).length; };
export const TRACKS = [
  { id: 'win', ic: '⚔️', cat: 0, vi: 'Thắng {n} trận', en: 'Win {n} matches', v: () => st('wins'), n: [10, 50, 200, 1000], g: [100, 300, 800, 2000], t: { 2: 'vet', 3: 'unc' } },
  { id: 'wst', ic: '🔗', cat: 0, vi: 'Thắng liền {n} trận', en: 'Win {n} matches in a row', v: () => st('wstBest'), n: [5, 10, 20], g: [150, 500, 1500], t: { 2: 'unbeaten' } },
  { id: 'kill', ic: '💀', cat: 0, vi: 'Hạ gục {n} đối thủ', en: 'Knock out {n} foes', v: () => st('kills'), n: [50, 300, 1500], g: [100, 400, 1200], t: { 2: 'reaper' } },
  { id: 'parry', ic: '🛡️', cat: 1, vi: 'Đỡ hoàn hảo {n} lần', en: 'Perfect-parry {n} times', v: () => st('parries'), n: [25, 150, 600], g: [150, 500, 1500], t: { 1: 'wall', 2: 'turn' } },
  { id: 'dodge', ic: '💨', cat: 1, vi: 'Né hoàn hảo {n} lần', en: 'Perfect-dodge {n} times', v: () => st('pdodges'), n: [20, 120, 500], g: [150, 500, 1500], t: { 2: 'ghost' } },
  { id: 'combo', ic: '🔥', cat: 1, vi: 'Đạt combo {n} đòn', en: 'Land a {n}-hit combo', v: () => st('maxCombo'), n: [10, 20, 30], g: [100, 400, 1200], t: { 2: 'chain' } },
  { id: 'perfect', ic: '💯', cat: 1, vi: 'Thắng {n} trận không mất máu', en: 'Win {n} matches without losing HP', v: () => st('perfect'), n: [1, 10, 40], g: [200, 600, 1500], t: { 1: 'untouch', 2: 'flawless' } },
  { id: 'boss', ic: '👑', cat: 2, vi: 'Hạ {n} trùm', en: 'Defeat {n} bosses', v: () => st('bosses'), n: [1, 10, 40], g: [150, 500, 1500], t: { 1: 'bossbane', 2: 'dragon' } },
  { id: 'legend', ic: '🐉', cat: 2, vi: 'Thắng {n} trận ở độ khó Huyền thoại', en: 'Win {n} matches on Legend', v: () => st('legendW'), n: [1, 10, 50], g: [300, 800, 2000], t: { 1: 'nemesis' } },
  { id: 'surv', ic: '🌊', cat: 2, vi: 'Trụ {n} đợt Sinh tồn', en: 'Survive {n} waves', v: () => (S.best && S.best.surv) || 0, n: [5, 10, 20], g: [100, 400, 1200], t: { 2: 'unbroken' } },
  { id: 'tower', ic: '🗼', cat: 2, vi: 'Vượt tầng {n} Tháp Thiên Tầng', en: 'Clear Endless Tower floor {n}', v: () => (S.tw && S.tw.fl) || 0, n: [10, 30, 60], g: [200, 700, 2000], t: { 1: 'climber', 2: 'skyward' } },
  { id: 'camp', ic: '⭐', cat: 2, vi: 'Đạt {n} sao Chiến dịch', en: 'Earn {n} Campaign stars', v: () => sum(S.camp && S.camp.stars), n: [30, 60, CAMPAIGN.length * 15], g: [200, 500, 1200], t: { 2: 'allstar' } },
  { id: 'adv', ic: '🗺️', cat: 2, vi: 'Đạt cấp {n} Phiêu lưu', en: 'Reach Adventure level {n}', v: () => (S.adv && S.adv.lv) || 0, n: [10, 30, 60], g: [200, 600, 1500], t: { 2: 'wander' } },
  { id: 'relic', ic: '🏺', cat: 2, vi: 'Sưu tầm {n} cấp bảo vật Phiêu lưu', en: 'Collect {n} Adventure relic levels', v: () => sum(S.adv && S.adv.relic), n: [5, 20, ADV_RELICS.length * 3], g: [200, 600, 1500], t: { 2: 'relic' } },
  { id: 'secret', ic: '🗝️', cat: 2, vi: 'Tìm {n} bí mật Phiêu lưu', en: 'Find {n} Adventure secrets', v: secCount, n: [3, 15, 36], g: [150, 500, 1500], t: { 2: 'seeker' } },
  { id: 'conq', ic: '🏯', cat: 2, vi: 'Chinh phục trọn {n} vùng đất', en: 'Fully conquer {n} lands', v: conqCount, n: [1, 6, 12], g: [300, 900, 2500], t: { 1: 'warden', 2: 'liberator' } },
  { id: 'stars', ic: '✦', cat: 3, vi: 'Tổng {n} sao thông thạo', en: '{n} total mastery stars', v: starTotal, n: [5, 25, 60], g: [150, 500, 1500], t: { 2: 'arms' } },
  { id: 'soulw', ic: '🗡️', cat: 3, vi: '{n} vũ khí thông thạo 5★', en: '{n} weapons at 5★ mastery', v: soulCount, n: [1, 3, 10], g: [400, 1000, 2500], t: { 0: 'soul', 2: 'saint' } },
  { id: 'myth', ic: '🔱', cat: 3, vi: 'Sở hữu {n} trang bị Thần thoại', en: 'Obtain {n} Mythic gear', v: () => gst('myth'), n: [1, 5, 20], g: [500, 1200, 3000], t: { 1: 'mythsmith' } },
  { id: 'awak', ic: '✴️', cat: 3, vi: 'Thức tỉnh trang bị {n} lần', en: 'Awaken gear {n} times', v: () => gst('aw'), n: [1, 6, 20], g: [400, 1000, 2500], t: { 2: 'awakener' } },
  { id: 'aset', ic: '🛡', cat: 3, vi: 'Sưu tầm trọn {n} bộ giáp', en: 'Collect {n} complete armor sets', v: setsOwned, n: [1, 4, ASETS.length], g: [300, 800, 2500], t: { 1: 'regalia' } },
  { id: 'rank', ic: '🏆', cat: 4, vi: 'Đạt bậc {n} Xếp hạng', en: 'Reach ranked tier {n}', v: () => (S.rank ? tierOf(S.rank.best || 0, true) : 0), n: [2, 4, 6], g: [300, 800, 2000], t: { 2: 'wargod' }, fmt: (n) => [TIERS[n].vi, TIERS[n].en] },
  { id: 'season', ic: '🗓️', cat: 4, vi: 'Hoàn thành {n} mùa giải', en: 'Finish {n} ranked seasons', v: () => (S.rank && S.rank.seasons) || 0, n: [1, 3, 12], g: [150, 400, 1200], t: { 2: 'guard' } },
  { id: 'streak', ic: '📅', cat: 4, vi: 'Chuỗi {n} ngày chơi', en: 'A {n}-day play streak', v: () => (S.prog && S.prog.bestStreak) || 0, n: [7, 30, 100], g: [200, 800, 2500], t: { 1: 'steady', 2: 'undying' } },
  { id: 'weeks', ic: '📜', cat: 4, vi: 'Hoàn thành trọn {n} tuần nhiệm vụ', en: 'Complete {n} full quest weeks', v: () => (S.prog && S.prog.weeks) || 0, n: [1, 10, 40], g: [150, 500, 1500], t: { 2: 'iron' } }
];
export const CATS = [['Chiến đấu', 'Combat'], ['Kỹ năng', 'Skill'], ['Thử thách', 'Challenge'], ['Vũ khí', 'Arms'], ['Kiên trì', 'Dedication']];
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
export const achId = (tr, i) => tr.id + i;
export function trackText(tr, i, L) { const n = tr.n[i], f = tr.fmt ? tr.fmt(n)[L === 'en' ? 1 : 0] : n.toLocaleString(); return (L === 'en' ? tr.en : tr.vi).replace('{n}', f); }
export function achTotal() { let a = 0, b = 0; for (const tr of TRACKS) { b += tr.n.length; for (let i = 0; i < tr.n.length; i++) if (S.ach[achId(tr, i)]) a++; } return [a, b]; }
// kiểm tra & mở thành tựu mới (cộng vàng, mở danh hiệu). quiet: không hiện thông báo
export function achCheck(quiet) {
  const out = [];
  for (const tr of TRACKS) { const v = tr.v(); for (let i = 0; i < tr.n.length; i++) { const id = achId(tr, i); if (S.ach[id] || !(v >= tr.n[i])) continue; /* !(>=): NaN không tính là đạt */ S.ach[id] = Math.floor(Date.now() / 1000); addGold(tr.g[i]); const ttl = tr.t[i]; if (ttl) S.titles[ttl] = 1; out.push({ id, tr, i, gold: tr.g[i], title: ttl || null }); } }
  if (out.length) { persist(); if (!quiet) toastAch(out); }
  return out;
}
function toastAch(list) {
  try {
    const L = Hub.lang() === 'en' ? 'en' : 'vi';
    if (list.length > 3) { Hub.toast('🏅 ' + T('Mở ', 'Unlocked ') + list.length + T(' thành tựu · +', ' achievements · +') + list.reduce((a, x) => a + x.gold, 0).toLocaleString() + ' 💰', 3600); return; }
    list.forEach((a, k) => setTimeout(() => Hub.toast(a.tr.ic + ' ' + trackText(a.tr, a.i, L) + ' · +' + a.gold + ' 💰' + (a.title ? ' · ' + T('Danh hiệu: ', 'Title: ') + LL(TITLES[a.title]) : ''), 3400), k * 700));
  } catch (e) { /* không có giao diện */ }
}

// ---------- tổng kết trận (gọi 1 lần từ endMatch) ----------
// info: { kind, win, hp (tỉ lệ máu còn 0–1), diff, wave (đợt đã trụ), tier (bậc xếp hạng lúc đấu) }
const DIFF_MODES = ['solo', 'duel', 'squad', 'boss'];
export function matchEnd(info) {
  const k = info.kind; if (k === 'duo' || k === 'lab' || k === 'demo' || k === 'adv') return { ach: [] };
  const s = S.stats; if (!s.mw || typeof s.mw !== 'object') s.mw = {};
  if (k === 'surv') { const w = info.wave || 0; qAdd('surv', w); if (w >= 5) qAdd('modes', k); }
  else if (info.win) {
    s.wst = (s.wst || 0) + 1; s.wstBest = Math.max(s.wstBest || 0, s.wst); s.mw[k] = (s.mw[k] || 0) + 1;
    const hp = info.hp || 0; if (hp >= 0.999) s.perfect = (s.perfect || 0) + 1; if (hp >= 0.75) s.flaw = (s.flaw || 0) + 1;
    const d = DIFF_MODES.includes(k) ? info.diff || 0 : -1, t = k === 'rank' ? info.tier || 0 : -1;
    if (d >= 3 || t >= 4) { s.hardW = (s.hardW || 0) + 1; qAdd('hard'); }
    if (d >= 4 || t >= 6) s.legendW = (s.legendW || 0) + 1;
    if (k === 'squad') qAdd('squad');
    qAdd('wst', s.wst); qAdd('modes', k);
  } else s.wst = 0;
  persist();
  const ach = achCheck(false);
  return { ach, gold: ach.reduce((a, x) => a + x.gold, 0) };
}

// số phần thưởng đang chờ nhận ở màn Tiến trình (cho huy hiệu nút)
// (gọi khi vẽ màn chính: mở luôn các thành tựu đạt được ngoài trận, vd. cấp Phiêu lưu, trùm vùng)
export const progReady = () => { achCheck(false); return wReady() + seasonReady(); };

// ---------- màn hình Tiến trình (ui.js chỉ cần gọi progUI) ----------
// ctx: { show(html, cls) → phần tử, hdr(title, back), esc, coin(), sfx(name), back: tên handler quay lại (data-a) }
let CTX = null, TAB = 'ach';
export function progUI(ctx, tab) {
  if (ctx) CTX = ctx; if (tab) TAB = tab; const C = CTX; if (!C) return;
  achCheck(false); seasonCheck(); weekly(); daily();
  const tabs = [['ach', T('Thành tựu', 'Achievements')], ['week', T('Tuần', 'Weekly')], ['season', T('Mùa giải', 'Season')], ['mast', T('Thông thạo', 'Mastery')], ['title', T('Danh hiệu', 'Titles')]];
  const body = { ach: achHTML, week: weekHTML, season: seasonHTML, mast: mastHTML, title: titleHTML }[TAB] || achHTML;
  css();
  const el = C.show(C.hdr(T('Tiến trình', 'Progress'), C.back || 'home') + '<div class="tabs pg-tabs">' + tabs.map(([id, n]) => '<button data-p="tab" data-v="' + id + '" class="' + (TAB === id ? 'on' : '') + '">' + n + '</button>').join('') + '</div>' + body(C), 'setup pg');
  if (el) el.addEventListener('click', onClick);
  return el;
}
function onClick(e) {
  const a = e.target.closest('[data-p]'); if (!a) return; const v = a.dataset.v, C = CTX; let ok = true;
  switch (a.dataset.p) {
    case 'tab': TAB = v; break;
    case 'wclaim': ok = !!wClaim(+v); break;
    case 'sclaim': ok = !!claimSeason(); break;
    case 'swclaim': ok = !!claimSeasonWins(+v); break;
    case 'title': ok = setTitle(v); break;
    case 'trail': { const [w, t] = v.split('|'); ok = setTrail(w, t); break; }
    default: return;
  }
  if (C.sfx) C.sfx(a.dataset.p === 'tab' || !ok ? 'ui' : 'buy');
  achCheck(false); progUI();
}
const bar = (p, n) => '<i style="width:' + Math.min(100, (p / n) * 100).toFixed(1) + '%"></i>';
function achHTML(C) {
  const L = Hub.lang() === 'en' ? 'en' : 'vi', [a, b] = achTotal(), cur = curTitle();
  let h = '<p class="note">' + T('Đã mở', 'Unlocked') + ' <b>' + a + '/' + b + '</b> · ' + T('Danh hiệu: ', 'Title: ') + (cur ? '<b style="color:' + cur.c + '">' + C.esc(cur.txt) + '</b>' : T('chưa đeo', 'none')) + '</p>';
  CATS.forEach((cat, ci) => {
    h += '<h3>' + (L === 'en' ? cat[1] : cat[0]) + '</h3>';
    for (const tr of TRACKS.filter((x) => x.cat === ci)) {
      const v = tr.v(); let i = tr.n.findIndex((n, j) => !S.ach[achId(tr, j)]); const done = i < 0; if (done) i = tr.n.length - 1;
      const n = tr.n[i], ttl = tr.t[i], pips = tr.n.map((_, j) => '<b class="' + (S.ach[achId(tr, j)] ? 'on' : '') + '"></b>').join('');
      h += '<div class="quest pg-ach ' + (done ? 'done' : '') + '"><span class="pg-ic">' + tr.ic + '</span><div class="qt"><b>' + C.esc(trackText(tr, i, L)) + ' <em class="pg-rn">' + ROMAN[i] + '</em></b><small>' + (done ? T('Hoàn thành mọi bậc', 'All tiers complete') : Math.min(v, n).toLocaleString() + ' / ' + n.toLocaleString() + ' · ' + C.coin() + tr.g[i].toLocaleString() + (ttl ? ' · ' + T('Danh hiệu ', 'Title ') + '<span style="color:' + tColor(ttl) + '">«' + C.esc(LL(TITLES[ttl])) + '»</span>' : '')) + '</small>' + (done ? '' : bar(v, n)) + '</div><span class="pg-pips">' + pips + '</span></div>';
    }
  });
  return h;
}
function weekHTML(C) {
  const D = weekly(), L = Hub.lang() === 'en' ? 'en' : 'vi', dl = daily();
  const rows = D.q.map((q, i) => { const I = wInfo(q.id), ok = q.p >= I.n; return '<div class="quest ' + (q.c ? 'done' : '') + '"><div class="qt"><b>' + C.esc(wText(q, L)) + '</b><small>' + Math.floor(q.p).toLocaleString() + ' / ' + I.n.toLocaleString() + ' · ' + C.coin() + I.g + '</small>' + bar(q.p, I.n) + '</div>' + (q.c ? '<span class="qok">✓</span>' : '<button class="btn ' + (ok ? 'primary' : '') + '" data-p="wclaim" data-v="' + i + '" ' + (ok ? '' : 'disabled') + '>' + T('Nhận', 'Claim') + '</button>') + '</div>'; }).join('');
  const nx = nextStreakMs(dl.streak);
  return '<p class="note">' + T('Nhiệm vụ tuần làm mới mỗi thứ Hai · còn ', 'Weekly quests reset every Monday · ') + weekLeft() + T(' ngày', ' days left') + '. ' + T('Xong cả 3 được thưởng thêm ', 'Finish all 3 for a bonus ') + C.coin() + WEEKLY_BONUS + '.</p>' + rows +
    '<h3>' + T('Chuỗi ngày chơi', 'Play streak') + '</h3><div class="quest streak"><div class="qt"><b>🔥 ' + dl.streak + T(' ngày', ' days') + ' · ' + T('Kỷ lục ', 'Best ') + (S.prog.bestStreak || dl.streak) + '</b><small>' + (nx ? T('Mốc tiếp: ngày ', 'Next milestone: day ') + nx.d + ' · ' + C.coin() + nx.g : T('Đã qua mọi mốc', 'All milestones reached')) + ' · 🧿 ' + T('Bùa giữ chuỗi ', 'Streak charms ') + (S.prog.freeze || 0) + '/' + FREEZE_MAX + '</small></div></div>' +
    '<div class="tiers pg-ms">' + STREAK_MS.map((m) => '<div class="tier ' + (S.prog.sDays[m.d] ? 'done' : dl.streak >= m.d ? 'on' : '') + '" style="--c:#f0a050"><b>' + T('Ngày ', 'Day ') + m.d + '</b><small>' + C.coin() + m.g.toLocaleString() + '</small></div>').join('') + '</div>' +
    '<p class="note">' + T('Mốc chuỗi được cộng khi nhận thưởng chuỗi ở màn Nhiệm vụ. Cứ 7 ngày liên tiếp nhận 1 bùa giữ chuỗi (tối đa 2): lỡ đúng 1 ngày, bùa tự giữ chuỗi cho bạn.', 'Milestone gold is added when you claim the daily streak reward on the Quests screen. Every 7 straight days earns a streak charm (max 2): miss a single day and a charm keeps your streak alive.') + '</p>';
}
function seasonHTML(C) {
  const pts = rankPts(), R = S.rank, L = Hub.lang() === 'en' ? 'en' : 'vi', t = tierOf(pts, true);
  if (!R) return '<p class="note">' + T('Đấu một trận Xếp hạng để bắt đầu mùa giải đầu tiên.', 'Play a Ranked match to start your first season.') + '</p>' + seasonRules(C);
  let h = '<div class="quest pg-season" style="--c:' + TIERS[t].c + '"><div class="qt"><b>' + C.esc(seasonName(seasonId(), L)) + '</b><small>' + T('Còn ', '') + seasonDaysLeft() + T(' ngày', ' days left') + ' · ' + T('Bậc hiện tại ', 'Tier ') + '<span style="color:' + TIERS[t].c + '">' + C.esc(LL(TIERS[t])) + '</span> · ' + T('Cao nhất mùa ', 'Season peak ') + '<span style="color:' + TIERS[R.sPeak || 0].c + '">' + C.esc(LL(TIERS[R.sPeak || 0])) + '</span> · ' + pts + T(' điểm', ' pts') + '</small></div></div>';
  if (R.pend) h += '<div class="quest streak"><div class="qt"><b>🏆 ' + T('Thưởng ', 'Rewards: ') + C.esc(seasonName(R.pend.sid, L)) + '</b><small>' + T('Bậc cao nhất ', 'Peak ') + C.esc(LL(TIERS[R.pend.peak])) + ' · ' + C.coin() + R.pend.gold.toLocaleString() + (R.pend.wins ? ' (' + T('gồm ', 'incl. ') + R.pend.wins.toLocaleString() + T(' thưởng mốc thắng chưa nhận', ' unclaimed win rewards') + ')' : '') + (R.pend.peak >= 2 ? ' · ' + T('Danh hiệu ', 'Title ') + '«' + C.esc(LL(TITLES['sz' + R.pend.peak])) + '»' : '') + '</small></div><button class="btn primary" data-p="sclaim">' + T('Nhận', 'Claim') + '</button></div>';
  h += '<h3>' + T('Thắng trong mùa', 'Season wins') + ': ' + R.sw + '</h3>';
  h += SEASON_WINS.map((m, i) => { const got = R.sClaim.includes(i), ok = R.sw >= m.n; return '<div class="quest ' + (got ? 'done' : '') + '"><div class="qt"><b>' + T('Thắng ', 'Win ') + m.n + T(' trận Xếp hạng', ' Ranked matches') + '</b><small>' + Math.min(R.sw, m.n) + ' / ' + m.n + ' · ' + C.coin() + m.g + '</small>' + bar(R.sw, m.n) + '</div>' + (got ? '<span class="qok">✓</span>' : '<button class="btn ' + (ok ? 'primary' : '') + '" data-p="swclaim" data-v="' + i + '" ' + (ok ? '' : 'disabled') + '>' + T('Nhận', 'Claim') + '</button>') + '</div>'; }).join('');
  if (R.hist.length) h += '<h3>' + T('Các mùa trước', 'Past seasons') + '</h3><div class="tiers">' + R.hist.slice(-6).reverse().map((x) => '<div class="tier" style="--c:' + TIERS[x.peak].c + '"><b>' + C.esc(LL(TIERS[x.peak])) + '</b><small>' + C.esc(seasonName(x.sid, L)) + '</small></div>').join('') + '</div>';
  return h + seasonRules(C);
}
function seasonRules(C) {
  return '<h3>' + T('Thưởng cuối mùa theo bậc cao nhất', 'End-of-season reward by peak tier') + '</h3><div class="tiers">' + TIERS.map((x, i) => '<div class="tier" style="--c:' + x.c + '"><b>' + C.esc(LL(x)) + '</b><small>' + C.coin() + SEASON_GOLD[i].toLocaleString() + (i >= 2 ? '<br>«' + C.esc(LL(TITLES['sz' + i])) + '»' : '') + '</small></div>').join('') + '</div><p class="note">' + T('Mỗi tháng là một mùa. Hết mùa, điểm hạ mềm 2 bậc (giữ tối thiểu Đồng). Cần đấu ít nhất 1 trận trong mùa để nhận thưởng.', 'Each calendar month is a season. When it ends your points soft-reset two tiers. Play at least one match in a season to earn its reward.') + '</p>';
}
function mastHTML(C) {
  const L = Hub.lang() === 'en' ? 'en' : 'vi';
  const ws = Object.keys(S.wm || {}).filter((k) => WEAPON[k] && mPts(k) > 0).sort((a, b) => mPts(b) - mPts(a));
  let h = '<p class="note">' + T('Thắng bằng một vũ khí để tăng thông thạo (mốc ', 'Win with a weapon to raise its mastery (thresholds ') + MSTEP.join(' / ') + T(' điểm). Mỗi sao +2% sát thương và mở hiệu ứng riêng:', ' pts). Each star gives +2% damage and unlocks a cosmetic:') + '</p><div class="pg-mrew">' + MREW.map((m) => '<div><b>' + '★'.repeat(m.at) + '</b><small>' + C.esc(L === 'en' ? m.en : m.vi) + '</small></div>').join('') + '</div>';
  if (!ws.length) return h + '<p class="note">' + T('Chưa có vũ khí nào được thông thạo.', 'No weapon mastery yet.') + '</p>';
  for (const k of ws) {
    const w = WEAPON[k], s = mStars(k), nx = mNext(k), cos = wCos(k), av = trailsFor(k);
    h += '<div class="quest pg-w"><div class="qt"><b>' + C.esc(LL(w)) + ' <span class="pg-st">' + '★'.repeat(s) + '<i>' + '☆'.repeat(MSTEP.length - s) + '</i></span></b><small>' + mPts(k) + (nx ? ' / ' + nx : '') + T(' điểm', ' pts') + (s ? ' · ' + T('Vệt chém', 'Trail') + ': ' : '') + '</small>' + (nx ? bar(mPts(k), nx) : '') +
      (av.length ? '<span class="pg-trails">' + TRAILS.map((t) => { const open = av.includes(t); return '<button class="pg-tr ' + (cos && cos.trail === t.id ? 'on' : '') + '" style="--c1:' + t.c1 + ';--c2:' + t.c2 + '" ' + (open ? 'data-p="trail" data-v="' + k + '|' + t.id + '"' : 'disabled') + ' title="' + C.esc(LL(t)) + (open ? '' : ' (' + t.at + '★)') + '" aria-label="' + C.esc(LL(t)) + '"></button>'; }).join('') + '</span>' : '') + '</div></div>';
  }
  return h;
}
function titleHTML(C) {
  const own = titleList(), cur = S.title;
  let h = '<p class="note">' + T('Danh hiệu hiện bên cạnh tên bạn trong trận. Mở thêm từ thành tựu và mùa giải.', 'Your title shows next to your name in battle. Earn more from achievements and ranked seasons.') + '</p><div class="chips pg-titles"><button class="chip ' + (!cur ? 'on' : '') + '" data-p="title" data-v="">' + T('Không đeo', 'None') + '</button>';
  for (const id of Object.keys(TITLES)) { const has = own.includes(id); h += '<button class="chip pg-t ' + (cur === id ? 'on' : '') + '" style="--tc:' + tColor(id) + '" ' + (has ? 'data-p="title" data-v="' + id + '"' : 'disabled') + '>' + (has ? '' : '🔒 ') + C.esc(LL(TITLES[id])) + '</button>'; }
  return h + '</div><p class="note">' + T('Đã có ', 'Owned ') + own.length + '/' + Object.keys(TITLES).length + '</p>';
}
function css() {
  if (!W || !W.document || W.document.getElementById('pg-css')) return;
  const s = W.document.createElement('style'); s.id = 'pg-css';
  s.textContent = `.pg .pg-ic{width:38px;height:38px;flex:none;display:grid;place-items:center;font-size:1.25rem;background:rgba(200,184,147,.08);border:1px solid var(--line);clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%)}
.pg .pg-rn{font-style:normal;font-size:.7rem;letter-spacing:.12em;color:var(--gold);margin-left:4px}
.pg .pg-pips{display:flex;gap:3px;flex:none}.pg .pg-pips b{width:8px;height:14px;background:rgba(255,255,255,.1);transform:skewX(-14deg)}.pg .pg-pips b.on{background:linear-gradient(180deg,var(--gold2),var(--gold-d))}
.pg .pg-ach.done{opacity:.7}.pg .pg-season{border-color:var(--c);background:linear-gradient(100deg,color-mix(in srgb,var(--c) 18%,transparent),rgba(20,17,32,.72) 65%)}.pg .pg-season .qt::after{display:none}
.pg .pg-mrew{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:6px;margin:8px 0 14px}.pg .pg-mrew div{padding:8px 10px;border:1px solid var(--line);background:rgba(20,17,32,.6);display:grid;gap:2px}.pg .pg-mrew b{color:var(--gold2);font-size:.8rem;letter-spacing:.1em}.pg .pg-mrew small{color:var(--mut);font-size:.76rem}
.pg .pg-st{color:var(--gold2);letter-spacing:.06em;margin-left:6px}.pg .pg-st i{font-style:normal;color:rgba(255,255,255,.2)}
.pg .pg-trails{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 2px}.pg .pg-tr{width:44px;height:26px;border:1px solid rgba(255,255,255,.18);border-radius:2px;background:linear-gradient(100deg,transparent 8%,var(--c2) 40%,var(--c1) 70%,#fff 78%,transparent 92%),#15121f;transform:skewX(-14deg)}.pg .pg-tr:disabled{opacity:.22}.pg .pg-tr.on{border-color:#fff;box-shadow:0 0 0 2px var(--gold)}
.pg .pg-titles{display:flex;flex-wrap:wrap;gap:8px}.pg .pg-t{color:var(--tc)}.pg .pg-t:disabled{color:var(--dim);opacity:.6}.pg .pg-t.on{background:linear-gradient(180deg,color-mix(in srgb,var(--tc) 40%,#2a2238),#1a1424);color:#fff;border-color:var(--tc)}`;
  W.document.head.appendChild(s);
}
export { TITLES as TITLE_DB };
