// Bed War – [online] đồng bộ trận giữa các máy (không đụng DOM → chạy được trong node để kiểm thử)
// Chủ phòng chạy mô phỏng (sim.js) và là nguồn sự thật. Máy khách:
//  · gửi điều khiển từng nhịp 1/60 s (đánh số seq, gộp 2 nhịp/gói ≈ 30 gói/giây);
//  · tự đoán trước chuyển động của chính mình (cùng hàm physics với chủ phòng) rồi khớp lại khi ảnh chụp tới
//    (lấy trạng thái chủ phòng tại seq đã xử lý + chạy lại các nhịp chưa được xác nhận) → đi/nhảy/bắc cầu không trễ;
//  · người khác vẽ trễ ~100 ms, nội suy giữa 2 ảnh chụp (20 ảnh/giây); đạn ngoại suy theo vận tốc;
//  · khối đặt/phá gửi dạng thay đổi (x,y,z,khối) – bản đồ gốc dựng lại từ hạt giống nên giống hệt;
//  · hiệu ứng (tiếng, hạt, thông báo, hạ gục, giường vỡ…) ghi lại ở chủ phòng rồi phát lại trên máy khách.
// Chủ phòng xử lý mỗi gói điều khiển của khách bằng đúng một bước playerStep → kết quả trùng với dự đoán của khách.
import { ITEMS, B, woolOf } from './data.js';
import { canBlock, PLACE, COMBAT, REACH_B } from './sim.js';
const SMOOTH_ENT = new Set(['hawk', 'golem', 'dragon', 'bug']); // [tgA26] thiết bị di chuyển: nội suy mượt trên máy khách

export const TICK = 1 / 60;
export const SNAP_EVERY = 3;   // chủ phòng: 1 ảnh chụp mỗi 3 nhịp (20/giây)
export const SEND_EVERY = 2;   // khách: 1 gói điều khiển mỗi 2 nhịp (30/giây)
export const INTERP = 0.1;     // độ trễ vẽ người khác (giây)
const ITEM_IDS = Object.keys(ITEMS).sort();
const ICODE = new Map(ITEM_IDS.map((k, i) => [k, i]));
export const icode = (id) => (ICODE.has(id) ? ICODE.get(id) : -1);
export const iid = (c) => ITEM_IDS[c] || 'fist';
const r1 = (v) => Math.round(v * 10), r2 = (v) => Math.round(v * 100), r3 = (v) => Math.round(v * 1000), r4 = (v) => Math.round(v * 10000);
const wrap = (a) => { a %= 6.283185307179586; if (a > Math.PI) a -= 6.283185307179586; else if (a < -Math.PI) a += 6.283185307179586; return a; };
const EFF = ['speed', 'jump', 'boost', 'slow', 'invis', 'revealed', 'strength', 'resist', 'regen', 'frozen', 'rooted', 'burn', 'venom', 'blind', 'hidden', 'sunder', 'fatigue', 'shieldOff', 'trapImm', 'recall']; void EFF;

// ---------- điều khiển (khách → chủ) ----------
// bits: 1 nhảy, 2 ngồi, 4 chạy, 8 giữ đánh, 16 giữ dùng, 32 tự nhảy, 64 chống rơi mép (cảm ứng bắc cầu)
export function encInput(c, yaw, pitch, sel) {
  const bits = (c.jump ? 1 : 0) | (c.sneak ? 2 : 0) | (c.sprint ? 4 : 0) | (c.attack ? 8 : 0) | (c.use ? 16 : 0) | (c.autoJump ? 32 : 0) | (c.edge ? 64 : 0);
  const a = [r2(c.mx || 0), r2(c.mz || 0), r4(wrap(yaw)), r4(pitch), bits, c.clicks | 0, c.uses | 0, sel | 0];
  if (c.aim && c.uses) a.push(r3(c.aim[0]), r3(c.aim[1]), r3(c.aim[2]));
  return a;
}
export function decInput(a, o = {}) {
  o.mx = Math.max(-1, Math.min(1, (a[0] | 0) / 100)); o.mz = Math.max(-1, Math.min(1, (a[1] | 0) / 100)); o.yaw = (a[2] | 0) / 10000; o.pitch = Math.max(-1.56, Math.min(1.56, (a[3] | 0) / 10000));
  const b = a[4] | 0; o.jump = !!(b & 1); o.sneak = !!(b & 2); o.sprint = !!(b & 4); o.attack = !!(b & 8); o.use = !!(b & 16); o.autoJump = !!(b & 32); o.edge = !!(b & 64);
  o.clicks = Math.max(0, Math.min(4, a[5] | 0)); o.uses = Math.max(0, Math.min(4, a[6] | 0)); o.sel = Math.max(0, Math.min(8, a[7] | 0));
  o.aim = a.length >= 11 ? [a[8] / 1000, a[9] / 1000, a[10] / 1000] : null;
  return o;
}
// áp một nhịp điều khiển vào người chơi (dùng chung chủ/khách → hai bên mô phỏng giống nhau)
export function applyInput(p, d) {
  const c = p.ctl; c.mx = d.mx; c.mz = d.mz; c.jump = d.jump; c.sneak = d.sneak; c.sprint = d.sprint; c.attack = d.attack; c.use = d.use; c.autoJump = d.autoJump; c.edge = d.edge;
  c.clicks = (c.clicks || 0) + d.clicks; if (c.clicks > 4) c.clicks = 4; c.uses = (c.uses || 0) + d.uses; if (c.uses > 4) c.uses = 4; if (d.aim && d.uses) c.aim = d.aim;
  p.yaw = d.yaw; p.pitch = d.pitch;
  if (p.sel !== d.sel) { p.sel = d.sel; p.equipT = 0.18; p.draw = 0; }
}

