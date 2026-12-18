// Chiến Hồn – giao diện DOM: menu, trang bị, phụ lục, thiết lập trận, chiến dịch, kết quả, cửa hàng.
import { ELEMS, WEAPONS, SKILLS, ARMORS, WGROUP, SGROUP, SLOTS, MAPS, MAP, DIFF, CAMPAIGN, REGIONS, BEASTS, COLORS, WEAPON, SKILL, ARMOR, TRAIN, trainCost, skillUpCost, SKILL_MAX, gearStats } from './data.js';
import { S, persist, owns, addGold, grant, skLv, wLv, WMAX, wUpCost, validLoad, campReward, campIndex, campTotal } from './state.js';
import { drawWeapon, drawHuman, stepPose, LOOKS } from './paint.js';
import { fighter, GUN_MUL } from './logic.js';
import { KEYHELP } from './input.js';
import { daily, qText, qInfo, qReady, qClaim, claimStreak, streakGold, mStars, mPts, mNext, mStarTxt, TIERS, tierOf, rankPts } from './quests.js';
import { sfx } from './audio.js';
import { progUI, progReady } from './progression.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const L = (o) => (Hub.lang() === 'en' ? o.en || o.vi : o.vi);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const root = document.getElementById('ui');
let API = null, onClose = null, previewRAF = 0;
const regionName = (r) => L(REGIONS[r] || REGIONS[0]);

// ---------- ảnh thu nhỏ vũ khí ----------
const thumbs = new Map();
// ảnh vũ khí vẽ khi cuộn tới (danh sách có hàng trăm món)
const thIO = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const im = e.target; thIO.unobserve(im); if (im.dataset.th) { im.src = weaponThumb(im.dataset.th); im.removeAttribute('data-th'); } } }, { rootMargin: '300px' }) : null;
function hydrateThumbs(el) { for (const im of el.querySelectorAll('img[data-th]')) { if (thIO) thIO.observe(im); else { im.src = weaponThumb(im.dataset.th); im.removeAttribute('data-th'); } } }
new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches && n.matches('img[data-th]')) hydrateThumbs(n.parentNode || n); else if (n.querySelector && n.querySelector('img[data-th]')) hydrateThumbs(n); } }).observe(document.documentElement, { childList: true, subtree: true });
export function weaponThumb(id) {
  if (thumbs.has(id)) return thumbs.get(id);
  const w = WEAPON[id], c = document.createElement('canvas'); c.width = 168; c.height = 84; const x = c.getContext('2d'); x.scale(2, 2);
  const f = { st: 'idle', spin: 0, w, fx: {}, vx: 0 }, d = w.draw || {};
  if (d.glow) { const g = x.createRadialGradient(42, 21, 2, 42, 21, 40); g.addColorStop(0, d.glow + '66'); g.addColorStop(1, d.glow + '00'); x.fillStyle = g; x.fillRect(0, 0, 84, 42); }
  if (d.t === 'none') { x.font = '34px system-ui'; x.textAlign = 'center'; x.fillText((w.base || w.id) === 'fist' ? '👊' : w.fire && w.fire.p === 'star' ? '✴️' : w.fire && w.fire.p === 'bomb' ? '💣' : w.fire && w.fire.p === 'boomerang' ? '🪃' : '🗡️', 42, 32); }
  else if (['gaunt', 'claw', 'katar', 'tonfa'].includes(d.t)) { x.translate(30, 26); x.lineCap = 'round'; x.strokeStyle = '#14101f'; x.lineWidth = 10; x.beginPath(); x.moveTo(-14, 6); x.lineTo(8, 0); x.stroke(); x.fillStyle = d.t === 'gaunt' ? d.c : '#f3d2b5'; x.beginPath(); x.arc(10, 0, d.t === 'gaunt' ? 9 : 6, 0, 7); x.fill(); x.lineWidth = 2; x.stroke(); x.strokeStyle = d.c; x.lineWidth = d.t === 'tonfa' ? 5 : 3; x.beginPath(); if (d.t === 'claw') { for (const o of [-4, 0, 4]) { x.moveTo(12, o); x.lineTo(36, o * 1.6); } } else if (d.t === 'katar') { x.moveTo(12, 0); x.lineTo(40, 0); } else if (d.t === 'tonfa') { x.moveTo(-20, 3); x.lineTo(22, 3); } x.stroke(); }
  else { const len = (d.len || 40) + (d.t === 'pole' ? 0 : 10), s = Math.min(1, 70 / len); x.translate(d.t === 'pole' ? 14 : 12, 26); x.scale(s, s); drawWeapon(x, w, d.t === 'pole' ? len * 0.2 : 0, 0, 90, f, d.t === 'whip', 0.3); }
  const url = c.toDataURL(); thumbs.set(id, url); return url;
}
function icon(kind, it) {
  if (kind === 'w') return thumbs.has(it.id) ? '<img class="th" alt="" src="' + thumbs.get(it.id) + '">' : '<img class="th" alt="" data-th="' + it.id + '" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">';
  if (kind === 's') return '<span class="ic" style="--c:' + it.c + '">' + it.icon + '</span>';
  const g = { head: '⛑', body: '🥋', feet: '🥾', charm: '📿' }[it.slot]; return '<span class="ic" style="--c:' + it.look.c + '">' + g + '</span>';
}
const statTxt = (st) => Object.entries(st).map(([k, v]) => ({ hp: T('Máu', 'HP'), def: T('Giáp', 'Def'), spd: T('Tốc', 'Spd'), jump: T('Nhảy', 'Jump'), en: T('Khí', 'Ki'), dmg: T('Công', 'Atk') }[k] + ' ' + (v > 0 ? '+' : '') + v + '%')).join(' · ');
function wStats(w) { if (w.fire) { const F = w.fire; return T('Sát thương', 'Damage') + ' ' + Math.round(F.dmg * F.n * GUN_MUL) + ' · ' + T('Tốc bắn', 'Rate') + ' ' + (1 / F.rate).toFixed(1) + '/s · ' + (F.reload ? T('Băng đạn ', 'Mag ') + F.mag : T('Không cần nạp', 'No reload')); }
  return T('Sát thương', 'Damage') + ' ' + Math.round(w.dmg * 100) + ' · ' + T('Tầm', 'Reach') + ' ' + w.reach + ' · ' + T('Tốc độ', 'Speed') + ' ' + Math.round(w.spd * 100) + (w.block ? ' · ' + T('Đỡ +', 'Block +') + Math.round(w.block * 100) + '%' : ''); }
const inspTxt = (s) => s.insp ? '<br><span class="insp">💡 ' + T('Ý tưởng từ: ', 'Inspired by: ') + esc(s.insp) + '</span>' : '';
function sStats(s) { const P = s.p; const parts = []; if (P.dmg) parts.push(T('Sát thương ', 'Damage ') + Math.round(P.dmg * (P.n || 1) * (s.t === 'beam' ? P.dur / 0.085 : s.t === 'gatling' ? P.dur / P.every : 1))); parts.push(T('Khí ', 'Ki ') + s.cost); parts.push(T('Hồi ', 'CD ') + s.cd + 's'); parts.push(T('Vận ', 'Cast ') + s.cast + 's'); return parts.join(' · '); }

// ---------- khung màn hình ----------
function show(html, cls) { stopPreview(); root.innerHTML = '<div class="scr ' + (cls || '') + '">' + html + '</div>'; root.hidden = false; root.scrollTop = 0; const s = root.firstChild; s.addEventListener('click', clickHandler); return s; }
const handlers = {};
function clickHandler(e) { const a = e.target.closest('[data-a]'); if (!a) return; const h = handlers[a.dataset.a]; if (h) { sfx('ui'); h(a.dataset.v, a, e); } }
function hdr(title, back) { const i = title.indexOf(' · '), h = i > 0 ? title.slice(0, i) + '<small>' + title.slice(i + 3) + '</small>' : title;
  return '<header class="hd"><button class="back" data-a="' + (back || 'home') + '" aria-label="' + T('Quay lại', 'Back') + '"><i></i></button><h2>' + h + '</h2><span class="gold">' + coin() + S.gold.toLocaleString() + '</span></header>'; }
