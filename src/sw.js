/* GameGame – service worker có đánh phiên bản (build tự điền VERSION và PRECACHE).
   Chiến lược:
   - Vỏ ứng dụng (css/js/sdk/fonts/icons, mã băm trong tên) : tải sẵn khi cài, lấy từ bộ nhớ trước (tức thì).
   - Trang (điều hướng) + games.json + manifest                : mạng trước, chờ tối đa NAV_WAIT ms rồi dùng bản lưu.
   - Game (/games/…), có trong bản đồ băm gmap.<băm>.json      : [w30-perf] theo NỘI DUNG – mỗi file game được build gắn mã băm
                                                                 (sha-256) của chính nó; bản lưu đúng mã băm thì dùng ngay, không
                                                                 hỏi mạng (không bao giờ cũ: bản build mới = mã băm mới). File
                                                                 giống hệt nhau ở nhiều game (fit.js, kit.js, duelnet.js…) chỉ tải
                                                                 và lưu MỘT lần. Tải từ mạng thì kiểm mã băm trước khi lưu.
   - Game không có trong bản đồ (hoặc nội dung khác mã băm)     : mạng trước như cũ, bản lưu chỉ để chơi khi mất mạng.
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
var BLOB = 'cl-blob';
var PRECACHE = __PRECACHE__;
var GMAP = '__GMAP__'; // build điền tên file bản đồ băm; còn nguyên chữ mẫu (bản thử) = không dùng
var HL = 10; // số ký tự hex của mã băm trong bản đồ
var NAV_WAIT = 3500;
var GAME_WAIT = 2500;

// [w30-perf] tải sau, khi trang báo rảnh ({type:'PRECACHE_REST'}): chi tiết mọi game (~1 MB), mô tả tiếng Anh, biểu tượng cài đặt –
// lần mở đầu tiên không phải tải thêm ~0,5 MB cùng lúc với game người chơi vừa chạm
var LATER = [/*__LATER__*/];
var HASHED = /\.[0-9a-f]{8}\.(?:js|css|woff2|json)$/;
self.addEventListener('install', function (e) {
  // cache: 'reload' – bỏ qua bộ nhớ đệm HTTP để bản tải sẵn chắc chắn là bản mới nhất.
  // [w30-perf] file có mã băm trong tên mà bản cũ đã lưu thì chép sang luôn (cùng tên = cùng nội dung) – mỗi lần cập nhật chỉ tải phần đổi
  e.waitUntil(caches.open(SHELL).then(function (c) {
    return Promise.all(PRECACHE.map(function (u) {
      var get = function () { return c.add(new Request(u, { cache: 'reload' })); };
      if (!HASHED.test(u)) return get();
      return caches.match(u).then(function (r) { return r ? c.put(u, r) : get(); }, get);
    }));
  }));
});
function precacheRest() {
  return caches.open(SHELL).then(function (c) {
    return Promise.all(LATER.map(function (u) { return c.match(u).then(function (r) { if (!r) return c.add(new Request(u, { cache: 'reload' })).catch(function () { /* */ }); }); }));
  }).catch(function () { /* */ });
}
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    var old = keys.filter(function (k) { return k.indexOf('cl-shell-') === 0 && k !== SHELL; });
    return Promise.all(old.map(function (k) { return caches.delete(k); })).then(function () { return pruneBlob(); }).then(function () { return old.length; });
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
  return Promise.all([caches.open(GAMES).then(function (c) { return c.keys(); }), blobKeys(), gmap()]).then(function (x) {
    var seen = {}, out = [], have = x[1], m = x[2];
    x[0].forEach(function (r) {
      var mm = /\/games\/([a-z0-9-]+)\/(?:index\.html)?(?:\?.*)?$/.exec(r.url);
      if (mm && !seen[mm[1]]) { seen[mm[1]] = 1; out.push(mm[1]); }
    });
    // [w30-perf] game lưu theo mã băm (trang game đã có trên máy)
    if (m) Object.keys(m.g).forEach(function (slug) { var ix = m.g[slug]['index.html']; if (!seen[slug] && ix && have[ix]) { seen[slug] = 1; out.push(slug); } });
    return out;
  }).catch(function () { return []; });
}

