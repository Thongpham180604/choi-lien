/* GameGame – Đua online (Hub.race): mọi game một người chơi cùng lúc với bạn bè, mỗi người một máy, 2–8 người.
   Chỉ tải khi cần (hub.js nạp file này khi bấm "Đua online" hoặc mở link mời vào phòng đua). Dùng phòng của Hub.net (mode 'race').
   Luồng: sảnh chờ Hub.net → thẻ chuẩn bị (chủ phòng chọn chế độ / màn / thời gian) → đếm 3-2-1 → mọi người cùng chơi một đề
   (Math.random theo cùng hạt giống, cùng chế độ, cùng màn) → bảng xếp hạng trực tiếp → ai xong (Hub.gameOver) thì chờ & xem →
   hết người hoặc hết giờ → bảng kết quả, "Đua lại" (hạt giống mới) / "Rời phòng".
   Game có thể khai báo (không bắt buộc) bằng Hub.race.adapt({
     modes: [[id, vi, en], …] | () => …     các chế độ cho chủ phòng chọn (mặc định: nút [data-mode] / #seg [data-m] trong trang)
     mode: () => id, setMode: (id) => {}     chế độ hiện tại / đổi chế độ
     levels: { count: (mode) => n, cur: () => i, label?: (i) => chuỗi }   game nhiều màn: chủ phòng chọn màn
     load: ({ mode, lv }) => {}              dựng ván mới cho cuộc đua (mặc định: đổi chế độ rồi phát sự kiện 'restart')
     start: () => {}                         bắt đầu chơi ngay khi hết đếm ngược (bỏ màn "chạm để chơi")
     score: () => số | null, fmt: (v) => chuỗi, lower: true/false/fn(mode)  điểm trực tiếp (hoặc game gọi Hub.score(v))
     rankBy: 'score' | 'time' | (mode) => …  xếp hạng theo điểm (mặc định) hay theo thời gian về đích
     dur: giây                               thời gian đua mặc định
     leave: () => {}                         rời phòng đua, về chơi một mình (trả lại cài đặt riêng nếu đã đổi tạm)
   }) */
