// Rắn Săn Mồi – vẽ bằng Canvas, vòng lặp bước thời gian cố định (giống nhau trên màn 60 Hz và 120 Hz).
import { create, step, turn, freeCell, campaign, createCampaign, CAMP_LEN } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const W = 20, H = 20, CELL = 20;
const DIFF = { easy: { tps: 6.5, mult: 1, max: 11 }, normal: { tps: 9, mult: 2, max: 15 }, hard: { tps: 12.5, mult: 3, max: 20 } };
const cv = document.getElementById('cv');
const area = document.getElementById('area');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const view = Hub.fitCanvas(cv, W * CELL, H * CELL);

let mode = Hub.get('mode', 'camp');
let diff = Hub.get('diff', 'normal');
let s, score, started, acc, bonusTimer, flash, deadAt, particles;
// Chiến dịch 30 màn
let cl = Hub.get('cl', 0), camp = null, playT = 0;
const isCamp = () => mode === 'camp', campStars = () => Hub.get('cstars', {});
const lvbar = document.getElementById('lvbar'), diffsEl = document.getElementById('diffs');
function drawBar() {
  lvbar.hidden = !isCamp(); diffsEl.hidden = isCamp();
  if (!isCamp()) return;
  const k = campStars()[cl] || 0, max = Hub.get('cmax', 0);
  lvbar.innerHTML = '<button class="ib" data-l="-1" ' + (cl <= 0 ? 'disabled' : '') + ' aria-label="' + T('Màn trước', 'Previous') + '">‹</button><span><b>' + T('Màn ', 'Level ') + (cl + 1) + ' · ' + T(camp.name[0], camp.name[1]) + '</b><small>' + '★'.repeat(k) + '☆'.repeat(3 - k) + ' · ' + T('ăn ', 'eat ') + camp.target + (camp.wrap ? T(' · xuyên tường', ' · wrap') : '') + '</small></span><button class="ib" data-l="1" ' + (cl >= max ? 'disabled' : '') + ' aria-label="' + T('Màn sau', 'Next') + '">›</button>';
}
lvbar.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (!b || b.disabled || (started && s.alive)) return; cl = Math.max(0, Math.min(Hub.get('cmax', 0), cl + +b.dataset.l)); Hub.set('cl', cl); Hub.sound.play('click'); reset(); b.blur(); });
function campWin() {
  s.alive = false; Hub.music.stop(); Hub.sound.play('win');
  const k = playT <= camp.par ? 3 : playT <= camp.par * 1.6 ? 2 : 1, all = campStars();
  if (k > (all[cl] || 0)) { all[cl] = k; Hub.set('cstars', all); }
  if (cl + 1 > Hub.get('cmax', 0)) Hub.set('cmax', Math.min(CAMP_LEN - 1, cl + 1));
  const total = Object.values(all).reduce((a, b) => a + b, 0), done = cl;
  if (done + 1 >= 10) Hub.unlock('camp10'); if (done + 1 >= CAMP_LEN) Hub.unlock('camp30');
  if (cl < CAMP_LEN - 1) { cl++; Hub.set('cl', cl); }
  Hub.gameOver({ won: true, score: total, mode: 'camp', format: (v) => v + ' ★', title: T('Qua màn ', 'Level ') + (done + 1) + '!', lines: ['★'.repeat(k) + '☆'.repeat(3 - k) + ' · ' + Math.round(playT) + T(' giây (3★ ≤ ', 's (3★ ≤ ') + Math.round(camp.par) + 's)'], delay: 600 });
}

function palette() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const cb = Hub.settings.colorblind;
  return {
    bg1: dark ? '#1d2a24' : '#cfeec0', bg2: dark ? '#22312a' : '#c3e6b3', wall: dark ? '#0f1713' : '#6e8f5d',
    body: cb ? '#3a6ff7' : '#2e9e5b', body2: cb ? '#78a0ff' : '#4fc47c', head: cb ? '#1d4ed8' : '#1f7a45',
    food: cb ? '#ff8c00' : '#e8413a', gold: '#ffc93c', rock: dark ? '#6b6478' : '#7d6b5d', text: dark ? '#f4eefc' : '#24321f'
  };
}

