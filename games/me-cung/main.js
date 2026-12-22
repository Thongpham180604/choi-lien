// Mê Cung Đậu Sao – Bông ăn đậu trong mê cung, né 4 đám mây giông.
import { COLS, ROWS, PSTART, OUTSIDE, HOUSE, FRUIT, CORNERS, DIRS, REV, build, cell, canGo, chooseDir, chaseTarget, params, phaseAt, wrapX } from './logic.js';
import { makePad } from './pad.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const TS = 18, TOP = 30, W = COLS * TS, H = ROWS * TS + TOP + 26, CAMPAIGN = 8;
const cv = $('cv'), area = $('area');
const view = Hub.fitCanvas(cv, W, H);
const GH = [
  { name: 'Sấm', name_en: 'Thunder', c: '#e8536f' }, { name: 'Chớp', name_en: 'Flash', c: '#f29cb8' },
  { name: 'Gió', name_en: 'Gust', c: '#5bb8e8' }, { name: 'Mưa', name_en: 'Drizzle', c: '#f2a65c' }
];
// màu tường đổi theo màn: [mặt trên, bóng, chân]
const WALLC = [['#9a87ec', '#3d2f86', '#6c58bf'], ['#6fb6f0', '#1f4f8a', '#3f80c8'], ['#5fd0a6', '#1d6a52', '#2f9a77'], ['#f0a0c0', '#7a2f5a', '#c25a8a'], ['#f2c46e', '#7a5418', '#c98a2c']];
const XYC = new Map(), XY = (k) => { let v = XYC.get(k); if (!v) { v = k.split(',').map(Number); XYC.set(k, v); } return v; };
let BG = null;
const FRUITS = ['🍓', '🍊', '🍉', '🍇', '🍍', '🍒', '🥭', '⭐'], FRUIT_PTS = [100, 300, 500, 700, 1000, 2000, 3000, 5000];
let auto = false, level, lives, score, P, maze, pac, ghosts, want, state, stateT, frightT, combo, phaseT, eaten, fruit, pops = [], tg = 0, extra, lvlDeaths, chomp = 0, ghostsEaten;
const pad = Hub.isTouch ? makePad($('app'), { onDir: (d) => setWant(d) }) : null;

// [w21] độ khó: Dễ (4 mạng, mây chậm 12%, sợ lâu hơn 2s), Vừa (như cũ), Khó (mây như màn +4, ít giờ tán ra, không thưởng mạng)
const DIFFS = ['easy', 'normal', 'hard'];
let diff = Hub.get('diff', 'normal'); if (!DIFFS.includes(diff)) diff = 'normal';
const lb = () => (diff === 'normal' ? 'default' : diff);
const diffEl = document.createElement('div'); diffEl.className = 'diff'; diffEl.setAttribute('role', 'group'); $('app').appendChild(diffEl);
function drawDiff() {
  const L = { easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') };
  diffEl.innerHTML = DIFFS.map((d) => '<button data-d="' + d + '" aria-pressed="' + (d === diff) + '">' + L[d] + '</button>').join('');
  diffEl.hidden = !(state === 'ready' && level === 0 && !auto);
}
diffEl.onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b || state !== 'ready' || level !== 0) return; diff = b.dataset.d; Hub.set('diff', diff); Hub.sound.play('click'); newGame(); b.blur(); };
function diffParams(lv) {
  if (diff === 'hard') { const p = params(lv + 4); p.fright = Math.max(1, p.fright - 1); return p; }
  const p = params(lv); if (diff === 'easy') { p.ghost *= 0.88; p.fright += 2; p.release = p.release.map((t) => t * 1.4); } return p;
}
function newGame() { auto = false; level = 0; lives = diff === 'easy' ? 4 : 3; score = 0; extra = diff === 'hard'; startLevel(); drawDiff(); }
function startLevel() {
  P = diffParams(level); maze = build(level); eaten = 0; fruit = null; lvlDeaths = 0; ghostsEaten = 0;
  resetActors(); state = 'ready'; stateT = level === 0 ? 0 : 1.6;
}
function resetActors() {
  pac = { x: PSTART.x, y: PSTART.y, dir: 'left', t: 0, moving: false, sq: 0 };
  want = null; frightT = 0; combo = 0; phaseT = 0; pops = [];
  ghosts = GH.map((g, i) => ({ i, x: HOUSE[i].x, y: HOUSE[i].y, fx: HOUSE[i].x, fy: HOUSE[i].y, dir: 'left', t: 0, st: i === 0 ? 'roam' : 'house', rel: P.release[i], fright: false }));
}
function setWant(d) { want = d; if (state === 'ready' && stateT <= 0) go(); }
function go() { state = 'play'; diffEl.hidden = true; Hub.started(); Hub.music.start(126); }

