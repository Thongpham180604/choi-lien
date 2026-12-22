// Chặt Tre Thần Tốc – chặt bên trái/phải thân tre, né những cành gai rơi xuống, đốt cứng cần 2 nhát, đốt vàng thêm điểm. Thời gian cạn dần!
import { Hub, T, stage, run, particles, sfx, tone, noise, shake, hitstop, flash, ease, clamp, lerp, rand, pick, TAU, fmt, star, career, levels, levelGrid, resultCard, icons, shade, difficulty } from './ak.js';
import { createOnline } from './net2p.js';

const S = stage({ base: 420 }), ctx = S.ctx, P = particles(600);
const STAGES = 30, THEMES = [
  { vi: 'Rừng tre buổi sáng', en: 'Morning grove', sky: ['#bfe6ff', '#eaf7ff'], far: '#9cc9a8', near: '#5f9e6e', fog: 'rgba(255,255,255,.25)' },
  { vi: 'Hoàng hôn', en: 'Sunset', sky: ['#ff9a76', '#ffd6a5'], far: '#c97b63', near: '#7a4a4a', fog: 'rgba(255,200,150,.2)' },
  { vi: 'Đêm trăng', en: 'Moonlit night', sky: ['#14213d', '#2b3a67'], far: '#263a5a', near: '#1b2a44', fog: 'rgba(160,190,255,.12)' },
  { vi: 'Mưa rừng', en: 'Rainy forest', sky: ['#6d7f8c', '#a9b8c2'], far: '#5d7a6a', near: '#3f5d4c', fog: 'rgba(220,230,240,.25)', rain: 1 },
  { vi: 'Tuyết núi', en: 'Snowy peaks', sky: ['#cfe3f2', '#f4fbff'], far: '#a9c2cf', near: '#6c8a99', fog: 'rgba(255,255,255,.35)', snow: 1 }
];
const L = levels(STAGES, 'stages'), DF = difficulty();
// độ khó (w21): Dễ – thanh giờ cạn chậm, ít cành, không cành đổi phía; Khó/Ác mộng – cạn nhanh hơn, tăng tốc gắt hơn, nhiều cành, cành đổi phía sớm và báo trước ngắn hơn
function plan(i, di = DF.i) { const D = [{ t: 0.7, b: 0.78, f: 0, r: 0.6, w: 1.3 }, { t: 1, b: 1, f: 1, r: 1, w: 1 }, { t: 1.28, b: 1.12, f: 1.5, r: 1.5, w: 0.8 }, { t: 1.6, b: 1.22, f: 2.2, r: 2.1, w: 0.62 }][di]; const fl = i >= 8 ? Math.min(0.12, 0.03 + i * 0.003) : di >= 2 && i >= 2 ? 0.03 : 0; return { need: 40 + i * 6, drain: (0.16 + i * 0.006) * D.t, ramp: D.r, warn: 0.35 * D.w, branch: Math.min(0.7, (0.42 + i * 0.008) * D.b), knot: i >= 3 || di >= 2 ? Math.min(0.22, (0.05 + i * 0.004) * (di >= 2 ? 1.4 : 1)) : 0, gold: 0.06, flip: Math.min(0.2, fl * D.f), theme: Math.floor(i / 6) % THEMES.length, boss: i % 6 === 5, di }; }
const AXES = [['Rìu sắt', 'Iron axe', 1, '#b9c2cf'], ['Rìu đồng', 'Bronze axe', 3, '#d39b5a'], ['Rìu ngọc', 'Jade axe', 5, '#66d19e'], ['Rìu lửa', 'Fire axe', 8, '#ff7a3a'], ['Rìu sấm', 'Thunder axe', 12, '#9db4ff']];
const CAR = career({
  missions: [
    { id: 'c', stat: 'chops', n: [80, 150, 250, 400], vi: 'Chặt {n} đốt tre', en: 'Chop {n} segments' },
    { id: 'g', stat: 'gold', n: [3, 6, 10, 15], vi: 'Chặt {n} đốt vàng', en: 'Chop {n} golden segments' },
    { id: 'k', stat: 'knot', n: [3, 6, 10, 15], vi: 'Phá {n} đốt cứng', en: 'Break {n} hard knots' },
    { id: 's', stat: 'speed', n: [5, 6, 7, 8], vi: 'Đạt tốc độ {n} nhát/giây', en: 'Reach {n} chops per second' },
    { id: 'r', stat: 'run', n: [60, 100, 150, 220], vi: 'Chặt {n} đốt trong một lượt', en: 'Chop {n} in one run' }
  ],
  unlocks: AXES.slice(1).map((a) => ({ lv: a[2], vi: a[0], en: a[1] }))
});
let axe = Hub.get('axe', 0); if (!AXES[axe] || !CAR.has(AXES[axe][2])) axe = 0;
let scene = 'menu', tab = Hub.get('tab', 'camp'), sel = Math.min(Hub.get('sel', 0), L.reach()), G = null, res = null, resT = 0;
const fx = []; for (let i = 0; i < 60; i++) fx.push({ x: Math.random(), y: Math.random(), s: rand(0.5, 1.2) });

