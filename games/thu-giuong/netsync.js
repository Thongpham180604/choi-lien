// Bed War – [online] đồng bộ trận giữa các máy (không đụng DOM → chạy được trong node để kiểm thử)
// Chủ phòng chạy mô phỏng (sim.js) và là nguồn sự thật. Máy khách:
//  · gửi điều khiển từng nhịp 1/60 s (đánh số seq, gộp 2 nhịp/gói ≈ 30 gói/giây);
//  · tự đoán trước chuyển động của chính mình (cùng hàm physics với chủ phòng) rồi khớp lại khi ảnh chụp tới
//    (lấy trạng thái chủ phòng tại seq đã xử lý + chạy lại các nhịp chưa được xác nhận) → đi/nhảy/bắc cầu không trễ;
//  · người khác vẽ trễ ~100 ms, nội suy giữa 2 ảnh chụp (20 ảnh/giây); đạn ngoại suy theo vận tốc;
//  · khối đặt/phá gửi dạng thay đổi (x,y,z,khối) – bản đồ gốc dựng lại từ hạt giống nên giống hệt;
//  · hiệu ứng (tiếng, hạt, thông báo, hạ gục, giường vỡ…) ghi lại ở chủ phòng rồi phát lại trên máy khách.
// Chủ phòng xử lý mỗi gói điều khiển của khách bằng đúng một bước playerStep → kết quả trùng với dự đoán của khách.
import { ITEMS, woolOf } from './data.js';
import { canBlock, PLACE } from './sim.js';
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

