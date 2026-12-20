// Phi Thuyền Né Thiên Thạch – Canvas, bước thời gian cố định.
import { W, H, DIFF, hit, fallSpeed, spawnEvery, clampX } from './logic.js';
import { fit16 } from './fit16.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const cv = document.getElementById('cv');
const area = document.getElementById('area');
const view = fit16(cv, W, H, { top: document.querySelector('.top') });
let mode = Hub.get('mode', 'easy');
// Xưởng nâng cấp: sao nhặt được tích vào kho để nâng cấp phi thuyền (lưu lâu dài)
const UPG = [
  { id: 'shield', vi: 'Khiên', en: 'Shield', d: ['Bắt đầu có khiên', 'Start with a shield', 'Khiên tự hồi sau 45 giây', 'Shield regenerates every 45s', 'Khiên tự hồi sau 30 giây', 'Shield regenerates every 30s'] },
  { id: 'magnet', vi: 'Nam châm', en: 'Magnet', d: ['Hút sao ở gần', 'Pulls nearby stars'] },
  { id: 'slow', vi: 'Đồng hồ chậm', en: 'Slow-mo', d: ['Thời gian chậm kéo dài hơn', 'Longer slow-motion'] },
  { id: 'engine', vi: 'Động cơ', en: 'Engine', d: ['Bay ngang nhanh hơn', 'Faster strafing'] }
];
const MAXL = { shield: 3, magnet: 4, slow: 4, engine: 4 }, COST = [15, 40, 90, 160];
const bank = { get n() { return Hub.get('bank', 0); }, add(k) { Hub.set('bank', this.n + k); } };
const lvOf = (id) => Hub.get('u_' + id, 0);
const SECTORS = [['Vành đai đá', 'Rock belt'], ['Mưa sao chổi', 'Comet shower'], ['Tinh vân tím', 'Violet nebula'], ['Bức tường đá', 'Rock walls'], ['Vùng sâu thẳm', 'The deep']];
const SECTOR_T = 30;
let sector = 0, regenT = 0, wallT = 8;
let ship, rocks, items, parts, stars, t, score, starCount, spawnT, itemT, slowT, alive, started, keys = { l: false, r: false }, drag = null, shake = 0;

// Nền mỗi khu vực vẽ sẵn một lần ở đúng độ phân giải (tinh vân, bụi sao) – mỗi khung hình chỉ cần drawImage
const SKS = [['#120c2a', '#2b1a46', 'rgba(123,104,200,.35)', 'rgba(90,216,208,.12)'], ['#0c1430', '#1d2f5a', 'rgba(74,143,224,.35)', 'rgba(140,220,255,.16)'], ['#1e0c32', '#4a1d5e', 'rgba(200,90,220,.38)', 'rgba(246,166,197,.2)'], ['#1a1010', '#40202a', 'rgba(232,110,60,.3)', 'rgba(242,193,78,.12)'], ['#05040f', '#151030', 'rgba(90,70,180,.25)', 'rgba(232,83,111,.1)']];
const bgCache = {}; let bgScale = 0;
function sky(ctx, k) { const sc = Math.min(3, Math.max(1, ctx.getTransform().a)); if (sc !== bgScale) { bgScale = sc; for (const q in bgCache) delete bgCache[q]; }
  let c = bgCache[k]; if (!c) { c = document.createElement('canvas'); c.width = Math.ceil((W + 20) * sc); c.height = Math.ceil((H + 20) * sc); const x = c.getContext('2d'); x.scale(sc, sc); x.translate(10, 10); const S = SKS[k];
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, S[0]); g.addColorStop(1, S[1]); x.fillStyle = g; x.fillRect(-10, -10, W + 20, H + 20);
    for (const [cx, cy, r, col] of [[W * 0.2, H * 0.25, 240, S[2]], [W * 0.85, H * 0.7, 260, S[3]], [W * 0.6, H * 0.15, 140, S[3]]]) { const n = x.createRadialGradient(cx, cy, 0, cx, cy, r); n.addColorStop(0, col); n.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = n; x.fillRect(-10, -10, W + 20, H + 20); }
    for (let i = 0; i < 300; i++) { x.fillStyle = 'rgba(255,255,255,' + (0.08 + ((i * 37) % 10) / 40).toFixed(2) + ')'; x.fillRect((i * 7919) % W, (i * 104729) % H, 1, 1); }
    bgCache[k] = c; }
  ctx.drawImage(c, -10, -10, W + 20, H + 20); }