(function (root) {
  'use strict';

  // ---------- phần thuần (có kiểm thử: tests/race.test.js) ----------
  /* @race-core-start */
  var RaceCore = (function () {
    var ST = ['run', 'fin', 'left', 'wait'];
    function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
    // trạng thái một người → mảng gọn để gửi: [st, điểm, chữ điểm, ms, thắng, thấp-là-tốt]
    function encode(p) {
      var st = ST.indexOf(p && p.st); if (st < 0) st = 3;
      var s = num(p.s); if (s != null && Math.abs(s) < 1e12) s = Math.round(s * 1000) / 1000; else s = null;
      return [st, s, p.f == null ? '' : String(p.f).slice(0, 24), Math.max(0, Math.round(num(p.t) || 0)), p.w ? 1 : 0, p.lo ? 1 : 0];
    }
    function decode(a) {
      if (!Array.isArray(a) || a.length < 6) return null;
      var st = ST[a[0]]; if (!st) return null;
      var t = num(a[3]);
      return { st: st, s: num(a[1]), f: typeof a[2] === 'string' ? a[2].slice(0, 24) : '', t: t == null || t < 0 ? 0 : t, w: a[4] === 1, lo: a[5] === 1 };
    }
    function mmss(ms) { var s = Math.max(0, Math.floor((ms || 0) / 1000)); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
    function time1(ms) { var s = Math.max(0, (ms || 0) / 1000); return s < 60 ? s.toFixed(1) + 's' : mmss(ms); }
    // so sánh hai người (âm: a đứng trước). by: 'score' | 'time'
    function cmp(a, b, by) {
      var oa = a.st === 'fin' ? 0 : a.st === 'left' ? 2 : 1, ob = b.st === 'fin' ? 0 : b.st === 'left' ? 2 : 1;
      if (oa !== ob) return oa - ob;
      if (oa === 0 && a.w !== b.w) return a.w ? -1 : 1;
      if (by !== 'time' && a.s != null && b.s != null && a.s !== b.s) return (a.lo || b.lo) ? a.s - b.s : b.s - a.s;
      if (by !== 'time' && (a.s != null) !== (b.s != null)) return a.s != null ? -1 : 1;
      if (oa === 0) {
        // về đích: thắng/giải xong thì nhanh hơn đứng trước; thua (hết mạng) thì trụ lâu hơn đứng trước
        if (a.t !== b.t) return a.w ? a.t - b.t : b.t - a.t;
      }
      return (a.seat || 0) - (b.seat || 0);
    }
    // xếp hạng: list [{seat, name, st, s, f, t, w, lo}] → bản sao đã xếp, thêm place (đồng hạng khi bằng nhau hoàn toàn)
    function rank(list, by) {
      var out = list.map(function (p) { var o = {}; for (var k in p) o[k] = p[k]; return o; });
      out.sort(function (a, b) { return cmp(a, b, by); });
      for (var i = 0; i < out.length; i++) {
        var p = out[i], q = out[i - 1];
        p.place = q && cmp(Object.assign({}, p, { seat: 0 }), Object.assign({}, q, { seat: 0 }), by) === 0 ? q.place : i + 1;
      }
      return out;
    }
    // mọi người còn trong phòng đã về đích chưa
    function allDone(list) { var any = false; for (var i = 0; i < list.length; i++) { if (list[i].st === 'left') continue; any = true; if (list[i].st !== 'fin') return false; } return any; }
    // chuỗi điểm hiển thị
    function show(p, by) {
      if (p.st === 'left') return '';
      if (p.f) return p.f;
      if (p.s != null) return String(Math.round(p.s * 100) / 100);
      return p.st === 'fin' ? time1(p.t) : '';
    }
    // tin nhắn cuộc đua: kiểm tra hình dạng (máy khác gửi gì cũng không làm hỏng game)
    function valid(m) {
      if (!m || typeof m !== 'object' || typeof m.r !== 'string') return false;
      switch (m.r) {
        case 'cfg': return !!m.c && typeof m.c === 'object';
        case 'go': return typeof m.id === 'number' && typeof m.seed === 'number' && !!m.c && typeof m.c === 'object';
        case 'p': return typeof m.id === 'number' && !!decode(m.d);
        case 'end': return typeof m.id === 'number';
        case 'setup': case 'hi': return true;
        default: return false;
      }
    }
    function cleanCfg(c, durs) {
      c = c || {};
      var d = +c.d; if (durs.indexOf(d) < 0) d = durs[2];
      return { m: c.m == null ? null : String(c.m).slice(0, 40), l: Math.max(0, Math.min(9999, c.l | 0)), d: d };
    }
    return { encode: encode, decode: decode, rank: rank, cmp: cmp, allDone: allDone, show: show, valid: valid, cleanCfg: cleanCfg, mmss: mmss, time1: time1 };
  })();
  /* @race-core-end */
  root.HubRaceCore = RaceCore;

  var DURS = [60, 120, 180, 300, 600]; // giây (luôn có giờ tối đa để cuộc đua chắc chắn kết thúc)
  var COUNT = 3000;

  root.HubRaceImpl = function (H) {
    var t = H.t, esc = H.esc, doc = root.document, C = RaceCore;
    var room = null, R = null; // R: trạng thái cuộc đua hiện tại
    var cfg = { m: null, l: 0, d: 180 };
    var phase = 'none'; // none | setup | count | run | done | results
    var players = {};   // seat → { seat, name, st, s, f, t, w, lo, lag }
    var panel = null, card = null, cardKind = '', tick = 0, sendT = 0, lastSent = '', lastSentAt = 0, endTimer = 0, countTimer = 0;
    var raceId = 0, seed = 0, t0 = 0, myFin = null, collapsed = !!H.Core.get('race:min', Math.min(root.innerWidth, root.innerHeight) < 500 ? 1 : 0), corner = H.Core.get('race:pos', 0) | 0;

    function A() { return H.adapter() || {}; }
    function rankBy() { var r = A().rankBy; try { if (typeof r === 'function') r = r(cfg.m); } catch (e) { r = null; } return r === 'time' ? 'time' : 'score'; }
    function name(seat) { return (room && room.names[seat]) || (t('Người chơi', 'Player') + ' ' + (seat + 1)); }
    function now() { return performance.now(); }
    function elapsed() { return phase === 'run' || phase === 'done' ? Math.max(0, now() - t0) : 0; }

    // ---------- chế độ / màn ----------
    var DAILY = /daily|hom-?nay|today|hang-?ngay/i;
    function domModes() {
      var bs = doc.querySelectorAll('#seg [data-m], [data-mode]'), out = [], seen = {};
      Array.prototype.forEach.call(bs, function (b) {
        if (b.closest('.hub-layer')) return;
        var id = b.dataset.m != null ? b.dataset.m : b.dataset.mode; if (id == null || seen[id] || DAILY.test(id)) return;
        seen[id] = 1; out.push({ id: id, name: (b.textContent || id).trim().slice(0, 28), el: b });
      });
      return out;
    }
    function modes() {
      var a = A();
      if (a.modes) {
        var l = typeof a.modes === 'function' ? a.modes() : a.modes;
        return (l || []).filter(function (m) { return m && !DAILY.test(m[0]); }).map(function (m) { return { id: String(m[0]), name: t(m[1], m[2] || m[1]) }; });
      }
      return domModes();
    }
    function curMode() {
      var a = A();
      if (a.mode) { try { var v = a.mode(); return v == null ? null : String(v); } catch (e) { return null; } }
      var d = domModes(), on = d.filter(function (m) { return m.el.getAttribute('aria-pressed') === 'true' || m.el.classList.contains('on') || m.el.classList.contains('active') || m.el.getAttribute('aria-checked') === 'true'; })[0];
      return on ? on.id : d.length ? d[0].id : null;
    }
    function setMode(id) {
      if (id == null || id === curMode()) return;
      var a = A();
      if (a.setMode) { a.setMode(id); return; }
      var m = domModes().filter(function (x) { return x.id === id; })[0];
      if (m) m.el.click();
    }
    function levels() { var a = A(); return a.levels && a.levels.count ? a.levels : null; }
    function lvCount() { var L = levels(); if (!L) return 0; try { return Math.max(0, L.count(cfg.m) | 0); } catch (e) { return 0; } }
    function lvLabel(i) { var L = levels(); try { if (L && L.label) return String(L.label(i, cfg.m)); } catch (e) { /* */ } return t('Màn ', 'Level ') + (i + 1); }
    function defDur() { var d = +A().dur; return DURS.indexOf(d) >= 0 ? d : levels() || rankBy() === 'time' ? 300 : 180; }
    function liveScore() {
      var a = A(), v = null;
      try { if (a.score) v = a.score(); } catch (e) { v = null; }
      if (v == null) v = H.live();
      if (v == null) {
        // đoán từ móc kiểm thử của game (chỉ đọc): __t.score / __t.g.score / __t.s.score …
        try { var T = root.__t; if (T) { var c = [T.score, T.total, T.g && (T.g.total != null ? T.g.total : T.g.score), T.s && T.s.score, T.st && T.st.score]; for (var i = 0; i < c.length; i++) if (typeof c[i] === 'number' && isFinite(c[i])) { v = c[i]; break; } } } catch (e) { /* */ }
      }
      return typeof v === 'number' && isFinite(v) ? v : null;
    }
    function lowerA() { var a = A(), l = a.lower; try { if (typeof l === 'function') l = l(cfg.m); } catch (e) { l = false; } return !!l; }
    function fmtLive(v) { var a = A(); if (v == null) return ''; try { if (a.fmt) return String(a.fmt(v)); } catch (e) { /* */ } return String(Math.round(v * 100) / 100); }

    // ---------- giao diện ----------
    var cssDone = false;
    function css() {
      if (cssDone) return; cssDone = true;
      var st = doc.createElement('style');
      st.textContent = [
        '.hub-race{width:min(560px,100%)}.hub-race .hub-scroll{align-items:stretch}.hub-race .hub-head{align-self:stretch}',
        '.rc-sec{margin:.2em 0 .9em;text-align:left}.rc-lbl{margin:0 0 .45em;font-weight:800;font-size:.9rem;opacity:.8}',
        '.rc-chips{display:flex;flex-wrap:wrap;gap:.45em}.rc-chips button{font:inherit;font-weight:700;font-size:.95rem;min-height:44px;padding:.45em .95em;border-radius:99px;border:1.5px solid var(--hub-line-2);background:var(--hub-card-2);color:inherit;cursor:pointer}',
        '.rc-chips button[aria-pressed="true"]{background:var(--hub-acc,#8f7dff);border-color:var(--hub-acc,#8f7dff);color:var(--hub-acc-ink,#fff)}',
        '.rc-chips button:disabled{cursor:default}.rc-chips.ro button:not([aria-pressed="true"]){display:none}',
        '.rc-lv{display:flex;align-items:center;gap:.5em}.rc-lv b{flex:1;text-align:center;font-size:1.1rem;padding:.5em;border-radius:14px;background:var(--hub-card-2);border:1px solid var(--hub-line)}',
        '.rc-lv button{font:inherit;font-size:1.3rem;font-weight:800;width:52px;height:48px;border-radius:14px;border:1.5px solid var(--hub-line-2);background:var(--hub-card-2);color:inherit;cursor:pointer}',
        '.rc-st{margin:.3em 0 0;font-weight:700;opacity:.85;text-align:center}',
        '.rc-tab{list-style:none;margin:0;padding:0;display:grid;gap:.4em;text-align:left;counter-reset:r}',
        '.rc-tab li{display:flex;align-items:center;gap:.6em;padding:.5em .75em;border-radius:14px;background:var(--hub-card-2);border:1px solid var(--hub-line);animation:rcIn .3s both;animation-delay:calc(var(--i)*50ms)}',
        '.rc-tab li.me{border-color:var(--hub-acc,#8f7dff);box-shadow:0 0 0 2px color-mix(in srgb,var(--hub-acc,#8f7dff) 30%,transparent)}',
        '.rc-tab li.left{opacity:.5}.rc-tab .pl{flex:0 0 2em;font-weight:900;font-size:1.15rem;text-align:center}',
        '.rc-tab .nm{flex:1;min-width:0;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rc-tab .nm small{display:block;font-weight:600;font-size:.78rem;opacity:.7}',
        '.rc-tab .sc{font-weight:900;font-size:1.1rem;white-space:nowrap;font-variant-numeric:tabular-nums}',
        '@keyframes rcIn{from{transform:translateY(8px);opacity:0}}',
        '.rc-win{font-size:1.05rem;font-weight:800;margin:.1em 0 .6em}',
        // bảng trực tiếp nhỏ ở góc (không chặn điều khiển; chạm để thu gọn; nút ⇆ đổi góc)
        '.hub-layer>.rc-live{pointer-events:none}.rc-live button{pointer-events:auto}',
        '.rc-live{position:fixed;z-index:3;max-width:min(46vw,210px);min-width:132px;font:600 13px/1.25 var(--font);color:#fff;background:rgba(18,16,40,.72);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.14);border-radius:14px;box-shadow:0 8px 24px -8px rgba(0,0,0,.5);overflow:hidden;touch-action:manipulation;user-select:none;-webkit-user-select:none}',
        '.rc-live.c0{top:calc(var(--hub-sa-t,0px) + 6px);right:calc(var(--hub-sa-r,0px) + 6px)}.rc-live.c1{top:calc(var(--hub-sa-t,0px) + 6px);left:calc(var(--hub-sa-l,0px) + 6px)}',
        '.rc-live.c2{bottom:calc(var(--hub-sa-b,0px) + 6px);left:calc(var(--hub-sa-l,0px) + 6px)}.rc-live.c3{bottom:calc(var(--hub-sa-b,0px) + 6px);right:calc(var(--hub-sa-r,0px) + 6px)}',
        '.rc-lh{display:flex;align-items:center;gap:4px;padding:0 0 0 8px;min-height:34px}.rc-lh b{flex:1;white-space:nowrap;font-variant-numeric:tabular-nums}',
        '.rc-lh button{font:inherit;color:inherit;background:none;border:0;min-width:34px;min-height:34px;padding:0;cursor:pointer;font-size:15px;line-height:1}',
        '.rc-live ol{list-style:none;margin:0;padding:0 6px 6px;display:grid;gap:2px}.rc-live li{display:flex;gap:6px;align-items:center;padding:3px 5px;border-radius:8px}',
        '.rc-live li.me{background:rgba(143,125,255,.38)}.rc-live li.left{opacity:.45}.rc-live li.lag .n::after{content:" ⚠"}',
        '.rc-live li i{font-style:normal;width:1.4em;text-align:center;font-weight:900}.rc-live li .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rc-live li .s{font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}',
        '.rc-live.min ol{display:none}',
        '@media (pointer:coarse){.rc-live{font-size:14px}.rc-lh{min-height:40px}.rc-lh button{min-width:40px;min-height:40px}}',
        // đếm ngược giữa màn hình (chặn chạm vào game trong lúc đếm)
        '.rc-count{position:fixed;inset:0;z-index:4;display:grid;place-items:center;background:rgba(10,8,30,.35);pointer-events:auto}',
        '.rc-count b{font:900 clamp(80px,24vmin,180px)/1 var(--font);color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.5),0 0 2px #000;animation:rcPop .9s cubic-bezier(.2,1.3,.35,1) both}',
        '.rc-count small{position:absolute;bottom:18%;left:0;right:0;text-align:center;font:800 18px var(--font);color:#fff;text-shadow:0 2px 8px #000}',
        '@keyframes rcPop{0%{transform:scale(.3);opacity:0}25%{transform:scale(1.08);opacity:1}80%{opacity:1}100%{transform:scale(.9);opacity:0}}',
        '@media (prefers-reduced-motion:reduce){.rc-count b,.rc-tab li{animation:none}}',
        '@media (orientation:landscape) and (max-height:560px){.rc-cols{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:1em;align-items:start}.rc-sec{margin-bottom:.6em}.rc-chips button{min-height:40px;padding:.35em .8em}}',
        '.hub-race-b{width:100%}'
      ].join('\n');
      (doc.head || doc.documentElement).appendChild(st);
    }
    function ensureCard(kind) {
      css();
      var ov = H.overlay();
      if (card && ov === card && card.isConnected) { cardKind = kind; return card.firstChild; }
      card = doc.createElement('div'); card.className = 'hub-ov hub-race-ov';
      card.innerHTML = '<div class="hub-card hub-race"></div>'; cardKind = kind;
      card.addEventListener('click', onClick);
      card.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); } });
      H.showOverlay(card);
      return card.firstChild;
    }
    function setCard(kind, html) {
      var c = ensureCard(kind);
      if (c._h === html) return;
      var f = doc.activeElement && doc.activeElement.dataset ? doc.activeElement.dataset.a + '|' + (doc.activeElement.dataset.v || '') : null;
      c._h = html; c.innerHTML = html;
      Array.prototype.forEach.call(c.querySelectorAll('.hub-cv img'), function (im) { im.addEventListener('error', function () { im.parentNode.classList.add('none'); }); });
      if (f) { var p = f.split('|'), b = c.querySelector('[data-a="' + p[0] + '"]' + (p[1] ? '[data-v="' + p[1] + '"]' : '')); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* */ } }
    }
    function hideCard() { if (card && H.overlay() === card) H.closeOverlay(); card = null; cardKind = ''; }
    function headHtml(kicker) {
      var gn = H.gameName() || '';
      return '<div class="hub-head"><span class="hub-cv"><img src="cover.svg" alt="" width="64" height="48"></span><div class="hub-ht"><p class="hub-kicker">' + H.icon('globe') + esc(kicker) + '</p><h2>' + esc(gn || t('Đua online', 'Online race')) + '</h2>' +
        (room ? '<p class="hub-sub hub-gname">' + t('Phòng ', 'Room ') + esc(room.code) + ' · ' + room.n + t(' người', ' players') + '</p>' : '') + '</div></div>';
    }
    function chip(a, v, label, on, dis) { return '<button data-a="' + a + '" data-v="' + esc(v) + '" aria-pressed="' + !!on + '"' + (dis ? ' disabled' : '') + '>' + esc(label) + '</button>'; }
    function durLabel(d) { return d < 60 ? d + 's' : (d / 60) + t(' phút', ' min'); }

    // ---------- thẻ chuẩn bị ----------
    function viewSetup() {
      phase = 'setup';
      var host = room.isHost, ms = modes(), n = lvCount(), html = headHtml(t('Đua online · chuẩn bị', 'Online race · get ready')) + '<div class="hub-scroll"><div class="rc-cols"><div>';
      if (ms.length > 1 || (ms.length === 1 && !host)) {
        var cur = cfg.m != null ? cfg.m : ms[0].id;
        html += '<div class="rc-sec"><p class="rc-lbl">' + t('Chế độ', 'Mode') + '</p><div class="rc-chips' + (host ? '' : ' ro') + '">' + ms.map(function (m) { return chip('mode', m.id, m.name, m.id === cur, !host); }).join('') + '</div></div>';
      }
      if (n > 1) {
        html += '<div class="rc-sec"><p class="rc-lbl">' + t('Màn chơi (mọi người cùng một màn)', 'Level (everyone plays the same one)') + '</p><div class="rc-lv">' +
          (host ? '<button data-a="lv" data-v="-1" aria-label="' + t('Màn trước', 'Previous level') + '">‹</button>' : '') + '<b>' + esc(lvLabel(cfg.l)) + '</b>' +
          (host ? '<button data-a="lv" data-v="1" aria-label="' + t('Màn sau', 'Next level') + '">›</button><button data-a="lvr" aria-label="' + t('Màn ngẫu nhiên', 'Random level') + '">🎲</button>' : '') + '</div></div>';
      }
      html += '<div class="rc-sec"><p class="rc-lbl">' + t('Thời gian tối đa', 'Time limit') + '</p><div class="rc-chips' + (host ? '' : ' ro') + '">' + DURS.map(function (d) { return chip('dur', d, durLabel(d), d === cfg.d, !host); }).join('') + '</div></div>';
      html += '</div><div class="rc-sec"><p class="rc-lbl">' + t('Người đua', 'Racers') + '</p>' + seatsHtml() + '</div></div>';
      html += '<p class="rc-st" role="status">' + (host ? t('Mọi người chơi cùng một đề. Ai điểm cao hơn (hoặc xong nhanh hơn) thì thắng.', 'Everyone plays the same challenge. Best score (or fastest finish) wins.') : t('Đang chờ chủ phòng bắt đầu…', 'Waiting for the host to start…')) + '</p></div>';
      html += '<div class="hub-row">' + (host ? H.btn('go', t('Bắt đầu đua', 'Start race'), 'play', 'hub-primary hub-go') : '') + H.btn('leave', t('Rời phòng', 'Leave room'), 'exit', 'hub-ghost') + '</div>';
      setCard('setup', html);
    }
    function seatsHtml() {
      var out = '';
      for (var i = 0; i < room.n; i++) {
        var p = players[i], nm = name(i), me = i === room.me;
        out += '<li class="' + (p && p.st === 'left' ? 'free' : 'on') + (me ? ' me' : '') + '"><i class="nt-av" aria-hidden="true">' + esc(nm.charAt(0).toUpperCase()) + '</i><span>' + esc(nm) +
          (me ? ' <em>' + t('bạn', 'you') + '</em>' : '') + (i === 0 ? ' <em class="h">' + t('chủ phòng', 'host') + '</em>' : '') + '</span><small>' + (p && p.st === 'left' ? t('Đã rời', 'Left') : p && p.lag ? t('Mất kết nối…', 'Reconnecting…') : t('Sẵn sàng', 'Ready')) + '</small></li>';
      }
      return '<ul class="nt-seats">' + out + '</ul>';
    }

    // ---------- bảng xếp hạng ----------
    function list() { var a = []; for (var i = 0; i < room.n; i++) { var p = players[i] || { st: 'wait' }; a.push({ seat: i, name: name(i), st: p.st === 'wait' ? 'run' : p.st, s: p.s, f: p.f, t: p.t, w: p.w, lo: p.lo, lag: p.lag }); } return a; }
    function medal(pl) { return pl === 1 ? '🥇' : pl === 2 ? '🥈' : pl === 3 ? '🥉' : String(pl); }
    function statusOf(p) {
      if (p.st === 'left') return t('đã rời', 'left');
      if (p.st === 'fin') return rankBy() === 'time' ? (p.w ? t('về đích ✓', 'finished ✓') : t('dừng ở phút ', 'stopped at ') + C.mmss(p.t)) : (p.w ? t('về đích ', 'finished ') : t('dừng lúc ', 'out at ')) + C.time1(p.t);
      return phase === 'results' ? t('chưa xong', 'not finished') : p.lag ? t('mất kết nối…', 'reconnecting…') : t('đang chơi…', 'playing…');
    }
    function tableHtml(final) {
      var r = C.rank(list(), rankBy());
      return '<ol class="rc-tab">' + r.map(function (p, i) {
        return '<li style="--i:' + i + '" class="' + (p.seat === room.me ? 'me ' : '') + (p.st === 'left' ? 'left' : '') + '"><span class="pl">' + (final && p.st === 'fin' ? medal(p.place) : p.place) + '</span><span class="nm">' + esc(p.name) + (p.seat === room.me ? ' (' + t('bạn', 'you') + ')' : '') +
          '<small>' + esc(statusOf(p)) + '</small></span><span class="sc">' + esc(C.show(p, rankBy())) + '</span></li>';
      }).join('') + '</ol>';
    }
    function viewWait() {
      var r = C.rank(list(), rankBy()), mine = r.filter(function (p) { return p.seat === room.me; })[0];
      var left = R ? Math.max(0, cfg.d * 1000 - elapsed()) : 0;
      setCard('wait', headHtml(t('Đua online · chờ mọi người', 'Online race · waiting for others')) + '<div class="hub-scroll"><p class="rc-win">' +
        (myFin && myFin.w ? t('Bạn đã về đích! ', 'You finished! ') : t('Bạn đã dừng. ', 'You are out. ')) + t('Hạng tạm thời: ', 'Current place: ') + '<b>' + (mine ? mine.place : '?') + '/' + room.n + '</b></p>' +
        tableHtml(false) + '<p class="rc-st" role="status">' + t('Đang chờ người khác… còn tối đa ', 'Waiting for the others… at most ') + C.mmss(left) + '</p></div>' +
        '<div class="hub-row">' + (room.isHost ? H.btn('end', t('Kết thúc ngay', 'End now'), 'flag') : '') + H.btn('leave', t('Rời phòng', 'Leave room'), 'exit', 'hub-ghost') + '</div>');
    }
    function viewResults() {
      var r = C.rank(list(), rankBy()), mine = r.filter(function (p) { return p.seat === room.me; })[0], top = r[0];
      var won = !!(mine && mine.place === 1 && mine.st !== 'left');
      setCard('results', headHtml(t('Đua online · kết quả', 'Online race · results')) + '<div class="hub-scroll"><p class="rc-win">' +
        (won ? '🏆 ' + t('Bạn thắng cuộc đua!', 'You won the race!') : top ? t('Người thắng: ', 'Winner: ') + '<b>' + esc(top.name) + '</b> · ' + t('bạn hạng ', 'you placed ') + (mine ? mine.place : '?') + '/' + room.n : '') + '</p>' +
        tableHtml(true) + (room.isHost ? '' : '<p class="rc-st" role="status">' + t('Chờ chủ phòng bắt đầu lượt mới…', 'Waiting for the host to start another race…') + '</p>') + '</div>' +
        '<div class="hub-row">' + (room.isHost ? H.btn('again', t('Đua lại', 'Race again'), 'restart', 'hub-primary hub-go') + H.btn('setup', t('Đổi chế độ', 'Change mode'), 'grid') : '') + H.btn('leave', t('Rời phòng', 'Leave room'), 'exit', 'hub-ghost') + '</div>');
    }
    function drawPanel() {
      if (phase !== 'run' && phase !== 'count' && phase !== 'done') { if (panel) { panel.remove(); panel = null; } return; }
      css();
      if (!panel) {
        panel = doc.createElement('div'); panel.setAttribute('role', 'status'); panel.setAttribute('aria-live', 'off');
        panel.addEventListener('click', function (e) {
          var b = e.target.closest('button');
          if (b && b.dataset.p === 'pos') { corner = (corner + 1) % 4; H.Core.set('race:pos', corner); }
          else if (!b) return;
          else { collapsed = !collapsed; H.Core.set('race:min', collapsed ? 1 : 0); }
          H.sound.play('click'); drawPanel();
        });
        H.layer.appendChild(panel);
      }
      if (!panel._placed) { panel._placed = 1; if (H.Core.get('race:pos', null) == null) corner = bestCorner(); }
      panel.className = 'rc-live c' + corner + (collapsed ? ' min' : '');
      var r = C.rank(list(), rankBy()), mine = r.filter(function (p) { return p.seat === room.me; })[0];
      var left = Math.max(0, cfg.d * 1000 - elapsed());
      var html = '<div class="rc-lh"><b>🏁 ' + (mine ? mine.place : '?') + '/' + room.n + ' · ⏱ ' + C.mmss(phase === 'count' ? cfg.d * 1000 : left) + '</b><button data-p="pos" aria-label="' + t('Đổi góc', 'Move') + '">⇆</button><button data-p="min" aria-label="' + (collapsed ? t('Mở bảng', 'Expand') : t('Thu gọn', 'Collapse')) + '">' + (collapsed ? '▾' : '▴') + '</button></div><ol>' +
        r.map(function (p) { var sc = C.show(p, rankBy()) || (p.st === 'fin' ? '✓' : '…'); return '<li class="' + (p.seat === room.me ? 'me ' : '') + (p.st === 'left' ? 'left ' : '') + (p.lag ? 'lag' : '') + '"><i>' + (p.st === 'fin' ? '✓' : p.place) + '</i><span class="n">' + esc(p.name) + '</span><span class="s">' + esc(p.st === 'left' ? '—' : sc) + '</span></li>'; }).join('') + '</ol>';
      if (panel._h !== html) { panel._h = html; panel.innerHTML = html; }
    }

    // góc ít nút bấm của game nhất (bảng trực tiếp không chặn chạm, nhưng tránh che chữ/nút là tốt nhất); thứ tự ưu tiên: trên phải, trên trái, dưới phải, dưới trái
    function bestCorner() {
      var W = root.innerWidth, Hh = root.innerHeight, pw = 190, ph = 34 + 24 * Math.min(room ? room.n : 2, 8), best = 0, bs = 1e9;
      [0, 1, 3, 2].forEach(function (c) {
        var x0 = c === 1 || c === 2 ? 6 : W - 6 - pw, y0 = c < 2 ? 6 : Hh - 6 - ph, sc = 0;
        for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) {
          var es = doc.elementsFromPoint ? doc.elementsFromPoint(x0 + (i + 0.5) * pw / 4, y0 + (j + 0.5) * ph / 3) : [], e = null;
          for (var k = 0; k < es.length; k++) if (!es[k].closest('.hub-layer')) { e = es[k]; break; }
          if (!e || e === doc.body || e === doc.documentElement) continue;
          if (e.closest('button,a,input,select,textarea,label,[role="button"],[data-m],[data-mode],[onclick]')) sc += 3; else if (e.tagName === 'CANVAS') sc += 0.2; else if ((e.textContent || '').trim()) sc += 0.5;
        }
        if (sc < bs - 0.01) { bs = sc; best = c; }
      });
      return best;
    }

    // ---------- gửi / nhận ----------
    function me() { return players[room.me] || (players[room.me] = { seat: room.me, st: 'wait' }); }
    function pushState(force) {
      if (!room || !raceId) return;
      var p = me(), d = C.encode(p), k = JSON.stringify(d), n = now();
      if (!force && k === lastSent && n - lastSentAt < 2500) return;
      lastSent = k; lastSentAt = n;
      try { room.send({ r: 'p', id: raceId, d: d }); } catch (e) { /* */ }
    }
    function onMsg(m, from) {
      if (!C.valid(m) || !room) return;
      if (m.r === 'cfg') { if (from !== 0) return; cfg = C.cleanCfg(m.c, DURS); if (phase === 'setup' || phase === 'none') viewSetup(); }
      else if (m.r === 'setup') { if (from !== 0) return; toSetup(); }
      else if (m.r === 'go') { if (from !== 0) return; var rt = 0; try { rt = room.rtt || 0; } catch (e) { /* */ } begin(m.id, m.seed, C.cleanCfg(m.c, DURS), Math.min(600, rt / 2)); } // [w42] tin 'go' tới muộn nửa ping → đếm ngược ngắn lại đúng ngần ấy: mọi máy cùng 'ĐUA!'
      else if (m.r === 'p') {
        if (m.id !== raceId || from === room.me || from < 0 || from >= room.n) return;
        var p = C.decode(m.d), q = players[from] || {};
        if (q.st === 'left') return;
        if (q.st === 'fin' && p.st !== 'fin') return; // đã về đích thì giữ kết quả
        p.seat = from; p.lag = false; players[from] = p;
        refresh(); checkDone();
      } else if (m.r === 'end') { if (from !== 0 || m.id !== raceId) return; if (m.tab) adopt(m.tab); finish(); }
      else if (m.r === 'hi') { if (room.isHost) { room.send({ r: 'cfg', c: cfg }, from); if (phase === 'setup') viewSetup(); } }
    }
    function adopt(tab) {
      // bảng cuối của chủ phòng: thống nhất kết quả trên mọi máy (riêng mình giữ số liệu của mình nếu đã về đích)
      if (!Array.isArray(tab)) return;
      tab.forEach(function (x) { if (!Array.isArray(x) || typeof x[0] !== 'number') return; var s = x[0], p = C.decode(x[1]); if (!p || s < 0 || s >= room.n || (s === room.me && players[s] && players[s].st === 'fin')) return; p.seat = s; players[s] = p; });
    }
    function refresh() {
      drawPanel();
      if (phase === 'done' && cardKind === 'wait') viewWait();
      if (phase === 'setup') viewSetup();
    }
    function checkDone() {
      if (!room || (phase !== 'run' && phase !== 'done')) return;
      if (C.allDone(list())) { if (room.isHost) endRace(); else if (!endTimer) endTimer = setTimeout(function () { endTimer = 0; if (phase === 'run' || phase === 'done') finish(); }, 2500); }
    }
    function endRace() {
      if (!room || !room.isHost || (phase !== 'run' && phase !== 'done')) return;
      var tab = []; for (var i = 0; i < room.n; i++) if (players[i]) tab.push([i, C.encode(players[i])]);
      room.send({ r: 'end', id: raceId, tab: tab });
      finish();
    }

    // ---------- vòng đua ----------
    function begin(id, sd, c, late) {
      clearTimeout(countTimer); clearTimeout(endTimer); endTimer = 0;
      raceId = id; seed = sd >>> 0; cfg = c; myFin = null; lastSent = ''; lastSentAt = 0;
      for (var i = 0; i < room.n; i++) { var q = players[i]; players[i] = { seat: i, st: q && q.st === 'left' ? 'left' : 'wait' }; }
      hideCard();
      phase = 'count';
      R = { id: id };
      // cùng hạt giống → cùng đề: đổi chế độ / màn rồi dựng ván mới ngay (đồng bộ, trước khi game kịp dùng Math.random cho việc khác)
      H.setOver(false);
      H.rand.seed(seed);
      try { load(); } catch (e) { try { console.error('[Hub.race] load', e); } catch (er) { /* */ } }
      H.pause();
      drawPanel();
      countdown(late || 0, function () {
        if (phase !== 'count' || raceId !== id) return;
        H.rand.seed(H.Rand.mix(seed, 77));
        phase = 'run'; t0 = now();
        H.resume();
        try { var a = A(); if (a.start) a.start(); } catch (e) { try { console.error('[Hub.race] start', e); } catch (er) { /* */ } }
        me().st = 'run'; pushState(true); drawPanel();
      });
      pushState(true);
    }
    function load() {
      var a = A(), L = levels();
      if (a.load) { H.reset(true); a.load({ mode: cfg.m, lv: cfg.l }); return; }
      if (cfg.m != null) setMode(cfg.m);
      if (L && L.set) L.set(cfg.l);
      H.reset();
    }
    var cdEl = null;
    function countdown(late, done) {
      css();
      if (cdEl) cdEl.remove();
      cdEl = doc.createElement('div'); cdEl.className = 'rc-count'; cdEl.setAttribute('aria-live', 'assertive');
      H.layer.appendChild(cdEl);
      var k = 3, ms = modes(), mn = ms.filter(function (m) { return m.id === cfg.m; })[0], sub = (mn ? mn.name : '') + (lvCount() > 1 ? (mn ? ' · ' : '') + lvLabel(cfg.l) : '');
      (function step() {
        if (!cdEl || phase !== 'count') { if (cdEl) { cdEl.remove(); cdEl = null; } return; }
        if (k > 0) { cdEl.innerHTML = '<b>' + k + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : ''); H.sound.play('click'); H.vibrate(20); k--; countTimer = setTimeout(step, Math.max(120, COUNT / 3 - late)); late = 0; return; }
        cdEl.innerHTML = '<b>' + t('ĐUA!', 'GO!') + '</b>'; H.sound.play('bonus'); H.vibrate(40);
        var el = cdEl; cdEl = null; setTimeout(function () { el.remove(); }, 600);
        done();
      })();
    }
    function finish() {
      if (!room || phase === 'results') return;
      clearTimeout(endTimer); endTimer = 0;
      var p = me();
      if (phase === 'run') { p.st = 'run'; p.s = liveScore(); p.f = fmtLive(p.s); p.t = elapsed(); p.lo = lowerA(); H.pause(); }
      if (phase === 'count') { if (cdEl) { cdEl.remove(); cdEl = null; } }
      phase = 'results';
      H.rand.seed(null);
      drawPanel();
      var r = C.rank(list(), rankBy()), mine = r.filter(function (x) { return x.seat === room.me; })[0];
      H.sound.play(mine && mine.place === 1 ? 'record' : 'win');
      viewResults();
    }
    function toSetup() {
      clearTimeout(endTimer); endTimer = 0; if (cdEl) { cdEl.remove(); cdEl = null; }
      raceId = 0; H.rand.seed(null); phase = 'setup';
      for (var i = 0; i < room.n; i++) if (players[i] && players[i].st !== 'left') players[i] = { seat: i, st: 'wait' };
      drawPanel(); H.pause(); viewSetup();
    }

    // ---------- nhịp: gửi điểm ~3 lần/giây, hết giờ ----------
    function onTick() {
      if (!room) return;
      if (phase === 'run') {
        var p = me(); p.s = liveScore(); p.f = fmtLive(p.s); p.t = elapsed(); p.lo = lowerA();
        pushState(false);
        if (elapsed() >= cfg.d * 1000) {
          // hết giờ: chủ phòng chốt bảng; máy khách chờ tin 'end' (dự phòng: tự chốt sau 4 giây)
          if (room.isHost) endRace(); else if (elapsed() >= cfg.d * 1000 + 4000) finish();
        }
      } else if (phase === 'done') {
        if (room.isHost && elapsed() >= cfg.d * 1000) endRace(); else if (elapsed() >= cfg.d * 1000 + 4000) finish();
        if (cardKind === 'wait' && (++sendT % 3 === 0)) viewWait();
      }
      drawPanel();
    }

    // ---------- gắn phòng ----------
    function attach(r) {
      if (!r || room === r) return;
      if (room) detach(false);
      room = r; players = {}; raceId = 0;
      for (var i = 0; i < r.n; i++) players[i] = { seat: i, st: 'wait' };
      r.on('msg', onMsg);
      r.on('leave', function (s) { gone(s); });
      r.on('drop', function (s) { if (players[s] && players[s].st !== 'left') { players[s].lag = true; refresh(); } });
      r.on('back', function (s) { if (players[s]) players[s].lag = false; if (room.isHost) { room.send({ r: 'cfg', c: cfg }, s); } pushState(true); refresh(); });
      r.on('close', function () { if (room !== r) return; H.toast(t('Chủ phòng đã đóng phòng – cuộc đua kết thúc.', 'The host closed the room – race over.'), 3600); detach(true); });
      if (!tick) tick = setInterval(onTick, 330);
      H.setOver(false);
      cfg = C.cleanCfg({ m: curMode(), l: levels() && levels().cur ? levels().cur() : 0, d: defDur() }, DURS);
      phase = 'setup';
      if (r.isHost) r.send({ r: 'cfg', c: cfg }); else r.send({ r: 'hi' }, 0);
      H.pause();
      viewSetup();
    }
    function gone(s) {
      if (!room || !players[s]) return;
      players[s].st = 'left'; players[s].lag = false;
      H.toast(esc(name(s)) + t(' đã rời phòng', ' left the room'), 2400);
      var any = false; for (var i = 0; i < room.n; i++) if (i !== room.me && players[i] && players[i].st !== 'left') any = true;
      if (!any) { H.toast(t('Mọi người đã rời phòng – cuộc đua kết thúc.', 'Everyone left – race over.'), 3600); try { room.close(); } catch (e) { /* */ } detach(true); return; }
      refresh(); checkDone();
    }
    // rời cuộc đua: về chơi một mình như thường (ván mới, Math.random trở lại bình thường)
    function detach(reset) {
      var r = room; room = null;
      clearTimeout(countTimer); clearTimeout(endTimer); endTimer = 0; clearInterval(tick); tick = 0;
      if (cdEl) { cdEl.remove(); cdEl = null; }
      var was = phase; phase = 'none'; raceId = 0; R = null;
      H.rand.seed(null);
      try { var a = A(); if (a.leave) a.leave(); } catch (e) { /* */ }
      drawPanel(); hideCard();
      if (r) try { r.close(); } catch (e) { /* */ }
      if (reset && was !== 'none') H.reset();
    }
    function leave() { if (!room) return; H.sound.play('click'); detach(true); }

    // ---------- nút bấm ----------
    function onClick(e) {
      var b = e.target.closest('[data-a]'); if (!b || b.disabled || !room) return;
      var a = b.dataset.a, v = b.dataset.v;
      if (a === 'leave') { leave(); return; }
      if (!room.isHost) return;
      H.sound.play('click');
      if (a === 'mode') { cfg.m = v; if (lvCount() && cfg.l >= lvCount()) cfg.l = 0; syncCfg(); }
      else if (a === 'dur') { cfg.d = +v; syncCfg(); }
      else if (a === 'lv') { var n = lvCount(); cfg.l = n ? (cfg.l + (+v) + n) % n : 0; syncCfg(); }
      else if (a === 'lvr') { var n2 = lvCount(); cfg.l = n2 ? Math.floor(Math.random() * n2) : 0; syncCfg(); }
      else if (a === 'go' || a === 'again') go();
      else if (a === 'setup') { room.send({ r: 'setup' }); toSetup(); }
      else if (a === 'end') endRace();
    }
    function syncCfg() { cfg = C.cleanCfg(cfg, DURS); room.send({ r: 'cfg', c: cfg }); viewSetup(); }
    function go() {
      if (!room || !room.isHost) return;
      var id = (raceId || 0) + 1 + Math.floor(Math.random() * 1000), sd = (Math.floor(Math.random() * 0x7ffffffe) + 1) >>> 0;
      if (H.rand.on) sd = (sd ^ (Date.now() & 0x7fffffff)) >>> 0; // đang có hạt giống: tránh ra lại đúng hạt giống cũ
      room.send({ r: 'go', id: id, seed: sd, c: cfg });
      begin(id, sd, cfg);
    }

    // ---------- móc từ hub.js ----------
    function over(o, f) {
      if (!room || phase !== 'run') return false;
      var p = me(), sc = typeof o.score === 'number' && isFinite(o.score) ? o.score : null;
      p.st = 'fin'; p.t = elapsed(); p.w = !!o.won; p.lo = o.lower != null ? !!o.lower : lowerA(); p.s = sc;
      p.f = sc != null ? f(sc) : '';
      // xếp theo thời gian (game giải đố): hiện thời gian về đích thay cho điểm riêng của game (tổng sao, số giây đồng hồ trong game…)
      if (rankBy() === 'time') { p.s = null; p.f = p.w ? C.time1(p.t) : t('chưa xong', 'not solved'); }
      myFin = { w: p.w };
      phase = 'done';
      pushState(true);
      H.rand.seed(null);
      setTimeout(function () {
        if (!room || phase !== 'done') return;
        H.sound.play(p.w ? 'win' : 'lose');
        viewWait(); checkDone();
      }, o.delay != null ? Math.min(900, o.delay) : 500);
      drawPanel();
      return true;
    }
    function open() {
      if (room) { show(); return; }
      H.net.lobby({ min: 2, max: 8, mode: 'race', title: t('Đua online · ', 'Online race · ') + (H.gameName() || '') }).then(function (r) {
        if (!r) { H.resume(); return; }
        if (r.mode !== 'race') { try { r.close(); } catch (e) { /* */ } return; }
        attach(r);
      });
    }
    function show() {
      if (!room) return;
      if (phase === 'setup') viewSetup(); else if (phase === 'done') viewWait(); else if (phase === 'results') viewResults();
    }
    return {
      get active() { return !!room && phase !== 'none'; },
      get room() { return room; },
      get seed() { return seed; },
      get phase() { return phase; },
      attach: attach, open: open, show: show, leave: leave, over: over,
      hold: function () { if (!room) return false; if (phase === 'setup' || phase === 'results' || phase === 'count') { if (phase !== 'count' && H.overlay() !== card) show(); return true; } return false; },
      started: function () { /* game tự gọi Hub.started(): không cần làm gì thêm */ },
      _players: function () { return players; }, _cfg: function () { return cfg; }
    };
  };
})(window);
