// Phi Đội Bầu Trời – bắn máy bay kiểu máy thùng: đội hình, bổ nhào, trùm, 20 đợt.
import { W, H, COLS, TYPES, TOTAL_WAVES, isBoss, slotPos, bez, entryPath, wave, diffOf, gunPattern, aim, ring, hitC } from './logic.js';
import { fit16 } from './fit16.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const cv = $('cv'), area = $('area');
const view = fit16(cv, W, H, { top: document.querySelector('.app > .seg') });
let mode = Hub.get('mode', 'normal');
let shotN = 0, skyCache = null, skyKey = -1, D, state, waveIdx, lives, score, power, shield, bombs, pl, foes, boss, pb, eb, items, parts, fireT, diveT, bannerT, tg = 0, hitThisWave, flash = 0, keys = { l: 0, r: 0, u: 0, d: 0 }, drag = null;
const clouds = Array.from({ length: 7 }, (_, i) => ({ x: Math.random() * W, y: i * 100, s: 0.6 + Math.random() * 0.8 }));

function reset() {
  D = diffOf(mode);
  state = 'ready'; waveIdx = 0; lives = D.lives; score = 0; power = 0; shield = false; bombs = 2;
  pl = { x: W / 2, y: H - 80, r: 5, inv: 0, tilt: 0 };
  foes = []; boss = null; pb = []; eb = []; items = []; parts = []; fireT = 0; diveT = 2; bannerT = 0; hitThisWave = false;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  Hub.music.stop(); updBomb();
}
function begin() { if (state !== 'ready') return; state = 'banner'; bannerT = 1.6; Hub.started(); Hub.music.start(144); loadWave(); }
function loadWave() {
  const cfg = wave(waveIdx);
  foes = cfg.list.map((e) => ({ ...e, hp: TYPES[e.type].hp, st: 'wait', t: -e.delay, x: -100, y: -100, flap: Math.random() * 6 }));
  boss = cfg.boss ? { x: W / 2, y: -90, hp: cfg.boss.hp, max: cfg.boss.hp, tier: cfg.boss.tier, t: 0, pat: 0, patT: 0, sh: 0, hitT: 0 } : null;
  diveT = 2.5; hitThisWave = false;
}
function updBomb() { const b = $('bomb'); b.textContent = '💥 ' + bombs; b.disabled = bombs <= 0; b.setAttribute('aria-label', T('Bom gió', 'Wind bomb') + ' ' + bombs); }
function burst(x, y, c, n = 12, sp = 140) { if (Hub.reducedMotion) n = Math.min(n, 4); for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, c }); } }

