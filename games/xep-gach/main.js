// Xếp Gạch Rơi – Canvas, vòng lặp bước thời gian cố định.
import { W, H, SHAPES, bag, emptyBoard, cells, fits, spawnPiece, tryMove, tryRotate, dropDistance, lock, LINE_SCORE, levelFor, gravity } from './logic.js';
import { fit16 } from './fit16.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const C = 24, PW = 116, LW = W * C + 10 + PW, LH = H * C;
const START = { easy: 1, normal: 4, hard: 8 };
const cv = document.getElementById('cv');
const view = fit16(cv, LW, LH, { top: document.querySelector('.app > .seg') });
let mode = Hub.get('mode', 'easy');
let board, cur, queue, hold, canHold, score, lines, level, fallT, lockT, lockMoves, over, clearAnim, holds, started;
let fx = [], pops = [], shake = 0, combo = -1, dropTrail = null; // hạt vỡ hàng, chữ nổi, rung màn, chuỗi xoá liên tiếp, vệt thả nhanh

let BG = null;
const COLORS = { I: '#7fd3c0', O: '#f6d27a', T: '#a996e6', S: '#9fd07e', Z: '#f094b5', J: '#86b4ee', L: '#f7b07f' };
const CB = { I: '#56b4e9', O: '#f0e442', T: '#cc79a7', S: '#009e73', Z: '#d55e00', J: '#0072b2', L: '#e69f00' };
const col = (k) => (Hub.settings.colorblind ? CB : COLORS)[k];

function refill() { while (queue.length < 7) queue.push(...bag()); }
function next() {
  refill();
  cur = spawnPiece(queue.shift());
  refill();
  canHold = true; lockT = 0; lockMoves = 0; fallT = 0;
  if (!fits(board, cur)) end();
}
function reset() {
  board = emptyBoard(); queue = []; hold = null; score = 0; lines = 0; level = START[mode];
  over = false; clearAnim = null; holds = 0; started = false; fx = []; pops = []; shake = 0; combo = -1; dropTrail = null;
  next();
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  Hub.started();
}
function end() {
  if (over) return;
  over = true; Hub.music.stop();
  Hub.gameOver({ score, mode, title: T('Chồng tới đỉnh rồi!', 'Stacked out!'), lines: [T('Hàng đã xóa', 'Rows cleared') + ': ' + lines + ' · ' + T('Cấp', 'Level') + ' ' + level] });
}
function begin() { if (!started) { started = true; Hub.music.start(120); } }

