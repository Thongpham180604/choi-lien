/* GameGame – chơi online mỗi người một máy (Hub.net). Chỉ tải khi cần (hub.js nạp file này lúc game gọi Hub.net.lobby()
   hoặc khi mở link mời ?room=MÃ). Máy chủ mai mối: POST /.netlify/functions/net (netlify/lib/signal.mjs) chỉ để hai máy
   tìm nhau; sau đó nước đi đi thẳng giữa các máy bằng WebRTC DataChannel (tin cậy, đúng thứ tự). Không TURN: mạng chặn
   kết nối trực tiếp thì báo rõ để người chơi đổi mạng.
   Hình sao: chủ phòng (ghế 0) nối với từng khách; tin của khách đi qua chủ phòng tới các khách khác.
   ?netmock=1: thay máy chủ bằng localStorage và WebRTC bằng BroadcastChannel (các thẻ cùng trình duyệt) – cùng luồng, cùng sự kiện. */
(function (root) {
  'use strict';
  var STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
  var API = '/.netlify/functions/net';
  var HB_EVERY = 2000, HB_DEAD = 6500, BACK_WIN = 20000, CONNECT_WAIT = 15000;
  var RTC_WAIT = 5500;   // nối trực tiếp chưa xong sau ngần này giây (kể từ khi chủ phòng trả lời) → chuyển sang chuyển tiếp qua máy chủ
  // [w39] chuyển tiếp qua máy chủ: mỗi lượt gọi 'x' vừa gửi vừa nhận; tối đa 3 lượt cùng lúc, cách nhau ≥ RELAY_GAP ms
  // (≈ 8 lượt/giây/máy khi đang có tin – đủ cho game hành động, không vượt giới hạn tần suất); hộp thư trống thì máy chủ chờ thư mới tới RELAY_WAIT ms
  var RELAY_PAR = 3, RELAY_GAP = 110, RELAY_WAIT = 1200, RELAY_DEAD = 10000, RELAY_BACK = 22000, RELAY_BATCH = 40000;
  var OFFER_AGAIN = 6000; // [w39] chủ phòng chưa trả lời lời mời sau ngần này → gửi lại CHÍNH lời mời đó (không tạo đường nối mới)
  var CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  // ---- [w24] gửi có đích (thuần, có kiểm thử: tests/net-route.test.js) ----
  // to: undefined/null → cả phòng; số ghế → một người; mảng ghế → vài người. Trả null (cả phòng) hoặc mảng ghế hợp lệ.
  function normTo(to) {
    if (to == null) return null;
    var a = Array.isArray(to) ? to : [to], out = [];
    for (var i = 0; i < a.length; i++) { var v = a[i]; if (typeof v === 'number' && v >= 0 && v < 64 && Math.floor(v) === v && out.indexOf(v) < 0) out.push(v); }
    return out;
  }
  // ghế trong trận → mã khách (sid) của chủ phòng, bỏ người gửi (exceptSid); ghế 0 là chính chủ phòng nên không có sid
  function hostTargets(seats, map, exceptSid) {
    var out = [];
    for (var sid in map) { var n = +sid; if (n !== 0 && n !== exceptSid && seats.indexOf(map[sid]) >= 0) out.push(n); }
    return out;
  }
  // chủ phòng nhận tin 'm' của khách fromSid với đích t (m.t): giao cho chính mình không (self), chuyển tiếp cho khách nào (sids)
  // t vắng (máy khách cũ) → như trước: chủ phòng nhận + chuyển cho mọi khách khác
  function hostRoute(t, fromSid, map) {
    var seats = normTo(t);
    if (seats == null) { var all = []; for (var sid in map) { var n = +sid; if (n !== 0 && n !== fromSid) all.push(n); } return { self: true, sids: all }; }
    return { self: seats.indexOf(0) >= 0, sids: hostTargets(seats, map, fromSid) };
  }

  root.HubNetImpl = function (H) {
    var t = H.t, esc = H.esc, doc = root.document, mock = !!H.mock;
    var IC = {
      globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      enter: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="m14.5 16.5 4.5-4.5-4.5-4.5"/><path d="M19 12H8.5"/>',
      shield: '<path d="M12 3 5 6v5.5c0 4.3 3 7.9 7 9.5 4-1.6 7-5.2 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
      copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
      wifi: '<path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M5.8 12.6a9 9 0 0 1 12.4 0"/><path d="M9.2 16.1a4 4 0 0 1 5.6 0"/><circle class="f" cx="12" cy="19.3" r="1.3"/><path d="M3 3l18 18"/>'
    };
    for (var ik in IC) if (!H.icons[ik]) H.icons[ik] = IC[ik];
    var S = null;            // phiên phòng hiện tại (nội bộ)
    var room = null;         // đối tượng Room đưa cho game
    var ui = null;           // lớp phủ sảnh chờ
    var waiters = [];        // các lời gọi lobby() đang chờ
    var lobbyOpts = { min: 2, max: 2 };
    var viaInvite = false;   // phiên hiện tại đến từ link mời ?room=

    function now() { return Date.now(); }
    function rid() { return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6); }
    function myName() { var n = (H.Core.settings().name || '').trim(); return n || t('Người chơi', 'Player'); }
    function cleanCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').split('').filter(function (c) { return CODE_CH.indexOf(c) >= 0; }).join('').slice(0, 6); }

    // ================= Máy chủ mai mối =================
    function call(body, keep) {
      if (mock) return Promise.resolve().then(function () { return mockApi(body); });
      // [w39] lượt gọi treo (mạng di động chập chờn) không được giữ vòng hỏi máy chủ mãi: bỏ sau 12 giây
      var ac = root.AbortController ? new AbortController() : null, tm = ac ? setTimeout(function () { try { ac.abort(); } catch (e) { /* */ } }, 12000) : 0;
      return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', credentials: 'omit', keepalive: !!keep, signal: ac ? ac.signal : undefined })
        .then(function (r) { if (r.status === 404) return { err: 'noserver' }; return r.json().catch(function () { return { err: 'server' }; }); })
        .catch(function () { return { err: navigator.onLine === false ? 'offline' : 'net' }; })
        .then(function (r) { clearTimeout(tm); return r; });
    }
    // Bản giả trong localStorage (cùng hành vi với netlify/lib/signal.mjs, chỉ để thử trên một trình duyệt)
    function mockApi(b) {
      var P = 'hubnetmock:', ls = root.localStorage;
      function rd(k) { try { return JSON.parse(ls.getItem(P + k)); } catch (e) { return null; } }
      function wr(k, v) { if (v == null) ls.removeItem(P + k); else ls.setItem(P + k, JSON.stringify(v)); }
      function tok() { return (rid() + rid() + rid() + rid()).replace(/[^a-f0-9]/g, '').concat('00000000000000000000000000000000').slice(0, 32); }
      function pub(r) { return { names: r.seats.map(function (s) { return s ? s.name : null; }), on: r.seats.map(function (s) { return !!s; }), started: !!r.started }; }
      var code = String(b.code || '').toUpperCase(), r = code ? rd('r:' + code) : null, i;
      if (r && r.exp < now()) { wr('r:' + code, null); r = null; }
      if (b.a === 'create') {
        var max = Math.max(2, Math.min(8, b.max | 0 || 2)), c = '';
        for (i = 0; i < 6; i++) c += CODE_CH[Math.floor(Math.random() * CODE_CH.length)];
        var tk = tok(), nr = { slug: b.slug, max: max, min: Math.max(2, Math.min(max, b.min | 0 || 2)), mode: b.mode || '', exp: now() + 7200000, started: false, seats: [{ tok: tk, name: String(b.name || '').slice(0, 16) }] };
        for (i = 1; i < max; i++) nr.seats.push(null);
        wr('r:' + c, nr); return { code: c, tok: tk, seat: 0, exp: nr.exp };
      }
      if (!r) return { err: 'nf' };
      var me = -1; for (i = 0; i < r.seats.length; i++) if (r.seats[i] && b.tok && r.seats[i].tok === b.tok) me = i;
      var gone = b.tok && (r.gone || []).indexOf(b.tok) >= 0;
      if (b.a === 'join') {
        if (me < 0 && gone) return { err: 'gone' };
        if (me < 0) {
          if (r.started) return { err: 'started' };
          for (i = 1; i < r.max; i++) if (!r.seats[i]) { me = i; break; }
          if (me < 0) return { err: 'full' };
          r.seats[me] = { tok: tok(), name: String(b.name || '').slice(0, 16) };
        } else if (b.name) r.seats[me].name = String(b.name).slice(0, 16);
        wr('r:' + code, r);
        var o = pub(r); o.seat = me; o.tok = r.seats[me].tok; o.slug = r.slug; o.max = r.max; o.min = r.min; o.mode = r.mode; o.exp = r.exp; return o;
      }
      if (me < 0) return { err: gone ? 'gone' : 'auth' };
      if (b.a === 'send') {
        var to = b.to | 0; if (to === me || !r.seats[to] || (me !== 0 && to !== 0)) return { err: 'bad' };
        var bx = rd('m:' + code + ':' + to) || []; bx.push({ f: me, d: b.d }); wr('m:' + code + ':' + to, bx); return { ok: 1 };
      }
      if (b.a === 'poll') { var msgs = rd('m:' + code + ':' + me) || []; wr('m:' + code + ':' + me, null); var p = pub(r); p.msgs = msgs; return p; }
      if (b.a === 'start') { if (me) return { err: 'auth' }; r.started = true; wr('r:' + code, r); return { ok: 1 }; }
      if (b.a === 'leave') {
        if (me === 0 && b.seat == null) { for (i = 0; i < r.max; i++) wr('m:' + code + ':' + i, null); wr('r:' + code, null); return { ok: 1 }; }
        var s = me === 0 ? b.seat | 0 : me;
        if (s > 0 && r.seats[s]) { if (r.started) (r.gone = r.gone || []).push(r.seats[s].tok); r.seats[s] = null; wr('m:' + code + ':' + s, null); wr('r:' + code, r); }
        return { ok: 1 };
      }
      return { err: 'bad' };
    }

    // ================= Đường nối giữa hai máy =================
    // link: { offer() → desc, answer(desc) → desc, accept(desc), send(str), close(), onopen, onmsg(str), onclose, failed }
    function waitIce(pc, ms) {
      return new Promise(function (res) {
        if (pc.iceGatheringState === 'complete') return res();
        var done = false, tm = setTimeout(fin, ms), soon = 0;
        function fin() { if (done) return; done = true; clearTimeout(tm); clearTimeout(soon); res(); }
        pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') fin(); });
        // [w39] đã có địa chỉ công khai (srflx) hoặc TURN → chờ thêm chút cho đủ rồi gửi luôn (một máy chủ STUN không trả lời không làm chậm 3 giây)
        pc.addEventListener('icecandidate', function (e) { if (!e.candidate) return fin(); if (!soon && / typ (srflx|relay)/.test(e.candidate.candidate || '')) soon = setTimeout(fin, 350); });
      });
    }
    function rtcLink() {
      var L = { open: false, closed: false }, pc = new RTCPeerConnection({ iceServers: (S && S.ice) || STUN }), dc = null;
      function bindDc(ch) {
        dc = ch;
        ch.onopen = function () { if (L.closed) return; L.open = true; if (L.onopen) L.onopen(); };
        ch.onmessage = function (e) { if (L.onmsg && typeof e.data === 'string') L.onmsg(e.data); };
        ch.onclose = function () { gone(); };
      }
      function gone() { if (L.closed) return; L.closed = true; L.open = false; try { pc.close(); } catch (e) { /* */ } if (L.onclose) L.onclose(); }
      pc.addEventListener('connectionstatechange', function () { if (pc.connectionState === 'failed') { L.failed = true; gone(); } });
      pc.addEventListener('iceconnectionstatechange', function () { if (pc.iceConnectionState === 'failed') { L.failed = true; gone(); } });
      pc.ondatachannel = function (e) { bindDc(e.channel); };
      function local() { return waitIce(pc, 2500).then(function () { var d = pc.localDescription; return { type: d.type, sdp: d.sdp }; }); }
      L.offer = function () { bindDc(pc.createDataChannel('hub', { ordered: true })); return pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(local); };
      L.answer = function (d) { return pc.setRemoteDescription(d).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); }).then(local); };
      L.accept = function (d) { return pc.setRemoteDescription(d); };
      L.send = function (s) { if (dc && dc.readyState === 'open') { try { dc.send(s); return true; } catch (e) { /* */ } } return false; };
      L.close = function (silent) { if (silent) L.onclose = null; try { if (dc) dc.close(); } catch (e) { /* */ } gone(); };
      L.kill = function () { L.onclose = null; L.closed = true; L.open = false; try { pc.close(); } catch (e) { /* */ } }; // ngắt không báo (thử mất mạng)
      return L;
    }
    function mockLink() {
      var L = { open: false, closed: false }, ch = null, id = '', side = '';
      function start(i, sd) {
        id = i; side = sd; ch = new BroadcastChannel('hubnet-link-' + id);
        ch.onmessage = function (e) {
          var m = e.data; if (!m || m.from === side || L.closed) return;
          if (m.h === 'hi') { if (!L.open) { L.open = true; if (side === 'g') ch.postMessage({ h: 'hi', from: side }); if (L.onopen) L.onopen(); } }
          else if (m.h === 'm') { if (L.open && L.onmsg) L.onmsg(m.s); }
          else if (m.h === 'bye') gone();
        };
      }
      function gone() { if (L.closed) return; L.closed = true; L.open = false; try { ch.close(); } catch (e) { /* */ } if (L.onclose) L.onclose(); }
      L.offer = function () { start(rid(), 'g'); return Promise.resolve({ type: 'offer', mock: id }); };
      L.answer = function (d) { start(d.mock, 'h'); setTimeout(function () { if (!L.closed) ch.postMessage({ h: 'hi', from: 'h' }); }, 30); return Promise.resolve({ type: 'answer', mock: id }); };
      L.accept = function () { return Promise.resolve(); };
      L.send = function (s) { if (!L.open) return false; ch.postMessage({ h: 'm', from: side, s: s }); return true; };
      L.close = function (silent) { if (silent) L.onclose = null; if (ch && !L.closed) try { ch.postMessage({ h: 'bye', from: side }); } catch (e) { /* */ } gone(); };
      L.kill = function () { L.onclose = null; L.closed = true; L.open = false; try { ch.close(); } catch (e) { /* */ } };
      return L;
    }
    // Chuyển tiếp qua máy chủ (khi mạng chặn nối trực tiếp, ví dụ 4G nhà mạng, Wi-Fi công ty): tin đi qua hộp thư của
    // máy chủ mai mối. [w39] Mọi đường chuyển tiếp của phiên dùng chung một vòng gọi 'x' (pump) – gói có số thứ tự q:
    // bên nhận bỏ gói trùng, xếp lại gói đến lệch thứ tự (hai lượt gọi chạy song song), nên vẫn tin cậy + đúng thứ tự.
    function relayLink(to, lid) {
      var L = { open: false, closed: false, relay: true, lid: lid, to: to, q: [], qb: 0, retry: [], oseq: 0, rin: 0, hold: {}, holdAt: 0 };
      L.openNow = function () { if (L.open || L.closed) return; L.open = true; if (L.onopen) L.onopen(); };
      // gói d = {q, b:[chuỗi…]} (máy cũ không có q → giao ngay)
      L.recv = function (d) {
        if (L.closed || !d || !d.b || !d.b.length) return;
        if (!L.open) L.openNow(); // gói chuyển tiếp đúng mã đường nối = bên kia đã nhận lời (lời 'relayok' có thể đến sau)
        if (typeof d.q !== 'number') return give(d.b);
        if (d.q <= L.rin || L.hold[d.q]) return; // trùng
        L.hold[d.q] = d.b; if (!L.holdAt) L.holdAt = now();
        drain();
      };
      function drain() {
        while (L.hold[L.rin + 1]) { var b = L.hold[L.rin + 1]; delete L.hold[++L.rin]; give(b); if (L.closed) return; }
        var left = false; for (var k in L.hold) { left = true; break; }
        if (!left) { L.holdAt = 0; return; }
        if (now() - L.holdAt > 15000) { var mn = Infinity; for (var k2 in L.hold) mn = Math.min(mn, +k2); L.rin = mn - 1; L.holdAt = now(); drain(); } // bên gửi luôn gửi lại gói hỏng → chỉ bỏ qua khi thiếu quá 15 giây (an toàn)
      }
      L.tickHold = function () { if (L.holdAt) drain(); };
      function give(b) { for (var i = 0; i < b.length; i++) if (typeof b[i] === 'string' && L.onmsg && !L.closed) L.onmsg(b[i]); }
      // lấy một gói để gửi (gói gửi hỏng trước, rồi tin mới gộp tới RELAY_BATCH byte)
      L.take = function () {
        if (L.retry.length) return L.retry.shift();
        if (!L.q.length) return null;
        var b = [], n = 0;
        while (L.q.length && (!b.length || n + L.q[0].length < RELAY_BATCH)) { n += L.q[0].length; b.push(L.q.shift()); }
        L.qb -= n; if (L.qb < 0 || !L.q.length) L.qb = Math.max(0, L.qb);
        return { type: 'rl', lid: lid, q: ++L.oseq, b: b };
      };
      L.backlog = function () { return L.qb + L.retry.length * 1000; };
      L.send = function (str) { if (!L.open || L.closed) return false; L.q.push(str); L.qb += str.length; pumpSoon(); return true; };
      L.close = function (silent) { if (silent) L.onclose = null; if (L.closed) return; L.closed = true; L.open = false; L.q = []; L.retry = []; if (L.onclose) L.onclose(); };
      L.kill = function () { L.onclose = null; L.closed = true; L.open = false; L.q = []; L.retry = []; };
      L.offer = L.answer = L.accept = function () { return Promise.resolve(null); };
      return L;
    }
    function flushNow(keep) {
      if (!S || mock) return Promise.resolve();
      var out = []; relayLinks().forEach(function (L) { var b; while (out.length < 8 && (b = L.take())) out.push({ to: L.to, d: b }); });
      if (!out.length) return Promise.resolve();
      var s = S, body = { a: 'x', code: s.code, tok: s.tok, out: out };
      return call(body, keep).then(function (r) { if (!keep && r && (r.err === 'net' || r.err === 'server')) return call(body); }); // lỗi tạm: thử lại một lần
    }
    function relayLinks() { var a = []; if (!S) return a; for (var k in S.peers) { var p = S.peers[k]; if (p.link && p.link.relay && !p.link.closed) a.push(p.link); } return a; }
    // ---- [w39] vòng chuyển tiếp: gửi + nhận trong một lượt gọi ----
    var pumpT = 0;
    function pumpSoon() { if (!pumpT) pumpT = setTimeout(function () { pumpT = 0; pump(); }, 0); }
    function pump() {
      var s = S; if (!s || s.ended || mock) return;
      var links = relayLinks(); if (!links.length) return;
      var t = now(), out = [], sent = [];
      if (s.xIn >= RELAY_PAR) return;
      if (t - (s.xAt || 0) < RELAY_GAP) { if (!s.xT) s.xT = setTimeout(function () { s.xT = 0; pump(); }, RELAY_GAP - (t - s.xAt) + 2); return; }
      if (s.offUntil && t < s.offUntil) { if (!s.xT) s.xT = setTimeout(function () { s.xT = 0; pump(); }, s.offUntil - t); return; }
      if (s.xWait && t < s.xWait) { if (!s.xT) s.xT = setTimeout(function () { s.xT = 0; pump(); }, s.xWait - t); return; }
      for (var i = 0; i < links.length; i++) { var L = links[i]; if (!L.open) continue; var b = L.take(); if (b) { out.push({ to: L.to, d: b }); sent.push([L, b]); } }
      if (!out.length && s.xIn) return; // đã có lượt đang chạy (lượt đó cũng nhận thư)
      s.xIn++; s.xAt = t;
      var acks = s.ackQ.splice(0, 120);
      var body = { a: 'x', code: s.code, tok: s.tok, out: out };
      if (acks.length) body.ack = acks; // thư đã nhận → máy chủ xoá (thư chỉ bị xoá khi chắc chắn đã tới)
      if (!out.length) body.w = RELAY_WAIT;
      call(body).then(function (r) {
        s.xIn--;
        if (S !== s || s.ended) return;
        if (!r || r.err || r.werr) {
          // gửi chưa chắc tới: trả gói về đầu hàng đợi, gửi lại đúng gói đó (bên nhận bỏ gói trùng)
          for (var j = sent.length - 1; j >= 0; j--) if (!sent[j][0].closed) sent[j][0].retry.unshift(sent[j][1]);
          if (!r || r.err) s.ackQ = acks.concat(s.ackQ);
          if (r && (r.err === 'nf' || r.err === 'gone' || r.err === 'auth')) return roomGone(r.err);
          s.xFail = (s.xFail || 0) + 1; s.xWait = now() + Math.min(2000, 150 * Math.pow(1.6, s.xFail));
        } else { s.xFail = 0; s.xWait = 0; s.srvOk = now(); }
        if (r && !r.err) gotSrv(r, true);
        pump();
      });
      // còn tin chờ gửi → lượt thứ hai song song
      if (s.xIn < RELAY_PAR) for (var m = 0; m < links.length; m++) if (links[m].q.length || links[m].retry.length) { pumpSoon(); break; }
    }
    // thư từ máy chủ (poll hoặc x): bỏ thư trùng theo mã k
    function gotSrv(r, needAck) {
      var s = S; if (!s) return;
      if (r.names) for (var i = 0; i < r.names.length; i++) if (r.names[i]) s.names[i] = r.names[i];
      if (s.isHost && r.on) {
        // khách không còn ghế trên máy chủ → bỏ khỏi danh sách (trước khi bắt đầu) / báo rời (đang chơi, lời chào cuối không tới).
        // [w39] máy chủ có thể trả danh sách ghế cũ vài giây (bản nhớ tạm của lượt gọi 'x') → chỉ tin khi vắng liên tục > 5 giây
        for (var k in s.peers) {
          var pk = s.peers[k];
          if (r.on[k]) { pk.offSrv = 0; continue; }
          if (!pk.offSrv) pk.offSrv = now();
          if (now() - pk.offSrv < 5000) continue;
          if (!s.started) { pk.link && pk.link.close(true); delete s.peers[k]; }
          else if (pk.link && pk.link.relay) onLinkMsg(pk, { k: 'bye' });
        }
        s.onSrv = r.on;
      }
      (r.msgs || []).forEach(function (m) {
        if (m.k && needAck) s.ackQ.push(m.k); // nhận lại thư cũ (lần trước mất câu trả lời / chưa kịp ack) → vẫn ack lại
        if (m.k) { if (s.seen[m.k]) return; s.seen[m.k] = 1; s.seenQ.push(m.k); if (s.seenQ.length > 1500) delete s.seen[s.seenQ.shift()]; }
        if (S === s && !s.ended) onSignal(m.f, m.d);
      });
      renderLobby();
    }
    function forceRelay() { try { return root.localStorage.getItem('hubnet:relay') === '1' || /[?&#]netrelay=1/.test(root.location.href) || /[?&#]netrelay=1/.test(root.parent.location.href); } catch (e) { return false; } }
    function anyRelay() { if (!S) return false; for (var k in S.peers) { var p = S.peers[k]; if (p.link && p.link.relay && !p.link.closed) return true; } return false; }
    // khách: đổi đường nối với chủ phòng sang chuyển tiếp
    function goRelay(p) {
      if (!S || S.isHost || p.relayAsk) return;
      p.relayAsk = now(); p.useRelay = true; // [w39] lần sau nối lại đi thẳng đường máy chủ (mạng này chặn nối trực tiếp)
      var lid = (p.link && p.link.relay && p.lid) || rid();
      if (p.link && !p.link.relay) p.link.close(true);
      var L = p.link = relayLink(0, lid); p.lid = lid; p.openBy = 0;
      bindLink(p, L);
      setStatus(t('Mạng chặn nối trực tiếp – đang nối qua máy chủ…', 'Direct link blocked – connecting through the server…'));
      sig(0, { type: 'relay', lid: lid, name: myName() });
      schedulePoll(true);
      if (S.started) renderBar();
    }
    // [w39] gửi thư mai mối (lời đáp, xin/nhận chuyển tiếp) – máy chủ lỗi tạm thời thì thử lại tối đa 4 lần
    function sig(to, d, n) {
      var s = S; if (!s) return Promise.resolve();
      return call({ a: 'send', code: s.code, tok: s.tok, to: to, d: d }).then(function (r) {
        if (S !== s || s.ended || !r || !r.err) return r;
        if (r.err === 'nf' || r.err === 'gone' || r.err === 'auth' || r.err === 'bad' || (n | 0) >= 4) return r;
        return new Promise(function (res) { setTimeout(res, 400 + 400 * (n | 0)); }).then(function () { return sig(to, d, (n | 0) + 1); });
      });
    }
    function newLink() { return mock ? mockLink() : rtcLink(); }

    // ================= Phiên phòng =================
    function Session(o) {
      return { code: o.code, tok: o.tok, sid: o.seat, isHost: o.seat === 0, max: o.max || 2, min: o.min || 2, mode: o.mode || '', slug: o.slug || H.slug,
        names: o.names || [], peers: {}, started: false, ended: false, me: 0, n: 0, seed: 0, map: {}, pollT: 0, pollGap: 500, polling: false, tick: 0, lostAt: 0,
        seen: {}, seenQ: [], ackQ: [], xIn: 0, xAt: 0, xT: 0, xWait: 0, xFail: 0 };
    }
    function peerName(sid) { return (S && S.names[sid]) || (sid === 0 ? t('Chủ phòng', 'Host') : t('Khách', 'Guest') + ' ' + sid); }
    function gseat(sid) { return S && S.started ? (S.map[sid] != null ? S.map[sid] : -1) : sid; }
    function sendLink(p, obj) { return p && p.link && p.link.open ? p.link.send(JSON.stringify(obj)) : false; }
    function toGuests(obj, exceptSid) { for (var k in S.peers) if (+k !== exceptSid) sendLink(S.peers[k], obj); }

    // ---- hỏi máy chủ định kỳ (chỉ khi đang chờ người vào / đang nối lại – chơi bình thường thì không gọi máy chủ) ----
    function needPoll() {
      if (!S || S.ended) return false;
      if (anyRelay()) return true;
      if (S.isHost) { if (!S.started) return true; for (var k in S.peers) if (!S.peers[k].alive) return true; return false; }
      return !S.peers[0] || !S.peers[0].alive;
    }
    // [w39] đang chờ nối (khách đã vào nhưng chưa thông) → hỏi dày (0,4 s); sảnh chờ trống → thưa dần tới 1,5 s (trước: 2,5 s –
    // lời mời/đáp WebRTC phải chờ lâu, khách tưởng hỏng và mời lại liên tục → "Đang kết nối…" mãi)
    function pending() {
      if (!S) return false;
      if (!S.isHost) return !S.peers[0] || !S.peers[0].alive;
      for (var k in S.peers) if (!S.peers[k].alive) return true;
      if (S.onSrv) for (var i = 1; i < S.onSrv.length; i++) if (S.onSrv[i] && !(S.peers[i] && S.peers[i].alive)) return true;
      return false;
    }
    function schedulePoll(fast) {
      if (!S || S.ended) return;
      if (fast) S.pollGap = 400;
      clearTimeout(S.pollT); S.pollT = 0;
      if (anyRelay()) { pump(); return; } // vòng chuyển tiếp nhận luôn thư mai mối
      if (!needPoll()) return;
      S.pollT = setTimeout(doPoll, fast ? 60 : pending() ? Math.min(400, S.pollGap) : S.pollGap);
    }
    function doPoll() {
      var s = S; if (!s || s.ended || s.polling) return;
      if (anyRelay()) return pump();
      if (doc.hidden && !mock) { s.pollT = setTimeout(doPoll, 1500); return; }
      s.polling = true;
      call({ a: 'poll', code: s.code, tok: s.tok }).then(function (r) {
        s.polling = false;
        if (S !== s || s.ended) return;
        if (r.err) {
          if (r.err === 'nf' || r.err === 'gone' || r.err === 'auth') return roomGone(r.err);
          s.pollGap = Math.min(5000, s.pollGap * 1.6); return schedulePoll();
        }
        s.srvOk = now();
        gotSrv(r);
        if (S !== s || s.ended) return;
        s.pollGap = (r.msgs && r.msgs.length) ? 400 : Math.min(1500, s.pollGap * 1.25);
        schedulePoll();
      });
    }
    // ---- lời mời / lời đáp WebRTC ----
    function onSignal(from, d) {
      if (!d || typeof d !== 'object') return;
      if (d.type === 'rl') { var rp = S.isHost ? S.peers[from] : (from === 0 ? S.peers[0] : null); if (rp && rp.link && rp.link.relay && rp.link.lid === d.lid) { rp.last = now(); rp.link.recv(d); if (rp.link && rp.link.open && !rp.alive && rp.link.onopen) rp.link.onopen(); } return; }
      if (S.isHost && d.type === 'relay' && from > 0) {
        if (S.started && S.map[from] == null) return;
        var q = S.peers[from] || (S.peers[from] = { sid: from, alive: false, last: 0 });
        if (d.name) S.names[from] = String(d.name).slice(0, 16);
        if (q.link && q.link.relay && q.lid === d.lid && !q.link.closed) { sig(from, { type: 'relayok', lid: d.lid }); return; } // hỏi lại: đường cũ vẫn dùng được
        if (q.link) q.link.close(true);
        var R = q.link = relayLink(from, d.lid); q.lid = d.lid; q.openBy = 0;
        bindLink(q, R);
        sig(from, { type: 'relayok', lid: d.lid });
        R.openNow(); schedulePoll(true);
        return;
      }
      if (!S.isHost && d.type === 'relayok' && from === 0) { var gp = S.peers[0]; if (gp && gp.link && gp.link.relay && gp.link.lid === d.lid) gp.link.openNow(); return; }
      if (S.isHost && d.type === 'offer' && from > 0) {
        if (S.started && S.map[from] == null) return; // ghế không thuộc ván đang chơi
        var p = S.peers[from] || (S.peers[from] = { sid: from, alive: false, last: 0 });
        if (d.name) S.names[from] = String(d.name).slice(0, 16);
        // [w39] khách gửi lại cùng lời mời (chưa nhận được lời đáp): gửi lại lời đáp cũ, giữ nguyên đường nối đang dựng
        if (p.link && !p.link.closed && !p.link.relay && p.lid === d.lid) {
          if (p.ans) sig(from, { type: 'answer', lid: d.lid, desc: p.ans });
          return;
        }
        if (p.link) p.link.close(true);
        var L = p.link = newLink(); p.lid = d.lid; p.ans = null; p.tries = (p.tries || 0) + 1; p.openBy = now() + CONNECT_WAIT;
        bindLink(p, L);
        L.answer(d.desc).then(function (ans) {
          if (p.link !== L) return;
          p.ans = ans;
          return sig(from, { type: 'answer', lid: d.lid, desc: ans });
        }).catch(function () { if (p.link === L) L.close(); });
      } else if (!S.isHost && d.type === 'answer' && from === 0) {
        var hp = S.peers[0];
        if (!hp || !hp.link || hp.lid !== d.lid || hp.answered) return;
        hp.answered = true; hp.answeredAt = now(); hp.openBy = now() + CONNECT_WAIT;
        hp.link.accept(d.desc).catch(function () { hp.link.close(); });
        setStatus(t('Đang nối trực tiếp với ', 'Connecting directly to ') + esc(peerName(0)) + '…');
      }
    }
    function bindLink(p, L) {
      L.onopen = function () {
        if (p.link !== L || !S) return;
        var wasDead = p.wasAlive && !p.alive;
        p.alive = true; p.wasAlive = true; p.last = now(); p.dropAt = 0; p.openBy = 0; p.via = L.relay ? 'relay' : mock ? 'local' : 'direct';
        sendLink(p, { k: 'hb', c: Math.round(now()) }); // đo độ trễ ngay
        if (S.isHost) {
          if (S.started) {
            var g = S.map[p.sid];
            sendLink(p, { k: 'go', re: 1, you: g, n: S.n, names: S.gnames, seed: S.seed, mode: S.mode });
            if (wasDead) { toGuests({ k: 'bk', s: g }, p.sid); evt('back', g); H.toast(esc(S.gnames[g]) + t(' đã kết nối lại', ' is back')); }
          } else { lobbyChanged(); maybeAutoStart(); }
        } else {
          setStatus(t('Đã vào phòng – đang chờ chủ phòng bắt đầu…', 'Joined – waiting for the host to start…'));
          if (L.relay) p.useRelay = true;
          if (S.started && wasDead) { evt('back', 0); H.toast(esc(S.gnames[0]) + t(' – đã kết nối lại', ' – reconnected')); }
          S.lostAt = 0;
        }
        schedulePoll(); renderBar();
      };
      L.onmsg = function (s) { if (p.link !== L || !S) return; p.last = now(); var m; try { m = JSON.parse(s); } catch (e) { return; } onLinkMsg(p, m); };
      L.onclose = function () { if (p.link !== L || !S) return; lost(p, L.failed); };
    }
    // ---- tin nhắn qua đường nối ----
    function onLinkMsg(p, m) {
      if (!m || typeof m !== 'object') return;
      var k = m.k;
      if (k === 'hb') { if (m.c != null) sendLink(p, { k: 'ha', c: m.c }); return; }
      if (k === 'ha') { var r = now() - m.c; if (r >= 0 && r < 30000) { p.rtt = p.rtt ? p.rtt * 0.7 + r * 0.3 : r; renderBar(); } return; }
      if (S.isHost) {
        if (k === 'm') {
          var g = S.map[p.sid]; if (!S.started || g == null) return;
          // [w24] tin có đích (m.t): chỉ chủ phòng (t = 0) hoặc chỉ một khách – không chuyển cho cả phòng
          var rt = hostRoute(m.t, p.sid, S.map), fw = { k: 'm', f: g, d: m.d };
          rt.sids.forEach(function (sid) { sendLink(S.peers[sid], fw); });
          if (rt.self) deliver(m.d, g);
        }
        else if (k === 'bye') { // khách chủ động rời
          var gs = gseat(p.sid);
          p.link && p.link.close(true); delete S.peers[p.sid];
          if (S.started) { if (gs >= 0) { toGuests({ k: 'lv', s: gs }); evt('leave', gs); H.toast(esc(S.gnames[gs] || '') + t(' đã rời phòng', ' left the room')); } }
          else lobbyChanged();
          call({ a: 'leave', code: S.code, tok: S.tok, seat: p.sid });
        }
        return;
      }
      // khách
      if (k === 'lob') { S.names = m.names || S.names; S.lobOn = m.on; renderLobby(); }
      else if (k === 'go') {
        S.me = m.you; S.n = m.n; S.gnames = m.names; S.seed = m.seed; S.mode = m.mode || S.mode;
        if (!S.started) { S.started = true; ready(); }
      }
      else if (k === 'm') deliver(m.d, m.f);
      else if (k === 'lv') { evt('leave', m.s); H.toast(esc((S.gnames || [])[m.s] || '') + t(' đã rời phòng', ' left the room')); }
      else if (k === 'dr') { evt('drop', m.s); }
      else if (k === 'bk') { evt('back', m.s); }
      else if (k === 'cl') { end(true, t('Chủ phòng đã đóng phòng.', 'The host closed the room.')); }
    }
    // ---- mất kết nối: thử nối lại trong 20 giây ----
    function lost(p, failed) {
      if (!S || S.ended) return;
      var never = !p.wasAlive;
      p.alive = false;
      if (p.link) { var L = p.link; p.link = null; L.close(true); }
      if (never && !S.isHost) {
        // khách chưa từng nối được trực tiếp với chủ phòng: mạng chặn → chuyển tiếp qua máy chủ; chuyển tiếp cũng hỏng → báo lỗi
        if (!p.relayAsk && !mock) return goRelay(p);
        return failNet();
      }
      if (never && S.isHost) { if (!S.started) { delete S.peers[p.sid]; lobbyChanged(); } schedulePoll(true); return; }
      if (!p.dropAt) {
        p.dropAt = now();
        if (S.started) {
          var g = S.isHost ? S.map[p.sid] : 0;
          if (S.isHost) toGuests({ k: 'dr', s: g }, p.sid);
          evt('drop', g);
          H.toast(t('Mất kết nối với ', 'Lost connection to ') + esc((S.gnames || [])[g] || '') + t(' – đang nối lại…', ' – reconnecting…'), 3200);
        } else renderLobby();
      }
      if (S.isHost) schedulePoll(true); else reconnect();
    }
    function reconnect() {
      var s = S; if (!s || s.ended || s.isHost || s.reconnecting) return;
      var p = s.peers[0]; if (p && p.alive) return;
      s.reconnecting = true;
      call({ a: 'join', code: s.code, tok: s.tok, name: myName() }).then(function (r) {
        s.reconnecting = false;
        if (S !== s || s.ended) return;
        if (r.err === 'nf' || r.err === 'gone') return roomGone(r.err);
        if (r.err) { setTimeout(reconnect, 1500); return; }
        offerToHost();
      });
    }
    function offerToHost() {
      var s = S, p = s.peers[0] || (s.peers[0] = { sid: 0, alive: false, last: 0 });
      if (p.link) p.link.close(true);
      // thử: ép đi đường máy chủ; [w39] đã phải chuyển tiếp một lần trong phiên này → nối lại thẳng bằng đường máy chủ
      if (!mock && (forceRelay() || p.useRelay)) { p.link = null; p.relayAsk = 0; p.lid = rid(); return goRelay(p); }
      var L = p.link = newLink(); p.lid = rid(); p.answered = false; p.answeredAt = 0; p.relayAsk = 0; p.openBy = 0; p.offerAt = 0; p.offerN = 0; p.offerD = null;
      bindLink(p, L);
      var lid = p.lid;
      L.offer().then(function (desc) {
        if (S !== s || p.link !== L) return;
        p.offerD = { type: 'offer', lid: lid, desc: desc, name: myName() };
        return sendOffer(p);
      }).catch(function (e) { try { console.warn('[Hub.net] offer', e); } catch (er) { /* */ } failNet(); });
    }
    // gửi (hoặc gửi lại) lời mời WebRTC; hạn chờ lời đáp tính từ lúc máy chủ đã nhận lời mời
    function sendOffer(p) {
      var s = S; if (!s || !p.offerD) return;
      p.offerN = (p.offerN || 0) + 1; p.offerAt = now() + 60000; // đang gửi: chưa tính giờ
      return call({ a: 'send', code: s.code, tok: s.tok, to: 0, d: p.offerD }).then(function (r) {
        if (S !== s) return;
        if (r && r.err === 'nf') return roomGone('nf');
        p.offerAt = r && r.err ? now() - OFFER_AGAIN + 1500 : now();
        schedulePoll(true);
      });
    }
    // ---- nhịp tim + hạn chờ ----
    function tick() {
      if (!S || S.ended) return;
      var tm = now(); S.tick2 = (S.tick2 | 0) + 1;
      for (var k in S.peers) {
        var p = S.peers[k], L = p.link, rl = L && L.relay;
        if (rl && L.tickHold) L.tickHold();
        if (p.alive) {
          if (!rl || !(S.tick2 % 3)) sendLink(p, { k: 'hb', c: Math.round(tm) }); // chuyển tiếp: 3 giây một nhịp (đỡ tốn lượt gọi)
          if (rl) { if (tm - p.last > RELAY_DEAD && !(doc.hidden && !S.started)) softDrop(p); } // chuyển tiếp: không đóng đường, tin về lại là nối lại
          else if (tm - p.last > HB_DEAD && !(doc.hidden && !S.started)) lost(p);
        } else if (!S.isHost && !mock && L && !rl && !p.relayAsk && (forceRelay() || (p.answeredAt && tm - p.answeredAt > RTC_WAIT))) {
          goRelay(p); // đã có lời đáp mà vẫn chưa nối thẳng được → đi đường máy chủ
        } else if (!S.isHost && rl && !L.open && p.relayAsk && tm - p.relayAsk > 12000) {
          p.relayAsk = 0; p.relayFail = (p.relayFail || 0) + 1; if (p.relayFail > 4) failNet(); else goRelay(p);
        } else if (L && p.openBy && tm > p.openBy && !p.wasAlive && !rl) {
          L.failed = true; L.close(); // mở không nổi sau 15 giây
        } else if (!S.isHost && p.dropAt && !L && !S.reconnecting) reconnect();
        else if (!S.isHost && L && !rl && p.offerD && !p.answered && tm - p.offerAt > OFFER_AGAIN) {
          // chủ phòng chưa trả lời (máy chủ chậm, hoặc chủ phòng đang ở ứng dụng khác): gửi lại cùng lời mời, không dựng lại đường nối
          if (!p.wasAlive && p.offerN >= 2) setStatus(t('Đang chờ chủ phòng… (chủ phòng cần mở trang game)', 'Waiting for the host… (the host needs to have the game open)'));
          sendOffer(p);
        }
        if (p.dropAt && !p.alive && tm - p.dropAt > (rl ? RELAY_BACK : BACK_WIN)) giveUp(p);
      }
      if (S && !S.ended && anyRelay()) pump(); // vòng chuyển tiếp lỡ dừng (lỗi bất ngờ) → chạy lại
      renderBar();
    }
    // đường chuyển tiếp im lặng quá lâu: báo mất kết nối nhưng vẫn giữ đường (máy chủ vẫn giữ thư) – tin về là 'back'
    function softDrop(p) {
      if (!S || S.ended || !p.alive) return;
      p.alive = false;
      if (!p.dropAt) {
        p.dropAt = now();
        if (S.started) {
          var g = S.isHost ? S.map[p.sid] : 0;
          if (S.isHost) toGuests({ k: 'dr', s: g }, p.sid);
          evt('drop', g);
          H.toast(t('Mất kết nối với ', 'Lost connection to ') + esc((S.gnames || [])[g] || '') + t(' – đang nối lại…', ' – reconnecting…'), 3200);
        } else renderLobby();
      }
      renderBar();
    }
    function giveUp(p) {
      if (!S) return;
      if (S.isHost) {
        var g = gseat(p.sid);
        if (p.link) p.link.close(true);
        delete S.peers[p.sid];
        call({ a: 'leave', code: S.code, tok: S.tok, seat: p.sid });
        if (S.started) { if (g >= 0) { toGuests({ k: 'lv', s: g }); evt('leave', g); H.toast(esc(S.gnames[g] || '') + t(' đã rời phòng (mất kết nối)', ' left (connection lost)'), 3200); } }
        else lobbyChanged();
      } else {
        if (S.started) evt('leave', 0);
        end(true, t('Mất kết nối với chủ phòng.', 'Lost connection to the host.'));
      }
    }
    function roomGone(err) {
      if (!S || S.ended) return;
      if (S.started && !S.isHost) evt('leave', 0);
      end(true, err === 'gone' ? t('Bạn đã bị ngắt khỏi phòng (mất kết nối quá lâu).', 'You were dropped from the room (offline too long).') : t('Phòng đã đóng hoặc hết hạn.', 'The room was closed or has expired.'));
    }
    function failNet() {
      if (!S || S.ended) return;
      var s = S;
      call({ a: 'leave', code: s.code, tok: s.tok });
      end(false);
      showError(t('Không nối được trực tiếp với máy của bạn kia', 'Could not connect directly to the other device'),
        t('Mạng hiện tại (Wi-Fi công ty/trường học, một số mạng 4G) đang chặn kết nối trực tiếp giữa hai máy. Hãy thử đổi mạng: chuyển Wi-Fi ↔ 4G/5G, hoặc cho cả hai máy dùng chung một Wi-Fi, rồi thử lại.',
          'This network (office/school Wi-Fi, some mobile networks) blocks direct device-to-device connections. Try switching networks: Wi-Fi ↔ mobile data, or put both devices on the same Wi-Fi, then try again.'), true);
    }
    // ---- kết thúc phiên ----
    function end(remote, msg) {
      var s = S; if (!s || s.ended) return;
      s.ended = true; clearTimeout(s.pollT); clearInterval(s.tick);
      for (var k in s.peers) if (s.peers[k].link) s.peers[k].link.close(true);
      try { sessionStorage.removeItem('hubnet:' + s.code); } catch (e) { /* */ }
      var r = room; S = null; room = null;
      if (remote) {
        if (r) { evt2(r, 'close'); if (msg) H.toast(msg, 4000); }
        else if (ui) showError(t('Không vào được phòng', 'Could not join'), msg || '', true);
      }
    }

    // ---- sảnh chờ của chủ phòng ----
    function connectedSids() { var a = [0]; for (var k in S.peers) if (S.peers[k].alive) a.push(+k); return a.sort(function (x, y) { return x - y; }); }
    function lobbyChanged() {
      if (!S || !S.isHost || S.started) return;
      var on = connectedSids();
      toGuests({ k: 'lob', names: S.names, on: on });
      renderLobby();
    }
    function maybeAutoStart() { if (S && S.isHost && !S.started && S.max === 2 && connectedSids().length >= 2) go(); }
    function go() {
      if (!S || !S.isHost || S.started) return;
      var sids = connectedSids();
      if (sids.length < S.min) return;
      S.started = true; S.n = sids.length; S.me = 0; S.seed = (Math.floor(Math.random() * 0x7ffffffe) + 1) | 0;
      S.gnames = sids.map(function (sid) { return peerName(sid); }); S.map = {};
      sids.forEach(function (sid, i) { S.map[sid] = i; });
      sids.forEach(function (sid, i) { if (sid) sendLink(S.peers[sid], { k: 'go', you: i, n: S.n, names: S.gnames, seed: S.seed, mode: S.mode }); });
      // ghế đã giữ trên máy chủ nhưng chưa nối được → mời ra
      for (var k in S.peers) if (S.map[k] == null) { if (S.peers[k].link) S.peers[k].link.close(true); delete S.peers[k]; }
      (S.onSrv || []).forEach(function (on, sid) { if (on && sid && S.map[sid] == null) call({ a: 'leave', code: S.code, tok: S.tok, seat: sid }); });
      call({ a: 'start', code: S.code, tok: S.tok });
      schedulePoll();
      ready();
    }

    // ================= Đối tượng Room cho game =================
    var L0 = {};
    function evt(type, a, b) { if (room) evt2(room, type, a, b); }
    function evt2(r, type, a, b) { (r._l[type] || []).slice().forEach(function (fn) { try { fn(a, b); } catch (e) { H.error(e); } }); }
    function deliver(d, from) { if (!room) return; if (!(room._l.msg || []).length) { if (room._q.length < 500) room._q.push([d, from]); return; } evt('msg', d, from); }
    function makeRoom() {
      var s = S;
      var r = {
        code: s.code, me: s.me, n: s.n, isHost: s.isHost, names: s.gnames.slice(), seed: s.seed, mode: s.mode, slug: s.slug, max: s.max,
        _l: {}, _q: [],
        // send(obj) → mọi người trong phòng; send(obj, ghế) → chỉ người ngồi ghế đó (0 = chủ phòng); send(obj, [ghế…]) → vài người
        send: function (obj, to) {
          if (!S || S !== s || s.ended) return false;
          var msg = { k: 'm', d: obj }, str = JSON.stringify(msg);
          if (str.length > 16384) throw new Error('Hub.net: tin nhắn quá 16 KB');
          var tt = normTo(to);
          if (s.isHost) {
            msg.f = 0;
            // đích chỉ là ghế 0 (chính chủ phòng) → gửi cả phòng như trước (game dùng chung một lời gọi send(m, 0) cho cả hai phía)
            tt = tt && tt.filter(function (v) { return v !== 0; });
            if (tt == null || !tt.length) { toGuests(msg); return true; }
            var ok = false; hostTargets(tt, s.map, -1).forEach(function (sid) { if (sendLink(s.peers[sid], msg)) ok = true; });
            return ok;
          }
          if (tt != null) { if (tt.length === 1 && tt[0] === s.me) return false; msg.t = tt.length === 1 ? tt[0] : tt; }
          return sendLink(s.peers[0], msg);
        },
        on: function (type, fn) {
          (r._l[type] = r._l[type] || []).push(fn);
          if (type === 'msg' && r._q.length) { var q = r._q; r._q = []; setTimeout(function () { q.forEach(function (x) { evt2(r, 'msg', x[0], x[1]); }); }, 0); }
          return r;
        },
        off: function (type, fn) { var a = r._l[type] || []; var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); return r; },
        close: function () {
          if (S !== s || s.ended) return;
          if (s.isHost) { toGuests({ k: 'cl' }); call({ a: 'leave', code: s.code, tok: s.tok }); }
          else { sendLink(s.peers[0], { k: 'bye' }); flushNow().then(function () { call({ a: 'leave', code: s.code, tok: s.tok }); }); } // [w39] chuyển tiếp: lời chào cuối đi trước (rời ghế trước thì máy chủ từ chối gửi)
          if (s.isHost) flushNow();
          setTimeout(function () { end(false); }, 120);
        },
        get connected() { if (S !== s || s.ended) return false; if (s.isHost) { for (var k in s.peers) if (!s.peers[k].alive) return false; return true; } return !!(s.peers[0] && s.peers[0].alive); },
        // [w39] đường đi của dữ liệu: 'direct' (WebRTC) | 'relay' (qua máy chủ – chậm hơn, game nên gửi thưa hơn) | 'local' (?netmock)
        get via() { if (S !== s || s.ended) return ''; var v = 'direct'; for (var k in s.peers) { var p = s.peers[k]; if (p.via === 'relay' || (p.link && p.link.relay)) return 'relay'; if (p.via) v = p.via; } return v; },
        // độ trễ khứ hồi (ms) đo bằng nhịp tim của Hub.net – lớn nhất trong các đường nối; 0 = chưa đo
        get rtt() { if (S !== s || s.ended) return 0; var m = 0; for (var k in s.peers) m = Math.max(m, s.peers[k].rtt || 0); return Math.round(m); },
        // số byte đang chờ gửi qua máy chủ (chuyển tiếp nghẽn → game nên bớt gửi)
        get backlog() { if (S !== s || s.ended) return 0; var b = 0; for (var k in s.peers) { var L = s.peers[k].link; if (L && L.relay && L.backlog) b += L.backlog(); } return b; }
      };
      return r;
    }
    function ready() {
      room = makeRoom();
      closeUi();
      H.sound.play('bonus');
      var r = room, w = waiters, inv = viaInvite; waiters = []; viaInvite = false;
      w.forEach(function (fn) { fn(r); });
      // vào từ link mời (hoặc không có lời gọi lobby() nào đang chờ): báo game qua sự kiện 'netjoin'
      if (inv || !w.length) H.emit('netjoin', r);
    }

    // ================= Tạo / vào phòng =================
    function startSession(o) {
      S = Session(o); if (o.ice && o.ice.length) S.ice = o.ice;
      S.tick = setInterval(tick, 1000);
      try { sessionStorage.setItem('hubnet:' + S.code, JSON.stringify({ tok: S.tok })); } catch (e) { /* */ }
    }
    function create() {
      saveName(); viaInvite = false;
      if (S) end(false);
      viewBusy(t('Đang tạo phòng…', 'Creating room…'));
      return call({ a: 'create', slug: H.slug, max: lobbyOpts.max, min: lobbyOpts.min, mode: lobbyOpts.mode || '', name: myName() }).then(function (r) {
        if (r.err) return showError(t('Chưa tạo được phòng', 'Could not create a room'), errText(r.err), true);
        startSession({ code: r.code, tok: r.tok, seat: 0, max: lobbyOpts.max, min: lobbyOpts.min, mode: lobbyOpts.mode, slug: H.slug, names: [myName()], ice: r.ice });
        view = 'host'; renderLobby(); schedulePoll(true);
      });
    }
    function join(code) {
      code = cleanCode(code);
      if (code.length !== 6) { H.sound.play('error'); return Promise.resolve(); }
      saveName();
      if (S) end(false);
      viewBusy(t('Đang vào phòng ', 'Joining room ') + code + '…');
      var saved = null; try { saved = JSON.parse(sessionStorage.getItem('hubnet:' + code)); } catch (e) { /* */ }
      return call({ a: 'join', code: code, name: myName(), tok: saved && saved.tok }).then(function (r) {
        if (r.err && saved && (r.err === 'gone' || r.err === 'auth')) { try { sessionStorage.removeItem('hubnet:' + code); } catch (e) { /* */ } return join(code); }
        if (r.err) return showError(t('Không vào được phòng ', 'Could not join room ') + code, errText(r.err), true);
        if (r.slug !== H.slug) {
          call({ a: 'leave', code: code, tok: r.tok });
          return showError(t('Mã này là phòng của game khác', 'This code is for a different game'), t('Hãy mở đúng game mà bạn của bạn đang chơi rồi nhập lại mã.', 'Open the game your friend is playing, then enter the code again.'), true);
        }
        startSession({ code: code, tok: r.tok, seat: r.seat, max: r.max, min: r.min, mode: r.mode, slug: r.slug, names: r.names, ice: r.ice });
        view = 'guest'; renderLobby();
        offerToHost();
      });
    }
    function errText(e) {
      return ({
        nf: t('Không tìm thấy phòng. Kiểm tra lại mã (phòng tự đóng sau 2 giờ).', 'Room not found. Check the code (rooms close after 2 hours).'),
        full: t('Phòng đã đủ người.', 'The room is full.'),
        started: t('Ván trong phòng này đã bắt đầu.', 'This room has already started.'),
        gone: t('Bạn đã rời phòng này.', 'You left this room.'),
        rate: t('Thao tác quá nhanh – đợi vài giây rồi thử lại.', 'Too many requests – wait a few seconds and retry.'),
        offline: t('Máy đang mất mạng. Bật Wi-Fi hoặc 4G rồi thử lại.', 'You are offline. Turn on Wi-Fi or mobile data and retry.'),
        net: t('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.', 'Could not reach the server. Check your connection and retry.'),
        noserver: t('Bản web này chưa bật máy chủ chơi online (cần đăng bằng GitHub/Netlify CLI để có Netlify Functions).', 'Online play is not enabled on this copy of the site (it needs Netlify Functions).')
      })[e] || t('Có lỗi xảy ra, thử lại nhé.', 'Something went wrong, please retry.');
    }

    // ================= Giao diện sảnh chờ =================
    var view = 'home', card = null, statusTxt = '';
    function ensureUi() {
      if (ui && ui.isConnected) return false;
      injectCss();
      ui = doc.createElement('div'); ui.className = 'hub-ov hub-net-ov';
      ui.innerHTML = '<div class="hub-card hub-net"></div>'; lastHtml = '';
      card = ui.firstChild;
      ui.addEventListener('click', onClick);
      ui.addEventListener('input', function (e) {
        if (e.target.matches('[data-code]')) { var v = cleanCode(e.target.value); if (v !== e.target.value) e.target.value = v; var b = ui.querySelector('[data-a="join"]'); if (b) b.disabled = v.length !== 6; if (v.length === 6) H.sound.play('click'); }
      });
      ui.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.matches('[data-code]')) { e.preventDefault(); join(e.target.value); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); }
      });
      return true;
    }
    function closeUi() { if (!ui) return; var u = ui; ui = null; card = null; if (u.isConnected && !u.classList.contains('hub-ov-out')) H.closeOverlay(); }
    function head() {
      var gn = H.gameName() || '';
      return '<div class="hub-head"><span class="hub-cv"><img src="cover.svg" alt="" width="64" height="48"></span><div class="hub-ht"><p class="hub-kicker">' + H.icon('globe') + t('Chơi online', 'Play online') + '</p><h2>' + esc(lobbyOpts.title || gn || t('Chơi online', 'Play online')) + '</h2></div></div>';
    }
    var lastHtml = '';
    function setCard(html) { var fresh = ensureUi(); if (html === lastHtml && card.innerHTML) return; lastHtml = html; card.innerHTML = html; if (fresh) H.showOverlay(ui); Array.prototype.forEach.call(card.querySelectorAll('.hub-cv img'), function (im) { im.addEventListener('error', function () { im.parentNode.classList.add('none'); }); }); }
    function viewHome(prefill) {
      view = 'home';
      var range = lobbyOpts.max > 2 ? t(lobbyOpts.min + '–' + lobbyOpts.max + ' người', lobbyOpts.min + '–' + lobbyOpts.max + ' players') : t('2 người', '2 players');
      setCard(head() +
        '<div class="hub-scroll"><label class="nt-name"><span>' + t('Tên của bạn', 'Your name') + '</span><input data-nm maxlength="16" autocomplete="nickname" enterkeyhint="done" value="' + esc(H.Core.settings().name || '') + '" placeholder="' + t('Nhập tên', 'Enter name') + '"></label>' +
        '<div class="nt-opts">' +
        '<button class="nt-opt nt-create" data-a="create">' + H.icon('plus') + '<b>' + t('Tạo phòng', 'Create room') + '</b><small>' + t('Nhận mã 6 ký tự, mời bạn qua Zalo, Messenger…', 'Get a 6-letter code, invite friends via any app') + ' · ' + range + '</small></button>' +
        '<div class="nt-opt nt-join"><b>' + H.icon('enter') + t('Vào phòng', 'Join room') + '</b><small>' + t('Nhập mã bạn của bạn gửi', 'Enter the code your friend sent') + '</small>' +
        '<div class="nt-jrow"><input data-code inputmode="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="6" placeholder="ABC234" aria-label="' + t('Mã phòng', 'Room code') + '" value="' + esc(prefill || '') + '">' +
        '<button class="hub-btn hub-primary" data-a="join"' + ((prefill || '').length === 6 ? '' : ' disabled') + '>' + H.icon('play') + '<span>' + t('Vào', 'Join') + '</span></button></div></div>' +
        '</div><p class="nt-note">' + H.icon('shield') + t('Hai máy nối thẳng với nhau, không cần tài khoản. Phòng tự đóng sau 2 giờ.', 'Devices connect directly, no account needed. Rooms close after 2 hours.') + '</p></div>' +
        '<div class="hub-row">' + '<button class="hub-btn hub-ghost" data-a="cancel">' + H.icon('exit') + '<span>' + t('Đóng', 'Close') + '</span></button></div>');
    }
    function viewBusy(msg) {
      view = 'busy';
      setCard(head() + '<div class="nt-busy"><i class="nt-spin" aria-hidden="true"></i><p role="status">' + esc(msg) + '</p></div>' +
        '<div class="hub-row"><button class="hub-btn hub-ghost" data-a="cancel">' + H.icon('exit') + '<span>' + t('Hủy', 'Cancel') + '</span></button></div>');
    }
    function showError(title, msg, retry) {
      view = 'error';
      setCard(head() + '<div class="nt-err">' + H.icon('wifi') + '<b>' + esc(title) + '</b><p>' + esc(msg || '') + '</p></div>' +
        '<div class="hub-row">' + (retry ? '<button class="hub-btn hub-primary" data-a="home">' + H.icon('restart') + '<span>' + t('Thử lại', 'Try again') + '</span></button>' : '') +
        '<button class="hub-btn hub-ghost" data-a="cancel">' + H.icon('exit') + '<span>' + t('Đóng', 'Close') + '</span></button></div>');
      H.sound.play('error');
    }
    function renderBar() { if (S && !S.ended && !S.started) renderLobby(); }
    // [w39] chữ trạng thái đường nối của một ghế: Đã kết nối · trực tiếp/qua máy chủ · ping
    function linkTxt(p) {
      if (!p || !p.alive) return p && p.link && p.link.relay ? t('Đang nối qua máy chủ…', 'Connecting via server…') : t('Đang kết nối…', 'Connecting…');
      var via = p.via === 'relay' ? t('qua máy chủ', 'via server') : p.via === 'local' ? t('cùng máy', 'local') : t('trực tiếp', 'direct');
      return t('Đã kết nối', 'Connected') + ' · ' + via + (p.rtt ? ' · ' + Math.round(p.rtt) + ' ms' : '');
    }
    function setStatus(s) { statusTxt = s; var e = ui && ui.querySelector('[data-st]'); if (e) e.innerHTML = s; }
    function seatList() {
      var hl = !S.isHost && S.peers[0] && S.peers[0].alive, on = S.isHost ? connectedSids() : (hl ? (S.lobOn || [0, S.sid]) : []), out = '';
      for (var i = 0; i < S.max; i++) {
        var nm = S.names[i], live = on.indexOf(i) >= 0, joined = !!nm && (!S.isHost || i === 0 || live || (S.peers[i] && !S.peers[i].alive) || (S.onSrv && S.onSrv[i]));
        var me = i === S.sid;
        out += '<li class="' + (live ? 'on' : joined ? 'wait' : 'free') + (me ? ' me' : '') + '"><i class="nt-av" aria-hidden="true">' + (nm ? esc(nm.charAt(0).toUpperCase()) : '') + '</i><span>' +
          (nm && (live || joined) ? esc(nm) + (me ? ' <em>' + t('bạn', 'you') + '</em>' : '') + (i === 0 ? ' <em class="h">' + t('chủ phòng', 'host') + '</em>' : '') : t('Đang chờ…', 'Waiting…')) +
          '</span><small>' + (me ? (live ? t('Sẵn sàng', 'Ready') : '') : S.isHost ? (live || joined ? linkTxt(S.peers[i]) : '') : i === 0 ? linkTxt(S.peers[0]) : live ? t('Sẵn sàng', 'Ready') : '') + '</small></li>';
      }
      return '<ul class="nt-seats">' + out + '</ul>';
    }
    function codeBig() { return '<div class="nt-code" aria-label="' + t('Mã phòng', 'Room code') + ' ' + S.code.split('').join(' ') + '">' + S.code.split('').map(function (c, i) { return '<b style="--i:' + i + '">' + c + '</b>'; }).join('') + '</div>'; }
    function renderLobby() {
      if (!S || S.ended || S.started || !ui) return;
      if (view === 'host') {
        var cnt = connectedSids().length, canGo = cnt >= S.min;
        var focus = doc.activeElement && doc.activeElement.dataset ? doc.activeElement.dataset.a : null;
        setCard(head() + '<div class="hub-scroll"><div class="nt-cols"><div><p class="nt-lbl">' + t('Mã phòng – gửi cho bạn của bạn', 'Room code – send it to your friends') + '</p>' + codeBig() +
          '<div class="nt-share"><button class="hub-btn hub-primary" data-a="invite">' + H.icon('share') + '<span>' + t('Mời bạn', 'Invite') + '</span></button>' +
          '<button class="hub-btn" data-a="copy">' + H.icon('copy') + '<span>' + t('Chép link', 'Copy link') + '</span></button></div></div><div>' +
          seatList() + '<p class="nt-st" data-st role="status">' + (S.max === 2 ? t('Bạn vào phòng là ván bắt đầu ngay.', 'The game starts as soon as your friend joins.') : canGo ? t('Đủ người – bấm Bắt đầu khi sẵn sàng.', 'Enough players – press Start when ready.') : t('Cần ít nhất ', 'Need at least ') + S.min + t(' người.', ' players.')) + '</p></div></div></div>' +
          '<div class="hub-row">' + (S.max > 2 ? '<button class="hub-btn hub-primary hub-go" data-a="go"' + (canGo ? '' : ' disabled') + '>' + H.icon('play') + '<span>' + t('Bắt đầu', 'Start') + ' (' + cnt + ')</span></button>' : '') +
          '<button class="hub-btn hub-ghost" data-a="cancel">' + H.icon('exit') + '<span>' + t('Hủy phòng', 'Close room') + '</span></button></div>');
        if (focus) { var fb = ui.querySelector('[data-a="' + focus + '"]'); if (fb) try { fb.focus({ preventScroll: true }); } catch (e) { /* */ } }
      } else if (view === 'guest') {
        var p = S.peers[0], live = p && p.alive;
        setCard(head() + '<div class="hub-scroll"><div class="nt-cols"><div><p class="nt-lbl">' + t('Phòng', 'Room') + '</p>' + codeBig() + '</div><div>' + seatList() +
          '<div class="nt-busy sm">' + (live ? '' : '<i class="nt-spin" aria-hidden="true"></i>') + '<p class="nt-st" data-st role="status">' + (live ? t('Đã vào phòng – đang chờ chủ phòng bắt đầu…', 'Joined – waiting for the host to start…') : statusTxt || (t('Đang chờ ', 'Waiting for ') + esc(peerName(0)) + t(' nhận lời…', ' to accept…'))) + '</p></div></div></div></div>' +
          '<div class="hub-row"><button class="hub-btn hub-ghost" data-a="cancel">' + H.icon('exit') + '<span>' + t('Rời phòng', 'Leave') + '</span></button></div>');
      }
    }
    function inviteUrl() {
      var base;
      try { var pl = root.parent.location; base = pl.origin + pl.pathname; } catch (e) { base = root.location.origin + '/'; }
      if (!H.inFrame) base = root.location.origin + '/';
      return base + '#/g/' + H.slug + '?room=' + S.code;
    }
    function inviteText() { return t('Vào chơi ', 'Come play ') + (H.gameName() || 'GameGame') + t(' với mình nhé! Mã phòng: ', ' with me! Room code: ') + S.code + ' ' + inviteUrl(); }
    function copy(text, ok) {
      var done = function () { H.toast(ok); };
      try { navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
      function fallback() { var ta = doc.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0'; doc.body.appendChild(ta); ta.select(); try { doc.execCommand('copy'); done(); } catch (e) { H.toast(esc(text), 6000); } ta.remove(); }
    }
    function onClick(e) {
      var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
      var a = b.dataset.a;
      H.sound.play('click');
      if (a === 'create') create();
      else if (a === 'join') { var inp = ui.querySelector('[data-code]'); join(inp ? inp.value : ''); }
      else if (a === 'cancel') cancel();
      else if (a === 'home') { if (S) end(false); viewHome(); }
      else if (a === 'go') go();
      else if (a === 'copy') copy(inviteUrl(), t('Đã chép link mời', 'Invite link copied'));
      else if (a === 'invite') {
        var txt = inviteText();
        if (navigator.share) navigator.share({ title: H.gameName() || 'GameGame', text: txt }).catch(function (er) { if (!er || er.name !== 'AbortError') copy(txt, t('Đã chép lời mời – dán vào Zalo, Messenger…', 'Invite copied – paste it in any chat app')); });
        else copy(txt, t('Đã chép lời mời – dán vào Zalo, Messenger…', 'Invite copied – paste it in any chat app'));
      }
    }
    function saveName() { var n = ui && ui.querySelector('[data-nm]'); if (n && n.value.trim()) H.Core.setSettings({ name: n.value.trim().slice(0, 16) }); }
    function cancel() {
      if (S && !S.started) {
        var s = S;
        if (s.isHost) { toGuests({ k: 'cl' }); call({ a: 'leave', code: s.code, tok: s.tok }); }
        else { sendLink(s.peers[0], { k: 'bye' }); call({ a: 'leave', code: s.code, tok: s.tok }); }
        end(false);
      }
      closeUi();
      var w = waiters; waiters = [];
      w.forEach(function (fn) { fn(null); });
    }

    // ================= API cho hub.js =================
    function lobby(o) {
      o = o || {};
      if (room && S && !S.ended) return Promise.resolve(room);
      lobbyOpts = { min: Math.max(2, o.min | 0 || 2), max: Math.max(2, Math.min(8, o.max | 0 || o.min | 0 || 2)), title: o.title || '', mode: o.mode || '' };
      if (lobbyOpts.min > lobbyOpts.max) lobbyOpts.min = lobbyOpts.max;
      return new Promise(function (res) {
        waiters.push(res);
        if (!ui) viewHome();
      });
    }
    function autoJoin(code) {
      code = cleanCode(code);
      if (code.length !== 6 || room) return;
      viaInvite = true;
      join(code);
    }
    // thử mất mạng (kiểm thử): ngắt mọi đường nối mà không báo cho bên kia
    // đường chuyển tiếp: giả mất mạng ms (mặc định 17 s) – vòng gọi máy chủ dừng, tin chờ trong hàng đợi, có mạng lại thì gửi tiếp
    function drop(ms) { if (!S) return; for (var k in S.peers) { var p = S.peers[k]; if (p.link && p.link.relay) { S.offUntil = now() + (ms || 17000); continue; } if (p.link) { p.link.kill(); p.link = null; } } }
    root.addEventListener('pagehide', function () {
      if (!S || S.ended || !S.started) return;
      if (S.isHost) toGuests({ k: 'cl' }); else sendLink(S.peers[0], { k: 'bye' });
      flushNow(true); // chuyển tiếp: gửi ngay lời chào cuối (keepalive – trang đóng vẫn đi), bên kia không phải chờ hết hạn mới biết
    });
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden && S && !S.ended) { schedulePoll(true); tick(); } });
    return { lobby: lobby, autoJoin: autoJoin, drop: drop, get room() { return room; }, get state() { return S ? { code: S.code, started: S.started, host: S.isHost, peers: Object.keys(S.peers).map(function (k) { return { sid: +k, alive: !!S.peers[k].alive }; }) } : null; } };
  };

  // ---------- giao diện ----------
  var cssDone = false;
  function injectCss() {
    if (cssDone) return; cssDone = true;
    var st = document.createElement('style');
    st.textContent = [
      '.hub-net{width:min(560px,100%)}.hub-net .hub-scroll{align-items:stretch}.hub-net .hub-head{align-self:stretch}',
      '.nt-opt svg,.nt-note svg,.nt-err svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.nt-opt svg .f,.nt-err svg .f{fill:currentColor;stroke:none}',
      '.nt-opt>svg{color:var(--hub-acc,#8f7dff)}.nt-join b svg{color:var(--hub-acc,#8f7dff)}',
      '.nt-name{display:flex;align-items:center;gap:.7em;margin:.2em 0 1em;font-weight:700;font-size:.95rem}',
      '.nt-name input,.nt-jrow input{flex:1;min-width:0;font:inherit;font-size:max(16px,1.05rem);padding:.7em .9em;border-radius:14px;border:1.5px solid var(--hub-line-2);background:var(--hub-card-2);color:inherit;outline:none}',
      '.nt-name input:focus,.nt-jrow input:focus{border-color:var(--hub-acc,#8f7dff);box-shadow:0 0 0 4px color-mix(in srgb,var(--hub-acc,#8f7dff) 25%,transparent)}',
      '.nt-opts{display:grid;gap:.8em;grid-template-columns:minmax(0,1fr)}',
      '.nt-opt{min-width:0;white-space:normal;display:flex;flex-direction:column;align-items:flex-start;gap:.35em;text-align:left;padding:1.05em 1.15em;border-radius:20px;border:1.5px solid var(--hub-line-2);background:var(--hub-card-2);color:inherit;font:inherit}',
      'button.nt-opt{cursor:pointer;transition:transform .15s,border-color .15s}',
      'button.nt-opt:hover{border-color:var(--hub-acc,#8f7dff);transform:translateY(-1px)}button.nt-opt:active{transform:scale(.985)}',
      '.nt-create{background:linear-gradient(150deg,color-mix(in srgb,var(--hub-acc,#8f7dff) 34%,transparent),color-mix(in srgb,var(--hub-acc,#8f7dff) 8%,transparent));border-color:color-mix(in srgb,var(--hub-acc,#8f7dff) 55%,transparent)}',
      '.nt-opt>svg{width:30px;height:30px}.nt-opt b{font-size:1.2rem;display:flex;align-items:center;gap:.4em}.nt-opt b svg{width:24px;height:24px}.nt-opt small{opacity:.78;font-size:.9rem;line-height:1.35}',
      '.nt-jrow{display:flex;flex-wrap:wrap;gap:.6em;width:100%;margin-top:.4em}',
      '.nt-jrow input{flex:1 1 7.5em;font-size:max(18px,1.45rem);font-weight:800;letter-spacing:.2em;text-indent:.2em;text-transform:uppercase;text-align:center;padding:.45em .3em}',
      '.nt-jrow input::placeholder{opacity:.28;letter-spacing:.2em}',
      '.nt-jrow .hub-btn{flex:1 0 auto;min-height:52px}',
      '.nt-note{display:flex;gap:.5em;align-items:flex-start;font-size:.82rem;opacity:.7;margin:1em .2em 0;text-align:left}.nt-note svg{width:18px;height:18px;flex:0 0 auto}',
      '.nt-lbl{margin:.2em 0 .5em;font-weight:700;opacity:.8;font-size:.92rem}',
      '.nt-code{display:flex;justify-content:center;gap:clamp(5px,1.6vw,10px);margin:.2em 0 .9em;user-select:all;-webkit-user-select:all}',
      '.nt-code b{display:grid;place-items:center;width:clamp(42px,12.5vw,64px);height:clamp(54px,15.5vw,80px);font-size:clamp(1.7rem,8.4vw,2.7rem);font-weight:800;border-radius:14px;background:var(--hub-card-2);border:1.5px solid color-mix(in srgb,var(--hub-acc,#8f7dff) 55%,transparent);box-shadow:0 6px 18px -6px color-mix(in srgb,var(--hub-acc,#8f7dff) 45%,transparent);animation:ntIn .4s cubic-bezier(.2,1.4,.4,1) both;animation-delay:calc(var(--i)*45ms)}',
      '@keyframes ntIn{from{transform:translateY(10px) scale(.8);opacity:0}}',
      '.nt-share{display:flex;gap:.6em;justify-content:center;flex-wrap:wrap;margin-bottom:1em}.nt-share .hub-btn{min-width:9.5em}',
      '.nt-seats{list-style:none;margin:0;padding:0;display:grid;gap:.45em;text-align:left}',
      '.nt-seats li{display:flex;align-items:center;gap:.7em;padding:.55em .8em;border-radius:14px;background:var(--hub-card-2);border:1px solid var(--hub-line)}',
      '.nt-seats li span{flex:1;min-width:0;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.nt-seats li em{font-style:normal;font-size:.75rem;font-weight:700;padding:.1em .5em;border-radius:99px;background:var(--hub-line-2);margin-left:.3em}.nt-seats li em.h{background:color-mix(in srgb,var(--hub-acc,#8f7dff) 35%,transparent)}',
      '.nt-seats li small{font-size:.8rem;opacity:.75;white-space:nowrap}',
      '.nt-av{width:34px;height:34px;flex:0 0 auto;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;background:var(--hub-line-2)}',
      '.nt-seats li.on .nt-av{background:linear-gradient(135deg,#3ddc97,#20a874);color:#062a1b}.nt-seats li.on small{color:#1fae74;opacity:1}',
      '.nt-seats li.wait .nt-av{background:linear-gradient(135deg,#ffc95c,#e09a2a);color:#3a2500}',
      '.nt-seats li.free{opacity:.55;border-style:dashed}.nt-seats li.free .nt-av{border:2px dashed var(--hub-line-2);background:none}',
      '.nt-st{margin:.9em 0 0;font-size:.92rem;opacity:.85}',
      '.nt-busy{display:flex;flex-direction:column;align-items:center;gap:.9em;padding:1.6em .5em}.nt-busy.sm{padding:.6em 0 0;flex-direction:row;justify-content:center}.nt-busy.sm .nt-st{margin:0}',
      '.nt-busy p{margin:0;font-weight:700}',
      '.nt-spin{width:42px;height:42px;border-radius:50%;border:4px solid var(--hub-line-2);border-top-color:var(--hub-acc,#8f7dff);animation:ntSp .8s linear infinite}.nt-busy.sm .nt-spin{width:20px;height:20px;border-width:3px}',
      '@keyframes ntSp{to{transform:rotate(360deg)}}',
      '.nt-err{display:flex;flex-direction:column;align-items:center;gap:.5em;padding:.6em .3em 1em}.nt-err svg{width:44px;height:44px;color:#ffc95c}.nt-err b{font-size:1.15rem}.nt-err p{margin:0;opacity:.85;line-height:1.5;max-width:34em}',
      '@media (prefers-reduced-motion:reduce){.nt-code b{animation:none}.nt-spin{animation-duration:2s}}',
      '@media (max-height:520px) and (min-width:600px){.hub-net{width:min(760px,100%)}.nt-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1.2em;align-items:start}.nt-cols .nt-st{margin-top:.6em}}',
      '@media (max-height:520px){.nt-seats li{padding:.3em .7em}.nt-av{width:28px;height:28px}.nt-code b{height:46px;width:40px;font-size:1.6rem}.nt-opt{padding:.7em .9em}.nt-opts{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}',
      '@media (min-width:640px){.nt-opts{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  root.HubNetImpl.route = { normTo: normTo, hostTargets: hostTargets, hostRoute: hostRoute };
})(window);
