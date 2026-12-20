/* [w15-explore] GameGame – trang Khám phá + ô tìm nhanh. Nạp trễ từ app.js (lần đầu chạm ô tìm, mở Khám phá, cuộn tới "Tất cả game" hoặc khi rảnh)
   để trang chủ nhẹ. Tìm không dấu / có dấu / tiếng Anh, viết tắt (rsm → Rắn Săn Mồi), gõ liền không cách, gõ sai 1–2 chữ.
   Bộ lọc nằm trên địa chỉ trang (#/kham-pha?cat=…&ply=2…) để quay lại / chia sẻ link vẫn giữ nguyên. */
(function () {
  'use strict';
  window.GG.xp = function (H) {
    var ui = H.ui, t = H.t, esc = H.esc, ic = H.ic, Core = H.Core, I = H.I, q = H.q, sp = H.sp, main = H.main, PAGE = H.PAGE;
    var S = {
      vi: {
        eyebrow: 'Thư viện game', sub: '{n} game miễn phí, chơi ngay trên trình duyệt – không cài đặt, không quảng cáo.',
        stCats: 'thể loại', stDuo: 'chơi 2 người', stPrem: 'siêu phẩm', stFav: 'yêu thích', random: 'Chơi ngẫu nhiên', randomSub: 'trong kết quả',
        filters: 'Bộ lọc', sort: 'Sắp xếp', view: 'Kiểu hiển thị', grid: 'Lưới', list: 'Danh sách',
        pop: 'Phổ biến', rel: 'Liên quan nhất', new: 'Mới nhất', az: 'Tên A–Z', recent: 'Chơi gần đây', played: 'Chơi nhiều nhất', best: 'Thành tích cao', short: 'Ngắn nhất',
        fav: 'Yêu thích', unp: 'Chưa chơi', nw: 'Mới ra', p2: '2 người', d3: '≤ 3 phút',
        fCat: 'Thể loại', fPly: 'Số người chơi', fDur: 'Thời lượng một ván', fDiff: 'Độ khó', fCtl: 'Điều khiển', fTags: 'Chủ đề', fCol: 'Của bạn',
        any: 'Bất kỳ', p1: '1 người', dShort: '≤ 3 phút', dMid: '3–10 phút', dLong: '> 10 phút', easy: 'Dễ chơi', mid: 'Vừa sức', hard: 'Thử thách',
        touch: 'Chạm', keyboard: 'Bàn phím', gamepad: 'Tay cầm', diffNote: 'Ước lượng theo thể loại, chủ đề và độ dài ván',
        showN: 'Xem {n} game', show0: 'Không có game nào', reset: 'Đặt lại', close: 'Đóng', remove: 'Bỏ lọc {f}',
        noRes: 'Chưa có game nào khớp', noResSub: 'Thử bỏ bớt bộ lọc, hoặc tìm bằng từ khác (có dấu, không dấu hay tiếng Anh đều được).',
        didYou: 'Có phải bạn muốn tìm', relax: 'Bỏ bớt bộ lọc', popular: 'Đang được chơi nhiều',
        quick: 'Lọc nhanh', suggest: 'Gợi ý cho bạn', spGames: 'Game', spTags: 'Chủ đề', rmRecent: 'Xóa “{q}” khỏi lịch sử', clearHist: 'Xóa lịch sử tìm',
        playedN: 'đã chơi {n} lần', end: 'Đã hiện đủ {n} game', toTop: 'Lên đầu trang', loading: 'Đang tải thêm…', more: 'Xem thêm',
        why: { tag: 'chủ đề', alt: 'tên khác', ini: 'viết tắt', desc: 'mô tả', cat: 'thể loại', typo: 'gần đúng' },
        play: 'Chơi', inProg: 'Đang chơi dở', resLabel: 'Kết quả', of: '{a}/{b} thành tích', allIn: 'Tất cả {c}'
      },
      en: {
        eyebrow: 'Game library', sub: '{n} free games that play instantly in your browser – nothing to install, no ads.',
        stCats: 'categories', stDuo: 'two-player', stPrem: 'premium', stFav: 'favourites', random: 'Surprise me', randomSub: 'from these results',
        filters: 'Filters', sort: 'Sort', view: 'View', grid: 'Grid', list: 'List',
        pop: 'Popular', rel: 'Best match', new: 'Newest', az: 'Name A–Z', recent: 'Recently played', played: 'Most played', best: 'Best progress', short: 'Shortest',
        fav: 'Favourites', unp: 'Not played', nw: 'New', p2: '2 players', d3: '≤ 3 min',
        fCat: 'Category', fPly: 'Players', fDur: 'Round length', fDiff: 'Difficulty', fCtl: 'Controls', fTags: 'Topics', fCol: 'Yours',
        any: 'Any', p1: '1 player', dShort: '≤ 3 min', dMid: '3–10 min', dLong: '> 10 min', easy: 'Easy', mid: 'Medium', hard: 'Challenging',
        touch: 'Touch', keyboard: 'Keyboard', gamepad: 'Gamepad', diffNote: 'Estimated from category, topics and round length',
        showN: 'Show {n} games', show0: 'No games', reset: 'Reset', close: 'Close', remove: 'Remove filter {f}',
        noRes: 'No games match yet', noResSub: 'Try removing a filter or searching another word (Vietnamese with or without accents, or English).',
        didYou: 'Did you mean', relax: 'Loosen filters', popular: 'Popular right now',
        quick: 'Quick filters', suggest: 'Suggested for you', spGames: 'Games', spTags: 'Topics', rmRecent: 'Remove “{q}” from history', clearHist: 'Clear search history',
        playedN: 'played {n}×', end: 'All {n} games shown', toTop: 'Back to top', loading: 'Loading more…', more: 'Show more',
        why: { tag: 'topic', alt: 'also known as', ini: 'initials', desc: 'description', cat: 'category', typo: 'close match' },
        play: 'Play', inProg: 'In progress', resLabel: 'Results', of: '{a}/{b} achievements', allIn: 'All {c}'
      }
    };
    function L(k, v) { var s = S[H.en() ? 'en' : 'vi'][k]; if (s == null) s = S.vi[k]; if (s == null) s = k; if (v && typeof s === 'string') for (var x in v) s = s.split('{' + x + '}').join(v[x]); return s; }
    function G() { return H.GAMES(); }
    function rm() { return H.rm(); }

    // ---------- từ khóa phổ biến (game.json ghi không dấu) -> nhãn đẹp ----------
    var TAGS = { 'logic': ['Logic', 'Logic'], 'tri tue': ['Trí tuệ', 'Brainy'], 'phan xa': ['Phản xạ', 'Reflex'], 'chien thuat': ['Chiến thuật', 'Strategy'],
      'the thao': ['Thể thao', 'Sports'], 'co dien': ['Cổ điển', 'Classic'], 'arcade': ['Arcade', 'Arcade'], 'idle': ['Treo máy', 'Idle'], 'vat ly': ['Vật lý', 'Physics'],
      'mot cham': ['Một chạm', 'One-tap'], 'nhap vai': ['Nhập vai', 'RPG'], 'co dan gian': ['Cờ dân gian', 'Folk games'], 'sinh ton': ['Sinh tồn', 'Survival'],
      'me cung': ['Mê cung', 'Maze'], 'vo tan': ['Vô tận', 'Endless'], 'trum': ['Đánh trùm', 'Boss fights'], 'retro': ['Retro', 'Retro'], 'chill': ['Thư thái', 'Chill'],
      'tri nho': ['Trí nhớ', 'Memory'], 'xuc xac': ['Xúc xắc', 'Dice'], 'so': ['Con số', 'Numbers'], 'hang ngay': ['Hằng ngày', 'Daily'], 'ban sung': ['Bắn súng', 'Shooter'], 'vu tru': ['Vũ trụ', 'Space'] };
    function tagName(k) { return TAGS[k] ? TAGS[k][H.en() ? 1 : 0] : k; }
    function durMax(g) { var m = String(g.duration).match(/(\d+)\s*$/); return m ? +m[1] : 99; }
    // độ khó ước lượng (game.json chưa có trường riêng): thư giãn/treo máy/một chạm = dễ; chiến thuật/nhập vai/cờ/đánh trùm/siêu phẩm/ván dài = thử thách
    var EASY = ['chill', 'thu gian', 'idle', 'treo may', 'mot cham', 'tre em'], HARD = ['chien thuat', 'co chien thuat', 'nhap vai', 'trum', 'sinh ton', 'co', 'quan hau', 'gomoku'];
    function diffOf(g) {
      if (g._df) return g._df;
      var kw = g.kw || [], has = function (l) { return l.some(function (k) { return kw.indexOf(k) >= 0; }); };
      var d = g.premium || has(HARD) || durMax(g) >= 30 ? 3 : (g.cat === 'relax' || has(EASY)) ? 1 : 2;
      if (H.idx()) g._df = d;
      return d;
    }
    var NW = null;
    function isNw(g) {
      if (!NW) { NW = {}; G().slice().sort(function (a, b) { return String(b.added).localeCompare(String(a.added)) || b._i - a._i; }).slice(0, 30).forEach(function (x) { NW[x.slug] = 1; }); }
      return !!NW[g.slug];
    }

    // ---------- lọc & sắp xếp ----------
    var C = null; // ảnh chụp dữ liệu người chơi cho một lượt lọc (đọc localStorage một lần)
    function ctx() {
      var st = Core.stats().games || {}, fv = {}; H.favs().forEach(function (s) { fv[s] = 1; });
      C = { st: st, fv: fv };
      return C;
    }
    function pl(g) { var s = C.st[g.slug]; return (s && s.plays) || 0; }
    function last(g) { var s = C.st[g.slug]; return (s && s.last) || 0; }
    var DIFF = { easy: 1, mid: 2, hard: 3 };
    function pass(g, o) {
      o = o || ui;
      if (o.cat !== 'all' && !H.inCat(g, o.cat)) return false;
      if (o.tag && (g.kw || []).indexOf(o.tag) < 0) return false;
      if (o.dur !== 'any') { var d = durMax(g); if ((o.dur === 'short' && d > 3) || (o.dur === 'mid' && (d <= 3 || d > 10)) || (o.dur === 'long' && d <= 10)) return false; }
      if (o.ctl !== 'any' && !g[o.ctl]) return false;
      if (o.ply !== 'any' && (g.players || [1]).indexOf(+o.ply) < 0) return false;
      if (o.diff !== 'any' && diffOf(g) !== DIFF[o.diff]) return false;
      if (o.fav && !C.fv[g.slug]) return false;
      if (o.unp && pl(g)) return false;
      if (o.nw && !isNw(g)) return false;
      return true;
    }
    function progress(g) { var n = g.achN || 0; return n ? H.achGot(g.slug) / n : 0; }
    function filtered() {
      ctx();
      var base = ui.q ? search(ui.q).map(function (r) { return r.g; }) : G().slice();
      var list = base.filter(function (g) { return pass(g); });
      var key = ui.sort;
      if (ui.q && key === 'pop') return list; // đã xếp theo mức khớp
      var pr = {};
      if (key === 'best') list.forEach(function (g) { pr[g.slug] = progress(g) * 10 + (Core.best(g.slug, g.cardMode || '_best') != null ? 1 : 0); });
      list.sort(function (a, b) {
        if (key === 'az') return H.gName(a).localeCompare(H.gName(b), H.en() ? 'en' : 'vi');
        if (key === 'played') return pl(b) - pl(a) || a._i - b._i;
        if (key === 'recent') return last(b) - last(a) || a._i - b._i;
        if (key === 'short') return durMax(a) - durMax(b) || a._i - b._i;
        if (key === 'new') return String(b.added).localeCompare(String(a.added)) || b._i - a._i;
        if (key === 'best') return pr[b.slug] - pr[a.slug] || pl(b) - pl(a) || a._i - b._i;
        return H.popRank(b) - H.popRank(a) || a._i - b._i;
      });
      return list;
    }
    // đếm trước cho từng lựa chọn trong bảng lọc (mỗi lựa chọn hiện số game sẽ còn lại)
    function countWith(k, v) {
      var o = H.assign({}, ui); o[k] = v; var n = 0, base = ui.q ? lastRes.map(function (r) { return r.g; }) : G();
      for (var i = 0; i < base.length; i++) if (pass(base[i], o)) n++;
      return n;
    }
    function activeN() { var n = 0; ['cat', 'tag', 'dur', 'ctl', 'ply', 'diff', 'fav', 'unp', 'nw'].forEach(function (k) { if (ui[k] !== H.DEF_UI[k]) n++; }); return n; }
    function anyFilter() { return activeN() > 0 || !!ui.q; }

    // ---------- tìm kiếm ----------
    var NC = {};
    function nch(c) { var r = NC[c]; if (r == null) r = NC[c] = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase(); return r; }
    function nmap(s) { var o = '', m = []; for (var i = 0; i < s.length; i++) { var c = nch(s[i]); for (var k = 0; k < c.length; k++) { o += c[k]; m.push(i); } } return { s: o, m: m }; }
    function qWords(s) { return Core.normalize(s).split(/[^a-z0-9]+/).filter(Boolean); }
    var NM = {};
    function nm(str) { var r = NM[str]; if (!r) { r = NM[str] = nmap(str); r.w = r.s.split(/[^a-z0-9]+/).filter(Boolean); r.c = r.w.join(''); r.ini = r.w.map(function (w) { return w[0]; }).join(''); } return r; }
    function hit(str, words) {
      if (!str) return null;
      var N = nm(str), s = N.s, rs = [], sc = 0;
      for (var j = 0; j < words.length; j++) {
        var w = words[j], i = -1, k = 0;
        while ((k = s.indexOf(w, k)) >= 0) { if (k === 0 || !/[a-z0-9]/.test(s[k - 1])) { i = k; break; } k++; }
        if (i < 0) { if (w.length < 3 || (i = s.indexOf(w)) < 0) return null; sc += 1; } else sc += i === 0 ? 4 : 3;
        rs.push([N.m[i], N.m[i + w.length - 1] + 1]);
      }
      return { r: rs, q: sc, pre: s.indexOf(words.join(' ')) === 0 };
    }
    function mark(str, h) {
      if (!h) return esc(str);
      var rs = h.r.slice().sort(function (a, b) { return a[0] - b[0]; }), out = '', p = 0;
      rs.forEach(function (r) { if (r[0] < p) return; out += esc(str.slice(p, r[0])) + '<mark>' + esc(str.slice(r[0], r[1])) + '</mark>'; p = r[1]; });
      return out + esc(str.slice(p));
    }
    // khoảng cách sửa (Damerau rút gọn), dừng sớm khi vượt ngưỡng
    function dist(a, b, max) {
      if (Math.abs(a.length - b.length) > max) return max + 1;
      var p2 = null, p = [], i, j;
      for (j = 0; j <= b.length; j++) p[j] = j;
      for (i = 1; i <= a.length; i++) {
        var c = [i], lo = i;
        for (j = 1; j <= b.length; j++) {
          var v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
          if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
          c[j] = v; if (v < lo) lo = v;
        }
        if (lo > max) return max + 1;
        p2 = p; p = c;
      }
      return p[b.length];
    }
    function tol(w) { return w.length >= 7 ? 2 : w.length >= 4 ? 1 : 0; }
    function altName(g) { return H.en() ? g.name : g.name_en; }
    var lastQ = null, lastRes = [];
    function search(qs) {
      var words = qWords(qs); if (!words.length) return [];
      var key = words.join(' ') + '|' + (H.en() ? 1 : 0) + (H.idx() ? 1 : 0);
      if (key === lastQ) return lastRes;
      var out = [], comp = words.join(''), seen = {};
      G().forEach(function (g) {
        var name = H.gName(g), alt = altName(g), h = hit(name, words), ha = !h && hit(alt, words), s = 0, why = null, N = nm(name);
        if (h) s = 100 + h.q * 10 + (h.pre ? 40 : 0);
        else if (ha) { s = 70 + ha.q * 5; why = { t: 'alt', s: alt, h: ha }; }
        else if (words.length === 1 && comp.length >= 2 && comp.length <= 6 && (N.ini.indexOf(comp) === 0 || (alt && nm(alt).ini.indexOf(comp) === 0))) { s = 64; why = { t: 'ini', s: N.ini.indexOf(comp) === 0 ? name : alt }; }
        else if (comp.length >= 4 && (N.c.indexOf(comp) >= 0 || (alt && nm(alt).c.indexOf(comp) >= 0))) s = 60;
        else {
          var kw = (g.kw || []), kh = null, kk = '';
          for (var i = 0; i < kw.length && !kh; i++) { kh = hit(kw[i], words); kk = kw[i]; }
          if (kh) { s = 40 + kh.q; why = { t: 'tag', s: TAGS[kk] ? tagName(kk) : kk, h: TAGS[kk] ? null : kh }; }
          else if ([g.cat].concat(g.cats || []).some(function (c) { var x = I.CATS[c]; return x && hit(x.vi + ' ' + x.en + ' ' + x.sv + ' ' + x.se, words); })) { s = 30; why = { t: 'cat', s: H.catName(g.cat) }; }
          else { var dsc = I.pick(g, 'desc') || g.desc, dh = hit(dsc, words); if (dh) { s = 15; why = { t: 'desc', s: snip(dsc, dh), h: null }; } }
        }
        if (s) { out.push({ g: g, s: s + H.popRank(g), h: h, why: why }); seen[g.slug] = 1; }
      });
      // ít kết quả: thử gõ sai 1–2 chữ cho từng từ của tên (cả tên tiếng Anh)
      if (out.length < 4 && words.some(function (w) { return w.length >= 4; })) {
        G().forEach(function (g) {
          if (seen[g.slug]) return;
          var nw = nm(H.gName(g)).w.concat(altName(g) ? nm(altName(g)).w : []), tot = 0;
          var ok = words.every(function (w) {
            var tl = tol(w), best = 9;
            nw.forEach(function (x) { var d = Math.min(dist(w, x, tl), x.length > w.length ? dist(w, x.slice(0, w.length), tl) : 9); if (d < best) best = d; });
            if (tl === 0) best = nw.some(function (x) { return x.indexOf(w) === 0; }) ? 0 : 9;
            tot += best; return best <= tl;
          });
          if (ok) out.push({ g: g, s: 12 - tot * 2 + H.popRank(g), h: null, why: { t: 'typo', s: H.gName(g) }, typo: 1 });
        });
      }
      out.sort(function (a, b) { return b.s - a.s || a.g._i - b.g._i; });
      lastQ = key; lastRes = out;
      return out;
    }
    function snip(s, h) {
      var a = h.r[0][0], st = Math.max(0, a - 26), en = Math.min(s.length, a + 60);
      return (st ? '…' : '') + s.slice(st, en).trim() + (en < s.length ? '…' : '');
    }
    // "Có phải bạn muốn": tên gần nhất với cả cụm vừa gõ
    function didYou(qs) {
      var c = qWords(qs).join(' '); if (c.length < 3) return [];
      var tl = Math.max(2, Math.round(c.length / 3)), r = [];
      G().forEach(function (g) {
        var n = nm(H.gName(g)).w.join(' '), d = Math.min(dist(c, n, tl), dist(c, n.slice(0, c.length), tl));
        if (d <= tl) r.push({ g: g, d: d });
      });
      return r.sort(function (a, b) { return a.d - b.d || H.popRank(b.g) - H.popRank(a.g); }).slice(0, 3).map(function (x) { return x.g; });
    }
    function tagHits(qs) {
      var words = qWords(qs); if (!words.length) return [];
      return Object.keys(TAGS).filter(function (k) { return hit(k + ' ' + TAGS[k][0] + ' ' + TAGS[k][1], words); }).slice(0, 4);
    }
    function searches() { return Core.get('searches', []) || []; }
    function saveSearch(s) { s = String(s || '').trim(); if (s.length < 2) return; Core.update('searches', function (l) { l = (l || []).filter(function (x) { return x.toLowerCase() !== s.toLowerCase(); }); l.unshift(s); return l.slice(0, 8); }, []); }
    function popular(n, skip) {
      skip = skip || {};
      var day = Core.dayKey();
      return G().filter(function (g) { return g.featured && !skip[g.slug]; }).sort(function (a, b) { return H.popRank(b) - H.popRank(a) || Core.hashStr(a.slug + day) % 97 - Core.hashStr(b.slug + day) % 97; }).slice(0, n);
    }

    // ---------- bảng gợi ý của ô tìm ----------
    var spItems = [], spAct = -1, qTimer = 0;
    function badges(g) {
      return (g.premium ? '<span class="xb xb-p">' + ic('gem') + t('premTag') + '</span>' : H.isNew(g) ? '<span class="xb xb-n">' + t('new') + '</span>' : '') +
        (H.isFav(g.slug) ? '<span class="xb xb-f" title="' + esc(L('fav')) + '">' + ic('heart') + '</span>' : '') +
        (H.hasSave(g.slug) ? '<span class="xb xb-s">' + ic('play') + L('inProg') + '</span>' : '');
    }
    function whyHtml(w) {
      if (!w) return '';
      var lab = L('why')[w.t] || '';
      return '<span class="sp-why">' + (w.t === 'tag' ? ic('tag') : '') + (lab && w.t !== 'tag' ? '<em>' + esc(lab) + '</em> ' : '') + (w.t === 'ini' || w.t === 'typo' ? '' : w.h ? mark(w.s, w.h) : esc(w.s)) + '</span>';
    }
    function spRow(g, o, i) {
      o = o || {};
      return '<a class="sp-g" role="option" id="sp' + i + '" data-k href="#/g/' + g.slug + '" style="--hue:' + H.hueOf(g) + '"><span class="sp-art"><img src="' + H.art(g) + '" alt="" width="72" height="54" loading="lazy" decoding="async"></span>' +
        '<span class="sp-t"><b><span class="nm">' + (o.h ? mark(H.gName(g), o.h) : esc(H.gName(g))) + '</span>' + badges(g) + '</b>' +
        '<small><i class="dot"></i>' + esc(H.catShort(g.cat)) + '<span class="sep"></span>' + ic('clock') + esc(g.duration) + '′<span class="sep"></span>' + ic(H.plIc(g)) + H.plTxt(g) +
        (o.sub ? '<span class="sep"></span>' + esc(o.sub) : '') + '</small>' + (o.why ? whyHtml(o.why) : '') + '</span>' +
        '<span class="sp-go" aria-hidden="true">' + ic('play') + '</span></a>';
    }
    function spHead(txt, extra) { return '<div class="sp-h" role="presentation"><span>' + esc(txt) + '</span>' + (extra || '') + '</div>'; }
    function qfLinks(n) {
      var fv = H.favs().length, items = [['ply=2', 'users', L('p2'), '#a98bff'], ['dur=short', 'clock', L('d3'), '#5cb8ff'], ['nw=1&sort=new', 'flame', L('nw'), '#ff8a3d'], ['unp=1', 'compass', L('unp'), '#45d6a4']];
      if (fv) items.unshift(['fav=1', 'heart', L('fav'), '#ff6b81']);
      return '<div class="sp-chips">' + items.map(function (x) { return '<a class="sp-c cat" role="option" id="sp' + (n.v++) + '" data-k href="#/kham-pha?' + x[0] + '" style="--hue:' + x[3] + '">' + ic(x[1]) + esc(x[2]) + '</a>'; }).join('') + '</div>';
    }
    function spRender() {
      if (!sp) return;
      var v = q.value.trim(), html = '', n = { v: 0 }, pre = false;
      if (!v) {
        var rs = searches(), rc = H.recent().slice(0, 3), seen = {};
        if (rs.length) html += spHead(t('spRecent'), '<button class="sp-x" data-spclear aria-label="' + esc(L('clearHist')) + '" title="' + esc(L('clearHist')) + '">' + ic('x') + '</button>') +
          '<div class="sp-chips">' + rs.map(function (s) { return '<span class="sp-rc"><button class="sp-c" role="option" id="sp' + (n.v++) + '" data-k data-q="' + esc(s) + '">' + ic('history') + esc(s) + '</button><button class="sp-rx" data-sprm="' + esc(s) + '" tabindex="-1" aria-label="' + esc(L('rmRecent', { q: s })) + '">' + ic('x') + '</button></span>'; }).join('') + '</div>';
        html += spHead(L('quick')) + qfLinks(n);
        if (rc.length) { html += spHead(t('spPlayed')) + rc.map(function (s) { seen[s] = 1; return spRow(H.BY[s], { sub: H.ago(H.lastPlayed(s)) }, n.v++); }).join(''); }
        html += spHead(L('suggest')) + popular(3, seen).map(function (g) { return spRow(g, null, n.v++); }).join('');
        html += spHead(t('spCats')) + '<div class="sp-chips">' + Object.keys(I.CATS).map(function (c) { return '<a class="sp-c cat" role="option" id="sp' + (n.v++) + '" data-k href="#/kham-pha?cat=' + c + '" style="--hue:' + H.catHue(c) + '">' + ic(H.catIc(c)) + esc(H.catShort(c)) + '</a>'; }).join('') + '</div>';
      } else {
        var res = search(v), words = qWords(v);
        var cats = Object.keys(I.CATS).filter(function (c) { var x = I.CATS[c]; return hit(x.vi + ' ' + x.en + ' ' + x.sv + ' ' + x.se, words); });
        var tg = H.idx() ? tagHits(v) : [];
        if (!res.length && !cats.length && !tg.length) {
          var dy = didYou(v);
          html += '<div class="sp-none">' + ic('search') + '<span>' + esc(t('spNone', { q: v })) + '</span></div>';
          if (dy.length) html += spHead(L('didYou')) + dy.map(function (g) { return spRow(g, null, n.v++); }).join('');
          else html += spHead(t('spTry')) + popular(3).map(function (g) { return spRow(g, null, n.v++); }).join('');
        } else {
          pre = true;
          if (res.length) html += spHead(L('spGames'), '<span class="sp-n">' + res.length + '</span>') + res.slice(0, 6).map(function (r) { return spRow(r.g, { h: r.h, why: r.why }, n.v++); }).join('');
          if (tg.length || cats.length) {
            html += spHead(L('spTags')) + '<div class="sp-chips">' +
              cats.map(function (c) { return '<a class="sp-c cat" role="option" id="sp' + (n.v++) + '" data-k href="#/kham-pha?cat=' + c + '" style="--hue:' + H.catHue(c) + '">' + ic(H.catIc(c)) + esc(H.catName(c)) + '</a>'; }).join('') +
              tg.map(function (k) { return '<a class="sp-c" role="option" id="sp' + (n.v++) + '" data-k href="#/kham-pha?tag=' + encodeURIComponent(k) + '">' + ic('tag') + esc(tagName(k)) + '</a>'; }).join('') + '</div>';
          }
          if (res.length) html += '<a class="sp-all" role="option" id="sp' + (n.v++) + '" data-k href="#/kham-pha?q=' + encodeURIComponent(v) + '">' + ic('search') + '<span>' + esc(t('spAll', { n: res.length })) + '</span>' + ic('right') + '</a>';
        }
      }
      html += '<div class="sp-foot" role="presentation" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> ' + t('spHint') + '</span><span><kbd>↵</kbd> ' + t('spOpen') + '</span><span><kbd>Esc</kbd> ' + t('spClose') + '</span><span class="grow"></span><span><kbd>/</kbd> ' + esc(t('cmdK')) + '</span></div>';
      sp.innerHTML = html;
      spItems = [].slice.call(sp.querySelectorAll('[data-k]'));
      spAct = -1;
      spSet(pre && spItems.length ? 0 : -1);
    }
    function spSet(i) {
      if (spAct >= 0 && spItems[spAct]) spItems[spAct].removeAttribute('aria-selected');
      spAct = i;
      if (i >= 0 && spItems[i]) { spItems[i].setAttribute('aria-selected', 'true'); q.setAttribute('aria-activedescendant', spItems[i].id); spItems[i].scrollIntoView({ block: 'nearest' }); }
      else q.removeAttribute('aria-activedescendant');
    }
    function onExplore() { return /^#\/kham-pha/.test(location.hash); }
    function spOpen() {
      if (!sp || onExplore() || document.body.classList.contains('in-game')) return;
      spRender(); sp.hidden = false; q.setAttribute('aria-expanded', 'true'); document.body.classList.add('sp-on');
    }
    function spClose() { if (!sp || sp.hidden) return; sp.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); document.body.classList.remove('sp-on'); }
    if (sp) {
      sp.addEventListener('mousedown', function (e) { e.preventDefault(); }); // giữ tiêu điểm ở ô tìm
      sp.addEventListener('mousemove', function (e) { var a = e.target.closest('[data-k]'); if (a) { var i = spItems.indexOf(a); if (i !== spAct) spSet(i); } });
      sp.addEventListener('click', function (e) {
        if (e.target.closest('[data-spclear]')) { Core.set('searches', []); spRender(); q.focus(); return; }
        var r = e.target.closest('[data-sprm]');
        if (r) { var x = r.dataset.sprm; Core.update('searches', function (l) { return (l || []).filter(function (s) { return s !== x; }); }, []); spRender(); q.focus(); return; }
        var b = e.target.closest('[data-q]');
        if (b) { q.value = b.dataset.q; spRender(); q.focus(); return; }
        var a = e.target.closest('a');
        if (a) { saveSearch(q.value); var im = a.querySelector('img'); if (im && /^#\/g\//.test(a.getAttribute('href'))) H.morphFrom(im); spClose(); q.blur(); }
      });
    }
    function onInput() {
      clearTimeout(qTimer);
      if (onExplore()) {
        qTimer = setTimeout(function () { H.sidx(function () { if (!onExplore()) return; ui.q = q.value.trim(); ui.limit = PAGE; refresh(); }); }, 110);
        return;
      }
      if (!H.idx()) H.sidx(function () { if (!sp.hidden) spRender(); });
      if (sp.hidden) spOpen(); else spRender();
    }
    function onKey(e) {
      var k = e.key;
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        if (onExplore()) { if (k === 'ArrowDown') { var a = main.querySelector('#xRes .card, #xRes .xrow'); if (a) { e.preventDefault(); a.focus(); } } return; }
        e.preventDefault(); if (sp.hidden) spOpen();
        var n = spItems.length; if (!n) return;
        spSet(k === 'ArrowDown' ? (spAct + 1) % n : (spAct <= 0 ? n - 1 : spAct - 1));
      } else if (k === 'Enter') {
        e.preventDefault();
        if (onExplore()) { saveSearch(q.value); clearTimeout(qTimer); ui.q = q.value.trim(); refresh(); var c = main.querySelector('#xRes .card, #xRes .xrow'); if (c && ui.q) c.focus(); return; }
        var it = spAct >= 0 && spItems[spAct];
        if (it) it.click();
        else if (q.value.trim()) { saveSearch(q.value); spClose(); location.hash = '#/kham-pha?q=' + encodeURIComponent(q.value.trim()); }
      } else if (k === 'Escape') {
        if (q.value) { q.value = ''; onInput(); } else { spClose(); q.blur(); }
      } else if (k === 'Tab' && !sp.hidden) spClose();
    }

    // ---------- thẻ & hàng kết quả ----------
    function cardHtml(g, k) { return H.card(g).replace('style="', 'style="--d:' + Math.min(k, 11) + ';'); }
    function ctlIcons(g) { return (g.touch ? ic('touch') : '') + (g.keyboard ? ic('keyboard') : '') + (g.gamepad ? ic('pad') : ''); }
    function rowHtml(g, k) {
      var best = Core.best(g.slug, g.cardMode || '_best'), n = g.achN || 0, got = n ? H.achGot(g.slug) : 0, p = pl(g), d = I.pick(g, 'desc') || g.desc || '';
      return '<a class="xrow" href="#/g/' + g.slug + '" data-slug="' + g.slug + '" style="--hue:' + H.hueOf(g) + ';--d:' + Math.min(k, 11) + '">' +
        '<span class="xr-art"><img src="' + H.art(g) + '" alt="" width="320" height="240" loading="lazy" decoding="async"></span>' +
        '<span class="xr-b"><span class="xr-t"><b>' + esc(H.gName(g)) + '</b>' + badges(g) + '</span>' +
        '<span class="xr-d' + (d ? '' : ' sk') + '">' + esc(d) + '</span>' +
        '<span class="xr-m"><span class="c-cat"><i class="dot"></i>' + esc(H.catShort(g.cat)) + '</span><span>' + ic('clock') + esc(g.duration) + '′</span><span>' + ic(H.plIc(g)) + H.plTxt(g) + '</span><span class="xr-ctl">' + ctlIcons(g) + '</span>' +
        (p ? '<span class="xr-pl">' + esc(L('playedN', { n: p })) + '</span>' : '') + '</span></span>' +
        '<span class="xr-s">' + (best != null ? '<span class="xr-best">' + ic('trophy') + esc(H.fmtScore(g, best, g.cardMode)) + '</span>' : '') +
        (n && got ? '<span class="xr-ach"><span class="bar"><i style="width:' + Math.round(got * 100 / n) + '%"></i></span><em>' + got + '/' + n + '</em></span>' : '') + '</span>' +
        '<span class="xr-go" aria-hidden="true">' + ic('play') + '<span>' + L('play') + '</span></span></a>';
    }
    function itemHtml(list, from, to) { var f = ui.view === 'list' ? rowHtml : cardHtml, out = ''; for (var i = from; i < to && i < list.length; i++) out += f(list[i], i - from); return out; }

    // ---------- khung trang ----------
    var R = null, home = false, cur = [], shown = 0, obs = null;
    function catChips() {
      var all = G().length;
      return '<div class="xcats" role="group" aria-label="' + esc(L('fCat')) + '"><button class="xcat" data-xset="cat:all" aria-pressed="' + (ui.cat === 'all') + '" style="--hue:#8f7dff"><span class="xc-ic">' + ic('grid') + '</span><span class="xc-t"><b>' + t('catAll') + '</b><small>' + all + '</small></span></button>' +
        Object.keys(I.CATS).map(function (c) {
          var n = G().filter(function (g) { return H.inCat(g, c); }).length;
          return '<button class="xcat" data-xset="cat:' + c + '" aria-pressed="' + (ui.cat === c) + '" style="--hue:' + H.catHue(c) + '"><span class="xc-ic">' + ic(H.catIc(c)) + '</span><span class="xc-t"><b>' + esc(H.catShort(c)) + '</b><small>' + n + '</small></span></button>';
        }).join('') + '</div>';
    }
    var QT = [['fav', '1', 'heart', 'fav'], ['unp', '1', 'compass', 'unp'], ['nw', '1', 'flame', 'nw'], ['ply', '2', 'users', 'p2'], ['dur', 'short', 'clock', 'd3']];
    function toolsHtml() {
      var n = activeN() - (ui.cat !== 'all' ? 1 : 0);
      var sorts = ['pop', 'new', 'az', 'recent', 'played', 'best', 'short'];
      return '<div class="xtools" id="xTools"><button class="xfbtn" data-xsheet aria-haspopup="dialog">' + ic('sliders') + '<span>' + L('filters') + '</span>' + (n ? '<b class="xn">' + n + '</b>' : '') + '</button>' +
        '<div class="xqt" role="group" aria-label="' + esc(L('quick')) + '">' + QT.map(function (x) { return '<button class="xq" data-xset="' + x[0] + ':' + x[1] + '" data-tog aria-pressed="' + (ui[x[0]] === x[1]) + '">' + ic(x[2]) + esc(L(x[3])) + '</button>'; }).join('') + '</div>' +
        '<label class="xsort">' + ic('sort') + '<span class="sr">' + esc(L('sort')) + '</span><select data-xsort>' + sorts.map(function (s) { return '<option value="' + s + '"' + (ui.sort === s ? ' selected' : '') + '>' + esc(s === 'pop' && ui.q ? L('rel') : L(s)) + '</option>'; }).join('') + '</select>' + ic('right', 'chev') + '</label>' +
        '<div class="xview" role="group" aria-label="' + esc(L('view')) + '"><button data-xview="" aria-pressed="' + (ui.view !== 'list') + '" aria-label="' + esc(L('grid')) + '" title="' + esc(L('grid')) + '">' + ic('grid') + '</button><button data-xview="list" aria-pressed="' + (ui.view === 'list') + '" aria-label="' + esc(L('list')) + '" title="' + esc(L('list')) + '"><svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="2.4"/></svg></button></div></div>';
    }
    function pillLabel(k) {
      var v = ui[k];
      if (k === 'cat') return H.catName(v);
      if (k === 'tag') return '#' + tagName(v);
      if (k === 'dur') return { short: L('dShort'), mid: L('dMid'), long: L('dLong') }[v];
      if (k === 'ctl') return L(v);
      if (k === 'ply') return v === '2' ? L('p2') : L('p1');
      if (k === 'diff') return L(v);
      return L(k);
    }
    function pillsHtml() {
      var ks = ['cat', 'tag', 'ply', 'dur', 'diff', 'ctl', 'fav', 'unp', 'nw'].filter(function (k) { return ui[k] !== H.DEF_UI[k]; });
      if (ui.q) ks.unshift('q');
      if (!ks.length) return '';
      return ks.map(function (k) { var lab = k === 'q' ? '“' + ui.q + '”' : pillLabel(k); return '<button class="xpill" data-xrm="' + k + '" aria-label="' + esc(L('remove', { f: lab })) + '">' + (k === 'q' ? ic('search') : '') + esc(lab) + ic('x') + '</button>'; }).join('') +
        (ks.length > 1 ? '<button class="xpill clr" data-xclear>' + esc(t('clearAll')) + '</button>' : '');
    }
    function headTxt(n) { return ui.q ? t('results', { n: n, q: ui.q }) : ui.cat !== 'all' ? H.catName(ui.cat) : t('allGames'); }
    function heroHtml() {
      var gs = G(), duo = gs.filter(function (g) { return (g.players || []).indexOf(2) >= 0; }).length, pr = gs.filter(function (g) { return g.premium; }).length, fv = H.favs().length;
      return '<header class="xh' + (ui.q ? ' min' : '') + '"><div class="xh-t"><span class="eyebrow">' + ic('compass') + esc(L('eyebrow')) + '</span><h1>' + t('navExplore') + '</h1><p>' + esc(L('sub', { n: gs.length })) + '</p>' +
        '<div class="xh-st"><span><b>' + gs.length + '</b> game</span><span><b>' + Object.keys(I.CATS).length + '</b> ' + esc(L('stCats')) + '</span><span><b>' + duo + '</b> ' + esc(L('stDuo')) + '</span><span><b>' + pr + '</b> ' + esc(L('stPrem')) + '</span>' + (fv ? '<span><b>' + fv + '</b> ' + esc(L('stFav')) + '</span>' : '') + '</div></div>' +
        '<div class="xh-side"><div class="xh-fan" aria-hidden="true">' + fan().map(function (g, i) { return '<span class="xf xf' + i + '" style="--hue:' + H.hueOf(g) + '"><img src="' + H.art(g) + '" alt="" width="320" height="240" decoding="async"></span>'; }).join('') + '</div>' +
        '<button class="btn xh-rnd" data-xrand>' + ic('dice') + '<span><b>' + esc(L('random')) + '</b><small id="xRandN"></small></span></button></div></header>';
    }
    // quạt bìa game trang trí ở đầu trang (đổi theo ngày)
    function fan() {
      var day = Core.dayKey(), gs = G(), pr = gs.filter(function (g) { return g.premium; }), ft = gs.filter(function (g) { return g.featured && !g.premium; });
      var r = function (l, n) { return l.slice().sort(function (a, b) { return Core.hashStr(a.slug + day) % 101 - Core.hashStr(b.slug + day) % 101; }).slice(0, n); };
      var a = r(ft, 4), p = r(pr, 1);
      return [a[0], a[1], p[0], a[2], a[3]].filter(Boolean);
    }
    function shell() {
      return (home ? '<div class="section-head"><span class="hic">' + ic('compass') + '</span><span class="hd-t"><h2>' + t('allGames') + '</h2><span class="sub">' + t('gamesN', { n: G().length }) + '</span></span></div>' : heroHtml()) +
        catChips() + '<div class="xbar' + (home ? '' : ' stick') + '" id="xBar">' + toolsHtml() + '</div>' +
        '<div class="xstat"><h2 id="xH" class="xh2"></h2><span class="xcount" id="xN" role="status" aria-live="polite"></span><div class="xpills" id="xPills"></div></div>' +
        '<div id="xRes"></div><div class="xfoot" id="xFoot"></div>';
    }
    function sync() {
      if (!R) return;
      R.querySelectorAll('[data-xset]').forEach(function (b) { var kv = b.dataset.xset.split(':'); b.setAttribute('aria-pressed', ui[kv[0]] === kv[1]); });
      R.querySelectorAll('[data-xview]').forEach(function (b) { b.setAttribute('aria-pressed', (ui.view || '') === b.dataset.xview); });
      var s = R.querySelector('[data-xsort]'); if (s) { s.value = ui.sort; s.options[0].textContent = ui.q ? L('rel') : L('pop'); }
      var fb = R.querySelector('[data-xsheet]'), n = activeN() - (ui.cat !== 'all' ? 1 : 0), b = fb && fb.querySelector('.xn');
      if (fb) { if (n && !b) fb.insertAdjacentHTML('beforeend', '<b class="xn">' + n + '</b>'); else if (b && n) b.textContent = n; else if (b) b.remove(); }
      var p = R.querySelector('#xPills'); if (p) p.innerHTML = pillsHtml();
    }
    function refresh(keepLimit) {
      if (!R || !R.isConnected) return;
      cur = filtered();
      var res = R.querySelector('#xRes');
      R.querySelector('#xH').textContent = headTxt(cur.length);
      if (home) { var hs = R.querySelector('.section-head .sub'); if (hs) hs.textContent = t('gamesN', { n: cur.length }); }
      var xn = R.querySelector('#xN'); xn.textContent = t('gamesN', { n: cur.length }); xn.hidden = !!ui.q;
      var rn = R.querySelector('#xRandN'); if (rn) rn.textContent = anyFilter() ? L('randomSub') : '';
      sync();
      res.className = 'xres ' + (ui.view === 'list' ? 'xlist' : 'grid') + (rm() ? '' : ' anim');
      if (!cur.length) { res.className = 'xres'; res.innerHTML = emptyHtml(); shown = 0; foot(); if (!home) syncUrl(); if (sheet) sheetBody(); return; }
      shown = Math.min(cur.length, keepLimit ? Math.max(ui.limit || PAGE, PAGE) : PAGE);
      ui.limit = shown;
      res.innerHTML = itemHtml(cur, 0, shown);
      foot();
      if (!home) syncUrl();
      if (sheet) sheetBody();
    }
    function foot() {
      var f = R.querySelector('#xFoot'); if (!f) return;
      if (obs) { obs.disconnect(); obs = null; }
      if (!cur.length) { f.innerHTML = ''; return; }
      if (shown < cur.length) {
        f.innerHTML = '<button class="btn xmore" data-xmore>' + esc(t('showMore', { n: Math.min(PAGE, cur.length - shown) })) + ic('right') + '</button>';
        if (!home && 'IntersectionObserver' in window) {
          obs = new IntersectionObserver(function (es) { if (es[0].isIntersecting) more(); }, { rootMargin: '900px 0px' });
          obs.observe(f); H.setMoreObs(obs);
        }
      } else f.innerHTML = cur.length > 8 ? '<p class="xend">' + ic('check') + esc(L('end', { n: cur.length })) + (home ? '' : ' · <button class="lnk" data-xtop>' + esc(L('toTop')) + '</button>') + '</p>' : '';
    }
    function more() {
      if (shown >= cur.length) return;
      var to = Math.min(cur.length, shown + PAGE), res = R.querySelector('#xRes');
      res.insertAdjacentHTML('beforeend', itemHtml(cur, shown, to));
      shown = ui.limit = to;
      foot();
    }
    function emptyHtml() {
      var dy = ui.q ? didYou(ui.q) : [], ks = ['cat', 'tag', 'ply', 'dur', 'diff', 'ctl', 'fav', 'unp', 'nw'].filter(function (k) { return ui[k] !== H.DEF_UI[k]; });
      var relax = ks.map(function (k) { var o = H.assign({}, ui); o[k] = H.DEF_UI[k]; var n = (ui.q ? lastRes.map(function (r) { return r.g; }) : G()).filter(function (g) { return pass(g, o); }).length; return { k: k, n: n }; }).filter(function (x) { return x.n; });
      return '<div class="xempty"><span class="xe-ic">' + ic('search') + '</span><h3>' + esc(L('noRes')) + '</h3><p>' + esc(L('noResSub')) + '</p>' +
        (dy.length ? '<div class="xe-dy"><span>' + esc(L('didYou')) + '</span>' + dy.map(function (g) { return '<button class="xpill sug" data-xq="' + esc(H.gName(g)) + '">' + esc(H.gName(g)) + '</button>'; }).join('') + '</div>' : '') +
        (relax.length ? '<div class="xe-dy"><span>' + esc(L('relax')) + '</span>' + relax.map(function (x) { return '<button class="xpill" data-xrm="' + x.k + '">' + esc(pillLabel(x.k)) + ' <small>+' + x.n + '</small>' + ic('x') + '</button>'; }).join('') + '</div>' : '') +
        (anyFilter() ? '<button class="btn primary" data-xclear>' + ic('restart') + esc(t('clearAll')) + '</button>' : '') + '</div>' +
        '<div class="xe-pop"><h3 class="eyebrow">' + esc(L('popular')) + '</h3><div class="grid">' + popular(4).map(function (g, i) { return cardHtml(g, i); }).join('') + '</div></div>';
    }
    // trạng thái lọc nằm trên địa chỉ trang: quay lại / chia sẻ link giữ nguyên
    var KEYS = ['cat', 'tag', 'q', 'sort', 'dur', 'ctl', 'ply', 'diff', 'fav', 'unp', 'nw', 'view'];
    function syncUrl() {
      if (!onExplore()) return;
      var p = [];
      KEYS.forEach(function (k) { if (ui[k] && ui[k] !== H.DEF_UI[k]) p.push(k + '=' + encodeURIComponent(ui[k])); });
      var h = '#/kham-pha' + (p.length ? '?' + p.join('&') : '');
      if (h !== location.hash && history.replaceState) { history.replaceState(history.state, '', location.pathname + location.search + h); H.setPrev(h); }
    }
    function readUrl(qs) {
      H.assign(ui, H.DEF_UI); ui.limit = PAGE;
      var hasView = false;
      (qs || '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) { var k = kv.slice(0, i); if (k in H.DEF_UI) try { ui[k] = decodeURIComponent(kv.slice(i + 1)); if (k === 'view') hasView = true; } catch (e) { /* */ } } });
      if (!hasView) ui.view = Core.get('xview', '') || '';
      if (ui.ctl !== 'any' && ['touch', 'keyboard', 'gamepad'].indexOf(ui.ctl) < 0) ui.ctl = 'any';
      if (ui.diff !== 'any' && !DIFF[ui.diff]) ui.diff = 'any';
      if (ui.cat !== 'all' && !I.CATS[ui.cat]) ui.cat = 'all';
    }
    function set(k, v, tog) {
      if (tog && ui[k] === v) v = H.DEF_UI[k];
      ui[k] = v; ui.limit = PAGE;
      if (k === 'view') Core.set('xview', v);
      if ((k === 'diff' || k === 'tag') && !H.idx()) H.sidx(function () { refresh(); });
      refresh();
    }
    function clearAll() { var keep = { sort: ui.sort, view: ui.view }; H.assign(ui, H.DEF_UI); H.assign(ui, keep); ui.limit = PAGE; q.value = ''; refresh(); }
    function surprise() {
      var pool = (cur.length ? cur : G()).filter(function (g) { return !g.premium || cur.length < 6; }), g = pool[Math.floor(Math.random() * pool.length)];
      if (!g) return;
      var b = R.querySelector('[data-xrand]');
      if (rm() || !b) { location.hash = '#/g/' + g.slug; return; }
      b.classList.add('spin'); setTimeout(function () { location.hash = '#/g/' + g.slug; }, 380);
    }
    // điều hướng lưới bằng phím mũi tên
    function gridNav(e) {
      var a = e.target.closest && e.target.closest('#xRes .card, #xRes .xrow'); if (!a) return;
      var k = e.key; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(k) < 0) return;
      var items = [].slice.call(R.querySelectorAll('#xRes .card, #xRes .xrow')), i = items.indexOf(a), j = i;
      var cols = 1, top0 = items[0].offsetTop; while (cols < items.length && items[cols].offsetTop === top0) cols++;
      if (k === 'ArrowLeft') j = i - 1; else if (k === 'ArrowRight') j = i + 1; else if (k === 'ArrowUp') j = i - cols; else j = i + cols;
      if (j < 0) { if (k === 'ArrowUp') { e.preventDefault(); q.focus(); } return; }
      if (j >= items.length) { if (shown < cur.length) { more(); items = [].slice.call(R.querySelectorAll('#xRes .card, #xRes .xrow')); } else return; }
      if (items[j]) { e.preventDefault(); items[j].focus(); }
    }
    function bind(root) {
      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-xset],[data-xview],[data-xsheet],[data-xrm],[data-xclear],[data-xmore],[data-xtop],[data-xrand],[data-xq]');
        if (!b) {
          var a = e.target.closest('a.xrow');
          if (a) { var im = a.querySelector('img'); if (im) H.morphFrom(im); }
          if (ui.q && e.target.closest('a[href^="#/g/"]')) saveSearch(ui.q);
          return;
        }
        if (b.dataset.xset) { var kv = b.dataset.xset.split(':'); set(kv[0], kv[1], b.hasAttribute('data-tog') || kv[0] !== 'cat'); if (kv[0] === 'cat') b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: H.rm() ? 'auto' : 'smooth' }); }
        else if (b.hasAttribute('data-xview')) set('view', b.dataset.xview);
        else if (b.hasAttribute('data-xsheet')) openSheet(b);
        else if (b.dataset.xrm) { if (b.dataset.xrm === 'q') { q.value = ''; ui.q = ''; ui.limit = PAGE; refresh(); } else set(b.dataset.xrm, H.DEF_UI[b.dataset.xrm]); }
        else if (b.hasAttribute('data-xclear')) clearAll();
        else if (b.hasAttribute('data-xmore')) { var n = shown; more(); var it = R.querySelectorAll('#xRes > *')[n]; if (it && e.detail === 0) it.focus(); }
        else if (b.hasAttribute('data-xtop')) { window.scrollTo({ top: 0, behavior: H.rm() ? 'auto' : 'smooth' }); }
        else if (b.hasAttribute('data-xrand')) surprise();
        else if (b.dataset.xq) { q.value = b.dataset.xq; ui.q = b.dataset.xq; ui.limit = PAGE; refresh(); }
      });
      root.addEventListener('change', function (e) { var s = e.target.closest('[data-xsort]'); if (s) set('sort', s.value); });
      root.addEventListener('keydown', gridNav);
    }

    // ---------- bảng lọc: tấm trượt từ dưới (điện thoại) / ngăn kéo bên phải (máy tính) ----------
    var sheet = null, sheetFrom = null;
    function opt(k, v, label, icn, hue) {
      var on = ui[k] === v, n = on ? cur.length : countWith(k, v);
      return '<button class="xo" data-xs="' + k + ':' + v + '" aria-pressed="' + on + '"' + (!n && !on ? ' data-zero' : '') + (hue ? ' style="--hue:' + hue + '"' : '') + '>' + (icn ? ic(icn) : '') + '<span>' + esc(label) + '</span><small>' + n + '</small></button>';
    }
    function group(title, inner, note) { return '<fieldset class="xg"><legend>' + esc(title) + '</legend>' + (note ? '<p class="xg-n">' + esc(note) + '</p>' : '') + '<div class="xos">' + inner + '</div></fieldset>'; }
    function sheetBody() {
      if (!sheet) return;
      ctx();
      var body = sheet.querySelector('.xs-b'), y = body.scrollTop;
      var sorts = ['pop', 'new', 'az', 'recent', 'played', 'best', 'short'];
      var h = '<fieldset class="xg"><legend>' + esc(L('sort')) + '</legend><div class="xos">' + sorts.map(function (s) { return '<button class="xo" data-xs="sort:' + s + '" aria-pressed="' + (ui.sort === s) + '"><span>' + esc(s === 'pop' && ui.q ? L('rel') : L(s)) + '</span></button>'; }).join('') + '</div></fieldset>';
      h += group(L('fCol'), opt('fav', '1', L('fav'), 'heart', '#ff6b81') + opt('unp', '1', L('unp'), 'compass', '#45d6a4') + opt('nw', '1', L('nw'), 'flame', '#ff8a3d'));
      h += group(L('fCat'), opt('cat', 'all', t('catAll'), 'grid') + Object.keys(I.CATS).map(function (c) { return opt('cat', c, H.catName(c), H.catIc(c), H.catHue(c)); }).join(''));
      h += group(L('fPly'), opt('ply', 'any', L('any')) + opt('ply', '1', L('p1'), 'user') + opt('ply', '2', L('p2'), 'users'));
      h += group(L('fDur'), opt('dur', 'any', L('any')) + opt('dur', 'short', L('dShort'), 'bolt') + opt('dur', 'mid', L('dMid'), 'clock') + opt('dur', 'long', L('dLong'), 'history'));
      h += group(L('fDiff'), opt('diff', 'any', L('any')) + opt('diff', 'easy', L('easy'), 'leaf', '#8fd65c') + opt('diff', 'mid', L('mid'), 'target', '#ffc95c') + opt('diff', 'hard', L('hard'), 'flame', '#ff6b5e'), L('diffNote'));
      h += group(L('fCtl'), opt('ctl', 'any', L('any')) + opt('ctl', 'touch', L('touch'), 'touch') + opt('ctl', 'keyboard', L('keyboard'), 'keyboard') + opt('ctl', 'gamepad', L('gamepad'), 'pad'));
      if (H.idx()) h += group(L('fTags'), Object.keys(TAGS).map(function (k) { return opt('tag', k, tagName(k)); }).join(''));
      body.innerHTML = h; body.scrollTop = y;
      var go = sheet.querySelector('[data-xgo]'); go.textContent = cur.length ? L('showN', { n: cur.length }) : L('show0');
      var rs = sheet.querySelector('[data-xreset]'); rs.disabled = !activeN() && ui.sort === 'pop';
    }
    function openSheet(from) {
      if (sheet) return;
      sheetFrom = from;
      if (!H.idx()) H.sidx(function () { sheetBody(); });
      var d = document.createElement('div'); d.className = 'xsw'; d.id = 'xSheet';
      d.innerHTML = '<div class="xs-back" data-xclose></div><div class="xs" role="dialog" aria-modal="true" aria-labelledby="xsT" tabindex="-1"><div class="xs-grab" aria-hidden="true"></div>' +
        '<div class="xs-h"><h2 id="xsT">' + ic('sliders') + esc(L('filters')) + '</h2><button class="lnk" data-xreset>' + esc(L('reset')) + '</button><button class="icon-btn" data-xclose aria-label="' + esc(L('close')) + '">' + ic('x') + '</button></div>' +
        '<div class="xs-b"></div><div class="xs-f"><button class="btn primary lg" data-xgo data-xclose></button></div></div>';
      document.body.appendChild(d); sheet = d;
      document.body.classList.add('xs-on');
      sheetBody();
      requestAnimationFrame(function () { d.classList.add('on'); var x = d.querySelector('.xs'); x.focus({ preventScroll: true }); });
      d.addEventListener('click', function (e) {
        if (e.target.closest('[data-xclose]')) return closeSheet();
        if (e.target.closest('[data-xreset]')) { var v = ui.view; H.assign(ui, H.DEF_UI); ui.q = q.value.trim() && onExplore() ? ui.q : ''; ui.view = v; refresh(); return; }
        var b = e.target.closest('[data-xs]'); if (!b) return;
        var kv = b.dataset.xs.split(':'), multi = ['fav', 'unp', 'nw', 'tag'].indexOf(kv[0]) >= 0;
        set(kv[0], kv[1], multi);
        var nb = sheet && sheet.querySelector('[data-xs="' + b.dataset.xs + '"]'); if (nb) nb.focus({ preventScroll: true });
      });
      d.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.stopPropagation(); closeSheet(); return; }
        if (e.key !== 'Tab') return;
        var f = [].slice.call(d.querySelectorAll('button:not([disabled])')); if (!f.length) return;
        var a = document.activeElement, i = f.indexOf(a);
        if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      });
      // vuốt xuống ở tay nắm / tiêu đề để đóng (điện thoại)
      var x = d.querySelector('.xs'), y0 = null, dy = 0;
      x.addEventListener('touchstart', function (e) { if (!e.target.closest('.xs-grab, .xs-h')) return; y0 = e.touches[0].clientY; dy = 0; x.style.transition = 'none'; }, { passive: true });
      x.addEventListener('touchmove', function (e) { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); x.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
      x.addEventListener('touchend', function () { if (y0 == null) return; y0 = null; x.style.transition = ''; x.style.transform = ''; if (dy > 90) closeSheet(); });
      window.addEventListener('hashchange', closeSheetNow);
    }
    function closeSheetNow() { window.removeEventListener('hashchange', closeSheetNow); if (!sheet) return; sheet.remove(); sheet = null; document.body.classList.remove('xs-on'); }
    function closeSheet() {
      if (!sheet) return;
      var d = sheet; window.removeEventListener('hashchange', closeSheetNow);
      sheet = null; d.classList.remove('on'); document.body.classList.remove('xs-on');
      setTimeout(function () { d.remove(); }, rm() ? 0 : 320);
      if (sheetFrom && sheetFrom.isConnected) sheetFrom.focus({ preventScroll: true });
      else { var fb = R && R.querySelector('[data-xsheet]'); if (fb) fb.focus({ preventScroll: true }); }
    }

    // ---------- vẽ trang ----------
    function render(qs) {
      readUrl(qs);
      if (q.value.trim() !== ui.q) q.value = ui.q;
      home = false; closeSheetNow();
      main.innerHTML = '<div class="wrap view xpv" id="xRoot">' + shell() + '</div>';
      R = main.querySelector('#xRoot'); bind(R);
      if (!H.idx() && (ui.q || ui.tag || ui.diff !== 'any' || ui.view === 'list')) { R.querySelector('#xRes').innerHTML = '<div class="x-sk">' + new Array(13).join('<i></i>') + '</div>'; H.sidx(function () { if (R && R.isConnected) refresh(); }); }
      else { refresh(); if (!H.idx()) H.sidx(function () { NW = null; }); }
    }
    function mount(el) {
      home = true; R = el; el.removeAttribute('data-xmount'); el.classList.add('xhome');
      ui.view = Core.get('xview', '') || '';
      el.innerHTML = shell(); bind(el);
      refresh();
    }
    return { render: render, mount: mount, refresh: function () { refresh(true); }, spOpen: spOpen, spClose: spClose, onInput: onInput, onKey: onKey, search: search };
  };
})();
