// Màn hình menu (bản đồ, nâng cấp, anh hùng, bách khoa) + biểu tượng dùng chung cho DOM.
import { TOWERS, ENEMIES, MAPS, CAMPAIGN, DIFFS, HEROES, META, META_COST, DMG, MW, MH } from './data.js';
import * as M from './meta.js';
import { towerIcon, enemyIcon, unitIcon, iconCanvas, ball, glowDot, poly, blade } from './art.js';
import { paintTerrain } from './terrain.js';
import { campaignIndex } from './waves.js';

const Hub = window.Hub, T = (vi, en) => Hub.t(vi, en), L2 = (o) => T(o.vi, o.en), D2 = (a) => T(a[0], a[1]);
// ---------- biểu tượng (data URL, tạo 1 lần) ----------
const IC = new Map();
export function icon(key, mk) { let u = IC.get(key); if (!u) { try { u = mk().toDataURL(); } catch (e) { u = ''; } IC.set(key, u); } return u; }
export const tIcon = (k, lv = 3, br = -1) => icon('t' + k + lv + br, () => towerIcon(TOWERS[k].id, lv, br, 112));
export const eIcon = (e) => icon('e' + e, () => enemyIcon(e, ENEMIES[e].c, 80));
export const hIcon = (id) => icon('h' + id, () => unitIcon(id, 96));
export const pIcon = (k) => icon('p' + k, () => iconCanvas((x) => {
  if (k === 'meteor') { glowDot(x, 0.55, 0.45, 0.45, '#ff7a2a'); for (let i = 0; i < 3; i++) blade(x, 0.5 - i * 0.12, 0.45 + i * 0.06, 0.15 - i * 0.1, 0.1 + i * 0.05, 0.05, '#ffb04a'); ball(x, 0.58, 0.5, 0.2, '#6a4a3a'); ball(x, 0.52, 0.44, 0.06, '#ffb04a', { line: false }); }
  else if (k === 'reinf') { x.save(); x.translate(0.36, 0.9); x.scale(0.62, 0.62); x.drawImage(unitIcon('mil', 96), -0.5, -0.92, 1, 1); x.restore(); x.save(); x.translate(0.66, 0.92); x.scale(0.62, 0.62); x.drawImage(unitIcon('mil', 96), -0.5, -0.92, 1, 1); x.restore(); }
  else if (k === 'whirl') { x.strokeStyle = '#fff'; x.lineWidth = 0.06; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(0.5, 0.5, 0.15 + i * 0.1, i * 2, i * 2 + 4); x.stroke(); } blade(x, 0.5, 0.5, 0.85, 0.2, 0.06, '#e8ecf8'); }
  else if (k === 'volley') { for (let i = 0; i < 5; i++) { const px = 0.2 + i * 0.15, py = 0.25 + (i % 2) * 0.15; blade(x, px, py, px, py + 0.4, 0.035, '#8a5a2a'); poly(x, [px - 0.05, py + 0.38, px, py + 0.5, px + 0.05, py + 0.38], '#d8dce8'); } }
  else if (k === 'nova') { glowDot(x, 0.5, 0.5, 0.48, '#ff7a2a'); x.strokeStyle = '#ffd04a'; x.lineWidth = 0.06; x.beginPath(); x.arc(0.5, 0.5, 0.3, 0, 7); x.stroke(); ball(x, 0.5, 0.5, 0.12, '#fff0c0', { line: false }); }
}, 96));
export const COIN = '<svg viewBox="0 0 24 24" width="100%" height="100%"><circle cx="12" cy="13" r="10" fill="#c98a1e"/><circle cx="12" cy="11.5" r="10" fill="#f6c945"/><circle cx="12" cy="11.5" r="6.5" fill="none" stroke="#e0a52a" stroke-width="2"/><ellipse cx="8.5" cy="7.5" rx="2.5" ry="1.4" fill="#fff" opacity=".6"/></svg>';
export const HEART = '<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 21C5 15.5 2 12.3 2 8.4 2 5.4 4.4 3 7.3 3c1.9 0 3.6 1 4.7 2.6C13.1 4 14.8 3 16.7 3 19.6 3 22 5.4 22 8.4c0 3.9-3 7.1-10 12.6z" fill="#ff5a7a" stroke="#a8203a" stroke-width="1.2"/><ellipse cx="7.5" cy="7.5" rx="2.2" ry="1.4" fill="#fff" opacity=".55"/></svg>';
export const SKULL = '<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 2C6.5 2 3 5.8 3 10.5c0 3 1.6 5.2 3.5 6.3V20a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-3.2c1.9-1.1 3.5-3.3 3.5-6.3C21 5.8 17.5 2 12 2z" fill="#f0e8f8" stroke="#5a4a7a" stroke-width="1.2"/><circle cx="8.5" cy="11" r="2.3" fill="#3a2a4a"/><circle cx="15.5" cy="11" r="2.3" fill="#3a2a4a"/><path d="M12 13.5l-1.3 2.3h2.6z" fill="#3a2a4a"/></svg>';
const STAR = (n, max = 3) => '★'.repeat(n) + '<i>' + '★'.repeat(max - n) + '</i>';
const resTxt = (res) => Object.entries(res).filter(([k, v]) => v).map(([k, v]) => '<span class="res ' + (v < 0 ? 'w' : 's') + '">' + D2(DMG[k]) + ' ' + (v > 0 ? '−' : '+') + Math.round(Math.abs(v) * 100) + '%</span>').join('');

