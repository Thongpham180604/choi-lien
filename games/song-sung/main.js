// Song Súng Neon – bắn súng hai cần điều khiển trong đấu trường neon. 30 đợt, 6 trùm, vũ khí, nâng cấp giữa đợt, chơi 1 người hoặc 2 người hợp sức.
import { Hub, T, $, clamp, lerp, rand, irand, pick, approach, angDiff, easeOut, store, stage, keyboard, gamepads, touchPad, snd, music, fx, txt, rr, glow, sprite, ui as mkUI, esc, fmt, difficulty } from './kit.js';
import { Net2P, lerp as nl, lerpAng, q1, q2 } from './net2p.js';
const DF = difficulty(); // w21: độ khó – máu/số lượng/tốc độ đạn kẻ địch, máu tàu

const S = stage({ minW: 560, minH: 440, phone: { minW: 420, minH: 340 } });
const ctx = S.ctx, K = keyboard(), GP = gamepads(), U = mkUI($('ui'));
const AW = 1500, AH = 1100;
const TAU = Math.PI * 2;
let pad = null, padMode = '';
function makePad(coop) {
  const m = coop ? 'coop' : 'solo'; if (padMode === m) return; padMode = m;
  if (pad && pad.el) pad.el.remove();
  pad = coop
    ? touchPad($('play'), [
      { side: 'l', items: [{ id: 'm0', kind: 'stick', label: T('người 1', 'player 1') }, { kind: 'col', items: [{ id: 'b0', kind: 'btn', label: 'BOM', cls: 'sm bomb' }, { id: 'd0', kind: 'btn', label: T('LƯỚT', 'DASH'), cls: 'sm' }] }] },
      { side: 'r', items: [{ kind: 'col', items: [{ id: 'b1', kind: 'btn', label: 'BOM', cls: 'sm bomb' }, { id: 'd1', kind: 'btn', label: T('LƯỚT', 'DASH'), cls: 'sm' }] }, { id: 'm1', kind: 'stick', label: T('người 2', 'player 2'), cls: 'p2' }] }
    ], { cls: 'coop' })
    : touchPad($('play'), [
      { side: 'l', items: [{ id: 'm0', kind: 'stick', label: T('di chuyển', 'move') }] },
      { side: 'r', items: [{ kind: 'col', items: [{ id: 'b0', kind: 'btn', label: 'BOM', cls: 'sm bomb' }, { id: 'd0', kind: 'btn', label: T('LƯỚT', 'DASH'), cls: 'sm' }] }, { id: 'a0', kind: 'stick', label: T('ngắm · bắn', 'aim · fire'), cls: 'aim' }] }
    ]);
}

// ---------- dữ liệu ----------
const WPN = {
  blaster: { n: 'Súng Xung', e: 'Blaster', c: '#36e2ff', rate: 9, icon: '•' },
  spread: { n: 'Súng Chùm', e: 'Spread', c: '#ffb13d', rate: 4.6, icon: '⁂' },
  laser: { n: 'Tia Laser', e: 'Laser', c: '#ff4fd8', rate: 0, icon: '═' },
  rocket: { n: 'Tên Lửa', e: 'Rockets', c: '#ff6b4a', rate: 2.3, icon: '➶' },
  bounce: { n: 'Đạn Nảy', e: 'Ricochet', c: '#7dff6a', rate: 6, icon: '◈' },
  rail: { n: 'Súng Ray', e: 'Railgun', c: '#c8b6ff', rate: 1.3, icon: '⟶' },
  flame: { n: 'Phun Lửa', e: 'Flamer', c: '#ff8a2a', rate: 28, icon: '♨' }
};
const WPN_IDS = Object.keys(WPN);
const PERKS = [
  { id: 'dmg', n: 'Sát thương +15%', e: 'Damage +15%', i: '💥', max: 8 },
  { id: 'rate', n: 'Tốc bắn +12%', e: 'Fire rate +12%', i: '⚡', max: 8 },
  { id: 'spd', n: 'Tốc chạy +8%', e: 'Speed +8%', i: '👟', max: 5 },
  { id: 'hp', n: '+1 máu tối đa', e: '+1 max HP', i: '❤️', max: 5 },
  { id: 'heal', n: 'Hồi đầy máu', e: 'Full heal', i: '💊', max: 99 },
  { id: 'multi', n: 'Thêm 1 tia bắn chéo', e: '+1 side shot', i: '🔱', max: 3 },
  { id: 'drone', n: 'Thêm 1 vệ tinh bắn', e: '+1 orbit drone', i: '🛰️', max: 3 },
  { id: 'crit', n: 'Chí mạng +10%', e: 'Crit +10%', i: '🎯', max: 5 },
  { id: 'pierce', n: 'Đạn xuyên +1', e: 'Pierce +1', i: '🗡️', max: 3 },
  { id: 'magnet', n: 'Hút ngọc +60%', e: 'Gem magnet +60%', i: '🧲', max: 3 },
  { id: 'bombc', n: 'Bom nạp nhanh +35%', e: 'Bomb charge +35%', i: '💣', max: 3 },
  { id: 'shield', n: 'Khiên tự hồi (12 giây)', e: 'Regen shield (12 s)', i: '🛡️', max: 2 },
  { id: 'dash', n: 'Hồi lướt nhanh -25%', e: 'Dash cooldown -25%', i: '💨', max: 3 },
  { id: 'big', n: 'Đạn to hơn +25%', e: 'Bigger bullets +25%', i: '⚪', max: 3 }
];
const ETYPE = {
  chaser: { r: 12, hp: 2, sp: 125, pts: 10, cost: 1, c: '#ff4f7a', w: 1 },
  square: { r: 14, hp: 4, sp: 70, pts: 20, cost: 2, c: '#b86bff', w: 2 },
  mini: { r: 8, hp: 1, sp: 160, pts: 5, cost: 1, c: '#d6a6ff', w: 99 },
  shooter: { r: 13, hp: 4, sp: 95, pts: 30, cost: 3, c: '#3dffb0', w: 3 },
  dasher: { r: 12, hp: 3, sp: 60, pts: 25, cost: 2, c: '#ffe14d', w: 4 },
  bomber: { r: 13, hp: 4, sp: 150, pts: 25, cost: 2, c: '#ff8a2a', w: 6 },
  spawner: { r: 22, hp: 16, sp: 40, pts: 60, cost: 6, c: '#5ac8ff', w: 7 },
  tank: { r: 20, hp: 22, sp: 55, pts: 70, cost: 7, c: '#9aa7ff', w: 9 },
  orbiter: { r: 13, hp: 6, sp: 140, pts: 40, cost: 4, c: '#ff6bf2', w: 12 }
};
const BOSSES = [
  { n: 'Lõi Lục Giác', e: 'Hexa Core', c: '#36e2ff', hp: 280, r: 56 },
  { n: 'Rắn Song Sinh', e: 'Twin Serpent', c: '#7dff6a', hp: 480, r: 30 },
  { n: 'Lăng Kính Laser', e: 'Laser Prism', c: '#ff4fd8', hp: 650, r: 50 },
  { n: 'Mẹ Tổ Ong', e: 'Hive Mother', c: '#ffb13d', hp: 800, r: 58 },
  { n: 'Khổng Lồ Khiên', e: 'Shield Titan', c: '#9aa7ff', hp: 1000, r: 54 },
  { n: 'Mắt Hư Không', e: 'Void Eye', c: '#ff4f7a', hp: 1500, r: 62 }
];
const SHIPS = [
  { id: 'arrow', n: 'Mũi Tên', e: 'Arrow', price: 0 },
  { id: 'wing', n: 'Cánh Én', e: 'Swallow', price: 300 },
  { id: 'orb', n: 'Quả Cầu', e: 'Orb', price: 600 },
  { id: 'star', n: 'Sao Băng', e: 'Comet', price: 1000 }
];
const GARAGE = [
  { id: 'hull', n: 'Vỏ giáp', e: 'Hull', d: '+1 máu khởi đầu', de: '+1 starting HP', cost: [120, 260, 480, 800] },
  { id: 'core', n: 'Lõi năng lượng', e: 'Power core', d: '+8% sát thương', de: '+8% damage', cost: [100, 220, 400, 650, 1000] },
  { id: 'eng', n: 'Động cơ', e: 'Engine', d: '+5% tốc độ', de: '+5% speed', cost: [90, 200, 380] },
  { id: 'mag', n: 'Nam châm', e: 'Magnet', d: '+30% tầm hút ngọc', de: '+30% gem pickup range', cost: [80, 180] },
  { id: 'bomb', n: 'Kho bom', e: 'Bomb bay', d: 'Bắt đầu với bom đầy', de: 'Start with a full bomb', cost: [250] },
  { id: 'luck', n: 'Bùa may', e: 'Lucky charm', d: '+1 lựa chọn nâng cấp (4 thẻ)', de: '+1 upgrade choice (4 cards)', cost: [700] }
];
const sv = store('save', { credits: 0, g: {}, ships: ['arrow'], ship: 'arrow', bestWave: 0, kills: 0, wins: 0 });
const D = sv.data;
const gl = (id) => D.g[id] || 0;

// ---------- trạng thái ----------
let mode = 'menu', G = null, tAll = 0, online = false;
const F = fx();
// 🌐 online: chủ phòng ghi lại hiệu ứng/âm thanh để khách phát lại đúng lúc
const evq = [];
function rec(e) { if (online && net.host && evq.length < 120) evq.push(e); }
const rq = (a) => a.map((v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v));
for (const k of ['burst', 'ring', 'text', 'shake', 'flash']) { const f = F[k]; F[k] = (...a) => { rec(['f', k, rq(a)]); return f(...a); }; }
let sDepth = 0;
for (const k of Object.keys(snd)) { const f = snd[k]; if (typeof f !== 'function') continue; snd[k] = function (...a) { if (!sDepth) rec(['s', k, rq(a)]); sDepth++; try { return f.apply(this, a); } finally { sDepth--; } }; }
const toast = (m) => { Hub.toast(m); rec(['t', m]); };
const grid = (() => { const sp = 50, nx = Math.floor(AW / sp) + 1, ny = Math.floor(AH / sp) + 1; const p = new Float32Array(nx * ny * 4); return { sp, nx, ny, p }; })();
function gridPush(x, y, R, f) {
  rec(['g', Math.round(x), Math.round(y), Math.round(R), Math.round(f)]);
  const { sp, nx, ny, p } = grid;
  const x0 = Math.max(0, Math.floor((x - R) / sp)), x1 = Math.min(nx - 1, Math.ceil((x + R) / sp)), y0 = Math.max(0, Math.floor((y - R) / sp)), y1 = Math.min(ny - 1, Math.ceil((y + R) / sp));
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const dx = i * sp - x, dy = j * sp - y, d = Math.hypot(dx, dy); if (d < R && d > 1) { const k = (1 - d / R) * f, o = (j * nx + i) * 4; p[o + 2] += dx / d * k; p[o + 3] += dy / d * k; } }
}
function gridUpdate(dt) {
  const p = grid.p, n = p.length, k = 60, c = 7;
  for (let o = 0; o < n; o += 4) { p[o + 2] += (-k * p[o] - c * p[o + 2]) * dt; p[o + 3] += (-k * p[o + 1] - c * p[o + 3]) * dt; p[o] += p[o + 2] * dt; p[o + 1] += p[o + 3] * dt; if (p[o] > 40) p[o] = 40; else if (p[o] < -40) p[o] = -40; if (p[o + 1] > 40) p[o + 1] = 40; else if (p[o + 1] < -40) p[o + 1] = -40; }
}

function newPlayer(i, coop) {
  const hp = Math.max(2, 5 + gl('hull') + DF.d.life * 2);
  return { i, x: AW / 2 + (coop ? (i ? 60 : -60) : 0), y: AH / 2, vx: 0, vy: 0, ang: -Math.PI / 2, aim: -Math.PI / 2, hp, max: hp, inv: 1.5, cd: 0, dashT: 0, dashCd: 0, dx: 0, dy: 0, bomb: gl('bomb') ? 1 : 0, wpn: 'blaster', wl: 1, alive: true, firing: false, c: i ? '#ffb13d' : '#36e2ff', c2: i ? '#ff6b4a' : '#b8f6ff', shield: 0, shieldT: 0, heat: 0, laserOn: false, laserLen: 0, mouseT: 0 };
}
function newGame(coop, on) {
  if (!on && net.active) net.leave(true);
  online = !!on; evq.length = 0; gW = -1;
  makePad(coop && !online);
  G = {
    coop, wave: 0, score: 0, mult: 1, multT: 0, kills: 0, players: [newPlayer(0, coop)], enemies: [], pb: [], eb: [], items: [], spawns: [], hazards: [], drones: [],
    perks: {}, boss: null, budget: 0, spawnT: 0, state: 'intro', stT: 1.2, cam: { x: AW / 2, y: AH / 2, z: 1 }, gems: 0, noHit: true, waveHit: false, maxMult: 1
  };
  if (coop) G.players.push(newPlayer(1, coop));
  mode = 'play'; U.hide(); pad.show(true); $('pauseBtn').hidden = false; F.clear();
  grid.p.fill(0);
  Hub.started();
  nextWave();
}
const pk = (id) => G.perks[id] || 0;
const dmgMul = () => (1 + pk('dmg') * 0.15) * (1 + gl('core') * 0.08);
const rateMul = () => 1 + pk('rate') * 0.12;

