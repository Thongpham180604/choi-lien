// Thủ Giường – mô phỏng trận đấu: người chơi, vật lý, chiến đấu, đạn, máy tạo tài nguyên, luật thắng thua
import { World, genMap, G } from './world.js';
import { B, BLOCKS, ITEMS, SHOP, TOOL_TIERS, ARMOR, UPGRADES, TRAPS, TRAP_COST, TEAMS, PHASES, woolOf } from './data.js';
import { clamp, lookDir, angDiff, rngOf } from './math.js';

const IDLE = { mx: 0, mz: 0 };
const STEP = { x: 0, y: 0, z: 0, hw: 0.3, h: 1.8 };
const NOFX = new Proxy({}, { get: () => () => {} });
export const GRAV = 28, JUMP = 8.6, WALK = 4.3, SPRINT = 5.7, SNEAK = 1.35, REACH_B = 4.6;
const RES_ITEMS = ['iron', 'gold', 'crys', 'gem'];
const RES_COL = [[0.88, 0.9, 0.94], [1, 0.8, 0.2], [0.37, 0.91, 1], [0.22, 0.88, 0.48]];

// giao tia với một cặp mặt phẳng (không cấp phát): SLAB = [t0, t1]
const SLAB = new Float64Array(2);
function slab(oa, da, a0, a1) {
  if (Math.abs(da) < 1e-9) return oa >= a0 && oa <= a1;
  let ta = (a0 - oa) / da, tb = (a1 - oa) / da; if (ta > tb) { const s = ta; ta = tb; tb = s; }
  if (ta > SLAB[0]) SLAB[0] = ta; if (tb < SLAB[1]) SLAB[1] = tb; return SLAB[0] <= SLAB[1];
}
export class Game {
  constructor(cfg, fx) {
    this.cfg = cfg; this.fx = fx || NOFX; this.rnd = rngOf((cfg.seed || 1) * 977 + 13);
    this.world = new World(cfg.sx || 128, 64, cfg.sz || 128);
    this.players = []; this.drops = []; this.projs = []; this.tnts = []; this.gens = []; this.time = 0; this.phase = 0; this.over = false; this.winner = -1;
    this.teams = []; this.tick = 0; this.nextId = 1; this.stats = { blocks: 0, broken: 0 };
    if (cfg.build) { this.map = cfg.build(this.world, this); }
    else this.map = genMap(this.world, cfg.theme || 0, cfg.nTeams || 2, cfg.seed || 1, cfg);
    this.voidY = cfg.voidY != null ? cfg.voidY : G - 26;
    const order = this.map.order || [];
    for (const ti of order) {
      const tg = this.map.teams[ti];
      this.teams[ti] = { id: ti, bed: !!tg.bed && !cfg.noBeds, alive: true, upg: { sharp: 0, prot: 0, haste: 0, forge: 0, pool: 0, feather: 0 }, traps: [], trapCd: 0, players: [], place: 0, elimT: 0 };
      if (!cfg.noGens && (!cfg.genTeams || cfg.genTeams.includes(ti))) this.gens.push({ kind: 'team', team: ti, x: tg.gen[0] + 0.5, y: tg.gen[1] + 0.2, z: tg.gen[2] + 0.5, ti: 0, tg: 3, te: 30 });
    }
    if (!cfg.noGens) {
      for (const c of this.map.crys || []) this.gens.push({ kind: 'crys', x: c[0] + 0.5, y: c[1] + 0.2, z: c[2] + 0.5, t: 12, tier: 1 });
      for (const c of this.map.gems || []) this.gens.push({ kind: 'gem', x: c[0] + 0.5, y: c[1] + 0.2, z: c[2] + 0.5, t: 30, tier: 1 });
    }
    this.genRate = cfg.genRate || 1;
  }
  // ---------- người chơi ----------
  addPlayer(o) {
    const p = { id: this.nextId++, name: o.name, team: o.team, human: o.human != null ? o.human : -1, bot: null, skin: o.skin || 'scout', tone: o.tone || 0, dummy: !!o.dummy,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hw: 0.3, h: 1.8, onGround: false, hp: 20, maxHp: 20, absorb: 0, alive: false, respawnT: 0,
      inv: new Array(9).fill(null), sel: 0, res: [0, 0, 0, 0], armor: 0, tiers: { pick: -1, axe: -1 }, eff: {}, cd: 0, swingT: 0, swingN: 0, hurtT: 0, iframe: 0,
      mine: null, draw: 0, xbowT: 0, placeCd: 0, useCd: 0, sneak: false, sprint: false, fallFrom: null, lastHit: null, lastHitT: 0, kills: 0, finals: 0, beds: 0, deaths: 0, dmgDealt: 0, placed: 0, brokenB: 0,
      ctl: { mx: 0, mz: 0, jump: false, sneak: false, sprint: false, attack: false, use: false }, prev: { attack: false, use: false }, walkT: 0, grapple: null, combatT: 99, regenT: 0, slamArmed: false, spawnProt: 0, elim: false, ghostT: 0, shieldUp: false, outT: 0, stepT: 0, atkBuf: 0, sprintLock: 0, kbT: 0 };
    if (o.start != null) p.startKit = o.start;
    this.players.push(p); if (this.teams[p.team]) this.teams[p.team].players.push(p);
    this.spawn(p, true);
    return p;
  }
  spawn(p, first) {
    const tg = this.map.teams[p.team]; const sp = (p.dummy && p.dpos) ? p.dpos : tg.spawn;
    const k = this.teams[p.team] ? this.teams[p.team].players.indexOf(p) : 0;
    p.x = sp[0] + (k % 2) * 0.8 - 0.4 * (k > 0); p.y = sp[1]; p.z = sp[2] + ((k >> 1) % 2) * 0.8; p.yaw = sp[3] || 0; p.pitch = 0;
    p.px = p.x; p.py = p.y; p.pz = p.z; p.atkBuf = 0;
    p.vx = p.vy = p.vz = 0; p.hp = p.maxHp; p.absorb = 0; p.alive = true; p.eff = {}; p.mine = null; p.draw = 0; p.grapple = null; p.fallFrom = null; p.spawnProt = first ? 0 : 2.5; p.iframe = 0.5; p.shieldUp = false;
    // trang bị: giữ dụng cụ (tụt 1 cấp), giáp; mất phần còn lại
    const keep = [];
    if (!first) { for (const k2 of ['pick', 'axe']) if (p.tiers[k2] >= 0) p.tiers[k2] = Math.max(0, p.tiers[k2] - 1); }
    p.inv = new Array(9).fill(null);
    this.give(p, 'sw0', 1);
    for (const k2 of ['pick', 'axe']) if (p.tiers[k2] >= 0) this.give(p, TOOL_TIERS[k2][p.tiers[k2]][0], 1);
    if (p.hasShears) this.give(p, 'shears', 1);
    if (first && p.startKit) for (const [id, n] of p.startKit) this.give(p, id, n);
    if (this.cfg.infinite && !p.dummy) { this.give(p, 'wool', 64); }
    p.sel = 0;
    if (!first) this.fx.sound('spawn', p.x, p.y, p.z, p);
  }
  // ---------- túi đồ ----------
  give(p, id, n = 1) {
    const it = ITEMS[id]; if (!it) return false;
    if (it.kind === 'res') { p.res[it.res] += n; return true; }
    const max = it.stack || 1;
    if (max > 1) for (let i = 0; i < 9 && n > 0; i++) { const s = p.inv[i]; if (s && s.id === id && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; } }
    while (n > 0) { const i = p.inv.indexOf(null); if (i < 0) return false; const k = Math.min(n, max); p.inv[i] = { id, n: k, uses: it.uses || 0 }; n -= k; }
    return true;
  }
  count(p, id) { let n = 0; for (const s of p.inv) if (s && s.id === id) n += s.n; return n; }
  take(p, id, n = 1) { for (let i = 8; i >= 0 && n > 0; i--) { const s = p.inv[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (s.n <= 0) p.inv[i] = null; } } return n <= 0; }
  held(p) { return p.inv[p.sel]; }
  heldItem(p) { const s = p.inv[p.sel]; return s ? ITEMS[s.id] : ITEMS.fist; }
  freeSlots(p) { return p.inv.filter((s) => !s).length; }
  // ---------- mua bán ----------
  canAfford(p, c) { for (let i = 0; i < 4; i++) if ((c[i] || 0) > p.res[i]) return false; return true; }
  pay(p, c) { for (let i = 0; i < 4; i++) p.res[i] -= c[i] || 0; }
  shopCost(p, e) {
    if (e.up) { const t = p.tiers[e.up]; const tt = TOOL_TIERS[e.up]; if (t >= tt.length - 1) return null; return tt[t + 1][1]; }
    return e.c;
  }
  shopItemFor(p, e) { if (e.up) { const t = Math.min(p.tiers[e.up] + 1, TOOL_TIERS[e.up].length - 1); return TOOL_TIERS[e.up][t][0]; } return e.id; }
  owned(p, e) {
    if (e.arm) return p.armor >= e.arm;
    if (e.up) return p.tiers[e.up] >= TOOL_TIERS[e.up].length - 1;
    if (e.id === 'shears') return !!p.hasShears;
    const it = ITEMS[e.id]; if (it.slot === 'sword') { const best = this.bestSword(p); return best >= it.tier; }
    return false;
  }
  bestSword(p) { let b = -1; for (const s of p.inv) if (s && ITEMS[s.id].slot === 'sword') b = Math.max(b, ITEMS[s.id].tier); return b; }
  buy(p, sid) {
    const e = SHOP.find((x) => x.id === sid); if (!e) return 'err';
    if (this.owned(p, e)) return 'owned';
    const c = this.shopCost(p, e); if (!c) return 'max';
    if (!this.canAfford(p, c) && !this.cfg.freeShop) return 'poor';
    const it = ITEMS[e.id];
    if (e.arm) { p.armor = e.arm; }
    else if (e.up) { const t = p.tiers[e.up] + 1; const newId = TOOL_TIERS[e.up][t][0]; const old = p.inv.findIndex((s) => s && ITEMS[s.id].slot === e.up); if (old >= 0) p.inv[old] = { id: newId, n: 1, uses: 0 }; else if (!this.give(p, newId, 1)) return 'full'; p.tiers[e.up] = t; }
    else if (e.id === 'shears') { if (!this.give(p, 'shears', 1)) return 'full'; p.hasShears = true; }
    else if (it.slot === 'sword') { const old = p.inv.findIndex((s) => s && ITEMS[s.id].slot === 'sword'); if (old >= 0) p.inv[old] = { id: e.id, n: 1, uses: 0 }; else if (!this.give(p, e.id, 1)) return 'full'; }
    else { const id = e.id; const room = this.roomFor(p, id, e.n); if (!room) return 'full'; this.give(p, id, e.n); }
    if (!this.cfg.freeShop) this.pay(p, c);
    this.fx.sound('buy', p.x, p.y, p.z, p); p.bought = (p.bought || 0) + 1;
    return 'ok';
  }
  roomFor(p, id, n) { const it = ITEMS[id]; if (!it) return true; const max = it.stack || 1; let room = 0; for (const s of p.inv) { if (!s) room += max; else if (s.id === id) room += max - s.n; } return room >= n; }
  upgCost(team, uid) { const u = UPGRADES.find((x) => x.id === uid); const lv = this.teams[team].upg[uid]; if (lv >= u.max) return null; return u.cost[lv]; }
  buyUpgrade(p, uid) {
    const T = this.teams[p.team]; const c = this.upgCost(p.team, uid); if (c == null) return 'max';
    if (p.res[2] < c && !this.cfg.freeShop) return 'poor';
    if (!this.cfg.freeShop) p.res[2] -= c; T.upg[uid]++; this.fx.sound('upgrade', p.x, p.y, p.z, p);
    this.fx.teamMsg(p.team, ['⬆ ' + p.name + ' nâng ' + UPGRADES.find((x) => x.id === uid).vi, '⬆ ' + p.name + ' bought ' + UPGRADES.find((x) => x.id === uid).en]);
    return 'ok';
  }
  buyTrap(p, tid) {
    const T = this.teams[p.team]; if (T.traps.length >= 3) return 'max'; const c = TRAP_COST[T.traps.length];
    if (p.res[2] < c && !this.cfg.freeShop) return 'poor'; if (!this.cfg.freeShop) p.res[2] -= c; T.traps.push(tid); this.fx.sound('upgrade', p.x, p.y, p.z, p); return 'ok';
  }
  // ---------- vòng lặp ----------
  step(dt) {
    if (this.over && !this.cfg.keepRunning) { this.time += dt; for (const p of this.players) if (p.alive) this.physics(p, dt, true); return; }
    this.time += dt; this.tick++;
    // mốc thời gian
    if (!this.cfg.noPhases) { const nx = PHASES[this.phase + 1]; if (nx && this.time * (this.cfg.phaseMul || 1) >= nx.t) { this.phase++; this.phaseEvent(nx); } }
    for (const p of this.players) {
      if (!p.alive) { if (p.respawnT > 0) { p.respawnT -= dt; if (p.respawnT <= 0) this.spawn(p); } continue; }
      if (p.bot && !p.dummy) p.bot.think(dt);
      this.playerStep(p, dt);
    }
    this.stepProjs(dt); this.stepTnt(dt); this.stepDrops(dt); this.stepGens(dt); this.stepTeams(dt);
    if (this.tick % 30 === 0) this.checkWin();
  }
  phaseEvent(ph) {
    const ev = ph.ev; this.fx.announce([ph.vi, ph.en], null, '#ffd24a');
    for (const g of this.gens) { if (ev === 'crys2' && g.kind === 'crys') g.tier = 2; if (ev === 'crys3' && g.kind === 'crys') g.tier = 3; if (ev === 'gem2' && g.kind === 'gem') g.tier = 2; if (ev === 'gem3' && g.kind === 'gem') g.tier = 3; }
    if (ev === 'bedsgone') for (const T of this.teams) if (T && T.bed) this.destroyBed(T.id, null, true);
    if (ev === 'sudden') this.sudden = true;
    if (ev === 'end') this.timeUp();
  }
  timeUp() { let best = -1, bs = -1; for (const T of this.teams) { if (!T || !T.alive) continue; const s = T.players.filter((p) => p.alive || p.respawnT > 0).length * 100 + T.players.reduce((a, p) => a + p.kills + p.finals * 2, 0); if (s > bs) { bs = s; best = T.id; } } this.finish(best); }
  // ---------- từng người chơi ----------
  playerStep(p, dt) {
    const c = p.ctl, it = this.heldItem(p), slot = this.held(p);
    for (const k in p.eff) { p.eff[k] -= dt; if (p.eff[k] <= 0) delete p.eff[k]; }
    p.cd -= dt; p.placeCd -= dt; p.useCd -= dt; p.hurtT -= dt; p.iframe -= dt; p.swingT -= dt; p.combatT += dt; p.spawnProt -= dt; p.xbowT -= dt;
    p.sprintLock -= dt; p.kbT -= dt;
    if (p.sprintLock > 0 && !(c.mz > 0.3)) p.sprintLock = 0; // nhả phím tiến = chạy lại được ngay (W-tap)
    p.sneak = !!c.sneak; p.sprint = !!c.sprint && c.mz > 0.3 && !p.sneak && !p.eff.slow && !(p.sprintLock > 0);
    // hồi máu
    const T = this.teams[p.team];
    p.regenT += dt;
    const home = T && Math.hypot(p.x - this.map.teams[p.team].c[0], p.z - this.map.teams[p.team].c[2]) < 11;
    const rate = (T && T.upg.pool && home) ? 1.0 : p.combatT > 6 ? 3.5 : 99;
    if (!this.sudden && p.regenT >= rate && p.hp < p.maxHp) { p.regenT = 0; p.hp = Math.min(p.maxHp, p.hp + 1); }
    // khiên
    p.shieldUp = it.kind === 'shield' && c.use;
    this.physics(p, dt);
    if (!p.alive) return;
    // hành động
    const aPress = c.attack && !p.prev.attack, uPress = c.use && !p.prev.use, aRel = !c.attack && p.prev.attack, uRel = !c.use && p.prev.use;
    const ranged = it.kind === 'bow' || it.kind === 'xbow' || it.kind === 'throw' || it.kind === 'wand' || it.kind === 'hook';
    if (ranged) {
      const hold = c.attack || c.use, press = aPress || uPress, rel = (aRel && !c.use) || (uRel && !c.attack);
      if (it.kind === 'bow') { if (hold && this.count(p, 'arrow') > 0) p.draw = Math.min(1, p.draw + dt / 0.9); else if (rel && p.draw > 0.1) { this.shootArrow(p, p.draw, false); p.draw = 0; } else if (!hold) p.draw = 0; }
      else if (it.kind === 'xbow') { if (press && p.xbowT <= 0 && this.count(p, 'arrow') > 0) { this.shootArrow(p, 1, true); p.xbowT = 1.3; } }
      else if (press && p.useCd <= 0) this.useItem(p, it, slot);
      p.mine = null;
    } else {
      // đệm nhấp: bấm sớm một chút trước khi hồi chiêu xong vẫn ra đòn (không "nuốt" cú bấm)
      if (aPress) p.atkBuf = 0.2; else p.atkBuf -= dt;
      if (c.attack) this.attackHold(p, it, aPress, dt);
      else { p.mine = null; if (p.atkBuf > 0 && p.cd <= 0) { const tgt = this.meleeTarget(p, it.kind === 'melee' ? it.reach : 3.0, p.assist); if (tgt) { this.swingAt(p, tgt, it); p.atkBuf = 0; } } }
      if (c.use) this.useHold(p, it, slot, uPress, dt);
    }
    p.prev.attack = c.attack; p.prev.use = c.use;
    // nhặt đồ (vật phẩm đã bay tới gần nhờ lực hút)
    for (const d of this.drops) { if (d.dead || d.t < 0.25) continue; if (Math.abs(d.x - p.x) < 1.4 && Math.abs(d.z - p.z) < 1.4 && d.y > p.y - 1 && d.y < p.y + 2.2) { this.give(p, d.id, d.n); d.dead = true; this.fx.pickup(p, d); } }
    // bẫy đội (kẻ địch vào đảo)
    for (const T2 of this.teams) {
      if (!T2 || T2.id === p.team || !T2.traps.length || T2.trapCd > 0) continue;
      const tg = this.map.teams[T2.id]; if (Math.hypot(p.x - tg.c[0], p.z - tg.c[2]) < 10 && Math.abs(p.y - tg.c[1]) < 8) this.triggerTrap(T2, p);
    }
    // bẫy gai đặt
    const bx = Math.floor(p.x), by = Math.floor(p.y - 0.1), bz = Math.floor(p.z);
    if (this.world.get(bx, by, bz) === B.TRAP || this.world.get(bx, Math.floor(p.y), bz) === B.TRAP) {
      const ty = this.world.get(bx, by, bz) === B.TRAP ? by : Math.floor(p.y); const own = this.trapOwner ? this.trapOwner.get(bx + ',' + ty + ',' + bz) : null;
      if (own == null || own !== p.team) { this.world.set(bx, ty, bz, 0); this.damage(p, 3, null, 'trap'); p.eff.slow = 3; this.fx.burst(bx + 0.5, ty + 0.3, bz + 0.5, [0.8, 0.82, 0.86], 14, 4, 0.12, 1, 0.8); this.fx.sound('trap', p.x, p.y, p.z); }
    }
  }
  physics(p, dt, idle) {
    const w = this.world, c = idle ? IDLE : p.ctl;
    const T = this.teams[p.team];
    let spd = p.sneak ? SNEAK : p.sprint ? SPRINT : WALK;
    if (p.eff.speed) spd *= 1.3; if (p.eff.boost) spd *= 1.35; if (p.eff.slow) spd *= 0.5; if (p.shieldUp) spd *= 0.6; if (p.draw > 0) spd *= 0.55; if (p.bridgeT > 0) { p.bridgeT -= dt; spd = Math.min(spd, 1.9); }
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    let mx = c.mx || 0, mz = c.mz || 0; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const tx = (fx * mz + rx * mx) * spd, tz = (fz * mz + rz * mx) * spd;
    const below = w.get(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z));
    const slip = below && BLOCKS[below].slip;
    const acc = p.onGround ? (slip ? 2.5 : 16) : p.kbT > 0 ? 0.9 : 2.6; // đang bị hất: khó bẻ lái giữa không trung
    if (p.grapple) {
      const g = p.grapple; g.t -= dt; const dx = g.x - p.x, dy = g.y - p.y, dz = g.z - p.z, d = Math.hypot(dx, dy, dz);
      if (d < 1.5 || g.t <= 0) p.grapple = null; else { const s = 19; p.vx += (dx / d * s - p.vx) * Math.min(1, dt * 7); p.vy += (dy / d * s + 3 - p.vy) * Math.min(1, dt * 7); p.vz += (dz / d * s - p.vz) * Math.min(1, dt * 7); }
    } else {
      // gia tốc về vận tốc mong muốn; trong không trung giữ quán tính (hất văng bay xa)
      const k = Math.min(1, dt * acc);
      if (p.onGround || ml > 0.05) { p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k; }
      else { p.vx *= 1 - dt * 0.3; p.vz *= 1 - dt * 0.3; }
    }
    p.vy -= GRAV * dt; if (p.vy < -55) p.vy = -55;
    if (c.jump && p.onGround && !idle) { p.vy = JUMP * (p.eff.jump || p.eff.boost ? 1.28 : 1) * (T && T.upg.feather ? 1.06 : 1); p.onGround = false; if (p.sprint) { p.vx += fx * 1.2; p.vz += fz * 1.2; } }
    let dx = p.vx * dt, dz = p.vz * dt; const dy = p.vy * dt;
    // ngồi xổm: không bước khỏi mép
    if ((p.sneak || c.edge) && p.onGround && !p.grapple) {
      if (!w.supported(p.x + dx, p.y, p.z, p.hw)) { dx = 0; p.vx = 0; }
      if (!w.supported(p.x + dx, p.y, p.z + dz, p.hw)) { dz = 0; p.vz = 0; }
    }
    const wasGround = p.onGround; const y0 = p.y, x0 = p.x, z0 = p.z;
    const r = w.moveBox(p, dx, dy, dz);
    // bước lên bậc thấp (giường, bẫy gai…) ≤ 0,6 khối mà không cần nhảy
    if ((r.hitX || r.hitZ) && wasGround && !p.grapple && (dx || dz)) {
      const S = STEP; S.x = x0; S.y = y0 + 0.6; S.z = z0; S.hw = p.hw; S.h = p.h;
      if (!w.boxHits(S.x, S.y, S.z, S.hw, S.h)) {
        w.moveBox(S, dx, 0, dz); w.moveBox(S, 0, -0.62, 0);
        const gain = Math.hypot(S.x - x0, S.z - z0) - Math.hypot(p.x - x0, p.z - z0);
        if (gain > 0.01 && S.y > y0 + 0.05 && S.y <= y0 + 0.61 && !w.boxHits(S.x, S.y, S.z, S.hw, S.h)) { p.stepUp = (p.stepUp || 0) + (S.y - p.y); p.x = S.x; p.y = S.y; p.z = S.z; r.hitY = true; p.vy = 0; r.hitX = Math.abs(S.x - x0) < Math.abs(dx) * 0.5 && r.hitX; r.hitZ = Math.abs(S.z - z0) < Math.abs(dz) * 0.5 && r.hitZ; }
      }
    }
    if (r.hitX) p.vx = 0; if (r.hitZ) p.vz = 0;
    if (r.hitY) { if (p.vy < 0) { p.onGround = true; } p.vy = 0; } else p.onGround = false;
    // tự nhảy (cảm ứng / bot): đụng khối 1 tầng khi đang đi
    if ((r.hitX || r.hitZ) && p.onGround && (c.autoJump) && ml > 0.2 && !p.sneak) {
      const ax = Math.floor(p.x + Math.sign(tx) * 0.6), az = Math.floor(p.z + Math.sign(tz) * 0.6), ay = Math.floor(p.y);
      if ((w.solidAt(ax, ay, Math.floor(p.z)) || w.solidAt(Math.floor(p.x), ay, az)) && !w.solidAt(ax, ay + 1, az) && !w.solidAt(Math.floor(p.x), ay + 2, Math.floor(p.z))) { p.vy = JUMP; p.onGround = false; }
    }
    // rơi
    if (!p.onGround) { if (p.fallFrom == null || p.y > p.fallFrom) p.fallFrom = Math.max(p.y, p.fallFrom == null ? p.y : p.fallFrom); }
    else if (p.fallFrom != null) { const fd = p.fallFrom - p.y; p.fallFrom = null; if (fd > 3.6 && !idle) { const dmg = (fd - 3) * (T && T.upg.feather ? 0.5 : 1); if (dmg >= 1) this.damage(p, Math.floor(dmg), null, 'fall'); this.fx.land(p, fd); } else if (fd > 1.2) this.fx.land(p, fd); }
    if (p.onGround && p.vy === 0 && p.grapple == null) p.slamArmed = false;
    // bước chân
    const sp = Math.hypot(p.vx, p.vz); if (p.onGround && sp > 0.5) { p.walkT += sp * dt; p.stepT += sp * dt; if (p.stepT > 1.9) { p.stepT = 0; this.fx.step(p, below); } } else p.walkT *= 0.9;
    // rơi xuống hư không
    if (p.y < this.voidY && !idle) this.kill(p, p.lastHit && this.time - p.lastHitT < 12 ? p.lastHit : null, 'void');
    if (p.y > 80) p.vy = Math.min(p.vy, 0);
  }
  // trả về mảng dùng lại của từng người chơi (đọc ngay, không giữ lại) – tránh rác bộ nhớ trong vòng lặp nóng
  eye(p) { const e = p._eye || (p._eye = [0, 0, 0]); e[0] = p.x; e[1] = p.y + (p.sneak ? 1.38 : 1.58); e[2] = p.z; return e; }
  look(p) { const d = p._look || (p._look = [0, 0, 0]); const cp = Math.cos(p.pitch); d[0] = -Math.sin(p.yaw) * cp; d[1] = Math.sin(p.pitch); d[2] = -Math.cos(p.yaw) * cp; return d; }
  // ---------- chiến đấu ----------
  rayEnt(o, d, maxD, team, inflate = 0.12, skip) {
    let best = null, bt = maxD;
    for (const q of this.players) {
      if (!q.alive || q === skip || (team != null && q.team === team && !q.dummy) || q.spawnProt > 0 && q.human < 0 && false) continue;
      const x0 = q.x - q.hw - inflate, x1 = q.x + q.hw + inflate, y0 = q.y - inflate * 0.5, y1 = q.y + q.h + inflate * 0.5, z0 = q.z - q.hw - inflate, z1 = q.z + q.hw + inflate;
      SLAB[0] = 0; SLAB[1] = bt;
      if (slab(o[0], d[0], x0, x1) && slab(o[1], d[1], y0, y1) && slab(o[2], d[2], z0, z1) && SLAB[0] < bt) { bt = SLAB[0]; best = q; }
    }
    return best ? { e: best, t: bt } : null;
  }
  // chọn mục tiêu cận chiến (có hỗ trợ ngắm cho cảm ứng/bot)
  meleeTarget(p, reach, assist) {
    const o = this.eye(p), d = this.look(p);
    const blk = this.world.ray(o[0], o[1], o[2], d[0], d[1], d[2], reach);
    const lim = blk ? blk.t : reach;
    const h = this.rayEnt(o, d, lim, p.team, assist ? 0.3 : 0.14, p); if (h) return h.e;
    if (!assist) return null;
    let best = null, bs = 1e9;
    for (const q of this.players) {
      if (!q.alive || q === p || (q.team === p.team && !q.dummy)) continue;
      const cx = q.x - o[0], cy = q.y + 1.0 - o[1], cz = q.z - o[2]; const dist = Math.hypot(cx, cy, cz); if (dist > reach + 0.4) continue;
      const cos = (cx * d[0] + cy * d[1] + cz * d[2]) / dist; if (cos < Math.cos(assist)) continue;
      if (!this.world.los(o[0], o[1], o[2], q.x, q.y + 1.2, q.z)) continue;
      const s = dist * (2 - cos); if (s < bs) { bs = s; best = q; }
    }
    return best;
  }
  attackHold(p, it, press, dt) {
    const reach = it.kind === 'melee' ? it.reach : 3.0;
    if (p.cd <= 0) {
      const tgt = this.meleeTarget(p, reach, p.assist);
      if (tgt) { this.swingAt(p, tgt, it); return; }
    }
    // đào khối
    const o = this.eye(p), d = this.look(p);
    const h = this.world.ray(o[0], o[1], o[2], d[0], d[1], d[2], REACH_B + (p.assist ? 0.4 : 0));
    if (h && this.breakable(p, h.x, h.y, h.z)) {
      if (!p.mine || p.mine.x !== h.x || p.mine.y !== h.y || p.mine.z !== h.z) p.mine = { x: h.x, y: h.y, z: h.z, prog: 0, snd: 0 };
      const need = this.breakTime(p, h.b, it);
      p.mine.prog += dt / need; p.mine.snd -= dt; if (p.mine.snd <= 0) { p.mine.snd = 0.22; this.fx.dig(h.x, h.y, h.z, h.b); }
      if (p.swingT <= 0) { p.swingT = 0.25; p.swingN++; }
      if (p.mine.prog >= 1) { this.breakBlock(p, h.x, h.y, h.z); p.mine = null; p.cd = 0.08; }
    } else {
      p.mine = null;
      if (press && p.cd <= 0) { p.swingT = 0.25; p.swingN++; p.cd = 0.2; this.fx.sound('swing', p.x, p.y, p.z, p); }
    }
  }
  swingAt(p, tgt, it) { this.melee(p, tgt, it); p.cd = it.cd || 0.35; p.swingT = 0.25; p.swingN++; p.mine = null; p.atkBuf = 0; }
  breakable(p, x, y, z) {
    const b = this.world.get(x, y, z); if (!b) return false;
    if (b === B.BED) { const own = this.bedTeamAt(x, y, z); return own >= 0 && own !== p.team; }
    if (!this.world.isPlaced(x, y, z) && !this.cfg.breakAll) return false;
    return BLOCKS[b].h >= 0;
  }
  breakTime(p, b, it) {
    const k = BLOCKS[b]; let h = k.h; if (b === B.BED) h = 1.0;
    let m = 1;
    if (it && (it.kind === 'pick' && k.tool === 'pick')) m = it.speed; else if (it && it.kind === 'axe' && k.tool === 'axe') m = it.speed; else if (it && it.axe && k.tool === 'axe') m = it.axe;
    else if (it && it.kind === 'shears' && (k.tool === 'shears' || k.wool != null)) m = it.speed * 1.5;
    else if (b === B.BED && it && (it.kind === 'pick' || it.kind === 'axe')) m = 2;
    else if (it && it.slot === 'sword' && (k.wool != null || k.cut)) m = 1.5; // kiếm cắt len/lá nhanh hơn tay
    if (k.tool === 'pick' && !(it && it.kind === 'pick')) m *= 0.45; // đá cứng mà không có cuốc: rất chậm
    const T = this.teams[p.team]; if (T) m *= 1 + 0.25 * T.upg.haste;
    if (this.cfg.fastBreak) m *= 3;
    return Math.max(0.05, h / m);
  }
  bedTeamAt(x, y, z) { for (const T of this.teams) { if (!T) continue; const bd = this.map.teams[T.id].bed; if (!bd) continue; if ((bd[0] === x && bd[1] === y && bd[2] === z) || (bd[3] === x && bd[4] === y && bd[5] === z)) return T.id; } return -1; }
  breakBlock(p, x, y, z, silent) {
    const b = this.world.get(x, y, z);
    if (b === B.BED) { const t = this.bedTeamAt(x, y, z); if (t >= 0) this.destroyBed(t, p); return; }
    this.world.set(x, y, z, 0); if (p) { p.brokenB++; this.stats.broken++; }
    if (!silent) this.fx.breakFx(x, y, z, b);
    if (this.trapOwner) this.trapOwner.delete(x + ',' + y + ',' + z);
  }
  destroyBed(team, by, silent) {
    const T = this.teams[team]; if (!T || !T.bed) return; T.bed = false;
    const bd = this.map.teams[team].bed; this.world.set(bd[0], bd[1], bd[2], 0); this.world.set(bd[3], bd[4], bd[5], 0);
    if (by) { by.beds++; }
    this.fx.bedBroken(team, by, silent);
  }
  melee(p, q, it) {
    const T = this.teams[p.team];
    let dmg = it.dmg || 1; if (T && T.upg.sharp && it.kind === 'melee' && it.id !== 'fist' && it.id !== 'stick') dmg += 1;
    const crit = !p.onGround && p.vy < -1 && it.kind !== 'shears';
    if (crit) dmg *= 1.5;
    if (it.slam && p.fallFrom != null && p.fallFrom - p.y > 1.5) { this.explode(q.x, q.y + 0.5, q.z, 3.2, 6, 0, p, 'slam'); p.cd = it.cd; return; }
    // hướng hất: phần lớn theo hướng nhìn của người đánh, một phần theo vị trí (như thể loại gốc)
    const d = Math.hypot(q.x - p.x, q.z - p.z) || 1; const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let kx = fx * 0.65 + (q.x - p.x) / d * 0.35, kz = fz * 0.65 + (q.z - p.z) / d * 0.35; const kl = Math.hypot(kx, kz) || 1; kx /= kl; kz /= kl;
    const sprintHit = p.sprint && Math.hypot(p.vx, p.vz) > 4.5;
    const kb = (it.kb || 1) * (sprintHit ? 1.5 : 1);
    this.damage(q, dmg, p, 'melee', [kx, kz], kb, crit, sprintHit);
    if (it.uses) { const s = this.held(p); if (s && s.uses) { s.uses--; if (s.uses <= 0) { p.inv[p.sel] = null; this.fx.sound('breakTool', p.x, p.y, p.z, p); } } }
    // đánh khi chạy: người đánh khựng lại (mất đà chạy, phải nhả/bấm lại tiến để chạy tiếp)
    if (sprintHit) { p.vx *= 0.6; p.vz *= 0.6; p.sprintLock = 0.25; }
    p.sprint = false;
  }
  // gây sát thương: dir = hướng hất (x,z)
  damage(q, amt, src, kind, dir, kb = 1, crit = false, sprintHit = false) {
    if (!q.alive || amt <= 0) return 0;
    if (kind === 'melee' && q.iframe > 0) return 0;
    if (q.spawnProt > 0 && src) return 0;
    if (src && src.team === q.team && !q.dummy && src !== q) return 0;
    let a = amt;
    const T = this.teams[q.team];
    const red = ARMOR[q.armor].red + (T ? T.upg.prot * 0.06 : 0); a *= 1 - Math.min(0.8, red);
    if (this.sudden) a *= 1.5;
    // khiên chặn phía trước
    let blocked = false;
    if (q.shieldUp && src && kind !== 'fall' && kind !== 'void') { const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw); const sx = src.x - q.x, sz = src.z - q.z, sd = Math.hypot(sx, sz) || 1; if ((fx * sx + fz * sz) / sd > 0.35) { a *= 0.3; kb *= 0.35; blocked = true; } }
    if (q.absorb > 0) { const k = Math.min(q.absorb, a); q.absorb -= k; a -= k; }
    q.hp -= a; q.hurtT = 0.35; if (kind === 'melee') q.iframe = 0.38; q.combatT = 0;
    if (src && src !== q) { q.lastHit = src; q.lastHitT = this.time; src.dmgDealt += a; src.combatT = 0; }
    if (dir && kb > 0) {
      // hất văng: giảm nửa vận tốc hiện có rồi cộng xung (chạy ngược chiều cũng vẫn bị đẩy lùi rõ)
      const k = 5.6 * kb; q.vx = q.vx * 0.45 + dir[0] * k; q.vz = q.vz * 0.45 + dir[1] * k;
      q.vy = Math.max(q.vy * 0.5, Math.min(8.2, 5.4 + (kb - 1) * 1.2 + (sprintHit ? 0.6 : 0))); q.onGround = false; q.kbT = 0.35;
    }
    this.fx.hurt(q, a, crit, blocked, src, kind);
    if (q.hp <= 0) this.kill(q, src && src !== q ? src : (q.lastHit && this.time - q.lastHitT < 10 ? q.lastHit : null), kind);
    return a;
  }
  kill(q, killer, cause) {
    if (!q.alive) return;
    q.alive = false; q.hp = 0; q.deaths++; q.mine = null; q.draw = 0; q.grapple = null;
    if (q.dummy) { q.respawnT = 2; if (killer) killer.kills++; this.fx.death(q, killer, cause, false); return; }
    const T = this.teams[q.team];
    const final = (!T || !T.bed) && !this.cfg.respawnAlways;
    if (killer && killer !== q) { killer.kills++; if (final) killer.finals++; for (let i = 0; i < 4; i++) { if (q.res[i]) { killer.res[i] += q.res[i]; } } if (q.res.some((v) => v > 0)) this.fx.loot(killer, q.res.slice()); }
    q.res = [0, 0, 0, 0];
    if (final) { q.respawnT = 0; q.elim = true; } else q.respawnT = this.cfg.respawn || 5;
    this.fx.death(q, killer, cause, final);
    if (final) this.checkWin();
  }
  // ---------- dùng vật phẩm (nút phụ) ----------
  useHold(p, it, slot, press, dt) {
    if (it.kind === 'block' || it.kind === 'trap') { if (p.placeCd <= 0) { if (this.placeFromLook(p, slot, it)) p.placeCd = 0.13; else if (press) p.placeCd = 0.05; } return; }
    if (it.kind === 'tnt') { if (press) this.placeTnt(p, slot); return; }
    if (it.kind === 'potion') { if (press && p.useCd <= 0) this.drink(p, it, slot); return; }
    if (it.kind === 'shield') { if (press) this.fx.sound('shield', p.x, p.y, p.z, p); return; }
    // vũ khí cận chiến cầm tay: nút phụ = đặt khối nếu có khối trong túi (tiện khi bắc cầu)
  }
  targetPlace(p) {
    const o = this.eye(p), d = this.look(p); const w = this.world;
    const h = w.ray(o[0], o[1], o[2], d[0], d[1], d[2], REACH_B + (p.assist ? 0.5 : 0));
    if (h) { const k = BLOCKS[h.b]; let x = h.x + h.nx, y = h.y + h.ny, z = h.z + h.nz; if (k.low && h.ny === 0) { /* cạnh giường: đặt lên trên */ } return { x, y, z, h }; }
    return null;
  }
  // tìm ô đặt hỗ trợ bắc cầu: ngay dưới chân phía trước khi không nhắm trúng mặt khối
  assistPlace(p) {
    const w = this.world; if (!p.assist && !p.bot && !(p.human >= 0 && p.pitch < -0.45)) return null;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const by = Math.floor(p.y - 0.98); // ô ngay dưới chân (trước đây lệch xuống 1 tầng → cầu cảm ứng không nối được)
    const cands = [[Math.floor(p.x), by, Math.floor(p.z)], [Math.floor(p.x + fx * 0.9), by, Math.floor(p.z + fz * 0.9)], [Math.floor(p.x + fx * 0.5), by, Math.floor(p.z)], [Math.floor(p.x), by, Math.floor(p.z + fz * 0.5)]];
    if (p.pitch > 0.9) return null;
    for (const [x, y, z] of cands) { if (w.get(x, y, z)) continue; if (this.hasNeighbor(x, y, z)) return { x, y, z }; }
    return null;
  }
  hasNeighbor(x, y, z) { const w = this.world; return !!(w.get(x + 1, y, z) || w.get(x - 1, y, z) || w.get(x, y + 1, z) || w.get(x, y - 1, z) || w.get(x, y, z + 1) || w.get(x, y, z - 1)); }
  canPlaceAt(x, y, z, p) {
    const w = this.world; if (!w.in(x, y, z) || w.get(x, y, z)) return false;
    if (y > (this.cfg.buildMax || G + 22) || y < 4) return false;
    for (const q of this.players) { if (!q.alive) continue; if (x + 1 > q.x - q.hw && x < q.x + q.hw && z + 1 > q.z - q.hw && z < q.z + q.hw && y + 1 > q.y && y < q.y + q.h) return false; }
    for (const g of this.gens) if (g.kind !== 'team' && Math.abs(x + 0.5 - g.x) < 1.6 && Math.abs(z + 0.5 - g.z) < 1.6 && y >= g.y - 1 && y < g.y + 2) return false;
    return true;
  }
  placeFromLook(p, slot, it) {
    let t = this.targetPlace(p);
    if (t && !this.canPlaceAt(t.x, t.y, t.z, p)) {
      // nhắm vào khối ngay dưới chân khi đang đứng trên nó → thử ô hỗ trợ
      t = null;
    }
    let assisted = false; if (!t) { t = this.assistPlace(p); assisted = !!t; }
    if (!t || !this.canPlaceAt(t.x, t.y, t.z, p)) return false;
    // cầu tự động (cảm ứng): đi chậm lại như khi bắc cầu thật, không chạy băng băng
    if (assisted && p.assist) p.bridgeT = 0.7;
    return this.placeBlock(p, slot, it, t.x, t.y, t.z);
  }
  placeBlock(p, slot, it, x, y, z) {
    const b = it.block === 'team' ? woolOf(p.team) : it.block;
    this.world.set(x, y, z, b, 1); p.placed++; this.stats.blocks++;
    if (it.kind === 'trap') { (this.trapOwner || (this.trapOwner = new Map())).set(x + ',' + y + ',' + z, p.team); }
    if (!this.cfg.infinite || it.kind !== 'block') { slot.n--; if (slot.n <= 0) p.inv[p.inv.indexOf(slot)] = null; }
    p.swingT = 0.18; p.swingN++;
    this.fx.place(x, y, z, b, p);
    return true;
  }
  placeTnt(p, slot) {
    const t = this.targetPlace(p) || this.assistPlace(p); if (!t || !this.canPlaceAt(t.x, t.y, t.z, p)) return;
    this.tnts.push({ x: t.x + 0.5, y: t.y, z: t.z + 0.5, vy: 0, fuse: 3, owner: p, team: p.team });
    slot.n--; if (slot.n <= 0) p.inv[p.inv.indexOf(slot)] = null; this.fx.sound('fuse', t.x, t.y, t.z); p.swingT = 0.2; p.swingN++;
  }
  drink(p, it, slot) {
    p.useCd = 0.6; const e = it.eff;
    if (e === 'heal') { p.hp = Math.min(p.maxHp, p.hp + 8); }
    else if (e === 'apple') { p.hp = Math.min(p.maxHp, p.hp + 4); p.absorb = Math.max(p.absorb, 4); }
    else if (e === 'speed') p.eff.speed = 45; else if (e === 'jump') p.eff.jump = 45; else if (e === 'invis') p.eff.invis = 30;
    slot.n--; if (slot.n <= 0) p.inv[p.inv.indexOf(slot)] = null;
    this.fx.drink(p, it);
  }
  // ---------- đạn ----------
  useItem(p, it, slot) {
    const o = this.eye(p), d = this.look(p); p.swingT = 0.25; p.swingN++;
    const sp = (v) => ({ vx: d[0] * v + p.vx * 0.3, vy: d[1] * v, vz: d[2] * v + p.vz * 0.3 });
    const base = { x: o[0] + d[0] * 0.5, y: o[1] + d[1] * 0.5 - 0.1, z: o[2] + d[2] * 0.5, owner: p, team: p.team, life: 6, t: 0 };
    const consume = () => { slot.n--; if (slot.n <= 0) p.inv[p.inv.indexOf(slot)] = null; };
    const wear = () => { slot.uses--; if (slot.uses <= 0) { p.inv[p.inv.indexOf(slot)] = null; this.fx.sound('breakTool', p.x, p.y, p.z, p); } };
    if (it.kind === 'throw') {
      const pr = it.proj; p.useCd = it.cd || 0.5;
      if (pr === 'fireball') this.projs.push({ ...base, type: 'fireball', ...sp(15), grav: 0, life: 5 });
      else if (pr === 'bomb') this.projs.push({ ...base, type: 'bomb', ...sp(15), grav: 22, fuse: 1.5, bounce: true });
      else if (pr === 'seed') this.projs.push({ ...base, type: 'seed', ...sp(13), grav: 4, life: 2.2, sx: p.x, sz: p.z, placedN: 0 });
      else if (pr === 'blink') this.projs.push({ ...base, type: 'blink', ...sp(24), grav: 18 });
      else if (pr === 'snow') this.projs.push({ ...base, type: 'snow', ...sp(26), grav: 16 });
      consume(); this.fx.sound(pr === 'fireball' ? 'fireball' : 'throw', p.x, p.y, p.z, p);
    } else if (it.kind === 'wand') { p.useCd = 0.55; this.projs.push({ ...base, type: 'ice', ...sp(34), grav: 0, life: 1.2 }); wear(); this.fx.sound('ice', p.x, p.y, p.z, p); }
    else if (it.kind === 'hook') { p.useCd = 1.0; this.projs.push({ ...base, type: 'hook', ...sp(42), grav: 6, life: 0.75 }); wear(); this.fx.sound('hook', p.x, p.y, p.z, p); }
  }
  shootArrow(p, power, bolt) {
    if (!this.take(p, 'arrow', 1)) return;
    const o = this.eye(p), d = this.look(p); const v = bolt ? 52 : 16 + power * 36;
    this.projs.push({ type: bolt ? 'bolt' : 'arrow', x: o[0] + d[0] * 0.4, y: o[1] + d[1] * 0.4 - 0.08, z: o[2] + d[2] * 0.4, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, grav: bolt ? 9 : 17, owner: p, team: p.team, life: 5, t: 0, dmg: bolt ? 8 : 1.5 + power * 5.5, pierce: bolt ? 2 : 0, hitIds: [] });
    this.fx.sound(bolt ? 'xbow' : 'bow', p.x, p.y, p.z, p); p.swingT = 0.15;
  }
  stepProjs(dt) {
    const w = this.world;
    for (const s of this.projs) {
      if (s.dead) continue; s.t += dt; s.life -= dt;
      if (s.fuse != null) { s.fuse -= dt; if (s.fuse <= 0) { this.explode(s.x, s.y, s.z, 2.8, 6, 0, s.owner, 'bomb'); s.dead = true; continue; } }
      if (s.life <= 0) { if (s.type === 'blink') this.blinkTo(s); s.dead = true; continue; }
      s.vy -= (s.grav || 0) * dt;
      const ox = s.x, oy = s.y, oz = s.z; const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt, nz = s.z + s.vz * dt;
      const dx = nx - ox, dy = ny - oy, dz = nz - oz, len = Math.hypot(dx, dy, dz) || 1e-6;
      // trúng người
      const he = (s.t > 0.05 || s.type !== 'hook') ? this.rayEnt([ox, oy, oz], [dx / len, dy / len, dz / len], len, s.type === 'snow' || s.type === 'hook' ? null : s.team, 0.08, s.t < 0.15 ? s.owner : null) : null;
      const hb = w.ray(ox, oy, oz, dx / len, dy / len, dz / len, len);
      if (he && (!hb || he.t < hb.t) && !(s.hitIds && s.hitIds.includes(he.e.id))) {
        const q = he.e; s.x = ox + dx / len * he.t; s.y = oy + dy / len * he.t; s.z = oz + dz / len * he.t;
        if (this.projHitEnt(s, q)) { s.dead = true; continue; }
      }
      if (hb) {
        s.x = ox + dx / len * hb.t; s.y = oy + dy / len * hb.t; s.z = oz + dz / len * hb.t;
        if (s.bounce) { if (hb.nx) s.vx *= -0.4; if (hb.ny) { s.vy *= -0.35; s.vx *= 0.6; s.vz *= 0.6; } if (hb.nz) s.vz *= -0.4; s.x += hb.nx * 0.05; s.y += hb.ny * 0.05; s.z += hb.nz * 0.05; continue; }
        this.projHitBlock(s, hb); s.dead = true; continue;
      }
      s.x = nx; s.y = ny; s.z = nz;
      if (s.type === 'seed') this.seedGrow(s);
      if (s.type === 'fireball' && this.tick % 2 === 0) this.fx.trail(s);
      if (s.y < this.voidY - 10) s.dead = true;
    }
    this.projs = this.projs.filter((s) => !s.dead);
  }
  projHitEnt(s, q) {
    const d = Math.hypot(s.vx, s.vz) || 1, dir = [s.vx / d, s.vz / d];
    switch (s.type) {
      case 'arrow': case 'bolt': this.damage(q, s.dmg, s.owner, 'arrow', dir, 0.55); this.fx.sound('arrowHit', q.x, q.y, q.z); if (s.owner) this.fx.hitmark(s.owner); if (s.pierce > 0) { s.pierce--; s.hitIds.push(q.id); return false; } return true;
      case 'fireball': this.explode(s.x, s.y, s.z, 2.6, 4, 0, s.owner, 'fireball', 1.5); return true;
      case 'ice': this.damage(q, 3, s.owner, 'ice', dir, 0.3); q.eff.slow = 3.5; this.fx.burst(q.x, q.y + 1, q.z, [0.6, 0.9, 1], 18, 4, 0.1, 0, 0.8, true); if (s.owner) this.fx.hitmark(s.owner); return true;
      case 'snow': this.damage(q, 0.01, s.owner, 'snow', dir, 0.55); this.fx.burst(s.x, s.y, s.z, [1, 1, 1], 10, 3, 0.08, 1, 0.5); return true;
      case 'hook': { const o = s.owner; if (o && o.alive) { const dx = o.x - q.x, dz = o.z - q.z, dd = Math.hypot(dx, dz) || 1; q.vx += dx / dd * 13; q.vz += dz / dd * 13; q.vy = 7; q.onGround = false; q.lastHit = o; q.lastHitT = this.time; } return true; }
      case 'bomb': this.explode(s.x, s.y, s.z, 2.8, 6, 0, s.owner, 'bomb'); return true;
      case 'blink': this.blinkTo(s); return true;
      case 'seed': return true;
    }
    return true;
  }
  projHitBlock(s, hb) {
    switch (s.type) {
      case 'fireball': this.explode(s.x, s.y, s.z, 2.6, 4, 0, s.owner, 'fireball', 1.5); break;
      case 'ice': this.fx.burst(s.x, s.y, s.z, [0.6, 0.9, 1], 12, 3, 0.1, 0, 0.6, true); break;
      case 'snow': this.fx.burst(s.x, s.y, s.z, [1, 1, 1], 8, 2.5, 0.08, 1, 0.5); break;
      case 'arrow': case 'bolt': this.fx.sound('arrowBlock', s.x, s.y, s.z); this.fx.stuckArrow(s); break;
      case 'hook': if (s.owner && s.owner.alive) { s.owner.grapple = { x: s.x + hb.nx * 0.6, y: s.y + hb.ny * 0.6 + 0.6, z: s.z + hb.nz * 0.6, t: 1.3 }; s.owner.fallFrom = null; this.fx.sound('hookHit', s.x, s.y, s.z); } break;
      case 'blink': s.y += 0.2; s.x += hb.nx * 0.5; s.z += hb.nz * 0.5; this.blinkTo(s); break;
    }
  }
  blinkTo(s) {
    const o = s.owner; if (!o || !o.alive) return;
    let y = s.y; for (let k = 0; k < 3 && this.world.boxHits(s.x, y, s.z, o.hw, o.h); k++) y += 1;
    if (this.world.boxHits(s.x, y, s.z, o.hw, o.h)) return;
    this.fx.burst(o.x, o.y + 1, o.z, [0.7, 0.4, 1], 20, 3, 0.1, 0, 0.7, true);
    o.x = s.x; o.y = y; o.z = s.z; o.vx = o.vy = o.vz = 0; o.fallFrom = null; this.damage(o, 1, null, 'blink');
    this.fx.burst(o.x, o.y + 1, o.z, [0.7, 0.4, 1], 24, 3, 0.1, 0, 0.7, true); this.fx.sound('blink', o.x, o.y, o.z);
  }
  seedGrow(s) {
    // trải đường len phía dưới đường bay, tối đa 24 khối, bắt đầu cách người ném 2 khối
    if (s.placedN >= 24) return; if (Math.hypot(s.x - s.sx, s.z - s.sz) < 1.6) return;
    const y = Math.floor(s.y - 2.2); const x = Math.floor(s.x), z = Math.floor(s.z);
    const key = x + ',' + y + ',' + z; if (s.last === key) return;
    // đi chéo: lấp ô nối để đi được
    if (s.lx != null && s.lx !== x && s.lz !== z && this.canPlaceAt(s.lx, y, z)) { this.world.set(s.lx, y, z, woolOf(s.team), 1); s.placedN++; }
    s.last = key; s.lx = x; s.lz = z;
    if (this.canPlaceAt(x, y, z)) { this.world.set(x, y, z, woolOf(s.team), 1); s.placedN++; }
    if (this.tick % 3 === 0) this.fx.sound('pop', x, y, z);
  }
  // nổ: r bán kính, dmg tối đa, power: phá khối có br ≤ power
  explode(x, y, z, r, dmg, power, owner, cause, kbMul = 1) {
    const w = this.world; const R = Math.ceil(r);
    for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const bx = Math.floor(x + dx), by = Math.floor(y + dy), bz = Math.floor(z + dz); const d = Math.hypot(bx + 0.5 - x, by + 0.5 - y, bz + 0.5 - z); if (d > r) continue;
      const b = w.get(bx, by, bz); if (!b || b === B.BED) continue; if (!w.isPlaced(bx, by, bz)) continue;
      if (BLOCKS[b].br > power) continue;
      if (BLOCKS[b].br === power && d > r * 0.7 && power > 0) continue;
      w.set(bx, by, bz, 0); if (this.rnd() < 0.25) this.fx.breakFx(bx, by, bz, b, true);
    }
    for (const q of this.players) {
      if (!q.alive) continue; const dx = q.x - x, dy = q.y + 0.9 - y, dz = q.z - z, d = Math.hypot(dx, dy, dz); if (d > r + 1.2) continue;
      const f = 1 - d / (r + 1.2); const hd = Math.hypot(dx, dz) || 1;
      const self = owner && q === owner;
      const amt = self ? dmg * f * 0.35 : dmg * f;
      if (!self && owner && q.team === owner.team && !q.dummy) { // đồng đội: chỉ hất
        q.vx += dx / hd * 8 * f * kbMul; q.vz += dz / hd * 8 * f * kbMul; q.vy = Math.max(q.vy, 6 * f * kbMul); q.onGround = false; continue; }
      const kb = (1.2 + f * 1.6) * kbMul;
      this.damage(q, amt, self ? null : owner, cause, [dx / hd, dz / hd], 0, false);
      q.vx += dx / hd * 7 * kb * f; q.vz += dz / hd * 7 * kb * f; q.vy = Math.max(q.vy, (dy > -0.5 ? 9.5 : 5) * f * kbMul + 2); q.onGround = false;
      if (self) { q.fallFrom = q.y; }
    }
    this.fx.explosion(x, y, z, r, cause);
  }
  stepTnt(dt) {
    for (const t of this.tnts) {
      t.fuse -= dt;
      if (t.fuse <= 0) { this.explode(t.x, t.y + 0.5, t.z, 4.2, 9, 1, t.owner, 'tnt', 1.2); t.dead = true; }
    }
    this.tnts = this.tnts.filter((t) => !t.dead);
  }
  stepDrops(dt) {
    const w = this.world;
    for (const d of this.drops) {
      d.t += dt; if (d.dead) continue;
      // lực hút: vật phẩm bay về người chơi đứng gần (nhặt mượt như thể loại gốc)
      if (d.t > 0.25) {
        let best = null, bd = 2.6; for (const p of this.players) { if (!p.alive || p.dummy) continue; const dd = Math.hypot(p.x - d.x, p.z - d.z); if (dd < bd && d.y > p.y - 1.2 && d.y < p.y + 2.4) { bd = dd; best = p; } }
        if (best) { const k = Math.min(1, dt * (5 + (2.6 - bd) * 6)); d.x += (best.x - d.x) * k; d.z += (best.z - d.z) * k; d.y += (best.y + 0.4 - d.y) * k * 0.6; d.vy = Math.max(d.vy, 0); continue; }
      }
      d.vy -= 20 * dt; const ny = d.y + d.vy * dt;
      if (w.solidAt(Math.floor(d.x), Math.floor(ny), Math.floor(d.z))) { d.vy = 0; d.y = Math.floor(ny) + 1; } else d.y = ny;
      if (d.y < this.voidY) d.dead = true;
    }
    if (this.tick % 20 === 0) this.drops = this.drops.filter((d) => !d.dead);
  }
  pile(id, x, y, z) { let n = 0; for (const d of this.drops) if (!d.dead && d.id === id && Math.abs(d.x - x) < 1.2 && Math.abs(d.z - z) < 1.2 && Math.abs(d.y - y) < 2) n += d.n; return n; }
  spawnDrop(id, x, y, z, n = 1) {
    // gộp vào đống gần đó
    for (const d of this.drops) if (!d.dead && d.id === id && Math.abs(d.x - x) < 0.6 && Math.abs(d.z - z) < 0.6 && Math.abs(d.y - y) < 1.5) { d.n += n; return d; }
    const d = { id, n, x: x + (this.rnd() - 0.5) * 0.5, y, z: z + (this.rnd() - 0.5) * 0.5, vy: 2, t: 0, spin: this.rnd() * 6 }; this.drops.push(d); return d;
  }
  stepGens(dt) {
    const r = this.genRate;
    for (const g of this.gens) {
      if (g.kind === 'team') {
        const T = this.teams[g.team]; if (!T || (!T.alive && !T.players.some((p) => p.alive))) continue;
        const f = [1, 1.5, 2, 2.5, 3][T.upg.forge] * r;
        g.ti -= dt * f; g.tg -= dt * f;
        if (g.ti <= 0) { g.ti = 1.25; if (this.pile('iron', g.x, g.y, g.z) < 48) this.spawnDrop('iron', g.x, g.y, g.z); }
        if (g.tg <= 0) { g.tg = 7; if (this.pile('gold', g.x, g.y, g.z) < 12) this.spawnDrop('gold', g.x, g.y, g.z); }
        if (T.upg.forge >= 3) { g.te -= dt * r; if (g.te <= 0) { g.te = 50; if (this.pile('gem', g.x, g.y, g.z) < 2) this.spawnDrop('gem', g.x, g.y, g.z); } }
      } else {
        g.t -= dt * r; if (g.t <= 0) {
          const per = g.kind === 'crys' ? [0, 30, 22, 15][g.tier] : [0, 55, 40, 28][g.tier]; g.t = per; g.per = per;
          const cap = g.kind === 'crys' ? 4 : 3; if (this.pile(g.kind, g.x, g.y, g.z) < cap) { this.spawnDrop(g.kind, g.x, g.y + 0.5, g.z); this.fx.genPop(g); }
        }
      }
    }
  }
  stepTeams(dt) {
    for (const T of this.teams) { if (!T) continue; T.trapCd -= dt; }
  }
  triggerTrap(T, intruder) {
    const tid = T.traps.shift(); T.trapCd = 4;
    if (tid === 'alarm') { delete intruder.eff.invis; intruder.eff.revealed = 8; }
    if (tid === 'slow') { intruder.eff.slow = 6; intruder.eff.blind = 6; }
    if (tid === 'counter') { for (const p of T.players) if (p.alive) p.eff.boost = 10; }
    if (tid === 'mine') { const tg = this.map.teams[T.id]; const dx = intruder.x - tg.c[0], dz = intruder.z - tg.c[2], d = Math.hypot(dx, dz) || 1; this.damage(intruder, 6, null, 'trap', [dx / d, dz / d], 1.4); }
    this.fx.trap(T.id, intruder, tid);
  }
  checkWin() {
    if (this.over) return;
    const alive = [];
    for (const T of this.teams) {
      if (!T) continue;
      const any = T.players.some((p) => p.alive || (p.respawnT > 0 && !p.elim));
      if (T.alive && !any && !T.bed) { T.alive = false; T.place = alive.length; T.elimT = this.time; this.fx.teamOut(T.id); }
      if (T.alive) alive.push(T.id);
    }
    // xếp hạng: đội bị loại sớm hơn đứng sau
    if (alive.length <= 1 && !this.cfg.noWin) this.finish(alive.length ? alive[0] : -1);
  }
  finish(w) { if (this.over) return; this.over = true; this.winner = w; this.fx.gameOver(w); }
  // xếp hạng đội: thắng = 1, rồi theo thời điểm bị loại (muộn hơn = cao hơn)
  rank(team) {
    const T = this.teams[team]; if (!T) return 0; if (this.winner === team) return 1;
    const outs = this.teams.filter((x) => x && x.id !== this.winner).sort((a, b) => (b.alive ? 1e9 : b.elimT) - (a.alive ? 1e9 : a.elimT));
    return 2 + outs.indexOf(T);
  }
}
