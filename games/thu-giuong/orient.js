// Thủ Giường – điện thoại cầm dọc: xoay cả game 90° bằng CSS để luôn chơi ngang (iPhone không khoá hướng được)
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
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
})();