function nextWave() {
  G.wave++; G.waveHit = false;
  const w = G.wave;
  if (w % 5 === 0) { G.state = 'bossIntro'; G.stT = 2.2; spawnBoss(w / 5 - 1); snd.noise(1.2, { vol: 0.2, freq: 120, slide: 60 }); music.play(themeFor(true)); }
  else { G.state = 'wave'; G.budget = Math.round((6 + w * 3.4) * (G.coop ? 1.45 : 1) * DF.d.n); G.spawnT = 1; G.stT = 2; music.play(themeFor(false)); }
}
function themeFor(boss) { const z = Math.floor((G.wave - 1) / 5); return { id: (boss ? 'b' : 'w') + z, bpm: boss ? 150 : 124 + z * 4, root: [110, 98, 123.5, 87.3, 116.5, 82.4][z % 6], scale: boss ? [0, 1, 3, 5, 6, 8, 10] : [0, 2, 3, 5, 7, 8, 10], prog: boss ? [0, 1, 0, 6] : [0, 5, 3, 4], seed: 50 + z * 3 + (boss ? 1 : 0), lead: 'sawtooth', pad: 'square', beat: boss ? 'k.k.s.k.k.kks.k.' : 'k...s...k.k.s...', bass: 'xxoxxxoxxxoxxxox' }; }
function spawnPoint() {
  for (let k = 0; k < 20; k++) {
    const x = rand(60, AW - 60), y = rand(60, AH - 60);
    if (G.players.every((p) => !p.alive || Math.hypot(p.x - x, p.y - y) > 330)) return [x, y];
  }
  return [rand(60, AW - 60), 60];
}
function queueEnemy(type, x, y) { if (x == null) [x, y] = spawnPoint(); G.spawns.push({ type, x, y, t: 0.9 }); }
function makeEnemy(type, x, y) {
  const d = ETYPE[type], hpMul = (1 + Math.max(0, G.wave - 1) * 0.06 + (G.coop ? 0.3 : 0)) * DF.d.hp;
  const e = { type, x, y, vx: 0, vy: 0, r: d.r, hp: d.hp * hpMul, max: d.hp * hpMul, t: rand(0, 2), st: 0, stT: rand(1, 2), ang: rand(0, TAU), hit: 0, c: d.c };
  G.enemies.push(e); return e;
}
function waveSpawn(dt) {
  G.spawnT -= dt;
  if (G.budget <= 0 || G.spawnT > 0) return;
  const types = Object.keys(ETYPE).filter((k) => ETYPE[k].w <= G.wave);
  const n = irand(2, 3 + Math.floor(G.wave / 4));
  const [cx, cy] = spawnPoint();
  for (let i = 0; i < n && G.budget > 0; i++) {
    const t = pick(types), c = ETYPE[t].cost; G.budget -= c;
    queueEnemy(t, clamp(cx + rand(-70, 70), 40, AW - 40), clamp(cy + rand(-70, 70), 40, AH - 40));
  }
  G.spawnT = rand(1.1, 2.4) - Math.min(0.8, G.wave * 0.03);
}

// ---------- trùm ----------
function spawnBoss(i) {
  const b = BOSSES[i], hp = b.hp * (G.coop ? 1.5 : 1) * DF.d.hp;
  G.boss = { i, x: AW / 2, y: 220, vx: 0, vy: 0, r: b.r, hp, max: hp, t: 0, ph: 0, rot: 0, atk: 2, seg: [], shields: [], lasers: [], hit: 0, c: b.c, enter: 1.5 };
  if (i === 1) for (let k = 0; k < 16; k++) G.boss.seg.push({ x: AW / 2, y: 220 - k * 30, r: 18 - k * 0.5, hp: 1 });
  if (i === 4) for (let k = 0; k < 4; k++) G.boss.shields.push({ a: k * TAU / 4 });
  toast('⚠ ' + esc(T(b.n, b.e)));
}
function eShot(x, y, a, sp, r = 6, c = '#ff4f7a', o = {}) { sp *= DF.d.spd; G.eb.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, c, life: o.life || 6, home: o.home || 0, acc: o.acc || 0 }); }
function nearestPlayer(x, y) { let best = null, bd = 1e9; for (const p of G.players) if (p.alive) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } return best || G.players[0]; }
function bossUpdate(dt) {
  const B = G.boss; if (!B) return;
  B.t += dt; B.rot += dt; B.hit = Math.max(0, B.hit - dt);
  if (B.enter > 0) { B.enter -= dt; return; }
  const P = nearestPlayer(B.x, B.y), aP = Math.atan2(P.y - B.y, P.x - B.x), frac = B.hp / B.max;
  B.atk -= dt;
  const rage = frac < 0.5 ? 1.35 : 1;
  if (B.i === 0) { // Lõi Lục Giác
    const tx = AW / 2 + Math.cos(B.t * 0.3) * 300, ty = AH / 2 + Math.sin(B.t * 0.45) * 220; B.x = lerp(B.x, tx, dt * 0.6); B.y = lerp(B.y, ty, dt * 0.6);
    B.sp = (B.sp || 0) - dt; if (B.sp <= 0) { B.sp = 0.11 / rage; for (let k = 0; k < (frac < 0.5 ? 6 : 4); k++) eShot(B.x, B.y, B.rot * 1.3 + k * TAU / (frac < 0.5 ? 6 : 4), 190, 7, B.c); }
    if (B.atk <= 0) { B.atk = 3.2 / rage; for (let k = 0; k < 28; k++) eShot(B.x, B.y, k * TAU / 28 + B.t, 140, 8, '#fff'); if (Math.random() < 0.6) for (let k = 0; k < 3; k++) queueEnemy('chaser', B.x + rand(-80, 80), B.y + rand(-80, 80)); }
  } else if (B.i === 1) { // Rắn: đầu bò theo hình sin về phía người chơi
    const sp = 190 * rage; B.ang = (B.ang == null ? aP : B.ang) + clamp(angDiff(B.ang, aP), -2 * dt, 2 * dt) + Math.sin(B.t * 3) * dt * 1.8;
    B.x = clamp(B.x + Math.cos(B.ang) * sp * dt, 40, AW - 40); B.y = clamp(B.y + Math.sin(B.ang) * sp * dt, 40, AH - 40);
    let px = B.x, py = B.y; for (const s of B.seg) { const dx = s.x - px, dy = s.y - py, d = Math.hypot(dx, dy) || 1; if (d > 26) { s.x = px + dx / d * 26; s.y = py + dy / d * 26; } px = s.x; py = s.y; }
    if (B.atk <= 0) { B.atk = 2.2 / rage; B.seg.forEach((s, k) => { if (k % 2 === 0) { const a = Math.atan2(s.y - B.y, s.x - B.x) + Math.PI / 2; eShot(s.x, s.y, a, 150, 6, B.c); eShot(s.x, s.y, a + Math.PI, 150, 6, B.c); } }); }
    if ((B.sp = (B.sp || 0) - dt) <= 0) { B.sp = 1.1; for (let k = -2; k <= 2; k++) eShot(B.x, B.y, aP + k * 0.18, 260, 7, '#fff'); }
  } else if (B.i === 2) { // Lăng kính: 3 tia laser quay
    B.x = lerp(B.x, AW / 2, dt * 0.5); B.y = lerp(B.y, AH / 2, dt * 0.5);
    const n = frac < 0.5 ? 4 : 3; B.lasers = [];
    const cyc = (B.t % 7) / 7, on = cyc > 0.25, warn = cyc > 0.12 && cyc <= 0.25;
    for (let k = 0; k < n; k++) B.lasers.push({ a: B.t * 0.55 * rage + k * TAU / n, on, warn });
    if (B.atk <= 0) { B.atk = 1.6 / rage; for (let k = -3; k <= 3; k++) eShot(B.x, B.y, aP + k * 0.12, 230, 7, '#fff'); }
  } else if (B.i === 3) { // Mẹ tổ ong
    const tx = P.x + Math.cos(B.t * 0.5) * 300, ty = P.y + Math.sin(B.t * 0.5) * 220; B.x = clamp(lerp(B.x, tx, dt * 0.4), 80, AW - 80); B.y = clamp(lerp(B.y, ty, dt * 0.4), 80, AH - 80);
    if (B.atk <= 0) { B.atk = 3 / rage; for (let k = 0; k < 4 + G.wave / 10; k++) queueEnemy(pick(['chaser', 'chaser', 'bomber', 'mini']), B.x + rand(-90, 90), B.y + rand(-90, 90)); }
    if ((B.sp = (B.sp || 0) - dt) <= 0) { B.sp = 1.4 / rage; for (let k = 0; k < 5; k++) eShot(B.x, B.y, aP + (k - 2) * 0.4, 120, 9, B.c, { home: 1.2, life: 5 }); }
  } else if (B.i === 4) { // Khổng lồ khiên
    for (const s of B.shields) s.a += dt * 1.4 * rage;
    B.st = B.st || 0; B.stT = (B.stT || 3) - dt;
    if (B.st === 0) { B.x = lerp(B.x, P.x, dt * 0.35); B.y = lerp(B.y, P.y, dt * 0.35); if (B.stT <= 0) { B.st = 1; B.stT = 0.8; B.ca = aP; } }
    else if (B.st === 1) { if (B.stT <= 0) { B.st = 2; B.stT = 0.7; snd.dash(); } }
    else if (B.st === 2) { B.x = clamp(B.x + Math.cos(B.ca) * 620 * dt, 60, AW - 60); B.y = clamp(B.y + Math.sin(B.ca) * 620 * dt, 60, AH - 60); if (B.stT <= 0) { B.st = 0; B.stT = 2.6 / rage; G.hazards.push({ t: 'wave', x: B.x, y: B.y, r: 20, sp: 260, life: 2.6 }); F.shake(8, 0.4); snd.boom(1); gridPush(B.x, B.y, 260, 900); } }
    if (B.atk <= 0) { B.atk = 2 / rage; for (let k = 0; k < 16; k++) eShot(B.x, B.y, k * TAU / 16, 170, 7, B.c); }
  } else { // Mắt hư không – ba pha
    B.ph = frac > 0.66 ? 0 : frac > 0.33 ? 1 : 2;
    const tx = AW / 2 + Math.cos(B.t * 0.4) * 380, ty = AH / 2 + Math.sin(B.t * 0.7) * 250; B.x = lerp(B.x, tx, dt * 0.5); B.y = lerp(B.y, ty, dt * 0.5);
    B.sp = (B.sp || 0) - dt;
    if (B.sp <= 0) { B.sp = [0.12, 0.16, 0.08][B.ph]; const arms = [3, 5, 6][B.ph]; for (let k = 0; k < arms; k++) eShot(B.x, B.y, B.rot * (B.ph === 2 ? -1.6 : 1.2) + k * TAU / arms, 180 + B.ph * 20, 7, B.c); }
    if (B.atk <= 0) {
      B.atk = [3, 2.6, 2][B.ph];
      if (B.ph >= 1) for (let k = 0; k < 4; k++) queueEnemy(pick(['chaser', 'dasher', 'bomber']), B.x + rand(-100, 100), B.y + rand(-100, 100));
      for (let k = 0; k < 6; k++) eShot(B.x, B.y, aP + (k - 2.5) * 0.25, 130, 9, '#fff', { home: B.ph ? 1 : 0, life: 5 });
    }
    const cyc = (B.t % 8) / 8; B.lasers = B.ph >= 1 ? [0, 1].map((k) => ({ a: B.t * 0.4 + k * Math.PI, on: cyc > 0.3 && cyc < 0.7, warn: cyc > 0.2 && cyc <= 0.3 })) : [];
  }
  // chạm thân trùm
  for (const p of G.players) if (p.alive && Math.hypot(p.x - B.x, p.y - B.y) < B.r + 10) hurt(p);
  if (B.i === 1) for (const s of B.seg) for (const p of G.players) if (p.alive && Math.hypot(p.x - s.x, p.y - s.y) < s.r + 8) hurt(p);
  for (const L of B.lasers || []) if (L.on) for (const p of G.players) if (p.alive) { const dx = p.x - B.x, dy = p.y - B.y, along = dx * Math.cos(L.a) + dy * Math.sin(L.a), perp = Math.abs(-dx * Math.sin(L.a) + dy * Math.cos(L.a)); if (along > 0 && perp < 14) hurt(p); }
}
function bossDamage(B, dmg, x, y) {
  if (B.enter > 0) return false;
  if (B.i === 4) { for (const s of B.shields) { const sx = B.x + Math.cos(s.a) * 92, sy = B.y + Math.sin(s.a) * 92; if (Math.hypot(sx - x, sy - y) < 30) { F.burst(x, y, '#9aa7ff', 3, 80, { g: 0, life: 0.2, r: 2 }); return true; } } }
  B.hp -= dmg; B.hit = 0.06; G.score += Math.round(dmg * 2);
  if (B.hp <= 0) bossDie(B);
  return true;
}
function bossDie(B) {
  G.boss = null; G.eb = [];
  const bd = BOSSES[B.i];
  for (let k = 0; k < 6; k++) setTimeout(() => { if (!G) return; F.burst(B.x + rand(-60, 60), B.y + rand(-60, 60), [B.c, '#fff', '#ffe14d'], 40, 360, { g: 0, life: 1, kind: 'spark', r: 3 }); snd.boom(1.5); gridPush(B.x, B.y, 400, 1600); F.shake(12, 0.4); }, k * 160);
  G.score += 5000 * (B.i + 1) * G.mult; F.flash('#fff', 0.25);
  for (let k = 0; k < 40; k++) G.items.push({ k: 'gem', x: B.x + rand(-80, 80), y: B.y + rand(-80, 80), v: 3, t: 0 });
  G.items.push({ k: 'heart', x: B.x, y: B.y + 40, t: 0 });
  Hub.unlock('boss1');
  if (!G.waveHit) Hub.unlock('untouched');
  if (B.i === BOSSES.length - 1) { setTimeout(() => victory(), 1600); return; }
  toast('✓ ' + esc(T(bd.n, bd.e)));
}

