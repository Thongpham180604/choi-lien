// Bed War – điện thoại cầm dọc: xoay cả game 90° bằng CSS để luôn chơi ngang (iPhone không khoá hướng được)
(function () {
  var de = document.documentElement;
  var coarse = false; try { coarse = matchMedia('(pointer: coarse)').matches; } catch (e) { coarse = 'ontouchstart' in window; }
  var phone = coarse && Math.min(screen.width || 1e4, screen.height || 1e4) <= 600;
  var O = window.TGOrient = { phone: phone, touch: coarse, rot: false, w: innerWidth, h: innerHeight, sw: innerWidth, sh: innerHeight, subs: [],
    toLocal: function (x, y) { return O.rot ? [y, O.sw - x] : [x, y]; },
    onChange: function (f) { O.subs.push(f); } };
  function update() {
    var sw = innerWidth, sh = innerHeight; if (!sw || !sh) return;
    var rot = phone && sh > sw; var ch = rot !== O.rot || sw !== O.sw || sh !== O.sh;
    O.rot = rot; O.sw = sw; O.sh = sh; O.w = rot ? sh : sw; O.h = rot ? sw : sh;
    de.classList.toggle('rot90', rot); de.classList.toggle('touch', coarse); de.classList.toggle('phone', phone);
    if (rot) { de.style.setProperty('--lw', sh + 'px'); de.style.setProperty('--lh', sw + 'px'); } else { de.style.removeProperty('--lw'); de.style.removeProperty('--lh'); }
    if (ch) for (var i = 0; i < O.subs.length; i++) try { O.subs[i](O); } catch (e) { /* */ }
  }
  O.update = update; O.rot = null; update();
  var later = function () { update(); setTimeout(update, 120); setTimeout(update, 400); };
  addEventListener('resize', later); addEventListener('orientationchange', later);
  if (window.visualViewport) visualViewport.addEventListener('resize', update);
  // [move] chống phóng to giữa trận (iPad/iPhone): Safari bỏ qua user-scalable=no → chặn tận gốc mọi đường phóng to trong khung game:
  //  · cử chỉ chụm 2 ngón (gesturestart/change/end của WebKit) và mọi touchmove có ≥ 2 ngón (ngón cái giữ cần + ngón kia vuốt trên thanh đồ,
  //    bản đồ nhỏ, cửa hàng… trước đây lọt ra trang ngoài thành phóng to) – không chặn touchstart nên chạm nút / click vẫn ăn
  //  · chạm đúp: dblclick (touch-action đã là none/pan ở CSS)
  //  · chạy thẳng (không trong cổng game): thẻ viewport khoá tỉ lệ; nếu vẫn bị phóng (visualViewport.scale > 1) thì ghi lại thẻ để Safari trả về 1
  var noZoom = function (e) { if (e.cancelable) e.preventDefault(); };
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) { document.addEventListener(ev, noZoom, { passive: false, capture: true }); });
  document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false, capture: true });
  document.addEventListener('dblclick', function (e) { var t = e.target; if (!(t && t.closest && t.closest('input,textarea,select,[contenteditable]'))) noZoom(e); }, { passive: false, capture: true });
  var top = false; try { top = window.top === window; } catch (e) { /* */ }
  if (top && window.visualViewport) {
    var vm = document.querySelector('meta[name=viewport]'), base = vm ? vm.getAttribute('content') : '', fixT = 0;
    var unzoom = function () {
      if (!vm || !(visualViewport.scale > 1.01)) return; var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
      vm.setAttribute('content', base.replace(/,?\s*maximum-scale=[^,]*/, '') + ', maximum-scale=1.0001'); setTimeout(function () { vm.setAttribute('content', base); }, 60);
    };
    // [w40-ios] đợi Safari phóng xong (160 ms không còn resize) rồi trả về đúng một lần – ghi thẻ giữa lúc đang phóng làm trang giật qua lại
    visualViewport.addEventListener('resize', function () { if (!(visualViewport.scale > 1.01)) return; clearTimeout(fixT); fixT = setTimeout(unzoom, 160); });
  }
})();
