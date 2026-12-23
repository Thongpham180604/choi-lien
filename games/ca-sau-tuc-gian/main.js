// Cá Sấu Tức Giận – cầm miếng thịt đút vào miệng cá sấu đang há, rút tay ra trước khi hàm đớp lại.
import * as L from './logic.js';
import { createOnline } from './net2p.js';
import { paintScene, waterFx, SCENES, drawDock, drawBin, drawCrate, drawItem, drawArm, drawHandBack, drawHandFront, drawCroc, drawUpperJawOver, drawTimer, drawBubble, rr, GLOVE_LOOK } from './draw.js';
import { sfx, ambient, ambientTick } from './audio.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const app = $('app'), area = $('area'), cv = $('cv'), ctx = cv.getContext('2d');

// ---------- Lưu tiến độ ----------
const DEF = { coins: 0, gl: ['bare'], sk: ['green'], glove: 'bare', skin: 'green', stars: {}, reach: 1, feeds: 0, bites: 0, best: 0 };
let S = Object.assign({}, DEF, Hub.get('save', {}) || {});
function save() { Hub.set('save', S); }
function gloveDef(id) { return L.GLOVES.find((g) => g.id === id) || L.GLOVES[0]; }
function skinDef(id) { return L.SKINS.find((g) => g.id === id) || L.SKINS[0]; }
function totalStars() { return Object.values(S.stars).reduce((a, b) => a + b, 0); }

// ---------- Canvas ----------
let W = 0, H = 0, DPR = 1, bg = null, bgOld = null, bgFade = 0, bgZone = -1;
let horizon = 60, dockH = 120, hudH = 56;
function resize() {
  const r = area.getBoundingClientRect();
  if (!r.width || !r.height) return;
  W = r.width; H = r.height; DPR = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  metrics();
  bg = null;
  if (run) run.sides.forEach((sd) => layoutSide(sd, run.sides.length)); else layoutDemo();
}
new ResizeObserver(resize).observe(area);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
Hub.on('safearea', resize);
function metrics() {
  const sa = Hub.safe || { t: 0, b: 0 };
  hudH = (H < 460 ? 46 : 58) + sa.t + (run && run.mode === 'duel' && W / 2 < 330 ? 40 : 0);
  dockH = clamp(H * 0.17, 74, 150) + sa.b;
  const hz = hudH + (H < 460 ? 0 : 6);
  if (hz !== horizon) bg = null;
  horizon = hz;
}
function ensureBg(zone) {
  if (bg && bgZone === zone && bg.width === cv.width && bg.height === cv.height) return;
  if (bg && bgZone !== zone && bg.width === cv.width) { bgOld = bg; bgFade = 1; }
  bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
  const b = bg.getContext('2d'); b.setTransform(DPR, 0, 0, DPR, 0, 0);
  paintScene(b, W, H, zone, horizon, 11 + zone * 31);
  bgZone = zone;
}

// ---------- Trạng thái chung ----------
let screen = 'menu', run = null, tm = 0, shake = 0, flash = 0, flashCol = '255,40,40', parts = [], texts = [];
let demo = null;
let rng = L.rng32((Date.now() & 0xffffff) + 1);

function newSide(i, n, mode) {
  return {
    i, mode, crocs: [], cfg: null, x0: 0, x1: W, cx: W / 2,
    hand: { x: W / 2, y: H, vx: 0, vy: 0, item: null, fuse: 0, refill: 0.5, pop: 0, sw: 0, swv: 0, ang: 0, armor: 0, broken: false, held: null, heldT: 0, bandage: false, soot: 0, grip: 1, kick: 0 },
    tx: 0, ty: 0, active: false, ptr: null, kb: false,
    queue: [], score: 0, feeds: 0, combo: 0, bestCombo: 0, strikes: 0, daring: 0, closeN: 0, coins: 0, golds: 0,
    patience: L.PATIENCE, alive: true, won: false, reason: '', sleeve: n > 1 ? (i ? '#e8803a' : '#3f7fd6') : '#5b6fd6',
    restX: 0, restY: 0, hs: 1, binX: 0, binY: 0, binR: 30, crateX: 0, crateY: 0, binHot: 0
  };
}
function layoutSide(sd, n) {
  n = n || 1;
  sd.x0 = n > 1 ? (sd.i ? W / 2 : 0) : 0; sd.x1 = n > 1 ? (sd.i ? W : W / 2) : W; sd.cx = (sd.x0 + sd.x1) / 2;
  placeCrocs(sd.crocs, sd.x0, sd.x1);
  const adult = Math.max(0.4, ...sd.crocs.map((c) => c.ts / (L.KINDS[c.kind].size)));
  sd.hs = clamp(adult * 0.92, 0.55, 1.15);
  sd.restX = sd.cx; sd.restY = H - dockH * 0.42;
  sd.binR = clamp(26 * sd.hs + 6, 22, 38);
  const w = sd.x1 - sd.x0;
  sd.binX = sd.x0 + Math.max(sd.binR + 12, w * 0.12) + (Hub.safe ? (sd.i === 0 ? Hub.safe.l : 0) : 0); sd.binY = H - dockH * 0.5 - (Hub.safe ? Hub.safe.b / 2 : 0);
  sd.crateX = sd.x1 - Math.max(sd.binR * 1.5 + 12, w * 0.13) - (Hub.safe && (n === 1 || sd.i === 1) ? Hub.safe.r : 0); sd.crateY = sd.binY + 4;
  if (!sd.active) { sd.tx = sd.restX; sd.ty = sd.restY; }
}
function placeCrocs(crocs, x0, x1) {
  const n = crocs.length, w = x1 - x0, top = horizon, bot = H - dockH;
  if (!n) return;
  const hasK = crocs.some((c) => c.kind === 'k'), HT = 362 * (hasK ? 1.12 : 1);
  const rows = n >= 2 && (bot - top) > w * 1.15;
  if (rows) { // màn dọc: xếp so le hai hàng (hàng sau nhỏ hơn một chút) để cá sấu to hơn, lấp kín mặt nước
    const kf = Math.max(...crocs.filter((c, i) => (n === 2 ? i === 1 : i === 1)).map((c) => L.KINDS[c.kind].size));
    const gap = (n === 2 ? 255 : 300) * Math.max(1, kf);
    const s = Math.min((bot - top - 8) / (HT + gap), n === 2 ? w * 0.6 / 250 : w * 0.5 / 250 * 1.04, 1.3);
    const slack = Math.max(0, bot - top - (HT + gap) * s);
    const pos = n === 2 ? [[0.31, 0], [0.69, 1]] : [[0.25, 0], [0.5, 1], [0.75, 0]];
    crocs.forEach((c, i) => {
      const k = L.KINDS[c.kind].size, back = pos[i][1] === 0, cs = s * k * (back ? 0.92 : 1);
      c.ts = cs; c.tx = x0 + w * pos[i][0];
      c.ty = bot - 112 * s - slack * 0.3 + (1 - k) * 70 * s - (back ? gap * s : 0);
      if (c.x == null) { c.x = c.tx; c.y = c.ty; c.s = c.ts; }
    });
    return;
  }
  const sH = (bot - top - 8) / HT;
  const sW = n === 1 ? w * 0.86 / 270 : n === 2 ? w * 0.98 / 520 : w * 1.02 / 640;
  const s = Math.min(sH, sW, 1.5);
  const slack = Math.max(0, bot - top - HT * s);
  crocs.forEach((c, i) => {
    const k = L.KINDS[c.kind].size, cs = s * k;
    c.ts = cs;
    c.tx = x0 + w * (i + 0.5) / n;
    c.ty = bot - 112 * s - slack * 0.38 + (1 - k) * 70 * s - (n === 3 && i !== 1 ? 20 * s : 0);
    if (c.x == null) { c.x = c.tx; c.y = c.ty; c.s = c.ts; }
  });
}

// ---------- Âm thanh, hiệu ứng ----------
function burst(x, y, n, o) {
  for (let i = 0; i < n; i++) {
    const a = o.ang != null ? o.ang + rand(-o.spread || -1, o.spread || 1) : rand(0, TAU), sp = rand(o.v0 || 60, o.v1 || 260);
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.g == null ? 500 : o.g, life: rand(o.l0 || 0.4, o.l1 || 0.9), t: 0, r: rand(o.r0 || 2, o.r1 || 5), col: o.cols ? o.cols[i % o.cols.length] : o.col || '#fff', type: o.type || 'dot', rot: rand(0, TAU), vr: rand(-8, 8), item: o.item, drag: o.drag || 0 });
  }
}
function say(x, y, txt, col, size, life) { texts.push({ x, y, txt, col: col || '#fff', size: size || 22, t: 0, life: life || 1.1 }); }
function addShake(v) { if (!Hub.reducedMotion) shake = Math.max(shake, v); }

// ---------- Màn chơi ----------
function startRun(p) {
  hideScreens();
  if (p.net) rng = L.rng32((p.seed % 0xffffff) + 1);
  run = { net: !!p.net, mode: p.mode, level: p.level || 0, turn: p.turn || 0, prev: p.prev || null, state: 'intro', time: 0, t: 0, hitstop: 0, slow: 1, slowT: 0, endT: 0, zone: 0, tick: 0, startT: 0 };
  const n = p.mode === 'duel' && !p.net ? 2 : 1;
  run.sides = [];
  for (let i = 0; i < n; i++) {
    const sd = newSide(i, n, p.mode);
    sd.cfg = p.mode === 'campaign' ? L.applyDiff(L.levelCfg(p.level), S.diff ?? 1) : p.mode === 'duel' ? L.duelCfg(0) : L.applyDiff(L.endlessCfg(0), S.diff ?? 1);
    sd.crocs = sd.cfg.crocs.map((spec, k) => mkCroc(spec, 0.5 + k * 0.8 + i * 0.3));
    const g = gloveDef(p.mode === 'duel' ? 'bare' : S.glove);
    sd.glove = g.id; sd.coinMul = g.coin; sd.hand.armor = p.mode === 'duel' ? 0 : g.armor;
    sd.queue = [roll(sd), roll(sd), roll(sd)];
    run.sides.push(sd);
  }
  if (p.mode === 'campaign') { run.cfg = run.sides[0].cfg; run.time = run.cfg.time; run.zone = run.cfg.zone; }
  else if (p.mode === 'duel') run.zone = 1;
  else run.zone = 0;
  metrics();
  run.sides.forEach((sd) => { layoutSide(sd, n); sd.hand.x = sd.restX; sd.hand.y = H + 80; });
  parts = []; texts = [];
  app.classList.add('playing');
  showIntro();
}
function mkCroc(spec, delay) { const c = L.newCroc(spec, rng, delay); c.blink = 0; c.nb = rand(1, 3); c.twitch = 0; c.food = null; c.x = null; return c; }
function roll(sd) { const wants = sd.crocs.filter((c) => c.picky).map((c) => c.want); return L.rollItem(sd.cfg, rng, wants); }

