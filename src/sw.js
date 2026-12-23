/* GameGame – service worker có đánh phiên bản (build tự điền VERSION và PRECACHE).
   Chiến lược:
   - Vỏ ứng dụng (css/js/sdk/fonts/icons, mã băm trong tên) : tải sẵn khi cài, lấy từ bộ nhớ trước (tức thì).
   - Trang (điều hướng) + games.json + manifest                : mạng trước, chờ tối đa NAV_WAIT ms rồi dùng bản lưu.
   - Game (/games/…)                                           : LUÔN mạng trước (bản sửa game hiện ngay, không bị file cũ),
                                                                 bản lưu chỉ để chơi khi mất mạng.
   - Mất mạng mà chưa có bản lưu                               : trang offline.html (liệt kê các game chơi được ngay).
   Tin nhắn với trang (postMessage):
   - nhận 'skip' hoặc {type:'SKIP_WAITING'}  → bản mới nhận quyền ngay (trang tải lại khi controllerchange)
   - nhận {type:'GET_VERSION'}               → trả {type:'VERSION', version}
   - nhận {type:'CACHED_GAMES'}              → trả {type:'CACHED_GAMES', slugs:[…]} (game đã lưu, chơi được offline)
   - gửi  {type:'SW_ACTIVATED', version}     → mọi trang đang mở, khi một bản mới vừa nhận quyền
   Câu trả lời đi qua event.ports[0] nếu trang gửi kèm MessageChannel, không thì qua event.source. */
'use strict';
var VERSION = '__VERSION__';
var SHELL = 'cl-shell-' + VERSION;
var GAMES = 'cl-games';
var PRECACHE = __PRECACHE__;
var NAV_WAIT = 3500;
var GAME_WAIT = 2500;

