// Bed War – mô phỏng trận đấu: người chơi, vật lý, chiến đấu, đạn, máy tạo tài nguyên, luật thắng thua
import { World, genMap, G } from './world.js';
import { B, BLOCKS, ITEMS, SHOP, TOOL_TIERS, ARMOR, UPGRADES, TRAPS, TRAP_COST, TEAMS, PHASES, GEAR, woolOf } from './data.js';
import { clamp, lookDir, angDiff, rngOf } from './math.js';

const IDLE = { mx: 0, mz: 0 };
const STEP = { x: 0, y: 0, z: 0, hw: 0.3, h: 1.8 };
const NOFX = new Proxy({}, { get: () => () => {} });
export const GRAV = 28, JUMP = 8.6, WALK = 4.3, SPRINT = 5.7, SNEAK = WALK * 0.3, REACH_B = 4.6; // [move] ngồi = 30 % tốc độ đi như thể loại gốc
export const EDGE = { STEP: 0.6, BACK: 0.05 }; // [move] giữ mép khi ngồi: dò khối đỡ trong 0,6 khối dưới chân, lùi từng 0,05 khối theo X rồi Z rồi cả hai
// [combat] luật đánh kiểu PvP khối cổ điển: bấm = vung (không thanh nạp), miễn thương 0,5 s mỗi nạn nhân,
// hất = nửa vận tốc cũ + xung đẩy ra xa người đánh + nhấc nhẹ; đòn chạy / phù phép hất cộng thêm theo hướng nhìn người đánh
export const COMBAT = {
  IFRAME: 0.5, HURT: 0.3, // miễn thương sau đòn trúng; thời gian chớp đỏ
  KB_H: 8.0, KB_V: 7.9, // xung hất cơ bản (khối/giây) ngang / đứng (tối đa)
  KB_XH: 7.2, KB_XV: 1.8, // mỗi cấp hất thêm (đòn chạy = 1 cấp)
  KB_DRAG: 1.9, KB_AIR: 0.85, // lực cản ngang khi đang bay vì bị hất; phần điều khiển trên không còn lại
  CRIT: 1.5, BLOCK: 0.5, BLOCK_SPD: 0.3, // chí mạng khi đang rơi; đỡ kiếm giảm nửa sát thương, đi chậm
  GAP: 0.0625, HOLD_TOUCH: 0.11, HOLD_MOUSE: 0.2, // khoảng cách tối thiểu giữa 2 cú vung; giữ nút = tự vung (cảm ứng ~9/s, chuột ~5/s)
  REACH_ASSIST: 0.35, BOW_T: 1.0, SPRINT_LOCK: 0.8, // tầm với thêm (cảm ứng); thời gian kéo cung căng; khoá chạy sau đòn chạy (nhả tiến = chạy lại)
  // [cmb] bù trễ mạng (chủ phòng): đòn của người ở máy khác được xét theo vị trí kẻ địch lúc người đó NHÌN thấy (lùi lại tối đa LAG_MAX giây)
  LAG_DEF: 0.1, LAG_MAX: 0.7, HIST: 50, // mặc định = độ trễ vẽ người khác (INTERP); [w42] tối đa 0,7 s (mạng xa ~250 ms giật + mất gói + độ trễ vẽ), lịch sử 50 nhịp (0,83 s)
};
// [tgplay] đặt khối như thể loại gốc: mỗi cú bấm đặt ngay 1 khối (bấm nhanh liên tiếp vẫn đặt đủ, cách nhau ≥ GAP), giữ nút = tự đặt mỗi REPEAT giây (5 khối/giây)
export const PLACE = { FIRST: 0.3, REPEAT: 0.2, GAP: 0.06, BUF: 0.15 }; // FIRST: chờ trước lần lặp đầu (chạm hơi lâu không ra 2 khối)
// [combat] lực cung theo thời gian kéo (đường cong thể loại gốc): f = (t² + 2t) / 3
export const bowPower = (t) => { const k = Math.min(1, Math.max(0, t)); return Math.min(1, (k * k + 2 * k) / 3); };
// [combat] vũ khí đỡ được (kiếm)
export const canBlock = (it) => !!it && it.kind === 'melee' && it.slot === 'sword';
const isLight = (it) => !(it.cd > 0.5) && !it.rapid; // cưa đĩa (rapid) giữ nhịp riêng
// [gear2] đòn kiểu rìu làm hỏng khiên 5 s; loại đòn khiên chặn được; đạn khiên làm chệch; hiệu ứng xấu sữa thanh tẩy xoá được
export const isAxe = (it) => !!it && (it.kind === 'axe' || it.id === 'baxe' || it.id === 'hammer');
const SHIELDABLE = new Set(['melee', 'saw', 'golem', 'hawk']);
const DEFLECT = new Set(['arrow', 'bolt', 'pebble', 'javelin', 'knife', 'taxe', 'tbolt', 'trident', 'boomer', 'ice', 'snow']);
export const BAD_EFF = ['slow', 'blind', 'burn', 'venom', 'frozen', 'rooted', 'sunder', 'fatigue', 'flash', 'revealed', 'shieldOff'];
const RES_ITEMS = ['iron', 'gold', 'crys', 'gem'];
const REPL = new Uint8Array(256); for (let i = 0; i < BLOCKS.length; i++) { const k = BLOCKS[i]; if (k && k.thru && !k.solid) REPL[i] = 1; } // [flow] khối đặt được đè lên (cây cỏ, nước/dung nham chảy)
const AR_COL = { fire: [1, 0.5, 0.1], ice: [0.5, 0.9, 1], venom: [0.45, 0.95, 0.3], blast: [1, 0.25, 0.2], warp: [0.75, 0.5, 1] };
const RES_COL = [[0.88, 0.9, 0.94], [1, 0.8, 0.2], [0.37, 0.91, 1], [0.22, 0.88, 0.48]];

