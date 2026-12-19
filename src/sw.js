/* GameGame – service worker có đánh phiên bản (build tự điền VERSION và PRECACHE). */
'use strict';
var VERSION = '__VERSION__';
var SHELL = 'cl-shell-' + VERSION;
var GAMES = 'cl-games';
var PRECACHE = __PRECACHE__;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(PRECACHE); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('cl-shell-') === 0 && k !== SHELL; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('message', function (e) { if (e.data === 'skip') self.skipWaiting(); });

function networkFirst(req, cacheName) {
  return fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(cacheName).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (r) {
      return r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error());
    });
  });
}
function staleWhileRevalidate(req) {
  return caches.open(GAMES).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (cached) {
      var net = fetch(req).then(function (res) { if (res && res.ok) c.put(req, res.clone()); return res; }).catch(function () { return cached; });
      return cached || net;
    });
  });
}
function cacheFirst(req) {
  return caches.match(req).then(function (r) {
    return r || fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(GAMES).then(function (c) { c.put(req, copy); }); }
      return res;
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var p = url.pathname;
  if (req.mode === 'navigate' && p.indexOf('/games/') < 0) { e.respondWith(networkFirst(req, SHELL)); return; }
  if (/\/(games\.json|manifest\.webmanifest)$/.test(p)) { e.respondWith(networkFirst(req, SHELL)); return; }
  // game files: network first so every update shows at once; cache only as offline fallback
  if (p.indexOf('/games/') >= 0) { e.respondWith(networkFirst(req, GAMES)); return; }
  e.respondWith(cacheFirst(req));
});