// ---------- người chơi ----------
let mouse = { x: 0, y: 0, down: false, t: -9 };
function control(p) {
  const pi = online ? 0 : p.i, g = GP.get(pi);
  let mx = 0, my = 0, ax = 0, ay = 0, fire = false, dash = false, bomb = false;
  if (G.coop && !online) {
    const k = p.i === 0 ? { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', dash: ['ShiftLeft', 'KeyF'], bomb: ['KeyQ', 'KeyE', 'Space'] } : { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', dash: ['ShiftRight', 'KeyL', 'Period'], bomb: ['Enter', 'NumpadEnter', 'KeyK', 'Slash'] };
    mx = (K.held(k.r) ? 1 : 0) - (K.held(k.l) ? 1 : 0); my = (K.held(k.d) ? 1 : 0) - (K.held(k.u) ? 1 : 0);
    dash = K.hit(...k.dash); bomb = K.hit(...k.bomb);
  } else {
    mx = (K.held('KeyD') ? 1 : 0) - (K.held('KeyA') ? 1 : 0); my = (K.held('KeyS') ? 1 : 0) - (K.held('KeyW') ? 1 : 0);
    ax = (K.held('ArrowRight') ? 1 : 0) - (K.held('ArrowLeft') ? 1 : 0); ay = (K.held('ArrowDown') ? 1 : 0) - (K.held('ArrowUp') ? 1 : 0);
    if (ax || ay) fire = true;
    dash = K.hit('ShiftLeft', 'ShiftRight', 'KeyF'); bomb = K.hit('Space', 'KeyQ', 'KeyE');
    if (tAll - mouse.t < 2.5 && !ax && !ay) { const [wx, wy] = toWorld(mouse.x, mouse.y); ax = wx - p.x; ay = wy - p.y; fire = true; }
  }
  const st = pad.stick('m' + pi); if (st.on) { mx = st.x; my = st.y; }
  const as = pad.stick('a' + pi); if (as.on && as.m > 0.25) { ax = as.x; ay = as.y; fire = true; }
  if (pad.tap('d' + pi)) dash = true; if (pad.tap('b' + pi)) bomb = true;
  if (g) { if (g.x || g.y) { mx = g.x; my = g.y; } if (Math.hypot(g.rx, g.ry) > 0.3) { ax = g.rx; ay = g.ry; fire = true; } if (g.hit('a') || g.hit('lb') || g.hit('lt')) dash = true; if (g.hit('b') || g.hit('rb') || g.hit('y2')) bomb = true; }
  const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  return { mx, my, ax, ay, fire, dash, bomb };
}
function autoTarget(p) {
  let best = null, bd = 520;
  for (const e of G.enemies) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } }
  if (G.boss && G.boss.enter <= 0) { const d = Math.hypot(G.boss.x - p.x, G.boss.y - p.y) - G.boss.r; if (d < bd) best = G.boss; }
  return best;
}
function updatePlayer(p, dt) {
  if (!p.alive) return;
  const RM = online && p.i !== net.me, c = RM ? remoteIn(p) : control(p), spd = 255 * (1 + pk('spd') * 0.08) * (1 + gl('eng') * 0.05);
  p.inv = Math.max(0, p.inv - dt); p.cd -= dt; p.dashCd -= dt;
  if (pk('shield') && p.shield < 1) { p.shieldT += dt; if (p.shieldT >= 12 / pk('shield')) { p.shield = 1; p.shieldT = 0; } }
  if (c.dash && p.dashCd <= 0 && (c.mx || c.my || true)) {
    const a = c.mx || c.my ? Math.atan2(c.my, c.mx) : p.ang; p.dashT = 0.16; p.dashCd = 1.1 * (1 - pk('dash') * 0.25); p.dx = Math.cos(a); p.dy = Math.sin(a); p.inv = Math.max(p.inv, 0.25); snd.dash(); F.ring(p.x, p.y, p.c, 30, 0.3, 3);
  }
  if (p.dashT > 0) { p.dashT -= dt; p.vx = p.dx * 760; p.vy = p.dy * 760; F.add({ x: p.x, y: p.y, c: p.c, r: 8, life: 0.25, kind: 'dot' }); }
  else { p.vx = lerp(p.vx, c.mx * spd, 1 - Math.exp(-dt * 14)); p.vy = lerp(p.vy, c.my * spd, 1 - Math.exp(-dt * 14)); }
  if (RM) { p.x = p.rx; p.y = p.ry; p.vx = p.rvx; p.vy = p.rvy; } else { p.x = clamp(p.x + p.vx * dt, 16, AW - 16); p.y = clamp(p.y + p.vy * dt, 16, AH - 16); }
  if (Math.hypot(p.vx, p.vy) > 30) { p.ang = Math.atan2(p.vy, p.vx); if (Math.random() < 0.6) F.add({ x: p.x - Math.cos(p.ang) * 12, y: p.y - Math.sin(p.ang) * 12, vx: -p.vx * 0.3 + rand(-30, 30), vy: -p.vy * 0.3 + rand(-30, 30), c: p.c2, r: 2.2, life: 0.3 }); }
  // ngắm
  let fire = c.fire;
  if (c.ax || c.ay) p.aim = Math.atan2(c.ay, c.ax);
  else { const tg = autoTarget(p); if (tg) { p.aim = Math.atan2(tg.y - p.y, tg.x - p.x); fire = true; } else fire = false; }
  p.firing = fire;
  if (c.bomb && p.bomb >= 1) bombGo(p);
  if (fire) shoot(p, dt); else p.laserOn = false;
}
function shoot(p, dt) {
  const W = WPN[p.wpn], dm = dmgMul(), big = 1 + pk('big') * 0.25, a = p.aim, lv = p.wl;
  if (p.wpn === 'laser') { p.laserOn = true; laserTick(p, dt, dm); return; }
  p.laserOn = false;
  if (p.cd > 0) return;
  p.cd = 1 / (W.rate * rateMul());
  const mk = (ang, sp, dmg, o = {}) => { const ca = Math.random() < pk('crit') * 0.1; G.pb.push(Object.assign({ x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dmg: dmg * dm * (ca ? 2 : 1), r: 4 * big, life: 1.1, pierce: pk('pierce'), c: ca ? '#fff' : W.c, kind: p.wpn, bounce: 0, hitSet: null }, o)); };
  const side = pk('multi');
  if (p.wpn === 'blaster') { const n = lv; for (let k = 0; k < n; k++) { const off = (k - (n - 1) / 2) * 8; mk(a, 860, 1, { x: p.x + Math.cos(a) * 14 - Math.sin(a) * off, y: p.y + Math.sin(a) * 14 + Math.cos(a) * off }); } snd.tone(900, 0.04, { type: 'square', vol: 0.025, slide: 500, lp: 3500 }); }
  else if (p.wpn === 'spread') { const n = 1 + lv * 2; for (let k = 0; k < n; k++) mk(a + (k - (n - 1) / 2) * 0.14 + rand(-0.03, 0.03), rand(700, 820), 0.9, { life: 0.6 }); snd.noise(0.07, { vol: 0.07, freq: 2200 }); }
  else if (p.wpn === 'rocket') { for (let k = 0; k < lv; k++) mk(a + (k - (lv - 1) / 2) * 0.3, 420, 3, { r: 6, life: 2, kind: 'rocket', home: 1, blast: 60 + lv * 15 }); snd.tone(220, 0.15, { type: 'sawtooth', vol: 0.05, slide: 120, lp: 1200 }); }
  else if (p.wpn === 'bounce') { for (let k = 0; k < Math.min(2, lv); k++) mk(a + (k ? 0.12 : 0), 760, 1.3, { bounce: 1 + lv, life: 2.2, r: 5 * big }); snd.tone(1200, 0.05, { type: 'triangle', vol: 0.04, slide: 700 }); }
  else if (p.wpn === 'rail') { railShot(p, a, (7 + lv * 3) * dm); }
  else if (p.wpn === 'flame') { for (let k = 0; k < 1 + (lv > 2 ? 1 : 0); k++) mk(a + rand(-0.22, 0.22), rand(330, 420), 0.32 + lv * 0.06, { life: 0.42 + lv * 0.06, r: 7, kind: 'flame', pierce: 2, drag: 1 }); if (Math.random() < 0.3) snd.noise(0.06, { vol: 0.03, freq: 900 }); }
  for (let s = 1; s <= side; s++) for (const sd of [-1, 1]) mk(a + sd * (0.22 + s * 0.08), 760, 0.6, { life: 0.8 });
}
function laserTick(p, dt, dm) {
  const a = p.aim, ca = Math.cos(a), sa = Math.sin(a), len = 640 + p.wl * 80, dps = (11 + p.wl * 5) * dm;
  p.laserLen = len;
  for (const e of G.enemies) { const dx = e.x - p.x, dy = e.y - p.y, al = dx * ca + dy * sa, pp = Math.abs(-dx * sa + dy * ca); if (al > 0 && al < len && pp < e.r + 6) { damage(e, dps * dt, e.x, e.y, true); } }
  const B = G.boss; if (B) { const dx = B.x - p.x, dy = B.y - p.y, al = dx * ca + dy * sa, pp = Math.abs(-dx * sa + dy * ca); if (al > 0 && al < len && pp < B.r + 6) bossDamage(B, dps * dt, B.x - ca * B.r, B.y - sa * B.r); if (B.i === 1) for (const s of B.seg) { const dx2 = s.x - p.x, dy2 = s.y - p.y, al2 = dx2 * ca + dy2 * sa, pp2 = Math.abs(-dx2 * sa + dy2 * ca); if (al2 > 0 && al2 < len && pp2 < s.r + 4) bossDamage(B, dps * dt * 0.3, s.x, s.y); } }
  if (Math.random() < 0.5) F.add({ x: p.x + ca * rand(20, len), y: p.y + sa * rand(20, len), vx: rand(-40, 40), vy: rand(-40, 40), c: '#ff9af0', r: 1.8, life: 0.25 });
  if (Math.random() < 0.15) snd.tone(rand(180, 240), 0.06, { type: 'sawtooth', vol: 0.02, lp: 900 });
}
function railShot(p, a, dmg) {
  const ca = Math.cos(a), sa = Math.sin(a), len = 1400;
  for (const e of [...G.enemies]) { const dx = e.x - p.x, dy = e.y - p.y, al = dx * ca + dy * sa, pp = Math.abs(-dx * sa + dy * ca); if (al > 0 && pp < e.r + 8) damage(e, dmg, e.x, e.y); }
  const B = G.boss; if (B) { const dx = B.x - p.x, dy = B.y - p.y, al = dx * ca + dy * sa, pp = Math.abs(-dx * sa + dy * ca); if (al > 0 && pp < B.r + 8) bossDamage(B, dmg, B.x, B.y); }
  G.hazards.push({ t: 'rail', x: p.x, y: p.y, a, len, life: 0.25, c: WPN.rail.c });
  snd.tone(1600, 0.25, { type: 'sawtooth', vol: 0.06, slide: 200, lp: 5000 }); snd.noise(0.12, { vol: 0.08, freq: 4000, filter: 'highpass' });
  F.shake(3, 0.1); gridPush(p.x + ca * 200, p.y + sa * 200, 140, 300);
}
function bombGo(p) {
  p.bomb = 0; snd.boom(2); F.flash(p.c, 0.25); F.shake(10, 0.5); gridPush(p.x, p.y, 520, 2400);
  F.ring(p.x, p.y, p.c, 420, 0.6, 10); F.ring(p.x, p.y, '#fff', 300, 0.45, 5);
  G.eb = G.eb.filter((b) => { const k = Math.hypot(b.x - p.x, b.y - p.y) > 600; if (!k) F.add({ x: b.x, y: b.y, c: b.c, r: 3, life: 0.3 }); return k; });
  for (const e of [...G.enemies]) if (Math.hypot(e.x - p.x, e.y - p.y) < 420) damage(e, 12 * dmgMul(), e.x, e.y);
  if (G.boss && Math.hypot(G.boss.x - p.x, G.boss.y - p.y) < 460) bossDamage(G.boss, 40 * dmgMul(), G.boss.x, G.boss.y);
  p.inv = Math.max(p.inv, 0.8);
}
function hurt(p) {
  if (p.inv > 0 || !p.alive || p.dashT > 0 || p.rdash) return;
  if (p.shield) { p.shield = 0; p.inv = 1; F.ring(p.x, p.y, '#9ff5ff', 40, 0.4, 4); snd.tone(500, 0.2, { type: 'triangle', vol: 0.12, slide: 200 }); return; }
  p.hp--; p.inv = 1.6; G.noHit = false; G.waveHit = true; G.mult = Math.max(1, Math.floor(G.mult / 2));
  snd.hurt(); F.shake(9, 0.35); F.flash('#ff2a4a', 0.18); Hub.vibrate(60); gridPush(p.x, p.y, 200, 900);
  F.burst(p.x, p.y, [p.c, '#fff'], 16, 220, { g: 0, kind: 'spark', r: 2.5 });
  // đẩy đạn gần ra
  G.eb = G.eb.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 90);
  if (p.hp <= 0) {
    p.alive = false; snd.boom(1.6); F.burst(p.x, p.y, [p.c, p.c2, '#fff'], 50, 380, { g: 0, kind: 'spark', life: 1, r: 3 }); gridPush(p.x, p.y, 320, 1800);
    if (G.players.every((q) => !q.alive)) { G.state = 'dead'; G.stT = 1.6; }
  }
}