// giao tia với một cặp mặt phẳng (không cấp phát): SLAB = [t0, t1]
const SLAB = new Float64Array(2);
// [perf] lọc tại chỗ (không cấp phát mảng mới mỗi bước mô phỏng); kết quả va chạm dùng lại
function keep(a, f) { let n = 0; for (let i = 0; i < a.length; i++) { const v = a[i]; if (f(v)) a[n++] = v; } a.length = n; return a; }
const notDead = (v) => !v.dead;
const MB = { hitX: false, hitY: false, hitZ: false, ground: false }, MB2 = { hitX: false, hitY: false, hitZ: false, ground: false };
const RO = [0, 0, 0], RD = [0, 0, 0];
const UNST = [1, 0, -1, 0, 0, 1, 0, -1, 0.7071, 0.7071, -0.7071, 0.7071, 0.7071, -0.7071, -0.7071, -0.7071]; // [move] hướng đẩy ra khi kẹt khối
function slab(oa, da, a0, a1) {
  if (Math.abs(da) < 1e-9) return oa >= a0 && oa <= a1;
  let ta = (a0 - oa) / da, tb = (a1 - oa) / da; if (ta > tb) { const s = ta; ta = tb; tb = s; }
  if (ta > SLAB[0]) SLAB[0] = ta; if (tb < SLAB[1]) SLAB[1] = tb; return SLAB[0] <= SLAB[1];
}
export class Game {
  constructor(cfg, fx) {
    this.cfg = cfg; this.fx = fx || NOFX; this.rnd = rngOf((cfg.seed || 1) * 977 + 13);
    this.world = new World(cfg.sx || 128, 64, cfg.sz || 128);
    this.players = []; this.drops = []; this.projs = []; this.tnts = []; this.gens = []; this.ents = []; this.clouds = []; this.builds = []; this.temps = []; this.time = 0; this.phase = 0; this.over = false; this.winner = -1;
    this.teams = []; this.tick = 0; this.nextId = 1; this.stats = { blocks: 0, broken: 0 };
    if (cfg.build) { this.map = cfg.build(this.world, this); }
    else this.map = genMap(this.world, cfg.theme || 0, cfg.nTeams || 2, cfg.seed || 1, cfg);
    this.voidY = cfg.voidY != null ? cfg.voidY : G - 26;
    const order = this.map.order || [];
    for (const ti of order) {
      const tg = this.map.teams[ti];
      this.teams[ti] = { id: ti, bed: !!tg.bed && !cfg.noBeds, alive: true, upg: { sharp: 0, prot: 0, haste: 0, forge: 0, pool: 0, feather: 0, thorns: 0, dome: 0, hawk: 0, power: 0, dragon: 0 }, domeT: 0, traps: [], trapCd: 0, players: [], place: 0, elimT: 0 };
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
      mine: null, draw: 0, xbowT: 0, placeCd: 0, useCd: 0, useBuf: 0, placeAge: 9, usedEdge: false, aimDir: null, sneak: false, sprint: false, fallFrom: null, lastHit: null, lastHitT: 0, kills: 0, finals: 0, beds: 0, deaths: 0, dmgDealt: 0, placed: 0, brokenB: 0,
      ctl: { mx: 0, mz: 0, jump: false, sneak: false, sprint: false, attack: false, use: false }, prev: { attack: false, use: false }, walkT: 0, grapple: null, combatT: 99, regenT: 0, slamArmed: false, spawnProt: 0, elim: false, ghostT: 0, shieldUp: false, outT: 0, stepT: 0, atkBuf: 0, sprintLock: 0, kbT: 0, zoom: false, dashT: 0, dotT: 0, padSafe: false, boots: 0, shIfr: 0, shWalk: 0.6, mag: 0, recall: null };
    if (o.start != null) p.startKit = o.start;
    this.players.push(p); if (this.teams[p.team]) this.teams[p.team].players.push(p);
    this.spawn(p, true);
    return p;
  }
  spawn(p, first) {
    const tg = this.map.teams[p.team]; const sp = (p.dummy && p.dpos) ? p.dpos : tg.spawn;
    const k = this.teams[p.team] ? this.teams[p.team].players.indexOf(p) : 0;
    p.x = sp[0] + (k % 2) * 0.8 - 0.4 * (k > 0); p.y = sp[1]; p.z = sp[2] + ((k >> 1) % 2) * 0.8; p.yaw = sp[3] || 0; p.pitch = 0;
    p.px = p.x; p.py = p.y; p.pz = p.z; p.atkBuf = 0; p.lastDmg = 1e9; p.blocking = false; p.holdT = 0; p.kbT = 0; if (p.ctl && p.ctl.clicks) p.ctl.clicks = 0; p.useBuf = 0; p.aimDir = null; if (p.ctl && p.ctl.uses) p.ctl.uses = 0; // [combat] [tgplay]
    p.vx = p.vy = p.vz = 0; p.hp = p.maxHp; p.absorb = 0; p.alive = true; p.eff = {}; p.mine = null; p.draw = 0; p.grapple = null; p.fallFrom = null; p.spawnProt = first ? 0 : 2.5; p.iframe = 0.5; p.shieldUp = false; p.recall = null; p.mag = 0; p.zoom = false; p.dashT = 0; p.padSafe = false;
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
  heldItem(p) { const s = p.inv[p.sel]; return s && !s.out ? ITEMS[s.id] : ITEMS.fist; } // vũ khí đang bay (đinh ba/phi đao) → tay không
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
    if (e.boots) return p.boots === e.boots; // [gear2] giày: mua đôi khác = thay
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
    else if (e.boots) { p.boots = e.boots; }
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
    if (uid === 'dome') T.domeT = GEAR.domeT;
    if (uid === 'hawk') this.addHawk(p.team);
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
    let net = false;
    for (const p of this.players) {
      if (p.netCtl) net = true;
      if (!p.alive) { if (p.respawnT > 0) { p.respawnT -= dt; if (p.respawnT <= 0) this.spawn(p); } continue; }
      if (p.bot && !p.dummy) p.bot.think(dt);
      if (!p.netCtl) this.playerStep(p, dt); // [online] người chơi ở máy khác: bước theo từng gói điều khiển (online.js)
    }
    this.lagOn = net || !!this.cfg.lagComp; if (this.lagOn) this.record();
    this.stepProjs(dt); this.stepTnt(dt); this.stepDrops(dt); this.stepGens(dt); this.stepTeams(dt); this.stepGear(dt);
    if (this.tick % 30 === 0) this.checkWin();
  }
  phaseEvent(ph) {
    const ev = ph.ev; this.fx.announce([ph.vi, ph.en], null, '#ffd24a');
    for (const g of this.gens) { if (ev === 'crys2' && g.kind === 'crys') g.tier = 2; if (ev === 'crys3' && g.kind === 'crys') g.tier = 3; if (ev === 'gem2' && g.kind === 'gem') g.tier = 2; if (ev === 'gem3' && g.kind === 'gem') g.tier = 3; }
    if (ev === 'bedsgone') for (const T of this.teams) if (T && T.bed) this.destroyBed(T.id, null, true);
    if (ev === 'sudden') { this.sudden = true; this.spawnDragons(); }
    if (ev === 'end') this.timeUp();
  }
  timeUp() { let best = -1, bs = -1; for (const T of this.teams) { if (!T || !T.alive) continue; const s = T.players.filter((p) => p.alive || p.respawnT > 0).length * 100 + T.players.reduce((a, p) => a + p.kills + p.finals * 2, 0); if (s > bs) { bs = s; best = T.id; } } this.finish(best); }
  // ---------- từng người chơi ----------
  playerStep(p, dt) {
    const c = p.ctl, it = this.heldItem(p), slot = this.held(p);
    for (const k in p.eff) { p.eff[k] -= dt; if (p.eff[k] <= 0) delete p.eff[k]; }
    p.cd -= dt; p.placeCd -= dt; p.useCd -= dt; p.hurtT -= dt; p.iframe -= dt; p.swingT -= dt; p.combatT += dt; p.spawnProt -= dt; p.xbowT -= dt;
    p.sprintLock -= dt; p.kbT -= dt;
    p.holdT -= dt; p.blockOff -= dt; p.useBuf -= dt; p.placeAge += dt; p.shIfr -= dt; // [tgplay]
    if (p.sprintLock > 0 && !(c.mz > 0.3)) p.sprintLock = 0; // nhả phím tiến = chạy lại được ngay (W-tap)
    p.sneak = !!c.sneak; p.sprint = !!c.sprint && c.mz > 0.3 && !p.sneak && !p.eff.slow && !(p.sprintLock > 0) && !p.blocking;
    // hồi máu
    const T = this.teams[p.team];
    p.regenT += dt;
    const home = T && Math.hypot(p.x - this.map.teams[p.team].c[0], p.z - this.map.teams[p.team].c[2]) < 11;
    const rate = p.eff.regen ? 0.5 : (T && T.upg.pool && home) ? 1.0 : p.combatT > 6 ? 3.5 : 99;
    if (!this.sudden && !p.eff.venom && p.regenT >= rate && p.hp < p.maxHp) { p.regenT = 0; p.hp = Math.min(p.maxHp, p.hp + 1); }
    // [arsenal] sát thương theo thời gian (bỏng / độc)
    if (p.eff.burn || p.eff.venom) { p.dotT += dt; if (p.dotT >= 1) { p.dotT = 0;
      if (p.eff.burn) { this.damage(p, 1, p.burnBy && p.burnBy.alive !== undefined ? p.burnBy : null, 'burn'); this.fx.burst(p.x, p.y + 1, p.z, [1, 0.5, 0.1], 6, 1.5, 0.09, -0.4, 0.5, true); }
      if (p.eff.venom && p.hp > 1.5) { this.damage(p, 1, p.venomBy || null, 'venom'); this.fx.burst(p.x, p.y + 1.2, p.z, [0.45, 0.9, 0.25], 5, 1.2, 0.08, -0.3, 0.6, true); } } }
    else p.dotT = 0;
    if (!p.alive) return;
    // [arsenal] đóng băng: không đi, không đánh
    if (p.eff.frozen) { c.mx = 0; c.mz = 0; c.jump = false; c.attack = false; c.use = false; if (c.clicks) c.clicks = 0; }
    // khiên (chuỳ xích làm rơi khiên vài giây)
    p.shieldUp = it.kind === 'shield' && c.use && !p.eff.shieldOff; p.shWalk = it.walk || 0.6;
    if (p.recall) this.recallStep(p, dt); if (!p.alive) return;
    // [combat] đỡ kiếm: giữ nút phụ khi cầm kiếm (bấm đánh = tạm hạ kiếm để ra đòn – "đỡ-đánh")
    p.blocking = canBlock(it) && !!c.use && !(p.blockOff > 0) && !p.eff.frozen;
    p.zoom = !!it.zoom && c.use;
    if (p.dashT > 0) this.dashStep(p, dt);
    this.physics(p, dt);
    if (!p.alive) return;
    // hành động
    // [combat] mỗi cú bấm được đếm (c.clicks) để bấm nhanh trong cùng một khung không bị mất; bot cũ dùng cạnh lên của c.attack
    let aPress = c.attack && !p.prev.attack; if (c.clicks != null) { aPress = c.clicks > 0; if (aPress) c.clicks--; }
    // [tgplay] cú bấm nút phụ được đếm (c.uses) như cú đánh: chạm rất nhanh, nhả trước khi mô phỏng kịp chạy vẫn tính
    let uPress = c.use && !p.prev.use; if (c.uses != null) { uPress = c.uses > 0 || (uPress && !p.usedEdge); if (c.uses > 0) { c.uses--; p.usedEdge = true; } if (!c.use) p.usedEdge = false; }
    const aRel = !c.attack && p.prev.attack, uRel = !c.use && p.prev.use;
    const ranged = it.kind === 'bow' || it.kind === 'xbow' || it.kind === 'throw' || it.kind === 'wand' || it.kind === 'hook';
    if (ranged) {
      const hold = c.attack || c.use, press = aPress || uPress, rel = (aRel && !c.use) || (uRel && !c.attack);
      if (it.kind === 'bow') { if (hold && this.hasAmmo(p)) p.draw = Math.min(1, p.draw + dt / COMBAT.BOW_T); else if (rel && p.draw > 0.1) { this.shootArrow(p, bowPower(p.draw), false, it); p.draw = 0; } else if (!hold) p.draw = 0; }
      else if (it.kind === 'xbow' && it.mag) { // [gear2] nỏ liên châu: giữ = bắn liên tiếp hết băng rồi nạp; để yên 1,2 s thì tự nạp đầy
        if (p.xbowT <= -1.2) p.mag = it.mag;
        if ((press || (it.auto && hold)) && p.xbowT <= 0 && this.hasAmmo(p)) { if (!(p.mag > 0)) p.mag = it.mag; this.shootArrow(p, 1, true, it); p.mag--; p.xbowT = p.mag > 0 ? it.rate : it.reload; } }
      else if (it.kind === 'xbow') { const fire = it.zoom ? aPress : press; if (fire && p.xbowT <= 0 && this.hasAmmo(p)) { this.shootArrow(p, 1, true, it); p.xbowT = it.reload || 1.3; } }
      else if (press && p.useCd <= 0) this.useItem(p, it, slot);
      p.mine = null;
    } else {
      // [combat] mỗi cú bấm = một cú vung (trúng hay hụt); bấm trong lúc vũ khí nặng chưa hồi thì được đệm lại
      if (aPress) p.atkBuf = 0.15; else p.atkBuf -= dt;
      const press = p.atkBuf > 0 && p.cd <= 0;
      if (press && p.blocking) { p.blocking = false; p.blockOff = 0.12; } // đỡ-đánh
      if (c.attack || press) this.attackHold(p, it, press, dt, c.attack);
      else p.mine = null;
      if ((c.use || uPress || p.useBuf > 0) && !p.blocking) this.useHold(p, it, slot, uPress, dt); // [tgplay] cú bấm đã nhả / đang chờ vẫn được xử lý
    }
    p.prev.attack = c.attack; p.prev.use = c.use;
    // nhặt đồ (vật phẩm đã bay tới gần nhờ lực hút)
    for (const d of this.drops) { if (d.dead || d.t < 0.25) continue; if (Math.abs(d.x - p.x) < 1.4 && Math.abs(d.z - p.z) < 1.4 && d.y > p.y - 1 && d.y < p.y + 2.2) { this.give(p, d.id, d.n); d.dead = true; this.fx.pickup(p, d); if (d.gt === p.team + 1) this.genSplit(p, d); } }
    // bẫy đội (kẻ địch vào đảo)
    for (const T2 of this.teams) {
      if (!T2 || T2.id === p.team || !T2.traps.length || T2.trapCd > 0 || p.eff.trapImm) continue; // [gear2] sữa thanh tẩy: miễn bẫy đảo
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
    if (p.eff.speed) spd *= 1.3; if (p.eff.boost) spd *= 1.35; if (p.eff.slow) spd *= 0.5; if (p.shieldUp) spd *= p.shWalk || 0.6; if (p.boots === 2) spd *= 0.95; if (p.draw > 0) spd *= 0.55; if (p.blocking) spd *= COMBAT.BLOCK_SPD; if (p.bridgeT > 0) { p.bridgeT -= dt; spd = Math.min(spd, 1.9); }
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    let mx = c.mx || 0, mz = c.mz || 0; if (p.eff.rooted || p.eff.frozen) { mx = 0; mz = 0; } const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const tx = (fx * mz + rx * mx) * spd, tz = (fz * mz + rz * mx) * spd;
    const below = w.get(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z));
    const slip = below && BLOCKS[below].slip;
    const acc = p.onGround ? (slip ? 2.5 : 16) : 2.6; // đang bị hất: khó bẻ lái giữa không trung
    if (p.dashT > 0) { /* [arsenal] lướt chém: vận tốc đã đặt trong dashStep */ }
    else if (p.grapple) {
      const g = p.grapple; g.t -= dt; const dx = g.x - p.x, dy = g.y - p.y, dz = g.z - p.z, d = Math.hypot(dx, dy, dz);
      if (d < 1.5 || g.t <= 0) p.grapple = null; else { const s = 19; p.vx += (dx / d * s - p.vx) * Math.min(1, dt * 7); p.vy += (dy / d * s + 3 - p.vy) * Math.min(1, dt * 7); p.vz += (dz / d * s - p.vz) * Math.min(1, dt * 7); }
    } else {
      // gia tốc về vận tốc mong muốn; trong không trung giữ quán tính (hất văng bay xa)
      const k = Math.min(1, dt * acc);
      if (p.kbT > 0 && !p.onGround) { // [combat] đang bay vì bị hất: lực cản không khí như thể loại gốc, chỉ điều khiển nhẹ
        const kd = 1 - Math.exp(-dt * COMBAT.KB_DRAG), a = ml > 0.05 ? COMBAT.KB_AIR : 0; p.vx += (tx * a - p.vx) * kd; p.vz += (tz * a - p.vz) * kd; }
      else if (p.onGround || ml > 0.05) { p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k; }
      else { p.vx *= 1 - dt * 0.3; p.vz *= 1 - dt * 0.3; }
    }
    p.vy -= GRAV * dt; if (p.vy < -55) p.vy = -55;
    if (c.jump && p.onGround && !idle && !p.eff.rooted && !p.eff.frozen) { p.vy = JUMP * (p.eff.jump || p.eff.boost ? 1.28 : 1) * (T && T.upg.feather ? 1.06 : 1) * (p.boots === 1 ? 1.07 : 1); p.onGround = false; if (p.sprint) { p.vx += fx * 1.2; p.vz += fz * 1.2; } }
    let dx = p.vx * dt, dz = p.vz * dt; const dy = p.vy * dt;
    // [move] ngồi xổm: không bước khỏi mép – thuật toán "lùi khỏi mép" của thể loại gốc: hộp chân phải còn chạm một khối đỡ (trong 0,6 khối dưới chân,
    // nên bước xuống giường / bẫy thấp được, xuống hẳn 1 khối thì không). Cắt từng trục riêng (X, rồi Z, rồi chéo) theo bước 0,05 → nghiêng ra ngoài
    // mép tới ~0,3 khối, lùi bắc cầu được, đi chéo / đi ngang vẫn trượt dọc mép. Đang bay lên (nhảy, bị hất) thì không giữ – bị hất vẫn văng khỏi mép được.
    if ((p.sneak || c.edge) && !p.grapple && !(p.dashT > 0) && dy <= 0 && (dx || dz) && this.aboveGround(p)) {
      const dx0 = dx, dz0 = dz, E = EDGE.BACK, x = p.x, z = p.z;
      while (dx !== 0 && !this.edgeSup(p, x + dx, z)) dx = Math.abs(dx) <= E ? 0 : dx - Math.sign(dx) * E;
      while (dz !== 0 && !this.edgeSup(p, x, z + dz)) dz = Math.abs(dz) <= E ? 0 : dz - Math.sign(dz) * E;
      while (dx !== 0 && dz !== 0 && !this.edgeSup(p, x + dx, z + dz)) { dx = Math.abs(dx) <= E ? 0 : dx - Math.sign(dx) * E; dz = Math.abs(dz) <= E ? 0 : dz - Math.sign(dz) * E; }
      if (dx !== dx0) p.vx = dx / dt; if (dz !== dz0) p.vz = dz / dt;
    }
    // [move] kẹt trong khối (ảnh chụp mạng / khối người khác vừa đặt trùng chỗ mình dự đoán…): đẩy ra chỗ trống gần nhất (lên trên ≤ 1 khối, hoặc
    // ngang ≤ 0,8 khối); không có chỗ thì cho đi xuyên ra như thể loại gốc (va chạm bỏ qua khối đang chồng lên), không rơi xuyên xuống
    const ghost = w.boxHits(p.x, p.y, p.z, p.hw, p.h) && !this.unstick(p);
    const wasGround = p.onGround; const y0 = p.y, x0 = p.x, z0 = p.z;
    const r = ghost ? this.ghostMove(p, dx, dz) : w.moveBox(p, dx, dy, dz, MB);
    // bước lên bậc thấp (giường, bẫy gai…) ≤ 0,6 khối mà không cần nhảy
    if ((r.hitX || r.hitZ) && wasGround && !p.grapple && (dx || dz)) {
      const S = STEP; S.x = x0; S.y = y0 + 0.6; S.z = z0; S.hw = p.hw; S.h = p.h;
      if (!w.boxHits(S.x, S.y, S.z, S.hw, S.h)) {
        w.moveBox(S, dx, 0, dz, MB2); w.moveBox(S, 0, -0.62, 0, MB2);
        const gain = Math.hypot(S.x - x0, S.z - z0) - Math.hypot(p.x - x0, p.z - z0);
        if (gain > 0.01 && S.y > y0 + 0.05 && S.y <= y0 + 0.61 && !w.boxHits(S.x, S.y, S.z, S.hw, S.h)) { p.stepUp = (p.stepUp || 0) + (S.y - p.y); p.x = S.x; p.y = S.y; p.z = S.z; r.hitY = true; p.vy = 0; r.hitX = Math.abs(S.x - x0) < Math.abs(dx) * 0.5 && r.hitX; r.hitZ = Math.abs(S.z - z0) < Math.abs(dz) * 0.5 && r.hitZ; }
      }
    }
    if (r.hitX) p.vx = 0; if (r.hitZ) p.vz = 0;
    if (r.hitY) { if (p.vy < 0) { p.onGround = true; if (p.kbT < 1.1) p.kbT = 0; } p.vy = 0; } else p.onGround = false;
    // tự nhảy (cảm ứng / bot): đụng khối 1 tầng khi đang đi
    if ((r.hitX || r.hitZ) && p.onGround && (c.autoJump) && ml > 0.2 && !p.sneak) {
      const ax = Math.floor(p.x + Math.sign(tx) * 0.6), az = Math.floor(p.z + Math.sign(tz) * 0.6), ay = Math.floor(p.y);
      if ((w.solidAt(ax, ay, Math.floor(p.z)) || w.solidAt(Math.floor(p.x), ay, az)) && !w.solidAt(ax, ay + 1, az) && !w.solidAt(Math.floor(p.x), ay + 2, Math.floor(p.z))) { p.vy = JUMP; p.onGround = false; }
    }
    // rơi
    if (!p.onGround) { if (p.fallFrom == null || p.y > p.fallFrom) p.fallFrom = Math.max(p.y, p.fallFrom == null ? p.y : p.fallFrom); }
    else if (p.fallFrom != null) { const fd = p.fallFrom - p.y; p.fallFrom = null; if (p.padSafe) { p.padSafe = false; if (fd > 1.2) this.fx.land(p, Math.min(fd, 3)); } else if (fd > 3.6 && !idle) { let dmg = (fd - 3) * (T && T.upg.feather ? 0.5 : 1); if (p.boots === 1) dmg = fd < 10 ? 0 : dmg * 0.5; if (dmg >= 1) this.damage(p, Math.floor(dmg), null, 'fall'); this.fx.land(p, fd); } else if (fd > 1.2) this.fx.land(p, fd); }
    if (p.onGround && p.vy === 0 && p.grapple == null) p.slamArmed = false;
    // bước chân
    const sp = Math.hypot(p.vx, p.vz); if (p.onGround && sp > 0.5) { p.walkT += sp * dt; p.stepT += sp * dt; if (p.stepT > 1.9) { p.stepT = 0; this.fx.step(p, below); } } else p.walkT *= 0.9;
    // rơi xuống hư không
    if (p.y < this.voidY && !idle) this.kill(p, p.lastHit && this.time - p.lastHitT < 12 ? p.lastHit : null, 'void');
    if (p.y > 80) p.vy = Math.min(p.vy, 0);
  }
  unstick(p) {
    const w = this.world, hw = p.hw, h = p.h, x = p.x, y = p.y, z = p.z;
    const up = (k0, k1) => { for (let k = k0; k <= k1; k++) { const ny = y + k * 0.05; if (!w.boxHits(x, ny, z, hw, h)) { p.y = ny; p.vy = Math.max(0, p.vy); return true; } } return false; };
    if (up(1, 12)) return true; // chân lấn vào khối (≤ 0,6): bước lên
    for (let k = 1; k <= 16; k++) { const d = k * 0.05; for (let a = 0; a < 8; a++) { const nx = x + UNST[a * 2] * d, nz = z + UNST[a * 2 + 1] * d; if (!w.boxHits(nx, y, nz, hw, h)) { p.x = nx; p.z = nz; return true; } } }
    return up(13, 21);
  }
  ghostMove(p, dx, dz) { p.x += dx; p.z += dz; p.vy = 0; MB.hitX = MB.hitZ = false; MB.hitY = true; MB.ground = true; return MB; }
  // [move] có khối đặc chạm hộp chân dời tới (x, z), hạ xuống EDGE.STEP (khối đỡ khi ngồi)
  edgeSup(p, x, z) { return this.world.boxHits(x, p.y - EDGE.STEP, z, p.hw, EDGE.STEP - 1e-4); }
  // [move] đang "trên mặt đất" theo nghĩa giữ mép: chạm đất, hoặc vừa hụt chân chưa tới 0,6 khối mà dưới chân vẫn có khối
  aboveGround(p) { return p.onGround || (p.fallFrom != null && p.fallFrom - p.y < EDGE.STEP && p.vy <= 0 && this.edgeSup(p, p.x, p.z)); }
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
  // [cmb] lịch sử vị trí (vòng đệm, không cấp phát): [t, x, y, z] × HIST – chỉ chạy khi có người chơi ở máy khác (lagOn)
  record() {
    const N = COMBAT.HIST, t = this.time;
    for (const q of this.players) { if (!q.alive) { q._hn = 0; continue; } const h = q._h || (q._h = new Float64Array(N * 4)); const i = ((q._hi = ((q._hi || 0) + 1) % N)) * 4; h[i] = t; h[i + 1] = q.x; h[i + 2] = q.y; h[i + 3] = q.z; q._hn = Math.min(N, (q._hn || 0) + 1); }
  }
  // vị trí của q vào lúc t (nội suy giữa 2 mẫu gần nhất); false nếu lịch sử không phủ tới (vừa hồi sinh…)
  posAt(q, t, out) {
    const h = q._h, n = q._hn | 0, N = COMBAT.HIST; if (!h || n < 2) return false;
    let j = q._hi; let nt = h[j * 4], nx = h[j * 4 + 1], ny = h[j * 4 + 2], nz = h[j * 4 + 3];
    if (t >= nt) { out[0] = nx; out[1] = ny; out[2] = nz; return true; }
    for (let k = 1; k < n; k++) { j = (j - 1 + N) % N; const pt = h[j * 4]; if (pt <= t) { const f = nt > pt ? (t - pt) / (nt - pt) : 0; out[0] = h[j * 4 + 1] + (nx - h[j * 4 + 1]) * f; out[1] = h[j * 4 + 2] + (ny - h[j * 4 + 2]) * f; out[2] = h[j * 4 + 3] + (nz - h[j * 4 + 3]) * f; return true; } nt = pt; nx = h[j * 4 + 1]; ny = h[j * 4 + 2]; nz = h[j * 4 + 3]; }
    return false;
  }
  // chọn mục tiêu cận chiến có bù trễ: người ở máy khác đánh theo những gì họ thấy (kẻ địch lùi về quá khứ lag giây), rồi trả vị trí thật
  lagTarget(p, reach, assist) {
    if (!p.netCtl || !this.lagOn) return this.meleeTarget(p, reach, assist);
    const lag = clamp(p.lagComp != null ? p.lagComp : COMBAT.LAG_DEF, 0, COMBAT.LAG_MAX); if (lag < 0.01) return this.meleeTarget(p, reach, assist);
    const n = this.rewind(this.time - lag, p), tgt = this.meleeTarget(p, reach, assist); this.unwind(n);
    return tgt;
  }
  // [w42] lùi mọi người (trừ skip) về vị trí lúc t (bỏ qua người vừa dịch chuyển / hồi sinh > 4 khối); unwind(n) trả lại vị trí thật
  rewind(t, skip) {
    const S = this._lagS || (this._lagS = []), P = this._lagP || (this._lagP = [0, 0, 0]); let n = 0;
    const lim = 1.5 + Math.max(0, this.time - t) * 16; // xa hơn mức chạy + bị hất trong khoảng lùi → vừa dịch chuyển / hồi sinh ([w42] trước: cố định 4 khối → lùi 0,4 s khi chạy nhanh bị bỏ)
    for (const q of this.players) { if (q === skip || !q.alive || !this.posAt(q, t, P)) continue; if (Math.hypot(P[0] - q.x, P[1] - q.y, P[2] - q.z) > lim) continue; S[n++] = q; S[n++] = q.x; S[n++] = q.y; S[n++] = q.z; q.x = P[0]; q.y = P[1]; q.z = P[2]; }
    return n;
  }
  unwind(n) { const S = this._lagS; for (let i = 0; i < n; i += 4) { const q = S[i]; q.x = S[i + 1]; q.y = S[i + 2]; q.z = S[i + 3]; S[i] = null; } }
  // chọn mục tiêu cận chiến (có hỗ trợ ngắm cho cảm ứng/bot)
  meleeTarget(p, reach, assist) {
    const o = this.eye(p), d = this.look(p);
    const blk = this.world.ray(o[0], o[1], o[2], d[0], d[1], d[2], reach);
    const lim = blk ? blk.t : reach;
    const h = this.rayEnt(o, d, lim, p.team, assist ? 0.3 : 0.1, p); if (h) return h.e; // [cmb] chuột: hộp trúng nở 0,1 như thể loại gốc (tầm 3 khối thật)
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
  // [combat] tầm với cận chiến (cảm ứng/bot được hỗ trợ thêm chút)
  reachOf(p, it) { return (it.kind === 'melee' ? it.reach : 3.0) + (p.assist ? COMBAT.REACH_ASSIST : 0); }
  attackHold(p, it, press, dt, held = true) {
    const reach = this.reachOf(p, it);
    // bấm: vung ngay; giữ: tự vung đều (cảm ứng ~9 lần/giây, chuột ~5) khi có mục tiêu trong tầm
    if (p.cd <= 0 && (press || p.holdT <= 0)) {
      const tgt = this.lagTarget(p, reach, p.assist);
      if (tgt) { this.swingAt(p, tgt, it); return; }
    }
    // [arsenal] đánh vỡ thiết bị địch (tháp canh, bệ phóng, bẫy keo)
    if (p.cd <= 0 && (press || p.holdT <= 0) && this.ents.length) { const o2 = this.eye(p), d2 = this.look(p); const he = this.entRay(o2, d2, reach, p.team); if (he) { const blk = this.world.ray(o2[0], o2[1], o2[2], d2[0], d2[1], d2[2], reach); if (!blk || blk.t > he.t) { this.hurtEnt(he.e, (it.dmg || 1) + (it.rapid ? 0.6 : 0), p); p.cd = Math.max(it.cd || 0.35, 0.3); p.holdT = p.cd; p.swingT = 0.25; p.swingN++; p.mine = null; return; } } }
    // đào khối
    const o = this.eye(p), d = this.look(p);
    const h = this.world.ray(o[0], o[1], o[2], d[0], d[1], d[2], REACH_B + (p.assist ? 0.4 : 0));
    if (h && held && this.breakable(p, h.x, h.y, h.z)) {
      if (!p.mine || p.mine.x !== h.x || p.mine.y !== h.y || p.mine.z !== h.z) p.mine = { x: h.x, y: h.y, z: h.z, prog: 0, snd: 0 };
      const need = this.breakTime(p, h.b, it);
      p.mine.prog += dt / need; p.mine.snd -= dt; if (p.mine.snd <= 0) { p.mine.snd = 0.22; this.fx.dig(h.x, h.y, h.z, h.b); }
      if (p.swingT <= 0) { p.swingT = 0.25; p.swingN++; }
      if (p.mine.prog >= 1) { this.breakBlock(p, h.x, h.y, h.z); p.mine = null; p.cd = 0.08; }
    } else {
      p.mine = null;
      if (press && p.cd <= 0) { p.swingT = 0.25; p.swingN++; p.cd = isLight(it) ? COMBAT.GAP : it.cd * 0.5; p.atkBuf = 0; p.holdT = p.assist ? COMBAT.HOLD_TOUCH : COMBAT.HOLD_MOUSE; this.fx.sound('swing', p.x, p.y, p.z, p); }
    }
  }
  swingAt(p, tgt, it) {
    // [combat] không có thanh nạp: kiếm/dao/tay vung theo tốc độ bấm (miễn thương nạn nhân giới hạn sát thương); vũ khí nặng giữ nhịp riêng
    this.melee(p, tgt, it); p.cd = isLight(it) ? COMBAT.GAP : it.cd; p.swingT = 0.25; p.swingN++; p.mine = null; p.atkBuf = 0;
    p.holdT = it.rapid ? p.cd : Math.max(p.cd, p.assist ? COMBAT.HOLD_TOUCH : COMBAT.HOLD_MOUSE); if (!it.rapid) this.fx.sound('swing', p.x, p.y, p.z, p);
    // [arsenal] lưỡi hái: quét trúng mọi kẻ địch khác trong hình nón phía trước
    if (it.sweep) {
      const o = this.eye(p), d = this.look(p); let n = 0;
      for (const q of this.players) {
        if (q === tgt || q === p || !q.alive || (q.team === p.team && !q.dummy)) continue;
        const cx = q.x - o[0], cy = q.y + 1 - o[1], cz = q.z - o[2], dist = Math.hypot(cx, cy, cz); if (dist > it.reach + 0.3) continue;
        if ((cx * d[0] + cy * d[1] + cz * d[2]) / dist < it.sweep) continue;
        if (!this.world.los(o[0], o[1], o[2], q.x, q.y + 1.2, q.z)) continue;
        this.melee(p, q, it, 0.75); n++;
      }
      this.fx.sound('sweep', p.x, p.y, p.z); const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      for (let k = -2; k <= 2; k++) { const a = p.yaw + k * 0.35; this.fx.burst(p.x - Math.sin(a) * 2.2, p.y + 1.2, p.z - Math.cos(a) * 2.2, [0.85, 0.9, 1], 2, 0.8, 0.07, 0, 0.3, true); }
      void fx; void fz; void n;
    }
  }
  breakable(p, x, y, z) {
    const b = this.world.get(x, y, z); if (!b) return false;
    if (b === B.BED) { const own = this.bedTeamAt(x, y, z); return own >= 0 && own !== p.team && !(this.teams[own] && this.teams[own].domeT > 0); }
    if (!this.world.isPlaced(x, y, z) && !this.cfg.breakAll) return false;
    return BLOCKS[b].h >= 0;
  }
  breakTime(p, b, it) {
    const k = BLOCKS[b]; let h = k.h; if (b === B.BED) h = 1.0;
    let m = 1;
    if (it && (it.kind === 'pick' && k.tool === 'pick')) m = it.speed; else if (it && it.kind === 'axe' && k.tool === 'axe') m = it.speed; else if (it && it.axe && k.tool === 'axe') m = it.axe;
    else if (it && it.kind === 'shears' && (k.tool === 'shears' || k.wool != null)) m = it.speed; // [cmb] kéo: len 0,25 s (trước 0,11 s – bọc len gần như vô dụng)
    else if (b === B.BED && it && (it.kind === 'pick' || it.kind === 'axe')) m = 2;
    else if (it && it.slot === 'sword' && (k.wool != null || k.cut)) m = 1.2; // kiếm cắt len/lá nhanh hơn tay chút ít ([cmb] 1,5 → 1,2: len bọc giường giữ được lâu hơn)
    else if (it && it.cutter && (k.wool != null || k.cut)) m = it.cutter; // cưa đĩa xé len
    if (k.tool === 'pick' && !(it && it.kind === 'pick')) m *= 0.45; // đá cứng mà không có cuốc: rất chậm
    const T = this.teams[p.team]; if (T) m *= 1 + 0.25 * T.upg.haste;
    if (p.eff && p.eff.fatigue) m *= 0.35;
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
  melee(p, q, it, mul = 1) {
    const T = this.teams[p.team];
    let dmg = it.dmg || 1; if (T && T.upg.sharp && it.kind === 'melee' && it.id !== 'fist' && it.id !== 'stick') dmg += T.upg.sharp * (it.rapid ? 0.25 : 1);
    if (p.eff.strength && it.id !== 'stick') dmg += it.rapid ? 0.5 : 2;
    const crit = this.isCrit(p, it);
    if (crit) dmg *= COMBAT.CRIT;
    dmg *= mul;
    // [arsenal] dao găm: đâm sau lưng gấp đôi
    let back = false;
    if (it.backstab) { const qx = -Math.sin(q.yaw), qz = -Math.cos(q.yaw), ax = p.x - q.x, az = p.z - q.z, al = Math.hypot(ax, az) || 1; if ((qx * ax + qz * az) / al < -0.35) { dmg *= it.backstab; back = true; this.fx.burst(q.x, q.y + 1.3, q.z, [1, 0.85, 0.3], 10, 3, 0.07, 0.2, 0.4, true); } }
    if (it.sunder) q.eff.sunder = Math.max(q.eff.sunder || 0, it.sunder);
    if (it.shieldBreak && q.shieldUp) { q.eff.shieldOff = 3; q.shieldUp = false; this.fx.sound('shieldBreak', q.x, q.y, q.z); }
    // [gear2] thương kỵ sĩ: đâm khi đang chạy nhanh = thêm sát thương + hất xa
    let charge = false; if (it.charge && Math.hypot(p.vx, p.vz) > 4.6) { dmg += it.charge * mul; charge = true; this.fx.burst(q.x, q.y + 1.2, q.z, [1, 0.9, 0.5], 12, 4, 0.08, 0.4, 0.45, true); }
    this._pierce = it.pierceArm || 0;
    if (it.rapid) { const d0 = Math.hypot(q.x - p.x, q.z - p.z) || 1; this.damage(q, dmg, p, 'saw', null, 0); this._pierce = 0; q.vx += (q.x - p.x) / d0 * 0.9; q.vz += (q.z - p.z) / d0 * 0.9; if (this.tick % 4 === 0) this.fx.burst(q.x, q.y + 1.1, q.z, [1, 0.85, 0.4], 3, 3, 0.05, 1, 0.25, true); this.wearHeld(p); return; }
    if (it.slam && p.fallFrom != null && p.fallFrom - p.y > 1.5) { this.explode(q.x, q.y + 0.5, q.z, 3.2, 6, 0, p, 'slam'); p.cd = it.cd; return; }
    // [combat] hất kiểu thể loại gốc: xung cơ bản theo vị trí (người đánh → nạn nhân); đòn chạy + phù phép hất cộng thêm theo hướng nhìn người đánh
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); let d = Math.hypot(q.x - p.x, q.z - p.z);
    const dir = this._kdir || (this._kdir = [0, 0]); if (d > 0.05) { dir[0] = (q.x - p.x) / d; dir[1] = (q.z - p.z) / d; } else { dir[0] = fx; dir[1] = fz; }
    const sprintHit = p.sprint && Math.hypot(p.vx, p.vz) > 3.5;
    const X = this._kbX || (this._kbX = { lv: 0, fx: 0, fz: 0 }); X.lv = (sprintHit ? 1 : 0) + Math.max(0, (it.kb == null ? 1 : it.kb) - 1) * 1.25 + (charge ? 1.2 : 0); X.fx = fx; X.fz = fz; this._kbUse = X;
    this._axe = isAxe(it); this._melIt = it;
    const got = this.damage(q, dmg, p, 'melee', dir, Math.min(1, it.kb == null ? 1 : it.kb), crit || back || charge, sprintHit); this._pierce = 0; this._kbUse = null; this._axe = false; this._melIt = null;
    // [gear2] roi xích kéo nạn nhân về phía mình; kiếm huyết nha hút máu
    if (got > 0 && it.pull && this._fullHit && d > 3.2) { /* [cmb] chỉ kéo khi quất xa; đứng gần thì hất như roi thường */ const dd = Math.max(0, d - 1.5); const v = Math.max(2, Math.min(it.pull, dd * 2.1)); q.vx = -dir[0] * v; q.vz = -dir[1] * v; q.vy = Math.max(q.vy, 5); q.onGround = false; q.kbT = 0.9; q.fallFrom = null; this.fx.sound('hook', q.x, q.y, q.z); }
    if (got > 0 && it.leech && p.alive) { p.hp = Math.min(p.maxHp, p.hp + got * it.leech); this.fx.burst(p.x, p.y + 1.2, p.z, [1, 0.2, 0.35], 6, 1.5, 0.07, -0.6, 0.5, true); }
    if (got > 0 && it.uses) this.wearHeld(p);
    // đòn chạy trúng: người đánh khựng lại, mất trạng thái chạy (nhả rồi bấm lại tiến – "W-tap" – để có đòn chạy tiếp)
    if (got > 0 && this._fullHit && p.sprint) { p.vx *= 0.6; p.vz *= 0.6; p.sprint = false; p.sprintLock = COMBAT.SPRINT_LOCK; }
  }
  // [combat] chí mạng: đang rơi (không chạm đất, không trong nước), không phải cưa/kéo
  isCrit(p, it) {
    if (p.onGround || !(p.vy < 0) || it.kind === 'shears' || it.rapid || p.grapple) return false;
    const b = this.world.get(Math.floor(p.x), Math.floor(p.y + 0.3), Math.floor(p.z)); return b !== B.WATER && b !== B.LAVA;
  }
  // [combat] hất văng (đơn vị khối/giây): vận tốc cũ còn một nửa (bị thay chứ không cộng dồn) + xung đẩy + nhấc (tối đa KB_V)
  knock(q, dx, dz, base, xlv, xfx, xfz) {
    if (q.boots === 2) { base *= 0.65; xlv *= 0.65; } // [gear2] giày neo: bị hất ít hơn
    const H = COMBAT.KB_H * base, V = COMBAT.KB_V * base;
    q.vx = q.vx * 0.5 + dx * H; q.vz = q.vz * 0.5 + dz * H;
    q.vy = Math.min(V, q.vy * 0.5 + V);
    if (xlv > 0) { q.vx += xfx * COMBAT.KB_XH * xlv; q.vz += xfz * COMBAT.KB_XH * xlv; q.vy += COMBAT.KB_XV; }
    q.onGround = false; q.kbT = 1.2; q.fallFrom = null;
  }
  wearHeld(p) { const s = this.held(p); if (s && s.uses) { s.uses--; if (s.uses <= 0) { p.inv[p.sel] = null; this.fx.sound('breakTool', p.x, p.y, p.z, p); } } }
  // gây sát thương: dir = hướng hất (x,z)
  damage(q, amt, src, kind, dir, kb = 1, crit = false, sprintHit = false) {
    if (!q.alive || amt <= 0) return 0;
    if (q.spawnProt > 0 && src) return 0;
    if (src && src.team === q.team && !q.dummy && src !== q) return 0;
    // [gear2] khiên giơ lên chặn hết đòn cận chiến phía trước (tên/đạn xử lý ở projHitEnt theo hướng bay)
    if (q.shieldUp && src && src !== q && SHIELDABLE.has(kind) && this.shieldFacing(q, src.x - q.x, src.z - q.z)) { this.shieldHit(q, amt, src, kind, this._axe); return 0; }
    // [combat] miễn thương 0,5 s (đòn đánh + tên): trong lúc này chỉ đòn MẠNH HƠN đòn trước mới gây phần chênh lệch, không hất, không chớp đỏ
    let full = true; this._fullHit = false;
    if ((kind === 'melee' || kind === 'arrow') && q.iframe > 0) { if (amt <= q.lastDmg) return 0; const raw = amt; amt -= q.lastDmg; q.lastDmg = raw; full = false; }
    let a = amt;
    const T = this.teams[q.team];
    let red = ARMOR[q.armor].red + (T ? T.upg.prot * 0.06 : 0);
    if (q.eff.sunder) red *= 0.5; if (this._pierce) red *= 1 - this._pierce;
    a *= 1 - Math.min(0.8, red);
    if (q.eff.resist) a *= 0.7;
    if (this.sudden) a *= 1.5;
    // khiên chặn phía trước
    let blocked = false;

    // [combat] đỡ bằng kiếm: giảm nửa sát thương (không giảm hất – như thể loại gốc)
    if (q.blocking && src && kind !== 'fall' && kind !== 'void' && kind !== 'burn' && kind !== 'venom') { a *= COMBAT.BLOCK; blocked = blocked || 'sword'; }
    if (q.absorb > 0) { const k = Math.min(q.absorb, a); q.absorb -= k; a -= k; }
    q.hp -= a; q.combatT = 0;
    if (full) { q.hurtT = kind === 'saw' || kind === 'burn' || kind === 'venom' ? Math.max(q.hurtT, 0.12) : COMBAT.HURT; if (kind === 'melee' || kind === 'arrow') { q.iframe = (kind === 'melee' && this._melIt && this._melIt.ifr) || COMBAT.IFRAME; q.lastDmg = amt; } this._fullHit = true; }
    // [arsenal] giáp gai: phản sát thương cận chiến
    if ((kind === 'melee' || kind === 'saw') && src && src !== q && src.alive && T && T.upg.thorns && !this._thorn) { this._thorn = true; this.damage(src, a * 0.2, q, 'thorns'); this._thorn = false; }
    if (src && src !== q) { q.lastHit = src; q.lastHitT = this.time; src.dmgDealt += a; src.combatT = 0; }
    if (dir && kb > 0 && full) {
      // [combat] hất: hệ số > 1 (bẫy, lao…) = thêm cấp hất theo cùng hướng; đòn cận chiến truyền cấp thêm qua _kbUse
      const X = this._kbUse; if (X) this.knock(q, dir[0], dir[1], kb, X.lv, X.fx, X.fz); else this.knock(q, dir[0], dir[1], Math.min(1, kb), Math.max(0, kb - 1) * 1.25, dir[0], dir[1]);
    }
    if (full || a >= 0.5) this.fx.hurt(q, a, crit, blocked, src, kind);
    if (q.hp <= 0) this.kill(q, src && src !== q ? src : (q.lastHit && this.time - q.lastHitT < 10 ? q.lastHit : null), kind);
    return a;
  }
  kill(q, killer, cause) {
    if (!q.alive) return;
    q.alive = false; q.hp = 0; q.deaths++; q.mine = null; q.draw = 0; q.grapple = null; q.zoom = false; q.dashT = 0;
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
    const c = p.ctl; let aim = null; if (press) { aim = c && c.aim; if (c) c.aim = null; p.aimDir = aim || null; } // [tgplay] chạm vào màn hình = đặt vào chỗ chạm
    if (it.kind === 'block' || it.kind === 'trap') { // [tgplay] bấm = đặt ngay (đệm ngắn nếu vừa đặt < GAP giây); giữ = lặp mỗi REPEAT giây
      if (press) p.useBuf = PLACE.BUF;
      const want = p.useBuf > 0 ? p.placeAge >= PLACE.GAP : (c && c.use && p.placeCd <= 0.004); // (sai số cộng dồn 1/60 s không làm trễ thêm 1 bước)
      if (!want) return;
      if (this.placeFromLook(p, slot, it, p.useBuf > 0 ? p.aimDir : null)) { p.placeCd = p.useBuf > 0 ? PLACE.FIRST : PLACE.REPEAT; p.placeAge = 0; p.useBuf = 0; p.aimDir = null; }
      else if (p.useBuf <= 0) p.placeCd = 0.05;
      return; }
    if (it.kind === 'tnt') { if (press) this.placeTnt(p, slot, aim); return; }
    if (it.kind === 'potion') { if (press && p.useCd <= 0) this.drink(p, it, slot); return; }
    if (it.kind === 'shield') { if (press) this.fx.sound('shield', p.x, p.y, p.z, p); return; }
    // [arsenal] nút phụ của vũ khí/thiết bị mới
    if (it.dash) { if (press && p.useCd <= 0) this.startDash(p); return; }
    if (it.throwDmg) { if (press && p.useCd <= 0 && slot && !slot.out) this.throwTrident(p, it, slot); return; }
    if (it.kind === 'deploy') { if (press && p.useCd <= 0) this.deploy(p, it, slot); return; }
    if (it.kind === 'gadget') { if (press && p.useCd <= 0) { if (it.gad === 'recall') this.startRecall(p, slot); else if (!it.gad) this.useRaft(p, slot); } return; }
    // vũ khí cận chiến cầm tay: nút phụ = đặt khối nếu có khối trong túi (tiện khi bắc cầu)
  }
  targetPlace(p, dir) {
    const o = this.eye(p), d = dir || this.look(p); const w = this.world;
    const h = w.ray(o[0], o[1], o[2], d[0], d[1], d[2], REACH_B + (p.assist ? 0.5 : 0));
    if (h) { const k = BLOCKS[h.b]; let x = h.x + h.nx, y = h.y + h.ny, z = h.z + h.nz; if (k.low && h.ny === 0) { /* cạnh giường: đặt lên trên */ } return { x, y, z, h }; }
    return null;
  }
  // tìm ô đặt hỗ trợ bắc cầu: ngay dưới chân phía trước khi không nhắm trúng mặt khối
  assistPlace(p) {
    const w = this.world; if (!p.assist && !p.bot && !((p.human >= 0 || p.netHuman) && p.pitch < -0.45)) return null;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const by = Math.floor(p.y - 0.98); // ô ngay dưới chân (trước đây lệch xuống 1 tầng → cầu cảm ứng không nối được)
    const cands = [[Math.floor(p.x), by, Math.floor(p.z)], [Math.floor(p.x + fx * 0.9), by, Math.floor(p.z + fz * 0.9)], [Math.floor(p.x + fx * 0.5), by, Math.floor(p.z)], [Math.floor(p.x), by, Math.floor(p.z + fz * 0.5)]];
    if (p.pitch > 0.9) return null;
    for (const [x, y, z] of cands) { if (!this.freeCell(x, y, z)) continue; if (this.hasNeighbor(x, y, z)) return { x, y, z }; }
    return null;
  }
  // [flow] ô "trống" để đặt khối: không khí hoặc cây cỏ / nước / dung nham chảy (không đặc, tia xuyên qua) → khối mới thay thế chúng
  freeCell(x, y, z) { const b = this.world.get(x, y, z); return !b || REPL[b] === 1; }
  hasNeighbor(x, y, z) { const w = this.world, s = (a, b, c) => { const v = w.get(a, b, c); return v && REPL[v] !== 1; }; return !!(s(x + 1, y, z) || s(x - 1, y, z) || s(x, y + 1, z) || s(x, y - 1, z) || s(x, y, z + 1) || s(x, y, z - 1)); }
  canPlaceAt(x, y, z, p) {
    const w = this.world; if (!w.in(x, y, z) || !this.freeCell(x, y, z)) return false;
    if (y > (this.cfg.buildMax || G + 22) || y < 4) return false;
    for (const q of this.players) { if (!q.alive) continue; if (x + 1 > q.x - q.hw && x < q.x + q.hw && z + 1 > q.z - q.hw && z < q.z + q.hw && y + 1 > q.y && y < q.y + q.h) return false; }
    for (const e of this.ents) if (e.kind !== 'hawk' && !e.dead && Math.floor(e.x) === x && Math.floor(e.z) === z && (e.y === y || (e.kind === 'golem' && e.y + 1 === y))) return false;
    for (const g of this.gens) if (g.kind !== 'team' && Math.abs(x + 0.5 - g.x) < 1.6 && Math.abs(z + 0.5 - g.z) < 1.6 && y >= g.y - 1 && y < g.y + 2) return false;
    return true;
  }
  placeFromLook(p, slot, it, dir) {
    const t = this.placeCell(p, dir); if (!t) return false;
    // cầu tự động (cảm ứng): đi chậm lại như khi bắc cầu thật, không chạy băng băng
    if (t.assisted && p.assist) p.bridgeT = 0.7;
    return this.placeBlock(p, slot, it, t.x, t.y, t.z);
  }
  // [tgplay] ô sẽ được đặt khi bấm (dùng chung cho mô phỏng và khối mờ xem trước → xem trước luôn khớp chỗ đặt thật)
  placeCell(p, dir) {
    let t = this.targetPlace(p, dir);
    if (t && !this.canPlaceAt(t.x, t.y, t.z, p)) {
      // nhắm vào khối ngay dưới chân khi đang đứng trên nó → thử ô hỗ trợ
      t = null;
    }
    let assisted = false; if (!t) { t = this.assistPlace(p); assisted = !!t; }
    if (!t || !this.canPlaceAt(t.x, t.y, t.z, p)) return null;
    t.assisted = assisted; return t;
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
  placeTnt(p, slot, dir) {
    const t = this.targetPlace(p, dir) || this.assistPlace(p); if (!t || !this.canPlaceAt(t.x, t.y, t.z, p)) return;
    this.tnts.push({ x: t.x + 0.5, y: t.y, z: t.z + 0.5, vy: 0, fuse: 3, owner: p, team: p.team });
    slot.n--; if (slot.n <= 0) p.inv[p.inv.indexOf(slot)] = null; this.fx.sound('fuse', t.x, t.y, t.z); p.swingT = 0.2; p.swingN++;
  }
  drink(p, it, slot) {
    p.useCd = 0.6; const e = it.eff;
    if (e === 'heal') { p.hp = Math.min(p.maxHp, p.hp + 8); }
    else if (e === 'apple') { p.hp = Math.min(p.maxHp, p.hp + 4); p.absorb = Math.max(p.absorb, 4); }
    else if (e === 'speed') p.eff.speed = 45; else if (e === 'jump') p.eff.jump = 45; else if (e === 'invis') p.eff.invis = 30;
    else if (e === 'strength') p.eff.strength = 30; else if (e === 'resist') p.eff.resist = 25;
    else if (e === 'regen') p.eff.regen = Math.max(p.eff.regen || 0, 8);
    else if (e === 'milk') { for (const k of BAD_EFF) delete p.eff[k]; p.eff.trapImm = 30; this.fx.burst(p.x, p.y + 1.1, p.z, [1, 1, 0.97], 16, 2.5, 0.09, -0.4, 0.6); } // [gear2]
    else if (e === 'capple') { p.hp = p.maxHp; p.absorb = Math.max(p.absorb, 8); p.eff.regen = 8; delete p.eff.burn; delete p.eff.venom; }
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
      else if (pr === 'javelin') this.projs.push({ ...base, type: 'javelin', mdl: 'javelin', ...sp(30), vy: d[1] * 30 + 2, grav: 19, dmg: 7, align: true });
      else if (pr === 'sticky') this.projs.push({ ...base, type: 'sticky', mdl: 'sticky', ...sp(17), grav: 20, fuse: 2.0, spin: 6 });
      else if (pr === 'smoke') this.projs.push({ ...base, type: 'smoke', mdl: 'smoke', ...sp(15), grav: 22, fuse: 1.1, bounce: true, spin: 5 });
      else if (pr === 'flare') this.projs.push({ ...base, type: 'flare', mdl: 'flare', ...sp(16), grav: 22, fuse: 1.0, bounce: true, spin: 7 });
      else if (pr === 'cluster') this.projs.push({ ...base, type: 'cluster', mdl: 'cluster', ...sp(15), grav: 22, fuse: 1.3, bounce: true, spin: 4 });
      else if (pr === 'frost') this.projs.push({ ...base, type: 'frost', mdl: 'frostbomb', ...sp(18), grav: 20, spin: 6 });
      else if (pr === 'knife') this.projs.push({ ...base, type: 'knife', mdl: 'knife', ...sp(36), vy: d[1] * 36 + 0.6, grav: 9, dmg: 3.5, align: true, life: 3 }); // [gear2]
      else if (pr === 'taxe') this.projs.push({ ...base, type: 'taxe', mdl: 'taxe', ...sp(24), vy: d[1] * 24 + 2, grav: 17, dmg: 6, spin: 14, life: 3 });
      else if (pr === 'web') this.projs.push({ ...base, type: 'web', mdl: 'web', ...sp(17), grav: 20, spin: 5 });
      else if (pr === 'bug') this.projs.push({ ...base, type: 'bug', mdl: 'bug', ...sp(18), grav: 20, spin: 7 }); // [tgA26]
      consume(); this.fx.sound(pr === 'fireball' ? 'fireball' : pr === 'javelin' || pr === 'knife' || pr === 'taxe' ? 'javelin' : 'throw', p.x, p.y, p.z, p);
    } else if (it.kind === 'wand' && it.proj === 'pebble') { p.useCd = it.ucd; this.projs.push({ ...base, type: 'pebble', ...sp(32), vy: d[1] * 32 + 1, grav: 14, life: 2.5 }); wear(); this.fx.sound('sling', p.x, p.y, p.z, p); }
    else if (it.kind === 'wand' && it.proj === 'boomer') { if (slot.out) return; p.useCd = it.ucd; slot.out = true; this.projs.push({ ...base, type: 'boomer', mdl: 'boomer', ...sp(24), grav: 0, life: 4, slot, out: 0.5, ret: false, hitIds: [], spin: 16 }); this.fx.sound('boomer', p.x, p.y, p.z, p); }
    else if (it.kind === 'wand') { p.useCd = 0.55; this.projs.push({ ...base, type: 'ice', ...sp(34), grav: 0, life: 1.2 }); wear(); this.fx.sound('ice', p.x, p.y, p.z, p); }
    else if (it.kind === 'hook') { p.useCd = 1.0; this.projs.push({ ...base, type: 'hook', ...sp(42), grav: 6, life: 0.75 }); wear(); this.fx.sound('hook', p.x, p.y, p.z, p); }
  }
  // [arsenal] đạn: tên đặc biệt được dùng trước (theo thứ tự ô túi), tên thường sau cùng
  ammoFor(p) { let plain = null; for (const s of p.inv) { if (!s || ITEMS[s.id].kind !== 'arrow') continue; if (ITEMS[s.id].ar) return s.id; plain = s.id; } return plain; }
  hasAmmo(p) { return !!this.ammoFor(p); }
  shootArrow(p, power, bolt, it) {
    const ammo = this.ammoFor(p); if (!ammo || !this.take(p, ammo, 1)) return;
    const ar = ITEMS[ammo].ar || null;
    const o = this.eye(p), d = this.look(p); const v = bolt ? (it && it.boltV) || 52 : 10 + power * 48; // [combat] power = bowPower(thời gian kéo)
    const Tp = this.teams[p.team], pw = (1 + 0.2 * (Tp && Tp.upg.power || 0)) * (!bolt && it && it.pow || 1); // [gear2] nâng cấp đội "Cung lực" · [tgA26] cung lực
    const n = (!bolt && it && it.multi) || 1;
    for (let k = 0; k < n; k++) {
      const off = n > 1 ? (k - (n - 1) / 2) * 0.1 : 0; const ca = Math.cos(off), sa = Math.sin(off);
      const dx = d[0] * ca + d[2] * sa, dz = -d[0] * sa + d[2] * ca; const mid = k === (n - 1) >> 1;
      this.projs.push({ type: bolt ? 'bolt' : 'arrow', x: o[0] + dx * 0.4, y: o[1] + d[1] * 0.4 - 0.08, z: o[2] + dz * 0.4, vx: dx * v, vy: d[1] * v, vz: dz * v, grav: bolt ? (it && it.zoom ? 3 : 9) : 17, owner: p, team: p.team, life: 5, t: 0,
        dmg: (bolt ? (it && it.boltDmg) || 8 : (1 + power * 7 + (power >= 1 ? 1.5 : 0)) * (n > 1 ? 0.7 : 1)) * pw, pierce: bolt && !(it && it.mag) ? 2 : 0, hitIds: [], ar: mid ? ar : null, pw: power, crit: !bolt && power >= 1, punch: (it && it.punch) || 0 });
    }
    this.fx.sound(bolt ? (it && it.zoom ? 'snipe' : 'xbow') : 'bow', p.x, p.y, p.z, p); p.swingT = 0.15;
  }
  stepProjs(dt) {
    const w = this.world;
    for (const s of this.projs) {
      if (s.dead) continue; s.t += dt; s.life -= dt;
      if (s.lag === undefined) s.lag = s.owner && s.owner.netCtl && this.lagOn ? clamp(s.owner.lagComp != null ? s.owner.lagComp : COMBAT.LAG_DEF, 0, COMBAT.LAG_MAX) : 0; // [w42]
      if (s.fuse != null) { s.fuse -= dt; if (s.fuse <= 0) { this.fuseOut(s); s.dead = true; continue; } }
      if (s.life <= 0) { if (s.type === 'blink') this.blinkTo(s); if (s.slot) s.slot.out = false; s.dead = true; continue; }
      // [arsenal] bom dính: bám theo người/khối
      if (s.stuck) { if (s.stuckTo) { const q = s.stuckTo; if (!q.alive) { s.stuckTo = null; } else { s.x = q.x + s.ox; s.y = q.y + s.oy; s.z = q.z + s.oz; } } continue; }
      // [arsenal] vũ khí bay về chủ (đinh ba, phi đao cong)
      if (s.out != null && !s.ret) { s.out -= dt; if (s.out <= 0) { s.ret = true; s.hitIds.length = 0; } }
      if (s.ret) { const o = s.owner; if (!o || !o.alive) { if (s.slot) s.slot.out = false; s.dead = true; continue; }
        const tx = o.x - s.x, ty = o.y + 1.1 - s.y, tz = o.z - s.z, td = Math.hypot(tx, ty, tz) || 1;
        if (td < 1.1) { if (s.slot) s.slot.out = false; s.dead = true; this.fx.sound('catch', o.x, o.y, o.z, o); continue; }
        const v = s.type === 'boomer' ? 24 : 30, k = Math.min(1, dt * 7); s.vx += (tx / td * v - s.vx) * k; s.vy += (ty / td * v - s.vy) * k; s.vz += (tz / td * v - s.vz) * k; s.grav = 0; }
      s.vy -= (s.grav || 0) * dt;
      const ox = s.x, oy = s.y, oz = s.z; const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt, nz = s.z + s.vz * dt;
      const dx = nx - ox, dy = ny - oy, dz = nz - oz, len = Math.hypot(dx, dy, dz) || 1e-6;
      // trúng người
      RO[0] = ox; RO[1] = oy; RO[2] = oz; RD[0] = dx / len; RD[1] = dy / len; RD[2] = dz / len;
      // [w42] tên/đạn của người ở máy khác: xét trúng theo vị trí kẻ địch lúc người bắn NHÌN thấy (bù trễ như cận chiến)
      const lagN = s.lag > 0.01 && this.lagOn ? this.rewind(this.time - s.lag, s.owner) : 0;
      const he = (s.t > 0.05 || s.type !== 'hook') ? this.rayEnt(RO, RD, len, s.type === 'snow' || s.type === 'hook' ? null : s.team, 0.08, s.t < 0.15 || s.ret ? s.owner : null) : null;
      if (lagN) this.unwind(lagN);
      const hb = s.ret ? null : w.ray(ox, oy, oz, dx / len, dy / len, dz / len, len);
      // [arsenal] trúng thiết bị địch
      if (this.ents.length && s.type !== 'hook' && s.type !== 'seed') { const ge = this.entRay(RO, RD, len, s.team); if (ge && (!hb || ge.t < hb.t) && (!he || ge.t < he.t)) { s.x = ox + dx / len * ge.t; s.y = oy + dy / len * ge.t; s.z = oz + dz / len * ge.t; this.hurtEnt(ge.e, s.dmg || 4, s.owner); if (s.fuse != null || s.type === 'fireball' || s.type === 'frost') { this.fuseOut(s); s.dead = true; continue; } if (s.slot) { s.ret = true; } else { s.dead = true; continue; } } }
      if (he && (!hb || he.t < hb.t) && !(s.hitIds && s.hitIds.includes(he.e.id))) {
        const q = he.e; s.x = ox + dx / len * he.t; s.y = oy + dy / len * he.t; s.z = oz + dz / len * he.t;
        if (this.projHitEnt(s, q)) { s.dead = true; continue; }
      }
      if (hb) {
        s.x = ox + dx / len * hb.t; s.y = oy + dy / len * hb.t; s.z = oz + dz / len * hb.t;
        if (s.bounce) { if (hb.nx) s.vx *= -0.4; if (hb.ny) { s.vy *= -0.35; s.vx *= 0.6; s.vz *= 0.6; } if (hb.nz) s.vz *= -0.4; s.x += hb.nx * 0.05; s.y += hb.ny * 0.05; s.z += hb.nz * 0.05; continue; }
        if (!this.projHitBlock(s, hb)) s.dead = true; continue;
      }
      s.x = nx; s.y = ny; s.z = nz;
      if (s.type === 'seed') this.seedGrow(s);
      if (s.type === 'fireball' && this.tick % 2 === 0) this.fx.trail(s);
      if (s.ar && this.tick % 2 === 0) this.fx.burst(s.x, s.y, s.z, AR_COL[s.ar], 1, 0.3, 0.07, 0, 0.35, true);
      if (s.y < this.voidY - 10) s.dead = true;
    }
    keep(this.projs, notDead);
  }
  // [combat] tên trúng người: hất cơ bản như đòn tay (theo hướng bay), cung "đấm" (it.punch) hất thêm; tên căng hết = chí mạng
  arrowHit(s, q, dir) {
    const X = this._kbX || (this._kbX = { lv: 0, fx: 0, fz: 0 }); X.lv = (s.punch || 0) * 1.2; X.fx = dir[0]; X.fz = dir[1]; this._kbUse = X;
    this.damage(q, s.dmg, s.owner, 'arrow', dir, s.pw != null && s.type === 'arrow' ? 0.6 + 0.4 * s.pw : 1, !!s.crit); this._kbUse = null;
  }
  projHitEnt(s, q) {
    const d = Math.hypot(s.vx, s.vz) || 1, dir = [s.vx / d, s.vz / d];
    // [gear2] khiên giơ lên chặn tên/đạn bay tới từ phía trước (theo hướng bay); rìu ném làm hỏng khiên
    if (q.shieldUp && DEFLECT.has(s.type) && (s.team !== q.team || q.dummy) && this.shieldFacing(q, -s.vx, -s.vz)) {
      this.shieldHit(q, s.dmg || 3, s.owner, 'arrow', s.type === 'taxe');
      if (s.type === 'trident' || s.type === 'boomer') { s.hitIds.push(q.id); s.ret = true; return false; }
      return true;
    }
    switch (s.type) {
      case 'knife': this.damage(q, s.dmg, s.owner, 'arrow', dir, 0.45); this.fx.sound('arrowHit', q.x, q.y, q.z); if (s.owner) this.fx.hitmark(s.owner); return true;
      case 'taxe': this.damage(q, s.dmg, s.owner, 'arrow', dir, 0.9); this.fx.sound('arrowHit', q.x, q.y, q.z); if (s.owner) this.fx.hitmark(s.owner); this.fx.burst(q.x, q.y + 1.2, q.z, [0.8, 0.82, 0.86], 8, 2.5, 0.07, 1, 0.4); return true;
      case 'web': this.spawnWebs(s); return true;
      case 'bug': this.spawnBug(s, null); return true;
      case 'arrow': case 'bolt': this.arrowHit(s, q, dir); this.fx.sound('arrowHit', q.x, q.y, q.z); if (s.owner) this.fx.hitmark(s.owner); if (s.ar) this.arrowFx(s, q); if (s.pierce > 0) { s.pierce--; s.hitIds.push(q.id); return false; } return true;
      case 'pebble': this.damage(q, 2, s.owner, 'arrow', dir, 0.9); this.fx.sound('arrowHit', q.x, q.y, q.z); if (s.owner) this.fx.hitmark(s.owner); this.fx.burst(s.x, s.y, s.z, [0.6, 0.58, 0.55], 6, 2, 0.06, 1, 0.4); return true;
      case 'javelin': this.damage(q, s.dmg, s.owner, 'arrow', dir, 1.35); this.fx.sound('arrowHit', q.x, q.y, q.z); if (s.owner) this.fx.hitmark(s.owner); return true;
      case 'tbolt': this.damage(q, s.dmg, s.owner, 'turret', dir, 0.5); this.fx.burst(s.x, s.y, s.z, [1, 0.85, 0.3], 6, 2, 0.06, 0, 0.3, true); return true;
      case 'trident': case 'boomer': this.damage(q, s.dmg || (s.type === 'boomer' ? 4 : 8), s.owner, 'arrow', dir, s.type === 'boomer' ? 0.6 : 0.85); this.fx.sound('arrowHit', q.x, q.y, q.z); if (s.owner) this.fx.hitmark(s.owner); s.hitIds.push(q.id); if (s.type === 'trident') { s.ret = true; this.fx.burst(s.x, s.y, s.z, [0.4, 0.8, 1], 14, 3, 0.08, 0.5, 0.6, true); } return false;
      case 'sticky': s.stuck = true; s.stuckTo = q; s.ox = s.x - q.x; s.oy = Math.max(0.3, Math.min(1.6, s.y - q.y)); s.oz = s.z - q.z; this.fx.sound('stick', q.x, q.y, q.z); return false;
      case 'smoke': case 'flare': case 'cluster': case 'bomblet': case 'frost': this.fuseOut(s); return true;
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
      case 'arrow': case 'bolt':
        if (s.ar === 'blast') { this.explode(s.x - s.vx * 0.004, s.y - s.vy * 0.004, s.z - s.vz * 0.004, 2.2, 4, 0, s.owner, 'blast', 0.9); break; }
        if (s.ar === 'warp') { s.y += 0.2; s.x += hb.nx * 0.5; s.z += hb.nz * 0.5; this.blinkTo(s); break; }
        if (s.ar) this.fx.burst(s.x, s.y, s.z, AR_COL[s.ar], 10, 2, 0.07, 0.3, 0.5, true);
        this.fx.sound('arrowBlock', s.x, s.y, s.z); this.fx.stuckArrow(s); break;
      case 'pebble': this.fx.burst(s.x, s.y, s.z, [0.6, 0.58, 0.55], 5, 1.5, 0.06, 1, 0.4); this.fx.sound('arrowBlock', s.x, s.y, s.z); break;
      case 'javelin': this.fx.burst(s.x, s.y, s.z, [0.75, 0.6, 0.4], 6, 1.5, 0.06, 1, 0.4); this.fx.sound('arrowBlock', s.x, s.y, s.z); break;
      case 'tbolt': this.fx.burst(s.x, s.y, s.z, [1, 0.85, 0.3], 4, 1.5, 0.05, 0, 0.3, true); break;
      case 'trident': case 'boomer': s.ret = true; s.x -= s.vx * 0.01; s.y -= s.vy * 0.01; s.z -= s.vz * 0.01; this.fx.sound('arrowBlock', s.x, s.y, s.z); return true;
      case 'sticky': s.stuck = true; s.x += hb.nx * 0.15; s.y += hb.ny * 0.15; s.z += hb.nz * 0.15; s.vx = s.vy = s.vz = 0; this.fx.sound('stick', s.x, s.y, s.z); return true;
      case 'frost': this.fuseOut(s); break;
      case 'knife': case 'taxe': this.fx.burst(s.x, s.y, s.z, [0.8, 0.82, 0.86], 5, 1.5, 0.06, 1, 0.4); this.fx.sound('arrowBlock', s.x, s.y, s.z); break;
      case 'web': this.spawnWebs(s, hb); break;
      case 'bug': this.spawnBug(s, hb); break;
      case 'hook': if (s.owner && s.owner.alive) { s.owner.grapple = { x: s.x + hb.nx * 0.6, y: s.y + hb.ny * 0.6 + 0.6, z: s.z + hb.nz * 0.6, t: 1.3 }; s.owner.fallFrom = null; this.fx.sound('hookHit', s.x, s.y, s.z); } break;
      case 'blink': s.y += 0.2; s.x += hb.nx * 0.5; s.z += hb.nz * 0.5; this.blinkTo(s); break;
    }
    return false;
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
  // ================= [arsenal] cơ chế vật phẩm mới =================
  fuseOut(s) {
    const o = s.owner;
    switch (s.type) {
      case 'sticky': this.explode(s.x, s.y, s.z, 2.6, 7, 0, o, 'bomb'); break;
      case 'smoke': this.clouds.push({ x: s.x, y: s.y, z: s.z, r: GEAR.smokeR, t: GEAR.smokeT, max: GEAR.smokeT, team: s.team }); this.fx.sound('smoke', s.x, s.y, s.z); break;
      case 'flare': this.flareBurst(s); break;
      case 'cluster': {
        this.explode(s.x, s.y, s.z, 1.6, 2, 0, o, 'bomb', 0.7);
        for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + this.rnd(); this.projs.push({ type: 'bomblet', mdl: 'cluster', sc: 0.55, x: s.x, y: s.y + 0.3, z: s.z, vx: Math.cos(a) * 4.5, vy: 6 + this.rnd() * 2, vz: Math.sin(a) * 4.5, grav: 22, bounce: true, fuse: 0.55 + this.rnd() * 0.35, owner: o, team: s.team, life: 3, t: 0, spin: 9 }); }
        break; }
      case 'bomblet': this.explode(s.x, s.y, s.z, 2.0, 3.5, 0, o, 'bomb', 0.8); break;
      case 'frost': this.frostBurst(s); break;
      default: this.explode(s.x, s.y, s.z, 2.8, 6, 0, o, 'bomb');
    }
  }
  flareBurst(s) {
    for (const q of this.players) {
      if (!q.alive || (q.team === s.team && !q.dummy)) continue;
      const e = this.eye(q), dx = s.x - e[0], dy = s.y - e[1], dz = s.z - e[2], d = Math.hypot(dx, dy, dz); if (d > 11) continue;
      if (d > 2 && !this.world.los(e[0], e[1], e[2], s.x, s.y + 0.2, s.z)) continue;
      const l = this.look(q); const f = Math.max(0, Math.min(1, ((dx * l[0] + dy * l[1] + dz * l[2]) / (d || 1) + 0.25) / 1.1));
      const t = Math.max(f * 3 * (1 - d / 14), d < 3 ? 1.2 : 0); if (t > 0.2) q.eff.flash = Math.max(q.eff.flash || 0, t);
    }
    this.fx.burst(s.x, s.y + 0.3, s.z, [1, 1, 0.85], 30, 7, 0.1, 0, 0.5, true); this.fx.sound('flare', s.x, s.y, s.z);
  }
  frostBurst(s) {
    const R = 3.5;
    for (const q of this.players) {
      if (!q.alive || (q.team === s.team && !q.dummy) || q === s.owner) continue;
      const d = Math.hypot(q.x - s.x, q.y + 0.9 - s.y, q.z - s.z); if (d > R) continue;
      const f = 1 - d / (R + 1); q.eff.frozen = Math.max(q.eff.frozen || 0, 1.0 + 1.2 * f); q.eff.slow = Math.max(q.eff.slow || 0, 4);
      this.damage(q, 2, s.owner, 'ice'); q.vx *= 0.1; q.vz *= 0.1;
    }
    this.fx.burst(s.x, s.y + 0.3, s.z, [0.6, 0.92, 1], 34, 5, 0.12, 0.6, 0.9, true); this.fx.burst(s.x, s.y + 0.3, s.z, [1, 1, 1], 16, 3, 0.08, 0.2, 0.6, true); this.fx.sound('freeze', s.x, s.y, s.z);
  }
  arrowFx(s, q) {
    const o = s.owner;
    if (s.ar === 'fire') { q.eff.burn = 4; q.burnBy = o; this.fx.burst(q.x, q.y + 1, q.z, [1, 0.5, 0.1], 12, 2.5, 0.09, -0.3, 0.6, true); }
    else if (s.ar === 'ice') { q.eff.slow = Math.max(q.eff.slow || 0, 3.5); this.fx.burst(q.x, q.y + 1, q.z, [0.6, 0.9, 1], 14, 3, 0.09, 0.3, 0.6, true); }
    else if (s.ar === 'venom') { q.eff.venom = 5; q.venomBy = o; this.fx.burst(q.x, q.y + 1, q.z, [0.45, 0.95, 0.3], 12, 2, 0.09, -0.2, 0.7, true); }
    else if (s.ar === 'blast') this.explode(s.x, s.y, s.z, 2.2, 4, 0, o, 'blast', 0.9);
    else if (s.ar === 'warp') this.blinkTo(s);
  }
  // thiết bị (tháp canh / bệ phóng / bẫy keo / chim ưng)
  entBox(e) { return e.kind === 'bug' ? [0.32, 0.45] : e.kind === 'turret' ? [0.42, 1.3] : e.kind === 'pad' ? [0.5, 0.3] : e.kind === 'glue' ? [0.45, 0.2] : e.kind === 'golem' ? [0.48, 1.95] : null; }
  entRay(o, d, maxD, team) {
    let best = null, bt = maxD;
    for (const e of this.ents) {
      if (e.dead || e.team === team) continue; const b = this.entBox(e); if (!b) continue;
      SLAB[0] = 0; SLAB[1] = bt;
      if (slab(o[0], d[0], e.x - b[0], e.x + b[0]) && slab(o[1], d[1], e.y, e.y + b[1]) && slab(o[2], d[2], e.z - b[0], e.z + b[0]) && SLAB[0] < bt) { bt = SLAB[0]; best = e; }
    }
    return best ? { e: best, t: bt } : null;
  }
  hurtEnt(e, dmg, src) {
    if (e.dead) return; e.hp -= dmg; e.hurtT = 0.25;
    this.fx.burst(e.x, e.y + 0.5, e.z, [0.8, 0.8, 0.85], 6, 2, 0.07, 1, 0.4);
    if (e.hp <= 0) { e.dead = true; this.fx.sound('entBreak', e.x, e.y, e.z); this.fx.burst(e.x, e.y + 0.5, e.z, e.kind === 'turret' ? [0.4, 0.42, 0.48] : [0.9, 0.7, 0.3], 22, 4, 0.12, 1, 0.8); if (src && src.human >= 0 && this.fx.hitmark) this.fx.hitmark(src); }
    else this.fx.sound('entHit', e.x, e.y, e.z);
  }
  deployCell(p) {
    const t = this.targetPlace(p) || this.assistPlace(p); if (!t) return null;
    if (!this.canPlaceAt(t.x, t.y, t.z, p) || !this.world.solidAt(t.x, t.y - 1, t.z)) return null;
    return t;
  }
  deploy(p, it, slot) {
    const t = this.deployCell(p); if (!t) { p.useCd = 0.2; this.fx.sound('deny', p.x, p.y, p.z, p); return false; }
    const team = p.team, cx = t.x + 0.5, cz = t.z + 0.5;
    if (it.dep === 'tower') this.builds.push({ cells: this.towerCells(t.x, t.y, t.z, p), i: 0, acc: 0, b: woolOf(team), rate: 46 });
    else if (it.dep === 'wall') this.builds.push({ cells: this.wallCells(t.x, t.y, t.z, p), i: 0, acc: 0, b: woolOf(team), rate: 40 });
    else if (it.dep === 'pad') this.ents.push({ kind: 'pad', x: cx, y: t.y, z: cz, team, hp: GEAR.padHp, t: 0 });
    else if (it.dep === 'turret') this.ents.push({ kind: 'turret', x: cx, y: t.y, z: cz, team, owner: p, hp: GEAR.turretHp, max: GEAR.turretHp, life: GEAR.turretLife, cd: 0.8, yaw: p.yaw + Math.PI, pitch: 0, t: 0 });
    else if (it.dep === 'glue') this.ents.push({ kind: 'glue', x: cx, y: t.y, z: cz, team, hp: GEAR.glueHp, t: 0 });
    else if (it.dep === 'golem') { if (!this.canPlaceAt(t.x, t.y + 1, t.z, p)) { p.useCd = 0.2; this.fx.sound('deny', p.x, p.y, p.z, p); return false; }
      this.ents.push({ kind: 'golem', x: cx, y: t.y, z: cz, hx: cx, hz: cz, team, owner: p, hp: GEAR.golemHp, max: GEAR.golemHp, life: GEAR.golemLife, yaw: p.yaw + Math.PI, cd: 1, fire: 0, t: 0, scan: 0, tgt: null,
        src: { id: -2, name: '🗿', team, human: -1, x: cx, y: t.y, z: cz, kills: 0, finals: 0, dmgDealt: 0, combatT: 0, res: [0, 0, 0, 0], beds: 0 } }); }
    slot.n--; if (slot.n <= 0) p.inv[p.inv.indexOf(slot)] = null;
    p.useCd = 0.45; p.swingT = 0.2; p.swingN++;
    this.fx.sound('deploy', cx, t.y, cz); this.fx.burst(cx, t.y + 0.2, cz, TEAMS[team].rgb, 14, 2.5, 0.08, 0.6, 0.5);
    return true;
  }
  // tháp xoắn: cột giữa + bậc thang quanh cột + sàn trên cùng (khe cầu thang để trống)
  towerCells(x, y, z, p) {
    const ring = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
    let st = 0, bd = 1e9; ring.forEach(([dx, dz], i) => { const d = Math.hypot(x + dx + 0.5 - p.x, z + dz + 0.5 - p.z); if (d < bd) { bd = d; st = i; } });
    const H = 6, cells = [];
    for (let k = 0; k < H; k++) { cells.push([x, y + k, z]); const [dx, dz] = ring[(st + k) % 8]; cells.push([x + dx, y + k, z + dz]); }
    const hole = new Set([(st + 3) % 8, (st + 4) % 8, (st + 5) % 8]);
    ring.forEach(([dx, dz], i) => { if (!hole.has(i)) cells.push([x + dx, y + H, z + dz]); });
    cells.push([x, y + H, z]);
    // lan can: hai góc ngoài của sàn
    ring.forEach(([dx, dz], i) => { if (!hole.has(i) && dx && dz && !hole.has((i + 1) % 8) && !hole.has((i + 7) % 8)) cells.push([x + dx, y + H + 1, z + dz]); });
    return cells;
  }
  wallCells(x, y, z, p) {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); const ax = Math.abs(fx) > Math.abs(fz); const px = ax ? 0 : 1, pz = ax ? 1 : 0;
    const cells = []; for (let h = 0; h < 3; h++) for (const k of [0, -1, 1, -2, 2]) cells.push([x + px * k, y + h, z + pz * k]);
    return cells;
  }
  useRaft(p, slot) {
    const y = Math.floor(p.y + 0.01) - 1, bx = Math.floor(p.x), bz = Math.floor(p.z); let n = 0;
    if (y < 4) return false;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const x = bx + dx, z = bz + dz; if (!this.world.in(x, y, z) || !this.freeCell(x, y, z)) continue; if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue; this.world.set(x, y, z, B.CLOUD, 1); this.temps.push({ x, y, z, t: GEAR.raftLife }); n++; }
    if (!n) { p.useCd = 0.2; this.fx.sound('deny', p.x, p.y, p.z, p); return false; }
    slot.n--; if (slot.n <= 0) p.inv[p.inv.indexOf(slot)] = null;
    if (p.vy < -14) p.vy = -14; p.fallFrom = Math.min(p.fallFrom == null ? p.y : p.fallFrom, p.y + 2);
    p.useCd = 0.6; p.swingT = 0.2; p.swingN++;
    this.fx.sound('raft', p.x, p.y, p.z); this.fx.burst(p.x, y + 1, p.z, [1, 1, 1], 26, 3, 0.16, -0.2, 0.9);
    return true;
  }
  startDash(p) {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); p.dashDir = [fx, fz]; p.dashT = 0.24; p.dashHit = []; p.useCd = 3.5; p.swingT = 0.25; p.swingN++; p.mine = null;
    this.fx.sound('dash', p.x, p.y, p.z, p);
  }
  dashStep(p, dt) {
    p.dashT -= dt; const v = 21; p.vx = p.dashDir[0] * v; p.vz = p.dashDir[1] * v; if (p.vy < 0) p.vy = 0;
    if (this.tick % 2 === 0) this.fx.burst(p.x, p.y + 1, p.z, [0.8, 0.95, 1], 3, 0.6, 0.09, 0, 0.3, true);
    for (const q of this.players) {
      if (!q.alive || q === p || (q.team === p.team && !q.dummy) || p.dashHit.includes(q)) continue;
      if (Math.hypot(q.x - p.x, q.z - p.z) < 1.7 && Math.abs(q.y - p.y) < 1.8) { p.dashHit.push(q); const T = this.teams[p.team]; const dmg = 4 + (T ? T.upg.sharp : 0) + (p.eff.strength ? 2 : 0); q.iframe = 0; this.damage(q, dmg, p, 'melee', p.dashDir, 0.9); this.fx.sound('sweep', q.x, q.y, q.z); }
    }
    if (p.dashT <= 0) { p.vx *= 0.35; p.vz *= 0.35; p.dashT = 0; }
  }
  throwTrident(p, it, slot) {
    const o = this.eye(p), d = this.look(p); slot.out = true; p.useCd = 0.8; p.swingT = 0.25; p.swingN++;
    this.projs.push({ type: 'trident', mdl: 'trident', align: true, x: o[0] + d[0] * 0.5, y: o[1] + d[1] * 0.5 - 0.1, z: o[2] + d[2] * 0.5, vx: d[0] * 32 + p.vx * 0.3, vy: d[1] * 32 + 1.5, vz: d[2] * 32 + p.vz * 0.3, grav: 12, owner: p, team: p.team, life: 3.5, t: 0, dmg: it.throwDmg, slot, hitIds: [] });
    this.fx.sound('javelin', p.x, p.y, p.z, p);
  }
  addHawk(team) {
    const tg = this.map.teams[team]; const c = tg.c;
    this.ents.push({ kind: 'hawk', team, x: c[0] + 0.5, y: c[1] + 6, z: c[2] + 0.5, ang: 0, st: 'orbit', cd: 1, tgt: null, vx: 0, vy: 0, vz: 0, t: 0, src: { id: -1, name: '🦅', team, human: -1, x: 0, y: 0, z: 0, kills: 0, finals: 0, dmgDealt: 0, combatT: 0, res: [0, 0, 0, 0], beds: 0 } });
  }
  hawkAnchor(team) { const tg = this.map.teams[team], T = this.teams[team]; const bd = tg.bed; if (bd && T && T.bed) return [(bd[0] + bd[3]) / 2 + 0.5, bd[1] + 4.5, (bd[2] + bd[5]) / 2 + 0.5]; return [tg.c[0] + 0.5, tg.c[1] + 5, tg.c[2] + 0.5]; }
  // [tgA26] tia từ tâm nổ tới khối: đi qua khối chịu nổ (kính, hắc ngọc, đá bản đồ…) → khối phía sau được che
  blastShield(x, y, z, bx, by, bz, power) {
    const w = this.world, tx = bx + 0.5, ty = by + 0.5, tz = bz + 0.5, dx = tx - x, dy = ty - y, dz = tz - z, L = Math.hypot(dx, dy, dz), n = Math.ceil(L * 3);
    let lx = Math.floor(x), ly = Math.floor(y), lz = Math.floor(z);
    for (let i = 1; i < n; i++) { const k = i / n, cx = Math.floor(x + dx * k), cy = Math.floor(y + dy * k), cz = Math.floor(z + dz * k);
      if ((cx === lx && cy === ly && cz === lz) || (cx === bx && cy === by && cz === bz)) continue; lx = cx; ly = cy; lz = cz;
      const c = w.get(cx, cy, cz); if (c && BLOCKS[c].solid && (BLOCKS[c].br > power || !w.isPlaced(cx, cy, cz))) return true; }
    return false;
  }
  // ================= [tgA26] bọ gặm & rồng Đột tử =================
  spawnBug(s, hb) {
    const w = this.world; let x = Math.floor(s.x + (hb ? hb.nx * 0.5 : 0)), z = Math.floor(s.z + (hb ? hb.nz * 0.5 : 0)), y = Math.floor(s.y + (hb && hb.ny > 0 ? 0.5 : 0)) + 1;
    let k = 0; while (k < 6 && !(w.solidAt(x, y - 1, z) && !w.solidAt(x, y, z))) { y--; k++; }
    if (k >= 6) { this.fx.burst(s.x, s.y, s.z, [0.7, 0.7, 0.75], 8, 2, 0.06, 1, 0.4); return null; }
    const e = { kind: 'bug', x: x + 0.5, y, z: z + 0.5, team: s.team, owner: s.owner, hp: GEAR.bugHp, max: GEAR.bugHp, life: GEAR.bugLife, yaw: 0, cd: 0.5, t: 0, tgt: null, scan: 0, vy: 0, fy: 0, fire: 0,
      src: { id: -4, name: '🐛', team: s.team, human: -1, x: s.x, y: s.y, z: s.z, kills: 0, finals: 0, dmgDealt: 0, combatT: 0, res: [0, 0, 0, 0], beds: 0 } };
    this.ents.push(e); this.fx.sound('glue', s.x, s.y, s.z); this.fx.burst(e.x, e.y + 0.2, e.z, [0.75, 0.78, 0.82], 12, 2.5, 0.07, 0.6, 0.5); return e;
  }
  bugStep(e, dt) {
    e.life -= dt; if (e.life <= 0) { this.hurtEnt(e, 999, null); return; }
    e.cd -= dt; e.scan -= dt; if (e.fire > 0) e.fire -= dt;
    if (e.scan <= 0 || !e.tgt || !e.tgt.alive) { e.scan = 0.4; e.tgt = null; let bd = GEAR.bugR;
      for (const q of this.players) { if (!q.alive || (q.team === e.team && !q.dummy) || q.spawnProt > 0 || (q.eff.invis && !q.eff.revealed) || q.dummy && !this.cfg.dummyTargets) continue; const d = Math.hypot(q.x - e.x, q.y - e.y, q.z - e.z); if (d < bd) { bd = d; e.tgt = q; } } }
    const q = e.tgt; if (!q) { e.yaw += dt * 2; return; }
    const dx = q.x - e.x, dz = q.z - e.z, d = Math.hypot(dx, dz) || 1; e.yaw = Math.atan2(-dx, -dz);
    if (d > 0.7) { const st = Math.min(d - 0.6, GEAR.bugV * dt * (q.y > e.y + 1.5 ? 0.7 : 1)); this.golemMove(e, dx / d * st, 0) || 0; this.golemMove(e, 0, dz / d * st) || 0; }
    if (d < 1.1 && Math.abs(q.y - e.y) < 1.6 && e.cd <= 0) { e.cd = GEAR.bugCd; e.fire = 0.25; Object.assign(e.src, { x: e.x, y: e.y, z: e.z }); this.damage(q, GEAR.bugDmg, e.src, 'bug', [dx / d, dz / d], 0.35); this.fx.burst(q.x, q.y + 0.4, q.z, [0.8, 0.8, 0.85], 5, 2, 0.05, 1, 0.3); }
  }
  spawnDragons() {
    for (const T of this.teams) { if (!T || !T.alive || !T.players.some((p) => p.alive || (p.respawnT > 0 && !p.elim))) continue; const n = 1 + (T.upg.dragon ? 1 : 0); for (let i = 0; i < n; i++) this.addDragon(T.id, i); }
    this.fx.sound('dragon', 0, 0, 0);
  }
  addDragon(team, i) {
    const c = this.map.teams[team].c;
    this.ents.push({ kind: 'dragon', team, x: c[0] + 0.5 + i * 3, y: c[1] + GEAR.dragonY, z: c[2] + 0.5, vx: 0, vy: 0, vz: 0, yaw: 0, st: 'fly', cd: 2, fcd: 3 + i * 2, ang: i * 3.1, t: 0, tgt: null, scan: 0, fire: 0,
      src: { id: -5, name: '🐉', team, human: -1, x: 0, y: 0, z: 0, kills: 0, finals: 0, dmgDealt: 0, combatT: 0, res: [0, 0, 0, 0], beds: 0 } });
  }
  dragonStep(e, dt) {
    const T = this.teams[e.team]; if (!T || !T.alive) { e.dead = true; return; }
    const w = this.world; e.cd -= dt; e.fcd -= dt; e.scan -= dt; if (e.fire > 0) e.fire -= dt;
    if (e.scan <= 0 || !e.tgt || !e.tgt.alive) { e.scan = 1; e.tgt = null; let bd = 1e9;
      for (const q of this.players) { if (!q.alive || q.team === e.team || q.spawnProt > 0 || q.dummy) continue; const d = Math.hypot(q.x - e.x, q.y - e.y, q.z - e.z) + (q.y < this.voidY + 4 ? 50 : 0); if (d < bd) { bd = d; e.tgt = q; } } }
    // bay vòng quanh tâm bản đồ khi không có mục tiêu; có mục tiêu: lượn trên đầu rồi bổ nhào cắn
    const cx = w.sx / 2, cz = w.sz / 2, baseY = G + GEAR.dragonY; let gx, gy, gz, sp = GEAR.dragonV;
    const q = e.tgt;
    if (!q) { e.ang += dt * 0.25; gx = cx + Math.cos(e.ang) * 26; gz = cz + Math.sin(e.ang) * 26; gy = baseY; }
    else { const hd = Math.hypot(q.x - e.x, q.z - e.z); e.ang += dt * 0.9;
      if (e.cd <= 0 && hd < 14) { e.st = 'dive'; } if (e.st === 'dive') { gx = q.x; gy = q.y + 1; gz = q.z; sp *= 1.45; } else { gx = q.x + Math.cos(e.ang) * 7; gz = q.z + Math.sin(e.ang) * 7; gy = Math.max(q.y + 7, baseY - 4); } }
    const dx = gx - e.x, dy = gy - e.y, dz = gz - e.z, d = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 2.2);
    e.vx += (dx / d * sp - e.vx) * k; e.vy += (dy / d * sp * 0.8 - e.vy) * k; e.vz += (dz / d * sp - e.vz) * k;
    e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.x = Math.max(2, Math.min(w.sx - 2, e.x)); e.z = Math.max(2, Math.min(w.sz - 2, e.z)); e.y = Math.max(this.voidY + 6, Math.min(w.sy - 3, e.y));
    if (Math.hypot(e.vx, e.vz) > 0.5) e.yaw = Math.atan2(-e.vx, -e.vz);
    // phá khối người chơi đặt trên đường bay (rồng xuyên qua công trình) – mỗi 0,1 s
    if (this.tick % 6 === 0) { const bx = Math.floor(e.x), by = Math.floor(e.y), bz = Math.floor(e.z);
      for (let yy = by - 1; yy <= by + 1; yy++) for (let zz = bz - 1; zz <= bz + 1; zz++) for (let xx = bx - 1; xx <= bx + 1; xx++) { const b = w.get(xx, yy, zz); if (!b || b === B.BED || !w.isPlaced(xx, yy, zz)) continue; w.set(xx, yy, zz, 0); if (this.rnd() < 0.3) this.fx.breakFx(xx, yy, zz, b, true); } }
    if (q && e.st === 'dive') {
      if (Math.hypot(q.x - e.x, q.y + 1 - e.y, q.z - e.z) < 2.2) { Object.assign(e.src, { x: e.x, y: e.y, z: e.z }); const hd = Math.hypot(q.x - e.x, q.z - e.z) || 1;
        this.damage(q, GEAR.dragonDmg, e.src, 'dragon', [(q.x - e.x) / hd, (q.z - e.z) / hd], 1.3); e.fire = 0.4; e.st = 'fly'; e.cd = GEAR.dragonCd + this.rnd(); e.vy = 9; this.fx.burst(q.x, q.y + 1.2, q.z, [0.9, 0.3, 0.5], 14, 3, 0.09, 0.5, 0.5); }
      else if (Math.hypot(q.x - e.x, q.z - e.z) > 20) e.st = 'fly';
    }
    // phun lửa (cầu lửa) khi lượn cách mục tiêu
    if (q && e.st === 'fly' && e.fcd <= 0) { const tx = q.x - e.x, ty = q.y + 1 - e.y, tz = q.z - e.z, l = Math.hypot(tx, ty, tz) || 1; e.fcd = GEAR.dragonFireCd + this.rnd() * 2;
      if (l < 26) { e.fire = 0.5; Object.assign(e.src, { x: e.x, y: e.y, z: e.z, alive: false }); this.projs.push({ type: 'fireball', x: e.x + tx / l * 1.6, y: e.y + ty / l * 1.6, z: e.z + tz / l * 1.6, vx: tx / l * 16, vy: ty / l * 16, vz: tz / l * 16, grav: 0, owner: e.src, team: e.team, life: 4, t: 0 }); this.fx.sound('fireball', e.x, e.y, e.z); } }
  }
  stepGear(dt) {
    const w = this.world;
    // dựng tháp/tường dần dần (nhìn thấy mọc lên)
    for (const b of this.builds) {
      b.acc += dt * b.rate;
      while (b.acc >= 1 && b.i < b.cells.length) { b.acc -= 1; const [x, y, z] = b.cells[b.i++]; if (this.canPlaceAt(x, y, z)) { w.set(x, y, z, b.b, 1); if (b.i % 3 === 1) this.fx.place(x, y, z, b.b, null); } }
    }
    if (this.builds.length) this.builds = this.builds.filter((b) => b.i < b.cells.length);
    // bè mây hết hạn
    if (this.temps.length) { for (const t of this.temps) { t.t -= dt; if (t.t <= 0 && w.get(t.x, t.y, t.z) === B.CLOUD) { w.set(t.x, t.y, t.z, 0); if (this.rnd() < 0.3) this.fx.burst(t.x + 0.5, t.y + 0.5, t.z + 0.5, [1, 1, 1], 4, 1, 0.14, -0.2, 0.6); } } this.temps = this.temps.filter((t) => t.t > 0); }
    // mây khói
    if (this.clouds.length) {
      for (const c of this.clouds) { c.t -= dt; const r = c.r * Math.min(1, (c.max - c.t) * 3 + 0.3);
        for (const q of this.players) { if (!q.alive) continue; if (Math.hypot(q.x - c.x, q.z - c.z) < r && q.y + 1 > c.y - 2 && q.y < c.y + 3) { q.eff.hidden = Math.max(q.eff.hidden || 0, 0.35); if (q.team !== c.team || q.dummy) q.eff.blind = Math.max(q.eff.blind || 0, 1.2); } } }
      keep(this.clouds, (c) => c.t > 0);
    }
    if (!this.ents.length) return;
    const check = this.tick % 10 === 0;
    for (const e of this.ents) {
      if (e.dead) continue; e.t += dt; if (e.hurtT > 0) e.hurtT -= dt;
      if (e.kind !== 'hawk' && e.kind !== 'dragon' && check && (!w.solidAt(Math.floor(e.x), e.y - 1, Math.floor(e.z)) || w.solidAt(Math.floor(e.x), e.y, Math.floor(e.z)))) { this.hurtEnt(e, 999, null); continue; }
      if (e.kind === 'pad') {
        for (const q of this.players) { if (!q.alive || Math.abs(q.x - e.x) > 0.75 || Math.abs(q.z - e.z) > 0.75 || q.y < e.y - 0.05 || q.y > e.y + 0.45 || (q.padCd || 0) > this.time) continue;
          const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw); q.vx = fx * GEAR.padF; q.vz = fz * GEAR.padF; q.vy = GEAR.padV; q.onGround = false; q.padSafe = true; q.fallFrom = null; q.padCd = this.time + 0.8; q.kbT = 0.6;
          e.fire = 0.35; this.fx.sound('pad', e.x, e.y, e.z); this.fx.burst(e.x, e.y + 0.3, e.z, [0.6, 1, 0.7], 16, 3, 0.09, -0.5, 0.6, true); }
        if (e.fire > 0) e.fire -= dt;
      } else if (e.kind === 'golem') { this.golemStep(e, dt);
      } else if (e.kind === 'bug') { this.bugStep(e, dt);
      } else if (e.kind === 'dragon') { this.dragonStep(e, dt);
      } else if (e.kind === 'glue') {
        if (e.life != null) { e.life -= dt; if (e.life <= 0) { e.dead = true; continue; } } // [gear2] tơ nhện tự tan
        for (const q of this.players) { if (!q.alive || (q.team === e.team && !q.dummy) || Math.abs(q.x - e.x) > 0.65 || Math.abs(q.z - e.z) > 0.65 || Math.abs(q.y - e.y) > 0.6) continue;
          q.eff.rooted = e.web ? 1.6 : 2.5; q.eff.slow = Math.max(q.eff.slow || 0, 4); q.vx = 0; q.vz = 0; e.dead = true; this.fx.sound('glue', e.x, e.y, e.z); this.fx.burst(e.x, e.y + 0.3, e.z, [0.95, 0.85, 0.3], 18, 2, 0.1, 1, 0.8); break; }
      } else if (e.kind === 'turret') {
        e.life -= dt; if (e.life <= 0) { this.hurtEnt(e, 999, null); continue; }
        e.cd -= dt; const hx = e.x, hy = e.y + 1.05, hz = e.z;
        if (!e.tgt || !e.tgt.alive || e.scan <= 0) { e.scan = 0.3; e.tgt = null; let bd = GEAR.turretRange;
          for (const q of this.players) { if (!q.alive || (q.team === e.team && !q.dummy) || q.spawnProt > 0 || (q.eff.invis && !q.eff.revealed) || q.dummy && !this.cfg.dummyTargets) continue; const d = Math.hypot(q.x - hx, q.y + 1 - hy, q.z - hz); if (d < bd && w.los(hx, hy, hz, q.x, q.y + 1.2, q.z)) { bd = d; e.tgt = q; } } }
        e.scan -= dt;
        if (e.tgt) { const q = e.tgt, d = Math.hypot(q.x - hx, q.z - hz); const lt = d / 40; const tx = q.x + q.vx * lt - hx, ty = q.y + 1.1 - hy, tz = q.z + q.vz * lt - hz;
          const wy = Math.atan2(-tx, -tz); e.yaw += angDiff(e.yaw, wy) * Math.min(1, dt * 10); e.pitch += (Math.atan2(ty, Math.hypot(tx, tz)) - e.pitch) * Math.min(1, dt * 10);
          if (e.cd <= 0 && Math.abs(angDiff(e.yaw, wy)) < 0.25) { e.cd = GEAR.turretCd; const l = Math.hypot(tx, ty, tz) || 1; e.fire = 0.15;
            this.projs.push({ type: 'tbolt', x: hx + tx / l * 0.6, y: hy + ty / l * 0.6, z: hz + tz / l * 0.6, vx: tx / l * 40, vy: ty / l * 40, vz: tz / l * 40, grav: 0, owner: e.owner, team: e.team, life: 0.9, t: 0, dmg: 2.5 }); this.fx.sound('turret', hx, hy, hz); } }
        else e.yaw += dt * 0.6;
        if (e.fire > 0) e.fire -= dt;
      } else if (e.kind === 'hawk') {
        const T = this.teams[e.team]; if (!T || !T.alive) { e.dead = true; continue; }
        const A = this.hawkAnchor(e.team); e.cd -= dt; let gx, gy, gz, sp;
        if (e.st === 'dive' && (!e.tgt || !e.tgt.alive || Math.hypot(e.tgt.x - A[0], e.tgt.z - A[2]) > GEAR.hawkR + 6)) { e.st = 'orbit'; e.tgt = null; }
        if (e.st === 'orbit') { e.ang += dt * 1.2; gx = A[0] + Math.cos(e.ang) * 4; gy = A[1] + Math.sin(e.ang * 2) * 0.6; gz = A[2] + Math.sin(e.ang) * 4; sp = 9;
          if (e.cd <= 0) { let bd = GEAR.hawkR; for (const q of this.players) { if (!q.alive || q.team === e.team || q.spawnProt > 0 || (q.eff.invis && !q.eff.revealed) || q.dummy && !this.cfg.dummyTargets) continue; const d = Math.hypot(q.x - A[0], q.z - A[2]); if (d < bd && Math.abs(q.y - A[1]) < 9) { bd = d; e.tgt = q; } } if (e.tgt) { e.st = 'dive'; this.fx.sound('hawk', e.x, e.y, e.z); } else e.cd = 0.4; } }
        else { const q = e.tgt; gx = q.x; gy = q.y + 1.2; gz = q.z; sp = 15; }
        const dx = gx - e.x, dy = gy - e.y, dz = gz - e.z, d = Math.hypot(dx, dy, dz) || 1; const k = Math.min(1, dt * 5);
        e.vx += (dx / d * sp * Math.min(1, d) - e.vx) * k; e.vy += (dy / d * sp * Math.min(1, d) - e.vy) * k; e.vz += (dz / d * sp * Math.min(1, d) - e.vz) * k;
        e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
        if (e.st === 'dive' && d < 1.2) { const q = e.tgt; Object.assign(e.src, { x: e.x, y: e.y, z: e.z }); const hd = Math.hypot(q.x - e.x, q.z - e.z) || 1; this.damage(q, 2, e.src, 'hawk', [(q.x - e.x) / hd, (q.z - e.z) / hd], 0.7); this.fx.burst(q.x, q.y + 1.4, q.z, [0.9, 0.8, 0.6], 10, 3, 0.08, 0.5, 0.5); e.st = 'orbit'; e.tgt = null; e.cd = GEAR.hawkCd; e.vy = 8; }
      }
    }
    keep(this.ents, notDead);
  }
  // ================= [gear2] khiên, người đá, tơ nhện, ngọc hồi hương =================
  // (sx, sz): hướng từ người cầm khiên tới nguồn đòn; chặn khi nằm trong góc khiên (it.arc: cos góc lệch tối thiểu)
  shieldFacing(q, sx, sz) { const it = this.heldItem(q); const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), sd = Math.hypot(sx, sz); if (sd < 1e-6) return true; return (fx * sx + fz * sz) / sd >= (it.arc != null ? it.arc : 0.3); }
  shieldWear(q, amt) {
    const s = this.held(q); if (!s || ITEMS[s.id].kind !== 'shield' || !s.uses) return;
    s.uses -= Math.max(1, Math.ceil(amt)); if (s.uses <= 0) { q.inv[q.sel] = null; q.shieldUp = false; this.fx.sound('breakTool', q.x, q.y, q.z, q); this.fx.burst(q.x, q.y + 1.2, q.z, [0.6, 0.45, 0.3], 16, 3, 0.1, 1, 0.6); }
  }
  shieldHit(q, amt, src, kind, axe) {
    const it = this.heldItem(q); const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw);
    this.fx.sound('block', q.x, q.y + 1, q.z); this.fx.burst(q.x + fx * 0.55, q.y + 1.15, q.z + fz * 0.55, [0.9, 0.92, 1], 8, 3.5, 0.06, 0.5, 0.3, true);
    q.combatT = 0; if (src && src.combatT != null) src.combatT = 0;
    // khiên vừa đỡ: 0,45 s kế tiếp đòn trúng khiên không mòn thêm (bấm loạn không phá khiên tức thì)
    if (!(q.shIfr > 0)) { q.shIfr = 0.45; this.shieldWear(q, amt); }
    if (kind === 'melee' || kind === 'saw' || kind === 'golem') {
      // hất ngược kẻ đánh, người đỡ lùi nhẹ; khiên gai phản sát thương
      if (src && src.alive && src.vx != null && src !== q) { const ux = src.x - q.x, uz = src.z - q.z, ul = Math.hypot(ux, uz) || 1; if (src.id > 0) this.knock(src, ux / ul, uz / ul, (it.kb || 0.5) * 0.6, 0, 0, 0); q.vx -= ux / ul * 1.8; q.vz -= uz / ul * 1.8;
        if (it.spike && src.id > 0 && !this._thorn) { this._thorn = true; this.damage(src, amt * it.spike, q, 'thorns'); this._thorn = false; } }
    }
    if (axe && q.alive) { q.eff.shieldOff = 5; q.shieldUp = false; this.fx.sound('shieldBreak', q.x, q.y, q.z); this.fx.burst(q.x + fx * 0.5, q.y + 1.2, q.z + fz * 0.5, [0.7, 0.55, 0.35], 12, 3, 0.08, 1, 0.5); }
  }
  // tơ nhện: 5 ô hình chữ thập trên mặt đất quanh chỗ rơi
  spawnWebs(s, hb) {
    const w = this.world; let n = 0; const bx = Math.floor(s.x + (hb ? hb.nx * 0.5 : 0)), bz = Math.floor(s.z + (hb ? hb.nz * 0.5 : 0)), by = Math.floor(s.y + (hb && hb.ny > 0 ? 0.5 : 0));
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = bx + dx, z = bz + dz; let y = by + 1; while (y > by - 4 && !(w.solidAt(x, y - 1, z) && this.freeCell(x, y, z))) y--;
      if (y <= by - 4 || this.ents.some((e) => e.kind === 'glue' && Math.floor(e.x) === x && Math.floor(e.z) === z && e.y === y)) continue;
      this.ents.push({ kind: 'glue', web: true, x: x + 0.5, y, z: z + 0.5, team: s.team, hp: 2, t: 0, life: GEAR.webLife }); n++;
    }
    this.fx.sound('glue', s.x, s.y, s.z); this.fx.burst(s.x, s.y + 0.3, s.z, [0.95, 0.95, 0.95], 18, 3, 0.07, 0.6, 0.6); return n;
  }
  golemMove(e, mx, mz) {
    const w = this.world, nx = e.x + mx, nz = e.z + mz, cx = Math.floor(nx), cz = Math.floor(nz); let y = e.y;
    if (w.solidAt(cx, y, cz) || w.solidAt(cx, y + 1, cz)) { if (!w.solidAt(cx, y + 1, cz) && !w.solidAt(cx, y + 2, cz) && !w.solidAt(Math.floor(e.x), y + 2, Math.floor(e.z))) y++; else return false; }
    else if (!w.solidAt(cx, y - 1, cz)) { if (w.solidAt(cx, y - 2, cz)) y--; else return false; } // không bước khỏi mép vực
    e.x = nx; e.z = nz; e.y = y; return true;
  }
  golemStep(e, dt) {
    e.life -= dt; if (e.life <= 0) { this.hurtEnt(e, 999, null); return; }
    e.cd -= dt; e.scan -= dt; if (e.fire > 0) e.fire -= dt;
    if (e.tgt && (!e.tgt.alive || Math.hypot(e.tgt.x - e.hx, e.tgt.z - e.hz) > GEAR.golemR + 3)) e.tgt = null;
    if (e.scan <= 0) { e.scan = 0.3; let bd = GEAR.golemR; e.tgt = null;
      for (const q of this.players) { if (!q.alive || (q.team === e.team && !q.dummy) || q.spawnProt > 0 || (q.eff.invis && !q.eff.revealed) || (q.dummy && !this.cfg.dummyTargets)) continue;
        const dh = Math.hypot(q.x - e.hx, q.z - e.hz), d = Math.hypot(q.x - e.x, q.z - e.z); if (dh < GEAR.golemR + 2 && d < bd && Math.abs(q.y - e.y) < 5) { bd = d; e.tgt = q; } } }
    const q = e.tgt, tx = q ? q.x : e.hx, tz = q ? q.z : e.hz, dx = tx - e.x, dz = tz - e.z, dist = Math.hypot(dx, dz);
    if (dist > 0.05) { const wy = Math.atan2(-dx, -dz); e.yaw += angDiff(e.yaw, wy) * Math.min(1, dt * 8); }
    if (dist > (q ? 1.35 : 0.5)) { const v = (q ? 3.4 : 2) * dt; this.golemMove(e, dx / dist * v, dz / dist * v); }
    if (q && dist < 2.0 && Math.abs(q.y - e.y) < 2.2 && e.cd <= 0) {
      e.cd = GEAR.golemCd; e.fire = 0.45; Object.assign(e.src, { x: e.x, y: e.y, z: e.z });
      const got = this.damage(q, GEAR.golemDmg, e.src, 'golem', [dx / (dist || 1), dz / (dist || 1)], 1);
      if (got > 0) { q.vy = Math.max(q.vy, 10.5); q.onGround = false; q.fallFrom = null; }
      this.fx.sound('slam', e.x, e.y, e.z); this.fx.burst(q.x, q.y + 1.1, q.z, [0.7, 0.68, 0.62], 12, 3, 0.1, 1, 0.5);
    }
  }
  // ngọc hồi hương: đứng yên kênh 2,5 s; di chuyển hoặc mất máu = huỷ
  startRecall(p, slot) {
    if (p.recall) return; p.useCd = 0.5; p.recall = { t: GEAR.recallT, x: p.x, z: p.z, hp: p.hp + p.absorb }; p.eff.recall = GEAR.recallT; p.swingT = 0.2; p.swingN++;
    this.fx.sound('blink', p.x, p.y, p.z, p); void slot;
  }
  recallStep(p, dt) {
    const r = p.recall;
    if (Math.hypot(p.x - r.x, p.z - r.z) > 0.8 || p.hp + p.absorb < r.hp - 0.01 || this.heldItem(p).gad !== 'recall') { p.recall = null; delete p.eff.recall; this.fx.sound('deny', p.x, p.y, p.z, p); return; }
    r.t -= dt; p.eff.recall = Math.max(0.05, r.t);
    if (this.tick % 3 === 0) { const a = this.time * 9; this.fx.burst(p.x + Math.cos(a) * 0.7, p.y + 0.2 + (1 - r.t / GEAR.recallT) * 1.6, p.z + Math.sin(a) * 0.7, [0.55, 1, 0.8], 2, 0.5, 0.07, -0.5, 0.5, true); }
    if (r.t > 0) return;
    p.recall = null; delete p.eff.recall; if (!this.take(p, 'recall', 1)) return;
    const sp = this.map.teams[p.team].spawn; this.fx.burst(p.x, p.y + 1, p.z, [0.55, 1, 0.8], 22, 3, 0.1, 0, 0.7, true);
    p.x = sp[0]; p.y = sp[1]; p.z = sp[2]; p.vx = p.vy = p.vz = 0; p.fallFrom = null; p.grapple = null;
    this.fx.burst(p.x, p.y + 1, p.z, [0.55, 1, 0.8], 26, 3, 0.1, 0, 0.7, true); this.fx.sound('blink', p.x, p.y, p.z);
  }
  // nổ: r bán kính, dmg tối đa, power: phá khối có br ≤ power
  explode(x, y, z, r, dmg, power, owner, cause, kbMul = 1) {
    const w = this.world; const R = Math.ceil(r);
    for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const bx = Math.floor(x + dx), by = Math.floor(y + dy), bz = Math.floor(z + dz); const d = Math.hypot(bx + 0.5 - x, by + 0.5 - y, bz + 0.5 - z); if (d > r) continue;
      const b = w.get(bx, by, bz); if (!b || b === B.BED) continue; if (!w.isPlaced(bx, by, bz)) continue;
      if (BLOCKS[b].br > power) continue;
      if (BLOCKS[b].br === power && d > r * 0.7 && power > 0) continue;
      if (d > 1 && this.blastShield(x, y, z, bx, by, bz, power)) continue; // [tgA26] kính chống nổ / khối cứng che chắn khối phía sau
      w.set(bx, by, bz, 0); if (this.rnd() < 0.25) this.fx.breakFx(bx, by, bz, b, true);
    }
    for (const q of this.players) {
      if (!q.alive) continue; const dx = q.x - x, dy = q.y + 0.9 - y, dz = q.z - z, d = Math.hypot(dx, dy, dz); if (d > r + 1.2) continue;
      const f = 1 - d / (r + 1.2); const hd = Math.hypot(dx, dz) || 1;
      const self = owner && q === owner;
      const amt = self ? dmg * f * 0.35 : dmg * f;
      if (!self && owner && q.team === owner.team && !q.dummy) { // đồng đội: chỉ hất
        q.vx += dx / hd * 8 * f * kbMul; q.vz += dz / hd * 8 * f * kbMul; q.vy = Math.max(q.vy, 6 * f * kbMul); q.onGround = false; continue; }
      let kb = (1.2 + f * 1.6) * kbMul * (q.boots === 2 ? 0.65 : 1); let am = amt;
      if (q.shieldUp && this.shieldFacing(q, -dx, -dz)) { am *= 0.4; kb *= 0.5; this.shieldWear(q, amt * 0.6); } // [gear2] khiên đỡ bớt vụ nổ phía trước
      this.damage(q, am, self ? null : owner, cause, [dx / hd, dz / hd], 0, false);
      q.vx += dx / hd * 7 * kb * f; q.vz += dz / hd * 7 * kb * f; q.vy = Math.max(q.vy, (dy > -0.5 ? 9.5 : 5) * f * kbMul + 2); q.onGround = false;
      if (self) { q.fallFrom = q.y; }
    }
    for (const e of this.ents) { if (e.dead || e.kind === 'hawk' || e.kind === 'dragon' || (owner && e.team === owner.team)) continue; const d = Math.hypot(e.x - x, e.y + 0.5 - y, e.z - z); if (d < r + 0.6) this.hurtEnt(e, dmg * 1.5 * (1 - d / (r + 1)), owner); }
    this.fx.explosion(x, y, z, r, cause);
  }
  stepTnt(dt) {
    for (const t of this.tnts) {
      t.fuse -= dt;
      if (t.fuse <= 0) { this.explode(t.x, t.y + 0.5, t.z, 4.2, 9, 1, t.owner, 'tnt', 1.2); t.dead = true; }
    }
    keep(this.tnts, notDead);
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
    if (this.tick % 20 === 0) keep(this.drops, notDead);
  }
  // [tgA26] chia tài nguyên máy phát đảo nhà: đồng đội đứng sát máy phát (≤ 2,2 khối) cũng nhận một phần bằng như vậy – như thể loại gốc
  genSplit(p, d) {
    const T = this.teams[p.team]; if (!T || T.players.length < 2) return;
    for (const q of T.players) { if (q === p || !q.alive || q.dummy || Math.hypot(q.x - d.x, q.z - d.z) > 2.2 || Math.abs(q.y - d.y) > 2) continue; this.give(q, d.id, d.n); this.fx.pickup(q, d); }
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
        if (g.ti <= 0) { g.ti = 1.25; if (this.pile('iron', g.x, g.y, g.z) < 48) this.spawnDrop('iron', g.x, g.y, g.z).gt = g.team + 1; }
        if (g.tg <= 0) { g.tg = 7; if (this.pile('gold', g.x, g.y, g.z) < 12) this.spawnDrop('gold', g.x, g.y, g.z).gt = g.team + 1; }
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
    for (const T of this.teams) { if (!T) continue; T.trapCd -= dt; if (T.domeT > 0) T.domeT -= dt; }
  }
  triggerTrap(T, intruder) {
    const tid = T.traps.shift(); T.trapCd = 4;
    if (tid === 'alarm') { delete intruder.eff.invis; intruder.eff.revealed = 8; }
    if (tid === 'slow') { intruder.eff.slow = 6; intruder.eff.blind = 6; }
    if (tid === 'counter') { for (const p of T.players) if (p.alive) p.eff.boost = 10; }
    if (tid === 'freeze') { intruder.eff.frozen = 2; intruder.eff.slow = 6; intruder.vx = intruder.vz = 0; }
    if (tid === 'fatigue') intruder.eff.fatigue = 12;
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