const bg = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7 }));

function reset() {
  ship = { x: W / 2, y: H - 80, r: 16, tx: W / 2, vx: 0, shield: false, tilt: 0 };
  rocks = []; items = []; parts = []; t = 0; score = 0; starCount = 0; spawnT = 0.6; itemT = 4; slowT = 0; alive = true; started = false; shake = 0;
  sector = 0; regenT = 0; wallT = 8; ship.shield = lvOf('shield') >= 1;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
}
function begin() { if (!started && alive) { started = true; Hub.started(); Hub.music.start(150); } }

function spawnRock(d) {
  const r = 12 + Math.random() * 20;
  const pts = Array.from({ length: 9 }, (_, k) => ({ a: k / 9 * Math.PI * 2, m: 0.75 + Math.random() * 0.3 }));
  rocks.push({ x: r + Math.random() * (W - 2 * r), y: -r - 10, r, vy: fallSpeed(d, t) * (0.8 + Math.random() * 0.4), vx: (Math.random() - 0.5) * 40, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 3, pts });
}
function spawnComet(d) {
  const fromL = Math.random() < 0.5, r = 9;
  rocks.push({ x: fromL ? -10 : W + 10, y: 40 + Math.random() * 160, r, vy: fallSpeed(d, t) * 1.25, vx: (fromL ? 1 : -1) * (120 + Math.random() * 80), rot: 0, vr: 0, pts: [], comet: true });
}
function spawnWall(d) {
  // một hàng đá chừa một khe để lách qua
  const gap = 90 - Math.min(20, sector * 3), gx = 30 + Math.random() * (W - 60 - gap);
  for (let x = 14; x < W; x += 30) {
    if (x > gx - 10 && x < gx + gap + 10) continue;
    const r = 14, pts = Array.from({ length: 8 }, (_, k) => ({ a: k / 8 * Math.PI * 2, m: 0.8 + Math.random() * 0.25 }));
    rocks.push({ x, y: -20, r, vy: fallSpeed(d, t) * 0.75, vx: 0, rot: Math.random() * 6, vr: 1, pts });
  }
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
  if (dir) { ship.tx = clampX(ship.x + dir * 420 * (1 + 0.09 * lvOf('engine')) * dt, ship.r); }
  const prev = ship.x;
  ship.x += (ship.tx - ship.x) * Math.min(1, dt * 18);
  ship.x = clampX(ship.x, ship.r);
  ship.tilt = Math.max(-0.4, Math.min(0.4, (ship.x - prev) / dt / 900));
  // sinh vật thể
  spawnT -= dt * slow;
  if (spawnT <= 0) { spawnRock(d); spawnT = spawnEvery(d, t); if (t > 30 && Math.random() < 0.3) spawnRock(d); }
  const sec = Math.floor(t / SECTOR_T);
  if (sec > sector) { sector = sec; Hub.toast('🛰 ' + T('Khu vực ', 'Sector ') + (sector + 1) + ': ' + T(...SECTORS[Math.min(sector, SECTORS.length - 1)])); Hub.sound.play('bonus'); score += 100; if (sector >= 3) Hub.unlock('sector4'); }
  if (sector >= 1 && Math.random() < dt * (0.25 + sector * 0.08)) spawnComet(d);
  if (sector >= 3) { wallT -= dt * slow; if (wallT <= 0) { spawnWall(d); wallT = Math.max(5, 9 - sector); } }
  const sl = lvOf('shield');
  if (sl >= 2 && !ship.shield) { regenT += dt; if (regenT >= (sl >= 3 ? 30 : 45)) { regenT = 0; ship.shield = true; Hub.sound.play('bonus'); } }
  const mag = [0, 50, 80, 110, 140][lvOf('magnet')];
  if (mag) for (const it of items) if (it.k === 'star') { const dx = ship.x - it.x, dy = ship.y - it.y, dd = Math.hypot(dx, dy); if (dd < mag && dd > 1) { it.x += dx / dd * 260 * dt; it.y += dy / dd * 260 * dt; } }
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
      else { slowT = 5 + 1.5 * lvOf('slow'); Hub.sound.play('bonus'); }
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
  bank.add(starCount);
  Hub.gameOver({ score: Math.floor(score), mode, title: T('Phi thuyền trúng thiên thạch!', 'Ship destroyed!'), lines: [T('Thời gian bay', 'Flight time') + ': ' + Math.floor(t) + 's · ' + T('khu vực ', 'sector ') + (sector + 1), '+' + starCount + T(' sao vào kho · tổng ', ' stars banked · total ') + bank.n + T(' (mở Xưởng để nâng cấp)', ' (open the Hangar to upgrade)')], delay: 900 });
}

