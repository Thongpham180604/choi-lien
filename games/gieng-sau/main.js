// Giếng Sâu Vô Tận – lao xuống giếng sâu với đôi giày súng: bắn xuống để hãm rơi, giẫm quái, gom ngọc, chọn nâng cấp, hạ 4 trùm.
import { Hub, T, $, clamp, lerp, rand, irand, pick, store, stage, keyboard, gamepads, touchPad, snd, music, fx, txt, rr, glow, bar, shade, ui as mkUI, esc, fmt, moveBox, rng, difficulty } from './kit.js';
const DF = difficulty(); // w21: độ khó – máu quái, máu người lặn (thử thách ngày luôn ở mức Thường)
import { TS, COLS, ZONES, PER_ZONE, E, WALL, BLOCK, HARD, PLAT, levelParams, generate } from './gen.js';

const S = stage({ minW: 320, minH: 400 });
const ctx = S.ctx, K = keyboard(), GP = gamepads(), F = fx(), U = mkUI($('ui'));
const pad = touchPad($('play'), [
  { side: 'l', items: [{ id: 'l', kind: 'btn', label: '◀', big: true, aria: 'left' }, { id: 'r', kind: 'btn', label: '▶', big: true, aria: 'right' }] },
  { side: 'r', items: [{ id: 'j', kind: 'btn', label: T('NHẢY<br>BẮN', 'JUMP<br>FIRE'), big: true, aria: 'jump fire' }] }
]);
$('pauseBtn').style.display = 'none'; Hub.menuPos = 'tr'; // [w28] nút ☰ của Hub (cùng chỗ góc phải) thay nút tạm dừng riêng – chỉ một lối vào menu
const TAU = Math.PI * 2, WW = COLS * TS;
const ZN = [
  { n: 'Giếng Rêu Cổ', e: 'Mossy Well', bg: ['#0c1a1c', '#081012'], wall: '#2c5a52', wall2: '#1f4740', lit: '#6fd6a8', blk: '#5a7a6a', acc: '#7dffb0', mus: 98 },
  { n: 'Hang Pha Lê', e: 'Crystal Caves', bg: ['#160f2a', '#0a0716'], wall: '#4a3a7a', wall2: '#382b60', lit: '#c3a6ff', blk: '#6a5a9a', acc: '#d0b0ff', mus: 87.3 },
  { n: 'Lò Dung Nham', e: 'Magma Forge', bg: ['#2a0f08', '#140604'], wall: '#6a3424', wall2: '#52281b', lit: '#ffb15a', blk: '#8a5a40', acc: '#ffcf7a', mus: 82.4 },
  { n: 'Vực Hư Không', e: 'The Void', bg: ['#1c0620', '#09020c'], wall: '#4a1a52', wall2: '#38123f', lit: '#ff7ae0', blk: '#6a3a6a', acc: '#ff9af0', mus: 73.4 }
];
const GUNS = {
  std: { n: 'Tiêu chuẩn', e: 'Standard', ammo: 8, rate: 0.085, recoil: 46, c: '#fff3b0' },
  shot: { n: 'Hoa cải', e: 'Shotgun', ammo: 4, rate: 0.3, recoil: 175, c: '#ffb13d' },
  laser: { n: 'Laser', e: 'Laser', ammo: 5, rate: 0.22, recoil: 80, c: '#7fd6ff' },
  burst: { n: 'Liên thanh', e: 'Burst', ammo: 12, rate: 0.05, recoil: 28, c: '#7dffb0' },
  pierce: { n: 'Xuyên phá', e: 'Piercer', ammo: 6, rate: 0.18, recoil: 62, c: '#ff7ae0' }
};
const UPS = [
  { id: 'hp', i: '❤️', n: 'Tim thép', e: 'Iron heart', d: '+1 máu tối đa và hồi 1 máu', de: '+1 max HP and heal 1' },
  { id: 'ammo', i: '🔋', n: 'Băng đạn lớn', e: 'Big mag', d: '+2 đạn mỗi lần nạp', de: '+2 ammo per reload' },
  { id: 'dmg', i: '💥', n: 'Đạn nặng', e: 'Heavy rounds', d: '+35% sát thương đạn', de: '+35% bullet damage' },
  { id: 'magnet', i: '🧲', n: 'Nam châm', e: 'Magnet', d: 'Ngọc tự bay về phía bạn', de: 'Gems fly to you' },
  { id: 'shock', i: '🌀', n: 'Giẫm chấn động', e: 'Shock stomp', d: 'Giẫm quái tạo sóng gây sát thương xung quanh', de: 'Stomps send out a damaging shockwave' },
  { id: 'drone', i: '🛸', n: 'Bạn đồng hành', e: 'Buddy drone', d: 'Một drone nhỏ tự bắn quái bên dưới', de: 'A little drone shoots foes below you' },
  { id: 'float', i: '🪂', n: 'Áo dù', e: 'Glider coat', d: 'Rơi chậm hơn 25% – dễ ngắm hơn', de: 'Fall 25% slower – easier aiming' },
  { id: 'gemhp', i: '💗', n: 'Ngọc hồi sinh', e: 'Gem heart', d: 'Cứ 150 ngọc gom được hồi 1 máu', de: 'Every 150 gems heals 1 HP' },
  { id: 'combo', i: '🔥', n: 'Cuồng nộ', e: 'Frenzy', d: 'Thưởng combo gấp đôi', de: 'Double combo rewards' },
  { id: 'armor', i: '🛡️', n: 'Giáp tạm', e: 'Bubble shield', d: 'Chặn đòn đầu tiên mỗi tầng', de: 'Blocks the first hit each level' },
  { id: 'heal', i: '🍖', n: 'Bữa no', e: 'Hearty meal', d: 'Hồi đầy máu', de: 'Fully heal' }
];
const STYLES = [
  { id: 'classic', n: 'Cổ điển', e: 'Classic', d: 'Cân bằng mọi mặt', de: 'Well rounded', cost: 0, col: '#ff5a5a', hp: 0, ammo: 0 },
  { id: 'feather', n: 'Lông vũ', e: 'Feather', d: 'Rơi chậm, nhảy cao; -1 máu', de: 'Slow fall, high jump; -1 HP', cost: 400, col: '#7fd6ff', hp: -1, ammo: 0 },
  { id: 'tank', n: 'Bọc thép', e: 'Ironclad', d: '+2 máu; -2 đạn', de: '+2 HP; -2 ammo', cost: 700, col: '#9aa3b8', hp: 2, ammo: -2 },
  { id: 'miner', n: 'Thợ mỏ', e: 'Miner', d: '+50% ngọc; cửa hàng đắt hơn', de: '+50% gems; pricier shops', cost: 1000, col: '#ffd36a', hp: 0, ammo: 0 },
  { id: 'boom', n: 'Bộc phá', e: 'Demolisher', d: 'Giẫm luôn gây nổ; -1 máu', de: 'Every stomp explodes; -1 HP', cost: 1500, col: '#ff8a3d', hp: -1, ammo: 0 }
];
const sv = store('save', { bank: 0, styles: ['classic'], style: 'classic', best: 0, deepest: 0, runs: 0, kills: 0, guns: [], buys: 0, wins: 0 });
const D = sv.data;
const EN = {
  bat: { w: 14, h: 10, hp: 1, red: false, sc: 2 }, snail: { w: 16, h: 12, hp: 2, red: false, sc: 2 }, spiky: { w: 16, h: 12, hp: 2, red: true, sc: 3 },
  jelly: { w: 16, h: 16, hp: 2, red: false, sc: 3 }, frog: { w: 16, h: 12, hp: 2, red: false, sc: 3 }, eye: { w: 16, h: 16, hp: 3, red: true, sc: 4 },
  ghost: { w: 16, h: 16, hp: 3, red: true, sc: 4 }, turtle: { w: 20, h: 14, hp: 4, red: true, sc: 5 }
};