// mỗi đốt: { b: -1 | 0 | 1 (cành trái/không/phải), k: 0|1 (đốt cứng), g: 0|1 (vàng), f: 0|1 (cành sẽ đổi phía) }
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function genSeg(st, prev) {
  const r = st.r, pl = st.pl; let b = 0;
  if (r() < pl.branch && st.gap <= 0) { b = r() < 0.5 ? -1 : 1; st.gap = 1; } else st.gap--;
  // không cho 2 cành liên tiếp khác phía sát nhau (luôn có đường đi)
  if (prev && prev.b && b && prev.b !== b) b = 0;
  const seg = { b, k: !b && r() < pl.knot ? 2 : 0, g: !b && r() < pl.gold ? 1 : 0, f: b && r() < pl.flip ? 1 : 0, hp: 1 };
  if (seg.k) seg.hp = 2;
  return seg;
}
function newCutter(i, seed, pl) {
  const st = { i, r: rng(seed), pl, gap: 2, segs: [], side: -1, time: 1, chops: 0, score: 0, combo: 0, swing: 0, dead: 0, stun: 0, flying: [], drop: 0, rate: [], fever: 0, best: 0 };
  for (let k = 0; k < 3; k++) st.segs.push({ b: 0, k: 0, g: 0, f: 0, hp: 1 });
  while (st.segs.length < 12) st.segs.push(genSeg(st, st.segs[st.segs.length - 1]));
  return st;
}
function start(mode, lv = 0) {
  CAR.begin(); P.clear();
  const pl = mode === 'camp' ? plan(lv) : mode === 'duel' || mode === 'net' ? Object.assign(plan(6, 1), { need: 120, theme: 1 }) : Object.assign(plan(0), { theme: 0, flip: DF.i >= 2 ? 0.05 * (DF.i - 1) : 0 });
  const seed = mode === 'net' ? netSeed : (Math.random() * 1e9) | 0;
  G = { mode, lv, pl, t: 0, intro: 1.2, over: false, cs: [] };
  const n = mode === 'duel' ? 2 : 1; for (let i = 0; i < n; i++) G.cs.push(newCutter(i, seed, Object.assign({}, pl)));
  scene = 'play'; res = null; S.nav = false; Hub.started();
}
function lanes() {
  const n = G ? G.cs.length : 1;
  if (n === 1) return [{ x: 0, y: 0, w: S.W, h: S.H }];
  return [{ x: 0, y: 0, w: S.W / 2, h: S.H }, { x: S.W / 2, y: 0, w: S.W / 2, h: S.H }];
}
function geo(ln) { const segH = Math.min(64, ln.h / 10), tw = Math.min(74, ln.w * 0.2), base = ln.h - Math.max(60, ln.h * 0.12); return { cx: ln.w / 2, segH, tw, base, bl: Math.min(ln.w * 0.28, 120) }; }
function chop(i, side) {
  if (scene !== 'play' || !G || G.over || G.intro > 0) return;
  const c = G.cs[i]; if (!c || c.dead || c.stun > 0) return;
  c.side = side; c.swing = 1;
  const ln = lanes()[i], g = geo(ln);
  // đốt dưới cùng có cành phía mình → bị va
  const s0 = c.segs[0];
  if (s0.b === side) return hit(c, ln, g);
  s0.hp--;
  const hx = ln.x + g.cx + side * g.tw * 0.5, hy = g.base - g.segH * 0.5;
  if (s0.hp > 0) { sfx.thud(1.2); noise(0.06, 0.4, { f: 1500, q: 2 }); P.burst(hx, hy, ['#d8c27a', '#a88d4a'], 8, 160, { g: 500, life: 0.4, r: 2.5, shape: 's' }); P.text(hx, hy - 30, T('Cứng!', 'Tough!'), '#ffd166', 15); shake(S, 0.15); return; }
  if (s0.k) CAR.add('knot');
  // đốt bay đi
  c.flying.push({ seg: s0, x: g.cx, y: g.base - g.segH, vx: -side * rand(320, 420), vy: rand(-260, -160), rot: 0, vr: -side * rand(6, 10), t: 0 });
  c.segs.shift(); c.drop = 1; c.chops++; c.combo++;
  while (c.segs.length < 12) c.segs.push(genSeg(c, c.segs[c.segs.length - 1]));
  // thời gian
  c.time = Math.min(1, c.time + 0.06 + (s0.g ? 0.08 : 0));
  const pts = s0.g ? 10 : 1; c.score += pts * (c.fever > 0 ? 2 : 1) * (DU() ? 1 : DF.d.sc);
  if (s0.g) { CAR.add('gold'); sfx.coin(); P.text(hx, hy - 30, '+10', '#ffd166', 18); P.burst(hx, hy, ['#ffd166', '#fff3b0'], 14, 200, { g: 200, life: 0.5 }); }
  CAR.add('chops'); if (G.mode !== 'duel') CAR.max('run', c.chops);
  const now = G.t; c.rate.push(now); c.rate = c.rate.filter((t) => now - t < 1); CAR.max('speed', c.rate.length);
  if (c.rate.length >= 8) Hub.unlock('fast');
  if (c.combo % 50 === 0) { c.fever = 4; P.text(ln.x + ln.w / 2, S.H * 0.3, T('THẦN TỐC! ×2', 'FRENZY! ×2'), '#ff9b54', 24); sfx.win(); }
  tone(220 + Math.min(c.combo, 40) * 6, 0.05, 'square', 0.08); noise(0.05, 0.35, { f: 2500, q: 1.5 }); shake(S, 0.08); Hub.vibrate(6);
  P.burst(hx, hy, ['#e9d8a6', '#94d2bd'], 6, 140, { g: 500, life: 0.35, r: 2, shape: 's' });
  // cành đổi phía của đốt sắp xuống
  for (const s of c.segs.slice(0, 3)) if (s.f && s.b && !(s.flipT > 0)) { s.flipT = G.pl.warn || 0.35; }
  if (G.mode === 'camp' && c.chops >= G.pl.need) return win(c);
  if (G.mode === 'duel' && c.chops >= G.pl.need) return duelWin(i);
  if (G.mode === 'net') { NET.prog({ s: c.chops }); if (c.chops >= G.pl.need) { G.over = true; sfx.win(); NET.done({ s: c.chops, t: +G.t.toFixed(3) }); return; } }
  // sau khi đốt rơi xuống, nếu cành xuống trúng đầu
  if (c.segs[0].b === side) hit(c, ln, g);
}
function hit(c, ln, g) {
  const hx = ln.x + g.cx + c.side * g.bl * 0.7, hy = g.base - g.segH * 1.6;
  sfx.hit(0.7); sfx.thud(0.6); shake(S, 0.6); flash(S, '#ff5a5a', 0.35); Hub.vibrate([40, 30, 40]);
  P.burst(hx, hy, ['#ff6b6b', '#fff'], 16, 220, { g: 400, life: 0.5 });
  c.combo = 0;
  if (DU()) { c.stun = 1.2; c.segs[0].b = 0; P.text(hx, hy - 30, T('Choáng!', 'Stunned!'), '#ff8a8a', 18); return; }
  c.dead = 1; P.text(hx, hy - 30, T('Úi da!', 'Ouch!'), '#ff8a8a', 22); lose(c, false);
}
function win(c) { if (G.over) return; G.over = true; sfx.win(); finish(true, c); }
function lose(c) { if (G.over) return; G.over = true; finish(false, c); }
function duelWin(i) { if (G.over) return; G.over = true; G.winner = i; sfx.win(); finish(true, G.cs[i]); }
function finish(won, c) {
  const g0 = G;
  setTimeout(() => {
    if (G !== g0) return;
    const cl = CAR.end(c.score / 3 * (G.mode === 'duel' ? 1 : DF.d.xp));
    if (G.mode === 'camp') {
      const stars = won ? (c.time > 0.6 ? 3 : c.time > 0.3 ? 2 : 1) : 0;
      if (won) { L.set(G.lv, stars, c.score, G.pl.di); Hub.unlock('first'); if (G.pl.boss) Hub.unlock('storm'); if (L.get(STAGES - 1) > 0) Hub.unlock('all'); Hub.saveScore(L.total(), { mode: 'camp' }); }
      res = { won, stars, title: won ? T('Đủ tre rồi!', 'Enough bamboo!') : c.time <= 0 ? T('Hết giờ!', 'Out of time!') : T('Trúng cành gai!', 'Hit a thorny branch!'), sub: T('Ải ', 'Stage ') + (G.lv + 1) + ' · ' + c.chops + '/' + G.pl.need + T(' đốt', ' segments'), score: fmt(c.score), lines: [DF.line(G.pl.di), T('Tốc độ cao nhất: ', 'Top speed: ') + (CAR.run.speed || 0) + T(' nhát/giây', ' chops/s')].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2d4a3e', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Lại', 'Retry'), color: '#3a7d5c', icon: icons.retry, def: !won || G.lv >= STAGES - 1, on: () => start('camp', G.lv) }];
      if (won && G.lv < STAGES - 1) res.buttons.push({ id: 'r-next', label: T('Ải tiếp', 'Next'), color: '#e07a2f', icon: icons.next, def: true, on: () => { sel = G.lv + 1; Hub.set('sel', sel); start('camp', sel); } });
    } else if (G.mode === 'endless') {
      const prev = Hub.best('endless') || 0, rec = c.score > prev; Hub.saveScore(Math.round(c.score), { mode: 'endless' }); if (c.chops >= 300) Hub.unlock('endless300');
      res = { won: rec, title: rec ? T('Kỷ lục mới!', 'New record!') : c.time <= 0 ? T('Hết giờ!', 'Out of time!') : T('Trúng cành gai!', 'Hit a branch!'), sub: c.chops + T(' đốt · Kỷ lục: ', ' segments · Best: ') + fmt(Math.max(prev, c.score)), score: fmt(c.score), lines: [DF.line(G.pl.di), T('Tốc độ cao nhất: ', 'Top speed: ') + (CAR.run.speed || 0) + T(' nhát/giây', ' chops/s')].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2d4a3e', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Chơi lại', 'Play again'), color: '#e07a2f', icon: icons.retry, def: true, on: () => start('endless') }];
    } else {
      Hub.unlock('duel'); const w = G.winner;
      res = { won: true, title: w == null ? T('Hoà!', 'Draw!') : T('Tiều phu ' + (w + 1) + ' thắng!', 'Cutter ' + (w + 1) + ' wins!'), sub: T('Đua chặt ', 'Race to ') + G.pl.need + T(' đốt', ' segments'), score: G.cs[0].chops + ' – ' + G.cs[1].chops, lines: [] };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2d4a3e', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#e07a2f', icon: icons.retry, def: true, on: () => start('duel') }];
    }
    resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (res.won ? sfx.win : sfx.lose)();
  }, 900);
}
function toMenu() { scene = 'menu'; G = null; S.nav = true; S.focusId = null; }

