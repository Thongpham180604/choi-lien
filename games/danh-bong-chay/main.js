// Cú Vụt Vàng – đứng sau gôn nhà, chạm đúng chỗ và đúng lúc bóng bay qua vùng đánh để vụt bóng ra khỏi sân.
import { Hub, T, stage, run, particles, sfx, tone, noise, shake, hitstop, flash, slowmo, ease, clamp, lerp, rand, pick, TAU, fmt, star, career, levels, levelGrid, resultCard, icons, shade, difficulty } from './ak.js';
import { createOnline, rng, withRng } from './net2p.js';

const S = stage({ base: 420 }), ctx = S.ctx, P = particles(600);
const PITCH = {
  fast: { vi: 'Bóng thẳng', en: 'Fastball', t: 0.62, brx: 0, bry: 0, from: 0, c: '#fff' },
  change: { vi: 'Bóng chậm (lừa nhịp)', en: 'Changeup (slow)', t: 0.95, brx: 0, bry: 0.12, from: 2, c: '#fff' },
  curve: { vi: 'Bóng xoáy (lượn ngang)', en: 'Curveball (breaks sideways)', t: 0.8, brx: 0.55, bry: 0.25, from: 4, c: '#fff' },
  slider: { vi: 'Bóng trượt', en: 'Slider', t: 0.7, brx: -0.45, bry: 0.08, from: 7, c: '#fff' },
  sink: { vi: 'Bóng chìm (rơi gấp)', en: 'Splitter (late drop)', t: 0.68, brx: 0, bry: 0.6, from: 10, c: '#fff' },
  knuckle: { vi: 'Bóng lắc', en: 'Knuckleball (wobbles)', t: 0.85, brx: 0, bry: 0, wob: 1, from: 14, c: '#fff' },
  heat: { vi: 'Bóng lửa (siêu tốc)', en: 'Heater (blazing)', t: 0.48, brx: 0, bry: 0, from: 18, c: '#ffb36b' }
};
const LEVELS = 30;
function plan(i) {
  const types = Object.keys(PITCH).filter((k) => PITCH[k].from <= i);
  return { types, need: Math.min(10, 3 + Math.floor(i / 3)), outs: 10, speed: 1 + i * 0.012, assist: i < 6, balls: Math.min(0.3, 0.08 + i * 0.008), boss: i % 5 === 4 };
}
const BATS = [['Gậy gỗ', 'Wood bat', 1, '#c8955a', 1, 1], ['Gậy tre', 'Bamboo bat', 3, '#a9c46c', 1.06, 1], ['Gậy nhôm', 'Aluminium bat', 5, '#c9d3e0', 1.06, 1.05], ['Gậy đen', 'Black bat', 8, '#2b2b33', 1.1, 1.06], ['Gậy vàng', 'Golden bat', 12, '#ffc83d', 1.14, 1.1]];
const L = levels(LEVELS, 'derby'), DF = difficulty();
const CAR = career({
  missions: [
    { id: 'h', stat: 'hr', n: [5, 10, 18, 30], vi: 'Đánh {n} cú home run', en: 'Hit {n} home runs' },
    { id: 'd', stat: 'far', n: [120, 135, 150, 165], vi: 'Một cú bay xa {n} m', en: 'A {n} m blast' },
    { id: 'c', stat: 'streak', n: [3, 4, 6, 8], vi: '{n} home run liên tiếp', en: '{n} home runs in a row' },
    { id: 'p', stat: 'perfect', n: [3, 6, 10, 15], vi: '{n} cú chạm điểm vàng', en: '{n} sweet-spot hits' },
    { id: 'e', stat: 'eye', n: [3, 6, 10, 15], vi: 'Bỏ qua {n} bóng xấu', en: 'Lay off {n} bad pitches' }
  ],
  unlocks: BATS.slice(1).map((b) => ({ lv: b[2], vi: b[0] + ' (điểm vàng to hơn)', en: b[1] + ' (bigger sweet spot)' }))
});
let bat = Hub.get('bat', 0); if (!BATS[bat] || !CAR.has(BATS[bat][2])) bat = 0;
let scene = 'menu', tab = Hub.get('tab', 'camp'), sel = Math.min(Hub.get('sel', 0), L.reach()), G = null, res = null, resT = 0, aim = { x: 0, y: 0, on: false };
const crowd = []; for (let i = 0; i < 120; i++) crowd.push({ x: Math.random(), y: Math.random(), c: pick(['#e63946', '#f1faee', '#457b9d', '#ffb703', '#2a9d8f', '#ff70a6']), p: Math.random() * TAU });

