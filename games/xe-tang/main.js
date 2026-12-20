// Xe Tăng Giữ Thành – bắn xe tăng bảo vệ căn cứ, 1 hoặc 2 người.
import { T as TS, N, FIELD, EMPTY, BRICK, STEEL, WATER, GRASS, BASE, STAGES, SPAWNS, P_SPAWN, WALL, BASE_POS, buildStage, at, rectHitsMap, overlap, DIRS, snap, bulletVsMap, ENEMY, roster, BONUS_AT, POWERS } from './logic.js';
import { makePad } from './pad.js';
import { fit16 } from './fit16.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const HUD = 34, W = FIELD, H = FIELD + HUD;
const cv = $('cv');
const view = fit16(cv, W, H, {  });
let mode = Hub.get('mode', '1p');
let reach = Hub.get('reach', 0); // màn xa nhất đã mở (0-based)
let pick = Math.min(Hub.get('pick', 0), reach);
let g, stage, players = [], enemies = [], bullets = [], items = [], booms = [], queue, spawned, killed, spawnT, spawnIdx, freezeT, shovelT, state, stateT, score, lostLife, killsByType, started = false, tGlobal = 0;
const pad = Hub.isTouch ? makePad($('play'), { buttons: [{ id: 'fire', label: '●', aria: T('Bắn', 'Fire') }] }) : null;

// ---------- Menu ----------
function showMenu() {
  state = 'menu'; Hub.music.stop();
  $('menu').hidden = false; $('play').hidden = true;
  $('m-title').textContent = T('Xe Tăng Giữ Thành', 'Tank Fort');
  $('m-sub').textContent = T('Bảo vệ viên ngọc căn cứ, hạ 20 xe địch mỗi màn. Qua 8 màn là hoàn thành chiến dịch!', 'Guard the base crystal and destroy 20 enemy tanks per stage. Clear 8 stages to win the campaign!');
  $('m-stage').textContent = T('Chọn màn', 'Choose stage');
  $('go').textContent = '▶ ' + T('Bắt đầu', 'Start');
  const two = $('modes').querySelector('[data-mode="2p"]');
  two.hidden = Hub.isTouch; if (Hub.isTouch) mode = '1p';
  $('modes').querySelectorAll('button').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.mode === mode); b.textContent = b.dataset.mode === '1p' ? T('1 người', '1 player') : T('2 người', '2 players'); });
  $('stages').innerHTML = STAGES.map((s, i) => '<button data-s="' + i + '" aria-pressed="' + (i === pick) + '"' + (i > reach ? ' disabled' : '') + '><b>' + (i + 1) + '. ' + T(s.name, s.name_en) + '</b><small>' + (i > reach ? '🔒' : i < reach ? '✓' : '★') + '</small></button>').join('');
  $('m-keys').textContent = Hub.isTouch ? T('Giữ nút hướng để chạy, nút ● để bắn.', 'Hold the d-pad to drive, ● to fire.')
    : mode === '2p' ? T('Người 1: W A S D + Space · Người 2: phím mũi tên + Enter · Tay cầm cũng được', 'Player 1: W A S D + Space · Player 2: arrow keys + Enter · Gamepads work too')
      : T('Mũi tên hoặc W A S D để chạy · Space / J để bắn · P tạm dừng', 'Arrows or W A S D to drive · Space / J to fire · P to pause');
}
$('modes').onclick = (e) => { const b = e.target.closest('[data-mode]'); if (!b) return; mode = b.dataset.mode; Hub.set('mode', mode); showMenu(); };
$('stages').onclick = (e) => { const b = e.target.closest('[data-s]'); if (!b || b.disabled) return; pick = +b.dataset.s; Hub.set('pick', pick); showMenu(); };
$('go').onclick = () => { $('go').blur(); newGame(pick); };

