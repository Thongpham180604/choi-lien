// Chiến Hồn – màn hình các chế độ: bản đồ chiến dịch (chương, truyện, rương sao), màn chuẩn bị trận (luật, mục tiêu, chọn lối đi),
// thử thách ngày/tuần, Đấu trùm (một trùm / Tháp Trùm), Võ đài xếp hạng (bậc, thưởng, mùa giải), chọn phúc lành (Sinh tồn, Tháp Trùm),
// dòng "mục tiêu tiếp theo" ở trang chủ, phần mục tiêu/truyện trong màn kết quả.
// Nối với ui.js: modesInit({ show, hdr, esc, coin, gl, L, loadChip, handlers, setup, loadout, weaponThumb }) · modeHome() · modeRes(r)
import { CAMPAIGN, WEAPON, SKILL, MAP, TRAIN, DIFF } from './data.js';
import { S, persist, validLoad, campKey, campObjDone, chapStars, nmOpen, CHEST_AT, chestReward, chestGot, chestReady, chestClaim, campNext, campReward, campIndex, campTotal } from './state.js';
import { TIERS, tierOf, rankPts, seasonCheck, seasonName, seasonId, seasonDaysLeft, SEASON_GOLD, SEASON_WINS, claimSeasonWins, claimSeason } from './quests.js';
import * as RU from './rules.js';
import { sfx } from './audio.js';
import { drop as gearDrop, gearTotal, power as gPower, RARS, SETS as GSETS } from './gear.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const L2 = (a) => (Array.isArray(a) ? T(a[0], a[1]) : a);
let C = null, API = null;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

// ---------- ký hiệu nét mảnh riêng (luật trận, rương, phúc lành) ----------
const MG = {
  wound: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z M9 11h6', seal: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3 M12 14.5v2.5',
  narrow: 'M4 4v16 M20 4v16 M8 12h8 M8 12l2.5-2.5 M8 12l2.5 2.5 M16 12l-2.5-2.5 M16 12l-2.5 2.5', hz: 'M13 3L6 13h5l-1 8 7-10h-5z',
  noki: 'M12 3v18 M5 7.5l14 9 M19 7.5l-14 9', regen: 'M4 12a8 8 0 0 1 14-5.3 M20 12a8 8 0 0 1-14 5.3 M18 3v4h-4 M6 21v-4h4',
  duel: 'M5 19L19 5 M15 5h4v4 M19 19L5 5 M5 9V5h4', aura: 'M12 3c2 3 5 4 5 8a5 5 0 0 1-10 0c0-4 3-5 5-8z M12 21v-3',
  mirror: 'M12 3v18 M8 7l-4 5 4 5 M16 7l4 5-4 5', time: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M12 9v4l3 2 M10 3h4',
  pair: 'M8.5 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M15.5 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M4 19c.5-3 2.2-5 4.5-5s4 2 4.5 5 M11 19c.5-3 2.2-5 4.5-5s4 2 4.5 5',
  tag: 'M5 12h10 M11 8l4 4-4 4 M19 5v14', ally: 'M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z M9 12l2 2 4-4',
  summon: 'M12 3v6 M12 15v6 M3 12h6 M15 12h6 M6 6l3 3 M15 15l3 3 M18 6l-3 3 M9 15l-3 3', allyAt: 'M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z',
  chest: 'M4 10h16v10H4z M4 10l2-5h12l2 5 M10 13h4', star: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', sword: 'M18.5 3.5H21v2.5L9.5 17.5 6.5 14.5z M4 20l3-3 M6 13l5 5', shield: 'M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z',
  wind: 'M3 9h11a3 3 0 1 0-3-3 M3 15h15a3 3 0 1 1-3 3 M3 12h8', ki: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M12 8v8 M8 12h8', heal: 'M12 5v14 M5 12h14', flame: 'M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.3 3.8-8.8 2 1.5 2.4 3.6 2.3 5 1-.8 1.8-2.4 1.9-4 2.8 2.3 5 5 5 7.9 0 3.6-2.6 6.1-6.5 6.1z',
  tower: 'M7 21V8l5-5 5 5v13z M10 21v-4h4v4 M10 11h4', crown: 'M4 18h16 M4.5 15.5L3 7l5 4 4-6 4 6 5-4-1.5 8.5z', dice: 'M4.5 4.5h15v15h-15z M9 9h.01 M15 15h.01 M15 9h.01 M9 15h.01 M12 12h.01',
  book: 'M4 5c2.8-1 5.5-1 8 1 2.5-2 5.2-2 8-1v14c-2.8-1-5.5-1-8 1-2.5-2-5.2-2-8-1z M12 6v14', arrow: 'M5 12h14 M13 6l6 6-6 6', check: 'M5 12.5l4.5 4.5L19 7.5', lock: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3'
};
const mg = (k, cls) => '<svg class="mg' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (MG[k] || MG.star) + '"/></svg>';
const stars = (n, max = 3) => '<span class="mstars" aria-label="' + n + '/' + max + '">' + Array.from({ length: max }, (_, i) => '<i class="' + (i < n ? 'on' : '') + '"></i>').join('') + '</span>';
const coin = () => (C ? C.coin() : '');
const goldTxt = (g) => coin() + Math.round(g).toLocaleString();
const L = (o) => (Hub.lang() === 'en' ? o.en || o.vi : o.vi);

// ---------- khởi tạo: đăng ký lối vào trong ui.js ----------
export function modesInit(ctx) {
  C = ctx; css();
  const H = ctx.handlers;
  H.camp = (v) => campMap(v != null && v !== '' ? +v : null, campNm);
  H.chal = () => chalScreen();
  H.bossm = () => bossMenu();
  H.rank = () => rankScreen();
  H.tower = () => towerScreen();
  H.twgo = (v) => twStart(+v || twNext());
  // trang chủ: "Tiếp theo" mở thẳng màn chuẩn bị của trận kế, nút kiếm vào trận luôn (1 chạm)
  H.cnext = (v) => { const [ci, fi] = String(v).split('-').map(Number); brief(ci, fi); };
  H.cgo = (v) => { const [ci, fi] = String(v).split('-').map(Number), key = campKey(ci, fi); api().start('camp', { ch: ci, fi, alt: altSel[key] || 0, assist: assistOn(key) ? 1 : 0 }); };
}
export function modesApi(api) { API = api; }
// gắn sự kiện cho phần tử [data-m] của màn vừa hiện (tách khỏi data-a của ui.js)
function bind(el, map) { if (!el) return; el.addEventListener('click', (e) => { const a = e.target.closest('[data-m]'); if (!a || !el.contains(a)) return; const f = map[a.dataset.m]; if (f) { e.stopPropagation(); sfx('ui'); f(a.dataset.v, a); } }); }
const api = () => API || (window.__dsq && window.__dsq.API);