function goPlay() {
  hideScreens();
  run.state = 'play'; run.t = 0;
  Hub.started();
  ambient(true, run.zone === 3);
  Hub.music.stop();
  const sd = run.sides[0];
  say(W / 2, H * 0.42, T('Bắt đầu!', 'Go!'), '#ffe27a', 44, 1);
  sfx('pop');
  if (run.mode === 'campaign' && run.level === 1 && !S.stars[1]) run.tut = 1;
  sd.hand.refill = 0.3;
}

// ---------- Vòng cập nhật ----------
function update(dt) {
  tm += dt;
  ambientTick(dt);
  if (flash > 0) flash = Math.max(0, flash - dt * 2.5);
  if (shake > 0) shake = Math.max(0, shake - dt * 40);
  if (bgFade > 0) bgFade = Math.max(0, bgFade - dt * 0.8);
  if (!run) { updateDemo(dt); updateFx(dt); return; }
  let sdt = dt;
  if (run.hitstop > 0) { run.hitstop -= dt; sdt = 0; }
  if (run.slowT > 0) { run.slowT -= dt; sdt *= 0.35; }
  updateFx(sdt);
  if (run.state === 'intro') { for (const sd of run.sides) moveHand(sd, dt); return; }
  if (run.state === 'result' || run.state === 'turn') { for (const sd of run.sides) { moveHand(sd, dt); idleCrocs(sd, dt); } return; }
  run.t += sdt;
  for (const sd of run.sides) updateSide(sd, sdt);
  if (run.state === 'play') {
    if (run.mode === 'campaign') {
      const sd = run.sides[0];
      run.time -= sdt;
      if (run.time <= 5 && run.time > 0 && Math.ceil(run.time) !== run.tick) { run.tick = Math.ceil(run.time); sfx('tick', true); }
      if (sd.feeds >= run.cfg.target) win(sd);
      else if (run.time <= 0) { run.time = 0; lose(sd, 'time'); }
    } else if (run.mode === 'duel') {
      for (const sd of run.sides) if (sd.feeds >= L.DUEL_TARGET && run.state === 'play') win(sd);
      if (run.net && run.state === 'play') { const sd = run.sides[0]; NET.prog({ f: sd.feeds, s: sd.score }); if (NET.opp && NET.opp.done) { run.state = 'result'; NET.done({ r: 0, t: 9999, f: sd.feeds, s: sd.score }); } }
    }
  } else if (run.state === 'ending') {
    run.endT -= dt;
    if (run.endT <= 0) showResult();
  }
}
function idleCrocs(sd, dt) {
  for (const c of sd.crocs) { glide(c, dt); c.blink -= dt; c.nb -= dt; if (c.nb <= 0) { c.blink = 0.13; c.nb = rand(1.5, 4); } }
}
function glide(c, dt) {
  const k = 1 - Math.exp(-6 * dt);
  c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k; c.s += (c.ts - c.s) * k;
  if (c.rise < 1) c.rise = Math.min(1, c.rise + dt * 1.4);
}
function handPts(sd) {
  const h = sd.hand, hs = sd.hs, a = h.ang, sn = Math.sin(a), cs = Math.cos(a);
  const P = (lx, ly) => ({ x: h.x + lx * cs - ly * sn, y: h.y + lx * sn + ly * cs });
  return { tip: P(0, -38 * hs), palm: P(0, -8 * hs), wrist: P(0, 16 * hs), meat: P(0, -52 * hs) };
}
function moveHand(sd, dt) {
  const h = sd.hand;
  if (h.held) {
    h.heldT += dt;
    if (h.heldT > 1.3) { const c = h.held; h.bandage = true; h.held = null; c.biting = false; c.phase = 'chew'; c.fed = 'steak'; c.t = 0; c.dur = 1.2; sd.active = false; sfx('gulp'); }
    return;
  }
  const tx = sd.active ? sd.tx : sd.restX, ty = (sd.active ? sd.ty : sd.restY) + h.kick;
  h.kick = Math.max(0, h.kick - dt * 300);
  const k = 1 - Math.exp(-(sd.active ? 32 : 10) * dt);
  const nx = h.x + (tx - h.x) * k, ny = h.y + (ty - h.y) * k;
  h.vx = (nx - h.x) / Math.max(dt, 1e-4); h.vy = (ny - h.y) / Math.max(dt, 1e-4); h.x = nx; h.y = ny;
  h.swv += (-h.sw * 160 - h.swv * 9 - h.vx * 0.012) * dt; h.sw = clamp(h.sw + h.swv * dt, -0.8, 0.8);
  const bx = sd.cx + (h.x - sd.cx) * 0.4, by = H + 90 * sd.hs;
  h.ang = Math.atan2(h.x - bx, by - h.y);
  if (h.pop > 0) h.pop = Math.max(0, h.pop - dt * 4);
  if (h.soot > 0) h.soot = Math.max(0, h.soot - dt * 0.25);
}
function updateSide(sd, dt) {
  const h = sd.hand, kb = keyDir(sd);
  if (kb) { sd.kb = true; sd.active = true; const sp = Math.min(W, H) * 1.15 * dt; sd.tx = clamp(sd.tx + kb[0] * sp, sd.x0 + 10, sd.x1 - 10); sd.ty = clamp(sd.ty + kb[1] * sp, horizon, H - 20); }
  moveHand(sd, dt);
  const play = run.state === 'play' && sd.alive;
  const pts = handPts(sd);
  // tay có trong miệng con nào không
  let anyIn = false;
  for (const c of sd.crocs) {
    const m = 5 * c.s;
    c.handIn = play && !h.held && (L.inMouth(c, pts.tip.x, pts.tip.y, c.o, m) || L.inMouth(c, pts.palm.x, pts.palm.y, c.o, m) || L.inMouth(c, pts.wrist.x, pts.wrist.y, c.o, m));
    if (c.handIn) anyIn = true;
  }
  sd.anyIn = anyIn;
  // đặt đồ ăn
  if (play && h.item && h.pop < 0.5) {
    for (const c of sd.crocs) {
      if (!L.inFeedZone(c, pts.meat.x, pts.meat.y)) continue;
      const r = L.place(c, h.item, sd.cfg);
      if (r === 'fed') {
        c.food = h.item; c.foodX = (pts.meat.x - c.x) / c.s * 0.5; c.foodRot = rand(-0.5, 0.5);
        sfx('place'); burst(pts.meat.x, pts.meat.y, 6, { cols: ['#ff9aa8', '#fff'], v0: 40, v1: 140, g: 300, l1: 0.5 });
        if (c.fedWarn) say(c.x, c.y - 40 * c.s, T('Liều quá!', 'Risky!'), '#ff6a4a', 20, 0.7);
        else if (c.fedFrac >= L.DARING_FRAC) say(c.x, c.y - 40 * c.s, T('Gan dạ!', 'Daring!'), '#ffd24a', 20, 0.7);
        h.item = null; h.refill = 0.35; h.grip = 0;
        if (run.tut === 1) run.tut = 2;
      } else if (r === 'spit') {
        sfx('spit'); c.food = null;
        parts.push({ x: pts.meat.x, y: pts.meat.y, vx: rand(-120, 120), vy: -420, g: 900, life: 1.2, t: 0, r: 22 * sd.hs, type: 'item', item: h.item, rot: 0, vr: rand(-10, 10), grow: 1.2 });
        h.item = null; h.refill = 0.45;
        strike(sd, T('Sai món!', 'Wrong food!'), c.x, c.y - 60 * c.s);
      }
      break;
    }
  }
  // thùng vứt
  const dB = Math.hypot(pts.meat.x - sd.binX, pts.meat.y - sd.binY), dP = Math.hypot(pts.palm.x - sd.binX, pts.palm.y - sd.binY);
  sd.binHot = h.item && !L.ITEMS[h.item].food ? 1 : 0;
  if (play && h.item && (dB < sd.binR * 1.45 || dP < sd.binR * 1.2 || (Math.abs(pts.meat.x - sd.binX) < sd.binR * 1.3 && pts.meat.y > sd.binY - sd.binR * 2.3))) {
    parts.push({ x: pts.meat.x, y: pts.meat.y, tx: sd.binX, ty: sd.binY - sd.binR * 0.4, life: 0.35, t: 0, r: 20 * sd.hs, type: 'toss', item: h.item, rot: 0, vr: 9 });
    sfx('toss');
    if (h.item === 'bomb') { S.bombs = (S.bombs || 0) + 1; say(sd.binX, sd.binY - sd.binR * 1.4, T('Phù!', 'Phew!'), '#fff', 18, 0.7); }
    h.item = null; h.refill = 0.3; h.grip = 0;
  }
  // bom cháy ngòi trong tay
  if (play && h.item === 'bomb') {
    h.fuse -= dt;
    if (Math.floor(h.fuse * 8) !== Math.floor((h.fuse + dt) * 8)) sfx('fuse');
    if (h.fuse <= 0) {
      h.item = null; h.refill = 0.6; h.soot = 1;
      sfx('boom'); addShake(14); flash = 0.6; flashCol = '255,180,60';
      burst(pts.meat.x, pts.meat.y, 18, { cols: ['#ffd24a', '#ff7a2a', '#fff'], v0: 120, v1: 420, g: 200, l1: 0.6 });
      burst(pts.meat.x, pts.meat.y, 10, { col: 'rgba(60,55,55,.7)', type: 'smoke', v0: 20, v1: 90, g: -60, r0: 10, r1: 22, l0: 0.8, l1: 1.4 });
      strike(sd, T('Bùm! Nổ trong tay', 'Boom! In your hand'), pts.meat.x, pts.meat.y - 40);
    }
  }
  // lấy món mới khi tay rảnh và đã ra khỏi miệng
  if (play && !h.item && !h.held) {
    if (!anyIn) h.refill -= dt;
    if (h.refill <= 0) {
      h.item = sd.queue.shift(); sd.queue.push(roll(sd)); h.pop = 1; h.grip = 1;
      if (h.item === 'bomb') h.fuse = L.BOMB_FUSE;
      sfx('pop');
    }
  }
  if (h.grip < 1 && h.item) h.grip = Math.min(1, h.grip + dt * 6);
  // cá sấu
  for (const c of sd.crocs) {
    glide(c, dt);
    if (c.mood > 0) c.mood = Math.max(0, c.mood - dt * 0.8);
    c.twitch = c.phase === 'warn' ? 1 : Math.max(0, c.twitch - dt * 3);
    c.blink -= dt; c.nb -= dt;
    if (c.nb <= 0 && (c.phase === 'rest' || c.phase === 'chew')) { c.blink = 0.13; c.nb = rand(1.5, 4); }
    if (c.biting) { c.o = 0; continue; }
    if (!play && run.state !== 'ending') continue;
    const ev = L.stepCroc(c, dt, sd.cfg, rng);
    for (const e of ev) crocEvent(sd, c, e, pts);
    if (c.fire > 0 && Math.random() < 0.6) {
      const ry = L.rimUp(c, 0, c.o) + 10 * c.s;
      parts.push({ x: c.x + rand(-30, 30) * c.s, y: ry, vx: rand(-60, 60), vy: rand(-380, -220), g: -100, life: rand(0.35, 0.6), t: 0, r: rand(8, 16) * c.s, type: 'fire', rot: 0, vr: 0 });
    }
    if (c.soot > 0 && Math.random() < 0.12) parts.push({ x: c.x + rand(-20, 20) * c.s, y: L.rimUp(c, 0, c.o) - 35 * c.s, vx: rand(-20, 20), vy: -60, g: -30, life: 1.2, t: 0, r: rand(6, 10) * c.s, type: 'smoke', col: 'rgba(70,65,65,.5)', rot: 0, vr: 0 });
  }
  // vô tận: kiên nhẫn
  if (play && (run.mode === 'endless' || run.mode === 'turns')) {
    sd.patience -= sd.cfg.drain * dt;
    if (sd.patience <= 0) { sd.patience = 0; lose(sd, 'patience'); }
  }
}
function crocEvent(sd, c, e, pts) {
  const hs = sd.hand;
  switch (e) {
    case 'open': sfx('open'); if (c.kind !== 'b') sfx('hiss'); break;
    case 'flinch': sfx('flinch'); addShake(3); break;
    case 'warn': sfx('growl', c.warn + 0.1); break;
    case 'snap':
      sfx('snap', c.kind === 'k'); addShake(c.kind === 'b' ? 3 : 6);
      burst(c.x, c.y, 8, { col: 'rgba(220,245,255,.9)', v0: 60, v1: 200, g: 600, r0: 1.5, r1: 3.5, l1: 0.5 });
      if (c.handIn && sd.alive && run.state === 'play') bite(sd, c);
      break;
    case 'chomp': {
      const item = c.fed;
      c.food = null;
      if (run.state !== 'play') break;
      if (L.ITEMS[item].food) {
        const r = L.feedPoints(c, item, sd.combo);
        sd.combo++; sd.bestCombo = Math.max(sd.bestCombo, sd.combo); sd.feeds++; sd.score += r.pts;
        const coins = Math.max(1, Math.round(r.coins * (sd.coinMul || 1)));
        sd.coins += coins;
        if (c.fedWarn || c.fedFrac >= L.DARING_FRAC) sd.daring++;
        if (run.mode === 'endless' || run.mode === 'turns') sd.patience = Math.min(L.PATIENCE, sd.patience + L.feedPatience(sd.feeds) * (c.kind === 'b' ? 0.8 : 1));
        sfx('chomp'); setTimeout(() => sfx('coin', Math.min(sd.combo, 10)), 120);
        say(c.x, c.y - 70 * c.s, '+' + r.pts, item === 'gold' ? '#ffe27a' : '#fff', 26 + Math.min(14, sd.combo), 1);
        if (r.close) { sd.closeN++; say(c.x, c.y - 120 * c.s, T('HÚ HỒN!', 'CLOSE CALL!'), '#ff6a4a', 34, 1.3); sfx('close'); run.slowT = 0.35; if (run.mode !== 'duel' && run.mode !== 'turns') Hub.unlock('daring'); }
        if (sd.combo >= 3 && sd.combo % 5 === 0) say(sd.cx, horizon + 40, 'COMBO x' + sd.combo, '#7dfcff', 28, 1.2);
        if (item === 'gold') { sd.golds++; burst(c.x, c.y - 30 * c.s, 16, { cols: ['#ffe27a', '#fff', '#f2c230'], type: 'star', v0: 100, v1: 320, g: 300, r0: 4, r1: 8 }); if (run.mode !== 'duel') Hub.unlock('golden'); }
        burst(c.x, c.y - 10 * c.s, 10, { cols: ['#ff9aa8', '#ffd2a8', '#fff'], v0: 80, v1: 240, g: 500, l1: 0.6 });
        for (let i = 0; i < coins && i < 6; i++) parts.push({ x: c.x + rand(-20, 20), y: c.y - 40 * c.s, tx: sd.x0 + 40, ty: 22 + (Hub.safe ? Hub.safe.t : 0), life: 0.6 + i * 0.06, t: 0, r: 7, type: 'coin', rot: 0, vr: 0, d: i * 0.05 });
        if (run.mode !== 'duel') {
          Hub.unlock('first');
          if (sd.combo >= 10) Hub.unlock('combo10');
          if ((run.mode === 'endless') && sd.feeds >= 50) Hub.unlock('endless50');
        }
        if (run.mode === 'endless' || run.mode === 'turns') growEndless(sd);
      } else if (item === 'pepper') {
        sd.combo = 0;
      }
      break;
    }
    case 'gulp': sfx('gulp'); sfx('yum'); burst(c.x, c.y - 140 * c.s, 3, { col: '#ff6b9a', type: 'heart', v0: 20, v1: 60, g: -80, r0: 7, r1: 11, l0: 0.9, l1: 1.3 }); break;
    case 'miss': sfx('flinch'); c.mood = 1; burst(c.x, L.rimUp(c, 0, 0) - 40 * c.s, 6, { col: 'rgba(255,255,255,.7)', type: 'smoke', ang: -Math.PI / 2, spread: 0.6, v0: 40, v1: 100, g: -40, r0: 6, r1: 10, l0: 0.6, l1: 1 }); break;
    case 'fire': sfx('fire'); addShake(8); strike(sd, T('Cay quá!', 'Too spicy!'), c.x, c.y - 140 * c.s); c.mood = 1; break;
    case 'boom':
      sfx('boom'); addShake(16); flash = 0.5; flashCol = '255,200,80';
      burst(c.x, c.y - 30 * c.s, 14, { col: 'rgba(60,55,55,.75)', type: 'smoke', v0: 40, v1: 160, g: -40, r0: 12, r1: 24, l0: 0.8, l1: 1.5 });
      burst(c.x, c.y - 30 * c.s, 14, { cols: ['#ffd24a', '#ff7a2a'], v0: 120, v1: 360, g: 200, l1: 0.5 });
      strike(sd, T('Cá sấu nuốt bom!', 'Croc ate a bomb!'), c.x, c.y - 150 * c.s); c.mood = 1;
      break;
    case 'cough': sfx('cough'); break;
  }
  void hs; void pts;
}
function growEndless(sd) {
  const nc = L.applyDiff(L.endlessCfg(sd.feeds), S.diff ?? 1);
  if (nc.crocs.length !== sd.crocs.length) {
    const old = sd.crocs;
    sd.crocs = nc.crocs.map((spec, i) => {
      const o = old[i];
      if (o && o.kind === spec.kind) { o.picky = spec.picky; o.hidden = spec.hidden; if (o.picky && !o.want) o.want = L.FOODS[0]; return o; }
      const c = mkCroc(spec, 1.4); c.rise = 0; return c;
    });
    sd.cfg = nc; layoutSide(sd, run.sides.length);
    sd.crocs.forEach((c) => { if (c.rise === 0) { c.x = c.tx; c.y = c.ty; c.s = c.ts; } });
    sfx('splash'); say(sd.cx, horizon + 70, T('Thêm cá sấu!', 'More crocs!'), '#b6ff6a', 30, 1.4);
  } else sd.cfg = nc;
  if (nc.zone !== run.zone && run.mode !== 'duel') { run.zone = nc.zone; ambient(true, run.zone === 3); }
}
function strike(sd, why, x, y) {
  if (!sd.alive || run.state !== 'play') return;
  sd.strikes++; sd.combo = 0;
  sfx('strike'); addShake(7); Hub.vibrate(60);
  say(x, y, why, '#ff8a7a', 22, 1.2);
  if (sd.strikes >= sd.cfg.strikes) lose(sd, 'strikes');
}
function bite(sd, c) {
  const h = sd.hand;
  if (h.armor > 0) {
    h.armor--; h.kick = 140 * sd.hs; if (h.armor === 0 && sd.glove !== 'bare') { h.broken = true; }
    sfx('armor'); addShake(12); flash = 0.4; flashCol = '255,255,255';
    const L2 = GLOVE_LOOK[sd.glove] || GLOVE_LOOK.bare;
    burst(h.x, h.y - 30 * sd.hs, 14, { cols: [L2.fill, L2.dark, '#fff'], type: 'shard', v0: 150, v1: 420, g: 900, r0: 4, r1: 8, l0: 0.6, l1: 1 });
    say(h.x, h.y - 90 * sd.hs, T('Găng đỡ rồi!', 'Glove saved you!'), '#fff', 26, 1.3);
    sd.combo = 0; c.mood = 1;
    if (run.mode !== 'duel') Hub.unlock('armor');
    return;
  }
  h.held = c; h.heldT = 0; c.biting = true;
  run.hitstop = 0.3; addShake(26); flash = 1; flashCol = '255,30,30';
  sfx('bite'); Hub.vibrate([90, 40, 160]);
  burst(h.x, h.y - 40 * sd.hs, 14, { cols: ['#fff', '#ffe27a'], type: 'star', v0: 120, v1: 360, g: 300, r0: 4, r1: 9 });
  say(c.x, c.y - 150 * c.s, T('CẮN!!', 'CHOMP!!'), '#ff3b2f', 54, 1.8);
  S.bites = (S.bites || 0) + 1;
  lose(sd, 'bite');
}
function lose(sd, why) {
  if (!sd.alive || run.state !== 'play') return;
  sd.alive = false; sd.reason = why;
  run.state = 'ending'; run.endT = why === 'bite' ? 2.3 : 1.5;
  if (run.mode === 'duel') { const o = run.sides[1 - sd.i]; if (o) o.won = true; }
  if (why === 'time') { sfx('lose'); say(W / 2, H * 0.4, T('Hết giờ!', "Time's up!"), '#fff', 44, 1.5); }
  if (why === 'strikes') { say(W / 2, H * 0.4, T(sd.cfg.strikes + ' lỗi – thua rồi!', sd.cfg.strikes + ' strikes – out!'), '#ff8a7a', 38, 1.5); sd.crocs.forEach((c) => { c.mood = 1; }); sfx('lose'); }
  if (why === 'patience') { say(W / 2, H * 0.4, T('Bầy cá sấu hết kiên nhẫn!', 'The crocs lost patience!'), '#ff8a7a', 30, 1.6); sd.crocs.forEach((c) => { c.mood = 1; }); sfx('lose'); }
  ambient(false);
}
function win(sd) {
  if (run.state !== 'play') return;
  sd.won = true; run.state = 'ending'; run.endT = 1.6;
  if (run.mode === 'duel') run.sides.forEach((o) => { if (o !== sd) o.alive = false; });
  sfx('win');
  say(sd.cx, H * 0.38, run.mode === 'duel' ? T('Người ' + (sd.i + 1) + ' thắng!', 'Player ' + (sd.i + 1) + ' wins!') : T('No nê rồi!', 'All fed!'), '#ffe27a', 44, 1.6);
  burst(sd.cx, H * 0.4, 40, { cols: ['#ffe27a', '#b6ff6a', '#7dfcff', '#ff9ec7'], type: 'conf', v0: 200, v1: 600, g: 600, r0: 4, r1: 7, l0: 1, l1: 1.8 });
  ambient(false);
}

