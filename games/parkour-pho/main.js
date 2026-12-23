// Chạy Parkour Phố – chạy tự động trên mái nhà: nhảy, trượt, chạy tường, đu dây, lộn nhào tiếp đất, nhào lộn trên không, nhiệm vụ và trang phục.
import { Hub, T, $, clamp, lerp, rand, irand, pick, store, stage, keyboard, gamepads, touchPad, snd, music, fx, txt, rr, glow, bar, sprite, shade, ui as mkUI, esc, fmt, rng, difficulty } from './kit.js';
const DF = difficulty(); // w21: độ khó – tốc độ xuất phát, độ tăng tốc và tốc độ tối đa (khe nhảy sinh theo tốc độ nên luôn qua được)
const VD = [[235, 0.7, 440], [250, 1, 470], [270, 1.35, 520], [290, 1.7, 560]];

const S = stage({ minW: 380, minH: 300 });
const ctx = S.ctx, K = keyboard(), GP = gamepads(), F = fx(), U = mkUI($('ui'));
const pad = touchPad($('play'), [
  { side: 'l', items: [{ id: 'slide', kind: 'btn', label: T('TRƯỢT<br>LỘN', 'SLIDE<br>ROLL'), big: true, aria: 'slide' }] },
  { side: 'r', items: [{ id: 'jump', kind: 'btn', label: T('NHẢY<br>NHÀO', 'JUMP<br>FLIP'), big: true, aria: 'jump' }] }
]);
$('pauseBtn').style.display = 'none'; Hub.menuPos = 'tr'; // [w28] nút ☰ của Hub (cùng chỗ góc phải) thay nút tạm dừng riêng – chỉ một lối vào menu
const TAU = Math.PI * 2, G = 1500, JV = -560;
const DIST = [
  { n: 'Mái Nhà Hoàng Hôn', e: 'Sunset Rooftops', sky: ['#ff9a5a', '#ffd08a', '#7a4a8a'], b: ['#5a3a5a', '#4a2f4a', '#6a4060'], roof: '#8a5a6a', win: '#ffd88a', far: '#c86a7a', mid: '#8a4a6a', wx: null },
  { n: 'Phố Đêm Neon', e: 'Neon Night', sky: ['#0c0a24', '#2a1a4a', '#1a0a2a'], b: ['#1e1c3a', '#24204a', '#1a1830'], roof: '#3a3660', win: '#5af0ff', far: '#2a2050', mid: '#1c1640', wx: 'neon' },
  { n: 'Công Trường Cao Tầng', e: 'Skyline Site', sky: ['#7ab8e8', '#cfe8f8', '#9ab0c8'], b: ['#6a7080', '#5a6070', '#7a7a70'], roof: '#c8a040', win: '#cfe0f0', far: '#9ab4cc', mid: '#7a90a8', wx: 'dust' },
  { n: 'Bến Cảng Mưa', e: 'Rainy Harbor', sky: ['#2a3a4a', '#4a5a6a', '#1a2430'], b: ['#3a4650', '#323e48', '#2a343c'], roof: '#5a6a72', win: '#ffe0a0', far: '#3a4a58', mid: '#2a3844', wx: 'rain' }
];
const OUTFITS = [
  { id: 'red', n: 'Áo đỏ', e: 'Red hoodie', c: '#e8483a', p: '#2a2a3a', tr: '#ff8a6a', cost: 0 },
  { id: 'teal', n: 'Ngọc lam', e: 'Teal track', c: '#2ab0a0', p: '#1a2a3a', tr: '#7dffe0', cost: 300 },
  { id: 'gold', n: 'Vàng chanh', e: 'Lemon', c: '#f0c030', p: '#3a2a1a', tr: '#fff08a', cost: 600 },
  { id: 'ninja', n: 'Bóng đêm', e: 'Night shade', c: '#2a2a38', p: '#14141c', tr: '#b08aff', cost: 900 },
  { id: 'pink', n: 'Kẹo hồng', e: 'Bubblegum', c: '#ff6ab0', p: '#3a1a3a', tr: '#ffb0e0', cost: 1300 },
  { id: 'cyber', n: 'Cyber', e: 'Cyber', c: '#3a8aff', p: '#101830', tr: '#5af0ff', cost: 1800 },
  { id: 'fire', n: 'Lửa', e: 'Blaze', c: '#ff6a1a', p: '#2a0a00', tr: '#ffd34a', cost: 2500 },
  { id: 'ghost', n: 'Bóng ma trắng', e: 'White ghost', c: '#e8e8f0', p: '#8a8aa0', tr: '#ffffff', cost: 3500 }
];
const MPOOL = [
  { k: 'coins', n: 'Nhặt {n} xu', e: 'Collect {n} coins', v: [30, 80, 150, 250] },
  { k: 'dist', n: 'Chạy {n}m trong một lượt', e: 'Run {n}m in one go', v: [300, 700, 1200, 2000, 3000] },
  { k: 'slide', n: 'Trượt {n} lần', e: 'Slide {n} times', v: [5, 12, 25] },
  { k: 'flip', n: 'Nhào lộn {n} lần', e: 'Land {n} flips', v: [3, 8, 15, 25] },
  { k: 'roll', n: 'Lộn nhào tiếp đất {n} lần', e: 'Roll-land {n} times', v: [2, 5, 10] },
  { k: 'wall', n: 'Chạy tường {n} lần', e: 'Wall-run {n} times', v: [2, 5, 10] },
  { k: 'zip', n: 'Đu dây {n} lần', e: 'Ride {n} ziplines', v: [2, 5, 10] },
  { k: 'combo', n: 'Đạt combo x{n}', e: 'Reach a x{n} combo', v: [4, 8, 12, 20] },
  { k: 'clean', n: 'Chạy {n}m không vấp', e: 'Run {n}m without stumbling', v: [400, 900, 1600] }
];
const sv = store('save', { coins: 0, best: 0, rank: 1, outfit: 'red', owned: ['red'], ms: null, runs: 0, total: 0 });
const D = sv.data;
function newMission(i) { const p = MPOOL[Math.floor(Math.random() * MPOOL.length)], lvl = Math.min(p.v.length - 1, Math.floor((D.rank - 1) / 3) + irand(0, 1)); return { k: p.k, n: p.v[lvl], p: 0, i: MPOOL.indexOf(p) }; }
if (!D.ms) { D.ms = []; const used = new Set(); while (D.ms.length < 3) { const m = newMission(); if (!used.has(m.k)) { used.add(m.k); D.ms.push(m); } } sv.save(); }
const mText = (m) => { const p = MPOOL[m.i]; return T(p.n, p.e).replace('{n}', m.n); };

