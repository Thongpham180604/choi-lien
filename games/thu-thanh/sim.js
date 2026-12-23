// Mô phỏng trận Thủ Thành – thuần JS (không DOM), chạy được trong Node để kiểm thử.
// Quái/đạn/lính tái sử dụng từ kho (pool); lưới không gian 1 ô để tìm mục tiêu nhanh.
import { TOWERS, ENEMIES, MAPS, MW, MH, DIFFS, HEROES, POWERS } from './data.js';
import { makeWave, hpMul, preview, rng32 } from './waves.js';
import { NOMODS } from './meta.js';

export const NEXT_DELAY = 20;
const GX0 = -3, GY0 = -3, GW = MW + 6, GH = MH + 6;

// ---------- đường đi ----------
export function buildPath(pts) {
  const seg = []; let L = 0;
  for (let i = 0; i < pts.length - 1; i++) { const [x, y] = pts[i], [x2, y2] = pts[i + 1], l = Math.hypot(x2 - x, y2 - y); seg.push({ x, y, dx: (x2 - x) / l, dy: (y2 - y) / l, l, d0: L }); L += l; }
  return { pts, seg, len: L };
}
export function pathPos(P, d, o) {
  const S = P.seg; let i = 0; if (d <= 0) i = 0; else { while (i < S.length - 1 && d > S[i].d0 + S[i].l) i++; }
  const s = S[i], k = Math.max(0, Math.min(s.l, d - s.d0));
  o.x = s.x + s.dx * k; o.y = s.y + s.dy * k; o.dx = s.dx; o.dy = s.dy; return o;
}
// ---------- bố cục bản đồ: ô đường, ô bị cây/đá chặn (dùng chung cho vẽ) ----------
const layoutCache = new Map();
export function layout(mapIdx) {
  if (layoutCache.has(mapIdx)) return layoutCache.get(mapIdx);
  const M = MAPS[mapIdx], paths = M.paths.map(buildPath), r = rng32(mapIdx * 31 + 5);
  const distTo = (x, y) => { let best = 99; for (const P of paths) for (const s of P.seg) { const px = x - s.x, py = y - s.y, k = Math.max(0, Math.min(s.l, px * s.dx + py * s.dy)), qx = s.x + s.dx * k - x, qy = s.y + s.dy * k - y; best = Math.min(best, Math.hypot(qx, qy)); } return best; };
  const dist = new Float32Array(MW * MH), road = new Uint8Array(MW * MH), blocked = new Uint8Array(MW * MH), decor = [];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const d = distTo(x + 0.5, y + 0.5); dist[y * MW + x] = d; if (d < 0.55) road[y * MW + x] = 1; }
  // thành ở cuối đường: chặn ô cuối trong màn
  const ex = paths[0].pts[paths[0].pts.length - 1], ec = [Math.max(0, Math.min(MW - 1, Math.floor(ex[0]))), Math.max(0, Math.min(MH - 1, Math.floor(ex[1])))];
  const castle = { x: ec[0] + 0.5, y: ec[1] + 0.5 };
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const i = y * MW + x; if (road[i]) continue;
    if (Math.abs(x + 0.5 - castle.x) < 1.1 && Math.abs(y + 0.5 - castle.y) < 1.1) { blocked[i] = 2; continue; }
    const d = dist[i], q = r();
    if ((d >= 1.6 && q < 0.2) || (d >= 1.1 && q < 0.04)) { blocked[i] = 1; decor.push({ x: x + 0.5 + (r() - 0.5) * 0.3, y: y + 0.5 + (r() - 0.5) * 0.3, k: Math.floor(r() * 4), s: 0.8 + r() * 0.35, big: true }); }
  }
  const L = { paths, dist, road, blocked, decor, castle, spawns: paths.map((P) => P.pts[0]) };
  layoutCache.set(mapIdx, L); return L;
}

// ---------- sát thương ----------
// kháng thực tế: giáp vật lý/phép bị ăn mòn (shred) và xuyên giáp (pierce)
export function mitigate(e, amt, dt, pierce = 0) {
  if (dt === 't') return amt;
  let r = e.D.res[dt] || 0;
  if (r > 0 && (dt === 'p' || dt === 'm')) r *= (1 - (e.shredT > 0 ? e.shred : 0));
  if (r > 0 && dt === 'p') r *= (1 - pierce);
  let v = amt * (1 - Math.min(1, r));
  if (e.frozen && e.stunT > 0) v *= 1.3;
  return v;
}
export function towerStats(t) {
  const D = TOWERS[t.k], s = t.lv <= 3 ? D.lv[t.lv - 1] : D.br[t.br].lv[t.lv - 4];
  return { dt: D.dt, air: D.air, ...s };
}
export const TIERK = [1, 1.12, 1.25, 1.3, 1.36];
export const branchOf = (t) => (t.lv > 3 ? TOWERS[t.k].br[t.br] : null);

