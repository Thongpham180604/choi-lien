let baseDelay = 110;
// net2p.js – chơi online 2 người, mỗi người một máy (dùng chung cho các game 2 người; mỗi game giữ một bản sao giống hệt).
// Bọc Hub.net: sảnh chờ → bảng phòng (tên hai bên, sẵn sàng, tỉ số các ván) → ván đấu → bảng kết quả (Đấu lại / Rời phòng).
// Có sẵn: đo ping + ước lượng đồng hồ máy bên kia, tạm dừng/nối lại, đối thủ rời = thắng xử thua, đồng bộ lại sau khi nối lại.
// Ba kiểu ván:
//  · 'race' – mỗi máy tự chạy ván của mình (cùng hạt giống), gửi tiến độ cho bên kia xem; xong thì gửi kết quả, chủ phòng phân xử.
//  · 'rt'   – thời gian thực, chủ phòng chạy mô phỏng (ghế 0), khách (ghế 1) gửi điều khiển, chủ gửi ảnh chụp; khách nội suy (Interp).
//  · 'turn' – lượt/sự kiện do game tự gửi; chủ phòng gọi finish().
// Phần thuần (rng, Interp, Clock, judge, machine) không đụng DOM nên kiểm thử được bằng node.
const W = typeof window !== 'undefined' ? window : globalThis;
const T = (vi, en) => (W.Hub && W.Hub.t ? W.Hub.t(vi, en) : vi);
const nowMs = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
// thử nghiệm: ?n2plag=120 giả lập trễ mạng 120 ms khứ hồi (±20% dao động, vẫn đúng thứ tự)
const LAG = (() => { try { return +((W.location.search.match(/[?&]n2plag=(\d+)/) || [])[1]) || 0; } catch (e) { return 0; } })();
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- thuần ----------
export function rng(seed) { let a = seed >>> 0 || 1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// chạy f() với Math.random thay bằng bộ sinh số r (để phần ngẫu nhiên của ván – đĩa bay, kiểu ném… – giống hệt trên hai máy)
export function withRng(r, f) { if (!r) return f(); const mr = Math.random; Math.random = r; try { return f(); } finally { Math.random = mr; } }
export const lerp = (a, b, f) => a + (b - a) * f;
export function lerpAng(a, b, f) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * f; }
// làm tròn số để gói tin nhỏ (q = số chữ số thập phân)
export const q = (v, n = 1) => { const m = Math.pow(10, n); return Math.round((+v || 0) * m) / m; };
// kẹp số từ mạng (dữ liệu xấu không làm hỏng ván)
export const num = (v, lo, hi, d = 0) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };

// Bộ đệm ảnh chụp có mốc thời gian (đồng hồ chủ phòng) → lấy cặp (a, b, f) để nội suy tại thời điểm t
// [w42] mỗi lần nhận một mẫu: "tuổi" của mẫu mới nhất ngay trước khi mẫu này tới (giờ chủ phòng lúc nhận − mốc mẫu trước) → độ trễ vẽ cần
// có để luôn còn mẫu mới hơn mà nội suy (xem LAT / createOnline.idelay). Interp.now: giờ chủ phòng ước lượng (createOnline gán)
export const LAT = { a: new Float32Array(64), n: 0, need() { const k = Math.min(LAT.n, 64); if (k < 12) return 0; const s = Array.from(LAT.a.subarray(0, k)).sort((x, y) => x - y); return s[Math.floor(k * 0.94)]; } };
export class Interp {
  constructor(max = 40) { this.max = max; this.b = []; }
  clear() { this.b.length = 0; }
  push(t, s) { const b = this.b; if (b.length && t <= b[b.length - 1].t) { if (t === b[b.length - 1].t) b[b.length - 1].s = s; return false; }
    if (b.length && Interp.now) { const age = Interp.now() - b[b.length - 1].t; if (age >= 0 && age < 3000) LAT.a[LAT.n++ % 64] = age; }
    b.push({ t, s }); if (b.length > this.max) b.shift(); return true; }
  get latest() { return this.b.length ? this.b[this.b.length - 1].s : null; }
  get latestT() { return this.b.length ? this.b[this.b.length - 1].t : -Infinity; }
  at(t) {
    const b = this.b; if (!b.length) return null;
    if (t <= b[0].t) return { a: b[0].s, b: b[0].s, f: 0, ta: b[0].t };
    for (let i = b.length - 1; i >= 0; i--) {
      if (b[i].t <= t) { const n = b[i + 1]; if (!n) return { a: b[i].s, b: b[i].s, f: 0, ta: b[i].t, late: t - b[i].t }; return { a: b[i].s, b: n.s, f: (t - b[i].t) / (n.t - b[i].t), ta: b[i].t }; }
    }
    return null;
  }
}