function moved() { if (dropDistance(board, cur) === 0 && lockMoves < 15) { lockT = 0; lockMoves++; } }
function act(fn) { if (over || clearAnim || Hub.paused) return; begin(); fn(); }
function move(dx) { act(() => { const n = tryMove(board, cur, dx, 0); if (n) { cur = n; moved(); Hub.sound.play('click'); } }); }
function rotate(dir) { act(() => { const n = tryRotate(board, cur, dir); if (n) { cur = n; moved(); Hub.sound.play('move'); } }); }
function soft() { act(() => { const n = tryMove(board, cur, 0, 1); if (n) { cur = n; score += 1; fallT = 0; } }); }
function hard() {
  act(() => { const d = dropDistance(board, cur); if (d > 1) dropTrail = { cells: cells(cur).map(([x, y]) => [x, y]), d, k: cur.k, t: 0.18 }; cur = { ...cur, y: cur.y + d }; score += d * 2; Hub.vibrate(15); if (!Hub.reducedMotion) shake = Math.max(shake, 2.5); settle(); });
}
function doHold() {
  act(() => {
    if (!canHold) { Hub.sound.play('error'); return; }
    const k = cur.k;
    if (hold) { cur = spawnPiece(hold); if (!fits(board, cur)) return end(); } else next();
    hold = k; canHold = false; holds++;
    if (holds >= 10) Hub.unlock('hold');
    Hub.sound.play('flag');
  });
}
function settle() {
  const res = lock(board, cur);
  if (res.topOut) return end();
  if (res.lines) {
    lines += res.lines;
    const before = level;
    level = levelFor(lines, START[mode]);
    score += LINE_SCORE[res.lines] * before;
    clearAnim = { rows: res.rows, t: Hub.reducedMotion ? 0 : 0.25 };
    combo++; const words = [null, T('Xoá 1 hàng', 'Single'), T('Xoá 2 hàng!', 'Double!'), T('Xoá 3 hàng!!', 'Triple!!'), T('BỐN HÀNG!!!', 'QUAD!!!')];
    pops.push({ s: words[res.lines] + (combo > 0 ? ' · ' + T('chuỗi ', 'combo ') + combo : ''), y: res.rows[0] * C, t: 0, big: res.lines >= 4 });
    if (!Hub.reducedMotion) { shake = Math.max(shake, res.lines * 2.2); for (const r of res.rows) for (let x = 0; x < W; x++) for (let k = 0; k < 2; k++) fx.push({ x: x * C + C / 2, y: r * C + C / 2, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 200, t: 0, life: 0.5 + Math.random() * 0.35, c: col(Object.keys(COLORS)[(x + k) % 7]) }); }
    if (combo > 0) score += 50 * combo * before;
    Hub.sound.play(res.lines === 4 ? 'bonus' : 'merge', res.lines * 3);
    Hub.vibrate(res.lines * 15);
    Hub.unlock('first');
    if (res.lines === 4) Hub.unlock('four');
    if (lines >= 40) Hub.unlock('l40');
    if (level >= 10) Hub.unlock('lv10');
    if (board.every((r) => r.every((c) => !c))) { Hub.unlock('clean'); score += 2000 * before; }
    if (level > before) Hub.toast('🚀 ' + T('Lên cấp ', 'Level ') + level);
  } else { Hub.sound.play('open'); combo = -1; }
  if (score >= 20000) Hub.unlock('s20k');
  next();
}

function update(dt) {
  shake = Math.max(0, shake - dt * 25); if (dropTrail) { dropTrail.t -= dt; if (dropTrail.t <= 0) dropTrail = null; }
  let j = 0; for (const f of fx) { f.t += dt; if (f.t >= f.life) continue; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 700 * dt; fx[j++] = f; } fx.length = j;
  j = 0; for (const q of pops) { q.t += dt; if (q.t < 1.1) pops[j++] = q; } pops.length = j;
  if (over) return;
  if (clearAnim) { clearAnim.t -= dt; if (clearAnim.t <= 0) clearAnim = null; return; }
  if (!started) return;
  fallT += dt;
  const g = gravity(level);
  while (fallT >= g) {
    fallT -= g;
    const n = tryMove(board, cur, 0, 1);
    if (n) cur = n; else break;
  }
  if (dropDistance(board, cur) === 0) { lockT += dt; if (lockT >= 0.5) settle(); }
  else lockT = 0;
}

