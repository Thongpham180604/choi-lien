/* GameGame – thẻ xem trước khi rê chuột lên thẻ game (chỉ máy tính có chuột). Nạp trễ từ app.js để trang chủ nhẹ. [w15-home] */
(function () {
  'use strict';
  var G = window.GG; if (!G || G.pv) return;
  var Core = G.Core, I = G.I, t = G.t, esc = G.esc, ic = G.ic;
  var pv = null, hideT = 0, cur = null;
  function hide(now) {
    clearTimeout(hideT);
    if (!pv || !pv.classList.contains('on')) { cur = null; return; }
    var f = function () { pv.classList.remove('on'); cur = null; };
    if (now) f(); else hideT = setTimeout(f, 140);
  }
  function desc(g) { return I.pick(g, 'desc') || g.desc || ''; }
  function fill(g) {
    var best = Core.best(g.slug, g.cardMode || '_best'), got = G.achGot(g.slug), n = g.achN || 0, d = desc(g), lp = G.lastPlayed(g.slug), save = G.hasSave(g.slug), fav = G.isFav(g.slug);
    pv.style.setProperty('--hue', G.hueOf(g));
    pv.innerHTML = '<a class="pv-art" href="#/g/' + g.slug + '" tabindex="-1"><img src="' + G.art(g, true) + '" alt="" width="320" height="240">' +
      '<span class="pv-bd">' + (g.premium ? '<span class="bdg bdg-prem">' + ic('gem') + t('premTag') + '</span>' : G.isNew(g) ? '<span class="bdg bdg-new">' + t('new') + '</span>' : '') +
      (g.daily ? '<span class="bdg bdg-daily">' + ic('cal') + (G.en() ? 'Daily' : 'Hằng ngày') + '</span>' : '') + '</span>' +
      '<span class="card-play">' + ic('play') + '</span></a>' +
      '<div class="pv-b"><b class="pv-n">' + esc(G.gName(g)) + '</b><div class="pv-m"><span class="cat">' + ic(G.catIc(g.cat)) + esc(G.catShort(g.cat)) + '</span><span>' + ic('clock') + esc(g.duration) + '′</span><span>' + ic(G.plIc(g)) + G.plTxt(g) + '</span>' +
      (g.touch ? '<span title="' + t('touch') + '">' + ic('touch') + '</span>' : '') + (g.keyboard ? '<span title="' + t('keyboard') + '">' + ic('keyboard') + '</span>' : '') + (g.gamepad ? '<span title="Gamepad">' + ic('pad') + '</span>' : '') + '</div>' +
      (d ? '<p class="pv-d">' + esc(d) + '</p>' : '<p class="pv-d sk"></p>') +
      (n ? '<div class="pv-p"><span class="bar"><i style="width:' + Math.round(got * 100 / n) + '%"></i></span><em>' + ic('medal') + got + '/' + n + '</em></div>' : '') +
      (best != null || lp ? '<div class="pv-s">' + (best != null ? '<span class="pv-best">' + ic('trophy') + esc(G.fmtScore(g, best, g.cardMode)) + '</span>' : '') + (lp ? '<span>' + ic('history') + G.ago(lp) + '</span>' : '') + '</div>' : '') +
      '<div class="pv-a"><a class="btn primary sm" href="#/g/' + g.slug + '">' + ic('play') + (save ? t('playing') : t('playNow')) + '</a>' +
      '<button class="btn sm icon' + (fav ? ' faved' : '') + '" data-pvfav aria-pressed="' + fav + '" aria-label="' + t('fav') + '" title="' + t('fav') + '">' + ic('heart') + '</button></div></div>';
  }
  function show(c) {
    var g = G.by()[c.dataset.slug]; if (!g) return;
    clearTimeout(hideT);
    if (!pv) {
      pv = document.createElement('div'); pv.className = 'pv'; pv.setAttribute('aria-hidden', 'true'); document.body.appendChild(pv);
      pv.addEventListener('mouseenter', function () { clearTimeout(hideT); });
      pv.addEventListener('mouseleave', function () { hide(); });
      pv.addEventListener('click', function (e) {
        var f = e.target.closest('[data-pvfav]');
        if (f) { var on = G.toggleFav(cur ? cur.dataset.slug : ''); f.classList.toggle('faved', on); f.setAttribute('aria-pressed', on); G.toast(t(on ? 'favAdded' : 'favRemoved')); return; }
        if (e.target.closest('a')) { var im = pv.querySelector('img'); if (im) G.morphFrom(im); hide(true); }
      });
    }
    cur = c; fill(g);
    if (!desc(g) && !G.sidxOK()) G.sidx(function () { if (cur === c) { var p = pv.querySelector('.pv-d'); if (p) { p.className = 'pv-d'; p.textContent = desc(g); } } });
    var r = c.querySelector('.card-art').getBoundingClientRect(), W = Math.max(300, Math.min(360, r.width * 1.55));
    var x = r.left + r.width / 2 - W / 2, vw = document.documentElement.clientWidth;
    x = Math.max(12, Math.min(vw - W - 12, x));
    pv.style.width = W + 'px'; pv.style.left = (x + scrollX) + 'px'; pv.style.top = (r.top + scrollY - 18) + 'px';
    pv.style.transformOrigin = (r.left + r.width / 2 - x) + 'px 30%';
    pv.classList.add('on');
    // không tràn đáy màn hình
    var pr = pv.getBoundingClientRect();
    if (pr.bottom > innerHeight - 8) pv.style.top = Math.max(scrollY + 70, scrollY + innerHeight - pr.height - 12) + 'px';
  }
  G.pv = { show: show, hide: hide, card: function () { return cur; }, keep: function () { clearTimeout(hideT); }, inside: function (el) { return !!(el && pv && pv.contains(el)); } };
})();
