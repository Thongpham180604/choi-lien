// Chiến Hồn – màn Bảo khố: 6 ô trang bị (vũ khí, mũ, giáp, giày, bùa, nhẫn), tổng chỉ số + bộ, kho đồ lọc/sắp xếp,
// bảng chi tiết món (so sánh với món đang mặc, mặc, rèn +1, thăng phẩm, tẩy luyện chỉ số phụ, khoá, phân giải), phân giải hàng loạt.
// Nối với ui.js: gearInit({ show, hdr, esc, coin, gl, L, handlers, loadout, weaponThumb, validLoad }) · lootHTML(items) · gearName(it)
import { WEAPON, ARMOR, ELEMS, PASSIVES } from './data.js';
import { S, validLoad } from './state.js';
import { GS, GSLOTS, RARS, STAT, SET, SETS, byU, itemStats, mainStats, affStats, itemPower, power, gearTotal, activeItems, setCounts, equip, unequip, upgrade, ascend, reroll, salvage, salvageMany, lock, autoEquip, upCost, ascCost, rrCost, salvVal, baseOf, starter, newCount, INV_MAX, RMAX, AW_MAX, canAwaken, awCost, awaken, enCost, enchant, preview, itemLook, awPas, AW_PAS } from './gear.js';
import { svgIcon } from './icons.js';
import { qAdd } from './quests.js';
import { sfx } from './audio.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const L = (o) => (Hub.lang() === 'en' ? o.en || o.vi : o.vi);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
let C = null, back = null, fSlot = 'all', fSort = 'pow', ovEl = null;
const GI = { head: 'helm', body: 'gi', hands: 'glove', feet: 'boot', back: 'cape', charm: 'beads' };
const SG = { anvil: 'M4 9h12a4 4 0 0 0 4-4H8 M4 9c0 3 2 4 5 4v3H6v3h12v-3h-3v-3c2 0 3-1 3-4 M4 9V7', up: 'M12 19V5 M6 11l6-6 6 6', gem: 'M6 4h12l3 5-9 11L3 9z M3 9h18 M9 4l3 16 3-16', lock: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3', open: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 6.8-1', dice: 'M4.5 4.5h15v15h-15z M9 9h.01 M15 15h.01 M15 9h.01 M9 15h.01 M12 12h.01', x: 'M6 6l12 12 M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5', star: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z', recycle: 'M4 12a8 8 0 0 1 14-5.3 M20 12a8 8 0 0 1-14 5.3 M18 3v4h-4 M6 21v-4h4' };
const sg = (k) => '<svg class="mg" viewBox="0 0 24 24" aria-hidden="true"><path d="' + SG[k] + '"/></svg>';
const RING_SVG = (c) => `<svg class="gring" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="29" rx="13" ry="12" fill="none" stroke="#c9b27a" stroke-width="4"/><ellipse cx="24" cy="29" rx="13" ry="12" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1"/><path d="M17 15l7-8 7 8-7 6z" fill="${c}" stroke="rgba(0,0,0,.5)"/><path d="M20 14l4-4 2 3" fill="none" stroke="rgba(255,255,255,.6)"/></svg>`;
export function gearName(it) { const b = baseOf(it); return esc(b ? L(b) : '?') + (it.lv ? ' +' + it.lv : ''); }
export function gearIcon(it) { const b = baseOf(it); if (!b) return ''; if (it.s === 'wpn') return `<img class="gth" alt="" src="${C.weaponThumb(it.b)}">`; if (it.s === 'ring') return RING_SVG(b.c); return `<span class="gic" style="--c:${b.look.c}">${svgIcon(GI[it.s] || 'shield')}</span>`; }
const statLine = (k, v, d) => { const S0 = STAT[k]; if (!S0) return ''; return `<li><span>${T(S0[0], S0[1])}</span><b>${v > 0 ? '+' : '−'}${Math.abs(v)}${S0[2]}</b>${d != null && Math.abs(d) >= 0.05 ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${Math.abs(Math.round(d * 10) / 10)}</em>` : ''}</li>`; };
const rarTag = (r) => `<i class="grt" style="--c:${RARS[r].c}">${esc(L(RARS[r]))}</i>`;
const slotName = (s) => { const x = GSLOTS.find((y) => y[0] === s); return x ? T(x[1], x[2]) : s; };
const cost = (c) => `${C.coin()}${c.g.toLocaleString()} · ${sg('gem')}${c.sh}`;
const canPay = (c) => S.gold >= c.g && GS().sh >= c.sh;

let gifted = 0;
export function gearInit(ctx) { C = ctx; css(); if (!GS().gift && starter().length) gifted = 1; ctx.handlers.gear = (v) => armory({ from: v || '' }); ctx.handlers.gback = () => { const h = back && C.handlers[back]; closeOv(); if (h) h(); else C.handlers.home(); }; }
export function armory(o) {
  if (!C) return; if (o && o.from != null) back = o.from; closeOv(); const G = GS();
  if (!G.gift) starter(); if (gifted) { gifted = 0; Hub.toast && Hub.toast(T('Quà nhập môn: 3 món trang bị + 20 Hồn thạch', 'Starter gift: 3 pieces of gear + 20 soul shards'), 3200); }
  const Lo = validLoad(S.loadP, true), tot = gearTotal(Lo), act = activeItems(Lo), actU = new Set(act.map((x) => x.u)), cnt = setCounts(act);
  const slots = GSLOTS.map(([s, vi, en]) => { const it = G.eq[s] && byU(G.eq[s]), on = it && actU.has(it.u);
    return `<button class="gslot ${it ? 'has' : ''} ${it && !on ? 'off' : ''}" data-g="${it ? 'item' : 'filt'}" data-v="${it ? it.u : s}" ${it ? `style="--c:${RARS[it.r].c}" data-r="${it.r}"` : ''}><span class="gcv">${it ? gearIcon(it) : `<span class="gic emp">${s === 'wpn' ? sg('anvil') : s === 'ring' ? sg('gem') : svgIcon(GI[s])}</span>`}</span><span class="gt"><small>${T(vi, en)}</small><b>${it ? gearName(it) : T('Trống', 'Empty')}</b>${it ? `<em>${on ? T('Lực ', 'Pow ') + itemPower(it) : T('Không dùng – đổi bộ đồ', 'Inactive – loadout changed')}</em>` : `<em>${T('Chạm để chọn', 'Tap to choose')}</em>`}</span></button>`; }).join('');
  const stats = Object.keys(STAT).filter((k) => tot[k]).map((k) => statLine(k, tot[k])).join('') || `<li><span>${T('Chưa có chỉ số', 'No bonuses yet')}</span></li>`;
  const sets = SETS.filter((X) => cnt[X.id]).map((X) => `<div class="gset" style="--c:${X.c}"><b>${esc(L(X))} · ${cnt[X.id]}/${X.b6 ? 6 : 4}</b><small class="${cnt[X.id] >= 2 ? 'on' : ''}">2: ${fmtSt(X.b2)}</small><small class="${cnt[X.id] >= 4 ? 'on' : ''}">4: ${fmtSt(X.b4)}</small>${X.b6 ? `<small class="${cnt[X.id] >= 6 ? 'on' : ''}">6: ${fmtSt(X.b6)}</small>` : ''}</div>`).join('');
  const el = C.show(C.hdr(T('Bảo khố', 'Armory') + ' · ' + T('Trang bị Chiến dịch, Viễn chinh, Xếp hạng', 'Gear for Campaign, Expedition, Ranked'), 'gback').replace('</header>', `<span class="gsh" title="${T('Hồn thạch', 'Soul shards')}">${sg('gem')}${G.sh.toLocaleString()}</span></header>`) + `
  <div class="garm">
   <section class="gdoll"><div class="gpow"><small>${T('Lực chiến trang bị', 'Gear power')}</small><b>${power(tot).toLocaleString()}</b></div>
    <div class="gslots">${slots}</div>
    <ul class="gstats">${stats}</ul>${sets ? `<div class="gsets">${sets}</div>` : ''}
    <div class="row"><button class="btn primary" data-g="auto">${sg('star')}${T('Mặc đồ mạnh nhất', 'Equip best')}</button><button class="btn" data-g="load">${C.gl('load')}${T('Chiêu & ngoại hình', 'Skills & look')}</button></div></section>
   <section class="ginv"><div class="gtools"><div class="chips scroll">${[['all', T('Tất cả', 'All')]].concat(GSLOTS.map((x) => [x[0], T(x[1], x[2])])).map(([k, n]) => `<button class="chip ${fSlot === k ? 'on' : ''}" data-g="filt" data-v="${k}">${n}</button>`).join('')}</div>
     <div class="gtr"><button class="chip ${fSort === 'pow' ? 'on' : ''}" data-g="sort" data-v="pow">${T('Lực chiến', 'Power')}</button><button class="chip ${fSort === 'rar' ? 'on' : ''}" data-g="sort" data-v="rar">${T('Độ hiếm', 'Rarity')}</button><button class="chip ${fSort === 'new' ? 'on' : ''}" data-g="sort" data-v="new">${T('Mới nhất', 'Newest')}</button><button class="btn gsal" data-g="bulk">${sg('recycle')}${T('Phân giải nhanh', 'Quick salvage')}</button></div></div>
    <div class="ggrid">${grid()}</div><p class="note">${T('Kho ', 'Storage ')}${G.inv.length}/${INV_MAX} · ${T('Nhận trang bị: thắng Chiến dịch (lần đầu chắc chắn), rương sao, thử thách ngày, Xếp hạng, tinh anh & trùm Viễn chinh, chế độ Ác Mộng. Kho đầy sẽ tự phân giải món thường.', 'Get gear by winning Campaign fights (guaranteed on first wins), star chests, daily challenges, Ranked, Expedition elites & bosses, and Nightmare mode. A full storage auto-salvages commons.')}</p></section>
  </div>`, 'setup garmory');
  el.addEventListener('click', onClick);
}
function fmtSt(st) { return Object.entries(st).map(([k, v]) => T(STAT[k][0], STAT[k][1]) + ' +' + v + STAT[k][2]).join(', '); }
function grid() {
  const G = GS(), eqd = new Set(Object.values(G.eq)); let list = G.inv.filter((x) => fSlot === 'all' || x.s === fSlot);
  list = list.map((it, i) => ({ it, p: itemPower(it), i: G.inv.indexOf(it) })).sort((a, b) => fSort === 'rar' ? b.it.r - a.it.r || b.p - a.p : fSort === 'new' ? b.i - a.i : b.p - a.p);
  if (!list.length) return `<p class="gempty">${T('Chưa có trang bị ở ô này.', 'No gear for this slot yet.')}</p>`;
  return list.map(({ it, p }) => `<button class="gcard ${eqd.has(it.u) ? 'eq' : ''}" data-g="item" data-v="${it.u}" data-r="${it.r}" style="--c:${RARS[it.r].c}"><span class="gcv glk2" style="${lookStyle(it)}">${gearIcon(it)}${awPips(it)}</span><span class="gt"><b>${gearName(it)}</b><small>${slotName(it.s)} · ${esc(L(RARS[it.r]))}${it.set ? ` · <i style="color:${SET[it.set].c}">${esc(L(SET[it.set]))}</i>` : ''}</small><em>${T('Lực ', 'Pow ')}${p}</em></span>${eqd.has(it.u) ? `<i class="gbadge">${sg('check')}</i>` : ''}${it.lk ? `<i class="glk">${sg('lock')}</i>` : ''}${it.nw ? '<i class="gnew"></i>' : ''}</button>`).join('');
}
function onClick(e) {
  const a = e.target.closest('[data-g]'); if (!a) return; e.stopPropagation(); sfx('ui'); const v = a.dataset.v, k = a.dataset.g;
  if (k === 'filt') { fSlot = v; armory(); return; } if (k === 'sort') { fSort = v; armory(); return; }
  if (k === 'load') { C.loadout({ prog: true, back: () => armory() }); return; }
  if (k === 'auto') { const n = autoEquip(); sfx(n ? 'buy' : 'ui'); Hub.toast && Hub.toast(n ? T('Đã mặc ', 'Equipped ') + n + T(' món mạnh hơn', ' stronger items') : T('Đang mặc đồ mạnh nhất rồi', 'Already wearing your best'), 2000); armory(); return; }
  if (k === 'item') { detail(v); return; } if (k === 'bulk') { bulk(); return; }
}
// ---------- chi tiết món ----------
function detail(u) {
  const it = byU(u); if (!it) return armory(); const G = GS(); it.nw = 0;
  const cur = G.eq[it.s] && G.eq[it.s] !== u ? byU(G.eq[it.s]) : null, st = itemStats(it), cs = cur ? itemStats(cur) : {}, keys = [...new Set(Object.keys(st).concat(Object.keys(cs)))];
  const isEq = G.eq[it.s] === u, R = RARS[it.r], max = it.lv >= R.max, uc = upCost(it), ac = ascCost(it), rc = rrCost(it), sv = salvVal(it), ms = mainStats(it), as = affStats(it);
  const lines = keys.filter((k) => STAT[k]).map((k) => statLine(k, st[k] || 0, cur ? (st[k] || 0) - (cs[k] || 0) : null)).join('');
  const affs = it.af.map(([k], i) => `<li><span>${T(STAT[k][0], STAT[k][1])} <b>+${as[k]}${STAT[k][2]}</b></span><button class="btn sm" data-d="rr" data-v="${i}" ${canPay(rc) ? '' : 'disabled'}>${sg('dice')}${T('Tẩy', 'Reroll')}</button></li>`).join('');
  const X = it.set && SET[it.set];
  const html = `<div class="gdet" style="--c:${R.c}"><button class="gx" data-d="close" aria-label="${T('Đóng', 'Close')}">${sg('x')}</button>
   <div class="gd-hd"><span class="gcv big glk2" style="${lookStyle(it)}">${gearIcon(it)}${awPips(it)}</span><div><div class="gd-k">${slotName(it.s)} · ${rarTag(it.r)} · ${T('Bậc ', 'Tier ')}${it.t + 1}</div><h2>${gearName(it)}</h2><small>${T('Cấp rèn ', 'Forge level ')}${it.lv}/${R.max} · ${T('Lực chiến ', 'Power ')}<b>${itemPower(it)}</b>${cur ? ' · ' + T('đang mặc: ', 'equipped: ') + itemPower(cur) : ''}</small></div></div>
   <div class="gd-cols"><div><h3>${T('Chỉ số', 'Stats')}${cur ? ' <small>' + T('so với món đang mặc', 'vs equipped') + '</small>' : ''}</h3><ul class="gstats">${lines}</ul>
     ${X ? `<div class="gset" style="--c:${X.c}"><b>${T('Bộ ', 'Set: ')}${esc(L(X))}</b><small>2: ${fmtSt(X.b2)}</small><small>4: ${fmtSt(X.b4)}</small>${X.b6 ? `<small>6: ${fmtSt(X.b6)}</small>` : ''}</div>` : ''}
     ${it.s === 'wpn' ? `<p class="note">${T('Chỉ có tác dụng khi cầm đúng ', 'Only active while wielding ')}${esc(L(WEAPON[it.b]))}. ${T('Mặc vào sẽ đổi vũ khí của bộ Chiến dịch.', 'Equipping switches your Campaign weapon.')}</p>` : it.s !== 'ring' ? `<p class="note">${T('Thay chỉ số gốc của ', 'Replaces the base stats of ')}${esc(L(ARMOR[it.b]))}.</p>` : ''}</div>
    <div><h3>${T('Chỉ số phụ', 'Affixes')} · ${it.af.length}</h3>${affs ? `<ul class="gaff">${affs}</ul><small class="gcost">${T('Tẩy luyện: ', 'Reroll: ')}${cost(rc)}</small>` : `<p class="note">${T('Món Thường không có chỉ số phụ – thăng phẩm để mở.', 'Commons have no affixes – ascend to add one.')}</p>`}
     <h3>${T('Lò rèn', 'Forge')}</h3>
     <div class="gforge">${!max ? `<button class="btn primary" data-d="up" ${canPay(uc) ? '' : 'disabled'}>${sg('up')}<span>${T('Rèn lên +', 'Forge to +')}${it.lv + 1}<small>${cost(uc)}</small></span></button>${pvHTML(it, 'up')}` : it.r < RMAX ? `<button class="btn primary" data-d="asc" ${canPay(ac) ? '' : 'disabled'}>${sg('star')}<span>${T('Thăng phẩm → ', 'Ascend → ')}${esc(L(RARS[it.r + 1]))}<small>${cost(ac)}</small></span></button>${pvHTML(it, 'asc')}` : (it.aw || 0) >= AW_MAX ? `<p class="note">${T('Đã tối đa.', 'Fully forged.')}</p>` : ''}
      ${!max && it.r < RMAX ? `<small class="gcost">${T('Rèn tới +', 'Forge to +')}${R.max}${T(' để thăng phẩm (thêm 1 chỉ số phụ).', ' to ascend (adds an affix).')}</small>` : ''}</div>
     ${awHTML(it)}${enHTML(it)}</div></div>
   <div class="row gd-act">${isEq ? `<button class="btn" data-d="uneq">${T('Tháo ra', 'Unequip')}</button>` : `<button class="btn primary big" data-d="eq">${T('MẶC', 'EQUIP')}</button>`}
    <button class="btn" data-d="lock">${sg(it.lk ? 'open' : 'lock')}${it.lk ? T('Mở khoá', 'Unlock') : T('Khoá', 'Lock')}</button>
    <button class="btn" data-d="salv" ${it.lk || isEq ? 'disabled' : ''}>${sg('recycle')}${T('Phân giải', 'Salvage')} <small>+${sv.sh} ${sg('gem')} +${sv.g}</small></button></div></div>`;
  modal(html, (k, v) => {
    if (k === 'close') { closeOv(); armory(); return; }
    if (k === 'eq') { equip(u); sfx('buy'); closeOv(); armory(); return; }
    if (k === 'uneq') { unequip(it.s); closeOv(); armory(); return; }
    if (k === 'lock') { lock(u); detail(u); return; }
    if (k === 'up') { if (upgrade(u)) { sfx('buy'); qAdd('forge'); if (it.lv >= 10) Hub.unlock && Hub.unlock('forger'); flash(); } else sfx('err'); detail(u); return; }
    if (k === 'asc') { if (ascend(u)) { sfx('achieve'); qAdd('forge'); if (it.r >= 4) Hub.unlock && Hub.unlock('legendgear'); Hub.toast && Hub.toast(T('Thăng phẩm: ', 'Ascended: ') + L(RARS[it.r]), 2400); } else sfx('err'); detail(u); return; }
    if (k === 'aw') { if (awaken(u)) { sfx('achieve'); qAdd('forge'); Hub.toast && Hub.toast(T('Thức tỉnh bậc ', 'Awakened – stage ') + it.aw + (awPas(it) && PASSIVES[awPas(it)] ? ' · ' + L(PASSIVES[awPas(it)]) : ''), 2600); flash(); } else sfx('err'); detail(u); return; }
    if (k === 'en') { if (enchant(u, v || null)) { sfx(v ? 'buy' : 'ui'); if (v) qAdd('forge'); flash(); } else sfx('err'); detail(u); return; }
    if (k === 'rr') { if (reroll(u, +v)) { sfx('buy'); qAdd('forge'); } else sfx('err'); detail(u); return; }
    if (k === 'salv') { const r = salvage(u); if (r) { sfx('buy'); qAdd('salv'); Hub.toast && Hub.toast(T('Phân giải: +', 'Salvaged: +') + r.sh + T(' Hồn thạch, +', ' shards, +') + r.g + T(' vàng', ' gold'), 2200); } closeOv(); armory(); }
  });
}
// (w30) xem trước chỉ số sau khi rèn / thăng / thức tỉnh: "+X → +Y" cho mọi chỉ số đổi + lực chiến
function pvHTML(it, k) { const P = preview(it, k); if (!P || !P.next) return ''; const ks = Object.keys(STAT).filter((s) => (P.next[s] || 0) !== (P.now[s] || 0));
  return `<ul class="gpv">${ks.map((s) => `<li><span>${T(STAT[s][0], STAT[s][1])}</span><b>${P.now[s] ? '+' + P.now[s] : '0'}${STAT[s][2]}</b><i>→</i><em>+${P.next[s]}${STAT[s][2]}</em></li>`).join('')}<li class="gpvp"><span>${T('Lực chiến', 'Power')}</span><b>${P.pNow}</b><i>→</i><em>${P.pNext}</em></li></ul>`; }
// vẻ ngoài món rèn (gear.js itemLook): quầng màu độ hiếm mạnh dần theo cấp rèn, viền hệ phù phép, chấm thức tỉnh
function lookStyle(it) { const V = itemLook(it); if (!V) return ''; return `--rc:${V.rc};--gl:${(0.25 + V.glow * 0.75).toFixed(2)}${V.ec ? ';--ec:' + V.ec : ''}`; }
const awPips = (it) => (it.aw ? `<span class="gaw" aria-label="${T('Thức tỉnh ', 'Awakened ')}${it.aw}/${AW_MAX}">${'<i></i>'.repeat(it.aw)}${'<i class="o"></i>'.repeat(AW_MAX - it.aw)}</span>` : '');
function awHTML(it) { if (it.r < 4) return ''; const R = RARS[it.r], aw = it.aw || 0, ok = canAwaken(it), c = awCost(it), P = it.s === 'wpn' && WEAPON[it.b] ? PASSIVES[AW_PAS[WEAPON[it.b].g]] : null; // Huyền thoại trở lên (gear.js canAwaken)
  return `<h3>${T('Thức tỉnh', 'Awaken')} · ${aw}/${AW_MAX}</h3><div class="gforge">${aw >= AW_MAX ? `<p class="note">${T('Đã thức tỉnh tối đa.', 'Fully awakened.')}</p>` : ok ? `<button class="btn primary gawb" data-d="aw" ${canPay(c) ? '' : 'disabled'}>${sg('star')}<span>${T('Thức tỉnh bậc ', 'Awaken stage ')}${aw + 1}<small>${cost(c)}</small></span></button>${pvHTML(it, 'aw')}` : `<small class="gcost">${T('Rèn tới +', 'Forge to +')}${R.max}${T(' để thức tỉnh (+8% chỉ số chính, +5% chỉ số phụ mỗi bậc).', ' to awaken (+8% main, +5% affix stats per stage).')}</small>`}
   ${P ? `<p class="note gawp ${aw ? 'on' : ''}"><b style="color:${P.c}">${esc(L(P))}</b> – ${esc(Hub.lang() === 'en' ? P.de : P.d)}${aw ? '' : ' <i>(' + T('mở ở bậc 1', 'unlocks at stage 1') + ')</i>'}</p>` : ''}</div>`; }
function enHTML(it) { if (it.s !== 'wpn') return ''; const c = enCost(it), els = ELEMS.filter((e) => e.id !== 'base' && WEAPON[it.b + '_' + e.id]); if (!els.length) return '';
  return `<h3>${T('Phù phép hệ', 'Enchant')}</h3><div class="gen">${els.map((e) => `<button class="chip gel ${it.en === e.id ? 'on' : ''}" style="--ec:${e.c}" data-d="en" data-v="${e.id}" ${it.en === e.id || !canPay(c) ? 'disabled' : ''}><i></i>${esc(L(e))}</button>`).join('')}${it.en ? `<button class="chip" data-d="en" data-v="">${sg('x')}${T('Gỡ phép', 'Remove')}</button>` : ''}</div><small class="gcost">${T('Mỗi lần phù phép: ', 'Per enchant: ')}${cost(c)} · ${T('trong trận cầm bản hệ của vũ khí.', 'you wield the elemental version in battle.')}</small>`; }
function flash() { const d = ovEl && ovEl.querySelector('.gdet'); if (d) { d.classList.remove('gflash'); void d.offsetWidth; d.classList.add('gflash'); } }
function bulk() {
  const G = GS(), eqd = new Set(Object.values(G.eq)), n = (r) => G.inv.filter((x) => !x.lk && !eqd.has(x.u) && x.r <= r).length;
  const opts = [0, 1, 2].map((r) => `<button class="btn ${r === 0 ? 'primary' : ''}" data-d="b" data-v="${r}" ${n(r) ? '' : 'disabled'}>${sg('recycle')}<span>${T('Đến ', 'Up to ')}${esc(L(RARS[r]))}<small>${n(r)} ${T('món (trừ món khoá/đang mặc)', 'items (locked/equipped kept)')}</small></span></button>`).join('');
  modal(`<div class="gdet"><button class="gx" data-d="close" aria-label="${T('Đóng', 'Close')}">${sg('x')}</button><div class="gd-k">${T('Lò rèn', 'Forge')}</div><h2>${T('Phân giải nhanh', 'Quick salvage')}</h2><p class="note">${T('Đổi trang bị thừa lấy Hồn thạch (dùng để rèn) và vàng.', 'Turn spare gear into soul shards (for forging) and gold.')}</p><div class="gforge col">${opts}</div></div>`, (k, v) => {
    if (k === 'b') { const r = salvageMany(+v); if (r.n) { sfx('buy'); qAdd('salv', r.n); Hub.toast && Hub.toast(T('Phân giải ', 'Salvaged ') + r.n + T(' món: +', ' items: +') + r.sh + T(' Hồn thạch, +', ' shards, +') + r.g + T(' vàng', ' gold'), 2600); } }
    closeOv(); armory();
  });
}
function modal(html, cb) {
  closeOv(); const el = ovEl = document.createElement('div'); el.className = 'gov'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.innerHTML = html;
  el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { closeOv(); armory(); } });
  el.addEventListener('click', (e) => { if (e.target === el) { closeOv(); armory(); return; } const b = e.target.closest('[data-d]'); if (!b || b.disabled) return; e.stopPropagation(); sfx('ui'); cb(b.dataset.d, b.dataset.v); });
  (document.getElementById('app') || document.body).appendChild(el); const f = el.querySelector('.gx'); if (f) f.focus({ preventScroll: true });
}
export function closeOv() { if (ovEl) { ovEl.remove(); ovEl = null; } }
export const gearOpen = () => !!ovEl;
// ô phần thưởng trong màn kết quả
export function lootHTML(items) {
  return (items || []).filter(Boolean).map((it) => `<div class="reward gloot" data-r="${it.r}" style="--c:${RARS[it.r].c}"><span class="gcv">${gearIcon(it)}</span><span><small>${esc(L(RARS[it.r]))} · ${slotName(it.s)}${it.set ? ' · ' + esc(L(SET[it.set])) : ''}</small><b>${gearName(it)}</b></span></div>`).join('');
}
export const gearBadge = () => { try { return newCount(); } catch (e) { return 0; } };

function css() {
  if (document.getElementById('gear-css')) return; const s = document.createElement('style'); s.id = 'gear-css';
  s.textContent = `
.gsh{display:inline-flex;align-items:center;gap:6px;margin-left:8px;padding:6px 12px;border:1px solid var(--line);background:rgba(10,9,8,.6);font-weight:800;color:#c9b8f2}.gsh .mg{width:16px;height:16px}
.garm{display:grid;grid-template-columns:minmax(300px,.9fr) 1.4fr;gap:14px;align-items:start}
.gdoll,.ginv{padding:14px;border:1px solid var(--line);border-radius:2px;background:linear-gradient(160deg,rgba(255,250,240,.04),rgba(12,11,10,.92))}
.gpow{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid var(--line)}.gpow small{font-size:.66rem;letter-spacing:.2em;text-transform:uppercase;color:var(--gold);font-weight:800}.gpow b{font:600 1.8rem var(--serif);color:var(--gold2)}
.gslots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.gslot,.gcard{position:relative;display:flex;align-items:center;gap:10px;min-height:68px;padding:8px 10px;text-align:left;border:1px solid var(--line);border-left:3px solid var(--c,var(--line2));background:linear-gradient(90deg,color-mix(in srgb,var(--c,#000) 12%,rgba(14,12,10,.9)),rgba(12,11,10,.9));border-radius:2px;transition:border-color .15s,transform .15s var(--ease)}
.gslot:hover,.gcard:hover{border-color:var(--c,var(--gold));transform:translateY(-1px)}.gslot.off{opacity:.6}.gslot:not(.has){border-style:dashed;border-left-width:1px}
.gcv{flex:none;width:52px;height:44px;display:grid;place-items:center}.gcv.big{width:96px;height:72px}.gth{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 3px 5px rgba(0,0,0,.5))}
.gic{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:radial-gradient(circle at 40% 35%,color-mix(in srgb,var(--c) 70%,#fff 10%),color-mix(in srgb,var(--c) 55%,#000));color:#f4efe4}.gic svg{width:24px;height:24px}.gic.emp{background:rgba(255,250,240,.05);color:var(--dim)}.gic.emp .mg{width:22px;height:22px}
.gcv.big .gic{width:64px;height:64px}.gcv.big .gic svg{width:36px;height:36px}.gring{width:40px;height:40px}.gcv.big .gring{width:64px;height:64px}
.gt{display:grid;gap:1px;min-width:0}.gt small{font-size:.66rem;letter-spacing:.06em;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gslot .gt small{letter-spacing:.18em;text-transform:uppercase;font-weight:800}.gt b{font-size:.88rem;color:var(--c,var(--ink));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gt em{font-style:normal;font-size:.72rem;color:var(--gold2)}
.gstats{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:4px}.gstats li{display:flex;align-items:center;gap:8px;padding:5px 8px;background:rgba(255,250,240,.03);font-size:.84rem}.gstats li span{flex:1;color:var(--mut)}.gstats li b{color:var(--ink)}.gstats em{font-style:normal;font-size:.74rem;min-width:52px;text-align:right}.gstats em.up{color:#b9cf9a}.gstats em.dn{color:#e08a72}
.gsets{display:grid;gap:6px;margin-top:10px}.gset{display:grid;gap:2px;padding:8px 10px;border:1px solid color-mix(in srgb,var(--c) 45%,transparent);background:color-mix(in srgb,var(--c) 8%,transparent);border-radius:2px;margin-top:8px}.gset b{color:var(--c);font-size:.82rem}.gset small{color:var(--dim);font-size:.76rem}.gset small.on{color:var(--ink)}
.gdoll .row{margin-top:12px}.gtools{display:grid;gap:8px;margin-bottom:10px}.gtr{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.gsal{margin-left:auto}.gsal .mg{width:18px;height:18px;margin-right:6px}
.ggrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px;max-height:none}
.gcard.eq{box-shadow:inset 0 0 0 1px var(--c)}.gbadge,.glk{position:absolute;top:5px;right:6px;width:18px;height:18px;color:var(--c)}.glk{right:26px;color:var(--mut)}.gbadge .mg,.glk .mg{width:16px;height:16px}.gnew{position:absolute;top:6px;left:6px;width:7px;height:7px;border-radius:50%;background:var(--acc-h)}
.gempty{color:var(--mut);padding:20px;text-align:center}
.gov{position:absolute;inset:0;z-index:45;display:grid;place-items:center;padding:max(12px,var(--sa-t)) max(12px,var(--sa-r)) max(12px,var(--sa-b)) max(12px,var(--sa-l));background:rgba(6,5,4,.82);animation:moIn .2s var(--ease)}
.gdet{position:relative;width:min(860px,100%);max-height:100%;overflow:auto;overscroll-behavior:contain;padding:18px 20px;border:1px solid color-mix(in srgb,var(--c,#c8b893) 55%,var(--line));border-top:3px solid var(--c,var(--gold));background:linear-gradient(180deg,#221e19,#14110e);box-shadow:0 24px 60px rgba(0,0,0,.6);border-radius:2px}
.gdet.gflash{animation:gfl .5s var(--ease)}@keyframes gfl{30%{box-shadow:0 0 0 3px var(--c),0 0 40px color-mix(in srgb,var(--c) 60%,transparent)}}
.gx{position:absolute;top:8px;right:8px;width:44px;height:44px;display:grid;place-items:center;border:1px solid var(--line);background:rgba(10,9,8,.6);border-radius:2px}.gx .mg{width:20px;height:20px}
.gd-hd{display:flex;align-items:center;gap:14px;padding-right:48px}.gd-hd h2{margin:2px 0;font:600 1.5rem var(--serif);color:var(--c)}.gd-hd small{color:var(--mut);font-size:.82rem}.gd-k{font-size:.66rem;letter-spacing:.16em;text-transform:uppercase;color:var(--mut);font-weight:800}
.grt{font-style:normal;color:var(--c)}
.gd-cols{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:10px}.gd-cols h3{margin:8px 0 2px}.gd-cols h3 small{font-weight:400;text-transform:none;letter-spacing:0;color:var(--dim)}
.gaff{list-style:none;margin:6px 0;padding:0;display:grid;gap:4px}.gaff li{display:flex;align-items:center;gap:8px;padding:4px 4px 4px 10px;background:rgba(255,250,240,.03)}.gaff li span{flex:1;font-size:.84rem;color:var(--mut)}.gaff b{color:var(--ink)}
.btn.sm{min-height:40px;padding:4px 10px;font-size:.74rem}.btn .mg{width:16px;height:16px;margin-right:4px}.gcost{display:flex;align-items:center;gap:4px;color:var(--dim);font-size:.74rem;flex-wrap:wrap}.gcost .mg,.gforge small .mg,.gd-act small .mg{width:13px;height:13px;margin:0}
.gforge{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px}.gforge.col{display:grid}.gforge .btn{display:flex;align-items:center;gap:8px;min-height:56px;text-align:left}.gforge .btn span{display:grid}.gforge small{display:flex;align-items:center;gap:3px;font-size:.72rem;opacity:.85;letter-spacing:0;text-transform:none;font-weight:600}
.gd-act{margin-top:14px;padding-top:12px;border-top:1px solid var(--line);flex-wrap:wrap}.gd-act small{display:inline-flex;align-items:center;gap:2px;margin-left:4px;opacity:.8;font-size:.7rem}
.reward.gloot{border-color:color-mix(in srgb,var(--c) 55%,transparent)!important;background:color-mix(in srgb,var(--c) 9%,rgba(14,12,10,.9))!important}.reward.gloot b{color:var(--c)}.reward.gloot .gcv{width:46px;height:40px}.reward.gloot .gic{width:34px;height:34px}.reward.gloot .gring{width:34px;height:34px}
@container vp (max-width:820px){.garm{grid-template-columns:1fr}.gd-cols{grid-template-columns:1fr}.ggrid{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}}
@container vp (max-height:500px){.garm{grid-template-columns:1fr}.gslots{grid-template-columns:repeat(3,minmax(0,1fr))}.gstats{grid-template-columns:repeat(2,minmax(0,1fr))}.gslot,.gcard{min-height:60px;padding:6px 8px}.gpow b{font-size:1.4rem}.gdet{padding:12px 14px}.gd-hd h2{font-size:1.2rem}.gcv.big{width:72px;height:56px}}
/* đợt 20: khung đồ theo độ hiếm – quầng màu sau biểu tượng, ánh kính trên mép, viền đậm dần theo bậc; Sử thi/Huyền thoại có vệt sáng lướt */
.gcard,.gslot.has{overflow:hidden;background:radial-gradient(90% 160% at 0% 50%,color-mix(in srgb,var(--c) 16%,transparent),transparent 62%),linear-gradient(180deg,rgba(255,250,240,.05),rgba(12,11,10,.92) 55%);box-shadow:inset 0 1px 0 rgba(255,250,240,.07),0 3px 10px rgba(0,0,0,.32)}
.gcard .gcv,.gslot.has .gcv{position:relative}.gcard .gcv::before,.gslot.has .gcv::before,.gd-hd .gcv::before{content:'';position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--c) 42%,transparent),transparent);pointer-events:none}
.gd-hd .gcv{position:relative}.gd-hd .gcv::before{width:120px;height:120px;margin:-60px 0 0 -60px}.gcv>*{position:relative}
.gcard[data-r="2"],.gslot[data-r="2"]{border-color:color-mix(in srgb,var(--c) 30%,var(--line))}
.gcard[data-r="3"],.gslot[data-r="3"],.gcard[data-r="4"],.gslot[data-r="4"]{border-color:color-mix(in srgb,var(--c) 48%,var(--line));box-shadow:inset 0 1px 0 rgba(255,250,240,.08),inset 0 0 18px color-mix(in srgb,var(--c) 10%,transparent),0 3px 12px rgba(0,0,0,.35)}
.gcard[data-r="4"] .gt b,.gslot[data-r="4"] .gt b{text-shadow:0 0 12px color-mix(in srgb,var(--c) 45%,transparent)}
.gcard[data-r="3"]::after,.gslot[data-r="3"]::after,.gcard[data-r="4"]::after,.gslot[data-r="4"]::after{content:'';position:absolute;top:0;bottom:0;left:-40%;width:30%;background:linear-gradient(100deg,transparent,rgba(255,240,200,.1),transparent);transform:translateX(-100%);pointer-events:none}
@media (prefers-reduced-motion:no-preference){.gcard[data-r="4"]::after,.gslot[data-r="4"]::after{animation:gSheen 3.6s ease-in-out infinite}.gcard[data-r="3"]::after,.gslot[data-r="3"]::after{animation:gSheen 5.2s ease-in-out infinite 1s}}
@keyframes gSheen{0%,55%{transform:translateX(0)}100%{transform:translateX(560%)}}
.gloot{position:relative;overflow:hidden;border-color:color-mix(in srgb,var(--c) 45%,var(--line))!important;background:radial-gradient(90% 160% at 0% 50%,color-mix(in srgb,var(--c) 20%,transparent),transparent 65%),rgba(12,11,10,.85)!important}.gloot .gcv{position:relative}.gloot .gcv::before{content:'';position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--c) 45%,transparent),transparent)}.gloot b{color:var(--c)}
.gloot[data-r="3"]::after,.gloot[data-r="4"]::after{content:'';position:absolute;top:0;bottom:0;left:-40%;width:30%;background:linear-gradient(100deg,transparent,rgba(255,240,200,.16),transparent);pointer-events:none;transform:translateX(0)}
@media (prefers-reduced-motion:no-preference){.gloot[data-r="3"]::after,.gloot[data-r="4"]::after{animation:gSheen 2.8s ease-in-out infinite .6s}}
.gpow b{background:linear-gradient(180deg,#f4e6c4,#c8a864);-webkit-background-clip:text;background-clip:text;color:transparent}
.gdet{background:radial-gradient(70% 60% at 0% 0%,color-mix(in srgb,var(--c,#c8b893) 14%,transparent),transparent 70%),linear-gradient(180deg,#1d1a16,#121010);box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,250,240,.06)}

.gpv{list-style:none;margin:6px 0 2px;padding:6px 8px;display:grid;gap:3px;font-size:.78rem;background:rgba(0,0,0,.25);border:1px solid var(--line);border-radius:2px;width:100%}.gpv li{display:grid;grid-template-columns:1fr auto 18px auto;gap:6px;align-items:center}.gpv span{color:var(--mut)}.gpv b{font-weight:700;color:var(--dim,#998)}.gpv i{font-style:normal;color:var(--gold);text-align:center}.gpv em{font-style:normal;font-weight:800;color:#8fd3a3}.gpv .gpvp{border-top:1px solid var(--line);padding-top:3px}.gpv .gpvp em{color:var(--gold2)}
.glk2{position:relative;border-radius:4px;background:radial-gradient(closest-side,color-mix(in srgb,var(--rc,#000) calc(var(--gl,0) * 45%),transparent),transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ec,var(--rc,#555)) 55%,transparent)}
.gaw{position:absolute;bottom:-4px;left:50%;transform:translateX(-50%);display:flex;gap:3px}.gaw i{width:8px;height:8px;transform:rotate(45deg);background:#ffcf5a;box-shadow:0 0 6px #ffcf5a}.gaw i.o{background:rgba(255,255,255,.12);box-shadow:none}
.gen{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 6px}.gel i{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--ec);margin-right:6px;box-shadow:0 0 6px var(--ec)}.gel.on{border-color:var(--ec);background:color-mix(in srgb,var(--ec) 22%,transparent);opacity:1}
.gawp{margin-top:6px;opacity:.75}.gawp.on{opacity:1}.gawp i{color:var(--dim)}
.gcard[data-r="5"],.gslot[data-r="5"]{box-shadow:0 0 0 1px rgba(255,90,122,.35),0 0 14px rgba(255,90,122,.18)}`;
  document.head.appendChild(s);
}