const coin = () => '<i class="coin" aria-hidden="true"></i>';
// độ hiếm theo vùng đất bán món đồ: vùng càng sâu càng hiếm
const RAR = [['c', 'Thường', 'Common'], ['r', 'Hiếm', 'Rare'], ['e', 'Sử thi', 'Epic'], ['l', 'Huyền thoại', 'Legendary']];
function rar(it) { return !it || !it.price ? RAR[0] : RAR[Math.min(3, (it.r || 0) >> 1)]; }
function tint(kind, it) { const e = it && it.el && ELEMS.find((x) => x.id === it.el); return e ? e.c : kind === 's' ? it.c : kind === 'a' ? (it.look && it.look.c) : ''; }
function cardAttr(kind, it) { const R = rar(it), c = tint(kind, it); return ' r-' + R[0] + (c ? '" style="--ec:' + c : ''); }
const rarTag = (it) => { const R = rar(it); return '<i class="rt r-' + R[0] + '">' + T(R[1], R[2]) + '</i>'; };

export const UI = {
  init(api) { API = api; },
  hide() { root.hidden = true; root.innerHTML = ''; stopPreview(); },
  home() { home(); },
  result(r) { result(r); },
  shop(o) { shop(o); },
  loadout(o) { loadout(o || {}); },
  pauseExtra() {}
};

// ---------- trang chủ ----------
function home() {
  const st = Object.values(S.camp.stars).reduce((a, b) => a + b, 0), adv = S.adv;
  show(`<div class="logo"><div class="kicker">${T('Võ đài huyền thoại', 'Legendary arena')}</div><h1>CHIẾN HỒN</h1><div class="sub">${WEAPONS.length} ${T('vũ khí', 'weapons')} · ${SKILLS.length} ${T('chiêu thức', 'skills')} · ${ARMORS.length} ${T('món giáp', 'armors')} · ${MAPS.length} ${T('đấu trường', 'arenas')}</div></div>
  <div class="gold big">${coin()}${S.gold.toLocaleString()}</div>
  <div class="modes">
    <button class="mode hero" data-a="adv"><i class="mi">🗺️</i><b>${T('Phiêu lưu', 'Adventure')}</b><small>${adv ? T('Cấp ', 'Level ') + adv.lv + ' · ' + regionName(adv.region) : T('Đi qua 8 vùng đất, săn quái, mua đồ ở từng cửa hàng, hạ trùm', 'Travel 8 lands, hunt monsters, shop in each town, defeat bosses')}</small></button>
    <button class="mode" data-a="camp"><i class="mi">📜</i><b>${T('Chiến dịch', 'Campaign')}</b><small>${st}/90 ★</small></button>
    <button class="mode" data-a="rank" style="--rk:${TIERS[tierOf()].c}"><i class="mi">🏆</i><b>${T('Xếp hạng', 'Ranked')}</b><small><span style="color:${TIERS[tierOf()].c}">${esc(L(TIERS[tierOf()]))}</span> · ${rankPts()} ${T('điểm', 'pts')}</small></button>
    <button class="mode" data-a="solo"><i class="mi">⚔️</i><b>${T('Đấu đơn', 'Duel')}</b><small>${T('1 đấu 1 với máy', '1 vs CPU')}</small></button>
    <button class="mode" data-a="squad"><i class="mi">👥</i><b>${T('Một chọi đội', '1 vs Squad')}</b><small>${T('Hạ cả nhóm máy', 'Beat a whole squad')}</small></button>
    <button class="mode" data-a="surv"><i class="mi">🔥</i><b>${T('Sinh tồn', 'Survival')}</b><small>${T('Kỷ lục: ', 'Best: ')}${S.best.surv} ${T('đợt', 'waves')}</small></button>
    <button class="mode" data-a="bossm"><i class="mi">👑</i><b>${T('Đấu trùm', 'Boss Rush')}</b><small>${T('Chọn trùm bất kỳ, đồ mở hết', 'Pick any boss, all gear')}</small></button>
    <button class="mode" data-a="lab"><i class="mi">🧪</i><b>${T('Phòng tập', 'Training room')}</b><small>${T('Thử mọi vũ khí, chiêu trên hình nộm', 'Try any weapon and skill on dummies')}</small></button>
    <button class="mode" data-a="duo"><i class="mi">🎮</i><b>${T('2 người', '2 Players')}</b><small>${T('Chung một máy', 'Same device')}</small></button>
  </div>
  <div class="row">
    <button class="btn ${qReady() ? 'primary' : ''}" data-a="quests">📅 ${T('Nhiệm vụ', 'Quests')}${qReady() ? ' <span class="badge">' + qReady() + '</span>' : ''}</button>
    <button class="btn ${progReady() ? 'primary' : ''}" data-a="prog">🏅 ${T('Tiến trình', 'Progress')}${progReady() ? ' <span class="badge">' + progReady() + '</span>' : ''}</button>
    <button class="btn" data-a="load">🎽 ${T('Trang bị', 'Loadout')}</button>
    <button class="btn" data-a="cat">📖 ${T('Phụ lục', 'Catalog')}</button>
    <button class="btn" data-a="opts">⚙️ ${T('Cài đặt & phím', 'Settings & keys')}</button>
    ${window.parent !== window ? `<button class="btn" data-a="quit">🚪 ${T('Thoát ra trang chủ', 'Exit to site')}</button>` : ''}
  </div>`, 'home');
}
handlers.quit = () => { if (window.Hub && Hub.exit) Hub.exit(); };
handlers.home = () => { sfx('ui'); home(); };
handlers.adv = () => API.start('adv', {});
handlers.lab = () => API.start('lab', {});
handlers.rank = () => { const t = tierOf(), R = S.rank || { w: 0, l: 0, best: 0 };
  show(hdr(T('Võ đài xếp hạng', 'Ranked arena')) + `<p class="note">${T('Đấu 1–1, thắng 2 hiệp. Dùng bộ trang bị Chiến dịch (đồ đã sở hữu). Thắng +25 điểm (chuỗi thắng cộng thêm), thua bị trừ nhưng không rớt bậc. Bậc càng cao đối thủ càng mạnh, thưởng càng lớn.', 'First to 2 rounds. Uses your Campaign loadout (owned gear). Win +25 pts (win streaks add more); losses cost points but never drop your tier. Higher tiers bring tougher foes and bigger rewards.')}</p>
  <div class="tiers">${TIERS.map((x, i) => `<div class="tier ${i === t ? 'on' : ''} ${i < t ? 'done' : ''}" style="--c:${x.c}"><b>${esc(L(x))}</b><small>${x.at} ${T('điểm', 'pts')}</small></div>`).join('')}</div>
  <p class="note">${T('Điểm hiện tại', 'Points')}: <b>${rankPts()}</b> · ${T('Cao nhất', 'Best')}: ${R.best || 0} · ${T('Thắng/thua', 'W/L')}: ${R.w || 0}/${R.l || 0}</p>
  <div class="row"><button class="btn primary" data-a="rankgo">⚔️ ${T('Tìm đối thủ', 'Find opponent')}</button><button class="btn" data-a="rankload">🎽 ${T('Trang bị', 'Loadout')}</button></div>`, 'setup'); };
