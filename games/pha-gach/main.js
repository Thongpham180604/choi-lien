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
let BG = null, shake = 0, rings = [], SPR = null, sprK = 0, tAll = 0;
const HPC = ['', '#b9acec', '#8cc4ef', '#a6e0c6', '#fde3a0', '#f6a6c5'];

// [w21] độ khó + áp lực trong màn: bóng nhanh dần theo số lần chạm vợt; Khó: vợt ngắn lại khi bóng chạm trần, gạch tụt xuống dần
const DIFF = { easy: { sp: 0.85, lives: 5, pw: 80, drop: 0.16, ramp: 0, shrink: false, sink: 0 }, normal: { sp: 1, lives: 3, pw: 64, drop: 0.11, ramp: 0.03, shrink: false, sink: 0 }, hard: { sp: 1.15, lives: 3, pw: 56, drop: 0.07, ramp: 0.045, shrink: true, sink: 16 } };
let diff = Hub.get('diff', 'normal'); if (!DIFF[diff]) diff = 'normal';
const D = () => DIFF[diff];
let hits = 0, boost = 1, shrunk = false, sinkT = 0;
const diffEl = document.createElement('div'); diffEl.className = 'diff'; document.querySelector('.app').appendChild(diffEl);
function drawDiff() {
  const L = { easy: T('Dễ · 5❤', 'Easy · 5❤'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') };
  diffEl.innerHTML = Object.keys(DIFF).map((d) => '<button data-d="' + d + '" aria-pressed="' + (d === diff) + '">' + L[d] + '</button>').join('');
  diffEl.hidden = !(stuck && !started && lvl === 0 && !over);
}
diffEl.addEventListener('pointerdown', (e) => e.stopPropagation());
diffEl.onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b || started) return; diff = b.dataset.d; Hub.set('diff', diff); Hub.sound.play('click'); reset(); b.blur(); };
const baseW = () => (shrunk ? Math.round(D().pw * 0.72) : D().pw);
let lvl, score, lives, bricks, balls, pad, caps, shots, parts, fx, stuck, over, started, levelClear, combo, keys = { l: false, r: false }, pointerX = null, flash = 0, lostLife = false;

