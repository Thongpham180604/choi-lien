// Xiếc Tung Hứng – chạm tay trái/phải đúng lúc vật rơi xuống để bắt và tung sang tay kia. Nhiều vật hơn, trứng dễ vỡ, đuốc nóng, bom đừng bắt!
import { Hub, T, stage, run, particles, sfx, tone, noise, shake, hitstop, flash, ease, clamp, lerp, rand, pick, TAU, fmt, star, career, levels, levelGrid, resultCard, icons, shade, difficulty } from './ak.js';
import { Net2P } from './net2p.js';

const S = stage({ base: 420 }), ctx = S.ctx, P = particles(600);
const KIND = {
  ball: { vi: 'Bóng', en: 'Ball', pts: 10 },
  club: { vi: 'Chuỳ', en: 'Club', pts: 12 },
  ring: { vi: 'Vòng', en: 'Ring', pts: 15 },
  egg: { vi: 'Trứng (chỉ bắt Hoàn hảo)', en: 'Egg (perfect catches only)', pts: 20 },
  torch: { vi: 'Đuốc (chỉ bắt Hoàn hảo)', en: 'Torch (perfect catches only)', pts: 25 },
  star: { vi: 'Sao (điểm ×3)', en: 'Star (×3 points)', pts: 30 },
  bomb: { vi: 'Bom – đừng bắt!', en: 'Bomb – don\'t catch!', pts: 0 }
};
const BALLC = ['#ff4d6d', '#ffb703', '#4cc9f0', '#80ed99', '#c77dff', '#ff8fab', '#f4a261'];
// 24 tiết mục: [vật, cần bắt, thời gian bay, bom/phút]
const ACTS = [
  [['ball'], 8, 1.2], [['ball', 'ball'], 14, 1.25], [['ball', 'ball', 'ball'], 20, 1.35], [['ball', 'club', 'ball'], 24, 1.35],
  [['club', 'club', 'club'], 26, 1.35], [['ball', 'ball', 'egg'], 24, 1.4, 0], [['ring', 'ball', 'ring'], 28, 1.3], [['club', 'ball', 'club', 'ball'], 28, 1.55],
  [['ball', 'ball', 'ball'], 30, 1.2, 4], [['egg', 'club', 'egg'], 26, 1.4], [['ball', 'ball', 'ball', 'ball'], 34, 1.45], [['torch', 'club', 'torch'], 28, 1.4],
  [['ring', 'ring', 'ring', 'star'], 34, 1.5, 4], [['club', 'club', 'club', 'club'], 36, 1.5], [['egg', 'ball', 'egg', 'ball'], 34, 1.55, 3], [['ball', 'ball', 'ball', 'ball', 'ball'], 40, 1.7],
  [['torch', 'torch', 'torch'], 30, 1.35, 4], [['star', 'ring', 'club', 'ball', 'egg'], 40, 1.7], [['club', 'club', 'club', 'club', 'club'], 44, 1.75, 4], [['torch', 'egg', 'torch', 'egg'], 36, 1.6, 4],
  [['ball', 'ball', 'ball', 'ball', 'ball', 'ball'], 46, 1.95], [['ring', 'ring', 'ring', 'ring', 'ring'], 46, 1.7, 6], [['torch', 'torch', 'torch', 'torch', 'star'], 44, 1.8, 5], [['ball', 'club', 'ring', 'egg', 'torch', 'star', 'ball'], 56, 2.2, 5]
];
const L = levels(ACTS.length, 'acts'), DF = difficulty();
const OUTFITS = [['#e63946', '#f1faee', 1, 'Đỏ trắng', 'Red & white'], ['#3a86ff', '#ffbe0b', 3, 'Xanh vàng', 'Blue & gold'], ['#2a9d8f', '#e9c46a', 5, 'Ngọc lam', 'Teal'], ['#7b2cbf', '#ff9e00', 8, 'Tím cam', 'Violet'], ['#111', '#ffd60a', 12, 'Đêm vàng', 'Midnight gold']];
const CAR = career({
  missions: [
    { id: 'c', stat: 'catches', n: [30, 60, 100, 160], vi: 'Bắt {n} lần', en: 'Make {n} catches' },
    { id: 'p', stat: 'perfect', n: [15, 30, 50, 80], vi: 'Bắt {n} lần Hoàn hảo', en: '{n} perfect catches' },
    { id: 'k', stat: 'combo', n: [15, 30, 50, 80], vi: 'Chuỗi {n} lần bắt', en: 'Catch streak of {n}' },
    { id: 'b', stat: 'dodge', n: [2, 4, 7, 10], vi: 'Né {n} quả bom', en: 'Dodge {n} bombs' },
    { id: 's', stat: 'score', n: [400, 800, 1500, 2500], vi: 'Đạt {n} điểm trong một lượt', en: 'Score {n} in one run' }
  ],
  unlocks: OUTFITS.slice(1).map((o) => ({ lv: o[2], vi: 'Trang phục ' + o[3], en: o[4] + ' outfit' }))
});
let outfit = Hub.get('outfit', 0); if (!OUTFITS[outfit] || !CAR.has(OUTFITS[outfit][2])) outfit = 0;
let scene = 'menu', tab = Hub.get('tab', 'camp'), sel = Math.min(Hub.get('sel', 0), L.reach()), G = null, res = null, resT = 0;
const crowd = []; for (let i = 0; i < 60; i++) crowd.push({ x: Math.random(), r: rand(0.7, 1.2), p: Math.random() * TAU, row: i % 3 });

