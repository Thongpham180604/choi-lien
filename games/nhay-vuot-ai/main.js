// Nhảy Vượt Ải – game đi cảnh 8 thế giới × 4 màn với nhân vật Bông. Màn 4 mỗi thế giới là thành có trùm; 8-4 là trận cuối.
import { LEVELS, WORLDS, buildLevel, move, onGround, tileAt, solid, deadly, TILE, PHYS } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
let VW = 400; const VH = 240;
const cv = $('cv');
// Tự chọn bề ngang khung nhìn theo tỷ lệ màn hình: điện thoại dọc thấy gần hơn, to hơn.
const view = { ctx: cv.getContext('2d'), resize() {
  const box = cv.parentElement, bw = box.clientWidth, bh = box.clientHeight;
  if (!bw || !bh) return;
  VW = Math.round(Math.min(520, Math.max(260, VH * bw / bh)));
  const s = Math.min(bw / VW, bh / VH), dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.style.width = Math.floor(VW * s) + 'px'; cv.style.height = Math.floor(VH * s) + 'px';
  cv.width = Math.round(VW * s * dpr); cv.height = Math.round(VH * s * dpr);
  view.ctx.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
  view.s = s; view.zones();
},
// [w27] nút nổi trên khung chơi (màn ngang cảm ứng): đo bề rộng cụm nút trái/phải theo đơn vị thế giới để camera chừa chỗ
padL: 0, padR: 0, s: 1,
zones() {
  view.padL = view.padR = 0;
  const t = $('touch'); if (!t || !t.classList.contains('on') || getComputedStyle(t).position !== 'absolute') return;
  const c = cv.getBoundingClientRect(); if (!c.width) return;
  const l = $('br').getBoundingClientRect(), r = $('bf').getBoundingClientRect(), j = $('bj').getBoundingClientRect();
  view.padL = Math.max(0, (l.right - c.left) / view.s + 4);
  view.padR = Math.max(0, (c.right - Math.min(r.left, j.left)) / view.s + 4);
} };
if (window.ResizeObserver) new ResizeObserver(() => view.resize()).observe(cv.parentElement);
window.addEventListener('resize', () => view.resize());
const keys = { l: false, r: false, j: false };

let progress = Hub.get('progress2', {}); // { idx: { score, stars:[qua, đủ xu, không ngã] } }
let li = 0, lv, pl, ents = [], plats = [], falls = [], shots = [], enemyShots = [], pops = [], boss = null, camX, time, coinsGot, deaths, cp, deadT, won, jumpBuf, coyote, started, parts = [], tGlobal = 0, squash = 0, facing = 1, running = false, shootCd = 0;

const unlocked = (i) => i === 0 || !!progress[i - 1];
const total = () => Object.values(progress).reduce((s, p) => s + (p.score || 0), 0);
const starCount = () => Object.values(progress).reduce((s, p) => s + p.stars.filter(Boolean).length, 0);

// ---------- Bản đồ ----------
function showMenu() {
  $('menu').hidden = false; $('play').hidden = true; $('ending').hidden = true; Hub.music.stop(); running = false;
  const next = LEVELS.findIndex((_, i) => unlocked(i) && !progress[i]);
  let h = '';
  WORLDS.forEach((W, w) => {
    const idx = LEVELS.map((L, i) => i).filter((i) => LEVELS[i].world === w);
    const lockedW = !unlocked(idx[0]);
    const stars = idx.reduce((s, i) => s + (progress[i] ? progress[i].stars.filter(Boolean).length : 0), 0);
    h += '<div class="world' + (lockedW ? ' locked' : '') + '"><h3>' + T('Thế giới ', 'World ') + (w + 1) + ': ' + T(W.name, W.name_en) + ' <small>⭐ ' + stars + '/12</small></h3><div class="levels">';
    for (const i of idx) {
      const L = LEVELS[i], p = progress[i], lock = !unlocked(i);
      const st = p ? p.stars.map((x) => (x ? '⭐' : '☆')).join('') : '☆☆☆';
      h += '<button data-i="' + i + '" class="' + (lock ? 'locked' : '') + (L.castle ? ' castle' : '') + (i === next ? ' next' : '') + '"><span class="sky" style="background:linear-gradient(160deg,' + L.sky[0] + ',' + L.sky[1] + ')"></span><span class="no">' + L.code + (L.castle ? (L.boss.final ? ' 👑' : ' 🏰') : '') + (lock ? ' 🔒' : '') + '</span><b' + (L.dark ? ' style="color:#fff"' : '') + '>' + T(L.name, L.name_en) + '</b><span class="st">' + st + (p ? ' · ' + p.score : '') + '</span></button>';
    }
    h += '</div></div>';
  });
  $('levels').innerHTML = h;
  $('total').textContent = '⭐ ' + starCount() + '/' + LEVELS.length * 3 + ' · ' + T('Tổng điểm', 'Total score') + ': ' + total() + (progress[LEVELS.length - 1] ? ' · 🏆 ' + T('Đã phá đảo!', 'Game complete!') : '');
  const nb = document.querySelector('.levels .next'); if (nb) setTimeout(() => nb.scrollIntoView({ block: 'nearest' }), 50);
}
$('levels').onclick = (e) => {
  const b = e.target.closest('[data-i]'); if (!b) return;
  const i = +b.dataset.i;
  if (!unlocked(i)) { Hub.sound.play('error'); if (performance.now() - (window.__lt || 0) > 1800) { window.__lt = performance.now(); Hub.toast(T('Qua màn trước để mở khóa', 'Clear the previous stage first')); } return; }
  startLevel(i);
};

// ---------- Màn chơi ----------
function startLevel(i) {
  li = i; lv = buildLevel(i);
  $('menu').hidden = true; $('ending').hidden = true; $('play').hidden = false; view.resize();
  ents = lv.ents.filter((e) => e.t !== 'P' && e.t !== 'K').map((e) => ({ ...e, px: e.x * TILE, py: e.y * TILE, alive: true, dir: -1, t0: Math.random() * 6, cd: 1 + Math.random() * 2 }));
  plats = ents.filter((e) => e.t === 'M').map((e) => ({ e, x: e.px, y: e.py, w: 60, h: 8, dx: 0 }));
  falls = ents.filter((e) => e.t === 'F').map((e) => ({ e, ox: e.px, oy: e.py + 4, x: e.px, y: e.py + 4, w: 60, h: 10, dx: 0, vy: 0, t: 0, state: 0 }));
  const k = lv.ents.find((e) => e.t === 'K');
  boss = k ? { kx: k.x * TILE, x: k.x * TILE, y: 60, w: 46, h: 34, hp: lv.boss.hp, max: lv.boss.hp, state: 'idle', t: 0, vx: 50, inv: 0, final: lv.boss.final, active: false } : null;
  cp = { x: lv.start.x * TILE + 3, y: lv.start.y * TILE + 2 };
  time = 0; coinsGot = 0; deaths = 0; won = false; started = false; parts = []; shots = []; enemyShots = []; pops = [];
  pl = null; spawn(true);
  running = true;
  Hub.started();
  Hub.toast(lv.code + ' · ' + T(lv.name, lv.name_en) + (lv.boss ? (lv.boss.final ? ' 👑' : ' 🏰') : ''), 1800);
}
function spawn(fresh) {
  const keep = !fresh && pl ? 0 : 0;
  pl = { x: cp.x, y: cp.y, w: 14, h: 18, vx: 0, vy: 0, ground: false, power: keep, inv: 0, star: 0 };
  camX = camTarget(); deadT = 0; jumpBuf = 0; coyote = 0;
  for (const f of falls) { f.x = f.ox; f.y = f.oy; f.vy = 0; f.t = 0; f.state = 0; }
  enemyShots = []; shots = [];
  for (const e of ents) if (e.t === 'k' && e.shell) { e.slide = 0; }
  if (boss && boss.state !== 'dead') { boss.hp = boss.max; boss.state = 'idle'; boss.x = boss.kx; boss.y = 60; boss.t = 0; boss.active = false; boss.inv = 0; }
  updateFireBtn();
}
function die() {
  if (deadT || won) return;
  deadT = 0.8; deaths++;
  Hub.sound.play('lose'); Hub.vibrate([40, 30, 40]); Hub.music.stop();
  burst(pl.x + 7, pl.y + 9, '#ffffff', 16);
}
function hurt() {
  if (pl.star > 0 || pl.inv > 0 || deadT || won) return;
  if (pl.power > 0) { pl.power--; pl.inv = 1.6; Hub.sound.play('flag'); Hub.vibrate(30); burst(pl.x + 7, pl.y + 4, '#3fb47a', 10); updateFireBtn(); }
  else die();
}
function burst(x, y, c, n) { if (Hub.reducedMotion) n = Math.min(n, 4); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 60 + Math.random() * 140; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.6, c }); } }
function pop(x, y, text) { pops.push({ x, y, text, t: 0.8 }); }
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function addCoin(x, y) { coinsGot++; Hub.sound.play('eat'); burst(x, y, '#ffd166', 6); }