// Ước lượng độ lệch đồng hồ máy bên kia: giữ 10 mẫu gần nhất, dùng mẫu có rtt nhỏ nhất (ít nhiễu nhất)
export class Clock {
  constructor() { this.s = []; this.off = 0; this.rtt = 0; this.ok = false; }
  sample(sent, peerT, recv) {
    const rtt = recv - sent; if (!(rtt >= 0) || rtt > 5000) return;
    this.s.push({ rtt, off: peerT + rtt / 2 - recv }); if (this.s.length > 10) this.s.shift();
    let best = this.s[0]; for (const x of this.s) if (x.rtt < best.rtt) best = x;
    // dịch dần để hình không giật khi độ lệch thay đổi
    this.off = this.ok ? this.off + (best.off - this.off) * 0.3 : best.off;
    this.rtt = this.ok ? this.rtt * 0.7 + rtt * 0.3 : rtt; this.ok = true;
  }
  peer(t) { return t + this.off; }
}

// Phân xử ván 'race': so điểm (cao hơn thắng, hoặc thấp hơn nếu lower), hoà nếu bằng; trả ghế thắng hoặc -1
export function judge(a, b, lower = false) {
  if (a == null && b == null) return -1; if (a == null) return 1; if (b == null) return 0;
  if (a === b) return -1; return (lower ? a < b : a > b) ? 0 : 1;
}

// Máy trạng thái của phòng (thuần): ván thứ k, ai sẵn sàng, tỉ số. Dùng trong createOnline và kiểm thử.
export function machine() {
  const m = { k: 0, rdy: [0, 0], cfg: [null, null], wins: [0, 0], playing: false, res: [null, null], ended: 0, last: null };
  m.ready = (seat, k, cfg) => { if (k <= m.k) return false; m.rdy[seat] = k; m.cfg[seat] = cfg == null ? null : cfg; return m.rdy[0] === m.k + 1 && m.rdy[1] === m.k + 1; };
  m.start = (k) => { if (k <= m.k) return false; m.k = k; m.playing = true; m.res = [null, null]; return true; };
  m.finish = (k, res) => { if (k !== m.k || m.ended === k) return false; m.ended = k; m.playing = false; m.last = res; if (res && res.win >= 0 && res.win <= 1) m.wins[res.win]++; return true; };
  return m;
}

