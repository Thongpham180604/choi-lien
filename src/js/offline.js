/* Trang ngoại tuyến: liệt kê các game đã lưu trên máy (chơi được không cần mạng), tự tải lại khi có mạng. */
(function () {
  'use strict';
  var Core = window.HubCore;
  var en = false;
  try { en = Core.settings().lang === 'en'; } catch (e) { /* */ }
  var inFrame = false;
  try { inFrame = window.top !== window; } catch (e) { inFrame = true; }
  var T = en ? {
    title: 'You are offline', frameTitle: 'This game is not saved for offline play yet',
    sub: 'No problem – games saved on this device still work. The page continues by itself when you are back online.',
    frameSub: 'Connect once to save it, or pick one of the games below that already work without internet.',
    wait: 'Waiting for a connection…', back: 'Back online – loading…', retry: 'Try again', home: 'Home',
    list: 'Play now, no internet needed', n: '{n} games', n1: '1 game', ready: 'Saved',
    empty: 'No games are saved yet. Next time you are online, open <b>Settings → Download all for offline</b> – or simply open a game once and it is kept.',
    doc: 'Offline · GameGame'
  } : {
    title: 'Bạn đang ngoại tuyến', frameTitle: 'Game này chưa được lưu để chơi offline',
    sub: 'Không sao cả – các game đã lưu trên máy vẫn chơi được bình thường. Khi có mạng lại, trang sẽ tự tải tiếp.',
    frameSub: 'Hãy kết nối mạng một lần để lưu game, hoặc chọn một game bên dưới – các game này chơi được ngay không cần mạng.',
    wait: 'Đang chờ kết nối mạng…', back: 'Đã có mạng – đang tải…', retry: 'Thử lại', home: 'Về trang chủ',
    list: 'Chơi ngay, không cần mạng', n: '{n} game', n1: '1 game', ready: 'Đã lưu',
    empty: 'Chưa có game nào được lưu. Lần tới có mạng, vào <b>Cài đặt → Tải tất cả để chơi offline</b> – hoặc chỉ cần mở một game một lần là game được giữ lại.',
    doc: 'Ngoại tuyến · GameGame'
  };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  document.title = T.doc;
  if (inFrame) document.documentElement.classList.add('in-frame');
  $('oflT').textContent = inFrame ? T.frameTitle : T.title;
  $('oflS').textContent = inFrame ? T.frameSub : T.sub;
  $('oflWaitT').textContent = T.wait;
  $('oflRetryT').textContent = T.retry;
  $('oflHomeT').textContent = T.home;
  $('oflGT').textContent = T.list;
  // liên kết thoát khỏi khung game: mở ở cửa sổ chính
  if (inFrame) document.querySelectorAll('[data-top]').forEach(function (a) { a.target = '_top'; });

  function retry() { location.reload(); }
  $('oflRetry').addEventListener('click', retry);
  window.addEventListener('online', function () {
    var w = $('oflWait'); w.classList.add('on'); $('oflWaitT').textContent = T.back;
    setTimeout(retry, 900);
  });

  function hue(slug) { var h = 0; for (var i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) % 360; return h; }
  function render(list) {
    var box = $('oflList');
    $('oflN').textContent = list.length ? (list.length === 1 ? T.n1 : T.n.replace('{n}', list.length)) : '';
    if (!list.length) { box.outerHTML = '<p class="ofl-empty">' + T.empty + '</p>'; return; }
    box.innerHTML = list.map(function (g) {
      var name = (en && g.name_en) || g.name || g.slug;
      return '<a class="ofl-c" href="./#/g/' + esc(g.slug) + '"' + (inFrame ? ' target="_top"' : '') + '>' +
        '<span class="ph" style="--h:' + hue(g.slug) + '" aria-hidden="true">' + esc(name.charAt(0)) + (g.img ? '<img src="' + esc(g.img) + '" alt="" loading="lazy" decoding="async">' : '') + '</span>' +
        '<b>' + esc(name) + '</b><small>' + T.ready + '</small></a>';
    }).join('');
    box.querySelectorAll('img').forEach(function (im) { im.addEventListener('error', function () { im.remove(); }); });
  }
  if (!('caches' in window)) { render([]); return; }
  var seen = {};
  Promise.all([
    caches.open('cl-games').then(function (c) { return c.keys(); }).catch(function () { return []; }),
    caches.match('games.json', { ignoreSearch: true }).then(function (r) { return r ? r.json() : null; }).catch(function () { return null; })
  ]).then(function (res) {
    var keys = res[0], meta = (res[1] && res[1].games) || [], by = {}, files = {};
    meta.forEach(function (g) { by[g.slug] = g; });
    keys.forEach(function (r) {
      var m = /\/games\/([a-z0-9-]+)\/(.*)$/.exec(r.url); if (!m) return;
      (files[m[1]] = files[m[1]] || {})[m[2].replace(/\?.*$/, '')] = 1;
    });
    var st = {};
    try { st = (Core.stats().games) || {}; } catch (e) { /* */ }
    var list = [];
    Object.keys(files).forEach(function (s) {
      var f = files[s]; if (!f['index.html'] && !f['']) return;
      if (seen[s]) return; seen[s] = 1;
      var g = by[s] || { slug: s };
      // ảnh: ưu tiên ảnh bìa lớn đã lưu, rồi cover.svg
      var img = (g.keyart_sm && f[g.keyart_sm]) ? g.keyart_sm : (g.keyart && f[g.keyart]) ? g.keyart : 'cover.svg'; // [w30-perf] ảnh bìa lưu theo mã băm (không nằm trong danh sách này); chưa có thì ảnh tự gỡ khi lỗi
      list.push({ slug: s, name: g.name, name_en: g.name_en, img: img ? 'games/' + s + '/' + img : '', last: (st[s] && st[s].last) || 0, order: by[s] ? meta.indexOf(g) : 9999 });
    });
    // game chơi gần đây lên đầu, còn lại theo thứ tự của cổng game
    list.sort(function (a, b) { return (b.last - a.last) || (a.order - b.order); });
    render(list);
  });
})();
