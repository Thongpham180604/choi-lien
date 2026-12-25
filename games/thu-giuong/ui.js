// Bed War – màn hình menu, thiết lập trận, cửa hàng, nâng cấp đội, tạm dừng, cài đặt, hồ sơ
import { SHOP, SHOP_CATS, ITEMS, UPGRADES, TRAPS, TRAP_COST, RES, THEMES, TEAMS, TOOL_TIERS } from './data.js';
import { itemIcon, SKINS, warmIcons } from './atlas.js';
import { DIFF } from './ai.js';
import { CAMPAIGN, COURSES, dailyCfg, MODS, RULES, ruleOf } from './modes.js';
import { AURAS, KILLFX, xpNeed, nextUnlock, addXp, unlockedAt, rankOf, RANKS, TITLES, BEDFX, DANCES, missionsToday, claimMission, missionText, isOpen, howText, howProg, trackMissions, rpDelta, mvpScore, newlyOpen } from './prog.js';
import { drawPreview } from './draw.js';
import * as Audio from './audio.js';
import { resIcon, ICO, uiK } from './hud.js';
import { ic, rankBadge, MISSION_IC, RULE_IC, FX_IC, medal } from './icons.js'; // [w38]
import { ctlK, setCtlK } from './input.js';
import { ACTIONS, GROUPS, resolveKeys, assignKey, diffKeys, keyName, DEFAULT_KEYS } from './keys.js'; // [keys]
const Hub = window.Hub; const T = (vi, en) => Hub.t(vi, en);
const L = (o) => T(o.vi, o.en);
// [w31] khoá ngày (giờ máy) cho nhiệm vụ ngày; tên người chơi lấy từ cài đặt chung của Hub
const xpBetween = (l0, x0, l1, x1) => { let s = 0; for (let l = l0; l < l1; l++) s += xpNeed(l); return s - x0 + x1; };
export const dayKey = () => { try { if (Hub.daily && Hub.daily.key) return String(Hub.daily.key); } catch (e) { /* */ } const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const playerName = () => { try { const n = window.HubCore && window.HubCore.settings().name; if (n) return String(n).slice(0, 16); } catch (e) { /* */ } return T('Chiến binh', 'Warrior'); };
// [glue] danh hiệu nhỏ cạnh tên (bảng người chơi, phòng online, kết quả) – bỏ qua 'Tân binh'
const ttl = (id) => { const t = id && id !== 'rookie' && TITLES.find((x) => x.id === id); return t ? `<small class="ttl">${String(T(t.vi, t.en)).replace(/[&<>"]/g, '')}</small>` : ''; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// [lobby] chế độ chơi nhanh quen thuộc của thể loại (số đội × người mỗi đội; máy lấp chỗ trống)
export const PLAY_MODES = [
  { id: 'solo', vi: 'Đơn', en: 'Solo', teams: 8, size: 1 },
  { id: 'duo', vi: 'Đôi', en: 'Doubles', teams: 8, size: 2 },
  { id: 'trio', vi: '3v3v3v3', en: '3v3v3v3', teams: 4, size: 3 },
  { id: 'quad', vi: '4v4v4v4', en: '4v4v4v4', teams: 4, size: 4 },
  { id: 'duel', vi: '1 đấu 1', en: '1v1', teams: 2, size: 1 },
];
export const modeOf = (q) => PLAY_MODES.find((m) => m.teams === q.teams && m.size === q.size) || null;

// [w38] canvas đúng mật độ điểm ảnh: đặt cỡ bộ đệm = cỡ hiển thị × devicePixelRatio (tối đa 3) → ảnh nhân vật sắc nét, không bị kéo giãn
const fitCv = (cv) => { const r = cv.getBoundingClientRect(); const rot = window.TGOrient && window.TGOrient.rot; const w = rot ? r.height : r.width, h = rot ? r.width : r.height; if (w < 2 || h < 2) return; const d = Math.min(3, window.devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(h * d); };
export class UI {
  constructor(root, app) { this.root = root; this.app = app; this.layer = document.createElement('div'); this.layer.className = 'menus'; root.appendChild(this.layer); this.qs = app.prof.quick || { teams: 2, size: 1, diff: 1, theme: -1 };
    this.applyScale(); addEventListener('resize', () => this.applyScale()); if (window.TGOrient) window.TGOrient.onChange(() => this.applyScale());
    // [w31] màn kết thúc riêng cho trận đấu: chặn Hub.gameOver (bài bắc cầu, lỗi… vẫn dùng thẻ của Hub)
    // [w38] thẻ tạm dừng (main.js dựng) → thay emoji đầu nút bằng bộ biểu tượng SVG chung, không đổi hành vi
    try { const PI = { res: 'play', re: 'again', set: 'gear', help: 'help', menu: 'home', leave: 'door', exit: 'exit' }; const fix = (el) => { if (el.dataset.i8) return; el.dataset.i8 = '1'; const h = el.querySelector('h2'); if (h) { const t = h.textContent.replace(/^[^\p{L}\p{N}]+/u, ''); h.innerHTML = ic(this.app.net ? 'globe' : 'pause') + ' ' + esc(t); } el.querySelectorAll('button[data-a]').forEach((b) => { const k = PI[b.dataset.a]; if (!k) return; const t = b.textContent.replace(/^[^\p{L}\p{N}]+/u, ''); b.innerHTML = ic(k) + '<span>' + esc(t) + '</span>'; }); };
      new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains('pause')) fix(n); }).observe(root, { childList: true }); } catch (e) { /* */ }
    const hg = Hub.gameOver; if (typeof hg === 'function' && !hg.w31) { const self = this; const f = function (o) { if (self.wantEnd(o)) { try { return self.matchEnd(o); } catch (e) { console.error(e); } } return hg.call(Hub, o); }; f.w31 = true; Hub.gameOver = f; } }
  // [ui] --m cho menu/tạm dừng theo cỡ màn hình × cài đặt "Cỡ giao diện"; báo cho phần cảm ứng
  // [w38] thêm bộ số nguyên (px chẵn) cho lớp giao diện mới: khoảng cách --s*, cỡ chữ --f*, chiều cao nút --h* (≥ 44 px), bo góc --r*
  applyScale() {
    const O = window.TGOrient || { w: innerWidth, h: innerHeight }; const k = uiK(this.app.prof.set);
    const m = Math.max(0.9, Math.min(2, Math.min(O.w / 1100, O.h / 620))) * k; const ds = document.documentElement.style; ds.setProperty('--m', m.toFixed(3) + 'px');
    const q = Math.max(0.84, Math.min(1.6, Math.min(O.w / 1120, O.h / 650))) * k; const R = (n, mn = 0) => Math.max(mn, Math.round(n * q)) + 'px'; ds.setProperty('--q', q.toFixed(3));
    for (const n of [2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 40]) ds.setProperty('--s' + n, R(n, n >= 8 ? 6 : 1));
    for (const n of [11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 40, 48]) ds.setProperty('--f' + n, R(n, n <= 13 ? 11 : 12));
    for (const n of [36, 44, 48, 56, 64, 72]) ds.setProperty('--h' + n, R(n, Math.min(n, 44)));
    for (const n of [6, 8, 10, 12, 16, 20]) ds.setProperty('--r' + n, R(n, 4));
    const de = document.documentElement; de.classList.toggle('short', O.h < 470); de.classList.toggle('tiny', O.h < 360); de.classList.toggle('narrow', O.w < 760);
    const inp = this.app.input; if (inp && inp.uiK !== k) { inp.uiK = k; inp.layoutTouch(); }
  }
  clear() { if (this.app.prof && this.app.state !== 'match') this.snap(); this.keysOff(); this.layer.innerHTML = ''; this.layer.className = 'menus'; this._map = null; }
  click() { this.app.sfx('click'); }
  screen(cls, html) { this.keysOff(); this.layer.className = 'menus on ' + cls + (/\b(panel|end31)\b/.test(cls) ? ' p8' : ''); this.layer.innerHTML = html; this.layer.scrollTop = 0; return this.layer; }
  // [fix] một trình nghe duy nhất cho lớp menu, bảng hành động của màn hình đang mở thay thế bảng cũ
  // (trước đây mỗi màn hình gắn thêm một trình nghe → bấm "Vào trận" sau khi đã xem Chiến dịch gọi cả hai hành động)
  bind(box, map) { if (box !== this.layer) { box.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; this.click(); const f = map[b.dataset.a]; if (f) f(b.dataset.v, b); }); return; }
    this._map = map; if (this._bound) return; this._bound = true;
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || !this._map) return; const f = this._map[b.dataset.a]; if (!f) return; this.click(); f(b.dataset.v, b); }); }
  // ---------- menu chính / sảnh ----------
  // [w43] sảnh kiểu game hiện đại: cảnh 3D thật toàn màn hình (nhân vật của bạn đứng cạnh giường đội – main.js lobbyScene/heroCam),
  // giao diện nổi tối giản: thanh trên mảnh (hồ sơ · hạng · cài đặt) · menu dọc bên trái (chữ + biểu tượng; điện thoại: cột biểu tượng)
  // · nhiệm vụ thu gọn được · nút CHƠI lớn góc phải dưới + thẻ chọn trận (chế độ · bản đồ · máy) mở bảng trượt từ phải
  main() {
    this.applyScale();
    const a = this.app, p = a.prof; const need = xpNeed(p.level); const q = this.qs;
    const net = !!(Hub.net && Hub.net.supported); // [online]
    const md = modeOf(q); const th = q.theme >= 0 ? THEMES[q.theme] : null;
    const rk = rankOf(p.rp || 0); const ti = TITLES.find((t) => t.id === p.title) || TITLES[0];
    const ms = missionsToday(p, dayKey()); const ready = ms.filter((x) => x.s.p >= x.m.n && !x.s.c).length; const done = ms.filter((x) => x.s.p >= x.m.n).length;
    const nm = esc(playerName()); const stars = Object.values(p.camp).reduce((s, v) => s + v, 0);
    const rkName = `${esc(L(rk.r))}${rk.top && rk.div === 2 ? '' : ' ' + rk.roman}`;
    const fw = p.fw === dayKey(); const dDone = !!p.daily[Hub.daily.key]; const nu = nextUnlock(p.level);
    const was = this.layer.classList.contains('main'); const lp = !!this._lp; const lpIn = lp && !this._lpWas; this._lpWas = lp;
    const qo = this._qo != null ? this._qo : ready > 0 && !document.documentElement.classList.contains('short'); // gọn mặc định; mở sẵn khi có thưởng chờ nhận
    const sc0 = this.layer.querySelector('.l9-pb'); const pScroll = sc0 ? sc0.scrollTop : 0;
    const modeName = md ? L(md) : T('Tuỳ chỉnh', 'Custom'); const mapName = th ? L(th) : T('Ngẫu nhiên', 'Random');
    const nav = (act, icon, title, sub, cls = '') => `<button class="l9-nv ${cls}" data-a="${act}" aria-label="${title}" title="${title}"><span class="l9-ni">${ic(icon)}</span><span class="l9-nt"><b>${title}</b><small>${sub}</small></span></button>`;
    const thumb = (t) => t ? `<img src="maps/${t.id}.webp" alt="" decoding="async" draggable="false">` : `<span class="l9-rnd">${ic('dice')}</span>`;
    const box = this.screen('main w43' + (was ? '' : ' l9-intro') + (lp ? ' l9-lp' : ''), `
      <div class="l9">
      <div class="l9-scrim" aria-hidden="true"></div>
      <header class="l9-top">
        <div class="l9-logo" aria-label="Bed War: ${T('Đại Chiến Khối', 'Block Battle')}"><b>BED WAR</b><small>${T('ĐẠI CHIẾN KHỐI', 'BLOCK BATTLE')}</small></div>
        <div class="l9-tr">
          <button class="l9-chip l9-pc" data-a="road" aria-label="${T('Cấp', 'Level')} ${p.level} · ${T('Đường thưởng cấp độ', 'Level rewards')}"><span class="l9-lv" style="--k:${Math.round(p.xp / need * 100)}"><b>${p.level}</b></span><span class="l9-ct"><b>${nm}</b><small>${p.xp}/${need} XP</small></span></button>
          <button class="l9-chip l9-rk" data-a="rank" style="--rc:${rk.r.col}" aria-label="${T('Hạng', 'Rank')} ${rkName}">${rankBadge(rk.r.col, rk.t, rk.roman)}<span class="l9-ct"><b>${rkName}</b><small>${rk.rp} RP</small></span></button>
          <span class="l9-sep" aria-hidden="true"></span>
          <button class="l9-ib" data-a="ach" aria-label="${T('Thành tích', 'Achievements')}" title="${T('Thành tích', 'Achievements')}">${ic('trophy')}</button><button class="l9-ib" data-a="set" aria-label="${T('Cài đặt', 'Settings')}" title="${T('Cài đặt', 'Settings')}">${ic('gear')}</button><button class="l9-ib" data-a="help" aria-label="${T('Hướng dẫn', 'How to play')}" title="${T('Hướng dẫn', 'How to play')}">${ic('help')}</button>${Hub.inFrame ? `<button class="l9-ib" data-a="exit" aria-label="${T('Thoát game', 'Exit game')}" title="${T('Thoát game', 'Exit game')}">${ic('exit')}</button>` : ''}
        </div>
      </header>
      <nav class="l9-nav" aria-label="${T('Chế độ chơi', 'Game modes')}">
        ${net ? nav('online', 'globe', T('Chơi online', 'Play online'), T('Cùng bạn bè · 2–8 người', 'With friends · 2–8 players'), 'l9-on') : ''}
        ${nav('camp', 'flag', T('Chiến dịch', 'Campaign'), `${stars}/${CAMPAIGN.length * 3} ★`)}
        ${nav('two', 'users', T('2 người', '2 players'), T('Chia đôi màn hình', 'Split screen'))}
        ${nav('prac', 'target', T('Luyện tập', 'Practice'), T('Bắc cầu · sân tập', 'Bridging · arena'))}
        ${nav('daily', 'calendar', T('Thử thách ngày', 'Daily challenge'), dDone ? T('Đã xong hôm nay', 'Done today') : T('×2 XP hôm nay', '×2 XP today'), dDone ? '' : 'l9-dot')}
        <i class="l9-div" aria-hidden="true"></i>
        ${nav('locker', 'shirt', T('Tủ đồ', 'Locker'), nu ? `${T('Tiếp', 'Next')}: ${esc(L(nu))} · ${T('cấp', 'lv')} ${nu.lvl}` : T('Trang phục, hiệu ứng', 'Outfits, effects'))}
        ${nav('prof', 'chart', T('Hồ sơ & hạng', 'Profile & rank'), `${p.stats.matches} ${T('trận', 'matches')} · ${p.stats.wins} ${T('thắng', 'wins')}`)}
      </nav>
      <aside class="l9-q${qo ? ' open' : ''}${ready ? ' ready' : ''}">
        <button class="l9-qh" data-a="qt" aria-expanded="${qo}"><span class="l9-qi">${ic('list')}</span><b>${T('Nhiệm vụ hôm nay', 'Daily missions')}</b><em class="${ready ? 'rd' : ''}">${ready ? ready + ' ' + T('nhận', 'claim') : done + '/' + ms.length}</em>${ic('chevR', 'l9-qc')}<i class="l9-bar l9-qb"><u style="width:${Math.round(ms.reduce((t, x) => t + Math.min(1, x.s.p / x.m.n), 0) / Math.max(1, ms.length) * 100)}%"></u></i></button>
        <div class="l9-ql">
          ${ms.map(({ s, m }) => { const ok = s.p >= m.n; return `<div class="l9-mr${ok ? ' ok' : ''}${s.c ? ' got' : ''}"><span class="l9-mi">${ic(s.c ? 'check' : MISSION_IC[m.k] || 'star')}</span><span class="l9-mt"><b>${esc(missionText(m, T))}</b><i class="l9-bar"><u style="width:${Math.round(Math.min(1, s.p / m.n) * 100)}%"></u></i></span>${s.c ? `<span class="l9-mp"><small>${T('Đã nhận', 'Claimed')}</small></span>` : ok ? `<button class="l9-claim" data-a="claim" data-v="${m.id}">${T('Nhận', 'Claim')} <small>+${m.xp}</small></button>` : `<span class="l9-mp"><b>${Math.min(s.p, m.n)}/${m.n}</b><small>+${m.xp} XP</small></span>`}</div>`; }).join('')}
          <div class="l9-fw${fw ? ' got' : ''}">${ic(fw ? 'check' : 'sun')}<span>${fw ? T('Đã thắng trận đầu hôm nay', 'First win of the day done') : T('Thắng trận đầu trong ngày', 'First win of the day')}</span>${fw ? '' : '<b>+50 XP</b>'}</div>
        </div>
      </aside>
      <button class="l9-name" data-a="locker" aria-label="${T('Tủ đồ', 'Locker')}"><b>${nm}</b><small>${esc(L(ti))} · ${T('Đổi trang phục', 'Change outfit')}</small></button>
      <div class="l9-play">
        <button class="l9-sel" data-a="lp" aria-expanded="${lp}" aria-label="${T('Chọn trận', 'Match setup')}: ${esc(modeName)} · ${esc(mapName)} · ${esc(L(DIFF[q.diff] || DIFF[1]))}">
          <span class="l9-th">${thumb(th)}</span>
          <span class="l9-st"><small>${q.teams} ${T('đội', 'teams')} × ${q.size}</small><b>${esc(modeName)}</b><em>${esc(mapName)} · ${esc(L(DIFF[q.diff] || DIFF[1]))}</em></span>
          <span class="l9-ch">${ic('sliders')}</span>
        </button>
        <button class="l9-go" data-a="play">${ic('play')}<span>${T('CHƠI', 'PLAY')}</span></button>
      </div>
      <div class="l9-veil" data-a="lpx" aria-hidden="true"></div>
      <section class="l9-panel${lpIn ? ' in' : ''}" role="dialog" aria-modal="false" aria-label="${T('Chọn trận', 'Match setup')}"${lp ? '' : ' inert'}>
        <header class="l9-ph"><h3>${T('Chọn trận', 'Match setup')}</h3><button class="l9-x" data-a="lpx" aria-label="${T('Đóng', 'Close')}">${ic('close')}</button></header>
        <div class="l9-pb">
          <h4>${T('Chế độ', 'Mode')}</h4>
          <div class="l9-modes" role="radiogroup" aria-label="${T('Chế độ', 'Mode')}">${PLAY_MODES.map((m) => `<button data-a="mode" data-v="${m.id}" role="radio" aria-checked="${md === m}"><b>${esc(L(m))}</b><small>${m.teams} ${T('đội', 'teams')} × ${m.size}</small></button>`).join('')}${md ? '' : `<button data-a="quick" role="radio" aria-checked="true"><b>${T('Tuỳ chỉnh', 'Custom')}</b><small>${q.teams} ${T('đội', 'teams')} × ${q.size}</small></button>`}</div>
          <h4>${T('Độ khó máy', 'Bot difficulty')}</h4>
          <div class="l9-seg" role="radiogroup" aria-label="${T('Độ khó máy', 'Bot difficulty')}">${DIFF.map((d, i) => `<button data-a="diff" data-v="${i}" role="radio" aria-checked="${q.diff === i}">${esc(L(d))}</button>`).join('')}</div>
          <h4>${T('Bản đồ', 'Map')} <small>${q.theme + 2}/${THEMES.length + 1}</small></h4>
          <div class="l9-maps" role="radiogroup" aria-label="${T('Bản đồ', 'Map')}">${[-1].concat(THEMES.map((t, i) => i)).map((i) => { const t = i >= 0 ? THEMES[i] : null; return `<button data-a="mapv" data-v="${i}" role="radio" aria-checked="${q.theme === i}"><span class="l9-th">${thumb(t)}</span><b>${esc(t ? L(t) : T('Ngẫu nhiên', 'Random'))}</b></button>`; }).join('')}</div>
        </div>
        <footer class="l9-pf"><button class="l9-adv" data-a="quick">${ic('sliders')}<span>${T('Tuỳ chỉnh nâng cao', 'Advanced setup')}</span></button><button class="l9-go sm" data-a="play">${ic('play')}<span>${T('CHƠI', 'PLAY')}</span></button></footer>
      </section>
      </div>`);
    const re = () => { a.prof.quick = q; this.main(); };
    const lpSet = (v) => { this._lp = v; this.main(); if (v) { const f = this.layer.querySelector('.l9-modes [aria-checked="true"]'); if (f) f.focus({ preventScroll: true }); } else { const f = this.layer.querySelector('.l9-sel'); if (f) f.focus({ preventScroll: true }); } };
    this.bind(box, { quick: () => { this._lp = false; this.quick(); }, camp: () => this.camp(), two: () => this.two(), prac: () => this.prac(), daily: () => this.daily(), prof: () => this.profile('rank'), ach: () => this.profile('ach'), locker: () => this.profile('look'), road: () => this.profile('road'), rank: () => this.profile('rank'), set: () => this.settings(() => this.main()), help: () => a.showHelp(), online: () => a.openOnline(), exit: () => { try { Hub.exit(); } catch (e) { /* */ } },
      lp: () => lpSet(!this._lp), lpx: () => lpSet(false), qt: () => { this._qo = !qo; this.main(); },
      mode: (v) => { const m = PLAY_MODES.find((x) => x.id === v); if (m) { q.teams = m.teams; q.size = m.size; } re(); },
      mapv: (v) => { q.theme = +v; re(); },
      map: (v) => { const n = THEMES.length + 1; q.theme = ((q.theme + 1 + (+v) + n) % n) - 1; re(); },
      diff: (v) => { q.diff = +v; re(); }, play: () => { this._lp = false; a.startQuick(q); },
      claim: (v, b) => this.claim(v, b) });
    const sc = box.querySelector('.l9-pb'); if (sc && lp && !lpIn) sc.scrollTop = pScroll;
    // Esc đóng bảng chọn trận · phím ← → đổi bản đồ khi bảng mở
    const kd = (e) => { if (!this.layer.classList.contains('main') || document.querySelector('.wel')) return; if (e.key === 'Escape' && this._lp) { e.preventDefault(); e.stopPropagation(); lpSet(false); } };
    addEventListener('keydown', kd, true); this._kOff = () => removeEventListener('keydown', kd, true);
    if (a.hero) a.hero.spin = 0; if (a.heroLook) a.heroLook();
    if (!p.seen.tut && !p.stats.matches && !p.camp.c1) this.welcome();
  }
  // [w31] nhận thưởng nhiệm vụ: +XP bay lên, có thể lên cấp → báo đồ mới mở
  claim(id, b) {
    const a = this.app, p = a.prof; const lv0 = p.level; const xp = claimMission(p, dayKey(), id); if (!xp) return;
    const ups = addXp(p, xp); a.saveProf(); Audio.play('claim');
    const r = b && b.getBoundingClientRect(); const fl = document.createElement('div'); fl.className = 'xpfly'; fl.textContent = '+' + xp + ' XP';
    if (r) { const [x, y] = window.TGOrient ? window.TGOrient.toLocal(r.left + r.width / 2, r.top) : [r.left, r.top]; fl.style.left = x + 'px'; fl.style.top = y + 'px'; }
    this.root.appendChild(fl); setTimeout(() => fl.remove(), 1200);
    if (ups) { Audio.play('levelup'); const got = []; for (let lv = lv0 + 1; lv <= p.level; lv++) for (const [, o] of unlockedAt(lv)) got.push(L(o)); Hub.toast(T('Lên cấp', 'Level up') + ' ' + p.level + (got.length ? ' · ' + T('Mở khoá', 'Unlocked') + ': ' + got.join(', ') : '')); }
    setTimeout(() => { if (this.layer.classList.contains('main')) this.main(); }, 380);
  }
  // [w31] nhân vật xoay tròn: vẽ trước các góc (mỗi khung hình một góc, không khựng), sau đó chỉ chép ảnh; kéo để xoay tay
  // [w38] canvas đo theo cỡ CSS thật × mật độ điểm ảnh (sắc nét trên màn Retina), khung hẹp đúng tỉ lệ nhân vật (đỡ tốn bộ nhớ), đổi cỡ → vẽ lại
  turntable(cv, skin, tone) {
    if (!cv) return; const a = this.app, p = a.prof; skin = skin || p.skin; tone = tone == null ? p.tone : tone;
    const N = 20; const ctx = cv.getContext('2d'); let F = [], key = '', i = 0, drag = null, last = 0, W = 0, H = 0;
    const fit = () => { const host = cv.parentNode; if (!host) return false; const r = host.getBoundingClientRect(); if (r.width < 8 || r.height < 8) return false;
      const rot = window.TGOrient && window.TGOrient.rot; const cw = rot ? r.height : r.width, ch = rot ? r.width : r.height; // xoay 90° → đo theo trục cục bộ
      const hh = Math.floor(ch), ww = Math.min(Math.floor(cw), Math.round(hh * 0.62)); const dpr = Math.min(window.devicePixelRatio || 1, 3); const k = Math.min(dpr, 640 / Math.max(1, hh));
      const pw = Math.max(1, Math.round(ww * k)), ph = Math.max(1, Math.round(hh * k)); cv.style.width = ww + 'px'; cv.style.height = hh + 'px';
      const nk = skin + ':' + tone + ':' + pw + 'x' + ph; if (nk === key) return true; key = nk; W = cv.width = pw; H = cv.height = ph;
      const c0 = this._tt && this._tt.key === nk ? this._tt.f : null; F = c0 || []; this._tt = { key: nk, f: F }; draw(make(i)); return true; };
    const make = (k) => { if (F[k]) return F[k]; const c = document.createElement('canvas'); c.width = W; c.height = H; drawPreview(c, skin, tone, 1, 0, -0.5 + Math.sin(k / N * Math.PI * 2) * 0.62); F[k] = c; return c; };
    const draw = (f) => { ctx.clearRect(0, 0, W, H); ctx.drawImage(f, 0, 0); };
    const ro = window.ResizeObserver ? new ResizeObserver(() => { if (!cv.isConnected) { ro.disconnect(); return; } fit(); }) : null; if (ro && cv.parentNode) ro.observe(cv.parentNode);
    requestAnimationFrame(() => fit());
    const tick = (now) => {
      if (!cv.isConnected) { if (ro) ro.disconnect(); return; } requestAnimationFrame(tick); if (!W) return;
      if ((F.length < N || F.includes(undefined)) && !this._ttIdle) { this._ttIdle = 1; const ric = window.requestIdleCallback || ((f) => setTimeout(f, 60)); ric((dl) => { this._ttIdle = 0; if (!cv.isConnected) return; let n = 0; for (let k = 0; k < N && n < 3; k++) if (!F[k]) { make(k); n++; if (!dl || !dl.timeRemaining || dl.timeRemaining() < 6) break; } }, { timeout: 250 }); } // vẽ góc còn thiếu lúc rảnh
      if (drag || now - last < 110 || Hub.reducedMotion) return; last = now;
      const ni = (i + 1) % N; if (!F[ni]) return; i = ni; draw(F[i]);
    };
    requestAnimationFrame(tick);
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, i, moved: false }; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* */ } });
    cv.addEventListener('pointermove', (e) => { if (!drag || !W) return; const [x] = window.TGOrient ? window.TGOrient.toLocal(e.clientX, e.clientY) : [e.clientX]; const [x0] = window.TGOrient ? window.TGOrient.toLocal(drag.x, drag.y) : [drag.x]; const d = x - x0; if (Math.abs(d) > 6) drag.moved = true; i = ((drag.i - Math.round(d / 12)) % N + N) % N; draw(make(i)); });
    const up = (e) => { if (drag && drag.moved) { e.stopPropagation(); cv.dataset.drag = '1'; setTimeout(() => { delete cv.dataset.drag; }, 50); } drag = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('click', (e) => { if (cv.dataset.drag) e.stopPropagation(); }, true);
  }
  // [w43] kéo ngang trong khung xem tủ đồ → xoay nhân vật 3D của sảnh (main.js cộng hero.spin vào hướng quay)
  spin3d(st) {
    const h = this.app.hero; if (!st || !h) return; let d = null; const X = (e) => (window.TGOrient ? window.TGOrient.toLocal(e.clientX, e.clientY)[0] : e.clientX);
    st.addEventListener('pointerdown', (e) => { d = { x: X(e), s: h.spin || 0, id: e.pointerId }; try { st.setPointerCapture(e.pointerId); } catch (er) { /* */ } });
    st.addEventListener('pointermove', (e) => { if (!d || e.pointerId !== d.id) return; h.spin = d.s + (X(e) - d.x) * 0.012; });
    const up = () => { d = null; }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  }
  // [w31] lần đầu vào game: mời học nhanh (nhiệm vụ 1 chiến dịch là bài hướng dẫn có từng bước)
  welcome() {
    const a = this.app, p = a.prof; const d = document.createElement('div'); d.className = 'wel';
    d.innerHTML = `<div class="welc"><div class="welh">${ic('hand')}</div><h2>${T('Chào chiến binh mới!', 'Welcome, new warrior!')}</h2><p>${T('Bảo vệ giường của đội, bắc cầu sang đảo địch và phá giường của chúng. Học nhanh trong 2 phút nhé?', 'Guard your team\'s bed, bridge to enemy islands and break their beds. Want a 2-minute lesson?')}</p><div class="welb"><button class="go" data-a="tut">${ic('cap')} ${T('Học chơi (2 phút)', 'Quick lesson (2 min)')}</button><button class="sb2" data-a="skip">${T('Bỏ qua, vào trận luôn', 'Skip, I know how')}</button></div></div>`;
    this.layer.appendChild(d);
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; e.stopPropagation(); this.click(); p.seen.tut = 1; a.saveProf(); d.remove(); if (b.dataset.a === 'tut') a.startCampaign(0); });
  }
  // ---------- [online] sảnh đội: chọn đội, chủ phòng chỉnh trận ----------
  onlineLobby(net) {
    if (!net || this.app.net !== net || net.state !== 'lobby') return;
    const lb = net.lb, c = lb.cfg, host = net.host, plan = net.plan(); const st = this.layer.classList.contains('online') ? this.layer.scrollTop : 0;
    const humans = lb.on.filter(Boolean).length; const size = plan.size;
    const nm = (s) => esc(net.names[s] || T('Người chơi', 'Player') + ' ' + (s + 1));
    const cards = [];
    for (let t = 0; t < c.teams; t++) {
      const tt = TEAMS[t]; const mem = []; let k = 0;
      lb.on.forEach((on, s) => { if (!on || plan.team[s] !== t) return; k++; mem.push(`<li class="${s === net.me ? 'me' : ''}${lb.pick[s] < 0 ? ' auto' : ''}">${s === 0 ? ic('crown', 'oc') + ' ' : ''}${nm(s)}${ttl((lb.prof[s] || {}).ti)}${s === net.me ? ' <em>' + T('bạn', 'you') + '</em>' : ''}${lb.pick[s] < 0 ? ' <i>' + T('tự chia', 'auto') + '</i>' : ''}</li>`); });
      for (; k < size; k++) mem.push(`<li class="bot">${ic('bot')} ${T('Máy', 'Bot')}</li>`);
      const mine = plan.team[net.me] === t;
      cards.push(`<button class="otm${mine ? ' mine' : ''}" data-a="team" data-v="${t}" style="--c:${tt.col}" aria-pressed="${lb.pick[net.me] === t}"><b>${T('Đội', 'Team')} ${esc(L(tt))}</b><ul>${mem.join('')}</ul>${mine ? '' : `<span class="ojoin">${T('Vào đội này', 'Join')}</span>`}</button>`);
    }
    const sum = `${c.teams} ${T('đội', 'teams')} · ${size} ${T('người/đội', 'per team')} · ${T('máy', 'bots')}: ${L(DIFF[c.diff])} · ${c.theme < 0 ? T('ngẫu nhiên', 'random') : esc(L(THEMES[c.theme]))}<span class="orule">${ic(RULE_IC[c.rule | 0] || 'star')} ${esc(L(ruleOf(c.rule)))}<small>${esc(T(...ruleOf(c.rule).d))}</small></span>`;
    const box = this.screen('panel online', `
      <div class="ph"><button class="back" data-a="leave" aria-label="${T('Rời phòng', 'Leave room')}">${ic('chevL')}</button><h2>${ic('globe')} ${T('Phòng', 'Room')} <span class="rcode">${esc(net.room.code)}</span></h2><span class="onum">${ic('users')} ${humans}</span></div>
      <p class="note">${host ? T('Bạn là chủ phòng. Mỗi người chọn đội (hoặc để tự chia), chỗ trống do máy chơi.', 'You are the host. Everyone picks a team (or stays on auto); empty slots are played by bots.') : T('Chọn đội của bạn – chủ phòng sẽ bắt đầu trận.', 'Pick your team – the host will start the match.')}</p>
      <div class="oteams" style="--n:${Math.min(4, c.teams)}">${cards.join('')}</div>
      <div class="seg oauto"><button data-a="team" data-v="-1" aria-pressed="${lb.pick[net.me] < 0}">${ic('dice')} ${T('Tự chia đội cho tôi', 'Auto-assign me')}</button>${host ? `<button data-a="auto">${ic('scale')} ${T('Chia đều tất cả', 'Balance everyone')}</button>` : ''}</div>
      ${host ? `<div class="form">
        <label>${T('Số đội', 'Teams')}</label>${this.seg('teams', [[2, '2'], [3, '3'], [4, '4'], [8, '8']], c.teams)}
        <label>${T('Người mỗi đội (máy lấp chỗ trống)', 'Players per team (bots fill gaps)')}</label>${this.seg('size', [[1, '1'], [2, '2'], [3, '3'], [4, '4']], c.size)}
        <label>${T('Độ khó máy', 'Bot difficulty')}</label>${this.seg('diff', DIFF.map((d, i) => [i, L(d)]), c.diff)}
        <label>${T('Luật chơi', 'Rules')}</label>${this.rulePick(c.rule | 0)}
        <label>${T('Bản đồ', 'Map')}</label>${this.mapPick(c.theme)}
      </div>` : `<p class="osum">${sum}</p>`}
      ${host ? `<div class="gobar"><button class="go" data-a="start">${ic('play')} ${T('Bắt đầu trận', 'Start match')}</button></div>` : `<div class="owait">${ic('hourglass')} ${T('Chờ chủ phòng bắt đầu…', 'Waiting for the host to start…')}</div>`}`);
    if (st) this.layer.scrollTop = st;
    this.bind(box, {
      leave: () => this.app.leaveOnline(), team: (v) => net.pickTeam(+v), auto: () => net.autoTeams(),
      seg: (v) => { const [k, val] = v.split(':'); net.setCfg(k, +val); }, start: () => net.start(),
    });
  }
  // ---------- [w31] màn kết thúc trận: MVP · chỉ số đếm lên · XP chạy thanh (lên cấp) · điểm hạng · nhiệm vụ · đồ mới mở ----------
  // main.js gọi Hub.gameOver(o) ở cuối results(); UI chặn lại với các trận đấu (không phải bài bắc cầu) để hiện màn riêng.
  snap() { const p = this.app.prof; this._snap = { level: p.level, xp: p.xp, rp: p.rp || 0, stats: Object.assign({}, p.stats) }; }
  wantEnd(o) { const a = this.app, d = a.def; return !!(d && a.game && a.humans && a.humans[0] && a.state === 'over' && ['quick', 'two', 'daily', 'camp', 'arena'].includes(d.kind) && o && !o.lower); }
  // dữ liệu thuần cho màn kết quả (cũng dùng cho online): cập nhật nhiệm vụ, thưởng thắng đầu ngày, RP, MVP – trả về tóm tắt
  settle(m) {
    const a = this.app, prof = a.prof, b0 = this._snap || { level: prof.level, xp: prof.xp, rp: prof.rp || 0, stats: Object.assign({}, prof.stats) }; this._snap = null;
    const day = dayKey(); const p = m.p; const out = { b0, xpMatch: 0, bonus: 0, drp: 0, ms: [], opened: [], mvp: null };
    const lv0 = b0.level, xp0 = b0.xp; out.xpMatch = xpBetween(lv0, xp0, prof.level, prof.xp);
    if (m.counts) {
      out.ms = trackMissions(prof, day, { played: 1, won: m.won ? 1 : 0, kills: p.kills | 0, finals: p.finals | 0, beds: p.beds | 0, placed: p.placed | 0, voids: p.voids | 0, flawless: m.won && !p.deaths ? 1 : 0, hardwin: m.won && (m.diff | 0) >= 2 ? 1 : 0 });
      if (m.won && prof.fw !== day) { prof.fw = day; out.bonus = 50; addXp(prof, 50); }
    }
    if (m.ranked) { out.drp = rpDelta(prof.rp || 0, m.rk); prof.rp = Math.max(0, (prof.rp || 0) + out.drp); }
    const all = (m.players || []).filter((q) => !q.dummy); const ms = (q) => mvpScore(q) + (q.team === m.winner ? 0.5 : 0) + (q.alive ? 0.1 : 0); out.mvp = all.reduce((b, q) => (!b || ms(q) > ms(b) ? q : b), null);
    if (out.mvp && out.mvp === p && mvpScore(p) > 0) prof.stats.mvps = (prof.stats.mvps || 0) + 1;
    out.opened = newlyOpen(b0, prof, Hub.unlocked() || {}); for (let lv = lv0 + 1; lv <= prof.level; lv++) for (const x of unlockedAt(lv)) out.opened.push(x);
    a.saveProf(); return out;
  }
  matchEnd(o) {
    const a = this.app, g = a.game, d = a.def, p = a.humans[0], prof = a.prof; const two = a.humans.length > 1;
    const nT = g.teams.filter(Boolean).length, place = g.rank(p.team); const won = !!o.won;
    const counts = d.kind !== 'arena'; const ranked = d.kind === 'quick' || d.kind === 'daily' || (d.kind === 'two' && d.mode === 'coop');
    const S = this.settle({ p, won, counts, ranked, diff: d.diff, players: g.players, winner: g.winner, rk: { won, diff: d.diff, nT, rank: place, kills: p.kills, finals: p.finals, beds: p.beds } });
    let rec = null; try { if (o.score != null && window.HubCore) rec = window.HubCore.saveScore('thu-giuong', o.mode || 'default', o.score, {}); } catch (e) { /* */ }
    const xpTotal = S.xpMatch + S.bonus;
    const tcol = TEAMS[g.winner] ? TEAMS[g.winner].col : '#ffd24a';
    const rows = g.players.filter((q) => !q.dummy).slice().sort((x, y) => mvpScore(y) - mvpScore(x)).slice(0, 8);
    if (!rows.includes(p)) rows[rows.length - 1] = p;
    const tile = (icon, v, k, cls = '') => `<div class="et ${cls}"><i>${icon}</i><b data-n="${v}">0</b><small>${k}</small></div>`;
    const mvp = S.mvp; const r0 = rankOf(S.b0.rp), r1 = rankOf(prof.rp || 0); const up = r1.t > r0.t || (r1.t === r0.t && r1.div > r0.div);
    const unl = S.opened.map(([k, o2]) => `<span class="unl"><i>${ic(k === 'skin' ? 'shirt' : k === 'aura' ? 'sparkle' : k === 'killfx' ? 'burst' : k === 'title' ? 'tag' : FX_IC[o2.id] || 'gift')}</i>${esc(L(o2))}</span>`).join('');
    const box = this.screen('end31' + (won ? ' won' : ' lost'), `
      ${won ? '<div class="conf" aria-hidden="true">' + Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.18}s;--c:${['#ffd24a', '#5ee9ff', '#ff6a8a', '#7dff8a', '#c99bff'][i % 5]};--r:${(i * 53) % 360}deg"></i>`).join('') + '</div>' : ''}
      <div class="ehead" style="--tc:${tcol}"><small>${esc(d.kind === 'camp' ? T('Nhiệm vụ', 'Mission') + ' ' + (d.ci + 1) : d.kind === 'daily' ? T('Thử thách ngày', 'Daily challenge') : T('Kết quả trận', 'Match result'))}${two ? '' : ' · ' + T('Hạng', 'Place') + ' ' + place + '/' + nT}</small><h1>${esc(o.title || (won ? T('CHIẾN THẮNG!', 'VICTORY!') : T('Thất bại', 'Defeat')))}</h1>${rec && rec.best ? `<span class="erec">${ic('star')} ${T('Kỷ lục mới', 'New best')}: ${o.score}</span>` : ''}</div>
      <div class="egrid">
        <section class="emvp">${mvp ? `<span class="mvpt">MVP</span><canvas class="mvpc" width="120" height="150"></canvas><b style="color:${TEAMS[mvp.team] ? TEAMS[mvp.team].col : '#fff'}">${esc(mvp.name)}${mvp === p ? ' <em>' + T('(bạn)', '(you)') + '</em>' : ''}</b><small>${ic('swords')} ${mvp.kills | 0} · ${ic('skull')} ${mvp.finals | 0} · ${ic('bed')} ${mvp.beds | 0}</small>` : ''}</section>
        <section class="emid">
          <div class="etiles">${tile(ic('swords'), p.kills | 0, T('Hạ gục', 'Kills'))}${tile(ic('skull'), p.finals | 0, T('Hạ gục cuối', 'Final kills'), 'f')}${tile(ic('bed'), p.beds | 0, T('Giường', 'Beds'), 'bd')}${tile(ic('cube'), p.placed | 0, T('Khối đặt', 'Placed'))}${tile(ic('cross'), p.deaths | 0, T('Chết', 'Deaths'), 'dd')}</div>
          <div class="exp"><span class="lvb"><b>${S.b0.level}</b></span><div><div class="exl"><b>+<span data-n="${xpTotal}">0</span> XP</b><small>${[T('Trận', 'Match') + ' +' + S.xpMatch, S.bonus ? T('Thắng đầu ngày', 'First win') + ' +' + S.bonus : '', d.kind === 'daily' ? T('Thử thách ×2', 'Daily ×2') : ''].filter(Boolean).join(' · ')}</small></div><i class="bar31"><u style="width:${Math.round(S.b0.xp / xpNeed(S.b0.level) * 100)}%"></u></i><small class="exn">${S.b0.xp}/${xpNeed(S.b0.level)}</small></div></div>
          ${ranked ? `<div class="erk${up ? ' up' : ''}" style="--rc:${r1.r.col}"><span>${rankBadge(r1.r.col, r1.t, r1.roman)}</span><div><b>${esc(L(r1.r))} ${r1.roman} <em class="${S.drp >= 0 ? 'pos' : 'neg'}">${S.drp >= 0 ? '+' : ''}${S.drp} RP</em></b><i class="bar31"><u style="width:${Math.round(r1.k * 100)}%"></u></i></div>${up ? `<strong>${T('LÊN HẠNG!', 'RANK UP!')}</strong>` : ''}</div>` : ''}
          ${S.ms.length ? `<div class="ems">${S.ms.map((m) => `<span>${ic('check')} ${esc(missionText(m, T))} <b>+${m.xp} XP</b></span>`).join('')}<small>${T('Vào sảnh để nhận thưởng', 'Claim them in the lobby')}</small></div>` : ''}
          ${unl ? `<div class="eunl"><b>${ic('gift')} ${T('Mở khoá mới', 'New unlocks')}</b>${unl}</div>` : ''}
        </section>
        <section class="etab"><table><thead><tr><th>${T('Người chơi', 'Player')}</th><th title="${T('Hạ gục', 'Kills')}">${ic('swords')}</th><th title="${T('Hạ gục cuối', 'Final kills')}">${ic('skull')}</th><th title="${T('Giường', 'Beds')}">${ic('bed')}</th></tr></thead><tbody>${rows.map((q) => `<tr class="${q === p ? 'me' : ''}${q.team === g.winner ? ' win' : ''}"><td><i style="background:${TEAMS[q.team] ? TEAMS[q.team].col : '#888'}"></i>${q === mvp ? ic('star', 'mvps') + ' ' : ''}${esc(q.name)}${ttl(q.title)}</td><td>${q.kills | 0}</td><td>${q.finals | 0}</td><td>${q.beds | 0}</td></tr>`).join('')}</tbody></table></section>
      </div>
      <div class="ebtns">${o.next ? `<button class="go" data-a="next">${ic('play')} ${esc(o.nextLabel || T('Tiếp', 'Next'))}</button>` : ''}<button class="${o.next ? 'sb2' : 'go'}" data-a="again">${ic('again')} ${esc(o.againLabel || T('Chơi lại', 'Play again'))}</button><button class="sb2" data-a="lobby">${ic('home')} ${T('Sảnh', 'Lobby')}</button>${o.share ? `<button class="sb2" data-a="share" aria-label="${T('Chia sẻ', 'Share')}">${ic('share')}</button>` : ''}</div>`);
    Audio.play(won ? 'win' : 'lose'); try { Hub.vibrate && Hub.vibrate(won ? [30, 40, 30] : 20); } catch (e) { /* */ }
    this.bind(box, { again: () => a.startMatch(d), lobby: () => a.menu(), next: () => { try { o.next(); } catch (e) { console.error(e); } }, share: () => { try { Hub.share(typeof o.share === 'function' ? o.share() : o.share); } catch (e) { /* */ } } });
    // bàn phím: Enter = nút chính (Tiếp / Chơi lại), Esc = về sảnh
    const kd = (e) => { if (e.repeat || !box.isConnected) return; if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); const b = box.querySelector('.ebtns .go'); if (b) b.click(); } else if (e.code === 'Escape') { e.preventDefault(); a.menu(); } };
    setTimeout(() => { if (!box.isConnected || this._kOff) return; addEventListener('keydown', kd); this._kOff = () => removeEventListener('keydown', kd); }, 600);
    const mc = box.querySelector('.mvpc'); if (mc && mvp) fitCv(mc); if (mc && mvp) drawPreview(mc, mvp.skin || 'scout', mvp.tone | 0, mvp.team, 0);
    this.animEnd(box, S, prof, up);
  }
  // đếm số lên, thanh XP chạy (qua từng cấp), tiếng tích nhỏ; lên cấp → nảy huy hiệu + tiếng lên cấp
  animEnd(box, S, prof, up) {
    const rm = Hub.reducedMotion; const nums = [...box.querySelectorAll('[data-n]')]; const t0 = performance.now() + 350; const DUR = rm ? 1 : 900;
    const bar = box.querySelector('.exp .bar31 u'), lvb = box.querySelector('.exp .lvb b'), exn = box.querySelector('.exn');
    let lv = S.b0.level, xp = S.b0.xp, left = S.xpMatch + S.bonus; const xpDur = rm ? 1 : Math.min(2200, 700 + left * 6); let lastTick = 0, done = false;
    if (bar) bar.style.transition = 'none';
    const step = (now) => {
      if (!box.isConnected) return; const k = Math.max(0, Math.min(1, (now - t0) / DUR)); const e = 1 - Math.pow(1 - k, 3);
      for (const n of nums) n.textContent = Math.round(+n.dataset.n * e);
      const kx = Math.max(0, Math.min(1, (now - t0 - 300) / xpDur)); const want = Math.round((S.xpMatch + S.bonus) * (1 - Math.pow(1 - kx, 2)));
      let gave = (S.xpMatch + S.bonus) - left; while (gave < want) { const need = xpNeed(lv); const room = need - xp; const add = Math.min(room, want - gave); xp += add; gave += add; left -= add; if (xp >= need) { xp = 0; lv++; if (lvb) { lvb.textContent = lv; lvb.parentNode.classList.remove('lvpop'); void lvb.offsetWidth; lvb.parentNode.classList.add('lvpop'); } Audio.play('levelup'); } }
      if (bar) bar.style.width = Math.round(xp / xpNeed(lv) * 100) + '%'; if (exn) exn.textContent = xp + '/' + xpNeed(lv);
      if (now - lastTick > 70 && kx > 0 && kx < 1) { lastTick = now; Audio.play('xptick', null, 0, 0, Math.round(kx * 20)); }
      if (k < 1 || kx < 1) requestAnimationFrame(step); else if (!done) { done = true; if (up) { Audio.play('rankup'); } if (S.opened.length) setTimeout(() => Audio.play('unlock'), 250); }
    };
    requestAnimationFrame(step);
  }
  // [w31] màn kết thúc online (giữ cấu trúc cũ: bảng người chơi + nút chủ phòng) + MVP, XP, nhiệm vụ, hạng
  onlineResults(net, d) {
    const host = net.host, me = d.me; const tw = TEAMS[d.winner];
    const S = d._s || (d._s = this.settle({ p: me, won: d.won, counts: true, ranked: true, diff: 2, players: d.rows, winner: d.winner, rk: { won: d.won, diff: 2, nT: d.nT, rank: d.rank, kills: me.kills, finals: me.finals, beds: me.beds } }));
    const r1 = rankOf(this.app.prof.rp || 0); const mvp = S.mvp;
    const rows = d.rows.map((q) => `<tr class="${q === me ? 'me' : ''}${q.team === d.winner ? ' win' : ''}"><td><i style="background:${TEAMS[q.team].col}"></i>${q === mvp ? ic('star', 'mvps') + ' ' : ''}${esc(q.name)}${ttl(q.title)}</td><td>${q.kills}</td><td>${q.finals}</td><td>${q.beds}</td><td>${q.deaths}</td></tr>`).join('');
    // [w38] cùng bố cục thẻ với màn kết thúc offline: tiêu đề lớn · thẻ tóm tắt (MVP, hạng, XP, nhiệm vụ, đồ mới) · bảng người chơi · nút
    const tcol = tw ? tw.col : '#ffc53d';
    this.screen('end31 ores8' + (d.won ? ' won' : ' lost'), `
      <div class="ehead" style="--tc:${tcol}"><small>${T('Trận online', 'Online match')} · ${T('Hạng', 'Place')} ${d.rank}/${d.nT}</small><h1>${d.won ? T('CHIẾN THẮNG!', 'VICTORY!') : T('Thất bại', 'Defeat')}</h1><p class="owin">${tw ? T('Đội ', 'Team ') + `<b style="color:${tw.col}">${esc(L(tw))}</b>` + T(' giành chiến thắng', ' wins') : T('Hoà', 'Draw')}</p></div>
      <div class="o8grid">
        <section class="o8sum">
          ${mvp ? `<div class="o8row"><span class="o8i mvp">${ic('star')}</span><span><small>MVP</small><b style="color:${TEAMS[mvp.team] ? TEAMS[mvp.team].col : '#fff'}">${esc(mvp.name)}</b></span></div>` : ''}
          <div class="o8row"><span class="o8i">${rankBadge(r1.r.col, r1.t, r1.roman)}</span><span><small>${T('Hạng', 'Rank')}</small><b>${esc(L(r1.r))} ${r1.roman} <em class="${S.drp >= 0 ? 'pos' : 'neg'}">${S.drp >= 0 ? '+' : ''}${S.drp} RP</em></b></span></div>
          <div class="o8row"><span class="o8i xp">${ic('up')}</span><span><small>${T('Kinh nghiệm', 'Experience')}</small><b>+${d.xp + S.bonus} XP${d.ups ? ' · ' + T('Cấp', 'Lv') + ' ' + this.app.prof.level : ''}</b></span></div>
          ${S.bonus ? `<div class="o8row"><span class="o8i">${ic('sun')}</span><span><b>${T('Thắng đầu ngày', 'First win')} +${S.bonus} XP</b></span></div>` : ''}
          ${S.ms.map((m) => `<div class="o8row"><span class="o8i ok">${ic('check')}</span><span><b>${esc(missionText(m, T))}</b><small>+${m.xp} XP · ${T('nhận ở sảnh', 'claim in lobby')}</small></span></div>`).join('')}
          ${S.opened.map(([, o2]) => `<div class="o8row"><span class="o8i gift">${ic('gift')}</span><span><small>${T('Mở khoá mới', 'New unlock')}</small><b>${esc(L(o2))}</b></span></div>`).join('')}
        </section>
        <section class="etab"><table><thead><tr><th>${T('Người chơi', 'Player')}</th><th title="${T('Hạ gục', 'Kills')}">${ic('swords')}</th><th title="${T('Hạ gục cuối', 'Final kills')}">${ic('skull')}</th><th title="${T('Giường phá', 'Beds')}">${ic('bed')}</th><th title="${T('Chết', 'Deaths')}">${ic('cross')}</th></tr></thead><tbody>${rows}</tbody></table></section>
      </div>
      <div class="ebtns">${host ? `<button class="go" data-a="again">${ic('play')} ${T('Ván mới', 'New round')}</button>` : `<div class="owait">${ic('hourglass')} ${T('Chờ chủ phòng mở ván mới…', 'Waiting for the host to start a new round…')}</div>`}<button class="sb2" data-a="leave">${ic('door')} ${T('Rời phòng', 'Leave room')}</button></div>`);
    this.bind(this.layer, { again: () => net.toLobby(), leave: () => this.app.leaveOnline() });
  }
  // [world] chọn bản đồ bằng thẻ ảnh thu nhỏ (maps/<id>.webp)
  mapPick(cur) { return '<div class="mpick" data-seg="theme">' + [[-1, T('Ngẫu nhiên', 'Random'), '']].concat(THEMES.map((t, i) => [i, L(t), t.id])).map(([v, lab, id]) => `<button class="mcard${id ? '' : ' rnd'}" data-a="seg" data-v="theme:${v}" aria-pressed="${String(v) === String(cur)}">${id ? `<img src="maps/${id}.webp" alt="" loading="lazy" decoding="async">` : '<i>' + ic('dice') + '</i>'}<b>${esc(lab)}</b></button>`).join('') + '</div>'; }
  // [glue] chọn luật chơi: thẻ to (biểu tượng + tên + mô tả ngắn) – dùng ở Đấu nhanh và phòng online
  rulePick(cur) { return '<div class="rpick" data-seg="rule">' + RULES.map((r, i) => `<button class="rcard" data-a="seg" data-v="rule:${i}" aria-pressed="${i === cur}" style="--rc:${['#ffd24a', '#ff8a3d', '#ff7ad9', '#5ee9ff'][i] || '#fff'}"><i>${ic(RULE_IC[i] || 'star')}</i><b>${esc(L(r))}</b><small>${esc(T(r.d[0], r.d[1]))}</small></button>`).join('') + '</div>'; }
  seg(name, opts, cur) { return `<div class="seg" data-seg="${name}">` + opts.map(([v, lab]) => `<button data-a="seg" data-v="${name}:${v}" aria-pressed="${String(v) === String(cur)}">${lab}</button>`).join('') + '</div>'; }
  quick() {
    const q = this.qs;
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">${ic('chevL')}</button><h2>${ic('swords')} ${T('Đấu nhanh', 'Quick match')}</h2></div>
      <div class="form">
        <label>${T('Số đội', 'Teams')}</label>${this.seg('teams', [[2, '2 · ' + T('song đấu', 'duel')], [3, '3'], [4, '4'], [8, '8 · ' + T('vòng tròn', 'ring')]], q.teams)}
        <label>${T('Người mỗi đội (đồng đội là máy)', 'Players per team (bot teammates)')}</label>${this.seg('size', [[1, T('Đơn', 'Solo')], [2, T('Đôi', 'Doubles')]].concat(q.teams <= 4 ? [[3, '3'], [4, '4']] : []), q.size)}
        <label>${T('Độ khó máy', 'Bot difficulty')}</label>${this.seg('diff', DIFF.map((d, i) => [i, L(d)]), q.diff)}
        <label>${T('Luật chơi', 'Rules')}</label>${this.rulePick(q.rule | 0)}
        <label>${T('Bản đồ', 'Map')}</label>${this.mapPick(q.theme)}
      </div>
      <div class="gobar"><button class="go" data-a="go">${ic('play')} ${T('Vào trận', 'Start match')}</button></div>`);
    this.bind(box, { back: () => this.main(), seg: (v) => { const [k, val] = v.split(':'); q[k] = +val; if (q.teams > 4 && q.size > 2) q.size = 2; this.app.prof.quick = q; const st = this.layer.scrollTop; this.quick(); this.layer.scrollTop = st; }, go: () => this.app.startQuick(q) });
  }
  two() {
    const q = this.qs2 || (this.qs2 = { mode: 'vs', bots: 0, diff: 1, theme: -1 });
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">${ic('chevL')}</button><h2>${ic('users')} ${T('2 người cùng máy', '2 players, one device')}</h2></div>
      <div class="form">
        <label>${T('Kiểu chơi', 'Mode')}</label>${this.seg('mode', [['vs', T('Đối đầu', 'Versus')], ['coop', T('Cùng đội đánh máy', 'Co-op vs bots')]], q.mode)}
        ${q.mode === 'vs' ? `<label>${T('Thêm đội máy', 'Extra bot teams')}</label>${this.seg('bots', [[0, '0'], [1, '1'], [2, '2']], q.bots)}` : ''}
        <label>${T('Độ khó máy', 'Bot difficulty')}</label>${this.seg('diff', DIFF.map((d, i) => [i, L(d)]), q.diff)}
        <label>${T('Bản đồ', 'Map')}</label>${this.mapPick(q.theme)}
        <p class="note">${Hub.isTouch ? T('Mỗi người giữ một nửa màn hình: cần ảo bên trái, nút bấm bên phải của nửa mình.', 'Each player holds one half of the screen: stick on the left, buttons on the right of your half.') : T('Người 1: W A S D + chuột (nhấp để khoá chuột), Space nhảy, Shift ngồi, 1–9 chọn đồ, E cửa hàng.<br>Người 2: phím mũi tên đi, I J K L nhìn, U đánh, O đặt/dùng, Enter nhảy, M ngồi, Y/P đổi đồ, H cửa hàng.<br>Tay cầm: mỗi tay cầm điều khiển một người.', 'Player 1: W A S D + mouse (click to lock), Space jump, Shift sneak, 1–9 items, E shop.<br>Player 2: arrows move, I J K L look, U attack, O place/use, Enter jump, M sneak, Y/P items, H shop.<br>Gamepads: one pad per player.')}</p>
      </div>
      <div class="gobar"><button class="go" data-a="go">${ic('play')} ${T('Bắt đầu', 'Start')}</button></div>`);
    this.bind(box, { back: () => this.main(), seg: (v) => { const [k, val] = v.split(':'); q[k] = isNaN(+val) ? val : +val; const st = this.layer.scrollTop; this.two(); this.layer.scrollTop = st; }, go: () => this.app.startTwo(q) });
  }
  camp() {
    const p = this.app.prof; let open = true;
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">${ic('chevL')}</button><h2>${ic('flag')} ${T('Chiến dịch', 'Campaign')}</h2></div>
      <p class="note">${T('★ hoàn thành · ★★ không chết lần nào · ★★★ nhanh hơn thời gian chuẩn', '★ complete · ★★ never die · ★★★ beat the par time')}</p>
      <div class="clist">${CAMPAIGN.map((c, i) => { const st = p.camp[c.id] || 0; const lock = !open; if (!st) open = false; return `<button class="cm${lock ? ' lock' : ''}" data-a="${lock ? '' : 'go'}" data-v="${i}" ${lock ? 'disabled' : ''}><em>${i + 1}</em><span><b>${esc(L(c))}</b><small>${esc(T(c.d[0], c.d[1]))}</small></span><i>${lock ? ic('lock') : '★'.repeat(st) + '<s>' + '★'.repeat(3 - st) + '</s>'}</i></button>`; }).join('')}</div>`);
    this.bind(box, { back: () => this.main(), go: (v) => this.app.startCampaign(+v) });
  }
  prac() {
    const p = this.app.prof; const medal = (c) => { const b = p.prac[c.id]; if (!b) return '—'; return (b <= c.medal[0] ? medal(0) : b <= c.medal[1] ? medal(1) : b <= c.medal[2] ? medal(2) : '') + ' ' + b.toFixed(1) + 's'; };
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">${ic('chevL')}</button><h2>${ic('target')} ${T('Luyện tập', 'Practice')}</h2></div>
      <h3>${T('Bài bắc cầu (khối vô hạn, tính giờ)', 'Bridging courses (infinite blocks, timed)')}</h3>
      <div class="clist">${COURSES.map((c, i) => `<button class="cm" data-a="course" data-v="${i}"><em>${i + 1}</em><span><b>${esc(L(c))}</b><small>${medal(0)} ${c.medal[0]}s · ${medal(1)} ${c.medal[1]}s · ${medal(2)} ${c.medal[2]}s</small></span><i>${medal(c)}</i></button>`).join('')}</div>
      <h3>${T('Sân tập', 'Training arena')}</h3>
      <div class="clist"><button class="cm" data-a="arena"><em>${ic('target')}</em><span><b>${T('Sân tập tự do', 'Free training')}</b><small>${T('Mua miễn phí mọi thứ, thử vũ khí trên bù nhìn, tập phá giường', 'Everything is free – try weapons on dummies, practice breaking beds')}</small></span><i>›</i></button>
        <button class="cm" data-a="pvp"><em>${ic('swords')}</em><span><b>${T('Đấu tập 1v1 với máy', '1v1 sparring vs bot')}</b><small>${T('Sân tròn có vật che, hồi sinh nhanh, đồ miễn phí', 'Round arena with cover, quick respawn, free shop')}</small></span><i>›</i></button></div>`);
    this.bind(box, { back: () => this.main(), course: (v) => this.app.startCourse(+v), arena: () => this.app.startArena(), pvp: () => this.app.startPvp(2) });
  }
  daily() {
    const d = dailyCfg(Hub.daily.seed); const done = this.app.prof.daily[Hub.daily.key];
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">${ic('chevL')}</button><h2>${ic('calendar')} ${T('Thử thách ngày', 'Daily challenge')} · ${Hub.daily.label()}</h2></div>
      <div class="dcard"><p><b>${T('Bản đồ', 'Map')}:</b> ${esc(L(THEMES[d.theme]))}</p><p><b>${T('Biến thể', 'Twist')}:</b> ${esc(L(d.mod))}</p><p><b>${T('Đối thủ', 'Opponents')}:</b> ${d.teams - 1} ${T('đội', 'teams')} · ${esc(L(DIFF[d.diff]))}</p><p>${done ? '✓ ' + T('Bạn đã thắng thử thách hôm nay! Chơi lại để luyện tay.', 'You beat today\'s challenge! Replay for practice.') : T('Thắng để nhận gấp đôi XP.', 'Win to earn double XP.')}</p></div>
      <button class="go" data-a="go">${ic('play')} ${T('Chiến!', 'Fight!')}</button>`);
    this.bind(box, { back: () => this.main(), go: () => this.app.startDaily(d) });
  }
  // ---------- [w31] hồ sơ: Tủ đồ (7 loại đồ trang trí) · Đường thưởng cấp · Hạng · Thống kê · Thành tích ----------
  profile(tab = 'look', cat) {
    const a = this.app, p = a.prof, s = p.stats; this._pcat = cat || this._pcat || 'skin';
    const ach = (Hub.meta.achievements || []); const un = Hub.unlocked() || {};
    const tabs = [['look', ic('shirt') + T('Tủ đồ', 'Locker')], ['road', ic('gift') + T('Đường thưởng', 'Rewards')], ['rank', ic('medal') + T('Hạng', 'Rank')], ['stats', ic('chart') + T('Thống kê', 'Stats')], ['ach', ic('trophy') + T('Thành tích', 'Achievements')]];
    let body = '';
    if (tab === 'look') body = this.lockerHtml(un);
    else if (tab === 'road') body = this.roadHtml();
    else if (tab === 'rank') { const rk = rankOf(p.rp || 0);
      body = `<div class="rkbox" style="--rc:${rk.r.col}"><div class="rkbig"><span>${rankBadge(rk.r.col, rk.t, rk.roman)}</span><b>${esc(L(rk.r))} ${rk.roman}</b><i class="bar31"><u style="width:${Math.round(rk.k * 100)}%"></u></i><small>${rk.rp} RP${rk.top && rk.div === 2 ? '' : ' · ' + T('còn', '') + ' ' + (rk.hi - rk.rp) + ' RP ' + T('lên bậc', 'to promote')}</small></div>
        <div class="rkl">${RANKS.map((r, i) => `<div class="rki${i === rk.t ? ' on' : i < rk.t ? ' past' : ''}" style="--rc:${r.col}"><span>${rankBadge(r.col, i, '')}</span><b>${esc(L(r))}</b><small>${r.at}+ RP</small></div>`).join('')}</div>
        <p class="note">${T('Điểm hạng (RP) nhận sau mỗi trận đấu máy hoặc online: thắng được nhiều, thua bị trừ nhẹ; hạ gục, hạ gục cuối và phá giường được cộng thêm. Máy càng khó, càng nhiều đội, thắng càng được nhiều điểm. Đã lên bậc thì không bị tụt bậc.', 'Rank points (RP) come from every bot or online match: wins give a lot, losses take a little; kills, final kills and beds add more. Harder bots and more teams give more for a win. You never drop out of a tier you reached.')}</p></div>`; }
    else if (tab === 'stats') body = `<div class="stats">${[[T('Trận', 'Matches'), s.matches], [T('Thắng', 'Wins'), s.wins], [T('Tỉ lệ thắng', 'Win rate'), s.matches ? Math.round(s.wins / s.matches * 100) + '%' : '—'], [T('Hạ gục', 'Kills'), s.kills], [T('Hạ gục cuối', 'Final kills'), s.finals], [T('Giường đã phá', 'Beds broken'), s.beds], [T('Số lần chết', 'Deaths'), s.deaths], [T('K/D', 'K/D'), (s.kills / Math.max(1, s.deaths)).toFixed(2)], [T('Đẩy xuống vực', 'Void knockouts'), s.voids], [T('Khối đã đặt', 'Blocks placed'), s.placed], [T('Khối đã phá', 'Blocks broken'), s.broken], ['MVP', s.mvps || 0], [T('Nhiệm vụ đã nhận', 'Missions claimed'), s.missions || 0], [T('Điểm cao nhất', 'Best score'), s.best], [T('Thời gian chơi', 'Time played'), Math.round(s.time / 60) + ' ' + T('phút', 'min')]].map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>`;
    else body = `<div class="achl">${ach.map((x) => `<div class="ac${un[x.id] ? ' on' : ''}"><span>${x.icon}</span><b>${esc(T(x.name, x.name_en))}</b><small>${esc(T(x.desc, x.desc_en))}</small></div>`).join('')}</div>`;
    const h3 = tab === 'look' && !!a.hero && a.state === 'menu' && !a.camOv; // [w43] tủ đồ: nhân vật 3D thật của sảnh đứng trong khung xem (đổi đồ thấy ngay), kéo để xoay
    const box = this.screen('panel wide prof31' + (h3 ? ' lk3d' : ''), `
      <div class="ph"><button class="back" data-a="back" aria-label="${T('Quay lại', 'Back')}">${ic('chevL')}</button><h2>${ic('user')} ${esc(playerName())} · ${T('Cấp', 'Level')} ${p.level}</h2></div>
      <div class="ptabs" role="tablist">${tabs.map(([id, lab]) => `<button role="tab" data-a="tab" data-v="${id}" aria-selected="${id === tab}">${lab}</button>`).join('')}</div>
      ${body}`);
    const pick = (k, v) => { p[k] = v; a.saveProf(); Audio.play('tab'); const st = this.layer.scrollTop; const g = box.querySelector('.lgrid'); const gs = g ? g.scrollTop : 0; this.profile('look'); this.layer.scrollTop = st; const g2 = this.layer.querySelector('.lgrid'); if (g2) g2.scrollTop = gs; };
    this.bind(box, { back: () => { a.saveProf(); this.main(); }, tab: (v) => this.profile(v), lcat: (v) => { this._pcat = v; this.profile('look'); },
      skin: (v) => pick('skin', v), tone: (v) => pick('tone', +v), aura: (v) => pick('aura', v), kfx: (v) => pick('killfx', v), bedfx: (v) => pick('bedfx', v), dance: (v) => pick('dance', v), title: (v) => pick('title', v),
      locked: (v, b) => { Audio.play('poor'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); if (this._pcat === 'skin' && h3) { a.hero.skin = v; box.querySelector('.lkname small').textContent = T('Xem thử', 'Preview') + ' · ' + L(SKINS.find((k) => k.id === v)); } else if (this._pcat === 'skin') { const cv2 = box.querySelector('.tt'); if (cv2) { const c3 = cv2.cloneNode(); cv2.replaceWith(c3); this.turntable(c3, v); box.querySelector('.lkname small').textContent = T('Xem thử', 'Preview') + ' · ' + L(SKINS.find((k) => k.id === v)); } } } });
    const cv = box.querySelector('.tt'); if (h3) { a.heroLook(); this.spin3d(box.querySelector('.lkprev .stage')); } else if (cv) this.turntable(cv);
    // ảnh nhỏ từng trang phục: vẽ dần mỗi khung hình một ô (không khựng)
    const minis = [...box.querySelectorAll('canvas.mini')]; const step = () => { const c = minis.shift(); if (!c || !c.isConnected) return; fitCv(c); drawPreview(c, c.dataset.s, p.tone, 1, 0); requestAnimationFrame(step); }; requestAnimationFrame(step);
    if (tab === 'road') { const on = box.querySelector('.rd.cur'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  }
  // đồ trang trí: danh sách theo loại, ô khoá hiện điều kiện + thanh tiến độ
  lockerHtml(un) {
    const p = this.app.prof; const c = this._pcat;
    const lv = (o) => o.how || { lvl: o.lvl || 0 };
    const CATS = [
      ['skin', T('Nhân vật', 'Outfits'), SKINS, 'skin', (o) => `<canvas class="mini" width="60" height="75" data-s="${o.id}"></canvas>`],
      ['tone', T('Màu da', 'Skin tone'), [0, 1, 2, 3, 4].map((t) => ({ id: t, vi: '', en: '', how: { lvl: 0 } })), 'tone', (o) => `<span class="sw t${o.id}"></span>`],
      ['aura', T('Hào quang', 'Auras'), AURAS, 'aura', (o) => `<span class="em au" style="--ac:${Array.isArray(o.col) ? 'rgb(' + o.col.map((v) => v * 255 | 0).join(',') + ')' : o.col === 'rainbow' ? 'conic-gradient(red,orange,yellow,lime,cyan,blue,violet,red)' : 'transparent'}">${o.col ? '' : '∅'}</span>`],
      ['kfx', T('Hạ gục', 'Kill FX'), KILLFX, 'killfx', (o) => `<span class="em">${ic(FX_IC[o.id] || 'sparkle')}</span>`],
      ['bedfx', T('Phá giường', 'Bed FX'), BEDFX, 'bedfx', (o) => `<span class="em">${o.ic}</span>`],
      ['dance', T('Ăn mừng', 'Victory'), DANCES, 'dance', (o) => `<span class="em">${o.ic}</span>`],
      ['title', T('Danh hiệu', 'Titles'), TITLES, 'title', (o) => `<span class="em ttlc">${esc(L(o))}</span>`],
    ];
    const cur = CATS.find((x) => x[0] === c) || CATS[0]; const [cid, , list, key, ico] = cur;
    const cnt = (x) => x[2].filter((o) => isOpen(p, lv(o), un)).length;
    const sel = (o) => (key === 'tone' ? p.tone === o.id : p[key] === o.id);
    const items = list.map((o) => { const open = isOpen(p, lv(o), un); const pr = open ? 1 : howProg(p, lv(o));
      return `<button class="lit${sel(o) ? ' on' : ''}${open ? '' : ' lock'}${cid === 'title' ? ' wide' : ''}" data-a="${open ? (cid === 'kfx' ? 'kfx' : cid) : 'locked'}" data-v="${o.id}">${ico(o)}${cid === 'title' || cid === 'tone' ? '' : `<b>${esc(L(o))}</b>`}${open ? (sel(o) ? `<small class="eq">✓ ${T('Đang dùng', 'Equipped')}</small>` : '') : `<small>${ic('lock')} ${esc(howText(lv(o), T))}</small><i class="bar31"><u style="width:${Math.round(pr * 100)}%"></u></i>`}</button>`; }).join('');
    const ti = TITLES.find((t) => t.id === p.title) || TITLES[0];
    return `<div class="lookrow lk31"><div class="lkprev"><div class="stage"><canvas class="tt" width="200" height="260"></canvas><span class="ped"></span></div><div class="lkname"><b>${esc(playerName())}</b><small>${esc(L(ti))}</small></div></div>
      <div class="looks"><div class="lcats">${CATS.map((x) => `<button data-a="lcat" data-v="${x[0]}" aria-pressed="${x[0] === cid}">${esc(x[1])}<small>${cnt(x)}/${x[2].length}</small></button>`).join('')}</div>
      <div class="lgrid${cid === 'title' ? ' titles' : ''}">${items}</div>
      ${cid === 'bedfx' || cid === 'dance' ? `<p class="note">${cid === 'bedfx' ? T('Hiệu ứng hiện khi bạn phá giường địch.', 'Plays when you break an enemy bed.') : T('Màn ăn mừng hiện quanh bạn khi đội bạn thắng.', 'Plays around you when your team wins.')}</p>` : ''}</div></div>`;
  }
  // đường thưởng: mỗi cấp một ô, hiện phần thưởng mở ở cấp đó
  roadHtml() {
    const p = this.app.prof; const max = Math.max(45, p.level + 5); const cells = [];
    const extra = (lv) => [].concat(BEDFX.filter((o) => o.how.lvl === lv && !o.how.stat), DANCES.filter((o) => o.how.lvl === lv && !o.how.stat), TITLES.filter((o) => o.how.lvl === lv && lv > 0 && !o.how.stat));
    for (let lv = 2; lv <= max; lv++) {
      const got = unlockedAt(lv).map(([k, o]) => [ic(k === 'skin' ? 'shirt' : k === 'aura' ? 'sparkle' : 'burst'), L(o)]).concat(extra(lv).map((o) => [ic(FX_IC[o.id] || 'tag'), L(o)]));
      const st = lv < p.level ? 'past' : lv === p.level ? 'cur' : lv === p.level + 1 ? 'next' : '';
      cells.push(`<div class="rd ${st}${got.length ? ' gift' : ''}"><em>${lv}</em>${got.length ? got.map(([i, n]) => `<span><i>${i}</i>${esc(n)}</span>`).join('') : `<span class="xp"><i>${ic('star')}</i>${T('Cấp', 'Level')} ${lv}</span>`}${lv < p.level || lv === p.level ? '<b class="ck">' + ic('check') + '</b>' : ''}</div>`);
    }
    const need = xpNeed(p.level);
    return `<div class="road31"><div class="rdtop"><span class="lvb"><b>${p.level}</b></span><div><b>${T('Cấp', 'Level')} ${p.level} → ${p.level + 1}</b><i class="bar31"><u style="width:${Math.round(p.xp / need * 100)}%"></u></i><small>${p.xp}/${need} XP · ${T('Nhận XP từ trận đấu, nhiệm vụ ngày, chiến dịch và luyện tập', 'Earn XP from matches, daily missions, the campaign and practice')}</small></div></div><div class="rdl">${cells.join('')}</div></div>`;
  }
  // [w31] cài đặt chia thẻ: Điều khiển · Hình ảnh · Âm thanh · Giao diện (mỗi thẻ vừa một màn hình điện thoại ngang)
  settings(back, tab) {
    const s = this.app.prof.set; tab = tab || this._stab || 'ctl'; this._stab = tab;
    const rng = (k, lab, mn, mx, st, fmt) => `<label class="rg">${lab}<input type="range" min="${mn}" max="${mx}" step="${st}" value="${s[k]}" data-k="${k}"><output>${fmt ? fmt(s[k]) : s[k]}</output></label>`;
    const tg = (k, lab) => `<button class="tgl" data-a="tg" data-v="${k}" role="switch" aria-checked="${!!s[k]}">${lab}<i></i></button>`;
    const hs = (() => { try { return window.HubCore.settings(); } catch (e) { return { sfx: 1, music: 0.6 }; } })();
    const vol = (k, lab) => { const v = Math.round((hs[k] == null ? (k === 'sfx' ? 1 : 0.6) : hs[k]) * 100); return `<label class="rg">${lab}<input type="range" min="0" max="100" step="5" value="${v}" data-h="${k}"><output>${v}%</output></label>`; };
    const tabs = [['ctl', ic('pad') + T('Điều khiển', 'Controls')], ['gfx', ic('monitor') + T('Hình ảnh', 'Graphics')], ['snd', ic('sound') + T('Âm thanh', 'Sound')], ['ui', ic('layout') + T('Giao diện', 'Interface')]];
    let body = '';
    if (tab === 'ctl') body = `${rng('sens', T('Độ nhạy nhìn', 'Look sensitivity'), 0.3, 2.5, 0.05, (v) => (+v).toFixed(2))}
        ${tg('autoJump', T('Tự nhảy bậc (cảm ứng/tay cầm)', 'Auto-jump (touch/gamepad)'))}
        ${tg('autoSprint', T('Luôn chạy nhanh', 'Always sprint'))}
        ${tg('invertY', T('Đảo trục dọc', 'Invert look Y'))}
        ${this.app.input && this.app.input.tz && this.app.state === 'match' && this.app.humans.length === 1 ? `<button class="sb2 keysbtn" data-a="tedit">${ic('phone')} ${T('Bố cục nút cảm ứng (kéo đổi chỗ, đổi cỡ, độ rõ)', 'Touch button layout (move, resize, opacity)')}</button>` : Hub.isTouch ? `<p class="note">${ic('phone')} ${T('Muốn đổi chỗ / cỡ các nút cảm ứng: vào trận → ⏸ Tạm dừng → Cài đặt → Bố cục nút cảm ứng.', 'To move / resize touch buttons: start a match → ⏸ Pause → Settings → Touch button layout.')}</p>` : ''}
        <button class="sb2 keysbtn" data-a="keys">${ic('key')} ${T('Phím điều khiển (đổi phím bàn phím & chuột)', 'Controls (rebind keyboard & mouse)')}</button>`;
    else if (tab === 'gfx') body = `<label>${T('Chất lượng đồ hoạ', 'Graphics quality')}</label>${this.seg('quality', [[-1, T('Tự động', 'Auto')], [0, T('Mượt', 'Fast')], [1, T('Đẹp', 'Pretty')], [2, T('Sắc nét nhất', 'Sharpest')]], s.quality)}
        <p class="note">${T('Tự động: giữ 60 khung hình/giây, máy khoẻ thì tự nâng đồ hoạ. Máy nóng hoặc giật → chọn Mượt.', 'Auto keeps 60 fps and raises detail when your device can. Hot or stuttering device → pick Fast.')}</p>
        ${rng('fov', T('Góc nhìn (FOV)', 'Field of view'), 60, 100, 1)}
        <label>${T('Góc máy mặc định', 'Default camera')}</label>${this.seg('cam', [[0, T('Thứ nhất', 'First person')], [1, T('Thứ ba', 'Third person')]], s.cam)}
        ${tg('bob', T('Lắc góc nhìn khi đi', 'View bobbing'))}
        ${tg('shake', T('Rung màn hình', 'Screen shake'))}
        ${tg('dmgNum', T('Số sát thương khi đánh trúng', 'Damage numbers on hit'))}`;
    else if (tab === 'snd') body = `${vol('sfx', T('Hiệu ứng âm thanh', 'Sound effects'))}${vol('music', T('Nhạc nền', 'Music'))}<p class="note">${T('Âm lượng dùng chung cho mọi game trên trang.', 'Volume is shared by every game on the site.')}</p><button class="sb2 keysbtn" data-a="test">${ic('bell')} ${T('Nghe thử', 'Test sound')}</button>`;
    else body = `<label>${T('Cỡ giao diện (nút, chữ, thanh vật phẩm)', 'UI size (buttons, text, hotbar)')}</label>${this.seg('ui', [[0, T('Nhỏ', 'Small')], [1, T('Vừa', 'Normal')], [2, T('Lớn', 'Large')]], s.ui == null ? 1 : s.ui)}
        ${Hub.isTouch ? `<label class="rg ctlk">${T('Cỡ nút cảm ứng (chung mọi game)', 'Touch button size (all games)')}<input type="range" min="80" max="140" step="5" value="${Math.round(ctlK() * 100)}" data-g="ctlK"><output>${Math.round(ctlK() * 100)}%</output></label>` : ''}
        ${tg('hints', T('Gợi ý trong trận', 'In-game hints'))}
        <button class="sb2 keysbtn" data-a="tut">${ic('cap')} ${T('Chơi lại bài hướng dẫn', 'Replay the tutorial')}</button>`;
    const box = this.screen('panel set31', `
      <div class="ph"><button class="back" data-a="back" aria-label="${T('Quay lại', 'Back')}">${ic('chevL')}</button><h2>${ic('gear')} ${T('Cài đặt', 'Settings')}</h2></div>
      <div class="ptabs" role="tablist">${tabs.map(([id, lab]) => `<button role="tab" data-a="stab" data-v="${id}" aria-selected="${id === tab}">${lab}</button>`).join('')}</div>
      <div class="form">${body}</div>`);
    this.bind(box, { back: () => { this.app.saveProf(); back(); }, stab: (v) => { Audio.play('tab'); this.settings(back, v); }, seg: (v) => { const [k, val] = v.split(':'); s[k] = +val; this.app.applySettings(); this.applyScale(); const st = this.layer.scrollTop; this.settings(back); this.layer.scrollTop = st; }, tg: (k, b) => { s[k] = !s[k]; b.setAttribute('aria-checked', s[k]); this.app.applySettings(); }, keys: () => { this.app.saveProf(); this.keysPanel(() => this.settings(back)); }, tedit: () => { this.app.saveProf(); this.touchEdit(() => this.settings(back)); },
      test: () => { Audio.play('claim'); setTimeout(() => Audio.play('hit', null, 0, 0, true), 350); }, tut: () => { this.app.saveProf(); if (this.app.state === 'match') { try { this.app.closePauseMenu(); } catch (e) { /* */ } } this.app.startCampaign(0); } });
    box.addEventListener('input', (e) => { const g = e.target.closest('[data-g="ctlK"]'); if (g) { setCtlK(+g.value / 100); g.nextElementSibling.textContent = g.value + '%'; this.app.input && this.app.input.layoutTouch && this.app.input.layoutTouch(); return; } });
    box.addEventListener('input', (e) => { const h = e.target.closest('[data-h]'); if (h) { try { window.HubCore.setSettings({ [h.dataset.h]: +h.value / 100 }); } catch (er) { /* */ } h.nextElementSibling.textContent = h.value + '%'; Audio.applyVol(); return; } const r = e.target.closest('[data-k]'); if (!r) return; s[r.dataset.k] = +r.value; r.nextElementSibling.textContent = r.dataset.k === 'sens' ? (+r.value).toFixed(2) : r.value; this.app.applySettings(); });
    box.addEventListener('change', (e) => { if (e.target.closest('[data-h="sfx"]')) Audio.play('click'); });
  }
  // ---------- [keys] bảng đổi phím: bấm ô → bấm phím / nút chuột mới; trùng → đổi chỗ với hành động kia; Esc huỷ; Del/⌫ xoá ô ----------
  keysOff() { if (this._kOff) { const f = this._kOff; this._kOff = null; f(); } }
  keysPanel(back, msg) {
    const a = this.app, s = a.prof.set; const keys = resolveKeys(s.keys);
    const row = ([id, , vi, en]) => `<div class="krow"><span>${esc(T(vi, en))}</span>${[0, 1].map((k) => `<button class="kb${keys[id][k] ? '' : ' empty'}${keys[id][k] !== DEFAULT_KEYS[id][k] ? ' chg' : ''}" data-a="bind" data-v="${id}|${k}" aria-label="${esc(T(vi, en))} ${k + 1}">${esc(keyName(keys[id][k], T))}</button>`).join('')}</div>`;
    const box = this.screen('panel keys', `
      <div class="ph"><button class="back" data-a="back">${ic('chevL')}</button><h2>${ic('key')} ${T('Phím điều khiển', 'Controls')}</h2><button class="sb2" data-a="reset">${ic('reset')} ${T('Mặc định', 'Defaults')}</button></div>
      <p class="note kmsg${msg ? ' on' : ''}">${msg || T('Bấm vào ô rồi bấm phím hoặc nút chuột mới. Mỗi hành động có 2 phím. Esc = huỷ · Delete/⌫ = xoá ô. Phím đã dùng sẽ được đổi chỗ.', 'Click a box, then press the new key or mouse button. Each action has 2 keys. Esc = cancel · Delete/⌫ = clear. Keys already in use are swapped.')}</p>
      <div class="kgrid">${GROUPS.map(([g, vi, en]) => `<section><h3>${esc(T(vi, en))}</h3>${ACTIONS.filter((x) => x[1] === g).map(row).join('')}</section>`).join('')}</div>
      <p class="note">${T('Chế độ 2 người cùng bàn phím: người 2 dùng phím cố định (mũi tên, I J K L, U, O, Enter…), các phím đó tạm bỏ qua cho người 1.', 'Two players on one keyboard: player 2 uses fixed keys (arrows, I J K L, U, O, Enter…); those keys are ignored for player 1.')}</p>`);
    const save = (nk, m) => { s.keys = diffKeys(nk); a.applySettings(); a.saveProf(); const st = this.layer.scrollTop; this.keysPanel(back, m); this.layer.scrollTop = st; };
    const name = (id) => { const x = ACTIONS.find((q) => q[0] === id); return x ? T(x[2], x[3]) : id; };
    let wait = null;
    const stop = () => { wait = null; a.input.capture = false; box.querySelectorAll('.kb.wait').forEach((b) => b.classList.remove('wait')); };
    const done = (code) => {
      const [id, k] = wait; stop();
      if (code === 'Escape') { this.keysPanel(back); return; }
      if (code === 'Delete' || code === 'Backspace') { const nk = resolveKeys(s.keys); nk[id][k] = ''; save(nk, '✓ ' + T('Đã xoá phím của', 'Cleared') + ' “' + esc(name(id)) + '”'); return; }
      const r = assignKey(resolveKeys(s.keys), id, k, code);
      save(r.keys, r.moved ? '⚠ ' + esc(keyName(code, T)) + ' ' + T('đang dùng cho', 'was used for') + ' “' + esc(name(r.moved[0])) + '” → ' + T('đã đổi chỗ', 'swapped') + (r.keys[r.moved[0]][r.moved[1]] ? ' (' + esc(keyName(r.keys[r.moved[0]][r.moved[1]], T)) + ')' : ' · ' + T('ô kia để trống', 'that slot is now empty')) : '✓ “' + esc(name(id)) + '” = ' + esc(keyName(code, T)));
    };
    const onKey = (e) => { if (!wait) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'keydown' && !e.repeat && e.code) { if (/^(MetaLeft|MetaRight|F11|F12|ContextMenu)$/.test(e.code)) return; done(e.code); } };
    const onMouse = (e) => { if (!wait || e.pointerType === 'touch') return; e.preventDefault(); e.stopImmediatePropagation(); done('Mouse' + e.button); };
    const noCtx = (e) => { if (wait || e.target.closest && e.target.closest('.kgrid')) e.preventDefault(); };
    addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true); addEventListener('pointerdown', onMouse, true); addEventListener('contextmenu', noCtx, true);
    this._kOff = () => { stop(); removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKey, true); removeEventListener('pointerdown', onMouse, true); removeEventListener('contextmenu', noCtx, true); };
    this.bind(box, {
      back: () => { this.keysOff(); a.saveProf(); back(); },
      reset: () => { s.keys = {}; a.applySettings(); a.saveProf(); this.keysPanel(back, '✓ ' + T('Đã đặt lại phím mặc định', 'Defaults restored')); },
      bind: (v, b) => { stop(); const [id, k] = v.split('|'); wait = [id, +k]; a.input.capture = true; b.classList.add('wait'); b.textContent = T('Bấm phím…', 'Press a key…'); },
    });
  }
  // ---------- [tlay] chỉnh bố cục nút cảm ứng: kéo nút đổi chỗ, chọn nút rồi kéo thanh cỡ; độ rõ chung; lưu vào prof.set.tl / tbo ----------
  touchEdit(back) {
    const a = this.app, inp = a.input, s = a.prof.set; if (!inp.tz || !inp.tz[0]) { back(); return; }
    s.tl = JSON.parse(JSON.stringify(s.tl || {})); if (s.tbo == null) s.tbo = 1;
    inp.editing = true; inp.tlay = s.tl; inp.tbo = s.tbo; inp.layoutTouch(); a.touchRoot.classList.add('editing');
    const NM = { bjump: 'jump', batk: 'attack', buse: 'use', bsneak: 'sneak', bshop: 'shop', bblock: 'block' };
    let sel = 'attack'; const st = inp.tz[0], z = inp.zones[0];
    const box = this.screen('tedit', `<div class="tebar">
      <b>${ic('hand')} ${T('Kéo nút để đổi chỗ · chạm nút rồi chỉnh cỡ', 'Drag buttons to move · tap one, then resize')}</b>
      <label>${T('Cỡ nút', 'Size')} <input type="range" min="0.6" max="1.8" step="0.05" data-t="k"></label>
      <label>${T('Độ rõ', 'Opacity')} <input type="range" min="0.3" max="1" step="0.05" data-t="o" value="${s.tbo}"></label>
      <span class="tebtn"><button class="sb2" data-a="reset">${ic('reset')} ${T('Mặc định', 'Defaults')}</button><button class="go" data-a="done">✓ ${T('Xong', 'Done')}</button></span></div>`);
    const kIn = box.querySelector('[data-t="k"]');
    const mark = () => { for (const k in st.btn) st.btn[k].classList.toggle('tsel', k === sel); kIn.value = (s.tl[sel] && s.tl[sel].k) || 1; };
    const relay = () => { inp.tlay = s.tl; inp.tbo = s.tbo; inp.layoutTouch(); };
    let d = null;
    const down = (e) => { const b = e.target.closest && e.target.closest('.tz .tb'); if (!b) return; const n = NM[b.classList[1]]; if (!n) return; e.preventDefault(); e.stopPropagation(); sel = n; mark();
      const [x, y] = window.TGOrient.toLocal(e.clientX, e.clientY); const o = s.tl[n] || (s.tl[n] = { x: 0, y: 0, k: 1 }); d = { id: e.pointerId, x, y, ox: o.x || 0, oy: o.y || 0, o }; };
    const move = (e) => { if (!d || e.pointerId !== d.id) return; e.preventDefault(); const [x, y] = window.TGOrient.toLocal(e.clientX, e.clientY);
      d.o.x = Math.round((d.ox + (x - d.x) / z.w) * 1000) / 1000; d.o.y = Math.round((d.oy - (y - d.y) / z.h) * 1000) / 1000; relay(); };
    const up = (e) => { if (d && e.pointerId === d.id) d = null; };
    addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    box.addEventListener('input', (e) => { const r = e.target.closest('[data-t]'); if (!r) return; if (r.dataset.t === 'k') { const o = s.tl[sel] || (s.tl[sel] = { x: 0, y: 0, k: 1 }); o.k = +r.value; } else s.tbo = +r.value; relay(); });
    this._kOff = () => { removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true);
      inp.editing = false; a.touchRoot.classList.remove('editing'); for (const k in st.btn) st.btn[k].classList.remove('tsel'); a.applySettings(); a.saveProf(); };
    mark();
    this.bind(box, { reset: () => { s.tl = {}; s.tbo = 1; box.querySelector('[data-t="o"]').value = 1; relay(); mark(); }, done: () => { this.keysOff(); back(); } });
  }
  loading(txt) { this.screen('loading', `<div class="ld"><div class="spin"></div><p>${esc(txt)}</p></div>`); }
}

