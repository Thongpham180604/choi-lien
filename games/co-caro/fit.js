// Bố cục theo khung: khi khung rộng hơn hẳn tỉ lệ game (iPad/máy tính nằm ngang) thì xếp các thanh chế độ/trạng thái thành cột
// sát cạnh canvas để canvas cao trọn khung; phần lề còn trống phủ ánh nền mờ lấy từ chính khung hình game thay vì khoảng trắng.
// Dùng: <script src="fit.js" data-cv="cv" defer></script> (canvas nằm trong một khối .area là con trực tiếp của .app)
(function () {
  var me = document.currentScript, id = (me && me.dataset.cv) || 'cv', GAP = +((me && me.dataset.gap) || 250);
  function init() {
    var cv = document.getElementById(id), area = cv && cv.parentElement, app = area && area.parentElement;
    if (!app || app === document.body || !window.ResizeObserver) return;
    var st = document.createElement('style');
    st.textContent = '.fitside{flex-flow:column wrap!important;align-content:center!important;justify-content:center!important;align-items:stretch!important;column-gap:clamp(10px,1.6vw,24px)!important}' +
      '.fitside>.fit-c{flex-direction:column!important;flex-wrap:nowrap!important;align-items:stretch!important;width:auto!important;max-width:240px!important;align-self:auto!important;border-radius:22px}' +
      '.fitside>.fit-c.fit-row{flex-direction:row!important;flex-wrap:wrap!important;justify-content:center!important}' +
      '.fitside>.fit-a{order:9;flex:none!important;height:100%!important;width:auto!important;aspect-ratio:var(--ar);max-width:calc(100% - ' + (GAP + 10) + 'px)!important}' +
      '.fit-host{position:relative;isolation:isolate}' +
      '.fit-host>.fit-amb{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;object-fit:cover;filter:blur(56px) saturate(1.3);opacity:.85;transform:scale(1.12);border-radius:0!important;box-shadow:none!important;margin:0!important}' +
      '@media (prefers-reduced-transparency:reduce){.fit-host>.fit-amb{display:none}}';
    document.head.appendChild(st);
    area.classList.add('fit-a'); app.classList.add('fit-host');
    var on = null, amb = null, tm = 0, ar = 0;
    function glow() { tm = 0; if (!amb || amb.hidden || document.hidden || !cv.width) return; try { amb.getContext('2d').drawImage(cv, 0, 0, amb.width, amb.height); } catch (e) { /* */ } }
    function ctl() { return Array.prototype.filter.call(app.children, function (el) { if (el === area || el === amb || el.hidden) return false; var cs = getComputedStyle(el); return cs.display !== 'none' && cs.position !== 'absolute' && cs.position !== 'fixed'; }); }
    function chk() {
      var w = app.clientWidth, h = app.clientHeight, cw = cv.clientWidth, ch = cv.clientHeight; if (!w || !h || !cw || !ch) return;
      if (!on) { ar = cw / ch; app.style.setProperty('--ar', ar.toFixed(4)); }
      var cs = ctl(), v = cs.length > 0 && h > 260 && w >= h * ar + GAP;
      Array.prototype.forEach.call(app.children, function (el) { var c = v && cs.indexOf(el) >= 0; el.classList.toggle('fit-c', c); if (c) el.classList.toggle('fit-row', el.childElementCount <= 3 && el.scrollWidth <= 240 && !/seg|modes|tabs/.test(el.className)); });
      if (v !== on) { on = v; app.classList.toggle('fitside', v); }
      var wide = Math.min(w / ar, h) * Math.min(w, h * ar) < w * h * 0.72;
      if (wide && !amb) { amb = document.createElement('canvas'); amb.className = 'fit-amb'; amb.setAttribute('aria-hidden', 'true'); amb.width = 40; amb.height = Math.max(8, Math.round(40 / ar)); app.insertBefore(amb, app.firstChild); setInterval(function () { if (!tm) tm = requestAnimationFrame(glow); }, 1000); setTimeout(function () { if (!tm) tm = requestAnimationFrame(glow); }, 300); } // [w30-perf] 1 lần/giây: mỗi lần chép khung hình lớn sang ảnh mờ là một lần đọc ngược GPU (4 lần/giây làm khựng cờ trên điện thoại)
      if (amb) amb.hidden = !wide;
    }
    new ResizeObserver(chk).observe(app); new ResizeObserver(chk).observe(cv);
    new MutationObserver(chk).observe(app, { childList: true, attributes: true, subtree: false, attributeFilter: ['hidden'] });
    Array.prototype.forEach.call(app.children, function (el) { if (el !== area) new MutationObserver(chk).observe(el, { attributes: true, attributeFilter: ['hidden'] }); });
    chk(); setTimeout(chk, 300); setTimeout(chk, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
