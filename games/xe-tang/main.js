// Xe Tăng Giữ Thành – bắn xe tăng bảo vệ căn cứ, 1 hoặc 2 người.
import { T as TS, N, FIELD, EMPTY, BRICK, STEEL, WATER, GRASS, BASE, STAGES, SPAWNS, P_SPAWN, WALL, BASE_POS, buildStage, at, rectHitsMap, overlap, DIRS, snap, bulletVsMap, ENEMY, roster, BONUS_AT, POWERS } from './logic.js';
import { makePad } from './pad.js';
import { fit16 } from './fit16.js';
import { Net2P, lerp, lerpList, q1 } from './net2p.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const HUD = 34, W = FIELD, H = FIELD + HUD;
const cv = $('cv');
const view = fit16(cv, W, H, {  });
let mode = Hub.get('mode', '1p');
let reach = Hub.get('reach', 0); // màn xa nhất đã mở (0-based)
let pick = Math.min(Hub.get('pick', 0), reach);
let online = false, eid = 0, bid = 0;
let g, stage, players = [], enemies = [], bullets = [], items = [], booms = [], queue, spawned, killed, spawnT, spawnIdx, freezeT, shovelT, state, stateT, score, lostLife, killsByType, started = false, tGlobal = 0;
const pad = Hub.isTouch ? makePad($('play'), { buttons: [{ id: 'fire', label: '●', aria: T('Bắn', 'Fire') }] }) : null;

// ---------- Menu ----------
function showMenu() {
  if (net.active) net.leave(true); online = false;
  state = 'menu'; Hub.music.stop();
  $('menu').hidden = false; $('play').hidden = true;
  $('m-title').textContent = T('Xe Tăng Giữ Thành', 'Tank Fort');
  $('m-sub').textContent = T('Bảo vệ viên ngọc căn cứ, hạ 20 xe địch mỗi màn. Qua 8 màn là hoàn thành chiến dịch!', 'Guard the base crystal and destroy 20 enemy tanks per stage. Clear 8 stages to win the campaign!');
  $('m-stage').textContent = T('Chọn màn', 'Choose stage');
  $('go').textContent = '▶ ' + T('Bắt đầu', 'Start');
  const two = $('modes').querySelector('[data-mode="2p"]');
  two.hidden = Hub.isTouch; if (Hub.isTouch) mode = '1p';
  let nb = $('modes').querySelector('[data-mode="online"]');
  if (!nb && Hub.net && Hub.net.supported) { nb = document.createElement('button'); nb.dataset.mode = 'online'; $('modes').appendChild(nb); }
  if (nb) nb.textContent = '🌐 Online';
  $('modes').querySelectorAll('button:not([data-mode="online"])').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.mode === mode); b.textContent = b.dataset.mode === '1p' ? T('1 người', '1 player') : T('2 người', '2 players'); });
  $('stages').innerHTML = STAGES.map((s, i) => '<button data-s="' + i + '" aria-pressed="' + (i === pick) + '"' + (i > reach ? ' disabled' : '') + '><canvas class="thumb" width="104" height="104" aria-hidden="true"></canvas><b>' + (i + 1) + '. ' + T(s.name, s.name_en) + '</b><small>' + (i > reach ? '🔒' : i < reach ? '✓ ' + T('Đã qua', 'Cleared') : '★ ' + T('Mới', 'New')) + '</small></button>').join('');
  // [w20 g1] ảnh thu nhỏ bản đồ từng màn trên thẻ chọn màn
  $('stages').querySelectorAll('canvas.thumb').forEach((c, i) => drawThumb(c, i));
  $('m-keys').textContent = Hub.isTouch ? T('Giữ nút hướng để chạy, nút ● để bắn.', 'Hold the d-pad to drive, ● to fire.')
    : mode === '2p' ? T('Người 1: W A S D + Space · Người 2: phím mũi tên + Enter · Tay cầm cũng được', 'Player 1: W A S D + Space · Player 2: arrow keys + Enter · Gamepads work too')
      : T('Mũi tên hoặc W A S D để chạy · Space / J để bắn · P tạm dừng', 'Arrows or W A S D to drive · Space / J to fire · P to pause');
}
const THC = ['#2b3a2f', '#c8693e', '#aab4c4', '#3d8fd6', '#4f9e48', '#f2c14e'];
function drawThumb(c, i) { const m = buildStage(i), x = c.getContext('2d'), k = c.width / N; x.fillStyle = THC[0]; x.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) { const v = m[y * N + xx]; if (!v) continue; x.fillStyle = THC[v] || '#fff'; x.fillRect(xx * k, y * k, k + 0.3, k + 0.3); if (v === BRICK && (xx + y) % 2) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(xx * k, y * k + k / 2, k, 1); } } }
$('modes').onclick = (e) => { const b = e.target.closest('[data-mode]'); if (!b) return; if (b.dataset.mode === 'online') { net.open(); return; } mode = b.dataset.mode; Hub.set('mode', mode); showMenu(); };
$('stages').onclick = (e) => { const b = e.target.closest('[data-s]'); if (!b || b.disabled) return; pick = +b.dataset.s; Hub.set('pick', pick); showMenu(); };
$('go').onclick = () => { $('go').blur(); newGame(pick); };

