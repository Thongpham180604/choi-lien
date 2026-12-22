/* GameGame – SDK cho từng game (chạy bên trong iframe của game).
   Dùng: <script src="../../js/core.js"></script><script src="../../sdk/hub.js"></script>
   API chính: Hub.on, Hub.started, Hub.loop, Hub.fitCanvas, Hub.sound, Hub.music, Hub.vibrate,
   Hub.saveScore, Hub.best, Hub.unlock, Hub.save, Hub.load, Hub.clearSave, Hub.settings, Hub.daily,
   Hub.gameOver, Hub.input, Hub.toast, Hub.share, Hub.t, Hub.net (chơi online – xem sdk/net.js) */
(function (root) {
  'use strict';
  var Core = root.HubCore;
  var doc = root.document;
  var m = /\/games\/([^/]+)\//.exec(root.location.pathname);
  var slug = m ? m[1] : 'unknown';
  var inFrame = root.parent && root.parent !== root;
  var meta = { slug: slug, name: slug, achievements: [] };
  var listeners = {};
  var paused = false, hasStarted = false, backFns = [];
  // nút quay lại của trình duyệt / vuốt lùi: game tự lùi một bước (onBack trả true; trả false = thoát luôn; không trả gì = mặc định), mặc định đang chơi thì tạm dừng; còn lại mới thoát
  function onBack(fn) { backFns.push(fn); }
  // vuốt từ mép trái sang phải để quay lại (ứng dụng đã cài trên iPhone/iPad không có cử chỉ này của hệ thống)
  (function edgeSwipe() {
    var sx = 0, sy = 0, st = 0, on = false;
    function standalone() { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }
    addEventListener('touchstart', function (e) { var t = e.touches[0]; on = e.touches.length === 1 && t.clientX <= 16 && standalone(); if (on) { sx = t.clientX; sy = t.clientY; st = Date.now(); } }, { passive: true, capture: true });
    addEventListener('touchend', function (e) {
      if (!on) return; on = false; var t = e.changedTouches[0], dx = t.clientX - sx, dy = Math.abs(t.clientY - sy);
      if (dx > 90 && dy < dx * 0.5 && Date.now() - st < 700) { if (inFrame) post('swipeback'); else try { history.back(); } catch (er) { /* */ } }
    }, { passive: true, capture: true });
  })();
  function handleBack() { for (var i = backFns.length - 1; i >= 0; i--) { try { var r = backFns[i](); if (r === true) return true; if (r === false) return false; } catch (e) { /* */ } } if (hasStarted && !paused && !gameIsOver) { pause(); return true; } return false; }
  var sessionUnlocks = [];

  function emit(evt, data) { (listeners[evt] || []).forEach(function (fn) { try { fn(data); } catch (e) { reportError(e); } }); }
  function on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); }
  function post(type, data) {
    if (!inFrame) return;
    try { root.parent.postMessage({ hub: 1, type: type, slug: slug, data: data }, root.location.origin); } catch (e) { /* */ }
  }
  function lang() { return Core.settings().lang === 'en' ? 'en' : 'vi'; }
  function t(vi, en) { return lang() === 'en' && en != null ? en : vi; }

  Core.applyTheme(doc);
  try { doc.documentElement.setAttribute("data-hub-game", slug); } catch (e) { /* */ }

  // ---------- Lớp phủ (overlay) dùng chung ----------
  var layer = doc.createElement('div');
  layer.className = 'hub-layer';
  function ready(fn) { if (doc.body) fn(); else doc.addEventListener('DOMContentLoaded', fn); }
  ready(function () { doc.body.appendChild(layer); doc.body.classList.add('hub-body'); });

  function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // Biểu tượng nét (SVG nội tuyến, không phụ thuộc phông emoji).
  var ICONS = {
    pause: '<rect class="f" x="6" y="5" width="4.2" height="14" rx="1.3"/><rect class="f" x="13.8" y="5" width="4.2" height="14" rx="1.3"/>',
    play: '<path class="f" d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/>',
    restart: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4v4.6h4.6"/>',
    exit: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M9.5 16.5 5 12l4.5-4.5"/><path d="M5 12h10.5"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
    share: '<path d="M12 15V3.5"/><path d="m7.5 8 4.5-4.5L16.5 8"/><path d="M5 12.5v5.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.5"/>',
    trophy: '<path d="M8 4h8v5.5a4 4 0 0 1-8 0V4z"/><path d="M8 6H4.5v1.5A3.5 3.5 0 0 0 8 11"/><path d="M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11"/><path d="M12 13.5V17"/><path d="M8.5 20h7l-.8-3h-5.4z"/>',
    star: '<path class="f" d="m12 2.8 2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.87l-5.5 2.88 1.05-6.12L3.1 9.3l6.15-.9z"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4.5c4.5-2.2 7 2.2 13 0v9c-6 2.2-8.5-2.2-13 0"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.85.85c0 1.7-2.45 2.2-2.45 3.75"/><circle class="f" cx="12" cy="17.2" r="1.15"/>',
    wrench: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.9 5.9l-5.2 5.2a1.8 1.8 0 0 0 2.6 2.6l5.2-5.2a4.5 4.5 0 0 0 5.9-5.9l-2.7 2.7-2.5-.4-.4-2.5z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    vol: '<path class="f" d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.5a7.6 7.6 0 0 1 0 11"/>',
    mute: '<path class="f" d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z"/><path d="m16 9.5 5 5m0-5-5 5"/>',
    music: '<path d="M9 18V6l10-2v12"/><circle class="f" cx="6.5" cy="18" r="2.6"/><circle class="f" cx="16.5" cy="16" r="2.6"/>',
    spark: '<path class="f" d="M12 3.5c.5 4 1.9 6.4 5.9 7.1-4 .8-5.4 3.1-5.9 7.1-.5-4-1.9-6.3-5.9-7.1 4-.7 5.4-3.1 5.9-7.1z"/><path class="f" d="M18.5 3.5c.2 1.4.7 2.2 2.1 2.5-1.4.3-1.9 1.1-2.1 2.5-.2-1.4-.7-2.2-2.1-2.5 1.4-.3 1.9-1.1 2.1-2.5z"/>',
    vibe: '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.5 9v6M19.5 9v6"/>',
    next: '<path class="f" d="M5 6.2v11.6a.9.9 0 0 0 1.4.75L15 12.75a.9.9 0 0 0 0-1.5L6.4 5.45A.9.9 0 0 0 5 6.2z"/><rect class="f" x="16.5" y="5" width="3" height="14" rx="1.2"/>',
    home: '<path d="M4 11 12 4l8 7"/><path d="M6 9.5V19a1 1 0 0 0 1 1h3.5v-5.5h3V20H17a1 1 0 0 0 1-1V9.5"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    medal: '<circle cx="12" cy="14.5" r="5.5"/><path d="M8.5 10 6 3.5h4l2 4.5 2-4.5h4L15.5 10"/><path class="f" d="m12 11.8.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"/>'
  };
  function icon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[n] || '') + '</svg>'; }
  function badge(n, tone) { return '<div class="hub-big hub-badge' + (tone ? ' ' + tone : '') + '">' + icon(n) + '</div>'; }
  function btn(a, label, ic, cls) { return '<button class="hub-btn' + (cls ? ' ' + cls : '') + '" data-a="' + a + '">' + (ic ? icon(ic) : '') + '<span>' + label + '</span></button>'; }
  function gameName() { return (lang() === 'en' && meta.name_en) ? meta.name_en : (meta.name !== slug ? meta.name : ''); }

  var overlay = null;
  // Đóng: bỏ class hub-ov ngay (game nào tìm '.hub-ov' sẽ không thấy lớp đang mờ dần), rồi gỡ sau hiệu ứng.
  function closeOverlay() {
    if (!overlay) return;
    var o = overlay; overlay = null;
    post('ov', false); // [w20] cổng hiện lại tay nắm mép trái
    if (Core.reducedMotion()) { o.remove(); return; }
    o.className = 'hub-ov-out'; o.setAttribute('aria-hidden', 'true');
    setTimeout(function () { o.remove(); }, 170);
  }
  function showOverlay(node) {
    closeOverlay(); overlay = node;
    var card = node.querySelector('.hub-card');
    if (card) { card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); var h = card.querySelector('h2'); if (h) { h.id = 'hub-dlg-' + (++dlgN); card.setAttribute('aria-labelledby', h.id); } }
    Array.prototype.forEach.call(node.querySelectorAll('.hub-cv img'), function (im) { im.addEventListener('error', function () { im.parentNode.classList.add('none'); }); });
    layer.appendChild(node);
    post('ov', true); // [w20] cổng ẩn tay nắm mép trái khi thẻ của Hub đang mở (thẻ đã có nút thoát)
    var b = node.querySelector('button'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* */ }
  }
  var dlgN = 0;
  function keysHint(items) {
    if (isTouch) return '';
    return '<div class="hub-keys">' + items.map(function (it) { return '<span><kbd>' + it[0] + '</kbd>' + it[1] + '</span>'; }).join('') + '</div>';
  }

  // ---------- Tạm dừng / tiếp tục ----------
  // ảnh bìa nhỏ của game (games/<slug>/cover.svg) cho đầu thẻ tạm dừng / kết thúc / hướng dẫn
  function head(kicker, title, sub) {
    return '<div class="hub-head"><span class="hub-cv"><img src="cover.svg" alt="" width="64" height="48"></span><div class="hub-ht">' +
      (kicker ? '<p class="hub-kicker">' + kicker + '</p>' : '') + '<h2>' + title + '</h2>' + (sub ? '<p class="hub-sub hub-gname">' + sub + '</p>' : '') + '</div></div>';
  }
  // cài đặt nhanh trong thẻ tạm dừng: tắt tiếng game này, âm lượng hiệu ứng / nhạc, rung (điện thoại)
  function quickSettings() {
    var s = Core.settings(), m = !!s.muted[slug];
    function rng(k, ic, label, v) { return '<label class="hub-qs-r"><span class="hub-qs-l">' + icon(ic) + '<span>' + label + '</span></span><input type="range" min="0" max="100" step="5" value="' + Math.round((v == null ? 1 : v) * 100) + '" data-qs="' + k + '" aria-label="' + label + '"' + (m ? ' disabled' : '') + '><output>' + Math.round((v == null ? 1 : v) * 100) + '</output></label>'; }
    return '<div class="hub-qs" role="group" aria-label="' + t('Cài đặt nhanh', 'Quick settings') + '">' +
      '<button class="hub-sw" data-a="mute" role="switch" aria-checked="' + !m + '">' + icon(m ? 'mute' : 'vol') + '<span>' + t('Âm thanh', 'Sound') + '</span><i class="hub-tg" aria-hidden="true"></i></button>' +
      (navigator.vibrate && isTouch ? '<button class="hub-sw" data-a="vibe" role="switch" aria-checked="' + !!s.vibrate + '">' + icon('vibe') + '<span>' + t('Rung', 'Vibration') + '</span><i class="hub-tg" aria-hidden="true"></i></button>' : '') +
      rng('sfx', 'spark', t('Hiệu ứng', 'Effects'), s.sfx) + rng('music', 'music', t('Nhạc nền', 'Music'), s.music) + '</div>';
  }
  function bindQuick(box) {
    box.addEventListener('input', function (e) {
      var r = e.target.closest && e.target.closest('[data-qs]'); if (!r) return;
      var o = {}; o[r.dataset.qs] = (+r.value) / 100; Core.setSettings(o); applyVolumes();
      var out = r.parentNode.querySelector('output'); if (out) out.textContent = r.value;
    });
    box.addEventListener('change', function (e) { var r = e.target.closest && e.target.closest('[data-qs="sfx"]'); if (r) sound.play('click'); });
  }
  function toggleSwitch(b) {
    var a = b.dataset.a, s = Core.settings();
    if (a === 'mute') { var m = s.muted; m[slug] = !m[slug]; Core.setSettings({ muted: m }); applyVolumes(); post('mute', !!m[slug]); b.setAttribute('aria-checked', !m[slug]); b.querySelector('svg').outerHTML = icon(m[slug] ? 'mute' : 'vol'); b.closest('.hub-qs').querySelectorAll('[data-qs]').forEach(function (r) { r.disabled = !!m[slug]; }); }
    else if (a === 'vibe') { Core.setSettings({ vibrate: !s.vibrate }); b.setAttribute('aria-checked', !s.vibrate); if (!s.vibrate) vibrate(30); }
  }

  // ---------- Tạm dừng / tiếp tục ----------
  function pause(silent) {
    if (paused || gameIsOver) return;
    if (overlay && overlay.classList.contains('hub-net-ov')) return; // [w22] sảnh chờ online đang mở (vd. vừa sang Zalo gửi mã): không đè thẻ tạm dừng
    paused = true;
    emit('pause');
    music.duck(true);
    post('pausestate', true);
    if (!silent) {
      var gn = gameName();
      var box = el('div', 'hub-ov', '<div class="hub-card hub-pause">' + (gn ? head(icon('pause') + t('Tạm dừng', 'Paused'), esc(gn)) : badge('pause') + '<h2>' + t('Tạm dừng', 'Paused') + '</h2>') +
        '<div class="hub-row">' + btn('resume', t('Tiếp tục', 'Resume'), 'play', 'hub-primary') +
        btn('restart', t('Chơi lại', 'Restart'), 'restart') + btn('help', t('Hướng dẫn', 'How to play'), 'help') + '</div>' +
        quickSettings() +
        (inFrame ? '<div class="hub-row hub-row-x">' + btn('exit', t('Thoát game', 'Exit game'), 'exit', 'hub-exit hub-ghost') + '</div>' : '') +
        keysHint([['Esc', t('tiếp tục', 'resume')], ['R', t('chơi lại', 'restart')]]) + '</div>');
      box.addEventListener('click', function (e) {
        var a = e.target.closest('[data-a]'); if (!a) return;
        var k = a.dataset.a;
        if (k === 'resume') resume(); else if (k === 'exit') exitGame(); else if (k === 'help') showHelp(); else if (k === 'mute' || k === 'vibe') toggleSwitch(a); else if (k === 'restart') restart();
      });
      bindQuick(box);
      showOverlay(box);
    }
  }
  function exitGame() { emit('exit'); post('other'); }
  function resume() {
    if (!paused) return;
    paused = false;
    closeOverlay();
    music.duck(false);
    emit('resume');
    post('pausestate', false);
    lastTick = performance.now();
  }
  function restart() {
    paused = false; gameIsOver = false;
    closeOverlay();
    music.duck(false);
    post('pausestate', false);
    emit('restart');
  }
  // Game treo máy (Hub.idle = true) không tự dừng khi chuyển tab
  doc.addEventListener('visibilitychange', function () { if (doc.hidden && !Hub.idle) pause(); });
  root.addEventListener('blur', function () { if (Hub.autoPauseOnBlur) pause(); });

  // ---------- Thời gian chơi ----------
  var activeSince = performance.now();
  function flushTime() {
    var now = performance.now();
    if (!paused && !doc.hidden) Core.addTime(slug, Math.round((now - activeSince) / 1000));
    activeSince = now;
  }
  setInterval(flushTime, 15000);
  root.addEventListener('pagehide', flushTime);

  // ---------- Vòng lặp bước thời gian cố định ----------
  var lastTick = performance.now();
  function loop(update, render, hz) {
    var step = 1 / (hz || 60);
    var acc = 0, running = false, raf = 0, lastDraw = 0;
    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.25, (now - lastTick) / 1000);
      lastTick = now;
      pollGamepad();
      if (!paused) {
        acc += dt;
        while (acc >= step) { update(step); acc -= step; }
      } else {
        acc = 0;
        // [w16-perf] đang tạm dừng: hình đứng yên dưới lớp phủ (lớp phủ làm mờ nền) → chỉ vẽ lại ~5 lần/giây cho đỡ nóng máy, đỡ giật
        if (now - lastDraw < 200) return;
      }
      lastDraw = now;
      render(acc / step);
    }
    return {
      start: function () { if (running) return; running = true; lastTick = performance.now(); acc = 0; raf = requestAnimationFrame(frame); },
      stop: function () { running = false; cancelAnimationFrame(raf); }
    };
  }

  // ---------- Canvas sắc nét, giữ tỷ lệ ----------
  function fitCanvas(canvas, w, h, onResize) {
    var ctx = canvas.getContext('2d');
    var box = canvas.parentElement;
    var info = { ctx: ctx, scale: 1, w: w, h: h };
    var last = '';
    function resize(e) {
      var bw = box.clientWidth, bh = box.clientHeight;
      if (!bw || !bh) return;
      var s = Math.min(bw / w, bh / h);
      var cw = Math.floor(w * s), ch = Math.floor(h * s);
      // [w16-perf] sắc nét theo DPR (tối đa 3) nhưng giữ tổng số điểm ảnh ≤ ~4.2 triệu: khung lớn trên iPad/máy tính retina
      // không còn vẽ 5–9 triệu điểm ảnh mỗi khung hình (nguyên nhân giật/lag), mắt thường không thấy khác
      var dpr = Math.min(root.devicePixelRatio || 1, 3), px = cw * ch;
      if (px * dpr * dpr > 4.2e6) dpr = Math.max(1, Math.sqrt(4.2e6 / px));
      // ResizeObserver + resize + orientationchange cùng gọi: cỡ không đổi thì thôi (gán canvas.width sẽ xóa hình và tốn công)
      var key = cw + 'x' + ch + '@' + dpr;
      if (e !== true && key === last) return;
      last = key;
      canvas.style.width = cw + 'px';
      canvas.style.height = ch + 'px';
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      info.scale = s * dpr;
      ctx.setTransform(info.scale, 0, 0, info.scale, 0, 0);
      if (onResize) onResize(info);
    }
    info.resize = function () { resize(true); };
    if (root.ResizeObserver) new ResizeObserver(function () { resize(); }).observe(box);
    root.addEventListener('resize', function () { resize(); });
    root.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
    resize(true);
    return info;
  }

  // ---------- Âm thanh tự tạo bằng Web Audio ----------
  var actx = null, master = null, sfxGain = null, musicGain = null;
  function ensureAudio() {
    if (actx) { if (actx.state === 'suspended') actx.resume(); return actx; }
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      actx = new AC();
      master = actx.createGain(); master.connect(actx.destination);
      sfxGain = actx.createGain(); sfxGain.connect(master);
      musicGain = actx.createGain(); musicGain.connect(master);
      applyVolumes();
    } catch (e) { actx = null; }
    return actx;
  }
  function isMuted() { var s = Core.settings(); return !!s.muted[slug]; }
  function applyVolumes() {
    if (!actx) return;
    var s = Core.settings();
    var mute = isMuted();
    master.gain.value = mute ? 0 : 1;
    sfxGain.gain.value = s.sfx;
    musicGain.gain.value = s.music * 0.5;
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    root.addEventListener(ev, function (e) { if (e.isTrusted) userActive = true; ensureAudio(); }, { capture: true, passive: true });
  });
  function tone(freq, dur, type, vol, slideTo, delay, dest) {
    if (!actx || isMuted()) return;
    var t0 = actx.currentTime + (delay || 0);
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, delay) {
    if (!actx || isMuted()) return;
    var t0 = actx.currentTime + (delay || 0);
    var len = Math.floor(actx.sampleRate * dur);
    var buf = actx.createBuffer(1, len, actx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = actx.createBufferSource(), g = actx.createGain(), f = actx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 1200;
    src.buffer = buf; g.gain.value = vol || 0.4;
    src.connect(f); f.connect(g); g.connect(sfxGain);
    src.start(t0);
  }
  var SFX = {
    click: function () { tone(660, 0.05, 'square', 0.12); },
    move: function () { tone(320, 0.06, 'triangle', 0.15, 260); },
    merge: function (n) { var f = 300 + Math.min(12, n || 1) * 40; tone(f, 0.1, 'sine', 0.25, f * 1.5); },
    eat: function () { tone(520, 0.08, 'square', 0.15, 880); },
    bonus: function () { [660, 880, 1100].forEach(function (f, i) { tone(f, 0.08, 'square', 0.15, null, i * 0.06); }); },
    open: function () { tone(880, 0.03, 'triangle', 0.12); },
    flag: function () { tone(440, 0.07, 'square', 0.15, 660); },
    boom: function () { noise(0.6, 0.6); tone(120, 0.5, 'sawtooth', 0.3, 40); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.18, 'triangle', 0.25, null, i * 0.14); }); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.16, 'square', 0.18, null, i * 0.1); }); },
    record: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.2, 'triangle', 0.25, null, i * 0.09); }); },
    unlock: function () { tone(988, 0.1, 'sine', 0.2); tone(1319, 0.25, 'sine', 0.2, null, 0.1); },
    error: function () { tone(200, 0.15, 'square', 0.15, 150); }
  };
  var sound = {
    play: function (name, arg) { if (!actx || doc.hidden) return; try { applyVolumes(); (SFX[name] || SFX.click)(arg); } catch (e) { /* */ } },
    tone: function (f, d, type, v) { if (!doc.hidden) tone(f, d, type, v); },
    get muted() { return isMuted(); }
  };

  // Nhạc nền đơn giản tự sinh (vòng hợp âm ngũ cung).
  var music = (function () {
    var timer = 0, step = 0, on = false, ducked = false;
    var scale = [0, 2, 4, 7, 9, 12, 14, 16];
    function tick() {
      if (!actx || ducked || isMuted()) return;
      var base = 220 * Math.pow(2, [0, 5, 3, 4][Math.floor(step / 8) % 4] / 12);
      var n = scale[(step * 3 + (step >> 2)) % scale.length];
      tone(base * Math.pow(2, n / 12), 0.22, 'triangle', 0.12, null, 0, musicGain);
      if (step % 4 === 0) tone(base / 2, 0.5, 'sine', 0.16, null, 0, musicGain);
      step++;
    }
    return {
      start: function (bpm) { if (on) return; on = true; timer = setInterval(tick, 60000 / (bpm || 120) / 2); },
      stop: function () { on = false; clearInterval(timer); },
      duck: function (v) { ducked = v; }
    };
  })();

  // Trình duyệt chặn (và ghi lỗi console) khi rung trước lần chạm/bấm đầu tiên của người chơi → bỏ qua tới lúc đó.
  var userActive = false;
  function vibrate(p) {
    if (!navigator.vibrate) return;
    var ua = navigator.userActivation;
    if (!(ua ? ua.hasBeenActive : userActive)) return;
    try { if (Core.settings().vibrate) navigator.vibrate(p || 20); } catch (e) { /* */ }
  }

  // ---------- Điều khiển: bàn phím, vuốt, nút ảo, tay cầm ----------
  var dirCbs = [], actCbs = [];
  var KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  function fireDir(d) { if (paused || gameIsOver) return; dirCbs.forEach(function (f) { f(d); }); }
  function fireAct(a) { if (paused || gameIsOver) return; actCbs.forEach(function (f) { f(a); }); }
  root.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    var d = KEYMAP[e.code];
    if (d) { e.preventDefault(); fireDir(d); return; }
    if (e.code === 'Space' || e.code === 'Enter') { if (overlay) return; e.preventDefault(); fireAct('a'); }
    else if (e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') fireAct('b');
    else if (e.code === 'Escape' || (e.code === 'KeyP' && !Hub.textInput)) { if (paused) resume(); else pause(); }
    else if (e.code === 'KeyR' && !overlay && !Hub.textInput) restart();
  });
  function swipe(target, minDist) {
    var sx = 0, sy = 0, active = false, min = minDist || 24;
    target.addEventListener('touchstart', function (e) { var t0 = e.touches[0]; sx = t0.clientX; sy = t0.clientY; active = true; }, { passive: true });
    target.addEventListener('touchmove', function (e) {
      if (!active) return;
      e.preventDefault();
      var t0 = e.touches[0], dx = t0.clientX - sx, dy = t0.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= min) {
        fireDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
        active = false;
      }
    }, { passive: false });
    target.addEventListener('touchend', function () { active = false; }, { passive: true });
  }
  var isTouch = (function () { try { return root.matchMedia('(pointer: coarse)').matches; } catch (e) { return 'ontouchstart' in root; } })();
  // [w16-perf] loại máy (theo màn hình thật, không theo cỡ khung game): 'phone' | 'tablet' | 'desktop' → Hub.form + <html data-hub-form>
  // iPad (kể cả iPadOS báo là Mac) là 'tablet': nên dùng bố cục rộng như máy tính nhưng nút to như cảm ứng.
  function formFactor() {
    var sw = Math.min(root.screen.width || 0, root.screen.height || 0), ipad = /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ipad) return 'tablet';
    if (!isTouch) return 'desktop';
    return sw >= 600 ? 'tablet' : 'phone';
  }
  var form = 'desktop'; try { form = formFactor(); doc.documentElement.setAttribute('data-hub-form', form); } catch (e) { /* */ }
  function pad(opts) {
    opts = opts || {};
    if (!isTouch && !opts.always) return null;
    var p = el('div', 'hub-pad');
    if (opts.dpad !== false) {
      var dp = el('div', 'hub-dpad');
      ['up', 'left', 'right', 'down'].forEach(function (d) {
        var b = el('button', 'hub-dbtn hub-d-' + d, { up: '▲', down: '▼', left: '◀', right: '▶' }[d]);
        b.setAttribute('aria-label', d);
        var rt = 0;
        function stop() { clearTimeout(rt); clearInterval(rt); rt = 0; }
        b.addEventListener('pointerdown', function (e) {
          e.preventDefault(); fireDir(d); vibrate(8);
          if (opts.repeat && opts.repeat.indexOf(d) >= 0) { stop(); rt = setTimeout(function () { rt = setInterval(function () { fireDir(d); }, 55); }, 170); }
        });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, stop); });
        dp.appendChild(b);
      });
      p.appendChild(dp);
    }
    if (opts.buttons && opts.buttons.length) {
      var ab = el('div', 'hub-ab');
      opts.buttons.forEach(function (b) {
        var btn = el('button', 'hub-abtn', esc(b.label || b.id.toUpperCase()));
        btn.addEventListener('pointerdown', function (e) { e.preventDefault(); fireAct(b.id); vibrate(8); });
        ab.appendChild(btn);
      });
      p.appendChild(ab);
    }
    (opts.parent || doc.body).appendChild(p);
    doc.body.classList.add('hub-has-pad');
    return p;
  }
  var gpPrev = {};
  // Chỉ đọc tay cầm sau khi trình duyệt báo có tay cầm (gamepadconnected) – không gọi getGamepads() mỗi khung khi không có tay cầm.
  // Dò chậm 1 lần/giây làm lưới an toàn cho trình duyệt không phát sự kiện (tay cầm cắm sẵn từ trước).
  var gpOn = false;
  function gpCheck() { if (!navigator.getGamepads) return; var p; try { p = navigator.getGamepads(); } catch (e) { return; } gpOn = false; for (var i = 0; p && i < p.length; i++) if (p[i]) { gpOn = true; break; } if (!gpOn) gpPrev = {}; }
  root.addEventListener('gamepadconnected', function () { gpOn = true; });
  root.addEventListener('gamepaddisconnected', function () { setTimeout(gpCheck, 0); });
  setInterval(function () { if (!gpOn && !doc.hidden) gpCheck(); }, 1000);
  function pollGamepad() {
    if (!gpOn || !navigator.getGamepads) return;
    var pads; try { pads = navigator.getGamepads(); } catch (e) { return; }
    for (var i = 0; pads && i < pads.length; i++) {
      var g = pads[i]; if (!g) continue;
      var st = {
        up: (g.buttons[12] && g.buttons[12].pressed) || g.axes[1] < -0.6,
        down: (g.buttons[13] && g.buttons[13].pressed) || g.axes[1] > 0.6,
        left: (g.buttons[14] && g.buttons[14].pressed) || g.axes[0] < -0.6,
        right: (g.buttons[15] && g.buttons[15].pressed) || g.axes[0] > 0.6,
        a: g.buttons[0] && g.buttons[0].pressed, b: g.buttons[1] && g.buttons[1].pressed,
        start: g.buttons[9] && g.buttons[9].pressed
      };
      var prev = gpPrev[i] || {};
      ['up', 'down', 'left', 'right'].forEach(function (d) { if (st[d] && !prev[d]) fireDir(d); });
      if (st.a && !prev.a) { if (paused) resume(); else fireAct('a'); }
      if (st.b && !prev.b) fireAct('b');
      if (st.start && !prev.start) { if (paused) resume(); else pause(); }
      gpPrev[i] = st;
    }
  }
  // Game không dùng Hub.loop vẫn nhận tay cầm.
  setInterval(function () { if (!Hub._looping) pollGamepad(); }, 50);

  // ---------- Điểm, thành tích, lưu tiến độ ----------
  function saveScore(score, opts) {
    opts = opts || {};
    var r = Core.saveScore(slug, opts.mode || 'default', score, opts);
    post('score', { score: score, mode: opts.mode });
    return r;
  }
  function unlock(id) {
    var isNew = Core.unlock(slug, id);
    if (isNew) {
      var a = (meta.achievements || []).filter(function (x) { return x.id === id; })[0] || { id: id, name: id, icon: '🏅' };
      sessionUnlocks.push(a);
      achToast(a);
      sound.play('unlock');
      post('unlock', { id: id });
    }
    return isNew;
  }
  function achName(a) { return (lang() === 'en' && a.name_en) ? a.name_en : a.name; }
  function save(state) { return Core.set('save:' + slug, { t: Date.now(), state: state }); }
  function load() { var s = Core.get('save:' + slug, null); return s ? s.state : null; }
  function clearSave() { Core.del('save:' + slug); }

  // ---------- Thông báo nhỏ ----------
  function toast(html, ms, cls) {
    var tEl = el('div', 'hub-toast' + (cls ? ' ' + cls : ''), html);
    tEl.setAttribute('role', 'status'); tEl.setAttribute('aria-live', 'polite');
    // xếp chồng các thông báo cùng lúc (theo chiều cao thật) để không đè lên nhau
    var y = 12 + (Hub.safe ? Hub.safe.t : 0);
    Array.prototype.forEach.call(layer.querySelectorAll('.hub-toast:not(.out)'), function (o) { y = Math.max(y, o.offsetTop + o.offsetHeight + 8); });
    tEl.style.top = y + 'px';
    layer.appendChild(tEl);
    setTimeout(function () { tEl.classList.add('out'); }, ms || 2600);
    setTimeout(function () { tEl.remove(); }, (ms || 2600) + 400);
    return tEl;
  }
  function achCount() { var n = (meta.achievements || []).length, u = Core.unlocked(slug) || {}; return n ? Object.keys(u).filter(function (k) { return (meta.achievements || []).some(function (a) { return a.id === k; }); }).length + '/' + n : ''; }
  function achToast(a) {
    var d = achDesc(a), c = achCount();
    toast('<span class="hub-ach-ic">' + esc(a.icon || '🏅') + '<i class="hub-ach-burst" aria-hidden="true"></i></span><span class="hub-ach-tx"><small>' + icon('medal') + t('Thành tích mới', 'Achievement unlocked') + (c ? '<em>' + c + '</em>' : '') + '</small><b>' + esc(achName(a)) + '</b>' + (d ? '<span>' + esc(d) + '</span>' : '') + '</span>', 3800, 'hub-ach');
  }
  function achDesc(a) { return (lang() === 'en' && a.desc_en) ? a.desc_en : (a.desc || ''); }
  function share(text) {
    try {
      if (navigator.share) return navigator.share({ text: text }).catch(function () { /* */ });
    } catch (e) { /* */ }
    try {
      navigator.clipboard.writeText(text).then(function () { toast(t('Đã chép kết quả – dán để chia sẻ!', 'Copied – paste to share!')); });
    } catch (e) { toast(esc(text)); }
  }

  // ---------- Màn hình kết thúc ----------
  var gameIsOver = false;
  function confetti(n) {
    if (Core.reducedMotion()) return;
    var c = el('div', 'hub-confetti');
    var colors = ['#8f7dff', '#ffc95c', '#3ddc97', '#a99aff', '#ff7a8a', '#ffe2a0', '#6fc3ff'];
    for (var i = 0; i < (n || 64); i++) {
      var s = el('i');
      s.style.left = (Math.random() * 100) + '%';
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = (Math.random() * 0.5) + 's';
      s.style.animationDuration = (1.4 + Math.random() * 1.2) + 's';
      s.style.setProperty('--dx', Math.round((Math.random() - 0.5) * 180) + 'px');
      s.style.setProperty('--rot', Math.round(360 + Math.random() * 540) * (Math.random() < 0.5 ? -1 : 1) + 'deg');
      c.appendChild(s);
    }
    layer.appendChild(c);
    setTimeout(function () { c.remove(); }, 3000);
  }
  // dòng "Nhãn: giá trị" → ô số liệu; dòng khác giữ nguyên
  function statTiles(lines) {
    var tiles = [], rest = [];
    lines.forEach(function (l) { var m = /^\s*([^:]{1,26}):\s*(.{1,24})\s*$/.exec(String(l)); if (m) tiles.push(m); else rest.push(l); });
    return (tiles.length ? '<div class="hub-tiles' + (tiles.length === 1 ? ' one' : '') + '">' + tiles.map(function (m, i) { return '<div class="hub-tile" style="--i:' + i + '"><b>' + esc(m[2]) + '</b><small>' + esc(m[1]) + '</small></div>'; }).join('') + '</div>' : '') +
      (rest.length ? '<ul class="hub-lines">' + rest.map(function (l) { return '<li class="hub-sub">' + esc(l) + '</li>'; }).join('') + '</ul>' : '');
  }
  function gameOver(o) {
    o = o || {};
    gameIsOver = true;
    flushTime();
    var r = null, mode = o.mode || 'default';
    var prevBest = o.score != null ? Core.best(slug, mode) : null;
    if (o.score != null && o.record !== false && (o.lower || o.score > 0)) r = saveScore(o.score, { mode: o.mode, lower: o.lower });
    var isRecord = r && r.best;
    if (isRecord) { sound.play('record'); confetti(); vibrate([30, 40, 30]); }
    else if (o.won) { sound.play('win'); if (!Core.reducedMotion()) confetti(28); }
    else sound.play('lose');
    var bestV = o.score != null ? Core.best(slug, mode) : null;
    var fmt = o.format || function (v) { return v; };
    function f(v) { try { return String(fmt(v)); } catch (e) { return String(v); } }
    var kind = isRecord ? 'record' : o.won ? 'won' : 'over';
    var gn = gameName();
    var head1 = (isRecord ? '<div class="hub-rays" aria-hidden="true"></div>' + badge('trophy', 'gold') : o.won ? badge('star', 'gold') : badge('flag', 'dim')) +
      '<p class="hub-kicker">' + (o.won ? t('Hoàn thành', 'Complete') : t('Hết ván', 'Round over')) + (gn ? ' · ' + esc(gn) : '') + '</p>' +
      '<h2>' + esc(o.title || (o.won ? t('Chiến thắng!', 'You win!') : t('Kết thúc', 'Game over'))) + '</h2>';
    if (o.score != null) {
      head1 += '<div class="hub-score" data-score>' + esc(f(o.score)) + '</div>';
      var num = typeof o.score === 'number' && isFinite(o.score);
      if (isRecord) {
        var gain = num && typeof prevBest === 'number' && prevBest !== o.score ? Math.abs(o.score - prevBest) : null;
        head1 += '<div class="hub-rec">' + icon('star') + t('Kỷ lục mới!', 'New record!') + '</div>' +
          (gain != null ? '<div class="hub-sub hub-best">' + t('Hơn kỷ lục cũ', 'Beat your old best by') + ' <b>' + esc(f(gain)) + '</b></div>' : (prevBest == null ? '<div class="hub-sub hub-best">' + t('Kỷ lục đầu tiên của bạn', 'Your first record') + '</div>' : ''));
      } else if (bestV != null) {
        var pct = num && typeof bestV === 'number' && bestV > 0 ? (o.lower ? bestV / Math.max(o.score, 1e-9) : o.score / bestV) : null;
        head1 += '<div class="hub-sub hub-best">' + icon('trophy') + t('Kỷ lục', 'Best') + ' <b>' + esc(f(bestV)) + '</b></div>' +
          (pct != null && pct < 1 ? '<div class="hub-cmp" role="img" aria-label="' + Math.round(pct * 100) + '%"><i style="--w:' + Math.max(3, Math.round(pct * 100)) + '%"></i></div><div class="hub-sub hub-gap">' + (o.lower ? t('Còn chậm hơn kỷ lục', 'Behind your best by') : t('Còn thiếu', 'Just')) + ' <b>' + esc(f(Math.abs(bestV - o.score))) + '</b>' + (o.lower ? '' : t(' để phá kỷ lục', ' short of your best')) + '</div>' : '');
      }
    }
    var body = '', row;
    if (o.lines && o.lines.length) body += statTiles(o.lines);
    if (sessionUnlocks.length) {
      var c = achCount();
      body += '<div class="hub-achs"><p class="hub-achs-h">' + icon('medal') + t('Thành tích mở khóa', 'Achievements unlocked') + (c ? '<em>' + c + '</em>' : '') + '</p>' + sessionUnlocks.map(function (a, i) { var d = achDesc(a); return '<div class="hub-achc" style="--i:' + i + '"><span class="hub-achc-i">' + esc(a.icon || '🏅') + '</span><span><b>' + esc(achName(a)) + '</b>' + (d ? '<small>' + esc(d) + '</small>' : '') + '</span></div>'; }).join('') + '</div>';
    }
    if (isRecord && !Core.settings().name) {
      body += '<label class="hub-name">' + t('Tên của bạn trên bảng điểm', 'Your name for the scoreboard') +
        '<input maxlength="16" data-name autocomplete="nickname" enterkeyhint="done" placeholder="' + t('Nhập tên', 'Enter name') + '"></label>';
    }
    // o.next: hàm sang màn kế tiếp (game có nhiều màn) → nút chính "Màn tiếp", "Chơi lại" thành nút phụ. Không còn nút "Game tiếp".
    var hasNext = typeof o.next === 'function';
    // [w19] thứ bậc rõ ràng: một nút chính thật lớn; "Chơi lại màn" là nút phụ vừa; "Game khác" chỉ là nút chữ nhỏ
    row = '<div class="hub-row hub-row-end' + (hasNext ? ' has-next' : '') + '">' + (hasNext ? btn('nextlv', o.nextLabel || t('Màn tiếp', 'Next level'), 'next', 'hub-primary hub-go') + btn('again', o.againLabel || t('Chơi lại màn', 'Replay level'), 'restart', 'hub-sec') : btn('again', o.againLabel || t('Chơi lại', 'Play again'), 'restart', 'hub-primary hub-go')) +
      (inFrame ? btn('other', t('Game khác', 'Other games'), 'grid', 'hub-other') : '') +
      (o.share ? btn('share', t('Chia sẻ', 'Share'), 'share', 'hub-share') : '') + '</div>';
    // Nội dung cuộn được nằm trong .hub-scroll; hàng nút ở ngoài nên luôn nhìn thấy.
    var box = el('div', 'hub-ov hub-ov-end hub-ov-' + kind, '<div class="hub-card hub-end hub-' + kind + '"><div class="hub-scroll"><div class="hub-end-head">' + head1 + '</div>' +
      (body ? '<div class="hub-end-body">' + body + '</div>' : '') + '</div>' + row + '</div>');
    sessionUnlocks = [];
    var nameSaved = false;
    function saveName() {
      var inp = box.querySelector('[data-name]');
      if (inp && inp.value.trim()) {
        var name = inp.value.trim().slice(0, 16);
        Core.setSettings({ name: name });
        Core.update('scores', function (all) {
          var l = all && all[slug] && all[slug][o.mode || 'default'];
          if (l && l[0]) l[0].n = name;
          return all;
        }, {});
        nameSaved = true;
      }
    }
    box.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'again') { saveName(); restart(); }
      else if (a.dataset.a === 'other') { saveName(); post('other'); }
      else if (a.dataset.a === 'nextlv') { saveName(); paused = false; gameIsOver = false; closeOverlay(); music.duck(false); post('pausestate', false); try { o.next(); } catch (er) { console.error(er); } }
      else if (a.dataset.a === 'share') share(typeof o.share === 'function' ? o.share() : o.share);
    });
    box.addEventListener('keydown', function (e) {
      var inp = e.target.closest && e.target.closest('[data-name]');
      if (!inp || e.key !== 'Enter') return;
      e.preventDefault(); saveName();
      if (nameSaved) { inp.parentNode.classList.add('saved'); toast(t('Đã lưu tên', 'Name saved')); var again = box.querySelector('[data-a="again"]'); if (again) again.focus(); }
    });
    // Điểm số đếm lên trong lúc thẻ hiện ra (chỉ với số nguyên, không áp dụng khi điểm thấp là tốt).
    function countUp() {
      var sc = box.querySelector('[data-score]');
      if (!sc || o.lower || typeof o.score !== 'number' || !isFinite(o.score) || Math.floor(o.score) !== o.score || o.score < 10 || Core.reducedMotion()) return;
      var t0 = performance.now() + 180, dur = Math.min(1100, 420 + String(o.score).length * 90);
      sc.textContent = f(0);
      (function stepUp(now) {
        if (!box.isConnected) return;
        var k = Math.max(0, Math.min(1, (now - t0) / dur)); k = 1 - Math.pow(1 - k, 3);
        try { sc.textContent = fmt(Math.round(o.score * k)); } catch (e) { sc.textContent = f(o.score); return; }
        if (k < 1) requestAnimationFrame(stepUp); else { sc.textContent = f(o.score); sc.classList.add('done'); }
      })(performance.now());
    }
    setTimeout(function () { showOverlay(box); countUp(); }, o.delay != null ? o.delay : 500);
    post('gameover', { score: o.score, won: !!o.won, record: !!isRecord });
    return r;
  }

  function started() {
    gameIsOver = false; hasStarted = true;
    Core.recordPlay(slug);
    post('started');
  }

  // ---------- Thử thách hằng ngày ----------
  var dKey = Core.dayKey();
  var daily = {
    key: dKey,
    seed: Core.hashStr(slug + ':' + dKey),
    rng: function () { return Core.rng(Core.hashStr(slug + ':' + dKey)); },
    done: function () { return Core.get('daily:' + slug + ':' + dKey, null); },
    complete: function (result) { Core.set('daily:' + slug + ':' + dKey, result || true); post('daily'); },
    label: function () { var p = dKey.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  };

  // ---------- Lỗi: hiện thông báo trong khung game, không ảnh hưởng cổng ----------
  var errShown = false;
  function reportError(err) {
    if (errShown) return;
    errShown = true;
    try { console.error('[Hub] game error', err); } catch (e) { /* */ }
    post('error', String(err && err.message || err));
    var box = el('div', 'hub-ov', '<div class="hub-card hub-err">' + badge('wrench', 'bad') + '<h2>' + t('Ối, game gặp lỗi', 'Oops, the game crashed') + '</h2>' +
      '<p class="hub-sub">' + t('Các game khác vẫn chơi bình thường.', 'Other games still work fine.') + '</p>' +
      '<div class="hub-row">' + btn('reload', t('Tải lại game', 'Reload game'), 'restart', 'hub-primary') +
      (inFrame ? btn('other', t('Game khác', 'Other games'), 'grid') : '') + '</div></div>');
    box.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'reload') root.location.reload(); else post('other');
    });
    ready(function () { showOverlay(box); });
  }
  // [w16-perf] không coi là "game hỏng" những lỗi vô hại hay gặp trên iPhone/iPad: vòng lặp ResizeObserver khi xoay/đổi cỡ,
  // "Script error." từ tiện ích trình duyệt, và các lời hứa bị từ chối vì trình duyệt chặn (phát âm thanh khi chưa chạm,
  // toàn màn hình, khóa xoay, rung…). Chỉ ghi cảnh báo, game vẫn chạy tiếp.
  function benign(x, msg) {
    var n = x && x.name, m = String(msg || (x && x.message) || x || '');
    return /ResizeObserver loop/i.test(m) || /^Script error\.?$/i.test(m) ||
      /^(NotAllowedError|AbortError|NotSupportedError|SecurityError|InvalidStateError)$/.test(n || '') ||
      /play\(\) (request|failed)|interrupted by a call to pause|user (didn't|did not) interact|not allowed by the user agent|fullscreen|orientation|wake ?lock/i.test(m);
  }
  root.addEventListener('error', function (e) {
    if (!e.error && benign(null, e.message)) { try { console.warn('[Hub] bỏ qua:', e.message); } catch (er) { /* */ } return; }
    if (e.filename && e.filename.indexOf(root.location.origin) !== 0 && !/^(blob:|data:)/.test(e.filename)) return;
    reportError(e.error || e.message);
  });
  root.addEventListener('unhandledrejection', function (e) {
    if (benign(e.reason)) { try { console.warn('[Hub] bỏ qua:', e.reason && (e.reason.name + ': ' + e.reason.message)); } catch (er) { /* */ } if (e.preventDefault) e.preventDefault(); return; }
    reportError(e.reason);
  });

  // ---------- Lệnh từ cổng game ----------
  root.addEventListener('message', function (e) {
    if (e.origin !== root.location.origin || !e.data || e.data.hub !== 1 || !e.data.cmd) return;
    var c = e.data.cmd;
    if (c === 'pause') pause();
    else if (c === 'resume') resume();
    else if (c === 'toggle-pause') { if (paused) resume(); else pause(); }
    else if (c === 'restart') restart();
    else if (c === 'settings') { Core.applyTheme(doc); applyVolumes(); emit('settings', Core.settings()); }
    else if (c === 'help') showHelp();
    else if (c === 'back') post('backres', handleBack());
    else if (c === 'safe') {
      // vùng tai thỏ / thanh home khi game chạy tràn viền (Siêu phẩm): Hub.safe {t,r,b,l} (px) + biến CSS --hub-sa-t/r/b/l + sự kiện 'safearea'
      var d = e.data.data || {}, ds = doc.documentElement.style;
      Hub.safe = { t: +d.t || 0, r: +d.r || 0, b: +d.b || 0, l: +d.l || 0 };
      ['t', 'r', 'b', 'l'].forEach(function (k) { ds.setProperty('--hub-sa-' + k, Hub.safe[k] + 'px'); });
      emit('safearea', Hub.safe);
    }
  });
  // phím trong câu điều khiển ("Space", "W A S D", "← →") vẽ thành phím
  function kbdText(s) { return esc(s).replace(/(^|[\s(\/,:])((?:Space|Enter|Esc|Shift|Ctrl|Tab|Backspace|WASD|[A-Z0-9]|[←→↑↓])(?=[\s),\/.:]|$))/g, '$1<kbd>$2</kbd>'); }
  function showHelp() {
    // game.json: "help" (tiếng Việt) + "help_en"; vẫn nhận dạng cũ { vi, en }
    var h = meta.help || '';
    var txt = typeof h === 'string' ? ((lang() === 'en' && meta.help_en) ? meta.help_en : h) : ((lang() === 'en' && h.en) ? h.en : (h.vi || ''));
    if (!txt) txt = (lang() === 'en' && meta.desc_en) ? meta.desc_en : (meta.desc || '');
    var gn = gameName(), c = meta.controls || {};
    var pick = function (k) { return (lang() === 'en' && c[k + '_en']) ? c[k + '_en'] : (c[k] || ''); };
    var groups = [['touch', icon('vibe'), t('Cảm ứng', 'Touch')], ['keyboard', icon('grid'), t('Bàn phím', 'Keyboard')]];
    if (!isTouch) groups.reverse();
    var ctl = groups.filter(function (g) { return pick(g[0]); }).map(function (g) {
      return '<div class="hub-ctl"><p class="hub-ctl-h">' + g[1] + g[2] + '</p><ul>' + String(pick(g[0])).split(/\s+·\s+/).map(function (l) { return '<li>' + kbdText(l) + '</li>'; }).join('') + '</ul></div>';
    }).join('');
    var paras = String(txt).split(/\n\s*\n/).filter(function (p) { return p.trim(); });
    var box = el('div', 'hub-ov', '<div class="hub-card hub-help">' + (gn ? head(icon('help') + t('Hướng dẫn', 'How to play'), esc(gn)) : badge('help') + '<h2>' + t('Hướng dẫn', 'How to play') + '</h2>') +
      '<div class="hub-scroll"><div class="hub-help-t">' + paras.map(function (p) { return '<p>' + esc(p.trim()) + '</p>'; }).join('') + '</div>' + (ctl ? '<div class="hub-ctls">' + ctl + '</div>' : '') + '</div>' +
      '<div class="hub-row">' + btn('ok', t('Đã hiểu', 'Got it'), 'check', 'hub-primary') + '</div></div>');
    // Mở hướng dẫn khi đang có thẻ khác (tạm dừng / kết thúc ván): đóng hướng dẫn thì trả lại đúng thẻ đó.
    var prev = overlay && overlay.classList.contains('hub-ov') && !overlay.querySelector('.hub-help') ? overlay : null;
    if (prev) { prev.remove(); overlay = null; } else if (!gameIsOver) pause(true);
    box.addEventListener('click', function (e) {
      if (!e.target.closest('[data-a]')) return;
      if (prev) { overlay = null; box.remove(); showOverlay(prev); } else { closeOverlay(); paused = true; resume(); }
    });
    showOverlay(box);
  }

  // Tải game.json để biết tên thành tích.
  try {
    fetch('game.json').then(function (r) { return r.json(); }).then(function (j) { for (var k in j) meta[k] = j[k]; emit('meta', meta); }).catch(function () { /* */ });
  } catch (e) { /* */ }

  // Chặn phóng to bằng chạm đúp / cử chỉ trong khung game.
  var lastTouch = 0;
  doc.addEventListener('touchend', function (e) {
    var now = Date.now();
    if (now - lastTouch < 300 && e.cancelable && !(e.target.closest && e.target.closest('input,select,textarea'))) e.preventDefault();
    lastTouch = now;
  }, { passive: false });
  doc.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  // Điện thoại: game gọi focus()/scrollIntoView() có thể kéo cả trang cổng game (khung ngoài) trôi xuống phần chi tiết bên dưới.
  // Giữ nguyên hành vi trong game, chỉ trả trang ngoài về đúng chỗ cũ (cùng nguồn nên đọc/ghi được vị trí cuộn).
  if (inFrame && isTouch) {
    var guard = function (fn) {
      return function () {
        var p = null, x = 0, y = 0;
        try { p = root.parent; x = p.scrollX; y = p.scrollY; } catch (e) { p = null; }
        var r = fn.apply(this, arguments);
        if (p && (p.scrollX !== x || p.scrollY !== y)) try { p.scrollTo(x, y); } catch (e) { /* */ }
        return r;
      };
    };
    var EP = root.Element && root.Element.prototype, HP = root.HTMLElement && root.HTMLElement.prototype;
    if (EP && EP.scrollIntoView) EP.scrollIntoView = guard(EP.scrollIntoView);
    if (HP && HP.focus) HP.focus = guard(HP.focus);
  }

  // ---------- [w22] Chơi online mỗi người một máy (Hub.net) ----------
  // Phần lớn mã nằm ở sdk/net.js, chỉ tải khi cần (game gọi Hub.net.lobby() hoặc mở link mời ?room=MÃ).
  // ?netmock=1: thử không cần máy chủ (BroadcastChannel giữa các thẻ cùng trình duyệt).
  var net = (function () {
    var qs = {}; try { root.location.search.replace(/^\?/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (kv) qs[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1)); }); } catch (e) { /* */ }
    var mock = qs.netmock === '1', impl = null, loading = null;
    function supported() {
      if (mock) return !!root.BroadcastChannel;
      return !!(root.RTCPeerConnection && root.fetch && root.Promise && navigator.onLine !== false && /^https?:$/.test(root.location.protocol));
    }
    function load() {
      if (impl) return Promise.resolve(impl);
      if (!loading) loading = new Promise(function (res, rej) {
        var sc = doc.createElement('script');
        sc.src = '../../sdk/net.js';
        sc.onload = function () {
          try { impl = root.HubNetImpl({ t: t, esc: esc, icon: icon, icons: ICONS, Core: Core, slug: slug, inFrame: inFrame, mock: mock, gameName: gameName, sound: sound, toast: toast, emit: emit, error: reportError, showOverlay: showOverlay, closeOverlay: closeOverlay }); res(impl); } catch (e) { rej(e); }
        };
        sc.onerror = function () { loading = null; rej(new Error('net.js')); };
        (doc.head || doc.documentElement).appendChild(sc);
      });
      return loading;
    }
    function fail() { toast(t('Không tải được phần chơi online – kiểm tra mạng rồi thử lại.', 'Could not load online play – check your connection.'), 3600); return null; }
    var code = String(qs.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (code.length === 6 && supported()) ready(function () { setTimeout(function () { load().then(function (i) { i.autoJoin(code); }, fail); }, 0); });
    return {
      get supported() { return supported(); },
      get room() { return impl ? impl.room : null; },
      get mock() { return mock; },
      lobby: function (o) {
        if (!supported()) { toast(navigator.onLine === false ? t('Cần có mạng để chơi online.', 'You need to be online to play online.') : t('Trình duyệt này chưa hỗ trợ chơi online.', 'This browser does not support online play.'), 3200); return Promise.resolve(null); }
        return load().then(function (i) { return i.lobby(o || {}); }, fail);
      },
      _impl: function () { return load(); }
    };
  })();

  var Hub = root.Hub = {
    slug: slug, meta: meta, inFrame: inFrame, isTouch: isTouch,
    form: form, on: on, onBack: onBack, started: started, pause: pause, resume: resume, exit: exitGame, restart: restart,
    get paused() { return paused; }, get over() { return gameIsOver; },
    loop: function (u, r, hz) { Hub._looping = true; return loop(u, r, hz); },
    fitCanvas: fitCanvas, sound: sound, music: music, vibrate: vibrate,
    input: { onDir: function (f) { dirCbs.push(f); }, onAction: function (f) { actCbs.push(f); }, swipe: swipe, pad: pad },
    saveScore: saveScore, best: function (mode) { return Core.best(slug, mode || 'default'); },
    scores: function (mode) { return Core.scores(slug, mode || 'default'); },
    unlock: unlock, unlocked: function () { return Core.unlocked(slug); },
    save: save, load: load, clearSave: clearSave,
    get settings() { return Core.settings(); },
    get reducedMotion() { return Core.reducedMotion(); },
    get: function (k, d) { return Core.get('g:' + slug + ':' + k, d); },
    set: function (k, v) { return Core.set('g:' + slug + ':' + k, v); },
    daily: daily, rng: Core.rng, gameOver: gameOver, toast: toast, share: share, t: t, lang: lang,
    error: reportError, net: net, _looping: false, textInput: false, idle: false, safe: { t: 0, r: 0, b: 0, l: 0 }
  };
  post('ready');
})(window);