self.addEventListener('install', function (e) {
  // cache: 'reload' – bỏ qua bộ nhớ đệm HTTP để bản tải sẵn chắc chắn là bản mới nhất
  e.waitUntil(caches.open(SHELL).then(function (c) {
    return c.addAll(PRECACHE.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    var old = keys.filter(function (k) { return k.indexOf('cl-shell-') === 0 && k !== SHELL; });
    return Promise.all(old.map(function (k) { return caches.delete(k); })).then(function () { return old.length; });
  }).then(function (replaced) {
    var np = self.registration.navigationPreload ? self.registration.navigationPreload.enable().catch(function () { /* */ }) : null;
    return Promise.resolve(np).then(function () { return self.clients.claim(); }).then(function () {
      if (!replaced) return;
      return self.clients.matchAll({ type: 'window' }).then(function (cs) { cs.forEach(function (c) { c.postMessage({ type: 'SW_ACTIVATED', version: VERSION }); }); });
    });
  }));
});

function reply(e, msg) {
  if (e.ports && e.ports[0]) e.ports[0].postMessage(msg);
  else if (e.source) e.source.postMessage(msg);
}
function cachedGames() {
  return caches.open(GAMES).then(function (c) { return c.keys(); }).then(function (reqs) {
    var seen = {}, out = [];
    reqs.forEach(function (r) {
      var m = /\/games\/([a-z0-9-]+)\/(?:index\.html)?(?:\?.*)?$/.exec(r.url);
      if (m && !seen[m[1]]) { seen[m[1]] = 1; out.push(m[1]); }
    });
    return out;
  }).catch(function () { return []; });
}
self.addEventListener('message', function (e) {
  var d = e.data;
  if (d === 'skip' || (d && d.type === 'SKIP_WAITING')) { self.skipWaiting(); return; }
  if (!d || typeof d !== 'object') return;
  if (d.type === 'GET_VERSION') reply(e, { type: 'VERSION', version: VERSION });
  else if (d.type === 'CACHED_GAMES') e.waitUntil(cachedGames().then(function (s) { reply(e, { type: 'CACHED_GAMES', slugs: s }); }));
});

// Trang offline: chèn <base> theo phạm vi của service worker để đường dẫn tương đối đúng ở mọi địa chỉ (kể cả /games/x/)
function offlinePage() {
  return caches.match('offline.html').then(function (r) {
    if (!r) return Response.error();
    return r.text().then(function (html) {
      return new Response(html.replace('<head>', '<head><base href="' + self.registration.scope + '">'), {
        status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    });
  });
}
function isAppShellNav(url) {
  var scope = new URL(self.registration.scope).pathname, p = url.pathname;
  return p === scope || p === scope + 'index.html';
}
function fallback(req, url) {
  return caches.match(req, { ignoreSearch: true }).then(function (r) {
    if (r) return r;
    if (req.mode !== 'navigate') return Response.error();
    if (isAppShellNav(url)) return caches.match('index.html').then(function (x) { return x || offlinePage(); });
    return offlinePage();
  });
}
function put(cacheName, req, res) {
  if (/[?&](room|netmock)=/.test(req.url)) return; // [w22] link mời chơi online: không lưu thêm bản theo từng mã phòng
  if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(cacheName).then(function (c) { c.put(req, copy); }).catch(function () { /* đầy bộ nhớ: bỏ qua */ }); }
}
// mạng trước; với trang chính thì chỉ chờ mạng NAV_WAIT ms (mạng chập chờn vẫn mở nhanh), sau đó dùng bản lưu nếu có
function networkFirst(e, req, url, cacheName, wait) {
  var net = Promise.resolve(e.preloadResponse).then(function (pre) { return pre || fetch(req); }).then(function (res) {
    put(cacheName, req, res);
    return res;
  });
  var safeNet = net.catch(function () { return fallback(req, url); });
  if (!wait) return safeNet;
  return new Promise(function (resolve) {
    var done = false;
    var timer = setTimeout(function () {
      caches.match(req, { ignoreSearch: true }).then(function (r) { if (r && !done) { done = true; resolve(r); } });
    }, wait);
    safeNet.then(function (r) { if (!done) { done = true; clearTimeout(timer); resolve(r); } });
  });
}
// [w26-perf] trang vừa nạp sẵn file của game (chạm/rê lên thẻ, link mở thẳng vào game) → trong RECENT_MS sau đó khung game
// lấy luôn bản vừa tải từ bộ nhớ, không hỏi mạng lần nữa (mạng trước vẫn áp dụng cho mọi lần mở sau đó)
// Lần nạp sẵn còn đang tải dở (chạm nhanh hơn một vòng mạng) thì khung game chờ đúng lần tải đó, không tải lần hai.
var RECENT_MS = 30000, recent = {}, inflight = {};
function wkey(req) { return (req.url || req.href).split('#')[0]; }
function fromCache(req) { return caches.open(GAMES).then(function (c) { return c.match(req, { ignoreSearch: true }); }).then(function (r) { return r && !r.redirected ? r : null; }, function () { return null; }); }
function fresh(req) {
  var k = wkey(req), w = inflight[k], t = recent[k];
  if (w) return w.then(function (ok) { return ok ? fromCache(req) : null; });
  if (!t || Date.now() - t > RECENT_MS) return null;
  return fromCache(req);
}
function warm(req, url) {
  var k = wkey(req);
  var p = fetch(req).then(function (res) {
    // bị chuyển hướng (vd. máy chủ đổi /index.html → /) thì không lưu: trả bản chuyển hướng cho khung game sẽ bị trình duyệt từ chối
    if (!res || !res.ok || res.type !== 'basic' || res.redirected || /[?&](room|netmock)=/.test(req.url)) return [res, 0];
    var copy = res.clone(), page = /\/index\.html$/.test(url.pathname) ? res.clone() : null;
    // trang game: đọc luôn danh sách file nó dẫn tới (style.css, main.js, modulepreload…) + game.json và tải sẵn ngay tại đây –
    // xong trước khi khung game kịp hỏi tới (hỏi tới khi đang tải thì chờ đúng lần tải đó)
    var subs = page ? page.text().then(function (h) {
      var seen = { 'game.json': 1 }, list = ['game.json'], re = /\s(?:src|href)="([a-z0-9_-][a-z0-9_.\/-]*\.(?:js|css))"/gi, m;
      while ((m = re.exec(h)) && list.length < 40) if (!seen[m[1]]) { seen[m[1]] = 1; list.push(m[1]); }
      list.forEach(function (f) { var u = new URL(f, url); if (!inflight[wkey(u)]) warm(new Request(u.href, { credentials: 'same-origin' }), u); });
    }).catch(function () { /* */ }) : null;
    return caches.open(GAMES).then(function (c) { return c.put(req, copy); }).then(function () { recent[k] = Date.now(); return subs; }).then(function () { return [res, 1]; }, function () { return [res, 0]; });
  });
  inflight[k] = p.then(function (x) { return x[1]; }, function () { return 0; });
  p.then(function () { delete inflight[k]; }, function () { delete inflight[k]; });
  return p.then(function (x) { return x[0]; }, function () { return fallback(req, url); });
}
// [w26-perf] ảnh bìa / ảnh băng rôn của game (trang chủ có hơn 70 ảnh): có bản lưu thì hiện ngay, cập nhật ngầm cho lần sau –
// không còn chờ mạng cho từng ảnh mỗi lần mở trang chủ (mạng yếu: ảnh trống tới 2,5 s)
function staleWhileRevalidate(e, req) {
  return caches.open(GAMES).then(function (c) {
    return c.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) { if (res && res.ok && res.type === 'basic') c.put(req, res.clone()).catch(function () { /* */ }); return res; });
      if (hit) { e.waitUntil(net.catch(function () { /* */ })); return hit; }
      return net.catch(function () { return Response.error(); });
    });
  });
}
function cacheFirst(req) {
  return caches.match(req).then(function (r) {
    return r || fetch(req).then(function (res) { put(GAMES, req, res); return res; });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var p = url.pathname;
  if (p.indexOf('/.netlify/') === 0) return; // [w22] máy chủ chơi online: luôn đi thẳng ra mạng
  var inGames = p.indexOf('/games/') >= 0;
  if (req.mode === 'navigate' && !inGames) { e.respondWith(networkFirst(e, req, url, SHELL, isAppShellNav(url) ? NAV_WAIT : 0)); return; }
  // [w16-perf] mạng chập chờn (bắt được sóng mà không tải được): có bản lưu thì chỉ chờ mạng GAME_WAIT ms rồi dùng bản lưu –
  // không còn cảnh vào game/mở trang đứng hình hàng chục giây rồi báo lỗi. Mạng tốt thì vẫn luôn lấy bản mới nhất.
  if (/\/(games\.json|manifest\.webmanifest)$/.test(p)) { e.respondWith(networkFirst(e, req, url, SHELL, GAME_WAIT)); return; }
  // game files: network first so every update shows at once; cache only as offline fallback
  if (inGames && /\/games\/[a-z0-9-]+\/(cover\.svg|keyart[a-z0-9-]*\.webp)$/.test(p)) { e.respondWith(staleWhileRevalidate(e, req)); return; }
  if (inGames) {
    var hdr = req.headers.get('X-GG-Warm');
    if (hdr) { e.respondWith(warm(req, url)); return; }
    var f = fresh(req);
    if (f) {
      if (e.preloadResponse) e.waitUntil(Promise.resolve(e.preloadResponse).catch(function () { /* */ }));
      e.respondWith(f.then(function (r) { return r || networkFirst(e, req, url, GAMES, GAME_WAIT); })); return;
    }
    e.respondWith(networkFirst(e, req, url, GAMES, GAME_WAIT)); return;
  }
  e.respondWith(cacheFirst(req));
});
