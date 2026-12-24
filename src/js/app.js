/* GameGame – cổng game: trang chủ, khám phá, tìm nhanh, trang chơi game. Không thư viện ngoài.
   Trang phụ (thông tin game, thành tích, thống kê, cài đặt…) nằm ở pages.js + pages.css, nạp trễ để trang chủ nhẹ. */
(function () {
  'use strict';
  var Core = window.HubCore, I = window.I18N, t = I.t;
  var main = document.getElementById('main');
  var GAMES = [], BY = {}, TOTAL_SIZE = 0, VERSION = '';
  var DEF_UI = { cat: 'all', dur: 'any', ctl: 'any', ply: 'any', sort: 'pop', q: '', tag: '', diff: 'any', fav: '', unp: '', nw: '', view: '' }; // [w15-explore]
  var ui = assign({}, DEF_UI);
  var currentSlug = null, frameEl = null, prevHash = location.hash, backHome = false, booted = false;
  function assign(a, b) { for (var k in b) a[k] = b[k]; return a; }
  // thoát game: nếu trang trước là trang chủ thì lùi lịch sử (để vuốt quay lại không nhảy vào game lần nữa)
  // [w16-perf] lùi lịch sử của trình duyệt mất 150–300 ms (điện thoại còn lâu hơn) trước khi có hashchange → vẽ trang chủ NGAY rồi mới lùi;
  // khi hashchange tới mà đã đúng trang chủ thì bỏ qua (không vẽ lại lần nữa)
  var fastHome = false;
  function isHomeHash(x) { return !x || x === '#' || x === '#/'; }
  function goHome() { var g = history.state && history.state.guard ? 1 : 0; if (backHome) { backHome = false; fastHome = true; route('#/'); history.go(-1 - g); } else location.hash = '#/'; }
  // [w26-perf] nạp sẵn file của game ngay khi chạm/rê lên thẻ (trước khi nhả tay): index.html, các file nó dẫn tới (style.css,
  // main.js, các module đã khai báo modulepreload) và game.json. Service worker giữ bản vừa tải, khung game mở ra lấy ngay không chờ mạng.
  // Chỉ khi có service worker (không thì trình duyệt vẫn hỏi lại mạng → tải hai lần) và không bật tiết kiệm dữ liệu.
  var warmed = {};
  function warmGame(x) {
    var slug = typeof x === 'string' ? x : ((x.getAttribute('href') || '').split('?')[0].split('/')[2] || '');
    if (!/^[a-z0-9-]+$/.test(slug)) return;
    try { if (!navigator.serviceWorker || !navigator.serviceWorker.controller || (navigator.connection && navigator.connection.saveData)) return; } catch (e) { return; }
    var now = Date.now(); if (warmed[slug] && now - warmed[slug] < 25000) return; warmed[slug] = now;
    var base = 'games/' + slug + '/', o = { headers: { 'X-GG-Warm': '1' }, credentials: 'same-origin' };
    try { o.priority = 'low'; } catch (e) { /* */ }
    // service worker tự đọc index.html và tải sẵn các file nó dẫn tới (sw.js – warm)
    fetch(base + 'index.html', o).catch(function () { /* */ });
  }
  if (/^#\/g\/[a-z0-9-]+/.test(location.hash)) warmGame(location.hash.split('?')[0].split('/')[2]);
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
  ['touchstart', 'touchmove', 'touchend', 'wheel', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, function () { userT = Date.now(); }, { passive: true, capture: true }); });
  function coarse() { return matchMedia('(pointer: coarse)').matches; }
  function pinTop(ms) { pinT = Date.now() + (ms || 2500); userT = 0; keepY = 0; if (scrollY || scrollX) scrollTo(0, 0); }
  // ngoài ra (điện thoại): trang trôi mà không hề có ngón tay/chuột/phím nào trên trang ngoài trong 3 giây = bị kéo theo từ trong khung game
  // (bấm nút liên tục trên iPhone) → trả về chỗ cũ
  // [w26-perf] hai luật không được giành nhau: trước đây vào game khi trang chủ đang cuộn dở, luật 1 kéo về 0 còn luật 2 kéo về chỗ cũ
  // của trang chủ → trang giật qua lại mỗi khung hình suốt 2,5 giây đầu (≈250 lần tính lại bố cục, đo được ~0,5 s CPU) → giờ luật 1
  // đặt mốc giữ chỗ về 0 và luật 2 chỉ chạy sau thời gian ghim
  var keepY = 0, coarseMQ = null;
  window.addEventListener('scroll', function () {
    var t = Date.now(), vv = window.visualViewport;
    // [w40-ios] đang bị phóng to (Safari: cuộn khi phóng làm đổi scrollY) → không kéo trang về, để play.js trả tỉ lệ về 100 % trước;
    // kéo về giữa lúc đang phóng = trang giật qua lại
    if (vv && vv.scale > 1.01) { keepY = scrollY; return; }
    if (currentSlug && (scrollY || scrollX) && t < pinT && t - userT > 700) { keepY = 0; scrollTo(0, 0); return; }
    if (currentSlug && frameEl && t >= pinT && t - userT > 3500 && Math.abs(scrollY - keepY) > 2 && (coarseMQ || (coarseMQ = matchMedia('(pointer: coarse)'))).matches) { scrollTo(0, keepY); return; }
    keepY = scrollY;
  }, { passive: true });
  // đưa bàn phím vào game (máy tính); điện thoại không cần – chạm vào game là đủ, và focus iframe trên iOS làm cuộn trang
  function focusFrame(force) {
    if (!frameEl || (coarse() && !force)) return;
    var x = scrollX, y = scrollY;
    try { frameEl.contentWindow.focus(); } catch (e) { /* */ }
    if (scrollY !== y || scrollX !== x) scrollTo(x, y);
  }

  // phím bấm khi tiêu điểm lỡ rơi ra ngoài game (vd. vừa bấm nút ⋮/✕ ở mép) → chuyển vào game và trả tiêu điểm cho game,
  // để người chơi không bị "đứng im" khi nhấn W/A/S/D
  var fwdKeys = {};
  function fwdKey(e) {
    if (!frameEl || !frameEl.isConnected || !currentSlug || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    var a = document.activeElement, tag = a && a.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (a && a.isContentEditable)) return;
    var ov = document.querySelectorAll('.cb-pop:not([hidden]), #sheet, dialog[open], .dlg.on, .pdlg, [aria-expanded="true"]');
    for (var i = 0; i < ov.length; i++) if (ov[i].getClientRects().length && getComputedStyle(ov[i]).visibility !== 'hidden') return; // đang mở menu/hộp thoại của trang
    var c = e.code || '';
    if (e.type === 'keyup') { if (!fwdKeys[c]) return; delete fwdKeys[c]; }
    else {
      // [w24] thêm Enter (P2 của nhiều game 2 người), dấu câu (, . / ; ' [ ] - =: phím P2 của game đối kháng), số bàn phím phụ
      if (!/^(Key[A-Z]|Digit\d|Numpad\d|Space|Enter|NumpadEnter|Arrow\w+|Shift\w+|Control\w+|Comma|Period|Slash|Semicolon|Quote|BracketLeft|BracketRight|Minus|Equal|Backquote)$/.test(c) || c === "KeyF") return; // F: phím toàn màn hình của trang
      if ((c === 'Space' || c === 'Enter' || c === 'NumpadEnter') && (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY')) return; // để nút/liên kết đang chọn vẫn bấm được bằng bàn phím
      fwdKeys[c] = 1;
    }
    try {
      var w = frameEl.contentWindow, ev = new w.KeyboardEvent(e.type, { key: e.key, code: c, location: e.location, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, repeat: e.repeat, bubbles: true, cancelable: true, composed: true });
      // [w24] mã cũ đọc keyCode/which (sự kiện tổng hợp mặc định là 0)
      var kc = e.keyCode; ['keyCode', 'which'].forEach(function (p) { try { Object.defineProperty(ev, p, { get: function () { return kc; } }); } catch (er) { /* */ } });
      // gửi vào phần tử đang có tiêu điểm trong game (mặc định là body) – sự kiện nổi lên document rồi window, nên game nghe ở
      // canvas / document / window đều nhận (trước đây bắn thẳng vào window → game nghe ở document không nhận phím chuyển tiếp)
      var fd = w.document, tg = fd.activeElement || fd.body || w;
      tg.dispatchEvent(ev);
      if (ev.defaultPrevented) e.preventDefault();
    } catch (er) { return; }
    if (/^(Space|Arrow|Enter)/.test(c)) e.preventDefault();
    // [w24] có bàn phím thật (cả iPad gắn bàn phím): đưa tiêu điểm vào game để các phím sau đi thẳng vào game (không qua chuyển tiếp)
    if (e.type === 'keydown') { if (a && a.blur && a !== document.body) a.blur(); focusFrame(true); }
  }
  window.addEventListener('keydown', fwdKey); window.addEventListener('keyup', fwdKey);

  // vuốt từ mép trái để quay lại trong ứng dụng đã cài (iPhone/iPad không có cử chỉ hệ thống ở chế độ này)
  (function () {
    var sx = 0, sy = 0, st = 0, on = false;
    function sa() { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }
    addEventListener('touchstart', function (e) { var t = e.touches[0]; on = e.touches.length === 1 && t.clientX <= 16 && sa() && location.hash && location.hash !== '#/'; if (on) { sx = t.clientX; sy = t.clientY; st = Date.now(); } }, { passive: true });
    addEventListener('touchend', function (e) { if (!on) return; on = false; var t = e.changedTouches[0], dx = t.clientX - sx; if (dx > 90 && Math.abs(t.clientY - sy) < dx * 0.5 && Date.now() - st < 700) history.back(); }, { passive: true });
  })();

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
  // [w26-perf] dùng lại một bộ định dạng ngày cho mỗi ngôn ngữ (toLocaleDateString tạo bộ mới mỗi lần gọi: ~1 ms/lần trên điện thoại)
  var dfmt = {};
  function fmtDate(ms) {
    var l = en() ? 'en-GB' : 'vi-VN';
    try { if (!dfmt[l] && window.Intl) dfmt[l] = new Intl.DateTimeFormat(l); return dfmt[l] ? dfmt[l].format(new Date(ms)) : new Date(ms).toLocaleDateString(l); } catch (e) { return ''; }
  }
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
  // [w19] kệ xếp hạng: số thứ tự lớn bên cạnh thẻ
  function rankCard(g, i) { return '<div class="rk-w"><span class="rkn" aria-hidden="true">' + (i + 1) + '</span>' + card(g) + '</div>'; }
  // [w19] ô thể loại lớn: màu thể loại + bìa 2 game nổi bật của thể loại đó
  function genreRail() {
    var cs = Object.keys(I.CATS);
    return '<section class="section genres" aria-labelledby="gnH"><div class="section-head"><span class="hic" style="--hue:#ff8a3d">' + ic('grid') + '</span><span class="hd-t"><h2 id="gnH">' + t('genresT') + '</h2><span class="sub">' + t('genresSub') + '</span></span><span class="grow"></span>' +
      '<a class="see" href="#/kham-pha">' + '<span class="see-t">' + t('seeAll') + '</span>' + ' <b>' + GAMES.length + '</b>' + ic('right') + '</a></div><div class="gn-row">' + cs.map(function (c) {
        var l = cxTop(c), top = l.filter(function (g) { return !g.premium; }).slice(0, 2);
        return '<a class="gtile" href="#/kham-pha?cat=' + c + '" style="--hue:' + catHue(c) + '"><span class="gt-ic">' + ic(catIc(c)) + '</span><span class="gt-t"><b>' + esc(catShort(c)) + '</b><small>' + t('gamesN', { n: l.length }) + '</small></span>' +
          '<span class="gt-art" aria-hidden="true">' + top.map(function (g) { return '<img src="' + cover(g) + '" alt="" loading="lazy" decoding="async" width="120" height="90">'; }).join('') + '</span></a>';
      }).join('') + '</div></section>';
  }
  var shelfN = 0;
  function shelf(title, list, o) {
    o = o || {};
    if (!list.length && !o.empty) return '';
    var id = 'sh' + (shelfN++), href = o.href || (o.cat ? '#/kham-pha?cat=' + o.cat : '');
    return '<section class="section shelf' + (o.wide ? ' wide' : '') + (o.big ? ' big' : '') + (o.rank ? ' rank' : '') + '" aria-labelledby="' + id + 'h"><div class="section-head">' +
      '<span class="hic" style="--hue:' + (o.hue || 'var(--primary)') + '">' + ic(o.ic || 'grid') + '</span>' +
      '<span class="hd-t"><h2 id="' + id + 'h">' + esc(title) + '</h2>' + (o.sub ? '<span class="sub">' + esc(o.sub) + '</span>' : '') + '</span><span class="grow"></span>' +
      (href ? '<a class="see" href="' + href + '">' + '<span class="see-t">' + t('seeAll') + '</span>' + (o.total ? ' <b>' + o.total + '</b>' : '') + ic('right') + '</a>' : '') +
      (list.length ? '<span class="arr"><button data-sc="-1" data-for="' + id + '" aria-label="' + t('prev') + '" disabled>' + ic('left') + '</button><button data-sc="1" data-for="' + id + '" aria-label="' + t('next') + '">' + ic('right') + '</button></span>' : '') +
      '</div>' + (list.length ? '<div class="row" id="' + id + '">' + list.map(o.wide ? cardWide : o.rank ? rankCard : card).join('') + '</div>' : '<p class="sh-empty">' + ic(o.ic || 'grid') + '<span>' + esc(o.empty) + '</span></p>') + '</section>';
  }

  // ---------- [w15-explore] khám phá + tìm nhanh: mã nằm ở explore.js + explore.css, nạp trễ (lần đầu chạm ô tìm, mở Khám phá, hoặc khi rảnh) ----------
  var PAGE = 24, moreObs = null, X = null, xState = 0, xCbs = [];
  function xLoad(cb) {
    if (X) return cb && cb();
    if (cb) xCbs.push(cb);
    if (xState) return; xState = 1;
    var n = 2, bad = false;
    function done() {
      if (--n) return; xState = 0;
      X = GG.xp ? GG.xp(xHooks()) : null;
      var w = xCbs; xCbs = [];
      if (X) w.forEach(function (f) { f(); }); else if (bad) toast(t('loadErr'));
    }
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/explore.css'; l.onload = l.onerror = done;
    var s = document.createElement('script'); s.src = 'js/explore.js'; s.onload = done; s.onerror = function () { bad = true; done(); };
    document.head.appendChild(l); document.head.appendChild(s);
  }
  function xHooks() {
    return { GAMES: function () { return GAMES; }, BY: BY, ui: ui, DEF_UI: DEF_UI, PAGE: PAGE, q: q, sp: sp, main: main, sidx: sidx, idx: function () { return !!SIDX; },
      card: card, isNew: isNew, popRank: popRank, inCat: inCat, plays: plays, lastPlayed: lastPlayed, recent: recent, favs: favs, isFav: isFav, hasSave: hasSave, achGot: achGot,
      ago: ago, art: art, hueOf: hueOf, catHue: catHue, catIc: catIc, catName: catName, catShort: catShort, gName: gName, esc: esc, ic: ic, t: t, en: en, Core: Core, I: I, rm: rm,
      fmtScore: fmtScore, plTxt: plTxt, plIc: plIc, morphFrom: morphFrom, toast: toast, assign: assign, setPrev: function (h) { prevHash = h; }, setMoreObs: function (o) { moreObs = o; } };
  }
  function inCat(g, c) { return g.cat === c || (g.cats || []).indexOf(c) >= 0; }
  function popRank(g) { return (g.premium ? 4 : 0) + (g.featured ? 2 : 0) + (plays(g.slug) ? 1 : 0); }
  function onExplore() { return /^#\/kham-pha/.test(location.hash); }
  // "Tất cả game" cuối trang chủ: khung giữ chỗ (đúng chiều cao) rồi gắn bộ lọc + lưới khi mã khám phá nạp xong
  function allSection() {
    var sk = ''; for (var i = 0; i < 8; i++) sk += '<i></i>';
    setTimeout(xMount, 0); // trang chủ gán innerHTML ngay sau khi gọi hàm này
    return '<section class="section xall" id="all" data-xmount><div class="section-head"><span class="hic">' + ic('compass') + '</span><span class="hd-t"><h2>' + t('allGames') + '</h2><span class="sub">' + t('gamesN', { n: GAMES.length }) + '</span></span></div><div class="x-sk">' + sk + '</div></section>';
  }
  function xMount() {
    var el = main.querySelector('[data-xmount]'); if (!el) return;
    var go = function () { xLoad(function () { var e2 = main.querySelector('[data-xmount]'); if (e2) X.mount(e2); }); };
    if (!('IntersectionObserver' in window)) return go();
    var o = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { o.disconnect(); go(); } }, { rootMargin: '1200px 0px' });
    o.observe(el);
  }
  function refreshGrid() { if (X) X.refresh(); }
  function spClose() { if (X) X.spClose(); }
  // ô tìm ở thanh trên: mở bảng gợi ý (mã nạp trễ; gõ trước khi nạp xong vẫn giữ nguyên chữ)
  var q = $('#q'), sp = $('#sp');
  sp.addEventListener('pointerdown', function (e) { var a = e.target.closest && e.target.closest('a[href^="#/g/"]'); if (a) { if (!GG.play) need(function () { /* */ }); warmGame(a); } }, { passive: true });
  q.addEventListener('focus', function () { sidx(); xLoad(function () { if (document.activeElement === q) X.spOpen(); }); });
  q.addEventListener('input', function () { if (X) X.onInput(); else xLoad(function () { X.onInput(); }); });
  q.addEventListener('keydown', function (e) { if (X) X.onKey(e); else if (e.key === 'Enter') { e.preventDefault(); var v = q.value.trim(); if (v) location.hash = '#/kham-pha?q=' + encodeURIComponent(v); } });
  q.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== q) spClose(); }, 120); });
  // phím tắt "/" hoặc Ctrl/⌘+K để tìm (như các cổng game và kho ứng dụng lớn)
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (document.body.classList.contains('in-game')) return;
    if ((e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(tag) && !e.target.isContentEditable) || ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K'))) { e.preventDefault(); q.focus(); q.select(); }
  });
  // nạp sẵn khi rảnh để ô tìm mở tức thì
  setTimeout(function () { (window.requestIdleCallback || function (f) { setTimeout(f, 800); })(function () { xLoad(); }); }, 4500);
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
  // [w16-perf] chạm/nhấn xuống một thẻ game: nạp sẵn mã trang chơi (play.js…) ngay, trước cả khi nhả tay
  main.addEventListener('pointerdown', function (e) { var a = e.target.closest && e.target.closest('a[href^="#/g/"]'); if (!a) return; if (!GG.play) need(function () { /* */ }); warmGame(a); }, { passive: true });
  // [w26-perf] rê chuột lên thẻ (máy tính) hoặc chọn bằng phím: cũng nạp sẵn file game
  var hovT = 0;
  main.addEventListener('mouseover', function (e) { var a = e.target.closest && e.target.closest('a[href^="#/g/"]'); clearTimeout(hovT); if (a) hovT = setTimeout(function () { warmGame(a); }, 110); }, { passive: true });
  main.addEventListener('focusin', function (e) { var a = e.target.closest && e.target.closest('a[href^="#/g/"]'); if (a) warmGame(a); });
  main.addEventListener('click', function (e) {
    var a = e.target.closest('a.card, a.pcard, a.daily-card, a.gotd'); if (!a) return;
    var im = a.querySelector('img'); if (im) morphFrom(im);
  });

  // ---------- trang chủ ----------
  var heroTimer = 0, rsObs = null;
  // [w16-perf] các khối trang chủ đổi theo lần chơi (Chơi tiếp, Dành cho bạn, bảng cấp, thử thách ngày, "Vì bạn đã chơi", Yêu thích, nút chơi tiếp):
  // mỗi khối nằm trong một ô <div data-slot style="display:contents"> để khi thoát game chỉ vẽ lại đúng các ô này (không dựng lại cả trang)
  function homeSlots() {
    var r = recent().map(function (s) { return BY[s]; });
    var fv = favs().filter(function (s) { return BY[s]; }).map(function (s) { return BY[s]; });
    var o = {};
    // [w15-home] "Chơi tiếp": ván đang dở lên trước, rồi game vừa chơi
    var cont = r.filter(function (g) { return hasSave(g.slug); }).concat(r.filter(function (g) { return !hasSave(g.slug); })).slice(0, 10);
    o.cont = shelf(t('continue'), cont, { ic: 'play', hue: '#3ddc97', wide: true, sub: t('recentSub') });
    var lk = (Core.get('likes', []) || []).filter(function (c) { return I.CATS[c]; });
    o.fy = lk.length ? shelf(t('forYou'), GAMES.filter(function (g) { return !g.premium && lk.some(function (c) { return inCat(g, c); }) && plays(g.slug) === 0; }).sort(daySort).slice(0, 14), { ic: 'target', hue: '#ff6b81', sub: t('forYouSub') }) : '';
    o.dash = dashHtml();
    o.daily = dailySection();
    o.bec = '';
    if (r[0]) {
      var seen = {}; r.forEach(function (g) { seen[g.slug] = 1; });
      var like = GAMES.filter(function (g) { return !seen[g.slug] && inCat(g, r[0].cat); }).sort(function (a, b) { return popRank(b) - popRank(a) || a._i - b._i; }).slice(0, 12);
      o.bec = shelf(t('becausePlayed', { g: gName(r[0]).split(':')[0] }), like, { ic: 'compass', hue: catHue(r[0].cat), sub: t('becauseSub') });
    }
    o.fav = shelf(t('favorites'), fv, { ic: 'heart', hue: '#ff6b81', empty: r.length ? t('favEmpty') : '' });
    o.rs = resumePill(r[0]);
    o.r = r;
    return o;
  }
  function slot(k, html) { return '<div data-slot="' + k + '" style="display:contents">' + html + '</div>'; }
  function daySort(a, b) { return popRank(b) - popRank(a) || Core.hashStr(a.slug + Core.dayKey()) % 7 - Core.hashStr(b.slug + Core.dayKey()) % 7; }
  function renderHome() {
    document.body.classList.remove('in-game');
    assign(ui, DEF_UI); ui.limit = PAGE;
    shelfN = 0;
    var S = homeSlots(), r = S.r;
    var html = '<div class="wrap view home">';
    if (!Core.storageOK) html += '<p class="notice">' + ic('lock') + t('storageOff') + '</p>';
    html += premiumSection();
    html += '<div id="instSlot">' + instBanner() + '</div>';
    if (!Core.get('onb', 0) && !r.length) html += onbHtml();
    html += slot('cont', S.cont) + slot('fy', S.fy) + slot('dash', S.dash) + slot('daily', S.daily) + slot('bec', S.bec);
    var np = GAMES.filter(function (g) { return !g.premium; });
    html += genreRail();
    html += shelf(t('featured'), GAMES.filter(function (g) { return g.featured && !g.premium; }).slice(0, 10), { ic: 'star', hue: '#ffc95c', big: true, rank: true, sub: t('featSub') });
    function durMax(g) { var m = String(g.duration).match(/(\d+)\s*$/); return m ? +m[1] : 99; }
    var qk = np.filter(function (g) { return durMax(g) <= 3; });
    html += shelf(t('quickT'), qk.slice().sort(daySort).slice(0, 16), { ic: 'bolt', hue: '#5cb8ff', sub: t('qkSub'), href: '#/kham-pha?dur=short', total: qk.length });
    html += shelf(t('newest'), np.slice().sort(function (a, b) { return String(b.added).localeCompare(String(a.added)) || a._i - b._i; }).slice(0, 16), { ic: 'flame', hue: '#ff8a3d', sub: t('newestSub') });
    var duo = np.filter(function (g) { return (g.players || [1]).indexOf(2) >= 0; });
    html += shelf(t('duoT'), duo.slice().sort(function (a, b) { return popRank(b) - popRank(a) || a._i - b._i; }).slice(0, 14), { ic: 'users', hue: '#a98bff', sub: t('duoSub'), href: '#/kham-pha?ply=2', total: duo.length });
    html += slot('fav', S.fav);
    html += catExplorer();
    html += allSection() + '</div>';
    html += slot('rs', S.rs);
    main.innerHTML = '<div class="hroot">' + html + '</div>';
    bindList();
    bindHome();
    startHero();
  }
  // [w16-perf] giữ nguyên trang chủ khi vào game: trang chủ nằm trong <div class="hroot">, khi chơi chỉ được ẩn bằng content-visibility:hidden
  // (trình duyệt giữ sẵn bố cục, không vẽ, không tốn gì) và trang game vẽ vào <div id="gview"> bên cạnh. Thoát game: hiện lại trong ~2 ms
  // thay vì dựng lại cả trang (~150 ms, hơn nữa trên điện thoại chậm); ảnh đã giải mã, vị trí cuộn, hàng ngang, bộ lọc còn nguyên.
  // Chỉ vẽ lại các ô phụ thuộc lần chơi + thẻ của game vừa chơi.
  var homeKeep = null, viewEl = null;
  function stashHome() {
    var root = main.querySelector(':scope > .hroot');
    if (!root || !root.querySelector('.view.home') || root.querySelector('#onb')) { homeKeep = null; return; }
    homeKeep = { el: root, lang: I.lang(), day: Core.dayKey(), t: Date.now(), slugs: {} };
    root.classList.add('hkeep'); root.setAttribute('aria-hidden', 'true'); root.inert = true;
  }
  // nơi vẽ trang game: cạnh trang chủ đang cất (nếu có), không thì cả <main>
  function gameView() {
    if (!homeKeep || !homeKeep.el.isConnected) { homeKeep = null; return (viewEl = main); }
    var gv = main.querySelector(':scope > #gview');
    if (!gv) { gv = document.createElement('div'); gv.id = 'gview'; main.appendChild(gv); }
    return (viewEl = gv);
  }
  function restoreHome() {
    var k = homeKeep; homeKeep = null;
    if (!k || !k.el.isConnected || k.lang !== I.lang() || k.day !== Core.dayKey() || Date.now() - k.t > 36e5) return false;
    for (var s in k.slugs) if (!BY[s] || BY[s].premium) return false;
    document.body.classList.remove('in-game');
    // trang game: ẩn ngay, gỡ (và hủy khung game) sau khi trang chủ đã hiện – việc dọn dẹp không chặn khung hình đầu
    var old = [].slice.call(main.childNodes).filter(function (n) { return n !== k.el; });
    old.forEach(function (n) { if (n.nodeType === 1) { n.style.display = 'none'; n.removeAttribute('id'); n.querySelectorAll('[id]').forEach(function (x) { x.removeAttribute('id'); }); } else n.remove(); });
    setTimeout(function () { requestAnimationFrame(function () { setTimeout(function () { old.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); }); }, 0); }); }, 0);
    k.el.classList.remove('hkeep'); k.el.removeAttribute('aria-hidden'); k.el.inert = false;
    viewEl = null;
    var S = homeSlots();
    main.querySelectorAll('.hroot [data-slot]').forEach(function (el) { var h = S[el.dataset.slot]; if (h != null && el.innerHTML !== h) el.innerHTML = h; });
    Object.keys(k.slugs).forEach(function (s) {
      main.querySelectorAll('.hroot a.card[data-slug="' + s + '"]:not(.wcard)').forEach(function (c) { if (c.closest('[data-slot]')) return; var d = document.createElement('div'); d.innerHTML = card(BY[s]); if (c.className !== d.firstChild.className) d.firstChild.className = c.className; c.replaceWith(d.firstChild); });
    });
    bindList();
    bindHome(true);
    return true;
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
      '<a class="see" id="cxSee" href="#/kham-pha?cat=' + cxCat + '">' + '<span class="see-t">' + t('seeAll') + '</span>' + ' <b>' + all.length + '</b>' + ic('right') + '</a>' +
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
    return '<div class="inst' + (ios ? ' ios' : '') + '" role="region" aria-label="' + t('instT') + '"><span class="inst-lg">' + logoDuo(52) + '</span><span class="inst-t"><b>' + t('instT') + '</b><small>' +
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
    document.body.classList.remove('inst-on');
    if (rsObs) { rsObs.disconnect(); rsObs = null; }
    if (X) return X.render(qs);
    var sk = ''; for (var i = 0; i < 12; i++) sk += '<i></i>';
    main.innerHTML = '<div class="wrap view xpv"><div class="ex-head"><h1>' + t('navExplore') + '</h1><p>' + t('exploreSub') + '</p></div><div class="x-sk">' + sk + '</div></div>';
    xLoad(function () { if (onExplore()) X.render(location.hash.split('?')[1] || ''); });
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
  // [w20] logo đôi Thiên hà ⇄ Hoàng hôn (mờ dần chéo, xem .logo-duo trong app.css); big = ảnh 240 px
  function logoDuo(sz, big) { var r = big ? '240' : '96'; return '<span class="logo-duo"><img class="lg-gal" src="icons/logo-gal-' + r + '.webp" alt="" width="' + sz + '" height="' + sz + '"><img class="lg-sun" src="icons/logo-sun-' + r + '.webp" alt="" width="' + sz + '" height="' + sz + '" loading="lazy"></span>'; }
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
        return '<button class="hc-th" data-hi="' + i + '" aria-current="' + (i === 0) + '" style="--pc:' + esc(g.accent || '#8f7dff') + '" aria-label="' + esc(gName(g)) + '"><img src="' + (g.th ? 'icons/th/' + g.slug + '.webp' : art(g)) + '" alt="" width="104" height="58" loading="lazy" decoding="async"></button>';
      }).join('') + (list.length > 1 ? '<button class="hc-pp" id="hcPP" aria-pressed="false">' + ic('pause') + '</button>' : '') + '</div><span class="hc-fx" aria-hidden="true"></span></section>';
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
    var off = 0;
    function sync() { hero.classList.toggle('paused', !!(hold || stop || off)); hero.classList.toggle('off', !!off); if (pp) { pp.innerHTML = ic(stop ? 'play' : 'pause'); pp.setAttribute('aria-label', t(stop ? 'resume' : 'pause')); pp.setAttribute('aria-pressed', stop); } }
    var st = 0;
    tr.addEventListener('scroll', function () { clearTimeout(st); st = setTimeout(function () { var i = Math.min(n - 1, Math.round(tr.scrollLeft / Math.max(1, n > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : tr.clientWidth))); if (i !== cur) mark(i); }, 90); }, { passive: true });
    hero.addEventListener('animationend', function (e) {
      if (!e.target.matches('.hc-th[aria-current="true"]') || !/^hc/.test(e.animationName)) return;
      if (document.hidden || off) restart(); else if (!hold && !stop && !rm()) go(cur + 1);
    });
    hero.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hi],#hcPP'); if (!b) return;
      if (b === pp) { stop = !stop || rm(); sync(); restart(); } else go(+b.dataset.hi);
    });
    hero.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (e.target.closest('.hc-track, .hc-thumbs')) { e.preventDefault(); go(cur + (e.key === 'ArrowRight' ? 1 : -1)); var s = slides[cur]; if (e.target.closest('.hc-track') && s) s.focus({ preventScroll: true }); } } });
    function pause(on) { return function () { hold = on; sync(); }; }
    hero.addEventListener('mouseenter', pause(1)); hero.addEventListener('mouseleave', pause(0));
    hero.addEventListener('focusin', pause(1)); hero.addEventListener('focusout', pause(0));
    // [w20] máy tính: ảnh nền và chữ trôi nhẹ ngược chiều chuột (thị sai), gộp theo khung hình
    if (!rm() && window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var pr = 0, mx = 0, my = 0;
      var setP = function () { pr = 0; hero.style.setProperty('--mx', mx.toFixed(3)); hero.style.setProperty('--my', my.toFixed(3)); };
      tr.addEventListener('pointermove', function (e) { var r = tr.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5; if (!pr) pr = requestAnimationFrame(setP); }, { passive: true });
      tr.addEventListener('pointerleave', function () { mx = my = 0; if (!pr) pr = requestAnimationFrame(setP); });
    }
    // [w16-perf] băng rôn đã cuộn khuất: dừng vạch tiến độ (không tốn khung hình khi không ai nhìn thấy)
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { off = es[0].isIntersecting ? 0 : 1; sync(); }).observe(hero);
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
  // [w16-perf] đọc hết kích thước trước rồi mới ghi (không ép trình duyệt tính lại bố cục cho từng hàng)
  var rowObs = null;
  function arrows(r) { arrowsAll([r]); }
  function arrowsAll(rows) {
    var w = [];
    rows.forEach(function (r) { var sec = r.closest('.section'); if (!sec) return; var b = sec.querySelectorAll('[data-sc]'); if (b.length < 2) return; w.push([sec, b, r.scrollLeft, r.scrollWidth - r.clientWidth - 4]); });
    w.forEach(function (x) { var sl = x[2], mx = x[3]; x[1][0].disabled = sl <= 4; x[1][1].disabled = sl >= mx; x[0].classList.toggle('fade-l', sl > 4); x[0].classList.toggle('fade-r', sl < mx); });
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
    var rows = [].slice.call(main.querySelectorAll('.row'));
    // đo hàng ngang sau khung hình đầu (không ép tính bố cục cả trang ngay khi đang vẽ trang chủ)
    var fresh = rows.filter(function (r) { return !r._ab; });
    // [w26-perf] hàng ngang ở xa dưới (chưa được vẽ nhờ content-visibility) chỉ đo khi sắp cuộn tới – đo sớm sẽ ép trình duyệt
    // dàn trang cả những hàng chưa ai nhìn thấy (~150 ms trên điện thoại chậm)
    if ('IntersectionObserver' in window) {
      if (!rowObs) rowObs = new IntersectionObserver(function (es) { var v = es.filter(function (e) { return e.isIntersecting; }).map(function (e) { rowObs.unobserve(e.target); return e.target; }); if (v.length) arrowsAll(v); }, { rootMargin: '300px 0px' });
      fresh.forEach(function (r) { rowObs.observe(r); });
    } else requestAnimationFrame(function () { setTimeout(function () { arrowsAll(fresh.filter(function (r) { return r.isConnected; })); }, 0); });
    rows.forEach(function (r) { if (r._ab) return; r._ab = 1; r.addEventListener('scroll', function () { arrows(r); }, { passive: true }); });
  }
  function bindHome(partial) {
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
    if (!partial) { bindInst(); bindOnb(); bindCx(); }
    if (rsObs) { rsObs.disconnect(); rsObs = null; }
    // nút "chơi tiếp" chỉ hiện khi đã cuộn qua hàng "Chơi tiếp" (không trùng lặp ngay đầu trang)
    var rp = $('#resume'), ws = main.querySelector('.shelf.wide');
    if (rp && ws && 'IntersectionObserver' in window) {
      rsObs = new IntersectionObserver(function (es) { var e = es[0]; rp.classList.toggle('in', !e.isIntersecting && e.boundingClientRect.top < 0); });
      rsObs.observe(ws);
    }
  }

  // ---------- trang game ----------
  // [w15-game] trang chơi (khung game, thanh điều khiển, toàn màn hình, màn chờ Siêu phẩm, trang chi tiết) nằm ở play.js + play.css,
  // nạp trễ cùng pages.js nên trang chủ nhẹ hơn. Ở đây chỉ giữ phần dùng chung: trạng thái, gửi lệnh cho game, chặn nút quay lại.
  function renderGame(slug) {
    var g = BY[slug];
    if (!g) return renderNotFound();
    document.body.classList.add('in-game');
    if (g.premium) document.body.classList.add('in-prem');
    currentSlug = slug;
    pushRecent(slug);
    gameView();
    GG.play.render(g);
  }
  function send(cmd, data) { if (frameEl && frameEl.contentWindow) frameEl.contentWindow.postMessage({ hub: 1, cmd: cmd, data: data }, location.origin); }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.hub !== 1) return;
    // [w16-perf] chỉ nghe khung game đang mở (khung cũ đang được gỡ không làm lẫn trạng thái game mới)
    if (!frameEl || e.source !== frameEl.contentWindow) return;
    var d = e.data;
    if (d.type === 'backres') { if (backCb && currentSlug && d.slug === currentSlug) backCb(!!d.data); return; }
    if (d.type === 'other' && currentSlug && d.slug === currentSlug) { goHome(); return; }
    if (GG.play && currentSlug) GG.play.msg(d);
  });
  // ---------- nạp trễ trang phụ (pages.js + pages.css) ----------
  var moreState = 0, moreCbs = [];
  // [w15-game] cùng lúc nạp play.js + play.css (trang chơi game); play.css nạp sau pages.css nên được ưu tiên
  function need(cb) {
    if (GG.pages && GG.play) return cb();
    moreCbs.push(cb);
    if (moreState) return; moreState = 1;
    var n = 4, failed = false;
    function done() { if (--n) return; moreState = 0; var w = moreCbs; moreCbs = []; if (GG.pages && GG.play) w.forEach(function (f) { f(); }); else if (failed) toast(t('loadErr')); }
    ['css/pages.css', 'css/play.css'].forEach(function (h) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; l.onload = l.onerror = done; document.head.appendChild(l); });
    ['js/pages.js', 'js/play.js'].forEach(function (h) { var s = document.createElement('script'); s.src = h; s.async = false; s.onload = done; s.onerror = function () { failed = true; done(); }; document.head.appendChild(s); });
  }
  function pageHead(title, icon, hue) {
    return '<a class="back" href="#/">' + ic('left') + t('back') + '</a><div class="pg-h"><h1>' + (icon ? '<span class="hic" style="--hue:' + (hue || 'var(--primary)') + '">' + ic(icon) + '</span>' : '') + esc(title) + '</h1></div>';
  }
  function renderNotFound() {
    document.body.classList.remove('in-game');
    main.innerHTML = '<div class="nf view"><span class="nf-lg">' + logoDuo(120, true) + '</span><span class="big" aria-hidden="true">404</span><h1>' + t('notFoundTitle') + '</h1><p>' + t('notFoundSub') + '</p>' +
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
    requestAnimationFrame(function () { navInd(true); }); // [w16-perf] đo sau khi vẽ, không ép tính bố cục lúc đổi trang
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
      if (currentSlug) { syncChrome(); if (frameEl) send('settings'); var ib = $('#info'); if (GG.play && ib && ib.dataset.done) GG.play.info(BY[currentSlug]); }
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
  var MN = [['home', 'home', 'navHome', '#8f7dff'], ['kham-pha', 'compass', 'navExplore', '#5cb8ff'], ['ho-so', 'user', 'navProf', '#ff9f6b'], ['yeu-thich', 'heart', 'navLib', '#ff6b8a'], ['thanh-tich', 'trophy', 'achievements', '#ffc95c'], ['thong-ke', 'chart', 'stats', '#45d6a4'],
    ['cai-dat', 'sliders', 'settings', '#a98bff'], ['gioi-thieu', 'info', 'about', '#ff7fbf'], ['giay-phep', 'book', 'licenses', '#8fd65c'], ['rieng-tu', 'shield', 'privacy', '#ff8a3d']];
  function menuHtml() {
    var p = playerLevel(), cur = curName();
    return '<div class="dlg-p" tabindex="-1"><div class="dlg-h"><h2 id="mnT">' + t('menu') + '</h2><button class="dlg-x" type="button" data-mnx aria-label="' + t('close') + '">' + ic('x') + '</button></div>' +
      '<a class="mn-lv" href="#/ho-so">' + ring(p.pct, '<b>' + p.lv + '</b>') + '<span><strong class="num">' + t('level') + ' ' + p.lv + ' · ' + p.xp + ' XP</strong><span class="bar"><i style="width:' + p.pct + '%"></i></span><small class="num">' + t('mnToNext', { n: p.toNext, l: p.lv + 1 }) + '</small></span></a>' +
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
  var netRoom = null, netMock = /(?:^|[?&])netmock=1(?:&|$)/.test(location.search);
  // [w22] tham số cho khung game: ?room=MÃ (vào phòng từ link mời, dùng một lần) và ?netmock=1 (thử chơi online không cần máy chủ)
  function netQuery(slug) {
    var q = [];
    if (netRoom && netRoom.slug === slug) { q.push('room=' + netRoom.code); netRoom = null; }
    if (netMock) q.push('netmock=1');
    return q.length ? '?' + q.join('&') : '';
  }
  // [w26-perf] về trang chủ từ game: giữ đúng khối đang xem ở đúng chỗ trên màn hình, kể cả khi phía trên vừa thêm hàng "Chơi tiếp"
  // hoặc khối ở xa (content-visibility) có chiều cao thật khác ước lượng. Nhớ vài khối đang hiện; khối nào còn trong trang thì dùng.
  var homeAnc = null;
  function anchors() {
    var root = main.querySelector(':scope > .hroot .view.home'); if (!root) return null;
    var tb = $('#topbar'), top = tb ? tb.getBoundingClientRect().bottom : 0, out = [];
    var ss = root.querySelectorAll('section');
    for (var i = 0; i < ss.length && out.length < 4; i++) { var r = ss[i].getBoundingClientRect(); if (r.height && r.bottom > top + 8 && r.top < innerHeight) out.push([ss[i], r.top]); }
    return out.length ? out : null;
  }
  function keepAnchor() {
    if (!homeAnc) return;
    for (var i = 0; i < homeAnc.length; i++) {
      var a = homeAnc[i]; if (!a[0].isConnected || !a[0].closest('.hroot:not(.hkeep)')) continue;
      var d = a[0].getBoundingClientRect().top - a[1]; if (Math.abs(d) > 1) window.scrollTo(0, Math.max(0, scrollY + d));
      return;
    }
  }
  function route(forced) {
    var nh = forced || location.hash, wasHome = !prevHash || prevHash === '#/' || prevHash === '#', wasGame = /^#\/g\//.test(prevHash);
    backHome = /^#\/g\//.test(nh) && wasHome; prevHash = nh;
    if (/^#\/g\//.test(nh) && !wasGame) { homeY = wasHome ? scrollY : 0; homeAnc = wasHome && scrollY > 0 ? anchors() : null; }
    var h = nh.replace(/^#\/?/, ''), qi = h.indexOf('?'), qs = qi >= 0 ? h.slice(qi + 1) : '';
    if (qi >= 0) h = h.slice(0, qi);
    var parts = h.split('/');
    // [w22] link mời chơi online: #/g/<game>?room=MÃ → nhớ mã để đưa vào khung game, rồi bỏ ?room khỏi địa chỉ (giữ nguyên mọi so sánh '#/g/<game>')
    if (parts[0] === 'g' && qs) {
      var nm = /(?:^|&)netmock=1(?:&|$)/.test(qs), rq = /(?:^|&)room=([A-Za-z0-9]{6})(?:&|$)/.exec(qs);
      if (nm) netMock = true;
      if (rq) netRoom = { slug: parts[1], code: rq[1].toUpperCase() };
      if (nm || rq) { nh = '#/g/' + parts[1]; prevHash = nh; try { history.replaceState(history.state, '', location.pathname + location.search + nh); } catch (e) { /* */ } }
    }
    currentSlug = null; frameEl = null;
    main.onclick = main.onchange = null;
    clearInterval(heroTimer); spClose(); pvHide(true);
    if (moreObs) moreObs.disconnect();
    if (document.fullscreenElement) try { document.exitFullscreen(); } catch (e) { /* */ }
    else if (document.webkitFullscreenElement) try { document.webkitExitFullscreen(); } catch (e) { /* */ }
    document.documentElement.classList.remove('gp-fake-fs', 'gp-imm'); // [w28] rời game khi đang toàn màn hình giả lập (iPhone): trả lại cuộn trang + màu thanh trạng thái
    document.body.classList.toggle('in-game', parts[0] === 'g');
    document.body.classList.remove('in-prem');
    if (parts[0] !== 'kham-pha' && q.value && document.activeElement !== q) { q.value = ''; }
    // [w16-perf] trang chủ → game: cất trang chủ; game → trang chủ: gắn lại; sang trang khác: bỏ bản cất
    if (parts[0] === 'g') { if (wasHome && !homeKeep) stashHome(); if (homeKeep) homeKeep.slugs[parts[1]] = 1; }
    else if (h) homeKeep = null;
    if (!h) { if (!(homeKeep && wasGame && restoreHome())) { homeKeep = null; renderHome(); } }
    else if (parts[0] === 'g') { var sl = parts[1]; if (GG.pages && GG.play) renderGame(sl); else { gameView().innerHTML = '<div class="page view"><div class="pg-sk"><i></i><i></i><i></i></div></div>'; need(function () { if (location.hash.split('?')[0] === '#/g/' + sl) renderGame(sl); }); } }
    else if (parts[0] === 'kham-pha') renderExplore(qs);
    else if (PAGES[parts[0]]) subPage(parts[0]);
    else renderNotFound();
    syncChrome(h ? parts[0] : 'home');
    // về trang chủ từ một game: trở lại đúng chỗ đang xem; trang khác: lên đầu trang
    if (parts[0] !== 'g') { pinT = 0; window.scrollTo(0, !h && wasGame ? homeY : 0); if (!h && wasGame) keepAnchor(); homeAnc = null; if (booted && document.activeElement !== q) main.focus({ preventScroll: true }); }
    else { if (document.activeElement === q) q.blur(); pinTop(); }
    booted = true;
  }
  // chuyển trang mượt bằng View Transitions (trình duyệt hỗ trợ), mờ dần khi không hỗ trợ; tắt khi giảm chuyển động
  function nav() {
    if (fastHome) { fastHome = false; if (isHomeHash(location.hash) && !currentSlug) { prevHash = location.hash; return; } }
    var named = morphEl; morphEl = null;
    // [w16-perf] vào game: đổi ngay, không dùng View Transition – chụp cả trang chủ dài + chờ khung hình làm chậm ~0.8 s (đo trên điện thoại 4× chậm)
    if (!document.startViewTransition || rm() || document.hidden || currentSlug || /^#\/g\//.test(location.hash)) { /* rời trang chơi: đổi ngay, không chụp khung game */ if (named) named.style.viewTransitionName = ''; route(); return; }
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
  // [w24] nút lên đầu trang: hiện sau ~1,5 màn hình (trang chủ, khám phá, tìm kiếm, mọi danh sách dài), vòng sáng cho biết đã cuộn bao xa.
  // Lên ngay: xa quá 2 màn hình thì nhảy tới gần đầu rồi mới lướt nốt (không phải chờ lướt cả trang dài); giảm chuyển động = nhảy thẳng.
  // Ẩn khi đang lướt xuống (đỡ che nội dung), hiện lại ngay khi kéo ngược lên một chút – lúc muốn lên đầu trang.
  var tt = document.createElement('button'), ttOn = false, ttQ = 0, ttY = 0, ttDir = 0, ttAcc = 0, ttP = '';
  tt.type = 'button'; tt.className = 'totop'; tt.tabIndex = -1; tt.setAttribute('aria-hidden', 'true');
  tt.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5.5M6 11l6-6 6 6"/></svg>';
  function ttLabel() { tt.setAttribute('aria-label', en() ? 'Back to top' : 'Lên đầu trang'); tt.title = tt.getAttribute('aria-label'); }
  function ttSync() {
    ttQ = 0;
    var h = innerHeight, y = scrollY, d = y - ttY; ttY = y;
    if (d) { if ((d > 0) !== (ttDir > 0)) ttAcc = 0; ttDir = d; ttAcc += Math.abs(d); }
    var down = ttDir > 0 && ttAcc > 80; // xuống liền một mạch > 80 px mới ẩn (rung tay không làm nút nhấp nháy)
    var on = !currentSlug && y > h * 1.5;
    if (on !== ttOn) { ttOn = on; ttLabel(); tt.classList.toggle('on', on); tt.tabIndex = on ? 0 : -1; if (on) tt.removeAttribute('aria-hidden'); else tt.setAttribute('aria-hidden', 'true'); }
    tt.classList.toggle('away', on && down);
    if (on && !down) { var mx = document.documentElement.scrollHeight - h, pv = mx > 0 ? Math.min(1, y / mx).toFixed(2) : '1'; if (pv !== ttP) { ttP = pv; tt.style.setProperty('--p', pv); } }
  }
  window.addEventListener('scroll', function () { if (!ttQ) ttQ = requestAnimationFrame(ttSync); }, { passive: true });
  window.addEventListener('hashchange', function () { setTimeout(ttSync, 60); });
  tt.onclick = function () {
    var h = innerHeight;
    if (rm()) scrollTo(0, 0);
    else {
      // tự lướt trong 300 ms (cuộn mượt của trình duyệt mất ~1 s với trang dài); chạm/lăn chuột giữa chừng là dừng
      var y0 = Math.min(scrollY, Math.round(h * 1.1)), t0 = performance.now(), stop = false;
      if (scrollY > y0) scrollTo(0, y0);
      var halt = function () { stop = true; };
      ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.addEventListener(ev, halt, { passive: true, once: true }); });
      (function step(now) {
        if (stop) return;
        var k = Math.min(1, (now - t0) / 300); scrollTo(0, Math.round(y0 * Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step); else ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.removeEventListener(ev, halt); });
      })(t0);
    }
    // bàn phím: tiêu điểm về đầu nội dung (bấm Tab tiếp là tới mục đầu tiên)
    if (tt.matches(':focus-visible')) try { main.focus({ preventScroll: true }); } catch (e) { /* */ }
  };
  document.body.appendChild(tt);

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
        // [w30-perf] phần tải sẵn còn lại (chi tiết game, tiếng Anh, biểu tượng cài đặt) – khi trang đã rảnh, không tranh mạng lúc mới mở
        setTimeout(function () { (window.requestIdleCallback || function (f) { f(); })(function () { navigator.serviceWorker.ready.then(function (r) { if (r.active) r.active.postMessage({ type: 'PRECACHE_REST' }); }).catch(function () { /* */ }); }); }, 12000);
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
    // [w15-game] dùng cho play.js
    pinTop: pinTop, unpin: function () { pinT = 0; }, focusFrame: focusFrame, pushGuard: pushGuard, goHome: goHome, coarse: coarse, artSet: artSet, logoDuo: logoDuo, premMeta: premMeta, achGot: achGot, need: need,
    frame: function (f) { if (f !== undefined) frameEl = f; return frameEl; }, netq: netQuery, play: null, view: function () { return viewEl && viewEl.isConnected ? viewEl : main; },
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