// ---------- bản đồ chiến dịch ----------
const unlockedTo = () => { const n = campNext(CAMPAIGN); return n || { ch: CAMPAIGN.length - 1, fi: 4, all: true }; };
const isOpen = (ci, fi) => { const u = unlockedTo(); return u.all || ci < u.ch || (ci === u.ch && fi <= u.fi); };
let curCh = null, campNm = 0;
const nmIsOpen = (ci, fi) => nmOpen(ci, CAMPAIGN) && (fi === 0 || !!(S.camp.ns && S.camp.ns[campKey(ci, fi - 1)]));
const gearChip = () => { const P = gPower(gearTotal(validLoad(S.loadP, true))); return `<button class="loadc mgear" data-a="gear" data-v="camp">${mg('shield')}<span><b>${T('Bảo khố', 'Armory')} · ${T('Lực ', 'Power ')}${P.toLocaleString()}</b><small>${T('Trang bị rơi, rèn, bộ đồ', 'Gear drops, forging, sets')}</small></span><em>${mg('arrow')}</em></button>`; };
export function campMap(ci, nm) {
  const u = unlockedTo(); if (ci == null) ci = curCh != null && curCh <= u.ch ? curCh : u.ch; curCh = ci; nm = nm != null ? nm : campNm; if (nm && !nmOpen(ci, CAMPAIGN)) nm = 0; campNm = nm;
  if (nm) return nmMap(ci, u);
  const CH = CAMPAIGN[ci], m = MAP[CH.map], cs = chapStars(ci), total = Object.values(S.camp.stars).reduce((a, b) => a + b, 0);
  const tabs = CAMPAIGN.map((c, i) => { const open = i <= u.ch, st = chapStars(i), rd = open && chestReady(i);
    return `<button class="mtab ${i === ci ? 'on' : ''} ${open ? '' : 'lock'}" ${open ? 'data-m="chap" data-v="' + i + '"' : 'disabled'} style="--a:${MAP[c.map].sky[0]};--b:${MAP[c.map].sky[2]}"><i>${open ? String(i + 1).padStart(2, '0') : mg('lock')}</i><span><b>${esc(L2(c.t))}</b><small>${st}/15 ★</small></span>${rd ? '<em class="mdot" aria-label="' + T('Có rương', 'Chest ready') + '"></em>' : ''}</button>`; }).join('');
  const chests = CHEST_AT.map((n, i) => { const got = chestGot(ci, i), ok = cs >= n, R = chestReward(ci, i);
    const lab = R.train ? T('Bí kíp ', 'Manual: ') + L(TRAIN.find((x) => x[0] === R.train) ? { vi: TRAIN.find((x) => x[0] === R.train)[1], en: TRAIN.find((x) => x[0] === R.train)[2] } : { vi: '', en: '' }) + ' +1 · ' + goldTxt(R.gold) : goldTxt(R.gold);
    return `<button class="mchest ${got ? 'got' : ok ? 'ready' : ''}" ${ok && !got ? 'data-m="chest" data-v="' + i + '"' : 'disabled'}>${mg(got ? 'check' : 'chest')}<span><b>${n} ★</b><small>${lab}</small></span></button>`; }).join('');
  const fights = CH.fights.map((e, fi) => { const key = campKey(ci, fi), st = S.camp.stars[key] || 0, open = isOpen(ci, fi), cur = open && !st, rules = RU.ruleList(e.rule).concat(e.alt ? [{ ic: 'dice', t: T('Chọn lối đi', 'Choose a route') }] : []);
      const rw = campReward(campIndex(CAMPAIGN, ci, fi), campTotal(CAMPAIGN));
      return `<li class="mnode ${e.boss ? 'boss' : ''} ${st ? 'done' : ''} ${cur ? 'cur' : ''} ${open ? '' : 'lock'}"><button ${open ? 'data-m="brief" data-v="' + fi + '"' : 'disabled'}>
        <i class="mn">${e.boss ? mg('crown') : fi + 1}</i><span class="mt"><b>${open ? esc(T(e.name, e.en)) : T('Chưa mở', 'Locked')}</b><small>${open ? esc(L(WEAPON[e.w])) + (rules.length ? ' · ' + rules.map((r) => '<span class="mr" title="' + esc(r.t) + '">' + mg(r.ic) + '</span>').join('') : '') : '&nbsp;'}</small></span>
        <span class="ms">${stars(st)}${rw && !st && open ? '<small class="mrw">' + mg('chest') + esc(L(rw.it)) + '</small>' : ''}</span></button></li>`; }).join('');
  const done = cs > 0 && CH.fights.every((e, fi) => S.camp.stars[campKey(ci, fi)]);
  const Lo = validLoad(S.loadP, true);
  const nxt = unlockedTo(), D = RU.chalSpec('d', dayKey(), u.ch), dRec = S.chal.d && S.chal.d.key === D.key ? S.chal.d : null;
  const el = C.show(C.hdr(T('Chiến dịch', 'Campaign') + ' · ' + T('Hồn Kiếm Thanh Phong', 'The Clear Wind Soul Blade')) + `
  <div class="mtabs" role="tablist">${tabs}</div>
  ${modeTog(ci, 0)}
  <section class="mchap" data-mth="${CH.map}" style="--a:${m.sky[0]};--b:${m.sky[2]};--g:${m.ground}">${C.mthImg ? C.mthImg(CH.map) : ''}
    <div class="mch-hd"><div class="mch-k">${esc(L(CH))}</div><h3 class="mch-t">${esc(L2(CH.t))}</h3><p class="mstory">${esc(L2(CH.story.intro))}</p></div>
    <ol class="mpath">${fights}</ol>
    ${done ? `<p class="mstory out"><b>${T('Kết chương', 'Chapter end')}</b> ${esc(L2(CH.story.outro))}</p>` : ''}
    <div class="mchests"><span class="mlab">${T('Rương sao chương', 'Chapter star chests')} · ${cs}/15</span>${chests}</div>
  </section>
  <div class="loadrow">${C.loadChip(Lo, T('Bộ đồ', 'Loadout')).replace('data-a="loadfor"', 'data-a="loadprog"')}${gearChip()}
    <button class="loadc mchal" data-m="chal">${mg('dice')}<span><b>${T('Thử thách hôm nay', 'Today’s challenge')}</b><small>${dRec && dRec.won ? '✓ ' + T('Đã hoàn thành', 'Completed') : T('Luật mới mỗi ngày · thưởng ', 'New rules every day · reward ') + goldTxt(D.gold)}</small></span><em>${mg('arrow')}</em></button></div>
  <p class="note">${T('Sao 1: thắng. Sao 2 và 3: hoàn thành từng mục tiêu – mục tiêu đạt ở lần nào cũng được giữ lại. Trận thắng lần đầu mở khoá 1 món đồ (dùng cả ở Phiêu lưu) và chắc chắn rơi 1 trang bị; đấu lại vẫn có thể rơi đồ. Tổng: ', 'Star 1: win. Stars 2 and 3: each objective – an objective met in any attempt is kept. Every first win unlocks an item (also usable in Adventure) and always drops gear; replays may drop more. Total: ')}<b>${total}/90 ★</b></p>`, 'camp mcamp');
  if (C.mapThumb) C.mapThumb(CH.map, true);
  bind(el, { chap: (v) => campMap(+v), brief: (v) => brief(ci, +v), mode: (v) => campMap(ci, +v), chest: (v) => { const r = chestClaim(ci, +v); if (r) { sfx('buy'); const it = gearDrop({ t: ci, luck: 0.25 * +v, min: +v === 2 ? 2 : 1, set: GSETS[ci % GSETS.length].id });
    Hub.toast && Hub.toast(T('Rương: ', 'Chest: ') + '+' + r.gold + ' ' + T('vàng', 'gold') + (r.train ? ' · ' + T('Bí kíp +1', 'Manual +1') : '') + ' · ' + T('trang bị ', 'gear: ') + L(RARS[it.r]), 3200); } campMap(ci); }, chal: () => chalScreen() });
  // cuộn khung menu (không dùng scrollIntoView: trong iframe nó cuộn cả trang cổng game) · toạ độ theo khung game (có thể đang xoay 90°)
  const cur = el.querySelector('.mnode.cur'), O = window.ChOrient; if (cur && (O ? O.h : innerHeight) < 600) setTimeout(() => { const sc = cur.closest('.ui'); if (!sc || !cur.isConnected) return; const R = O ? O.rect : (e) => e.getBoundingClientRect(), a = R(cur), b = R(sc); let d = (a.top + a.height / 2) - (b.top + b.height / 2); const ch = cur.closest('.mchap'), hd = sc.querySelector('.hd'); if (ch) { const c = R(ch), hh = hd ? R(hd).height : 60; d = Math.min(d, c.top - b.top - hh - 6); } sc.scrollTop += Math.max(0, d); }, 50); // (w36) không cuộn tên chương vào dưới tiêu đề dính
}

// Thường / Ác Mộng (mở khi phá xong chương)
function modeTog(ci, nm) { if (!nmOpen(ci, CAMPAIGN)) return nmLockNote(ci); return `<div class="mmode" role="tablist"><button class="${nm ? '' : 'on'}" data-m="mode" data-v="0">${mg('sword')}${T('Thường', 'Normal')}</button><button class="nm ${nm ? 'on' : ''}" data-m="mode" data-v="1">${mg('flame')}${T('Ác Mộng', 'Nightmare')} <small>${chapStars(ci, 5, 1)}/15 ★</small></button></div>`; }
const nmLockNote = (ci) => (ci <= unlockedTo().ch ? `<div class="mmode lockd">${mg('lock')}<span>${T('Ác Mộng: thắng đủ 5 trận chương này để mở – đối thủ +3 cấp, luật khắc nghiệt, rơi trang bị Hiếm trở lên.', 'Nightmare: win all 5 fights of this chapter to unlock – foes +3 levels, harsh rules, Rare-or-better gear.')}</span></div>` : '');
function nmMap(ci, u) {
  const CH = CAMPAIGN[ci], m = MAP[CH.map], cs = chapStars(ci, 5, 1), ns = S.camp.ns || {};
  const tabs = CAMPAIGN.map((c, i) => { const open = nmOpen(i, CAMPAIGN), st = chapStars(i, 5, 1);
    return `<button class="mtab ${i === ci ? 'on' : ''} ${open ? '' : 'lock'}" ${open ? 'data-m="chap" data-v="' + i + '"' : 'disabled'} style="--a:#6a1e18;--b:${MAP[c.map].sky[2]}"><i>${open ? String(i + 1).padStart(2, '0') : mg('lock')}</i><span><b>${esc(L2(c.t))}</b><small>${st}/15 ★</small></span></button>`; }).join('');
  const fights = CH.fights.map((e, fi) => { const key = campKey(ci, fi), st = ns[key] || 0, open = nmIsOpen(ci, fi), cur = open && !st, F = RU.campFight(ci, fi, 0), rules = RU.ruleList(RU.nmRule(F.rule, ci, fi));
    return `<li class="mnode ${e.boss ? 'boss' : ''} ${st ? 'done' : ''} ${cur ? 'cur' : ''} ${open ? '' : 'lock'}"><button ${open ? 'data-m="brief" data-v="' + fi + '"' : 'disabled'}>
      <i class="mn">${e.boss ? mg('crown') : fi + 1}</i><span class="mt"><b>${esc(T(e.name, e.en))}</b><small>${T('Cấp ', 'Lv ')}${Math.min(10, e.lv + RU.NM.lv)} · ${rules.map((r) => '<span class="mr" title="' + esc(r.t) + '">' + mg(r.ic) + '</span>').join('')}</small></span>
      <span class="ms">${stars(st)}${!st && open ? '<small class="mrw" style="color:' + RARS[e.boss ? 3 : 2].c + '">' + mg('chest') + esc(L(RARS[e.boss ? 3 : 2])) + '+</small>' : ''}</span></button></li>`; }).join('');
  const el = C.show(C.hdr(T('Chiến dịch', 'Campaign') + ' · ' + T('Ác Mộng', 'Nightmare')) + `
  <div class="mtabs" role="tablist">${tabs}</div>${modeTog(ci, 1)}
  <section class="mchap nmc" style="--a:#8a2a1e;--b:${m.sky[2]};--g:${m.ground}">
    <div class="mch-hd"><div class="mch-k">${esc(L(CH))} · ${T('Ác Mộng', 'Nightmare')}</div><h3 class="mch-t">${esc(L2(CH.t))}</h3><p class="mstory">${T('Cùng những đối thủ ấy, nhưng mạnh hơn hẳn: +3 cấp, máu ×' + RU.NM.hp + ', sát thương ×' + RU.NM.dmg + ' và thêm một luật khắc nghiệt mỗi trận. Thắng lần đầu chắc chắn rơi trang bị Hiếm (trùm: Sử thi) trở lên.', 'The same foes, far stronger: +3 levels, health ×' + RU.NM.hp + ', damage ×' + RU.NM.dmg + ' and a harsh extra rule each fight. First wins guarantee Rare gear (bosses: Epic) or better.')}</p></div>
    <ol class="mpath">${fights}</ol>
  </section>
  <div class="loadrow">${C.loadChip(validLoad(S.loadP, true), T('Bộ đồ', 'Loadout')).replace('data-a="loadfor"', 'data-a="loadprog"')}${gearChip()}</div>`, 'camp mcamp nmcamp');
  bind(el, { chap: (v) => campMap(+v, 1), brief: (v) => brief(ci, +v, 1), mode: (v) => campMap(ci, +v) });
}

