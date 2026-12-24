// Chiến Hồn – chơi online 1–1 (mỗi người một máy). Không dùng DOM: chạy được trong node (tests/chien-hon-net.test.js).
// Mô hình: MÁY CHỦ (chủ phòng) chạy trận thật; MÁY KHÁCH gửi phím (đánh số khung 120 Hz) và chạy song song một trận "bóng"
// (b.ghost: mọi trúng đòn/ném/đụng vũ khí là no-op) để võ sĩ của mình phản hồi NGAY khi bấm. Máy chủ gửi ảnh chụp trận ~30 lần/giây
// (chỉ các trường đổi so với lần trước – kênh WebRTC tin cậy + đúng thứ tự nên gửi phần chênh là an toàn) kèm số khung phím đã dùng (ack).
// Máy khách: võ sĩ đối thủ = trạng thái máy chủ + mô phỏng tiếp giữa hai ảnh chụp + làm mượt độ lệch khi vẽ;
// võ sĩ của mình = dự đoán, đối chiếu với lịch sử tại khung ack: lệch nhỏ (máu, khí, vị trí…) bù dần, bị trúng đòn / ngã / bị ném → nhảy về trạng thái máy chủ.
import { MOVES } from './data.js';
import { fighter } from './logic.js';

const q = (v) => (v !== v ? 0 : v > 1e9 ? 1e9 : v < -1e9 ? -1e9 : Math.round(v * 1000) / 1000);

// ---------- phím: 1 khung = [bits, mx×100, pd.mx×100?] ----------
const HELD = ['down', 'up', 'crouch', 'block', 'atkH', 'kickH', 'hvyH'], EDGE = ['jump', 'atk', 'kick', 'hvy', 'dodge', 'rage'];
const HELD_M = 0x7f, EDGE_M = ~HELD_M & 0x3ffffff;
export function encIn(inp) {
  let b = 0;
  for (let i = 0; i < 7; i++) if (inp[HELD[i]]) b |= 1 << i;
  for (let i = 0; i < 6; i++) if (inp[EDGE[i]]) b |= 1 << (7 + i);
  for (let i = 0; i < 4; i++) if (inp.s[i]) b |= 1 << (13 + i);
  if (inp.step > 0) b |= 1 << 17; else if (inp.step < 0) b |= 1 << 18;
  if (inp.lb === 'kick') b |= 1 << 19; else if (inp.lb === 'atk') b |= 1 << 20;
  const mx = Math.round((inp.mx || 0) * 100), pd = inp.pd;
  if (pd) { b |= 1 << 21; if (pd.up) b |= 1 << 22; if (pd.crouch) b |= 1 << 23; if (pd.block) b |= 1 << 24; if (pd.down) b |= 1 << 25; return [b, mx, Math.round((pd.mx || 0) * 100)]; }
  return mx ? [b, mx] : [b];
}
export const hasEdge = (fr) => (fr[0] & EDGE_M) !== 0;
// edges=false: chỉ giữ phím đang giữ (đối thủ trên máy khách / lặp lại khi thiếu phím)
export function decIn(fr, inp, edges = true) {
  const b = fr[0] | 0;
  for (let i = 0; i < 7; i++) inp[HELD[i]] = !!(b & (1 << i));
  inp.mx = (fr[1] || 0) / 100;
  if (!edges) return inp;
  for (let i = 0; i < 6; i++) if (b & (1 << (7 + i))) inp[EDGE[i]] = true;
  for (let i = 0; i < 4; i++) if (b & (1 << (13 + i))) inp.s[i] = true;
  if (b & (1 << 17)) inp.step = 1; else if (b & (1 << 18)) inp.step = -1;
  if (b & (1 << 19)) inp.lb = 'kick'; else if (b & (1 << 20)) inp.lb = 'atk';
  if (b & (1 << 21)) inp.pd = { mx: (fr[2] || 0) / 100, up: !!(b & (1 << 22)), crouch: !!(b & (1 << 23)), block: !!(b & (1 << 24)), down: !!(b & (1 << 25)) };
  return inp;
}
// gộp 2 khung liền nhau (đuổi kịp khi hàng đợi dài): phím giữ theo khung sau, phím bấm (cạnh lên) giữ cả hai
export function mergeIn(a, b) {
  const pdA = a[0] & (1 << 21), pdB = b[0] & (1 << 21), pdBits = 0x1f << 21;
  let bits = (b[0] & HELD_M) | ((a[0] | b[0]) & EDGE_M & ~pdBits), pd = null;
  if (pdB) { bits |= b[0] & pdBits; pd = b[2] || 0; } else if (pdA) { bits |= a[0] & pdBits; pd = a[2] || 0; }
  const mx = b[1] || 0; return pd != null ? [bits, mx, pd] : mx ? [bits, mx] : [bits];
}
const same = (a, b) => a.length === b.length && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
export function rle(frames) { const out = []; for (const f of frames) { const L = out[out.length - 1]; if (L && same(L[1], f)) L[0]++; else out.push([1, f]); } return out.map((x) => (x[0] === 1 ? x[1] : { n: x[0], f: x[1] })); }
export function unrle(list) { const out = []; for (const x of list || []) { if (Array.isArray(x)) out.push(x); else if (x && Array.isArray(x.f)) for (let i = 0; i < Math.min(240, x.n | 0); i++) out.push(x.f); } return out; }