// ---------- Ván chơi ----------
function newGame(s, on) {
  if (!on && net.active) net.leave(true);
  online = !!on; eid = bid = 0; evq.length = 0;
  score = 0; killsByType = [0, 0, 0, 0];
  players = (mode === '2p' || online ? [0, 1] : [0]).map((i) => ({ i, lives: 3, star: 0, score: 0 }));
  $('menu').hidden = true; $('play').hidden = false;
  startStage(s);
  Hub.started();
}
function startStage(s) {
  stage = s; g = buildStage(s);
  bullets = []; items = []; booms = []; enemies = [];
  queue = roster(s); spawned = 0; killed = 0; spawnT = 0.5; spawnIdx = 1; freezeT = 0; shovelT = 0; lostLife = false;
  for (const p of players) placePlayer(p, true);
  state = 'intro'; stateT = 1.6;
  Hub.music.stop(); Hub.sound.play('open');
  view.resize();
}
function placePlayer(p, fresh) {
  const sp = P_SPAWN[p.i];
  Object.assign(p, { x: sp.x * TS, y: sp.y * TS, w: 32, h: 32, dir: 'up', alive: p.lives > 0, shield: fresh ? 2 : 3, cd: 0, respawn: 0, moving: false, anim: 0, sp: (p.sp | 0) + 1 });
}
function tanks() { return players.filter((p) => p.alive).concat(enemies); }
function tryMove(t, dir, spd, dt) {
  const [dx, dy] = DIRS[dir];
  if (dir !== t.dir) { if (dx && !DIRS[t.dir][0]) t.y = snap(t.y); else if (dy && !DIRS[t.dir][1]) t.x = snap(t.x); t.dir = dir; }
  const nx = t.x + dx * spd * dt, ny = t.y + dy * spd * dt;
  if (rectHitsMap(g, nx + 1, ny + 1, 30, 30)) {
    return false;
  }
  const nr = { x: nx + 1, y: ny + 1, w: 30, h: 30 }, or = { x: t.x + 1, y: t.y + 1, w: 30, h: 30 };
  for (const o of tanks()) { if (o === t) continue; const r = { x: o.x + 1, y: o.y + 1, w: 30, h: 30 }; if (overlap(nr, r) && !overlap(or, r)) return false; }
  t.x = nx; t.y = ny; t.anim += spd * dt;
  return true;
}
function fire(t, owner, speed, power) {
  const [dx, dy] = DIRS[t.dir];
  const b = { id: ++bid, x: t.x + 16 - 3 + dx * 14, y: t.y + 16 - 3 + dy * 14, w: 6, h: 6, dx, dy, speed, owner, power, from: t };
  bullets.push(b);
  fireSnd(owner); ev(['f', owner]);
}
function fireSnd(owner) { if (owner !== 'e') Hub.sound.tone(520, 0.05, 'square', 0.06); else Hub.sound.tone(300, 0.04, 'square', 0.03); }
function boom(x, y, big) { booms.push({ x, y, t: 0, big }); if (big) { Hub.sound.play('boom'); Hub.vibrate(30); } ev(['b', Math.round(x), Math.round(y), big ? 1 : 0]); }
const evq = [];
function ev(e) { if (online && net.host && evq.length < 80) evq.push(e); }