let mode = 'menu', R = null, L = null, tAll = 0, camY = 0;
// ---------- ván chơi ----------
function newRun(daily) {
  const st = STYLES.find((s) => s.id === D.style) || STYLES[0];
  R = { daily: !!daily, seed: daily ? (Hub.daily.seed >>> 0) : (Math.random() * 1e9) | 0, idx: 0, gems: 0, kills: 0, ups: {}, maxHp: Math.max(1, 4 + st.hp + (daily ? 0 : DF.d.life)), hp: Math.max(1, 4 + st.hp + (daily ? 0 : DF.d.life)), dk: daily ? 1 : DF.d.hp, ammoX: st.ammo, gun: 'std', style: st, gemAcc: 0, bestCombo: 0, t: 0 };
  D.runs++; sv.save();
  startLevel();
}
const up = (id) => (R.ups[id] || 0);
function startLevel() {
  const z = Math.floor(R.idx / PER_ZONE), l = R.idx % PER_ZONE, p = levelParams(z, l, R.seed), lv = generate(p);
  L = { z, l, lv, g: lv.g.slice(), H: lv.H, zn: ZN[z], en: [], bul: [], eb: [], gems: [], items: [], boss: null, bossOn: false, shopUsed: false, hurt: 0, t: 0, done: false, exitOpen: !p.boss, shield: up('armor') > 0, combo: 0, comboT: 0, drone: up('drone') ? { x: WW / 2, y: 40, cd: 0 } : null, blkHp: new Map(), state: 'play', stT: 0 };
  for (const e of lv.ents) {
    if (e.t === 'e') spawn(e.k, (e.x + 0.5) * TS, (e.y + 1) * TS);
    else if (e.t === 'gem') for (let i = 0; i < e.n; i++) L.gems.push({ x: (e.x + 0.5) * TS + rand(-8, 8), y: (e.y + 0.5) * TS + rand(-8, 8), vx: 0, vy: 0, v: 1, t: 0, still: true });
    else if (e.t === 'gun') L.items.push({ k: 'gun', gun: pick(Object.keys(GUNS).filter((k) => k !== R.gun)), x: (e.x + 0.5) * TS, y: (e.y + 0.5) * TS, t: 0 });
    else if (e.t === 'shop') L.shopAt = { x: e.x, y: e.y };
    else if (e.t === 'boss') L.bossAt = e;
    else if (e.t === 'exit') L.exit = { x: (e.x + 0.5) * TS, y: (e.y + 1) * TS };
  }
  const gun = GUNS[R.gun];
  L.P = { x: 2 * TS, y: 3 * TS - 14, w: 10, h: 14, vx: 0, vy: 0, onG: false, face: 1, ammo: gun.ammo + R.ammoX + up('ammo') * 2, cd: 0, inv: 1, rel: true, jumpT: 0, walk: 0, flash: 0, squash: 0 };
  camY = 0; mode = 'play'; U.hide(); pad.show(true); $('pauseBtn').hidden = false; F.clear();
  Hub.started();
  music.play({ id: 'z' + z, bpm: 118 + z * 8, root: ZN[z].mus, scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 5, 3, 4], [0, 3, 6, 4], [0, 1, 5, 4], [0, 6, 1, 5]][z], seed: 40 + z, lead: z % 2 ? 'square' : 'triangle', beat: 'k..s..k.k.s...s.', bass: 'x..x..x.x..x..x.', intensity: 0.85 });
  L.banner = 2.5;
}
const maxAmmo = () => Math.max(2, GUNS[R.gun].ammo + R.ammoX + up('ammo') * 2);
const at = (tx, ty) => (tx < 0 || tx >= COLS ? WALL : ty < 0 ? E : ty >= L.H ? WALL : L.g[ty * COLS + tx]);
const solid = (tx, ty) => { const v = at(tx, ty); return v === WALL || v === BLOCK || v === HARD; };
const oneway = (tx, ty) => at(tx, ty) === PLAT;
function spawn(k, x, y) { const d = EN[k], hk = (1 + Math.floor(R.idx / 3) * 0.35) * (R.dk || 1); const e = { k, x: x - d.w / 2, y: y - d.h, w: d.w, h: d.h, hp: d.hp * hk, red: d.red, sc: d.sc, vx: k === 'snail' || k === 'spiky' || k === 'turtle' ? (Math.random() < 0.5 ? -1 : 1) * 22 : 0, vy: 0, t: rand(0, 4), cd: rand(1, 3), hf: 0, awake: k !== 'bat', onG: false }; L.en.push(e); return e; }

// ---------- điều khiển ----------
function input() {
  const g = GP.poll()[0];
  let x = (K.held('KeyD', 'ArrowRight') ? 1 : 0) - (K.held('KeyA', 'ArrowLeft') ? 1 : 0);
  let j = K.held('Space', 'KeyK', 'KeyZ', 'KeyW', 'ArrowUp'), jh = K.hit('Space', 'KeyK', 'KeyZ', 'KeyW', 'ArrowUp');
  if (pad.isDown('l')) x = -1; if (pad.isDown('r')) x = 1; if (pad.isDown('j')) j = true; if (pad.tap('j')) jh = true;
  if (g) { if (g.x) x = Math.sign(g.x); if (g.a || g.x2) j = true; if (g.hit('a') || g.hit('x2')) jh = true; }
  if (window.__bot) { const o = window.__bot(L.P, L); if (o) ({ x, j, jh } = o); }
  return { x, j, jh };
}

// ---------- người chơi ----------
function updatePlayer(dt) {
  const P = L.P, inp = input(), st = R.style;
  P.inv = Math.max(0, P.inv - dt); P.cd -= dt; P.flash = Math.max(0, P.flash - dt); P.squash = Math.max(0, P.squash - dt * 5);
  P.vx = lerp(P.vx, inp.x * 98, 1 - Math.exp(-dt * (P.onG ? 20 : 12))); if (inp.x) P.face = inp.x;
  if (!inp.j) P.rel = true;
  if (inp.jh && (P.onG || P.coy > 0)) { P.vy = st.id === 'feather' ? -330 : -300; P.onG = false; P.coy = 0; P.rel = false; P.jumpT = 0.18; snd.jump(); F.smoke(P.x + 5, P.y + P.h, 'rgba(255,255,255,.3)', 4, 30, 4); }
  else if (inp.j && !P.onG && P.rel && P.cd <= 0 && P.ammo > 0) shoot(P);
  else if (inp.jh && !P.onG && P.ammo <= 0) snd.click();
  if (P.jumpT > 0) { P.jumpT -= dt; if (!inp.j && P.vy < -100) P.vy = -100; }
  const grav = 900, maxF = (st.id === 'feather' ? 250 : 330) * (up('float') ? 0.75 : 1);
  P.vy = Math.min(P.vy + grav * dt, maxF);
  const wasG = P.onG, vy0 = P.vy; const b = { x: P.x, y: P.y, w: P.w, h: P.h };
  moveBox(b, P.vx * dt, 0, TS, solid, oneway); moveBox(b, 0, P.vy * dt, TS, solid, oneway);
  P.x = b.x; P.y = b.y; P.coy = P.onG ? 0.08 : (P.coy || 0) - dt;
  if (b.hitD) { P.vy = 0; if (!P.onG) { land(P, vy0); } P.onG = true; } else P.onG = false;
  if (b.hitU) P.vy = 40;
  if (P.onG && Math.abs(P.vx) > 15) P.walk += dt * 12;
  // giẫm quái
  if (P.vy > 0 || vy0 > 0) for (const e of L.en) {
    if (e.dead || !(P.x + P.w > e.x + 1 && P.x < e.x + e.w - 1)) continue;
    const feet = P.y + P.h; if (feet < e.y - 2 || feet > e.y + Math.min(9, e.h * 0.6)) continue;
    if (e.red) continue;
    P.y = e.y - P.h; P.vy = -250; P.ammo = maxAmmo(); hitEnemy(e, 3, true); addCombo(); snd.tone(520, 0.1, { type: 'square', vol: 0.08, slide: 900 }); F.ring(P.x + 5, P.y + P.h, '#fff', 20, 0.25, 2);
    if (up('shock') || R.style.id === 'boom') shock(P.x + 5, P.y + P.h, R.style.id === 'boom' ? 46 : 34);
    break;
  }
  // thân quái & đạn
  for (const e of L.en) if (!e.dead && P.x < e.x + e.w - 2 && P.x + P.w > e.x + 2 && P.y < e.y + e.h - 2 && P.y + P.h > e.y + 3) hurt();
  if (L.boss && !L.boss.dead) bossTouch(P);
  // cửa hàng
  if (L.shopAt && !L.shopUsed && Math.abs((P.x + 5) - (L.shopAt.x + 0.5) * TS) < 22 && Math.abs((P.y + P.h) - (L.shopAt.y + 1) * TS) < 20) openShop();
  // vật phẩm
  for (const it of L.items) if (!it.got && Math.abs(it.x - (P.x + 5)) < 14 && Math.abs(it.y - (P.y + 7)) < 16) pickItem(it);
  // cổng xuống tầng sau
  if (L.exitOpen && L.exit && P.onG && Math.abs(P.x + 5 - L.exit.x) < 22 && P.y + P.h >= L.exit.y - 2) levelDone();
  if (L.exitOpen && !L.exit && L.boss && L.boss.dead && P.onG && P.y + P.h > (L.lv.floor - 1) * TS) levelDone();
  // vào phòng trùm
  if (L.bossAt && !L.bossOn && P.y > (L.bossAt.top + 2) * TS) startBoss();
}
function land(P, vy0) {
  if (vy0 > 150) { snd.land(); P.squash = 1; F.smoke(P.x + 5, P.y + P.h, 'rgba(255,255,255,.25)', 3, 25, 4); }
  if (P.ammo < maxAmmo()) { P.ammo = maxAmmo(); snd.tone(880, 0.05, { type: 'triangle', vol: 0.05 }); }
  endCombo();
}
function shoot(P) {
  const G = GUNS[R.gun], dk = 1 + up('dmg') * 0.35, cx = P.x + 5, cy = P.y + P.h + 2;
  P.ammo--; P.cd = G.rate; P.flash = 0.06;
  P.vy = Math.min(P.vy, 0) - G.recoil * 0.55; P.vy = Math.max(P.vy, -G.recoil * 1.25);
  const add = (o) => L.bul.push(Object.assign({ x: cx, y: cy, vx: 0, vy: 520, dmg: dk, life: 0.6, c: G.c, k: R.gun }, o));
  if (R.gun === 'std') { add({ x: cx + rand(-1.5, 1.5) }); snd.shot(1); }
  else if (R.gun === 'burst') { add({ x: cx + rand(-3, 3), dmg: 0.7 * dk, vy: 560 }); snd.shot(1.3); }
  else if (R.gun === 'shot') { for (let k = -2; k <= 2; k++) add({ vx: k * 70, vy: 440, life: 0.26, dmg: dk }); snd.boom(0.15); snd.shot(0.6); }
  else if (R.gun === 'pierce') { add({ dmg: 2.4 * dk, pierce: true, r: 4, vy: 600 }); snd.tone(300, 0.1, { type: 'sawtooth', vol: 0.07, slide: 120 }); }
  else if (R.gun === 'laser') { // tia tức thời xuống tới khối đặc
    let y = cy; const tx = Math.floor(cx / TS); while (y < cy + 300 && !solid(tx, Math.floor(y / TS))) y += 4;
    L.beam = { x: cx, y0: cy, y1: y, t: 0.12 };
    for (const e of L.en) if (!e.dead && cx > e.x - 3 && cx < e.x + e.w + 3 && e.y + e.h > cy && e.y < y) { hitEnemy(e, 2 * dk); }
    if (L.boss && !L.boss.dead) { const b = L.boss; if (cx > b.x && cx < b.x + b.w && b.y + b.h > cy && b.y < y) hitBoss(2 * dk); }
    const ty = Math.floor(y / TS); if (at(tx, ty) === BLOCK || at(tx, ty) === HARD) breakBlock(tx, ty, 2);
    snd.tone(1600, 0.1, { type: 'sawtooth', vol: 0.05, slide: 400, lp: 4000 });
  }
  F.add({ x: cx, y: cy, vx: rand(-30, 30), vy: 40, kind: 'smoke', c: 'rgba(255,240,200,.4)', r: 3, life: 0.25 });
}
function hurt(force) {
  const P = L.P; if (P.inv > 0 && !force) return;
  if (L.shield) { L.shield = false; P.inv = 1; snd.hit(); F.ring(P.x + 5, P.y + 7, '#7fd6ff', 26, 0.4, 3); return; }
  R.hp--; L.hurt++; P.inv = 1.6; P.vy = -180; snd.hurt(); F.shake(5, 0.25); F.flash('#ff2a4a', 0.1); Hub.vibrate(40); endCombo(true);
  if (R.hp <= 0) { L.state = 'dead'; L.stT = 1.6; snd.lose(); music.stop(); F.burst(P.x + 5, P.y + 7, [R.style.col, '#fff'], 30, 200); }
}
function addCombo() { L.combo++; L.comboT = 1; if (L.combo > R.bestCombo) R.bestCombo = L.combo; if (L.combo >= 15) Hub.unlock('combo15'); if (L.combo >= 8 && L.combo % 8 === 0) { L.P.ammo++; } }
function endCombo(lost) {
  const c = L.combo; L.combo = 0; if (c < 4 || lost) return;
  const g = Math.round(c * c * 0.6 * (up('combo') ? 2 : 1)); addGems(g);
  F.text(L.P.x + 5, L.P.y - 16, 'COMBO ' + c + ' +' + g + '💎', '#ffde59', 13, 1.2); snd.win();
}
function addGems(n) {
  n = Math.round(n * (R.style.id === 'miner' ? 1.5 : 1)); R.gems += n; R.gemAcc += n;
  if (up('gemhp')) while (R.gemAcc >= 150) { R.gemAcc -= 150; if (R.hp < R.maxHp) { R.hp++; F.text(L.P.x + 5, L.P.y - 26, '+❤', '#ff6b7a', 13); } }
  else R.gemAcc = 0;
  if (R.gems >= 500) Hub.unlock('rich');
}
function shock(x, y, r) { F.ring(x, y, '#ffd36a', r, 0.3, 3); F.shake(3, 0.12); for (const e of L.en) if (!e.dead && Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) < r) hitEnemy(e, 2); if (L.boss && !L.boss.dead && Math.hypot(L.boss.x + L.boss.w / 2 - x, L.boss.y + L.boss.h / 2 - y) < r + L.boss.w / 2) hitBoss(2); for (let ty = Math.floor((y - r) / TS); ty <= Math.floor((y + r) / TS); ty++) for (let tx = Math.floor((x - r) / TS); tx <= Math.floor((x + r) / TS); tx++) if (at(tx, ty) === BLOCK) breakBlock(tx, ty, 9); }
function hitEnemy(e, dmg, stomp) {
  e.hp -= dmg; e.hf = 0.08;
  if (e.hp <= 0 && !e.dead) {
    e.dead = true; R.kills++; D.kills++; if (D.kills >= 500) Hub.unlock('kills500');
    F.burst(e.x + e.w / 2, e.y + e.h / 2, [e.red ? '#ff5a5a' : L.zn.acc, '#fff'], 12, 150, { g: 200 }); snd.hit();
    for (let i = 0; i < e.sc; i++) L.gems.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, vx: rand(-90, 90), vy: rand(-160, -40), v: 1, t: 0 });
    if (!stomp && !L.P.onG) addCombo();
  }
}
function breakBlock(tx, ty, dmg) {
  const k = ty * COLS + tx, v = at(tx, ty); if (v !== BLOCK && v !== HARD) return false;
  const hp = (L.blkHp.get(k) ?? (v === HARD ? 3 : 1)) - dmg; L.blkHp.set(k, hp);
  if (hp > 0) { F.burst((tx + 0.5) * TS, (ty + 0.5) * TS, L.zn.blk, 3, 60, { kind: 'sq', r: 2, life: 0.3 }); snd.tone(240, 0.04, { type: 'square', vol: 0.04 }); return true; }
  L.g[k] = E; F.burst((tx + 0.5) * TS, (ty + 0.5) * TS, [L.zn.blk, shade(L.zn.blk, 0.3)], 8, 120, { kind: 'sq', r: 2.5 }); snd.noise(0.08, { vol: 0.1, freq: 900 });
  if (v === HARD) for (let i = 0; i < 6; i++) L.gems.push({ x: (tx + 0.5) * TS, y: (ty + 0.5) * TS, vx: rand(-80, 80), vy: rand(-150, -50), v: 1, t: 0 });
  return true;
}
function pickItem(it) {
  it.got = true;
  if (it.k === 'gun') { const same = it.gun === R.gun; R.gun = it.gun; L.P.ammo = maxAmmo(); if (same) R.ammoX++; else { R.maxHp += 0; } if (!D.guns.includes(it.gun)) { D.guns.push(it.gun); sv.save(); if (D.guns.length >= 4) Hub.unlock('guns'); } snd.power(); F.text(it.x, it.y - 14, T(GUNS[it.gun].n, GUNS[it.gun].e), GUNS[it.gun].c, 13); }
  else if (it.k === 'hp') { R.hp = Math.min(R.maxHp, R.hp + 1); snd.coin(); }
}

