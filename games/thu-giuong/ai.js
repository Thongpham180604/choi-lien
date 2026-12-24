// Bed War – trí tuệ máy: thu thập, mua đồ, xây phòng thủ giường, bắc cầu tấn công, giao chiến
import { ITEMS, BLOCKS, B, SHOP, UPGRADES, TRAPS } from './data.js';
import { angDiff, clamp } from './math.js';
import { G } from './world.js';
const canBlock = (it) => !!it && it.kind === 'melee' && it.slot === 'sword'; // [combat] giống sim.canBlock

export const DIFF = [
  { id: 'easy', vi: 'Dễ', en: 'Easy', react: 0.55, aim: 0.22, turn: 4.5, place: 0.42, cps: 0.55, strafe: 0.2, jumpCrit: 0, clutch: 0, fireball: 0, bow: 0.2, rushAt: 75, buyMul: 0.6, sneakBridge: true, clk: 3.2, wtap: 0, block: 0, critT: 0, combo: 0 /* [combat] */ },
  { id: 'normal', vi: 'Thường', en: 'Normal', react: 0.32, aim: 0.12, turn: 7.5, place: 0.3, cps: 0.42, strafe: 0.45, jumpCrit: 0.2, clutch: 0.25, fireball: 0.3, bow: 0.5, rushAt: 55, buyMul: 0.85, sneakBridge: true, clk: 5.5, wtap: 0.3, block: 0.08, critT: 0.25, combo: 0.3 /* [combat] */ },
  { id: 'hard', vi: 'Khó', en: 'Hard', react: 0.2, aim: 0.06, turn: 11, place: 0.2, cps: 0.38, strafe: 0.75, jumpCrit: 0.5, clutch: 0.6, fireball: 0.6, bow: 0.8, rushAt: 40, buyMul: 1, sneakBridge: false, clk: 8.5, wtap: 0.75, block: 0.3, critT: 0.6, combo: 0.7 /* [combat] */ },
  { id: 'insane', vi: 'Điên cuồng', en: 'Insane', react: 0.12, aim: 0.03, turn: 16, place: 0.15, cps: 0.34, strafe: 0.95, jumpCrit: 0.75, clutch: 0.9, fireball: 0.8, bow: 1, rushAt: 30, buyMul: 1.15, sneakBridge: false, clk: 11.5, wtap: 0.95, block: 0.5, critT: 0.85, combo: 0.95 /* [combat] */ },
];
// thứ tự mua sắm (id cửa hàng, điều kiện)
const PLAN = [
  ['wool', (g, p) => g.count(p, 'wool') < 32],
  ['sw1', (g, p) => g.bestSword(p) < 1],
  ['armor1', (g, p) => p.armor < 1],
  ['wool', (g, p) => g.count(p, 'wool') < 48],
  ['pick0', (g, p) => p.tiers.pick < 0],
  ['sw2', (g, p) => g.bestSword(p) < 2],
  ['shears', (g, p) => !p.hasShears],
  ['fireball', (g, p, d) => d.fireball > 0 && g.count(p, 'fireball') < 1],
  ['heal', (g, p) => g.count(p, 'heal') < 1],
  ['armor2', (g, p) => p.armor < 2],
  ['plank', (g, p) => g.count(p, 'plank') < 16],
  ['bow', (g, p, d) => d.bow > 0.4 && g.count(p, 'bow') < 1],
  ['arrow', (g, p, d) => d.bow > 0.4 && g.count(p, 'bow') > 0 && g.count(p, 'arrow') < 16],
  ['pick0', (g, p) => p.tiers.pick < 2],
  ['axe0', (g, p) => p.tiers.axe < 1],
  ['tnt', (g, p, d) => d.fireball > 0.5 && g.count(p, 'tnt') < 1],
  ['sw3', (g, p) => g.bestSword(p) < 3],
  ['armor3', (g, p) => p.armor < 3],
  ['apple', (g, p) => g.count(p, 'apple') < 2],
  ['rock', (g, p) => g.count(p, 'rock') < 12],
];
// [arsenal] đồ mới: mỗi máy có "gu" riêng (vũ khí đặc trưng + món ném) → trận đa dạng; chèn vào kế hoạch theo vị trí
const STYLES = ['dagger', 'katana', 'scythe', 'mace', 'flail', 'trident', 'lance', 'whip', 'fang', 'katana'];
const GADGETS = ['javelin', 'sticky', 'frostbomb', 'tribow', 'knife', 'cluster', 'taxe', 'web', 'repeater'];
const has = (p, id) => p.inv.some((s) => s && s.id === id);
const PLAN2 = [
  // [cmb] đủ khối cho cả cây cầu trước khi đi đánh (ước từ đường A* có cầu tới giường địch) – trước đây hết len giữa đường rồi kẹt
  [0, () => 'wool', (g, p, d, b) => b.needB > 0 && b.blocks() < b.needB],
  // [cmb] lớp bọc trong cùng bằng đá khối (kiếm phá rất lâu, cần cuốc) – máy thường+ chờ đủ tiền mua trước khi bọc giường
  [1, () => 'rock', (g, p, d, b) => d.idx >= 1 && g.teams[p.team].bed && b.defended < 2 && g.time < 150 && g.count(p, 'rock') + g.count(p, 'plank') < 8, true],
  [7, () => 'fireball', (g, p, d, b) => b.role === 'defend' && d.idx >= 1 && g.count(p, 'fireball') < 2],
  [9, () => 'bow', (g, p, d, b) => b.role === 'defend' && d.bow >= 0.5 && !has(p, 'bow') && !has(p, 'bow2') && !has(p, 'bow3') && !has(p, 'tribow')],
  [9, () => 'arrow', (g, p, d, b) => b.role === 'defend' && (has(p, 'bow') || has(p, 'bow2') || has(p, 'bow3')) && g.count(p, 'arrow') < 16],
  [12, () => 'speed', (g, p, d, b) => d.idx >= 2 && b.role !== 'defend' && p.res[3] >= 2 && g.count(p, 'speed') < 1],
  [12, () => 'bridge', (g, p, d, b) => d.idx >= 2 && b.role !== 'defend' && p.res[3] >= 1 && g.count(p, 'bridge') < 1],
  [14, () => 'invis', (g, p, d, b) => d.idx >= 3 && b.role !== 'defend' && p.res[3] >= 3 && g.count(p, 'invis') < 1],
  [14, () => 'tnt', (g, p, d, b) => d.idx >= 1 && b.role !== 'defend' && b.hardBed && g.count(p, 'tnt') < 2],
  [14, () => 'pick0', (g, p, d, b) => b.hardBed && p.tiers.pick < 2],
  [3, (b) => b.style, (g, p, d, b) => d.idx >= 1 && g.bestSword(p) >= 1 && !has(p, b.style)],
  [6, () => 'raft', (g, p, d) => d.clutch > 0.2 && g.count(p, 'raft') < 1],
  [8, (b) => b.gadget, (g, p, d, b) => d.idx >= 1 && (b.gadget === 'tribow' || b.gadget === 'repeater' ? !has(p, b.gadget) : g.count(p, b.gadget) < 2)],
  [8, () => 'arrow', (g, p, d) => (has(p, 'tribow') || has(p, 'bow') || has(p, 'repeater')) && g.count(p, 'arrow') < 12],
  // [gear2] khiên (máy thủ / máy giỏi), giày, người đá, sữa thanh tẩy trước khi đánh đảo có bẫy
  [9, (b) => (b.p.res[1] >= 30 ? 'shield2' : 'shield'), (g, p, d, b) => (b.role === 'defend' || d.idx >= 2) && d.idx >= 1 && !p.inv.some((s) => s && ITEMS[s.id].kind === 'shield')],
  [2, () => 'plank', (g, p, d, b) => b.role === 'defend' && d.idx >= 1 && g.teams[p.team].bed && g.count(p, 'plank') < 16],
  [9, () => 'bug', (g, p, d, b) => d.idx >= 1 && (b.role === 'defend' || d.idx >= 2) && g.count(p, 'bug') < 1], // [tgA26]
  [12, () => 'bow3', (g, p, d) => d.bow > 0.7 && p.res[3] >= 4 && !has(p, 'bow3') && has(p, 'bow')],
  [9, () => 'golem', (g, p, d, b) => b.role === 'defend' && d.idx >= 1 && g.teams[p.team].bed && !has(p, 'golem') && !g.ents.some((e) => e.kind === 'golem' && e.team === p.team)],
  [12, () => 'boots_a', (g, p, d) => d.idx >= 2 && !p.boots],
  [12, () => 'milk', (g, p, d, b) => d.idx >= 1 && b.role !== 'defend' && g.count(p, 'milk') < 1 && g.teams.some((T) => T && T.id !== p.team && T.alive && T.traps.length)],
  [15, () => 'regen', (g, p, d) => d.idx >= 1 && g.count(p, 'regen') < 1],
  [20, () => 'armor4', (g, p, d) => d.idx >= 2 && p.armor === 3],
  [9, () => 'turret', (g, p, d, b) => b.role === 'defend' && g.teams[p.team].bed && g.count(p, 'turret') < 1 && !g.ents.some((e) => e.kind === 'turret' && e.team === p.team)],
  [9, () => 'glue', (g, p, d, b) => b.role === 'defend' && g.teams[p.team].bed && g.count(p, 'glue') < 1 && g.ents.filter((e) => e.kind === 'glue' && e.team === p.team).length < 3],
  [12, () => 'strength', (g, p, d) => d.idx >= 2 && g.count(p, 'strength') < 1],
  [15, () => 'capple', (g, p, d) => d.idx >= 2 && g.count(p, 'capple') < 1],
  [15, () => 'arrow_fire', (g, p, d) => d.idx >= 2 && (has(p, 'tribow') || has(p, 'bow')) && g.count(p, 'arrow_fire') < 4],
];
const FULL_PLAN = (() => { const out = PLAN.map(([id, cond]) => [() => id, cond, false]); for (const [at, idf, cond, must] of PLAN2.slice().reverse()) out.splice(at, 0, [idf, cond, !must]); return out; })(); // true = tuỳ chọn: chưa đủ tiền thì bỏ qua, không chặn kế hoạch


