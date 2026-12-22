// Đập Muỗi Đêm Hè – bảo vệ giấc ngủ của ông: đập muỗi đang bay, đừng đập mạnh lên người ông, đừng để muỗi đốt. Tay, vỉ đập ruồi, vợt muỗi điện.
import { Hub, T, stage, run, particles, sfx, tone, noise, shake, hitstop, flash, ease, clamp, lerp, rand, pick, TAU, fmt, star, career, levels, levelGrid, resultCard, icons, shade, difficulty } from './ak.js';
import { createOnline } from './net2p.js';

const S = stage({ base: 420 }), ctx = S.ctx, P = particles(600);
const NIGHTS = 30;
const BUGS = {
  mos: { vi: 'Muỗi', en: 'Mosquito', sp: 70, hp: 1, pts: 10, bite: 1, from: 0 },
  tiger: { vi: 'Muỗi vằn (nhanh, lượn)', en: 'Tiger mosquito (fast, zigzag)', sp: 130, hp: 1, pts: 20, bite: 1, from: 3 },
  fly: { vi: 'Ruồi (không đốt, nhiều điểm)', en: 'Fly (no bite, bonus)', sp: 110, hp: 1, pts: 15, bite: 0, from: 2 },
  fat: { vi: 'Muỗi bự (2 nhát)', en: 'Fat mosquito (2 hits)', sp: 50, hp: 2, pts: 30, bite: 1, from: 6 },
  firefly: { vi: 'Đom đóm – đừng đập!', en: 'Firefly – don\'t swat!', sp: 40, hp: 1, pts: -30, bite: 0, from: 8 },
  swarm: { vi: 'Bầy muỗi nhỏ', en: 'Mini swarm', sp: 90, hp: 1, pts: 8, bite: 1, from: 12 }
};
const TOOLS = [
  { id: 'hand', vi: 'Tay', en: 'Hand', r: 30, cd: 0.16, night: 0 },
  { id: 'swat', vi: 'Vỉ đập', en: 'Swatter', r: 46, cd: 0.28, night: 3 },
  { id: 'racket', vi: 'Vợt điện', en: 'Zapper', r: 34, cd: 0, night: 9 }
];
const L = levels(NIGHTS, 'nights');
const CAR = career({
  missions: [
    { id: 'k', stat: 'kills', n: [20, 40, 70, 110], vi: 'Đập {n} con muỗi', en: 'Swat {n} mosquitoes' },
    { id: 'a', stat: 'air', n: [10, 20, 35, 55], vi: 'Đập trúng {n} con đang bay', en: 'Swat {n} in mid-air' },
    { id: 'z', stat: 'zap', n: [10, 25, 45, 70], vi: 'Chích điện {n} con bằng vợt', en: 'Zap {n} with the racket' },
    { id: 'c', stat: 'combo', n: [4, 6, 8, 10], vi: 'Một nhát hạ {n} con', en: 'Hit {n} in one swat' },
    { id: 'n', stat: 'clean', n: [1, 2, 3, 5], vi: '{n} đêm không bị đốt', en: '{n} bite-free nights' }
  ],
  unlocks: [{ lv: 2, vi: 'Nhang muỗi xuất hiện nhiều hơn', en: 'More mosquito coils' }, { lv: 4, vi: 'Vỉ đập màu vàng', en: 'Golden swatter' }, { lv: 7, vi: 'Vợt điện tia xanh', en: 'Blue-spark zapper' }]
});
let scene = 'menu', tab = Hub.get('tab', 'camp'), sel = Math.min(Hub.get('sel', 0), L.reach()), G = null, res = null, resT = 0;
let mouse = { x: -99, y: -99, on: false };