// ---------- kẻ địch ----------
function damage(e, dmg, x, y, quiet) {
  if (e.dead) return;
  e.hp -= dmg; e.hit = 0.06;
  if (e.type === 'tank') { /* khiên đã xử lý trước khi gọi */ }
  if (!quiet) { F.burst(x, y, e.c, 3, 90, { g: 0, life: 0.25, r: 2 }); }
  if (e.hp <= 0) kill(e);
}
function kill(e) {
  e.dead = true; G.enemies.splice(G.enemies.indexOf(e), 1);
  G.kills++; D.kills++;
  const d = ETYPE[e.type];
  G.mult = Math.min(8, G.mult + 0.1 + (G.mult < 2 ? 0.1 : 0)); G.multT = 2.2; G.maxMult = Math.max(G.maxMult, G.mult);
  if (G.mult >= 8) Hub.unlock('combo8');
  const pts = Math.round(d.pts * Math.floor(G.mult) * DF.d.sc); G.score += pts;
  F.burst(e.x, e.y, [e.c, '#fff'], 14 + e.r, 240 + e.r * 6, { g: 0, kind: 'spark', life: 0.55, r: 2.4 });
  F.ring(e.x, e.y, e.c, e.r * 3, 0.3, 3);
  if (e.r > 15) F.text(e.x, e.y - 10, '+' + pts, e.c, 12);
  gridPush(e.x, e.y, 90 + e.r * 3, 300 + e.r * 25);
  snd.noise(0.12, { vol: 0.09, freq: 1600, slide: 300 }); snd.tone(rand(180, 300), 0.1, { type: 'square', vol: 0.04, slide: 60, lp: 1500 });
  // rơi đồ
  const gems = e.r > 15 ? irand(3, 5) : Math.random() < 0.7 ? 1 : 2;
  for (let k = 0; k < gems; k++) G.items.push({ k: 'gem', x: e.x + rand(-10, 10), y: e.y + rand(-10, 10), v: 1, t: 0, vx: rand(-80, 80), vy: rand(-80, 80) });
  const lowHp = G.players.some((p) => p.alive && p.hp < p.max);
  if (Math.random() < (lowHp ? 0.03 : 0.012)) G.items.push({ k: 'heart', x: e.x, y: e.y, t: 0 });
  if (Math.random() < 0.035 + (e.r > 15 ? 0.15 : 0)) G.items.push({ k: 'wpn', w: pick(WPN_IDS.filter((w) => w !== 'blaster')), x: e.x, y: e.y, t: 0 });
  for (const p of G.players) if (p.alive) p.bomb = Math.min(1, p.bomb + 0.012 * (1 + pk('bombc') * 0.35) * (e.r > 15 ? 3 : 1));
  if (e.type === 'square') for (let k = 0; k < 2; k++) { const m = makeEnemy('mini', e.x + rand(-8, 8), e.y + rand(-8, 8)); m.vx = rand(-200, 200); m.vy = rand(-200, 200); }
  if (e.type === 'bomber') explode(e.x, e.y, 70, false);
  if (D.kills >= 1000) Hub.unlock('kills1000');
}
function explode(x, y, R, friendly, dmg = 4) {
  F.ring(x, y, friendly ? '#ffb13d' : '#ff8a2a', R, 0.35, 6); F.burst(x, y, ['#ffe14d', '#ff8a2a', '#fff'], 22, 260, { g: 0, kind: 'spark', life: 0.5 }); gridPush(x, y, R * 2.2, 800); snd.boom(0.7); F.shake(4, 0.2);
  if (friendly) { for (const e of [...G.enemies]) if (Math.hypot(e.x - x, e.y - y) < R + e.r) damage(e, dmg, e.x, e.y, true); if (G.boss && Math.hypot(G.boss.x - x, G.boss.y - y) < R + G.boss.r) bossDamage(G.boss, dmg, x, y); }
  else for (const p of G.players) if (p.alive && Math.hypot(p.x - x, p.y - y) < R) hurt(p);
}
function updateEnemy(e, dt) {
  const P = nearestPlayer(e.x, e.y), dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), D2 = ETYPE[e.type];
  e.t += dt; e.hit = Math.max(0, e.hit - dt);
  const speed = D2.sp * (1 + Math.min(0.5, G.wave * 0.012));
  const steer = (tx, ty, sp, k) => { e.vx = lerp(e.vx, tx * sp, 1 - Math.exp(-dt * k)); e.vy = lerp(e.vy, ty * sp, 1 - Math.exp(-dt * k)); };
  switch (e.type) {
    case 'chaser': case 'mini': steer(dx / d, dy / d, speed, e.type === 'mini' ? 3 : 2.2); e.ang = Math.atan2(e.vy, e.vx); break;
    case 'square': if (e.t > e.stT) { e.t = 0; e.wa = a + rand(-1, 1); } steer(Math.cos(e.wa || a), Math.sin(e.wa || a), speed, 1.5); e.ang += dt * 1.5; break;
    case 'shooter': { const want = d > 300 ? 1 : d < 220 ? -1 : 0; steer(dx / d * want + Math.cos(a + Math.PI / 2) * 0.6, dy / d * want + Math.sin(a + Math.PI / 2) * 0.6, speed, 2); e.ang = a; e.st -= dt; if (e.st <= 0) { e.st = rand(1.4, 2.2) - Math.min(0.6, G.wave * 0.02); eShot(e.x, e.y, a, 230 + G.wave * 3, 6, e.c); snd.tone(500, 0.06, { type: 'square', vol: 0.025, slide: 300 }); } break; }
    case 'dasher': if (e.mode === 'dash') { e.dl -= dt; if (e.dl <= 0) { e.mode = null; e.t = 0; } } else if (e.mode === 'aim') { e.vx *= 0.9; e.vy *= 0.9; e.dl -= dt; if (e.dl <= 0) { e.mode = 'dash'; e.dl = 0.55; e.vx = Math.cos(e.ang) * 640; e.vy = Math.sin(e.ang) * 640; } } else { steer(dx / d, dy / d, speed, 1); e.ang = a; if (e.t > 1.5 && d < 420) { e.mode = 'aim'; e.dl = 0.6; e.ang = a; } } break;
    case 'bomber': steer(dx / d, dy / d, d < 200 ? speed * 1.3 : speed * 0.6, 2.5); if (d < 46 && !e.fuse) e.fuse = 0.45; if (e.fuse) { e.fuse -= dt; if (e.fuse <= 0) { e.hp = 0; kill(e); return; } } break;
    case 'spawner': steer(Math.cos(e.t * 0.4), Math.sin(e.t * 0.3), speed, 1); e.ang += dt * 0.8; e.st -= dt; if (e.st <= 0) { e.st = 3.2; if (G.enemies.length < 90) for (let k = 0; k < 2; k++) { const m = makeEnemy('mini', e.x, e.y); m.vx = rand(-150, 150); m.vy = rand(-150, 150); } } break;
    case 'tank': steer(dx / d, dy / d, speed, 1.2); e.ang = e.ang + clamp(angDiff(e.ang, a), -dt * 1.6, dt * 1.6); break;
    case 'orbiter': { const oa = Math.atan2(e.y - P.y, e.x - P.x) + dt * 1.2, tx = P.x + Math.cos(oa) * 230, ty = P.y + Math.sin(oa) * 230; steer((tx - e.x) / 60, (ty - e.y) / 60, speed, 3); e.ang += dt * 4; e.st -= dt; if (e.st <= 0) { e.st = 2.4; for (let k = 0; k < 8; k++) eShot(e.x, e.y, k * TAU / 8 + e.t, 160, 5, e.c); } break; }
  }
  e.x = clamp(e.x + e.vx * dt, e.r, AW - e.r); e.y = clamp(e.y + e.vy * dt, e.r, AH - e.r);
  for (const p of G.players) if (p.alive && Math.hypot(p.x - e.x, p.y - e.y) < e.r + 9) { hurt(p); if (e.type === 'bomber' && !e.dead) { e.hp = 0; kill(e); return; } }
}
function separate() {
  const es = G.enemies, n = es.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = es[i], b = es[j], dx = b.x - a.x, dy = b.y - a.y, rr2 = a.r + b.r; if (Math.abs(dx) > rr2 || Math.abs(dy) > rr2) continue; const d = Math.hypot(dx, dy) || 0.1; if (d < rr2) { const k = (rr2 - d) / d * 0.25; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
}

// ---------- vòng lặp ----------
function toWorld(sx, sy) { const c = G.cam; return [(sx - S.W / 2) / c.z + c.x, (sy - S.H / 2) / c.z + c.y]; }
function update(dt) {
  step(dt);
  if (online && net.host && G && mode === 'play') hostPush();
}
function step(dt) {
  tAll += dt; F.update(dt);
  if (!G || mode !== 'play') { K.end(); if (pad) pad.end(); return; }
  GP.poll();
  gridUpdate(dt);
  if (online && (net.hold || !net.host)) { if (!net.hold) guestStep(dt); K.end(); pad.end(); return; }
  if (G.state === 'pick') { pickInput(); K.end(); pad.end(); return; }
  if (G.state === 'dead') { G.stT -= dt; if (G.stT <= 0) gameOver(); K.end(); pad.end(); return; }
  if (G.state === 'clear') { G.stT -= dt; collect(dt); for (const p of G.players) updatePlayer(p, dt); if (G.stT <= 0) openPick(); camUpdate(dt); K.end(); pad.end(); return; }
  if (G.stT > 0) G.stT -= dt;
  if (G.state === 'bossIntro' && G.stT <= 0) G.state = 'boss';
  G.multT -= dt; if (G.multT <= 0) G.mult = Math.max(1, G.mult - dt * 1.5);
  for (const p of G.players) updatePlayer(p, dt);
  // vệ tinh
  const nd = pk('drone');
  for (const p of G.players) if (p.alive) for (let k = 0; k < nd; k++) {
    const a = tAll * 2.2 + k * TAU / nd, x = p.x + Math.cos(a) * 46, y = p.y + Math.sin(a) * 46;
    const key = p.i * 10 + k; G.drones[key] = (G.drones[key] || 0) - dt;
    if (G.drones[key] <= 0) { const tg = autoTarget({ x, y }); if (tg) { G.drones[key] = 0.5; const ta = Math.atan2(tg.y - y, tg.x - x); G.pb.push({ x, y, vx: Math.cos(ta) * 700, vy: Math.sin(ta) * 700, dmg: 0.8 * dmgMul(), r: 3, life: 0.9, pierce: 0, c: '#b8f6ff', kind: 'drone' }); } }
  }
  if (G.state === 'wave') waveSpawn(dt);
  for (const s of G.spawns) s.t -= dt;
  for (const s of G.spawns.filter((s) => s.t <= 0)) { makeEnemy(s.type, s.x, s.y); F.ring(s.x, s.y, ETYPE[s.type].c, 30, 0.3, 3); }
  G.spawns = G.spawns.filter((s) => s.t > 0);
  for (const e of [...G.enemies]) updateEnemy(e, dt);
  separate();
  bossUpdate(dt);
  bulletsUpdate(dt);
  hazardsUpdate(dt);
  collect(dt);
  camUpdate(dt);
  // kết thúc đợt
  if (G.state === 'wave' && G.budget <= 0 && !G.spawns.length && !G.enemies.length) waveClear();
  if (G.state === 'boss' && !G.boss && !G.enemies.length && !G.spawns.length) waveClear();
  K.end(); pad.end();
}
function bulletsUpdate(dt) {
  for (const b of G.pb) {
    b.life -= dt;
    if (b.home) { const tg = autoTarget(b); if (tg) { const a = Math.atan2(b.vy, b.vx), ta = Math.atan2(tg.y - b.y, tg.x - b.x), na = a + clamp(angDiff(a, ta), -dt * 4, dt * 4), sp = Math.hypot(b.vx, b.vy) + dt * 300; b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } if (Math.random() < 0.7) F.add({ x: b.x, y: b.y, c: 'rgba(255,200,150,.6)', r: 3, life: 0.3, kind: 'smoke', vx: rand(-20, 20), vy: rand(-20, 20) }); }
    if (b.drag) { b.vx *= 1 - dt * 2.2; b.vy *= 1 - dt * 2.2; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 0 || b.x > AW || b.y < 0 || b.y > AH) { if (b.bounce > 0) { b.bounce--; if (b.x < 0 || b.x > AW) b.vx *= -1; else b.vy *= -1; b.x = clamp(b.x, 1, AW - 1); b.y = clamp(b.y, 1, AH - 1); F.burst(b.x, b.y, b.c, 3, 60, { g: 0, life: 0.2, r: 1.5 }); } else { if (b.kind === 'rocket') explode(b.x, b.y, b.blast, true, b.dmg); b.life = 0; F.burst(b.x, b.y, b.c, 3, 60, { g: 0, life: 0.2, r: 1.5 }); gridPush(b.x, b.y, 40, 60); } }
    if (b.life <= 0) continue;
    for (const e of G.enemies) {
      if (b.hitSet && b.hitSet.has(e)) continue;
      if (Math.abs(e.x - b.x) > e.r + b.r || Math.abs(e.y - b.y) > e.r + b.r) continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
        if (e.type === 'tank' && b.kind !== 'flame') { const ia = Math.atan2(b.y - e.y, b.x - e.x); if (Math.abs(angDiff(e.ang, ia)) < 0.9) { b.vx *= -0.6; b.vy *= -0.6; b.life = Math.min(b.life, 0.15); F.burst(b.x, b.y, '#fff', 3, 80, { g: 0, life: 0.2, r: 1.5 }); snd.tone(1800, 0.03, { type: 'square', vol: 0.02 }); break; } }
        if (b.kind === 'rocket') { explode(b.x, b.y, b.blast, true, b.dmg); b.life = 0; break; }
        damage(e, b.dmg, b.x, b.y, b.kind === 'flame');
        if (b.pierce > 0) { b.pierce--; (b.hitSet = b.hitSet || new Set()).add(e); } else { b.life = 0; break; }
      }
    }
    const B = G.boss;
    if (b.life > 0 && B) {
      let hitB = Math.hypot(B.x - b.x, B.y - b.y) < B.r + b.r;
      if (!hitB && B.i === 1) for (const s of B.seg) if (Math.hypot(s.x - b.x, s.y - b.y) < s.r + b.r) { hitB = true; break; }
      if (!hitB && B.i === 4) for (const s of B.shields) { const sx = B.x + Math.cos(s.a) * 92, sy = B.y + Math.sin(s.a) * 92; if (Math.hypot(sx - b.x, sy - b.y) < 30) { hitB = true; break; } }
      if (hitB) { if (b.kind === 'rocket') explode(b.x, b.y, b.blast, true, b.dmg); else if (bossDamage(B, b.dmg * (B.i === 1 && Math.hypot(B.x - b.x, B.y - b.y) > B.r + b.r ? 0.5 : 1), b.x, b.y)) F.burst(b.x, b.y, b.c, 2, 80, { g: 0, life: 0.2, r: 1.8 }); b.life = 0; }
    }
  }
  G.pb = G.pb.filter((b) => b.life > 0);
  for (const b of G.eb) {
    b.life -= dt;
    if (b.home) { const P = nearestPlayer(b.x, b.y), a = Math.atan2(b.vy, b.vx), ta = Math.atan2(P.y - b.y, P.x - b.x), na = a + clamp(angDiff(a, ta), -dt * b.home, dt * b.home), sp = Math.hypot(b.vx, b.vy); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < -20 || b.x > AW + 20 || b.y < -20 || b.y > AH + 20) b.life = 0;
    for (const p of G.players) if (p.alive && Math.hypot(p.x - b.x, p.y - b.y) < b.r + 6) { hurt(p); if (p.inv > 1) b.life = 0; }
  }
  G.eb = G.eb.filter((b) => b.life > 0);
}
function hazardsUpdate(dt) {
  for (const h of G.hazards) {
    h.life -= dt;
    if (h.t === 'wave') { h.r += h.sp * dt; for (const p of G.players) if (p.alive && Math.abs(Math.hypot(p.x - h.x, p.y - h.y) - h.r) < 12) hurt(p); }
  }
  G.hazards = G.hazards.filter((h) => h.life > 0);
}
function collect(dt) {
  const mag = 90 * (1 + pk('magnet') * 0.6) * (1 + gl('mag') * 0.3);
  for (const it of G.items) {
    it.t += dt;
    if (it.vx) { it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= 1 - dt * 4; it.vy *= 1 - dt * 4; }
    const P = nearestPlayer(it.x, it.y); if (!P || !P.alive) continue;
    const d = Math.hypot(P.x - it.x, P.y - it.y), pull = G.state === 'clear' ? 4000 : mag;
    if (it.k === 'gem' && d < pull) { const s = 520 * (1 - d / (pull + 1)) + 200; it.x += (P.x - it.x) / d * s * dt; it.y += (P.y - it.y) / d * s * dt; }
    if (d < 20) {
      it.got = true;
      if (it.k === 'gem') { G.gems += it.v; snd.tone(1500 + (G.gems % 8) * 60, 0.04, { type: 'sine', vol: 0.05 }); }
      else if (it.k === 'heart') { if (P.hp < P.max) P.hp++; else G.score += 500; snd.power(); F.text(P.x, P.y - 20, '+♥', '#ff4f7a', 14); }
      else if (it.k === 'wpn') { if (P.wpn === it.w) P.wl = Math.min(3, P.wl + 1); else { P.wpn = it.w; P.wl = 1; } snd.power(); F.text(P.x, P.y - 22, T(WPN[it.w].n, WPN[it.w].e) + (P.wl > 1 ? ' ' + P.wl : ''), WPN[it.w].c, 13); if (P.wpn === 'laser' && P.wl === 3) Hub.unlock('laser3'); }
    }
  }
  G.items = G.items.filter((it) => !it.got && it.t < (it.k === 'gem' ? 14 : 18));
}
function camUpdate(dt) {
  let al = G.players.filter((p) => p.alive); if (!al.length) return;
  if (online) al = al.filter((p) => p.i === net.me).concat(al.filter((p) => p.i !== net.me)).slice(0, 1);
  const cx = al.reduce((s, p) => s + p.x, 0) / al.length, cy = al.reduce((s, p) => s + p.y, 0) / al.length;
  let z = 1;
  if (al.length === 2) { const sx = Math.abs(al[0].x - al[1].x) + 220, sy = Math.abs(al[0].y - al[1].y) + 220; z = clamp(Math.min(S.W / sx, S.H / sy), 0.62, 1); }
  const c = G.cam; c.z = lerp(c.z, z, 1 - Math.exp(-dt * 3));
  c.x = lerp(c.x, cx, 1 - Math.exp(-dt * 6)); c.y = lerp(c.y, cy, 1 - Math.exp(-dt * 6));
  const hw = S.W / 2 / c.z, hh = S.H / 2 / c.z;
  c.x = AW > hw * 2 - 120 ? clamp(c.x, hw - 60, AW - hw + 60) : AW / 2; c.y = AH > hh * 2 - 120 ? clamp(c.y, hh - 60, AH - hh + 60) : AH / 2;
  // giữ hai người trong khung
  if (al.length === 2) for (const p of al) { p.x = clamp(p.x, c.x - hw + 20, c.x + hw - 20); p.y = clamp(p.y, c.y - hh + 20, c.y + hh - 20); }
}
function waveClear() {
  G.state = 'clear'; G.stT = 1.4; G.eb = [];
  snd.win(); F.text(G.cam.x, G.cam.y - 60, T('Hết đợt ', 'Wave ') + G.wave + ' ✓', '#7dff6a', 22, 1.4);
  for (const p of G.players) if (!p.alive && G.players.some((q) => q.alive)) { p.alive = true; p.sp = (p.sp | 0) + 1; p.hp = 2; p.inv = 2; const o = G.players.find((q) => q.alive && q !== p); p.x = o.x + 40; p.y = o.y; }
  if (G.wave >= 15) Hub.unlock('wave15');
  if (G.coop && G.wave >= 10) Hub.unlock('coop10');
  if (G.wave > D.bestWave) { D.bestWave = G.wave; sv.save(); }
}
let picks = [];
function openPick() {
  G.state = 'pick'; pad.show(false); G.picker = online ? (G.wave % 2 ? 0 : 1) : 0;
  const avail = PERKS.filter((p) => pk(p.id) < p.max && !(p.id === 'heal' && G.players.every((q) => q.hp >= q.max)));
  picks = []; const n = gl('luck') ? 4 : 3;
  while (picks.length < n && avail.length) picks.push(avail.splice(Math.floor(Math.random() * avail.length), 1)[0]);
  if (online && G.picker !== net.me) { waitPick(); return; }
  pickUi();
}
function waitPick() { U.show(`<div class="sp"></div><p class="u-sub">${T('Đợt', 'Wave')} ${G.wave} ✓ · ${T('Điểm', 'Score')} ${fmt(G.score)}</p><h2 class="u-h">${esc(net.peerName)} ${T('đang chọn nâng cấp cho cả đội…', 'is picking a team upgrade…')}</h2><p class="u-keys">${T('Hai bạn thay phiên chọn sau mỗi đợt.', 'You take turns picking after each wave.')}</p><div class="sp"></div>`, 'clear'); }
function pickUi() {
  U.show(`<div class="sp"></div><p class="u-sub">${T('Đợt', 'Wave')} ${G.wave} ✓ · ${T('Điểm', 'Score')} ${fmt(G.score)}</p><h2 class="u-h">${T('Chọn một nâng cấp', 'Pick an upgrade')}</h2>
    <div class="perks">${picks.map((p, i) => `<button class="card perk" data-act="perk" data-v="${i}" ${i === 0 ? 'data-focus' : ''}><span class="pi">${p.i}</span><h4>${esc(T(p.n, p.e))}</h4><p>${pk(p.id) ? T('Cấp ', 'Level ') + (pk(p.id) + 1) : T('Mới', 'New')}</p>${Hub.isTouch ? '' : `<kbd>${i + 1}</kbd>`}</button>`).join('')}</div>
    <p class="u-keys">${T('Đợt tiếp theo', 'Next wave')}: ${(G.wave + 1) % 5 === 0 ? '⚠ ' + esc(T(BOSSES[(G.wave + 1) / 5 - 1].n, BOSSES[(G.wave + 1) / 5 - 1].e)) : G.wave + 1}</p><div class="sp"></div>`, 'clear');
}
function choosePerk(i, fromPeer) {
  if (online && !net.host) { if (G.state === 'pick' && G.picker === net.me && !G.sent) { G.sent = true; net.send({ k: 'perk', i: i | 0 }); waitPick2(); } return; }
  if (online && !fromPeer && G.picker !== net.me) return;
  const p = picks[i]; if (!p || G.state !== 'pick') return;
  G.perks[p.id] = pk(p.id) + 1;
  if (p.id === 'hp') for (const q of G.players) { q.max++; q.hp++; }
  if (p.id === 'heal') { G.perks.heal = 0; for (const q of G.players) q.hp = q.max; }
  if (p.id === 'shield') for (const q of G.players) q.shield = 1;
  snd.power(); U.hide(); pad.show(true); nextWave();
}
function waitPick2() { U.show(`<div class="sp"></div><h2 class="u-h">✓</h2><div class="sp"></div>`, 'clear'); }
function pickInput() {
  if (online && G.picker !== net.me) return;
  for (let i = 0; i < 4; i++) if (K.hit('Digit' + (i + 1), 'Numpad' + (i + 1))) choosePerk(i);
  const g = GP.get(0); if (g) { if (g.hit('x2')) choosePerk(0); else if (g.hit('a')) choosePerk(1); else if (g.hit('b')) choosePerk(2); }
}
U.on('perk', (v) => choosePerk(+v));
function gameOver() {
  if (online) { if (net.host && mode === 'play') net.over({ w: G.wave, sc: G.score, k: G.kills, mm: Math.floor(G.maxMult), gm: G.gems, won: false }); return; }
  mode = 'over'; pad.show(false); $('pauseBtn').hidden = true;
  const cr = Math.round(G.gems + G.wave * 8);
  D.credits += cr; sv.save();
  if (G.score >= 100000) Hub.unlock('score100k');
  Hub.gameOver({ score: G.score, mode: G.coop ? 'coop' : 'solo', title: T('Đợt ', 'Wave ') + G.wave, lines: [T('Hạ', 'Kills') + ': ' + G.kills, T('Nhân tối đa', 'Max combo') + ': x' + Math.floor(G.maxMult), T('Tín dụng', 'Credits') + ': +' + cr] });
}
function victory() {
  if (!G) return;
  if (online) { if (net.host && mode === 'play') net.over({ w: G.wave, sc: G.score, k: G.kills, mm: Math.floor(G.maxMult), gm: G.gems, won: true }); return; }
  mode = 'over'; pad.show(false); $('pauseBtn').hidden = true;
  const cr = Math.round(G.gems + G.wave * 8 + 500);
  D.credits += cr; D.wins++; sv.save(); Hub.unlock('victory');
  if (G.score >= 100000) Hub.unlock('score100k');
  Hub.gameOver({ won: true, score: G.score, mode: G.coop ? 'coop' : 'solo', title: T('Đấu trường đã yên!', 'Arena conquered!'), lines: [T('Hạ', 'Kills') + ': ' + G.kills, T('Tín dụng', 'Credits') + ': +' + cr] });
}

