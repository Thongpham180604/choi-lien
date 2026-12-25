// net2p.js – chơi online 1–1 (mỗi người một máy) cho game 2 người. Bản sao giống hệt nhau trong mỗi game dùng (tests/net2p.test.js kiểm tra).
// Lo phần chung: vào phòng (Hub.net.lobby / link mời), sẵn sàng → bắt đầu (chủ phòng gieo hạt giống + cấu hình), ping, mất/nối lại kết nối,
// kết quả do chủ phòng quyết định, đấu lại, bỏ cuộc khi rời phòng, thẻ trạng thái nhỏ (tên hai người + ping) và màn chờ.
// Game tự lo mô phỏng: kiểu "đua song song" (mỗi máy chạy phần chơi của mình, gửi trạng thái ~12 lần/giây bằng state(), báo xong bằng fin())
// hoặc kiểu "chủ phòng chạy thật" (game tự gửi phím/ảnh chụp qua send(), chủ phòng gọi result()).
// Tin nội bộ có t bắt đầu bằng '_' ; tin của game dùng t khác.
const Hub = window.Hub;
const T = (vi, en) => (Hub && Hub.t ? Hub.t(vi, en) : vi);
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const qs = (k) => { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } };
// ?netlag=ms (kiểm thử): mỗi tin gửi đi trễ thêm ms/2
const LAG = Math.min(1000, +(qs('netlag') || 0) || 0);

// ---------- phần thuần (không DOM) – kiểm thử được trong node ----------
// Kết quả: chủ phòng gom fin của hai ghế; decide(f0, f1) → ghế thắng (0/1) hoặc -1 hoà
export function judge(fins, decide, early) {
  const a = fins[0], b = fins[1];
  if (a && b) return { done: true, w: decide(a, b) };
  const one = a || b;
  if (one && early && early(one)) return { done: false, early: true };
  return { done: false };
}
// đệm trạng thái đối thủ: lấy mẫu trễ `delay` ms, các trường số được nội suy tuyến tính, trường khác lấy theo mẫu mới hơn
// [w42] gói về không đều (đi qua máy chủ: theo đợt vài trăm ms) → need = phần trễ thêm cần có để vẫn nội suy được (khoảng cách giữa hai gói
// lớn thứ 3/30 gần nhất trừ nhịp gửi thường) – sample(delay ≥ 0) tự cộng vào nên hình đối thủ không đứng rồi giật
export class Interp {
  constructor(max = 12) { this.buf = []; this.max = max; this.gaps = []; this.need = 0; }
  clear() { this.buf.length = 0; this.gaps.length = 0; this.need = 0; }
  push(o, at) { const B = this.buf; if (B.length && at < B[B.length - 1].at) at = B[B.length - 1].at;
    if (B.length) { const G = this.gaps; G.push(at - B[B.length - 1].at); if (G.length > 30) G.shift(); if (G.length >= 6) { const a = G.slice().sort((x, y) => y - x), med = a[a.length >> 1]; this.need = Math.min(900, Math.max(0, a[Math.min(2, a.length - 1)] - med)); } }
    B.push({ at, o }); if (B.length > this.max) B.shift(); }
  get last() { const B = this.buf; return B.length ? B[B.length - 1].o : null; }
  sample(at, wrap) {
    const B = this.buf; if (!B.length) return null;
    if (at <= B[0].at || B.length === 1) return B[0].o.constructor === Object ? Object.assign({}, at <= B[0].at ? B[0].o : B[B.length - 1].o) : B[0].o;
    const L = B[B.length - 1];
    if (at >= L.at) { // quá mẫu cuối: ngoại suy ngắn (≤ 200 ms) theo vận tốc hai mẫu cuối
      const P = B[B.length - 2], dtp = L.at - P.at, ex = Math.min(at - L.at, 200), out = {};
      for (const k in L.o) { const v = L.o[k], p = P.o[k]; out[k] = typeof v === 'number' && typeof p === 'number' && dtp > 8 && !(wrap && wrap[k]) && Math.abs(v - p) < 1e6 ? v + (v - p) / dtp * ex : v; }
      return out;
    }
    let i = B.length - 2; while (i > 0 && B[i].at > at) i--;
    const A = B[i], C = B[i + 1], k = (at - A.at) / Math.max(1, C.at - A.at), out = {};
    for (const key in C.o) { const v = C.o[key], p = A.o[key]; out[key] = typeof v === 'number' && typeof p === 'number' && !(wrap && wrap[key] && Math.abs(v - p) > wrap[key] / 2) ? p + (v - p) * k : v; }
    return out;
  }
}