// ---------- màn chuẩn bị trận ----------
let altSel = {};
export function brief(ci, fi, nm) {
  if (!C) return; curCh = ci; nm = nm ? 1 : 0; campNm = nm; const CH = CAMPAIGN[ci], e = CH.fights[fi], key = campKey(ci, fi), st = (nm ? (S.camp.ns || {})[key] : S.camp.stars[key]) || 0, alt = nm ? 0 : altSel[key] || 0, F = RU.campFight(ci, fi, alt), m = MAP[F.map];
  const rules = RU.ruleList(nm ? RU.nmRule(F.rule, ci, fi) : F.rule), rw = nm ? null : campReward(campIndex(CAMPAIGN, ci, fi), campTotal(CAMPAIGN));
  const first = !nm && fi === 0 && !st && !chapStars(ci);
  const sk = e.s.map((s) => SKILL[s] ? esc(L(SKILL[s])) : '').filter(Boolean).join(' · ');
  const alts = e.alt && !nm ? `<h3>${T('Chọn lối đi', 'Choose your route')}</h3><div class="malts">${e.alt.map((A, i) => `<button class="malt ${i === alt ? 'on' : ''}" data-m="alt" data-v="${i}" style="--a:${MAP[A.map].sky[0]};--b:${MAP[A.map].sky[2]}"><b>${esc(L(A))}</b><small>${esc(L(MAP[A.map]))}</small><span>${esc(L2(A.d))}</span></button>`).join('')}</div>` : '';
  const objs = [`<li class="${st ? 'ok' : ''}">${mg(st ? 'check' : 'star')}<span>${T('Chiến thắng', 'Win the fight')}</span></li>`].concat(F.obj.map((o, i) => { const d = campObjDone(key, i, nm); return `<li class="${d ? 'ok' : ''}">${mg(d ? 'check' : 'star')}<span>${esc(RU.objText(o))}</span>${d ? '' : '<em>+' + goldTxt(30 + ci * 10) + '</em>'}</li>`; })).join('');
  const gr = (r, k) => `<div class="mrwd gear" style="--c:${RARS[r].c}">${mg('shield')}<span><small>${k}</small><b style="color:${RARS[r].c}">${T('Trang bị ', 'Gear: ')}${esc(L(RARS[r]))}${T(' trở lên', ' or better')}</b></span></div>`;
  const reward = nm ? (!st ? `<div class="mrwd">${mg('chest')}<span><small>${T('Thắng lần đầu', 'First win')}</small><b>${T('Vàng Ác Mộng', 'Nightmare gold')}</b></span><em>+${goldTxt(180 + ci * 70 + (e.boss ? 300 + ci * 90 : 0))}</em></div>` + gr(e.boss ? 3 : 2, T('Chắc chắn rơi', 'Guaranteed')) : gr(1, T('Đấu lại', 'Replay'))) : (!st && rw ? `<div class="mrwd">${mg('chest')}<span><small>${T('Thắng lần đầu', 'First win')}</small><b>${esc(L(rw.it))}</b></span><em>+${goldTxt(80 + ci * 45 + (e.boss ? 150 + ci * 60 : 0))}</em></div>` : `<div class="mrwd got">${mg('check')}<span><small>${T('Đấu lại', 'Replay')}</small><b>${T('Phần thưởng lần đầu đã nhận', 'First-win reward claimed')}</b></span><em>+${goldTxt(20 + ci * 5)}</em></div>`) + (nm ? '' : gr(!st ? (e.boss ? 2 : 1) : 0, !st ? T('Chắc chắn rơi', 'Guaranteed') : T('Có thể rơi', 'May drop')));
  const Lo = validLoad(S.loadP, true), fails = nm ? 0 : failN(key), asOn = !nm && assistOn(key);
  const asx = !nm && fails >= RU.ASSIST.at ? `<button class="masst ${asOn ? 'on' : ''}" data-m="assist" aria-pressed="${asOn}">${mg('heart')}<span><b>${T('Trợ lực', 'Assist')} · ${asOn ? T('ĐANG BẬT', 'ON') : T('TẮT', 'OFF')}</b><small>${T('Đã thua trận này ' + fails + ' lần. Bật để vào trận với +' + Math.round((RU.ASSIST.hp - 1) * 100) + '% máu, +' + Math.round((RU.ASSIST.atk - 1) * 100) + '% sát thương – vẫn nhận sao và phần thưởng.', 'Lost this fight ' + fails + '×. Turn on for +' + Math.round((RU.ASSIST.hp - 1) * 100) + '% health and +' + Math.round((RU.ASSIST.atk - 1) * 100) + '% damage – stars and rewards still count.')}</small></span><i class="tg" aria-hidden="true"></i></button>` : '';
  const el = C.show(C.hdr((nm ? T('Ác Mộng ', 'Nightmare ') : '') + L(CH).replace(' · ', ' · ') + ' · ' + T('Trận ', 'Fight ') + (fi + 1) + '/5', 'camp') + `
  ${first ? `<div class="mprologue"><b>${esc(L2(CH.t))}</b><p>${esc(L2(CH.story.intro))}</p></div>` : ''}
  <section class="mbrief ${e.boss ? 'boss' : ''} ${nm ? 'nmc' : ''}" style="--a:${m.sky[0]};--b:${m.sky[2]};--g:${m.ground}">
    <div class="mb-foe"><img alt="" src="${C.weaponThumb(foeW(e, F.rule))}"><div><div class="mch-k">${e.boss ? T('Trùm chương', 'Chapter boss') + ' · ' : ''}${T('Cấp ', 'Level ')}${nm ? Math.min(10, e.lv + RU.NM.lv) : e.lv} · ${esc(L(m))}</div><h3 class="mch-t">${esc(T(e.name, e.en))}</h3><small>${F.rule && F.rule.mirror ? T('Vũ khí và chiêu của bạn', 'Your weapon and skills') : esc(L(WEAPON[e.w])) + (sk ? ' + ' + sk : '')}</small>${e.say ? `<q>${esc(L2(e.say))}</q>` : ''}</div></div>
    ${rules.length ? `<div class="mrules">${rules.map((r) => `<div class="mrule">${mg(r.ic)}<span><b>${esc(r.t)}</b><small>${esc(r.d)}</small></span></div>`).join('')}</div>` : `<div class="mrules"><div class="mrule plain">${mg('sword')}<span><b>${T('Tay đôi', 'Straight duel')}</b><small>${T('Không luật đặc biệt', 'No special rules')}</small></span></div></div>`}
  </section>
  ${alts}
  <div class="mcols"><div><h3>${T('Mục tiêu', 'Objectives')} · ${stars(st)}</h3><ul class="mobj">${objs}</ul></div><div><h3>${T('Phần thưởng', 'Rewards')}</h3>${reward}</div></div>
  ${asx}<div class="loadrow">${C.loadChip(Lo, T('Bộ đồ', 'Loadout')).replace('data-a="loadfor"', 'data-m="load"')}${gearChip()}</div>
  <div class="row"><button class="btn primary big" data-m="go">${T('VÀO TRẬN', 'FIGHT')}</button></div>`, 'setup mbriefs');
  bind(el, { alt: (v) => { altSel[key] = +v; brief(ci, fi); }, assist: () => { asSel[key] = !asOn; brief(ci, fi); }, go: () => api().start('camp', nm ? { ch: ci, fi, alt: 0, nm: 1 } : { ch: ci, fi, alt: altSel[key] || 0, assist: asOn ? 1 : 0 }), load: () => C.loadout({ prog: true, back: () => brief(ci, fi, nm) }) });
}
// Trợ lực: mở khi thua cùng trận ≥ ASSIST.at lần; mặc định bật khi vừa mở, người chơi tự tắt được (nhớ trong phiên)
const asSel = {};
const failN = (key) => (S.camp.fail && S.camp.fail[key]) || 0;
const assistOn = (key) => failN(key) >= RU.ASSIST.at && asSel[key] !== false;
// gương soi: đối thủ mang vũ khí của người chơi
const foeW = (e, R) => (R && R.mirror ? validLoad(S.loadP, true).w : e.w);
// trong trận: lời thoại của đối thủ thành phụ đề lúc vào trận (rules.hud vẽ)
export function intro(G, CF, CHL) { const st = G.ms; if (!st) return; const e = CF ? CF.e : CHL && CHL.foe; if (e && e.say) st.quote = { who: T(e.name, e.en), s: L2(e.say) }; }