function update(dt) {
  P.update(dt);
  for (const f of fx) { f.y += dt * (0.25 + f.s * 0.2); f.x += dt * 0.03; if (f.y > 1.05) { f.y = -0.05; f.x = Math.random(); } }
  if (scene === 'result') resT += dt;
  if (scene !== 'play' || !G) return;
  if (G.intro > 0) { G.intro -= dt; return; }
  G.t += dt;
  G.cs.forEach((c, i) => {
    c.swing = Math.max(0, c.swing - dt * 7); c.drop = Math.max(0, c.drop - dt * 10); c.stun = Math.max(0, c.stun - dt); c.fever = Math.max(0, c.fever - dt);
    for (const f of c.flying) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 1400 * dt; f.rot += f.vr * dt; }
    c.flying = c.flying.filter((f) => f.t < 1.2);
    for (const s of c.segs.slice(0, 4)) if (s.flipT > 0) { s.flipT -= dt; if (s.flipT <= 0) { s.b = -s.b; s.f = 0; tone(900, 0.05, 'triangle', 0.08, 500); if (c.segs[0] === s && s.b === c.side && !c.dead && !G.over) hit(c, lanes()[i], geo(lanes()[i])); } }
    if (G.over || c.dead) return;
    const drain = (G.mode === 'endless' ? (0.15 + Math.min(0.35, c.chops * 0.0012 * G.pl.ramp)) * G.pl.drain / 0.16 : G.pl.drain + c.chops * 0.0004 * G.pl.ramp) * (c.fever > 0 ? 0.4 : 1);
    c.time -= drain * dt;
    if (c.time <= 0) { c.time = 0; if (DU()) { c.time = 0.3; c.stun = 1.5; } else { c.dead = 1; sfx.lose(); lose(c); } }
    c.best = Math.max(c.best, c.combo);
    if (G.autoplay && c.swing <= 0.3) { const nx = c.segs[0].b, nn = c.segs[1].b; const safe = [-1, 1].filter((sd) => nx !== sd && nn !== sd && !(c.segs[1].flipT > 0)); if (safe.length) chop(i, safe.includes(c.side) ? c.side : safe[0]); }
  });
}