// Cụng đầu vào hộp / gạch
function bump(tx, ty) {
  const ch = tileAt(lv, tx, ty), x = tx * TILE, y = ty * TILE;
  if (ch === '?') { lv.grid[ty][tx] = 'U'; addCoin(x + 10, y - 6); pop(x + 10, y - 4, '+🪙'); }
  else if (ch === '!') { lv.grid[ty][tx] = 'U'; ents.push({ t: pl.power >= 1 ? 'W' : 'L', px: x + 2, py: y - 16, rise: 16, alive: true }); Hub.sound.play('open'); }
  else if (ch === 'R') { lv.grid[ty][tx] = 'U'; ents.push({ t: '*', px: x + 2, py: y - 16, rise: 16, alive: true }); Hub.sound.play('open'); }
  else if (ch === 'b') { lv.grid[ty][tx] = '.'; burst(x + 10, y + 10, '#f6a6c5', 12); Hub.sound.play('boom'); Hub.vibrate(10); }
  else { Hub.sound.tone(180, 0.05, 'square', 0.08); return; }
  // quái đứng trên ô vừa cụng thì bị hất văng
  for (const e of ents) if (e.alive && (e.t === 'e' || e.t === 'k' || e.t === 'h') && Math.abs(e.px + 8 - (x + 10)) < 16 && Math.abs(e.py + 16 - y) < 6) kill(e);
}
function kill(e, how) {
  e.alive = false; burst(e.px + 8, e.py + 8, '#b3a5f0', 10);
  Hub.sound.play('flag');
  const n = (Hub.get('stomps', 0) || 0) + 1; Hub.set('stomps', n); if (n >= 20) Hub.unlock('stomp20');
  pop(e.px + 8, e.py, how === 'shell' ? '×2' : '');
}
function shoot() {
  if (!running || won || deadT || pl.power < 2 || shootCd > 0 || shots.length >= 2) return;
  shootCd = 0.25;
  shots.push({ x: pl.x + (facing > 0 ? pl.w : -6), y: pl.y + 6, vx: facing * 230, vy: 40, life: 1.6 });
  Hub.sound.tone(760, 0.06, 'triangle', 0.12);
}

