// Ninja Bóng Đêm – platformer chính xác: chạy, nhảy, bám tường, lướt trên không. 5 thế giới × 10 màn (màn 10 là cuộc rượt đuổi của trùm).
import { Hub, T, $, clamp, lerp, rand, pick, approach, easeOut, easeBack, store, stage, keyboard, gamepads, touchPad, snd, music, fx, txt, rr, glow, sprite, shade, ui as mkUI, esc, moveBox, fmtTime } from './kit.js';
import { TS, SOLID, SPK_U, SPK_D, SPK_L, SPK_R, CRUMBLE, WORLDS, PER_WORLD, generate, levelOpts } from './gen.js';

const S = stage({ minW: 360, minH: 300, phone: { minW: 250, minH: 235 } });
const ctx = S.ctx;
const K = keyboard(), GP = gamepads(), F = fx();
const U = mkUI($('ui'));
const pad = touchPad($('play'), [
  { side: 'l', items: [{ id: 'mv', kind: 'stick', label: T('di chuyển', 'move') }] },
  { side: 'r', items: [{ id: 'dash', kind: 'btn', label: T('LƯỚT', 'DASH'), cls: 'sm', aria: 'dash' }, { id: 'jump', kind: 'btn', label: T('NHẢY', 'JUMP'), big: true, aria: 'jump' }] }
]);
$('pauseBtn').style.display = 'none'; Hub.menuPos = 'tr'; // [w28] nút ☰ của Hub (cùng chỗ góc phải) thay nút tạm dừng riêng – chỉ một lối vào menu

const WTH = [
  { n: 'Rừng Trúc', e: 'Bamboo Grove', sky: ['#24163f', '#a8476a', '#f4a66a'], moon: '#ffe9b0', far: '#43285a', mid: '#2a1a3c', rock: '#3d3552', rock2: '#28223a', top: '#69c66f', top2: '#3a8f4f', acc: '#ff6b6b', amb: 'fly', boss: ['Hắc Xà', 'Shadow Serpent'], bc: '#ff5d73' },
  { n: 'Đỉnh Tuyết', e: 'Frost Peak', sky: ['#0b1736', '#2b4c86', '#9cc0ee'], moon: '#eef7ff', far: '#2c4a78', mid: '#1b2f55', rock: '#4c5a7c', rock2: '#333e5c', top: '#f2f8ff', top2: '#b6d0ee', acc: '#7fd6ff', amb: 'snow', boss: ['Yêu Tuyết', 'Frost Wraith'], bc: '#7fd6ff' },
  { n: 'Đền Lửa', e: 'Ember Temple', sky: ['#160407', '#5a1414', '#d2521a'], moon: '#ffb070', far: '#401010', mid: '#280808', rock: '#3e2828', rock2: '#271717', top: '#ff8a3d', top2: '#b33a12', acc: '#ffb347', amb: 'ember', boss: ['Hỏa Quỷ', 'Ember Fiend'], bc: '#ff8a3d' },
  { n: 'Tháp Bão', e: 'Storm Pagoda', sky: ['#04161b', '#0f3d44', '#4a9a92'], moon: '#d8fff6', far: '#0e353b', mid: '#08262b', rock: '#32504d', rock2: '#213634', top: '#56d8ad', top2: '#2a8f74', acc: '#9ff5e0', amb: 'rain', boss: ['Lôi Thần Thú', 'Thunder Beast'], bc: '#56d8ad' },
  { n: 'Cõi Hư Vô', e: 'Void Realm', sky: ['#06020d', '#26093f', '#64207e'], moon: '#f0d0ff', far: '#1e0b33', mid: '#13061f', rock: '#2d2142', rock2: '#1b142a', top: '#c77dff', top2: '#7b3fb8', acc: '#e0aaff', amb: 'mote', boss: ['Bóng Tối Cổ Đại', 'Ancient Dark'], bc: '#c77dff' }
];
const SKINS = [
  { id: 'shadow', n: 'Bóng Đêm', e: 'Shadow', body: '#1c1a2b', scarf: '#ff4d6a', eye: '#fff', price: 0 },
  { id: 'jade', n: 'Ngọc Bích', e: 'Jade', body: '#173a33', scarf: '#3ddc97', eye: '#d9fff0', price: 120 },
  { id: 'snow', n: 'Tuyết Trắng', e: 'Snow', body: '#e9eef8', scarf: '#5aa9ff', eye: '#1b2a4a', price: 200 },
  { id: 'ember', n: 'Than Hồng', e: 'Ember', body: '#2a1410', scarf: '#ff9a3c', eye: '#ffd36a', price: 260 },
  { id: 'panda', n: 'Gấu Trúc', e: 'Panda', body: '#f4f4f4', scarf: '#1c1c1c', eye: '#1c1c1c', price: 340, panda: 1 },
  { id: 'royal', n: 'Hoàng Kim', e: 'Royal', body: '#3b2a08', scarf: '#ffd36a', eye: '#fff6d0', price: 480 },
  { id: 'void', n: 'Hư Vô', e: 'Void', body: '#150a24', scarf: '#c77dff', eye: '#f0d0ff', price: 650, glow: 1 },
  { id: 'ghost', n: 'Bóng Ma', e: 'Ghost', body: '#9fb3d9', scarf: '#e8f0ff', eye: '#20304f', price: 900, ghost: 1 }
];
const sv = store('save', { done: {}, coins: 0, skins: ['shadow'], skin: 'shadow', deaths: 0, trialBest: 0, cur: [0, 0], seenTut: 0 });
const D = sv.data;
const lvKey = (w, l) => w + '-' + l;
const isDone = (w, l) => !!D.done[lvKey(w, l)];
const unlockedLv = (w, l) => (w === 0 && l === 0) || (l === 0 ? isDone(w - 1, PER_WORLD - 1) : isDone(w, l - 1));
const scrolls = () => Object.values(D.done).filter((x) => x.s).length;
const golds = () => Object.values(D.done).filter((x) => x.m >= 3).length;

// ---------- trạng thái ván ----------
let mode = 'menu'; // menu | play | clear | trialOver
let run = null; // { kind:'camp'|'trial'|'daily', w, l, floor, lives, score }
let lv = null, grid = null, ents = [], P = null, cam = { x: 0, y: 0 }, time = 0, timing = false, deaths = 0, got = { coins: 0, scroll: false }, spawn = { x: 0, y: 0 }, chaser = null, hitstop = 0, tAll = 0, clearT = 0, ghosts = [], amb = [];
const crumbles = new Map();
let tileSpr = null, sprWorld = -1, bgCache = null;

function world() { return run ? run.w : 0; }
function at(tx, ty) { if (tx < 0 || tx >= lv.W) return SOLID; if (ty < 0) return 0; if (ty >= lv.H) return 0; return grid[ty * lv.W + tx]; }
const solidAt = (tx, ty) => { const v = at(tx, ty); return v === SOLID || v === CRUMBLE; };

function loadLevel(opt) {
  lv = generate(opt); grid = lv.grid.slice(); crumbles.clear();
  ents = lv.ents.map((e) => ({ ...e, on: false, got: false }));
  const st = ents.find((e) => e.t === 'start');
  spawn = { x: st.x * TS + 4, y: (st.y + 1) * TS - 18 };
  time = 0; timing = false; deaths = 0; got = { coins: 0, scroll: false }; ghosts = []; clearT = 0;
  chaser = lv.chase ? { x: -12 * TS, sp: 95 + run.w * 9, roar: 0 } : null;
  spawnPlayer(true);
  cam.x = P.x - S.W / 2; cam.y = P.y - S.H * 0.55; clampCam();
  if (sprWorld !== run.w) buildSprites();
  bgCache = null;
  initAmb();
}
function spawnPlayer(first) {
  P = { x: spawn.x, y: spawn.y, w: 12, h: 18, vx: 0, vy: 0, face: 1, ground: false, coyote: 0, buf: 0, wall: 0, wallLock: 0, dash: 1, dashT: 0, dx: 0, dy: 0, sq: 0, dead: 0, spawnT: first ? 0 : 0.35, runT: 0, scarf: [], onMover: null, dashCool: 0, jumpHeld: false, landT: 0 };
  for (let i = 0; i < 7; i++) P.scarf.push({ x: P.x + 4, y: P.y + 5, px: P.x + 4, py: P.y + 5 });
  for (const [k, c] of crumbles) { grid[k] = CRUMBLE; c.t = -1; } crumbles.clear();
  if (chaser && !first) chaser.x = Math.min(chaser.x, P.x - 14 * TS);
}

// ---------- điều khiển ----------
function readInput() {
  if (window.__bot) { K.end(); return window.__bot(P, lv, ents); }
  const g = GP.poll()[0];
  const st = pad.stick('mv');
  let x = 0, y = 0;
  if (K.held('ArrowLeft', 'KeyA')) x -= 1; if (K.held('ArrowRight', 'KeyD')) x += 1;
  if (K.held('ArrowUp', 'KeyW')) y -= 1; if (K.held('ArrowDown', 'KeyS')) y += 1;
  if (g) { if (Math.abs(g.x) > 0.35) x = Math.sign(g.x); if (Math.abs(g.y) > 0.5) y = Math.sign(g.y); }
  if (st.on && st.m > 0.3) { if (Math.abs(st.x) > 0.38) x = Math.sign(st.x); if (Math.abs(st.y) > 0.55) y = Math.sign(st.y); }
  const jumpHit = K.hit('Space', 'KeyZ', 'KeyJ', 'KeyC') || pad.tap('jump') || (g && g.hit('a'));
  const jumpHeld = K.held('Space', 'KeyZ', 'KeyJ', 'KeyC') || pad.isDown('jump') || (g && g.a);
  const dashHit = K.hit('KeyX', 'KeyK', 'ShiftLeft', 'ShiftRight', 'KeyL') || pad.tap('dash') || (g && (g.hit('x2') || g.hit('b') || g.hit('rb') || g.hit('rt')));
  return { x, y, jumpHit, jumpHeld, dashHit };
}