// ---------- thử thách ngày / tuần ----------
const dkey = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
const dayKey = () => dkey(new Date());
const weekKey = () => { const d = new Date(), n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) - ((d.getDay() + 6) % 7); return 'w' + n; };
function chalCard(C2, rec, title, left) {
  const m = MAP[C2.map], e = C2.foe, rules = RU.ruleList(C2.rule), bits = rec ? rec.bits : 0, won = rec && rec.won;
  return `<section class="mchal-c ${won ? 'won' : ''}" style="--a:${m.sky[0]};--b:${m.sky[2]}"><div class="mch-k">${title} · ${left}</div>
    <div class="mb-foe"><img alt="" src="${C.weaponThumb(foeW(e, C2.rule))}"><div><h3 class="mch-t">${esc(T(e.name, e.en))}</h3><small>${T('Cấp ', 'Level ')}${e.lv} · ${C2.rule && C2.rule.mirror ? T('Vũ khí của bạn', 'Your weapon') : esc(L(WEAPON[e.w]))} · ${esc(L(m))}</small></div></div>
    <div class="mrules">${rules.map((r) => `<div class="mrule">${mg(r.ic)}<span><b>${esc(r.t)}</b><small>${esc(r.d)}</small></span></div>`).join('')}</div>
    <ul class="mobj"><li class="${won ? 'ok' : ''}">${mg(won ? 'check' : 'star')}<span>${T('Chiến thắng', 'Win')}</span><em>${won ? '✓' : '+' + goldTxt(C2.gold)}</em></li>${C2.obj.map((o, i) => { const d = bits & (1 << i); return `<li class="${d ? 'ok' : ''}">${mg(d ? 'check' : 'star')}<span>${esc(RU.objText(o))}</span><em>${d ? '✓' : '+' + goldTxt(C2.og)}</em></li>`; }).join('')}</ul>
    <div class="row"><button class="btn ${won ? '' : 'primary'}" data-m="go" data-v="${C2.kind}">${won ? T('Đấu lại', 'Play again') : T('Nhận thử thách', 'Take the challenge')}</button></div></section>`;
}
function chalScreen() {
  const u = unlockedTo(), D = RU.chalSpec('d', dayKey(), u.ch), W = RU.chalSpec('w', weekKey(), u.ch), rd = S.chal.d && S.chal.d.key === D.key ? S.chal.d : null, rw = S.chal.w && S.chal.w.key === W.key ? S.chal.w : null;
  const now = new Date(), hrs = 24 - now.getHours(), days = 7 - ((now.getDay() + 6) % 7);
  const el = C.show(C.hdr(T('Thử thách', 'Challenges')) + `<p class="note">${T('Mỗi ngày một trận với luật đặc biệt, mỗi tuần một trận trùm. Đối thủ mạnh theo chương bạn đang đánh. Dùng bộ đồ Chiến dịch. Thưởng nhận một lần cho mỗi đề, mục tiêu đạt ở lần nào cũng tính.', 'A special-rules fight every day and a boss fight every week, scaled to your campaign chapter. Uses your Campaign loadout. Rewards pay once per challenge; objectives count from any attempt.')}</p>
  <div class="mchals">${chalCard(D, rd, T('Hôm nay', 'Today'), T('còn ', '') + hrs + T(' giờ', 'h left'))}${chalCard(W, rw, T('Tuần này', 'This week'), T('còn ', '') + days + T(' ngày', ' days left'))}</div>`, 'setup mchalsc');
  bind(el, { go: (v) => api().start('solo', { rounds: 1, chal: v === 'w' ? W : D, map: (v === 'w' ? W : D).map }) });
}

// ---------- Đấu trùm: một trùm hoặc Tháp Trùm ----------
function bossMenu() {
  const d = S.opt.diff, best = S.best.tower || 0, BL = api().bossList();
  const el = C.show(C.hdr(T('Đấu trùm', 'Boss Rush')) + `
  <div class="mbossm">
    <button class="mbm" data-m="one">${mg('crown')}<span><b>${T('Một trùm', 'Single boss')}</b><small>${T('Chọn bất kỳ trùm nào trong ', 'Pick any of the ')}${BL.length}${T(' trùm, mọi đồ đều mở', ' bosses, all gear unlocked')}</small></span><em>${mg('arrow')}</em></button>
    <button class="mbm tower" data-m="tower">${mg('tower')}<span><b>${T('Tháp Trùm', 'Boss Tower')}</b><small>${T('Leo 5 tầng trùm liên tiếp. Máu mang qua tầng (+35% hồi), mỗi tầng chọn 1 phúc lành. Thua là dừng.', 'Climb 5 bosses in a row. Health carries over (+35% heal); pick a boon after each floor. One loss ends the run.')}</small><small class="mtw">${T('Kỷ lục: tầng ', 'Best: floor ')}${best}/${RU.TOWER_N} · ${T('Thưởng tới ', 'Up to ')}${goldTxt(RU.towerGold(RU.TOWER_N, d))}</small></span><em>${mg('arrow')}</em></button>
    <button class="mbm tower" data-m="etw">${mg('tower')}<span><b>${T('Tháp Thiên Tầng', 'Endless Tower')}</b><small>${T('Tháp vô tận dùng bộ đồ Chiến dịch: mỗi tầng khó hơn, trùm mỗi 10 tầng, tiến độ giữ mãi.', 'A never-ending climb with your Campaign loadout: each floor is harder, a boss every 10 floors, progress kept forever.')}</small><small class="mtw">${T('Kỷ lục: tầng ', 'Best: floor ')}${(S.tw && S.tw.fl) || 0}</small></span><em>${mg('arrow')}</em></button>
  </div>
  <h3>${T('Độ khó', 'Difficulty')}</h3><div class="chips">${DIFF.map((x, i) => `<button class="chip ${d === i ? 'on' : ''}" data-m="diff" data-v="${i}">${Hub.lang() === 'en' ? x[1] : x[0]}</button>`).join('')}</div>
  <h3>${T('Thưởng Tháp Trùm', 'Tower rewards')}</h3><div class="tiers">${[1, 2, 3, 4, 5].map((n) => `<div class="tier ${best >= n ? 'done' : ''}" style="--c:${n === 5 ? '#cdb27a' : '#a59d90'}"><b>${T('Tầng ', 'Floor ')}${n}</b><small>${goldTxt(RU.towerGold(n, d))}</small></div>`).join('')}</div>`, 'setup mbossms');
  bind(el, { etw: () => towerScreen(), one: () => C.setup('boss'), tower: () => { const list = RU.towerList(BL); api().start('boss', { diff: S.opt.diff, tower: { list, floor: 0, hp: null, boons: [] } }); }, diff: (v) => { S.opt.diff = +v; persist(); bossMenu(); } });
}
// giữa các tầng: chọn phúc lành rồi lên tầng tiếp
export function towerStep(tw, go) {
  const opts = RU.boonOffer(Math.random, tw.boons);
  overlay(`<div class="mo-k">${T('Tầng ', 'Floor ')}${tw.floor}/${tw.list.length} ${T('đã vượt', 'cleared')}</div><h2>${T('Chọn một phúc lành', 'Choose a boon')}</h2><p>${T('Máu hiện tại ', 'Health now ')}${Math.round(tw.hp * 100)}% · ${T('Tầng tiếp: ', 'Next: ')}${esc(nameOfBoss(tw.list[tw.floor]))}</p>`, opts, (id) => { go({ ...tw, boons: tw.boons.concat(id) }); });
}
const nameOfBoss = (id) => { const B = api().bossList().find((x) => x.id === id); return B ? T(B.vi, B.en) : ''; };
// Sinh tồn: mốc 5 đợt
export function boon(G) { const P = G.ms && G.ms.pick; if (!P) return;
  overlay(`<div class="mo-k">${T('Mốc đợt ', 'Wave milestone ')}${G.wave}</div><h2>${T('Chọn một phúc lành', 'Choose a boon')}</h2><p>${T('Có hiệu lực tới hết lượt chơi', 'Lasts for the rest of the run')}</p>`, P.opts, (id) => P.done(id)); }