function block(ctx, x, y, k, a = 1, s = C) {
  ctx.globalAlpha = a;
  ctx.fillStyle = col(k);
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 1, y + 1, s - 2, s - 2, 5) : ctx.rect(x + 1, y + 1, s - 2, s - 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x + 4, y + 4, s - 8, Math.max(2, s * 0.16));
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(x + 3, y + s - 3 - Math.max(2, s * 0.14), s - 6, Math.max(2, s * 0.14));
  if (Hub.settings.colorblind) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.font = `800 ${s * 0.45}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(k, x + s / 2, y + s / 2 + 1); }
  ctx.globalAlpha = 1;
}
function mini(ctx, k, x, y, s) {
  const cs = SHAPES[k][0];
  const minX = Math.min(...cs.map((c) => c[0])), maxX = Math.max(...cs.map((c) => c[0]));
  const minY = Math.min(...cs.map((c) => c[1])), maxY = Math.max(...cs.map((c) => c[1]));
  const ox = x + (PW - 20 - (maxX - minX + 1) * s) / 2, oy = y + (2 * s - (maxY - minY + 1) * s) / 2 + 4;
  for (const [cx, cy] of cs) block(ctx, ox + (cx - minX) * s, oy + (cy - minY) * s, k, canHold || k !== hold ? 1 : 0.4, s);
}
function render() {
  const ctx = view.ctx;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  ctx.fillStyle = dark ? '#1b1730' : '#fcf8f5'; ctx.fillRect(0, 0, LW, LH);
  ctx.save(); if (shake) ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);
  if (!BG || BG.dark !== dark) { BG = ctx.createLinearGradient(0, 0, 0, H * C); BG.addColorStop(0, dark ? '#1a1630' : '#2c2550'); BG.addColorStop(1, dark ? '#262046' : '#463d7a'); BG.dark = dark; }
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W * C, H * C);
  ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = 1; x < W; x++) { ctx.moveTo(x * C, 0); ctx.lineTo(x * C, H * C); }
  for (let y = 1; y < H; y++) { ctx.moveTo(0, y * C); ctx.lineTo(W * C, y * C); } ctx.stroke();
  if (dropTrail) { const a = dropTrail.t / 0.18; ctx.fillStyle = col(dropTrail.k); for (const [x, y] of dropTrail.cells) { const g = ctx.createLinearGradient(0, y * C, 0, (y + dropTrail.d) * C); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,' + (0.35 * a).toFixed(3) + ')'); ctx.fillStyle = g; ctx.fillRect(x * C + 3, y * C, C - 6, dropTrail.d * C); } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (board[y][x]) block(ctx, x * C, y * C, board[y][x]);
  if (clearAnim) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, clearAnim.t * 4)})`;
    for (const r of clearAnim.rows) ctx.fillRect(0, r * C, W * C, C);
  }
  if (cur && !over) {
    const gd = dropDistance(board, cur);
    for (const [x, y] of cells({ ...cur, y: cur.y + gd })) if (y >= 0) { ctx.strokeStyle = col(cur.k); ctx.lineWidth = 2; ctx.strokeRect(x * C + 3, y * C + 3, C - 6, C - 6); }
    for (const [x, y] of cells(cur)) if (y >= 0) block(ctx, x * C, y * C, cur.k);
  }
  for (const f of fx) { ctx.globalAlpha = 1 - f.t / f.life; ctx.fillStyle = f.c; ctx.fillRect(f.x - 3, f.y - 3, 6, 6); } ctx.globalAlpha = 1;
  for (const q of pops) { const k = q.t < 0.15 ? q.t / 0.15 : 1, a = q.t > 0.8 ? (1.1 - q.t) / 0.3 : 1; ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 ' + Math.round((q.big ? 24 : 17) * (0.6 + 0.4 * k)) + 'px "Be Vietnam Pro",system-ui'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(30,20,60,.8)'; const y = Math.max(20, q.y - q.t * 30); ctx.strokeText(q.s, W * C / 2, y); ctx.fillStyle = q.big ? '#ffd866' : '#fff'; ctx.fillText(q.s, W * C / 2, y); } ctx.globalAlpha = 1;
  ctx.restore();
  // bảng bên phải
  const px = W * C + 10, txt = dark ? '#f3effc' : '#352d5c', mut = dark ? '#bcb4d9' : '#655e85';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const box = (y, h) => { ctx.fillStyle = dark ? '#252040' : '#ffffff'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px, y, PW, h, 12) : ctx.rect(px, y, PW, h); ctx.fill(); };
  box(0, 70); ctx.fillStyle = mut; ctx.font = '700 12px "Be Vietnam Pro",system-ui'; ctx.fillText(T('GIỮ', 'HOLD'), px + 10, 17);
  if (hold) mini(ctx, hold, px + 10, 22, 18);
  box(78, 176); ctx.fillStyle = mut; ctx.fillText(T('TIẾP THEO', 'NEXT'), px + 10, 95);
  queue.slice(0, 3).forEach((k, i) => mini(ctx, k, px + 10, 100 + i * 50, i ? 15 : 18));
  box(262, 218);
  const stat = (label, v, y) => { ctx.fillStyle = mut; ctx.font = '700 12px "Be Vietnam Pro",system-ui'; ctx.fillText(label, px + 10, y); ctx.fillStyle = txt; ctx.font = '800 20px "Be Vietnam Pro",system-ui'; ctx.fillText(String(v), px + 10, y + 22); };
  stat(T('ĐIỂM', 'SCORE'), score, 284); stat(T('CẤP', 'LEVEL'), level, 334); stat(T('HÀNG', 'ROWS'), lines, 384);
  stat(T('KỶ LỤC', 'BEST'), Math.max(score, Hub.best(mode) || 0), 434);
  if (!started && !over) {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, H * C / 2 - 40, W * C, 80);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '800 20px "Be Vietnam Pro",system-ui';
    ctx.fillText(T('Sẵn sàng?', 'Ready?'), W * C / 2, H * C / 2 - 6);
    ctx.font = '400 13px "Be Vietnam Pro",system-ui';
    ctx.fillText(Hub.isTouch ? T('Chạm, kéo hoặc bấm nút để bắt đầu', 'Tap, drag or press a button to start') : T('Bấm phím mũi tên để bắt đầu', 'Press an arrow key to start'), W * C / 2, H * C / 2 + 18);
  }
}

