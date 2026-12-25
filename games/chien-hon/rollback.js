// Chiến Hồn – online kiểu "rollback" (như GGPO): CẢ HAI máy chạy cùng một trận, cùng phím, cùng hạt giống ngẫu nhiên.
// • Phím của mình: dùng sau D khung (D = 1–3 khung 120 Hz ≈ 8–25 ms, tự chỉnh theo ping) → võ sĩ của mình phản hồi gần như ngay.
// • Phím đối thủ chưa tới: đoán (giữ nguyên phím đang giữ). Phím thật tới mà khác lần đoán → quay lại khung đó (khôi phục ảnh
//   chụp trạng thái tại chỗ) rồi chạy lại tới hiện tại – vài trăm micro giây; độ lệch vị trí do quay lại được vẽ trượt dần (nox/noy).
// • Đồng bộ nhịp: máy chạy trước (so với đối thủ) chạy chậm lại vài khung → hai máy luôn cùng khung, độ quay lại nhỏ.
// • Kiểm tra lệch: mỗi 0,25 s hai máy so mã băm trạng thái tại khung đã chốt; khác → chủ phòng gửi trạng thái thật, máy khách
//   nạp lại tại khung đó rồi chạy lại tới hiện tại (tự sửa, không ai thấy giật lớn).
// • KO / thắng hiệp chỉ tính khi khung KO đã chốt (cả hai phím đều thật) → không bao giờ "thắng rồi lại thôi".
// Không DOM: chạy được trong node (tests/chien-hon-rb.test.js).
import * as DATA from './data.js';
import * as XDATA from './xdata.js';
import { encIn, decIn, mergeIn, rle, unrle, mvDec, mvEnc } from './netsync.js';

// ================= ẢNH CHỤP TRẠNG THÁI TẠI CHỖ =================
// Lưu: đi khắp đồ thị đối tượng của trận (trận → võ sĩ → fx/cd/mv/… → đạn → …), chép nông từng đối tượng "của trận".
// Khôi phục: ghi lại ĐÚNG các đối tượng cũ (giữ nguyên danh tính) → các hàm gói (b.later, castFn) vẫn trỏ đúng võ sĩ/trận.
// Không đi vào: dữ liệu tĩnh (bảng vũ khí/chiêu/bản đồ…), hàm, đối tượng có lớp riêng (Three.js, …), và trường chỉ để vẽ.
const STATIC = new WeakSet();
function markStatic(v, depth) {
  if (!v || typeof v !== 'object' || STATIC.has(v) || depth > 12) return; STATIC.add(v);
  if (v instanceof Map) { for (const x of v.values()) markStatic(x, depth + 1); return; }
  if (v instanceof Set) return;
  for (const k in v) { const x = v[k]; if (x && typeof x === 'object') markStatic(x, depth + 1); }
}
for (const m of [DATA, XDATA]) for (const k in m) { const v = m[k]; if (v && typeof v === 'object') markStatic(v, 0); }
export const isStatic = (o) => STATIC.has(o);
export function addStatic(o) { markStatic(o, 0); }
// trường chỉ để vẽ / HUD ở máy này: khôi phục không ghi đè, không xoá (giữ mượt hình)
export const VIEWK = new Set(['px', 'py', 'rx', 'ry', 'nox', 'noy', '_cdp', '_hp3', '_hc3', '_lag', '_hc', '_hp', '_m3', '_sx', '_sy', '_mx', '_my', '_mz', '_hx', '_hy', '_sd', '_scr', '_ht', 'vr', 'intro']);
// trường của trận không lưu (sự kiện do lớp mạng quản lý; bản đồ tĩnh)
const ROOTSKIP = new Set(['ev', 'map', 'plats', 'cur']);
const OP = Object.prototype;

