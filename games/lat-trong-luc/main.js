// Lật Trọng Lực – chạy tự động, chạm để đảo trọng lực giữa sàn và trần. 4 khu × 10 màn, chạy vô tận, đấu 2 người chia đôi màn hình.
import { Hub, T, $, clamp, lerp, rand, pick, approach, easeOut, store, stage, keyboard, gamepads, snd, music, fx, txt, rr, glow, sprite, shade, ui as mkUI, esc, fmt } from './kit.js';
import { ROWS, TS, SOLID, SPK_U, SPK_D, ZONES, PER_ZONE, makeTrack, levelInfo, cell } from './logic.js';
import { net2p } from './net2p.js';

const S = stage({ minW: 400, minH: 300 });
const ctx = S.ctx, K = keyboard(), GP = gamepads(), U = mkUI($('ui'));
const TH = ROWS * TS; // 288
const ZT = [
  { n: 'Phố Neon', e: 'Neon City', a: '#ff4fd8', b: '#36e2ff', sky: ['#0b0420', '#2a0b4a', '#ff4f9a'], sun: ['#ffe36a', '#ff4f9a'], blk: '#170a2e' },
  { n: 'Hang Pha Lê', e: 'Crystal Caves', a: '#4dffd2', b: '#8fb6ff', sky: ['#021418', '#06363f', '#2bb6a8'], sun: ['#d4fff4', '#2bb6a8'], blk: '#06202a' },
  { n: 'Trạm Quỹ Đạo', e: 'Orbital Station', a: '#ffa23d', b: '#4aa8ff', sky: ['#05060f', '#141c3c', '#ff7a3d'], sun: ['#ffd9a0', '#ff7a3d'], blk: '#0e1226' },
  { n: 'Lõi Lượng Tử', e: 'Quantum Core', a: '#b8ff3d', b: '#b86bff', sky: ['#07020e', '#250a3a', '#7d2bff'], sun: ['#f2ffcc', '#7d2bff'], blk: '#140820' }
];
const SKINS = [
  { id: 'cube', n: 'Khối Neon', e: 'Neon Cube', c: '#36e2ff', c2: '#ff4fd8', shape: 'cube', price: 0 },
  { id: 'slime', n: 'Thạch Xanh', e: 'Slime', c: '#5dff8a', c2: '#e9ffef', shape: 'slime', price: 100 },
  { id: 'bot', n: 'Rô-bốt', e: 'Robot', c: '#c9d1e6', c2: '#ff4f5e', shape: 'bot', price: 180 },
  { id: 'cat', n: 'Mèo Mun', e: 'Night Cat', c: '#2a2540', c2: '#ffd36a', shape: 'cat', price: 260 },
  { id: 'ufo', n: 'Đĩa Bay', e: 'Saucer', c: '#8fb6ff', c2: '#b8ff3d', shape: 'ufo', price: 360 },
  { id: 'gem', n: 'Kim Cương', e: 'Diamond', c: '#b86bff', c2: '#ffffff', shape: 'gem', price: 480 },
  { id: 'gold', n: 'Hoàng Kim', e: 'Golden', c: '#ffd36a', c2: '#fff6d0', shape: 'cube', price: 700, shine: 1 },
  { id: 'ghost', n: 'Hồn Ma', e: 'Phantom', c: '#e8f0ff', c2: '#7d2bff', shape: 'ghost', price: 900 }
];
const TRAILS = [
  { id: 'ribbon', n: 'Dải sáng', e: 'Ribbon', price: 0 },
  { id: 'spark', n: 'Tia lửa', e: 'Sparks', price: 150 },
  { id: 'rainbow', n: 'Cầu vồng', e: 'Rainbow', price: 320 },
  { id: 'pixel', n: 'Điểm ảnh', e: 'Pixels', price: 420 },
  { id: 'bubble', n: 'Bong bóng', e: 'Bubbles', price: 550 }
];
const sv = store('save', { done: {}, coins: 0, skins: ['cube'], skin: 'cube', trails: ['ribbon'], trail: 'ribbon', flips: 0, best: 0, vsWins: 0, cur: [0, 0] });
const D = sv.data;
const starsTotal = () => Object.values(D.done).reduce((s, d) => s + (d.s || 0), 0);
const ZONE_NEED = [0, 12, 30, 55];
const zoneOpen = (z) => starsTotal() >= ZONE_NEED[z] && (z === 0 || !!D.done[(z - 1) + '-0']);
const lvOpen = (z, l) => zoneOpen(z) && (l === 0 || !!D.done[z + '-' + (l - 1)]);

let mode = 'menu', game = null, tAll = 0, F = fx();
// [w25] 🌐 Online: mỗi người một máy. Mỗi hiệp chủ phòng gieo hạt giống đường chạy → hai máy chạy cùng một đường, mỗi máy tự mô phỏng người chạy của mình
// (chạm là lật ngay, không trễ mạng) và gửi vị trí ~15 lần/giây để máy kia vẽ bóng mờ. Ai vỡ trước thua hiệp (chủ phòng so thời điểm), thắng 3 hiệp là thắng trận.
const NM = { m: 0, z: 0, over: true };
const NET = net2p({
  title: () => T('Lật Trọng Lực · Online', 'Gravity Flip · Online'), rate: 15, chip: 'bl',
  onEnter() { if (mode === 'play') { game = null; } showTitle(); },
  onStart(g) { netRound(g); },
  onResult(r) { netRes(r); },
  onExit() { showTitle(); },
  cfg() { if (NM.over) { NM.m++; NM.z = (Math.random() * ZONES) | 0; NM.over = false; } return { z: NM.z, m: NM.m }; },
  decide: (a, b) => (!a ? 0 : !b ? 1 : Math.abs(a.t - b.t) < 0.02 ? -1 : a.t > b.t ? 0 : 1),
  early: () => true
});