handlers.rankload = () => loadout({ prog: true, back: () => handlers.rank() });
handlers.rankgo = () => API.start('rank', { tier: tierOf() });
function quests() { const D = daily(), en = Hub.lang() === 'en';
  const rows = D.q.map((q, i) => { const I = qInfo(q.id), ok = q.p >= I.n; return `<div class="quest ${q.c ? 'done' : ''}"><div class="qt"><b>${esc(qText(q, en ? 'en' : 'vi'))}</b><small>${Math.floor(q.p).toLocaleString()} / ${I.n.toLocaleString()} · ${coin()}${I.g}</small><i style="width:${Math.min(100, q.p / I.n * 100)}%"></i></div>${q.c ? '<span class="qok">✓</span>' : `<button class="btn ${ok ? 'primary' : ''}" data-a="qclaim" data-v="${i}" ${ok ? '' : 'disabled'}>${T('Nhận', 'Claim')}</button>`}</div>`; }).join('');
  show(hdr(T('Nhiệm vụ hôm nay', 'Today’s quests')) + `
  <div class="quest streak"><div class="qt"><b>🔥 ${T('Chuỗi ngày chơi', 'Daily streak')}: ${D.streak} ${T('ngày', 'days')}</b><small>${T('Vào chơi mỗi ngày để thưởng tăng dần (tối đa ngày 7)', 'Play every day for growing rewards (max on day 7)')} · ${coin()}${streakGold(D.streak)}</small></div>${D.bonus ? '<span class="qok">✓</span>' : '<button class="btn primary" data-a="qstreak">' + T('Nhận', 'Claim') + '</button>'}</div>
  ${rows}<div class="row"><button class="btn" data-a="prog" data-v="week">📜 ${T('Nhiệm vụ tuần', 'Weekly quests')}</button></div><p class="note">${T('Xong cả 3 nhiệm vụ được thưởng thêm 💰150. Nhiệm vụ mới mỗi ngày (Phòng tập và chế độ 2 người không tính).', 'Finish all 3 for a bonus 💰150. New quests every day (Training room and 2-player do not count).')}</p>`, 'setup'); }
handlers.quests = () => quests();
// màn Tiến trình (progression.js): thành tựu, nhiệm vụ tuần, mùa giải, thông thạo, danh hiệu
handlers.prog = (v) => progUI({ show, hdr, esc, coin, sfx, back: 'home' }, v);
handlers.qclaim = (v) => { const g = qClaim(+v); if (g) { sfx('buy'); } quests(); };
handlers.qstreak = () => { if (claimStreak()) sfx('buy'); quests(); };
handlers.camp = () => campaign();
handlers.solo = () => setup('solo');
handlers.bossm = () => setup('boss');
handlers.bpick = (v) => { S.opt.boss = v; persist(); setup('boss'); };
handlers.squad = () => setup('squad');
handlers.surv = () => setup('surv');
handlers.duo = () => setup('duo');
handlers.load = () => loadout({});
handlers.cat = () => catalog('w');
handlers.opts = () => options();

// ---------- thiết lập trận ----------
let setupKind = 'solo', foeCfg = null;
function setup(kind) {
  setupKind = kind; const o = S.opt;
  const maps = MAPS.map((m) => `<button class="mapc ${o.map === m.id ? 'on' : ''}" data-a="map" data-v="${m.id}" style="--a:${m.sky[0]};--b:${m.sky[2]};--g:${m.ground}"><span>${L(m)}</span>${m.hz ? '<i>' + ({ ice: '❄', lava: '🌋', storm: '⚡', wind: '🍃', void: '🌌' }[m.hz]) + '</i>' : ''}</button>`).join('');
  const diff = DIFF.map((d, i) => `<button class="chip ${o.diff === i ? 'on' : ''}" data-a="diff" data-v="${i}">${Hub.lang() === 'en' ? d[1] : d[0]}</button>`).join('');
  const title = { boss: T('Đấu trùm', 'Boss Rush'), solo: T('Đấu đơn', 'Duel'), squad: T('Một chọi đội', '1 vs Squad'), surv: T('Sinh tồn', 'Survival'), duo: T('2 người', '2 Players') }[kind];
  let extra = '';
  if (kind === 'solo' || kind === 'duo') extra += `<h3>${T('Số hiệp', 'Rounds')}</h3><div class="chips">${[1, 3, 5].map((n) => `<button class="chip ${o.rounds === n ? 'on' : ''}" data-a="rounds" data-v="${n}">${n === 1 ? T('1 hiệp', '1 round') : T('Thắng ', 'Best of ') + n}</button>`).join('')}</div>`;
  if (kind === 'squad') extra += `<h3>${T('Số kẻ địch', 'Enemies')}</h3><div class="chips">${[2, 3, 4, 5].map((n) => `<button class="chip ${o.squadN === n ? 'on' : ''}" data-a="sqn" data-v="${n}">${n}</button>`).join('')}</div>`;
  if (kind === 'solo') extra += `<h3>${T('Đối thủ', 'Opponent')}</h3><div class="chips"><button class="chip ${!foeCfg ? 'on' : ''}" data-a="foe" data-v="rand">🎲 ${T('Ngẫu nhiên', 'Random')}</button><button class="chip ${foeCfg ? 'on' : ''}" data-a="foe" data-v="pick">🛠 ${T('Tự chọn đồ cho máy', 'Pick CPU gear')}</button></div>${foeCfg ? '<p class="note">' + L(WEAPON[foeCfg.w]) + ' + ' + foeCfg.s.map((s) => L(SKILL[s])).join(', ') + '</p>' : ''}`;
  if (kind === 'boss') { const BL = API.bossList(); if (!BL.some((b) => b.id === o.boss)) o.boss = BL[0].id;
    extra = `<h3>${T('Chọn trùm', 'Pick a boss')}</h3><div class="maps">${BL.map((b) => { const m = MAP[b.map]; return `<button class="mapc boss ${o.boss === b.id ? 'on' : ''}" data-a="bpick" data-v="${b.id}" style="--a:${m.sky[0]};--b:${m.sky[2]};--g:${m.ground}"><span>👑 ${esc(T(b.vi, b.en))}<small>${esc(L(WEAPON[b.w]))} · ${b.s.map((k) => SKILL[k].icon).join('')}</small></span></button>`; }).join('')}</div>` + extra; }
  show(hdr(title) + `${kind === 'boss' ? '' : '<h3>' + T('Đấu trường', 'Arena') + '</h3><div class="maps">' + maps + '</div>'}${kind !== 'duo' ? '<h3>' + T('Độ khó', 'Difficulty') + '</h3><div class="chips">' + diff + '</div>' : ''}${extra}
  <div class="loadrow">${loadChip(S.load, 'P1')}${kind === 'duo' ? loadChip(S.load2, 'P2') : ''}</div>
  <p class="note">${T('Chế độ tự do: mở khoá toàn bộ vũ khí, chiêu và giáp. Cấp nâng cấp chiêu và rèn vũ khí bạn đã có vẫn được tính.', 'Free mode: every weapon, skill and armor is unlocked. Your skill and weapon upgrades still apply.')}${kind === 'duo' ? '<br>' + keyLine('p1') + '<br>' + keyLine('p2') : ''}</p>
  <div class="row"><button class="btn primary big" data-a="go">${T('VÀO TRẬN', 'FIGHT')} ▶</button></div>`, 'setup');
}
function loadChip(Ld, who) { return `<button class="loadc" data-a="loadfor" data-v="${who}"><img alt="" src="${weaponThumb(Ld.w)}"><span><b>${who} · ${esc(L(WEAPON[Ld.w]))}</b><small>${Ld.s.map((s) => SKILL[s].icon + ' ' + esc(L(SKILL[s]))).join(' · ') || T('Không chiêu', 'No skills')}</small></span><em>✎</em></button>`; }
function keyLine(who) { const k = KEYHELP[who]; return `<b>${who.toUpperCase()}</b>: ${T('đi', 'move')} ${k.move} · ${T('nhảy', 'jump')} ${k.jump} · ${T('đỡ', 'block')} ${k.block} · ${T('đánh', 'atk')} ${k.atk} · ${T('đòn nặng', 'heavy')} ${k.hvy} · ${T('lướt', 'dodge')} ${k.dodge} · ${T('chiêu', 'skills')} ${k.skills} · ${T('nộ hồn', 'rage')} ${k.rage}`; }
handlers.map = (v) => { S.opt.map = v; persist(); setup(setupKind); };
handlers.diff = (v) => { S.opt.diff = +v; persist(); setup(setupKind); };
handlers.rounds = (v) => { S.opt.rounds = +v; persist(); setup(setupKind); };
handlers.sqn = (v) => { S.opt.squadN = +v; persist(); setup(setupKind); };
handlers.foe = (v) => { if (v === 'rand') { foeCfg = null; setup(setupKind); } else loadout({ foe: true }); };
handlers.loadfor = (v) => loadout({ who: v === 'P2' ? 2 : 1, back: () => setup(setupKind) });
handlers.go = () => API.start(setupKind, { map: S.opt.map, diff: S.opt.diff, rounds: S.opt.rounds, n: S.opt.squadN, foe: setupKind === 'solo' ? foeCfg : null, boss: S.opt.boss });