function reset() {
  camp = isCamp() ? campaign(cl) : null;
  s = camp ? createCampaign(cl) : create({ w: W, h: H, mode });
  score = 0; playT = 0; started = false; acc = 0; bonusTimer = 0; flash = 0; deadAt = 0; particles = [];
  scoreEl.textContent = 0;
  bestEl.textContent = Hub.best(mode) || 0;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  document.querySelectorAll('[data-diff]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.diff === diff));
  scoreEl.textContent = camp ? '0/' + camp.target : 0;
  drawBar();
}

function speed() { if (camp) return Math.min(camp.tps + 5, camp.tps + s.eaten * 0.12); const d = DIFF[diff]; return Math.min(d.max, d.tps + s.eaten * 0.18); }

function update(dt) {
  if (!started || !s.alive) { if (deadAt) deadAt += dt; tickParticles(dt); return; }
  if (s.bonus) { bonusTimer -= dt; if (bonusTimer <= 0) s.bonus = null; }
  flash = Math.max(0, flash - dt);
  tickParticles(dt);
  playT += dt;
  acc += dt;
  const period = 1 / speed();
  while (acc >= period && s.alive) {
    acc -= period;
    const ev = step(s);
    if (ev.ate) {
      score += DIFF[diff].mult; Hub.sound.play('eat'); Hub.vibrate(8); burst(s.snake[0], palette().food);
      if (s.eaten % 5 === 0) { s.bonus = freeCell(s); bonusTimer = 6; }
    }
    if (ev.bonus) { score += 5 * DIFF[diff].mult; Hub.sound.play('bonus'); flash = 0.3; burst(s.snake[0], palette().gold); Hub.unlock('gold'); }
    if (ev.ate || ev.bonus) { scoreEl.textContent = camp ? s.eaten + '/' + camp.target : score; achievements(); }
    if (camp && ev.ate && s.eaten >= camp.target) { campWin(); return; }
    if (ev.died) die();
  }
}

function achievements() {
  if (s.eaten >= 10) Hub.unlock('eat10');
  if (s.snake.length >= 30) Hub.unlock('len30');
  if (score >= 100) Hub.unlock('s100');
  if (mode === 'wrap' && s.eaten >= 25) Hub.unlock('wrap25');
  if (mode === 'obstacles' && s.eaten >= 20) Hub.unlock('rock20');
  if (diff === 'hard' && s.eaten >= 15) Hub.unlock('hard15');
}

function die() {
  Hub.sound.play('boom'); Hub.vibrate([60, 40, 60]); Hub.music.stop();
  deadAt = 0.0001;
  if (camp) { Hub.gameOver({ won: false, record: false, delay: 700, title: T('Rắn bị đâm rồi!', 'Crash!'), lines: [T('Màn ', 'Level ') + (cl + 1) + ' · ' + s.eaten + '/' + camp.target + T(' mồi', ' fruits'), T('Chơi lại để thử tiếp màn này', 'Play again to retry this level')] }); return; }
  const names = { walls: T('Có tường', 'Walls'), wrap: T('Xuyên tường', 'Wrap'), obstacles: T('Vật cản', 'Rocks') };
  const dn = { easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') };
  Hub.gameOver({
    score, mode, delay: 700, title: T('Rắn bị đâm rồi!', 'Crash!'),
    lines: [names[mode] + ' · ' + dn[diff], T('Ăn được', 'Fruits eaten') + ': ' + s.eaten + ' · ' + T('Dài', 'Length') + ': ' + s.snake.length]
  });
}

function burst(p, color) {
  if (Hub.reducedMotion) return;
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 80;
    particles.push({ x: (p.x + 0.5) * CELL, y: (p.y + 0.5) * CELL, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, color });
  }
}
function tickParticles(dt) {
  for (const q of particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  particles = particles.filter((q) => q.life > 0);
}

// Nền ô cờ vẽ sẵn một lần (đỡ 400 lệnh vẽ mỗi khung hình)
let bgCache = null, bgKey = '';
function board(P) {
  const k = P.bg1 + P.bg2;
  if (bgCache && bgKey === k) return bgCache;
  bgCache = document.createElement('canvas'); bgCache.width = W * CELL * 2; bgCache.height = H * CELL * 2; bgKey = k;
  const c = bgCache.getContext('2d'); c.scale(2, 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { c.fillStyle = (x + y) % 2 ? P.bg1 : P.bg2; c.fillRect(x * CELL, y * CELL, CELL, CELL); }
  return bgCache;
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); }

function render() {
  const ctx = view.ctx, P = palette();
  ctx.drawImage(board(P), 0, 0, W * CELL, H * CELL);
  if (s.mode !== 'wrap') { ctx.strokeStyle = P.wall; ctx.lineWidth = 4; ctx.strokeRect(2, 2, W * CELL - 4, H * CELL - 4); }
  else { ctx.setLineDash([6, 6]); ctx.strokeStyle = P.wall; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W * CELL - 2, H * CELL - 2); ctx.setLineDash([]); }
  // vật cản
  ctx.fillStyle = P.rock;
  s.obstacles.forEach((k) => { const [x, y] = k.split(',').map(Number); rr(ctx, x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2, 5); });
  // mồi
  const now = performance.now() / 1000;
  if (s.food) drawFruit(ctx, s.food, P.food, 1 + Math.sin(now * 5) * 0.06);
  if (s.bonus) {
    if (bonusTimer > 1.5 || Math.floor(now * 8) % 2) drawFruit(ctx, s.bonus, P.gold, 1.1 + Math.sin(now * 8) * 0.08, true);
  }
  // thân rắn
  const n = s.snake.length;
  s.snake.forEach((p, i) => {
    if (i === 0) return;
    ctx.fillStyle = i % 2 ? P.body : P.body2;
    const shrink = Math.min(4, (i / n) * 5);
    rr(ctx, p.x * CELL + 1 + shrink / 2, p.y * CELL + 1 + shrink / 2, CELL - 2 - shrink, CELL - 2 - shrink, 6);
  });
  const h = s.snake[0];
  ctx.fillStyle = deadAt && Math.floor(deadAt * 10) % 2 ? '#e8413a' : P.head;
  rr(ctx, h.x * CELL, h.y * CELL, CELL, CELL, 7);
  // mắt
  const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s.dir];
  const ex = h.x * CELL + CELL / 2 + d[0] * 4, ey = h.y * CELL + CELL / 2 + d[1] * 4;
  const px = -d[1] * 4.5, py = d[0] * 4.5;
  ctx.fillStyle = '#fff';
  [[ex + px, ey + py], [ex - px, ey - py]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); });
  ctx.fillStyle = '#111';
  [[ex + px + d[0], ey + py + d[1]], [ex - px + d[0], ey - py + d[1]]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fill(); });
  // hạt
  for (const q of particles) { ctx.globalAlpha = Math.max(0, q.life * 2); ctx.fillStyle = q.color; ctx.fillRect(q.x - 2, q.y - 2, 4, 4); }
  ctx.globalAlpha = 1;
  if (flash) { ctx.fillStyle = `rgba(255,201,60,${flash})`; ctx.fillRect(0, 0, W * CELL, H * CELL); }
  if (!started) {
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, H * CELL / 2 - 46, W * CELL, 92);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(T('Sẵn sàng?', 'Ready?'), W * CELL / 2, H * CELL / 2 - 10);
    ctx.font = '400 14px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(Hub.isTouch ? T('Vuốt hoặc bấm nút hướng để bắt đầu', 'Swipe or tap a direction to start') : T('Bấm phím mũi tên để bắt đầu', 'Press an arrow key to start'), W * CELL / 2, H * CELL / 2 + 18);
  }
}
function drawFruit(ctx, f, color, scale, star) {
  const cx = (f.x + 0.5) * CELL, cy = (f.y + 0.5) * CELL, r = CELL * 0.38 * scale;
  ctx.fillStyle = color;
  if (star || Hub.settings.colorblind) {
    // hình ngôi sao cho quả vàng (và cho mọi quả ở chế độ mù màu, phân biệt bằng hình)
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.5 : r * 1.1; ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); }
    ctx.closePath(); ctx.fill();
    if (!star) return;
  } else { ctx.beginPath(); ctx.arc(cx, cy + 1, r, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#3c8d2f'; ctx.beginPath(); ctx.ellipse(cx + 3, cy - r + 1, 4, 2, -0.5, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(cx - r * 0.35, cy - r * 0.2, r * 0.22, 0, 7); ctx.fill();
}

function onDir(d) {
  if (!s.alive) return;
  if (!started) {
    if (d === 'left') return; // không cho quay đầu ngay lúc bắt đầu
    started = true; Hub.started(); Hub.music.start(132);
  }
  if (turn(s, d)) Hub.sound.play('click');
}

Hub.input.onDir(onDir);
Hub.input.swipe(area, 18);
Hub.input.pad({ dpad: true });
Hub.on('restart', () => { Hub.music.stop(); reset(); });
Hub.on('pause', () => Hub.music.stop());
Hub.on('resume', () => { if (started && s.alive) Hub.music.start(132); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); Hub.music.stop(); reset(); b.blur(); }; });
document.querySelectorAll('[data-diff]').forEach((b) => { b.onclick = () => { diff = b.dataset.diff; Hub.set('diff', diff); Hub.music.stop(); reset(); b.blur(); }; });
function labels() {
  if (camp) drawBar();
  const m = { camp: T('Chiến dịch', 'Campaign'), walls: T('Có tường', 'Walls'), wrap: T('Xuyên tường', 'Wrap'), obstacles: T('Vật cản', 'Rocks') };
  const d = { easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
  document.querySelectorAll('[data-diff]').forEach((b) => { b.textContent = d[b.dataset.diff]; });
}
Hub.on('settings', labels);
labels();
reset();
Hub.loop(update, render).start();
window.__sn = { get s() { return s; }, get camp() { return camp; }, win: () => campWin() };
