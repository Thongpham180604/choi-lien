// Xếp Gạch Rơi – Canvas, vòng lặp bước thời gian cố định.
import { W, H, SHAPES, bag, emptyBoard, cells, fits, spawnPiece, tryMove, tryRotate, dropDistance, lock, LINE_SCORE, levelFor, gravity } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const C = 24, PW = 116, LW = W * C + 10 + PW, LH = H * C;
const START = { easy: 1, normal: 4, hard: 8 };
const cv = document.getElementById('cv');
const view = Hub.fitCanvas(cv, LW, LH);
let mode = Hub.get('mode', 'easy');
let board, cur, queue, hold, canHold, score, lines, level, fallT, lockT, lockMoves, over, clearAnim, holds, started;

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
  over = false; clearAnim = null; holds = 0; started = false;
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
  act(() => { const d = dropDistance(board, cur); cur = { ...cur, y: cur.y + d }; score += d * 2; Hub.vibrate(15); settle(); });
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
    Hub.sound.play(res.lines === 4 ? 'bonus' : 'merge', res.lines * 3);
    Hub.vibrate(res.lines * 15);
    Hub.unlock('first');
    if (res.lines === 4) Hub.unlock('four');
    if (lines >= 40) Hub.unlock('l40');
    if (level >= 10) Hub.unlock('lv10');
    if (board.every((r) => r.every((c) => !c))) { Hub.unlock('clean'); score += 2000 * before; }
    if (level > before) Hub.toast('🚀 ' + T('Lên cấp ', 'Level ') + level);
  } else Hub.sound.play('open');
  if (score >= 20000) Hub.unlock('s20k');
  next();
}

function update(dt) {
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
  ctx.fillStyle = dark ? '#211c38' : '#3a3264'; ctx.fillRect(0, 0, W * C, H * C);
  ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
  for (let x = 1; x < W; x++) { ctx.beginPath(); ctx.moveTo(x * C, 0); ctx.lineTo(x * C, H * C); ctx.stroke(); }
  for (let y = 1; y < H; y++) { ctx.beginPath(); ctx.moveTo(0, y * C); ctx.lineTo(W * C, y * C); ctx.stroke(); }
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
    ctx.fillText(Hub.isTouch ? T('Bấm một nút để bắt đầu', 'Press any button to start') : T('Bấm phím mũi tên để bắt đầu', 'Press an arrow key to start'), W * C / 2, H * C / 2 + 18);
  }
}

Hub.input.onDir((d) => { if (d === 'left') move(-1); else if (d === 'right') move(1); else if (d === 'down') soft(); else rotate(1); });
Hub.input.onAction((a) => { if (a === 'a') hard(); else doHold(); });
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyZ') rotate(-1);
  else if (e.code === 'KeyC') doHold();
});
cv.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') rotate(1); });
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
