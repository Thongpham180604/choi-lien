// Bóng Phá Gạch – vợt, bóng, gạch nhiều lớp, gạch thép và quà rơi.
import { W, H, buildLevel, collide, paddleBounce, fixAngle, stepWalls, LEVELS } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const cv = document.getElementById('cv');
const view = Hub.fitCanvas(cv, W, H);
const PY = 520, PH = 12;
const POW = {
  W: { c: '#3fb47a', t: () => T('Vợt dài', 'Wide') }, M: { c: '#3f8fe0', t: () => T('Nhân bóng', 'Multi-ball') },
  S: { c: '#f2b134', t: () => T('Chậm lại', 'Slow') }, L: { c: '#e8536f', t: () => T('Súng laser', 'Laser') },
  F: { c: '#f07d3a', t: () => T('Bóng lửa', 'Fireball') }, '+': { c: '#e46fc4', t: () => T('Thêm mạng', 'Extra life') }
};
let BG = null;
const HPC = ['', '#b9acec', '#8cc4ef', '#a6e0c6', '#fde3a0', '#f6a6c5'];

let lvl, score, lives, bricks, balls, pad, caps, shots, parts, fx, stuck, over, started, levelClear, combo, keys = { l: false, r: false }, pointerX = null, flash = 0, lostLife = false;