// ---------- vật lý ----------
const RUN = 150, ACC_G = 1600, DEC_G = 2000, ACC_A = 1150, DEC_A = 650, G_UP = 1500, G_REL = 3200, G_DOWN = 1750, MAXF = 440, JV = 455, WJX = 175, WJY = 430, DASH = 390, DASH_T = 0.15, SPRING = 790;
function touchingWall(dir) {
  const x = dir > 0 ? P.x + P.w + 1 : P.x - 1, tx = Math.floor(x / TS);
  const y0 = Math.floor((P.y + 3) / TS), y1 = Math.floor((P.y + P.h - 3) / TS);
  for (let ty = y0; ty <= y1; ty++) if (solidAt(tx, ty)) return true;
  return false;
}
function updatePlayer(dt, inp) {
  if (P.dead) { P.dead -= dt; if (P.dead <= 0) { spawnPlayer(false); } return; }
  if (P.spawnT > 0) { P.spawnT -= dt; }
  if (!timing && (inp.x || inp.jumpHit || inp.dashHit)) timing = true;
  P.wallLock = Math.max(0, P.wallLock - dt); P.coyote -= dt; P.buf -= dt; P.dashCool -= dt; P.landT -= dt;
  if (inp.jumpHit) P.buf = 0.13;
  P.jumpHeld = inp.jumpHeld;
  // lướt
  if (inp.dashHit && P.dash > 0 && P.dashT <= 0 && P.dashCool <= 0) {
    let dx = inp.x, dy = inp.y; if (!dx && !dy) dx = P.face;
    const m = Math.hypot(dx, dy); P.dx = dx / m; P.dy = dy / m;
    P.dash--; P.dashT = DASH_T; P.dashCool = 0.2; hitstop = 0.045;
    snd.dash(); F.shake(3, 0.12); F.ring(P.x + 6, P.y + 9, skin().scarf, 26, 0.3, 3);
    if (P.dx) P.face = Math.sign(P.dx);
  }
  if (P.dashT > 0) {
    P.dashT -= dt; P.vx = P.dx * DASH; P.vy = P.dy * DASH;
    ghosts.push({ x: P.x, y: P.y, t: 0, f: P.face });
    if (P.dashT <= 0) { P.vx *= 0.62; if (P.vy < 0) P.vy *= 0.55; }
  } else {
    // ngang
    const want = P.wallLock > 0 ? Math.sign(P.vx) : inp.x;
    const acc = P.ground ? (want ? ACC_G : DEC_G) : (want ? ACC_A : DEC_A);
    P.vx = approach(P.vx, want * RUN, acc * dt);
    if (Math.abs(P.vx) > RUN && P.ground) P.vx = approach(P.vx, want * RUN, DEC_G * dt);
    if (inp.x) P.face = inp.x;
    // trọng lực
    const gr = P.vy < 0 ? (P.jumpHeld ? G_UP : G_REL) : G_DOWN;
    P.vy = Math.min(MAXF, P.vy + gr * dt);
    // bám tường
    P.wall = 0;
    if (!P.ground) { if (touchingWall(-1)) P.wall = -1; else if (touchingWall(1)) P.wall = 1; }
    if (P.wall && inp.x === P.wall && P.vy > 0) { P.vy = Math.min(P.vy, 105); if (Math.random() < 0.3) F.add({ x: P.wall > 0 ? P.x + P.w : P.x, y: P.y + P.h - 4, vx: -P.wall * 20, vy: -20, c: 'rgba(255,255,255,.5)', r: 1.5, life: 0.3 }); }
    // nhảy
    if (P.buf > 0) {
      if (P.ground || P.coyote > 0) { P.vy = -JV; P.ground = false; P.coyote = 0; P.buf = 0; P.sq = -0.25; snd.jump(); dust(P.x + 6, P.y + P.h, 5); if (P.onMover) P.vx += P.onMover.vx * 0.6; }
      else if (P.wall || touchingWall(-1) || touchingWall(1)) {
        const w = P.wall || (touchingWall(-1) ? -1 : 1);
        P.vy = -WJY; P.vx = -w * WJX; P.face = -w; P.wallLock = 0.13; P.buf = 0; P.sq = -0.2; snd.jump(); dust(w > 0 ? P.x + P.w : P.x, P.y + P.h - 6, 5);
      }
    }
  }
  // di chuyển + va chạm
  const wasGround = P.ground, vyBefore = P.vy;
  moveBox(P, P.vx * dt, 0, TS, solidAt);
  if (P.hitL || P.hitR) { if (P.dashT > 0 && !P.dy) P.dashT = 0; P.vx = 0; }
  moveBox(P, 0, P.vy * dt, TS, solidAt);
  P.ground = false;
  if (P.hitD) { P.ground = true; P.vy = 0; } else if (P.hitU) { P.vy = Math.max(0, P.vy); if (P.dashT > 0) P.dashT = 0; }
  // bệ di động
  P.onMover = null;
  for (const e of ents) if (e.t === 'mover') {
    const ex = e.px, ey = e.y * TS, ew = e.w * TS;
    if (P.x + P.w > ex && P.x < ex + ew && P.vy >= 0 && P.y + P.h <= ey + 6 && P.y + P.h + Math.max(0, P.vy * dt) >= ey - 1) { P.y = ey - P.h; P.vy = 0; P.ground = true; P.onMover = e; }
  }
  if (P.ground) {
    P.coyote = 0.1;
    if (P.dashT <= 0 && P.dash < 1) { P.dash = 1; }
    if (!wasGround) { if (vyBefore > 250) { P.sq = Math.min(0.35, vyBefore / 1300); snd.land(); dust(P.x + 6, P.y + P.h, 6); P.landT = 0.1; } }
    // khối vỡ
    const ty = Math.floor((P.y + P.h + 1) / TS);
    for (let tx = Math.floor(P.x / TS); tx <= Math.floor((P.x + P.w - 0.01) / TS); tx++) if (at(tx, ty) === CRUMBLE) {
      const k = ty * lv.W + tx; if (!crumbles.has(k)) { crumbles.set(k, { t: 0.38, tx, ty, back: 0 }); snd.noise(0.2, { vol: 0.08, freq: 800 }); }
    }
  }
  P.sq = approach(P.sq, 0, dt * 2.2);
  if (P.ground && Math.abs(P.vx) > 20) P.runT += dt * Math.abs(P.vx) / 60;
  hazards();
}
function dust(x, y, n) { F.burst(x, y, 'rgba(230,225,255,.55)', n, 60, { g: -30, life: 0.4, r: 2.5, kind: 'smoke' }); }

function crumbleUpdate(dt) {
  for (const [k, c] of crumbles) {
    if (c.t > 0) { c.t -= dt; if (c.t <= 0) { grid[k] = 0; c.back = 2.4; F.burst(c.tx * TS + 10, c.ty * TS + 10, [WTH[world()].rock, WTH[world()].top2], 8, 90, { kind: 'sq', r: 3 }); } }
    else if (c.back > 0) { c.back -= dt; if (c.back <= 0) { const bx = c.tx * TS, by = c.ty * TS; if (P.x + P.w > bx && P.x < bx + TS && P.y + P.h > by && P.y < by + TS) c.back = 0.3; else { grid[k] = CRUMBLE; crumbles.delete(k); } } }
  }
}