// ---------- Mô hình ----------
function newJ(idx) { return { idx, objs: [], hands: [{ dip: 0, last: -9 }, { dip: 0, last: -9 }], lives: 3, combo: 0, best: 0, catches: 0, perfect: 0, score: 0, queue: [], qT: 0.6, bombT: 0, dodge: 0, out: false, shakeT: 0, cheer: 0, mult: 1 }; }
function start(mode, act = 0) {
  CAR.begin(); P.clear();
  // độ khó (w21): thời gian bay ngắn hơn (nhịp nhanh), cửa sổ bắt hẹp hơn, nhiều bom hơn, ít mạng hơn ở Khó/Ác mộng
  const D = mode === 'duel' ? { spd: 1, win: 1, n: 1, life: 0, ramp: 1, sc: 1 } : DF.d;
  G = { mode, act, t: 0, intro: 1.4, over: false, js: [], D, di: mode === 'duel' ? 1 : DF.i };
  const n = mode === 'duel' ? 2 : 1;
  for (let i = 0; i < n; i++) { const j = newJ(i); j.lives = j.lives0 = 3 + D.life; G.js.push(j); }
  if (mode === 'camp') { const a = ACTS[act]; G.need = a[1]; G.tf = a[2] / D.spd; G.bombs = (a[3] || (D.n > 1 && act >= 4 ? 2 : 0)) * D.n; G.js[0].queue = a[0].slice(); }
  else { G.tf = 1.35 / D.spd; G.bombs = D.n > 1 ? 1.5 * D.n : 0; G.js.forEach((j) => { j.queue = ['ball', 'ball', 'ball']; }); G.addAt = 20; }
  if (online && mode === 'duel') { G.online = true; G.js[1].mirror = true; } else if (net.active) net.leave(true);
  scene = 'play'; res = null; S.nav = false; Hub.started(); sfx.whoosh(0.7);
}
function field(i) {
  const n = G ? G.js.length : 1;
  if (n === 1) return { x: 0, y: 0, w: S.W, h: S.H, rot: 0 };
  if (G.online) return S.W >= S.H ? (i ? { x: S.W / 2, y: 0, w: S.W / 2, h: S.H, rot: 0 } : { x: 0, y: 0, w: S.W / 2, h: S.H, rot: 0 }) : (i ? { x: 0, y: 0, w: S.W, h: S.H / 2, rot: 0 } : { x: 0, y: S.H / 2, w: S.W, h: S.H / 2, rot: 0 });
  if (S.W >= S.H) return i ? { x: S.W / 2, y: 0, w: S.W / 2, h: S.H, rot: 0 } : { x: 0, y: 0, w: S.W / 2, h: S.H, rot: 0 };
  return i ? { x: 0, y: 0, w: S.W, h: S.H / 2, rot: Math.PI } : { x: 0, y: S.H / 2, w: S.W, h: S.H / 2, rot: 0 };
}
function geo(f) {
  const hy = f.h - Math.max(70, f.h * 0.2), hw = Math.min(f.w * 0.22, 96), cx = f.w / 2;
  const top = G && G.js.length > 1 ? 40 : 96;
  return { cx, hy, hw, arc: Math.max(80, Math.min(hy - top - 20, 330)), hands: [cx - hw, cx + hw] };
}
function launch(j, f, o, from, tf, sloppy) {
  const g = geo(f), to = 1 - from, x0 = g.hands[from], x1 = g.hands[to];
  const T2 = tf * (sloppy ? rand(0.86, 1.12) : 1), grav = 8 * g.arc / (tf * tf);
  o.x = x0; o.y = g.hy; o.vx = (x1 - x0) / T2 + (sloppy ? rand(-10, 10) : 0); o.vy = -grav * T2 / 2; o.g = grav; o.to = to; o.air = true; o.trail = []; o.spin = (from ? -1 : 1) * rand(5, 8);
}
function spawn(j, f) {
  const kind = j.queue.shift(); const from = j.objs.length % 2;
  const o = { kind, c: BALLC[(j.objs.length + j.idx * 3) % BALLC.length], rot: 0, id: Math.random() };
  launch(j, f, o, from, G.tf, false); j.objs.push(o); j.hands[from].dip = 1; sfx.whoosh(1.2);
}
function tapHand(i, h) {
  if (scene !== 'play' || !G || G.over || G.intro > 0) return;
  const j = G.js[i]; if (!j || j.out) return;
  const f = field(i), g = geo(f);
  // vật sắp tới tay này: thời gian còn lại để chạm độ cao tay
  let best = null, bt = 9;
  for (const o of j.objs) {
    if (!o.air || o.vy <= -40) continue;
    if (o.to !== h && o.kind !== 'bomb') continue;
    if (o.kind === 'bomb' && Math.abs(o.x - g.hands[h]) > g.hw * 0.8) continue;
    const tt = (g.hy - o.y) / Math.max(40, o.vy);
    if (Math.abs(tt) < Math.abs(bt)) { bt = tt; best = o; }
  }
  j.hands[h].dip = 1;
  const win = 0.15 * G.D.win, pwin = 0.055 * Math.sqrt(G.D.win);
  if (!best || Math.abs(bt) > win) { j.combo = 0; P.text(f.x + g.hands[h], f.y + g.hy - 40, T('Hụt!', 'Whiff!'), '#ffb3b3', 16); tone(180, 0.08, 'triangle', 0.12); return; }
  const perfect = Math.abs(bt) <= pwin;
  if (best.kind === 'bomb') return boom(j, best, f);
  if (!perfect && (best.kind === 'egg' || best.kind === 'torch')) return drop(j, best, f, best.kind === 'egg' ? T('Vỡ trứng!', 'Egg cracked!') : T('Bỏng tay!', 'Burnt!'));
  j.catches++; j.combo++; j.best = Math.max(j.best, j.combo); j.cheer = 1;
  if (perfect) { j.perfect++; CAR.add('perfect'); }
  CAR.add('catches'); CAR.max('combo', j.combo);
  if (j.combo >= 100) Hub.unlock('combo100');
  const mult = 1 + Math.floor(j.combo / 10) * 0.5, pts = Math.round(KIND[best.kind].pts * (perfect ? 2 : 1) * mult * (best.kind === 'star' ? 1 : 1));
  j.score += Math.round(pts * G.D.sc); j.mult = mult; if (G.mode !== 'duel') CAR.max('score', j.score);
  const sx = f.rot ? f.x + f.w - g.hands[h] : f.x + g.hands[h], sy = f.rot ? f.y + f.h - g.hy : f.y + g.hy;
  P.burst(sx, sy, perfect ? ['#fff3b0', '#ffd45c', '#fff'] : ['#bfe3ff', '#fff'], perfect ? 12 : 6, perfect ? 200 : 120, { g: 200, life: 0.4, r: 2.4 });
  if (perfect) P.ring(sx, sy, '#ffe9a0', 34, 0.3, 4);
  P.text(sx, sy + (f.rot ? 46 : -46), (perfect ? T('Hoàn hảo', 'Perfect') : T('Tốt', 'Good')) + ' +' + pts, perfect ? '#ffe68a' : '#cfe8ff', perfect ? 17 : 14, { vy: f.rot ? 50 : -50 });
  if (perfect) sfx.good(Math.min(12, j.combo % 13)); else sfx.pop(0.9);
  Hub.vibrate(perfect ? 10 : 6);
  const fromH = 1 - best.to; void fromH;
  launch(j, f, best, best.to, G.tf, !perfect);
  // tiến độ
  if (G.mode === 'camp' && j.catches >= G.need) return win();
  if (G.mode !== 'camp' && j.catches >= G.addAt && j.objs.length < 7) { G.addAt += Math.round((20 + j.objs.length * 4) / G.D.ramp); addObj(); }
  // online: vật mới thêm theo số lần bắt của chính mình
}
function addObj() {
  const pool = ['ball', 'club', 'ring', 'ball', 'egg', 'torch', 'star'];
  G.js.forEach((j) => { if (!j.out && !j.mirror) j.queue.push(pick(pool.slice(0, Math.min(pool.length, 2 + j.objs.length)))); });
  G.tf = Math.min(2.1 / G.D.spd, G.tf + 0.15 / G.D.spd); G.bombs = Math.min(6 * G.D.n, G.bombs + 1.5 * G.D.n);
  P.text(S.W / 2, S.H * 0.3, T('Thêm một vật!', 'One more!'), '#ffd45c', 24); sfx.coin();
}
function drop(j, o, f, msg) {
  j.objs = j.objs.filter((x) => x !== o); j.combo = 0; j.lives--; j.shakeT = 0.4;
  const g = geo(f), sx = f.rot ? f.x + f.w - o.x : f.x + o.x, sy = f.rot ? f.y + f.h - Math.min(o.y, f.h - 30) : f.y + Math.min(o.y, f.h - 30);
  P.burst(sx, sy, o.kind === 'egg' ? ['#fff', '#ffd23f', '#ffe9a0'] : o.kind === 'torch' ? ['#ff7a1a', '#ffd45c', '#555'] : [o.c, '#fff'], 14, 180, { g: 500, life: 0.6 });
  P.text(sx, sy - 40 * (f.rot ? -1 : 1), msg || T('Rơi rồi!', 'Dropped!'), '#ff8a8a', 18);
  sfx.bad(); shake(S, 0.35); Hub.vibrate([20, 40, 20]); void g;
  // vật rơi được ném lại sau một nhịp (nếu còn mạng)
  if (j.lives > 0) j.queue.push(o.kind); else { j.out = true; checkEnd(); }
}
function boom(j, o, f) {
  j.objs = j.objs.filter((x) => x !== o); j.combo = 0; j.lives--; j.shakeT = 0.6;
  const sx = f.rot ? f.x + f.w - o.x : f.x + o.x, sy = f.rot ? f.y + f.h - o.y : f.y + o.y;
  P.burst(sx, sy, ['#ff7a1a', '#ffd45c', '#444', '#fff'], 30, 320, { g: 200, life: 0.7, r: 4 }); P.ring(sx, sy, '#ffb34a', 90, 0.45, 8);
  sfx.boom(); shake(S, 0.8); flash(S, '#ffb34a', 0.5); Hub.vibrate([40, 40, 60]);
  P.text(sx, sy - 50, T('BÙM!', 'BOOM!'), '#ffb34a', 30);
  if (j.lives <= 0) { j.out = true; checkEnd(); }
}
function checkEnd() {
  if (G.online) { if (G.js[0].out && !G.sentOut) { G.sentOut = true; if (net.host) net.over({ w: 1 }); else net.send({ k: 'out' }); } return; }
  if (G.mode === 'duel') { const alive = G.js.filter((j) => !j.out); if (alive.length <= 1) finish(alive[0] ? alive[0].idx : -1); }
  else finish();
}
function win() { finish(0, true); }
function finish(w, won) {
  if (G.over) return; G.over = true;
  const j = G.js[0];
  const g0 = G;
  setTimeout(() => {
    if (G !== g0) return;
    if (G.mode === 'camp') {
      const stars = won ? clamp(3 - (j.lives0 - j.lives), 1, 3) : 0, cl = CAR.end(j.score / 8 * G.D.xp);
      if (won) { L.set(G.act, stars, j.score, G.di); Hub.unlock('first'); const a = ACTS[G.act]; if (a[0].length >= 3) Hub.unlock('three'); if (a[0].length >= 5) Hub.unlock('five'); if (a[0].includes('egg') && stars === 3) Hub.unlock('eggs'); if (L.get(ACTS.length - 1) > 0) Hub.unlock('allacts'); Hub.saveScore(L.total(), { mode: 'camp' }); }
      res = { won, stars, title: won ? T('Tràng pháo tay!', 'Standing ovation!') : T('Màn diễn hỏng', 'Show flopped'), sub: T('Tiết mục ', 'Act ') + (G.act + 1) + ' · ' + j.catches + '/' + G.need + T(' lần bắt', ' catches'), score: fmt(j.score), lines: [DF.line(G.di), T('Hoàn hảo: ', 'Perfect: ') + j.perfect + ' · ' + T('Chuỗi dài nhất: ', 'Best streak: ') + j.best].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#3b3852', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Lại', 'Retry'), color: '#4361ee', icon: icons.retry, def: !won || G.act >= ACTS.length - 1, on: () => start('camp', G.act) }];
      if (won && G.act < ACTS.length - 1) res.buttons.push({ id: 'r-next', label: T('Tiếp', 'Next'), color: '#e63946', icon: icons.next, def: true, on: () => { sel = G.act + 1; Hub.set('sel', sel); start('camp', sel); } });
    } else if (G.mode === 'endless') {
      const prev = Hub.best('endless') || 0, rec = j.score > prev, cl = CAR.end(j.score / 8 * G.D.xp);
      Hub.saveScore(j.score, { mode: 'endless' }); if (j.catches >= 200) Hub.unlock('endless200');
      res = { won: rec, title: rec ? T('Kỷ lục mới!', 'New record!') : T('Hạ màn', 'Curtain call'), sub: T('Kỷ lục: ', 'Best: ') + fmt(Math.max(prev, j.score)), score: fmt(j.score), lines: [DF.line(G.di), T('Lần bắt: ', 'Catches: ') + j.catches + ' · ' + T('Vật nhiều nhất: ', 'Max objects: ') + j.objs.length, T('Chuỗi dài nhất: ', 'Best streak: ') + j.best].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#3b3852', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Chơi lại', 'Play again'), color: '#e63946', icon: icons.retry, def: true, on: () => start('endless') }];
    } else {
      Hub.unlock('duel');
      const a = G.js[0], b = G.js[1];
      res = { won: true, title: w < 0 ? T('Hoà!', 'Draw!') : T('Nghệ sĩ ' + (w + 1) + ' thắng!', 'Artist ' + (w + 1) + ' wins!'), sub: T('Ai làm rơi 3 lần trước thì thua', 'Three drops and you\'re out'), score: a.catches + ' – ' + b.catches, lines: [T('Lần bắt mỗi người', 'Catches each')] };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#3b3852', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#e63946', icon: icons.retry, def: true, on: () => start('duel') }];
    }
    resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (res.won ? sfx.win : sfx.lose)();
  }, 700);
}
function toMenu() { if (net.active) net.leave(true); online = null; scene = 'menu'; G = null; S.nav = true; S.focusId = null; }

// ---------- Cập nhật ----------
function update(dt) {
  P.update(dt);
  if (scene === 'result') resT += dt;
  if (scene !== 'play' || !G) return;
  if (G.online && net.hold && !G.over) return;
  if (G.intro > 0) { G.intro -= dt; return; }
  G.t += dt;
  if (G.online && !G.over) net.push(packJ(G.js[0], geo(field(0))));
  G.js.forEach((j, i) => {
    const f = field(i), g = geo(f);
    if (j.mirror) { mirrorStep(j, g, f, dt); return; }
    j.hands.forEach((h) => { h.dip = Math.max(0, h.dip - dt * 5); });
    j.cheer = Math.max(0, j.cheer - dt * 2); j.shakeT = Math.max(0, j.shakeT - dt);
    if (j.out || G.over) return;
    if (j.queue.length) { j.qT -= dt; if (j.qT <= 0) { spawn(j, f); j.qT = G.tf / Math.max(2, j.objs.length + j.queue.length) * 1.0 + 0.15; } }
    // bom do chú hề ném vào
    if (G.bombs > 0) { j.bombT += dt; if (j.bombT > 60 / G.bombs) { j.bombT = rand(-2, 0); const side = Math.random() < 0.5 ? 0 : 1, b = { kind: 'bomb', rot: 0, id: Math.random(), air: true, trail: [], spin: 4, to: side, c: '#222' }; const tx = g.hands[side]; b.x = side ? f.w + 20 : -20; b.y = g.hy - g.arc * 0.9; const T2 = 1.1, gr = 900; b.g = gr; b.vx = (tx - b.x) / T2; b.vy = (g.hy - b.y - 0.5 * gr * T2 * T2) / T2; j.objs.push(b); tone(1400, 0.3, 'triangle', 0.08, 700); } }
    for (const o of j.objs) {
      o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.spin * dt;
      o.trail.push([o.x, o.y]); if (o.trail.length > 6) o.trail.shift();
      if (o.kind === 'torch' && Math.random() < 0.5) { const sx = f.rot ? f.x + f.w - o.x : f.x + o.x, sy = f.rot ? f.y + f.h - o.y : f.y + o.y; P.add({ x: sx, y: sy, vx: rand(-20, 20), vy: f.rot ? 40 : -40, life: 0.35, r: rand(2, 4), c: pick(['#ffd45c', '#ff7a1a']), drag: 1 }); }
      if (o.kind === 'bomb' && Math.random() < 0.4) { const sx = f.rot ? f.x + f.w - o.x : f.x + o.x, sy = f.rot ? f.y + f.h - o.y : f.y + o.y; P.add({ x: sx + rand(-4, 4), y: sy - 12 * (f.rot ? -1 : 1), vx: rand(-60, 60), vy: rand(-80, 0), life: 0.25, r: 1.6, c: '#fff3b0', g: 200 }); }
    }
    if (G.autoplay) window.__t.auto();
    // vật rơi qua tay → rớt sàn
    for (const o of j.objs.slice()) {
      if (o.y > g.hy + 34 && o.vy > 0) {
        if (o.kind === 'bomb') { j.objs = j.objs.filter((x) => x !== o); j.dodge++; CAR.add('dodge'); P.text(f.rot ? f.x + f.w - o.x : f.x + o.x, f.rot ? f.y + 40 : f.y + f.h - 40, T('Né đẹp!', 'Dodged!'), '#9fffcf', 15); noise(0.25, 0.2, { f: 400, type: 'lowpass' }); continue; }
        drop(j, o, f);
        if (G.over) return;
      }
    }
  });
}

// ---------- Vẽ ----------
function tent(w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2b0d1f'); g.addColorStop(1, '#14061a'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // sọc lều
  const n = Math.ceil(w / 60) + 1;
  for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? 'rgba(220,40,60,.35)' : 'rgba(255,240,220,.1)'; ctx.beginPath(); ctx.moveTo(w / 2, -40); ctx.lineTo(i * 60 - 30, h * 0.75); ctx.lineTo(i * 60 + 30, h * 0.75); ctx.fill(); }
  // dây cờ
  for (let r = 0; r < 2; r++) { const yy = 30 + r * 46; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, yy); ctx.quadraticCurveTo(w / 2, yy + 30, w, yy); ctx.stroke(); for (let x = 12; x < w; x += 28) { const t = x / w, yy2 = yy + 60 * t * (1 - t); ctx.fillStyle = BALLC[(x / 28 + r * 3 | 0) % BALLC.length]; ctx.beginPath(); ctx.moveTo(x - 7, yy2); ctx.lineTo(x + 7, yy2); ctx.lineTo(x, yy2 + 13); ctx.fill(); } }
  // đèn chiếu
  const sp = ctx.createRadialGradient(w / 2, h * 0.78, 10, w / 2, h * 0.7, Math.max(w, h) * 0.55); sp.addColorStop(0, 'rgba(255,240,200,.35)'); sp.addColorStop(0.6, 'rgba(255,240,200,.08)'); sp.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = sp; ctx.beginPath(); ctx.moveTo(w / 2 - 30, -10); ctx.lineTo(w / 2 + 30, -10); ctx.lineTo(w / 2 + w * 0.45, h); ctx.lineTo(w / 2 - w * 0.45, h); ctx.fill();
  // sân khấu
  const st = h * 0.82; const fg = ctx.createLinearGradient(0, st, 0, h); fg.addColorStop(0, '#8a4b2a'); fg.addColorStop(1, '#4a2414'); ctx.fillStyle = fg; ctx.fillRect(0, st, w, h - st);
  ctx.fillStyle = 'rgba(255,255,255,.08)'; for (let x = 0; x < w; x += 46) ctx.fillRect(x, st, 2, h - st);
  ctx.fillStyle = '#d4a017'; ctx.fillRect(0, st, w, 4);
  ctx.fillStyle = 'rgba(255,240,200,.18)'; ctx.beginPath(); ctx.ellipse(w / 2, st + 16, w * 0.3, 14, 0, 0, TAU); ctx.fill();
  // khán giả
  for (const c of crowd) { const x = c.x * w, y = h - 8 - c.row * 9 + Math.sin(S.t * 6 + c.p) * (G && G.js[0] && G.js[0].cheer > 0 ? 4 : 0.6); ctx.fillStyle = c.row === 0 ? '#120612' : c.row === 1 ? '#1d0b1d' : '#2a122a'; ctx.beginPath(); ctx.arc(x, y - 12 * c.r, 9 * c.r, 0, TAU); ctx.fill(); ctx.fillRect(x - 11 * c.r, y - 6 * c.r, 22 * c.r, 20); }
}
function juggler(j, g) {
  const of = OUTFITS[outfit], cx = g.cx, hy = g.hy, sh = j.shakeT > 0 ? Math.sin(S.t * 50) * 4 * j.shakeT : 0;
  ctx.save(); ctx.translate(cx + sh, hy);
  const bob = Math.sin(S.t * 4) * 1.5;
  // chân
  ctx.fillStyle = '#2b2d42'; ctx.beginPath(); ctx.roundRect(-20, 40, 15, 46, 6); ctx.roundRect(5, 40, 15, 46, 6); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(-14, 86, 14, 6, 0, 0, TAU); ctx.ellipse(14, 86, 14, 6, 0, 0, TAU); ctx.fill();
  // thân áo sọc
  ctx.save(); ctx.beginPath(); ctx.roundRect(-30, -24 + bob, 60, 70, 22); ctx.clip();
  ctx.fillStyle = of[0]; ctx.fillRect(-30, -24 + bob, 60, 70); ctx.fillStyle = of[1]; for (let k = -30; k < 30; k += 14) ctx.fillRect(k, -24 + bob, 7, 70);
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(-30, 30 + bob, 60, 6);
  // cổ áo xếp
  ctx.fillStyle = '#fff'; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(k * 9, -24 + bob, 7, 0, TAU); ctx.fill(); }
  // tay
  const shY = -14 + bob;
  j.hands.forEach((h, k) => {
    const hx = g.hands[k] - cx, yy = h.dip * 12, sx = k ? 26 : -26;
    ctx.strokeStyle = of[0]; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, shY); ctx.quadraticCurveTo(sx + (hx - sx) * 0.4, shY + 34, hx, yy); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, yy, 10, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 2; ctx.stroke();
  });
  // đầu
  const hdY = -52 + bob;
  ctx.fillStyle = '#ffd6b0'; ctx.beginPath(); ctx.arc(0, hdY, 24, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff6b6b'; ctx.beginPath(); ctx.arc(0, hdY + 3, 6, 0, TAU); ctx.fill();
  // mắt nhìn theo vật cao nhất
  let look = 0; const hi = j.objs.reduce((a, o) => (!a || o.y < a.y ? o : a), null); if (hi) look = clamp((hi.x - cx) / 120, -1, 1) * 3;
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-9 + look, hdY - 7, 3.4, 0, TAU); ctx.arc(9 + look, hdY - 7, 3.4, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#a33'; ctx.lineWidth = 2.5; ctx.beginPath(); if (j.shakeT > 0) ctx.arc(0, hdY + 16, 6, Math.PI * 1.15, Math.PI * 1.85); else ctx.arc(0, hdY + 9, 8, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,120,120,.4)'; ctx.beginPath(); ctx.arc(-15, hdY + 4, 5, 0, TAU); ctx.arc(15, hdY + 4, 5, 0, TAU); ctx.fill();
  // mũ chóp
  ctx.fillStyle = '#1b1b2f'; ctx.beginPath(); ctx.ellipse(0, hdY - 20, 28, 7, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.roundRect(-16, hdY - 50, 32, 32, 4); ctx.fill();
  ctx.fillStyle = of[0]; ctx.fillRect(-16, hdY - 28, 32, 7);
  ctx.restore();
}
function obj(o) {
  // vệt
  for (let k = 0; k < o.trail.length - 1; k++) { const [x, y] = o.trail[k]; ctx.globalAlpha = (k / o.trail.length) * 0.25; ctx.fillStyle = o.kind === 'torch' ? '#ff9a2a' : o.c || '#fff'; ctx.beginPath(); ctx.arc(x, y, 9 * k / o.trail.length, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(o.x, o.y);
  if (o.kind === 'ball') { const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, 15); g.addColorStop(0, shade(o.c, 0.5)); g.addColorStop(1, o.c); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); ctx.rotate(o.rot); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 9, -0.6, 0.6); ctx.stroke(); }
  else if (o.kind === 'club') { ctx.rotate(o.rot); ctx.fillStyle = '#f8f9fa'; ctx.beginPath(); ctx.ellipse(0, -8, 9, 15, 0, 0, TAU); ctx.fill(); ctx.fillStyle = o.c; ctx.fillRect(-9, -10, 18, 5); ctx.fillStyle = '#e9ecef'; ctx.beginPath(); ctx.roundRect(-3.5, 4, 7, 20, 3); ctx.fill(); ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(0, 25, 5, 0, TAU); ctx.fill(); }
  else if (o.kind === 'ring') { ctx.rotate(o.rot * 0.3); ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(o.rot))); ctx.strokeStyle = o.c; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 16, -2.4, -1.2); ctx.stroke(); }
  else if (o.kind === 'egg') { ctx.rotate(Math.sin(o.rot) * 0.4); const g = ctx.createRadialGradient(-4, -6, 2, 0, 0, 18); g.addColorStop(0, '#fff'); g.addColorStop(1, '#f1e3c8'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 11, 15, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#c9a77a'; [[-3, -4], [4, 3], [-2, 6]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, TAU); ctx.fill(); }); }
  else if (o.kind === 'torch') { ctx.rotate(o.rot); ctx.fillStyle = '#8d5a2b'; ctx.beginPath(); ctx.roundRect(-3.5, -4, 7, 28, 3); ctx.fill(); ctx.fillStyle = '#555'; ctx.fillRect(-5, -8, 10, 7); ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.arc(0, -14, 9 + Math.sin(S.t * 30) * 1.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd45c'; ctx.beginPath(); ctx.arc(0, -14, 5, 0, TAU); ctx.fill(); }
  else if (o.kind === 'star') { ctx.rotate(o.rot * 0.5); ctx.shadowColor = '#ffd45c'; ctx.shadowBlur = 14; star(ctx, 0, 0, 16, '#ffd45c', '#b9790d'); ctx.shadowBlur = 0; }
  else if (o.kind === 'bomb') { const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, 16); g.addColorStop(0, '#666'); g.addColorStop(1, '#111'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill(); ctx.fillStyle = '#444'; ctx.fillRect(-5, -19, 10, 6); ctx.strokeStyle = '#c9a77a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -19); ctx.quadraticCurveTo(6, -26, 3, -30); ctx.stroke(); ctx.fillStyle = '#ff5a3a'; ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, 1); }
  ctx.restore();
}
function drawField(i) {
  const f = field(i), j = G.js[i], g = geo(f);
  ctx.save(); ctx.translate(f.x, f.y); if (f.rot) { ctx.translate(f.w, f.h); ctx.rotate(f.rot); }
  ctx.beginPath(); ctx.rect(0, 0, f.w, f.h); ctx.clip();
  tent(f.w, f.h);
  ctx.translate(S.fx.sx, S.fx.sy);
  // vòng bắt dưới mỗi tay
  j.hands.forEach((h, k) => { const inc = j.objs.some((o) => o.to === k && o.vy > 0 && o.kind !== 'bomb' && Math.abs((g.hy - o.y) / Math.max(40, o.vy)) < 0.15); ctx.strokeStyle = inc ? 'rgba(255,230,140,.9)' : 'rgba(255,255,255,.18)'; ctx.lineWidth = inc ? 3 : 2; ctx.setLineDash(inc ? [] : [5, 6]); ctx.beginPath(); ctx.arc(g.hands[k], g.hy + h.dip * 12, 24, 0, TAU); ctx.stroke(); ctx.setLineDash([]); });
  juggler(j, g);
  for (const o of j.objs) obj(o);
  // HUD
  const top = G.js.length > 1 ? 10 : 12;
  for (let k = 0; k < (j.lives0 || 3); k++) heart(f.w - 22 - k * 24, top + 16, 8, k < j.lives);
  if (G.mode === 'camp') {
    const bw = Math.min(220, f.w * 0.42), bx = f.w / 2 - bw / 2;
    S.rr(bx, top + 10, bw, 12, 6, 'rgba(255,255,255,.14)'); S.rr(bx, top + 10, Math.max(10, bw * Math.min(1, j.catches / G.need)), 12, 6, '#ffd45c');
    S.text(j.catches + ' / ' + G.need, f.w / 2, top + 38, { size: 13, color: 'rgba(255,255,255,.85)' });
  }
  S.text(fmt(j.score), G.js.length > 1 ? 16 : 66, top + 18, { size: 22, align: 'left', color: '#fff', stroke: 'rgba(0,0,0,.5)' });
  if (j.combo >= 5) S.text(T('Chuỗi ', 'Streak ') + j.combo + (j.mult > 1 ? ' · ×' + j.mult : ''), G.js.length > 1 ? 16 : 66, top + 44, { size: 13, align: 'left', color: '#ffd45c' });
  if (G.js.length > 1) S.text(G.online ? (i ? net.peerName : net.myName + ' (' + T('bạn', 'you') + ')') : T('Nghệ sĩ ', 'Artist ') + (i + 1), f.w / 2, top + 18, { size: 14, color: i ? '#8fd0ff' : '#ffb38a', maxW: f.w - 200 });
  if (j.out) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, f.w, f.h); S.text(T('Bị loại', 'Out'), f.w / 2, f.h / 2, { size: 30, color: '#ff8a8a' }); }
  // gợi ý điều khiển lúc đầu
  if (G.t < 4 && G.intro <= 0 && G.mode !== 'endless' && !j.mirror) { ctx.globalAlpha = clamp(4 - G.t, 0, 1) * 0.8; S.text(Hub.isTouch ? T('◀ chạm trái', '◀ tap left') : 'A / ←', f.w * 0.2, g.hy + 50, { size: 13, color: '#fff' }); S.text(Hub.isTouch ? T('chạm phải ▶', 'tap right ▶') : 'D / →', f.w * 0.8, g.hy + 50, { size: 13, color: '#fff' }); ctx.globalAlpha = 1; }
  ctx.restore();
}
function heart(x, y, r, on) { ctx.fillStyle = on ? '#ff4a6a' : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r); ctx.fill(); }

function logo(cx, y, sz) {
  const t = T('XIẾC', 'CIRCUS'), t2 = T('TUNG HỨNG', 'JUGGLE');
  for (let k = 0; k < 3; k++) { const a = S.t * 2.4 + k * TAU / 3, sn = Math.sin(a); if (sn < 0) obj({ kind: 'ball', x: cx + Math.cos(a) * sz * 3.3, y: y + sz * 0.4 + sn * sz * 0.9, c: BALLC[k], rot: a, trail: [] }); }
  ctx.save(); ctx.translate(cx, y); ctx.rotate(Math.sin(S.t * 1.5) * 0.02);
  S.text(t, 0, 0, { size: sz, color: '#ffd45c', stroke: '#5a0a1a', sw: sz * 0.22, weight: 900 });
  S.text(t2, 0, sz * 0.85, { size: sz * 0.62, color: '#fff', stroke: '#e63946', sw: sz * 0.16, weight: 900 });
  ctx.restore();
  for (let k = 0; k < 3; k++) { const a = S.t * 2.4 + k * TAU / 3, sn = Math.sin(a); if (sn >= 0) obj({ kind: 'ball', x: cx + Math.cos(a) * sz * 3.3, y: y + sz * 0.4 + sn * sz * 0.9, c: BALLC[k], rot: a, trail: [] }); }
}
function menu() {
  tent(S.W, S.H);
  const wide = S.W > S.H * 1.15, col = wide ? Math.min(380, S.W * 0.46) : Math.min(400, S.W - 24);
  const lx = wide ? S.W * 0.27 - col / 2 + 10 : S.W / 2 - col / 2, rx = wide ? S.W * 0.73 - col / 2 - 10 : lx;
  logo(wide ? S.W * 0.27 : S.W / 2, wide ? 70 : 64, wide ? 46 : 40);
  if (wide) { const demo = newJ(0); juggler(demo, { cx: S.W * 0.27, hy: S.H * 0.52, hw: 70, hands: [S.W * 0.27 - 70, S.W * 0.27 + 70] }); }
  let y = wide ? 26 : 136;
  const tabs = [['camp', 'Tiết mục', 'Acts'], ['endless', 'Vô tận', 'Endless'], ['duel', '2 người', '2 players']], tw = (col - 12) / 3;
  tabs.forEach(([id, vi, en], k) => S.btn({ id: 't-' + id, x: rx + k * (tw + 6), y, w: tw, h: 40, r: 12, label: T(vi, en), size: 14, color: tab === id ? '#e63946' : '#3a1f33', on: () => { tab = id; Hub.set('tab', id); } }));
  y += 54;
  const bottom = S.H - 16;
  if (tab === 'camp') {
    const a = ACTS[sel];
    S.text(T('Tiết mục ', 'Act ') + (sel + 1) + ' / ' + ACTS.length + '  ·  ★ ' + L.total() + '/' + ACTS.length * 3, rx + col / 2, y + 6, { size: 14, color: '#ffe3b0' });
    y += 20;
    const avail = bottom - y - 66 - 76 - (wide ? 0 : 150);
    y += levelGrid(S, L, rx, y, col, Math.max(80, avail), sel, (i) => { sel = i; Hub.set('sel', i); }, { cols: 6, rows: 4, boss: (i) => i % 6 === 5, color: '#7a1f3d', bossColor: '#b8860b' }) + 6;
    // xem trước tiết mục
    S.panel(rx, y, col, 66, { r: 14, fill: 'rgba(20,8,20,.75)', blur: 8, oy: 2 });
    const kinds = a[0], cw = Math.min(46, (col - 24) / kinds.length);
    kinds.forEach((k, m) => obj({ kind: k, x: rx + 14 + cw * m + cw / 2, y: y + 24, c: BALLC[m % BALLC.length], rot: S.t * 2 + m, trail: [] }));
    const uniq = [...new Set(kinds.concat(a[3] ? ['bomb'] : []))].filter((k) => k !== 'ball');
    S.text(a[1] + T(' lần bắt', ' catches') + (uniq.length ? ' · ' + uniq.map((k) => T(KIND[k].vi, KIND[k].en).split(' (')[0]).join(', ') : ''), rx + col / 2, y + 52, { size: 11.5, color: '#ffe3b0', maxW: col - 20, weight: 700 });
    y += 76;
    if (!wide) CAR.draw(S, rx, y, col, { acc: '#e63946' });
    DF.btn(S, rx + col * 0.28 + 6, bottom - 54, col * 0.26, 52);
    S.btn({ id: 'outfit', x: rx, y: bottom - 54, w: col * 0.28, h: 52, r: 16, label: T('Trang phục', 'Outfit'), sub: T(OUTFITS[outfit][3], OUTFITS[outfit][4]), color: OUTFITS[outfit][0] === '#111' ? '#333' : shade(OUTFITS[outfit][0], -0.2), size: 13, on: cycleOutfit });
    S.btn({ id: 'go', x: rx + col * 0.54 + 12, y: bottom - 54, w: col * 0.46 - 12, h: 52, r: 16, label: T('Biểu diễn!', 'Perform!'), sub: T('Tiết mục ', 'Act ') + (sel + 1), color: '#e63946', def: true, icon: icons.play, on: () => start('camp', sel) });
  } else if (tab === 'endless') {
    S.panel(rx, y, col, 120, { fill: 'rgba(20,8,20,.75)' });
    S.text(T('Bắt đầu với 3 bóng, cứ mỗi 20 lần bắt', 'Start with 3 balls – every 20 catches'), rx + col / 2, y + 24, { size: 12.5, color: '#ffe3b0', maxW: col - 20, weight: 700 });
    S.text(T('thêm một vật mới (tối đa 7) và thêm bom.', 'a new object joins (up to 7) plus bombs.'), rx + col / 2, y + 44, { size: 12.5, color: '#ffe3b0', maxW: col - 20, weight: 700 });
    S.text(T('Kỷ lục: ', 'Best: ') + fmt(Hub.best('endless') || 0), rx + col / 2, y + 84, { size: 19, color: '#ffd45c' });
    if (!wide) CAR.draw(S, rx, y + 134, col, { acc: '#e63946' });
    DF.btn(S, rx, bottom - 54, col * 0.36, 52);
    S.btn({ id: 'go', x: rx + col * 0.36 + 10, y: bottom - 54, w: col * 0.64 - 10, h: 52, r: 16, label: T('Lên sân khấu!', 'Showtime!'), color: '#e63946', def: true, icon: icons.play, on: () => start('endless') });
  } else {
    S.panel(rx, y, col, 150, { fill: 'rgba(20,8,20,.75)' });
    const ls = Hub.isTouch ? [T('Mỗi người một nửa màn hình,', 'Each player gets half the screen,'), T('chạm bên trái / phải nửa của mình', 'tap the left / right side of your half'), T('để bắt bằng tay trái / phải.', 'to catch with that hand.'), T('Rơi 3 lần là bị loại!', 'Three drops and you\'re out!')]
      : [T('Nghệ sĩ 1: A / D', 'Artist 1: A / D'), T('Nghệ sĩ 2: ← / →', 'Artist 2: ← / →'), T('Vật mới được thêm dần cho cả hai', 'New objects join for both'), T('Rơi 3 lần là bị loại!', 'Three drops and you\'re out!')];
    ls.forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k === 3 ? '#ffd45c' : '#ffe3b0', maxW: col - 20, weight: 700 }));
    const nOk = Hub.net && Hub.net.supported, bw = nOk ? (col - 10) / 2 : col;
    S.btn({ id: 'go', x: rx, y: bottom - 54, w: bw, h: 52, r: 16, label: T('So tài!', 'Juggle-off!'), sub: nOk ? T('cùng máy', 'one device') : undefined, color: '#e63946', def: true, icon: icons.play, on: () => start('duel') });
    if (nOk) S.btn({ id: 'online', x: rx + bw + 10, y: bottom - 54, w: bw, h: 52, r: 16, label: '🌐 Online', sub: T('mỗi người một máy', 'one device each'), color: '#2b8f86', on: () => net.open() });
  }
  if (wide) CAR.draw(S, lx, S.H - 152, col, { acc: '#e63946' });
}
function cycleOutfit() { const own = OUTFITS.map((o, k) => k).filter((k) => CAR.has(OUTFITS[k][2])); outfit = own[(own.indexOf(outfit) + 1) % own.length]; Hub.set('outfit', outfit); if (own.length < 2) Hub.toast(T('Lên cấp 3 để mở trang phục mới', 'Reach level 3 for a new outfit')); }