// ---------- tuần tự hoá đối số hiệu ứng ----------
function encArg(v, idx) {
  if (v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return typeof v === 'number' ? Math.round(v * 100) / 100 : v;
  if (Array.isArray(v)) return v.map((x) => encArg(x, idx));
  if (typeof v === 'object') {
    const i = idx.get(v); if (i != null) return { P: i };
    if (v.kind && typeof v.vi === 'string' && ITEMS[v.id] === v) return { I: v.id };
    const o = {}; for (const k of ['id', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'kind', 'tier', 'type', 'team', 'n', 'name']) if (v[k] != null && typeof v[k] !== 'object') o[k] = typeof v[k] === 'number' ? Math.round(v[k] * 100) / 100 : v[k];
    return { O: o };
  }
  return null;
}
function decArg(v, players) {
  if (v == null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map((x) => decArg(x, players));
  if (v.P != null) return players[v.P] || null;
  if (v.I != null) return ITEMS[v.I] || null;
  if (v.O) return v.O;
  return null;
}
// hiệu ứng không gửi qua mạng (máy khách tự tạo: tiếng bước chân, vệt lửa của cầu lửa)
const NOSEND = new Set(['step', 'trail']);
const LOWPRI = new Set(['burst', 'dig', 'land']);

// [w42] lượng tử hoá trạng thái chuyển động của người chơi ở máy khác về đúng độ chính xác gửi đi (priv) – chạy ở đầu MỖI nhịp điều khiển,
// cả ở chủ phòng lẫn máy khách (đoán + chạy lại) → hai bên bắt đầu mỗi nhịp từ cùng một giá trị, không lệch dần vì làm tròn (ô đặt khối, mép…)
const q4 = (v) => Math.round(v * 10000) / 10000, q3 = (v) => Math.round(v * 1000) / 1000;
export function quant(p) {
  p.x = q4(p.x); p.y = q4(p.y); p.z = q4(p.z); p.vx = q4(p.vx); p.vy = q4(p.vy); p.vz = q4(p.vz);
  p.kbT = q3(Math.max(0, p.kbT)); p.sprintLock = q3(Math.max(0, p.sprintLock)); if (p.fallFrom != null) p.fallFrom = q4(p.fallFrom);
  if (p.grapple) { const g = p.grapple; g.x = q3(g.x); g.y = q3(g.y); g.z = q3(g.z); g.t = Math.round(g.t * 100) / 100; }
  p.dashT = q3(Math.max(0, p.dashT || 0)); if (p.dashDir) { p.dashDir[0] = q3(p.dashDir[0]); p.dashDir[1] = q3(p.dashDir[1]); }
  p.bridgeT = q3(Math.max(0, p.bridgeT || 0)); p.blockOff = Math.round(Math.max(0, p.blockOff || 0) * 100) / 100;
  p.placeCd = q3(Math.max(-1, Math.min(9, p.placeCd || 0))); p.placeAge = q3(Math.max(0, Math.min(9, p.placeAge || 0))); p.useBuf = q3(Math.max(-1, Math.min(9, p.useBuf || 0))); // nhịp đặt khối
}

// ================= CHỦ PHÒNG =================
// [w42] hàng chờ điều khiển của khách (playout): gói tới theo đợt (mạng giật, đi qua máy chủ) nhưng chủ phòng chạy đều 1 nhịp/nhịp,
// trễ thêm vừa đủ phủ 90 % độ giật đo được (cùng mạng ≈ 1 nhịp) → người khác thấy khách đi mượt, không khựng-vọt; tối đa 2 nhịp/nhịp khi đuổi kịp.
export const PO_WIN = 90;      // số gói gần nhất để đo độ giật
export const PO_MAX = 24;      // trễ thêm tối đa (nhịp) ≈ 0,4 s (qua máy chủ xa gói về theo đợt)
export const IDLE_T = 0.3;     // khách im lặng quá lâu → vẫn rơi, đứng yên
export const NEAR = 48;        // [w42] người ở xa hơn: gửi nửa nhịp ảnh chụp (đỡ băng thông); đồ rơi xa hơn 64 khối: không gửi
export class HostSync {
  constructor(game) {
    this.g = game; this.n = 0; this.tick = 0; this.ev = []; this.cells = new Set(); this.changed = new Map(); this.slowSig = []; this.teamSig = []; this.nid = 1;
    this.idx = new Map(); game.players.forEach((p, i) => this.idx.set(p, i));
    this.cl = new Map(); this.round = 0; this._c = null; this.gSig = '';
    const w = game.world;
    this._cl = (x, y, z) => { const i = w.idx(x, y, z); this.cells.add(i); this.changed.set(i, 1); };
    w.listeners.push(this._cl);
  }
  reindex() { this.idx.clear(); this.g.players.forEach((p, i) => this.idx.set(p, i)); }
  // bọc bộ hiệu ứng: vẫn chạy ở máy chủ phòng, đồng thời ghi lại để gửi khách
  wrapFx(fx) {
    const self = this, out = {};
    for (const k of Object.keys(fx)) {
      const f = fx[k];
      out[k] = NOSEND.has(k) ? f : function (...a) { self.push(k, a); return f.apply(this, a); };
    }
    return out;
  }
  push(k, a) {
    if (this.ev.length > 160 && LOWPRI.has(k)) return;
    const e = [k]; for (const v of a) e.push(encArg(v, this.idx));
    while (e.length > 1 && e[e.length - 1] == null) e.pop();
    this.ev.push(e);
  }
  // sự kiện riêng của online (mua đồ, dấu hiệu…): tên bắt đầu bằng '_'
  custom(k, ...a) { this.ev.push(['_' + k, ...a]); }
  // ---- người chơi ở máy khác ----
  addRemote(p) { p.netCtl = true; p.netHuman = true; p.inq = []; p.ack = p.ack || 0; p.idleT = 0; p.bot = null; p.po = { offs: [], D: null, tgt: 1, late: 0 }; }
  dropRemote(p) { p.netCtl = false; p.inq = []; }
  onInput(p, m) {
    if (!p || !p.netCtl || !Array.isArray(m.a) || !m.a.length) return;
    let s = m.s | 0, a = m.a; const last = s + a.length - 1;
    // [w42] giờ chủ phòng của hình khách đang nhìn (bù trễ đòn đánh/tên) – từng nhịp trong gói: lùi 1/60 s mỗi nhịp
    const v = typeof m.v === 'number' && isFinite(m.v) ? m.v / 1000 : null;
    if (last + 600 < p.ack) { p.ack = 0; p.inTop = null; p.inq.length = 0; } // khách mở lại trang (đếm nhịp lại từ đầu)
    const top = Math.max(p.ack, p.inTop != null && p.inTop <= last + 240 ? p.inTop : -1); /* [w42] gói kèm lại (kênh nhanh): bỏ nhịp đã xếp hàng */ if (s <= top) { const skip = top + 1 - s; if (skip >= a.length) return; s += skip; a = a.slice(skip); }
    for (let k = 0; k < a.length; k++) { if (p.inq.length > 240) p.inq.shift(); const sq = s + k; p.inq.push([sq, a[k], v == null ? null : v - (last - sq) * TICK]); } p.inTop = last;
    // đồng hồ hàng chờ: off = nhịp chủ phòng lúc nhận − seq cuối; gói tới sớm nhất (cửa sổ) = mốc, độ trễ thêm = p90(off − mốc) + 1
    const po = p.po || (p.po = { offs: [], D: null, tgt: 1, late: 0 });
    po.offs.push(this.tick - last); if (po.offs.length > PO_WIN) po.offs.shift();
    let base = Infinity; for (const o of po.offs) if (o < base) base = o;
    const L = po.offs.map((o) => o - base).sort((x, y) => x - y), p90 = L[Math.floor((L.length - 1) * 0.9)] || 0;
    po.tgt = Math.min(PO_MAX, Math.ceil(p90) + 1); po.want = base + po.tgt;
    if (po.D == null || Math.abs(po.want - po.D) > 40) po.D = po.want; // lần đầu / khách vừa đứng hình lâu: đặt thẳng
  }
  // mỗi nhịp, TRƯỚC game.step: chạy các nhịp điều khiển tới hạn (seq + D ≤ nhịp hiện tại), đều 1 nhịp/nhịp, đuổi kịp tối đa 2 (dồn nhiều: 4)
  step() {
    const g = this.g; this.tick++;
    for (const p of g.players) {
      if (!p.netCtl) continue;
      const po = p.po; let did = 0;
      if (po && po.D != null) { // trễ thêm đổi dần ±1 nhịp mỗi 8 nhịp (không giật)
        if (this.tick % 8 === 0 && po.want !== po.D) po.D += po.want > po.D ? 1 : -1;
        const cap = p.inq.length > PO_MAX + 12 ? 4 : 2;
        while (p.inq.length && did < cap && p.inq[0][0] + po.D <= this.tick) {
          const [seq, a, vt] = p.inq.shift(); did++;
          const d = decInput(a, p._din || (p._din = {})); applyInput(p, d); p.ack = seq;
          if (vt != null) p.lagComp = Math.max(0, Math.min(COMBAT.LAG_MAX, g.time - vt));
          if (p.alive) { p.px = p.x; p.py = p.y; p.pz = p.z; quant(p); g.playerStep(p, TICK); }
          else { p.ctl.clicks = 0; p.ctl.uses = 0; }
        }
      }
      if (did) p.idleT = 0;
      else if (p.alive && (p.idleT += TICK) > IDLE_T + (po ? po.tgt * TICK : 0) && !p.inq.length) {
        // khách im lặng quá lâu (mất mạng / thẻ ẩn): vẫn rơi, vẫn bị hất, đứng yên
        const c = p.ctl; c.mx = c.mz = 0; c.jump = c.attack = c.use = false; c.clicks = c.uses = 0; g.playerStep(p, TICK);
      }
    }
  }
  // ---- ảnh chụp ----
  fast(p) {
    const f = (p.alive ? 1 : 0) | (p.onGround ? 2 : 0) | (p.sneak ? 4 : 0) | (p.sprint ? 8 : 0) | (p.blocking ? 16 : 0) | (p.shieldUp ? 32 : 0) | (p.zoom ? 64 : 0) | (p.elim ? 128 : 0);
    const held = this.g.heldItem(p);
    let eff = 0; for (const k in p.eff) { if (p.eff[k] > 0) { if (!eff) eff = {}; eff[k] = r1(p.eff[k]); } }
    return [r2(p.x), r2(p.y), r2(p.z), r3(wrap(p.yaw)), r3(p.pitch), r1(p.vx), r1(p.vy), r1(p.vz), f, r1(Math.max(0, p.hp)), p.swingN | 0, icode(held.id), p.hurtT > 0 ? r2(p.hurtT) : 0, p.draw > 0 ? r2(p.draw) : 0, p.useCd > 0 ? r1(p.useCd) : 0,
      p.mine ? [p.mine.x, p.mine.y, p.mine.z, r2(p.mine.prog)] : 0, eff, p.alive ? 0 : r1(Math.max(0, p.respawnT)), p.swingT > 0 ? r2(p.swingT) : 0];
  }
  // own = gửi kèm túi đồ / tài nguyên (chỉ cho chính người đó – [w42] ảnh chụp riêng từng máy)
  slow(p, own = p.netHuman || p.human >= 0) {
    const o = { k: p.kills, f: p.finals, b: p.beds, d: p.deaths, a: p.armor, bt: p.boots | 0, ab: r1(p.absorb || 0), mh: p.maxHp, nm: p.name };
    if (own) { o.r = p.res.slice(); o.inv = p.inv.map((s) => (s ? [s.id, s.n, s.uses | 0, s.out ? 1 : 0] : 0)); o.ti = [p.tiers.pick, p.tiers.axe]; o.hs = p.hasShears ? 1 : 0; o.pl = p.placed; o.bk = p.brokenB; o.vd = p.voids || 0; }
    return o;
  }
  priv(p) {
    const gr = p.grapple ? [r3(p.grapple.x), r3(p.grapple.y), r3(p.grapple.z), r2(p.grapple.t)] : 0;
    return [p.ack, r4(p.x), r4(p.y), r4(p.z), r4(p.vx), r4(p.vy), r4(p.vz), r3(Math.max(0, p.kbT)), r3(Math.max(0, p.sprintLock)), p.fallFrom == null ? -99999 : r4(p.fallFrom), gr,
      r3(Math.max(0, p.dashT || 0)), p.dashDir ? r3(p.dashDir[0]) : 0, p.dashDir ? r3(p.dashDir[1]) : 0, r3(Math.max(0, p.bridgeT || 0)), p.padSafe ? 1 : 0, p.onGround ? 1 : 0, r2(Math.max(0, p.blockOff || 0)),
      r3(Math.max(-1, Math.min(9, p.placeCd || 0))), r3(Math.max(0, Math.min(9, p.placeAge || 0))), r3(Math.max(-1, Math.min(9, p.useBuf || 0)))];
  }
  team(T) { return [T.bed ? 1 : 0, T.alive ? 1 : 0, T.upg, T.traps.slice(), r1(Math.max(0, T.domeT)), T.place | 0, r1(T.elimT || 0)]; }
  id(o) { return o._n || (o._n = this.nid++); }
  ents() {
    const g = this.g, R = [], E = [], D = [], X = [], C = [];
    for (const s of g.projs) { if (s.dead) continue; const o = { i: this.id(s), ty: s.type, x: r2(s.x), y: r2(s.y), z: r2(s.z), vx: r1(s.vx), vy: r1(s.vy), vz: r1(s.vz) };
      if (s.grav) o.g = r1(s.grav); if (s.mdl) o.m = s.mdl; if (s.team) o.tm = s.team; if (s.owner) { const i = this.idx.get(s.owner); if (i != null) o.o = i; } if (s.fuse != null) o.fu = r2(s.fuse); if (s.stuck) o.st = 1; if (s.ret) o.re = 1; if (s.sc) o.sc = s.sc; if (s.spin) o.sp = s.spin; if (s.align) o.al = 1; if (s.ar) o.ar = s.ar;
      R.push(o); }
    for (const e of g.ents) { if (e.dead) continue; const o = { i: this.id(e), k: e.kind, x: r2(e.x), y: r2(e.y), z: r2(e.z), tm: e.team };
      if (e.yaw != null) o.yw = r2(e.yaw); if (e.pitch != null) o.pt = r2(e.pitch); if (e.fire > 0) o.fi = r2(e.fire); if (e.hurtT > 0) o.h = r2(e.hurtT); if (e.life != null) o.l = r1(e.life); if (e.hp != null) o.hp = r1(e.hp); if (e.max != null) o.mx = e.max; if (e.st) o.s = e.st; if (e.web) o.w = 1; if (e.vx != null) { o.vx = r1(e.vx); o.vy = r1(e.vy); o.vz = r1(e.vz); }
      E.push(o); }
    for (const d of g.drops) { if (d.dead) continue; D.push([this.id(d), icode(d.id), r2(d.x), r2(d.y), r2(d.z), d.n, r2(d.spin || 0)]); }
    for (const t of g.tnts) X.push([this.id(t), r2(t.x), r2(t.y), r2(t.z), r2(t.fuse), t.team | 0]);
    for (const c of g.clouds) C.push([this.id(c), r2(c.x), r2(c.y), r2(c.z), r2(c.r), r2(c.t), r2(c.max), c.team | 0]);
    return { R, E, D, X, C };
  }
  // ---- [w42] ảnh chụp riêng từng máy, chỉ gửi phần đổi (kênh tin cậy + đúng thứ tự → mốc = ảnh trước gửi cho máy đó) ----
  // beginSnap(): phần chung của lượt · snapshotFor(người nhận): ảnh cho 1 máy · endSnap(): xoá ô đổi / hiệu ứng đã gửi
  beginSnap() {
    const g = this.g; this.round++;
    const c = { T: r2(g.time), ph: g.phase, sd: g.sudden ? 1 : 0, ov: g.over ? 1 : 0, w: g.winner };
    c.F = g.players.map((p) => this.fast(p));
    c.TM = g.teams.map((T) => (T ? this.team(T) : null)); c.TMs = c.TM.map((t) => (t ? JSON.stringify(t) : ''));
    c.G = g.gens.map((gn) => (gn.kind === 'team' ? 0 : [r1(gn.t), gn.tier, gn.per || 0]));
    const gs = g.gens.map((gn) => (gn.kind === 'team' ? 0 : gn.tier + ':' + (gn.per || 0))).join(); c.Gch = gs !== this.gSig || this.round % 20 === 1; this.gSig = gs; // máy phát: đếm ngược tự chạy ở khách, gửi lại 1 lần/giây hoặc khi lên cấp
    Object.assign(c, this.ents()); c.Ds = c.D.map((d) => d.join());
    if (this.cells.size) { const w = g.world, B = []; for (const i of this.cells) { const x = i % w.sx, z = ((i / w.sx) | 0) % w.sz, y = (i / (w.sx * w.sz)) | 0; B.push(x, y, z, w.d[i], w.placed[i]); } c.B = B; }
    if (g.rs && g.rs.pub) { const pub = g.rs.pub, o = pub.sc ? { ...pub, sc: pub.sc.map((v) => Math.floor(v)) } : pub; c.RU = o; c.RUs = JSON.stringify(o); } // [map]
    if (this.ev.length) c.V = this.ev;
    this._c = c; return c;
  }
  endSnap() { this.cells.clear(); this.ev = []; this._c = null; }
  client(key) { let cl = this.cl.get(key); if (!cl) { cl = { n: 0, P: [], S: [], TM: [], RU: '', D: new Map(), full: true }; this.cl.set(key, cl); } return cl; }
  markFull(key) { this.client(key).full = true; }
  forget(key) { this.cl.delete(key); }
  // rp = người chơi của máy nhận (null: người xem / không có trong trận)
  snapshotFor(rp, key = rp) {
    const g = this.g, c = this._c || this.beginSnap(), cl = this.client(key), full = cl.full; cl.full = false;
    const m = { t: 's', n: ++cl.n, T: c.T, ph: c.ph, sd: c.sd, ov: c.ov, w: c.w };
    if (full) { m.full = 1; cl.P = []; cl.S = []; cl.TM = []; cl.RU = ''; cl.D.clear(); } else m.dl = 1;
    const ri = rp ? this.idx.get(rp) : -1, near = rp && rp.alive && !rp.elim; // đang xem người khác (chết / bị loại): gửi đủ
    m.P = c.F.map((f, i) => {
      if (!full && near && i !== ri && (this.round + i) % 2) { const q = g.players[i]; if (q && Math.abs(q.x - rp.x) + Math.abs(q.z - rp.z) > NEAR * 1.3 && Math.hypot(q.x - rp.x, q.z - rp.z) > NEAR) return -1; }
      const b = cl.P[i]; cl.P[i] = f; if (full || !b) return f;
      let o = null, k = 0; for (let j = 0; j < f.length; j++) { const x = f[j], y = b[j]; if (x === y || (typeof x === 'object' && typeof y === 'object' && JSON.stringify(x) === JSON.stringify(y))) continue; (o || (o = {}))[j] = x; k++; }
      return !o ? 0 : k > 11 ? f : o;
    });
    if (rp && rp.netCtl && ri >= 0) m.Q = { [ri]: this.priv(rp) };
    const S = {}; let ns = 0; g.players.forEach((p, i) => { const s = this.slow(p, p === rp), js = JSON.stringify(s); if (js !== cl.S[i]) { cl.S[i] = js; S[i] = s; ns++; } }); if (ns) m.S = S;
    const TM = {}; let nt = 0; c.TM.forEach((t, i) => { if (!t) return; if (c.TMs[i] !== cl.TM[i]) { cl.TM[i] = c.TMs[i]; TM[i] = t; nt++; } }); if (nt) m.TM = TM;
    if (full || c.Gch) m.G = c.G;
    m.R = c.R; m.E = c.E; m.X = c.X; m.C = c.C;
    // đồ rơi: chỉ phần thêm / đổi / mất (thường đứng yên ở máy phát) · ở xa > 64 khối coi như không có
    const D = [], Dr = [], seen = new Set();
    c.D.forEach((d, k) => { if (near && Math.abs(d[2] / 100 - rp.x) + Math.abs(d[4] / 100 - rp.z) > 90) return; seen.add(d[0]); if (cl.D.get(d[0]) !== c.Ds[k]) { cl.D.set(d[0], c.Ds[k]); D.push(d); } });
    for (const id of cl.D.keys()) if (!seen.has(id)) { cl.D.delete(id); Dr.push(id); }
    if (full) m.D = D; else { if (D.length) m.D = D; if (Dr.length) m.Dr = Dr; }
    if (c.B) m.B = c.B;
    if (c.RU && (full || c.RUs !== cl.RU)) { cl.RU = c.RUs; m.RU = c.RU; }
    if (c.V) m.V = c.V;
    return m;
  }
  // [w42] tách 2 luồng khi có kênh nhanh (nối thẳng): f = 'sf' (vị trí đầy đủ, trạng thái riêng, đạn – gói mất thì gói sau thay, không
  // chặn đầu hàng), r = 's' tin cậy (khối đổi, hiệu ứng, túi đồ, đội, đồ rơi – phần đổi; null nếu không có gì, 1 lần/0,5 s vẫn gửi)
  snapshotSplit(rp, key = rp) {
    const g = this.g, c = this._c || this.beginSnap(), cl = this.client(key), ri = rp ? this.idx.get(rp) : -1, near = rp && rp.alive && !rp.elim;
    const f = { t: 'sf', T: c.T, P: c.F.map((x, i) => { if (near && i !== ri && (this.round + i) % 2) { const q = g.players[i]; if (q && Math.hypot(q.x - rp.x, q.z - rp.z) > NEAR) return -1; } return x; }), R: c.R, E: c.E, X: c.X, C: c.C };
    if (rp && rp.netCtl && ri >= 0) f.Q = { [ri]: this.priv(rp) };
    const m = this.snapshotFor(rp, key); delete m.P; delete m.Q; delete m.R; delete m.E; delete m.X; delete m.C; if (rp && rp.netCtl) m.a = rp.ack;
    cl.P = []; // (P không đi luồng này)
    const busy = m.full || m.S || m.TM || m.G || m.D || m.Dr || m.B || m.RU || m.V;
    if (!busy && this.round % 10) { cl.n--; return { f, r: null }; }
    return { f, r: m };
  }
  // ảnh chụp đầy đủ chung (mọi khách cùng nhận – kiểu cũ, dùng cho kiểm thử / máy chưa rõ)
  snapshot(full) {
    const g = this.g, c = this.beginSnap();
    const m = { t: 's', n: ++this.n, T: c.T, ph: c.ph, sd: c.sd, ov: c.ov, w: c.w };
    if (full) { this.slowSig = []; this.teamSig = []; m.full = 1; }
    m.P = c.F;
    const Q = {}; let q = 0; g.players.forEach((p, i) => { if (p.netCtl) { Q[i] = this.priv(p); q++; } }); if (q) m.Q = Q;
    const S = {}; let ns = 0; g.players.forEach((p, i) => { const s = this.slow(p), js = JSON.stringify(s); if (js !== this.slowSig[i]) { this.slowSig[i] = js; S[i] = s; ns++; } }); if (ns) m.S = S;
    const TM = {}; let nt = 0; c.TM.forEach((t, i) => { if (!t) return; if (c.TMs[i] !== this.teamSig[i]) { this.teamSig[i] = c.TMs[i]; TM[i] = t; nt++; } }); if (nt) m.TM = TM;
    m.G = c.G; m.R = c.R; m.E = c.E; m.D = c.D; m.X = c.X; m.C = c.C;
    if (c.B) m.B = c.B;
    if (c.RU && (full || c.RUs !== this.ruSig)) { this.ruSig = c.RUs; m.RU = c.RU; }
    if (c.V) m.V = c.V;
    this.endSnap();
    return m;
  }
  // toàn bộ ô đã đổi so với bản đồ gốc (máy vừa nối lại), chia gói ≤ ~12 KB
  worldChunks(max = 900) {
    const w = this.g.world, out = []; let cur = [];
    for (const i of this.changed.keys()) { cur.push(i, w.d[i], w.placed[i]); if (cur.length >= max * 3) { out.push(cur); cur = []; } }
    if (cur.length || !out.length) out.push(cur);
    return out;
  }
}

// ================= MÁY KHÁCH =================
const NOFX = new Proxy({}, { get: () => () => {} });
function me2inv(p, inv) { p.inv = inv.map((s) => (s ? { id: s.id, n: s.n, uses: s.uses, out: s.out } : null)); }
export const PRED_SLACK = 6;   // [w42] khối đặt/phá dự đoán: chủ phòng đã chạy quá nhịp đó 6 nhịp mà không xác nhận → trả lại ngay (không chờ hết giờ)
export const RED_N = 8;        // [w42] kênh nhanh: mỗi gói điều khiển kèm 8 nhịp gần nhất (mất 3 gói liền vẫn đủ)
export const EXTRA = 0.3;      // [w42] người khác: ảnh chụp tới muộn → đi tiếp theo vận tốc tối đa 0,3 s (không đứng hình), rồi trượt mềm về
const RANGED = new Set(['bow', 'xbow', 'throw', 'wand', 'hook']);
export class ClientSync {
  constructor(game, me, fx, onCustom) {
    this.g = game; this.me = me; this.meP = game.players[me]; this.fx = fx; this.onCustom = onCustom || (() => {});
    this.seq = 0; this.pend = []; this.out = []; this.buf = game.players.map(() => []); this.off = null; this.lastT = 0; this.ack = 0;
    this.interp = INTERP; this.late = []; // [w39] độ trễ vẽ người khác tự chỉnh theo độ giật (đi qua máy chủ: ảnh về theo đợt)
    this.projM = new Map(); this.entM = new Map(); this.dropM = new Map(); this.tntM = new Map(); this.cloudM = new Map();
    this.pred = new Map(); this.vo = [0, 0, 0]; this.snaps = 0; this.err = 0; this.corr = 0; this.inv = null; this.din = {};
    // [w42] ảnh chụp chỉ gửi phần đổi: mốc từng người, số thứ tự ảnh (lỡ ảnh → xin ảnh đầy đủ)
    this.bP = []; this.lastN = null; this.wantFull = false; this.cons = []; this.mine = null; this.brk = new Map();
    this.vr = game.players.map(() => [0, 0, 0]); this.exPrev = []; this.lastL = []; this.shown = [];
    this.stat = { place: 0, conf: 0, roll: 0, brk: 0, gap: 0, ex: 0, corrSum: 0 };
    // máy khách không tự gây sát thương / hạ gục (chủ phòng quyết định)
    game.damage = () => 0; game.kill = () => {}; game.checkWin = () => {}; game.finish = () => {};
    const self = this;
    // đặt khối dự đoán: hiện ngay, trừ khối trong túi ngay; chủ phòng xác nhận (ảnh chụp có ô đó) hoặc trả lại
    game.placeBlock = function (p, slot, it, x, y, z) {
      const b = it.block === 'team' ? woolOf(p.team) : it.block; const w = this.world, i = w.idx(x, y, z);
      const old = self._old && self._old.get(i); self.mark(i, b, 1);
      if (old && old.nv === b) { w.d[i] = b; w.placed[i] = 1; } else w.set(x, y, z, b, 1); // chạy lại ra đúng khối cũ: không dựng lại hình
      self.cons.push([self.curS, slot.id]); if (!self.replaying) { self.stat.place++; p.swingT = 0.18; p.swingN++; }
      slot.n--; if (slot.n <= 0) p.inv[p.inv.indexOf(slot)] = null;
      this.fx.place(x, y, z, b, p); return true;
    };
  }
  // ghi ô dự đoán (giữ giá trị gốc của lần đầu, giá trị mới + nhịp của lần cuối)
  mark(i, nv, npl, brk) { const w = this.g.world; let o = this.pred.get(i); if (!o) { o = { v: w.d[i], pl: w.placed[i] }; this.pred.set(i, o); } o.s = this.curS || this.seq; o.brk = !!brk; o.t = this.now || 0; o.nv = nv; o.npl = nv ? npl : 0; }
  unpred(i, o) { const w = this.g.world, x = i % w.sx, z = ((i / w.sx) | 0) % w.sz, y = (i / (w.sx * w.sz)) | 0; this.pred.delete(i); w.set(x, y, z, o.v, o.pl); if (o.v === o.nv) this.stat.conf++; else this.stat.roll++; }
  // ---- mỗi nhịp 1/60 s: ghi điều khiển, tự đoán chuyển động ----
  tickInput(now, red) {
    const p = this.meP, c = p.ctl; this.now = now;
    const a = encInput(c, p.yaw, p.pitch, p.sel); c.clicks = 0; c.uses = 0; c.aim = null;
    const seq = ++this.seq; this.curS = seq; this.out.push(a); const e = { s: seq, a, dr: p.draw, b0: !!p.blocking }; this.pend.push(e); if (this.pend.length > 240) this.pend.shift();
    const d = decInput(a, this.din);
    if (p.alive) this.predict(p, d, false, e); else this.mine = null;
    p.mine = this.mine;
    let msg = null;
    // [glue] v = giờ chủ phòng (ms) của hình người khác đang vẽ trên máy mình → chủ phòng bù trễ đúng từng người
    if (this.out.length >= SEND_EVERY) { msg = { t: 'i', s: seq - this.out.length + 1, a: this.out };
      if (red) { const n = Math.min(this.pend.length, RED_N), P0 = this.pend.length - n; if (n > this.out.length) { msg.s = this.pend[P0].s; msg.a = this.pend.slice(P0).map((e) => e.a); } } /* [w42] kênh nhanh (gói mất không gửi lại): kèm lại các nhịp gần nhất */ if (this.off != null) msg.v = Math.round((this.rt != null ? this.rt + (now - this.rtAt) : now + this.off - this.interp) * 1000); this.out = []; }
    return msg;
  }
  // phần chuyển động của playerStep (không gây sát thương, không đánh) – replay = chạy lại khi khớp ảnh chụp.
  // [w42] đúng thứ tự playerStep của chủ phòng; bộ đếm chỉ của máy mình (đặt khối, vung tay, kéo cung) không bị trừ 2 lần khi chạy lại;
  // dây cung / khối đặt / cầu tự động của từng nhịp được ghi lại và phát lại đúng nhịp (thế giới lùi về lúc đó)
  predict(p, d, replay, e) {
    const g = this.g, c = p.ctl, dt = TICK;
    const yaw = p.yaw, pitch = p.pitch; p.yaw = d.yaw; p.pitch = d.pitch; // dùng đúng góc đã lượng tử hoá như chủ phòng
    quant(p);
    c.mx = d.mx; c.mz = d.mz; c.jump = d.jump; c.sneak = d.sneak; c.sprint = d.sprint; c.attack = d.attack; c.use = d.use; c.autoJump = d.autoJump; c.edge = d.edge;
    for (const k in p.eff) { p.eff[k] -= dt; if (p.eff[k] <= 0) delete p.eff[k]; }
    p.kbT -= dt; p.sprintLock -= dt; p.blockOff -= dt; p.placeCd -= dt; p.useBuf -= dt; p.placeAge += dt;
    if (!replay) { p.swingT -= dt; p.cd -= dt; }
    if (p.sprintLock > 0 && !(c.mz > 0.3)) p.sprintLock = 0;
    const it = g.heldItem(p);
    p.sneak = !!c.sneak; p.sprint = !!c.sprint && c.mz > 0.3 && !p.sneak && !p.eff.slow && !(p.sprintLock > 0) && !p.blocking; // (đỡ kiếm của nhịp trước – như chủ phòng)
    if (p.eff.frozen) { c.mx = 0; c.mz = 0; c.jump = false; c.attack = false; c.use = false; }
    p.shieldUp = it.kind === 'shield' && c.use && !p.eff.shieldOff; p.shWalk = it.walk || 0.6; p.blocking = canBlock(it) && !!c.use && !(p.blockOff > 0) && !p.eff.frozen; p.zoom = !!it.zoom && c.use;
    if (replay) p.draw = e.dr;
    else if (d.clicks && p.cd <= 0) { p.swingT = 0.25; p.swingN++; p.cd = 0.0625; /* [glue] = COMBAT.GAP (1/16 s) */ if (this.fx.sound) this.fx.sound('swing', p.x, p.y, p.z, p); } // vung tay ngay khi bấm; trúng hay không do chủ phòng quyết định
    if (p.dashT > 0 && p.dashDir) { p.dashT -= dt; p.vx = p.dashDir[0] * 21; p.vz = p.dashDir[1] * 21; if (p.vy < 0) p.vy = 0; if (p.dashT <= 0) { p.vx *= 0.35; p.vz *= 0.35; p.dashT = 0; } }
    g.physics(p, dt);
    if (replay) { const R = this._R; if (R) { const w = g.world; for (let k = 0; k < R.length; k += 2) { const o = R[k + 1]; if (o.brk && o.s === e.s) { w.d[R[k]] = o.nv; w.placed[R[k]] = o.npl; } } } } // khối phá dự đoán: đúng nhịp
    else {
      // cung: kéo dây SAU di chuyển (chủ phòng tính lực bắn) – như playerStep
      if (it.kind === 'bow') { const hold = c.attack || c.use; if (hold && g.hasAmmo(p)) p.draw = Math.min(1, p.draw + dt / COMBAT.BOW_T); else if (!hold) p.draw = 0; } else if (!RANGED.has(it.kind)) p.draw = 0;
      e.dr = p.draw;
    }
    // đặt khối ngay (dự đoán) – giống useHold của sim; [w39] SAU khi di chuyển, đúng thứ tự playerStep của chủ phòng
    if ((it.kind === 'block') && (c.use || d.uses || p.useBuf > 0) && !p.blocking) {
      if (d.uses) { p.useBuf = PLACE.BUF; p.aimDir = d.aim || null; }
      const want = p.useBuf > 0 ? p.placeAge >= PLACE.GAP : (c.use && p.placeCd <= 0.004);
      if (want) { const slot = g.held(p); if (slot && slot.n > 0 && g.placeFromLook(p, slot, it, p.useBuf > 0 ? p.aimDir : null)) { p.placeCd = p.useBuf > 0 ? PLACE.FIRST : PLACE.REPEAT; p.placeAge = 0; p.useBuf = 0; p.aimDir = null; } else if (p.useBuf <= 0) p.placeCd = 0.05; }
    }
    if (replay) { p.yaw = yaw; p.pitch = pitch; return; }
    // [w42] đào khối dự đoán: tiến độ chạy ngay trên máy mình, khối vỡ ngay khi đủ (giường: chờ chủ phòng)
    if (c.attack && !RANGED.has(it.kind)) this.mineStep(p, it, dt); else this.mine = null;
  }
  mineStep(p, it, dt) {
    const g = this.g, w = g.world;
    if (g.meleeTarget(p, g.reachOf(p, it), p.assist)) { this.mine = null; return; } // có người trong tầm: chủ phòng vung đánh thay vì đào
    const o = g.eye(p), d = g.look(p); const h = w.ray(o[0], o[1], o[2], d[0], d[1], d[2], REACH_B + (p.assist ? 0.4 : 0));
    if (!h || !g.breakable(p, h.x, h.y, h.z)) { this.mine = null; return; }
    let m = this.mine; if (!m || m.x !== h.x || m.y !== h.y || m.z !== h.z) m = this.mine = { x: h.x, y: h.y, z: h.z, prog: 0 };
    m.prog += dt / g.breakTime(p, h.b, it);
    if (m.prog >= 1) {
      if (h.b === B.BED) { m.prog = 1; return; }
      const i = w.idx(h.x, h.y, h.z); this.mark(i, 0, 0, true); w.set(h.x, h.y, h.z, 0); this.brk.set(i, this.now || 0); this.stat.brk++;
      if (this.fx.breakFx) this.fx.breakFx(h.x, h.y, h.z, h.b); this.mine = null;
    }
  }
  // ---- ảnh chụp từ chủ phòng ----
  apply(m, now) {
    const g = this.g, P = g.players; this.now = now; this.snaps++;
    // [w42] kênh nhanh (nối thẳng, không thứ tự / không gửi lại): 'sf' = vị trí, trạng thái riêng, đạn… (gói mới nhất thắng);
    // 's' tin cậy = khối đổi, hiệu ứng, túi đồ, đội… kèm a = nhịp của mình chủ phòng đã chạy lúc gửi (để xác nhận / trả khối đúng lúc)
    const fast = m.t === 'sf'; if (fast) this.split = true;
    if (!fast) {
      // [w42] ảnh chỉ có phần đổi: phải liền số với ảnh trước (lỡ ảnh → xin ảnh đầy đủ, tạm bỏ phần người chơi chưa có mốc)
      if (m.full || !m.dl) { this.wantFull = false; if (m.full) this.bP = []; }
      else if (this.lastN == null || m.n !== this.lastN + 1) { if (!this.wantFull) { this.stat.gap++; this.stat.gapAt = [this.lastN, m.n, this.snaps]; } this.wantFull = true; }
      if (m.n != null) this.lastN = m.n;
    }
    // đồng hồ: ước lượng giờ chủ phòng = now + off (ưu tiên gói tới sớm, trôi chậm khi trễ) – chỉ theo gói có vị trí người chơi
    const T = m.T / 100, o = T - now;
    if (m.P) {
    if (this.off != null) { this.late.push(Math.max(0, this.off - o)); if (this.late.length > 60) this.late.shift();
      if (this.late.length >= 8) { const a = this.late.slice().sort((x, y) => x - y), p = a[Math.floor((a.length - 1) * 0.9)]; const want = Math.min(1, Math.max(INTERP, p + 0.035)); this.interp = want > this.interp ? want : this.interp + (want - this.interp) * 0.05; } }
    if (this.off == null || o > this.off) this.off = o; else this.off += (o - this.off) * 0.04;
    g.time = T; this.lastT = T;
    }
    if (!fast) { if (m.ph != null) g.phase = m.ph; g.sudden = !!m.sd; if (m.ov && !g.over) { g.over = true; } if (m.w != null) g.winner = m.w; }
    if (m.RU && g.rs) g.rs.pub = m.RU; // [map] trạng thái luật chơi (điểm Chiếm đảo giữa…)
    const myQ = m.Q && m.Q[this.me];
    // ackR = nhịp của mình mà chủ phòng đã chạy, tính theo luồng tin cậy (khối đổi / túi đồ đi cùng luồng này)
    if (!fast) { const a = m.a != null ? m.a : myQ ? myQ[0] : null; if (a != null && a > (this.ackR || 0)) this.ackR = a; }
    const ack = fast ? (this.ackR || 0) : m.a != null ? m.a : myQ ? myQ[0] : this.ack;
    // ô thay đổi – ô mình dự đoán mà chủ phòng chưa chạy tới nhịp đó: giữ dự đoán, chỉ cập nhật giá trị gốc
    if (m.B) { const w = g.world, B = m.B; for (let k = 0; k < B.length; k += 5) { const i = w.idx(B[k], B[k + 1], B[k + 2]), pr = this.pred.get(i);
      if (pr && pr.s > ack) { pr.v = B[k + 3]; pr.pl = B[k + 4]; continue; }
      if (pr) { this.pred.delete(i); if (pr.nv === B[k + 3]) this.stat.conf++; }
      w.set(B[k], B[k + 1], B[k + 2], B[k + 3], B[k + 4]); } }
    // đội
    if (m.TM) for (const ti in m.TM) { const T2 = g.teams[ti], a = m.TM[ti]; if (!T2) continue; T2.bed = !!a[0]; T2.alive = !!a[1]; Object.assign(T2.upg, a[2]); T2.traps = a[3]; T2.domeT = a[4] / 10; T2.place = a[5]; T2.elimT = a[6] / 10; }
    // trạng thái chậm (điểm, túi đồ…)
    if (m.S) for (const i in m.S) { const p = P[i], s = m.S[i]; if (!p) continue; p.kills = s.k; p.finals = s.f; p.beds = s.b; p.deaths = s.d; p.armor = s.a; p.boots = s.bt | 0; p.absorb = s.ab / 10; p.maxHp = s.mh; if (s.nm) p.name = s.nm;
      if (s.r) p.res = s.r; if (s.inv) { const inv = s.inv.map((x) => (x ? { id: x[0], n: x[1], uses: x[2], out: !!x[3] } : null)); if (+i === this.me) this.inv = inv; else p.inv = inv; }
      if (s.ti) { p.tiers.pick = s.ti[0]; p.tiers.axe = s.ti[1]; p.hasShears = !!s.hs; } if (s.pl != null) { p.placed = s.pl; p.brokenB = s.bk; p.voids = s.vd; } }
    // túi đồ của mình: bản chủ phòng + trừ lại các khối đã đặt dự đoán mà chủ phòng chưa xử lý (số khối không nhảy lên/xuống)
    const me = this.meP; const prevAlive = me.alive;
    this.invFix();
    // người chơi
    if (m.P) m.P.forEach((e, i) => {
      const p = P[i]; if (!p || e === -1 || e == null) return;
      let f; if (Array.isArray(e)) f = e; else if (!this.bP[i]) return; else if (e === 0) f = this.bP[i]; else { f = this.bP[i].slice(); for (const j in e) f[j] = e[j]; }
      this.bP[i] = f; const fl = f[8];
      const wasAlive = p.alive; p.alive = !!(fl & 1); p.elim = !!(fl & 128); p.hp = f[9] / 10; p.hurtT = f[12] / 100; p.useCd = f[14] / 10;
      p.eff = f[16] ? Object.fromEntries(Object.entries(f[16]).map(([k, v]) => [k, v / 10])) : (p.eff && Object.keys(p.eff).length ? {} : p.eff);
      p.respawnT = f[17] / 10;
      if (i === this.me) { if (!p.alive || !wasAlive) { p.draw = 0; this.mine = null; } p.mine = this.mine; return; }
      p.mine = f[15] ? { x: f[15][0], y: f[15][1], z: f[15][2], prog: f[15][3] / 100 } : null;
      p.onGround = !!(fl & 2); p.sneak = !!(fl & 4); p.sprint = !!(fl & 8); p.blocking = !!(fl & 16); p.shieldUp = !!(fl & 32); p.zoom = !!(fl & 64);
      p.vx = f[5] / 10; p.vy = f[6] / 10; p.vz = f[7] / 10; p.swingN = f[10]; p.swingT = f[18] / 100; p.draw = f[13] / 100;
      const hid = iid(f[11]); if (!p.inv[0] || p.inv[0].id !== hid || p.sel !== 0) { p.inv[0] = { id: hid, n: 1, uses: 0 }; p.sel = 0; }
      const b = this.buf[i]; b.push([T, f[0] / 100, f[1] / 100, f[2] / 100, f[3] / 1000, f[4] / 1000]); if (b.length > 30) b.shift();
      if (!wasAlive && p.alive) { b.length = 0; b.push([T, f[0] / 100, f[1] / 100, f[2] / 100, f[3] / 1000, f[4] / 1000]); p.x = p.px = f[0] / 100; p.y = p.py = f[1] / 100; p.z = p.pz = f[2] / 100; const v = this.vr[i]; v[0] = v[1] = v[2] = 0; this.shown[i] = null; }
    });
    // khớp lại chính mình
    if (myQ) this.reconcile(myQ, prevAlive);
    else { const f = this.bP[this.me]; if (f && !me.alive) { me.x = f[0] / 100; me.y = f[1] / 100; me.z = f[2] / 100; me.px = me.x; me.py = me.y; me.pz = me.z; } }
    // máy phát
    if (m.G) m.G.forEach((a, k) => { const gn = g.gens[k]; if (!gn || !a) return; gn.t = a[0] / 10; gn.tier = a[1]; if (a[2]) gn.per = a[2]; });
    this.syncEnts(m);
    // hiệu ứng
    if (m.V) for (const e of m.V) {
      const k = e[0];
      if (k[0] === '_') { try { this.onCustom(k.slice(1), e.slice(1)); } catch (er) { if (typeof console !== 'undefined') console.error(er); } continue; }
      const f = this.fx[k]; if (!f) continue;
      const args = []; for (let j = 1; j < e.length; j++) args.push(decArg(e[j], P));
      if ((k === 'land' || k === 'step' || k === 'place') && (args[0] === me || args[4] === me)) continue; // mình tự phát (đã dự đoán)
      if (k === 'sound' && args[0] === 'swing' && args[4] === me) continue;
      if (k === 'breakFx' && this.brk.size) { const w = g.world, i = w.idx(args[0] | 0, args[1] | 0, args[2] | 0); if (this.brk.has(i)) { this.brk.delete(i); continue; } } // khối mình vừa phá (đã tự phát hiệu ứng)
      try { f(...args); } catch (er) { if (typeof console !== 'undefined') console.error(k, er); }
    }
    if (this.brk.size > 64) this.brk.clear();
  }
  // túi đồ của mình: bản chủ phòng (theo ackR) + trừ lại các khối đã đặt dự đoán mà chủ phòng chưa xử lý (số khối không nhảy lên/xuống)
  invFix() {
    if (!this.inv) return; const me = this.meP, ackR = this.ackR || 0; me2inv(me, this.inv);
    let k = 0; while (k < this.cons.length && this.cons[k][0] <= ackR) k++; if (k) this.cons.splice(0, k);
    for (const [, id] of this.cons) { let j = me.sel; if (!me.inv[j] || me.inv[j].id !== id) j = me.inv.findIndex((s) => s && s.id === id); if (j >= 0) { if (--me.inv[j].n <= 0) me.inv[j] = null; } }
  }
  reconcile(q, wasAlive) {
    const p = this.meP, g = this.g; const ack = q[0]; this.ack = ack;
    const ox = p.x, oy = p.y, oz = p.z;
    p.x = q[1] / 1e4; p.y = q[2] / 1e4; p.z = q[3] / 1e4; p.vx = q[4] / 1e4; p.vy = q[5] / 1e4; p.vz = q[6] / 1e4;
    p.kbT = q[7] / 1000; p.sprintLock = q[8] / 1000; p.fallFrom = q[9] === -99999 ? null : q[9] / 1e4; p.grapple = q[10] ? { x: q[10][0] / 1000, y: q[10][1] / 1000, z: q[10][2] / 1000, t: q[10][3] / 100 } : null;
    p.dashT = q[11] / 1000; p.dashDir = q[11] ? [q[12] / 1000, q[13] / 1000] : null; p.bridgeT = q[14] / 1000; p.padSafe = !!q[15]; p.onGround = !!q[16]; p.blockOff = q[17] / 100;
    if (q.length > 20) { p.placeCd = q[18] / 1000; p.placeAge = q[19] / 1000; p.useBuf = q[20] / 1000; } // nhịp đặt khối của chủ phòng (chạy lại quyết định đặt khối từ đây)
    // khối dự đoán chủ phòng đã chạy qua mà không có → trả lại ngay
    const ackR = this.split ? (this.ackR || 0) : ack; if (!this.split) this.ackR = ack;
    for (const [i, o] of this.pred) if (o.s + PRED_SLACK <= ackR) this.unpred(i, o);
    // bỏ các nhịp đã được xác nhận, chạy lại phần còn lại
    let k = 0; while (k < this.pend.length && this.pend[k].s <= ack) k++; if (k) this.pend.splice(0, k);
    if (p.alive && this.pend.length) {
      // [w42] thế giới lùi về lúc ack: khối mình đặt/phá sau ack tạm bỏ; chạy lại từ trạng thái chủ phòng – quyết định đặt khối tính lại từng nhịp
      // (túi đồ = bản chủ phòng, trừ dần khi đặt lại) → khối dự đoán luôn khớp nhịp chủ phòng sẽ đặt; khối phá dự đoán phát lại đúng nhịp
      const w = g.world, R = this._R || (this._R = []), old = this._old || (this._old = new Map()); R.length = 0; old.clear();
      for (const [i, o] of this.pred) if (o.s > ack) { R.push(i, o); w.d[i] = o.v; w.placed[i] = o.v ? o.pl : 0; if (!o.brk) { this.pred.delete(i); old.set(i, o); } }
      // túi đồ = bản chủ phòng (lúc ackR) trừ các khối mình đặt trong (ackR, ack]; các nhịp sau ack đặt lại khi chạy lại
      let k = 0; while (k < this.cons.length && this.cons[k][0] <= ack) k++; this.cons.length = k; this.invFix();
      const fx = g.fx, su = p.stepUp, dr = p.draw; g.fx = NOFX; const d = this.din2 || (this.din2 = {});
      const blk = p.blocking; p.blocking = this.pend[0].b0; this.replaying = true;
      for (const e of this.pend) { this.curS = e.s; this.predict(p, decInput(e.a, d), true, e); }
      this.replaying = false; this.curS = this.seq;
      for (let j = 0; j < R.length; j += 2) { const i = R[j], o = R[j + 1];
        if (o.brk) { w.d[i] = o.nv; w.placed[i] = o.npl; continue; }
        if (this.pred.has(i)) continue; // đặt lại đúng ô
        w.d[i] = o.nv; w.placed[i] = o.npl; const x = i % w.sx, z = ((i / w.sx) | 0) % w.sz, y = (i / (w.sx * w.sz)) | 0; w.set(x, y, z, o.v, o.pl); this.stat.moved = (this.stat.moved || 0) + 1; // nhịp chủ phòng không đặt ở đây
      }
      R.length = 0; old.clear(); g.fx = fx; p.stepUp = su; p.draw = dr; p.blocking = blk;
    }
    // sai lệch: nhỏ → trượt mềm (bù hình), lớn → nhảy thẳng (dịch chuyển, hồi sinh)
    const ex = ox - p.x, ey = oy - p.y, ez = oz - p.z, e = Math.hypot(ex, ey, ez); this.err = e;
    if (wasAlive && p.alive && e < 3) { if (e > 0.002) { this.vo[0] += ex; this.vo[1] += ey; this.vo[2] += ez; this.corr++; this.stat.corrSum += e; } }
    else { this.vo[0] = this.vo[1] = this.vo[2] = 0; p.px = p.x; p.py = p.y; p.pz = p.z; }
  }
  syncEnts(m) {
    const g = this.g, P = g.players;
    const sync = (list, map, mk, upd) => { const seen = new Set(); for (const a of list || []) { const id = Array.isArray(a) ? a[0] : a.i; seen.add(id); let o = map.get(id); if (!o) { o = mk(a); map.set(id, o); } upd(o, a); } for (const [id, o] of map) if (!seen.has(id)) { o.dead = true; map.delete(id); } return [...map.values()]; };
    if (m.R !== undefined) g.projs = sync(m.R, this.projM, (a) => ({ type: a.ty, t: 0 }), (s, a) => {
      s.type = a.ty; s.x = a.x / 100; s.y = a.y / 100; s.z = a.z / 100; s.vx = a.vx / 10; s.vy = a.vy / 10; s.vz = a.vz / 10; s.grav = a.g ? a.g / 10 : 0; s.mdl = a.m; s.team = a.tm || 0; s.owner = a.o != null ? P[a.o] : null;
      s.fuse = a.fu != null ? a.fu / 100 : null; s.stuck = !!a.st; s.ret = !!a.re; s.sc = a.sc; s.spin = a.sp; s.align = !!a.al; s.ar = a.ar || null; });
    if (m.E !== undefined) g.ents = sync(m.E, this.entM, (a) => ({ kind: a.k, x: a.x / 100, y: a.y / 100, z: a.z / 100, tx: 0, ty: 0, tz: 0, t: 0 }), (e, a) => {
      e.kind = a.k; e.web = !!a.w; e.tx = a.x / 100; e.ty = a.y / 100; e.tz = a.z / 100; if (!SMOOTH_ENT.has(e.kind)) { e.x = e.tx; e.y = e.ty; e.z = e.tz; } e.team = a.tm; e.yaw = a.yw != null ? a.yw / 100 : 0; e.pitch = a.pt != null ? a.pt / 100 : 0; e.fire = a.fi ? a.fi / 100 : 0; e.hurtT = a.h ? a.h / 100 : 0; e.life = a.l != null ? a.l / 10 : 99; e.hp = a.hp != null ? a.hp / 10 : 1; e.max = a.mx; e.st = a.s; e.vx = (a.vx || 0) / 10; e.vy = (a.vy || 0) / 10; e.vz = (a.vz || 0) / 10; });
    const mkD = (a) => ({ id: iid(a[1]), x: a[2] / 100, y: a[3] / 100, z: a[4] / 100, t: 1, vy: 0 }), upD = (d, a) => { d.id = iid(a[1]); d.tx = a[2] / 100; d.ty = a[3] / 100; d.tz = a[4] / 100; d.n = a[5]; d.spin = a[6] / 100; };
    if (m.dl) { // [w42] đồ rơi: chỉ phần thêm/đổi (D) và phần mất (Dr)
      let ch = false;
      for (const a of m.D || []) { let o = this.dropM.get(a[0]); if (!o) { o = mkD(a); this.dropM.set(a[0], o); ch = true; } upD(o, a); }
      for (const id of m.Dr || []) { const o = this.dropM.get(id); if (o) { o.dead = true; this.dropM.delete(id); ch = true; } }
      if (ch || g.drops.length !== this.dropM.size) g.drops = [...this.dropM.values()];
    } else if (m.D !== undefined) g.drops = sync(m.D, this.dropM, mkD, upD);
    if (m.X !== undefined) g.tnts = sync(m.X, this.tntM, (a) => ({ x: a[1] / 100, y: a[2] / 100, z: a[3] / 100 }), (t, a) => { t.x = a[1] / 100; t.y = a[2] / 100; t.z = a[3] / 100; t.fuse = a[4] / 100; t.team = a[5]; });
    if (m.C !== undefined) g.clouds = sync(m.C, this.cloudM, () => ({}), (c, a) => { c.x = a[1] / 100; c.y = a[2] / 100; c.z = a[3] / 100; c.r = a[4] / 100; c.t = a[5] / 100; c.max = a[6] / 100; c.team = a[7]; });
  }
  // ---- mỗi khung hình: nội suy người khác, ngoại suy đạn, hạ dần sai lệch ----
  frame(now, dt) {
    const g = this.g, P = g.players; this.now = now;
    // [w42] đồng hồ vẽ người khác: theo đích (now + off − interp) nhưng chỉ nhanh/chậm tối đa 30 % → đổi độ trễ vẽ / mốc giờ không làm hình nhảy
    const want = now + (this.off || 0) - this.interp; let rt = this.rt;
    if (rt == null || Math.abs(want - rt) > 0.6) rt = want; else { rt += dt; const e = want - rt, lim = 0.3 * dt; rt += e > lim ? lim : e < -lim ? -lim : e; }
    this.rt = rt; this.rtAt = now; const kv = Math.exp(-dt * 12);
    for (let i = 0; i < P.length; i++) {
      if (i === this.me) continue; const p = P[i], b = this.buf[i]; if (!b.length) continue;
      const L = b[b.length - 1]; let x, y, z, yw, pt, ex = false;
      if (rt >= L[0]) {
        // [w42] hết ảnh (tới muộn): đi tiếp theo vận tốc 2 ảnh cuối tối đa EXTRA giây thay vì đứng hình
        const A = b.length > 1 ? b[b.length - 2] : null, te = Math.min(rt - L[0], EXTRA);
        if (A && L[0] > A[0] && te > 0 && p.alive && L[0] - A[0] < 0.4) { const k = te / (L[0] - A[0]); x = L[1] + (L[1] - A[1]) * k; z = L[3] + (L[3] - A[3]) * k; y = p.onGround ? L[2] : L[2] + (L[2] - A[2]) * k; ex = true; this.stat.ex++; }
        else { x = L[1]; y = L[2]; z = L[3]; }
        yw = L[4]; pt = L[5];
      } else {
        let a = b[0], c = b[0];
        if (rt > b[0][0]) { let k = b.length - 1; while (k > 0 && b[k - 1][0] > rt) k--; a = b[Math.max(0, k - 1)]; c = b[k]; }
        let f = c[0] > a[0] ? (rt - a[0]) / (c[0] - a[0]) : 1; f = f < 0 ? 0 : f > 1 ? 1 : f;
        x = a[1] + (c[1] - a[1]) * f; y = a[2] + (c[2] - a[2]) * f; z = a[3] + (c[3] - a[3]) * f;
        let dy = c[4] - a[4]; if (dy > Math.PI) dy -= 6.2832; else if (dy < -Math.PI) dy += 6.2832; yw = a[4] + dy * f; pt = a[5] + (c[5] - a[5]) * f;
      }
      // vừa đi tiếp mà ảnh mới tới (hình đích nhảy): giữ chỗ đang vẽ, trượt mềm về đích (không giật)
      const v = this.vr[i], sh = this.shown[i];
      if (sh && this.exPrev[i] && this.lastL[i] !== L[0]) { const jx = sh[0] + sh[3] * dt - x, jy = sh[1] + sh[4] * dt - y, jz = sh[2] + sh[5] * dt - z; /* đi tiếp đúng vận tốc đang vẽ */ if (Math.abs(jx) + Math.abs(jy) + Math.abs(jz) < 3) { v[0] = jx; v[1] = jy; v[2] = jz; } else v[0] = v[1] = v[2] = 0; }
      else { v[0] *= kv; v[1] *= kv; v[2] *= kv; }
      this.exPrev[i] = ex; this.lastL[i] = L[0];
      p.x = x + v[0]; p.y = y + v[1]; p.z = z + v[2]; p.yaw = yw; p.pitch = pt;
      const S = this.shown[i] || (this.shown[i] = [p.x, p.y, p.z, 0, 0, 0]); if (dt > 0) { const cl = (u) => (u > 12 ? 12 : u < -12 ? -12 : u); S[3] = cl((p.x - S[0]) / dt); S[4] = cl((p.y - S[1]) / dt); S[5] = cl((p.z - S[2]) / dt); } S[0] = p.x; S[1] = p.y; S[2] = p.z;
      p.px = p.x; p.py = p.y; p.pz = p.z;
      // bước chân (đi trên mặt đất)
      const sp = Math.hypot(p.vx, p.vz); if (p.alive && p.onGround && sp > 0.5) { p.walkT += sp * dt; p.stepT = (p.stepT || 0) + sp * dt; if (p.stepT > 1.9) { p.stepT = 0; this.fx.step && this.fx.step(p, g.world.get(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z))); } } else p.walkT *= 0.9;
    }
    // hạ dần bù hình của mình (khớp mềm)
    const k = Math.exp(-dt * 10); this.vo[0] *= k; this.vo[1] *= k; this.vo[2] *= k;
    // đồng hồ trận chạy liên tục giữa 2 ảnh chụp
    if (this.off != null) { const est = now + this.off; if (est > g.time && est - g.time < 0.5) g.time = est; }
    for (const s of g.projs) { if (s.stuck) continue; s.t = (s.t || 0) + dt; s.vy -= (s.grav || 0) * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.fuse != null) s.fuse -= dt; if (s.type === 'fireball' && Math.random() < 0.5 && this.fx.trail) this.fx.trail(s); }
    for (const e of g.ents) { e.t += dt; if (SMOOTH_ENT.has(e.kind)) { const kk = 1 - Math.exp(-dt * 12); e.x += (e.tx - e.x) * kk; e.y += (e.ty - e.y) * kk; e.z += (e.tz - e.z) * kk; } if (e.fire > 0) e.fire -= dt; if (e.hurtT > 0) e.hurtT -= dt; }
    for (const d of g.drops) { const kk = 1 - Math.exp(-dt * 14); d.x += (d.tx - d.x) * kk; d.y += (d.ty - d.y) * kk; d.z += (d.tz - d.z) * kk; d.t += dt; }
    for (const t of g.tnts) t.fuse -= dt;
    for (const c of g.clouds) c.t -= dt;
    for (const gn of g.gens) if (gn.kind !== 'team' && gn.t > 0) gn.t = Math.max(0, gn.t - dt * (g.genRate || 1));
    // khối dự đoán lâu không có hồi âm (mất ảnh chụp riêng / đang chết) → trả lại
    if (this.pred.size) { for (const [i, o] of this.pred) if (now - o.t > 1.5 + 2 * this.interp) this.unpred(i, o); }
  }
  applyWorld(cells) { const w = this.g.world; for (let k = 0; k < cells.length; k += 3) { const i = cells[k], x = i % w.sx, z = ((i / w.sx) | 0) % w.sz, y = (i / (w.sx * w.sz)) | 0; this.pred.delete(i); w.set(x, y, z, cells[k + 1], cells[k + 2]); } }
}
