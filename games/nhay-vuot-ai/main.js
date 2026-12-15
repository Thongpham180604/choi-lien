// Nhảy Vượt Ải – game đi cảnh 10 ải với nhân vật Bông.
import { LEVELS, buildLevel, move, onGround, tileAt, solid, TILE, PHYS } from './logic.js';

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
  const s = Math.min(bw / VW, bh / VH), dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.style.width = Math.floor(VW * s) + 'px'; cv.style.height = Math.floor(VH * s) + 'px';
  cv.width = Math.round(VW * s * dpr); cv.height = Math.round(VH * s * dpr);
  view.ctx.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
} };
if (window.ResizeObserver) new ResizeObserver(() => view.resize()).observe(cv.parentElement);
window.addEventListener('resize', () => view.resize());
const keys = { l: false, r: false, j: false };

let progress = Hub.get('progress', {}); // { idx: { score, stars:[done, coins, nodeath] } }
let li = 0, lv, pl, ents, plats, camX, time, coinsGot, deaths, cp, deadT, won, jumpBuf, coyote, started, parts = [], tGlobal = 0, squash = 0, facing = 1;

function unlocked(i) { return i === 0 || !!progress[i - 1]; }
function total() { return Object.values(progress).reduce((s, p) => s + (p.score || 0), 0); }
function showMenu() {
  $('menu').hidden = false; $('play').hidden = true; Hub.music.stop(); running = false;
  $('levels').innerHTML = LEVELS.map((L, i) => {
    const p = progress[i], lock = !unlocked(i);
    const st = p ? p.stars.map((x) => (x ? '⭐' : '☆')).join('') : '☆☆☆';
    return '<button data-i="' + i + '" class="' + (lock ? 'locked' : '') + '"><span class="sky" style="background:linear-gradient(160deg,' + L.sky[0] + ',' + L.sky[1] + ')"></span><span class="no">' + T('Ải ', 'Stage ') + (i + 1) + (lock ? ' 🔒' : '') + '</span><b>' + T(L.name, L.name_en) + '</b><span class="st">' + st + (p ? ' · ' + p.score : '') + '</span></button>';
  }).join('');
  $('total').textContent = T('Tổng điểm', 'Total score') + ': ' + total();
}
$('levels').onclick = (e) => {
  const b = e.target.closest('[data-i]'); if (!b) return;
  const i = +b.dataset.i;
  if (!unlocked(i)) { Hub.sound.play('error'); Hub.toast(T('Qua ải trước để mở khóa', 'Clear the previous stage first')); return; }
  startLevel(i);
};
let running = false;
function startLevel(i) {
  li = i; lv = buildLevel(i);
  $('menu').hidden = true; $('play').hidden = false; view.resize();
  ents = lv.ents.filter((e) => e.t !== 'P').map((e) => ({ ...e, px: e.x * TILE, py: e.y * TILE, alive: true, dir: -1, t0: Math.random() * 6 }));
  plats = ents.filter((e) => e.t === 'M').map((e) => ({ e, x: e.px, y: e.py, w: 60, h: 8, dx: 0 }));
  cp = { x: lv.start.x * TILE + 3, y: lv.start.y * TILE + 2 };
  time = 0; coinsGot = 0; deaths = 0; won = false; started = false; parts = [];
  spawn();
  running = true;
  Hub.started();
  Hub.toast(T('Ải ', 'Stage ') + (i + 1) + ': ' + T(lv.name, lv.name_en), 1600);
}
function spawn() {
  pl = { x: cp.x, y: cp.y, w: 14, h: 18, vx: 0, vy: 0, ground: false };
  camX = Math.max(0, pl.x - VW / 3); deadT = 0; jumpBuf = 0; coyote = 0;
}
function die() {
  if (deadT || won) return;
  deadT = 0.7; deaths++;
  Hub.sound.play('lose'); Hub.vibrate([40, 30, 40]);
  burst(pl.x + 7, pl.y + 9, '#ffffff', 16);
}
function burst(x, y, c, n) { if (Hub.reducedMotion) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 60 + Math.random() * 140; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.6, c }); } }
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function update(dt) {
  tGlobal += dt;
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt; }
  parts = parts.filter((p) => p.life > 0);
  if (!running || won) return;
  if (deadT) { deadT -= dt; if (deadT <= 0) { deadT = 0; spawn(); } return; }
  time += dt;
  // ván di động
  for (const p of plats) { const nx = p.e.px + 70 + Math.sin(tGlobal * 1.6 + p.e.t0) * 70 - 0; p.dx = nx - p.x; p.x = nx; }
  // nhập liệu
  const dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
  if (dir) { facing = dir; if (!started) { started = true; Hub.music.start(120); } }
  const target = dir * PHYS.run;
  const acc = pl.ground ? PHYS.accel : PHYS.accel * 0.65;
  if (pl.vx < target) pl.vx = Math.min(target, pl.vx + acc * dt); else if (pl.vx > target) pl.vx = Math.max(target, pl.vx - acc * dt);
  jumpBuf = Math.max(0, jumpBuf - dt); coyote = pl.ground ? 0.1 : Math.max(0, coyote - dt);
  if (jumpBuf && coyote) { pl.vy = -PHYS.jump; jumpBuf = 0; coyote = 0; pl.ground = false; Hub.sound.play('move'); squash = -0.25; }
  if (!keys.j && pl.vy < -PHYS.jump * PHYS.cut) pl.vy = -PHYS.jump * PHYS.cut;
  pl.vy = Math.min(PHYS.maxFall, pl.vy + PHYS.g * dt);
  const wasGround = pl.ground;
  const r = move(lv, pl, dt, plats);
  pl.ground = r.ground || (pl.vy === 0 && onGround(lv, pl));
  if (r.plat) pl.x += r.plat.dx;
  if (pl.ground && !wasGround) squash = 0.3;
  squash *= 0.85;
  // gai & rơi vực
  const hb = { x: pl.x + 2, y: pl.y + 4, w: pl.w - 4, h: pl.h - 4 };
  for (let ty = Math.floor(hb.y / TILE); ty <= Math.floor((hb.y + hb.h) / TILE); ty++) for (let tx = Math.floor(hb.x / TILE); tx <= Math.floor((hb.x + hb.w) / TILE); tx++) {
    if (tileAt(lv, tx, ty) === '^' && overlap(hb, { x: tx * TILE + 3, y: ty * TILE + 8, w: TILE - 6, h: TILE - 8 })) die();
  }
  if (pl.y > lv.h * TILE + 30) die();
  // thực thể
  const spd = 40 * (1 + li * 0.06);
  for (const e of ents) {
    if (!e.alive) continue;
    if (e.t === 'o') { if (overlap(pl, { x: e.px + 4, y: e.py + 4, w: 12, h: 12 })) { e.alive = false; coinsGot++; Hub.sound.play('eat'); burst(e.px + 10, e.py + 10, '#ffd166', 6); } }
    else if (e.t === 'e') {
      e.py = e.y * TILE + 4;
      const nx = e.px + e.dir * spd * dt;
      const ahead = e.dir > 0 ? Math.floor((nx + 16) / TILE) : Math.floor(nx / TILE);
      const row = e.y;
      const floor = tileAt(lv, ahead, row + 1);
      if (solid(tileAt(lv, ahead, row)) || !(solid(floor) || floor === '-') || tileAt(lv, ahead, row) === '^') e.dir *= -1; else e.px = nx;
      hitEnemy(e, { x: e.px, y: e.py, w: 16, h: 16 });
    } else if (e.t === 'f') {
      const fy = e.y * TILE + Math.sin(tGlobal * 2 + e.t0) * 34, fx = e.x * TILE + Math.sin(tGlobal * 0.9 + e.t0) * 26;
      e.px = fx; e.py = fy;
      hitEnemy(e, { x: fx + 1, y: fy + 2, w: 18, h: 14 });
    } else if (e.t === 'S') {
      if (pl.vy >= 0 && overlap(pl, { x: e.px + 2, y: e.py + 10, w: 16, h: 10 })) { pl.vy = -PHYS.spring; pl.y = e.py + 10 - pl.h; pl.ground = false; e.boing = 0.25; Hub.sound.play('bonus'); squash = -0.4; }
      if (e.boing) e.boing = Math.max(0, e.boing - dt);
    } else if (e.t === 'C') {
      if (!e.on && overlap(pl, { x: e.px, y: e.py - 20, w: 20, h: 40 })) { e.on = true; cp = { x: e.px + 3, y: e.py + 2 }; Hub.sound.play('unlock'); Hub.toast('🚩 ' + T('Đã lưu điểm hồi sinh', 'Checkpoint!'), 1200); }
    } else if (e.t === 'G') {
      if (overlap(pl, { x: e.px, y: e.py - 40, w: 20, h: 60 })) finish();
    }
  }
  // camera
  const tx = Math.max(0, Math.min(lv.w * TILE - VW, pl.x - VW * 0.4));
  camX += (tx - camX) * Math.min(1, dt * 8);
}
function hitEnemy(e, box) {
  if (!overlap(pl, box)) return;
  if (pl.vy > 0 && pl.y + pl.h - box.y < 10) {
    e.alive = false; pl.vy = -380; Hub.sound.play('flag'); Hub.vibrate(15); burst(box.x + 8, box.y + 8, '#b3a5f0', 10);
    Hub.set('stomps', (Hub.get('stomps', 0) || 0) + 1); if (Hub.get('stomps', 0) >= 20) Hub.unlock('stomp20');
  } else die();
}
function finish() {
  won = true; Hub.music.stop();
  const allCoins = coinsGot >= lv.coins;
  const score = coinsGot * 10 + Math.max(0, Math.round(300 - time * 2)) + (deaths ? 0 : 200);
  const stars = [true, allCoins, deaths === 0];
  const prev = progress[li];
  if (!prev || score > prev.score || stars.some((s, k) => s && !prev.stars[k])) {
    progress[li] = { score: Math.max(score, prev ? prev.score : 0), stars: stars.map((s, k) => s || (prev ? prev.stars[k] : false)) };
    Hub.set('progress', progress);
  }
  Hub.unlock('first');
  if (allCoins) Hub.unlock('coins');
  if (!deaths) Hub.unlock('nodeath');
  if (li === LEVELS.length - 1) Hub.unlock('castle');
  if (Object.values(progress).every((p) => p.stars.every(Boolean)) && Object.keys(progress).length === LEVELS.length) Hub.unlock('allstars');
  if (time < 40) Hub.unlock('speed');
  Hub.saveScore(total());
  Hub.sound.play('win'); burst(pl.x, pl.y, '#fde3a0', 24);
  setTimeout(() => {
    Hub.gameOver({ won: true, record: false, title: T('Qua ải!', 'Stage clear!'), lines: [stars.map((s) => (s ? '⭐' : '☆')).join(' '), T('Xu', 'Coins') + ' ' + coinsGot + '/' + lv.coins + ' · ' + T('Thời gian', 'Time') + ' ' + Math.round(time) + 's · ' + T('Ngã', 'Falls') + ' ' + deaths, T('Điểm ải', 'Stage score') + ': ' + score + ' · ' + T('Tổng', 'Total') + ': ' + total()], delay: 0 });
  }, 700);
}