function render() {
  if (scene === 'menu') return menu();
  if (!G) return;
  G.js.forEach((j, i) => drawField(i));
  if (G.js.length > 1) { ctx.fillStyle = '#000'; if (S.W >= S.H) ctx.fillRect(S.W / 2 - 2, 0, 4, S.H); else ctx.fillRect(0, S.H / 2 - 2, S.W, 4); }
  P.draw(ctx);
  if (G.online && net.hold && !G.over) S.text(T('Đang chờ…', 'Waiting…'), S.W / 2, S.H * 0.5, { size: 26, color: '#fff', stroke: '#5a0a1a' });
  if (scene === 'play' && !G.over) { const hb = G.js.length > 1 ? { x: S.W / 2 - 20, y: S.W >= S.H ? S.H - 50 : S.H / 2 - 20 } : { x: 12, y: 12 }; S.btn({ id: 'home', x: hb.x, y: hb.y, w: 40, h: 40, r: 12, color: '#3a1f33', icon: icons.home, focus: false, on: toMenu }); }
  if (G.intro > 0) { const k = clamp(G.intro / 1.4, 0, 1); S.text(G.mode === 'camp' ? T('Tiết mục ', 'Act ') + (G.act + 1) : T('Sẵn sàng!', 'Ready!'), S.W / 2, S.H * 0.38, { size: 40 + (1 - k) * 8, color: '#ffd45c', stroke: '#5a0a1a' }); }
  if (scene === 'result' && res) resultCard(S, res, resT);
}
// ---------- Điều khiển ----------
function tapAt(x, y) {
  if (scene !== 'play' || !G) return;
  if (G.online) { const f = field(0); let lx = x - f.x; if (y < f.y || y > f.y + f.h) lx = x * f.w / S.W; tapHand(0, lx < f.w / 2 ? 0 : 1); return; }
  for (let i = 0; i < G.js.length; i++) { const f = field(i); if (x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h) { let lx = x - f.x; if (f.rot) lx = f.w - lx; tapHand(i, lx < f.w / 2 ? 0 : 1); return; } }
}
S.handlers.down = (x, y) => tapAt(x, y);
S.handlers.key = (c) => {
  if (scene !== 'play' || !G) return;
  if (G.mode === 'duel' && !G.online) { if (c === 'KeyA') tapHand(0, 0); else if (c === 'KeyD') tapHand(0, 1); else if (c === 'ArrowLeft' || c === 'KeyJ') tapHand(1, 0); else if (c === 'ArrowRight' || c === 'KeyL') tapHand(1, 1); return; }
  if (['KeyA', 'ArrowLeft', 'KeyF', 'KeyZ'].includes(c)) tapHand(0, 0); else if (['KeyD', 'ArrowRight', 'KeyJ', 'KeyX', 'KeyM'].includes(c)) tapHand(0, 1);
};
S.handlers.pad = (a) => { if (scene !== 'play' || !G) return; if (a === 'left') tapHand(0, 0); else if (a === 'right' || a === 'a') tapHand(0, 1); else if (a === 'b') tapHand(0, 0); };
Hub.on('restart', () => { if (net.again()) return; if (G && G.online) { toMenu(); return; } G ? start(G.mode, G.act) : start(tab, sel); });
Hub.onBack(() => { if (scene === 'result' || (scene === 'play' && G && G.over)) { toMenu(); return true; } });
run(S, update, render);

