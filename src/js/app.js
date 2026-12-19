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

  // ---------- biểu tượng & ảnh ----------
  // Biểu tượng vẽ sẵn (sprite SVG trong index.html) thay cho emoji ở giao diện cổng game
  function ic(n, cls) { return '<svg class="i' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function catHue(c) { return (I.CATS[c] && I.CATS[c].hue) || '#8f7dff'; }
  function catIc(c) { return (I.CATS[c] && I.CATS[c].ic) || 'grid'; }
  // Ảnh bìa: Siêu phẩm có keyart (webp 1280x720 + 640x360) thì dùng, không thì dùng cover.svg
  function cover(g) { return 'games/' + g.slug + '/cover.svg'; }
  function art(g, big) {
    if (!g.keyart) return cover(g);
    return 'games/' + g.slug + '/' + (big || !g.keyart_sm ? g.keyart : g.keyart_sm);
  }
  function artSet(g) { return g.keyart && g.keyart_sm ? ' srcset="games/' + g.slug + '/' + g.keyart_sm + ' 640w, games/' + g.slug + '/' + g.keyart + ' 1280w"' : ''; }
  function plTxt(g) { var p = g.players || [1]; return p.indexOf(2) >= 0 ? (p.indexOf(1) >= 0 ? '1–2' : '2') : '1'; }
  function plIc(g) { return (g.players || [1]).indexOf(2) >= 0 ? 'users' : 'user'; }
  function durTxt(g) { return String(g.duration).replace('∞', '∞') + ' ' + t('minutes'); }
  // vòng tiến độ (cấp người chơi, thử thách)
  function ring(pct, inner, cls) {
    var r = 15.5, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    return '<span class="ring ' + (cls || '') + '"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="bg" cx="18" cy="18" r="' + r + '"/><circle class="fg" cx="18" cy="18" r="' + r + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>' + inner + '</span>';
  }
  // nhãn MỚI chỉ cho nhóm game ra mắt gần nhất (tối đa 10 game, trong 21 ngày) để nhãn còn ý nghĩa
  var NEWSET = null;
  function isNew(g) {
    if (!NEWSET) { NEWSET = {}; GAMES.filter(function (x) { return x.added && (Date.now() - Date.parse(x.added)) < 21 * 86400000; }).sort(function (a, b) { return String(b.added).localeCompare(String(a.added)) || b._i - a._i; }).slice(0, 10).forEach(function (x) { NEWSET[x.slug] = 1; }); }
    return !!NEWSET[g.slug];
  }
  function catShort(c) { var x = I.CATS[c]; return x ? (I.lang() === 'en' ? x.se : x.sv) : c; }

  // ---------- thẻ game ----------
  function card(g) {
    var best = Core.best(g.slug, g.cardMode || '_best');
    var save = hasSave(g.slug);
    var b = (g.premium ? '<span class="bdg bdg-prem">' + ic('gem') + t('premTag') + '</span>' : '') +
      (isNew(g) && !g.premium ? '<span class="bdg bdg-new">' + t('new') + '</span>' : '') +
      (g.daily && !g.premium ? '<span class="bdg bdg-daily">' + ic('cal') + (I.lang() === 'en' ? 'Daily' : 'Hằng ngày') + '</span>' : '');
    return '<a class="card" href="#/g/' + g.slug + '" style="--hue:' + (g.premium && g.accent ? esc(g.accent) : catHue(g.cat)) + '">' +
      '<span class="card-art"><img src="' + art(g) + '" alt="" loading="lazy" decoding="async" width="320" height="240">' +
      (b ? '<span class="badges">' + b + '</span>' : '') +
      (isFav(g.slug) ? '<span class="card-fav" aria-hidden="true">' + ic('heart') + '</span>' : '') +
      (save ? '<span class="card-save">' + ic('play') + t('inProgress') + '</span>' : '') +
      '<span class="card-play" aria-hidden="true">' + ic('play') + '</span></span>' +
      '<span class="card-body"><span class="card-title">' + esc(gName(g)) + '</span>' +
      '<span class="card-meta"><span class="c-cat"><i class="dot"></i>' + esc(catShort(g.cat)) + '</span>' +
      '<span class="c-dur">' + ic('clock') + esc(g.duration) + '′</span>' +
      '<span class="c-ply">' + ic(plIc(g)) + plTxt(g) + '</span></span>' +
      (best != null ? '<span class="card-best">' + ic('trophy') + esc(fmtScore(g, best, g.cardMode)) + '</span>' : '') +
      '</span></a>';
  }
  var shelfN = 0;
  function shelf(title, list, o) {
    o = o || {};
    if (!list.length) return '';
    var id = 'sh' + (shelfN++);
    return '<section class="section shelf" aria-labelledby="' + id + 'h"><div class="section-head">' +
      '<span class="hic" style="--hue:' + (o.hue || 'var(--primary)') + '">' + ic(o.ic || 'grid') + '</span>' +
      '<span class="hd-t"><h2 id="' + id + 'h">' + esc(title) + '</h2>' + (o.sub ? '<span class="sub">' + esc(o.sub) + '</span>' : '') + '</span><span class="grow"></span>' +
      (o.cat ? '<button class="see" data-see="' + o.cat + '">' + t('seeAll') + ' (' + o.total + ')' + ic('right') + '</button>' : '') +
      '<span class="arr"><button data-sc="-1" data-for="' + id + '" aria-label="' + t('prev') + '">' + ic('left') + '</button><button data-sc="1" data-for="' + id + '" aria-label="' + t('next') + '">' + ic('right') + '</button></span>' +
      '</div><div class="row" id="' + id + '">' + list.map(card).join('') + '</div></section>';
  }

  // ---------- lọc & sắp xếp ----------
  function durMax(g) { var m = String(g.duration).match(/(\d+)\s*$/); return m ? +m[1] : 99; }
  function inCat(g, c) { return g.cat === c || (g.cats || []).indexOf(c) >= 0; }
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
      if (ui.cat !== 'all' && !inCat(g, ui.cat)) return false;
      if (ui.dur === 'short' && durMax(g) > 3) return false;
      if (ui.dur === 'mid' && (durMax(g) <= 3 || durMax(g) > 10)) return false;
      if (ui.dur === 'long' && durMax(g) <= 10) return false;
      if (ui.ctl === 'touch' && !g.touch) return false;
      if (ui.ctl === 'keyboard' && !g.keyboard) return false;
      if (ui.ctl === 'gamepad' && !g.gamepad) return false;
      if (ui.ply !== 'any' && (g.players || [1]).indexOf(+ui.ply) < 0) return false;
      return true;
    });
    var key = ui.sort;
    list.sort(function (a, b) {
      if (key === 'az') return gName(a).localeCompare(gName(b), 'vi');
      if (key === 'played') return plays(b.slug) - plays(a.slug) || gName(a).localeCompare(gName(b), 'vi');
      return String(b.added).localeCompare(String(a.added)) || a._i - b._i;
    });
    return list;
  }
  function sel(id, label, opts, val) {
    return '<label>' + label + '<select data-f="' + id + '">' + opts.map(function (o) {
      return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('') + '</select></label>';
  }
  function chipsHtml() {
    return '<div class="chips" role="group" aria-label="' + t('byCat') + '"><button class="chip" data-cat="all" aria-pressed="' + (ui.cat === 'all') + '">' + ic('grid') + t('catAll') + ' <small>' + GAMES.length + '</small></button>' +
      Object.keys(I.CATS).map(function (c) {
        var n = GAMES.filter(function (g) { return inCat(g, c); }).length;
        return '<button class="chip" data-cat="' + c + '" style="--hue:' + catHue(c) + '" aria-pressed="' + (ui.cat === c) + '">' + ic(catIc(c)) + esc(catName(c)) + (n ? ' <small>' + n + '</small>' : '') + '</button>';
      }).join('') + '</div>';
  }
  function allSection(title) {
    var f = '<div class="filters">' +
      sel('dur', t('duration'), [['any', t('any')], ['short', '≤ 3 ' + t('minutes')], ['mid', '3–10 ' + t('minutes')], ['long', '> 10 ' + t('minutes')]], ui.dur) +
      sel('ctl', t('control'), [['any', t('any')], ['touch', t('touch')], ['keyboard', t('keyboard')], ['gamepad', I.lang() === 'en' ? 'Gamepad' : 'Tay cầm']], ui.ctl) +
      sel('ply', t('players'), [['any', t('any')], ['1', t('p1')], ['2', t('p2')]], ui.ply) +
      sel('sort', t('sort'), [['new', t('sortNew')], ['played', t('sortPlayed')], ['az', t('sortAZ')]], ui.sort) + '</div>';
    var list = filtered();
    return '<section class="section" id="all"><div class="section-head"><span class="hic">' + ic(ui.q ? 'search' : 'compass') + '</span><span class="hd-t"><h2 id="allH">' + (ui.q ? esc(t('results', { n: list.length, q: ui.q })) : esc(title || t('allGames'))) + '</h2>' +
      '<span class="sub" id="allN">' + t('gamesN', { n: list.length }) + '</span></span></div>' + chipsHtml() + f +
      '<div id="allGrid">' + gridHtml(list) + '</div></section>';
  }
  var PAGE = 24;
  function gridHtml(list) {
    if (!list.length) return '<div class="empty">' + ic('search') + '<p>' + t('noResult') + '</p>' + (ui.q ? '<button class="btn" data-clear>' + ic('x') + t('clearSearch') + '</button>' : '') + '</div>';
    var n = Math.min(list.length, ui.limit || PAGE);
    return '<div class="grid">' + list.slice(0, n).map(card).join('') + '</div>' +
      (list.length > n ? '<div class="more"><button class="btn" data-more>' + t('showMore', { n: Math.min(PAGE * 2, list.length - n) }) + ic('right') + '</button></div>' : '');
  }
  function refreshGrid() {
    var g = $('#allGrid'); if (!g) return;
    var list = filtered();
    g.innerHTML = gridHtml(list);
    var n = $('#allN'); if (n) n.textContent = t('gamesN', { n: list.length });
    var h = $('#allH'); if (h) h.textContent = ui.q ? t('results', { n: list.length, q: ui.q }) : t('allGames');
  }

  // ---------- trang chủ ----------
  var heroTimer = 0;
  function renderHome() {
    document.body.classList.remove('in-game');
    if (ui.q) return renderExplore();
    shelfN = 0;
    var r = recent().map(function (s) { return BY[s]; });
    var fv = favs().filter(function (s) { return BY[s]; }).map(function (s) { return BY[s]; });
    var html = '<div class="wrap view">';
    if (!Core.storageOK) html += '<p class="notice">' + ic('lock') + t('storageOff') + '</p>';
    html += premiumSection();
    html += dashHtml();
    html += shelf(t('continue'), r, { ic: 'play', hue: '#3ddc97' });
    html += dailySection();
    html += shelf(t('featured'), GAMES.filter(function (g) { return g.featured && !g.premium; }), { ic: 'star', hue: '#ffc95c' });
    html += shelf(t('newest'), GAMES.filter(function (g) { return !g.premium; }).sort(function (a, b) { return String(b.added).localeCompare(String(a.added)) || a._i - b._i; }).slice(0, 16), { ic: 'flame', hue: '#ff8a3d', sub: t('newestSub') });
    html += shelf(t('favorites'), fv, { ic: 'heart', hue: '#ff6b81' });
    Object.keys(I.CATS).forEach(function (c) {
      var all = GAMES.filter(function (g) { return inCat(g, c); });
      var top = all.slice().sort(function (a, b) { return (plays(b.slug) > 0) - (plays(a.slug) > 0) || (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || a._i - b._i; }).slice(0, 14);
      html += shelf(catName(c), top, { ic: catIc(c), hue: catHue(c), cat: c, total: all.length });
    });
    html += allSection() + '</div>';
    main.innerHTML = html;
    bindHome();
    startHero();
  }
  function renderExplore() {
    document.body.classList.remove('in-game');
    main.innerHTML = '<div class="wrap view"><div class="ex-head"><h1>' + t('navExplore') + '</h1><p>' + t('exploreSub') + '</p></div>' + allSection() + '</div>';
    bindHome();
  }
  function meHtml() {
    var p = playerLevel();
    return ring(p.pct, '<b>' + p.lv + '</b>') + '<span class="me-t">' + p.xp + ' XP</span>';
  }
  function dashHtml() {
    var p = playerLevel(), st = Core.stats(), g = gameOfDay();
    var offline = ('serviceWorker' in navigator && 'caches' in window);
    return '<div class="dash">' +
      '<a class="tile lvc" href="#/thanh-tich">' + ring(p.pct, '<small>' + t('lvShort') + '</small><b>' + p.lv + '</b>') +
      '<span class="lvc-t"><span class="eyebrow">' + t('yourLevel') + '</span><h3>' + t('level') + ' ' + p.lv + ' · ' + p.xp + ' XP</h3><span class="bar"><i style="width:' + p.pct + '%"></i></span>' +
      '<span class="lvc-s"><span class="fl">' + ic('flame') + (st.currentStreak || 0) + ' ' + t('dayStreak') + '</span><span class="tr">' + ic('trophy') + p.ach + ' ' + t('achShort') + '</span><span>' + t('xpLeft', { n: p.toNext }) + '</span></span></span></a>' +
      (g ? '<a class="tile gotd" href="#/g/' + g.slug + '"><img src="' + art(g) + '" alt="" width="112" height="84" loading="lazy"><span><span class="eyebrow">' + ic('star') + t('gotd') + '</span><b>' + esc(gName(g)) + '</b><small>' + esc(catName(g.cat)) + ' · ' + esc(durTxt(g)) + '</small></span></a>' : '') +
      '<div class="tile quick"><span class="eyebrow">' + ic('dice') + t('quick') + '</span><p>' + t('quickSub') + '</p><div class="acts">' +
      '<button class="btn primary" id="randomBtn">' + ic('dice') + t('random') + '</button>' +
      (offline ? '<button class="btn" id="offlineBtn">' + ic('download') + t('offlineBtn') + (TOTAL_SIZE ? ' · ' + fmtBytes(TOTAL_SIZE) : '') + '</button>' : '') +
      (installEvt ? '<button class="btn ghost" id="installBtn">' + ic('download') + t('install') + '</button>' : '') + '</div></div></div>';
  }
  function premList() { return GAMES.filter(function (g) { return g.premium; }).sort(function (a, b) { return a.premium - b.premium; }); }
  function premMeta(g) {
    return '<span>' + ic(plIc(g)) + (plTxt(g) === '1' ? t('p1') : plTxt(g) === '2' ? t('p2') : t('p12')) + '</span><span>' + ic('clock') + esc(durTxt(g)) + '</span>' +
      (g.touch || g.keyboard || g.gamepad ? '<span class="ctl-ic">' + (g.touch ? '<span title="' + t('touch') + '">' + ic('touch') + '<span class="sr">' + t('touch') + '</span></span>' : '') +
      (g.keyboard ? '<span title="' + t('keyboard') + '">' + ic('keyboard') + '<span class="sr">' + t('keyboard') + '</span></span>' : '') +
      (g.gamepad ? '<span title="Gamepad">' + ic('pad') + '<span class="sr">Gamepad</span></span>' : '') + '</span>' : '') +
      (hasSave(g.slug) ? '<span class="pc-save">' + ic('play') + t('inProgress') + '</span>' : '');
  }
  function premiumSection() {
    var list = premList();
    if (!list.length) return '';
    return '<section class="prem" id="hero" aria-roledescription="carousel" aria-label="' + t('premium') + '"><div class="hc-track" id="hcTrack">' + list.map(premCard).join('') + '</div>' +
      (list.length > 1 ? '<div class="hc-arrows"><button data-hc="-1" aria-label="' + t('prev') + '">' + ic('left') + '</button><button data-hc="1" aria-label="' + t('next') + '">' + ic('right') + '</button></div>' : '') +
      '<div class="hc-thumbs" role="group" aria-label="' + t('premium') + '">' + list.map(function (g, i) {
        return '<button class="hc-th" data-hi="' + i + '" aria-current="' + (i === 0) + '" style="--pc:' + esc(g.accent || '#8f7dff') + '" aria-label="' + esc(gName(g)) + '"><img src="' + art(g) + '" alt="" width="104" height="58" loading="lazy" decoding="async"><span><b>' + esc(gName(g)) + '</b><small>' + esc(catName(g.cat)) + '</small></span></button>';
      }).join('') + '</div></section>';
  }
  function premCard(g, i) {
    return '<a class="pcard' + (i === 0 ? ' first on' : '') + (g.keyart ? '' : ' svg') + '" href="#/g/' + g.slug + '" style="--pc:' + esc(g.accent || '#8f7dff') + '" aria-roledescription="slide" aria-label="' + esc(gName(g)) + ' (' + t('slideOf', { i: i + 1, n: premList().length }) + ')">' +
      '<img src="' + art(g, true) + '"' + artSet(g) + ' sizes="(max-width: 1000px) 100vw, 75vw" alt="" width="1280" height="720"' + (i === 0 ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async">' +
      '<span class="pc-body"><span class="pc-tag">' + ic('gem') + t('premTag') + '</span><b class="pc-name">' + esc(gName(g)) + '</b><span class="pc-line">' + esc(I.pick(g, 'tagline') || '') + '</span>' +
      '<span class="pc-meta">' + premMeta(g) + '</span>' +
      '<span class="pc-cta"><span class="btn light lg pc-play">' + ic('play') + (hasSave(g.slug) ? t('playing') : t('playNow')) + '</span></span></span></a>';
  }
  // băng rôn tự chuyển sau 7 giây; dừng khi rê chuột/đang chọn bằng bàn phím/tab bị ẩn/giảm chuyển động; vuốt được trên điện thoại
  function startHero() {
    clearInterval(heroTimer);
    var hero = $('#hero'), tr = $('#hcTrack'); if (!hero || !tr) return;
    var slides = tr.children, n = slides.length, cur = 0, hold = false;
    function mark(i) {
      if (i === cur && slides[i].classList.contains('on')) return;
      cur = i;
      for (var k = 0; k < n; k++) slides[k].classList.toggle('on', k === i);
      hero.querySelectorAll('.hc-th').forEach(function (b, k) { b.setAttribute('aria-current', k === i); });
    }
    function go(i, user) {
      i = (i + n) % n;
      tr.scrollTo({ left: i * tr.clientWidth, behavior: Core.reducedMotion() ? 'auto' : 'smooth' });
      mark(i);
      if (user) restart();
    }
    var st = 0;
    tr.addEventListener('scroll', function () { clearTimeout(st); st = setTimeout(function () { var i = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)); if (i !== cur) { mark(i); restart(); } }, 90); }, { passive: true });
    hero.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hi],[data-hc]'); if (!b) return;
      if (b.dataset.hi != null) go(+b.dataset.hi, true); else go(cur + (+b.dataset.hc), true);
    });
    function pause(on) { hold = on; hero.classList.toggle('paused', on); }
    hero.addEventListener('mouseenter', function () { pause(true); });
    hero.addEventListener('mouseleave', function () { pause(false); });
    hero.addEventListener('focusin', function () { pause(true); });
    hero.addEventListener('focusout', function () { pause(false); });
    function restart() {
      clearInterval(heroTimer);
      var th = hero.querySelector('.hc-th[aria-current="true"]');
      if (th) { th.setAttribute('aria-current', 'false'); void th.offsetWidth; th.setAttribute('aria-current', 'true'); }
      if (n < 2 || Core.reducedMotion()) { hero.classList.add('paused'); return; }
      heroTimer = setInterval(function () {
        if (!document.body.contains(tr)) { clearInterval(heroTimer); return; }
        if (hold || document.hidden) return;
        go(cur + 1);
      }, 7000);
    }
    restart();
  }
  function dailySection() {
    var list = GAMES.filter(function (g) { return g.daily; });
    if (!list.length) return '';
    var done = list.filter(function (g) { return dailyDone(g.slug); }).length;
    return '<section class="section daily"><div class="section-head">' + ring(done * 100 / list.length, '<b>' + done + '/' + list.length + '</b>', 'dring') +
      '<span class="hd-t"><h2>' + t('todayChallenges') + '</h2><span class="sub">' + t('dailySub') + '</span></span></div><div class="daily-row">' +
      list.map(function (g) {
        var d = dailyDone(g.slug);
        return '<a class="daily-card' + (d ? ' done' : '') + '" href="#/g/' + g.slug + '"><img src="' + art(g) + '" alt="" loading="lazy" width="76" height="57"><span><b>' + esc(gName(g)) + '</b><small>' + (d ? ic('check') + t('dailyDone') : ic('play') + t('dailyPlay')) + '</small></span><span class="st">' + ic('check') + '</span></a>';
      }).join('') + '</div></section>';
  }
  function bindHome() {
    main.querySelectorAll('[data-cat]').forEach(function (b) {
      b.onclick = function () {
        ui.cat = b.dataset.cat; ui.limit = PAGE;
        main.querySelectorAll('[data-cat]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        refreshGrid();
      };
    });
    main.querySelectorAll('[data-f]').forEach(function (s) { s.onchange = function () { ui[s.dataset.f] = s.value; ui.limit = PAGE; refreshGrid(); }; });
    main.onclick = function (e) {
      var m = e.target.closest('[data-more],[data-see],[data-sc],[data-clear]'); if (!m) return;
      if (m.hasAttribute('data-more')) { ui.limit = (ui.limit || PAGE) + PAGE * 2; refreshGrid(); }
      else if (m.hasAttribute('data-clear')) { q.value = ''; ui.q = ''; refreshGrid(); q.focus(); }
      else if (m.dataset.see) {
        ui.cat = m.dataset.see; ui.limit = PAGE;
        main.querySelectorAll('[data-cat]').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.cat === ui.cat); });
        refreshGrid();
        var a = $('#all'); if (a) a.scrollIntoView({ behavior: Core.reducedMotion() ? 'auto' : 'smooth' });
      } else if (m.dataset.sc) {
        var r = document.getElementById(m.dataset.for); if (r) r.scrollBy({ left: (+m.dataset.sc) * r.clientWidth * 0.85, behavior: Core.reducedMotion() ? 'auto' : 'smooth' });
      }
    };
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
      '<a class="cbtn" href="#/" aria-label="' + t('exit') + '">' + ic('left') + '<span class="lbl">' + t('exit') + '</span></a>' +
      '<div class="cb-id"><img src="' + art(g) + '" alt="" width="36" height="27"><span><h1>' + esc(gName(g)) + '</h1><small>' + esc(catName(g.cat)) + ' · ' + esc(durTxt(g)) + '</small></span></div>' +
      '<button class="cbtn" data-c="pause" aria-label="' + t('pause') + '" title="' + t('pause') + '"><span data-pi>' + ic('pause') + '</span><span class="lbl" data-pl>' + t('pause') + '</span></button>' +
      '<button class="cbtn" data-c="restart" aria-label="' + t('restart') + '" title="' + t('restart') + '">' + ic('restart') + '<span class="lbl">' + t('restart') + '</span></button>' +
      '<button class="cbtn" data-c="mute" aria-pressed="' + muted + '" aria-label="' + t('sound') + '" title="' + t('sound') + '"><span data-mi>' + ic(muted ? 'mute' : 'vol') + '</span><span class="lbl">' + t('sound') + '</span></button>' +
      '<button class="cbtn" data-c="help" aria-label="' + t('help') + '" title="' + t('help') + '">' + ic('help') + '<span class="lbl">' + t('help') + '</span></button>' +
      '<span class="cb-sep"></span>' +
      '<button class="cbtn" data-c="fs" aria-label="' + t('fullscreen') + '" title="' + t('fullscreen') + '"><span data-fi>' + ic('expand') + '</span><span class="lbl">' + t('fullscreen') + '</span></button>' +
      '</div>' +
      '<div class="stage' + (g.orientation === 'landscape' ? ' landscape' : '') + '" id="stage"><div class="loading"><span class="spin"></span>' + t('gameLoading') + '</div>' +
      '<div class="rotate-hint">' + ic('touch') + '<span>' + t('rotate') + '</span></div></div>' +
      '<div class="wrap"><div class="game-info" id="info"></div></div></div>';
    var stage = $('#stage');
    frameEl = document.createElement('iframe');
    frameEl.title = gName(g);
    frameEl.setAttribute('allow', 'fullscreen; gamepad; autoplay');
    frameEl.src = 'games/' + slug + '/index.html';
    var loadTimer = setTimeout(function () {
      var l = stage.querySelector('.loading');
      if (!navigator.onLine && l) l.innerHTML = ic('wifi') + '<div style="text-align:center">' + t('loadErr') + '<br><br><button class="btn" id="retry">' + ic('restart') + t('tryAgain') + '</button></div>';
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
      else if (c === 'mute') toggleMute(slug, b);
      else if (c === 'fs') toggleFs(stage);
      try { frameEl.contentWindow.focus(); } catch (er) { /* */ }
    };
    renderInfo(g);
    window.scrollTo(0, 0);
  }
  function toggleMute(slug, b) {
    var m = Core.settings().muted; m[slug] = !m[slug]; Core.setSettings({ muted: m });
    b.setAttribute('aria-pressed', !!m[slug]); b.querySelector('[data-mi]').innerHTML = ic(m[slug] ? 'mute' : 'vol');
    send('settings');
  }
  // ---------- trang riêng cho Siêu phẩm: màn chờ điện ảnh rồi vào toàn màn hình ----------
  function renderPremium(g) {
    var slug = g.slug;
    document.body.classList.add('in-game', 'in-prem');
    currentSlug = slug;
    pushRecent(slug);
    var muted = !!Core.settings().muted[slug];
    var best = Core.best(slug, g.cardMode || '_best'), save = hasSave(slug);
    main.innerHTML = '<div class="prem-page" id="stage" style="--pc:' + esc(g.accent || '#8f7dff') + '">' +
      '<div class="ps' + (g.keyart ? '' : ' svg') + '" id="ps"><img class="ps-bg" src="' + art(g, true) + '"' + artSet(g) + ' sizes="100vw" alt="" width="1280" height="720" fetchpriority="high">' +
      '<div class="ps-top"><a class="ps-back" href="#/">' + ic('left') + t('backHome') + '</a><span class="logo"><img src="icons/logo-96.webp" alt="" width="30" height="30"><span>Game<b>Game</b></span></span></div>' +
      '<div class="ps-box"><img class="ps-cover" src="' + cover(g) + '" alt="" width="320" height="240">' +
      '<div class="ps-text"><span class="pc-tag">' + ic('gem') + t('premTag') + '</span><h1>' + esc(gName(g)) + '</h1><p>' + esc(I.pick(g, 'tagline') || '') + '</p>' +
      '<div class="ps-meta">' + premMeta(g) + (g.achN ? '<span>' + ic('trophy') + g.achN + ' ' + t('ofAch') + '</span>' : '') + (best != null ? '<span>' + ic('star') + t('best') + ': ' + esc(fmtScore(g, best, g.cardMode)) + '</span>' : '') + '</div>' +
      '<div class="ps-actions"><button class="btn light ps-go" id="psFs">' + ic(save ? 'play' : 'expand') + (save ? t('playing') : t('playFs')) + '</button><button class="btn glass" id="psWin">' + ic('play') + t('playWin') + '</button></div>' +
      '<span class="ps-hint">' + t('fsHint') + '</span></div></div></div>' +
      '<div class="prem-bar" role="toolbar" aria-label="' + esc(gName(g)) + '" hidden><button class="cbtn pb-t" data-c="menu" aria-label="' + t('menu') + '" aria-expanded="false">' + ic('dots') + '</button>' +
      '<a class="cbtn pb-x" href="#/" aria-label="' + t('exit') + '" title="' + t('exit') + '">' + ic('x') + '</a>' +
      '<button class="cbtn" data-c="mute" aria-pressed="' + muted + '" aria-label="' + t('sound') + '" title="' + t('sound') + '"><span data-mi>' + ic(muted ? 'mute' : 'vol') + '</span></button>' +
      '<button class="cbtn" data-c="help" aria-label="' + t('help') + '" title="' + t('help') + '">' + ic('help') + '</button>' +
      '<button class="cbtn" data-c="fs" aria-label="' + t('fullscreen') + '" title="' + t('fullscreen') + '"><span data-fi>' + ic('expand') + '</span></button></div></div>';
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
      else if (c === 'mute') toggleMute(slug, b);
      else if (c === 'fs') toggleFs(stage);
      close();
      try { frameEl.contentWindow.focus(); } catch (er) { /* */ }
    };
    var barT = 0;
    function close() { bar.classList.remove('open'); bar.querySelector('.pb-t').setAttribute('aria-expanded', 'false'); }
    window.scrollTo(0, 0);
  }
  document.addEventListener('fullscreenchange', function () {
    document.querySelectorAll('[data-fi]').forEach(function (fi) { fi.innerHTML = ic(document.fullscreenElement ? 'shrink' : 'expand'); });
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
      x = document.createElement('button'); x.className = 'cbtn fs-exit'; x.innerHTML = ic('shrink'); x.setAttribute('aria-label', t('exitFs'));
      x.style.cssText = 'position:absolute;top:8px;right:8px;z-index:6;background:rgba(10,10,20,.6);color:#fff';
      x.onclick = function () { fakeFs(stage); };
      stage.appendChild(x);
    } else if (!on && x) x.remove();
  }
  function ctlText(s) {
    // tô phím tắt dạng "Space", "WASD", "← →" thành phím vẽ
    return esc(s).replace(/(^|[\s(\/,:])((?:Space|Enter|Esc|Shift|Ctrl|Tab|WASD|[A-Z]|[←→↑↓])(?=[\s),\/.:]|$))/g, '$1<span class="kbd">$2</span>');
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
    var similar = GAMES.filter(function (x) { return x.slug !== g.slug && inCat(x, g.cat); });
    if (similar.length < 4) similar = similar.concat(GAMES.filter(function (x) { return x.slug !== g.slug && similar.indexOf(x) < 0; })).slice(0, 6);
    // xoay vòng theo ngày để gợi ý không lặp mãi
    var off = similar.length ? Core.hashStr(g.slug + Core.dayKey()) % similar.length : 0;
    similar = similar.slice(off).concat(similar.slice(0, off)).slice(0, 4);
    var fav = isFav(g.slug);
    info.innerHTML =
      '<div class="gi-col">' +
      '<div class="panel"><div class="gi-hero" style="--hue:' + catHue(g.cat) + '"><img src="' + art(g) + '" alt="" width="200" height="150"><div><h2>' + esc(gName(g)) + '</h2>' +
      '<div class="gi-chips"><span class="cat">' + ic(catIc(g.cat)) + esc(catName(g.cat)) + '</span><span>' + ic('clock') + esc(durTxt(g)) + '</span><span>' + ic(plIc(g)) + plTxt(g) + '</span>' +
      (g.touch ? '<span>' + ic('touch') + t('touch') + '</span>' : '') + (g.keyboard ? '<span>' + ic('keyboard') + t('keyboard') + '</span>' : '') + (g.gamepad ? '<span>' + ic('pad') + 'Gamepad</span>' : '') + '</div>' +
      '<div class="gi-acts"><button class="btn' + (fav ? ' faved' : ' primary') + '" id="favBtn" aria-pressed="' + fav + '">' + ic('heart') + (fav ? t('unfav') : t('fav')) + '</button>' +
      '<button class="btn" id="shareBtn">' + ic('share') + t('share') + '</button></div></div></div></div>' +
      '<div class="panel"><h2>' + ic('help') + t('howTo') + '</h2><p class="lead">' + esc(I.pick(g, 'desc')) + '</p><p class="help-t">' + esc(help) + '</p></div>' +
      '<div class="panel"><h2>' + ic('pad') + t('controls') + '</h2><div class="ctl">' +
      (ctl.keyboard ? '<p><span class="ci">' + ic('keyboard') + '</span><span>' + ctlText(I.pick(ctl, 'keyboard')) + '</span></p>' : '') + (ctl.touch ? '<p><span class="ci">' + ic('touch') + '</span><span>' + esc(I.pick(ctl, 'touch')) + '</span></p>' : '') +
      (g.gamepad ? '<p><span class="ci">' + ic('pad') + '</span><span>' + (I.lang() === 'en' ? 'Gamepad supported' : 'Hỗ trợ tay cầm chơi game') + '</span></p>' : '') + '</div></div>' +
      '<div class="panel"><h2>' + ic('medal') + t('achievements') + '<small>' + nUn + '/' + achs.length + '</small></h2>' + (achs.length ? '<div class="bar" style="margin-bottom:14px"><i style="width:' + Math.round(nUn * 100 / achs.length) + '%"></i></div>' : '') + '<div class="ach-list">' +
      achs.map(function (a) { return achHtml(a, un[a.id]); }).join('') + '</div></div></div>' +
      '<div class="gi-col">' +
      '<div class="panel"><h2>' + ic('trophy') + t('topScores') + '</h2>' +
      (modes.length > 1 ? '<div class="tabs">' + modes.map(function (m) { return '<button data-mode="' + m.id + '" aria-pressed="' + (m.id === curMode) + '">' + esc(I.pick(m, 'name')) + '</button>'; }).join('') + '</div>' : '') +
      (list.length ? '<table class="scores"><thead><tr><th>#</th><th>' + (I.lang() === 'en' ? 'Name' : 'Tên') + '</th><th>' + (I.lang() === 'en' ? 'Score' : 'Điểm') + '</th><th>' + (I.lang() === 'en' ? 'Date' : 'Ngày') + '</th></tr></thead><tbody>' +
        list.map(function (s, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(s.n) + '</td><td><b>' + esc(fmtScore(g, s.s, curMode)) + '</b></td><td>' + fmtDate(s.d) + '</td></tr>'; }).join('') + '</tbody></table>'
        : '<p class="empty-s">' + ic('trophy') + t('noScores') + '</p>') + '</div>' +
      '<div class="panel"><h2>' + ic('grid') + t('similar') + '</h2><div class="sim">' + similar.map(card).join('') + '</div></div></div>';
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
      if (pi) pi.innerHTML = ic(d.data ? 'play' : 'pause');
      if (pl) pl.textContent = d.data ? t('resume') : t('pause');
    } else if (d.type === 'backres') { if (backCb) backCb(!!d.data); }
    else if (d.type === 'other') { goHome(); }
    else if (d.type === 'gameover' || d.type === 'unlock' || d.type === 'score') { var g = BY[currentSlug]; if (g) renderInfo(g); }
  });

  // ---------- trang phụ: khung chung ----------
  function pageHead(title, icon, hue) {
    return '<a class="back" href="#/">' + ic('left') + t('back') + '</a><div class="pg-h"><h1>' + (icon ? '<span class="hic" style="--hue:' + (hue || 'var(--primary)') + '">' + ic(icon) + '</span>' : '') + esc(title) + '</h1></div>';
  }
  function page(title, html, icon) { main.innerHTML = '<div class="page view">' + pageHead(title, icon) + html + '</div>'; }

  // ---------- thành tích ----------
  function renderAchievements() {
    if (!DET) return details(function () { if (/thanh-tich/.test(location.hash)) renderAchievements(); });
    var all = Core.unlocked();
    var total = 0, got = 0;
    var pl = playerLevel();
    var rows = GAMES.map(function (g) {
      var achs = g.achievements || [], un = all[g.slug] || {};
      var n = achs.filter(function (a) { return un[a.id]; }).length;
      total += achs.length; got += n;
      return { g: g, achs: achs, un: un, n: n };
    }).filter(function (r) { return r.achs.length; }).sort(function (a, b) { return (b.n / b.achs.length) - (a.n / a.achs.length) || plays(b.g.slug) - plays(a.g.slug) || a.g._i - b.g._i; });
    var pct = total ? Math.round(got * 100 / total) : 0;
    var badges = [[10, '#cd7f4f'], [25, '#c0c6d6'], [50, '#ffc95c'], [75, '#5cd6ff'], [100, '#b48cff']];
    var html = '<div class="page view">' + pageHead(t('achievements'), 'trophy', '#ffc95c') +
      '<div class="panel lvh">' + ring(pl.pct, '<small>' + t('lvShort') + '</small><b>' + pl.lv + '</b>') + '<div style="flex:1;min-width:0;width:100%"><h2>' + t('level') + ' ' + pl.lv + ' · ' + pl.xp + ' XP</h2><div class="bar"><i style="width:' + pl.pct + '%"></i></div><p>' + t('xpHint').replace('{n}', pl.toNext) + '</p>' +
      '<p style="margin-top:8px"><b style="color:var(--text)">' + got + '/' + total + '</b> ' + t('unlocked') + ' (' + pct + '%)</p></div></div>' +
      '<div class="medals" aria-label="' + t('medals') + '">' + badges.map(function (b) { return '<div class="medal' + (pct >= b[0] ? '' : ' off') + '" style="--mc:' + b[1] + '">' + ic('medal') + b[0] + '%</div>'; }).join('') + '</div>' +
      '<div class="section-head"><span class="hic">' + ic('grid') + '</span><h2>' + t('perGameAch') + '</h2></div>' +
      rows.map(function (r) {
        return '<details class="achg"><summary><img src="' + art(r.g) + '" alt="" loading="lazy" width="56" height="42"><span><b>' + esc(gName(r.g)) + '</b><span class="bar"><i style="width:' + Math.round(r.n * 100 / r.achs.length) + '%"></i></span></span><em>' + r.n + '/' + r.achs.length + '</em>' + ic('right') + '</summary>' +
          '<div class="ach-list">' + r.achs.map(function (a) { return achHtml(a, r.un[a.id]); }).join('') + '</div><div class="go"><a class="btn" href="#/g/' + r.g.slug + '">' + ic('play') + t('play') + '</a></div></details>';
      }).join('') + '</div>';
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
    }).sort(function (a, b) { return (b.s.plays || 0) - (a.s.plays || 0) || (b.s.time || 0) - (a.s.time || 0); });
    var played = rows.filter(function (r) { return r.s.plays; });
    function tile(icn, hue, v, l) { return '<div class="stat"><span class="hic" style="--hue:' + hue + '">' + ic(icn) + '</span><b>' + v + '</b><span>' + l + '</span></div>'; }
    main.innerHTML = '<div class="page view">' + pageHead(t('stats'), 'chart', '#5cb8ff') +
      '<div class="stat-grid">' + tile('play', '#8f7dff', totalPlays, t('totalPlays')) + tile('clock', '#5cb8ff', fmtDur(totalTime), t('totalTime')) +
      tile('flame', '#ff8a3d', st.currentStreak || 0, t('streak')) + tile('star', '#ffc95c', st.bestStreak || 0, t('bestStreak')) + tile('cal', '#3ddc97', st.days || 0, t('daysPlayed')) + '</div>' +
      '<div class="panel"><h2>' + ic('grid') + t('perGame') + '<small>' + played.length + '/' + GAMES.length + '</small></h2>' +
      (played.length ? '<div class="tbl-wrap"><table class="scores"><thead><tr><th>Game</th><th>' + t('totalPlays') + '</th><th>' + t('totalTime') + '</th><th>' + t('best') + '</th></tr></thead><tbody>' +
        played.map(function (r) { return '<tr><td><a href="#/g/' + r.g.slug + '">' + esc(gName(r.g)) + '</a></td><td>' + (r.s.plays || 0) + '</td><td>' + fmtDur(r.s.time || 0) + '</td><td>' + esc(fmtScore(r.g, Core.best(r.g.slug, r.g.cardMode || '_best'), r.g.cardMode)) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : '<p class="empty-s">' + ic('play') + t('noScores') + '</p>') + '</div></div>';
  }

  // ---------- cài đặt ----------
  function sw(id, on) { return '<span class="switch"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span></span></span>'; }
  function srow(icn, id, label, ctrl) { return '<div class="set-row"><label for="' + id + '"><span class="ci">' + ic(icn) + '</span>' + label + '</label>' + ctrl + '</div>'; }
  function renderSettings() {
    var s = Core.settings();
    main.innerHTML = '<div class="page view">' + pageHead(t('settings'), 'sliders') +
      (Core.storageOK ? '' : '<p class="notice">' + ic('lock') + t('storageOff') + '</p>') +
      '<div class="panel set-g"><h2>' + (I.lang() === 'en' ? 'Look & language' : 'Giao diện & ngôn ngữ') + '</h2>' +
      srow('moon', 'sTheme', t('setTheme'), '<select id="sTheme">' + [['system', t('themeSystem')], ['light', t('themeLight')], ['dark', t('themeDark')]].map(function (o) { return '<option value="' + o[0] + '"' + (s.theme === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>') +
      srow('compass', 'sLang', t('setLang'), '<select id="sLang"><option value="vi"' + (s.lang === 'vi' ? ' selected' : '') + '>Tiếng Việt</option><option value="en"' + (s.lang === 'en' ? ' selected' : '') + '>English</option></select>') +
      srow('user', 'sName', t('setName'), '<input class="field" id="sName" maxlength="16" value="' + esc(s.name) + '">') + '</div>' +
      '<div class="panel set-g"><h2>' + (I.lang() === 'en' ? 'Sound & feel' : 'Âm thanh & cảm giác') + '</h2>' +
      srow('vol', 'sMusic', t('setMusic'), '<input type="range" id="sMusic" min="0" max="1" step="0.05" value="' + s.music + '">') +
      srow('bolt', 'sSfx', t('setSfx'), '<input type="range" id="sSfx" min="0" max="1" step="0.05" value="' + s.sfx + '">') +
      srow('touch', 'sVib', t('setVibrate'), sw('sVib', s.vibrate)) + '</div>' +
      '<div class="panel set-g"><h2>' + (I.lang() === 'en' ? 'Accessibility' : 'Trợ năng') + '</h2>' +
      srow('leaf', 'sRM', t('setRM'), sw('sRM', s.reducedMotion)) +
      srow('target', 'sCB', t('setCB'), sw('sCB', s.colorblind)) + '</div>' +
      '<div class="panel set-g"><h2>' + t('backup') + '</h2><div class="set-acts">' +
      '<button class="btn" id="expBtn">' + ic('download') + t('exportBtn') + '</button>' +
      '<label class="btn" style="cursor:pointer">' + ic('share') + t('importBtn') + '<input type="file" id="impFile" accept="application/json,.json" class="sr"></label>' +
      '<button class="btn ghost" id="resetBtn" style="color:var(--coral)">' + ic('x') + t('resetBtn') + '</button></div></div>' +
      '<div class="panel set-g"><h2>' + t('offlineTitle') + '</h2><div class="set-acts"><button class="btn" id="offlineBtn">' + ic('download') + t('offlineBtn') + (TOTAL_SIZE ? ' · ' + fmtBytes(TOTAL_SIZE) : '') + '</button></div>' +
      '<p class="ver">GameGame v' + esc(VERSION) + ' · ' + GAMES.length + ' game</p></div></div>';
    function save(patch) { Core.setSettings(patch); Core.applyTheme(document); }
    $('#sTheme').onchange = function () { save({ theme: this.value }); };
    $('#sLang').onchange = function () { save({ lang: this.value }); I.apply(); syncChrome(); renderSettings(); if (this.value === 'en') loadEn(); };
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
      if (!armed) { armed = true; this.innerHTML = ic('x') + t('resetConfirm'); return; }
      Core.resetAll(); Core.applyTheme(document); toast(t('resetDone')); renderSettings();
    };
    $('#offlineBtn').onclick = function () { downloadAll(this); };
  }

  // ---------- trang phụ ----------
  function renderAbout() {
    page(t('about'), '<div class="panel prose">' + (I.lang() === 'en'
      ? '<p><b>GameGame</b> is a collection of home-made web games. No install, no sign-up, no ads, no tracking.</p><p>Every game, picture and sound was made from scratch: graphics are drawn with SVG/Canvas, sounds are synthesised with the Web Audio API.</p><p>After the first visit the site works offline. You can also install it to your home screen.</p><p>Currently ' + GAMES.length + ' games.</p>'
      : '<p><b>GameGame</b> là bộ sưu tập game chạy ngay trên trình duyệt: không cài đặt, không đăng ký, không quảng cáo, không theo dõi.</p><p>Mọi game, hình ảnh và âm thanh đều tự làm: đồ họa vẽ bằng SVG/Canvas, âm thanh tạo bằng Web Audio API. Tên game là tên tiếng Việt tự đặt cho thể loại tương ứng.</p><p>Sau lần mở đầu tiên, web chơi được cả khi không có mạng. Bạn có thể cài lên màn hình chính như một ứng dụng.</p><p>Hiện có ' + GAMES.length + ' game. Game mới sẽ được thêm dần.</p>') + '</div>', 'help');
  }
  function renderLicenses() {
    page(t('licenses'), '<div class="panel"><h2>Be Vietnam Pro</h2><p>' + (I.lang() === 'en' ? 'Font' : 'Phông chữ') + ' · Copyright 2021 The Be Vietnam Pro Project Authors · SIL Open Font License 1.1. <a href="fonts/OFL.txt">OFL.txt</a></p></div>' +
      '<div class="panel" style="margin-top:16px"><h2>an-array-of-english-words</h2><p>' + (I.lang() === 'en' ? 'English word list used by Daily Word' : 'Danh sách từ tiếng Anh dùng trong Đoán Chữ') + ' · Copyright (c) 2014 Zeke Sikelianos · MIT License. <a href="games/doan-chu/LICENSE-words.txt">LICENSE</a></p></div>' +
      '<div class="panel" style="margin-top:16px"><h2>' + (I.lang() === 'en' ? 'Everything else' : 'Phần còn lại') + '</h2><p>' +
      (I.lang() === 'en' ? 'All other code, game graphics, icons, sounds and quiz questions were written for this site and use no third-party libraries.' : 'Toàn bộ mã nguồn, đồ họa, biểu tượng, âm thanh và câu hỏi đố vui còn lại được viết riêng cho web này, không dùng thư viện bên thứ ba.') + '</p></div>', 'star');
  }
  function renderPrivacy() {
    page(t('privacy'), '<div class="panel prose">' + (I.lang() === 'en'
      ? '<p>This site <b>does not collect any data</b>. There are no accounts, no analytics, no ads and no cookies.</p><p>Scores, achievements, settings and saved games are kept only in your browser storage (localStorage) on this device. You can export, import or erase them in Settings.</p><p>The site loads no resources from other servers.</p>'
      : '<p>Web này <b>không thu thập bất kỳ dữ liệu nào</b>. Không tài khoản, không công cụ thống kê, không quảng cáo, không cookie.</p><p>Điểm, thành tích, cài đặt và ván chơi dở chỉ được lưu trong bộ nhớ trình duyệt (localStorage) trên chính máy của bạn. Bạn có thể xuất, nhập hoặc xóa trong mục Cài đặt.</p><p>Web không tải tài nguyên nào từ máy chủ khác.</p>') + '</div>', 'lock');
  }
  function renderNotFound() {
    document.body.classList.remove('in-game');
    main.innerHTML = '<div class="nf view"><img src="icons/logo-240.webp" alt="" width="120" height="120"><span class="big" aria-hidden="true">404</span><h1>' + t('notFoundTitle') + '</h1><p>' + t('notFoundSub') + '</p>' +
      '<div class="acts"><a class="btn primary lg" href="#/">' + ic('home') + t('backHome') + '</a><a class="btn lg" href="404.html">' + ic('target') + t('playMini') + '</a></div></div>';
  }

  // ---------- điều hướng ----------
  // tô sáng mục đang mở trên thanh trên/dưới, cập nhật huy hiệu cấp
  function syncChrome(name) {
    if (name == null) name = (location.hash.replace(/^#\/?/, '').split('/')[0]) || 'home';
    document.querySelectorAll('[data-nav]').forEach(function (a) { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    var me = $('#meBtn');
    if (me && GAMES.length) { var p = playerLevel(); me.innerHTML = meHtml(); me.setAttribute('aria-label', t('level') + ' ' + p.lv + ' · ' + p.xp + ' XP'); }
  }
  function route() {
    var nh = location.hash, wasHome = !prevHash || prevHash === '#/' || prevHash === '#';
    backHome = /^#\/g\//.test(nh) && wasHome; prevHash = nh;
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/');
    currentSlug = null; frameEl = null;
    clearInterval(heroTimer);
    if (document.fullscreenElement) try { document.exitFullscreen(); } catch (e) { /* */ }
    document.body.classList.toggle('in-game', parts[0] === 'g');
    document.body.classList.remove('in-prem');
    if (!h) renderHome();
    else if (parts[0] === 'g') renderGame(parts[1]);
    else if (parts[0] === 'kham-pha') renderExplore();
    else if (parts[0] === 'thanh-tich') renderAchievements();
    else if (parts[0] === 'thong-ke') renderStats();
    else if (parts[0] === 'cai-dat') renderSettings();
    else if (parts[0] === 'gioi-thieu') renderAbout();
    else if (parts[0] === 'giay-phep') renderLicenses();
    else if (parts[0] === 'rieng-tu') renderPrivacy();
    else renderNotFound();
    syncChrome(h ? parts[0] : 'home');
    if (parts[0] !== 'g') window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  // nút ✕ / "về trang chủ" trong trang game
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href="#/"]'); if (a && currentSlug) { e.preventDefault(); goHome(); } });

  // Tìm kiếm trực tiếp từ thanh trên cùng: kết quả hiện ở trang Khám phá
  var q = $('#q'), qTimer = 0;
  q.addEventListener('input', function () {
    clearTimeout(qTimer);
    qTimer = setTimeout(function () {
      ui.q = q.value.trim(); ui.limit = PAGE;
      // mô tả và từ khóa nằm trong details.json: tải khi bắt đầu tìm để tìm được cả theo mô tả
      details(function () {
        if (location.hash === '#/kham-pha') refreshGrid();
        else if (ui.q) { location.hash = '#/kham-pha'; setTimeout(function () { q.focus(); }, 0); }
      });
    }, 140);
  });
  q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var a = $('#allGrid .card'); if (a && ui.q) a.focus(); } else if (e.key === 'Escape') { q.value = ''; q.dispatchEvent(new Event('input')); q.blur(); } });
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
      // chỉ tải lại khi bản mới thay bản cũ (lần mở đầu tiên service worker nhận quyền thì không cần tải lại)
      var hadCtl = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', function () { if (reloading || !hadCtl) return; reloading = true; location.reload(); });
    });
  }
  function downloadAll(btn) {
    if (!('caches' in window)) { toast(t('offlineNA')); return; }
    btn.disabled = true;
    // danh sách file của từng game nằm trong details.json
    details(function () {
      var urls = [];
      GAMES.forEach(function (g) { (g.files || []).forEach(function (f) { urls.push('games/' + g.slug + '/' + f); }); });
      var done = 0, label = btn.innerHTML;
      caches.open('cl-games').then(function (c) {
        return Promise.all(urls.map(function (u) {
          return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () { /* */ })
            .then(function () { done++; btn.textContent = t('offlineWorking') + ' ' + Math.round(done * 100 / Math.max(1, urls.length)) + '%'; });
        }));
      }).then(function () {
        btn.innerHTML = ic('check') + t('offlineDone'); toast(t('offlineDone'));
        Core.set('offlineAll', VERSION);
      }).catch(function () { btn.disabled = false; btn.innerHTML = label; toast(t('loadErr')); });
    });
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
    GAMES.forEach(function (g, i) { g._i = i; if (j.sets && typeof g.modes === 'number') g.modes = j.sets[g.modes]; BY[g.slug] = g; });
    // mở thẳng link một game: chèn trang chủ phía sau để vuốt/bấm "quay lại" về trang chủ chứ không rời trang
    if (/^#\/g\//.test(location.hash) && history.replaceState && !(history.state && history.state.gg)) {
      var gh = location.hash; history.replaceState({ gg: 1 }, '', location.pathname + location.search + '#/'); history.pushState({ gg: 1 }, '', location.pathname + location.search + gh); prevHash = '#/';
    }
    if (I.lang() === 'en') loadEn(route); else route();
  }).catch(function () {
    main.innerHTML = '<div class="page"><div class="empty">' + ic('wifi') + '<p>' + t('loadErr') + '</p><button class="btn" id="reloadBtn">' + ic('restart') + t('tryAgain') + '</button></div></div>';
    $('#reloadBtn').onclick = function () { location.reload(); };
  });
})();