const DF = difficulty();
function nightPlan(n) {
  const types = Object.keys(BUGS).filter((k) => BUGS[k].from <= n);
  return { dur: 40 + Math.min(25, n), rate: 0.55 + n * 0.06, types, biteT: Math.max(1.3, 2.8 - n * 0.05), maxBugs: 5 + Math.floor(n / 3) };
}
function room(i) {
  const n = G ? G.rooms.length : 1;
  if (n === 1) return { x: 0, y: 0, w: S.W, h: S.H };
  return S.W >= S.H ? { x: i * S.W / 2, y: 0, w: S.W / 2, h: S.H } : { x: 0, y: i ? 0 : S.H / 2, w: S.W, h: S.H / 2 };
}
// vùng người ông nằm (toạ độ trong phòng)
function sleeperBox(r) { const w = Math.min(r.w * 0.78, 360), h = Math.min(r.h * 0.22, 100); return { x: r.w / 2 - w / 2, y: r.h - h - Math.max(26, r.h * 0.07), w, h }; }
function skinSpots(r) { const b = sleeperBox(r); return [[b.x + b.w * 0.12, b.y + b.h * 0.42], [b.x + b.w * 0.42, b.y + b.h * 0.3], [b.x + b.w * 0.92, b.y + b.h * 0.55], [b.x + b.w * 0.66, b.y + b.h * 0.25]]; }
function newRoom(i) { return { i, bugs: [], sleep: 100, kills: 0, air: 0, bites: 0, score: 0, spawnT: 1, tool: 0, cd: 0, swing: null, decals: [], coil: 0, bat: 1, zapping: false, wake: 0, snore: 0, combo: 0 }; }
function start(mode, n = 0) {
  CAR.begin(); P.clear();
  const pl = mode === 'camp' ? nightPlan(n) : mode === 'endless' ? nightPlan(0) : nightPlan(8);
  const duel = mode === 'duel' || mode === 'net';
  // độ khó (w21): muỗi đến dày hơn, bay nhanh hơn, đốt nhanh & đau hơn, ông hồi giấc chậm hơn ở Khó/Ác mộng
  const D = duel ? { spd: 1, n: 1, time: 1, ramp: 1, sc: 1, xp: 1 } : DF.d;
  pl.rate *= D.n; pl.maxBugs = Math.round(pl.maxBugs * D.n); pl.biteT *= D.time;
  G = { mode, n, pl, t: 0, intro: 1.3, over: false, rooms: [], items: [], itemT: 8, D, di: duel ? 1 : DF.i };
  const k = mode === 'duel' ? 2 : 1; for (let i = 0; i < k; i++) G.rooms.push(newRoom(i));
  if (duel) G.pl.dur = 60;
  G.rooms.forEach((r) => { r.tool = availTools().length - 1 > 0 ? (duel ? 1 : 0) : 0; });
  scene = 'play'; res = null; S.nav = false; Hub.started();
}
function availTools() { if (!G || G.mode !== 'camp') return TOOLS; return TOOLS.filter((t) => t.night <= G.n); }
function spawnBug(R, r) {
  const ty = pick(G.pl.types), side = Math.random() < 0.5 ? 0 : 1;
  const mk = (dx, dy) => ({ type: ty, x: side ? r.w + 10 : -10 + dx, y: rand(r.h * 0.15, r.h * 0.6) + dy, vx: 0, vy: 0, tx: rand(30, r.w - 30), ty: rand(40, r.h * 0.65), hp: BUGS[ty].hp, t: rand(0, 9), land: null, bite: 0, fat: 0, dead: 0, wander: rand(1, 3), ph: Math.random() * TAU });
  if (ty === 'swarm') { for (let k = 0; k < 4; k++) R.bugs.push(mk(rand(-20, 20), rand(-20, 20))); }
  else R.bugs.push(mk(0, 0));
  if (Math.random() < 0.4) tone(rand(540, 640), 0.4, 'sawtooth', 0.03, rand(560, 700));
}
function swat(i, x, y) {
  if (scene !== 'play' || !G || G.over || G.intro > 0) return;
  const R = G.rooms[i], r = room(i), tl = availTools()[Math.min(R.tool, availTools().length - 1)];
  if (!R || R.cd > 0 || R.wake) return;
  if (tl.id === 'racket') { R.zapping = true; R.zx = x; R.zy = y; return; }
  R.cd = tl.cd; R.swing = { x, y, t: 1, tool: tl.id };
  let hits = 0, ffHit = false;
  for (const b of R.bugs) { if (b.dead) continue; if (Math.hypot(b.x - x, b.y - y) < tl.r + (b.type === 'fat' ? 8 : 0)) { if (b.type === 'firefly') { ffHit = true; b.dead = 1; continue; } b.hp--; if (b.hp <= 0) { kill(R, r, b, !b.land); hits++; } else { b.vx += rand(-200, 200); b.vy -= 160; sfx.hit(1.3); } } }
  // đập lên người ông?
  const sb = sleeperBox(r);
  if (x > sb.x && x < sb.x + sb.w && y > sb.y && y < sb.y + sb.h) { const d = tl.id === 'hand' ? 5 : 8; R.sleep -= d; R.snore = 0; R.jolt = 0.5; P.text(r.x + x, r.y + y - 50, T('Ối! ông giật mình', 'Ouch! Grandpa stirs'), '#ffb3b3', 14); Hub.vibrate(25); }
  if (ffHit) { R.score = Math.max(0, R.score - 30); P.text(r.x + x, r.y + y - 30, T('Tội đom đóm!', 'Poor firefly!'), '#c6ff8a', 16); sfx.bad(); }
  if (hits) { R.combo = hits; CAR.max('combo', hits); if (hits >= 3) { P.text(r.x + x, r.y + y - 40, hits + T(' con một nhát!', ' in one!'), '#ffd166', 20); Hub.unlock('triple'); } noise(0.09, 0.6, { f: 900, q: 0.8 }); tone(120, 0.1, 'sine', 0.4, 60); shake(S, 0.25 + hits * 0.05); hitstop(S, 0.04); }
  else { noise(0.07, 0.4, { f: 600, q: 0.6 }); shake(S, 0.1); }
  R.decals.push({ x, y, t: 0, kind: hits ? 'hit' : 'miss' }); if (R.decals.length > 30) R.decals.shift();
  checkWake(R);
}
function kill(R, r, b, inAir) {
  b.dead = 1; const B = BUGS[b.type]; R.kills++; R.score += B.pts * (inAir ? 2 : 1) * (b.fat ? 2 : 1);
  if (b.type !== 'fly') CAR.add('kills'); if (inAir) { R.air++; CAR.add('air'); }
  P.burst(r.x + b.x, r.y + b.y, b.fat ? ['#d62828', '#7a1010'] : ['#333', '#5a5a5a', '#d62828'], 8, 120, { g: 400, life: 0.4, r: 2 });
  P.text(r.x + b.x, r.y + b.y - 20, (inAir ? T('Trên không! ', 'Air! ') : '') + '+' + B.pts * (inAir ? 2 : 1) * (b.fat ? 2 : 1), inAir ? '#9fffcf' : '#fff', 13);
  R.decals.push({ x: b.x, y: b.y, t: 0, kind: b.fat ? 'blood' : 'splat' });
  Hub.vibrate(10);
  if (R.kills === 100) Hub.unlock('hundred');
}
function zapTick(R, r, dt) {
  if (!R.zapping) return;
  R.bat = Math.max(0, R.bat - dt * 0.45);
  if (R.bat <= 0) { R.zapping = false; P.text(r.x + R.zx, r.y + R.zy - 30, T('Hết pin!', 'Battery dead!'), '#ffb3b3', 14); return; }
  for (const b of R.bugs) { if (b.dead) continue; if (Math.hypot(b.x - R.zx, b.y - R.zy) < 36) { if (b.type === 'firefly') { b.dead = 1; R.score = Math.max(0, R.score - 30); P.text(r.x + b.x, r.y + b.y - 30, T('Tội đom đóm!', 'Poor firefly!'), '#c6ff8a', 16); sfx.bad(); continue; } b.hp = 0; kill(R, r, b, !b.land); CAR.add('zap'); noise(0.12, 0.5, { f: 4000, q: 6 }); tone(1800, 0.1, 'square', 0.1, 600); flash(S, CAR.has(7) ? '#8fd0ff' : '#fff6a0', 0.25); P.burst(r.x + b.x, r.y + b.y, CAR.has(7) ? ['#8fd0ff', '#fff'] : ['#fff6a0', '#fff'], 12, 220, { g: 0, life: 0.25, shape: 'line', r: 1.5 }); } }
  const sb = sleeperBox(r);
  if (R.zx > sb.x && R.zx < sb.x + sb.w && R.zy > sb.y && R.zy < sb.y + sb.h) { R.sleep -= 20; R.zapping = false; R.jolt = 0.8; P.text(r.x + R.zx, r.y + R.zy - 40, T('Giật điện ông rồi!', 'You zapped Grandpa!'), '#ffb3b3', 16); sfx.bad(); shake(S, 0.5); checkWake(R); }
}
function checkWake(R) { if (R.sleep <= 0 && !R.wake) { R.sleep = 0; R.wake = 1; sfx.lose(); if (G.mode === 'net') { G.over = true; NET.done({ s: R.score, k: R.kills, w: 1 }); return; } if (G.mode === 'duel') { G.rooms.forEach((x) => { if (x !== R) x.score += 100; }); } end(); } }
function end() {
  if (G.over) return; G.over = true;
  const g0 = G;
  setTimeout(() => {
    if (G !== g0) return;
    const R = G.rooms[0]; if (G.mode !== 'duel') R.score = Math.round(R.score * G.D.sc); const cl = CAR.end(R.score / 10 * G.D.xp);
    if (G.mode === 'camp') {
      const won = !R.wake, stars = won ? (R.sleep >= 70 ? 3 : R.sleep >= 40 ? 2 : 1) : 0;
      if (won) { L.set(G.n, stars, R.score, G.di); Hub.unlock('first'); if (R.bites === 0) { CAR.add('clean'); Hub.unlock('nobite'); } if (G.n >= 9) Hub.unlock('ten'); if (L.get(NIGHTS - 1) > 0) Hub.unlock('all'); Hub.saveScore(L.total(), { mode: 'camp' }); }
      res = { won, stars, title: won ? T('Trời sáng rồi!', 'Morning came!') : T('Ông tỉnh giấc!', 'Grandpa woke up!'), sub: T('Đêm ', 'Night ') + (G.n + 1) + ' · ' + T('Giấc ngủ ', 'Sleep ') + Math.round(R.sleep) + '%', score: fmt(R.score), lines: [DF.line(G.di), T('Đập: ', 'Swatted: ') + R.kills + ' · ' + T('Trên không: ', 'Mid-air: ') + R.air + ' · ' + T('Bị đốt: ', 'Bites: ') + R.bites].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2b2d42', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Lại', 'Retry'), color: '#4361ee', icon: icons.retry, def: !won || G.n >= NIGHTS - 1, on: () => start('camp', G.n) }];
      if (won && G.n < NIGHTS - 1) res.buttons.push({ id: 'r-next', label: T('Đêm tiếp', 'Next'), color: '#f77f00', icon: icons.next, def: true, on: () => { sel = G.n + 1; Hub.set('sel', sel); start('camp', sel); } });
    } else if (G.mode === 'endless') {
      const prev = Hub.best('endless') || 0, rec = R.score > prev; Hub.saveScore(R.score, { mode: 'endless' }); if (G.t >= 180) Hub.unlock('allnight');
      res = { won: rec, title: rec ? T('Kỷ lục mới!', 'New record!') : T('Ông tỉnh giấc!', 'Grandpa woke up!'), sub: T('Trụ được ', 'Lasted ') + Math.floor(G.t) + 's · ' + T('Kỷ lục: ', 'Best: ') + fmt(Math.max(prev, R.score)), score: fmt(R.score), lines: [DF.line(G.di), T('Đập: ', 'Swatted: ') + R.kills + ' · ' + T('Bị đốt: ', 'Bites: ') + R.bites].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2b2d42', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Chơi lại', 'Play again'), color: '#f77f00', icon: icons.retry, def: true, on: () => start('endless') }];
    } else {
      Hub.unlock('duel'); const a = G.rooms[0], b = G.rooms[1], w = a.score === b.score ? -1 : a.score > b.score ? 0 : 1;
      res = { won: true, title: w < 0 ? T('Hoà!', 'Draw!') : T('Người ' + (w + 1) + ' thắng!', 'Player ' + (w + 1) + ' wins!'), sub: T('60 giây đập muỗi', '60-second swat-off'), score: a.score + ' – ' + b.score, lines: [T('Đập: ', 'Swatted: ') + a.kills + ' – ' + b.kills] };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2b2d42', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#f77f00', icon: icons.retry, def: true, on: () => start('duel') }];
    }
    resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (res.won ? sfx.win : sfx.lose)();
  }, 900);
}
function toMenu() { scene = 'menu'; G = null; S.nav = true; S.focusId = null; }

