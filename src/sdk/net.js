/* GameGame – chơi online mỗi người một máy (Hub.net). Chỉ tải khi cần (hub.js nạp file này lúc game gọi Hub.net.lobby()
   hoặc khi mở link mời ?room=MÃ). Máy chủ mai mối: POST /.netlify/functions/net (netlify/lib/signal.mjs) chỉ để hai máy
   tìm nhau; sau đó nước đi đi thẳng giữa các máy bằng WebRTC DataChannel (tin cậy, đúng thứ tự). Không TURN: mạng chặn
   kết nối trực tiếp thì báo rõ để người chơi đổi mạng.
   Hình sao: chủ phòng (ghế 0) nối với từng khách; tin của khách đi qua chủ phòng tới các khách khác.
   ?netmock=1: thay máy chủ bằng localStorage và WebRTC bằng BroadcastChannel (các thẻ cùng trình duyệt) – cùng luồng, cùng sự kiện. */
(function (root) {
  'use strict';
  // [w40] STUN: Google (UDP 19302) + Cloudflare (3478) – hai nhà mạng khác nhau, cổng khác nhau; trả cả địa chỉ IPv6 (mạng Việt Nam
  // phần lớn có IPv6 – hai máy IPv6 nối thẳng được kể cả khi IPv4 bị NAT đối xứng của nhà mạng chặn)
  // [w42] + Twilio global (anycast, có điểm ở Singapore): ba nhà cung cấp – một bên bị chặn/chậm vẫn có bên kia; hai địa chỉ công khai
  // khác cổng cho cùng một máy = NAT đối xứng (bảng Kiểm tra mạng báo cho người chơi biết)
  var STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:global.stun.twilio.com:3478' }];
  var TURN_FREE = { secret: 'openrelayprojectsecret', urls: ['turn:staticauth.openrelay.metered.ca:80', 'turn:staticauth.openrelay.metered.ca:443', 'turn:staticauth.openrelay.metered.ca:443?transport=tcp', 'turns:staticauth.openrelay.metered.ca:443?transport=tcp'] };
  var EDGE = '/api/rl'; // [w40] chuyển tiếp nhanh (Netlify Edge Function, netlify/lib/relay.mjs)
  var API = '/.netlify/functions/net';
  var HB_DEAD = 6500, BACK_WIN = 20000, CONNECT_WAIT = 15000;
  // [w42] kênh nhanh (DataChannel không thứ tự, không gửi lại – maxRetransmits 0) cho ảnh chụp trạng thái / phím: gói mất thì thôi,
  // gói sau thay thế – không bị gói mất trước đó chặn đầu hàng (head-of-line) như kênh tin cậy. Hai bên tự tạo (negotiated, id cố định).
  var FAST_ID = 900, FAST_BUF = 65536;
  // [w42] đồng hồ độ phân giải cao (ms thập phân, theo giờ thế giới) cho ping + đồng bộ giờ
  var PERF = root.performance && root.performance.now && root.performance.timeOrigin ? root.performance : null;
  function hr() { return PERF ? PERF.timeOrigin + PERF.now() : Date.now(); }
  // [w40] 5,5 → 3 s: chưa nối thẳng xong thì đi đường máy chủ NGAY cho đỡ chờ – nhưng vẫn thử nối thẳng ở nền (và thử lại 2 lần),
  // nối được là tự chuyển sang đường thẳng giữa trận (không mất / lệch thứ tự tin)
  // [w42] 3 → 1,6 s, hẹn giờ chính xác (trước: kiểm tra theo nhịp 1 s → thực tế 3–4 s): ICE + DTLS + SCTP xong trong ~5–7 lần ping
  // (≤ 1 s với ping ≤ 150 ms). ICE đã thông mà kênh chưa mở (đang bắt tay DTLS) → chờ thêm tới 4 s. Đi đường máy chủ rồi vẫn nối
  // thẳng tiếp ở nền – thông là chuyển sang giữa trận (không mất / lệch tin).
  var RTC_WAIT = 1600, RTC_WAIT_ICE = 4000;
  // RTC_WAIT: nối trực tiếp chưa xong sau ngần này ms (kể từ khi có lời đáp của chủ phòng) → chuyển tiếp qua máy chủ (nối thẳng tiếp ở nền)
  // [w39] chuyển tiếp qua máy chủ: mỗi lượt gọi 'x' vừa gửi vừa nhận; tối đa 3 lượt cùng lúc, cách nhau ≥ RELAY_GAP ms
  // (≈ 8 lượt/giây/máy khi đang có tin – đủ cho game hành động, không vượt giới hạn tần suất); hộp thư trống thì máy chủ chờ thư mới tới RELAY_WAIT ms
  var RELAY_PAR = 3, RELAY_GAP = 110, RELAY_WAIT = 1200, RELAY_DEAD = 10000, RELAY_BACK = 22000, RELAY_BATCH = 40000;
  var BG_RETRY = [1500, 8000, 20000, 45000, 90000];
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
      pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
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
    // [w40] gửi lời mời/đáp sớm – các địa chỉ đến SAU đó (IPv6, mạng thứ hai, TURN chậm) gom lại gửi tiếp bằng thư 'ice' (trickle).
    // [w42] 350 → 150 ms sau địa chỉ công khai đầu tiên, tối đa 1,5 s (trước 2,5 s): phần còn lại đi trickle; máy đã gom sẵn (pc ấm
    // của chủ phòng, pc dựng trước lúc khách vào phòng) thì xong gần như ngay.
    function waitIce(pc, ms, after) {
      return new Promise(function (res) {
        if (pc.iceGatheringState === 'complete') return res();
        var done = false, tm = setTimeout(fin, ms), soon = 0;
        function fin() { if (done) return; done = true; clearTimeout(tm); clearTimeout(soon); res(); }
        pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') fin(); });
        pc.addEventListener('icecandidate', function (e) { if (!e.candidate) return fin(); if (!soon && / typ (srflx|relay)/.test(e.candidate.candidate || '')) soon = setTimeout(fin, after || 150); });
        // đã có sẵn địa chỉ công khai trong mô tả (pc ấm) → không chờ
        try { var sd = pc.localDescription && pc.localDescription.sdp; if (sd && / typ srflx/.test(sd)) soon = setTimeout(fin, 30); } catch (e) { /* */ }
      });
    }
    // [w42] phân loại một dòng địa chỉ ICE: loại (host/srflx/prflx/relay), giao thức, IPv6, tên mDNS (.local – trình duyệt giấu IP LAN)
    function candInfo(c) {
      var str = typeof c === 'string' ? c : (c && c.candidate) || '', f = str.replace(/^a=/, '').split(' ');
      if (f.length < 8) return null;
      var ty = (/ typ (\w+)/.exec(str) || [])[1] || '', addr = f[4] || '', port = +f[5] || 0;
      return { type: ty, proto: (f[2] || '').toLowerCase(), v6: addr.indexOf(':') >= 0, mdns: /\.local$/i.test(addr), addr: addr, port: port, tcp: /tcptype/.test(str) };
    }
    function candAdd(set, c) {
      var x = candInfo(c); if (!x || !x.type) return;
      var k = x.type + (x.mdns ? '·mdns' : x.v6 ? '·v6' : '·v4') + (x.proto === 'tcp' ? '·tcp' : '');
      set[k] = (set[k] | 0) + 1;
      if (x.type === 'srflx' && !x.v6) { set._sx = set._sx || {}; set._sx[x.addr + ':' + x.port] = 1; }
    }
    // [w40] máy chủ ICE: STUN của Google + Cloudflare (hai mạng khác nhau, một bên bị chặn vẫn có bên kia), TURN miễn phí không cần
    // tài khoản (Open Relay – khoá tĩnh công khai, chỉ dùng khi không nối thẳng được), hoặc HUBNET_ICE của chủ web (máy chủ trả về)
    var turnP = null;
    function turnFree() {
      if (turnP) return turnP;
      turnP = Promise.resolve(null);
      try {
        if (mock || !TURN_FREE || !root.crypto || !root.crypto.subtle || !root.TextEncoder || /[?&#]noturn=1/.test(root.location.href)) return turnP;
        // TURN REST (coturn use-auth-secret): tên = hạn-dùng:tên, mật khẩu = base64(HMAC-SHA1(khoá, tên))
        var user = (Math.floor(now() / 1000) + 6 * 3600) + ':chilien', enc = new TextEncoder();
        turnP = root.crypto.subtle.importKey('raw', enc.encode(TURN_FREE.secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
          .then(function (k) { return root.crypto.subtle.sign('HMAC', k, enc.encode(user)); })
          .then(function (sig) { var b = new Uint8Array(sig), x = ''; for (var i = 0; i < b.length; i++) x += String.fromCharCode(b[i]); return [{ urls: TURN_FREE.urls, username: user, credential: root.btoa(x) }]; })
          .catch(function () { return null; });
      } catch (e) { turnP = Promise.resolve(null); }
      return turnP;
    }
    var iceDef = null; // cấu hình mặc định đã có (STUN + TURN miễn phí) – dùng đồng bộ cho pc ấm
    // [w42] chủ web bật TURN gần (Cloudflare, netlify/lib/ice.mjs) → máy biên trả khoá trong lời hỏi {op:'p'} – dùng thay TURN miễn phí
    var edgeIce = null;
    function iceCfg() {
      if (S && S.ice) return Promise.resolve(S.ice);
      if (iceDef) return Promise.resolve(iceDef);
      var ep = mock ? Promise.resolve(false) : edgeProbe();
      return Promise.race([Promise.all([turnFree(), ep]), new Promise(function (r) { setTimeout(r, 400); })]).then(function (x) {
        if (!x) return edgeIce ? STUN.concat(edgeIce) : STUN; // chưa xong trong 0,4 s: không chờ thêm (lần sau dùng bản đủ)
        var c = edgeIce ? STUN.concat(edgeIce) : x[0] ? STUN.concat(x[0]) : STUN; iceDef = c; return c;
      });
    }
    // [w42] pc "ấm" của chủ phòng: tạo sẵn với iceCandidatePoolSize – trình duyệt gom địa chỉ (STUN, TURN) TRƯỚC khi khách gửi lời mời,
    // nên lời đáp đi ngay (không chờ ~0,2–2,5 s gom địa chỉ). Làm mới 25 s một lần (địa chỉ NAT có hạn).
    var warm = null;
    function warmUp() {
      if (mock || !root.RTCPeerConnection) return;
      if (warm && now() - warm.t < 25000) return;
      var old = warm; warm = null; if (old) try { old.pc.close(); } catch (e) { /* */ }
      iceCfg().then(function (cfg) {
        if (warm || !S || S.ended) return;
        try { warm = { pc: new RTCPeerConnection({ iceServers: cfg, bundlePolicy: 'max-bundle', iceCandidatePoolSize: 1 }), t: now(), cfg: cfg }; } catch (e) { warm = null; }
      });
    }
    function takeWarm(cfg) { var w = warm; warm = null; if (w && w.cfg === cfg && now() - w.t < 30000 && w.pc.signalingState === 'stable') return w.pc; if (w) try { w.pc.close(); } catch (e) { /* */ } return null; }
    function rtcLink() {
      var L = { open: false, closed: false, late: [], rem: [], snap: false, fast: null, lc: {}, rc: {}, t0: now(), tSx: 0 }, pc = null, dc = null, fc = null, failT = 0;
      function bindDc(ch) {
        dc = ch;
        ch.onopen = function () { if (L.closed) return; L.open = true; L.tOpen = now(); if (L.onopen) L.onopen(); };
        ch.onmessage = function (e) { if (L.onmsg && typeof e.data === 'string') L.onmsg(e.data); };
        ch.onclose = function () { gone(); };
      }
      // [w42] kênh nhanh: không thứ tự + không gửi lại; bên kia cũ không có kênh này → chỉ dùng khi bên kia báo hỗ trợ (hb v ≥ 2)
      function bindFast(ch) {
        fc = ch; L.fast = ch; try { ch.binaryType = 'arraybuffer'; } catch (e) { /* */ }
        ch.onmessage = function (e) { if (L.onfast && !L.closed) L.onfast(e.data); };
      }
      function mkFast() { try { bindFast(pc.createDataChannel('f', { negotiated: true, id: FAST_ID, ordered: false, maxRetransmits: 0 })); } catch (e) { fc = null; } }
      function gone() { if (L.closed) return; L.closed = true; L.open = false; clearTimeout(failT); try { pc && pc.close(); } catch (e) { /* */ } if (L.onclose) L.onclose(); }
      // [w42] ICE hỏng khi đang chơi (đổi mạng, mất sóng): chưa đóng ngay – cho khách khởi động lại ICE (iceRestart) trong 10 giây;
      // DataChannel/SCTP giữ nguyên qua lần khởi động lại → không phải dựng lại đường nối, không mất tin
      function bad() {
        if (L.closed) return;
        if (!L.open || !L.onice) { L.failed = true; return gone(); }
        if (!failT) failT = setTimeout(function () { failT = 0; if (L.ice === 'failed' || L.ice === 'disconnected' || L.state === 'failed') { L.failed = true; gone(); } }, 10000);
      }
      function mk(cfg, w) {
        if (L.closed) throw new Error('closed');
        pc = w || new RTCPeerConnection({ iceServers: cfg, bundlePolicy: 'max-bundle' });
        L.pc = pc; L.warm = !!w;
        pc.addEventListener('connectionstatechange', function () { L.state = pc.connectionState; if (pc.connectionState === 'failed') bad(); else if (pc.connectionState === 'connected') { clearTimeout(failT); failT = 0; } });
        pc.addEventListener('iceconnectionstatechange', function () {
          var st = pc.iceConnectionState; L.ice = st;
          if (st === 'connected' || st === 'completed') { clearTimeout(failT); failT = 0; if (!L.tIce) L.tIce = now(); }
          if (L.onice) L.onice(st);
          if (st === 'failed') bad();
        });
        pc.addEventListener('icecandidate', function (e) {
          if (e.candidate && e.candidate.candidate) { candAdd(L.lc, e.candidate.candidate); if (!L.tSx && / typ srflx/.test(e.candidate.candidate)) L.tSx = now(); }
          // địa chỉ đến sau khi đã chụp lời mời/đáp → gửi riêng (gom 120 ms; e.candidate = null: hết)
          if (!L.snap || L.closed) return;
          if (e.candidate && e.candidate.candidate) L.late.push({ candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex, usernameFragment: e.candidate.usernameFragment });
          if (!L.lateT) L.lateT = setTimeout(function () { L.lateT = 0; if (!L.onlate || L.closed) return; var c = L.late; L.late = []; if (c.length) L.onlate(c); }, e.candidate ? 120 : 0);
        });
        pc.ondatachannel = function (e) { if (e.channel && e.channel.label !== 'f') bindDc(e.channel); };
        return pc;
      }
      // [w44] chế độ đơn giản (công tắc khẩn): gom địa chỉ như bản w39/w41 (tới 2,5 s, 350 ms sau địa chỉ công khai đầu tiên)
      function local(ms) { return waitIce(pc, L.simple ? 2500 : ms || 1500, L.simple ? 350 : 150).then(function () { L.snap = true; var d = pc.localDescription; return { type: d.type, sdp: d.sdp }; }); }
      function remSdp(d) { if (d && typeof d.sdp === 'string') d.sdp.split(/\r?\n/).forEach(function (ln) { if (/^a=candidate:/.test(ln)) candAdd(L.rc, ln); }); }
      function addRem() { if (!pc || !pc.remoteDescription) return; var c = L.rem; L.rem = []; c.forEach(function (x) { pc.addIceCandidate(x).catch(function () { /* mDNS không phân giải được… */ }); }); }
      L.offer = function () { return iceCfg().then(function (cfg) { mk(cfg); bindDc(pc.createDataChannel('hub', { ordered: true })); mkFast(); return pc.createOffer(); }).then(function (o) { return pc.setLocalDescription(o); }).then(function () { return local(); }); };
      L.answer = function (d) { remSdp(d); return iceCfg().then(function (cfg) { mk(cfg, L.simple ? null : takeWarm(cfg)); mkFast(); return pc.setRemoteDescription(d); }).then(function () { addRem(); return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); }).then(function () { return local(); }); };
      // [w44] lời đáp trùng (tới qua cả hai đường) / tới muộn khi pc không còn chờ lời đáp → bỏ qua, không ném lỗi (lỗi làm đóng đường)
      L.accept = function (d) { if (!pc || pc.signalingState !== 'have-local-offer') return Promise.resolve(); remSdp(d); return pc.setRemoteDescription(d).then(addRem); };
      // mô tả hiện tại (gồm mọi địa chỉ đã gom tới giờ) – lời mời dựng sẵn lúc đang vào phòng: gửi bản mới nhất, khỏi trickle lại
      L.cur = function () { var d = pc && pc.localDescription; L.late = []; return d ? { type: d.type, sdp: d.sdp } : null; };
      // [w42] khởi động lại ICE (đổi mạng giữa trận): khách tạo lời mời mới cùng pc, chủ phòng trả lời cùng pc
      L.restartOffer = function () { if (!pc || L.closed) return Promise.reject(new Error('closed')); L.snap = false; return pc.createOffer({ iceRestart: true }).then(function (o) { return pc.setLocalDescription(o); }).then(function () { return local(1000); }); };
      L.restartAnswer = function (d) { if (!pc || L.closed) return Promise.reject(new Error('closed')); L.snap = false; remSdp(d); return pc.setRemoteDescription(d).then(function () { addRem(); return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); }).then(function () { return local(1000); }); };
      L.addRemote = function (list) { for (var i = 0; i < list.length && i < 30; i++) if (list[i] && typeof list[i].candidate === 'string') { candAdd(L.rc, list[i].candidate); L.rem.push(list[i]); } addRem(); };
      L.send = function (s) { if (dc && dc.readyState === 'open') { try { dc.send(s); return true; } catch (e) { /* */ } } return false; };
      L.fastOk = function () { return !!(fc && fc.readyState === 'open'); };
      // kênh nhanh nghẽn (bufferedAmount lớn) → bỏ gói này (gói sau mới hơn) thay vì xếp hàng làm trễ
      L.sendFast = function (s) { if (!fc || fc.readyState !== 'open') return false; if (fc.bufferedAmount > FAST_BUF) return true; try { fc.send(s); return true; } catch (e) { return false; } };
      L.buffered = function () { return (dc ? dc.bufferedAmount : 0) + (fc ? fc.bufferedAmount : 0); };
      L.close = function (silent) { if (silent) L.onclose = null; try { if (fc) fc.close(); if (dc) dc.close(); } catch (e) { /* */ } gone(); };
      L.kill = function () { L.onclose = null; L.closed = true; L.open = false; try { pc && pc.close(); } catch (e) { /* */ } }; // ngắt không báo (thử mất mạng)
      // [w40] đường đang dùng thật (getStats): loại địa chỉ hai đầu (host = cùng mạng LAN, srflx/prflx = qua Internet, relay = TURN), giao thức, RTT
      L.stats = function () {
        if (!pc || !pc.getStats) return Promise.resolve(null);
        return pc.getStats().then(function (st) {
          var pair = null, byId = {}, dcs = { sent: 0, recv: 0 };
          st.forEach(function (r) { byId[r.id] = r; });
          st.forEach(function (r) { if (r.type === 'transport' && r.selectedCandidatePairId && byId[r.selectedCandidatePairId]) pair = byId[r.selectedCandidatePairId]; });
          if (!pair) st.forEach(function (r) { if (r.type === 'candidate-pair' && r.state === 'succeeded' && (r.selected || r.nominated) && (!pair || r.bytesReceived > pair.bytesReceived)) pair = r; });
          if (!pair) return null;
          var lc = byId[pair.localCandidateId] || {}, rc = byId[pair.remoteCandidateId] || {};
          var ip6 = function (c) { var a = c.address || c.ip || ''; return a.indexOf(':') >= 0; };
          return { lt: lc.candidateType || '', rt: rc.candidateType || '', proto: lc.protocol || '', v6: ip6(lc) || ip6(rc), rtt: pair.currentRoundTripTime != null ? Math.round(pair.currentRoundTripTime * 1000) : 0, relayProto: lc.relayProtocol || '',
            relayUrl: lc.url || '', bs: pair.bytesSent | 0, br: pair.bytesReceived | 0, req: pair.requestsSent | 0, rsp: pair.responsesReceived | 0, dc: dcs };
        }).catch(function () { return null; });
      };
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
        while (L.hold[L.rin + 1]) { var b = L.hold[L.rin + 1]; delete L.hold[++L.rin]; give(b); if (L.closed) return; if (L.ondrain) L.ondrain(); }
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
      L.flushed = function () { return !L.q.length && !L.retry.length; };
      L.drainTo = function (fn) { var q = L.q; L.q = []; L.qb = 0; q.forEach(fn); }; // [w40] tin chưa gửi → đi đường thẳng mới
      L.send = function (str) { if (!L.open || L.closed) return false; L.q.push(str); L.qb += str.length; pumpSoon(); return true; };
      L.close = function (silent) { if (silent) L.onclose = null; if (L.closed) return; L.closed = true; L.open = false; L.q = []; L.retry = []; if (L.onclose) L.onclose(); };
      L.kill = function () { L.onclose = null; L.closed = true; L.open = false; L.q = []; L.retry = []; };
      L.offer = L.answer = L.accept = function () { return Promise.resolve(null); };
      return L;
    }
    // ================= [w40] Chuyển tiếp nhanh qua Edge Function (máy chủ biên gần người chơi) =================
    // Gửi: POST {op:'s'} (một lượt gọi đang chạy, các tin mới gộp vào lượt sau; tin chỉ bỏ khi bên kia xác nhận đã nhận → mất câu trả lời
    // không mất tin). Nhận: luồng NDJSON {op:'r'} chạy liên tục (máy biên đẩy tin xuống ngay khi bên kia ghi), mở luồng mới trước khi
    // luồng cũ hết; trình duyệt/proxy không đọc được luồng → long-poll. Ping đo ngoài hàng đợi (hb/ha) = độ trễ thật của đường đi.
    // [w42] tối đa 2 lượt gửi cùng lúc, cách nhau ≥ 25 ms (trước: 1 lượt, ≥ 60 ms) – tin mới không phải chờ lượt trước về mới đi;
    // máy chủ bỏ trùng theo số thứ tự nên hai lượt chồng nhau vẫn an toàn
    var EGAP = 25, EPAR = 2, EACK = 150, EDEAD = 8000;
    // [w44] hạn giờ: lời hỏi 2,5 s (trước 8 s – máy biên treo thì sảnh chờ đợi lâu mới biết), gửi 8 s, luồng nhận 15 s
    function ecall(body, keep, sig2) {
      var to = false, ac = root.AbortController ? new AbortController() : null, tm = ac ? setTimeout(function () { to = true; try { ac.abort(); } catch (e) { /* */ } }, body.op === 'r' ? 15000 : body.op === 'p' ? 2500 : 8000) : 0;
      if (sig2 && ac) sig2.ab = function () { try { ac.abort(); } catch (e) { /* */ } };
      var f; try { f = fetch(EDGE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', credentials: 'omit', keepalive: !!keep, signal: ac ? ac.signal : undefined }); } catch (e) { f = Promise.reject(e); }
      return f.then(function (r) { clearTimeout(tm); if (r.status === 404 || r.status === 405) return { err: 'noedge', st: r.status }; return r; }, function () { clearTimeout(tm); return { err: to ? 'timeout' : 'net' }; });
    }
    // [w44] đọc JSON của máy biên: trang HTML (lỗi 500/502 của Netlify, luật chuyển hướng nuốt đường dẫn) → {err:'html'}
    function ejson(r) {
      if (!r || r.err || !r.json) return Promise.resolve(r || { err: 'net' });
      var st = r.status | 0, ct = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
      if (/html/i.test(ct)) { try { r.body && r.body.cancel && r.body.cancel(); } catch (e) { /* */ } return Promise.resolve({ err: 'html', st: st }); }
      return r.json().then(function (o) { if (!o || typeof o !== 'object') return { err: 'html', st: st }; if (st >= 500 && !o.err) o.err = 'server'; if (st >= 500) o.st = st; return o; }, function () { return { err: st >= 500 ? 'server' : 'html', st: st }; });
    }
    function lid16() { var a = new Uint8Array(12), x = ''; try { root.crypto.getRandomValues(a); } catch (e) { for (var j = 0; j < 12; j++) a[j] = Math.floor(Math.random() * 256); } for (var i = 0; i < 12; i++) x += (a[i] % 36).toString(36); return x + rid().slice(0, 4).replace(/[^a-z0-9]/g, 'x'); }
    // có Edge Function không (bản đăng không có thư mục edge-functions / máy chủ khác → 404) – hỏi một lần mỗi trang
    var lpKnown = (function () { try { return root.sessionStorage.getItem('hubnet:lp') === '1'; } catch (e) { return false; } })();
    var edgeP = null, edgeKnown; // edgeKnown: kết quả đã biết (đồng bộ) – [w42] hỏi ngay khi mở sảnh, trước khi tạo/vào phòng
    // [w42] mốc thời gian của lần nối gần nhất (bảng Kiểm tra mạng + đo đạc): tạo/vào phòng → lời mời → lời đáp → ICE → kênh mở
    var TL = { t0: 0, ev: [] };
    function mark(k) { if (TL.t0 && TL.ev.length < 40) TL.ev.push([k, now() - TL.t0]); }
    // [w44] edgeWhy: vì sao không dùng Edge (mã ngắn hiện trong bảng lỗi / Kiểm tra mạng): noedge (404) · html (trang lỗi HTML) ·
    // server (5xx) · timeout · net (CORS/CSP/mạng chặn) · store:<lỗi> (kho Blobs trên Edge hỏng) · off (chủ web tắt) · kill (công tắc
    // khẩn trên máy / Edge vừa hỏng trong 10 phút qua) · dead (hỏng giữa chừng)
    var edgeWhy = '';
    function edgeProbe() {
      if (mock) return Promise.resolve(false);
      if (!edgeP && (simpleWanted() || edgeRecentBad())) { edgeWhy = simpleWanted() ? 'kill' : 'recent'; edgeP = Promise.resolve(false); edgeKnown = false; }
      if (!edgeP) edgeP = ecall({ op: 'p' }).then(ejson).then(function (o) {
        if (!o || o.err) { edgeWhy = (o && o.err) || 'err'; if (o && o.st && edgeWhy !== 'noedge') edgeWhy += o.st; return false; }
        if (Array.isArray(o.ice) && o.ice.length && !/[?&#]noturn=1/.test(root.location.href)) edgeIce = o.ice.filter(function (x) { return x && x.urls; }).slice(0, 4);
        if (o.off) { edgeWhy = 'off'; return false; }
        if (o.bl === 0) { edgeWhy = 'store:' + String(o.be || 'err').slice(0, 24); return false; } // [w44] máy biên chạy nhưng kho Blobs hỏng
        if (!(o.ok && o.v >= 1)) { edgeWhy = 'bad'; return false; }
        edgeWhy = ''; return true;
      }).then(function (ok) { edgeKnown = ok; return ok; });
      return edgeP;
    }
    // [w44] công tắc khẩn: ?netsimple=1 · localStorage hubnet:simple=1 · máy chủ trả simple:1 (biến HUBNET_SIMPLE trên Netlify) →
    // dùng đúng đường w39 (mai mối + chuyển tiếp qua Function, pc mới, không Edge, không gom sẵn)
    var srvSimple = false;
    function simpleWanted() { if (srvSimple) return true; try { return /[?&#]netsimple=1/.test(root.location.href) || root.localStorage.getItem('hubnet:simple') === '1' || /[?&#]netsimple=1/.test(root.parent.location.href); } catch (e) { return false; } }
    function edgeRecentBad() { try { var t0 = +root.sessionStorage.getItem('hubnet:edgebad') || 0; return now() - t0 < 600000; } catch (e) { return false; } }
    // Edge hỏng thật trong phiên này → tắt Edge cho phiên + nhớ 10 phút (lần nối sau đi thẳng đường Function, không thử lại đường hỏng)
    function edgeDown(why) {
      if (!S || S.edgeBad) return;
      S.edgeBad = true; S.edgeWhy = why || 'dead'; edgeWhy = edgeWhy || S.edgeWhy; mark('edge-off:' + S.edgeWhy);
      try { if (navigator.onLine !== false) root.sessionStorage.setItem('hubnet:edgebad', String(now())); } catch (e) { /* */ }
      edgeP = Promise.resolve(false); edgeKnown = false;
      for (var k in S.sig) { var E = S.sig[k]; if (E && !E.closed) E.close(true); } S.sig = {};
      // khách đang chờ đường chuyển tiếp Edge chưa thông → đổi sang đường Function ngay
      var s = S; if (!s.isHost) setTimeout(function () { var p = s.peers[0]; if (S === s && !s.ended && p && p.link && p.link.edge && !p.link.open) { p.link.failed = true; p.relayAsk = 0; goRelay(p); } }, 0);
    }
    // o (w42): { sig: đường mai mối (lid của ghế – dùng lại sau khi tải lại trang: hỏi số thứ tự máy chủ đang giữ trước khi gửi),
    //           st: bước đọc của luồng nhận (ms) }
    function edgeLink(to, lid, o) {
      o = o || {};
      var s = S, side = s.isHost ? 'h' : 'g', code = s.code;
      var L = { open: false, closed: false, relay: true, edge: true, sig: !!o.sig, lid: lid, to: to, out: [], ob: 0, oseq: 0, srvS: 0, rin: 0, peerA: 0, hbP: 0, haP: 0, myHb: 0, peerHb: 0, peerHa: 0,
        inF: 0, more: false, postAt: 0, errs: 0, okAt: now(), okN: 0, serr: 0, t0: now(), waitTill: 0, ackSent: 0, rs: 0, rerr: 0, lp: false, pT: 0, aT: 0, offUntil: 0, peerAt: 0, ready: !o.sig, posts: 0 };
      L.openNow = function () { if (L.open || L.closed) return; L.open = true; if (L.onopen) L.onopen(); };
      L.send = function (str) { if (!L.open || L.closed) return false; L.out.push([++L.oseq, str]); L.ob += str.length; post(); return true; };
      L.sendFast = function (str) { return L.send(str); };
      L.ping = function () { if (L.closed) return; L.myHb = L.hbP = now(); post(); };
      L.backlog = function () { var n = 0; for (var i = 0; i < L.out.length; i++) if (L.out[i][0] > L.srvS) n += L.out[i][1].length; return n; };
      L.flushed = function () { return !L.out.length; };
      L.drainTo = function () { /* mọi tin đã có số thứ tự – vẫn đi đường này tới hết */ };
      L.close = function (silent) { if (silent) L.onclose = null; if (L.closed) return; L.closed = true; L.open = false; abortAll(); if (L.onclose) L.onclose(); };
      L.kill = function () { L.onclose = null; L.closed = true; L.open = false; abortAll(); };
      // [w44] tin chưa được bên kia xác nhận (chuyển sang nối thẳng: gửi lại trên đường thẳng – bên nhận bỏ trùng theo số)
      L.unacked = function () { return L.ready ? L.out.filter(function (x) { return x[0] > L.peerA; }) : []; };
      L.takeRq = function (q, str) { if (L.closed || q !== L.rin + 1 || typeof str !== 'string') return; L.rin = q; L.peerAt = now(); if (L.onmsg) L.onmsg(str); post(); };
      L.keepFlush = function () { if (L.out.length) ecall({ op: 's', c: code, l: lid, s: side, q: L.out.filter(function (x) { return x[0] > L.srvS; }).slice(-20), a: L.rin, x: 1 }, true); };
      L.offer = L.answer = L.accept = function () { return Promise.resolve(null); };
      var aborts = [];
      L.abort = function () { aborts.slice().forEach(function (o) { if (o.ab) o.ab(); }); }; // thử mất mạng
      function abortAll() { clearTimeout(L.pT); clearTimeout(L.aT); aborts.forEach(function (o) { if (o.ab) o.ab(); }); aborts = []; }
      function later(ms) { if (!L.pT) L.pT = setTimeout(function () { L.pT = 0; post(); }, Math.max(1, ms)); }
      // [w44] đường chính hỏng (hoặc đường mai mối hỏng 2 lần, hoặc máy biên trả 404/HTML/lỗi kho) → tắt Edge cho phiên (edgeDown)
      function fail(why) {
        if (L.closed) return; L.failEdge = why || 'err';
        if (S === s) { if (L.sig && why === 'dead') s.sigFails = (s.sigFails | 0) + 1; if (!L.sig || why === 'noedge' || why === 'html' || why === 'store' || s.sigFails >= 2) edgeDown((L.sig ? 'sig-' : '') + L.failEdge); }
        L.failed = true; L.close();
      }
      // [w44] chưa từng gửi được lượt nào: 2 lỗi trong 3 s là đủ biết đường này không chạy (trước: phải im 8 s – mà dòng 'hi' của luồng nhận
      // còn làm mới mốc này nên kho hỏng thì không bao giờ bị coi là chết → kẹt mãi)
      // đã chạy rồi mà máy biên trả lỗi phía máy chủ (5xx/HTML/kho) liên tục > 3 s → hỏng; lỗi mạng phía máy (mất sóng) thì chờ 8 s như cũ
      // (chưa từng thấy kho chạy – không lượt gửi nào thành công, không dòng dữ liệu nào – mà đã ≥ 3 lỗi sau 3 s → hỏng)
      function deadNow() { var t = now(); return L.okN || L.goodAt ? ((t - L.okAt > EDEAD && L.errs > 4) || (L.srvErr >= 3 && t - L.okAt > 3000)) : (t - L.t0 > 3000 && L.errs + L.serr >= 3); }
      function post() {
        if (L.closed || S !== s) return;
        if (L.inF >= EPAR || (L.inF && !L.ready)) { L.more = true; return; }
        var t = now();
        if (s.offUntil && t < s.offUntil) return later(s.offUntil - t);
        if (t < L.waitTill) return later(L.waitTill - t);
        if (t - L.postAt < EGAP) return later(EGAP - (t - L.postAt));
        var q = [], n = 0;
        if (L.ready) for (var i = 0; i < L.out.length; i++) { var x = L.out[i]; if (x[0] <= L.srvS) continue; if (q.length && n + x[1].length > 60000) break; q.push(x); n += x[1].length; }
        var ackNow = L.rin !== L.ackSent;
        // lượt thứ hai song song chỉ khi có tin MỚI chưa nằm trong lượt đang chạy
        if (L.inF && !(q.length && q[q.length - 1][0] > (L.sentTop | 0))) { L.more = true; return; }
        if (L.ready && !q.length && !L.hbP && !L.haP && !(ackNow && L.ackDue)) { if (ackNow && !L.aT) L.aT = setTimeout(function () { L.aT = 0; L.ackDue = true; post(); }, EACK); return; }
        if (q.length) L.sentTop = Math.max(L.sentTop | 0, q[q.length - 1][0]);
        var body = { op: 's', c: code, l: lid, s: side, q: q, a: L.rin };
        var hb = L.hbP, ha = L.haP; if (hb) body.hb = hb; if (ha) body.ha = ha;
        L.inF++; L.postAt = t; L.hbP = 0; L.haP = 0; L.ackDue = false; clearTimeout(L.aT); L.aT = 0; var sentA = L.rin, hello = !L.ready;
        var tok = {}; aborts.push(tok); L.posts++;
        ecall(body, false, tok).then(ejson).then(function (r) {
          aborts.splice(aborts.indexOf(tok), 1);
          L.inF--; if (L.closed || S !== s) return;
          if (!r || r.err) {
            if (r && (r.err === 'noedge' || r.err === 'bad' || r.err === 'full' || (r.err === 'html' && r.st < 500))) return fail(r.err);
            if (hb && !L.hbP) L.hbP = hb; if (ha && !L.haP) L.haP = ha;
            L.sentTop = L.srvS; // gửi lại từ chỗ máy chủ đã lưu
            L.errs++; L.waitTill = now() + Math.min(2000, 80 * Math.pow(1.7, L.errs));
            if (r && r.err !== 'net' && r.err !== 'timeout' && r.err !== 'rate') L.srvErr = (L.srvErr | 0) + 1; else L.srvErr = 0;
            if (deadNow()) return fail(r && r.err === 'store' ? 'store' : 'dead');
            return post();
          }
          L.errs = 0; L.srvErr = 0; L.okAt = now(); L.okN++; L.ackSent = Math.max(L.ackSent, sentA);
          if (hello && !L.ready && typeof r.s === 'number') { // [w42] đường mai mối dùng lại (trang tải lại): đánh số tiếp từ số máy chủ đang giữ
            L.ready = true; var base = r.s; L.oseq = base; L.srvS = base; L.sentTop = base;
            for (var u = 0; u < L.out.length; u++) L.out[u][0] = ++L.oseq;
          } else if (typeof r.s === 'number') L.srvS = Math.max(L.srvS, r.s);
          got(r);
          var left = false; for (var j = 0; j < L.out.length; j++) if (L.out[j][0] > L.srvS) { left = true; break; }
          if (left || L.more || L.hbP || L.haP) { L.more = false; post(); }
        });
      }
      // phần của bên kia (từ câu trả lời gửi hoặc từ luồng nhận)
      function got(r) {
        if (!r || L.closed) return;
        if (r.a > L.peerA && L.ready) { L.peerA = r.a; while (L.out.length && L.out[0][0] <= r.a) L.ob -= L.out.shift()[1].length; }
        var m = r.m || [], fresh = false;
        for (var i = 0; i < m.length; i++) {
          var x = m[i]; if (!x || x[0] <= L.rin) continue;
          L.rin = x[0]; fresh = true;
          if (!L.open) L.openNow();
          if (L.onmsg && !L.closed) L.onmsg(x[1]);
          if (L.closed) return;
        }
        if (fresh) { L.peerAt = now(); if (L.onpeer) L.onpeer(); post(); }
        if (r.hb && r.hb !== L.peerHb) { L.peerHb = r.hb; L.haP = r.hb; L.peerAt = now(); if (!L.open) L.openNow(); if (L.onpeer) L.onpeer(); post(); }
        if (r.ha && r.ha !== L.peerHa) { L.peerHa = r.ha; L.peerAt = now(); if (r.ha === L.myHb && L.onrtt) L.onrtt(now() - r.ha); if (L.onpeer) L.onpeer(); }
      }
      // luồng nhận
      function stream() {
        if (L.closed || S !== s || L.rs >= 2) return;
        if (s.offUntil && now() < s.offUntil) { setTimeout(stream, s.offUntil - now()); return; }
        L.rs++;
        if (lpKnown) L.lp = true;
        var lp = L.lp, tok = {}, hi = false, nextT = 0, succ = false, done = false; aborts.push(tok);
        var body = { op: 'r', c: code, l: lid, s: side, a: L.rin }; if (lp) body.lp = 1; if (o.st) body.st = o.st;
        // luồng bị gom (CDN/proxy giữ lại tới khi luồng xong – không thấy dòng đầu) → long-poll. [w44] 3,5 → 2 s, nhớ cho cả thẻ
        var guard = lp ? 0 : setTimeout(function () { if (!hi && !done) { L.lp = true; lpKnown = true; try { root.sessionStorage.setItem('hubnet:lp', '1'); } catch (e) { /* */ } if (tok.ab) tok.ab(); } }, 2000);
        function line(str) {
          if (!str) return; var o; try { o = JSON.parse(str); } catch (e) { return; }
          if (o.hi) { hi = true; L.rerr = 0; if (o.d && !nextT && !succ) nextT = setTimeout(function () { nextT = 0; succ = true; stream(); }, Math.max(1000, o.d - 900)); return; } // luồng sau mở trước khi luồng này hết: không hở
          if (o.err) { if (o.err === 'bad') fail('bad'); return; }
          if (o.se) { L.serr++; if (deadNow()) fail('store'); return; } // [w44] máy biên không đọc được kho
          if (o.k) { if (L.okN) L.okAt = Math.max(L.okAt, now() - 1000); return; }
          if (typeof o.a === 'number') { L.goodAt = now(); L.serr = 0; } // dòng dữ liệu thật: kho đọc được
          got(o);
        }
        function end(err) {
          if (done) return; done = true; clearTimeout(guard); L.rs--; aborts.splice(aborts.indexOf(tok), 1);
          if (L.closed || S !== s) return;
          if (nextT) { clearTimeout(nextT); nextT = 0; }
          if (err) { if (succ) return; L.rerr++; if ((L.rerr > 6 && now() - L.okAt > EDEAD) || (!L.okN && L.rerr >= 3 && now() - L.t0 > 3000)) return fail('dead'); setTimeout(stream, Math.min(2500, 120 * Math.pow(1.6, L.rerr))); return; }
          L.rerr = 0;
          if (!succ) { succ = true; stream(); } // luồng sau chưa mở (luồng này hết sớm / long-poll) → mở ngay
        }
        ecall(body, false, tok).then(function (res) {
          if (!res || res.err) { if (res && res.err === 'noedge') return fail('noedge'); return end(true); }
          if (!res.ok) { try { res.body && res.body.cancel && res.body.cancel(); } catch (e) { /* */ } return end(true); }
          var ct = (res.headers && res.headers.get && res.headers.get('content-type')) || '';
          if (/html/i.test(ct)) { try { res.body && res.body.cancel && res.body.cancel(); } catch (e) { /* */ } return fail('html'); } // [w44] trang HTML thay vì luồng tin
          if (lp || !res.body || !res.body.getReader || !root.TextDecoder) {
            if (!lp) L.lp = true;
            return res.text().then(function (t) { hi = true; t.split('\n').forEach(line); end(false); }, function () { end(true); });
          }
          var rd = res.body.getReader(), dec = new TextDecoder(), buf = '';
          (function rdl() {
            rd.read().then(function (x) {
              if (x.done) { if (buf) line(buf); return end(!hi); }
              buf += dec.decode(x.value, { stream: true });
              var k; while ((k = buf.indexOf('\n')) >= 0) { line(buf.slice(0, k)); buf = buf.slice(k + 1); }
              if (!L.closed) rdl(); else end(false);
            }, function () { end(true); });
          })();
        });
      }
      setTimeout(function () { stream(); post(); }, 0);
      return L;
    }
    function flushNow(keep) {
      if (!S || mock) return Promise.resolve();
      for (var ek in S.peers) { var ep = S.peers[ek]; [ep.link, ep.oldRl].forEach(function (L) { if (L && L.edge && !L.closed) L.keepFlush(); }); } // [w40] lời chào cuối qua đường Edge
      var out = []; relayLinks().forEach(function (L) { var b; while (out.length < 8 && (b = L.take())) out.push({ to: L.to, d: b }); });
      if (!out.length) return Promise.resolve();
      var s = S, body = { a: 'x', code: s.code, tok: s.tok, out: out };
      return call(body, keep).then(function (r) { if (!keep && r && (r.err === 'net' || r.err === 'server')) return call(body); }); // lỗi tạm: thử lại một lần
    }
    // đường chuyển tiếp qua Function (vòng 'x'): đường chính + đường cũ đang xả nốt sau khi đã chuyển sang nối thẳng
    function relayLinks() { var a = []; if (!S) return a; for (var k in S.peers) { var p = S.peers[k]; if (p.link && p.link.relay && !p.link.edge && !p.link.closed) a.push(p.link); if (p.oldRl && !p.oldRl.edge && !p.oldRl.closed) a.push(p.oldRl); } return a; }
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
      if (s.isHost && Array.isArray(r.sl)) s.sl = r.sl; // [w42] mã đường mai mối nhanh (đổi khi ghế có người mới)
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
        if (S === s && !s.ended) { if (m.d && /^(offer|answer|relay)/.test(m.d.type)) mark('f:' + m.d.type); onSignal(m.f, m.d); }
      });
      renderLobby();
    }
    function forceRelay() { try { return root.localStorage.getItem('hubnet:relay') === '1' || /[?&#]netrelay=1/.test(root.location.href) || /[?&#]netrelay=1/.test(root.parent.location.href); } catch (e) { return false; } }
    function anyRelay() { return relayLinks().length > 0; } // [w40] chỉ đường qua Function (đường Edge tự gửi/nhận, không cần vòng hỏi máy chủ)
    // khách: đổi đường nối với chủ phòng sang chuyển tiếp. [w40] Edge Function có (đã hỏi lúc vào phòng) → đường nhanh, không thì
    // Function cũ. Đường nối thẳng đang dựng dở KHÔNG bị bỏ: chạy tiếp ở nền (p.rtc), thông là tự chuyển sang (upgrade).
    function goRelay(p) {
      if (!S || S.isHost || p.relayAsk) return;
      if (S.edgeOk === undefined && !mock) { // chưa biết có Edge Function không (vừa vào phòng) → hỏi xong rồi mới chọn đường
        var s1 = S; p.relayAsk = now(); edgeProbe().then(function (ok) { if (S !== s1 || s1.ended) return; s1.edgeOk = ok; p.relayAsk = 0; goRelay(p); });
        return;
      }
      p.relayAsk = now(); p.useRelay = true; p.rlOkAt = 0; // [w39] lần sau nối lại đi thẳng đường máy chủ (mạng này chặn nối trực tiếp)
      var edge = !mock && S.edgeOk === true && !S.edgeBad && !S.simple;
      mark('relay:' + (edge ? 'edge' : 'fn'));
      var old = p.link, lid = (!edge && old && old.relay && !old.edge && !old.closed && p.lid) || (edge ? lid16() : rid());
      if (old && !old.relay) { if (!old.closed && !old.failed && old.pc) { p.rtc = old; p.rtcLid = p.lid; p.rtcAt = now(); bindRtc(p, old); } else old.close(true); }
      else if (old && old.lid !== lid) old.close(true);
      var L = p.link = edge ? edgeLink(0, lid) : relayLink(0, lid); p.lid = lid; p.openBy = 0;
      bindLink(p, L);
      setStatus(t('Mạng chặn nối trực tiếp – đang nối qua máy chủ…', 'Direct link blocked – connecting through the server…'));
      p.rlN = (p.rlN | 0) + 1; // [w44] số thứ tự lời xin (kèm mã phiên g): chủ phòng bỏ lời xin cũ tới sau lời xin mới (hai đường mai mối không giữ thứ tự)
      sig(0, { type: 'relay', lid: lid, name: myName(), e: edge ? 1 : 0, g: S.gid, n: p.rlN });
      schedulePoll(true);
      if (S.started) renderBar();
    }
    // ---- [w40] nối thẳng ở nền khi đang chuyển tiếp, rồi chuyển sang giữa trận ----
    function bindRtc(p, R) {
      R.onopen = function () { if (p.rtc === R && S) upgradeTo(p, R); };
      R.onmsg = function (str) { rtcMsg(p, R, str); };
      R.onclose = function () { if (p.rtc === R) { p.rtc = null; p.rtcEnd = now(); schedulePoll(); } if (p.standby === R) p.standby = null; };
      R.onlate = function (c) { if (S) sigP(p, { type: 'ice', lid: p.rtcLid, c: c }); };
    }
    // tin trên đường thẳng: 'sw' = bên kia vừa chuyển sang đường này, n = số gói cuối nó đã gửi qua đường chuyển tiếp → tin sau 'sw'
    // phải chờ đường chuyển tiếp giao hết tới n (đúng thứ tự tuyệt đối)
    function rtcMsg(p, R, str) {
      if (!S || (p.link !== R && p.rtc !== R)) return;
      var m; try { m = JSON.parse(str); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      p.last = now();
      if (m.k === 'rq') { var rq = p.link && p.link.edge ? p.link : p.oldRl; if (rq && rq.edge && rq.lid === m.l && rq.takeRq) rq.takeRq(m.q | 0, m.s); return; } // [w44]
      if (m.k === 'sw') {
        p.peerSw = true; var rl = p.link && p.link.relay ? p.link : p.oldRl;
        if (rl && !rl.closed && rl.rin < (m.n | 0) && (m.l == null || m.l === rl.lid)) { p.gateN = m.n | 0; p.gate = p.gate || []; p.gateAt = now(); }
        return;
      }
      if (p.gate) { p.gate.push(m); return; }
      onLinkMsg(p, m);
    }
    function gateCheck(p, force) {
      if (!p.gate) return;
      var rl = p.link && p.link.relay ? p.link : p.oldRl;
      if (!force && rl && !rl.closed && rl.rin < p.gateN) return;
      var g = p.gate; p.gate = null; p.gateN = 0;
      for (var i = 0; i < g.length && S; i++) onLinkMsg(p, g[i]);
    }
    function upgradeTo(p, R) {
      var old = p.link;
      if (!old || !old.relay || old.closed) { // không có đường chuyển tiếp: dùng luôn đường thẳng như bình thường
        p.rtc = null; if (old && old !== R) old.close(true);
        p.link = R; p.lid = p.rtcLid; bindLink(p, R); R.onmsg = function (str) { rtcMsg(p, R, str); }; R.onlate = function (c) { if (S) sigP(p, { type: 'ice', lid: p.lid, c: c }); };
        R.onopen(); return;
      }
      // đường thẳng đi qua TURN (máy trung gian xa) mà chậm hơn đường chuyển tiếp hiện tại → giữ làm dự phòng, không chuyển
      R.stats().then(function (st) {
        if (!S || p.rtc !== R || R.closed) return;
        var turn = st && (st.lt === 'relay' || st.rt === 'relay');
        if (turn && p.rtt && st.rtt && st.rtt > p.rtt * 0.85 && p.alive) { p.standby = R; p.rtc = null; R.onopen = null; return; }
        doUpgrade(p, R, st);
      });
    }
    function doUpgradeFromStandby(p, R) { // đường chuyển tiếp hỏng mà có đường thẳng (TURN) dự phòng đã thông → dùng luôn
      p.link = R; p.lid = p.rtcLid; p.rtc = null; bindLink(p, R); R.onmsg = function (str) { rtcMsg(p, R, str); }; p.alive = false; R.onopen();
    }
    function doUpgrade(p, R, st) {
      var old = p.link; if (!old || !old.relay) return;
      p.rtc = null; p.standby = null; p.oldRl = old; p.link = R; p.lid = p.rtcLid; p.via = 'direct'; p.path = st || null; p.rtt = 0; p.rttLast = null; p.jit = null; p.rttMin = 0; p.rtts = []; p.offs = []; p.upgraded = (p.upgraded | 0) + 1; p.upAt = now();
      R.onopen = null; bindDirect(p, R);
      R.onclose = function () { if (p.link === R && S) lost(p, R.failed); };
      R.onlate = function (c) { if (S) sigP(p, { type: 'ice', lid: p.lid, c: c }); };
      // [w44] đường Edge: tin chưa được xác nhận (vd lời 'go' bắt đầu ván – kho Edge chậm/hỏng) gửi lại trên đường thẳng, kèm số thứ tự
      // của đường Edge – bên nhận bỏ bản trùng. Trước đây chúng kẹt trên đường Edge hỏng: chủ phòng đã vào ván, khách chờ mãi.
      if (old.edge && old.unacked) old.unacked().forEach(function (x) { R.send(JSON.stringify({ k: 'rq', l: old.lid, q: x[0], s: x[1] })); });
      R.send(JSON.stringify({ k: 'sw', n: old.oseq | 0, l: old.lid })); // [w44] l: đường chuyển tiếp nào – bên kia chỉ chờ nếu đúng đường đó
      old.drainTo(function (str) { R.send(str); });
      if (S.isHost && S.started && S.map[p.sid] != null) R.send(JSON.stringify({ k: 'go', re: 1, you: S.map[p.sid], n: S.n, names: S.gnames, seed: S.seed, mode: S.mode })); // [w44] chắc chắn khách có lệnh bắt đầu
      sendLink(p, hbMsg());
      try { console.info('[Hub.net] chuyển sang nối thẳng', st); } catch (e) { /* */ }
      if (!p.alive) { p.alive = true; p.dropAt = 0; if (S.started) { var g = S.isHost ? S.map[p.sid] : 0; if (S.isHost) toGuests({ k: 'bk', s: g }, p.sid); evt('back', g); } }
      schedulePoll(); renderBar();
    }
    // đường chuyển tiếp cũ: đóng khi tin của mình đã tới hết VÀ bên kia cũng đã chuyển (hoặc quá 20 giây)
    function oldRlCheck(p) {
      var o = p.oldRl; if (!o) return;
      if (o.closed) { p.oldRl = null; gateCheck(p, true); return; }
      // [w44] đường chuyển tiếp phụ (xem 'relay' ở chủ phòng): khách vẫn dùng nó > 4 s mà không chuyển sang đường thẳng → khách không
      // dùng được đường thẳng → chủ phòng chuyển sang chuyển tiếp như khách
      if (o.side2 && S.isHost && !p.peerSw && (o.rin > 0 || o.peerAt) && now() - o.oldAt > 4000 && p.link && !p.link.relay) {
        var D = p.link; p.oldRl = null; o.side2 = false; p.link = o; p.rtc = D; p.rtcLid = p.lid; p.rtcAt = now(); p.lid = o.lid; bindRtc(p, D); mark('relay-promote');
        sendLink(p, hbMsg()); if (S.started) sendLink(p, { k: 'go', re: 1, you: S.map[p.sid], n: S.n, names: S.gnames, seed: S.seed, mode: S.mode });
        return;
      }
      if (o.side2) { if (p.peerSw || now() - o.oldAt > 20000) { p.oldRl = null; o.close(true); gateCheck(p, true); } return; }
      if (p.gate && now() - p.gateAt > 6000) gateCheck(p, true); // gói cũ không về nữa (hiếm) → giao tiếp, không treo
      if ((o.flushed() && p.peerSw && !p.gate) || now() - (o.oldAt || (o.oldAt = now())) > 20000) { p.oldRl = null; o.close(true); gateCheck(p, true); }
    }
    // khách: thử lại nối thẳng ở nền (lời mời mới) – mạng đổi (Wi-Fi ↔ 4G), địa chỉ IPv6 đến muộn…
    function bgRtc(p) {
      if (!S || S.isHost || mock || p.rtc || !p.link || !p.link.relay) return;
      var R = newLink(), lid = rid(); p.rtc = R; p.rtcLid = lid; p.rtcAt = now(); p.upN = (p.upN | 0) + 1;
      bindRtc(p, R);
      R.offer().then(function (desc) { if (p.rtc === R && S) sigP(p, { type: 'offer', lid: lid, desc: desc, name: myName(), up: 1 }); }).catch(function () { if (p.rtc === R) { p.rtc = null; R.close(true); } });
      schedulePoll(true);
    }
    // [w39] gửi thư mai mối (lời đáp, xin/nhận chuyển tiếp) – máy chủ lỗi tạm thời thì thử lại tối đa 4 lần
    function sig(to, d, n) {
      var s = S; if (!s) return Promise.resolve();
      if (!n) { d.i = rid(); sigEdge(to, d); } // [w44] mã thư: bản sao qua Edge và qua hộp thư Function là MỘT thư – bên nhận chỉ xử lý một lần // [w42] đường mai mối nhanh (máy chủ biên gần) – song song với hộp thư Function, cái nào tới trước dùng trước
      return call({ a: 'send', code: s.code, tok: s.tok, to: to, d: d }).then(function (r) {
        if (S !== s || s.ended || !r || !r.err) return r;
        if (r.err === 'nf' || r.err === 'gone' || r.err === 'auth' || r.err === 'bad' || (n | 0) >= 4) return r;
        return new Promise(function (res) { setTimeout(res, 400 + 400 * (n | 0)); }).then(function () { return sig(to, d, (n | 0) + 1); });
      });
    }
    function newLink() { return mock ? mockLink() : rtcLink(); }
    // ---- [w42] mai mối nhanh qua Edge Function: lời mời/đáp/địa chỉ ICE/xin chuyển tiếp đi ~50 ms (Singapore) thay vì ~0,3–1 s
    // (Function ở Mỹ + vòng hỏi hộp thư 0,3–1,5 s). Mỗi ghế một đường (mã sl do máy chủ mai mối cấp – chỉ chủ phòng và người ngồi ghế
    // đó biết). Chỉ mở khi đang cần nối (chờ khách, đang nối lại, ICE trục trặc); hộp thư Function vẫn chạy song song làm dự phòng.
    function sigEdge(to, d) { var E = S && S.sig[to]; if (E && !E.closed && E.open) try { E.send(JSON.stringify(d)); } catch (e) { /* */ } }
    function sigWanted(sid) {
      if (!S || S.ended || mock || S.edgeOk !== true || S.edgeBad || S.simple) return false;
      var p = S.peers[sid];
      if (S.isHost && !S.started && sid !== 1 && !p && !(S.onSrv && S.onSrv[sid])) return false; // phòng nhiều ghế: mở khi ghế có người
      if (S.isHost && S.started && S.map[sid] == null) return false;
      return !p || !p.alive || !!p.iceBadAt;
    }
    function sigTick() {
      if (!S || S.ended || mock) return;
      var ids = []; if (S.isHost) { for (var i = 1; i < S.max; i++) ids.push(i); } else ids.push(0);
      ids.forEach(function (sid) {
        var lid = S.isHost ? (S.sl && S.sl[sid]) : S.sl, L = S.sig[sid];
        if (typeof lid !== 'string' || !/^[a-z0-9]{10,24}$/.test(lid)) lid = null;
        if (L && (L.closed || L.lid !== lid)) { if (!L.closed) L.close(true); delete S.sig[sid]; L = null; }
        if (lid && sigWanted(sid)) { if (L) L.idleAt = 0; else openSig(sid, lid); }
        else if (L) { if (!L.idleAt) L.idleAt = now(); else if (now() - L.idleAt > 8000 && L.flushed()) { L.close(true); delete S.sig[sid]; } }
      });
    }
    function openSig(sid, lid) {
      var s = S, L = edgeLink(sid, lid, { sig: true, st: 60 }); // [w44] đọc kho thưa hơn (60 ms) – bớt nguy cơ bị Blobs giới hạn tần suất (429 → chờ 5 s)
      s.sig[sid] = L;
      L.onmsg = function (str) {
        if (S !== s || s.sig[sid] !== L) return;
        var d; try { d = JSON.parse(str); } catch (e) { return; }
        if (d && typeof d === 'object' && d.type !== 'rl') { if (/^(offer|answer|relay)/.test(d.type)) mark('e:' + d.type); onSignal(sid, d); }
      };
      L.onclose = function () { if (S === s && s.sig[sid] === L) delete s.sig[sid]; };
      L.openNow();
    }
    function sigUp() { if (!S) return false; for (var k in S.sig) { var L = S.sig[k]; if (L && !L.closed && L.posts && !L.errs && now() - L.okAt < 4000) return true; } return false; }
    // [w40] thư mai mối cho đường nối thẳng chạy nền: đi NGAY trên đường đang chơi (chuyển tiếp/nối thẳng) – không phải hỏi máy chủ
    // mai mối liên tục (tốn lượt gọi, chậm); chưa có đường nào sống thì qua máy chủ mai mối như cũ
    function sigP(p, d) { if (p && p.alive && p.link && p.link.open) { d.i = rid(); if (sendLink(p, { k: 'sg', d: d })) return Promise.resolve({ ok: 1 }); } return sig(p ? p.sid : 0, d); }

    // ================= Phiên phòng =================
    function Session(o) {
      return { code: o.code, tok: o.tok, sid: o.seat, isHost: o.seat === 0, max: o.max || 2, min: o.min || 2, mode: o.mode || '', slug: o.slug || H.slug,
        names: o.names || [], peers: {}, started: false, ended: false, me: 0, n: 0, seed: 0, map: {}, pollT: 0, pollGap: 500, polling: false, tick: 0, lostAt: 0,
        seen: {}, seenQ: [], ackQ: [], xIn: 0, xAt: 0, xT: 0, xWait: 0, xFail: 0,
        sl: o.sl || null, sig: {}, lanes: {}, fseq: {}, t0: now(), sigSeen: {}, sigQ: [], simple: !!o.simple, gid: rid() };
    }
    function peerName(sid) { return (S && S.names[sid]) || (sid === 0 ? t('Chủ phòng', 'Host') : t('Khách', 'Guest') + ' ' + sid); }
    function gseat(sid) { return S && S.started ? (S.map[sid] != null ? S.map[sid] : -1) : sid; }
    function sendLink(p, obj) { return p && p.link && p.link.open ? p.link.send(JSON.stringify(obj)) : false; }
    function toGuests(obj, exceptSid) { for (var k in S.peers) if (+k !== exceptSid) sendLink(S.peers[k], obj); }

    // ---- hỏi máy chủ định kỳ (chỉ khi đang chờ người vào / đang nối lại – chơi bình thường thì không gọi máy chủ) ----
    // [w44] chủ phòng mở đường Edge ngay khi khách xin, nhưng chưa nhận được gì của khách qua đó → vẫn hỏi hộp thư Function (khách có thể
    // đã bỏ Edge – kho hỏng – và xin đường Function; trước đây chủ phòng thôi hỏi máy chủ nên không bao giờ thấy lời xin đó)
    // + đường Edge đang trục trặc (lỗi, hoặc > 3 s không có gì của khách – khách ping 2 s một lần): hỏi hộp thư để thấy kịp lời xin đổi
    // sang đường Function của khách (Edge hỏng giữa trận)
    function unproven(p) { var L = p && p.link; return !!(L && L.edge && (!L.peerAt || L.errs > 0 || now() - L.peerAt > 3000)); }
    function needPoll() {
      if (!S || S.ended) return false;
      if (anyRelay()) return true;
      if (S.isHost) { if (!S.started) return true; for (var k in S.peers) if (!S.peers[k].alive || S.peers[k].iceBadAt || unproven(S.peers[k])) return true; return false; }
      return !S.peers[0] || !S.peers[0].alive || !!S.peers[0].iceBadAt;
    }
    // [w39] đang chờ nối (khách đã vào nhưng chưa thông) → hỏi dày (0,4 s); sảnh chờ trống → thưa dần tới 1,5 s (trước: 2,5 s –
    // lời mời/đáp WebRTC phải chờ lâu, khách tưởng hỏng và mời lại liên tục → "Đang kết nối…" mãi)
    function pending() {
      if (!S) return false;
      if (!S.isHost) return !S.peers[0] || !S.peers[0].alive || !!S.peers[0].iceBadAt;
      for (var k in S.peers) if (!S.peers[k].alive || S.peers[k].iceBadAt || unproven(S.peers[k])) return true;
      if (S.onSrv) for (var i = 1; i < S.onSrv.length; i++) if (S.onSrv[i] && !(S.peers[i] && S.peers[i].alive)) return true;
      return false;
    }
    function schedulePoll(fast) {
      if (!S || S.ended) return;
      if (fast) S.pollGap = 400;
      clearTimeout(S.pollT); S.pollT = 0;
      if (anyRelay()) { pump(); return; } // vòng chuyển tiếp nhận luôn thư mai mối
      if (!needPoll()) return;
      // [w42] đang chờ nối: 0,3 s (trước 0,4 s); đường mai mối nhanh đang chạy tốt → hộp thư Function chỉ còn là dự phòng (0,9 s)
      S.pollT = setTimeout(doPoll, fast ? 60 : pending() ? Math.min(sigUp() ? 900 : 300, S.pollGap) : S.pollGap);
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
      if (!d || typeof d !== 'object' || !S) return;
      // [w44] thư mai mối đi song song hai đường (Edge + hộp thư Function): bản sao tới sau bị bỏ. Trước đây bản sao 'relay' tới muộn
      // (sau khi đã chuyển sang nối thẳng) làm chủ phòng hạ đường thẳng đang chạy xuống "nền" rồi đóng sau 12 s → mất kết nối giữa trận;
      // bản sao 'answer' tới muộn làm khách đặt lại lời đáp lên pc đang chạy nền → lỗi → đóng mất đường nối thẳng.
      if (typeof d.i === 'string') { var sk = from + ':' + d.i; if (S.sigSeen[sk]) return; S.sigSeen[sk] = 1; S.sigQ.push(sk); if (S.sigQ.length > 600) delete S.sigSeen[S.sigQ.shift()]; }
      if (d.type === 'rl') {
        var rp = S.isHost ? S.peers[from] : (from === 0 ? S.peers[0] : null);
        if (rp && rp.oldRl && !rp.oldRl.edge && rp.oldRl.lid === d.lid) { rp.oldRl.recv(d); return; } // [w40] đường cũ đang xả nốt (đã chuyển sang nối thẳng)
        if (rp && rp.link && rp.link.relay && !rp.link.edge && rp.link.lid === d.lid) { rp.last = now(); rp.link.recv(d); if (rp.link && rp.link.open && !rp.alive && rp.link.onopen) rp.link.onopen(); }
        return;
      }
      // [w40] địa chỉ ICE đến muộn (trickle) cho đường nối thẳng đang dựng / đang chạy nền
      if (d.type === 'ice' && Array.isArray(d.c)) {
        var ip = S.isHost ? S.peers[from] : (from === 0 ? S.peers[0] : null);
        if (!ip) return;
        if (ip.rtc && ip.rtcLid === d.lid && ip.rtc.addRemote) ip.rtc.addRemote(d.c);
        else if (ip.link && !ip.link.relay && ip.lid === d.lid && ip.link.addRemote) ip.link.addRemote(d.c);
        else if (ip.standby && ip.link && ip.link.addRemote) { /* đường dự phòng đã thông */ }
        return;
      }
      if (S.isHost && d.type === 'relay' && from > 0) {
        if (S.started && S.map[from] == null) return;
        var q = S.peers[from] || (S.peers[from] = { sid: from, alive: false, last: 0 });
        if (d.name) S.names[from] = String(d.name).slice(0, 16);
        if (q.link && q.link.relay && q.lid === d.lid && !q.link.closed) { sig(from, { type: 'relayok', lid: d.lid, e: q.link.edge ? 1 : 0 }); return; } // hỏi lại: đường cũ vẫn dùng được
        if (typeof d.lid !== 'string' || (q.rlLids && q.rlLids[d.lid])) return; // [w44] lời xin cũ (đường đó đã bỏ / đã chuyển sang nối thẳng) tới muộn
        if (typeof d.g === 'string') { if (q.rlG !== d.g) { q.rlG = d.g; q.rlN = 0; } if ((d.n | 0) <= (q.rlN | 0)) return; q.rlN = d.n | 0; }
        (q.rlLids = q.rlLids || {})[d.lid] = 1;
        var edge = !!d.e && typeof d.lid === 'string' && /^[a-z0-9]{10,24}$/.test(d.lid);
        // [w44] đường thẳng của chủ phòng ĐÃ thông (khách xin chuyển tiếp ngay trước khi kênh bên đó mở – đua nhau): không hạ đường thẳng
        // xuống; mở đường chuyển tiếp phụ (nhận tin nếu khách lỡ gửi qua đó), khách sẽ tự chuyển sang đường thẳng ('sw')
        if (q.link && !q.link.relay && q.link.open && !q.link.closed && q.alive) {
          if (q.oldRl) q.oldRl.close(true);
          var R2 = edge ? edgeLink(from, d.lid) : relayLink(from, d.lid); bindLink(q, R2); q.oldRl = R2; R2.oldAt = now(); R2.side2 = true; R2.openNow();
          sig(from, { type: 'relayok', lid: d.lid, e: edge ? 1 : 0 }); mark('relay-2nd'); schedulePoll(true);
          return;
        }
        // [w40] đường nối thẳng đang dựng: giữ chạy nền (khách cũng giữ) – thông là cả hai chuyển sang
        if (q.link && !q.link.relay && !q.link.closed && !q.link.failed && q.link.pc) { if (q.rtc && q.rtc !== q.link) q.rtc.close(true); q.rtc = q.link; q.rtcLid = q.lid; q.rtcAt = now(); bindRtc(q, q.rtc); }
        else if (q.link) q.link.close(true);
        if (q.alive && S.started) { q.alive = false; q.dropAt = q.dropAt || now(); } // đổi đường giữa trận: coi như nối lại (game gửi lại trạng thái đầy đủ)
        var R = q.link = edge ? edgeLink(from, d.lid) : relayLink(from, d.lid); q.lid = d.lid; q.openBy = 0;
        bindLink(q, R);
        sig(from, { type: 'relayok', lid: d.lid, e: edge ? 1 : 0 });
        R.openNow(); schedulePoll(true);
        return;
      }
      // [w44] đường Edge chỉ coi là thông khi đã nhận được dữ liệu thật của chủ phòng (nhịp tim/tin) – kho Edge hỏng thì 'relayok' (đi qua
      // Function) vẫn tới mà đường Edge không chạy: trước đây khách tưởng đã nối, kẹt "đang chờ chủ phòng bắt đầu…" mãi
      if (!S.isHost && d.type === 'relayok' && from === 0) { var gp = S.peers[0]; if (gp && gp.link && gp.link.relay && gp.link.lid === d.lid) { gp.rlOkAt = gp.rlOkAt || now(); mark('relayok'); if (!gp.link.edge) gp.link.openNow(); } return; }
      if (S.isHost && d.type === 'offer' && from > 0) {
        if (S.started && S.map[from] == null) return; // ghế không thuộc ván đang chơi
        var p = S.peers[from] || (S.peers[from] = { sid: from, alive: false, last: 0 });
        if (d.name) S.names[from] = String(d.name).slice(0, 16);
        // [w42] khởi động lại ICE (khách đổi mạng giữa trận): cùng pc, cùng DataChannel – chỉ trả lời lại phần ICE
        if (d.rs) {
          var RL = p.link;
          if (!RL || RL.relay || RL.closed || p.lid !== d.lid || !RL.restartAnswer) return; // đường đã bỏ: khách sẽ tự nối lại từ đầu
          if ((d.rs | 0) <= (p.rsN | 0)) { if (p.rsAns && (d.rs | 0) === p.rsN) sig(from, { type: 'answer', lid: d.lid, desc: p.rsAns, rs: p.rsN }); return; }
          p.rsN = d.rs | 0; p.rsAns = null; p.restarts = (p.restarts | 0) + 1;
          // [w44] lần khởi động lại sau tới khi lần trước chưa trả lời xong: xếp hàng (không chạy chồng trên cùng pc) + lời đáp mang đúng
          // số lần của lời mời nó trả lời (trước: lời đáp của lần 1 có thể bị dán nhãn lần 2 → ICE lệch mã, phải khởi động lại nữa)
          var rn = p.rsN;
          RL.rsQ = (RL.rsQ || Promise.resolve()).then(function () { return p.link === RL && p.rsN === rn ? RL.restartAnswer(d.desc) : null; }).then(function (ans) { if (!ans || p.link !== RL || p.rsN !== rn) return; p.rsAns = ans; sig(from, { type: 'answer', lid: d.lid, desc: ans, rs: rn }); }).catch(function () { /* */ });
          return;
        }
        // [w44] lời mời cũ (khách đã gửi lời mời mới hơn / đã chuyển đường) tới muộn qua đường chậm → bỏ, không phá đường đang dựng
        if (p.lids && p.lids[d.lid] && p.lid !== d.lid) { if (d.up && p.rtc && p.rtcLid === d.lid && p.rtcAns) sigP(p, { type: 'answer', lid: d.lid, desc: p.rtcAns }); return; }
        (p.lids = p.lids || {})[d.lid] = 1;
        // [w39] khách gửi lại cùng lời mời (chưa nhận được lời đáp): gửi lại lời đáp cũ, giữ nguyên đường nối đang dựng
        if (p.link && !p.link.closed && !p.link.relay && p.lid === d.lid) {
          // [w42] bản sao của cùng lời mời qua đường kia (Edge / Function) tới muộn → không gửi lại lời đáp vừa gửi
          if (p.ans && now() - (p.ansAt || 0) > 2500) { p.ansAt = now(); sig(from, { type: 'answer', lid: d.lid, desc: p.ans }); }
          return;
        }
        // [w40] đang chuyển tiếp (còn sống): lời mời nối thẳng chạy nền – không đụng đường đang chơi.
        // [w44] chỉ lời mời có dấu up (khách thử nối thẳng ở nền); lời mời thường = khách đang nối lại từ đầu (tải lại trang, mất đường) →
        // dựng đường mới (trước: chủ phòng trả lời qua đường chuyển tiếp cũ – khách mới không bao giờ nhận được → kẹt 13–20 s)
        if (p.link && p.link.relay && !p.link.closed && d.up) {
          if (p.rtc && p.rtcLid === d.lid) { if (p.rtcAns) sigP(p, { type: 'answer', lid: d.lid, desc: p.rtcAns }); return; }
          if (p.rtc) p.rtc.close(true);
          var B = p.rtc = newLink(); p.rtcLid = d.lid; p.rtcAns = null; p.rtcAt = now();
          bindRtc(p, B);
          B.answer(d.desc).then(function (ans) { if (p.rtc !== B) return; p.rtcAns = ans; return sigP(p, { type: 'answer', lid: d.lid, desc: ans }); }).catch(function () { if (p.rtc === B) { p.rtc = null; B.close(true); } });
          schedulePoll(true);
          return;
        }
        if (p.link) { p.link.close(true); if (p.alive) softDrop(p); } // [w44] đường cũ bỏ → coi như đang nối lại (nhịp tim không giết đường mới đang dựng)
        if (p.rtc && p.rtcLid !== d.lid) { p.rtc.close(true); p.rtc = null; }
        var L = p.link = newLink(); p.lid = d.lid; p.ans = null; p.tries = (p.tries || 0) + 1; p.openBy = now() + CONNECT_WAIT; mark('offer-in');
        if (d.sm) L.simple = true; // [w44] khách đang ở chế độ đơn giản: pc mới, không dùng pc ấm
        bindLink(p, L);
        L.onlate = function (c) { if (p.link === L || p.rtc === L) sigP(p, { type: 'ice', lid: d.lid, c: c }); };
        L.answer(d.desc).then(function (ans) {
          if (p.link !== L) return;
          p.ans = ans; p.ansAt = now(); mark('answer-out');
          return sig(from, { type: 'answer', lid: d.lid, desc: ans });
        }).catch(function () { if (p.link === L) L.close(); });
      } else if (!S.isHost && d.type === 'answer' && from === 0) {
        var hp = S.peers[0];
        if (d.rs) { if (hp && hp.link && !hp.link.relay && hp.lid === d.lid && (d.rs | 0) === hp.rsN && hp.rsOk !== hp.rsN) { hp.rsOk = hp.rsN; hp.link.accept(d.desc).catch(function () { /* */ }); } return; } // [w42] lời đáp khởi động lại ICE
        if (hp && hp.rtc && hp.rtcLid === d.lid) { if (!hp.rtc.acc) { hp.rtc.acc = 1; var BR = hp.rtc; BR.accept(d.desc).catch(function () { if (hp.rtc === BR) { hp.rtc = null; BR.close(true); } }); } return; } // [w40] nối thẳng chạy nền
        if (!hp || !hp.link || hp.lid !== d.lid || hp.answered) return;
        hp.answered = true; hp.answeredAt = now(); hp.openBy = now() + CONNECT_WAIT; mark('answer');
        [RTC_WAIT + 30, RTC_WAIT_ICE + 30].forEach(function (ms) { setTimeout(function () { if (S && S.peers[0] === hp && relayDue(hp, now())) goRelay(hp); }, ms); });
        hp.link.acc = 1; var HL = hp.link; HL.accept(d.desc).catch(function () { if (hp.link === HL) HL.close(); });
        setStatus(t('Đang nối trực tiếp với ', 'Connecting directly to ') + esc(peerName(0)) + '…');
      }
    }
    // ---- [w42] kênh nhanh (không thứ tự, không gửi lại), ping chính xác tới phần mười ms, đồng bộ giờ ----
    function hbMsg() { return { k: 'hb', c: hr(), v: 2 }; }
    function bindDirect(p, L) {
      if (!L || L.relay) return;
      L.onfast = function (data) { if (p.link !== L || !S) return; p.last = now(); fastIn(p, data); };
      if (L.restartOffer) L.onice = function (st) {
        if (p.link !== L || !S) return;
        p.iceSt = st;
        if (st === 'disconnected' || st === 'failed') { if (!p.iceBadAt) p.iceBadAt = now(); sigTick(); schedulePoll(true); if (st === 'failed' && !S.isHost) iceRestart(p); }
        else if ((st === 'connected' || st === 'completed') && p.iceBadAt) { p.iceBadAt = 0; p.last = now(); sendLink(p, hbMsg()); }
        renderBar();
      };
    }
    // khách: khởi động lại ICE trên CÙNG pc (đổi Wi-Fi ↔ 4G, mất sóng chốc lát) – lời mời đi qua máy chủ mai mối (đường đang hỏng)
    function iceRestart(p) {
      var L = p.link; if (!S || S.isHost || mock || !L || L.relay || L.closed || !L.restartOffer || !L.open) return;
      if (p.rsAt && now() - p.rsAt < 4000) return;
      if ((p.rsN | 0) >= 8) return;
      p.rsAt = now(); p.rsN = (p.rsN | 0) + 1; p.restarts = (p.restarts | 0) + 1; var n = p.rsN, lid = p.lid;
      sigTick();
      L.restartOffer().then(function (desc) { if (p.link !== L || !S || p.rsN !== n) return; sig(0, { type: 'offer', lid: lid, desc: desc, rs: n, name: myName() }); schedulePoll(true); }).catch(function () { /* */ });
    }
    function rttSample(p, r, srv, c) {
      if (!(r >= 0 && r < 30000)) return;
      p.rtt = p.rtt ? p.rtt * 0.7 + r * 0.3 : r;
      if (p.rttLast != null) { var dj = Math.abs(r - p.rttLast); p.jit = p.jit == null ? dj : p.jit * 0.8 + dj * 0.2; }
      p.rttLast = r; p.rttMin = p.rttMin ? Math.min(p.rttMin, r) : r;
      (p.rtts = p.rtts || []).push(r); if (p.rtts.length > 60) p.rtts.shift();
      // đồng hồ bên kia − đồng hồ mình: lấy mẫu có ping thấp nhất trong 16 mẫu gần nhất (ít bị hàng đợi/xử lý làm lệch nhất)
      if (typeof srv === 'number' && srv > 0 && typeof c === 'number') {
        (p.offs = p.offs || []).push([r, srv - (c + r / 2)]); if (p.offs.length > 16) p.offs.shift();
        var b = p.offs[0]; for (var i = 1; i < p.offs.length; i++) if (p.offs[i][0] < b[0]) b = p.offs[i];
        p.off = b[1]; p.offRtt = b[0];
      }
      renderBar();
    }
    function fastPing(p) {
      var L = p.link; if (!L || !L.open || (p.cap | 0) < 2 || !L.fastOk || !L.fastOk()) return;
      var i = p.fpi = (p.fpi | 0) + 1, t = hr();
      (p.fpw = p.fpw || []).push([i, t, 0]); if (p.fpw.length > 50) p.fpw.shift();
      L.sendFast(JSON.stringify({ k: 'fp', i: i, c: t }));
    }
    function lossOf(p) { var w = p.fpw || [], n = 0, l = 0, t = hr(); for (var j = 0; j < w.length; j++) if (t - w[j][1] > 1500) { n++; if (!w[j][2]) l++; } return n >= 10 ? l / n : null; }
    // gói theo "làn" (lane): chỉ gói mới nhất có giá trị – gói đến muộn hơn gói đã nhận thì bỏ (kênh nhanh không giữ thứ tự)
    function stale(from, l, q) {
      if (l == null || typeof q !== 'number' || !S) return false;
      var k = from + '|' + l, last = S.lanes[k];
      if (last != null && q <= last && last - q < 300) return true; // lùi > 300 gói = bên gửi vừa bắt đầu lại (tải lại trang)
      S.lanes[k] = q; return false;
    }
    function resetLanes(seat) { if (!S) return; for (var k in S.lanes) if (seat == null || k.indexOf(seat + '|') === 0) delete S.lanes[k]; }
    function b64(u) { var x = ''; for (var i = 0; i < u.length; i += 8192) x += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return root.btoa(x); }
    function unb64(str) { try { var x = root.atob(str), u = new Uint8Array(x.length); for (var i = 0; i < x.length; i++) u[i] = x.charCodeAt(i); return u.buffer; } catch (e) { return null; } }
    function toU8(o) { if (!o || typeof o !== 'object') return null; if (o instanceof ArrayBuffer) return new Uint8Array(o); if (ArrayBuffer.isView && ArrayBuffer.isView(o)) return new Uint8Array(o.buffer, o.byteOffset, o.byteLength); return null; }
    // khung nhị phân: [0xB7, làn (0 = không), ghế gửi, ghế nhận (255 = cả phòng), số thứ tự u32 LE] + dữ liệu
    function frame(u, lane, from, to, q) { var f = new Uint8Array(u.length + 8); f[0] = 0xB7; f[1] = lane & 255; f[2] = from & 255; f[3] = to & 255; f[4] = q & 255; f[5] = (q >>> 8) & 255; f[6] = (q >>> 16) & 255; f[7] = (q >>> 24) & 255; f.set(u, 8); return f; }
    // gửi một gói nhanh tới một đường nối: kênh nhanh nếu có, không thì kênh tin cậy / chuyển tiếp (vẫn bỏ gói cũ theo làn ở bên nhận)
    function fastOut(p, m, fr) {
      var L = p && p.link; if (!L || !L.open) return false;
      if ((p.cap | 0) >= 2) {
        if (L.fastOk && L.fastOk()) return L.sendFast(fr || JSON.stringify(m));
        if (fr) m.b = b64(fr.subarray(8));
        return L.send(JSON.stringify(m));
      }
      if (fr || m.k !== 'f') return false; // máy bên kia bản cũ: không hiểu gói nhị phân / ping kênh nhanh
      var o = { k: 'm', d: m.d }; if (m.f != null) o.f = m.f; if (m.t != null) o.t = m.t;
      return L.send(JSON.stringify(o));
    }
    function fastIn(p, data) {
      if (typeof data === 'string') { var m; try { m = JSON.parse(data); } catch (e) { return; } if (m && typeof m === 'object') fastMsg(p, m); return; }
      if (!data || !data.byteLength) return;
      var u = new Uint8Array(data); if (u.length < 8 || u[0] !== 0xB7 || !S) return;
      var lane = u[1] || null, to = u[3], q = (u[4] | (u[5] << 8) | (u[6] << 16) | (u[7] << 24)) >>> 0, pay = data.slice(8);
      if (S.isHost) {
        var g = S.map[p.sid]; if (!S.started || g == null || stale(g, lane, lane ? q : null)) return;
        var rt = hostRoute(to === 255 ? null : to, p.sid, S.map);
        if (rt.sids.length) { var fr = new Uint8Array(u); fr[2] = g; rt.sids.forEach(function (sid) { fastOut(S.peers[sid], { k: 'f', f: g, l: lane, q: lane ? q : undefined }, fr); }); }
        if (rt.self) deliver(pay, g);
      } else if (!stale(u[2], lane, lane ? q : null)) deliver(pay, u[2]);
    }
    function fastMsg(p, m) {
      if (m.k === 'fp') { p.cap = Math.max(p.cap | 0, 2); fastOut(p, { k: 'fa', i: m.i, c: m.c }); return; }
      if (m.k === 'fa') { var w = p.fpw || []; for (var j = w.length - 1; j >= 0; j--) if (w[j][0] === m.i) { if (!w[j][2]) { w[j][2] = 1; rttSample(p, hr() - w[j][1]); } break; } return; }
      if (m.k !== 'f' || !S) return;
      var d = typeof m.b === 'string' ? unb64(m.b) : m.d;
      if (S.isHost) {
        var g = S.map[p.sid]; if (!S.started || g == null || stale(g, m.l, m.q)) return;
        var rt = hostRoute(m.t, p.sid, S.map);
        rt.sids.forEach(function (sid) { var fw = { k: 'f', f: g, d: m.d, l: m.l, q: m.q }; if (typeof m.b === 'string') fw.b = m.b; fastOut(S.peers[sid], fw); });
        if (rt.self) deliver(d, g);
      } else if (!stale(m.f | 0, m.l, m.q)) deliver(d, m.f | 0);
    }
    function bindLink(p, L) {
      bindDirect(p, L);
      L.onopen = function () {
        if (p.link !== L || !S) return;
        var wasDead = p.wasAlive && !p.alive;
        mark('open:' + (L.relay ? (L.edge ? 'edge' : 'server') : 'direct'));
        if (S.started) resetLanes(S.isHost ? S.map[p.sid] : null);
        p.alive = true; p.wasAlive = true; p.last = now(); p.dropAt = 0; p.openBy = 0; p.via = L.relay ? 'relay' : mock ? 'local' : 'direct';
        sendLink(p, hbMsg()); // đo độ trễ ngay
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
      L.onmsg = function (s) {
        if ((p.link !== L && p.oldRl !== L) || !S) return; p.last = now(); var m; try { m = JSON.parse(s); } catch (e) { return; }
        if (L.edge && p.gate && L.rin >= p.gateN) { onLinkMsg(p, m); gateCheck(p); return; } // [w40] tin cuối của đường cũ → giao tiếp các tin đường thẳng đang chờ
        onLinkMsg(p, m);
      };
      L.onclose = function () {
        if (!S) return;
        if (p.oldRl === L) { p.oldRl = null; gateCheck(p, true); return; }
        if (p.link !== L) return;
        if (L.edge && L.failEdge && p.standby && !p.standby.closed) { var R = p.standby; p.standby = null; p.rtc = R; p.link = null; doUpgradeFromStandby(p, R); return; }
        lost(p, L.failed);
      };
      // [w40] đường Edge: tin ngoài hàng đợi (hb/ha) cũng là dấu hiệu bên kia còn sống; ping đo ngoài hàng đợi
      L.ondrain = function () { if (p.gate && (p.oldRl === L || p.link === L)) gateCheck(p); };
      L.onpeer = function () { if ((p.link !== L && p.oldRl !== L) || !S) return; p.last = now(); if (p.link === L && L.open && !p.alive && L.onopen) L.onopen(); };
      L.onrtt = function (r) { if ((p.link !== L && p.oldRl !== L) || !S) return; rttSample(p, r); };
    }
    // ---- tin nhắn qua đường nối ----
    function onLinkMsg(p, m) {
      if (!m || typeof m !== 'object') return;
      var k = m.k;
      if (k === 'hb') { if (m.v >= 2) p.cap = m.v | 0; if (m.c != null) sendLink(p, { k: 'ha', c: m.c, s: hr(), v: 2 }); return; }
      if (k === 'f' || k === 'fp' || k === 'fa') { fastMsg(p, m); return; } // [w42] gói nhanh đi đường tin cậy / chuyển tiếp
      if (k === 'sg') { if (m.d && typeof m.d === 'object' && m.d.type !== 'rl') onSignal(S.isHost ? p.sid : 0, m.d); return; } // [w40] thư mai mối đi trên đường đang chơi
      if (k === 'ha') { if (m.v >= 2) p.cap = m.v | 0; rttSample(p, hr() - m.c, m.s, m.c); return; }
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
      else if (k === 'bk') { resetLanes(m.s); evt('back', m.s); }
      else if (k === 'cl') { end(true, t('Chủ phòng đã đóng phòng.', 'The host closed the room.')); }
    }
    // ---- mất kết nối: thử nối lại trong 20 giây ----
    function lost(p, failed) {
      if (!S || S.ended) return;
      var never = !p.wasAlive;
      p.alive = false;
      var L = p.link, edgeFail = !!(L && L.edge && L.failEdge);
      if (L) { p.link = null; L.close(true); }
      if (p.oldRl) { p.oldRl.close(true); p.oldRl = null; } p.gate = null;
      if (p.rtc && !(!S.isHost && (edgeFail || (never && !p.relayAsk)))) { p.rtc.close(true); p.rtc = null; } // [w44] Edge hỏng: giữ nối thẳng chạy nền
      if (p.standby) { p.standby.close(true); p.standby = null; }
      if (never && !S.isHost) {
        // khách chưa từng nối được trực tiếp với chủ phòng: mạng chặn → chuyển tiếp qua máy chủ; chuyển tiếp cũng hỏng → báo lỗi
        // [w40] đường nhanh (Edge) hỏng → thử đường Function cũ trước khi báo lỗi
        if ((!p.relayAsk || edgeFail) && !mock) { p.relayAsk = 0; return goRelay(p); }
        return failNet(L && L.relay ? (L.edge ? 'RE' : 'RF') : 'D1');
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
      if (S.isHost) schedulePoll(true);
      else if (edgeFail && !mock) { p.relayAsk = 0; goRelay(p); } // [w44] đường Edge hỏng giữa trận → đường Function ngay (không phải vào phòng lại)
      else reconnect();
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
      var pre = s.pre; s.pre = null;
      if (pre && (pre.closed || pre.bad || now() - pre.at > 20000 || s.simple)) { pre.close(true); pre = null; }
      var L = p.link = pre || newLink(); if (s.simple) L.simple = true; p.lid = rid(); p.answered = false; p.answeredAt = 0; p.relayAsk = 0; p.openBy = 0; p.offerAt = 0; p.offerN = 0; p.offerD = null; p.rsN = 0; p.rsOk = 0; p.rsAt = 0; p.iceBadAt = 0;
      bindLink(p, L);
      L.onlate = function (c) { if (p.link === L || p.rtc === L) sigP(p, { type: 'ice', lid: L === p.rtc ? p.rtcLid : p.lid, c: c }); };
      var lid = p.lid;
      (pre ? pre.pre.then(function () { return L.cur(); }) : L.offer()).then(function (desc) {
        if (S !== s || p.link !== L) return;
        p.offerD = { type: 'offer', lid: lid, desc: desc, name: myName() }; if (s.simple) p.offerD.sm = 1; mark('offer' + (s.simple ? ':simple' : ''));
        return sendOffer(p);
      }).catch(function (e) { try { console.warn('[Hub.net] offer', e); } catch (er) { /* */ } failNet('W0'); });
    }
    // gửi (hoặc gửi lại) lời mời WebRTC; hạn chờ lời đáp tính từ lúc máy chủ đã nhận lời mời
    function sendOffer(p) {
      var s = S; if (!s || !p.offerD) return;
      p.offerN = (p.offerN || 0) + 1; p.offerAt = now() + 60000; // đang gửi: chưa tính giờ
      p.offerD.i = rid(); // [w44] mỗi lần gửi lại là một thư mới (chủ phòng trả lại lời đáp cũ); hai bản sao của cùng một lần gửi thì trùng mã
      sigEdge(0, p.offerD);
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
        oldRlCheck(p);
        // [w40] nối thẳng chạy nền: quá 12 giây chưa thông → bỏ (đỡ hỏi máy chủ); khách thử lại lần nữa sau đó
        if (p.rtc && tm - (p.rtcAt || tm) > 12000) { p.rtc.close(true); p.rtc = null; p.rtcEnd = tm; }
        if (p.alive && L && !rl && L.stats && !(S.tick2 % 3)) (function (pp, LL) { LL.stats().then(function (st) { if (st && pp.link === LL) { pp.path = st; renderBar(); } }); })(p, L);
        if (p.alive) {
          if (L && L.edge) { if (!(S.tick2 % 2)) L.ping(); } // đường Edge: ping ngoài hàng đợi 2 giây một lần
          else if (!rl || !(S.tick2 % 3)) sendLink(p, hbMsg()); // chuyển tiếp: 3 giây một nhịp (đỡ tốn lượt gọi)
          if (!rl && !diagT) fastPing(p); // [w42] ping kênh nhanh mỗi giây: ping không bị hàng đợi tin cậy làm chậm + đếm gói mất
          if (rl && tm - p.last > (L.edge ? 7000 : RELAY_DEAD) && !(doc.hidden && !S.started)) {
            // [w44] khách: đường Edge im 7 s (máy vẫn có mạng) → Edge hỏng giữa trận → đường Function ngay (trước: chờ thêm 6 s
            // rồi vào phòng lại – lại chọn Edge hỏng)
            if (L.edge && !S.isHost && navigator.onLine !== false) { edgeDown('silent'); L.failEdge = 'silent'; L.failed = true; L.close(); continue; }
            softDrop(p); // chuyển tiếp: không đóng đường, tin về lại là nối lại
          }
          // [w42] ICE trục trặc > 2 s → khách khởi động lại ICE (không chờ tới lúc mất hẳn)
          if (!S.isHost && L && !rl && p.iceBadAt && tm - p.iceBadAt > 2000) iceRestart(p);
          // [w42] thử nối thẳng lại ở nền: sau 1,5 s, 8 s, 20 s, 45 s, 90 s (trước: 2 lần) – đổi mạng thì thử thêm ngay
          if (!S.isHost && rl && !mock && !p.rtc && !p.standby && (p.upN | 0) < BG_RETRY.length && tm - Math.max(p.relayAsk || 0, p.rtcEnd || 0) > BG_RETRY[p.upN | 0]) bgRtc(p);
          else if (!rl && tm - p.last > HB_DEAD && !(doc.hidden && !S.started) && !(L && p.iceBadAt && tm - p.iceBadAt < 9000)) lost(p); // đang khởi động lại ICE: chờ thêm tới 9 s. [w44] chỉ đường thẳng (đường chuyển tiếp: softDrop ở trên)
        } else if (relayDue(p, tm)) {
          goRelay(p); // đã có lời đáp mà vẫn chưa nối thẳng được → đi đường máy chủ
        } else if (!S.isHost && rl && L.edge && !L.open && p.relayAsk && ((p.rlOkAt && tm - p.rlOkAt > 3500) || tm - p.relayAsk > 7000)) {
          // [w44] chủ phòng đã nhận lời (relayok) mà 3,5 s vẫn chưa có dữ liệu nào qua Edge (hoặc 7 s không có gì) → Edge hỏng: đường Function
          edgeDown(p.rlOkAt ? 'noopen' : 'noask'); L.failed = true; p.relayAsk = 0; goRelay(p);
        } else if (!S.isHost && rl && L.edge && p.dropAt && tm - p.dropAt > 6000) {
          edgeDown('silent'); p.relayAsk = 0; goRelay(p); // [w40] đường Edge im quá lâu → đổi sang đường Function cũ
        } else if (!S.isHost && rl && !L.open && p.relayAsk && tm - p.relayAsk > 12000) {
          if (L.edge) edgeDown('noopen');
          p.relayAsk = 0; p.relayFail = (p.relayFail || 0) + 1; S.simple = true; // [w44] đường chuyển tiếp không mở nổi → các lần sau dùng đường đơn giản (w39)
          if (p.relayFail > 3) failNet('R2'); else goRelay(p);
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
      if (S && !S.ended) { sigTick(); if (S.isHost && (!S.started || pending())) warmUp(); else if (warm && S.started && !pending()) { try { warm.pc.close(); } catch (e) { /* */ } warm = null; } }
      renderBar();
    }
    // đường chuyển tiếp im lặng quá lâu: báo mất kết nối nhưng vẫn giữ đường (máy chủ vẫn giữ thư) – tin về là 'back'
    function relayDue(p, tm) {
      var L = p.link; if (!S || S.isHost || mock || !L || L.relay || p.relayAsk || p.alive) return false;
      if (forceRelay()) return true;
      if (!p.answeredAt) return false;
      var iceUp = L.ice === 'connected' || L.ice === 'completed';
      return tm - p.answeredAt > (iceUp ? RTC_WAIT_ICE : S.simple ? 3000 : RTC_WAIT);
    }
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
    // [w44] mã bước nối (ngắn, hiện trong sảnh chờ khi nối lâu, trong bảng lỗi và Kiểm tra mạng – ảnh chụp màn hình cho biết hỏng ở đâu):
    //   W0 chưa tạo được lời mời WebRTC · A<n> đã gửi lời mời n lần, chủ phòng chưa trả lời · I-<trạng thái ICE> đã có lời đáp, đang nối thẳng
    //   RE0/RE1 đường chuyển tiếp Edge (1 = chủ phòng đã nhận lời nhưng chưa có dữ liệu) · RF0/RF1 đường chuyển tiếp Function
    //   (chủ phòng: H1 chưa có lời mời · HD-<ICE> đang nối thẳng · HE/HF chuyển tiếp Edge/Function, thêm 0 = chưa thông)
    //   E+ Edge dùng được · E-<lý do> không dùng Edge (noedge, html, server5xx, timeout, net, store:…, off, kill, recent, dead…) · S chế độ đơn giản
    //   c<máy này>/<máy kia>: số địa chỉ ICE h (LAN) m (mDNS) s (STUN) r (TURN) – vd ch0m1s1r0/h0m1s1r0
    function candShort(set) { if (!set) return '-'; var h = 0, m = 0, x = 0, r = 0; for (var k in set) { if (k[0] === '_') continue; var n = set[k] | 0; if (/^host·mdns/.test(k)) m += n; else if (/^host/.test(k)) h += n; else if (/^(srflx|prflx)/.test(k)) x += n; else if (/^relay/.test(k)) r += n; } return 'h' + h + 'm' + m + 's' + x + 'r' + r; }
    function stepCode(p) {
      if (!S) return lastErr ? lastErr.code : '';
      var L = p && p.link, a = [], R = L && !L.relay ? L : p && (p.rtc || p.standby);
      if (S.isHost) a.push(!p ? 'H0' : !L ? 'H1' : L.relay ? (L.edge ? 'HE' : 'HF') + (p.alive ? '' : '0') : 'HD-' + (L.ice || 'new'));
      else if (L && L.relay) a.push((L.edge ? 'RE' : 'RF') + (L.open ? '+' : p.rlOkAt ? '1' : '0'));
      else if (!p || !p.offerD) a.push('W0');
      else if (!p.answered) a.push('A' + Math.min(9, p.offerN | 0));
      else a.push('I-' + ((L && L.ice) || 'new'));
      a.push(S.simple ? 'S' : S.edgeOk === true && !S.edgeBad ? 'E+' : 'E-' + (S.edgeWhy || edgeWhy || (S.edgeOk === undefined ? '?' : 'no')));
      if (R && R.lc) a.push('c' + candShort(R.lc) + '/' + candShort(R.rc));
      return a.join('·');
    }
    var lastErr = null;
    function failNet(code) {
      if (!S || S.ended) return;
      var s = S, sc = (code || 'X') + '·' + stepCode(s.peers[s.isHost ? 1 : 0]);
      lastErr = { code: sc, at: now() };
      try { console.warn('[Hub.net] nối thất bại', sc, JSON.stringify(TL.ev)); } catch (e) { /* */ }
      call({ a: 'leave', code: s.code, tok: s.tok });
      end(false);
      if (code === 'W0') showError(t('Trình duyệt không tạo được kết nối', 'The browser could not start a connection'), t('Trình duyệt này chặn WebRTC (chế độ riêng tư, tiện ích chặn quảng cáo…). Thử trình duyệt khác (Chrome, Safari) rồi vào lại.', 'This browser blocks WebRTC (privacy mode, an ad blocker…). Try another browser (Chrome, Safari).'), true, sc);
      else showError(t('Không nối được với máy của bạn kia', 'Could not connect to the other device'),
        t('Hai máy không nối thẳng được và đường qua máy chủ cũng không thông. Hãy kiểm tra mạng của cả hai máy, thử lại; nếu vẫn hỏng, chuyển một máy sang 4G/5G. Gửi ảnh chụp màn hình này (có mã lỗi) cho chúng tôi.',
          'The devices could not connect directly and the server relay did not get through either. Check both networks and retry; if it still fails, switch one device to mobile data. Send us a screenshot with this error code.'), true, sc);
    }
    // ---- kết thúc phiên ----
    function end(remote, msg) {
      var s = S; if (!s || s.ended) return;
      s.ended = true; clearTimeout(s.pollT); clearInterval(s.tick);
      for (var k in s.peers) { var pk = s.peers[k]; [pk.link, pk.rtc, pk.oldRl, pk.standby].forEach(function (L) { if (L) L.close(true); }); }
      for (var sk in s.sig) if (s.sig[sk]) s.sig[sk].close(true); // [w42]
      if (s.pre) { s.pre.close(true); s.pre = null; }
      if (warm) { try { warm.pc.close(); } catch (e) { /* */ } warm = null; }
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
        // [w42] gửi NHANH: kênh không thứ tự + không gửi lại (nối thẳng) – cho ảnh chụp trạng thái, vị trí, phím đang giữ… (gói mất thì
        // gói sau thay). lane (tuỳ chọn): gói cùng làn chỉ giữ bản mới nhất – gói đến muộn hơn gói đã nhận bị bỏ. obj có thể là
        // ArrayBuffer / Uint8Array… (nhị phân, làn là số 1–255) – nhận lại được ArrayBuffer. Đi qua máy chủ thì vẫn tới (tin cậy).
        // Nhận bằng on('msg') như send(). Không dùng cho tin phải tới (kết quả, đổi lượt, chat…) – dùng send().
        sendFast: function (obj, to, lane) {
          if (!S || S !== s || s.ended) return false;
          var u = toU8(obj), l = lane == null || lane === '' ? null : u ? ((lane | 0) & 255) || null : String(lane).slice(0, 24), q;
          if (l != null) q = s.fseq[l] = (s.fseq[l] | 0) + 1;
          if (u && u.length > 16000) throw new Error('Hub.net: gói nhanh quá 16 KB');
          var m = { k: 'f', l: l != null ? l : undefined, q: q }; if (!u) { m.d = obj; if (JSON.stringify(m).length > 16384) throw new Error('Hub.net: tin nhắn quá 16 KB'); }
          var tt = normTo(to);
          if (s.isHost) {
            m.f = 0; tt = tt && tt.filter(function (v) { return v !== 0; });
            var sids = tt == null || !tt.length ? Object.keys(s.peers).map(Number) : hostTargets(tt, s.map, -1), ok = false;
            sids.forEach(function (sid) { var pp = s.peers[sid]; if (!pp || (s.started && s.map[sid] == null)) return; var mm = {}; for (var kk in m) mm[kk] = m[kk]; if (fastOut(pp, mm, u ? frame(u, l || 0, 0, s.map[sid] != null ? s.map[sid] : 255, q || 0) : null)) ok = true; });
            return ok;
          }
          if (tt != null) { if (tt.length === 1 && tt[0] === s.me) return false; m.t = tt.length === 1 ? tt[0] : tt; }
          return fastOut(s.peers[0], m, u ? frame(u, l || 0, s.me, tt && tt.length === 1 ? tt[0] : 255, q || 0) : null);
        },
        // [w42] giờ chung của phòng (ms, theo đồng hồ chủ phòng, độ chính xác ~ nửa độ lệch ping): khách = giờ máy mình + độ lệch đo
        // được qua ping; chủ phòng = giờ máy mình. Dùng để đánh dấu thời điểm phím / ảnh chụp, bù trễ.
        time: function () { var t = hr(); if (S !== s || s.isHost) return t; var p0 = s.peers[0]; return t + (p0 && typeof p0.off === 'number' ? p0.off : 0); },
        get clockOffset() { var p0 = S === s && !s.isHost && s.peers[0]; return p0 && typeof p0.off === 'number' ? p0.off : 0; },
        // [w42] kênh nhanh đang chạy với mọi người trong phòng
        get fast() { if (S !== s || s.ended) return false; var n = 0; for (var k in s.peers) { var p = s.peers[k]; if (!(p.link && p.link.fastOk && p.link.fastOk() && (p.cap | 0) >= 2)) return false; n++; } return n > 0; },
        // [w42] số đo chi tiết (xấu nhất trong các đường nối): rtt / rttMin / jitter (ms), loss (0..1 hoặc null), path
        get stats() { return S === s ? roomStats() : null; },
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
        get backlog() { if (S !== s || s.ended) return 0; var b = 0; for (var k in s.peers) { var L = s.peers[k].link; if (L && L.relay && L.backlog) b += L.backlog(); else if (L && L.buffered) b += L.buffered(); } return b; },
        // [w40] đường đi chi tiết (xấu nhất trong các đường nối): 'lan' (cùng mạng) | 'p2p' (nối thẳng qua Internet) | 'turn' (máy trung gian TURN)
        // | 'edge' (chuyển tiếp nhanh qua máy chủ biên gần) | 'server' (chuyển tiếp qua Function xa) | 'local' (?netmock) | '' (chưa nối)
        get path() { if (S !== s || s.ended) return ''; var w = '', R = { '': 0, local: 1, lan: 2, p2p: 3, turn: 4, edge: 5, server: 6 }; for (var k in s.peers) { var v = pathOf(s.peers[k]); if (R[v] > R[w]) w = v; } return w; },
        // chất lượng: 'good' | 'ok' | 'weak' | 'bad' theo ping thật (không tính tin đang xếp hàng)
        get pathText() { return pathTxt(this.path); },
        get quality() { var r = this.rtt; return !r ? '' : r < 90 ? 'good' : r < 180 ? 'ok' : r < 350 ? 'weak' : 'bad'; }
      };
      return r;
    }
    function peerStats(p) {
      var L = p.link, st = p.path || {};
      return { sid: p.sid, name: peerName(p.sid), alive: !!p.alive, path: pathOf(p), rtt: Math.round((p.rtt || 0) * 10) / 10, rttMin: Math.round((p.rttMin || 0) * 10) / 10, last: p.rttLast != null ? Math.round(p.rttLast * 10) / 10 : null,
        jitter: p.jit != null ? Math.round(p.jit * 10) / 10 : null, loss: lossOf(p), off: typeof p.off === 'number' ? Math.round(p.off * 10) / 10 : null, fast: !!(L && L.fastOk && L.fastOk() && (p.cap | 0) >= 2),
        iceRtt: st.rtt || 0, lt: st.lt || '', rt: st.rt || '', proto: st.proto || '', v6: !!st.v6, relayProto: st.relayProto || '', ice: p.iceSt || (L && L.ice) || '', restarts: p.restarts | 0, upgraded: p.upgraded | 0,
        conn: L && L.tOpen && L.t0 ? L.tOpen - L.t0 : null, lc: L && L.lc ? candSum(L.lc) : '', rc: L && L.rc ? candSum(L.rc) : '', backlog: L ? (L.backlog ? L.backlog() : L.buffered ? L.buffered() : 0) : 0, warm: !!(L && L.warm) };
    }
    function roomStats() {
      if (!S) return null;
      var w = null; for (var k in S.peers) { var x = peerStats(S.peers[k]); if (!w || x.rtt > w.rtt) w = x; }
      return w;
    }
    function candSum(set) { var a = []; for (var k in set) if (k[0] !== '_') a.push(k + (set[k] > 1 ? '×' + set[k] : '')); return a.sort().join(', '); }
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
      if (o.simple) srvSimple = true;
      S = Session(o); if (o.ice && o.ice.length) S.ice = o.ice;
      if (simpleWanted()) { S.simple = true; S.edgeOk = false; S.edgeWhy = 'kill'; mark('simple'); } // [w44] công tắc khẩn: đường w39
      else if (edgeKnown !== undefined && !mock) S.edgeOk = edgeKnown;
      var s0 = S; if (!S.simple) edgeProbe().then(function (ok) { if (s0.simple || s0.edgeBad) return; s0.edgeOk = ok; if (!ok) s0.edgeWhy = edgeWhy; mark(ok ? 'edge:ok' : 'edge:no-' + edgeWhy); if (S === s0) sigTick(); }); turnFree(); // [w40] có đường chuyển tiếp nhanh không + khoá TURN – chuẩn bị sẵn
      if (S.isHost) warmUp(); // [w42] gom sẵn địa chỉ ICE cho lời đáp
      S.tick = setInterval(tick, 1000);
      try { sessionStorage.setItem('hubnet:' + S.code, JSON.stringify({ tok: S.tok })); } catch (e) { /* */ }
    }
    function create() {
      saveName(); viaInvite = false;
      if (S) end(false);
      viewBusy(t('Đang tạo phòng…', 'Creating room…'));
      TL = { t0: now(), ev: [] }; edgeProbe();
      return call({ a: 'create', slug: H.slug, max: lobbyOpts.max, min: lobbyOpts.min, mode: lobbyOpts.mode || '', name: myName() }).then(function (r) {
        if (r.err) return showError(t('Chưa tạo được phòng', 'Could not create a room'), errText(r.err), true, 'J-' + r.err);
        startSession({ code: r.code, tok: r.tok, seat: 0, max: lobbyOpts.max, min: lobbyOpts.min, mode: lobbyOpts.mode, slug: H.slug, names: [myName()], ice: r.ice, sl: Array.isArray(r.sl) ? r.sl : null, simple: !!r.simple });
        view = 'host'; renderLobby(); schedulePoll(true);
      });
    }
    function join(code) {
      code = cleanCode(code);
      if (code.length !== 6) { H.sound.play('error'); return Promise.resolve(); }
      saveName();
      if (S) end(false);
      viewBusy(t('Đang vào phòng ', 'Joining room ') + code + '…');
      TL = { t0: now(), ev: [] }; edgeProbe();
      var saved = null; try { saved = JSON.parse(sessionStorage.getItem('hubnet:' + code)); } catch (e) { /* */ }
      // [w42] dựng sẵn lời mời WebRTC (gom địa chỉ ICE) TRONG LÚC chờ máy chủ cho vào phòng – vào xong là gửi ngay
      var pre = null;
      if (!mock && root.RTCPeerConnection && !forceRelay() && !simpleWanted()) { try { pre = newLink(); pre.at = now(); pre.pre = pre.offer(); (function (pl) { pl.pre.catch(function () { pl.bad = true; }); })(pre); } catch (e) { pre = null; } }
      var dropPre = function () { if (pre) { pre.close(true); pre = null; } };
      return call({ a: 'join', code: code, name: myName(), tok: saved && saved.tok }).then(function (r) {
        if (r.err || r.slug !== H.slug || (r.ice && r.ice.length) || r.simple) dropPre();
        mark('join');
        if (r.err && saved && (r.err === 'gone' || r.err === 'auth')) { try { sessionStorage.removeItem('hubnet:' + code); } catch (e) { /* */ } return join(code); }
        if (r.err) return showError(t('Không vào được phòng ', 'Could not join room ') + code, errText(r.err), true, 'J-' + r.err);
        if (r.slug !== H.slug) {
          call({ a: 'leave', code: code, tok: r.tok });
          return showError(t('Mã này là phòng của game khác', 'This code is for a different game'), t('Hãy mở đúng game mà bạn của bạn đang chơi rồi nhập lại mã.', 'Open the game your friend is playing, then enter the code again.'), true);
        }
        startSession({ code: code, tok: r.tok, seat: r.seat, max: r.max, min: r.min, mode: r.mode, slug: r.slug, names: r.names, ice: r.ice, sl: typeof r.sl === 'string' ? r.sl : null, simple: !!r.simple });
        if (pre) { S.pre = pre; pre = null; }
        sigTick();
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
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (view === 'diag') diagClose(); else cancel(); }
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
        '<div class="hub-row">' + '<button class="hub-btn hub-ghost" data-a="diag" title="' + t('Kiểm tra mạng', 'Network check') + '">' + H.icon('pulse') + '<span>' + t('Kiểm tra mạng', 'Network check') + '</span></button>' + '<button class="hub-btn hub-ghost" data-a="cancel">' + H.icon('exit') + '<span>' + t('Đóng', 'Close') + '</span></button></div>');
    }
    function viewBusy(msg) {
      view = 'busy';
      setCard(head() + '<div class="nt-busy"><i class="nt-spin" aria-hidden="true"></i><p role="status">' + esc(msg) + '</p></div>' +
        '<div class="hub-row"><button class="hub-btn hub-ghost" data-a="cancel">' + H.icon('exit') + '<span>' + t('Hủy', 'Cancel') + '</span></button></div>');
    }
    function showError(title, msg, retry, code) {
      view = 'error';
      if (code && (!lastErr || lastErr.code !== code)) lastErr = { code: code, at: now() };
      // [w44] mã lỗi + các bước nối (ảnh chụp màn hình cho biết chính xác bước nào hỏng)
      var steps = TL.ev.length ? TL.ev.slice(-14).map(function (e) { return e[0] + ' ' + (e[1] / 1000).toFixed(1); }).join(' › ') : '';
      setCard(head() + '<div class="nt-err">' + H.icon('wifi') + '<b>' + esc(title) + '</b><p>' + esc(msg || '') + '</p>' +
        (code ? '<p class="nt-ecode">' + t('Mã lỗi', 'Error code') + ': <b>' + esc(code) + '</b></p>' : '') + (code && steps ? '<p class="nt-esteps">' + esc(steps) + '</p>' : '') + '</div>' +
        '<div class="hub-row">' + (retry ? '<button class="hub-btn hub-primary" data-a="home">' + H.icon('restart') + '<span>' + t('Thử lại', 'Try again') + '</span></button>' : '') +
        '<button class="hub-btn hub-ghost" data-a="diag" title="' + t('Kiểm tra mạng', 'Network check') + '">' + H.icon('pulse') + '<span>' + t('Kiểm tra mạng', 'Network check') + '</span></button>' + '<button class="hub-btn hub-ghost" data-a="cancel">' + H.icon('exit') + '<span>' + t('Đóng', 'Close') + '</span></button></div>');
      H.sound.play('error');
    }
    function renderBar() { if (S && !S.ended && !S.started) renderLobby(); }
    // [w39] chữ trạng thái đường nối của một ghế: Đã kết nối · trực tiếp/qua máy chủ · ping
    function pathOf(p) {
      if (!p || !p.link) return '';
      var L = p.link; if (L.relay) return L.edge ? 'edge' : 'server';
      if (mock) return 'local';
      var st = p.path; if (!st) return 'p2p';
      if (st.lt === 'relay' || st.rt === 'relay') return 'turn';
      return st.lt === 'host' && st.rt === 'host' && !st.v6 ? 'lan' : 'p2p';
    }
    function pathTxt(w) {
      return ({ lan: t('trực tiếp · cùng mạng', 'direct · same network'), p2p: t('trực tiếp', 'direct'), turn: t('trực tiếp qua TURN', 'direct via TURN'),
        edge: t('qua máy chủ gần', 'via nearby server'), server: t('qua máy chủ', 'via server'), local: t('cùng máy', 'local') })[w] || t('trực tiếp', 'direct');
    }
    // [w44] nối lâu hơn 6 s → hiện mã bước (người chơi chụp màn hình là biết đang kẹt ở đâu)
    function slowCode(p) { if (!p || p.alive) { if (p) p.slowAt = 0; return ''; } if (!p.slowAt) p.slowAt = now(); return now() - p.slowAt > 6000 ? ' · ' + stepCode(p) : ''; }
    function linkTxt(p) {
      if (!p || !p.alive) return (p && p.link && p.link.relay ? t('Đang nối qua máy chủ…', 'Connecting via server…') : t('Đang kết nối…', 'Connecting…')) + slowCode(p);
      var via = pathTxt(pathOf(p));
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
          '<button class="hub-btn hub-ghost" data-a="diag" title="' + t('Kiểm tra mạng', 'Network check') + '">' + H.icon('pulse') + '<span>' + t('Kiểm tra mạng', 'Network check') + '</span></button>' + '<button class="hub-btn hub-ghost" data-a="cancel">' + H.icon('exit') + '<span>' + t('Hủy phòng', 'Close room') + '</span></button></div>');
        if (focus) { var fb = ui.querySelector('[data-a="' + focus + '"]'); if (fb) try { fb.focus({ preventScroll: true }); } catch (e) { /* */ } }
      } else if (view === 'guest') {
        var p = S.peers[0], live = p && p.alive;
        setCard(head() + '<div class="hub-scroll"><div class="nt-cols"><div><p class="nt-lbl">' + t('Phòng', 'Room') + '</p>' + codeBig() + '</div><div>' + seatList() +
          '<div class="nt-busy sm">' + (live ? '' : '<i class="nt-spin" aria-hidden="true"></i>') + '<p class="nt-st" data-st role="status">' + (live ? t('Đã vào phòng – đang chờ chủ phòng bắt đầu…', 'Joined – waiting for the host to start…') : statusTxt || (t('Đang chờ ', 'Waiting for ') + esc(peerName(0)) + t(' nhận lời…', ' to accept…'))) + '</p></div>' +
          (!live && now() - S.t0 > 6000 ? '<p class="nt-ecode">' + t('Bước', 'Step') + ': <b>' + esc(stepCode(p)) + '</b></p>' : '') + '</div></div></div>' +
          '<div class="hub-row">' + '<button class="hub-btn hub-ghost" data-a="diag" title="' + t('Kiểm tra mạng', 'Network check') + '">' + H.icon('pulse') + '<span>' + t('Kiểm tra mạng', 'Network check') + '</span></button>' + '<button class="hub-btn hub-ghost" data-a="cancel">' + H.icon('exit') + '<span>' + t('Rời phòng', 'Leave') + '</span></button></div>');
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
      else if (a === 'diag') diag();
      else if (a === 'diagx') diagClose();
      else if (a === 'diagre') { runSelf(); diagRender(); }
      else if (a === 'diagcp') copy(diagText(), t('Đã chép kết quả kiểm tra mạng', 'Network report copied'));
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

    // ================= [w42] Kiểm tra mạng: bảng chẩn đoán (nút trong mọi sảnh chờ online, Hub.net.diag(), link ?netdiag=1) =================
    // Cho người chơi (và cho chúng tôi) thấy: đi đường nào (cùng mạng / nối thẳng / TURN / máy chủ gần / máy chủ xa), ping thật,
    // dao động, mất gói, độ lệch giờ, các loại địa chỉ ICE tìm được (IPv4/IPv6/mDNS/TURN), kiểu NAT, ping tới máy chủ. Không hiện IP.
    var diagT = 0, diagN = 0, diagPrev = null, selfT = null;
    function diag() {
      var open = ui && ui.isConnected;
      if (view !== 'diag') diagPrev = open ? view : null;
      view = 'diag';
      if (!selfT || (!selfT.run && now() - selfT.at > 30000)) runSelf();
      clearInterval(diagT); diagN = 0;
      diagT = setInterval(function () {
        if (view !== 'diag' || !ui || !ui.isConnected) { clearInterval(diagT); diagT = 0; return; }
        if (S) for (var k in S.peers) fastPing(S.peers[k]); // 4 lần/giây khi đang xem
        if (!(++diagN % 2)) diagRender();
      }, 250);
      diagRender();
    }
    function diagClose() {
      clearInterval(diagT); diagT = 0;
      var pv = diagPrev; diagPrev = null;
      if (S && !S.ended && !S.started && (pv === 'host' || pv === 'guest')) { view = pv; renderLobby(); return; }
      if (pv === 'home' && !room) { viewHome(); return; }
      view = 'home'; closeUi();
      if (!room && waiters.length && !S) viewHome();
    }
    function natOf(c) { var sx = c._sx || {}, by = {}, n = 0; for (var k in sx) { var ip = k.slice(0, k.lastIndexOf(':')); by[ip] = (by[ip] | 0) + 1; n++; } if (!n) return 'none'; for (var i in by) if (by[i] > 1) return 'sym'; return 'cone'; }
    function med(a) { if (!a || !a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }); return b[b.length >> 1]; }
    function runSelf() {
      var res = selfT = { at: now(), run: true, c: {}, tSx: 0, tRelay: 0, tDone: 0, edge: [], fn: [], err: '' }, t0 = now(), left = 3;
      function part() { if (--left <= 0) res.run = false; diagRender(); }
      if (mock || !root.RTCPeerConnection) { res.err = 'nortc'; part(); }
      else iceCfg().then(function (cfg) {
        var pc; try { pc = new RTCPeerConnection({ iceServers: cfg }); } catch (e) { res.err = 'rtc'; return part(); }
        res.turn = cfg.some(function (c) { return /^turns?:/.test([].concat(c.urls)[0] || ''); });
        try { pc.createDataChannel('t'); } catch (e) { /* */ }
        var tm = 0, fin = function () { if (res.tDone) return; res.tDone = now() - t0; clearTimeout(tm); try { pc.close(); } catch (e) { /* */ } part(); };
        pc.onicecandidate = function (e) {
          if (!e.candidate) return fin();
          var c = e.candidate.candidate || ''; candAdd(res.c, c);
          if (/ typ srflx/.test(c) && !res.tSx) res.tSx = now() - t0;
          if (/ typ relay/.test(c) && !res.tRelay) res.tRelay = now() - t0;
        };
        pc.onicegatheringstatechange = function () { if (pc.iceGatheringState === 'complete') fin(); };
        pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).catch(function () { res.err = 'rtc'; fin(); });
        tm = setTimeout(fin, 6000);
      });
      var k = 0;
      (function eg() {
        if (k++ >= 5 || mock) return part();
        var t = hr();
        ecall({ op: 'p' }).then(ejson).then(function (o) {
          if (!o || o.err || !o.ok) { res.edgeErr = (o && (o.err ? o.err + (o.st ? o.st : '') : o.off ? 'off' : 'bad')) || 'err'; return part(); }
          res.edge.push(hr() - t); if (o.rg) res.rg = o.rg; if (o.bl != null) { res.bl = o.bl; res.be = o.be; res.bms = o.bms; }
          diagRender(); eg();
        });
      })();
      var j = 0;
      (function fp() {
        if (j++ >= 3 || mock) return part();
        var t = hr();
        call({ a: 'ping' }).then(function (r) {
          if (r && (r.err === 'net' || r.err === 'noserver' || r.err === 'offline')) { res.fnErr = r.err; return part(); }
          res.fn.push(hr() - t); diagRender(); fp();
        });
      })();
    }
    function fmtMs(x) { return x == null || !(x >= 0) ? '–' : x < 100 ? (Math.round(x * 10) / 10).toFixed(1) + ' ms' : Math.round(x) + ' ms'; }
    var CT = { host: 'trong máy/LAN', srflx: 'công khai (STUN)', prflx: 'công khai (dò thấy)', relay: 'TURN' };
    function candTxt(set) {
      var a = [];
      for (var k in set) { if (k[0] === '_') continue; var f = k.split('·'); a.push((CT[f[0]] || f[0]) + ' ' + (f[1] === 'mdns' ? 'mDNS' : f[1] === 'v6' ? 'IPv6' : 'IPv4') + (f[2] ? ' TCP' : '') + (set[k] > 1 ? ' ×' + set[k] : '')); }
      return a.length ? a.join(' · ') : '–';
    }
    function selfVerdict(r) {
      if (r.err === 'nortc') return t('Trình duyệt này không có WebRTC – chỉ chơi được qua máy chủ.', 'This browser has no WebRTC – only server relay works.');
      if (r.err) return t('WebRTC bị lỗi trên trình duyệt này.', 'WebRTC failed in this browser.');
      if (!r.tDone) return t('Đang dò địa chỉ mạng…', 'Probing network addresses…');
      var c = r.c, v6 = !!(c['srflx·v6'] || c['host·v6']), nat = natOf(c), out = [];
      if (nat === 'none' && !v6) out.push(t('Không tới được máy chủ STUN (mạng chặn UDP?) – chỉ nối thẳng được khi CÙNG Wi-Fi; khác mạng sẽ đi qua máy chủ.', 'STUN unreachable (UDP blocked?) – direct only on the same Wi-Fi; otherwise via server.'));
      else if (nat === 'sym') out.push(t('NAT đối xứng (hay gặp ở 4G/5G, Wi-Fi công ty): khác mạng khó nối thẳng – có thể phải qua máy chủ (ping cao hơn). Cùng Wi-Fi vẫn nối thẳng.', 'Symmetric NAT (common on mobile data): direct links across networks are hard – may use the server. Same Wi-Fi still works directly.'));
      else if (nat === 'cone') out.push(t('NAT thường – nối thẳng được với đa số mạng.', 'Regular NAT – direct links work with most networks.'));
      out.push(v6 ? t('Có IPv6 – hai máy cùng có IPv6 thì nối thẳng rất dễ.', 'IPv6 available – two IPv6 devices connect directly easily.') : t('Không có IPv6.', 'No IPv6.'));
      if (r.turn) out.push(c['relay·v4'] || c['relay·v6'] ? t('Máy trung gian TURN: tới được.', 'TURN relay: reachable.') : t('Máy trung gian TURN: không tới được.', 'TURN relay: unreachable.'));
      return out.join(' ');
    }
    function pathName(w) { return ({ lan: t('Nối thẳng · cùng mạng', 'Direct · same network'), p2p: t('Nối thẳng qua Internet', 'Direct over the Internet'), turn: t('Qua máy trung gian TURN', 'Via TURN relay'), edge: t('Qua máy chủ gần (Edge)', 'Via nearby server (Edge)'), server: t('Qua máy chủ xa (Function)', 'Via distant server (Function)'), local: t('Cùng máy', 'Local') })[w] || t('Chưa nối', 'Not connected'); }
    function diagRows() {
      var rows = [], i;
      if (S && !S.ended) {
        rows.push(['#', t('Phòng', 'Room') + ' ' + S.code + ' · ' + (S.isHost ? t('chủ phòng', 'host') : t('khách', 'guest'))]);
        var any = false;
        for (var k in S.peers) {
          var x = peerStats(S.peers[k]); any = true;
          rows.push(['@', x.name + ' – ' + (x.alive ? pathName(x.path) : t('đang nối…', 'connecting…'))]);
          rows.push([t('Ping thật', 'Real ping'), fmtMs(x.rtt) + ' (' + t('thấp nhất', 'min') + ' ' + fmtMs(x.rttMin) + (x.last != null ? ', ' + t('vừa đo', 'last') + ' ' + fmtMs(x.last) : '') + ')']);
          rows.push([t('Dao động', 'Jitter'), fmtMs(x.jitter)]);
          rows.push([t('Mất gói', 'Loss'), x.loss == null ? (x.path === 'edge' || x.path === 'server' ? t('0 % (máy chủ gửi lại)', '0 % (server resends)') : '–') : Math.round(x.loss * 1000) / 10 + ' %']);
          if (x.iceRtt) rows.push([t('Ping mạng (ICE)', 'Network ping (ICE)'), fmtMs(x.iceRtt)]);
          if (x.lt) rows.push([t('Cặp địa chỉ', 'Candidate pair'), (CT[x.lt] || x.lt) + ' ↔ ' + (CT[x.rt] || x.rt) + ' · ' + (x.proto || '').toUpperCase() + (x.v6 ? ' · IPv6' : '') + (x.relayProto ? ' · TURN/' + x.relayProto.toUpperCase() : '')]);
          rows.push([t('Kênh nhanh', 'Fast channel'), x.fast ? t('có (không thứ tự, không gửi lại)', 'yes (unordered, no retransmit)') : t('không', 'no')]);
          if (x.off != null && !S.isHost) rows.push([t('Lệch giờ với chủ phòng', 'Clock offset to host'), fmtMs(Math.abs(x.off)) + (x.off < 0 ? ' (−)' : '')]);
          if (x.conn != null) rows.push([t('Thời gian nối', 'Connect time'), fmtMs(x.conn)]);
          if (x.lc) rows.push([t('Địa chỉ máy này', 'Local candidates'), candTxt(S.peers[k].link.lc)]);
          if (x.rc) rows.push([t('Địa chỉ máy kia', 'Remote candidates'), candTxt(S.peers[k].link.rc)]);
          if (x.ice) rows.push(['ICE', x.ice + (x.restarts ? ' · ' + t('khởi động lại', 'restarts') + ' ' + x.restarts : '') + (x.upgraded ? ' · ' + t('đã chuyển sang nối thẳng', 'upgraded to direct') + ' ×' + x.upgraded : '')]);
          if (x.backlog > 2000) rows.push([t('Đang chờ gửi', 'Queued'), Math.round(x.backlog / 1024) + ' KB']);
        }
        if (!any) rows.push(['', t('Chưa có ai nối vào.', 'Nobody connected yet.')]);
        rows.push([t('Mã bước', 'Step code'), stepCode(S.peers[S.isHost ? 1 : 0])]); // [w44]
      }
      var r = selfT || {};
      rows.push(['#', t('Mạng của máy này', 'This device\u2019s network')]);
      rows.push([t('Địa chỉ ICE', 'ICE candidates'), r.c ? candTxt(r.c) : '–']);
      rows.push([t('Kiểu NAT', 'NAT type'), r.tDone ? ({ none: t('không dò được', 'unknown'), sym: t('đối xứng', 'symmetric'), cone: t('thường (nối thẳng được)', 'regular (direct OK)') })[natOf(r.c || {})] : '…']);
      if (r.tSx) rows.push([t('STUN trả lời sau', 'STUN answered in'), fmtMs(r.tSx)]);
      rows.push([t('Máy chủ gần (Edge)', 'Nearby server (Edge)'), r.edge && r.edge.length ? fmtMs(med(r.edge)) + (r.rg ? ' · ' + r.rg : '') + (r.bl === 0 ? ' · ' + t('kho hỏng', 'store down') + ' (' + (r.be || '') + ')' : r.bl ? ' · ' + t('kho', 'store') + ' ' + fmtMs(r.bms) : '') : r.edgeErr ? t('không có', 'unavailable') + ' (' + r.edgeErr + ')' : '…']);
      rows.push([t('Đường nhanh (Edge)', 'Fast path (Edge)'), (S && S.simple) || simpleWanted() ? t('tắt – chế độ đơn giản', 'off – simple mode') : (S && S.edgeBad) || edgeKnown === false ? t('không dùng', 'not used') + ' (' + ((S && S.edgeWhy) || edgeWhy || '?') + ')' : edgeKnown ? t('dùng', 'in use') : '…']);
      if (lastErr) rows.push([t('Lỗi gần nhất', 'Last error'), lastErr.code + ' · ' + Math.round((now() - lastErr.at) / 1000) + ' s']);
      rows.push([t('Máy chủ mai mối', 'Signaling server'), r.fn && r.fn.length ? fmtMs(med(r.fn)) : r.fnErr ? t('không tới được', 'unreachable') : '…']);
      if (TL.ev.length) rows.push([t('Các bước nối', 'Connect steps'), TL.ev.map(function (e) { return e[0] + ' ' + e[1]; }).join(' · ')]);
      rows.push(['!', selfVerdict(r)]);
      for (i = 0; i < rows.length; i++) rows[i][1] = String(rows[i][1]);
      return rows;
    }
    function diagText() {
      var ua = (navigator.userAgent || '').replace(/\s+/g, ' ').slice(0, 160);
      return ['Kiểm tra mạng – ' + new Date().toISOString(), H.slug || '', ua].concat(diagRows().map(function (r) { return r[0] === '#' || r[0] === '@' ? '== ' + r[1] : r[0] === '!' ? '→ ' + r[1] : r[0] + ': ' + r[1]; })).join('\n');
    }
    function diagRender() {
      if (view !== 'diag') return;
      var rows = diagRows(); rows = rows.filter(function (r) { return r[0] === '!'; }).concat(rows.filter(function (r) { return r[0] !== '!'; })); // kết luận lên đầu
      var html = '<dl class="nt-dg">' + rows.map(function (r) {
        if (r[0] === '#') return '<dt class="h">' + esc(r[1]) + '</dt>';
        if (r[0] === '@') return '<dt class="p">' + esc(r[1]) + '</dt>';
        if (r[0] === '!') return '<dd class="v">' + esc(r[1]) + '</dd>';
        return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
      }).join('') + '</dl>';
      var hd = '<div class="hub-head"><div class="hub-ht"><p class="hub-kicker">' + H.icon('pulse') + t('Chơi online', 'Play online') + '</p><h2>' + t('Kiểm tra mạng', 'Network check') + '</h2></div></div>';
      setCard(hd + '<div class="hub-scroll">' + html + '<p class="nt-note">' + t('Ping dưới 40 ms chỉ có khi hai máy nối thẳng (cùng Wi-Fi, hoặc hai mạng cho nối thẳng). Đi qua máy chủ thì cộng thêm đường tới máy chủ. Bấm “Chép kết quả” rồi gửi cho chúng tôi nếu chơi bị lag.', 'Ping under 40 ms needs a direct link. Relayed paths add the trip to the server. Tap “Copy report” and send it to us if the game lags.') + '</p></div>' +
        '<div class="hub-row"><button class="hub-btn hub-primary" data-a="diagcp">' + H.icon('copy') + '<span>' + t('Chép kết quả', 'Copy report') + '</span></button>' +
        '<button class="hub-btn" data-a="diagre"' + (selfT && selfT.run ? ' disabled' : '') + '>' + H.icon('restart') + '<span>' + t('Đo lại', 'Re-test') + '</span></button>' +
        '<button class="hub-btn hub-ghost" data-a="diagx">' + H.icon('exit') + '<span>' + t('Quay lại', 'Back') + '</span></button></div>');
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
        edgeProbe(); turnFree(); // [w42] chuẩn bị sẵn trong lúc người chơi đọc sảnh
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
    function drop(ms) { if (!S) return; for (var k in S.peers) { var p = S.peers[k]; if (p.link && p.link.relay) { S.offUntil = now() + (ms || 17000); if (p.link.abort) p.link.abort(); continue; } if (p.link) { p.link.kill(); p.link = null; } } }
    root.addEventListener('pagehide', function () {
      if (!S || S.ended || !S.started) return;
      if (S.isHost) toGuests({ k: 'cl' }); else sendLink(S.peers[0], { k: 'bye' });
      flushNow(true); // chuyển tiếp: gửi ngay lời chào cuối (keepalive – trang đóng vẫn đi), bên kia không phải chờ hết hạn mới biết
    });
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden && S && !S.ended) { schedulePoll(true); tick(); } });
    // [w42] đổi mạng (Wi-Fi ↔ 4G, có mạng lại): khách khởi động lại ICE ngay (đường thẳng) / thử nối thẳng lại ngay (đang chuyển tiếp)
    function netChanged() {
      if (!S || S.ended || S.isHost || mock) return;
      var p = S.peers[0]; if (!p || !p.link) return;
      if (!p.link.relay) { if (p.alive) { p.rsAt = 0; iceRestart(p); } }
      else if (!p.rtc && !p.standby) { if ((p.upN | 0) >= BG_RETRY.length) p.upN = BG_RETRY.length - 1; p.rtcEnd = 0; p.relayAsk = now() - 100000; }
      schedulePoll(true);
    }
    root.addEventListener('online', netChanged);
    try { if (navigator.connection && navigator.connection.addEventListener) navigator.connection.addEventListener('change', netChanged); } catch (e) { /* */ }
    return { lobby: lobby, autoJoin: autoJoin, drop: drop, diag: diag, diagText: diagText, get room() { return room; },
      get state() { return S ? { code: S.code, started: S.started, host: S.isHost, sig: Object.keys(S.sig).length, tl: TL.ev.slice(), peers: Object.keys(S.peers).map(function (k) { var p = S.peers[k]; var x = peerStats(p); x.stats = p.path || null; x.rtc = !!p.rtc; x.edge = S.edgeOk; x.rtt = Math.round(p.rtt || 0); return x; }) } : null; } };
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
      '.nt-dg{margin:0;display:grid;gap:.15em;text-align:left;font-size:.88rem}.nt-dg div{display:grid;grid-template-columns:minmax(7.5em,38%) 1fr;gap:.6em;padding:.18em 0;border-bottom:1px solid var(--hub-line)}',
      '.nt-dg dt{opacity:.72}.nt-dg dd{margin:0;font-weight:700;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.nt-dg dt.h{opacity:1;font-weight:800;margin-top:.7em;font-size:.95rem}.nt-dg dt.p{opacity:1;font-weight:800;color:var(--hub-acc,#8f7dff);margin-top:.35em}',
      '.nt-dg dd.v{margin:0 0 .4em;padding:.6em .8em;border-radius:12px;background:var(--hub-card-2);font-weight:600;line-height:1.45}',
      '.hub-net .hub-row .hub-btn[data-a="diag"] span{font-size:.92em}',
      '.nt-ecode{margin:.5em 0 0;font-size:.8rem;opacity:.85;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.nt-ecode b{font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700;letter-spacing:.02em}',
      '.nt-esteps{margin:.3em 0 0;font-size:.72rem;opacity:.6;font-family:ui-monospace,Menlo,Consolas,monospace;overflow-wrap:anywhere;max-width:40em}',
      '@media (prefers-reduced-motion:reduce){.nt-code b{animation:none}.nt-spin{animation-duration:2s}}',
      '@media (max-height:520px) and (min-width:600px){.hub-net{width:min(760px,100%)}.nt-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1.2em;align-items:start}.nt-cols .nt-st{margin-top:.6em}}',
      '@media (max-height:520px){.nt-seats li{padding:.3em .7em}.nt-av{width:28px;height:28px}.nt-code b{height:46px;width:40px;font-size:1.6rem}.nt-opt{padding:.7em .9em}.nt-opts{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}',
      '@media (min-width:640px){.nt-opts{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  root.HubNetImpl.route = { normTo: normTo, hostTargets: hostTargets, hostRoute: hostRoute };
})(window);
