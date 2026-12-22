// Người Đạn Pháo – bắn người khỏi khẩu pháo xiếc, bay càng xa càng tốt: bạt nhún, thuốc nổ, vòng tăng tốc, tên lửa, cánh lượn. Nâng cấp, nhiệm vụ, 5 vùng đất, 2 người đấu lượt.
import { Hub, T, $, clamp, lerp, rand, TAU, fmt, makeStage, sprite, key, hit, pad, padHit, touchKeys, sfx, fx as makeFx, txt, pill, shade, store, ach, esc, show, coinSvg, result, closeResult, run } from './kit.js';
import { net2p } from './net2p.js';
import { BIOMES, biomeAt, UPG, upCost, stats, DUEL_UP, MISSIONS, missionText, missionDone, RANKS, RANKS_EN, hash, CHUNK, genChunk, stepFlyer, touch, powerMul } from './logic.js';

// [w25] 🌐 Online: mỗi người một máy, bắn cùng lúc trên cùng địa hình (cùng hạt giống, cùng bộ nâng cấp), 3 lượt.
// Mỗi máy tự mô phỏng phát bắn của mình, gửi vị trí ~12 lần/giây để máy kia vẽ "bóng" đối thủ; xong 3 lượt chủ phòng so tổng quãng bay.
const NET = net2p({
  title: () => T('Người Đạn Pháo · Online', 'Cannon Flyer · Online'), chip: 'bl',
  onEnter() { P.tab = 'duo'; if (mode !== 'play') menu(); },
  onStart(g) { startOnline(g); },
  onResult(r) { netResult(r); },
  onExit() { if (ON) toMenu(); },
  decide: (a, b) => (a.s === b.s ? -1 : a.s > b.s ? 0 : 1)
});
let ON = null;
const ST = makeStage($('cv'));
const FX = makeFx(), WFX = makeFx();
const SUITS = [
  { id: 'red', name: 'Xiếc đỏ', name_en: 'Big top red', suit: '#e8323c', trim: '#ffffff', helm: '#ffc93c', cost: 0 },
  { id: 'blue', name: 'Sao xanh', name_en: 'Blue star', suit: '#2f6ff0', trim: '#ffd23f', helm: '#e8eef8', cost: 300 },
  { id: 'lime', name: 'Chanh độc', name_en: 'Toxic lime', suit: '#7ad61c', trim: '#1b1b2a', helm: '#1b1b2a', cost: 650 },
  { id: 'gold', name: 'Hoàng kim', name_en: 'Gold rush', suit: '#ffb81c', trim: '#8a2be2', helm: '#ffffff', cost: 1300 },
  { id: 'cosmo', name: 'Vũ trụ', name_en: 'Cosmonaut', suit: '#f2f2f6', trim: '#ff5d2a', helm: '#c9d6e8', cost: 2600 }
];
const P = store('prog', { coins: 0, best: 0, total: 0, up: {}, suit: 'red', suits: ['red'], mi: 0, done: [], tab: 'play', maxH: 0, reached: 0, shots: 0 });
const curSuit = () => SUITS.find((s) => s.id === P.suit) || SUITS[0];
// ---------- Nhập liệu ----------
const touchEl = $('touch');
let actHit = false, cvDown = false;
const TK = touchKeys(touchEl, (k) => { if (k === 'rk') actHit = true; });
$('cv').addEventListener('pointerdown', (e) => { if (mode !== 'play' || !R || R.demo) return; e.preventDefault(); if (R.phase !== 'fly' || !Hub.isTouch) actHit = true; cvDown = true; });
addEventListener('pointerup', () => { cvDown = false; });
addEventListener('pointercancel', () => { cvDown = false; });
function readInput() {
  const a = actHit || hit('Space', 'Enter', 'ArrowUp', 'KeyW') || padHit(0, 'a');
  actHit = false;
  const g = pad(0);
  const glide = key('ShiftLeft', 'ShiftRight', 'ArrowDown', 'KeyS') || !!TK.gl || (g && (g.b || g.rt > 0.4)) ;
  return { act: a, glide };
}
function buildTouch(on) {
  if (!Hub.isTouch || !on) { touchEl.hidden = true; touchEl.innerHTML = ''; return; }
  touchEl.hidden = false;
  const s = Math.round(clamp(Math.min(ST.W, ST.H) * 0.22, 70, 100)), sb = 'calc(16px + var(--hub-sa-b,0px))';
  touchEl.innerHTML = '<div class="k-tb" data-k="gl" style="--s:' + s + 'px;left:calc(16px + var(--hub-sa-l,0px));bottom:' + sb + ';background:rgba(90,200,255,.3)"><span class="tb-i">🪂</span><span class="tb-l" id="glLab"></span></div>' +
    '<div class="k-tb" data-k="rk" style="--s:' + Math.round(s * 1.08) + 'px;right:calc(16px + var(--hub-sa-r,0px));bottom:' + sb + ';background:rgba(255,120,60,.36)"><span class="tb-i">🚀</span><span class="tb-l" id="rkLab"></span></div>';
}
function touchLabels() {
  if (touchEl.hidden || !R) return;
  const a = $('rkLab'), b = $('glLab'); if (!a) return;
  const t1 = '×' + R.rockets, t2 = R.S.glide ? Math.round((R.p.glideT / R.S.glide) * 100) + '%' : '—';
  if (a.textContent !== t1) a.textContent = t1; if (b.textContent !== t2) b.textContent = t2;
  touchEl.firstChild.style.opacity = R.S.glide ? 1 : 0.4; touchEl.lastChild.style.opacity = R.rockets ? 1 : 0.4;
}
// ---------- Một lần bắn ----------
let mode = 'menu', R = null, duel = null, lastSeed = 1;
function newRun(opt = {}) {
  const up = opt.up || P.up, S = stats(up), seed = opt.seed || ((Date.now() ^ (Math.random() * 1e9)) >>> 0) % 100000 + 1;
  lastSeed = seed;
  return {
    S, seed, demo: !!opt.demo, who: opt.who || null, phase: 'aim', t: 0, ang: 45, angT: Math.random() * 3, pow: 0, powT: 0, perfectShot: false,
    p: { x: 0, y: 2.4, vx: 0, vy: 0, glideT: S.glide, onGround: false, stop: false, gliding: false, spin: 0 },
    rockets: S.rockets, boostT: 0, objs: [], genTo: 0, cam: { x: 0, ppm: 0, y: 0 }, holdT: 0, endT: 0, recoil: 0, suit: opt.suit || curSuit(),
    st: { dist: 0, coins: 0, height: 0, tramp: 0, balloon: 0, ring: 0, tnt: 0, perfect: 0 }, newDone: [], lastBiome: 0, trail: []
  };
}
function startShot(opt = {}) {
  closeResult(); FX.clear(); WFX.clear();
  R = newRun(opt);
  mode = 'play'; Hub.idle = false; show(null); $('back').hidden = false;
  buildTouch(false);
  if (!opt.demo) Hub.started();
}
function startOnline(g) {
  duel = null; ON = { k: 0, ds: [], seeds: [0, 1, 2].map((i) => ((g.seed >>> 0) * (i + 7) + i * 7919) % 99991 + 1), waiting: false };
  sfx.chord([523, 659, 784], 0.2, 'triangle', 0.1); onlineShot();
}
function onlineShot() { startShot({ up: DUEL_UP, seed: ON.seeds[ON.k], suit: SUITS[NET.me ? 1 : 0] }); }
const foeSt = () => NET.peer.last || { k: 0, ds: [] };
const sumD = (a) => (a || []).reduce((x, y) => x + (y || 0), 0);
function netSend(force) { if (!ON || !R || R.demo) return; const p = R.p; NET.state({ k: ON.k, ph: R.phase === 'fly' ? 1 : R.phase === 'done' ? 2 : 0, x: +p.x.toFixed(2), y: +p.y.toFixed(2), g: p.gliding ? 1 : 0, ds: ON.ds }, force); }
function netRows() {
  const f = foeSt(), row = (n, ds) => [n, [0, 1, 2].map((i) => (ds[i] == null ? '–' : fmt(ds[i]))).join(' + ') + ' = ' + fmt(sumD(ds)) + ' m'];
  return [row(T('Bạn', 'You'), ON.ds), row(NET.foeName, f.ds || [])];
}
async function onlineFinish(dist) {
  ON.ds[ON.k] = dist; ON.k++; netSend(true);
  sfx.chord([523, 659, 784], 0.2, 'triangle', 0.1);
  if (ON.k < 3) {
    const res = await result({ kicker: '🌐 ' + T('Online · lượt ', 'Online · shot ') + ON.k + '/3', title: fmt(dist) + ' m', rows: netRows(), buttons: [{ id: 'go', label: T('Lượt ', 'Shot ') + (ON.k + 1) + ' ▶', primary: true }, { id: 'leave', label: T('Rời phòng', 'Leave') }] });
    if (!ON) return;
    if (res === 'go') onlineShot(); else netLeave();
    return;
  }
  ON.waiting = true; NET.fin({ s: sumD(ON.ds), ds: ON.ds });
  if (!ON || !ON.waiting) return; // chủ phòng có thể đã chốt kết quả ngay trong fin()
  const res = await result({ kicker: '🌐 Online', title: T('Chờ ', 'Waiting for ') + NET.foeName + '…', rows: netRows(), buttons: [{ id: 'leave', label: T('Rời phòng', 'Leave') }] });
  if (res === 'leave' && ON && ON.waiting) netLeave();
}
async function netResult(r) {
  if (!ON) return;
  ON.waiting = false; ON.last = r; closeResult(); ach('duo');
  const mine = (r.mine && r.mine.ds) || ON.ds, theirs = (r.theirs && r.theirs.ds) || foeSt().ds || [];
  if (r.win) { sfx.win(); sfx.cheer(0.3); } else sfx.chord([392, 330], 0.25, 'triangle', 0.1);
  const row = (n, ds) => [n, ds.map((d) => fmt(d || 0)).join(' + ') + ' = ' + fmt(sumD(ds)) + ' m'];
  const res = await result({ kicker: '🌐 Online · ' + T('Tỉ số ', 'Tally ') + r.wins[0] + ' – ' + r.wins[1], title: r.forfeit ? T('Đối thủ bỏ cuộc – bạn thắng!', 'Rival left – you win!') : r.win ? T('BẠN THẮNG!', 'YOU WIN!') : r.tie ? T('HOÀ!', 'DRAW!') : T('Bạn thua!', 'You lose!'), win: r.win, rows: [row(T('Bạn', 'You'), mine), row(NET.foeName, theirs)], buttons: NET.active ? [{ id: 'again', label: T('Đấu lại ▶', 'Rematch ▶'), primary: true }, { id: 'leave', label: T('Rời phòng', 'Leave') }] : [{ id: 'new', label: T('Tạo phòng mới', 'New room'), primary: true }, { id: 'menu', label: 'Menu' }] });
  if (res === 'again') { if (NET.active) NET.ready(); else { toMenu(); NET.open(); } }
  else if (res === 'new') { toMenu(); NET.open(); }
  else if (res === 'leave') netLeave(); else toMenu();
}
function netLeave() { NET.leave(true); toMenu(); }
function drawGhost(c, W) {
  if (!ON || !R) return;
  const f = foeSt(), col = NET.me ? SUITS[0].suit : SUITS[1].suit;
  const fd = (f.ds || [])[ON.k];
  if (fd) { const sx = X(fd); if (sx > -60 && sx < W + 60) { const h = Math.max(46, PPM * 3.4); c.fillStyle = '#eee'; c.fillRect(sx - 1.5, GG - h, 3, h); c.fillStyle = col; c.beginPath(); c.moveTo(sx + 1.5, GG - h); c.lineTo(sx + 34, GG - h + 9); c.lineTo(sx + 1.5, GG - h + 18); c.fill(); txt(c, NET.foeName.slice(0, 10), sx + 4, GG - h - 10, 11, '#fff', 'left', 900); } }
  const s = NET.sample(80); if (!s || s.k !== ON.k || !s.ph) return;
  const sx = X(s.x), sy = Y(Math.max(0, s.y) + 0.9), r = Math.max(PPM, 20) * 0.5;
  if (sx < -20 || sx > W + 20) {
    const right = sx > W, ax = right ? W - 22 : 22, ay = clamp(sy, 90, GG - 30), dd = Math.round(Math.abs(s.x - R.p.x));
    c.fillStyle = col; c.beginPath(); c.moveTo(ax + (right ? 14 : -14), ay); c.lineTo(ax + (right ? -6 : 6), ay - 11); c.lineTo(ax + (right ? -6 : 6), ay + 11); c.fill();
    txt(c, NET.foeName.slice(0, 8) + ' ' + (right ? '+' : '−') + dd + ' m', right ? ax - 10 : ax + 10, ay + 22, 12, '#fff', right ? 'right' : 'left', 900);
    return;
  }
  c.save(); c.globalAlpha = 0.6; c.fillStyle = col; c.beginPath(); c.arc(sx, sy, r, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(sx + r * 0.3, sy - r * 0.25, r * 0.38, 0, TAU); c.fill();
  if (s.g) { c.fillStyle = col; c.beginPath(); c.moveTo(sx - r * 1.8, sy); c.lineTo(sx + r * 1.8, sy); c.lineTo(sx, sy - r * 1.2); c.fill(); }
  c.restore(); pill(c, sx - 40, sy - r - 26, 80, 18, 'rgba(10,12,30,.6)'); txt(c, NET.foeName.slice(0, 10), sx, sy - r - 17, 11, '#fff', 'center', 900, false);
}
function startDuel() { duel = { round: 0, turn: 0, rounds: 3, dist: [[], []], seeds: [1, 2, 3].map(() => (Math.random() * 99999 | 0) + 1) }; duelShot(); }
function duelShot() { startShot({ up: DUEL_UP, seed: duel.seeds[duel.round], who: duel.turn, suit: SUITS[duel.turn ? 1 : 0] }); }
const baseVY = () => (ST.portrait ? 0.76 : 0.8);
const muzzle = (ang) => { const a = ang * Math.PI / 180; return { x: Math.cos(a) * 3.6, y: 2.4 + Math.sin(a) * 3.6 }; };
function fire() {
  const f = R.pow, mul = powerMul(f), a = R.ang * Math.PI / 180, v = R.S.speed * mul, m = muzzle(R.ang);
  R.perfectShot = f >= 0.96; if (R.perfectShot) R.st.perfect = 1;
  Object.assign(R.p, { x: m.x, y: m.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v });
  R.phase = 'fly'; R.t = 0; R.recoil = 1;
  sfx.noise(0.7, 0.5, 500, 0.6, 0, 'lowpass', 80); sfx.tone(70, 0.5, 'sine', 0.5, 30);
  FX.shake = 14; FX.flash = 0.35;
  for (let i = 0; i < 14; i++) WFX.puff(m.x + rand(-0.5, 0.5), m.y + rand(-0.5, 0.5), Math.cos(a) * rand(3, 12) + rand(-2, 2), Math.sin(a) * rand(3, 12) + rand(-2, 2), i % 3 ? '#e8e2d8' : '#a8a29a', rand(0.5, 1.1), rand(0.8, 1.6), 0.25);
  WFX.burst(m.x, m.y, 22, ['#ffd23f', '#ff8a1f', '#fff1a8'], 18, 0.45, 0.28, 0, 3);
  for (let i = 0; i < 26; i++) WFX.burst(m.x, m.y, 1, ['#ff4d6d', '#3fa9ff', '#ffd23f', '#2fd07a', '#b06bff'], rand(8, 22), 2.2, 0.22, -12, 0.6);
  if (R.perfectShot) { FX.text(ST.W / 2, ST.H * 0.3, T('HOÀN HẢO!', 'PERFECT!'), '#ffd23f', 40 * ST.u, 1.3); sfx.chord([784, 988, 1319], 0.25, 'square', 0.08, 0.05); }
  if (!R.demo) buildTouch(true);
}
function rocket() {
  if (!R.rockets) { sfx.tone(180, 0.1, 'square', 0.08); return; }
  R.rockets--; R.boostT = 0.55;
  R.p.vx += 11; R.p.vy = Math.max(R.p.vy, 0) + 15; R.p.onGround = false; R.p.stop = false; if (R.p.y < 0.2) R.p.y = 0.2;
  sfx.noise(0.6, 0.35, 900, 0.6, 0, 'bandpass', 300); sfx.tone(160, 0.4, 'sawtooth', 0.12, 420);
  FX.shake = 6;
}
function genWorld() {
  const need = R.p.x + 420;
  while (R.genTo * CHUNK < need) { for (const o of genChunk(R.seed, R.genTo)) R.objs.push(o); R.genTo++; }
  if (R.objs.length > 400) R.objs = R.objs.filter((o) => o.x > R.p.x - 120);
}
function collide() {
  const p = R.p, mag = R.S.magnet;
  for (const o of R.objs) {
    if (o.dead) continue;
    const dx = o.x - p.x; if (dx > 8 || dx < -8) { if (o.t === 'coin' && Math.abs(dx) < mag + 1) { /* */ } else continue; }
    if (o.t === 'coin') {
      const d = Math.hypot(o.x - p.x, o.y - (p.y + 0.9));
      if (d < mag) { o.x = lerp(o.x, p.x, 0.25); o.y = lerp(o.y, p.y + 0.9, 0.25); }
      if (d < 1.2) { o.dead = true; R.st.coins++; sfx.coin(); WFX.burst(o.x, o.y, 5, '#ffd23f', 5, 0.35, 0.18); }
      continue;
    }
    let hitO = false;
    if (o.t === 'tramp' || o.t === 'tnt' || o.t === 'hay') hitO = Math.abs(dx) < o.w / 2 + 0.6 && p.y < o.h + 0.4 && p.vy <= 0.5;
    else if (o.t === 'ring') hitO = Math.abs(dx) < 1.4 && Math.abs(o.y - (p.y + 0.9)) < o.h / 2;
    else if (o.t === 'balloon') hitO = Math.hypot(dx, o.y - (p.y + 0.9)) < 1.8;
    if (!hitO) continue;
    if (o.t === 'tramp' && o.cool > 0) continue;
    const used = touch(p, o);
    if (used) o.dead = true;
    const sx = X(o.x), sy = Y(o.y + o.h);
    switch (o.t) {
      case 'tramp': o.cool = 0.4; o.hitT = 1; R.st.tramp++; sfx.tone(240, 0.3, 'sine', 0.3, 700); FX.text(sx, sy - 20, T('NẢY!', 'BOING!'), '#7dffb0', 22 * ST.u); break;
      case 'tnt': R.st.tnt++; FX.shake = 18; FX.flash = 0.5; sfx.crash(0.6); sfx.tone(55, 0.6, 'sine', 0.6, 30);
        WFX.burst(o.x, 0.8, 40, ['#ffd23f', '#ff8a1f', '#ff4d2a', '#fff'], 26, 0.7, 0.45, -10, 2); for (let i = 0; i < 12; i++) WFX.puff(o.x + rand(-1, 1), rand(0.5, 2.5), rand(-5, 5), rand(2, 9), i % 2 ? '#4a4048' : '#7a7078', rand(0.8, 1.6), rand(1.2, 2.2), 0.4);
        FX.text(sx, sy - 30, T('BÙM!', 'KABOOM!'), '#ff8a1f', 30 * ST.u); break;
      case 'hay': sfx.thud(0.4); WFX.burst(o.x, 1.2, 24, hayCols(o.x), 10, 0.9, 0.22, 14, 1.5); FX.text(sx, sy - 20, T('Ối!', 'Oof!'), '#ffb0b0', 20 * ST.u); FX.shake = 6; break;
      case 'ring': R.st.ring++; sfx.chord([660, 990, 1320], 0.2, 'triangle', 0.1, 0.03); sfx.whoosh(0.3); WFX.burst(o.x, o.y, 18, ['#ffd23f', '#fff3a8'], 12, 0.5, 0.22); FX.text(sx, Y(o.y) - 40, T('TĂNG TỐC!', 'BOOST!'), '#ffd23f', 22 * ST.u); R.boostT = 0.35; break;
      case 'balloon': R.st.balloon++; R.st.coins += 3; sfx.tone(900, 0.06, 'square', 0.12, 200); sfx.noise(0.1, 0.25, 2500, 1); WFX.burst(o.x, o.y, 14, BCOL[o.c], 9, 0.5, 0.2, 8); FX.text(sx, Y(o.y) - 30, '+3', '#ffd23f', 20 * ST.u); break;
    }
  }
}
const BCOL = ['#ff4d6d', '#3fa9ff', '#ffd23f', '#2fd07a', '#b06bff'];
const hayCols = (x) => { const b = BIOMES[biomeAt(x)].id; return b === 'snow' ? ['#ffffff', '#dfe9ff'] : b === 'city' ? ['#555', '#333', '#888'] : b === 'moon' ? ['#9a9aa8', '#cfd0da'] : ['#f2cf5a', '#d9a93a', '#fff0a0']; };
function update(dt) {
  WFX.update(dt); FX.update(dt);
  if (mode !== 'play' || !R) { if (mode === 'menu') demoTick(dt); return; }
  stepRun(dt, R.demo ? demoInput(dt) : readInput());
  if (ON) netSend(false);
}
function demoInput() {
  const i = { act: false, glide: false };
  if (R.phase === 'aim' && Math.abs(R.ang - R.dAng) < 2) i.act = true;
  if (R.phase === 'power' && R.pow > R.dPow) i.act = true;
  if (R.phase === 'fly' && R.rockets && R.p.vy < -8 && R.p.y < 12 && Math.random() < 0.02) i.act = true;
  if (R.phase === 'fly' && R.p.y < 30 && R.p.vy < 0) i.glide = true;
  return i;
}
function stepRun(dt, inp) {
  const r = R; r.t += dt; r.recoil = Math.max(0, r.recoil - dt * 3);
  if (r.phase === 'aim') {
    r.angT += dt; r.ang = 45 + Math.sin(r.angT * 2.6) * 30;
    if (inp.act && r.t > 0.25) { r.phase = 'power'; r.powT = 0; sfx.tone(520, 0.08, 'triangle', 0.15); }
    return;
  }
  if (r.phase === 'power') {
    r.powT += dt; const k = (r.powT * 0.85) % 2; r.pow = k < 1 ? k : 2 - k;
    if (r.pow > 0.96 && !r.tick) { r.tick = true; if (!r.demo) sfx.tone(1320, 0.04, 'square', 0.05); } if (r.pow < 0.9) r.tick = false;
    if (inp.act) fire();
    return;
  }
  if (r.phase === 'fly') {
    if (cvDown) r.holdT += dt; else r.holdT = 0;
    if (inp.act) rocket();
    const p = r.p, b = biomeAt(p.x), grav = BIOMES[b].g;
    if (r.boostT > 0) { r.boostT -= dt; p.vx += 10 * dt; }
    const ev = stepFlyer(p, dt, { glide: inp.glide }, r.S, grav);
    p.spin += dt * (p.onGround ? p.vx * 0.6 : p.gliding ? 0 : 2.2 + p.vx * 0.02);
    if (ev === 'bounce') { sfx.thud(clamp(Math.abs(p.vy) / 40, 0.15, 0.5)); WFX.burst(p.x, 0.1, 10, dustCol(p.x), 6, 0.6, 0.25, 8, 2); FX.shake = Math.min(10, p.vy * 0.3); }
    if (p.onGround && p.vx > 2 && Math.random() < 0.5) WFX.puff(p.x - 0.4, 0.2, -p.vx * 0.1, rand(0.5, 2), dustCol(p.x)[0], 0.4, 0.6, 0.3);
    if (r.boostT > 0 || p.gliding) { if (Math.random() < 0.7) WFX.puff(p.x - 0.6, p.y + 0.9, -p.vx * 0.2 + rand(-1, 1), rand(-1, 1), r.boostT > 0 ? '#ffb347' : 'rgba(255,255,255,.8)', r.boostT > 0 ? 0.5 : 0.25, 0.5, 0.2); }
    else if (Math.hypot(p.vx, p.vy) > 30 && Math.random() < 0.6) WFX.puff(p.x - 0.4, p.y + 0.9, rand(-1, 1), rand(-1, 1), 'rgba(255,255,255,.55)', 0.3, 0.7, 0.2);
    genWorld(); collide();
    for (const o of r.objs) { if (o.cool > 0) o.cool -= dt; if (o.hitT > 0) o.hitT -= dt * 3; }
    r.st.dist = Math.max(r.st.dist, p.x); r.st.height = Math.max(r.st.height, p.y);
    if (b > r.lastBiome) { r.lastBiome = b; if (!r.demo) { FX.text(ST.W / 2, ST.H * 0.24, '→ ' + T(BIOMES[b].name, BIOMES[b].name_en) + '!', '#fff', 30 * ST.u, 2); sfx.chord([523, 784, 1047], 0.3, 'triangle', 0.1, 0.08); } }
    if (!r.demo) checkMissions(false);
    if (p.stop || r.t > 240) { r.phase = 'done'; r.endT = 0; buildTouch(false); }
    return;
  }
  if (r.phase === 'done') { r.endT += dt; if (r.endT > 1.0 && !r.fin) { r.fin = true; r.demo ? demoRestart() : finish(); } }
}
const dustCol = (x) => { const b = BIOMES[biomeAt(x)]; return [b.ground, shade(b.ground, 0.3), b.dirt]; };
// ---------- nhiệm vụ ----------
function activeMissions() { const out = []; for (let i = 0; i < MISSIONS.length && out.length < 3; i++) if (!P.done.includes(i)) out.push(i); return out; }
function checkMissions(final) {
  for (const i of activeMissions()) {
    if (R.newDone.includes(i)) continue;
    const runSt = Object.assign({}, R.st, { dist: Math.round(R.st.dist), height: Math.round(R.st.height) });
    const total = P.total + (final ? 0 : R.st.dist);
    if (missionDone(MISSIONS[i], runSt, total)) { R.newDone.push(i); FX.text(ST.W / 2, ST.H * 0.36, '✓ ' + missionText(MISSIONS[i], T), '#7dffb0', 17 * ST.u, 2.2); sfx.chord([660, 880, 1175], 0.22, 'triangle', 0.1, 0.06); }
  }
}
const mReward = (i) => 40 + i * 18;
const rank = () => Math.min(RANKS.length - 1, Math.floor(P.done.length / 3));
async function finish() {
  const st = R.st, dist = Math.round(st.dist);
  if (ON) return onlineFinish(dist);
  if (duel) return duelFinish(dist);
  checkMissions(true);
  P.shots++; P.total += dist;
  const isBest = dist > P.best; if (isBest) P.best = dist;
  P.maxH = Math.max(P.maxH, Math.round(st.height)); P.reached = Math.max(P.reached, biomeAt(dist));
  let mc = 0; for (const i of R.newDone) { if (!P.done.includes(i)) { P.done.push(i); mc += mReward(i); } }
  const coins = Math.round(dist / 5) + st.coins * 2 + mc;
  P.coins += coins; P.save();
  Hub.saveScore(dist, { mode: 'dist' });
  if (dist >= 1000) ach('km1'); if (dist >= 3000) ach('km3'); if (dist >= 6000) ach('km6'); if (dist >= BIOMES[4].at) ach('moon');
  if (st.height >= 300) ach('sky'); if (st.tramp >= 5) ach('boing'); if (R.perfectShot) ach('perfect');
  if (P.done.length >= 15) ach('rank5');
  if (UPG.every((u) => (P.up[u.id] || 0) >= u.max)) ach('maxed');
  if (isBest) { sfx.win(); sfx.cheer(0.2); } else sfx.chord([523, 659], 0.2, 'triangle', 0.1);
  const rows = [[T('Độ cao tối đa', 'Max height'), Math.round(st.height) + ' m'], [T('Xu nhặt được', 'Coins grabbed'), String(st.coins)], [T('Bạt nhún · vòng · bóng', 'Tramps · rings · balloons'), st.tramp + ' · ' + st.ring + ' · ' + st.balloon]];
  if (st.tnt) rows.push([T('Thuốc nổ', 'Powder kegs'), String(st.tnt)]);
  for (const i of R.newDone) rows.push(['✓ ' + missionText(MISSIONS[i], T), '+' + mReward(i)]);
  const res = await result({ kicker: T(BIOMES[biomeAt(dist)].name, BIOMES[biomeAt(dist)].name_en) + (R.perfectShot ? ' · ' + T('Bắn hoàn hảo', 'Perfect shot') : ''), title: isBest ? T('KỶ LỤC MỚI!', 'NEW RECORD!') : T('Hạ cánh!', 'Landed!'), win: isBest, big: fmt(dist) + ' m', sub: T('Kỷ lục: ', 'Best: ') + fmt(P.best) + ' m', rows, coins, buttons: [{ id: 'again', label: T('Bắn tiếp ▶', 'Fire again ▶'), primary: true }, { id: 'shop', label: T('Nâng cấp', 'Upgrades') }, { id: 'menu', label: 'Menu' }] });
  if (res === 'again') startShot(); else { if (res === 'shop') P.tab = 'shop'; toMenu(); }
}
async function duelFinish(dist) {
  duel.dist[duel.turn][duel.round] = dist;
  const sum = (i) => duel.dist[i].reduce((a, b) => a + (b || 0), 0);
  let lastShot = false;
  if (duel.turn === 0) duel.turn = 1; else { duel.turn = 0; duel.round++; lastShot = duel.round >= duel.rounds; }
  sfx.chord([523, 659, 784], 0.2, 'triangle', 0.1);
  const rows = [0, 1].map((i) => [T('Người ', 'Player ') + (i + 1), duel.dist[i].map((d) => (d == null ? '–' : fmt(d))).join(' + ') + ' = ' + fmt(sum(i)) + ' m']);
  if (!lastShot) {
    const res = await result({ kicker: T('Đấu 2 người · lượt ', '2-player duel · round ') + Math.min(duel.round + 1, duel.rounds) + '/' + duel.rounds, title: fmt(dist) + ' m', rows, buttons: [{ id: 'go', label: T('Lượt Người ', 'Player ') + (duel.turn + 1) + ' ▶', primary: true }, { id: 'menu', label: 'Menu' }] });
    if (res === 'go') duelShot(); else toMenu();
    return;
  }
  const a = sum(0), b = sum(1), w = a === b ? -1 : a > b ? 0 : 1;
  ach('duo'); sfx.win(); sfx.cheer(0.3);
  const res = await result({ kicker: T('Đấu 2 người · kết thúc', '2-player duel · final'), title: w < 0 ? T('HOÀ!', 'DRAW!') : T('NGƯỜI ', 'PLAYER ') + (w + 1) + T(' THẮNG!', ' WINS!'), win: true, rows, buttons: [{ id: 'again', label: T('Đấu lại ▶', 'Rematch ▶'), primary: true }, { id: 'menu', label: 'Menu' }] });
  if (res === 'again') startDuel(); else toMenu();
}
// ---------- Demo menu ----------
let demoT = 0;
function demoRestart() { R = newRun({ demo: true, up: { cannon: 3 + (Math.random() * 3 | 0), rocket: 2, glide: 3, bounce: 4, aero: 3 } }); R.dAng = rand(38, 52); R.dPow = rand(0.82, 0.97); R.t = 0.5; }
function demoTick(dt) { if (!R || !R.demo) demoRestart(); demoT += dt; stepRun(dt, demoInput(dt)); }
// ---------- Hiển thị ----------
let X = (x) => x, Y = (y) => y, PPM = 20, GY = 400, GG = 400, GB = 400;
function camera(dt) {
  const r = R, W = ST.W, H = ST.H;
  const base = clamp(Math.max(W, H) / 46, 13, 34);
  GY = H * baseVY();
  const p = r.p, fly = r.phase === 'fly' || r.phase === 'done';
  const want = fly ? Math.max(base * 0.45, Math.min(base, (GY - 70) / (p.y * 1.2 + 9))) : base * 1.15;
  const ppm = r.cam.ppm ? lerp(r.cam.ppm, Math.max(1.6, want), Math.min(1, dt * 4)) : want;
  r.cam.ppm = ppm;
  const cx = fly ? p.x - (W * 0.36) / ppm + clamp(p.vx * 0.05, 0, 8) : -W * 0.3 / ppm;
  r.cam.x = r.cam.x === 0 && !fly ? cx : lerp(r.cam.x, cx, Math.min(1, dt * (fly ? 10 : 3)));
  const cy = fly ? Math.max(0, p.y + 1 - (GY - Math.max(150, H * 0.42)) / ppm) : 0;
  r.cam.y = lerp(r.cam.y, cy, Math.min(1, dt * 12));
  PPM = ppm; X = (x) => (x - r.cam.x) * ppm; Y = (y) => GY - (y - r.cam.y) * ppm; GG = Y(0); GB = GY + Math.min(r.cam.y * ppm * 0.12, H * 0.5);
}
function mixHex(a, b, t) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const m = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t); return 'rgb(' + m(16) + ',' + m(8) + ',' + m(0) + ')'; }
function biomeMix(x) { const i = biomeAt(x), nx = BIOMES[i + 1]; if (!nx) return [i, i, 0]; const t = clamp((x - (nx.at - 300)) / 300, 0, 1); return [i, i + 1, t]; }
let cloudSp = null, starSp = null;
function clouds() {
  if (cloudSp) return cloudSp;
  cloudSp = [0, 1, 2].map((k) => sprite(220, 90, (c, w, h) => { const blobs = [[60, 55, 34], [100, 42, 42], [145, 52, 32], [178, 60, 22], [34, 64, 20]]; c.fillStyle = 'rgba(255,255,255,.92)'; for (const [x, y, r] of blobs) { c.beginPath(); c.arc(x + k * 6, y, r - k * 3, 0, TAU); c.fill(); } c.fillStyle = 'rgba(190,210,235,.35)'; c.fillRect(18, 66, 190, 10); }));
  return cloudSp;
}
function stars(W, H) {
  if (starSp && starSp.w === W && starSp.h === H) return starSp;
  starSp = sprite(W, H, (c) => { for (let i = 0; i < 160; i++) { const r = Math.random(); c.fillStyle = 'rgba(255,255,255,' + (0.3 + r * 0.7) + ')'; c.beginPath(); c.arc(Math.random() * W, Math.random() * H * 0.8, 0.4 + r * 1.2, 0, TAU); c.fill(); } });
  return starSp;
}
function drawSky(c, W, H, cx) {
  const [i, j, t] = biomeMix(cx), A = BIOMES[i], B = BIOMES[j];
  const g = c.createLinearGradient(0, 0, 0, GB); g.addColorStop(0, mixHex(A.sky[0], B.sky[0], t)); g.addColorStop(1, mixHex(A.sky[1], B.sky[1], t)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const nightK = (i >= 3 ? 1 : 0) * (1 - (j !== i && j < 3 ? t : 0)) + (i < 3 && j >= 3 ? t : 0);
  if (nightK > 0) { c.globalAlpha = nightK; c.drawImage(stars(W, H), 0, 0, W, H); c.globalAlpha = 1; }
  // mặt trời / trăng / trái đất
  const sx = W * 0.78, sy = GB * 0.28, sr = Math.min(W, H) * 0.07;
  if (i === 4 || (j === 4 && t > 0.3)) { c.globalAlpha = i === 4 ? 1 : t; c.fillStyle = '#2f7fe8'; c.beginPath(); c.arc(sx, sy, sr * 1.2, 0, TAU); c.fill(); c.fillStyle = '#3fbf6a'; c.beginPath(); c.ellipse(sx - sr * 0.3, sy - sr * 0.2, sr * 0.5, sr * 0.35, 0.6, 0, TAU); c.fill(); c.beginPath(); c.ellipse(sx + sr * 0.45, sy + sr * 0.35, sr * 0.35, sr * 0.25, -0.4, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(sx, sy - sr * 0.7, sr * 0.7, sr * 0.15, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
  else if (nightK > 0.5) { c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(sx, sy, sr * 0.8, 0, TAU); c.fill(); c.fillStyle = mixHex(A.sky[0], B.sky[0], t); c.beginPath(); c.arc(sx + sr * 0.35, sy - sr * 0.15, sr * 0.7, 0, TAU); c.fill(); }
  else { const gl = c.createRadialGradient(sx, sy, 0, sx, sy, sr * 3); gl.addColorStop(0, 'rgba(255,250,220,.9)'); gl.addColorStop(0.25, 'rgba(255,240,190,.45)'); gl.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = gl; c.fillRect(sx - sr * 3, sy - sr * 3, sr * 6, sr * 6); c.fillStyle = '#fffbe8'; c.beginPath(); c.arc(sx, sy, sr * 0.75, 0, TAU); c.fill(); }
  // mây
  if (i < 3 || (j < 3 && t < 1)) {
    const cs = clouds(), off = cx * PPM * 0.08, seg = 260;
    c.globalAlpha = i < 3 ? 1 - (j >= 3 ? t : 0) : 0;
    for (let k = Math.floor(off / seg) - 1; k < (off + W) / seg + 1; k++) { const h = hash(k * 31 + 7); if (h < 0.35) continue; const sp = cs[((k % 3) + 3) % 3], sc = 0.6 + h * 0.7; c.drawImage(sp, k * seg - off + h * 80, GB * (0.08 + hash(k * 17) * 0.4), sp.w * sc, sp.h * sc); }
    c.globalAlpha = 1;
  }
}
function layer(c, W, cx, par, col, kind, base, amp) {
  const off = cx * PPM * par;
  c.fillStyle = col; c.beginPath(); c.moveTo(0, ST.H);
  for (let sx = 0; sx <= W + 8; sx += 8) {
    const w = (sx + off) / 60; let h;
    if (kind === 'canyon') { const q = Math.floor(w / 3); h = 0.35 + hash(q * 13 + 5) * 0.65; if (hash(q * 7) < 0.3) h *= 0.4; }
    else if (kind === 'snow') { const f = (w / 2.4) % 1, q = Math.floor(w / 2.4); h = (0.45 + hash(q) * 0.55) * (1 - Math.abs(f - 0.5) * 2) + 0.2; }
    else if (kind === 'city') { const q = Math.floor(w / 1.1); h = 0.25 + hash(q * 3 + 1) * 0.75; }
    else if (kind === 'moon') h = 0.2 + 0.15 * Math.sin(w * 0.7) + 0.1 * Math.sin(w * 1.9 + 1);
    else h = 0.45 + 0.25 * Math.sin(w * 0.55) + 0.18 * Math.sin(w * 1.3 + 2) + 0.08 * Math.sin(w * 3.1);
    c.lineTo(sx, base - h * amp);
  }
  c.lineTo(W + 8, ST.H); c.closePath(); c.fill();
  if (kind === 'city') { // cửa sổ sáng
    c.fillStyle = 'rgba(255,214,120,.55)';
    for (let sx = -(off % 66); sx < W; sx += 66) { const q = Math.round((sx + off) / 66); for (let k = 0; k < 6; k++) if (hash(q * 11 + k) > 0.45) c.fillRect(sx + 8 + (k % 3) * 16, base - amp * 0.2 + Math.floor(k / 3) * 14, 6, 8); }
  }
}
function drawBackdrop(c, W, H) {
  const cx = R.cam.x + W * 0.36 / PPM, [i, j, t] = biomeMix(cx), A = BIOMES[i], B = BIOMES[j];
  drawSky(c, W, H, cx);
  const kindOf = (b) => (b.id === 'meadow' ? 'hill' : b.id);
  const far = mixHex(A.far, B.far, t), mid = mixHex(A.mid, B.mid, t);
  const k1 = t < 0.5 ? kindOf(A) : kindOf(B);
  layer(c, W, R.cam.x, 0.06, far, k1 === 'city' ? 'city' : k1 === 'moon' ? 'moon' : 'snow', GB, GB * 0.42);
  layer(c, W, R.cam.x, 0.18, mid, k1, GB + 1, GB * 0.26);
  // mây trên cao (thị sai) – cảm giác độ cao
  if (i < 3) { const cs = clouds(), par = 0.55, seg = 70; const wx0 = R.cam.x * par; for (let k = Math.floor(wx0 / seg) - 1; k < (wx0 + W / PPM) / seg + 2; k++) { const h = hash(k * 53 + 11); if (h < 0.3) continue; const alt = 30 + hash(k * 29 + 3) * 380, sx = (k * seg - wx0) * PPM + h * 40, sy = GY - (alt - R.cam.y * par) * PPM * par; const sc = 0.5 + h * 0.6; if (sy < -100 || sy > GG - 30) continue; c.globalAlpha = 0.85 * (1 - (j !== i ? t : 0)); const sp = cs[k % 3 < 0 ? 0 : k % 3]; c.drawImage(sp, sx, sy, sp.w * sc, sp.h * sc); } c.globalAlpha = 1; }
  // sương mỏng chân núi
  const fg = c.createLinearGradient(0, GB - GB * 0.2, 0, GB); fg.addColorStop(0, 'rgba(255,255,255,0)'); fg.addColorStop(1, i >= 3 ? 'rgba(80,60,140,.25)' : 'rgba(255,255,255,.28)'); c.fillStyle = fg; c.fillRect(0, GB - GB * 0.2, W, GB * 0.2);
}
function drawGround(c, W, H) {
  const x0 = R.cam.x, x1 = x0 + W / PPM;
  // dải đất theo vùng
  for (let b = 0; b < BIOMES.length; b++) {
    const a = b ? BIOMES[b].at : -1e9, e = BIOMES[b + 1] ? BIOMES[b + 1].at : 1e9; if (e < x0 || a > x1) continue;
    const sx = Math.max(0, X(a)), ex = Math.min(W, X(e)), B = BIOMES[b];
    const g = c.createLinearGradient(0, GG, 0, H); g.addColorStop(0, B.ground); g.addColorStop(0.08, B.ground); g.addColorStop(0.1, B.dirt); g.addColorStop(1, shade(B.dirt, -0.35)); c.fillStyle = g; c.fillRect(sx, GG, ex - sx + 1, H - GG);
    c.fillStyle = shade(B.ground, 0.25); c.fillRect(sx, GG, ex - sx + 1, Math.max(2, PPM * 0.12));
  }
  // cọc mốc 100 m
  const step = PPM < 5 ? 500 : PPM < 10 ? 200 : 100;
  for (let m = Math.ceil(x0 / step) * step; m < x1 + step; m += step) {
    if (m <= 0) continue; const sx = X(m), h = Math.max(22, PPM * 1.6);
    c.fillStyle = '#6a4a2a'; c.fillRect(sx - 2, GG - h, 4, h);
    pill(c, sx - 26, GG - h - 18, 52, 20, m % 1000 === 0 ? '#ffd23f' : 'rgba(255,255,255,.9)');
    txt(c, m + ' m', sx, GG - h - 8, 11, '#2a2030', 'center', 900, false);
  }
  // cờ kỷ lục
  const flags = [];
  if (!R.demo && P.best > 0 && !duel) flags.push([P.best, '#ff4d6d', T('Kỷ lục', 'Best')]);
  if (duel) duel.dist.forEach((arr, i) => { const d = arr[duel.round]; if (d) flags.push([d, i ? '#3fa9ff' : '#ff4d6d', 'P' + (i + 1)]); });
  for (const [d, col, lab] of flags) { const sx = X(d); if (sx < -60 || sx > W + 60) continue; const h = Math.max(46, PPM * 3.4); c.fillStyle = '#eee'; c.fillRect(sx - 1.5, GG - h, 3, h); c.fillStyle = col; c.beginPath(); c.moveTo(sx + 1.5, GG - h); c.lineTo(sx + 34, GG - h + 9); c.lineTo(sx + 1.5, GG - h + 18); c.fill(); txt(c, lab, sx + 4, GG - h - 10, 11, '#fff', 'left', 900); }
}
function drawDeco(c, W) {
  const x0 = R.cam.x - 10, x1 = x0 + W / PPM + 20, sp = 11;
  for (let k = Math.floor(x0 / sp); k < x1 / sp; k++) {
    const h = hash(k * 977 + 3); if (h < 0.45 || k < 1) continue;
    const wx = k * sp + h * 6, b = BIOMES[biomeAt(wx)].id, sx = X(wx), s = PPM * (0.8 + hash(k) * 0.7);
    if (sx < -80 || sx > W + 80) continue;
    if (b === 'meadow') { c.fillStyle = '#6b4a2a'; c.fillRect(sx - s * 0.12, GG - s * 2.2, s * 0.24, s * 2.2); c.fillStyle = '#3c9a3e'; c.beginPath(); c.arc(sx, GG - s * 2.6, s * 1.05, 0, TAU); c.fill(); c.fillStyle = '#52b84f'; c.beginPath(); c.arc(sx - s * 0.3, GG - s * 2.85, s * 0.6, 0, TAU); c.fill(); }
    else if (b === 'canyon') { c.fillStyle = '#3d8a4a'; c.beginPath(); c.roundRect(sx - s * 0.22, GG - s * 2.2, s * 0.44, s * 2.2, s * 0.22); c.fill(); c.beginPath(); c.roundRect(sx - s * 0.75, GG - s * 1.6, s * 0.3, s * 0.9, s * 0.15); c.fill(); c.fillRect(sx - s * 0.75, GG - s * 0.9, s * 0.6, s * 0.22); c.beginPath(); c.roundRect(sx + s * 0.45, GG - s * 1.9, s * 0.3, s * 0.8, s * 0.15); c.fill(); c.fillRect(sx + s * 0.15, GG - s * 1.2, s * 0.6, s * 0.22); }
    else if (b === 'snow') { c.fillStyle = '#5a3a2a'; c.fillRect(sx - s * 0.1, GG - s * 0.6, s * 0.2, s * 0.6); for (let q = 0; q < 3; q++) { const y = GG - s * (0.5 + q * 0.75), w = s * (1 - q * 0.25); c.fillStyle = '#2f6a5a'; c.beginPath(); c.moveTo(sx - w, y); c.lineTo(sx, y - s * 1.1); c.lineTo(sx + w, y); c.fill(); c.fillStyle = '#f4f8ff'; c.beginPath(); c.moveTo(sx - w * 0.45, y - s * 0.6); c.lineTo(sx, y - s * 1.1); c.lineTo(sx + w * 0.45, y - s * 0.6); c.fill(); } }
    else if (b === 'city') { c.fillStyle = '#5a5a70'; c.fillRect(sx - 2, GG - s * 3, 4, s * 3); c.fillRect(sx, GG - s * 3, s * 0.6, 3); const gl = c.createRadialGradient(sx + s * 0.6, GG - s * 2.9, 0, sx + s * 0.6, GG - s * 2.9, s * 1.4); gl.addColorStop(0, 'rgba(255,220,140,.7)'); gl.addColorStop(1, 'rgba(255,220,140,0)'); c.fillStyle = gl; c.beginPath(); c.arc(sx + s * 0.6, GG - s * 2.9, s * 1.4, 0, TAU); c.fill(); c.fillStyle = '#fff2c0'; c.beginPath(); c.arc(sx + s * 0.6, GG - s * 2.85, s * 0.14, 0, TAU); c.fill(); }
    else { c.fillStyle = '#9a9cae'; c.beginPath(); c.ellipse(sx, GG + 1, s * 1.1, s * 0.22, 0, 0, TAU); c.fill(); c.fillStyle = '#c8cad6'; c.beginPath(); c.ellipse(sx, GG + 1, s * 0.8, s * 0.12, 0, 0, TAU); c.fill(); }
  }
}
function drawCannon(c) {
  const s = PPM, cx = X(0), cy = Y(0), r = R, a = r.ang * Math.PI / 180, rc = r.recoil * 0.5;
  // bục xiếc
  c.fillStyle = '#7a2440'; c.beginPath(); c.roundRect(cx - s * 4.2, cy - s * 0.9, s * 7, s * 0.9, s * 0.2); c.fill();
  for (let k = 0; k < 7; k++) { c.fillStyle = k % 2 ? '#ffd23f' : '#e8323c'; c.beginPath(); c.moveTo(cx - s * 4.2 + k * s, cy - s * 0.9); c.lineTo(cx - s * 3.2 + k * s, cy - s * 0.9); c.lineTo(cx - s * 3.7 + k * s, cy - s * 0.3); c.fill(); }
  // nòng
  c.save(); c.translate(cx, Y(2.4)); c.rotate(-a); c.translate(-rc * s, 0);
  const L = s * 4.1, R0 = s * 0.75, R1 = s * 0.95;
  const g = c.createLinearGradient(0, -R1, 0, R1); g.addColorStop(0, '#5a6a9a'); g.addColorStop(0.35, '#a8b8e8'); g.addColorStop(1, '#2a3050'); c.fillStyle = g;
  c.beginPath(); c.moveTo(-s * 1.2, -R0); c.lineTo(L, -R1); c.lineTo(L, R1); c.lineTo(-s * 1.2, R0); c.closePath(); c.fill();
  c.fillStyle = '#ffd23f'; for (const q of [0.15, 0.55]) c.fillRect(L * q, -R1 * (0.92 + q * 0.08), s * 0.32, R1 * 2 * (0.92 + q * 0.08));
  c.fillStyle = '#e8323c'; c.beginPath(); c.roundRect(L - s * 0.3, -R1 * 1.15, s * 0.55, R1 * 2.3, s * 0.12); c.fill();
  c.fillStyle = '#1a1a2a'; c.beginPath(); c.ellipse(L + s * 0.25, 0, s * 0.18, R1 * 0.85, 0, 0, TAU); c.fill();
  if (r.phase === 'aim' || r.phase === 'power') { const su = r.suit; c.fillStyle = su.helm; c.beginPath(); c.arc(L + s * 0.15, 0, R1 * 0.6, 0, TAU); c.fill(); c.fillStyle = 'rgba(30,40,80,.8)'; c.beginPath(); c.arc(L + s * 0.3, 0, R1 * 0.38, -1, 1); c.fill(); }
  c.beginPath(); c.arc(-s * 1.2, 0, R0, Math.PI / 2, Math.PI * 1.5); c.fillStyle = '#3a4570'; c.fill();
  c.restore();
  // bánh xe
  c.save(); c.translate(cx - s * 0.2, Y(1.2)); c.rotate(r.recoil * 0.6);
  c.fillStyle = '#5a3418'; c.beginPath(); c.arc(0, 0, s * 1.2, 0, TAU); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(0, 0, s * 1.0, 0, TAU); c.fill(); c.strokeStyle = '#8a5a28'; c.lineWidth = s * 0.14;
  for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(k * TAU / 8) * s, Math.sin(k * TAU / 8) * s); c.stroke(); }
  c.fillStyle = '#e8323c'; c.beginPath(); c.arc(0, 0, s * 0.28, 0, TAU); c.fill(); c.restore();
}
function drawObj(c, o, W) {
  const sx = X(o.x); if (sx < -120 || sx > W + 120 || o.dead) return;
  const s = PPM, b = BIOMES[biomeAt(o.x)].id;
  if (o.t === 'tramp') {
    const sq = (o.hitT > 0 ? Math.sin(o.hitT * Math.PI) * 0.35 : 0) * s, w = o.w * s / 2, top = Y(o.h) + sq;
    c.strokeStyle = '#3a3a4a'; c.lineWidth = Math.max(2, s * 0.15); c.beginPath(); c.moveTo(sx - w * 0.8, GG); c.lineTo(sx - w * 0.9, Y(o.h)); c.moveTo(sx + w * 0.8, GG); c.lineTo(sx + w * 0.9, Y(o.h)); c.stroke();
    c.fillStyle = '#1e1e2e'; c.beginPath(); c.moveTo(sx - w, Y(o.h)); c.quadraticCurveTo(sx, top + s * 0.45, sx + w, Y(o.h)); c.lineTo(sx + w, Y(o.h) - s * 0.1); c.quadraticCurveTo(sx, top + s * 0.3, sx - w, Y(o.h) - s * 0.1); c.fill();
    for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#ffffff' : b === 'city' ? '#b06bff' : b === 'snow' ? '#3fa9ff' : '#ff4d6d'; c.fillRect(sx - w + k * w / 4, Y(o.h) - s * 0.28, w / 4 + 0.5, s * 0.22); }
  } else if (o.t === 'tnt') {
    const w = o.w * s, h = o.h * s, x = sx - w / 2, y = GG - h;
    c.fillStyle = '#c0282e'; c.beginPath(); c.roundRect(x, y, w, h, w * 0.18); c.fill();
    c.fillStyle = '#8a1a20'; c.fillRect(x, y + h * 0.18, w, h * 0.1); c.fillRect(x, y + h * 0.72, w, h * 0.1);
    c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(sx, y + h * 0.32); c.lineTo(sx + w * 0.24, y + h * 0.64); c.lineTo(sx - w * 0.24, y + h * 0.64); c.fill(); c.fillStyle = '#1a1a1a'; c.fillRect(sx - 1, y + h * 0.42, 2, h * 0.13);
    c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, y); c.quadraticCurveTo(sx + w * 0.2, y - h * 0.3, sx + w * 0.35, y - h * 0.25); c.stroke();
    if ((demoT * 10 | 0) % 2) { c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(sx + w * 0.35, y - h * 0.25, Math.max(2, s * 0.14), 0, TAU); c.fill(); }
  } else if (o.t === 'hay') {
    const w = o.w * s / 2, h = o.h * s;
    if (b === 'city') { for (let k = 0; k < 3; k++) { c.fillStyle = '#2a2a33'; c.beginPath(); c.ellipse(sx, GG - h * (0.17 + k * 0.3), w * 0.8, h * 0.16, 0, 0, TAU); c.fill(); c.fillStyle = '#555566'; c.beginPath(); c.ellipse(sx, GG - h * (0.17 + k * 0.3) - h * 0.04, w * 0.45, h * 0.07, 0, 0, TAU); c.fill(); } }
    else if (b === 'moon') { c.fillStyle = '#8c8ea0'; c.beginPath(); c.moveTo(sx - w, GG); c.lineTo(sx - w * 0.6, GG - h * 0.8); c.lineTo(sx + w * 0.1, GG - h); c.lineTo(sx + w * 0.8, GG - h * 0.5); c.lineTo(sx + w, GG); c.fill(); c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(sx - w * 0.6, GG - h * 0.8); c.lineTo(sx + w * 0.1, GG - h); c.lineTo(sx, GG - h * 0.6); c.fill(); }
    else { const col = b === 'snow' ? ['#ffffff', '#cfe0f8'] : ['#f2cf5a', '#c8952a']; c.fillStyle = col[1]; c.beginPath(); c.ellipse(sx, GG, w, h, 0, Math.PI, 0); c.fill(); c.fillStyle = col[0]; c.beginPath(); c.ellipse(sx - w * 0.1, GG - h * 0.08, w * 0.85, h * 0.88, 0, Math.PI, 0); c.fill(); if (b !== 'snow') { c.strokeStyle = 'rgba(150,100,20,.5)'; c.lineWidth = 1.5; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(sx + k * w * 0.22, GG - h * 0.85 + Math.abs(k) * h * 0.1); c.lineTo(sx + k * w * 0.26, GG - h * 0.2); c.stroke(); } } }
  } else if (o.t === 'ring') {
    const y = Y(o.y), h = o.h * s / 2, w = Math.max(5, h * 0.42), sh = (demoT * 3) % 1;
    c.save(); c.shadowColor = 'rgba(255,210,60,.8)'; c.shadowBlur = 14; c.strokeStyle = '#ffd23f'; c.lineWidth = Math.max(4, s * 0.35); c.beginPath(); c.ellipse(sx, y, w, h, 0, 0, TAU); c.stroke(); c.restore();
    c.strokeStyle = '#fff6c0'; c.lineWidth = Math.max(1.5, s * 0.1); c.beginPath(); c.ellipse(sx, y, w, h, 0, -Math.PI / 2 + sh * TAU, -Math.PI / 2 + sh * TAU + 1); c.stroke();
  } else if (o.t === 'balloon') {
    const y = Y(o.y) + Math.sin(demoT * 2 + o.x) * s * 0.2, r = Math.max(6, s * 0.85), col = BCOL[o.c];
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(sx, y + r * 1.15); c.quadraticCurveTo(sx + r * 0.4, y + r * 2, sx, y + r * 2.8); c.stroke();
    c.fillStyle = col; c.beginPath(); c.ellipse(sx, y, r * 0.85, r * 1.05, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(sx - r * 0.18, y + r * 1.2); c.lineTo(sx + r * 0.18, y + r * 1.2); c.lineTo(sx, y + r * 1.0); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(sx - r * 0.3, y - r * 0.4, r * 0.2, r * 0.32, -0.4, 0, TAU); c.fill();
  } else if (o.t === 'coin') {
    const y = Y(o.y), r = Math.max(4, s * 0.42), sq = Math.abs(Math.sin(demoT * 4 + o.x));
    c.fillStyle = '#c98a00'; c.beginPath(); c.ellipse(sx, y, r * (0.3 + sq * 0.7), r, 0, 0, TAU); c.fill(); c.fillStyle = '#ffcf3f'; c.beginPath(); c.ellipse(sx, y, r * (0.3 + sq * 0.7) * 0.78, r * 0.78, 0, 0, TAU); c.fill();
  }
}
function drawFlyer(c) {
  const r = R, p = r.p, su = r.suit;
  if (r.phase === 'aim' || r.phase === 'power') return;
  const s = Math.max(PPM, 20) * 0.95, x = X(p.x), y = Y(p.y + 0.9);
  const ang = p.onGround ? (p.vx > 1 ? -Math.PI / 2 + Math.sin(p.spin) * 0.15 : -Math.PI / 2) : p.gliding ? Math.atan2(-p.vy, p.vx) * 0.5 : Math.atan2(-p.vy, p.vx) + (r.t < 0.35 ? 0 : Math.sin(p.spin) * 0.6);
  // khăn choàng
  const tr = r.trail; tr.unshift([x, y]); if (tr.length > 9) tr.pop();
  c.strokeStyle = su.trim; c.lineWidth = s * 0.22; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); for (let k = 1; k < tr.length; k++) c.lineTo(tr[k][0] - k * 2 + Math.sin(demoT * 18 + k) * 2, tr[k][1] + Math.cos(demoT * 15 + k) * 2); c.stroke();
  c.save(); c.translate(x, y); c.rotate(ang);
  const fl = Math.sin(demoT * (p.gliding ? 4 : 16)) * (p.gliding ? 0.1 : 0.6), L = (a, b, ex, ey, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a, b); c.lineTo(ex, ey); c.stroke(); };
  if (p.gliding) { c.fillStyle = shade(su.suit, -0.15); c.globalAlpha = 0.85; c.beginPath(); c.moveTo(s * 0.4, -s * 0.2); c.lineTo(s * 0.1, -s * 1.5); c.lineTo(-s * 0.9, -s * 0.35); c.lineTo(-s * 0.9, s * 0.35); c.lineTo(s * 0.1, s * 1.5); c.lineTo(s * 0.4, s * 0.2); c.closePath(); c.fill(); c.globalAlpha = 1; }
  if (r.boostT > 0) { const fl2 = s * (0.8 + Math.random() * 0.5); const g = c.createLinearGradient(-s * 0.6, 0, -s * 0.6 - fl2, 0); g.addColorStop(0, '#fff6c0'); g.addColorStop(0.4, '#ff9a2a'); g.addColorStop(1, 'rgba(255,60,20,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-s * 0.5, -s * 0.22); c.lineTo(-s * 0.6 - fl2, 0); c.lineTo(-s * 0.5, s * 0.22); c.fill(); c.fillStyle = '#556'; c.fillRect(-s * 0.6, -s * 0.25, s * 0.5, s * 0.5); }
  const arm = p.gliding ? [s * 0.1, -s * 1.25, s * 0.1, s * 1.25] : [s * 0.6 + fl * s * 0.3, -s * 0.6 - fl * s * 0.4, s * 0.55 - fl * s * 0.3, s * 0.65 + fl * s * 0.4];
  const leg = p.gliding ? [-s * 0.95, -s * 0.3, -s * 0.95, s * 0.3] : [-s * 1.0, -s * 0.25 - fl * s * 0.3, -s * 1.0, s * 0.3 + fl * s * 0.3];
  L(s * 0.25, -s * 0.12, arm[0], arm[1], s * 0.2, su.suit); L(s * 0.25, s * 0.12, arm[2], arm[3], s * 0.2, su.suit);
  L(-s * 0.35, -s * 0.12, leg[0], leg[1], s * 0.24, shade(su.suit, -0.2)); L(-s * 0.35, s * 0.12, leg[2], leg[3], s * 0.24, shade(su.suit, -0.2));
  c.fillStyle = '#1b1b25'; for (const [ex, ey] of [[leg[0], leg[1]], [leg[2], leg[3]]]) { c.beginPath(); c.arc(ex, ey, s * 0.14, 0, TAU); c.fill(); }
  c.fillStyle = '#ffffff'; for (const [ex, ey] of [[arm[0], arm[1]], [arm[2], arm[3]]]) { c.beginPath(); c.arc(ex, ey, s * 0.11, 0, TAU); c.fill(); }
  c.fillStyle = su.suit; c.beginPath(); c.roundRect(-s * 0.5, -s * 0.28, s * 0.95, s * 0.56, s * 0.28); c.fill();
  c.fillStyle = su.trim; c.fillRect(-s * 0.2, -s * 0.28, s * 0.14, s * 0.56); c.beginPath(); c.arc(s * 0.05, 0, s * 0.1, 0, TAU); c.fill();
  c.fillStyle = su.helm; c.beginPath(); c.arc(s * 0.62, 0, s * 0.34, 0, TAU); c.fill();
  c.fillStyle = 'rgba(25,35,70,.85)'; c.beginPath(); c.arc(s * 0.7, 0, s * 0.22, -1.2, 1.2); c.fill();
  c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(s * 0.55, -s * 0.14, s * 0.08, 0, TAU); c.fill();
  c.restore();
}
function drawAim(c, W, H) {
  const r = R, u = ST.u;
  // vệt dự đoán
  if (r.phase === 'aim' || r.phase === 'power') {
    const a = r.ang * Math.PI / 180, m = muzzle(r.ang), v = r.S.speed * (r.phase === 'power' ? powerMul(r.pow) : 0.8);
    c.fillStyle = 'rgba(255,255,255,.7)';
    for (let k = 1; k < 14; k++) { const t = k * 0.05, x = m.x + Math.cos(a) * v * t, y = m.y + Math.sin(a) * v * t - 0.5 * 15.5 * t * t; c.globalAlpha = 1 - k / 14; c.beginPath(); c.arc(X(x), Y(y), 4, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    // đồng hồ góc
    const cx = X(0), cy = Y(2.4), rr = PPM * 6.2;
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, rr, -75 * Math.PI / 180, -15 * Math.PI / 180); c.stroke();
    c.strokeStyle = 'rgba(47,208,122,.75)'; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, rr, -50 * Math.PI / 180, -38 * Math.PI / 180); c.stroke();
    txt(c, Math.round(r.ang) + '°', cx + Math.cos(-a) * (rr + 22), cy + Math.sin(-a) * (rr + 22), 15 * u, '#fff', 'center', 900);
  }
  if (r.demo) return;
  const msg = r.phase === 'aim' ? T('Chạm để CHỐT GÓC', 'Tap to LOCK ANGLE') : r.phase === 'power' ? T('Chạm để BẮN!', 'Tap to FIRE!') : '';
  if (msg) txt(c, msg, W / 2, H - (Hub.isTouch ? 170 : 120) * u - (Hub.safe ? Hub.safe.b || 0 : 0), 24 * u, r.phase === 'power' ? '#ffd23f' : '#fff', 'center', 900);
  if (r.phase === 'power') {
    const bw = Math.min(W * 0.7, 420), bh = 22 * u, bx = W / 2 - bw / 2, by = H - (Hub.isTouch ? 120 : 70) * u - (Hub.safe ? Hub.safe.b || 0 : 0);
    pill(c, bx - 4, by - 4, bw + 8, bh + 8, 'rgba(10,12,30,.6)');
    const g = c.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, '#2fd07a'); g.addColorStop(0.6, '#ffd23f'); g.addColorStop(0.95, '#ff5a2a'); g.addColorStop(1, '#ff2a6a');
    c.fillStyle = g; c.beginPath(); c.roundRect(bx, by, Math.max(bh, bw * r.pow), bh, bh / 2); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx + bw * 0.96, by - 6); c.lineTo(bx + bw * 0.96, by + bh + 6); c.stroke();
    txt(c, T('LỰC', 'POWER'), bx, by - 14 * u, 12 * u, '#fff', 'left', 900); txt(c, T('HOÀN HẢO', 'PERFECT'), bx + bw, by - 14 * u, 11 * u, '#ffd23f', 'right', 900);
  }
}
function hud(c, W, H) {
  const r = R, u = ST.u, sa = Hub.safe || { t: 0, l: 0, r: 0, b: 0 }, top = 12 + sa.t;
  if (r.demo) return;
  if (r.phase === 'fly' || r.phase === 'done') {
    txt(c, fmt(r.p.x) + ' m', W / 2, top + 26 * u, 34 * u, '#fff', 'center', 900);
    txt(c, T('Cao ', 'Alt ') + Math.round(r.p.y) + ' m · ' + Math.round(Math.hypot(r.p.vx, r.p.vy) * 3.6) + ' km/h', W / 2, top + 56 * u, 13 * u, '#e8f0ff', 'center', 800);
    // tài nguyên
    const rx = W - 14 - sa.r;
    pill(c, rx - 96 * u, top, 96 * u, 30 * u); txt(c, '🪙 ' + r.st.coins, rx - 48 * u, top + 15 * u, 15 * u, '#ffd23f', 'center', 900, false);
    if (!Hub.isTouch) {
      pill(c, rx - 96 * u, top + 36 * u, 96 * u, 30 * u); txt(c, '🚀 ×' + r.rockets, rx - 48 * u, top + 51 * u, 15 * u, r.rockets ? '#fff' : '#888', 'center', 900, false);
      if (r.S.glide) { pill(c, rx - 96 * u, top + 72 * u, 96 * u, 14 * u); c.fillStyle = r.p.gliding ? '#7ad7ff' : '#4aa8e0'; c.beginPath(); c.roundRect(rx - 94 * u, top + 74 * u, Math.max(10 * u, 92 * u * r.p.glideT / r.S.glide), 10 * u, 5 * u); c.fill(); }
    }
    touchLabels();
  }
  if (ON) { const f = foeSt(), lab = T('Lượt ', 'Shot ') + Math.min(3, ON.k + 1) + '/3 · ' + T('Bạn ', 'You ') + fmt(sumD(ON.ds)) + ' · ' + NET.foeName.slice(0, 8) + ' ' + fmt(sumD(f.ds)); const w = Math.min(W - 64 - sa.l - 120 * u, 300 * u); pill(c, 64 + sa.l, top, w, 30 * u, NET.me ? 'rgba(63,169,255,.6)' : 'rgba(255,77,109,.6)'); txt(c, lab, 64 + sa.l + w / 2, top + 15 * u, 12 * u, '#fff', 'center', 900, false); }
  else if (duel) { const lab = T('Người ', 'Player ') + (duel.turn + 1) + ' · ' + T('lượt ', 'round ') + (duel.round + 1) + '/3'; pill(c, 64 + sa.l, top, 150 * u, 30 * u, duel.turn ? 'rgba(63,169,255,.6)' : 'rgba(255,77,109,.6)'); txt(c, lab, 64 + sa.l + 75 * u, top + 15 * u, 13 * u, '#fff', 'center', 900, false); }
  else if (r.phase === 'aim' || r.phase === 'power') {
    const ms = activeMissions(), x = 64 + sa.l, w = Math.min(W - x - 14, 330 * u);
    ms.forEach((i, k) => { pill(c, x, top + k * 30 * u, w, 26 * u); txt(c, '◎ ' + missionText(MISSIONS[i], T), x + 10 * u, top + k * 30 * u + 13 * u, 12 * u, '#e8f0ff', 'left', 800, false); });
  }
}
function render(dt) {
  const c = ST.ctx, W = ST.W, H = ST.H; ST.reset();
  if (!R) return;
  camera(dt || 0.016);
  const [ox, oy] = FX.offset(); c.save(); c.translate(ox, oy);
  drawBackdrop(c, W, H); drawGround(c, W, H); drawDeco(c, W);
  for (const o of R.objs) drawObj(c, o, W);
  if (R.cam.x < 12) drawCannon(c);
  // hạt trong thế giới
  c.save(); c.translate(X(0), GG); c.scale(PPM, -PPM); WFX.draw(c); c.restore();
  // bóng người bay
  if (R.phase === 'fly' || R.phase === 'done') { const sx = X(R.p.x), k = clamp(1 - R.p.y / 40, 0.15, 1); c.fillStyle = 'rgba(0,0,0,' + 0.25 * k + ')'; c.beginPath(); c.ellipse(sx, GG + 2, PPM * 0.9 * k + 3, PPM * 0.2 * k + 1, 0, 0, TAU); c.fill(); }
  drawGhost(c, W);
  drawFlyer(c);
  if (R.p.y > (GG + 40) / PPM) { const sx = X(R.p.x); txt(c, '▲ ' + Math.round(R.p.y) + ' m', sx, 90, 14, '#fff', 'center', 900); }
  drawAim(c, W, H);
  c.restore();
  hud(c, W, H);
  FX.drawText(c);
  if (FX.flash) { c.fillStyle = 'rgba(255,240,200,' + FX.flash * 0.6 + ')'; c.fillRect(0, 0, W, H); }
}
// ---------- Menu ----------
const TABS = [['play', 'Phóng', 'Launch'], ['shop', 'Nâng cấp', 'Upgrades'], ['duo', '2 người', '2 players']];
function menu() {
  mode = 'menu'; Hub.idle = true; show('menu'); $('back').hidden = true; buildTouch(false); duel = null; ON = null;
  if (!R || !R.demo) demoRestart();
  $('logo').textContent = T('NGƯỜI ĐẠN PHÁO', 'CANNON FLYER');
  $('tag').textContent = T('Chui vào nòng, châm ngòi – bay tới tận Mặt Trăng!', 'Climb in, light the fuse – fly all the way to the Moon!');
  $('chips').innerHTML = '<span class="k-chip">' + coinSvg + fmt(P.coins) + '</span><span class="k-chip">🏁 ' + fmt(P.best) + ' m</span><span class="k-chip">🎖 ' + esc(T(RANKS[rank()], RANKS_EN[rank()])) + '</span>';
  $('tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" aria-pressed="' + (P.tab === t[0]) + '">' + T(t[1], t[2]) + '</button>').join('');
  let h = '';
  if (P.tab === 'play') {
    const ms = activeMissions();
    h += '<p class="k-h">' + T('Nhiệm vụ', 'Missions') + ' · ' + P.done.length + '/' + MISSIONS.length + '</p><div class="k-achs">' + (ms.length ? ms.map((i) => '<div class="k-ach on"><span>🎯</span><div><b>' + esc(missionText(MISSIONS[i], T)) + '</b><small>' + T('Thưởng ', 'Reward ') + mReward(i) + ' ' + T('xu', 'coins') + '</small></div></div>').join('') : '<div class="k-ach on"><span>👑</span><div><b>' + T('Đã xong mọi nhiệm vụ!', 'All missions complete!') + '</b></div></div>') + '</div>';
    h += '<p class="k-h">' + T('Vùng đất', 'Lands') + '</p><div class="lands">' + BIOMES.map((b, i) => '<div class="land' + (P.reached >= i ? ' on' : '') + '" style="--c1:' + b.sky[0] + ';--c2:' + b.ground + '"><b>' + (P.reached >= i ? esc(T(b.name, b.name_en)) : '🔒') + '</b><small>' + fmt(b.at) + ' m</small></div>').join('') + '</div>';
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="play">' + T('💥 CHÂM NGÒI', '💥 LIGHT THE FUSE') + '</button></div>';
  } else if (P.tab === 'shop') {
    h += '<div class="k-shop">' + UPG.map((u) => { const lv = P.up[u.id] || 0, cost = upCost(u, lv); return '<div class="k-item"><b>' + u.icon + ' ' + esc(T(u.name, u.name_en)) + '</b>' + (lv >= u.max ? '<button class="k-buy eq" disabled>MAX</button>' : '<button class="k-buy" data-up="' + u.id + '"' + (P.coins < cost ? ' disabled' : '') + '>' + coinSvg + fmt(cost) + '</button>') + '<div class="k-lvl">' + Array.from({ length: u.max }, (_, i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div><small>' + esc(T(u.d, u.d_en)) + '</small></div>'; }).join('') + '</div>';
    h += '<p class="k-h">' + T('Bộ đồ diễn', 'Costumes') + '</p><div class="suits">' + SUITS.map((s) => { const own = P.suits.includes(s.id), on = P.suit === s.id; return '<button class="suit' + (on ? ' on' : '') + '" data-suit="' + s.id + '"' + (!own && P.coins < s.cost ? ' disabled' : '') + '><i style="--a:' + s.suit + ';--b:' + s.trim + ';--h:' + s.helm + '"></i><b>' + esc(T(s.name, s.name_en)) + '</b><small>' + (on ? T('Đang mặc', 'Wearing') : own ? T('Mặc', 'Wear') : coinSvg + fmt(s.cost)) + '</small></button>'; }).join('') + '</div>';
  } else {
    h += '<p class="k-note">' + T('Hai người thay phiên bắn, mỗi người 3 lượt trên cùng một địa hình, cùng bộ nâng cấp. Tổng quãng bay xa hơn thắng!', 'Two players alternate, 3 shots each on the same terrain with the same gear. Longest total distance wins!') + '</p>';
    h += '<div class="k-achs"><div class="k-ach on"><span>🔴</span><div><b>' + T('Người 1', 'Player 1') + '</b><small>' + T('Bộ đồ Xiếc đỏ', 'Big top red suit') + '</small></div></div><div class="k-ach on"><span>🔵</span><div><b>' + T('Người 2', 'Player 2') + '</b><small>' + T('Bộ đồ Sao xanh', 'Blue star suit') + '</small></div></div></div>';
    const NETB = NET.supported;
    if (NETB) h += '<p class="k-note">' + T('🌐 Online: mỗi người một máy, bắn cùng lúc trên cùng địa hình, 3 lượt – thấy bóng đối thủ bay bên cạnh.', '🌐 Online: one device each, both fire at once on the same terrain, 3 shots – watch your rival\'s ghost fly beside you.') + '</p>';
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="duo"' + (NETB ? ' style="flex:1 1 170px;min-width:0;max-width:320px;padding:0 14px"' : '') + '>' + T('▶ BẮT ĐẦU ĐẤU', '▶ START DUEL') + '</button>' + (NETB ? '<button class="k-go" data-go="online" style="background:linear-gradient(#5ab8ff,#2f6ff0);flex:1 1 170px;min-width:0;max-width:320px;padding:0 14px">🌐 Online</button>' : '') + '</div>';
  }
  $('panel').innerHTML = h;
  $('note').innerHTML = Hub.isTouch ? T('Chạm màn hình: chốt góc → chốt lực. Khi bay: 🚀 đẩy, giữ 🪂 để lượn.', 'Tap the screen: lock angle → lock power. In flight: 🚀 boost, hold 🪂 to glide.') : T('<kbd>Space</kbd> / chuột: chốt góc → bắn · bay: <kbd>Space</kbd> tên lửa · giữ <kbd>Shift</kbd>/<kbd>↓</kbd> để lượn', '<kbd>Space</kbd> / click: lock angle → fire · flying: <kbd>Space</kbd> rocket · hold <kbd>Shift</kbd>/<kbd>↓</kbd> to glide');
}
$('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; sfx.click(); P.tab = b.dataset.tab; P.save(); menu(); };
$('panel').onclick = (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; sfx.click(); const d = t.dataset;
  if (d.go === 'play') startShot();
  else if (d.go === 'duo') startDuel();
  else if (d.go === 'online') { if (NET.active) NET.ready(); else NET.open(); }
  else if (d.up) { const u = UPG.find((q) => q.id === d.up), lv = P.up[u.id] || 0, cost = upCost(u, lv); if (P.coins >= cost && lv < u.max) { P.coins -= cost; P.up[u.id] = lv + 1; P.save(); sfx.coin(); if (UPG.every((q) => (P.up[q.id] || 0) >= q.max)) ach('maxed'); menu(); } }
  else if (d.suit) { const s = SUITS.find((q) => q.id === d.suit); if (!P.suits.includes(s.id)) { if (P.coins < s.cost) return; P.coins -= s.cost; P.suits.push(s.id); sfx.coin(); } P.suit = s.id; P.save(); menu(); }
};
function toMenu() { if (ON && NET.active) NET.leave(true); ON = null; closeResult(); FX.clear(); WFX.clear(); R = null; menu(); }
$('back').onclick = () => { sfx.click(); toMenu(); };
Hub.onBack(() => { if (mode === 'play') { toMenu(); return true; } return false; });
Hub.on('restart', () => { if (ON) return; if (mode === 'play' && R && !R.demo) { closeResult(); if (duel) startDuel(); else startShot(); } });
run(update, render);
menu();
window.__t = { get mode() { return mode; }, get R() { return R; }, get ON() { return ON; }, net: NET, P, startShot, startDuel, act() { actHit = true; }, fire, menu };