// hàng phím của máy khách trên máy chủ: mỗi bước 120 Hz lấy 1 khung; dư nhiều thì gộp để đuổi kịp, thiếu thì lặp phím giữ
export class InQ {
  constructor() { this.reset(0); }
  reset(round) { this.round = round; this.q = []; this.head = 0; this.next = -1; this.ack = -1; this.last = [0]; this.idle = 0; if (this.cap == null) { this.cap = 24; this.gap = 0; this.tAt = 0; } }
  // [w39] gói phím về theo đợt thưa (đường qua máy chủ: 150–500 ms/đợt) → hàng chờ được dài bằng một đợt (tối đa 1,25 s), không gộp/bỏ phím
  // của khách và không thả phím giữa hai đợt; nối thẳng (gói đều) → như cũ (24 khung = 0,2 s)
  get hold() { return Math.max(30, this.cap + 6); }
  push(round, s, frames) {
    const t = globalThis.performance ? performance.now() : Date.now();
    if (this.tAt && t - this.tAt < 1500) { const g = t - this.tAt; this.gap = g > this.gap ? g : this.gap * 0.97 + g * 0.03; this.cap = Math.max(24, Math.min(150, Math.ceil(this.gap * 0.12 * 1.3))); }
    this.tAt = t;
    if (round !== this.round || !frames.length) return;
    let i = 0; if (this.next >= 0 && s < this.next) i = this.next - s; // trùng (gửi lại) → bỏ phần đã có
    if (i >= frames.length) return;
    if (!this.q.length || s + i !== this.next) { this.q.length = 0; this.head = s + i; } // hở khung (sau khi nối lại) → bắt đầu lại từ đây
    for (; i < frames.length; i++) this.q.push(frames[i]);
    this.next = s + frames.length;
  }
  get size() { return this.q.length; }
  pop() {
    const Q = this.q;
    if (!Q.length) { this.idle++; const L = this.last; return this.idle > this.hold ? [0] : [L[0] & HELD_M, L[1] || 0]; }
    while (Q.length > this.cap) { Q[1] = mergeIn(Q[0], Q[1]); Q.shift(); this.head++; } // trễ > 0,2 s: gộp bớt (giữ mọi lần bấm)
    const f = Q.shift(); this.ack = this.head++; this.idle = 0; this.last = f; return f;
  }
}
// máy khách: gom khung phím để gửi
export class OutQ {
  constructor() { this.seq = 0; this.buf = []; this.first = 0; }
  add(fr) { if (!this.buf.length) this.first = this.seq; this.buf.push(fr); return this.seq++; }
  take(round) { const m = { k: 'i', r: round, s: this.first, f: rle(this.buf) }; this.buf = []; return m; }
}