let mode = 'menu', R = null, tAll = 0;
// ---------- thế giới ----------
function newRun() {
  const o = OUTFITS.find((x) => x.id === D.outfit) || OUTFITS[0];
  R = { o, x: 0, y: 0, vy: 0, v: 250, st: 'run', t: 0, dist: 0, coins: 0, score: 0, combo: 0, mult: D.rank, rot: 0, flip: 0, flipT: 0, slideT: 0, rollWin: 0, fallY: 0, chase: 230, stum: 0, clean: 0, wall: null, zip: null, bl: [], ob: [], co: [], panels: [], zips: [], pads: [], pw: [], genX: 0, lastTop: 220, shield: 0, magnet: 0, dbl: 0, stats: { slide: 0, flip: 0, roll: 0, wall: 0, zip: 0, coins: 0 }, cam: { x: 0, y: 0 }, held: 0, over: false, trail: [], prevJ: false, dIdx: 0, msg: null };
  // mái đầu tiên dài
  R.bl.push({ x0: -400, x1: 900, top: 220, d: 0 }); R.genX = 900; R.lastTop = 220;
  R.y = 220; R.cam.x = -80; R.cam.y = 220;
  while (R.genX < 2600) gen();
  mode = 'play'; U.hide(); pad.show(true); $('pauseBtn').hidden = false; F.clear();
  Hub.started(); D.runs++; sv.save();
  playMusic(0);
  R.msg = { t: 4, s: Hub.isTouch ? T('NHẢY để nhảy, chạm lại trên không để nhào lộn · TRƯỢT để chui qua ống', 'JUMP to jump, tap again mid-air to flip · SLIDE under pipes') : T('Space/↑ nhảy, nhấn lại trên không để nhào lộn · S/↓ trượt, lộn khi sắp tiếp đất', 'Space/↑ jump, press again mid-air to flip · S/↓ slide, roll just before landing') };
}
function playMusic(i) { music.play({ id: 'd' + i, bpm: 150 + i * 4, root: [110, 98, 116.5, 92.5][i], scale: [0, 2, 3, 5, 7, 9, 10], prog: [[0, 5, 3, 4], [0, 3, 4, 5], [0, 4, 5, 3], [0, 6, 3, 4]][i], seed: 90 + i, lead: i % 2 ? 'square' : 'sawtooth', beat: 'k.s.k.s.k.skk.s.', bass: 'x.xox.xox.xox.xo', intensity: 0.9 }); }
const vAt = (x) => { const q = VD[DF.i]; return Math.min(q[2], q[0] + x * 0.045 * q[1]); };
function gen() {
  const x = R.genX, v = vAt(x), d = clamp(x / 9000, 0, 1), r = Math.random();
  const air = 2 * -JV / G; // thời gian bay
  const maxGap = v * air * 0.78;
  const top0 = R.lastTop;
  const addRoof = (x0, len, top) => { const b = { x0, x1: x0 + len, top, d: R.dIdx, style: irand(0, 2), wt: Math.random() < 0.3, ant: Math.random() < 0.3 }; R.bl.push(b); return b; };
  const coinsArc = (x0, x1, y0, h) => { const n = Math.max(3, Math.floor((x1 - x0) / 34)); for (let i = 0; i <= n; i++) { const k = i / n; R.co.push({ x: lerp(x0, x1, k), y: y0 - Math.sin(k * Math.PI) * h }); } };
  const coinsLine = (x0, x1, y) => { for (let xx = x0; xx <= x1; xx += 30) R.co.push({ x: xx, y }); };
  if (r < 0.34) { // khoảng trống thường
    const gap = rand(60, maxGap * (0.55 + d * 0.4)), top = clamp(top0 + rand(-60, 70), 140, 320), up = top0 - top;
    const g2 = up > 0 ? Math.min(gap, maxGap * 0.65) : gap;
    const len = Math.max(v * 1.15, rand(260, 520) * (1 - d * 0.3));
    coinsArc(x, x + g2, top0 - 40, 60);
    const b = addRoof(x + g2, len, top); obstacles(b, d); R.genX = b.x1; R.lastTop = top;
  } else if (r < 0.48) { // tường quảng cáo qua vực lớn
    const gap = rand(maxGap * 1.3, maxGap * 2.0), top = clamp(top0 + rand(-30, 40), 150, 300);
    const py = top0 - 70; R.panels.push({ x0: x + v * 0.18, x1: x + gap - v * 0.14, y: py, c: pick(['#ff4f9a', '#5af0ff', '#ffd34a', '#7dff8a']) });
    coinsLine(x + v * 0.3, x + gap - v * 0.2, py - 26);
    const b = addRoof(x + gap, Math.max(v * 1.15, rand(300, 520)), top); obstacles(b, d); R.genX = b.x1; R.lastTop = top;
  } else if (r < 0.6) { // dây đu xuống toà thấp hơn
    const gap = rand(maxGap * 1.4, maxGap * 2.2), top = clamp(top0 + rand(60, 130), 200, 340);
    R.zips.push({ x0: x - 30, y0: top0 - 74, x1: x + gap - 10, y1: top - 60 });
    R.co.push(...Array.from({ length: 6 }, (_, i) => ({ x: lerp(x + 20, x + gap - 40, i / 5), y: lerp(top0 - 74, top - 60, (i + 0.5) / 6) + 22 })));
    const b = addRoof(x + gap, Math.max(v * 1.15, rand(320, 520)), top); obstacles(b, d); R.genX = b.x1; R.lastTop = top;
  } else if (r < 0.72) { // rơi xuống toà thấp – cơ hội lộn nhào
    const gap = rand(40, maxGap * 0.5), top = clamp(top0 + rand(140, 200), 260, 420);
    coinsArc(x, x + gap + 80, top0 - 30, 40);
    const b = addRoof(x + gap, Math.max(v * 1.15, rand(320, 520)), top); b.rollHint = true; obstacles(b, d); R.genX = b.x1; R.lastTop = top;
  } else if (r < 0.82) { // bệ bật lên toà cao
    const top = clamp(top0 - rand(90, 150), 60, 260), gap = rand(60, maxGap * 0.7);
    R.pads.push({ x: x - 50, y: top0 });
    coinsArc(x - 40, x + gap + 40, top0 - 60, 120);
    const b = addRoof(x + gap, Math.max(v * 1.15, rand(320, 520)), top); obstacles(b, d); R.genX = b.x1; R.lastTop = top;
  } else { // dãy mái liền nhiều bậc
    let xx = x + rand(20, 50); let top = top0;
    for (let k = 0; k < 3; k++) { top = clamp(top + rand(-26, 26), 140, 330); const b = addRoof(xx, rand(160, 240) + v * 0.6, top); if (k === 1) obstacles(b, d); xx = b.x1 + rand(26, 60); }
    R.genX = xx - 40; R.lastTop = top;
  }
  if (Math.random() < 0.1) R.pw.push({ x: R.genX - 100, y: R.lastTop - 70, k: pick(['magnet', 'shield', 'dbl']) });
}
function obstacles(b, d) {
  const len = b.x1 - b.x0, n = Math.floor(len / 260 + d * 2 * Math.random());
  for (let i = 0; i < n; i++) {
    const x = b.x0 + 120 + (i + 0.3 + Math.random() * 0.4) * (len - 360) / Math.max(1, n);
    if (x > b.x1 - 250) continue;
    const k = pick(['low', 'low', 'high', 'high', 'ac', d > 0.25 ? 'drone' : 'low']);
    if (k === 'low') R.ob.push({ k, x, w: 22, h: 22, y: b.top });
    else if (k === 'ac') R.ob.push({ k, x, w: 34, h: 30, y: b.top });
    else if (k === 'high') { R.ob.push({ k, x, w: 40, h: 16, y: b.top - 24 }); R.co.push({ x: x + 20, y: b.top - 10 }); }
    else R.ob.push({ k, x, w: 24, h: 14, y: b.top - 30, by: b.top - 30, ph: Math.random() * TAU });
    if (Math.random() < 0.5) R.co.push({ x: x + 10, y: b.top - 80 }, { x: x - 20, y: b.top - 64 }, { x: x + 40, y: b.top - 64 });
  }
}
const roofAt = (x) => R.bl.find((b) => x >= b.x0 && x <= b.x1);

// ---------- điều khiển ----------
function input() {
  const g = GP.poll()[0];
  let j = K.held('Space', 'KeyW', 'ArrowUp', 'KeyK') || pad.isDown('jump'), jh = K.hit('Space', 'KeyW', 'ArrowUp', 'KeyK') || pad.tap('jump');
  let s = K.held('KeyS', 'ArrowDown', 'KeyJ') || pad.isDown('slide'), sh = K.hit('KeyS', 'ArrowDown', 'KeyJ') || pad.tap('slide');
  if (g) { if (g.a) j = true; if (g.hit('a')) jh = true; if (g.b || g.x2 || g.y > 0.6) s = true; if (g.hit('b') || g.hit('x2')) sh = true; }
  if (window.__bot) { const o = window.__bot(R); if (o) ({ j, jh, s, sh } = o); }
  return { j, jh, s, sh };
}