// ================= CHỦ PHÒNG =================
export class HostSync {
  constructor(game) {
    this.g = game; this.n = 0; this.tick = 0; this.ev = []; this.cells = new Set(); this.changed = new Map(); this.slowSig = []; this.teamSig = []; this.nid = 1;
    this.idx = new Map(); game.players.forEach((p, i) => this.idx.set(p, i));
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
  addRemote(p) { p.netCtl = true; p.netHuman = true; p.inq = []; p.ack = 0; p.tok = 3; p.lastIn = 0; p.idleT = 0; p.bot = null; }
  dropRemote(p) { p.netCtl = false; p.inq = []; }
  onInput(p, m) {
    if (!p || !p.netCtl || !Array.isArray(m.a)) return;
    if (typeof m.v === 'number' && isFinite(m.v)) p.lagComp = Math.max(0, Math.min(0.3, this.g.time - m.v / 1000)); // [glue] khách cũ không gửi v → mặc định 0,1 s
    let s = m.s | 0; if (s <= p.ack) { const skip = p.ack + 1 - s; if (skip >= m.a.length) return; s += skip; m.a = m.a.slice(skip); }
    for (const a of m.a) { if (p.inq.length > 90) p.inq.shift(); p.inq.push([s++, a]); }
  }
  // mỗi nhịp, TRƯỚC game.step: chạy các gói điều khiển đã nhận (tối đa trung bình 1 gói/nhịp, cho dồn tối đa 6)
  step() {
    const g = this.g; this.tick++;
    for (const p of g.players) {
      if (!p.netCtl) continue;
      p.tok = Math.min(6, p.tok + 1);
      let did = 0;
      while (p.inq.length && p.tok >= 1) {
        const [seq, a] = p.inq.shift(); p.tok--; did++;
        const d = decInput(a, p._din || (p._din = {})); applyInput(p, d); p.ack = seq;
        if (p.alive) { p.px = p.x; p.py = p.y; p.pz = p.z; g.playerStep(p, TICK); }
        else { p.ctl.clicks = 0; p.ctl.uses = 0; }
      }
      if (did) p.idleT = 0;
      else if (p.alive && (p.idleT += TICK) > 0.3) {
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
  slow(p) {
    const o = { k: p.kills, f: p.finals, b: p.beds, d: p.deaths, a: p.armor, bt: p.boots | 0, ab: r1(p.absorb || 0), mh: p.maxHp, nm: p.name };
    if (p.netHuman || p.human >= 0) { o.r = p.res.slice(); o.inv = p.inv.map((s) => (s ? [s.id, s.n, s.uses | 0, s.out ? 1 : 0] : 0)); o.ti = [p.tiers.pick, p.tiers.axe]; o.hs = p.hasShears ? 1 : 0; o.pl = p.placed; o.bk = p.brokenB; o.vd = p.voids || 0; }
    return o;
  }
  priv(p) {
    const gr = p.grapple ? [r3(p.grapple.x), r3(p.grapple.y), r3(p.grapple.z), r2(p.grapple.t)] : 0;
    return [p.ack, r4(p.x), r4(p.y), r4(p.z), r4(p.vx), r4(p.vy), r4(p.vz), r3(Math.max(0, p.kbT)), r3(Math.max(0, p.sprintLock)), p.fallFrom == null ? -99999 : r4(p.fallFrom), gr,
      r3(Math.max(0, p.dashT || 0)), p.dashDir ? r3(p.dashDir[0]) : 0, p.dashDir ? r3(p.dashDir[1]) : 0, r3(Math.max(0, p.bridgeT || 0)), p.padSafe ? 1 : 0, p.onGround ? 1 : 0, r2(Math.max(0, p.blockOff || 0))];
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
  snapshot(full) {
    const g = this.g, m = { t: 's', n: ++this.n, T: r2(g.time), ph: g.phase, sd: g.sudden ? 1 : 0, ov: g.over ? 1 : 0, w: g.winner };
    if (full) { this.slowSig = []; this.teamSig = []; m.full = 1; }
    m.P = g.players.map((p) => this.fast(p));
    const Q = {}; let q = 0; g.players.forEach((p, i) => { if (p.netCtl) { Q[i] = this.priv(p); q++; } }); if (q) m.Q = Q;
    const S = {}; let ns = 0; g.players.forEach((p, i) => { const s = this.slow(p), js = JSON.stringify(s); if (js !== this.slowSig[i]) { this.slowSig[i] = js; S[i] = s; ns++; } }); if (ns) m.S = S;
    const TM = {}; let nt = 0; g.teams.forEach((T, i) => { if (!T) return; const t = this.team(T), js = JSON.stringify(t); if (js !== this.teamSig[i]) { this.teamSig[i] = js; TM[i] = t; nt++; } }); if (nt) m.TM = TM;
    m.G = g.gens.map((gn) => (gn.kind === 'team' ? 0 : [r1(gn.t), gn.tier, gn.per || 0]));
    Object.assign(m, this.ents());
    if (this.cells.size) { const w = g.world, B = []; for (const i of this.cells) { const x = i % w.sx, z = ((i / w.sx) | 0) % w.sz, y = (i / (w.sx * w.sz)) | 0; B.push(x, y, z, w.d[i], w.placed[i]); } m.B = B; this.cells.clear(); }
    if (g.rs && g.rs.pub) { const pub = g.rs.pub, o = pub.sc ? { ...pub, sc: pub.sc.map((v) => Math.floor(v)) } : pub, js = JSON.stringify(o); if (full || js !== this.ruSig) { this.ruSig = js; m.RU = o; } } // [map]
    if (this.ev.length) { m.V = this.ev; this.ev = []; }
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
export class ClientSync {
  constructor(game, me, fx, onCustom) {
    this.g = game; this.me = me; this.meP = game.players[me]; this.fx = fx; this.onCustom = onCustom || (() => {});
    this.seq = 0; this.pend = []; this.out = []; this.buf = game.players.map(() => []); this.off = null; this.lastT = 0; this.ack = 0;
    this.interp = INTERP; this.late = []; // [w39] độ trễ vẽ người khác tự chỉnh theo độ giật (đi qua máy chủ: ảnh về theo đợt)
    this.projM = new Map(); this.entM = new Map(); this.dropM = new Map(); this.tntM = new Map(); this.cloudM = new Map();
    this.pred = new Map(); this.vo = [0, 0, 0]; this.snaps = 0; this.err = 0; this.corr = 0; this.inv = null; this.din = {};
    // máy khách không tự gây sát thương / hạ gục (chủ phòng quyết định)
    game.damage = () => 0; game.kill = () => {}; game.checkWin = () => {}; game.finish = () => {};
    const self = this;
    // đặt khối dự đoán: hiện ngay, chờ chủ phòng xác nhận (hết hạn thì trả lại)
    game.placeBlock = function (p, slot, it, x, y, z) {
      const b = it.block === 'team' ? woolOf(p.team) : it.block; const w = this.world, i = w.idx(x, y, z);
      if (!self.pred.has(i)) self.pred.set(i, { t: self.now || 0, v: w.d[i], pl: w.placed[i] });
      w.set(x, y, z, b, 1); slot.n--; if (slot.n <= 0) p.inv[p.inv.indexOf(slot)] = null;
      p.swingT = 0.18; p.swingN++; this.fx.place(x, y, z, b, p); return true;
    };
  }
  // ---- mỗi nhịp 1/60 s: ghi điều khiển, tự đoán chuyển động ----
  tickInput(now) {
    const p = this.meP, c = p.ctl; this.now = now;
    const a = encInput(c, p.yaw, p.pitch, p.sel); c.clicks = 0; c.uses = 0; c.aim = null;
    const seq = ++this.seq; this.out.push(a); this.pend.push([seq, a]); if (this.pend.length > 240) this.pend.shift();
    const d = decInput(a, this.din);
    if (p.alive) this.predict(p, d, false);
    let msg = null;
    // [glue] v = giờ chủ phòng (ms) của hình người khác đang vẽ trên máy mình → chủ phòng bù trễ đúng từng người
    if (this.out.length >= SEND_EVERY) { msg = { t: 'i', s: seq - this.out.length + 1, a: this.out }; if (this.off != null) msg.v = Math.round((now + this.off - this.interp) * 1000); this.out = []; }
    return msg;
  }
  // phần chuyển động của playerStep (không gây sát thương, không đánh) – replay = chạy lại khi khớp ảnh chụp
  predict(p, d, replay) {
    const g = this.g, c = p.ctl, dt = TICK;
    const yaw = p.yaw, pitch = p.pitch; p.yaw = d.yaw; p.pitch = d.pitch; // dùng đúng góc đã lượng tử hoá như chủ phòng
    c.mx = d.mx; c.mz = d.mz; c.jump = d.jump; c.sneak = d.sneak; c.sprint = d.sprint; c.attack = d.attack; c.use = d.use; c.autoJump = d.autoJump; c.edge = d.edge;
    for (const k in p.eff) { p.eff[k] -= dt; if (p.eff[k] <= 0) delete p.eff[k]; }
    p.kbT -= dt; p.sprintLock -= dt; p.blockOff -= dt; p.placeCd -= dt; p.useBuf -= dt; p.placeAge += dt; p.swingT -= dt; p.cd -= dt;
    if (p.sprintLock > 0 && !(c.mz > 0.3)) p.sprintLock = 0;
    const it = g.heldItem(p);
    p.sneak = !!c.sneak; p.shieldUp = it.kind === 'shield' && c.use && !p.eff.shieldOff; p.shWalk = it.walk || 0.6; p.blocking = canBlock(it) && !!c.use && !(p.blockOff > 0) && !p.eff.frozen; p.zoom = !!it.zoom && c.use;
    p.sprint = !!c.sprint && c.mz > 0.3 && !p.sneak && !p.eff.slow && !(p.sprintLock > 0) && !p.blocking;
    if (p.eff.frozen) { c.mx = 0; c.mz = 0; c.jump = false; }
    if (!replay) {
      // cung: kéo dây ngay trên máy mình (chủ phòng tự tính lực bắn)
      if (it.kind === 'bow') { if ((c.attack || c.use) && g.hasAmmo(p)) p.draw = Math.min(1, p.draw + dt); else p.draw = 0; } else p.draw = 0;
      // vung tay ngay khi bấm (cảm giác nhạy); trúng hay không do chủ phòng quyết định
      if (d.clicks && p.cd <= 0) { p.swingT = 0.25; p.swingN++; p.cd = 0.0625; /* [glue] = COMBAT.GAP (1/16 s) */ if (this.fx.sound) this.fx.sound('swing', p.x, p.y, p.z, p); }
    }
    if (p.dashT > 0 && p.dashDir) { p.dashT -= dt; p.vx = p.dashDir[0] * 21; p.vz = p.dashDir[1] * 21; if (p.vy < 0) p.vy = 0; if (p.dashT <= 0) { p.vx *= 0.35; p.vz *= 0.35; p.dashT = 0; } }
    g.physics(p, dt);
    // đặt khối ngay (dự đoán) – giống useHold của sim; [w39] SAU khi di chuyển, đúng thứ tự playerStep của chủ phòng (vật lý rồi mới
    // đặt khối) → lùi bắc cầu không lệch một nhịp (đỡ bị kéo giật vị trí khi khớp lại)
    if (!replay && (it.kind === 'block') && (c.use || d.uses || p.useBuf > 0) && !p.blocking) {
      if (d.uses) { p.useBuf = PLACE.BUF; p.aimDir = d.aim || null; }
      const want = p.useBuf > 0 ? p.placeAge >= PLACE.GAP : (c.use && p.placeCd <= 0.004);
      if (want) { const slot = g.held(p); if (slot && slot.n > 0 && g.placeFromLook(p, slot, it, p.useBuf > 0 ? p.aimDir : null)) { p.placeCd = p.useBuf > 0 ? PLACE.FIRST : PLACE.REPEAT; p.placeAge = 0; p.useBuf = 0; p.aimDir = null; } else if (p.useBuf <= 0) p.placeCd = 0.05; }
    }
    if (replay) { p.yaw = yaw; p.pitch = pitch; }
  }
  // ---- ảnh chụp từ chủ phòng ----
  apply(m, now) {
    const g = this.g, P = g.players; this.now = now; this.snaps++;
    // đồng hồ: ước lượng giờ chủ phòng = now + off (ưu tiên gói tới sớm, trôi chậm khi trễ)
    const T = m.T / 100, o = T - now;
    if (this.off != null) { this.late.push(Math.max(0, this.off - o)); if (this.late.length > 60) this.late.shift();
      if (this.late.length >= 8) { const a = this.late.slice().sort((x, y) => x - y), p = a[Math.floor((a.length - 1) * 0.9)]; const want = Math.min(1, Math.max(INTERP, p + 0.035)); this.interp = want > this.interp ? want : this.interp + (want - this.interp) * 0.05; } }
    if (this.off == null || o > this.off) this.off = o; else this.off += (o - this.off) * 0.04;
    g.time = T; g.phase = m.ph; g.sudden = !!m.sd; this.lastT = T;
    if (m.ov && !g.over) { g.over = true; } g.winner = m.w;
    if (m.RU && g.rs) g.rs.pub = m.RU; // [map] trạng thái luật chơi (điểm Chiếm đảo giữa…)
    // ô thay đổi
    if (m.B) { const w = g.world, B = m.B; for (let k = 0; k < B.length; k += 5) { const i = w.idx(B[k], B[k + 1], B[k + 2]); this.pred.delete(i); w.set(B[k], B[k + 1], B[k + 2], B[k + 3], B[k + 4]); } }
    // đội
    if (m.TM) for (const ti in m.TM) { const T2 = g.teams[ti], a = m.TM[ti]; if (!T2) continue; T2.bed = !!a[0]; T2.alive = !!a[1]; Object.assign(T2.upg, a[2]); T2.traps = a[3]; T2.domeT = a[4] / 10; T2.place = a[5]; T2.elimT = a[6] / 10; }
    // trạng thái chậm (điểm, túi đồ…)
    if (m.S) for (const i in m.S) { const p = P[i], s = m.S[i]; if (!p) continue; p.kills = s.k; p.finals = s.f; p.beds = s.b; p.deaths = s.d; p.armor = s.a; p.boots = s.bt | 0; p.absorb = s.ab / 10; p.maxHp = s.mh; if (s.nm) p.name = s.nm;
      if (s.r) p.res = s.r; if (s.inv) { const inv = s.inv.map((x) => (x ? { id: x[0], n: x[1], uses: x[2], out: !!x[3] } : null)); if (+i === this.me) this.inv = inv; else p.inv = inv; }
      if (s.ti) { p.tiers.pick = s.ti[0]; p.tiers.axe = s.ti[1]; p.hasShears = !!s.hs; } if (s.pl != null) { p.placed = s.pl; p.brokenB = s.bk; p.voids = s.vd; } }
    // túi đồ của mình: luôn trả về bản chủ phòng (bỏ phần trừ dự đoán)
    const me = this.meP; const prevAlive = me.alive; if (this.inv) me.inv = this.inv.map((s) => (s ? { id: s.id, n: s.n, uses: s.uses, out: s.out } : null));
    // người chơi
    m.P.forEach((f, i) => {
      const p = P[i]; if (!p) return; const fl = f[8];
      const wasAlive = p.alive; p.alive = !!(fl & 1); p.elim = !!(fl & 128); p.hp = f[9] / 10; p.hurtT = f[12] / 100; p.useCd = f[14] / 10;
      p.eff = f[16] ? Object.fromEntries(Object.entries(f[16]).map(([k, v]) => [k, v / 10])) : (p.eff && Object.keys(p.eff).length ? {} : p.eff);
      p.respawnT = f[17] / 10;
      p.mine = f[15] ? { x: f[15][0], y: f[15][1], z: f[15][2], prog: f[15][3] / 100 } : null;
      if (i === this.me) { if (!p.alive || !wasAlive) { p.draw = 0; } return; }
      p.onGround = !!(fl & 2); p.sneak = !!(fl & 4); p.sprint = !!(fl & 8); p.blocking = !!(fl & 16); p.shieldUp = !!(fl & 32); p.zoom = !!(fl & 64);
      p.vx = f[5] / 10; p.vy = f[6] / 10; p.vz = f[7] / 10; p.swingN = f[10]; p.swingT = f[18] / 100; p.draw = f[13] / 100;
      const hid = iid(f[11]); if (!p.inv[0] || p.inv[0].id !== hid || p.sel !== 0) { p.inv[0] = { id: hid, n: 1, uses: 0 }; p.sel = 0; }
      const b = this.buf[i]; b.push([T, f[0] / 100, f[1] / 100, f[2] / 100, f[3] / 1000, f[4] / 1000]); if (b.length > 30) b.shift();
      if (!wasAlive && p.alive) { b.length = 0; b.push([T, f[0] / 100, f[1] / 100, f[2] / 100, f[3] / 1000, f[4] / 1000]); p.x = p.px = f[0] / 100; p.y = p.py = f[1] / 100; p.z = p.pz = f[2] / 100; }
    });
    // khớp lại chính mình
    if (m.Q && m.Q[this.me]) this.reconcile(m.Q[this.me], prevAlive);
    else if (m.P[this.me]) { const f = m.P[this.me]; if (!me.alive) { me.x = f[0] / 100; me.y = f[1] / 100; me.z = f[2] / 100; me.px = me.x; me.py = me.y; me.pz = me.z; } }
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
      try { f(...args); } catch (er) { if (typeof console !== 'undefined') console.error(k, er); }
    }
  }
  reconcile(q, wasAlive) {
    const p = this.meP; const ack = q[0]; this.ack = ack;
    const ox = p.x, oy = p.y, oz = p.z;
    p.x = q[1] / 1e4; p.y = q[2] / 1e4; p.z = q[3] / 1e4; p.vx = q[4] / 1e4; p.vy = q[5] / 1e4; p.vz = q[6] / 1e4;
    p.kbT = q[7] / 1000; p.sprintLock = q[8] / 1000; p.fallFrom = q[9] === -99999 ? null : q[9] / 1e4; p.grapple = q[10] ? { x: q[10][0] / 1000, y: q[10][1] / 1000, z: q[10][2] / 1000, t: q[10][3] / 100 } : null;
    p.dashT = q[11] / 1000; p.dashDir = q[11] ? [q[12] / 1000, q[13] / 1000] : null; p.bridgeT = q[14] / 1000; p.padSafe = !!q[15]; p.onGround = !!q[16]; p.blockOff = q[17] / 100;
    // bỏ các nhịp đã được xác nhận, chạy lại phần còn lại
    let k = 0; while (k < this.pend.length && this.pend[k][0] <= ack) k++; if (k) this.pend.splice(0, k);
    if (p.alive) {
      const fx = this.g.fx, su = p.stepUp; this.g.fx = NOFX; const d = this.din2 || (this.din2 = {});
      for (const [, a] of this.pend) this.predict(p, decInput(a, d), true);
      this.g.fx = fx; p.stepUp = su;
    }
    // sai lệch: nhỏ → trượt mềm (bù hình), lớn → nhảy thẳng (dịch chuyển, hồi sinh)
    const ex = ox - p.x, ey = oy - p.y, ez = oz - p.z, e = Math.hypot(ex, ey, ez); this.err = e;
    if (wasAlive && p.alive && e < 3) { if (e > 0.002) { this.vo[0] += ex; this.vo[1] += ey; this.vo[2] += ez; this.corr++; } }
    else { this.vo[0] = this.vo[1] = this.vo[2] = 0; p.px = p.x; p.py = p.y; p.pz = p.z; }
  }
  syncEnts(m) {
    const g = this.g, P = g.players;
    const sync = (list, map, mk, upd) => { const seen = new Set(); for (const a of list || []) { const id = Array.isArray(a) ? a[0] : a.i; seen.add(id); let o = map.get(id); if (!o) { o = mk(a); map.set(id, o); } upd(o, a); } for (const [id, o] of map) if (!seen.has(id)) { o.dead = true; map.delete(id); } return [...map.values()]; };
    g.projs = sync(m.R, this.projM, (a) => ({ type: a.ty, t: 0 }), (s, a) => {
      s.type = a.ty; s.x = a.x / 100; s.y = a.y / 100; s.z = a.z / 100; s.vx = a.vx / 10; s.vy = a.vy / 10; s.vz = a.vz / 10; s.grav = a.g ? a.g / 10 : 0; s.mdl = a.m; s.team = a.tm || 0; s.owner = a.o != null ? P[a.o] : null;
      s.fuse = a.fu != null ? a.fu / 100 : null; s.stuck = !!a.st; s.ret = !!a.re; s.sc = a.sc; s.spin = a.sp; s.align = !!a.al; s.ar = a.ar || null; });
    g.ents = sync(m.E, this.entM, (a) => ({ kind: a.k, x: a.x / 100, y: a.y / 100, z: a.z / 100, tx: 0, ty: 0, tz: 0, t: 0 }), (e, a) => {
      e.kind = a.k; e.web = !!a.w; e.tx = a.x / 100; e.ty = a.y / 100; e.tz = a.z / 100; if (!SMOOTH_ENT.has(e.kind)) { e.x = e.tx; e.y = e.ty; e.z = e.tz; } e.team = a.tm; e.yaw = a.yw != null ? a.yw / 100 : 0; e.pitch = a.pt != null ? a.pt / 100 : 0; e.fire = a.fi ? a.fi / 100 : 0; e.hurtT = a.h ? a.h / 100 : 0; e.life = a.l != null ? a.l / 10 : 99; e.hp = a.hp != null ? a.hp / 10 : 1; e.max = a.mx; e.st = a.s; e.vx = (a.vx || 0) / 10; e.vy = (a.vy || 0) / 10; e.vz = (a.vz || 0) / 10; });
    g.drops = sync(m.D, this.dropM, (a) => ({ id: iid(a[1]), x: a[2] / 100, y: a[3] / 100, z: a[4] / 100, t: 1, vy: 0 }), (d, a) => { d.id = iid(a[1]); d.tx = a[2] / 100; d.ty = a[3] / 100; d.tz = a[4] / 100; d.n = a[5]; d.spin = a[6] / 100; });
    g.tnts = sync(m.X, this.tntM, (a) => ({ x: a[1] / 100, y: a[2] / 100, z: a[3] / 100 }), (t, a) => { t.x = a[1] / 100; t.y = a[2] / 100; t.z = a[3] / 100; t.fuse = a[4] / 100; t.team = a[5]; });
    g.clouds = sync(m.C, this.cloudM, () => ({}), (c, a) => { c.x = a[1] / 100; c.y = a[2] / 100; c.z = a[3] / 100; c.r = a[4] / 100; c.t = a[5] / 100; c.max = a[6] / 100; c.team = a[7]; });
  }
  // ---- mỗi khung hình: nội suy người khác, ngoại suy đạn, hạ dần sai lệch ----
  frame(now, dt) {
    const g = this.g, P = g.players; this.now = now;
    const rt = now + (this.off || 0) - this.interp;
    for (let i = 0; i < P.length; i++) {
      if (i === this.me) continue; const p = P[i], b = this.buf[i]; if (!b.length) continue;
      let a = b[0], c = b[0];
      if (rt <= b[0][0]) { a = c = b[0]; }
      else { let k = b.length - 1; while (k > 0 && b[k - 1][0] > rt) k--; a = b[Math.max(0, k - 1)]; c = b[k]; if (b[b.length - 1][0] < rt) { a = c = b[b.length - 1]; } }
      let f = c[0] > a[0] ? (rt - a[0]) / (c[0] - a[0]) : 1; f = f < 0 ? 0 : f > 1 ? 1 : f;
      p.x = a[1] + (c[1] - a[1]) * f; p.y = a[2] + (c[2] - a[2]) * f; p.z = a[3] + (c[3] - a[3]) * f;
      let dy = c[4] - a[4]; if (dy > Math.PI) dy -= 6.2832; else if (dy < -Math.PI) dy += 6.2832; p.yaw = a[4] + dy * f; p.pitch = a[5] + (c[5] - a[5]) * f;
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
    // khối dự đoán không được xác nhận → trả lại
    if (this.pred.size) { const w = g.world; for (const [i, o] of this.pred) if (now - o.t > 1.2 + 2 * this.interp) { this.pred.delete(i); const x = i % w.sx, z = ((i / w.sx) | 0) % w.sz, y = (i / (w.sx * w.sz)) | 0; w.set(x, y, z, o.v, o.pl); } }
  }
  applyWorld(cells) { const w = this.g.world; for (let k = 0; k < cells.length; k += 3) { const i = cells[k], x = i % w.sx, z = ((i / w.sx) | 0) % w.sz, y = (i / (w.sx * w.sz)) | 0; this.pred.delete(i); w.set(x, y, z, cells[k + 1], cells[k + 2]); } }
}