function update(dt) {
  tGlobal += dt;
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt; }
  parts = parts.filter((p) => p.life > 0);
  for (const p of pops) { p.t -= dt; p.y -= 30 * dt; } pops = pops.filter((p) => p.t > 0);
  if (!running || won) { if (won && boss && boss.state === 'dead') updateBossDead(dt); return; }
  if (deadT) { deadT -= dt; if (deadT <= 0) { deadT = 0; spawn(false); } return; }
  time += dt; shootCd = Math.max(0, shootCd - dt);
  pl.inv = Math.max(0, pl.inv - dt);
  if (pl.star > 0) { pl.star -= dt; if (pl.star <= 0) { pl.star = 0; Hub.music.start(120); } }
  // ván di động & ván rơi
  for (const p of plats) { const nx = p.e.px + 70 + Math.sin(tGlobal * 1.6 + p.e.t0) * 70; p.dx = nx - p.x; p.x = nx; }
  for (const f of falls) {
    f.dx = 0;
    if (f.state === 1) { f.t += dt; if (f.t > 0.45) f.state = 2; }
    else if (f.state === 2) { f.vy = Math.min(500, f.vy + 900 * dt); f.y += f.vy * dt; }
  }
  // nhập liệu
  const dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
  if (dir) { facing = dir; if (!started) { started = true; Hub.music.start(120); } }
  const run = PHYS.run * (pl.star ? 1.15 : 1);
  const target = dir * run;
  const acc = pl.ground ? PHYS.accel : PHYS.accel * 0.65;
  if (pl.vx < target) pl.vx = Math.min(target, pl.vx + acc * dt); else if (pl.vx > target) pl.vx = Math.max(target, pl.vx - acc * dt);
  jumpBuf = Math.max(0, jumpBuf - dt); coyote = pl.ground ? 0.1 : Math.max(0, coyote - dt);
  if (jumpBuf && coyote) { pl.vy = -PHYS.jump; jumpBuf = 0; coyote = 0; pl.ground = false; Hub.sound.play('move'); squash = -0.25; }
  if (!keys.j && pl.vy < -PHYS.jump * PHYS.cut) pl.vy = -PHYS.jump * PHYS.cut;
  pl.vy = Math.min(PHYS.maxFall, pl.vy + PHYS.g * dt);
  const wasGround = pl.ground;
  const r = move(lv, pl, dt, plats.concat(falls.filter((f) => f.y < lv.h * TILE)));
  if (r.head) bump(r.head.tx, r.head.ty);
  pl.ground = r.ground || (pl.vy === 0 && onGround(lv, pl));
  if (r.plat) { pl.x += r.plat.dx || 0; if (r.plat.state === 0) { r.plat.state = 1; } if (r.plat.state === 2) pl.y = r.plat.y - pl.h; }
  if (pl.ground && !wasGround) squash = 0.3;
  squash *= 0.85;
  // gai, dung nham & rơi vực
  const hb = { x: pl.x + 2, y: pl.y + 4, w: pl.w - 4, h: pl.h - 4 };
  for (let ty = Math.floor(hb.y / TILE); ty <= Math.floor((hb.y + hb.h) / TILE); ty++) for (let tx = Math.floor(hb.x / TILE); tx <= Math.floor((hb.x + hb.w) / TILE); tx++) {
    const ch = tileAt(lv, tx, ty);
    if (ch === '^' && overlap(hb, { x: tx * TILE + 3, y: ty * TILE + 8, w: TILE - 6, h: TILE - 8 })) hurt();
    if (ch === '~' && overlap(hb, { x: tx * TILE, y: ty * TILE + 5, w: TILE, h: TILE - 5 })) die();
  }
  if (pl.y > lv.h * TILE + 30) die();
  if (deadT) return;
  updateEntities(dt);
  updateShots(dt);
  if (boss) updateBoss(dt);
  // camera
  const tx = camTarget();
  camX += (tx - camX) * Math.min(1, dt * 8);
}
// Camera theo nhân vật (đứng ở ~40% khung). Khi nút cảm ứng nổi trên khung chơi, camera được phép lùi quá mép đầu màn / tiến quá mép cuối
// (vẽ thành vách đá) để nhân vật không bao giờ nằm dưới cụm nút ◀▶ hay nút Nhảy.
function camTarget() {
  const x = pl.x - VW * 0.4;
  return Math.max(-view.padL, Math.min(lv.w * TILE - VW + view.padR, x));
}
function walker(e, spd, dt, turnAtEdge) {
  const nx = e.px + e.dir * spd * dt;
  const ahead = e.dir > 0 ? Math.floor((nx + 16) / TILE) : Math.floor(nx / TILE);
  const row = Math.round(e.py / TILE);
  const floor = tileAt(lv, ahead, row + 1);
  const wall = solid(tileAt(lv, ahead, row)) || deadly(tileAt(lv, ahead, row));
  if (wall || (turnAtEdge && !(solid(floor) || floor === '-'))) e.dir *= -1;
  else e.px = nx;
  // rơi nếu không còn đất (vỏ ốc trượt)
  if (!turnAtEdge) {
    const c = Math.floor((e.px + 8) / TILE), below = tileAt(lv, c, row + 1);
    if (!(solid(below) || below === '-')) { e.py += 240 * dt; if (e.py > lv.h * TILE) e.alive = false; }
  }
}
function updateEntities(dt) {
  const spd = 40 * (1 + lv.world * 0.07);
  const me = { x: pl.x, y: pl.y, w: pl.w, h: pl.h };
  for (const e of ents) {
    if (!e.alive) continue;
    if (Math.abs(e.px - pl.x) > VW * 1.3 && e.t !== 'o') continue; // ngoài màn hình thì tạm nghỉ
    switch (e.t) {
      case 'o': if (overlap(me, { x: e.px + 4, y: e.py + 4, w: 12, h: 12 })) { e.alive = false; addCoin(e.px + 10, e.py + 10); } break;
      case 'e': e.py = e.y * TILE + 4; walker(e, spd, dt, true); hitEnemy(e, { x: e.px, y: e.py, w: 16, h: 16 }, true); break;
      case 'h': e.py = e.y * TILE + 4; walker(e, spd * 0.8, dt, true); hitEnemy(e, { x: e.px, y: e.py, w: 16, h: 16 }, false); break;
      case 'k': {
        if (e.py == null || !e.shell) e.py = e.y * TILE + 4;
        if (!e.shell) walker(e, spd * 0.7, dt, true);
        else if (e.slide) { walker(e, 260, dt, false); e.grace = Math.max(0, (e.grace || 0) - dt); for (const o of ents) if (o !== e && o.alive && 'ekhf'.includes(o.t) && overlap({ x: e.px, y: e.py, w: 16, h: 16 }, { x: o.px, y: o.py, w: 16, h: 16 })) kill(o, 'shell'); }
        const box = { x: e.px, y: e.py, w: 16, h: 16 };
        if (!overlap(me, box)) break;
        if (pl.star) { kill(e); break; }
        const stomp = pl.vy > 0 && pl.y + pl.h - box.y < 10;
        if (!e.shell) { if (stomp) { e.shell = true; e.slide = 0; pl.vy = -360; Hub.sound.play('flag'); pop(e.px + 8, e.py, '🐚'); } else hurt(); }
        else if (!e.slide) { e.slide = 1; e.dir = pl.x + 7 < e.px + 8 ? 1 : -1; e.grace = 0.3; Hub.sound.play('click'); if (stomp) pl.vy = -300; }
        else if (stomp) { e.slide = 0; pl.vy = -360; Hub.sound.play('flag'); }
        else if (!e.grace) hurt();
        break;
      }
      case 'f': {
        const fy = e.y * TILE + Math.sin(tGlobal * 2 + e.t0) * 34, fx = e.x * TILE + Math.sin(tGlobal * 0.9 + e.t0) * 26;
        e.px = fx; e.py = fy; hitEnemy(e, { x: fx + 1, y: fy + 2, w: 18, h: 14 }, true); break;
      }
      case 'S':
        if (pl.vy >= 0 && overlap(me, { x: e.px + 2, y: e.py + 10, w: 16, h: 10 })) { pl.vy = -PHYS.spring; pl.y = e.py + 10 - pl.h; pl.ground = false; e.boing = 0.25; Hub.sound.play('bonus'); squash = -0.4; }
        if (e.boing) e.boing = Math.max(0, e.boing - dt);
        break;
      case 'C':
        if (!e.on && overlap(me, { x: e.px, y: e.py - 20, w: 20, h: 40 })) { e.on = true; cp = { x: e.px + 3, y: e.py + 2 }; Hub.sound.play('unlock'); Hub.toast('🚩 ' + T('Đã lưu điểm hồi sinh', 'Checkpoint!'), 1200); }
        break;
      case 'G':
        if ((!boss || boss.state === 'dead') && overlap(me, { x: e.px, y: e.py - 40, w: 20, h: 60 })) finish();
        break;
      case 'B': { // pháo bắn hạt dẻ về phía Bông
        e.cd -= dt;
        const dx = pl.x - e.px;
        if (e.cd <= 0 && Math.abs(dx) < 240 && Math.abs(dx) > 24) { e.cd = 2.6 - lv.world * 0.12; enemyShots.push({ x: e.px + (dx > 0 ? 20 : -12), y: e.py + 5, vx: (dx > 0 ? 1 : -1) * (100 + lv.world * 8), vy: 0, w: 12, h: 10, kind: 'nut' }); Hub.sound.tone(140, 0.08, 'sawtooth', 0.1); }
        break;
      }
      case 'r': { // thanh lửa xoay
        const a = tGlobal * (1.5 + lv.world * 0.05) * (e.x % 2 ? 1 : -1), cx = e.px + 10, cy = e.py + 10;
        e.ang = a;
        for (let k = 1; k <= 4; k++) { const bx = cx + Math.cos(a) * k * 11, by = cy + Math.sin(a) * k * 11; if (overlap({ x: pl.x + 2, y: pl.y + 3, w: pl.w - 4, h: pl.h - 4 }, { x: bx - 4, y: by - 4, w: 8, h: 8 })) hurt(); }
        break;
      }
      case 'L': case 'W': case '*':
        if (e.rise > 0) { const s = Math.min(e.rise, 40 * dt); e.rise -= s; e.py -= 0; }
        if (overlap(me, { x: e.px, y: e.py, w: 16, h: 16 })) {
          e.alive = false;
          if (e.t === '*') { pl.star = 8; Hub.sound.play('record'); Hub.music.start(170); Hub.toast('🌈 ' + T('Sao cầu vồng: bất khả chiến bại!', 'Rainbow star: invincible!'), 1500); Hub.unlock('star'); }
          else { pl.power = Math.min(2, Math.max(pl.power + 1, e.t === 'W' ? 2 : 1)); Hub.sound.play('bonus'); Hub.toast(pl.power >= 2 ? '✦ ' + T('Hạt gió: nhấn X hoặc ✦ để bắn', 'Wind seeds: press X or ✦ to shoot') : '🍃 ' + T('Lá chắn: đỡ được 1 lần va chạm', 'Leaf shield: survive one hit'), 1600); if (pl.power >= 2) Hub.unlock('wind'); updateFireBtn(); }
        }
        break;
    }
  }
  // đạn của quái
  for (const s of enemyShots) {
    s.x += s.vx * dt; s.y += s.vy * dt; if (s.kind === 'hail') s.vy += 300 * dt;
    if (solid(tileAt(lv, Math.floor((s.x + s.w / 2) / TILE), Math.floor((s.y + s.h / 2) / TILE)))) s.dead = true;
    if (s.y > lv.h * TILE || Math.abs(s.x - pl.x) > VW * 1.5) s.dead = true;
    if (!s.dead && overlap(me, s)) {
      if (s.kind === 'nut' && pl.vy > 0 && pl.y + pl.h - s.y < 9) { s.dead = true; pl.vy = -320; Hub.sound.play('flag'); burst(s.x + 6, s.y + 5, '#b98a52', 8); }
      else if (pl.star) { s.dead = true; }
      else { s.dead = true; hurt(); }
    }
  }
  enemyShots = enemyShots.filter((s) => !s.dead);
}
function hitEnemy(e, box, stompable) {
  if (!overlap(pl, box)) return;
  if (pl.star) { kill(e); return; }
  if (stompable && pl.vy > 0 && pl.y + pl.h - box.y < 10) { kill(e); pl.vy = -380; Hub.vibrate(15); }
  else hurt();
}
function updateShots(dt) {
  for (const s of shots) {
    s.life -= dt; s.vy = Math.min(400, s.vy + 900 * dt);
    s.x += s.vx * dt; s.y += s.vy * dt;
    const tx = Math.floor((s.x + 3) / TILE), ty = Math.floor((s.y + 6) / TILE);
    if (solid(tileAt(lv, tx, ty)) || tileAt(lv, tx, ty) === '-') {
      if (s.vy > 0 && solid(tileAt(lv, tx, Math.floor((s.y - 2) / TILE))) === false) { s.y = ty * TILE - 6; s.vy = -200; }
      else s.life = 0;
    }
    for (const e of ents) if (e.alive && 'ekhf'.includes(e.t) && overlap({ x: s.x, y: s.y, w: 6, h: 6 }, { x: e.px, y: e.py, w: 18, h: 16 })) { kill(e); s.life = 0; break; }
    for (const n of enemyShots) if (overlap({ x: s.x, y: s.y, w: 6, h: 6 }, n)) { n.dead = true; s.life = 0; }
    if (boss && boss.active && boss.state !== 'dead' && boss.inv <= 0 && overlap({ x: s.x, y: s.y, w: 6, h: 6 }, boss)) { s.life = 0; boss.chip = (boss.chip || 0) + 1; burst(s.x, s.y, '#a6e0c6', 5); Hub.sound.tone(300, 0.05, 'square', 0.08); if (boss.chip >= 4) { boss.chip = 0; damageBoss(); } }
  }
  shots = shots.filter((s) => s.life > 0);
}