// ---------- Cập nhật ----------
const held = new Set(), order = [];
const K = {
  1: { up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], fire: ['Space', 'KeyJ', 'KeyK', 'Enter', 'KeyF'] },
  p0: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], fire: ['Space', 'KeyF', 'KeyG'] },
  p1: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], fire: ['Enter', 'NumpadEnter', 'KeyL', 'Numpad0', 'ShiftRight'] }
};
function control(p) {
  const map = mode === '2p' && !online ? K['p' + p.i] : K[1];
  let dir = null;
  for (let k = order.length - 1; k >= 0 && !dir; k--) for (const d of ['up', 'down', 'left', 'right']) if (map[d].includes(order[k])) { dir = d; break; }
  let fireNow = map.fire.some((c) => held.has(c));
  if (p.i === (online ? net.me : 0) && pad) { dir = pad.dir || dir; fireNow = fireNow || pad.btn.fire; }
  try {
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean)[online ? 0 : p.i] : null;
    if (gp) {
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, bt = (n) => gp.buttons[n] && gp.buttons[n].pressed;
      if (bt(12) || ay < -0.5) dir = 'up'; else if (bt(13) || ay > 0.5) dir = 'down'; else if (bt(14) || ax < -0.5) dir = 'left'; else if (bt(15) || ax > 0.5) dir = 'right';
      if (bt(0) || bt(1) || bt(2)) fireNow = true;
    }
  } catch (e) { /* */ }
  return { dir, fire: fireNow };
}
function update(dt) {
  step(dt);
  if (online && net.host && g && state !== 'menu' && state !== 'over') hostPush();
}
function step(dt) {
  tGlobal += dt;
  for (const b of booms) b.t += dt;
  booms = booms.filter((b) => b.t < (b.big ? 0.6 : 0.3));
  if (state === 'menu' || !g) return;
  if (online) { if (net.hold) return; if (!net.host) { guestUpdate(dt); return; } }
  if (state === 'intro') { stateT -= dt; if (stateT <= 0) { state = 'play'; Hub.music.start(132); } return; }
  if (state === 'over' || state === 'won') return;
  if (state === 'clear') { stateT -= dt; if (stateT <= 0) nextStage(); return; }
  if (state === 'lost') { stateT -= dt; if (stateT <= 0) gameOver(); return; }
  freezeT = Math.max(0, freezeT - dt);
  if (shovelT > 0) { shovelT -= dt; if (shovelT <= 0) setWall(BRICK); else if (shovelT < 3) setWall(Math.floor(shovelT * 4) % 2 ? STEEL : BRICK); }
  // người chơi
  for (const p of players) {
    if (!p.alive) { if (p.respawn > 0) { p.respawn -= dt; if (p.respawn <= 0 && p.lives > 0) placePlayer(p, false); } continue; }
    p.shield = Math.max(0, p.shield - dt); p.cd = Math.max(0, p.cd - dt);
    const remote = online && p.i !== net.me, c = remote ? remoteCtl(p) : control(p);
    if (!remote) { p.moving = !!c.dir; if (c.dir) tryMove(p, c.dir, 84, dt); }
    const mine = bullets.filter((b) => b.from === p).length;
    if (c.fire && p.cd <= 0 && mine < (p.star >= 2 ? 2 : 1)) { fire(p, 'p' + p.i, p.star >= 1 ? 400 : 270, p.star >= 3); p.cd = 0.16; if (remote) p.fq = c.fq; }
    for (const it of items) if (!it.got && overlap({ x: p.x, y: p.y, w: 32, h: 32 }, { x: it.x, y: it.y, w: 32, h: 32 })) take(p, it);
  }
  items = items.filter((it) => !it.got && (it.life -= dt) > 0);
  // sinh xe địch
  const cap = mode === '2p' || online ? 6 : 4;
  spawnT -= dt;
  if (spawnT <= 0 && spawned < 20 && enemies.length < cap) {
    for (let k = 0; k < 3; k++) {
      const sp = SPAWNS[(spawnIdx + k) % 3], r = { x: sp.x * TS, y: sp.y * TS, w: 32, h: 32 };
      if (tanks().some((o) => overlap(r, { x: o.x, y: o.y, w: 32, h: 32 }))) continue;
      const type = queue[spawned];
      enemies.push({ id: ++eid, x: r.x, y: r.y, w: 32, h: 32, dir: 'down', type, hp: ENEMY[type].hp, bonus: BONUS_AT.includes(spawned), appear: 0.9, turnT: 1, shootT: 1 + Math.random(), anim: 0 });
      spawned++; spawnIdx = (spawnIdx + k + 1) % 3; spawnT = Math.max(1.1, 2.6 - stage * 0.08); break;
    }
    if (spawnT <= 0) spawnT = 0.3;
  }
  // xe địch
  for (const e of enemies) {
    if (e.appear > 0) { e.appear -= dt; continue; }
    if (freezeT > 0) continue;
    const E = ENEMY[e.type];
    e.turnT -= dt;
    const moved = tryMove(e, e.dir, E.speed, dt);
    if (!moved || e.turnT <= 0) {
      if (!moved && Math.random() < 0.4) e.shootT = Math.min(e.shootT, 0.05);
      e.dir = chooseDir(e); e.turnT = 0.6 + Math.random() * 2.2;
      if (e.dir !== e.lastDir) { if (DIRS[e.dir][0]) e.y = snap(e.y); else e.x = snap(e.x); }
      e.lastDir = e.dir;
    }
    e.shootT -= dt;
    if (e.shootT <= 0) { if (!bullets.some((b) => b.from === e)) fire(e, 'e', E.bullet, false); e.shootT = E.cd[0] + Math.random() * (E.cd[1] - E.cd[0]); }
  }
  updateBullets(dt);
  if (killed >= 20 && state === 'play') { state = 'clear'; stateT = 2.4; Hub.music.stop(); Hub.sound.play('win'); onClear(); }
}
function chooseDir(e) {
  const r = Math.random();
  const live = players.filter((p) => p.alive);
  const tgt = r < 0.55 || !live.length ? { x: BASE_POS.x * TS, y: BASE_POS.y * TS } : live[Math.floor(Math.random() * live.length)];
  if (r < 0.2) return 'down';
  if (r < 0.75) { const dx = tgt.x - e.x, dy = tgt.y - e.y; return Math.abs(dx) > Math.abs(dy) && Math.random() < 0.7 ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }
  return ['up', 'down', 'left', 'right'][Math.floor(Math.random() * 4)];
}
function updateBullets(dt) {
  for (const b of bullets) {
    if (b.dead) continue;
    for (let s = 0; s < 2 && !b.dead; s++) {
      b.x += b.dx * b.speed * dt / 2; b.y += b.dy * b.speed * dt / 2;
      const r = bulletVsMap(g, b);
      if (r.hit) {
        b.dead = true;
        if (r.base) { baseHit(); break; }
        boom(b.x + 3, b.y + 3, false);
        if (r.steel && b.owner !== 'e') Hub.sound.tone(900, 0.04, 'triangle', 0.05);
        else if (r.broke && r.broke.length && b.owner !== 'e') Hub.sound.tone(160, 0.05, 'square', 0.05);
        break;
      }
      // đạn chạm đạn
      for (const o of bullets) if (o !== b && !o.dead && (o.owner === 'e') !== (b.owner === 'e') && overlap(b, o)) { b.dead = o.dead = true; boom(b.x + 3, b.y + 3, false); }
      if (b.dead) break;
      if (b.owner === 'e') {
        for (const p of players) if (p.alive && overlap(b, { x: p.x + 2, y: p.y + 2, w: 28, h: 28 })) { b.dead = true; hitPlayer(p); break; }
      } else {
        for (const e of enemies) if (!e.dead && e.appear <= 0 && overlap(b, { x: e.x + 2, y: e.y + 2, w: 28, h: 28 })) { b.dead = true; hitEnemy(e, players[+b.owner[1]]); break; }
      }
    }
  }
  bullets = bullets.filter((b) => !b.dead);
  enemies = enemies.filter((e) => !e.dead);
}
function hitEnemy(e, p) {
  if (e.bonus) { e.bonus = false; dropItem(); }
  e.hp--;
  if (e.hp > 0) { Hub.sound.tone(700, 0.05, 'square', 0.06); return; }
  e.dead = true; killed++; killsByType[e.type]++;
  const pts = ENEMY[e.type].score; score += pts; if (p) p.score += pts;
  boom(e.x + 16, e.y + 16, true);
  const tk = (Hub.get('kills', 0) || 0) + 1; Hub.set('kills', tk); if (tk >= 100) Hub.unlock('kills100');
  if (e.type === 3) Hub.unlock('armor');
}
function hitPlayer(p) {
  if (p.shield > 0) { Hub.sound.tone(1000, 0.04, 'triangle', 0.05); return; }
  p.alive = false; p.lives--; p.star = 0; p.respawn = 1.2; lostLife = true;
  boom(p.x + 16, p.y + 16, true); Hub.vibrate([60, 30, 60]);
  if (players.every((q) => q.lives <= 0)) { state = 'lost'; stateT = 1.4; Hub.music.stop(); Hub.sound.play('lose'); }
}
function baseHit() {
  for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) g[(BASE_POS.y + dy) * N + BASE_POS.x + dx] = 9; // ngọc vỡ (vẫn chặn)
  boom(BASE_POS.x * TS + 16, BASE_POS.y * TS + 16, true); boom(BASE_POS.x * TS + 8, BASE_POS.y * TS + 24, true);
  state = 'lost'; stateT = 1.6; Hub.music.stop(); Hub.sound.play('lose'); Hub.vibrate([100, 40, 100]);
}
function setWall(c) { for (const w of WALL) g[w.y * N + w.x] = c; }
function dropItem() {
  let x, y, tries = 0;
  do { x = Math.floor(Math.random() * 12) * 32; y = Math.floor(Math.random() * 11) * 32; tries++; } while (tries < 40 && rectHitsMap(g, x + 6, y + 6, 20, 20));
  items = [{ kind: POWERS[Math.floor(Math.random() * POWERS.length)], x, y, life: 14 }];
  Hub.sound.play('bonus');
}
const itemName = (k) => ({ star: T('Ngôi sao: súng mạnh hơn', 'Star: stronger gun'), grenade: T('Lựu đạn: nổ tung xe địch', 'Grenade: all enemies destroyed'), helmet: T('Mũ bảo hiểm: bất tử 10 giây', 'Helmet: 10 s invincible'), shovel: T('Xẻng: tường thép quanh căn cứ', 'Shovel: steel walls round the base'), clock: T('Đồng hồ: địch đứng im 8 giây', 'Clock: enemies frozen for 8 s'), tank: T('Thêm một mạng', 'Extra life') })[k];
function take(p, it) {
  it.got = true; score += 500; p.score += 500; Hub.sound.play('unlock'); ev(['t', it.kind]);
  const name = itemName(it.kind);
  Hub.toast(name, 1400);
  if (it.kind === 'star') { p.star = Math.min(3, p.star + 1); if (p.star === 3) Hub.unlock('star3'); }
  else if (it.kind === 'grenade') { for (const e of enemies) if (e.appear <= 0) { e.dead = true; killed++; boom(e.x + 16, e.y + 16, true); } enemies = enemies.filter((e) => !e.dead); Hub.unlock('grenade'); }
  else if (it.kind === 'helmet') p.shield = 10;
  else if (it.kind === 'shovel') { setWall(STEEL); shovelT = 15; }
  else if (it.kind === 'clock') freezeT = 8;
  else if (it.kind === 'tank') p.lives++;
}
function onClear() {
  Hub.unlock('clear1');
  if (!lostLife) Hub.unlock('perfect');
  if (mode === '2p' || online) Hub.unlock('duo');
  if (online) return;
  if (stage + 1 > reach && stage + 1 < STAGES.length) { reach = stage + 1; Hub.set('reach', reach); }
  if (stage === STAGES.length - 1) { reach = STAGES.length - 1; Hub.set('reach', reach); Hub.set('won', true); }
  if (stage >= 11) Hub.unlock('endless');
}
function nextStage() {
  if (online && stage === STAGES.length - 1) { state = 'over'; net.over(result(true)); return; }
  if (stage === STAGES.length - 1 && state !== 'won') { state = 'won'; Hub.unlock('campaign'); Hub.saveScore(score, { mode }); Hub.sound.play('record'); return; }
  for (const p of players) if (p.lives > 0 && !p.alive) p.alive = true;
  startStage(stage + 1);
}
function gameOver() {
  state = 'over';
  if (online) { if (net.host) net.over(result(false)); return; }
  Hub.gameOver({ score, mode, title: T('Thua trận!', 'Defeated!'), lines: [T('Tới màn', 'Reached stage') + ' ' + (stage + 1) + ' · ' + T('Hạ', 'Destroyed') + ' ' + killsByType.reduce((a, b) => a + b, 0) + ' ' + T('xe', 'tanks')], delay: 200 });
}

