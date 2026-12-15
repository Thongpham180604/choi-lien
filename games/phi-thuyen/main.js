// Phi Thuyền Né Thiên Thạch – Canvas, bước thời gian cố định.
import { W, H, DIFF, hit, fallSpeed, spawnEvery, clampX } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const cv = document.getElementById('cv');
const area = document.getElementById('area');
const view = Hub.fitCanvas(cv, W, H);
let mode = Hub.get('mode', 'easy');
let ship, rocks, items, parts, stars, t, score, starCount, spawnT, itemT, slowT, alive, started, keys = { l: false, r: false }, drag = null, shake = 0;

const bg = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7 }));

function reset() {
  ship = { x: W / 2, y: H - 80, r: 16, tx: W / 2, vx: 0, shield: false, tilt: 0 };
  rocks = []; items = []; parts = []; t = 0; score = 0; starCount = 0; spawnT = 0.6; itemT = 4; slowT = 0; alive = true; started = false; shake = 0;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
}
function begin() { if (!started && alive) { started = true; Hub.started(); Hub.music.start(150); } }

function spawnRock(d) {
  const r = 12 + Math.random() * 20;
  const pts = Array.from({ length: 9 }, (_, k) => ({ a: k / 9 * Math.PI * 2, m: 0.75 + Math.random() * 0.3 }));
  rocks.push({ x: r + Math.random() * (W - 2 * r), y: -r - 10, r, vy: fallSpeed(d, t) * (0.8 + Math.random() * 0.4), vx: (Math.random() - 0.5) * 40, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 3, pts });
}
function spawnItem() {
  const roll = Math.random();
  const k = roll < 0.6 ? 'star' : roll < 0.82 ? 'shield' : 'slow';
  items.push({ k, x: 20 + Math.random() * (W - 40), y: -20, r: 14, vy: 130 });
}
function burst(x, y, color, n = 16, sp = 160) {
  if (Hub.reducedMotion) n = Math.min(n, 4);
  for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.4, color }); }
}

function readGamepad() {
  try {
    for (const g of navigator.getGamepads ? navigator.getGamepads() : []) {
      if (!g) continue;
      const ax = g.axes[0] || 0, l = g.buttons[14] && g.buttons[14].pressed, r = g.buttons[15] && g.buttons[15].pressed;
      if (Math.abs(ax) > 0.2 || l || r) { begin(); return l ? -1 : r ? 1 : ax; }
    }
  } catch (e) { /* */ }
  return 0;
}

function update(dt) {
  const d = DIFF[mode];
  for (const s of bg) { s.y += (started ? 60 : 20) * s.z * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } }
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  parts = parts.filter((p) => p.life > 0);
  shake = Math.max(0, shake - dt);
  if (!alive || !started) return;
  const slow = slowT > 0 ? 0.5 : 1;
  slowT = Math.max(0, slowT - dt);
  t += dt;
  score += dt * 10 * (mode === 'hard' ? 1.5 : mode === 'normal' ? 1.2 : 1);
  // điều khiển
  const gp = readGamepad();
  const dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) || gp;
  if (dir) { ship.tx = clampX(ship.x + dir * 420 * dt, ship.r); }
  const prev = ship.x;
  ship.x += (ship.tx - ship.x) * Math.min(1, dt * 18);
  ship.x = clampX(ship.x, ship.r);
  ship.tilt = Math.max(-0.4, Math.min(0.4, (ship.x - prev) / dt / 900));
  // sinh vật thể
  spawnT -= dt * slow;
  if (spawnT <= 0) { spawnRock(d); spawnT = spawnEvery(d, t); if (t > 30 && Math.random() < 0.3) spawnRock(d); }
  itemT -= dt;
  if (itemT <= 0) { spawnItem(); itemT = 3 + Math.random() * 4; }
  for (const r of rocks) { r.y += r.vy * dt * slow; r.x += r.vx * dt * slow; r.rot += r.vr * dt; if (r.x < r.r || r.x > W - r.r) r.vx *= -1; }
  for (const it of items) it.y += it.vy * dt;
  rocks = rocks.filter((r) => r.y < H + 50);
  items = items.filter((i) => i.y < H + 30);
  // va chạm
  for (const it of items) {
    if (!it.got && hit(ship, it, 1.1)) {
      it.got = true;
      if (it.k === 'star') { score += 25; starCount++; Hub.sound.play('eat'); burst(it.x, it.y, '#ffc93c', 10, 90); if (starCount >= 10) Hub.unlock('stars10'); }
      else if (it.k === 'shield') { ship.shield = true; Hub.sound.play('bonus'); }
      else { slowT = 5; Hub.sound.play('bonus'); }
    }
  }
  items = items.filter((i) => !i.got);
  for (const r of rocks) {
    if (!r.dead && hit(ship, r, 0.78)) {
      r.dead = true;
      burst(r.x, r.y, '#a08c7a', 14);
      if (ship.shield) { ship.shield = false; shake = 0.25; Hub.sound.play('boom'); Hub.vibrate(40); Hub.unlock('shield'); }
      else { die(); break; }
    }
  }
  rocks = rocks.filter((r) => !r.dead);
  const s = Math.floor(score);
  if (s >= 500) Hub.unlock('s500');
  if (s >= 2000) Hub.unlock('s2000');
  if (t >= 60) Hub.unlock('t60');
  if (mode === 'hard' && s >= 1000) Hub.unlock('hard1k');
}
function die() {
  alive = false; shake = 0.5;
  burst(ship.x, ship.y, '#ff7a5c', 30, 220);
  Hub.sound.play('boom'); Hub.vibrate([80, 40, 80]); Hub.music.stop();
  Hub.gameOver({ score: Math.floor(score), mode, title: T('Phi thuyền trúng thiên thạch!', 'Ship destroyed!'), lines: [T('Thời gian bay', 'Flight time') + ': ' + Math.floor(t) + 's · ⭐ ' + starCount], delay: 900 });
}