// ---------- chiến dịch ----------
function campaign() {
  let unlocked = true, html = '';
  CAMPAIGN.forEach((ch, ci) => {
    const nodes = ch.fights.map((e, fi) => { const key = ci + '-' + fi, st = S.camp.stars[key] || 0, open = unlocked; if (!st) unlocked = false;
      const rw = campReward(campIndex(CAMPAIGN, ci, fi), campTotal(CAMPAIGN)), rwTxt = rw ? `<i class="rw ${st ? 'got' : ''}">${st ? '✓' : '🎁'} ${esc(L(rw.it))}</i>` : '';
      return `<button class="node ${e.boss ? 'boss' : ''} ${open ? '' : 'lock'}" ${open ? 'data-a="cfight" data-v="' + key + '"' : 'disabled'}><span class="nm">${open ? esc(L({ vi: e.name, en: e.en })) : '🔒'}</span><span class="st">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span><small>${open ? L(WEAPON[e.w]) + (e.s.length ? ' + ' + e.s.map((s) => SKILL[s].icon).join('') : '') : ''}</small>${rwTxt}</button>`; }).join('');
    html += `<section class="chap" style="--a:${MAP[ch.map].sky[0]};--b:${MAP[ch.map].sky[2]}"><h3>${L(ch)}</h3><div class="nodes">${nodes}</div></section>`;
  });
  const Lo = validLoad(S.loadP, true), warn = Lo.w !== S.loadP.w || Lo.s.length !== S.loadP.s.length;
  show(hdr(T('Chiến dịch', 'Campaign')) + `<p class="note">${T('Mỗi trận thắng lần đầu mở khoá 1 món mới 🎁 (vũ khí, chiêu hoặc giáp) dùng được cả ở Phiêu lưu. Chiến dịch dùng đồ bạn đã có. Thắng càng ít mất máu càng nhiều sao.', 'Each first win unlocks a new item 🎁 (weapon, skill or armor), usable in Adventure too. The campaign uses gear you own. Lose less health for more stars.')}${warn ? '<br><b class="warn">' + T('Một số đồ trong bộ trang bị chưa sở hữu, sẽ được thay bằng đồ có sẵn.', 'Some loadout items are not owned yet and will be replaced.') + '</b>' : ''}</p>
  <div class="loadrow">${loadChip(Lo, T('Bộ đồ', 'Loadout')).replace('data-a="loadfor"', 'data-a="loadprog"')}</div>${html}`, 'camp');
}
handlers.loadprog = () => loadout({ prog: true, back: () => campaign() });
handlers.cfight = (v) => { const [ch, fi] = v.split('-').map(Number); API.start('camp', { ch, fi }); };

// ---------- trang bị ----------
let loEl = 'all', catEl = 'all';
const elOk = (it, sel) => sel === 'all' || (sel === 'base' ? !it.el && !it.base : sel === 'var' ? !!it.base && !it.el : it.el === sel);
const gkey = (kind, it) => kind === 'w' ? (it.base || it.id) : it.base || (it.form ? 'f:' + it.form : it.id);
function groupsOf(kind, list) { const m = new Map(); for (const it of list) { const k = gkey(kind, it); if (!m.has(k)) m.set(k, []); m.get(k).push(it); } return m; }
const ALLW = () => WEAPONS, ALLS = () => SKILLS;
function groupList(kind, key) { return (kind === 'w' ? WEAPONS : SKILLS).filter((it) => gkey(kind, it) === key); }
function groupName(kind, arr) { const a = arr[0]; return a.form && !a.base ? L({ vi: a.fvi, en: a.fen }) : L(arr.find((x) => !x.el && !x.base) || a); }
function vdots(arr) { const els = arr.filter((x) => x.el), vs = arr.filter((x) => x.base && !x.el); return '<span class="vdots">' + els.map((x) => `<i style="--ec:${(ELEMS.find((e) => e.id === x.el) || {}).c}"></i>`).join('') + (vs.length ? `<i class="vx">${vs.length}</i>` : '') + ' <b>' + arr.length + ' ' + T('bản ▸', 'versions ▸') + '</b></span>'; }
function chipsEl(cur, act, kind) { return '<div class="chips filt el scroll">' + [['all', T('Mọi hệ', 'All elements')], ['base', T('Gốc', 'Base')], ...(kind === 's' ? [['var', T('Cực Hạn / Thần Tốc', 'Max / Swift')]] : []), ...ELEMS.map((e) => [e.id, Hub.lang() === 'en' ? e.se : e.vi, e.c])].map(([k, l, c]) => `<button class="chip ${cur === k ? 'on' : ''}" data-a="${act}" data-v="${k}"${c ? ` style="--ec:${c}"` : ''}>${c ? '<i class="dot"></i>' : ''}${l}</button>`).join('') + '</div>'; }
let LO = null, loTab = 'w', loGroup = 'all', loWho = 1, loFoe = false, loBack = null, loProg = false;
function loadout(o) {
  loWho = o.who || 1; loFoe = !!o.foe; loProg = !!o.prog && !loFoe; loBack = o.back || null; LO = loFoe ? JSON.parse(JSON.stringify(foeCfg || { w: 'katana', s: ['fire', 'blink'], gear: [], col: '#5ad8ff', look: { skin: '#e8b98f', hair: 'short', hairC: '#3a2a20' } })) : (loWho === 2 ? S.load2 : loProg ? S.loadP : S.load);
  LO.look = LO.look || { skin: '#f3d2b5', hair: 'spiky', hairC: '#1e1a2a' }; LO.gear = LO.gear || [];
  renderLoad();
}
function renderLoad() {
  const tabs = [['w', '🗡 ' + T('Vũ khí', 'Weapon')], ['s', '✨ ' + T('Chiêu (4)', 'Skills (4)')], ['a', '🛡 ' + T('Giáp', 'Armor')], ['l', '🎨 ' + T('Ngoại hình', 'Look')]].filter((t) => !(loFoe && (t[0] === 'a')));
  let body = '';
  if (loTab === 'w') { body = chipsGroups(WGROUP) + '<div class="grid">' + gcards('w', WEAPONS.filter((w) => loGroup === 'all' || w.g === loGroup)) + '</div>'; }
  else if (loTab === 's') { body = `<div class="slots">${[0, 1, 2, 3].map((i) => { const id = LO.s[i]; return id ? `<button class="slot on" data-a="unsk" data-v="${id}" style="--c:${SKILL[id].c}"><span>${SKILL[id].icon}</span><small>${esc(L(SKILL[id]))}</small><i>✕</i></button>` : '<div class="slot empty">' + (i + 1) + '</div>'; }).join('')}</div>` + chipsGroups(SGROUP) + '<div class="grid">' + gcards('s', SKILLS.filter((s) => loGroup === 'all' || s.g === loGroup)) + '</div>'; }
  else if (loTab === 'a') { const gs = gearStats(LO.gear); body = `<p class="note">${loProg ? T('Chiến dịch & Phiêu lưu: chỉ mặc được giáp đã có. Mỗi ô một món.', 'Campaign & Adventure: owned armor only. One per slot.') : T('Chế độ tự do: mặc thử mọi món giáp. Mỗi ô một món.', 'Free modes: try any armor. One per slot.')}<br><b>${statTxt(Object.fromEntries(Object.entries(gs).filter(([, v]) => v))) || T('Chưa mặc giáp', 'No armor')}</b></p>` + SLOTS.map(([sl, vi, en]) => '<h3>' + (Hub.lang() === 'en' ? en : vi) + '</h3><div class="grid">' + ARMORS.filter((a) => a.slot === sl).map((a) => card('a', a, LO.gear.includes(a.id))).join('') + '</div>').join(''); }
  else { body = `<h3>${T('Màu áo', 'Outfit')}</h3><div class="chips">${COLORS.map((c) => `<button class="sw ${LO.col === c ? 'on' : ''}" style="--c:${c}" data-a="col" data-v="${c}" aria-label="${c}"></button>`).join('')}</div>
    <h3>${T('Kiểu tóc', 'Hair')}</h3><div class="chips">${LOOKS.HAIRS.map((h) => `<button class="chip ${LO.look.hair === h ? 'on' : ''}" data-a="hair" data-v="${h}">${{ spiky: T('Dựng', 'Spiky'), short: T('Ngắn', 'Short'), tied: T('Buộc', 'Tied'), long: T('Dài', 'Long'), mohawk: 'Mohawk', swept: T('Vuốt', 'Swept') }[h]}</button>`).join('')}</div>
    <h3>${T('Màu tóc', 'Hair colour')}</h3><div class="chips">${LOOKS.HAIRC.map((c) => `<button class="sw ${LO.look.hairC === c ? 'on' : ''}" style="--c:${c}" data-a="hairc" data-v="${c}" aria-label="${c}"></button>`).join('')}</div>
    <h3>${T('Màu da', 'Skin')}</h3><div class="chips">${LOOKS.SKINS.map((c) => `<button class="sw ${LO.look.skin === c ? 'on' : ''}" style="--c:${c}" data-a="skin" data-v="${c}" aria-label="${c}"></button>`).join('')}</div>`; }
  const title = loFoe ? T('Đồ cho máy', 'CPU gear') : loProg ? T('Trang bị · Chiến dịch & Phiêu lưu', 'Loadout · Campaign & Adventure') : T('Trang bị · Chế độ tự do', 'Loadout · Free modes') + (loWho === 2 ? ' · P2' : S.opt && setupKind === 'duo' ? ' · P1' : '');
  const s = show(hdr(title, 'lback') + `<div class="lo"><div class="pv"><canvas id="pv" width="360" height="420" aria-label="${T('Xem trước nhân vật', 'Character preview')}"></canvas><div class="pvinfo"><b>${esc(L(WEAPON[LO.w]))}</b><small>${wStats(WEAPON[LO.w])}</small><div>${LO.s.map((id) => '<span class="mini" style="--c:' + SKILL[id].c + '">' + SKILL[id].icon + '</span>').join('')}</div></div>${loFoe ? '<button class="btn primary" data-a="foedone">' + T('Xong', 'Done') + '</button>' : ''}</div>
  <div class="lom"><nav class="tabs">${tabs.map(([k, l]) => `<button class="${loTab === k ? 'on' : ''}" data-a="ltab" data-v="${k}">${l}</button>`).join('')}</nav>${body}</div></div>`, 'load');
  startPreview(s.querySelector('#pv'));
}
function chipsGroups(G) { return '<div class="chips filt scroll"><button class="chip ' + (loGroup === 'all' ? 'on' : '') + '" data-a="lgrp" data-v="all">' + T('Tất cả', 'All') + '</button>' + G.map(([k, vi, en]) => `<button class="chip ${loGroup === k ? 'on' : ''}" data-a="lgrp" data-v="${k}">${Hub.lang() === 'en' ? en : vi}</button>`).join('') + '</div>'; }
// danh sách gom nhóm: mỗi loại 1 thẻ, bấm vào mới hiện các bản hệ / Cực Hạn / Thần Tốc
function gcards(kind, list) { let h = ''; for (const [k, arr] of groupsOf(kind, list)) { const sel = kind === 'w' ? arr.find((x) => x.id === LO.w) : arr.find((x) => LO.s.includes(x.id));
    if (arr.length === 1) { h += card(kind, arr[0], kind === 'w' ? LO.w === arr[0].id : LO.s.includes(arr[0].id)); continue; }
    const rep = sel || arr.find((x) => !x.el && !x.base) || arr[0]; h += card(kind, rep, !!sel, { a: 'vgrp', v: kind + '|' + k, name: sel ? L(sel) : groupName(kind, arr), extra: vdots(arr) }); }
  return h; }