// ---------- Vẽ ----------
const COL = { p0: '#f2c14e', p1: '#5cc49a', e: ['#a99be0', '#f29cb8', '#7cc4f0', '#8f97b5'] };
function render() {
  const ctx = view.ctx;
  ctx.fillStyle = hudGrad || (hudGrad = (() => { const gr = ctx.createLinearGradient(0, 0, 0, HUD); gr.addColorStop(0, '#2d3a2f'); gr.addColorStop(1, '#1b241d'); return gr; })()); ctx.fillRect(0, 0, W, H);
  if (!g) return;
  // HUD
  ctx.fillStyle = '#fff'; ctx.font = '800 15px "Be Vietnam Pro",system-ui'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const S = STAGES[stage % STAGES.length];
  ctx.fillText(T('Màn ', 'Stage ') + (stage + 1) + ' · ' + T(S.name, S.name_en), 10, HUD / 2);
  ctx.textAlign = 'right';
  const lives = players.map((p) => (players.length > 1 ? (online ? (p.i === net.me ? T('Bạn', 'You') : net.peerName.slice(0, 8)) : 'P' + (p.i + 1)) + ' ' : '') + '❤' + Math.max(0, p.lives)).join('  ');
  ctx.fillText('🎯' + (20 - killed) + '  ' + lives + '  ' + score, W - 10, HUD / 2);
  ctx.save(); ctx.translate(0, HUD);
  // [w20 g1] nền + tường vẽ sẵn vào lớp đệm (chỉ vẽ lại khi bản đồ đổi: gạch vỡ, xẻng…) – mỗi khung hình chỉ dán 1 ảnh thay vì ~700 hình chữ nhật
  ctx.drawImage(mapLayer(ctx), 0, 0, FIELD, FIELD);
  for (let i = 0; i < waterCells.length; i++) { const q = waterCells[i], x = q % N, y = (q / N) | 0, px = x * TS, py = y * TS, o = Math.sin(tGlobal * 2.4 + x * 0.7 + y * 0.5); ctx.fillStyle = 'rgba(220,245,255,' + (0.35 + o * 0.2).toFixed(2) + ')'; ctx.fillRect(px + 2 + o * 2, py + 5, 6, 1.6); ctx.fillRect(px + 8 - o * 2, py + 11, 5, 1.6); }
  // căn cứ: viên ngọc
  const bx = BASE_POS.x * TS, by = BASE_POS.y * TS, broken = at(g, BASE_POS.x, BASE_POS.y) === 9;
  ctx.save(); ctx.translate(bx + 16, by + 17);
  ctx.fillStyle = broken ? '#77718f' : '#f29cb8';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(12, -3); ctx.lineTo(0, 13); ctx.lineTo(-12, -3); ctx.closePath(); ctx.fill();
  if (!broken) { ctx.fillStyle = '#ffd6e5'; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(5, -3); ctx.lineTo(0, 6); ctx.lineTo(-5, -3); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 0.25 + Math.sin(tGlobal * 3) * 0.15; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  else { ctx.strokeStyle = '#3a3454'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(2, 0); ctx.lineTo(-3, 8); ctx.stroke(); }
  ctx.restore();
  // vật phẩm
  for (const it of items) if (it.life > 3 || Math.floor(it.life * 6) % 2) drawItem(ctx, it);
  // xe tăng
  for (const p of players) if (p.alive) { const hv = online && net.host && p.i !== net.me ? hostView(p) : p; drawTank(ctx, hv, COL['p' + p.i], p.star, p.shield > 0); if (online) { ctx.font = '800 11px "Be Vietnam Pro",system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = p.i === net.me ? '#ffe38a' : '#bff5dc'; ctx.fillText(p.i === net.me ? T('Bạn', 'You') : net.peerName.slice(0, 10), hv.x + 16, hv.y - 6); } }
  for (const e of enemies) {
    if (e.appear > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; const k = (Math.sin(e.appear * 20) + 1) * 6 + 4; ctx.beginPath(); for (let a = 0; a < 4; a++) { const ang = a * Math.PI / 2 + e.appear * 5; ctx.moveTo(e.x + 16, e.y + 16); ctx.lineTo(e.x + 16 + Math.cos(ang) * k, e.y + 16 + Math.sin(ang) * k); } ctx.stroke(); continue; }
    let c = COL.e[e.type];
    if (e.type === 3) c = ['#8f97b5', '#e8a0a0', '#d6c27a', '#9fd3b4', '#8f97b5'][e.hp] || c;
    if (e.bonus && Math.floor(tGlobal * 6) % 2) c = '#ff6f7d';
    drawTank(ctx, e, c, 0, false, true);
  }
  // đạn
  for (const b of bullets) { ctx.fillStyle = 'rgba(255,214,120,.35)'; ctx.beginPath(); ctx.arc(b.x + 3, b.y + 3, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(b.x + 3, b.y + 3, 3.2, 0, 7); ctx.fill(); }
  // bụi cây phủ lên trên
  ctx.drawImage(grassLayer, 0, 0, FIELD, FIELD);
  // nổ
  for (const b of booms) { const k = b.t / (b.big ? 0.6 : 0.3), r = (b.big ? 28 : 11) * (0.4 + k);
    ctx.globalAlpha = Math.max(0, 1 - k); ctx.fillStyle = 'rgba(60,50,60,.5)'; ctx.beginPath(); ctx.arc(b.x, b.y - k * 8, r * 1.15, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill(); ctx.fillStyle = '#ff8a4a'; ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.62, 0, 7); ctx.fill(); ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.28 * (1 - k), 0, 7); ctx.fill();
    if (b.big) { ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3 * (1 - k); ctx.beginPath(); ctx.arc(b.x, b.y, r * 1.6, 0, 7); ctx.stroke(); for (let j = 0; j < 8; j++) { const an = j * 0.785 + b.x, d = r * (0.8 + k * 1.4); ctx.fillStyle = j % 2 ? '#ffb347' : '#6b5a4a'; ctx.fillRect(b.x + Math.cos(an) * d - 1.5, b.y + Math.sin(an) * d - 1.5, 3, 3); } }
    ctx.globalAlpha = 1; }
  if (freezeT > 0) { ctx.fillStyle = 'rgba(140,200,255,.08)'; ctx.fillRect(0, 0, FIELD, FIELD); }
  // lớp chữ
  const banner = (a, b) => { ctx.fillStyle = 'rgba(30,26,48,.78)'; ctx.fillRect(0, FIELD / 2 - 60, FIELD, 120); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '800 26px "Be Vietnam Pro",system-ui'; ctx.fillText(a, FIELD / 2, FIELD / 2 - 18); let fs = 15; do { ctx.font = '600 ' + fs + 'px "Be Vietnam Pro",system-ui'; fs--; } while (fs > 9 && ctx.measureText(b).width > FIELD - 24); ctx.fillText(b, FIELD / 2, FIELD / 2 + 20); };
  if (state === 'intro') banner(T('Màn ', 'Stage ') + (stage + 1), T(S.name, S.name_en) + ' · ' + T('Giữ viên ngọc hồng!', 'Guard the pink crystal!'));
  if (state === 'clear') banner(T('Qua màn!', 'Stage clear!'), T('Điểm', 'Score') + ' ' + score + ' · ' + T('Thường', 'Basic') + ' ' + killsByType[0] + ' · ' + T('Nhanh', 'Fast') + ' ' + killsByType[1] + ' · ' + T('Mạnh', 'Power') + ' ' + killsByType[2] + ' · ' + T('Thép', 'Armor') + ' ' + killsByType[3]);
  if (state === 'won') { banner('🏆 ' + T('Hoàn thành chiến dịch!', 'Campaign complete!'), T('Điểm ', 'Score ') + score + ' · ' + T('Chạm hoặc nhấn Space để đánh tiếp màn vô tận', 'Tap or press Space to keep fighting')); }
  ctx.restore();
}
let hudGrad = null, mapC = null, mapK = 0, grassLayer = null; const mapPrev = new Uint8Array(N * N), waterCells = [];
function mapLayer(ctx) {
  const k = Math.min(3, Math.max(1, Math.ceil(ctx.getTransform().a))); let dirty = !mapC || k !== mapK;
  if (!dirty) for (let i = 0; i < N * N; i++) if (g[i] !== mapPrev[i]) { dirty = true; break; }
  if (!dirty) return mapC;
  mapPrev.set(g); mapK = k; const S = FIELD * k;
  if (!mapC) { mapC = document.createElement('canvas'); grassLayer = document.createElement('canvas'); }
  mapC.width = mapC.height = grassLayer.width = grassLayer.height = S;
  const m = mapC.getContext('2d'), gl = grassLayer.getContext('2d'); m.setTransform(k, 0, 0, k, 0, 0); gl.setTransform(k, 0, 0, k, 0, 0);
  // đất: nền xỉn màu với vệt đất ngẫu nhiên cố định theo màn
  let gr = m.createRadialGradient(FIELD / 2, FIELD / 2, 40, FIELD / 2, FIELD / 2, FIELD * 0.75); gr.addColorStop(0, '#4a5a44'); gr.addColorStop(1, '#2f3b2d'); m.fillStyle = gr; m.fillRect(0, 0, FIELD, FIELD);
  let sd = 7 + stage * 13; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) { m.fillStyle = rnd() < 0.5 ? 'rgba(255,255,230,.05)' : 'rgba(0,0,0,.08)'; m.beginPath(); m.ellipse(rnd() * FIELD, rnd() * FIELD, 4 + rnd() * 14, 2 + rnd() * 6, rnd() * 3, 0, 7); m.fill(); }
  m.strokeStyle = 'rgba(255,255,255,.035)'; m.lineWidth = 1; m.beginPath(); for (let i = 0; i <= N; i += 2) { m.moveTo(i * TS, 0); m.lineTo(i * TS, FIELD); m.moveTo(0, i * TS); m.lineTo(FIELD, i * TS); } m.stroke();
  // bóng đổ của tường
  m.fillStyle = 'rgba(0,0,0,.32)'; waterCells.length = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = g[y * N + x]; if (c === BRICK || c === STEEL) m.fillRect(x * TS + 3, y * TS + 4, TS, TS); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = g[y * N + x], px = x * TS, py = y * TS;
    if (c === BRICK) { m.fillStyle = '#c8714c'; m.fillRect(px, py, TS, TS); m.fillStyle = '#e39a72'; m.fillRect(px, py, TS, 2); m.fillRect(px, py + 8, TS, 1.5);
      m.fillStyle = '#8e4a33'; m.fillRect(px, py + 6.5, TS, 1.5); m.fillRect(px, py + 14.5, TS, 1.5); const a = (y % 2) ? 4 : 11, b2 = (y % 2) ? 11 : 4; m.fillRect(px + a, py, 1.5, 7); m.fillRect(px + b2, py + 8, 1.5, 7); }
    else if (c === STEEL) { gr = m.createLinearGradient(px, py, px + TS, py + TS); gr.addColorStop(0, '#eef1fa'); gr.addColorStop(1, '#8d94b0'); m.fillStyle = gr; m.fillRect(px, py, TS, TS); m.fillStyle = '#c3c8da'; m.fillRect(px + 2.5, py + 2.5, TS - 5, TS - 5); m.fillStyle = '#f7f8fc'; m.fillRect(px + 2.5, py + 2.5, TS - 5, 1.5); m.fillStyle = '#7d849f'; m.fillRect(px + 2.5, py + TS - 4, TS - 5, 1.5); m.fillStyle = '#6a7190'; for (const [rx, ry] of [[4, 4], [12, 4], [4, 12], [12, 12]]) { m.beginPath(); m.arc(px + rx, py + ry, 1.1, 0, 7); m.fill(); } }
    else if (c === WATER) { waterCells.push(y * N + x); gr = m.createLinearGradient(px, py, px, py + TS); gr.addColorStop(0, '#4fa3dd'); gr.addColorStop(1, '#2f7fc0'); m.fillStyle = gr; m.fillRect(px, py, TS, TS); if (y > 0 && g[(y - 1) * N + x] !== WATER) { m.fillStyle = 'rgba(0,30,60,.35)'; m.fillRect(px, py, TS, 3); } }
    else if (c === GRASS) { gl.fillStyle = 'rgba(20,60,30,.35)'; gl.beginPath(); gl.arc(px + 9, py + 10, 9, 0, 7); gl.fill(); gl.fillStyle = '#3f8f5a'; gl.beginPath(); gl.arc(px + 5, py + 6, 5.5, 0, 7); gl.arc(px + 12, py + 9, 5.5, 0, 7); gl.arc(px + 6, py + 13, 4.5, 0, 7); gl.fill(); gl.fillStyle = '#6cc48a'; gl.beginPath(); gl.arc(px + 4, py + 4.5, 2.4, 0, 7); gl.arc(px + 11, py + 7.5, 2.6, 0, 7); gl.arc(px + 5, py + 11.5, 2, 0, 7); gl.fill(); }
  }
  gr = m.createRadialGradient(FIELD / 2, FIELD / 2, FIELD * 0.42, FIELD / 2, FIELD / 2, FIELD * 0.74); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); m.fillStyle = gr; m.fillRect(0, 0, FIELD, FIELD);
  return mapC;
}
function drawTank(ctx, t, color, star, shield, enemy) {
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.roundRect(t.x + 4, t.y + 6, 28, 28, 7); ctx.fill();
  ctx.save(); ctx.translate(t.x + 16, t.y + 16);
  ctx.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[t.dir]);
  // bánh xích
  ctx.fillStyle = '#4a4363'; ctx.fillRect(-14, -13, 7, 26); ctx.fillRect(7, -13, 7, 26);
  ctx.fillStyle = '#6d6590'; const o = Math.floor(t.anim / 3) % 2 * 3;
  for (let y = -12 + o; y < 12; y += 6) { ctx.fillRect(-14, y, 7, 2); ctx.fillRect(7, y, 7, 2); }
  // thân
  ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-9, -10, 18, 21, 5) : ctx.rect(-9, -10, 18, 21); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-7, -8, 5, 15);
  // tháp pháo + nòng
  ctx.fillStyle = enemy ? '#3a3454' : '#4a3500'; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(0, 1, 7, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 1, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a4363'; ctx.fillRect(-2, -16, 4, 14 + (star >= 1 ? 1 : 0));
  if (star) { ctx.fillStyle = '#fff6d8'; for (let k = 0; k < star; k++) ctx.fillRect(-6 + k * 5, 7, 3, 3); }
  if (enemy) { ctx.fillStyle = '#3a3454'; ctx.fillRect(-4, -4, 2, 3); ctx.fillRect(2, -4, 2, 3); }
  ctx.restore();
  if (shield) { ctx.strokeStyle = Math.floor(tGlobal * 12) % 2 ? '#bfe6ff' : '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(t.x + 16, t.y + 16, 19, 0, 7); ctx.stroke(); }
}
function drawItem(ctx, it) {
  ctx.save(); ctx.translate(it.x + 16, it.y + 16);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
  ctx.strokeStyle = '#f29cb8'; ctx.lineWidth = 3; ctx.stroke();
  ctx.font = '17px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText({ star: '⭐', grenade: '💣', helmet: '⛑️', shovel: '🧱', clock: '⏰', tank: '❤️' }[it.kind], 0, 1);
  ctx.restore();
}

// ---------- Điều khiển ----------
window.addEventListener('keydown', (e) => {
  if (state === 'menu') return;
  if (e.repeat) return;
  held.add(e.code); const i = order.indexOf(e.code); if (i >= 0) order.splice(i, 1); order.push(e.code);
  if (/^Arrow|Space/.test(e.code)) e.preventDefault();
  if (state === 'won' && (e.code === 'Space' || e.code === 'Enter')) continueEndless();
});
window.addEventListener('keyup', (e) => { held.delete(e.code); const i = order.indexOf(e.code); if (i >= 0) order.splice(i, 1); });
window.addEventListener('blur', () => { held.clear(); order.length = 0; if (pad) pad.reset(); });
cv.addEventListener('pointerdown', () => { if (state === 'won') continueEndless(); });
function continueEndless() { state = 'clear'; stateT = 0; for (const p of players) if (p.lives > 0) p.alive = true; startStage(stage + 1); }
Hub.on('pause', () => { held.clear(); order.length = 0; if (pad) pad.reset(); Hub.music.stop(); });
Hub.on('resume', () => { if (state === 'play') Hub.music.start(132); });
Hub.on('restart', () => { if (net.again()) return; showMenu(); });
Hub.on('settings', () => { if (state === 'menu') showMenu(); });
// ---------- 🌐 Online cùng giữ thành: chủ phòng chạy toàn bộ trận (địch, đạn, bản đồ) và gửi ~20 bản/giây;
// khách tự lái xe mình ngay trên máy mình (không trễ), gửi vị trí + nút bắn; xe/đạn khác được nội suy mượt.
const net = new Net2P({
  title: T('Xe Tăng Giữ Thành · Cùng giữ thành online', 'Tank Fort · Online co-op'), hz: 20, pill: 'tl',
  opt: () => ({ s: pick }),
  start(info) { const s = Math.max(0, Math.min(STAGES.length - 1, (info.opt && info.opt.s) | 0)); gs = null; lastSt = 'intro'; newGame(s, true); },
  recv(s) { if (!net.host) gs = s; },
  over(res) {
    state = 'over'; Hub.music.stop(); if (!net.host) net.drain(guestFx, true);
    const sc = res.sc || [0, 0];
    Hub.gameOver({ won: !!res.won, title: res.won ? '🏆 ' + T('Hoàn thành chiến dịch!', 'Campaign complete!') : T('Thua trận!', 'Defeated!'), lines: [T('Tới màn', 'Reached stage') + ': ' + (res.stage + 1), T('Hạ xe địch', 'Tanks destroyed') + ': ' + res.kills, T('Điểm', 'Score') + ' · ' + net.myName.slice(0, 12) + ': ' + (sc[net.me] | 0), T('Điểm', 'Score') + ' · ' + net.peerName.slice(0, 12) + ': ' + (sc[1 - net.me] | 0)], againLabel: net.againLabel, delay: 300 });
  },
  end(why, wasPlay) {
    if (why === 'me') { if (online && state !== 'menu') showMenu(); return; }
    if (wasPlay && online && state !== 'over' && state !== 'menu') { state = 'over'; Hub.music.stop(); Hub.gameOver({ won: false, title: T('Đồng đội đã rời phòng', 'Your teammate left'), lines: [T('Tới màn', 'Reached stage') + ': ' + (stage + 1), T('Điểm chung', 'Team score') + ': ' + score], againLabel: T('Về menu', 'Menu'), delay: 200 }); }
  }
});
function result(won) { return { won, stage, kills: killsByType.reduce((a, b) => a + b, 0), score, sc: players.map((p) => p.score) }; }
// chủ phòng: xe của khách theo vị trí khách gửi (khách tự lái); bắn theo nút giữ hoặc số lần bấm
function remoteCtl(p) {
  const s = net.peer;
  if (!s || s.sp !== p.sp) { p.moving = false; return { dir: null, fire: false }; }
  const mv = Math.abs(s.x - p.x) + Math.abs(s.y - p.y);
  p.x = s.x; p.y = s.y; p.dir = DIRS[s.d] ? s.d : p.dir; p.moving = !!s.mv; p.anim += mv;
  return { dir: null, fire: !!s.f || (s.fq | 0) !== (p.fq | 0), fq: s.fq | 0 };
}
// vẽ xe khách ở máy chủ: nội suy giữa các bản khách gửi
function hostView(p) {
  const v = net.sample(); if (!v || v.b.sp !== p.sp || v.a.sp !== p.sp) return p;
  return { x: lerp(v.a.x, v.b.x, v.k), y: lerp(v.a.y, v.b.y, v.k), dir: v.b.d, anim: p.anim };
}
const DI = ['up', 'right', 'down', 'left'];
function hostPush() {
  const s = {
    st: state, sg: stage, kl: killed, sc: score, fz: freezeT > 0 ? 1 : 0, kt: killsByType, g: Array.prototype.join.call(g, ''),
    p: players.map((p) => [q1(p.x), q1(p.y), DI.indexOf(p.dir), p.alive ? 1 : 0, p.lives, p.star, p.shield > 0 ? 1 : 0, p.score, p.sp, p.moving ? 1 : 0]),
    e: enemies.map((e) => [e.id, q1(e.x), q1(e.y), DI.indexOf(e.dir), e.type, e.hp, e.bonus ? 1 : 0, e.appear > 0 ? Math.round(e.appear * 100) / 100 : 0]),
    b: bullets.map((b) => [b.id, q1(b.x), q1(b.y)]),
    i: items.map((it) => [it.kind, it.x, it.y, Math.round(it.life * 10) / 10]),
    ev: evq.splice(0)
  };
  if (!net.push(s)) evq.unshift(...s.ev);
}
// khách: hiệu ứng/âm thanh theo sự kiện chủ phòng gửi, đúng lúc hình tới
function guestFx(s) {
  for (const e of s.ev || []) {
    if (e[0] === 'b') { booms.push({ x: e[1], y: e[2], t: 0, big: !!e[3] }); if (e[3]) { Hub.sound.play('boom'); Hub.vibrate(30); } }
    else if (e[0] === 'f') fireSnd(e[1]);
    else if (e[0] === 't') { Hub.sound.play('unlock'); Hub.toast(itemName(e[1]), 1400); }
  }
  if (s.st !== lastSt) {
    if (s.st === 'intro') { Hub.music.stop(); Hub.sound.play('open'); view.resize(); }
    else if (s.st === 'play') Hub.music.start(132);
    else if (s.st === 'clear') { Hub.music.stop(); Hub.sound.play('win'); }
    else if (s.st === 'lost') { Hub.music.stop(); Hub.sound.play('lose'); }
    lastSt = s.st;
  }
}
let gs = null, lastSt = null, fq = 0, fWas = false;
function guestUpdate(dt) {
  net.drain(guestFx);
  const v = net.sample(); if (!v || !gs) return;
  const { a, b, k } = v, L = gs;
  // bản đồ + trạng thái theo bản mới nhất (khách tự lái nên cần va chạm tường mới nhất)
  for (let i = 0; i < N * N; i++) g[i] = L.g.charCodeAt(i) - 48;
  if (state !== 'over') state = b.st;
  stage = b.sg; killed = b.kl; score = b.sc; freezeT = b.fz ? 1 : 0; killsByType = b.kt || killsByType;
  const me = players[net.me];
  b.p.forEach((q, i) => {
    const p = players[i], mine = i === net.me, src = mine ? L.p[i] : q;
    p.alive = !!src[3]; p.lives = src[4]; p.star = src[5]; p.shield = src[6]; p.score = src[7];
    if (mine) { if (src[8] !== p.sp) { p.sp = src[8]; p.x = src[0]; p.y = src[1]; p.dir = DI[src[2]] || 'up'; } return; }
    const o = a.p[i] || q; p.x = lerp(o[0], q[0], k); p.y = lerp(o[1], q[1], k); p.dir = DI[q[2]] || 'up'; p.anim = p.x + p.y;
  });
  enemies = lerpList(a.e, b.e, k, 0, (x, y, k) => [y[0], lerp(x[1], y[1], k), lerp(x[2], y[2], k), y[3], y[4], y[5], y[6], y[7]]).map((e) => ({ id: e[0], x: e[1], y: e[2], w: 32, h: 32, dir: DI[e[3]] || 'down', type: e[4], hp: e[5], bonus: !!e[6], appear: e[7], anim: e[1] + e[2] }));
  bullets = lerpList(a.b, b.b, k, 0, (x, y, k) => [y[0], lerp(x[1], y[1], k), lerp(x[2], y[2], k)]).map((q) => ({ id: q[0], x: q[1], y: q[2], w: 6, h: 6 }));
  items = (b.i || []).map((q) => ({ kind: q[0], x: q[1], y: q[2], life: q[3] }));
  // xe của mình: lái ngay tại máy (vẫn va tường/xe theo bản mới nhất)
  let c = { dir: null, fire: false };
  if (state === 'play' && me.alive) { c = control(me); me.moving = !!c.dir; if (c.dir) tryMove(me, c.dir, 84, dt); } else me.moving = false;
  if (c.fire && !fWas) fq++; fWas = c.fire;
  net.push({ x: q1(me.x), y: q1(me.y), d: me.dir, mv: me.moving ? 1 : 0, f: c.fire ? 1 : 0, fq, sp: me.sp });
}

showMenu();
Hub.loop(update, render).start();
window.__xt = { net, get online() { return online; }, lose: () => { if (state === 'play') baseHit(); }, st: () => ({ state, stage, killed, spawned, enemies: enemies && enemies.length, score, players: players && players.map((p) => ({ x: p.x, y: p.y, lives: p.lives, alive: p.alive, star: p.star })) }), kill: () => { for (const e of enemies) if (e.appear <= 0) { e.dead = true; killed++; } enemies = enemies.filter((e) => !e.dead); }, set: (o) => Object.assign(players[0], o), win: () => { killed = 20; } };
window.__t = window.__xt;
