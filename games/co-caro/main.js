// Cờ Caro – giao diện Canvas. Máy suy nghĩ trong Web Worker (ai.js).
import { N, emptyBoard, winLine, isFull, bestMove } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const CS = 32, SIZE = N * CS;
const cv = document.getElementById('cv');
const turnEl = document.getElementById('turn');
const undoBtn = document.getElementById('undo');
const view = Hub.fitCanvas(cv, SIZE, SIZE);

let mode = Hub.get('mode', 'easy');
let board, turn, moves, over, win, thinking, preview = -1, hover = -1, usedUndo, reqId = 0;

// Web Worker cho AI; nếu trình duyệt không hỗ trợ module worker thì tính ở luồng chính.
let worker = null;
try {
  worker = new Worker(new URL('./ai.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => { if (e.data.id === reqId) aiPlay(e.data.move); };
  worker.onerror = () => { worker = null; };
} catch (e) { worker = null; }

function reset() {
  board = emptyBoard(); turn = 1; moves = []; over = false; win = null; thinking = false; preview = -1; usedUndo = false;
  reqId++;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  Hub.started();
  status(); persist();
}
function vsAI() { return mode !== 'duo'; }
function status() {
  if (over) turnEl.textContent = win ? (turn === 1 ? '❌ ' : '⭕ ') + T('thắng!', 'wins!') : T('Hòa', 'Draw');
  else if (thinking) turnEl.textContent = '🤔 ' + T('Máy đang nghĩ…', 'CPU thinking…');
  else if (vsAI()) turnEl.textContent = '❌ ' + T('Lượt của bạn', 'Your turn');
  else turnEl.textContent = (turn === 1 ? '❌ X' : '⭕ O') + ' – ' + T('đến lượt', 'to move');
  undoBtn.disabled = !moves.length || thinking || over;
}

function place(i) {
  board[i] = turn; moves.push(i); preview = -1;
  Hub.sound.play(turn === 1 ? 'click' : 'open');
  const line = winLine(board, i);
  if (line) { win = line; over = true; finish(); return; }
  if (isFull(board)) { over = true; finish(); return; }
  turn = 3 - turn;
  status(); persist();
  if (vsAI() && turn === 2) think();
}
function think() {
  thinking = true; status();
  const id = ++reqId;
  if (worker) worker.postMessage({ board, me: 2, level: mode, id });
  else setTimeout(() => { if (id === reqId) aiPlay(bestMove(board, 2, mode)); }, 30);
}
function aiPlay(i) {
  if (!thinking || over) return;
  // chờ tối thiểu một chút cho tự nhiên
  setTimeout(() => { thinking = false; if (!over && board[i] === 0) place(i); }, 250);
}
function finish() {
  status(); Hub.clearSave();
  const myMoves = Math.ceil(moves.length / 2);
  if (!vsAI()) {
    Hub.unlock('duo');
    Hub.gameOver({ won: true, record: false, title: win ? (turn === 1 ? 'X ' : 'O ') + T('thắng!', 'wins!') : T('Hòa!', 'Draw!'), lines: [T('Số nước', 'Moves') + ': ' + moves.length], delay: 1000 });
    return;
  }
  if (win && turn === 1) {
    Hub.unlock(mode);
    if (myMoves <= 12) Hub.unlock('quick');
    if (mode === 'hard' && !usedUndo) Hub.unlock('noundo');
    const w = (Hub.get('wins', 0) || 0) + 1; Hub.set('wins', w); if (w >= 10) Hub.unlock('wins10');
    Hub.gameOver({ won: true, score: myMoves, mode, lower: true, format: (v) => v + ' ' + T('nước', 'moves'), title: T('Bạn thắng!', 'You win!'), delay: 1000 });
  } else {
    Hub.gameOver({ won: false, record: false, title: win ? T('Máy thắng rồi!', 'The CPU wins!') : T('Hòa!', 'Draw!'), lines: [T('Thử lại hoặc chọn mức dễ hơn nhé.', 'Try again or pick an easier level.')], delay: 1000 });
  }
}
function undo() {
  if (!moves.length || thinking || over) return;
  const n = vsAI() ? Math.min(2, moves.length) : 1;
  for (let k = 0; k < n; k++) board[moves.pop()] = 0;
  if (!vsAI()) turn = 3 - turn; else turn = 1;
  usedUndo = true; preview = -1;
  Hub.sound.play('move'); status(); persist();
}

function cellAt(e) {
  const r = cv.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / r.width * N), y = Math.floor((e.clientY - r.top) / r.height * N);
  return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1;
}
cv.addEventListener('pointerdown', (e) => {
  if (over || thinking || Hub.paused) return;
  if (vsAI() && turn !== 1) return;
  const i = cellAt(e);
  if (i < 0 || board[i]) return;
  if (e.pointerType === 'mouse' || preview === i) place(i);
  else { preview = i; Hub.sound.play('click'); }
});
cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hover = cellAt(e); });
cv.addEventListener('pointerleave', () => { hover = -1; });