// ---------- tìm đường (A*) ----------
// [flow] không cấp phát: bảng băm địa chỉ mở + đống nhị phân trên mảng định kiểu (dùng lại giữa các lần gọi)
const HC = 1 << 16, HM = HC - 1;
const HK = new Int32Array(HC), HG = new Float32Array(HC), HP = new Int32Array(HC), HT = new Uint8Array(HC), HS = new Uint16Array(HC); let stamp = 0;
const QF = new Float32Array(HC), QK = new Int32Array(HC), QG = new Float32Array(HC); let qn = 0;
function slot(k) { let i = Math.imul(k, 0x9E3779B1) >>> 16 & HM; while (HS[i] === stamp && HK[i] !== k) i = (i + 1) & HM; return i; }
function qpush(f, k, g) { if (qn >= HC) return; let i = qn++; while (i > 0) { const pi = (i - 1) >> 1; if (QF[pi] <= f) break; QF[i] = QF[pi]; QK[i] = QK[pi]; QG[i] = QG[pi]; i = pi; } QF[i] = f; QK[i] = k; QG[i] = g; }
let popK = 0, popG = 0;
function qpop() {
  popK = QK[0]; popG = QG[0]; qn--; if (!qn) return; const f = QF[qn], k = QK[qn], g = QG[qn];
  let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i, mv = f; if (l < qn && QF[l] < mv) { m = l; mv = QF[l]; } if (r < qn && QF[r] < mv) m = r; if (m === i) break; QF[i] = QF[m]; QK[i] = QK[m]; QG[i] = QG[m]; i = m; }
  QF[i] = f; QK[i] = k; QG[i] = g;
}
const NAV_MAX = 3500;
// [flow] ô "trống" (không khí, cây cỏ, nước/dung nham chảy): đứng/đi xuyên được, đặt khối đè lên được
const FREE = new Uint8Array(256); FREE[0] = 1; for (let i = 0; i < BLOCKS.length; i++) { const k = BLOCKS[i]; if (k && k.thru && !k.solid) FREE[i] = 1; }
const DX = [1, -1, 0, 0], DZ = [0, 0, 1, -1], DYS = [0, 1, -1, -2, -3];
const BRIDGE_C = 1.7, PILLAR_C = 2.6; // chi phí thêm cho 1 khối bắc cầu / 1 tầng xây cột (đi bộ = 1)
// A* trên ô đứng được; opt.build (bot còn khối): thêm bước "bắc cầu" (đặt khối dưới ô kế bên cùng tầng) và "xây cột" (nhảy + đặt khối dưới chân)
// → vòng qua tường cao, leo lên vách, sang đảo khác theo đường gấp khúc. Mỗi điểm đường: [x+0.5, y, z+0.5, loại] (0 đi, 1 cầu, 2 cột)
export function findPath(w, sx, sy, sz, gx, gy, gz, opt) {
  const build = !!(opt && opt.build), maxY = (opt && opt.maxY) || 50, W = build ? 1.45 : 1.1, hy = build ? 0.8 : 0.5;
  const SX = w.sx, SY = w.sy, SZ = w.sz, d = w.d, SXZ = SX * SZ;
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= SX || y >= SY || z >= SZ ? 0 : d[y * SXZ + z * SX + x]);
  const solid = (x, y, z) => w.solidAt(x, y, z);
  const free = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < SX && y < SY && z < SZ && FREE[d[y * SXZ + z * SX + x]] === 1;
  const stand = (x, y, z) => { if (x < 0 || y < 0 || z < 0 || x >= SX || y >= SY || z >= SZ) return false; return solid(x, y - 1, z) && !solid(x, y, z) && !solid(x, y + 1, z); };
  // điểm xuất phát: ô đứng gần nhất
  if (!stand(sx, sy, sz)) { if (stand(sx, sy + 1, sz)) sy++; else if (stand(sx, sy - 1, sz)) sy--; else if (!(build && free(sx, sy, sz) && free(sx, sy + 1, sz))) return null; }
  stamp = (stamp + 1) & 0xffff; if (!stamp) { HS.fill(0); stamp = 1; } qn = 0;
  const h = (x, y, z) => Math.hypot(x - gx, z - gz) + Math.abs(y - gy) * hy;
  const k0 = (sy * SZ + sz) * SX + sx; { const i = slot(k0); HS[i] = stamp; HK[i] = k0; HG[i] = 0; HP[i] = -1; HT[i] = 0; } qpush(h(sx, sy, sz) * W, k0, 0);
  let best = k0, bh = h(sx, sy, sz), n = 0, used = 1;
  const lim = (opt && opt.lim) || Math.min(NAV_MAX, 260 + ((gx - sx) * (gx - sx) + (gz - sz) * (gz - sz)) * 3); // giới hạn theo khoảng cách
  const add = (pk, nx, ny, nz, ng, kd) => { const nk = (ny * SZ + nz) * SX + nx; const i = slot(nk); if (HS[i] === stamp) { if (HG[i] <= ng) return; } else { if (used > HC * 0.7) return; used++; HS[i] = stamp; HK[i] = nk; } HG[i] = ng; HP[i] = pk; HT[i] = kd; qpush(ng + h(nx, ny, nz) * W, nk, ng); };
  while (qn && n < lim) {
    qpop(); const ck = popK, g0 = popG; const ci = slot(ck); if (g0 > HG[ci]) continue; n++;
    const x = ck % SX, z = ((ck / SX) | 0) % SZ, y = (ck / SXZ) | 0; const hc = h(x, y, z);
    if (hc < bh) { bh = hc; best = ck; }
    if (Math.abs(x - gx) <= 1 && Math.abs(z - gz) <= 1 && Math.abs(y - gy) <= 2) { best = ck; bh = 0; break; }
    for (let di = 0; di < 4; di++) {
      const nx = x + DX[di], nz = z + DZ[di]; let level = false;
      for (let j = 0; j < 5; j++) {
        const dy = DYS[j], ny = y + dy; if (!stand(nx, ny, nz)) continue;
        if (dy > 0 && solid(x, y + 2, z)) continue;
        if (dy < 0) { let ok = true; for (let k = 0; k > dy; k--) if (solid(nx, y + k, nz) || solid(nx, y + k + 1, nz)) ok = false; if (!ok) continue; }
        add(ck, nx, ny, nz, g0 + 1 + (dy > 0 ? 0.6 : dy < 0 ? 0.35 * -dy : 0), 0); level = dy >= 0; break;
      }
      // bắc cầu sang ô kế bên cùng tầng (kể cả khi có chỗ nhảy xuống – A* tự chọn rẻ hơn)
      if (build && !level && y - 1 >= 4 && y - 1 <= maxY && free(nx, y - 1, nz) && free(nx, y, nz) && free(nx, y + 1, nz)) add(ck, nx, y, nz, g0 + 1 + BRIDGE_C, 1);
    }
    // xây cột lên 1 tầng tại chỗ
    if (build && y <= maxY && free(x, y, z) && free(x, y + 1, z) && free(x, y + 2, z)) add(ck, x, y + 1, z, g0 + 1 + PILLAR_C, 2);
  }
  // dựng lại đường tới ô tốt nhất
  const path = []; let k = best;
  while (k !== -1) { const i = slot(k); if (HS[i] !== stamp) break; const x = k % SX, z = ((k / SX) | 0) % SZ, y = (k / SXZ) | 0; path.push([x + 0.5, y, z + 0.5, HT[i]]); k = HP[i]; if (path.length > 400) break; }
  path.reverse(); return { path, full: bh < 2, n };
}