export class Game {
  constructor(o = {}) {
    this.mapIdx = o.map || 0; this.map = MAPS[this.mapIdx]; this.diff = o.diff == null ? 1 : o.diff; this.endless = !!o.endless;
    this.mods = o.mods || NOMODS; this.rnd = o.rng || Math.random; this.L = layout(this.mapIdx); this.D = DIFFS[this.diff];
    this.N = this.endless ? Infinity : this.map.waves;
    this.gold = this.map.gold + this.D.gold + this.mods.startGold; this.lives = this.maxLives = this.D.lives + this.mods.lives;
    this.wave = 0; this.cur = null; this.si = 0; this.wt = 0; this.next = -1; this.state = 'ready'; this.time = 0;
    this.towers = []; this.foes = []; this.shots = []; this.units = []; this.zones = []; this.fx = [];
    this.freeF = []; this.freeS = []; this.uid = 1;
    this.stats = { kills: 0, boss: 0, earned: 0, leaked: 0, early: 0, built: 0, maxed: 0, branch: 0, spent: 0 };
    this.cells = []; for (let i = 0; i < GW * GH; i++) this.cells.push([]);
    this.buffs = new Float32Array(MW * MH); this.goldB = new Float32Array(MW * MH);
    this.pw = { meteor: { cd: 0, max: POWERS.meteor.cd * this.mods.meteorCd }, reinf: { cd: 0, max: POWERS.reinf.cd } };
    this.tmp = { x: 0, y: 0, dx: 0, dy: 0 }; this.cand = [];
    const H = HEROES.find((h) => h.id === o.hero) || (o.hero === null ? null : HEROES[0]);
    this.hero = null;
    if (H) {
      const P = this.L.paths[0], p = pathPos(P, P.len * 0.62, { x: 0, y: 0 }), k = this.mods.hero;
      this.hero = this.addUnit({ kind: 'hero', H, hp: H.hp * k, dmg: H.dmg * k, rate: H.rate, armor: H.armor, dt: H.dt, x: p.x, y: p.y, hx: p.x, hy: p.y, sp: H.sp, r: H.ranged ? H.rng : 1.2, ranged: !!H.ranged, rng: H.rng });
      this.hero.lvl = 1; this.hero.xp = 0; this.pw.skill = { cd: 0, max: H.sk.cd };
    }
    this.wavePlan = (w) => makeWave(this.mapIdx, w, this.diff, this.endless);
  }
  // ---------- tiện ích ----------
  emit(type, o) { o.type = type; this.fx.push(o); return o; }
  tileFree(cx, cy) { if (cx < 0 || cy < 0 || cx >= MW || cy >= MH) return false; const i = cy * MW + cx; return !this.L.road[i] && !this.L.blocked[i] && !this.towerAt(cx, cy); }
  towerAt(cx, cy) { for (const t of this.towers) if (t.cx === cx && t.cy === cy) return t; return null; }
  cost(k) { return Math.round(TOWERS[k].lv[0].cost * this.mods.cost); }
  upCost(t) { if (t.lv >= 5) return 0; if (t.lv < 3) return Math.round(TOWERS[t.k].lv[t.lv].cost * this.mods.cost); return t.lv === 3 ? null : Math.round(TOWERS[t.k].br[t.br].lv[1].cost * this.mods.cost); }
  brCost(t, b) { return Math.round(TOWERS[t.k].br[b].lv[0].cost * this.mods.cost); }
  refund(t) { return this.wave === 0 ? t.spent : Math.round(t.spent * this.mods.sell); }
  range(t) { const s = towerStats(t); return s.rng * (1 + (t.buf ? t.buf.rng : 0)); }
  // ---------- xây / nâng / bán ----------
  build(k, cx, cy) {
    const c = this.cost(k); if (!this.tileFree(cx, cy) || this.gold < c) return null;
    this.gold -= c; this.stats.spent += c;
    const t = { k, lv: 1, br: -1, cx, cy, x: cx + 0.5, y: cy + 0.5, cd: 0.2, ang: -Math.PI / 2, tgt: TOWERS[k].tgt || 'first', spent: c, units: [], kills: 0, dis: 0, fireT: 0, buf: null, id: this.uid++ };
    this.towers.push(t); this.stats.built++;
    if (TOWERS[k].units) { t.rally = this.defaultRally(t); this.syncSquad(t); }
    this.recalcBuffs(); this.emit('build', { x: t.x, y: t.y, k }); return t;
  }
  upgrade(t, b) {
    let c;
    if (t.lv >= 5) return false;
    if (t.lv === 3) { if (b !== 0 && b !== 1) return false; c = this.brCost(t, b); } else c = this.upCost(t);
    if (this.gold < c) return false;
    this.gold -= c; t.spent += c; this.stats.spent += c; if (t.lv === 3) { t.br = b; this.stats.branch++; } t.lv++;
    if (t.lv === 5) this.stats.maxed++;
    if (TOWERS[t.k].units) this.syncSquad(t, true);
    this.recalcBuffs(); this.emit('upgrade', { x: t.x, y: t.y, k: t.k, lv: t.lv }); return true;
  }
  sell(t) {
    const i = this.towers.indexOf(t); if (i < 0) return 0; const v = this.refund(t); this.gold += v; this.towers.splice(i, 1);
    for (const u of t.units) this.killUnit(u, true); t.units.length = 0;
    this.units = this.units.filter((u) => !u.gone); this.recalcBuffs(); this.emit('sell', { x: t.x, y: t.y, v }); return v;
  }
  setTarget(t, m) { t.tgt = m; }
  recalcBuffs() {
    for (const t of this.towers) t.buf = null; this.goldB.fill(0);
    for (const b of this.towers) {
      if (!TOWERS[b.k].support) continue; const s = towerStats(b);
      for (const t of this.towers) { if (t === b || TOWERS[t.k].support) continue; if (Math.hypot(t.x - b.x, t.y - b.y) > s.rng + 0.01) continue; const f = t.buf || (t.buf = { dmg: 0, rng: 0, spd: 0 }); f.dmg = Math.max(f.dmg, s.bDmg || 0); f.rng = Math.max(f.rng, s.bRng || 0); f.spd = Math.max(f.spd, s.bSpd || 0); }
      if (s.bGold) for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y) <= s.rng) this.goldB[y * MW + x] = Math.max(this.goldB[y * MW + x], s.bGold);
    }
  }
  // ---------- lính ----------
  defaultRally(t) {
    let best = null, bd = 99; const rg = towerStats(t).rng;
    for (const P of this.L.paths) for (let d = 0; d < P.len; d += 0.25) { const p = pathPos(P, d, this.tmp); if (p.x < 0.3 || p.y < 0.3 || p.x > MW - 0.3 || p.y > MH - 0.3) continue; const k = Math.hypot(p.x - t.x, p.y - t.y); if (k < bd && k <= rg) { bd = k; best = { x: p.x, y: p.y }; } }
    return best || { x: t.x, y: t.y + 1 };
  }
  nearRoad(x, y) { for (const P of this.L.paths) for (const s of P.seg) { const px = x - s.x, py = y - s.y, k = Math.max(0, Math.min(s.l, px * s.dx + py * s.dy)); if (Math.hypot(s.x + s.dx * k - x, s.y + s.dy * k - y) < 0.75) return true; } return false; }
  setRally(t, x, y) {
    if (!TOWERS[t.k].units) return false;
    if (Math.hypot(x - t.x, y - t.y) > towerStats(t).rng + 0.05 || !this.nearRoad(x, y)) return false;
    t.rally = { x, y }; t.units.forEach((u, i) => { const o = this.slot(i, t.units.length); u.hx = x + o[0]; u.hy = y + o[1]; this.release(u); }); this.emit('rally', { x, y }); return true;
  }
  slot(i, n) { if (n <= 1) return [0, 0]; const a = i / n * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * 0.32, Math.sin(a) * 0.32]; }
  syncSquad(t, heal) {
    const s = towerStats(t), n = s.n, hp = s.hp * this.mods.soldierHp;
    while (t.units.length < n) { const u = this.addUnit({ kind: 'sol', tw: t, hp, dmg: s.dmg, rate: s.rate, armor: s.armor, dt: s.udt || 'p', x: t.x, y: t.y, hx: t.rally.x, hy: t.rally.y, sp: 1.6, r: 1.15 }); t.units.push(u); }
    t.units.forEach((u, i) => { const o = this.slot(i, n); u.hx = t.rally.x + o[0]; u.hy = t.rally.y + o[1]; u.max = hp; u.dmg = s.dmg; u.rate = s.rate; u.armor = s.armor; u.dt = s.udt || 'p'; u.heal = s.heal || 0; u.lv = t.lv; u.br = t.br; if (heal && !u.dead) u.hp = hp; });
  }
  addUnit(o) { const u = Object.assign({ hp: 1, max: o.hp, cd: 0, eng: null, euid: 0, dead: false, respT: 0, life: 0, face: 1, atkT: 0, id: this.uid++, walk: 0 }, o); u.hp = o.hp; this.units.push(u); return u; }
  release(u) { if (u.eng && u.eng.blocker === u) u.eng.blocker = null; u.eng = null; }
  killUnit(u, gone) { this.release(u); u.dead = true; u.hp = 0; if (gone) u.gone = true; else { u.respT = u.kind === 'hero' ? 14 * (2 - this.mods.hero) : 10 * this.mods.respawn; this.emit('unitDie', { x: u.x, y: u.y, kind: u.kind }); } if (u.kind === 'mil') u.gone = true; }
  hurtUnit(u, v) { if (u.dead) return; u.hp -= v * (1 - (u.armor || 0)); u.hitT = 0.15; if (u.hp <= 0) this.killUnit(u, false); }
  // ---------- đợt ----------
  canCall() { return this.state !== 'won' && this.state !== 'lost' && this.wave < this.N && (this.wave === 0 || this.next >= 0); }
  callWave() {
    if (!this.canCall()) return 0;
    let bonus = 0;
    if (this.wave > 0 && this.next > 0) {
      bonus = Math.round(this.next * (1.2 + this.wave * 0.12) * this.D.bonus); this.gold += bonus; this.stats.early++;
      for (const k in this.pw) this.pw[k].cd = Math.max(0, this.pw[k].cd - this.next * 0.5);
    }
    this.startWave(); return bonus;
  }
  startWave() {
    if (this.state === 'ready') this.state = 'run';
    this.cur = this.wavePlan(this.wave); this.si = 0; this.wt = 0; this.next = -1; this.wave++;
    // thu nhập Kỳ Đài Vàng
    for (const t of this.towers) { const s = towerStats(t); if (s.income) { this.gold += s.income; this.emit('income', { x: t.x, y: t.y, v: s.income }); } }
    this.emit('wave', { n: this.wave, boss: this.cur.boss });
  }
  nextPreview() { return this.wave < this.N ? preview(this.wavePlan(this.wave)) : []; }
  spawn(e, path, boss, d0 = 0, from) {
    const D = ENEMIES[e], f = this.freeF.pop() || {}, w = Math.max(0, this.wave - 1), hpm = from ? from.hpm : hpMul(this.mapIdx, w, this.diff, this.endless);
    const P = D.fly ? this.flyPath(path) : this.L.paths[path];
    Object.assign(f, { e, D, P, path, hp: D.hp * hpm, max: D.hp * hpm, hpm, sp: D.sp * (this.D.sp || 1), d: d0, x: 0, y: 0, lane: (this.rnd() - 0.5) * 0.36, fly: !!D.fly, boss: !!(boss || D.boss),
      slowF: 0, slowT: 0, stunT: 0, frozen: false, burnD: 0, burnT: 0, burnDt: 'f', poisD: 0, poisT: 0, shred: 0, shredT: 0, shield: 0, blocker: null, cd: 0.6, abT: 2 + this.rnd() * 2, burT: 3 + this.rnd() * 2, under: false,
      dead: false, uid: this.uid++, flash: 0, lastTw: null, face: 1, g: Math.round(D.g * 1.25 * (1 + w * 0.045)), atk: D.atk * (1 + w * 0.05), anim: this.rnd() * 10, dx: 1, dy: 0 });
    this.place(f); this.foes.push(f); if (f.boss) this.emit('boss', { e, x: f.x, y: f.y }); return f;
  }
  flyPath(i) { const k = 'fp' + i; if (!this.L[k]) { const P = this.L.paths[i], a = P.pts[0], b = P.pts[P.pts.length - 1]; this.L[k] = buildPath([a, [(a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.12, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.12], b]); } return this.L[k]; }
  place(f) { const p = pathPos(f.P, f.d, this.tmp); f.x = p.x - p.dy * f.lane; f.y = p.y + p.dx * f.lane; f.dx = p.dx; f.dy = p.dy; }
  // ---------- lưới ----------
  regrid() { const C = this.cells; for (let i = 0; i < C.length; i++) C[i].length = 0; for (const f of this.foes) { if (f.dead) continue; const cx = Math.max(0, Math.min(GW - 1, Math.floor(f.x) - GX0)), cy = Math.max(0, Math.min(GH - 1, Math.floor(f.y) - GY0)); C[cy * GW + cx].push(f); } }
  near(x, y, r, out, opt) {
    out.length = 0; const x0 = Math.max(0, Math.floor(x - r) - GX0), x1 = Math.min(GW - 1, Math.floor(x + r) - GX0), y0 = Math.max(0, Math.floor(y - r) - GY0), y1 = Math.min(GH - 1, Math.floor(y + r) - GY0), r2 = r * r;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const c = this.cells[cy * GW + cx]; for (let i = 0; i < c.length; i++) { const f = c[i]; if (f.dead || f.under) continue; if (opt === 1 && f.fly) continue; if (opt === 2 && !f.fly) continue; const dx = f.x - x, dy = f.y - y; if (dx * dx + dy * dy <= r2) out.push(f); } }
    return out;
  }
  // ---------- vòng lặp ----------
  step(dt) {
    if (this.state === 'won' || this.state === 'lost') return;
    this.time += dt;
    for (const k in this.pw) if (this.pw[k].cd > 0) this.pw[k].cd = Math.max(0, this.pw[k].cd - dt);
    // sinh quái
    if (this.cur) {
      this.wt += dt; const S = this.cur.spawns;
      while (this.si < S.length && S[this.si].t <= this.wt) { const s = S[this.si++]; this.spawn(s.e, s.path, s.boss); }
      if (this.si >= S.length) { this.cur = null; if (this.wave < this.N) this.next = NEXT_DELAY + (this.wave === 1 ? 4 : 0); }
    } else if (this.next > 0) { this.next -= dt; if (this.next <= 0) { this.next = 0; this.startWave(); } }
    this.regrid();
    this.stepFoes(dt); this.stepUnits(dt); this.stepTowers(dt); this.stepShots(dt); this.stepZones(dt);
    // dọn quái chết
    let j = 0; for (const f of this.foes) { if (f.dead) { if (f.blocker) f.blocker = null; this.freeF.push(f); } else this.foes[j++] = f; } this.foes.length = j;
    if (this.lives <= 0) { this.lives = 0; this.state = 'lost'; this.emit('end', { won: false }); return; }
    if (this.wave >= this.N && !this.cur && !this.foes.length && this.state === 'run') { this.state = 'won'; this.emit('end', { won: true }); }
  }
  stepFoes(dt) {
    for (const f of this.foes) {
      if (f.dead) continue; const D = f.D; f.anim += dt; if (f.flash > 0) f.flash -= dt;
      // trạng thái
      if (f.slowT > 0) { f.slowT -= dt; if (f.slowT <= 0) f.slowF = 0; }
      if (f.shredT > 0) f.shredT -= dt;
      if (f.burnT > 0) { f.burnT -= dt; this.hit(f, f.burnD * dt, f.burnDt, null, 0, true); if (f.dead) continue; }
      if (f.poisT > 0) { f.poisT -= dt; this.hit(f, f.poisD * dt, 'x', null, 0, true); if (f.dead) continue; }
      if (f.stunT > 0) { f.stunT -= dt; if (f.stunT <= 0) f.frozen = false; continue; }
      // kỹ năng
      if (D.heal || D.ward || D.quake || D.breath || D.summon) { f.abT -= dt; if (f.abT <= 0) this.ability(f); }
      if (D.burrow) { f.burT -= dt; if (f.burT <= 0) { f.under = !f.under; f.burT = f.under ? 1.8 : 4.5; if (f.under && f.blocker) { this.release(f.blocker); } this.emit('burrow', { x: f.x, y: f.y, under: f.under }); } }
      // bị chặn
      const b = f.blocker;
      if (b && !f.fly) {
        if (b.dead || b.eng !== f) f.blocker = null;
        else if (Math.hypot(b.x - f.x, b.y - f.y) < 0.75) { f.cd -= dt; if (f.cd <= 0) { f.cd = 1.1; this.hurtUnit(b, f.atk); f.atkT = 0.2; } continue; }
      }
      let sp = f.sp; if (f.slowT > 0) sp *= 1 - (D.noSlow ? 0 : D.halfSlow ? f.slowF / 2 : f.slowF); if (f.under) sp *= 1.3;
      f.d += sp * dt; this.place(f); if (f.dx) f.face = f.dx < -0.1 ? -1 : f.dx > 0.1 ? 1 : f.face;
      if (f.d >= f.P.len) { f.dead = true; this.lives -= D.l; this.stats.leaked += D.l; this.emit('leak', { x: f.x, y: f.y, l: D.l }); }
    }
  }
  ability(f) {
    const D = f.D, c = this.cand;
    if (D.heal) { f.abT = D.boss ? 6 : 3; this.near(f.x, f.y, 1.6, c); let any = false; for (const o of c) if (o.hp < o.max && !(o.hT > this.time)) { o.hT = this.time + 2.5; o.hp = Math.min(o.max, o.hp + D.heal * f.hpm * (o === f ? 0.6 : 1)); any = true; } if (any) this.emit('heal', { x: f.x, y: f.y }); }
    if (D.ward) { f.abT = 5; const v = D.ward * Math.pow(f.hpm, 0.8); this.near(f.x, f.y, 1.6, c); for (const o of c) o.shield = Math.max(o.shield, v); this.emit('ward', { x: f.x, y: f.y }); }
    if (D.quake) { f.abT = 7; let n = 0; for (const t of this.towers) if (Math.hypot(t.x - f.x, t.y - f.y) < 2.4) { t.dis = 3; n++; } this.emit('quake', { x: f.x, y: f.y, n }); }
    if (D.breath) { f.abT = 6; for (const u of this.units) if (!u.dead && Math.hypot(u.x - f.x, u.y - f.y) < 2.2) this.hurtUnit(u, 90 + this.wave * 4); for (const t of this.towers) if (Math.hypot(t.x - f.x, t.y - f.y) < 1.6) t.dis = 2; this.emit('breath', { x: f.x, y: f.y }); }
    if (D.summon) { f.abT = 6; for (let i = 0; i < 3; i++) { const g = this.spawn(D.summon, f.path, false, Math.max(0, f.d - 0.4 - i * 0.3), { hpm: f.hpm * 0.6 }); g.g = 1; } this.emit('summon', { x: f.x, y: f.y }); }
  }
  // gây sát thương; trả về sát thương thực
  hit(f, amt, dt, tw, pierce = 0, dot = false) {
    if (f.dead) return 0; let v = mitigate(f, amt, dt, pierce);
    if (f.shield > 0 && !dot) { const a = Math.min(f.shield, v); f.shield -= a; v -= a; }
    f.hp -= v; if (!dot && v > 0) f.flash = 0.09; if (tw) f.lastTw = tw;
    if (f.hp <= 0) this.kill(f, tw || f.lastTw);
    return v;
  }
  kill(f, tw) {
    if (f.dead) return; f.dead = true; const D = f.D;
    const cx = Math.floor(f.x), cy = Math.floor(f.y), gb = cx >= 0 && cy >= 0 && cx < MW && cy < MH ? this.goldB[cy * MW + cx] : 0, g = Math.round(f.g * (1 + gb));
    this.gold += g; this.stats.earned += g; this.stats.kills++; if (f.boss) this.stats.boss++; if (tw) tw.kills = (tw.kills || 0) + 1;
    if (this.hero && !this.hero.dead && Math.hypot(this.hero.x - f.x, this.hero.y - f.y) < 3.5) this.heroXp(Math.ceil(D.l * 4 + D.hp / 40));
    this.emit('die', { x: f.x, y: f.y, e: f.e, g, boss: f.boss, fly: f.fly, gb: gb > 0 });
    if (D.split) for (let i = 0; i < D.split[1]; i++) { const c = this.spawn(D.split[0], f.path, false, Math.max(0, f.d - i * 0.22), { hpm: f.hpm }); c.lane = (i / Math.max(1, D.split[1] - 1) - 0.5) * 0.5; }
    if (D.boom) { for (const u of this.units) if (!u.dead && Math.hypot(u.x - f.x, u.y - f.y) < 1.1) this.hurtUnit(u, D.boom * (1 + this.wave * 0.05)); this.emit('boom', { x: f.x, y: f.y, r: 1.1 }); }
  }
  heroXp(v) { const h = this.hero; if (!h || h.lvl >= 5) return; h.xp += v; const need = [0, 50, 140, 280, 480]; while (h.lvl < 5 && h.xp >= need[h.lvl]) { h.lvl++; const k = 1.12; h.max *= k; h.hp = h.max; h.dmg *= k; this.emit('heroLv', { x: h.x, y: h.y, lv: h.lvl }); } }
  slow(f, k, T) { if (f.D.noSlow) return; if (f.slowT <= 0 || k >= f.slowF) f.slowF = k; f.slowT = Math.max(f.slowT, T); }
  stun(f, T, frz) { T *= f.boss ? 0.3 : f.D.noSlow ? 0.5 : 1; if (T > f.stunT) { f.stunT = T; if (frz) f.frozen = true; } }
  burn(f, dps, dt = 'f') { if (f.burnT <= 0 || dps >= f.burnD) { f.burnD = dps; f.burnDt = dt; } f.burnT = 3; }
  poison(f, dps) { f.poisD = Math.min(dps * 3, (f.poisT > 0 ? f.poisD : 0) + dps); f.poisT = 4; }
  shredIt(f, a) { f.shred = Math.max(f.shredT > 0 ? f.shred : 0, a); f.shredT = 5; }
  // ---------- lính & anh hùng ----------
  stepUnits(dt) {
    const c = this.cand;
    for (const u of this.units) {
      if (u.gone) continue;
      if (u.hitT > 0) u.hitT -= dt; if (u.atkT > 0) u.atkT -= dt;
      if (u.dead) { if (u.kind === 'mil') continue; u.respT -= dt; if (u.respT <= 0) { u.dead = false; u.hp = u.max; if (u.tw) { u.x = u.tw.x; u.y = u.tw.y; } else { u.x = u.hx; u.y = u.hy; } this.emit('respawn', { x: u.x, y: u.y, kind: u.kind }); } continue; }
      if (u.kind === 'mil') { u.life -= dt; if (u.life <= 0) { this.killUnit(u, true); this.emit('poof', { x: u.x, y: u.y }); continue; } }
      const e = u.eng; if (e && (e.dead || e.uid !== u.euid || e.under || Math.hypot(e.x - u.hx, e.y - u.hy) > u.r + 0.9)) this.release(u);
      // anh hùng đang được lệnh di chuyển
      if (u.mv) { this.release(u); const dx = u.mv.x - u.x, dy = u.mv.y - u.y, d = Math.hypot(dx, dy), s = u.sp * 1.3 * dt; if (d <= s) { u.x = u.mv.x; u.y = u.mv.y; u.hx = u.x; u.hy = u.y; u.mv = null; } else { u.x += dx / d * s; u.y += dy / d * s; u.face = dx < 0 ? -1 : 1; u.walk += dt; } continue; }
      if (u.ranged) { this.rangedUnit(u, dt); continue; }
      if (!u.eng) {
        this.near(u.hx, u.hy, u.r, c, 1); let best = null, bs = 1e9;
        for (const f of c) { const sc = Math.hypot(f.x - u.x, f.y - u.y) + (f.blocker ? 3 : 0); if (sc < bs) { bs = sc; best = f; } }
        if (best) { u.eng = best; u.euid = best.uid; if (!best.blocker) best.blocker = u; }
      }
      let tx = u.hx, ty = u.hy, stop = 0.02;
      if (u.eng) { tx = u.eng.x - (u.eng.x > u.x ? 0.32 : -0.32); ty = u.eng.y; stop = 0.08; }
      const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
      if (d > stop) { const s = Math.min(d, u.sp * dt); u.x += dx / d * s; u.y += dy / d * s; if (Math.abs(dx) > 0.02) u.face = dx < 0 ? -1 : 1; u.walk += dt; }
      if (u.eng) { u.face = u.eng.x < u.x ? -1 : 1; if (Math.hypot(u.eng.x - u.x, u.eng.y - u.y) < 0.62) { u.cd -= dt; if (u.cd <= 0) { u.cd = u.rate; u.atkT = 0.22; const ee = u.eng; this.emit('slash', { x: ee.x, y: ee.y, kind: u.kind }); this.hit(ee, u.dmg * (0.85 + this.rnd() * 0.3), u.dt, u.tw || null); } } }
      else if (u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * (u.kind === 'hero' ? 0.03 : 0.05) * dt);
      if (u.heal && u.tw) { u.healT = (u.healT || 0) - dt; if (u.healT <= 0) { u.healT = 1; for (const o of u.tw.units) if (!o.dead) o.hp = Math.min(o.max, o.hp + u.heal); } }
    }
    let j = 0; for (const u of this.units) if (!u.gone) this.units[j++] = u; this.units.length = j;
  }
  rangedUnit(u, dt) {
    const c = this.cand; this.near(u.x, u.y, u.rng, c); let best = null, bd = 1e9;
    for (const f of c) { const r = f.P.len - f.d; if (r < bd) { bd = r; best = f; } }
    if (!best) { u.cd = Math.max(0, u.cd - dt); if (u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * 0.03 * dt); return; }
    u.face = best.x < u.x ? -1 : 1; u.cd -= dt;
    if (u.cd <= 0) { u.cd = u.rate; u.atkT = 0.25; this.shoot(u.dt === 'f' ? 'fireball' : 'arrow', u.x, u.y - 0.3, best, { dmg: u.dmg, dt: u.dt, splash: u.dt === 'f' ? 0.6 : 0, burn: u.dt === 'f' ? 12 : 0 }, null); }
  }
  heroMove(x, y) { const h = this.hero; if (!h || h.dead) return false; x = Math.max(0.3, Math.min(MW - 0.3, x)); y = Math.max(0.3, Math.min(MH - 0.3, y)); h.mv = { x, y }; this.emit('rally', { x, y }); return true; }
  // ---------- kỹ năng ----------
  ready(k) { const p = this.pw[k]; return !!p && p.cd <= 0 && this.state !== 'won' && this.state !== 'lost' && (k !== 'skill' || (this.hero && !this.hero.dead)); }
  power(k, x, y) {
    if (!this.ready(k)) return false; const p = this.pw[k], W = Math.max(0, this.wave - 1);
    if (k === 'meteor') { const M = POWERS.meteor, dmg = M.dmg * this.mods.meteor * (1 + W * 0.09); for (let i = 0; i < M.n; i++) { const a = i * 2.1, r = i ? 0.55 : 0; this.shoot('meteor', x + Math.cos(a) * r, y + Math.sin(a) * r, null, { dmg, dt: 'f', splash: M.r, burn: 15 + W }, null, { tx: x + Math.cos(a) * r, ty: y + Math.sin(a) * r, T: 0.8 + i * 0.22 }); } }
    else if (k === 'reinf') { const R = POWERS.reinf, m = this.mods.militia * (1 + W * 0.06), n = R.n + this.mods.militiaN; for (let i = 0; i < n; i++) { const o = this.slot(i, n); this.addUnit({ kind: 'mil', hp: R.hp * m, dmg: R.dmg * m, rate: 1, armor: 0.15, dt: 'p', x: x + o[0], y: y + o[1], hx: x + o[0], hy: y + o[1], sp: 1.6, r: 1.2, life: R.life }); } this.emit('reinf', { x, y }); }
    else if (k === 'skill') {
      const h = this.hero, S = h.H.sk, c = this.cand, k2 = h.dmg / h.H.dmg;
      if (S.id === 'whirl') { this.near(h.x, h.y, S.r, c, 1); for (const f of c) { this.hit(f, S.dmg * k2, 'p', null); this.stun(f, S.stun); } this.emit('whirl', { x: h.x, y: h.y, r: S.r }); }
      else if (S.id === 'nova') { this.near(h.x, h.y, S.r, c); for (const f of c) { this.hit(f, S.dmg * k2, 'f', null); this.burn(f, S.burn * k2); } this.emit('nova', { x: h.x, y: h.y, r: S.r }); }
      else if (S.id === 'volley') {
        this.near(h.x, h.y, 5, c); if (!c.length) return false; let best = c[0], bn = 0; const c2 = [];
        for (const f of c) { const n = this.near(f.x, f.y, S.r, c2).length; if (n > bn) { bn = n; best = f; } }
        const bx = best.x, by = best.y; for (let i = 0; i < S.hits; i++) { const a = this.rnd() * 6.283, r = Math.sqrt(this.rnd()) * S.r * 0.7; this.shoot('rain', bx + Math.cos(a) * r, by + Math.sin(a) * r, null, { dmg: S.dmg * k2, dt: 'p', splash: 0.7 }, null, { tx: bx + Math.cos(a) * r, ty: by + Math.sin(a) * r, T: 0.45 + i * 0.08 }); }
        this.emit('volley', { x: bx, y: by });
      }
    }
    p.cd = p.max; this.emit('power', { k, x, y }); return true;
  }
  // ---------- tháp ----------
  pick(t, s, rg) {
    const c = this.cand, mode = t.tgt, air = s.air; this.near(t.x, t.y, rg, c, air ? 0 : 1);
    let best = null, bv = -1e9;
    for (const f of c) {
      if (s.min && Math.hypot(f.x - t.x, f.y - t.y) < s.min) continue;
      const v = mode === 'first' ? -(f.P.len - f.d) : mode === 'last' ? f.P.len - f.d : mode === 'strong' ? f.hp + (f.boss ? 1e7 : 0) : -Math.hypot(f.x - t.x, f.y - t.y);
      if (v > bv) { bv = v; best = f; }
    }
    return best;
  }
  stepTowers(dt) {
    for (const t of this.towers) {
      if (t.fireT > 0) t.fireT -= dt; if (t.dis > 0) { t.dis -= dt; continue; }
      const D = TOWERS[t.k]; if (D.support || D.units) { if (D.units) this.respawnSquad(t, dt); continue; }
      t.cd -= dt; if (t.cd > 0) continue;
      const s = towerStats(t), B = t.buf, rg = s.rng * (1 + (B ? B.rng : 0)), dm = (s.dmg || 0) * TIERK[t.lv - 1] * this.mods.dmg[D.id] * (1 + (B ? B.dmg : 0)) * (D.id === 'frost' ? 1 + this.mods.chill : 1), rate = s.rate / (1 + (B ? B.spd : 0));
      if (s.aura) { const c = this.near(t.x, t.y, rg, this.cand, s.air ? 0 : 1); if (!c.length) { t.cd = 0.1; continue; } t.cd = rate; for (const f of c) { this.hit(f, dm * rate, 'c', t, 0, true); this.slow(f, s.slow, s.slowT + 0.4); } t.fireT = 0.3; this.emit('aura', { x: t.x, y: t.y, r: rg }); continue; }
      const f = this.pick(t, s, rg); if (!f) { t.cd = 0.1; continue; }
      t.cd = rate; t.ang = Math.atan2(f.y - t.y, f.x - t.x); t.fireT = Math.min(0.25, rate * 0.6);
      const o = { dmg: dm, dt: s.dt, splash: s.splash || 0, stun: s.stun || 0, burn: s.burn ? s.burn * this.mods.dmg[D.id] : 0, slow: s.slow || 0, slowT: (s.slowT || 0) * (1 + this.mods.chill), freeze: s.freeze || 0, freezeT: s.freezeT || 0, dot: s.dot ? s.dot * this.mods.dmg[D.id] : 0, shred: s.shred || 0, pierce: s.pierce || 0, pool: s.pool || 0, fire: s.fire || 0, banish: s.banish || 0, bomblets: s.bomblets || 0 };
      const sh = D.shot;
      if (sh === 'bolt') this.chain(t, f, s, o);
      else if (sh === 'snipe') this.snipe(t, f, s, o);
      else if (sh === 'cone') this.cone(t, f, s, o, rg);
      else if (sh === 'arrow' && s.multi) { const c = this.near(t.x, t.y, rg, [], 0); c.sort((a, b) => (a.P.len - a.d) - (b.P.len - b.d)); let n = 0; this.shoot('arrow', t.x, t.y - 0.55, f, o, t); n++; for (const g of c) { if (n >= s.multi) break; if (g !== f) { this.shoot('arrow', t.x, t.y - 0.55, g, o, t); n++; } } }
      else this.shoot(sh, t.x, t.y - (sh === 'ball' || sh === 'shell' ? 0.45 : 0.6), f, o, t);
    }
  }
  respawnSquad(t, dt) { /* lính tự hồi sinh trong stepUnits */ }
  chain(t, f, s, o) {
    let cur = f, px = t.x, py = t.y - 0.7, dmg = o.dmg; const hit = [f], c = [], decay = s.chain >= 8 ? 0.88 : 0.8, pts = [px, py];
    for (let i = 0; i < s.chain && cur; i++) {
      this.hit(cur, dmg * (0.9 + this.rnd() * 0.2), 'e', t); if (o.stun && i === 0) this.stun(cur, o.stun); pts.push(cur.x, cur.y - 0.2);
      px = cur.x; py = cur.y; dmg *= decay; this.near(px, py, 1.7, c); let nb = null, nd = 99; for (const g of c) { if (hit.includes(g)) continue; const d = Math.hypot(g.x - px, g.y - py); if (d < nd) { nd = d; nb = g; } } cur = nb; if (cur) hit.push(cur);
    }
    this.emit('bolt', { pts, big: !!o.stun });
  }
  snipe(t, f, s, o) {
    let d = o.dmg, crit = this.rnd() < (s.crit || 0); if (crit) d *= 2;
    if (s.exec && !f.boss && this.rnd() < s.exec) { this.emit('exec', { x: f.x, y: f.y }); this.hit(f, f.hp + f.shield + 1e6, 't', t); }
    else if (o.splash) { const c = this.near(f.x, f.y, o.splash, this.cand, 0); for (const g of c) { this.hit(g, g === f ? d : d * 0.5, 'p', t); this.shredIt(g, o.shred); } this.emit('boom', { x: f.x, y: f.y, r: o.splash, small: true }); }
    else this.hit(f, d, 'p', t);
    this.emit('snipe', { x: t.x, y: t.y - 0.7, x2: f.x, y2: f.y - 0.2, crit });
  }
  cone(t, f, s, o, rg) {
    const a = t.ang, c = this.near(t.x, t.y, rg, this.cand, s.air ? 0 : 1);
    for (const g of c) { const b = Math.atan2(g.y - t.y, g.x - t.x); let da = Math.abs(b - a); if (da > Math.PI) da = 2 * Math.PI - da; if (da < 0.5 || Math.hypot(g.x - t.x, g.y - t.y) < 0.6) { this.hit(g, o.dmg, o.dt, t, 0, true); g.flash = 0.05; this.burn(g, o.burn, o.dt === 't' ? 't' : 'f'); } }
    this.emit('flame', { x: t.x, y: t.y - 0.45, a, r: rg, azure: o.dt === 't' });
  }
  shoot(kind, x, y, f, o, tw, extra) {
    const s = this.freeS.pop() || {};
    const tx = f ? f.x : extra.tx, ty = f ? f.y : extra.ty; let T = 0, ax = tx, ay = ty;
    if (kind === 'ball' || kind === 'shell') { // đạn bay vòng cung: nhắm điểm quái sẽ tới
      const d = Math.hypot(tx - x, ty - y); T = kind === 'shell' ? 1.0 + d * 0.09 : 0.35 + d * 0.11;
      if (f && !f.fly) { const p = pathPos(f.P, f.d + f.sp * (f.slowT > 0 ? 1 - f.slowF : 1) * T * (f.stunT > 0 || f.blocker ? 0 : 1), this.tmp); ax = p.x - p.dy * f.lane; ay = p.y + p.dx * f.lane; }
    }
    if (extra && extra.T) T = extra.T;
    Object.assign(s, { kind, x, y, sx: x, sy: y, f, fuid: f ? f.uid : 0, tx: ax, ty: ay, o, tw, t: 0, T, sp: kind === 'arrow' ? 10 : kind === 'orb' ? 7 : kind === 'shard' ? 8 : kind === 'glob' ? 6.5 : kind === 'fireball' ? 7 : 9, dead: false, ang: Math.atan2(ty - y, tx - x) });
    this.shots.push(s); return s;
  }
  stepShots(dt) {
    for (const s of this.shots) {
      if (s.dead) continue; s.t += dt;
      if (s.T) { // vòng cung / rơi
        const k = Math.min(1, s.t / s.T); s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k;
        if (k >= 1) { s.dead = true; this.land(s); }
        continue;
      }
      const f = s.f, alive = f && !f.dead && f.uid === s.fuid && !f.under; if (alive) { s.tx = f.x; s.ty = f.y - (f.fly ? 0.5 : 0.15); }
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), m = s.sp * dt; s.ang = Math.atan2(dy, dx);
      if (d <= m + 0.05) { s.dead = true; s.x = s.tx; s.y = s.ty; if (alive) this.impact(s, f); else if (s.o.splash) this.land(s); }
      else { s.x += dx / d * m; s.y += dy / d * m; }
      if (s.t > 4) s.dead = true;
    }
    let j = 0; for (const s of this.shots) { if (s.dead) { s.f = null; s.tw = null; this.freeS.push(s); } else this.shots[j++] = s; } this.shots.length = j;
  }
  impact(s, f) {
    const o = s.o, tw = s.tw;
    if (o.banish && !f.boss && this.rnd() < o.banish) { this.emit('banish', { x: f.x, y: f.y }); this.hit(f, f.hp + f.shield + 1e6, 't', tw); return; }
    if (o.splash) { this.land(s, f); return; }
    this.hit(f, o.dmg * (0.9 + this.rnd() * 0.2), o.dt, tw, o.pierce);
    if (o.burn) this.burn(f, o.burn);
    this.emit('hit', { x: f.x, y: f.y - 0.2, kind: s.kind });
  }
  land(s, main) {
    const o = s.o, tw = s.tw, x = main ? main.x : s.tx, y = main ? main.y : s.ty, air = s.kind !== 'ball' && s.kind !== 'shell' && s.kind !== 'bomblet';
    const c = this.near(x, y, o.splash, [], air ? 0 : 1);
    for (const f of c) {
      const fall = f === main ? 1 : Math.max(0.5, 1 - Math.hypot(f.x - x, f.y - y) / o.splash * 0.5);
      this.hit(f, o.dmg * fall * (0.92 + this.rnd() * 0.16), o.dt, tw, o.pierce);
      if (f.dead) continue;
      if (o.slow) this.slow(f, o.slow, o.slowT); if (o.freeze && this.rnd() < o.freeze) this.stun(f, o.freezeT, true);
      if (o.stun) this.stun(f, o.stun); if (o.burn) this.burn(f, o.burn); if (o.dot) this.poison(f, o.dot); if (o.shred) this.shredIt(f, o.shred);
    }
    if (o.pool) this.zones.push({ x, y, r: 0.85, dps: o.pool, dt: 'x', T: 2.6, t: 0, kind: 'pool', tw });
    if (o.fire) this.zones.push({ x, y, r: 1.0, dps: o.fire, dt: 'f', T: 4, t: 0, kind: 'fire', tw });
    if (o.bomblets) for (let i = 0; i < o.bomblets; i++) { const a = this.rnd() * 6.283, r = 0.6 + this.rnd() * 0.9; this.shoot('bomblet', x, y, null, { dmg: o.dmg * 0.35, dt: 'p', splash: 0.55 }, tw, { tx: x + Math.cos(a) * r, ty: y + Math.sin(a) * r, T: 0.3 + this.rnd() * 0.2 }); }
    this.emit('land', { x, y, r: o.splash, kind: s.kind, dt: o.dt });
  }
  stepZones(dt) {
    const c = this.cand; let j = 0;
    for (const z of this.zones) { z.t += dt; if (z.t >= z.T) continue; this.near(z.x, z.y, z.r, c, 1); for (const f of c) { this.hit(f, z.dps * dt, z.dt, z.tw, 0, true); if (z.dt === 'x') f.poisT = Math.max(f.poisT, 0.3); } this.zones[j++] = z; }
    this.zones.length = j;
  }
  // điểm ván
  score() {
    const dm = [0.7, 1, 1.5][this.diff];
    if (this.endless) return Math.round(this.wave * 100 + this.stats.kills * 2);
    return Math.round((this.stats.earned + this.lives * 60 + (this.state === 'won' ? 800 : this.wave * 30)) * dm);
  }
}