// ---------- nguy hiểm, vật phẩm ----------
function hazards() {
  const bx = P.x + 2, by = P.y + 3, bw = P.w - 4, bh = P.h - 5;
  const hit = (x, y, w, h) => bx < x + w && bx + bw > x && by < y + h && by + bh > y;
  for (let ty = Math.floor(by / TS); ty <= Math.floor((by + bh) / TS); ty++) for (let tx = Math.floor(bx / TS); tx <= Math.floor((bx + bw) / TS); tx++) {
    const v = at(tx, ty), x = tx * TS, y = ty * TS;
    if (v === SPK_U && hit(x + 2, y + 9, 16, 11)) return die();
    if (v === SPK_D && hit(x + 2, y, 16, 11)) return die();
    if (v === SPK_L && hit(x + 9, y + 2, 11, 16)) return die();
    if (v === SPK_R && hit(x, y + 2, 11, 16)) return die();
  }
  if (P.y > lv.H * TS + 40) return die();
  for (const e of ents) {
    if (e.t === 'saw') { const cx = clamp(e.px, bx, bx + bw), cy = clamp(e.py, by, by + bh); if (Math.hypot(e.px - cx, e.py - cy) < e.r - 3) return die(); }
    else if (e.t === 'fire' && e.burn) { if (hit(e.x * TS + 5, (e.y - e.h + 1) * TS + 4, 10, e.h * TS - 4)) return die(); }
    else if (e.t === 'laser' && e.live) { if (hit(e.x * TS + 7, e.y0 * TS, 6, (e.y1 - e.y0 + 1) * TS)) return die(); }
    else if (e.t === 'coin' && !e.got) { if (Math.abs(e.x * TS + 10 - (P.x + 6)) < 14 && Math.abs(e.y * TS + 10 - (P.y + 9)) < 16) { e.got = true; got.coins++; snd.coin(); F.burst(e.x * TS + 10, e.y * TS + 10, ['#ffd36a', '#fff3c4'], 6, 80, { g: 0, life: 0.35, r: 2 }); F.text(e.x * TS + 10, e.y * TS, '+1', '#ffd36a', 11, 0.6); } }
    else if (e.t === 'scroll' && !e.got) { if (Math.abs(e.x * TS + 10 - (P.x + 6)) < 16 && Math.abs(e.y * TS + 10 - (P.y + 9)) < 18) { e.got = true; got.scroll = true; snd.power(); F.burst(e.x * TS + 10, e.y * TS + 10, ['#ffd36a', '#ff6b6b', '#fff'], 24, 200, { g: 100 }); F.ring(e.x * TS + 10, e.y * TS + 10, '#ffd36a', 50, 0.5, 5); F.text(e.x * TS + 10, e.y * TS - 8, T('Bí kíp!', 'Scroll!'), '#ffd36a', 15); Hub.vibrate(30); } }
    else if (e.t === 'check' && !e.on) { if (Math.abs(e.x * TS + 10 - (P.x + 6)) < 16 && Math.abs(e.y * TS + 10 - (P.y + 9)) < 26) { e.on = true; spawn = { x: e.x * TS + 4, y: (e.y + 1) * TS - 18 }; snd.tone(660, 0.12, { type: 'triangle', vol: 0.12 }); snd.tone(990, 0.2, { type: 'triangle', vol: 0.1, delay: 0.08 }); F.burst(e.x * TS + 10, e.y * TS - 6, ['#ffd36a', '#ff9a3c'], 14, 120, { g: -60 }); } }
    else if (e.t === 'crystal' && (e.cd || 0) <= 0) { if (Math.abs(e.x * TS - (P.x + 6)) < 14 && Math.abs(e.y * TS - (P.y + 9)) < 16 && P.dash < 1) { P.dash = 1; e.cd = 2.2; snd.tone(1200, 0.12, { type: 'sine', vol: 0.15 }); snd.tone(1800, 0.16, { type: 'sine', vol: 0.1, delay: 0.05 }); F.burst(e.x * TS, e.y * TS, ['#9ff5ff', '#fff'], 14, 140, { g: 0 }); } }
    else if (e.t === 'spring') { if (P.vy >= 0 && hit(e.x * TS + 2, e.y * TS + 10, 16, 10)) { P.vy = -SPRING; P.dash = 1; P.dashT = 0; P.ground = false; e.anim = 0.3; snd.tone(300, 0.25, { type: 'square', vol: 0.1, slide: 900, lp: 2000 }); P.sq = -0.35; } }
    else if (e.t === 'goal' && mode === 'play') { if (Math.abs(e.x * TS + 10 - (P.x + 6)) < 18 && Math.abs(e.y * TS - (P.y + 9)) < 40) return levelClear(); }
  }
  if (chaser && P.x < chaser.x + 26) return die();
}
function die() {
  if (P.dead || mode !== 'play' || P.spawnT > 0.2) return;
  P.dead = 0.55; deaths++; D.deaths++;
  const sk = skin();
  F.burst(P.x + 6, P.y + 9, [sk.body, sk.scarf, '#fff'], 26, 260, { g: 200, kind: 'sq', r: 3 });
  F.ring(P.x + 6, P.y + 9, sk.scarf, 40, 0.4, 5); F.shake(7, 0.3); F.flash(sk.scarf, 0.1);
  snd.hurt(); snd.noise(0.25, { vol: 0.2, freq: 1200, slide: 200 }); Hub.vibrate(40);
  if (D.deaths >= 100) Hub.unlock('deaths100');
  if (run.kind === 'trial') {
    run.lives--; if (run.lives <= 0) { P.dead = 99; setTimeout(trialOver, 700); }
  }
}

// ---------- vòng lặp ----------
function update(dt) {
  tAll += dt;
  if (mode === 'menu') { F.update(dt); if (lv) { cam.x += dt * 30; if (cam.x > lv.W * TS - S.W) cam.x = 0; const tx = Math.floor((cam.x + S.W / 2) / TS); let sy = 0; while (sy < lv.H - 1 && !solidAt(tx, sy)) sy++; cam.y = lerp(cam.y, clamp(sy * TS - S.H * 0.62, 0, Math.max(0, lv.H * TS - S.H)), 1 - Math.exp(-dt * 1.5)); ambUpdate(dt); } return; }
  if (!lv) return;
  F.update(dt);
  const inp = readInput();
  if (hitstop > 0) { hitstop -= dt; K.end(); pad.end(); return; }
  if (mode === 'clear') { clearT += dt; P.vx *= 0.9; ambUpdate(dt); K.end(); pad.end(); return; }
  if (mode !== 'play') { K.end(); pad.end(); return; }
  if (timing && !P.dead) time += dt;
  for (const e of ents) {
    if (e.t === 'saw') { const a = time * e.sp + e.ph; e.px = (e.x + Math.sin(a) * e.ax) * TS; e.py = (e.y + Math.sin(a) * e.ay) * TS; }
    else if (e.t === 'fire') { const k = ((tAll + e.ph) % e.per) / e.per; e.warn = k > 0.45 && k < 0.6; e.burn = k >= 0.6; }
    else if (e.t === 'laser') { const k = ((tAll + e.ph) % e.per) / e.per; e.warn = k > 1 - e.on - 0.12 && k <= 1 - e.on; e.live = k > 1 - e.on; }
    else if (e.t === 'mover') { const k = (Math.sin(tAll * e.sp / ((e.x1 - e.x0) * TS) * Math.PI + e.ph) + 1) / 2; const nx = lerp(e.x0, e.x1, k) * TS; e.vx = e.px == null ? 0 : (nx - e.px) / dt; e.px = nx; }
    else if (e.t === 'crystal') e.cd = (e.cd || 0) - dt;
    else if (e.t === 'spring') e.anim = Math.max(0, (e.anim || 0) - dt);
  }
  if (P.onMover && !P.dead) { const dx = P.onMover.vx * dt; moveBox(P, dx, 0, TS, solidAt); }
  updatePlayer(dt, inp);
  crumbleUpdate(dt);
  if (chaser && timing && !P.dead) {
    const gap = P.x - chaser.x; const sp = chaser.sp * (gap > 18 * TS ? 1.9 : gap > 11 * TS ? 1.25 : 1);
    chaser.x += sp * dt; chaser.roar -= dt;
    if (chaser.roar <= 0) { chaser.roar = rand(3, 5); snd.noise(0.6, { vol: 0.12, freq: 200, slide: 90 }); F.shake(2.5, 0.4); }
  }
  // khăn quàng
  const sk = P.scarf, hx = P.x + 6 - P.face * 3, hy = P.y + 5;
  sk[0].x = hx; sk[0].y = hy;
  for (let i = 1; i < sk.length; i++) {
    const s = sk[i], vx = (s.x - s.px) * 0.86, vy = (s.y - s.py) * 0.86;
    s.px = s.x; s.py = s.y; s.x += vx - P.face * 0.6 * dt * 60 * 0.3; s.y += vy + 0.25 * dt * 60 * 0.4 + Math.sin(tAll * 10 + i) * 0.15;
    const p = sk[i - 1], dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy) || 1, L = 3.2;
    s.x = p.x + dx / d * L; s.y = p.y + dy / d * L;
  }
  for (const g of ghosts) g.t += dt; ghosts = ghosts.filter((g) => g.t < 0.25);
  camUpdate(dt);
  ambUpdate(dt);
  K.end(); pad.end();
}
function clampCam() {
  const mw = lv.W * TS, mh = lv.H * TS;
  cam.x = mw > S.W ? clamp(cam.x, 0, mw - S.W) : (mw - S.W) / 2;
  cam.y = mh > S.H ? clamp(cam.y, 0, mh - S.H) : mh - S.H;
}
function camUpdate(dt) {
  if (P.dead) return;
  const tx = P.x + 6 - S.W / 2 + P.face * Math.min(70, S.W * 0.12) + (chaser ? S.W * 0.12 : 0), ty = P.y - S.H * 0.52;
  cam.x = lerp(cam.x, tx, 1 - Math.exp(-dt * 5)); cam.y = lerp(cam.y, ty, 1 - Math.exp(-dt * (P.vy > 300 ? 9 : 4)));
  clampCam();
}

// ---------- hạt môi trường ----------
function initAmb() { amb = []; for (let i = 0; i < 40; i++) amb.push({ x: Math.random(), y: Math.random(), s: rand(0.4, 1), p: Math.random() * 6 }); }
function ambUpdate(dt) {
  const k = WTH[world()].amb;
  for (const a of amb) {
    if (k === 'snow') { a.y += dt * 0.08 * a.s; a.x += Math.sin(tAll + a.p) * dt * 0.02; }
    else if (k === 'rain') { a.y += dt * 1.4 * a.s; a.x -= dt * 0.25 * a.s; }
    else if (k === 'ember') { a.y -= dt * 0.07 * a.s; a.x += Math.sin(tAll * 2 + a.p) * dt * 0.02; }
    else { a.x += Math.sin(tAll * 0.7 + a.p) * dt * 0.02; a.y += Math.cos(tAll * 0.5 + a.p) * dt * 0.015; }
    a.x = (a.x + 1) % 1; a.y = (a.y + 1) % 1;
  }
}