// ---------- ảnh chụp võ sĩ ----------
// mọi trường số/chuỗi/đúng-sai của võ sĩ, trừ thông số cố định, tham chiếu và trường chỉ để vẽ ở máy này
const SKIP = new Set(['id', 'name', 'col', 'team', 'main', 'clone', 'boss', 'beast', 'look', 'gear', 'hoverY', 'w', 'skills', 'slv', 'ctrl', 'lv', 'pers', 'ai', 'in', 'buf', 'cd', 'fx', 'mv',
  'lastBy', 'lt', 'target', 'castFn', 'chanEnd', 'atkMul', 'defMul', 'enMul', 'spdMul', 'jumpMul', 'gcr', 'gls', 'hw', 'hh', 'sc', 'maxHp', 'px', 'py', 'rx', 'ry', 'nox', 'noy',
  '_lag', '_cdp', '_hc', '_hp', 'intro', 'lockOn', 'mouseAim', 'mouseX', 'dummy', 'home', 'moved']);
export function readF(f, out) {
  for (const k in f) { if (SKIP.has(k)) continue; const v = f[k], t = typeof v; if (t === 'number') out[k] = q(v); else if (t === 'boolean' || t === 'string' || v === null) out[k] = v; }
  for (const k in f.fx) out['fx.' + k] = q(f.fx[k]);
  for (const k in f.cd) out['cd.' + k] = q(f.cd[k]);
  out.mw = f.mv && f.mv.whiff ? 1 : 0;
  const i = f.in; let hb = 0; for (let j = 0; j < 7; j++) if (i[HELD[j]]) hb |= 1 << j; out.in = hb + 128 * (Math.round((i.mx || 0) * 100) + 100);
  return out;
}
export function mvEnc(m) { return m ? [m.id, m.btn || '', m.dir || '', q(m.dur || 0), q(m.a0 || 0), q(m.a1 || 0), q(m.can || 0), m.lunge || 0, m.grab ? 1 : 0, m.pose || '', m.nohit ? 1 : 0] : 0; }
const PLUNGE = { pose: 'smash', a: [0, 0], nohit: true, nocancel: true, hb: [0, 0, 0, 0], dmg: 0, kb: [0, 0], stun: 0 };
export function mvDec(c) {
  if (!c) return null;
  const id = c[0], base = MOVES[id] || (id === 'throw' ? (c[3] > 0.6 ? MOVES.smash : MOVES.bash) : id === 'grab' ? MOVES.lungeAtk : id === 'plungeRec' ? PLUNGE : MOVES.bash);
  const m = { ...base, id, btn: c[1] || 'atk', dir: c[2] || 'n', dur: c[3], a0: c[4], a1: c[5], can: c[6], hitIds: new Set(), tick: 0, _c: c };
  if (c[7]) m.lunge = c[7]; if (c[8]) m.grab = 1; if (c[9]) m.pose = c[9]; if (c[10]) m.nohit = true;
  return m;
}
// ghi trạng thái (kho đã nhận) vào võ sĩ
export function writeF(f, st) {
  for (const k in st) {
    const v = st[k];
    if (k === 'mv') { if (!f.mv || f.mv._c !== v) f.mv = mvDec(v); continue; }
    if (k === 'mw') continue;
    if (k === 'in') { const hb = v & 127, i = f.in; for (let j = 0; j < 7; j++) i[HELD[j]] = !!(hb & (1 << j)); i.mx = (Math.floor(v / 128) - 100) / 100; continue; }
    if (k.charCodeAt(2) === 46 && (k[0] === 'f' || k[0] === 'c')) { if (k[0] === 'f' && k[1] === 'x') { f.fx[k.slice(3)] = v; continue; } if (k[0] === 'c' && k[1] === 'd') { f.cd[k.slice(3)] = v; continue; } }
    f[k] = v;
  }
  if (f.mv && st.mw) f.mv.whiff = 1;
  if (f.st === 'atk' && !f.mv) f.st = f.ground ? 'idle' : 'air'; // an toàn: không bao giờ để 'atk' thiếu đòn
}
const getK = (f, k) => (k.charCodeAt(2) === 46 && k[1] === 'x' ? f.fx[k.slice(3)] : k.charCodeAt(2) === 46 && k[1] === 'd' ? f.cd[k.slice(3)] : f[k]);
const setK = (f, k, v) => { if (k.charCodeAt(2) === 46 && k[1] === 'x') f.fx[k.slice(3)] = v; else if (k.charCodeAt(2) === 46 && k[1] === 'd') f.cd[k.slice(3)] = v; else f[k] = v; };

