// net2p.js – chơi online 2 người, mỗi người một máy (dùng Hub.net). Bản chép giống hệt nhau ở mọi game dùng nó.
// Lo phần chung: sảnh chờ, bắt đầu trận (hạt giống chung), ping, tạm dừng hai phía, mất kết nối / nối lại, đối thủ rời (thắng do bỏ cuộc),
// đấu lại (cả hai cùng đồng ý), thanh trạng thái nhỏ. Phần đồng bộ trận là "luồng trạng thái": mỗi bên đẩy trạng thái của mình
// ~20–30 lần/giây (push) – máy chủ đẩy ảnh chụp trận, máy khách đẩy phím, hoặc mỗi bên đẩy trạng thái riêng (game tự chạy phần mình) –
// bên kia đọc lại bằng sample(): nội suy theo đồng hồ của người gửi, trễ ~1,3 nhịp gửi, nên mượt ở 50–150 ms.
// Phần thuần (Stream, lerp…) không dùng DOM → kiểm thử được bằng node.

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
export const lerp = (a, b, k) => a + (b - a) * k;
export function lerpAng(a, b, k) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; }
// nội suy vị trí trên màn hình cuộn vòng (wrap): đi đường ngắn nhất
export function lerpWrap(a, b, k, span) { let d = b - a; if (d > span / 2) d -= span; else if (d < -span / 2) d += span; let v = a + d * k; if (v < 0) v += span; else if (v >= span) v -= span; return v; }
// số ngẫu nhiên theo hạt giống (giống nhau trên hai máy)
export function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const q1 = (v) => Math.round(v * 10) / 10;
export const q2 = (v) => Math.round(v * 100) / 100;
export const q3 = (v) => Math.round(v * 1000) / 1000;

// ---------- luồng trạng thái có đồng hồ (thuần) ----------
// add(t, s, at): t = giờ người gửi (ms), at = giờ nhận ở máy này. Độ lệch đồng hồ = min(at - t) trong cửa sổ ~3 s (bỏ phần trễ dao động).
// sample(at): trả { a, b, k, ex } – nội suy giữa hai bản a, b tại giờ (at - lệch - trễ); quá bản mới nhất thì a = b = mới nhất, ex = số giây vượt.
export class Stream {
  constructor(hz = 20) { this.setHz(hz); this.reset(); }
  setHz(hz) { this.iv = 1000 / Math.max(1, hz); this.base = this.delay = this.iv * 1.35 + 18; }
  reset() { this.buf = []; this.offs = []; this.off = null; this.last = null; this.n = 0; this.late = []; if (this.base) this.delay = this.base; }
  add(t, s, at = now()) {
    if (typeof t !== 'number' || !isFinite(t)) return false;
    const L = this.buf[this.buf.length - 1];
    if (L && t <= L.t) { if (t < L.t - 5000) this.reset(); else return false; } // cũ / trùng (gửi lại) → bỏ; đồng hồ bên kia chạy lại → làm lại
    const o = at - t; this.offs.push([at, o]);
    while (this.offs.length > 2 && this.offs[0][0] < at - 3000) this.offs.shift();
    let m = Infinity; for (const x of this.offs) if (x[1] < m) m = x[1];
    this.off = this.off == null ? m : m < this.off ? m : this.off + (m - this.off) * 0.08;
    // [w39] trễ vẽ tự chỉnh theo độ giật thật (đi qua máy chủ: gói về theo đợt cách nhau vài trăm ms) – không giật/đứng hình
    this.late.push(o - this.off); if (this.late.length > 40) this.late.shift();
    if (this.late.length >= 5) { const a = this.late.slice().sort((x, y) => x - y), p = a[Math.floor((a.length - 1) * 0.9)]; this.delay = Math.min(1500, Math.max(this.base, p + this.iv * 0.4 + 10)); }
    this.buf.push({ t, s }); if (this.buf.length > 40) this.buf.shift();
    this.last = s; this.n++; return true;
  }
  get ready() { return this.buf.length > 0; }
  // giờ người gửi đang được vẽ ở máy này
  rt(at = now()) { return at - (this.off || 0) - this.delay; }
  sample(at = now()) {
    const B = this.buf; if (!B.length) return null;
    const rt = this.rt(at), N = B[B.length - 1];
    if (rt >= N.t) return { a: N.s, b: N.s, k: 0, ex: Math.min(0.25, (rt - N.t) / 1000) };
    let i = B.length - 1; while (i > 0 && B[i - 1].t > rt) i--;
    if (i === 0) return { a: B[0].s, b: B[0].s, k: 0, ex: 0 };
    const A = B[i - 1], C = B[i], k = (rt - A.t) / Math.max(1, C.t - A.t);
    return { a: A.s, b: C.s, k: k < 0 ? 0 : k > 1 ? 1 : k, ex: 0 };
  }
}
// nội suy hai danh sách thực thể theo id (thực thể mới xuất hiện / biến mất thì lấy bản có)
export function lerpList(A, B, k, id, fn) {
  const out = [], m = new Map(); if (A) for (const e of A) m.set(e[id], e);
  if (B) for (const e of B) { const a = m.get(e[id]); out.push(a ? fn(a, e, k) : e); }
  return out;
}