let vgKey = null;
function variants() { const [kind, key] = vgKey.split('|'), arr = groupList(kind, key);
  show(hdr(groupName(kind, arr) + ' · ' + T('chọn bản', 'pick a version'), 'vback') + '<p class="note">' + T('Mỗi hệ có hiệu ứng riêng khi đánh trúng. Bấm để chọn.', 'Each element adds its own on-hit effect. Tap to choose.') + '</p><div class="grid">' + arr.map((it) => card(kind, it, kind === 'w' ? LO.w === it.id : LO.s.includes(it.id))).join('') + '</div>', 'load'); }
handlers.vgrp = (v) => { vgKey = v; variants(); };
handlers.vback = () => renderLoad();
function card(kind, it, on, grp) {
  const own = kind === 'w' ? owns('w', it.id) : kind === 's' ? owns('s', it.id) : owns('a', it.id), lvl = kind === 's' && own ? skLv(it.id) : kind === 'w' && own ? wLv(it.id) : 0;
  // chế độ tự do: mở hết, không hiện giá; Chiến dịch/Phiêu lưu: chỉ đồ đã sở hữu
  const lock = loProg && !own;
  const tag = own ? (lvl ? '<em class="lv">' + (kind === 's' ? 'Lv ' + lvl : '+' + lvl) + '</em>' : loProg ? '<em class="own">✓ ' + T('Đã có', 'Owned') + '</em>' : '') : loProg ? '<em class="buy">' + coin() + it.price + ' · ' + esc(regionName(it.r)) + '</em>' : '';
  const desc = kind === 'w' ? (mPts(it.id) ? '<span class="mst" title="' + T('Thông thạo', 'Mastery') + '">' + mStarTxt(it.id) + '</span> ' : '') + wStats(it) + (it.d ? '<br>' + esc(L({ vi: it.d, en: it.de })) : '') + inspTxt(it) : kind === 's' ? esc(L({ vi: it.d, en: it.de })) + '<br><i>' + sStats(it) + '</i>' + inspTxt(it) : statTxt(it.st);
  const ic = '<span class="cv">' + icon(kind, it) + '</span>';
  if (grp) return `<button class="card grp ${on ? 'on' : ''}${cardAttr(kind, it)}" data-a="${grp.a}" data-v="${grp.v}" aria-pressed="${!!on}">${ic}<span class="ct"><b>${esc(grp.name)}</b><small>${desc}</small>${grp.extra}</span></button>`;
  return `<button class="card ${on ? 'on' : ''} ${lock ? 'lock' : ''}${cardAttr(kind, it)}" data-a="pick${kind}" data-v="${it.id}" aria-pressed="${!!on}" ${lock ? 'aria-disabled="true"' : ''}>${ic}<span class="ct"><span class="cm">${rarTag(it)}${tag}</span><b>${esc(L(it))}</b><small>${desc}</small></span></button>`;
}
handlers.ltab = (v) => { loTab = v; loGroup = 'all'; loEl = 'all'; renderLoad(); };
handlers.lel = (v) => { loEl = v; renderLoad(); };
handlers.cel = (v) => { catEl = v; catalog(); };
handlers.lgrp = (v) => { loGroup = v; renderLoad(); };
handlers.pickw = (v) => { if (loProg && !owns('w', v)) return needBuy(WEAPON[v]); LO.w = v; save(); renderLoad(); };
handlers.picks = (v) => { if (loProg && !owns('s', v) && !LO.s.includes(v)) return needBuy(SKILL[v]); const i = LO.s.indexOf(v); if (i >= 0) LO.s.splice(i, 1); else { if (LO.s.length >= 4) LO.s.shift(); LO.s.push(v); } save(); renderLoad(); };
handlers.unsk = (v) => { LO.s = LO.s.filter((s) => s !== v); save(); renderLoad(); };
function needBuy(it) { Hub.toast(T('Chưa có: mua ở ', 'Not owned: buy in ') + regionName(it.r) + T(' (Phiêu lưu) hoặc thắng trận Chiến dịch có 🎁', ' (Adventure) or win a Campaign fight with 🎁')); sfx('err'); }
handlers.picka = (v) => { if (loProg && !owns('a', v)) return needBuy(ARMOR[v]); const sl = ARMOR[v].slot; if (LO.gear.includes(v)) LO.gear = LO.gear.filter((g) => g !== v); else LO.gear = LO.gear.filter((g) => ARMOR[g].slot !== sl).concat(v); save(); renderLoad(); };
handlers.col = (v) => { LO.col = v; save(); renderLoad(); };
handlers.hair = (v) => { LO.look.hair = v; save(); renderLoad(); };
handlers.hairc = (v) => { LO.look.hairC = v; save(); renderLoad(); };
handlers.skin = (v) => { LO.look.skin = v; save(); renderLoad(); };
handlers.foedone = () => { foeCfg = LO; setup('solo'); };
handlers.lback = () => { if (loFoe) { foeCfg = LO; setup('solo'); } else if (loBack) loBack(); else if (API.current() && API.current().kind === 'adv') { UI.hide(); API.current().adv.resumeFromMenu(); } else home(); };
function save() { if (!loFoe) persist(); }
function startPreview(c) {
  if (!c) return; const x = c.getContext('2d'); const f = fighter({ w: LO.w, gear: LO.gear, col: LO.col, look: { ...LO.look, outfit: LO.col, pants: '#2a2638' }, name: 'pv' }); f.ground = true; const vis = { p: null };
  const v = { p: new Float32Array(13), tgt: new Float32Array(13), run: 0, trail: [], seed: 1, flash: 0 }; let last = performance.now(), t = 0, sw = 0;
  const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; sw += dt;
    if (sw > 2.2) { sw = 0; f.st = 'atk'; f.t = 0; const id = f.w.kind === 'gun' ? null : f.w.chain[0]; if (id) { f.mv = { id, ...MOVESL(id), }; } else { f.st = 'shoot'; } }
    if (f.st === 'atk') { f.t += dt; if (f.t > f.mv.dur) { f.st = 'idle'; f.mv = null; } } else if (f.st === 'shoot') { f.t += dt; if (f.t > 0.4) f.st = 'idle'; }
    stepPose(f, v, dt); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(180, 380, 70, 12, 0, 0, 7); x.fill();
    x.translate(170, 380); x.scale(2, 2); drawHuman(x, f, v, t, {}); previewRAF = requestAnimationFrame(loop); };
  previewRAF = requestAnimationFrame(loop);
}
import { MOVES } from './data.js';
function MOVESL(id) { const m = MOVES[id]; return { ...m, a0: m.a[0], a1: m.a[1] }; }
function stopPreview() { cancelAnimationFrame(previewRAF); previewRAF = 0; }

