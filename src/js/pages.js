/* GameGame – trang phụ nạp trễ: thông tin game (dưới khung chơi / bảng chi tiết Siêu phẩm), thành tích, thống kê, cài đặt, giới thiệu. */
(function () {
  'use strict';
  var G = window.GG; if (!G) return;
  var Core = G.Core, I = G.I, t = G.t, $ = G.$, esc = G.esc, ic = G.ic, en = G.en, main = G.main;

  function L(vi, en_) { return en() ? en_ : vi; }
  var KEY = /^(Space|Enter|Esc|Shift|Ctrl|Alt|Tab|Backspace|Del|Home|End|PgUp|PgDn|[A-Z0-9]|F\d{1,2}|[←→↑↓]|\[|\]|[+\-]|[1-9][–-][1-9])$/;
  function kbd(k) { return '<span class="kbd' + (k.length > 2 ? ' w' : '') + '">' + esc(k) + '</span>'; }
  function ctlText(s) {
    // tô phím tắt dạng "Space", "WASD", "← →" thành phím vẽ
    return esc(s).replace(/(^|[\s(\/,:])((?:Space|Enter|Esc|Shift|Ctrl|Tab|WASD|[A-Z0-9]|[←→↑↓])(?=[\s),\/.:]|$))/g, '$1<span class="kbd">$2</span>');
  }
  // một dòng điều khiển → [cụm phím vẽ, việc làm]; không tách được thì trả null (hiện cả câu, phím vẫn được tô)
  function ctlSplit(line) {
    var tk = line.trim().split(/\s+/), keys = [], i = 0, sep = false;
    for (; i < tk.length; i++) {
      var w = tk[i], lw = w.toLowerCase().replace(/[:,]$/, ''), colon = /:$/.test(w), bare = w.replace(/[:,]$/, '');
      if (/^(mũi|arrow)$/i.test(lw) && tk[i + 1] && /^(tên|keys?)[:,]?$/i.test(tk[i + 1])) { keys.push('<span class="kc-ar">' + ['←', '↑', '↓', '→'].map(kbd).join('') + '</span>'); i++; if (/:$/.test(tk[i])) { i++; break; } continue; }
      if (/^(chuột|mouse)$/i.test(lw)) { keys.push('<span class="kbd w mouse">' + esc(bare) + '</span>'); if (colon) { i++; break; } continue; }
      if (/^[←→↑↓]{2,4}$/.test(bare)) { keys.push(bare.split('').map(kbd).join('')); if (colon) { i++; break; } continue; }
      if (bare === 'WASD') { keys.push('W A S D'.split(' ').map(kbd).join('')); if (colon) { i++; break; } continue; }
      if (bare.indexOf('/') > 0 && bare.split('/').every(function (x) { return KEY.test(x); })) { keys.push(bare.split('/').map(kbd).join('<i class="kc-or">/</i>')); if (colon) { i++; break; } continue; }
      if (KEY.test(bare)) { keys.push(kbd(bare)); if (colon) { i++; break; } continue; }
      if (keys.length && /^(\/|hoặc|or|\+|,|và|and|rồi|then)$/i.test(lw)) { keys.push('<i class="kc-or">' + esc(lw) + '</i>'); continue; }
      if (keys.length && /^(giữ|hold)$/i.test(lw)) break;
      if (!keys.length && /^(giữ|hold|nhấn|bấm|press)$/i.test(lw)) { keys.push('<i class="kc-or kc-v">' + esc(bare) + '</i>'); continue; }
      break;
    }
    var real = keys.filter(function (k) { return k.indexOf('kbd') >= 0; }).length;
    if (!real || i >= tk.length) return null;
    while (/^<i class="kc-or">/.test(keys[keys.length - 1])) keys.pop();
    var rest = tk.slice(i).join(' ').replace(/^(để|to)\s+/i, '');
    if (!rest) return null;
    if (!/kc-v/.test(keys[0])) rest = rest.charAt(0).toUpperCase() + rest.slice(1);
    return [keys.join(''), ctlText(rest)];
  }
  function ctlRow(line) {
    var r = ctlSplit(line);
    return r ? '<li class="kc"><span class="kc-k">' + r[0] + '</span><span class="kc-a">' + r[1] + '</span></li>' : '<li class="kc kc-t">' + ctlText(line) + '</li>';
  }
  function achHtml(a, when) {
    return '<div class="ach' + (when ? '' : ' locked') + '"><span class="ic" aria-hidden="true">' + esc(a.icon || '🏅') + (when ? '<i class="ok">' + ic('check') + '</i>' : '<i class="lk">' + ic('lock') + '</i>') + '</span><div><b>' + esc(I.pick(a, 'name')) + '</b><small>' +
      esc(I.pick(a, 'desc')) + '</small>' + (when ? '<em>' + t('unlockedOn', { d: G.fmtDate(when) }) + '</em>' : '') + '</div></div>';
  }
  function stat(icn, v, l, cls) { return '<div class="gs' + (cls ? ' ' + cls : '') + '"><span class="gs-i">' + ic(icn) + '</span><b>' + v + '</b><small>' + l + '</small></div>'; }
  function ph(icn, title, extra) { return '<h2><span class="ph-i">' + ic(icn) + '</span>' + title + (extra || '') + '</h2>'; }

  // ---------- thông tin game: đầu trang kiểu cửa hàng + cách chơi, điều khiển, thành tích, kỷ lục, game tương tự ----------
  function info(g) {
    var box = $('#info'); if (!box) return;
    if (!g.achievements && !g._det) { g._det = 1; return G.details(function () { if (G.cur() === g.slug) info(g); }); }
    if (en() && !g.desc_en) return G.loadEn(function () { g.desc_en = g.desc_en || ' '; if (G.cur() === g.slug) info(g); });
    var help = I.pick(g, 'help') || '', ctl = g.controls || {};
    var modes = g.modes && g.modes.length ? g.modes : [{ id: 'default', name: '' }];
    var curMode = box.dataset.mode || g.cardMode || modes[0].id;
    if (!modes.some(function (m) { return m.id === curMode; })) curMode = modes[0].id;
    var list = Core.scores(g.slug, curMode), un = Core.unlocked(g.slug), achs = g.achievements || [];
    var nUn = achs.filter(function (a) { return un[a.id]; }).length, pct = achs.length ? Math.round(nUn * 100 / achs.length) : 0;
    var GAMES = G.games(), st = G.gStat(g.slug) || {}, best = Core.best(g.slug, g.cardMode || '_best');
    var similar = GAMES.filter(function (x) { return x.slug !== g.slug && G.inCat(x, g.cat); });
    if (similar.length < 4) similar = similar.concat(GAMES.filter(function (x) { return x.slug !== g.slug && similar.indexOf(x) < 0; })).slice(0, 6);
    var off = similar.length ? Core.hashStr(g.slug + Core.dayKey()) % similar.length : 0; // xoay vòng theo ngày
    similar = similar.slice(off).concat(similar.slice(0, off)).slice(0, 4);
    var fav = G.isFav(g.slug), sheet = box.classList.contains('in-sheet');
    var achSorted = achs.slice().sort(function (a, b) { return (un[b.id] ? 1 : 0) - (un[a.id] ? 1 : 0); });
    var kb = ctl.keyboard ? String(I.pick(ctl, 'keyboard')).split(/\s+·\s+/) : [], tc = ctl.touch ? String(I.pick(ctl, 'touch')).split(/\s+·\s+/) : [];
    var desc = I.pick(g, 'desc'); if (!desc || desc === ' ') desc = g.desc || '';
    var me = (Core.settings().name || '').trim();
    box.innerHTML =
      '<section class="gi-head" style="--hue:' + G.hueOf(g) + '"><span class="gi-bg" aria-hidden="true"><img src="' + G.art(g, true) + '" alt="" loading="lazy"></span>' +
      '<span class="gi-cv' + (g.keyart ? ' wide' : '') + '"><img class="gi-cover" src="' + G.art(g) + '" alt="" width="320" height="240"></span>' +
      '<div class="gi-txt"><span class="gi-cat">' + ic(G.catIc(g.cat)) + esc(G.catName(g.cat)) + (g.premium ? '<i class="gi-prem">' + ic('gem') + t('premTag') + '</i>' : '') + '</span><h2>' + esc(G.gName(g)) + '</h2><p class="lead">' + esc(desc) + '</p>' +
      '<div class="gi-chips"><span>' + ic('clock') + esc(G.durTxt(g)) + '</span><span>' + ic(G.plIc(g)) + G.plTxt(g) + '</span>' +
      (g.touch ? '<span>' + ic('touch') + t('touch') + '</span>' : '') + (g.keyboard ? '<span>' + ic('keyboard') + t('keyboard') + '</span>' : '') + (g.gamepad ? '<span>' + ic('pad') + 'Gamepad</span>' : '') + '</div>' +
      '<div class="gi-acts">' + (sheet ? '' : '<button class="btn primary" data-play>' + ic('play') + t('playHere') + '</button>') +
      '<button class="btn' + (fav ? ' faved' : '') + '" id="favBtn" aria-pressed="' + fav + '">' + ic('heart') + (fav ? t('unfav') : t('fav')) + '</button>' +
      '<button class="btn" id="shareBtn">' + ic('share') + t('share') + '</button></div></div>' +
      '<div class="gi-stats" aria-label="' + t('yourRecords') + '">' +
      stat('trophy', best != null ? esc(G.fmtScore(g, best, g.cardMode)) : '–', t('best'), 'gold') +
      stat('play', st.plays || 0, t('playsN')) + stat('clock', st.time ? G.fmtDur(st.time) : '–', t('timePlayed')) +
      (achs.length ? '<div class="gs ach-r">' + G.ring(pct, '') + '<b>' + nUn + '/' + achs.length + '</b><small>' + t('achievements') + '</small></div>' : '') + '</div></section>' +
      '<div class="gi-grid"><div class="gi-col">' +
      '<div class="panel gi-help">' + ph('help', t('howTo')) + '<p class="help-t">' + esc(help) + '</p></div>' +
      (kb.length || tc.length || g.gamepad ? '<div class="panel">' + ph('pad', t('controls')) + '<div class="ctl">' +
        (kb.length ? '<div class="ctl-g"><span class="ctl-h">' + ic('keyboard') + t('keyboard') + '</span><ul>' + kb.map(ctlRow).join('') + '</ul></div>' : '') +
        (tc.length ? '<div class="ctl-g"><span class="ctl-h">' + ic('touch') + t('touch') + '</span><ul>' + tc.map(function (x) { return '<li class="kc kc-t kc-tc">' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
        (g.gamepad ? '<div class="ctl-g"><span class="ctl-h">' + ic('pad') + 'Gamepad</span><ul><li class="kc kc-t kc-tc">' + L('Hỗ trợ tay cầm chơi game', 'Gamepad supported') + '</li></ul></div>' : '') + '</div></div>' : '') +
      (achs.length ? '<div class="panel gi-achs">' + ph('medal', t('achievements'), '<small>' + nUn + '/' + achs.length + ' · ' + pct + '%</small>') + '<div class="bar ach-bar"><i style="width:' + pct + '%"></i></div><div class="ach-list">' +
        achSorted.map(function (a) { return achHtml(a, un[a.id]); }).join('') + '</div></div>' : '') + '</div>' +
      '<div class="gi-col">' +
      '<div class="panel gi-rec">' + ph('trophy', t('topScores')) +
      (modes.length > 1 ? '<div class="tabs" role="group">' + modes.map(function (m) { return '<button data-mode="' + m.id + '" aria-pressed="' + (m.id === curMode) + '">' + esc(I.pick(m, 'name')) + '</button>'; }).join('') + '</div>' : '') +
      (list.length ? '<table class="scores"><thead><tr><th>#</th><th>' + L('Tên', 'Name') + '</th><th>' + L('Điểm', 'Score') + '</th><th>' + L('Ngày', 'Date') + '</th></tr></thead><tbody>' +
        list.map(function (s, i) { return '<tr class="' + (i < 3 ? 'top' + (i + 1) : '') + (me && s.n === me ? ' me' : '') + '"><td><span class="rk">' + (i + 1) + '</span></td><td>' + esc(s.n) + '</td><td><b>' + esc(G.fmtScore(g, s.s, curMode)) + '</b></td><td>' + G.fmtDate(s.d) + '</td></tr>'; }).join('') + '</tbody></table>'
        : '<div class="empty-s"><span class="es-i">' + ic('trophy') + '</span><span>' + t('noScores') + '</span></div>') +
      (st.last ? '<p class="gi-last">' + ic('history') + t('lastPlayed') + ': <b>' + G.ago(st.last) + '</b></p>' : '') + '</div>' +
      (sheet ? '' : '<div class="panel gi-sim">' + ph('grid', t('similar')) + '<div class="sim">' + similar.map(G.card).join('') + '</div></div>') + '</div></div>';
    box.dataset.mode = curMode;
    box.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { box.dataset.mode = b.dataset.mode; info(g); }; });
    $('#favBtn').onclick = function () { var on = G.toggleFav(g.slug); G.toast(t(on ? 'favAdded' : 'favRemoved')); document.querySelectorAll('[data-c="fav"]').forEach(function (b) { b.setAttribute('aria-pressed', on); }); info(g); };
    var pb = box.querySelector('[data-play]');
    if (pb) pb.onclick = function () { window.scrollTo({ top: 0, behavior: G.smooth() }); var f = document.querySelector('#stage iframe'); try { f.contentWindow.focus(); } catch (e) { /* */ } };
    $('#shareBtn').onclick = function () {
      var url = location.origin + location.pathname + '#/g/' + g.slug, text = G.gName(g) + ' – GameGame';
      try { if (navigator.share) { navigator.share({ title: text, url: url }).catch(function () { /* */ }); return; } } catch (e) { /* */ }
      try { navigator.clipboard.writeText(url).then(function () { G.toast(t('linkCopied')); }); } catch (e) { G.toast(url); }
    };
  }

  function page(title, html, icon, hue) { main.innerHTML = '<div class="page view">' + G.pageHead(title, icon, hue) + html + '</div>'; }

  // ---------- thành tích ----------
  function achievements() {
    if (!achievements.d) { achievements.d = 1; return G.details(function () { if (/thanh-tich/.test(location.hash)) achievements(); }); }
    var all = Core.unlocked(), total = 0, got = 0, pl = G.playerLevel();
    var rows = G.games().map(function (g) {
      var achs = g.achievements || [], un = all[g.slug] || {};
      var n = achs.filter(function (a) { return un[a.id]; }).length;
      total += achs.length; got += n;
      return { g: g, achs: achs, un: un, n: n };
    }).filter(function (r) { return r.achs.length; }).sort(function (a, b) { return (b.n / b.achs.length) - (a.n / a.achs.length) || G.plays(b.g.slug) - G.plays(a.g.slug) || a.g._i - b.g._i; });
    var pct = total ? Math.round(got * 100 / total) : 0;
    var badges = [[10, '#cd7f4f'], [25, '#c0c6d6'], [50, '#ffc95c'], [75, '#5cd6ff'], [100, '#b48cff']];
    var mN = badges.filter(function (b) { return pct >= b[0]; }).length;
    page(t('achievements'),
      '<section class="lvh"><div class="lvh-ring">' + G.ring(pl.pct, '<small>' + t('lvShort') + '</small><b>' + pl.lv + '</b>') + '</div><div class="lvh-t"><span class="eyebrow">' + L('Hồ sơ người chơi', 'Player profile') + '</span><h2>' + t('level') + ' ' + pl.lv + ' <span>· ' + pl.xp + ' XP</span></h2><div class="bar"><i style="width:' + pl.pct + '%"></i></div><p>' + t('xpHint').replace('{n}', pl.toNext) + '</p></div>' +
      '<div class="lvh-n"><div><b>' + got + '<small>/' + total + '</small></b><span>' + t('unlocked') + '</span></div><div><b>' + pct + '<small>%</small></b><span>' + L('Hoàn thành', 'Complete') + '</span></div><div><b>' + mN + '<small>/5</small></b><span>' + t('medals') + '</span></div></div></section>' +
      '<div class="medals" aria-label="' + t('medals') + '">' + badges.map(function (b) { var on = pct >= b[0]; return '<div class="medal' + (on ? '' : ' off') + '" style="--mc:' + b[1] + '"><span class="md-i">' + ic(on ? 'medal' : 'lock') + '</span><b>' + b[0] + '%</b><span class="bar"><i style="width:' + Math.min(100, Math.round(pct * 100 / b[0])) + '%"></i></span></div>'; }).join('') + '</div>' +
      '<div class="section-head"><span class="hic">' + ic('grid') + '</span><h2>' + t('perGameAch') + '</h2></div><div class="achgs">' +
      rows.map(function (r) {
        var p = Math.round(r.n * 100 / r.achs.length);
        return '<details class="achg' + (p === 100 ? ' done' : '') + '"><summary><img src="' + G.art(r.g) + '" alt="" loading="lazy" width="56" height="42"><span><b>' + esc(G.gName(r.g)) + '</b><span class="bar"><i style="width:' + p + '%"></i></span></span><em>' + r.n + '/' + r.achs.length + '</em>' + ic('right') + '</summary>' +
          '<div class="ach-list">' + r.achs.map(function (a) { return achHtml(a, r.un[a.id]); }).join('') + '</div><div class="go"><a class="btn" href="#/g/' + r.g.slug + '">' + ic('play') + t('play') + '</a></div></details>';
      }).join('') + '</div>', 'trophy', '#ffc95c');
  }

  // ---------- thống kê ----------
  function stats() {
    var st = Core.stats(), GAMES = G.games(), totalPlays = 0, totalTime = 0;
    var rows = GAMES.map(function (g) {
      var s = st.games[g.slug] || { plays: 0, time: 0 };
      totalPlays += s.plays || 0; totalTime += s.time || 0;
      return { g: g, s: s };
    }).sort(function (a, b) { return (b.s.plays || 0) - (a.s.plays || 0) || (b.s.time || 0) - (a.s.time || 0); });
    var played = rows.filter(function (r) { return r.s.plays; }), mx = played.length ? played[0].s.plays : 1;
    function tile(icn, hue, v, l) { return '<div class="stat" style="--hue:' + hue + '"><span class="hic">' + ic(icn) + '</span><b>' + v + '</b><span>' + l + '</span></div>'; }
    page(t('stats'), '<div class="stat-grid">' + tile('play', '#8f7dff', totalPlays, t('totalPlays')) + tile('clock', '#5cb8ff', G.fmtDur(totalTime), t('totalTime')) +
      tile('flame', '#ff8a3d', st.currentStreak || 0, t('streak')) + tile('star', '#ffc95c', st.bestStreak || 0, t('bestStreak')) + tile('cal', '#3ddc97', st.days || 0, t('daysPlayed')) + '</div>' +
      '<div class="panel st-p">' + ph('grid', t('perGame'), '<small>' + played.length + '/' + GAMES.length + '</small>') +
      (played.length ? '<div class="tbl-wrap"><table class="scores"><thead><tr><th>Game</th><th>' + t('totalPlays') + '</th><th>' + t('totalTime') + '</th><th>' + t('best') + '</th></tr></thead><tbody>' +
        played.map(function (r) { return '<tr><td><a class="st-g" href="#/g/' + r.g.slug + '"><img src="' + G.art(r.g) + '" alt="" width="40" height="30" loading="lazy">' + esc(G.gName(r.g)) + '</a></td><td><span class="st-bar"><i style="width:' + Math.max(4, Math.round((r.s.plays || 0) * 100 / mx)) + '%"></i></span>' + (r.s.plays || 0) + '</td><td>' + G.fmtDur(r.s.time || 0) + '</td><td>' + esc(G.fmtScore(r.g, Core.best(r.g.slug, r.g.cardMode || '_best'), r.g.cardMode)) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : '<div class="empty-s"><span class="es-i">' + ic('play') + '</span><span>' + t('noScores') + '</span></div>') + '</div>', 'chart', '#5cb8ff');
  }

  // ---------- cài đặt ----------
  function sw(id, on) { return '<span class="switch"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span></span></span>'; }
  function srow(icn, id, label, ctrl) { return '<div class="set-row"><label for="' + id + '"><span class="ci">' + ic(icn) + '</span>' + label + '</label>' + ctrl + '</div>'; }
  function seg(id, opts, val) { return '<div class="seg" role="radiogroup" id="' + id + '">' + opts.map(function (o) { return '<button role="radio" data-v="' + o[0] + '" aria-checked="' + (o[0] === val) + '">' + (o[2] ? ic(o[2]) : '') + o[1] + '</button>'; }).join('') + '</div>'; }
  function settings() {
    var s = Core.settings();
    page(t('settings'), (Core.storageOK ? '' : '<p class="notice">' + ic('lock') + t('storageOff') + '</p>') +
      '<div class="panel set-g"><h2>' + ic('moon') + (en() ? 'Look & language' : 'Giao diện & ngôn ngữ') + '</h2>' +
      '<div class="set-row"><span class="lb"><span class="ci">' + ic('moon') + '</span>' + t('setTheme') + '</span>' + seg('sTheme', [['system', t('themeSystem'), 'sliders'], ['light', t('themeLight'), 'sun'], ['dark', t('themeDark'), 'moon']], s.theme) + '</div>' +
      '<div class="set-row"><span class="lb"><span class="ci">' + ic('compass') + '</span>' + t('setLang') + '</span>' + seg('sLang', [['vi', 'Tiếng Việt'], ['en', 'English']], s.lang) + '</div>' +
      srow('user', 'sName', t('setName'), '<input class="field" id="sName" maxlength="16" value="' + esc(s.name) + '">') + '</div>' +
      '<div class="panel set-g"><h2>' + ic('vol') + (en() ? 'Sound & feel' : 'Âm thanh & cảm giác') + '</h2>' +
      srow('vol', 'sMusic', t('setMusic'), '<span class="rng"><input type="range" id="sMusic" min="0" max="1" step="0.05" value="' + s.music + '"><output>' + Math.round(s.music * 100) + '</output></span>') +
      srow('bolt', 'sSfx', t('setSfx'), '<span class="rng"><input type="range" id="sSfx" min="0" max="1" step="0.05" value="' + s.sfx + '"><output>' + Math.round(s.sfx * 100) + '</output></span>') +
      srow('touch', 'sVib', t('setVibrate'), sw('sVib', s.vibrate)) + '</div>' +
      '<div class="panel set-g"><h2>' + ic('leaf') + (en() ? 'Accessibility' : 'Trợ năng') + '</h2>' +
      srow('leaf', 'sRM', t('setRM'), sw('sRM', s.reducedMotion)) +
      srow('target', 'sCB', t('setCB'), sw('sCB', s.colorblind)) + '</div>' +
      '<div class="panel set-g"><h2>' + ic('download') + t('backup') + '</h2><div class="set-acts">' +
      '<button class="btn" id="expBtn">' + ic('download') + t('exportBtn') + '</button>' +
      '<label class="btn" style="cursor:pointer">' + ic('share') + t('importBtn') + '<input type="file" id="impFile" accept="application/json,.json" class="sr"></label>' +
      '<button class="btn ghost" id="resetBtn" style="color:var(--coral)">' + ic('x') + t('resetBtn') + '</button></div></div>' +
      '<div class="panel set-g"><h2>' + ic('wifi') + t('offlineTitle') + '</h2><div class="set-acts"><button class="btn" id="offlineBtn">' + ic('download') + t('offlineBtn') + (G.total() ? ' · ' + G.fmtBytes(G.total()) : '') + '</button></div>' +
      '<p class="ver">GameGame v' + esc(G.ver()) + ' · ' + G.games().length + ' game</p></div>', 'sliders');
    function save(patch) { Core.setSettings(patch); Core.applyTheme(document); }
    function segBind(id, fn) { var el = $('#' + id); el.onclick = function (e) { var b = e.target.closest('[data-v]'); if (!b) return; el.querySelectorAll('[data-v]').forEach(function (x) { x.setAttribute('aria-checked', x === b); }); fn(b.dataset.v); }; }
    segBind('sTheme', function (v) { save({ theme: v }); });
    segBind('sLang', function (v) { save({ lang: v }); I.apply(); G.syncChrome(); settings(); if (v === 'en') G.loadEn(); });
    $('#sName').oninput = function () { save({ name: this.value.trim().slice(0, 16) }); };
    function rng(id, k) { var el = $('#' + id); el.oninput = function () { var o = {}; o[k] = +this.value; save(o); el.nextSibling.textContent = Math.round(this.value * 100); }; }
    rng('sMusic', 'music'); rng('sSfx', 'sfx');
    $('#sVib').onchange = function () { save({ vibrate: this.checked }); if (this.checked && navigator.vibrate) navigator.vibrate(30); };
    $('#sRM').onchange = function () { save({ reducedMotion: this.checked }); };
    $('#sCB').onchange = function () { save({ colorblind: this.checked }); };
    $('#expBtn').onclick = function () {
      var blob = new Blob([JSON.stringify(Core.exportAll(), null, 1)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'gamegame-sao-luu-' + Core.dayKey() + '.json';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    };
    $('#impFile').onchange = function () {
      var f = this.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try { Core.importAll(JSON.parse(rd.result)); Core.applyTheme(document); I.apply(); G.toast(t('importOk')); settings(); }
        catch (e) { G.toast(t('importBad')); }
      };
      rd.readAsText(f);
    };
    var armed = false;
    $('#resetBtn').onclick = function () {
      if (!armed) { armed = true; this.innerHTML = ic('x') + t('resetConfirm'); return; }
      Core.resetAll(); Core.applyTheme(document); G.toast(t('resetDone')); settings();
    };
    $('#offlineBtn').onclick = function () { downloadAll(this); };
  }

  // ---------- trang nội dung ----------
  function about() {
    var n = G.games().length;
    page(t('about'), '<div class="panel prose">' + (en()
      ? '<p><b>GameGame</b> is a collection of home-made web games. No install, no sign-up, no ads, no tracking.</p><p>Every game, picture and sound was made from scratch: graphics are drawn with SVG/Canvas, sounds are synthesised with the Web Audio API.</p><p>After the first visit the site works offline. You can also install it to your home screen.</p><p>Currently ' + n + ' games.</p>'
      : '<p><b>GameGame</b> là bộ sưu tập game chạy ngay trên trình duyệt: không cài đặt, không đăng ký, không quảng cáo, không theo dõi.</p><p>Mọi game, hình ảnh và âm thanh đều tự làm: đồ họa vẽ bằng SVG/Canvas, âm thanh tạo bằng Web Audio API. Tên game là tên tiếng Việt tự đặt cho thể loại tương ứng.</p><p>Sau lần mở đầu tiên, web chơi được cả khi không có mạng. Bạn có thể cài lên màn hình chính như một ứng dụng.</p><p>Hiện có ' + n + ' game. Game mới sẽ được thêm dần.</p>') + '</div>', 'help');
  }
  function licenses() {
    page(t('licenses'), '<div class="panel"><h2>Be Vietnam Pro</h2><p>' + (en() ? 'Font' : 'Phông chữ') + ' · Copyright 2021 The Be Vietnam Pro Project Authors · SIL Open Font License 1.1. <a href="fonts/OFL.txt">OFL.txt</a></p></div>' +
      '<div class="panel" style="margin-top:16px"><h2>an-array-of-english-words</h2><p>' + (en() ? 'English word list used by Daily Word' : 'Danh sách từ tiếng Anh dùng trong Đoán Chữ') + ' · Copyright (c) 2014 Zeke Sikelianos · MIT License. <a href="games/doan-chu/LICENSE-words.txt">LICENSE</a></p></div>' +
      '<div class="panel" style="margin-top:16px"><h2>' + (en() ? 'Everything else' : 'Phần còn lại') + '</h2><p>' +
      (en() ? 'All other code, game graphics, icons, sounds and quiz questions were written for this site and use no third-party libraries.' : 'Toàn bộ mã nguồn, đồ họa, biểu tượng, âm thanh và câu hỏi đố vui còn lại được viết riêng cho web này, không dùng thư viện bên thứ ba.') + '</p></div>', 'star');
  }
  function privacy() {
    page(t('privacy'), '<div class="panel prose">' + (en()
      ? '<p>This site <b>does not collect any data</b>. There are no accounts, no analytics, no ads and no cookies.</p><p>Scores, achievements, settings and saved games are kept only in your browser storage (localStorage) on this device. You can export, import or erase them in Settings.</p><p>The site loads no resources from other servers.</p>'
      : '<p>Web này <b>không thu thập bất kỳ dữ liệu nào</b>. Không tài khoản, không công cụ thống kê, không quảng cáo, không cookie.</p><p>Điểm, thành tích, cài đặt và ván chơi dở chỉ được lưu trong bộ nhớ trình duyệt (localStorage) trên chính máy của bạn. Bạn có thể xuất, nhập hoặc xóa trong mục Cài đặt.</p><p>Web không tải tài nguyên nào từ máy chủ khác.</p>') + '</div>', 'lock');
  }

  // ---------- tải toàn bộ game để chơi offline ----------
  function downloadAll(btn) {
    if (!('caches' in window)) { G.toast(t('offlineNA')); return; }
    btn.disabled = true;
    G.details(function () {
      var urls = [];
      G.games().forEach(function (g) { (g.files || []).forEach(function (f) { urls.push('games/' + g.slug + '/' + f); }); });
      var done = 0, label = btn.innerHTML;
      btn.classList.add('dl');
      caches.open('cl-games').then(function (c) {
        return Promise.all(urls.map(function (u) {
          return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () { /* */ })
            .then(function () { done++; var p = Math.round(done * 100 / Math.max(1, urls.length)); btn.style.setProperty('--p', p + '%'); btn.textContent = t('offlineWorking') + ' ' + p + '%'; });
        }));
      }).then(function () {
        btn.classList.remove('dl'); btn.innerHTML = ic('check') + t('offlineDone'); G.toast(t('offlineDone'));
        Core.set('offlineAll', G.ver());
      }).catch(function () { btn.disabled = false; btn.classList.remove('dl'); btn.innerHTML = label; G.toast(t('loadErr')); });
    });
  }

  G.pages = { info: info, achievements: achievements, stats: stats, settings: settings, about: about, licenses: licenses, privacy: privacy, downloadAll: downloadAll };
})();
