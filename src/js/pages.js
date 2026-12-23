/* GameGame – trang phụ nạp trễ: thông tin game (dưới khung chơi / bảng chi tiết Siêu phẩm), thành tích, thống kê, cài đặt, giới thiệu. */
(function () {
  'use strict';
  var G = window.GG; if (!G) return;
  var Core = G.Core, I = G.I, t = G.t, $ = G.$, esc = G.esc, ic = G.ic, en = G.en, main = G.main;

  function L(vi, en_) { return en() ? en_ : vi; }
  var KEY = /^(Space|Enter|Esc|Shift|Ctrl|Alt|Tab|Backspace|Del|Home|End|PgUp|PgDn|[A-Z0-9]|F\d{1,2}|[←→↑↓]|\[|\]|[+\-]|[1-9][–-][1-9])$/;
  function kbd(k) { return '<span class="kbd' + (k.length > 2 ? ' w' : '') + '">' + esc(k) + '</span>'; }
  function ctlText(s) {
    // tô phím tắt dạng "Space", "WASD", "← →" thành phím vẽ
    return esc(s).replace(/(^|[\s(\/,:])((?:Space|Enter|Esc|Shift|Ctrl|Tab|WASD|[A-Z0-9]|[←→↑↓])(?=[\s),\/.:]|$))/g, '$1<span class="kbd">$2</span>');
  }
  // một dòng điều khiển → [cụm phím vẽ, việc làm]; không tách được thì trả null (hiện cả câu, phím vẫn được tô)
  function ctlSplit(line) {
    var tk = line.trim().split(/\s+/), keys = [], i = 0, sep = false;
    for (; i < tk.length; i++) {
      var w = tk[i], lw = w.toLowerCase().replace(/[:,]$/, ''), colon = /:$/.test(w), bare = w.replace(/[:,]$/, '');
      if (/^(mũi|arrow)$/i.test(lw) && tk[i + 1] && /^(tên|keys?)[:,]?$/i.test(tk[i + 1])) { keys.push('<span class="kc-ar">' + ['←', '↑', '↓', '→'].map(kbd).join('') + '</span>'); i++; if (/:$/.test(tk[i])) { i++; break; } continue; }
      if (/^(chuột|mouse)$/i.test(lw)) { keys.push('<span class="kbd w mouse">' + esc(bare) + '</span>'); if (colon) { i++; break; } continue; }
      if (/^[←→↑↓]{2,4}$/.test(bare)) { keys.push(bare.split('').map(kbd).join('')); if (colon) { i++; break; } continue; }
      if (bare === 'WASD') { keys.push('W A S D'.split(' ').map(kbd).join('')); if (colon) { i++; break; } continue; }
      if (bare.indexOf('/') > 0 && bare.split('/').every(function (x) { return KEY.test(x); })) { keys.push(bare.split('/').map(kbd).join('<i class="kc-or">/</i>')); if (colon) { i++; break; } continue; }
      if (KEY.test(bare)) { keys.push(kbd(bare)); if (colon) { i++; break; } continue; }
      if (keys.length && /^(\/|hoặc|or|\+|,|và|and|rồi|then)$/i.test(lw)) { keys.push('<i class="kc-or">' + esc(lw) + '</i>'); continue; }
      if (keys.length && /^(giữ|hold)$/i.test(lw)) break;
      if (!keys.length && /^(giữ|hold|nhấn|bấm|press)$/i.test(lw)) { keys.push('<i class="kc-or kc-v">' + esc(bare) + '</i>'); continue; }
      break;
    }
    var real = keys.filter(function (k) { return k.indexOf('kbd') >= 0; }).length;
    if (!real || i >= tk.length) return null;
    while (/^<i class="kc-or">/.test(keys[keys.length - 1])) keys.pop();
    var rest = tk.slice(i).join(' ').replace(/^(để|to)\s+/i, '');
    if (!rest) return null;
    if (!/kc-v/.test(keys[0])) rest = rest.charAt(0).toUpperCase() + rest.slice(1);
    return [keys.join(''), ctlText(rest)];
  }
  function ctlRow(line) {
    var r = ctlSplit(line);
    return r ? '<li class="kc"><span class="kc-k">' + r[0] + '</span><span class="kc-a">' + r[1] + '</span></li>' : '<li class="kc kc-t">' + ctlText(line) + '</li>';
  }
  function achHtml(a, when) {
    return '<div class="ach' + (when ? '' : ' locked') + '"><span class="ic" aria-hidden="true">' + esc(a.icon || '🏅') + (when ? '<i class="ok">' + ic('check') + '</i>' : '<i class="lk">' + ic('lock') + '</i>') + '</span><div><b>' + esc(I.pick(a, 'name')) + '</b><small>' +
      esc(I.pick(a, 'desc')) + '</small>' + (when ? '<em>' + t('unlockedOn', { d: G.fmtDate(when) }) + '</em>' : '') + '</div></div>';
  }
  function stat(icn, v, l, cls) { return '<div class="gs' + (cls ? ' ' + cls : '') + '"><span class="gs-i">' + ic(icn) + '</span><b>' + v + '</b><small>' + l + '</small></div>'; }
  function ph(icn, title, extra) { return '<h2><span class="ph-i">' + ic(icn) + '</span>' + title + (extra || '') + '</h2>'; }

  // ---------- thông tin game: đầu trang kiểu cửa hàng + cách chơi, điều khiển, thành tích, kỷ lục, game tương tự ----------
  function info(g) {
    var box = $('#info'); if (!box) return;
    if (!g.achievements && !g._det) { g._det = 1; return G.details(function () { if (G.cur() === g.slug) info(g); }); }
    if (en() && !g.desc_en) return G.loadEn(function () { g.desc_en = g.desc_en || ' '; if (G.cur() === g.slug) info(g); });
    var help = I.pick(g, 'help') || '', ctl = g.controls || {};
    var modes = g.modes && g.modes.length ? g.modes : [{ id: 'default', name: '' }];
    var curMode = box.dataset.mode || g.cardMode || modes[0].id;
    if (!modes.some(function (m) { return m.id === curMode; })) curMode = modes[0].id;
    var list = Core.scores(g.slug, curMode), un = Core.unlocked(g.slug), achs = g.achievements || [];
    var nUn = achs.filter(function (a) { return un[a.id]; }).length, pct = achs.length ? Math.round(nUn * 100 / achs.length) : 0;
    var GAMES = G.games(), st = G.gStat(g.slug) || {}, best = Core.best(g.slug, g.cardMode || '_best');
    var similar = GAMES.filter(function (x) { return x.slug !== g.slug && G.inCat(x, g.cat); });
    if (similar.length < 4) similar = similar.concat(GAMES.filter(function (x) { return x.slug !== g.slug && similar.indexOf(x) < 0; })).slice(0, 6);
    var off = similar.length ? Core.hashStr(g.slug + Core.dayKey()) % similar.length : 0; // xoay vòng theo ngày
    similar = similar.slice(off).concat(similar.slice(0, off)).slice(0, 4);
    var fav = G.isFav(g.slug), sheet = box.classList.contains('in-sheet');
    var achSorted = achs.slice().sort(function (a, b) { return (un[b.id] ? 1 : 0) - (un[a.id] ? 1 : 0); });
    var kb = ctl.keyboard ? String(I.pick(ctl, 'keyboard')).split(/\s+·\s+/) : [], tc = ctl.touch ? String(I.pick(ctl, 'touch')).split(/\s+·\s+/) : [];
    var desc = I.pick(g, 'desc'); if (!desc || desc === ' ') desc = g.desc || '';
    var me = (Core.settings().name || '').trim();
    box.innerHTML =
      '<section class="gi-head" style="--hue:' + G.hueOf(g) + '"><span class="gi-bg" aria-hidden="true"><img src="' + G.art(g, true) + '" alt="" loading="lazy"></span>' +
      '<span class="gi-cv' + (g.keyart ? ' wide' : '') + '"><img class="gi-cover" src="' + G.art(g) + '" alt="" width="320" height="240"></span>' +
      '<div class="gi-txt"><span class="gi-cat">' + ic(G.catIc(g.cat)) + esc(G.catName(g.cat)) + (g.premium ? '<i class="gi-prem">' + ic('gem') + t('premTag') + '</i>' : '') + '</span><h2>' + esc(G.gName(g)) + '</h2><p class="lead">' + esc(desc) + '</p>' +
      '<div class="gi-chips"><span>' + ic('clock') + esc(G.durTxt(g)) + '</span><span>' + ic(G.plIc(g)) + G.plTxt(g) + '</span>' +
      (g.touch ? '<span>' + ic('touch') + t('touch') + '</span>' : '') + (g.keyboard ? '<span>' + ic('keyboard') + t('keyboard') + '</span>' : '') + (g.gamepad ? '<span>' + ic('pad') + 'Gamepad</span>' : '') + '</div>' +
      '<div class="gi-acts">' + (sheet ? '' : '<button class="btn primary" data-play>' + ic('play') + t('playHere') + '</button>') +
      '<button class="btn' + (fav ? ' faved' : '') + '" id="favBtn" aria-pressed="' + fav + '">' + ic('heart') + (fav ? t('unfav') : t('fav')) + '</button>' +
      '<button class="btn" id="shareBtn">' + ic('share') + t('share') + '</button></div></div>' +
      '<div class="gi-stats" aria-label="' + t('yourRecords') + '">' +
      stat('trophy', best != null ? esc(G.fmtScore(g, best, g.cardMode)) : '–', t('best'), 'gold') +
      stat('play', st.plays || 0, t('playsN')) + stat('clock', st.time ? G.fmtDur(st.time) : '–', t('timePlayed')) +
      (achs.length ? '<div class="gs ach-r">' + G.ring(pct, '') + '<b>' + nUn + '/' + achs.length + '</b><small>' + t('achievements') + '</small></div>' : '') + '</div></section>' +
      '<div class="gi-grid"><div class="gi-col">' +
      '<div class="panel gi-help">' + ph('help', t('howTo')) + '<p class="help-t">' + esc(help) + '</p></div>' +
      (kb.length || tc.length || g.gamepad ? '<div class="panel">' + ph('pad', t('controls')) + '<div class="ctl">' +
        (kb.length ? '<div class="ctl-g"><span class="ctl-h">' + ic('keyboard') + t('keyboard') + '</span><ul>' + kb.map(ctlRow).join('') + '</ul></div>' : '') +
        (tc.length ? '<div class="ctl-g"><span class="ctl-h">' + ic('touch') + t('touch') + '</span><ul>' + tc.map(function (x) { return '<li class="kc kc-t kc-tc">' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
        (g.gamepad ? '<div class="ctl-g"><span class="ctl-h">' + ic('pad') + 'Gamepad</span><ul><li class="kc kc-t kc-tc">' + L('Hỗ trợ tay cầm chơi game', 'Gamepad supported') + '</li></ul></div>' : '') + '</div></div>' : '') +
      (achs.length ? '<div class="panel gi-achs">' + ph('medal', t('achievements'), '<small>' + nUn + '/' + achs.length + ' · ' + pct + '%</small>') + '<div class="bar ach-bar"><i style="width:' + pct + '%"></i></div><div class="ach-list">' +
        achSorted.map(function (a) { return achHtml(a, un[a.id]); }).join('') + '</div></div>' : '') + '</div>' +
      '<div class="gi-col">' +
      '<div class="panel gi-rec">' + ph('trophy', t('topScores')) +
      (modes.length > 1 ? '<div class="tabs" role="group">' + modes.map(function (m) { return '<button data-mode="' + m.id + '" aria-pressed="' + (m.id === curMode) + '">' + esc(I.pick(m, 'name')) + '</button>'; }).join('') + '</div>' : '') +
      (list.length ? '<table class="scores"><thead><tr><th>#</th><th>' + L('Tên', 'Name') + '</th><th>' + L('Điểm', 'Score') + '</th><th>' + L('Ngày', 'Date') + '</th></tr></thead><tbody>' +
        list.map(function (s, i) { return '<tr class="' + (i < 3 ? 'top' + (i + 1) : '') + (me && s.n === me ? ' me' : '') + '"><td><span class="rk">' + (i + 1) + '</span></td><td>' + esc(s.n) + '</td><td><b>' + esc(G.fmtScore(g, s.s, curMode)) + '</b></td><td>' + G.fmtDate(s.d) + '</td></tr>'; }).join('') + '</tbody></table>'
        : '<div class="empty-s"><span class="es-i">' + ic('trophy') + '</span><span>' + t('noScores') + '</span></div>') +
      (st.last ? '<p class="gi-last">' + ic('history') + t('lastPlayed') + ': <b>' + G.ago(st.last) + '</b></p>' : '') + '</div>' +
      (sheet ? '' : '<div class="panel gi-sim">' + ph('grid', t('similar')) + '<div class="sim">' + similar.map(G.card).join('') + '</div></div>') + '</div></div>';
    box.dataset.mode = curMode;
    box.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { box.dataset.mode = b.dataset.mode; info(g); }; });
    $('#favBtn').onclick = function () { var on = G.toggleFav(g.slug); G.toast(t(on ? 'favAdded' : 'favRemoved')); document.querySelectorAll('[data-c="fav"]').forEach(function (b) { b.setAttribute('aria-pressed', on); }); info(g); };
    var pb = box.querySelector('[data-play]');
    if (pb) pb.onclick = function () { window.scrollTo({ top: 0, behavior: G.smooth() }); var f = document.querySelector('#stage iframe'); try { f.contentWindow.focus(); } catch (e) { /* */ } };
    $('#shareBtn').onclick = function () {
      var url = location.origin + location.pathname + '#/g/' + g.slug, text = G.gName(g) + ' – GameGame';
      try { if (navigator.share) { navigator.share({ title: text, url: url }).catch(function () { /* */ }); return; } } catch (e) { /* */ }
      try { navigator.clipboard.writeText(url).then(function () { G.toast(t('linkCopied')); }); } catch (e) { G.toast(url); }
    };
  }

  function page(title, html, icon, hue) { main.innerHTML = '<div class="page view">' + G.pageHead(title, icon, hue) + html + '</div>'; }

  // ==================== [w15-pages] trung tâm người chơi: hồ sơ, thành tích, thống kê, thư viện, cài đặt ====================
  // Mọi dữ liệu nằm trong localStorage (cl:*) qua HubCore. Khóa mới: cl:profile {av,title,since}, cl:cols [{id,name,c,s:[slug]}],
  // cl:daylog {ngày:[lượt,giây]} + cl:daysnap {p,s} (nhật ký theo ngày suy từ chênh lệch tổng), cl:histClr (mốc xóa lịch sử).
  function fmtN(n) { return Number(n || 0).toLocaleString(en() ? 'en' : 'vi'); }
  function fmtH(sec) { sec = sec || 0; if (sec < 3600) return Math.round(sec / 60) + (en() ? ' min' : ' phút'); var h = sec / 3600; return (h < 10 ? h.toFixed(1).replace('.', en() ? '.' : ',') : fmtN(Math.round(h))) + (en() ? ' h' : ' giờ'); }
  function fmtDay(k) { var p = k.split('-'); try { return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(en() ? 'en-GB' : 'vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' }); } catch (e) { return k; } }
  var SI = { // vài biểu tượng thêm (nét giống bộ sprite)
    edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4', plus: 'M12 5v14M5 12h14', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', upload: 'M12 16V4M7 9l5-5 5 5M5 20h14', palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-2 0-3 3 0 4-1 2-2 2-4a8 8 0 0 0-8-8zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01',
    crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5z', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', db: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
    eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', code: 'M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14', ok: 'M4 12l5 5L20 6'
  };
  function si(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + SI[n] + '"/></svg>'; }
  function prof() { var p = Core.get('profile', null) || {}; return { av: +p.av || 0, title: p.title || 'tan-binh', since: p.since || 0 }; }
  function setProf(patch) { Core.update('profile', function (p) { p = p || {}; for (var k in patch) p[k] = patch[k]; return p; }, {}); }
  function pname() { return (Core.settings().name || '').trim(); }

  // ---------- nhật ký theo ngày (ghi khi trang phụ được nạp, khi đổi trang và khi ẩn tab) ----------
  function totals() { var st = Core.stats(), p = 0, s = 0; for (var k in st.games) { p += st.games[k].plays || 0; s += st.games[k].time || 0; } return { p: p, s: s }; }
  function trackDay() {
    var tt = totals(), snap = Core.get('daysnap', null);
    if (snap && (tt.p > snap.p || tt.s > snap.s)) {
      var d = Core.dayKey(), dp = Math.max(0, tt.p - snap.p), ds = Math.max(0, tt.s - snap.s);
      Core.update('daylog', function (l) { l = l || {}; var e = l[d] = l[d] || [0, 0]; e[0] += dp; e[1] += ds; var ks = Object.keys(l).sort(); while (ks.length > 400) delete l[ks.shift()]; return l; }, {});
    }
    if (!snap || tt.p !== snap.p || tt.s !== snap.s) Core.set('daysnap', { p: tt.p, s: tt.s });
    if (!Core.get('profile', null)) setProf({ since: Date.now() });
  }
  try { trackDay(); window.addEventListener('hashchange', trackDay); document.addEventListener('visibilitychange', function () { if (document.hidden) trackDay(); }); } catch (e) { /* */ }
  // mốc thời gian có thật trong dữ liệu: điểm, thành tích, lần chơi gần nhất
  function events() {
    var ev = [], sc = Core.get('scores', {}) || {}, a = Core.unlocked() || {}, st = Core.stats(), s, k;
    for (s in sc) for (k in sc[s]) if (Array.isArray(sc[s][k])) sc[s][k].forEach(function (e) { if (e && e.d > 0) ev.push(e.d); });
    for (s in a) for (k in a[s]) if (a[s][k] > 0) ev.push(a[s][k]);
    for (s in st.games) if (st.games[s].last > 0) ev.push(st.games[s].last);
    return ev;
  }
  function dayMap(ev) {
    var m = {}, log = Core.get('daylog', {}) || {}, c = {}, k;
    ev.forEach(function (ts) { var d = Core.dayKey(new Date(ts)); c[d] = (c[d] || 0) + 1; });
    for (k in c) m[k] = { n: c[k], t: 0 };
    for (k in log) { var e = m[k] = m[k] || { n: 0, t: 0 }; e.n = Math.max(e.n, log[k][0] || 0); e.t = log[k][1] || 0; }
    return m;
  }

  // ---------- chú thích nổi cho biểu đồ (rê chuột / chạm / focus) ----------
  var tipEl = null;
  function tipHide() { if (tipEl) tipEl.classList.remove('on'); }
  function tipShow(el) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'vtip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
    tipEl.textContent = el.getAttribute('data-tip');
    var r = el.getBoundingClientRect(), w = tipEl.offsetWidth || 120, x = Math.max(8 + w / 2, Math.min(innerWidth - 8 - w / 2, r.left + r.width / 2));
    tipEl.style.left = x + 'px'; tipEl.style.top = Math.max(8, r.top - 8) + 'px'; tipEl.classList.add('on');
  }
  document.addEventListener('pointerover', function (e) { var el = e.target.closest && e.target.closest('.hub [data-tip]'); if (el) tipShow(el); else tipHide(); }, { passive: true });
  document.addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest('.hub [data-tip]'); if (el) tipShow(el); else tipHide(); });
  window.addEventListener('scroll', tipHide, { passive: true });
  window.addEventListener('hashchange', tipHide);

  // ---------- hộp thoại ----------
  function modal(html, cls) {
    var d = document.createElement('dialog'); d.className = 'pdlg' + (cls ? ' ' + cls : '');
    d.innerHTML = '<div class="pdlg-in">' + html + '</div>';
    document.body.appendChild(d);
    d.addEventListener('close', function () { d.remove(); });
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    window.addEventListener('hashchange', function x() { window.removeEventListener('hashchange', x); if (d.open) d.close(); });
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    return d;
  }
  function dlgHead(icn, title, sub) { return '<div class="pdlg-h"><span class="hic">' + icn + '</span><div><h2>' + title + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div><button class="btn sm icon ghost" data-close aria-label="' + L('Đóng', 'Close') + '">' + ic('x') + '</button></div>'; }

  // ---------- ảnh đại diện tự vẽ (SVG) ----------
  var AVP = [['#8f7dff', '#4b36c9', '#ffe08a'], ['#2dd4bf', '#0b6b84', '#e9fffb'], ['#ff9a62', '#d43f6f', '#fff2e3'], ['#5cb8ff', '#2a4fbf', '#ffd166'], ['#46dc9b', '#127a5a', '#f2fff8'], ['#ff86c8', '#8a46f0', '#ffffff']];
  var avN = 0;
  function avatar(i, cls) {
    i = (+i || 0) % 12; var sh = i % 6, p = AVP[(i + Math.floor(i / 6) * 3) % 6], id = 'avg' + (avN++), b = p[2], y = 36, dark = '#1b1533', body = '';
    if (sh === 0) { body = '<circle cx="32" cy="34" r="18" fill="' + b + '"/><circle cx="24" cy="26" r="3.5" fill="#000" opacity=".1"/><circle cx="41" cy="43" r="2.6" fill="#000" opacity=".1"/><circle cx="42" cy="27" r="1.8" fill="#000" opacity=".1"/>'; }
    else if (sh === 1) { body = '<path d="M32 19v-6" stroke="' + b + '" stroke-width="2.6" stroke-linecap="round"/><circle cx="32" cy="11.5" r="3.2" fill="' + p[0] + '" stroke="' + b + '" stroke-width="2"/><rect x="15" y="19" width="34" height="30" rx="10" fill="' + b + '"/><rect x="20" y="26" width="24" height="15" rx="5" fill="' + dark + '"/>'; y = 33; dark = '#7ef9ff'; }
    else if (sh === 2) { body = '<path d="M17 51V33a15 15 0 0 1 30 0v18l-5-4-5 4-5-4-5 4-5-4z" fill="' + b + '"/>'; y = 33; }
    else if (sh === 3) { body = '<path d="M16 17l13 9-11 9zM48 17l-13 9 11 9z" fill="' + b + '"/><circle cx="32" cy="37" r="16" fill="' + b + '"/>'; y = 38; }
    else if (sh === 4) { body = '<path d="M32 13l5.6 12.4 13.4 1.5-10 9.1 2.8 13.2L32 42.5l-11.8 6.7 2.8-13.2-10-9.1 13.4-1.5z" fill="' + b + '" stroke="' + b + '" stroke-width="4" stroke-linejoin="round"/>'; y = 33; }
    else { body = '<ellipse cx="32" cy="34" rx="25" ry="7" fill="none" stroke="' + b + '" stroke-width="3" opacity=".55" transform="rotate(-16 32 34)"/><circle cx="32" cy="33" r="15" fill="' + b + '"/><path d="M8 40a25 7 -16 0 0 48-13" fill="none" stroke="' + b + '" stroke-width="3" transform="rotate(-16 32 34)"/>'; y = 33; }
    var face = '<circle cx="27" cy="' + y + '" r="2.6" fill="' + dark + '"/><circle cx="37" cy="' + y + '" r="2.6" fill="' + dark + '"/>' +
      (sh === 1 ? '<path d="M29 ' + (y + 4.5) + 'q3 2.4 6 0" fill="none" stroke="' + dark + '" stroke-width="1.8" stroke-linecap="round"/>' :
        '<path d="M29 ' + (y + 5) + 'q3 3 6 0" fill="none" stroke="#1b1533" stroke-width="2" stroke-linecap="round"/><circle cx="22.5" cy="' + (y + 4) + '" r="2.6" fill="#ff6f9f" opacity=".45"/><circle cx="41.5" cy="' + (y + 4) + '" r="2.6" fill="#ff6f9f" opacity=".45"/>');
    return '<svg class="av' + (cls ? ' ' + cls : '') + '" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + p[0] + '"/><stop offset="1" stop-color="' + p[1] + '"/></linearGradient></defs>' +
      '<circle cx="32" cy="32" r="32" fill="url(#' + id + ')"/><circle cx="20" cy="14" r="14" fill="#fff" opacity=".12"/>' + body + face + '</svg>';
  }
  function avPicker(cb) {
    var cur = prof().av, h = '';
    for (var i = 0; i < 12; i++) h += '<button class="avp" data-av="' + i + '" aria-pressed="' + (i === cur) + '" aria-label="' + L('Ảnh đại diện ', 'Avatar ') + (i + 1) + '">' + avatar(i) + '</button>';
    var d = modal(dlgHead(ic('user'), L('Chọn ảnh đại diện', 'Choose an avatar'), L('Nhân vật tự vẽ của GameGame', 'Original GameGame characters')) + '<div class="avg">' + h + '</div>');
    d.querySelector('.avg').onclick = function (e) { var b = e.target.closest('[data-av]'); if (!b) return; setProf({ av: +b.dataset.av }); d.close(); G.toast(L('Đã đổi ảnh đại diện', 'Avatar updated')); cb(); };
  }

  // ---------- danh hiệu ----------
  function ctx() {
    var pl = G.playerLevel(), st = Core.stats(), ev = events(), tried = 0, full = 0, night = 0, early = 0, all = Core.unlocked();
    for (var k in st.games) if (st.games[k].plays) tried++;
    G.games().forEach(function (g) { var n = g.achN || (g.achievements || []).length; if (n && Object.keys(all[g.slug] || {}).length >= n) full++; });
    ev.forEach(function (ts) { var h = new Date(ts).getHours(); if (h < 5) night++; else if (h >= 5 && h < 8) early++; });
    return { pl: pl, st: st, ev: ev, tried: tried, full: full, night: night, early: early };
  }
  var TITLES = [
    ['tan-binh', 'Tân binh', 'Rookie', function () { return 1; }, 'Mặc định', 'Default'],
    ['ham-choi', 'Ham chơi', 'Enthusiast', function (c) { return c.pl.lv >= 3; }, 'Đạt cấp 3', 'Reach level 3'],
    ['ky-thu', 'Kỳ thủ', 'Tactician', function (c) { return c.pl.lv >= 6; }, 'Đạt cấp 6', 'Reach level 6'],
    ['cao-thu', 'Cao thủ', 'Ace', function (c) { return c.pl.lv >= 10; }, 'Đạt cấp 10', 'Reach level 10'],
    ['dai-cao-thu', 'Đại cao thủ', 'Grandmaster', function (c) { return c.pl.lv >= 15; }, 'Đạt cấp 15', 'Reach level 15'],
    ['huyen-thoai', 'Huyền thoại', 'Legend', function (c) { return c.pl.lv >= 22; }, 'Đạt cấp 22', 'Reach level 22'],
    ['tham-hiem', 'Nhà thám hiểm', 'Explorer', function (c) { return c.tried >= 20; }, 'Chơi thử 20 game', 'Try 20 games'],
    ['suu-tam', 'Nhà sưu tầm', 'Collector', function (c) { return c.pl.ach >= 50; }, 'Mở 50 thành tích', 'Unlock 50 achievements'],
    ['ben-bi', 'Bền bỉ', 'Unstoppable', function (c) { return (c.st.bestStreak || 0) >= 7; }, 'Chuỗi 7 ngày', '7-day streak'],
    ['tron-ven', 'Trọn vẹn', 'Completionist', function (c) { return c.full >= 1; }, 'Hoàn thành 100% một game', '100% one game'],
    ['cu-dem', 'Cú đêm', 'Night owl', function (c) { return c.night >= 3; }, 'Chơi sau nửa đêm 3 lần', 'Play after midnight 3 times'],
    ['chim-som', 'Chim sớm', 'Early bird', function (c) { return c.early >= 3; }, 'Chơi lúc 5–8 giờ sáng 3 lần', 'Play at 5–8 am 3 times']
  ];
  function titleOf(c) { var id = prof().title, x = TITLES.filter(function (t_) { return t_[0] === id && t_[3](c); })[0] || TITLES[0]; return L(x[1], x[2]); }

  // ---------- khung chung: tab trung tâm người chơi ----------
  var HUBT = [['ho-so', 'user', 'Hồ sơ', 'Profile'], ['thanh-tich', 'trophy', 'Thành tích', 'Achievements'], ['thong-ke', 'chart', 'Thống kê', 'Stats'], ['yeu-thich', 'heart', 'Thư viện', 'Library'], ['cai-dat', 'sliders', 'Cài đặt', 'Settings']];
  function hubNav(cur) {
    return '<nav class="hn" aria-label="' + L('Trung tâm người chơi', 'Player hub') + '"><div class="hn-in">' + HUBT.map(function (x) {
      return '<a href="#/' + x[0] + '"' + (x[0] === cur ? ' aria-current="page"' : '') + '>' + ic(x[1]) + '<span>' + L(x[2], x[3]) + '</span></a>';
    }).join('') + '</div></nav>';
  }
  function hh(eyebrow, title, sub, extra) { return '<header class="hh"><div><span class="eyebrow">' + eyebrow + '</span><h1>' + title + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (extra || '') + '</header>'; }
  function hubPage(key, html, cls) {
    main.innerHTML = '<div class="page view hub' + (cls ? ' ' + cls : '') + '">' + hubNav(key) + html + '</div>';
    var a = main.querySelector('.hn [aria-current]'); if (a && a.scrollIntoView && a.parentNode.scrollWidth > a.parentNode.clientWidth) a.parentNode.scrollLeft = a.offsetLeft - 16;
  }
  // [w19] ô trống có chiều sâu: 3 bìa game nổi bật xếp quạt sau biểu tượng
  function emptyFan(seed) {
    var l = (G.games ? G.games() : []).filter(function (g) { return g.featured && !g.premium; }); if (l.length < 3) return '';
    var o = Core.hashStr(seed) % l.length;
    return '<span class="es-fan" aria-hidden="true">' + [0, 1, 2].map(function (k) { return '<img src="' + G.cover(l[(o + k * 5) % l.length]) + '" alt="" width="96" height="72" loading="lazy" decoding="async">'; }).join('') + '</span>';
  }
  function emptyBox(icn, title, sub, cta) { return '<div class="hb-empty">' + emptyFan(title) + '<span class="es-i">' + icn + '</span><b>' + title + '</b><p>' + sub + '</p>' + (cta || '') + '</div>'; }
  function kpi(icn, hue, v, l, sub) { return '<div class="kpi" style="--hue:' + hue + '"><span class="hic">' + ic(icn) + '</span><b>' + v + '</b><span>' + l + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }

  // ---------- độ hiếm (ước tính theo thứ tự khó dần trong danh sách thành tích của game) ----------
  var RAR = [['Thường', 'Common', '#9aa6bd'], ['Hiếm', 'Rare', '#4da3ff'], ['Sử thi', 'Epic', '#b07cff'], ['Huyền thoại', 'Legendary', '#ffb547']];
  function rarity(i, n) { var r = n <= 1 ? 0 : i / (n - 1); return r < 0.4 ? 0 : r < 0.7 ? 1 : r < 0.95 ? 2 : 3; }
  function achTile(x, withGame) {
    var r = RAR[x.r], when = x.when;
    return '<div class="at r' + x.r + (when ? '' : ' locked') + '" style="--rc:' + r[2] + '"><span class="at-i" aria-hidden="true">' + esc(x.a.icon || '🏅') + '<i>' + ic(when ? 'check' : 'lock') + '</i></span>' +
      '<div class="at-t"><span class="at-r">' + L(r[0], r[1]) + (withGame ? ' · ' + esc(G.gName(x.g)) : '') + '</span><b>' + esc(I.pick(x.a, 'name')) + '</b><small>' + esc(I.pick(x.a, 'desc')) + '</small>' +
      (when ? '<em>' + ic('check') + G.fmtDate(when) + '</em>' : '') + '</div></div>';
  }
  function allAch() {
    var un = Core.unlocked(), out = [];
    G.games().forEach(function (g) { var achs = g.achievements || [], u = un[g.slug] || {}; achs.forEach(function (a, i) { out.push({ g: g, a: a, r: rarity(i, achs.length), when: u[a.id] || 0 }); }); });
    return out;
  }

  // ==================== HỒ SƠ ====================
  function profile() {
    if (!profile.d) { profile.d = 1; return G.details(function () { if (/^#\/ho-so/.test(location.hash)) profile(); }); }
    var c = ctx(), pl = c.pl, st = c.st, pr = prof(), name = pname(), tt = totals(), all = allAch();
    var got = all.filter(function (x) { return x.when; }).sort(function (a, b) { return b.when - a.when; });
    var since = pr.since || (c.ev.length ? Math.min.apply(null, c.ev) : Date.now());
    if (c.ev.length) since = Math.min(since, Math.min.apply(null, c.ev));
    var xa = pl.ach * 40, xp = 0, xt = 0, xd = (st.days || 0) * 15;
    for (var k in st.games) { xp += (st.games[k].plays || 0) * 5; xt += Math.floor((st.games[k].time || 0) / 60) * 2; }
    var src = [[L('Thành tích', 'Achievements'), xa, '#ffc95c'], [L('Lượt chơi', 'Plays'), xp, '#8f7dff'], [L('Thời gian', 'Time'), xt, '#5cb8ff'], [L('Ngày ghé thăm', 'Days visited'), xd, '#3ddc97']];
    var sum = Math.max(1, xa + xp + xt + xd);
    var top = Object.keys(st.games).map(function (s) { return { g: G.by()[s], s: st.games[s] }; }).filter(function (r) { return r.g && r.s.plays; }).sort(function (a, b) { return (b.s.time || 0) - (a.s.time || 0) || b.s.plays - a.s.plays; }).slice(0, 3);
    var rec = Object.keys(st.games).map(function (s) { return G.by()[s]; }).filter(function (g) { return g && G.lastPlayed(g.slug); }).sort(function (a, b) { return G.lastPlayed(b.slug) - G.lastPlayed(a.slug); }).slice(0, 6);
    var unlockedT = TITLES.filter(function (x) { return x[3](c); }).length;
    hubPage('ho-so',
      '<section class="pf" style="--avc:' + AVP[(pr.av + Math.floor(pr.av / 6) * 3) % 6][0] + '"><div class="pf-bg" aria-hidden="true"></div>' +
      '<button class="pf-av" id="pfAv" aria-label="' + L('Đổi ảnh đại diện', 'Change avatar') + '">' + avatar(pr.av) + '<span class="pf-ed">' + si('edit') + '</span></button>' +
      '<div class="pf-t"><button class="pf-title" id="pfTitle">' + si('crown') + '<span>' + esc(titleOf(c)) + '</span>' + ic('right') + '</button>' +
      '<h1 id="pfName">' + (name ? esc(name) : L('Người chơi', 'Player')) + '<button class="btn sm icon ghost" id="pfEdit" aria-label="' + L('Đổi tên', 'Rename') + '">' + si('edit') + '</button></h1>' +
      '<p class="pf-sub">' + L('Tham gia từ ', 'Playing since ') + G.fmtDate(since) + ' · ' + c.tried + ' ' + L('game đã chơi', 'games played') + '</p>' +
      '<div class="pf-xp"><div class="bar"><i style="width:' + pl.pct + '%"></i></div><span><b>' + fmtN(pl.xp) + ' XP</b> · ' + L('còn ', '') + fmtN(pl.toNext) + L(' XP lên cấp ', ' XP to level ') + (pl.lv + 1) + '</span></div></div>' +
      '<div class="pf-lv">' + G.ring(pl.pct, '<small>' + t('lvShort') + '</small><b>' + pl.lv + '</b>') + '</div>' +
      '<div class="pf-n"><div><b>' + fmtN(pl.ach) + '</b><span>' + L('Thành tích', 'Achievements') + '</span></div><div><b>' + fmtH(tt.s) + '</b><span>' + L('Đã chơi', 'Played') + '</span></div>' +
      '<div><b>' + ic('flame') + (st.currentStreak || 0) + '</b><span>' + L('Chuỗi ngày', 'Day streak') + '</span></div><div><b>' + fmtN(tt.p) + '</b><span>' + L('Lượt chơi', 'Plays') + '</span></div></div></section>' +
      '<div class="hb-grid">' +
      '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Nguồn kinh nghiệm', 'Where your XP comes from') + '</h2><small>' + fmtN(pl.xp) + ' XP</small></div>' +
      '<div class="stk" role="img" aria-label="' + src.map(function (s) { return s[0] + ' ' + s[1] + ' XP'; }).join(', ') + '">' + src.map(function (s) { return s[1] ? '<i style="flex:' + s[1] + ';--c:' + s[2] + '" data-tip="' + s[0] + ': ' + fmtN(s[1]) + ' XP"></i>' : ''; }).join('') + '</div>' +
      '<ul class="lgd">' + src.map(function (s) { return '<li style="--c:' + s[2] + '"><i></i><span>' + s[0] + '</span><b>' + fmtN(s[1]) + '</b><small>' + Math.round(s[1] * 100 / sum) + '%</small></li>'; }).join('') + '</ul>' +
      '<p class="hb-note">' + L('Mỗi thành tích +40 XP · mỗi lượt chơi +5 · mỗi phút +2 · mỗi ngày ghé thăm +15.', 'Each achievement +40 XP · each play +5 · each minute +2 · each day visited +15.') + '</p></section>' +
      '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Game ruột', 'Top games') + '</h2><a class="lnk" href="#/thong-ke">' + L('Thống kê', 'Stats') + ic('right') + '</a></div>' +
      (top.length ? '<ol class="pod">' + top.map(function (r, i) { return '<li><a href="#/g/' + r.g.slug + '" style="--hue:' + G.hueOf(r.g) + '"><span class="pod-n">' + (i + 1) + '</span><img src="' + G.art(r.g) + '" alt="" width="72" height="54" loading="lazy"><span class="pod-t"><b>' + esc(G.gName(r.g)) + '</b><small>' + fmtH(r.s.time) + ' · ' + fmtN(r.s.plays) + ' ' + L('lượt', 'plays') + '</small></span>' + ic('play', 'pod-p') + '</a></li>'; }).join('') + '</ol>'
        : emptyBox(ic('play'), L('Chưa có game nào', 'No games yet'), L('Chơi vài ván để thấy game bạn thích nhất ở đây.', 'Play a few rounds to see your favourites here.'), '<a class="btn primary sm" href="#/kham-pha">' + ic('compass') + L('Khám phá', 'Explore') + '</a>')) + '</section></div>' +
      '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Danh hiệu', 'Titles') + '</h2><small>' + unlockedT + '/' + TITLES.length + '</small></div><div class="ttl">' +
      TITLES.map(function (x) { var on = x[3](c), eq = pr.title === x[0] || (!TITLES.some(function (y) { return y[0] === pr.title && y[3](c); }) && x[0] === 'tan-binh'); return '<button class="tt' + (on ? '' : ' off') + '" data-title="' + x[0] + '" aria-pressed="' + eq + '"' + (on ? '' : ' aria-disabled="true"') + '><span class="tt-i">' + (on ? si('crown') : ic('lock')) + '</span><span><b>' + L(x[1], x[2]) + '</b><small>' + L(x[4], x[5]) + '</small></span>' + (eq ? '<em>' + si('ok') + '</em>' : '') + '</button>'; }).join('') + '</div></section>' +
      (got.length ? '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Thành tích mới nhất', 'Latest achievements') + '</h2><a class="lnk" href="#/thanh-tich">' + L('Tất cả', 'All') + ic('right') + '</a></div><div class="at-grid">' + got.slice(0, 4).map(function (x) { return achTile(x, true); }).join('') + '</div></section>' : '') +
      (rec.length ? '<section class="hb-sec"><div class="hb-h"><h2>' + L('Chơi gần đây', 'Recently played') + '</h2><a class="lnk" href="#/yeu-thich?tab=lich-su">' + L('Lịch sử', 'History') + ic('right') + '</a></div><div class="grid hb-cards">' + rec.map(G.card).join('') + '</div></section>' : ''), 'hubw');
    $('#pfAv').onclick = function () { avPicker(function () { profile(); G.syncChrome(); }); };
    $('#pfEdit').onclick = function () {
      var h = $('#pfName'); h.innerHTML = '<input class="field pf-in" id="pfIn" maxlength="16" value="' + esc(name) + '" placeholder="' + L('Tên của bạn', 'Your name') + '" aria-label="' + L('Tên người chơi', 'Player name') + '"><button class="btn sm primary" id="pfOk">' + si('ok') + L('Lưu', 'Save') + '</button>';
      var inp = $('#pfIn'); inp.focus(); inp.select();
      function ok() { Core.setSettings({ name: inp.value.trim().slice(0, 16) }); profile(); }
      $('#pfOk').onclick = ok; inp.onkeydown = function (e) { if (e.key === 'Enter') ok(); else if (e.key === 'Escape') profile(); };
    };
    $('#pfTitle').onclick = function () { var el = main.querySelector('.ttl'); el.scrollIntoView({ behavior: G.smooth(), block: 'center' }); };
    main.querySelector('.ttl').onclick = function (e) {
      var b = e.target.closest('[data-title]'); if (!b) return;
      if (b.classList.contains('off')) { G.toast(L('Chưa mở: ', 'Locked: ') + b.querySelector('small').textContent); return; }
      setProf({ title: b.dataset.title }); G.toast(L('Đã đổi danh hiệu', 'Title equipped')); var y = scrollY; profile(); scrollTo(0, y);
    };
  }

  // ==================== THÀNH TÍCH ====================
  var AF = { st: 'all', r: -1, q: '', sort: 'prog', n: 24 };
  function achievements() {
    if (!achievements.d) { achievements.d = 1; return G.details(function () { if (/^#\/thanh-tich/.test(location.hash)) achievements(); }); }
    var all = allAch(), pl = G.playerLevel(), total = all.length, got = 0, rc = [[0, 0], [0, 0], [0, 0], [0, 0]];
    all.forEach(function (x) { rc[x.r][1]++; if (x.when) { got++; rc[x.r][0]++; } });
    var pct = total ? Math.round(got * 100 / total) : 0;
    var latest = all.filter(function (x) { return x.when; }).sort(function (a, b) { return b.when - a.when; }).slice(0, 8);
    var games = {}; all.forEach(function (x) { var r = games[x.g.slug] = games[x.g.slug] || { g: x.g, n: 0, got: 0 }; r.n++; if (x.when) r.got++; });
    var near = Object.keys(games).map(function (s) { return games[s]; }).filter(function (r) { return r.got && r.got < r.n; }).sort(function (a, b) { return (b.got / b.n) - (a.got / a.n) || b.got - a.got; }).slice(0, 4);
    var badges = [[10, '#cd7f4f', 'Đồng', 'Bronze'], [25, '#c0c6d6', 'Bạc', 'Silver'], [50, '#ffc95c', 'Vàng', 'Gold'], [75, '#5cd6ff', 'Bạch kim', 'Platinum'], [100, '#b48cff', 'Kim cương', 'Diamond']];
    hubPage('thanh-tich',
      '<section class="ah"><div class="ah-rings">' + G.ring(pct, '<b>' + pct + '<small>%</small></b>', 'ah-big') + '</div>' +
      '<div class="ah-t"><span class="eyebrow">' + ic('trophy') + L('Bộ sưu tập thành tích', 'Achievement collection') + '</span><h1>' + t('achievements') + '</h1>' +
      '<p><b>' + fmtN(got) + '</b> / ' + fmtN(total) + ' ' + L('đã mở khóa', 'unlocked') + ' · ' + t('level') + ' ' + pl.lv + ' · ' + fmtN(pl.xp) + ' XP</p>' +
      '<div class="rar">' + RAR.map(function (r, i) { return '<div class="rar-i" style="--rc:' + r[2] + '"><span><i></i>' + L(r[0], r[1]) + '</span><b>' + rc[i][0] + '<small>/' + rc[i][1] + '</small></b><span class="bar"><i style="width:' + (rc[i][1] ? Math.round(rc[i][0] * 100 / rc[i][1]) : 0) + '%"></i></span></div>'; }).join('') + '</div></div></section>' +
      '<div class="medals" aria-label="' + t('medals') + '">' + badges.map(function (b) { var on = pct >= b[0]; return '<div class="medal' + (on ? '' : ' off') + '" style="--mc:' + b[1] + '" data-tip="' + L(b[2], b[3]) + ': ' + L('mở ', 'unlock ') + b[0] + '% ' + L('thành tích', 'of achievements') + '"><span class="md-i">' + ic(on ? 'medal' : 'lock') + '</span><b>' + L(b[2], b[3]) + '</b><small>' + b[0] + '%</small><span class="bar"><i style="width:' + Math.min(100, Math.round(pct * 100 / b[0])) + '%"></i></span></div>'; }).join('') + '</div>' +
      (latest.length || near.length ? '<div class="hb-grid ah-2">' +
        (latest.length ? '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Mới mở khóa', 'Recently unlocked') + '</h2></div><div class="tl">' + latest.slice(0, 5).map(function (x) { return '<a class="tl-i" href="#/g/' + x.g.slug + '" style="--rc:' + RAR[x.r][2] + '"><span class="tl-e" aria-hidden="true">' + esc(x.a.icon || '🏅') + '</span><span><b>' + esc(I.pick(x.a, 'name')) + '</b><small>' + esc(G.gName(x.g)) + ' · ' + L(RAR[x.r][0], RAR[x.r][1]) + '</small></span><em>' + G.ago(x.when) + '</em></a>'; }).join('') + '</div></section>' : '') +
        (near.length ? '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Sắp hoàn thành', 'Almost there') + '</h2></div><div class="nr">' + near.map(function (r) { var p = Math.round(r.got * 100 / r.n); return '<a class="nr-i" href="#/g/' + r.g.slug + '"><img src="' + G.art(r.g) + '" alt="" width="64" height="48" loading="lazy"><span><b>' + esc(G.gName(r.g)) + '</b><span class="bar"><i style="width:' + p + '%"></i></span></span><em>' + r.got + '/' + r.n + '</em></a>'; }).join('') + '</div></section>' : '') + '</div>' : '') +
      '<div class="hb-h hb-h2"><h2>' + L('Tất cả thành tích', 'All achievements') + '</h2></div>' +
      '<div class="flt" role="search"><label class="flt-q">' + ic('search') + '<input type="search" id="afQ" placeholder="' + L('Tìm thành tích hoặc game…', 'Search achievements or games…') + '" value="' + esc(AF.q) + '" aria-label="' + L('Tìm thành tích', 'Search achievements') + '"></label>' +
      '<div class="seg" role="radiogroup" id="afSt">' + [['all', L('Tất cả', 'All')], ['on', L('Đã mở', 'Unlocked')], ['off', L('Chưa mở', 'Locked')]].map(function (o) { return '<button role="radio" data-v="' + o[0] + '" aria-checked="' + (AF.st === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
      '<select id="afSort" aria-label="' + L('Sắp xếp', 'Sort') + '">' + [['prog', L('Tiến độ cao nhất', 'Most progress')], ['recent', L('Mới mở gần đây', 'Recently unlocked')], ['az', L('Tên A–Z', 'Name A–Z')], ['most', L('Nhiều thành tích nhất', 'Most achievements')]].map(function (o) { return '<option value="' + o[0] + '"' + (AF.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<div class="rchips" role="group" aria-label="' + L('Độ hiếm', 'Rarity') + '">' + RAR.map(function (r, i) { return '<button class="rchip" data-r="' + i + '" aria-pressed="' + (AF.r === i) + '" style="--rc:' + r[2] + '"><i></i>' + L(r[0], r[1]) + '</button>'; }).join('') + '</div></div>' +
      '<div id="afList"></div><p class="hb-note">' + L('Độ hiếm được ước tính theo độ khó của thành tích trong từng game (không có máy chủ nên không so sánh với người chơi khác).', 'Rarity is estimated from each achievement\'s difficulty within its game (there is no server, so nothing is compared with other players).') + '</p>', 'hubw');
    function list() {
      var q = Core.normalize(AF.q), byG = {}, order = [];
      all.forEach(function (x) {
        if (AF.st === 'on' && !x.when) return; if (AF.st === 'off' && x.when) return; if (AF.r >= 0 && x.r !== AF.r) return;
        if (q && Core.normalize(I.pick(x.a, 'name') + ' ' + I.pick(x.a, 'desc') + ' ' + G.gName(x.g)).indexOf(q) < 0) return;
        if (!byG[x.g.slug]) { byG[x.g.slug] = []; order.push(x.g.slug); } byG[x.g.slug].push(x);
      });
      var rows = order.map(function (s) { var r = games[s]; return { g: r.g, n: r.n, got: r.got, items: byG[s], last: Math.max.apply(null, byG[s].map(function (x) { return x.when; })) }; });
      rows.sort(AF.sort === 'az' ? function (a, b) { return G.gName(a.g).localeCompare(G.gName(b.g), 'vi'); } : AF.sort === 'recent' ? function (a, b) { return b.last - a.last || a.g._i - b.g._i; } : AF.sort === 'most' ? function (a, b) { return b.n - a.n || a.g._i - b.g._i; } :
        function (a, b) { return (b.got / b.n) - (a.got / a.n) || G.plays(b.g.slug) - G.plays(a.g.slug) || a.g._i - b.g._i; });
      var open = !!(q || AF.r >= 0 || AF.st !== 'all'), nItems = rows.reduce(function (s, r) { return s + r.items.length; }, 0);
      var box = $('#afList'); if (!box) return;
      box.innerHTML = '<p class="flt-n">' + fmtN(nItems) + ' ' + L('thành tích', 'achievements') + ' · ' + rows.length + ' game</p>' + (rows.length ? '<div class="achgs">' + rows.slice(0, AF.n).map(function (r, i) {
        var p = Math.round(r.got * 100 / r.n);
        return '<details class="achg' + (p === 100 ? ' done' : '') + '"' + (open && i < 6 ? ' open' : '') + '><summary><img src="' + G.art(r.g) + '" alt="" loading="lazy" width="60" height="45"><span><b>' + esc(G.gName(r.g)) + '</b><span class="bar"><i style="width:' + p + '%"></i></span></span><em>' + r.got + '/' + r.n + '</em>' + ic('right') + '</summary>' +
          '<div class="at-grid">' + r.items.map(function (x) { return achTile(x); }).join('') + '</div><div class="go"><a class="btn sm" href="#/g/' + r.g.slug + '">' + ic('play') + t('play') + '</a></div></details>';
      }).join('') + '</div>' + (rows.length > AF.n ? '<div class="more"><button class="btn" id="afMore">' + L('Xem thêm', 'Show more') + ' · ' + (rows.length - AF.n) + '</button></div>' : '')
        : emptyBox(ic('search'), L('Không có thành tích phù hợp', 'No matching achievements'), L('Thử bỏ bớt bộ lọc.', 'Try removing some filters.'), '<button class="btn sm" id="afReset">' + L('Bỏ lọc', 'Clear filters') + '</button>'));
      var m = $('#afMore'); if (m) m.onclick = function () { AF.n += 24; list(); };
      var rs = $('#afReset'); if (rs) rs.onclick = function () { AF.st = 'all'; AF.r = -1; AF.q = ''; AF.n = 24; achievements(); };
    }
    list();
    var qt = 0;
    $('#afQ').oninput = function () { var v = this.value; clearTimeout(qt); qt = setTimeout(function () { AF.q = v; AF.n = 24; list(); }, 120); };
    $('#afSt').onclick = function (e) { var b = e.target.closest('[data-v]'); if (!b) return; AF.st = b.dataset.v; AF.n = 24; this.querySelectorAll('[data-v]').forEach(function (x) { x.setAttribute('aria-checked', x === b); }); list(); };
    $('#afSort').onchange = function () { AF.sort = this.value; list(); };
    main.querySelector('.rchips').onclick = function (e) { var b = e.target.closest('[data-r]'); if (!b) return; var r = +b.dataset.r; AF.r = AF.r === r ? -1 : r; AF.n = 24; this.querySelectorAll('[data-r]').forEach(function (x) { x.setAttribute('aria-pressed', +x.dataset.r === AF.r); }); list(); };
  }

  // ==================== THỐNG KÊ ====================
  var SF = { by: 'time', sort: 'plays', q: '', n: 15 };
  function heat(dm) {
    var today = new Date(); today.setHours(12, 0, 0, 0);
    var dow = (today.getDay() + 6) % 7, W = 53, cs = 12, gp = 3, st = cs + gp, ox = 30, oy = 18;
    var start = new Date(today); start.setDate(start.getDate() - dow - (W - 1) * 7);
    var mx = 1, k, cells = '', months = '', lastM = -1, lastW = -9, active = 0, sumN = 0;
    for (k in dm) if (dm[k].n > mx) mx = dm[k].n;
    var MN = en() ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'];
    for (var w = 0; w < W; w++) for (var d = 0; d < 7; d++) {
      var dt = new Date(start); dt.setDate(start.getDate() + w * 7 + d);
      if (dt > today) continue;
      if (d === 0 && dt.getMonth() !== lastM) { lastM = dt.getMonth(); if (w < W - 1 && w - lastW >= 3 && (w > 0 || dt.getDate() <= 7)) { lastW = w; months += '<text x="' + (ox + w * st) + '" y="11">' + MN[lastM] + '</text>'; } }
      var key = Core.dayKey(dt), e = dm[key], n = e ? e.n : 0, lv = n ? Math.min(4, Math.ceil(n * 4 / mx)) : 0;
      if (n) { active++; sumN += n; }
      cells += '<rect class="h' + lv + (key === Core.dayKey() ? ' td' : '') + '" x="' + (ox + w * st) + '" y="' + (oy + d * st) + '" width="' + cs + '" height="' + cs + '" rx="3" data-tip="' + fmtDay(key) + ' · ' + (n ? n + L(' hoạt động', ' activities') + (e.t ? ' · ' + fmtH(e.t) : '') : L('không chơi', 'no play')) + '"/>';
    }
    var DL = en() ? ['Mon', '', 'Wed', '', 'Fri', '', ''] : ['T2', '', 'T4', '', 'T6', '', ''];
    var dl = DL.map(function (s, i) { return s ? '<text x="0" y="' + (oy + i * st + 10) + '">' + s + '</text>' : ''; }).join('');
    var wd = ox + W * st, ht = oy + 7 * st;
    return { active: active, sum: sumN, svg: '<svg class="hm" viewBox="0 0 ' + wd + ' ' + ht + '" width="' + wd + '" height="' + ht + '" role="img" aria-label="' + L('Lịch hoạt động 12 tháng qua: ', 'Activity over the last 12 months: ') + active + L(' ngày có chơi', ' active days') + '">' + months + dl + cells + '</svg>' };
  }
  function bars(vals, labels, tips, cls) {
    var mx = Math.max.apply(null, vals.concat([1]));
    return '<div class="vb ' + (cls || '') + '">' + vals.map(function (v, i) { return '<div class="vb-c" data-tip="' + tips[i] + '"><span class="vb-b"><i style="height:' + (v ? Math.max(4, Math.round(v * 100 / mx)) : 0) + '%"></i></span><small>' + (labels[i] || '') + '</small></div>'; }).join('') + '</div>';
  }
  function donut(parts, center) {
    var r = 15.9155, tot = parts.reduce(function (s, p) { return s + p.v; }, 0) || 1, off = 25, segs = '', gap = parts.filter(function (p) { return p.v; }).length > 1 ? 0.8 : 0;
    parts.forEach(function (p) { if (!p.v) return; var len = p.v * 100 / tot; segs += '<circle cx="21" cy="21" r="' + r + '" fill="none" stroke="' + p.c + '" stroke-width="5" stroke-dasharray="' + Math.max(0.1, len - gap).toFixed(2) + ' ' + (100 - Math.max(0.1, len - gap)).toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '" data-tip="' + esc(p.l) + ': ' + Math.round(len) + '%"/>'; off -= len; });
    return '<div class="dn"><svg viewBox="0 0 42 42" role="img" aria-label="' + parts.map(function (p) { return p.l + ' ' + Math.round(p.v * 100 / tot) + '%'; }).join(', ') + '"><circle cx="21" cy="21" r="' + r + '" fill="none" class="dn-bg" stroke-width="5"/>' + segs + '</svg><div class="dn-c">' + center + '</div></div>';
  }
  function stats() {
    var st = Core.stats(), GAMES = G.games(), tt = totals(), ev = events(), dm = dayMap(ev), hm = heat(dm);
    var rows = GAMES.map(function (g) { return { g: g, s: st.games[g.slug] || { plays: 0, time: 0 } }; }).filter(function (r) { return r.s.plays || r.s.time; });
    var hasData = rows.length > 0;
    // theo thể loại (màu theo thể loại, cố định thứ tự)
    var cats = Object.keys(I.CATS), cv = {}; cats.forEach(function (c) { cv[c] = 0; });
    var useT = tt.s > 0; rows.forEach(function (r) { if (cv[r.g.cat] != null) cv[r.g.cat] += useT ? (r.s.time || 0) : (r.s.plays || 0); });
    var parts = cats.map(function (c) { return { l: G.catName(c), v: cv[c], c: G.catHue(c), k: c }; });
    var ctot = parts.reduce(function (s, p) { return s + p.v; }, 0) || 1, favC = parts.slice().sort(function (a, b) { return b.v - a.v; })[0];
    // giờ trong ngày, thứ trong tuần, 30 ngày
    var hrs = []; for (var i = 0; i < 24; i++) hrs.push(0); ev.forEach(function (ts) { hrs[new Date(ts).getHours()]++; });
    var wk = [0, 0, 0, 0, 0, 0, 0]; Object.keys(dm).forEach(function (k) { var p = k.split('-'); wk[(new Date(+p[0], +p[1] - 1, +p[2]).getDay() + 6) % 7] += dm[k].n; });
    var d30 = [], d30l = [], d30t = [], useMin = false, now = new Date();
    for (i = 29; i >= 0; i--) { var dt = new Date(now); dt.setDate(now.getDate() - i); var e = dm[Core.dayKey(dt)]; if (e && e.t) useMin = true; }
    for (i = 29; i >= 0; i--) { dt = new Date(now); dt.setDate(now.getDate() - i); var kk = Core.dayKey(dt); e = dm[kk]; var v = e ? (useMin ? Math.round(e.t / 60) : e.n) : 0; d30.push(v); d30l.push(i % 7 === 0 ? dt.getDate() + '/' + (dt.getMonth() + 1) : ''); d30t.push(fmtDay(kk) + ' · ' + (useMin ? v + (en() ? ' min' : ' phút') : v + L(' hoạt động', ' activities'))); }
    var WDN = en() ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    var peakH = hrs.indexOf(Math.max.apply(null, hrs)), peakW = wk.indexOf(Math.max.apply(null, wk));
    var avg = tt.p ? tt.s / tt.p : 0;
    hubPage('thong-ke', hh(ic('chart') + L('Bảng điều khiển', 'Dashboard'), t('stats'), L('Mọi con số được tính ngay trên máy bạn.', 'Every number is computed right on your device.')) +
      '<div class="kpis">' + kpi('clock', '#5cb8ff', fmtH(tt.s), t('totalTime'), avg ? L('TB ', 'avg ') + fmtH(avg) + L('/lượt', '/play') : '') + kpi('play', '#8f7dff', fmtN(tt.p), t('totalPlays')) +
      kpi('flame', '#ff8a3d', st.currentStreak || 0, t('streak'), L('Dài nhất: ', 'Best: ') + (st.bestStreak || 0)) + kpi('cal', '#3ddc97', st.days || 0, t('daysPlayed')) +
      kpi('grid', '#ff7fbf', rows.length + '<small>/' + GAMES.length + '</small>', L('Game đã thử', 'Games tried'), Math.round(rows.length * 100 / Math.max(1, GAMES.length)) + '%') + '</div>' +
      '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Lịch hoạt động', 'Activity calendar') + '</h2><small>' + hm.active + L(' ngày có chơi · 12 tháng', ' active days · 12 months') + '</small></div>' +
      '<div class="hm-w" id="hmW">' + hm.svg + '</div><div class="hm-k"><span>' + L('Ít', 'Less') + '</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>' + L('Nhiều', 'More') + '</span></div></section>' +
      '<div class="hb-grid">' +
      '<section class="panel hb-c"><div class="hb-h"><h2>' + L('30 ngày qua', 'Last 30 days') + '</h2><small>' + (useMin ? L('phút mỗi ngày', 'minutes per day') : L('hoạt động mỗi ngày', 'activities per day')) + '</small></div>' + bars(d30, d30l, d30t, 'd30') + '</section>' +
      '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Thể loại yêu thích', 'Favourite genres') + '</h2><small>' + (useT ? L('theo thời gian', 'by time') : L('theo lượt chơi', 'by plays')) + '</small></div>' +
      (hasData ? '<div class="dn-w">' + donut(parts, '<b>' + Math.round(favC.v * 100 / ctot) + '%</b><small>' + esc(favC.l) + '</small>') + '<ul class="lgd lg-c">' + parts.filter(function (p) { return p.v; }).sort(function (a, b) { return b.v - a.v; }).map(function (p) { return '<li style="--c:' + p.c + '"><i></i><a href="#/kham-pha?cat=' + p.k + '">' + esc(p.l) + '</a><b>' + (useT ? fmtH(p.v) : fmtN(p.v)) + '</b><small>' + Math.round(p.v * 100 / ctot) + '%</small></li>'; }).join('') + '</ul></div>'
        : emptyBox(ic('chart'), L('Chưa có dữ liệu', 'No data yet'), L('Chơi vài game để xem bạn hợp thể loại nào.', 'Play a few games to see your genres.'))) + '</section>' +
      '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Giờ chơi trong ngày', 'Time of day') + '</h2><small>' + (ev.length ? L('cao điểm ', 'peak ') + peakH + ':00' : '') + '</small></div>' +
      bars(hrs, hrs.map(function (x, h) { return h % 6 === 0 ? h + 'h' : ''; }), hrs.map(function (x, h) { return h + ':00–' + h + ':59 · ' + x + L(' hoạt động', ' activities'); }), 'hr') + '</section>' +
      '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Ngày trong tuần', 'Day of week') + '</h2><small>' + (ev.length ? L('hay chơi nhất: ', 'busiest: ') + WDN[peakW] : '') + '</small></div>' +
      bars(wk, WDN, wk.map(function (x, i) { return WDN[i] + ' · ' + x + L(' hoạt động', ' activities'); }), 'wk') + '</section></div>' +
      '<section class="panel hb-c"><div class="hb-h"><h2>' + L('Game chơi nhiều nhất', 'Most played') + '</h2><div class="seg sm" role="radiogroup" id="sfBy"><button role="radio" data-v="time" aria-checked="' + (SF.by === 'time') + '">' + L('Thời gian', 'Time') + '</button><button role="radio" data-v="plays" aria-checked="' + (SF.by === 'plays') + '">' + L('Lượt chơi', 'Plays') + '</button></div></div><div id="sfTop"></div></section>' +
      '<section class="panel hb-c"><div class="hb-h"><h2>' + t('perGame') + '</h2><small>' + rows.length + '/' + GAMES.length + '</small></div>' +
      '<div class="flt"><label class="flt-q">' + ic('search') + '<input type="search" id="sfQ" placeholder="' + L('Lọc game…', 'Filter games…') + '" value="' + esc(SF.q) + '" aria-label="' + L('Lọc game', 'Filter games') + '"></label></div><div id="sfTbl"></div></section>', 'hubw');
    var hw = $('#hmW'); if (hw) hw.scrollLeft = hw.scrollWidth;
    function top() {
      var k = SF.by === 'time' ? 'time' : 'plays', list = rows.slice().sort(function (a, b) { return (b.s[k] || 0) - (a.s[k] || 0); }).slice(0, 8), mx = list.length ? list[0].s[k] || 1 : 1;
      $('#sfTop').innerHTML = list.length ? '<ol class="hb-bars">' + list.map(function (r) { var v = r.s[k] || 0; return '<li><a href="#/g/' + r.g.slug + '"><img src="' + G.art(r.g) + '" alt="" width="48" height="36" loading="lazy"><span class="hbb-t"><b>' + esc(G.gName(r.g)) + '</b><span class="hbb"><i style="width:' + Math.max(2, Math.round(v * 100 / mx)) + '%;--c:' + G.catHue(r.g.cat) + '"></i></span></span><em>' + (k === 'time' ? fmtH(v) : fmtN(v)) + '</em></a></li>'; }).join('') + '</ol>'
        : emptyBox(ic('play'), L('Chưa chơi game nào', 'Nothing played yet'), L('Bắt đầu với một game bất kỳ!', 'Start with any game!'), '<a class="btn primary sm" href="#/kham-pha">' + ic('compass') + L('Khám phá', 'Explore') + '</a>');
    }
    function tbl() {
      var q = Core.normalize(SF.q), k = SF.sort, list = rows.filter(function (r) { return !q || Core.normalize(G.gName(r.g)).indexOf(q) >= 0; });
      list.sort(function (a, b) { return k === 'az' ? G.gName(a.g).localeCompare(G.gName(b.g), 'vi') : k === 'best' ? (Core.best(b.g.slug, b.g.cardMode || '_best') || 0) - (Core.best(a.g.slug, a.g.cardMode || '_best') || 0) : (b.s[k] || 0) - (a.s[k] || 0); });
      function th(key, label) { return '<th' + (key === 'az' ? '' : ' class="n"') + ' aria-sort="' + (SF.sort === key ? (key === 'az' ? 'ascending' : 'descending') : 'none') + '"><button data-sort="' + key + '">' + label + (SF.sort === key ? '<span aria-hidden="true">' + (key === 'az' ? '↑' : '↓') + '</span>' : '') + '</button></th>'; }
      $('#sfTbl').innerHTML = list.length ? '<div class="tbl-wrap"><table class="st-t"><thead><tr>' + th('az', 'Game') + th('plays', L('Lượt', 'Plays')) + th('time', L('Thời gian', 'Time')) + th('best', t('best')) + th('last', L('Gần nhất', 'Last')) + '</tr></thead><tbody>' +
        list.slice(0, SF.n).map(function (r) { return '<tr><td><a class="st-g" href="#/g/' + r.g.slug + '"><img src="' + G.art(r.g) + '" alt="" width="44" height="33" loading="lazy"><span><b>' + esc(G.gName(r.g)) + '</b><small>' + esc(G.catShort(r.g.cat)) + '</small></span></a></td><td class="n">' + fmtN(r.s.plays || 0) + '</td><td class="n">' + fmtH(r.s.time || 0) + '</td><td class="n">' + esc(G.fmtScore(r.g, Core.best(r.g.slug, r.g.cardMode || '_best'), r.g.cardMode)) + '</td><td class="n mu">' + (r.s.last ? G.ago(r.s.last) : '–') + '</td></tr>'; }).join('') +
        '</tbody></table></div>' + (list.length > SF.n ? '<div class="more"><button class="btn sm" id="sfMore">' + L('Xem thêm', 'Show more') + ' · ' + (list.length - SF.n) + '</button></div>' : '')
        : emptyBox(ic('search'), hasData ? L('Không có game phù hợp', 'No matching games') : L('Chưa có dữ liệu', 'No data yet'), hasData ? '' : L('Số liệu từng game sẽ hiện ở đây.', 'Per-game numbers will appear here.'));
      var m = $('#sfMore'); if (m) m.onclick = function () { SF.n += 30; tbl(); };
    }
    top(); tbl();
    $('#sfBy').onclick = function (e) { var b = e.target.closest('[data-v]'); if (!b) return; SF.by = b.dataset.v; this.querySelectorAll('[data-v]').forEach(function (x) { x.setAttribute('aria-checked', x === b); }); top(); };
    var qt = 0; $('#sfQ').oninput = function () { var v = this.value; clearTimeout(qt); qt = setTimeout(function () { SF.q = v; SF.n = 15; tbl(); }, 120); };
    $('#sfTbl').onclick = function (e) { var b = e.target.closest('[data-sort]'); if (!b) return; SF.sort = b.dataset.sort; tbl(); var nb = $('#sfTbl [data-sort="' + SF.sort + '"]'); if (nb) nb.focus(); };
  }

  // ==================== THƯ VIỆN: yêu thích, bộ sưu tập, lịch sử ====================
  var LIB = { tab: 'fav', sort: 'added', edit: false, hn: 40 };
  var COLC = ['#8f7dff', '#5cb8ff', '#3ddc97', '#ffc95c', '#ff8a3d', '#ff6b81', '#ff7fbf'];
  function cols() { return (Core.get('cols', []) || []).filter(function (c) { return c && c.id; }); }
  function saveCols(fn) { return Core.update('cols', function (l) { l = (l || []).filter(function (c) { return c && c.id; }); return fn(l) || l; }, []); }
  function favorites() {
    var m = /[?&]tab=([a-z-]+)/.exec(location.hash); if (m) LIB.tab = m[1] === 'bo-suu-tap' ? 'col' : m[1] === 'lich-su' ? 'his' : 'fav';
    var BY = G.by(), fv = (Core.get('favs', []) || []).filter(function (s) { return BY[s]; }), cl = cols();
    var clr = Core.get('histClr', 0) || 0, st = Core.stats();
    var his = Object.keys(st.games).filter(function (s) { return BY[s] && st.games[s].last > clr; }).sort(function (a, b) { return st.games[b].last - st.games[a].last; });
    var tabs = [['fav', 'heart', L('Yêu thích', 'Favourites'), fv.length], ['col', 'grid', L('Bộ sưu tập', 'Collections'), cl.length], ['his', 'history', L('Lịch sử', 'History'), his.length]];
    var body = '';
    if (LIB.tab === 'fav') {
      var list = fv.map(function (s) { return BY[s]; });
      if (LIB.sort === 'az') list.sort(function (a, b) { return G.gName(a).localeCompare(G.gName(b), 'vi'); });
      else if (LIB.sort === 'plays') list.sort(function (a, b) { return G.plays(b.slug) - G.plays(a.slug); });
      else if (LIB.sort === 'recent') list.sort(function (a, b) { return G.lastPlayed(b.slug) - G.lastPlayed(a.slug); });
      body = list.length ? '<div class="lb-bar"><select id="lbSort" aria-label="' + L('Sắp xếp', 'Sort') + '">' + [['added', L('Mới thêm', 'Recently added')], ['recent', L('Mới chơi', 'Recently played')], ['plays', L('Chơi nhiều', 'Most played')], ['az', L('Tên A–Z', 'Name A–Z')]].map(function (o) { return '<option value="' + o[0] + '"' + (LIB.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
        '<button class="btn sm' + (LIB.edit ? ' primary' : '') + '" id="lbEdit" aria-pressed="' + LIB.edit + '">' + (LIB.edit ? si('ok') + L('Xong', 'Done') : si('edit') + L('Sắp xếp & xóa', 'Edit')) + '</button></div>' +
        '<div class="grid lb-grid' + (LIB.edit ? ' editing' : '') + '">' + list.map(function (g) { return '<div class="lb-it">' + G.card(g) + (LIB.edit ? '<div class="lb-x"><button class="btn sm icon" data-unfav="' + g.slug + '" aria-label="' + L('Bỏ yêu thích ', 'Remove ') + esc(G.gName(g)) + '">' + si('trash') + '</button><button class="btn sm icon" data-tocol="' + g.slug + '" aria-label="' + L('Thêm vào bộ sưu tập', 'Add to collection') + '">' + si('folder') + '</button></div>' : '') + '</div>'; }).join('') + '</div>'
        : emptyBox(ic('heart'), L('Chưa có game yêu thích', 'No favourites yet'), L('Nhấn biểu tượng trái tim ở trang game để lưu game vào đây.', 'Tap the heart on a game page to keep it here.'), '<a class="btn primary" href="#/kham-pha">' + ic('compass') + L('Khám phá game', 'Explore games') + '</a>');
    } else if (LIB.tab === 'col') {
      body = '<div class="lb-bar"><button class="btn primary sm" id="colNew">' + si('plus') + L('Bộ sưu tập mới', 'New collection') + '</button></div>' +
        (cl.length ? cl.map(function (c) {
          var gs = (c.s || []).filter(function (s) { return BY[s]; }).map(function (s) { return BY[s]; });
          return '<section class="col" style="--cc:' + esc(c.c || COLC[0]) + '" data-col="' + esc(c.id) + '"><div class="col-h"><span class="col-ic">' + si('folder') + '</span><span class="col-t"><h2>' + esc(c.name) + '</h2><small>' + gs.length + ' game</small></span>' +
            '<button class="btn sm" data-cadd>' + si('plus') + '<span class="hide-xs">' + L('Thêm game', 'Add games') + '</span></button><button class="btn sm icon ghost" data-cren aria-label="' + L('Đổi tên', 'Rename') + '">' + si('edit') + '</button><button class="btn sm icon ghost" data-cdel aria-label="' + L('Xóa bộ sưu tập', 'Delete collection') + '">' + si('trash') + '</button></div>' +
            (gs.length ? '<div class="row col-row">' + gs.map(G.card).join('') + '</div>' : '<button class="col-empty" data-cadd>' + si('plus') + L('Thêm game đầu tiên vào bộ này', 'Add the first game to this collection') + '</button>') + '</section>';
        }).join('') : emptyBox(si('folder'), L('Tự sắp xếp game theo ý bạn', 'Organise games your way'), L('Tạo bộ sưu tập như “Chơi cùng bạn”, “Giải trí 5 phút”, “Luyện não”…', 'Create collections like “Play with a friend”, “5-minute break”, “Brain training”…'), ''));
    } else {
      var groups = [], gk = {}, today = Core.dayKey(), yd = new Date(); yd.setDate(yd.getDate() - 1); yd = Core.dayKey(yd);
      his.slice(0, LIB.hn).forEach(function (s) { var k = Core.dayKey(new Date(st.games[s].last)); if (!gk[k]) { gk[k] = []; groups.push(k); } gk[k].push(s); });
      body = his.length ? '<div class="lb-bar"><span class="flt-n">' + his.length + ' game</span><button class="btn sm ghost danger" id="hisClr">' + si('trash') + L('Xóa lịch sử', 'Clear history') + '</button></div>' +
        groups.map(function (k) {
          return '<section class="hs"><h2 class="hs-d">' + (k === today ? L('Hôm nay', 'Today') : k === yd ? L('Hôm qua', 'Yesterday') : fmtDay(k)) + '</h2><div class="hs-l">' + gk[k].map(function (s) {
            var g = BY[s], x = st.games[s], b = Core.best(s, g.cardMode || '_best');
            return '<a class="hs-i" href="#/g/' + s + '" style="--hue:' + G.hueOf(g) + '"><img src="' + G.art(g) + '" alt="" width="80" height="60" loading="lazy"><span class="hs-t"><b>' + esc(G.gName(g)) + '</b><small>' + esc(G.catShort(g.cat)) + ' · ' + new Date(x.last).toLocaleTimeString(en() ? 'en-GB' : 'vi-VN', { hour: '2-digit', minute: '2-digit' }) + '</small></span>' +
              '<span class="hs-m"><span>' + ic('play') + fmtN(x.plays || 0) + '</span><span>' + ic('clock') + fmtH(x.time || 0) + '</span>' + (b != null ? '<span class="gold">' + ic('trophy') + esc(G.fmtScore(g, b, g.cardMode)) + '</span>' : '') + '</span>' +
              (G.hasSave(s) ? '<span class="hs-sv">' + t('inProgress') + '</span>' : '') + '<span class="hs-p" aria-hidden="true">' + ic('play') + '</span></a>';
          }).join('') + '</div></section>';
        }).join('') + (his.length > LIB.hn ? '<div class="more"><button class="btn" id="hisMore">' + L('Xem thêm', 'Show more') + '</button></div>' : '')
        : emptyBox(ic('history'), L('Lịch sử trống', 'History is empty'), L('Những game bạn chơi sẽ được ghi lại ở đây (chỉ trên máy này).', 'Games you play are listed here (on this device only).'), '<a class="btn primary" href="#/">' + ic('home') + L('Về trang chủ', 'Go home') + '</a>');
    }
    hubPage('yeu-thich', hh(ic('heart') + L('Thư viện', 'Library'), L('Game của bạn', 'Your games'), L('Yêu thích, bộ sưu tập tự tạo và lịch sử chơi.', 'Favourites, your own collections and play history.')) +
      '<div class="lb-tabs" role="tablist">' + tabs.map(function (x) { return '<button role="tab" data-tab="' + x[0] + '" aria-selected="' + (LIB.tab === x[0]) + '">' + (x[1] === 'grid' ? si('folder') : ic(x[1])) + '<span>' + x[2] + '</span><em>' + x[3] + '</em></button>'; }).join('') + '</div>' +
      '<div class="lb-body" role="tabpanel">' + body + '</div>', 'hubw');
    function re() { var y = scrollY; favorites(); scrollTo(0, y); }
    main.querySelector('.lb-tabs').onclick = function (e) {
      var b = e.target.closest('[data-tab]'); if (!b) return; LIB.tab = b.dataset.tab; LIB.edit = false;
      try { history.replaceState(history.state, '', '#/yeu-thich' + (LIB.tab === 'fav' ? '' : '?tab=' + (LIB.tab === 'col' ? 'bo-suu-tap' : 'lich-su'))); } catch (er) { /* */ }
      re(); var nb = main.querySelector('[data-tab="' + LIB.tab + '"]'); if (nb) nb.focus();
    };
    var so = $('#lbSort'); if (so) so.onchange = function () { LIB.sort = this.value; re(); };
    var ed = $('#lbEdit'); if (ed) ed.onclick = function () { LIB.edit = !LIB.edit; re(); };
    var body_ = main.querySelector('.lb-body');
    body_.onclick = function (e) {
      var b = e.target.closest('[data-unfav]');
      if (b) { e.preventDefault(); var s = b.dataset.unfav; G.toggleFav(s); G.toast(t('favRemoved'), { label: L('Hoàn tác', 'Undo'), fn: function () { if (!G.isFav(s)) G.toggleFav(s); G.toast(t('favAdded')); if (/^#\/yeu-thich/.test(location.hash)) re(); } }); re(); return; }
      b = e.target.closest('[data-tocol]'); if (b) { e.preventDefault(); colPick(b.dataset.tocol); return; }
      var sec = e.target.closest('[data-col]'); if (!sec) return; var id = sec.dataset.col;
      if (e.target.closest('[data-cadd]')) gamePick(id, re);
      else if (e.target.closest('[data-cren]')) colForm(cols().filter(function (c) { return c.id === id; })[0], re);
      else if (e.target.closest('[data-cdel]')) {
        var c = cols().filter(function (x) { return x.id === id; })[0]; if (!c) return;
        var d = modal(dlgHead(si('trash'), L('Xóa bộ sưu tập?', 'Delete collection?'), esc(c.name) + ' · ' + (c.s || []).length + ' game') + '<p class="pdlg-p">' + L('Các game vẫn còn nguyên, chỉ bộ sưu tập bị xóa.', 'The games stay; only the collection is removed.') + '</p><div class="pdlg-a"><button class="btn" data-close>' + L('Hủy', 'Cancel') + '</button><button class="btn danger-s" id="cdOk">' + si('trash') + L('Xóa', 'Delete') + '</button></div>');
        d.querySelector('#cdOk').onclick = function () { saveCols(function (l) { return l.filter(function (x) { return x.id !== id; }); }); d.close(); G.toast(L('Đã xóa bộ sưu tập', 'Collection deleted')); re(); };
      }
    };
    var cn = $('#colNew'); if (cn) cn.onclick = function () { colForm(null, re); };
    var hc = $('#hisClr'); if (hc) hc.onclick = function () {
      var d = modal(dlgHead(ic('history'), L('Xóa lịch sử chơi?', 'Clear play history?')) + '<p class="pdlg-p">' + L('Danh sách “Chơi tiếp” và lịch sử sẽ trống. Điểm, thành tích và thống kê vẫn giữ nguyên.', '“Continue” and history will be emptied. Scores, achievements and stats are kept.') + '</p><div class="pdlg-a"><button class="btn" data-close>' + L('Hủy', 'Cancel') + '</button><button class="btn danger-s" id="hcOk">' + si('trash') + L('Xóa lịch sử', 'Clear history') + '</button></div>');
      d.querySelector('#hcOk').onclick = function () { Core.set('histClr', Date.now()); Core.set('recent', []); d.close(); G.toast(L('Đã xóa lịch sử', 'History cleared')); re(); };
    };
    var hm = $('#hisMore'); if (hm) hm.onclick = function () { LIB.hn += 40; re(); };
  }
  function colForm(c, done) {
    var cur = c ? c.c : COLC[cols().length % COLC.length];
    var d = modal(dlgHead(si('folder'), c ? L('Đổi tên bộ sưu tập', 'Edit collection') : L('Bộ sưu tập mới', 'New collection')) +
      '<form class="pdlg-f" id="cfF"><label class="pdlg-l" for="cfN">' + L('Tên', 'Name') + '</label><input class="field" id="cfN" maxlength="32" required value="' + (c ? esc(c.name) : '') + '" placeholder="' + L('Ví dụ: Chơi cùng bạn', 'e.g. Play with a friend') + '">' +
      '<span class="pdlg-l">' + L('Màu', 'Colour') + '</span><div class="sw-c" role="radiogroup" aria-label="' + L('Màu', 'Colour') + '">' + COLC.map(function (x) { return '<button type="button" role="radio" data-c="' + x + '" aria-checked="' + (x === cur) + '" style="--cc:' + x + '" aria-label="' + x + '"></button>'; }).join('') + '</div>' +
      '<div class="pdlg-a"><button type="button" class="btn" data-close>' + L('Hủy', 'Cancel') + '</button><button class="btn primary" type="submit">' + si('ok') + (c ? L('Lưu', 'Save') : L('Tạo', 'Create')) + '</button></div></form>');
    var inp = d.querySelector('#cfN'); setTimeout(function () { inp.focus(); }, 30);
    d.querySelector('.sw-c').onclick = function (e) { var b = e.target.closest('[data-c]'); if (!b) return; cur = b.dataset.c; this.querySelectorAll('[data-c]').forEach(function (x) { x.setAttribute('aria-checked', x === b); }); };
    d.querySelector('#cfF').onsubmit = function (e) {
      e.preventDefault(); var name = inp.value.trim().slice(0, 32); if (!name) return;
      saveCols(function (l) { if (c) l.forEach(function (x) { if (x.id === c.id) { x.name = name; x.c = cur; } }); else l.unshift({ id: 'c' + Date.now().toString(36), name: name, c: cur, s: [] }); return l; });
      d.close(); G.toast(c ? L('Đã lưu', 'Saved') : L('Đã tạo bộ sưu tập', 'Collection created')); done();
    };
  }
  function colPick(slug) {
    var cl = cols(), g = G.by()[slug];
    var d = modal(dlgHead(si('folder'), L('Thêm vào bộ sưu tập', 'Add to collection'), esc(G.gName(g))) + (cl.length ? '<div class="pk">' + cl.map(function (c) { var on = (c.s || []).indexOf(slug) >= 0; return '<button class="pk-i" data-pc="' + esc(c.id) + '" aria-pressed="' + on + '" style="--cc:' + esc(c.c) + '"><span class="col-ic">' + si('folder') + '</span><b>' + esc(c.name) + '</b><small>' + (c.s || []).length + '</small><em>' + si('ok') + '</em></button>'; }).join('') + '</div>' : '<p class="pdlg-p">' + L('Bạn chưa có bộ sưu tập nào.', 'You have no collections yet.') + '</p>') +
      '<div class="pdlg-a"><button class="btn" id="pkNew">' + si('plus') + L('Bộ mới', 'New') + '</button><button class="btn primary" data-close>' + L('Xong', 'Done') + '</button></div>');
    d.onclick = function (e) {
      var b = e.target.closest('[data-pc]'); if (b) { var id = b.dataset.pc, on = b.getAttribute('aria-pressed') !== 'true'; saveCols(function (l) { l.forEach(function (c) { if (c.id === id) { c.s = (c.s || []).filter(function (s) { return s !== slug; }); if (on) c.s.unshift(slug); } }); return l; }); b.setAttribute('aria-pressed', on); }
      if (e.target.closest('#pkNew')) { d.close(); colForm(null, function () { var nc = cols()[0]; if (nc) saveCols(function (l) { l[0].s = [slug]; return l; }); G.toast(L('Đã thêm vào ', 'Added to ') + (nc ? nc.name : '')); }); }
    };
  }
  function gamePick(id, done) {
    var c = cols().filter(function (x) { return x.id === id; })[0]; if (!c) return;
    var sel = (c.s || []).slice(), GAMES = G.games().filter(function (g) { return !g.hidden; });
    var d = modal(dlgHead(si('plus'), L('Thêm game', 'Add games'), esc(c.name)) + '<label class="flt-q pdlg-q">' + ic('search') + '<input type="search" id="gpQ" placeholder="' + L('Tìm game…', 'Search games…') + '" aria-label="' + L('Tìm game', 'Search games') + '"></label><div class="pk pk-g" id="gpL"></div>' +
      '<div class="pdlg-a"><span class="flt-n" id="gpN"></span><button class="btn" data-close>' + L('Hủy', 'Cancel') + '</button><button class="btn primary" id="gpOk">' + si('ok') + L('Lưu', 'Save') + '</button></div>', 'pdlg-tall');
    function draw() {
      var q = Core.normalize(d.querySelector('#gpQ').value), list = GAMES.filter(function (g) { return !q || Core.normalize(G.gName(g) + ' ' + G.catName(g.cat)).indexOf(q) >= 0; });
      list.sort(function (a, b) { return (sel.indexOf(b.slug) >= 0) - (sel.indexOf(a.slug) >= 0) || (G.isFav(b.slug) - G.isFav(a.slug)) || G.plays(b.slug) - G.plays(a.slug) || a._i - b._i; });
      d.querySelector('#gpL').innerHTML = list.slice(0, 80).map(function (g) { return '<button class="pk-i" data-gs="' + g.slug + '" aria-pressed="' + (sel.indexOf(g.slug) >= 0) + '"><img src="' + G.art(g) + '" alt="" width="48" height="36" loading="lazy"><b>' + esc(G.gName(g)) + '</b><small>' + esc(G.catShort(g.cat)) + '</small><em>' + si('ok') + '</em></button>'; }).join('') || '<p class="pdlg-p">' + L('Không tìm thấy game', 'No games found') + '</p>';
      d.querySelector('#gpN').textContent = sel.length + L(' đã chọn', ' selected');
    }
    draw();
    var qt = 0; d.querySelector('#gpQ').oninput = function () { clearTimeout(qt); qt = setTimeout(draw, 100); };
    d.querySelector('#gpL').onclick = function (e) { var b = e.target.closest('[data-gs]'); if (!b) return; var s = b.dataset.gs, i = sel.indexOf(s); if (i >= 0) sel.splice(i, 1); else sel.push(s); b.setAttribute('aria-pressed', i < 0); d.querySelector('#gpN').textContent = sel.length + L(' đã chọn', ' selected'); };
    d.querySelector('#gpOk').onclick = function () { saveCols(function (l) { l.forEach(function (x) { if (x.id === id) x.s = sel; }); return l; }); d.close(); G.toast(L('Đã lưu bộ sưu tập', 'Collection saved')); done(); };
  }

  // ==================== CÀI ĐẶT ====================
  function sw(id, on) { return '<span class="switch"><input type="checkbox" role="switch" id="' + id + '"' + (on ? ' checked' : '') + '><span></span></span>'; }
  function srow(icn, id, label, ctrl, sub) { return '<div class="set-row"><label for="' + id + '"><span class="ci">' + icn + '</span><span class="sl">' + label + (sub ? '<small>' + sub + '</small>' : '') + '</span></label>' + ctrl + '</div>'; }
  function seg(id, opts, val) { return '<div class="seg" role="radiogroup" id="' + id + '">' + opts.map(function (o) { return '<button role="radio" data-v="' + o[0] + '" aria-checked="' + (o[0] === val) + '">' + (o[2] ? ic(o[2]) : '') + o[1] + '</button>'; }).join('') + '</div>'; }
  function storageUse() {
    var bytes = 0, saves = 0;
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf('cl:') === 0) { bytes += (k.length + (localStorage.getItem(k) || '').length) * 2; if (k.indexOf('cl:save:') === 0) saves++; } } } catch (e) { /* */ }
    return { b: bytes, saves: saves };
  }
  function themeCard(v, label) {
    return '<button role="radio" class="thc thc-' + v + '" data-v="' + v + '" aria-checked="' + (Core.settings().theme === v) + '"><span class="thc-p" aria-hidden="true"><i></i><i></i><i></i></span><span class="thc-l">' + label + '</span></button>';
  }
  function settings() {
    var s = Core.settings(), pr = prof(), su = storageUse(), off = Core.get('offlineAll', null);
    var secs = [['sp', 'user', L('Hồ sơ', 'Profile')], ['sl', 'moon', L('Giao diện', 'Appearance')], ['ss', 'vol', L('Âm thanh', 'Sound')], ['sa', 'leaf', L('Trợ năng', 'Accessibility')], ['sd', 'download', L('Dữ liệu', 'Data')], ['si', 'info', L('Thông tin', 'About')]];
    hubPage('cai-dat', hh(ic('sliders') + L('Tùy chỉnh', 'Preferences'), t('settings'), L('Tự động lưu trên máy này.', 'Saved automatically on this device.')) +
      (Core.storageOK ? '' : '<p class="notice">' + ic('lock') + t('storageOff') + '</p>') +
      '<div class="set-l"><nav class="set-nav" aria-label="' + L('Mục cài đặt', 'Settings sections') + '">' + secs.map(function (x) { return '<button data-go="' + x[0] + '">' + ic(x[1]) + x[2] + '</button>'; }).join('') + '</nav><div class="set-m">' +
      '<section class="panel set-g" id="sp"><h2>' + ic('user') + L('Hồ sơ', 'Profile') + '</h2><div class="set-pf"><button class="pf-av sm" id="sAv" aria-label="' + L('Đổi ảnh đại diện', 'Change avatar') + '">' + avatar(pr.av) + '<span class="pf-ed">' + si('edit') + '</span></button>' +
      '<div class="set-pfn"><label for="sName">' + t('setName') + '</label><input class="field" id="sName" maxlength="16" value="' + esc(s.name) + '" placeholder="' + L('Người chơi', 'Player') + '"></div><a class="btn sm" href="#/ho-so">' + ic('user') + L('Xem hồ sơ', 'View profile') + '</a></div></section>' +
      '<section class="panel set-g" id="sl"><h2>' + ic('moon') + L('Giao diện & ngôn ngữ', 'Look & language') + '</h2>' +
      '<div class="set-row vert"><span class="lb"><span class="ci">' + si('palette') + '</span>' + t('setTheme') + '</span><div class="thcs" role="radiogroup" id="sTheme" aria-label="' + t('setTheme') + '">' + themeCard('system', t('themeSystem')) + themeCard('light', t('themeLight')) + themeCard('dark', t('themeDark')) + '</div></div>' +
      '<div class="set-row"><span class="lb"><span class="ci">' + ic('compass') + '</span>' + t('setLang') + '</span>' + seg('sLang', [['vi', 'Tiếng Việt'], ['en', 'English']], s.lang) + '</div></section>' +
      '<section class="panel set-g" id="ss"><h2>' + ic('vol') + L('Âm thanh & cảm giác', 'Sound & feel') + '</h2>' +
      srow(ic('vol'), 'sMusic', t('setMusic'), '<span class="rng"><input type="range" id="sMusic" min="0" max="1" step="0.05" value="' + s.music + '" style="--v:' + Math.round(s.music * 100) + '%"><output>' + Math.round(s.music * 100) + '</output></span>') +
      srow(ic('bolt'), 'sSfx', t('setSfx'), '<span class="rng"><input type="range" id="sSfx" min="0" max="1" step="0.05" value="' + s.sfx + '" style="--v:' + Math.round(s.sfx * 100) + '%"><output>' + Math.round(s.sfx * 100) + '</output><button class="btn sm icon" id="sTest" aria-label="' + L('Nghe thử', 'Test sound') + '" title="' + L('Nghe thử', 'Test sound') + '">' + ic('play') + '</button></span>') +
      srow(ic('touch'), 'sVib', t('setVibrate'), sw('sVib', s.vibrate), L('Khi game hỗ trợ', 'When the game supports it')) + '</section>' +
      '<section class="panel set-g" id="sa"><h2>' + ic('leaf') + L('Trợ năng', 'Accessibility') + '</h2>' +
      srow(ic('leaf'), 'sRM', t('setRM'), sw('sRM', s.reducedMotion), L('Tắt hiệu ứng chuyển động, rung màn hình', 'Turns off motion effects and screen shake')) +
      srow(ic('target'), 'sCB', t('setCB'), sw('sCB', s.colorblind), L('Dùng bảng màu dễ phân biệt hơn trong game', 'Uses easier-to-tell colours in games')) + '</section>' +
      '<section class="panel set-g" id="sd"><h2>' + ic('download') + L('Dữ liệu & sao lưu', 'Data & backup') + '</h2>' +
      '<div class="stor"><span class="ci">' + si('db') + '</span><div><b>' + G.fmtBytes(su.b) + '</b><small>' + L('dữ liệu trên máy này', 'stored on this device') + ' · ' + su.saves + ' ' + L('ván đang chơi dở', 'saved games') + '</small><span class="bar"><i style="width:' + Math.min(100, Math.max(1, Math.round(su.b * 100 / 5242880))) + '%"></i></span><small>' + L('Trình duyệt thường cho phép khoảng 5 MB.', 'Browsers usually allow about 5 MB.') + '</small></div></div>' +
      '<div class="set-acts"><button class="btn" id="expBtn">' + ic('download') + t('exportBtn') + '</button>' +
      '<label class="btn" id="impLbl" tabindex="0">' + si('upload') + t('importBtn') + '<input type="file" id="impFile" accept="application/json,.json" class="sr" tabindex="-1"></label>' +
      '<button class="btn ghost danger" id="resetBtn">' + si('trash') + t('resetBtn') + '</button></div></section>' +
      '<section class="panel set-g" id="so"><h2>' + ic('wifi') + t('offlineTitle') + '</h2><p class="set-p">' + L('Tải trước toàn bộ game để chơi khi không có mạng (máy bay, tàu xe…).', 'Download every game ahead of time to play without a connection.') + '</p><div class="set-acts"><button class="btn' + (off ? '' : ' primary') + '" id="offlineBtn">' + (off ? ic('check') + L('Đã tải – tải lại bản mới', 'Downloaded – refresh') : ic('download') + t('offlineBtn')) + (G.total() ? ' · ' + G.fmtBytes(G.total()) : '') + '</button></div></section>' +
      '<section class="panel set-g" id="si"><h2>' + ic('info') + L('Thông tin', 'About') + '</h2><div class="set-links">' +
      [['gioi-thieu', 'help', t('about')], ['rieng-tu', 'lock', t('privacy')], ['giay-phep', 'star', t('licenses')]].map(function (x) { return '<a href="#/' + x[0] + '">' + ic(x[1]) + '<span>' + x[2] + '</span>' + ic('right') + '</a>'; }).join('') + '</div>' +
      '<p class="ver">GameGame v' + esc(G.ver()) + ' · ' + G.games().length + ' game</p></section></div></div>', 'hubw');
    function save(patch) { Core.setSettings(patch); Core.applyTheme(document); }
    function segBind(id, fn) { var el = $('#' + id); el.onclick = function (e) { var b = e.target.closest('[data-v]'); if (!b) return; el.querySelectorAll('[data-v]').forEach(function (x) { x.setAttribute('aria-checked', x === b); }); fn(b.dataset.v); }; }
    segBind('sTheme', function (v) { save({ theme: v }); });
    segBind('sLang', function (v) { save({ lang: v }); I.apply(); G.syncChrome(); settings(); if (v === 'en') G.loadEn(); });
    main.querySelector('.set-nav').onclick = function (e) { var b = e.target.closest('[data-go]'); if (!b) return; var el = $('#' + b.dataset.go); if (el) { el.scrollIntoView({ behavior: G.smooth(), block: 'start' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } };
    $('#sAv').onclick = function () { avPicker(function () { settings(); G.syncChrome(); }); };
    $('#sName').oninput = function () { save({ name: this.value.trim().slice(0, 16) }); };
    function rng(id, k) { var el = $('#' + id); el.oninput = function () { var o = {}; o[k] = +this.value; save(o); el.nextSibling.textContent = Math.round(this.value * 100); el.style.setProperty('--v', Math.round(this.value * 100) + '%'); }; }
    rng('sMusic', 'music'); rng('sSfx', 'sfx');
    $('#sTest').onclick = function () {
      try {
        var A = window.AudioContext || window.webkitAudioContext, ac = beep.ac = beep.ac || new A(), v = Core.settings().sfx, t0 = ac.currentTime;
        [660, 880, 1320].forEach(function (f, i) { var o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + i * 0.09); g.gain.linearRampToValueAtTime(0.25 * v, t0 + i * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.09 + 0.22); o.connect(g); g.connect(ac.destination); o.start(t0 + i * 0.09); o.stop(t0 + i * 0.09 + 0.25); });
      } catch (e) { /* */ }
    };
    $('#sVib').onchange = function () { save({ vibrate: this.checked }); if (this.checked && navigator.vibrate) navigator.vibrate(30); };
    $('#sRM').onchange = function () { save({ reducedMotion: this.checked }); };
    $('#sCB').onchange = function () { save({ colorblind: this.checked }); };
    $('#expBtn').onclick = function () {
      var blob = new Blob([JSON.stringify(Core.exportAll(), null, 1)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'gamegame-sao-luu-' + Core.dayKey() + '.json';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      G.toast(L('Đã tạo file sao lưu', 'Backup file created'));
    };
    $('#impLbl').onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#impFile').click(); } };
    $('#impFile').onchange = function () {
      var f = this.files[0], inp = this; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var obj; try { obj = JSON.parse(rd.result); if (!obj || obj.app !== 'choi-lien' || typeof obj.data !== 'object') throw 0; } catch (e) { G.toast(t('importBad')); inp.value = ''; return; }
        var dt = obj.data, nG = Object.keys((dt.stats && dt.stats.games) || {}).length, nA = 0, nS = 0;
        Object.keys(dt.ach || {}).forEach(function (k) { nA += Object.keys(dt.ach[k] || {}).length; }); Object.keys(dt).forEach(function (k) { if (k.indexOf('save:') === 0) nS++; });
        var d = modal(dlgHead(si('upload'), L('Khôi phục từ file sao lưu?', 'Restore from backup?'), esc(f.name)) +
          '<ul class="imp"><li><b>' + (obj.at ? G.fmtDate(Date.parse(obj.at)) : '–') + '</b><span>' + L('Ngày sao lưu', 'Backed up') + '</span></li><li><b>' + nG + '</b><span>' + L('game có số liệu', 'games with stats') + '</span></li><li><b>' + nA + '</b><span>' + L('thành tích', 'achievements') + '</span></li><li><b>' + nS + '</b><span>' + L('ván chơi dở', 'saved games') + '</span></li></ul>' +
          '<p class="pdlg-p">' + L('Dữ liệu cùng loại trên máy này sẽ bị thay bằng dữ liệu trong file.', 'Matching data on this device will be replaced by the file.') + '</p><div class="pdlg-a"><button class="btn" data-close>' + L('Hủy', 'Cancel') + '</button><button class="btn primary" id="impOk">' + si('upload') + L('Khôi phục', 'Restore') + '</button></div>');
        d.querySelector('#impOk').onclick = function () { try { Core.importAll(obj); Core.set('daysnap', null); trackDay(); Core.applyTheme(document); I.apply(); G.syncChrome(); G.toast(t('importOk')); } catch (e) { G.toast(t('importBad')); } d.close(); settings(); };
        inp.value = '';
      };
      rd.readAsText(f);
    };
    $('#resetBtn').onclick = function () {
      var d = modal(dlgHead(si('trash'), L('Xóa toàn bộ dữ liệu?', 'Erase all data?'), L('Không thể hoàn tác.', 'This cannot be undone.')) +
        '<p class="pdlg-p">' + L('Điểm, thành tích, thống kê, yêu thích, bộ sưu tập, ván chơi dở và cài đặt trên máy này sẽ bị xóa. Bạn nên xuất file sao lưu trước.', 'Scores, achievements, stats, favourites, collections, saved games and settings on this device will be erased. Consider exporting a backup first.') + '</p>' +
        '<label class="chk"><input type="checkbox" id="rsChk"><span>' + L('Tôi hiểu và muốn xóa hết', 'I understand, erase everything') + '</span></label>' +
        '<div class="pdlg-a"><button class="btn" id="rsExp">' + ic('download') + L('Sao lưu trước', 'Back up first') + '</button><button class="btn danger-s" id="rsOk" disabled>' + si('trash') + L('Xóa hết', 'Erase') + '</button></div>');
      d.querySelector('#rsChk').onchange = function () { d.querySelector('#rsOk').disabled = !this.checked; };
      d.querySelector('#rsExp').onclick = function () { $('#expBtn').click(); };
      d.querySelector('#rsOk').onclick = function () { Core.resetAll(); Core.applyTheme(document); I.apply(); G.syncChrome(); d.close(); G.toast(t('resetDone')); settings(); };
    };
    $('#offlineBtn').onclick = function () { downloadAll(this); };
  }
  function beep() { /* giữ AudioContext cho nút nghe thử */ }

  // ==================== GIỚI THIỆU, GIẤY PHÉP, RIÊNG TƯ ====================
  function docPage(key, hue, icn, eyebrow, title, lead, html) {
    main.innerHTML = '<div class="page view hub doc">' + '<a class="back" href="#/">' + ic('left') + t('back') + '</a>' +
      '<header class="dh" style="--hue:' + hue + '"><span class="dh-i">' + icn + '</span><span class="eyebrow">' + eyebrow + '</span><h1>' + title + '</h1><p>' + lead + '</p></header>' + html +
      '<nav class="dnav" aria-label="' + L('Trang thông tin', 'Info pages') + '">' + [['gioi-thieu', 'help', t('about')], ['rieng-tu', 'lock', t('privacy')], ['giay-phep', 'star', t('licenses')], ['cai-dat', 'sliders', t('settings')]].filter(function (x) { return x[0] !== key; }).map(function (x) { return '<a href="#/' + x[0] + '">' + ic(x[1]) + '<span>' + x[2] + '</span>' + ic('right') + '</a>'; }).join('') + '</nav></div>';
  }
  function feat(icn, hue, title, txt) { return '<div class="ft" style="--hue:' + hue + '"><span class="hic">' + icn + '</span><b>' + title + '</b><p>' + txt + '</p></div>'; }
  function about() {
    var n = G.games().length, nc = Object.keys(I.CATS).length, np = G.games().filter(function (g) { return g.premium; }).length;
    docPage('gioi-thieu', '#8f7dff', G.logoDuo(64, true), L('Về chúng tôi', 'About'), 'GameGame',
      L('Bộ sưu tập game nhỏ chạy ngay trên trình duyệt – không cài đặt, không đăng ký, không quảng cáo.', 'A collection of small games that run right in your browser – no install, no sign-up, no ads.'),
      '<div class="dnum"><div><b>' + n + '</b><span>' + L('game', 'games') + '</span></div><div><b>' + nc + '</b><span>' + L('thể loại', 'genres') + '</span></div><div><b>' + np + '</b><span>' + L('siêu phẩm', 'premium titles') + '</span></div><div><b>0</b><span>' + L('quảng cáo & theo dõi', 'ads & trackers') + '</span></div></div>' +
      '<div class="fts">' + feat(ic('bolt'), '#ffc95c', L('Chơi ngay', 'Instant play'), L('Mở là chơi, không cần tải ứng dụng hay tạo tài khoản.', 'Open and play – no app download, no account.')) +
        feat(ic('wifi'), '#5cb8ff', L('Chơi offline', 'Works offline'), L('Sau lần mở đầu, web vẫn chạy khi không có mạng. Có thể cài lên màn hình chính như ứng dụng.', 'After the first visit the site works without a connection, and installs to your home screen like an app.')) +
        feat(ic('lock'), '#3ddc97', L('Riêng tư tuyệt đối', 'Private by design'), L('Không thu thập dữ liệu. Điểm và tiến trình chỉ nằm trên máy bạn.', 'No data collection. Scores and progress stay on your device.')) +
        feat(ic('star'), '#ff7fbf', L('Tự làm từ đầu', 'Made from scratch'), L('Đồ họa vẽ bằng SVG/Canvas, âm thanh tạo bằng Web Audio API, không thư viện ngoài.', 'Graphics drawn with SVG/Canvas, sound synthesised with the Web Audio API, no third-party libraries.')) + '</div>' +
      '<section class="panel prose"><h2>' + L('Câu chuyện', 'The story') + '</h2>' + (en()
        ? '<p>GameGame started as a small shelf of home-made browser games and grew into a full library: puzzles, action, cards and board games, trivia, relaxing games and two-player games on one device.</p><p>Every game, picture and sound was made for this site. Game names are Vietnamese names coined for each genre. New games are added regularly.</p>'
        : '<p>GameGame bắt đầu từ vài game nhỏ tự làm và lớn dần thành cả thư viện: giải đố, hành động, bài và cờ, đố vui, thư giãn và game hai người cùng máy.</p><p>Mọi game, hình ảnh và âm thanh đều được làm riêng cho web này. Tên game là tên tiếng Việt tự đặt cho thể loại tương ứng. Game mới sẽ được thêm dần.</p>') +
      '<div class="acts"><a class="btn primary" href="#/kham-pha">' + ic('compass') + L('Khám phá game', 'Explore games') + '</a><a class="btn" href="#/ho-so">' + ic('user') + L('Hồ sơ của bạn', 'Your profile') + '</a></div></section>' +
      '<p class="ver ctr">GameGame v' + esc(G.ver()) + '</p>');
  }
  function licenses() {
    function lic(name, kind, by, txt, href, hrefL) { return '<section class="lic"><div class="lic-h"><span class="hic">' + si('code') + '</span><div><h2>' + name + '</h2><small>' + kind + '</small></div><span class="lic-b">' + by + '</span></div><p>' + txt + '</p>' + (href ? '<a class="lnk" href="' + href + '">' + hrefL + ic('right') + '</a>' : '') + '</section>'; }
    docPage('giay-phep', '#ffc95c', ic('star'), L('Ghi công', 'Credits'), t('licenses'), L('Những phần bên thứ ba được dùng trong GameGame và giấy phép của chúng.', 'Third-party pieces used in GameGame and their licences.'),
      '<div class="lics">' + lic('Be Vietnam Pro', L('Phông chữ', 'Font'), 'SIL OFL 1.1', 'Copyright 2021 The Be Vietnam Pro Project Authors.', 'fonts/OFL.txt', L('Đọc giấy phép', 'Read licence')) +
      lic('an-array-of-english-words', L('Danh sách từ tiếng Anh dùng trong Đoán Chữ', 'English word list used by Daily Word'), 'MIT', 'Copyright (c) 2014 Zeke Sikelianos.', 'games/doan-chu/LICENSE-words.txt', L('Đọc giấy phép', 'Read licence')) +
      lic(L('Phần còn lại', 'Everything else'), L('Mã nguồn, đồ họa, âm thanh, câu hỏi', 'Code, graphics, sounds, questions'), L('Tự làm', 'Original'), L('Toàn bộ mã nguồn, đồ họa, biểu tượng, âm thanh và câu hỏi đố vui còn lại được viết riêng cho web này, không dùng thư viện bên thứ ba.', 'All other code, game graphics, icons, sounds and quiz questions were written for this site and use no third-party libraries.')) + '</div>');
  }
  function privacy() {
    var groups = [['settings', L('Cài đặt', 'Settings'), /^settings$/], ['scores', L('Điểm cao', 'High scores'), /^scores$/], ['ach', L('Thành tích', 'Achievements'), /^ach$/], ['stats', L('Thống kê & nhật ký ngày', 'Stats & daily log'), /^(stats|daylog|daysnap)$/],
      ['lib', L('Yêu thích, bộ sưu tập, lịch sử, hồ sơ', 'Favourites, collections, history, profile'), /^(favs|cols|recent|histClr|profile|searches|likes)$/], ['save', L('Ván chơi dở', 'Saved games'), /^save:/], ['other', L('Khác (thử thách ngày, trạng thái web)', 'Other (daily challenges, app state)'), /./]];
    var sz = {}; groups.forEach(function (g) { sz[g[0]] = 0; });
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (!k || k.indexOf('cl:') !== 0) continue; var kk = k.slice(3), b = (k.length + (localStorage.getItem(k) || '').length) * 2; for (var j = 0; j < groups.length; j++) if (groups[j][2].test(kk)) { sz[groups[j][0]] += b; break; } } } catch (e) { /* */ }
    function ck(icn, title, txt) { return '<li>' + '<span class="ck">' + icn + '</span><div><b>' + title + '</b><p>' + txt + '</p></div></li>'; }
    docPage('rieng-tu', '#3ddc97', si('shield'), L('Quyền riêng tư', 'Privacy'), L('Dữ liệu của bạn ở lại với bạn', 'Your data stays with you'),
      L('GameGame không thu thập bất kỳ dữ liệu nào. Không tài khoản, không công cụ thống kê, không quảng cáo, không cookie.', 'GameGame collects no data at all. No accounts, no analytics, no ads, no cookies.'),
      '<ul class="cks">' + ck(si('ok'), L('Không gửi gì đi', 'Nothing is sent'), L('Web không tải tài nguyên từ máy chủ khác và không gửi điểm, thành tích hay dữ liệu chơi đi đâu cả.', 'The site loads nothing from other servers and never sends your scores, achievements or play data anywhere.')) +
        ck(si('ok'), L('Lưu trên máy bạn', 'Stored on your device'), L('Điểm, thành tích, cài đặt và ván chơi dở nằm trong bộ nhớ trình duyệt (localStorage).', 'Scores, achievements, settings and saves live in your browser storage (localStorage).')) +
        ck(si('ok'), L('Bạn toàn quyền', 'You are in control'), L('Xuất, nhập hoặc xóa mọi thứ bất cứ lúc nào trong Cài đặt.', 'Export, import or erase everything at any time in Settings.')) +
        ck(si('ok'), L('Chơi online', 'Online play'), L('Chỉ khi bạn tạo/vào phòng: máy chủ của web giữ mã phòng, tên hiển thị và lời mời kết nối (gồm địa chỉ mạng) tối đa 2 giờ, và máy STUN công cộng (Google, Cloudflare) giúp hai máy nối thẳng nhau. Nước đi không qua máy chủ.', 'Only when you create/join a room: the site\'s server keeps the room code, display name and connection offer (incl. network address) for up to 2 hours, and public STUN servers (Google, Cloudflare) help the devices connect directly. Moves never go through the server.')) + '</ul>' +
      '<section class="panel"><div class="hb-h"><h2>' + L('Những gì đang lưu trên máy này', 'What is stored on this device') + '</h2><small>' + G.fmtBytes(Object.keys(sz).reduce(function (a, k) { return a + sz[k]; }, 0)) + '</small></div>' +
      '<table class="st-t pv-t"><tbody>' + groups.map(function (g) { return '<tr><td>' + g[1] + '</td><td class="n mu">' + (sz[g[0]] ? G.fmtBytes(sz[g[0]]) : '–') + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div class="acts"><a class="btn" href="#/cai-dat">' + ic('sliders') + L('Quản lý dữ liệu', 'Manage data') + '</a></div></section>');
  }

  // ---------- tải toàn bộ game để chơi offline ----------
  function downloadAll(btn) {
    if (!('caches' in window)) { G.toast(t('offlineNA')); return; }
    btn.disabled = true;
    G.details(function () {
      var urls = [];
      G.games().forEach(function (g) { (g.files || []).forEach(function (f) { urls.push('games/' + g.slug + '/' + f); }); });
      var done = 0, label = btn.innerHTML;
      btn.classList.add('dl');
      // [w30-perf] có service worker: nó tự lưu từng file (theo mã băm – file giống nhau giữa các game chỉ lưu một lần) → trang
      // không lưu thêm bản thứ hai theo địa chỉ; không có thì lưu thẳng như cũ
      var swc = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (swc) try { swc.postMessage({ type: 'PRECACHE_REST' }); } catch (e) { /* */ }
      caches.open('cl-games').then(function (c) {
        return Promise.all(urls.map(function (u) {
          return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r.ok && !swc) return c.put(u, r); }).catch(function () { /* */ })
            .then(function () { done++; var p = Math.round(done * 100 / Math.max(1, urls.length)); btn.style.setProperty('--p', p + '%'); btn.textContent = t('offlineWorking') + ' ' + p + '%'; });
        }));
      }).then(function () {
        btn.classList.remove('dl'); btn.innerHTML = ic('check') + t('offlineDone'); G.toast(t('offlineDone'));
        Core.set('offlineAll', G.ver());
      }).catch(function () { btn.disabled = false; btn.classList.remove('dl'); btn.innerHTML = label; G.toast(t('loadErr')); });
    });
  }

  G.pages = { info: info, achievements: achievements, stats: stats, settings: settings, about: about, licenses: licenses, privacy: privacy, downloadAll: downloadAll, profile: profile, favorites: favorites, avatar: avatar };
})();