// ---------- kẻ địch ----------
function updateEnemy(e, dt) {
  const P = L.P, dx = P.x + 5 - (e.x + e.w / 2), dy = P.y + 7 - (e.y + e.h / 2), d = Math.hypot(dx, dy);
  e.t += dt; e.hf = Math.max(0, e.hf - dt); e.cd -= dt;
  if (Math.abs(e.y - camY - S.H / 2) > S.H) return; // ngoài màn: đứng yên
  const walker = (sp) => {
    e.vy = Math.min(e.vy + 900 * dt, 300);
    const nx = e.vx > 0 ? e.x + e.w + 1 : e.x - 1, fy = Math.floor((e.y + e.h + 2) / TS), tx = Math.floor(nx / TS);
    if (e.onG && ((!solid(tx, fy) && !oneway(tx, fy)) || solid(tx, Math.floor((e.y + e.h / 2) / TS)))) e.vx = -e.vx;
    const b = { x: e.x, y: e.y, w: e.w, h: e.h }; moveBox(b, Math.sign(e.vx) * sp * dt, 0, TS, solid, oneway); moveBox(b, 0, e.vy * dt, TS, solid, oneway); e.x = b.x; e.y = b.y; e.onG = b.hitD; if (b.hitD) e.vy = 0; if (b.hitL || b.hitR) e.vx = -e.vx;
  };
  if (e.k === 'bat') { if (!e.awake && d < 130) e.awake = true; if (e.awake) { e.vx = lerp(e.vx, dx / (d || 1) * 70, dt * 2); e.vy = lerp(e.vy, dy / (d || 1) * 70 + Math.sin(e.t * 8) * 30, dt * 2); e.x += e.vx * dt; e.y += e.vy * dt; } }
  else if (e.k === 'snail' || e.k === 'spiky') walker(22);
  else if (e.k === 'turtle') walker(34);
  else if (e.k === 'jelly') { e.y += Math.sin(e.t * 2) * 12 * dt - (dy < 0 ? 14 : -6) * dt; e.x += Math.sin(e.t * 0.9) * 14 * dt; }
  else if (e.k === 'frog') { e.vy = Math.min(e.vy + 900 * dt, 300); if (e.onG && e.cd <= 0 && d < 160) { e.cd = rand(1.2, 2); e.vy = -280; e.vx = Math.sign(dx) * 60; } const b = { x: e.x, y: e.y, w: e.w, h: e.h }; moveBox(b, e.onG ? 0 : e.vx * dt, 0, TS, solid, oneway); moveBox(b, 0, e.vy * dt, TS, solid, oneway); e.x = b.x; e.y = b.y; e.onG = b.hitD; if (b.hitD) e.vy = 0; }
  else if (e.k === 'eye') { e.x += Math.sin(e.t) * 16 * dt; e.y += Math.cos(e.t * 1.3) * 10 * dt; if (e.cd <= 0 && d < 200) { e.cd = 2.4; const a = Math.atan2(dy, dx); L.eb.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85, r: 4, life: 4 }); snd.tone(300, 0.1, { type: 'triangle', vol: 0.05 }); } }
  else if (e.k === 'ghost') { if (d < 180) { e.x += dx / d * 26 * dt; e.y += dy / d * 26 * dt; } e.vis = 0.4 + Math.sin(e.t * 3) * 0.25; }
}