// ---------- Cập nhật ----------
function update(dt) {
  tg += dt; flash = Math.max(0, flash - dt);
  for (const c of clouds) { c.y += (state === 'ready' ? 20 : 60) * c.s * dt; if (c.y > H + 60) { c.y = -60; c.x = Math.random() * W; } }
  { let j = 0; for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (p.life > 0) parts[j++] = p; } parts.length = j; }
  if (state === 'ready' || state === 'over' || state === 'won') return;
  if (state === 'banner') { bannerT -= dt; if (bannerT <= 0) state = 'play'; }
  // người chơi
  const gp = pad();
  const mx = (keys.r - keys.l) || gp.x, my = (keys.d - keys.u) || gp.y;
  if (mx || my) { const k = 250 / Math.max(1, Math.hypot(mx, my)); pl.x += mx * k * dt; pl.y += my * k * dt; }
  pl.x = Math.max(14, Math.min(W - 14, pl.x)); pl.y = Math.max(H * 0.4, Math.min(H - 26, pl.y));
  pl.tilt += ((mx || (drag ? drag.vx : 0)) * 0.35 - pl.tilt) * Math.min(1, dt * 10); if (drag) drag.vx *= 0.8;
  pl.inv = Math.max(0, pl.inv - dt);
  fireT -= dt;
  if (fireT <= 0 && state === 'play') { fireT = 0.12; for (const g of gunPattern(power)) pb.push({ x: pl.x + g.dx, y: pl.y - 16, vx: g.vx, vy: -640, r: 4 }); if (++shotN % 4 === 0) Hub.sound.tone(880, 0.025, 'square', 0.015); }
  for (const b of pb) { b.x += b.vx * dt; b.y += b.vy * dt; }
  pb = pb.filter((b) => b.y > -20 && b.x > -20 && b.x < W + 20 && !b.dead);
  // quân địch
  const formation = foes.filter((f) => f.st === 'form');
  diveT -= dt;
  if (diveT <= 0 && state === 'play' && formation.length) {
    const n = waveIdx >= 8 && Math.random() < 0.4 ? 2 : 1;
    for (let k = 0; k < n; k++) { const f = formation[Math.floor(Math.random() * formation.length)]; if (f.st === 'form') startDive(f); }
    diveT = Math.max(0.55, 2.3 - waveIdx * 0.07) / D.dive;
  }
  for (const f of foes) {
    f.flap += dt * 12;
    const slot = slotPos(f.c, f.r, tg);
    if (f.st === 'wait') { f.t += dt; if (f.t >= 0) { f.st = 'enter'; f.t = 0; f.path = entryPath(f.path, slot); } continue; }
    if (f.st === 'enter') { f.t += dt / 1.7; const p = bez(...f.path.slice(0, 3), slot, Math.min(1, f.t)); f.x = p.x; f.y = p.y; if (f.t >= 1) f.st = 'form'; }
    else if (f.st === 'form') { f.x = slot.x; f.y = slot.y; if (state === 'play' && Math.random() < TYPES[f.type].shoot * 0.06 * D.bullet * dt * (1 + waveIdx * 0.05)) shootAt(f, 170); }
    else if (f.st === 'dive') {
      f.t += dt * TYPES[f.type].dive * D.dive / f.len;
      const p = bez(...f.path, Math.min(1, f.t)); f.x = p.x; f.y = p.y;
      if (!f.shot && f.y > 180 && f.y < pl.y - 120) { f.shot = true; shootAt(f, 210); if (f.type >= 2) setTimeout(() => { if (f.st === 'dive' && f.hp > 0) shootAt(f, 210); }, 200); }
      if (f.t >= 1) { f.st = 'back'; f.x = slot.x; f.y = -30; }
    } else if (f.st === 'back') { f.y += 220 * dt; if (f.y >= slot.y) f.st = 'form'; f.x += (slot.x - f.x) * Math.min(1, dt * 6); }
  }
  if (boss) updateBoss(dt);
  // đạn địch
  for (const b of eb) { b.x += b.vx * dt; b.y += b.vy * dt; }
  eb = eb.filter((b) => b.y < H + 20 && b.y > -40 && b.x > -20 && b.x < W + 20);
  // va chạm: đạn mình → địch
  for (const b of pb) {
    for (const f of foes) if (!b.dead && f.hp > 0 && f.st !== 'wait' && hitC(b, { x: f.x, y: f.y, r: 13 })) { b.dead = true; hurtFoe(f, 1); }
    if (!b.dead && boss && boss.y > -40 && boss.hp > 0 && hitC(b, { x: boss.x, y: boss.y, r: 42 })) { b.dead = true; hurtBoss(1); }
  }
  foes = foes.filter((f) => f.hp > 0);
  // vật phẩm
  for (const it of items) { const d = Math.hypot(pl.x - it.x, pl.y - it.y); if (d < 70) { it.x += (pl.x - it.x) * dt * 5; it.y += (pl.y - it.y) * dt * 5; } else it.y += 90 * dt; if (d < 22) take(it); }
  items = items.filter((it) => !it.got && it.y < H + 20);
  // va chạm: địch → mình
  if (pl.inv <= 0 && state === 'play') {
    const me = { x: pl.x, y: pl.y, r: pl.r };
    if (eb.some((b) => hitC(me, b)) || foes.some((f) => f.st !== 'wait' && hitC(me, { x: f.x, y: f.y, r: 11 })) || (boss && boss.hp > 0 && hitC(me, { x: boss.x, y: boss.y, r: 34 }))) playerHit();
  }
  // hết đợt
  if (state === 'play' && !foes.length && !boss) {
    if (!hitThisWave) Hub.unlock('clean');
    waveIdx++;
    if (waveIdx >= TOTAL_WAVES) return win();
    state = 'banner'; bannerT = 1.8; loadWave(); Hub.sound.play('bonus');
  }
}
function pad() {
  try { const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (g) { const b = (n) => g.buttons[n] && g.buttons[n].pressed; if (b(1) || b(2)) bomb(); return { x: Math.abs(g.axes[0]) > 0.2 ? g.axes[0] : (b(15) ? 1 : 0) - (b(14) ? 1 : 0), y: Math.abs(g.axes[1]) > 0.2 ? g.axes[1] : (b(13) ? 1 : 0) - (b(12) ? 1 : 0) }; } } catch (e) { /* */ }
  return { x: 0, y: 0 };
}
function startDive(f) {
  const tx = Math.max(20, Math.min(W - 20, pl.x + (Math.random() - 0.5) * 160));
  const side = f.x < W / 2 ? -1 : 1;
  f.path = [{ x: f.x, y: f.y }, { x: f.x + side * 90, y: f.y - 60 }, { x: tx - side * 120, y: H * 0.7 }, { x: tx, y: H + 40 }];
  f.len = 700; f.t = 0; f.st = 'dive'; f.shot = false;
  Hub.sound.tone(500, 0.12, 'sawtooth', 0.025);
}
function shootAt(f, sp) { const v = aim(f, pl, sp * D.bullet); eb.push({ x: f.x, y: f.y + 8, vx: v.vx, vy: Math.max(60, v.vy), r: 5, k: 0 }); }
function hurtFoe(f, n) {
  f.hp -= n; f.hit = 0.08;
  if (f.hp > 0) { Hub.sound.tone(700, 0.03, 'square', 0.03); return; }
  const pts = TYPES[f.type].score * (f.st === 'dive' ? 2 : 1); score += pts;
  burst(f.x, f.y, TYPES[f.type].color, 12); Hub.sound.play('merge');
  if (Math.random() < (f.st === 'dive' ? 0.12 : 0.06)) drop(f.x, f.y);
}
function drop(x, y, kind) {
  const r = Math.random();
  items.push({ x, y, k: kind || (r < 0.5 ? 'P' : r < 0.72 ? 'S' : r < 0.92 ? 'B' : 'L'), got: false });
}
function take(it) {
  it.got = true; score += 100; Hub.sound.play('unlock');
  if (it.k === 'P') { power = Math.min(3, power + 1); if (power === 3) Hub.unlock('maxpower'); }
  else if (it.k === 'S') shield = true;
  else if (it.k === 'B') { bombs = Math.min(5, bombs + 1); updBomb(); }
  else lives = Math.min(6, lives + 1);
}
function playerHit() {
  hitThisWave = true;
  if (shield) { shield = false; pl.inv = 1.2; Hub.sound.play('flag'); Hub.vibrate(30); burst(pl.x, pl.y, '#8cd0f0', 12); return; }
  lives--; power = Math.max(0, power - 1); pl.inv = 2.6; flash = 0.3;
  burst(pl.x, pl.y, '#fff', 24, 200); Hub.sound.play('boom'); Hub.vibrate([60, 30, 60]);
  eb = [];
  if (lives <= 0) over();
}
function bomb() {
  if (bombs <= 0 || state !== 'play') return;
  bombs--; updBomb(); flash = 0.45; pl.inv = Math.max(pl.inv, 1);
  for (const b of eb) burst(b.x, b.y, '#bfe6ff', 2, 60);
  eb = [];
  for (const f of foes) if (f.st !== 'wait') hurtFoe(f, 3);
  foes = foes.filter((f) => f.hp > 0);
  if (boss && boss.y > -40) hurtBoss(18);
  Hub.sound.play('boom'); Hub.vibrate(50);
}
// ---------- Trùm: Bọ Mây Khổng Lồ ----------
function updateBoss(dt) {
  const b = boss; b.t += dt; b.hitT = Math.max(0, b.hitT - dt);
  if (b.y < 120) { b.y += 60 * dt; return; }
  b.x = W / 2 + Math.sin(b.t * 0.7) * (W / 2 - 70);
  if (state !== 'play') return;
  b.patT -= dt;
  if (b.patT <= 0) { b.pat = (b.pat + 1) % 3; b.patT = 3.2; b.sh = 0; }
  b.sh -= dt;
  const spd = 150 * D.bullet, tier = b.tier;
  if (b.sh <= 0) {
    if (b.pat === 0) { // quạt đạn nhắm thẳng
      const v = aim(b, pl, spd + 20), a = Math.atan2(v.vy, v.vx), n = 3 + tier * 2;
      for (let i = 0; i < n; i++) { const aa = a + (i - (n - 1) / 2) * 0.16; eb.push({ x: b.x, y: b.y + 30, vx: Math.cos(aa) * (spd + 20), vy: Math.sin(aa) * (spd + 20), r: 5, k: 1 }); }
      b.sh = 0.9 - tier * 0.1;
    } else if (b.pat === 1) { for (const v of ring(10 + tier * 4, spd * 0.85, b.t)) eb.push({ x: b.x, y: b.y + 10, ...v, r: 5, k: 2 }); b.sh = 1.1 - tier * 0.12; }
    else { const a = b.t * 4; for (let k = 0; k < 1 + (tier > 1 ? 1 : 0); k++) { const aa = a + k * Math.PI; eb.push({ x: b.x, y: b.y + 10, vx: Math.cos(aa) * spd, vy: Math.abs(Math.sin(aa)) * spd + 40, r: 4, k: 3 }); } b.sh = 0.09; }
    if (b.pat !== 2) Hub.sound.tone(240, 0.08, 'triangle', 0.04);
  }
}
function hurtBoss(n) {
  const b = boss; b.hp -= n; b.hitT = 0.06; score += 10 * n;
  if (b.hp <= 0) {
    score += 3000 * (b.tier + 1);
    for (let k = 0; k < 5; k++) burst(b.x + (Math.random() - 0.5) * 70, b.y + (Math.random() - 0.5) * 40, ['#fff', '#f29cb8', '#ffd97a'][k % 3], 18, 220);
    Hub.sound.play('win'); Hub.vibrate([80, 40, 80]); eb = [];
    drop(b.x - 20, b.y, 'P'); drop(b.x + 20, b.y, waveIdx >= 9 ? 'L' : 'B');
    Hub.unlock('boss1'); if (b.tier >= 1) Hub.unlock('boss2');
    boss = null;
  }
}
function over() {
  state = 'over'; Hub.music.stop();
  Hub.gameOver({ score, mode, title: T('Phi cơ bị bắn rơi!', 'Shot down!'), lines: [T('Tới đợt', 'Reached wave') + ' ' + (waveIdx + 1) + '/' + TOTAL_WAVES], delay: 900 });
  check();
}
function win() {
  state = 'won'; Hub.music.stop(); score += lives * 2000;
  Hub.unlock('allwaves'); if (mode === 'hard') Hub.unlock('hardwin');
  check(); Hub.sound.play('record');
  Hub.gameOver({ score, mode, won: true, title: '🌈 ' + T('Bầu trời bình yên trở lại!', 'Peace returns to the sky!'), lines: [T('Phi đội đã hạ cả 4 Bọ Mây Khổng Lồ và hoàn thành 20 đợt!', 'Your squadron beat all 4 Giant Cloud Beetles and cleared 20 waves!'), T('Thưởng mạng còn lại', 'Lives bonus') + ': ' + lives * 2000], delay: 1500 });
}
function check() { if (score >= 20000) Hub.unlock('s20k'); }