// ---------- đồ họa ----------
function buildSprites() {
  sprWorld = run ? run.w : 0;
  const th = WTH[sprWorld], sc = S.k * S.dpr;
  tileSpr = [];
  for (let m = 0; m < 16; m++) tileSpr.push(sprite(TS, TS, (g) => drawTile(g, th, m, sprWorld), sc));
  tileSpr.crumble = sprite(TS, TS, (g) => { drawTile(g, th, 0, sprWorld); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(4, 2); g.lineTo(9, 9); g.lineTo(6, 14); g.moveTo(9, 9); g.lineTo(15, 8); g.lineTo(18, 16); g.stroke(); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, TS, 2); }, sc);
  tileSpr.spike = [0, 1, 2, 3].map((o) => sprite(TS, TS, (g) => drawSpike(g, o, th), sc));
}
function drawTile(g, th, m, wi) {
  // m: bit 1 = trống phía trên, 2 = phải, 4 = dưới, 8 = trái
  const gr = g.createLinearGradient(0, 0, 0, TS); gr.addColorStop(0, th.rock); gr.addColorStop(1, th.rock2);
  g.fillStyle = gr; g.fillRect(0, 0, TS, TS);
  // hoa văn đá
  g.fillStyle = 'rgba(255,255,255,.05)';
  if (wi === 3) { g.fillRect(0, 9, TS, 1.5); g.fillRect(9, 0, 1.5, 9); g.fillRect(4, 10, 1.5, 10); }
  else if (wi === 4) { g.fillStyle = 'rgba(199,125,255,.12)'; g.fillRect(8, 6, 4, 1); g.fillRect(9.5, 4, 1, 5); }
  else { g.beginPath(); g.arc(6, 13, 2.2, 0, 7); g.arc(15, 6, 1.6, 0, 7); g.fill(); }
  if (wi === 2) { g.strokeStyle = 'rgba(255,120,40,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(2, 16); g.lineTo(7, 12); g.lineTo(12, 15); g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,.22)';
  if (m & 4) g.fillRect(0, TS - 3, TS, 3);
  if (m & 2) g.fillRect(TS - 2, 0, 2, TS);
  g.fillStyle = 'rgba(255,255,255,.08)';
  if (m & 8) g.fillRect(0, 0, 2, TS);
  if (m & 1) {
    const tg = g.createLinearGradient(0, 0, 0, 7); tg.addColorStop(0, th.top); tg.addColorStop(1, th.top2);
    g.fillStyle = tg; g.fillRect(0, 0, TS, 5);
    g.beginPath(); for (let i = 0; i <= 5; i++) { const x = i * 4; g.moveTo(x, 4); g.quadraticCurveTo(x + 2, 9 - (i % 2) * 2, x + 4, 4); } g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, TS, 1.2);
    if (wi === 0) { g.fillStyle = th.top; g.fillRect(3, -0, 1, 0); }
  }
}
function drawSpike(g, o, th) {
  g.save(); g.translate(TS / 2, TS / 2); g.rotate([0, Math.PI, -Math.PI / 2, Math.PI / 2][o]); g.translate(-TS / 2, -TS / 2);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(1, TS - 3, TS - 2, 3);
  for (let i = 0; i < 3; i++) {
    const x = 1 + i * 6;
    const gr = g.createLinearGradient(x, 8, x + 6, 8); gr.addColorStop(0, '#e9eef7'); gr.addColorStop(0.5, '#aab3c8'); gr.addColorStop(1, '#5d667c');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, TS - 2); g.lineTo(x + 3, 8); g.lineTo(x + 6, TS - 2); g.closePath(); g.fill();
    g.fillStyle = th.acc; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x + 2.2, 11); g.lineTo(x + 3, 8); g.lineTo(x + 3.8, 11); g.fill(); g.globalAlpha = 1;
  }
  g.restore();
}
function buildBg() {
  const th = WTH[world()], W = Math.ceil(S.W), H = Math.ceil(S.H), sc = S.k * S.dpr;
  const sky = sprite(W, H, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.62, th.sky[1]); gr.addColorStop(1, th.sky[2]);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const r = Math.min(W, H) * 0.11, mx = W * 0.74, my = H * 0.24;
    const gl = g.createRadialGradient(mx, my, r * 0.5, mx, my, r * 3.2); gl.addColorStop(0, th.moon + '66'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
    g.fillStyle = th.moon; g.beginPath(); g.arc(mx, my, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.07)'; g.beginPath(); g.arc(mx - r * 0.3, my - r * 0.2, r * 0.22, 0, 7); g.arc(mx + r * 0.35, my + r * 0.3, r * 0.15, 0, 7); g.fill();
    const rn = (i) => ((Math.sin(i * 127.1) * 43758.5) % 1 + 1) % 1;
    for (let i = 0; i < 70; i++) { g.globalAlpha = 0.25 + rn(i + 3) * 0.6; g.fillStyle = '#fff'; g.fillRect(rn(i) * W, rn(i + 9) * H * 0.55, 1.2, 1.2); }
    g.globalAlpha = 1;
  }, sc);
  const layer = (w, h, col, fn) => sprite(w, h, (g) => { g.fillStyle = col; fn(g, w, h); }, sc);
  const far = layer(800, 260, th.far, (g, w, h) => {
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) g.lineTo(x, h * 0.55 - Math.abs(Math.sin(x * 0.011) * 70) - Math.sin(x * 0.037) * 18 - (world() === 1 ? Math.abs(Math.sin(x * 0.006)) * 60 : 0));
    g.lineTo(w, h); g.fill();
    if (world() === 3 || world() === 0) { for (let i = 0; i < 3; i++) { const x = 120 + i * 260, y = h * 0.42; g.fillRect(x - 3, y, 6, h - y); for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x - 30 + k * 4, y + k * 22); g.lineTo(x + 30 - k * 4, y + k * 22); g.lineTo(x + 18 - k * 4, y + k * 22 - 10); g.lineTo(x - 18 + k * 4, y + k * 22 - 10); g.fill(); } } }
  });
  const mid = layer(600, 300, th.mid, (g, w, h) => {
    const wi = world();
    if (wi === 0) { for (let i = 0; i < 14; i++) { const x = i * 44 + (i % 3) * 9, bw = 7 + (i % 3) * 2; g.fillRect(x, h * 0.1 + (i % 4) * 12, bw, h); for (let y = h * 0.2; y < h; y += 34) g.fillRect(x - 1, y, bw + 2, 3); g.beginPath(); g.ellipse(x + 12, h * 0.15 + (i % 4) * 12, 14, 4, -0.5, 0, 7); g.fill(); } }
    else if (wi === 1) { for (let i = 0; i < 8; i++) { const x = i * 80 + 20, y = h * 0.35 + (i % 3) * 20; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 26, h); g.lineTo(x + 26, h); g.fill(); g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x - 18, y + 20); g.lineTo(x + 18, y + 20); g.fill(); } }
    else if (wi === 2) { for (let i = 0; i < 6; i++) { const x = i * 100 + 30; g.fillRect(x, h * 0.3, 18, h); g.fillRect(x - 6, h * 0.3, 30, 8); g.fillRect(x - 6, h * 0.55, 30, 6); } }
    else if (wi === 3) { for (let i = 0; i < 5; i++) { const x = i * 120 + 40, y = h * 0.25 + (i % 2) * 30; g.fillRect(x, y, 40, h); for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x - 16, y + k * 40); g.quadraticCurveTo(x + 20, y + k * 40 - 22, x + 56, y + k * 40); g.lineTo(x + 46, y + k * 40 + 6); g.lineTo(x - 6, y + k * 40 + 6); g.fill(); } } }
    else { for (let i = 0; i < 7; i++) { const x = i * 86 + 20, y = h * 0.25 + (i % 3) * 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y + 40); g.lineTo(x + 8, h); g.lineTo(x - 8, h); g.lineTo(x - 14, y + 40); g.fill(); } }
    g.fillRect(0, h - 30, w, 30);
  });
  bgCache = { sky, far, mid, key: W + 'x' + H + ':' + world() + ':' + sc };
}
function drawBg() {
  const W = Math.ceil(S.W), H = Math.ceil(S.H);
  if (!bgCache || bgCache.key !== W + 'x' + H + ':' + world() + ':' + S.k * S.dpr) buildBg();
  ctx.drawImage(bgCache.sky, 0, 0, W, H);
  const par = (img, w, h, f, yOff) => { const ox = -((cam.x * f) % w + w) % w, y = H - h + yOff - Math.min(40, cam.y * f * 0.15); for (let x = ox; x < W; x += w) ctx.drawImage(img, x, y, w, h); };
  par(bgCache.far, 800, 260, 0.12, 20);
  par(bgCache.mid, 600, 300, 0.3, 40);
  if (world() === 3 && Math.sin(tAll * 0.7) > 0.985) { ctx.fillStyle = 'rgba(220,255,250,.18)'; ctx.fillRect(0, 0, W, H); }
}
function drawAmb() {
  const th = WTH[world()], W = S.W, H = S.H;
  for (const a of amb) {
    const x = a.x * W, y = a.y * H;
    if (th.amb === 'snow') { ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + a.s * 0.4) + ')'; ctx.beginPath(); ctx.arc(x, y, 1 + a.s * 1.4, 0, 7); ctx.fill(); }
    else if (th.amb === 'rain') { ctx.strokeStyle = 'rgba(180,240,230,.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14 * a.s); ctx.stroke(); }
    else if (th.amb === 'ember') glow(ctx, x, y, 4 + a.s * 3, 'rgba(255,150,60,.9)', 0.5 + 0.4 * Math.sin(tAll * 3 + a.p));
    else if (th.amb === 'fly') glow(ctx, x, y, 4 + a.s * 3, 'rgba(255,240,140,.95)', 0.3 + 0.5 * Math.max(0, Math.sin(tAll * 2 + a.p)));
    else glow(ctx, x, y, 3 + a.s * 4, 'rgba(224,170,255,.9)', 0.4 + 0.3 * Math.sin(tAll * 1.5 + a.p));
  }
}
function drawTiles() {
  const x0 = Math.max(0, Math.floor(cam.x / TS)), x1 = Math.min(lv.W - 1, Math.floor((cam.x + S.W) / TS));
  const y0 = Math.max(0, Math.floor(cam.y / TS)), y1 = Math.min(lv.H - 1, Math.floor((cam.y + S.H) / TS));
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const v = grid[ty * lv.W + tx]; if (!v) continue;
    const x = tx * TS, y = ty * TS;
    if (v === SOLID) {
      const m = (solidAt(tx, ty - 1) ? 0 : 1) | (solidAt(tx + 1, ty) ? 0 : 2) | (ty + 1 >= lv.H || solidAt(tx, ty + 1) ? 0 : 4) | (solidAt(tx - 1, ty) ? 0 : 8);
      ctx.drawImage(tileSpr[m], x, y, TS + 0.6, TS + 0.6);
      if (dep(tx, ty)) { ctx.fillStyle = 'rgba(5,3,12,' + dep(tx, ty) * 0.13 + ')'; ctx.fillRect(x, y, TS + 0.6, TS + 0.6); }
    } else if (v === CRUMBLE) {
      const c = crumbles.get(ty * lv.W + tx); const sh = c && c.t > 0 ? (Math.random() - 0.5) * 2.2 : 0;
      ctx.drawImage(tileSpr.crumble, x + sh, y, TS, TS);
    } else if (v >= SPK_U && v <= SPK_R) ctx.drawImage(tileSpr.spike[v - SPK_U], x, y, TS, TS);
  }
  // khối vỡ đang hồi lại: viền mờ
  for (const c of crumbles.values()) if (c.t <= 0 && c.back < 0.6) { ctx.globalAlpha = 0.3 * (1 - c.back / 0.6); ctx.drawImage(tileSpr.crumble, c.tx * TS, c.ty * TS, TS, TS); ctx.globalAlpha = 1; }
}
function dep(tx, ty) { let n = 0; for (let k = 1; k <= 4; k++) { if (solidAt(tx, ty - k)) n++; else break; } return n; }
function drawEnts() {
  const th = WTH[world()];
  for (const e of ents) {
    const x = e.x * TS, y = (e.y || 0) * TS;
    if (x < cam.x - 80 || x > cam.x + S.W + 80) continue;
    if (e.t === 'coin' && !e.got) { const s = Math.abs(Math.cos(tAll * 3 + e.x)); glow(ctx, x + 10, y + 10, 12, 'rgba(255,211,106,.5)'); ctx.fillStyle = '#ffcf4a'; ctx.beginPath(); ctx.ellipse(x + 10, y + 10, 5.5 * s + 1, 6.5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.fillRect(x + 9.4, y + 6, 1.2 * s, 8); }
    else if (e.t === 'scroll' && !e.got) { const b = Math.sin(tAll * 3) * 3; glow(ctx, x + 10, y + 10 + b, 26, 'rgba(255,211,106,.55)'); ctx.save(); ctx.translate(x + 10, y + 10 + b); ctx.rotate(Math.sin(tAll * 2) * 0.15); ctx.fillStyle = '#f3e3c0'; rr(ctx, -9, -6, 18, 12, 3); ctx.fill(); ctx.fillStyle = '#c0392b'; ctx.fillRect(-11, -7, 4, 14); ctx.fillRect(7, -7, 4, 14); ctx.fillStyle = '#7a4a1a'; ctx.fillRect(-4, -2, 8, 1.4); ctx.fillRect(-4, 1, 6, 1.4); ctx.restore(); }
    else if (e.t === 'check') { ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x + 9, y - 14, 3, 34); ctx.fillStyle = e.on ? '#ffb347' : '#5a4a6a'; rr(ctx, x + 3, y - 20, 15, 14, 4); ctx.fill(); if (e.on) glow(ctx, x + 10, y - 13, 30 + Math.sin(tAll * 6) * 3, 'rgba(255,180,70,.7)'); ctx.fillStyle = e.on ? '#fff0c0' : '#2a2238'; ctx.fillRect(x + 7, y - 16, 7, 6); ctx.fillStyle = '#c0392b'; ctx.fillRect(x + 3, y - 22, 15, 3); }
    else if (e.t === 'goal') { drawGoal(x, y, th); }
    else if (e.t === 'saw') { drawSaw(e.px, e.py, e.r, e); }
    else if (e.t === 'spring') { const k = (e.anim || 0) / 0.3; ctx.fillStyle = '#555c70'; ctx.fillRect(x + 3, y + 16, 14, 4); ctx.strokeStyle = '#c9d1e6'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 4; i++) { const yy = y + 16 - i * (2 + k * 3); ctx.moveTo(x + 5, yy); ctx.lineTo(x + 15, yy - 1.5); } ctx.stroke(); ctx.fillStyle = th.acc; rr(ctx, x + 1, y + 8 - k * 10, 18, 4, 2); ctx.fill(); }
    else if (e.t === 'crystal') { const on = e.cd <= 0; ctx.save(); ctx.translate(x, y + Math.sin(tAll * 3) * 2); ctx.rotate(tAll * (on ? 1.2 : 0.3)); ctx.globalAlpha = on ? 1 : 0.25; if (on) glow(ctx, 0, 0, 22, 'rgba(150,240,255,.6)'); ctx.fillStyle = '#9ff5ff'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 0); ctx.lineTo(0, 9); ctx.lineTo(-7, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(3, 0); ctx.lineTo(0, 1); ctx.lineTo(-3, 0); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1; }
    else if (e.t === 'mover') { const px = e.px; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(px + 2, y + 6, e.w * TS, 8); const gr = ctx.createLinearGradient(0, y, 0, y + 10); gr.addColorStop(0, '#c9a46a'); gr.addColorStop(1, '#7a5a30'); ctx.fillStyle = gr; rr(ctx, px, y, e.w * TS, 10, 3); ctx.fill(); ctx.fillStyle = th.acc; ctx.fillRect(px + 4, y + 3, e.w * TS - 8, 2); }
    else if (e.t === 'fire') {
      ctx.fillStyle = '#4a4050'; rr(ctx, x + 3, y + 12, 14, 8, 2); ctx.fill(); ctx.fillStyle = e.warn || e.burn ? '#ff8a3d' : '#2a2030'; ctx.fillRect(x + 6, y + 12, 8, 2);
      if (e.warn) { F.add({ x: x + 10 + rand(-3, 3), y: y + 10, vy: -60, c: 'rgba(255,140,60,.8)', r: 2, life: 0.25 }); }
      if (e.burn) { const h = e.h * TS; for (let i = 0; i < 3; i++) { const f = 1 - i * 0.28, w = 8 * f + Math.sin(tAll * 30 + i) * 1.5; const gr = ctx.createLinearGradient(0, y + 12, 0, y + 12 - h * f); gr.addColorStop(0, ['#ffef9a', '#ffb347', '#ff5a2a'][i]); gr.addColorStop(1, 'rgba(255,60,20,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x + 10 - w, y + 12); ctx.quadraticCurveTo(x + 10 - w * 0.6 + Math.sin(tAll * 20) * 2, y + 12 - h * f * 0.6, x + 10, y + 12 - h * f); ctx.quadraticCurveTo(x + 10 + w * 0.6, y + 12 - h * f * 0.6, x + 10 + w, y + 12); ctx.fill(); } glow(ctx, x + 10, y - h * 0.3, 30, 'rgba(255,120,40,.5)'); }
    }
    else if (e.t === 'laser') {
      const xx = x + 10, y0 = e.y0 * TS, y1 = (e.y1 + 1) * TS;
      ctx.fillStyle = '#555066'; rr(ctx, xx - 7, y0 - 2, 14, 7, 2); ctx.fill(); ctx.fillStyle = e.live ? '#ff3d6e' : e.warn ? '#ffb3c6' : '#2a2238'; ctx.fillRect(xx - 3, y0 + 3, 6, 3);
      if (e.live) { glow(ctx, xx, (y0 + y1) / 2, 30, 'rgba(255,61,110,.35)'); ctx.fillStyle = 'rgba(255,61,110,.55)'; ctx.fillRect(xx - 4, y0 + 5, 8, y1 - y0 - 5); ctx.fillStyle = '#fff'; ctx.fillRect(xx - 1.2, y0 + 5, 2.4, y1 - y0 - 5); }
      else if (e.warn) { ctx.fillStyle = 'rgba(255,61,110,.35)'; ctx.fillRect(xx - 0.6, y0 + 5, 1.2, y1 - y0 - 5); }
    }
    else if (e.t === 'sign') {
      ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x + 8, y + 4, 3, 16); ctx.fillStyle = '#c9a46a'; rr(ctx, x - 22, y - 16, 64, 22, 4); ctx.fill(); ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 1.5; ctx.stroke();
      const s = e.k === 'wall' ? T('Nhảy vào tường!', 'Wall jump!') : T('Lướt: ' + (Hub.isTouch ? 'LƯỚT' : 'X'), 'Dash: ' + (Hub.isTouch ? 'DASH' : 'X'));
      txt(ctx, s, x + 10, y - 5, { size: 8.5, color: '#3a2410', max: 58 });
    }
  }
}
function drawGoal(x, y, th) {
  const gx = x + 10, gy = y + 20;
  glow(ctx, gx, gy - 30, 60, th.acc + '88', 0.6 + Math.sin(tAll * 3) * 0.2);
  ctx.fillStyle = '#b3261e'; ctx.fillRect(gx - 24, gy - 54, 6, 54); ctx.fillRect(gx + 18, gy - 54, 6, 54);
  ctx.fillStyle = '#d63a2f'; ctx.beginPath(); ctx.moveTo(gx - 34, gy - 58); ctx.quadraticCurveTo(gx, gy - 66, gx + 34, gy - 58); ctx.lineTo(gx + 32, gy - 52); ctx.lineTo(gx - 32, gy - 52); ctx.fill();
  ctx.fillStyle = '#2a1414'; ctx.fillRect(gx - 34, gy - 60, 68, 3); ctx.fillStyle = '#b3261e'; ctx.fillRect(gx - 26, gy - 44, 52, 5);
  ctx.fillStyle = '#ffd36a'; rr(ctx, gx - 6, gy - 50, 12, 12, 2); ctx.fill();
  for (let i = 0; i < 3; i++) { const a = tAll * 2 + i * 2.1; ctx.fillStyle = 'rgba(255,240,200,.7)'; ctx.beginPath(); ctx.arc(gx + Math.cos(a) * 16, gy - 24 + Math.sin(a * 1.3) * 10, 1.6, 0, 7); ctx.fill(); }
}
function drawSaw(x, y, r, e) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tAll * 12);
  ctx.fillStyle = '#c9d1e6'; ctx.beginPath();
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr2 = i % 2 ? r * 0.78 : r; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
  ctx.fill(); ctx.fillStyle = '#7d8599'; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, 7); ctx.fill();
  ctx.fillStyle = WTH[world()].acc; ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, 1.6); ctx.stroke();
  ctx.restore();
  void e;
}
function skin() { return SKINS.find((s) => s.id === D.skin) || SKINS[0]; }
export function drawNinja(g, x, y, o) {
  // x,y = tâm chân; o: { face, sq, run, sk, dash, air, wall, scarf:[pts] (toạ độ tuyệt đối), alpha }
  const sk = o.sk, f = o.face || 1, sq = o.sq || 0;
  g.save(); g.globalAlpha = o.alpha == null ? (sk.ghost ? 0.75 : 1) : o.alpha;
  if (o.scarf) { g.strokeStyle = o.dashOff ? '#7a7590' : sk.scarf; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(o.scarf[0].x, o.scarf[0].y); for (let i = 1; i < o.scarf.length; i++) g.lineTo(o.scarf[i].x, o.scarf[i].y); g.stroke(); }
  g.translate(x, y); g.scale(f * (1 + sq * 0.6), 1 - sq);
  if (sk.glow) glow(g, 0, -9, 18, 'rgba(199,125,255,.6)');
  const leg = o.air ? 0 : Math.sin(o.run || 0) * 3.5;
  g.fillStyle = shade(sk.body, -0.25);
  g.fillRect(-4 + leg * 0.6, -5, 3, 5); g.fillRect(1 - leg * 0.6, -5, 3, 5);
  g.fillStyle = sk.body; rr(g, -6, -15, 12, 11, 4); g.fill();
  rr(g, -7, -22, 14, 10, 5); g.fill();
  if (sk.panda) { g.fillStyle = '#1c1c1c'; g.beginPath(); g.arc(-5, -22, 2.6, 0, 7); g.arc(5, -22, 2.6, 0, 7); g.fill(); }
  g.fillStyle = sk.scarf; g.fillRect(-7, -19.5, 14, 2.2); g.fillRect(-6, -10, 12, 2);
  g.fillStyle = sk.panda ? '#fff' : '#f2d2b6'; rr(g, -1, -18, 8, 4, 2); g.fill();
  g.fillStyle = sk.eye; g.fillRect(1.2, -17.3, 2.2, 2.4); g.fillRect(4.4, -17.3, 2.2, 2.4);
  g.fillStyle = shade(sk.body, -0.3); g.fillRect(o.wall ? 4 : -9, -13 + (o.air ? -3 : leg * 0.3), 3, 6);
  g.restore();
}
function drawPlayer() {
  if (P.dead) return;
  const sk = skin();
  for (const gh of ghosts) drawNinja(ctx, gh.x + 6, gh.y + P.h, { sk: { ...sk, body: sk.scarf, eye: sk.scarf }, face: gh.f, alpha: 0.4 * (1 - gh.t / 0.25), air: 1 });
  if (P.spawnT > 0 && Math.floor(P.spawnT * 20) % 2) return;
  drawNinja(ctx, P.x + 6, P.y + P.h + 0.5, { sk, face: P.face, sq: P.sq, run: P.runT, air: !P.ground, wall: P.wall && !P.ground, scarf: P.scarf, dashOff: P.dash < 1 });
}
function drawChaser() {
  if (!chaser) return;
  const th = WTH[world()], x = chaser.x, top = cam.y - 40, H = S.H + 80;
  const gr = ctx.createLinearGradient(x - 140, 0, x + 40, 0); gr.addColorStop(0, '#000'); gr.addColorStop(0.7, 'rgba(10,0,20,.92)'); gr.addColorStop(1, 'rgba(10,0,20,0)');
  ctx.fillStyle = gr; ctx.fillRect(x - 600, top, 640, H);
  ctx.fillStyle = '#07030d'; ctx.beginPath(); ctx.moveTo(x - 600, top);
  for (let yy = 0; yy <= H; yy += 16) ctx.lineTo(x + 14 + Math.sin(tAll * 6 + yy * 0.05) * 10 + Math.sin(yy * 0.13) * 8, top + yy);
  ctx.lineTo(x - 600, top + H); ctx.fill();
  const ey = P.y - 20 + Math.sin(tAll * 2) * 10;
  for (const d of [-26, 26]) { glow(ctx, x - 20, ey + d, 26, th.bc + 'cc'); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x - 20, ey + d, 9, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = th.bc; ctx.beginPath(); ctx.ellipse(x - 17, ey + d, 3.5, 4.5, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x - 8, ey - 12 + i * 5); ctx.lineTo(x + 2, ey - 10 + i * 5); ctx.lineTo(x - 8, ey - 8 + i * 5); ctx.fill(); }
}
function drawHud() {
  const W = S.W, th = WTH[world()], sa = Hub.safe || { t: 0, l: 0 }, top = 8 + sa.t / S.k, left = 8 + sa.l / S.k;
  ctx.fillStyle = 'rgba(8,6,18,.55)'; rr(ctx, left, top, 150, 40, 12); ctx.fill();
  const label = run.kind === 'trial' ? T('Tầng ', 'Floor ') + run.floor : run.kind === 'daily' ? T('Màn hôm nay', 'Daily') : (run.w + 1) + '-' + (run.l + 1) + (lv.chase ? ' ★' : '');
  txt(ctx, label, left + 10, top + 13, { size: 12, align: 'left', color: th.acc });
  txt(ctx, fmtTime(time), left + 10, top + 29, { size: 13, align: 'left', color: '#fff' });
  txt(ctx, '☠ ' + deaths, left + 92, top + 13, { size: 11, align: 'left', color: 'rgba(255,255,255,.75)' });
  txt(ctx, '● ' + got.coins, left + 92, top + 29, { size: 11, align: 'left', color: '#ffd36a' });
  if (got.scroll) txt(ctx, '📜', left + 138, top + 20, { size: 12 });
  if (run.kind === 'trial') { for (let i = 0; i < run.lives; i++) { ctx.fillStyle = '#ff5d73'; const hx = left + 160 + i * 16, hy = top + 20; ctx.beginPath(); ctx.arc(hx - 3, hy - 2, 4, 0, 7); ctx.arc(hx + 3, hy - 2, 4, 0, 7); ctx.moveTo(hx - 7, hy); ctx.lineTo(hx, hy + 7); ctx.lineTo(hx + 7, hy); ctx.fill(); } }
  if (lv.chase) { txt(ctx, T(th.boss[0] + ' đang đuổi!', th.boss[1] + ' is coming!'), W / 2, top + 52, { size: 13, color: th.bc, stroke: 'rgba(0,0,0,.6)' }); }
  if (P.dashT <= 0 && P.dash < 1 && !P.ground) { /* gợi ý bằng màu khăn */ }
  if (!timing && mode === 'play' && run.l === 0 && run.w === 0 && run.kind === 'camp') {
    const s = Hub.isTouch ? T('Cần trái để chạy · NHẢY · LƯỚT (giữ hướng)', 'Stick to run · JUMP · DASH (hold a direction)') : T('← → chạy · Space nhảy · X lướt (kèm hướng)', '← → run · Space jump · X dash (with direction)');
    const bw = Math.min(340, W - 16); ctx.fillStyle = 'rgba(8,6,18,.6)'; rr(ctx, W / 2 - bw / 2, S.H * 0.3 - 16, bw, 32, 12); ctx.fill(); txt(ctx, s, W / 2, S.H * 0.3, { size: 12, color: '#fff', max: bw - 20 });
  }
}
function render() {
  if (!lv) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0c0716'; ctx.fillRect(0, 0, S.cv.width, S.cv.height); return; }
  S.begin();
  drawBg();
  const [sx, sy] = F.offset();
  const px = 1 / (S.k * S.dpr), cx = Math.round((cam.x - sx) / px) * px, cy = Math.round((cam.y - sy) / px) * px;
  ctx.save(); ctx.translate(-cx, -cy);
  drawTiles(); drawEnts(); drawPlayer(); F.draw(ctx); drawChaser();
  ctx.restore();
  drawAmb();
  if (mode === 'clear') { const k = Math.min(1, clearT / 0.6); ctx.fillStyle = 'rgba(255,240,200,' + (0.25 * (1 - k)) + ')'; ctx.fillRect(0, 0, S.W, S.H); }
  F.drawFlash(ctx, S.W, S.H);
  if (mode === 'play' || mode === 'clear') drawHud();
}