Hub.input.onDir((d) => { if (d === 'left') move(-1); else if (d === 'right') move(1); else if (d === 'down') soft(); else rotate(1); });
Hub.input.onAction((a) => { if (a === 'a') hard(); else doHold(); });
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyZ') rotate(-1);
  else if (e.code === 'KeyC') doHold();
});
// cử chỉ chạm trên bàn: kéo ngang = dời từng ô, vuốt nhanh xuống = thả, kéo chậm xuống = rơi nhanh, chạm = xoay (chạm nửa trái xoay ngược)
let gest = null;
cv.style.touchAction = 'none';
cv.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; e.preventDefault(); const r = cv.getBoundingClientRect(); gest = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, t0: performance.now(), moved: false, cell: r.width / LW * C, left: e.clientX - r.left < r.width * (W * C / LW) * 0.35 }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } });
cv.addEventListener('pointermove', (e) => { const g = gest; if (!g || e.pointerId !== g.id) return; const step = g.cell * 0.9;
  while (e.clientX - g.lx > step) { move(1); g.lx += step; g.moved = true; } while (g.lx - e.clientX > step) { move(-1); g.lx -= step; g.moved = true; }
  while (e.clientY - g.ly > step && Math.abs(e.clientY - g.y0) > Math.abs(e.clientX - g.x0)) { soft(); g.ly += step; g.moved = true; } });
cv.addEventListener('pointerup', (e) => { const g = gest; gest = null; if (!g || e.pointerId !== g.id) return; const dt = performance.now() - g.t0, dy = e.clientY - g.y0, dx = e.clientX - g.x0;
  if (dy > g.cell * 2 && dt < 260 && dy > Math.abs(dx) * 1.5) return hard();
  if (dy < -g.cell * 2 && dt < 300 && -dy > Math.abs(dx) * 1.5) return doHold();
  if (!g.moved && Math.hypot(dx, dy) < g.cell * 0.6) rotate(g.left ? -1 : 1); });
cv.addEventListener('pointercancel', () => { gest = null; });
Hub.input.pad({ dpad: true, repeat: ['left', 'right', 'down'], buttons: [{ id: 'b', label: T('GIỮ', 'HOLD') }, { id: 'a', label: T('THẢ', 'DROP') }] });
Hub.on('restart', reset);
Hub.on('pause', () => Hub.music.stop());
Hub.on('resume', () => { if (started && !over) Hub.music.start(120); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); Hub.music.stop(); b.blur(); reset(); }; });
function labels() {
  const m = { easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
}
Hub.on('settings', labels);
labels();
reset();
Hub.loop(update, render).start();
