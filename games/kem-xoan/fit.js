/* Bố cục vừa khung (w16): khung chơi canvas luôn chiếm tối đa chỗ trống mà tỉ lệ của nó cho phép.
   So sánh hai cách xếp – thanh chế độ/HUD ở trên (dọc) hoặc thành cột sát bên canvas (ngang) – và chọn cách cho canvas to hơn;
   tự tính lại khi đổi kích thước/xoay máy, vào/thoát toàn màn hình. Canvas tự co giãn (Hub.fitCanvas) theo vùng .area. */
(function () {
  'use strict';
  var cv = document.getElementById('cv'); if (!cv || !window.ResizeObserver) return;
  var area = cv.parentElement, P = area && area.parentElement; if (!P) return;
  var lastAr = 0, raf = 0, mo = new MutationObserver(function () { req(); });
  function px(v) { return parseFloat(v) || 0; }
  function ratio() { var w = px(cv.style.width) || cv.clientWidth, h = px(cv.style.height) || cv.clientHeight; return w > 0 && h > 0 ? (cv._rot ? h / w : w / h) : 0; }
  function sibs() { var out = []; for (var i = 0; i < P.children.length; i++) { var e = P.children[i]; if (e === area || /^(SCRIPT|CANVAS|TEMPLATE)$/.test(e.tagName) || e.hidden) continue; var cs = getComputedStyle(e); if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') continue; if (!e.childElementCount && !e.textContent.trim()) continue; out.push(e); } return out; }
  function setRow(on, w) { P.classList.toggle('fit-row', on); P.classList.toggle('fit-col', !on); area.style.width = on ? w + 'px' : ''; }
  function apply() {
    raf = 0; var a = ratio(); if (!a) return;
    var cs = getComputedStyle(P); if (cs.display !== 'flex') return;
    P.classList.add('fit-on'); cs = getComputedStyle(P); var W = P.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight), H = P.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom);
    var s = sibs(); lastAr = a;
    if (!s.length || W < 60 || H < 60) { setRow(false); mo.takeRecords(); return; }
    setRow(false);
    var gap = px(getComputedStyle(P).rowGap), used = 0;
    s.forEach(function (e) { used += e.getBoundingClientRect().height + gap; });
    var colW = Math.min(W, (H - used) * a);
    setRow(true, 1);
    var cg = px(getComputedStyle(P).columnGap), side = 0;
    s.forEach(function (e) { side += e.getBoundingClientRect().width + cg; });
    var rowW = Math.floor(Math.min(W - side, H * a));
    setRow(rowW > colW * 1.04 && rowW > 120, rowW);
    mo.takeRecords();
  }
  function req() { if (!raf) raf = requestAnimationFrame(apply); }
  var ro = new ResizeObserver(req);
  function watch() { ro.disconnect(); ro.observe(P); for (var i = 0; i < P.children.length; i++) if (P.children[i] !== area) ro.observe(P.children[i]); }
  watch();
  // canvas đổi tỉ lệ (đổi chế độ/màn) → xếp lại; đổi cỡ cùng tỉ lệ thì bỏ qua (tránh vòng lặp)
  new ResizeObserver(function () { var a = ratio(); if (a && Math.abs(a - lastAr) > lastAr * 0.01) req(); }).observe(cv);
  // thêm/bớt/ẩn thanh → xếp lại
  mo.observe(P, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(function () { watch(); req(); }).observe(P, { childList: true });
  addEventListener('resize', req); addEventListener('orientationchange', function () { setTimeout(req, 250); });
  req();
})();