// ---------- giao diện: thẻ trạng thái + màn chờ ----------
let cssOn = false;
function css() {
  if (cssOn || typeof document === 'undefined') return; cssOn = true;
  const s = document.createElement('style');
  s.textContent = `.n2-chip{position:fixed;left:50%;top:calc(4px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:44;display:flex;gap:6px;align-items:center;max-width:min(92vw,460px);padding:3px 10px;border-radius:999px;background:rgba(20,16,40,.62);color:#fff;font:800 11px/1.25 "Be Vietnam Pro",system-ui,sans-serif;pointer-events:none;white-space:nowrap;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.n2-chip.bottom,.n2-chip.bl,.n2-chip.br{top:auto;bottom:calc(4px + env(safe-area-inset-bottom,0px))}.n2-chip.tl,.n2-chip.bl{left:calc(4px + env(safe-area-inset-left,0px));transform:none}.n2-chip.tr,.n2-chip.br{left:auto;right:calc(4px + env(safe-area-inset-right,0px));transform:none}
.n2-chip b{max-width:9em;overflow:hidden;text-overflow:ellipsis}.n2-chip i{font-style:normal;opacity:.75}.n2-chip .n2-p{font-variant-numeric:tabular-nums;color:#9ff0b4}.n2-chip .n2-p.mid{color:#ffe08a}.n2-chip .n2-p.bad{color:#ff9a8a}
.n2-chip .n2-a{color:#ffb3c7}.n2-chip .n2-b{color:#a9d8ff}
.n2-ov{position:fixed;inset:0;z-index:45;display:grid;place-items:center;background:rgba(14,10,32,.55);padding:16px;font-family:"Be Vietnam Pro",system-ui,sans-serif}
.n2-card{background:#fff;color:#2b2148;border-radius:22px;padding:18px 20px;max-width:min(400px,92vw);width:100%;display:grid;gap:10px;justify-items:center;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.35)}
.n2-card h3{margin:0;font-size:1.2rem;font-weight:900}.n2-card p{margin:0;font-size:.95rem;color:#5b5480;font-weight:600}
.n2-vs{display:flex;gap:10px;align-items:center;justify-content:center;font-weight:900;flex-wrap:wrap}.n2-vs span{padding:5px 12px;border-radius:12px;background:#f1edfb;max-width:10em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.n2-vs span.ok{background:#d9f7e4;color:#1d6b3c}
.n2-row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;width:100%}
.n2-btn{min-height:48px;min-width:8.5em;padding:0 18px;border:0;border-radius:14px;font:900 1rem "Be Vietnam Pro",system-ui,sans-serif;cursor:pointer;background:#ece8f7;color:#2b2148;touch-action:manipulation}.n2-btn.pri{background:#7b5cff;color:#fff}
.n2-spin{width:26px;height:26px;border-radius:50%;border:3px solid #e3dcf7;border-top-color:#7b5cff;animation:n2sp .8s linear infinite}@keyframes n2sp{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.n2-spin{animation:none}}`;
  document.head.appendChild(s);
}