// ---------- phiên online ----------
const LS = { S: null };
function css() {
  if (typeof document === 'undefined' || document.getElementById('n2p-css')) return;
  const st = document.createElement('style'); st.id = 'n2p-css';
  st.textContent = '.n2p-pill{position:fixed;z-index:60;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 4px);display:flex;align-items:center;gap:6px;max-width:calc(100vw - 120px);padding:3px 10px;border-radius:99px;background:rgba(20,16,40,.72);color:#fff;font:700 12px/1.3 "Be Vietnam Pro",system-ui,sans-serif;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}' +
    '.n2p-pill.bot,.n2p-pill.bl,.n2p-pill.br{top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 4px)}.n2p-pill.tl,.n2p-pill.bl{left:calc(env(safe-area-inset-left,0px) + 6px);transform:none;max-width:44vw}.n2p-pill.tr,.n2p-pill.br{left:auto;right:calc(env(safe-area-inset-right,0px) + 6px);transform:none;max-width:44vw}.n2p-pill i{width:8px;height:8px;border-radius:50%;background:#3fd27a;flex:none}.n2p-pill i.w{background:#f2c14e}.n2p-pill i.b{background:#e8536f}.n2p-pill b{overflow:hidden;text-overflow:ellipsis}.n2p-pill .me{color:#ffe38a}' +
    '.n2p-ban{position:fixed;z-index:61;left:50%;top:50%;transform:translate(-50%,-50%);width:min(340px,calc(100vw - 32px));padding:16px 18px;border-radius:18px;background:rgba(24,18,48,.94);color:#fff;text-align:center;font:600 14px/1.45 "Be Vietnam Pro",system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.4)}' +
    '.n2p-ban b{display:block;font-size:17px;margin-bottom:4px}.n2p-ban p{margin:0 0 12px;opacity:.85}.n2p-ban button{font:800 15px "Be Vietnam Pro",system-ui,sans-serif;min-height:46px;padding:0 20px;border-radius:14px;border:0;background:#fff;color:#2a2250;cursor:pointer}' +
    '.n2p-spin{display:inline-block;width:22px;height:22px;margin-bottom:6px;border:3px solid rgba(255,255,255,.25);border-top-color:#fff;border-radius:50%;animation:n2p-r 0.9s linear infinite}@keyframes n2p-r{to{transform:rotate(1turn)}}';
  document.head.appendChild(st);
}

