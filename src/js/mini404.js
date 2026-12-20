/* Trang 404: gợi ý game gần giống địa chỉ gõ sai, ô tìm game, và mini game "Bắt đom đóm". */
(function () {
  'use strict';
  var Core = window.HubCore;
  var en = false;
  try { en = Core.settings().lang === 'en'; } catch (e) { /* */ }
  var T = en ? {
    doc: '404 – Lost! · GameGame', k: 'Error 404 · Page not found', h: 'You took a wrong turn!',
    p: 'The page <code id="nfPath"></code> does not exist or has moved. Search for a game, or catch a few <b>fireflies</b> meanwhile.',
    ph: 'Search 200+ games…', go: 'Search', home: 'Home', ex: 'Explore games', set: 'Settings', gt: 'Catch the fireflies',
    start: 'Tap to start', score: 'Score {s} · {t}s left', end: 'You caught {s}! Best: {b} · tap to play again', best: 'Best {b}',
    sug: 'Maybe you were looking for', near: 'Close to “{q}”', prem: 'Premium', feat: 'Featured', aria: 'Firefly mini game: tap the fireflies, 20 seconds'
  } : {
    doc: '404 – Lạc đường rồi! · GameGame', k: 'Lỗi 404 · Không tìm thấy trang', h: 'Lạc đường rồi!',
    p: 'Trang <code id="nfPath"></code> không tồn tại hoặc đã đổi chỗ. Tìm game khác, hoặc thử <b>bắt đom đóm</b> trong lúc chờ nhé.',
    ph: 'Tìm trong hơn 200 game…', go: 'Tìm', home: 'Về trang chủ', ex: 'Khám phá game', set: 'Cài đặt', gt: 'Bắt đom đóm',
    start: 'Chạm để bắt đầu', score: 'Điểm {s} · còn {t} giây', end: 'Bắt được {s} đom đóm! Kỷ lục: {b} · chạm để chơi lại', best: 'Kỷ lục {b}',
    sug: 'Có thể bạn đang tìm', near: 'Gần giống “{q}”', prem: 'Siêu phẩm', feat: 'Nổi bật', aria: 'Mini game bắt đom đóm: chạm vào đom đóm, 20 giây'
  };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fill = function (s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return o[k]; }); };
  var path = location.pathname;
  try { path = decodeURIComponent(path); } catch (e) { /* */ }
  document.title = T.doc;
  $('nfK').textContent = T.k; $('nfH').textContent = T.h; $('nfP').innerHTML = T.p; $('nfPath').textContent = path.length > 48 ? path.slice(0, 46) + '…' : path;
  $('nfQ').placeholder = T.ph; $('nfQ').setAttribute('aria-label', T.ph); $('nfGo').textContent = T.go;
  $('nfHome').lastChild.textContent = T.home; $('nfEx').lastChild.textContent = T.ex; $('nfSet').textContent = T.set; $('nfGT').textContent = T.gt;
  $('c').setAttribute('aria-label', T.aria);
  $('nfForm').addEventListener('submit', function (e) {
    e.preventDefault(); var q = $('nfQ').value.trim();
    location.href = '/#/kham-pha' + (q ? '?q=' + encodeURIComponent(q) : '');
  });

  // ---- gợi ý: so địa chỉ gõ sai với tên thư mục/tên game (độ giống theo cặp chữ cái) ----
  var norm = function (s) { return (Core ? Core.normalize(s) : String(s).toLowerCase()).replace(/[^a-z0-9]+/g, ' ').trim(); };
  function grams(s) { s = ' ' + s.replace(/ /g, '') + ' '; var o = {}; for (var i = 0; i < s.length - 1; i++) { var g = s.substr(i, 2); o[g] = (o[g] || 0) + 1; } return o; }
  function dice(a, b) {
    var A = grams(a), B = grams(b), n = 0, na = 0, nb = 0, k;
    for (k in A) { na += A[k]; if (B[k]) n += Math.min(A[k], B[k]); }
    for (k in B) nb += B[k];
    return na + nb ? 2 * n / (na + nb) : 0;
  }
  var segs = norm(path.replace(/\.(html?|php)$/, '').replace(/\b(games?|index)\b/g, ' ')).split(' ').filter(function (x) { return x.length > 1; });
  var needle = segs.join(' ');
  fetch('/games.json').then(function (r) { return r.json(); }).then(function (j) {
    var gs = j.games || [], pick = [], hit = false;
    if (needle.length >= 3) {
      pick = gs.map(function (g) {
        var s = Math.max(dice(needle, norm(g.slug)), dice(needle, norm(g.name)), g.name_en ? dice(needle, norm(g.name_en)) : 0);
        if (norm(g.slug).indexOf(needle) >= 0 || norm(g.name).indexOf(needle) >= 0) s += 0.5;
        return { g: g, s: s };
      }).filter(function (x) { return x.s >= 0.42; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 3).map(function (x) { return x.g; });
      hit = pick.length > 0;
    }
    if (!pick.length) pick = gs.filter(function (g) { return g.premium; }).sort(function (a, b) { return a.premium - b.premium; }).slice(0, 3);
    if (pick.length < 3) pick = pick.concat(gs.filter(function (g) { return g.featured && pick.indexOf(g) < 0; }).slice(0, 3 - pick.length));
    if (!pick.length) return;
    $('nfSugT').textContent = T.sug;
    $('nfList').innerHTML = pick.map(function (g) {
      var name = (en && g.name_en) || g.name, img = '/games/' + g.slug + '/' + (g.keyart_sm || 'cover.svg');
      var tag = hit ? '<small class="hit">' + esc(fill(T.near, { q: needle })) + '</small>' : '<small>' + (g.premium ? T.prem : T.feat) + '</small>';
      return '<a class="nf-c" href="/#/g/' + esc(g.slug) + '"><img src="' + esc(img) + '" alt="" width="96" height="72" loading="lazy" decoding="async"><span><b>' + esc(name) + '</b>' + tag + '</span></a>';
    }).join('');
    $('nfSug').hidden = false;
  }).catch(function () { /* không có mạng/không có games.json: bỏ gợi ý */ });

  // ---- mini game: Bắt đom đóm (20 giây; đom đóm vàng = 3 điểm; bắt liên tiếp nhanh = chuỗi) ----
  var c = $('c'), x = c.getContext('2d'), msg = $('msg'), W = 640, H = 640;
  var rm = false;
  try { rm = Core.reducedMotion(); } catch (e) { /* */ }
  var best = Core ? Core.get('g:404:best', 0) || 0 : 0, score = 0, end = 0, running = false, combo = 0, lastHit = 0;
  var flies = [], sparks = [], pops = [];
  var stars = []; for (var i = 0; i < 70; i++) stars.push({ x: Math.random() * W, y: Math.random() * H * 0.72, r: Math.random() * 1.6 + 0.4, p: Math.random() * 6 });
  var grass = []; for (var k = 0; k <= 64; k++) grass.push(H - 36 - Math.random() * 34 - Math.sin(k * 0.7) * 8);
  // trăng lưỡi liềm vẽ sẵn một lần (khoét bằng destination-out để nền phía sau trong suốt thật)
  var moon = document.createElement('canvas'); moon.width = moon.height = 88;
  (function (m) { m.fillStyle = '#ffd77a'; m.beginPath(); m.arc(44, 44, 40, 0, 7); m.fill(); m.globalCompositeOperation = 'destination-out'; m.beginPath(); m.arc(62, 30, 36, 0, 7); m.fill(); })(moon.getContext('2d'));
  function showBest() { $('nfBest').textContent = best ? fill(T.best, { b: best }) : ''; }
  showBest(); msg.textContent = T.start;
  function fly(gold) {
    return { x: 60 + Math.random() * (W - 120), y: 70 + Math.random() * (H - 200), a: Math.random() * 6.3, sp: (rm ? 0.4 : 1) * (0.9 + Math.random() * 0.9 + score * 0.03), ph: Math.random() * 6, gold: gold, r: gold ? 15 : 19, born: performance.now() };
  }
  function spawn() { flies = [fly(false), fly(false), fly(Math.random() < 0.3)]; }
  function drawBg(now) {
    var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b0a1c'); g.addColorStop(0.65, '#17143a'); g.addColorStop(1, '#221a3f');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; x.globalAlpha = 0.35 + 0.45 * (rm ? 0.6 : (0.5 + 0.5 * Math.sin(now / 700 + s.p))); x.fillStyle = '#fff'; x.fillRect(s.x, s.y, s.r, s.r); }
    x.globalAlpha = 1;
    // trăng
    var mg = x.createRadialGradient(500, 120, 10, 500, 120, 110); mg.addColorStop(0, 'rgba(255,214,120,.35)'); mg.addColorStop(1, 'rgba(255,214,120,0)');
    x.fillStyle = mg; x.fillRect(380, 0, 260, 260);
    x.drawImage(moon, 456, 76);
    // đồi + cỏ
    x.fillStyle = '#120f2b'; x.beginPath(); x.moveTo(0, H); x.lineTo(0, H - 110); x.quadraticCurveTo(180, H - 170, 360, H - 100); x.quadraticCurveTo(520, H - 60, W, H - 130); x.lineTo(W, H); x.fill();
    x.fillStyle = '#0a0820'; x.beginPath(); x.moveTo(0, H);
    for (var k = 0; k < grass.length; k++) { var gx = k * W / 64, sw = rm ? 0 : Math.sin(now / 900 + k) * 3; x.lineTo(gx + sw, grass[k]); x.lineTo(gx + 5, H - 30); }
    x.lineTo(W, H); x.fill();
  }
  function glow(px, py, r, gold, a) {
    var g = x.createRadialGradient(px, py, 1, px, py, r * 2.4);
    g.addColorStop(0, gold ? 'rgba(255,250,210,' + a + ')' : 'rgba(240,255,200,' + a + ')');
    g.addColorStop(0.3, gold ? 'rgba(255,196,60,' + a * 0.9 + ')' : 'rgba(170,255,120,' + a * 0.75 + ')');
    g.addColorStop(1, 'rgba(255,200,60,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r * 2.4, 0, 7); x.fill();
  }
  var prev = 0;
  function frame(now) {
    var dt = Math.min(50, now - (prev || now)) / 16.7; prev = now;
    drawBg(now);
    if (running) {
      for (var i = 0; i < flies.length; i++) {
        var f = flies[i];
        f.a += (Math.sin(now / 600 + f.ph) * 0.06) * dt;
        f.x += Math.cos(f.a) * f.sp * dt; f.y += Math.sin(f.a) * f.sp * 0.8 * dt;
        if (f.x < 40 || f.x > W - 40) { f.a = Math.PI - f.a; f.x = Math.max(40, Math.min(W - 40, f.x)); }
        if (f.y < 50 || f.y > H - 140) { f.a = -f.a; f.y = Math.max(50, Math.min(H - 140, f.y)); }
        var pulse = rm ? 1 : 0.75 + 0.25 * Math.sin(now / 140 + f.ph);
        glow(f.x, f.y, f.r, f.gold, pulse);
        x.fillStyle = f.gold ? '#fff3c4' : '#f4ffd8'; x.beginPath(); x.arc(f.x, f.y, f.r * 0.28, 0, 7); x.fill();
      }
      var left = Math.max(0, (end - now) / 1000);
      msg.textContent = fill(T.score, { s: score, t: left.toFixed(1) });
      if (left <= 0) {
        running = false; flies = [];
        if (score > best) { best = score; try { Core.set('g:404:best', best); } catch (e) { /* */ } }
        showBest(); msg.textContent = fill(T.end, { s: score, b: best });
      }
    }
    for (var s = sparks.length - 1; s >= 0; s--) {
      var p = sparks[s]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.05 * dt; p.l -= 0.025 * dt;
      if (p.l <= 0) { sparks.splice(s, 1); continue; }
      x.globalAlpha = p.l; x.fillStyle = p.c; x.fillRect(p.x, p.y, 3, 3);
    }
    x.globalAlpha = 1; x.textAlign = 'center'; x.font = '800 30px "Be Vietnam Pro", system-ui, sans-serif';
    for (var q = pops.length - 1; q >= 0; q--) {
      var o = pops[q]; o.y -= 0.9 * dt; o.l -= 0.02 * dt;
      if (o.l <= 0) { pops.splice(q, 1); continue; }
      x.globalAlpha = o.l; x.fillStyle = o.c; x.fillText(o.t, o.x, o.y);
    }
    x.globalAlpha = 1;
    if (!running && !flies.length) {
      // màn chờ: vài đom đóm bay lượn trang trí
      for (var d = 0; d < 5; d++) { var t = now / (rm ? 9000 : 2400) + d * 1.3; glow(320 + Math.cos(t * 1.3 + d) * 220, 330 + Math.sin(t * 1.7 + d * 2) * 120, 12, d === 2, 0.75); }
    }
    requestAnimationFrame(frame);
  }
  function start() { running = true; score = 0; combo = 0; end = performance.now() + 20000; spawn(); }
  function hitAt(px, py) {
    if (!running) { start(); return; }
    var best1 = -1, bd = 1e9;
    for (var i = 0; i < flies.length; i++) { var dd = Math.hypot(px - flies[i].x, py - flies[i].y); if (dd < flies[i].r * 2.1 && dd < bd) { bd = dd; best1 = i; } }
    if (best1 < 0) { combo = 0; return; }
    var f = flies[best1], now = performance.now();
    combo = now - lastHit < 1100 ? combo + 1 : 1; lastHit = now;
    var pts = (f.gold ? 3 : 1) + (combo >= 3 ? 1 : 0); score += pts;
    for (var k = 0; k < (rm ? 6 : 18); k++) { var a = Math.random() * 6.3, v = 1 + Math.random() * 3; sparks.push({ x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: f.gold ? '#ffd45a' : '#c8ff8a' }); }
    pops.push({ x: f.x, y: f.y - 20, t: '+' + pts + (combo >= 3 ? ' ×' + combo : ''), l: 1, c: f.gold ? '#ffd45a' : '#e9ffd0' });
    if (navigator.vibrate) try { if (Core.settings().vibrate) navigator.vibrate(12); } catch (e) { /* */ }
    flies[best1] = fly(Math.random() < 0.22);
  }
  c.addEventListener('pointerdown', function (e) {
    var r = c.getBoundingClientRect();
    hitAt((e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height);
  });
  // bàn phím: Enter/Space để bắt đầu; khi đang chơi, Space bắt con gần tâm nhất (đủ để chơi thử không cần chuột)
  c.addEventListener('keydown', function (e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (!running) return start();
    var f = flies.slice().sort(function (a, b) { return Math.hypot(a.x - 320, a.y - 300) - Math.hypot(b.x - 320, b.y - 300); })[0];
    if (f) hitAt(f.x, f.y);
  });
  requestAnimationFrame(frame);
})();
