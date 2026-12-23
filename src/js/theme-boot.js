/* Áp chủ đề ngay khi tải để tránh nháy màu (CSP không cho script nội tuyến).
   Thêm: thanh trạng thái/thanh địa chỉ (theme-color) theo đúng chủ đề đang dùng – kể cả khi người chơi chọn khác chủ đề hệ thống –
   và màn hình chờ iPhone/iPad (apple-touch-startup-image) đúng máy, đúng chủ đề khi "Thêm vào MH chính". */
(function (d) {
  'use strict';
  try { window.HubCore.applyTheme(d); } catch (e) { /* */ }
  var root = d.documentElement, head = d.head;
  var COL = { dark: '#08080d', light: '#f3f3f7' };
  function tint() {
    // [w28] đang chơi đắm chìm (play.js đặt html.gp-imm + --gp-bg): thanh trạng thái cùng màu nền tối của game
    var c = root.classList.contains('gp-imm') ? (root.style.getPropertyValue('--gp-bg').trim() || '#000') : COL[root.getAttribute('data-theme')] || COL.dark;
    if (c === tint.c) return; tint.c = c;
    var ms = head.querySelectorAll('meta[name="theme-color"]');
    if (!ms.length) { var m = d.createElement('meta'); m.name = 'theme-color'; head.appendChild(m); ms = [m]; }
    for (var i = 0; i < ms.length; i++) { ms[i].removeAttribute('media'); ms[i].content = c; }
    splash();
  }
  // Ảnh màn hình chờ có sẵn (điểm ảnh thật, chiều dọc): icons/splash/<chủ đề>-<rộng>x<cao>.png; iPad có cả chiều ngang
  var PH = '640x1136 750x1334 1242x2208 1125x2436 828x1792 1242x2688 1170x2532 1284x2778 1179x2556 1290x2796 1206x2622 1320x2868';
  var PAD = '1488x2266 1536x2048 1620x2160 1640x2360 1668x2388 2048x2732';
  var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function splash() {
    if (!ios || !head.querySelector('link[rel="manifest"]')) return;
    var dpr = window.devicePixelRatio || 1, w = Math.round(Math.min(screen.width, screen.height) * dpr), h = Math.round(Math.max(screen.width, screen.height) * dpr);
    var k = w + 'x' + h, pad = PAD.indexOf(k) >= 0;
    if (!pad && PH.indexOf(k) < 0) return;
    var th = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    var old = head.querySelectorAll('link[rel="apple-touch-startup-image"]');
    for (var i = 0; i < old.length; i++) old[i].remove();
    var add = function (file, media) { var l = d.createElement('link'); l.rel = 'apple-touch-startup-image'; l.href = 'icons/splash/' + th + '-' + file + '.png'; if (media) l.media = media; head.appendChild(l); };
    if (pad) { add(k, '(orientation: portrait)'); add(h + 'x' + w, '(orientation: landscape)'); } else add(k);
  }
  tint();
  // [w26-perf] content-visibility cho các khối trang chủ ngoài màn hình (app.css .cv): chỉ trình duyệt không phải WebKit
  try { if (navigator.vendor !== 'Apple Computer, Inc.' && window.CSS && CSS.supports('content-visibility', 'auto')) root.classList.add('cv'); } catch (e) { /* */ }
  // [w26-perf] link mở thẳng vào trang game (tải lại khi đang chơi, link mời chơi online, lối tắt): tải song song ngay từ đầu
  // mã trang chơi (app.js nạp trễ chúng) và SDK của khung game – không phải đợi app.js chạy xong mới bắt đầu tải
  if (/^#\/g\/[a-z0-9-]/.test(location.hash)) {
    var pl = function (rel, href, as) { var l = d.createElement('link'); l.rel = rel; l.href = href; if (as) l.as = as; head.appendChild(l); };
    pl('preload', 'css/pages.css', 'style'); pl('preload', 'css/play.css', 'style');
    pl('preload', 'js/pages.js', 'script'); pl('preload', 'js/play.js', 'script');
    pl('prefetch', 'sdk/hub.css'); pl('prefetch', 'sdk/hub.js');
  }
  // đổi chủ đề trong trang (nút mặt trăng/mặt trời, Cài đặt) → đổi màu thanh trạng thái theo
  try { new MutationObserver(tint).observe(root, { attributes: true, attributeFilter: ['data-theme', 'class'] }); } catch (e) { /* */ }
})(document);