function render() {
  const ctx = view.ctx;
  ctx.save();
  if (shake && !Hub.reducedMotion) ctx.translate((Math.random() - 0.5) * 8 * shake * 4, (Math.random() - 0.5) * 8 * shake * 4);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#120c2a'); g.addColorStop(1, slowT > 0 ? '#1d3a5a' : '#2b1a46');
  ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);
  for (const s of bg) { ctx.fillStyle = `rgba(255,255,255,${0.3 + s.z * 0.6})`; ctx.fillRect(s.x, s.y, s.z * 2.2, s.z * 2.2); }
  // vật phẩm
  for (const it of items) {
    ctx.save(); ctx.translate(it.x, it.y);
    if (it.k === 'star') {
      ctx.fillStyle = '#ffc93c'; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 6 : 14; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.fill();
    } else {
      ctx.fillStyle = it.k === 'shield' ? '#2ec4b6' : '#8ab4ff';
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '800 14px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(it.k === 'shield' ? 'S' : 'T', 0, 1);
    }
    ctx.restore();
  }
  // thiên thạch
  for (const r of rocks) {
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot);
    ctx.fillStyle = '#8d7b6c'; ctx.beginPath();
    r.pts.forEach((p, i) => { const x = Math.cos(p.a) * r.r * p.m, y = Math.sin(p.a) * r.r * p.m; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e5e52'; ctx.beginPath(); ctx.arc(-r.r * 0.25, -r.r * 0.2, r.r * 0.22, 0, 7); ctx.arc(r.r * 0.3, r.r * 0.25, r.r * 0.15, 0, 7); ctx.fill();
    ctx.restore();
  }
  // phi thuyền
  if (alive) {
    ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.tilt);
    if (started) { ctx.fillStyle = Math.random() < 0.5 ? '#ffc93c' : '#ff7a5c'; ctx.beginPath(); ctx.moveTo(-7, 16); ctx.lineTo(0, 30 + Math.random() * 10); ctx.lineTo(7, 16); ctx.fill(); }
    ctx.fillStyle = '#a996e6'; ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(18, 16); ctx.lineTo(0, 9); ctx.lineTo(-18, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(7, 4); ctx.lineTo(-7, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5bc0ff'; ctx.beginPath(); ctx.arc(0, -4, 4.5, 0, 7); ctx.fill();
    if (ship.shield) { ctx.strokeStyle = 'rgba(46,196,182,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 27, 0, 7); ctx.stroke(); }
    ctx.restore();
  }
  for (const p of parts) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.color; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  ctx.globalAlpha = 1;
  ctx.restore();
  // HUD
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = '800 22px "Be Vietnam Pro",system-ui';
  ctx.fillText(String(Math.floor(score)), 14, 12);
  ctx.font = '700 13px "Be Vietnam Pro",system-ui'; ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText(T('Kỷ lục', 'Best') + ' ' + (Hub.best(mode) || 0), 14, 40);
  ctx.textAlign = 'right';
  ctx.fillText('⭐ ' + starCount + (ship.shield ? '  🛡' : '') + (slowT > 0 ? '  ⏳' + Math.ceil(slowT) : ''), W - 14, 14);
  if (!started && alive) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '800 24px "Be Vietnam Pro",system-ui';
    ctx.fillText(T('Sẵn sàng cất cánh?', 'Ready for lift-off?'), W / 2, H / 2 - 40);
    ctx.font = '400 15px "Be Vietnam Pro",system-ui';
    ctx.fillText(Hub.isTouch ? T('Chạm và kéo ngang để bay', 'Touch and drag to fly') : T('Giữ ← → để bay', 'Hold ← → to fly'), W / 2, H / 2);
  }
}

// điều khiển
const KL = ['ArrowLeft', 'KeyA'], KR = ['ArrowRight', 'KeyD'];
window.addEventListener('keydown', (e) => {
  if (KL.includes(e.code)) { keys.l = true; begin(); e.preventDefault(); }
  if (KR.includes(e.code)) { keys.r = true; begin(); e.preventDefault(); }
});
window.addEventListener('keyup', (e) => { if (KL.includes(e.code)) keys.l = false; if (KR.includes(e.code)) keys.r = false; });
window.addEventListener('blur', () => { keys.l = keys.r = false; });
area.addEventListener('pointerdown', (e) => {
  if (Hub.paused || !alive) return;
  begin();
  drag = { id: e.pointerId, fx: e.clientX, sx: ship.x };
  try { area.setPointerCapture(e.pointerId); } catch (er) { /* */ }
});
area.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const scale = W / cv.getBoundingClientRect().width;
  ship.tx = clampX(drag.sx + (e.clientX - drag.fx) * scale * 1.3, ship.r);
});
const endDrag = () => { drag = null; };
area.addEventListener('pointerup', endDrag);
area.addEventListener('pointercancel', endDrag);
Hub.on('restart', () => { Hub.music.stop(); reset(); });
Hub.on('pause', () => { keys.l = keys.r = false; drag = null; Hub.music.stop(); });
Hub.on('resume', () => { if (started && alive) Hub.music.start(150); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); Hub.music.stop(); b.blur(); reset(); }; });
function labels() {
  const m = { easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
}
Hub.on('settings', labels);
labels();
reset();
Hub.loop(update, render).start();