// ---------- Vẽ ----------
const cloudImgs = {};
function cloudSprite(night) {
  if (cloudImgs[night]) return cloudImgs[night];
  const SS = spriteScale(); const c = document.createElement('canvas'); c.width = 84 * SS; c.height = 40 * SS; const x = c.getContext('2d'); x.scale(SS, SS);
  x.fillStyle = night ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.7)'; x.beginPath(); x.ellipse(42, 24, 40, 14, 0, 0, 7); x.ellipse(60, 16, 22, 14, 0, 0, 7); x.fill();
  return (cloudImgs[night] = c);
}
const SKY = [['#bfe6ff', '#fdf3e7'], ['#ffd3c2', '#fde3a0'], ['#c9b8f0', '#f6c6d8'], ['#3a3470', '#7b68c8']];
function render() {
  const ctx = view.ctx, si = Math.min(3, Math.floor(waveIdx / 5)); spriteScale();
  if (si !== skyKey) { const sk = SKY[si]; skyCache = ctx.createLinearGradient(0, 0, 0, H); skyCache.addColorStop(0, sk[0]); skyCache.addColorStop(1, sk[1]); skyKey = si; }
  ctx.fillStyle = skyCache; ctx.fillRect(0, 0, W, H);
  const cimg = cloudSprite(waveIdx >= 15);
  for (const c of clouds) ctx.drawImage(cimg, c.x - 42 * c.s, c.y - 24 * c.s, 84 * c.s, 40 * c.s);
  // vật phẩm
  for (const it of items) { const c = { P: '#7b68c8', S: '#5cc49a', B: '#f29c5c', L: '#e8536f' }[it.k], pu = 1 + Math.sin(tg * 6 + it.x) * 0.08; ctx.fillStyle = c; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(it.x, it.y, 17 * pu, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(it.x, it.y, 12 * pu, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(it.x - 4, it.y - 5, 4, 2.5, -0.5, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '900 12px "Be Vietnam Pro",system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.k === 'L' ? '♥' : it.k, it.x, it.y + 1); }
  // địch
  for (const f of foes) if (f.st !== 'wait') drawBug(ctx, f);
  if (boss) drawBoss(ctx, boss);
  // đạn
  ctx.fillStyle = 'rgba(255,214,120,.35)'; for (const b of pb) { ctx.beginPath(); ctx.roundRect(b.x - 3.5, b.y - 9, 7, 18, 3.5); ctx.fill(); } ctx.fillStyle = '#fff'; for (const b of pb) { ctx.beginPath(); ctx.roundRect(b.x - 1.5, b.y - 7, 3, 13, 1.5); ctx.fill(); }
  for (const b of eb) { ctx.fillStyle = ['rgba(232,83,111,.25)', 'rgba(209,79,160,.25)', 'rgba(123,79,209,.25)', 'rgba(232,111,42,.25)'][b.k]; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3.5, 0, 7); ctx.fill(); ctx.fillStyle = ['#e8536f', '#d14fa0', '#7b4fd1', '#e86f2a'][b.k]; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.35, 0, 7); ctx.fill(); }
  // máy bay
  if (state !== 'over' && (pl.inv <= 0 || Math.floor(tg * 14) % 2)) drawPlane(ctx);
  for (const p of parts) { const a = Math.min(1, p.life * 2); ctx.globalAlpha = a; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 1 + 2.2 * a, 0, 6.2832); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (flash) { ctx.fillStyle = 'rgba(255,255,255,' + flash + ')'; ctx.fillRect(0, 0, W, H); }
  // HUD
  const dark = waveIdx >= 15;
  ctx.fillStyle = dark ? '#fff' : '#352d5c'; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.font = '800 20px "Be Vietnam Pro",system-ui';
  ctx.fillText(String(score), 12, 10);
  ctx.font = '700 12px "Be Vietnam Pro",system-ui'; ctx.fillText(T('Kỷ lục', 'Best') + ' ' + (Hub.best(mode) || 0), 12, 34);
  ctx.textAlign = 'right'; ctx.font = '700 14px "Be Vietnam Pro",system-ui';
  ctx.fillText(T('Đợt ', 'Wave ') + (waveIdx + 1) + '/' + TOTAL_WAVES, W - 12, 12);
  // mạng (máy bay nhỏ) và cấp súng (vạch) vẽ bằng hình để nhẹ hơn emoji
  for (let i = 0; i < Math.min(lives, 6); i++) { const x = W - 18 - i * 16, y = 40; ctx.fillStyle = dark ? '#fff' : '#7b68c8'; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 6, y + 5); ctx.lineTo(x, y + 2); ctx.lineTo(x - 6, y + 5); ctx.closePath(); ctx.fill(); }
  for (let i = 0; i <= power; i++) { ctx.fillStyle = '#f2a65c'; ctx.fillRect(W - 16 - i * 8, 52, 5, 10); }
  if (shield) { ctx.strokeStyle = '#5cc49a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(W - 16 - (power + 1) * 8 - 6, 57, 5, 0, 7); ctx.stroke(); }
  if (boss && boss.y > 0) { ctx.fillStyle = 'rgba(53,45,92,.3)'; ctx.fillRect(40, 70, W - 80, 7); ctx.fillStyle = '#e8536f'; ctx.fillRect(40, 70, (W - 80) * Math.max(0, boss.hp / boss.max), 7); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (state === 'ready') {
    ctx.fillStyle = 'rgba(30,22,60,.35)'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.shadowColor = 'rgba(20,12,50,.4)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; ctx.fillStyle = 'rgba(53,45,92,.94)'; ctx.beginPath(); ctx.roundRect(20, H / 2 - 95, W - 40, 190, 22); ctx.fill(); ctx.restore();
    { const ag = ctx.createLinearGradient(20, 0, W - 20, 0); ag.addColorStop(0, '#7b68c8'); ag.addColorStop(1, '#e8536f'); ctx.save(); ctx.beginPath(); ctx.roundRect(20, H / 2 - 95, W - 40, 190, 22); ctx.clip(); ctx.fillStyle = ag; ctx.fillRect(20, H / 2 - 95, W - 40, 6); ctx.restore(); }
    ctx.fillStyle = '#fff'; ctx.font = '800 24px "Be Vietnam Pro",system-ui'; ctx.fillText(T('Phi Đội Bầu Trời', 'Sky Squadron'), W / 2, H / 2 - 58);
    ctx.font = '600 14px "Be Vietnam Pro",system-ui';
    const lines = Hub.isTouch ? [T('Kéo ngón tay để bay, tự động bắn', 'Drag to fly, firing is automatic'), T('Nút 💥 thả bom gió xóa đạn', '💥 drops a wind bomb that clears bullets'), T('Chạm để cất cánh!', 'Tap to take off!')]
      : [T('Mũi tên / W A S D để bay, tự động bắn', 'Arrows / W A S D to fly, auto-fire'), T('X hoặc B: bom gió xóa đạn', 'X or B: wind bomb clears bullets'), T('Nhấn Space để cất cánh!', 'Press Space to take off!')];
    lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 - 18 + i * 26));
  }
  if (state === 'banner') {
    ctx.fillStyle = dark ? '#fff' : '#352d5c'; ctx.font = '800 30px "Be Vietnam Pro",system-ui';
    ctx.fillText(isBoss(waveIdx) ? '⚠ ' + T('Trùm xuất hiện!', 'Boss incoming!') : T('Đợt ', 'Wave ') + (waveIdx + 1), W / 2, H / 2 - 20);
    ctx.font = '600 15px "Be Vietnam Pro",system-ui'; ctx.fillText(isBoss(waveIdx) ? T('Bọ Mây Khổng Lồ', 'Giant Cloud Beetle') + ' ' + (Math.floor(waveIdx / 5) + 1) + '/4' : T('Còn ', '') + (TOTAL_WAVES - waveIdx) + T(' đợt nữa', ' waves to go'), W / 2, H / 2 + 14);
  }
}
function drawPlane(ctx) {
  ctx.save(); ctx.translate(pl.x + 10, pl.y + 16); ctx.rotate(pl.tilt * 0.5); ctx.scale(0.75, 0.75); ctx.fillStyle = 'rgba(40,30,80,.10)'; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(20, 10); ctx.lineTo(0, 16); ctx.lineTo(-20, 10); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(pl.tilt * 0.5);
  ctx.fillStyle = 'rgba(255,190,90,.9)'; ctx.beginPath(); ctx.moveTo(-4, 14); ctx.lineTo(0, 22 + Math.random() * 6); ctx.lineTo(4, 14); ctx.fill();
  { const pg = ctx.createLinearGradient(-20, 0, 20, 0); pg.addColorStop(0, '#5d4bb0'); pg.addColorStop(0.5, '#9a88ea'); pg.addColorStop(1, '#5d4bb0'); ctx.fillStyle = pg; } ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(20, 10); ctx.lineTo(6, 8); ctx.lineTo(0, 16); ctx.lineTo(-6, 8); ctx.lineTo(-20, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(5, 6); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5bc0ff'; ctx.beginPath(); ctx.arc(0, -4, 3.5, 0, 7); ctx.fill();
  if (shield) { ctx.strokeStyle = 'rgba(92,196,154,.9)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.stroke(); }
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, pl.r - 1, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
}
// Bọ được vẽ sẵn thành ảnh nhỏ (4 khung vỗ cánh × loại × lúc trúng đạn) để mỗi khung hình chỉ cần drawImage
const bugCache = new Map();
// Ảnh vẽ sẵn theo đúng độ phân giải màn hình (DPR 2–3) để sắc nét; đổi kích thước thì vẽ lại
let curSS = 0;
function spriteScale() { const s = Math.max(2, Math.min(4, Math.ceil(view.scale || 2))); if (s !== curSS) { curSS = s; bugCache.clear(); cloudImgs[0] = cloudImgs[1] = null; } return s; }
function bugSprite(type, fr, hit) {
  const key = type * 10 + fr * 2 + (hit ? 1 : 0);
  let c = bugCache.get(key); if (c) return c;
  const SS = spriteScale(); c = document.createElement('canvas'); c.width = 36 * SS; c.height = 36 * SS;
  const x = c.getContext('2d'); x.scale(SS, SS); x.translate(18, 18);
  const Tp = TYPES[type], w = [0.4, 0.7, 1, 0.7][fr];
  x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(-9, -3, 8, 5 * w, -0.4, 0, 7); x.ellipse(9, -3, 8, 5 * w, 0.4, 0, 7); x.fill();
  x.fillStyle = 'rgba(30,20,60,.18)'; x.beginPath(); x.ellipse(1.5, 3, 9, 11, 0, 0, 7); x.fill();
  if (hit) x.fillStyle = '#fff'; else { const gb = x.createRadialGradient(-3, -4, 1, 0, 1, 12); gb.addColorStop(0, '#ffffff'); gb.addColorStop(0.25, Tp.color); gb.addColorStop(1, Tp.color); x.fillStyle = gb; } x.beginPath(); x.ellipse(0, 1, 9, 11, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(53,45,92,.35)'; x.lineWidth = 1; x.stroke();
  if (type === 1) { x.fillStyle = '#6b4f1d'; x.fillRect(-8, 0, 16, 2.5); x.fillRect(-7, 5, 14, 2.5); }
  if (type === 3) { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(-1, -9, 2, 19); }
  x.fillStyle = '#352d5c'; x.beginPath(); x.arc(-3.5, 6, 1.8, 0, 7); x.arc(3.5, 6, 1.8, 0, 7); x.fill();
  x.strokeStyle = '#352d5c'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-3, 11); x.lineTo(-5, 15); x.moveTo(3, 11); x.lineTo(5, 15); x.stroke();
  bugCache.set(key, c); return c;
}
function drawBug(ctx, f) {
  const fr = Math.floor(f.flap / 1.3) % 4, img = bugSprite(f.type, fr, f.hit > 0);
  if (f.st === 'dive') { const p = bez(...f.path, Math.min(1, f.t + 0.02)); ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(Math.atan2(p.y - f.y, p.x - f.x) - Math.PI / 2); ctx.drawImage(img, -18, -18, 36, 36); ctx.restore(); }
  else ctx.drawImage(img, f.x - 18, f.y - 18, 36, 36);
  if (f.hit > 0) f.hit -= 1 / 60;
}
function drawBoss(ctx, b) {
  ctx.save(); ctx.translate(b.x, b.y);
  const c = ['#9a93b5', '#c58fb0', '#7f8fc9', '#6b5a9e'][b.tier];
  ctx.fillStyle = b.hitT > 0 ? '#fff' : c;
  ctx.beginPath(); ctx.ellipse(0, 0, 46, 30, 0, 0, 7); ctx.ellipse(-30, 8, 24, 18, 0, 0, 7); ctx.ellipse(30, 8, 24, 18, 0, 0, 7); ctx.ellipse(0, -18, 28, 20, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-16, -30); ctx.quadraticCurveTo(-26, -50, -12, -54); ctx.moveTo(16, -30); ctx.quadraticCurveTo(26, -50, 12, -54); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-14, -2, 9, 10, 0, 0, 7); ctx.ellipse(14, -2, 9, 10, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; const lx = Math.max(-3, Math.min(3, (pl.x - b.x) / 40)); ctx.beginPath(); ctx.arc(-14 + lx, 0, 4.5, 0, 7); ctx.arc(14 + lx, 0, 4.5, 0, 7); ctx.fill();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-24, -14); ctx.lineTo(-6, -8); ctx.moveTo(24, -14); ctx.lineTo(6, -8); ctx.stroke();
  ctx.fillStyle = '#ffd97a'; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 12 - 4, 26); ctx.lineTo(i * 12, 36 + Math.sin(tg * 6 + i) * 4); ctx.lineTo(i * 12 + 4, 26); ctx.fill(); }
  ctx.restore();
}