// ---------- Di chuyển trên lưới ----------
function stepGrid(e, spd, dt, decide, door) {
  let rem = spd * dt;
  while (rem > 1e-6) {
    if (e.t === 0) {
      decide(e);
      if (!canGo(maze.m, e.x, e.y, e.dir, door)) { e.moving = false; return; }
      e.moving = true;
    }
    const st = Math.min(rem, 1 - e.t); e.t += st; rem -= st;
    if (e.t >= 1 - 1e-9) { const [dx, dy] = DIRS[e.dir]; e.x = wrapX(e.x + dx); e.y += dy; e.t = 0; if (e === pac) arrive(); }
  }
}
const rpos = (e) => { const [dx, dy] = DIRS[e.dir]; return { x: e.x + dx * e.t, y: e.y + dy * e.t }; };
function pacDecide(e) {
  if (want && canGo(maze.m, e.x, e.y, want, false)) e.dir = want;
}
function arrive() {
  const k = pac.x + ',' + pac.y;
  if (maze.dots.delete(k)) { score += 10; eaten++; chomp++; pac.sq = 0.12; Hub.sound.tone(chomp % 2 ? 560 : 440, 0.045, 'triangle', 0.035); afterEat(); }
  else if (maze.suns.delete(k)) { score += 50; eaten++; afterEat(); frighten(); }
  if (fruit && pac.x === FRUIT.x && pac.y === FRUIT.y) { const pts = FRUIT_PTS[Math.min(level, 7)]; score += pts; pops.push({ x: FRUIT.x, y: FRUIT.y, text: pts, t: 1.2 }); fruit = null; Hub.sound.play('bonus'); Hub.unlock('fruit'); }
}
function afterEat() {
  if (eaten === 70 || eaten === 170) fruit = { t: 9.5 };
  if (!extra && score >= 10000) { extra = true; lives++; Hub.sound.play('unlock'); Hub.toast(T('Thêm một mạng!', 'Extra life!'), 1200); }
  if (!maze.dots.size && !maze.suns.size) { state = 'clear'; stateT = 2.2; Hub.music.stop(); Hub.sound.play('win'); onClear(); }
}
function frighten() {
  frightT = P.fright; combo = 0; Hub.sound.play('eat');
  for (const g of ghosts) if (g.st !== 'eyes') { g.fright = true; if (g.st === 'roam' && g.t > 0) { const [dx, dy] = DIRS[g.dir]; g.x = wrapX(g.x + dx); g.y += dy; g.t = 1 - g.t; g.dir = REV[g.dir]; } else if (g.st === 'roam') g.rev = true; }
}
function ghostTarget(g) {
  if (g.st === 'eyes') return OUTSIDE;
  const ph = phaseAt(phaseT, diff === 'hard' ? level + 4 : level);
  if (ph === 'scatter') return CORNERS[g.i];
  return chaseTarget(g.i, pac, pac.dir, ghosts[0], g);
}
function ghostDecide(g) {
  if (g.st === 'eyes' && g.x === OUTSIDE.x && g.y === OUTSIDE.y) { g.st = 'enter'; g.fx = g.x; g.fy = g.y; return; }
  if (g.rev) { g.rev = false; if (canGo(maze.m, g.x, g.y, REV[g.dir], false)) { g.dir = REV[g.dir]; return; } }
  g.dir = chooseDir(maze.m, g, ghostTarget(g), g.fright && g.st === 'roam' ? Math.random : null);
}
function moveFloat(g, tx, ty, spd, dt) { const dx = tx - g.fx, dy = ty - g.fy, d = Math.hypot(dx, dy); if (d <= spd * dt) { g.fx = tx; g.fy = ty; return true; } g.fx += dx / d * spd * dt; g.fy += dy / d * spd * dt; return false; }