// ---------- người chạy ----------
function newRunner(tr, opts) {
  return { tr, x: 3 * TS, y: TH - TS - 18, w: 18, h: 18, vy: 0, g: 1, alive: true, rot: 0, sq: 0, ground: true, coy: 0, buf: 0, speed: opts.speed, trail: [], stars: 0, coins: 0, starIds: new Set(), check: null, deadT: 0, flips: 0, fx: fx(), id: opts.id || 0, bot: opts.bot || null, cam: 0, dist: 0, prog: 0, land: 0 };
}
const solid = (tr, tx, ty) => cell(tr, tx, ty) === SOLID;
function flip(R) {
  if (!R.alive) return;
  R.buf = 0.12;
}
function stepRunner(R, dt, inp) {
  const tr = R.tr;
  if (!R.alive) { R.deadT += dt; R.fx.update(dt); return; }
  if (inp) R.buf = 0.12;
  R.buf -= dt; R.coy -= dt; R.land -= dt;
  if (R.buf > 0 && (R.ground || R.coy > 0)) {
    R.g = -R.g; R.vy = R.g * 120; R.ground = false; R.coy = 0; R.buf = 0; R.flips++; R.sq = -0.25;
    if (R.id === 0 || game.kind === 'vs') { snd.tone(R.g > 0 ? 520 : 780, 0.09, { type: 'square', vol: 0.06, slide: R.g > 0 ? 300 : 1200, lp: 3000 }); }
    R.fx.burst(R.x + 9, R.g > 0 ? R.y : R.y + R.h, rcol(R), 6, 90, { g: 0, life: 0.3, r: 2 });
  }
  R.vy = clamp(R.vy + 2700 * R.g * dt, -950, 950);
  // ngang
  const dx = R.speed * dt; R.x += dx; R.dist += dx;
  const hitX = boxHit(R);
  if (hitX) {
    // chạm góc khi vừa đáp: đẩy nhẹ theo chiều dọc
    let fixed = false;
    for (const ny of [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5]) { R.y += ny; if (!boxHit(R)) { fixed = true; break; } R.y -= ny; }
    if (!fixed) return crash(R, 'wall');
  }
  // dọc
  const vy = R.vy * dt;
  R.y += vy;
  const was = R.ground; R.ground = false;
  const x0 = Math.floor(R.x / TS), x1 = Math.floor((R.x + R.w - 0.01) / TS);
  if (vy > 0) { const ty = Math.floor((R.y + R.h) / TS); for (let tx = x0; tx <= x1; tx++) if (solid(tr, tx, ty)) { R.y = ty * TS - R.h; R.vy = 0; if (R.g > 0) R.ground = true; break; } }
  else if (vy < 0) { const ty = Math.floor(R.y / TS); for (let tx = x0; tx <= x1; tx++) if (solid(tr, tx, ty)) { R.y = (ty + 1) * TS; R.vy = 0; if (R.g < 0) R.ground = true; break; } }
  if (R.ground) { R.coy = 0.07; if (!was) { R.sq = 0.28; R.land = 0.1; R.fx.burst(R.x + 9, R.g > 0 ? R.y + R.h : R.y, rcol(R), 5, 60, { g: 0, life: 0.25, r: 1.8 }); } }
  R.sq = approach(R.sq, 0, dt * 2);
  R.rot = approach(R.rot, R.g > 0 ? 0 : Math.PI, dt * 14);
  // nguy hiểm
  const bx = R.x + 3, by = R.y + 3, bw = R.w - 6, bh = R.h - 6;
  for (let tx = Math.floor(bx / TS); tx <= Math.floor((bx + bw) / TS); tx++) for (let ty = Math.floor(by / TS); ty <= Math.floor((by + bh) / TS); ty++) {
    const v = cell(tr, tx, ty), x = tx * TS, y = ty * TS;
    if (v === SPK_U && bx < x + 20 && bx + bw > x + 4 && by + bh > y + 11 && by < y + TS) return crash(R, 'spkU');
    if (v === SPK_D && bx < x + 20 && bx + bw > x + 4 && by < y + 13 && by + bh > y) return crash(R, 'spkD');
  }
  if (R.y < -40 || R.y > TH + 40) return crash(R, 'out');
  for (const e of tr.ents) {
    if (e.x * TS < R.x - 40) continue; if (e.x * TS > R.x + 60) break;
    const ex = e.x * TS + 12, ey = (e.row || 0) * TS + 12;
    if (e.t === 'mover') { const my = moverY(e); if (R.x + R.w > e.x * TS + 2 && R.x < e.x * TS + TS - 2 && R.y + R.h > my + 2 && R.y < my + e.h * TS - 2) return crash(R, 'mover'); }
    else if (e.t === 'coin' && !R.starIds.has(e)) { if (Math.abs(ex - (R.x + 9)) < 16 && Math.abs(ey - (R.y + 9)) < 18) { R.starIds.add(e); R.coins++; if (R.id === 0 || game.kind === 'vs') snd.tone(1320 + (R.coins % 5) * 80, 0.06, { type: 'square', vol: 0.05, lp: 4000 }); R.fx.burst(ex, ey, '#ffe36a', 5, 70, { g: 0, life: 0.3, r: 1.8 }); } }
    else if (e.t === 'star' && !R.starIds.has(e)) { if (Math.abs(ex - (R.x + 9)) < 20 && Math.abs(ey - (R.y + 9)) < 22) { R.starIds.add(e); R.stars++; snd.power(); R.fx.burst(ex, ey, ['#ffe36a', '#fff', ZT[game.zone].a], 22, 180, { g: 0 }); R.fx.ring(ex, ey, '#ffe36a', 44, 0.45, 4); R.fx.text(ex, ey - 16, '★', '#ffe36a', 20); Hub.vibrate(25); } }
    else if (e.t === 'orb' && !R.starIds.has(e)) { if (Math.abs(ex - (R.x + 9)) < 18 && Math.abs(ey - (R.y + 9)) < 22) { R.starIds.add(e); R.g = -R.g; R.vy = R.g * 200; R.ground = false; R.flips++; snd.tone(400, 0.2, { type: 'sine', vol: 0.12, slide: 1200 }); R.fx.ring(ex, ey, ZT[game.zone].b, 36, 0.35, 4); } }
    else if (e.t === 'check' && (!R.check || e.x > R.check.x) && e.x * TS <= R.x) { R.check = e; R.checkStars = R.stars; R.checkSet = new Set(R.starIds); if (game.kind === 'lv') { snd.tone(660, 0.1, { type: 'triangle', vol: 0.1 }); snd.tone(990, 0.16, { type: 'triangle', vol: 0.08, delay: 0.07 }); R.fx.text(R.x + 30, TH / 2, T('Điểm lưu', 'Checkpoint'), ZT[game.zone].b, 14); } }
    else if (e.t === 'goal' && e.x * TS <= R.x && game.kind === 'lv' && mode === 'play') { finishLevel(); }
  }
  // vệt
  R.trail.push({ x: R.x + 9, y: R.y + 9, t: 0 });
  for (const p of R.trail) p.t += dt; while (R.trail.length && R.trail[0].t > 0.32) R.trail.shift();
  R.fx.update(dt);
}
function boxHit(R) {
  const tr = R.tr, x0 = Math.floor((R.x + 1) / TS), x1 = Math.floor((R.x + R.w - 1) / TS), y0 = Math.floor((R.y + 1) / TS), y1 = Math.floor((R.y + R.h - 1) / TS);
  for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) if (solid(tr, tx, ty)) return true;
  return false;
}
function moverY(e) { return (1 + (Math.sin(tAll * e.sp + e.ph) + 1) / 2 * 6) * TS; }
function rskin(R) { return SKINS.find((s) => s.id === (R.id === 1 ? game.p2skin : D.skin)) || SKINS[0]; }
function rcol(R) { return rskin(R).c; }
function crash(R, why) {
  if (!R.alive) return;
  (window.__crashes = window.__crashes || []).push([Math.floor(R.x / TS), why, Math.round(R.y), R.g]);
  R.alive = false; R.deadT = 0;
  const sk = rskin(R);
  R.fx.burst(R.x + 9, R.y + 9, [sk.c, sk.c2, '#fff'], 30, 280, { g: 0, kind: 'sq', r: 3, life: 0.8, drag: 2 });
  R.fx.ring(R.x + 9, R.y + 9, sk.c, 50, 0.4, 5);
  F.shake(8, 0.35); snd.boom(0.6); Hub.vibrate(50);
  if (game.kind === 'lv') game.deaths++;
}