// ---------- Cập nhật ----------
function update(dt) {
  P.update(dt);
  if (scene === 'result') resT += dt;
  if (scene !== 'play' || !G) return;
  if (G.intro > 0) { G.intro -= dt; return; }
  if (G.over) return;
  G.t += dt;
  if (G.mode === 'endless') { const D = G.D, tt = G.t * D.ramp; G.pl.rate = (0.6 + tt * 0.012) * D.n; G.pl.maxBugs = Math.round((5 + Math.floor(tt / 15)) * D.n); G.pl.types = Object.keys(BUGS).filter((k) => BUGS[k].from <= tt / 10); G.pl.biteT = Math.max(1.2, 2.8 - tt * 0.008) * D.time; }
  if (G.mode === 'net') { NET.prog({ s: G.rooms[0].score }); if (G.t >= G.pl.dur || (NET.opp && NET.opp.done)) { G.over = true; NET.done({ s: G.rooms[0].score, k: G.rooms[0].kills, w: 0 }); return; } }
  if (G.mode !== 'endless' && G.t >= G.pl.dur) { return end(); }
  // vật phẩm: nhang muỗi
  G.itemT -= dt; if (G.itemT <= 0) { G.itemT = CAR.has(2) ? rand(10, 16) : rand(14, 22); G.rooms.forEach((R, i) => { const r = room(i); R.item = { x: rand(40, r.w - 40), y: rand(r.h * 0.2, r.h * 0.5), t: 0 }; }); }
  G.rooms.forEach((R, i) => {
    const r = room(i), spots = skinSpots(r), slow = R.coil > 0 ? 0.45 : 1;
    R.cd = Math.max(0, R.cd - dt); R.coil = Math.max(0, R.coil - dt); R.jolt = Math.max(0, (R.jolt || 0) - dt);
    if (R.swing) { R.swing.t -= dt * 5; if (R.swing.t <= 0) R.swing = null; }
    if (!R.zapping) R.bat = Math.min(1, R.bat + dt * 0.25);
    if (R.item) { R.item.t += dt; if (R.item.t > 7) R.item = null; }
    R.snore += dt;
    if (R.sleep < 100 && !R.wake) R.sleep = Math.min(100, R.sleep + dt * 0.6 * G.D.time);
    zapTick(R, r, dt);
    R.spawnT -= dt * G.pl.rate;
    if (R.spawnT <= 0 && R.bugs.filter((b) => !b.dead).length < G.pl.maxBugs) { R.spawnT = rand(0.8, 1.6); spawnBug(R, r); }
    for (const b of R.bugs) {
      if (b.dead) { b.dead += dt; continue; }
      const B = BUGS[b.type]; b.t += dt;
      if (b.land) {
        b.bite += dt * slow; b.x = b.land[0] + Math.sin(b.t * 30) * 0.6; b.y = b.land[1];
        if (b.bite >= G.pl.biteT) { R.sleep -= (b.type === 'fat' ? 12 : 8) * (2 - G.D.time); R.bites++; b.fat = 1; b.land = null; b.vy = -80; b.tx = rand(30, r.w - 30); b.ty = rand(40, r.h * 0.5); P.text(r.x + b.x, r.y + b.y - 24, T('Chích!', 'Bite!'), '#ff6b6b', 15); tone(300, 0.15, 'triangle', 0.1, 200); R.jolt = 0.3; checkWake(R); if (G.over) return; }
        continue;
      }
      b.wander -= dt;
      if (b.wander <= 0) { b.wander = rand(0.8, 2.2); if (B.bite && !b.fat && Math.random() < 0.45) { const s = pick(spots); b.tx = s[0] + rand(-6, 6); b.ty = s[1] + rand(-4, 4); b.go = 1; } else { b.go = 0; b.tx = rand(30, r.w - 30); b.ty = rand(40, r.h * 0.7); } }
      const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy) || 1, sp = B.sp * slow * (b.fat ? 0.6 : 1) * (1 + Math.min(0.6, G.t * 0.004 * G.D.ramp)) * G.D.spd;
      const zig = b.type === 'tiger' ? Math.sin(b.t * 9 + b.ph) * 120 : Math.sin(b.t * 5 + b.ph) * 40;
      b.vx += ((dx / d) * sp - b.vx) * dt * 3 + (-dy / d) * zig * dt; b.vy += ((dy / d) * sp - b.vy) * dt * 3 + (dx / d) * zig * dt + Math.sin(b.t * 7 + b.ph) * 30 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.go && d < 8) { b.land = [b.tx, b.ty]; b.bite = 0; b.go = 0; tone(700, 0.1, 'sine', 0.04); }
      b.x = clamp(b.x, -20, r.w + 20); b.y = clamp(b.y, 10, r.h - 10);
    }
    R.bugs = R.bugs.filter((b) => !(b.dead && b.dead > 0.01));
    for (const dc of R.decals) dc.t += dt;
  });
  if (G.autoplay) G.rooms.forEach((R, i) => { const b = R.bugs.find((x) => !x.dead && x.type !== 'firefly'); if (b && R.cd <= 0 && Math.random() < 0.1) { const sb = sleeperBox(room(i)); if (!(b.x > sb.x && b.x < sb.x + sb.w && b.y > sb.y && b.y < sb.y + sb.h)) swat(i, b.x, b.y); } });
}
function grabItem(R, r, x, y) { if (R.item && Math.hypot(R.item.x - x, R.item.y - y) < 30) { R.coil = 7; R.item = null; sfx.coin(); P.text(r.x + x, r.y + y - 30, T('Nhang muỗi: muỗi chậm lại!', 'Coil: bugs slow down!'), '#9fffcf', 15); return true; } return false; }

