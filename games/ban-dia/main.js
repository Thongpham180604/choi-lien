// Bắn Đĩa Bay – đĩa đất sét bay vút qua bầu trời, chạm vào đĩa để bắn (súng 2 viên, tự nạp). Đĩa đôi, đĩa nhỏ, đĩa lăn, đĩa lật; đừng bắn bồ câu!
import { Hub, T, stage, run, particles, sfx, tone, noise, shake, hitstop, flash, ease, clamp, lerp, rand, pick, TAU, fmt, star, career, levels, levelGrid, resultCard, icons, shade, difficulty } from './ak.js';
import { createOnline, rng, withRng } from './net2p.js';

const S = stage({ base: 420 }), ctx = S.ctx, P = particles(700);
const RANGES = 30;
const DISC = {
  std: { vi: 'Đĩa thường', en: 'Standard', r: 13, pts: 10, from: 0 },
  mini: { vi: 'Đĩa nhỏ', en: 'Mini', r: 8, pts: 20, from: 3 },
  rabbit: { vi: 'Đĩa lăn trên cỏ', en: 'Rabbit (rolls on grass)', r: 12, pts: 20, from: 6 },
  flip: { vi: 'Đĩa lật (lúc ẩn lúc hiện)', en: 'Battue (flips edge-on)', r: 13, pts: 25, from: 9 },
  gold: { vi: 'Đĩa vàng', en: 'Golden', r: 12, pts: 50, from: 1 },
  dove: { vi: 'Bồ câu – đừng bắn!', en: 'Dove – don\'t shoot!', r: 14, pts: -40, from: 5 }
};
function plan(i) {
  const types = Object.keys(DISC).filter((k) => DISC[k].from <= i && k !== 'gold' && k !== 'dove');
  return { pulls: 10, need: Math.min(16, 6 + Math.floor(i / 2)), dbl: Math.min(0.75, i * 0.03), speed: 1 + i * 0.022, types, dove: i >= 5 ? 0.12 : 0, gold: 0.08, wind: i >= 12 ? rand(-1, 1) * Math.min(1, (i - 10) * 0.06) : 0, theme: Math.floor(i / 10) };
}
const THEMES = [{ sky: ['#78c0ff', '#d9f1ff'], hill: '#7cc36a', hill2: '#5aa851', grass: '#6fbf5a' }, { sky: ['#ff9e7a', '#ffe0b5'], hill: '#c49a6c', hill2: '#a37b52', grass: '#b8a05a' }, { sky: ['#9ec5e8', '#eef6ff'], hill: '#e9f2f8', hill2: '#c9dbe6', grass: '#dfe9ef' }];
const GUNS = [['Súng săn', 'Field gun', 1, 22], ['Nòng chụm', 'Full choke', 3, 25], ['Súng bạc', 'Silver gun', 5, 27], ['Súng gỗ óc chó', 'Walnut gun', 8, 29], ['Súng vàng', 'Golden gun', 12, 31]];
const L = levels(RANGES, 'ranges'), DF = difficulty();
const CAR = career({
  missions: [
    { id: 'h', stat: 'hits', n: [20, 40, 70, 110], vi: 'Bắn vỡ {n} đĩa', en: 'Break {n} clays' },
    { id: 'd', stat: 'double', n: [3, 6, 10, 15], vi: 'Bắn vỡ cả 2 đĩa đôi {n} lần', en: 'Clear {n} doubles' },
    { id: 's', stat: 'smoke', n: [5, 10, 18, 28], vi: '{n} phát trúng tâm (tan thành khói)', en: '{n} dead-centre smoke balls' },
    { id: 'r', stat: 'rabbit', n: [2, 4, 7, 10], vi: 'Bắn vỡ {n} đĩa lăn', en: 'Break {n} rabbits' },
    { id: 'p', stat: 'perfect', n: [1, 2, 3, 5], vi: '{n} trường bắn không trượt đĩa nào', en: '{n} flawless ranges' }
  ],
  unlocks: GUNS.slice(1).map((g) => ({ lv: g[2], vi: g[0] + ' (chùm đạn rộng hơn)', en: g[1] + ' (wider pattern)' }))
});
let gun = Hub.get('gun', 0); if (!GUNS[gun] || !CAR.has(GUNS[gun][2])) gun = 0;
let scene = 'menu', tab = Hub.get('tab', 'camp'), sel = Math.min(Hub.get('sel', 0), L.reach()), G = null, res = null, resT = 0;
const aim = { x: 0, y: 0, on: false };
const clouds = []; for (let i = 0; i < 6; i++) clouds.push({ x: Math.random(), y: rand(0.05, 0.35), s: rand(0.6, 1.3), v: rand(0.004, 0.012) });