// ---------- Trùm: Vua Bão (đám mây giông) ----------
// Bay qua lại thả mưa đá → lao xuống đất và mệt (có thể giẫm lên đầu) → bay lên. Mỗi lần giẫm mất 1 máu; 4 hạt gió = 1 máu.
function updateBoss(dt) {
  const b = boss;
  if (b.state === 'dead') return;
  if (!b.active) { if (pl.x > b.kx - 9 * TILE) { b.active = true; b.state = 'float'; b.t = 0; Hub.music.start(150); Hub.toast((b.final ? '👑 ' : '🌩️ ') + (b.final ? T('Vua Bão xuất hiện!', 'The Storm King appears!') : T('Tướng Mây Giông chặn đường!', 'A Thundercloud blocks the way!')), 1800); } return; }
  b.t += dt; b.inv = Math.max(0, b.inv - dt);
  const left = b.kx - 9 * TILE, right = b.kx + 8 * TILE;
  const ground = 10 * TILE;
  const rate = b.final ? 0.6 : Math.max(0.75, 1.3 - lv.world * 0.08);
  if (b.state === 'float') {
    b.x += b.vx * dt; if (b.x < left) { b.x = left; b.vx = Math.abs(b.vx); } if (b.x + b.w > right) { b.x = right - b.w; b.vx = -Math.abs(b.vx); }
    b.y += (50 + Math.sin(tGlobal * 2) * 8 - b.y) * Math.min(1, dt * 3);
    b.drop = (b.drop || 0) - dt;
    if (b.drop <= 0) {
      b.drop = rate;
      enemyShots.push({ x: b.x + 8 + Math.random() * (b.w - 16), y: b.y + b.h - 4, vx: 0, vy: 60, w: 9, h: 9, kind: 'hail' });
      if (b.final && Math.random() < 0.5) enemyShots.push({ x: pl.x + (Math.random() - 0.5) * 60, y: -10, vx: 0, vy: 40, w: 9, h: 9, kind: 'hail' });
    }
    if (b.t > (b.final ? 4.2 : 5)) { b.state = 'aim'; b.t = 0; b.tx = Math.max(left, Math.min(right - b.w, pl.x - b.w / 2 + 7)); }
  } else if (b.state === 'aim') { // rung lên báo hiệu rồi lao xuống
    b.x += (b.tx - b.x) * Math.min(1, dt * 4);
    if (b.t > 0.7) { b.state = 'dive'; b.t = 0; b.vy = 0; }
  } else if (b.state === 'dive') {
    b.vy = Math.min(520, (b.vy || 0) + 1400 * dt); b.y += b.vy * dt;
    if (b.y + b.h >= ground) {
      b.y = ground - b.h; b.state = 'tired'; b.t = 0; Hub.sound.play('boom'); Hub.vibrate(40); burst(b.x + b.w / 2, ground, '#cfc8e8', 16);
      // sóng chấn động: Bông đứng dưới đất gần đó bị nảy
      if (pl.ground && Math.abs(pl.x - b.x - b.w / 2) < 120) pl.vy = -200;
      if (b.final) for (const d of [-1, 1]) enemyShots.push({ x: b.x + b.w / 2, y: ground - 12, vx: d * 140, vy: 0, w: 12, h: 10, kind: 'spark' });
    }
  } else if (b.state === 'tired') {
    if (b.t > (b.final ? 1.8 : 2.4)) { b.state = 'rise'; b.t = 0; }
  } else if (b.state === 'rise') {
    b.y -= 160 * dt; if (b.y <= 50) { b.state = 'float'; b.t = 0; }
  }
  // va chạm
  if (overlap(pl, b) && b.state !== 'dead') {
    const stomp = pl.vy > 0 && pl.y + pl.h - b.y < 12;
    if (stomp && (b.state === 'tired' || pl.star) && b.inv <= 0) { pl.vy = -460; damageBoss(); }
    else if (stomp) { pl.vy = -360; Hub.sound.tone(200, 0.06, 'square', 0.08); }
    else if (b.state !== 'tired') hurt();
    else { pl.x = pl.x + 7 < b.x + b.w / 2 ? b.x - pl.w : b.x + b.w; pl.vx = 0; }
  }
}
function damageBoss() {
  const b = boss;
  if (b.inv > 0 || b.state === 'dead') return;
  b.hp--; b.inv = 0.8; Hub.sound.play('boom'); Hub.vibrate(30); burst(b.x + b.w / 2, b.y + 10, '#fde3a0', 14);
  b.vx = (Math.abs(b.vx) + 18) * (Math.random() < 0.5 ? -1 : 1);
  if (b.hp <= 0) {
    b.state = 'dead'; b.t = 0; Hub.music.stop(); Hub.sound.play('win');
    burst(b.x + b.w / 2, b.y + b.h / 2, '#ffffff', 30); burst(b.x + b.w / 2, b.y + b.h / 2, '#8cc4ef', 20);
    enemyShots = [];
    Hub.unlock('castle');
    Hub.toast(b.final ? '☀️ ' + T('Vua Bão đã tan thành mưa xuân!', 'The Storm King melts into spring rain!') : '🌤️ ' + T('Trời quang rồi – tới cờ thôi!', 'Skies clear – head for the flag!'), 2000);
    if (b.final) setTimeout(() => { if (lv && boss === b) finish(); }, 1800);
  } else { b.state = 'rise'; b.t = 0; }
}
function updateBossDead() { /* hiệu ứng tan dần do render đảm nhận */ }

function finish() {
  if (won) return;
  won = true; Hub.music.stop();
  const allCoins = coinsGot >= lv.coins;
  const score = coinsGot * 10 + Math.max(0, Math.round(300 - time * 2)) + (deaths ? 0 : 200) + (lv.boss ? 300 + lv.world * 50 : 0);
  const stars = [true, allCoins, deaths === 0];
  const prev = progress[li];
  if (!prev || score > prev.score || stars.some((s, k) => s && !prev.stars[k])) {
    progress[li] = { score: Math.max(score, prev ? prev.score : 0), stars: stars.map((s, k) => s || (prev ? prev.stars[k] : false)) };
    Hub.set('progress2', progress);
  }
  Hub.unlock('first');
  if (allCoins) Hub.unlock('coins');
  if (!deaths) Hub.unlock('nodeath');
  if (time < 40) Hub.unlock('speed');
  const wAch = { 0: 'world1', 3: 'world4', 7: 'world8' }[lv.world];
  if (lv.castle && wAch) Hub.unlock(wAch);
  if (starCount() >= LEVELS.length * 3) Hub.unlock('allstars');
  Hub.saveScore(total());
  Hub.sound.play('win'); burst(pl.x, pl.y, '#fde3a0', 24);
  if (Hub.race && Hub.race.on) { setTimeout(() => Hub.gameOver({ won: true, record: false, delay: 0 }), 500); return; } // [w25] Đua online: về đích
  if (lv.boss && lv.boss.final) { Hub.unlock('ending'); setTimeout(showEnding, 900); return; }
  setTimeout(() => {
    const next = li + 1 < LEVELS.length ? LEVELS[li + 1] : null;
    Hub.gameOver({ next: next ? () => startLevel(li + 1) : undefined, won: true, record: false, title: lv.boss ? T('Phá thành!', 'Castle cleared!') : T('Qua màn!', 'Stage clear!'), lines: [stars.map((s) => (s ? '⭐' : '☆')).join(' '), T('Xu', 'Coins') + ' ' + coinsGot + '/' + lv.coins + ' · ' + T('Thời gian', 'Time') + ' ' + Math.round(time) + 's · ' + T('Ngã', 'Falls') + ' ' + deaths, T('Điểm màn', 'Stage score') + ': ' + score + ' · ' + T('Tổng', 'Total') + ': ' + total(), next ? T('Tiếp theo: màn ', 'Next: stage ') + next.code + (next.world !== lv.world ? ' – ' + T('thế giới mới: ', 'new world: ') + T(WORLDS[next.world].name, WORLDS[next.world].name_en) : '') : ''], delay: 0 });
  }, 700);
}