// ---------- Điều khiển ----------
const KM = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
window.addEventListener('keydown', (e) => {
  if (KM[e.code]) { keys[KM[e.code]] = 1; e.preventDefault(); if (state === 'ready') begin(); }
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); begin(); }
  if (e.code === 'KeyX' || e.code === 'KeyB' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') bomb();
});
window.addEventListener('keyup', (e) => { if (KM[e.code]) keys[KM[e.code]] = 0; });
window.addEventListener('blur', () => { keys = { l: 0, r: 0, u: 0, d: 0 }; drag = null; });
area.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || Hub.paused) return;
  if (state === 'ready') { begin(); }
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: 0 };
  try { area.setPointerCapture(e.pointerId); } catch (er) { /* */ }
});
area.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId || state === 'over' || state === 'won') return;
  const s = W / cv.getBoundingClientRect().width * 1.25;
  const dx = (e.clientX - drag.x) * s, dy = (e.clientY - drag.y) * s;
  pl.x += dx; pl.y += dy; drag.vx = Math.max(-1, Math.min(1, dx / 6)); drag.x = e.clientX; drag.y = e.clientY;
});
const end = () => { drag = null; };
area.addEventListener('pointerup', end); area.addEventListener('pointercancel', end);
$('bomb').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); bomb(); });
Hub.on('restart', reset);
Hub.on('pause', () => { keys = { l: 0, r: 0, u: 0, d: 0 }; drag = null; Hub.music.stop(); });
Hub.on('resume', () => { if (state === 'play' || state === 'banner') Hub.music.start(144); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); b.blur(); reset(); }; });
function labels() { const m = { easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') }; document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; }); updBomb(); }
Hub.on('settings', labels);
labels(); reset();
Hub.loop(update, render).start();
window.__t = window.__pd = { st: () => ({ state, waveIdx, lives, score, power, foes: foes.length, boss: boss && boss.hp, eb: eb.length }), clear: () => { foes = []; if (boss) hurtBoss(boss.hp); }, god: () => { lives = 99; }, wave: (n) => { waveIdx = n; loadWave(); state = 'banner'; bannerT = 0.5; } };