// ---------- Cập nhật ----------
function update(dt) {
  tg += dt;
  for (const p of pops) p.t -= dt; pops = pops.filter((p) => p.t > 0);
  if (!maze) return;
  pac.sq = Math.max(0, pac.sq - dt);
  if (state === 'ready') { if (stateT > 0) { stateT -= dt; if (stateT <= 0 && (level > 0 || auto)) go(); } return; }
  if (state === 'clear') { stateT -= dt; if (stateT <= 0) { level++; startLevel(); } return; }
  if (state === 'dying') { stateT -= dt; if (stateT <= 0) { if (lives <= 0) return over(); resetActors(); state = 'ready'; stateT = 1.4; auto = true; } return; }
  if (state === 'eatpause') { stateT -= dt; if (stateT <= 0) state = 'play'; return; }
  if (state !== 'play') return;
  if (frightT > 0) { frightT -= dt; if (frightT <= 0) { for (const g of ghosts) g.fright = false; } } else phaseT += dt;
  if (fruit) { fruit.t -= dt; if (fruit.t <= 0) fruit = null; }
  stepGrid(pac, P.pac * (frightT > 0 ? 1.08 : 1), dt, pacDecide, false);
  for (const g of ghosts) {
    if (g.st === 'house') { g.rel -= dt; g.fy = HOUSE[g.i].y + Math.sin(tg * 6 + g.i) * 0.2; if (g.rel <= 0) g.st = 'exit'; continue; }
    if (g.st === 'exit') { if (Math.abs(g.fx - OUTSIDE.x) > 0.01) moveFloat(g, OUTSIDE.x, HOUSE[1].y, 4, dt); else if (moveFloat(g, OUTSIDE.x, OUTSIDE.y, 4, dt)) { g.st = 'roam'; g.x = OUTSIDE.x; g.y = OUTSIDE.y; g.t = 0; g.dir = Math.random() < 0.5 ? 'left' : 'right'; } continue; }
    if (g.st === 'enter') { if (moveFloat(g, OUTSIDE.x, HOUSE[2].y, 8, dt)) { g.st = 'exit'; g.fright = false; } continue; }
    const tunnel = g.y === 9 && (g.x <= 3 || g.x >= COLS - 4);
    const spd = g.st === 'eyes' ? 13 : tunnel ? P.tunnel : g.fright ? P.frightSpd : P.ghost * (g.i === 0 && maze.dots.size < 30 ? 1.08 : 1);
    stepGrid(g, spd, dt, ghostDecide, g.st === 'eyes');
  }
  // va chạm
  const pp = rpos(pac);
  for (const g of ghosts) {
    if (g.st === 'eyes' || g.st === 'enter') continue;
    const gp = g.st === 'roam' ? rpos(g) : { x: g.fx, y: g.fy };
    let dx = Math.abs(gp.x - pp.x); dx = Math.min(dx, COLS - dx);
    if (dx * dx + (gp.y - pp.y) ** 2 > 0.42) continue;
    if (g.fright && g.st === 'roam') {
      combo++; const pts = 200 * 2 ** (combo - 1); score += pts; ghostsEaten++;
      pops.push({ x: gp.x, y: gp.y, text: pts, t: 1 }); g.st = 'eyes'; g.fright = false;
      Hub.sound.play('bonus'); Hub.vibrate(20); state = 'eatpause'; stateT = 0.45;
      if (combo === 4) Hub.unlock('combo4');
      return;
    }
    if (g.st === 'roam') { die(); return; }
  }
}
function die() { state = 'dying'; stateT = 1.6; lives--; lvlDeaths++; Hub.music.stop(); Hub.sound.play('lose'); Hub.vibrate([60, 30, 60]); }
function onClear() {
  Hub.unlock('clear1'); if (!lvlDeaths) Hub.unlock('flawless');
  if (diff === 'hard' && level + 1 >= 4) Hub.unlock('hard4');
  if (level + 1 === CAMPAIGN) { Hub.unlock('campaign'); Hub.toast('🏆 ' + T('Phá đảo 8 màn! Chơi tiếp để săn điểm cao.', 'All 8 levels cleared! Keep going for a high score.'), 3000); }
  if (score >= 30000) Hub.unlock('s30k');
}
function over() {
  state = 'over'; if (score >= 30000) Hub.unlock('s30k');
  Hub.gameOver({ score, mode: lb(), title: T('Bông bị mây giông bắt!', 'Caught by the storm!'), lines: [T('Tới màn', 'Reached level') + ' ' + (level + 1) + ' · ' + T('Còn', 'Dots left') + ' ' + (maze.dots.size + maze.suns.size) + T(' hạt đậu', '')], delay: 300 });
}