// ---------- người chạy ----------
const PH_ = 34, PSL = 16;
function update(dt) {
  tAll += dt; F.update(dt);
  if (mode !== 'play' || !R) { K.end(); pad.end(); return; }
  if (R.over) { R.overT -= dt; if (R.overT <= 0) showOver(); K.end(); pad.end(); return; }
  R.t += dt;
  const inp = input(), wasX = R.x;
  R.v = Math.min(vAt(R.x) + 0, VD[DF.i][2] + 10) * (R.stum > 0 ? 0.72 : 1);
  if (R.msg) { R.msg.t -= dt; if (R.msg.t <= 0) R.msg = null; }
  R.stum = Math.max(0, R.stum - dt); R.shield = Math.max(0, R.shield - dt); R.magnet = Math.max(0, R.magnet - dt); R.dbl = Math.max(0, R.dbl - dt);
  R.chase = Math.min(230, R.chase + dt * 16);
  // trạng thái
  if (R.st === 'zip') {
    const z = R.zip, len = Math.hypot(z.x1 - z.x0, z.y1 - z.y0), sp = Math.max(R.v * 1.1, 380);
    R.zk += sp * dt / len; R.x = lerp(z.x0, z.x1, R.zk); R.y = lerp(z.y0, z.y1, R.zk) + 46;
    if (Math.random() < 0.6) F.add({ x: R.x, y: R.y - 46, vx: -rand(20, 60), vy: rand(-20, 40), c: '#ffd34a', r: 1.5, life: 0.25, g: 200 });
    if (inp.jh) { R.st = 'air'; R.vy = -420; R.zip = null; snd.jump(); addCombo(1, T('Bật dây!', 'Zip jump!')); }
    else if (R.zk >= 1) { R.st = 'air'; R.vy = 0; R.zip = null; }
  } else if (R.st === 'wall') {
    const p = R.wall; R.x += R.v * dt; R.y = p.y; R.wallT += dt;
    if (Math.random() < 0.5) F.add({ x: R.x - 6, y: R.y, vx: -rand(40, 80), vy: -rand(10, 40), c: p.c, r: 1.6, life: 0.3 });
    if (inp.jh) { R.st = 'air'; R.vy = -460; R.wall = null; snd.jump(); addCombo(1); }
    else if (R.x > p.x1) { R.st = 'air'; R.vy = -200; R.wall = null; }
  } else {
    R.x += R.v * dt;
    const onRoof = R.st === 'run' || R.st === 'slide' || R.st === 'roll';
    if (onRoof) {
      const b = roofAt(R.x);
      if (!b || b.top > R.y + 2) { R.st = 'air'; R.vy = 0; R.fallY = R.y; R.coy = 0.1; R.rot = 0; }
      else {
        if (inp.jh) { R.rot = 0; R.st = 'air'; R.vy = JV; R.held = 0.22; R.fallY = R.y; snd.jump(); F.smoke(R.x, R.y, 'rgba(255,255,255,.35)', 4, 30, 4); }
        else if (inp.sh && R.st === 'run') { R.st = 'slide'; R.slideT = 0.62; R.stats.slide++; snd.noise(0.25, { vol: 0.08, freq: 1200, slide: 400 }); }
        if (R.st === 'slide') { R.slideT -= dt; if (Math.random() < 0.6) F.add({ x: R.x - 6, y: R.y, vx: -rand(40, 100), vy: -rand(20, 60), c: 'rgba(255,255,255,.5)', r: 2, life: 0.3, g: 300 }); if (R.slideT <= 0 && !(inp.s && R.slideT > -0.4)) R.st = 'run'; }
        if (R.st === 'roll') { R.rot += dt * 14; R.slideT -= dt; if (R.slideT <= 0) { R.st = 'run'; R.rot = 0; } }
      }
    } else if (R.st === 'air') {
      if (R.held > 0 && inp.j && R.vy < 0) { R.held -= dt; R.vy += G * 0.45 * dt; } else { R.held = 0; R.vy += G * (inp.s ? 1.9 : 1) * dt; }
      R.vy = Math.min(R.vy, 900);
      const ny = R.y + R.vy * dt;
      if (R.coy > 0) { R.coy -= dt; if (inp.jh) { R.coy = 0; R.vy = JV; R.held = 0.22; R.fallY = R.y; snd.jump(); inp.jh = false; } }
      if (inp.jh && R.flip <= 0) { R.flip = 1; R.flipT = 0; snd.tone(600, 0.12, { type: 'triangle', vol: 0.07, slide: 1000 }); }
      if (inp.sh) R.rollWin = 0.28;
      R.rollWin = Math.max(0, R.rollWin - dt);
      if (R.flip > 0) { R.flipT += dt; R.rot = Math.min(1, R.flipT / 0.46) * TAU; if (R.flipT >= 0.46) { R.flip = 0; R.rot = 0; R.stats.flip++; addCombo(1, T('Nhào lộn!', 'Flip!')); trickPts(150); } }
      // dây đu & tường
      for (const z of R.zips) { if (R.x < z.x0 || R.x > z.x1) continue; const k = (R.x - z.x0) / (z.x1 - z.x0), ly = lerp(z.y0, z.y1, k); if (Math.abs(R.y - 46 - ly) < 18 && R.vy > -200) { R.st = 'zip'; R.zip = z; R.zk = k; R.flip = 0; R.rot = 0; R.stats.zip++; snd.tone(300, 0.3, { type: 'sawtooth', vol: 0.05, slide: 600, lp: 2000 }); addCombo(1, T('Đu dây!', 'Zipline!')); trickPts(100); break; } }
      if (R.st === 'air') for (const p of R.panels) { if (R.x >= p.x0 && R.x <= p.x1 - 20 && ny >= p.y - 60 && R.y <= p.y + 40 && R.vy > -320) { R.st = 'wall'; R.wall = p; R.wallT = 0; R.y = p.y; R.vy = 0; R.flip = 0; R.rot = 0; R.stats.wall++; snd.tone(500, 0.15, { type: 'square', vol: 0.06, slide: 800 }); addCombo(1, T('Chạy tường!', 'Wall run!')); trickPts(150); break; } }
      if (R.st === 'air') {
        // tiếp đất
        const b = roofAt(R.x);
        if (b && R.y <= b.top + 1 && ny >= b.top) { R.y = b.top; land(b); }
        else if (b && R.y > b.top + 1) { // đâm vào tường nhà
          if (R.y - b.top < 30) { R.y = b.top; land(b); } else if (R.y - b.top < 78 && R.x - b.x0 < 40) { mantle(b); } else { R.x = Math.min(R.x, b.x0 - 1); R.y = ny; }
        } else R.y = ny;
        for (const p of R.pads) if (Math.abs(R.x - p.x) < 20 && Math.abs(R.y - p.y) < 6 && R.vy >= 0) { R.vy = -880; R.y = p.y - 2; snd.tone(300, 0.25, { type: 'square', vol: 0.09, slide: 1000 }); F.ring(p.x, p.y, '#7dffb0', 26, 0.3, 3); }
      }
    }
  }
  // va chạm chướng ngại
  const h = R.st === 'slide' || R.st === 'roll' ? PSL : PH_;
  for (const o of R.ob) {
    if (o.hit || R.x + 6 < o.x || R.x - 6 > o.x + o.w) continue;
    if (o.k === 'drone') o.y = o.by + Math.sin(R.t * 3 + o.ph) * 10;
    const top = R.y - h, bot = R.y;
    if (bot > o.y - o.h + 3 && top < o.y - 2) { o.hit = true; stumble(o); }
  }
  // nảy lên bệ
  for (const p of R.pads) if (R.st === 'run' && Math.abs(R.x - p.x) < 16 && Math.abs(R.y - p.y) < 4) { R.st = 'air'; R.vy = -880; R.fallY = R.y; snd.tone(300, 0.25, { type: 'square', vol: 0.09, slide: 1000 }); F.ring(p.x, p.y, '#7dffb0', 26, 0.3, 3); }
  // xu & vật phẩm
  const mag = R.magnet > 0 ? 130 : 26;
  for (const c of R.co) { if (c.got) continue; const dx = R.x - c.x, dy = R.y - 18 - c.y, d = Math.hypot(dx, dy); if (d < mag) { if (R.magnet > 0 && d > 22) { c.x += dx / d * 600 * dt; c.y += dy / d * 600 * dt; } else { c.got = true; const n = R.dbl > 0 ? 2 : 1; R.coins += n; R.stats.coins += n; snd.tone(1320 + (R.coins % 5) * 60, 0.05, { type: 'square', vol: 0.04 }); F.add({ x: c.x, y: c.y, vy: -40, c: '#ffd34a', r: 3, life: 0.3 }); } } }
  for (const p of R.pw) if (!p.got && Math.hypot(R.x - p.x, R.y - 18 - p.y) < 26) { p.got = true; R[p.k] = 8; snd.power(); F.text(p.x, p.y - 16, p.k === 'magnet' ? T('Nam châm!', 'Magnet!') : p.k === 'shield' ? T('Khiên!', 'Shield!') : 'x2 XU', '#7dffe0', 13); }
  // rơi xuống phố
  if (R.y > 560) return fail(T('Rơi xuống phố!', 'Fell to the street!'));
  if (R.chase <= 0) return fail(T('Bị bảo vệ tóm!', 'Caught by security!'));
  // điểm
  R.dist = Math.max(R.dist, R.x / 10); R.clean += (R.x - wasX) / 10;
  R.score += (R.x - wasX) / 10 * R.mult;
  const di = Math.floor(R.dist / 1000) % DIST.length; if (di !== R.dIdx) { R.dIdx = di; playMusic(di); R.banner = 2.5; }
  if (R.banner > 0) R.banner -= dt;
  // vệt
  R.trail.unshift([R.x, R.y - 18]); if (R.trail.length > 14) R.trail.pop();
  // sinh thêm & dọn
  while (R.genX < R.x + 2600) gen();
  const cut = R.x - 700; R.bl = R.bl.filter((b) => b.x1 > cut); R.ob = R.ob.filter((o) => o.x > cut); R.co = R.co.filter((c) => c.x > cut && !c.got); R.panels = R.panels.filter((p) => p.x1 > cut); R.zips = R.zips.filter((z) => z.x1 > cut); R.pads = R.pads.filter((p) => p.x > cut); R.pw = R.pw.filter((p) => p.x > cut);
  // camera
  const sc = viewScale(); const vw = S.W / sc, vh = S.H / sc;
  R.cam.x = R.x - vw * 0.3 + R.v * 0.12;
  const tyc = (R.st === 'zip' ? R.y - 30 : R.y) - vh * 0.15; R.cam.y = lerp(R.cam.y, tyc, 1 - Math.exp(-dt * 3.5));
  checkMissions(false);
  K.end(); pad.end();
}
function viewScale() { return clamp(Math.min(S.W / (S.W < S.H ? 430 : 520), S.H / 360) * 1.05, 0.55, 2.4); }
function land(b) {
  R.coy = 0;
  const fall = R.y - R.fallY;
  const badFlip = R.flip > 0 && R.flipT < 0.36;
  if (R.flip > 0 && !badFlip) { R.flip = 0; R.rot = 0; R.stats.flip++; addCombo(1, T('Nhào lộn!', 'Flip!')); trickPts(150); }
  R.vy = 0; R.st = 'run'; R.flip = 0; R.rot = 0; R.held = 0;
  if (badFlip) { stumble(null, T('Tiếp đất hỏng!', 'Botched landing!')); return; }
  if (fall > 120 && R.rollWin > 0) { R.st = 'roll'; R.slideT = 0.42; R.stats.roll++; addCombo(1, T('Lộn nhào!', 'Roll!')); trickPts(120); snd.tone(400, 0.12, { type: 'triangle', vol: 0.08, slide: 200 }); }
  else if (fall > 230) { stumble(null, T('Tiếp đất mạnh!', 'Hard landing!')); }
  else { snd.land(); F.smoke(R.x, R.y, 'rgba(255,255,255,.3)', 3, 30, 4); }
  R.fallY = R.y;
}
function mantle(b) { // bám mép leo lên: mất combo, chậm lại một chút
  R.y = b.top; R.vy = 0; R.st = 'run'; R.flip = 0; R.rot = 0; R.held = 0; R.fallY = R.y; R.combo = 0; R.chase -= 30; R.stum = 0.45; R.stats.mantle = (R.stats.mantle || 0) + 1;
  F.text(R.x, R.y - 54, T('Bám mép!', 'Ledge grab!'), '#ffd36a', 12); snd.tone(220, 0.12, { type: 'triangle', vol: 0.08, slide: 330 }); F.smoke(R.x, R.y, 'rgba(255,255,255,.35)', 4, 30, 4);
}
function addCombo(n, label) { R.combo += n; if (label) F.text(R.x, R.y - 54, label + (R.combo > 1 ? ' x' + R.combo : ''), '#fff', 12); if (R.combo >= 10) Hub.unlock('combo10'); }
function trickPts(p) { R.score += p * Math.max(1, R.combo) * 0.5; }
function stumble(o, label) {
  if (R.shield > 0) { R.shield = 0; F.ring(R.x, R.y - 18, '#7dffe0', 30, 0.4, 3); snd.hit(); if (o) F.burst(o.x + o.w / 2, o.y - o.h / 2, ['#aaa', '#fff'], 10, 150); return; }
  R.stum = 0.9; R.chase -= 95; R.combo = 0; R.clean = 0; snd.hurt(); F.shake(5, 0.25); Hub.vibrate(40);
  F.text(R.x, R.y - 54, label || T('Vấp!', 'Stumble!'), '#ff6b7a', 13);
  if (o) F.burst(o.x + o.w / 2, o.y - o.h / 2, ['#aaa', '#fff', '#888'], 12, 160);
}
function fail(why) { R.over = true; R.overT = 1.3; R.why = why; snd.lose(); music.stop(); F.shake(8, 0.4); F.flash('#000', 0.3); }
function checkMissions(final) {
  let changed = false;
  for (let i = 0; i < 3; i++) {
    const m = D.ms[i]; if (m.done) continue;
    let v = 0;
    if (m.k === 'coins') v = (m.base || 0) + R.stats.coins; else if (m.k === 'dist') v = R.dist; else if (m.k === 'slide') v = (m.base || 0) + R.stats.slide; else if (m.k === 'flip') v = (m.base || 0) + R.stats.flip;
    else if (m.k === 'roll') v = (m.base || 0) + R.stats.roll; else if (m.k === 'wall') v = (m.base || 0) + R.stats.wall; else if (m.k === 'zip') v = (m.base || 0) + R.stats.zip; else if (m.k === 'combo') v = Math.max(m.p, R.combo); else if (m.k === 'clean') v = R.clean;
    m.p = Math.max(m.p, Math.floor(v));
    if (m.p >= m.n) { m.done = true; changed = true; snd.win(); Hub.toast('✅ ' + mText(m)); }
  }
  if (final) { for (const m of D.ms) if (!m.done && ['coins', 'slide', 'flip', 'roll', 'wall', 'zip'].includes(m.k)) m.base = m.p; }
  if (changed || final) sv.save();
}