// ---------- Hiệu ứng hạt ----------
function updateFx(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    if (p.t >= p.life) { parts.splice(i, 1); continue; }
    if (p.type === 'toss' || p.type === 'coin') continue;
    p.vy += p.g * dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
  }
  for (let i = texts.length - 1; i >= 0; i--) { const x = texts[i]; x.t += dt; if (x.t >= x.life) texts.splice(i, 1); }
}

// ---------- Vẽ ----------
function render() {
  if (!W) return;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const zone = run ? run.zone : 0;
  ensureBg(zone);
  ctx.save();
  if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));
  ctx.drawImage(bg, 0, 0, W, H);
  if (bgFade > 0 && bgOld) { ctx.globalAlpha = bgFade; ctx.drawImage(bgOld, 0, 0, W, H); ctx.globalAlpha = 1; }
  waterFx(ctx, W, H, horizon, tm, zone);
  const sides = run ? run.sides : demo ? [demo] : [];
  const P = skinDef(S.skin).c, waterCol = waterTint(zone);
  for (const sd of sides) {
    const list = sd.crocs.slice().sort((a, b) => a.y - b.y);
    const pts = handPts(sd);
    for (const c of list) {
      const near = sd.hand.item && Math.hypot(pts.meat.x - c.x, pts.meat.y - c.y) < 260 * c.s;
      const hd = drawCroc(ctx, c, c.kind === 'k' ? ['#4f7f3a', '#2f5a24', '#e8e0a8', '#24461c', '#ffd23f'] : P, tm, pts.meat, { cx: sd.cx, water: waterCol, drool: near && c.o > 0.6, drawFood: (it, x, y, r, rot) => drawItem(ctx, it, x, y, r, rot, tm) });
      c.hd = hd;
    }
    for (const c of list) {
      const hw = L.HEAD_W * c.s / 2, tr = clamp(15 * c.s + 4, 12, 22);
      const fr = L.timeLeft(c);
      if (fr >= 0 && (run || demo) && c.rise >= 1) drawTimer(ctx, Math.min(sd.x1 - tr - 5, c.x + hw * 0.92), Math.max(hudH + tr + 4, c.hd.eyeY - 20 * c.s), tr, fr, c.hidden, tm);
      if (c.picky && c.want) { const br = clamp(24 * c.s + 6, 18, 34); drawBubble(ctx, Math.max(sd.x0 + br + 5, c.x - hw * 0.95), Math.max(hudH + br + 4, c.hd.eyeY - 34 * c.s) + Math.sin(tm * 2) * 3, br, c.want, tm); }
    }
  }
  // cầu gỗ
  drawDock(ctx, 0, W, H - dockH, H, zone);
  for (const sd of sides) {
    drawBin(ctx, sd.binX, sd.binY, sd.binR, sd.binHot && run && run.state === 'play', tm);
    drawCrate(ctx, sd.crateX, sd.crateY, sd.binR * 0.95);
    sd.queue.slice(0, 2).forEach((it, k) => drawItem(ctx, it, sd.crateX + (k ? sd.binR * 0.62 : -sd.binR * 0.55), sd.crateY - sd.binR * 0.35 - (k ? 0 : 6), sd.binR * (k ? 0.5 : 0.62), k ? 0.4 : -0.2, tm));
    if (sd.hs && H > 300) {
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '800 ' + Math.round(clamp(sd.binR * 0.42, 10, 13)) + 'px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const ly = Math.min(H - 14, sd.binY + sd.binR + 2);
      ctx.fillText(T('VỨT', 'BIN'), sd.binX, ly); ctx.fillText(T('TIẾP', 'NEXT'), sd.crateX, ly);
    }
  }
  if (run && run.mode === 'duel' && !run.net) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(W / 2 - 1.5, horizon, 3, H - horizon); }
  for (const sd of sides) drawHand(sd);
  drawParts();
  ctx.restore();
  // lớp phủ căng thẳng khi tay trong miệng
  if (run && run.state === 'play') {
    let danger = 0;
    for (const sd of run.sides) for (const c of sd.crocs) if (c.handIn) danger = Math.max(danger, c.phase === 'warn' ? 1 : 0.35);
    if (danger > 0) { const a = danger * (0.25 + 0.15 * Math.sin(tm * (danger > 0.5 ? 22 : 8))); const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, 'rgba(200,0,0,' + a + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  }
  if (zone === 3) { const g = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.8); g.addColorStop(0, 'rgba(0,0,20,0)'); g.addColorStop(1, 'rgba(0,0,20,.45)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (flash > 0) { ctx.fillStyle = 'rgba(' + flashCol + ',' + (flash * 0.45) + ')'; ctx.fillRect(0, 0, W, H); }
  drawTexts();
  if (run && run.state !== 'result') drawHud();
}
function waterTint(zone) { const w = SCENES[zone].water[0]; return w + 'cc'; }
function drawHand(sd) {
  const h = sd.hand, hs = sd.hs;
  if (h.y > H + 60 * hs) return;
  const bx = sd.cx + (h.x - sd.cx) * 0.4, by = H + 90 * hs;
  drawArm(ctx, bx, by, h.x, h.y, hs, sd.sleeve);
  const glove = h.broken || h.bandage ? 'bare' : sd.glove;
  const f = { grip: h.grip, soot: h.soot, bandage: h.bandage };
  drawHandBack(ctx, h.x, h.y, h.ang, hs, glove, f);
  if (h.item) {
    const sn = Math.sin(h.ang), cs = Math.cos(h.ang), pop = h.pop;
    const ix = h.x + 52 * hs * sn, iy = h.y - 52 * hs * cs;
    drawItem(ctx, h.item, ix, iy - pop * 20 * hs, 24 * hs * (1 + pop * 0.4), h.ang + h.sw, tm, h.item === 'bomb' ? h.fuse : null);
  }
  drawHandFront(ctx, h.x, h.y, h.ang, hs, glove, f, tm);
  if (h.held) {
    const c = h.held, sh = h.heldT < 1.3 ? Math.sin(h.heldT * 34) * 7 * c.s : 0;
    ctx.save(); ctx.translate(sh, 0); drawUpperJawOver(ctx, c, skinDef(S.skin).c); ctx.restore();
  }
  if (h.bandage && run && run.state !== 'play') {
    for (let i = 0; i < 3; i++) { const a = tm * 4 + i * TAU / 3; drawStar(h.x + Math.cos(a) * 34 * hs, h.y - 70 * hs + Math.sin(a) * 10 * hs, 6 * hs, '#ffe27a'); }
  }
}
function drawStar(x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } ctx.closePath(); ctx.fill(); }
function drawParts() {
  for (const p of parts) {
    const k = p.t / p.life;
    switch (p.type) {
      case 'dot': ctx.globalAlpha = 1 - k; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); break;
      case 'smoke': ctx.globalAlpha = (1 - k) * 0.9; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + k * 1.5), 0, TAU); ctx.fill(); break;
      case 'fire': { ctx.globalAlpha = 1 - k; const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * (1 + k)); g.addColorStop(0, '#fff6b0'); g.addColorStop(0.4, '#ffb030'); g.addColorStop(1, 'rgba(255,60,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + k), 0, TAU); ctx.fill(); break; }
      case 'heart': ctx.globalAlpha = 1 - k; ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.r / 10, p.r / 10); ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(-12, -4, -6, -14, 0, -7); ctx.bezierCurveTo(6, -14, 12, -4, 0, 4); ctx.fill(); ctx.restore(); break;
      case 'star': ctx.globalAlpha = 1 - k; drawStar(p.x, p.y, p.r, p.col); break;
      case 'conf': ctx.globalAlpha = Math.min(1, (1 - k) * 2); ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.r, -p.r * 0.4, p.r * 2, p.r * 0.8); ctx.restore(); break;
      case 'shard': ctx.globalAlpha = 1 - k; ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.beginPath(); ctx.moveTo(-p.r, -p.r * 0.5); ctx.lineTo(p.r, 0); ctx.lineTo(-p.r * 0.3, p.r * 0.7); ctx.fill(); ctx.restore(); break;
      case 'item': ctx.globalAlpha = Math.min(1, (1 - k) * 2); drawItem(ctx, p.item, p.x, p.y, p.r * (1 + k * (p.grow || 0)), p.rot, tm); break;
      case 'toss': { const e = k * k, x = p.x + (p.tx - p.x) * k, y = p.y + (p.ty - p.y) * e - Math.sin(k * Math.PI) * 60; drawItem(ctx, p.item, x, y, p.r * (1 - k * 0.6), p.rot + k * 9, tm); break; }
      case 'coin': { const kk = clamp((p.t - p.d) / (p.life - p.d), 0, 1); if (kk <= 0) break; const e = kk * kk, x = p.x + (p.tx - p.x) * e, y = p.y + (p.ty - p.y) * e - Math.sin(kk * Math.PI) * 50; ctx.globalAlpha = 1; const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, p.r); g.addColorStop(0, '#fff4b0'); g.addColorStop(0.5, '#f2c230'); g.addColorStop(1, '#b8860b'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, p.r, 0, TAU); ctx.fill(); break; }
    }
  }
  ctx.globalAlpha = 1;
}
function drawTexts() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const x of texts) {
    const k = x.t / x.life, sc = k < 0.15 ? 0.5 + k / 0.15 * 0.7 : k < 0.25 ? 1.2 - (k - 0.15) * 2 : 1;
    ctx.save(); ctx.translate(x.x, x.y - k * 40); ctx.scale(sc, sc);
    ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
    ctx.font = '900 ' + x.size + 'px system-ui,-apple-system,"Segoe UI",sans-serif';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, x.size * 0.18); ctx.strokeStyle = 'rgba(20,25,20,.85)'; ctx.strokeText(x.txt, 0, 0);
    ctx.fillStyle = x.col; ctx.fillText(x.txt, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
function pill(x, y, w, h, col) { ctx.fillStyle = col || 'rgba(15,30,25,.62)'; rr(ctx, x, y, w, h, h / 2); ctx.fill(); }
function drawHud() {
  const sa = Hub.safe || { t: 0, l: 0, r: 0 }, top = 8 + sa.t, ph = H < 460 ? 30 : 36, fs = H < 460 ? 14 : 16;
  ctx.textBaseline = 'middle';
  const font = (w, s) => { ctx.font = w + ' ' + s + 'px system-ui,-apple-system,"Segoe UI",sans-serif'; };
  for (const sd of run.sides) {
    const x0 = sd.x0 + 8 + (sd.i === 0 ? sa.l : 0), x1 = sd.x1 - 8 - (run.sides.length === 1 || sd.i === 1 ? sa.r : 0), w = x1 - x0;
    // điểm
    font('900', fs);
    const label = run.net ? T('Bạn', 'You') : run.mode === 'duel' ? 'P' + (sd.i + 1) : run.mode === 'turns' ? 'P' + (run.turn + 1) : '';
    const sc = (label ? label + ' · ' : '') + sd.score;
    const sw = Math.max(64, ctx.measureText(sc).width + 40);
    pill(x0, top, sw, ph, run.mode === 'duel' || run.mode === 'turns' ? ((run.mode === 'duel' ? sd.i : run.turn) ? 'rgba(224,112,42,.85)' : 'rgba(47,111,214,.85)') : null);
    ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(x0 + 16, top + ph / 2, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(sc, x0 + 28, top + ph / 2 + 1);
    // lỗi (3 ô) + giáp
    const sx = x0 + sw + 8, cr = ph * 0.3;
    for (let i = 0; i < sd.cfg.strikes; i++) {
      const cx = sx + cr + i * (cr * 2 + 5), cy = top + ph / 2, used = i < sd.strikes;
      ctx.fillStyle = used ? '#ff5a4a' : 'rgba(15,30,25,.5)'; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, TAU); ctx.fill();
      ctx.strokeStyle = used ? '#fff' : 'rgba(255,255,255,.35)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(cx - cr * 0.45, cy - cr * 0.45); ctx.lineTo(cx + cr * 0.45, cy + cr * 0.45); ctx.moveTo(cx + cr * 0.45, cy - cr * 0.45); ctx.lineTo(cx - cr * 0.45, cy + cr * 0.45); ctx.stroke();
    }
    let ax = sx + sd.cfg.strikes * (cr * 2 + 5) + 4;
    for (let i = 0; i < sd.hand.armor; i++) { const cx = ax + cr, cy = top + ph / 2; ctx.fillStyle = '#9fd3ff'; ctx.beginPath(); ctx.moveTo(cx, cy - cr * 1.1); ctx.lineTo(cx + cr, cy - cr * 0.5); ctx.lineTo(cx + cr * 0.8, cy + cr * 0.5); ctx.lineTo(cx, cy + cr * 1.1); ctx.lineTo(cx - cr * 0.8, cy + cr * 0.5); ctx.lineTo(cx - cr, cy - cr * 0.5); ctx.closePath(); ctx.fill(); ax += cr * 2 + 4; }
    // phải: đồng hồ / kiên nhẫn / tiến độ
    const narrow = w < 330, bw = narrow ? w : Math.min(170, w * 0.4), bx = x1 - bw, by = narrow ? top + ph + 6 : top;
    if (run.mode === 'campaign') {
      pill(bx, by, bw, ph);
      const tl = Math.max(0, run.time), low = tl <= 5;
      font('900', fs); ctx.textAlign = 'right'; ctx.fillStyle = low ? (Math.sin(tm * 12) > 0 ? '#ff6a5a' : '#fff') : '#fff';
      ctx.fillText(Math.ceil(tl) + 's', x1 - 12, by + ph / 2 + 1);
      // tiến độ cho ăn
      const pw = bw - 64, px = bx + 12, pr = sd.feeds / run.cfg.target;
      ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, px, by + ph / 2 - 5, pw, 10, 5); ctx.fill();
      ctx.fillStyle = '#8be05a'; rr(ctx, px, by + ph / 2 - 5, Math.max(10, pw * Math.min(1, pr)), 10, 5); ctx.fill();
      font('800', 11); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(sd.feeds + '/' + run.cfg.target, px + pw / 2, by + ph / 2 + 1);
    } else if (run.mode === 'duel') {
      pill(bx, by, bw, ph);
      const pw = bw - 20, px = bx + 10, pr = sd.feeds / L.DUEL_TARGET;
      ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, px, by + ph / 2 - 6, pw, 12, 6); ctx.fill();
      ctx.fillStyle = sd.i ? '#ff9a4a' : '#5aa0ff'; rr(ctx, px, by + ph / 2 - 6, Math.max(12, pw * Math.min(1, pr)), 12, 6); ctx.fill();
      font('800', 11); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(sd.feeds + '/' + L.DUEL_TARGET, px + pw / 2, by + ph / 2 + 1);
      if (run.net) { const o = NET.opp || {}, oy = by + ph + 4, f = Math.min(L.DUEL_TARGET, o.f | 0); pill(bx, oy, bw, ph * 0.8); ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, px, oy + ph * 0.4 - 5, pw, 10, 5); ctx.fill(); ctx.fillStyle = NET.color(NET.them); rr(ctx, px, oy + ph * 0.4 - 5, Math.max(10, pw * f / L.DUEL_TARGET), 10, 5); ctx.fill(); font('800', 10.5); ctx.fillStyle = '#fff'; ctx.fillText(NET.realName(NET.them).slice(0, 10) + ' ' + f + '/' + L.DUEL_TARGET, px + pw / 2, oy + ph * 0.4 + 1); }
    } else {
      pill(bx, by, bw, ph);
      const pw = bw - 50, px = bx + 40, pr = sd.patience / L.PATIENCE;
      drawItem(ctx, 'steak', bx + 20, by + ph / 2, 10, 0, tm);
      ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, px, by + ph / 2 - 6, pw, 12, 6); ctx.fill();
      ctx.fillStyle = pr > 0.5 ? '#8be05a' : pr > 0.25 ? '#ffd24a' : (Math.sin(tm * 14) > 0 ? '#ff5a4a' : '#ff9a8a'); rr(ctx, px, by + ph / 2 - 6, Math.max(12, pw * pr), 12, 6); ctx.fill();
    }
    // combo
    if (sd.combo >= 2) { font('900', fs - 1); ctx.textAlign = 'left'; ctx.fillStyle = '#7dfcff'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(15,30,25,.7)'; const tx = x0 + 6, ty = top + ph * (narrow ? 2 : 1) + (narrow ? 20 : 14); ctx.strokeText('x' + sd.combo, tx, ty); ctx.fillText('x' + sd.combo, tx, ty); }
  }
  // hướng dẫn màn 1
  if (run.tut && run.state === 'play') {
    const sd = run.sides[0], c = sd.crocs[0];
    const msg = run.tut === 1 ? (c.o > 0.6 ? T('Kéo miếng thịt vào miệng!', 'Drag the meat into the mouth!') : T('Chờ cá sấu há miệng…', 'Wait for the croc to open up…')) : T('Rút tay ra ngay!', 'Pull your hand out now!');
    if (run.tut === 2 && !sd.anyIn) run.tut = 3;
    if (run.tut < 3) {
      font('900', 18); ctx.textAlign = 'center';
      const y = H - dockH - 26; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(15,30,25,.8)'; ctx.strokeText(msg, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(msg, W / 2, y);
      if (run.tut === 1 && c.o > 0.6 && sd.hand.item) { // mũi tên gợi ý
        const p = handPts(sd), tx = c.x, ty = c.y - 8 * c.s, k = (tm * 1.2) % 1;
        ctx.globalAlpha = 1 - k; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.meat.x + (tx - p.meat.x) * k, p.meat.y + (ty - p.meat.y) * k, 9, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
  }
}

// ---------- Menu nền: cá sấu trình diễn ----------
function layoutDemo() {
  if (!demo) {
    demo = newSide(0, 1, 'demo'); demo.cfg = L.levelCfg(3);
    demo.crocs = [mkCroc({ kind: 'a' }, 0.8)];
    demo.queue = ['fish', 'drum'];
    demo.hand.item = 'steak'; demo.glove = S.glove;
  }
  layoutSide(demo, 1);
  demo.hand.x = demo.restX; demo.hand.y = demo.restY;
}
function updateDemo(dt) {
  if (!demo) return;
  const sd = demo, c = sd.crocs[0];
  glide(c, dt);
  c.blink -= dt; c.nb -= dt; if (c.nb <= 0 && c.phase !== 'open') { c.blink = 0.13; c.nb = rand(1.5, 4); }
  c.handIn = false;
  const ev = L.stepCroc(c, dt, sd.cfg, rng);
  if (ev.includes('chomp')) c.food = null;
  if (c.phase === 'open' && c.t > 0.5 && !c.fed && sd.hand.item) { sd.tx = c.x; sd.ty = c.y + 40 * c.s; sd.active = true; }
  else sd.active = false;
  const p = handPts(sd);
  if (sd.hand.item && L.inFeedZone(c, p.meat.x, p.meat.y) && L.place(c, sd.hand.item, sd.cfg) === 'fed') { c.food = sd.hand.item; sd.hand.item = null; sd.hand.refill = 1.2; }
  if (!sd.hand.item) { sd.hand.refill -= dt; if (sd.hand.refill <= 0) { sd.hand.item = sd.queue.shift(); sd.queue.push(L.FOODS[Math.floor(Math.random() * 4)]); sd.hand.pop = 1; } }
  sd.glove = S.glove;
  moveHand(sd, dt);
}

// ---------- Điều khiển ----------
const keys = new Set();
function keyDir(sd) {
  if (!run || run.state !== 'play') return null;
  let dx = 0, dy = 0;
  const duel = run.mode === 'duel' && run.sides.length > 1;
  const set = duel ? (sd.i === 0 ? ['KeyA', 'KeyD', 'KeyW', 'KeyS'] : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) : null;
  const has = (a, b) => (set ? keys.has(a) : keys.has(a) || keys.has(b));
  if (has(set ? set[0] : 'ArrowLeft', 'KeyA')) dx--; if (has(set ? set[1] : 'ArrowRight', 'KeyD')) dx++;
  if (has(set ? set[2] : 'ArrowUp', 'KeyW')) dy--; if (has(set ? set[3] : 'ArrowDown', 'KeyS')) dy++;
  return dx || dy ? [dx, dy] : null;
}
window.addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
  keys.add(e.code);
  if (run && run.state === 'play' && !Hub.paused) {
    if (e.code === 'Space' || e.code === 'Enter') {
      const sd = run.mode === 'duel' && run.sides.length > 1 ? run.sides[e.code === 'Space' ? 0 : 1] : run.sides[0];
      sd.active = false; sd.kb = false; sd.tx = sd.restX; sd.ty = sd.restY; e.preventDefault();
    }
  } else if (run && run.state === 'intro' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); goPlay(); }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