function reset() {
  lvl = 0; score = 0; lives = 3; over = false; started = false;
  loadLevel();
  Hub.started();
}
function loadLevel() {
  bricks = buildLevel(lvl);
  pad = { x: W / 2 - 32, y: PY, w: 64, h: PH, tw: 64 };
  caps = []; shots = []; parts = []; fx = { wide: 0, slow: 0, laser: 0, fire: 0 }; combo = 0; levelClear = 0;
  serve();
}
function speed() { return Math.min(460, 270 + lvl * 12); }
function serve() { balls = [{ x: pad.x + pad.w / 2, y: PY - 6, r: 6, vx: 0, vy: 0 }]; stuck = true; }
function launch() {
  if (!stuck || over || levelClear) return;
  stuck = false; if (!started) { started = true; Hub.music.start(132); }
  const a = (Math.random() * 40 - 20) * Math.PI / 180, sp = speed();
  balls[0].vx = sp * Math.sin(a); balls[0].vy = -sp * Math.cos(a);
  Hub.sound.play('click');
}
function burst(x, y, c, n = 8) { if (Hub.reducedMotion) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 40 + Math.random() * 120; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5, c }); } }
function hitBrick(br, fire) {
  if (br.steel) { Hub.sound.play('open'); return false; }
  br.hp = fire ? 0 : br.hp - 1;
  if (br.hp <= 0) {
    combo++;
    score += 10 * br.max + Math.min(combo, 10) * 2;
    burst(br.x + br.w / 2, br.y + br.h / 2, HPC[Math.min(br.max, 5)]);
    Hub.sound.play('merge', Math.min(combo, 10));
    if (br.drop || Math.random() < 0.11) {
      const keysP = ['W', 'M', 'S', 'L', 'F', 'W', 'M', '+'];
      caps.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, k: keysP[Math.floor(Math.random() * (lives >= 5 ? 7 : 8))] });
    }
  } else { score += 2; Hub.sound.play('click'); }
  return true;
}
function applyPow(k) {
  Hub.sound.play('bonus'); Hub.vibrate(15);
  Hub.toast(POW[k].t(), 1200);
  if (k === 'W') { fx.wide = 12; pad.tw = 100; }
  else if (k === 'S') fx.slow = 9;
  else if (k === 'L') fx.laser = 9;
  else if (k === 'F') fx.fire = 6;
  else if (k === '+') { lives = Math.min(6, lives + 1); }
  else if (k === 'M') {
    const add = [];
    for (const b of balls.slice(0, 4)) for (const a of [-0.45, 0.45]) {
      const sp = Math.hypot(b.vx, b.vy) || speed(), ang = Math.atan2(b.vx, -b.vy) + a;
      add.push({ x: b.x, y: b.y, r: b.r, vx: sp * Math.sin(ang), vy: -Math.abs(sp * Math.cos(ang)) });
    }
    if (stuck) launch();
    balls.push(...add);
  }
}
function update(dt) {
  if (over) return;
  // vợt
  const ps = 480;
  if (keys.l) pad.x -= ps * dt; if (keys.r) pad.x += ps * dt;
  if (pointerX != null) pad.x += (pointerX - pad.w / 2 - pad.x) * Math.min(1, dt * 25);
  for (const k of Object.keys(fx)) fx[k] = Math.max(0, fx[k] - dt);
  if (!fx.wide) pad.tw = 64;
  const ow = pad.w; pad.w += (pad.tw - pad.w) * Math.min(1, dt * 10); pad.x -= (pad.w - ow) / 2;
  pad.x = Math.max(0, Math.min(W - pad.w, pad.x));
  if (stuck) { balls[0].x = pad.x + pad.w / 2; balls[0].y = PY - balls[0].r; }
  if (levelClear) { levelClear -= dt; if (levelClear <= 0) { lvl++; loadLevel(); Hub.toast(T('Màn ', 'Level ') + (lvl + 1)); } return; }
  // bóng (chia bước nhỏ để không xuyên gạch)
  const sl = fx.slow ? 0.65 : 1;
  for (const b of balls) {
    if (stuck) break;
    const sp = Math.hypot(b.vx, b.vy) * sl * dt, n = Math.max(1, Math.ceil(sp / 3));
    for (let s = 0; s < n; s++) {
      if (stepWalls(b, dt * sl / n) === 'lost') { b.dead = true; break; }
      if (b.vy > 0 && collide(b, pad, false) && b.y < PY + 6) { paddleBounce(b, pad); combo = 0; Hub.sound.play('move'); }
      for (const br of bricks) {
        if (br.hp <= 0) continue;
        if (fx.fire && !br.steel) { if (collide(b, br, false)) hitBrick(br, true); continue; }
        if (collide(b, br)) { hitBrick(br, false); fixAngle(b); break; }
      }
    }
  }
  balls = balls.filter((b) => !b.dead);
  bricks = bricks.filter((br) => br.hp > 0);
  if (!balls.length) {
    lives--; Hub.sound.play('lose'); Hub.vibrate([60, 30, 60]); flash = 0.4; lostLife = true;
    fx = { wide: 0, slow: 0, laser: 0, fire: 0 }; caps = [];
    if (lives <= 0) return gameOver();
    serve();
  }
  // quà
  for (const c of caps) { c.y += 130 * dt; if (c.y > PY - 8 && c.y < PY + PH + 8 && c.x > pad.x - 8 && c.x < pad.x + pad.w + 8) { c.got = true; applyPow(c.k); } }
  caps = caps.filter((c) => !c.got && c.y < H + 20);
  // laser
  for (const s of shots) {
    s.y -= 520 * dt;
    for (const br of bricks) if (br.hp > 0 && s.x > br.x && s.x < br.x + br.w && s.y < br.y + br.h && s.y > br.y) { s.dead = true; hitBrick(br, false); break; }
  }
  shots = shots.filter((s) => !s.dead && s.y > 30);
  bricks = bricks.filter((br) => br.hp > 0);
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt; }
  parts = parts.filter((p) => p.life > 0);
  if (flash > 0) flash -= dt;
  if (!bricks.some((b) => !b.steel)) {
    levelClear = 1.4; score += 100 + lives * 20; Hub.sound.play('win');
    if (lvl + 1 >= 3) Hub.unlock('lv3'); if (lvl + 1 >= 6) Hub.unlock('lv6'); if (lvl + 1 >= LEVELS.length) Hub.unlock('all');
    if (!lostLife) Hub.unlock('clean');
    lostLife = false;
  }
  if (score >= 5000) Hub.unlock('s5000');
}
function fire() {
  if (stuck) return launch();
  if (fx.laser && shots.length < 6) { shots.push({ x: pad.x + 6, y: PY }, { x: pad.x + pad.w - 6, y: PY }); Hub.sound.play('open'); }
}
function gameOver() {
  over = true; Hub.music.stop();
  Hub.gameOver({ score, title: T('Hết bóng rồi!', 'Out of balls!'), lines: [T('Tới màn', 'Reached level') + ' ' + (lvl + 1)] });
}
function render() {
  const ctx = view.ctx;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  if (!BG || BG.dark !== dark) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, dark ? '#1b1730' : '#2b2546'); g.addColorStop(1, dark ? '#2a2350' : '#463b78'); const v = ctx.createRadialGradient(W / 2, H * 0.35, 20, W / 2, H * 0.35, H * 0.7); v.addColorStop(0, 'rgba(140,120,230,.18)'); v.addColorStop(1, 'rgba(0,0,0,0)'); BG = { dark, g, v }; }
  ctx.fillStyle = BG.g; ctx.fillRect(0, 0, W, H); ctx.fillStyle = BG.v; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,.04)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 0; x <= W; x += 24) { ctx.moveTo(x, 30); ctx.lineTo(x, H); } for (let y = 30; y <= H; y += 24) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
  if (flash > 0) { ctx.fillStyle = 'rgba(232,83,111,' + flash * 0.6 + ')'; ctx.fillRect(0, 0, W, H); }
  // HUD
  ctx.fillStyle = '#f3effc'; ctx.font = '800 15px "Be Vietnam Pro",sans-serif'; ctx.textBaseline = 'middle';
  ctx.textAlign = 'left'; ctx.fillText(T('Điểm ', 'Score ') + score, 10, 16);
  ctx.textAlign = 'center'; ctx.fillText(T('Màn ', 'Lv ') + (lvl + 1), W / 2, 16);
  ctx.textAlign = 'right'; ctx.fillText('❤'.repeat(Math.max(0, lives)), W - 10, 16);
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, 29, W, 1);
  // gạch
  for (const br of bricks) {
    if (br.steel) { ctx.fillStyle = '#8d88a8'; rr(ctx, br.x, br.y, br.w, br.h, 4); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(br.x + 3, br.y + 3, br.w - 6, 2); continue; }
    ctx.fillStyle = 'rgba(15,10,35,.35)'; rr(ctx, br.x + 1, br.y + 2.5, br.w, br.h, 4); ctx.fill();
    ctx.fillStyle = br.drop ? '#fff3c4' : HPC[Math.min(br.hp, 5)];
    rr(ctx, br.x, br.y, br.w, br.h, 4); ctx.fill();
    ctx.fillStyle = 'rgba(40,30,80,.18)'; ctx.fillRect(br.x + 2, br.y + br.h - 4, br.w - 4, 3);
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(br.x + 3, br.y + 2, br.w - 6, 3);
    if (br.drop) { ctx.fillStyle = '#c98a00'; ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', br.x + br.w / 2, br.y + br.h / 2 + 1); }
    else if (br.max > 1 && br.hp < br.max) { ctx.strokeStyle = 'rgba(53,45,92,.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(br.x + 8, br.y + 2); ctx.lineTo(br.x + 14, br.y + 9); ctx.lineTo(br.x + 11, br.y + 13); ctx.stroke(); }
  }
  // quà
  for (const c of caps) { ctx.fillStyle = POW[c.k].c; rr(ctx, c.x - 13, c.y - 7, 26, 14, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '800 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(c.k, c.x, c.y + 1); }
  ctx.fillStyle = '#ff7a93'; for (const s of shots) ctx.fillRect(s.x - 1.5, s.y - 8, 3, 10);
  // vợt
  ctx.fillStyle = 'rgba(180,165,240,.22)'; ctx.beginPath(); ctx.ellipse(pad.x + pad.w / 2, pad.y + pad.h / 2, pad.w * 0.62, pad.h * 1.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = fx.laser ? '#ff9bb5' : '#fff'; rr(ctx, pad.x, pad.y, pad.w, pad.h, 6); ctx.fill();
  ctx.fillStyle = '#b3a5f0'; rr(ctx, pad.x + 4, pad.y + 3, pad.w - 8, 4, 2); ctx.fill();
  // bóng
  for (const b of balls) {
    if (b.tr) { for (let i = 0; i < b.tr.length; i += 2) { ctx.globalAlpha = 0.08 + 0.3 * i / b.tr.length; ctx.fillStyle = fx.fire ? '#ff7a2f' : '#fde3a0'; ctx.beginPath(); ctx.arc(b.tr[i], b.tr[i + 1], b.r * (0.4 + 0.6 * i / b.tr.length), 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
    if (!stuck && !Hub.paused) { if (!b.tr) b.tr = []; b.tr.push(b.x, b.y); if (b.tr.length > 16) b.tr.splice(0, 2); }
    ctx.fillStyle = fx.fire ? '#ffb347' : '#fde3a0';
    if (fx.fire) { ctx.shadowColor = '#ff7a2f'; ctx.shadowBlur = 12; }
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.35, 0, 7); ctx.fill();
  }
  for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life * 2); ctx.fillStyle = p.c; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  ctx.globalAlpha = 1;
  if (stuck && !over) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '700 14px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(Hub.isTouch ? T('Chạm để phóng bóng', 'Tap to launch') : T('Bấm Space / chuột để phóng bóng', 'Space / click to launch'), W / 2, 440); }
  if (levelClear > 0) { ctx.fillStyle = '#fde3a0'; ctx.font = '800 28px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(T('Qua màn!', 'Level clear!'), W / 2, H / 2); }
  // thanh thời gian quà
  let y = H - 10; for (const [k, key] of [['wide', 'W'], ['slow', 'S'], ['laser', 'L'], ['fire', 'F']]) if (fx[k]) { ctx.fillStyle = POW[key].c; ctx.fillRect(10, y, fx[k] * 12, 4); y -= 7; }
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// Điều khiển
window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keys.l = true; pointerX = null; }
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') { keys.r = true; pointerX = null; }
  else if (e.code === 'ArrowUp') { e.preventDefault(); if (!Hub.paused) fire(); }
});
window.addEventListener('keyup', (e) => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = false; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = false; });
function toX(e) { const b = cv.getBoundingClientRect(); return (e.clientX - b.left) / b.width * W; }
const area = document.getElementById('area');
area.addEventListener('pointerdown', (e) => { if (Hub.paused || over) return; pointerX = toX(e); if (e.pointerType !== 'mouse' || stuck || fx.laser) fire(); });
area.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) pointerX = toX(e); });
Hub.input.onAction((a) => { if (a === 'a' || a === 'action') fire(); });
Hub.on('restart', () => { Hub.music.stop(); reset(); });
Hub.on('pause', () => { keys.l = keys.r = false; Hub.music.stop(); });
Hub.on('resume', () => { if (started && !over) Hub.music.start(132); });
reset();
Hub.loop(update, render, 120).start();