// nét vẽ tay: bóng mực mờ phía dưới + nét chính; k (0..1) = tiến độ nét khi vừa đánh (vẽ dần như bút)
function drawMark(ctx, i, p, alpha = 1, k = 1) {
  const x = (i % N) * CS + CS / 2, y = Math.floor(i / N) * CS + CS / 2, r = CS * 0.3;
  ctx.globalAlpha = alpha; ctx.lineCap = 'round';
  const col = p === 1 ? (Hub.settings.colorblind ? '#d55e00' : '#e0679a') : (Hub.settings.colorblind ? '#0072b2' : '#6c58bf');
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? col : 'rgba(40,30,80,.13)'; ctx.lineWidth = pass ? 4.6 : 5; const o = pass ? 0 : 1.6;
    ctx.beginPath();
    if (p === 1) { const a = Math.min(1, k * 2), b = Math.max(0, k * 2 - 1); ctx.moveTo(x - r, y - r + o); ctx.lineTo(x - r + 2 * r * a, y - r + 2 * r * a + o); if (b > 0) { ctx.moveTo(x + r, y - r + o); ctx.lineTo(x + r - 2 * r * b, y - r + 2 * r * b + o); } }
    else ctx.arc(x, y + o, r, -Math.PI / 2, -Math.PI / 2 + 6.2832 * k);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
let lastSig = '', placedAt = 0, rz = 0;
if (window.ResizeObserver) new ResizeObserver(() => rz++).observe(cv.parentElement); addEventListener('resize', () => rz++);
function render() {
  const ctx = view.ctx, now = performance.now();
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  // chỉ vẽ lại khi có thay đổi hoặc đang có hoạt ảnh (đỡ tốn pin)
  const sig = moves.length + '|' + hover + '|' + preview + '|' + over + '|' + thinking + '|' + dark + '|' + view.scale + '|' + rz + '|' + Hub.settings.colorblind + '|' + (win ? win.length : 0);
  if (sig !== lastSig) { if (moves.length && !lastSig.startsWith(moves.length + '|')) placedAt = now; lastSig = sig; }
  else if (now - placedAt > 260 && !win) return;
  ctx.fillStyle = dark ? '#252040' : '#fffdf6'; ctx.fillRect(0, 0, SIZE, SIZE);
  // giấy ô li: đường kẻ rõ, mỗi 5 ô đậm hơn và có chấm sao ở giữa để dễ ước lượng vị trí
  for (let k = 1; k < N; k++) {
    const major = k % 5 === 0;
    ctx.strokeStyle = dark ? (major ? '#5a4f8c' : '#3d3562') : (major ? '#b8c1dc' : '#d7ddee'); ctx.lineWidth = major ? 1.4 : 1;
    ctx.beginPath(); ctx.moveTo(k * CS, 0); ctx.lineTo(k * CS, SIZE); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, k * CS); ctx.lineTo(SIZE, k * CS); ctx.stroke();
  }
  ctx.fillStyle = dark ? '#6d62a3' : '#b3bad6';
  for (const cx of [3, Math.floor(N / 2), N - 4]) for (const cy of [3, Math.floor(N / 2), N - 4]) { ctx.beginPath(); ctx.arc((cx + 0.5) * CS, (cy + 0.5) * CS, 2.2, 0, 7); ctx.fill(); }
  if (moves.length) {
    const last = moves[moves.length - 1];
    ctx.fillStyle = dark ? 'rgba(244,212,138,.18)' : 'rgba(253,227,160,.6)';
    ctx.fillRect((last % N) * CS + 1, Math.floor(last / N) * CS + 1, CS - 2, CS - 2);
  }
  if (win) {
    ctx.fillStyle = 'rgba(143,216,182,.45)';
    for (const i of win) ctx.fillRect((i % N) * CS + 1, Math.floor(i / N) * CS + 1, CS - 2, CS - 2);
  }
  const lastI = moves.length ? moves[moves.length - 1] : -1, kk = Math.min(1, (now - placedAt) / 220);
  for (let i = 0; i < N * N; i++) if (board[i]) drawMark(ctx, i, board[i], 1, i === lastI ? kk : 1);
  if (win && win.length > 1) {
    // gạch nối dãy thắng
    const pts = win.map((i) => [(i % N) * CS + CS / 2, Math.floor(i / N) * CS + CS / 2]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const a = pts[0], b = pts[pts.length - 1];
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(46,196,182,' + (0.7 + 0.25 * Math.sin(now / 160)).toFixed(3) + ')'; ctx.lineWidth = 6 + 1.5 * Math.sin(now / 160);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  const ghost = preview >= 0 ? preview : hover;
  if (!over && !thinking && ghost >= 0 && !board[ghost] && (!vsAI() || turn === 1)) {
    drawMark(ctx, ghost, turn, 0.35);
    if (preview >= 0) { ctx.strokeStyle = '#2ec4b6'; ctx.lineWidth = 2; ctx.strokeRect((preview % N) * CS + 2, Math.floor(preview / N) * CS + 2, CS - 4, CS - 4); }
  }
}

function persist() {
  if (over) return;
  Hub.save({ mode, moves, usedUndo });
}

undoBtn.onclick = undo;
window.addEventListener('keydown', (e) => { if (e.code === 'KeyU') undo(); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); reset(); }; });
Hub.on('restart', reset);
function labels() {
  const m = { easy: T('Máy dễ', 'CPU easy'), medium: T('Máy vừa', 'CPU medium'), hard: T('Máy khó', 'CPU hard'), duo: '👥 ' + T('2 người', '2 players') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
  document.querySelector('[data-t="undo"]').textContent = T('Đi lại', 'Undo');
  if (board) status();
}
Hub.on('settings', labels);
labels();

const saved = Hub.load();
if (saved && Array.isArray(saved.moves) && saved.moves.length) {
  mode = saved.mode || mode;
  reset();
  saved.moves.forEach((i, k) => { board[i] = k % 2 ? 2 : 1; });
  moves = saved.moves.slice(); usedUndo = !!saved.usedUndo;
  turn = moves.length % 2 ? 2 : 1;
  status();
  if (vsAI() && turn === 2) think();
} else reset();

(function frame() { render(); requestAnimationFrame(frame); })();