// ---------- trùm ----------
const BOSSES = [
  { n: 'Sâu Đá Khổng Lồ', e: 'Giant Rock Worm', hp: 46 },
  { n: 'Vua Sứa', e: 'Jelly King', hp: 60 },
  { n: 'Cột Đầu Lâu', e: 'Skull Totem', hp: 75 },
  { n: 'Mắt Vực Thẳm', e: 'Abyss Eye', hp: 95 }
];
function startBoss() {
  L.bossOn = true; const z = L.z, top = L.bossAt.top, fy = L.lv.floor;
  for (let x = 1; x < COLS - 1; x++) if (!solid(x, top - 1)) L.g[(top - 1) * COLS + x] = WALL;
  const def = BOSSES[z], hp = def.hp * (1 + (R.daily ? 0 : 0));
  const b = { z, def, hp, max: hp, x: WW / 2 - 24, y: (fy - 3) * TS, w: 48, h: 48, t: 0, cd: 2, st: 0, hf: 0, vx: 60, vy: 0, top: top * TS, fl: fy * TS };
  if (z === 0) { b.st = 'under'; b.y = b.fl + 10; b.w = 30; b.h = 30; b.seg = []; }
  if (z === 1) { b.w = b.h = 64; b.y = b.top + 60; b.vy = 0; b.split = 3; }
  if (z === 2) { b.w = 34; b.h = 90; b.y = b.fl - 90; b.parts = 3; }
  if (z === 3) { b.w = b.h = 56; b.y = b.fl - 160; b.vx = 70; }
  L.boss = b; L.bannerB = 2.2;
  snd.tone(110, 0.6, { type: 'sawtooth', vol: 0.12 }); F.shake(6, 0.4);
  music.play({ id: 'boss' + z, bpm: 156, root: 73.4, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 5, 4], seed: 500 + z, lead: 'sawtooth', beat: 'k.k.s.k.k.k.s.ks', bass: 'xxx.xxx.xxx.xoxo', intensity: 1 });
}
function ebul(x, y, a, sp, r = 4, g = 0) { L.eb.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, life: 5, g }); }
function updateBoss(dt) {
  const b = L.boss, P = L.P; b.t += dt; b.cd -= dt; b.hf = Math.max(0, b.hf - dt);
  if (L.bannerB > 0) { L.bannerB -= dt; return; }
  if (b.dead) { b.dieT -= dt; if (Math.random() < dt * 12) { F.burst(b.x + rand(0, b.w), b.y + rand(0, b.h), ['#fff', L.zn.acc, '#ffd36a'], 10, 160); snd.boom(0.3); } if (b.dieT <= 0 && !L.exitOpen) { L.exitOpen = true; L.exit = { x: WW / 2, y: b.fl }; music.play({ id: 'z' + L.z, bpm: 118, root: L.zn.mus, scale: [0, 2, 4, 7, 9], prog: [0, 3, 4, 3], seed: 2, lead: 'triangle', intensity: 0.6 }); } return; }
  const px = P.x + 5, py = P.y + 7, rage = b.hp < b.max / 2;
  if (b.z === 0) {
    if (b.st === 'under') { b.armor = true; if (b.cd <= 0) { b.st = 'warn'; b.ex = clamp(px, 40, WW - 40); b.cd = rage ? 0.6 : 0.9; } }
    else if (b.st === 'warn') { if (Math.random() < 0.5) F.add({ x: b.ex + rand(-14, 14), y: b.fl, vx: rand(-30, 30), vy: -rand(60, 140), g: 500, c: L.zn.blk, kind: 'sq', r: 2, life: 0.4 }); if (b.cd <= 0) { b.st = 'up'; b.armor = false; b.x = b.ex - b.w / 2; b.y = b.fl; b.vy = -rand(430, 520); b.vx = (WW / 2 - b.ex) * 0.5; F.shake(5, 0.2); snd.boom(0.4); for (let k = 0; k < (rage ? 6 : 4); k++) ebul(b.ex, b.fl - 4, -Math.PI / 2 + (k - (rage ? 2.5 : 1.5)) * 0.35, 210, 5, 300); } }
    else { b.vy += 520 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > b.fl + 6 && b.vy > 0) { b.st = 'under'; b.cd = rage ? 0.8 : 1.4; F.burst(b.x + b.w / 2, b.fl, [L.zn.blk], 12, 160, { kind: 'sq' }); } }
    b.seg.unshift([b.x + b.w / 2, b.y + b.h / 2]); if (b.seg.length > 36) b.seg.pop();
  } else if (b.z === 1) {
    b.vy += 600 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < TS) { b.x = TS; b.vx = Math.abs(b.vx); } if (b.x + b.w > WW - TS) { b.x = WW - TS - b.w; b.vx = -Math.abs(b.vx); }
    if (b.y + b.h > b.fl) { b.y = b.fl - b.h; b.vy = -rand(360, 470); b.vx = Math.sign(px - b.x - b.w / 2) * rand(50, 90) * (rage ? 1.4 : 1); F.shake(3, 0.15); snd.land(); for (let k = 0; k < (rage ? 8 : 5); k++) ebul(b.x + b.w / 2, b.y + b.h - 4, -Math.PI * (k + 0.5) / (rage ? 8 : 5), 140, 4, 200); }
    if (b.hp < b.max * (b.split / 4) && b.split > 0) { b.split--; for (const s of [-1, 1]) spawn('jelly', b.x + b.w / 2 + s * 30, b.y + 10); }
  } else if (b.z === 2) {
    b.x += b.vx * (rage ? 1.5 : 1) * dt; if (b.x < TS + 4 || b.x + b.w > WW - TS - 4) b.vx = -b.vx;
    const parts = Math.ceil(b.hp / (b.max / 3)); b.h = parts * 30; b.y = b.fl - b.h;
    if (b.cd <= 0) { b.cd = rage ? 1.1 : 1.6; const n = rage ? 7 : 5; for (let k = 0; k < n; k++) ebul(b.x + b.w / 2, b.y + 8, -Math.PI / 2 + (k - (n - 1) / 2) * 0.28, 150, 4, 120); snd.tone(200, 0.15, { type: 'square', vol: 0.07 }); }
    if (Math.random() < dt * 0.4) spawn('bat', rand(40, WW - 40), b.top + 40);
  } else {
    b.x += b.vx * dt; if (b.x < TS || b.x + b.w > WW - TS) b.vx = -b.vx; b.y = b.fl - b.h - 70 + Math.sin(b.t * 1.1) * 60;
    if (b.cd <= 0) { b.cd = rage ? 1.2 : 1.8; const n = rage ? 14 : 10; for (let k = 0; k < n; k++) ebul(b.x + b.w / 2, b.y + b.h / 2, (k / n) * TAU + b.t, 100, 4); snd.tone(160, 0.2, { type: 'sawtooth', vol: 0.06 }); }
    if (rage && Math.random() < dt * 0.6) { const a = Math.atan2(py - b.y - b.h / 2, px - b.x - b.w / 2); ebul(b.x + b.w / 2, b.y + b.h / 2, a, 190, 6); }
  }
}
function bossTouch(P) { const b = L.boss; if (b.armor || b.dead || L.bannerB > 0) return; if (P.x < b.x + b.w - 3 && P.x + P.w > b.x + 3 && P.y < b.y + b.h - 3 && P.y + P.h > b.y + 3) { if (b.z === 1 && P.vy > 0 && P.y + P.h < b.y + 20) { P.vy = -330; P.ammo = maxAmmo(); hitBoss(4); addCombo(); snd.tone(420, 0.12, { type: 'square', vol: 0.08, slide: 800 }); } else if (b.z === 2 && P.vy > 0 && P.y + P.h < b.y + 14) { P.vy = -300; P.ammo = maxAmmo(); hitBoss(3); } else hurt(); } }
function hitBoss(dmg) { const b = L.boss; if (!b || b.dead || b.armor) return; b.hp -= dmg; b.hf = 0.06; if (b.hp <= 0) { b.dead = true; b.dieT = 2; snd.boom(1.4); F.shake(10, 0.6); F.flash('#fff', 0.25); L.eb.length = 0; for (const e of L.en) e.dead = true; addGems(60 + L.z * 40); for (let i = 0; i < 20; i++) L.gems.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vx: rand(-140, 140), vy: rand(-260, -60), v: 2, t: 0 }); if (L.z === 0) Hub.unlock('z1'); } }

// ---------- vòng lặp ----------
function update(dt) {
  tAll += dt; F.update(dt);
  if (mode !== 'play' || !L) { K.end(); pad.end(); return; }
  if (L.state !== 'play') { L.stT -= dt; if (L.stT <= 0) { if (L.state === 'dead') showOver(false); } K.end(); pad.end(); return; }
  L.t += dt; R.t += dt; if (L.banner > 0) L.banner -= dt;
  updatePlayer(dt);
  for (const e of L.en) if (!e.dead) updateEnemy(e, dt);
  L.en = L.en.filter((e) => !e.dead);
  if (L.boss) updateBoss(dt);
  // đạn
  for (const b of L.bul) {
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const tx = Math.floor(b.x / TS), ty = Math.floor(b.y / TS);
    if (solid(tx, ty)) { if (!breakBlock(tx, ty, b.dmg)) F.burst(b.x, b.y, b.c, 3, 60, { life: 0.15, g: 0 }); if (!(b.pierce && at(tx, ty) === E)) b.life = 0; continue; }
    for (const e of L.en) if (!e.dead && b.life > 0 && b.x > e.x - 2 && b.x < e.x + e.w + 2 && b.y > e.y && b.y < e.y + e.h + 4) { hitEnemy(e, b.dmg); if (!b.pierce) b.life = 0; else b.dmg *= 0.8; F.burst(b.x, b.y, '#fff', 3, 80, { life: 0.15, g: 0 }); }
    const B = L.boss; if (B && !B.dead && b.life > 0 && b.x > B.x && b.x < B.x + B.w && b.y > B.y && b.y < B.y + B.h) { if (B.armor) b.life = 0; else { hitBoss(b.dmg); b.life = 0; F.burst(b.x, b.y, '#fff', 3, 80, { life: 0.15, g: 0 }); } }
  }
  L.bul = L.bul.filter((b) => b.life > 0);
  const P = L.P;
  for (const b of L.eb) { b.life -= dt; b.vy += (b.g || 0) * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (solid(Math.floor(b.x / TS), Math.floor(b.y / TS))) b.life = 0; if (b.life > 0 && Math.abs(b.x - P.x - 5) < b.r + 4 && Math.abs(b.y - P.y - 7) < b.r + 6) { b.life = 0; hurt(); } }
  L.eb = L.eb.filter((b) => b.life > 0);
  if (L.beam) { L.beam.t -= dt; if (L.beam.t <= 0) L.beam = null; }
  // drone
  if (L.drone) { const d = L.drone; d.x = lerp(d.x, P.x + 5 + Math.sin(tAll * 2) * 22, dt * 4); d.y = lerp(d.y, P.y - 16, dt * 4); d.cd -= dt; if (d.cd <= 0) { const t = L.en.find((e) => e.y > d.y && e.y < d.y + 180 && Math.abs(e.x + e.w / 2 - d.x) < 90); if (t) { d.cd = 0.7; const a = Math.atan2(t.y + t.h / 2 - d.y, t.x + t.w / 2 - d.x); L.bul.push({ x: d.x, y: d.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, dmg: 0.6, life: 0.6, c: '#9ff5ff', k: 'd' }); snd.tone(1200, 0.04, { type: 'square', vol: 0.03 }); } } }
  // ngọc
  for (const gm of L.gems) {
    gm.t += dt; const dx = P.x + 5 - gm.x, dy = P.y + 7 - gm.y, d = Math.hypot(dx, dy);
    const mag = up('magnet') ? 110 : 34;
    if (d < mag && gm.t > 0.25) { gm.vx = lerp(gm.vx, dx / d * 320, dt * 10); gm.vy = lerp(gm.vy, dy / d * 320, dt * 10); gm.still = false; }
    else if (!gm.still) { gm.vy = Math.min(gm.vy + 500 * dt, 260); gm.vx *= 1 - dt * 2; }
    if (!gm.still) { const nx = gm.x + gm.vx * dt, ny = gm.y + gm.vy * dt; if (solid(Math.floor(nx / TS), Math.floor(gm.y / TS))) gm.vx *= -0.4; else gm.x = nx; if (solid(Math.floor(gm.x / TS), Math.floor(ny / TS)) || (gm.vy > 0 && oneway(Math.floor(gm.x / TS), Math.floor(ny / TS)))) gm.vy *= -0.3; else gm.y = ny; }
    if (d < 10) { gm.got = true; addGems(gm.v); if (Math.random() < 0.5) snd.tone(1500 + Math.random() * 400, 0.04, { type: 'square', vol: 0.03 }); }
  }
  L.gems = L.gems.filter((g) => !g.got && g.t < 30);
  if (L.comboT > 0) L.comboT -= dt;
  // camera: người chơi ở 38% màn
  const ty = clamp(P.y - S.H * 0.38, 0, L.H * TS - S.H);
  camY = lerp(camY, ty, 1 - Math.exp(-dt * 8));
  if (P.y > L.H * TS) hurt(true);
  K.end(); pad.end();
}
function levelDone() {
  if (L.done) return; L.done = true; snd.win();
  if (L.hurt === 0) Hub.unlock('nohit');
  const deep = R.idx + 1; if (deep > D.deepest) D.deepest = deep; sv.save();
  R.idx++;
  if (R.idx >= ZONES * PER_ZONE) { D.wins++; sv.save(); Hub.unlock('win'); showOver(true); return; }
  showPick();
}