const ptrSide = new Map();
function toLocal(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function sideAt(x) { return run.mode === 'duel' && run.sides.length > 1 ? run.sides[x < W / 2 ? 0 : 1] : run.sides[0]; }
function aim(sd, p, touch) {
  // con trỏ chuột = vị trí miếng thịt; ngón tay: miếng thịt nằm phía trên ngón để không che
  const off = touch ? 74 * sd.hs : 0;
  sd.tx = clamp(p.x, sd.x0 + 8, sd.x1 - 8); sd.ty = clamp(p.y - off + 52 * sd.hs, horizon, H + 40);
  sd.active = true; sd.kb = false;
}
cv.addEventListener('pointerdown', (e) => {
  if (!run || run.state !== 'play') return;
  e.preventDefault();
  const p = toLocal(e), sd = sideAt(p.x);
  ptrSide.set(e.pointerId, sd); sd.ptr = e.pointerId;
  try { cv.setPointerCapture(e.pointerId); } catch (er) { /* */ }
  aim(sd, p, e.pointerType !== 'mouse');
});
cv.addEventListener('pointermove', (e) => {
  if (!run || run.state !== 'play') return;
  const p = toLocal(e);
  let sd = ptrSide.get(e.pointerId);
  if (!sd && e.pointerType === 'mouse') sd = sideAt(p.x);
  if (!sd) return;
  if (run.mode === 'duel' && run.sides.length > 1 && !ptrSide.has(e.pointerId) && sd.ptr != null) return;
  aim(sd, p, e.pointerType !== 'mouse');
});
function ptrEnd(e) {
  const sd = ptrSide.get(e.pointerId); ptrSide.delete(e.pointerId);
  if (sd && sd.ptr === e.pointerId) { sd.ptr = null; if (e.pointerType !== 'mouse') sd.active = false; }
}
cv.addEventListener('pointerup', ptrEnd);
cv.addEventListener('pointercancel', ptrEnd);
cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && run && !ptrSide.has(e.pointerId)) run.sides.forEach((sd) => { if (!sd.kb) sd.active = false; }); });
cv.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- Màn hình DOM ----------
const SCR = ['menu', 'levels', 'shop', 'duo', 'intro', 'result'];
function hideScreens() { SCR.forEach((id) => { $(id).hidden = true; }); }
function show(id) { hideScreens(); $(id).hidden = false; screen = id; }
const coinHtml = () => '<span class="coins"><i class="coin"></i>' + S.coins + '</span>';
function showMenu() {
  run = null; metrics(); ambient(false); app.classList.remove('playing'); parts = []; texts = [];
  layoutDemo();
  const best = Hub.best('endless');
  $('menu').innerHTML = '<div class="top">' + coinHtml() + '</div>' +
    '<div class="logo"><h1>' + T('Cá Sấu<br>Tức Giận', 'Angry<br>Crocodile') + '</h1><p>' + T('Đút thịt vào miệng – rút tay ra kịp!', 'Feed the meat – pull out in time!') + '</p></div>' +
    '<div class="mbtns">' +
    '<button class="cs-btn pri big" data-a="camp">▶ ' + T('Chiến dịch', 'Campaign') + '<small>' + T('Màn ', 'Level ') + Math.min(S.reach, L.LEVELS) + ' · ★ ' + totalStars() + '/' + L.LEVELS * 3 + '</small></button>' +
    '<button class="cs-btn" data-a="endless">♾️ ' + T('Vô tận', 'Endless') + '<small>' + (best != null ? T('Kỷ lục ', 'Best ') + best : T('Sống sót lâu nhất', 'Last as long as you can')) + '</small></button>' +
    '<button class="cs-btn" data-a="duo">👥 ' + T('2 người', '2 players') + '<small>' + T('Cùng một máy', 'Same device') + '</small></button>' +
    '<div style="grid-column:1/-1;display:flex;gap:6px;align-items:center"><span style="font-weight:800;font-size:.85rem;opacity:.8;white-space:nowrap">' + T('Độ khó', 'Difficulty') + '</span>' + L.DIFF.map((d, k) => '<button class="cs-btn" data-diff="' + k + '" aria-pressed="' + (k === (S.diff ?? 1)) + '" style="flex:1 1 0;min-width:0;min-height:46px;padding:4px 2px;font-size:.85rem' + (k === (S.diff ?? 1) ? ';background:' + ['#2f9e6b', '#3b7dd8', '#e0702a', '#c8243f'][k] + ';color:#fff;box-shadow:0 0 0 2px #fff inset' : '') + '">' + T(d.vi, d.en) + '</button>').join('') + '</div>' +
    '<button class="cs-btn warm" data-a="shop" style="grid-column:1/-1">🧤 ' + T('Cửa hàng găng tay & da cá sấu', 'Shop: gloves & croc skins') + '</button>' +
    '</div><p class="hint">' + (Hub.isTouch ? T('Kéo ngón tay để cầm đồ ăn', 'Drag your finger to hold the food') : T('Chuột: di chuyển bàn tay · Phím mũi tên cũng được · Space: rụt tay', 'Mouse moves the hand · Arrow keys work too · Space: pull back')) + '</p>';
  show('menu');
}
$('menu').addEventListener('click', (e) => {
  const dd = e.target.closest('[data-diff]'); if (dd) { sfx('click'); S.diff = +dd.dataset.diff; Hub.set('save', S); showMenu(); return; }
  const b = e.target.closest('[data-a]'); if (!b) return; sfx('click');
  const a = b.dataset.a;
  if (a === 'camp') showLevels(); else if (a === 'endless') startRun({ mode: 'endless' }); else if (a === 'duo') showDuo(); else if (a === 'shop') showShop('gl');
});
function head(title) { return '<div class="phead"><button class="cs-btn ghost back" data-a="back" aria-label="' + T('Quay lại', 'Back') + '">‹ ' + T('Menu', 'Menu') + '</button><h2>' + title + '</h2>' + coinHtml() + '</div>'; }
function showLevels() {
  let h = head(T('Chiến dịch', 'Campaign')) + '<div class="pbody">';
  L.ZONES.forEach((z, zi) => {
    let st = 0; for (let i = zi * 6 + 1; i <= zi * 6 + 6; i++) st += S.stars[i] || 0;
    h += '<div class="zone"><h3>' + (zi + 1) + '. ' + T(z.vi, z.en) + '<small>★ ' + st + '/18</small></h3><div class="lvgrid">';
    for (let i = zi * 6 + 1; i <= zi * 6 + 6; i++) {
      const s = S.stars[i] || 0, lock = i > S.reach;
      h += '<button class="lv' + (i === Math.min(S.reach, L.LEVELS) ? ' cur' : '') + '" data-l="' + i + '"' + (lock ? ' disabled aria-label="' + T('Khoá', 'Locked') + '"' : '') + '>' + (lock ? '🔒' : i) + '<span class="st">' + (lock ? '' : '★★★'.slice(0, s) + '<i>' + '★★★'.slice(s) + '</i>') + '</span></button>';
    }
    h += '</div></div>';
  });
  $('levels').innerHTML = h + '</div>';
  show('levels');
}
$('levels').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; sfx('click');
  if (b.dataset.a === 'back') return showMenu();
  if (b.dataset.l) startRun({ mode: 'campaign', level: +b.dataset.l });
});
let shopTab = 'gl';
function showShop(tab) {
  shopTab = tab || shopTab;
  const list = shopTab === 'gl' ? L.GLOVES : L.SKINS, own = shopTab === 'gl' ? S.gl : S.sk, cur = shopTab === 'gl' ? S.glove : S.skin;
  let h = head(T('Cửa hàng', 'Shop')) + '<div class="tabs" role="tablist"><button role="tab" data-t="gl" aria-selected="' + (shopTab === 'gl') + '">🧤 ' + T('Găng tay', 'Gloves') + '</button><button role="tab" data-t="sk" aria-selected="' + (shopTab === 'sk') + '">🐊 ' + T('Da cá sấu', 'Croc skins') + '</button></div><div class="pbody"><div class="items">';
  for (const it of list) {
    const has = own.includes(it.id), on = cur === it.id;
    const perk = it.perk ? T(it.perk[0], it.perk[1]) : shopTab === 'gl' ? T('Không có đặc biệt', 'No perk') : '';
    h += '<div class="it' + (on ? ' on' : '') + '"><canvas data-pv="' + it.id + '" width="240" height="192"></canvas><b>' + T(it.vi, it.en) + '</b><small>' + perk + '</small>' +
      (on ? '<button class="cs-btn" disabled>✓ ' + T('Đang dùng', 'Equipped') + '</button>' : has ? '<button class="cs-btn pri" data-eq="' + it.id + '">' + T('Dùng', 'Equip') + '</button>' : '<button class="cs-btn warm" data-buy="' + it.id + '"' + (S.coins < it.cost ? ' disabled' : '') + '><i class="coin"></i>' + it.cost + '</button>') + '</div>';
  }
  $('shop').innerHTML = h + '</div></div>';
  $('shop').querySelectorAll('canvas[data-pv]').forEach((c) => preview(c, shopTab, c.dataset.pv));
  show('shop');
}
function preview(c, tab, id) {
  const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0);
  if (tab === 'gl') {
    const x = 60, y = 66, hs = 0.95;
    drawArm(g, 60, 140, x, y, hs, '#5b6fd6');
    drawHandBack(g, x, y, 0, hs, id, {});
    drawItem(g, 'steak', x, y - 50 * hs, 22 * hs, 0, 0);
    drawHandFront(g, x, y, 0, hs, id, {}, 0);
  } else {
    const croc = { x: 60, y: 62, s: 0.33, o: 0.75, kind: 'a', phase: 'open', t: 0, blink: 0, soot: 0, fire: 0, mood: 0, rise: 1 };
    g.fillStyle = '#2f7d78'; g.fillRect(0, 40, 120, 56);
    drawCroc(g, croc, skinDef(id).c, 0, { x: 60, y: 90 }, { cx: 0, water: '#2f7d78cc' });
  }
}
$('shop').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.a === 'back') { sfx('click'); return showMenu(); }
  if (b.dataset.t) { sfx('click'); return showShop(b.dataset.t); }
  const list = shopTab === 'gl' ? L.GLOVES : L.SKINS, own = shopTab === 'gl' ? S.gl : S.sk;
  if (b.dataset.buy) {
    const it = list.find((x) => x.id === b.dataset.buy);
    if (!it || S.coins < it.cost) return;
    S.coins -= it.cost; own.push(it.id); if (shopTab === 'gl') S.glove = it.id; else S.skin = it.id;
    save(); sfx('buy'); Hub.toast(T('Đã mua: ', 'Bought: ') + T(it.vi, it.en));
    return showShop();
  }
  if (b.dataset.eq) { if (shopTab === 'gl') S.glove = b.dataset.eq; else S.skin = b.dataset.eq; save(); sfx('click'); showShop(); }
});
function showDuo() {
  $('duo').innerHTML = head(T('2 người cùng máy', '2 players, one device')) + '<div class="pbody"><div class="duo-opts">' +
    '<button class="cs-btn" data-m="turns"><span>🔁 ' + T('Lần lượt', 'Take turns') + '</span><small>' + T('Mỗi người một lượt vô tận, chuyền máy cho nhau. Ai nhiều điểm hơn thắng.', 'Each player plays an endless round, pass the device. Highest score wins.') + '</small></button>' +
    (NET.supported ? '<button class="cs-btn pri" data-m="net"><span>🌐 Online</span><small>' + T('Đua cho ăn với bạn bè, mỗi người một máy. Ai cho ăn đủ ', 'Feeding race with a friend, each on their own device. First to feed ') + L.DUEL_TARGET + T(' miếng trước thắng – bị cắn là thua!', ' pieces wins – get bitten and you lose!') + '</small></button>' : '') +
    '<button class="cs-btn" data-m="duel"><span>⚔️ ' + T('Đối đầu chia đôi màn hình', 'Split-screen race') + '</span><small>' + (Hub.isTouch ? T('Mỗi người kéo một nửa màn hình. Ai cho ăn đủ ', 'Each player drags on their half. First to feed ') : T('P1: W A S D · P2: phím mũi tên (chuột điều khiển nửa bên dưới con trỏ). Ai cho ăn đủ ', 'P1: W A S D · P2: arrow keys (the mouse controls the half it is over). First to feed ')) + L.DUEL_TARGET + T(' miếng trước thắng – bị cắn là thua!', ' pieces wins – get bitten and you lose!') + '</small></button>' +
    '</div></div>';
  show('duo');
}
$('duo').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; sfx('click');
  if (b.dataset.a === 'back') return showMenu();
  if (b.dataset.m === 'duel') startRun({ mode: 'duel' });
  if (b.dataset.m === 'net') NET.open();
  if (b.dataset.m === 'turns') startRun({ mode: 'turns', turn: 0 });
});
function showIntro() {
  const sd = run.sides[0];
  let kick, title, body = '', goal = '';
  if (run.mode === 'campaign') {
    const z = L.ZONES[run.cfg.zone], it = L.INTRO[run.level];
    kick = T(z.vi, z.en) + ' · ' + T('Màn ', 'Level ') + run.level;
    title = it ? ({ basic: T('Bữa ăn đầu tiên', 'First meal'), gold: T('Thịt vàng', 'Golden meat'), fake: T('Đồ giả vờ!', 'Bluffers!'), pepper: T('Ớt hiểm', 'Hot peppers'), baby: T('Cá sấu con', 'Baby croc'), two: T('Gấp đôi rắc rối', 'Double trouble'), picky: T('Kén ăn', 'Picky eater'), bomb: T('Bom!', 'Bombs!'), hidden: T('Ranh mãnh', 'Sneaky'), king: T('Vua cá sấu', 'The Croc King'), night: T('Đầm đêm', 'Night bayou') }[it[0]]) : T('Cho cá sấu ăn', 'Feed the crocs');
    if (it) body = '<p class="tip">' + T(it[1], it[2]) + '</p>';
    goal = '<span>🍖 ' + run.cfg.target + T(' miếng', ' pieces') + '</span><span>⏱ ' + run.cfg.time + 's</span><span>❌ ' + T('3 lỗi là thua', '3 strikes = out') + '</span>';
  } else if (run.mode === 'duel') {
    kick = T('2 người', '2 players'); title = T('Đua cho ăn', 'Feeding race');
    body = '<p><b class="p1c">' + T('Người 1', 'Player 1') + '</b> ' + T('bên trái', 'on the left') + (Hub.isTouch ? '' : ' (W A S D)') + ' · <b class="p2c">' + T('Người 2', 'Player 2') + '</b> ' + T('bên phải', 'on the right') + (Hub.isTouch ? '' : ' (' + T('mũi tên', 'arrows') + ')') + '</p>';
    goal = '<span>🍖 ' + L.DUEL_TARGET + T(' miếng trước thắng', ' pieces to win') + '</span><span>🦷 ' + T('Bị cắn = thua', 'Bitten = lose') + '</span>';
  } else {
    kick = run.mode === 'turns' ? T('Lần lượt', 'Take turns') : T('Vô tận', 'Endless');
    title = run.mode === 'turns' ? '<span class="' + (run.turn ? 'p2c' : 'p1c') + '">' + T('Lượt người ', 'Player ') + (run.turn + 1) + '</span>' : T('Bầy cá sấu đói', 'The hungry pack');
    body = '<p>' + T('Thanh kiên nhẫn cạn dần – cho ăn để nạp lại. Càng lâu càng nhiều cá sấu!', 'The patience bar drains – feed to refill it. More crocs join over time!') + '</p>' + (run.prev != null ? '<p>' + T('Người 1 được ', 'Player 1 scored ') + '<b>' + run.prev + '</b></p>' : '');
    goal = '<span>🦷 ' + T('Bị cắn = thua', 'Bitten = lose') + '</span><span>❌ ' + T('3 lỗi', '3 strikes') + '</span>';
  }
  const g = gloveDef(S.glove);
  if (run.mode !== 'duel' && g.armor) goal += '<span>🛡️ ' + T('Găng đỡ ', 'Glove blocks ') + g.armor + '</span>';
  $('intro').innerHTML = '<div class="card"><p class="kick">' + kick + '</p><h2>' + title + '</h2>' + body + '<div class="goal">' + goal + '</div>' +
    '<div class="crow"><button class="cs-btn" data-a="menu">‹ ' + T('Menu', 'Menu') + '</button><button class="cs-btn pri" data-a="go">▶ ' + T('Bắt đầu', 'Start') + '</button></div></div>';
  show('intro'); screen = 'play';
  void sd;
  setTimeout(() => { const b = $('intro').querySelector('[data-a="go"]'); if (b && !$('intro').hidden) try { b.focus({ preventScroll: true }); } catch (e) { /* */ } }, 60);
}
$('intro').addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return; sfx('click');
  if (b.dataset.a === 'go') goPlay(); else showMenu();
});