// ---------- Ván chơi ----------
function newGame(s) {
  score = 0; killsByType = [0, 0, 0, 0];
  players = (mode === '2p' ? [0, 1] : [0]).map((i) => ({ i, lives: 3, star: 0, score: 0 }));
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
  Object.assign(p, { x: sp.x * TS, y: sp.y * TS, w: 32, h: 32, dir: 'up', alive: p.lives > 0, shield: fresh ? 2 : 3, cd: 0, respawn: 0, moving: false, anim: 0 });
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
  const b = { x: t.x + 16 - 3 + dx * 14, y: t.y + 16 - 3 + dy * 14, w: 6, h: 6, dx, dy, speed, owner, power, from: t };
  bullets.push(b);
  if (owner !== 'e') Hub.sound.tone(520, 0.05, 'square', 0.06); else Hub.sound.tone(300, 0.04, 'square', 0.03);
}
function boom(x, y, big) { booms.push({ x, y, t: 0, big }); if (big) { Hub.sound.play('boom'); Hub.vibrate(30); } }

// ---------- Cập nhật ----------
const held = new Set(), order = [];
const K = {
  1: { up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], fire: ['Space', 'KeyJ', 'KeyK', 'Enter', 'KeyF'] },
  p0: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], fire: ['Space', 'KeyF', 'KeyG'] },
  p1: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], fire: ['Enter', 'NumpadEnter', 'KeyL', 'Numpad0', 'ShiftRight'] }
};
function control(p) {
  const map = mode === '2p' ? K['p' + p.i] : K[1];
  let dir = null;
  for (let k = order.length - 1; k >= 0 && !dir; k--) for (const d of ['up', 'down', 'left', 'right']) if (map[d].includes(order[k])) { dir = d; break; }
  let fireNow = map.fire.some((c) => held.has(c));
  if (p.i === 0 && pad) { dir = pad.dir || dir; fireNow = fireNow || pad.btn.fire; }
  try {
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean)[p.i] : null;
    if (gp) {
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, bt = (n) => gp.buttons[n] && gp.buttons[n].pressed;
      if (bt(12) || ay < -0.5) dir = 'up'; else if (bt(13) || ay > 0.5) dir = 'down'; else if (bt(14) || ax < -0.5) dir = 'left'; else if (bt(15) || ax > 0.5) dir = 'right';
      if (bt(0) || bt(1) || bt(2)) fireNow = true;
    }
  } catch (e) { /* */ }
  return { dir, fire: fireNow };
}
function update(dt) {
  tGlobal += dt;
  for (const b of booms) b.t += dt;
  booms = booms.filter((b) => b.t < (b.big ? 0.6 : 0.3));
  if (state === 'menu' || !g) return;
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
    const c = control(p);
    p.moving = !!c.dir;
    if (c.dir) tryMove(p, c.dir, 84, dt);
    const mine = bullets.filter((b) => b.from === p).length;
    if (c.fire && p.cd <= 0 && mine < (p.star >= 2 ? 2 : 1)) { fire(p, 'p' + p.i, p.star >= 1 ? 400 : 270, p.star >= 3); p.cd = 0.16; }
    for (const it of items) if (!it.got && overlap({ x: p.x, y: p.y, w: 32, h: 32 }, { x: it.x, y: it.y, w: 32, h: 32 })) take(p, it);
  }
  items = items.filter((it) => !it.got && (it.life -= dt) > 0);
  // sinh xe địch
  const cap = mode === '2p' ? 6 : 4;
  spawnT -= dt;
  if (spawnT <= 0 && spawned < 20 && enemies.length < cap) {
    for (let k = 0; k < 3; k++) {
      const sp = SPAWNS[(spawnIdx + k) % 3], r = { x: sp.x * TS, y: sp.y * TS, w: 32, h: 32 };
      if (tanks().some((o) => overlap(r, { x: o.x, y: o.y, w: 32, h: 32 }))) continue;
      const type = queue[spawned];
      enemies.push({ x: r.x, y: r.y, w: 32, h: 32, dir: 'down', type, hp: ENEMY[type].hp, bonus: BONUS_AT.includes(spawned), appear: 0.9, turnT: 1, shootT: 1 + Math.random(), anim: 0 });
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
function take(p, it) {
  it.got = true; score += 500; p.score += 500; Hub.sound.play('unlock');
  const name = { star: T('Ngôi sao: súng mạnh hơn', 'Star: stronger gun'), grenade: T('Lựu đạn: nổ tung xe địch', 'Grenade: all enemies destroyed'), helmet: T('Mũ bảo hiểm: bất tử 10 giây', 'Helmet: 10 s invincible'), shovel: T('Xẻng: tường thép quanh căn cứ', 'Shovel: steel walls round the base'), clock: T('Đồng hồ: địch đứng im 8 giây', 'Clock: enemies frozen for 8 s'), tank: T('Thêm một mạng', 'Extra life') }[it.kind];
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
  if (mode === '2p') Hub.unlock('duo');
  if (stage + 1 > reach && stage + 1 < STAGES.length) { reach = stage + 1; Hub.set('reach', reach); }
  if (stage === STAGES.length - 1) { reach = STAGES.length - 1; Hub.set('reach', reach); Hub.set('won', true); }
  if (stage >= 11) Hub.unlock('endless');
}
function nextStage() {
  if (stage === STAGES.length - 1 && state !== 'won') { state = 'won'; Hub.unlock('campaign'); Hub.saveScore(score, { mode }); Hub.sound.play('record'); return; }
  for (const p of players) if (p.lives > 0 && !p.alive) p.alive = true;
  startStage(stage + 1);
}
function gameOver() {
  state = 'over';
  Hub.gameOver({ score, mode, title: T('Thua trận!', 'Defeated!'), lines: [T('Tới màn', 'Reached stage') + ' ' + (stage + 1) + ' · ' + T('Hạ', 'Destroyed') + ' ' + killsByType.reduce((a, b) => a + b, 0) + ' ' + T('xe', 'tanks')], delay: 200 });
}

// ---------- Vẽ ----------
const COL = { p0: '#f2c14e', p1: '#5cc49a', e: ['#a99be0', '#f29cb8', '#7cc4f0', '#8f97b5'] };
function render() {
  const ctx = view.ctx;
  ctx.fillStyle = '#2b2640'; ctx.fillRect(0, 0, W, H);
  if (!g) return;
  // HUD
  ctx.fillStyle = '#fff'; ctx.font = '800 15px "Be Vietnam Pro",system-ui'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const S = STAGES[stage % STAGES.length];
  ctx.fillText(T('Màn ', 'Stage ') + (stage + 1) + ' · ' + T(S.name, S.name_en), 10, HUD / 2);
  ctx.textAlign = 'right';
  const lives = players.map((p) => (players.length > 1 ? 'P' + (p.i + 1) + ' ' : '') + '❤' + Math.max(0, p.lives)).join('  ');
  ctx.fillText('🎯' + (20 - killed) + '  ' + lives + '  ' + score, W - 10, HUD / 2);
  ctx.save(); ctx.translate(0, HUD);
  ctx.fillStyle = '#3a3454'; ctx.fillRect(0, 0, FIELD, FIELD);
  // bản đồ (trừ bụi cây)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = g[y * N + x], px = x * TS, py = y * TS;
    if (c === BRICK) { ctx.fillStyle = '#d98b6a'; ctx.fillRect(px, py, TS, TS); ctx.fillStyle = '#b8694d'; ctx.fillRect(px, py + 7, TS, 2); ctx.fillRect(px, py + 15, TS, 1); ctx.fillRect(px + ((y % 2) ? 4 : 11), py, 2, 7); ctx.fillRect(px + ((y % 2) ? 11 : 4), py + 8, 2, 7); }
    else if (c === STEEL) { ctx.fillStyle = '#c9cde0'; ctx.fillRect(px, py, TS, TS); ctx.fillStyle = '#eef0f8'; ctx.fillRect(px + 3, py + 3, 10, 10); ctx.fillStyle = '#9aa0bd'; ctx.fillRect(px + 5, py + 5, 6, 6); }
    else if (c === WATER) { ctx.fillStyle = '#6cb6e8'; ctx.fillRect(px, py, TS, TS); ctx.fillStyle = '#a9daf7'; const o = Math.floor(tGlobal * 3 + x + y) % 2 * 4; ctx.fillRect(px + 2 + o, py + 4, 6, 2); ctx.fillRect(px + 8 - o, py + 11, 6, 2); }
  }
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
  for (const p of players) if (p.alive) drawTank(ctx, p, COL['p' + p.i], p.star, p.shield > 0);
  for (const e of enemies) {
    if (e.appear > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; const k = (Math.sin(e.appear * 20) + 1) * 6 + 4; ctx.beginPath(); for (let a = 0; a < 4; a++) { const ang = a * Math.PI / 2 + e.appear * 5; ctx.moveTo(e.x + 16, e.y + 16); ctx.lineTo(e.x + 16 + Math.cos(ang) * k, e.y + 16 + Math.sin(ang) * k); } ctx.stroke(); continue; }
    let c = COL.e[e.type];
    if (e.type === 3) c = ['#8f97b5', '#e8a0a0', '#d6c27a', '#9fd3b4', '#8f97b5'][e.hp] || c;
    if (e.bonus && Math.floor(tGlobal * 6) % 2) c = '#ff6f7d';
    drawTank(ctx, e, c, 0, false, true);
  }
  // đạn
  ctx.fillStyle = '#fff6d8';
  for (const b of bullets) { ctx.beginPath(); ctx.arc(b.x + 3, b.y + 3, 3.2, 0, 7); ctx.fill(); }
  // bụi cây phủ lên trên
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y * N + x] === GRASS) {
    const px = x * TS, py = y * TS; ctx.fillStyle = '#5fb381'; ctx.fillRect(px, py, TS, TS);
    ctx.fillStyle = '#86d3a3'; ctx.beginPath(); ctx.arc(px + 5, py + 5, 4, 0, 7); ctx.arc(px + 12, py + 9, 4, 0, 7); ctx.arc(px + 5, py + 13, 3, 0, 7); ctx.fill();
  }
  // nổ
  for (const b of booms) { const k = b.t / (b.big ? 0.6 : 0.3), r = (b.big ? 26 : 10) * (0.4 + k); ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill(); ctx.fillStyle = '#ff8a6a'; ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.55, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  if (freezeT > 0) { ctx.fillStyle = 'rgba(140,200,255,.08)'; ctx.fillRect(0, 0, FIELD, FIELD); }
  // lớp chữ
  const banner = (a, b) => { ctx.fillStyle = 'rgba(30,26,48,.78)'; ctx.fillRect(0, FIELD / 2 - 60, FIELD, 120); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '800 26px "Be Vietnam Pro",system-ui'; ctx.fillText(a, FIELD / 2, FIELD / 2 - 18); let fs = 15; do { ctx.font = '600 ' + fs + 'px "Be Vietnam Pro",system-ui'; fs--; } while (fs > 9 && ctx.measureText(b).width > FIELD - 24); ctx.fillText(b, FIELD / 2, FIELD / 2 + 20); };
  if (state === 'intro') banner(T('Màn ', 'Stage ') + (stage + 1), T(S.name, S.name_en) + ' · ' + T('Giữ viên ngọc hồng!', 'Guard the pink crystal!'));
  if (state === 'clear') banner(T('Qua màn!', 'Stage clear!'), T('Điểm', 'Score') + ' ' + score + ' · ' + T('Thường', 'Basic') + ' ' + killsByType[0] + ' · ' + T('Nhanh', 'Fast') + ' ' + killsByType[1] + ' · ' + T('Mạnh', 'Power') + ' ' + killsByType[2] + ' · ' + T('Thép', 'Armor') + ' ' + killsByType[3]);
  if (state === 'won') { banner('🏆 ' + T('Hoàn thành chiến dịch!', 'Campaign complete!'), T('Điểm ', 'Score ') + score + ' · ' + T('Chạm hoặc nhấn Space để đánh tiếp màn vô tận', 'Tap or press Space to keep fighting')); }
  ctx.restore();
}
function drawTank(ctx, t, color, star, shield, enemy) {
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
Hub.on('restart', () => { showMenu(); });
Hub.on('settings', () => { if (state === 'menu') showMenu(); });
showMenu();
Hub.loop(update, render).start();
window.__xt = { st: () => ({ state, stage, killed, spawned, enemies: enemies && enemies.length, score, players: players && players.map((p) => ({ x: p.x, y: p.y, lives: p.lives, alive: p.alive, star: p.star })) }), kill: () => { for (const e of enemies) if (e.appear <= 0) { e.dead = true; killed++; } enemies = enemies.filter((e) => !e.dead); }, set: (o) => Object.assign(players[0], o), win: () => { killed = 20; } };