// đạn/chiêu bay: chép các trường số/chuỗi + mảng số; chủ đạn gửi bằng id
const PSKIP = new Set(['owner', 'hit', 'hitAt', '$n']);
export function readP(p) {
  const o = { $n: p.$n, $o: p.owner ? p.owner.id : null };
  for (const k in p) { if (PSKIP.has(k)) continue; const v = p[k], t = typeof v; if (t === 'number') o[k] = q(v); else if (t === 'string' || t === 'boolean' || v === null) o[k] = v; else if (Array.isArray(v) && (!v.length || typeof v[0] === 'number')) o[k] = v.map(q); }
  return o;
}
// sự kiện (hiệu ứng, âm thanh, số sát thương): chỉ giữ trường đơn giản
export function cleanEv(e) { const o = {}; for (const k in e) { if (k === '$') continue; const v = e[k], t = typeof v; if (t === 'number') o[k] = q(v); else if (t === 'string' || t === 'boolean' || v === null) o[k] = v; else if (Array.isArray(v) && v.every((x) => typeof x === 'number')) o[k] = v; } return o; }
const HITK = new Set(['hit', 'block', 'parry', 'die', 'clash', 'gbreak', 'throw', 'ward', 'armor', 'pdodge', 'counter', 'punish', 'lvlhit', 'throwtech']);

// ================= MÁY CHỦ =================
export class NetHost {
  constructor(send) { this.send = send; this.q = new InQ(); this.pid = 0; this.b = null; this.every = 4; } // every: số bước 120 Hz giữa hai ảnh chụp (online.js chỉnh theo đường truyền)
  begin(b, rem, round) { this.b = b; this.rem = rem; this.round = round; this.q.reset(round); this.prev = new Map(); this.full = true; this.ev = []; this.steps = 0; this.lw = ''; this.lm = ''; this.lp = 0; this.urg = false; this.sent = new Set(); }
  onInput(m) { if (m && m.k === 'i') this.q.push(m.r | 0, m.s | 0, unrle(m.f)); }
  pre() { const f = this.rem; if (!f) return; decIn(this.q.pop(), f.in); }
  // sau b.step (trước khi main xử lý b.ev): gom sự kiện không do chính máy khách tự dự đoán
  post() {
    const b = this.b, rid = this.rem && this.rem.id;
    for (const e of b.ev) { if (e.$ && e.$ === rid) continue; if (this.ev.length < 80) this.ev.push(cleanEv(e)); if (HITK.has(e.k)) this.urg = true; }
    if (++this.steps >= (this.every || 4) || this.urg) this.flush();
  }
  keyframe() { this.full = true; }
  snap() {
    const b = this.b, m = { k: 's', r: this.round, a: this.q.ack, t: q(b.t), f: [] };
    if (this.full) { m.full = 1; this.prev = new Map(); this.sent = new Set(); this.lw = this.lm = ''; this.lp = -1; }
    for (const f of b.f) {
      let P = this.prev.get(f.id); if (!P) this.prev.set(f.id, P = { v: {}, mv: undefined });
      const cur = readF(f, {}), d = {}; let n = 0;
      for (const k in cur) if (cur[k] !== P.v[k]) { d[k] = cur[k]; P.v[k] = cur[k]; n++; }
      if (f.mv !== P.mv) { P.mv = f.mv; d.mv = mvEnc(f.mv); n++; }
      const e = [f.id, n ? d : 0];
      if (!this.sent.has(f.id)) { this.sent.add(f.id); if (!f.main) { const o = f.clone ? b.f.find((x) => x.main && x.team === f.team) : null; e.push([f.team, f.w.id, q(f.sc), f.col, f.clone ? 1 : 0, o ? o.id : '', q(f.maxHp)]); } }
      m.f.push(e);
    }
    if (b.p.length || this.lp) { m.p = b.p.map((p) => { if (!p.$n) p.$n = ++this.pid; return readP(p); }); this.lp = b.p.length; }
    const w = b.walls.length ? JSON.stringify(b.walls.map((x) => [q(x.x), x.team, q(x.hp), q(x.max), q(x.t), x.c, x.h])) : '';
    if (w !== this.lw) { m.w = w; this.lw = w; }
    const mk = b.marks.length ? JSON.stringify(b.marks.map((x) => [x.k, q(x.x), q(x.t), x.w])) : '';
    if (mk !== this.lm) { m.m = mk; this.lm = mk; }
    if (this.ev.length) m.e = this.ev;
    if (b.hitstop > 0) m.hs = q(b.hitstop); if (b.slow > 0) m.sl = q(b.slow); if (b.wind) m.wd = b.wind;
    this.full = false; this.ev = []; this.steps = 0; this.urg = false;
    return m;
  }
  flush() { this.send(this.snap()); }
}