// ---------- phụ lục ----------
let catTab = 'w', catGroup = 'all';
function catalog(tab) {
  catTab = tab || catTab; const tabs = [['w', T('Vũ khí', 'Weapons') + ' (' + WEAPONS.length + ')'], ['s', T('Chiêu thức', 'Skills') + ' (' + SKILLS.length + ')'], ['a', T('Giáp', 'Armor') + ' (' + ARMORS.length + ')'], ['m', T('Quái & trùm', 'Monsters & bosses')], ['k', T('Cách chơi', 'How to play')]];
  let body = '';
  const G = catTab === 'w' ? WGROUP : catTab === 's' ? SGROUP : null;
  if (G) body += '<div class="chips filt scroll"><button class="chip ' + (catGroup === 'all' ? 'on' : '') + '" data-a="cgrp" data-v="all">' + T('Tất cả', 'All') + '</button>' + G.map(([k, vi, en]) => `<button class="chip ${catGroup === k ? 'on' : ''}" data-a="cgrp" data-v="${k}">${Hub.lang() === 'en' ? en : vi}</button>`).join('') + '</div>';
    if (catTab === 'w') body += '<div class="grid wide">' + gentries('w', WEAPONS.filter((w) => catGroup === 'all' || w.g === catGroup)) + '</div>';
  else if (catTab === 's') body += '<div class="grid wide">' + gentries('s', SKILLS.filter((s) => catGroup === 'all' || s.g === catGroup)) + '</div>';
  else if (catTab === 'a') body += SLOTS.map(([sl, vi, en]) => '<h3>' + (Hub.lang() === 'en' ? en : vi) + '</h3><div class="grid wide">' + ARMORS.filter((a) => a.slot === sl).map((a) => entry('a', a)).join('') + '</div>').join('');
  else if (catTab === 'm') body += '<h3>' + T('Quái thú', 'Monsters') + '</h3><div class="grid wide">' + Object.entries(BEASTS).map(([k, b]) => `<div class="card r-c"><span class="cv"><span class="ic" style="--c:#7a6ab0">${{ slime: '🟢', wolf: '🐺', bat: '🦇', golem: '🗿', spirit: '👻' }[k]}</span></span><span class="ct"><b>${esc(L(b))}</b><small>${T('Máu', 'HP')} ×${b.hp} · ${T('Tốc', 'Speed')} ×${b.sp}${b.fly ? ' · ' + T('Bay', 'Flies') : ''}${b.cast ? ' · ' + T('Bắn cầu khí', 'Casts orbs') : ''}${k === 'golem' ? ' · ' + T('Không bị khựng bởi đòn nhẹ', 'Shrugs off light hits') : ''}</small></span></div>`).join('') + '</div><h3>' + T('Trùm các vùng', 'Region bosses') + '</h3><div class="grid wide">' + REGIONS.map((r, i) => `<div class="card r-l" style="--ec:${MAP[r.map].sky[2]}"><span class="cv"><span class="ic" style="--c:${MAP[r.map].sky[2]}">♛</span></span><span class="ct"><b>${esc(Hub.lang() === 'en' ? r.boss[4] : r.boss[3])}</b><small>${regionName(i)} · ${L(WEAPON[r.boss[1]])} + ${r.boss[2].map((s) => SKILL[s].icon + ' ' + esc(L(SKILL[s]))).join(', ')}</small></span></div>`).join('') + '</div>';
  else body += howto();
  show(hdr(T('Phụ lục', 'Catalog')) + `<nav class="tabs">${tabs.map(([k, l]) => `<button class="${catTab === k ? 'on' : ''}" data-a="ctab" data-v="${k}">${l}</button>`).join('')}</nav>` + body, 'cat');
}
function gentries(kind, list) { let h = ''; for (const [k, arr] of groupsOf(kind, list)) { if (arr.length === 1) { h += entry(kind, arr[0]); continue; } const r0 = arr.find((x) => !x.el && !x.base) || arr[0];
    const desc = kind === 'w' ? wStats(r0) + (r0.d && !r0.el ? '<br>' + esc(L({ vi: r0.d, en: r0.de })) : '') + inspTxt(r0) : (r0.el ? esc(L({ vi: r0.d, en: r0.de })).replace(/[^.]*\.\s*$/, '') : esc(L({ vi: r0.d, en: r0.de })) + inspTxt(r0));
    h += `<button class="card grp${cardAttr(kind, r0)}" data-a="cvgrp" data-v="${kind}|${k}"><span class="cv">${icon(kind, r0)}</span><span class="ct"><b>${esc(groupName(kind, arr))}</b><small>${desc}</small>${vdots(arr)}</span></button>`; }
  return h; }
handlers.cvgrp = (v) => { const [kind, key] = v.split('|'), arr = groupList(kind, key); show(hdr(groupName(kind, arr), 'cvback') + '<div class="grid wide">' + arr.map((it) => entry(kind, it)).join('') + '</div>', 'cat'); };
handlers.cvback = () => catalog();
function entry(kind, it) { const own = owns(kind, it.id); const where = it.price ? T('Bán ở ', 'Sold in ') + esc(regionName(it.r)) + ' · ' + coin() + it.price : T('Có sẵn', 'Starter');
  const desc = kind === 'w' ? wStats(it) + (it.d ? '<br>' + esc(L({ vi: it.d, en: it.de })) : '') + inspTxt(it) : kind === 's' ? esc(L({ vi: it.d, en: it.de })) + '<br><i>' + sStats(it) + '</i>' + inspTxt(it) : statTxt(it.st);
  return `<div class="card${cardAttr(kind, it)}"><span class="cv">${icon(kind, it)}</span><span class="ct"><span class="cm">${rarTag(it)}</span><b>${esc(L(it))}</b><small>${desc}</small><small class="where">${where}${own ? ' · <b class="okc">' + T('Đã có', 'Owned') + (kind === 's' ? ' Lv' + skLv(it.id) : kind === 'w' && wLv(it.id) ? ' +' + wLv(it.id) : '') + '</b>' : ''}</small></span></div>`; }