// ---------- Cảnh kết thúc ----------
let endRaf = 0;
function showEnding() {
  running = false;
  $('play').hidden = true; $('menu').hidden = true; $('ending').hidden = false;
  $('e-title').textContent = T('Bầu trời đã trong xanh trở lại!', 'The sky is clear again!');
  $('e-story').textContent = T('Vua Bão tan thành những hạt mưa xuân mát lành. Mây đen rút đi, nắng lại chiếu khắp tám thế giới. Bông nhảy một vòng thật cao, chiếc lá trên đầu rung rinh – cuộc phiêu lưu đã kết thúc trọn vẹn. Cảm ơn bạn đã đồng hành cùng Bông!', 'The Storm King dissolves into gentle spring rain. The dark clouds roll away and sunshine returns to all eight worlds. Bông does one big happy hop, leaf wiggling – the adventure is complete. Thank you for travelling with Bông!');
  const s = starCount();
  $('e-stats').innerHTML = '<span>⭐ ' + s + '/' + LEVELS.length * 3 + '</span><span>🏆 ' + total() + ' ' + T('điểm', 'pts') + '</span><span>🗺️ ' + Object.keys(progress).length + '/' + LEVELS.length + ' ' + T('màn', 'stages') + '</span>' + (s < LEVELS.length * 3 ? '<span>' + T('Còn ', '') + (LEVELS.length * 3 - s) + T(' sao chờ bạn săn!', ' stars left to find!') + '</span>' : '<span>🌟 ' + T('Hoàn hảo 100%!', 'Perfect 100%!') + '</span>');
  $('e-credits').innerHTML = '<b>' + T('Nhảy Vượt Ải', 'Cloud Hopper') + '</b><br>' + T('Nhân vật: Bông – chú mây nhỏ đội lá', 'Starring Bông, the little leaf-topped cloud') + '<br>' + WORLDS.map((W, i) => (i + 1) + '. ' + T(W.name, W.name_en)).join(' · ') + '<br>' + T('Một trò chơi của GameGame', 'A GameGame original');
  $('e-map').textContent = '🗺️ ' + T('Về bản đồ', 'Back to map'); $('e-again').textContent = '👑 ' + T('Đấu lại trận cuối', 'Replay the final battle');
  Hub.sound.play('record');
  const ecv = $('ecv'), ctx = ecv.getContext('2d');
  const W = ecv.clientWidth || 600, H = ecv.clientHeight || 220, dpr = Math.min(devicePixelRatio || 1, 2);
  ecv.width = W * dpr; ecv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const t0 = performance.now(), drops = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 80 + Math.random() * 80 }));
  cancelAnimationFrame(endRaf);
  const frame = (now) => {
    if ($('ending').hidden) return;
    const t = (now - t0) / 1000, k = Math.min(1, t / 3); // 0 → 1: bão tan, trời quang
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, mix('#6b6488', '#bfe6ff', k)); sky.addColorStop(1, mix('#9a93b5', '#fdf3e7', k));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // mặt trời ló ra
    ctx.globalAlpha = k; ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(W * 0.8, 50 + (1 - k) * 60, 26, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 3; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28 + t * 0.4; ctx.beginPath(); ctx.moveTo(W * 0.8 + Math.cos(a) * 34, 50 + (1 - k) * 60 + Math.sin(a) * 34); ctx.lineTo(W * 0.8 + Math.cos(a) * 44, 50 + (1 - k) * 60 + Math.sin(a) * 44); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // cầu vồng
    if (k > 0.6) { ctx.globalAlpha = (k - 0.6) / 0.4 * 0.7; ['#e8536f', '#f29c5c', '#f2c14e', '#5cc49a', '#5bb8e8', '#a88be8'].forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(W * 0.35, H * 0.95, 150 - i * 6, Math.PI, 0); ctx.stroke(); }); ctx.globalAlpha = 1; }
    // mưa xuân nhẹ, thưa dần
    ctx.strokeStyle = 'rgba(140,196,239,' + (1 - k) * 0.8 + ')'; ctx.lineWidth = 1.5;
    for (const d of drops) { d.y += d.v / 60; if (d.y > H) { d.y = -10; d.x = Math.random() * W; } ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 2, d.y + 8); ctx.stroke(); }
    // đồi cỏ
    ctx.fillStyle = mix('#7a8f86', '#a8dcc0', k); ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 10) ctx.lineTo(x, H - 50 + Math.sin(x / 70) * 10); ctx.lineTo(W, H); ctx.fill();
    // Bông nhảy mừng
    const hop = Math.abs(Math.sin(t * 3)) * 34, bx = W / 2, by = H - 52 - hop;
    ctx.save(); ctx.translate(bx, by);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, -20, 26, 22, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(6, -48, 8, 14, 0.6 + Math.sin(t * 8) * 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(-7, -24, 3, Math.PI, 0); ctx.arc(9, -24, 3, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(-14, -14, 4, 0, 7); ctx.arc(16, -14, 4, 0, 7); ctx.fill();
    ctx.restore();
    // sao lấp lánh
    for (let i = 0; i < 8; i++) { const a = t * 2 + i * 0.8; ctx.fillStyle = ['#fde3a0', '#f6a6c5', '#a6e0c6', '#b3a5f0'][i % 4]; ctx.font = '16px system-ui'; ctx.fillText('✦', bx + Math.cos(a) * (60 + i * 4) - 6, by - 20 + Math.sin(a) * 30); }
    endRaf = requestAnimationFrame(frame);
  };
  endRaf = requestAnimationFrame(frame);
}
function mix(a, b, t) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t); return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')'; }
$('e-map').onclick = () => { cancelAnimationFrame(endRaf); showMenu(); };
$('e-again').onclick = () => { cancelAnimationFrame(endRaf); startLevel(LEVELS.length - 1); };

