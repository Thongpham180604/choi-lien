/* GameGame – cổng game: trang chủ, khám phá, tìm nhanh, trang chơi game. Không thư viện ngoài.
   Trang phụ (thông tin game, thành tích, thống kê, cài đặt…) nằm ở pages.js + pages.css, nạp trễ để trang chủ nhẹ. */
(function () {
  'use strict';
  var Core = window.HubCore, I = window.I18N, t = I.t;
  var main = document.getElementById('main');
  var GAMES = [], BY = {}, TOTAL_SIZE = 0, VERSION = '';
  var DEF_UI = { cat: 'all', dur: 'any', ctl: 'any', ply: 'any', sort: 'pop', q: '', tag: '' };
  var ui = assign({}, DEF_UI);
  var currentSlug = null, frameEl = null, prevHash = location.hash, backHome = false, booted = false;
  function assign(a, b) { for (var k in b) a[k] = b[k]; return a; }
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
  // ---------- chống nhảy trang trên điện thoại ----------
  // iOS: focus vào iframe, game tự focus/scrollIntoView, khôi phục vị trí cuộn của trình duyệt… có thể kéo trang xuống tận cuối
  // (khu chi tiết dưới khung game). Trang tự quản lý vị trí cuộn; vài giây đầu ở trang game, cuộn không do người dùng bị trả về đầu.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  var pinT = 0, userT = 0, homeY = 0;
  ['touchstart', 'wheel', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, function () { userT = Date.now(); }, { passive: true, capture: true }); });
  function coarse() { return matchMedia('(pointer: coarse)').matches; }
  function pinTop(ms) { pinT = Date.now() + (ms || 2500); userT = 0; if (scrollY || scrollX) scrollTo(0, 0); }
  window.addEventListener('scroll', function () { if (currentSlug && (scrollY || scrollX) && Date.now() < pinT && Date.now() - userT > 700) scrollTo(0, 0); }, { passive: true });
  // đưa bàn phím vào game (máy tính); điện thoại không cần – chạm vào game là đủ, và focus iframe trên iOS làm cuộn trang
  function focusFrame() {
    if (!frameEl || coarse()) return;
    var x = scrollX, y = scrollY;
    try { frameEl.contentWindow.focus(); } catch (e) { /* */ }
    if (scrollY !== y || scrollX !== x) scrollTo(x, y);
  }

  // ---------- tiện ích ----------
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function en() { return I.lang() === 'en'; }
  function fmtTime(sec) { sec = Math.round(sec); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
  function fmtScore(g, v, mode) {
    if (v == null) return '–';
    var m = mode && (g.modes || []).filter(function (x) { return x.id === mode; })[0];
    var f = (m && m.format) || g.scoreFormat;
    if (f === 'moves') return v + ' ' + (en() ? 'moves' : 'nước');
    if (f === 'time') return fmtTime(v);
    if (f === 'ms') return v + ' ms';
    if (f === 'money') return (v * 1000).toLocaleString('vi-VN') + 'đ';
    return Number(v).toLocaleString(en() ? 'en' : 'vi');
  }
  // Cấp người chơi: điểm kinh nghiệm từ thành tích, lượt chơi, thời gian và thử thách hằng ngày
  function playerLevel() {
    var st = Core.stats(), all = Core.unlocked(), ach = 0, pl = 0, time = 0;
    Object.keys(all || {}).forEach(function (s) { ach += Object.keys(all[s] || {}).length; });
    Object.keys(st.games || {}).forEach(function (s) { pl += st.games[s].plays || 0; time += st.games[s].time || 0; });
    var xp = ach * 40 + pl * 5 + Math.floor(time / 60) * 2 + (st.days || 0) * 15;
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
  // Chỉ mục tìm kiếm nhỏ: mô tả + từ khóa (search.json, ~50 KB) – nạp khi chạm vào ô tìm hoặc rê chuột lên thẻ
  var SIDX = null, sWait = [];
  function sidx(cb) {
    if (SIDX) return cb && cb();
    if (cb) sWait.push(cb); if (SIDX === 0) return; SIDX = 0;
    fetch('search.json').then(function (r) { return r.json(); }).then(function (j) {
      Object.keys(j).forEach(function (s) { var g = BY[s]; if (g) { g.desc = g.desc || j[s][0]; g.kw = j[s][1] ? j[s][1].split(',') : []; } });
      SIDX = j;
    }).catch(function () { SIDX = null; }).then(function () { var w = sWait; sWait = []; w.forEach(function (f) { f(); }); });
  }
  function hasSave(slug) { return !!Core.get('save:' + slug, null); }
  function dailyDone(slug) { return !!Core.get('daily:' + slug + ':' + Core.dayKey(), null); }
  function gameOfDay() { var pool = GAMES.filter(function (g) { return !g.hidden; }); return pool.length ? pool[Core.hashStr('gotd:' + Core.dayKey()) % pool.length] : null; }
  function fmtDur(sec) { var h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return h ? h + ' ' + t('hours') + ' ' + m + ' ' + t('mins') : m + ' ' + t('mins'); }
  function fmtBytes(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB'; }
  function fmtDate(ms) { try { return new Date(ms).toLocaleDateString(en() ? 'en-GB' : 'vi-VN'); } catch (e) { return ''; } }
  function ago(ms) {
    if (!ms) return '';
    var m = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (m < 2) return t('agoNow'); if (m < 60) return t('agoM', { n: m });
    var h = Math.round(m / 60); if (h < 24) return t('agoH', { n: h });
    var d = Math.round(h / 24); return d < 30 ? t('agoD', { n: d }) : fmtDate(ms);
  }
  var toastTimer = 0;
  function toast(msg, action, ms) {
    var el = document.getElementById('toast');
    el.innerHTML = '<span>' + esc(msg) + '</span>';
    if (action) { var b = document.createElement('button'); b.textContent = action.label; b.onclick = action.fn; el.appendChild(b); }
    el.classList.add('show');
    clearTimeout(toastTimer);
    if (ms !== 0) toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 3200);
  }
  function favs() { return Core.get('favs', []) || []; }
  function isFav(slug) { return favs().indexOf(slug) >= 0; }
  function toggleFav(slug) {
    var on = Core.update('favs', function (f) { f = f || []; var i = f.indexOf(slug); if (i >= 0) f.splice(i, 1); else f.unshift(slug); return f; }, []).indexOf(slug) >= 0;
    // đánh dấu trái tim trên mọi thẻ của game này đang hiện
    document.querySelectorAll('.card[data-slug="' + slug + '"] .card-art').forEach(function (a) {
      var h = a.querySelector('.card-fav'); if (on && !h) a.insertAdjacentHTML('beforeend', favMark()); else if (!on && h) h.remove();
    });
    return on;
  }
  function favMark() { return '<span class="card-fav" aria-hidden="true">' + ic('heart') + '</span>'; }
  function recent() { return (Core.get('recent', []) || []).filter(function (s) { return BY[s]; }); }
  function pushRecent(slug) { Core.update('recent', function (r) { r = (r || []).filter(function (s) { return s !== slug; }); r.unshift(slug); return r.slice(0, 12); }, []); }
  function catName(c) { var x = I.CATS[c]; return x ? (en() ? x.en : x.vi) : c; }
  function gName(g) { return I.pick(g, 'name'); }
  function gStat(slug) { var st = Core.stats(); return st.games[slug] || null; }
  function plays(slug) { var s = gStat(slug); return (s && s.plays) || 0; }
  function lastPlayed(slug) { var s = gStat(slug); return (s && s.last) || 0; }
  function achGot(slug) { return Object.keys(Core.unlocked(slug) || {}).length; }
  function rm() { return Core.reducedMotion(); }
  function smooth() { return rm() ? 'auto' : 'smooth'; }

  // ---------- biểu tượng & ảnh ----------
  function ic(n, cls) { return '<svg class="i' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function catHue(c) { return (I.CATS[c] && I.CATS[c].hue) || '#8f7dff'; }
  function catIc(c) { return (I.CATS[c] && I.CATS[c].ic) || 'grid'; }
  // Ảnh bìa: Siêu phẩm có keyart (webp 1280x720 + 640x360) thì dùng, không thì dùng cover.svg
  function cover(g) { return 'games/' + g.slug + '/cover.svg'; }
  function art(g, big) { return g.keyart ? 'games/' + g.slug + '/' + (big || !g.keyart_sm ? g.keyart : g.keyart_sm) : cover(g); }
  function artSet(g) { return g.keyart && g.keyart_sm ? ' srcset="games/' + g.slug + '/' + g.keyart_sm + ' 640w, games/' + g.slug + '/' + g.keyart + ' 1280w"' : ''; }
  function plTxt(g) { var p = g.players || [1]; return p.indexOf(2) >= 0 ? (p.indexOf(1) >= 0 ? '1–2' : '2') : '1'; }
  function plIc(g) { return (g.players || [1]).indexOf(2) >= 0 ? 'users' : 'user'; }
  function durTxt(g) { return String(g.duration) + ' ' + t('minutes'); }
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
  function catShort(c) { var x = I.CATS[c]; return x ? (en() ? x.se : x.sv) : c; }
  function hueOf(g) { return g.premium && g.accent ? esc(g.accent) : catHue(g.cat); }

  // ---------- thẻ game ----------
  function card(g) {
    var best = Core.best(g.slug, g.cardMode || '_best'), got = achGot(g.slug), n = g.achN || 0;
    var b = (g.premium ? '<span class="bdg bdg-prem">' + ic('gem') + t('premTag') + '</span>' : '') +
      (isNew(g) && !g.premium ? '<span class="bdg bdg-new">' + t('new') + '</span>' : '') +
      (g.daily && !g.premium ? '<span class="bdg bdg-daily">' + ic('cal') + (en() ? 'Daily' : 'Hằng ngày') + '</span>' : '');
    return '<a class="card" href="#/g/' + g.slug + '" data-slug="' + g.slug + '" style="--hue:' + hueOf(g) + '">' +
      '<span class="card-art"><img src="' + art(g) + '" alt="" loading="lazy" decoding="async" width="320" height="240">' +
      (b ? '<span class="badges">' + b + '</span>' : '') + (isFav(g.slug) ? favMark() : '') +
      (hasSave(g.slug) ? '<span class="card-save">' + ic('play') + t('inProgress') + '</span>' : '') +
      (got && n ? '<span class="card-pg" title="' + t('achOf', { a: got, b: n }) + '"><i style="width:' + Math.round(got * 100 / n) + '%"></i></span>' : '') +
      '<span class="card-play" aria-hidden="true">' + ic('play') + '</span></span>' +
      '<span class="card-body"><span class="card-title">' + esc(gName(g)) + '</span>' +
      '<span class="card-meta"><span class="c-cat"><i class="dot"></i>' + esc(catShort(g.cat)) + '</span>' +
      '<span class="c-dur">' + ic('clock') + esc(g.duration) + '′</span>' +
      '<span class="c-ply">' + ic(plIc(g)) + plTxt(g) + '</span></span>' +
      (best != null ? '<span class="card-best">' + ic('trophy') + esc(fmtScore(g, best, g.cardMode)) + '</span>' : '') +
      '</span></a>';
  }
  // thẻ ngang cho "Chơi tiếp": ảnh + lần chơi gần nhất + tiến độ thành tích + kỷ lục
  function cardWide(g) {
    var best = Core.best(g.slug, g.cardMode || '_best'), save = hasSave(g.slug), got = achGot(g.slug), n = g.achN || 0;
    return '<a class="card wcard" href="#/g/' + g.slug + '" data-slug="' + g.slug + '" style="--hue:' + hueOf(g) + '">' +
      '<span class="card-art"><img src="' + art(g) + '" alt="" loading="lazy" decoding="async" width="320" height="240"><span class="card-play" aria-hidden="true">' + ic('play') + '</span></span>' +
      '<span class="wc-body"><span class="card-title">' + esc(gName(g)) + '</span>' +
      '<span class="wc-when' + (save ? ' save' : '') + '">' + (save ? ic('play') + t('resumeSave') : ic('history') + (ago(lastPlayed(g.slug)) || catName(g.cat))) + '</span>' +
      (n ? '<span class="wc-prog"><span class="bar"><i style="width:' + Math.round(got * 100 / n) + '%"></i></span><em>' + got + '/' + n + '</em></span>' : '') +
      (best != null ? '<span class="card-best">' + ic('trophy') + esc(fmtScore(g, best, g.cardMode)) + '</span>' : '') + '</span></a>';
  }
  var shelfN = 0;
  function shelf(title, list, o) {
    o = o || {};
    if (!list.length && !o.empty) return '';
    var id = 'sh' + (shelfN++), href = o.href || (o.cat ? '#/kham-pha?cat=' + o.cat : '');
    return '<section class="section shelf' + (o.wide ? ' wide' : '') + (o.big ? ' big' : '') + '" aria-labelledby="' + id + 'h"><div class="section-head">' +
      '<span class="hic" style="--hue:' + (o.hue || 'var(--primary)') + '">' + ic(o.ic || 'grid') + '</span>' +
      '<span class="hd-t"><h2 id="' + id + 'h">' + esc(title) + '</h2>' + (o.sub ? '<span class="sub">' + esc(o.sub) + '</span>' : '') + '</span><span class="grow"></span>' +
      (href ? '<a class="see" href="' + href + '">' + t('seeAll') + (o.total ? ' <b>' + o.total + '</b>' : '') + ic('right') + '</a>' : '') +
      (list.length ? '<span class="arr"><button data-sc="-1" data-for="' + id + '" aria-label="' + t('prev') + '" disabled>' + ic('left') + '</button><button data-sc="1" data-for="' + id + '" aria-label="' + t('next') + '">' + ic('right') + '</button></span>' : '') +
      '</div>' + (list.length ? '<div class="row" id="' + id + '">' + list.map(o.wide ? cardWide : card).join('') + '</div>' : '<p class="sh-empty">' + ic(o.ic || 'grid') + '<span>' + esc(o.empty) + '</span></p>') + '</section>';
  }

  // ---------- lọc, sắp xếp, từ khóa ----------
  // từ khóa phổ biến (game.json ghi không dấu để tìm) -> nhãn hiển thị đẹp
  var TAGS = { 'logic': ['Logic', 'Logic'], 'tri tue': ['Trí tuệ', 'Brainy'], 'phan xa': ['Phản xạ', 'Reflex'], 'chien thuat': ['Chiến thuật', 'Strategy'],
    'the thao': ['Thể thao', 'Sports'], 'co dien': ['Cổ điển', 'Classic'], 'arcade': ['Arcade', 'Arcade'], 'idle': ['Treo máy', 'Idle'], 'vat ly': ['Vật lý', 'Physics'],
    'mot cham': ['Một chạm', 'One-tap'], 'nhap vai': ['Nhập vai', 'RPG'], 'co dan gian': ['Cờ dân gian', 'Folk games'], 'sinh ton': ['Sinh tồn', 'Survival'],
    'me cung': ['Mê cung', 'Maze'], 'vo tan': ['Vô tận', 'Endless'], 'trum': ['Đánh trùm', 'Boss fights'], 'retro': ['Retro', 'Retro'], 'chill': ['Thư thái', 'Chill'],
    'tri nho': ['Trí nhớ', 'Memory'], 'xuc xac': ['Xúc xắc', 'Dice'], 'so': ['Con số', 'Numbers'], 'hang ngay': ['Hằng ngày', 'Daily'] };
  function tagName(k) { return TAGS[k] ? TAGS[k][en() ? 1 : 0] : k; }
  function durMax(g) { var m = String(g.duration).match(/(\d+)\s*$/); return m ? +m[1] : 99; }
  function inCat(g, c) { return g.cat === c || (g.cats || []).indexOf(c) >= 0; }
  function popRank(g) { return (g.premium ? 4 : 0) + (g.featured ? 2 : 0) + (plays(g.slug) ? 1 : 0); }
  function filtered() {
    var list = ui.q ? searchGames(ui.q).map(function (r) { return r.g; }) : GAMES.slice();
    list = list.filter(function (g) {
      if (ui.cat !== 'all' && !inCat(g, ui.cat)) return false;
      if (ui.tag && (g.kw || []).indexOf(ui.tag) < 0) return false;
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
    if (ui.q && key === 'pop') return list; // đã xếp theo mức khớp
    list.sort(function (a, b) {
      if (key === 'az') return gName(a).localeCompare(gName(b), 'vi');
      if (key === 'played') return plays(b.slug) - plays(a.slug) || a._i - b._i;
      if (key === 'recent') return lastPlayed(b.slug) - lastPlayed(a.slug) || a._i - b._i;
      if (key === 'short') return durMax(a) - durMax(b) || a._i - b._i;
      if (key === 'new') return String(b.added).localeCompare(String(a.added)) || a._i - b._i;
      return popRank(b) - popRank(a) || a._i - b._i;
    });
    return list;
  }
  function sel(id, label, opts, val) {
    return '<label class="fsel' + (val !== opts[0][0] && id !== 'sort' ? ' on' : '') + '"><span>' + label + '</span><select data-f="' + id + '">' + opts.map(function (o) {
      return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('') + '</select>' + ic('right', 'chev') + '</label>';
  }
  function chipsHtml() {
    return '<div class="chips" role="group" aria-label="' + t('byCat') + '"><button class="chip" data-cat="all" aria-pressed="' + (ui.cat === 'all') + '">' + ic('grid') + t('catAll') + ' <small>' + GAMES.length + '</small></button>' +
      Object.keys(I.CATS).map(function (c) {
        var n = GAMES.filter(function (g) { return inCat(g, c); }).length;
        return '<button class="chip" data-cat="' + c + '" style="--hue:' + catHue(c) + '" aria-pressed="' + (ui.cat === c) + '">' + ic(catIc(c)) + esc(catName(c)) + (n ? ' <small>' + n + '</small>' : '') + '</button>';
      }).join('') + '</div>';
  }
  function tagsHtml() {
    if (!SIDX) return '<div class="tags" id="tagRow"></div>';
    return '<div class="tags" id="tagRow" role="group" aria-label="' + t('tags') + '">' + ic('tag') + Object.keys(TAGS).map(function (k) {
      return '<button class="tagc" data-tag="' + k + '" aria-pressed="' + (ui.tag === k) + '">' + esc(tagName(k)) + '</button>';
    }).join('') + '</div>';
  }
  function filtersHtml() {
    return sel('sort', ic('sort'), [['pop', t('sortPop')], ['new', t('sortNew')], ['recent', t('sortRecent')], ['played', t('sortPlayed')], ['short', t('sortShort')], ['az', t('sortAZ')]], ui.sort) +
      sel('dur', t('duration'), [['any', t('any')], ['short', '≤ 3 ' + t('minutes')], ['mid', '3–10 ' + t('minutes')], ['long', '> 10 ' + t('minutes')]], ui.dur) +
      sel('ctl', t('control'), [['any', t('any')], ['touch', t('touch')], ['keyboard', t('keyboard')], ['gamepad', en() ? 'Gamepad' : 'Tay cầm']], ui.ctl) +
      sel('ply', t('players'), [['any', t('any')], ['1', t('p1')], ['2', t('p2')]], ui.ply);
  }
  function anyFilter() { return ui.cat !== 'all' || ui.tag || ui.dur !== 'any' || ui.ctl !== 'any' || ui.ply !== 'any' || ui.q; }
  function allSection(explore) {
    var list = filtered();
    return '<section class="section' + (explore ? ' xp' : '') + '" id="all"><div class="section-head"><span class="hic">' + ic(ui.q ? 'search' : 'compass') + '</span><span class="hd-t"><h2 id="allH">' + headTxt(list) + '</h2>' +
      '<span class="sub" id="allN" role="status">' + t('gamesN', { n: list.length }) + '</span></span></div>' +
      '<div class="xbar">' + chipsHtml() + (explore ? tagsHtml() : '') + '<div class="filters">' + filtersHtml() +
      '<button class="btn ghost sm clr" data-clearall' + (anyFilter() ? '' : ' hidden') + '>' + ic('x') + t('clearAll') + '</button></div></div>' +
      '<div id="allGrid">' + gridHtml(list) + '</div></section>';
  }
  function headTxt(list) { return esc(ui.q ? t('results', { n: list.length, q: ui.q }) : ui.cat !== 'all' ? catName(ui.cat) : t('allGames')); }
  var PAGE = 24;
  function gridHtml(list) {
    if (!list.length) {
      var sug = GAMES.filter(function (g) { return g.featured; }).slice(0, 4);
      return '<div class="empty">' + ic('search') + '<p>' + t('noResult') + '</p><div class="acts">' + (ui.q ? '<button class="btn" data-clear>' + ic('x') + t('clearSearch') + '</button>' : '') +
        (anyFilter() ? '<button class="btn" data-clearall>' + ic('x') + t('clearAll') + '</button>' : '') + '</div>' +
        (sug.length ? '<p class="eyebrow">' + t('spTry') + '</p><div class="grid sug">' + sug.map(card).join('') + '</div>' : '') + '</div>';
    }
    var n = Math.min(list.length, ui.limit || PAGE);
    return '<div class="grid">' + list.slice(0, n).map(card).join('') + '</div>' +
      (list.length > n ? '<div class="more"><button class="btn" data-more>' + t('showMore', { n: Math.min(PAGE * 2, list.length - n) }) + ic('right') + '</button></div>' : '');
  }
  function refreshGrid() {
    var g = $('#allGrid'); if (!g) return;
    var list = filtered();
    g.innerHTML = gridHtml(list);
    var n = $('#allN'); if (n) n.textContent = t('gamesN', { n: list.length });
    var h = $('#allH'); if (h) h.innerHTML = headTxt(list);
    main.querySelectorAll('[data-cat]').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.cat === ui.cat); });
    main.querySelectorAll('[data-tag]').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.tag === ui.tag); });
    main.querySelectorAll('.fsel').forEach(function (l) { var s = l.querySelector('select'); l.classList.toggle('on', s.dataset.f !== 'sort' && s.selectedIndex > 0); });
    var c = main.querySelector('.filters [data-clearall]'); if (c) c.hidden = !anyFilter();
    watchMore();
    if (/^#\/kham-pha/.test(location.hash)) syncUrl();
  }
  // trạng thái lọc nằm trên địa chỉ trang: quay lại / chia sẻ link giữ nguyên bộ lọc
  function syncUrl() {
    var p = [];
    ['cat', 'tag', 'q', 'sort', 'dur', 'ctl', 'ply'].forEach(function (k) { if (ui[k] && ui[k] !== DEF_UI[k]) p.push(k + '=' + encodeURIComponent(ui[k])); });
    var h = '#/kham-pha' + (p.length ? '?' + p.join('&') : '');
    if (h !== location.hash && history.replaceState) { history.replaceState(history.state, '', location.pathname + location.search + h); prevHash = h; }
  }
  function readUrl(qs) {
    assign(ui, DEF_UI); ui.limit = PAGE;
    (qs || '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) { var k = kv.slice(0, i); if (k in DEF_UI) try { ui[k] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { /* */ } } });
  }
  // cuộn vô tận ở trang Khám phá (nút "Xem thêm" vẫn còn cho bàn phím/trình đọc màn hình)
  var moreObs = null;
  function watchMore() {
    if (moreObs) moreObs.disconnect();
    document.body.classList.remove('inst-on');
    if (rsObs) { rsObs.disconnect(); rsObs = null; }
    var m = main.querySelector('.xp .more'); if (!m || !('IntersectionObserver' in window)) return;
    moreObs = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { var b = m.querySelector('[data-more]'); if (b) b.click(); } }, { rootMargin: '600px 0px' });
    moreObs.observe(m);
  }

  // ---------- tìm kiếm: khớp đầu từ, không dấu, tô sáng, gõ sai một chữ vẫn ra ----------
  var NC = {};
  function nch(c) { var r = NC[c]; if (r == null) r = NC[c] = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase(); return r; }
  function nmap(s) { var o = '', m = []; for (var i = 0; i < s.length; i++) { var c = nch(s[i]); for (var k = 0; k < c.length; k++) { o += c[k]; m.push(i); } } return { s: o, m: m }; }
  function qWords(q) { return Core.normalize(q).split(/[^a-z0-9]+/).filter(Boolean); }
  function hit(str, words) {
    if (!str) return null;
    var N = nmap(str), s = N.s, rs = [], q = 0;
    for (var j = 0; j < words.length; j++) {
      var w = words[j], i = -1, k = 0;
      while ((k = s.indexOf(w, k)) >= 0) { if (k === 0 || !/[a-z0-9]/.test(s[k - 1])) { i = k; break; } k++; }
      if (i < 0) { if (w.length < 3 || (i = s.indexOf(w)) < 0) return null; q += 1; } else q += i === 0 ? 4 : 3;
      rs.push([N.m[i], N.m[i + w.length - 1] + 1]);
    }
    return { r: rs, q: q, pre: s.indexOf(words.join(' ')) === 0 };
  }
  function mark(str, h) {
    if (!h) return esc(str);
    var rs = h.r.slice().sort(function (a, b) { return a[0] - b[0]; }), out = '', p = 0;
    rs.forEach(function (r) { if (r[0] < p) return; out += esc(str.slice(p, r[0])) + '<mark>' + esc(str.slice(r[0], r[1])) + '</mark>'; p = r[1]; });
    return out + esc(str.slice(p));
  }
  function near(a, b) { // khoảng cách sửa ≤ 1 (thêm/bớt/đổi/đảo một chữ)
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && a[i] === b[i]) i++;
    if (i === a.length && i === b.length) return true;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  function searchGames(q) {
    var words = qWords(q); if (!words.length) return [];
    var out = [];
    GAMES.forEach(function (g) {
      var nm = gName(g), alt = en() ? g.name : g.name_en, h = hit(nm, words), ha = !h && hit(alt, words), s = 0, why = null;
      if (h) s = 100 + h.q * 10 + (h.pre ? 40 : 0);
      else if (ha) { s = 70 + ha.q * 5; why = { t: 'alt', s: alt, h: ha }; }
      else {
        var kw = (g.kw || []), kh = null, kk = '';
        for (var i = 0; i < kw.length && !kh; i++) { kh = hit(kw[i], words); kk = kw[i]; }
        if (kh) { s = 40 + kh.q; why = { t: 'tag', s: TAGS[kk] ? tagName(kk) : kk, h: TAGS[kk] ? null : kh }; }
        else if (hit(catName(g.cat) + ' ' + catShort(g.cat), words)) s = 30;
        else if (hit(I.pick(g, 'desc'), words)) s = 15;
      }
      if (s) out.push({ g: g, s: s + popRank(g), h: h, why: why });
    });
    if (!out.length) { // không khớp: thử gõ sai một chữ
      GAMES.forEach(function (g) {
        var nw = qWords(gName(g) + ' ' + (g.name_en || '')), ok = words.every(function (w) { return w.length < 4 ? nw.some(function (x) { return x.indexOf(w) === 0; }) : nw.some(function (x) { return near(w, x) || near(w, x.slice(0, w.length)); }); });
        if (ok) out.push({ g: g, s: 10 + popRank(g), h: null, why: null });
      });
    }
    out.sort(function (a, b) { return b.s - a.s || a.g._i - b.g._i; });
    return out;
  }

  // ---------- ô tìm nhanh (bảng gợi ý, điều khiển bằng bàn phím) ----------
  var q = $('#q'), sp = $('#sp'), qTimer = 0, spItems = [], spAct = -1;
  function searches() { return Core.get('searches', []) || []; }
  function saveSearch(s) { s = s.trim(); if (s.length < 2) return; Core.update('searches', function (l) { l = (l || []).filter(function (x) { return x.toLowerCase() !== s.toLowerCase(); }); l.unshift(s); return l.slice(0, 6); }, []); }
  function spRow(g, o, i) {
    o = o || {};
    return '<a class="sp-g" role="option" id="sp' + i + '" data-k href="#/g/' + g.slug + '" style="--hue:' + hueOf(g) + '"><img src="' + art(g) + '" alt="" width="64" height="48" loading="lazy">' +
      '<span class="sp-t"><b>' + (o.h ? mark(gName(g), o.h) : esc(gName(g))) + '</b><small><i class="dot"></i>' + esc(catShort(g.cat)) + ' · ' + esc(g.duration) + '′' +
      (o.why ? ' · <span class="sp-why">' + (o.why.t === 'tag' ? ic('tag') : '') + (o.why.h ? mark(o.why.s, o.why.h) : esc(o.why.s)) + '</span>' : o.sub ? ' · ' + esc(o.sub) : '') + '</small></span>' +
      (hasSave(g.slug) ? '<span class="sp-save">' + ic('play') + '</span>' : '') + ic('enter', 'sp-ent') + '</a>';
  }
  function spHead(txt, extra) { return '<div class="sp-h" role="presentation"><span>' + esc(txt) + '</span>' + (extra || '') + '</div>'; }
  function spRender() {
    if (!sp) return;
    var v = q.value.trim(), html = '', n = 0, pre = false;
    if (!v) {
      var rs = searches(), rc = recent().slice(0, 4);
      if (rs.length) html += spHead(t('spRecent'), '<button class="sp-x" data-spclear aria-label="' + t('clearSearch') + '">' + ic('x') + '</button>') + '<div class="sp-chips">' + rs.map(function (s) { return '<button class="sp-c" role="option" id="sp' + (n++) + '" data-k data-q="' + esc(s) + '">' + ic('history') + esc(s) + '</button>'; }).join('') + '</div>';
      if (rc.length) html += spHead(t('spPlayed')) + rc.map(function (s) { return spRow(BY[s], { sub: ago(lastPlayed(s)) }, n++); }).join('');
      html += spHead(t('spCats')) + '<div class="sp-chips">' + Object.keys(I.CATS).map(function (c) { return '<a class="sp-c cat" role="option" id="sp' + (n++) + '" data-k href="#/kham-pha?cat=' + c + '" style="--hue:' + catHue(c) + '">' + ic(catIc(c)) + esc(catShort(c)) + '</a>'; }).join('') + '</div>';
    } else {
      var res = searchGames(v), words = qWords(v);
      var cats = Object.keys(I.CATS).filter(function (c) { return hit(catName(c) + ' ' + catShort(c), words); });
      if (!res.length && !cats.length) html += '<div class="sp-none">' + ic('search') + '<span>' + esc(t('spNone', { q: v })) + '</span></div>' + spHead(t('spTry')) + GAMES.filter(function (g) { return g.featured; }).slice(0, 3).map(function (g) { return spRow(g, null, n++); }).join('');
      else {
        pre = true;
        html += res.slice(0, 7).map(function (r) { return spRow(r.g, { h: r.h, why: r.why }, n++); }).join('');
        if (cats.length) html += spHead(t('spCats')) + '<div class="sp-chips">' + cats.map(function (c) { return '<a class="sp-c cat" role="option" id="sp' + (n++) + '" data-k href="#/kham-pha?cat=' + c + '" style="--hue:' + catHue(c) + '">' + ic(catIc(c)) + esc(catName(c)) + '</a>'; }).join('') + '</div>';
        if (res.length) html += '<a class="sp-all" role="option" id="sp' + (n++) + '" data-k href="#/kham-pha?q=' + encodeURIComponent(v) + '">' + ic('search') + '<span>' + esc(t('spAll', { n: res.length })) + '</span>' + ic('right') + '</a>';
      }
    }
    html += '<div class="sp-foot" role="presentation" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> ' + t('spHint') + '</span><span><kbd>↵</kbd> ' + t('spOpen') + '</span><span><kbd>Esc</kbd> ' + t('spClose') + '</span></div>';
    sp.innerHTML = html;
    spItems = [].slice.call(sp.querySelectorAll('[data-k]'));
    spSet(pre && spItems.length ? 0 : -1);
  }
  function spSet(i) {
    if (spAct >= 0 && spItems[spAct]) spItems[spAct].removeAttribute('aria-selected');
    spAct = i;
    if (i >= 0 && spItems[i]) { spItems[i].setAttribute('aria-selected', 'true'); q.setAttribute('aria-activedescendant', spItems[i].id); spItems[i].scrollIntoView({ block: 'nearest' }); }
    else q.removeAttribute('aria-activedescendant');
  }
  function onExplore() { return /^#\/kham-pha/.test(location.hash); }
  function spOpen() {
    if (!sp || onExplore()) return;
    spRender(); sp.hidden = false; q.setAttribute('aria-expanded', 'true'); document.body.classList.add('sp-on');
  }
  function spClose() { if (!sp || sp.hidden) return; sp.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); document.body.classList.remove('sp-on'); }
  if (sp) {
    sp.addEventListener('mousedown', function (e) { e.preventDefault(); }); // giữ tiêu điểm ở ô tìm: nhấn giữ lâu vẫn mở được mục
    sp.addEventListener('mousemove', function (e) { var a = e.target.closest('[data-k]'); if (a) { var i = spItems.indexOf(a); if (i !== spAct) spSet(i); } });
    sp.addEventListener('click', function (e) {
      var c = e.target.closest('[data-spclear]');
      if (c) { Core.set('searches', []); spRender(); q.focus(); return; }
      var b = e.target.closest('[data-q]');
      if (b) { q.value = b.dataset.q; spRender(); q.focus(); return; }
      if (e.target.closest('a')) { saveSearch(q.value); spClose(); q.blur(); }
    });
  }
  q.addEventListener('focus', function () { sidx(function () { if (document.activeElement === q && !sp.hidden) spRender(); }); spOpen(); });
  q.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== q) spClose(); }, 120); });
  q.addEventListener('input', function () {
    clearTimeout(qTimer);
    if (onExplore()) {
      qTimer = setTimeout(function () { sidx(function () { ui.q = q.value.trim(); ui.limit = PAGE; refreshGrid(); }); }, 120);
      return;
    }
    if (sp.hidden) spOpen(); else spRender();
  });
  q.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      if (onExplore()) { if (k === 'ArrowDown') { var a = $('#allGrid .card'); if (a) { e.preventDefault(); a.focus(); } } return; }
      e.preventDefault(); if (sp.hidden) spOpen();
      var n = spItems.length; if (!n) return;
      spSet(k === 'ArrowDown' ? (spAct + 1) % n : (spAct <= 0 ? n - 1 : spAct - 1));
    } else if (k === 'Enter') {
      e.preventDefault();
      if (onExplore()) { saveSearch(q.value); var c = $('#allGrid .card'); if (c && ui.q) c.focus(); return; }
      var it = spAct >= 0 && spItems[spAct];
      if (it) it.click();
      else if (q.value.trim()) { saveSearch(q.value); spClose(); location.hash = '#/kham-pha?q=' + encodeURIComponent(q.value.trim()); }
    } else if (k === 'Escape') {
      if (q.value) { q.value = ''; q.dispatchEvent(new Event('input')); } else { spClose(); q.blur(); }
    }
  });
  // phím tắt "/" hoặc Ctrl/⌘+K để tìm (như các cổng game và kho ứng dụng lớn)
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (document.body.classList.contains('in-game')) return;
    if ((e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(tag)) || ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K'))) { e.preventDefault(); q.focus(); q.select(); }
  });

  // ---------- thẻ xem trước khi rê chuột (máy tính) ----------
  // [w15-home] mã + CSS của thẻ nằm ở js/home-pv.js + css/home-pv.css, chỉ nạp khi rê chuột thật lên thẻ (trang chủ nhẹ hơn)
  var pvT = 0, pvSt = 0, pvWait = null;
  function pvHide(now) { clearTimeout(pvT); pvWait = null; if (GG.pv) GG.pv.hide(now); }
  function pvLoad(c) {
    pvWait = c; if (pvSt) return; pvSt = 1;
    assign(GG, { achGot: achGot, isNew: isNew, sidx: sidx, sidxOK: function () { return !!SIDX; } });
    var n = 2, f = function () { if (--n) return; if (GG.pv && pvWait && pvWait.matches(':hover')) GG.pv.show(pvWait); };
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/home-pv.css'; l.onload = l.onerror = f;
    var s = document.createElement('script'); s.src = 'js/home-pv.js'; s.onload = s.onerror = f;
    document.head.appendChild(l); document.head.appendChild(s);
  }
  // chỉ với chuột thật (pointerType), máy cảm ứng không bị bật thẻ khi chạm
  main.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    var c = e.target.closest('.card[data-slug]'); if (!c || c.closest('.sp, .sim') || c.classList.contains('wcard')) return;
    if (GG.pv && GG.pv.card() === c) { GG.pv.keep(); return; }
    clearTimeout(pvT); pvT = setTimeout(function () { if (!c.matches(':hover')) return; if (GG.pv) GG.pv.show(c); else pvLoad(c); }, 520);
  });
  main.addEventListener('pointerout', function (e) {
    if (e.pointerType !== 'mouse') return;
    var c = e.target.closest('.card[data-slug]'); if (!c || (e.relatedTarget && c.contains(e.relatedTarget))) return;
    clearTimeout(pvT); if (GG.pv && GG.pv.card() === c && !GG.pv.inside(e.relatedTarget)) GG.pv.hide();
  });
  window.addEventListener('scroll', function () { if (GG.pv && GG.pv.card()) GG.pv.hide(true); }, { passive: true });

  // chuyển cảnh: ảnh thẻ game "bay" thành màn tải của trang chơi (View Transitions; bỏ qua khi giảm chuyển động)
  var morphEl = null;
  function morphFrom(img) { if (!document.startViewTransition || rm()) return; if (morphEl) morphEl.style.viewTransitionName = ''; morphEl = img; img.style.viewTransitionName = 'gart'; }
  main.addEventListener('click', function (e) {
    var a = e.target.closest('a.card, a.pcard, a.daily-card, a.gotd'); if (!a) return;
    var im = a.querySelector('img'); if (im) morphFrom(im);
  });

  // ---------- trang chủ ----------
  var heroTimer = 0, rsObs = null;
  function renderHome() {
    document.body.classList.remove('in-game');
    assign(ui, DEF_UI); ui.limit = PAGE;
    shelfN = 0;
    var r = recent().map(function (s) { return BY[s]; });
    var fv = favs().filter(function (s) { return BY[s]; }).map(function (s) { return BY[s]; });
    var html = '<div class="wrap view home">';
    if (!Core.storageOK) html += '<p class="notice">' + ic('lock') + t('storageOff') + '</p>';
    html += premiumSection();
    html += '<div id="instSlot">' + instBanner() + '</div>';
    if (!Core.get('onb', 0) && !r.length) html += onbHtml();
    // [w15-home] "Chơi tiếp": ván đang dở lên trước, rồi game vừa chơi
    var cont = r.filter(function (g) { return hasSave(g.slug); }).concat(r.filter(function (g) { return !hasSave(g.slug); })).slice(0, 10);
    html += shelf(t('continue'), cont, { ic: 'play', hue: '#3ddc97', wide: true, sub: t('recentSub') });
    var lk = (Core.get('likes', []) || []).filter(function (c) { return I.CATS[c]; });
    var daySort = function (a, b) { return popRank(b) - popRank(a) || Core.hashStr(a.slug + Core.dayKey()) % 7 - Core.hashStr(b.slug + Core.dayKey()) % 7; };
    var np = GAMES.filter(function (g) { return !g.premium; });
    if (lk.length) html += shelf(t('forYou'), np.filter(function (g) { return lk.some(function (c) { return inCat(g, c); }) && plays(g.slug) === 0; }).sort(daySort).slice(0, 14), { ic: 'target', hue: '#ff6b81', sub: t('forYouSub') });
    html += dashHtml();
    html += dailySection();
    if (r[0]) {
      var seen = {}; r.forEach(function (g) { seen[g.slug] = 1; });
      var like = GAMES.filter(function (g) { return !seen[g.slug] && inCat(g, r[0].cat); }).sort(function (a, b) { return popRank(b) - popRank(a) || a._i - b._i; }).slice(0, 12);
      html += shelf(t('becausePlayed', { g: gName(r[0]).split(':')[0] }), like, { ic: 'compass', hue: catHue(r[0].cat), sub: t('becauseSub') });
    }
    html += shelf(t('featured'), GAMES.filter(function (g) { return g.featured && !g.premium; }), { ic: 'star', hue: '#ffc95c', big: true });
    var qk = np.filter(function (g) { return durMax(g) <= 3; });
    html += shelf(t('quickT'), qk.slice().sort(daySort).slice(0, 16), { ic: 'bolt', hue: '#5cb8ff', sub: t('qkSub'), href: '#/kham-pha?dur=short', total: qk.length });
    html += shelf(t('newest'), np.slice().sort(function (a, b) { return String(b.added).localeCompare(String(a.added)) || a._i - b._i; }).slice(0, 16), { ic: 'flame', hue: '#ff8a3d', sub: t('newestSub') });
    var duo = np.filter(function (g) { return (g.players || [1]).indexOf(2) >= 0; });
    html += shelf(t('duoT'), duo.slice().sort(function (a, b) { return popRank(b) - popRank(a) || a._i - b._i; }).slice(0, 14), { ic: 'users', hue: '#a98bff', sub: t('duoSub'), href: '#/kham-pha?ply=2', total: duo.length });
    html += shelf(t('favorites'), fv, { ic: 'heart', hue: '#ff6b81', empty: r.length ? t('favEmpty') : '' });
    html += catExplorer();
    html += allSection() + '</div>';
    html += resumePill(r[0]);
    main.innerHTML = html;
    bindList();
    bindHome();
    startHero();
  }
  // lời chào lần đầu: nằm ngay trong trang (không chặn thao tác), chọn thể loại thích để có hàng "Dành cho bạn"
  function onbHtml() {
    return '<section class="onb" id="onb" aria-labelledby="onbH"><div><span class="eyebrow">' + ic('star') + 'GameGame</span><h2 id="onbH">' + t('onbT') + '</h2><p>' + t('onbS') + '</p><ul class="onb-f">' +
      ['onbF1', 'onbF2', 'onbF3'].map(function (k, i) { return '<li>' + ic(['bolt', 'wifi', 'lock'][i]) + t(k) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="onb-q"><b>' + t('onbQ') + '</b><div class="onb-c" role="group" aria-label="' + t('byCat') + '">' + Object.keys(I.CATS).map(function (c) {
        return '<button class="chip" data-like="' + c + '" aria-pressed="false" style="--hue:' + catHue(c) + '">' + ic(catIc(c)) + esc(catName(c)) + '</button>';
      }).join('') + '</div><div class="onb-a"><button class="btn primary" data-onb="1">' + ic('play') + t('onbGo') + '</button><button class="btn ghost" data-onb="0">' + t('onbSkip') + '</button></div></div></section>';
  }
  function bindOnb() {
    var o = $('#onb'); if (!o) return;
    o.onclick = function (e) {
      var b = e.target.closest('[data-like],[data-onb]'); if (!b) return;
      if (b.dataset.like) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); return; }
      var likes = b.dataset.onb === '1' ? [].map.call(o.querySelectorAll('[data-like][aria-pressed="true"]'), function (x) { return x.dataset.like; }) : [];
      Core.set('onb', 1); if (likes.length) Core.set('likes', likes);
      o.classList.add('bye');
      setTimeout(function () { if (likes.length) { var y = scrollY; renderHome(); scrollTo(0, y); } else if (o.parentNode) o.remove(); }, rm() ? 0 : 240);
    };
  }
  // [w15-home] thể loại: một kệ có thẻ chọn thể loại (thay cho 7 kệ dài + ô thể loại) – trang ngắn hơn, ít thẻ hơn
  var cxCat = '';
  function cxTop(c) { return GAMES.filter(function (g) { return inCat(g, c); }).sort(function (a, b) { return (plays(b.slug) > 0) - (plays(a.slug) > 0) || popRank(b) - popRank(a) || a._i - b._i; }); }
  function catExplorer() {
    var cs = Object.keys(I.CATS), lk = (Core.get('likes', []) || [])[0];
    if (!I.CATS[cxCat]) cxCat = I.CATS[lk] ? lk : cs[0];
    var all = cxTop(cxCat);
    return '<section class="section shelf cx" id="cx" aria-labelledby="cxh"><div class="section-head"><span class="hic" id="cxIc" style="--hue:' + catHue(cxCat) + '">' + ic(catIc(cxCat)) + '</span>' +
      '<span class="hd-t"><h2 id="cxh">' + t('browseCats') + '</h2><span class="sub">' + t('cxSub') + '</span></span><span class="grow"></span>' +
      '<a class="see" id="cxSee" href="#/kham-pha?cat=' + cxCat + '">' + t('seeAll') + ' <b>' + all.length + '</b>' + ic('right') + '</a>' +
      '<span class="arr"><button data-sc="-1" data-for="cxRow" aria-label="' + t('prev') + '" disabled>' + ic('left') + '</button><button data-sc="1" data-for="cxRow" aria-label="' + t('next') + '">' + ic('right') + '</button></span></div>' +
      '<div class="cx-tabs" role="tablist" aria-label="' + t('byCat') + '">' + cs.map(function (c) {
        var on = c === cxCat;
        return '<button class="cx-t" role="tab" id="cxt-' + c + '" aria-controls="cxRow" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-cx="' + c + '" style="--hue:' + catHue(c) + '">' + ic(catIc(c)) + '<span><b>' + esc(catName(c)) + '</b><small>' + t('gamesN', { n: GAMES.filter(function (g) { return inCat(g, c); }).length }) + '</small></span></button>';
      }).join('') + '</div><div class="row" id="cxRow" role="tabpanel" aria-labelledby="cxt-' + cxCat + '">' + all.slice(0, 14).map(card).join('') + '</div></section>';
  }
  function bindCx() {
    var sec = $('#cx'); if (!sec) return;
    var tabs = [].slice.call(sec.querySelectorAll('[data-cx]')), row = $('#cxRow');
    function pick(b, focus) {
      var c = b.dataset.cx; if (focus) b.focus();
      if (c === cxCat) return;
      cxCat = c; var all = cxTop(c);
      tabs.forEach(function (x) { var on = x === b; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; });
      b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: smooth() });
      var hi = $('#cxIc'); hi.style.setProperty('--hue', catHue(c)); hi.innerHTML = ic(catIc(c));
      var see = $('#cxSee'); see.href = '#/kham-pha?cat=' + c; see.querySelector('b').textContent = all.length;
      row.setAttribute('aria-labelledby', b.id); row.scrollLeft = 0;
      row.innerHTML = all.slice(0, 14).map(card).join('');
      row.classList.remove('cx-in'); void row.offsetWidth; row.classList.add('cx-in');
      arrows(row);
    }
    sec.querySelector('.cx-tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-cx]'); if (b) pick(b); });
    sec.querySelector('.cx-tabs').addEventListener('keydown', function (e) {
      var i = tabs.indexOf(document.activeElement), k = e.key, j = k === 'ArrowRight' ? i + 1 : k === 'ArrowLeft' ? i - 1 : k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : -2;
      if (i < 0 || j === -2) return; e.preventDefault(); pick(tabs[(j + tabs.length) % tabs.length], true);
    });
  }
  // nút "chơi tiếp" nổi: một chạm quay lại game vừa chơi (chỉ khi còn ván dở hoặc vừa chơi trong ngày)
  function resumePill(g) {
    if (!g) return '';
    var save = hasSave(g.slug), lp = lastPlayed(g.slug);
    if (!save && (!lp || Date.now() - lp > 86400000)) return '';
    try { if (sessionStorage.getItem('gg-rs') === g.slug) return ''; } catch (e) { /* */ }
    return '<div class="resume" id="resume" style="--hue:' + hueOf(g) + '"><a href="#/g/' + g.slug + '" class="rs-a"><img src="' + art(g) + '" alt="" width="64" height="48"><span><small>' + t('resumeT') + (save ? ' · ' + t('resumeSave') : lp ? ' · ' + ago(lp) : '') + '</small><b>' + esc(gName(g)) + '</b></span><span class="rs-p">' + ic('play') + '</span></a>' +
      '<button class="rs-x" data-rsx="' + g.slug + '" aria-label="' + t('dismiss') + '">' + ic('x') + '</button></div>';
  }
  // ---- cài ứng dụng (PWA): thẻ mời cài thay vì nút lẻ; iPhone/iPad hướng dẫn bằng nút Chia sẻ ----
  var installEvt = null;
  function standalone() { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone; } catch (e) { return false; } }
  function isIos() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function instBanner() {
    if (standalone() || Date.now() < (Core.get('instNo', 0) || 0)) return '';
    var ios = !installEvt && isIos() && (Core.get('visits', 0) || 0) >= 2;
    if (!installEvt && !ios) return '';
    return '<div class="inst' + (ios ? ' ios' : '') + '" role="region" aria-label="' + t('instT') + '"><img src="icons/logo-96.webp" alt="" width="52" height="52"><span class="inst-t"><b>' + t('instT') + '</b><small>' +
      (ios ? t('instIos', { s: ic('ios-share') }) : t('instS')) + '</small></span><span class="inst-a">' +
      (ios ? '' : '<button class="btn primary sm" data-inst>' + ic('download') + t('instBtn') + '</button>') + '<button class="btn ghost sm" data-instno aria-label="' + t('later') + '"><span class="lt">' + t('later') + '</span>' + ic('x') + '</button></span></div>';
  }
  function bindInst() {
    var s = $('#instSlot'); if (!s) return;
    s.onclick = function (e) {
      if (e.target.closest('[data-inst]') && installEvt) {
        installEvt.prompt(); var ev = installEvt; installEvt = null;
        (ev.userChoice || Promise.resolve({})).then(function (c) { if (c.outcome !== 'accepted') Core.set('instNo', Date.now() + 14 * 864e5); });
        s.innerHTML = ''; document.body.classList.remove('inst-on');
      } else if (e.target.closest('[data-instno]')) { Core.set('instNo', Date.now() + 14 * 864e5); document.body.classList.remove('inst-on'); var b = s.firstChild; if (b) { b.classList.add('bye'); setTimeout(function () { s.innerHTML = ''; }, rm() ? 0 : 260); } }
    };
  }
  // lời mời đến sau khi trang đã vẽ: hiện dạng thẻ nổi ở đáy (không đẩy nội dung, không gây xô lệch bố cục)
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); installEvt = e;
    var s = $('#instSlot'); if (!s || s.firstChild) return;
    var h = instBanner(); if (!h) return;
    s.innerHTML = h; s.firstChild.classList.add('float'); document.body.classList.add('inst-on');
  });
  window.addEventListener('appinstalled', function () { installEvt = null; var s = $('#instSlot'); if (s) s.innerHTML = ''; toast(t('instDone')); });

  function renderExplore(qs) {
    document.body.classList.remove('in-game');
    readUrl(qs);
    if (q.value.trim() !== ui.q) q.value = ui.q;
    var go = function () {
      main.innerHTML = '<div class="wrap view"><div class="ex-head"><h1>' + t('navExplore') + '</h1><p>' + t('exploreSub') + '</p></div>' + allSection(true) + '</div>';
      bindList();
      watchMore();
    };
    go();
    // từ khóa + mô tả nằm trong search.json: nạp xong thì vẽ lại hàng từ khóa (và kết quả nếu đang lọc theo nó)
    if (!SIDX) sidx(function () { if (!onExplore()) return; var tr = $('#tagRow'); if (tr) tr.outerHTML = tagsHtml(); if (ui.q || ui.tag) refreshGrid(); });
  }
  function meHtml() { var p = playerLevel(); return ring(p.pct, '<b>' + p.lv + '</b>') + '<span class="me-t">' + p.xp + ' XP<span class="bar"><i style="width:' + p.pct + '%"></i></span></span>'; }
  function dashHtml() {
    var p = playerLevel(), st = Core.stats(), g = gameOfDay();
    var offline = ('serviceWorker' in navigator && 'caches' in window);
    return '<div class="dash">' +
      '<a class="tile lvc" href="#/thanh-tich">' + ring(p.pct, '<small>' + t('lvShort') + '</small><b>' + p.lv + '</b>') +
      '<span class="lvc-t"><span class="eyebrow">' + t('yourLevel') + '</span><h3>' + t('level') + ' ' + p.lv + ' · ' + p.xp + ' XP</h3><span class="bar"><i style="width:' + p.pct + '%"></i></span>' +
      '<span class="lvc-s"><span class="fl">' + ic('flame') + (st.currentStreak || 0) + ' ' + t('dayStreak') + '</span><span class="tr">' + ic('trophy') + p.ach + ' ' + t('achShort') + '</span><span>' + t('xpLeft', { n: p.toNext }) + '</span></span></span></a>' +
      (g ? '<a class="tile gotd" href="#/g/' + g.slug + '" style="--hue:' + hueOf(g) + '"><img src="' + art(g) + '" alt="" width="112" height="84" loading="lazy"><span><span class="eyebrow">' + ic('star') + t('gotd') + '</span><b>' + esc(gName(g)) + '</b><small>' + esc(catName(g.cat)) + ' · ' + esc(durTxt(g)) + '</small></span>' + ic('right', 'go') + '</a>' : '') +
      '<div class="tile quick"><span class="eyebrow">' + ic('dice') + t('quick') + '</span><p>' + t('quickSub') + '</p><div class="acts">' +
      '<button class="btn primary" id="randomBtn">' + ic('dice') + t('random') + '</button>' +
      (offline ? '<button class="btn" id="offlineBtn">' + ic('download') + t('offlineBtn') + (TOTAL_SIZE ? ' · ' + fmtBytes(TOTAL_SIZE) : '') + '</button>' : '') + '</div></div></div>';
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
    return '<section class="prem" id="hero" style="--pc:' + esc(list[0].accent || '#8f7dff') + '" aria-roledescription="carousel" aria-label="' + t('premium') + '"><div class="hc-track" id="hcTrack">' + list.map(premCard).join('') + '</div>' +
      '<div class="hc-thumbs" role="group" aria-label="' + t('premium') + '">' + list.map(function (g, i) {
        return '<button class="hc-th" data-hi="' + i + '" aria-current="' + (i === 0) + '" style="--pc:' + esc(g.accent || '#8f7dff') + '" aria-label="' + esc(gName(g)) + '"><img src="' + art(g) + '" alt="" width="104" height="58" loading="lazy" decoding="async"></button>';
      }).join('') + (list.length > 1 ? '<button class="hc-pp" id="hcPP" aria-pressed="false">' + ic('pause') + '</button>' : '') + '</div></section>';
  }
  function premCard(g, i) {
    return '<a class="pcard' + (i === 0 ? ' first on' : '') + (g.keyart ? '' : ' svg') + '" href="#/g/' + g.slug + '" style="--pc:' + esc(g.accent || '#8f7dff') + '" aria-roledescription="slide" aria-label="' + esc(gName(g)) + ' (' + t('slideOf', { i: i + 1, n: premList().length }) + ')">' +
      '<img src="' + art(g, true) + '"' + artSet(g) + ' sizes="(max-width: 1000px) 100vw, 75vw" alt="" width="1280" height="720"' + (i === 0 ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async">' +
      '<span class="pc-body"><span class="pc-tag">' + ic('gem') + t('premTag') + '</span><b class="pc-name">' + esc(gName(g)) + '</b><span class="pc-line">' + esc(I.pick(g, 'tagline') || '') + '</span>' +
      '<span class="pc-meta">' + premMeta(g) + '</span>' +
      '<span class="pc-cta"><span class="btn light lg pc-play">' + ic('play') + (hasSave(g.slug) ? t('playing') : t('playNow')) + '</span></span></span></a>';
  }
  // băng rôn tự chuyển sau 7 giây; dừng khi rê chuột/đang chọn bằng bàn phím/tab bị ẩn/giảm chuyển động; vuốt được trên điện thoại
  // [w15-home] nhịp chuyển do chính vạch tiến độ quyết định (animationend) nên vạch và slide luôn khớp nhau; có nút tạm dừng
  function startHero() {
    var hero = $('#hero'), tr = $('#hcTrack'); if (!hero || !tr) return;
    var slides = tr.children, n = slides.length, cur = 0, hold = 0, stop = n < 2 || rm(), pp = $('#hcPP');
    function mark(i) {
      cur = i;
      for (var k = 0; k < n; k++) slides[k].classList.toggle('on', k === i);
      hero.style.setProperty('--pc', slides[i].style.getPropertyValue('--pc'));
      restart();
    }
    function go(i) {
      i = (i + n) % n;
      tr.scrollTo({ left: slides[i].offsetLeft - slides[0].offsetLeft, behavior: smooth() });
      mark(i);
    }
    function restart() {
      hero.querySelectorAll('.hc-th').forEach(function (b, k) { b.setAttribute('aria-current', 'false'); if (k === cur) { void b.offsetWidth; b.setAttribute('aria-current', 'true'); } });
    }
    function sync() { hero.classList.toggle('paused', !!(hold || stop)); if (pp) { pp.innerHTML = ic(stop ? 'play' : 'pause'); pp.setAttribute('aria-label', t(stop ? 'resume' : 'pause')); pp.setAttribute('aria-pressed', stop); } }
    var st = 0;
    tr.addEventListener('scroll', function () { clearTimeout(st); st = setTimeout(function () { var i = Math.min(n - 1, Math.round(tr.scrollLeft / Math.max(1, n > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : tr.clientWidth))); if (i !== cur) mark(i); }, 90); }, { passive: true });
    hero.addEventListener('animationend', function (e) {
      if (!e.target.matches('.hc-th[aria-current="true"]') || !/^hc/.test(e.animationName)) return;
      if (document.hidden) restart(); else if (!hold && !stop && !rm()) go(cur + 1);
    });
    hero.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hi],#hcPP'); if (!b) return;
      if (b === pp) { stop = !stop || rm(); sync(); restart(); } else go(+b.dataset.hi);
    });
    hero.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (e.target.closest('.hc-track, .hc-thumbs')) { e.preventDefault(); go(cur + (e.key === 'ArrowRight' ? 1 : -1)); var s = slides[cur]; if (e.target.closest('.hc-track') && s) s.focus({ preventScroll: true }); } } });
    function pause(on) { return function () { hold = on; sync(); }; }
    hero.addEventListener('mouseenter', pause(1)); hero.addEventListener('mouseleave', pause(0));
    hero.addEventListener('focusin', pause(1)); hero.addEventListener('focusout', pause(0));
    sync();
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
  // các hàng ngang: mũi tên trái/phải tự mờ khi đã cuộn tới đầu/cuối
  function arrows(r) {
    var sec = r.closest('.section'); if (!sec) return;
    var b = sec.querySelectorAll('[data-sc]'); if (b.length < 2) return;
    var mx = r.scrollWidth - r.clientWidth - 4;
    b[0].disabled = r.scrollLeft <= 4; b[1].disabled = r.scrollLeft >= mx;
    sec.classList.toggle('fade-l', r.scrollLeft > 4); sec.classList.toggle('fade-r', r.scrollLeft < mx);
  }
  function bindList() {
    main.onchange = function (e) { var s = e.target.closest('[data-f]'); if (s) { ui[s.dataset.f] = s.value; ui.limit = PAGE; refreshGrid(); } };
    main.onclick = function (e) {
      var m = e.target.closest('[data-cat],[data-tag],[data-more],[data-sc],[data-clear],[data-clearall],[data-rsx]'); if (!m) return;
      if (m.dataset.cat) { ui.cat = m.dataset.cat; ui.limit = PAGE; refreshGrid(); }
      else if (m.dataset.tag) { ui.tag = ui.tag === m.dataset.tag ? '' : m.dataset.tag; ui.limit = PAGE; refreshGrid(); }
      else if (m.hasAttribute('data-more')) { ui.limit = (ui.limit || PAGE) + PAGE * 2; var y = scrollY; refreshGrid(); scrollTo(0, y); }
      else if (m.hasAttribute('data-clear')) { q.value = ''; ui.q = ''; refreshGrid(); q.focus(); }
      else if (m.hasAttribute('data-clearall')) { var keep = ui.sort; assign(ui, DEF_UI); ui.sort = keep; ui.limit = PAGE; q.value = ''; main.querySelectorAll('[data-f]').forEach(function (s) { s.value = ui[s.dataset.f]; }); refreshGrid(); }
      else if (m.dataset.rsx) { try { sessionStorage.setItem('gg-rs', m.dataset.rsx); } catch (er) { /* */ } var p = $('#resume'); if (p) { p.classList.add('bye'); setTimeout(function () { p.remove(); }, rm() ? 0 : 260); } }
      else if (m.dataset.sc) { var r = document.getElementById(m.dataset.for); if (r) r.scrollBy({ left: (+m.dataset.sc) * r.clientWidth * 0.85, behavior: smooth() }); }
    };
    main.querySelectorAll('.row').forEach(function (r) { arrows(r); r.addEventListener('scroll', function () { arrows(r); }, { passive: true }); });
  }
  function bindHome() {
    var rb = $('#randomBtn');
    if (rb) rb.onclick = function () {
      // xáo vài game trên nút rồi mới vào (vui hơn bấm là nhảy luôn)
      var pool = GAMES.filter(function (g) { return !g.premium; }), g = pool[Math.floor(Math.random() * pool.length)];
      if (!g) return;
      if (rm()) { location.hash = '#/g/' + g.slug; return; }
      rb.disabled = true; var k = 0, lbl = rb.innerHTML;
      var iv = setInterval(function () {
        var x = k < 7 ? pool[Math.floor(Math.random() * pool.length)] : g;
        rb.innerHTML = ic('dice') + '<span class="rolling">' + esc(gName(x)) + '</span>';
        if (++k > 7) { clearInterval(iv); setTimeout(function () { rb.disabled = false; rb.innerHTML = lbl; location.hash = '#/g/' + g.slug; }, 260); }
      }, 70);
    };
    var ob = $('#offlineBtn');
    if (ob) ob.onclick = function () { need(function () { GG.pages.downloadAll(ob); }); };
    bindInst(); bindOnb(); bindCx();
    // nút "chơi tiếp" chỉ hiện khi đã cuộn qua hàng "Chơi tiếp" (không trùng lặp ngay đầu trang)
    var rp = $('#resume'), ws = main.querySelector('.shelf.wide');
    if (rp && ws && 'IntersectionObserver' in window) {
      rsObs = new IntersectionObserver(function (es) { var e = es[0]; rp.classList.toggle('in', !e.isIntersecting && e.boundingClientRect.top < 0); });
      rsObs.observe(ws);
    }
  }

  // ---------- trang game ----------
  function barBtns(muted, withPause) {
    return (withPause ? '<button class="cbtn" data-c="pause" aria-label="' + t('pause') + '" title="' + t('pause') + '"><span data-pi>' + ic('pause') + '</span></button>' +
      '<button class="cbtn" data-c="restart" aria-label="' + t('restart') + '" title="' + t('restart') + '">' + ic('restart') + '</button>' : '') +
      '<button class="cbtn" data-c="mute" aria-pressed="' + muted + '" aria-label="' + t('sound') + '" title="' + t('sound') + '"><span data-mi>' + ic(muted ? 'mute' : 'vol') + '</span></button>' +
      '<button class="cbtn" data-c="help" aria-label="' + t('help') + '" title="' + t('help') + '">' + ic('help') + '</button>' +
      '<button class="cbtn" data-c="fs" aria-label="' + t('fullscreen') + '" title="' + t('fullscreen') + '"><span data-fi>' + ic('expand') + '</span></button>';
  }
  // thanh thu gọn ở mép trái (điện thoại xoay ngang, Siêu phẩm): khung game được trọn chiều cao màn hình
  function miniBar(g, muted, cls, withPause) {
    return '<div class="prem-bar ' + cls + '" role="toolbar" aria-label="' + esc(gName(g)) + '"><button class="cbtn pb-t" data-c="menu" aria-label="' + t('menu') + '" aria-expanded="false">' + ic('dots') + '</button>' +
      '<a class="cbtn pb-x" href="#/" aria-label="' + t('exit') + '" title="' + t('exit') + '">' + ic('x') + '</a>' + barBtns(muted, withPause) + '</div>';
  }
  function bindBar(bar, slug, stage) {
    var barT = 0;
    function close() { if (!bar.classList.contains('prem-bar')) return; bar.classList.remove('open'); var t0 = bar.querySelector('.pb-t'); if (t0) t0.setAttribute('aria-expanded', 'false'); }
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-c]'); if (!b) return;
      var c = b.dataset.c;
      clearTimeout(barT);
      if (c === 'menu') { var o = !bar.classList.contains('open'); bar.classList.toggle('open', o); b.setAttribute('aria-expanded', o); if (o) barT = setTimeout(close, 5000); return; }
      if (c === 'more') { popOpen(bar, b.getAttribute('aria-expanded') !== 'true'); return; }
      popOpen(bar, false);
      if (c === 'info') { var inf = $('#info'); pinT = 0; if (inf) inf.scrollIntoView({ behavior: smooth(), block: 'start' }); return; }
      if (c === 'pause') send('toggle-pause');
      else if (c === 'restart') send('restart');
      else if (c === 'help') send('help');
      else if (c === 'mute') toggleMute(slug);
      else if (c === 'fs') toggleFs(stage);
      else if (c === 'fav') { var on = toggleFav(slug); syncFav(on); toast(t(on ? 'favAdded' : 'favRemoved')); }
      close();
      if (c !== 'info' && c !== 'more') focusFrame();
    });
  }
  // menu "⋯" của thanh điều khiển trên điện thoại (chơi lại, hướng dẫn, yêu thích, chi tiết)
  function popOpen(bar, o) { var p = bar.querySelector('.cb-pop'), b = bar.querySelector('[data-c="more"]'); if (!p) return; p.hidden = !o; b.setAttribute('aria-expanded', o); }
  document.addEventListener('click', function (e) { var p = $('.cb-pop:not([hidden])'); if (p && !e.target.closest('.cb-more')) popOpen(p.closest('.ctrlbar'), false); });
  function syncFav(on) { document.querySelectorAll('[data-c="fav"]').forEach(function (b) { b.setAttribute('aria-pressed', on); }); }
  function loader(g) {
    return '<div class="loading" id="ld"><span class="ld-art"><img src="' + art(g) + '" alt="" width="320" height="240" style="view-transition-name:gart"></span><b>' + esc(gName(g)) + '</b><span class="ld-bar"><i></i></span><small>' + t('gameLoading') + '</small></div>';
  }
  function renderGame(slug) {
    var g = BY[slug];
    if (!g) return renderNotFound();
    if (g.premium) return renderPremium(g);
    document.body.classList.add('in-game');
    currentSlug = slug;
    pushRecent(slug);
    var muted = !!Core.settings().muted[slug], fav = isFav(slug);
    main.innerHTML =
      '<div class="game-page" style="--hue:' + hueOf(g) + '"><div class="ctrlbar" role="toolbar" aria-label="' + esc(gName(g)) + '">' +
      '<a class="cbtn back" href="#/" aria-label="' + t('exit') + '">' + ic('left') + '<span class="lbl">' + t('exit') + '</span></a>' +
      '<div class="cb-id"><img src="' + art(g) + '" alt="" width="36" height="27"><span><h1>' + esc(gName(g)) + '</h1><small>' + esc(catName(g.cat)) + ' · ' + esc(durTxt(g)) + '</small></span></div>' +
      '<button class="cbtn" data-c="pause" aria-label="' + t('pause') + '" title="' + t('pause') + '"><span data-pi>' + ic('pause') + '</span><span class="lbl" data-pl>' + t('pause') + '</span></button>' +
      '<button class="cbtn" data-c="restart" aria-label="' + t('restart') + '" title="' + t('restart') + '">' + ic('restart') + '<span class="lbl">' + t('restart') + '</span></button>' +
      '<button class="cbtn" data-c="mute" aria-pressed="' + muted + '" aria-label="' + t('sound') + '" title="' + t('sound') + '"><span data-mi>' + ic(muted ? 'mute' : 'vol') + '</span><span class="lbl">' + t('sound') + '</span></button>' +
      '<button class="cbtn" data-c="help" aria-label="' + t('help') + '" title="' + t('help') + '">' + ic('help') + '<span class="lbl">' + t('help') + '</span></button>' +
      '<button class="cbtn fav" data-c="fav" aria-pressed="' + fav + '" aria-label="' + t('fav') + '" title="' + t('fav') + '">' + ic('heart') + '</button>' +
      '<span class="cb-more"><button class="cbtn" data-c="more" aria-haspopup="true" aria-expanded="false" aria-label="' + t('more') + '">' + ic('dots') + '</button><span class="cb-pop" hidden>' +
      '<button class="cbtn" data-c="restart">' + ic('restart') + t('restart') + '</button><button class="cbtn" data-c="help">' + ic('help') + t('help') + '</button>' +
      '<button class="cbtn fav" data-c="fav" aria-pressed="' + fav + '">' + ic('heart') + t('fav') + '</button><button class="cbtn" data-c="info">' + ic('info') + t('details') + '</button></span></span>' +
      '<span class="cb-sep"></span>' +
      '<button class="cbtn" data-c="fs" aria-label="' + t('fullscreen') + '" title="' + t('fullscreen') + '"><span data-fi>' + ic('expand') + '</span><span class="lbl">' + t('fullscreen') + '</span></button>' +
      '</div>' +
      '<div class="stage' + (g.orientation === 'landscape' ? ' landscape' : '') + '" id="stage">' + loader(g) + miniBar(g, muted, 'mini', true) + '</div>' +
      '<div class="wrap"><div class="game-info" id="info"><div class="gi-sk"><i></i><i></i><i></i></div></div></div></div>';
    var stage = $('#stage');
    frameEl = document.createElement('iframe');
    frameEl.title = gName(g);
    frameEl.setAttribute('allow', 'fullscreen; gamepad; autoplay');
    frameEl.src = 'games/' + slug + '/index.html';
    var loadTimer = setTimeout(function () {
      var l = $('#ld');
      if (!navigator.onLine && l) l.innerHTML = ic('wifi') + '<div style="text-align:center">' + t('loadErr') + '<br><br><button class="btn" id="retry">' + ic('restart') + t('tryAgain') + '</button></div>';
      var rr = $('#retry'); if (rr) rr.onclick = function () { renderGame(slug); };
    }, 8000);
    frameEl.onload = function () { pushGuard(); clearTimeout(loadTimer); hideLoader(); pinTop(1500); focusFrame(); safeArea(); };
    stage.insertBefore(frameEl, stage.firstChild);
    bindBar(main.querySelector('.ctrlbar'), slug, stage);
    bindBar(stage.querySelector('.prem-bar'), slug, stage);
    need(function () { if (currentSlug === slug) GG.pages.info(g); });
    pinTop();
  }
  function hideLoader() { var l = $('#ld'); if (!l || l.classList.contains('out')) return; l.classList.add('out'); setTimeout(function () { if (l.parentNode) l.remove(); }, rm() ? 0 : 320); }
  function toggleMute(slug) {
    var m = Core.settings().muted; m[slug] = !m[slug]; Core.setSettings({ muted: m });
    document.querySelectorAll('[data-c="mute"]').forEach(function (b) { b.setAttribute('aria-pressed', !!m[slug]); b.querySelector('[data-mi]').innerHTML = ic(m[slug] ? 'mute' : 'vol'); });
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
    // iPhone không có Fullscreen API: trang Siêu phẩm vốn đã phủ trọn màn hình nên chỉ cần một nút "Chơi ngay"
    var canFs = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    main.innerHTML = '<div class="prem-page' + (g.orientation === 'landscape' ? ' landscape' : '') + '" id="stage" style="--pc:' + esc(g.accent || '#8f7dff') + '">' +
      '<div class="ps' + (g.keyart ? '' : ' svg') + '" id="ps"><img class="ps-bg" src="' + art(g, true) + '"' + artSet(g) + ' sizes="100vw" alt="" width="1280" height="720" fetchpriority="high" style="view-transition-name:gart">' +
      '<div class="ps-top"><a class="ps-back" href="#/">' + ic('left') + t('backHome') + '</a><span class="logo"><img src="icons/logo-96.webp" alt="" width="30" height="30"><span>Game<b>Game</b></span></span></div>' +
      '<div class="ps-box"><img class="ps-cover" src="' + cover(g) + '" alt="" width="320" height="240">' +
      '<div class="ps-text"><span class="pc-tag">' + ic('gem') + t('premTag') + '</span><h1>' + esc(gName(g)) + '</h1><p>' + esc(I.pick(g, 'tagline') || '') + '</p>' +
      '<div class="ps-meta">' + premMeta(g) + (g.achN ? '<span>' + ic('trophy') + achGot(slug) + '/' + g.achN + ' ' + t('ofAch') + '</span>' : '') + (best != null ? '<span>' + ic('star') + t('best') + ': ' + esc(fmtScore(g, best, g.cardMode)) + '</span>' : '') + '</div>' +
      '<div class="ps-actions"><button class="btn light ps-go" id="psFs">' + ic(save || !canFs ? 'play' : 'expand') + (save ? t('playing') : canFs ? t('playFs') : t('playHere')) + '</button>' + (canFs ? '<button class="btn glass" id="psWin">' + ic('play') + t('playWin') + '</button>' : '') +
      '<button class="btn glass" id="psInfo">' + ic('info') + t('details') + '</button></div>' +
      '<span class="ps-hint">' + t('fsHint') + '</span></div></div></div>' + miniBar(g, muted, '', false).replace('class="prem-bar ', 'hidden class="prem-bar ') + '</div>';
    var stage = $('#stage'), bar = stage.querySelector('.prem-bar');
    function start(fs) {
      if (fs) toggleFs(stage);
      var ps = $('#ps'); if (ps) ps.remove();
      var sh = $('#sheet'); if (sh) sh.remove();
      bar.hidden = false;
      frameEl = document.createElement('iframe');
      frameEl.title = gName(g);
      frameEl.setAttribute('allow', 'fullscreen; gamepad; autoplay');
      frameEl.src = 'games/' + slug + '/index.html';
      frameEl.onload = function () { pushGuard(); focusFrame(); safeArea(); };
      stage.insertBefore(frameEl, bar);
    }
    $('#psFs').onclick = function () { start(true); };
    if (canFs) $('#psWin').onclick = function () { start(false); };
    $('#psInfo').onclick = function () { openSheet(g, stage, start); };
    bindBar(bar, slug, stage);
    pinTop();
  }
  // bảng chi tiết (giới thiệu, điều khiển, thành tích, kỷ lục) trượt lên trên màn chờ Siêu phẩm
  function openSheet(g, stage, start) {
    need(function () {
      if (currentSlug !== g.slug || $('#sheet')) return;
      var prev = document.activeElement;
      var sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'sheet';
      sh.innerHTML = '<div class="sh-in" role="dialog" aria-modal="true" aria-label="' + esc(gName(g)) + '" tabindex="-1"><div class="sh-top"><b>' + esc(gName(g)) + '</b><button class="btn light sm" data-shplay>' + ic('play') + t('playHere') + '</button><button class="cbtn sh-x" data-shx aria-label="' + t('close') + '">' + ic('x') + '</button></div><div class="game-info in-sheet" id="info"><div class="gi-sk"><i></i><i></i><i></i></div></div></div>';
      stage.appendChild(sh);
      var box = sh.firstChild;
      function close() { sh.classList.remove('on'); document.removeEventListener('keydown', key); setTimeout(function () { sh.remove(); }, rm() ? 0 : 300); if (prev && prev.focus) prev.focus(); }
      function key(e) { if (e.key === 'Escape') close(); }
      document.addEventListener('keydown', key);
      sh.addEventListener('click', function (e) { if (e.target === sh || e.target.closest('[data-shx]')) close(); else if (e.target.closest('[data-shplay]')) { document.removeEventListener('keydown', key); start(false); } });
      GG.pages.info(g);
      requestAnimationFrame(function () { sh.classList.add('on'); box.focus({ preventScroll: true }); });
    });
  }
  function fsIcons(on) { document.querySelectorAll('[data-fi]').forEach(function (fi) { fi.innerHTML = ic(on ? 'shrink' : 'expand'); }); }
  document.addEventListener('fullscreenchange', function () {
    var on = !!document.fullscreenElement; fsIcons(on);
    if (!on) try { screen.orientation.unlock(); } catch (e) { /* */ }
  });
  function send(cmd) { if (frameEl && frameEl.contentWindow) frameEl.contentWindow.postMessage({ hub: 1, cmd: cmd }, location.origin); }
  // toàn màn hình thật (máy tính, Android); iPhone không có Fullscreen API cho trang web → lớp phủ cố định trọn màn hình
  function toggleFs(stage) {
    var d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    if (stage.classList.contains('fs')) return fakeFs(stage);
    var req = stage.requestFullscreen || stage.webkitRequestFullscreen;
    if (req) {
      try { var p = req.call(stage, { navigationUI: 'hide' }); if (p && p.then) p.then(lockOri, function () { fakeFs(stage); }); else lockOri(); return; } catch (e) { /* */ }
    }
    fakeFs(stage);
  }
  // game khai báo "orientation": "landscape" trong game.json: khóa ngang khi đã toàn màn hình (Android); iOS không hỗ trợ – game tự xoay
  function lockOri() { var g = BY[currentSlug]; try { if (g && g.orientation === 'landscape' && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () { /* */ }); } catch (e) { /* */ } }
  function fakeFs(stage) {
    if (stage.classList.contains('prem-page')) return;
    var on = !stage.classList.contains('fs');
    stage.classList.toggle('fs', on); fsIcons(on);
    if (on) scrollTo(0, 0);
    setTimeout(safeArea, 60);
  }
  // vùng tai thỏ / thanh home: gửi cho game chạy tràn viền (Siêu phẩm) để game tự chừa chỗ cho nút bấm (Hub.safe, biến CSS --hub-sa-*)
  var saProbe = null, saT = 0;
  function safeArea() {
    if (!frameEl || !frameEl.contentWindow) return;
    if (!saProbe) { saProbe = document.createElement('i'); saProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(saProbe); }
    var cs = getComputedStyle(saProbe), full = document.body.classList.contains('in-prem');
    var v = function (k) { return full ? Math.round(parseFloat(cs['padding' + k]) || 0) : 0; };
    try { frameEl.contentWindow.postMessage({ hub: 1, cmd: 'safe', data: { t: v('Top'), r: v('Right'), b: v('Bottom'), l: v('Left') } }, location.origin); } catch (e) { /* */ }
  }
  window.addEventListener('resize', function () { clearTimeout(saT); saT = setTimeout(safeArea, 200); });

  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.hub !== 1) return;
    var d = e.data;
    if (d.type === 'fs' && currentSlug && $('#stage')) { toggleFs($('#stage')); return; }
    if (!currentSlug || d.slug !== currentSlug) return;
    if (d.type === 'ready') hideLoader();
    else if (d.type === 'pausestate') {
      document.querySelectorAll('[data-pi]').forEach(function (pi) { pi.innerHTML = ic(d.data ? 'play' : 'pause'); });
      var pl = $('[data-pl]'); if (pl) pl.textContent = d.data ? t('resume') : t('pause');
    } else if (d.type === 'backres') { if (backCb) backCb(!!d.data); }
    else if (d.type === 'other') { goHome(); }
    else if (d.type === 'gameover' || d.type === 'unlock' || d.type === 'score') { var g = BY[currentSlug]; if (g && GG.pages && $('#info')) GG.pages.info(g); }
  });

  // ---------- nạp trễ trang phụ (pages.js + pages.css) ----------
  var moreState = 0, moreCbs = [];
  function need(cb) {
    if (GG.pages) return cb();
    moreCbs.push(cb);
    if (moreState) return; moreState = 1;
    var n = 2, failed = false;
    function done() { if (--n) return; moreState = 0; var w = moreCbs; moreCbs = []; if (GG.pages) w.forEach(function (f) { f(); }); else if (failed) toast(t('loadErr')); }
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/pages.css'; l.onload = l.onerror = done;
    var s = document.createElement('script'); s.src = 'js/pages.js'; s.onload = done; s.onerror = function () { failed = true; done(); };
    document.head.appendChild(l); document.head.appendChild(s);
  }
  function pageHead(title, icon, hue) {
    return '<a class="back" href="#/">' + ic('left') + t('back') + '</a><div class="pg-h"><h1>' + (icon ? '<span class="hic" style="--hue:' + (hue || 'var(--primary)') + '">' + ic(icon) + '</span>' : '') + esc(title) + '</h1></div>';
  }
  function renderNotFound() {
    document.body.classList.remove('in-game');
    main.innerHTML = '<div class="nf view"><img src="icons/logo-240.webp" alt="" width="120" height="120"><span class="big" aria-hidden="true">404</span><h1>' + t('notFoundTitle') + '</h1><p>' + t('notFoundSub') + '</p>' +
      '<div class="acts"><a class="btn primary lg" href="#/">' + ic('home') + t('backHome') + '</a><a class="btn lg" href="404.html">' + ic('target') + t('playMini') + '</a></div></div>';
  }
  function subPage(key) {
    if (GG.pages) return GG.pages[PAGES[key]]();
    main.innerHTML = '<div class="page view"><div class="pg-sk"><i></i><i></i><i></i></div></div>';
    need(function () { var h = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]; if (h === key) GG.pages[PAGES[key]](); });
  }

  // ---------- điều hướng ----------
  // [w15-design] khung trang: mục đang chọn (vệt trượt ở menu trên & thanh dưới), chip cấp, nút ngôn ngữ, công tắc ở chân trang & menu
  function curName() { return (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) || 'home'; }
  function syncChrome(name) {
    if (name == null) name = curName();
    document.querySelectorAll('[data-nav]').forEach(function (a) { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    var tbar = $('#tabbar'), ti = -1;
    if (tbar) { [].forEach.call(tbar.querySelectorAll('a'), function (a, i) { if (a.dataset.nav === name) ti = i; }); tbar.style.setProperty('--ti', Math.max(0, ti)); tbar.setAttribute('data-ti', ti); }
    navInd(true);
    var me = $('#meBtn');
    if (me && GAMES.length) {
      var p = playerLevel(); me.innerHTML = meHtml(); me.setAttribute('aria-label', t('level') + ' ' + p.lv + ' · ' + p.xp + ' XP');
      $('#mbLv').textContent = p.lv;
    }
    var lb = $('#langBtn'), to = en() ? 'vi' : 'en';
    lb.setAttribute('aria-label', to === 'en' ? 'English' : 'Tiếng Việt'); lb.setAttribute('lang', to); $('#langT').textContent = to.toUpperCase();
    syncSw();
  }
  function navInd(anim) {
    var n = $('#topnav'); if (!n || !n.offsetWidth) return;
    var a = n.querySelector('a[aria-current="page"]');
    if (!a) { n.classList.remove('ind'); return; }
    if (!anim || !n.classList.contains('ind')) n.classList.add('noanim');
    n.style.setProperty('--nx', a.offsetLeft + 'px'); n.style.setProperty('--nw', a.offsetWidth + 'px');
    n.classList.add('ind');
    if (n.classList.contains('noanim')) { void n.offsetWidth; n.classList.remove('noanim'); }
  }
  var niT = 0;
  window.addEventListener('resize', function () { clearTimeout(niT); niT = setTimeout(function () { navInd(false); }, 120); });
  try { document.fonts.ready.then(function () { navInd(false); }); } catch (e) { /* */ }
  function segTheme() {
    var d = document.documentElement.getAttribute('data-theme') === 'dark';
    return '<div class="seg2" role="group" aria-label="' + t('mnTheme') + '"><button type="button" data-th="dark" aria-pressed="' + d + '">' + ic('moon') + t('mnDark') + '</button><button type="button" data-th="light" aria-pressed="' + !d + '">' + ic('sun') + t('mnLight') + '</button></div>';
  }
  function segLang() {
    var e = en();
    return '<div class="seg2" role="group" aria-label="' + t('mnLang') + '"><button type="button" data-lg="vi" lang="vi" aria-pressed="' + !e + '">Tiếng Việt</button><button type="button" data-lg="en" lang="en" aria-pressed="' + e + '">English</button></div>';
  }
  function syncSw() {
    var fs = $('#footSw'); if (fs) fs.innerHTML = segTheme() + segLang();
    var d = document.documentElement.getAttribute('data-theme');
    document.querySelectorAll('[data-th]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.th === d); });
  }
  // đổi sáng/tối: lan tròn từ nút bấm (View Transitions), đổi ngay khi giảm chuyển động
  function setTheme(next, from) {
    if (document.documentElement.getAttribute('data-theme') === next) return;
    function apply() { Core.setSettings({ theme: next }); Core.applyTheme(document); if (frameEl) send('settings'); syncSw(); }
    if (!document.startViewTransition || rm() || !from) return apply();
    var r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    var de = document.documentElement; de.classList.add('vt-theme');
    var tr = document.startViewTransition(apply);
    tr.ready.then(function () { de.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + R + 'px at ' + x + 'px ' + y + 'px)'] }, { duration: 520, easing: 'cubic-bezier(.2,.7,.2,1)', pseudoElement: '::view-transition-new(root)' }); }).catch(function () { /* */ });
    tr.finished.then(function () { de.classList.remove('vt-theme'); }, function () { de.classList.remove('vt-theme'); });
  }
  function setLang(l) {
    if (I.lang() === l) return;
    Core.setSettings({ lang: l }); Core.applyTheme(document); I.apply();
    var y = scrollY, ae = document.activeElement, go = function () {
      if (currentSlug) { syncChrome(); if (frameEl) send('settings'); if (GG.pages && $('#info')) GG.pages.info(BY[currentSlug]); }
      else { route(); scrollTo(0, y); if (ae && ae !== document.body && document.contains(ae) && !mnDlg.contains(ae)) ae.focus({ preventScroll: true }); }
      if (mnDlg.classList.contains('on')) { mnDlg.innerHTML = menuHtml(); var b = mnDlg.querySelector('[data-lg="' + l + '"]'); if (b) b.focus({ preventScroll: true }); }
    };
    if (l === 'en') loadEn(go); else go();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-th], [data-lg]'); if (!b || b.closest('#main')) return;
    if (b.dataset.th) setTheme(b.dataset.th, b); else setLang(b.dataset.lg);
  });
  // menu (bảng trượt dưới trên điện thoại, bảng nổi góc phải trên máy tính)
  var mnDlg = $('#menuDlg'), mnBtn = $('#menuBtn'), mnPrev = null;
  var MN = [['home', 'home', 'navHome', '#8f7dff'], ['kham-pha', 'compass', 'navExplore', '#5cb8ff'], ['thanh-tich', 'trophy', 'achievements', '#ffc95c'], ['thong-ke', 'chart', 'stats', '#45d6a4'],
    ['cai-dat', 'sliders', 'settings', '#a98bff'], ['gioi-thieu', 'info', 'about', '#ff7fbf'], ['giay-phep', 'book', 'licenses', '#8fd65c'], ['rieng-tu', 'shield', 'privacy', '#ff8a3d']];
  function menuHtml() {
    var p = playerLevel(), cur = curName();
    return '<div class="dlg-p" tabindex="-1"><div class="dlg-h"><h2 id="mnT">' + t('menu') + '</h2><button class="dlg-x" type="button" data-mnx aria-label="' + t('close') + '">' + ic('x') + '</button></div>' +
      '<a class="mn-lv" href="#/thanh-tich">' + ring(p.pct, '<b>' + p.lv + '</b>') + '<span><strong class="num">' + t('level') + ' ' + p.lv + ' · ' + p.xp + ' XP</strong><span class="bar"><i style="width:' + p.pct + '%"></i></span><small class="num">' + t('mnToNext', { n: p.toNext, l: p.lv + 1 }) + '</small></span></a>' +
      '<nav class="mn-g" aria-label="' + t('menu') + '">' + MN.map(function (m) {
        return '<a href="#/' + (m[0] === 'home' ? '' : m[0]) + '"' + (m[0] === cur ? ' aria-current="page"' : '') + '><span class="hic" style="--hue:' + m[3] + '">' + ic(m[1]) + '</span>' + t(m[2]) + '</a>';
      }).join('') + '</nav>' +
      '<div class="mn-s"><div class="mn-r"><span>' + ic('moon') + t('mnTheme') + '</span>' + segTheme() + '</div><div class="mn-r"><span>' + ic('globe') + t('mnLang') + '</span>' + segLang() + '</div></div>' +
      '<p class="mn-note">' + ic('lock') + ' ' + t('mnNote') + '</p></div>';
  }
  function openMenu() {
    if (mnDlg.classList.contains('on')) return;
    mnDlg.innerHTML = menuHtml(); mnPrev = document.activeElement; spClose();
    void mnDlg.offsetWidth; mnDlg.classList.add('on'); document.body.classList.add('menu-on'); mnBtn.setAttribute('aria-expanded', 'true');
    mnDlg.firstChild.focus({ preventScroll: true });
  }
  function closeMenu(noFocus) {
    if (!mnDlg.classList.contains('on')) return;
    mnDlg.classList.remove('on'); document.body.classList.remove('menu-on'); mnBtn.setAttribute('aria-expanded', 'false');
    if (!noFocus && mnPrev && mnPrev.focus) mnPrev.focus({ preventScroll: true });
  }
  mnBtn.onclick = function () { if (mnDlg.classList.contains('on')) closeMenu(); else openMenu(); };
  mnDlg.addEventListener('click', function (e) { if (e.target === mnDlg || e.target.closest('[data-mnx]')) closeMenu(); else if (e.target.closest('a[href]')) closeMenu(true); });
  document.addEventListener('keydown', function (e) {
    if (!mnDlg.classList.contains('on')) return;
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
    if (e.key !== 'Tab') return;
    var f = mnDlg.querySelectorAll('a[href], button'), a = f[0], z = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === a || document.activeElement === mnDlg.firstChild)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
  window.addEventListener('hashchange', function () { closeMenu(true); });
  try { new MutationObserver(syncSw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) { /* */ }
  var PAGES = { 'thanh-tich': 'achievements', 'thong-ke': 'stats', 'cai-dat': 'settings', 'gioi-thieu': 'about', 'giay-phep': 'licenses', 'rieng-tu': 'privacy', 'ho-so': 'profile', 'yeu-thich': 'favorites' }; // [w15-pages] +ho-so, yeu-thich
  function route() {
    var nh = location.hash, wasHome = !prevHash || prevHash === '#/' || prevHash === '#', wasGame = /^#\/g\//.test(prevHash);
    backHome = /^#\/g\//.test(nh) && wasHome; prevHash = nh;
    if (/^#\/g\//.test(nh) && !wasGame) homeY = wasHome ? scrollY : 0;
    var h = location.hash.replace(/^#\/?/, ''), qi = h.indexOf('?'), qs = qi >= 0 ? h.slice(qi + 1) : '';
    if (qi >= 0) h = h.slice(0, qi);
    var parts = h.split('/');
    currentSlug = null; frameEl = null;
    main.onclick = main.onchange = null;
    clearInterval(heroTimer); spClose(); pvHide(true);
    if (moreObs) moreObs.disconnect();
    if (document.fullscreenElement) try { document.exitFullscreen(); } catch (e) { /* */ }
    document.body.classList.toggle('in-game', parts[0] === 'g');
    document.body.classList.remove('in-prem');
    if (parts[0] !== 'kham-pha' && q.value && document.activeElement !== q) { q.value = ''; }
    if (!h) renderHome();
    else if (parts[0] === 'g') { var sl = parts[1]; if (GG.pages) renderGame(sl); else { main.innerHTML = ''; need(function () { if (location.hash.split('?')[0] === '#/g/' + sl) renderGame(sl); }); } }
    else if (parts[0] === 'kham-pha') renderExplore(qs);
    else if (PAGES[parts[0]]) subPage(parts[0]);
    else renderNotFound();
    syncChrome(h ? parts[0] : 'home');
    // về trang chủ từ một game: trở lại đúng chỗ đang xem; trang khác: lên đầu trang
    if (parts[0] !== 'g') { pinT = 0; window.scrollTo(0, !h && wasGame ? homeY : 0); if (booted && document.activeElement !== q) main.focus({ preventScroll: true }); }
    else { if (document.activeElement === q) q.blur(); pinTop(); }
    booted = true;
  }
  // chuyển trang mượt bằng View Transitions (trình duyệt hỗ trợ), mờ dần khi không hỗ trợ; tắt khi giảm chuyển động
  function nav() {
    var named = morphEl; morphEl = null;
    if (!document.startViewTransition || rm() || document.hidden || currentSlug) { /* rời trang chơi: đổi ngay, không chụp khung game */ if (named) named.style.viewTransitionName = ''; route(); return; }
    try {
      var tr = document.startViewTransition(route);
      tr.ready.catch(function () { /* bị hủy khi đổi cỡ màn hình (thanh địa chỉ điện thoại) – nội dung vẫn đổi */ });
      tr.finished.then(clean, clean);
    } catch (e) { route(); }
    function clean() { if (named) named.style.viewTransitionName = ''; document.querySelectorAll('[style*="view-transition-name"]').forEach(function (x) { x.style.viewTransitionName = ''; }); }
  }
  window.addEventListener('hashchange', nav);
  // nút ✕ / "về trang chủ" trong trang game
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href="#/"]'); if (a && currentSlug) { e.preventDefault(); goHome(); } });
  // thanh trên đổ bóng khi cuộn
  var tb = $('#topbar'), tbOn = false;
  window.addEventListener('scroll', function () { var on = scrollY > 6; if (on !== tbOn) { tbOn = on; tb.classList.toggle('scrolled', on); } }, { passive: true });

  $('#themeBtn').onclick = function () { setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', this); };
  $('#langBtn').onclick = function () { setLang(en() ? 'vi' : 'en'); };
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { Core.applyTheme(document); }); } catch (e) { /* */ }
  window.addEventListener('storage', function (e) { if (e.key === 'cl:settings') Core.applyTheme(document); });

  // ---------- PWA: service worker ----------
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
      // nạp sẵn trang phụ khi rảnh để mở Thành tích/Cài đặt/trang game tức thì
      var idle = window.requestIdleCallback || function (f) { setTimeout(f, 1500); };
      setTimeout(function () { idle(function () { need(function () { /* */ }); }); }, 3500);
    });
  }

  // Mô tả tiếng Anh nằm ở games.en.json (chỉ tải khi cần) để trang chủ tiếng Việt nhẹ hơn
  var enLoaded = false;
  function loadEn(cb) {
    if (enLoaded) return cb && cb();
    fetch('games.en.json').then(function (r) { return r.json(); }).then(function (m) { enLoaded = true; Object.keys(m).forEach(function (k) { if (BY[k]) BY[k].desc_en = m[k]; }); }).catch(function () {}).then(function () { if (cb) cb(); });
  }

  // dùng chung cho pages.js
  var GG = window.GG = {
    Core: Core, I: I, t: t, $: $, esc: esc, ic: ic, en: en, art: art, cover: cover, card: card, catName: catName, catHue: catHue, catIc: catIc, catShort: catShort,
    gName: gName, hueOf: hueOf, fmtScore: fmtScore, fmtDate: fmtDate, fmtDur: fmtDur, fmtBytes: fmtBytes, ago: ago, plays: plays, lastPlayed: lastPlayed, gStat: gStat,
    toast: toast, playerLevel: playerLevel, ring: ring, isFav: isFav, toggleFav: toggleFav, hasSave: hasSave, details: details, pageHead: pageHead, inCat: inCat, plTxt: plTxt, plIc: plIc, durTxt: durTxt,
    main: main, ui: ui, send: send, syncChrome: syncChrome, openMenu: openMenu, setLang: setLang, setTheme: setTheme, loadEn: loadEn, rm: rm, smooth: smooth, morphFrom: morphFrom,
    games: function () { return GAMES; }, by: function () { return BY; }, cur: function () { return currentSlug; }, ver: function () { return VERSION; }, total: function () { return TOTAL_SIZE; },
    pages: null
  };

  // ---------- khởi động ----------
  I.apply();
  if (document.startViewTransition) document.documentElement.classList.add('vt');
  Core.update('visits', function (v) { return (v || 0) + 1; }, 0);
  fetch('games.json').then(function (r) { return r.json(); }).then(function (j) {
    VERSION = j.version; TOTAL_SIZE = j.totalSize || 0;
    GAMES = j.games || [];
    GAMES.forEach(function (g, i) {
      g._i = i; if (j.sets && typeof g.modes === 'number') g.modes = j.sets[g.modes]; BY[g.slug] = g;
      if (g.k) { g.touch = g.k.indexOf('t') >= 0; g.keyboard = g.k.indexOf('k') >= 0; g.gamepad = g.k.indexOf('g') >= 0; delete g.k; }
      if (typeof g.added === 'number') g.added = new Date(g.added * 864e5).toISOString().slice(0, 10);
    });
    // mở thẳng link một game: chèn trang chủ phía sau để vuốt/bấm "quay lại" về trang chủ chứ không rời trang
    if (/^#\/g\//.test(location.hash) && history.replaceState && !(history.state && history.state.gg)) {
      var gh = location.hash; history.replaceState({ gg: 1 }, '', location.pathname + location.search + '#/'); history.pushState({ gg: 1 }, '', location.pathname + location.search + gh); prevHash = '#/';
    }
    if (en()) loadEn(route); else route();
  }).catch(function () {
    main.innerHTML = '<div class="page"><div class="empty">' + ic('wifi') + '<p>' + t('loadErr') + '</p><button class="btn" id="reloadBtn">' + ic('restart') + t('tryAgain') + '</button></div></div>';
    $('#reloadBtn').onclick = function () { location.reload(); };
  });
})();
