// Chiến Hồn – tự xoay ngang trên điện thoại (chạy sớm, trước khi trang vẽ lần đầu).
// iPhone không có screen.orientation.lock / Fullscreen API → khi máy đang cầm DỌC, cả game (body) được xoay 90° bằng CSS
// (rộng/cao đổi chỗ) để chơi ngang mà không cần xoay máy. Máy cầm ngang thật → vẽ bình thường.
// html.rot90: đang xoay · html.ph: điện thoại cảm ứng · html.phl: bố cục điện thoại NGANG (thật hoặc đã xoay).
// Toạ độ chạm: ChOrient.toLocal(clientX, clientY) → toạ độ trong khung game (đã xoay); ChOrient.rect(el) → khung của phần tử theo toạ độ đó.
(function () {
  var de = document.documentElement, KEY = 'cl:g:chien-hon:rot';
  var coarse = false; try { coarse = matchMedia('(pointer: coarse)').matches; } catch (e) { coarse = 'ontouchstart' in window; }
  var phone = coarse && Math.min(screen.width || 1e4, screen.height || 1e4) <= 600;
  var O = window.ChOrient = { phone: phone, rot: false, sw: innerWidth, sh: innerHeight, w: innerWidth, h: innerHeight,
    // bật/tắt (Cài đặt → "Tự xoay ngang"); mặc định bật
    get on() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } },
    set on(v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* */ } O.update(true); },
    toLocal: function (x, y) { return O.rot ? [y, O.sw - x] : [x, y]; },
    rect: function (el) { var r = el.getBoundingClientRect(); if (!O.rot) return r; var l = r.top, t = O.sw - r.right; return { left: l, top: t, right: l + r.height, bottom: t + r.width, width: r.height, height: r.width, x: l, y: t }; },
    subs: [], onChange: function (fn) { O.subs.push(fn); },
    update: update };
  var typing = function () { var a = document.activeElement; return !!a && (a.tagName === 'INPUT' && a.type !== 'range' && a.type !== 'checkbox' || a.tagName === 'TEXTAREA'); };
  function update(force) {
    var sw = innerWidth, sh = innerHeight; if (!sw || !sh) return;
    // đang gõ chữ: bàn phím ảo làm khung thấp đi → không đổi hướng giữa chừng
    var rot = phone && O.on && sh > sw; if (!force && typing() && rot !== O.rot) rot = O.rot;
    var ch = rot !== O.rot || sw !== O.sw || sh !== O.sh;
    O.rot = rot; O.sw = sw; O.sh = sh; O.w = rot ? sh : sw; O.h = rot ? sw : sh;
    de.classList.toggle('rot90', rot); de.classList.toggle('ph', phone); de.classList.toggle('phl', phone && O.w > O.h);
    if (rot) { de.style.setProperty('--lw', sh + 'px'); de.style.setProperty('--lh', sw + 'px'); } else { de.style.removeProperty('--lw'); de.style.removeProperty('--lh'); }
    if (ch || force) for (var i = 0; i < O.subs.length; i++) try { O.subs[i](O); } catch (e) { /* */ }
  }
  // iPhone: không có Fullscreen API (chỉ video) → nút toàn màn hình vô dụng, ẩn đi (html.nofs) · ứng dụng thêm vào Màn hình chính đã toàn màn hình sẵn
  var sa = false; try { sa = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches; } catch (e) { /* */ }
  de.classList.toggle('nofs', sa || !(de.requestFullscreen || de.webkitRequestFullscreen));
  O.rot = null; update(true);
  // iOS Safari bỏ qua user-scalable=no: chặn cử chỉ chụm phóng to (gesturestart chỉ có trên WebKit); chạm đúp đã chặn bằng touch-action trong CSS
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
  var later = function () { update(); requestAnimationFrame(function () { update(); }); setTimeout(update, 120); setTimeout(update, 400); };
  addEventListener('resize', later); addEventListener('orientationchange', later); addEventListener('pageshow', later);
  if (window.visualViewport) visualViewport.addEventListener('resize', function () { update(); });

  // ---- cuộn bằng ngón tay khi đang xoay 90° ----
  // Chrome (Android) chọn khung cuộn theo trục MÀN HÌNH nhưng cuộn theo trục đã xoay → danh sách lồng nhau (hàng thẻ cuộn ngang trong trang cuộn dọc)
  // không cuộn được, vuốt ngang màn hình còn kích hoạt "vuốt để quay lại". Khi xoay: tự cuộn bằng JS theo trục của khung game
  // (quán tính kiểu iOS), thanh trượt (range) kéo theo trục x của khung. Không xoay → trình duyệt tự lo như cũ.
  var drag = null, mom = 0, noClick = 0;
  var canScroll = function (el, ax, dir) { var cs = getComputedStyle(el), ov = ax === 'x' ? cs.overflowX : cs.overflowY; if (ov !== 'auto' && ov !== 'scroll') return false;
    if (ax === 'x') return dir < 0 ? el.scrollLeft > 0 : el.scrollLeft < el.scrollWidth - el.clientWidth - 1; return dir < 0 ? el.scrollTop > 0 : el.scrollTop < el.scrollHeight - el.clientHeight - 1; };
  var pickScroller = function (tg, ax, dir) { for (var el = tg; el && el !== document.body && el.nodeType === 1; el = el.parentElement) if (canScroll(el, ax, dir)) return el; return null; };
  var tOf = function (e) { if (!drag) return null; for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === drag.id) return e.changedTouches[i]; return null; };
  var setRange = function (r, t) { var p = O.toLocal(t.clientX, t.clientY), R = O.rect(r), mn = +r.min || 0, mx = r.max === '' ? 100 : +r.max, st = +r.step || 1, f = Math.max(0, Math.min(1, (p[0] - R.left) / Math.max(1, R.width)));
    var v = Math.round((mn + f * (mx - mn) - mn) / st) * st + mn; v = Math.max(mn, Math.min(mx, +v.toFixed(6))); if (+r.value !== v) { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); drag.chg = 1; } };
  var stopMom = function () { if (mom) cancelAnimationFrame(mom); mom = 0; };
  document.addEventListener('touchstart', function (e) { if (!O.rot) return; stopMom(); var t = e.changedTouches[0], tg = e.target;
    if (drag || e.touches.length > 1 || !tg || !tg.closest || tg.closest('#cv')) { if (e.touches.length > 1) drag = null; return; }
    drag = { id: t.identifier, x: t.clientX, y: t.clientY, tg: tg, ax: null, el: null, moved: false, hist: [], range: tg.matches('input[type=range]') ? tg : null };
    if (drag.range) setRange(drag.range, t); }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (e) { if (!O.rot || !drag) return; var t = tOf(e); if (!t) return;
    var dlx = t.clientY - drag.y, dly = drag.x - t.clientX; // màn hình → khung game: x khung = y màn, y khung = −x màn
    if (drag.range) { if (e.cancelable) e.preventDefault(); setRange(drag.range, t); return; }
    if (!drag.moved) { if (Math.abs(dlx) < 5 && Math.abs(dly) < 5) return; drag.moved = true; drag.ax = Math.abs(dlx) > Math.abs(dly) ? 'x' : 'y';
      var d0 = drag.ax === 'x' ? -dlx : -dly; drag.el = pickScroller(drag.tg, drag.ax, d0 > 0 ? 1 : -1); drag.lx = dlx; drag.ly = dly; }
    if (e.cancelable) e.preventDefault();
    var now = performance.now(), d = drag.ax === 'x' ? dlx - drag.lx : dly - drag.ly; drag.lx = dlx; drag.ly = dly;
    if (drag.el) { if (drag.ax === 'x') drag.el.scrollLeft -= d; else drag.el.scrollTop -= d; }
    drag.hist.push([now, d]); while (drag.hist.length > 1 && now - drag.hist[0][0] > 90) drag.hist.shift(); }, { capture: true, passive: false });
  var end = function (e) { if (!drag) return; var t = tOf(e); if (!t) return; var D = drag; drag = null;
    if (D.range) { if (D.chg) D.range.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (!D.moved) return; noClick = performance.now() + 350;
    if (!D.el || e.type === 'touchcancel') return; var sum = 0, t0 = D.hist.length ? D.hist[0][0] : 0, span = Math.max(16, performance.now() - t0); for (var i = 0; i < D.hist.length; i++) sum += D.hist[i][1];
    var v = -sum / span, el = D.el, ax = D.ax, last = performance.now(); if (Math.abs(v) < 0.15 || performance.now() - (D.hist.length ? D.hist[D.hist.length - 1][0] : 0) > 80) return;
    v = Math.max(-6, Math.min(6, v));
    var step = function (now) { var dt = Math.min(40, now - last); last = now; if (ax === 'x') el.scrollLeft += v * dt; else el.scrollTop += v * dt; v *= Math.pow(0.9965, dt); mom = Math.abs(v) > 0.02 ? requestAnimationFrame(step) : 0; };
    mom = requestAnimationFrame(step); };
  document.addEventListener('touchend', end, { capture: true, passive: true }); document.addEventListener('touchcancel', end, { capture: true, passive: true });
  // vừa vuốt cuộn xong: nhấc tay không được tính là bấm vào thẻ/nút bên dưới
  document.addEventListener('click', function (e) { if (O.rot && performance.now() < noClick) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('wheel', stopMom, { passive: true });
  // iOS cuộn cả trang để đưa ô nhập lên trên bàn phím → gõ xong kéo trang về gốc (khung game không bị lệch)
  document.addEventListener('focusout', function () { setTimeout(function () { if (window.scrollX || window.scrollY) scrollTo(0, 0); update(); }, 60); });
  // xoay → trang có thể còn bị cuộn lệch (iOS) → kéo về gốc
  O.onChange(function () { if (window.scrollX || window.scrollY) scrollTo(0, 0); });
})();