// ---------- giao diện + mạng ----------
let cssDone = false;
function css() {
  if (cssDone || !W.document) return; cssDone = true;
  const st = document.createElement('style');
  st.textContent = [
    '.n2p-ov{position:fixed;inset:0;z-index:45;display:grid;place-items:center;padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));background:radial-gradient(60% 55% at 50% 42%,rgba(80,140,255,.18),transparent 70%),rgba(8,12,24,.62);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);font-family:"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",sans-serif;color:#f3f6ff;touch-action:manipulation;-webkit-user-select:none;user-select:none;animation:n2pIn .2s ease both}',
    '@keyframes n2pIn{from{opacity:0}to{opacity:1}}',
    '.n2p-card{width:min(420px,100%);max-height:100%;overflow:auto;overscroll-behavior:contain;padding:18px 18px 16px;border-radius:24px;text-align:center;background:linear-gradient(180deg,rgba(40,52,86,.97),rgba(22,28,48,.97));border:1px solid rgba(255,255,255,.14);box-shadow:0 24px 60px -20px rgba(0,0,0,.7)}',
    '.n2p-k{display:inline-block;margin:0 0 6px;padding:3px 10px;border-radius:99px;font-size:.66rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#9cc2ff;background:rgba(120,170,255,.14)}',
    '.n2p-card h2{margin:2px 0 4px;font-size:1.45rem;font-weight:800;line-height:1.15}',
    '.n2p-sub{margin:2px 0;color:#c4cde4;font-size:.92rem;line-height:1.35}',
    '.n2p-vs{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;margin:12px 0 4px}',
    '.n2p-p{display:flex;flex-direction:column;align-items:center;gap:2px;padding:9px 6px;border-radius:16px;background:rgba(255,255,255,.06);border:2px solid var(--c);min-width:0}',
    '.n2p-p b{font-size:1rem;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.n2p-p small{font-size:.74rem;color:#c4cde4}.n2p-p .n2p-r{color:#7dffb0;font-weight:800}',
    '.n2p-p i{font-style:normal;font-size:.66rem;font-weight:800;letter-spacing:.08em;color:var(--c)}',
    '.n2p-sc{font-size:1.5rem;font-weight:800;letter-spacing:.04em;color:#ffe08a}',
    '.n2p-hint{margin:8px 0 0;font-size:.8rem;color:#aab6d3;line-height:1.35}',
    '.n2p-row{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}',
    '.n2p-row button{flex:1 1 0;min-height:52px;border-radius:16px;font:inherit;font-weight:800;font-size:1rem;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#f3f6ff;cursor:pointer;touch-action:manipulation}',
    '.n2p-row .n2p-go{flex:2 1 0;border-color:transparent;color:#10213f;background:linear-gradient(180deg,#8fd0ff,#4f9dff);box-shadow:0 10px 24px -10px #4f9dff}',
    '.n2p-row button:disabled{opacity:.55;cursor:default;filter:saturate(.4)}',
    '.n2p-row button:active:not(:disabled){transform:scale(.97)}',
    '.n2p-row button:focus-visible{outline:3px solid #ffe08a;outline-offset:2px}',
    '.n2p-hud{position:fixed;left:50%;transform:translateX(-50%);z-index:44;display:flex;align-items:center;gap:6px;padding:3px 10px;border-radius:99px;background:rgba(10,14,28,.55);color:#fff;font:700 11.5px "Be Vietnam Pro",system-ui,sans-serif;pointer-events:none;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis}',
    '.n2p-hud .d{width:8px;height:8px;border-radius:50%;flex:none}',
    '.n2p-hud .pg{opacity:.85;font-weight:600}',
    '.n2p-ban{position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:44;padding:12px 18px;border-radius:16px;background:rgba(10,14,28,.82);color:#fff;font:800 15px "Be Vietnam Pro",system-ui,sans-serif;pointer-events:none;text-align:center;max-width:90vw}',
    '@media (max-height:440px){.n2p-card{padding:10px 14px 10px}.n2p-card h2{font-size:1.15rem}.n2p-vs{margin:6px 0 2px}.n2p-p{padding:5px 6px}.n2p-row{margin-top:8px}.n2p-row button{min-height:44px}.n2p-hint{margin-top:4px;font-size:.74rem}}'
  ].join('\n');
  document.head.appendChild(st);
}