function reset() {
  lvl = 0; score = 0; lives = D().lives; over = false; started = false;
  loadLevel();
  Hub.started(); drawDiff();
}
function loadLevel() {
  bricks = buildLevel(lvl);
  shrunk = false; sinkT = 0;
  pad = { x: W / 2 - baseW() / 2, y: PY, w: baseW(), h: PH, tw: baseW() };
  caps = []; shots = []; parts = []; fx = { wide: 0, slow: 0, laser: 0, fire: 0 }; combo = 0; levelClear = 0;
  serve();
}
function speed() { return Math.min(460, 270 + lvl * 12) * D().sp; }
function serve() { hits = 0; boost = 1; balls = [{ x: pad.x + pad.w / 2, y: PY - 6, r: 6, vx: 0, vy: 0 }]; stuck = true; }
function launch() {
  if (!stuck || over || levelClear) return;
  stuck = false; if (!started) { started = true; diffEl.hidden = true; Hub.music.start(132); }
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
    burst(br.x + br.w / 2, br.y + br.h / 2, HPC[Math.min(br.max, 5)], 12); rings.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, t: 0, c: HPC[Math.min(br.max, 5)] }); shake = Math.min(4, shake + 1.2);
    Hub.sound.play('merge', Math.min(combo, 10));
    if (br.drop || Math.random() < D().drop) {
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
  tAll += dt; shake = Math.max(0, shake - dt * 18);
  if (over) return;
  // vợt
  const ps = 480;
  if (keys.l) pad.x -= ps * dt; if (keys.r) pad.x += ps * dt;
  if (pointerX != null) pad.x += (pointerX - pad.w / 2 - pad.x) * Math.min(1, dt * 25);
  for (const k of Object.keys(fx)) fx[k] = Math.max(0, fx[k] - dt);
  if (!fx.wide) pad.tw = baseW();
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
      const vy0 = b.vy;
      if (stepWalls(b, dt * sl / n) === 'lost') { b.dead = true; break; }
      if (vy0 < 0 && b.vy > 0 && D().shrink && !shrunk) { shrunk = true; pad.tw = fx.wide ? pad.tw : baseW(); Hub.toast(T('Bóng chạm trần – vợt ngắn lại!', 'Ceiling hit – paddle shrinks!'), 1300); }
      if (b.vy > 0 && collide(b, pad, false) && b.y < PY + 6) {
        paddleBounce(b, pad); combo = 0; Hub.sound.play('move'); hits++;
        if (D().ramp && hits % 8 === 0 && boost < 1.45) { const k = 1 + D().ramp; boost *= k; for (const o of balls) { o.vx *= k; o.vy *= k; } }
      }
      for (const br of bricks) {
        if (br.hp <= 0) continue;
        if (fx.fire && !br.steel) { if (collide(b, br, false)) hitBrick(br, true); continue; }
        if (collide(b, br)) { hitBrick(br, false); fixAngle(b); break; }
      }
    }
  }
  balls = balls.filter((b) => !b.dead);
  // Khó: từ màn 2 gạch tụt xuống mỗi 16 giây; chạm vạch vợt là thua
  if (D().sink && lvl >= 1 && !stuck) { sinkT += dt; if (sinkT >= D().sink) { sinkT = 0; for (const br of bricks) br.y += 10; Hub.sound.tone(180, 0.15, 'triangle', 0.12); shake = 3; if (bricks.some((br) => !br.steel && br.y + br.h > PY - 34)) { lives = 0; return gameOver(); } } }
  bricks = bricks.filter((br) => br.hp > 0);
  if (!balls.length) {
    shrunk = false; lives--; Hub.sound.play('lose'); Hub.vibrate([60, 30, 60]); flash = 0.4; lostLife = true;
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
  for (const r of rings) r.t += dt; if (rings.length && rings[0].t > 0.4) rings = rings.filter((r) => r.t < 0.4);
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt; p.rot = (p.rot || 0) + dt * 9; }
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
  if (diff === 'hard' && lvl >= 3) Hub.unlock('hard4');
  Hub.gameOver({ score, mode: diff === 'normal' ? 'default' : diff, title: T('Hết bóng rồi!', 'Out of balls!'), lines: [T('Tới màn', 'Reached level') + ' ' + (lvl + 1)] });
}
// [w20 g1] đồ hoạ: gạch, vợt, bóng vẽ sẵn thành ảnh (sprite) theo độ phân giải màn – mỗi khung chỉ dán ảnh (không gradient/shadowBlur mỗi khung)
function sprites(k) {
  const mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d'); g.scale(k, k); f(g, w, h); return c; };
  const brick = (top, bot, edge) => mk(36, 20, (g) => { const x = 2, y = 2, w = 32, h = 15;
    g.fillStyle = 'rgba(10,6,30,.45)'; rr(g, x + 1, y + 2.5, w, h, 4); g.fill();
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; rr(g, x, y, w, h, 4); g.fill();
    g.strokeStyle = edge; g.lineWidth = 1; rr(g, x + 0.5, y + 0.5, w - 1, h - 1, 3.5); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)'; rr(g, x + 3, y + 2, w - 6, 3.5, 1.7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(x + 4, y + h - 3); g.lineTo(x + 10, y + 3); g.lineTo(x + 14, y + 3); g.lineTo(x + 8, y + h - 3); g.fill(); });
  const S = { k, b: [null], drop: null, steel: null, crack: null, ball: null, fire: null, glow: null, bg: null };
  const C = [['#cfc4ff', '#8d7ae0', '#6c58c9'], ['#b5dcff', '#5ea4e8', '#3f82cc'], ['#c8f4de', '#5cc497', '#3a9c72'], ['#fff0be', '#f2bb3c', '#d1961a'], ['#ffd0e2', '#ef6f9f', '#c94a7c']];
  for (const c of C) S.b.push(brick(c[0], c[1], c[2]));
  S.drop = brick('#fffbe6', '#ffd65a', '#e0a526');
  S.steel = mk(36, 20, (g) => { const x = 2, y = 2, w = 32, h = 15; g.fillStyle = 'rgba(10,6,30,.45)'; rr(g, x + 1, y + 2.5, w, h, 4); g.fill(); const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#e4e2ef'); gr.addColorStop(0.5, '#9d98b8'); gr.addColorStop(1, '#6f6a8c'); g.fillStyle = gr; rr(g, x, y, w, h, 4); g.fill(); g.fillStyle = '#5a5578'; for (const [a, b] of [[5, 5], [w - 5, 5], [5, h - 4], [w - 5, h - 4]]) { g.beginPath(); g.arc(x + a, y + b, 1.3, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 4, y + 2, w - 8, 1.5); });
  S.crack = mk(36, 20, (g) => { g.strokeStyle = 'rgba(30,20,70,.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(10, 3); g.lineTo(15, 9); g.lineTo(12, 14); g.moveTo(15, 9); g.lineTo(22, 8); g.lineTo(26, 13); g.stroke(); });
  S.glow = mk(40, 40, (g) => { const gr = g.createRadialGradient(20, 20, 0, 20, 20, 20); gr.addColorStop(0, 'rgba(255,240,190,.7)'); gr.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, 40, 40); });
  S.fire = mk(48, 48, (g) => { const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24); gr.addColorStop(0, 'rgba(255,200,90,.95)'); gr.addColorStop(0.4, 'rgba(255,120,40,.55)'); gr.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 48, 48); });
  // nền: tinh vân + sao + lưới mờ, vẽ một lần
  S.bg = mk(W, H, (g) => { let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1d1838'); gr.addColorStop(1, '#3d3170'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (const [x, y, r, c] of [[80, 160, 180, 'rgba(140,110,240,.22)'], [300, 300, 160, 'rgba(240,110,170,.14)'], [160, 480, 200, 'rgba(90,160,240,.14)']]) { gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) { g.globalAlpha = 0.25 + rnd() * 0.6; g.fillStyle = '#fff'; g.beginPath(); g.arc(rnd() * W, 30 + rnd() * (H - 30), rnd() * 1.2 + 0.3, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= W; x += 24) { g.moveTo(x, 30); g.lineTo(x, H); } for (let y = 30; y <= H; y += 24) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
    gr = g.createLinearGradient(0, 0, 0, 30); gr.addColorStop(0, 'rgba(10,8,25,.7)'); gr.addColorStop(1, 'rgba(10,8,25,.35)'); g.fillStyle = gr; g.fillRect(0, 0, W, 30); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 29, W, 1);
    gr = g.createLinearGradient(0, PY - 40, 0, H); gr.addColorStop(0, 'rgba(120,100,240,0)'); gr.addColorStop(1, 'rgba(120,100,240,.18)'); g.fillStyle = gr; g.fillRect(0, PY - 40, W, H - PY + 40); });
  return S;
}
function render() {
  const ctx = view.ctx, k = Math.min(3, Math.max(1, Math.ceil(view.scale)));
  if (!SPR || sprK !== k) { SPR = sprites(k); sprK = k; }
  const sx = shake && !Hub.reducedMotion ? (Math.random() - 0.5) * shake : 0, sy = shake && !Hub.reducedMotion ? (Math.random() - 0.5) * shake : 0;
  ctx.drawImage(SPR.bg, 0, 0, W, H);
  ctx.save(); ctx.translate(sx, sy);
  if (flash > 0) { ctx.fillStyle = 'rgba(232,83,111,' + flash * 0.6 + ')'; ctx.fillRect(0, 0, W, H); }
  // gạch
  for (const br of bricks) {
    const img = br.steel ? SPR.steel : br.drop ? SPR.drop : SPR.b[Math.min(br.hp, 5)] || SPR.b[1];
    ctx.drawImage(img, br.x - 2 * br.w / 32, br.y - 2 * br.h / 15, br.w * 36 / 32, br.h * 20 / 15);
    if (br.drop) { ctx.fillStyle = '#b07400'; ctx.font = '900 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', br.x + br.w / 2, br.y + br.h / 2 + 1); }
    else if (!br.steel && br.max > 1 && br.hp < br.max) ctx.drawImage(SPR.crack, br.x - 2 * br.w / 32, br.y - 2 * br.h / 15, br.w * 36 / 32, br.h * 20 / 15);
  }
  for (const r of rings) { const f = r.t / 0.4; ctx.globalAlpha = 1 - f; ctx.strokeStyle = r.c; ctx.lineWidth = 2.5 * (1 - f) + 0.5; ctx.beginPath(); ctx.arc(r.x, r.y, 6 + f * 26, 0, 6.2832); ctx.stroke(); } ctx.globalAlpha = 1;
  // quà: viên nang bóng có chữ, đung đưa nhẹ
  for (const c of caps) { const wob = Math.sin(tAll * 6 + c.x) * 1.5; ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(ctx, c.x - 13, c.y - 5, 26, 14, 7); ctx.fill(); ctx.fillStyle = POW[c.k].c; rr(ctx, c.x - 14, c.y - 8 + wob, 28, 15, 7.5); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.45)'; rr(ctx, c.x - 10, c.y - 6 + wob, 20, 4, 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '900 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.k, c.x, c.y + wob); }
  for (const sh of shots) { ctx.fillStyle = 'rgba(255,122,147,.35)'; ctx.fillRect(sh.x - 3, sh.y - 10, 6, 14); ctx.fillStyle = '#fff'; ctx.fillRect(sh.x - 1, sh.y - 8, 2, 10); }
  // vợt: thân kim loại bóng, hai đầu phát sáng
  { const x = pad.x, y = pad.y, w = pad.w, h = pad.h; ctx.drawImage(SPR.glow, x + w / 2 - w * 0.7, y - 18, w * 1.4, 44);
    const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, fx.laser ? '#ffd0dc' : '#ffffff'); gr.addColorStop(1, fx.laser ? '#e8607f' : '#a89bea'); ctx.fillStyle = gr; rr(ctx, x, y, w, h, 6); ctx.fill();
    ctx.fillStyle = fx.laser ? '#ff4f7a' : '#7b68c8'; rr(ctx, x, y, 10, h, 5); ctx.fill(); rr(ctx, x + w - 10, y, 10, h, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)'; rr(ctx, x + 12, y + 2, w - 24, 3, 1.5); ctx.fill(); }
  // bóng
  for (const b of balls) {
    if (b.tr) { for (let i = 0; i < b.tr.length; i += 2) { ctx.globalAlpha = 0.08 + 0.3 * i / b.tr.length; ctx.fillStyle = fx.fire ? '#ff7a2f' : '#fde3a0'; ctx.beginPath(); ctx.arc(b.tr[i], b.tr[i + 1], b.r * (0.4 + 0.6 * i / b.tr.length), 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
    if (!stuck && !Hub.paused) { if (!b.tr) b.tr = []; b.tr.push(b.x, b.y); if (b.tr.length > 16) b.tr.splice(0, 2); }
    if (fx.fire) ctx.drawImage(SPR.fire, b.x - b.r * 3.2, b.y - b.r * 3.2, b.r * 6.4, b.r * 6.4); else ctx.drawImage(SPR.glow, b.x - b.r * 2.6, b.y - b.r * 2.6, b.r * 5.2, b.r * 5.2);
    ctx.fillStyle = fx.fire ? '#ffb347' : '#fff3cf'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.38, 0, 7); ctx.fill();
  }
  for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life * 2); ctx.fillStyle = p.c; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.fillRect(-3, -1.5, 6, 3); ctx.restore(); }
  ctx.globalAlpha = 1;
  ctx.restore();
  // HUD (không rung)
  ctx.textBaseline = 'middle'; ctx.font = '800 15px "Be Vietnam Pro",sans-serif';
  ctx.fillStyle = '#f3effc'; ctx.textAlign = 'left'; ctx.fillText(T('Điểm ', 'Score ') + score, 10, 16);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd45e'; ctx.fillText(T('Màn ', 'Lv ') + (lvl + 1), W / 2, 16);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ff7a93'; ctx.fillText('❤'.repeat(Math.max(0, lives)), W - 10, 16);
  if (stuck && !over) { const a = 0.6 + Math.sin(tAll * 4) * 0.3; ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.font = '800 14px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(Hub.isTouch ? T('Chạm để phóng bóng', 'Tap to launch') : T('Bấm Space / chuột để phóng bóng', 'Space / click to launch'), W / 2, 440); ctx.globalAlpha = 1; }
  if (levelClear > 0) { const sc = 1 + Math.max(0, levelClear - 1.1) * 2; ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(sc, sc); ctx.fillStyle = 'rgba(20,14,48,.75)'; rr(ctx, -120, -34, 240, 68, 20); ctx.fill(); ctx.fillStyle = '#ffd45e'; ctx.font = '900 28px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(T('Qua màn!', 'Level clear!'), 0, -6); ctx.fillStyle = '#d9d2ff'; ctx.font = '700 13px "Be Vietnam Pro",sans-serif'; ctx.fillText(T('Sắp tới màn ', 'Next: level ') + (lvl + 2), 0, 20); ctx.restore(); }
  // thanh thời gian quà
  let y = H - 10; for (const [kk, key] of [['wide', 'W'], ['slow', 'S'], ['laser', 'L'], ['fire', 'F']]) if (fx[kk]) { ctx.fillStyle = POW[key].c; rr(ctx, 10, y, fx[kk] * 12, 4, 2); ctx.fill(); y -= 7; }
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
Hub.on('settings', drawDiff);
Hub.on('pause', () => { keys.l = keys.r = false; Hub.music.stop(); });
Hub.on('resume', () => { if (started && !over) Hub.music.start(132); });
reset();
Hub.loop(update, render, 120).start();