// ---------- Vẽ ----------
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function render() {
  const ctx = view.ctx;
  if (!lv || $('play').hidden) return;
  const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, lv.sky[0]); g.addColorStop(1, lv.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  // nền thị sai
  if (lv.castle) {
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    for (let i = 0; i < 8; i++) { const x = ((i * 90 - camX * 0.3) % (VW + 90) + VW + 90) % (VW + 90) - 45; ctx.fillRect(x, 40, 30, 160); ctx.fillRect(x - 4, 34, 38, 10); }
  } else {
    ctx.fillStyle = lv.dark ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.85)';
    if (lv.dark) for (let i = 0; i < 40; i++) { const x = ((i * 97 - camX * 0.1) % (VW + 20) + VW + 20) % (VW + 20) - 10, y = (i * 53) % 150; ctx.fillRect(x, y, 2, 2); }
    else for (let i = 0; i < 6; i++) { const x = ((i * 140 - camX * 0.2) % (VW + 160) + VW + 160) % (VW + 160) - 80, y = 30 + (i * 37) % 70; ctx.beginPath(); ctx.ellipse(x, y, 34, 12, 0, 0, 7); ctx.ellipse(x + 22, y - 8, 20, 12, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = lv.dark ? 'rgba(108,88,191,.35)' : 'rgba(166,224,198,.55)';
    ctx.beginPath(); ctx.moveTo(0, VH);
    for (let x = 0; x <= VW; x += 10) ctx.lineTo(x, 170 + Math.sin((x + camX * 0.4) / 60) * 18);
    ctx.lineTo(VW, VH); ctx.fill();
  }
  ctx.save(); ctx.translate(-Math.round(camX), 0);
  const c0 = Math.floor(camX / TILE), c1 = c0 + Math.ceil(VW / TILE) + 1;
  const groundCol = lv.castle ? ['#5a4e6e', '#7d6f94', '#9c8fb5'] : lv.dark ? ['#4a3f86', '#8cc4ef', '#b9e0ff'] : ['#c8a27a', '#7fcf9c', '#a6e0c6'];
  for (let r = 0; r < lv.h; r++) for (let c = c0; c <= c1; c++) {
    const ch = tileAt(lv, c, r), x = c * TILE, y = r * TILE;
    if (ch === '#') {
      ctx.fillStyle = groundCol[0]; ctx.fillRect(x, y, TILE, TILE);
      if (!solid(tileAt(lv, c, r - 1))) { ctx.fillStyle = groundCol[1]; ctx.fillRect(x, y, TILE, 6); ctx.fillStyle = groundCol[2]; ctx.fillRect(x, y, TILE, 2); }
      else if (lv.castle) { ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE / 2 - 1); ctx.strokeRect(x + 0.5 + (r % 2 ? 10 : 0), y + 10.5, TILE - 1, TILE / 2 - 1); }
      else { ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(x + 4, y + 6, 3, 3); ctx.fillRect(x + 13, y + 13, 3, 3); }
    } else if (ch === '=') {
      ctx.fillStyle = lv.dark ? '#9b8ae6' : '#f6a6c5'; rr(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(x + 4, y + 4, TILE - 8, 3);
    } else if (ch === '?' || ch === '!' || ch === 'R') { // hộp quà buộc nơ
      const bob = Math.sin(tGlobal * 3 + c) * 0.8;
      ctx.fillStyle = ch === 'R' ? '#a88be8' : ch === '!' ? '#5cc49a' : '#f2c14e'; rr(ctx, x + 1, y + 1 + bob, TILE - 2, TILE - 2, 4); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(x + 8, y + 1 + bob, 4, TILE - 2); ctx.fillRect(x + 1, y + 8 + bob, TILE - 2, 4);
      ctx.fillStyle = ch === 'R' ? '#fde3a0' : '#e8536f'; ctx.beginPath(); ctx.ellipse(x + 6, y + 4 + bob, 4, 2.5, -0.5, 0, 7); ctx.ellipse(x + 14, y + 4 + bob, 4, 2.5, 0.5, 0, 7); ctx.fill();
    } else if (ch === 'U') {
      ctx.fillStyle = lv.dark ? '#6b5fa0' : '#d9cbb5'; rr(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 4); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x + 5, y + 5, 3, 3); ctx.fillRect(x + 12, y + 12, 3, 3);
    } else if (ch === 'b') { // gạch pha lê vỡ được
      ctx.fillStyle = lv.dark ? '#b9a8ff' : '#f8c3d6'; ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 3, y + 10); ctx.lineTo(x + 17, y + 10); ctx.moveTo(x + 10, y + 1); ctx.lineTo(x + 10, y + 10); ctx.moveTo(x + 6, y + 10); ctx.lineTo(x + 6, y + 19); ctx.moveTo(x + 15, y + 10); ctx.lineTo(x + 15, y + 19); ctx.stroke();
    } else if (ch === 'B') { // pháo hạt dẻ
      ctx.fillStyle = '#5a4e6e'; rr(ctx, x + 1, y + 2, TILE - 2, TILE - 2, 5); ctx.fill();
      ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x + 10, y + 10, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#fde3a0'; ctx.fillRect(x + 4, y + 15, 12, 2);
    } else if (ch === '~') { // dung nham
      const wv = Math.sin(tGlobal * 3 + c) * 2;
      ctx.fillStyle = '#e8536f'; ctx.fillRect(x, y + 5 + wv, TILE, TILE - 5 - wv);
      ctx.fillStyle = '#f29c5c'; ctx.fillRect(x, y + 5 + wv, TILE, 4);
      ctx.fillStyle = '#fde3a0'; ctx.fillRect(x + ((tGlobal * 20 + c * 7) % 16), y + 10, 3, 2);
    } else if (ch === '-') {
      ctx.fillStyle = '#d9b48a'; rr(ctx, x, y, TILE, 7, 3); ctx.fill(); ctx.fillStyle = '#b98a52'; ctx.fillRect(x + 2, y + 5, TILE - 4, 2);
    } else if (ch === '^') {
      ctx.fillStyle = lv.dark ? '#e7e0f5' : '#8d88a8';
      ctx.beginPath(); for (let k = 0; k < 3; k++) { ctx.moveTo(x + k * 6.6 + 0.5, y + TILE); ctx.lineTo(x + k * 6.6 + 3.3, y + 8); ctx.lineTo(x + k * 6.6 + 6.3, y + TILE); } ctx.fill();
    }
  }
  for (const p of plats) { ctx.fillStyle = '#8cc4ef'; rr(ctx, p.x, p.y, p.w, p.h, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(p.x + 4, p.y + 2, p.w - 8, 2); }
  for (const f of falls) { if (f.y > lv.h * TILE) continue; const sh = f.state === 1 ? Math.sin(tGlobal * 60) * 1.5 : 0; ctx.fillStyle = '#e7c48f'; rr(ctx, f.x + sh, f.y, f.w, f.h, 4); ctx.fill(); ctx.fillStyle = '#b98a52'; for (let k = 0; k < 3; k++) ctx.fillRect(f.x + sh + 6 + k * 18, f.y + 3, 10, 2); }
  for (const e of ents) {
    if (!e.alive || e.px < camX - 60 || e.px > camX + VW + 60) continue;
    drawEnt(ctx, e);
  }
  for (const s of enemyShots) {
    if (s.kind === 'nut') { ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.ellipse(s.x + 6, s.y + 5, 6, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#e7c48f'; ctx.fillRect(s.x + 3, s.y, 6, 2); }
    else if (s.kind === 'hail') { ctx.fillStyle = '#e7f3ff'; ctx.strokeStyle = '#8cc4ef'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(s.x + 4.5, s.y + 4.5, 4.5, 0, 7); ctx.fill(); ctx.stroke(); }
    else { ctx.fillStyle = '#fde3a0'; ctx.beginPath(); ctx.moveTo(s.x, s.y + 10); ctx.lineTo(s.x + 6, s.y); ctx.lineTo(s.x + 12, s.y + 10); ctx.fill(); }
  }
  for (const s of shots) { ctx.fillStyle = '#a6e0c6'; ctx.beginPath(); ctx.arc(s.x + 3, s.y + 3, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(s.x + 2, s.y + 1, 2, 2); }
  if (boss) drawBoss(ctx);
  if (!deadT) drawHero(ctx);
  for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life * 1.6); ctx.fillStyle = p.c; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  ctx.globalAlpha = 1;
  ctx.font = '800 10px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const p of pops) { if (!p.text) continue; ctx.globalAlpha = Math.min(1, p.t * 2); ctx.fillStyle = lv.dark ? '#fff' : '#352d5c'; ctx.fillText(p.text, p.x, p.y); }
  ctx.globalAlpha = 1;
  ctx.restore();
  // HUD
  ctx.fillStyle = 'rgba(255,255,255,.85)'; rr(ctx, 6, 6, 186, 22, 11); ctx.fill();
  ctx.fillStyle = '#352d5c'; ctx.font = '800 12px "Be Vietnam Pro",sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(lv.code + '  🪙 ' + coinsGot + '/' + lv.coins + '  ⏱ ' + Math.floor(time) + 's  ' + (pl.power >= 2 ? '✦' : pl.power ? '🍃' : ''), 14, 17.5);
  if (pl.star) { ctx.fillStyle = 'rgba(255,255,255,.85)'; rr(ctx, VW / 2 - 30, 6, 60, 22, 11); ctx.fill(); ctx.fillStyle = '#6c58bf'; ctx.textAlign = 'center'; ctx.fillText('🌈 ' + Math.ceil(pl.star) + 's', VW / 2, 17.5); } // [w28] giữa trên: góc phải trên là chỗ nút ☰
  if (boss && boss.active && boss.state !== 'dead') {
    const w = Math.min(160, VW - 40), x = (VW - w) / 2, y = VH - 16;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, x - 2, y - 2, w + 4, 10, 5); ctx.fill();
    ctx.fillStyle = '#e8536f'; rr(ctx, x, y, w * boss.hp / boss.max, 6, 3); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(boss.final ? T('Vua Bão', 'Storm King') : T('Tướng Mây Giông', 'Thundercloud'), VW / 2, y - 8);
  }
  if (!started && !won) { ctx.fillStyle = lv.dark ? '#fff' : '#352d5c'; ctx.textAlign = 'center'; ctx.font = '700 12px "Be Vietnam Pro",sans-serif'; ctx.fillText(Hub.isTouch ? T('◀ ▶ chạy · ⤒ nhảy · ✦ bắn khi có hạt gió', '◀ ▶ run · ⤒ jump · ✦ shoot with wind seeds') : T('← → chạy · Space/↑ nhảy · X bắn hạt gió', '← → run · Space/↑ jump · X shoot wind seeds'), VW / 2, 44); }
}
function drawEnt(ctx, e) {
  const bobT = tGlobal;
  switch (e.t) {
    case 'o': { const s = Math.abs(Math.cos(bobT * 3 + e.x)); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.ellipse(e.px + 10, e.py + 10, 6 * s + 1, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.fillRect(e.px + 9, e.py + 6, 2 * s, 6); break; }
    case 'e': { // quái nấm tím
      const bob = Math.abs(Math.sin(bobT * 8)) * 1.5;
      ctx.fillStyle = '#7b68c8'; ctx.beginPath(); ctx.ellipse(e.px + 8, e.py + 8 - bob, 9, 7, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(e.px + 2, e.py + 8 - bob, 12, 7);
      ctx.fillStyle = '#352d5c'; ctx.fillRect(e.px + 4 + (e.dir > 0 ? 2 : 0), e.py + 10 - bob, 2, 3); ctx.fillRect(e.px + 9 + (e.dir > 0 ? 2 : 0), e.py + 10 - bob, 2, 3);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e.px + 5, e.py + 3 - bob, 2, 0, 7); ctx.arc(e.px + 11, e.py + 4 - bob, 1.5, 0, 7); ctx.fill();
      break;
    }
    case 'h': { // nhím gai: không giẫm được
      ctx.fillStyle = '#8a6a4a'; ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI + k / 5 * Math.PI; ctx.moveTo(e.px + 8, e.py + 12); ctx.lineTo(e.px + 8 + Math.cos(a) * 12, e.py + 12 + Math.sin(a) * 11); ctx.lineTo(e.px + 8 + Math.cos(a + 0.3) * 8, e.py + 12 + Math.sin(a + 0.3) * 8); } ctx.fill();
      ctx.fillStyle = '#e7c48f'; ctx.beginPath(); ctx.ellipse(e.px + 8 + e.dir * 3, e.py + 12, 7, 4.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#352d5c'; ctx.fillRect(e.px + 8 + e.dir * 6, e.py + 10, 2, 2); ctx.fillRect(e.px + 8 + e.dir * 10, e.py + 12, 2, 2);
      break;
    }
    case 'k': { // ốc sên
      const y = e.py;
      if (!e.shell) { ctx.fillStyle = '#a6e0c6'; ctx.beginPath(); ctx.ellipse(e.px + 8 + e.dir * 2, y + 14, 9, 3, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#3fb47a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(e.px + 8 + e.dir * 8, y + 12); ctx.lineTo(e.px + 8 + e.dir * 10, y + 4); ctx.stroke(); }
      ctx.fillStyle = '#f29c5c'; ctx.beginPath(); ctx.arc(e.px + 8 - (e.shell ? 0 : e.dir * 2), y + 8, 7.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c0711a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.px + 8 - (e.shell ? 0 : e.dir * 2), y + 8, 4, (e.slide ? bobT * 20 : 0), (e.slide ? bobT * 20 : 0) + 5); ctx.stroke();
      break;
    }
    case 'f': {
      ctx.fillStyle = '#f2b134'; ctx.beginPath(); ctx.ellipse(e.px + 10, e.py + 9, 9, 7, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#352d5c'; ctx.fillRect(e.px + 7, e.py + 3, 2, 12); ctx.fillRect(e.px + 12, e.py + 3, 2, 12);
      ctx.fillStyle = 'rgba(255,255,255,.8)'; const wv = Math.sin(bobT * 30) * 3; ctx.beginPath(); ctx.ellipse(e.px + 8, e.py - 1 + wv * 0.3, 5, 3 + Math.abs(wv) * 0.4, -0.4, 0, 7); ctx.ellipse(e.px + 13, e.py - 1, 5, 3, 0.4, 0, 7); ctx.fill();
      break;
    }
    case 'S': { const c = e.boing ? 4 : 0; ctx.fillStyle = '#e8536f'; rr(ctx, e.px + 2, e.py + 10 + c, 16, 5, 2); ctx.fill(); ctx.strokeStyle = '#8d88a8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.px + 6, e.py + 15 + c); ctx.lineTo(e.px + 14, e.py + 17); ctx.lineTo(e.px + 6, e.py + 19); ctx.stroke(); break; }
    case 'C': ctx.fillStyle = '#8d88a8'; ctx.fillRect(e.px + 4, e.py - 18, 3, 38); ctx.fillStyle = e.on ? '#3fb47a' : '#e7e0f5'; ctx.beginPath(); ctx.moveTo(e.px + 7, e.py - 18); ctx.lineTo(e.px + 22, e.py - 12 + (e.on ? Math.sin(bobT * 6) : 0)); ctx.lineTo(e.px + 7, e.py - 6); ctx.fill(); break;
    case 'G': {
      if (boss && boss.state !== 'dead') { ctx.globalAlpha = 0.25; }
      ctx.fillStyle = '#8d88a8'; ctx.fillRect(e.px + 8, e.py - 40, 4, 60); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(e.px + 10, e.py - 42, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.moveTo(e.px + 12, e.py - 38); ctx.lineTo(e.px + 34, e.py - 30 + Math.sin(bobT * 5) * 2); ctx.lineTo(e.px + 12, e.py - 22); ctx.fill();
      ctx.globalAlpha = 1; break;
    }
    case 'r': {
      const cx = e.px + 10, cy = e.py + 10, a = e.ang || 0;
      ctx.fillStyle = '#5a4e6e'; rr(ctx, e.px + 1, e.py + 1, 18, 18, 4); ctx.fill();
      for (let k = 1; k <= 4; k++) { ctx.fillStyle = k % 2 ? '#f29c5c' : '#fde3a0'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * k * 11, cy + Math.sin(a) * k * 11, 4.5, 0, 7); ctx.fill(); }
      break;
    }
    case 'L': { const y = e.py + Math.sin(bobT * 4) * 2; ctx.fillStyle = 'rgba(166,224,198,.5)'; ctx.beginPath(); ctx.arc(e.px + 8, y + 8, 10, 0, 7); ctx.fill(); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(e.px + 8, y + 8, 5, 9, 0.6, 0, 7); ctx.fill(); ctx.strokeStyle = '#1d5a40'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(e.px + 4, y + 14); ctx.lineTo(e.px + 12, y + 2); ctx.stroke(); break; }
    case 'W': { const y = e.py + Math.sin(bobT * 4) * 2; ctx.fillStyle = 'rgba(140,196,239,.5)'; ctx.beginPath(); ctx.arc(e.px + 8, y + 8, 10, 0, 7); ctx.fill(); ctx.fillStyle = '#5cc49a'; ctx.font = '14px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✦', e.px + 8, y + 9); break; }
    case '*': { const y = e.py + Math.sin(bobT * 6) * 3; ctx.fillStyle = 'hsl(' + ((bobT * 200) % 360) + ',80%,65%)'; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr2 = k % 2 ? 4 : 9; ctx.lineTo(e.px + 8 + Math.cos(a) * rr2, y + 8 + Math.sin(a) * rr2); } ctx.fill(); break; }
  }
}
function drawBoss(ctx) {
  const b = boss;
  if (b.state === 'dead') { // tan dần thành mưa
    b.t = (b.t || 0) + 1 / 60;
    if (b.t > 2) return;
    ctx.globalAlpha = Math.max(0, 1 - b.t / 2); ctx.strokeStyle = '#8cc4ef'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 14; k++) { const x = b.x + (k * 7) % b.w, y = b.y + b.h + ((b.t * 120 + k * 13) % 60); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 6); ctx.stroke(); }
    ctx.globalAlpha = 1; return;
  }
  if (!b.active && Math.abs(b.kx - camX - VW / 2) > VW) return;
  const flash = b.inv > 0 && Math.floor(tGlobal * 20) % 2;
  const shake = b.state === 'aim' ? Math.sin(tGlobal * 60) * 2 : 0;
  const x = b.x + shake, y = b.y;
  ctx.globalAlpha = flash ? 0.5 : 1;
  ctx.fillStyle = b.final ? '#4a4366' : '#6b6488';
  ctx.beginPath(); ctx.ellipse(x + 12, y + 20, 14, 12, 0, 0, 7); ctx.ellipse(x + 26, y + 13, 17, 14, 0, 0, 7); ctx.ellipse(x + 36, y + 21, 12, 11, 0, 0, 7); ctx.ellipse(x + 23, y + 25, 20, 9, 0, 0, 7); ctx.fill();
  if (b.final) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(x + 15, y + 2); ctx.lineTo(x + 18, y - 8); ctx.lineTo(x + 22, y); ctx.lineTo(x + 26, y - 10); ctx.lineTo(x + 30, y); ctx.lineTo(x + 34, y - 8); ctx.lineTo(x + 37, y + 2); ctx.fill(); }
  // mặt
  const tired = b.state === 'tired';
  ctx.fillStyle = '#fff';
  if (tired) { ctx.font = '700 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText('@ @', x + 24, y + 19); }
  else { ctx.beginPath(); ctx.ellipse(x + 17, y + 17, 4, 3, 0.3, 0, 7); ctx.ellipse(x + 31, y + 17, 4, 3, -0.3, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.fillRect(x + 16, y + 16, 2.5, 2.5); ctx.fillRect(x + 30, y + 16, 2.5, 2.5); ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 12, y + 11); ctx.lineTo(x + 20, y + 14); ctx.moveTo(x + 36, y + 11); ctx.lineTo(x + 28, y + 14); ctx.stroke(); }
  ctx.globalAlpha = 1;
  if (tired) for (let k = 0; k < 3; k++) { const a = tGlobal * 4 + k * 2.1; ctx.fillStyle = '#fde3a0'; ctx.font = '10px system-ui'; ctx.fillText('✦', x + 24 + Math.cos(a) * 18, y - 4 + Math.sin(a) * 5); }
  if (b.state === 'float' && Math.floor(tGlobal * 3) % 4 === 0) { ctx.strokeStyle = '#fde3a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 20, y + 32); ctx.lineTo(x + 16, y + 40); ctx.lineTo(x + 22, y + 40); ctx.lineTo(x + 18, y + 48); ctx.stroke(); }
}
function drawHero(ctx) {
  if (pl.inv > 0 && Math.floor(tGlobal * 20) % 2) return;
  const x = pl.x + 7, y = pl.y + pl.h, s = squash;
  const w = 9 * (1 + s), h = 10 * (1 - s);
  ctx.save(); ctx.translate(x, y);
  if (pl.star) { ctx.fillStyle = 'hsla(' + ((tGlobal * 400) % 360) + ',90%,70%,.45)'; ctx.beginPath(); ctx.arc(0, -h, 15, 0, 7); ctx.fill(); }
  // thân mây
  ctx.fillStyle = pl.power >= 2 ? '#eafff5' : '#ffffff'; ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, -h, w, h, 0, 0, 7); ctx.fill(); ctx.stroke();
  // chân
  const step = pl.ground && Math.abs(pl.vx) > 20 ? Math.sin(tGlobal * 20) * 2 : 0;
  ctx.fillStyle = '#7b68c8'; ctx.fillRect(-5 + step, -2, 4, 2); ctx.fillRect(1 - step, -2, 4, 2);
  // lá trên đầu: to hơn khi có lá chắn, có hạt gió thì thêm hạt sáng
  const big = pl.power >= 1 ? 1.5 : 1;
  ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(facing * 2, -2 * h - 2 * big, 3 * big, 5 * big, facing * 0.6, 0, 7); ctx.fill();
  if (pl.power >= 2) { ctx.fillStyle = '#a6e0c6'; ctx.beginPath(); ctx.arc(facing * 2 + facing * 4, -2 * h - 7, 2, 0, 7); ctx.fill(); }
  // mắt & má
  ctx.fillStyle = '#352d5c'; ctx.fillRect(facing * 2 - 3, -h - 3, 2, 3.5); ctx.fillRect(facing * 2 + 2, -h - 3, 2, 3.5);
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(facing * 2 - 5, -h + 2, 1.8, 0, 7); ctx.arc(facing * 2 + 5, -h + 2, 1.8, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------- Điều khiển ----------
function jumpPress() { jumpBuf = 0.12; keys.j = true; if (!started) { started = true; Hub.music.start(120); } }
const SHOOT = ['KeyX', 'KeyJ', 'KeyK', 'ShiftLeft', 'ShiftRight'];
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = true;
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = true;
  else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyZ') { e.preventDefault(); jumpPress(); }
  else if (SHOOT.includes(e.code)) shoot();
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = false;
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = false;
  else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyZ') keys.j = false;
});
function hold(id, on, off) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('on'); on(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* */ } Hub.vibrate(6); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { b.classList.remove('on'); off(); });
}
// [w24] ◀ ▶ là một cụm: trượt ngón cái từ ◀ sang ▶ (hoặc ngược lại) là đổi hướng ngay, không phải nhấc tay bấm lại
(function dirPad() {
  const bl = $('bl'), br = $('br'); let pid = -1;
  function set(d) { keys.l = d === 'l'; keys.r = d === 'r'; bl.classList.toggle('on', d === 'l'); br.classList.toggle('on', d === 'r'); }
  function pick(e) { const r = bl.getBoundingClientRect(), q = br.getBoundingClientRect(); const mid = (r.right + q.left) / 2; return e.clientX < mid ? 'l' : 'r'; }
  for (const b of [bl, br]) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; set(b === bl ? 'l' : 'r'); try { b.setPointerCapture(e.pointerId); } catch (err) { /* */ } Hub.vibrate(6); });
    b.addEventListener('pointermove', (e) => { if (e.pointerId !== pid) return; const d = pick(e); if ((d === 'l') !== keys.l || (d === 'r') !== keys.r) { set(d); Hub.vibrate(4); } });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, (e) => { if (e.pointerId !== pid) return; pid = -1; set(''); });
  }
  // [w27] cần nổi: đặt ngón cái bất kỳ đâu ở nửa trái màn chơi → cần hiện ngay dưới ngón, kéo trái/phải để chạy (giống game điện thoại).
  // Kéo quá xa thì tâm cần đi theo ngón, nên đổi hướng chỉ cần kéo ngược lại một chút.
  const area = $('area'), fp = $('fpad'), knob = fp.firstChild, play = $('play'); let fid = -1, x0 = 0;
  function fend(e) { if (e.pointerId !== fid) return; fid = -1; fp.classList.remove('on'); knob.style.transform = ''; set(''); }
  area.addEventListener('pointerdown', (e) => {
    if (!Hub.isTouch || fid >= 0 || pid >= 0 || $('play').hidden) return;
    const r = area.getBoundingClientRect(); if (e.clientX > r.left + r.width * 0.45) return;
    e.preventDefault(); fid = e.pointerId; x0 = e.clientX;
    const p = play.getBoundingClientRect(); fp.style.left = (e.clientX - p.left) + 'px'; fp.style.top = (e.clientY - p.top) + 'px'; fp.classList.add('on');
    try { area.setPointerCapture(e.pointerId); } catch (err) { /* */ }
  });
  area.addEventListener('pointermove', (e) => {
    if (e.pointerId !== fid) return;
    let dx = e.clientX - x0; const M = 34;
    if (dx > M) { x0 = e.clientX - M; dx = M; } else if (dx < -M) { x0 = e.clientX + M; dx = -M; }
    const p = play.getBoundingClientRect(); fp.style.left = (x0 - p.left) + 'px';
    knob.style.transform = 'translateX(' + dx + 'px)';
    const d = dx > 10 ? 'r' : dx < -10 ? 'l' : '';
    if ((d === 'l') !== keys.l || (d === 'r') !== keys.r) { set(d); if (d) Hub.vibrate(4); }
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(ev, fend);
})();
hold('bj', jumpPress, () => { keys.j = false; });
hold('bf', shoot, () => {});
function updateFireBtn() { $('bf').classList.toggle('off', !pl || pl.power < 2); }
if (Hub.isTouch) { $('touch').classList.add('on'); view.resize(); }
// Tay cầm
// [w24] chỉ ghi vào keys khi trạng thái tay cầm ĐỔI: trước đây cứ 16 ms lại ghi đè keys.l/keys.r/keys.j bằng trạng thái tay cầm
// → có tay cầm cắm sẵn là phím ← → / nút cảm ứng bị "nuốt" (bấm không ăn). Chỉ dò khi trình duyệt báo có tay cầm.
let padShoot = false, padOn = false, padL = false, padR = false, padA = false;
addEventListener('gamepadconnected', () => { padOn = true; });
setInterval(() => {
  if (!padOn || !navigator.getGamepads) return;
  const gp = [...navigator.getGamepads()].find(Boolean);
  if (!gp) { padOn = false; return; }
  if ($('play').hidden) return;
  const ax = gp.axes[0] || 0;
  const l = ax < -0.4 || !!(gp.buttons[14] && gp.buttons[14].pressed), r = ax > 0.4 || !!(gp.buttons[15] && gp.buttons[15].pressed);
  if (l !== padL) { keys.l = padL = l; }
  if (r !== padR) { keys.r = padR = r; }
  const a = !!(gp.buttons[0] && gp.buttons[0].pressed);
  if (a !== padA) { padA = a; if (a) jumpPress(); else keys.j = false; }
  const x = !!((gp.buttons[2] && gp.buttons[2].pressed) || (gp.buttons[1] && gp.buttons[1].pressed));
  if (x && !padShoot) shoot(); padShoot = x;
}, 16);
Hub.on('pause', () => { keys.l = keys.r = keys.j = false; Hub.music.stop(); });
Hub.on('resume', () => { if (started && !won && running) Hub.music.start(pl && pl.star ? 170 : boss && boss.active && boss.state !== 'dead' ? 150 : 120); });
Hub.on('restart', () => {
  if (!$('ending').hidden) { showMenu(); return; }
  if ($('play').hidden) showMenu();
  else startLevel(li);
});
// [w25] Đua online: mọi người cùng một màn, ai tới cờ đích trước thắng; bảng trực tiếp hiện quãng đường đã đi
if (Hub.race) Hub.race.adapt({
  levels: { count: () => LEVELS.length, cur: () => li, label: (i) => (LEVELS[i] && LEVELS[i].code ? LEVELS[i].code + ' · ' : '') + T(LEVELS[i].name, LEVELS[i].name_en || LEVELS[i].name) },
  load: (c) => startLevel(Math.max(0, Math.min(LEVELS.length - 1, c.lv | 0))),
  score: () => (lv && pl && !won ? Math.max(0, Math.min(100, Math.round(pl.x / (lv.w * TILE) * 100))) : null), fmt: (v) => v + '%', rankBy: 'time', dur: 300
});
Hub.on('settings', () => { if (!$('menu').hidden) showMenu(); document.querySelector('[data-t="pick"]').textContent = T('Bản đồ phiêu lưu', 'Adventure map'); });
document.querySelector('[data-t="pick"]').textContent = T('Bản đồ phiêu lưu', 'Adventure map');
// Tiến trình cũ (10 ải) được chuyển sang bản đồ mới: mở khóa tương ứng các màn đầu
(function migrate() {
  const old = Hub.get('progress', null);
  if (!old || Object.keys(progress).length) return;
  const n = Object.keys(old).length;
  for (let i = 0; i < Math.min(n, LEVELS.length) - 0; i++) if (old[i]) progress[i] = { score: old[i].score || 0, stars: [true, false, false] };
  Hub.set('progress2', progress);
})();
showMenu();
Hub.loop(update, render, 120).start();
// Móc kiểm thử tự động (không ảnh hưởng người chơi)
window.__nva = { start: startLevel, st: () => ({ li, won, deadT, x: pl && pl.x, y: pl && pl.y, power: pl && pl.power, coins: coinsGot, boss: boss && { hp: boss.hp, state: boss.state, x: boss.x, y: boss.y, active: boss.active }, ending: !$('ending').hidden }), set: (o) => Object.assign(pl, o), dmg: () => { if (boss) { boss.inv = 0; damageBoss(); } }, finish: () => finish() };

// [w28] nút menu ☰ của game: mở thẻ menu của Hub (tạm dừng: Tiếp tục, Chơi lại, Cài đặt nhanh – âm thanh, rung, Cỡ nút –, Hướng dẫn, Thoát game);
// game đã có ☰ riêng → tắt nút ☰ chung do Hub chèn
try { Hub.menuBtn = false; } catch (e) { /* */ }
{ const mb = document.getElementById('gmenu'); if (mb) mb.addEventListener('click', (e) => { e.preventDefault(); if (Hub.paused) return; if (Hub.menu) Hub.menu(); else Hub.pause(); }); }