// ---------- vẽ ----------
let bgCache = { key: '', far: null, mid: null };
function bgLayers(di) {
  const key = di + ':' + Math.min(2, S.k * S.dpr).toFixed(2); if (bgCache.key === key) return bgCache;
  const Dd = DIST[di], r = rng(di * 31 + 3), W = 900, H = 420;
  const far = sprite(W, H, (g) => { g.fillStyle = Dd.far; let x = 0; while (x < W) { const w = 30 + r() * 60, h = 120 + r() * 220; g.fillRect(x, H - h, w, h); if (r() < 0.3) g.fillRect(x + w / 2 - 2, H - h - 30, 4, 30); x += w + 3; } }, Math.min(2, S.k * S.dpr));
  const mid = sprite(W, H, (g) => { let x = 0; while (x < W) { const w = 50 + r() * 70, h = 90 + r() * 170; g.fillStyle = Dd.mid; g.fillRect(x, H - h, w, h); g.fillStyle = shade(Dd.win, -0.2); g.globalAlpha = 0.35; for (let yy = H - h + 10; yy < H - 10; yy += 16) for (let xx = x + 6; xx < x + w - 8; xx += 12) if (r() < 0.45) g.fillRect(xx, yy, 6, 8); g.globalAlpha = 1; x += w + 10; } }, Math.min(2, S.k * S.dpr));
  bgCache = { key, far, mid }; return bgCache;
}
function render() {
  S.begin();
  const W = S.W, H = S.H;
  if (!R) { drawMenuBg(); return; }
  const Dd = DIST[R.dIdx], sc = viewScale();
  const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, Dd.sky[2]); sky.addColorStop(0.55, Dd.sky[0]); sky.addColorStop(1, Dd.sky[1]); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  if (R.dIdx === 0) { glow(ctx, W * 0.7, H * 0.62, 140, 'rgba(255,240,180,.7)'); ctx.fillStyle = '#fff0c0'; ctx.beginPath(); ctx.arc(W * 0.7, H * 0.62, 30, 0, TAU); ctx.fill(); }
  if (R.dIdx === 1) { ctx.fillStyle = '#e8e0ff'; ctx.beginPath(); ctx.arc(W * 0.8, H * 0.18, 16, 0, TAU); ctx.fill(); }
  const L2 = bgLayers(R.dIdx), by = H - 420 * 0.9 + (220 - R.cam.y) * 0.1;
  for (const [lay, k, yo] of [[L2.far, 0.08, 0], [L2.mid, 0.25, 40]]) { const off = -((R.cam.x * k) % 900); for (let x = off; x < W; x += 900) ctx.drawImage(lay, x, by + yo, 900, 420); }
  const [shx, shy] = F.offset();
  ctx.save(); ctx.translate(shx, shy); ctx.scale(sc, sc); ctx.translate(-R.cam.x, -R.cam.y + (H / sc) * (Hub.isTouch && W > H ? 0.42 : 0.55));
  const vx0 = R.cam.x - 40, vx1 = R.cam.x + W / sc + 40, bottom = R.cam.y + H / sc;
  // dây đu
  for (const z of R.zips) { if (z.x1 < vx0 || z.x0 > vx1) continue; ctx.fillStyle = '#4a4a5a'; ctx.fillRect(z.x0 - 4, z.y0 - 6, 8, 200); ctx.fillRect(z.x1 - 4, z.y1 - 6, 8, 200); ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(z.x0, z.y0); ctx.quadraticCurveTo((z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2 + 14, z.x1, z.y1); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.stroke(); }
  // nhà
  for (const b of R.bl) { if (b.x1 < vx0 || b.x0 > vx1) continue; drawBuilding(b, bottom); }
  // tường quảng cáo
  for (const p of R.panels) { if (p.x1 < vx0 || p.x0 > vx1) continue; const hgt = 70; ctx.fillStyle = '#2a2a34'; ctx.fillRect(p.x0 + 10, p.y + 4, 6, 400); ctx.fillRect(p.x1 - 16, p.y + 4, 6, 400); glow(ctx, (p.x0 + p.x1) / 2, p.y - hgt / 2, (p.x1 - p.x0) * 0.5, p.c + '55'); ctx.fillStyle = '#14141c'; rr(ctx, p.x0, p.y - hgt, p.x1 - p.x0, hgt + 4, 6); ctx.fill(); ctx.strokeStyle = p.c; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = p.c; ctx.globalAlpha = 0.85; ctx.font = '900 22px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('RUN ▸▸', (p.x0 + p.x1) / 2, p.y - hgt / 2); ctx.globalAlpha = 1; ctx.fillStyle = p.c; ctx.fillRect(p.x0, p.y, p.x1 - p.x0, 3); }
  for (const p of R.pads) { ctx.fillStyle = '#333'; ctx.fillRect(p.x - 14, p.y - 6, 28, 6); ctx.fillStyle = '#7dffb0'; ctx.fillRect(p.x - 11, p.y - 9 - Math.abs(Math.sin(tAll * 5)) * 2, 22, 3); glow(ctx, p.x, p.y - 8, 20, 'rgba(125,255,176,.4)'); }
  // chướng ngại
  for (const o of R.ob) { if (o.x > vx1 || o.x + o.w < vx0) continue; drawOb(o); }
  // xu
  for (const c of R.co) { if (c.got || c.x < vx0 || c.x > vx1) continue; const s = Math.abs(Math.cos(tAll * 4 + c.x * 0.05)); ctx.fillStyle = '#c88a10'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 6 * s + 1, 6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd34a'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 4.5 * s + 0.6, 4.5, 0, 0, TAU); ctx.fill(); }
  for (const p of R.pw) { if (p.got) continue; const y = p.y + Math.sin(tAll * 3) * 3; glow(ctx, p.x, y, 26, 'rgba(125,255,224,.5)'); ctx.fillStyle = 'rgba(20,30,40,.8)'; ctx.beginPath(); ctx.arc(p.x, y, 12, 0, TAU); ctx.fill(); ctx.strokeStyle = '#7dffe0'; ctx.lineWidth = 2; ctx.stroke(); txt(ctx, p.k === 'magnet' ? '🧲' : p.k === 'shield' ? '🛡️' : '2×', p.x, y + 1, { size: 11, color: '#fff' }); }
  // vệt
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i < R.trail.length; i++) { const a = R.trail[i - 1], b2 = R.trail[i]; ctx.strokeStyle = R.o.tr; ctx.globalAlpha = (1 - i / R.trail.length) * 0.45; ctx.lineWidth = 6 * (1 - i / R.trail.length); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  // bảo vệ đuổi theo
  if (R.chase < 200) drawChaser(R.x - R.chase - 20, (roofAt(R.x - R.chase - 20) || { top: R.y }).top);
  drawRunner(ctx, R.x, R.y, R);
  F.draw(ctx);
  ctx.restore();
  if (DIST[R.dIdx].wx === 'rain') { ctx.strokeStyle = 'rgba(200,220,255,.35)'; ctx.lineWidth = 1; for (let i = 0; i < 70; i++) { const x = ((i * 97 + tAll * 60) % (W + 40)) - 20, y = ((i * 53 + tAll * 600) % (H + 20)) - 10; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 14); ctx.stroke(); } }
  if (R.stum > 0) { ctx.fillStyle = `rgba(255,40,60,${R.stum * 0.15})`; ctx.fillRect(0, 0, W, H); }
  drawHud(W, H);
  F.drawFlash(ctx, W, H);
}
function drawBuilding(b, bottom) {
  const Dd = DIST[b.d], col = Dd.b[b.style || 0], x = b.x0, w = b.x1 - b.x0, top = b.top, h = bottom - top + 40;
  ctx.fillStyle = col; ctx.fillRect(x, top, w, h);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + w - 8, top, 8, h);
  ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(x, top, 5, h);
  // cửa sổ
  const seed = Math.floor(x);
  for (let yy = top + 26; yy < bottom; yy += 30) for (let xx = x + 16; xx < x + w - 22; xx += 26) { const on = ((xx * 7 + yy * 13 + seed) % 11) < (b.d === 1 ? 6 : 3); ctx.fillStyle = on ? Dd.win : 'rgba(0,0,0,.28)'; ctx.globalAlpha = on ? 0.75 : 1; ctx.fillRect(xx, yy, 12, 16); }
  ctx.globalAlpha = 1;
  // mái
  ctx.fillStyle = Dd.roof; ctx.fillRect(x - 4, top - 6, w + 8, 8); ctx.fillStyle = shade(Dd.roof, 0.3); ctx.fillRect(x - 4, top - 6, w + 8, 2);
  if (b.wt && w > 200) { const tx = x + w * 0.7; ctx.fillStyle = shade(col, -0.2); ctx.fillRect(tx - 2, top - 50, 3, 44); ctx.fillRect(tx + 24, top - 50, 3, 44); ctx.fillStyle = shade(Dd.roof, -0.1); rr(ctx, tx - 6, top - 84, 38, 38, 6); ctx.fill(); ctx.fillStyle = shade(Dd.roof, -0.35); ctx.beginPath(); ctx.moveTo(tx - 8, top - 84); ctx.lineTo(tx + 13, top - 100); ctx.lineTo(tx + 34, top - 84); ctx.fill(); }
  if (b.ant && w > 160) { const ax = x + w * 0.25; ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, top - 6); ctx.lineTo(ax, top - 60); ctx.moveTo(ax - 10, top - 46); ctx.lineTo(ax + 10, top - 46); ctx.stroke(); ctx.fillStyle = Math.floor(tAll * 2) % 2 ? '#ff4f4f' : '#5a1a1a'; ctx.beginPath(); ctx.arc(ax, top - 62, 2.5, 0, TAU); ctx.fill(); }
  if (b.d === 1) { ctx.fillStyle = pick ? ['#ff4f9a', '#5af0ff', '#ffd34a'][seed % 3] : '#fff'; ctx.globalAlpha = 0.85; ctx.fillRect(x + 12, top + 6, Math.min(80, w - 30), 4); ctx.globalAlpha = 1; }
  if (b.rollHint) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.font = '900 11px system-ui'; ctx.textAlign = 'left'; ctx.fillText('▼ ROLL', x + 10, top - 12); }
}
function drawOb(o) {
  const x = o.x, y = o.y;
  if (o.hit) { ctx.globalAlpha = 0.35; }
  if (o.k === 'low') { ctx.fillStyle = '#c8c8d0'; ctx.fillRect(x, y - o.h, 4, o.h); ctx.fillRect(x + o.w - 4, y - o.h, 4, o.h); ctx.fillStyle = '#ffd34a'; ctx.fillRect(x - 2, y - o.h, o.w + 4, 6); ctx.fillStyle = '#222'; for (let k = 0; k < 3; k++) ctx.fillRect(x + k * 9, y - o.h, 4, 6); }
  else if (o.k === 'ac') { ctx.fillStyle = '#9aa0aa'; rr(ctx, x, y - o.h, o.w, o.h, 3); ctx.fill(); ctx.fillStyle = '#6a707a'; ctx.beginPath(); ctx.arc(x + o.w / 2, y - o.h / 2, 10, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3a3f48'; ctx.lineWidth = 2; ctx.save(); ctx.translate(x + o.w / 2, y - o.h / 2); ctx.rotate(tAll * 10); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke(); ctx.restore(); }
  else if (o.k === 'high') { ctx.fillStyle = '#5a6070'; ctx.fillRect(x - 6, y - o.h - 40, 5, 40 + o.h); ctx.fillRect(x + o.w + 1, y - o.h - 40, 5, 40 + o.h); ctx.fillStyle = '#c86a3a'; rr(ctx, x - 8, y - o.h, o.w + 16, o.h, 8); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x - 6, y - o.h + 3, o.w + 12, 3); ctx.fillStyle = '#ff4f4f'; ctx.fillRect(x + o.w / 2 - 8, y - o.h + 6, 16, 4); }
  else { const yy = o.y; ctx.fillStyle = '#3a3f4c'; rr(ctx, x, yy - o.h, o.w, o.h, 4); ctx.fill(); ctx.fillStyle = '#ff4f4f'; ctx.beginPath(); ctx.arc(x + o.w / 2, yy - o.h / 2, 3, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(220,230,255,.7)'; ctx.lineWidth = 2; const r = Math.cos(tAll * 40) * 10; ctx.beginPath(); ctx.moveTo(x + 4 - r, yy - o.h - 3); ctx.lineTo(x + 4 + r, yy - o.h - 3); ctx.moveTo(x + o.w - 4 - r, yy - o.h - 3); ctx.lineTo(x + o.w - 4 + r, yy - o.h - 3); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
function limb(g, x, y, a1, a2, l1, l2, w, c) { const kx = x + Math.cos(a1) * l1, ky = y + Math.sin(a1) * l1; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.lineTo(kx + Math.cos(a1 + a2) * l2, ky + Math.sin(a1 + a2) * l2); g.stroke(); }
export function drawRunner(g, x, y, s) {
  const o = s.o, st = s.st, ph = (s.x || tAll * 300) * 0.045, D2 = Math.PI / 2;
  g.save(); g.translate(x, y);
  if (s.shield > 0) { g.strokeStyle = 'rgba(125,255,224,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(0, -18, 24, 0, TAU); g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,.25)'; if (st === 'run' || st === 'slide' || st === 'roll') { g.beginPath(); g.ellipse(0, 0, 12, 2.5, 0, 0, TAU); g.fill(); }
  if (st === 'roll' || (st === 'air' && s.flip > 0)) {
    g.translate(0, -14); g.rotate(s.rot); g.fillStyle = o.c; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill(); g.fillStyle = o.p; g.beginPath(); g.arc(0, 0, 11, 0.2, 2.2); g.fill(); g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(6, -5, 4.5, 0, TAU); g.fill(); g.restore(); return;
  }
  const lean = st === 'run' ? 0.18 : st === 'wall' ? 0.1 : 0;
  if (st === 'slide') {
    limb(g, -4, -8, 0.1, 0.2, 10, 10, 4.5, o.p); limb(g, -4, -8, 0.35, -0.3, 9, 10, 4.5, shade(o.p, 0.15));
    g.fillStyle = o.c; g.save(); g.translate(-8, -11); g.rotate(-1.15); rr(g, -5, -14, 10, 16, 4); g.fill(); g.restore();
    g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(-18, -18, 5, 0, TAU); g.fill(); g.fillStyle = o.c; g.beginPath(); g.arc(-18, -19, 5.6, Math.PI * 0.9, Math.PI * 2.05); g.fill();
    limb(g, -10, -14, -0.4, 0.3, 7, 7, 3.5, o.c);
    g.restore(); return;
  }
  if (st === 'zip') {
    g.translate(0, -46);
    limb(g, 0, 8, -D2 - 0.2, 0, 8, 0, 3.5, o.c); limb(g, 0, 8, -D2 + 0.2, 0, 8, 0, 3.5, o.c);
    g.fillStyle = o.c; rr(g, -5, 6, 10, 16, 4); g.fill(); g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(2, 2, 5, 0, TAU); g.fill();
    limb(g, -2, 21, D2 + 0.5, -0.6, 9, 9, 4.5, o.p); limb(g, 2, 21, D2 - 0.1, 0.5, 9, 9, 4.5, shade(o.p, 0.15));
    g.restore(); return;
  }
  const air = st === 'air', cyc = air ? 0 : Math.sin(ph), cyc2 = air ? 0 : Math.cos(ph);
  const hipY = -15, hipX = 0;
  // chân
  if (air) { limb(g, hipX, hipY, D2 - 0.9, 1.6, 9, 9, 4.5, shade(o.p, 0.15)); limb(g, hipX, hipY, D2 + 0.3, 0.9, 9, 9, 4.5, o.p); }
  else if (st === 'wall') { limb(g, hipX, hipY, D2 - cyc * 0.9, 0.5 + Math.max(0, -cyc2) * 0.8, 9, 9, 4.5, shade(o.p, 0.15)); limb(g, hipX, hipY, D2 + cyc * 0.9, 0.5 + Math.max(0, cyc2) * 0.8, 9, 9, 4.5, o.p); }
  else { limb(g, hipX, hipY, D2 - cyc * 0.85, 0.15 + Math.max(0, -cyc2) * 1.3, 8.5, 8.5, 4.5, shade(o.p, 0.15)); limb(g, hipX, hipY, D2 + cyc * 0.85, 0.15 + Math.max(0, cyc2) * 1.3, 8.5, 8.5, 4.5, o.p); }
  g.save(); g.translate(hipX, hipY); g.rotate(lean);
  // tay sau
  limb(g, 0, -12, D2 + (air ? -2.4 : cyc * 1.0), air ? 0.4 : -0.9, 7, 7, 3.5, shade(o.c, -0.25));
  // thân + mũ trùm
  g.fillStyle = o.c; rr(g, -5.5, -16, 11, 17, 4.5); g.fill();
  g.fillStyle = shade(o.c, -0.2); g.fillRect(-5.5, -2, 11, 3);
  g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(1.5, -21, 5, 0, TAU); g.fill();
  g.fillStyle = shade(o.c, -0.1); g.beginPath(); g.arc(0.5, -22, 5.8, Math.PI * 0.85, Math.PI * 1.95); g.fill(); g.beginPath(); g.moveTo(-5, -21); g.lineTo(-8, -15); g.lineTo(-3, -17); g.fill();
  g.fillStyle = '#111'; g.fillRect(4, -22, 1.6, 2);
  // tay trước
  limb(g, 0, -12, D2 - (air ? 2.6 : cyc * 1.0), air ? -0.4 : -0.9, 7, 7, 3.5, o.c);
  g.restore();
  g.restore();
}
function drawChaser(x, y) {
  ctx.save(); ctx.translate(x, y); const ph = tAll * 14;
  limb(ctx, 0, -15, Math.PI / 2 - Math.sin(ph) * 0.8, 0.3, 9, 9, 5, '#1a2030'); limb(ctx, 0, -15, Math.PI / 2 + Math.sin(ph) * 0.8, 0.3, 9, 9, 5, '#2a3040');
  ctx.fillStyle = '#2a3a5a'; rr(ctx, -7, -34, 14, 20, 5); ctx.fill(); ctx.fillStyle = '#ffd34a'; ctx.fillRect(-2, -30, 4, 4);
  ctx.fillStyle = '#d8a880'; ctx.beginPath(); ctx.arc(1, -39, 5.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#1a2a4a'; ctx.fillRect(-6, -45, 13, 4); ctx.fillRect(-1, -42, 10, 2);
  glow(ctx, 18, -28, 26, 'rgba(255,255,200,.45)'); ctx.fillStyle = '#ddd'; ctx.fillRect(6, -30, 8, 4);
  ctx.restore();
}
function drawHud(W, H) {
  const sa = Hub.safe || { t: 0, l: 0 }, top = 8 + sa.t / S.k, left = 10 + sa.l / S.k;
  txt(ctx, Math.floor(R.dist) + 'm', left, top + 12, { size: 18, align: 'left', color: '#fff', stroke: 'rgba(0,0,0,.45)', sw: 3 });
  txt(ctx, fmt(R.score) + '  ×' + R.mult, left, top + 32, { size: 11, align: 'left', color: '#ffe8a0', stroke: 'rgba(0,0,0,.45)', sw: 2 });
  txt(ctx, '🪙 ' + R.coins, left, top + 50, { size: 11, align: 'left', color: '#ffd34a', stroke: 'rgba(0,0,0,.45)', sw: 2 });
  if (R.combo >= 2) txt(ctx, 'COMBO x' + R.combo, W / 2, top + 14, { size: 14 + Math.min(10, R.combo), color: R.combo >= 8 ? '#ffde59' : '#fff', stroke: 'rgba(0,0,0,.5)', sw: 3 });
  // bảo vệ còn bao xa
  const k = clamp(R.chase / 230, 0, 1); bar(ctx, W / 2 - 50, top + 34, 100, 5, k, k > 0.5 ? '#7dffb0' : k > 0.25 ? '#ffd36a' : '#ff4f6a'); txt(ctx, '👮', W / 2 - 60, top + 36, { size: 10 });
  let px = W / 2 + 58; for (const [kk, ic] of [['magnet', '🧲'], ['shield', '🛡️'], ['dbl', '2×']]) if (R[kk] > 0) { txt(ctx, ic, px, top + 36, { size: 10, color: '#7dffe0' }); px += 16; }
  if (R.msg) { ctx.globalAlpha = Math.min(1, R.msg.t); ctx.fillStyle = 'rgba(10,10,20,.65)'; rr(ctx, 12, H - 54, W - 24, 32, 10); ctx.fill(); txt(ctx, R.msg.s, W / 2, H - 38, { size: 10.5, color: '#fff', max: W - 40 }); ctx.globalAlpha = 1; }
  if (R.banner > 0) { ctx.globalAlpha = Math.min(1, R.banner); txt(ctx, T(DIST[R.dIdx].n, DIST[R.dIdx].e), W / 2, H * 0.3, { size: 18, color: '#fff', stroke: 'rgba(0,0,0,.5)', sw: 4 }); ctx.globalAlpha = 1; }
  if (R.over && mode !== 'menu') txt(ctx, R.why, W / 2, H * 0.4, { size: 20, color: '#ff6b7a', stroke: 'rgba(0,0,0,.6)', sw: 4 });
}
function drawMenuBg() {
  const W = S.W, H = S.H, Dd = DIST[Math.floor(tAll / 6) % 4];
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, Dd.sky[2]); g.addColorStop(0.6, Dd.sky[0]); g.addColorStop(1, Dd.sky[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const L2 = bgLayers(Math.floor(tAll / 6) % 4); for (const [lay, k] of [[L2.far, 30], [L2.mid, 90]]) { const off = -((tAll * k) % 900); for (let x = off; x < W; x += 900) ctx.drawImage(lay, x, H - 380, 900, 420); }
}

// ---------- màn hình ----------
function showOver() {
  mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true;
  const sc = Math.floor(R.score), coins = R.coins;
  D.coins += coins; D.total += Math.floor(R.dist); if (sc > D.best) D.best = sc;
  checkMissions(true);
  Hub.saveScore(sc, { mode: 'score' });
  if (R.dist >= 1000) Hub.unlock('km1'); if (R.dist >= 3000) Hub.unlock('km3'); if (R.stats.flip >= 10) Hub.unlock('flips'); if (R.stats.wall + R.stats.zip >= 10) Hub.unlock('acro'); if (D.total >= 20000) Hub.unlock('marathon');
  const done = D.ms.filter((m) => m.done).length;
  sv.save();
  U.show(`<div class="sp"></div><h2 class="u-logo" style="font-size:clamp(1.6rem,6vw,2.6rem)">${esc(R.why)}</h2>
    <div class="u-stats"><div><b>${Math.floor(R.dist)}m</b><small>${T('Quãng đường', 'Distance')}</small></div><div><b>${fmt(sc)}</b><small>${T('Điểm', 'Score')}${sc >= D.best ? ' 🏆' : ''}</small></div><div><b>🪙 ${coins}</b><small>${T('Xu', 'Coins')}</small></div></div>
    ${missionHtml(true)}
    <div class="u-row">${done === 3 ? `<button class="btn gold" data-act="rankup" data-focus>⭐ ${T('Lên hạng', 'Rank up')} ×${D.rank + 1}</button>` : ''}<button class="btn pri" data-act="run" ${done === 3 ? '' : 'data-focus'}>↻ ${T('Chạy lại', 'Run again')}</button><button class="btn" data-act="wardrobe">👕 ${T('Tủ đồ', 'Wardrobe')}</button><button class="btn" data-act="home">${T('Menu', 'Menu')}</button></div><div class="sp"></div>`);
}
function missionHtml(showRank) {
  return `<div class="ms">${showRank ? `<div class="mrank">${T('Hạng', 'Rank')} ${D.rank} · ×${D.rank} ${T('điểm', 'score')}</div>` : ''}${D.ms.map((m) => `<div class="mi${m.done ? ' done' : ''}"><span>${m.done ? '✅' : '🎯'}</span><b>${esc(mText(m))}</b><i>${Math.min(m.p, m.n)}/${m.n}</i><em style="--k:${Math.min(1, m.p / m.n)}"></em></div>`).join('')}</div>`;
}
function rankUp() {
  if (!D.ms.every((m) => m.done)) return;
  D.rank++; D.coins += 100 * D.rank; const used = new Set(); D.ms = []; while (D.ms.length < 3) { const m = newMission(); if (!used.has(m.k)) { used.add(m.k); D.ms.push(m); } }
  if (D.rank >= 5) Hub.unlock('rank5'); if (D.rank >= 10) Hub.unlock('rank10'); sv.save(); snd.win(); Hub.toast('⭐ ' + T('Hạng ', 'Rank ') + D.rank + ' · +' + 100 * D.rank + '🪙');
}
function showTitle() {
  R = null; mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true;
  music.play({ id: 'menu', bpm: 120, root: 110, scale: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4], seed: 17, lead: 'triangle', beat: 'k.s.k.s.k.skk.s.', bass: 'x.xox.xox.xox.xo', intensity: 0.7 });
  U.show(`<div class="sp"></div><h1 class="u-logo">${T('Chạy Parkour Phố', 'Parkour City Run')}<small>${T('Nhảy · Trượt · Chạy tường · Đu dây', 'Jump · Slide · Wall-run · Zipline')}</small></h1>
    <canvas class="u-hero" id="hero" width="300" height="90" aria-hidden="true"></canvas>
    <div class="u-stats"><div><b>${fmt(D.best)}</b><small>${T('Kỷ lục', 'Best')}</small></div><div><b>🪙 ${D.coins}</b><small>${T('Xu', 'Coins')}</small></div><div><b>⭐ ${D.rank}</b><small>${T('Hạng', 'Rank')}</small></div></div>
    ${missionHtml(false)}
    <div class="u-col">${DF.html(T('tốc độ chạy', 'run speed'))}<button class="btn pri" data-act="run" data-focus>▶ ${T('Chạy!', 'Run!')}</button><button class="btn" data-act="wardrobe">👕 ${T('Tủ đồ', 'Wardrobe')}</button></div>
    <p class="u-keys">${Hub.isTouch ? T('NHẢY (giữ để nhảy cao, chạm lại trên không để nhào lộn) · TRƯỢT (chạm ngay trước khi tiếp đất để lộn nhào)', 'JUMP (hold for height, tap again mid-air to flip) · SLIDE (tap right before landing to roll)') : T('<kbd>Space</kbd>/<kbd>↑</kbd> nhảy, nhấn lại trên không để nhào lộn · <kbd>S</kbd>/<kbd>↓</kbd> trượt, nhấn ngay trước khi tiếp đất để lộn nhào', '<kbd>Space</kbd>/<kbd>↑</kbd> jump, press again mid-air to flip · <kbd>S</kbd>/<kbd>↓</kbd> slide, press right before landing to roll')}</p><div class="sp"></div>`);
  const cv = $('hero'), g = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); cv.width = 300 * dpr; cv.height = 90 * dpr;
  const o = OUTFITS.find((x) => x.id === D.outfit) || OUTFITS[0];
  const tick = () => { if ($('hero') !== cv) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, 300, 90); const t = performance.now() / 1000; g.save(); g.scale(1.9, 1.9); const k = (t * 0.5) % 1, st = k < 0.5 ? 'run' : k < 0.75 ? 'air' : 'slide'; drawRunner(g, 78, 44 - (st === 'air' ? Math.sin((k - 0.5) * 4 * Math.PI) * 12 : 0), { o, st, x: t * 300, flip: 0, rot: 0, shield: 0 }); g.restore(); requestAnimationFrame(tick); };
  tick();
}
function showWardrobe() {
  R = null; mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true;
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Tủ đồ', 'Wardrobe')}</h2><span class="pill">🪙 ${D.coins}</span></div>
    <div class="wgrid">${OUTFITS.map((o) => { const own = D.owned.includes(o.id), on = D.outfit === o.id; return `<button class="wcard${on ? ' on' : ''}" data-act="outfit" data-v="${o.id}"><canvas data-o="${o.id}" width="70" height="70"></canvas><b>${esc(T(o.n, o.e))}</b><small>${on ? T('Đang mặc', 'Wearing') : own ? T('Chọn', 'Wear') : '🪙 ' + o.cost}</small></button>`; }).join('')}</div>`);
  U.root.querySelectorAll('canvas[data-o]').forEach((c) => { const o = OUTFITS.find((x) => x.id === c.dataset.o), g = c.getContext('2d'), d = 2; c.width = 70 * d; c.height = 70 * d; g.scale(d * 1.9, d * 1.9); drawRunner(g, 18, 33, { o, st: 'run', x: 120, flip: 0, rot: 0, shield: 0 }); g.strokeStyle = o.tr; g.lineWidth = 2; g.globalAlpha = 0.7; g.beginPath(); g.moveTo(2, 18); g.lineTo(10, 18); g.stroke(); });
}
U.on('outfit', (id) => { const o = OUTFITS.find((x) => x.id === id); if (!D.owned.includes(id)) { if (D.coins < o.cost) { snd.hurt(); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); return; } D.coins -= o.cost; D.owned.push(id); snd.power(); if (D.owned.length >= OUTFITS.length) Hub.unlock('closet'); } D.outfit = id; sv.save(); showWardrobe(); });
U.on('run', newRun); U.on('diff', (v) => { DF.set(+v); showTitle(); }); U.on('home', showTitle); U.on('wardrobe', showWardrobe); U.on('rankup', () => { rankUp(); showTitle(); });
Hub.on('restart', () => newRun());
Hub.onBack(() => { if (mode === 'menu' && !$('hero')) { showTitle(); return true; } return undefined; });
Hub.loop(update, render, 120).start();
showTitle();
window.__t = { get R() { return R; }, get mode() { return mode; }, D, run: newRun, title: showTitle, wardrobe: showWardrobe };
