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
  O.onChange(function () { if (window.scrollX || window.scrollY) scrollTo(0, 0); if (!O.rot) vkClose(); });

  // ---- [w30] bàn phím trong game khi đang xoay 90° ----
  // Bàn phím của iOS/Android luôn mọc theo hướng MÀN HÌNH (dọc) → nằm ngang so với khung game đã xoay, che nửa game.
  // Khi html.rot90: không bao giờ để ô nhập chữ / hộp chọn nhận tiêu điểm thật; chạm vào → mở bàn phím vẽ trong khung game
  // (cùng hướng với game). Ngang thật / máy tính: vẫn dùng ô nhập gốc như cũ. Áp dụng cho MỌI ô trên trang (tìm kiếm, tên,
  // mã phòng online của Hub, tên trên bảng điểm…) vì bắt sự kiện ở cấp document.
  var VK = null, vkT = null;
  var isTxt = function (el) { return !!el && el.nodeType === 1 && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|tel|url|email|number|)$/.test(el.type || '')) && !el.readOnly && !el.disabled); };
  var isSel = function (el) { return !!el && el.tagName === 'SELECT' && !el.disabled; };
  var field = function (tg) { if (!tg || !tg.closest || (VK && VK.el.contains(tg))) return null; if (isTxt(tg) || isSel(tg)) return tg;
    var lb = tg.closest('label'); if (!lb) return null; var c = lb.control || lb.querySelector('input,select,textarea'); return isTxt(c) || isSel(c) ? c : null; };
  var tt = function (vi, en) { try { return window.Hub && Hub.t ? Hub.t(vi, en) : vi; } catch (e) { return vi; } };
  var fire = function (el, k) { el.dispatchEvent(new Event(k, { bubbles: true })); };
  // dấu thanh / dấu mũ tiếng Việt: thêm vào ký tự nguyên âm cuối của từ đang gõ (gõ lại cùng dấu = bỏ dấu)
  var TONES = ['\u0301', '\u0300', '\u0309', '\u0303', '\u0323'], VOW = /[aăâeêioôơuưy]/i;
  var MOD = { a: 'â', 'â': 'ă', 'ă': 'a', e: 'ê', 'ê': 'e', o: 'ô', 'ô': 'ơ', 'ơ': 'o', u: 'ư', 'ư': 'u' };
  var split = function (ch) { var d = ch.normalize('NFD'), t = ''; for (var i = 0; i < TONES.length; i++) if (d.indexOf(TONES[i]) >= 0) { t = TONES[i]; d = d.replace(t, ''); } return [d.normalize('NFC'), t]; };
  var tone = function (v, m) { for (var i = v.length - 1; i >= 0 && v[i] !== ' '; i--) { var b = split(v[i]); if (VOW.test(b[0])) return v.slice(0, i) + (b[0] + (b[1] === m ? '' : m)).normalize('NFC') + v.slice(i + 1); } return v; };
  var hat = function (v) { for (var i = v.length - 1; i >= 0 && v[i] !== ' '; i--) { var b = split(v[i]), lo = b[0].toLowerCase(), n = MOD[lo]; if (n) { if (b[0] !== lo) n = n.toUpperCase(); return v.slice(0, i) + (n + b[1]).normalize('NFC') + v.slice(i + 1); } } return v; };
  var dd = function (v) { var i = v.length - 1; while (i > 0 && v[i - 1] !== ' ') i--; var c = v[i], n = { d: 'đ', 'đ': 'd', D: 'Đ', 'Đ': 'D' }[c]; return n ? v.slice(0, i) + n + v.slice(i + 1) : v; };
  var css = function () { if (document.getElementById('vkcss')) return; var st = document.createElement('style'); st.id = 'vkcss'; st.textContent =
    '.vk{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:rgba(14,12,10,.97);border-top:1px solid rgba(255,214,150,.28);box-shadow:0 -10px 30px rgba(0,0,0,.6);' +
    'padding:6px max(8px,var(--sa-l,0px)) max(6px,var(--sa-b,0px)) max(8px,var(--sa-l,0px));touch-action:none;user-select:none;-webkit-user-select:none;font:600 15px/1 system-ui,-apple-system,sans-serif;color:#f4ead8;animation:vkIn .16s ease-out}' +
    '@keyframes vkIn{from{transform:translateY(40%);opacity:0}}' +
    '.vk-top{display:flex;align-items:center;gap:8px;margin:0 0 2px}.vk-d{flex:1;min-width:0;height:32px;display:flex;align-items:center;padding:0 12px;border-radius:9px;background:#000;border:1px solid rgba(255,214,150,.35);overflow:hidden;white-space:pre;font-weight:500;font-size:16px}' +
    '.vk-d i{display:inline-block;width:2px;height:20px;background:#ffcf7a;margin-left:1px;animation:vkC 1s steps(1) infinite}.vk-d s{text-decoration:none;opacity:.45}@keyframes vkC{50%{opacity:0}}' +
    '.vk-r{display:flex;gap:5px;margin-top:5px;justify-content:center}.vk b{flex:1 1 0;max-width:64px;height:clamp(28px,calc(var(--lh,400px)*.088),42px);display:grid;place-items:center;border-radius:7px;background:#2c2620;box-shadow:0 2px 0 #0006;font-weight:600;text-transform:none}' +
    '.vk b.on,.vk b:active{background:#6b4a22}.vk b.w{max-width:none;flex:2.2 1 0}.vk b.sp{max-width:none;flex:5 1 0}.vk b.k2{background:#3a3128;color:#ffd99a}.vk b.go{max-width:none;flex:2 1 0;background:#b0482a;color:#fff}' +
    '.vk-top b{flex:0 0 auto;max-width:none;padding:0 16px;height:32px}' +
    '.vk-l{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(0,0,0,.55);touch-action:none}.vk-l ul{list-style:none;margin:0;padding:6px;min-width:240px;max-width:80%;max-height:80%;overflow:auto;border-radius:12px;background:#1b1713;border:1px solid rgba(255,214,150,.3);font:600 16px system-ui,sans-serif;color:#f4ead8}' +
    '.vk-l li{padding:12px 16px;border-radius:8px}.vk-l li.on{background:#6b4a22;color:#fff}.vk-l li:active{background:#3a3128}';
    document.head.appendChild(st); };
  var ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  function vkOpen(inp) {
    vkClose(); css(); var up = /characters/.test(inp.getAttribute('autocapitalize') || ''), num = inp.type === 'number' || inp.type === 'tel' || inp.inputMode === 'numeric';
    var acc = !up && !num && inp.type !== 'search', max = inp.maxLength > 0 ? inp.maxLength : 64, shift = up;
    var el = document.createElement('div'); el.className = 'vk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', tt('Bàn phím', 'Keyboard'));
    var k = function (c, a, cls) { return '<b data-k="' + a + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + c + '</b>'; };
    // tìm kiếm: 3 hàng chữ + dấu cách cạnh ⌫ (thấp, còn thấy kết quả lọc phía trên) · tên: thêm hàng số + dấu tiếng Việt · mã phòng: chữ in hoa + số
    var draw = function () { var h = '<div class="vk-top"><div class="vk-d"></div>' + k(tt('Xóa hết', 'Clear'), 'clr', 'k2') + k(tt('Xong', 'Done'), 'ok', 'go') + '</div>', srch = inp.type === 'search';
      for (var r = srch ? 1 : 0; r < ROWS.length; r++) { if (num && r) break; h += '<div class="vk-r">' + (r === 3 && !up ? k('⇧', 'sh', 'w k2' + (shift ? ' on' : '')) : '');
        for (var i = 0; i < ROWS[r].length; i++) { var c = shift ? ROWS[r][i].toUpperCase() : ROWS[r][i]; h += k(c, '_' + c); } h += (r === 3 && (srch || up) ? k('␣', '_ ', 'w') : '') + (r === 3 || num ? k('⌫', 'bs', 'w k2') : '') + '</div>'; }
      if (acc) h += '<div class="vk-r">' + k('´', 't0', 'k2') + k('`', 't1', 'k2') + k('?', 't2', 'k2') + k('~', 't3', 'k2') + k('.', 't4', 'k2') + k('â ơ ư', 'hat', 'w k2') + k('đ', 'dd', 'k2') + k(tt('dấu cách', 'space'), '_ ', 'sp') + '</div>';
      el.innerHTML = h; show(); };
    var show = function () { var d = el.querySelector('.vk-d'); if (!d) return; var v = inp.value; d.textContent = ''; if (v) d.appendChild(document.createTextNode(v)); else { var s = document.createElement('s'); s.textContent = inp.placeholder || ''; d.appendChild(s); }
      d.insertBefore(document.createElement('i'), v ? null : d.firstChild); };
    var set = function (v) { if (v.length > max) v = v.slice(0, max); if (v === inp.value) return; inp.value = v; fire(inp, 'input'); show(); };
    var rep = 0, act = function (a) { var v = inp.value;
      if (a[0] === '_') { set(v + a.slice(1)); if (shift && !up) { shift = false; draw(); } }
      else if (a === 'bs') set(Array.from(v).slice(0, -1).join(''));
      else if (a === 'clr') set('');
      else if (a === 'sh') { shift = !shift; draw(); }
      else if (a[0] === 't') set(tone(v, TONES[+a[1]]));
      else if (a === 'hat') set(hat(v));
      else if (a === 'dd') set(dd(v));
      else if (a === 'ok') { vkClose(true); } };
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); var b = e.target.closest && e.target.closest('b[data-k]'); if (!b) return; var a = b.getAttribute('data-k');
      act(a); if (a === 'bs') { clearTimeout(rep); var go = function (ms) { rep = setTimeout(function () { act('bs'); go(70); }, ms); }; go(420); } });
    var stop = function () { clearTimeout(rep); }; el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop); el.addEventListener('pointerleave', stop);
    ['click', 'touchstart', 'touchend', 'mousedown'].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); if (t !== 'touchstart' || e.cancelable) e.preventDefault(); }, { passive: false }); });
    VK = { el: el, inp: inp, v0: inp.value }; document.body.appendChild(el); draw();
    // ô đang gõ bị gỡ khỏi trang (đổi màn) → đóng bàn phím
    vkT = setInterval(function () { if (VK && !VK.inp.isConnected) vkClose(); }, 400);
    // đưa ô nhập lên sát mép trên khung cuộn chứa nó → phần còn trống phía trên bàn phím hiện kết quả lọc ngay dưới ô (đệm đáy tạm = cao bàn phím)
    requestAnimationFrame(function () { if (!VK || VK.el !== el) return; var sc = null; for (var p = inp.parentElement; p && p !== document.body; p = p.parentElement) { var o = getComputedStyle(p).overflowY; if (o === 'auto' || o === 'scroll') { sc = p; break; } }
      if (!sc) return; var K = O.rect(el), R = O.rect(inp), S = O.rect(sc); VK.sc = sc; VK.pb = sc.style.paddingBottom; sc.style.paddingBottom = Math.round(K.height + 8) + 'px';
      sc.scrollTop += inp.type === 'search' ? R.top - Math.max(S.top, 0) - 6 : (R.top + R.bottom) / 2 - (Math.max(S.top, 0) + K.top) / 2; });
  }
  function vkClose(done) { clearInterval(vkT); if (!VK) return; var v = VK; VK = null; if (v.el.parentNode) v.el.parentNode.removeChild(v.el); if (v.sc) v.sc.style.paddingBottom = v.pb || '';
    if (v.inp.value !== v.v0) fire(v.inp, 'change'); if (done === true) v.inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })); }
  function selOpen(sel) { vkClose(); css(); var el = document.createElement('div'); el.className = 'vk-l'; var h = '<ul role="listbox">';
    for (var i = 0; i < sel.options.length; i++) { var o = sel.options[i]; if (o.disabled || o.hidden) continue; h += '<li role="option" data-i="' + i + '"' + (i === sel.selectedIndex ? ' class="on" aria-selected="true"' : '') + '>' + o.textContent.replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }) + '</li>'; }
    el.innerHTML = h + '</ul>'; // vuốt cuộn danh sách: bộ cuộn theo trục khung game ở trên lo (và chặn bấm nhầm khi vừa vuốt)
    el.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); var li = e.target.closest && e.target.closest('li'); if (li) { var i = +li.getAttribute('data-i'); if (sel.selectedIndex !== i) { sel.selectedIndex = i; fire(sel, 'input'); fire(sel, 'change'); } }
      if (el.parentNode) el.parentNode.removeChild(el); VK = null; });
    VK = { el: el, inp: sel, v0: sel.value }; document.body.appendChild(el); var on = el.querySelector('li.on'); if (on) on.scrollIntoView({ block: 'center' }); }
  // chạm vào ô: chặn tiêu điểm thật ngay từ touchstart (không bật bàn phím máy), nhấc tay không vuốt → mở bàn phím trong game
  var vs = null;
  document.addEventListener('touchstart', function (e) { vs = null; if (!O.rot) return; var t = e.target;
    if (VK && !VK.el.contains(t)) { vkClose(); }
    var f = field(t); if (!f) return; if (e.cancelable) e.preventDefault(); vs = { f: f, x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { capture: true, passive: false });
  document.addEventListener('touchmove', function (e) { if (vs && (Math.abs(e.touches[0].clientX - vs.x) > 10 || Math.abs(e.touches[0].clientY - vs.y) > 10)) vs = null; }, { capture: true, passive: true });
  document.addEventListener('touchend', function (e) { if (!vs || !O.rot) return; var f = vs.f; vs = null; if (e.cancelable) e.preventDefault(); if (isSel(f)) selOpen(f); else vkOpen(f); }, { capture: true, passive: false });
  // lỡ ô nào vẫn nhận tiêu điểm (bàn phím ngoài, label, mã tự focus…) → bỏ tiêu điểm, dùng bàn phím trong game
  document.addEventListener('focusin', function (e) { var t = e.target; if (!O.rot || !(isTxt(t) || isSel(t)) || (VK && VK.inp === t)) return; try { t.blur(); } catch (er) { /* */ } if (isSel(t)) selOpen(t); else vkOpen(t); }, true);
  O.vk = { open: function (el) { if (isSel(el)) selOpen(el); else vkOpen(el); }, close: vkClose, get on() { return !!VK; } };
  addEventListener('keydown', function (e) { if (!VK || !VK.el.classList.contains('vk')) return; if (e.key === 'Escape') { vkClose(); e.preventDefault(); } });
})();