// ---------- cửa hàng trong trận (gắn vào khung nhìn của người chơi) ----------
// hàng "mua nhanh": những món hay mua nhất, gom về một trang như các game cùng thể loại
// [arsenal] mặc định 21 món; người chơi ghim ★ để tự sắp trang mua nhanh (lưu trong hồ sơ)
export const QUICK = ['wool', 'plank', 'rock', 'sw1', 'sw2', 'armor1', 'armor2', 'pick0', 'axe0', 'shears', 'bow', 'arrow', 'fireball', 'tnt', 'heal', 'apple', 'speed', 'raft', 'tower', 'bridge', 'dagger'];
const QB_MAX = 27;
const STAR = '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#ffd24a" stroke="#7a4a00" stroke-width="1" d="M8 1l2.1 4.4 4.9.6-3.6 3.3.9 4.8L8 11.8 3.7 14.1l.9-4.8L1 6l4.9-.6z"/></svg>';
const TRAP_IC = {
  alarm: '<svg viewBox="0 0 16 16"><path fill="#ffd24a" stroke="#6a4a00" d="M8 1.5c-3 0-4.5 2.5-4.5 5v3L2 11.5h12L12.5 9.5v-3c0-2.5-1.5-5-4.5-5z"/><circle cx="8" cy="13.4" r="1.6" fill="#ffd24a" stroke="#6a4a00"/></svg>',
  slow: '<svg viewBox="0 0 16 16"><path fill="none" stroke="#9fe3ff" stroke-width="1.4" d="M1 4h14M1 8h14M1 12h14M4 1v14M8 1v14M12 1v14"/></svg>',
  counter: '<svg viewBox="0 0 16 16"><path fill="#ffe14a" stroke="#7a5a00" d="M9.5 1L3 9h4.2L6 15l7-8.4H8.6z"/></svg>',
  mine: '<svg viewBox="0 0 16 16"><path fill="#cfd6de" stroke="#4a5058" d="M1 14l2-6 2 6 1.5-8 1.5 8 1.5-8 1.5 8 2-6 2 6z"/></svg>',
  freeze: '<svg viewBox="0 0 16 16"><path stroke="#9fe3ff" stroke-width="1.6" stroke-linecap="round" d="M8 1v14M2 4.5l12 7M2 11.5l12-7"/><circle cx="8" cy="8" r="2" fill="#e8fbff"/></svg>',
  fatigue: '<svg viewBox="0 0 16 16"><path fill="#c9a6ff" stroke="#4a2f6a" d="M3 14V8.5C3 7 4 6 5.2 6S7 7 7 8V3.5C7 2.4 7.7 2 8.4 2S10 2.4 10 3.5V7l2-1c1-.5 2 .3 2 1.4V10c0 2.5-1.8 4-4 4z"/><path stroke="#fff" stroke-width="1" d="M11 2.5l1.5-1M12.5 4l2-.5"/></svg>',
};
// [arsenal] chỉ số nhỏ cho vũ khí cận chiến: sát thương · tốc độ đánh
function statChips(it) {
  if (!it || it.kind !== 'melee' || it.id === 'fist') return '';
  const dps = it.dmg / Math.max(it.cd, 0.12);
  return `<span class="stat" title="${T('Sát thương / giây', 'Damage per second')}">${ic('swords')}${it.dmg}${it.rapid ? '×' : ''} · ${dps.toFixed(1)}/s</span>`;
}
// [w31] dòng chỉ số đầy đủ cho thẻ chi tiết: sát thương, nhịp đánh, tầm, đẩy lùi, số lượng
function statLine(it, e) {
  if (!it) return ''; const out = [];
  // [w38] biểu tượng SVG thay emoji: [biểu tượng, chữ]
  if (it.kind === 'melee' && it.id !== 'fist') { out.push(['swords', it.dmg], ['clock', (+it.cd).toFixed(2) + 's'], ['', T('DPS', 'DPS') + ' ' + (it.dmg / Math.max(it.cd, 0.12)).toFixed(1)]); if (it.reach) out.push(['', '↔ ' + it.reach]); if (it.kb) out.push(['wind', it.kb]); }
  else if (it.kind === 'block') out.push(['', '×' + (e && e.n || 1)], ['', T('chồng', 'stack') + ' ' + (it.stack || 64)]);
  else if (it.dmg) out.push(['swords', it.dmg]); if (it.cd && it.kind !== 'melee') out.push(['clock', (+it.cd).toFixed(1) + 's']); if (it.multi) out.push(['', '×' + it.multi + ' ' + T('tên', 'arrows')]);
  return out.length ? `<span class="tst">${out.map(([k, x]) => `<i>${k ? ic(k) + ' ' : ''}${esc(x)}</i>`).join('')}</span>` : '';
}
export class Shop {
  constructor(view, app, hi) {
    this.view = view; this.app = app; this.hi = hi; this.el = null; this.cat = 'quick'; this.kind = 'shop';
    // [arsenal] vẽ trước biểu tượng lúc rảnh → mở cửa hàng lần đầu không khựng
    try { const p = app.humans && app.humans[hi]; if (app.atlas) warmIcons(app.atlas, this.quickIds().concat(SHOP.map((e) => e.id), ['armor', 'iron', 'gold', 'crys', 'gem', 'pick1', 'pick2', 'pick3', 'axe1', 'axe2', 'axe3', 'hawk']), p ? p.team : 0); } catch (e) { /* bỏ qua */ }
  }
  quickIds() { const q = this.app.prof && this.app.prof.qb; return Array.isArray(q) && q.length ? q.filter((id) => SHOP.some((e) => e.id === id)) : QUICK; }
  togglePin(id) {
    const prof = this.app.prof; let q = this.quickIds().slice(); const i = q.indexOf(id);
    if (i >= 0) q.splice(i, 1); else { if (q.length >= QB_MAX) q.shift(); q.push(id); }
    prof.qb = q; this.app.saveProf && this.app.saveProf(); this.app.sfx('click'); this.render();
  }
  get open() { return !!this.el; }
  show(kind) { this.kind = kind; this.keysOn(); if (!this.el) { this.el = document.createElement('div'); this.el.className = 'shop'; this.view.appendChild(this.el); this.wire(this.el); } this.render(); }
  // [shop2] chạm/nhấp = nhả tay tại chỗ (dịch < 10 px) → mua / đổi mục; kéo = cuộn (chuột kéo được cả hàng mục lẫn danh sách, cảm ứng cuộn gốc có quán tính);
  // lăn chuột trên hàng mục → cuộn ngang; nút ‹ › hai đầu hàng mục; phản hồi nhìn thấy ngay lúc nhấn (lớp .press)
  wire(el) {
    let d = null; const TH = 10;
    const scroller = (t) => t.closest && (t.closest('.stabs') || t.closest('.sbody'));
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return; { const ss = e.target.closest && e.target.closest('.ss'); if (ss) { e.preventDefault(); this.slotDown(e, ss); return; } }
      const b = e.target.closest('[data-a]'); const sc = scroller(e.target);
      d = { id: e.pointerId, x: e.clientX, y: e.clientY, b, sc, sl: sc ? sc.scrollLeft : 0, st: sc ? sc.scrollTop : 0, moved: false, mouse: e.pointerType !== 'touch' };
      if (b) b.classList.add('press');
      if (b && (b.dataset.a === 'buy' || b.dataset.a === 'upg') && !e.target.closest('.qpin')) this.holdStart(d, b, e);
      // nút đóng / mũi tên phản hồi ngay lúc nhấn (không cần chờ nhả)
      if (b && (b.dataset.a === 'close' || b.dataset.a === 'tabs')) { e.preventDefault(); this.onClick(e, b); d = null; return; }
      if (d.mouse && sc) { try { el.setPointerCapture(e.pointerId); } catch (err) { /* */ } }
    });
    el.addEventListener('pointermove', (e) => {
      if (this.sd) { this.slotMove(e); return; }
      if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) > TH && !d.held) { d.moved = true; if (d.b) d.b.classList.remove('press'); this.holdStop(); }
      if (d.moved && d.mouse && d.sc) { if (d.sc.classList.contains('sbody')) d.sc.scrollTop = d.st - dy; else { d.sc.scrollLeft = d.sl - dx; d.sc.scrollTop = d.st - dy; } this.tabArrows(); }
    });
    const up = (e) => { if (this.sd && e.pointerId === this.sd.id) { this.slotUp(e); return; } if (!d || e.pointerId !== d.id) return; const q = d; d = null; if (q.b) q.b.classList.remove('press'); try { el.releasePointerCapture(e.pointerId); } catch (err) { /* */ }
      const held = q.held; this.holdStop(); if (held) { e.preventDefault(); return; }
      if (e.type === 'pointerup' && !q.moved && q.b) { e.preventDefault(); this.onClick(e, q.b); } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('click', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { const t = e.target.closest && e.target.closest('.stabs'); if (!t || t.scrollWidth <= t.clientWidth + 2) return; if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { t.scrollLeft += e.deltaY; e.preventDefault(); } this.tabArrows(); }, { passive: false });
    el.addEventListener('scroll', () => this.tabArrows(), true);
    el.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // [shop3] rê chuột lên món → dòng chi tiết dưới cùng: tên, mô tả đầy đủ, giá hoặc còn thiếu bao nhiêu
    el.addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; const b = e.target.closest && e.target.closest('.si'); const h = el.querySelector('.shint'); if (!h) return;
      const tp = b && this.tips && this.tips[b.dataset.v]; if (b === this.hov) return; this.hov = b; if (!h.dataset.def) h.dataset.def = h.innerHTML;
      h.classList.toggle('tip', !!tp); h.innerHTML = tp ? `<b>${esc(tp[0])}</b> · ${esc(tp[1])}${tp[3] ? ' ' + tp[3] : ''}${tp[2] ? ' · ' + tp[2] : ''}` : h.dataset.def; });
  }
  // [w31] giữ để mua liên tục (khối, tên, đồ ném, thuốc…): sau 0,38 s mua lặp, nhanh dần; đồ không xếp chồng (vũ khí, giáp) → giữ hiện thẻ chi tiết
  holdStart(d, b, ev) {
    this.holdStop(); const v = b.dataset.v, a = b.dataset.a; const e = a === 'buy' ? SHOP.find((x) => x.id === v) : null; const it = e && ITEMS[e.id];
    const rep = !!e && !e.arm && (e.n > 1 || (it && ['block', 'throw', 'arrow', 'potion', 'tnt', 'deploy', 'trap'].includes(it.kind)));
    const H = this.hold = { n: 0, t: 0 };
    H.t = setTimeout(() => {
      if (this.hold !== H) return; d.held = true; try { this.el.setPointerCapture(ev.pointerId); } catch (er) { /* */ }
      if (!rep) { this.bubble(b); return; }
      const go = () => { if (this.hold !== H || !this.el) return; const bb = this.el.querySelector(`.si[data-v="${CSS.escape(v)}"]`) || b; const r = this.buyOnce(bb, ++H.n); if (r !== 'ok') { this.holdStop(); return; } H.t = setTimeout(go, Math.max(70, 150 - H.n * 8)); };
      go();
    }, 380);
  }
  holdStop() { const H = this.hold; if (!H) return; clearTimeout(H.t); this.hold = null; if (this.bub) { this.bub.remove(); this.bub = null; } if (H.n) setTimeout(() => this.render(), 60); }
  buyOnce(b, n) { let r = 'ok'; const ev = { stopPropagation() {}, n }; const was = this.lastR; this.lastR = null; this.onClick(ev, b); r = this.lastR || 'ok'; this.lastR = was; if (r === 'ok' && n > 1) { b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); } return r; }
  // thẻ chi tiết nổi (cảm ứng: giữ món vũ khí / giáp)
  bubble(b) { const tp = this.tips && this.tips[b.dataset.v]; if (!tp) return; const x = document.createElement('div'); x.className = 'sbub'; x.innerHTML = `<b>${esc(tp[0])}</b><p>${esc(tp[1])}</p>${tp[3] || ''}${tp[2] ? '<p>' + tp[2] + '</p>' : ''}`; b.appendChild(x); this.bub = x; Audio.play('tab'); }
  // [w31] bàn phím: 1–9 mua món thứ n của trang đang xem, ← → đổi mục
  keysOn() {
    if (this._kd) return; this._kd = (e) => {
      if (!this.el || this.app.humans.length !== 1 || e.repeat && !/^(Digit|Numpad)/.test(e.code)) return; const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (m) { const list = this.el.querySelectorAll('.sbody .si'); const b = list[+m[1] - 1]; e.preventDefault(); e.stopImmediatePropagation(); if (b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 90); this.buyOnce(b, e.repeat ? 2 : 1); } return; }
      if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && this.kind === 'shop') { e.preventDefault(); e.stopImmediatePropagation(); const cats = ['quick'].concat(SHOP_CATS.map((c) => c.id)); const i = cats.indexOf(this.cat); this.cat = cats[(i + (e.code === 'ArrowRight' ? 1 : -1) + cats.length) % cats.length]; this.tabFocus = true; Audio.play('tab'); this.render(); }
    }; addEventListener('keydown', this._kd, true);
  }
  keysOff() { if (this._kd) { removeEventListener('keydown', this._kd, true); this._kd = null; } }
  // [inv] thanh vật phẩm trong cửa hàng: chạm = chọn ô, kéo sang ô khác = đổi chỗ (chuột + cảm ứng)
  slotDown(e, ss) { const i = +ss.dataset.v; const [x, y] = window.TGOrient.toLocal(e.clientX, e.clientY); this.sd = { id: e.pointerId, i, x, y, moved: false, to: -1, el: ss }; ss.classList.add('press'); try { this.el.setPointerCapture(e.pointerId); } catch (err) { /* */ } }
  slotMove(e) {
    const d = this.sd; if (e.pointerId !== d.id) return; const [x, y] = window.TGOrient.toLocal(e.clientX, e.clientY); const dx = x - d.x, dy = y - d.y;
    if (!d.moved) { if (Math.hypot(dx, dy) < 10) return; const p = this.app.humans[this.hi]; if (!p || !p.inv[d.i]) return; d.moved = true; d.el.classList.add('drag'); }
    const im = d.el.querySelector('img'); if (im) im.style.transform = `translate(${dx}px,${dy}px) scale(1.15)`;
    const t = document.elementFromPoint(e.clientX, e.clientY); const s2 = t && t.closest && t.closest('.ss'); const to = s2 && s2 !== d.el ? +s2.dataset.v : -1;
    if (to !== d.to) { this.el.querySelectorAll('.ss.drop').forEach((q) => q.classList.remove('drop')); d.to = to; if (s2 && to >= 0) s2.classList.add('drop'); }
  }
  slotUp(e) {
    const d = this.sd; this.sd = null; try { this.el.releasePointerCapture(e.pointerId); } catch (err) { /* */ } d.el.classList.remove('press', 'drag');
    if (e.type !== 'pointerup') { this.render(); return; }
    if (d.moved) { if (d.to >= 0 && this.app.swapSlots(this.hi, d.i, d.to)) { this.app.selectSlot(this.hi, d.to); } this.render(); return; }
    this.app.selectSlot(this.hi, d.i); this.app.sfx('click'); this.render();
  }
  // hiện / ẩn mũi tên cuộn ở hai đầu hàng mục khi còn mục bị khuất
  tabArrows() { const t = this.el && this.el.querySelector('.stabs'); if (!t) return; const w = this.el.querySelector('.stw'); if (!w) return; const v = getComputedStyle(t).flexDirection === 'column'; const a = v ? t.scrollTop : t.scrollLeft, m = v ? t.scrollHeight - t.clientHeight : t.scrollWidth - t.clientWidth; w.classList.toggle('cl', a > 4); w.classList.toggle('cr', a < m - 4); }
  close() { this.holdStop(); this.keysOff(); if (this.el) { this.el.remove(); this.el = null; } }
  // chỉ vẽ lại khi tài nguyên/túi đồ/nâng cấp thay đổi (vẽ lại liên tục làm mất vị trí cuộn và nuốt cú bấm)
  sig() { const g = this.app.game, p = this.app.humans[this.hi]; if (!p) return ''; const Tm = g.teams[p.team] || {}; return [this.kind, this.cat, p.res.join(), p.armor, JSON.stringify(p.tiers), p.inv.map((s) => s ? s.id + ':' + s.n : '-').join(), p.sel, JSON.stringify(Tm.upg || {}), (Tm.traps || []).join(), (this.app.prof && this.app.prof.qb || []).join()].join('|'); }
  refresh() { if (this.el && !this.sd && !this.hold && this.sig() !== this.lastSig) this.render(); }
  render() {
    const g = this.app.game, p = this.app.humans[this.hi], atlas = this.app.atlas; if (!this.el || !p) return;
    this.lastSig = this.sig(); const ob = this.el.querySelector('.sbody'), keepTop = ob && ob.dataset.cat === this.kind + this.cat ? ob.scrollTop : 0;
    const rc = (c) => c.map((v, i) => v ? `<span class="cost r${i}${p.res[i] < v ? ' no' : ''}"><img src="${resIcon(atlas, i)}" alt="">${v}</span>` : '').join('');
    const tips = this.tips = {}; const need = (c) => '<span class="tneed">' + T('Thiếu', 'Need') + ' ' + c.map((v, i) => v > p.res[i] ? `<span class="cost r${i}"><img src="${resIcon(atlas, i)}" alt="">${v - p.res[i]}</span>` : '').join('') + '</span>';
    const resBar = `<div class="sres">${RES.map((r, i) => `<span class="rc r${i}"><img src="${resIcon(atlas, i)}" alt=""><b>${p.res[i]}</b></span>`).join('')}</div>`;
    let body = '';
    if (this.kind === 'shop') {
      const quick = this.cat === 'quick'; const qids = this.quickIds(); const list = quick ? qids.map((id) => SHOP.find((e) => e.id === id)).filter(Boolean) : SHOP.filter((e) => e.cat === this.cat);
      const cats = [{ id: 'quick', vi: 'Mua nhanh', en: 'Quick buy' }].concat(SHOP_CATS);
      body = `<div class="stw"><button class="sarr l" data-a="tabs" data-v="-1" aria-label="${T('Mục trước', 'Previous')}">${ic('chevL')}</button><div class="stabs" role="tablist">${cats.map((c) => `<button role="tab" aria-selected="${c.id === this.cat}" data-a="cat" data-v="${c.id}" class="${c.id === this.cat ? 'on' : ''}">${c.id === 'quick' ? STAR : `<img src="${c.ic === 'armor' ? itemIcon(atlas, 'armor') : itemIcon(atlas, c.ic, p.team)}" alt="">`}<span>${esc(L(c))}</span></button>`).join('')}</div><button class="sarr r" data-a="tabs" data-v="1" aria-label="${T('Mục sau', 'Next')}">›</button></div>
        <div class="sbody"><div class="sgrid${quick ? ' quick' : ''}">${list.map((e, ix) => { const owned = g.owned(p, e); const c = g.shopCost(p, e); const id = e.arm ? 'armor' : g.shopItemFor(p, e); const it = ITEMS[id]; const name = e.arm ? T(['', 'Giáp xích', 'Giáp sắt', 'Giáp pha lê', 'Giáp hắc ngọc'][e.arm], ['', 'Chain armor', 'Iron armor', 'Crystal armor', 'Darkstone armor'][e.arm]) : L(it);
          const done = owned || !c; const poor = !done && c && !g.canAfford(p, c) && !g.cfg.freeShop; tips[e.id] = [name, T(e.d[0], e.d[1]), done ? '' : poor ? need(c) : g.cfg.freeShop ? '' : rc(c), statLine(it, e)]; return `<button class="si${done ? ' own' : ''}${poor ? ' poor' : ''}${!done && !poor ? ' ok' : ''}" data-a="buy" data-v="${e.id}">${!Hub.isTouch && ix < 9 && this.app.humans.length === 1 ? `<kbd class="kn">${ix + 1}</kbd>` : ''}<span class="ic"><img src="${itemIcon(atlas, id, p.team)}" alt="">${e.n > 1 ? `<em>×${e.n}</em>` : ''}${e.arm ? `<em class="tier">${['', 'I', 'II', 'III'][e.arm]}</em>` : ''}</span><b>${esc(name)}</b><small>${esc(T(e.d[0], e.d[1]))}</small><span class="pr">${done ? '<span class="okb">✓ ' + T('Đã có', 'Owned') + '</span>' : g.cfg.freeShop ? '<span class="okb">' + T('Miễn phí', 'Free') + '</span>' : rc(c)}${statChips(it)}</span><i class="qpin${qids.includes(e.id) ? ' on' : ''}" data-a="pin" data-v="${e.id}" role="button" aria-label="${T('Ghim vào Mua nhanh', 'Pin to Quick buy')}">${qids.includes(e.id) ? '★' : '☆'}</i></button>`; }).join('')}</div>${quick ? `<p class="qhelp">${T('Bấm ☆ trên món bất kỳ để ghim / bỏ ghim khỏi trang Mua nhanh · giữ món khối / tên / đồ ném để mua liên tục', 'Tap ☆ on any item to pin / unpin it on Quick buy · hold blocks / arrows / throwables to keep buying')}${Hub.isTouch ? T(' · giữ vũ khí để xem chỉ số', ' · hold a weapon to see its stats') : ''}.</p>` : ''}</div>`;
    } else {
      const Tm = g.teams[p.team];
      body = `<div class="sbody"><div class="sgrid upg">${UPGRADES.map((u) => { const lv = Tm.upg[u.id], c = g.upgCost(p.team, u.id); const poor = c != null && p.res[2] < c && !g.cfg.freeShop; tips[u.id] = [L(u), T(u.d[0], u.d[1]), c == null ? '' : poor ? need([0, 0, c, 0]) : rc([0, 0, c, 0])]; return `<button class="si${c == null ? ' own' : ''}${poor ? ' poor' : ''}${c != null && !poor ? ' ok' : ''}" data-a="upg" data-v="${u.id}"><span class="ic"><img src="${u.ic === 'armor' ? itemIcon(atlas, 'armor') : itemIcon(atlas, u.ic, p.team)}" alt=""></span><b>${esc(L(u))} ${u.max > 1 ? '<i class="lv">' + '●'.repeat(lv) + '○'.repeat(u.max - lv) + '</i>' : ''}</b><small>${esc(T(u.d[0], u.d[1]))}</small><span class="pr">${c == null ? '<span class="okb">✓ ' + T('Tối đa', 'Maxed') + '</span>' : rc([0, 0, c, 0])}</span></button>`; }).join('')}</div>
        <h4>${T('Bẫy đảo', 'Island traps')} <small>${T('kích hoạt khi kẻ địch đặt chân lên đảo', 'trigger when an enemy sets foot on your island')}</small><span class="tq">${[0, 1, 2].map((k) => { const t = Tm.traps[k]; return `<i class="${t ? 'on' : ''}" title="${t ? esc(L(TRAPS.find((x) => x.id === t))) : ''}">${t ? TRAP_IC[t] || '' : ''}</i>`; }).join('')}</span></h4>
        <div class="sgrid upg">${TRAPS.map((t) => { const c = Tm.traps.length < 3 ? TRAP_COST[Tm.traps.length] : null; const poor = c != null && p.res[2] < c && !g.cfg.freeShop; return `<button class="si${c == null ? ' own' : ''}${poor ? ' poor' : ''}${c != null && !poor ? ' ok' : ''}" data-a="trap" data-v="${t.id}"><span class="ic svg">${TRAP_IC[t.id] || ''}</span><b>${esc(L(t))}</b><small>${esc(T(t.d[0], t.d[1]))}</small><span class="pr">${c == null ? '<span class="okb">' + T('Đầy', 'Full') + '</span>' : rc([0, 0, c, 0])}</span></button>`; }).join('')}</div></div>`;
    }
    this.el.className = 'shop ' + this.kind;
    this.el.innerHTML = `<div class="shead"><h3>${this.kind === 'shop' ? T('Cửa hàng', 'Item shop') : T('Nâng cấp đội', 'Team upgrades')}</h3>${resBar}<button class="sx" data-a="close" aria-label="${T('Đóng', 'Close')}">✕</button></div>${body}
      <div class="sfoot"><div class="shb" aria-label="${T('Thanh vật phẩm – kéo để đổi chỗ', 'Hotbar – drag to rearrange')}">${p.inv.map((q, i) => `<button class="ss${p.sel === i ? ' on' : ''}" data-v="${i}">${q ? `<img src="${itemIcon(atlas, q.id, p.team)}" alt="">${q.n > 1 || (ITEMS[q.id] && ITEMS[q.id].kind === 'block') ? `<b>${q.n}</b>` : ''}` : ''}<em>${i + 1}</em></button>`).join('')}</div><small class="shbh">${T('Kéo ô để sắp xếp', 'Drag to rearrange')}</small></div>
      <p class="shint">${Hub.isTouch ? '' : (() => { const k = this.app.input && this.app.input.binds && this.app.input.binds.shop; const n = k && k[0] ? keyName(k[0], T) + ' ' + T('hoặc', 'or') + ' ' : ''; return n + T('Esc để đóng · 1–9 mua nhanh · ← → đổi mục · giữ để mua liên tục · trận đấu vẫn tiếp diễn!', 'Esc to close · 1–9 quick buy · ← → switch tab · hold to keep buying · the match keeps going!'); })()}</p>`;
    const nb = this.el.querySelector('.sbody'); if (nb) { nb.dataset.cat = this.kind + this.cat; if (keepTop) nb.scrollTop = keepTop; }
    const tb = this.el.querySelector('.stabs'); if (tb) { if (this.tabX != null) { tb.scrollLeft = this.tabX; tb.scrollTop = this.tabY || 0; } const on = tb.querySelector('.on'); if (on && this.tabFocus) { this.tabFocus = false; on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } this.tabArrows(); requestAnimationFrame(() => this.tabArrows()); }
  }
  onClick(e, b) {
    b = b || e.target.closest('[data-a]'); if (!b) return; e.stopPropagation();
    { const tb = this.el && this.el.querySelector('.stabs'); if (tb) { this.tabX = tb.scrollLeft; this.tabY = tb.scrollTop; } }
    const g = this.app.game, p = this.app.humans[this.hi], a = b.dataset.a, v = b.dataset.v;
    if (a === 'close') { this.app.closeShop(this.hi); return; }
    if (a === 'cat') { this.cat = v; this.tabFocus = true; this.app.sfx('click'); this.render(); return; }
    if (a === 'tabs') { const tb = this.el.querySelector('.stabs'); if (tb) { const v2 = getComputedStyle(tb).flexDirection === 'column'; const k = (+v || 1) * (v2 ? tb.clientHeight : tb.clientWidth) * 0.7; tb.scrollBy({ left: v2 ? 0 : k, top: v2 ? k : 0, behavior: 'smooth' }); setTimeout(() => this.tabArrows(), 350); } return; }
    if (a === 'pin') { this.togglePin(v); return; }
    let r;
    // [online] khách: gửi yêu cầu mua cho chủ phòng kiểm tra (kết quả về sau qua app.shopResult); hết tiền thì báo ngay
    if (this.app.net && !this.app.net.host && this.app.state === 'match' && (a === 'buy' || a === 'upg' || a === 'trap')) {
      const e2 = a === 'buy' ? SHOP.find((x) => x.id === v) : null; const c2 = e2 ? g.shopCost(p, e2) : a === 'upg' ? [0, 0, g.upgCost(p.team, v) || 0, 0] : [0, 0, TRAP_COST[(g.teams[p.team].traps || []).length] || 99, 0];
      if (c2 && !g.canAfford(p, c2) && !g.cfg.freeShop) r = 'poor'; else if (e2 && g.owned(p, e2)) r = 'owned'; else { this.app.net.buy(a, v); b.classList.add('flash'); this.app.sfx('click'); this.lastR = 'ok'; return; }
    } else
    if (a === 'buy') r = g.buy(p, v); else if (a === 'upg') r = g.buyUpgrade(p, v); else if (a === 'trap') r = g.buyTrap(p, v);
    this.lastR = r;
    if (r === 'ok') { b.classList.add('flash'); this.app.onBought(this.hi, v); if (!this.hold) setTimeout(() => this.render(), 120); }
    else { this.app.sfx('poor'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); const msg = { poor: T('Không đủ tài nguyên', 'Not enough resources'), full: T('Túi đồ đầy', 'Inventory full'), owned: T('Đã sở hữu', 'Already owned'), max: T('Đã tối đa', 'Maxed out') }[r]; if (msg) this.app.huds[this.hi].popup(msg, 'bad'); }
  }
}