handlers.ctab = (v) => { catTab = v; catGroup = 'all'; catEl = 'all'; catalog(); };
handlers.cgrp = (v) => { catGroup = v; catalog(); };
function howto() {
  const k = KEYHELP.solo;
  return `<div class="howto"><h3>${T('Điều khiển', 'Controls')}</h3><ul>
  <li>⌨️ ${T('Di chuyển', 'Move')}: <b>${k.move}</b> · ${T('Nhảy (2 lần)', 'Jump (double)')}: <b>${k.jump}</b> · ${T('Đỡ', 'Block')}: <b>${k.block}</b></li>
  <li>${T('Đánh thường (liên hoàn)', 'Attack (combo)')}: <b>${k.atk}</b> · ${T('Đòn nặng (phá thủ)', 'Heavy (guard breaker)')}: <b>${k.hvy}</b> · ${T('Lướt né (bất tử ngắn)', 'Dodge (brief i-frames)')}: <b>L / Shift</b> · ${T('Chiêu', 'Skills')}: <b>${k.skills}</b> · ${T('Nộ Hồn', 'Soul Rage')}: <b>V</b></li>
  <li>📱 ${T('Điện thoại: kéo nửa trái để đi, nút bên phải để đánh, đỡ, lướt, nhảy, 4 chiêu và 🔥 Nộ Hồn.', 'Phone: drag the left half to move; buttons on the right to attack, block, dodge, jump, use 4 skills and 🔥 Soul Rage.')}</li>
  <li>🎮 ${T('Tay cầm: X đánh, Y đòn nặng, A nhảy, B lướt, LB đỡ, RB/RT/LT/R3 chiêu, L3 nộ hồn.', 'Gamepad: X attack, Y heavy, A jump, B dodge, LB block, RB/RT/LT/R3 skills, L3 rage.')}</li></ul>
  <h3>${T('Mẹo chiến đấu', 'Combat tips')}</h3><ul>
  <li>${T('Đỡ đúng lúc đòn sắp trúng (0,16 giây đầu) sẽ <b>đỡ hoàn hảo</b>: đối thủ bị choáng, bạn được thêm khí.', 'Block right as a hit lands (first 0.16 s) for a <b>perfect parry</b>: the attacker is stunned and you gain ki.')}</li>
  <li>${T('<b>Đòn theo hướng</b>: giữ đỡ (S) + đánh = quét chân hạ gục; đang chạy tới + đánh = đâm lao người; giữ lùi + đánh = chém lùi.', '<b>Directional moves</b>: hold block (S) + attack = knockdown sweep; running forward + attack = lunging strike; hold back + attack = retreating slash.')}</li>
  <li>${T('Mỗi vũ khí có nhịp đánh riêng: bấm nhanh không đánh nhanh hơn, vũ khí nặng ra đòn chậm nhưng đau.', 'Each weapon has its own rhythm: mashing does not attack faster; heavy weapons are slow but hit hard.')}</li>
  <li>${T('<b>Phản đòn</b>: đánh trúng lúc đối thủ đang vung đòn gây thêm 30% sát thương và choáng lâu hơn.', '<b>Counter hit</b>: striking a foe mid-swing deals 30% more damage and stuns longer.')}</li>
  <li>${T('<b>Tụ lực</b>: giữ đòn nặng (K / chuột phải / 💥) để gồng, đầy lực thì đòn mạnh gần gấp đôi và xuyên đỡ.', '<b>Charge</b>: hold heavy (K / right mouse / 💥) to wind up; a full charge nearly doubles damage and breaks guard.')}</li>
  <li>${T('<b>Quật ngã</b>: bấm đòn nặng sát đối thủ đang đỡ để túm và quật xuống đất.', '<b>Throw</b>: press heavy next to a blocking foe to grab and slam them down.')}</li>
  <li>${T('<b>Huỷ đòn</b>: vừa đánh trúng thì bấm kỹ năng để tung chiêu ngay, nối combo liền mạch. Combo càng dài sát thương mỗi đòn càng giảm nhẹ.', '<b>Cancel</b>: press a skill right after a hit lands to fire it instantly. Long combos deal slightly less per hit.')}</li>
  <li>${T('Lướt né đúng lúc đòn sắp trúng sẽ <b>né hoàn hảo</b>: thời gian chậm lại, đòn của bạn mạnh hơn 40% trong 2,5 giây và lướt hồi ngay.', 'Dodge right as a hit lands for a <b>perfect dodge</b>: time slows, your hits deal 40% more for 2.5 s and dodge recharges at once.')}</li>
  <li>${T('Thanh <b>nộ</b> (đỏ) đầy dần khi đánh và bị đánh. Đầy thì bấm V / 🔥 để <b>Nộ Hồn</b> 8 giây: sát thương +30%, nhanh hơn, không bị khựng bởi đòn nhẹ.', 'The <b>rage</b> bar (red) fills as you hit and get hit. When full press V / 🔥 for 8 s of <b>Soul Rage</b>: +30% damage, faster, shrugs off light hits.')}</li>
  <li>${T('Giữ đỡ quá lâu sẽ cạn thanh thủ (vàng) và bị phá thủ. Đòn nặng phá thủ nhanh hơn.', 'Blocking too long drains the guard bar (gold) and breaks your guard. Heavy attacks break guards faster.')}</li>
  <li>${T('Đánh thường trúng liên tiếp để tạo combo; đòn hất tung cho phép đánh tiếp trên không.', 'Chain basic attacks into combos; launchers let you keep juggling in the air.')}</li>
  <li>${T('Chiêu tốn khí (xanh) và có thời gian hồi. Khí tăng dần, tăng nhanh khi đánh trúng hoặc bị đánh.', 'Skills cost ki (blue) and have cooldowns. Ki regenerates, faster when you hit or get hit.')}</li>
  <li>${T('Vũ khí nặng chậm nhưng không bị khựng giữa đòn đập; súng mạnh ở xa nhưng phải nạp đạn.', 'Heavy weapons are slow but keep swinging through light hits; guns rule at range but must reload.')}</li>
  <li>${T('Trùm không bị khựng bởi đòn nhẹ khi đang ra chiêu: hãy né rồi phản đòn.', 'Bosses shrug off light hits while attacking: dodge, then punish.')}</li></ul></div>`;
}

// ---------- cài đặt ----------
function options() {
  show(hdr(T('Cài đặt', 'Settings')) + `<h3>${T('Đồ họa', 'Graphics')}</h3><div class="chips"><button class="chip ${S.opt.quality ? 'on' : ''}" data-a="q" data-v="1">${T('Đẹp nhất', 'Best')}</button><button class="chip ${!S.opt.quality ? 'on' : ''}" data-a="q" data-v="0">${T('Nhẹ (máy yếu)', 'Light (low-end)')}</button><button class="chip ${S.opt.fps ? 'on' : ''}" data-a="fps">FPS</button></div>
  <h3>${T('Điều khiển', 'Controls')}</h3><div class="chips"><button class="chip ${!S.opt.aim || S.opt.aim === 'auto' ? 'on' : ''}" data-a="aim" data-v="auto">${T('Tự động (chuột trên máy tính, khoá mục tiêu trên điện thoại)', 'Auto (mouse on PC, target lock on touch)')}</button><button class="chip ${S.opt.aim === 'mouse' ? 'on' : ''}" data-a="aim" data-v="mouse">${T('Theo chuột', 'Follow mouse')}</button><button class="chip ${S.opt.aim === 'lock' ? 'on' : ''}" data-a="aim" data-v="lock">${T('Khoá mục tiêu', 'Target lock')}</button><button class="chip ${S.opt.aim === 'free' ? 'on' : ''}" data-a="aim" data-v="free">${T('Tự chọn hướng', 'Manual facing')}</button></div><p class="note">${T('Theo chuột: nhân vật luôn nhìn về phía con trỏ, đánh và chiêu bay theo hướng đó. Khoá mục tiêu: bấm hoặc chạm vào kẻ địch để chọn (Tab để đổi), đánh và chiêu tự quay về phía nó.', 'Follow mouse: your fighter always faces the cursor. Target lock: click or tap an enemy (Tab cycles); attacks and skills turn toward it.')}</p>
  <h3>${T('Tên của bạn', 'Your name')}</h3><input id="nm" maxlength="14" value="${esc(S.name || '')}" placeholder="${T('Bạn', 'You')}">
  ${howto()}
  <h3>${T('Thống kê', 'Stats')}</h3><p class="note">${T('Trận đã chơi', 'Matches')}: ${S.stats.played} · ${T('Thắng', 'Wins')}: ${S.stats.wins} · ${T('Hạ gục', 'KOs')}: ${S.stats.kills} · ${T('Đỡ hoàn hảo', 'Parries')}: ${S.stats.parries} · ${T('Combo cao nhất', 'Best combo')}: ${S.stats.maxCombo}</p>
  <h3>${T('Dữ liệu', 'Data')}</h3><button class="btn danger" data-a="wipe">${T('Xoá toàn bộ tiến trình', 'Erase all progress')}</button>`, 'opts');
  const nm = root.querySelector('#nm'); nm.addEventListener('change', () => { S.name = nm.value.trim().slice(0, 14); persist(); });
}
handlers.q = (v) => { API.setQuality(+v); options(); };
handlers.aim = (v) => { S.opt.aim = v; persist(); options(); };
handlers.fps = () => { S.opt.fps = !S.opt.fps; persist(); options(); };
let wipeArm = 0;
handlers.wipe = (v, el) => { if (Date.now() - wipeArm > 4000) { wipeArm = Date.now(); el.textContent = T('Bấm lần nữa để xoá vĩnh viễn', 'Tap again to erase permanently'); return; } Hub.set('save', null); location.reload(); };