// ---------- Vẽ ----------
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function render() {
  const ctx = view.ctx;
  if (!lv || $('play').hidden) return;
  const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, lv.sky[0]); g.addColorStop(1, lv.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  // nền thị sai
  ctx.fillStyle = lv.dark ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.85)';
  if (lv.dark) for (let i = 0; i < 40; i++) { const x = ((i * 97 - camX * 0.1) % (VW + 20) + VW + 20) % (VW + 20) - 10, y = (i * 53) % 150; ctx.fillRect(x, y, 2, 2); }
  else for (let i = 0; i < 6; i++) { const x = ((i * 140 - camX * 0.2) % (VW + 160) + VW + 160) % (VW + 160) - 80, y = 30 + (i * 37) % 70; ctx.beginPath(); ctx.ellipse(x, y, 34, 12, 0, 0, 7); ctx.ellipse(x + 22, y - 8, 20, 12, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = lv.dark ? 'rgba(108,88,191,.35)' : 'rgba(166,224,198,.55)';
  ctx.beginPath(); ctx.moveTo(0, VH);
  for (let x = 0; x <= VW; x += 10) ctx.lineTo(x, 170 + Math.sin((x + camX * 0.4) / 60) * 18);
  ctx.lineTo(VW, VH); ctx.fill();
  ctx.save(); ctx.translate(-Math.round(camX), 0);
  const c0 = Math.floor(camX / TILE), c1 = c0 + Math.ceil(VW / TILE) + 1;
  for (let r = 0; r < lv.h; r++) for (let c = c0; c <= c1; c++) {
    const ch = tileAt(lv, c, r), x = c * TILE, y = r * TILE;
    if (ch === '#') {
      ctx.fillStyle = lv.dark ? '#4a3f86' : '#c8a27a'; ctx.fillRect(x, y, TILE, TILE);
      if (!solid(tileAt(lv, c, r - 1))) { ctx.fillStyle = lv.dark ? '#8cc4ef' : '#7fcf9c'; ctx.fillRect(x, y, TILE, 6); ctx.fillStyle = lv.dark ? '#b9e0ff' : '#a6e0c6'; ctx.fillRect(x, y, TILE, 2); }
      else { ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(x + 4, y + 6, 3, 3); ctx.fillRect(x + 13, y + 13, 3, 3); }
    } else if (ch === '=') {
      ctx.fillStyle = lv.dark ? '#9b8ae6' : '#f6a6c5'; rr(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(x + 4, y + 4, TILE - 8, 3);
    } else if (ch === '-') {
      ctx.fillStyle = '#d9b48a'; rr(ctx, x, y, TILE, 7, 3); ctx.fill(); ctx.fillStyle = '#b98a52'; ctx.fillRect(x + 2, y + 5, TILE - 4, 2);
    } else if (ch === '^') {
      ctx.fillStyle = lv.dark ? '#e7e0f5' : '#8d88a8';
      ctx.beginPath(); for (let k = 0; k < 3; k++) { ctx.moveTo(x + k * 6.6 + 0.5, y + TILE); ctx.lineTo(x + k * 6.6 + 3.3, y + 8); ctx.lineTo(x + k * 6.6 + 6.3, y + TILE); } ctx.fill();
    }
  }
  for (const p of plats) { ctx.fillStyle = '#8cc4ef'; rr(ctx, p.x, p.y, p.w, p.h, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(p.x + 4, p.y + 2, p.w - 8, 2); }
  for (const e of ents) {
    if (!e.alive || e.px < camX - 40 || e.px > camX + VW + 40) continue;
    if (e.t === 'o') { const s = Math.abs(Math.cos(tGlobal * 3 + e.x)); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.ellipse(e.px + 10, e.py + 10, 6 * s + 1, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.fillRect(e.px + 9, e.py + 6, 2 * s, 6); }
    else if (e.t === 'e') { // quái nấm tím
      const bob = Math.abs(Math.sin(tGlobal * 8)) * 1.5;
      ctx.fillStyle = '#7b68c8'; ctx.beginPath(); ctx.ellipse(e.px + 8, e.py + 8 - bob, 9, 7, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(e.px + 2, e.py + 8 - bob, 12, 7);
      ctx.fillStyle = '#352d5c'; ctx.fillRect(e.px + 4 + (e.dir > 0 ? 2 : 0), e.py + 10 - bob, 2, 3); ctx.fillRect(e.px + 9 + (e.dir > 0 ? 2 : 0), e.py + 10 - bob, 2, 3);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e.px + 5, e.py + 3 - bob, 2, 0, 7); ctx.arc(e.px + 11, e.py + 4 - bob, 1.5, 0, 7); ctx.fill();
    } else if (e.t === 'f') { // ong nhỏ
      ctx.fillStyle = '#f2b134'; ctx.beginPath(); ctx.ellipse(e.px + 10, e.py + 9, 9, 7, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#352d5c'; ctx.fillRect(e.px + 7, e.py + 3, 2, 12); ctx.fillRect(e.px + 12, e.py + 3, 2, 12);
      ctx.fillStyle = 'rgba(255,255,255,.8)'; const wv = Math.sin(tGlobal * 30) * 3; ctx.beginPath(); ctx.ellipse(e.px + 8, e.py - 1 + wv * 0.3, 5, 3 + Math.abs(wv) * 0.4, -0.4, 0, 7); ctx.ellipse(e.px + 13, e.py - 1, 5, 3, 0.4, 0, 7); ctx.fill();
    } else if (e.t === 'S') { const c = e.boing ? 4 : 0; ctx.fillStyle = '#e8536f'; rr(ctx, e.px + 2, e.py + 10 + c, 16, 5, 2); ctx.fill(); ctx.strokeStyle = '#8d88a8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.px + 6, e.py + 15 + c); ctx.lineTo(e.px + 14, e.py + 17); ctx.lineTo(e.px + 6, e.py + 19); ctx.stroke(); }
    else if (e.t === 'C') { ctx.fillStyle = '#8d88a8'; ctx.fillRect(e.px + 4, e.py - 18, 3, 38); ctx.fillStyle = e.on ? '#3fb47a' : '#e7e0f5'; ctx.beginPath(); ctx.moveTo(e.px + 7, e.py - 18); ctx.lineTo(e.px + 22, e.py - 12 + (e.on ? Math.sin(tGlobal * 6) : 0)); ctx.lineTo(e.px + 7, e.py - 6); ctx.fill(); }
    else if (e.t === 'G') { ctx.fillStyle = '#8d88a8'; ctx.fillRect(e.px + 8, e.py - 40, 4, 60); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(e.px + 10, e.py - 42, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.moveTo(e.px + 12, e.py - 38); ctx.lineTo(e.px + 34, e.py - 30 + Math.sin(tGlobal * 5) * 2); ctx.lineTo(e.px + 12, e.py - 22); ctx.fill(); }
  }
  if (!deadT) drawHero(ctx);
  for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life * 1.6); ctx.fillStyle = p.c; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  ctx.globalAlpha = 1;
  ctx.restore();
  // HUD
  ctx.fillStyle = 'rgba(255,255,255,.8)'; rr(ctx, 6, 6, 132, 22, 11); ctx.fill();
  ctx.fillStyle = '#352d5c'; ctx.font = '800 12px "Be Vietnam Pro",sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText('🪙 ' + coinsGot + '/' + lv.coins + '   ⏱ ' + Math.floor(time) + 's', 14, 17.5);
  if (!started && !won) { ctx.fillStyle = lv.dark ? '#fff' : '#352d5c'; ctx.textAlign = 'center'; ctx.font = '700 12px "Be Vietnam Pro",sans-serif'; ctx.fillText(Hub.isTouch ? T('◀ ▶ để chạy · ⤒ để nhảy', '◀ ▶ to run · ⤒ to jump') : T('← → chạy · Space/↑ nhảy (giữ lâu nhảy cao hơn)', '← → run · Space/↑ jump (hold for higher)'), VW / 2, 44); }
}
function drawHero(ctx) {
  const x = pl.x + 7, y = pl.y + pl.h, s = squash;
  const w = 9 * (1 + s), h = 10 * (1 - s);
  ctx.save(); ctx.translate(x, y);
  // thân mây
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, -h, w, h, 0, 0, 7); ctx.fill(); ctx.stroke();
  // chân
  const step = pl.ground && Math.abs(pl.vx) > 20 ? Math.sin(tGlobal * 20) * 2 : 0;
  ctx.fillStyle = '#7b68c8'; ctx.fillRect(-5 + step, -2, 4, 2); ctx.fillRect(1 - step, -2, 4, 2);
  // lá trên đầu
  ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(facing * 2, -2 * h - 2, 3, 5, facing * 0.6, 0, 7); ctx.fill();
  // mắt & má
  ctx.fillStyle = '#352d5c'; ctx.fillRect(facing * 2 - 3, -h - 3, 2, 3.5); ctx.fillRect(facing * 2 + 2, -h - 3, 2, 3.5);
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(facing * 2 - 5, -h + 2, 1.8, 0, 7); ctx.arc(facing * 2 + 5, -h + 2, 1.8, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------- Điều khiển ----------
function jumpPress() { jumpBuf = 0.12; keys.j = true; if (!started) { started = true; Hub.music.start(120); } }
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = true;
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = true;
  else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyZ') { e.preventDefault(); jumpPress(); }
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
hold('bl', () => { keys.l = true; }, () => { keys.l = false; });
hold('br', () => { keys.r = true; }, () => { keys.r = false; });
hold('bj', jumpPress, () => { keys.j = false; });
if (Hub.isTouch) $('touch').classList.add('on');
// Tay cầm
setInterval(() => {
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
  if (!gp || $('play').hidden) return;
  const ax = gp.axes[0] || 0;
  keys.l = ax < -0.4 || !!(gp.buttons[14] && gp.buttons[14].pressed);
  keys.r = ax > 0.4 || !!(gp.buttons[15] && gp.buttons[15].pressed);
  const a = !!(gp.buttons[0] && gp.buttons[0].pressed);
  if (a && !keys.j) jumpPress(); else if (!a && keys.j && !document.activeElement.closest('#bj')) keys.j = false;
}, 16);
Hub.on('pause', () => { keys.l = keys.r = keys.j = false; Hub.music.stop(); });
Hub.on('resume', () => { if (started && !won && running) Hub.music.start(120); });
Hub.on('restart', () => {
  if (won && li + 1 < LEVELS.length) startLevel(li + 1);
  else if ($('play').hidden) showMenu();
  else startLevel(li);
});
Hub.on('settings', () => { if (!$('menu').hidden) showMenu(); });
document.querySelector('[data-t="pick"]').textContent = T('Chọn ải', 'Choose a stage');
showMenu();
Hub.loop(update, render, 120).start();