// ---------- Vẽ ----------
function render() {
  const ctx = view.ctx;
  if (!BG) { BG = ctx.createRadialGradient(W / 2, H * 0.45, 30, W / 2, H * 0.45, H * 0.75); BG.addColorStop(0, '#2e2860'); BG.addColorStop(1, '#16132f'); }
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  if (!maze) return;
  ctx.save(); ctx.translate(0, TOP);
  const flashWall = state === 'clear' && Math.floor(stateT * 5) % 2;
  const m = maze.m, wall = (x, y) => y >= 0 && y < ROWS && x >= 0 && x < COLS && m[y][x] === '#';
  if (!maze.path) {
    const P2 = new Path2D();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!wall(x, y)) continue;
      const px = x * TS, py = y * TS;
      P2.rect(px + 3, py + 3, TS - 6, TS - 6);
      if (wall(x + 1, y)) P2.rect(px + TS - 4, py + 3, 8, TS - 6);
      if (wall(x, y + 1)) P2.rect(px + 3, py + TS - 4, TS - 6, 8);
      if (wall(x + 1, y) && wall(x, y + 1) && wall(x + 1, y + 1)) P2.rect(px + TS - 4, py + TS - 4, 8, 8);
    }
    maze.path = P2; maze.pts = null;
  }
  // tường khối: bóng đổ + mặt trên sáng + viền neon, vẽ sẵn vào ảnh đệm theo độ phân giải màn hình (không tốn công mỗi khung)
  const sc = view.scale || 1, key = (flashWall ? 'f' : 'n') + sc + level;
  if (!maze.wc || maze.wk !== key) {
    const oc = maze.wc || document.createElement('canvas'); oc.width = Math.ceil(W * sc); oc.height = Math.ceil(ROWS * TS * sc) + Math.ceil(4 * sc);
    const o = oc.getContext('2d'); o.setTransform(sc, 0, 0, sc, 0, 0); o.clearRect(0, 0, W, ROWS * TS + 4);
    const hue = WALLC[level % WALLC.length];
    o.save(); o.shadowColor = flashWall ? '#fff' : hue[2]; o.shadowBlur = 10 * sc; o.fillStyle = flashWall ? '#fff' : hue[1]; o.translate(0, 2); o.fill(maze.path); o.restore();
    const gr = o.createLinearGradient(0, 0, 0, ROWS * TS); gr.addColorStop(0, flashWall ? '#fff' : hue[0]); gr.addColorStop(1, flashWall ? '#e8e4ff' : hue[2]);
    o.fillStyle = gr; o.fill(maze.path);
    maze.wc = oc; maze.wk = key;
  }
  ctx.drawImage(maze.wc, 0, 0, W, maze.wc.height / sc);
  ctx.fillStyle = '#f29cb8'; ctx.fillRect(9 * TS + 1, 8 * TS + 7, TS - 2, 4);
  // đậu & mặt trời
  ctx.fillStyle = 'rgba(253,227,160,.16)'; ctx.beginPath();
  for (const k of maze.dots) { const q = XY(k), cx = q[0] * TS + 9, cy = q[1] * TS + 9; ctx.moveTo(cx + 3.6, cy); ctx.arc(cx, cy, 3.6, 0, 6.283); } ctx.fill();
  ctx.fillStyle = '#ffe9b0'; ctx.beginPath();
  for (const k of maze.dots) { const q = XY(k), cx = q[0] * TS + 9, cy = q[1] * TS + 9; ctx.moveTo(cx + 2.1, cy); ctx.arc(cx, cy, 2.1, 0, 6.283); } ctx.fill();
  for (const k of maze.suns) { const [x, y] = XY(k); ctx.fillStyle = 'rgba(255,209,102,.22)'; ctx.beginPath(); ctx.arc(x * TS + 9, y * TS + 9, 9 + Math.sin(tg * 6) * 1.5, 0, 7); ctx.fill(); const r = 5 + Math.sin(tg * 6) * 1.2; ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x * TS + 9, y * TS + 9, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5; for (let a = 0; a < 8; a++) { const aa = a * Math.PI / 4 + tg; ctx.beginPath(); ctx.moveTo(x * TS + 9 + Math.cos(aa) * (r + 2), y * TS + 9 + Math.sin(aa) * (r + 2)); ctx.lineTo(x * TS + 9 + Math.cos(aa) * (r + 4), y * TS + 9 + Math.sin(aa) * (r + 4)); ctx.stroke(); } }
  if (fruit) { ctx.font = '15px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(FRUITS[Math.min(level, 7)], FRUIT.x * TS + 9, FRUIT.y * TS + 10); }
  // mây giông
  for (const g of ghosts) { const p = g.st === 'roam' || g.st === 'eyes' ? rpos(g) : { x: g.fx, y: g.fy }; if (state === 'dying' && stateT < 1.2) continue; drawGhost(ctx, g, p); }
  drawPac(ctx);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 12px "Be Vietnam Pro",system-ui'; ctx.fillStyle = '#bfe6ff';
  for (const p of pops) ctx.fillText(String(p.text), p.x * TS + 9, p.y * TS + 9 - (1 - p.t) * 10);
  if (state === 'ready') { ctx.fillStyle = '#ffd166'; ctx.font = '800 15px "Be Vietnam Pro",system-ui'; ctx.fillText(stateT > 0 && level > 0 ? T('Màn ', 'Level ') + (level + 1) : T('Sẵn sàng!', 'Ready!'), W / 2, 11 * TS + 9); if (!auto && level === 0) { ctx.font = '600 11px "Be Vietnam Pro",system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(Hub.isTouch ? T('Vuốt hoặc bấm nút hướng để đi', 'Swipe or use the d-pad to move') : T('Bấm phím mũi tên để đi', 'Press an arrow key to start'), W / 2, 13 * TS + 9 + 8); } }
  if (state === 'clear') { ctx.fillStyle = '#ffd166'; ctx.font = '800 15px "Be Vietnam Pro",system-ui'; ctx.fillText(T('Qua màn!', 'Level clear!'), W / 2, 11 * TS + 9); }
  ctx.restore();
  // HUD
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = '800 16px "Be Vietnam Pro",system-ui'; ctx.fillText(String(score), 8, TOP / 2);
  ctx.textAlign = 'center'; ctx.font = '700 12px "Be Vietnam Pro",system-ui'; ctx.fillStyle = '#c9bff0'; ctx.fillText(T('Kỷ lục ', 'Best ') + Math.max(Hub.best(lb()) || 0, score), W / 2, TOP / 2);
  ctx.textAlign = 'right'; ctx.fillText(T('Màn ', 'Lv ') + (level + 1), W - 8, TOP / 2);
  const by = TOP + ROWS * TS + 13;
  for (let i = 0; i < Math.min(lives - (state === 'play' || state === 'eatpause' ? 0 : 0), 6); i++) drawBong(ctx, 14 + i * 20, by, 6, 0);
  ctx.font = '13px system-ui'; ctx.textAlign = 'right';
  ctx.fillText(FRUITS.slice(Math.max(0, level - 5), level + 1).join(''), W - 8, by);
}
function drawBong(ctx, x, y, r, sq) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1 + sq, 1 - sq);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(r * 0.3, -r * 1.05, r * 0.32, r * 0.55, 0.6, 0, 7); ctx.fill();
  ctx.restore();
}
function drawPac(ctx) {
  const p = rpos(pac), x = p.x * TS + 9, y = p.y * TS + 9;
  if (state === 'dying') { const k = Math.max(0, Math.min(1, (1.6 - stateT) / 1.2)); ctx.globalAlpha = 1 - k; drawBong(ctx, x, y - k * 12, 7 * (1 - k * 0.5), 0); ctx.globalAlpha = 1; return; }
  const bob = pac.moving ? Math.abs(Math.sin(tg * 14)) * 1.5 : 0;
  drawBong(ctx, x, y - bob, 7.5, pac.sq ? 0.15 : 0);
  const [dx, dy] = DIRS[pac.dir];
  ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - 2.5 + dx * 2, y - 1 - bob + dy * 2, 1.4, 0, 7); ctx.arc(x + 2.5 + dx * 2, y - 1 - bob + dy * 2, 1.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(x - 4.5, y + 2 - bob, 1.3, 0, 7); ctx.arc(x + 4.5, y + 2 - bob, 1.3, 0, 7); ctx.fill();
}
function drawGhost(ctx, g, p) {
  const x = p.x * TS + 9, y = p.y * TS + 9;
  const fr = g.fright, blink = fr && frightT < 2 && Math.floor(frightT * 6) % 2;
  if (g.st !== 'eyes') {
    ctx.fillStyle = fr ? (blink ? '#eef0f8' : '#5d6bd6') : GH[g.i].c;
    ctx.beginPath(); ctx.arc(x, y - 1, 7.5, Math.PI, 0); ctx.arc(x + 4, y + 2, 4, -Math.PI / 2, Math.PI / 2); ctx.lineTo(x - 4, y + 6);
    ctx.arc(x - 4, y + 2, 4, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 3, y - 5, 4, 0, 7); ctx.arc(x + 3, y - 6, 4.5, 0, 7); ctx.fill();
    // giọt mưa nhỏ dưới mây
    ctx.fillStyle = fr ? '#bfe6ff' : 'rgba(255,255,255,.65)'; const k = (tg * 3 + g.i) % 1; ctx.fillRect(x - 3, y + 6 + k * 4, 1.5, 2.5); ctx.fillRect(x + 2, y + 7 + ((k + 0.5) % 1) * 4, 1.5, 2.5);
  }
  if (fr && g.st !== 'eyes') { ctx.fillStyle = blink ? '#e8536f' : '#fff'; ctx.fillRect(x - 4, y - 3, 2, 2); ctx.fillRect(x + 2, y - 3, 2, 2); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 4, y + 2); ctx.lineTo(x - 2, y + 1); ctx.lineTo(x, y + 2); ctx.lineTo(x + 2, y + 1); ctx.lineTo(x + 4, y + 2); ctx.stroke(); return; }
  const [dx, dy] = DIRS[g.st === 'roam' || g.st === 'eyes' ? g.dir : 'down'];
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x - 3, y - 2, 2.6, 3.2, 0, 0, 7); ctx.ellipse(x + 3, y - 2, 2.6, 3.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#25214a'; ctx.beginPath(); ctx.arc(x - 3 + dx * 1.3, y - 2 + dy * 1.5, 1.4, 0, 7); ctx.arc(x + 3 + dx * 1.3, y - 2 + dy * 1.5, 1.4, 0, 7); ctx.fill();
}