// ---------- kết quả ----------
function result(r) {
  const s = r.stats || {}; const stars = r.stars != null ? '<div class="stars" aria-label="' + r.stars + '/3">' + [0, 1, 2].map((i) => '<i class="' + (i < r.stars ? 'on' : '') + '" style="--d:' + (0.25 + i * 0.15) + 's">★</i>').join('') + '</div>' : '';
  const stat = (v, l) => '<div><b>' + v + '</b><small>' + l + '</small></div>';
  const rw = [];
  if (r.gold) rw.push('<div class="reward gold">' + coin() + '<b>+' + r.gold.toLocaleString() + '</b></div>');
  if (r.unlock) rw.push('<div class="reward unlock r-' + rar(r.unlock.it)[0] + '"><span class="cv">' + icon(r.unlock.k, r.unlock.it) + '</span><span><small>' + T('Mở khoá', 'Unlocked') + '</small><b>' + esc(L(r.unlock.it)) + '</b></span></div>');
  if (r.rank) rw.push('<div class="reward rk" style="--c:' + TIERS[r.rank.tier].c + '"><span><small>' + esc(L(TIERS[r.rank.tier])) + (r.rank.up ? ' · ' + T('LÊN HẠNG!', 'PROMOTED!') : '') + '</small><b>' + r.rank.pts + ' ' + T('điểm', 'pts') + ' (' + (r.rank.d >= 0 ? '+' : '') + r.rank.d + ')</b></span></div>');
  if (r.star) rw.push('<div class="reward"><span><small>' + T('Thông thạo', 'Mastery') + '</small><b>★ +1</b></span></div>');
  show(`<div class="res ${r.win ? 'win' : 'lose'}"><div class="kicker">${r.win ? T('Kết quả trận đấu', 'Match result') : T('Hãy thử lại', 'Try again')}</div><h1>${esc(r.title)}</h1>${r.score ? '<div class="score">' + r.score + '</div>' : ''}${stars}
  <div class="stats">${stat(Math.round(s.dealt || 0), T('Sát thương gây ra', 'Damage dealt'))}${stat(Math.round(s.taken || 0), T('Sát thương nhận', 'Damage taken'))}${stat(s.combo || 0, T('Combo cao nhất', 'Best combo'))}${stat(s.parries || 0, T('Đỡ hoàn hảo', 'Parries'))}${r.kind === 'surv' || r.kind === 'squad' ? stat(s.kills || 0, T('Hạ gục', 'KOs')) : ''}</div>
  ${rw.length ? '<div class="rewards">' + rw.join('') + '</div>' : ''}${r.best != null ? '<p class="note">' + T('Kỷ lục: ', 'Best: ') + r.best + '</p>' : ''}
  <div class="row">${r.kind === 'camp' && r.win ? '<button class="btn primary" data-a="rnext">' + T('Trận tiếp ▶', 'Next ▶') + '</button>' : ''}<button class="btn ${r.kind === 'camp' && r.win ? '' : 'primary'}" data-a="rretry">${T('Đấu lại', 'Rematch')}</button><button class="btn" data-a="${r.kind === 'camp' ? 'camp' : 'rmenu'}">${r.kind === 'camp' ? T('Bản đồ chiến dịch', 'Campaign map') : 'Menu'}</button></div></div>`, 'result');
}
handlers.rnext = () => API.next();
handlers.rretry = () => API.retry();
handlers.rmenu = () => API.menu();

// ---------- cửa hàng (phiêu lưu) ----------
let shopO = null;
function shop(o) {
  shopO = o; const items = o.items().map((it, i) => { const k = it.it ? (WEAPON[it.it.id] === it.it ? 'w' : 's') : ''; return `<div class="card shopi ${it.done ? 'on' : ''}${it.it ? cardAttr(k, it.it) : ' r-c'}"><span class="cv">${it.icon}</span><span class="ct">${it.it ? '<span class="cm">' + rarTag(it.it) + '</span>' : ''}<b>${esc(it.name)}</b><small>${it.desc}</small></span><button class="btn ${it.can && !it.done ? 'primary' : ''}" data-a="sbuy" data-v="${i}" ${it.done ? 'disabled' : ''}>${String(it.label).replace('💰 ', coin())}</button></div>`; }).join('');
  show(hdr(o.title, 'sclose') + `<p class="note">${o.note || ''}</p><div class="grid wide">${items || '<p class="note">' + T('Đã mua hết.', 'Sold out.') + '</p>'}</div><div class="row"><button class="btn" data-a="sclose">${T('Rời cửa hàng', 'Leave shop')}</button>${o.equip ? '<button class="btn" data-a="sequip">🎽 ' + T('Thay trang bị', 'Change loadout') + '</button>' : ''}</div>`, 'shop');
}
handlers.sbuy = (v) => { const it = shopO.items()[+v]; if (it && it.open) { sfx('ui'); it.open(); return; } if (!it || it.done) return; if (!it.can) { sfx('err'); Hub.toast(it.why || T('Không đủ vàng', 'Not enough gold')); return; } it.buy(); sfx('buy'); persist(); shop(shopO); };
handlers.sclose = () => { const o = shopO; shopO = null; UI.hide(); o && o.close && o.close(); };
handlers.sequip = () => { const o = shopO; loadout({ prog: true, back: () => shop(o) }); };
// gom hàng trong cửa hàng: nhiều bản của cùng một loại → 1 dòng, bấm vào mở danh sách con
function gshop(kind, build, parent) { const list = build(), out = [], seen = new Set();
  for (const x of list) { if (!x.it) { out.push(x); continue; } const k = gkey(kind, x.it); if (seen.has(k)) continue; seen.add(k); const rows = list.filter((y) => y.it && gkey(kind, y.it) === k); if (rows.length === 1) { out.push(x); continue; }
    const nOwn = rows.filter((y) => y.done).length, nm = groupName(kind, groupList(kind, k));
    out.push({ icon: x.icon, name: nm + ' · ' + rows.length + T(' bản', ' versions'), desc: vdots(rows.map((y) => y.it)) + '<br>' + T('Đã có ', 'Owned ') + nOwn + '/' + rows.length, label: T('Xem ▸', 'View ▸'), can: true, open: () => { const P = parent(); shop({ title: P.title + ' · ' + nm, note: P.note, items: () => build().filter((y) => y.it && gkey(kind, y.it) === k), close: () => shop(P) }); } }); }
  return out; }
export { esc, icon, regionName, wStats, sStats, statTxt, inspTxt, gshop };