// ---------- Vẽ ----------
function drawRoom(R, r) {
  const w = r.w, h = r.h;
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b2140'); g.addColorStop(1, '#2b2f55'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // cửa sổ trăng
  const wx = w * 0.72, wy = h * 0.08, ww = Math.min(110, w * 0.22), wh = ww * 1.1;
  ctx.fillStyle = '#0e1430'; ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = '#fdf0b5'; ctx.beginPath(); ctx.arc(wx + ww * 0.65, wy + wh * 0.3, ww * 0.16, 0, TAU); ctx.fill();
  ctx.fillStyle = '#0e1430'; ctx.beginPath(); ctx.arc(wx + ww * 0.58, wy + wh * 0.26, ww * 0.14, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 5; ctx.strokeRect(wx, wy, ww, wh); ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
  // đồng hồ treo tường: từ 22 giờ tới 6 giờ sáng
  const cr = Math.min(26, w * 0.06), cx = w * 0.3, cy = h * 0.2, prog = G && G.mode !== 'endless' ? clamp(G.t / G.pl.dur, 0, 1) : (S.t / 60) % 1, hr = 22 + prog * 8;
  ctx.fillStyle = '#e9dcc0'; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, TAU); ctx.fill(); ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#333'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; const ha = (hr % 12) / 12 * TAU - Math.PI / 2, ma = (hr % 1) * TAU - Math.PI / 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ha) * cr * 0.5, cy + Math.sin(ha) * cr * 0.5); ctx.stroke(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ma) * cr * 0.8, cy + Math.sin(ma) * cr * 0.8); ctx.stroke();
  // lịch treo + kệ
  const kx = w * 0.5, ky = h * 0.1; ctx.fillStyle = '#f4f1e8'; ctx.fillRect(kx, ky, 30, 36); ctx.fillStyle = '#d62828'; ctx.fillRect(kx, ky, 30, 10); ctx.fillStyle = '#333'; ctx.font = '900 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String((G ? G.n : 0) + 1), kx + 15, ky + 24);
  const shy = h * 0.34; ctx.fillStyle = '#6b4a2a'; ctx.fillRect(w * 0.55, shy, Math.min(120, w * 0.25), 6); ctx.fillStyle = '#8fb3d9'; ctx.fillRect(w * 0.57, shy - 22, 14, 22); ctx.fillStyle = '#d9a66b'; ctx.fillRect(w * 0.57 + 18, shy - 16, 22, 16); ctx.fillStyle = '#3a7d44'; ctx.beginPath(); ctx.arc(w * 0.57 + 56, shy - 10, 9, 0, TAU); ctx.fill();
  // đèn ngủ
  const lg = ctx.createRadialGradient(w * 0.12, h * 0.45, 4, w * 0.12, h * 0.45, Math.max(w, h) * 0.5); lg.addColorStop(0, 'rgba(255,200,120,.35)'); lg.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffcf7a'; ctx.beginPath(); ctx.moveTo(w * 0.12 - 16, h * 0.42); ctx.lineTo(w * 0.12 + 16, h * 0.42); ctx.lineTo(w * 0.12 + 10, h * 0.42 - 22); ctx.lineTo(w * 0.12 - 10, h * 0.42 - 22); ctx.fill();
  ctx.fillStyle = '#5a4030'; ctx.fillRect(w * 0.12 - 3, h * 0.42, 6, 30);
  // quạt trần (bóng)
  ctx.save(); ctx.translate(w * 0.45, 22); ctx.rotate(S.t * 8); ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 3; k++) { ctx.rotate(TAU / 3); ctx.beginPath(); ctx.ellipse(28, 0, 26, 7, 0, 0, TAU); ctx.fill(); } ctx.restore();
  ctx.fillStyle = '#3a3f6a'; ctx.beginPath(); ctx.arc(w * 0.45, 22, 7, 0, TAU); ctx.fill();
  // vết đập trên tường
  for (const dc of R.decals) { if (dc.kind === 'splat' || dc.kind === 'blood') { ctx.fillStyle = dc.kind === 'blood' ? 'rgba(170,20,20,.75)' : 'rgba(20,20,20,.6)'; ctx.beginPath(); ctx.arc(dc.x, dc.y, dc.kind === 'blood' ? 4 : 2.5, 0, TAU); ctx.fill(); if (dc.kind === 'blood') { ctx.beginPath(); ctx.arc(dc.x + 3, dc.y + 2, 1.6, 0, TAU); ctx.fill(); } } }
  // giường + ông
  const sb = sleeperBox(r), jx = R.jolt > 0 ? Math.sin(S.t * 50) * 3 * R.jolt : 0;
  ctx.fillStyle = '#5a3a24'; ctx.beginPath(); ctx.roundRect(sb.x - 20, sb.y + sb.h * 0.45, sb.w + 40, sb.h * 0.75, 8); ctx.fill();
  ctx.fillStyle = '#e8e2d0'; ctx.beginPath(); ctx.roundRect(sb.x - 10, sb.y + sb.h * 0.35, sb.w + 20, sb.h * 0.4, 10); ctx.fill();
  ctx.save(); ctx.translate(jx, 0);
  // gối + đầu
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(sb.x + sb.w * 0.12, sb.y + sb.h * 0.5, sb.w * 0.11, sb.h * 0.22, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f1c9a0'; ctx.beginPath(); ctx.arc(sb.x + sb.w * 0.13, sb.y + sb.h * 0.38, sb.h * 0.22, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(sb.x + sb.w * 0.11, sb.y + sb.h * 0.3, sb.h * 0.2, Math.PI * 0.9, Math.PI * 1.9); ctx.fill();
  ctx.strokeStyle = '#5a3a24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sb.x + sb.w * 0.15, sb.y + sb.h * 0.36, 4, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.fillStyle = '#ccc'; ctx.beginPath(); ctx.ellipse(sb.x + sb.w * 0.17, sb.y + sb.h * 0.47, 7, 3, 0, 0, TAU); ctx.fill();
  // chăn
  const cg = ctx.createLinearGradient(0, sb.y, 0, sb.y + sb.h); cg.addColorStop(0, '#4f7cac'); cg.addColorStop(1, '#2f5a8a');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(sb.x + sb.w * 0.22, sb.y + sb.h * 0.25); ctx.quadraticCurveTo(sb.x + sb.w * 0.5, sb.y + sb.h * 0.05 + Math.sin(R.snore * 1.6) * 3, sb.x + sb.w * 0.85, sb.y + sb.h * 0.35); ctx.lineTo(sb.x + sb.w * 0.88, sb.y + sb.h * 0.75); ctx.lineTo(sb.x + sb.w * 0.2, sb.y + sb.h * 0.75); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.lineWidth = 2; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(sb.x + sb.w * (0.22 + k * 0.15), sb.y + sb.h * 0.2); ctx.lineTo(sb.x + sb.w * (0.22 + k * 0.15), sb.y + sb.h * 0.75); ctx.stroke(); }
  // tay ông thò ra + chân
  ctx.fillStyle = '#f1c9a0'; ctx.beginPath(); ctx.roundRect(sb.x + sb.w * 0.36, sb.y + sb.h * 0.22, sb.w * 0.16, sb.h * 0.14, 6); ctx.fill();
  ctx.beginPath(); ctx.ellipse(sb.x + sb.w * 0.92, sb.y + sb.h * 0.55, sb.w * 0.05, sb.h * 0.14, 0.3, 0, TAU); ctx.fill();
  // vết sưng
  for (let k = 0; k < Math.min(R.bites, 8); k++) { const s = skinSpots(r)[k % 4]; ctx.fillStyle = 'rgba(230,80,80,.7)'; ctx.beginPath(); ctx.arc(s[0] + (k >> 2) * 5 - 3, s[1] + 2, 3, 0, TAU); ctx.fill(); }
  ctx.restore();
  // Zzz
  if (!R.wake) for (let k = 0; k < 3; k++) { const ph = (R.snore * 0.6 + k / 3) % 1; ctx.globalAlpha = Math.sin(ph * Math.PI) * (R.sleep / 100); S.text('z', sb.x + sb.w * 0.16 + ph * 30, sb.y - ph * 50, { size: 12 + ph * 10, color: '#cfe0ff', weight: 900 }); }
  ctx.globalAlpha = 1;
  if (R.wake) S.text('!!', sb.x + sb.w * 0.16, sb.y - 20, { size: 30, color: '#ff6b6b' });
  // nhang muỗi
  if (R.item) { const it = R.item; ctx.save(); ctx.globalAlpha = it.t > 6 ? 7 - it.t : 1; ctx.translate(it.x, it.y + Math.sin(S.t * 3) * 3); ctx.strokeStyle = '#3a8a3a'; ctx.lineWidth = 4; ctx.beginPath(); for (let a = 0; a < 12; a += 0.2) { const rr = 2 + a * 1.4; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.6); } ctx.stroke(); ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.arc(Math.cos(12) * 18.8, Math.sin(12) * 11.3, 2.5, 0, TAU); ctx.fill(); ctx.restore(); S.text(T('chạm!', 'tap!'), it.x, it.y + 26, { size: 10, color: '#9fffcf' }); }
  if (R.coil > 0) { ctx.fillStyle = 'rgba(160,255,200,.06)'; ctx.fillRect(0, 0, w, h); for (let k = 0; k < 3; k++) { ctx.globalAlpha = 0.15; ctx.strokeStyle = '#ddd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w * 0.05 + k * 8, h); ctx.bezierCurveTo(w * 0.1, h * 0.7, w * 0.0 + Math.sin(S.t + k) * 20, h * 0.5, w * 0.08, h * 0.3); ctx.stroke(); } ctx.globalAlpha = 1; }
  // côn trùng
  for (const b of R.bugs) bug(b);
  // nhát đập
  if (R.swing) { const s = R.swing, k = s.t; ctx.save(); ctx.translate(s.x, s.y); ctx.globalAlpha = Math.min(1, k * 2); const sc = 1 + (1 - k) * 0.1; ctx.scale(sc, sc); if (s.tool === 'hand') hand(0, 0, 1); else swatter(0, 0, 1); ctx.restore(); }
  for (const dc of R.decals) if (dc.t < 0.35) { ctx.strokeStyle = 'rgba(255,255,255,' + (1 - dc.t / 0.35) * 0.6 + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(dc.x, dc.y, 20 + dc.t * 80, 0, TAU); ctx.stroke(); }
}
function bug(b) {
  const B = BUGS[b.type];
  ctx.save(); ctx.translate(b.x, b.y);
  if (b.type === 'firefly') { const gl = ctx.createRadialGradient(0, 0, 1, 0, 0, 22); gl.addColorStop(0, 'rgba(200,255,120,.9)'); gl.addColorStop(1, 'rgba(200,255,120,0)'); ctx.fillStyle = gl; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(b.t * 4); ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = '#3a3a20'; ctx.beginPath(); ctx.ellipse(0, -2, 3, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#e6ff8a'; ctx.beginPath(); ctx.arc(0, 4, 3.5, 0, TAU); ctx.fill(); ctx.restore(); return; }
  const fly = b.type === 'fly', big = b.type === 'fat' ? 1.5 : b.type === 'swarm' ? 0.7 : 1, dir = b.vx < 0 ? -1 : 1;
  ctx.scale(dir * big, big);
  // cánh vỗ
  if (!b.land) { ctx.fillStyle = 'rgba(220,230,255,.45)'; const fl = Math.sin(b.t * 80) * 0.6; ctx.beginPath(); ctx.ellipse(-1, -5, fly ? 6 : 7, 3, -0.6 + fl, 0, TAU); ctx.ellipse(1, -5, fly ? 6 : 7, 3, -0.3 - fl, 0, TAU); ctx.fill(); }
  else { ctx.fillStyle = 'rgba(220,230,255,.35)'; ctx.beginPath(); ctx.ellipse(-5, -2, 7, 2, -0.2, 0, TAU); ctx.fill(); }
  if (fly) { ctx.fillStyle = '#2b3a2b'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 4.5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(5, -1, 2.4, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(120,200,140,.5)'; ctx.beginPath(); ctx.arc(-1, -1, 2, 0, TAU); ctx.fill(); }
  else {
    ctx.strokeStyle = '#222'; ctx.lineWidth = 0.8; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * 2, 1); ctx.lineTo(k * 4 - 2, 7); ctx.stroke(); }
    ctx.fillStyle = b.fat ? '#a31d1d' : b.type === 'tiger' ? '#222' : '#3d3d3d';
    ctx.beginPath(); ctx.ellipse(-4, 0, b.fat ? 6 : 5, b.fat ? 3.5 : 2, 0.15, 0, TAU); ctx.fill();
    if (b.type === 'tiger') { ctx.fillStyle = '#fff'; for (let k = 0; k < 3; k++) ctx.fillRect(-8 + k * 3, -2, 1, 4); }
    ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.arc(2.5, -0.5, 2.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(b.land ? 9 : 8, b.land ? 3 : 1.5); ctx.stroke();
  }
  ctx.restore();
  if (b.land && G) { const k = b.bite / G.pl.biteT; ctx.strokeStyle = 'rgba(255,80,80,' + (0.4 + 0.6 * k) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.x, b.y, 11, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke(); }
  void B;
}
function hand(x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = 'rgba(241,201,160,.95)'; ctx.beginPath(); ctx.ellipse(0, 4, 16, 18, 0, 0, TAU); ctx.fill(); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.roundRect(-14 + k * 7.5, -24, 6, 20, 3); ctx.fill(); } ctx.beginPath(); ctx.roundRect(12, -4, 14, 6, 3); ctx.fill(); ctx.restore(); }
function swatter(x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = CAR.has(4) ? 'rgba(255,200,40,.85)' : 'rgba(80,180,120,.85)'; ctx.beginPath(); ctx.roundRect(-26, -26, 52, 46, 10); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; for (let k = -20; k <= 20; k += 8) { ctx.beginPath(); ctx.moveTo(k, -24); ctx.lineTo(k, 18); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-24, k); ctx.lineTo(24, k); ctx.stroke(); } ctx.fillStyle = CAR.has(4) ? '#c98a10' : '#2f7a4a'; ctx.fillRect(-3, 20, 6, 50); ctx.restore(); }
function racket(x, y, on, bat) { ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 0, 34, 30, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = on ? (CAR.has(7) ? 'rgba(140,210,255,.9)' : 'rgba(255,250,170,.9)') : 'rgba(255,255,255,.3)'; ctx.lineWidth = 1; for (let k = -28; k <= 28; k += 7) { ctx.beginPath(); ctx.moveTo(k, -26); ctx.lineTo(k, 26); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-30, k); ctx.lineTo(30, k); ctx.stroke(); } ctx.fillStyle = '#e85d04'; ctx.beginPath(); ctx.roundRect(-6, 30, 12, 46, 5); ctx.fill(); ctx.fillStyle = bat > 0.3 ? '#3ddc97' : '#ff6b6b'; ctx.fillRect(-3, 40, 6, 26 * bat); ctx.restore(); }
function drawHud(R, r, i) {
  const two = G.rooms.length > 1;
  S.rr(two ? 8 : 64, 10, two ? r.w - 16 : r.w - 76, 44, 14, 'rgba(10,12,30,.65)');
  const x0 = two ? 20 : 78;
  S.text(T('Giấc ngủ', 'Sleep'), x0, 24, { size: 10, align: 'left', color: 'rgba(255,255,255,.6)' });
  const bw = Math.min(150, r.w * 0.3); S.rr(x0, 34, bw, 10, 5, 'rgba(255,255,255,.12)'); S.rr(x0, 34, Math.max(6, bw * R.sleep / 100), 10, 5, R.sleep > 50 ? '#7bd3ff' : R.sleep > 25 ? '#ffd166' : '#ff6b6b');
  S.text(fmt(R.score), r.w - 18, 32, { size: 20, align: 'right' });
  if (G.mode !== 'endless') { const left = Math.max(0, G.pl.dur - G.t); S.text((two ? '' : T('Trời sáng sau ', 'Dawn in ')) + Math.ceil(left) + 's', r.w / 2 + (two ? 0 : 30), 32, { size: 13, color: '#ffe8a8' }); }
  if (two) S.text(T('Người ', 'Player ') + (i + 1), r.w / 2, 70, { size: 13, color: i ? '#8fd0ff' : '#ffb38a' });
  if (G.mode === 'net') S.text(NET.realName(NET.them) + ': ' + fmt((NET.opp && NET.opp.s) || 0), r.w - 18, 68, { size: 13, align: 'right', color: NET.color(NET.them), stroke: 'rgba(0,0,0,.6)', maxW: r.w * 0.45 });
}
function toolBar(R, r, i) {
  const tl = availTools(); if (tl.length < 2) return;
  const bs = 52, gap = 8, tw = tl.length * bs + (tl.length - 1) * gap, x0 = r.x + r.w - tw - 12, y0 = r.y + r.h - bs - 12;
  tl.forEach((t, k) => S.btn({ id: 'tool' + i + k, x: x0 + k * (bs + gap), y: y0, w: bs, h: bs, r: 14, color: R.tool === k ? '#f77f00' : '#2b2d42', focus: false, icon: (c, cx, cy) => { c.save(); c.translate(cx, cy); c.scale(0.45, 0.45); if (t.id === 'hand') hand(0, 0, 1); else if (t.id === 'swat') swatter(0, -10, 0.8); else racket(0, -14, false, R.bat); c.restore(); }, on: () => { R.tool = k; } }));
}
function render() {
  if (scene === 'menu') return menu();
  if (!G) return;
  G.rooms.forEach((R, i) => { const r = room(i); ctx.save(); ctx.translate(r.x + S.fx.sx, r.y + S.fx.sy); ctx.beginPath(); ctx.rect(-10, -10, r.w + 20, r.h + 20); ctx.clip(); drawRoom(R, r); drawHud(R, r, i); ctx.restore(); });
  if (G.rooms.length > 1) { ctx.fillStyle = '#000'; if (S.W >= S.H) ctx.fillRect(S.W / 2 - 2, 0, 4, S.H); else ctx.fillRect(0, S.H / 2 - 2, S.W, 4); }
  P.draw(ctx);
  G.rooms.forEach((R, i) => toolBar(R, room(i), i));
  // con trỏ / vợt
  G.rooms.forEach((R, i) => { const r = room(i), tl = availTools()[Math.min(R.tool, availTools().length - 1)]; if (tl.id === 'racket' && R.zapping) racket(r.x + R.zx, r.y + R.zy, true, R.bat); });
  if (mouse.on && G.rooms.length === 1) { const R = G.rooms[0], tl = availTools()[Math.min(R.tool, availTools().length - 1)]; if (!(tl.id === 'racket' && R.zapping)) { ctx.globalAlpha = 0.55; if (tl.id === 'racket') racket(mouse.x, mouse.y, false, R.bat); else { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, tl.r, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; } }
  if (scene === 'play' && !G.over && G.mode !== 'net') S.btn({ id: 'home', x: G.rooms.length > 1 ? S.W / 2 - 20 : 12, y: G.rooms.length > 1 ? (S.W >= S.H ? S.H - 50 : S.H / 2 - 20) : 12, w: 44, h: 44, r: 12, color: '#2b2d42', icon: icons.home, focus: false, on: toMenu });
  if (G.intro > 0) { S.text(G.mode === 'camp' ? T('Đêm ', 'Night ') + (G.n + 1) : G.mode === 'duel' || G.mode === 'net' ? T('Thi đập muỗi!', 'Swat-off!') : T('Đêm dài…', 'The long night…'), S.W / 2, S.H * 0.32, { size: 36, color: '#ffe8a8', stroke: '#14182e' }); S.text(T('Đập muỗi đang bay · đừng đập vào người ông', 'Swat bugs in the air · don\'t hit Grandpa'), S.W / 2, S.H * 0.32 + 34, { size: 13, color: '#fff', stroke: 'rgba(0,0,0,.6)', maxW: S.W - 30 }); }
  if (scene === 'result' && res) resultCard(S, res, resT);
}
function menu() {
  const wide = S.W > S.H * 1.15, fake = { i: 0, bugs: [], sleep: 100, decals: [], snore: S.t, bites: 0, jolt: 0 };
  drawRoom(fake, { x: 0, y: 0, w: S.W, h: S.H });
  ctx.fillStyle = 'rgba(8,10,24,.45)'; ctx.fillRect(0, 0, S.W, S.H);
  for (let k = 0; k < 4; k++) bug({ type: k === 3 ? 'firefly' : 'mos', x: S.W / 2 + Math.cos(S.t * (0.7 + k * 0.2) + k) * S.W * 0.35, y: S.H * 0.3 + Math.sin(S.t * (1.1 + k * 0.3) + k * 2) * S.H * 0.18, vx: Math.cos(S.t + k), t: S.t * 3 + k });
  const col = wide ? Math.min(380, S.W * 0.46) : Math.min(400, S.W - 24), lx = wide ? S.W * 0.27 - col / 2 + 10 : S.W / 2 - col / 2, rx = wide ? S.W * 0.73 - col / 2 - 10 : lx, lcx = wide ? S.W * 0.27 : S.W / 2;
  S.text(T('ĐẬP MUỖI', 'MOSQUITO'), lcx, wide ? 60 : 48, { size: wide ? 44 : 36, color: '#ffe8a8', stroke: '#14182e', sw: 9 });
  S.text(T('ĐÊM HÈ', 'SWAT'), lcx, wide ? 100 : 84, { size: wide ? 26 : 22, color: '#ff6b6b', stroke: '#14182e', sw: 6 });
  let y = wide ? 26 : 108;
  const tabs = [['camp', 'Các đêm', 'Nights'], ['endless', 'Đêm dài', 'Endless'], ['duel', '2 người', '2 players']].concat(NET.supported ? [['net', '🌐 Online', '🌐 Online']] : []), tw = (col - 6 * (tabs.length - 1)) / tabs.length;
  tabs.forEach(([id, vi, en], k) => S.btn({ id: 't-' + id, x: rx + k * (tw + 6), y, w: tw, h: 40, r: 12, label: T(vi, en), size: tabs.length > 3 ? 13 : 14, color: tab === id ? '#f77f00' : '#2b2d42', on: () => { tab = id; Hub.set('tab', id); } }));
  y += 54; const bottom = S.H - 16;
  if (tab === 'camp') {
    const pl = nightPlan(sel);
    S.text(T('Đêm ', 'Night ') + (sel + 1) + ' / ' + NIGHTS + '  ·  ★ ' + L.total() + '/' + NIGHTS * 3, rx + col / 2, y + 6, { size: 14, color: '#ffe8a8' }); y += 20;
    const avail = bottom - y - 66 - 64 - (wide ? 0 : 150);
    y += levelGrid(S, L, rx, y, col, Math.max(80, avail), sel, (i) => { sel = i; Hub.set('sel', i); }, { cols: 6, rows: 5, boss: (i) => i % 5 === 4, color: '#3a3f7a', bossColor: '#9d4edd' }) + 6;
    S.panel(rx, y, col, 54, { r: 14, fill: 'rgba(12,14,34,.85)', blur: 8, oy: 2 });
    const nb = Object.keys(BUGS).find((k) => BUGS[k].from === sel), nt = TOOLS.find((t) => t.night === sel && sel > 0);
    S.text(pl.dur + T(' giây tới sáng', ' s until dawn') + ' · ' + pl.types.length + T(' loại côn trùng', ' bug types'), rx + col / 2, y + 18, { size: 12.5, color: '#fff', maxW: col - 20 });
    S.text(nt ? '✦ ' + T('Mở: ', 'Unlocked: ') + T(nt.vi, nt.en) : nb ? '✦ ' + T('Mới: ', 'New: ') + T(BUGS[nb].vi, BUGS[nb].en) : T('Công cụ: ', 'Tools: ') + TOOLS.filter((t) => t.night <= sel).map((t) => T(t.vi, t.en)).join(', '), rx + col / 2, y + 38, { size: 11.5, color: nt || nb ? '#ffd166' : 'rgba(255,255,255,.7)', maxW: col - 20, weight: 700 });
    y += 64;
    if (!wide) CAR.draw(S, rx, y, col, { acc: '#f77f00' });
    DF.btn(S, rx, bottom - 54, col * 0.32, 52);
    S.btn({ id: 'go', x: rx + col * 0.32 + 10, y: bottom - 54, w: col * 0.68 - 10, h: 52, r: 16, label: T('Canh giấc cho ông!', 'Guard Grandpa\'s sleep!'), sub: T('Đêm ', 'Night ') + (sel + 1), color: '#f77f00', def: true, icon: icons.play, on: () => start('camp', sel) });
  } else if (tab === 'endless') {
    S.panel(rx, y, col, 120, { fill: 'rgba(12,14,34,.85)' });
    S.text(T('Muỗi kéo đến mỗi lúc một đông.', 'More and more bugs keep coming.'), rx + col / 2, y + 24, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('Có đủ tay, vỉ đập và vợt điện.', 'Hand, swatter and zapper all ready.'), rx + col / 2, y + 44, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('Kỷ lục: ', 'Best: ') + fmt(Hub.best('endless') || 0), rx + col / 2, y + 84, { size: 19, color: '#ffd166' });
    if (!wide) CAR.draw(S, rx, y + 134, col, { acc: '#f77f00' });
    DF.btn(S, rx, bottom - 54, col * 0.36, 52);
    S.btn({ id: 'go', x: rx + col * 0.36 + 10, y: bottom - 54, w: col * 0.64 - 10, h: 52, r: 16, label: T('Bắt đầu', 'Start'), color: '#f77f00', def: true, icon: icons.play, on: () => start('endless') });
  } else if (tab === 'net') {
    S.panel(rx, y, col, 150, { fill: 'rgba(12,14,34,.85)' });
    [T('Thi đập muỗi với bạn bè,', 'Swat-off with a friend,'), T('mỗi người một máy, 60 giây.', 'each on their own device, 60 s.'), T('Nhiều điểm hơn thì thắng,', 'Most points wins –'), T('làm ông tỉnh giấc là thua!', 'wake your grandpa and you lose!')].forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k === 3 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Tạo / vào phòng', 'Create / join room'), color: '#3a7bd5', def: true, icon: icons.play, on: () => NET.open() });
  } else {
    S.panel(rx, y, col, 150, { fill: 'rgba(12,14,34,.85)' });
    [T('Mỗi người canh một phòng', 'Each player guards a room'), T('trong 60 giây.', 'for 60 seconds.'), T('Đập được nhiều muỗi hơn thì thắng,', 'Most points wins –'), T('làm ông tỉnh giấc là thua!', 'wake your grandpa and you lose!')].forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k === 3 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Thi đập muỗi!', 'Swat-off!'), color: '#f77f00', def: true, icon: icons.play, on: () => start('duel') });
  }
  if (wide) CAR.draw(S, lx, S.H - 152, col, { acc: '#f77f00' });
}
// ---------- Điều khiển ----------
function whichRoom(x, y) { for (let i = 0; i < (G ? G.rooms.length : 1); i++) { const r = room(i); if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i; } return 0; }
const owner = new Map();
S.handlers.down = (x, y, id) => { if (scene !== 'play' || !G) return; const i = whichRoom(x, y), r = room(i), R = G.rooms[i]; owner.set(id, i); if (grabItem(R, r, x - r.x, y - r.y)) return; swat(i, x - r.x, y - r.y); };
S.handlers.move = (x, y, id) => { mouse = { x, y, on: true }; if (!G) return; const i = owner.get(id); if (i == null) return; const R = G.rooms[i], r = room(i); if (R.zapping) { R.zx = clamp(x - r.x, 0, r.w); R.zy = clamp(y - r.y, 0, r.h); } };
S.handlers.hover = (x, y) => { mouse = { x, y, on: true }; };
S.handlers.up = (x, y, id) => { if (!G) return; const i = owner.get(id); owner.delete(id); if (i != null) G.rooms[i].zapping = false; };
S.handlers.key = (c) => { if (scene !== 'play' || !G) return; const R = G.rooms[0]; if (c === 'Digit1') R.tool = 0; else if (c === 'Digit2' && availTools().length > 1) R.tool = 1; else if (c === 'Digit3' && availTools().length > 2) R.tool = 2; else if (c === 'Space' && mouse.on) swat(0, mouse.x, mouse.y); };
S.handlers.keyup = (c) => { if (c === 'Space' && G) G.rooms[0].zapping = false; };
Hub.on('restart', () => { if (NET.active) { if (NET.playing) Hub.toast(T('Đang thi online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } if (G) start(G.mode, G.n); else if (tab !== 'net') start(tab, sel); });
// ---------- [w25] Online: mỗi người canh phòng của mình trên máy mình 60 giây, gửi điểm cho bên kia; ai làm ông tỉnh thì bên kia +100 ----------
const NET = createOnline({
  title: T('Đập Muỗi Đêm Hè', 'Summer Night Swat'), kind: 'race', colors: ['#ffb38a', '#8fd0ff'], hud: { pos: 'bottom', off: 4 },
  hint: T('60 giây, nhiều điểm hơn thì thắng. Làm ông tỉnh giấc: đối thủ +100 và ván dừng.', '60 seconds, most points wins. Wake your grandpa: your opponent gets +100 and the round ends.'),
  oppText: (p) => (p.done ? T('xong', 'done') : fmt(p.s || 0) + T(' điểm', ' pts')),
  judge: (a, b) => { const sa = (a.s | 0) + (b.w ? 100 : 0), sb = (b.s | 0) + (a.w ? 100 : 0); return { win: sa === sb ? -1 : sa > sb ? 0 : 1, lines: [sa + ' – ' + sb + T(' điểm', ' points'), T('Đập: ', 'Swatted: ') + (a.k | 0) + ' – ' + (b.k | 0)].concat(a.w || b.w ? [T('Có người làm ông tỉnh giấc (+100 cho bên kia)', 'Someone woke Grandpa (+100 to the other)')] : []) }; },
  onEnter: () => { tab = 'net'; if (scene !== 'menu') toMenu(); },
  onStart: () => start('net'),
  onBack: () => { if (G && G.mode === 'net') NET.prog({ s: G.rooms[0].score }); },
  onEnd: () => { if (G) G.over = true; },
  onOppGone: () => { if (G) G.over = true; },
  onExit: () => toMenu()
});
Hub.onBack(() => { if (scene === 'result') { toMenu(); return true; } });
run(S, update, render);
window.__t = { get scene() { return scene; }, get G() { return G; }, start, swat, toMenu, L, NET };
if (window.__t) window.__t.DF = DF;