// ================= MÁY KHÁCH =================
const HN = 512;
export class NetGuest {
  constructor(send) { this.send = send; this.out = new OutQ(); this.b = null; this.stats = { snaps: 0, hard: 0, soft: 0 }; this.every = 4; }
  begin(b, me, round) {
    this.b = b; this.me = me; this.round = round; b.ghost = true; b.noEnd = true;
    if (b.hz === 'wind') b.windT = 1e9; else if (b.hz && b.hz !== 'ice' && b.hz !== 'void') b.hz = null; // mối nguy do máy chủ gieo (vạch cảnh báo + sự kiện được gửi sang)
    this.store = new Map(); this.proj = new Map(); this.pl = []; this.walls = []; this.marks = []; this.pend = []; this.snapAt = -1; this.lastSnap = 0;
    this.TRK = ['x', 'y', 'hp', 'en', 'guard', 'rage'].concat(Object.keys(me.fx).map((k) => 'fx.' + k), me.skills.map((k) => 'cd.' + k));
    this.TA = this.TRK.map((k) => (k[2] === '.' ? [k[1] === 'x' ? 'fx' : 'cd', k.slice(3)] : [null, k])); // đường dẫn tính sẵn: không cắt chuỗi mỗi bước
    this.H = { seq: new Int32Array(HN).fill(-1), st: new Array(HN), mv: new Array(HN), v: Array.from({ length: HN }, () => new Float64Array(this.TRK.length)) };
    this.out.buf = [];
  }
  // sau Input.apply cho võ sĩ của mình (bước 'fight')
  pre() { const fr = encIn(this.me.in); this.cur = this.out.add(fr); if (hasEdge(fr) || this.out.buf.length >= (this.every || 4)) this.flushIn(); }
  flushIn() { if (this.out.buf.length) this.send(this.out.take(this.round)); }
  // sau b.step: ghi lịch sử, bỏ thứ trận bóng tự sinh (đạn, tường, phân thân) và sự kiện không phải của mình
  post(stepped) {
    const b = this.b, me = this.me, H = this.H;
    if (stepped) { const s = this.cur, i = s % HN, v = H.v[i]; H.seq[i] = s; H.st[i] = me.st; H.mv[i] = me.mv ? me.mv.id : ''; const TA = this.TA; for (let j = 0; j < TA.length; j++) { const a = TA[j]; v[j] = +(a[0] ? me[a[0]] : me)[a[1]] || 0; } }
    let j = 0; for (let i = 0; i < b.ev.length; i++) { const e = b.ev[i]; if (e.$ === me.id) b.ev[j++] = e; } b.ev.length = j;
    if (this.pend.length) { for (const e of this.pend) b.ev.push(e); this.pend.length = 0; }
    for (const p of this.pl) p.dead = false;
    b.p = this.pl.length ? this.pl.slice() : (b.p.length ? [] : b.p); // không cấp mảng mới mỗi bước khi trống
    b.walls = this.walls.length ? this.walls.slice() : (b.walls.length ? [] : b.walls); b.marks = this.marks.length ? this.marks.slice() : (b.marks.length ? [] : b.marks);
    if (b.f.length > 2) b.f = b.f.filter((f) => f.main || this.store.has(f.id));
  }
  hist(s) { const i = s % HN; return this.H.seq[i] === s ? i : -1; }
  onSnap(m, now) {
    const b = this.b; if (!b || (m.r | 0) !== this.round) return;
    this.stats.snaps++; this.lastSnap = now || 0;
    if (m.full) this.store = new Map();
    const me = this.me, seen = new Set();
    for (const e of m.f || []) {
      const id = e[0]; seen.add(id); let st = this.store.get(id); if (!st) this.store.set(id, st = {});
      if (e[1]) Object.assign(st, e[1]);
      let f = b.f.find((x) => x.id === id);
      if (!f && e[2]) { const [team, w, sc, col, clone, oid, maxHp] = e[2], o = b.f.find((x) => x.id === oid) || me; f = fighter({ id, team, w, s: [], col, main: false, clone: !!clone, name: o.name, gear: o.gear, look: o.look, ctrl: 'net' }); f.sc = sc; f.maxHp = maxHp; b.add(f); }
      if (!f || f === me) continue;
      const ox = f.x, oy = f.y; writeF(f, st); smooth(f, ox, oy);
    }
    if (m.full) b.f = b.f.filter((f) => f.main || seen.has(f.id));
    for (const id of [...this.store.keys()]) if (!seen.has(id)) this.store.delete(id);
    // đạn
    if (m.p) { const L = [], P = new Map(); for (const d of m.p) { let p = this.proj.get(d.$n); const ow = b.f.find((x) => x.id === d.$o) || null; if (!p) p = { hit: new Set(), hitAt: {} }; for (const k in d) if (k !== '$o') p[k] = d[k]; p.owner = ow || me; p.dead = false; P.set(d.$n, p); L.push(p); } this.proj = P; this.pl = L; b.p = L.slice(); }
    if (m.w != null) { this.walls = m.w ? JSON.parse(m.w).map((a) => ({ x: a[0], team: a[1], hp: a[2], max: a[3], t: a[4], c: a[5], h: a[6] })) : []; b.walls = this.walls.slice(); }
    if (m.m != null) { this.marks = m.m ? JSON.parse(m.m).map((a) => ({ k: a[0], x: a[1], t: a[2], w: a[3] })) : []; b.marks = this.marks.slice(); }
    if (m.wd != null || b.wind) b.wind = m.wd || 0;
    if (m.e) { for (const e of m.e) this.pend.push(e); if (m.hs) b.hitstop = Math.max(b.hitstop, m.hs); if (m.sl) b.slow = Math.max(b.slow, m.sl); }
    // đồng hồ trận theo máy chủ (các mốc thời gian trong trạng thái võ sĩ tính theo b.t)
    if (Math.abs(b.t - m.t) > 0.25) b.t = m.t; else b.t += (m.t - b.t) * 0.1;
    this.reconcile(m.a | 0);
  }
  reconcile(ack) {
    const me = this.me, S = this.store.get(me.id); if (!S || ack < 0) return;
    const h = this.hist(ack), hst = h >= 0 ? this.H.st[h] : null;
    let hard = (S.hitN || 0) > (me.hitN || 0) || (S.dead && !me.dead);
    if (!hard && ack < this.snapAt) return; // vừa nhảy về trạng thái máy chủ: chờ ack vượt qua lúc đó
    if (!hard && h < 0) return;
    if (!hard) {
      const mv0 = S.mv ? S.mv[0] : '';
      hard = (S.st === 'hit' && hst !== 'hit') || ((S.st === 'down' || S.st === 'getup') && hst !== S.st && hst !== 'hit' && hst !== 'down') ||
        (S.st === 'atk' && (mv0 === 'throw' || mv0 === 'grabT') && this.H.mv[h] !== mv0) || Math.abs(S.x - this.H.v[h][0]) > 140;
      // trạng thái khác nhau kéo dài (vd. chiêu ra được ở máy chủ mà máy khách không) → theo máy chủ
      this.mis = cat(S.st) !== cat(hst) ? (this.mis || 0) + 1 : 0; if (this.mis >= 4) hard = true;
    }
    if (hard) { const ox = me.x, oy = me.y; writeF(me, S); smooth(me, ox, oy); this.snapAt = this.out.seq; this.H.seq.fill(-1); this.stats.hard++; this.mis = 0; return; }
    // lệch nhỏ: bù theo phần chênh giữa máy chủ và lịch sử dự đoán tại cùng khung
    const T = this.TRK, v = this.H.v[h], H = this.H;
    for (let j = 0; j < T.length; j++) {
      const k = T[j], sv = S[k]; if (typeof sv !== 'number') continue; let d = sv - v[j]; if (!d) continue;
      if (j < 2) { if (Math.abs(d) < 1.5) continue; d *= 0.5; if (j === 0) me.nox = (me.nox || 0) - d; else me.noy = (me.noy || 0) - d; }
      setK(me, k, (+getK(me, k) || 0) + d); this.stats.soft++;
      for (let s = ack + 1; s < this.out.seq; s++) { const i = s % HN; if (H.seq[i] === s) H.v[i][j] += d; }
    }
    me.hp = Math.max(0, Math.min(me.maxHp, me.hp)); me.en = Math.max(0, Math.min(100, me.en)); me.guard = Math.max(0, Math.min(100, me.guard));
  }
}
const cat = (st) => (st === 'idle' || st === 'run' || st === 'block' || st === 'air' ? 'f' : st);
// độ lệch vẽ: nhảy vị trí do ảnh chụp → vẽ trượt dần về chỗ mới (main.js cộng f.nox/noy khi vẽ, giảm dần mỗi bước)
function smooth(f, ox, oy) {
  f.px = f.x; f.py = f.y; const dx = ox - f.x, dy = oy - f.y;
  if (Math.abs(dx) < 220 && Math.abs(dy) < 220) { f.nox = (f.nox || 0) + dx; f.noy = (f.noy || 0) + dy; } else { f.nox = 0; f.noy = 0; }
}
export function decay(f, dt) { if (f.nox || f.noy) { const k = Math.exp(-dt * 11); f.nox *= k; f.noy *= k; if (Math.abs(f.nox) < 0.05) f.nox = 0; if (Math.abs(f.noy) < 0.05) f.noy = 0; } }

// ---------- trang bị gửi qua mạng: kiểm tra lại ở máy nhận ----------
const HEX = /^#[0-9a-fA-F]{3,8}$/;
export function cleanLoad(L, ok) {
  const o = { w: String(L && L.w || ''), s: Array.isArray(L && L.s) ? L.s.slice(0, 4).map(String) : [], gear: Array.isArray(L && L.gear) ? L.gear.slice(0, 6).map(String) : [], col: HEX.test(L && L.col) ? L.col : '#c9573b', look: {} };
  const lk = L && L.look && typeof L.look === 'object' ? L.look : {};
  for (const k in lk) { const v = lk[k]; if (Object.keys(o.look).length > 24) break; if (typeof v === 'string' && v.length < 40 && /^[\w#-]+$/.test(k)) o.look[k] = v; else if (typeof v === 'number' && isFinite(v)) o.look[k] = v; else if (v === null) o.look[k] = null; }
  return ok ? ok(o) : o;
}
