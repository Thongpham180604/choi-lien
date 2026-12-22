// Cờ Caro – giao diện Canvas. Máy suy nghĩ trong Web Worker (ai.js).
import { N, emptyBoard, winLine, isFull, bestMove } from './logic.js';
import { netGame, netOk } from './online.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const CS = 32, SIZE = N * CS;
const cv = document.getElementById('cv');
const turnEl = document.getElementById('turn');
const undoBtn = document.getElementById('undo');
const view = Hub.fitCanvas(cv, SIZE, SIZE);

let mode = Hub.get('mode', 'easy'); if (mode === 'online') mode = 'easy';
let board, turn, moves, over, win, thinking, preview = -1, hover = -1, usedUndo, reqId = 0;

// Web Worker cho AI; nếu trình duyệt không hỗ trợ module worker thì tính ở luồng chính.
let worker = null;
try {
  worker = new Worker(new URL('./ai.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => { if (e.data.id === reqId) aiPlay(e.data.move); };
  worker.onerror = () => { worker = null; };
} catch (e) { worker = null; }

// [w22] Online mỗi người một máy
const NET = netGame({
  start() { reset(); },
  forfeit() { over = true; },
  play(i) { if (over || !(i >= 0 && i < N * N) || board[i]) return false; place(i); return true; },
  turn: () => turn, over: () => over,
  state: () => ({ board, turn, moves, over, win }),
  load(st) { board = st.board.slice(); turn = st.turn; moves = st.moves.slice(); over = st.over; win = st.win; preview = -1; status(); },
  names: (p) => (p === 1 ? '❌ X' : '⭕ O'),
  status(h) { turnEl.innerHTML = h; },
  quit() { mode = Hub.get('mode', 'easy'); if (mode === 'online') mode = 'easy'; reset(); }
});
function reset() {
  board = emptyBoard(); turn = 1; moves = []; over = false; win = null; thinking = false; preview = -1; usedUndo = false;
  reqId++;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === (NET.on ? 'online' : mode)));
  Hub.started();
  status(); persist();
}
function vsAI() { return !NET.on && mode !== 'duo'; }
function status() {
  if (NET.on) { undoBtn.disabled = true; if (!over) NET.say(); return; }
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
  if (NET.on) { NET.end(win ? turn : 3, [T('Số nước', 'Moves') + ': ' + moves.length]); return; }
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
  if (NET.on) return;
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
  if (NET.on && !NET.mine()) return;
  const i = cellAt(e);
  if (i < 0 || board[i]) return;
  if (e.pointerType === 'mouse' || preview === i) { place(i); NET.moved(i); }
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
let PAPER = null;
function render() {
  const ctx = view.ctx, now = performance.now();
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  // chỉ vẽ lại khi có thay đổi hoặc đang có hoạt ảnh (đỡ tốn pin)
  const sig = moves.length + '|' + hover + '|' + preview + '|' + over + '|' + thinking + '|' + dark + '|' + view.scale + '|' + rz + '|' + Hub.settings.colorblind + '|' + (win ? win.length : 0);
  if (sig !== lastSig) { if (moves.length && !lastSig.startsWith(moves.length + '|')) placedAt = now; lastSig = sig; }
  else if (now - placedAt > 260 && !win) return;
  // [w20 g1] mặt bàn giấy vẽ sẵn: giấy ngà có vân, viền tối mép, lưới ô li đậm mỗi 5 ô, chấm sao – dán lại bằng một lệnh vẽ
  const kk0 = Math.min(3, Math.max(1, Math.ceil(view.scale))), bk = dark + '|' + kk0 + '|' + N;
  if (!PAPER || PAPER.k !== bk) { const c = document.createElement('canvas'); c.width = c.height = Math.ceil(SIZE * kk0); const g = c.getContext('2d'); g.scale(kk0, kk0); PAPER = { k: bk, c };
    let gr = g.createRadialGradient(SIZE / 2, SIZE * 0.4, SIZE * 0.1, SIZE / 2, SIZE / 2, SIZE * 0.75); gr.addColorStop(0, dark ? '#2c2650' : '#fffdf5'); gr.addColorStop(1, dark ? '#1c1836' : '#f3ead3'); g.fillStyle = gr; g.fillRect(0, 0, SIZE, SIZE);
    let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 500; i++) { g.fillStyle = dark ? 'rgba(255,255,255,.025)' : 'rgba(150,120,60,.05)'; g.fillRect(rnd() * SIZE, rnd() * SIZE, 1 + rnd() * 2, 1); }
    for (let k = 1; k < N; k++) { const major = k % 5 === 0; g.strokeStyle = dark ? (major ? '#5a4f8c' : '#3a335e') : (major ? '#a9b4d6' : '#d5dbec'); g.lineWidth = major ? 1.4 : 1; g.beginPath(); g.moveTo(k * CS, 0); g.lineTo(k * CS, SIZE); g.moveTo(0, k * CS); g.lineTo(SIZE, k * CS); g.stroke(); }
    g.fillStyle = dark ? '#6d62a3' : '#9ea8cc'; for (const cx of [3, Math.floor(N / 2), N - 4]) for (const cy of [3, Math.floor(N / 2), N - 4]) { g.beginPath(); g.arc((cx + 0.5) * CS, (cy + 0.5) * CS, 2.6, 0, 7); g.fill(); }
    gr = g.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.45, SIZE / 2, SIZE / 2, SIZE * 0.74); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, dark ? 'rgba(0,0,0,.35)' : 'rgba(120,90,40,.14)'); g.fillStyle = gr; g.fillRect(0, 0, SIZE, SIZE); }
  ctx.drawImage(PAPER.c, 0, 0, SIZE, SIZE);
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
  if (!over && !thinking && ghost >= 0 && !board[ghost] && (NET.on ? NET.mine() : !vsAI() || turn === 1)) {
    drawMark(ctx, ghost, turn, 0.35);
    if (preview >= 0) { ctx.strokeStyle = '#2ec4b6'; ctx.lineWidth = 2; ctx.strokeRect((preview % N) * CS + 2, Math.floor(preview / N) * CS + 2, CS - 4, CS - 4); }
  }
}

function persist() {
  if (over || NET.on) return;
  Hub.save({ mode, moves, usedUndo });
}

undoBtn.onclick = undo;
window.addEventListener('keydown', (e) => { if (e.code === 'KeyU') undo(); });
if (netOk()) { const seg = document.querySelector('[data-mode="duo"]'); if (seg) seg.insertAdjacentHTML('afterend', '<button data-mode="online">🌐 Online</button>'); }
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { if (b.dataset.mode === 'online') { if (!NET.on) { document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x === b)); NET.pick(() => document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.mode === mode))); } return; } if (NET.on) NET.quit(true); mode = b.dataset.mode; Hub.set('mode', mode); reset(); }; });
Hub.on('restart', () => { if (!NET.again()) reset(); });
window.__nt = { net: NET, moves: () => board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0), apply(i) { place(i); NET.moved(i); }, get over() { return over; }, state: () => NET.on && JSON.stringify([board, turn, over]) };
function labels() {
  const m = { easy: T('Máy dễ', 'CPU easy'), medium: T('Máy vừa', 'CPU medium'), hard: T('Máy khó', 'CPU hard'), duo: '👥 ' + T('2 người', '2 players'), online: '🌐 Online' };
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
