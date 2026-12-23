/* GameGame – lõi dùng chung giữa cổng game và các game (classic script, gán window.HubCore).
   Mọi thao tác lưu trữ đều nằm trong try/catch: nếu trình duyệt chặn lưu trữ, mọi thứ vẫn chạy, chỉ không lưu. */
(function (root) {
  'use strict';
  var P = 'cl:';
  var memory = {};
  var storageOK = (function () {
    try {
      var k = P + '__t';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  })();

  function get(key, def) {
    try {
      var raw = storageOK ? localStorage.getItem(P + key) : memory[key];
      if (raw == null) return def;
      return JSON.parse(raw);
    } catch (e) { return def; }
  }
  function set(key, val) {
    var raw;
    try { raw = JSON.stringify(val); } catch (e) { return false; }
    try {
      if (storageOK) localStorage.setItem(P + key, raw);
      else memory[key] = raw;
      return true;
    } catch (e) { memory[key] = raw; return false; }
  }
  function del(key) {
    try { if (storageOK) localStorage.removeItem(P + key); } catch (e) { /* bỏ qua */ }
    delete memory[key];
  }
  // Đọc – sửa – ghi đồng bộ, luôn đọc bản mới nhất (cổng game và iframe dùng chung bộ nhớ).
  function update(key, fn, def) {
    var cur = get(key, def);
    var next = fn(cur);
    set(key, next === undefined ? cur : next);
    return next === undefined ? cur : next;
  }

  var DEFAULT_SETTINGS = {
    theme: 'system', music: 0.4, sfx: 0.8, vibrate: true, reducedMotion: false,
    colorblind: false, lang: 'vi', name: '', muted: {}, ctlK: 1
  };
  // [w30-perf] Cài đặt/thống kê được đọc rất nhiều lần (game gọi Hub.settings, Hub.t() trong từng khung hình; trang chủ xếp hạng
  // hơn 200 game theo lượt chơi) → nhớ bản đã đọc theo đúng chuỗi đang lưu: chuỗi không đổi thì dùng lại, không JSON.parse và
  // không tạo đối tượng mới mỗi lần. Ghi (ở cửa sổ này hay cửa sổ khác) làm chuỗi đổi → tự đọc lại.
  var memo = {};
  function rawOf(key) {
    try { return storageOK ? localStorage.getItem(P + key) : (memory[key] === undefined ? null : memory[key]); } catch (e) { return null; }
  }
  function settings() {
    var r = rawOf('settings'), c = memo.settings;
    if (c && c.r === r) return c.v;
    var s = null; try { s = r == null ? null : JSON.parse(r); } catch (e) { s = null; }
    var out = {};
    for (var k in DEFAULT_SETTINGS) out[k] = (s && s[k] !== undefined) ? s[k] : DEFAULT_SETTINGS[k];
    if (!out.muted || typeof out.muted !== 'object') out.muted = {};
    memo.settings = { r: r, v: out };
    return out;
  }
  function setSettings(patch) {
    return update('settings', function (s) {
      s = s || {};
      for (var k in patch) s[k] = patch[k];
      return s;
    }, {});
  }
  var rmMQ = null;
  function reducedMotion() {
    var s = settings();
    var mq = false;
    try { if (!rmMQ && root.matchMedia) rmMQ = root.matchMedia('(prefers-reduced-motion: reduce)'); mq = !!(rmMQ && rmMQ.matches); } catch (e) { /* */ }
    return !!(s.reducedMotion || mq);
  }
  function applyTheme(doc) {
    doc = doc || root.document;
    var s = settings();
    var theme = s.theme;
    if (theme === 'system') {
      try { theme = root.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) { theme = 'light'; }
    }
    var el = doc.documentElement;
    el.setAttribute('data-theme', theme);
    el.setAttribute('data-cb', s.colorblind ? '1' : '0');
    el.setAttribute('data-rm', reducedMotion() ? '1' : '0');
    el.setAttribute('lang', s.lang === 'en' ? 'en' : 'vi');
  }

  // Bỏ dấu tiếng Việt để tìm kiếm khi gõ không dấu.
  function normalize(str) {
    return String(str || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function dayDiff(a, b) {
    var pa = a.split('-'), pb = b.split('-');
    var da = Date.UTC(+pa[0], +pa[1] - 1, +pa[2]), db = Date.UTC(+pb[0], +pb[1] - 1, +pb[2]);
    return Math.round((db - da) / 86400000);
  }
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- Điểm cao: top 10 mỗi chế độ ----
  function saveScore(slug, mode, score, opts) {
    opts = opts || {};
    var lower = !!opts.lower;
    var name = settings().name || (settings().lang === 'en' ? 'You' : 'Bạn');
    var entry = { s: score, n: name, d: Date.now() };
    var result = { rank: -1, best: false, prev: null };
    update('scores', function (all) {
      all = all || {};
      var g = all[slug] = all[slug] || {};
      var list = g[mode] = g[mode] || [];
      result.prev = list.length ? list[0].s : null;
      list.push(entry);
      list.sort(function (a, b) { return lower ? a.s - b.s : b.s - a.s; });
      if (list.length > 10) list.length = 10;
      result.rank = list.indexOf(entry);
      result.best = result.rank === 0;
      if (!lower) {
        var cur = g._best;
        if (cur == null || score > cur) g._best = score;
      }
      return all;
    }, {});
    return result;
  }
  function scores(slug, mode) {
    var all = get('scores', {}) || {};
    return (all[slug] && all[slug][mode]) || [];
  }
  function best(slug, mode) {
    var all = get('scores', {}) || {};
    var g = all[slug];
    if (!g) return null;
    if (!mode || mode === '_best') return g._best != null ? g._best : null;
    var l = g[mode];
    return l && l.length ? l[0].s : null;
  }

  // ---- Thành tích ----
  function unlock(slug, id) {
    var isNew = false;
    update('ach', function (a) {
      a = a || {};
      a[slug] = a[slug] || {};
      if (!a[slug][id]) { a[slug][id] = Date.now(); isNew = true; }
      return a;
    }, {});
    return isNew;
  }
  function unlocked(slug) {
    var a = get('ach', {}) || {};
    return slug ? (a[slug] || {}) : a;
  }

  // ---- Thống kê: số lần chơi, thời gian, chuỗi ngày ----
  function recordPlay(slug) {
    var today = dayKey();
    update('stats', function (st) {
      st = st || { games: {}, streak: 0, bestStreak: 0, lastDay: null, days: 0 };
      st.games = st.games || {};
      var g = st.games[slug] = st.games[slug] || { plays: 0, time: 0, last: 0 };
      g.plays++;
      g.last = Date.now();
      if (st.lastDay !== today) {
        var diff = st.lastDay ? dayDiff(st.lastDay, today) : 99;
        st.streak = diff === 1 ? (st.streak || 0) + 1 : 1;
        st.days = (st.days || 0) + 1;
        st.lastDay = today;
        if (st.streak > (st.bestStreak || 0)) st.bestStreak = st.streak;
      }
      return st;
    }, null);
  }
  function addTime(slug, sec) {
    if (!(sec > 0)) return;
    update('stats', function (st) {
      st = st || { games: {}, streak: 0, bestStreak: 0, lastDay: null, days: 0 };
      st.games = st.games || {};
      var g = st.games[slug] = st.games[slug] || { plays: 0, time: 0, last: 0 };
      g.time = (g.time || 0) + sec;
      return st;
    }, null);
  }
  function stats() {
    var r = rawOf('stats'), dk = dayKey(), c = memo.stats;
    if (c && c.r === r && c.d === dk) return c.v;
    var st = null; try { st = r == null ? null : JSON.parse(r); } catch (e) { st = null; }
    st = st || { games: {}, streak: 0, bestStreak: 0, lastDay: null, days: 0 };
    memo.stats = { r: r, d: dk, v: st };
    // Chuỗi bị đứt nếu hôm qua không chơi.
    if (st.lastDay && dayDiff(st.lastDay, dayKey()) > 1) st.currentStreak = 0;
    else st.currentStreak = st.streak || 0;
    return st;
  }

  // ---- Sao lưu / khôi phục ----
  function exportAll() {
    var out = { app: 'choi-lien', v: 1, at: new Date().toISOString(), data: {} };
    try {
      if (storageOK) {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf(P) === 0) out.data[k.slice(P.length)] = JSON.parse(localStorage.getItem(k));
        }
      } else {
        for (var m in memory) out.data[m] = JSON.parse(memory[m]);
      }
    } catch (e) { /* bỏ qua khóa hỏng */ }
    return out;
  }
  function importAll(obj) {
    if (!obj || obj.app !== 'choi-lien' || typeof obj.data !== 'object') throw new Error('bad-file');
    for (var k in obj.data) set(k, obj.data[k]);
    return true;
  }
  function resetAll() {
    try {
      if (storageOK) {
        var keys = [];
        for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(P) === 0) keys.push(k); }
        keys.forEach(function (k) { localStorage.removeItem(k); });
      }
    } catch (e) { /* */ }
    memory = {};
  }

  // ---- Ứng dụng (PWA): chỉ ở cổng game (cửa sổ chính có manifest), không chạy trong game ----
  // Sự kiện trên window để giao diện (app.js) hiện thông báo theo kiểu của mình:
  //   'gg:update'       detail {apply()}   – có bản mới đã tải xong, đang chờ; gọi apply() để dùng ngay (trang tự tải lại)
  //   'gg:sw-activated' detail {version}   – bản mới vừa nhận quyền (sau khi tải lại, hoặc ở các tab khác)
  // Hàm: HubCore.pwa.version() / cachedGames() → Promise (null/[] khi chưa có service worker), standalone() → true khi mở từ biểu tượng đã cài
  var pwa = {
    standalone: function () { try { return root.matchMedia('(display-mode: standalone)').matches || root.navigator.standalone === true; } catch (e) { return false; } },
    version: function () { return swAsk({ type: 'GET_VERSION' }).then(function (d) { return d && d.version || null; }); },
    cachedGames: function () { return swAsk({ type: 'CACHED_GAMES' }).then(function (d) { return (d && d.slugs) || []; }); }
  };
  function swAsk(msg) {
    return new Promise(function (res) {
      var sw = root.navigator.serviceWorker, c = sw && sw.controller;
      if (!c || !root.MessageChannel) return res(null);
      var ch = new MessageChannel(), t = setTimeout(function () { res(null); }, 4000);
      ch.port1.onmessage = function (e) { clearTimeout(t); res(e.data); };
      c.postMessage(msg, [ch.port2]);
    });
  }
  function emit(name, detail) { try { root.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) { /* */ } }
  (function () {
    var sw = root.navigator && root.navigator.serviceWorker, doc = root.document;
    if (!sw || root.top !== root || !doc || !doc.querySelector('link[rel="manifest"]')) return;
    sw.addEventListener('message', function (e) { if (e.data && e.data.type === 'SW_ACTIVATED') emit('gg:sw-activated', { version: e.data.version }); });
    sw.ready.then(function (reg) {
      var hadCtl = !!sw.controller;
      function waiting(w) { if (w && hadCtl) emit('gg:update', { apply: function () { w.postMessage({ type: 'SKIP_WAITING' }); } }); }
      waiting(reg.waiting);
      reg.addEventListener('updatefound', function () {
        var w = reg.installing; if (!w) return;
        w.addEventListener('statechange', function () { if (w.state === 'installed') waiting(w); });
      });
    }).catch(function () { /* */ });
  })();

  root.HubCore = {
    pwa: pwa,
    storageOK: storageOK, get: get, set: set, del: del, update: update,
    settings: settings, setSettings: setSettings, applyTheme: applyTheme, reducedMotion: reducedMotion,
    normalize: normalize, dayKey: dayKey, dayDiff: dayDiff, hashStr: hashStr, rng: rng,
    saveScore: saveScore, scores: scores, best: best, unlock: unlock, unlocked: unlocked,
    recordPlay: recordPlay, addTime: addTime, stats: stats,
    exportAll: exportAll, importAll: importAll, resetAll: resetAll
  };
})(window);