// ---------- bộ điều khiển phòng ----------
// opt: { title(): chuỗi sảnh, onEnter(), onStart({seed,round,me,host,cfg}), onMsg(m), onResult(r), onExit(msg), decide(f0,f1), early(fin), cfg(), chip:'top'|'bottom'|false, rate }
export function net2p(opt) {
  const N = {
    room: null, active: false, inMatch: false, round: 0, rtt: 0, dropped: false, myRdy: false, peerRdy: false, peerHi: false, lastRes: null,
    peer: new Interp(), fins: [null, null], decided: false, wins: [0, 0],
    get supported() { return !!(Hub && Hub.net && Hub.net.supported); },
    get isHost() { return !!(N.room && N.room.isHost); },
    get me() { return seat; },
    get myName() { return names[seat] || T('Bạn', 'You'); },
    get foeName() { return names[1 - seat] || T('Đối thủ', 'Rival'); },
    open, attach, send, state, fin, result, ready, leave, wait, hideWait, chip: updChip, sample: (delay = 110, wrap) => N.peer.sample(now() - (delay >= 0 ? delay + N.peer.need : delay), wrap)
  };
  let seat = 0, names = [], pingT = 0, chipEl = null, ovEl = null, stT = 0, graceT = 0, chipT = 0;
  function raw(m) {
    const r = N.room; if (!r) return false;
    if (LAG) { setTimeout(() => { if (N.room === r) try { r.send(m); } catch (e) { /* */ } }, LAG / 2); return true; }
    try { return r.send(m); } catch (e) { console.warn('[net2p] send', e); return false; }
  }
  function send(m) { if (!N.inMatch && !(m && m.t && m.t[0] === '_')) return false; return raw(m); }
  function open() {
    if (!N.supported) { Hub.toast(T('Cần có mạng để chơi online.', 'You need to be online to play online.')); return Promise.resolve(false); }
    return Hub.net.lobby({ min: 2, max: 2, title: opt.title ? opt.title() : '', mode: 'online' }).then((r) => { if (r) { attach(r); return true; } return false; }, () => false);
  }
  function attach(r) {
    if (!r || r === N.room) return;
    if (N.room) leave(true);
    Object.assign(N, { room: r, active: true, inMatch: false, round: 0, rtt: 0, dropped: false, myRdy: false, peerRdy: false, peerHi: false, lastRes: null, fins: [null, null], decided: false, wins: [0, 0] });
    N.peer.clear(); seat = r.me | 0; names = (r.names || []).map((x) => String(x || '').slice(0, 16));
    r.on('msg', onMsg);
    r.on('drop', () => { N.dropped = true; updChip(); opt.onDrop && opt.onDrop(); });
    r.on('back', () => { N.dropped = false; updChip(); hi(); resend(); opt.onBack && opt.onBack(); });
    r.on('leave', () => gone(T('Đối thủ đã rời phòng.', 'Your rival left the room.')));
    r.on('close', () => gone(T('Phòng đã đóng (mất kết nối với chủ phòng).', 'The room closed (lost the host).')));
    clearInterval(pingT); pingT = setInterval(ping, 1500); ping();
    clearInterval(chipT); chipT = setInterval(updChip, 1000);
    css(); opt.onEnter && opt.onEnter();
    hi(); ready();
  }
  function hi() { raw({ t: '_hi', rdy: N.myRdy, r: N.round }); }
  function ping() { if (!N.room) return; raw({ t: '_pi', a: Math.round(now()) }); }
  // sau khi nối lại: gửi lại thứ có thể đã rơi
  function resend() {
    if (!N.room) return;
    if (N.inMatch && N.fins[N.me]) raw({ t: '_f', r: N.round, f: N.fins[N.me] });
    if (N.isHost && N.lastRes && N.lastRes.r === N.round) raw(N.lastRes);
    if (N.isHost && N.inMatch && N.goMsg) raw(N.goMsg);
  }
  function onMsg(m) {
    if (!m || typeof m !== 'object') return;
    const t = m.t;
    if (t === '_pi') { raw({ t: '_po', a: m.a }); return; }
    if (t === '_po') { const d = now() - m.a; if (d >= 0 && d < 10000) N.rtt = N.rtt ? N.rtt * 0.7 + d * 0.3 : d; return; }
    if (t === '_hi') { N.peerHi = true; if (m.rdy) N.peerRdy = true; maybeGo(); waitRefresh(); return; }
    if (t === '_r') { N.peerRdy = true; if (!N.inMatch && !N.myRdy && N.round > 0 && !m.q) Hub.toast('🔁 ' + esc(N.foeName) + T(' muốn đấu lại!', ' wants a rematch!'), 2200); maybeGo(); waitRefresh(); return; }
    if (t === '_go') { if (!N.isHost) begin(m); return; }
    if (t === '_s') { if ((m.r | 0) === N.round && N.inMatch) N.peer.push(m.o, now()); return; }
    if (t === '_f') { if ((m.r | 0) === N.round && N.isHost && N.inMatch) { N.fins[1] = m.f; check(); } else if ((m.r | 0) === N.round && !N.isHost) N.fins[0] = m.f; return; }
    if (t === '_res') { if (!N.isHost && (m.r | 0) === N.round && N.inMatch) done(m); return; }
    if (t && t[0] === '_') return;
    if (N.inMatch && opt.onMsg) opt.onMsg(m);
  }
  // sẵn sàng (đấu lại / hiệp sau). quiet: không hiện màn chờ (vd. giữa các hiệp)
  function ready(quiet) {
    if (!N.room || N.inMatch) return;
    N.myRdy = true; raw({ t: '_r', q: quiet ? 1 : 0 }); maybeGo();
    if (!quiet && !N.inMatch) wait();
  }
  function maybeGo() {
    if (!N.isHost || N.inMatch || !N.myRdy || !N.peerRdy || !N.peerHi) return;
    const g = { t: '_go', r: N.round + 1, seed: (Math.random() * 0x7ffffffe + 1) | 0, cfg: opt.cfg ? opt.cfg() : null };
    N.goMsg = g; raw(g); begin(g, true);
  }
  function begin(g, own) {
    if (!N.room) return;
    if (!own && N.inMatch && (g.r | 0) === N.round) return; // trùng (gửi lại sau khi nối lại)
    N.round = g.r | 0; N.inMatch = true; N.myRdy = false; N.peerRdy = false; N.fins = [null, null]; N.decided = false; N.lastRes = null; N.peer.clear();
    hideWait(); updChip();
    opt.onStart && opt.onStart({ seed: g.seed | 0, round: N.round, me: N.me, host: N.isHost, cfg: g.cfg || null });
  }
  // trạng thái của mình cho máy kia (vẽ bóng / thanh tiến độ) – tự giới hạn ~opt.rate lần/giây
  function state(o, force) {
    if (!N.inMatch) return;
    const t = now(); if (!force && t - stT < 1000 / (opt.rate || 12)) return; stT = t;
    raw({ t: '_s', r: N.round, o });
  }
  // mình đã xong lượt (ngã/về đích/hết giờ): f = { v: điểm, t: giây trong trận, … }
  function fin(f) {
    if (!N.inMatch || N.fins[N.me]) return;
    N.fins[N.me] = f; raw({ t: '_f', r: N.round, f });
    if (N.isHost) check();
  }
  function check() {
    if (!N.isHost || N.decided || !opt.decide) return;
    const j = judge(N.fins, opt.decide, opt.early);
    if (j.done) { clearTimeout(graceT); return result(j.w); }
    if (j.early && !graceT) graceT = setTimeout(() => { graceT = 0; if (N.decided || !N.inMatch) return; const f = N.fins; result(opt.decide(f[0], f[1])); }, Math.min(600, 200 + N.rtt));
  }
  // chủ phòng: chốt kết quả (w = ghế thắng, -1 hoà), x = dữ liệu thêm cho cả hai
  function result(w, x) {
    if (!N.isHost || N.decided || !N.inMatch) return;
    N.decided = true; clearTimeout(graceT); graceT = 0;
    const m = { t: '_res', r: N.round, w, f: N.fins, x: x == null ? null : x };
    N.lastRes = m; raw(m); done(m);
  }
  function done(m) {
    N.inMatch = false; N.decided = true;
    const me = N.me, w = m.w;
    if (w === 0 || w === 1) N.wins[w]++;
    updChip();
    opt.onResult && opt.onResult({ win: w === me, tie: w !== 0 && w !== 1, w, mine: (m.f || [])[me] || null, theirs: (m.f || [])[1 - me] || null, x: m.x, forfeit: !!m.ff, wins: [N.wins[me], N.wins[1 - me]] });
  }
  function gone(msg) {
    const r = N.room; if (!r) return;
    const was = N.inMatch;
    cleanup(); try { r.close(); } catch (e) { /* */ }
    if (was) { done({ w: seat, ff: 1, f: N.fins, x: null }); return; }
    if (ovEl) waitMsg(msg); else Hub.toast(esc(msg), 3200);
  }
  function cleanup() {
    const r = N.room; N.room = null; N.active = false; N.dropped = false; clearInterval(pingT); clearInterval(chipT); clearTimeout(graceT); graceT = 0;
    if (r) { try { r.off('msg', onMsg); } catch (e) { /* */ } }
    updChip();
  }
  // rời phòng (người chơi bấm) – silent: không gọi onExit
  function leave(silent) {
    const r = N.room; const was = N.inMatch; N.inMatch = false;
    cleanup(); hideWait();
    if (r) try { r.close(); } catch (e) { /* */ }
    if (!silent && opt.onExit) opt.onExit(was);
  }
  // ---------- giao diện ----------
  function updChip() {
    if (typeof document === 'undefined') return;
    if (!N.room || opt.chip === false) { if (chipEl) { chipEl.remove(); chipEl = null; } return; }
    css();
    if (!chipEl) { chipEl = document.createElement('div'); chipEl.className = 'n2-chip' + (typeof opt.chip === 'string' ? ' ' + opt.chip : ''); chipEl.setAttribute('role', 'status'); document.body.appendChild(chipEl); }
    let rr = 0, pt = ''; try { rr = N.room.rtt || 0; pt = N.room.path || ''; } catch (e) { /* */ } // [w42] ping thật của đường truyền (không tính hàng đợi)
    const rtt = Math.round(rr || N.rtt), cl = rtt > 180 ? 'bad' : rtt > 100 ? 'mid' : '', me = N.me;
    const a = me === 0 ? N.myName : N.foeName, b = me === 0 ? N.foeName : N.myName, sc = N.wins[0] + N.wins[1] ? ' <i>' + N.wins[0] + '–' + N.wins[1] + '</i>' : '';
    chipEl.innerHTML = '🌐 <b class="n2-a">' + esc(a) + (me === 0 ? ' (' + T('bạn', 'you') + ')' : '') + '</b>' + sc + ' <i>vs</i> <b class="n2-b">' + esc(b) + (me === 1 ? ' (' + T('bạn', 'you') + ')' : '') + '</b> ' +
      (N.dropped ? '<span class="n2-p bad">' + T('đang nối lại…', 'reconnecting…') + '</span>' : '<span class="n2-p ' + cl + '">' + (rtt ? rtt + ' ms' : '…') + (pt === 'edge' || pt === 'server' ? ' · ' + T('qua máy chủ', 'via server') : '') + '</span>');
  }
  function wait() {
    if (typeof document === 'undefined' || !N.room) return;
    css();
    if (!ovEl) { ovEl = document.createElement('div'); ovEl.className = 'n2-ov'; document.body.appendChild(ovEl); ovEl.addEventListener('click', ovClick); }
    waitRefresh();
  }
  function waitRefresh() {
    if (!ovEl || !N.room) return;
    const title = N.round > 0 ? T('Đấu lại?', 'Rematch?') : T('Phòng ', 'Room ') + esc(N.room.code);
    const sub = !N.peerHi ? T('Đang chờ đối thủ…', 'Waiting for your rival…') : N.peerRdy ? T('Bắt đầu ngay…', 'Starting…') : T('Chờ ', 'Waiting for ') + esc(N.foeName) + T(' bấm Đấu lại…', ' to press Rematch…');
    ovEl.innerHTML = '<div class="n2-card" role="dialog" aria-live="polite"><h3>🌐 ' + title + '</h3><div class="n2-vs"><span class="ok">' + esc(N.myName) + ' ✓</span>VS<span class="' + (N.peerRdy ? 'ok' : '') + '">' + esc(N.foeName) + (N.peerRdy ? ' ✓' : '') + '</span></div><div class="n2-spin" aria-hidden="true"></div><p>' + sub + '</p><div class="n2-row"><button class="n2-btn" data-n2="leave">' + T('Rời phòng', 'Leave room') + '</button></div></div>';
  }
  function waitMsg(msg) {
    if (!ovEl) wait(); if (!ovEl) { css(); ovEl = document.createElement('div'); ovEl.className = 'n2-ov'; document.body.appendChild(ovEl); ovEl.addEventListener('click', ovClick); }
    ovEl.innerHTML = '<div class="n2-card" role="alertdialog"><h3>🌐 ' + T('Online', 'Online') + '</h3><p>' + esc(msg) + '</p><div class="n2-row"><button class="n2-btn pri" data-n2="exit">' + T('Về menu', 'Back to menu') + '</button></div></div>';
  }
  function ovClick(e) {
    const b = e.target.closest('[data-n2]'); if (!b) return;
    Hub.sound && Hub.sound.play && Hub.sound.play('click');
    if (b.dataset.n2 === 'leave') leave(false);
    else { hideWait(); opt.onExit && opt.onExit(false); }
  }
  function hideWait() { if (ovEl) { ovEl.remove(); ovEl = null; } }
  // vào phòng từ link mời
  if (Hub && Hub.on) { Hub.on('netjoin', (r) => attach(r)); if (Hub.net && Hub.net.room) setTimeout(() => attach(Hub.net.room), 0); }
  if (typeof addEventListener !== 'undefined') addEventListener('pagehide', () => { if (N.room) try { N.room.close(); } catch (e) { /* */ } });
  return N;
}