function geo() { const gy = S.H * (S.H > S.W ? 0.72 : 0.78); return { gy, hl: { x: S.W * 0.08, y: gy - 50 }, hr: { x: S.W * 0.92, y: gy - 30 } }; }
function start(mode, lv = 0) {
  CAR.begin(); P.clear();
  const duel = mode === 'duel' || mode === 'net';
  const pl = mode === 'camp' ? plan(lv) : duel ? withRng(mode === 'net' ? rng(netSeed) : null, () => plan(8)) : plan(0);
  // độ khó (w21): đĩa bay nhanh hơn, chùm đạn nhỏ hơn, nhiều đĩa đôi/bồ câu hơn, gió mạnh hơn, nạp đạn lâu hơn ở Khó
  const D = duel ? { spd: 1, win: 1, n: 1, life: 0, ramp: 1, sc: 1, xp: 1 } : DF.d, di = duel ? 1 : DF.i;
  pl.speed *= D.spd; pl.dbl = Math.min(0.85, pl.dbl * D.n + (di >= 2 ? 0.1 : 0)); pl.dove *= D.n; pl.wind *= D.n; if (di >= 2 && !pl.wind && lv >= 4) pl.wind = rand(-0.5, 0.5) * D.n; if (di === 3 && mode === 'camp') pl.need += 1;
  if (mode === 'endless') { pl.pulls = 999; pl.lives = 5 + D.life * 2; }
  if (mode === 'duel') pl.pulls = 16;
  if (mode === 'net') pl.pulls = 10;
  G = { mode, lv, pl, t: 0, intro: 1.3, over: false, discs: [], shells: 2, reload: 0, pull: 0, wait: 1.0, hits: 0, misses: 0, score: 0, shots: 0, combo: 0, best: 0, round: [], turn: 0, ps: [0, 0], pmiss: 0, lives: mode === 'endless' ? pl.lives : 5, recoil: 0, flashT: 0, D, di };
  if (mode === 'net') G.rng = rng(netSeed ^ 0x5bd1e995);
  scene = 'play'; res = null; S.nav = false; Hub.started(); aim.x = S.W / 2; aim.y = S.H * 0.4; aim.on = !Hub.isTouch;
}
function launch() { return withRng(G.rng, launch0); }
function launch0() {
  const pl = G.pl, g = geo();
  const sp = (G.mode === 'endless' ? (1 + G.pull * 0.012 * G.D.ramp) * G.D.spd : pl.speed);
  if (G.mode === 'endless') { pl.types = Object.keys(DISC).filter((k) => DISC[k].from <= G.pull / 4 && k !== 'gold' && k !== 'dove'); pl.dbl = Math.min(0.8, G.pull * 0.012 * G.D.ramp); pl.dove = G.pull > 20 ? 0.12 * G.D.n : 0; }
  const n = Math.random() < pl.dbl ? 2 : 1, out = [];
  for (let k = 0; k < n; k++) {
    let type = pick(pl.types); if (Math.random() < pl.gold) type = 'gold';
    const fromL = n === 2 ? k === 0 : Math.random() < 0.5, h = fromL ? g.hl : g.hr, dir = fromL ? 1 : -1;
    const d = { type, x: h.x, y: h.y, vx: dir * rand(230, 330) * sp * (S.W / 700 * 0.5 + 0.5), vy: -rand(300, 400) * sp, g: 260 * sp, rot: rand(0, TAU), vr: rand(6, 12), t: 0, hit: 0, gone: 0, flipPh: rand(0, TAU) };
    if (type === 'rabbit') { d.y = g.gy - 8; d.vy = 0; d.g = 0; d.vx = dir * rand(220, 300) * sp; d.bounce = 0; }
    out.push(d);
  }
  if (Math.random() < pl.dove) { const fromL = Math.random() < 0.5; out.push({ type: 'dove', x: fromL ? -20 : S.W + 20, y: rand(S.H * 0.15, S.H * 0.4), vx: (fromL ? 1 : -1) * rand(90, 140), vy: 0, g: 0, rot: 0, vr: 0, t: 0, hit: 0, gone: 0 }); }
  G.discs.push(...out); G.round = out.filter((d) => d.type !== 'dove'); G.pull++;
  noise(0.25, 0.35, { f: 500, to: 1800, q: 0.8 }); tone(140, 0.1, 'square', 0.12, 90);
  if (G.round.length === 2) P.text(S.W / 2, S.H * 0.18, T('Đĩa đôi!', 'Double!'), '#fff', 18, { life: 0.8 });
}
function shoot(x, y) {
  if (scene !== 'play' || !G || G.over || G.intro > 0) return;
  if (G.reload > 0 || G.shells <= 0) { tone(900, 0.03, 'square', 0.08); return; }
  G.shells--; G.shots++; G.recoil = 1; G.flashT = 0.08;
  noise(0.3, 0.9, { f: 1200, to: 200, type: 'lowpass' }); tone(70, 0.25, 'sine', 0.5, 40); shake(S, 0.35); Hub.vibrate(20);
  const R = GUNS[G.mode === 'net' ? 0 : gun][3] * Math.sqrt(G.D.win);
  let any = false;
  for (const d of G.discs) {
    if (d.hit || d.gone) continue;
    const vis = d.type !== 'flip' || Math.abs(Math.cos(d.t * 3 + d.flipPh)) > 0.25;
    const dist = Math.hypot(d.x - x, d.y - y), rr = R + DISC[d.type].r * 0.6;
    if (dist > rr || !vis) continue;
    d.hit = 1; any = true;
    if (d.type === 'dove') { G.score = Math.max(0, G.score + DISC.dove.pts); P.text(d.x, d.y - 20, T('Ôi bồ câu!', 'Not the dove!'), '#ff8a8a', 16); sfx.bad(); P.burst(d.x, d.y, ['#fff', '#ddd'], 14, 120, { g: 100, life: 0.8, r: 2.5, drag: 2 }); continue; }
    const smoke = dist < rr * 0.38, pts = DISC[d.type].pts * (smoke ? 2 : 1) * (1 + Math.floor(G.combo / 5) * 0.5);
    G.hits++; G.combo++; G.best = Math.max(G.best, G.combo); G.score += Math.round(pts);
    if (G.mode === 'duel') G.ps[G.turn]++;
    CAR.add('hits'); if (d.type === 'gold') Hub.unlock('gold'); if (G.combo >= 20) Hub.unlock('combo20'); if (smoke) CAR.add('smoke'); if (d.type === 'rabbit') CAR.add('rabbit');
    if (smoke) { for (let k = 0; k < 14; k++) P.add({ x: d.x + rand(-8, 8), y: d.y + rand(-8, 8), vx: rand(-40, 40), vy: rand(-40, 10), life: rand(0.6, 1.1), r: rand(5, 10), c: d.type === 'gold' ? 'rgba(255,215,100,.7)' : 'rgba(240,140,70,.55)', drag: 2, grow: 1.5 }); P.text(d.x, d.y - 24, T('Tan thành khói! ', 'Smoke! ') + '+' + Math.round(pts), '#ffd166', 16); }
    else { P.text(d.x, d.y - 24, '+' + Math.round(pts), '#fff', 15); }
    for (let k = 0; k < 9; k++) P.add({ x: d.x, y: d.y, vx: rand(-160, 160) + d.vx * 0.3, vy: rand(-200, 40) + d.vy * 0.2, g: 700, life: rand(0.6, 1.1), r: rand(2, 4), shape: 's', c: d.type === 'gold' ? '#ffd166' : pick(['#f26b38', '#d9531e', '#222']), vr: rand(-15, 15), drag: 0.3 });
    tone(smoke ? 1200 : 900, 0.06, 'triangle', 0.12);
  }
  if (any && G.round.length === 2 && G.round.every((d) => d.hit)) { CAR.add('double'); Hub.unlock('double'); P.text(S.W / 2, S.H * 0.24, T('Hạ gọn đĩa đôi!', 'Clean double!'), '#9fffcf', 20); sfx.coin(); }
  if (!any) P.ring(x, y, 'rgba(255,255,255,.6)', R, 0.25, 2);
  if (G.shells <= 0) G.reload = 0.75 / G.D.spd;
}
function discGone(d) {
  if (d.hit || d.type === 'dove' || d.missed) return;
  d.missed = 1; G.misses++; G.combo = 0; G.pmiss++;
  if (G.mode === 'endless') { G.lives--; P.text(clamp(d.x, 40, S.W - 40), S.H * 0.3, T('Trượt!', 'Lost!'), '#ff8a8a', 18); sfx.bad(); if (G.lives <= 0) end(); }
}
function nextRound() {
  if (G.mode === 'duel' && G.pull >= G.pl.pulls) return end();
  if ((G.mode === 'camp' || G.mode === 'net') && G.pull >= G.pl.pulls) return end();
  if (G.mode === 'duel') { G.turn = G.pull % 2; G.turnMsg = 1.2; }
  G.wait = rand(0.6, 1.2); G.shells = 2; G.reload = 0;
}
function end() {
  if (G.over) return; G.over = true;
  if (G.mode === 'net') { NET.prog({ s: G.hits, p: G.pull }); NET.done({ s: G.hits, p: G.score }); return; }
  const g0 = G;
  setTimeout(() => {
    if (G !== g0) return;
    if (G.mode !== 'duel') G.score = Math.round(G.score * G.D.sc); const cl = CAR.end(G.score / 12 * G.D.xp);
    if (G.mode === 'camp') {
      const total = G.hits + G.misses, won = G.hits >= G.pl.need, stars = won ? (G.misses === 0 ? 3 : G.hits >= G.pl.need + 3 ? 2 : 1) : 0;
      if (won) { L.set(G.lv, stars, G.score, G.di); Hub.unlock('first'); if (G.misses === 0) { CAR.add('perfect'); Hub.unlock('flawless'); } if (L.get(RANGES - 1) > 0) Hub.unlock('all'); Hub.saveScore(L.total(), { mode: 'camp' }); }
      res = { won, stars, title: won ? T('Xạ thủ cừ khôi!', 'Sharpshooter!') : T('Chưa đủ đĩa', 'Not enough breaks'), sub: T('Trường bắn ', 'Range ') + (G.lv + 1) + ' · ' + G.hits + '/' + total + T(' đĩa (cần ', ' clays (need ') + G.pl.need + ')', score: fmt(G.score), lines: [DF.line(G.di), T('Chuỗi: ', 'Streak: ') + G.best + ' · ' + T('Phát bắn: ', 'Shots: ') + G.shots].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#34495e', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Lại', 'Retry'), color: '#3d7ea6', icon: icons.retry, def: !won || G.lv >= RANGES - 1, on: () => start('camp', G.lv) }];
      if (won && G.lv < RANGES - 1) res.buttons.push({ id: 'r-next', label: T('Tiếp', 'Next'), color: '#e76f51', icon: icons.next, def: true, on: () => { sel = G.lv + 1; Hub.set('sel', sel); start('camp', sel); } });
    } else if (G.mode === 'endless') {
      const prev = Hub.best('endless') || 0, rec = G.score > prev; Hub.saveScore(G.score, { mode: 'endless' }); if (G.hits >= 100) Hub.unlock('hundred');
      res = { won: rec, title: rec ? T('Kỷ lục mới!', 'New record!') : T('Hết lượt', 'Run over'), sub: G.hits + T(' đĩa · Kỷ lục: ', ' clays · Best: ') + fmt(Math.max(prev, G.score)), score: fmt(G.score), lines: [T('Chuỗi: ', 'Streak: ') + G.best].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#34495e', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Chơi lại', 'Play again'), color: '#e76f51', icon: icons.retry, def: true, on: () => start('endless') }];
    } else {
      Hub.unlock('duel'); const w = G.ps[0] === G.ps[1] ? -1 : G.ps[0] > G.ps[1] ? 0 : 1;
      res = { won: true, title: w < 0 ? T('Hoà!', 'Draw!') : T('Xạ thủ ' + (w + 1) + ' thắng!', 'Shooter ' + (w + 1) + ' wins!'), sub: T('8 lượt mỗi người', '8 pulls each'), score: G.ps[0] + ' – ' + G.ps[1], lines: [T('Số đĩa bắn vỡ', 'Clays broken')] };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#34495e', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#e76f51', icon: icons.retry, def: true, on: () => start('duel') }];
    }
    resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (res.won ? sfx.win : sfx.lose)();
  }, 700);
}
function toMenu() { scene = 'menu'; G = null; S.nav = true; S.focusId = null; }

function update(dt) {
  P.update(dt);
  for (const c of clouds) { c.x += c.v * dt; if (c.x > 1.3) c.x = -0.3; }
  if (scene === 'result') resT += dt;
  // ngắm bằng phím / tay cầm
  const kx = (S.held.has('ArrowRight') || S.held.has('KeyD') ? 1 : 0) - (S.held.has('ArrowLeft') || S.held.has('KeyA') ? 1 : 0), ky = (S.held.has('ArrowDown') || S.held.has('KeyS') ? 1 : 0) - (S.held.has('ArrowUp') || S.held.has('KeyW') ? 1 : 0);
  if (kx || ky) { aim.x = clamp(aim.x + kx * 520 * dt, 0, S.W); aim.y = clamp(aim.y + ky * 520 * dt, 0, S.H); aim.on = true; }
  if (scene !== 'play' || !G) return;
  G.recoil = Math.max(0, G.recoil - dt * 6); G.flashT = Math.max(0, G.flashT - dt); if (G.turnMsg) G.turnMsg = Math.max(0, G.turnMsg - dt);
  if (G.intro > 0) { G.intro -= dt; return; }
  if (G.over) return;
  G.t += dt;
  if (G.mode === 'net') NET.prog({ s: G.hits, p: G.pull });
  if (G.reload > 0) { G.reload -= dt; if (G.reload <= 0) { G.shells = 2; tone(600, 0.05, 'square', 0.1); tone(800, 0.05, 'square', 0.1, null, 0.08); } }
  const g = geo(), wind = G.pl.wind * 60;
  for (const d of G.discs) {
    d.t += dt; if (d.hit) { d.gone = 1; continue; }
    if (d.type === 'rabbit') { d.x += d.vx * dt; d.bounce -= dt; if (d.bounce <= 0) { d.bounce = rand(0.3, 0.7); d.vy = -rand(80, 160); } d.vy += 900 * dt; d.y = Math.min(g.gy - 8, d.y + d.vy * dt); }
    else { d.vx += wind * dt; d.vy += d.g * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    d.rot += d.vr * dt;
    if (d.x < -60 || d.x > S.W + 60 || (d.y > g.gy + 10 && d.vy > 0 && d.type !== 'rabbit')) { d.gone = 1; discGone(d); if (G.over) return; }
  }
  G.discs = G.discs.filter((d) => !d.gone);
  const active = G.discs.some((d) => d.type !== 'dove');
  if (!active) { if (G.wait > 0) { G.wait -= dt; if (G.wait <= 0 && !(G.mode !== 'endless' && G.pull >= G.pl.pulls)) launch(); else if (G.wait <= 0) end(); } else if (G.pull > 0) nextRound(); else G.wait = 0.3; }
  if (G.autoplay && G.shells > 0 && G.reload <= 0) { const d = G.discs.find((x) => !x.hit && x.type !== 'dove' && x.t > 0.25 && (x.type !== 'flip' || Math.abs(Math.cos(x.t * 3 + x.flipPh)) > 0.3)); if (d && Math.random() < 0.15) shoot(d.x, d.y); }
}

// ---------- Vẽ ----------
function scenery(th) {
  const g = geo(), W = S.W, H = S.H;
  const sky = ctx.createLinearGradient(0, 0, 0, g.gy); sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, g.gy);
  ctx.fillStyle = 'rgba(255,250,220,.9)'; ctx.beginPath(); ctx.arc(W * 0.82, H * 0.14, 24, 0, TAU); ctx.fill();
  for (const c of clouds) { const x = c.x * W, y = c.y * H; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x, y, 24 * c.s, 0, TAU); ctx.arc(x + 26 * c.s, y + 6, 18 * c.s, 0, TAU); ctx.arc(x - 26 * c.s, y + 6, 16 * c.s, 0, TAU); ctx.fill(); }
  ctx.fillStyle = th.hill2; ctx.beginPath(); ctx.moveTo(0, g.gy); for (let x = 0; x <= W; x += 30) ctx.lineTo(x, g.gy - 70 - Math.sin(x * 0.01) * 30 - Math.sin(x * 0.027 + 2) * 14); ctx.lineTo(W, g.gy); ctx.fill();
  ctx.fillStyle = th.hill; ctx.beginPath(); ctx.moveTo(0, g.gy); for (let x = 0; x <= W; x += 30) ctx.lineTo(x, g.gy - 36 - Math.sin(x * 0.014 + 1) * 18); ctx.lineTo(W, g.gy); ctx.fill();
  // hàng cây
  for (let x = 20; x < W; x += 54) { const h2 = 28 + (x * 7 % 13); ctx.fillStyle = '#3d7a3a'; ctx.beginPath(); ctx.moveTo(x, g.gy - 30 - h2); ctx.lineTo(x - 12, g.gy - 26); ctx.lineTo(x + 12, g.gy - 26); ctx.fill(); }
  ctx.fillStyle = th.grass; ctx.fillRect(0, g.gy, W, H - g.gy);
  ctx.fillStyle = 'rgba(0,0,0,.06)'; for (let y = g.gy + 10; y < H; y += 22) ctx.fillRect(0, y, W, 10);
  // nhà ném đĩa
  for (const [h, hh] of [[g.hl, 70], [g.hr, 46]]) { ctx.fillStyle = '#8d6e63'; ctx.fillRect(h.x - 22, h.y - 6, 44, g.gy - h.y + 6); ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.moveTo(h.x - 28, h.y - 4); ctx.lineTo(h.x, h.y - 24); ctx.lineTo(h.x + 28, h.y - 4); ctx.fill(); ctx.fillStyle = '#222'; ctx.fillRect(h.x - 9, h.y + 4, 18, 10); void hh; }
}
function disc(d) {
  ctx.save(); ctx.translate(d.x, d.y);
  if (d.type === 'dove') { const f = Math.sin(d.t * 14); ctx.scale(d.vx < 0 ? -1 : 1, 1); ctx.fillStyle = '#f4f4f8'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 7, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(12, -4, 5, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.moveTo(16, -4); ctx.lineTo(21, -3); ctx.lineTo(16, -2); ctx.fill(); ctx.fillStyle = '#dde'; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, -16 * f); ctx.lineTo(8, 0); ctx.fill(); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(13, -5, 1.2, 0, TAU); ctx.fill(); ctx.restore(); return; }
  const D = DISC[d.type], r = D.r;
  let sy = 0.45 + 0.15 * Math.sin(d.rot);
  if (d.type === 'flip') sy = Math.abs(Math.cos(d.t * 3 + d.flipPh)) * 0.7;
  ctx.rotate(Math.atan2(d.vy, d.vx) * 0.25);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(1, 3, r, Math.max(1.5, r * sy), 0, 0, TAU); ctx.fill();
  const col = d.type === 'gold' ? ['#ffe08a', '#d9a400'] : d.type === 'mini' ? ['#ff9a6b', '#d04a1e'] : ['#ff8a4c', '#c8451a'];
  const gr = ctx.createLinearGradient(0, -r * sy, 0, r * sy); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, r, Math.max(1.2, r * sy), 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-r * 0.2, -r * sy * 0.3, r * 0.5, Math.max(0.6, r * sy * 0.3), 0, 0, TAU); ctx.fill();
  if (d.type === 'gold') { ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 10; ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.shadowBlur = 0; }
  ctx.restore();
}
function barrel() {
  // nòng súng nhìn từ góc người bắn, chĩa theo tâm ngắm
  const bx = S.W / 2 + 40, by = S.H + 30, ax = aim.on ? aim.x : S.W / 2, ay = aim.on ? aim.y : S.H * 0.4, a = Math.atan2(ay - by, ax - bx), rc = G ? G.recoil : 0;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(a); ctx.translate(-rc * 16, 0);
  const len = Math.min(220, S.H * 0.42);
  ctx.fillStyle = '#5a3a24'; ctx.beginPath(); ctx.roundRect(-40, -18, 90, 36, 10); ctx.fill();
  const gc = gun >= 4 ? ['#ffe08a', '#b8860b'] : gun >= 2 ? ['#e0e6ee', '#7a8494'] : ['#6b7280', '#2b2f36'];
  const gr = ctx.createLinearGradient(0, -12, 0, 12); gr.addColorStop(0, gc[0]); gr.addColorStop(1, gc[1]);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(40, -11, len, 10, 4); ctx.roundRect(40, 1, len, 10, 4); ctx.fill();
  if (G && G.flashT > 0) { ctx.fillStyle = 'rgba(255,220,120,.95)'; ctx.beginPath(); ctx.moveTo(40 + len, -14); ctx.lineTo(40 + len + 40, 0); ctx.lineTo(40 + len, 14); ctx.fill(); }
  ctx.restore();
}
function crosshair() {
  if (!aim.on) return;
  const R = GUNS[gun][3] * Math.sqrt(G ? G.D.win : 1);
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(aim.x, aim.y, R, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(aim.x, aim.y, R + 2, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(aim.x, aim.y, 2.5, 0, TAU); ctx.fill();
}
function render() {
  if (scene === 'menu') return menu();
  if (!G) return;
  const th = THEMES[G.pl.theme % THEMES.length];
  ctx.save(); ctx.translate(S.fx.sx, S.fx.sy);
  scenery(th);
  for (const d of G.discs) disc(d);
  ctx.restore();
  P.draw(ctx);
  barrel(); crosshair();
  // HUD
  S.rr(64, 12, S.W - 76, 44, 14, 'rgba(10,20,40,.6)');
  if (G.mode === 'net') { const o = NET.opp || {}; S.text(T('Bạn ', 'You ') + G.hits, 80, 26, { size: 15, align: 'left', color: NET.color(NET.me) }); S.text(NET.realName(NET.them) + ' ' + (o.s | 0), 80, 44, { size: 12, align: 'left', color: NET.color(NET.them), maxW: S.W * 0.32 - 70 }); S.text(T('Lượt ', 'Pull ') + Math.min(G.pull, G.pl.pulls) + '/' + G.pl.pulls, S.W / 2 + 20, 34, { size: 13, color: 'rgba(255,255,255,.8)' }); S.text(fmt(G.score), S.W - 22, 34, { size: 20, align: 'right' }); }
  else if (G.mode === 'duel') { S.text(T('Xạ thủ ', 'Shooter ') + (G.turn + 1), 80, 34, { size: 15, align: 'left', color: G.turn ? '#8fd0ff' : '#ffb38a' }); S.text(G.ps[0] + ' – ' + G.ps[1], S.W - 22, 34, { size: 20, align: 'right' }); S.text(T('Lượt ', 'Pull ') + Math.min(G.pull, G.pl.pulls) + '/' + G.pl.pulls, S.W / 2 + 20, 34, { size: 13, color: 'rgba(255,255,255,.8)' }); }
  else {
    S.text(fmt(G.score), S.W - 22, 34, { size: 20, align: 'right' });
    if (G.mode === 'camp') { S.text(G.hits + '/' + G.pl.need, 80, 34, { size: 17, align: 'left', color: G.hits >= G.pl.need ? '#9fffcf' : '#fff' }); S.text(T('Lượt ', 'Pull ') + Math.min(G.pull, G.pl.pulls) + '/' + G.pl.pulls, S.W / 2 + 10, 34, { size: 13, color: 'rgba(255,255,255,.8)' }); }
    else { for (let k = 0; k < (G.pl.lives || 5); k++) { ctx.fillStyle = k < G.lives ? '#ff8a4c' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.ellipse(86 + k * 20, 34, 8, 4, 0, 0, TAU); ctx.fill(); } S.text(G.hits + T(' đĩa', ' clays'), S.W / 2 + 10, 34, { size: 14 }); }
  }
  if (G.combo >= 3) S.text(T('Chuỗi ', 'Streak ') + G.combo, S.W - 22, 72, { size: 13, align: 'right', color: '#fff', stroke: 'rgba(0,0,0,.4)' });
  // đạn
  for (let k = 0; k < 2; k++) { const x = S.W - 34 - k * 22, y = S.H - 44, on = k < G.shells && G.reload <= 0; ctx.fillStyle = on ? '#d62828' : 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.roundRect(x - 7, y - 16, 14, 26, 3); ctx.fill(); ctx.fillStyle = on ? '#d4a017' : 'rgba(0,0,0,.2)'; ctx.fillRect(x - 7, y + 6, 14, 8); }
  if (G.reload > 0) S.text(T('Nạp đạn…', 'Reloading…'), S.W - 46, S.H - 74, { size: 12, color: '#fff', stroke: 'rgba(0,0,0,.5)' });
  if (G.pl.wind && G.mode === 'camp') S.text(T('Gió ', 'Wind ') + (G.pl.wind > 0 ? '→' : '←') + ' ' + Math.max(1, Math.abs(Math.round(G.pl.wind * 10))), 80, 72, { size: 12, align: 'left', color: '#fff', stroke: 'rgba(0,0,0,.4)' });
  if (G.turnMsg) S.text(T('Lượt xạ thủ ', 'Shooter ') + (G.turn + 1), S.W / 2, S.H * 0.3, { size: 26, color: G.turn ? '#8fd0ff' : '#ffb38a', stroke: 'rgba(0,0,0,.5)' });
  if (scene === 'play' && !G.over && G.mode !== 'net') S.btn({ id: 'home', x: 12, y: 12, w: 44, h: 44, r: 12, color: '#34495e', icon: icons.home, focus: false, on: toMenu });
  if (G.intro > 0) { S.text(G.mode === 'camp' ? T('Trường bắn ', 'Range ') + (G.lv + 1) : G.mode === 'duel' || G.mode === 'net' ? T('Thi bắn đĩa!', 'Shoot-off!') : T('Bắn đến hết', 'Survival'), S.W / 2, S.H * 0.3, { size: 34, color: '#fff', stroke: '#1d3557' }); S.text(Hub.isTouch ? T('Chạm thẳng vào đĩa để bắn', 'Tap right on a clay to shoot') : T('Nhấp vào đĩa · phím mũi tên + Space cũng được', 'Click a clay · arrows + Space also work'), S.W / 2, S.H * 0.3 + 34, { size: 13, color: '#fff', stroke: 'rgba(0,0,0,.6)', maxW: S.W - 30 }); }
  if (scene === 'result' && res) resultCard(S, res, resT);
}
function menu() {
  const wide = S.W > S.H * 1.15, th = THEMES[plan(sel).theme % 3];
  scenery(th);
  ctx.fillStyle = 'rgba(10,25,50,.35)'; ctx.fillRect(0, 0, S.W, S.H);
  const col = wide ? Math.min(380, S.W * 0.46) : Math.min(400, S.W - 24), lx = wide ? S.W * 0.27 - col / 2 + 10 : S.W / 2 - col / 2, rx = wide ? S.W * 0.73 - col / 2 - 10 : lx, lcx = wide ? S.W * 0.27 : S.W / 2;
  if (wide) { const t = (S.t % 2.2) / 2.2; disc({ type: 'std', x: lerp(40, S.W * 0.5, t), y: 260 - Math.sin(t * Math.PI) * 120, rot: S.t * 8, t: S.t, vx: 1, vy: 0 }); }
  S.text(T('BẮN ĐĨA', 'SKEET'), lcx, wide ? 56 : 46, { size: wide ? 46 : 38, color: '#fff', stroke: '#c8451a', sw: 9 });
  S.text(T('BAY', 'RANGE'), lcx, wide ? 98 : 84, { size: wide ? 28 : 24, color: '#ffd166', stroke: '#1d3557', sw: 6 });
  let y = wide ? 26 : 108;
  const tabs = [['camp', 'Trường bắn', 'Ranges'], ['endless', 'Sinh tồn', 'Survival'], ['duel', '2 người', '2 players']].concat(NET.supported ? [['net', '🌐 Online', '🌐 Online']] : []), tw = (col - 6 * (tabs.length - 1)) / tabs.length;
  tabs.forEach(([id, vi, en], k) => S.btn({ id: 't-' + id, x: rx + k * (tw + 6), y, w: tw, h: 40, r: 12, label: T(vi, en), size: 14, color: tab === id ? '#e76f51' : '#34495e', on: () => { tab = id; Hub.set('tab', id); } }));
  y += 54; const bottom = S.H - 16;
  if (tab === 'camp') {
    const pl = plan(sel);
    S.text(T('Trường bắn ', 'Range ') + (sel + 1) + ' / ' + RANGES + '  ·  ★ ' + L.total() + '/' + RANGES * 3, rx + col / 2, y + 6, { size: 14, color: '#fff', stroke: 'rgba(0,0,0,.4)' }); y += 20;
    const avail = bottom - y - 66 - 64 - (wide ? 0 : 150);
    y += levelGrid(S, L, rx, y, col, Math.max(80, avail), sel, (i) => { sel = i; Hub.set('sel', i); }, { cols: 6, rows: 5, boss: (i) => i % 5 === 4, color: '#3d7ea6', bossColor: '#e76f51' }) + 6;
    S.panel(rx, y, col, 54, { r: 14, fill: 'rgba(10,20,40,.85)', blur: 8, oy: 2 });
    S.text(T('Vỡ ', 'Break ') + pl.need + T(' đĩa trong ', ' clays in ') + pl.pulls + T(' lượt', ' pulls') + (pl.dbl > 0.2 ? T(' · nhiều đĩa đôi', ' · many doubles') : ''), rx + col / 2, y + 18, { size: 12.5, color: '#fff', maxW: col - 20 });
    const nw = Object.keys(DISC).find((k) => DISC[k].from === sel && sel > 0);
    S.text(nw ? '✦ ' + T('Mới: ', 'New: ') + T(DISC[nw].vi, DISC[nw].en) : sel === 12 ? '✦ ' + T('Mới: gió đẩy đĩa', 'New: wind pushes clays') : T('Trúng tâm = tan thành khói (×2)', 'Dead centre = smoke ball (×2)'), rx + col / 2, y + 38, { size: 11.5, color: nw || sel === 12 ? '#ffd166' : 'rgba(255,255,255,.7)', maxW: col - 20, weight: 700 });
    y += 64;
    if (!wide) CAR.draw(S, rx, y, col, { acc: '#e76f51' });
    DF.btn(S, rx + col * 0.28 + 6, bottom - 54, col * 0.26, 52);
    S.btn({ id: 'gun', x: rx, y: bottom - 54, w: col * 0.28, h: 52, r: 16, label: T('Súng', 'Gun'), sub: T(GUNS[gun][0], GUNS[gun][1]), color: '#34495e', size: 14, on: cycleGun });
    S.btn({ id: 'go', x: rx + col * 0.54 + 12, y: bottom - 54, w: col * 0.46 - 12, h: 52, r: 16, label: T('Ném đĩa!', 'Pull!'), sub: T('Trường bắn ', 'Range ') + (sel + 1), color: '#e76f51', def: true, icon: icons.play, on: () => start('camp', sel) });
  } else if (tab === 'endless') {
    S.panel(rx, y, col, 120, { fill: 'rgba(10,20,40,.85)' });
    S.text(T('Đĩa bay không ngừng, nhanh dần.', 'Endless clays, faster and faster.'), rx + col / 2, y + 24, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('Để lọt 5 đĩa là hết lượt.', 'Let 5 escape and it\'s over.'), rx + col / 2, y + 44, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('Kỷ lục: ', 'Best: ') + fmt(Hub.best('endless') || 0), rx + col / 2, y + 84, { size: 19, color: '#ffd166' });
    if (!wide) CAR.draw(S, rx, y + 134, col, { acc: '#e76f51' });
    DF.btn(S, rx, bottom - 54, col * 0.36, 52);
    S.btn({ id: 'go', x: rx + col * 0.36 + 10, y: bottom - 54, w: col * 0.64 - 10, h: 52, r: 16, label: T('Bắt đầu', 'Start'), color: '#e76f51', def: true, icon: icons.play, on: () => start('endless') });
  } else if (tab === 'net') {
    S.panel(rx, y, col, 150, { fill: 'rgba(10,20,40,.85)' });
    [T('Thi bắn với bạn bè, mỗi người', 'Shoot-off with a friend, each on'), T('một máy, bắn cùng lúc.', 'their own device, at the same time.'), T('Cùng 10 lượt đĩa giống hệt nhau.', 'The same 10 pulls for both.'), T('Vỡ nhiều đĩa hơn thì thắng!', 'Most clays broken wins!')].forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k === 3 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Tạo / vào phòng', 'Create / join room'), color: '#3a7bd5', def: true, icon: icons.play, on: () => NET.open() });
  } else {
    S.panel(rx, y, col, 150, { fill: 'rgba(10,20,40,.85)' });
    [T('Hai xạ thủ thay phiên bắn,', 'Two shooters take turns,'), T('mỗi người 8 lượt ném đĩa.', '8 pulls each.'), T('Bên dưới ghi tên người đang bắn.', 'The HUD shows whose turn it is.'), T('Vỡ nhiều đĩa hơn thì thắng!', 'Most clays broken wins!')].forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k === 3 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Thi bắn!', 'Shoot-off!'), color: '#e76f51', def: true, icon: icons.play, on: () => start('duel') });
  }
  if (wide) CAR.draw(S, lx, S.H - 152, col, { acc: '#e76f51' });
}
function cycleGun() { const own = GUNS.map((g, k) => k).filter((k) => CAR.has(GUNS[k][2])); gun = own[(own.indexOf(gun) + 1) % own.length]; Hub.set('gun', gun); if (own.length < 2) Hub.toast(T('Lên cấp 3 để mở súng mới', 'Reach level 3 for a new gun')); }
// ---------- Điều khiển ----------
S.cursor = 'crosshair';
S.handlers.down = (x, y) => { aim.x = x; aim.y = y; aim.on = true; shoot(x, y); };
S.handlers.move = (x, y) => { aim.x = x; aim.y = y; aim.on = true; };
S.handlers.hover = (x, y) => { aim.x = x; aim.y = y; aim.on = true; };
S.handlers.key = (c) => { if (['Space', 'Enter', 'KeyF', 'KeyJ'].includes(c)) shoot(aim.x, aim.y); };
S.handlers.pad = (a) => { if (a === 'a') shoot(aim.x, aim.y); const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[a]; if (d) { aim.on = true; aim.x = clamp(aim.x + d[0] * 36, 0, S.W); aim.y = clamp(aim.y + d[1] * 36, 0, S.H); } };
Hub.on('restart', () => { if (NET.active) { if (NET.playing) Hub.toast(T('Đang thi online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } if (G) start(G.mode, G.lv); else if (tab !== 'net') start(tab, sel); });
// ---------- [w25] Online: hai xạ thủ bắn cùng lúc trên máy mình, cùng 10 lượt đĩa (cùng hạt giống); gửi số đĩa vỡ cho bên kia ----------
let netSeed = 1;
const NET = createOnline({
  title: T('Bắn Đĩa Bay', 'Skeet Range'), kind: 'race', colors: ['#ffb38a', '#8fd0ff'], hud: { pos: 'bottom', off: 4 },
  hint: T('Cùng 10 lượt đĩa giống hệt nhau. Vỡ nhiều đĩa hơn thắng (bằng nhau thì so điểm).', 'The same 10 pulls for both. Most clays wins (ties go to points).'),
  oppText: (p) => (p.done ? T('xong', 'done') + ' · ' : '') + (p.s | 0) + T(' đĩa', ' clays') + (p.done ? '' : ' · ' + T('lượt ', 'pull ') + (p.p | 0) + '/10'),
  judge: (a, b) => { const sa = (a.s | 0) * 100000 + (a.p | 0), sb = (b.s | 0) * 100000 + (b.p | 0); return { win: sa === sb ? -1 : sa > sb ? 0 : 1, lines: [(a.s | 0) + ' – ' + (b.s | 0) + T(' đĩa', ' clays'), T('Điểm: ', 'Points: ') + fmt(a.p | 0) + ' – ' + fmt(b.p | 0)] }; },
  onEnter: () => { tab = 'net'; if (scene !== 'menu') toMenu(); },
  onStart: (m) => { netSeed = m.seed; start('net'); },
  onBack: () => { if (G && G.mode === 'net') NET.prog({ s: G.hits, p: G.pull }); },
  onEnd: () => { if (G) G.over = true; },
  onOppGone: () => { if (G) G.over = true; },
  onExit: () => toMenu()
});
Hub.onBack(() => { if (scene === 'result') { toMenu(); return true; } });
run(S, update, render);
window.__t = { get scene() { return scene; }, get G() { return G; }, start, shoot, toMenu, L, NET, win() { if (G) { G.hits = G.pl.need + 3; end(); } } };
if (window.__t) window.__t.DF = DF;
