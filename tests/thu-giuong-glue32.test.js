// Bed War – [glue] đợt 32: máy giành đảo giữa ở luật Vua đảo, khách gửi giờ nhìn để chủ phòng bù trễ đúng từng người, nhịp vung dự đoán 1/16 s
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, COMBAT } from '../games/thu-giuong/sim.js';
import { Bot } from '../games/thu-giuong/ai.js';
import { RULES, ruleInit, ruleStep } from '../games/thu-giuong/modes.js';
import { HostSync, ClientSync, TICK, SNAP_EVERY, INTERP } from '../games/thu-giuong/netsync.js';

const FX = ['sound', 'burst', 'hurt', 'botPing', 'hitmark', 'death', 'bedBroken', 'place', 'breakFx', 'dig', 'step', 'land', 'pickup', 'loot', 'drink', 'explosion', 'trail', 'genPop', 'trap', 'teamOut', 'teamMsg', 'announce', 'gameOver', 'stuckArrow'];
const NOFX = new Proxy(Object.fromEntries(FX.map((n) => [n, () => {}])), { get: (o, k) => o[k] || (() => {}) });
function seeded(seed, fn) { const R = Math.random; let s = seed >>> 0; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; try { return fn(); } finally { Math.random = R; } }
const KI = RULES.findIndex((r) => r.id === 'koth');

function kothGame(theme, rule, secs) {
  const g = new Game({ theme, nTeams: 2, seed: 7 }, NOFX); ruleInit(g, rule);
  for (const t of g.map.order) for (let k = 0; k < 2; k++) { const p = g.addPlayer({ name: 'b' + t + k, team: t }); p.bot = new Bot(g, p, 2, k === 0 ? 'defend' : 'rush'); }
  const c = g.map.center; let onHill = 0, hillState = 0;
  for (let i = 0; i < secs * 60 && !g.over; i++) {
    g.step(1 / 60); ruleStep(g, 1 / 60);
    if (i % 30 === 0) for (const p of g.players) { if (p.bot.state === 'hill') hillState++; if (p.alive && Math.hypot(p.x - c[0] - 0.5, p.z - c[2] - 0.5) <= 6 && p.y >= c[1] - 1 && p.y <= c[1] + 9) onHill++; }
  }
  return { g, onHill, hillState };
}

test('[glue] Vua đảo: máy tấn công lên giữ đỉnh đảo giữa và ghi điểm (luật Cổ điển thì chỉ đi ngang qua)', () => {
  for (const th of [0, 3, 8]) {
    const k = seeded(41 + th, () => kothGame(th, KI, 180)), c = seeded(41 + th, () => kothGame(th, 0, 180));
    const sc = k.g.rs.pub.sc; const tot = sc.reduce((a, b) => a + (b || 0), 0);
    assert.ok(k.hillState > 0, 'máy chuyển sang trạng thái giữ đồi (map ' + th + ')');
    assert.equal(c.hillState, 0, 'luật Cổ điển: không giữ đồi');
    assert.ok(k.onHill > 2 * c.onHill + 20, `đứng trên đồi nhiều hơn hẳn: ${k.onHill} vs ${c.onHill} (map ${th})`);
    assert.ok(tot > 20, 'có đội ghi điểm: ' + tot.toFixed(1));
  }
});

// 2 máy, độ trễ một chiều LAT: khách gửi giờ nhìn v, chủ phòng đặt p.lagComp ≈ khứ hồi + INTERP
function net2(LAT, ticks, noV) {
  const cfg = { theme: 0, nTeams: 2, seed: 4242 };
  const H = new Game(cfg, NOFX); for (const [t, n] of [[0, 'Host'], [1, 'Guest']]) H.addPlayer({ name: n, team: t, human: -1 });
  const hs = new HostSync(H); H.fx = hs.wrapFx(H.fx); hs.addRemote(H.players[1]);
  const C = new Game(cfg, NOFX); for (const [t, n] of [[0, 'Host'], [1, 'Guest']]) C.addPlayer({ name: n, team: t, human: -1 }); C.players[1].human = 0;
  const cs = new ClientSync(C, 1, C.fx); const q2c = [], q2h = []; let now = 0, sawV = 0;
  for (let tick = 0; tick < ticks; tick++) {
    now += TICK; const c = C.players[1].ctl; c.mx = 0; c.mz = tick % 200 < 100 ? 1 : 0;
    const msg = cs.tickInput(now); if (msg) { if (msg.v != null) sawV++; if (noV) delete msg.v; q2h.push([now + LAT, JSON.stringify(msg)]); }
    while (q2h.length && q2h[0][0] <= now + 1e-9) hs.onInput(H.players[1], JSON.parse(q2h.shift()[1]));
    hs.step(); H.step(TICK);
    if (hs.tick % SNAP_EVERY === 0) q2c.push([now + LAT, JSON.stringify(hs.snapshot())]);
    while (q2c.length && q2c[0][0] <= now + 1e-9) cs.apply(JSON.parse(q2c.shift()[1]), now);
    cs.frame(now, TICK);
  }
  return { H, sawV };
}

test('[glue] mạng: khách gửi giờ nhìn → chủ phòng bù trễ đúng độ trễ từng người (khách cũ: mặc định 0,1 s)', () => {
  for (const LAT of [0.02, 0.06, 0.09]) {
    const { H, sawV } = net2(LAT, 60 * 6); const lc = H.players[1].lagComp;
    assert.ok(sawV > 50, 'gói điều khiển có trường v');
    assert.ok(typeof lc === 'number' && Math.abs(lc - (2 * LAT + INTERP)) < 0.035, `trễ ${LAT}: lagComp ${lc} ≈ ${2 * LAT + INTERP}`);
  }
  const { H } = net2(0.3, 60 * 4); assert.ok(H.players[1].lagComp <= COMBAT.LAG_MAX + 1e-9, 'kẹp tối đa');
  const old = net2(0.06, 60 * 3, true); assert.equal(old.H.players[1].lagComp, undefined, 'khách cũ không gửi v → sim dùng LAG_DEF');
  // giá trị rác bị bỏ qua
  const hs = new HostSync(old.H); const p = old.H.players[1]; hs.addRemote(p); p.lagComp = 0.1; hs.onInput(p, { t: 'i', s: 99999, a: [], v: 'x' }); hs.onInput(p, { t: 'i', s: 99999, a: [], v: Infinity }); assert.equal(p.lagComp, 0.1);
});

test('[glue] mạng: dự đoán vung tay của khách theo nhịp 1/16 s như chủ phòng', () => {
  assert.equal(COMBAT.GAP, 0.0625);
  const g = new Game({ theme: 0, nTeams: 2, seed: 1 }, NOFX); g.addPlayer({ name: 'A', team: 0, human: -1 }); const me = g.addPlayer({ name: 'B', team: 1, human: 0 });
  const cs = new ClientSync(g, 1, g.fx); let now = 0; const n0 = me.swingN;
  for (let i = 0; i < 60; i++) { now += TICK; me.ctl.clicks = 1; cs.tickInput(now); } // bấm mỗi nhịp (60/giây)
  const n = me.swingN - n0; assert.ok(n >= 14 && n <= 16, 'số lần vung dự đoán trong 1 s: ' + n);
});