export class Net2P {
  // cfg: { title, hz (luồng, mặc định 20), pill: 'top'|'bottom'|'tl'|'tr'|'bl'|'br' (chỗ đặt thanh tên + ping), pillY (px, dời thanh xuống khi ở trên), pauseBanner (false = không che màn khi bên kia tạm dừng), start(info), msg(m), over(res), end(why), wait(on) }
  constructor(cfg) {
    this.cfg = cfg; this.H = typeof window !== 'undefined' ? window.Hub : null;
    this.room = null; this.active = false; this.phase = 'off'; // off | wait | play | over
    this.st = new Stream(cfg.hz || 20); this.dq = []; this.lastPush = -1e9; this.rtt = 0; this.round = 0;
    this.peerPause = false; this.mePause = false; this.dropped = false; this.votes = [false, false]; this.info = null;
    this.pill = null; this.ban = null; this.pingT = 0;
    const H = this.H;
    if (H) {
      H.on('netjoin', (r) => this.join(r));
      H.on('pause', () => { if (this.active) { this.mePause = true; this.send0({ $: 'pz', v: 1 }); } });
      H.on('resume', () => { if (this.active) { this.mePause = false; this.send0({ $: 'pz', v: 0 }); } });
      if (H.net && H.net.room) setTimeout(() => { if (!this.room && H.net.room) this.join(H.net.room); }, 0);
    }
  }
  T(vi, en) { return this.H ? this.H.t(vi, en) : vi; }
  get supported() { return !!(this.H && this.H.net && this.H.net.supported); }
  get host() { return !!(this.room && this.room.isHost); }
  get me() { return this.room ? this.room.me : 0; }
  get names() { return this.room ? this.room.names : ['', '']; }
  get peerName() { return this.names[1 - this.me] || this.T('Bạn kia', 'Friend'); }
  get myName() { return this.names[this.me] || this.T('Bạn', 'You'); }
  // sim cần đứng chờ: bên kia tạm dừng hoặc đang mất kết nối
  get hold() { return this.active && (this.peerPause || this.dropped); }
  get playing() { return this.active && this.phase === 'play'; }
  get againLabel() { return this.T('Đấu lại', 'Rematch'); }
  // mở sảnh chờ → Promise<boolean>
  open() {
    if (!this.supported) { this.H && this.H.net && this.H.net.lobby({}); return Promise.resolve(false); }
    if (this.room) return Promise.resolve(true);
    return this.H.net.lobby({ min: 2, max: 2, title: this.cfg.title }).then((r) => { if (!r) return false; this.join(r); return true; });
  }
  join(r) {
    if (!r || r === this.room) return;
    if (this.room) this.leave(true);
    this.room = r; this.active = true; this.phase = 'wait'; this.votes = [false, false]; this.peerPause = this.mePause = this.dropped = false; this.round = 0;
    css();
    r.on('msg', (m, from) => this.onMsg(m, from));
    r.on('drop', () => { this.dropped = true; this.banner('drop'); this.ui(); });
    r.on('back', () => { this.dropped = false; this.banner(null); this.ui(); if (this.host && this.phase === 'play' && this.cfg.back) this.cfg.back(); this.send0({ $: 'pz', v: this.mePause ? 1 : 0 }); });
    r.on('leave', () => this.gone('left'));
    r.on('close', () => this.gone('closed'));
    this.pingT = setInterval(() => { this.send0({ $: 'pg', t: now() }); this.ui(); }, 2000);
    this.ui();
    if (this.cfg.joined) this.cfg.joined(this);
    if (this.host) setTimeout(() => { if (this.room === r && this.phase === 'wait' && this.cfg.autoGo !== false) this.go(); }, 250);
    else this.send0({ $: 'hi' }); // [w42] khách chào (cả khi tải lại trang rồi vào lại đúng ghế) → chủ phòng đang đấu thì gửi lại lệnh bắt đầu
  }
  // chủ phòng bắt đầu trận (opt: lựa chọn của chủ phòng gửi kèm)
  go(opt) {
    if (!this.host || !this.room) return;
    if (opt === undefined && this.cfg.opt) opt = this.cfg.opt();
    const m = { $: 'go', seed: (Math.random() * 0x7ffffffe | 0) + 1, opt: opt == null ? null : opt, r: this.round + 1 };
    this.lastGo = m; this.send0(m); this.begin(m);
  }
  begin(m) {
    this.round = m.r | 0; this.phase = 'play'; this.votes = [false, false]; this.st.reset(); this.dq = []; this.lastPush = -1e9; this.banner(null);
    this.info = { host: this.host, me: this.me, names: this.names.slice(), seed: m.seed >>> 0, opt: m.opt, round: this.round };
    this.ui();
    try { this.cfg.start(this.info); } catch (e) { this.err(e); }
  }
  send0(m) { if (!this.room) return false; try { return this.room.send(m, this.host ? 1 : 0); } catch (e) { this.err(e); return false; } }
  // tin riêng của game (trường $ dành cho net2p)
  send(m) { return this.send0(m); }
  // đẩy trạng thái của mình (giới hạn theo hz; force = gửi ngay)
  push(s, force) {
    if (!this.active || this.phase !== 'play') return false;
    const t = now(); if (!force && t - this.lastPush < this.st.iv - 4) return false;
    this.lastPush = t; return this.send0({ $: 's', r: this.round, t: Math.round(t * 10) / 10, s });
  }
  get peer() { return this.st.last; }
  // các bản trạng thái bên kia đã tới giờ vẽ (theo thứ tự, mỗi bản một lần) – dùng cho sự kiện hiệu ứng/âm thanh khớp với hình
  drain(fn, all) { const rt = this.st.rt(), Q = this.dq; while (Q.length && (all || Q[0].t <= rt)) fn(Q.shift().s); }
  sample(at) { return this.st.sample(at); }
  // trận xong: res do bên quyết định (thường là chủ phòng) gửi; cả hai gọi cfg.over(res)
  over(res) {
    if (!this.active || this.phase !== 'play') return;
    this.send0({ $: 'ov', r: this.round, res }); this.ended(res);
  }
  ended(res) { this.phase = 'over'; this.votes = [false, false]; this.ui(); try { this.cfg.over && this.cfg.over(res, this.info); } catch (e) { this.err(e); } }
  // gọi trong Hub.on('restart'): đang online thì Hub "Chơi lại" = xin đấu lại (trả true = đã xử lý, game đừng tự chơi lại)
  again() {
    if (!this.active) return false;
    if (this.phase !== 'over') return true;
    this.votes[this.me] = true; this.send0({ $: 'ag' });
    if (this.host && this.votes[1]) this.go(); else this.banner('again');
    return true;
  }
  leave(silent) {
    const r = this.room; if (!r) return;
    const wasPlay = this.phase === 'play';
    this.room = null; this.active = false; this.phase = 'off'; clearInterval(this.pingT); this.banner(null); this.ui();
    try { r.close(); } catch (e) { /* */ }
    if (!silent && this.cfg.end) this.cfg.end('me', wasPlay);
  }
  gone(why) {
    if (!this.room) return;
    const wasPlay = this.phase === 'play', r = this.room;
    this.room = null; this.active = false; this.phase = 'off'; clearInterval(this.pingT); this.banner(null); this.ui();
    try { r.close(); } catch (e) { /* */ }
    if (this.H) this.H.toast(why === 'left' ? this.T('Đối thủ đã rời phòng.', 'Your friend left the room.') : this.T('Phòng đã đóng (chủ phòng rời đi hoặc mất kết nối).', 'The room closed (the host left or lost connection).'), 3600);
    if (this.cfg.end) this.cfg.end(why, wasPlay);
  }
  onMsg(m, from) {
    if (!m || typeof m !== 'object') return;
    if (this.host ? from !== 1 : from !== 0) return;
    switch (m.$) {
      case 's': if (m.r === this.round && this.phase === 'play' && this.st.add(m.t, m.s)) { if (this.dq.length > 200) this.dq.shift(); this.dq.push(m); if (this.cfg.recv) try { this.cfg.recv(m.s); } catch (e) { this.err(e); } } return;
      case 'go': if (!this.host && !(this.phase === 'play' && (m.r | 0) === this.round)) this.begin(m); return;
      case 'hi': if (this.host && this.phase === 'play' && this.lastGo) this.send0(this.lastGo); return;
      case 'ov': if (this.phase === 'play' && m.r === this.round) this.ended(m.res); return;
      case 'ag': this.votes[1 - this.me] = true; if (!this.host && this.phase === 'wait') { this.votes[this.me] = true; this.send0({ $: 'ag' }); return; } if (this.phase === 'over') { if (this.host && this.votes[this.me]) this.go(); else if (this.H && !this.votes[this.me]) this.H.toast(this.T(this.peerName + ' muốn đấu lại', this.peerName + ' wants a rematch'), 2600); } return;
      case 'pz': this.peerPause = !!m.v; if (this.cfg.pauseBanner !== false) this.banner(this.peerPause ? 'pause' : null); this.ui(); if (this.cfg.wait) this.cfg.wait(this.hold); return;
      case 'pg': this.send0({ $: 'po', t: m.t }); return;
      case 'po': { const r = now() - m.t; if (r >= 0 && r < 30000) this.rtt = this.rtt ? this.rtt * 0.6 + r * 0.4 : r; this.ui(); return; }
    }
    if (m.$ == null && this.cfg.msg) try { this.cfg.msg(m); } catch (e) { this.err(e); }
  }
  err(e) { if (this.H && this.H.error) this.H.error(e); else console.error(e); }
  // ---------- giao diện nhỏ ----------
  ui() {
    if (typeof document === 'undefined') return;
    if (!this.active) { if (this.pill) { this.pill.remove(); this.pill = null; } return; }
    if (!this.pill) { this.pill = document.createElement('div'); this.pill.className = 'n2p-pill' + ({ bottom: ' bot', tl: ' tl', tr: ' tr', bl: ' bl', br: ' br' }[this.cfg.pill] || ''); this.pill.setAttribute('aria-live', 'polite'); if (this.cfg.pillY) this.pill.style.top = 'calc(env(safe-area-inset-top,0px) + ' + this.cfg.pillY + 'px)'; document.body.appendChild(this.pill); }
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let rr = 0, pt = ''; try { rr = this.room.rtt || 0; pt = this.room.path || ''; } catch (e) { /* */ } rr = rr || this.rtt; // [w42] ping thật của đường truyền (không tính hàng đợi)
    const st = this.dropped ? 'b' : this.peerPause || rr > 220 ? 'w' : '';
    const ping = this.dropped ? this.T('mất kết nối', 'reconnecting') : rr ? Math.round(rr) + ' ms' + (pt === 'edge' || pt === 'server' ? ' · ' + this.T('qua máy chủ', 'via server') : '') : '…';
    const html = '<i class="' + st + '"></i><b class="me">' + esc(this.myName) + '</b>⟷<b>' + esc(this.peerName) + '</b><span>· ' + ping + '</span>';
    if (this.pill._h !== html) { this.pill.innerHTML = html; this.pill._h = html; }
  }
  banner(kind) {
    if (typeof document === 'undefined') return;
    if (this.ban) { clearInterval(this.ban._t); this.ban.remove(); this.ban = null; }
    if (!kind || !this.active) return;
    const b = document.createElement('div'); b.className = 'n2p-ban'; b.setAttribute('role', 'status');
    const pn = this.peerName.replace(/[&<>"]/g, '');
    if (kind === 'drop') {
      b.innerHTML = '<i class="n2p-spin"></i><b>' + (this.host ? this.T('Đối thủ mất kết nối', 'Friend disconnected') : this.T('Mất kết nối với chủ phòng', 'Lost connection to the host')) + '</b><p>' + this.T('Đang chờ nối lại… trận tạm dừng', 'Waiting to reconnect… match paused') + ' <span data-c>20</span>s</p><button data-x>' + this.T('Rời trận', 'Leave match') + '</button>';
      const t0 = now(); b._t = setInterval(() => { const c = b.querySelector('[data-c]'); if (c) c.textContent = Math.max(0, Math.ceil(20 - (now() - t0) / 1000)); }, 500);
    } else if (kind === 'pause') b.innerHTML = '<b>⏸ ' + this.T(pn + ' đang tạm dừng', pn + ' paused') + '</b><p>' + this.T('Trận sẽ tiếp tục khi bạn ấy quay lại.', 'The match resumes when they come back.') + '</p><button data-x>' + this.T('Rời trận', 'Leave match') + '</button>';
    else if (kind === 'again') b.innerHTML = '<i class="n2p-spin"></i><b>' + this.T('Chờ ' + pn + ' đồng ý đấu lại…', 'Waiting for ' + pn + ' to accept…') + '</b><p></p><button data-x>' + this.T('Rời phòng', 'Leave room') + '</button>';
    b.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) this.leave(); });
    document.body.appendChild(b); this.ban = b;
  }
}