function geo() {
  const W = S.W, H = S.H, port = H > W * 1.1;
  if (port) { const zw = Math.min(W * 0.36, 170), zh = zw * 1.15, zx = W / 2 - zw / 2, zy = H - 120 - zh, my = Math.max(H * 0.32, zy - 260); return { W, H, zx, zy, zw, zh, mx: W / 2, my, horizon: my - 120, port }; }
  const zw = Math.min(H * 0.3, 140), zh = zw * 1.15, zx = W / 2 - zw / 2, zy = H - 34 - zh, my = Math.min(H * 0.38, zy - 50);
  return { W, H, zx, zy, zw, zh, mx: W / 2, my, horizon: my - 46, port };
}
function start(mode, lv = 0) {
  CAR.begin(); P.clear();
  const duel = mode === 'duel' || mode === 'net';
  const pl = mode === 'camp' ? plan(lv) : duel ? plan(10) : plan(0);
  // độ khó (w21): bóng nhanh hơn, cửa sổ vụt & điểm chạm nhỏ hơn, nhiều bóng xấu hơn, không vòng gợi ý ở Khó; Dễ luôn có gợi ý và thêm lượt hỏng
  const D = duel ? { spd: 1, win: 1, n: 1, life: 0, ramp: 1, sc: 1, xp: 1 } : DF.d, di = duel ? 1 : DF.i;
  pl.speed *= D.spd; pl.balls = Math.min(0.4, pl.balls * D.n); pl.assist = di === 0 || (di === 1 && pl.assist); if (mode === 'camp') pl.outs = 10 + D.life * 2;
  G = { mode, lv, pl, t: 0, intro: 1.4, over: false, outs: 0, hr: 0, score: 0, far: 0, streak: 0, D, di, ball: null, state: 'wait', wait: 1.2, swing: 0, flight: null, msg: null, pitches: 0, turn: 0, scores: [0, 0], hrs: [0, 0], swings: 0 };
  if (mode === 'duel') { G.pl.outs = 5; G.round = 0; }
  if (mode === 'net') { G.pl.outs = 10; G.rng = rng(netSeed); }
  if (mode === 'endless') G.pl.outs = 10 + D.life * 2;
  scene = 'play'; res = null; S.nav = false; Hub.started();
}
function windup() { return withRng(G.rng, windup0); }
function windup0() {
  const pl = G.pl, g = geo();
  let type = pick(pl.types); if (G.mode === 'endless') { pl.types = Object.keys(PITCH).filter((k) => PITCH[k].from <= G.hr * 1.5 + G.pitches * 0.3); type = pick(pl.types); }
  const P0 = PITCH[type], ball = Math.random() < pl.balls;
  // điểm qua vùng đánh (chuẩn hoá 0..1 trong vùng, bóng xấu nằm ngoài)
  let u = rand(0.15, 0.85), v = rand(0.15, 0.85);
  if (ball) { if (Math.random() < 0.5) u = Math.random() < 0.5 ? rand(-0.45, -0.18) : rand(1.18, 1.45); else v = Math.random() < 0.5 ? rand(-0.4, -0.15) : rand(1.15, 1.4); }
  const spd = (G.mode === 'endless' ? (1 + G.pitches * 0.008 * G.D.ramp) * G.D.spd : pl.speed);
  G.ball = { type, ball, u, v, t: 0, T: P0.t / spd, brx: P0.brx * (Math.random() < 0.5 ? -1 : 1), bry: P0.bry, wob: P0.wob ? rand(0, TAU) : 0, done: false };
  G.state = 'windup'; G.wait = 0.65; G.pitches++;
}
// vị trí bóng trên màn hình theo tiến độ k (0 = tay ném, 1 = qua vùng đánh)
function ballPos(b, k) {
  const g = geo(), tx = g.zx + b.u * g.zw, ty = g.zy + b.v * g.zh;
  const kk = Math.pow(k, 1.6);
  let x = lerp(g.mx + 8, tx, kk), y = lerp(g.my - 34, ty, kk) - Math.sin(k * Math.PI) * 18;
  const late = Math.pow(k, 3);
  x += -b.brx * g.zw * (1 - late) * 0.9 * k; y += -b.bry * g.zh * (1 - late) * 0.9 * k;
  if (b.wob) { x += Math.sin(k * 14 + b.wob) * 10 * k; y += Math.cos(k * 11 + b.wob) * 6 * k; }
  return { x, y, r: lerp(3, 13, kk) };
}
function swing(px, py, kbd) {
  if (scene !== 'play' || !G || G.over || G.intro > 0) return;
  if (G.state !== 'pitch' && G.state !== 'windup') return;
  if (G.swing > 0) return;
  G.swing = 1; G.swings++; sfx.whoosh(0.8);
  const b = G.ball; if (!b || G.state === 'windup') { strike(T('Vụt hụt!', 'Swing and miss!')); return; }
  const g = geo(), k = b.t / b.T, tErr = (b.t - b.T); // âm = sớm
  const pos = ballPos(b, 1);
  if (kbd) { px = pos.x + rand(-6, 6); py = pos.y + rand(-4, 8); }
  const br = BATS[G.mode === 'net' ? 0 : bat], R = 26 * br[4] * (g.zw / 160) * Math.sqrt(G.D.win), TW = 0.11 * G.D.win;
  const ds = Math.hypot(px - pos.x, (py - pos.y) * 0.8);
  if (Math.abs(tErr) > TW || ds > R * 1.25 || k < 0.6) { b.swung = true; return; } // trượt: chờ bóng qua rồi tính
  b.done = true;
  const q = clamp(1 - ds / (R * 1.25), 0, 1) * clamp(1 - Math.abs(tErr) / TW, 0, 1);
  const sweet = q > 0.72;
  const dir = clamp(tErr / TW, -1, 1) * 52 + rand(-6, 6); // độ; âm = sớm = lệch trái
  const launch = clamp(24 + (py - pos.y) / R * 26 + rand(-4, 4), -10, 60);
  const power = (0.55 + q * 0.55) * br[5] * (b.type === 'heat' ? 1.08 : 1) * (sweet ? 1.06 : 1);
  const af = clamp(Math.sin(2 * Math.max(3, launch) * Math.PI / 180) / Math.sin(Math.PI / 3), 0.05, 1), dist = Math.max(4, 150 * (0.3 + 0.7 * q) * af * power / 1.06 + rand(-4, 4));
  G.flight = { t: 0, dir, launch, dist: Math.round(dist), T: clamp(dist / 55, 0.9, 3.2), sweet, x0: pos.x, y0: pos.y };
  G.state = 'flight'; G.ball = null;
  hitstop(S, sweet ? 0.09 : 0.05); shake(S, sweet ? 0.5 : 0.3);
  if (sweet) { tone(1500, 0.06, 'square', 0.15); noise(0.12, 0.7, { f: 2500, q: 1 }); CAR.add('perfect'); P.text(pos.x, pos.y - 40, T('ĐIỂM VÀNG!', 'SWEET SPOT!'), '#ffd166', 20); }
  else { noise(0.1, 0.5, { f: 1200, q: 1 }); tone(260, 0.08, 'triangle', 0.2); }
  P.burst(pos.x, pos.y, ['#fff', '#ffd166'], sweet ? 20 : 10, 280, { g: 0, life: 0.3, shape: 'line', r: 2 });
  Hub.vibrate(sweet ? 30 : 15);
}
function strike(msg) {
  G.outs++; G.streak = 0; G.msg = { s: msg, c: '#ff8a8a', t: 1.2 }; sfx.bad();
  nextPitch();
}
function nextPitch() { G.state = 'wait'; G.wait = 1.1; G.ball = null; checkEnd(); }
function landed() {
  const f = G.flight, foul = Math.abs(f.dir) > 45, fence = 112 + (G.mode === 'camp' ? Math.min(14, G.lv * 0.5) : 0), hr = !foul && f.dist >= fence;
  if (hr) {
    G.hr++; G.streak++; const pts = Math.round(f.dist * (1 + (G.streak - 1) * 0.25)); G.score += pts; G.far = Math.max(G.far, f.dist);
    CAR.add('hr'); CAR.max('far', f.dist); CAR.max('streak', G.streak);
    if (G.mode === 'duel' || G.mode === 'net') { G.scores[G.turn] += f.dist; G.hrs[G.turn]++; }
    G.msg = { s: T('HOME RUN! ', 'HOME RUN! ') + f.dist + ' m', c: '#ffd166', t: 1.6, big: true }; sfx.win(); flash(S, '#fff6c0', 0.35);
    if (f.dist >= 150) Hub.unlock('moon'); if (G.streak >= 5) Hub.unlock('streak5');
    const g = geo(); for (let k = 0; k < 5; k++) setTimeout(() => { const x = rand(g.W * 0.2, g.W * 0.8), y = rand(g.horizon - 90, g.horizon - 20); P.burst(x, y, [pick(['#ff4d6d', '#ffd166', '#4cc9f0', '#80ed99', '#fff'])], 30, 200, { g: 60, life: 1, r: 2.5 }); tone(rand(600, 1200), 0.2, 'triangle', 0.08); }, k * 180);
  } else {
    G.outs++; G.streak = 0;
    G.msg = { s: foul ? T('Bóng ra ngoài!', 'Foul ball!') + ' ' + f.dist + ' m' : f.dist < 40 ? T('Bóng sệt – bị bắt', 'Grounder – out') : T('Bị bắt bóng – ', 'Caught – ') + f.dist + ' m', c: '#cfe8ff', t: 1.4 };
    sfx.lose();
  }
  G.flight = null; nextPitch();
}
function checkEnd() {
  if (G.mode === 'camp') { if (G.hr >= G.pl.need && !G.won) { G.won = true; G.bonus = G.pl.outs - G.outs; } if (G.outs >= G.pl.outs) end(); }
  else if (G.mode === 'endless') { if (G.outs >= G.pl.outs) end(); }
  else if (G.mode === 'net') { NET.prog({ s: G.scores[0], o: G.outs }); if (G.outs >= G.pl.outs && !G.over) { G.over = true; NET.done({ s: G.scores[0], h: G.hrs[0] }); } }
  else if (G.outs >= G.pl.outs) { G.outs = 0; G.streak = 0; G.turn++; if (G.turn >= 2) { G.round++; G.turn = 0; } if (G.round >= 2) end(); else { G.msg = { s: T('Lượt người ', 'Batter ') + (G.turn + 1), c: G.turn ? '#8fd0ff' : '#ffb38a', t: 1.6, big: true }; G.wait = 1.8; } }
}
function end() {
  if (G.over) return; G.over = true;
  const g0 = G;
  setTimeout(() => {
    if (G !== g0) return;
    if (G.mode !== 'duel') G.score = Math.round(G.score * G.D.sc); const cl = CAR.end(G.score / 20 * G.D.xp);
    if (G.mode === 'camp') {
      const won = G.hr >= G.pl.need, stars = won ? (G.hr >= G.pl.need + 3 ? 3 : G.hr >= G.pl.need + 1 ? 2 : 1) : 0;
      if (won) { L.set(G.lv, stars, G.score, G.di); Hub.unlock('first'); if (G.pl.boss) Hub.unlock('ace'); if (L.get(LEVELS - 1) > 0) Hub.unlock('all'); Hub.saveScore(L.total(), { mode: 'camp' }); }
      res = { won, stars, title: won ? T('Thắng trận!', 'You won!') : T('Hết lượt', 'Out of outs'), sub: T('Trận ', 'Game ') + (G.lv + 1) + ' · ' + G.hr + '/' + G.pl.need + ' home run', score: fmt(G.score), lines: [DF.line(G.di), T('Xa nhất: ', 'Longest: ') + G.far + ' m · ' + T('Lượt vụt: ', 'Swings: ') + G.swings].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#264653', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Lại', 'Retry'), color: '#457b9d', icon: icons.retry, def: !won || G.lv >= LEVELS - 1, on: () => start('camp', G.lv) }];
      if (won && G.lv < LEVELS - 1) res.buttons.push({ id: 'r-next', label: T('Trận tiếp', 'Next'), color: '#e76f51', icon: icons.next, def: true, on: () => { sel = G.lv + 1; Hub.set('sel', sel); start('camp', sel); } });
    } else if (G.mode === 'endless') {
      const prev = Hub.best('endless') || 0, rec = G.score > prev; Hub.saveScore(G.score, { mode: 'endless' }); if (G.hr >= 20) Hub.unlock('derby20');
      res = { won: rec, title: rec ? T('Kỷ lục mới!', 'New record!') : T('Hết lượt hỏng', 'Out of outs'), sub: G.hr + ' home run · ' + T('Kỷ lục: ', 'Best: ') + fmt(Math.max(prev, G.score)), score: fmt(G.score), lines: [T('Xa nhất: ', 'Longest: ') + G.far + ' m'].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#264653', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Chơi lại', 'Play again'), color: '#e76f51', icon: icons.retry, def: true, on: () => start('endless') }];
    } else {
      Hub.unlock('duel'); const w = G.scores[0] === G.scores[1] ? -1 : G.scores[0] > G.scores[1] ? 0 : 1;
      res = { won: true, title: w < 0 ? T('Hoà!', 'Draw!') : T('Người ' + (w + 1) + ' thắng!', 'Batter ' + (w + 1) + ' wins!'), sub: T('Tổng mét home run', 'Total home run metres'), score: G.scores[0] + ' – ' + G.scores[1] + ' m', lines: ['Home run: ' + G.hrs[0] + ' – ' + G.hrs[1]] };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#264653', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#e76f51', icon: icons.retry, def: true, on: () => start('duel') }];
    }
    resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (res.won ? sfx.win : sfx.lose)();
  }, 700);
}
function toMenu() { scene = 'menu'; G = null; S.nav = true; S.focusId = null; }

// ---------- Cập nhật ----------
function update(dt) {
  P.update(dt);
  if (scene === 'result') resT += dt;
  if (scene !== 'play' || !G) return;
  G.swing = Math.max(0, G.swing - dt * 4);
  if (G.msg) { G.msg.t -= dt; if (G.msg.t <= 0) G.msg = null; }
  if (G.intro > 0) { G.intro -= dt; return; }
  if (G.over) return;
  G.t += dt;
  if (G.state === 'wait') { G.wait -= dt; if (G.wait <= 0) windup(); }
  else if (G.state === 'windup') { G.wait -= dt; if (G.wait <= 0) { G.state = 'pitch'; noise(0.15, 0.2, { f: 800, to: 2000 }); } }
  else if (G.state === 'pitch') {
    const b = G.ball; b.t += dt;
    if (G.autoplay && !b.ball && !b.swung && b.t >= b.T - 0.01) { const p = ballPos(b, 1); swing(p.x, p.y + 6); }
    if (b.t > b.T + 0.16 && !b.done) {
      b.done = true;
      if (b.swung) strike(T('Vụt hụt!', 'Swing and miss!'));
      else if (b.ball) { G.msg = { s: T('Bóng xấu – bỏ qua đúng!', 'Ball – good eye!'), c: '#9fffcf', t: 1.2 }; CAR.add('eye'); G.score += 10; sfx.coin(); nextPitch(); }
      else strike(T('Strike – bóng đẹp mà không vụt!', 'Strike – that was hittable!'));
      noise(0.08, 0.4, { f: 300, type: 'lowpass' });
    }
  } else if (G.state === 'flight') { const f = G.flight; f.t += dt; if (f.t >= f.T) landed(); }
}

// ---------- Vẽ ----------
function field(g) {
  const W = g.W, H = g.H;
  const sky = ctx.createLinearGradient(0, 0, 0, g.horizon); sky.addColorStop(0, '#0b1d3a'); sky.addColorStop(1, '#2b4c7e'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, g.horizon);
  // đèn sân
  for (const lx of [W * 0.1, W * 0.9]) { const ly = Math.min(g.horizon - 60, 72); const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 170); lg.addColorStop(0, 'rgba(255,255,230,.5)'); lg.addColorStop(1, 'rgba(255,255,230,0)'); ctx.fillStyle = lg; ctx.fillRect(lx - 170, ly - 170, 340, 340); ctx.fillStyle = '#3a4a60'; ctx.fillRect(lx - 2, ly + 8, 4, 60); S.rr(lx - 20, ly - 9, 40, 18, 3, '#2a3446'); ctx.fillStyle = '#fffbe0'; for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { ctx.beginPath(); ctx.arc(lx - 13 + c * 8.7, ly - 4 + r * 8, 3, 0, TAU); ctx.fill(); } }
  // khán đài
  const sy = g.horizon - 70; ctx.fillStyle = '#1d2d44'; ctx.fillRect(0, sy, W, 70);
  for (const c of crowd) { const x = c.x * W, y = sy + 8 + c.y * 56; ctx.fillStyle = c.c; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.arc(x, y + (G && G.msg && G.msg.big ? Math.sin(S.t * 12 + c.p) * 2 : 0), 2.6, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  // tường rào
  ctx.fillStyle = '#1f6f4a'; ctx.fillRect(0, g.horizon - 10, W, 12); ctx.fillStyle = '#ffd166'; ctx.fillRect(0, g.horizon - 11, W, 2);
  // cỏ sọc
  const gg = ctx.createLinearGradient(0, g.horizon, 0, H); gg.addColorStop(0, '#2f8a4a'); gg.addColorStop(1, '#4fb36a'); ctx.fillStyle = gg; ctx.fillRect(0, g.horizon, W, H - g.horizon);
  ctx.save(); ctx.beginPath(); ctx.rect(0, g.horizon, W, H); ctx.clip();
  for (let k = -8; k < 8; k += 2) { ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.moveTo(W / 2 + k * 30, g.horizon); ctx.lineTo(W / 2 + (k + 1) * 30, g.horizon); ctx.lineTo(W / 2 + (k + 1) * 260, H); ctx.lineTo(W / 2 + k * 260, H); ctx.fill(); }
  // vạch biên (foul lines)
  const hx = W / 2, hy = Math.min(g.zy + g.zh + 30, H - 24);
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(-W * 0.4, g.horizon); ctx.moveTo(hx, hy); ctx.lineTo(W * 1.4, g.horizon); ctx.stroke();
  // sân đất hình thoi
  const dw = Math.min(W * 0.46, g.zw * 2.2), d2 = g.my - 30, dm = (hy + d2) / 2 + 10;
  ctx.fillStyle = '#c08a5a'; ctx.beginPath(); ctx.moveTo(hx, hy + 22); ctx.lineTo(hx - dw - 14, dm); ctx.lineTo(hx, d2 - 12); ctx.lineTo(hx + dw + 14, dm); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3f9c58'; ctx.beginPath(); ctx.moveTo(hx, hy - 8); ctx.lineTo(hx - dw + 14, dm); ctx.lineTo(hx, d2 + 8); ctx.lineTo(hx + dw - 14, dm); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c08a5a'; ctx.beginPath(); ctx.ellipse(g.mx, g.my + 8, 34, 10, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; for (const [bx2, by2] of [[hx - dw, dm], [hx, d2 - 4], [hx + dw, dm]]) { ctx.save(); ctx.translate(bx2, by2); ctx.rotate(Math.PI / 4); ctx.fillRect(-5, -5, 10, 10); ctx.restore(); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(hx - 22, hy); ctx.lineTo(hx + 22, hy); ctx.lineTo(hx + 22, hy + 8); ctx.lineTo(hx, hy + 18); ctx.lineTo(hx - 22, hy + 8); ctx.fill();
  ctx.restore();
}
function pitcher(g) {
  const st = G ? G.state : 'wait', k = st === 'windup' ? 1 - G.wait / 0.65 : st === 'pitch' ? 1 : 0;
  ctx.save(); ctx.translate(g.mx, g.my);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, 6, 14, 4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f1faee'; ctx.beginPath(); ctx.roundRect(-8, -30, 16, 24, 5); ctx.fill();
  ctx.fillStyle = '#264653'; ctx.fillRect(-7, -8, 5, 14); ctx.fillRect(2, -8, 5, 14);
  ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(0, -36, 7, 0, TAU); ctx.fill(); ctx.fillRect(-7, -38, 14, 3);
  ctx.strokeStyle = '#f1faee'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const a = st === 'windup' ? -2.6 + k * 0.6 : st === 'pitch' ? 0.9 : -0.6;
  ctx.beginPath(); ctx.moveTo(6, -26); ctx.lineTo(6 + Math.cos(a) * 14, -26 + Math.sin(a) * 14); ctx.stroke();
  ctx.fillStyle = '#7a4b2a'; ctx.beginPath(); ctx.arc(-9, -20, 5, 0, TAU); ctx.fill();
  ctx.restore();
}
function batter(g) {
  const W = g.W, bx = g.zx - g.zw * 0.35, by = g.zy + g.zh + 10, s = g.zw / 160, sw = G ? G.swing : 0, br = BATS[bat];
  ctx.save(); ctx.translate(bx, by); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(10, 6, 50, 10, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8e8f0'; ctx.beginPath(); ctx.roundRect(-14, -96, 40, 56, 12); ctx.fill();
  ctx.fillStyle = '#1d3557'; ctx.beginPath(); ctx.roundRect(-12, -44, 16, 46, 6); ctx.roundRect(10, -44, 16, 46, 6); ctx.fill();
  ctx.fillStyle = '#e63946'; ctx.font = '900 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('7', 6, -62);
  ctx.fillStyle = '#1d3557'; ctx.beginPath(); ctx.arc(6, -112, 18, 0, TAU); ctx.fill(); ctx.fillRect(6, -116, 28, 8);
  // gậy
  const ang = sw > 0 ? lerp(-2.2, 1.0, 1 - Math.pow(sw, 2)) : -2.2 + Math.sin(S.t * 2) * 0.05;
  ctx.save(); ctx.translate(22, -80); ctx.rotate(ang);
  ctx.fillStyle = br[3]; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(90, -8); ctx.quadraticCurveTo(102, 0, 90, 8); ctx.lineTo(0, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(10, -4, 80, 3);
  ctx.fillStyle = '#222'; ctx.fillRect(-6, -5, 14, 10);
  ctx.restore();
  ctx.fillStyle = '#ffd3b0'; ctx.beginPath(); ctx.arc(22, -80, 7, 0, TAU); ctx.fill();
  if (sw > 0) { ctx.strokeStyle = 'rgba(255,255,255,' + sw * 0.5 + ')'; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(22, -80, 80, -2.2 + (1 - sw) * 2, 1.0, false); ctx.stroke(); }
  ctx.restore(); void W;
}
function zone(g) {
  const b = G && G.ball, on = G && (G.state === 'pitch' || G.state === 'windup');
  ctx.strokeStyle = on ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.strokeRect(g.zx, g.zy, g.zw, g.zh); ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; for (let k = 1; k < 3; k++) { ctx.beginPath(); ctx.moveTo(g.zx + g.zw * k / 3, g.zy); ctx.lineTo(g.zx + g.zw * k / 3, g.zy + g.zh); ctx.moveTo(g.zx, g.zy + g.zh * k / 3); ctx.lineTo(g.zx + g.zw, g.zy + g.zh * k / 3); ctx.stroke(); }
  if (b && G.pl.assist && G.state === 'pitch') { const p = ballPos(b, 1); ctx.strokeStyle = 'rgba(255,214,102,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, TAU); ctx.stroke(); }
  if (aim.on && G && G.state !== 'flight') { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(aim.x, aim.y, 20 * BATS[bat][4] * g.zw / 160, 0, TAU); ctx.moveTo(aim.x - 6, aim.y); ctx.lineTo(aim.x + 6, aim.y); ctx.moveTo(aim.x, aim.y - 6); ctx.lineTo(aim.x, aim.y + 6); ctx.stroke(); }
}
function drawBall(x, y, r, c) {
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 2.2, r, r * 0.35, 0, 0, TAU); ctx.fill();
  const gr = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(1, c === '#fff' ? '#d9d9e3' : c); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = Math.max(0.8, r * 0.12); ctx.beginPath(); ctx.arc(x - r * 0.9, y, r * 0.7, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(x + r * 0.9, y, r * 0.7, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
}
function flightDraw(g) {
  const f = G.flight, k = f.t / f.T;
  // bay về phía chân trời: x theo hướng, y cao lên rồi hạ
  const reach = Math.min(1.25, f.dist / 112), tx = g.W / 2 + Math.tan(f.dir * Math.PI / 180) * (g.zy - g.horizon) * reach * 0.9, ty = lerp(g.zy + g.zh * 0.5, g.horizon - 10, Math.min(1, reach)) + (reach > 1 ? -(reach - 1) * 120 : 0);
  const x = lerp(f.x0, tx, ease.out(k)), hgt = Math.sin(k * Math.PI) * Math.max(30, f.launch * 4) * Math.min(1, f.dist / 60), y = lerp(f.y0, ty, ease.out(k)) - hgt, r = lerp(12, 2.5, ease.out(k));
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = r; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (tx - f.x0) * 0.03, y + 10); ctx.stroke();
  drawBall(x, y, r, '#fff');
  S.text(Math.round(f.dist * Math.min(1, k * 1.2)) + ' m', x, y - 22, { size: 16, color: '#fff', stroke: 'rgba(0,0,0,.5)' });
}
function render() {
  if (scene === 'menu') return menu();
  if (!G) return;
  const g = geo();
  ctx.save(); ctx.translate(S.fx.sx, S.fx.sy);
  field(g); pitcher(g); zone(g);
  if (G.ball && G.state === 'pitch') { const b = G.ball, p = ballPos(b, Math.min(1.25, b.t / b.T)); drawBall(p.x, p.y, p.r, PITCH[b.type].c); if (b.type === 'heat') P.add({ x: p.x, y: p.y, vx: rand(-20, 20), vy: rand(-40, -10), life: 0.25, r: p.r * 0.5, c: pick(['#ff7a1a', '#ffd166']) }); }
  batter(g);
  if (G.flight) flightDraw(g);
  ctx.restore();
  P.draw(ctx);
  // HUD
  S.rr(64, 12, S.W - 76, 44, 14, 'rgba(8,20,40,.65)');
  if (G.mode === 'net') { const o = NET.opp || {}; S.text(T('Bạn ', 'You ') + G.scores[0] + ' m', 80, 26, { size: 15, align: 'left', color: NET.color(NET.me) }); S.text(NET.realName(NET.them) + ' ' + (o.s | 0) + ' m', 80, 44, { size: 12, align: 'left', color: NET.color(NET.them), maxW: S.W * 0.3 - 70 }); S.text('HR ' + G.hrs[0], S.W - 22, 34, { size: 17, align: 'right', color: '#ffd166' }); }
  else if (G.mode === 'duel') { S.text(T('Người ', 'Batter ') + (G.turn + 1) + ' · ' + T('Hiệp ', 'Round ') + (G.round + 1) + '/2', 80, 34, { size: 14, align: 'left', color: G.turn ? '#8fd0ff' : '#ffb38a' }); S.text(G.scores[0] + ' – ' + G.scores[1] + ' m', S.W - 22, 34, { size: 17, align: 'right' }); }
  else { S.text(G.mode === 'camp' ? 'HR ' + G.hr + '/' + G.pl.need : 'HR ' + G.hr, 80, 34, { size: 17, align: 'left', color: G.mode === 'camp' && G.hr >= G.pl.need ? '#9fffcf' : '#ffd166' }); S.text(fmt(G.score), S.W - 22, 34, { size: 20, align: 'right' }); }
  const outs = G.pl.outs, ow = Math.min(14, (S.W - 300) / outs);
  for (let k = 0; k < outs; k++) { ctx.fillStyle = k < G.outs ? '#ff6b6b' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(S.W / 2 - (outs - 1) * ow / 2 + k * ow + 20, 34, Math.min(5, ow * 0.35), 0, TAU); ctx.fill(); }
  if (G.ball && G.state === 'pitch' && G.mode !== 'endless') S.text(T(PITCH[G.ball.type].vi, PITCH[G.ball.type].en).split(' (')[0], S.W / 2, 72, { size: 12, color: 'rgba(255,255,255,.75)' });
  if (G.msg) { const m = G.msg, k = clamp(m.t * 3, 0, 1); ctx.globalAlpha = k; S.text(m.s, S.W / 2, S.H * 0.28, { size: m.big ? 30 : 20, color: m.c, stroke: 'rgba(0,0,0,.6)', maxW: S.W - 30 }); ctx.globalAlpha = 1; }
  if (scene === 'play' && !G.over && G.mode !== 'net') S.btn({ id: 'home', x: 12, y: 12, w: 44, h: 44, r: 12, color: '#264653', icon: icons.home, focus: false, on: toMenu });
  if (G.intro > 0) { S.text(G.mode === 'camp' ? T('Trận ', 'Game ') + (G.lv + 1) : G.mode === 'duel' ? T('Người 1 đánh trước', 'Batter 1 up') : G.mode === 'net' ? T('Thi đánh online!', 'Online hit-off!') : 'Home Run Derby', S.W / 2, S.H * 0.3, { size: 32, color: '#fff', stroke: '#0b1d3a' }); S.text(Hub.isTouch ? T('Chạm vào bóng đúng lúc nó tới vùng đánh', 'Tap the ball as it reaches the zone') : T('Nhấp vào bóng (hoặc Space) khi nó tới vùng đánh', 'Click the ball (or Space) as it reaches the zone'), S.W / 2, S.H * 0.3 + 34, { size: 13, color: '#fff', stroke: 'rgba(0,0,0,.6)', maxW: S.W - 30 }); }
  if (scene === 'result' && res) resultCard(S, res, resT);
}
function menu() {
  const g = geo(), wide = S.W > S.H * 1.15;
  field(g); pitcher(g);
  ctx.fillStyle = 'rgba(5,15,30,.45)'; ctx.fillRect(0, 0, S.W, S.H);
  const col = wide ? Math.min(380, S.W * 0.46) : Math.min(400, S.W - 24), lx = wide ? S.W * 0.27 - col / 2 + 10 : S.W / 2 - col / 2, rx = wide ? S.W * 0.73 - col / 2 - 10 : lx, lcx = wide ? S.W * 0.27 : S.W / 2;
  S.text(T('CÚ VỤT', 'HOME RUN'), lcx, wide ? 58 : 46, { size: wide ? 44 : 36, color: '#fff', stroke: '#e76f51', sw: 9 });
  S.text(T('VÀNG', 'HITTER'), lcx, wide ? 100 : 84, { size: wide ? 32 : 26, color: '#ffd166', stroke: '#0b1d3a', sw: 6 });
  if (wide) { const a = S.t * 1.4; drawBall(lcx + Math.cos(a) * 90, 150 + Math.sin(a * 2) * 12, 16, '#fff'); }
  let y = wide ? 26 : 108;
  const tabs = [['camp', 'Mùa giải', 'Season'], ['endless', 'Derby', 'Derby'], ['duel', '2 người', '2 players']].concat(NET.supported ? [['net', '🌐 Online', '🌐 Online']] : []), tw = (col - 6 * (tabs.length - 1)) / tabs.length;
  tabs.forEach(([id, vi, en], k) => S.btn({ id: 't-' + id, x: rx + k * (tw + 6), y, w: tw, h: 40, r: 12, label: T(vi, en), size: tabs.length > 3 ? 13 : 14, color: tab === id ? '#e76f51' : '#264653', on: () => { tab = id; Hub.set('tab', id); } }));
  y += 54; const bottom = S.H - 16;
  if (tab === 'camp') {
    const pl = plan(sel); pl.outs = 10 + DF.d.life * 2;
    S.text(T('Trận ', 'Game ') + (sel + 1) + ' / ' + LEVELS + '  ·  ★ ' + L.total() + '/' + LEVELS * 3, rx + col / 2, y + 6, { size: 14, color: '#fff' }); y += 20;
    const avail = bottom - y - 66 - 64 - (wide ? 0 : 150);
    y += levelGrid(S, L, rx, y, col, Math.max(80, avail), sel, (i) => { sel = i; Hub.set('sel', i); }, { cols: 6, rows: 5, boss: (i) => i % 5 === 4, color: '#2a6f97', bossColor: '#e76f51' }) + 6;
    S.panel(rx, y, col, 54, { r: 14, fill: 'rgba(8,20,40,.85)', blur: 8, oy: 2 });
    const nw = Object.keys(PITCH).find((k) => PITCH[k].from === sel && sel > 0);
    S.text(pl.need + T(' home run trong ', ' home runs in ') + pl.outs + T(' lượt hỏng', ' outs') + (pl.boss ? T(' · Ném bóng át chủ bài', ' · Ace pitcher') : ''), rx + col / 2, y + 18, { size: 12.5, color: '#fff', maxW: col - 20 });
    S.text(nw ? '✦ ' + T('Mới: ', 'New: ') + T(PITCH[nw].vi, PITCH[nw].en) : T('Kiểu ném: ', 'Pitches: ') + pl.types.map((k) => T(PITCH[k].vi, PITCH[k].en).split(' (')[0]).join(', '), rx + col / 2, y + 38, { size: 11.5, color: nw ? '#ffd166' : 'rgba(255,255,255,.7)', maxW: col - 20, weight: 700 });
    y += 64;
    if (!wide) CAR.draw(S, rx, y, col, { acc: '#e76f51' });
    DF.btn(S, rx + col * 0.28 + 6, bottom - 54, col * 0.26, 52);
    S.btn({ id: 'bat', x: rx, y: bottom - 54, w: col * 0.28, h: 52, r: 16, label: T('Gậy', 'Bat'), sub: T(BATS[bat][0], BATS[bat][1]), color: '#264653', size: 14, on: cycleBat });
    S.btn({ id: 'go', x: rx + col * 0.54 + 12, y: bottom - 54, w: col * 0.46 - 12, h: 52, r: 16, label: T('Ra sân!', 'Play ball!'), sub: T('Trận ', 'Game ') + (sel + 1), color: '#e76f51', def: true, icon: icons.play, on: () => start('camp', sel) });
  } else if (tab === 'endless') {
    S.panel(rx, y, col, 120, { fill: 'rgba(8,20,40,.85)' });
    S.text(T('Đánh home run tới khi hỏng 10 lượt.', 'Hit homers until you make 10 outs.'), rx + col / 2, y + 24, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('Liên tiếp càng nhiều, điểm càng cao!', 'Streaks multiply your score!'), rx + col / 2, y + 44, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('Kỷ lục: ', 'Best: ') + fmt(Hub.best('endless') || 0), rx + col / 2, y + 84, { size: 19, color: '#ffd166' });
    if (!wide) CAR.draw(S, rx, y + 134, col, { acc: '#e76f51' });
    DF.btn(S, rx, bottom - 54, col * 0.36, 52);
    S.btn({ id: 'go', x: rx + col * 0.36 + 10, y: bottom - 54, w: col * 0.64 - 10, h: 52, r: 16, label: T('Bắt đầu Derby', 'Start Derby'), color: '#e76f51', def: true, icon: icons.play, on: () => start('endless') });
  } else if (tab === 'net') {
    S.panel(rx, y, col, 150, { fill: 'rgba(8,20,40,.85)' });
    [T('Thi đánh với bạn bè, mỗi người', 'Hit-off with a friend, each on'), T('một máy, cùng lúc, cùng loạt bóng.', 'their own device, same pitches.'), T('10 lần hỏng – tổng mét home run', '10 outs – most home run metres'), T('cao hơn là người chiến thắng!', 'wins the derby!')].forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k >= 2 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Tạo / vào phòng', 'Create / join room'), color: '#3a7bd5', def: true, icon: icons.play, on: () => NET.open() });
  } else {
    S.panel(rx, y, col, 150, { fill: 'rgba(8,20,40,.85)' });
    [T('Hai người thay phiên đánh,', 'Two batters take turns,'), T('mỗi lượt 5 lần hỏng, 2 hiệp.', '5 outs per turn, 2 rounds.'), T('Tổng mét home run cao hơn', 'Most home run metres'), T('là người chiến thắng!', 'wins the derby!')].forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k >= 2 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Thi đánh!', 'Hit-off!'), color: '#e76f51', def: true, icon: icons.play, on: () => start('duel') });
  }
  if (wide) CAR.draw(S, lx, S.H - 152, col, { acc: '#e76f51' });
}
function cycleBat() { const own = BATS.map((b, k) => k).filter((k) => CAR.has(BATS[k][2])); bat = own[(own.indexOf(bat) + 1) % own.length]; Hub.set('bat', bat); if (own.length < 2) Hub.toast(T('Lên cấp 3 để mở gậy mới', 'Reach level 3 for a new bat')); }
// ---------- Điều khiển ----------
S.handlers.down = (x, y) => { aim = { x, y, on: !Hub.isTouch }; swing(x, y, false); };
S.handlers.hover = (x, y) => { aim = { x, y, on: true }; };
S.handlers.key = (c) => { if (['Space', 'Enter', 'KeyF', 'KeyJ'].includes(c)) swing(aim.x, aim.y, true); };
S.handlers.pad = (a) => { if (a === 'a') swing(0, 0, true); };
Hub.on('restart', () => { if (NET.active) { if (NET.playing) Hub.toast(T('Đang thi online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } if (G) start(G.mode, G.lv); else if (tab !== 'net') start(tab, sel); });
// ---------- [w25] Online: hai người đánh cùng lúc trên máy mình, cùng loạt bóng (cùng hạt giống), 10 lần hỏng; gửi số mét cho bên kia ----------
let netSeed = 1;
const NET = createOnline({
  title: T('Cú Vụt Vàng', 'Home Run Hitter'), kind: 'race', colors: ['#ffb38a', '#8fd0ff'], hud: { pos: 'bottom', off: 4 },
  hint: T('Cùng một loạt bóng, 10 lần hỏng. Tổng mét home run cao hơn thắng.', 'Same pitches for both, 10 outs. Most home run metres wins.'),
  oppText: (p) => (p.done ? T('xong', 'done') + ' · ' + (p.s | 0) + ' m' : (p.s | 0) + ' m · ' + (p.o | 0) + '/10 ' + T('hỏng', 'outs')),
  judge: (a, b) => ({ win: (a.s | 0) === (b.s | 0) ? -1 : (a.s | 0) > (b.s | 0) ? 0 : 1, lines: [(a.s | 0) + ' – ' + (b.s | 0) + ' m', 'Home run: ' + (a.h | 0) + ' – ' + (b.h | 0)] }),
  onEnter: () => { tab = 'net'; if (scene !== 'menu') toMenu(); },
  onStart: (m) => { netSeed = m.seed; start('net'); },
  onBack: () => { if (G && G.mode === 'net') NET.prog({ s: G.scores[0], o: G.outs }); },
  onEnd: () => { if (G) G.over = true; },
  onOppGone: () => { if (G) G.over = true; },
  onExit: () => toMenu()
});
Hub.onBack(() => { if (scene === 'result') { toMenu(); return true; } });
run(S, update, render);
window.__t = { get scene() { return scene; }, get G() { return G; }, start, swing, toMenu, L, ballPos, NET };
if (window.__t) window.__t.DF = DF;