// ---------- [w30-perf] file game theo nội dung (mã băm) ----------
// Bản đồ đang dùng: bản mới nhất đã biết (games.json trên mạng cho biết tên bản đồ của bản build đang chạy trên máy chủ – xem learnMap),
// không thì bản đồ đi cùng service worker này. Nhờ vậy bản sửa game hiện ngay cả khi service worker mới còn chờ người chơi bấm
// "Tải lại": file đổi có mã băm mới → tải mạng; file không đổi vẫn lấy bản lưu.
var mapP = null, mapName = GMAP, CUR = '__gmap-current';
function readMap(u) { return fetch(u).then(function (x) { if (!x.ok) throw 0; return x; }); }
function gmap() {
  if (GMAP.indexOf('__') === 0) return Promise.resolve(null);
  if (!mapP) {
    mapP = caches.open(SHELL).then(function (c) {
      return c.match(CUR).then(function (cur) {
        if (cur) return cur.json().then(function (j) { if (j && j.g && j.name) { mapName = j.name; return j; } throw 0; });
        throw 0;
      }).catch(function () {
        return c.match(GMAP).then(function (r) { return r || readMap(GMAP).then(function (x) { c.put(GMAP, x.clone()).catch(function () { /* */ }); return x; }); })
          .then(function (r) { return r.json(); }).then(function (j) { mapName = GMAP; return j && j.g ? j : null; });
      });
    }).catch(function () { mapP = null; return null; });
  }
  return mapP;
}
function learnMap(res) {
  if (GMAP.indexOf('__') === 0 || !res || !res.ok) return;
  return res.json().then(function (j) {
    var n = j && j.gm; if (!n || !/^gmap\.[0-9a-f]{8}\.json$/.test(n)) return;
    return gmap().then(function () {
      if (n === mapName) return;
      return readMap(n).then(function (x) { return x.json(); }).then(function (m) {
        if (!m || !m.g) return;
        m.name = n; mapName = n; mapP = Promise.resolve(m);
        return caches.open(SHELL).then(function (c) { return c.put(CUR, new Response(JSON.stringify(m), { headers: { 'Content-Type': 'application/json' } })); });
      });
    });
  }).catch(function () { /* */ });
}
function hashOf(m, path) {
  var mm = /\/games\/([a-z0-9-]+)\/(.*)$/.exec(path); if (!mm) return null;
  var f = m.g[mm[1]]; if (!f) return null;
  return f[mm[2] === '' || /\/$/.test(mm[2]) ? mm[2] + 'index.html' : mm[2]] || null; // thư mục con (…/k3d/) = index.html của nó
}
function hkey(h) { return new URL('__h/' + h, self.registration.scope).href; }
function blobKeys() {
  return caches.open(BLOB).then(function (c) { return c.keys(); }).then(function (ks) {
    var o = {}; ks.forEach(function (r) { var i = r.url.lastIndexOf('/__h/'); if (i >= 0) o[r.url.slice(i + 5)] = 1; }); return o;
  }).catch(function () { return {}; });
}
// bỏ bản lưu không còn file nào dùng (của các bản build cũ)
function pruneBlob() {
  return gmap().then(function (m) {
    if (!m) return;
    var live = {}; Object.keys(m.g).forEach(function (s) { var f = m.g[s]; for (var k in f) live[f[k]] = 1; });
    return caches.open(BLOB).then(function (c) {
      return c.keys().then(function (ks) { return Promise.all(ks.map(function (r) { var i = r.url.lastIndexOf('/__h/'); if (i >= 0 && !live[r.url.slice(i + 5)]) return c.delete(r); })); });
    });
  }).catch(function () { /* */ });
}
function hex(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; }
var KEEP_H = ['content-type', 'content-security-policy', 'x-content-type-options', 'referrer-policy', 'permissions-policy', 'x-frame-options'];
function keepHeaders(h) { var o = new Headers(); KEEP_H.forEach(function (k) { var v = h.get(k); if (v) o.set(k, v); }); return o; }
// trả bản lưu thành phản hồi mới (không mang địa chỉ của game khác): module/CSS tính đường dẫn tương đối theo địa chỉ của chính yêu cầu
function synth(res) { return new Response(res.body, { status: 200, statusText: 'OK', headers: res.headers }); }
var hflight = {}, updT = 0;
function netHash(h, req, e) {
  var p = hflight[h];
  if (p) return p.then(function (x) { return x.buf ? new Response(x.buf, { status: 200, headers: x.headers }) : fetch(req); }).catch(function () { return fallback(req, new URL(req.url)); });
  var first = null;
  p = hflight[h] = Promise.resolve(e && e.preloadResponse).catch(function () { return null; }).then(function (pre) { return pre || fetch(req); }).then(function (res) {
    first = res;
    if (!res || !res.ok || res.type !== 'basic' || res.redirected || !self.crypto || !crypto.subtle) return { res: res };
    return res.clone().arrayBuffer().then(function (buf) {
      return crypto.subtle.digest('SHA-256', buf).then(function (d) {
        var hd = keepHeaders(res.headers);
        if (hex(d).slice(0, HL) !== h) {
          // nội dung trên mạng khác bản đồ: đã có bản build mới → hỏi bản service worker mới; file này lưu kiểu cũ (theo địa chỉ)
          if (Date.now() - updT > 60000) { updT = Date.now(); try { self.registration.update(); } catch (er) { /* */ } }
          put(GAMES, req, res.clone());
          return { res: res };
        }
        return caches.open(BLOB).then(function (c) { return c.put(hkey(h), new Response(buf, { status: 200, headers: hd })); })
          .catch(function () { /* đầy bộ nhớ */ }).then(function () { return { res: res, buf: buf, headers: hd }; });
      });
    });
  });
  var done = function () { delete hflight[h]; };
  p.then(done, done);
  return p.then(function () { return first; }, function () { return fallback(req, new URL(req.url)); });
}
function byHash(h, req, e) {
  return caches.open(BLOB).then(function (c) { return c.match(hkey(h)); }).catch(function () { return null; }).then(function (hit) {
    if (hit) { if (e && e.preloadResponse) e.waitUntil(Promise.resolve(e.preloadResponse).catch(function () { /* */ })); return synth(hit); }
    return netHash(h, req, e);
  });
}
// trang game nạp sẵn (chạm thẻ): tải luôn các file nó dẫn tới (style.css, main.js, modulepreload…) + game.json theo mã băm
function warmSubs(m, url, html) {
  var seen = { 'game.json': 1 }, list = ['game.json'], re = /\s(?:src|href)="([a-z0-9_-][a-z0-9_.\/-]*\.(?:js|css))"/gi, x;
  while ((x = re.exec(html)) && list.length < 60) if (!seen[x[1]]) { seen[x[1]] = 1; list.push(x[1]); }
  return Promise.all(list.map(function (f) {
    var u = new URL(f, url), h = hashOf(m, u.pathname);
    if (!h) return null;
    return caches.open(BLOB).then(function (c) { return c.match(hkey(h)); }).then(function (hit) { if (!hit && !hflight[h]) return netHash(h, new Request(u.href, { credentials: 'same-origin' }), null); }).catch(function () { /* */ });
  }));
}
// [w30-perf] màn chờ Siêu phẩm đang hiện: tải sẵn MỌI file mã/kiểu/dữ liệu của game (cả phần nạp động) trong lúc người chơi
// xem giới thiệu – bấm Chơi là game mở từ bộ nhớ.
// [w33-build] Thứ tự: trước hết trang game + file nó dẫn tới (modulepreload… – thứ cần để hiện menu), rồi mã/dữ liệu còn lại
// (vd. Chiến Hồn 3D: k3d/vendor/three.min.js + module k3d/), cuối cùng font/ảnh của game. Phần đầu 6 file cùng lúc, phần sau
// 3 file (game đang mở vẫn còn đường truyền). Không tải trang thử nghiệm (lab-*.html, trang phụ *.html) và file kiểm thử.
// Game gọi lại {type:'WARM_ALL', slug, only:'k3d/'} khi menu đã hiện: chỉ tải phần đó (không có bản lưu đúng mã băm thì mới tải).
// Lưu theo mã băm nên bản cập nhật sau chỉ tải file thật sự đổi.
var WARM_RX = /\.(js|mjs|css|json|html|woff2|webp|png|jpg|svg)$/, WARM_LATE = /\.(woff2|webp|png|jpg|svg)$/;
function warmAll(slug, only) {
  return Promise.all([gmap(), blobKeys()]).then(function (x) {
    var m = x[0], have = x[1], f = m && m.g[slug]; if (!f) return;
    var base = new URL('games/' + slug + '/', self.registration.scope);
    var need = function (k) { return !have[f[k]] && !hflight[f[k]]; };
    var all = Object.keys(f).filter(function (k) {
      if (only && k.indexOf(only) !== 0) return false;
      if (!WARM_RX.test(k) || /(^|\/)lab-[^\/]*\.html$/.test(k) || /\.test\.js$/.test(k)) return false;
      if (/\.html$/.test(k) && k !== 'index.html') return false;
      return !/^(cover\.svg|keyart[a-z0-9-]*\.webp)$/.test(k); // ảnh bìa: cổng game đã tải
    });
    function get(k) { var u = new URL(k, base); return netHash(f[k], new Request(u.href, { credentials: 'same-origin' }), null).catch(function () { /* */ }); }
    function pool(q, n) { function next() { var k = q.shift(); if (!k) return null; return (need(k) ? get(k) : Promise.resolve()).then(next); } var w = []; for (var i = 0; i < n; i++) w.push(next()); return Promise.all(w); }
    // trang game (bản lưu hoặc mạng) → danh sách file nó dẫn tới
    var page = only || !f['index.html'] ? Promise.resolve('') : caches.open(BLOB).then(function (c) { return c.match(hkey(f['index.html'])); })
      .then(function (r) { return r || get('index.html'); }).then(function (r) { return r && r.ok ? r.clone().text() : ''; }).catch(function () { return ''; });
    return page.then(function (html) {
      var first = {}, re = /\s(?:src|href)="([a-z0-9_-][a-z0-9_.\/-]*\.(?:js|css|json))"/gi, y;
      while ((y = re.exec(html))) { var k = new URL(y[1], base).href.slice(base.href.length); if (f[k]) first[k] = 1; }
      first['game.json'] = 1;
      var q1 = all.filter(function (k) { return first[k]; });
      var rest = all.filter(function (k) { return !first[k] && k !== 'index.html'; });
      // tệp lớn trước trong cùng nhóm (three.min.js ~600 KB bắt đầu sớm nhất)
      rest.sort(function (a, b) { return (WARM_LATE.test(a) - WARM_LATE.test(b)) || (/vendor\//.test(b) - /vendor\//.test(a)) || (a < b ? -1 : 1); });
      return pool(q1, 6).then(function () { return pool(rest, 3); });
    });
  }).catch(function () { /* */ });
}
function gameFile(e, req, url) {
  return gmap().then(function (m) {
    var h = m && hashOf(m, url.pathname);
    if (!h) return legacyGame(e, req, url);
    var isPage = /\/(index\.html)?$/.test(url.pathname);
    return byHash(h, req, e).then(function (res) {
      if (isPage && res && res.ok) {
        // dấu "đã có trên máy" cho trang offline / danh sách game chơi được khi mất mạng (chỉ trang game, rất nhỏ)
        var mark = res.clone(), key = url.origin + url.pathname;
        caches.open(GAMES).then(function (c) { return c.put(key, mark); }).catch(function () { /* */ });
        if (req.headers.get('X-GG-Warm')) { var sub = res.clone(); e.waitUntil(sub.text().then(function (t) { return warmSubs(m, url, t); }).catch(function () { /* */ })); }
      }
      return res;
    });
  });
}
self.addEventListener('message', function (e) {
  var d = e.data;
  if (d === 'skip' || (d && d.type === 'SKIP_WAITING')) { self.skipWaiting(); return; }
  if (!d || typeof d !== 'object') return;
  if (d.type === 'GET_VERSION') reply(e, { type: 'VERSION', version: VERSION });
  else if (d.type === 'PRECACHE_REST') e.waitUntil(precacheRest());
  else if (d.type === 'WARM_ALL' && /^[a-z0-9-]+$/.test(d.slug || '')) e.waitUntil(warmAll(d.slug, typeof d.only === 'string' && /^[a-z0-9_-]+\/$/.test(d.only) ? d.only : ''));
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
  if (/\/(games\.json|manifest\.webmanifest)$/.test(p)) {
    var nf = networkFirst(e, req, url, SHELL, GAME_WAIT);
    if (/\/games\.json$/.test(p)) nf = nf.then(function (r) { if (r && r.ok) { var c = r.clone(); e.waitUntil(Promise.resolve(learnMap(c))); } return r; });
    e.respondWith(nf); return;
  }
  // file game: theo mã băm (gameFile), game ngoài bản đồ thì mạng trước như cũ (legacyGame)
  if (inGames) { e.respondWith(gameFile(e, req, url)); return; }
  e.respondWith(cacheFirst(req));
});
// game không có trong bản đồ băm: cách cũ (ảnh bìa dùng bản lưu + cập nhật ngầm; file khác mạng trước)
function legacyGame(e, req, url) {
  var p = url.pathname;
  if (/\/games\/[a-z0-9-]+\/(cover\.svg|keyart[a-z0-9-]*\.webp)$/.test(p)) return staleWhileRevalidate(e, req);
  {
    var hdr = req.headers.get('X-GG-Warm');
    if (hdr) return warm(req, url);
    var f = fresh(req);
    if (f) {
      if (e.preloadResponse) e.waitUntil(Promise.resolve(e.preloadResponse).catch(function () { /* */ }));
      return f.then(function (r) { return r || networkFirst(e, req, url, GAMES, GAME_WAIT); });
    }
    return networkFirst(e, req, url, GAMES, GAME_WAIT);
  }
}