// ---------- luồng chơi ----------
function startLevel(w, l) {
  run = { kind: 'camp', w, l };
  D.cur = [w, l]; sv.save();
  loadLevel(levelOpts(w, l));
  enterPlay();
}
function startTrial() {
  run = { kind: 'trial', w: 0, l: 3, floor: 1, lives: 3, score: 0, coins: 0, seed: (Math.random() * 1e9) | 0 };
  trialFloor();
  enterPlay();
}
function trialFloor() {
  run.w = (run.floor - 1) % WORLDS; run.l = 5;
  loadLevel({ world: run.w, level: 5, seed: run.seed + run.floor * 7717, diff: Math.min(1, 0.15 + run.floor * 0.06), chase: run.floor % 5 === 0, len: 4 + Math.min(6, Math.floor(run.floor / 2)), endless: true });
}
function startDaily() {
  const sd = Hub.daily.seed; run = { kind: 'daily', w: sd % WORLDS, l: 5 };
  loadLevel({ world: run.w, level: 5, seed: sd, diff: 0.6, chase: false, len: 8 });
  enterPlay();
}
function enterPlay() {
  mode = 'play'; U.hide(); pad.show(true); $('pauseBtn').hidden = false;
  F.clear(); Hub.started();
  music.play({ id: 'w' + run.w, bpm: [112, 100, 128, 120, 92][run.w], root: [110, 98, 82.4, 123.5, 87.3][run.w], scale: [[0, 2, 3, 5, 7, 8, 10], [0, 2, 4, 7, 9], [0, 1, 4, 5, 7, 8, 10], [0, 2, 3, 7, 8], [0, 1, 3, 6, 7, 10]][run.w], prog: [[0, 5, 3, 4], [0, 3, 4, 2], [0, 1, 0, 6], [0, 4, 5, 3], [0, 6, 5, 1]][run.w], seed: 11 + run.w, lead: ['square', 'triangle', 'sawtooth', 'square', 'triangle'][run.w], beat: lv.chase ? 'k.k.s.k.k.k.s.ks' : 'k...s...k.k.s...' });
}
function levelClear() {
  mode = 'clear'; clearT = 0; P.vx *= 0.3;
  snd.win(); F.burst(P.x + 6, P.y, ['#ffd36a', '#ff6b6b', '#fff', WTH[world()].acc], 40, 260, { g: 150 }); F.shake(4, 0.3);
  if (Hub.race && Hub.race.on && run.kind === 'camp') { setTimeout(() => Hub.gameOver({ won: true, record: false, delay: 0 }), 700); return; } // [w25] Đua online: về đích
  if (run.kind === 'trial') {
    run.score += 100 + got.coins * 5 + Math.max(0, Math.round((lv.par * 1.4 - time) * 5)); run.coins += got.coins; D.coins += got.coins;
    if (run.floor % 5 === 0) run.lives = Math.min(5, run.lives + 1);
    if (run.floor >= 10) Hub.unlock('trial10');
    sv.save();
    setTimeout(() => { if (run && run.kind === 'trial') { run.floor++; trialFloor(); mode = 'play'; Hub.toast(T('Tầng ', 'Floor ') + run.floor); } }, 1100);
    return;
  }
  setTimeout(showClear, 900);
}
function medalOf(t, par) { return t <= par ? 3 : t <= par * 1.35 ? 2 : 1; }
function showClear() {
  pad.show(false); $('pauseBtn').hidden = true;
  const th = WTH[world()];
  let medal = medalOf(time, lv.par), isNew = false, prev = null;
  if (run.kind === 'camp') {
    const k = lvKey(run.w, run.l); prev = D.done[k]; isNew = !prev;
    const r = D.done[k] = { t: Math.min(prev ? prev.t : 1e9, time), d: Math.min(prev ? prev.d : 1e9, deaths), s: (prev && prev.s) || got.scroll, m: Math.max(prev ? prev.m : 0, medal) };
    D.coins += got.coins + (isNew ? 10 : 0) + (got.scroll && !(prev && prev.s) ? 25 : 0);
    if (run.l === PER_WORLD - 1) { Hub.unlock('w1'); if (deaths === 0) Hub.unlock('flawless'); if (run.w === WORLDS - 1) Hub.unlock('w5'); }
    if (deaths === 0 && run.w >= 1) Hub.unlock('nodeath');
    if (scrolls() >= 10) Hub.unlock('scroll10'); if (scrolls() >= WORLDS * PER_WORLD) Hub.unlock('scrollall');
    if (golds() >= 10) Hub.unlock('gold10');
    Hub.saveScore(Object.keys(D.done).length, { mode: 'camp' });
    void r;
  } else if (run.kind === 'daily') {
    const k = 'daily:' + Hub.daily.key, b = Hub.get(k, null); if (b == null || time < b) Hub.set(k, time);
    Hub.daily.complete({ t: time }); D.coins += got.coins + 30;
  }
  sv.save();
  const mc = ['#cd7f32', '#c0c8d8', '#ffd36a'][medal - 1];
  const last = run.kind === 'camp' && run.l === PER_WORLD - 1;
  const nextOk = run.kind === 'camp' && !(run.w === WORLDS - 1 && run.l === PER_WORLD - 1);
  U.show(`
    <div class="sp"></div>
    <p class="u-sub">${run.kind === 'camp' ? esc(T(th.n, th.e)) + ' · ' + (run.w + 1) + '-' + (run.l + 1) : esc(T('Màn hôm nay', 'Daily stage'))}</p>
    <h2 class="u-logo" style="font-size:clamp(1.8rem,7vw,2.8rem)">${last ? esc(T('Thoát khỏi ' + th.boss[0] + '!', 'Escaped the ' + th.boss[1] + '!')) : esc(T('Qua màn!', 'Stage clear!'))}</h2>
    <div class="medal" style="background:radial-gradient(circle at 35% 30%,#fff,${mc} 60%)">${['🥉', '🥈', '🥇'][medal - 1]}</div>
    <div class="res">
      <div><b>${fmtTime(time)}</b><small>${T('Thời gian', 'Time')} · ${T('vàng', 'gold')} ${fmtTime(lv.par)}</small></div>
      <div><b>${deaths}</b><small>${T('Lần ngã', 'Deaths')}</small></div>
      <div><b>● ${got.coins}${isNew ? ' +10' : ''}</b><small>${T('Xu', 'Coins')}</small></div>
      <div><b>${got.scroll ? '📜 ✓' : lv.ents.some((e) => e.t === 'scroll') ? '📜 –' : '—'}</b><small>${T('Bí kíp', 'Scroll')}</small></div>
    </div>
    <div class="u-row">
      ${nextOk ? `<button class="btn pri" data-act="next" data-focus>▶ ${T('Màn tiếp', 'Next stage')}</button>` : ''}
      <button class="btn" data-act="retry">↻ ${T('Chơi lại', 'Retry')}</button>
      <button class="btn" data-act="map">${T('Bản đồ', 'Map')}</button>
    </div>
    <div class="sp"></div>`);
  mode = 'menu';
}
function trialOver() {
  mode = 'trialOver'; pad.show(false); $('pauseBtn').hidden = true;
  if (run.score > D.trialBest) D.trialBest = run.score; sv.save();
  Hub.gameOver({ score: run.score, mode: 'trial', title: T('Hết mạng!', 'Out of lives!'), lines: [T('Tầng', 'Floor') + ': ' + run.floor, T('Xu', 'Coins') + ': ' + run.coins, T('Lần ngã', 'Deaths') + ': ' + deaths] });
}
U.on('next', () => { let { w, l } = run; l++; if (l >= PER_WORLD) { w++; l = 0; } startLevel(w, l); });
U.on('retry', () => { if (run.kind === 'daily') startDaily(); else startLevel(run.w, run.l); });
U.on('map', () => showMap(run && run.kind === 'camp' ? run.w : null));
U.on('home', () => showTitle());
U.on('play', () => { const [w, l] = D.cur; startLevel(w, l); });
U.on('trial', () => startTrial());
U.on('daily', () => startDaily());
U.on('shop', () => showShop());
U.on('world', (v) => showMap(+v));
U.on('lv', (v) => { const [w, l] = v.split('-').map(Number); startLevel(w, l); });
U.on('skin', (id) => {
  const s = SKINS.find((x) => x.id === id); if (!s) return;
  if (D.skins.includes(id)) { D.skin = id; sv.save(); snd.power(); }
  else if (D.coins >= s.price) { D.coins -= s.price; D.skins.push(id); D.skin = id; sv.save(); snd.win(); if (D.skins.length >= 4) Hub.unlock('skins'); }
  else { snd.hurt(); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); return; }
  showShop();
});