// ---------- trận ----------
function startLevel(z, l) {
  const info = levelInfo(z, l);
  const tr = makeTrack(info);
  game = { kind: 'lv', z, l, zone: z, info, runners: [newRunner(tr, { speed: info.speed })], deaths: 0, t: 0, startT: 0.9 };
  D.cur = [z, l]; sv.save();
  begin();
}
function startEndless() {
  const tr = makeTrack({ seed: (Math.random() * 1e9) | 0, endless: true });
  game = { kind: 'end', zone: 0, runners: [newRunner(tr, { speed: 230 })], t: 0, startT: 0.9 };
  begin();
}
function startVs(bot) {
  const seed = (Math.random() * 1e9) | 0;
  game = { kind: 'vs', zone: (Math.random() * ZONES) | 0, bot, seed, round: 1, wins: [0, 0], t: 0, startT: 1.4, p2skin: bot ? 'bot' : (D.skin === 'slime' ? 'cube' : 'slime'), runners: [] };
  vsRound();
  begin();
}
function vsRound() {
  const seed = game.seed + game.round * 101;
  const mk = () => makeTrack({ seed, endless: true });
  game.runners = [newRunner(mk(), { speed: 240, id: 0 }), newRunner(mk(), { speed: 240, id: 1, bot: game.bot ? { react: [0.16, 0.1, 0.06][game.bot - 1], err: [0.05, 0.025, 0.008][game.bot - 1] } : null })];
  game.t = 0; game.startT = 1.4; game.roundOver = 0;
}
function begin() {
  mode = 'play'; U.hide(); F.clear(); $('pauseBtn').hidden = false;
  Hub.started();
  const z = game.zone;
  music.play({ id: 'z' + z + game.kind, bpm: [128, 118, 136, 140][z], root: [110, 123.5, 98, 116.5][z], scale: [[0, 3, 5, 7, 10], [0, 2, 3, 7, 9], [0, 2, 4, 7, 9, 11], [0, 1, 3, 5, 7, 8, 10]][z], prog: [[0, 3, 4, 2], [0, 5, 3, 4], [0, 4, 5, 3], [0, 6, 5, 4]][z], seed: 31 + z, lead: 'sawtooth', pad: 'square', beat: 'k...s..kk.k.s...', bass: 'x.xox.xox.xox.xo' });
}
function respawn(R) {
  const tr = R.tr, c = R.check;
  const nr = newRunner(tr, { speed: R.speed, id: R.id });
  if (c) { nr.x = c.x * TS; nr.stars = R.checkStars; nr.starIds = new Set(R.checkSet); nr.check = c; nr.checkStars = R.checkStars; nr.checkSet = R.checkSet; }
  nr.coins = R.coins; nr.flips = R.flips; nr.dist = R.dist;
  game.runners[R.id] = nr; game.startT = 0.6;
}
function finishLevel() {
  mode = 'done'; const R = game.runners[0];
  snd.win(); F.flash('#fff', 0.2);
  const k = game.z + '-' + game.l, prev = D.done[k];
  const first = !prev;
  D.done[k] = { s: Math.max(prev ? prev.s : 0, R.stars), d: Math.min(prev ? prev.d : 999, game.deaths) };
  D.coins += R.coins + (first ? 15 : 0) + (R.stars === 3 && !(prev && prev.s === 3) ? 20 : 0);
  D.flips += R.flips;
  if (game.l === PER_ZONE - 1) Hub.unlock('zone1');
  if (Object.keys(D.done).length >= ZONES * PER_ZONE) Hub.unlock('all40');
  if (starsTotal() >= 30) Hub.unlock('stars30'); if (starsTotal() >= ZONES * PER_ZONE * 3) Hub.unlock('stars120');
  if (R.stars === 3 && game.deaths === 0) Hub.unlock('perfect');
  if (D.flips >= 1000) Hub.unlock('flips');
  Hub.saveScore(starsTotal(), { mode: 'stars' });
  sv.save();
  const gref = game; setTimeout(() => { if (game === gref) showDone(R); }, 900);
}
function showDone(R) {
  $('pauseBtn').hidden = true;
  const last = game.z === ZONES - 1 && game.l === PER_ZONE - 1;
  const nextOk = !last && lvOpen(game.l === PER_ZONE - 1 ? game.z + 1 : game.z, game.l === PER_ZONE - 1 ? 0 : game.l + 1);
  const st = [0, 1, 2].map((i) => `<span class="bigstar${i < R.stars ? ' on' : ''}" style="--i:${i}">★</span>`).join('');
  U.show(`<div class="sp"></div>
    <p class="u-sub">${esc(T(ZT[game.z].n, ZT[game.z].e))} · ${game.z + 1}-${game.l + 1}</p>
    <h2 class="u-logo" style="font-size:clamp(1.8rem,7vw,2.8rem)">${T('Về đích!', 'Finished!')}</h2>
    <div class="stars3">${st}</div>
    <div class="u-stats"><div><b>${R.coins}</b><small>${T('Xu', 'Coins')}</small></div><div><b>${game.deaths}</b><small>${T('Lần vỡ', 'Crashes')}</small></div><div><b>${R.flips}</b><small>${T('Lần lật', 'Flips')}</small></div></div>
    <div class="u-row">${nextOk ? `<button class="btn pri" data-act="next" data-focus>▶ ${T('Màn tiếp', 'Next')}</button>` : ''}<button class="btn" data-act="retry">↻ ${T('Chơi lại', 'Retry')}</button><button class="btn" data-act="levels">${T('Chọn màn', 'Levels')}</button></div>
    ${!nextOk && !last ? `<p class="u-keys">${T('Cần thêm sao để mở khu tiếp theo', 'Collect more stars to open the next zone')} (${starsTotal()}/${ZONE_NEED[Math.min(ZONES - 1, game.z + 1)]})</p>` : ''}
    <div class="sp"></div>`);
  mode = 'menu2';
}
function endlessOver() {
  const R = game.runners[0], m = Math.round(R.dist / TS);
  mode = 'over'; $('pauseBtn').hidden = true;
  D.coins += R.coins; D.flips += R.flips; if (m > D.best) D.best = m; sv.save();
  if (m >= 1000) Hub.unlock('run1000'); if (m >= 3000) Hub.unlock('run3000'); if (D.flips >= 1000) Hub.unlock('flips');
  Hub.gameOver({ score: m, mode: 'endless', title: T('Vỡ tan!', 'Shattered!'), lines: [T('Xu', 'Coins') + ': ' + R.coins, T('Lần lật', 'Flips') + ': ' + R.flips], format: (v) => v + ' m' });
}
function vsRoundEnd(winner) {
  game.roundOver = 1.8; game.roundWinner = winner;
  if (winner >= 0) game.wins[winner]++;
  if (game.wins[0] >= 3 || game.wins[1] >= 3) {
    setTimeout(() => {
      mode = 'over'; $('pauseBtn').hidden = true;
      const w = game.wins[0] >= 3 ? 0 : 1;
      if (w === 0) { D.vsWins++; Hub.unlock('versus'); sv.save(); }
      Hub.gameOver({ title: game.bot ? (w === 0 ? T('Bạn thắng!', 'You win!') : T('Máy thắng!', 'CPU wins!')) : (w === 0 ? T('Người 1 thắng!', 'Player 1 wins!') : T('Người 2 thắng!', 'Player 2 wins!')), won: w === 0 || !game.bot, lines: [T('Tỉ số', 'Score') + ': ' + game.wins[0] + ' – ' + game.wins[1]] });
    }, 1400);
  }
}

