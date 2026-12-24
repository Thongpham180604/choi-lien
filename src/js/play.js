/* GameGame – trang chơi game (nạp trễ cùng pages.js): khung game + thanh điều khiển, toàn màn hình (thật / giả lập trên iPhone),
   màn chờ điện ảnh của Siêu phẩm, trang chi tiết kiểu cửa hàng (cách chơi có sơ đồ phím/cử chỉ, thành tích, bảng điểm, game tương tự)
   và nhận tin nhắn từ Hub trong khung game. [w15-game] */
(function () {
  'use strict';
  var G = window.GG; if (!G) return;
  var Core = G.Core, I = G.I, t = G.t, $ = G.$, esc = G.esc, ic = G.ic, en = G.en;
  function vw() { return G.view ? G.view() : G.main; } // [w16-perf] nơi vẽ trang game (cạnh trang chủ đang được giữ ẩn)
  function L(vi, en_) { return en() ? en_ : vi; }
  function rm() { return G.rm(); }

  // ---------- khung game: thanh điều khiển ----------
  // [w25] Đua online: game một người (không có chế độ online riêng, không tắt "race") → nút 🌐 mở thẻ Đua online trong khung game
  function raceOK(g) { return !!g && !g.norace && !g.online && (!g.players || (g.players.length === 1 && g.players[0] === 1)); }
  function raceBtn(g, lbl) { return raceOK(g) ? '<button class="cbtn cb-race" data-c="race" aria-label="' + L('Đua online với bạn bè', 'Race friends online') + '" title="' + L('Đua online với bạn bè', 'Race friends online') + '">' + ic('globe') + (lbl ? '<span class="lbl">' + L('Đua online', 'Race online') + '</span>' : '') + '</button>' : ''; }
  function barBtns(muted, withPause, g) {
    return raceBtn(g) + (withPause ? '<button class="cbtn" data-c="pause" aria-label="' + t('pause') + '" title="' + t('pause') + '"><span data-pi>' + ic('pause') + '</span></button>' +
      '<button class="cbtn" data-c="restart" aria-label="' + t('restart') + '" title="' + t('restart') + '">' + ic('restart') + '</button>' : '') +
      '<button class="cbtn" data-c="mute" aria-pressed="' + muted + '" aria-label="' + t('sound') + '" title="' + t('sound') + '"><span data-mi>' + ic(muted ? 'mute' : 'vol') + '</span></button>' +
      '<button class="cbtn" data-c="help" aria-label="' + t('help') + '" title="' + t('help') + '">' + ic('help') + '</button>' +
      '<button class="cbtn" data-c="fs" aria-label="' + t('fullscreen') + '" title="' + t('fullscreen') + '"><span data-fi>' + ic('expand') + '</span></button>';
  }
  // thanh thu gọn ở mép trái (điện thoại xoay ngang, toàn màn hình, Siêu phẩm): khung game được trọn màn hình
  function miniBar(g, muted, cls, withPause) {
    return '<div class="prem-bar ' + cls + '" role="toolbar" aria-label="' + esc(G.gName(g)) + '"><button class="cbtn pb-t" data-c="menu" aria-label="' + t('menu') + '" aria-expanded="false">' + ic('dots') + '</button>' +
      '<a class="cbtn pb-x" href="#/" aria-label="' + t('exit') + '" title="' + t('exit') + '">' + ic('x') + '</a>' + barBtns(muted, withPause, g) + '</div>';
  }
  function bindBar(bar, slug, stage) {
    var barT = 0, grip = bar.classList.contains('prem-bar'), peekT = 0;
    function close() { if (!grip) return; bar.classList.remove('open'); var t0 = bar.querySelector('.pb-t'); if (t0) t0.setAttribute('aria-expanded', 'false'); arm(); }
    // [w20] tay nắm mép trái tự thu thành một vạch sáng mảnh sau ~2.6 s (không che nút/cần điều khiển của game);
    // chạm vạch (vùng chạm 20 px sát mép) → mở luôn menu; chuột rê vào → hiện lại; lớp phủ của Hub đang mở → ẩn hẳn
    function arm() { if (!grip) return; clearTimeout(peekT); bar.classList.remove('peek'); peekT = setTimeout(function () { if (bar.isConnected && !bar.classList.contains('open') && !bar.matches(':focus-within')) bar.classList.add('peek'); }, 2600); }
    function openMenu() { var b = bar.querySelector('.pb-t'); clearTimeout(peekT); bar.classList.remove('peek'); bar.classList.add('open'); if (b) b.setAttribute('aria-expanded', 'true'); clearTimeout(barT); barT = setTimeout(close, 5000); }
    if (grip) {
      bar._arm = arm; arm();
      bar.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { clearTimeout(peekT); bar.classList.remove('peek'); } });
      bar.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !bar.classList.contains('open')) arm(); });
      bar.addEventListener('focusout', function () { setTimeout(function () { if (!bar.matches(':focus-within') && !bar.classList.contains('open')) arm(); }, 0); });
    }
    bar.addEventListener('click', function (e) {
      if (grip && bar.classList.contains('peek')) { e.preventDefault(); openMenu(); return; }
      var b = e.target.closest('[data-c]'); if (!b) return;
      var c = b.dataset.c;
      clearTimeout(barT);
      if (c === 'menu') { if (bar.classList.contains('open')) close(); else openMenu(); return; }
      if (c === 'more') { popOpen(bar, b.getAttribute('aria-expanded') !== 'true'); return; }
      popOpen(bar, false);
      if (c === 'info') { var inf = $('#info'); G.unpin(); ensureInfo(G.by()[slug]); if (inf) inf.scrollIntoView({ behavior: G.smooth(), block: 'start' }); return; }
      if (c === 'pause') G.send('toggle-pause');
      else if (c === 'restart') G.send('restart');
      else if (c === 'help') G.send('help');
      else if (c === 'race') G.send('race');
      else if (c === 'mute') toggleMute(slug);
      else if (c === 'fs') toggleFs(stage);
      else if (c === 'fav') { var on = G.toggleFav(slug); syncFav(on); G.toast(t(on ? 'favAdded' : 'favRemoved')); }
      close();
      G.focusFrame();
    });
  }
  // menu "⋯" của thanh điều khiển trên điện thoại (chơi lại, hướng dẫn, yêu thích, chi tiết)
  function popOpen(bar, o) { var p = bar.querySelector('.cb-pop'), b = bar.querySelector('[data-c="more"]'); if (!p) return; p.hidden = !o; b.setAttribute('aria-expanded', o); }
  document.addEventListener('click', function (e) { var p = $('.cb-pop:not([hidden])'); if (p && !e.target.closest('.cb-more')) popOpen(p.closest('.ctrlbar'), false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var p = $('.cb-pop:not([hidden])'); if (p) { popOpen(p.closest('.ctrlbar'), false); var b = $('.ctrlbar [data-c="more"]'); if (b) b.focus(); } } });
  function syncFav(on) {
    document.querySelectorAll('[data-c="fav"], [data-fav]').forEach(function (b) { b.setAttribute('aria-pressed', on); });
    var fl = $('[data-fav] .lbl'); if (fl) fl.textContent = on ? t('unfav') : t('fav');
  }
  function syncMute(m) {
    document.querySelectorAll('[data-c="mute"]').forEach(function (b) { b.setAttribute('aria-pressed', !!m); b.querySelector('[data-mi]').innerHTML = ic(m ? 'mute' : 'vol'); });
  }
  function toggleMute(slug) {
    var m = Core.settings().muted; m[slug] = !m[slug]; Core.setSettings({ muted: m });
    syncMute(m[slug]);
    G.send('settings');
  }
  // [w39] iPad: chụm/chạm đúp lúc đang chơi phóng to cả trang (game to ra, lệch khỏi màn hình). Khi có khung game: khoá phóng to
  // (viewport + chặn cử chỉ), lỡ bị phóng to (cử chỉ bắt đầu ở viền/thanh điều khiển) thì tự trả về 100 %. Rời game → mở lại phóng to.
  var vpm = document.querySelector('meta[name=viewport]'), vpBase = vpm ? vpm.getAttribute('content') : '', vpOn = false;
  function gameOpen() { var f = G.frame && G.frame(); return !!(f && f.isConnected); }
  function vpLock(on) { if (!vpm || on === vpOn) return; vpOn = on; vpm.setAttribute('content', on ? vpBase + ', minimum-scale=1, maximum-scale=1, user-scalable=no' : vpBase); }
  function vpSync() { vpLock(gameOpen()); }
  ['gesturestart', 'gesturechange'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (gameOpen() && e.cancelable !== false) e.preventDefault(); }, { passive: false }); });
  document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1 && e.cancelable && gameOpen()) e.preventDefault(); }, { passive: false });
  window.addEventListener('hashchange', function () { setTimeout(vpSync, 0); setTimeout(vpSync, 600); });
  // [w40-ios] trước đây ghi lại thẻ viewport ở MỖI sự kiện resize của visualViewport (≈ mỗi khung hình trong lúc Safari đang chạy hiệu ứng
  // phóng to) → hai bên giành nhau: phóng – kéo về – phóng… = trang "nhảy nhảy giật giật rồi trở lại liên tục". Giờ đợi tỉ lệ đứng yên
  // (không còn resize 160 ms, không còn ngón tay trên màn hình) rồi mới trả về 100 % đúng MỘT lần. Gốc rễ (chạm đúp phóng to) đã chặn
  // bằng touch-action trên mọi phần tử (app.css, hub.css) – đây chỉ là lưới an toàn.
  var unzT = 0, fingers = 0;
  ['touchstart', 'touchend', 'touchcancel'].forEach(function (ev) { document.addEventListener(ev, function (e) { fingers = e.touches ? e.touches.length : 0; }, { passive: true, capture: true }); });
  function unzoom() {
    unzT = 0;
    if (!gameOpen() || !(visualViewport.scale > 1.01) || !vpm) return;
    if (fingers) { unzT = setTimeout(unzoom, 160); return; }
    var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    vpOn = false; vpm.setAttribute('content', vpBase + ', maximum-scale=1.0001'); setTimeout(function () { vpLock(gameOpen()); }, 60);
  }
  if (window.visualViewport) visualViewport.addEventListener('resize', function () {
    if (!gameOpen() || !(visualViewport.scale > 1.01) || !vpm) return;
    clearTimeout(unzT); unzT = setTimeout(unzoom, 160);
  });
  function newFrame(g, q) {
    setTimeout(vpSync, 0);
    var f = document.createElement('iframe');
    f.title = G.gName(g);
    f.setAttribute('allow', 'fullscreen; gamepad; autoplay');
    f.src = 'games/' + g.slug + '/index.html' + (q != null ? q : G.netq ? G.netq(g.slug) : '');
    G.frame(f);
    return f;
  }
  // màn chờ tải: ảnh game, tên, thanh chạy, mẹo điều khiển
  function loader(g) {
    var how = (g.touch && G.coarse()) ? ic('touch') + L('Chạm để chơi', 'Tap to play') : g.keyboard ? ic('keyboard') + L('Chơi bằng bàn phím', 'Keyboard ready') : ic('touch') + L('Chuột hoặc chạm', 'Mouse or touch');
    return '<div class="loading" id="ld"><span class="ld-art"><img src="' + G.art(g) + '" alt="" width="320" height="240" style="view-transition-name:gart"></span><b>' + esc(G.gName(g)) + '</b>' +
      '<span class="ld-bar"><i></i></span><small>' + t('gameLoading') + '</small><span class="ld-tip">' + how + (g.gamepad ? '<span class="ld-pad">' + ic('pad') + '</span>' : '') + '</span></div>';
  }
  function hideLoader() { var l = $('#ld'); if (!l || l.classList.contains('out')) return; l.classList.add('out'); setTimeout(function () { if (l.parentNode) l.remove(); }, rm() ? 0 : 420); }

  // ---------- trang game thường: chơi ngay, chi tiết bên dưới ----------
  function render(g) {
    if (g.premium) return renderPremium(g);
    var slug = g.slug;
    var muted = !!Core.settings().muted[slug], fav = G.isFav(slug);
    var best = Core.best(slug, g.cardMode || '_best');
    var main = vw();
    main.innerHTML =
      '<div class="game-page" style="--hue:' + G.hueOf(g) + '"><span class="gp-amb" aria-hidden="true"><img src="' + G.art(g) + '" alt="" width="320" height="240"></span><div class="ctrlbar" role="toolbar" aria-label="' + esc(G.gName(g)) + '">' +
      '<a class="cbtn back" href="#/" aria-label="' + t('exit') + '">' + ic('left') + '<span class="lbl">' + t('exit') + '</span></a>' +
      '<div class="cb-id"><img src="' + G.art(g) + '" alt="" width="36" height="27"><span><h1>' + esc(G.gName(g)) + '</h1><small>' + esc(G.catName(g.cat)) + ' · ' + esc(G.durTxt(g)) +
      (best != null ? ' · <b class="cb-best">' + ic('trophy') + esc(G.fmtScore(g, best, g.cardMode)) + '</b>' : '') + '</small></span></div>' +
      raceBtn(g, true) +
      '<button class="cbtn" data-c="pause" aria-label="' + t('pause') + '" title="' + t('pause') + ' (P)"><span data-pi>' + ic('pause') + '</span><span class="lbl" data-pl>' + t('pause') + '</span></button>' +
      '<button class="cbtn" data-c="restart" aria-label="' + t('restart') + '" title="' + t('restart') + ' (R)">' + ic('restart') + '<span class="lbl">' + t('restart') + '</span></button>' +
      '<button class="cbtn" data-c="mute" aria-pressed="' + muted + '" aria-label="' + t('sound') + '" title="' + t('sound') + '"><span data-mi>' + ic(muted ? 'mute' : 'vol') + '</span><span class="lbl">' + t('sound') + '</span></button>' +
      '<button class="cbtn" data-c="help" aria-label="' + t('help') + '" title="' + t('help') + '">' + ic('help') + '<span class="lbl">' + t('help') + '</span></button>' +
      '<button class="cbtn fav" data-c="fav" aria-pressed="' + fav + '" aria-label="' + t('fav') + '" title="' + t('fav') + '">' + ic('heart') + '</button>' +
      '<span class="cb-more"><button class="cbtn" data-c="more" aria-haspopup="true" aria-expanded="false" aria-label="' + t('more') + '">' + ic('dots') + '</button><span class="cb-pop" hidden>' +
      '<button class="cbtn" data-c="restart">' + ic('restart') + t('restart') + '</button><button class="cbtn" data-c="help">' + ic('help') + t('help') + '</button>' +
      '<button class="cbtn fav" data-c="fav" aria-pressed="' + fav + '">' + ic('heart') + t('fav') + '</button><button class="cbtn" data-c="info">' + ic('info') + t('details') + '</button></span></span>' +
      '<span class="cb-sep"></span>' +
      '<button class="cbtn" data-c="fs" aria-label="' + t('fullscreen') + '" title="' + t('fullscreen') + ' (F)"><span data-fi>' + ic('expand') + '</span><span class="lbl">' + t('fullscreen') + '</span></button>' +
      '</div>' +
      '<div class="stage' + (g.orientation === 'landscape' ? ' landscape' : '') + '" id="stage">' + loader(g) + miniBar(g, muted, 'mini', true) + '</div>' +
      '<button class="gp-down" data-c="info" aria-label="' + t('details') + '">' + ic('info') + '<span>' + L('Cách chơi, thành tích & bảng điểm', 'How to play, achievements & scores') + '</span>' + ic('right', 'gp-dn') + '</button>' +
      '<div class="wrap"><div class="gd gd-off" id="info">' + skel() + '</div></div></div>';
    var stage = $('#stage');
    var frameEl = newFrame(g);
    var loadTimer = setTimeout(function () {
      var l = $('#ld');
      if (!navigator.onLine && l) l.innerHTML = ic('wifi') + '<div style="text-align:center">' + t('loadErr') + '<br><br><button class="btn" id="retry">' + ic('restart') + t('tryAgain') + '</button></div>';
      var rr = $('#retry'); if (rr) rr.onclick = function () { render(g); };
    }, 8000);
    frameEl.onload = function () {
      clearTimeout(loadTimer);
      if (G.frame() !== frameEl || G.cur() !== slug) return; // đã rời trang (khung cũ đang được gỡ)
      G.pushGuard(); hideLoader(); G.pinTop(1500); G.focusFrame(); safeArea(); lazyInfo(g, 900);
    };
    stage.insertBefore(frameEl, stage.firstChild);
    stage.style.touchAction = 'pan-x pan-y'; // viền/thanh của khung game: cuộn được, không chạm đúp/chụm phóng to
    bindBar(main.querySelector('.ctrlbar'), slug, stage);
    bindBar(stage.querySelector('.prem-bar'), slug, stage);
    main.querySelector('.gp-down').onclick = function () { var inf = $('#info'); G.unpin(); ensureInfo(g); if (inf) inf.scrollIntoView({ behavior: G.smooth(), block: 'start' }); };
    // [w16-perf] phần chi tiết bên dưới (cách chơi, thành tích, bảng điểm…) vẽ sau khi game đã tải và trình duyệt rảnh,
    // hoặc ngay khi người chơi cuộn/bấm tới – không tranh CPU với lúc game đang khởi động
    lazyInfo(g, 6000);
    G.pinTop(); imm();
  }
  function skel() { return '<div class="gd-sk"><i></i><i></i><i></i></div>'; }

  // ---------- Siêu phẩm: màn chờ điện ảnh rồi vào toàn màn hình ----------
  function renderPremium(g) {
    var slug = g.slug;
    var muted = !!Core.settings().muted[slug];
    var best = Core.best(slug, g.cardMode || '_best'), save = G.hasSave(slug), st = G.gStat(slug) || {};
    var got = G.achGot(slug), n = g.achN || 0;
    // iPhone không có Fullscreen API: trang Siêu phẩm vốn đã phủ trọn màn hình nên chỉ cần một nút "Chơi ngay"
    var canFs = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    var stats = (st.plays || best != null || got) ? '<div class="ps-stats" aria-label="' + t('yourRecords') + '">' +
      (best != null ? '<span class="pss gold">' + ic('trophy') + '<b>' + esc(G.fmtScore(g, best, g.cardMode)) + '</b><small>' + t('best') + '</small></span>' : '') +
      '<span class="pss">' + ic('play') + '<b>' + (st.plays || 0) + '</b><small>' + t('playsN') + '</small></span>' +
      (st.time ? '<span class="pss">' + ic('clock') + '<b>' + esc(G.fmtDur(st.time)) + '</b><small>' + t('timePlayed') + '</small></span>' : '') +
      (n ? '<span class="pss pss-ach">' + ic('medal') + '<b>' + got + '/' + n + '</b><small>' + t('achievements') + '</small><i class="pss-bar"><i style="width:' + Math.round(got * 100 / n) + '%"></i></i></span>' : '') + '</div>' : '';
    var ori = g.orientation === 'landscape' ? '<span class="ps-ori">' + rotIc() + L('Chơi ngang đẹp nhất – trên điện thoại game tự xoay', 'Best in landscape – rotates itself on phones') + '</span>' : '';
    var main = vw();
    main.innerHTML = '<div class="prem-page' + (g.orientation === 'landscape' ? ' landscape' : '') + '" id="stage" style="--pc:' + esc(g.accent || '#8f7dff') + '">' +
      '<div class="ps' + (g.keyart ? '' : ' svg') + '" id="ps"><img class="ps-bg" src="' + G.art(g, true) + '"' + G.artSet(g) + ' sizes="100vw" alt="" width="1280" height="720" fetchpriority="high" style="view-transition-name:gart">' +
      '<span class="ps-vig" aria-hidden="true"></span><span class="ps-grain" aria-hidden="true"></span>' +
      '<div class="ps-top"><a class="ps-back" href="#/">' + ic('left') + t('backHome') + '</a><span class="logo">' + G.logoDuo(30) + '<span>Game<b>Game</b></span></span></div>' +
      '<div class="ps-box"><img class="ps-cover" src="' + G.cover(g) + '" alt="" width="320" height="240">' +
      '<div class="ps-text"><span class="pc-tag">' + ic('gem') + t('premTag') + '</span><h1>' + esc(G.gName(g)) + '</h1><p>' + esc(I.pick(g, 'tagline') || '') + '</p>' +
      '<div class="ps-meta">' + G.premMeta(g) + (n && !stats ? '<span>' + ic('trophy') + got + '/' + n + ' ' + t('ofAch') + '</span>' : '') + '</div>' + stats +
      '<div class="ps-actions"><button class="btn light ps-go" id="psFs">' + ic(save || !canFs ? 'play' : 'expand') + '<span>' + (save ? t('playing') : canFs ? t('playFs') : t('playHere')) + '</span></button>' + (canFs ? '<button class="btn glass" id="psWin">' + ic('play') + t('playWin') + '</button>' : '') +
      '<button class="btn glass" id="psInfo">' + ic('info') + t('details') + '</button></div>' + ori +
      (canFs ? '<span class="ps-hint">' + t('fsHint') + '</span>' : '') + '</div></div>' +
      '<div class="ps-load" aria-hidden="true"><span class="ld-bar"><i></i></span><small>' + t('gameLoading') + '</small></div></div>' +
      miniBar(g, muted, '', false).replace('class="prem-bar ', 'hidden class="prem-bar ') + '</div>';
    var stage = $('#stage'), bar = stage.querySelector('.prem-bar');
    // [w30-perf] trong lúc màn giới thiệu đang hiện: service worker tải sẵn toàn bộ file của game (bấm Chơi là mở từ bộ nhớ)
    try { var swc = navigator.serviceWorker && navigator.serviceWorker.controller; if (swc && !(navigator.connection && navigator.connection.saveData)) swc.postMessage({ type: 'WARM_ALL', slug: slug }); } catch (e) { /* */ }
    // [w23] link mời chơi online (#/g/<game>?room=MÃ): bỏ qua màn chờ, vào thẳng sảnh chờ của phòng
    var nq = G.netq ? G.netq(slug) : '', invite = /(?:^|[?&])room=/.test(nq);
    function start(fs) {
      if (fs) toggleFs(stage);
      var sh = $('#sheet'); if (sh) sh.remove();
      var ps = $('#ps');
      bar.hidden = false; if (bar._arm) bar._arm();
      var frameEl = newFrame(g, nq); nq = G.netq ? G.netq(slug) : '';
      // màn chờ ở lại làm lớp chuyển cảnh (mờ dần khi game sẵn sàng), không chặn chạm/nhấp vào game
      function done() { if (!ps || !ps.parentNode) return; ps.classList.add('gone'); setTimeout(function () { if (ps.parentNode) ps.remove(); }, rm() ? 0 : 520); }
      if (ps) { ps.classList.add('starting'); setTimeout(done, 4000); }
      frameEl.onload = function () { if (G.frame() !== frameEl || G.cur() !== slug) return; G.pushGuard(); G.focusFrame(); safeArea(); setTimeout(done, rm() ? 0 : 250); };
      stage.insertBefore(frameEl, ps || bar);
    }
    $('#psFs').onclick = function () { start(true); };
    if (canFs) $('#psWin').onclick = function () { start(false); };
    $('#psInfo').onclick = function () { openSheet(g, stage, start); };
    bindBar(bar, slug, stage);
    G.pinTop(); imm();
    if (invite) setTimeout(function () { if (G.cur() === slug && !G.frame()) start(false); }, 0);
  }
  function rotIc() { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="8" width="17" height="10" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8 4.5a6 6 0 0 1 8 0m0 0-.3-2.4m.3 2.4-2.4.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
  // bảng chi tiết (giới thiệu, điều khiển, thành tích, kỷ lục) trượt lên trên màn chờ Siêu phẩm
  function openSheet(g, stage, start) {
    if (G.cur() !== g.slug || $('#sheet')) return;
    var prev = document.activeElement;
    var sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'sheet';
    sh.innerHTML = '<div class="sh-in" role="dialog" aria-modal="true" aria-label="' + esc(G.gName(g)) + '" tabindex="-1"><div class="sh-top"><b>' + esc(G.gName(g)) + '</b><button class="btn light sm" data-shplay>' + ic('play') + t('playHere') + '</button><button class="cbtn sh-x" data-shx aria-label="' + t('close') + '">' + ic('x') + '</button></div><div class="gd in-sheet" id="info">' + skel() + '</div></div>';
    stage.appendChild(sh);
    var box = sh.firstChild;
    function close() { sh.classList.remove('on'); document.removeEventListener('keydown', key); setTimeout(function () { sh.remove(); }, rm() ? 0 : 300); if (prev && prev.focus) prev.focus(); }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key);
    sh.addEventListener('click', function (e) { if (e.target === sh || e.target.closest('[data-shx]')) close(); else if (e.target.closest('[data-shplay]') || e.target.closest('[data-play]')) { document.removeEventListener('keydown', key); start(false); } });
    info(g);
    requestAnimationFrame(function () { sh.classList.add('on'); box.focus({ preventScroll: true }); });
  }

  // ---------- toàn màn hình ----------
  function fsIcons(on) { document.querySelectorAll('[data-fi]').forEach(function (fi) { fi.innerHTML = ic(on ? 'shrink' : 'expand'); }); G.send('fsstate', on); imm(); }
  function fsNow() { var st = $('#stage'); return !!(document.fullscreenElement || document.webkitFullscreenElement || (st && st.classList.contains('fs'))); }
  // [w28] chế độ đắm chìm (Siêu phẩm, toàn màn hình thật/giả lập, điện thoại xoay ngang, game ngang khi dựng đứng): nền trang + thanh trạng thái
  // (theme-color, theme-boot.js đọc --gp-bg) cùng màu nền tối của game → không còn dải trắng ở tai thỏ / thanh trạng thái iPhone
  var mqL = matchMedia('(max-height: 520px) and (orientation: landscape)'), mqP = matchMedia('(orientation: portrait) and (max-width: 760px)');
  function imm() {
    var st = $('#stage'), r = document.documentElement;
    var on = !!(G.cur() && st && (document.body.classList.contains('in-prem') || fsNow() || mqL.matches || (st.classList.contains('landscape') && mqP.matches)));
    if (on) r.style.setProperty('--gp-bg', (st.classList.contains('prem-page') ? '#07070e' : st.dataset.gbg) || '#000');
    if (r.classList.contains('gp-imm') !== on) r.classList.toggle('gp-imm', on);
  }
  [mqL, mqP].forEach(function (m) { try { m.addEventListener('change', imm); } catch (e) { /* */ } });
  document.addEventListener('fullscreenchange', function () {
    var on = !!document.fullscreenElement; fsIcons(on);
    if (!on) try { screen.orientation.unlock(); } catch (e) { /* */ }
    setTimeout(safeArea, 120);
  });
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
  function lockOri() { var g = G.by()[G.cur()]; try { if (g && g.orientation === 'landscape' && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () { /* */ }); } catch (e) { /* */ } }
  function fakeFs(stage) {
    if (stage.classList.contains('prem-page')) return;
    var on = !stage.classList.contains('fs');
    stage.classList.toggle('fs', on); fsIcons(on);
    document.documentElement.classList.toggle('gp-fake-fs', on);
    G.send('fsstate', on); imm();
    if (on) { scrollTo(0, 0); fsHint(stage); }
    setTimeout(safeArea, 60);
  }
  // gợi ý một lần khi vào lớp toàn màn hình giả lập (iPhone): nút thoát nằm ở mép trái
  function fsHint(stage) {
    if (Core.get('fsHint', 0)) return; Core.set('fsHint', 1);
    var h = document.createElement('div'); h.className = 'gp-fshint' + (stage.classList.contains('hub-menu') ? ' mb' : ''); h.innerHTML = '<span>' + (stage.classList.contains('hub-menu') ? L('Bấm nút ☰ trong game để mở menu, thu nhỏ hoặc thoát', 'Tap the ☰ button in the game for the menu, exit full screen or quit') : L('Chạm vạch sáng ở mép trái để mở menu / thoát', 'Tap the glowing line on the left edge for the menu / exit')) + '</span>';
    stage.appendChild(h); setTimeout(function () { h.classList.add('out'); setTimeout(function () { h.remove(); }, 400); }, 3200);
  }
  // vùng tai thỏ / thanh home: gửi cho game chạy tràn viền (Siêu phẩm) để game tự chừa chỗ cho nút bấm (Hub.safe, biến CSS --hub-sa-*)
  var saProbe = null, saT = 0, GRIP_W = 14;
  function safeArea() {
    var f = G.frame();
    if (!f || !f.contentWindow) return;
    if (!saProbe) { saProbe = document.createElement('i'); saProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(saProbe); }
    var cs = getComputedStyle(saProbe), full = document.body.classList.contains('in-prem');
    var v = function (k) { return full ? Math.round(parseFloat(cs['padding' + k]) || 0) : 0; };
    // [w20] tay nắm mép trái đang hiện (điện thoại ngang, toàn màn hình, Siêu phẩm) → báo thêm bề rộng vạch của nó vào lề trái
    var bar = document.querySelector('#stage .prem-bar'), grip = bar && !bar.hidden && getComputedStyle(bar).display !== 'none' ? GRIP_W : 0;
    try { f.contentWindow.postMessage({ hub: 1, cmd: 'safe', data: { t: v('Top'), r: v('Right'), b: v('Bottom'), l: v('Left') + grip } }, location.origin); } catch (e) { /* */ }
  }
  window.addEventListener('resize', function () { clearTimeout(saT); saT = setTimeout(safeArea, 200); });
  // phím tắt F: bật/tắt toàn màn hình (khi đang ở trang game, không gõ chữ)
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'f' && e.key !== 'F' || e.ctrlKey || e.metaKey || e.altKey || !G.cur()) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    var st = $('#stage'); if (st && !st.classList.contains('prem-page')) toggleFs(st);
  });

  // ---------- game tương tự (thẻ "Có thể bạn thích") ----------
  function similar(g, n) {
    var GAMES = G.games().filter(function (x) { return !x.hidden && x.slug !== g.slug; });
    var same = GAMES.filter(function (x) { return G.inCat(x, g.cat); });
    if (same.length < n) same = same.concat(GAMES.filter(function (x) { return same.indexOf(x) < 0; }).slice(0, n - same.length));
    var off = same.length ? Core.hashStr(g.slug + Core.dayKey()) % same.length : 0; // xoay vòng theo ngày
    return same.slice(off).concat(same.slice(0, off)).slice(0, n);
  }

  // ---------- tin nhắn từ Hub (trong khung game) ----------
  function msg(d) {
    if (d.type === 'fs') { var st = $('#stage'); if (st) toggleFs(st); return; }
    if (d.slug !== G.cur()) return;
    var g = G.by()[d.slug];
    if (d.type === 'swipeback') { history.back(); return; }
    if (d.type === 'ready') hideLoader();
    else if (d.type === 'pausestate') {
      document.querySelectorAll('[data-pi]').forEach(function (pi) { pi.innerHTML = ic(d.data ? 'play' : 'pause'); });
      var pl = $('[data-pl]'); if (pl) pl.textContent = d.data ? t('resume') : t('pause');
    }
    else if (d.type === 'menu') { var sm = $('#stage'); if (sm && !sm.classList.contains('hub-menu')) { sm.classList.add('hub-menu'); safeArea(); } G.send('fsstate', fsNow()); imm(); }
    else if (d.type === 'bg') { var sb = $('#stage'); if (sb && d.data) { sb.dataset.gbg = d.data; sb.style.setProperty('--gbg', d.data); imm(); } }
    else if (d.type === 'ov') { var stg = $('#stage'); if (stg) stg.classList.toggle('hub-ov-on', !!d.data); }
    else if (d.type === 'mute') syncMute(!!Core.settings().muted[d.slug]);
    else if (d.type === 'gameover' || d.type === 'unlock' || d.type === 'score') { var bx = $('#info'); if (g && bx && bx.dataset.done) { bx.dataset.dirty = 1; clearTimeout(msg.t); msg.t = setTimeout(function () { if (G.cur() === g.slug) infoIfSeen(g); }, 600); } }
  }

  // ---------- sơ đồ điều khiển: bàn phím thu nhỏ + chuột + cử chỉ cảm ứng ----------
  var KEY = /^(Space|Enter|Esc|Shift|Ctrl|Alt|Tab|Backspace|Del|Home|End|PgUp|PgDn|[A-Z0-9]|F\d{1,2}|[←→↑↓]|\[|\]|[+\-]|[1-9][–-][1-9])$/;
  function kbd(k) { return '<span class="kbd' + (k.length > 2 ? ' w' : '') + '">' + esc(k) + '</span>'; }
  function ctlText(s) { return esc(s).replace(/(^|[\s(\/,:])((?:Space|Enter|Esc|Shift|Ctrl|Tab|WASD|[A-Z0-9]|[←→↑↓])(?=[\s),\/.:]|$))/g, '$1<span class="kbd">$2</span>'); }
  // một dòng điều khiển → [cụm phím vẽ, việc làm]; không tách được thì trả null (hiện cả câu, phím vẫn được tô)
  function ctlSplit(line) {
    var tk = line.trim().split(/\s+/), keys = [], i = 0;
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
  // các phím được nhắc tới trong mô tả điều khiển (cả tiếng Việt lẫn tiếng Anh để chắc chắn)
  function usedKeys(txt) {
    var u = {}, m;
    if (/mũi tên|arrow/i.test(txt)) ['up', 'down', 'left', 'right'].forEach(function (k) { u[k] = 1; });
    if (/←/.test(txt)) u.left = 1; if (/→/.test(txt)) u.right = 1; if (/↑/.test(txt)) u.up = 1; if (/↓/.test(txt)) u.down = 1;
    if (/WASD/.test(txt)) 'WASD'.split('').forEach(function (k) { u[k] = 1; });
    var re = /(^|[\s(\/,:·])([A-Z0-9])(?=[\s),\/.:·]|$)/g;
    while ((m = re.exec(txt))) u[m[2]] = 1;
    var rg = /([1-9])\s?[–-]\s?([1-9])/g;
    while ((m = rg.exec(txt))) for (var k = +m[1]; k <= +m[2]; k++) u[String(k)] = 1;
    [['Space', /\bspace\b|phím cách|dấu cách/i], ['Enter', /\benter\b/i], ['Shift', /\bshift\b/i], ['Esc', /\besc(ape)?\b/i], ['Tab', /\btab\b/i], ['Bksp', /backspace|delete|\bdel\b/i], ['Ctrl', /\bctrl\b/i], ['Alt', /\balt\b/i]]
      .forEach(function (p) { if (p[1].test(txt)) u[p[0]] = 1; });
    if (/chuột trái|left[- ]click|left mouse|nhấp chuột|click chuột|\bclick\b/i.test(txt)) u.ml = 1;
    if (/chuột phải|right[- ]click|right mouse/i.test(txt)) u.mr = 1;
    if (/con lăn|wheel|scroll/i.test(txt)) u.mw = 1;
    if (/chuột|mouse/i.test(txt) && !u.mr && !u.mw) u.ml = 1;
    return u;
  }
  function keyboardMap(u) {
    var rows = [['Esc', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Bksp'], ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'], ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Enter'], ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M'], ['Ctrl', 'Alt', 'Space']];
    var n = 0;
    var kb = rows.map(function (r, ri) {
      return '<span class="km-r km-r' + ri + '">' + r.map(function (k) { var on = !!u[k]; if (on) n++; return '<i class="km-k' + (k.length > 1 ? ' km-' + k.toLowerCase() : '') + (on ? ' on' : '') + '">' + (k === 'Bksp' ? '⌫' : k === 'Space' ? '' : esc(k)) + '</i>'; }).join('') + '</span>';
    }).join('');
    var ar = ['up', 'left', 'down', 'right'].map(function (k) { if (u[k]) n++; return '<i class="km-k km-' + k + (u[k] ? ' on' : '') + '">' + { up: '↑', down: '↓', left: '←', right: '→' }[k] + '</i>'; }).join('');
    var mouse = u.ml || u.mr || u.mw ? '<svg class="km-mouse" viewBox="0 0 40 60" aria-hidden="true"><rect x="3" y="3" width="34" height="54" rx="17" class="mb"/><path d="M20 3v20M3 23h34" class="ml"/>' +
      '<path d="M20 3a17 17 0 0 0-17 17v3h17z" class="mk' + (u.ml ? ' on' : '') + '"/><path d="M20 3a17 17 0 0 1 17 17v3H20z" class="mk' + (u.mr ? ' on' : '') + '"/><rect x="17.5" y="9" width="5" height="9" rx="2.5" class="mw' + (u.mw ? ' on' : '') + '"/></svg>' : '';
    if (!n && !mouse) return '';
    return '<div class="km" aria-hidden="true"><span class="km-main">' + kb + '</span><span class="km-ar">' + ar + '</span>' + mouse + '</div>';
  }
  var GEST = {
    tap: [/chạm|bấm|nhấn|tap|touch|click/i, '<circle cx="24" cy="24" r="5" class="gf"/><circle cx="24" cy="24" r="11" class="gr"/><circle cx="24" cy="24" r="17" class="gr g2"/>', ['Chạm', 'Tap']],
    swipe: [/vuốt|swipe|flick/i, '<path d="M8 24h28" class="gt"/><path d="m31 18 6 6-6 6" class="gl"/><circle cx="12" cy="24" r="5" class="gf gm"/>', ['Vuốt', 'Swipe']],
    hold: [/giữ|hold|nhấn lâu|long press/i, '<circle cx="24" cy="24" r="6" class="gf"/><circle cx="24" cy="24" r="15" class="gb"/><circle cx="24" cy="24" r="15" class="gp" pathLength="100"/>', ['Giữ', 'Hold']],
    drag: [/kéo|drag|di ngón|slide/i, '<rect x="30" y="8" width="11" height="11" rx="3" class="gl"/><path d="M12 36C16 20 24 16 32 14" class="gt"/><circle cx="12" cy="36" r="5" class="gf gd2"/>', ['Kéo thả', 'Drag']],
    pad: [/nút ảo|cần ảo|nút điều khiển|nút ◀|◀|▲|on-screen|joystick|d-pad|thumbstick|buttons? on/i, '<path d="M19 6h10v13h13v10H29v13H19V29H6V19h13z" class="gl"/><circle cx="24" cy="24" r="3" class="gf"/>', ['Nút ảo', 'On-screen pad']]
  };
  function gestures(txt) {
    var out = '';
    ['tap', 'swipe', 'hold', 'drag', 'pad'].forEach(function (k) { var x = GEST[k]; if (x[0].test(txt)) out += '<span class="gz gz-' + k + '"><svg viewBox="0 0 48 48" aria-hidden="true">' + x[1] + '</svg><b>' + L(x[2][0], x[2][1]) + '</b></span>'; });
    return out ? '<div class="gzs">' + out + '</div>' : '';
  }
  // đoạn hướng dẫn: tách đoạn, dòng "Nhãn: nội dung" in đậm nhãn
  function helpHtml(help) {
    var paras = String(help || '').split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean);
    return paras.map(function (p, i) {
      var lines = p.split('\n').map(function (l) {
        var m = /^([^:.!?]{2,28}):\s+(.+)$/.exec(l.trim());
        return m ? '<span class="hl"><b>' + esc(m[1]) + '</b> ' + esc(m[2]) + '</span>' : '<span class="hl">' + esc(l) + '</span>';
      }).join('');
      return '<div class="gd-step' + (i === 0 ? ' first' : '') + '"><span class="gd-n">' + (i + 1) + '</span><p>' + lines + '</p></div>';
    }).join('');
  }

  // ---------- trang chi tiết: đầu trang điện ảnh + cách chơi, điều khiển, chế độ, thành tích, bảng điểm, game tương tự ----------
  function ph(icn, title, extra, id) { return '<h2' + (id ? ' id="' + id + '"' : '') + '><span class="ph-i">' + ic(icn) + '</span><span class="ph-t">' + title + '</span>' + (extra || '') + '</h2>'; }
  function tile(icn, v, l, cls) { return '<div class="gd-st' + (cls ? ' ' + cls : '') + '"><span class="gd-si">' + ic(icn) + '</span><b>' + v + '</b><small>' + l + '</small></div>'; }
  function achHtml(a, when) {
    return '<div class="gd-a' + (when ? ' got' : '') + '"><span class="gd-ai" aria-hidden="true">' + esc(a.icon || '🏅') + (when ? '<i class="ok">' + ic('check') + '</i>' : '<i class="lk">' + ic('lock') + '</i>') + '</span><div><b>' + esc(I.pick(a, 'name')) + '</b><small>' +
      esc(I.pick(a, 'desc')) + '</small>' + (when ? '<em>' + t('unlockedOn', { d: G.fmtDate(when) }) + '</em>' : '') + '</div></div>';
  }
  function podium(g, list, mode, me) {
    if (!list.length) return '<div class="gd-empty"><span class="es-i">' + ic('trophy') + '</span><span>' + t('noScores') + '</span><button class="btn sm" data-play>' + ic('play') + t('playNow') + '</button></div>';
    var top = list.slice(0, 3), rest = list.slice(3);
    var order = top.length === 3 ? [1, 0, 2] : top.length === 2 ? [1, 0] : [0];
    var pd = '<div class="gd-pod n' + top.length + '">' + order.map(function (i) {
      var s = top[i];
      return '<div class="pod p' + (i + 1) + (me && s.n === me ? ' me' : '') + '"><span class="pod-m">' + (i + 1) + '</span><b class="pod-s">' + esc(G.fmtScore(g, s.s, mode)) + '</b><span class="pod-n">' + esc(s.n || '—') + '</span><small>' + G.fmtDate(s.d) + '</small><i class="pod-b"></i></div>';
    }).join('') + '</div>';
    return pd + (rest.length ? '<ol class="gd-lb" start="4">' + rest.map(function (s, k) {
      return '<li' + (me && s.n === me ? ' class="me"' : '') + '><span class="rk">' + (k + 4) + '</span><span class="nm">' + esc(s.n || '—') + '</span><b>' + esc(G.fmtScore(g, s.s, mode)) + '</b><small>' + G.fmtDate(s.d) + '</small></li>';
    }).join('') + '</ol>' : '');
  }
  // [w16-perf] vẽ phần chi tiết: khi rảnh (sau ms) hoặc khi khung chi tiết sắp lọt vào màn hình; sau đó chỉ vẽ lại khi đang nhìn thấy
  var infoObs = null, offObs = null;
  function lazyInfo(g, ms) {
    var box = $('#info'); if (!box || box.dataset.done) return;
    clearTimeout(box._lt);
    var go = function () { if (G.cur() === g.slug && box.isConnected) ensureInfo(g); };
    box._lt = setTimeout(function () { if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1500 }); else go(); }, ms);
    if (infoObs) infoObs.disconnect();
    if ('IntersectionObserver' in window) {
      infoObs = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting || !e.target.isConnected) return; if (!e.target.dataset.done || e.target.dataset.dirty) ensureInfo(G.by()[G.cur()] || g);
        });
      }, { rootMargin: '300px 0px' });
      // [w30-perf] bắt đầu canh sau một nhịp: khung chi tiết nằm ngay dưới khung game (trong vùng 300 px) nên trước đây nó được vẽ
      // ngay lúc game đang khởi động (~40 ms CPU trên điện thoại chậm); trang còn bị ghim ở đầu 1,5 s nên không ai kịp cuộn tới
      setTimeout(function () { if (box.isConnected && infoObs) infoObs.observe(box); }, Math.min(ms, 1600));
      // khuất màn hình: dừng mọi hiệu ứng lặp của phần chi tiết (chúng chạy chung luồng với game, gây giật khi đang chơi)
      if (offObs) offObs.disconnect();
      offObs = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('gd-off', !e.isIntersecting); }); }, { rootMargin: '-48px 0px' });
      offObs.observe(box);
    }
  }
  function ensureInfo(g) { var box = $('#info'); if (!g || !box) return; if (!box.dataset.done || box.dataset.dirty) info(g); }
  function infoIfSeen(g) { var box = $('#info'); if (!box) return; var r = box.getBoundingClientRect(); if (r.top < innerHeight + 300 && r.bottom > -300) info(g); }
  // chi tiết của MỘT game: đọc thẳng games/<slug>/game.json (khung game cũng đọc file này nên thường đã có sẵn) thay vì cả details.json ~1 MB
  function oneDetails(g, cb) {
    fetch('games/' + g.slug + '/game.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      ['desc', 'help', 'help_en', 'controls', 'achievements', 'tags', 'modes'].forEach(function (k) { if (j[k] !== undefined) g[k] = j[k]; });
      if (!g.achievements) g.achievements = [];
      cb();
    }).catch(function () { G.details(cb); });
  }
  function info(g) {
    var box = $('#info'); if (!box) return;
    if (g._det === 1) return; // đang tải chi tiết – vẽ khi xong
    if (!g.achievements && !g._det) { g._det = 1; return oneDetails(g, function () { g._det = 2; if (G.cur() === g.slug) info(g); }); }
    box.dataset.done = 1; delete box.dataset.dirty;
    if (en() && !g.desc_en) return G.loadEn(function () { g.desc_en = g.desc_en || ' '; if (G.cur() === g.slug) info(g); });
    var sheet = box.classList.contains('in-sheet');
    var help = I.pick(g, 'help') || '', ctl = g.controls || {};
    var modes = g.modes && g.modes.length ? g.modes : [{ id: 'default', name: '' }];
    var curMode = box.dataset.mode || g.cardMode || modes[0].id;
    if (!modes.some(function (m) { return m.id === curMode; })) curMode = modes[0].id;
    var list = Core.scores(g.slug, curMode), un = Core.unlocked(g.slug), achs = g.achievements || [];
    var nUn = achs.filter(function (a) { return un[a.id]; }).length, pct = achs.length ? Math.round(nUn * 100 / achs.length) : 0;
    var st = G.gStat(g.slug) || {}, best = Core.best(g.slug, g.cardMode || '_best'), save = G.hasSave(g.slug);
    var sim = similar(g, 10), fav = G.isFav(g.slug);
    var achSorted = achs.slice().sort(function (a, b) { return (un[b.id] ? 1 : 0) - (un[a.id] ? 1 : 0); });
    var nextA = achs.filter(function (a) { return !un[a.id]; })[0];
    var kbTxt = ctl.keyboard ? String(I.pick(ctl, 'keyboard')) : '', tcTxt = ctl.touch ? String(I.pick(ctl, 'touch')) : '';
    var kb = kbTxt ? kbTxt.split(/\s+·\s+/) : [], tc = tcTxt ? tcTxt.split(/\s+·\s+/) : [];
    var keysU = usedKeys((ctl.keyboard || '') + ' · ' + (ctl.keyboard_en || ''));
    var desc = I.pick(g, 'desc'); if (!desc || desc === ' ') desc = g.desc || '';
    var me = (Core.settings().name || '').trim();
    var hue = G.hueOf(g), realModes = g.modes && g.modes.length > 1;
    var achOpen = box.dataset.achall === '1', ACH_N = 9;
    var showAch = achOpen ? achSorted : achSorted.slice(0, ACH_N);
    var added = g.added ? G.fmtDate(Date.parse(g.added)) : '';
    var playLbl = save ? t('playing') : t('playNow');
    box.innerHTML =
      '<section class="gd-hero" style="--hue:' + hue + '"><span class="gd-hbg" aria-hidden="true"><img src="' + G.art(g, true) + '" alt="" loading="lazy" decoding="async"></span>' +
      '<div class="gd-hin"><span class="gd-art' + (g.keyart ? ' wide' : '') + '"><img src="' + G.art(g) + '" alt="" width="320" height="240" loading="lazy" decoding="async"></span>' +
      '<div class="gd-txt"><span class="gd-eb">' + ic(G.catIc(g.cat)) + esc(G.catName(g.cat)) + (g.premium ? '<i class="gd-prem">' + ic('gem') + t('premTag') + '</i>' : '') + (g.daily ? '<i class="gd-daily">' + ic('cal') + L('Thử thách ngày', 'Daily challenge') + '</i>' : '') + '</span>' +
      '<h2>' + esc(G.gName(g)) + '</h2><p class="gd-lead">' + esc(desc) + '</p>' +
      '<div class="gd-chips"><span>' + ic('clock') + esc(G.durTxt(g)) + '</span><span>' + ic(G.plIc(g)) + (G.plTxt(g) === '1' ? t('p1') : G.plTxt(g) === '2' ? t('p2') : t('p12')) + '</span>' +
      (g.touch ? '<span>' + ic('touch') + t('touch') + '</span>' : '') + (g.keyboard ? '<span>' + ic('keyboard') + t('keyboard') + '</span>' : '') + (g.gamepad ? '<span>' + ic('pad') + 'Gamepad</span>' : '') +
      (realModes ? '<span class="gd-x">' + ic('grid') + g.modes.length + ' ' + L('chế độ', 'modes') + '</span>' : '') + (achs.length ? '<span class="gd-x">' + ic('medal') + achs.length + ' ' + L('thành tích', 'awards') + '</span>' : '') + '</div>' +
      '<div class="gd-acts"><button class="btn primary lg gd-play" data-play>' + ic('play') + playLbl + '</button>' +
      '<button class="btn lg gd-ic" data-fav aria-pressed="' + fav + '" aria-label="' + t('fav') + '">' + ic('heart') + '<span class="lbl">' + (fav ? t('unfav') : t('fav')) + '</span></button>' +
      '<button class="btn lg gd-ic" data-share aria-label="' + t('share') + '">' + ic('share') + '<span class="lbl">' + t('share') + '</span></button></div></div></div>' +
      '<div class="gd-stats" aria-label="' + t('yourRecords') + '">' +
      tile('trophy', best != null ? esc(G.fmtScore(g, best, g.cardMode)) : '–', t('best'), 'gold') +
      tile('play', st.plays || 0, t('playsN')) + tile('clock', st.time ? esc(G.fmtDur(st.time)) : '–', t('timePlayed')) +
      (achs.length ? '<div class="gd-st gd-ac">' + G.ring(pct, '<em>' + pct + '%</em>') + '<b>' + nUn + '/' + achs.length + '</b><small>' + t('achievements') + '</small></div>' : '') + '</div></section>' +
      '<nav class="gd-nav" aria-label="' + t('details') + '">' +
      '<a href="#gd-how" data-jump>' + ic('help') + t('howTo') + '</a>' + (kb.length || tc.length ? '<a href="#gd-ctl" data-jump>' + ic('pad') + t('controls') + '</a>' : '') +
      '<a href="#gd-rec" data-jump>' + ic('trophy') + L('Bảng điểm', 'Scores') + '</a>' + (achs.length ? '<a href="#gd-ach" data-jump>' + ic('medal') + t('achievements') + '<em>' + nUn + '/' + achs.length + '</em></a>' : '') +
      (sheet ? '' : '<a href="#gd-sim" data-jump>' + ic('grid') + t('similar') + '</a>') + '</nav>' +
      '<div class="gd-grid"><div class="gd-col">' +
      '<section class="gd-p gd-how">' + ph('help', t('howTo'), '', 'gd-how') + '<div class="gd-steps">' + helpHtml(help) + '</div></section>' +
      (kb.length || tc.length || g.gamepad ? '<section class="gd-p gd-ctl">' + ph('pad', t('controls'), '', 'gd-ctl') + '<div class="ctl">' +
        (kb.length ? '<div class="ctl-g"><span class="ctl-h">' + ic('keyboard') + t('keyboard') + '</span>' + keyboardMap(keysU) + '<ul>' + kb.map(ctlRow).join('') + '</ul></div>' : '') +
        (tc.length ? '<div class="ctl-g"><span class="ctl-h">' + ic('touch') + t('touch') + '</span>' + gestures((ctl.touch || '') + ' ' + (ctl.touch_en || '')) + '<ul>' + tc.map(function (x) { return '<li class="kc kc-t kc-tc">' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
        (g.gamepad ? '<div class="ctl-g"><span class="ctl-h">' + ic('pad') + 'Gamepad</span><div class="gd-gp"><span class="gd-gpi">' + ic('pad') + '</span><span>' + L('Cắm tay cầm là chơi: cần/nút hướng để di chuyển, A để chọn, B để quay lại, Start để tạm dừng.', 'Plug in and play: stick/D-pad to move, A to select, B to go back, Start to pause.') + '</span></div></div>' : '') + '</div></section>' : '') +
      (achs.length ? '<section class="gd-p gd-achs">' + ph('medal', t('achievements'), '<small>' + nUn + '/' + achs.length + ' · ' + pct + '%</small>', 'gd-ach') +
        '<div class="gd-abar"><i style="width:' + pct + '%"></i></div>' +
        (nextA ? '<p class="gd-next">' + ic('target') + '<span>' + L('Mục tiêu tiếp theo', 'Next goal') + ': <b>' + esc(I.pick(nextA, 'name')) + '</b> – ' + esc(I.pick(nextA, 'desc')) + '</span></p>' : '<p class="gd-next all">' + ic('star') + '<span>' + L('Bạn đã mở khóa toàn bộ thành tích. Tuyệt vời!', 'You unlocked every achievement. Amazing!') + '</span></p>') +
        '<div class="gd-alist">' + showAch.map(function (a) { return achHtml(a, un[a.id]); }).join('') + '</div>' +
        (achs.length > ACH_N ? '<button class="btn sm gd-more" data-achall>' + (achOpen ? L('Thu gọn', 'Show less') : L('Xem tất cả', 'Show all') + ' (' + achs.length + ')') + '</button>' : '') + '</section>' : '') + '</div>' +
      '<div class="gd-col">' +
      '<section class="gd-p gd-rec">' + ph('trophy', t('topScores'), '', 'gd-rec') +
      (realModes ? '<div class="gd-modes" role="group" aria-label="' + L('Chế độ chơi', 'Game modes') + '">' + modes.map(function (m) { var b = Core.best(g.slug, m.id); return '<button data-mode="' + esc(m.id) + '" aria-pressed="' + (m.id === curMode) + '"><span>' + esc(I.pick(m, 'name')) + '</span>' + (b != null ? '<small>' + esc(G.fmtScore(g, b, m.id)) + '</small>' : '') + '</button>'; }).join('') + '</div>' : '') +
      podium(g, list, curMode, me) +
      (st.last ? '<p class="gd-last">' + ic('history') + t('lastPlayed') + ': <b>' + G.ago(st.last) + '</b></p>' : '') + '</section>' +
      '<section class="gd-p gd-facts">' + ph('info', L('Thông tin', 'About this game')) + '<dl>' +
      '<div><dt>' + L('Thể loại', 'Genre') + '</dt><dd>' + esc(G.catName(g.cat)) + '</dd></div>' +
      '<div><dt>' + L('Số người chơi', 'Players') + '</dt><dd>' + (G.plTxt(g) === '1' ? t('p1') : G.plTxt(g) === '2' ? t('p2') : t('p12')) + '</dd></div>' +
      '<div><dt>' + L('Một ván', 'One round') + '</dt><dd>' + esc(G.durTxt(g)) + '</dd></div>' +
      '<div><dt>' + t('controls') + '</dt><dd>' + [g.touch ? t('touch') : '', g.keyboard ? t('keyboard') : '', g.gamepad ? 'Gamepad' : ''].filter(Boolean).join(' · ') + '</dd></div>' +
      (added ? '<div><dt>' + L('Ra mắt', 'Added') + '</dt><dd>' + added + '</dd></div>' : '') +
      '<div><dt>' + L('Chơi ngoại tuyến', 'Offline') + '</dt><dd class="ok">' + ic('check') + L('Có', 'Yes') + '</dd></div>' +
      (g.orientation === 'landscape' ? '<div><dt>' + L('Màn hình', 'Screen') + '</dt><dd>' + L('Ngang', 'Landscape') + '</dd></div>' : '') + '</dl></section>' +
      '</div></div>' +
      (sheet || !sim.length ? '' : '<section class="gd-p gd-sim">' + ph('grid', t('similar'), '<a class="see" href="#/kham-pha?cat=' + g.cat + '">' + t('seeAll') + ic('right') + '</a>', 'gd-sim') + '<div class="gd-row">' + sim.map(G.card).join('') + '</div></section>');
    box.dataset.mode = curMode;
    box.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { box.dataset.mode = b.dataset.mode; info(g); }; });
    var ab = box.querySelector('[data-achall]'); if (ab) ab.onclick = function () { box.dataset.achall = achOpen ? '' : '1'; info(g); if (achOpen) { var a = $('#gd-ach'); if (a) a.scrollIntoView({ block: 'start' }); } };
    box.querySelector('[data-fav]').onclick = function () { var on = G.toggleFav(g.slug); G.toast(t(on ? 'favAdded' : 'favRemoved')); syncFav(on); };
    box.querySelectorAll('[data-jump]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); G.unpin(); var el = document.getElementById(a.getAttribute('href').slice(1)); if (el) el.scrollIntoView({ behavior: G.smooth(), block: 'start' }); }; });
    if (!sheet) box.querySelectorAll('[data-play]').forEach(function (pb) {
      pb.onclick = function () {
        G.unpin(); window.scrollTo({ top: 0, behavior: G.smooth() });
        var st0 = $('#stage'); if (st0) { st0.classList.remove('gp-pulse'); void st0.offsetWidth; st0.classList.add('gp-pulse'); }
        G.send('resume'); G.focusFrame();
      };
    });
    box.querySelector('[data-share]').onclick = function () {
      var url = location.origin + location.pathname + '#/g/' + g.slug, text = G.gName(g) + ' – GameGame';
      try { if (navigator.share) { navigator.share({ title: text, url: url }).catch(function () { /* */ }); return; } } catch (e) { /* */ }
      try { navigator.clipboard.writeText(url).then(function () { G.toast(t('linkCopied')); }); } catch (e) { G.toast(url); }
    };
  }

  G.play = { render: render, info: info, msg: msg, toggleFs: toggleFs };
})();
