/* GameGame – cổng game (trang chủ, trang game, trang phụ). Không thư viện ngoài. */
(function () {
  'use strict';
  var Core = window.HubCore, I = window.I18N, t = I.t;
  var main = document.getElementById('main');
  var GAMES = [], BY = {}, TOTAL_SIZE = 0, VERSION = '';
  var ui = { cat: 'all', dur: 'any', ctl: 'any', ply: 'any', sort: 'new', q: '' };
  var currentSlug = null, frameEl = null, prevHash = location.hash, backHome = false;
  // thoát game: nếu trang trước là trang chủ thì lùi lịch sử (để vuốt quay lại không nhảy vào game lần nữa)
  function goHome() { var g = history.state && history.state.guard ? 1 : 0; if (backHome) { backHome = false; history.go(-1 - g); } else location.hash = '#/'; }
  // chặn nút quay lại khi đang trong game: hỏi game lùi một bước trước, game không lùi được mới thoát ra
  var backCb = null;
  function pushGuard() { if (history.pushState && !(history.state && history.state.guard)) history.pushState({ gg: 1, guard: 1 }, '', location.href); }
  window.addEventListener('popstate', function (e) {
    if (!currentSlug || !frameEl || location.hash !== '#/g/' + currentSlug || (e.state && e.state.guard)) return;
    var done = false, to = setTimeout(function () { if (!done) { done = true; backCb = null; goHome(); } }, 400);
    backCb = function (handled) { if (done) return; done = true; clearTimeout(to); backCb = null; if (handled) pushGuard(); else goHome(); };
    send('back');
  });

  // ---------- tiện ích ----------
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtTime(sec) { sec = Math.round(sec); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
  function fmtScore(g, v, mode) {
    if (v == null) return '–';
    var m = mode && (g.modes || []).filter(function (x) { return x.id === mode; })[0];
    var f = (m && m.format) || g.scoreFormat, en = I.lang() === 'en';
    if (f === 'moves') return v + ' ' + (en ? 'moves' : 'nước');
    if (f === 'time') return fmtTime(v);
    if (f === 'ms') return v + ' ms';
    if (f === 'money') return (v * 1000).toLocaleString('vi-VN') + 'đ';
    return Number(v).toLocaleString(en ? 'en' : 'vi');
  }
  // Cấp người chơi: điểm kinh nghiệm từ thành tích, lượt chơi, thời gian và thử thách hằng ngày
  function playerLevel() {
    var st = Core.stats(), all = Core.unlocked(), ach = 0, plays = 0, time = 0;
    Object.keys(all || {}).forEach(function (s) { ach += Object.keys(all[s] || {}).length; });
    Object.keys(st.games || {}).forEach(function (s) { plays += st.games[s].plays || 0; time += st.games[s].time || 0; });
    var xp = ach * 40 + plays * 5 + Math.floor(time / 60) * 2 + (st.days || 0) * 15;
    var lv = Math.floor(Math.sqrt(xp / 60)) + 1, cur = 60 * (lv - 1) * (lv - 1), next = 60 * lv * lv;
    return { lv: lv, xp: xp, pct: Math.round((xp - cur) * 100 / (next - cur)), toNext: next - xp, ach: ach };
  }
  // Chi tiết game (hướng dẫn, điều khiển, thành tích) tải riêng khi cần để trang chủ luôn nhẹ
  var DET = null, detWait = [];
  function details(cb) {
    if (DET) return cb();
    detWait.push(cb); if (detWait.length > 1) return;
    fetch('details.json').then(function (r) { return r.json(); }).then(function (j) { DET = j; Object.keys(j).forEach(function (s) { if (BY[s]) for (var k in j[s]) BY[s][k] = j[s][k]; }); })
      .catch(function () { DET = {}; }).then(function () { var w = detWait; detWait = []; w.forEach(function (f) { f(); }); });
  }
  function hasSave(slug) { return !!Core.get('save:' + slug, null); }
  function dailyDone(slug) { return !!Core.get('daily:' + slug + ':' + Core.dayKey(), null); }
  function gameOfDay() { var pool = GAMES.filter(function (g) { return !g.hidden; }); return pool.length ? pool[Core.hashStr('gotd:' + Core.dayKey()) % pool.length] : null; }
  function fmtDur(sec) { var h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return h ? h + ' ' + t('hours') + ' ' + m + ' ' + t('mins') : m + ' ' + t('mins'); }
  function fmtBytes(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB'; }
  function fmtDate(ms) { try { return new Date(ms).toLocaleDateString(I.lang() === 'en' ? 'en-GB' : 'vi-VN'); } catch (e) { return ''; } }
  var toastTimer = 0;
  function toast(msg, action, ms) {
    var el = document.getElementById('toast');
    el.innerHTML = '<span>' + esc(msg) + '</span>';
    if (action) {
      var b = document.createElement('button'); b.textContent = action.label; b.onclick = action.fn; el.appendChild(b);
    }
    el.classList.add('show');
    clearTimeout(toastTimer);
    if (ms !== 0) toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 3200);
  }
  function favs() { return Core.get('favs', []) || []; }
  function isFav(slug) { return favs().indexOf(slug) >= 0; }
  function toggleFav(slug) {
    return Core.update('favs', function (f) { f = f || []; var i = f.indexOf(slug); if (i >= 0) f.splice(i, 1); else f.unshift(slug); return f; }, []).indexOf(slug) >= 0;
  }
  function recent() { return (Core.get('recent', []) || []).filter(function (s) { return BY[s]; }); }
  function pushRecent(slug) { Core.update('recent', function (r) { r = (r || []).filter(function (s) { return s !== slug; }); r.unshift(slug); return r.slice(0, 12); }, []); }
  function catName(c) { var x = I.CATS[c]; return x ? (I.lang() === 'en' ? x.en : x.vi) : c; }
  function gName(g) { return I.pick(g, 'name'); }
  function plays(slug) { var st = Core.stats(); return (st.games[slug] && st.games[slug].plays) || 0; }

  // ---------- thẻ game ----------
  function card(g) {
    var best = Core.best(g.slug, g.cardMode || '_best');
    var fresh = g.added && (Date.now() - Date.parse(g.added)) < 21 * 86400000;
    return '<a class="card" href="#/g/' + g.slug + '">' +
      '<img src="games/' + g.slug + '/cover.svg" alt="" loading="lazy" width="320" height="240">' +
      (fresh ? '<span class="badge-new" aria-hidden="true">' + t('new') + '</span>' : '') +
      (isFav(g.slug) ? '<span class="fav-dot" aria-hidden="true">❤️</span>' : '') +
      '<div class="card-body"><div class="card-title">' + esc(gName(g)) + '</div>' +
      '<div class="card-meta"><span class="chip-s cat-' + g.cat + '">' + (I.CATS[g.cat] ? I.CATS[g.cat].icon + ' ' : '') + esc(catName(g.cat)) + '</span>' +
      '<span class="chip-s">⏱ ' + esc(g.duration) + ' ' + t('minutes') + '</span>' +
      (g.touch ? '<span title="' + t('touch') + '" aria-label="' + t('touch') + '">📱</span>' : '') +
      (g.keyboard ? '<span title="' + t('keyboard') + '" aria-label="' + t('keyboard') + '">⌨️</span>' : '') + '</div>' +
      (hasSave(g.slug) ? '<div class="card-save">▶ ' + t('inProgress') + '</div>' : '') +
      (best != null ? '<div class="card-best">🏆 ' + t('best') + ': ' + esc(fmtScore(g, best, g.cardMode)) + '</div>' : '') +
      '</div></a>';
  }
  function row(title, list, extra) {
    if (!list.length) return '';
    return '<section class="section"><div class="section-head"><h2>' + title + '</h2>' + (extra || '') + '</div><div class="row">' + list.map(card).join('') + '</div></section>';
  }

  // ---------- lọc & sắp xếp ----------
  function durMax(g) { var m = String(g.duration).match(/(\d+)\s*$/); return m ? +m[1] : 99; }
  function matches(hay, q) {
    // mỗi từ gõ vào phải là phần đầu của một từ trong nội dung
    var words = (' ' + hay.replace(/[^a-z0-9]+/g, ' ') + ' ');
    return q.split(/\s+/).every(function (w) { return words.indexOf(' ' + w) >= 0; });
  }
  function filtered() {
    var q = Core.normalize(ui.q);
    var byName = q ? GAMES.filter(function (g) { return matches(Core.normalize([g.name, g.name_en, (g.tags || []).join(' ')].join(' ')), q); }) : null;
    var list = GAMES.filter(function (g) {
      if (q) {
        if (byName.length) { if (byName.indexOf(g) < 0) return false; }
        else if (!matches(Core.normalize([g.name, g.name_en, g.desc, g.desc_en, catName(g.cat), (g.tags || []).join(' ')].join(' ')), q)) return false;
      }
      if (ui.cat !== 'all' && g.cat !== ui.cat && (g.cats || []).indexOf(ui.cat) < 0) return false;
      if (ui.dur === 'short' && durMax(g) > 3) return false;
      if (ui.dur === 'mid' && (durMax(g) <= 3 || durMax(g) > 10)) return false;
      if (ui.dur === 'long' && durMax(g) <= 10) return false;
      if (ui.ctl === 'touch' && !g.touch) return false;
      if (ui.ctl === 'keyboard' && !g.keyboard) return false;
      if (ui.ply !== 'any' && (g.players || [1]).indexOf(+ui.ply) < 0) return false;
      return true;
    });
    var key = ui.sort;
    list.sort(function (a, b) {
      if (key === 'az') return gName(a).localeCompare(gName(b), 'vi');
      if (key === 'played') return plays(b.slug) - plays(a.slug) || gName(a).localeCompare(gName(b), 'vi');
      return String(b.added).localeCompare(String(a.added)) || (a.order || 0) - (b.order || 0);
    });
    return list;
  }
  function sel(id, label, opts, val) {
    return '<label>' + label + '<select data-f="' + id + '">' + opts.map(function (o) {
      return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('') + '</select></label>';
  }
  function allSection() {
    var cats = Object.keys(I.CATS);
    var chips = '<div class="chips" role="group" aria-label="' + t('byCat') + '"><button class="chip" data-cat="all" aria-pressed="' + (ui.cat === 'all') + '">' + t('catAll') + '</button>' +
      cats.map(function (c) { var n = GAMES.filter(function (g) { return g.cat === c || (g.cats || []).indexOf(c) >= 0; }).length; return '<button class="chip" data-cat="' + c + '" aria-pressed="' + (ui.cat === c) + '">' + I.CATS[c].icon + ' ' + esc(catName(c)) + (c !== 'all' && n ? ' <small>' + n + '</small>' : '') + '</button>'; }).join('') + '</div>';
    var f = '<div class="filters">' +
      sel('dur', t('duration'), [['any', t('any')], ['short', '≤ 3 ' + t('minutes')], ['mid', '3–10 ' + t('minutes')], ['long', '> 10 ' + t('minutes')]], ui.dur) +
      sel('ctl', t('control'), [['any', t('any')], ['touch', '📱 ' + t('touch')], ['keyboard', '⌨️ ' + t('keyboard')]], ui.ctl) +
      sel('ply', t('players'), [['any', t('any')], ['1', t('p1')], ['2', t('p2')]], ui.ply) +
      sel('sort', t('sort'), [['new', t('sortNew')], ['played', t('sortPlayed')], ['az', t('sortAZ')]], ui.sort) + '</div>';
    var list = filtered();
    return '<section class="section" id="all"><div class="section-head"><h2>' + (ui.q ? '🔎 “' + esc(ui.q) + '”' : t('byCat')) + '</h2></div>' + chips + f +
      '<div id="allGrid">' + gridHtml(list) + '</div></section>';
  }
  function gridHtml(list) { return list.length ? '<div class="grid">' + list.map(card).join('') + '</div>' : '<p class="empty">' + t('noResult') + '</p>'; }
  function refreshGrid() { var g = $('#allGrid'); if (g) g.innerHTML = gridHtml(filtered()); }

  // ---------- trang chủ ----------
  function renderHome() {
    document.body.classList.remove('in-game');
    var r = recent().map(function (s) { return BY[s]; });
    var fv = favs().filter(function (s) { return BY[s]; }).map(function (s) { return BY[s]; });
    var ft = GAMES.filter(function (g) { return g.featured; });
    var offline = ('serviceWorker' in navigator && 'caches' in window);
    var html = '<div class="wrap">';
    if (!Core.storageOK) html += '<p class="notice">⚠️ ' + t('storageOff') + '</p>';
    if (!ui.q) {
      html += '<div class="hero"><img class="hero-logo" src="icons/logo-240.webp" alt="" width="104" height="104"><div class="hero-text"><h1>' + t('heroTitle') + '</h1><p>' + t('heroSub') + '</p></div><div class="hero-actions">' +
        '<button class="btn primary" id="randomBtn">' + t('random') + '</button>' +
        (offline ? '<button class="btn" id="offlineBtn">⬇️ ' + t('offlineBtn') + (TOTAL_SIZE ? ' (' + fmtBytes(TOTAL_SIZE) + ')' : '') + '</button>' : '') +
        (installEvt ? '<button class="btn ghost" id="installBtn">📲 ' + t('install') + '</button>' : '') + '</div>' + heroExtra() + '</div>';
      html += premiumSection();
      html += dailySection();
      html += row('▶️ ' + t('continue'), r);
      html += row('❤️ ' + t('favorites'), fv);
      html += row('⭐ ' + t('featured'), ft);
    }
    html += allSection() + '</div>';
    main.innerHTML = html;
    bindHome();
  }
  function heroExtra() {
    var p = playerLevel(), st = Core.stats(), g = gameOfDay();
    return '<div class="hero-stats">' +
      '<a class="lvl" href="#/thanh-tich"><span class="lvl-n">' + p.lv + '</span><span class="lvl-t"><b>' + t('level') + ' ' + p.lv + '</b><span class="lvl-bar"><i style="width:' + p.pct + '%"></i></span><small>' + p.ach + ' ' + t('achShort') + ' · ' + (st.currentStreak || 0) + ' ' + t('dayStreak') + ' 🔥</small></span></a>' +
      (g ? '<a class="gotd" href="#/g/' + g.slug + '"><img src="games/' + g.slug + '/cover.svg" alt="" width="64" height="48"><span><small>🌟 ' + t('gotd') + '</small><b>' + esc(gName(g)) + '</b></span></a>' : '') +
      '</div>';
  }
  function premiumSection() {
    var list = GAMES.filter(function (g) { return g.premium; }).sort(function (a, b) { return a.premium - b.premium; });
    if (!list.length) return '';
    return '<section class="section prem"><div class="section-head"><h2>💎 ' + t('premium') + '</h2><span class="muted">' + t('premiumSub') + '</span></div><div class="prem-row">' + list.map(premCard).join('') + '</div></section>';
  }
  function premCard(g, i) {
    var pl = (g.players || [1]).indexOf(2) >= 0 ? '👥 1–2' : '👤 1';
    return '<a class="pcard' + (i === 0 ? ' first' : '') + '" href="#/g/' + g.slug + '" style="--pc:' + esc(g.accent || '#7b68c8') + '">' +
      '<img src="games/' + g.slug + '/cover.svg" alt="" loading="lazy" width="320" height="240"><span class="pc-shade"></span>' +
      '<span class="pc-body"><span class="pc-tag">💎 ' + t('premTag') + '</span><b class="pc-name">' + esc(gName(g)) + '</b><small class="pc-line">' + esc(I.pick(g, 'tagline') || '') + '</small>' +
      '<span class="pc-meta"><span>' + pl + '</span><span>⏱ ' + esc(g.duration) + '</span>' + (g.touch ? '<span>📱</span>' : '') + (g.keyboard ? '<span>⌨️</span>' : '') + (g.gamepad ? '<span>🎮</span>' : '') + (hasSave(g.slug) ? '<span class="pc-save">▶ ' + t('inProgress') + '</span>' : '') + '</span>' +
      '<span class="pc-play">▶ ' + t('play') + '</span></span></a>';
  }
  function dailySection() {
    var list = GAMES.filter(function (g) { return g.daily; });
    if (!list.length) return '';
    var done = list.filter(function (g) { return dailyDone(g.slug); }).length;
    return '<section class="section daily"><div class="section-head"><h2>📅 ' + t('todayChallenges') + '</h2><span class="muted">' + done + '/' + list.length + (done === list.length ? ' 🎉' : '') + '</span></div><div class="daily-row">' +
      list.map(function (g) { var d = dailyDone(g.slug); return '<a class="daily-card' + (d ? ' done' : '') + '" href="#/g/' + g.slug + '"><img src="games/' + g.slug + '/cover.svg" alt="" loading="lazy" width="80" height="60"><span><b>' + esc(gName(g)) + '</b><small>' + (d ? '✅ ' + t('dailyDone') : '▶ ' + t('dailyPlay')) + '</small></span></a>'; }).join('') +
      '</div></section>';
  }
  function bindHome() {
    main.querySelectorAll('[data-cat]').forEach(function (b) {
      b.onclick = function () {
        ui.cat = b.dataset.cat;
        main.querySelectorAll('[data-cat]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        refreshGrid();
      };
    });
    main.querySelectorAll('[data-f]').forEach(function (s) { s.onchange = function () { ui[s.dataset.f] = s.value; refreshGrid(); }; });
    var rb = $('#randomBtn');
    if (rb) rb.onclick = function () { var g = GAMES[Math.floor(Math.random() * GAMES.length)]; if (g) location.hash = '#/g/' + g.slug; };
    var ob = $('#offlineBtn');
    if (ob) ob.onclick = function () { downloadAll(ob); };
    var ib = $('#installBtn');
    if (ib) ib.onclick = function () { installEvt.prompt(); installEvt = null; ib.remove(); };
  }

  // ---------- trang game ----------
  function renderGame(slug) {
    var g = BY[slug];
    if (!g) return renderNotFound();
    if (g.premium) return renderPremium(g);
    document.body.classList.add('in-game');
    currentSlug = slug;
    pushRecent(slug);
    var muted = !!Core.settings().muted[slug];
    main.innerHTML =
      '<div class="game-page"><div class="ctrlbar" role="toolbar" aria-label="' + esc(gName(g)) + '">' +
      '<a class="cbtn" href="#/" aria-label="' + t('exit') + '">✕<span class="lbl">' + t('exit') + '</span></a>' +
      '<h1>' + esc(gName(g)) + '</h1>' +
      '<button class="cbtn" data-c="pause" aria-label="' + t('pause') + '"><span data-pi>❚❚</span><span class="lbl" data-pl>' + t('pause') + '</span></button>' +
      '<button class="cbtn" data-c="restart" aria-label="' + t('restart') + '">↻<span class="lbl">' + t('restart') + '</span></button>' +
      '<button class="cbtn" data-c="mute" aria-pressed="' + muted + '" aria-label="' + t('sound') + '"><span data-mi>' + (muted ? '🔇' : '🔊') + '</span><span class="lbl">' + t('sound') + '</span></button>' +
      '<button class="cbtn" data-c="help" aria-label="' + t('help') + '">?<span class="lbl">' + t('help') + '</span></button>' +
      '<button class="cbtn" data-c="fs" aria-label="' + t('fullscreen') + '">⛶<span class="lbl">' + t('fullscreen') + '</span></button>' +
      '</div>' +
      '<div class="stage' + (g.orientation === 'landscape' ? ' landscape' : '') + '" id="stage"><div class="loading">⏳</div>' +
      '<div class="rotate-hint">📱↻<br>' + t('rotate') + '</div></div>' +
      '<div class="wrap"><div class="game-info" id="info"></div></div></div>';
    var stage = $('#stage');
    frameEl = document.createElement('iframe');
    frameEl.title = gName(g);
    frameEl.setAttribute('allow', 'fullscreen; gamepad; autoplay');
    frameEl.src = 'games/' + slug + '/index.html';
    var loadTimer = setTimeout(function () {
      if (!navigator.onLine) stage.querySelector('.loading').innerHTML = '<div style="text-align:center">' + t('loadErr') + '<br><br><button class="btn" id="retry">' + t('tryAgain') + '</button></div>';
      var rr = $('#retry'); if (rr) rr.onclick = function () { renderGame(slug); };
    }, 8000);
    frameEl.onload = function () { pushGuard(); clearTimeout(loadTimer); var l = stage.querySelector('.loading'); if (l) l.remove(); try { frameEl.contentWindow.focus(); } catch (e) { /* */ } };
    stage.appendChild(frameEl);
    main.querySelector('.ctrlbar').onclick = function (e) {
      var b = e.target.closest('[data-c]'); if (!b) return;
      var c = b.dataset.c;
      if (c === 'pause') send('toggle-pause');
      else if (c === 'restart') send('restart');
      else if (c === 'help') send('help');
      else if (c === 'mute') {
        var m = Core.settings().muted; m[slug] = !m[slug]; Core.setSettings({ muted: m });
        b.setAttribute('aria-pressed', !!m[slug]); b.querySelector('[data-mi]').textContent = m[slug] ? '🔇' : '🔊';
        send('settings');
      } else if (c === 'fs') toggleFs(stage);
      try { frameEl.contentWindow.focus(); } catch (er) { /* */ }
    };
    renderInfo(g);
    window.scrollTo(0, 0);
  }
  // ---------- trang riêng cho Siêu phẩm: màn chờ rồi vào toàn màn hình ----------
  function renderPremium(g) {
    var slug = g.slug;
    document.body.classList.add('in-game', 'in-prem');
    currentSlug = slug;
    pushRecent(slug);
    var muted = !!Core.settings().muted[slug];
    main.innerHTML = '<div class="prem-page" id="stage" style="--pc:' + esc(g.accent || '#7b68c8') + '">' +
      '<div class="ps" id="ps"><div class="ps-bg" style="background-image:url(games/' + slug + '/cover.svg)"></div>' +
      '<div class="ps-box"><img class="ps-cover" src="games/' + slug + '/cover.svg" alt="" width="320" height="240">' +
      '<div class="ps-text"><span class="pc-tag">💎 ' + t('premTag') + '</span><h1>' + esc(gName(g)) + '</h1><p>' + esc(I.pick(g, 'tagline') || '') + '</p>' +
      '<div class="ps-actions"><button class="btn primary ps-go" id="psFs">⛶ ' + t('playFs') + '</button><button class="btn" id="psWin">▶ ' + t('playWin') + '</button></div>' +
      '<a class="ps-back" href="#/">← ' + t('backHome') + '</a></div></div></div>' +
      '<div class="prem-bar" role="toolbar" aria-label="' + esc(gName(g)) + '" hidden><button class="cbtn pb-t" data-c="menu" aria-label="Menu" aria-expanded="false">⋮</button>' +
      '<a class="cbtn pb-x" href="#/" aria-label="' + t('exit') + '" title="' + t('exit') + '">✕</a>' +
      '<button class="cbtn" data-c="mute" aria-pressed="' + muted + '" aria-label="' + t('sound') + '" title="' + t('sound') + '"><span data-mi>' + (muted ? '🔇' : '🔊') + '</span></button>' +
      '<button class="cbtn" data-c="help" aria-label="' + t('help') + '" title="' + t('help') + '">?</button>' +
      '<button class="cbtn" data-c="fs" aria-label="' + t('fullscreen') + '" title="' + t('fullscreen') + '"><span data-fi>⛶</span></button></div></div>';
    var stage = $('#stage'), bar = stage.querySelector('.prem-bar');
    function start(fs) {
      if (fs) toggleFs(stage);
      var ps = $('#ps'); if (ps) ps.remove();
      bar.hidden = false;
      frameEl = document.createElement('iframe');
      frameEl.title = gName(g);
      frameEl.setAttribute('allow', 'fullscreen; gamepad; autoplay');
      frameEl.src = 'games/' + slug + '/index.html';
      frameEl.onload = function () { pushGuard(); try { frameEl.contentWindow.focus(); } catch (e) { /* */ } };
      stage.insertBefore(frameEl, bar);
    }
    $('#psFs').onclick = function () { start(true); };
    $('#psWin').onclick = function () { start(false); };
    bar.onclick = function (e) {
      var b = e.target.closest('[data-c]'); if (!b) return;
      var c = b.dataset.c;
      clearTimeout(barT);
      if (c === 'menu') { var o = !bar.classList.contains('open'); bar.classList.toggle('open', o); b.setAttribute('aria-expanded', o); if (o) barT = setTimeout(close, 5000); return; }
      if (c === 'help') send('help');
      else if (c === 'mute') {
        var m = Core.settings().muted; m[slug] = !m[slug]; Core.setSettings({ muted: m });
        b.setAttribute('aria-pressed', !!m[slug]); b.querySelector('[data-mi]').textContent = m[slug] ? '🔇' : '🔊';
        send('settings');
      } else if (c === 'fs') toggleFs(stage);
      close();
      try { frameEl.contentWindow.focus(); } catch (er) { /* */ }
    };
    var barT = 0;
    function close() { bar.classList.remove('open'); bar.querySelector('.pb-t').setAttribute('aria-expanded', 'false'); }
    window.scrollTo(0, 0);
  }
  document.addEventListener('fullscreenchange', function () {
    var fi = $('.prem-bar [data-fi]'); if (fi) fi.textContent = document.fullscreenElement ? '🗗' : '⛶';
  });
  function send(cmd) { if (frameEl && frameEl.contentWindow) frameEl.contentWindow.postMessage({ hub: 1, cmd: cmd }, location.origin); }
  function toggleFs(stage) {
    var d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    var req = stage.requestFullscreen || stage.webkitRequestFullscreen;
    if (req) {
      try { var p = req.call(stage); if (p && p.catch) p.catch(function () { fakeFs(stage); }); return; } catch (e) { /* */ }
    }
    fakeFs(stage);
  }
  function fakeFs(stage) {
    if (stage.classList.contains('prem-page')) return;
    var on = !stage.classList.contains('fs');
    stage.classList.toggle('fs', on);
    var x = stage.querySelector('.fs-exit');
    if (on && !x) {
      x = document.createElement('button'); x.className = 'cbtn fs-exit'; x.textContent = '✕'; x.setAttribute('aria-label', t('exit'));
      x.style.cssText = 'position:absolute;top:8px;right:8px;z-index:6';
      x.onclick = function () { fakeFs(stage); };
      stage.appendChild(x);
    } else if (!on && x) x.remove();
  }
  function renderInfo(g) {
    var info = $('#info'); if (!info) return;
    if (!DET) return details(function () { if (currentSlug === g.slug) renderInfo(g); });
    var help = I.pick(g, 'help') || '';
    var ctl = g.controls || {};
    var modes = g.modes && g.modes.length ? g.modes : [{ id: 'default', name: '' }];
    var curMode = info.dataset.mode || g.cardMode || modes[0].id;
    if (!modes.some(function (m) { return m.id === curMode; })) curMode = modes[0].id;
    var list = Core.scores(g.slug, curMode);
    var un = Core.unlocked(g.slug);
    var achs = g.achievements || [];
    var nUn = achs.filter(function (a) { return un[a.id]; }).length;
    var similar = GAMES.filter(function (x) { return x.slug !== g.slug && (x.cat === g.cat || (x.cats || []).indexOf(g.cat) >= 0); });
    if (similar.length < 4) similar = similar.concat(GAMES.filter(function (x) { return x.slug !== g.slug && similar.indexOf(x) < 0; })).slice(0, 6);
    var fav = isFav(g.slug);
    info.innerHTML =
      '<div style="display:grid;gap:16px">' +
      '<div class="panel"><h2>' + t('howTo') + '</h2><p>' + esc(I.pick(g, 'desc')) + '</p><p style="white-space:pre-line">' + esc(help) + '</p>' +
      '<button class="btn ' + (fav ? '' : 'primary') + '" id="favBtn">' + (fav ? '💔 ' + t('unfav') : '❤️ ' + t('fav')) + '</button>' +
      '<button class="btn" id="shareBtn">🔗 ' + t('share') + '</button></div>' +
      '<div class="panel"><h2>' + t('controls') + '</h2>' +
      (ctl.keyboard ? '<p>⌨️ ' + esc(I.pick(ctl, 'keyboard')) + '</p>' : '') + (ctl.touch ? '<p>📱 ' + esc(I.pick(ctl, 'touch')) + '</p>' : '') +
      (g.gamepad ? '<p>🎮 ' + (I.lang() === 'en' ? 'Gamepad supported' : 'Hỗ trợ tay cầm chơi game') + '</p>' : '') + '</div>' +
      '<div class="panel"><h2>🏅 ' + t('achievements') + ' (' + nUn + '/' + achs.length + ')</h2><div class="ach-list">' +
      achs.map(function (a) { return achHtml(a, un[a.id]); }).join('') + '</div></div></div>' +
      '<div style="display:grid;gap:16px;align-content:start">' +
      '<div class="panel"><h2>🏆 ' + t('topScores') + '</h2>' +
      (modes.length > 1 ? '<div class="tabs">' + modes.map(function (m) { return '<button data-mode="' + m.id + '" aria-pressed="' + (m.id === curMode) + '">' + esc(I.pick(m, 'name')) + '</button>'; }).join('') + '</div>' : '') +
      (list.length ? '<table class="scores"><thead><tr><th>#</th><th>' + (I.lang() === 'en' ? 'Name' : 'Tên') + '</th><th>' + (I.lang() === 'en' ? 'Score' : 'Điểm') + '</th><th>' + (I.lang() === 'en' ? 'Date' : 'Ngày') + '</th></tr></thead><tbody>' +
        list.map(function (s, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(s.n) + '</td><td><b>' + esc(fmtScore(g, s.s, curMode)) + '</b></td><td>' + fmtDate(s.d) + '</td></tr>'; }).join('') + '</tbody></table>'
        : '<p class="card-meta">' + t('noScores') + '</p>') + '</div>' +
      '<div class="panel"><h2>' + t('similar') + '</h2><div class="grid">' + similar.slice(0, 4).map(card).join('') + '</div></div></div>';
    info.dataset.mode = curMode;
    info.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { info.dataset.mode = b.dataset.mode; renderInfo(g); }; });
    $('#favBtn').onclick = function () { toggleFav(g.slug); renderInfo(g); };
    $('#shareBtn').onclick = function () {
      var url = location.origin + location.pathname + '#/g/' + g.slug, text = gName(g) + ' – GameGame';
      try { if (navigator.share) { navigator.share({ title: text, url: url }).catch(function () { /* */ }); return; } } catch (e) { /* */ }
      try { navigator.clipboard.writeText(url).then(function () { toast(t('linkCopied')); }); } catch (e) { toast(url); }
    };
  }
  function achHtml(a, when) {
    return '<div class="ach' + (when ? '' : ' locked') + '"><span class="ic" aria-hidden="true">' + esc(a.icon || '🏅') + '</span><div><b>' + esc(I.pick(a, 'name')) + '</b><small>' +
      esc(I.pick(a, 'desc')) + (when ? ' · ✓ ' + fmtDate(when) : '') + '</small></div></div>';
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.hub !== 1) return;
    var d = e.data;
    if (d.type === 'fs' && currentSlug && $('#stage')) { toggleFs($('#stage')); return; }
    if (!currentSlug || d.slug !== currentSlug) return;
    if (d.type === 'pausestate') {
      var pi = $('[data-pi]'), pl = $('[data-pl]');
      if (pi) pi.textContent = d.data ? '▶' : '❚❚';
      if (pl) pl.textContent = d.data ? t('resume') : t('pause');
    } else if (d.type === 'backres') { if (backCb) backCb(!!d.data); }
    else if (d.type === 'other') { goHome(); }
    else if (d.type === 'gameover' || d.type === 'unlock' || d.type === 'score') { var g = BY[currentSlug]; if (g) renderInfo(g); }
  });

  // ---------- thành tích ----------
  function renderAchievements() {
    if (!DET) return details(function () { if (/thanh-tich/.test(location.hash)) renderAchievements(); });
    var all = Core.unlocked();
    var total = 0, got = 0;
    var pl = playerLevel();
    var html = '<div class="page"><a href="#/">' + t('back') + '</a><h1>🏅 ' + t('achievements') + '</h1>' +
      '<div class="lvl big"><span class="lvl-n">' + pl.lv + '</span><span class="lvl-t"><b>' + t('level') + ' ' + pl.lv + ' · ' + pl.xp + ' XP</b><span class="lvl-bar"><i style="width:' + pl.pct + '%"></i></span><small>' + t('xpHint').replace('{n}', pl.toNext) + '</small></span></div>';
    var body = '';
    GAMES.forEach(function (g) {
      var achs = g.achievements || [], un = all[g.slug] || {};
      var n = achs.filter(function (a) { return un[a.id]; }).length;
      total += achs.length; got += n;
      body += '<section class="section"><div class="section-head"><h2><a href="#/g/' + g.slug + '">' + esc(gName(g)) + '</a></h2><span>' + n + '/' + achs.length + '</span></div>' +
        '<div class="ach-list">' + achs.map(function (a) { return achHtml(a, un[a.id]); }).join('') + '</div></section>';
    });
    var pct = total ? Math.round(got * 100 / total) : 0;
    var badges = [[10, '🥉'], [25, '🥈'], [50, '🥇'], [75, '💎'], [100, '👑']];
    html += '<p><b>' + got + '/' + total + '</b> ' + t('unlocked') + ' (' + pct + '%)</p><div class="progress"><i style="width:' + pct + '%"></i></div>' +
      '<div class="chips">' + badges.map(function (b) { return '<span class="chip" style="' + (pct >= b[0] ? '' : 'opacity:.35;filter:grayscale(1)') + '">' + b[1] + ' ' + b[0] + '%</span>'; }).join('') + '</div>' + body + '</div>';
    main.innerHTML = html;
  }

  // ---------- thống kê ----------
  function renderStats() {
    var st = Core.stats();
    var totalPlays = 0, totalTime = 0;
    var rows = GAMES.map(function (g) {
      var s = st.games[g.slug] || { plays: 0, time: 0 };
      totalPlays += s.plays || 0; totalTime += s.time || 0;
      return { g: g, s: s };
    }).sort(function (a, b) { return (b.s.plays || 0) - (a.s.plays || 0); });
    main.innerHTML = '<div class="page"><a href="#/">' + t('back') + '</a><h1>📊 ' + t('stats') + '</h1>' +
      '<div class="stat-grid">' +
      '<div class="stat"><b>' + totalPlays + '</b><span>' + t('totalPlays') + '</span></div>' +
      '<div class="stat"><b>' + fmtDur(totalTime) + '</b><span>' + t('totalTime') + '</span></div>' +
      '<div class="stat"><b>🔥 ' + (st.currentStreak || 0) + '</b><span>' + t('streak') + '</span></div>' +
      '<div class="stat"><b>' + (st.bestStreak || 0) + '</b><span>' + t('bestStreak') + '</span></div>' +
      '<div class="stat"><b>' + (st.days || 0) + '</b><span>' + t('daysPlayed') + '</span></div></div>' +
      '<div class="panel"><h2>' + t('perGame') + '</h2><table class="scores"><thead><tr><th>Game</th><th>' + t('totalPlays') + '</th><th>' + t('totalTime') + '</th><th>' + t('best') + '</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td><a href="#/g/' + r.g.slug + '">' + esc(gName(r.g)) + '</a></td><td>' + (r.s.plays || 0) + '</td><td>' + fmtDur(r.s.time || 0) + '</td><td>' + esc(fmtScore(r.g, Core.best(r.g.slug, r.g.cardMode || '_best'), r.g.cardMode)) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';
  }

  // ---------- cài đặt ----------
  function sw(id, on) { return '<span class="switch"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span></span></span>'; }
  function renderSettings() {
    var s = Core.settings();
    main.innerHTML = '<div class="page"><a href="#/">' + t('back') + '</a><h1>⚙️ ' + t('settings') + '</h1>' +
      (Core.storageOK ? '' : '<p class="notice">⚠️ ' + t('storageOff') + '</p>') +
      '<div class="panel">' +
      '<div class="set-row"><label for="sTheme">' + t('setTheme') + '</label><select id="sTheme">' +
      [['system', t('themeSystem')], ['light', t('themeLight')], ['dark', t('themeDark')]].map(function (o) { return '<option value="' + o[0] + '"' + (s.theme === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="set-row"><label for="sLang">' + t('setLang') + '</label><select id="sLang"><option value="vi"' + (s.lang === 'vi' ? ' selected' : '') + '>Tiếng Việt</option><option value="en"' + (s.lang === 'en' ? ' selected' : '') + '>English</option></select></div>' +
      '<div class="set-row"><label for="sName">' + t('setName') + '</label><input class="field" id="sName" maxlength="16" value="' + esc(s.name) + '"></div>' +
      '<div class="set-row"><label for="sMusic">🎵 ' + t('setMusic') + '</label><input type="range" id="sMusic" min="0" max="1" step="0.05" value="' + s.music + '"></div>' +
      '<div class="set-row"><label for="sSfx">🔔 ' + t('setSfx') + '</label><input type="range" id="sSfx" min="0" max="1" step="0.05" value="' + s.sfx + '"></div>' +
      '<div class="set-row"><label for="sVib">📳 ' + t('setVibrate') + '</label>' + sw('sVib', s.vibrate) + '</div>' +
      '<div class="set-row"><label for="sRM">🐢 ' + t('setRM') + '</label>' + sw('sRM', s.reducedMotion) + '</div>' +
      '<div class="set-row"><label for="sCB">🎨 ' + t('setCB') + '</label>' + sw('sCB', s.colorblind) + '</div></div>' +
      '<div class="panel" style="margin-top:16px"><h2>💾 ' + t('backup') + '</h2><div class="hero-actions">' +
      '<button class="btn" id="expBtn">⬇️ ' + t('exportBtn') + '</button>' +
      '<label class="btn" style="cursor:pointer">⬆️ ' + t('importBtn') + '<input type="file" id="impFile" accept="application/json,.json" class="sr"></label>' +
      '<button class="btn ghost" id="resetBtn">🗑️ ' + t('resetBtn') + '</button></div></div>' +
      '<div class="panel" style="margin-top:16px"><h2>📶 ' + t('offlineTitle') + '</h2><button class="btn" id="offlineBtn">⬇️ ' + t('offlineBtn') + (TOTAL_SIZE ? ' (' + fmtBytes(TOTAL_SIZE) + ')' : '') + '</button>' +
      '<p class="card-meta">v' + esc(VERSION) + '</p></div></div>';
    function save(patch) { Core.setSettings(patch); Core.applyTheme(document); }
    $('#sTheme').onchange = function () { save({ theme: this.value }); };
    $('#sLang').onchange = function () { save({ lang: this.value }); I.apply(); renderSettings(); if (this.value === 'en') loadEn(); };
    $('#sName').oninput = function () { save({ name: this.value.trim().slice(0, 16) }); };
    $('#sMusic').oninput = function () { save({ music: +this.value }); };
    $('#sSfx').oninput = function () { save({ sfx: +this.value }); };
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
        try { Core.importAll(JSON.parse(rd.result)); Core.applyTheme(document); I.apply(); toast(t('importOk')); renderSettings(); }
        catch (e) { toast(t('importBad')); }
      };
      rd.readAsText(f);
    };
    var armed = false;
    $('#resetBtn').onclick = function () {
      if (!armed) { armed = true; this.textContent = '⚠️ ' + t('resetConfirm'); return; }
      Core.resetAll(); Core.applyTheme(document); toast(t('resetDone')); renderSettings();
    };
    $('#offlineBtn').onclick = function () { downloadAll(this); };
  }

  // ---------- trang phụ ----------
  function page(title, html) { main.innerHTML = '<div class="page"><a href="#/">' + t('back') + '</a><h1>' + title + '</h1>' + html + '</div>'; }
  function renderAbout() {
    page(t('about'), I.lang() === 'en'
      ? '<p><b>GameGame</b> is a collection of small, home-made web games. No install, no sign-up, no ads, no tracking.</p><p>Every game, picture and sound was made from scratch: graphics are drawn with SVG/Canvas, sounds are synthesised with the Web Audio API.</p><p>After the first visit the site works offline. You can also install it to your home screen.</p><p>Currently ' + GAMES.length + ' games.</p>'
      : '<p><b>GameGame</b> là bộ sưu tập game nhỏ chạy ngay trên trình duyệt: không cài đặt, không đăng ký, không quảng cáo, không theo dõi.</p><p>Mọi game, hình ảnh và âm thanh đều tự làm: đồ họa vẽ bằng SVG/Canvas, âm thanh tạo bằng Web Audio API. Tên game là tên tiếng Việt tự đặt cho thể loại tương ứng.</p><p>Sau lần mở đầu tiên, web chơi được cả khi không có mạng. Bạn có thể cài lên màn hình chính như một ứng dụng.</p><p>Hiện có ' + GAMES.length + ' game. Game mới sẽ được thêm dần.</p>');
  }
  function renderLicenses() {
    page(t('licenses'), '<div class="panel"><h2>Be Vietnam Pro</h2><p>' + (I.lang() === 'en' ? 'Font' : 'Phông chữ') + ' · Copyright 2021 The Be Vietnam Pro Project Authors · SIL Open Font License 1.1. <a href="fonts/OFL.txt">OFL.txt</a></p></div>' +
      '<div class="panel" style="margin-top:16px"><h2>an-array-of-english-words</h2><p>' + (I.lang() === 'en' ? 'English word list used by Daily Word' : 'Danh sách từ tiếng Anh dùng trong Đoán Chữ') + ' · Copyright (c) 2014 Zeke Sikelianos · MIT License. <a href="games/doan-chu/LICENSE-words.txt">LICENSE</a></p></div>' +
      '<div class="panel" style="margin-top:16px"><h2>' + (I.lang() === 'en' ? 'Everything else' : 'Phần còn lại') + '</h2><p>' +
      (I.lang() === 'en' ? 'All other code, game graphics, sounds and quiz questions were written for this site and use no third-party libraries.' : 'Toàn bộ mã nguồn, đồ họa, âm thanh và câu hỏi đố vui còn lại được viết riêng cho web này, không dùng thư viện bên thứ ba.') + '</p></div>');
  }
  function renderPrivacy() {
    page(t('privacy'), I.lang() === 'en'
      ? '<p>This site <b>does not collect any data</b>. There are no accounts, no analytics, no ads and no cookies.</p><p>Scores, achievements, settings and saved games are kept only in your browser storage (localStorage) on this device. You can export, import or erase them in Settings.</p><p>The site loads no resources from other servers.</p>'
      : '<p>Web này <b>không thu thập bất kỳ dữ liệu nào</b>. Không tài khoản, không công cụ thống kê, không quảng cáo, không cookie.</p><p>Điểm, thành tích, cài đặt và ván chơi dở chỉ được lưu trong bộ nhớ trình duyệt (localStorage) trên chính máy của bạn. Bạn có thể xuất, nhập hoặc xóa trong mục Cài đặt.</p><p>Web không tải tài nguyên nào từ máy chủ khác.</p>');
  }
  function renderNotFound() { document.body.classList.remove('in-game'); page('404', '<p>' + t('notFound') + '</p><p><a class="btn primary" href="404.html">🎯 Mini game</a></p>'); }

  // ---------- điều hướng ----------
  function route() {
    var nh = location.hash, wasHome = !prevHash || prevHash === '#/' || prevHash === '#';
    backHome = /^#\/g\//.test(nh) && wasHome; prevHash = nh;
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/');
    currentSlug = null; frameEl = null;
    if (document.fullscreenElement) try { document.exitFullscreen(); } catch (e) { /* */ }
    document.body.classList.toggle('in-game', parts[0] === 'g');
    document.body.classList.remove('in-prem');
    if (!h) renderHome();
    else if (parts[0] === 'g') renderGame(parts[1]);
    else if (parts[0] === 'thanh-tich') renderAchievements();
    else if (parts[0] === 'thong-ke') renderStats();
    else if (parts[0] === 'cai-dat') renderSettings();
    else if (parts[0] === 'gioi-thieu') renderAbout();
    else if (parts[0] === 'giay-phep') renderLicenses();
    else if (parts[0] === 'rieng-tu') renderPrivacy();
    else renderNotFound();
    if (parts[0] !== 'g') window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  // nút ✕ / "về trang chủ" trong trang game
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href="#/"]'); if (a && currentSlug) { e.preventDefault(); goHome(); } });

  // Tìm kiếm trực tiếp từ thanh trên cùng.
  var q = $('#q'), qTimer = 0;
  q.addEventListener('input', function () {
    clearTimeout(qTimer);
    qTimer = setTimeout(function () {
      ui.q = q.value.trim();
      if (location.hash && location.hash !== '#/') { location.hash = '#/'; return; }
      // mô tả game nằm trong details.json: tải khi bắt đầu tìm để tìm được cả theo mô tả
      details(function () { renderHome(); q.focus(); });
    }, 120);
  });
  // Phím tắt "/" để tìm game (như các cổng game lớn)
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '') && !document.body.classList.contains('in-game')) { e.preventDefault(); q.focus(); }
  });
  $('#themeBtn').onclick = function () {
    var cur = document.documentElement.getAttribute('data-theme');
    Core.setSettings({ theme: cur === 'dark' ? 'light' : 'dark' });
    Core.applyTheme(document);
    if (frameEl) send('settings');
  };
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { Core.applyTheme(document); }); } catch (e) { /* */ }
  window.addEventListener('storage', function (e) { if (e.key === 'cl:settings') Core.applyTheme(document); });

  // ---------- PWA: service worker, cài đặt, tải offline ----------
  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; if (!location.hash || location.hash === '#/') renderHome(); });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        function ask(w) { toast(t('updateReady'), { label: t('reload'), fn: function () { w.postMessage('skip'); } }, 0); }
        if (reg.waiting && navigator.serviceWorker.controller) ask(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var w = reg.installing;
          w && w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); });
        });
        setInterval(function () { reg.update().catch(function () { /* */ }); }, 30 * 60 * 1000);
      }).catch(function () { /* */ });
      var reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () { if (reloading) return; reloading = true; location.reload(); });
    });
  }
  function downloadAll(btn) {
    if (!('caches' in window)) { toast(t('offlineNA')); return; }
    var urls = [];
    GAMES.forEach(function (g) { (g.files || []).forEach(function (f) { urls.push('games/' + g.slug + '/' + f); }); });
    var done = 0, label = btn.textContent;
    btn.disabled = true;
    caches.open('cl-games').then(function (c) {
      return Promise.all(urls.map(function (u) {
        return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () { /* */ })
          .then(function () { done++; btn.textContent = t('offlineWorking') + ' ' + Math.round(done * 100 / urls.length) + '%'; });
      }));
    }).then(function () {
      btn.textContent = '✅ ' + t('offlineDone'); toast(t('offlineDone'));
      Core.set('offlineAll', VERSION);
    }).catch(function () { btn.disabled = false; btn.textContent = label; toast(t('loadErr')); });
  }

  // Mô tả tiếng Anh nằm ở games.en.json (chỉ tải khi cần) để trang chủ tiếng Việt nhẹ hơn
  var enLoaded = false;
  function loadEn(cb) {
    if (enLoaded) return cb && cb();
    fetch('games.en.json').then(function (r) { return r.json(); }).then(function (m) { enLoaded = true; Object.keys(m).forEach(function (k) { if (BY[k]) BY[k].desc_en = m[k]; }); }).catch(function () {}).then(function () { if (cb) cb(); });
  }

  // ---------- khởi động ----------
  I.apply();
  fetch('games.json').then(function (r) { return r.json(); }).then(function (j) {
    VERSION = j.version; TOTAL_SIZE = j.totalSize || 0;
    GAMES = j.games || [];
    if (j.sets) GAMES.forEach(function (g) { ['modes', 'files'].forEach(function (k) { if (typeof g[k] === 'number') g[k] = j.sets[g[k]]; }); });
    GAMES.forEach(function (g) { BY[g.slug] = g; });
    // mở thẳng link một game: chèn trang chủ phía sau để vuốt/bấm "quay lại" về trang chủ chứ không rời trang
    if (/^#\/g\//.test(location.hash) && history.replaceState && !(history.state && history.state.gg)) {
      var gh = location.hash; history.replaceState({ gg: 1 }, '', location.pathname + location.search + '#/'); history.pushState({ gg: 1 }, '', location.pathname + location.search + gh); prevHash = '#/';
    }
    if (I.lang() === 'en') loadEn(route); else route();
  }).catch(function () {
    main.innerHTML = '<div class="page"><p class="empty">' + t('loadErr') + '</p><p style="text-align:center"><button class="btn" id="reloadBtn">' + t('tryAgain') + '</button></p></div>';
    $('#reloadBtn').onclick = function () { location.reload(); };
  });
})();