function render() {
  const ctx = view.ctx;
  ctx.save();
  if (shake && !Hub.reducedMotion) ctx.translate((Math.random() - 0.5) * 8 * shake * 4, (Math.random() - 0.5) * 8 * shake * 4);
  sky(ctx, Math.min(sector, 4)); if (slowT > 0) { ctx.fillStyle = 'rgba(60,140,220,.18)'; ctx.fillRect(-10, -10, W + 20, H + 20); }
  for (const s of bg) { ctx.fillStyle = `rgba(255,255,255,${0.3 + s.z * 0.6})`; ctx.fillRect(s.x, s.y, s.z * 2.2, s.z * 2.2); }
  // vật phẩm
  for (const it of items) {
    ctx.save(); ctx.translate(it.x, it.y);
    if (it.k === 'star') {
      const tw = 1 + Math.sin(performance.now() / 160 + it.x) * 0.1; ctx.fillStyle = 'rgba(255,201,60,.22)'; ctx.beginPath(); ctx.arc(0, 0, 20 * tw, 0, 7); ctx.fill(); ctx.rotate(Math.sin(performance.now() / 400 + it.y) * 0.3); ctx.scale(tw, tw);
      ctx.fillStyle = '#ffc93c'; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 6 : 14; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#e09a12'; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(-3, -4, 2.2, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = it.k === 'shield' ? '#2ec4b6' : '#8ab4ff';
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 15 + Math.sin(performance.now() / 150) * 2, 0, 7); ctx.stroke();
      if (it.k === 'shield') shieldIcon(ctx, 0, 0, 8, '#fff'); else glassIcon(ctx, 0, 0, 8, '#fff');
    }
    ctx.restore();
  }
  // thiên thạch
  for (const r of rocks) {
    if (r.comet) {
      const a = Math.atan2(r.vy, r.vx), gl = ctx.createLinearGradient(r.x, r.y, r.x - Math.cos(a) * 60, r.y - Math.sin(a) * 60);
      gl.addColorStop(0, 'rgba(140,220,255,.9)'); gl.addColorStop(1, 'rgba(140,220,255,0)');
      ctx.strokeStyle = gl; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - Math.cos(a) * 60, r.y - Math.sin(a) * 60); ctx.stroke();
      ctx.fillStyle = '#e6f7ff'; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.fill(); continue;
    }
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot);
    ctx.beginPath();
    r.pts.forEach((p, i) => { const x = Math.cos(p.a) * r.r * p.m, y = Math.sin(p.a) * r.r * p.m; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.closePath(); ctx.fillStyle = '#8d7b6c'; ctx.fill(); ctx.rotate(-r.rot);
    const lg = ctx.createRadialGradient(-r.r * 0.45, -r.r * 0.5, r.r * 0.1, 0, 0, r.r * 1.15); lg.addColorStop(0, 'rgba(255,230,200,.35)'); lg.addColorStop(0.55, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(10,5,20,.45)'); ctx.fillStyle = lg; ctx.fill(); ctx.rotate(r.rot);
    ctx.strokeStyle = 'rgba(255,240,220,.18)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#6e5e52'; ctx.beginPath(); ctx.arc(-r.r * 0.25, -r.r * 0.2, r.r * 0.22, 0, 7); ctx.arc(r.r * 0.3, r.r * 0.25, r.r * 0.15, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(-r.r * 0.29, -r.r * 0.25, r.r * 0.12, 0, 7); ctx.fill();
    ctx.restore();
  }
  // phi thuyền
  if (alive) {
    ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.tilt);
    if (started) { const fl = 30 + Math.random() * 10, fg = ctx.createLinearGradient(0, 14, 0, fl); fg.addColorStop(0, '#fff6c8'); fg.addColorStop(0.35, '#ffc93c'); fg.addColorStop(1, 'rgba(255,122,92,0)'); ctx.fillStyle = 'rgba(255,170,80,.25)'; ctx.beginPath(); ctx.ellipse(0, 22, 12, 16, 0, 0, 7); ctx.fill(); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-7, 14); ctx.quadraticCurveTo(0, fl + 6, 7, 14); ctx.fill(); }
    { const hg = ctx.createLinearGradient(-18, 0, 18, 0); hg.addColorStop(0, '#7a64c8'); hg.addColorStop(0.5, '#c9bbf7'); hg.addColorStop(1, '#7a64c8'); ctx.fillStyle = hg; } ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(18, 16); ctx.lineTo(0, 9); ctx.lineTo(-18, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(7, 4); ctx.lineTo(-7, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5bc0ff'; ctx.beginPath(); ctx.arc(0, -4, 4.5, 0, 7); ctx.fill();
    if (ship.shield) { const sg = ctx.createRadialGradient(0, 0, 18, 0, 0, 30); sg.addColorStop(0, 'rgba(46,196,182,0)'); sg.addColorStop(1, 'rgba(46,196,182,.35)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(160,255,240,' + (0.65 + 0.25 * Math.sin(performance.now() / 120)).toFixed(2) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 27, 0, 7); ctx.stroke(); }
    ctx.restore();
  }
  for (const p of parts) { const a = Math.min(1, p.life * 2); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, 1 + 2.3 * a, 0, 6.2832); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.restore();
  // HUD
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = '800 22px "Be Vietnam Pro",system-ui';
  ctx.fillText(String(Math.floor(score)), 14, 12);
  ctx.font = '700 13px "Be Vietnam Pro",system-ui'; ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText(T('Kỷ lục', 'Best') + ' ' + (Hub.best(mode) || 0), 14, 40);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffc93c';
  ctx.fillText(String(starCount), W - 14, 14); starIcon(ctx, W - 30 - ctx.measureText(String(starCount)).width, 21, 8);
  let hx = W - 24;
  if (ship.shield) { shieldIcon(ctx, hx, 46, 8, '#2ec4b6'); hx -= 24; }
  if (slowT > 0) { glassIcon(ctx, hx, 46, 8, '#8ab4ff'); ctx.fillStyle = '#8ab4ff'; ctx.fillText(String(Math.ceil(slowT)), hx - 12, 39); }
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '700 11px "Be Vietnam Pro",system-ui'; ctx.fillText(T('Khu vực ', 'Sector ') + (sector + 1), 14, 58);
  if (!started && alive) {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; ctx.fillStyle = 'rgba(28,22,58,.9)'; ctx.beginPath(); ctx.roundRect(22, H / 2 - 62, W - 44, 124, 22); ctx.fill(); ctx.restore(); ctx.strokeStyle = 'rgba(169,150,230,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(22.75, H / 2 - 61.25, W - 45.5, 122.5, 21); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '800 24px "Be Vietnam Pro",system-ui';
    ctx.fillText(T('Sẵn sàng cất cánh?', 'Ready for lift-off?'), W / 2, H / 2 - 40);
    ctx.font = '400 15px "Be Vietnam Pro",system-ui';
    ctx.fillText(Hub.isTouch ? T('Chạm và kéo ngang để bay', 'Touch and drag to fly') : T('Giữ ← → để bay', 'Hold ← → to fly'), W / 2, H / 2);
    ctx.font = '700 13px "Be Vietnam Pro",system-ui'; ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.fillText(T('Mỗi 30 giây sang khu vực mới, nguy hiểm hơn', 'A new, deadlier sector every 30 seconds'), W / 2, H / 2 + 28);
  }
}
function starIcon(ctx, x, y, r) { ctx.fillStyle = '#ffc93c'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.fill(); }
function shieldIcon(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * 0.6, y - r * 0.6, x + r, y - r * 0.7); ctx.quadraticCurveTo(x + r, y + r * 0.5, x, y + r * 1.1); ctx.quadraticCurveTo(x - r, y + r * 0.5, x - r, y - r * 0.7); ctx.quadraticCurveTo(x - r * 0.6, y - r * 0.6, x, y - r); ctx.fill(); }
function glassIcon(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - r * 0.75, y - r); ctx.lineTo(x + r * 0.75, y - r); ctx.lineTo(x + r * 0.1, y); ctx.lineTo(x + r * 0.75, y + r); ctx.lineTo(x - r * 0.75, y + r); ctx.lineTo(x - r * 0.1, y); ctx.closePath(); ctx.fill(); }
// ---------- Xưởng nâng cấp ----------
const hangar = document.getElementById('hangar');
function openHangar() {
  if (started && alive) return;
  hangar.innerHTML = '<div class="sbox" role="dialog" aria-label="' + T('Xưởng', 'Hangar') + '"><h3>' + T('Xưởng phi thuyền', 'Ship hangar') + ' <span class="sc">★ ' + bank.n + '</span></h3>' +
    UPG.map((u) => { const l = lvOf(u.id), max = MAXL[u.id], cost = COST[l]; const d = u.id === 'shield' ? T(u.d[Math.min(l, 2) * 2] || u.d[4], u.d[Math.min(l, 2) * 2 + 1] || u.d[5]) : T(u.d[0], u.d[1]);
      return '<div class="up"><div><b>' + T(u.vi, u.en) + '</b><small>' + d + '</small><span class="pips">' + '<i class="on"></i>'.repeat(l) + '<i></i>'.repeat(max - l) + '</span></div>' + (l >= max ? '<em>' + T('Tối đa', 'Max') + '</em>' : '<button data-u="' + u.id + '" ' + (bank.n < cost ? 'disabled' : '') + '>★ ' + cost + '</button>') + '</div>'; }).join('') +
    '<p>' + T('Sao nhặt được trong mỗi chuyến bay được cất vào kho.', 'Stars you collect on each flight go into the bank.') + '</p><button class="close" data-x>' + T('Xong', 'Done') + '</button></div>';
  hangar.hidden = false;
}
hangar.onclick = (e) => {
  if (e.target === hangar || e.target.closest('[data-x]')) { hangar.hidden = true; return; }
  const b = e.target.closest('[data-u]'); if (!b || b.disabled) return;
  const id = b.dataset.u, l = lvOf(id), cost = COST[l];
  if (bank.n < cost || l >= MAXL[id]) return;
  bank.add(-cost); Hub.set('u_' + id, l + 1); Hub.sound.play('bonus'); Hub.unlock('upgrade');
  if (UPG.every((u) => lvOf(u.id) >= MAXL[u.id])) Hub.unlock('maxed');
  if (id === 'shield' && !started) ship.shield = true;
  openHangar();
};
document.getElementById('hbtn').onclick = openHangar;

// điều khiển
const KL = ['ArrowLeft', 'KeyA'], KR = ['ArrowRight', 'KeyD'];
window.addEventListener('keydown', (e) => {
  if (!hangar.hidden) { if (e.code === 'Escape') hangar.hidden = true; return; }
  if (KL.includes(e.code)) { keys.l = true; begin(); e.preventDefault(); }
  if (KR.includes(e.code)) { keys.r = true; begin(); e.preventDefault(); }
});
window.addEventListener('keyup', (e) => { if (KL.includes(e.code)) keys.l = false; if (KR.includes(e.code)) keys.r = false; });
window.addEventListener('blur', () => { keys.l = keys.r = false; });
area.addEventListener('pointerdown', (e) => {
  if (Hub.paused || !alive || !hangar.hidden) return;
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
  document.getElementById('hbtn').textContent = T('Xưởng', 'Hangar');
}
Hub.on('settings', labels);
labels();
reset();
Hub.loop(update, render).start();
window.__pt = { get alive() { return alive; }, get sector() { return sector; }, set time(v) { t = v; }, begin, set god(v) { ship.shield = v; } };