// ---------- menu ----------
export class Menu {
  constructor(el, o) { this.el = el; this.o = o; this.tab = 'maps'; this.thumbs = new Map(); this.sheetEl = null; this.scrollPos = {}; }
  get save() { return this.o.save(); }
  show() { this.el.hidden = false; this.render(); }
  hide() { this.el.hidden = true; this.closeSheet(); }
  render() {
    const s = this.save, tabs = [['maps', T('🗺️ Bản đồ', '🗺️ Maps')], ['meta', T('⬆️ Nâng cấp', '⬆️ Upgrades') + (M.avail(s) > 0 ? ' <span class="badge on">' + M.avail(s) + '</span>' : '')], ['heroes', T('🦸 Anh hùng', '🦸 Heroes')], ['codex', T('📖 Bách khoa', '📖 Codex')]];
    this.el.innerHTML = '<div class="mh"><div class="logo">' + T('Thủ Thành Bông', 'Puff Defense') + '</div><div class="starsum pnl">⭐ ' + M.totalStars(s) + ' / ' + M.maxStars() + '</div></div>' +
      '<div class="tabs" role="tablist">' + tabs.map(([k, l]) => '<button data-tab="' + k + '" aria-pressed="' + (k === this.tab) + '">' + l + '</button>').join('') + '</div>' +
      '<div class="scroll" id="mscroll">' + this[this.tab]() + '</div><button class="btn gold totop" id="totop" aria-label="' + T('Lên đầu', 'Back to top') + '">⬆</button>';
    const sc = this.el.querySelector('#mscroll'), top = this.el.querySelector('#totop');
    sc.scrollTop = this.scrollPos[this.tab] || 0;
    let raf = 0; sc.addEventListener('scroll', () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; this.scrollPos[this.tab] = sc.scrollTop; top.classList.toggle('show', sc.scrollTop > 300); }); }, { passive: true });
    top.classList.toggle('show', sc.scrollTop > 300);
    top.onclick = () => { sc.scrollTo({ top: 0, behavior: Hub.reducedMotion ? 'auto' : 'smooth' }); Hub.sound.play('click'); };
    this.el.onclick = (e) => this.click(e);
    if (this.tab === 'maps') this.fillThumbs();
  }
  click(e) {
    const b = e.target.closest('[data-tab],[data-map],[data-buy],[data-hero],[data-reset]'); if (!b) return;
    Hub.sound.play('click');
    if (b.dataset.tab) { this.tab = b.dataset.tab; this.render(); return; }
    if (b.dataset.map != null) { const m = +b.dataset.map; if (!M.mapOpen(this.save, m)) { Hub.toast(T('Thắng bản đồ trước để mở', 'Win the previous map to unlock'), 1600); return; } this.openSheet(m); return; }
    if (b.dataset.buy) { if (M.buyMeta(this.save, b.dataset.buy)) { this.o.persist(); Hub.sound.play('bonus'); Hub.unlock('meta'); } else Hub.sound.play('error'); this.render(); return; }
    if (b.dataset.reset != null) { M.resetMeta(this.save); this.o.persist(); this.render(); return; }
    if (b.dataset.hero) { const h = HEROES.find((x) => x.id === b.dataset.hero); if (!M.heroOpen(this.save, h)) { Hub.toast(T('Mở khi tới bản đồ ', 'Unlocks at map ') + L2(MAPS[CAMPAIGN[h.unlock]]), 1800); return; } this.save.hero = h.id; this.o.persist(); this.render(); }
  }
  maps() {
    const s = this.save;
    return '<div class="maps">' + CAMPAIGN.map((m, ci) => { const M0 = MAPS[m], open = M.mapOpen(s, m), st = M.mapStars(s, m);
      return '<button class="mc' + (open ? '' : ' lock') + '" data-map="' + m + '" aria-label="' + L2(M0) + '"><div class="ph" data-th="' + m + '"></div><div class="nm"><span>' + (ci + 1) + '. ' + L2(M0) + '</span></div>' +
        '<div class="ft"><span class="st">' + STAR(st) + '</span><span class="badge' + (s.hardWin[m] ? ' on' : '') + '">💀</span><span class="badge' + ((s.endless[m] || 0) >= 25 ? ' on' : '') + '">♾️ ' + (s.endless[m] || 0) + '</span><span style="margin-left:auto">' + M0.waves + T(' đợt', ' waves') + '</span></div></button>'; }).join('') + '</div>';
  }
  fillThumbs() {
    const q = [...this.el.querySelectorAll('[data-th]')]; let i = 0;
    const next = () => { if (i >= q.length || this.el.hidden) return; const ph = q[i++], m = +ph.dataset.th; let cv = this.thumbs.get(m);
      if (!cv) { cv = document.createElement('canvas'); const w = 320, h = 180, d = Math.min(2, devicePixelRatio || 1); cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'); c.scale(d, d); paintTerrain(c, { tr: false, s: w / MW, ox: 0, oy: (h - MH * w / MW) / 2, W: w, H: h }, m, { lite: true }); this.thumbs.set(m, cv); }
      ph.replaceWith(cv); setTimeout(next, 16); };
    setTimeout(next, 30);
  }
  meta() {
    const s = this.save;
    return '<p class="sub" style="margin:4px 2px 10px;font-weight:700">' + T('Dùng ⭐ kiếm được ở các bản đồ để nâng cấp vĩnh viễn. Có thể đặt lại miễn phí.', 'Spend ⭐ earned on maps for permanent upgrades. Reset any time for free.') + ' <b style="color:#ffe08a">' + T('Còn ', 'Available: ') + M.avail(s) + ' ⭐</b></p><div class="list">' +
      META.map((m) => { const r = M.rank(s, m.id), c = r < 3 ? META_COST[r] : 0, ok = r < 3 && M.avail(s) >= c;
        return '<div class="item pnl"><img alt="" src="' + metaIcon(m) + '"><div class="tx"><b>' + L2(m) + '</b><br>' + D2(m.d) + '<div class="pips">' + [0, 1, 2].map((i) => '<i class="' + (i < r ? 'on' : '') + '"></i>').join('') + '</div></div>' +
          (r < 3 ? '<button class="btn ' + (ok ? 'gold' : 'off') + '" data-buy="' + m.id + '">' + c + ' ⭐</button>' : '<span class="badge on">MAX</span>') + '</div>'; }).join('') +
      '</div><div class="foot"><button class="btn red" data-reset>' + T('↺ Đặt lại', '↺ Reset') + '</button></div>';
  }
  heroes() {
    const s = this.save;
    return '<div class="list">' + HEROES.map((h) => { const open = M.heroOpen(s, h), on = s.hero === h.id;
      return '<button class="item pnl hero' + (on ? ' on' : '') + '" data-hero="' + h.id + '" style="text-align:left' + (open ? '' : ';opacity:.5') + '"><img alt="" src="' + hIcon(h.id) + '"><div class="tx"><b>' + L2(h) + '</b> ' + (on ? '<span class="badge on">' + T('Đang chọn', 'Selected') + '</span>' : open ? '' : '🔒 ' + T('Mở ở ', 'Unlocks at ') + L2(MAPS[CAMPAIGN[h.unlock]])) + '<br>' +
        T('Máu ', 'HP ') + h.hp + ' · ' + T('Sát thương ', 'Damage ') + h.dmg + ' · ' + (h.ranged ? T('Tầm xa', 'Ranged') : T('Cận chiến, chặn quái', 'Melee, blocks foes')) + '<br><b style="font-size:inherit;color:#ffe08a">' + L2(h.sk) + '</b>: ' + D2(h.sk.d) + ' (' + h.sk.cd + 's)</div></button>'; }).join('') + '</div>' +
      '<p class="sub" style="margin:10px 2px;font-weight:700">' + T('Chạm anh hùng rồi chạm bản đồ để di chuyển. Anh hùng lên cấp trong trận (tối đa 5).', 'Tap the hero, then tap the map to move. Heroes level up during battle (max 5).') + '</p>';
  }
  codex() {
    const s = this.save, r = M.reach(s);
    let h = '<h4 class="h4">' + T('Tháp', 'Towers') + '</h4><div class="list">';
    TOWERS.forEach((t, i) => { const open = t.unlock <= r; h += '<div class="item pnl"><img alt="" src="' + tIcon(i, 3) + '"><div class="tx"><b>' + L2(t) + '</b> ' + (open ? '' : '🔒') + ' <span class="res">' + D2(DMG[t.dt]) + '</span>' + (t.air ? '<span class="res s">' + T('Bắn quái bay', 'Hits flyers') + '</span>' : '') + '<br>' + D2(t.d) + '<br>' + t.br.map((b) => '⟡ <b style="font-size:inherit">' + L2(b) + '</b>: ' + D2(b.d)).join('<br>') + '</div></div>'; });
    h += '</div><h4 class="h4">' + T('Quái', 'Monsters') + '</h4><div class="list">';
    for (const [k, e] of Object.entries(ENEMIES)) h += '<div class="item pnl"><img alt="" src="' + eIcon(k) + '"><div class="tx"><b>' + L2(e) + '</b>' + (e.boss ? ' 👑' : '') + (e.fly ? ' 🪽' : '') + '<br>' + T('Máu ', 'HP ') + e.hp + ' · ' + T('Tốc độ ', 'Speed ') + e.sp + ' · ' + T('Mất ', 'Costs ') + e.l + ' ❤️<br>' + resTxt(e.res) + (e.heal ? '<span class="res s">' + T('Hồi máu đồng đội', 'Heals allies') + '</span>' : '') + (e.ward ? '<span class="res s">' + T('Tạo khiên', 'Shields allies') + '</span>' : '') + (e.split ? '<span class="res">' + T('Tách đôi khi chết', 'Splits on death') + '</span>' : '') + (e.burrow ? '<span class="res">' + T('Độn thổ', 'Burrows') + '</span>' : '') + (e.noSlow ? '<span class="res">' + T('Miễn làm chậm', 'Slow immune') + '</span>' : '') + (e.boom ? '<span class="res">' + T('Nổ khi chết', 'Explodes') + '</span>' : '') + (e.quake ? '<span class="res">' + T('Làm choáng tháp', 'Stuns towers') + '</span>' : '') + (e.summon ? '<span class="res">' + T('Triệu hồi', 'Summons') + '</span>' : '') + (e.breath ? '<span class="res">' + T('Phun lửa', 'Fire breath') + '</span>' : '') + '</div></div>';
    return h + '</div>';
  }
  openSheet(m) {
    this.closeSheet(); const s = this.save, M0 = MAPS[m], ci = campaignIndex(m), b = s.best[m] || [0, 0, 0];
    let diff = Math.min(2, Hub.get('diff', 1)), endless = false;
    const el = document.createElement('div'); el.className = 'sheet'; this.sheetEl = el;
    const draw = () => { el.innerHTML = '<div class="pnl" role="dialog" aria-label="' + L2(M0) + '"><h2>' + (ci + 1) + '. ' + L2(M0) + '<button class="btn ghost" data-x style="margin-left:auto;min-width:44px">✕</button></h2>' +
      '<div class="sub">' + M0.waves + T(' đợt · ', ' waves · ') + M0.paths.length + T(' lối vào · trùm: ', ' entrance(s) · boss: ') + L2(ENEMIES[M0.boss]) + '</div><div class="pool">' + M0.pool.concat([M0.boss]).map((e) => '<img alt="' + L2(ENEMIES[e]) + '" title="' + L2(ENEMIES[e]) + '" src="' + eIcon(e) + '">').join('') + '</div>' +
      '<div class="diffs">' + DIFFS.map((d, i) => '<button data-d="' + i + '" aria-pressed="' + (!endless && diff === i) + '">' + L2(d) + '<span style="color:#f2c14e">' + '★'.repeat(b[i] || 0) + '<span style="opacity:.3">' + '★'.repeat(3 - (b[i] || 0)) + '</span></span><small>' + d.lives + ' ❤️ · ' + T('máu quái ', 'foe HP ') + '×' + d.hp + '</small></button>').join('') + '</div>' +
      (M.endlessOpen(s, m) ? '<button class="btn ' + (endless ? 'gold' : 'ghost') + '" data-e>♾️ ' + T('Vô tận', 'Endless') + ' · ' + T('kỷ lục đợt ', 'best wave ') + (s.endless[m] || 0) + '</button>' : '<div class="sub">♾️ ' + T('Thắng bản đồ này để mở chế độ Vô tận.', 'Win this map to unlock Endless.') + '</div>') +
      '<div class="sub">' + T('Anh hùng: ', 'Hero: ') + '<b>' + L2(HEROES.find((h) => h.id === s.hero)) + '</b> · ' + T('Tháp mở: ', 'Towers: ') + TOWERS.filter((t) => t.unlock <= M.reach(s)).length + '/' + TOWERS.length + '</div>' +
      '<button class="btn green" data-go style="min-height:calc(56px * var(--k));font-size:calc(19px * var(--k))">▶ ' + T('Vào trận', 'Play') + '</button></div>'; };
    draw(); this.el.appendChild(el);
    el.onclick = (e) => { e.stopPropagation(); const t = e.target; if (t === el || t.closest('[data-x]')) { Hub.sound.play('click'); this.closeSheet(); return; }
      const d = t.closest('[data-d]'); if (d) { diff = +d.dataset.d; endless = false; Hub.set('diff', diff); Hub.sound.play('click'); draw(); return; }
      if (t.closest('[data-e]')) { endless = !endless; Hub.sound.play('click'); draw(); return; }
      if (t.closest('[data-go]')) { this.closeSheet(); this.o.play({ map: m, diff, endless }); } };
    const go = el.querySelector('[data-go]'); if (go) go.focus({ preventScroll: true });
  }
  closeSheet() { if (this.sheetEl) { this.sheetEl.remove(); this.sheetEl = null; } }
}
function metaIcon(m) {
  const map = { archer: 0, cannon: 1, mage: 2, frost: 3, barracks: 4, venom: 6 };
  if (m.ic in map) return tIcon(map[m.ic], 2);
  if (m.ic === 'meteor' || m.ic === 'reinf') return pIcon(m.ic);
  if (m.ic === 'hero') return hIcon('knight');
  return icon('mi' + m.ic, () => iconCanvas((x) => {
    if (m.ic === 'coin') { ball(x, 0.5, 0.52, 0.34, '#f6c945'); x.strokeStyle = '#c98a1e'; x.lineWidth = 0.05; x.beginPath(); x.arc(0.5, 0.52, 0.22, 0, 7); x.stroke(); }
    else if (m.ic === 'heart') { x.fillStyle = '#ff5a7a'; x.beginPath(); x.moveTo(0.5, 0.85); x.bezierCurveTo(0.05, 0.55, 0.15, 0.12, 0.5, 0.32); x.bezierCurveTo(0.85, 0.12, 0.95, 0.55, 0.5, 0.85); x.fill(); x.strokeStyle = '#a8203a'; x.lineWidth = 0.04; x.stroke(); }
    else if (m.ic === 'hammer') { blade(x, 0.3, 0.85, 0.62, 0.35, 0.08, '#8a5a2a'); x.save(); x.translate(0.62, 0.32); x.rotate(-0.98); x.fillStyle = '#9aa0b8'; x.fillRect(-0.22, -0.1, 0.44, 0.2); x.restore(); }
  }, 96));
}