// ---------- menu ----------
function menuBg() {
  run = { kind: 'menu', w: Math.min(WORLDS - 1, D.cur[0]), l: 0 };
  loadLevel({ world: run.w, level: 4, seed: 99 + run.w, diff: 0.3, len: 8 });
  mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true;
  P.dead = 0; P.x = 1e5; // ẩn ninja khi ở menu
  music.play({ id: 'menu', bpm: 84, root: 110, scale: [0, 2, 3, 7, 8], prog: [0, 3, 4, 2], seed: 5, lead: 'triangle', beat: 'k.......s.......' });
}
function showTitle() {
  menuBg();
  const [w, l] = D.cur, n = Object.keys(D.done).length;
  U.show(`
    <div class="sp"></div>
    <h1 class="u-logo">${T('Ninja Bóng Đêm', 'Shadow Ninja')}<small>${T('Nhảy · Bám tường · Lướt', 'Jump · Wall-run · Dash')}</small></h1>
    <canvas class="u-hero" id="hero" width="420" height="150" aria-hidden="true"></canvas>
    <div class="u-stats"><div><b>${n}/${WORLDS * PER_WORLD}</b><small>${T('Màn', 'Stages')}</small></div><div><b>📜 ${scrolls()}</b><small>${T('Bí kíp', 'Scrolls')}</small></div><div><b>🥇 ${golds()}</b><small>${T('Huy chương vàng', 'Gold medals')}</small></div><div><b>● ${D.coins}</b><small>${T('Xu', 'Coins')}</small></div></div>
    <div class="u-col">
      <button class="btn pri" data-act="play" data-focus>▶ ${n ? T('Chơi tiếp', 'Continue') : T('Bắt đầu', 'Start')} <small style="opacity:.7">${w + 1}-${l + 1}</small></button>
      <button class="btn" data-act="map">🗺️ ${T('Bản đồ các màn', 'Stage map')}</button>
      <div class="u-row" style="width:100%"><button class="btn" style="flex:1" data-act="trial">❤️ ${T('Thử thách 3 mạng', '3-Life Trial')}</button><button class="btn" style="flex:1" data-act="daily">📅 ${T('Màn hôm nay', 'Daily')}</button></div>
      <button class="btn" data-act="shop">🥷 ${T('Tủ trang phục', 'Wardrobe')}</button>
    </div>
    <p class="u-keys">${Hub.isTouch ? T('Cần trái để chạy · NHẢY · LƯỚT theo hướng cần', 'Stick to run · JUMP · DASH in the stick direction') : T('<kbd>←</kbd><kbd>→</kbd> chạy · <kbd>Space</kbd> nhảy · <kbd>X</kbd> lướt (kèm <kbd>↑</kbd><kbd>↓</kbd> để lướt chéo) · tay cầm: A nhảy, X lướt', '<kbd>←</kbd><kbd>→</kbd> run · <kbd>Space</kbd> jump · <kbd>X</kbd> dash (add <kbd>↑</kbd><kbd>↓</kbd> for diagonals) · gamepad: A jump, X dash')}${D.trialBest ? ' · ' + T('Kỷ lục thử thách', 'Trial best') + ': ' + D.trialBest : ''}</p>
    <div class="sp"></div>`);
  heroAnim();
}
function heroAnim() {
  const c = $('hero'); if (!c) return; const g = c.getContext('2d'); const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = 420 * dpr; c.height = 150 * dpr;
  const sk = skin(), Z = 2.6; const pts = [];
  const tick = () => {
    if (!c.isConnected) return; requestAnimationFrame(tick);
    const t = performance.now() / 1000; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, 420, 150);
    glow(g, 210, 80, 110, 'rgba(255,93,115,.3)');
    const x = 210 + Math.sin(t * 1.1) * 120, hop = Math.abs(Math.sin(t * 2.6)), y = 140 - hop * 62, f = Math.cos(t * 1.1) >= 0 ? 1 : -1;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, 142, 30 - hop * 12, 5, 0, 0, 7); g.fill();
    // khăn: toạ độ trong hệ đã phóng to
    const lx = x / Z, ly = y / Z, hx = lx - f * 3, hy = ly - 13;
    if (!pts.length) for (let i = 0; i < 9; i++) pts.push({ x: hx - f * i * 3, y: hy });
    pts[0].x = hx; pts[0].y = hy;
    for (let i = 1; i < pts.length; i++) { const p = pts[i], q = pts[i - 1]; p.x = lerp(p.x, q.x - f * 3.2, 0.45); p.y = lerp(p.y, q.y + 0.4 + Math.sin(t * 9 + i) * 0.9, 0.45); }
    g.setTransform(dpr * Z, 0, 0, dpr * Z, 0, 0);
    drawNinja(g, lx, ly, { sk, face: f, run: t * 14, air: hop > 0.08, scarf: pts });
  };
  tick();
}
let mapW = 0;
function showMap(w) {
  if (mode !== 'menu') menuBg();
  if (w != null) mapW = w; else mapW = D.cur[0];
  const wOk = (i) => i === 0 || isDone(i - 1, PER_WORLD - 1);
  const tabs = WTH.map((t, i) => `<button class="w-tab" data-act="world" data-v="${i}" aria-pressed="${i === mapW}" ${wOk(i) ? '' : 'disabled'} style="background:linear-gradient(160deg,${t.sky[2]},${t.sky[0]})"><small>${T('Thế giới', 'World')} ${i + 1}</small>${esc(T(t.n, t.e))}</button>`).join('');
  let grid2 = '';
  for (let l = 0; l < PER_WORLD; l++) {
    const r = D.done[lvKey(mapW, l)], ok = unlockedLv(mapW, l), cur = D.cur[0] === mapW && D.cur[1] === l;
    grid2 += `<button class="lv${l === PER_WORLD - 1 ? ' boss' : ''}${cur ? ' cur' : ''}" data-act="lv" data-v="${mapW}-${l}" ${ok ? '' : 'disabled'}>${ok ? (l === PER_WORLD - 1 ? '👹' : l + 1) : '<span class="lk">🔒</span>'}${r ? `<i class="md" style="background:${['#cd7f32', '#c0c8d8', '#ffd36a'][r.m - 1]}"></i>${r.s ? '<i class="sc">📜</i>' : ''}<small>${fmtTime(r.t)}</small>` : ''}</button>`;
  }
  const th = WTH[mapW];
  U.show(`
    <div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Bản đồ', 'Map')}</h2><span class="pill">● ${D.coins}</span></div>
    <div class="w-tabs">${tabs}</div>
    <p class="u-sub">${esc(T(th.n, th.e))} · ${T('Trùm', 'Boss')}: <b style="color:${th.bc}">${esc(T(th.boss[0], th.boss[1]))}</b> · ${T(['Gai, hố, nhảy tường', 'Khối vỡ, lò xo', 'Lưỡi cưa, cột lửa', 'Bệ trôi, pha lê lướt', 'Tia laser, giếng sâu'][mapW], ['Spikes, pits, wall jumps', 'Crumbling blocks, springs', 'Saws, fire jets', 'Moving platforms, dash crystals', 'Lasers, deep shafts'][mapW])}</p>
    <div class="u-grid">${grid2}</div>
    <p class="u-keys">${T('Huy chương theo thời gian: 🥇 dưới mốc vàng, 🥈 dưới 135%. Mỗi màn có một 📜 bí kíp ở chỗ khó.', 'Time medals: 🥇 under gold time, 🥈 under 135%. Each stage hides one 📜 scroll in a tricky spot.')}</p>`);
}
function showShop() {
  if (mode !== 'menu') menuBg();
  U.show(`
    <div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Tủ trang phục', 'Wardrobe')}</h2><span class="pill">● ${D.coins}</span></div>
    <div class="u-cards">${SKINS.map((s) => { const own = D.skins.includes(s.id), on = D.skin === s.id; return `<div class="card skin-c${on ? ' sel' : ''}"><canvas data-skin="${s.id}" width="150" height="84"></canvas><h4>${esc(T(s.n, s.e))}</h4><button class="btn sm${on ? '' : own ? '' : ' gold'}" data-act="skin" data-v="${s.id}" ${on ? 'disabled' : ''}>${on ? T('Đang mặc', 'Equipped') : own ? T('Mặc', 'Wear') : '● ' + s.price}</button></div>`; }).join('')}</div>
    <p class="u-keys">${T('Kiếm xu trong màn, qua màn lần đầu +10, tìm bí kíp +25, màn hôm nay +30.', 'Earn coins in stages: first clear +10, scroll +25, daily +30.')}</p>`);
  document.querySelectorAll('[data-skin]').forEach((c) => {
    const s = SKINS.find((x) => x.id === c.dataset.skin), g = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = 150 * dpr; c.height = 84 * dpr; g.scale(dpr * 2, dpr * 2);
    const pts = []; for (let i = 0; i < 7; i++) pts.push({ x: 37 - 3 - i * 3.2, y: 29 + i * 0.8 + Math.sin(i) * 0.8 });
    drawNinja(g, 37, 38, { sk: s, face: 1, scarf: pts });
  });
}