// snap = { o: [obj…], c: [copy…], k: Uint8Array kind (0 đối tượng, 1 mảng, 2 Set, 3 Map), n }
const DEL = new WeakSet();
const cpF = (o) => ({ ...o }), cpR = (o) => ({ ...o }), cpO = (o) => ({ ...o });
export function snapSave(b, snap) {
  const S = snap || { o: [], c: [], k: [], n: 0 }; let n = 0;
  const O = S.o, C = S.c, K = S.k, seen = new Set(), st = [b];
  seen.add(b);
  const visit = (v) => {
    if (v === null || typeof v !== 'object' || seen.has(v) || STATIC.has(v)) return;
    const p = Object.getPrototypeOf(v);
    if (p === OP || p === null || Array.isArray(v) || v instanceof Set || v instanceof Map) { seen.add(v); st.push(v); }
  };
  while (st.length) {
    const o = st.pop();
    if (Array.isArray(o)) { const c = o.slice(); O[n] = o; C[n] = c; K[n++] = 1; for (let i = 0; i < c.length; i++) { const v = c[i]; if (v !== null && typeof v === 'object') visit(v); } continue; }
    if (o instanceof Set) { const c = Array.from(o); O[n] = o; C[n] = c; K[n++] = 2; for (const v of c) if (v !== null && typeof v === 'object') visit(v); continue; }
    if (o instanceof Map) { const c = Array.from(o); O[n] = o; C[n] = c; K[n++] = 3; for (const e of c) visit(e[1]); continue; }
    if (o.fx !== undefined && o.cd) DEL.add(o.cd);
    const c = o.fx !== undefined && o.in !== undefined ? cpF(o) : o === b ? cpR(o) : cpO(o); // chép nông kiểu V8 (mỗi loại một chỗ gọi → bộ đệm nội tuyến ít "hình")
    if (o === b) { for (const k of ROOTSKIP) c[k] = undefined; }
    const V = Object.values(c); for (let i = 0; i < V.length; i++) { const v = V[i]; if (v !== null && typeof v === 'object') visit(v); }
    O[n] = o; C[n] = c; K[n++] = 0;
  }
  for (let i = n; i < S.n; i++) { O[i] = null; C[i] = null; } // nhả tham chiếu cũ (GC)
  S.n = n; return S;
}
const VK = [...VIEWK];
export function snapLoad(b, S) {
  const O = S.o, C = S.c, K = S.k, keep = [];
  for (let i = 0; i < S.n; i++) {
    const o = O[i], c = C[i], kd = K[i];
    if (kd === 1) { const L = c.length; o.length = L; for (let j = 0; j < L; j++) o[j] = c[j]; continue; }
    if (kd === 2) { o.clear(); for (const v of c) o.add(v); continue; }
    if (kd === 3) { o.clear(); for (const e of c) o.set(e[0], e[1]); continue; }
    const root = o === b; keep.length = 0;
    for (let j = 0; j < VK.length; j++) { const k = VK[j]; if (k in o) keep.push(k, o[k]); }
    if (root) for (const k of ROOTSKIP) keep.push(k, o[k]);
    // trường mới có sau lúc lưu: đặt undefined (delete làm V8 chuyển đối tượng sang chế độ từ điển – mọi truy cập chậm hẳn);
    // riêng f.cd (logic duyệt for…in) thì xoá thật
    const del = DEL.has(o);
    for (const k in o) if (!(k in c) && !(root && ROOTSKIP.has(k))) { if (!del) { if (o[k] !== undefined) o[k] = undefined; } else delete o[k]; }
    Object.assign(o, c);
    for (let j = 0; j < keep.length; j += 2) o[keep[j]] = keep[j + 1]; // trường chỉ để vẽ: giữ giá trị hiện tại
  }
}