// ---------- vẽ ----------
function render() {
  S.begin();
  const W = S.W, H = S.H;
  if (!L) { drawMenuBg(); return; }
  const zn = L.zn, ox = Math.round((W - WW) / 2);
  const g0 = ctx.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, zn.bg[0]); g0.addColorStop(1, zn.bg[1]); ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
  const [shx, shy] = F.offset();
  // vách đá ngoài giếng (thị sai)
  ctx.fillStyle = shade(zn.wall2, -0.45);
  for (let k = -1; k < H / 40 + 2; k++) { const yy = k * 40 - ((camY * 0.5) % 40), s = Math.floor((camY * 0.5) / 40) + k; const w1 = 18 + ((s * 37) % 30), w2 = 18 + ((s * 53) % 30); ctx.fillRect(ox - w1 - 6, yy, w1, 38); ctx.fillRect(ox + WW + 6, yy, w2, 38); }
  ctx.save(); ctx.translate(ox + shx, -Math.round(camY * S.k * S.dpr) / (S.k * S.dpr) + shy);
  // tường nền trong giếng
  const y0 = Math.floor(camY / TS) - 1, y1 = Math.ceil((camY + H) / TS) + 1;
  ctx.fillStyle = shade(zn.bg[0], 0.06);
  for (let ty = y0; ty <= y1; ty++) for (let tx = 1; tx < COLS - 1; tx++) if ((tx * 7 + ty * 13) % 5 === 0) ctx.fillRect(tx * TS + 4, ty * TS + 6, 10, 6);
  // ô
  for (let ty = Math.max(0, y0); ty <= Math.min(L.H - 1, y1); ty++) for (let tx = 0; tx < COLS; tx++) {
    const v = at(tx, ty); if (v === E) continue; const X = tx * TS, Y = ty * TS;
    if (v === WALL) {
      ctx.fillStyle = (tx + ty) % 2 ? zn.wall : zn.wall2; ctx.fillRect(X, Y, TS + 0.5, TS + 0.5);
      if (!solid(tx, ty - 1)) { ctx.fillStyle = zn.lit; ctx.fillRect(X, Y, TS + 0.5, 3); ctx.fillStyle = shade(zn.lit, -0.3); ctx.fillRect(X, Y + 3, TS + 0.5, 2); if (L.z === 0 && (tx + ty) % 3 === 0) { ctx.fillStyle = zn.lit; ctx.fillRect(X + 6, Y + 5, 2, 4 + (tx % 3)); } }
      if (!solid(tx, ty + 1)) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(X, Y + TS - 3, TS, 3); if (L.z === 1 && tx % 2) { ctx.fillStyle = zn.lit; ctx.beginPath(); ctx.moveTo(X + 6, Y + TS); ctx.lineTo(X + 9, Y + TS + 7); ctx.lineTo(X + 12, Y + TS); ctx.fill(); } }
      if (!solid(tx - 1, ty) && tx > 0) { ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(X, Y, 2, TS); }
      if (!solid(tx + 1, ty) && tx < COLS - 1) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(X + TS - 2, Y, 2, TS); }
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(X + ((tx * 5 + ty * 3) % 12) + 2, Y + ((tx * 3 + ty * 7) % 12) + 5, 4, 3);
    } else if (v === BLOCK || v === HARD) {
      const hard = v === HARD; ctx.fillStyle = hard ? shade(zn.blk, -0.15) : zn.blk; ctx.fillRect(X + 1, Y + 1, TS - 2, TS - 2);
      ctx.fillStyle = shade(zn.blk, 0.3); ctx.fillRect(X + 1, Y + 1, TS - 2, 3); ctx.fillStyle = shade(zn.blk, -0.35); ctx.fillRect(X + 1, Y + TS - 4, TS - 2, 3);
      if (hard) { ctx.fillStyle = '#ff5a7a'; ctx.beginPath(); ctx.moveTo(X + 10, Y + 5); ctx.lineTo(X + 14, Y + 10); ctx.lineTo(X + 10, Y + 15); ctx.lineTo(X + 6, Y + 10); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(X + 8, Y + 8, 2, 2); }
      const hp = L.blkHp.get(ty * COLS + tx); if (hp != null && hp > 0) { ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X + 4, Y + 4); ctx.lineTo(X + 10, Y + 11); ctx.lineTo(X + 15, Y + 8); ctx.stroke(); }
    } else if (v === PLAT) { ctx.fillStyle = shade(zn.wall, 0.15); ctx.fillRect(X, Y, TS + 0.5, 5); ctx.fillStyle = zn.lit; ctx.fillRect(X, Y, TS + 0.5, 1.5); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(X + 3, Y + 5, 2, 4); ctx.fillRect(X + 15, Y + 5, 2, 4); }
  }
  // cửa hàng
  if (L.shopAt) { const x = (L.shopAt.x + 0.5) * TS, y = (L.shopAt.y + 1) * TS; glow(ctx, x, y - 26, 40, L.shopUsed ? 'rgba(120,120,140,.2)' : 'rgba(255,211,106,.45)'); ctx.fillStyle = L.shopUsed ? '#333' : '#2a1f10'; rr(ctx, x - 12, y - 48, 24, 48, [12, 12, 0, 0]); ctx.fill(); ctx.strokeStyle = L.shopUsed ? '#555' : '#ffd36a'; ctx.lineWidth = 2; ctx.stroke(); txt(ctx, L.shopUsed ? '×' : '🛒', x, y - 24, { size: 12 }); if (!L.shopUsed) txt(ctx, T('CỬA HÀNG', 'SHOP'), x + (L.shopAt.x ? -30 : 30), y - 58, { size: 8, color: '#ffd36a', stroke: 'rgba(0,0,0,.6)', sw: 2 }); }
  // cổng
  if (L.exit && L.exitOpen) { const x = L.exit.x, y = L.exit.y; glow(ctx, x, y - 6, 50, 'rgba(160,255,220,.5)'); ctx.strokeStyle = '#9ff5e0'; ctx.lineWidth = 2; for (let k = 0; k < 3; k++) { const r = 10 + ((tAll * 20 + k * 8) % 24); ctx.globalAlpha = 1 - r / 34; ctx.beginPath(); ctx.ellipse(x, y - 4, r * 1.3, r * 0.4, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; txt(ctx, '▼', x, y - 22 + Math.sin(tAll * 5) * 3, { size: 12, color: '#9ff5e0' }); }
  // vật phẩm
  for (const it of L.items) if (!it.got && it.k === 'gun') { const y = it.y + Math.sin(tAll * 3 + it.x) * 3; glow(ctx, it.x, y, 26, GUNS[it.gun].c + '88'); ctx.strokeStyle = GUNS[it.gun].c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(it.x, y, 11, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill(); drawBoot(ctx, it.x, y + 2, GUNS[it.gun].c, 0.8); }
  // ngọc
  for (const gm of L.gems) { const s = gm.v > 1 ? 5 : 3.5, tw = Math.sin(tAll * 8 + gm.x) * 0.5 + 0.5; ctx.fillStyle = gm.v > 1 ? '#ffde59' : '#ff4f6a'; ctx.beginPath(); ctx.moveTo(gm.x, gm.y - s); ctx.lineTo(gm.x + s * 0.8, gm.y); ctx.lineTo(gm.x, gm.y + s); ctx.lineTo(gm.x - s * 0.8, gm.y); ctx.fill(); ctx.fillStyle = `rgba(255,255,255,${0.4 + tw * 0.5})`; ctx.fillRect(gm.x - 1, gm.y - s * 0.6, 1.5, 1.5); }
  for (const e of L.en) drawEnemy(e);
  if (L.boss) drawBoss(L.boss);
  drawPlayer(L.P);
  if (L.drone) { const d = L.drone; glow(ctx, d.x, d.y, 12, 'rgba(159,245,255,.5)'); ctx.fillStyle = '#9ff5ff'; ctx.beginPath(); ctx.arc(d.x, d.y, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#123'; ctx.fillRect(d.x - 1, d.y - 1, 2, 2); }
  ctx.globalCompositeOperation = 'lighter';
  for (const b of L.bul) { ctx.strokeStyle = b.c; ctx.lineWidth = b.r || 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02); ctx.stroke(); }
  if (L.beam) { ctx.strokeStyle = 'rgba(127,214,255,.7)'; ctx.lineWidth = 7 * L.beam.t / 0.12; ctx.beginPath(); ctx.moveTo(L.beam.x, L.beam.y0); ctx.lineTo(L.beam.x, L.beam.y1); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  for (const b of L.eb) { glow(ctx, b.x, b.y, b.r * 3, 'rgba(255,80,110,.6)'); }
  ctx.globalCompositeOperation = 'source-over';
  for (const b of L.eb) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.6, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ff4f6a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke(); }
  F.draw(ctx);
  ctx.restore();
  // viền tối cạnh màn
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  drawHud(W, H, ox);
  F.drawFlash(ctx, W, H);
}
function drawBoot(g, x, y, c, s = 1) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#2b2e38'; g.fillRect(-5, -6, 6, 8); g.fillRect(-5, 1, 10, 4); g.fillStyle = c; g.fillRect(-1, 5, 4, 3); g.restore(); }
function drawPlayer(P) {
  if (L.state === 'dead') return;
  if (P.inv > 0 && Math.floor(tAll * 16) % 2) return;
  const x = P.x + 5, y = P.y + P.h, sq = P.squash, col = R.style.col;
  ctx.save(); ctx.translate(x, y); ctx.scale(1 + sq * 0.25, 1 - sq * 0.2);
  if (L.shield) { ctx.strokeStyle = 'rgba(127,214,255,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -8, 12, 0, TAU); ctx.stroke(); }
  const leg = P.onG ? Math.sin(P.walk) * 2.5 : 1.5;
  // giày súng
  ctx.fillStyle = '#2b2e38'; ctx.fillRect(-5 + leg * 0.4, -4, 4, 4); ctx.fillRect(1 - leg * 0.4, -4, 4, 4);
  ctx.fillStyle = GUNS[R.gun].c; ctx.fillRect(-4 + leg * 0.4, -1, 2, 2); ctx.fillRect(2 - leg * 0.4, -1, 2, 2);
  // thân áo choàng
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-4, -12); ctx.lineTo(4, -12); ctx.lineTo(6, -4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(col, -0.3); ctx.fillRect(-6, -5, 12, 1.5);
  // đầu + mũ trùm
  ctx.fillStyle = '#f0d0b0'; ctx.beginPath(); ctx.arc(P.face * 0.6, -15, 4, 0, TAU); ctx.fill();
  ctx.fillStyle = shade(col, -0.15); ctx.beginPath(); ctx.arc(0, -15.5, 4.8, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); ctx.beginPath(); ctx.moveTo(-P.face * 3, -18); ctx.lineTo(-P.face * 8, -14 + Math.sin(tAll * 10) * 1.5); ctx.lineTo(-P.face * 3, -13); ctx.fill();
  ctx.fillStyle = '#111'; ctx.fillRect(P.face * 2 - 0.5, -16, 1.5, 2);
  ctx.restore();
  if (P.flash > 0) { glow(ctx, x, y + 6, 14, 'rgba(255,240,160,.9)'); ctx.fillStyle = '#fff6c0'; ctx.beginPath(); ctx.moveTo(x - 4, y + 1); ctx.lineTo(x, y + 12); ctx.lineTo(x + 4, y + 1); ctx.fill(); }
}
function drawEnemy(e) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2, t = e.t, red = e.red;
  ctx.save(); if (e.hf > 0) ctx.filter = 'brightness(3)'; if (e.k === 'ghost') ctx.globalAlpha = e.vis || 0.6;
  if (red) glow(ctx, cx, cy, e.w, 'rgba(255,60,80,.35)');
  if (e.k === 'bat') { const f = Math.sin(t * (e.awake ? 22 : 3)) * 5; ctx.fillStyle = '#3a2a4a'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 9, cy - 3 + f); ctx.lineTo(cx - 5, cy + 2); ctx.lineTo(cx, cy + 4); ctx.lineTo(cx + 5, cy + 2); ctx.lineTo(cx + 9, cy - 3 + f); ctx.fill(); ctx.beginPath(); ctx.arc(cx, cy, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffde59'; ctx.fillRect(cx - 2.5, cy - 1, 1.5, 1.5); ctx.fillRect(cx + 1, cy - 1, 1.5, 1.5); }
  else if (e.k === 'snail' || e.k === 'spiky') { const s = Math.sign(e.vx) || 1; ctx.fillStyle = red ? '#c8303f' : '#e8c06a'; ctx.beginPath(); ctx.arc(cx - s * 2, cy + 1, 6.5, 0, TAU); ctx.fill(); ctx.strokeStyle = red ? '#ff8a9a' : '#a8803a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx - s * 2, cy + 1, 3.5, 0, 5); ctx.stroke(); if (red) { ctx.fillStyle = '#ffd0d6'; for (let k = 0; k < 5; k++) { const a = -Math.PI + k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(cx - s * 2 + Math.cos(a) * 6, cy + 1 + Math.sin(a) * 6); ctx.lineTo(cx - s * 2 + Math.cos(a) * 10, cy + 1 + Math.sin(a) * 10); ctx.lineTo(cx - s * 2 + Math.cos(a + 0.3) * 6, cy + 1 + Math.sin(a + 0.3) * 6); ctx.fill(); } } ctx.fillStyle = red ? '#7a1a2a' : '#8adf8a'; ctx.fillRect(cx - 8, e.y + e.h - 3, 16, 3); ctx.fillRect(cx + s * 5, e.y + e.h - 7, 3, 5); }
  else if (e.k === 'turtle') { ctx.fillStyle = '#b02a3a'; ctx.beginPath(); ctx.ellipse(cx, cy + 1, 10, 7, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#ffb0b8'; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(cx + k * 5 - 2, cy - 3); ctx.lineTo(cx + k * 5, cy - 9); ctx.lineTo(cx + k * 5 + 2, cy - 3); ctx.fill(); } ctx.fillStyle = '#5a1a20'; ctx.fillRect(cx - 9, cy + 1, 18, 4); ctx.fillStyle = '#e8c06a'; ctx.fillRect(cx + Math.sign(e.vx || 1) * 9 - 2, cy - 2, 4, 4); }
  else if (e.k === 'jelly') { const s = Math.sin(t * 4) * 1.5; ctx.fillStyle = 'rgba(160,230,255,.85)'; ctx.beginPath(); ctx.ellipse(cx, cy - 2, 8 + s * 0.3, 7 - s * 0.3, 0, Math.PI, 0); ctx.fill(); ctx.strokeStyle = 'rgba(160,230,255,.7)'; ctx.lineWidth = 1.5; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(cx + k * 4, cy - 2); ctx.quadraticCurveTo(cx + k * 4 + Math.sin(t * 5 + k) * 3, cy + 4, cx + k * 4, cy + 8); ctx.stroke(); } ctx.fillStyle = '#123'; ctx.fillRect(cx - 3, cy - 5, 1.5, 2); ctx.fillRect(cx + 2, cy - 5, 1.5, 2); }
  else if (e.k === 'frog') { const air = !e.onG; ctx.fillStyle = '#5ad06a'; ctx.beginPath(); ctx.ellipse(cx, cy + 1, 8, air ? 7 : 5.5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx - 4, cy - 4, 2.5, 0, TAU); ctx.arc(cx + 4, cy - 4, 2.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(cx - 4.5, cy - 4.5, 1.5, 1.5); ctx.fillRect(cx + 3.5, cy - 4.5, 1.5, 1.5); ctx.fillStyle = '#3a9a4a'; ctx.fillRect(cx - 9, e.y + e.h - 2, 5, 2); ctx.fillRect(cx + 4, e.y + e.h - 2, 5, 2); }
  else if (e.k === 'eye') { ctx.fillStyle = '#5a1a2a'; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, TAU); ctx.fill(); const a = Math.atan2(L.P.y - e.y, L.P.x - e.x); ctx.fillStyle = '#e8203a'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 2, cy + Math.sin(a) * 2, 2.8, 0, TAU); ctx.fill(); ctx.strokeStyle = '#5a1a2a'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { const a2 = Math.PI / 2 + (k - 1.5) * 0.4; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a2) * 7, cy + Math.sin(a2) * 7); ctx.lineTo(cx + Math.cos(a2) * 11, cy + Math.sin(a2) * 11 + Math.sin(t * 6 + k) * 2); ctx.stroke(); } }
  else if (e.k === 'ghost') { ctx.fillStyle = '#e8d0ff'; ctx.beginPath(); ctx.arc(cx, cy - 2, 7, Math.PI, 0); ctx.lineTo(cx + 7, cy + 7); for (let k = 0; k < 4; k++) ctx.lineTo(cx + 7 - (k + 0.5) * 3.5, cy + 7 - ((k % 2) ? 0 : 3) + Math.sin(t * 6) * 1); ctx.lineTo(cx - 7, cy + 7); ctx.fill(); ctx.fillStyle = '#e8203a'; ctx.fillRect(cx - 4, cy - 3, 2.5, 3); ctx.fillRect(cx + 2, cy - 3, 2.5, 3); }
  ctx.restore();
}
function drawBoss(b) {
  ctx.save(); if (b.hf > 0) ctx.filter = 'brightness(2.5)';
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, t = b.t;
  if (b.z === 0) {
    if (b.st === 'warn') { ctx.fillStyle = 'rgba(255,80,60,.4)'; ctx.fillRect(b.ex - 18, b.fl - 4, 36, 4); }
    else if (b.st !== 'under') { for (let i = b.seg.length - 1; i > 0; i -= 3) { const s = b.seg[i]; if (s[1] > b.fl) continue; ctx.fillStyle = i % 6 ? '#8a6a5a' : '#a8806a'; ctx.beginPath(); ctx.arc(s[0], s[1], 13 - i * 0.15, 0, TAU); ctx.fill(); } ctx.fillStyle = '#c8303f'; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd0d6'; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + t * 3; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13); ctx.lineTo(cx + Math.cos(a + 0.2) * 20, cy + Math.sin(a + 0.2) * 20); ctx.lineTo(cx + Math.cos(a + 0.4) * 13, cy + Math.sin(a + 0.4) * 13); ctx.fill(); } ctx.fillStyle = '#2a0a10'; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, TAU); ctx.fill(); }
  } else if (b.z === 1) {
    const sq = clamp(-b.vy / 900, -0.15, 0.15); ctx.translate(cx, cy); ctx.scale(1 - sq, 1 + sq);
    glow(ctx, 0, 0, 50, 'rgba(160,230,255,.35)'); ctx.fillStyle = 'rgba(150,220,255,.85)'; ctx.beginPath(); ctx.ellipse(0, 4, 32, 28, 0, Math.PI, 0); ctx.lineTo(32, 18); for (let k = 0; k < 6; k++) ctx.lineTo(32 - (k + 0.5) * 64 / 6, 18 + (k % 2 ? 0 : 7) + Math.sin(t * 6 + k) * 2); ctx.lineTo(-32, 18); ctx.fill();
    ctx.fillStyle = '#ffde59'; ctx.beginPath(); ctx.moveTo(-14, -22); ctx.lineTo(-10, -34); ctx.lineTo(-4, -26); ctx.lineTo(0, -36); ctx.lineTo(4, -26); ctx.lineTo(10, -34); ctx.lineTo(14, -22); ctx.fill();
    ctx.fillStyle = '#123'; ctx.beginPath(); ctx.arc(-10, -4, 4, 0, TAU); ctx.arc(10, -4, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-11, -6, 2, 2); ctx.fillRect(9, -6, 2, 2);
  } else if (b.z === 2) {
    const n = Math.ceil(b.h / 30); for (let k = 0; k < n; k++) { const y = b.fl - (k + 1) * 30, wob = Math.sin(t * 4 + k) * 2; ctx.fillStyle = k === n - 1 ? '#e8e0d0' : '#c8bfae'; rr(ctx, b.x + wob, y + 2, b.w, 28, 10); ctx.fill(); ctx.fillStyle = '#2a1010'; ctx.beginPath(); ctx.arc(b.x + wob + 10, y + 13, 4.5, 0, TAU); ctx.arc(b.x + wob + 24, y + 13, 4.5, 0, TAU); ctx.fill(); ctx.fillStyle = k === n - 1 ? '#ff4f6a' : '#7a3a3a'; ctx.beginPath(); ctx.arc(b.x + wob + 10, y + 13, 2, 0, TAU); ctx.arc(b.x + wob + 24, y + 13, 2, 0, TAU); ctx.fill(); ctx.fillStyle = '#2a1010'; for (let i = 0; i < 4; i++) ctx.fillRect(b.x + wob + 8 + i * 5, y + 22, 3, 4); }
  } else {
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + t; ctx.strokeStyle = '#6a1a6a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34 + Math.sin(t * 4 + k) * 8, cx + Math.cos(a + 0.5) * 48, cy + Math.sin(a + 0.5) * 48); ctx.stroke(); }
    glow(ctx, cx, cy, 60, 'rgba(255,90,216,.4)'); ctx.fillStyle = '#4a1050'; ctx.beginPath(); ctx.arc(cx, cy, 28, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(cx, cy, 20, 15, 0, 0, TAU); ctx.fill();
    const a = Math.atan2(L.P.y - cy, L.P.x - cx); ctx.fillStyle = b.hp < b.max / 2 ? '#ffde59' : '#ff2a6a'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 6, cy + Math.sin(a) * 5, 8, 0, TAU); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 7, cy + Math.sin(a) * 6, 3.5, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function drawHud(W, H, ox) {
  const sa = Hub.safe || { t: 0, l: 0 }, top = 8 + sa.t / S.k, left = 8 + sa.l / S.k, P = L.P;
  // máu
  if (R.maxHp <= 8) for (let k = 0; k < R.maxHp; k++) { const x = left + 8 + k * 15; txt(ctx, '❤', x, top + 10, { size: 13, color: k < R.hp ? '#ff4f6a' : 'rgba(255,255,255,.18)' }); }
  else txt(ctx, '❤ ' + R.hp + '/' + R.maxHp, left + 4, top + 10, { size: 13, align: 'left', color: '#ff4f6a' });
  if (L.shield) txt(ctx, '🛡️', left + 8 + Math.min(8, R.maxHp) * 15, top + 10, { size: 11 });
  txt(ctx, '💎 ' + fmt(R.gems), left + 4, top + 28, { size: 12, align: 'left', color: '#ff8aa0' });
  txt(ctx, (Math.floor(R.idx / PER_ZONE) + 1) + '-' + (R.idx % PER_ZONE + 1), W / 2, top + 10, { size: 12, color: L.zn.acc });
  // thanh đạn dọc cạnh phải giếng
  const n = maxAmmo(), bh = Math.min(H * 0.5, n * 14), bx = Math.min(W - 18, ox + WW + 10), by = H / 2 - bh / 2;
  ctx.fillStyle = 'rgba(0,0,0,.45)'; rr(ctx, bx - 4, by - 4, 14, bh + 8, 6); ctx.fill();
  for (let k = 0; k < n; k++) { const y = by + bh - (k + 1) * (bh / n); ctx.fillStyle = k < P.ammo ? GUNS[R.gun].c : 'rgba(255,255,255,.12)'; ctx.fillRect(bx, y + 1, 6, bh / n - 2); }
  txt(ctx, '👢 ' + T(GUNS[R.gun].n, GUNS[R.gun].e), left + 4, top + 44, { size: 9, align: 'left', color: GUNS[R.gun].c });
  // độ sâu bên trái
  const depth = Math.floor(P.y / TS); txt(ctx, depth + 'm', Math.max(left + 10, ox - 18), H / 2, { size: 9, color: 'rgba(255,255,255,.5)' });
  if (L.combo >= 2) { const s = 14 + Math.min(14, L.combo); txt(ctx, L.combo + '', W / 2, top + 42, { size: s, color: L.combo >= 8 ? '#ffde59' : '#fff', stroke: 'rgba(0,0,0,.5)', sw: 3 }); txt(ctx, 'COMBO', W / 2, top + 42 + s * 0.75, { size: 8, color: 'rgba(255,255,255,.7)' }); }
  if (L.banner > 0 && mode === 'play') { ctx.globalAlpha = Math.min(1, L.banner); txt(ctx, T(L.zn.n, L.zn.e), W / 2, H * 0.3, { size: 18, color: '#fff', stroke: 'rgba(0,0,0,.6)', sw: 4 }); txt(ctx, T('Tầng ', 'Level ') + (L.z + 1) + '-' + (L.l + 1), W / 2, H * 0.3 + 20, { size: 11, color: L.zn.acc }); if (R.idx === 0) txt(ctx, Hub.isTouch ? T('Chạm NHẢY trên không để bắn xuống', 'Tap JUMP in mid-air to shoot down') : T('Nhấn Space trên không để bắn xuống', 'Press Space in mid-air to shoot down'), W / 2, H * 0.3 + 40, { size: 10, color: '#fff', max: W - 30 }); ctx.globalAlpha = 1; }
  if (L.boss) { const b = L.boss, bw = Math.min(WW - 20, W - 60); if (L.bannerB > 0) { txt(ctx, '⚠ ' + T(b.def.n, b.def.e), W / 2, H * 0.35, { size: 16, color: '#ffde59', stroke: 'rgba(0,0,0,.6)', sw: 4 }); } bar(ctx, W / 2 - bw / 2, top + 58, bw, 6, b.hp / b.max, '#ff4f6a'); }
}
function drawMenuBg() {
  const W = S.W, H = S.H, zn = ZN[Math.floor(tAll / 6) % 4];
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, zn.bg[0]); g.addColorStop(1, '#000'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const ox = W / 2 - 150;
  for (let k = -1; k < H / 30 + 2; k++) { const y = k * 30 - ((tAll * 60) % 30), s = Math.floor(tAll * 2) + k; ctx.fillStyle = (s % 2) ? zn.wall : zn.wall2; ctx.fillRect(ox - 30, y, 30 + ((s * 7) % 3) * 8, 30); ctx.fillRect(ox + 300 - ((s * 11) % 3) * 8, y, 30 + ((s * 11) % 3) * 8, 30); }
  for (let i = 0; i < 20; i++) { const y = ((i * 71 - tAll * 120) % H + H) % H, x = ox + 20 + (i * 53) % 260; ctx.fillStyle = 'rgba(255,79,106,.6)'; ctx.fillRect(x, y, 3, 3); }
}

// ---------- màn hình DOM ----------
function showPick() {
  mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true;
  const pool = UPS.filter((u) => !(u.id === 'heal' && R.hp >= R.maxHp) && !(u.id === 'drone' && up('drone')) && !(u.id === 'magnet' && up('magnet')) && !(u.id === 'gemhp' && up('gemhp')) && !(u.id === 'combo' && up('combo')) && !(u.id === 'float' && up('float')));
  const r = rng(R.seed + R.idx * 7), opts = []; while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  pickOpts = opts;
  U.show(`<div class="sp"></div><p class="u-sub">${T('Tầng', 'Level')} ${R.idx} ✓ · 💎 ${R.gems} · ❤ ${R.hp}/${R.maxHp}</p><h2 class="u-h" style="font-size:1.6rem">${T('Chọn một nâng cấp', 'Choose an upgrade')}</h2>
    <div class="perks">${opts.map((u, i) => `<button class="card perk" data-act="pick" data-v="${u.id}" ${i === 0 ? 'data-focus' : ''}><span class="pi">${u.i}</span><h4>${esc(T(u.n, u.e))}</h4><p>${esc(T(u.d, u.de))}</p>${Hub.isTouch ? '' : `<kbd>${i + 1}</kbd>`}</button>`).join('')}</div><div class="sp"></div>`);
}
let pickOpts = [];
addEventListener('keydown', (e) => { if (mode === 'menu' && pickOpts.length && /^Digit[1-3]$/.test(e.code) && U.open && U.root.querySelector('.perks')) { const u = pickOpts[+e.code.slice(5) - 1]; if (u) applyPick(u.id); } });
function applyPick(id) {
  pickOpts = []; R.ups[id] = (R.ups[id] || 0) + 1;
  if (id === 'hp') { R.maxHp++; R.hp = Math.min(R.maxHp, R.hp + 1); } if (id === 'heal') R.hp = R.maxHp;
  snd.power(); startLevel();
}
function openShop() {
  L.shopUsed = true; mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true; snd.coin();
  const k = (1 + L.z * 0.35) * (R.style.id === 'miner' ? 1.4 : 1), it = [
    { id: 'hp1', i: '❤️', n: 'Hồi 1 máu', e: 'Heal 1', c: Math.round(40 * k) },
    { id: 'max', i: '💗', n: '+1 máu tối đa', e: '+1 max HP', c: Math.round(110 * k) },
    { id: 'ammo', i: '🔋', n: '+2 đạn', e: '+2 ammo', c: Math.round(80 * k) },
    { id: 'shield', i: '🛡️', n: 'Giáp tạm', e: 'Bubble shield', c: Math.round(60 * k) }
  ];
  shopItems = it;
  const html = () => `<div class="sp"></div><h2 class="u-h" style="font-size:1.6rem">🛒 ${T('Cửa hàng trong vách', 'Wall shop')}</h2><p class="u-sub">💎 ${R.gems} · ❤ ${R.hp}/${R.maxHp}</p>
    <div class="perks">${shopItems.map((s) => `<button class="card perk" data-act="sbuy" data-v="${s.id}" ${R.gems < s.c || s.sold || (s.id === 'hp1' && R.hp >= R.maxHp) || (s.id === 'shield' && L.shield) ? 'disabled' : ''}><span class="pi">${s.i}</span><h4>${esc(T(s.n, s.e))}</h4><p>${s.sold ? T('Đã mua', 'Sold') : '💎 ' + s.c}</p></button>`).join('')}</div>
    <div class="u-row"><button class="btn pri" data-act="sleave" data-focus>${T('Tiếp tục lao xuống ▼', 'Keep diving ▼')}</button></div><div class="sp"></div>`;
  shopHtml = html; U.show(html());
}
let shopItems = [], shopHtml = null;
U.on('sbuy', (id) => { const s = shopItems.find((x) => x.id === id); if (!s || s.sold || R.gems < s.c) return; R.gems -= s.c; s.sold = true; D.buys++; sv.save(); if (D.buys >= 10) Hub.unlock('shopper'); if (id === 'hp1') R.hp = Math.min(R.maxHp, R.hp + 1); if (id === 'max') { R.maxHp++; R.hp++; } if (id === 'ammo') R.ammoX += 2; if (id === 'shield') L.shield = true; snd.power(); U.show(shopHtml()); });
U.on('sleave', () => { mode = 'play'; U.hide(); pad.show(true); $('pauseBtn').hidden = false; L.P.ammo = maxAmmo(); });
U.on('pick', (id) => applyPick(id));
function showOver(won) {
  mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true; music.stop();
  const score = R.gems + R.idx * 100 + (won ? 1000 : 0);
  Hub.saveScore(score, { mode: R.daily ? 'daily' : 'run' });
  if (R.daily) Hub.daily.complete(score);
  D.bank += R.gems; if (score > D.best) D.best = score; sv.save();
  if (won) snd.win();
  U.show(`<div class="sp"></div><h2 class="u-logo" style="font-size:clamp(1.8rem,7vw,2.8rem)">${won ? T('Chạm đáy vực!', 'You reached the bottom!') : T('Gục ngã…', 'Fallen…')}</h2>
    <p class="u-sub">${R.daily ? '📅 ' + T('Thử thách ngày', 'Daily dive') + ' · ' : ''}${T('Tầng', 'Level')} ${Math.floor(Math.min(R.idx, ZONES * PER_ZONE - 1) / PER_ZONE) + 1}-${Math.min(R.idx, ZONES * PER_ZONE - 1) % PER_ZONE + 1} · ${esc(T(R.style.n, R.style.e))}</p>
    <div class="u-stats"><div><b>${fmt(score)}</b><small>${T('Điểm', 'Score')}</small></div><div><b>💎 ${R.gems}</b><small>${T('Ngọc', 'Gems')}</small></div><div><b>${R.kills}</b><small>${T('Hạ gục', 'Kills')}</small></div><div><b>${R.bestCombo}</b><small>Combo</small></div></div>
    <p class="u-keys">${T('Ngọc đã gửi vào kho: ', 'Gems banked: ')}💎 ${D.bank} – ${T('dùng để mở phong cách mới.', 'spend them on new styles.')}</p>
    <div class="u-row"><button class="btn pri" data-act="run" data-focus>↻ ${T('Lặn lại', 'Dive again')}</button><button class="btn" data-act="styles">🎨 ${T('Phong cách', 'Styles')}</button><button class="btn" data-act="home">${T('Menu', 'Menu')}</button></div><div class="sp"></div>`);
}
function showTitle() {
  L = null; R = null; mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true;
  music.play({ id: 'menu', bpm: 104, root: 98, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], seed: 12, lead: 'triangle', beat: 'k..s..k.k.s...s.', bass: 'x..x..x.x..x..x.', intensity: 0.75 });
  const st = STYLES.find((s) => s.id === D.style) || STYLES[0];
  U.show(`<div class="sp"></div><h1 class="u-logo">${T('Giếng Sâu Vô Tận', 'Endless Well')}<small>${T('Lao xuống · Bắn xuống · Đừng ngừng rơi', 'Dive · Shoot down · Keep falling')}</small></h1>
    <div class="u-stats"><div><b>${fmt(D.best)}</b><small>${T('Kỷ lục', 'Best')}</small></div><div><b>${D.deepest}/12</b><small>${T('Tầng sâu nhất', 'Deepest')}</small></div><div><b>💎 ${D.bank}</b><small>${T('Kho ngọc', 'Bank')}</small></div></div>
    ${DF.html(T('lặn thường', 'normal dives'))}<div class="u-col"><button class="btn pri" data-act="run" data-focus>▼ ${T('Lao xuống', 'Dive')} · ${esc(T(st.n, st.e))}</button><button class="btn gold" data-act="daily">📅 ${T('Thử thách ngày', 'Daily dive')}</button><button class="btn" data-act="styles">🎨 ${T('Phong cách', 'Styles')}</button></div>
    <p class="u-keys">${Hub.isTouch ? T('◀ ▶ di chuyển · NHẢY trên mặt đất, chạm lại trên không để bắn xuống · giẫm lên quái (trừ quái đỏ) để nạp đạn', '◀ ▶ move · JUMP on the ground, tap again mid-air to shoot down · stomp foes (not red ones) to reload') : T('<kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> di chuyển · <kbd>Space</kbd> nhảy, nhấn lại trên không để bắn xuống · giẫm quái (trừ quái đỏ) để nạp đạn', '<kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> move · <kbd>Space</kbd> jump, press again mid-air to shoot down · stomp foes (not red ones) to reload')}</p><div class="sp"></div>`);
}
function showStyles() {
  L = null; mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true;
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Phong cách', 'Styles')}</h2><span class="pill">💎 ${D.bank}</span></div>
    <div class="u-cards">${STYLES.map((s) => { const own = D.styles.includes(s.id), on = D.style === s.id; return `<div class="card"><h4><span class="sw" style="background:${s.col}"></span>${esc(T(s.n, s.e))}</h4><p>${esc(T(s.d, s.de))}</p><button class="btn sm${on ? '' : own ? ' pri' : ' gold'}" data-act="style" data-v="${s.id}" ${on ? 'disabled' : ''}>${on ? T('Đang dùng', 'Equipped') : own ? T('Chọn', 'Equip') : '💎 ' + s.cost}</button></div>`; }).join('')}</div>`);
}
U.on('style', (id) => { const s = STYLES.find((x) => x.id === id); if (!D.styles.includes(id)) { if (D.bank < s.cost) { snd.hurt(); Hub.toast(T('Chưa đủ ngọc', 'Not enough gems')); return; } D.bank -= s.cost; D.styles.push(id); if (D.styles.length >= STYLES.length) Hub.unlock('styles'); snd.power(); } D.style = id; sv.save(); showStyles(); });
U.on('run', () => newRun(false)); U.on('diff', (v) => { DF.set(+v); showTitle(); }); U.on('daily', () => newRun(true)); U.on('styles', showStyles); U.on('home', showTitle);
Hub.on('restart', () => newRun(R ? R.daily : false));
Hub.onBack(() => { if (mode === 'menu' && U.open && !U.root.querySelector('.u-logo')) { if (L && U.root.querySelector('[data-act=sleave]')) { U.root.querySelector('[data-act=sleave]').click(); return true; } if (!R) { showTitle(); return true; } } return undefined; });
Hub.loop(update, render, 120).start();
showTitle();
window.__t = { get L() { return L; }, get R() { return R; }, get mode() { return mode; }, D, run: newRun, title: showTitle, styles: showStyles, lv(i) { R.idx = i; startLevel(); }, god() { R.hp = R.maxHp = 99; }, gun(k) { R.gun = k; } };