// ---------- vẽ ----------
// ---------- nền vũ trụ (w20): lớp sao + tinh vân vẽ sẵn 1 lần, cuộn thị sai; sàn đấu phát sáng; viền tối quanh màn ----------
const SPACE = sprite(640, 640, (g, w, h) => {
  let sd = 7; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#05040f'; g.fillRect(0, 0, w, h);
  const neb = [['rgba(120,40,200,.20)', 0.25, 0.3, 260], ['rgba(20,140,220,.16)', 0.75, 0.62, 300], ['rgba(255,60,170,.10)', 0.55, 0.12, 200], ['rgba(40,200,190,.08)', 0.12, 0.86, 220]];
  for (const [col, fx2, fy, r] of neb) for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h], [w, h], [-w, -h], [w, -h], [-w, h]]) { const x = fx2 * w + ox, y = fy * h + oy, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 260; i++) { const x = R() * w, y = R() * h, b = R(), r = b > 0.97 ? 1.6 : b > 0.85 ? 1.1 : 0.6; g.fillStyle = b > 0.93 ? 'rgba(180,220,255,' + (0.5 + b * 0.5) + ')' : 'rgba(255,255,255,' + (0.25 + b * 0.5) + ')'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); if (b > 0.985) { g.fillStyle = 'rgba(150,200,255,.12)'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); } }
}, 1.5);
let FLOOR = null, VIG = null;
function floorGrad() { if (!FLOOR) { FLOOR = ctx.createRadialGradient(AW / 2, AH / 2, 60, AW / 2, AH / 2, Math.max(AW, AH) * 0.7); FLOOR.addColorStop(0, 'rgba(70,40,170,.22)'); FLOOR.addColorStop(0.6, 'rgba(30,20,90,.12)'); FLOOR.addColorStop(1, 'rgba(10,8,30,.05)'); } return FLOOR; }
S.onResize(() => { VIG = null; });
function vignette(W, H) {
  if (!VIG || VIG.w !== W || VIG.h !== H) VIG = sprite(W, H, (g) => { const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,8,.55)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }, 0.5);
  ctx.drawImage(VIG, 0, 0, W, H);
}
function drawSpace(px, py) {
  const W = S.W, H = S.H, tw = SPACE.w, ox = -(((px % tw) + tw) % tw), oy = -(((py % tw) + tw) % tw);
  for (let x = ox; x < W; x += tw) for (let y = oy; y < H; y += tw) ctx.drawImage(SPACE, x, y, tw, tw);
}
function render() {
  S.begin();
  const W = S.W, H = S.H;
  if (!G) { drawSpace(menuT * 12, menuT * 5); drawMenuBg(); vignette(W, H); return; }
  const c = G.cam, [sx, sy] = F.offset();
  drawSpace(c.x * 0.18, c.y * 0.18);
  ctx.save(); ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(c.z, c.z); ctx.translate(-c.x, -c.y);
  ctx.fillStyle = 'rgba(6,4,20,.3)'; ctx.fillRect(0, 0, AW, AH); ctx.fillStyle = floorGrad(); ctx.fillRect(0, 0, AW, AH);
  drawGrid(c);
  ctx.globalCompositeOperation = 'lighter';
  // viền đấu trường
  ctx.strokeStyle = 'rgba(54,226,255,.75)'; ctx.lineWidth = 3; ctx.strokeRect(0, 0, AW, AH); ctx.strokeStyle = 'rgba(54,226,255,.18)'; ctx.lineWidth = 12; ctx.strokeRect(0, 0, AW, AH);
  for (const s of G.spawns) { const k = 1 - s.t / 0.9; ctx.strokeStyle = ETYPE[s.type].c; ctx.globalAlpha = 0.4 + k * 0.6; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 30 * (1 - k) + 6, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  for (const it of G.items) drawItem(it);
  for (const h of G.hazards) {
    if (h.t === 'wave') { ctx.strokeStyle = '#9aa7ff'; ctx.lineWidth = 6; ctx.globalAlpha = Math.min(1, h.life); ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.stroke(); ctx.lineWidth = 16; ctx.globalAlpha *= 0.25; ctx.stroke(); ctx.globalAlpha = 1; }
    else if (h.t === 'rail') { const k = h.life / 0.25; ctx.strokeStyle = h.c; ctx.lineWidth = 10 * k; ctx.globalAlpha = k * 0.5; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + Math.cos(h.a) * h.len, h.y + Math.sin(h.a) * h.len); ctx.stroke(); ctx.lineWidth = 3 * k; ctx.globalAlpha = k; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.globalAlpha = 1; }
  }
  for (const e of G.enemies) drawEnemy(e);
  if (G.boss) drawBoss(G.boss);
  for (const p of G.players) drawPlayer(p);
  for (const b of G.pb) drawPB(b);
  for (const b of G.eb) { ctx.fillStyle = b.c; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 1.9, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.6, 0, TAU); ctx.fill(); ctx.strokeStyle = b.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke(); }
  F.draw(ctx);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  vignette(W, H);
  drawHud();
  F.drawFlash(ctx, W, H);
}
function drawGrid(c) {
  const { sp, nx, ny, p } = grid, hw = S.W / 2 / c.z + sp, hh = S.H / 2 / c.z + sp;
  const i0 = Math.max(0, Math.floor((c.x - hw) / sp)), i1 = Math.min(nx - 1, Math.ceil((c.x + hw) / sp)), j0 = Math.max(0, Math.floor((c.y - hh) / sp)), j1 = Math.min(ny - 1, Math.ceil((c.y + hh) / sp));
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(110,90,235,.42)';
  ctx.beginPath();
  for (let j = j0; j <= j1; j++) { for (let i = i0; i <= i1; i++) { const o = (j * nx + i) * 4, x = i * sp + p[o], y = j * sp + p[o + 1]; if (i === i0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } }
  for (let i = i0; i <= i1; i++) { for (let j = j0; j <= j1; j++) { const o = (j * nx + i) * 4, x = i * sp + p[o], y = j * sp + p[o + 1]; if (j === j0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } }
  ctx.stroke();
}
function poly(n, r, rot) { ctx.beginPath(); for (let k = 0; k < n; k++) { const a = rot + k * TAU / n; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); }
function drawEnemy(e) {
  ctx.save(); ctx.translate(e.x, e.y);
  const c = e.hit > 0 ? '#fff' : e.c;
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 2.5;
  const r = e.r;
  switch (e.type) {
    case 'chaser': case 'mini': ctx.rotate(e.ang || 0); ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(-r * 0.8, r * 0.75); ctx.lineTo(-r * 0.4, 0); ctx.lineTo(-r * 0.8, -r * 0.75); ctx.closePath(); break;
    case 'square': ctx.rotate(e.ang); ctx.beginPath(); ctx.rect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6); ctx.moveTo(-r * 0.8, 0); ctx.lineTo(r * 0.8, 0); ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, r * 0.8); break;
    case 'shooter': ctx.rotate(e.ang); poly(4, r, 0); ctx.moveTo(r, 0); ctx.lineTo(r + 6, 0); break;
    case 'dasher': ctx.rotate(e.ang); ctx.beginPath(); ctx.moveTo(r * 1.2, 0); ctx.lineTo(-r, r * 0.6); ctx.lineTo(-r * 0.5, 0); ctx.lineTo(-r, -r * 0.6); ctx.closePath(); if (e.mode === 'aim') { ctx.save(); ctx.globalAlpha = 0.5; ctx.setLineDash([6, 8]); ctx.moveTo(r, 0); ctx.lineTo(380, 0); ctx.restore(); } break;
    case 'bomber': { const s = 1 + (e.fuse ? Math.sin(e.t * 40) * 0.25 : Math.sin(e.t * 6) * 0.08); ctx.scale(s, s); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + e.t; ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5)); } if (e.fuse) { ctx.save(); ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.stroke(); ctx.restore(); } break; }
    case 'spawner': ctx.rotate(e.ang); poly(6, r, 0); ctx.moveTo(r * 0.5, 0); poly(6, r * 0.5, Math.PI / 6); break;
    case 'tank': ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, TAU); ctx.stroke(); ctx.rotate(e.ang); ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r + 3, -0.85, 0.85); ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = c; ctx.beginPath(); break;
    case 'orbiter': ctx.rotate(e.ang); ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * TAU / 4; ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a + 0.6) * r, Math.sin(a + 0.6) * r, Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1); } break;
  }
  ctx.globalAlpha = 0.18; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
  ctx.lineWidth = 7; ctx.globalAlpha = 0.18; ctx.stroke(); ctx.globalAlpha = 1;
  ctx.restore();
}
function drawBoss(B) {
  const c = B.hit > 0 ? '#fff' : B.c, k = B.enter > 0 ? 1 - B.enter / 1.5 : 1;
  ctx.save(); ctx.globalAlpha = k;
  glow(ctx, B.x, B.y, B.r * 2.4, B.c + '55');
  for (const L of B.lasers || []) {
    const ex = B.x + Math.cos(L.a) * 2000, ey = B.y + Math.sin(L.a) * 2000;
    if (L.warn) { ctx.strokeStyle = B.c; ctx.globalAlpha = 0.35; ctx.lineWidth = 2; ctx.setLineDash([10, 10]); ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    if (L.on) { ctx.strokeStyle = B.c; ctx.lineWidth = 26; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.lineWidth = 8; ctx.globalAlpha = 1; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
  }
  if (B.i === 1) for (let k2 = B.seg.length - 1; k2 >= 0; k2--) { const s = B.seg[k2]; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.stroke(); ctx.globalAlpha = 0.2 * k; ctx.fillStyle = B.c; ctx.fill(); ctx.globalAlpha = k; }
  if (B.i === 4) for (const s of B.shields) { const sx = B.x + Math.cos(s.a) * 92, sy = B.y + Math.sin(s.a) * 92; ctx.save(); ctx.translate(sx, sy); ctx.rotate(s.a); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(-10, -28, 20, 56); ctx.fillStyle = B.c + '55'; ctx.fillRect(-10, -28, 20, 56); ctx.restore(); }
  if (B.i === 4 && B.st === 1) { ctx.strokeStyle = B.c; ctx.globalAlpha = 0.5; ctx.setLineDash([8, 8]); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(B.x + Math.cos(B.ca) * 500, B.y + Math.sin(B.ca) * 500); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = k; }
  ctx.translate(B.x, B.y); ctx.strokeStyle = c; ctx.fillStyle = B.c; ctx.lineWidth = 4;
  const r = B.r;
  if (B.i === 0) { ctx.rotate(B.rot * 0.6); poly(6, r, 0); ctx.globalAlpha = 0.2 * k; ctx.fill(); ctx.globalAlpha = k; ctx.stroke(); ctx.rotate(-B.rot * 1.4); poly(6, r * 0.6, 0); ctx.stroke(); poly(3, r * 0.3, 0); ctx.fillStyle = '#fff'; ctx.fill(); }
  else if (B.i === 1) { ctx.rotate(B.ang || 0); ctx.beginPath(); ctx.moveTo(r * 1.3, 0); ctx.lineTo(-r, r); ctx.lineTo(-r * 0.4, 0); ctx.lineTo(-r, -r); ctx.closePath(); ctx.globalAlpha = 0.25 * k; ctx.fill(); ctx.globalAlpha = k; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.35, 5, 0, TAU); ctx.arc(r * 0.3, r * 0.35, 5, 0, TAU); ctx.fill(); }
  else if (B.i === 2) { ctx.rotate(B.rot * 0.55); poly(3, r, 0); ctx.globalAlpha = 0.25 * k; ctx.fill(); ctx.globalAlpha = k; ctx.stroke(); ctx.rotate(Math.PI); poly(3, r * 0.75, 0); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill(); }
  else if (B.i === 3) { for (let k2 = 0; k2 < 7; k2++) { ctx.save(); if (k2) { ctx.rotate(k2 * TAU / 6 + B.rot * 0.2); ctx.translate(r * 0.62, 0); } poly(6, r * 0.36, 0); ctx.globalAlpha = 0.25 * k; ctx.fill(); ctx.globalAlpha = k; ctx.stroke(); ctx.restore(); } }
  else if (B.i === 4) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.globalAlpha = 0.25 * k; ctx.fill(); ctx.globalAlpha = k; ctx.stroke(); ctx.rotate(B.rot); poly(8, r * 0.65, 0); ctx.stroke(); }
  else { const pulse = 1 + Math.sin(B.t * 3) * 0.06; ctx.scale(pulse, pulse); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * 0.8, 0, 0, TAU); ctx.globalAlpha = 0.2 * k; ctx.fill(); ctx.globalAlpha = k; ctx.stroke(); const P = nearestPlayer(B.x, B.y), la = Math.atan2(P.y - B.y, P.x - B.x); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(Math.cos(la) * r * 0.35, Math.sin(la) * r * 0.25, r * 0.38, 0, TAU); ctx.fill(); ctx.fillStyle = '#05040f'; ctx.beginPath(); ctx.arc(Math.cos(la) * r * 0.5, Math.sin(la) * r * 0.35, r * 0.18, 0, TAU); ctx.fill(); for (let k2 = 0; k2 < 10; k2++) { const a = k2 * TAU / 10 + B.t; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 0.9); ctx.lineTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.15); ctx.stroke(); } }
  ctx.restore();
}
function shipPath(g, id, s) {
  g.beginPath();
  if (id === 'wing') { g.moveTo(14 * s, 0); g.lineTo(-6 * s, 12 * s); g.lineTo(-2 * s, 3 * s); g.lineTo(-12 * s, 6 * s); g.lineTo(-8 * s, 0); g.lineTo(-12 * s, -6 * s); g.lineTo(-2 * s, -3 * s); g.lineTo(-6 * s, -12 * s); g.closePath(); }
  else if (id === 'orb') { g.arc(0, 0, 10 * s, 0, TAU); g.moveTo(16 * s, 0); g.lineTo(8 * s, 4 * s); g.lineTo(8 * s, -4 * s); g.closePath(); }
  else if (id === 'star') { for (let k = 0; k < 10; k++) { const a = k * TAU / 10, r = k % 2 ? 6 * s : 14 * s; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }
  else { g.moveTo(15 * s, 0); g.lineTo(-10 * s, 10 * s); g.lineTo(-5 * s, 0); g.lineTo(-10 * s, -10 * s); g.closePath(); }
}
function drawPlayer(p) {
  if (!p.alive) return;
  if (p.inv > 0 && Math.floor(p.inv * 14) % 2 && p.dashT <= 0) return;
  if (p.laserOn) {
    const ex = p.x + Math.cos(p.aim) * p.laserLen, ey = p.y + Math.sin(p.aim) * p.laserLen, w = 4 + p.wl * 2 + Math.sin(tAll * 50) * 1.5;
    ctx.strokeStyle = WPN.laser.c; ctx.lineCap = 'round'; ctx.globalAlpha = 0.3; ctx.lineWidth = w * 3; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = w; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = w * 0.35; ctx.stroke();
  }
  ctx.save(); ctx.translate(p.x, p.y);
  // hướng ngắm
  ctx.strokeStyle = p.c; ctx.globalAlpha = 0.35; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 26, p.aim - 0.25, p.aim + 0.25); ctx.stroke(); ctx.globalAlpha = 1;
  if (p.shield) { ctx.strokeStyle = '#9ff5ff'; ctx.lineWidth = 2; ctx.globalAlpha = 0.6 + Math.sin(tAll * 6) * 0.2; ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.rotate(p.aim);
  shipPath(ctx, p.ship || (p.i === 0 ? D.ship : 'wing'), 1);
  ctx.fillStyle = p.c; ctx.globalAlpha = 0.3; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = p.c; ctx.lineWidth = 2.5; ctx.stroke(); ctx.lineWidth = 8; ctx.globalAlpha = 0.2; ctx.stroke(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(3, 0, 3, 0, TAU); ctx.fill();
  ctx.restore();
  // vệ tinh
  const nd = pk('drone'); for (let k = 0; k < nd; k++) { const a = tAll * 2.2 + k * TAU / nd; ctx.fillStyle = '#b8f6ff'; ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * 46, p.y + Math.sin(a) * 46, 4, 0, TAU); ctx.fill(); }
}
function drawPB(b) {
  if (b.kind === 'flame') { const k = b.life / 0.6; ctx.fillStyle = k > 0.5 ? '#ffe14d' : '#ff6b2a'; ctx.globalAlpha = Math.min(1, k * 1.5) * 0.7; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (1.6 - k), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; return; }
  const a = Math.atan2(b.vy, b.vx), L = b.kind === 'rocket' ? 10 : 12;
  ctx.strokeStyle = b.c; ctx.lineCap = 'round'; ctx.lineWidth = b.r * 2.4; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(b.x - Math.cos(a) * L, b.y - Math.sin(a) * L); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = b.r; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = b.r * 0.45; ctx.stroke();
}
function drawItem(it) {
  const bl = it.t > 10 && Math.floor(it.t * 8) % 2;
  if (bl) return;
  if (it.k === 'gem') { ctx.fillStyle = '#7dff6a'; ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(tAll * 3); ctx.fillRect(-3.5, -3.5, 7, 7); ctx.restore(); }
  else if (it.k === 'heart') { const s = 1 + Math.sin(tAll * 6) * 0.1; ctx.save(); ctx.translate(it.x, it.y); ctx.scale(s, s); ctx.fillStyle = '#ff4f7a'; ctx.beginPath(); ctx.arc(-5, -3, 6, 0, TAU); ctx.arc(5, -3, 6, 0, TAU); ctx.moveTo(-11, 0); ctx.lineTo(0, 12); ctx.lineTo(11, 0); ctx.fill(); ctx.restore(); }
  else { const W = WPN[it.w]; ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(Math.sin(tAll * 2) * 0.2); ctx.strokeStyle = W.c; ctx.lineWidth = 2.5; ctx.strokeRect(-13, -13, 26, 26); ctx.globalAlpha = 0.25; ctx.fillStyle = W.c; ctx.fillRect(-13, -13, 26, 26); ctx.globalAlpha = 1; ctx.restore(); ctx.globalCompositeOperation = 'source-over'; txt(ctx, W.icon, it.x, it.y + 1, { size: 15, color: '#fff' }); ctx.globalCompositeOperation = 'lighter'; }
}
function drawHud() {
  const W = S.W, sa = Hub.safe || { t: 0, l: 0, r: 0 }, top = 10 + sa.t / S.k, left = 10 + sa.l / S.k;
  G.players.forEach((p, i) => {
    const bx = i ? W - 180 - (64 + (sa.r || 0)) / S.k : left, by = top;
    ctx.fillStyle = 'rgba(5,4,15,.6)'; rr(ctx, bx, by, 180, 48, 12); ctx.fill(); ctx.strokeStyle = p.c + '88'; ctx.lineWidth = 1.5; ctx.stroke();
    if (p.max > 10) { txt(ctx, '♥ ' + p.hp + '/' + p.max, bx + 12, by + 15, { size: 13, align: 'left', color: '#ff4f7a' }); } else for (let k = 0; k < p.max; k++) { ctx.fillStyle = k < p.hp ? '#ff4f7a' : 'rgba(255,255,255,.15)'; const hx = bx + 14 + k * 15, hy = by + 15; ctx.beginPath(); ctx.arc(hx - 3, hy - 2, 3.6, 0, TAU); ctx.arc(hx + 3, hy - 2, 3.6, 0, TAU); ctx.moveTo(hx - 6.6, hy); ctx.lineTo(hx, hy + 6.5); ctx.lineTo(hx + 6.6, hy); ctx.fill(); }
    const Wd = WPN[p.wpn]; txt(ctx, Wd.icon + ' ' + T(Wd.n, Wd.e) + (p.wl > 1 ? ' ' + 'I'.repeat(p.wl) : ''), bx + 10, by + 35, { size: 11, align: 'left', color: Wd.c, max: 110 });
    // bom
    const bk = p.bomb; ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx + 156, by + 24, 13, 0, TAU); ctx.stroke(); ctx.strokeStyle = bk >= 1 ? '#ffe14d' : '#ff8a2a'; ctx.beginPath(); ctx.arc(bx + 156, by + 24, 13, -Math.PI / 2, -Math.PI / 2 + TAU * bk); ctx.stroke();
    txt(ctx, '💣', bx + 156, by + 25, { size: 11 });
    if (online) txt(ctx, (p.i === net.me ? T('Bạn', 'You') : net.peerName).slice(0, 14), bx + 90, by + 60, { size: 11, color: p.c });
    if (bk >= 1 && Math.floor(tAll * 3) % 2) { ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx + 156, by + 24, 18, 0, TAU); ctx.stroke(); }
  });
  const cx = W / 2;
  txt(ctx, fmt(G.score), cx, top + 16, { size: 22, color: '#fff', stroke: 'rgba(0,0,0,.5)' });
  txt(ctx, T('Đợt ', 'Wave ') + G.wave + (G.mult >= 1.1 ? '   x' + Math.floor(G.mult) : ''), cx, top + 38, { size: 12, color: G.mult >= 2 ? '#ffe14d' : 'rgba(255,255,255,.7)' });
  if (G.mult >= 1.1) { const k = clamp(G.multT / 2.2, 0, 1); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(cx - 40, top + 48, 80, 3); ctx.fillStyle = '#ffe14d'; ctx.fillRect(cx - 40, top + 48, 80 * k, 3); }
  if (G.boss) {
    const B = G.boss, w = Math.min(420, W - 60), y = top + 62;
    txt(ctx, T(BOSSES[B.i].n, BOSSES[B.i].e), cx, y, { size: 12, color: B.c });
    rr(ctx, cx - w / 2, y + 9, w, 9, 4.5); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
    rr(ctx, cx - w / 2, y + 9, Math.max(9, w * B.hp / B.max), 9, 4.5); ctx.fillStyle = B.c; ctx.fill();
  }
  if ((G.state === 'wave' || G.state === 'bossIntro') && G.stT > 0) { const k = Math.min(1, G.stT); ctx.globalAlpha = k; txt(ctx, G.state === 'bossIntro' ? '⚠ ' + T(BOSSES[(G.wave / 5) - 1].n, BOSSES[(G.wave / 5) - 1].e) : T('Đợt ', 'Wave ') + G.wave, cx, S.H * 0.38, { size: 34, color: G.state === 'bossIntro' ? '#ff4f7a' : '#fff', stroke: 'rgba(0,0,0,.6)', sw: 6 }); ctx.globalAlpha = 1; }
  if (G.wave === 1 && G.state === 'wave' && G.stT > 0) txt(ctx, Hub.isTouch ? (G.coop ? T('Mỗi người một cần · tự ngắm bắn', 'One stick each · auto-aim fire') : T('Cần trái chạy · cần phải ngắm bắn (thả ra = tự ngắm)', 'Left stick move · right stick aim (release = auto-aim)')) : G.coop ? T('P1: WASD · Q bom · Shift lướt   |   P2: ←↑→↓ · Enter bom · L lướt', 'P1: WASD · Q bomb · Shift dash   |   P2: arrows · Enter bomb · L dash') : T('WASD chạy · chuột hoặc ←↑→↓ ngắm bắn · Shift lướt · Space bom', 'WASD move · mouse or arrows to aim · Shift dash · Space bomb'), cx, S.H * 0.38 + 36, { size: 13, color: 'rgba(255,255,255,.85)', stroke: 'rgba(0,0,0,.6)', max: S.W - 30 });
}
let menuT = 0;
function drawMenuBg() {
  menuT += 1 / 60;
  const W = S.W, H = S.H;
  ctx.strokeStyle = 'rgba(90,70,200,.3)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = 0; x < W; x += 40) { ctx.moveTo(x + Math.sin(menuT + x * 0.02) * 4, 0); ctx.lineTo(x + Math.sin(menuT + x * 0.02 + 3) * 4, H); }
  for (let y = 0; y < H; y += 40) { ctx.moveTo(0, y + Math.sin(menuT * 1.3 + y * 0.03) * 4); ctx.lineTo(W, y + Math.sin(menuT * 1.3 + y * 0.03 + 2) * 4); }
  ctx.stroke();
}