// ================= NGẪU NHIÊN KHÔI PHỤC ĐƯỢC =================
// trạng thái nằm trong b.rs (đối tượng thường → nằm trong ảnh chụp); cùng thuật toán với logic.rng
export function seedRand(b, seed) {
  const R = b.rs = { a: seed >>> 0 };
  b.rand = () => { let a = R.a | 0; a = (a + 0x6d2b79f5) | 0; R.a = a; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return b;
}

// ================= MÃ BĂM TRẠNG THÁI =================
const sh = (s) => { let h = 0; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; };
const HF = ['x', 'y', 'vx', 'vy', 'hp', 'en', 'guard', 'rage', 't', 'stun', 'inv', 'face', 'chain', 'castT', 'fireCd', 'ammo', 'dodgeCd'];
export function stateHash(b) {
  let h = 2166136261 | 0; const mix = (v) => { h = Math.imul(h ^ (v | 0), 16777619); };
  mix(Math.round(b.t * 1000)); mix(Math.round((b.hitstop || 0) * 1000)); mix(Math.round((b.slow || 0) * 1000)); mix(b.rs ? b.rs.a : 0);
  const F = b.f.slice().sort((a, c) => (a.id < c.id ? -1 : a.id > c.id ? 1 : 0));
  for (const f of F) {
    mix(sh(f.id)); mix(sh(f.st)); mix(f.dead ? 1 : 0); mix(f.mv ? sh(f.mv.id) : 0);
    for (let i = 0; i < HF.length; i++) mix(Math.round((+f[HF[i]] || 0) * 16));
    for (const k in f.fx) mix(Math.round((+f.fx[k] || 0) * 16));
  }
  mix(b.p.length); for (const p of b.p) { mix(Math.round((+p.x || 0) * 4)); mix(Math.round((+p.y || 0) * 4)); }
  mix(b.walls.length); mix(b.later.length);
  return h >>> 0;
}

// ================= TRẠNG THÁI GỬI QUA MẠNG (sửa lệch) =================
// võ sĩ: mọi trường số/chuỗi/đúng-sai + đối tượng con chỉ chứa giá trị đơn (fx, cd, buf, in, pst…) + đòn đang đánh + tham chiếu võ sĩ (theo id)
const FSKIP = new Set(['w', 'look', 'gear', 'skills', 'slv', 'pas', 'gvis', 'castFn', 'chanEnd', 'ai', ...VIEWK]);
const isF = (v) => v && typeof v === 'object' && typeof v.id === 'string' && v.fx && v.in;
function plain(v, d) {
  if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
  if (d > 3 || STATIC.has(v)) return undefined;
  if (isF(v)) return { $f: v.id };
  if (v instanceof Set) return { $set: Array.from(v).filter((x) => typeof x !== 'object') };
  if (Array.isArray(v)) return v.map((x) => plain(x, d + 1));
  const p = Object.getPrototypeOf(v); if (p !== OP && p !== null) return undefined;
  const o = {}; for (const k in v) { const x = plain(v[k], d + 1); if (x !== undefined) o[k] = x; } return o;
}
function unplain(v, byId) {
  if (v === null || typeof v !== 'object') return v;
  if (v.$f) return byId.get(v.$f) || null;
  if (v.$set) return new Set(v.$set);
  if (Array.isArray(v)) return v.map((x) => unplain(x, byId));
  const o = {}; for (const k in v) o[k] = unplain(v[k], byId); return o;
}
export function stateOut(b) {
  const F = b.f.map((f) => {
    const o = {}; for (const k in f) { if (FSKIP.has(k) || k === 'mv') continue; const x = plain(f[k], 1); if (x !== undefined) o[k] = x; }
    const m = f.mv; let mv = 0; if (m) { mv = { $e: mvEnc(m), p: {} }; for (const k in m) { const v = m[k]; if (k === 'hitIds') mv.h = Array.from(v); else if (typeof v !== 'object' && typeof v !== 'function') mv.p[k] = v; } }
    return { id: f.id, o, mv, own: f.clone ? 1 : 0, sp: f.clone ? [f.team, f.w.id, f.sc, f.col, f.own || '', f.maxHp] : 0 };
  });
  const P = b.p.map((p) => plain(p, 1));
  const top = {}; for (const k of ['t', 'hitstop', 'slow', 'over', 'winner', 'hzT', 'wind', 'windT', 'cn', 'rhsT']) if (b[k] !== undefined) top[k] = b[k];
  return { F, P, W: plain(b.walls, 0), M: plain(b.marks, 0), rs: b.rs ? b.rs.a : 0, top };
}
// mk(spec) tạo võ sĩ phân thân còn thiếu ở máy này
export function stateIn(b, S, mk) {
  const byId = new Map(b.f.map((f) => [f.id, f])), order = [];
  for (const e of S.F) { let f = byId.get(e.id); if (!f && e.sp && mk) { f = mk(e.sp, e.id); if (f) byId.set(e.id, f); } if (f) order.push([f, e]); }
  for (const [f, e] of order) {
    for (const k in e.o) { const v = unplain(e.o[k], byId); const cur = f[k]; if (cur && typeof cur === 'object' && !isF(cur) && !(cur instanceof Set) && v && typeof v === 'object' && !Array.isArray(v) && !Array.isArray(cur)) { for (const j in cur) if (!(j in v)) delete cur[j]; Object.assign(cur, v); } else f[k] = v; }
    if (!e.mv) f.mv = null; else { const m = mvDec(e.mv.$e); Object.assign(m, e.mv.p); m.hitIds = new Set(e.mv.h || []); f.mv = m; }
  }
  b.f = order.map((x) => x[0]);
  b.p = (S.P || []).map((p) => unplain(p, byId)); for (const p of b.p) { if (!p.hit) p.hit = new Set(); else if (!(p.hit instanceof Set)) p.hit = new Set(); }
  b.walls = unplain(S.W || [], byId); b.marks = unplain(S.M || [], byId);
  if (b.rs) b.rs.a = S.rs >>> 0; Object.assign(b, S.top);
}

// ================= PHIÊN ROLLBACK =================
const N = 1024, SE = 4, SN = 128, HELD_M = 0x7f; // N: vòng phím/sự kiện (8,5 s) · ảnh chụp mỗi SE khung, vòng SN cái (4,3 s ≥ cửa sổ quay lại 1 s + một lượt đi-về; SN là lũy thừa của 2)
const same = (a, b) => a === b || (!!a && !!b && a[0] === b[0] && (a[1] || 0) === (b[1] || 0) && (a[2] || 0) === (b[2] || 0));
const pred = (fr) => (fr ? ((fr[1] || 0) ? [fr[0] & HELD_M, fr[1]] : [fr[0] & HELD_M]) : [0]);
const N0 = [0];
const SIG = (e) => e.k + '|' + (e.f || '') + '|' + (e.$ || '') + '|' + (e.s || '') + '|' + (e.id || '');
export const RB = { MAXRB: 120, DHI: 30, HASH_EVERY: 30, DMAX: 3 }; // DMAX: trễ phím tối đa khi mạng còn trong tầm che của rollback (3 khung = 25 ms)

export class NetRB {
  // send(msg) → gửi tin; o.host: chủ phòng (gửi trạng thái thật khi lệch); o.mk(spec, id): tạo phân thân thiếu khi nạp trạng thái
  constructor(send, o = {}) {
    this.send = send; this.sendF = o.sendFast || send; this.host = !!o.host; this.mk = o.mk || null; this.clk = o.clock || now; this.cpuAdapt = o.cpu !== false; this.every = 2; this.b = null; this.future = [];
    this.stats = { frames: 0, rb: 0, rbFrames: 0, rbMax: 0, stall: 0, skip: 0, fast: 0, desync: 0, resync: 0, hashOk: 0, sent: 0, recv: 0, saves: 0, saveMs: 0, loadMs: 0, simMs: 0, corr: 0, corrPx: 0, corrBig: 0, evNew: 0, evDup: 0 };
    this.lastSnap = 0; this.rtt = 0; this.rttW = []; this.dDn = 0;
  }
  // gắn vào trận mới (mỗi hiệp). me/foe: võ sĩ của máy này / đối thủ. seed: hạt giống chung. d: độ trễ phím (khung)
  begin(b, me, foe, round, seed, d) {
    this.b = b; this.me = me; this.foe = foe; this.round = round;
    seedRand(b, seed); b.hzT = 3 + b.rand() * 3; b.noEnd = false; b.ghost = false; b.cn = 0;
    for (const f of [me, foe]) { f.target = null; const i = f.in; i.jump = i.atk = i.kick = i.hvy = i.dodge = i.rage = false; i.step = 0; i.pd = null; i.lb = null; for (let k = 0; k < i.s.length; k++) i.s[k] = false; }
    this.inKeep = null; this.keepIn();
    this.D = Math.max(1, Math.min(RB.DHI, d | 0 || 2)); this.stats.D = this.D;
    this.F = 0; this.ln = this.D; // khung kế tiếp sẽ có phím của mình
    this.L = new Array(N); this.Lf = new Int32Array(N).fill(-1);
    this.R = new Array(N); this.Rf = new Int32Array(N).fill(-1); this.rc = -1; this.rLast = N0;
    this.P = new Array(N); this.Pf = new Int32Array(N).fill(-1);
    this.Sn = this.Sn || new Array(SN); this.Sf = new Int32Array(SN).fill(-1);
    this.EV = new Array(N); this.EVf = new Int32Array(N).fill(-1);
    for (let s = 0; s < this.D; s++) { this.L[s] = N0; this.Lf[s] = s; }
    this.wrong = Infinity; this.floor = 0; this.peerAck = -1; this.pend = null; this.sentLn = -1; this.lastSent = null; this.tick = 0;
    this.rT = -1; this.z = null; this.zh = null; this.cl = null; this.th = null; this.thS = []; this.adv = 0; this.lead = 0; this.dE = null; this.cool = 0;
    this.ov = false; this.ovF = -1; this.tent = new Map(); this.myH = new Map(); this.peerH = new Map(); this.hq = []; this.rsAt = -1e9; this.rsWait = false;
    const step0 = Battle_step(b); this.step0 = step0;
    b.step = (dt) => this.stepWrap(dt);
    const fut = this.future.filter((m) => (m.r | 0) === round); this.future = this.future.filter((m) => (m.r | 0) > round);
    for (const m of fut) this.onMsg(m);
  }
  // ---- phím ----
  // sau Input.apply cho võ sĩ của mình: lấy phím rồi trả f.in về như trước (phím chỉ vào trận qua khung đã hẹn)
  pre() {
    const me = this.me, i = me.in, fr = encIn(i);
    this.pend = this.pend ? mergeIn(this.pend, fr) : fr;
    const K = this.inKeep; if (K) { for (const k in K) if (k !== 's') i[k] = K[k]; for (let k = 0; k < i.s.length; k++) i.s[k] = K.s[k]; } // trả f.in đúng như sau khung vừa chạy
  }
  post() {}
  keepIn() { const i = this.me.in, K = this.inKeep || (this.inKeep = { s: [] }); for (const k in i) if (k !== 's') K[k] = i[k]; for (let k = 0; k < i.s.length; k++) K.s[k] = i.s[k]; }
  Lget(s) { const j = s & (N - 1); return this.Lf[j] === s ? this.L[j] : (this.lastL || N0); }
  Rget(s) { const j = s & (N - 1); return this.Rf[j] === s ? this.R[j] : null; }
  // phím đang chờ → khung F + D. D tăng: lấp các khung giữa bằng phím đang giữ; D giảm: đợi (gộp phím) tới khi F + D bắt kịp
  commit() {
    const tg = this.F + this.D; if (this.ln > tg) return false;
    while (this.ln < tg) this.push(pred(this.lastL));
    const fr = this.pend || pred(this.lastL); this.pend = null; this.push(fr);
    return !same(fr, this.lastSent);
  }
  push(fr) { const s = this.ln++, j = s & (N - 1); this.L[j] = fr; this.Lf[j] = s; this.lastL = fr; }
  // độ trễ phím theo ping đo trong kênh (gồm cả hàng đợi thật):
  //  • mạng thường: D ≈ nửa vòng + 6 ms, tối đa DMAX (3 khung = 25 ms) – phần trễ còn lại do rollback che
  //  • mạng rất chậm (một chiều ở mức p90 vượt ~75 % cửa sổ quay lại): tăng D để không phải đứng chờ phím (đứng hình) – trễ phím
  //    lớn hơn nhưng trận vẫn chạy đều, đồng bộ tuyệt đối. Mỗi lần đổi 1 khung (giảm thì chậm hơn tăng).
  wantD() {
    const r = this.rtt; if (!r) return this.D;
    const a = this.rttW.slice().sort((x, y) => x - y), r90 = a.length ? a[Math.floor(a.length * 0.9)] : r;
    const lo = Math.round((r / 2 + 6) / 8.33), hi = Math.ceil((r90 / 2 - 0.75 * this.maxRb * 8.33) / 8.33);
    return Math.max(1, Math.min(RB.DHI, Math.max(Math.min(RB.DMAX, lo), hi)));
  }
  // cửa sổ quay lại theo sức máy: lần quay lại dài nhất phải xong trong ~10 ms (máy yếu → cửa sổ ngắn hơn, bù bằng D lớn hơn)
  get maxRb() { const c = this.cpf; return c > 0 ? Math.max(24, Math.min(RB.MAXRB, Math.floor(10 / c))) : RB.MAXRB; }
  retune() {
    if (this.cpuAdapt) { const s = this.stats, n = s.frames + s.rbFrames - (this.cpN || 0); if (n > 200) { const c = ((s.simMs - (this.cpS || 0)) + (s.saveMs - (this.cpV || 0))) / n; this.cpf = this.cpf ? this.cpf * 0.7 + c * 0.3 : c; this.cpN = s.frames + s.rbFrames; this.cpS = s.simMs; this.cpV = s.saveMs; s.cpfUs = Math.round(this.cpf * 1000); s.maxRb = this.maxRb; } }
    const w = this.wantD(); if (w > this.D) this.D += w - this.D > 6 ? 2 : 1; else if (w < this.D && ++this.dDn >= 2) { this.D--; this.dDn = 0; }
    this.stats.D = this.D;
  }
  flushIn(force) {
    const from = Math.max(this.peerAck + 1, this.ln - 240), to = this.ln;
    if (!force && to <= from) return;
    const fr = []; for (let s = from; s < to; s++) fr.push(this.Lget(s));
    const tn = this.clk(), m = { k: 'ri', r: this.round, s: from, f: rle(fr), a: this.rc, t: this.F, c: Math.round(tn * 10) / 10 };
    if (this.cl) m.e = [this.cl[0], Math.round((tn - this.cl[1]) * 10) / 10]; // vọng lại đồng hồ đối thủ (đo lệch đồng hồ kiểu NTP)
    if (this.host && this.z != null) m.z = Math.round(this.z * 10) / 10; // mốc khung 0 theo đồng hồ chủ phòng
    if (this.hq.length) { m.h = this.hq; this.hq = []; }
    this.lastSent = this.lastL; this.sentLn = to; this.stats.sent++;
    this.sendF(m); // mỗi gói mang lại mọi khung chưa được báo nhận → đi kênh nhanh không gửi lại (mất / tới trễ / lộn thứ tự đều vô hại)
  }
  onMsg(m) {
    if (!m) return;
    if (m.k === 'rx') { this.onState(m); return; }
    if (m.k === 'rq') { if (this.host && (m.r | 0) === this.round) this.sendState(); return; }
    if (m.k !== 'ri') return;
    if ((m.r | 0) !== this.round || !this.b) { if ((m.r | 0) > (this.round | 0) && this.future.length < 64) this.future.push(m); return; }
    this.stats.recv++; this.lastSnap = this.clk();
    const fr = unrle(m.f), s0 = m.s | 0;
    for (let i = 0; i < fr.length; i++) {
      const s = s0 + i; if (s <= this.rc) continue; const j = s & (N - 1);
      if (this.Rf[j] === s) continue;
      this.R[j] = fr[i]; this.Rf[j] = s;
      if (s < this.F && s >= this.floor && this.Pf[j] === s && !same(this.P[j], fr[i])) { if (s < this.wrong) this.wrong = s; } // trước 'floor': đã nạp trạng thái thật của chủ phòng
    }
    while (this.Rf[(this.rc + 1) & (N - 1)] === this.rc + 1) { this.rc++; }
    if (this.rc >= 0) this.rLast = this.R[this.rc & (N - 1)];
    if (m.t > this.rT) this.rT = m.t | 0;
    const tn = this.clk(); if (m.c != null) this.cl = [m.c, tn];
    if (m.e) { // một mẫu đi-về: rtt = (bây giờ − lúc mình gửi) − thời gian họ giữ; lệch đồng hồ θ = đồng hồ mình − đồng hồ họ
      const rtt = tn - m.e[0] - m.e[1], th = ((m.e[0] + m.e[1] - m.c) + (tn - m.c)) / 2;
      if (rtt >= 0 && rtt < 5000) { const W = this.thS; W.push(tn, rtt, th); while (W.length > 3 && tn - W[0] > 8000) W.splice(0, 3);
        let bi = 1; for (let i = 4; i < W.length; i += 3) if (W[i] < W[bi]) bi = i; // mẫu rtt nhỏ nhất (ít rung nhất) trong 8 s
        const best = W[bi + 1]; this.rttMin = W[bi]; this.rtt = this.rtt ? this.rtt * 0.9 + rtt * 0.1 : rtt; this.rttW.push(rtt); if (this.rttW.length > 120) this.rttW.shift();
        this.th = this.th == null ? best : this.th + Math.max(-2, Math.min(2, best - this.th)); } // trượt ≤ 2 ms mỗi tin: không giật nhịp
    }
    if (m.z != null) this.zh = +m.z;
    if ((m.a | 0) > this.peerAck) this.peerAck = m.a | 0;
    if (m.h) for (const [s, h] of m.h) { this.peerH.set(s, h); this.cmpHash(s); }
  }
  // ---- nhịp: hai máy cùng một đồng hồ (mốc khung 0 của chủ phòng + lệch đồng hồ đo được) → khung đích = thời gian × 120 ----
  // không vòng phản hồi (không dao động); máy bị chậm (khựng, chờ phím) tự chạy bù 2 khung/lượt cho tới khi kịp
  target() {
    const t = this.clk();
    if (this.host) { if (this.z == null) this.z = t; return (t - this.z) * 0.12; }
    if (this.zh == null || this.th == null) return null;
    return (t - (this.zh + this.th)) * 0.12;
  }
  howMany() {
    if (this.F - (this.rc + 1) >= this.maxRb) { this.stats.stall++; return 0; }
    const ft = this.target(); if (ft == null) return 1;
    // vòng lặp của game chạy theo khung vẽ (2–3 bước liền mỗi khung) → độ lệch tức thời dao động ±2 khung: chỉ sửa theo trung bình trượt,
    // mỗi lần một khung, nghỉ 8 bước giữa hai lần sửa; lệch lớn (vừa khựng) thì sửa ngay
    const d = this.F - ft; this.dE = this.dE == null ? d : this.dE + (d - this.dE) * 0.06; this.lead = this.dE;
    if (this.host && d < -36) { this.z = this.clk() - this.F / 0.12; this.dE = 0; return 1; } // chủ phòng bị dừng lâu (tab ẩn, mất mạng…): dời mốc
    if (this.cool > 0) { this.cool--; if (d < 6 && d > -8) return 1; }
    if (d > 6 || this.dE > 2.5) { this.stats.skip++; this.cool = 8; this.dE -= 1; return 0; }
    if (d < -8 || this.dE < -2.5) { this.stats.fast++; this.cool = 8; this.dE += 1; return Math.min(2, this.maxRb - (this.F - this.rc - 1)); }
    return 1;
  }
  // ---- một khung mô phỏng ----
  sim(s, live, out) {
    const b = this.b, me = this.me, foe = this.foe, j = s & (N - 1), dt = 1 / 120;
    b.over = this.ov;
    if (s % SE === 0) { const q = (s / SE) & (SN - 1), t0 = now(); this.Sn[q] = snapSave(b, this.Sn[q]); this.Sf[q] = s; this.stats.saveMs += now() - t0; this.stats.saves++; }
    decIn(this.Lget(s), me.in);
    let r = this.Rget(s); if (!r) r = pred(this.rLast); this.P[j] = r; this.Pf[j] = s;
    decIn(r, foe.in); me.target = null; foe.target = null;
    const ev0 = b.ev; b.ev = [];
    const t1 = now(); this.step0(dt); this.stats.simMs += now() - t1;
    this.keepIn();
    const E = b.ev; b.ev = ev0; this.ov = b.over;
    if (this.ov && this.ovF < 0) this.ovF = s;
    // sự kiện: lần đầu → phát hết; chạy lại → chỉ phát cái mới (so với ±3 khung đã phát)
    const sig = E.map(SIG);
    if (live) { for (const e of E) out.push(e); }
    else {
      const old = new Map(); for (let d = -3; d <= 3; d++) { if (s + d < 0) continue; const q = (s + d) & (N - 1); if (this.EVf[q] === s + d) for (const x of this.EV[q]) old.set(x, (old.get(x) || 0) + 1); }
      for (let i = 0; i < E.length; i++) { const c = old.get(sig[i]) || 0; if (c > 0) { old.set(sig[i], c - 1); this.stats.evDup++; } else { out.push(E[i]); this.stats.evNew++; } }
      // ghép thêm những gì đã phát ở khung này để lần chạy lại sau không phát lần nữa
      if (this.EVf[j] === s) for (const x of this.EV[j]) if (!sig.includes(x)) sig.push(x);
    }
    this.EV[j] = sig; this.EVf[j] = s;
    if (s % RB.HASH_EVERY === 0) { this.tent.set(s, stateHash(b)); if (this.dbg) this.dbg.set(s, JSON.stringify(stateOut(b))); } // tạm: thành chính thức khi khung s đã chốt (lần chạy lại sau cùng là đúng)
  }
  // khung ≤ đã chốt không bao giờ bị chạy lại nữa → mã băm tạm của nó là mã băm thật
  hashes() {
    const conf = this.confirmed;
    for (const [s, h] of this.tent) { if (s > conf) continue; this.tent.delete(s); this.myH.set(s, h); this.hq.push([s, h]); if (this.myH.size > 64) this.myH.delete(this.myH.keys().next().value); this.cmpHash(s); }
  }
  cmpHash(s) {
    const a = this.myH.get(s), c = this.peerH.get(s); if (a == null || c == null) return;
    this.peerH.delete(s); if (this.peerH.size > 64) this.peerH.delete(this.peerH.keys().next().value);
    if (a === c) { this.stats.hashOk++; return; }
    this.stats.desync++;
    const t = this.clk(); if (t - this.rsAt < 1500) return; this.rsAt = t;
    if (this.host) this.sendState(); else this.send({ k: 'rq', r: this.round, s });
  }
  // chủ phòng: gửi trạng thái tại khung đã chốt gần nhất (đầu khung c = rc+1, mọi khung trước đều đã có phím thật)
  sendState() {
    const b = this.b; if (!b) return; let c = Math.min(this.rc + 1, this.F); c -= c % SE; const j = (c / SE) & (SN - 1);
    if (this.Sf[j] !== c) return;
    const cur = snapSave(b, null); snapLoad(b, this.Sn[j]); const st = stateOut(b); snapLoad(b, cur);
    this.stats.resync++; this.send({ k: 'rx', r: this.round, s: c, st });
  }
  onState(m) {
    if ((m.r | 0) !== this.round || this.host || !this.b) return;
    const c = m.s | 0, j = (c / SE) & (SN - 1); if (c % SE || this.Sf[j] !== c || c > this.F) return;
    const b = this.b, keep = this.view();
    snapLoad(b, this.Sn[j]); stateIn(b, m.st, this.mk); this.ov = !!b.over; if (this.ovF >= c) this.ovF = -1; this.floor = c; if (this.wrong < c) this.wrong = Infinity;
    // các khung từ c trở đi tính lại từ trạng thái của chủ phòng
    const out = []; for (let s = c; s < this.F; s++) this.sim(s, false, out);
    this.stats.resync++; this.smooth(keep); for (const e of out) b.ev.push(e);
  }
  view() { const m = new Map(); for (const f of this.b.f) m.set(f, [f.x, f.y]); return m; }
  smooth(keep) {
    for (const f of this.b.f) {
      const o = keep.get(f); if (!o) continue; const dx = o[0] - f.x, dy = o[1] - f.y; if (!dx && !dy) continue;
      if (Math.abs(dx) < 260 && Math.abs(dy) < 260) { f.nox = (f.nox || 0) + dx; f.noy = (f.noy || 0) + dy; } else { f.nox = 0; f.noy = 0; }
      f.px = f.x; f.py = f.y; const h = Math.hypot(dx, dy); this.stats.corr++; this.stats.corrPx += h; if (h > 24) this.stats.corrBig++;
    }
  }
  // ---- thay cho b.step: (quay lại nếu cần) + tối đa một khung mới ----
  stepWrap(dt) {
    const b = this.b, out = b.ev; this.tick++;
    if (this.wrong < this.F) {
      const k = this.wrong - this.wrong % SE, j = (k / SE) & (SN - 1); // ảnh chụp mỗi SE khung: quay về cái gần nhất trước khung sai
      if (this.Sf[j] === k) {
        const keep = this.view(), t0 = now(); snapLoad(b, this.Sn[j]); this.stats.loadMs += now() - t0;
        this.ov = !!b.over; if (this.ovF >= k) this.ovF = -1;
        for (let s = k; s < this.F; s++) this.sim(s, false, out);
        const n = this.F - k; this.stats.rb++; this.stats.rbFrames += n; if (n > this.stats.rbMax) this.stats.rbMax = n;
        this.smooth(keep);
      }
      this.wrong = Infinity;
    }
    if (this.tick % 120 === 0) this.retune();
    const n = this.howMany();
    for (let i = 0; i < n; i++) {
      const changed = this.commit();
      this.sim(this.F, true, out); this.F++; this.stats.frames++;
      if (changed || this.ln - this.sentLn >= (this.every || 2)) this.flushIn();
    }
    if (!n && this.tick % 6 === 0) this.flushIn(true); // chờ: vẫn báo khung / ack / đồng hồ
    // KO chỉ hiện khi khung KO đã chốt
    this.hashes();
    const conf = Math.min(this.rc, this.F - 1);
    b.over = this.ov && this.ovF >= 0 && this.ovF <= conf;
    return n;
  }
  get confirmed() { return Math.min(this.rc, this.F - 1); }
  get lag() { return this.F - 1 - this.rc; }
}
const now = () => (globalThis.performance ? performance.now() : Date.now());
// bước gốc của trận (bỏ qua b.step đã bị gói): Battle.prototype.step, hoặc bản gói luật 3D nếu có
function Battle_step(b) { const own = Object.prototype.hasOwnProperty.call(b, 'step') ? b.step : null; const f = own || Object.getPrototypeOf(b).step; return f.bind(b); }
