// Thủ Giường – màn hình menu, thiết lập trận, cửa hàng, nâng cấp đội, tạm dừng, cài đặt, hồ sơ
import { SHOP, SHOP_CATS, ITEMS, UPGRADES, TRAPS, TRAP_COST, RES, THEMES, TEAMS, TOOL_TIERS } from './data.js';
import { itemIcon, SKINS, warmIcons } from './atlas.js';
import { DIFF } from './ai.js';
import { CAMPAIGN, COURSES, dailyCfg, MODS } from './modes.js';
import { AURAS, KILLFX, xpNeed, nextUnlock } from './prog.js';
import { resIcon, ICO, uiK } from './hud.js';
import { ctlK, setCtlK } from './input.js';
import { ACTIONS, GROUPS, resolveKeys, assignKey, diffKeys, keyName, DEFAULT_KEYS } from './keys.js'; // [keys]
const Hub = window.Hub; const T = (vi, en) => Hub.t(vi, en);
const L = (o) => T(o.vi, o.en);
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

export class UI {
  constructor(root, app) { this.root = root; this.app = app; this.layer = document.createElement('div'); this.layer.className = 'menus'; root.appendChild(this.layer); this.qs = app.prof.quick || { teams: 2, size: 1, diff: 1, theme: -1 };
    this.applyScale(); addEventListener('resize', () => this.applyScale()); if (window.TGOrient) window.TGOrient.onChange(() => this.applyScale()); }
  // [ui] --m cho menu/tạm dừng theo cỡ màn hình × cài đặt "Cỡ giao diện"; báo cho phần cảm ứng
  applyScale() {
    const O = window.TGOrient || { w: innerWidth, h: innerHeight }; const k = uiK(this.app.prof.set);
    const m = Math.max(0.9, Math.min(2, Math.min(O.w / 1100, O.h / 620))) * k; document.documentElement.style.setProperty('--m', m.toFixed(3) + 'px');
    const inp = this.app.input; if (inp && inp.uiK !== k) { inp.uiK = k; inp.layoutTouch(); }
  }
  clear() { this.keysOff(); this.layer.innerHTML = ''; this.layer.className = 'menus'; this._map = null; }
  click() { this.app.sfx('click'); }
  screen(cls, html) { this.keysOff(); this.layer.className = 'menus on ' + cls; this.layer.innerHTML = html; this.layer.scrollTop = 0; return this.layer; }
  // [fix] một trình nghe duy nhất cho lớp menu, bảng hành động của màn hình đang mở thay thế bảng cũ
  // (trước đây mỗi màn hình gắn thêm một trình nghe → bấm "Vào trận" sau khi đã xem Chiến dịch gọi cả hai hành động)
  bind(box, map) { if (box !== this.layer) { box.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; this.click(); const f = map[b.dataset.a]; if (f) f(b.dataset.v, b); }); return; }
    this._map = map; if (this._bound) return; this._bound = true;
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || !this._map) return; const f = this._map[b.dataset.a]; if (!f) return; this.click(); f(b.dataset.v, b); }); }
  // ---------- menu chính ----------
  main() {
    this.applyScale();
    const a = this.app, p = a.prof; const need = xpNeed(p.level); const q = this.qs;
    const nu = nextUnlock(p.level); const net = !!(Hub.net && Hub.net.supported); // [online]
    // [lobby] sảnh kiểu các máy chủ cùng thể loại: chọn chế độ (Đơn/Đôi/3v3v3v3/4v4v4v4/1v1) + bản đồ + độ khó → CHƠI NGAY
    const md = modeOf(q); const th = q.theme >= 0 ? THEMES[q.theme] : null;
    const box = this.screen('main', `
      <div class="logo"><div class="lg1">${T('THỦ GIƯỜNG', 'BED GUARD')}</div><div class="lg2">${T('ĐẠI CHIẾN KHỐI', 'BLOCK BATTLE')}</div></div>
      <div class="lobby${net ? ' has-net' : ''}">
        <section class="playp">
          <div class="pmodes" role="radiogroup" aria-label="${T('Chế độ', 'Mode')}">${PLAY_MODES.map((m) => `<button class="pm" data-a="mode" data-v="${m.id}" role="radio" aria-checked="${md === m}"><b>${esc(L(m))}</b><small>${m.teams} ${T('đội', 'teams')} × ${m.size}</small></button>`).join('')}${md ? '' : `<button class="pm" data-a="quick" role="radio" aria-checked="true"><b>${T('Tuỳ chỉnh', 'Custom')}</b><small>${q.teams} ${T('đội', 'teams')} × ${q.size}</small></button>`}</div>
          <div class="prow">
            <div class="pmap${th ? '' : ' rnd'}">${th ? `<img src="maps/${th.id}.webp" alt="" decoding="async">` : '<i>🎲</i>'}<button class="pma" data-a="map" data-v="-1" aria-label="${T('Bản đồ trước', 'Previous map')}">‹</button><span><small>${T('Bản đồ', 'Map')}</small><b>${th ? esc(L(th)) : T('Ngẫu nhiên', 'Random')}</b></span><button class="pma" data-a="map" data-v="1" aria-label="${T('Bản đồ sau', 'Next map')}">›</button></div>
            <div class="pdiff"><small>${T('Máy', 'Bots')}</small>${DIFF.map((d, i) => `<button data-a="diff" data-v="${i}" aria-pressed="${q.diff === i}">${esc(L(d))}</button>`).join('')}</div>
          </div>
          <div class="pgo"><button class="go play" data-a="play">▶ ${T('CHƠI NGAY', 'PLAY')}</button><button class="sb2 cust" data-a="quick" aria-label="${T('Tuỳ chỉnh trận', 'Custom match')}">⚙<span> ${T('Tuỳ chỉnh', 'Custom')}</span></button></div>
        </section>
        <section class="sidep">
          ${net ? `<button class="mb big net" data-a="online"><span>🌐</span><b>${T('Chơi online', 'Play online')}</b><small>${T('Cùng bạn bè · 2–8 người', 'With friends · 2–8 players')}</small></button>` : ''}
          <div class="side4">
            <button class="mb" data-a="camp"><span>📜</span><b>${T('Chiến dịch', 'Campaign')}</b><small>${Object.values(p.camp).reduce((s, v) => s + v, 0)}/36 ★</small></button>
            <button class="mb" data-a="two"><span>👥</span><b>${T('2 người', '2 players')}</b><small>${T('Chia đôi màn hình', 'Split screen')}</small></button>
            <button class="mb" data-a="prac"><span>🧱</span><b>${T('Luyện tập', 'Practice')}</b><small>${T('Bắc cầu · sân tập', 'Bridging · arena')}</small></button>
            <button class="mb" data-a="daily"><span>📅</span><b>${T('Thử thách', 'Daily')}</b><small>${p.daily[Hub.daily.key] ? '✓ ' + T('Đã xong', 'Done') : '×2 XP'}</small></button>
          </div>
        </section>
      </div>
      <div class="mbot"><div class="lvbar"><b>${T('Cấp', 'Lv')} ${p.level}</b><i><u style="width:${Math.round(p.xp / need * 100)}%"></u></i><small>${p.xp}/${need} XP${nu ? ' · ' + T('Mở khoá tiếp', 'Next unlock') + ': ' + esc(L(nu)) + ' (' + T('cấp', 'lv') + ' ' + nu.lvl + ')' : ''}</small></div>
      <div class="mfoot"><button class="sb2" data-a="prof">🎖️ <span>${T('Hồ sơ', 'Profile')}</span></button><button class="sb2" data-a="set">⚙️ <span>${T('Cài đặt', 'Settings')}</span></button><button class="sb2" data-a="help">❔ <span>${T('Hướng dẫn', 'How to play')}</span></button>${Hub.inFrame ? `<button class="sb2 mexit" data-a="exit" aria-label="${T('Thoát game', 'Exit game')}">⏏ <span>${T('Thoát', 'Exit')}</span></button>` : ''}</div></div>`);
    const re = () => { a.prof.quick = q; this.main(); };
    this.bind(box, { quick: () => this.quick(), camp: () => this.camp(), two: () => this.two(), prac: () => this.prac(), daily: () => this.daily(), prof: () => this.profile(), set: () => this.settings(() => this.main()), help: () => a.showHelp(), online: () => a.openOnline(), exit: () => { try { Hub.exit(); } catch (e) { /* */ } },
      mode: (v) => { const m = PLAY_MODES.find((x) => x.id === v); if (m) { q.teams = m.teams; q.size = m.size; } re(); },
      map: (v) => { const n = THEMES.length + 1; q.theme = ((q.theme + 1 + (+v) + n) % n) - 1; re(); },
      diff: (v) => { q.diff = +v; re(); }, play: () => a.startQuick(q) });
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
      lb.on.forEach((on, s) => { if (!on || plan.team[s] !== t) return; k++; mem.push(`<li class="${s === net.me ? 'me' : ''}${lb.pick[s] < 0 ? ' auto' : ''}">${s === 0 ? '👑 ' : ''}${nm(s)}${s === net.me ? ' <em>' + T('bạn', 'you') + '</em>' : ''}${lb.pick[s] < 0 ? ' <i>' + T('tự chia', 'auto') + '</i>' : ''}</li>`); });
      for (; k < size; k++) mem.push(`<li class="bot">🤖 ${T('Máy', 'Bot')}</li>`);
      const mine = plan.team[net.me] === t;
      cards.push(`<button class="otm${mine ? ' mine' : ''}" data-a="team" data-v="${t}" style="--c:${tt.col}" aria-pressed="${lb.pick[net.me] === t}"><b>${T('Đội', 'Team')} ${esc(L(tt))}</b><ul>${mem.join('')}</ul>${mine ? '' : `<span class="ojoin">${T('Vào đội này', 'Join')}</span>`}</button>`);
    }
    const sum = `${c.teams} ${T('đội', 'teams')} · ${size} ${T('người/đội', 'per team')} · ${T('máy', 'bots')}: ${L(DIFF[c.diff])} · ${c.theme < 0 ? '🎲 ' + T('ngẫu nhiên', 'random') : esc(L(THEMES[c.theme]))}`;
    const box = this.screen('panel online', `
      <div class="ph"><button class="back" data-a="leave" aria-label="${T('Rời phòng', 'Leave room')}">‹</button><h2>🌐 ${T('Phòng', 'Room')} <span class="rcode">${esc(net.room.code)}</span></h2><span class="onum">👥 ${humans}</span></div>
      <p class="note">${host ? T('Bạn là chủ phòng. Mỗi người chọn đội (hoặc để tự chia), chỗ trống do máy chơi.', 'You are the host. Everyone picks a team (or stays on auto); empty slots are played by bots.') : T('Chọn đội của bạn – chủ phòng sẽ bắt đầu trận.', 'Pick your team – the host will start the match.')}</p>
      <div class="oteams" style="--n:${Math.min(4, c.teams)}">${cards.join('')}</div>
      <div class="seg oauto"><button data-a="team" data-v="-1" aria-pressed="${lb.pick[net.me] < 0}">🎲 ${T('Tự chia đội cho tôi', 'Auto-assign me')}</button>${host ? `<button data-a="auto">⚖ ${T('Chia đều tất cả', 'Balance everyone')}</button>` : ''}</div>
      ${host ? `<div class="form">
        <label>${T('Số đội', 'Teams')}</label>${this.seg('teams', [[2, '2'], [3, '3'], [4, '4'], [8, '8']], c.teams)}
        <label>${T('Người mỗi đội (máy lấp chỗ trống)', 'Players per team (bots fill gaps)')}</label>${this.seg('size', [[1, '1'], [2, '2'], [3, '3'], [4, '4']], c.size)}
        <label>${T('Độ khó máy', 'Bot difficulty')}</label>${this.seg('diff', DIFF.map((d, i) => [i, L(d)]), c.diff)}
        <label>${T('Bản đồ', 'Map')}</label>${this.mapPick(c.theme)}
      </div>` : `<p class="osum">${sum}</p>`}
      ${host ? `<div class="gobar"><button class="go" data-a="start">▶ ${T('Bắt đầu trận', 'Start match')}</button></div>` : `<div class="owait">⏳ ${T('Chờ chủ phòng bắt đầu…', 'Waiting for the host to start…')}</div>`}`);
    if (st) this.layer.scrollTop = st;
    this.bind(box, {
      leave: () => this.app.leaveOnline(), team: (v) => net.pickTeam(+v), auto: () => net.autoTeams(),
      seg: (v) => { const [k, val] = v.split(':'); net.setCfg(k, +val); }, start: () => net.start(),
    });
  }
  onlineResults(net, d) {
    const host = net.host, me = d.me; const tw = TEAMS[d.winner];
    const rows = d.rows.map((q) => `<tr class="${q === me ? 'me' : ''}${q.team === d.winner ? ' win' : ''}"><td><i style="background:${TEAMS[q.team].col}"></i>${esc(q.name)}</td><td>${q.kills}</td><td>${q.finals}</td><td>${q.beds}</td><td>${q.deaths}</td></tr>`).join('');
    this.screen('panel ores', `
      <div class="ph"><h2>${d.won ? '🏆 ' + T('CHIẾN THẮNG!', 'VICTORY!') : T('Thua rồi', 'Defeat')}</h2></div>
      <p class="note">${tw ? T('Đội ', 'Team ') + `<b style="color:${tw.col}">${esc(L(tw))}</b>` + T(' giành chiến thắng', ' wins') : T('Hoà', 'Draw')} · ${T('Hạng', 'Place')} ${d.rank}/${d.nT} · +${d.xp} XP${d.ups ? ' · ⬆ ' + T('Cấp', 'Lv') + ' ' + this.app.prof.level : ''}</p>
      <div class="otab"><table><thead><tr><th>${T('Người chơi', 'Player')}</th><th title="${T('Hạ gục', 'Kills')}">⚔</th><th title="${T('Hạ gục cuối', 'Final kills')}">☠</th><th title="${T('Giường phá', 'Beds')}">🛏</th><th title="${T('Chết', 'Deaths')}">✖</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="obtns">${host ? `<button class="go" data-a="again">▶ ${T('Ván mới', 'New round')}</button>` : `<div class="owait">⏳ ${T('Chờ chủ phòng mở ván mới…', 'Waiting for the host to start a new round…')}</div>`}<button class="sb2" data-a="leave">🚪 ${T('Rời phòng', 'Leave room')}</button></div>`);
    this.bind(this.layer, { again: () => net.toLobby(), leave: () => this.app.leaveOnline() });
  }
  // [world] chọn bản đồ bằng thẻ ảnh thu nhỏ (maps/<id>.webp)
  mapPick(cur) { return '<div class="mpick" data-seg="theme">' + [[-1, '🎲 ' + T('Ngẫu nhiên', 'Random'), '']].concat(THEMES.map((t, i) => [i, L(t), t.id])).map(([v, lab, id]) => `<button class="mcard${id ? '' : ' rnd'}" data-a="seg" data-v="theme:${v}" aria-pressed="${String(v) === String(cur)}">${id ? `<img src="maps/${id}.webp" alt="" loading="lazy" decoding="async">` : '<i>🎲</i>'}<b>${esc(lab)}</b></button>`).join('') + '</div>'; }
  seg(name, opts, cur) { return `<div class="seg" data-seg="${name}">` + opts.map(([v, lab]) => `<button data-a="seg" data-v="${name}:${v}" aria-pressed="${String(v) === String(cur)}">${lab}</button>`).join('') + '</div>'; }
  quick() {
    const q = this.qs;
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">‹</button><h2>⚔️ ${T('Đấu nhanh', 'Quick match')}</h2></div>
      <div class="form">
        <label>${T('Số đội', 'Teams')}</label>${this.seg('teams', [[2, '2 · ' + T('song đấu', 'duel')], [3, '3'], [4, '4'], [8, '8 · ' + T('vòng tròn', 'ring')]], q.teams)}
        <label>${T('Người mỗi đội (đồng đội là máy)', 'Players per team (bot teammates)')}</label>${this.seg('size', [[1, T('Đơn', 'Solo')], [2, T('Đôi', 'Doubles')]].concat(q.teams <= 4 ? [[3, '3'], [4, '4']] : []), q.size)}
        <label>${T('Độ khó máy', 'Bot difficulty')}</label>${this.seg('diff', DIFF.map((d, i) => [i, L(d)]), q.diff)}
        <label>${T('Bản đồ', 'Map')}</label>${this.mapPick(q.theme)}
      </div>
      <div class="gobar"><button class="go" data-a="go">▶ ${T('Vào trận', 'Start match')}</button></div>`);
    this.bind(box, { back: () => this.main(), seg: (v) => { const [k, val] = v.split(':'); q[k] = +val; if (q.teams > 4 && q.size > 2) q.size = 2; this.app.prof.quick = q; const st = this.layer.scrollTop; this.quick(); this.layer.scrollTop = st; }, go: () => this.app.startQuick(q) });
  }
  two() {
    const q = this.qs2 || (this.qs2 = { mode: 'vs', bots: 0, diff: 1, theme: -1 });
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">‹</button><h2>👥 ${T('2 người cùng máy', '2 players, one device')}</h2></div>
      <div class="form">
        <label>${T('Kiểu chơi', 'Mode')}</label>${this.seg('mode', [['vs', T('Đối đầu', 'Versus')], ['coop', T('Cùng đội đánh máy', 'Co-op vs bots')]], q.mode)}
        ${q.mode === 'vs' ? `<label>${T('Thêm đội máy', 'Extra bot teams')}</label>${this.seg('bots', [[0, '0'], [1, '1'], [2, '2']], q.bots)}` : ''}
        <label>${T('Độ khó máy', 'Bot difficulty')}</label>${this.seg('diff', DIFF.map((d, i) => [i, L(d)]), q.diff)}
        <label>${T('Bản đồ', 'Map')}</label>${this.mapPick(q.theme)}
        <p class="note">${Hub.isTouch ? T('Mỗi người giữ một nửa màn hình: cần ảo bên trái, nút bấm bên phải của nửa mình.', 'Each player holds one half of the screen: stick on the left, buttons on the right of your half.') : T('Người 1: W A S D + chuột (nhấp để khoá chuột), Space nhảy, Shift ngồi, 1–9 chọn đồ, E cửa hàng.<br>Người 2: phím mũi tên đi, I J K L nhìn, U đánh, O đặt/dùng, Enter nhảy, M ngồi, Y/P đổi đồ, H cửa hàng.<br>Tay cầm: mỗi tay cầm điều khiển một người.', 'Player 1: W A S D + mouse (click to lock), Space jump, Shift sneak, 1–9 items, E shop.<br>Player 2: arrows move, I J K L look, U attack, O place/use, Enter jump, M sneak, Y/P items, H shop.<br>Gamepads: one pad per player.')}</p>
      </div>
      <div class="gobar"><button class="go" data-a="go">▶ ${T('Bắt đầu', 'Start')}</button></div>`);
    this.bind(box, { back: () => this.main(), seg: (v) => { const [k, val] = v.split(':'); q[k] = isNaN(+val) ? val : +val; const st = this.layer.scrollTop; this.two(); this.layer.scrollTop = st; }, go: () => this.app.startTwo(q) });
  }
  camp() {
    const p = this.app.prof; let open = true;
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">‹</button><h2>📜 ${T('Chiến dịch', 'Campaign')}</h2></div>
      <p class="note">${T('★ hoàn thành · ★★ không chết lần nào · ★★★ nhanh hơn thời gian chuẩn', '★ complete · ★★ never die · ★★★ beat the par time')}</p>
      <div class="clist">${CAMPAIGN.map((c, i) => { const st = p.camp[c.id] || 0; const lock = !open; if (!st) open = false; return `<button class="cm${lock ? ' lock' : ''}" data-a="${lock ? '' : 'go'}" data-v="${i}" ${lock ? 'disabled' : ''}><em>${i + 1}</em><span><b>${esc(L(c))}</b><small>${esc(T(c.d[0], c.d[1]))}</small></span><i>${lock ? '🔒' : '★'.repeat(st) + '<s>' + '★'.repeat(3 - st) + '</s>'}</i></button>`; }).join('')}</div>`);
    this.bind(box, { back: () => this.main(), go: (v) => this.app.startCampaign(+v) });
  }
  prac() {
    const p = this.app.prof; const medal = (c) => { const b = p.prac[c.id]; if (!b) return '—'; return (b <= c.medal[0] ? '🥇' : b <= c.medal[1] ? '🥈' : b <= c.medal[2] ? '🥉' : '') + ' ' + b.toFixed(1) + 's'; };
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">‹</button><h2>🧱 ${T('Luyện tập', 'Practice')}</h2></div>
      <h3>${T('Bài bắc cầu (khối vô hạn, tính giờ)', 'Bridging courses (infinite blocks, timed)')}</h3>
      <div class="clist">${COURSES.map((c, i) => `<button class="cm" data-a="course" data-v="${i}"><em>${i + 1}</em><span><b>${esc(L(c))}</b><small>🥇 ${c.medal[0]}s · 🥈 ${c.medal[1]}s · 🥉 ${c.medal[2]}s</small></span><i>${medal(c)}</i></button>`).join('')}</div>
      <h3>${T('Sân tập', 'Training arena')}</h3>
      <div class="clist"><button class="cm" data-a="arena"><em>🎯</em><span><b>${T('Sân tập tự do', 'Free training')}</b><small>${T('Mua miễn phí mọi thứ, thử vũ khí trên bù nhìn, tập phá giường', 'Everything is free – try weapons on dummies, practice breaking beds')}</small></span><i>›</i></button></div>`);
    this.bind(box, { back: () => this.main(), course: (v) => this.app.startCourse(+v), arena: () => this.app.startArena() });
  }
  daily() {
    const d = dailyCfg(Hub.daily.seed); const done = this.app.prof.daily[Hub.daily.key];
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">‹</button><h2>📅 ${T('Thử thách ngày', 'Daily challenge')} · ${Hub.daily.label()}</h2></div>
      <div class="dcard"><p><b>${T('Bản đồ', 'Map')}:</b> ${esc(L(THEMES[d.theme]))}</p><p><b>${T('Biến thể', 'Twist')}:</b> ${esc(L(d.mod))}</p><p><b>${T('Đối thủ', 'Opponents')}:</b> ${d.teams - 1} ${T('đội', 'teams')} · ${esc(L(DIFF[d.diff]))}</p><p>${done ? '✓ ' + T('Bạn đã thắng thử thách hôm nay! Chơi lại để luyện tay.', 'You beat today\'s challenge! Replay for practice.') : T('Thắng để nhận gấp đôi XP.', 'Win to earn double XP.')}</p></div>
      <button class="go" data-a="go">▶ ${T('Chiến!', 'Fight!')}</button>`);
    this.bind(box, { back: () => this.main(), go: () => this.app.startDaily(d) });
  }
  profile(tab = 'look') {
    const a = this.app, p = a.prof, s = p.stats;
    const lockTxt = (lv) => '🔒 ' + T('Cấp', 'Lv') + ' ' + lv;
    const ach = (Hub.meta.achievements || []); const un = Hub.unlocked() || {};
    const box = this.screen('panel wide', `
      <div class="ph"><button class="back" data-a="back">‹</button><h2>🎖️ ${T('Hồ sơ', 'Profile')} · ${T('Cấp', 'Level')} ${p.level}</h2></div>
      ${this.seg('tab', [['look', T('Trang phục', 'Looks')], ['stats', T('Thống kê', 'Stats')], ['ach', T('Thành tích', 'Achievements')]], tab)}
      ${tab === 'look' ? `
      <div class="lookrow"><canvas class="skprev" width="240" height="300"></canvas><div class="looks">
        <h3>${T('Nhân vật', 'Character')}</h3><div class="chips">${SKINS.map((k) => `<button class="chip${p.skin === k.id ? ' on' : ''}" data-a="${p.level >= k.lvl ? 'skin' : ''}" data-v="${k.id}" ${p.level >= k.lvl ? '' : 'disabled'}>${esc(L(k))}${p.level >= k.lvl ? '' : '<small>' + lockTxt(k.lvl) + '</small>'}</button>`).join('')}</div>
        <h3>${T('Màu da', 'Skin tone')}</h3><div class="chips">${[0, 1, 2, 3, 4].map((t) => `<button class="chip tone t${t}${p.tone === t ? ' on' : ''}" data-a="tone" data-v="${t}" aria-label="${t + 1}"></button>`).join('')}</div>
        <h3>${T('Hào quang vũ khí', 'Weapon aura')}</h3><div class="chips">${AURAS.map((k) => `<button class="chip${p.aura === k.id ? ' on' : ''}" data-a="${p.level >= k.lvl ? 'aura' : ''}" data-v="${k.id}" ${p.level >= k.lvl ? '' : 'disabled'}>${esc(L(k))}${p.level >= k.lvl ? '' : '<small>' + lockTxt(k.lvl) + '</small>'}</button>`).join('')}</div>
        <h3>${T('Hiệu ứng hạ gục', 'Kill effect')}</h3><div class="chips">${KILLFX.map((k) => `<button class="chip${p.killfx === k.id ? ' on' : ''}" data-a="${p.level >= k.lvl ? 'kfx' : ''}" data-v="${k.id}" ${p.level >= k.lvl ? '' : 'disabled'}>${esc(L(k))}${p.level >= k.lvl ? '' : '<small>' + lockTxt(k.lvl) + '</small>'}</button>`).join('')}</div>
      </div></div>` : tab === 'stats' ? `
      <div class="stats">${[[T('Trận', 'Matches'), s.matches], [T('Thắng', 'Wins'), s.wins], [T('Tỉ lệ thắng', 'Win rate'), s.matches ? Math.round(s.wins / s.matches * 100) + '%' : '—'], [T('Hạ gục', 'Kills'), s.kills], [T('Hạ gục cuối', 'Final kills'), s.finals], [T('Giường đã phá', 'Beds broken'), s.beds], [T('Số lần chết', 'Deaths'), s.deaths], [T('K/D', 'K/D'), (s.kills / Math.max(1, s.deaths)).toFixed(2)], [T('Đẩy xuống vực', 'Void knockouts'), s.voids], [T('Khối đã đặt', 'Blocks placed'), s.placed], [T('Khối đã phá', 'Blocks broken'), s.broken], [T('Thời gian chơi', 'Time played'), Math.round(s.time / 60) + ' ' + T('phút', 'min')]].map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>` : `
      <div class="achl">${ach.map((x) => `<div class="ac${un[x.id] ? ' on' : ''}"><span>${x.icon}</span><b>${esc(T(x.name, x.name_en))}</b><small>${esc(T(x.desc, x.desc_en))}</small></div>`).join('')}</div>`}`);
    this.bind(box, { back: () => { a.saveProf(); this.main(); }, seg: (v) => this.profile(v.split(':')[1]), skin: (v) => { p.skin = v; this.profile(); }, tone: (v) => { p.tone = +v; this.profile(); }, aura: (v) => { p.aura = v; this.profile(); }, kfx: (v) => { p.killfx = v; this.profile(); } });
    const cv = box.querySelector('.skprev'); if (cv) a.previewSkin(cv);
  }
  settings(back) {
    const s = this.app.prof.set;
    const rng = (k, lab, mn, mx, st, fmt) => `<label class="rg">${lab}<input type="range" min="${mn}" max="${mx}" step="${st}" value="${s[k]}" data-k="${k}"><output>${fmt ? fmt(s[k]) : s[k]}</output></label>`;
    const tg = (k, lab) => `<button class="tgl" data-a="tg" data-v="${k}" role="switch" aria-checked="${!!s[k]}">${lab}<i></i></button>`;
    const box = this.screen('panel', `
      <div class="ph"><button class="back" data-a="back">‹</button><h2>⚙️ ${T('Cài đặt', 'Settings')}</h2></div>
      <div class="form">
        <label>${T('Cỡ giao diện (nút, chữ, thanh vật phẩm)', 'UI size (buttons, text, hotbar)')}</label>${this.seg('ui', [[0, T('Nhỏ', 'Small')], [1, T('Vừa', 'Normal')], [2, T('Lớn', 'Large')]], s.ui == null ? 1 : s.ui)}
        ${Hub.isTouch ? `<label class="rg ctlk">${T('Cỡ nút cảm ứng (chung mọi game)', 'Touch button size (all games)')}<input type="range" min="80" max="140" step="5" value="${Math.round(ctlK() * 100)}" data-g="ctlK"><output>${Math.round(ctlK() * 100)}%</output></label>` : ''}
        ${rng('sens', T('Độ nhạy nhìn', 'Look sensitivity'), 0.3, 2.5, 0.05, (v) => (+v).toFixed(2))}
        ${rng('fov', T('Góc nhìn (FOV)', 'Field of view'), 60, 100, 1)}
        <label>${T('Chất lượng đồ hoạ', 'Graphics quality')}</label>${this.seg('quality', [[-1, T('Tự động', 'Auto')], [0, T('Mượt', 'Fast')], [1, T('Đẹp', 'Pretty')], [2, T('Sắc nét nhất', 'Sharpest')]], s.quality)}
        <label>${T('Góc máy mặc định', 'Default camera')}</label>${this.seg('cam', [[0, T('Thứ nhất', 'First person')], [1, T('Thứ ba', 'Third person')]], s.cam)}
        ${tg('autoJump', T('Tự nhảy bậc (cảm ứng/tay cầm)', 'Auto-jump (touch/gamepad)'))}
        ${tg('autoSprint', T('Luôn chạy nhanh', 'Always sprint'))}
        ${tg('invertY', T('Đảo trục dọc', 'Invert look Y'))}
        ${tg('bob', T('Lắc góc nhìn khi đi', 'View bobbing'))}
        ${tg('shake', T('Rung màn hình', 'Screen shake'))}
        ${tg('hints', T('Gợi ý trong trận', 'In-game hints'))}
        ${this.app.input && this.app.input.tz && this.app.state === 'match' && this.app.humans.length === 1 ? `<button class="sb2 keysbtn" data-a="tedit">📱 ${T('Bố cục nút cảm ứng (kéo đổi chỗ, đổi cỡ, độ rõ)', 'Touch button layout (move, resize, opacity)')}</button>` : Hub.isTouch ? `<p class="note">📱 ${T('Muốn đổi chỗ / cỡ các nút cảm ứng: vào trận → ⏸ Tạm dừng → Cài đặt → Bố cục nút cảm ứng.', 'To move / resize touch buttons: start a match → ⏸ Pause → Settings → Touch button layout.')}</p>` : ''}
        <button class="sb2 keysbtn" data-a="keys">⌨️ ${T('Phím điều khiển (đổi phím bàn phím & chuột)', 'Controls (rebind keyboard & mouse)')}</button>
      </div>`);
    this.bind(box, { back: () => { this.app.saveProf(); back(); }, seg: (v) => { const [k, val] = v.split(':'); s[k] = +val; this.app.applySettings(); this.applyScale(); const st = this.layer.scrollTop; this.settings(back); this.layer.scrollTop = st; }, tg: (k, b) => { s[k] = !s[k]; b.setAttribute('aria-checked', s[k]); this.app.applySettings(); }, keys: () => { this.app.saveProf(); this.keysPanel(() => this.settings(back)); }, tedit: () => { this.app.saveProf(); this.touchEdit(() => this.settings(back)); } });
    box.addEventListener('input', (e) => { const g = e.target.closest('[data-g="ctlK"]'); if (g) { setCtlK(+g.value / 100); g.nextElementSibling.textContent = g.value + '%'; this.app.input && this.app.input.layoutTouch && this.app.input.layoutTouch(); return; } });
    box.addEventListener('input', (e) => { const r = e.target.closest('[data-k]'); if (!r) return; s[r.dataset.k] = +r.value; r.nextElementSibling.textContent = r.dataset.k === 'sens' ? (+r.value).toFixed(2) : r.value; this.app.applySettings(); });
  }
  // ---------- [keys] bảng đổi phím: bấm ô → bấm phím / nút chuột mới; trùng → đổi chỗ với hành động kia; Esc huỷ; Del/⌫ xoá ô ----------
  keysOff() { if (this._kOff) { const f = this._kOff; this._kOff = null; f(); } }
  keysPanel(back, msg) {
    const a = this.app, s = a.prof.set; const keys = resolveKeys(s.keys);
    const row = ([id, , vi, en]) => `<div class="krow"><span>${esc(T(vi, en))}</span>${[0, 1].map((k) => `<button class="kb${keys[id][k] ? '' : ' empty'}${keys[id][k] !== DEFAULT_KEYS[id][k] ? ' chg' : ''}" data-a="bind" data-v="${id}|${k}" aria-label="${esc(T(vi, en))} ${k + 1}">${esc(keyName(keys[id][k], T))}</button>`).join('')}</div>`;
    const box = this.screen('panel keys', `
      <div class="ph"><button class="back" data-a="back">‹</button><h2>⌨️ ${T('Phím điều khiển', 'Controls')}</h2><button class="sb2" data-a="reset">↺ ${T('Mặc định', 'Defaults')}</button></div>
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
      <b>✋ ${T('Kéo nút để đổi chỗ · chạm nút rồi chỉnh cỡ', 'Drag buttons to move · tap one, then resize')}</b>
      <label>${T('Cỡ nút', 'Size')} <input type="range" min="0.6" max="1.8" step="0.05" data-t="k"></label>
      <label>${T('Độ rõ', 'Opacity')} <input type="range" min="0.3" max="1" step="0.05" data-t="o" value="${s.tbo}"></label>
      <span class="tebtn"><button class="sb2" data-a="reset">↺ ${T('Mặc định', 'Defaults')}</button><button class="go" data-a="done">✓ ${T('Xong', 'Done')}</button></span></div>`);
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
  return `<span class="stat" title="${T('Sát thương / giây', 'Damage per second')}">⚔${it.dmg}${it.rapid ? '×' : ''} · ${dps.toFixed(1)}/s</span>`;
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
  show(kind) { this.kind = kind; if (!this.el) { this.el = document.createElement('div'); this.el.className = 'shop'; this.view.appendChild(this.el); this.wire(this.el); } this.render(); }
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
      // nút đóng / mũi tên phản hồi ngay lúc nhấn (không cần chờ nhả)
      if (b && (b.dataset.a === 'close' || b.dataset.a === 'tabs')) { e.preventDefault(); this.onClick(e, b); d = null; return; }
      if (d.mouse && sc) { try { el.setPointerCapture(e.pointerId); } catch (err) { /* */ } }
    });
    el.addEventListener('pointermove', (e) => {
      if (this.sd) { this.slotMove(e); return; }
      if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) > TH) { d.moved = true; if (d.b) d.b.classList.remove('press'); }
      if (d.moved && d.mouse && d.sc) { if (d.sc.classList.contains('sbody')) d.sc.scrollTop = d.st - dy; else { d.sc.scrollLeft = d.sl - dx; d.sc.scrollTop = d.st - dy; } this.tabArrows(); }
    });
    const up = (e) => { if (this.sd && e.pointerId === this.sd.id) { this.slotUp(e); return; } if (!d || e.pointerId !== d.id) return; const q = d; d = null; if (q.b) q.b.classList.remove('press'); try { el.releasePointerCapture(e.pointerId); } catch (err) { /* */ }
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
      h.classList.toggle('tip', !!tp); h.innerHTML = tp ? `<b>${esc(tp[0])}</b> · ${esc(tp[1])}${tp[2] ? ' · ' + tp[2] : ''}` : h.dataset.def; });
  }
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
  close() { if (this.el) { this.el.remove(); this.el = null; } }
  // chỉ vẽ lại khi tài nguyên/túi đồ/nâng cấp thay đổi (vẽ lại liên tục làm mất vị trí cuộn và nuốt cú bấm)
  sig() { const g = this.app.game, p = this.app.humans[this.hi]; if (!p) return ''; const Tm = g.teams[p.team] || {}; return [this.kind, this.cat, p.res.join(), p.armor, JSON.stringify(p.tiers), p.inv.map((s) => s ? s.id + ':' + s.n : '-').join(), p.sel, JSON.stringify(Tm.upg || {}), (Tm.traps || []).join(), (this.app.prof && this.app.prof.qb || []).join()].join('|'); }
  refresh() { if (this.el && !this.sd && this.sig() !== this.lastSig) this.render(); }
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
      body = `<div class="stw"><button class="sarr l" data-a="tabs" data-v="-1" aria-label="${T('Mục trước', 'Previous')}">‹</button><div class="stabs" role="tablist">${cats.map((c) => `<button role="tab" aria-selected="${c.id === this.cat}" data-a="cat" data-v="${c.id}" class="${c.id === this.cat ? 'on' : ''}">${c.id === 'quick' ? STAR : `<img src="${c.ic === 'armor' ? itemIcon(atlas, 'armor') : itemIcon(atlas, c.ic, p.team)}" alt="">`}<span>${esc(L(c))}</span></button>`).join('')}</div><button class="sarr r" data-a="tabs" data-v="1" aria-label="${T('Mục sau', 'Next')}">›</button></div>
        <div class="sbody"><div class="sgrid${quick ? ' quick' : ''}">${list.map((e) => { const owned = g.owned(p, e); const c = g.shopCost(p, e); const id = e.arm ? 'armor' : g.shopItemFor(p, e); const it = ITEMS[id]; const name = e.arm ? T(['', 'Giáp xích', 'Giáp sắt', 'Giáp pha lê', 'Giáp hắc ngọc'][e.arm], ['', 'Chain armor', 'Iron armor', 'Crystal armor', 'Darkstone armor'][e.arm]) : L(it);
          const done = owned || !c; const poor = !done && c && !g.canAfford(p, c) && !g.cfg.freeShop; tips[e.id] = [name, T(e.d[0], e.d[1]), done ? '' : poor ? need(c) : g.cfg.freeShop ? '' : rc(c)]; return `<button class="si${done ? ' own' : ''}${poor ? ' poor' : ''}${!done && !poor ? ' ok' : ''}" data-a="buy" data-v="${e.id}"><span class="ic"><img src="${itemIcon(atlas, id, p.team)}" alt="">${e.n > 1 ? `<em>×${e.n}</em>` : ''}${e.arm ? `<em class="tier">${['', 'I', 'II', 'III'][e.arm]}</em>` : ''}</span><b>${esc(name)}</b><small>${esc(T(e.d[0], e.d[1]))}</small><span class="pr">${done ? '<span class="okb">✓ ' + T('Đã có', 'Owned') + '</span>' : g.cfg.freeShop ? '<span class="okb">' + T('Miễn phí', 'Free') + '</span>' : rc(c)}${statChips(it)}</span><i class="qpin${qids.includes(e.id) ? ' on' : ''}" data-a="pin" data-v="${e.id}" role="button" aria-label="${T('Ghim vào Mua nhanh', 'Pin to Quick buy')}">${qids.includes(e.id) ? '★' : '☆'}</i></button>`; }).join('')}</div>${quick ? `<p class="qhelp">${T('Bấm ☆ trên món bất kỳ để ghim / bỏ ghim khỏi trang Mua nhanh.', 'Tap ☆ on any item to pin / unpin it on Quick buy.')}</p>` : ''}</div>`;
    } else {
      const Tm = g.teams[p.team];
      body = `<div class="sbody"><div class="sgrid upg">${UPGRADES.map((u) => { const lv = Tm.upg[u.id], c = g.upgCost(p.team, u.id); const poor = c != null && p.res[2] < c && !g.cfg.freeShop; tips[u.id] = [L(u), T(u.d[0], u.d[1]), c == null ? '' : poor ? need([0, 0, c, 0]) : rc([0, 0, c, 0])]; return `<button class="si${c == null ? ' own' : ''}${poor ? ' poor' : ''}${c != null && !poor ? ' ok' : ''}" data-a="upg" data-v="${u.id}"><span class="ic"><img src="${u.ic === 'armor' ? itemIcon(atlas, 'armor') : itemIcon(atlas, u.ic, p.team)}" alt=""></span><b>${esc(L(u))} ${u.max > 1 ? '<i class="lv">' + '●'.repeat(lv) + '○'.repeat(u.max - lv) + '</i>' : ''}</b><small>${esc(T(u.d[0], u.d[1]))}</small><span class="pr">${c == null ? '<span class="okb">✓ ' + T('Tối đa', 'Maxed') + '</span>' : rc([0, 0, c, 0])}</span></button>`; }).join('')}</div>
        <h4>${T('Bẫy đảo', 'Island traps')} <small>${T('kích hoạt khi kẻ địch đặt chân lên đảo', 'trigger when an enemy sets foot on your island')}</small><span class="tq">${[0, 1, 2].map((k) => { const t = Tm.traps[k]; return `<i class="${t ? 'on' : ''}" title="${t ? esc(L(TRAPS.find((x) => x.id === t))) : ''}">${t ? TRAP_IC[t] || '' : ''}</i>`; }).join('')}</span></h4>
        <div class="sgrid upg">${TRAPS.map((t) => { const c = Tm.traps.length < 3 ? TRAP_COST[Tm.traps.length] : null; const poor = c != null && p.res[2] < c && !g.cfg.freeShop; return `<button class="si${c == null ? ' own' : ''}${poor ? ' poor' : ''}${c != null && !poor ? ' ok' : ''}" data-a="trap" data-v="${t.id}"><span class="ic svg">${TRAP_IC[t.id] || ''}</span><b>${esc(L(t))}</b><small>${esc(T(t.d[0], t.d[1]))}</small><span class="pr">${c == null ? '<span class="okb">' + T('Đầy', 'Full') + '</span>' : rc([0, 0, c, 0])}</span></button>`; }).join('')}</div></div>`;
    }
    this.el.className = 'shop ' + this.kind;
    this.el.innerHTML = `<div class="shead"><h3>${this.kind === 'shop' ? T('Cửa hàng', 'Item shop') : T('Nâng cấp đội', 'Team upgrades')}</h3>${resBar}<button class="sx" data-a="close" aria-label="${T('Đóng', 'Close')}">✕</button></div>${body}
      <div class="sfoot"><div class="shb" aria-label="${T('Thanh vật phẩm – kéo để đổi chỗ', 'Hotbar – drag to rearrange')}">${p.inv.map((q, i) => `<button class="ss${p.sel === i ? ' on' : ''}" data-v="${i}">${q ? `<img src="${itemIcon(atlas, q.id, p.team)}" alt="">${q.n > 1 || (ITEMS[q.id] && ITEMS[q.id].kind === 'block') ? `<b>${q.n}</b>` : ''}` : ''}<em>${i + 1}</em></button>`).join('')}</div><small class="shbh">${T('Kéo ô để sắp xếp', 'Drag to rearrange')}</small></div>
      <p class="shint">${Hub.isTouch ? '' : (() => { const k = this.app.input && this.app.input.binds && this.app.input.binds.shop; const n = k && k[0] ? keyName(k[0], T) + ' ' + T('hoặc', 'or') + ' ' : ''; return n + T('Esc để đóng · kéo / lăn chuột để cuộn · trận đấu vẫn tiếp diễn!', 'Esc to close · drag or scroll to browse · the match keeps going!'); })()}</p>`;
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
      if (c2 && !g.canAfford(p, c2) && !g.cfg.freeShop) r = 'poor'; else if (e2 && g.owned(p, e2)) r = 'owned'; else { this.app.net.buy(a, v); b.classList.add('flash'); this.app.sfx('click'); return; }
    } else
    if (a === 'buy') r = g.buy(p, v); else if (a === 'upg') r = g.buyUpgrade(p, v); else if (a === 'trap') r = g.buyTrap(p, v);
    if (r === 'ok') { b.classList.add('flash'); this.app.onBought(this.hi, v); setTimeout(() => this.render(), 120); }
    else { this.app.sfx('poor'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); const msg = { poor: T('Không đủ tài nguyên', 'Not enough resources'), full: T('Túi đồ đầy', 'Inventory full'), owned: T('Đã sở hữu', 'Already owned'), max: T('Đã tối đa', 'Maxed out') }[r]; if (msg) this.app.huds[this.hi].popup(msg, 'bad'); }
  }
}