// ---------- Vẽ ----------
function scenery(ln, th) {
  const w = ln.w, h = ln.h;
  const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  if (th === THEMES[2]) { ctx.fillStyle = '#fdf0b5'; ctx.beginPath(); ctx.arc(w * 0.78, h * 0.16, 26, 0, TAU); ctx.fill(); }
  else if (th === THEMES[1]) { ctx.fillStyle = '#ffdd8a'; ctx.beginPath(); ctx.arc(w * 0.7, h * 0.35, 40, 0, TAU); ctx.fill(); }
  // núi xa
  ctx.fillStyle = th.far; ctx.beginPath(); ctx.moveTo(0, h * 0.62); for (let x = 0; x <= w; x += 40) ctx.lineTo(x, h * 0.5 - Math.sin(x * 0.012 + 1) * h * 0.08 - Math.sin(x * 0.03) * 12); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
  // rừng tre xa (thân mờ)
  for (let k = 0; k < 14; k++) { const x = (k * 97 % w), tw = 10 + (k % 3) * 3; ctx.fillStyle = th.near; ctx.globalAlpha = 0.5; ctx.fillRect(x, 0, tw, h); ctx.globalAlpha = 0.3; for (let y = (k * 37) % 60; y < h; y += 60) ctx.fillRect(x - 1, y, tw + 2, 3); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = th.fog; ctx.fillRect(0, h * 0.4, w, h * 0.6);
  // mặt đất
  const gy = h - Math.max(60, h * 0.12);
  ctx.fillStyle = '#5a7d3a'; ctx.fillRect(0, gy, w, h - gy); ctx.fillStyle = '#4a6a2f'; for (let x = 0; x < w; x += 14) { ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + 5, gy - 8); ctx.lineTo(x + 9, gy); ctx.fill(); }
  if (th.snow) { ctx.fillStyle = '#f4fbff'; ctx.fillRect(0, gy, w, 10); }
  // mưa / tuyết
  for (const f of fx) { if (th.rain) { ctx.strokeStyle = 'rgba(220,235,255,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f.x * w, f.y * h); ctx.lineTo(f.x * w - 4, f.y * h + 14); ctx.stroke(); } else if (th.snow) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(f.x * w, f.y * h, 2 * f.s, 0, TAU); ctx.fill(); } else if (f.s > 1) { ctx.fillStyle = th === THEMES[2] ? 'rgba(220,255,150,.6)' : 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(f.x * w, f.y * h, 1.5, 0, TAU); ctx.fill(); } }
}
function segment(x, y, g, s, fallingT) {
  const tw = g.tw, sh = g.segH;
  const gr = ctx.createLinearGradient(x - tw / 2, 0, x + tw / 2, 0);
  if (s.g) { gr.addColorStop(0, '#b8860b'); gr.addColorStop(0.35, '#ffe08a'); gr.addColorStop(1, '#a87400'); }
  else if (s.k) { gr.addColorStop(0, '#6b7d3a'); gr.addColorStop(0.35, '#a7b86a'); gr.addColorStop(1, '#4d5a2a'); }
  else { gr.addColorStop(0, '#3f8f4a'); gr.addColorStop(0.35, '#8fd18a'); gr.addColorStop(1, '#2f6f3a'); }
  ctx.fillStyle = gr; ctx.fillRect(x - tw / 2, y - sh, tw, sh);
  ctx.fillStyle = s.g ? '#8a6408' : '#2a5a32'; ctx.beginPath(); ctx.roundRect(x - tw / 2 - 3, y - 5, tw + 6, 8, 4); ctx.fill();
  if (s.k) { ctx.strokeStyle = 'rgba(40,30,10,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - tw * 0.3, y - sh * 0.6); ctx.lineTo(x - tw * 0.1, y - sh * 0.45); ctx.lineTo(x + tw * 0.2, y - sh * 0.65); ctx.stroke(); if (s.hp === 1) { ctx.strokeStyle = '#2a1a08'; ctx.beginPath(); ctx.moveTo(x, y - sh); ctx.lineTo(x + 4, y - sh * 0.5); ctx.lineTo(x - 3, y); ctx.stroke(); } }
  if (s.g) { ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + 0.3 * Math.sin(S.t * 6)) + ')'; ctx.fillRect(x - tw * 0.2, y - sh + 6, tw * 0.12, sh - 14); }
  if (s.b && !fallingT) {
    const dir = s.b, bx = x + dir * tw / 2, by = y - sh * 0.55, len = g.bl, warn = s.f;
    ctx.save(); ctx.translate(bx, by); ctx.scale(dir, 1);
    if (s.flipT > 0) ctx.scale(Math.max(0.05, s.flipT / ((G && G.pl.warn) || 0.35)), 1);
    ctx.strokeStyle = warn ? '#b5651d' : '#3c6e2e'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -6, len, -16); ctx.stroke();
    ctx.fillStyle = warn ? '#e9a03b' : '#5fae4e';
    for (let k = 0; k < 4; k++) { const t = 0.3 + k * 0.2, px = len * t, py = -6 * t - 4; ctx.beginPath(); ctx.ellipse(px, py - 8, 16, 5, -0.5, 0, TAU); ctx.fill(); }
    // gai
    ctx.fillStyle = '#5a3a1a'; for (let k = 0; k < 5; k++) { const px = len * (0.2 + k * 0.17); ctx.beginPath(); ctx.moveTo(px, -2 - k * 2); ctx.lineTo(px + 4, 8 - k * 2); ctx.lineTo(px + 8, -2 - k * 2); ctx.fill(); }
    ctx.restore();
    if (warn) S.text('↔', x + dir * (tw / 2 + len * 0.5), by - 26, { size: 14, color: '#ffb35c', stroke: 'rgba(0,0,0,.5)' });
  }
}
function cutter(x, gy, side, swing, c) {
  const ax = AXES[axe];
  ctx.save(); ctx.translate(x, gy); ctx.scale(-side, 1);
  if (c && c.dead) { ctx.rotate(-0.4); ctx.translate(0, 6); }
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(0, 2, 24, 5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5b3a29'; ctx.fillRect(-12, -30, 9, 30); ctx.fillRect(4, -30, 9, 30);
  ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.roundRect(-15, -66, 32, 40, 10); ctx.fill();
  ctx.fillStyle = '#7a2a1e'; ctx.fillRect(-15, -36, 32, 5);
  ctx.fillStyle = '#ffd3b0'; ctx.beginPath(); ctx.arc(2, -78, 13, 0, TAU); ctx.fill();
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(8, -80, 2, 0, TAU); ctx.fill();
  if (c && c.stun > 0) S.text('✶', 2, -112 + Math.sin(S.t * 10) * 3, { size: 16, color: '#ffd166' });
  // nón lá
  ctx.fillStyle = '#e9c77b'; ctx.beginPath(); ctx.moveTo(-22, -84); ctx.lineTo(2, -106); ctx.lineTo(26, -84); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(120,80,30,.4)'; ctx.lineWidth = 1; ctx.stroke();
  // rìu
  const a = lerp(-1.9, 0.15, ease.out(swing > 0 ? 1 - Math.max(0, swing - 0.4) / 0.6 : 0)) * (swing > 0 ? 1 : 0) + (swing > 0 ? 0 : -1.9);
  ctx.save(); ctx.translate(10, -56); ctx.rotate(a + Math.PI / 2);
  ctx.fillStyle = '#7a4b2a'; ctx.beginPath(); ctx.roundRect(-3, -4, 6, 52, 3); ctx.fill();
  ctx.fillStyle = ax[3]; ctx.beginPath(); ctx.moveTo(-3, 34); ctx.quadraticCurveTo(-22, 36, -24, 52); ctx.quadraticCurveTo(-12, 46, -3, 48); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-20, 44, 6, 2);
  ctx.restore();
  ctx.fillStyle = '#ffd3b0'; ctx.beginPath(); ctx.arc(10, -56, 5, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawLane(c, ln, th) {
  const g = geo(ln);
  ctx.save(); ctx.translate(ln.x, ln.y); ctx.beginPath(); ctx.rect(0, 0, ln.w, ln.h); ctx.clip();
  scenery(ln, th);
  ctx.translate(S.fx.sx, S.fx.sy);
  // gốc tre
  ctx.fillStyle = '#4a6a2f'; ctx.beginPath(); ctx.ellipse(g.cx, g.base + 2, g.tw * 0.8, 8, 0, 0, TAU); ctx.fill();
  const dy = c.drop * g.segH;
  for (let k = Math.min(c.segs.length, Math.ceil(g.base / g.segH) + 1) - 1; k >= 0; k--) segment(g.cx, g.base - k * g.segH - dy, g, c.segs[k], 0);
  for (const f of c.flying) { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.globalAlpha = Math.max(0, 1 - f.t); segment(0, g.segH / 2, g, f.seg, 1); ctx.restore(); }
  cutter(g.cx + c.side * (g.tw / 2 + 34), g.base, c.side, c.swing, c);
  // thanh thời gian
  const bw = Math.min(220, ln.w * 0.6), bx = ln.w / 2 - bw / 2, by = 76;
  S.rr(bx - 3, by - 3, bw + 6, 18, 9, 'rgba(0,0,0,.35)'); S.rr(bx, by, Math.max(10, bw * c.time), 12, 6, c.time < 0.25 ? '#ff6b6b' : c.fever > 0 ? '#ff9b54' : '#ffd166');
  S.text(String(c.chops), ln.w / 2, by + 44, { size: 34, color: '#fff', stroke: 'rgba(0,0,0,.4)', sw: 6 });
  if (G.mode === 'camp') S.text('/ ' + G.pl.need, ln.w / 2, by + 72, { size: 13, color: '#fff', stroke: 'rgba(0,0,0,.4)' });
  if (G.cs.length > 1) S.text(T('Tiều phu ', 'Cutter ') + (c.i + 1), ln.w / 2, by + (G.mode === 'duel' ? 72 : 96), { size: 13, color: c.i ? '#8fd0ff' : '#ffb38a', stroke: 'rgba(0,0,0,.5)' });
  if (c.fever > 0) { ctx.fillStyle = 'rgba(255,155,84,' + (0.08 + 0.05 * Math.sin(S.t * 10)) + ')'; ctx.fillRect(0, 0, ln.w, ln.h); }
  ctx.restore();
}
function render() {
  if (scene === 'menu') return menu();
  if (!G) return;
  const th = THEMES[G.pl.theme];
  G.cs.forEach((c, i) => drawLane(c, lanes()[i], th));
  if (G.cs.length > 1) { ctx.fillStyle = '#000'; ctx.fillRect(S.W / 2 - 2, 0, 4, S.H); }
  P.draw(ctx);
  if (scene === 'play' && !G.over && G.mode !== 'net') S.btn({ id: 'home', x: G.cs.length > 1 ? S.W / 2 - 22 : 12, y: G.cs.length > 1 ? S.H - 56 : 12, w: 44, h: 44, r: 12, color: '#2d4a3e', icon: icons.home, focus: false, on: toMenu });
  if (G.mode === 'net') netBars();
  else if (G.mode !== 'duel') S.text(fmt(G.cs[0].score), S.W - 18, 34, { size: 20, align: 'right', color: '#fff', stroke: 'rgba(0,0,0,.4)' });
  if (G.intro > 0) { S.text(G.mode === 'camp' ? T('Ải ', 'Stage ') + (G.lv + 1) + ' · ' + T(th.vi, th.en) : DU() ? T('Đua chặt!', 'Chop race!') : T('Chặt mãi!', 'Endless!'), S.W / 2, S.H * 0.34, { size: 28, color: '#fff', stroke: '#1d3a2a', maxW: S.W - 30 }); S.text(G.mode === 'duel' ? (Hub.isTouch ? T('Chạm trái/phải nửa của mình', 'Tap left/right of your half') : 'A / D  ·  ← / →') : (Hub.isTouch ? T('Chạm trái / phải để chặt', 'Tap left / right to chop') : T('← → hoặc A D để chặt', '← → or A D to chop')), S.W / 2, S.H * 0.34 + 32, { size: 14, color: '#fff', stroke: 'rgba(0,0,0,.5)' }); }
  if (scene === 'result' && res) resultCard(S, res, resT);
}
function menu() {
  const wide = S.W > S.H * 1.15, th = THEMES[plan(sel).theme];
  scenery({ x: 0, y: 0, w: S.W, h: S.H }, th);
  ctx.fillStyle = 'rgba(10,30,20,.35)'; ctx.fillRect(0, 0, S.W, S.H);
  const col = wide ? Math.min(380, S.W * 0.46) : Math.min(400, S.W - 24), lx = wide ? S.W * 0.27 - col / 2 + 10 : S.W / 2 - col / 2, rx = wide ? S.W * 0.73 - col / 2 - 10 : lx, lcx = wide ? S.W * 0.27 : S.W / 2;
  if (wide) { const g = { tw: 56, segH: 44, bl: 80 }, base = S.H - 166; for (let k = 0; k < 6; k++) segment(lcx, base - k * 44, g, { b: k === 3 ? 1 : k === 5 ? -1 : 0, k: 0, g: k === 1 ? 1 : 0, f: 0 }, 0); const sd = Math.floor(S.t * 1.5) % 2 ? 1 : -1; cutter(lcx + sd * 62, base, sd, (S.t * 3) % 1, null); }
  S.text(T('CHẶT TRE', 'BAMBOO'), lcx, wide ? 50 : 46, { size: wide ? 44 : 36, color: '#fff', stroke: '#2d6a4f', sw: 9 });
  S.text(T('THẦN TỐC', 'CHOP'), lcx, wide ? 90 : 82, { size: wide ? 26 : 22, color: '#ffd166', stroke: '#1b4332', sw: 6 });
  let y = wide ? 26 : 108;
  const tabs = [['camp', 'Các ải', 'Stages'], ['endless', 'Vô tận', 'Endless'], ['duel', '2 người', '2 players']].concat(NET.supported ? [['net', '🌐 Online', '🌐 Online']] : []), tw = (col - 6 * (tabs.length - 1)) / tabs.length;
  tabs.forEach(([id, vi, en], k) => S.btn({ id: 't-' + id, x: rx + k * (tw + 6), y, w: tw, h: 40, r: 12, label: T(vi, en), size: tabs.length > 3 ? 13 : 14, color: tab === id ? '#e07a2f' : '#2d4a3e', on: () => { tab = id; Hub.set('tab', id); } }));
  y += 54; const bottom = S.H - 16;
  if (tab === 'camp') {
    const pl = plan(sel);
    S.text(T('Ải ', 'Stage ') + (sel + 1) + ' / ' + STAGES + '  ·  ★ ' + L.total() + '/' + STAGES * 3, rx + col / 2, y + 6, { size: 14, color: '#fff', stroke: 'rgba(0,0,0,.4)' }); y += 20;
    const avail = bottom - y - 66 - 64 - (wide ? 0 : 150);
    y += levelGrid(S, L, rx, y, col, Math.max(80, avail), sel, (i) => { sel = i; Hub.set('sel', i); }, { cols: 6, rows: 5, boss: (i) => i % 6 === 5, color: '#2d6a4f', bossColor: '#e07a2f' }) + 6;
    S.panel(rx, y, col, 54, { r: 14, fill: 'rgba(10,30,20,.85)', blur: 8, oy: 2 });
    S.text(T(th.vi, th.en) + ' · ' + pl.need + T(' đốt', ' segments') + (pl.boss ? T(' · Bão lá', ' · Leaf storm') : ''), rx + col / 2, y + 18, { size: 12.5, color: '#fff', maxW: col - 20 });
    S.text(sel === 3 ? '✦ ' + T('Mới: đốt cứng (2 nhát)', 'New: hard knots (2 chops)') : sel === 8 ? '✦ ' + T('Mới: cành đổi phía (↔)', 'New: flipping branches (↔)') : T('Đốt vàng +10 điểm và thêm thời gian', 'Golden segments: +10 and extra time'), rx + col / 2, y + 38, { size: 11.5, color: sel === 3 || sel === 8 ? '#ffd166' : 'rgba(255,255,255,.7)', maxW: col - 20, weight: 700 });
    y += 64;
    if (!wide) CAR.draw(S, rx, y, col, { acc: '#e07a2f' });
    S.btn({ id: 'axe', x: rx, y: bottom - 54, w: col * 0.27, h: 52, r: 16, label: T('Rìu', 'Axe'), sub: T(AXES[axe][0], AXES[axe][1]), color: '#2d4a3e', size: 14, on: cycleAxe });
    DF.btn(S, rx + col * 0.27 + 8, bottom - 54, col * 0.27, 52);
    S.btn({ id: 'go', x: rx + col * 0.54 + 16, y: bottom - 54, w: col * 0.46 - 16, h: 52, r: 16, label: T('Vào rừng!', 'Into the grove!'), sub: T('Ải ', 'Stage ') + (sel + 1), color: '#e07a2f', def: true, icon: icons.play, on: () => start('camp', sel) });
  } else if (tab === 'endless') {
    S.panel(rx, y, col, 120, { fill: 'rgba(10,30,20,.85)' });
    S.text(T('Chặt không ngừng – thời gian cạn ngày càng', 'Chop forever – the timer drains'), rx + col / 2, y + 24, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('nhanh. Mỗi 50 nhát liền bật Thần tốc ×2.', 'faster. Every 50-chop streak = Frenzy ×2.'), rx + col / 2, y + 44, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('Kỷ lục: ', 'Best: ') + fmt(Hub.best('endless') || 0), rx + col / 2, y + 84, { size: 19, color: '#ffd166' });
    if (!wide) CAR.draw(S, rx, y + 134, col, { acc: '#e07a2f' });
    DF.btn(S, rx, bottom - 54, col * 0.36, 52);
    S.btn({ id: 'go', x: rx + col * 0.36 + 10, y: bottom - 54, w: col * 0.64 - 10, h: 52, r: 16, label: T('Bắt đầu', 'Start'), color: '#e07a2f', def: true, icon: icons.play, on: () => start('endless') });
  } else if (tab === 'net') {
    S.panel(rx, y, col, 150, { fill: 'rgba(10,30,20,.85)' });
    [T('Đua chặt với bạn bè, mỗi người một máy.', 'Race a friend, each on their own device.'), T('Cây tre hai bên giống hệt nhau.', 'Both bamboo stalks are identical.'), T('Trúng cành bị choáng 1 giây.', 'A branch hit stuns you for 1 s.'), T('Ai chặt đủ 120 đốt trước thắng!', 'First to 120 segments wins!')].forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k === 3 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Tạo / vào phòng', 'Create / join room'), color: '#3a7bd5', def: true, icon: icons.play, on: () => NET.open() });
  } else {
    S.panel(rx, y, col, 150, { fill: 'rgba(10,30,20,.85)' });
    const ls = Hub.isTouch ? [T('Hai tiều phu, hai cây tre giống hệt.', 'Two cutters, identical bamboo.'), T('Chạm trái/phải trong nửa của mình.', 'Tap left/right inside your half.'), T('Trúng cành bị choáng 1 giây.', 'A branch hit stuns you for 1 s.'), T('Ai chặt đủ 120 đốt trước thắng!', 'First to 120 segments wins!')] : [T('Hai tiều phu, hai cây tre giống hệt.', 'Two cutters, identical bamboo.'), T('Người 1: A / D · Người 2: ← / →', 'P1: A / D · P2: ← / →'), T('Trúng cành bị choáng 1 giây.', 'A branch hit stuns you for 1 s.'), T('Ai chặt đủ 120 đốt trước thắng!', 'First to 120 segments wins!')];
    ls.forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k === 3 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Đua chặt!', 'Chop race!'), color: '#e07a2f', def: true, icon: icons.play, on: () => start('duel') });
  }
  if (wide) CAR.draw(S, lx, S.H - 152, col, { acc: '#e07a2f' });
}
// ---------- [w25] Online: mỗi người một máy, cùng hạt giống → hai cây tre giống hệt; gửi số đốt đã chặt cho bên kia xem ----------
let netSeed = 1;
const DU = () => G && (G.mode === 'duel' || G.mode === 'net');
const NET = createOnline({
  title: T('Chặt Tre Thần Tốc', 'Bamboo Chop'), kind: 'race', colors: ['#ffb38a', '#8fd0ff'], hud: { pos: 'bottom', off: 4 },
  hint: T('Cây tre hai bên giống hệt. Ai chặt đủ 120 đốt trước thắng.', 'Identical bamboo on both sides. First to 120 segments wins.'),
  oppText: (p) => (p.done ? T('xong!', 'done!') : (p.s | 0) + '/120'),
  judge: (a, b) => { const ta = a && a.t != null ? a.t : Infinity, tb = b && b.t != null ? b.t : Infinity; const w = ta === tb ? ((a.s | 0) === (b.s | 0) ? -1 : (a.s | 0) > (b.s | 0) ? 0 : 1) : ta < tb ? 0 : 1; return { win: w, lines: [(a.s | 0) + ' – ' + (b.s | 0) + T(' đốt', ' segments')] }; },
  onEnter: () => { tab = 'net'; if (scene !== 'menu') toMenu(); },
  onStart: (m) => { netSeed = m.seed; start('net'); },
  onMsg: () => {},
  onBack: () => { if (G && G.mode === 'net' && G.cs[0]) NET.prog({ s: G.cs[0].chops }); },
  onEnd: () => { if (G) G.over = true; },
  onOppGone: () => { if (G) G.over = true; },
  onExit: () => toMenu()
});
// đối thủ chặt xong trước → dừng ván của mình, gửi số đốt hiện có
setInterval(() => { if (G && G.mode === 'net' && !G.over && NET.playing && NET.opp && NET.opp.done) { G.over = true; NET.done({ s: G.cs[0].chops, t: null }); } }, 100);
function netBars() {
  const c = G.cs[0], o = NET.opp || {}, need = G.pl.need, bw = Math.min(300, S.W * 0.5), x = S.W / 2 - bw / 2, y = 26;
  S.rr(x - 6, y - 6, bw + 12, 46, 12, 'rgba(0,0,0,.4)');
  [[T('Bạn', 'You'), c.chops, NET.color(NET.me)], [NET.realName(NET.them), o.s | 0, NET.color(NET.them)]].forEach(([nm, v, col], k) => {
    const yy = y + k * 18; S.rr(x + 62, yy + 2, bw - 62, 10, 5, 'rgba(255,255,255,.18)'); S.rr(x + 62, yy + 2, Math.max(6, (bw - 62) * Math.min(1, v / need)), 10, 5, col);
    S.text(nm, x, yy + 7, { size: 11, align: 'left', color: col, maxW: 58, weight: 800 });
  });
}
function cycleAxe() { const own = AXES.map((a, k) => k).filter((k) => CAR.has(AXES[k][2])); axe = own[(own.indexOf(axe) + 1) % own.length]; Hub.set('axe', axe); if (own.length < 2) Hub.toast(T('Lên cấp 3 để mở rìu mới', 'Reach level 3 for a new axe')); }
// ---------- Điều khiển ----------
S.handlers.down = (x) => { if (scene !== 'play' || !G) return; const ls = lanes(); for (let i = 0; i < ls.length; i++) { const l = ls[i]; if (x >= l.x && x < l.x + l.w) { chop(i, x - l.x < l.w / 2 ? -1 : 1); return; } } };
S.handlers.key = (c) => {
  if (scene !== 'play' || !G) return;
  if (G.mode === 'duel') { if (c === 'KeyA') chop(0, -1); else if (c === 'KeyD') chop(0, 1); else if (c === 'ArrowLeft') chop(1, -1); else if (c === 'ArrowRight') chop(1, 1); return; }
  if (c === 'ArrowLeft' || c === 'KeyA' || c === 'KeyJ') chop(0, -1); else if (c === 'ArrowRight' || c === 'KeyD' || c === 'KeyL') chop(0, 1);
};
S.handlers.pad = (a) => { if (a === 'left') chop(0, -1); else if (a === 'right') chop(0, 1); };
Hub.on('restart', () => { if (NET.active) { if (NET.playing) Hub.toast(T('Đang đua online – không chơi lại giữa chừng được', 'Online race in progress'), 1500); return; } if (G) start(G.mode, G.lv); else if (tab !== 'net') start(tab, sel); });
Hub.onBack(() => { if (scene === 'result') { toMenu(); return true; } });
run(S, update, render);
window.__t = { get scene() { return scene; }, get G() { return G; }, start, chop, toMenu, NET, L, genSeg, newCutter, plan, DF, update };