// ---------- menu ----------
function showTitle() {
  if (net.active) net.leave(true); online = false;
  G = null; mode = 'menu'; if (pad) pad.show(false); $('pauseBtn').hidden = true;
  music.play({ id: 'menu', bpm: 96, root: 98, scale: [0, 3, 5, 7, 10], prog: [0, 5, 3, 4], seed: 21, lead: 'triangle', beat: 'k.......s.......' });
  U.show(`<div class="sp"></div><h1 class="u-logo">${T('Song Súng Neon', 'Neon Twin Blasters')}<small>${T('30 đợt · 6 trùm · 2 người hợp sức', '30 waves · 6 bosses · 2-player co-op')}</small></h1>
    <canvas class="u-hero" id="hero" width="420" height="150" aria-hidden="true"></canvas>
    <div class="u-stats"><div><b>${D.bestWave}</b><small>${T('Đợt cao nhất', 'Best wave')}</small></div><div><b>${fmt(Hub.best('solo') || 0)}</b><small>${T('Kỷ lục', 'High score')}</small></div><div><b>⬢ ${D.credits}</b><small>${T('Tín dụng', 'Credits')}</small></div></div>
    ${DF.html()}
    <div class="u-col"><button class="btn pri" data-act="solo" data-focus>▶ ${T('Chơi 1 người', 'Play solo')}</button><button class="btn" data-act="coop">👥 ${T('2 người hợp sức', '2-player co-op')}</button>${Hub.net && Hub.net.supported ? `<button class="btn net" data-act="online">🌐 Online · ${T('mỗi người một máy', 'one device each')}</button>` : ''}<button class="btn" data-act="garage">🛠️ ${T('Xưởng nâng cấp', 'Garage')}</button></div>
    <p class="u-keys">${Hub.isTouch ? T('Cần trái chạy, cần phải ngắm và bắn. Không chạm cần phải thì tàu tự ngắm kẻ gần nhất.', 'Left stick moves, right stick aims and fires. Let go and the ship auto-aims.') : T('<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> chạy · chuột / <kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd> ngắm bắn · <kbd>Shift</kbd> lướt · <kbd>Space</kbd> bom · tay cầm: hai cần', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · mouse / arrows aim & fire · <kbd>Shift</kbd> dash · <kbd>Space</kbd> bomb · gamepad: twin sticks')}</p><div class="sp"></div>`);
  hero();
}
function hero() {
  const c = $('hero'); if (!c) return; const g = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); c.width = 420 * dpr; c.height = 150 * dpr;
  const tick = () => {
    if (!c.isConnected) return; requestAnimationFrame(tick);
    const t = performance.now() / 1000; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, 420, 150); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      const x = 210 + (k ? 60 : -60) + Math.sin(t + k) * 20, y = 75 + Math.cos(t * 1.3 + k) * 14, a = k ? Math.PI + Math.sin(t) * 0.4 : Math.sin(t) * 0.4, col = k ? '#ffb13d' : '#36e2ff';
      g.save(); g.translate(x, y); g.rotate(a); shipPath(g, k ? 'wing' : D.ship, 2); g.strokeStyle = col; g.lineWidth = 3; g.stroke(); g.globalAlpha = 0.25; g.fillStyle = col; g.fill(); g.restore(); g.globalAlpha = 1;
      for (let i = 0; i < 6; i++) { const bx = x + Math.cos(a) * (30 + ((t * 300 + i * 40) % 200)), by = y + Math.sin(a) * (30 + ((t * 300 + i * 40) % 200)); g.fillStyle = col; g.beginPath(); g.arc(bx, by, 3, 0, TAU); g.fill(); }
    }
    for (let k = 0; k < 5; k++) { const x = 30 + k * 90 + Math.sin(t * 2 + k) * 10, y = 20 + (k % 2) * 110; g.strokeStyle = ['#ff4f7a', '#b86bff', '#3dffb0', '#ffe14d', '#5ac8ff'][k]; g.lineWidth = 2; g.save(); g.translate(x, y); g.rotate(t * (k % 2 ? 1 : -1)); g.strokeRect(-8, -8, 16, 16); g.restore(); }
    g.globalCompositeOperation = 'source-over';
  };
  tick();
}
function showGarage() {
  G = null; mode = 'menu';
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Xưởng nâng cấp', 'Garage')}</h2><span class="pill">⬢ ${D.credits}</span></div>
    <div class="u-cards">${GARAGE.map((g) => { const lv = gl(g.id), mx = g.cost.length, cost = g.cost[lv]; return `<div class="card"><h4>${esc(T(g.n, g.e))}</h4><p>${esc(T(g.d, g.de))}</p><div class="lvl">${g.cost.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div><button class="btn sm${lv < mx ? ' gold' : ''}" data-act="up" data-v="${g.id}" ${lv >= mx ? 'disabled' : ''}>${lv >= mx ? T('Tối đa', 'Max') : '⬢ ' + cost}</button></div>`; }).join('')}</div>
    <h3 class="u-h" style="font-size:1.1rem">${T('Phi thuyền', 'Ships')}</h3>
    <div class="u-cards">${SHIPS.map((s) => { const own = D.ships.includes(s.id), on = D.ship === s.id; return `<div class="card${on ? ' sel' : ''}"><canvas data-ship="${s.id}" width="150" height="72"></canvas><h4>${esc(T(s.n, s.e))}</h4><button class="btn sm${own ? '' : ' gold'}" data-act="ship" data-v="${s.id}" ${on ? 'disabled' : ''}>${on ? T('Đang dùng', 'In use') : own ? T('Dùng', 'Use') : '⬢ ' + s.price}</button></div>`; }).join('')}</div>
    <p class="u-keys">${T('Tín dụng nhận được sau mỗi ván: ngọc nhặt được + 8 mỗi đợt.', 'Credits after each run: gems collected + 8 per wave.')}</p>`);
  document.querySelectorAll('[data-ship]').forEach((c) => { const g = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); c.width = 150 * dpr; c.height = 72 * dpr; g.scale(dpr, dpr); g.translate(75, 36); g.rotate(-Math.PI / 2); shipPath(g, c.dataset.ship, 1.8); g.strokeStyle = '#36e2ff'; g.lineWidth = 2.5; g.stroke(); g.globalAlpha = 0.3; g.fillStyle = '#36e2ff'; g.fill(); });
}
U.on('home', showTitle);
U.on('solo', () => newGame(false));
U.on('diff', (v) => { DF.set(+v); showTitle(); });
U.on('coop', () => newGame(true));
U.on('online', () => net.open());
U.on('garage', showGarage);
U.on('up', (id) => { const g = GARAGE.find((x) => x.id === id), lv = gl(id), cost = g.cost[lv]; if (cost == null) return; if (D.credits < cost) { snd.hurt(); Hub.toast(T('Chưa đủ tín dụng', 'Not enough credits')); return; } D.credits -= cost; D.g[id] = lv + 1; sv.save(); snd.power(); if (GARAGE.every((x) => gl(x.id) >= 1)) Hub.unlock('garage'); showGarage(); });
U.on('ship', (id) => { const s = SHIPS.find((x) => x.id === id); if (!D.ships.includes(id)) { if (D.credits < s.price) { snd.hurt(); Hub.toast(T('Chưa đủ tín dụng', 'Not enough credits')); return; } D.credits -= s.price; D.ships.push(id); snd.win(); } D.ship = id; sv.save(); showGarage(); });

$('area').addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const [x, y] = S.toLocal(e.clientX, e.clientY); mouse.x = x; mouse.y = y; mouse.t = tAll; });
$('area').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; mouse.down = true; mouse.t = tAll; });
addEventListener('pointerup', () => { mouse.down = false; });
$('pauseBtn').style.display = 'none'; Hub.menuPos = 'tr'; // [w28] nút ☰ của Hub (cùng chỗ góc phải) thay nút tạm dừng riêng – chỉ một lối vào menu
Hub.on('restart', () => { if (net.again()) return; if (online) { showTitle(); return; } if (G) newGame(G.coop); else showTitle(); });
Hub.onBack(() => { if (mode === 'menu' && !$('hero')) { showTitle(); return true; } return undefined; });
// ---------- 🌐 Online hợp sức: chủ phòng chạy toàn bộ trận và gửi ~20 bản/giây (đạn, địch, trùm nén thành mảng số);
// khách tự lái tàu mình ngay trên máy (không trễ), gửi vị trí + hướng ngắm + nút bắn/lướt/bom; mọi thứ khác nội suy/ngoại suy theo vận tốc.
const net = new Net2P({
  title: T('Song Súng Neon · Hợp sức online', 'Neon Twin Blasters · Online co-op'), hz: 20, pill: 'bottom',
  start(info) { newGame(true, true); for (const p of G.players) p.ship = p.i === net.me ? D.ship : p.i ? 'wing' : 'arrow'; },
  msg(m) { if (m.k === 'perk' && net.host && G && G.state === 'pick' && G.picker !== net.me) choosePerk(m.i | 0, true); },
  over(res) {
    if (!G) return; mode = 'over'; pad.show(false); $('pauseBtn').hidden = true; U.hide(); if (!net.host) net.drain(guestFx, true);
    const cr = Math.round((res.gm | 0) + (res.w | 0) * 8 + (res.won ? 500 : 0)); D.credits += cr; sv.save();
    Hub.gameOver({ won: !!res.won, title: res.won ? T('Đấu trường đã yên!', 'Arena conquered!') : T('Đợt ', 'Wave ') + res.w, lines: [T('Điểm chung', 'Team score') + ': ' + fmt(res.sc | 0), T('Hạ', 'Kills') + ': ' + res.k, T('Nhân tối đa', 'Max combo') + ': x' + res.mm, T('Tín dụng', 'Credits') + ': +' + cr], againLabel: net.againLabel, delay: 400 });
  },
  end(why, wasPlay) {
    if (why === 'me') { if (online && mode !== 'menu') showTitle(); return; }
    if (wasPlay && online && G && mode === 'play') { mode = 'over'; pad.show(false); $('pauseBtn').hidden = true; U.hide(); Hub.gameOver({ won: false, title: T('Đồng đội đã rời phòng', 'Your teammate left'), lines: [T('Đợt', 'Wave') + ': ' + G.wave, T('Điểm chung', 'Team score') + ': ' + fmt(G.score)], againLabel: T('Về menu', 'Menu'), delay: 200 }); }
  }
});
// chủ phòng: tàu khách theo vị trí khách gửi; bắn/bom theo nút
const NOIN = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, dash: false, bomb: false };
function remoteIn(p) {
  const s = net.peer;
  if (!s || s.sp !== (p.sp | 0)) { p.rx = p.x; p.ry = p.y; p.rvx = p.rvy = 0; p.rdash = false; return NOIN; }
  p.rx = clamp(+s.x || 0, 16, AW - 16); p.ry = clamp(+s.y || 0, 16, AH - 16); p.rvx = +s.vx || 0; p.rvy = +s.vy || 0; p.rdash = !!s.ds;
  const bomb = (s.bq | 0) !== (p.bq | 0); if (bomb) p.bq = s.bq | 0;
  return { mx: 0, my: 0, ax: +s.ax || 0, ay: +s.ay || 0, fire: !!s.f, dash: false, bomb };
}
// bảng màu & loại để nén
const CT = [...new Set([...Object.values(WPN).map((w) => w.c), ...Object.values(ETYPE).map((e) => e.c), ...BOSSES.map((b) => b.c), '#fff', '#b8f6ff', '#ff4f7a', '#9aa7ff', '#ffe14d'])];
const ci = (c) => { const i = CT.indexOf(c); return i < 0 ? CT.indexOf('#fff') : i; };
const ETI = Object.keys(ETYPE), PBK = ['', 'rocket', 'flame', 'drone'], IK = ['gem', 'heart', 'wpn'], R0 = Math.round;
function hostPush() {
  const B = G.boss, e = [], pb = [], eb = [];
  for (const x of G.enemies) e.push(ETI.indexOf(x.type), R0(x.x), R0(x.y), R0(x.vx), R0(x.vy), R0((x.ang || 0) * 100), (x.hit > 0 ? 1 : 0) | (x.mode === 'aim' ? 2 : 0) | (x.fuse ? 4 : 0), R0(x.t * 10) % 1000);
  for (const b of G.pb) pb.push(R0(b.x), R0(b.y), R0(b.vx), R0(b.vy), Math.max(0, PBK.indexOf(b.kind || '')) * 64 + ci(b.c), R0(b.r * 10), R0(b.life * 100));
  for (const b of G.eb) eb.push(R0(b.x), R0(b.y), R0(b.vx), R0(b.vy), R0(b.r) * 64 + ci(b.c));
  const s = {
    tm: R0(performance.now()), st: G.state, stT: q2(G.stT), w: G.wave, sc: G.score, m: q2(G.mult), mt: q2(G.multT), k: G.kills, pk: G.perks, mm: q2(G.maxMult),
    p: G.players.map((p) => [q1(p.x), q1(p.y), q2(p.aim), p.hp, p.max, p.alive ? 1 : 0, q2(p.inv), p.shield ? 1 : 0, q2(p.bomb), WPN_IDS.indexOf(p.wpn), p.wl, p.laserOn ? 1 : 0, R0(p.laserLen), p.dashT > 0 || p.rdash ? 1 : 0, p.sp | 0, p.ship || '', q1(p.vx), q1(p.vy)]),
    e, pb, eb,
    B: B ? { i: B.i, x: q1(B.x), y: q1(B.y), r: B.r, hp: R0(B.hp), mx: R0(B.max), rot: q2(B.rot), t: q2(B.t), h: B.hit > 0 ? 1 : 0, en: q2(B.enter), a: q2(B.ang || 0), st: B.st | 0, ca: q2(B.ca || 0), sg: B.seg.flatMap((g) => [R0(g.x), R0(g.y), R0(g.r)]), sh: B.shields.map((x) => q2(x.a)), L: (B.lasers || []).map((L) => [q2(L.a), L.on ? 1 : 0, L.warn ? 1 : 0]) } : 0,
    it: G.items.flatMap((x) => [IK.indexOf(x.k), R0(x.x), R0(x.y), R0(x.t * 10), x.w ? WPN_IDS.indexOf(x.w) : -1]),
    sp: G.spawns.flatMap((x) => [ETI.indexOf(x.type), R0(x.x), R0(x.y), R0(x.t * 100)]),
    hz: G.hazards.map((h) => (h.t === 'wave' ? [0, R0(h.x), R0(h.y), R0(h.r), R0(h.sp), q2(h.life)] : [1, R0(h.x), R0(h.y), q2(h.a), R0(h.len), q2(h.life), ci(h.c)])),
    pick: G.state === 'pick' ? G.picker : -1, pi: G.state === 'pick' ? picks.map((q) => q.id) : 0, ev: evq.splice(0)
  };
  // giới hạn cỡ tin (16 KB): bớt đạn khi quá đông
  let js = JSON.stringify(s).length;
  if (js > 14500) { s.pb = s.pb.slice(0, 7 * 50); s.eb = s.eb.slice(0, 5 * 200); s.ev = s.ev.filter((x) => x[0] !== 's').slice(0, 30); js = JSON.stringify(s).length; if (js > 15500) { s.eb = s.eb.slice(0, 5 * 120); s.e = s.e.slice(0, 8 * 60); s.ev = []; } }
  if (!net.push(s)) evq.unshift(...s.ev.slice(0, 60));
}
// khách: phát lại hiệu ứng/âm thanh
function guestFx(s) {
  for (const e of s.ev || []) {
    try {
      if (e[0] === 'f' && F[e[1]]) F[e[1]](...e[2]);
      else if (e[0] === 's' && typeof snd[e[1]] === 'function') snd[e[1]](...e[2]);
      else if (e[0] === 'g') gridPush(e[1], e[2], e[3], e[4]);
      else if (e[0] === 't') Hub.toast(String(e[1]));
    } catch (er) { /* bỏ qua sự kiện lạ */ }
  }
}
let gW = -1, bq = 0;
function guestStep(dt) {
  net.drain(guestFx);
  const v = net.sample(); if (!v) return;
  const { a, b, k, ex } = v, rtm = a.tm + (b.tm - a.tm) * k + ex * 1000, d = (rtm - b.tm) / 1000;
  Object.assign(G, { state: b.st, stT: b.stT, wave: b.w, score: b.sc, mult: b.m, multT: b.mt, kills: b.k, perks: b.pk || {}, maxMult: b.mm });
  if (b.w !== gW) { gW = b.w; music.play(themeFor(b.w % 5 === 0)); }
  // tàu
  b.p.forEach((q, i) => {
    const p = G.players[i]; if (!p) return;
    Object.assign(p, { hp: q[3], max: q[4], alive: !!q[5], inv: q[6], shield: q[7], bomb: q[8], wpn: WPN_IDS[q[9]] || 'blaster', wl: q[10], laserOn: !!q[11], laserLen: q[12], ship: q[15] || p.ship });
    if (i === net.me) { if (q[14] !== p.sp) { p.sp = q[14]; p.x = q[0]; p.y = q[1]; p.vx = p.vy = 0; } if (!p.manual) p.aim = q[2]; return; }
    const o = a.p[i] || q; p.x = nl(o[0], q[0], k); p.y = nl(o[1], q[1], k); p.aim = lerpAng(o[2], q[2], k); p.dashT = q[13] ? 0.1 : 0; p.vx = q[16]; p.vy = q[17];
  });
  // địch / đạn: ngoại suy từ bản mới nhất theo vận tốc
  const E = [], e = b.e; for (let j = 0; j + 7 < e.length + 0; j += 8) E.push({ type: ETI[e[j]] || 'chaser', x: e[j + 1] + e[j + 3] * d, y: e[j + 2] + e[j + 4] * d, vx: e[j + 3], vy: e[j + 4], r: (ETYPE[ETI[e[j]]] || ETYPE.chaser).r, ang: e[j + 5] / 100, hit: e[j + 6] & 1 ? 0.05 : 0, mode: e[j + 6] & 2 ? 'aim' : null, fuse: e[j + 6] & 4 ? 0.3 : 0, t: e[j + 7] / 10, c: (ETYPE[ETI[e[j]]] || ETYPE.chaser).c });
  G.enemies = E;
  const P = [], pb = b.pb; for (let j = 0; j + 6 < pb.length; j += 7) P.push({ x: pb[j] + pb[j + 2] * d, y: pb[j + 1] + pb[j + 3] * d, vx: pb[j + 2], vy: pb[j + 3], kind: PBK[pb[j + 4] >> 6] || 'blaster', c: CT[pb[j + 4] & 63] || '#fff', r: pb[j + 5] / 10, life: Math.max(0.01, pb[j + 6] / 100 + d) });
  G.pb = P;
  const Q = [], eb = b.eb; for (let j = 0; j + 4 < eb.length; j += 5) Q.push({ x: eb[j] + eb[j + 2] * d, y: eb[j + 1] + eb[j + 3] * d, vx: eb[j + 2], vy: eb[j + 3], r: eb[j + 4] >> 6, c: CT[eb[j + 4] & 63] || '#fff' });
  G.eb = Q;
  const I = [], it = b.it; for (let j = 0; j + 4 < it.length; j += 5) I.push({ k: IK[it[j]] || 'gem', x: it[j + 1], y: it[j + 2], t: it[j + 3] / 10, w: WPN_IDS[it[j + 4]] });
  G.items = I;
  const SP = [], sp = b.sp; for (let j = 0; j + 3 < sp.length; j += 4) SP.push({ type: ETI[sp[j]] || 'chaser', x: sp[j + 1], y: sp[j + 2], t: Math.max(0, sp[j + 3] / 100 + d) });
  G.spawns = SP;
  G.hazards = (b.hz || []).map((h) => (h[0] === 0 ? { t: 'wave', x: h[1], y: h[2], r: h[3] - h[4] * d * -1, sp: h[4], life: h[5] } : { t: 'rail', x: h[1], y: h[2], a: h[3], len: h[4], life: Math.max(0.01, h[5] + d), c: CT[h[6]] || '#fff' }));
  if (b.B) {
    const A = a.B && a.B.i === b.B.i ? a.B : b.B, X = b.B;
    const seg = []; for (let j = 0; j + 2 < X.sg.length; j += 3) seg.push({ x: X.sg[j], y: X.sg[j + 1], r: X.sg[j + 2], hp: 1 });
    G.boss = { i: X.i, x: nl(A.x, X.x, k), y: nl(A.y, X.y, k), r: X.r, hp: X.hp, max: X.mx, rot: nl(A.rot, X.rot, k), t: nl(A.t, X.t, k), hit: X.h ? 0.05 : 0, enter: X.en, ang: lerpAng(A.a, X.a, k), st: X.st, ca: X.ca, seg, shields: X.sh.map((x) => ({ a: x })), lasers: X.L.map((L) => ({ a: L[0], on: !!L[1], warn: !!L[2] })), c: BOSSES[X.i].c };
  } else G.boss = null;
  // nâng cấp: đến lượt mình thì hiện thẻ
  if (b.st === 'pick' && G.picker === net.me && G.pickShown) for (let i = 0; i < 4; i++) if (K.hit('Digit' + (i + 1), 'Numpad' + (i + 1))) choosePerk(i);
  if (b.st === 'pick') { if (!G.pickShown) { G.pickShown = true; G.sent = false; G.picker = b.pick; pad.show(false); if (b.pick === net.me) { picks = (b.pi || []).map((id) => PERKS.find((q) => q.id === id)).filter(Boolean); pickUi(); } else waitPick(); } }
  else if (G.pickShown) { G.pickShown = false; U.hide(); pad.show(true); }
  // tàu của mình: lái ngay tại máy
  const me = G.players[net.me];
  if (me && me.alive && b.st !== 'pick') guestMove(me, dt); else if (me) { me.vx = me.vy = 0; }
  camUpdate(dt);
}
function guestMove(p, dt) {
  const c = control(p), spd = 255 * (1 + pk('spd') * 0.08) * (1 + gl('eng') * 0.05);
  p.dashCd -= dt;
  if (c.dash && p.dashCd <= 0) { const an = c.mx || c.my ? Math.atan2(c.my, c.mx) : p.ang; p.dashT = 0.16; p.dashCd = 1.1 * (1 - pk('dash') * 0.25); p.dx = Math.cos(an); p.dy = Math.sin(an); snd.dash(); F.ring(p.x, p.y, p.c, 30, 0.3, 3); }
  if (p.dashT > 0) { p.dashT -= dt; p.vx = p.dx * 760; p.vy = p.dy * 760; F.add({ x: p.x, y: p.y, c: p.c, r: 8, life: 0.25, kind: 'dot' }); }
  else { p.vx = lerp(p.vx, c.mx * spd, 1 - Math.exp(-dt * 14)); p.vy = lerp(p.vy, c.my * spd, 1 - Math.exp(-dt * 14)); }
  p.x = clamp(p.x + p.vx * dt, 16, AW - 16); p.y = clamp(p.y + p.vy * dt, 16, AH - 16);
  if (Math.hypot(p.vx, p.vy) > 30) { p.ang = Math.atan2(p.vy, p.vx); if (Math.random() < 0.6) F.add({ x: p.x - Math.cos(p.ang) * 12, y: p.y - Math.sin(p.ang) * 12, vx: -p.vx * 0.3 + rand(-30, 30), vy: -p.vy * 0.3 + rand(-30, 30), c: p.c2, r: 2.2, life: 0.3 }); }
  p.manual = !!(c.ax || c.ay); if (p.manual) p.aim = Math.atan2(c.ay, c.ax);
  if (c.bomb && p.bomb >= 1) bq++;
  net.push({ x: q1(p.x), y: q1(p.y), vx: q1(p.vx), vy: q1(p.vy), ax: q2(c.ax), ay: q2(c.ay), f: c.fire ? 1 : 0, ds: p.dashT > 0 ? 1 : 0, bq, sp: p.sp | 0 });
}

makePad(false);
Hub.loop(update, render, 120).start();
showTitle();
window.__t = { net, get online() { return online; }, get G() { return G; }, get mode() { return mode; }, D, solo: () => newGame(false), coop: () => newGame(true), garage: showGarage, title: showTitle, perk: choosePerk, wave(n) { G.wave = n - 1; G.enemies = []; G.spawns = []; G.boss = null; G.budget = 0; nextWave(); }, god() { for (const p of G.players) { p.max = p.hp = 99; } }, wpn(w, l) { G.players[0].wpn = w; G.players[0].wl = l || 1; } };
