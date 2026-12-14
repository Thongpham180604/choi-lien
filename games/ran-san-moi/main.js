// Rắn Săn Mồi – vẽ bằng Canvas, vòng lặp bước thời gian cố định (giống nhau trên màn 60 Hz và 120 Hz).
import { create, step, turn, freeCell } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const W = 20, H = 20, CELL = 20;
const DIFF = { easy: { tps: 6.5, mult: 1, max: 11 }, normal: { tps: 9, mult: 2, max: 15 }, hard: { tps: 12.5, mult: 3, max: 20 } };
const cv = document.getElementById('cv');
const area = document.getElementById('area');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const view = Hub.fitCanvas(cv, W * CELL, H * CELL);

let mode = Hub.get('mode', 'walls');
let diff = Hub.get('diff', 'normal');
let s, score, started, acc, bonusTimer, flash, deadAt, particles;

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
  s = create({ w: W, h: H, mode });
  score = 0; started = false; acc = 0; bonusTimer = 0; flash = 0; deadAt = 0; particles = [];
  scoreEl.textContent = 0;
  bestEl.textContent = Hub.best(mode) || 0;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  document.querySelectorAll('[data-diff]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.diff === diff));
}

function speed() { const d = DIFF[diff]; return Math.min(d.max, d.tps + s.eaten * 0.18); }

function update(dt) {
  if (!started || !s.alive) { if (deadAt) deadAt += dt; tickParticles(dt); return; }
  if (s.bonus) { bonusTimer -= dt; if (bonusTimer <= 0) s.bonus = null; }
  flash = Math.max(0, flash - dt);
  tickParticles(dt);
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
    if (ev.ate || ev.bonus) { scoreEl.textContent = score; achievements(); }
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

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); }

function render() {
  const ctx = view.ctx, P = palette();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    ctx.fillStyle = (x + y) % 2 ? P.bg1 : P.bg2;
    ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
  }
  if (mode !== 'wrap') { ctx.strokeStyle = P.wall; ctx.lineWidth = 4; ctx.strokeRect(2, 2, W * CELL - 4, H * CELL - 4); }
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
  const m = { walls: T('Có tường', 'Walls'), wrap: T('Xuyên tường', 'Wrap'), obstacles: T('Vật cản', 'Rocks') };
  const d = { easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
  document.querySelectorAll('[data-diff]').forEach((b) => { b.textContent = d[b.dataset.diff]; });
}
Hub.on('settings', labels);
labels();
reset();
Hub.loop(update, render).start();