const COLS = ['#ffb347', '#5fb8ff'];
// o: { title, kind:'race'|'rt'|'turn', colors, hint, hud:{pos:'top'|'bottom', off:px}, lower, judge(r0,r1)->{win,lines}, oppText(prog),
//      onEnter(), onStart(m), onMsg(d), onOppGone(), onExit(), onBack(), cfg()->config gửi kèm khi sẵn sàng }
export function createOnline(o) {
  const Hub = W.Hub;
  let M = machine(), lastGo = null;
  const clock = new Clock();
  let sayText = '';
  let room = null, panel = null, pstate = '', hud = null, ban = null, pingT = 0, pingN = 0, progT = 0, progLast = null, myRes = null, gone = false, iv = 0, lastEndMsg = null, myPaused = false;
  const N = {
    get M() { return M; }, clock, opp: null, oppPaused: false, stalled: false,
    // [w39] độ trễ vẽ bên kia: 110 ms khi nối thẳng; đi qua máy chủ (gói về theo đợt) → dài hơn theo độ trễ đo được
    // [w42] tự chỉnh theo tuổi mẫu thật đo được (phân vị 94 + một khung hình): nối thẳng cùng mạng ~45–60 ms thay vì cố định 110–140 ms,
    // đi qua máy chủ thì dài ra đúng bằng độ giật của đường truyền; chưa đủ mẫu thì dùng mức cũ
    get idelay() { const nd = LAT.need(); if (nd > 0) return Math.min(900, Math.max(40, nd + 14)); let v = ''; try { v = room ? room.via : ''; } catch (e) { /* */ } return v === 'relay' ? Math.min(900, Math.max(baseDelay, 260 + clock.rtt * 0.35)) : baseDelay; },
    set idelay(v) { if (v > 0) baseDelay = +v; },
    get supported() { return !!(Hub && Hub.net && Hub.net.supported); },
    get active() { return !!room; },
    get playing() { return !!room && M.playing; },
    get me() { return room ? room.me : 0; },
    get host() { return !room || room.isHost; },
    get them() { return room ? 1 - room.me : 1; },
    get k() { return M.k; },
    get wins() { return M.wins; },
    get rtt() { return Math.round(clock.rtt); },
    get code() { return room ? room.code : ''; },
    get frozen() { return !!room && M.playing && (N.oppPaused || N.stalled || myPaused); },
    color: (seat) => (o.colors || COLS)[seat] || '#fff',
    name: (seat) => { if (!room) return ''; if (seat === room.me) return T('Bạn', 'You'); return String((room.names && room.names[seat]) || T('Đối thủ', 'Opponent')).slice(0, 14); },
    realName: (seat) => String((room && room.names && room.names[seat]) || (seat === N.me ? T('Bạn', 'You') : T('Đối thủ', 'Opponent'))).slice(0, 14),
    peerNow: () => (room && !room.isHost ? clock.peer(nowMs()) : nowMs()),
    hostNow: () => (room && !room.isHost ? clock.peer(nowMs()) : nowMs()),
    renderT: () => N.hostNow() - N.idelay,
    open, leave, ready, send, prog, done, finish, attach, panelShow: show, hudText, say: (t) => { sayText = t || ''; banners(); }
  };
  W.__n2p = N; Interp.now = () => N.hostNow();
  function open() {
    if (room) { show(M.playing ? '' : 'room'); return Promise.resolve(room); }
    return Hub.net.lobby({ min: 2, max: 2, title: o.title, mode: 'net' }).then((r) => { if (r) attach(r); return r; }, () => null);
  }
  function attach(r) {
    if (!r || r === room) return;
    if (room) detach();
    room = r; gone = false; myRes = null; N.opp = null; N.oppPaused = false; N.stalled = false; lastEndMsg = null;
    M = machine(); lastGo = null;
    r.on('msg', onMsg); r.on('leave', onLeave); r.on('close', onLeave); r.on('drop', onDrop); r.on('back', onBackEv);
    clearInterval(iv); iv = setInterval(tick, 250);
    try { o.onEnter && o.onEnter(); } catch (e) { report(e); }
    show('room'); ping();
  }
  function detach() {
    if (!room) return; const r = room; room = null;
    ['msg', 'leave', 'close', 'drop', 'back'].forEach((k) => { try { r.off(k, k === 'msg' ? onMsg : k === 'drop' ? onDrop : k === 'back' ? onBackEv : onLeave); } catch (e) { /* */ } });
    clearInterval(iv); iv = 0; hudOff(); banner(null);
  }
  function leave(silent) {
    if (!room) return; const r = room; detach(); try { r.close(); } catch (e) { /* */ }
    hide(); if (!silent) try { o.onExit && o.onExit(); } catch (e) { report(e); }
  }
  function report(e) { try { (W.Hub && W.Hub.error) ? W.Hub.error(e) : console.error(e); } catch (er) { /* */ } }
  let lagQ = [], lagT = 0, lagLast = 0;
  function send(d) {
    if (!room) return;
    if (LAG) { const at = Math.max(lagLast, nowMs() + LAG / 2 * (0.8 + Math.random() * 0.4)); lagLast = at; lagQ.push([at, d, room]); if (!lagT) lagT = setInterval(lagPump, 5); return; }
    try { room.send(d); } catch (e) { report(e); }
  }
  function lagPump() { const n = nowMs(); while (lagQ.length && lagQ[0][0] <= n) { const [, d, r] = lagQ.shift(); try { r.send(d); } catch (e) { /* */ } } if (!lagQ.length) { clearInterval(lagT); lagT = 0; } }
  function ping() { if (room) send({ t: '~pi', a: q(nowMs(), 1) }); pingN++; }
  function tick() {
    if (!room) return;
    const n = nowMs();
    if (n - pingT > (pingN < 6 ? 300 : 1000)) { pingT = n; ping(); }
    if (progLast && n - progT > 200) { progT = n; send({ t: '~p', k: M.k, v: progLast }); progLast = null; }
    hudDraw();
  }
  function ready(cfg) {
    if (!room || M.playing || gone) return;
    const k = M.k + 1; if (M.rdy[room.me] === k) return;
    if (cfg === undefined && o.cfg) cfg = o.cfg();
    const both = M.ready(room.me, k, cfg);
    send({ t: '~r', k, c: cfg == null ? null : cfg });
    if (room.isHost && both) go(k); else show('wait');
  }
  function go(k) {
    const seed = (Math.random() * 4294967296) >>> 0;
    const m = { t: '~g', k, seed, c: [M.cfg[0], M.cfg[1]] };
    send(m); begin(m);
  }
  function begin(m) {
    if (!M.start(m.k)) return;
    lastGo = { t: '~g', k: m.k, seed: m.seed, c: m.c }; LAT.n = 0;
    myRes = null; N.opp = null; lastEndMsg = null; sayText = ''; hide(); hudOn();
    try { o.onStart && o.onStart({ k: m.k, seed: m.seed >>> 0, cfg: m.c || [null, null], me: room.me, host: room.isHost, rnd: rng(m.seed) }); } catch (e) { report(e); }
  }
  // tiến độ ván 'race' (gửi tối đa 5 lần/giây), vd. {s: điểm}
  function prog(v) { progLast = v; }
  // ván 'race': máy này xong, r = điểm (số) hoặc {s, …}
  function done(r) {
    if (!room || !M.playing || myRes) return;
    myRes = { r }; M.res[room.me] = r;
    send({ t: '~d', k: M.k, r });
    if (room.isHost) tryJudge(); else if (M.res[1 - room.me] == null) show('fin');
  }
  function tryJudge() {
    if (!room || !room.isHost || !M.playing) return;
    const a = M.res[0], b = M.res[1];
    if (a == null || b == null) { if (M.res[room.me] != null) show('fin'); return; }
    finish(o.judge ? o.judge(a, b) : { win: judge(sc(a), sc(b), o.lower) });
  }
  const sc = (r) => (r && typeof r === 'object' ? r.s : r);
  // chủ phòng kết thúc ván: res = { win: ghế thắng | -1 hoà, lines: [..], title? }
  function finish(res) {
    if (!room || !room.isHost) return;
    const k = M.k; if (!M.finish(k, res)) return;
    lastEndMsg = { t: '~e', k, res }; send(lastEndMsg); ended(res);
  }
  function ended(res) {
    sayText = ''; hudOff(); banner(null);
    try { o.onEnd && o.onEnd(res); } catch (e) { report(e); }
    try { if (res && res.win === room.me && W.Hub) W.Hub.sound.play('win'); else if (res && res.win >= 0 && W.Hub) W.Hub.sound.play('lose'); } catch (e) { /* */ }
    show('result', res);
  }
  function onMsg(d) {
    if (!d || typeof d !== 'object' || !room) return;
    const t = d.t;
    if (typeof t === 'string' && t[0] === '~') {
      if (t === '~pi') send({ t: '~po', a: d.a, b: q(nowMs(), 1) });
      else if (t === '~po') clock.sample(+d.a, +d.b, nowMs());
      else if (t === '~r') { const k = d.k | 0; if (room.isHost) { if (M.ready(1 - room.me, k, d.c)) go(k); else if (pstate === 'room' || pstate === 'wait' || pstate === 'result') show(pstate, M.last); } else { M.rdy[1 - room.me] = k; M.cfg[1 - room.me] = d.c; if (pstate === 'room' || pstate === 'wait' || pstate === 'result') show(pstate, M.last); } }
      else if (t === '~g') { if (!room.isHost) begin(d); }
      else if (t === '~p') { if ((d.k | 0) === M.k) N.opp = d.v; }
      else if (t === '~d') { if ((d.k | 0) !== M.k) return; M.res[1 - room.me] = d.r; N.opp = Object.assign({}, N.opp || {}, { done: 1 }); if (room.isHost) tryJudge(); }
      else if (t === '~e') { if (!room.isHost && M.finish(d.k | 0, d.res)) ended(d.res); }
      else if (t === '~pz') { N.oppPaused = !!d.v; banners(); }
      else if (t === '~sy') { // đồng bộ lại sau khi nối lại (khách nhận từ chủ)
        if (room.isHost) return;
        if ((d.k | 0) > M.k && d.g) begin(d.g);
        if (d.e && (d.e.k | 0) === M.k && M.finish(d.e.k | 0, d.e.res)) ended(d.e.res);
        if (d.w) M.wins = d.w.slice(0, 2);
      }
      return;
    }
    try { o.onMsg && o.onMsg(d); } catch (e) { report(e); }
  }
  function onLeave() {
    if (!room || gone) return; gone = true;
    const wasPlaying = M.playing;
    if (wasPlaying) { M.playing = false; M.wins[room.me]++; }
    hudOff(); banner(null);
    try { o.onOppGone && o.onOppGone(wasPlaying); } catch (e) { report(e); }
    const r = room; detach(); try { r.close(); } catch (e) { /* */ }
    show('gone', { forfeit: wasPlaying });
  }
  function onDrop() { N.stalled = true; banners(); }
  function onBackEv() {
    N.stalled = false; banners(); ping();
    if (!room) return;
    if (room.isHost) send({ t: '~sy', k: M.k, g: lastGo, e: lastEndMsg, w: M.wins });
    if (M.rdy[room.me] > M.k) send({ t: '~r', k: M.rdy[room.me], c: M.cfg[room.me] });
    if (myRes && M.playing) send({ t: '~d', k: M.k, r: myRes.r });
    if (myPaused) send({ t: '~pz', v: 1 });
    try { o.onBack && o.onBack(); } catch (e) { report(e); }
  }
  // tạm dừng: báo bên kia (game 'rt' dừng mô phỏng khi N.frozen)
  if (Hub && Hub.on) {
    Hub.on('pause', () => { myPaused = true; if (room && M.playing) send({ t: '~pz', v: 1 }); });
    Hub.on('resume', () => { myPaused = false; if (room) send({ t: '~pz', v: 0 }); });
    Hub.on('netjoin', (r) => attach(r));
    if (Hub.net && Hub.net.room) setTimeout(() => { if (!room && Hub.net.room) attach(Hub.net.room); }, 0);
  }
  if (W.addEventListener) W.addEventListener('pagehide', () => { if (room) try { room.close(); } catch (e) { /* */ } });

  // ---------- bảng phòng / kết quả ----------
  function keyGuard(e) {
    if (!panel) return;
    if (e.key === 'Tab') return;
    e.stopImmediatePropagation();
    const inPanel = panel.contains(document.activeElement);
    if ((e.key === 'Enter' || e.key === ' ') && !inPanel) { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) { const b = panel.querySelector('.n2p-go:not(:disabled)'); if (b) b.click(); } }
  }
  function hide() { if (panel) { panel.remove(); panel = null; W.removeEventListener('keydown', keyGuard, true); W.removeEventListener('keyup', keyGuard, true); } pstate = ''; }
  function player(seat, extra) {
    const me = room ? seat === room.me : seat === 0;
    return '<div class="n2p-p" style="--c:' + N.color(seat) + '"><i>' + (seat === 0 ? T('CHỦ PHÒNG', 'HOST') : T('KHÁCH', 'GUEST')) + (me ? ' · ' + T('BẠN', 'YOU') : '') + '</i><b>' + esc(N.realName(seat)) + '</b><small>' + extra + '</small></div>';
  }
  function show(state, data) {
    if (!W.document) return;
    css(); pstate = state;
    if (!state) { hide(); return; }
    const me = room ? room.me : 0, th = 1 - me, k1 = M.k + 1;
    const rd = (s) => (M.rdy[s] === k1 ? '<span class="n2p-r">✓ ' + T('Sẵn sàng', 'Ready') + '</span>' : T('Chưa sẵn sàng', 'Not ready'));
    let kick = '🌐 Online' + (room ? ' · ' + T('Phòng ', 'Room ') + esc(room.code) : ''), h = '', sub = '', vs = '', btns = '', hint = '';
    const score = '<div class="n2p-sc">' + M.wins[0] + ' – ' + M.wins[1] + '</div>';
    if (state === 'room' || state === 'wait') {
      h = M.k ? T('Ván tiếp theo', 'Next round') : T('Đã đủ 2 người!', 'Both players in!');
      sub = T('Bạn chơi bên ', 'You play as ') + '<b style="color:' + N.color(me) + '">' + (me === 0 ? T('Người 1', 'Player 1') : T('Người 2', 'Player 2')) + '</b>';
      vs = player(0, rd(0)) + score + player(1, rd(1));
      const mine = M.rdy[me] === k1;
      btns = '<button class="n2p-go" data-a="ready"' + (mine ? ' disabled' : '') + '>' + (mine ? T('Chờ ', 'Waiting for ') + esc(N.realName(th)) + '…' : '▶ ' + T('Sẵn sàng', 'Ready')) + '</button><button data-a="leave">' + T('Rời phòng', 'Leave') + '</button>';
      hint = o.hint || '';
    } else if (state === 'fin') {
      h = T('Bạn đã xong!', 'You\'re done!');
      sub = T('Đang chờ ', 'Waiting for ') + esc(N.realName(th)) + '…' + (N.opp && o.oppText ? '<br>' + esc(o.oppText(N.opp)) : '');
      vs = player(0, me === 0 ? '✓' : '…') + score + player(1, me === 1 ? '✓' : '…');
      btns = '<button data-a="leave">' + T('Rời phòng (xử thua)', 'Leave (forfeit)') + '</button>';
    } else if (state === 'result') {
      const res = data || M.last || {}, w = res.win;
      h = res.title ? esc(typeof res.title === 'object' ? res.title[me] : res.title) : w === me ? '🏆 ' + T('Bạn thắng!', 'You win!') : w === th ? esc(N.realName(th)) + T(' thắng!', ' wins!') : T('Hoà!', 'Draw!');
      sub = (res.lines || []).map((l) => esc(Array.isArray(l) ? l[me] : l)).join('<br>');
      vs = player(0, M.rdy[0] === k1 ? '<span class="n2p-r">✓ ' + T('Muốn đấu lại', 'Wants a rematch') + '</span>' : (w === 0 ? '🏆' : '')) + score + player(1, M.rdy[1] === k1 ? '<span class="n2p-r">✓ ' + T('Muốn đấu lại', 'Wants a rematch') + '</span>' : (w === 1 ? '🏆' : ''));
      const mine = M.rdy[me] === k1;
      btns = '<button class="n2p-go" data-a="ready"' + (mine ? ' disabled' : '') + '>' + (mine ? T('Chờ ', 'Waiting for ') + esc(N.realName(th)) + '…' : '↻ ' + T('Đấu lại', 'Rematch')) + '</button><button data-a="leave">' + T('Rời phòng', 'Leave') + '</button>';
    } else if (state === 'gone') {
      kick = '🌐 Online';
      h = data && data.forfeit ? '🏆 ' + T('Bạn thắng (đối thủ bỏ cuộc)', 'You win (opponent left)') : T('Đối thủ đã rời phòng', 'Your opponent left');
      sub = data && data.forfeit ? T('Đối thủ đã rời phòng giữa ván.', 'Your opponent left mid-game.') : T('Tạo phòng mới để chơi tiếp nhé.', 'Create a new room to keep playing.');
      vs = '<div></div><div class="n2p-sc">' + M.wins[0] + ' – ' + M.wins[1] + '</div><div></div>';
      btns = '<button class="n2p-go" data-a="new">🌐 ' + T('Phòng mới', 'New room') + '</button><button data-a="menu">' + T('Về menu', 'Menu') + '</button>';
    }
    const html = '<div class="n2p-card" role="dialog" aria-modal="true"><div class="n2p-k">' + kick + '</div><h2>' + h + '</h2>' + (sub ? '<p class="n2p-sub">' + sub + '</p>' : '') + (vs ? '<div class="n2p-vs">' + vs + '</div>' : '') + (hint ? '<p class="n2p-hint">' + esc(hint) + '</p>' : '') + '<div class="n2p-row">' + btns + '</div></div>';
    const focusA = panel && panel.contains(document.activeElement) ? document.activeElement.dataset.a : null;
    if (!panel) {
      panel = document.createElement('div'); panel.className = 'n2p-ov';
      panel.addEventListener('click', onPanelClick);
      ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'wheel'].forEach((ev) => panel.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }));
      document.body.appendChild(panel);
      W.addEventListener('keydown', keyGuard, true); W.addEventListener('keyup', keyGuard, true);
    }
    panel.innerHTML = html;
    const f = (focusA && panel.querySelector('[data-a="' + focusA + '"]:not(:disabled)')) || panel.querySelector('.n2p-go:not(:disabled)');
    if (f && !(W.Hub && W.Hub.isTouch)) try { f.focus({ preventScroll: true }); } catch (e) { /* */ }
  }
  function onPanelClick(e) {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    try { W.Hub.sound.play('click'); } catch (er) { /* */ }
    const a = b.dataset.a;
    if (a === 'ready') ready();
    else if (a === 'leave') leave();
    else if (a === 'menu') { hide(); try { o.onExit && o.onExit(); } catch (er) { report(er); } }
    else if (a === 'new') { hide(); try { o.onExit && o.onExit(); } catch (er) { report(er); } open(); }
  }
  // ---------- thanh nhỏ khi đang chơi: tên, tỉ số ván, tiến độ đối thủ, ping ----------
  let hudExtra = '';
  function hudText(s) { hudExtra = s || ''; }
  function hudOn() { if (!W.document || o.hud === false) return; css(); if (!hud) { hud = document.createElement('div'); hud.className = 'n2p-hud'; document.body.appendChild(hud); } const p = (o.hud && o.hud.pos) || 'top', off = (o.hud && o.hud.off) || 6; hud.style.top = p === 'top' ? 'calc(env(safe-area-inset-top) + ' + off + 'px)' : ''; hud.style.bottom = p === 'bottom' ? 'calc(env(safe-area-inset-bottom) + ' + off + 'px)' : ''; hudDraw(); }
  function hudOff() { if (hud) { hud.remove(); hud = null; } }
  function hudDraw() {
    if (!hud || !room) return;
    let rr = 0, pt = ''; try { rr = room.rtt || 0; pt = room.path || ''; } catch (e) { /* */ } // [w42] ping thật của đường truyền
    const th = 1 - room.me, r = Math.round(rr || clock.rtt), col = N.stalled ? '#ff6b6b' : r > 180 ? '#ffb347' : '#7dffb0';
    const pg = hudExtra || (N.opp && o.oppText ? o.oppText(N.opp) : '');
    hud.innerHTML = '<span class="d" style="background:' + N.color(th) + '"></span>' + esc(N.realName(th)) + ' · ' + M.wins[room.me] + '–' + M.wins[th] + (pg ? ' <span class="pg">· ' + esc(pg) + '</span>' : '') + ' · <span style="color:' + col + '">' + (N.stalled ? '⚠' : rr || clock.ok ? r + 'ms' + (pt === 'edge' || pt === 'server' ? ' · ' + T('qua máy chủ', 'via server') : '') : '…') + '</span>';
  }
  function banner(s) {
    if (!W.document) return;
    if (!s) { if (ban) { ban.remove(); ban = null; } return; }
    css(); if (!ban) { ban = document.createElement('div'); ban.className = 'n2p-ban'; document.body.appendChild(ban); }
    ban.textContent = s;
  }
  function banners() {
    if (!room || !M.playing) { banner(null); return; }
    banner(N.stalled ? '⏳ ' + T('Mất kết nối – đang nối lại…', 'Connection lost – reconnecting…') : N.oppPaused ? '⏸ ' + N.realName(1 - room.me) + T(' đang tạm dừng…', ' paused…') : sayText || null);
    hudDraw();
  }
  return N;
}