// ---------- khởi động ----------
Hub.on('restart', () => {
  if (run && run.kind === 'trial' && mode === 'trialOver') { startTrial(); return; }
  if (run && (run.kind === 'camp' || run.kind === 'daily') && lv) { if (run.kind === 'daily') startDaily(); else startLevel(run.w, run.l); return; }
  if (run && run.kind === 'trial') { startTrial(); return; }
  showTitle();
});
// [w25] Đua online: mọi người cùng một màn chiến dịch (sinh từ hạt giống của màn), ai về đích trước thắng
if (Hub.race) Hub.race.adapt({ levels: { count: () => WORLDS * PER_WORLD, cur: () => (run && run.kind === 'camp' ? run.w * PER_WORLD + run.l : 0), label: (i) => (Math.floor(i / PER_WORLD) + 1) + '-' + (i % PER_WORLD + 1) },
  load: (c) => { const i = Math.max(0, Math.min(WORLDS * PER_WORLD - 1, c.lv | 0)); startLevel(Math.floor(i / PER_WORLD), i % PER_WORLD); }, rankBy: 'time', dur: 300 });
Hub.onBack(() => { if (mode === 'menu' && U.open && !$('hero')) { showTitle(); return true; } return undefined; });
Hub.on('settings', () => { if (mode === 'menu' && $('hero')) showTitle(); });
S.onResize(() => { if (run) buildSprites(); bgCache = null; });
Hub.loop(update, render, 120).start();
showTitle();
window.__t = {
  get mode() { return mode; }, get P() { return P; }, get lv() { return lv; }, get run() { return run; }, get time() { return time; }, D,
  start: startLevel, trial: startTrial, daily: startDaily, title: showTitle, map: showMap, shop: showShop,
  win() { levelClear(); }, die() { die(); },
  tp(dx) { const g = ents.find((e) => e.t === 'goal'); if (g) { P.x = g.x * TS - (dx || 40); P.y = g.y * TS - 10; P.vy = 0; } }
};