// ---------- Kết quả ----------
function showResult() {
  run.state = 'result';
  if (run.net) { const sd = run.sides[0]; NET.done({ r: sd.won ? 1 : -1, t: +run.t.toFixed(3), f: sd.feeds, s: sd.score }); return; }
  const sd = run.sides[0];
  let h = '', k = '';
  const tiles = (arr) => '<div class="tiles">' + arr.map(([v, l]) => '<div><b>' + v + '</b><small>' + l + '</small></div>').join('') + '</div>';
  const reasonTxt = (r) => ({ bite: T('Bị cá sấu cắn!', 'Bitten by the croc!'), time: T('Hết giờ!', "Time's up!"), strikes: T('Mắc 3 lỗi', '3 strikes'), patience: T('Bầy cá sấu hết kiên nhẫn', 'The crocs lost patience') }[r] || '');
  if (run.mode === 'duel') {
    const w = run.sides.find((s) => s.won) || run.sides[0];
    const lo = run.sides[1 - w.i];
    h = '<p class="kick">' + T('Đối đầu', 'Race') + '</p><h2 class="' + (w.i ? 'p2c' : 'p1c') + '">🏆 ' + T('Người ' + (w.i + 1) + ' thắng!', 'Player ' + (w.i + 1) + ' wins!') + '</h2>' +
      (lo.reason ? '<p>' + T('Người ', 'Player ') + (lo.i + 1) + ': ' + reasonTxt(lo.reason) + '</p>' : '') +
      tiles([[run.sides[0].feeds, T('P1 cho ăn', 'P1 fed')], [run.sides[0].score, T('P1 điểm', 'P1 score')], [run.sides[1].feeds, T('P2 cho ăn', 'P2 fed')], [run.sides[1].score, T('P2 điểm', 'P2 score')]]);
    Hub.unlock('duel');
    k = '<button class="cs-btn" data-a="menu">‹ Menu</button><button class="cs-btn pri" data-a="again">↻ ' + T('Đấu lại', 'Rematch') + '</button>';
  } else {
    // xu & thống kê chung
    S.coins += sd.coins; S.feeds = (S.feeds || 0) + sd.feeds;
    if (run.mode === 'campaign') {
      const won = sd.won, st = L.starsFor(won, sd.strikes, sd.daring, run.cfg.target);
      let bonus = 0;
      if (won) {
        const prev = S.stars[run.level] || 0;
        if (st > prev) { bonus = (st - prev) * 15; S.stars[run.level] = st; }
        S.reach = Math.max(S.reach, Math.min(L.LEVELS, run.level + 1));
        if (run.level >= 6) Hub.unlock('zone1');
        if (run.level >= L.LEVELS) Hub.unlock('campaign');
        if (totalStars() >= 30) Hub.unlock('stars30');
      }
      S.coins += bonus;
      Hub.saveScore(sd.score, { mode: 'campaign' });
      h = '<p class="kick">' + T('Màn ', 'Level ') + run.level + '</p><h2>' + (won ? T('No nê rồi!', 'All fed!') : reasonTxt(sd.reason)) + '</h2>' +
        '<div class="stars">' + [0, 1, 2].map((i) => '<i class="' + (i < st ? 'on' : '') + '">★</i>').join('') + '</div>' +
        '<p style="font-size:.82rem;opacity:.8">' + T('★ Qua màn · ★ Không lỗi · ★ Không lỗi + ', '★ Clear · ★ No strikes · ★ No strikes + ') + Math.ceil(run.cfg.target / 3) + T(' lần đút gan dạ', ' daring feeds') + '</p>' +
        tiles([[sd.score, T('Điểm', 'Score')], [sd.feeds + '/' + run.cfg.target, T('Cho ăn', 'Fed')], [sd.daring, T('Gan dạ', 'Daring')], ['x' + sd.bestCombo, 'Combo'], ['+' + (sd.coins + bonus), T('Xu', 'Coins')]]);
      k = '<button class="cs-btn" data-a="levels">‹ ' + T('Màn chơi', 'Levels') + '</button><button class="cs-btn' + (won && run.level < L.LEVELS ? '' : ' pri') + '" data-a="again">↻ ' + T('Chơi lại', 'Retry') + '</button>' +
        (won && run.level < L.LEVELS ? '<button class="cs-btn pri" data-a="next">' + T('Màn tiếp', 'Next') + ' ▶</button>' : '');
      if (won && run.level >= L.LEVELS) Hub.toast(T('🏆 Hoàn thành chiến dịch!', '🏆 Campaign complete!'));
    } else if (run.mode === 'endless') {
      const prev = Hub.best('endless');
      Hub.saveScore(sd.score, { mode: 'endless' });
      const rec = sd.score > 0 && (prev == null || sd.score > prev);
      h = '<p class="kick">' + T('Vô tận', 'Endless') + '</p><h2>' + reasonTxt(sd.reason) + '</h2><div class="big-score">' + sd.score + '</div>' + (rec ? '<span class="rec">★ ' + T('Kỷ lục mới!', 'New record!') + '</span>' : prev != null ? '<p>' + T('Kỷ lục: ', 'Best: ') + prev + '</p>' : '') +
        tiles([[sd.feeds, T('Cho ăn', 'Fed')], [sd.daring, T('Gan dạ', 'Daring')], ['x' + sd.bestCombo, 'Combo'], ['+' + sd.coins, T('Xu', 'Coins')]]);
      k = '<button class="cs-btn" data-a="menu">‹ Menu</button><button class="cs-btn pri" data-a="again">↻ ' + T('Chơi lại', 'Play again') + '</button>';
    } else if (run.mode === 'turns') {
      if (run.turn === 0) {
        h = '<p class="kick">' + T('Lần lượt', 'Take turns') + '</p><h2 class="p1c">' + T('Người 1: ', 'Player 1: ') + sd.score + '</h2><p>' + reasonTxt(sd.reason) + '</p>' + tiles([[sd.feeds, T('Cho ăn', 'Fed')], ['x' + sd.bestCombo, 'Combo']]) + '<p class="tip">' + T('Chuyền máy cho người 2!', 'Pass the device to player 2!') + '</p>';
        k = '<button class="cs-btn" data-a="menu">‹ Menu</button><button class="cs-btn pri" data-a="p2">▶ ' + T('Người 2 chơi', 'Player 2 go') + '</button>';
      } else {
        const a = run.prev, b = sd.score, w = a === b ? 0 : a > b ? 1 : 2;
        h = '<p class="kick">' + T('Kết quả', 'Result') + '</p><h2>' + (w ? '🏆 <span class="' + (w === 1 ? 'p1c' : 'p2c') + '">' + T('Người ' + w + ' thắng!', 'Player ' + w + ' wins!') + '</span>' : T('Hoà!', "It's a tie!")) + '</h2>' +
          tiles([[a, T('Người 1', 'Player 1')], [b, T('Người 2', 'Player 2')]]);
        if (w) Hub.unlock('duel');
        k = '<button class="cs-btn" data-a="menu">‹ Menu</button><button class="cs-btn pri" data-a="turns">↻ ' + T('Chơi lại', 'Play again') + '</button>';
      }
    }
    save();
  }
  $('result').innerHTML = '<div class="card">' + h + '<div class="crow">' + k + '</div></div>';
  show('result'); screen = 'play';
  app.classList.remove('playing');
  if (run.mode === 'campaign' && sd.won) sfx('win');
  setTimeout(() => { const b = $('result').querySelector('.cs-btn.pri'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* */ } }, 60);
}
$('result').addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return; sfx('click');
  const a = b.dataset.a, r = run;
  if (a === 'menu') showMenu();
  else if (a === 'levels') { showMenu(); showLevels(); }
  else if (a === 'next') startRun({ mode: 'campaign', level: r.level + 1 });
  else if (a === 'again') startRun({ mode: r.mode, level: r.level, turn: r.mode === 'turns' ? 0 : 0 });
  else if (a === 'p2') startRun({ mode: 'turns', turn: 1, prev: r.sides[0].score });
  else if (a === 'turns') startRun({ mode: 'turns', turn: 0 });
});