// ---------- Điều khiển ----------
const KM = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
window.addEventListener('keydown', (e) => { const d = KM[e.code]; if (d) { e.preventDefault(); setWant(d); } });
let sw = null;
area.addEventListener('pointerdown', (e) => { sw = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
area.addEventListener('pointermove', (e) => {
  if (!sw || sw.id !== e.pointerId) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 22) { setWant(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); sw.x = e.clientX; sw.y = e.clientY; }
});
area.addEventListener('pointerup', () => { sw = null; });
setInterval(() => { try { const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!g) return; const b = (n) => g.buttons[n] && g.buttons[n].pressed; const ax = g.axes[0] || 0, ay = g.axes[1] || 0; const d = b(12) || ay < -0.5 ? 'up' : b(13) || ay > 0.5 ? 'down' : b(14) || ax < -0.5 ? 'left' : b(15) || ax > 0.5 ? 'right' : null; if (d && d !== want) setWant(d); } catch (e) { /* */ } }, 50);
Hub.on('restart', () => { Hub.music.stop(); newGame(); });
Hub.on('settings', drawDiff);
Hub.on('pause', () => Hub.music.stop());
Hub.on('resume', () => { if (state === 'play') Hub.music.start(126); });
newGame();
Hub.loop(update, render).start();
window.__mc = { st: () => ({ state, level, lives, score, dots: maze.dots.size + maze.suns.size, pac: { x: pac.x, y: pac.y }, ghosts: ghosts.map((g) => g.st + (g.fright ? '*' : '')) }), eatAll: () => { maze.dots.clear(); maze.suns.clear(); afterEat(); }, sun: () => frighten(), god: () => { lives = 99; } };