let ovEl = null;
function overlay(head, opts, cb) {
  closeOv(); const el = ovEl = document.createElement('div'); el.className = 'mo-ov'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="mo-box">${head}<div class="mo-cards">${opts.map((b, i) => `<button class="mo-card" data-i="${i}" style="--d:${0.05 + i * 0.07}s">${mg(b.ic)}<b>${esc(L2(b.t))}</b><small>${esc(L2(b.d))}</small></button>`).join('')}</div></div>`;
  el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.addEventListener('keydown', (e) => e.stopPropagation());
  el.addEventListener('click', (e) => { const b = e.target.closest('.mo-card'); if (!b) return; e.stopPropagation(); sfx('buy'); const id = opts[+b.dataset.i].id; closeOv(); cb(id); });
  (document.getElementById('app') || document.body).appendChild(el); const f = el.querySelector('.mo-card'); if (f) f.focus({ preventScroll: true });
}
function closeOv() { if (ovEl) { ovEl.remove(); ovEl = null; } }
export const ovOpen = () => !!ovEl;

// ---------- Võ đài xếp hạng: bậc, điểm, thưởng rõ ràng ----------
function rankScreen() {
  seasonCheck(); const t = tierOf(), R = S.rank || { pts: 0, best: 0, w: 0, l: 0, sw: 0, sClaim: [], streak: 0 }, pts = rankPts(), cur = TIERS[t], nx = TIERS[t + 1];
  const pct = nx ? Math.round((pts - cur.at) / (nx.at - cur.at) * 100) : 100, winG = 45 + t * 25, lose = 12 + t * 2, streakB = Math.min(15, (R.streak || 0) * 5);
  const ladder = TIERS.map((x, i) => `<div class="mtier ${i === t ? 'on' : ''} ${i < t ? 'done' : ''}" style="--c:${x.c}"><b>${esc(L(x))}</b><small>${x.at}</small><em>${goldTxt(SEASON_GOLD[i])}</em></div>`).join('');
  const sw = SEASON_WINS.map((m, i) => { const got = (R.sClaim || []).includes(i), ok = (R.sw || 0) >= m.n; return `<button class="mswin ${got ? 'got' : ok ? 'ready' : ''}" ${ok && !got ? 'data-m="sw" data-v="' + i + '"' : 'disabled'}><b>${m.n} ${T('thắng', 'wins')}</b><small>${got ? '✓' : goldTxt(m.g)}</small></button>`; }).join('');
  const el = C.show(C.hdr(T('Võ đài xếp hạng', 'Ranked arena') + ' · ' + seasonName(seasonId(), Hub.lang())) + `
  <section class="mrank" style="--c:${cur.c}">
    <div class="mr-cur"><small>${T('Bậc hiện tại', 'Current tier')}</small><b>${esc(L(cur))}</b><span>${pts} ${T('điểm', 'pts')}</span></div>
    <div class="mr-bar"><i style="width:${pct}%"></i></div>
    <p class="mr-nx">${nx ? T('Còn ', '') + (nx.at - pts) + T(' điểm tới ', ' pts to ') + '<b style="color:' + nx.c + '">' + esc(L(nx)) + '</b> · ' + T('thưởng lên hạng ', 'promotion bonus ') + goldTxt(200 + (t + 1) * 100) : T('Bậc cao nhất – giữ vững tới hết mùa', 'Top tier – hold it to the end of the season')}</p>
    <div class="mr-stats"><div><b>+${25 + streakB}</b><small>${T('điểm khi thắng', 'pts per win')}${streakB ? ' (' + T('chuỗi', 'streak') + ' +' + streakB + ')' : ''}</small></div><div><b>−${lose}</b><small>${T('điểm khi thua · không rớt bậc', 'pts per loss · tier protected')}</small></div><div><b>${goldTxt(winG)}</b><small>${T('vàng mỗi trận thắng', 'gold per win')}</small></div><div><b>${T('Cấp ', 'Lv ')}${cur.lv}</b><small>${T('đối thủ ở bậc này', 'rivals at this tier')}</small></div></div>
  </section>
  ${R.pend ? `<div class="quest streak"><div class="qt"><b>${T('Thưởng mùa trước', 'Last season’s reward')}</b><small>${goldTxt(R.pend.gold)}</small></div><button class="btn primary" data-m="spend">${T('Nhận', 'Claim')}</button></div>` : ''}
  <h3>${T('Thưởng cuối mùa theo bậc cao nhất', 'Season-end reward by peak tier')} · ${T('còn ', '')}${seasonDaysLeft()}${T(' ngày', ' days left')}</h3><div class="mtiers">${ladder}</div>
  <p class="note">${T('Từ bậc Vàng trở lên còn nhận danh hiệu mùa. Sang mùa mới điểm hạ 2 bậc.', 'Gold tier and above also earn a season title. A new season drops you 2 tiers.')}</p>
  <h3>${T('Mốc thắng trong mùa', 'Season win milestones')} · ${R.sw || 0} ${T('thắng', 'wins')}</h3><div class="mswins">${sw}</div>
  <p class="note">${T('Đấu 1–1, thắng 2 hiệp. Dùng bộ đồ Chiến dịch (đồ đã sở hữu). Bỏ trận giữa chừng tính thua. ', 'First to 2 rounds. Uses your Campaign loadout (owned gear). Leaving mid-match counts as a loss. ')}${T('Thắng/thua', 'W/L')}: ${R.w || 0}/${R.l || 0} · ${T('Cao nhất', 'Best')}: ${R.best || 0}</p>
  <div class="row"><button class="btn primary big" data-a="rankgo">${T('TÌM ĐỐI THỦ', 'FIND OPPONENT')}</button><button class="btn" data-a="rankload">${C.gl('load')}${T('Trang bị', 'Loadout')}</button><button class="btn" data-a="prog" data-v="season">${T('Lịch sử mùa', 'Season history')}</button></div>`, 'setup mranks');
  bind(el, { sw: (v) => { if (claimSeasonWins(+v)) sfx('buy'); rankScreen(); }, spend: () => { if (claimSeason()) sfx('buy'); rankScreen(); } });
}

// ---------- trang chủ: mục tiêu tiếp theo (luôn có việc để làm) ----------
export function modeHome() {
  if (!C) return ''; const n = campNext(CAMPAIGN), u = unlockedTo(), D = RU.chalSpec('d', dayKey(), u.ch), dRec = S.chal.d && S.chal.d.key === D.key ? S.chal.d : null; let main, go = '';
  const chest = CAMPAIGN.findIndex((c, i) => i <= u.ch && chestReady(i));
  if (n) { const CH = CAMPAIGN[n.ch], e = CH.fights[n.fi], v = n.ch + '-' + n.fi;
    const pips = CH.fights.map((x, fi) => `<i class="${S.camp.stars[campKey(n.ch, fi)] ? 'on' : fi === n.fi ? 'cur' : ''}${x.boss ? ' b' : ''}"></i>`).join('');
    main = `<button class="mn-main" data-a="cnext" data-v="${v}"><small>${T('Tiếp theo · Chiến dịch ', 'Next · Campaign ')}${n.ch + 1}-${n.fi + 1}</small><span class="mn-row"><b>${esc(T(e.name, e.en))}${e.boss ? ' · ' + T('Trùm', 'Boss') : ''}</b><span class="mn-pips" aria-hidden="true">${pips}</span></span>${mg('arrow')}</button>`;
    go = `<button class="mn-go" data-a="cgo" data-v="${v}" aria-label="${T('Vào trận ngay', 'Fight now')}">${mg('sword')}<span>${T('Vào trận', 'Fight')}</span></button>`; }
  else { const miss = CAMPAIGN.findIndex((c, i) => chapStars(i) < 15), tn = twNext();
    main = `<button class="mn-main" data-a="tower"><small>${T('Tháp Thiên Tầng · kỷ lục ', 'Endless Tower · best ')}${S.tw ? S.tw.fl : 0}</small><b>${T('Leo tầng ', 'Climb floor ')}${tn}${RU.twKind(tn) === 'boss' ? ' · ' + T('Trùm', 'Boss') : RU.twKind(tn) === 'elite' ? ' · ' + T('Tinh anh', 'Elite') : ''}</b>${mg('arrow')}</button>`;
    go = `<button class="mn-go" data-a="twgo" data-v="${tn}" aria-label="${T('Leo tầng ngay', 'Climb now')}">${mg('tower')}<span>${T('Leo', 'Climb')}</span></button>`;
    if (miss >= 0) go += `<button class="mn-chal" data-a="camp" data-v="${miss}">${mg('star')}<span><small>${T('Sao còn thiếu', 'Missing stars')}</small><b>${esc(L2(CAMPAIGN[miss].t))}</b></span></button>`; }
  const cb = chest >= 0 ? `<button class="mn-chest" data-a="camp" data-v="${chest}" title="${T('Rương sao đang chờ', 'A star chest is waiting')}" aria-label="${T('Rương sao đang chờ', 'A star chest is waiting')}">${mg('chest')}<em class="mdot"></em></button>` : '';
  return `<div class="mnext">${main}${go}${cb}<button class="mn-chal ${dRec && dRec.won ? 'done' : ''}" data-a="chal">${mg(dRec && dRec.won ? 'check' : 'dice')}<span><small>${T('Thử thách ngày', 'Daily challenge')}</small><b>${dRec && dRec.won ? T('Đã xong', 'Done') : goldTxt(D.gold)}</b></span></button></div>`;
}
export const campSub = () => { const total = Object.values(S.camp.stars).reduce((a, b) => a + b, 0), n = campNext(CAMPAIGN); return (n ? T('Chương ', 'Chapter ') + (n.ch + 1) + ' · ' : '') + total + ' / 90 ★'; };

// ---------- kết quả: mục tiêu, truyện, ghi chú ----------
export function modeRes(r) {
  let h = '';
  if (r.obj && r.obj.length) h += `<ul class="mobj res">${[{ txt: T('Chiến thắng', 'Win'), ok: r.win }].concat(r.obj).map((o) => `<li class="${o.ok ? 'ok' : ''}">${mg(o.ok ? 'check' : 'star')}<span>${esc(o.txt)}</span>${o.isNew ? '<em class="new">' + T('MỚI', 'NEW') + '</em>' : ''}</li>`).join('')}</ul>`;
  if (r.story) h += `<div class="mres-story"><small>${T('Kết chương', 'Chapter end')} · ${esc(r.story.t)}</small><p>${esc(r.story.s)}</p>${r.story.next ? '<small>' + T('Đã mở: ', 'Unlocked: ') + esc(r.story.next) + '</small>' : ''}</div>`;
  if (r.lines && r.lines.length) h += `<div class="mres-lines">${r.lines.map((x) => '<span>' + esc(x) + '</span>').join('')}</div>`;
  // chiến dịch: đếm số lần thua liền (mở Trợ lực) · thắng thì xoá
  if (r.camp && !r.camp.nm && !r._fc) { r._fc = 1; const key = campKey(r.camp.ch, r.camp.fi); S.camp.fail = S.camp.fail || {}; if (r.win) delete S.camp.fail[key]; else S.camp.fail[key] = (S.camp.fail[key] || 0) + 1; persist(); }
  if (r.camp && !r.camp.nm && !r.win) { const f = failN(campKey(r.camp.ch, r.camp.fi)), P = gPower(gearTotal(validLoad(S.loadP, true)));
    h += `<div class="mres-help"><b>${T('Gợi ý vượt trận', 'How to get past this')}</b><span>${f >= RU.ASSIST.at ? T('Trợ lực đã mở: bấm Đấu lại là vào trận với +25% máu, +15% sát thương.', 'Assist unlocked: Rematch now starts with +25% health and +15% damage.') : T('Thua thêm ' + (RU.ASSIST.at - f) + ' lần nữa sẽ mở Trợ lực (+25% máu, +15% sát thương).', 'Lose ' + (RU.ASSIST.at - f) + ' more time to unlock Assist (+25% health, +15% damage).')}</span><span>${T('Lực trang bị hiện tại ', 'Gear power ')}${P.toLocaleString()} – ${T('rèn, thăng bậc trang bị ở Bảo khố hoặc đổi vũ khí hợp với đối thủ.', 'forge or upgrade gear in the Armory, or pick a weapon that suits this foe.')}</span></div>`; }
  if (r.tw) h += `<div class="mres-lines"><span>${T('Tháp Thiên Tầng · kỷ lục tầng ', 'Endless Tower · best floor ')}${S.tw.fl}</span>${r.tw.next ? '<span>' + T('Tầng tiếp: ', 'Next floor: ') + r.tw.next + ' · ' + esc(twLabel(r.tw.next)) + '</span>' : ''}</div>`;
  return h;
}
// Thử lại trận chiến dịch từ màn kết quả: mang theo Trợ lực nếu đã mở
export const campAssist = (ch, fi) => assistOn(campKey(ch, fi)) ? 1 : 0;

// ---------- Tháp Thiên Tầng (vô tận): màn tháp, vào tầng, kết quả ----------
const twNext = () => ((S.tw && S.tw.fl) || 0) + 1;
const twLabel = (n) => { const k = RU.twKind(n); return k === 'boss' ? T('Trùm', 'Boss') : k === 'elite' ? T('Tinh anh', 'Elite') : T('Thường', 'Normal'); };
function twStart(n) { const F = RU.twFloor(n); api().start('solo', { rounds: 1, chal: F, map: F.map }); }
function towerScreen() {
  const n = twNext(), F = RU.twFloor(n), e = F.foe, m = MAP[F.map], rules = RU.ruleList(F.rule), best = (S.tw && S.tw.fl) || 0, Lo = validLoad(S.loadP, true);
  const lootTxt = (x) => x ? T('Trang bị ', 'Gear: ') + L(RARS[x.min]) + T(' trở lên', ' or better') : '';
  // thang tầng: 7 tầng phía trên (cao ở trên), đánh dấu tinh anh / trùm và phần thưởng
  const lad = []; for (let k = n + 6; k >= Math.max(1, n - 1); k--) { const kd = RU.twKind(k), lt = RU.twLoot(k);
    lad.push(`<li class="mtw-f ${kd} ${k < n ? 'done' : k === n ? 'cur' : ''}"><i>${k}</i><span><b>${k < n ? mg('check') : kd === 'boss' ? mg('crown') : kd === 'elite' ? mg('pair') : ''}${k === n ? T('Tầng hiện tại', 'Current floor') : twLabel(k)}</b><small>${goldTxt(RU.twGold(k))}${lt ? ' · <span style="color:' + RARS[lt.min].c + '">' + esc(lootTxt(lt)) + '</span>' : ''}</small></span></li>`); }
  const nb = Math.ceil(n / RU.TW_BOSS) * RU.TW_BOSS;
  const el = C.show(C.hdr(T('Tháp Thiên Tầng', 'Endless Tower') + ' · ' + T('Kỷ lục tầng ', 'Best floor ') + best) + `
  <p class="note">${T('Tháp không có đỉnh: mỗi tầng một đối thủ cố định, khó dần đều. Tầng 5, 15, 25… là tinh anh (thêm đồng bọn), tầng 10, 20, 30… là trùm – thắng chắc chắn rơi trang bị. Tiến độ giữ mãi, thua chỉ cần đấu lại tầng đó. Dùng bộ đồ Chiến dịch.', 'A tower with no top: every floor is a fixed foe that gets steadily harder. Floors 5, 15, 25… are elites (with a partner), 10, 20, 30… are bosses – wins there always drop gear. Progress is kept forever; a loss just means retrying that floor. Uses your Campaign loadout.')}</p>
  <div class="mtw">
    <section class="mchal-c mtw-cur ${F.fk}" style="--a:${m.sky[0]};--b:${m.sky[2]}"><div class="mch-k">${T('Tầng ', 'Floor ')}${n} · ${esc(twLabel(n))} · ${esc(L(m))}</div>
      <div class="mb-foe"><img alt="" src="${C.weaponThumb(F.rule.mirror ? Lo.w : e.w)}"><div><h3 class="mch-t">${esc(T(e.name, e.en))}</h3><small>${T('Cấp ', 'Level ')}${e.lv} · ${F.rule.mirror ? T('Vũ khí của bạn', 'Your weapon') : esc(L(WEAPON[e.w]))}</small>${e.say ? `<q>${esc(L2(e.say))}</q>` : ''}</div></div>
      <div class="mrules">${rules.length ? rules.map((r) => `<div class="mrule">${mg(r.ic)}<span><b>${esc(r.t)}</b><small>${esc(r.d)}</small></span></div>`).join('') : `<div class="mrule plain">${mg('sword')}<span><b>${T('Tay đôi', 'Straight duel')}</b><small>${T('Không luật đặc biệt', 'No special rules')}</small></span></div>`}</div>
      <div class="mrwd">${mg('chest')}<span><small>${T('Vượt tầng lần đầu', 'First clear')}</small><b>${F.loot ? esc(lootTxt(F.loot)) : T('Vàng', 'Gold')}</b></span><em>+${goldTxt(F.gold)}</em></div>
</section>
    <aside class="mtw-side"><h3>${T('Các tầng phía trên', 'Floors ahead')} · ${T('trùm kế: tầng ', 'next boss: ')}${nb}</h3><ol class="mtw-lad">${lad.join('')}</ol></aside>
  </div>
  <div class="loadrow">${C.loadChip(Lo, T('Bộ đồ', 'Loadout')).replace('data-a="loadfor"', 'data-m="load"')}${gearChip()}</div>
  <div class="row"><button class="btn primary big" data-m="go">${T('LEO TẦNG ', 'CLIMB FLOOR ')}${n}</button></div>`, 'setup mtws');
  bind(el, { go: () => twStart(n), load: () => C.loadout({ prog: true, back: () => towerScreen() }) });
}
// main.js gọi khi hết trận tầng tháp (thay phần thưởng thử thách)
export function twResult(G, win, res) {
  const F = G.cfg.chal, n = F.n; S.tw = S.tw || { fl: 0 }; res.tw = { n }; res.title = win ? T('VƯỢT TẦNG ', 'FLOOR ') + n + T('!', ' CLEARED!') : T('DỪNG Ở TẦNG ', 'FELL ON FLOOR ') + n;
  if (win) { if (n > S.tw.fl) { S.tw.fl = n; res.gold += F.gold; if (F.loot) res.loot = [gearDrop(F.loot)]; res.lines.push(T('Kỷ lục mới: tầng ', 'New best: floor ') + n); } else res.gold += Math.round(F.gold * 0.1);
    res.tw.next = n + 1; if (F.fk === 'boss') { S.stats.bosses = (S.stats.bosses || 0) + 1; } }
  persist();
}


// ---------- kiểu dáng (đi kèm mô-đun, theo bảng màu của style.css) ----------
function css() {
  if (document.getElementById('mode-css')) return; const s = document.createElement('style'); s.id = 'mode-css';
  s.textContent = `
.mg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.mstars{display:inline-flex;gap:3px;vertical-align:middle}.mstars i{width:11px;height:11px;background:rgba(236,230,218,.16);clip-path:polygon(50% 0,62% 36%,100% 38%,70% 60%,80% 100%,50% 76%,20% 100%,30% 60%,0 38%,38% 36%)}.mstars i.on{background:linear-gradient(180deg,#f0e2bc,#c8b893)}
.mtabs{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;margin:6px 0 12px}
.mtab{position:relative;display:flex;align-items:center;gap:8px;min-height:52px;padding:6px 10px;border:1px solid var(--line);background:linear-gradient(160deg,color-mix(in srgb,var(--a) 16%,rgba(16,14,12,.9)),rgba(16,14,12,.85));text-align:left;border-radius:2px;transition:border-color .15s,background .15s}
.mtab i{font-style:normal;font:700 .78rem/1 var(--serif);letter-spacing:.06em;color:var(--gold);display:grid;place-items:center;min-width:20px}.mtab span{display:grid;min-width:0}.mtab b{font-size:.74rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mtab small{font-size:.66rem;color:var(--mut);letter-spacing:.06em}
.mtab.on{border-color:var(--gold);background:linear-gradient(160deg,color-mix(in srgb,var(--a) 30%,rgba(28,24,20,.95)),rgba(20,17,14,.95));box-shadow:inset 0 -2px 0 var(--gold)}.mtab.lock{opacity:.4}.mtab:not(.lock):hover{border-color:var(--line2)}
.mdot{position:absolute;top:6px;right:6px;width:7px;height:7px;border-radius:50%;background:var(--acc-h);box-shadow:0 0 0 2px rgba(191,79,55,.25)}
.mchap,.mbrief,.mchal-c{position:relative;padding:18px 18px 14px;border:1px solid var(--line);border-radius:2px;background:radial-gradient(120% 90% at 100% 0%,color-mix(in srgb,var(--a) 22%,transparent),transparent 60%),linear-gradient(160deg,color-mix(in srgb,var(--b) 12%,rgba(18,16,14,.94)),rgba(12,11,10,.94));overflow:hidden}
.mch-k{font-size:.66rem;letter-spacing:.22em;text-transform:uppercase;color:var(--gold);font-weight:800}
.mch-t{margin:4px 0 6px;font:600 1.5rem/1.15 var(--serif);letter-spacing:.03em;color:var(--ink);text-transform:none;display:block}.mch-t::after{display:none}
.mstory{margin:0;max-width:72ch;color:var(--mut);font:italic .9rem/1.6 var(--serif)}.mstory.out{margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}.mstory.out b{font-style:normal;font-family:system-ui,sans-serif;font-size:.66rem;letter-spacing:.2em;text-transform:uppercase;color:var(--gold);margin-right:6px}
.mpath{list-style:none;margin:16px 0 4px;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;counter-reset:n}
.mnode button{position:relative;width:100%;height:100%;display:grid;grid-template-rows:auto 1fr auto;gap:6px;padding:12px 10px 10px;border:1px solid var(--line);background:rgba(10,9,8,.55);text-align:left;border-radius:2px;transition:transform .15s var(--ease),border-color .15s,background .15s;min-height:118px}
.mnode button:not([disabled]):hover{border-color:var(--line2);transform:translateY(-2px)}
.mnode .mn{font-style:normal;width:26px;height:26px;display:grid;place-items:center;border:1px solid var(--line2);border-radius:50%;font:600 .8rem/1 var(--serif);color:var(--mut)}
.mnode .mt{display:grid;gap:3px;min-width:0}.mnode .mt b{font-size:.84rem;line-height:1.25}.mnode .mt small{color:var(--mut);font-size:.7rem;line-height:1.4;display:flex;flex-wrap:wrap;align-items:center;gap:3px}
.mnode .mr{display:inline-grid;place-items:center;width:18px;height:18px;color:var(--gold)}.mnode .mr .mg{width:14px;height:14px}
.mnode .ms{display:grid;gap:4px}.mrw{display:flex;align-items:center;gap:4px;color:var(--gold2);font-size:.66rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mrw .mg{width:13px;height:13px}
.mnode.done .mn{border-color:var(--gold-d);color:var(--gold);background:rgba(200,184,147,.08)}
.mnode.cur button{border-color:var(--gold);background:linear-gradient(180deg,rgba(200,184,147,.12),rgba(10,9,8,.6));box-shadow:0 0 0 1px rgba(200,184,147,.25),0 10px 28px rgba(0,0,0,.35)}.mnode.cur .mn{background:var(--gold);color:#1a1208;border-color:var(--gold)}
.mnode.boss button{border-color:rgba(168,65,44,.55);background:linear-gradient(180deg,rgba(110,30,22,.35),rgba(14,10,9,.7))}.mnode.boss .mn{border-color:rgba(191,79,55,.7);color:#e0a088}.mnode.boss .mn .mg{width:14px;height:14px}
.mnode.lock button{opacity:.42}
.mchests{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}.mlab{flex:1 0 100%;font-size:.66rem;letter-spacing:.2em;text-transform:uppercase;color:var(--mut);font-weight:800}
.mchest{display:flex;align-items:center;gap:8px;min-height:44px;padding:6px 12px;border:1px solid var(--line);background:rgba(255,250,240,.03);border-radius:2px;color:var(--mut);text-align:left}.mchest span{display:grid}.mchest b{font-size:.76rem;color:var(--ink)}.mchest small{font-size:.7rem;display:flex;align-items:center;gap:2px}
.mchest.ready{border-color:var(--gold);color:var(--gold2);background:rgba(200,184,147,.12);animation:mpulse 1.8s ease-in-out infinite}.mchest.got{opacity:.5}.mchest.got .mg{color:var(--gold)}
@keyframes mpulse{50%{box-shadow:0 0 0 4px rgba(200,184,147,.12)}}
.mchal .mg,.loadc.mchal .mg{width:26px;height:26px;color:var(--gold);margin:0 8px}
.mprologue{margin:4px 0 12px;padding:14px 18px;border-left:2px solid var(--gold);background:linear-gradient(90deg,rgba(200,184,147,.08),transparent)}.mprologue b{font:600 1.05rem var(--serif);color:var(--ink)}.mprologue p{margin:6px 0 0;color:var(--mut);font:italic .9rem/1.6 var(--serif)}
.mbrief.boss{border-color:rgba(168,65,44,.5)}
.mb-foe{display:flex;align-items:center;gap:16px}.mb-foe img{width:120px;height:60px;object-fit:contain;flex:none;filter:drop-shadow(0 6px 10px rgba(0,0,0,.5))}.mb-foe small{color:var(--mut);font-size:.78rem}
.mb-foe q{display:block;margin-top:8px;color:var(--ink);font:italic .92rem/1.5 var(--serif);quotes:'“' '”'}
.mrules{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px;margin-top:14px}
.mrule{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid rgba(200,184,147,.22);background:rgba(10,9,8,.5);border-radius:2px}.mrule .mg{color:var(--gold);margin-top:1px}.mrule span{display:grid;gap:2px}.mrule b{font-size:.78rem;letter-spacing:.08em;text-transform:uppercase}.mrule small{color:var(--mut);font-size:.78rem;line-height:1.4}.mrule.plain{border-style:dashed}
.malts{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px}
.malt{display:grid;gap:3px;padding:12px 14px;text-align:left;border:1px solid var(--line);border-radius:2px;background:linear-gradient(160deg,color-mix(in srgb,var(--a) 18%,rgba(16,14,12,.9)),rgba(12,11,10,.9));transition:border-color .15s}
.malt b{font-size:.9rem}.malt small{font-size:.66rem;letter-spacing:.16em;text-transform:uppercase;color:var(--gold)}.malt span{color:var(--mut);font-size:.8rem;line-height:1.45}.malt.on{border-color:var(--gold);box-shadow:inset 3px 0 0 var(--gold)}
.mcols{display:grid;grid-template-columns:1.3fr 1fr;gap:16px}
.mobj{list-style:none;margin:0;padding:0;display:grid;gap:6px}.mobj li{display:flex;align-items:center;gap:10px;min-height:40px;padding:6px 12px;border:1px solid var(--line);background:rgba(255,250,240,.025);border-radius:2px;font-size:.86rem}.mobj li span{flex:1}.mobj li em{font-style:normal;font-size:.76rem;color:var(--gold2);display:flex;align-items:center;gap:3px}
.mobj li .mg{color:var(--dim)}.mobj li.ok .mg{color:#b9cf9a}.mobj li.ok{border-color:rgba(185,207,154,.28)}.mobj em.new{background:var(--acc);color:#fff;padding:2px 6px;font-size:.62rem;letter-spacing:.14em;font-weight:800}
.mobj.res{max-width:440px;margin:10px auto 4px;text-align:left}
.mbriefs>.row:last-child,.mtws>.row:last-child,.xexp>.row:last-child,.mchalsc .mchal-c>.row,.mbossms .row:last-child{position:sticky;bottom:0;z-index:4;margin:12px -4px 0;padding:10px 4px max(10px,var(--sa-b));background:linear-gradient(180deg,rgba(12,11,10,0),rgba(12,11,10,.94) 40%)}
.mrwd{display:flex;align-items:center;gap:12px;padding:10px 14px;border:1px solid rgba(200,184,147,.35);background:rgba(200,184,147,.07);border-radius:2px}.mrwd .mg{width:26px;height:26px;color:var(--gold)}.mrwd span{flex:1;display:grid}.mrwd small{font-size:.64rem;letter-spacing:.18em;text-transform:uppercase;color:var(--gold)}.mrwd b{font-size:.95rem}.mrwd em{font-style:normal;color:var(--gold2);display:flex;align-items:center;gap:3px}.mrwd.got{opacity:.65}
.mchalsc .mchal-c{overflow:clip}.mchals{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:12px}.mchal-c .mch-k{margin-bottom:8px}.mchal-c .mobj{margin-top:12px}.mchal-c .row{margin-top:12px}.mchal-c.won{opacity:.85}
.mbossm{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin-top:6px}
.mbm{display:flex;align-items:center;gap:16px;min-height:110px;padding:16px 18px;text-align:left;border:1px solid var(--line);border-radius:2px;background:linear-gradient(160deg,rgba(255,250,240,.05),rgba(12,11,10,.9));transition:border-color .15s,transform .15s var(--ease)}.mbm:hover{border-color:var(--gold);transform:translateY(-2px)}
.mbm>.mg{width:36px;height:36px;color:var(--gold)}.mbm span{flex:1;display:grid;gap:4px}.mbm b{font:600 1.2rem var(--serif)}.mbm small{color:var(--mut);font-size:.82rem;line-height:1.45}.mbm small.mtw{color:var(--gold2);display:flex;align-items:center;gap:4px}.mbm.tower{background:radial-gradient(100% 80% at 100% 0%,rgba(168,65,44,.22),transparent 60%),linear-gradient(160deg,rgba(255,250,240,.05),rgba(12,11,10,.92))}
.mrank{padding:20px;border:1px solid color-mix(in srgb,var(--c) 45%,transparent);border-radius:2px;background:radial-gradient(90% 120% at 0% 0%,color-mix(in srgb,var(--c) 20%,transparent),transparent 60%),rgba(12,11,10,.9)}
.mr-cur{display:flex;align-items:baseline;gap:14px;flex-wrap:wrap}.mr-cur small{flex:1 0 100%;font-size:.66rem;letter-spacing:.22em;text-transform:uppercase;color:var(--mut);font-weight:800}.mr-cur b{font:600 2rem/1 var(--serif);color:var(--c)}.mr-cur span{font-weight:800;color:var(--ink)}
.mr-bar{height:4px;margin:14px 0 8px;background:rgba(236,230,218,.1)}.mr-bar i{display:block;height:100%;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 60%,#000),var(--c))}
.mr-nx{margin:0;color:var(--mut);font-size:.86rem;display:flex;flex-wrap:wrap;align-items:center;gap:4px}
.mr-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:14px}.mr-stats div{padding:10px;border:1px solid var(--line);background:rgba(255,250,240,.025);display:grid;gap:2px}.mr-stats b{font-size:1.05rem;display:flex;align-items:center;gap:3px}.mr-stats small{color:var(--mut);font-size:.72rem;line-height:1.35}
.mtiers{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}.mtier{padding:10px 6px;text-align:center;border:1px solid var(--line);background:rgba(255,250,240,.025);display:grid;gap:2px;border-radius:2px}.mtier b{color:var(--c);font-size:.8rem}.mtier small{color:var(--dim);font-size:.68rem}.mtier em{font-style:normal;font-size:.74rem;color:var(--gold2);display:flex;justify-content:center;align-items:center;gap:2px}
.mtier.on{border-color:var(--c);background:color-mix(in srgb,var(--c) 14%,rgba(16,14,12,.9))}.mtier.done{opacity:.55}
.mswins{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.mswin{display:grid;gap:2px;padding:10px;border:1px solid var(--line);background:rgba(255,250,240,.025);border-radius:2px}.mswin b{font-size:.8rem}.mswin small{color:var(--mut);display:flex;align-items:center;gap:2px;font-size:.74rem}.mswin.ready{border-color:var(--gold);background:rgba(200,184,147,.12)}.mswin.got{opacity:.5}
.mnext{display:flex;gap:6px;margin:0 0 10px}.mnext>.mn-main{flex:1;min-width:0}.mnext>button{flex:none}
.mn-row{display:flex;align-items:center;gap:10px;min-width:0}.mn-row b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.mn-main small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mn-pips{display:flex;gap:3px;flex:none}.mn-pips i{width:10px;height:4px;background:rgba(236,230,218,.16);border-radius:1px}.mn-pips i.on{background:var(--gold)}.mn-pips i.cur{background:var(--acc-h);box-shadow:0 0 6px rgba(191,79,55,.7)}.mn-pips i.b{width:16px}
.mn-go{display:flex;align-items:center;gap:8px;padding:8px 18px;border:1px solid rgba(220,110,80,.7);background:linear-gradient(180deg,#b9472f,#8a3220);color:#fff3e6;border-radius:2px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;font-size:.8rem;box-shadow:0 6px 18px rgba(150,52,32,.35);transition:filter .15s,transform .15s var(--ease)}.mn-go:hover{filter:brightness(1.12);transform:translateY(-1px)}.mn-go .mg{width:20px;height:20px}
html:not(.phl) .mnext:has(.mn-go) .mn-main{padding-right:14px}html:not(.phl) .mnext:has(.mn-go) .mn-main>.mg{display:none}html:not(.phl) .mnext:has(.mn-chest) .mn-chal small{display:none}html:not(.phl) .mn-go{padding:8px 14px}
.mn-chest{position:relative;display:grid;place-items:center;width:48px;border:1px solid rgba(200,184,147,.45);background:rgba(200,184,147,.1);border-radius:2px;color:var(--gold)}.mn-chest .mg{width:22px;height:22px}.mn-chest .mdot{top:5px;right:5px}
.masst{display:flex;align-items:center;gap:12px;width:100%;margin:10px 0 0;padding:10px 14px;text-align:left;border:1px dashed rgba(142,174,194,.5);background:rgba(142,174,194,.06);border-radius:2px}.masst>.mg{color:#8eaec2;width:24px;height:24px}.masst span{flex:1;display:grid;gap:2px}.masst b{font-size:.8rem;letter-spacing:.1em}.masst small{color:var(--mut);font-size:.78rem;line-height:1.4}
.masst .tg{width:38px;height:22px;border-radius:11px;background:rgba(236,230,218,.15);position:relative;flex:none;transition:background .15s}.masst .tg::after{content:'';position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#d8d0c0;transition:transform .15s var(--ease)}
.masst.on{border-style:solid;border-color:#8eaec2;background:rgba(142,174,194,.14)}.masst.on .tg{background:#5f8aa6}.masst.on .tg::after{transform:translateX(16px)}
.mres-help{max-width:560px;margin:10px auto 2px;padding:10px 14px;display:grid;gap:4px;text-align:left;border-left:2px solid #8eaec2;background:linear-gradient(90deg,rgba(142,174,194,.1),transparent);font-size:.84rem;color:var(--mut);line-height:1.45}.mres-help b{font-size:.66rem;letter-spacing:.18em;text-transform:uppercase;color:#a9c4d4}
.mtw{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(240px,1fr);gap:12px;margin-top:6px}.mtw-cur .row{margin-top:12px}.mtw-cur .mrwd{margin-top:10px}.mtw-cur.boss{border-color:rgba(191,79,55,.55)}.mtw-cur.elite{border-color:rgba(165,150,192,.55)}
.mtw-side h3{margin-top:0}.mtw-lad{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.mtw-f{display:flex;align-items:center;gap:10px;padding:6px 10px;border:1px solid var(--line);background:rgba(255,250,240,.025);border-radius:2px}.mtw-f>i{font:600 .95rem/1 var(--serif);font-style:normal;color:var(--mut);min-width:30px;text-align:center}.mtw-f span{display:grid;gap:1px;min-width:0}.mtw-f b{font-size:.78rem;display:flex;align-items:center;gap:4px}.mtw-f b .mg{width:14px;height:14px}.mtw-f small{font-size:.7rem;color:var(--mut);display:flex;align-items:center;gap:3px;flex-wrap:wrap}
.mtw-f.cur{border-color:var(--gold);background:rgba(200,184,147,.12)}.mtw-f.cur>i{color:var(--gold)}.mtw-f.boss b{color:#e2a08a}.mtw-f.boss{border-color:rgba(191,79,55,.4)}.mtw-f.elite b{color:#c2b4dc}.mtw-f.done{opacity:.5}
@container vp (max-width:760px){.mtw{grid-template-columns:1fr}}@container vp (max-height:500px){.mtws>.note,.mchalsc>.note{display:none}.mchalsc .mrule small{display:none}.mtw-f{padding:4px 10px}}
.mn-main{position:relative;display:grid;gap:1px;padding:9px 40px 9px 14px;text-align:left;border:1px solid rgba(200,184,147,.4);background:linear-gradient(90deg,rgba(200,184,147,.13),rgba(200,184,147,.03));border-radius:2px}.mn-main small{font-size:.62rem;letter-spacing:.2em;text-transform:uppercase;color:var(--gold);font-weight:800}.mn-main b{font-size:.92rem}.mn-main .mg{position:absolute;right:12px;top:50%;margin-top:-9px;color:var(--gold)}
.mn-main:hover{border-color:var(--gold)}
.mn-chal{display:flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid var(--line);background:rgba(255,250,240,.03);border-radius:2px;text-align:left}.mn-chal span{display:grid}.mn-chal small{font-size:.62rem;letter-spacing:.16em;text-transform:uppercase;color:var(--mut);font-weight:800}.mn-chal b{font-size:.84rem;display:flex;align-items:center;gap:3px}.mn-chal .mg{color:var(--gold)}.mn-chal.done{opacity:.6}
.mres-story{max-width:520px;margin:12px auto 4px;padding:12px 16px;border-left:2px solid var(--gold);background:linear-gradient(90deg,rgba(200,184,147,.08),transparent);text-align:left}.mres-story small{font-size:.64rem;letter-spacing:.18em;text-transform:uppercase;color:var(--gold);font-weight:800}.mres-story p{margin:6px 0;font:italic .9rem/1.55 var(--serif);color:var(--ink)}
.mres-lines{display:flex;flex-direction:column;gap:3px;margin:8px 0 2px;color:var(--mut);font-size:.84rem}
.mo-ov{position:absolute;inset:0;z-index:40;display:grid;place-items:center;padding:max(16px,var(--sa-t)) 16px 16px;background:radial-gradient(80% 70% at 50% 40%,rgba(10,9,8,.78),rgba(6,5,4,.95));animation:moIn .25s var(--ease)}
@keyframes moIn{from{opacity:0}}
.mo-box{width:min(760px,100%);text-align:center}.mo-k{font-size:.68rem;letter-spacing:.3em;text-transform:uppercase;color:var(--gold);font-weight:800}.mo-box h2{margin:6px 0 4px;font:600 1.7rem var(--serif);color:var(--ink)}.mo-box p{margin:0 0 14px;color:var(--mut);font-size:.88rem}
.mo-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.mo-card{display:grid;justify-items:center;gap:6px;padding:18px 12px 16px;border:1px solid rgba(200,184,147,.3);border-top:2px solid var(--gold-d);background:linear-gradient(180deg,#221e19,#14110e);border-radius:2px;box-shadow:0 18px 40px rgba(0,0,0,.45);animation:moUp .35s var(--ease) both;animation-delay:var(--d);transition:border-color .15s,transform .15s var(--ease)}
.mo-card:hover,.mo-card:focus-visible{border-color:var(--gold);transform:translateY(-3px);outline:none}.mo-card .mg{width:34px;height:34px;color:var(--gold)}.mo-card b{font:600 1.02rem var(--serif)}.mo-card small{color:var(--mut);font-size:.8rem;line-height:1.4}
@keyframes moUp{from{opacity:0;transform:translateY(10px)}}
.mmode{display:flex;gap:6px;margin:0 0 10px}.mmode button{display:flex;align-items:center;gap:8px;min-height:46px;padding:6px 16px;border:1px solid var(--line);background:rgba(255,250,240,.03);border-radius:2px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;font-size:.76rem;color:var(--mut)}
.mmode button.on{border-color:var(--gold);color:var(--ink);background:rgba(200,184,147,.12)}.mmode button.nm.on{border-color:#bf4f37;background:rgba(150,40,28,.28);color:#f0c0b0}.mmode button small{font-weight:600;letter-spacing:.04em;color:var(--gold2)}.mmode button .mg{width:16px;height:16px}
.mmode.lockd{align-items:center;gap:10px;padding:8px 12px;border:1px dashed var(--line2);color:var(--mut);font-size:.8rem;line-height:1.4}.mmode.lockd .mg{color:var(--dim)}
.mchap.nmc,.mbrief.nmc{border-color:rgba(191,79,55,.45);background:radial-gradient(120% 90% at 100% 0%,rgba(160,40,28,.35),transparent 60%),linear-gradient(160deg,rgba(40,12,10,.95),rgba(12,8,8,.95))}
.loadc.mgear .mg{width:26px;height:26px;color:#c9b8f2;margin:0 8px}
.mrwd.gear{margin-top:6px;border-color:color-mix(in srgb,var(--c) 45%,transparent);background:color-mix(in srgb,var(--c) 8%,transparent)}.mrwd.gear .mg{color:var(--c)}
@container vp (min-width:761px){.mpath{gap:22px}.mnode{position:relative}.mnode:not(:last-child)::after{content:'';position:absolute;top:50%;right:-22px;width:22px;height:2px;margin-top:-1px;background:repeating-linear-gradient(90deg,rgba(200,184,147,.4) 0 6px,transparent 6px 10px);pointer-events:none}.mnode.done:not(:last-child)::after{background:linear-gradient(90deg,var(--gold-d),var(--gold))}}
@container vp (max-width:760px){.mtabs{grid-template-columns:repeat(6,minmax(84px,1fr));overflow-x:auto;scrollbar-width:none}.mtab{min-height:46px;padding:4px 8px}.mtab b{font-size:.68rem}
 .mpath{grid-template-columns:1fr;gap:6px}.mnode button{min-height:0;grid-template-columns:auto 1fr auto;grid-template-rows:none;align-items:center;padding:8px 10px}.mnode .ms{justify-items:end}
 .mcols{grid-template-columns:1fr}.mr-stats,.mswins{grid-template-columns:repeat(2,minmax(0,1fr))}.mtiers{grid-template-columns:repeat(4,minmax(0,1fr))}.mch-t{font-size:1.25rem}.mb-foe img{width:84px;height:42px}}
@container vp (max-height:500px){.mo-box h2{font-size:1.3rem}.mo-card{padding:10px 8px}.mo-card .mg{width:26px;height:26px}.mo-box p{margin-bottom:8px}.mchap,.mbrief,.mchal-c{padding:12px 14px 10px}.mstory{font-size:.84rem}}
`;
  document.head.appendChild(s);
}
export const MUI = { brief, campMap, intro, boon, towerStep, modeHome, modeRes, campSub, setApi: modesApi, closeOv, twResult, campAssist, towerScreen };