export class Bot {
  constructor(game, p, diff, role) {
    this.g = game; this.p = p; this.d = DIFF[diff] || DIFF[1]; this.role = role || 'rush';
    this.state = 'gather'; this.t = 0; this.react = 0; this.enemy = null; this.target = null; this.defended = 0; this.stuck = 0; this.last = [p.x, p.z]; this.side = 1; this.sideT = 0;
    this.placeT = 0; this.aimOff = [0, 0]; this.aimT = 0; this.avoidT = 0; this.avoidDir = 1; this.wantYaw = p.yaw; this.wantPitch = 0; this.gatherT = 12 + Math.random() * 10; this.buyT = 0; this.home = game.map.teams[p.team];
    this.thinkT = 0; this.plan = null; this.chaseT = 0; this.jumpT = 0; this.bridging = false;
    this.aimCur = [0, 0]; this.yawV = 0; this.pitV = 0; this.wtapT = 0; this.lastSwing = 0; this.jitT = Math.random() * 10;
    this.style = STYLES[(p.id * 7 + (game.cfg.seed || 0)) % STYLES.length]; this.gadget = GADGETS[(p.id * 5 + 3 + (game.cfg.seed || 0)) % GADGETS.length]; this.gearT = 0;
    if (this.d.idx == null) DIFF.forEach((x, i) => { x.idx = i; });
  }
  think(dt) {
    const g = this.g, p = this.p, c = p.ctl, d = this.d;
    c.mx = 0; c.mz = 0; c.jump = false; c.attack = false; c.use = false; c.sneak = false; c.sprint = false; c.autoJump = true; c.edge = false; c.clicks = 0; // [combat] clicks: cú bấm đánh
    this.t += dt; this.react -= dt; this.placeT -= dt; this.aimT -= dt; this.buyT -= dt; this.sideT -= dt; this.thinkT -= dt;
    if (this.aimT <= 0) { this.aimT = 0.4 + Math.random() * 0.5; this.aimOff[0] = (Math.random() - 0.5) * d.aim * 2; this.aimOff[1] = (Math.random() - 0.5) * d.aim * 1.4; }
    // độ lệch ngắm trôi dần (tay người), không nhảy cóc
    const ak = 1 - Math.exp(-dt * 3.5); this.aimCur[0] += (this.aimOff[0] - this.aimCur[0]) * ak; this.aimCur[1] += (this.aimOff[1] - this.aimCur[1]) * ak;
    // cứu nguy: đang rơi xuống hư không → đặt khối dưới chân
    // [arsenal] phao mây cứu khi rơi xuống vực
    if (!p.onGround && p.vy < -8 && p.y < this.home.c[1] - 2 && this.noGround(p.x, p.y, p.z, 10) && Math.random() < d.clutch * dt * 10) { const i = p.inv.findIndex((s) => s && s.id === 'raft'); if (i >= 0 && p.useCd <= 0) { p.sel = i; g.useRaft(p, p.inv[i]); } }
    if (!p.onGround && p.vy < -6 && this.noGround(p.x, p.y, p.z, 6) && Math.random() < d.clutch * dt * 8) { this.selBlock(); const y = Math.floor(p.y) - 1; if (this.g.canPlaceAt(Math.floor(p.x), y, Math.floor(p.z), p)) this.place(Math.floor(p.x), y, Math.floor(p.z), true); }
    // uống thuốc khi máu thấp
    if (p.hp < 7 && p.useCd <= 0) { for (const id of ['capple', 'heal', 'regen', 'apple']) { const i = p.inv.findIndex((s) => s && s.id === id); if (i >= 0) { p.sel = i; c.use = true; this.turn(dt); return; } } }
    // [gear2] sắp vào đảo địch còn bẫy: uống sữa thanh tẩy; mắc hiệu ứng xấu nặng cũng uống
    if (p.useCd <= 0 && !p.eff.trapImm && (this.state === 'rush' || p.eff.slow > 2 || p.eff.venom || p.eff.frozen) && this.tick2() && this.milkNow()) { const i = p.inv.findIndex((s) => s && s.id === 'milk'); if (i >= 0) { p.sel = i; c.use = true; this.turn(dt); return; } }
    // kẻ địch gần
    // [cmb] vừa hồi sinh: về máy phát gom đồ lại từ đầu (trước đây giữ trạng thái cũ, chạy đi đánh tay không)
    if (p.deaths !== this.seenDeaths) { const first = this.seenDeaths == null; this.seenDeaths = p.deaths; if (!first) { this.state = 'gather'; this.gatherT = this.t + 6; this.path = null; this.rushOK = null; this.homeBest = null; this.tntT = 0; this.holdSince = null; } }
    if (this.state === 'gather' && this.prevState !== 'gather') this.gatherStart = this.t; this.prevState = this.state;
    if (this.thinkT <= 0) { this.thinkT = 0.25; this.enemy = this.findEnemy(); this.decide(); }
    if (this.enemy && this.enemy.alive) { const e = this.enemy; const dist = Math.hypot(e.x - p.x, e.z - p.z); if (dist < (this.state === 'defend' ? 16 : 11) || this.state === 'hunt' || (this.focus && this.focus.q === e)) { this.fight(e, dist, dt); this.turn(dt); return; } }
    // [ping] lệnh "Cần giúp!" của đồng đội: chạy tới chi viện
    const cm = this.cmd; if (cm && cm.kind === 'help') { const q = cm.p; if (g.time > cm.until || !q.alive) this.cmd = null; else if (Math.hypot(q.x - p.x, q.z - p.z) > 3.5) { this.moveTo(q.x, q.y, q.z, dt, 2.5); this.lookAhead(); this.turn(dt); return; } }
    // [cmb] thủ nhà: kẻ địch đang bắc cầu tới → cầu lửa / cung hất khỏi cầu (đòn kinh điển của thể loại)
    if ((this.state === 'defend' || this.state === 'gather' || this.state === 'shop') && this.antiBridge(dt)) { this.turn(dt); return; }
    switch (this.state) {
      case 'gather': this.gather(dt); break;
      case 'shop': this.goShop(dt); break;
      case 'defend': this.defend(dt); break;
      case 'rush': this.rush(dt); break;
      case 'hunt': this.rush(dt); break;
      case 'crys': this.goCrys(dt); break;
      case 'hill': this.hill(dt); break;
      case 'home': { const sp = this.home.spawn; if (this.useRecall(dt)) break;
        // [cmb] mắc kẹt (hết khối, không đường về): còn giường thì nhảy xuống vực để hồi sinh ở nhà – như người chơi thật
        const dh = this.dist2(sp); if (this.homeBest == null || dh < this.homeBest - 1) { this.homeBest = dh; this.homeT = this.t; }
        if (dh > 14 && !this.hasBlocks() && this.t - this.homeT > 6 && this.leap(dt)) break;
        if (this.moveTo(sp[0], sp[1], sp[2], dt, 2, false)) { this.state = 'gather'; this.gatherT = this.t + 8; this.homeBest = null; } break; }
    }
    this.turn(dt);
  }
  // [gear2] tiện ích mới
  tick2() { return this.thinkT >= 0.24; }
  milkNow() {
    const g = this.g, p = this.p; if (p.eff.slow > 2 || p.eff.venom || p.eff.frozen || p.eff.blind > 2) return true;
    if (this.target == null) return false; const T = g.teams[this.target]; if (!T || !T.traps.length) return false;
    const c = g.map.teams[this.target].c; return Math.hypot(c[0] - p.x, c[2] - p.z) < 18;
  }
  useRecall(dt) {
    const g = this.g, p = this.p, c = p.ctl; const i = p.inv.findIndex((s) => s && s.id === 'recall'); if (i < 0) return false;
    if (this.dist2(this.home.c) < 20 || this.enemy) return false; p.sel = i; c.mx = 0; c.mz = 0; if (!p.recall && p.useCd <= 0 && p.onGround) c.use = true; void dt; return true;
  }
  // ---------- quyết định ----------
  decide() {
    const g = this.g, p = this.p, T = g.teams[p.team];
    // [cmb] đội ≥ 3 người: thêm một máy thủ (người cuối đội) – đội đông mà chỉ 1 người canh thì giường mất trong phút đầu
    if (!this.roleSet) { this.roleSet = true; const P = T.players.filter((q) => q.bot); if (P.length >= 3 && this.role === 'rush' && P[P.length - 1] === p && P.filter((q) => q.bot.role === 'defend').length < 2) this.role = 'defend'; }
    const wool = g.count(p, 'wool') + g.count(p, 'plank') + g.count(p, 'rock');
    const want = this.nextBuy();
    const nearHome = this.dist2(this.home.c) < 14;
    // [cmb] máy thường+ chỉ đi đánh khi trang bị theo kịp nhịp trận (kiếm + giáp theo mốc thời gian), chờ tối đa 50 s mỗi lượt
    const ready = this.gearReady(); if (ready) this.holdSince = null; else if (this.holdSince == null) this.holdSince = this.t;
    const holdOn = this.d.idx >= 1 && !ready && this.t - this.holdSince < 70 && (T.bed || g.time < 780);
    if (this.state === 'gather' && this.t > this.gatherT) { if (want && nearHome) this.state = 'shop'; else if (holdOn && nearHome) this.gatherT = this.t + 2; else this.state = 'rush'; }
    if (this.state !== 'shop' && want && nearHome && this.buyT <= 0) this.state = 'shop';
    if (this.state === 'shop' && !want) { this.state = T.bed && this.defended < 2 && wool >= 16 ? 'defend' : (this.role === 'defend' ? 'defend' : holdOn ? 'gather' : 'rush'); if (this.state === 'gather') this.gatherT = this.t + 3; }
    if (this.state === 'rush' && wool < 6 && !g.cfg.infinite) { this.state = nearHome ? 'gather' : 'home'; this.gatherT = this.t + 8; }
    if (this.state === 'home') { if (nearHome) { this.state = 'gather'; this.gatherT = this.t + 10; } }
    // giường nhà bị tấn công
    if (T.bed && (this.role === 'defend' || this.dist2(this.home.c) < 30)) { for (const q of g.players) if (q.alive && q.team !== p.team && this.dist2([q.x, q.y, q.z], this.home.bed) < 8) { this.state = 'defend'; this.enemy = q; if (g.fx && g.fx.botPing) g.fx.botPing(p, 'bed', q); break; } }
    if (this.role === 'defend' && this.state === 'rush' && T.bed && g.time < (this.d.rushAt + 120)) this.state = 'defend'; // [flow] mất giường thì thủ cũng đi đánh (trước đây đứng im)
    if (this.state === 'defend' && this.role !== 'defend' && this.defended >= 2 && g.time > this.d.rushAt) this.state = 'rush';
    // mục tiêu tấn công
    if ((this.state === 'rush' || this.state === 'hunt') && (this.target == null || !this.validTarget(this.target))) this.target = this.pickTarget();
    // [cmb] chỉ xuất phát khi đủ khối cho cây cầu (ước theo đường A*), thiếu thì gom tiền mua thêm len
    if (this.state === 'rush' && holdOn && nearHome && this.rushOK == null && !(this.cmd && this.cmd.kind === 'attack')) { this.state = 'gather'; this.gatherT = this.t + 2; }
    if (this.state !== 'rush') this.rushOK = null;
    else if (this.target != null && !g.cfg.infinite && this.rushOK !== this.target && nearHome) {
      const need = this.bridgeNeed(this.target);
      if (need === 999) { /* chưa tính được (hết ngân sách nhịp này): đứng chờ 1 nhịp */ this.state = 'gather'; this.gatherT = this.t + 0.3; }
      else if (this.needB = need, wool < need && g.time < 780) { this.state = 'gather'; this.gatherT = this.t + 5; } else { this.rushOK = this.target; this.needB = 0; this.rushT0 = this.t; this.holdSince = null; }
    }
    if (this.state === 'rush' && this.target == null) this.state = this.role === 'defend' ? 'defend' : 'gather';
    if (this.state === 'gather' && T.upg && p.res[2] >= 2 && nearHome) this.buyUpgrades();
    // [glue] luật Vua đảo: máy tấn công lần lượt lên chiếm đỉnh đảo giữa (mỗi ~40 s giữ 20 s; đội khác đang ghi điểm thì đi sớm hơn)
    if (g.rs && g.rs.pub && g.rs.pub.sc && g.map.center) this.kothDecide(wool);
    // [tgA26] chạy mỏ pha lê lấy tài nguyên nâng cấp đội (máy thủ trong đội, hoặc máy đơn khó+) rồi về mua nâng cấp
    const crs = g.map.crys; if (crs && crs.length && !g.cfg.noGens && this.d.idx >= 1) {
      if (this.crysAt == null) this.crysAt = 35 + Math.random() * 30;
      // [cmb] đội ≥ 2: máy tấn công thứ nhất chạy mỏ (máy thủ ở lại canh giường); đơn: máy khó+ tự đi
      const who = T.players.length === 1 ? this.d.idx >= 2 : (this.role !== 'defend' && T.players.find((q) => q !== p && q.bot && q.bot.role !== 'defend') !== undefined && T.players.filter((q) => q.bot && q.bot.role !== 'defend').indexOf(p) === 0);
      if (who && this.t > this.crysAt && (this.state === 'gather' || (this.state === 'defend' && this.defended >= 2)) && (wool >= 12 || g.cfg.infinite) && !(this.enemy && this.enemy.alive)) {
        let bc = null, bs = 1e9; for (const c of crs) { const d2 = this.dist2(c); if (d2 < bs) { bs = d2; bc = c; } }
        if (bc && bs < 70) { this.state = 'crys'; this.crysG = bc; this.crysUntil = this.t + 45; } this.crysAt = this.t + 80 + Math.random() * 40; }
      if (this.state === 'crys' && (p.res[2] >= 6 || this.t > this.crysUntil)) { this.state = 'home'; }
    }
    // [ping] lệnh của đồng đội (tấn công đảo được chỉ / về thủ giường) – giữ trong thời hạn lệnh
    const cm = this.cmd; if (cm && cm.kind !== 'help') {
      if (g.time > cm.until) this.cmd = null;
      else if (cm.kind === 'defend') { if (T.bed && this.state !== 'shop') this.state = 'defend'; else if (!T.bed) this.cmd = null; }
      else if (cm.kind === 'attack' && (this.state === 'defend' || this.state === 'rush' || this.state === 'hunt') && (wool >= 6 || g.cfg.infinite)) { this.state = 'rush'; if (cm.team != null && this.validTarget(cm.team)) this.target = cm.team; }
    }
  }
  // ---------- [glue] Vua đảo ----------
  onHill(r = 5) { const c = this.g.map.center, p = this.p; return Math.hypot(p.x - (c[0] + 0.5), p.z - (c[2] + 0.5)) <= r && p.y >= c[1] - 1 && p.y <= c[1] + 9; }
  kothDecide(wool) {
    const g = this.g, p = this.p, P = g.rs.pub, T = g.teams[p.team];
    if (this.hillAt == null) this.hillAt = 12 + (p.id % 4) * 7 + Math.random() * 8;
    if (this.state === 'hill') {
      // hết lượt giữ / hết khối mà chưa tới nơi / giường nhà đang bị phá → bỏ đồi
      if (this.t > this.hillUntil || (!g.cfg.infinite && wool < 3 && !this.onHill(6))) { this.state = 'gather'; this.gatherT = this.t + 4; this.hillAt = this.t + 25 + Math.random() * 15; }
      return;
    }
    if (this.role === 'defend' && T.bed) return; // máy thủ ở nhà canh giường
    const foe = P.h >= 0 && P.h !== p.team; // đội khác đang đứng một mình trên đồi → đi giành lại sớm
    const soon = foe && (P.sc[P.h] || 0) >= (P.sc[p.team] || 0);
    const due = this.t >= this.hillAt || (soon && this.t >= this.hillAt - 25);
    if (!due || !['gather', 'rush', 'hunt'].includes(this.state) || this.state === 'shop') return;
    if (!g.cfg.infinite && wool < 10 && !this.onHill(8)) return; // cần đủ khối bắc cầu ra đảo giữa
    this.state = 'hill'; this.hillUntil = this.t + 20 + (soon ? 8 : 0); this.hillAt = this.t + 40; this.path = null; this.rushOK = null;
  }
  hill(dt) {
    const c = this.g.map.center, p = this.p, cx = c[0] + 0.5, cz = c[2] + 0.5;
    if (!this.onHill(4.5)) { this.moveTo(cx, c[1], cz, dt, 2, true); this.lookAhead(); return; }
    // đã lên đỉnh: đi vòng nhỏ quanh tâm (khó bị hất rơi, nhìn quanh tìm địch – giao chiến do think() lo)
    this.hillA = (this.hillA == null ? Math.random() * 6.283 : this.hillA) + dt * 0.5;
    const r = 1.6, tx = cx + Math.cos(this.hillA) * r, tz = cz + Math.sin(this.hillA) * r;
    this.moveTo(tx, c[1], tz, dt, 0.5, false); this.lookAhead();
  }
  nextBuy() { const g = this.g, p = this.p; for (const [idf, cond, opt] of FULL_PLAN) { if (!cond(g, p, this.d, this)) continue; const id = idf(this); const e = SHOP.find((x) => x.id === id); if (!e) continue; const c = g.shopCost(p, e); if (!c || g.owned(p, e)) continue; if (g.canAfford(p, c) && g.roomFor(p, g.shopItemFor(p, e), e.n)) return id; if (opt) continue; return null; } return null; }
  buyUpgrades() { const g = this.g, p = this.p; const T = g.teams[p.team]; if (T.bed && !T.upg.dome && p.res[2] >= 3 && g.players.some((q) => q.alive && q.team !== p.team && this.dist2([q.x, q.y, q.z], this.home.bed) < 7)) { g.buyUpgrade(p, 'dome'); return; }
    const late = g.time * (g.cfg.phaseMul || 1) > 660; // [tgA26] sắp Đột tử: ưu tiên rồng hộ mệnh
    for (const u of late ? ['dragon', 'sharp', 'prot', 'forge', 'hawk', 'haste', 'thorns', 'pool'] : ['sharp', 'prot', 'forge', 'hawk', 'haste', 'pool', 'thorns', 'dragon']) { const c = g.upgCost(p.team, u); if (c != null && p.res[2] >= c) { g.buyUpgrade(p, u); return; } }
    const nt = g.teams[p.team].traps.length; if (T.bed && nt < (p.res[2] >= 6 ? 3 : 1) && p.res[2] >= [1, 2, 4][nt]) g.buyTrap(p, ['slow', 'alarm', 'fatigue', 'freeze', 'counter'][(nt + (Math.random() * 2 | 0)) % 5]); }
  // [cmb] mốc trang bị tối thiểu trước khi đi đánh (giống người chơi: đủ kiếm + giáp mới qua đảo địch)
  gearReady() {
    const g = this.g, p = this.p, t = g.time * (g.cfg.phaseMul || 1), sw = g.bestSword(p), ar = p.armor;
    if (t < 75) return this.d.idx >= 3 || sw >= 1; if (t < 270) return sw >= 1 && ar >= 1; if (t < 520) return sw >= 2 && ar >= 1; return sw >= 2 && ar >= 2;
  }
  blocks() { const g = this.g, p = this.p; let n = 0; for (const s of p.inv) if (s && ITEMS[s.id].kind === 'block') n += s.n; return n; }
  // [cmb] số khối cần để tới giường địch: đếm bước "cầu"/"cột" trên đường A* có xây (lưu 20 s); không tìm thấy đường trọn → ước theo khoảng cách
  bridgeNeed(t) {
    const g = this.g, p = this.p; const c = this.needC || (this.needC = {}); const e = c[t]; if (e && g.time - e.t < 20) return e.n;
    const tg = g.map.teams[t], goal = tg.bed || tg.spawn; let n;
    // ngân sách tìm đường chung mỗi bước (như moveTo): hết ngân sách thì chờ nhịp sau (trả số lớn = chưa đi)
    if (g.navTick !== g.time) { g.navTick = g.time; g.navN = 0; } if (g.navN > 600) return 999;
    const r = findPath(g.world, Math.floor(p.x), Math.floor(p.y + 0.01), Math.floor(p.z), Math.floor(goal[0]), Math.floor(goal[1]), Math.floor(goal[2]), { build: true, maxY: g.cfg.buildMax || G + 22, lim: 1500 }); if (r) g.navN += r.n;
    if (r && r.full) { n = 0; for (const q of r.path) if (q[3]) n++; n = Math.min(64, Math.ceil(n * 1.25) + 6); }
    else n = Math.min(64, Math.max(16, Math.round(Math.hypot(goal[0] - p.x, goal[2] - p.z) * 0.6)));
    c[t] = { t: g.time, n }; return n;
  }
  validTarget(t) { const g = this.g; const T = g.teams[t]; return T && T.alive && t !== this.p.team; }
  pickTarget() {
    const g = this.g, p = this.p; let best = null, bs = 1e9;
    // [cmb] ưu tiên giường ít người canh (mỗi kẻ địch còn sống đứng gần giường = +14 "khối" khoảng cách)
    for (const T of g.teams) { if (!T || !T.alive || T.id === p.team) continue; const tg = g.map.teams[T.id], c = tg.c; let guard = 0; if (T.bed && tg.bed) for (const q of T.players) if (q.alive && Math.hypot(q.x - tg.bed[0], q.z - tg.bed[2]) < 12) guard++;
      const s = this.dist2(c) * (T.bed ? 1 : 1.6) + guard * 14 + Math.random() * 20; if (s < bs) { bs = s; best = T.id; } }
    return best;
  }
  findEnemy() {
    const g = this.g, p = this.p; let best = null, bs = 1e9;
    const f = this.focus; if (f) { const q = f.q; if (g.time > f.until || !q.alive) this.focus = null; else if (Math.hypot(q.x - p.x, q.z - p.z) < 34) return q; } // [ping] kẻ địch được đồng đội đánh dấu
    for (const q of g.players) {
      if (!q.alive || q.team === p.team || q.dummy && !g.cfg.dummyTargets) continue; if (q.eff.invis && !q.eff.revealed && Math.hypot(q.x - p.x, q.z - p.z) > 4) continue;
      if ((q.eff.hidden || p.eff.blind || p.eff.flash > 0.6) && Math.hypot(q.x - p.x, q.z - p.z) > (p.eff.flash > 0.6 ? 2 : 4)) continue; // [arsenal] khói / loá mắt
      const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (d > 24) continue;
      if (d > 4 && !g.world.los(p.x, p.y + 1.5, p.z, q.x, q.y + 1.5, q.z)) continue;
      const s = d + (q.hp < 8 ? -3 : 0); if (s < bs) { bs = s; best = q; }
    }
    if (best && best !== this.enemy) this.react = this.d.react;
    return best;
  }
  dist2(c) { const p = this.p; return Math.hypot(c[0] + 0.5 - p.x, c[2] + 0.5 - p.z); }
  // ---------- hành vi ----------
  gather(dt) { const gen = this.home.gen; this.moveTo(gen[0] + 0.5, gen[1], gen[2] + 0.5, dt, 0.4); this.lookAhead(); }
  goShop(dt) {
    const g = this.g, p = this.p, s = this.home.shop; const d = Math.hypot(s[0] - p.x, s[2] - p.z);
    if (d > 3.2) { this.moveTo(s[0], s[1], s[2], dt, 2.5); this.lookAhead(); return; }
    const id = this.nextBuy(); if (id) { g.buy(p, id); this.buyT = 0.35 / this.d.buyMul; } else this.state = 'defend';
    this.wantYaw = Math.atan2(-(s[0] - p.x), -(s[2] - p.z)); this.wantPitch = -0.1;
  }
  goCrys(dt) { const c = this.crysG || this.g.map.crys[0]; if (!c) { this.state = 'gather'; return; } const p = this.p; if (Math.hypot(c[0] + 0.5 - p.x, c[2] + 0.5 - p.z) > 0.9) this.moveTo(c[0] + 0.5, c[1], c[2] + 0.5, dt, 0.5, true); else this.wantYaw += dt * 0.6; this.lookAhead(); }
  // [tgA26] bọc giường kiểu kim tự tháp nhiều lớp (lớp L = mọi ô cách nửa giường gần nhất đúng L bước, từ mặt giường trở lên)
  // lớp trong cùng: khối cứng (gỗ/đá/sa thạch), lớp giữa: len, lớp 3 (máy thường+): khối cứng – như người chơi giỏi của thể loại
  defenseCells() {
    const g = this.g, bd = this.home.bed; if (!bd) return [];
    const maxL = this.d.idx >= 1 ? 3 : 2, cells = [], w = g.world;
    for (let L = 1; L <= maxL; L++) for (let dy = 0; dy <= L; dy++) for (let dz = -L; dz <= L + Math.abs(bd[5] - bd[2]); dz++) for (let dx = -L; dx <= L + Math.abs(bd[3] - bd[0]); dx++) {
      const x = Math.min(bd[0], bd[3]) + dx, z = Math.min(bd[2], bd[5]) + dz, y = bd[1] + dy;
      const m = Math.min(Math.abs(x - bd[0]) + Math.abs(z - bd[2]), Math.abs(x - bd[3]) + Math.abs(z - bd[5])) + dy; if (m !== L) continue;
      if (!w.get(x, y, z) && (dy > 0 || w.solidAt(x, bd[1] - 1, z))) cells.push([x, y, z, L]);
    }
    return cells;
  }
  defend(dt) {
    const g = this.g, p = this.p, bd = this.home.bed;
    if (!g.teams[p.team].bed || !bd) { this.state = 'rush'; return; }
    // danh sách ô phòng thủ: tính lại mỗi 0,3 s hoặc khi vừa đặt khối (tránh rác bộ nhớ mỗi bước)
    if (!this.dCells || this.t - this.dCellsT > 0.3 || this.dPlaced !== p.placed) { this.dCells = this.defenseCells(); this.dCellsT = this.t; this.dPlaced = p.placed; }
    const cells = this.dCells;
    if ((this.defended >= 2 || !cells.length) && this.deployGear(dt)) return; // [arsenal]
    // [cmb] máy thường+: lớp trong cùng cần khối cứng – chưa có thì đi gom sắt mua đá khối một lần (giường bọc toàn len bị phá trong 3 giây)
    if (this.waitHard == null) this.waitHard = this.t + 30;
    if (cells.length && this.d.idx >= 1 && this.t < this.waitHard && g.time < 150 && !g.cfg.infinite && !this.hasHard() && cells.some((q) => q[3] === 1) && !g.players.some((q) => q.alive && q.team !== p.team && this.dist2([q.x, q.y, q.z], bd) < 14)) { this.state = 'gather'; this.gatherT = this.t + 3; return; }
    if (cells.length && this.hasBlocks()) {
      // tới gần giường rồi xây
      // [cmb] ô mình đang đứng chắn thì bỏ qua (trước đây máy đứng đúng ô cần đặt → kẹt mãi, giường bỏ ngỏ)
      const mine = (q) => q[0] + 1 > p.x - p.hw && q[0] < p.x + p.hw && q[2] + 1 > p.z - p.hw && q[2] < p.z + p.hw && q[1] + 1 > p.y && q[1] < p.y + p.h;
      const ok = (q) => g.hasNeighbor(q[0], q[1], q[2]) && !mine(q);
      const c = cells.find((q) => q[1] <= bd[1] + 1 && ok(q)) || cells.find(ok);
      if (!c) { if (cells.some(mine)) { this.stepOffBed(dt); return; } this.defended = 2; return; }
      // [cmb] canh tiến độ: 7 s không đặt được khối nào → thôi xây (tránh kẹt vĩnh viễn), đi gom/mua tiếp
      if (this.dLastP !== p.placed) { this.dLastP = p.placed; this.dStall = 0; } else if ((this.dStall = (this.dStall || 0) + dt) > 7) { this.dStall = 0; this.defended = 2; this.state = 'gather'; this.gatherT = this.t + 6; return; }
      const d = Math.hypot(c[0] + 0.5 - p.x, c[2] + 0.5 - p.z);
      if (d > 3.4 || d < 1.1) { if (d < 1.1) this.stepOffBed(dt); else { this.moveTo(c[0] + 0.5, p.y, c[2] + 0.5, dt, 0.3); this.lookAhead(); } }
      else { this.aimAt(c[0] + 0.5, c[1] + 0.5, c[2] + 0.5, 0); if (this.placeT <= 0 && g.canPlaceAt(c[0], c[1], c[2], p)) { this.selBlock(c[3] === 2 ? 'wool' : 'hard'); this.place(c[0], c[1], c[2]); } }
    } else {
      this.defended = Math.max(this.defended, cells.length ? 1 : 2); if (!cells.length) this.defended = 2;
      // hết khối mà giường còn hở: về máy phát gom tài nguyên rồi đi mua (trước đây đứng im mãi)
      if (cells.length && !this.hasBlocks() && !g.cfg.infinite) { this.state = 'gather'; this.gatherT = this.t + 6; return; }
      if (this.deployGear(dt)) return;
      // canh giường
      const gx = bd[3] + (bd[3] - bd[0]) * 3 + 0.5, gz = bd[5] + (bd[5] - bd[2]) * 3 + 0.5; this.moveTo(gx, p.y, gz, dt, 1.5);
      this.wantYaw += dt * 0.4; this.wantPitch = -0.05;
      if (this.t > this.gatherT + 30 && this.role !== 'defend') this.state = 'rush';
      else if (this.t > this.gatherT + 24) { this.state = 'gather'; this.gatherT = this.t + 9; } // thủ cũng phải đi gom tài nguyên định kỳ
      if (this.thinkT >= 0.24 && this.nextBuy() && this.dist2(this.home.c) < 14) this.state = 'shop';
    }
  }
  // [cmb] nhảy xuống vực gần nhất (chỉ khi giường còn – chết không phải chết hẳn)
  leap(dt) {
    const g = this.g, p = this.p, T = g.teams[p.team]; if (!T || !T.bed) { this.homeT = this.t; return false; }
    if (!this.leapDir || this.t - this.leapT > 4) { let best = null, bd = 1e9;
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); for (let r = 1; r <= 8; r++) if (this.noGround(p.x + dx * r, p.y, p.z + dz * r, 14)) { if (r < bd) { bd = r; best = [dx, dz]; } break; } }
      this.leapDir = best; this.leapT = this.t; }
    if (!this.leapDir) return false;
    this.dropping = true; this.walkWorld(this.leapDir[0], this.leapDir[1], dt); this.dropping = false; p.ctl.sprint = true; this.wantYaw = Math.atan2(-this.leapDir[0], -this.leapDir[1]); this.wantPitch = 0;
    return true;
  }
  antiBridge(dt) {
    const g = this.g, p = this.p, c = p.ctl, d = this.d; if (d.idx < 1 || !p.onGround) { this.abQ = null; return false; }
    this.abT = (this.abT || 0) - dt;
    const fb = p.inv.findIndex((s) => s && s.id === 'fireball'), bw = ['bow3', 'bow2', 'bow'].map((id) => p.inv.findIndex((s) => s && s.id === id)).find((i) => i >= 0);
    const canBow = bw != null && g.hasAmmo(p); if (fb < 0 && !canBow) return false;
    // chọn mục tiêu mỗi 0,5 s: đứng trên khối đặt (cầu), cách 7–30 khối, gần đảo nhà, nhìn thấy
    if (this.abT <= 0) { this.abT = 0.5; this.abQ = null; let bd = 1e9; const hc = this.home.c;
      for (const q of g.players) { if (!q.alive || q.team === p.team || q.dummy || (q.eff.invis && !q.eff.revealed)) continue; const dd = Math.hypot(q.x - p.x, q.z - p.z); if (dd < 7 || dd > 30 || Math.hypot(q.x - hc[0], q.z - hc[2]) > 40) continue;
        if (!this.isBridge(q) && q.onGround) continue; if (!g.world.los(p.x, p.y + 1.5, p.z, q.x, q.y + 1.2, q.z)) continue; if (dd < bd) { bd = dd; this.abQ = q; } } }
    const q = this.abQ; if (!q || !q.alive) return false;
    const dist = Math.hypot(q.x - p.x, q.z - p.z), useFb = fb >= 0 && (this.fbT || 0) <= g.time && (dist < 22 || !canBow);
    if (!useFb && !canBow) return false;
    const v = useFb ? 15 : 55, tt = dist / v, drop = useFb ? 0 : 0.5 * 17 * tt * tt;
    this.aimAt(q.x + (q.vx || 0) * tt, q.y + (useFb ? 0.9 : 1.1) + drop, q.z + (q.vz || 0) * tt, 1);
    const err = Math.abs(angDiff(p.yaw, this.wantYaw)) + Math.abs(p.pitch - this.wantPitch);
    if (useFb) { p.sel = fb; if (err < 0.07 && p.useCd <= 0) { c.use = true; this.fbT = g.time + 3 + Math.random() * 2; } return true; }
    p.sel = bw; c.use = !(p.draw >= 0.95 && err < 0.05); return true;
  }
  // [cmb] bước ra xa giường ~2,8 khối (đang đứng đúng ô cần bọc / quá sát để nhắm)
  stepOffBed(dt) {
    const p = this.p, bd = this.home.bed, sp = this.home.spawn; const bx = (bd[0] + bd[3]) / 2 + 0.5, bz = (bd[2] + bd[5]) / 2 + 0.5;
    let dx = p.x - bx, dz = p.z - bz; let l = Math.hypot(dx, dz); if (l < 0.2) { dx = sp[0] - bx; dz = sp[2] - bz; l = Math.hypot(dx, dz) || 1; }
    this.moveTo(bx + dx / l * 2.8, p.y, bz + dz / l * 2.8, dt, 0.3); this.lookAhead(); void dt;
  }
  rush(dt) {
    const g = this.g, p = this.p; if (this.target == null) return;
    const tg = g.map.teams[this.target], T = g.teams[this.target];
    let goal;
    if (T.bed) goal = [tg.bed[0] + 0.5, tg.bed[1], tg.bed[2] + 0.5];
    else { // tìm người của đội đó
      let best = null, bs = 1e9; for (const q of T.players) if (q.alive) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bs) { bs = d; best = q; } }
      goal = best ? [best.x, best.y, best.z] : [tg.spawn[0], tg.spawn[1], tg.spawn[2]];
    }
    const d = Math.hypot(goal[0] - p.x, goal[2] - p.z);
    // [cmb] vừa đặt thùng nổ cạnh giường: lùi ra xa chờ nổ
    if (this.tntT > 0) { this.tntT -= dt; const ax = p.x - goal[0], az = p.z - goal[2], al = Math.hypot(ax, az) || 1; if (al < 6.5) { this.walkWorld(ax / al, az / al, dt); p.ctl.sprint = true; this.wantYaw = Math.atan2(ax / al, az / al); } return; }
    if (this.rushGear(d, T, dt)) return;
    if (T.bed && d < 3.4 && Math.abs(goal[1] - p.y) < 3) { this.breakBed(tg, dt); return; }
    this.moveTo(goal[0], goal[1], goal[2], dt, T.bed ? 2.2 : 1.0, true);
  }
  // [cmb] đồ hỗ trợ khi đi đánh: bình tốc độ lúc còn xa, bình tàng hình (máy điên cuồng) khi sắp tới, hạt bắc cầu khi phải bắc cầu dài
  rushGear(d, T, dt) {
    const g = this.g, p = this.p, c = p.ctl; if (p.useCd > 0 || !p.onGround) return false;
    const idx = (id) => p.inv.findIndex((s) => s && s.id === id);
    let i = idx('speed'); if (i >= 0 && d > 25 && !p.eff.speed) { p.sel = i; c.use = true; return true; }
    i = idx('invis'); if (i >= 0 && T.bed && d > 14 && d < 45 && !p.eff.invis) { p.sel = i; c.use = true; return true; }
    i = idx('bridge'); if (i >= 0 && this.bridging && d > 14 && this.t - (this.seedAt ?? -99) > 4) {
      p.sel = i; this.wantPitch = 0.22; c.mx = 0; c.mz = 0; c.edge = true;
      if (Math.abs(p.pitch - 0.22) < 0.06) { g.useItem(p, ITEMS.bridge, p.inv[i]); this.seedAt = this.t; this.pathT = 0; this.bridging = false; }
      return true; }
    void dt; return false;
  }
  breakBed(tg, dt) {
    const g = this.g, p = this.p; const bd = tg.bed;
    // chọn nửa giường gần nhất; dò tia từ mắt → khối đầu tiên chặn sẽ bị đào
    const halves = [[bd[0], bd[1], bd[2]], [bd[3], bd[4], bd[5]]].sort((a, b) => Math.hypot(a[0] + 0.5 - p.x, a[2] + 0.5 - p.z) - Math.hypot(b[0] + 0.5 - p.x, b[2] + 0.5 - p.z));
    const h = halves[0]; this.aimAt(h[0] + 0.5, h[1] + 0.3, h[2] + 0.5, 0);
    const o = g.eye(p), dir = g.look(p); const hit = g.world.ray(o[0], o[1], o[2], dir[0], dir[1], dir[2], 4.6);
    if (hit) { const b = hit.b; this.selTool(b);
      // [cmb] lớp bọc cứng (đá khối/sa thạch) mà đào lâu: đặt thùng nổ rồi lùi ra
      if (b !== B.BED && g.breakable(p, hit.x, hit.y, hit.z)) { const need = g.breakTime(p, b, g.heldItem(p)); if (need > 2.2) { this.hardBed = true; const ti = p.inv.findIndex((s) => s && s.id === 'tnt'); if (ti >= 0 && BLOCKS[b].br <= 1) { p.sel = ti; g.placeTnt(p, p.inv[ti], null); this.tntT = 3.8; return; } } }
      c(p).attack = true; if (!g.breakable(p, hit.x, hit.y, hit.z)) { // không phá được: lên trên mà đào
        c(p).jump = true; } }
    else { // ngoài tầm: tiến lại
      this.moveTo(h[0] + 0.5, h[1], h[2] + 0.5, dt, 1.2, true); }
  }
  fight(e, dist, dt) {
    const g = this.g, p = this.p, d = this.d, c = p.ctl;
    if (this.react > 0) { this.aimAt(e.x, e.y + 1.4, e.z, 1); return; }
    // [gear2] kẻ địch đang giương cung/nỏ ở xa: giơ khiên tiến lên
    const shI = p.inv.findIndex((s) => s && ITEMS[s.id].kind === 'shield');
    if (shI >= 0 && !p.eff.shieldOff && dist > 4.2 && dist < 26) { const eh = g.heldItem(e); if (eh.kind === 'bow' && e.draw > 0.25 || eh.kind === 'xbow') { p.sel = shI; this.aimAt(e.x, e.y + 1.2, e.z, 1); c.use = true; this.moveTo(e.x, e.y, e.z, dt, 1, true); return; } }
    const it = this.pickWeapon(dist, e);
    const lob = it === 'lob' ? dist * 0.06 + 0.4 : 0;
    const lead = it === 'bow' ? dist / 35 : it === 'rep' ? dist / 60 : lob ? dist / 22 : 0.05;
    this.aimAt(e.x + (e.vx || 0) * lead, e.y + (it === 'bow' ? 1.2 + dist * 0.03 : it === 'rep' ? 1.2 + dist * 0.012 : lob ? 1 + lob + dist * 0.05 : 1.3), e.z + (e.vz || 0) * lead, 1);
    const yawErr = Math.abs(angDiff(p.yaw, this.wantYaw));
    if (it === 'bow') { c.use = p.draw < 0.85 || yawErr > 0.15; if (dist < 5) this.moveTo(e.x, e.y, e.z, dt, 1, true); return; }
    if (it === 'rep') { c.use = yawErr < 0.12; if (dist < 5) this.moveTo(e.x, e.y, e.z, dt, 1, true); return; } // [gear2] nỏ liên châu: giữ bắn
    if (it === 'fireball' || it === 'bomb' || it === 'lob') { if (yawErr < 0.12) c.use = true; return; }
    // [arsenal] chiêu đặc biệt của vũ khí cận chiến
    const held = p.inv[p.sel], hit = held && ITEMS[held.id];
    if (hit && p.useCd <= 0 && yawErr < 0.15 && !held.out) {
      if (hit.dash && dist > 3.4 && dist < 6.5 && Math.abs(e.y - p.y) < 1.2 && !this.noGround(p.x - Math.sin(p.yaw) * 4, p.y, p.z - Math.cos(p.yaw) * 4, 3)) { g.startDash(p); return; }
      if (hit.throwDmg && dist > 6 && dist < 15 && Math.random() < d.fireball * dt * 4) { g.throwTrident(p, hit, held); return; }
    }
    if (p.eff.strength == null && dist < 9 && d.idx >= 2) { const i = p.inv.findIndex((s) => s && s.id === 'strength'); if (i >= 0 && p.useCd <= 0) { p.sel = i; c.use = true; return; } }
    // [combat] cận chiến kiểu người chơi PvP: lao tới (chạy), lượn ngang khi trong tầm, nhả tiến sau đòn (W-tap) để đòn chạy kế tiếp hất mạnh,
    // nhảy rồi đánh lúc đang rơi (chí mạng), đỡ kiếm khi chưa đánh được (nạn nhân còn miễn thương), bấm chuột theo nhịp CPS có dao động
    if (this.sideT <= 0) { this.sideT = 0.45 + Math.random() * 0.9; this.side = Math.random() < 0.5 ? -1 : 1; }
    const held2 = p.inv[p.sel], wit = (held2 && ITEMS[held2.id]) || ITEMS.fist; const reach = (wit.reach || 3) - 0.15;
    const dy = e.y - p.y;
    if (dist > reach - 0.5) { this.moveTo(e.x, e.y, e.z, dt, 0.6, true); c.sprint = dist > 2.2; }
    else { const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw); const sx = this.side * d.strafe; const fwd = dist > 2.1 ? 0.8 : dist > 1.5 ? 0.35 : -0.3; this.walkWorld(fx * fwd + rx * sx, fz * fwd + rz * sx, dt, true); c.sprint = d.strafe > 0.4 && dist > 2.0; }
    // W-tap: sau mỗi đòn trúng nhả tiến một chút (lấy lại trạng thái chạy)
    if (e.hurtT > 0.27 && e.lastHit === p && this.lastHitSeen !== e.lastHitT) { this.lastHitSeen = e.lastHitT; if (Math.random() < d.wtap) this.wtapT = 0.07 + Math.random() * 0.06; }
    if (this.wtapT > 0) { this.wtapT -= dt; c.mz = Math.min(c.mz, 0); c.sprint = false; }
    // nhịp bấm: khoảng cách ngẫu nhiên quanh 1/CPS (người thật không đều)
    this.clkT = (this.clkT || 0) - dt;
    const inReach = dist < reach + 0.35 && Math.abs(dy) < 2.4, aimOk = yawErr < 0.3 + d.aim;
    // chí mạng: đang bay lên thì nhịn bấm, chờ bắt đầu rơi (máy khó trở lên); combo: kẻ địch đang miễn thương thì canh đúng lúc hết
    const waitCrit = !p.onGround && p.vy > 0.5 && this.critPlan;
    const eIf = e.iframe || 0; const waitIf = eIf > 0.12 && Math.random() < d.combo;
    if (p.onGround) this.critPlan = false;
    if (inReach && aimOk && this.clkT <= 0 && !waitCrit && !waitIf) { c.clicks = 1; this.clkT = (1 / d.clk) * (0.6 + Math.random() * 0.8); }
    // đỡ kiếm khi đứng sát mà chưa thể gây sát thương (đỡ-đánh)
    if (canBlock(wit) && d.block > 0 && dist < 3.6 && !c.clicks) {
      if (this.blockT > 0) { this.blockT -= dt; c.use = true; c.sprint = false; }
      else if ((waitIf || (e.cd > 0 && e.swingT > 0.15)) && Math.random() < d.block * dt * 12) this.blockT = 0.12 + Math.random() * 0.2;
    } else this.blockT = 0;
    // [gear2] có khiên: khi kẻ địch sắp vung tới mà mình chưa đánh được thì đổi sang khiên giơ lên một nhịp ngắn
    if (shI >= 0 && !p.eff.shieldOff && d.block > 0 && dist < 4.2) {
      if (this.shT > 0) { this.shT -= dt; p.sel = shI; c.use = true; c.clicks = 0; c.sprint = false; this.aimAt(e.x, e.y + 1.2, e.z, 1); }
      else if (!c.clicks && (e.swingT > 0.12 || (e.cd > 0.15 && e.atkBuf > 0)) && Math.random() < d.block * dt * 14) this.shT = 0.25 + Math.random() * 0.35;
    } else this.shT = 0;
    // nhảy để đánh chí mạng (trên mặt đất phẳng, không nhảy khi sát mép vực)
    if (dist < 3.4 && dist > 1.2 && p.onGround && !this.noGround(p.x - Math.sin(p.yaw) * 1.2, p.y, p.z - Math.cos(p.yaw) * 1.2, 3) && Math.random() < d.jumpCrit * dt * 2.5) { c.jump = true; this.critPlan = Math.random() < d.critT; }
  }
  pickWeapon(dist, e) {
    const g = this.g, p = this.p, d = this.d;
    const has = (id) => p.inv.findIndex((s) => s && s.id === id);
    const onBridge = e && !e.onGround === false && this.noGround(e.x, e.y + 0.1, e.z, 3) === false && this.isBridge(e);
    const bw = ['bow3', 'bow2', 'bow'].map(has).find((i) => i >= 0); // [tgA26] cung tốt nhất đang có
    if (dist > 9 && dist < 26 && bw != null && g.count(p, 'arrow') > 0 && Math.random() < d.bow) { p.sel = bw; return 'bow'; }
    if (dist > 7 && dist < 22 && has('fireball') >= 0 && onBridge && Math.random() < d.fireball * 0.2) { p.sel = has('fireball'); return 'fireball'; }
    // [arsenal] ném lao / bom dính / bom băng; cung ba tên như cung
    if (dist > 9 && dist < 26 && has('tribow') >= 0 && g.hasAmmo(p) && Math.random() < d.bow) { p.sel = has('tribow'); return 'bow'; }
    // [gear2] nỏ liên châu, phi tiêu (bay thẳng), rìu ném / bom tơ nhện (vòng cung)
    if (dist > 6 && dist < 22 && has('repeater') >= 0 && g.hasAmmo(p) && Math.random() < d.bow) { p.sel = has('repeater'); return 'rep'; }
    if (dist > 4 && dist < 16 && has('knife') >= 0 && Math.random() < d.fireball * 0.5) { p.sel = has('knife'); return 'fireball'; }
    for (const id of ['taxe', 'web', 'bug']) { const i = has(id); if (i >= 0 && dist > 4 && dist < (id === 'taxe' ? 13 : 10) && Math.random() < d.fireball * 0.35) { p.sel = i; return 'lob'; } }
    for (const id of ['javelin', 'sticky', 'frostbomb', 'cluster']) { const i = has(id); if (i < 0) continue; const [lo, hi] = id === 'javelin' ? [7, 20] : id === 'frostbomb' ? [3.5, 11] : [5, 13]; if (dist > lo && dist < hi && Math.random() < d.fireball * 0.35) { p.sel = i; return 'lob'; } }
    // cận chiến: điểm = sát thương/giây thực tế theo nhịp bấm của máy, ưu tiên vũ khí "gu" riêng
    let best = -1, bd = -1; p.inv.forEach((s, i) => { if (!s || s.out) return; const it = ITEMS[s.id]; if (it.kind !== 'melee' || it.id === 'stick') return; const sc = it.dmg / Math.max(it.cd, d.cps) * (it.sweep ? 1.15 : 1) * (it.pierceArm && e && e.armor >= 2 ? 1.25 : 1) * (it.id === this.style ? 1.45 : 1); if (sc > bd) { bd = sc; best = i; } });
    if (best >= 0) p.sel = best; return 'melee';
  }
  // [arsenal] thủ giường: đặt tháp canh / bẫy keo quanh giường (chọn ô gần chỗ đang đứng, nhìn thấy mặt trên khối đỡ)
  deployGear(dt) {
    const g = this.g, p = this.p, bd = this.home.bed; this.gearT -= dt; if (this.gearT > 0) return false;
    let id = ['golem', 'turret', 'glue'].find((k) => p.inv.some((s) => s && s.id === k)); if (!id) return false;
    const bx = (bd[0] + bd[3]) / 2 + 0.5, bz = (bd[2] + bd[5]) / 2 + 0.5;
    if (id === 'turret' && g.ents.some((e) => e.kind === 'turret' && e.team === p.team && Math.hypot(e.x - bx, e.z - bz) < 8)) { if (!p.inv.some((s) => s && s.id === 'glue')) return false; id = 'glue'; }
    const want = id === 'turret' ? 3.5 : id === 'golem' ? 3 : 2.2; let best = null, bs = 1e9; const fx = Math.floor(p.x), fz = Math.floor(p.z), fy = Math.floor(p.y + 0.01);
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let dy = -3; dy <= 1; dy++) {
      const x = fx + dx, y = fy + dy, z = fz + dz; const hd = Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z); if (hd < 1.3 || hd > 3.3) continue;
      const db = Math.hypot(x + 0.5 - bx, z + 0.5 - bz); if (db < 1.6 || db > 6) continue;
      if (!g.world.solidAt(x, y - 1, z) || !g.canPlaceAt(x, y, z, p) || (id === 'golem' && !g.canPlaceAt(x, y + 1, z, p))) continue;
      const sc = Math.abs(db - want) + Math.abs(y - bd[1]) * 0.8 + hd * 0.2; if (sc < bs) { bs = sc; best = [x, y, z]; }
    }
    if (!best) { const ax = bd[3] - bd[0], az = bd[5] - bd[2]; this.gearSide = (this.gearSide || 0) + 1; const k = this.gearSide % 2 ? 1 : -1; if (this.gearSide > 6) { this.gearT = 6; this.gearSide = 0; return false; } this.moveTo(bx - az * 3 * k, bd[1], bz + ax * 3 * k, dt, 1); this.gearT = 0.8; return true; }
    const [x, y, z] = best; this.aimAt(x + 0.5, y + 0.01, z + 0.5, 0); const i = p.inv.findIndex((s) => s && s.id === id); p.sel = i;
    const t = g.deployCell(p); if (t && t.x === x && t.y === y && t.z === z) { g.deploy(p, ITEMS[id], p.inv[i]); this.gearT = 1.2; }
    else { this.gearTry = (this.gearTry || 0) + 1; if (this.gearTry > 90) { this.gearTry = 0; this.gearT = 3; } }
    return true;
  }
  isBridge(e) { // đứng trên khối người chơi đặt, xa đảo
    const g = this.g; return g.world.isPlaced(Math.floor(e.x), Math.floor(e.y - 0.5), Math.floor(e.z));
  }
  // ---------- di chuyển + bắc cầu ----------
  walkWorld(wx, wz, dt, combat) {
    const p = this.p, c = p.ctl; const l = Math.hypot(wx, wz); if (l < 1e-3) return; wx /= l; wz /= l;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    // an toàn mép vực: không bước ra chỗ không có nền ([flow] vực sâu ≥ 4, hoặc ≥ 2 khi không cố ý nhảy xuống)
    if (this.noGround(p.x + wx * 0.9, p.y, p.z + wz * 0.9, this.allowDrop ? 4 : 2) && !this.dropping) { c.edge = true; }
    c.mz = wx * fx + wz * fz; c.mx = wx * rx + wz * rz;
  }
  moveTo(tx, ty, tz, dt, stopR = 0.6, build = false) {
    const g = this.g, p = this.p, c = p.ctl, w = g.world;
    let dx = tx - p.x, dz = tz - p.z; const d = Math.hypot(dx, dz);
    this.allowDrop = false;
    if (d < stopR) { this.path = null; return true; }
    // [flow] đi theo đường A* có tính cả bắc cầu / xây cột (khi còn khối); hết đường mới bắc cầu thẳng
    this.pathT = (this.pathT || 0) - dt;
    // mục tiêu di chuyển ít (đuổi người) → giữ đường cũ tới khi hết hạn; dời xa > 3 khối mới tìm lại ngay
    const gk = this.pathGoal; const goalKey = gk && Math.abs(gk[0] - tx) + Math.abs(gk[1] - tz) < 3 ? gk : [tx, tz];
    const blocks = this.hasBlocks();
    if (d < 3.2 && Math.abs(ty - p.y) < 1.5) { this.path = null; this.pathGoal = null; } // gần: đi thẳng, khỏi tìm đường
    else if (this.pathT <= 0 || this.pathGoal !== goalKey || this.pathB !== blocks) {
      // ngân sách tìm đường chung mỗi bước mô phỏng (nhiều máy cùng tìm một lúc không gây giật khung)
      if (g.navTick !== g.time) { g.navTick = g.time; g.navN = 0; }
      if (p.onGround && g.navN < 2400) {
        this.pathT = 1.2 + Math.random() * 0.6; this.pathGoal = goalKey; this.pathB = blocks;
        const sx = Math.floor(p.x), sy = Math.floor(p.y + 0.01), sz = Math.floor(p.z), gx = Math.floor(tx), gy = Math.floor(ty), gz = Math.floor(tz);
        // đi bộ trước (rẻ); không tới được mà còn khối → tìm lại có cầu/cột
        let r = findPath(w, sx, sy, sz, gx, gy, gz); if (r) g.navN += r.n;
        if ((!r || !r.full) && blocks) { const r2 = findPath(w, sx, sy, sz, gx, gy, gz, { build: true, maxY: (g.cfg.buildMax || G + 22), lim: 1600 }); if (r2) { g.navN += r2.n; if (r2.full || !r || r2.path.length > 1) r = r2; } }
        if (r) { this.path = r.path; this.pathFull = r.full; this.pi = 0; } else { this.path = null; this.pathT = 0.4; }
      } else if (p.onGround) this.pathT = 0.05 + Math.random() * 0.1;
    }
    let following = false, wp = null, wpk = -1;
    if (this.path && this.path.length > 1) {
      const P = this.path; const near = (q) => Math.hypot(q[0] - p.x, q[2] - p.z) < 0.7 && (q[3] !== 2 || (p.onGround && p.y > q[1] - 0.15));
      while (this.pi < P.length - 1 && near(P[this.pi])) this.pi++;
      wp = P[this.pi]; const last = this.pi >= P.length - 1;
      const wd = Math.hypot(wp[0] - p.x, wp[2] - p.z);
      // lệch khỏi đường quá xa (bị hất, rơi) → tìm lại
      if (wd > 3.5 && p.onGround) this.pathT = 0;
      if (!(last && wd < 0.7 && (wp[3] !== 2 || (p.onGround && p.y > wp[1] - 0.15)))) {
        wpk = wp[3] || 0; dx = wp[0] - p.x; dz = wp[2] - p.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; following = true; ty = Math.max(ty, wp[1]);
        if (wpk === 0 && wp[1] > p.y + 0.5) c.jump = p.onGround;
        if (wpk === 0 && wp[1] < p.y - 0.5) this.allowDrop = true;
      }
    }
    if (!following) { dx /= d; dz /= d; }
    // [flow] xây cột tại chỗ (điểm đường ngay trên đầu): vào giữa ô, nhảy, đặt khối dưới chân ở đỉnh nhảy
    if (wpk === 2 && Math.hypot(wp[0] - p.x, wp[2] - p.z) < 0.6) {
      if (!blocks) { this.pathT = 0; return false; }
      this.selBlock(); this.wantYaw = p.yaw; this.wantPitch = -1.45; c.edge = true;
      const cx = Math.floor(p.x), cz = Math.floor(p.z), cy = Math.floor(p.y - 0.3);
      if (Math.hypot(wp[0] - p.x, wp[2] - p.z) > 0.22) this.walkWorld(wp[0] - p.x, wp[2] - p.z, dt);
      if (p.onGround && w.solidAt(cx, cy, cz) === false && this.g.canPlaceAt(cx, Math.floor(p.y + 0.01) - 1, cz, p)) { this.place(cx, Math.floor(p.y + 0.01) - 1, cz); return false; }
      if (p.onGround && !w.solidAt(cx, Math.floor(p.y + 0.01) + 2, cz)) c.jump = true;
      if (!p.onGround && p.y - cy > 0.95 && g.canPlaceAt(cx, cy, cz, p) && g.hasNeighbor(cx, cy, cz)) this.place(cx, cy, cz);
      return false;
    }
    // né chướng ngại cố định
    if (this.avoidT > 0) { this.avoidT -= dt; const ox = -dz * this.avoidDir, oz = dx * this.avoidDir; dx = dx * 0.3 + ox; dz = dz * 0.3 + oz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    const fy = Math.floor(p.y + 0.01);
    const ax = Math.floor(p.x + dx * 0.75), az = Math.floor(p.z + dz * 0.75);
    // kẹt ([flow] tính cả tiến độ theo chiều cao; né sang phía còn nền, không nhảy bừa ra vực)
    const mv = Math.hypot(p.x - this.last[0], p.z - this.last[1]) + Math.abs(p.y - (this.lastY ?? p.y));
    if (mv > 0.6) { this.last = [p.x, p.z]; this.lastY = p.y; this.stuck = 0; } else {
      this.stuck += dt;
      if (this.stuck > 1.6) {
        this.stuck = 0; this.pathT = 0; this.stuckN = (this.stuckN || 0) + 1;
        const sx = -dz, sz = dx; const okA = !this.noGround(p.x + sx * 1.2, p.y, p.z + sz * 1.2, 3), okB = !this.noGround(p.x - sx * 1.2, p.y, p.z - sz * 1.2, 3);
        this.avoidDir = okA && okB ? (Math.random() < 0.5 ? -1 : 1) : okA ? 1 : okB ? -1 : 0; this.avoidT = this.avoidDir ? 1.2 : 0;
        if (w.solidAt(ax, fy, az) || !this.noGround(p.x + dx, p.y, p.z + dz, 2)) c.jump = true;
      }
    }
    const groundAhead = w.solidAt(ax, fy - 1, az);
    const dropOK = !groundAhead && wpk !== 1 && (this.allowDrop || (!(following && wpk === 0 && wp[1] >= p.y - 0.5) && !this.noGround(ax + 0.5, fy, az + 0.5, ty < p.y - 1 ? 5 : 2)));
    if (dropOK) this.allowDrop = true;
    // tường phía trước
    const wallFoot = w.solidAt(ax, fy, az), wallHead = w.solidAt(ax, fy + 1, az);
    const wantUp = ty > p.y + 0.9 && d < 6;
    this.wantYaw = Math.atan2(-dx, -dz); this.wantPitch = 0;
    if (wallHead || (wallFoot && w.solidAt(Math.floor(p.x), fy + 2, Math.floor(p.z)))) {
      // đào xuyên nếu là khối người chơi đặt, không thì vòng (đường A* có cầu/cột sẽ tự đi vòng hoặc leo qua)
      const hx = wallHead ? fy + 1 : fy;
      if (g.breakable(p, ax, hx, az)) { this.aimAt(ax + 0.5, hx + 0.5, az + 0.5, 0); this.selTool(w.get(ax, hx, az)); c.attack = true; return false; }
      if (wallFoot && g.breakable(p, ax, fy, az)) { this.aimAt(ax + 0.5, fy + 0.5, az + 0.5, 0); this.selTool(w.get(ax, fy, az)); c.attack = true; return false; }
      if (this.avoidT <= 0 && !following) { const sx = -dz, sz = dx; const okA = !this.noGround(p.x + sx * 1.2, p.y, p.z + sz * 1.2, 3); this.avoidT = 0.9; this.avoidDir = okA ? 1 : -1; }
      if (following && this.pathT > 0.4) this.pathT = 0.4;
    }
    if (!groundAhead && !dropOK && p.onGround) {
      // cần bắc cầu
      if (!blocks) { this.state = 'home'; return false; }
      this.bridging = true; this.selBlock();
      c.sneak = this.d.sneakBridge; c.edge = true;
      let cell = [ax, fy - 1, az];
      if (wpk === 1) { const cx = Math.floor(wp[0]), cz = Math.floor(wp[2]); if (Math.abs(cx - Math.floor(p.x)) + Math.abs(cz - Math.floor(p.z)) === 1) cell = [cx, wp[1] - 1, cz]; }
      // cầu lên dốc khi mục tiêu cao hơn
      if (!following && ty > p.y + 1.5 && w.solidAt(Math.floor(p.x), fy - 1, Math.floor(p.z)) && this.placeT <= 0 && Math.random() < 0.5 && g.canPlaceAt(ax, fy, az, p) && w.solidAt(ax, fy - 1, az)) { this.place(ax, fy, az); }
      this.aimAt(cell[0] + 0.5, cell[1] + 0.5, cell[2] + 0.5, 0);
      if (this.placeT <= 0 && g.canPlaceAt(cell[0], cell[1], cell[2], p)) { if (g.hasNeighbor(cell[0], cell[1], cell[2])) this.place(cell[0], cell[1], cell[2]); else { const cx2 = Math.floor(p.x + dx * 0.4), cz2 = Math.floor(p.z + dz * 0.4); if (g.canPlaceAt(cx2, fy - 1, cz2, p) && g.hasNeighbor(cx2, fy - 1, cz2)) this.place(cx2, fy - 1, cz2); } }
      // tiến chậm theo nhịp đặt khối
      if (w.solidAt(cell[0], cell[1], cell[2])) { this.walkWorld(dx, dz, dt); c.mz *= 0.55; c.mx *= 0.55; c.edge = true; }
      this.wantYaw = Math.atan2(-dx, -dz); this.wantPitch = -0.85;
      return false;
    }
    this.bridging = false;
    // xây cột lên khi mục tiêu ở cao ngay gần
    if (wantUp && d < 2.5 && build && blocks) { c.jump = true; this.selBlock(); const cy = Math.floor(p.y - 0.3); if (!p.onGround && p.y - cy > 0.95 && g.canPlaceAt(Math.floor(p.x), cy, Math.floor(p.z), p)) this.place(Math.floor(p.x), cy, Math.floor(p.z)); this.wantPitch = -1.4; return false; }
    if (wallFoot && !wallHead) c.jump = true;
    this.walkWorld(dx, dz, dt);
    c.sprint = d > 6 && !this.bridging;
    return false;
  }
  noGround(x, y, z, depth) { const w = this.g.world; const fy = Math.floor(y + 0.01); for (let k = 1; k <= depth; k++) if (w.solidAt(Math.floor(x), fy - k, Math.floor(z))) return false; return true; }
  hasHard() { return this.p.inv.some((s) => s && (s.id === 'rock' || s.id === 'plank' || s.id === 'sandstone' || s.id === 'obs')); }
  hasBlocks() { const p = this.p; if (this.g.cfg.infinite) return true; return p.inv.some((s) => s && ITEMS[s.id].kind === 'block'); }
  selBlock(pref) {
    const p = this.p; let idx = -1;
    if (pref === 'hard') idx = p.inv.findIndex((s) => s && (s.id === 'rock' || s.id === 'plank' || s.id === 'sandstone' || s.id === 'obs' || s.id === 'glass'));
    if (idx < 0) idx = p.inv.findIndex((s) => s && s.id === 'wool');
    if (idx < 0) idx = p.inv.findIndex((s) => s && ITEMS[s.id].kind === 'block');
    if (idx >= 0) p.sel = idx;
  }
  selTool(b) {
    const p = this.p, k = BLOCKS[b] || {}; let idx = -1;
    if (k.wool != null || k.cut) idx = p.inv.findIndex((s) => s && s.id === 'shears');
    if (idx < 0 && k.tool === 'pick') idx = p.inv.findIndex((s) => s && ITEMS[s.id].kind === 'pick');
    if (idx < 0 && k.tool === 'axe') idx = p.inv.findIndex((s) => s && (ITEMS[s.id].kind === 'axe'));
    if (idx < 0 && b === B.BED) idx = p.inv.findIndex((s) => s && (ITEMS[s.id].kind === 'pick' || ITEMS[s.id].kind === 'axe'));
    if (idx < 0) idx = p.inv.findIndex((s) => s && ITEMS[s.id].kind === 'melee');
    if (idx >= 0) p.sel = idx;
  }
  place(x, y, z, now) {
    const g = this.g, p = this.p; const s = p.inv[p.sel]; if (!s) return false; const it = ITEMS[s.id]; if (it.kind !== 'block') return false;
    const e = g.eye(p); if (Math.hypot(x + 0.5 - e[0], y + 0.5 - e[1], z + 0.5 - e[2]) > 5.2) return false;
    if (!g.hasNeighbor(x, y, z)) return false;
    g.placeBlock(p, s, it, x, y, z); this.placeT = this.d.place * (0.8 + Math.random() * 0.4); return true;
  }
  aimAt(x, y, z, err) {
    const p = this.p, e = this.g.eye(p); const dx = x - e[0], dy = y - e[1], dz = z - e[2];
    this.wantYaw = Math.atan2(-dx, -dz) + (err ? this.aimCur[0] : 0); this.wantPitch = Math.atan2(dy, Math.hypot(dx, dz)) + (err ? this.aimCur[1] : 0);
  }
  lookAhead() { this.wantPitch = -0.15; }
  turn(dt) {
    // quay như tay người: lò xo tắt dần (tăng tốc rồi hãm), tốc độ tối đa theo độ khó, run tay rất nhẹ
    const p = this.p, d = this.d; const w = 4 + d.turn * 1.1, maxR = d.turn * 1.35;
    const ey = angDiff(p.yaw, this.wantYaw), ep = this.wantPitch - p.pitch;
    this.yawV += (ey * w * w - 2 * w * this.yawV) * dt; this.pitV += (ep * w * w - 2 * w * this.pitV) * dt;
    this.yawV = clamp(this.yawV, -maxR, maxR); this.pitV = clamp(this.pitV, -maxR, maxR);
    let sy = this.yawV * dt, spt = this.pitV * dt;
    if (Math.abs(sy) > Math.abs(ey) && Math.sign(sy) === Math.sign(ey)) { sy = ey; this.yawV *= 0.5; }
    if (Math.abs(spt) > Math.abs(ep) && Math.sign(spt) === Math.sign(ep)) { spt = ep; this.pitV *= 0.5; }
    this.jitT += dt; const jit = d.aim * 0.05; p.yaw += sy + Math.sin(this.jitT * 7.3) * jit * dt * 6; p.pitch = clamp(p.pitch + spt + Math.sin(this.jitT * 5.1 + 1) * jit * dt * 4, -1.55, 1.55);
  }
}
function c(p) { return p.ctl; }