// ---------- 🌐 So tài online: mỗi bên tự tung hứng trên máy mình (không trễ), gửi vị trí vật ~20 lần/giây (toạ độ chuẩn hoá theo tay/độ cao
// nên máy khác cỡ màn vẫn đúng); bên kia vẽ nghệ sĩ của đối thủ, vật bay tiếp theo quỹ đạo giữa hai lần nhận. Ai bị loại trước thua.
let online = null;
const r3 = (v) => Math.round(v * 1000) / 1000;
function packJ(j, g) {
  return { o: j.objs.map((o) => [o.kind, o.c, r3((o.x - g.cx) / g.hw), r3((o.y - g.hy) / g.arc), r3(o.vx / g.hw), r3(o.vy / g.arc), r3(o.g / g.arc), r3(o.rot), o.to, r3(o.spin)]), h: j.hands.map((h) => r3(h.dip)), l: j.lives, l0: j.lives0, cb: j.combo, sc: j.score, ca: j.catches, pf: j.perfect, bs: j.best, m: j.mult, out: j.out ? 1 : 0, ch: r3(j.cheer), sh: r3(j.shakeT) };
}
function mirrorStep(j, g, f, dt) {
  j.hands.forEach((h) => { h.dip = Math.max(0, h.dip - dt * 5); });
  j.cheer = Math.max(0, j.cheer - dt * 2); j.shakeT = Math.max(0, j.shakeT - dt);
  for (const o of j.objs) { o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.spin * dt; o.trail.push([o.x, o.y]); if (o.trail.length > 6) o.trail.shift(); }
}
function applyMirror(st) {
  if (!G || !G.online || scene !== 'play' || !st || !Array.isArray(st.o)) return;
  const j = G.js[1], f = field(1), g = geo(f), at = (x, y) => [f.x + x, f.y + y];
  if (st.ca > j.catches) { const h = st.h[0] > st.h[1] ? 0 : 1, [sx, sy] = at(g.hands[h], g.hy); P.burst(sx, sy, ['#bfe3ff', '#fff'], 6, 120, { g: 200, life: 0.4, r: 2.2 }); }
  if (st.l < j.lives) { const [sx, sy] = at(g.cx, g.hy - 40); P.text(sx, sy, T('Rơi rồi!', 'Dropped!'), '#ff8a8a', 16); tone(220, 0.08, 'triangle', 0.06); }
  const old = j.objs;
  j.objs = st.o.filter((a) => KIND[a[0]]).slice(0, 12).map((a, k) => { const p = old[k], x = g.cx + a[2] * g.hw, y = g.hy + a[3] * g.arc; return { kind: a[0], c: a[1], x, y, vx: a[4] * g.hw, vy: a[5] * g.arc, g: a[6] * g.arc, rot: a[7], to: a[8], spin: a[9], air: true, trail: p && p.kind === a[0] && Math.hypot(p.x - x, p.y - y) < 60 ? p.trail : [] }; });
  st.h.forEach((d, k) => { if (j.hands[k]) j.hands[k].dip = Math.max(j.hands[k].dip, d); });
  Object.assign(j, { lives: st.l, lives0: st.l0, combo: st.cb, score: st.sc, catches: st.ca, perfect: st.pf, best: st.bs, mult: st.m, out: !!st.out, cheer: Math.max(j.cheer, st.ch), shakeT: Math.max(j.shakeT, st.sh) });
}
const net = new Net2P({
  title: T('Xiếc Tung Hứng · So tài online', 'Circus Juggle · Online juggle-off'), hz: 20, pill: 'bl',
  start(info) { online = info; start('duel'); },
  recv: applyMirror,
  msg(m) { if (m.k === 'out' && net.host && G && G.online && !G.over) net.over({ w: 0 }); },
  over(res) { if (!G || !G.online) return; G.over = true; const won = res.w === net.me, a = G.js[0], b = G.js[1]; Hub.unlock('duel'); won ? sfx.win() : sfx.lose();
    Hub.gameOver({ won, title: won ? T('Bạn thắng!', 'You win!') : net.peerName + T(' thắng!', ' wins!'), lines: [T('Lần bắt', 'Catches') + ': ' + a.catches + ' – ' + b.catches, T('Điểm', 'Score') + ': ' + fmt(a.score) + ' – ' + fmt(b.score), T('Chuỗi dài nhất', 'Best streak') + ': ' + a.best], againLabel: net.againLabel, delay: 800 }); },
  end(why, wasPlay) {
    if (why === 'me') { if (G && G.online) toMenu(); return; }
    online = null;
    if (wasPlay && G && G.online && scene === 'play') { G.over = true; Hub.gameOver({ won: true, title: T('Đối thủ bỏ cuộc – bạn thắng!', 'Your rival quit – you win!'), lines: [T('Lần bắt', 'Catches') + ': ' + G.js[0].catches + ' – ' + G.js[1].catches], againLabel: T('Về menu', 'Menu'), delay: 300 }); }
  }
});

window.__t = { net, S,
  get scene() { return scene; }, get G() { return G; }, start, toMenu, tapHand, ACTS, L,
  // tự chơi: bắt mọi vật đang tới tay đúng thời điểm (bỏ qua bom)
  auto() { if (!G || scene !== 'play') return; G.js.forEach((j, i) => { if (j.mirror) return; const g = geo(field(i)); for (const o of j.objs) { if (o.kind === 'bomb' || o.vy <= 0) continue; const tt = (g.hy - o.y) / o.vy; if (tt < 0.03 && tt > -0.05) tapHand(i, o.to); } }); }
};
if (window.__t) window.__t.DF = DF;