// ---------- vòng lặp ----------
let tap = [false, false];
function inputs() {
  const g0 = GP.poll(), p = [false, false];
  if (game.kind === 'vs' && !game.online) {
    p[0] = K.hit('KeyW', 'KeyS', 'Space', 'KeyA', 'KeyD', 'KeyQ', 'ShiftLeft') || tap[0] || !!(g0[0] && (g0[0].hit('a') || g0[0].hit('b')));
    p[1] = K.hit('ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'NumpadEnter', 'KeyL', 'KeyP') || tap[1] || !!(g0[1] && (g0[1].hit('a') || g0[1].hit('b')));
  } else p[0] = K.hit('Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS', 'KeyZ', 'KeyX', 'KeyJ', 'Enter') || tap[0] || tap[1] || !!(g0[0] && (g0[0].hit('a') || g0[0].hit('b') || g0[0].hit('x2')));
  tap = [false, false];
  return p;
}
function botThink(R, dt) {
  const b = R.bot, tr = R.tr; if (!R.alive) return false;
  b.wait = (b.wait || 0) - dt;
  // nhìn trước: làn hiện tại có bị chặn trong khoảng sắp tới không
  const lane = R.g > 0 ? 1 : 2, look = Math.floor((R.x + R.speed * (0.42 + b.react)) / TS) + 1, cx = Math.floor(R.x / TS);
  let danger = false;
  for (let x = cx + 1; x <= look; x++) { const q = tr.req[x]; if (q && q !== lane) { danger = true; break; } }
  for (const e of tr.ents) if (e.t === 'mover' && e.x > cx && e.x <= look + 2) { const my = moverY(e) / TS; if ((lane === 1 && my + e.h > 8.5) || (lane === 2 && my < 3)) danger = true; }
  if (Math.random() < b.err * dt * 10) return true;
  if (danger && R.ground && b.wait <= 0) { b.wait = b.react; return true; }
  return false;
}
function update(dt) {
  tAll += dt; F.update(dt);
  if (mode !== 'play' && mode !== 'done') { K.end(); return; }
  if (!game) return;
  const p = inputs();
  if (game.startT > 0) { game.startT -= dt; K.end(); for (const R of game.runners) R.fx.update(dt); return; }
  game.t += dt;
  if (game.kind === 'vs' && game.roundOver > 0) {
    game.roundOver -= dt; for (const R of game.runners) R.fx.update(dt);
    if (game.online) { if (game.roundOver <= 0 && game.wins[0] < 3 && game.wins[1] < 3 && !game.next) { game.next = 1; NET.ready(true); } }
    else if (game.roundOver <= 0 && game.wins[0] < 3 && game.wins[1] < 3) { game.round++; vsRound(); }
    K.end(); return;
  }
  game.runners.forEach((R, i) => {
    let inp = p[i];
    if (window.__auto && i === 0 && !R.bot) R.bot = { react: 0.04, err: 0 };
    if (R.bot) inp = botThink(R, dt);
    if (game.kind === 'end') R.speed = Math.min(420, 230 + R.dist / TS * 0.06);
    if (game.kind === 'vs') R.speed = Math.min(400, 240 + game.t * 2.2);
    if (mode === 'done') { R.x += R.speed * dt; R.fx.update(dt); return; }
    stepRunner(R, dt, inp);
    R.tr.extend(Math.floor(R.x / TS) + 80);
  });
  if (game.kind === 'lv') {
    const R = game.runners[0];
    if (!R.alive && R.deadT > 0.7) respawn(R);
  } else if (game.kind === 'end') {
    const R = game.runners[0]; if (!R.alive && R.deadT > 0.9 && mode === 'play') endlessOver();
  } else if (game.online) {
    const R = game.runners[0];
    NET.state({ x: Math.round(R.x * 10) / 10, y: Math.round(R.y * 10) / 10, g: R.g, r: Math.round(R.rot * 100) / 100, a: R.alive ? 1 : 0, d: Math.round(R.dist) }, !R.alive && !game.fin);
    if (!R.alive && !game.fin) { game.fin = 1; NET.fin({ t: +game.t.toFixed(3), d: Math.round(R.dist) }); }
  } else if (game.kind === 'vs' && !game.roundOver) {
    const [a, b] = game.runners;
    if (!a.alive || !b.alive) vsRoundEnd(!a.alive && !b.alive ? -1 : a.alive ? 0 : 1);
  }
  K.end();
}

// ---------- vẽ ----------
const bgc = {};
function bgFor(z, w, h) {
  const key = z + ':' + Math.round(w) + 'x' + Math.round(h) + ':' + S.k * S.dpr;
  if (bgc[z] && bgc[z].key === key) return bgc[z];
  const th = ZT[z], sc = S.k * S.dpr;
  const sky = sprite(w, h, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.55, th.sky[1]); gr.addColorStop(1, th.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const rn = (i) => ((Math.sin(i * 91.7) * 43758.5) % 1 + 1) % 1;
    for (let i = 0; i < 80; i++) { g.globalAlpha = 0.2 + rn(i) * 0.7; g.fillStyle = '#fff'; g.fillRect(rn(i + 1) * w, rn(i + 2) * h * 0.6, 1.3, 1.3); }
    g.globalAlpha = 1;
    const r = Math.min(w, h) * 0.22, cx = w * 0.7, cy = h * 0.62;
    const sg = g.createLinearGradient(0, cy - r, 0, cy + r); sg.addColorStop(0, th.sun[0]); sg.addColorStop(1, th.sun[1]);
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); g.fillStyle = sg; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    g.fillStyle = th.sky[1]; for (let i = 0; i < 7; i++) { const yy = cy + i * r * 0.14, hh = 1 + i * 1.4; g.fillRect(cx - r, yy, r * 2, hh); } g.restore();
    const gl = g.createRadialGradient(cx, cy, r, cx, cy, r * 2.4); gl.addColorStop(0, th.sun[1] + '55'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, w, h);
  }, sc);
  const city = sprite(640, 200, (g) => {
    const rn = (i) => ((Math.sin(i * 12.9898) * 43758.5) % 1 + 1) % 1;
    g.fillStyle = shade(th.blk, 0.08);
    for (let i = 0; i < 26; i++) { const bw = 18 + rn(i) * 30, bh = 40 + rn(i + 50) * 140, x = i * 25; g.fillRect(x, 200 - bh, bw, bh); if (z === 1) { g.beginPath(); g.moveTo(x, 200 - bh); g.lineTo(x + bw / 2, 200 - bh - 30); g.lineTo(x + bw, 200 - bh); g.fill(); } }
    g.fillStyle = th.a + '55'; for (let i = 0; i < 120; i++) g.fillRect(rn(i + 3) * 640, 60 + rn(i + 7) * 140, 2, 3);
  }, sc);
  bgc[z] = { key, sky, city };
  return bgc[z];
}
function drawView(R, vx, vy, vw, vh, label) {
  const z = game.zone, th = ZT[z];
  const sc = Math.min(vh / (TH + 24), vw / (vw < vh ? 470 : 680));
  const trackH = TH * sc, ty = vy + (vh - trackH) / 2;
  ctx.save(); ctx.beginPath(); ctx.rect(vx, vy, vw, vh); ctx.clip();
  const bg = bgFor(z, vw, vh);
  ctx.drawImage(bg.sky, vx, vy, vw, vh);
  const camX = Math.max(-TS * 0.5, R.x - (vw / sc) * 0.28);
  R.cam = camX;
  // thành phố xa
  const off = -((camX * 0.15) % 640 + 640) % 640;
  for (let x = off; x < vw; x += 640 * Math.max(0.6, sc)) ctx.drawImage(bg.city, vx + x, ty - 10 * sc + trackH * 0.25 - 200 * Math.max(0.6, sc) * 0.2, 640 * Math.max(0.6, sc), 200 * Math.max(0.6, sc));
  // lưới phối cảnh bên dưới đường
  ctx.strokeStyle = th.a + '44'; ctx.lineWidth = 1;
  const gy0 = ty + trackH, gh = vy + vh - gy0;
  if (gh > 10) { for (let i = 1; i < 8; i++) { const yy = gy0 + gh * Math.pow(i / 8, 1.8); ctx.beginPath(); ctx.moveTo(vx, yy); ctx.lineTo(vx + vw, yy); ctx.stroke(); } for (let i = -10; i < 20; i++) { const x0 = vx + vw / 2 + (i * 60 - (camX * sc * 0.5) % 60); ctx.beginPath(); ctx.moveTo(x0, gy0); ctx.lineTo(vx + vw / 2 + (x0 - vx - vw / 2) * 3, vy + vh); ctx.stroke(); } }
  if (ty - vy > 10) { const g2 = ctx.createLinearGradient(0, vy, 0, ty); g2.addColorStop(0, 'rgba(0,0,0,.25)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g2; ctx.fillRect(vx, vy, vw, ty - vy); }
  // đường chạy
  ctx.translate(vx, ty); ctx.scale(sc, sc);
  const [shx, shy] = F.offset(); ctx.translate(-camX + shx, shy);
  const W2 = vw / sc;
  const c0 = Math.max(0, Math.floor(camX / TS) - 1), c1 = Math.floor((camX + W2) / TS) + 1;
  const tr = R.tr;
  ctx.fillStyle = 'rgba(4,2,12,.35)'; ctx.fillRect(c0 * TS, 0, (c1 - c0 + 1) * TS, TH);
  // khối
  ctx.fillStyle = th.blk;
  for (let x = c0; x <= c1; x++) { const c = tr.cols[x]; if (!c) continue; for (let y = 0; y < ROWS; y++) if (c[y] === SOLID) ctx.fillRect(x * TS - 0.3, y * TS - 0.3, TS + 0.6, TS + 0.6); }
  // viền neon
  const edge = (w, col) => {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
    for (let x = c0; x <= c1; x++) {
      const c = tr.cols[x]; if (!c) continue;
      for (let y = 0; y < ROWS; y++) {
        if (c[y] !== SOLID) continue;
        const X = x * TS, Y = y * TS;
        if (y > 0 && cell(tr, x, y - 1) !== SOLID) { ctx.moveTo(X, Y); ctx.lineTo(X + TS, Y); }
        if (y < ROWS - 1 && cell(tr, x, y + 1) !== SOLID) { ctx.moveTo(X, Y + TS); ctx.lineTo(X + TS, Y + TS); }
        if (cell(tr, x - 1, y) !== SOLID) { ctx.moveTo(X, Y); ctx.lineTo(X, Y + TS); }
        if (cell(tr, x + 1, y) !== SOLID) { ctx.moveTo(X + TS, Y); ctx.lineTo(X + TS, Y + TS); }
      }
    }
    ctx.stroke();
  };
  edge(6, th.a + '33'); edge(2.2, th.a); edge(0.8, '#fff');
  // hoạ tiết trong khối
  ctx.fillStyle = th.b + '22';
  for (let x = c0; x <= c1; x++) { const c = tr.cols[x]; if (!c) continue; for (let y = 0; y < ROWS; y++) if (c[y] === SOLID && (x + y) % 3 === 0) ctx.fillRect(x * TS + 9, y * TS + 9, 6, 6); }
  // gai
  for (let x = c0; x <= c1; x++) { const c = tr.cols[x]; if (!c) continue; for (let y = 0; y < ROWS; y++) { const v = c[y]; if (v === SPK_U || v === SPK_D) drawSpike(x * TS, y * TS, v === SPK_U, th); } }
  // thực thể
  for (const e of tr.ents) {
    if (e.x < c0 - 2) continue; if (e.x > c1 + 2) break;
    const ex = e.x * TS + 12, ey = (e.row || 0) * TS + 12;
    if (e.t === 'coin' && !R.starIds.has(e)) { const s = Math.abs(Math.cos(tAll * 4 + e.x)); glow(ctx, ex, ey, 12, 'rgba(255,227,106,.5)'); ctx.fillStyle = '#ffe36a'; ctx.beginPath(); ctx.moveTo(ex, ey - 7); ctx.lineTo(ex + 5 * s + 1, ey); ctx.lineTo(ex, ey + 7); ctx.lineTo(ex - 5 * s - 1, ey); ctx.fill(); }
    else if (e.t === 'star' && !R.starIds.has(e)) { glow(ctx, ex, ey, 30, 'rgba(255,227,106,.6)'); star(ex, ey, 11 + Math.sin(tAll * 5) * 1.2, tAll * 1.5, '#ffe36a', '#fff'); }
    else if (e.t === 'orb') { const used = R.starIds.has(e); ctx.globalAlpha = used ? 0.3 : 1; glow(ctx, ex, ey, 26, th.b + 'aa'); ctx.strokeStyle = th.b; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ex, ey, 10 + Math.sin(tAll * 8) * 1.5, 0, 7); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(ex - 4, ey - 2); ctx.lineTo(ex, ey - 7); ctx.lineTo(ex + 4, ey - 2); ctx.moveTo(ex - 4, ey + 2); ctx.lineTo(ex, ey + 7); ctx.lineTo(ex + 4, ey + 2); ctx.fill(); ctx.globalAlpha = 1; }
    else if (e.t === 'mover') { const my = moverY(e), X = e.x * TS; ctx.fillStyle = th.blk; ctx.fillRect(X, my, TS, e.h * TS); ctx.strokeStyle = th.b; ctx.lineWidth = 2; ctx.strokeRect(X + 1, my + 1, TS - 2, e.h * TS - 2); ctx.fillStyle = th.b; for (let k = 0; k < e.h; k++) { ctx.beginPath(); ctx.moveTo(X + 6, my + k * TS + 8); ctx.lineTo(X + 12, my + k * TS + 16); ctx.lineTo(X + 18, my + k * TS + 8); ctx.fill(); } ctx.strokeStyle = th.b + '55'; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(X + 12, TS); ctx.lineTo(X + 12, TH - TS); ctx.stroke(); ctx.setLineDash([]); }
    else if (e.t === 'check') { const on = R.check === e; ctx.fillStyle = on ? th.b : 'rgba(255,255,255,.25)'; ctx.fillRect(e.x * TS + 10, TS, 4, TH - 2 * TS); if (on) glow(ctx, e.x * TS + 12, TH / 2, 40, th.b + '66'); }
    else if (e.t === 'goal') { const X = e.x * TS; for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#fff' : th.a; ctx.fillRect(X + i * 6, TS, 6, TH - 2 * TS); } glow(ctx, X + 15, TH / 2, 90, th.a + '88', 0.6 + Math.sin(tAll * 4) * 0.2); }
  }
  // người chạy
  if (game.online) drawGhost();
  drawRunner(R);
  R.fx.draw(ctx);
  ctx.restore();
  // nhãn người chơi
  if (label) { txt(ctx, label, vx + 12, vy + 18, { size: 13, align: 'left', color: rcol(R), stroke: 'rgba(0,0,0,.6)' }); }
}
function star(x, y, r, rot, c, c2) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = c; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr2 = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } ctx.fill();
  ctx.fillStyle = c2; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.arc(-r * 0.15, -r * 0.2, r * 0.22, 0, 7); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1;
}
function drawSpike(x, y, up, th) {
  ctx.fillStyle = th.blk; ctx.strokeStyle = th.b; ctx.lineWidth = 1.6;
  for (let i = 0; i < 2; i++) {
    const X = x + 2 + i * 10;
    ctx.beginPath(); if (up) { ctx.moveTo(X, y + TS); ctx.lineTo(X + 5, y + 8); ctx.lineTo(X + 10, y + TS); } else { ctx.moveTo(X, y); ctx.lineTo(X + 5, y + TS - 8); ctx.lineTo(X + 10, y); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
function drawRunner(R) {
  const sk = rskin(R), tr = D.trail && R.id === 0 ? D.trail : 'ribbon';
  // vệt
  if (R.alive && R.trail.length > 1) {
    if (tr === 'ribbon' || tr === 'rainbow') {
      for (let i = 1; i < R.trail.length; i++) { const p = R.trail[i], q = R.trail[i - 1], k = 1 - p.t / 0.32; ctx.strokeStyle = tr === 'rainbow' ? `hsl(${(i * 18 + tAll * 300) % 360},95%,62%)` : sk.c; ctx.globalAlpha = k * 0.7; ctx.lineWidth = 12 * k; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    } else if (tr === 'spark') { for (const p of R.trail) { const k = 1 - p.t / 0.32; ctx.globalAlpha = k; ctx.fillStyle = Math.random() < 0.5 ? '#ffe36a' : sk.c; ctx.fillRect(p.x - 1 + rand(-4, 4) * (1 - k) * 3, p.y - 1 + rand(-4, 4) * (1 - k) * 3, 2.5, 2.5); } }
    else if (tr === 'pixel') { for (let i = 0; i < R.trail.length; i += 2) { const p = R.trail[i], k = 1 - p.t / 0.32; ctx.globalAlpha = k * 0.8; ctx.fillStyle = i % 4 ? sk.c : sk.c2; const s = 7 * k; ctx.fillRect(Math.round(p.x / 4) * 4 - s / 2, Math.round(p.y / 4) * 4 - s / 2, s, s); } }
    else if (tr === 'bubble') { for (let i = 0; i < R.trail.length; i += 3) { const p = R.trail[i], k = 1 - p.t / 0.32; ctx.globalAlpha = k * 0.7; ctx.strokeStyle = sk.c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y + Math.sin(i) * 4, 3 + (1 - k) * 6, 0, 7); ctx.stroke(); } }
    ctx.globalAlpha = 1;
  }
  if (!R.alive) return;
  if (game.startT > 0 && Math.floor(game.startT * 10) % 2 && game.kind === 'lv' && R.check) ctx.globalAlpha = 0.5;
  drawSkin(ctx, R.x + 9, R.y + 9, sk, R.rot, R.sq, tAll);
  ctx.globalAlpha = 1;
}
function drawSkin(g, x, y, sk, rot, sq, t) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(1 + (sq || 0) * 0.5, 1 - (sq || 0) * 0.6);
  glow(g, 0, 0, 20, sk.c + '88');
  const body = (c) => { g.fillStyle = c; };
  if (sk.shape === 'cube') { body(sk.c); rr(g, -9, -9, 18, 18, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-7, -7, 14, 3); g.fillStyle = '#0b0420'; rr(g, 0, -4, 8, 5, 2); g.fill(); g.fillStyle = sk.c2; g.fillRect(3, -3, 3, 3); if (sk.shine) { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(-6 + ((t * 20) % 14), -8, 2, 16); } }
  else if (sk.shape === 'slime') { body(sk.c); g.beginPath(); g.moveTo(-10, 9); g.quadraticCurveTo(-11, -10, 0, -10); g.quadraticCurveTo(11, -10, 10, 9); g.closePath(); g.fill(); g.fillStyle = sk.c2; g.globalAlpha = 0.5; g.beginPath(); g.arc(-4, -4, 3, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#0b2a14'; g.beginPath(); g.arc(1, 0, 2, 0, 7); g.arc(6, 0, 2, 0, 7); g.fill(); }
  else if (sk.shape === 'bot') { body(sk.c); rr(g, -9, -8, 18, 17, 3); g.fill(); g.fillStyle = '#2a2f40'; rr(g, -6, -5, 14, 7, 2); g.fill(); g.fillStyle = sk.c2; g.fillRect(1, -3, 5, 3); g.fillStyle = sk.c; g.fillRect(-1, -13, 2, 5); g.fillStyle = sk.c2; g.beginPath(); g.arc(0, -13, 2, 0, 7); g.fill(); }
  else if (sk.shape === 'cat') { body(sk.c); rr(g, -9, -7, 18, 16, 6); g.fill(); g.beginPath(); g.moveTo(-9, -4); g.lineTo(-7, -12); g.lineTo(-2, -7); g.moveTo(9, -4); g.lineTo(7, -12); g.lineTo(2, -7); g.fill(); g.fillStyle = sk.c2; g.beginPath(); g.ellipse(-1, -1, 2, 2.6, 0, 0, 7); g.ellipse(5, -1, 2, 2.6, 0, 0, 7); g.fill(); g.fillStyle = '#ff8fb0'; g.fillRect(1.5, 3, 2, 1.5); }
  else if (sk.shape === 'ufo') { g.fillStyle = sk.c2; g.globalAlpha = 0.8; g.beginPath(); g.ellipse(0, -3, 6, 6, 0, Math.PI, 0); g.fill(); g.globalAlpha = 1; body(sk.c); g.beginPath(); g.ellipse(0, 1, 11, 5, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(i * 5, 2, 1.3, 0, 7); g.fill(); } }
  else if (sk.shape === 'gem') { body(sk.c); g.beginPath(); g.moveTo(0, -10); g.lineTo(10, -2); g.lineTo(0, 10); g.lineTo(-10, -2); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(0, -10); g.lineTo(4, -2); g.lineTo(-4, -2); g.fill(); g.fillStyle = '#20083a'; g.fillRect(1, -1, 2.5, 2.5); g.fillRect(5, -1, 2.5, 2.5); }
  else if (sk.shape === 'ghost') { body(sk.c); g.globalAlpha = 0.9; g.beginPath(); g.arc(0, -2, 9, Math.PI, 0); g.lineTo(9, 9); for (let i = 0; i < 4; i++) g.lineTo(9 - (i + 0.5) * 4.5, 9 - (i % 2 ? 0 : 4)); g.lineTo(-9, 9); g.closePath(); g.fill(); g.globalAlpha = 1; g.fillStyle = sk.c2; g.beginPath(); g.ellipse(0, -2, 2, 3, 0, 0, 7); g.ellipse(5, -2, 2, 3, 0, 0, 7); g.fill(); }
  g.restore();
}
function render() {
  S.begin();
  const W = S.W, H = S.H;
  if (!game) { const bg = bgFor(0, W, H); ctx.drawImage(bg.sky, 0, 0, W, H); return; }
  if (game.online) netHud(W, H);
  else if (game.kind === 'vs') {
    const h2 = H / 2;
    drawView(game.runners[0], 0, 0, W, h2 - 1, (game.bot ? T('Bạn', 'You') : T('Người 1', 'Player 1')) + '  ' + '●'.repeat(game.wins[0]) + '○'.repeat(3 - game.wins[0]));
    drawView(game.runners[1], 0, h2 + 1, W, h2 - 1, (game.bot ? T('Máy', 'CPU') : T('Người 2', 'Player 2')) + '  ' + '●'.repeat(game.wins[1]) + '○'.repeat(3 - game.wins[1]));
    ctx.fillStyle = ZT[game.zone].a; ctx.fillRect(0, h2 - 1.5, W, 3);
    const lead = game.runners[0].dist - game.runners[1].dist;
    txt(ctx, (lead >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(lead / TS)) + ' m', W - 14, h2, { size: 12, align: 'right', color: '#fff', stroke: 'rgba(0,0,0,.7)' });
    if (game.startT > 0) txt(ctx, T('Hiệp ', 'Round ') + game.round, W / 2, H / 2, { size: 34, color: '#fff', stroke: ZT[game.zone].a, sw: 6 });
    if (game.roundOver > 0) { const w = game.roundWinner; txt(ctx, w < 0 ? T('Hòa!', 'Draw!') : (w === 0 ? (game.bot ? T('Bạn ghi điểm!', 'Your point!') : T('Người 1 ghi điểm!', 'P1 scores!')) : (game.bot ? T('Máy ghi điểm!', 'CPU scores!') : T('Người 2 ghi điểm!', 'P2 scores!'))), W / 2, w === 1 ? H * 0.75 : H * 0.25, { size: 26, color: '#ffe36a', stroke: 'rgba(0,0,0,.7)', sw: 6 }); }
    if (game.startT > 0 && Hub.isTouch) { txt(ctx, T('Chạm nửa trên', 'Tap top half'), W / 2, h2 * 0.5, { size: 14, color: 'rgba(255,255,255,.8)' }); txt(ctx, T('Chạm nửa dưới', 'Tap bottom half'), W / 2, h2 * 1.5, { size: 14, color: 'rgba(255,255,255,.8)' }); }
  } else {
    const R = game.runners[0];
    drawView(R, 0, 0, W, H);
    // HUD
    const sa = Hub.safe || { t: 0, l: 0 }, top = 8 + sa.t / S.k, left = 10 + sa.l / S.k;
    if (game.kind === 'lv') {
      const k = clamp(R.x / (R.tr.len * TS - 20 * TS), 0, 1);
      rr(ctx, left, top, Math.min(260, W * 0.5), 8, 4); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fill();
      rr(ctx, left, top, Math.max(8, Math.min(260, W * 0.5) * k), 8, 4); ctx.fillStyle = ZT[game.zone].a; ctx.fill();
      txt(ctx, (game.z + 1) + '-' + (game.l + 1), left, top + 24, { size: 13, align: 'left', color: '#fff' });
      for (let i = 0; i < 3; i++) star(left + 50 + i * 20, top + 24, 7, 0, i < R.stars ? '#ffe36a' : 'rgba(255,255,255,.2)', '#fff');
      txt(ctx, '◆ ' + R.coins, left + 118, top + 24, { size: 12, align: 'left', color: '#ffe36a' });
    } else {
      txt(ctx, Math.round(R.dist / TS) + ' m', left, top + 14, { size: 20, align: 'left', color: '#fff', stroke: 'rgba(0,0,0,.5)' });
      txt(ctx, '◆ ' + R.coins + (D.best ? '   ' + T('Kỷ lục ', 'Best ') + D.best + ' m' : ''), left, top + 36, { size: 12, align: 'left', color: '#ffe36a' });
    }
    if (game.startT > 0 && !R.check && R.flips === 0 && !game.deaths) txt(ctx, Hub.isTouch ? T('Chạm để lật trọng lực', 'Tap to flip gravity') : T('Space / ↑ để lật trọng lực', 'Space / ↑ to flip gravity'), W / 2, H / 2, { size: 18, color: '#fff', stroke: 'rgba(0,0,0,.6)', sw: 5 });
  }
  F.drawFlash(ctx, W, H);
}

// ---------- menu ----------
function showTitle() {
  game = null; mode = 'menu'; $('pauseBtn').hidden = true;
  music.play({ id: 'menu', bpm: 100, root: 110, scale: [0, 3, 5, 7, 10], prog: [0, 3, 4, 2], seed: 3, lead: 'triangle', beat: 'k.......s.......' });
  U.show(`<div class="sp"></div>
    <h1 class="u-logo">${T('Lật Trọng Lực', 'Gravity Flip')}<small>${T('Chạm · Lật · Bay', 'Tap · Flip · Fly')}</small></h1>
    <canvas class="u-hero" id="hero" width="420" height="140" aria-hidden="true"></canvas>
    <div class="u-stats"><div><b>★ ${starsTotal()}/${ZONES * PER_ZONE * 3}</b><small>${T('Sao', 'Stars')}</small></div><div><b>${D.best} m</b><small>${T('Vô tận', 'Endless')}</small></div><div><b>◆ ${D.coins}</b><small>${T('Xu', 'Coins')}</small></div></div>
    <div class="u-col">
      <button class="btn pri" data-act="play" data-focus>▶ ${T('Chiến dịch', 'Campaign')} <small style="opacity:.7">${D.cur[0] + 1}-${D.cur[1] + 1}</small></button>
      <div class="u-row" style="width:100%"><button class="btn" style="flex:1" data-act="levels">🗺️ ${T('Chọn màn', 'Levels')}</button><button class="btn" style="flex:1" data-act="endless">∞ ${T('Vô tận', 'Endless')}</button></div>
      <div class="u-row" style="width:100%"><button class="btn" style="flex:1" data-act="vs">👥 ${T('2 người', '2 players')}</button><button class="btn" style="flex:1" data-act="vsbot">🤖 ${T('Đấu máy', 'vs CPU')}</button></div>
      ${NET.supported ? `<button class="btn" data-act="online">🌐 Online · ${T('mỗi người một máy', 'one device each')}</button>` : ''}
      <button class="btn" data-act="shop">🎨 ${T('Cửa hàng', 'Shop')}</button>
    </div>
    <p class="u-keys">${Hub.isTouch ? T('Chạm màn hình để đảo trọng lực (chỉ khi đang chạm sàn hoặc trần).', 'Tap to flip gravity (only while touching floor or ceiling).') : T('<kbd>Space</kbd> / <kbd>↑</kbd> lật trọng lực · 2 người: <kbd>W</kbd> và <kbd>↑</kbd>', '<kbd>Space</kbd> / <kbd>↑</kbd> flip gravity · 2 players: <kbd>W</kbd> and <kbd>↑</kbd>')}</p>
    <div class="sp"></div>`);
  hero();
}
function hero() {
  const c = $('hero'); if (!c) return; const g = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); c.width = 420 * dpr; c.height = 140 * dpr;
  const sk = SKINS.find((s) => s.id === D.skin) || SKINS[0]; const th = ZT[0];
  const tick = () => {
    if (!c.isConnected) return; requestAnimationFrame(tick);
    const t = performance.now() / 1000; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, 420, 140);
    g.strokeStyle = th.a; g.lineWidth = 2.5; g.shadowColor = th.a; g.shadowBlur = 10;
    g.beginPath(); g.moveTo(10, 20); g.lineTo(410, 20); g.moveTo(10, 120); g.lineTo(410, 120); g.stroke(); g.shadowBlur = 0;
    const ph = t % 2, up = ph >= 1, k = Math.min(1, (ph % 1) / 0.32), e = easeOut(k);
    const y = up ? lerp(108, 32, e) : lerp(32, 108, e);
    for (let i = 1; i < 16; i++) { const tt = t - i * 0.018, p2 = ((tt % 2) + 2) % 2, u2 = p2 >= 1, k2 = Math.min(1, (p2 % 1) / 0.32), yy = u2 ? lerp(108, 32, easeOut(k2)) : lerp(32, 108, easeOut(k2)); g.globalAlpha = 0.5 * (1 - i / 16); g.fillStyle = sk.c; g.beginPath(); g.arc(210 - i * 8, yy, 7 * (1 - i / 16) + 1.5, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    drawSkin(g, 210, y, sk, up ? Math.PI * k : Math.PI * (1 - k), 0, t);
  };
  tick();
}
let lvZone = 0;
function showLevels(z) {
  game = null; mode = 'menu'; if (z != null) lvZone = z; else lvZone = D.cur[0];
  const tabs = ZT.map((t, i) => `<button class="w-tab" data-act="zone" data-v="${i}" aria-pressed="${i === lvZone}" ${zoneOpen(i) ? '' : 'disabled'} style="background:linear-gradient(160deg,${t.sky[2]},${t.sky[0]})"><small>${zoneOpen(i) ? T('Khu ', 'Zone ') + (i + 1) : '🔒 ★' + ZONE_NEED[i]}</small>${esc(T(t.n, t.e))}</button>`).join('');
  let gr = '';
  for (let l = 0; l < PER_ZONE; l++) { const d = D.done[lvZone + '-' + l], ok = lvOpen(lvZone, l); gr += `<button class="lv" data-act="lv" data-v="${lvZone}-${l}" ${ok ? '' : 'disabled'}>${ok ? l + 1 : '<span class="lk">🔒</span>'}${d ? `<small>${'★'.repeat(d.s)}${'☆'.repeat(3 - d.s)}</small>` : ''}</button>`; }
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Chọn màn', 'Levels')}</h2><span class="pill">★ ${starsTotal()}</span></div>
    <div class="w-tabs">${tabs}</div><div class="u-grid">${gr}</div>
    <p class="u-keys">${T('Mỗi màn có 3 ngôi sao. Gom sao để mở khu mới. Cột sáng là điểm lưu – vỡ thì chạy lại từ đó.', 'Each level hides 3 stars. Collect stars to open new zones. Light gates are checkpoints.')}</p>`);
}
function showShop(tab) {
  game = null; mode = 'menu'; tab = tab || 'skin';
  const list = tab === 'skin' ? SKINS : TRAILS, own = tab === 'skin' ? D.skins : D.trails, cur = tab === 'skin' ? D.skin : D.trail;
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Cửa hàng', 'Shop')}</h2><span class="pill">◆ ${D.coins}</span></div>
    <div class="u-tabs"><button data-act="shoptab" data-v="skin" aria-pressed="${tab === 'skin'}">${T('Nhân vật', 'Runners')}</button><button data-act="shoptab" data-v="trail" aria-pressed="${tab === 'trail'}">${T('Vệt sáng', 'Trails')}</button></div>
    <div class="u-cards">${list.map((s) => { const o = own.includes(s.id), on = cur === s.id; return `<div class="card${on ? ' sel' : ''}"><canvas data-${tab}="${s.id}" width="150" height="72"></canvas><h4>${esc(T(s.n, s.e))}</h4><button class="btn sm${o ? '' : ' gold'}" data-act="buy" data-v="${tab}:${s.id}" ${on ? 'disabled' : ''}>${on ? T('Đang dùng', 'In use') : o ? T('Dùng', 'Use') : '◆ ' + s.price}</button></div>`; }).join('')}</div>`);
  document.querySelectorAll('canvas[data-skin],canvas[data-trail]').forEach((c) => {
    const g = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); c.width = 150 * dpr; c.height = 72 * dpr; g.scale(dpr, dpr);
    if (c.dataset.skin) { g.scale(2, 2); drawSkin(g, 37, 18, SKINS.find((s) => s.id === c.dataset.skin), 0, 0, 0); }
    else {
      const id = c.dataset.trail, sk = SKINS.find((s) => s.id === D.skin) || SKINS[0];
      for (let i = 0; i < 24; i++) { const x = 20 + i * 4, y = 36 + Math.sin(i * 0.3) * 12, k = i / 24; g.globalAlpha = k; if (id === 'rainbow') { g.fillStyle = `hsl(${i * 15},95%,62%)`; g.fillRect(x, y - 5 * k, 4, 10 * k); } else if (id === 'ribbon') { g.fillStyle = sk.c; g.fillRect(x, y - 5 * k, 4, 10 * k); } else if (id === 'spark') { g.fillStyle = i % 2 ? '#ffe36a' : sk.c; g.fillRect(x + rand(-3, 3), y + rand(-6, 6) * (1 - k), 2.5, 2.5); } else if (id === 'pixel') { if (i % 2) { g.fillStyle = i % 4 === 1 ? sk.c : sk.c2; g.fillRect(x, y - 3, 6 * k + 1, 6 * k + 1); } } else if (id === 'bubble') { if (i % 3 === 0) { g.strokeStyle = sk.c; g.beginPath(); g.arc(x, y, 2 + (1 - k) * 5, 0, 7); g.stroke(); } } }
      g.globalAlpha = 1; drawSkin(g, 124, 36 + Math.sin(23 * 0.3) * 12, sk, 0, 0, 0);
    }
  });
}
U.on('home', showTitle);
U.on('play', () => { const [z, l] = D.cur; startLevel(z, l); });
U.on('levels', () => showLevels());
U.on('zone', (v) => showLevels(+v));
U.on('lv', (v) => { const [z, l] = v.split('-').map(Number); startLevel(z, l); });
U.on('endless', startEndless);
U.on('vs', () => startVs(0));
U.on('vsbot', () => showBotPick());
U.on('online', () => { if (NET.active) NET.ready(); else NET.open(); });
U.on('bot', (v) => startVs(+v));
U.on('shop', () => showShop());
U.on('shoptab', (v) => showShop(v));
U.on('next', () => { let { z, l } = game; l++; if (l >= PER_ZONE) { z++; l = 0; } startLevel(z, l); });
U.on('retry', () => startLevel(game.z, game.l));
U.on('buy', (v) => {
  const [tab, id] = v.split(':'), list = tab === 'skin' ? SKINS : TRAILS, own = tab === 'skin' ? D.skins : D.trails, it = list.find((s) => s.id === id);
  if (own.includes(id)) { if (tab === 'skin') D.skin = id; else D.trail = id; }
  else if (D.coins >= it.price) { D.coins -= it.price; own.push(id); if (tab === 'skin') D.skin = id; else D.trail = id; snd.win(); if (D.skins.length + D.trails.length >= 5) Hub.unlock('shopper'); }
  else { snd.hurt(); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); return; }
  sv.save(); showShop(tab);
});
function showBotPick() {
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Đấu với máy', 'vs CPU')}</h2></div><div class="sp"></div>
    <p class="u-sub">${T('Hai đường chạy giống hệt nhau. Ai vỡ trước thua hiệp – thắng 3 hiệp là thắng trận.', 'Two identical tracks. Crash first and you lose the round – first to 3 wins.')}</p>
    <div class="u-col"><button class="btn" data-act="bot" data-v="1">🙂 ${T('Dễ', 'Easy')}</button><button class="btn pri" data-act="bot" data-v="2" data-focus>😎 ${T('Vừa', 'Normal')}</button><button class="btn" data-act="bot" data-v="3">🤖 ${T('Khó', 'Hard')}</button></div><div class="sp"></div>`);
}

// chạm: 1 người – cả màn; 2 người – nửa trên / nửa dưới
$('area').addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || !game) return; e.preventDefault();
  const [, y] = S.toLocal(e.clientX, e.clientY);
  if (game.kind === 'vs' && !game.online) tap[y < S.H / 2 ? 0 : 1] = true; else tap[0] = true;
});
$('pauseBtn').style.display = 'none'; Hub.menuPos = 'tr'; // [w28] nút ☰ của Hub (cùng chỗ góc phải) thay nút tạm dừng riêng – chỉ một lối vào menu
Hub.on('restart', () => {
  if (game && game.online) { if (mode === 'over' && NET.active) NET.ready(); else if (mode === 'over') { game = null; NET.open(); } else Hub.toast(T('Đang đấu online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; }
  if (!game) return showTitle();
  if (game.kind === 'lv') startLevel(game.z, game.l); else if (game.kind === 'end') startEndless(); else startVs(game.bot);
});
Hub.onBack(() => { if (mode === 'menu' && !$('hero')) { showTitle(); return true; } return undefined; });
Hub.loop(update, render, 120).start();
showTitle();
// ---------- [w25] Online ----------
function netRound(g) {
  const nm = !game || !game.online || game.m !== g.cfg.m;
  if (nm) NET.wins = [0, 0];
  const me = NET.me, round = nm ? 1 : game.round + 1;
  game = { kind: 'vs', online: true, m: g.cfg.m, zone: g.cfg.z | 0, round, wins: [NET.wins[me], NET.wins[1 - me]], t: 0, startT: 1.4, roundOver: 0, p2skin: D.skin === 'slime' ? 'cube' : 'slime', runners: [newRunner(makeTrack({ seed: g.seed, endless: true }), { speed: 240, id: 0 })] };
  if (mode !== 'play') begin(); else { F.clear(); }
}
function netRes(r) {
  if (!game || !game.online) return;
  game.wins = r.wins.slice(); game.roundOver = 1.8; game.roundWinner = r.win ? 0 : r.tie ? -1 : 1; game.foe = r.theirs;
  if (r.win) snd.win ? snd.win() : 0; else if (!r.tie) snd.hurt();
  if (r.forfeit || game.wins[0] >= 3 || game.wins[1] >= 3) {
    NM.over = true; game.roundOver = 99; const gref = game;
    setTimeout(() => {
      if (game !== gref) return; mode = 'over'; $('pauseBtn').hidden = true; const w = game.wins[0] > game.wins[1] || r.forfeit;
      if (w) { D.vsWins++; Hub.unlock('versus'); sv.save(); }
      Hub.gameOver({ title: r.forfeit ? T('Đối thủ bỏ cuộc – bạn thắng!', 'Rival left – you win!') : w ? T('Bạn thắng trận!', 'You win the match!') : T('Bạn thua trận!', 'You lose the match!'), won: !!w, lines: [T('Tỉ số', 'Score') + ': ' + game.wins[0] + ' – ' + game.wins[1], NET.foeName], againLabel: NET.active ? T('Đấu lại', 'Rematch') : T('Tạo phòng mới', 'New room') });
    }, r.forfeit ? 200 : 1400);
  }
}
function drawGhost() {
  const s = NET.sample(20); if (!s || !game.runners[0]) return; s.y = clamp(s.y, 0, TH - 18);
  const sk = SKINS.find((q) => q.id === game.p2skin) || SKINS[1];
  ctx.globalAlpha = s.a ? 0.45 : 0.18; drawSkin(ctx, s.x + 9, s.y + 9, sk, s.r || 0, 0, tAll); ctx.globalAlpha = 1;
}
function netHud(W, H) {
  const R = game.runners[0], sa = Hub.safe || { t: 0, l: 0, r: 0 }, top = 8 + sa.t / S.k, left = 10 + sa.l / S.k, s = NET.peer.last;
  drawView(R, 0, 0, W, H);
  const dots = (n) => '●'.repeat(n) + '○'.repeat(Math.max(0, 3 - n));
  txt(ctx, T('Bạn', 'You') + '  ' + dots(game.wins[0]), left, top + 14, { size: 15, align: 'left', color: rcol(R), stroke: 'rgba(0,0,0,.6)' });
  const sk = SKINS.find((q) => q.id === game.p2skin) || SKINS[1];
  txt(ctx, NET.foeName.slice(0, 14) + '  ' + dots(game.wins[1]), left, top + 34, { size: 13, align: 'left', color: sk.c, stroke: 'rgba(0,0,0,.6)' });
  if (s) { const lead = R.dist - s.d; txt(ctx, (lead >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(lead / TS)) + ' m', left, top + 54, { size: 13, align: 'left', color: '#fff', stroke: 'rgba(0,0,0,.7)' }); }
  if (game.startT > 0) txt(ctx, T('Hiệp ', 'Round ') + game.round, W / 2, H * 0.4, { size: 34, color: '#fff', stroke: ZT[game.zone].a, sw: 6 });
  if (game.startT > 0 && game.round === 1) txt(ctx, Hub.isTouch ? T('Chạm để lật trọng lực', 'Tap to flip gravity') : T('Space / ↑ để lật trọng lực', 'Space / ↑ to flip gravity'), W / 2, H * 0.4 + 40, { size: 16, color: '#fff', stroke: 'rgba(0,0,0,.6)', sw: 5 });
  if (game.roundOver > 0 && game.roundOver < 50) { const w = game.roundWinner; txt(ctx, w < 0 ? T('Hòa!', 'Draw!') : w === 0 ? T('Bạn thắng hiệp!', 'Your round!') : T('Đối thủ thắng hiệp', 'Rival takes the round'), W / 2, H * 0.3, { size: 26, color: '#ffe36a', stroke: 'rgba(0,0,0,.7)', sw: 5 }); }
  else if (!R.alive && !game.roundOver) txt(ctx, T('Vỡ rồi! Chờ đối thủ…', 'Crashed! Waiting…'), W / 2, H * 0.3, { size: 20, color: '#fff', stroke: 'rgba(0,0,0,.7)', sw: 5 });
  else if (game.next) txt(ctx, T('Chờ hiệp sau…', 'Next round…'), W / 2, H * 0.3, { size: 20, color: '#fff', stroke: 'rgba(0,0,0,.7)', sw: 5 });
}
window.__t = { get mode() { return mode; }, get game() { return game; }, D, level: startLevel, endless: startEndless, vs: startVs, title: showTitle, levels: showLevels, shop: showShop, flip() { tap[0] = true; }, finish: () => finishLevel(), net: NET, crash() { const R = game && game.runners[0]; if (R && R.alive) crash(R, 'test'); } };