// ---------- Hub ----------
Hub.on('restart', () => {
  if (NET.active) { if (NET.playing) Hub.toast(T('Đang đua online – không chơi lại giữa chừng được', 'Online race in progress'), 1500); return; }
  if (!run || !run.mode) return;
  startRun({ mode: run.mode, level: run.level, turn: run.mode === 'turns' ? run.turn : 0, prev: run.prev });
});
Hub.on('pause', () => { keys.clear(); ambient(false); });
Hub.on('resume', () => { if (run && run.state === 'play') ambient(true, run.zone === 3); });
Hub.on('settings', () => { if (screen === 'menu') showMenu(); else if (screen === 'levels') showLevels(); else if (screen === 'shop') showShop(); else if (screen === 'duo') showDuo(); });
Hub.onBack(() => {
  if (!$('levels').hidden || !$('shop').hidden || !$('duo').hidden) { showMenu(); return true; }
  if (!$('intro').hidden || !$('result').hidden) { showMenu(); return true; }
  if (!run) return false;
  return undefined;
});

// ---------- [w25] Online: đua cho ăn, mỗi người một máy (cùng hạt giống → cùng bầy cá sấu, cùng đồ ăn lúc đầu) ----------
// Ai cho ăn đủ trước thắng; bị cắn là thua ngay. Gửi số miếng đã cho ăn cho bên kia xem; bên nào xong trước thì ván dừng.
const NET = createOnline({
  title: T('Cá Sấu Tức Giận', 'Angry Crocodile'), kind: 'race', colors: ['#3f7fd6', '#e8803a'], hud: { pos: 'bottom', off: 4 },
  hint: T('Ai cho ăn đủ ', 'First to feed ') + L.DUEL_TARGET + T(' miếng trước thắng. Bị cắn là thua ngay!', ' pieces wins. Get bitten and you lose!'),
  oppText: (p) => (p.done ? T('xong', 'done') : (p.f | 0) + '/' + L.DUEL_TARGET),
  judge: (a, b) => {
    // r: 1 = cho ăn đủ, -1 = bị cắn/hết, 0 = dừng vì đối thủ xong trước; sự kiện sớm nhất quyết định
    const ev = [[0, a], [1, b]].filter(([, x]) => x && x.r).sort((p, q) => p[1].t - q[1].t);
    let w = -1; if (ev.length) { const [s0, x] = ev[0]; w = x.r > 0 ? s0 : 1 - s0; if (ev.length === 2 && Math.abs(ev[0][1].t - ev[1][1].t) < 1e-3 && ev[0][1].r === ev[1][1].r) w = -1; }
    const why = (x) => (x.r > 0 ? T('cho ăn đủ', 'fed them all') : x.r < 0 ? T('bị cắn', 'got bitten') : T('dừng', 'stopped'));
    return { win: w, lines: [(a.f | 0) + ' – ' + (b.f | 0) + T(' miếng', ' pieces'), why(a) + ' · ' + why(b)] };
  },
  onEnter: () => { if (run) showMenu(); showDuo(); },
  onStart: (m) => { startRun({ mode: 'duel', net: true, seed: m.seed }); goPlay(); },
  onEnd: () => { if (run) run.state = 'result'; },
  onOppGone: () => { if (run) run.state = 'result'; },
  onExit: () => { showMenu(); }
});
// móc kiểm thử tự động
window.__t = { NET,
  get run() { return run; }, get S() { return S; }, L, startRun, goPlay, showMenu, showShop, showLevels, showResult,
  hand(x, y, i) { const sd = run.sides[i || 0]; sd.tx = x; sd.ty = y; sd.active = true; },
  release(i) { run.sides[i || 0].active = false; },
  coins(n) { S.coins = n; save(); },
  pts(i) { return handPts(run.sides[i || 0]); }
};

resize();
showMenu();
Hub.loop(update, render, 120).start();
