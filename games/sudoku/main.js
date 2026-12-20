// Sudoku – giao diện DOM.
import { generate, conflicts, isSolved, PEERS } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
Hub.textInput = true; // phím P dùng cho bút chì
const gridEl = document.getElementById('grid');
const padEl = document.getElementById('pad');
const timeEl = document.getElementById('time');
const missEl = document.getElementById('miss');
const checkBtn = document.getElementById('check');
const pencilBtn = document.getElementById('pencil');

let st = null; // { mode, day, puzzle, solution, grid, notes, time, misses, hints, history }
let sel = -1, pencil = false, check = Hub.get('check', true), cellEls = [], padBtns = [], running = false, lastT = 0, done = false;

function fmt(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

function build() {
  gridEl.innerHTML = '';
  cellEls = new Array(81);
  for (let b = 0; b < 9; b++) {
    const box = document.createElement('div'); box.className = 'box';
    for (let k = 0; k < 9; k++) {
      const r = Math.floor(b / 3) * 3 + Math.floor(k / 3), c = (b % 3) * 3 + (k % 3), i = r * 9 + c;
      const e = document.createElement('div'); e.className = 'cell'; e.dataset.i = i; e.setAttribute('role', 'button'); 
      box.appendChild(e); cellEls[i] = e;
    }
    gridEl.appendChild(box);
  }
  padEl.innerHTML = '';
  padBtns = [];
  for (let v = 1; v <= 9; v++) {
    const b = document.createElement('button'); b.dataset.v = v; b.innerHTML = v + '<small></small>';
    padEl.appendChild(b); padBtns[v] = b;
  }
}

function newGame(mode) {
  mode = mode || (st && st.mode) || Hub.get('mode', 'easy');
  Hub.set('mode', mode);
  let g;
  if (mode === 'daily') g = generate('medium', Hub.daily.rng());
  else g = generate(mode);
  st = { mode, day: Hub.daily.key, puzzle: g.puzzle, solution: g.solution, grid: g.puzzle.slice(), notes: new Array(81).fill(0), time: 0, misses: 0, hints: 0, history: [] };
  if (mode === 'daily' && Hub.daily.done()) Hub.toast('📅 ' + T('Bạn đã giải đề hôm nay. Chơi lại để luyện tập.', 'Already solved today. Replay for practice.'));
  start();
}
function start() {
  sel = st.grid.findIndex((v) => !v);
  done = false; running = true; lastT = performance.now();
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === st.mode));
  Hub.started();
  render(); persist();
}

function render() {
  const bad = check ? new Set([...conflicts(st.grid)].filter((i) => !st.puzzle[i])) : new Set();
  if (check) for (let i = 0; i < 81; i++) if (st.grid[i] && !st.puzzle[i] && st.grid[i] !== st.solution[i]) bad.add(i);
  const sv = sel >= 0 ? st.grid[sel] : 0;
  const peers = sel >= 0 ? new Set(PEERS[sel]) : new Set();
  const counts = new Array(10).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = st.grid[i], e = cellEls[i];
    if (v) counts[v]++;
    let cls = 'cell';
    if (st.puzzle[i]) cls += ' given';
    if (i === sel) cls += ' sel';
    else if (sv && v === sv) cls += ' same';
    else if (peers.has(i)) cls += ' peer';
    if (bad.has(i)) cls += ' bad';
    if (v && !st.puzzle[i] && e.dataset.v !== String(v)) cls += ' new'; e.dataset.v = v || '';
    e.className = cls;
    if (v) { e.textContent = v; e.setAttribute('aria-label', String(v)); }
    else if (st.notes[i]) {
      let h = '<div class="notes">';
      for (let n = 1; n <= 9; n++) h += '<span>' + (st.notes[i] & (1 << n) ? n : '') + '</span>';
      e.innerHTML = h + '</div>';
      e.setAttribute('aria-label', T('ghi chú', 'notes'));
    } else { e.textContent = ''; e.setAttribute('aria-label', T('trống', 'empty')); }
  }
  for (let v = 1; v <= 9; v++) { padBtns[v].disabled = counts[v] >= 9; padBtns[v].querySelector('small').textContent = 9 - counts[v] || ''; }
  missEl.textContent = st.misses;
  checkBtn.setAttribute('aria-pressed', check);
  pencilBtn.setAttribute('aria-pressed', pencil);
}

function input(v) {
  if (done || sel < 0 || st.puzzle[sel] || Hub.paused) return;
  const prev = { i: sel, v: st.grid[sel], n: st.notes[sel] };
  if (pencil && v) {
    if (st.grid[sel]) return;
    st.history.push(prev);
    st.notes[sel] ^= 1 << v;
    Hub.sound.play('click');
  } else {
    if (st.grid[sel] === v) return;
    st.history.push(prev);
    st.grid[sel] = v; st.notes[sel] = 0;
    if (v) {
      // xóa ghi chú trùng ở các ô liên quan
      for (const j of PEERS[sel]) st.notes[j] &= ~(1 << v);
      if (v !== st.solution[sel] && check) { st.misses++; Hub.sound.play('error'); Hub.vibrate(40); }
      else Hub.sound.play('open');
    }
  }
  if (st.history.length > 200) st.history.shift();
  render(); persist();
  if (isSolved(st.grid, st.solution)) win();
}
function undo() {
  const h = st.history.pop(); if (!h || done) return;
  st.grid[h.i] = h.v; st.notes[h.i] = h.n; sel = h.i;
  render(); persist(); Hub.sound.play('move');
}
function hint() {
  if (done) return;
  let i = sel >= 0 && !st.grid[sel] ? sel : -1;
  if (i < 0 || st.grid[i] === st.solution[i]) {
    const empty = [];
    for (let k = 0; k < 81; k++) if (st.grid[k] !== st.solution[k]) empty.push(k);
    if (!empty.length) return;
    i = empty[Math.floor(Math.random() * empty.length)];
  }
  st.history.push({ i, v: st.grid[i], n: st.notes[i] });
  st.grid[i] = st.solution[i]; st.notes[i] = 0; st.hints++; st.time += 30; sel = i;
  Hub.toast('💡 +30s');
  render(); persist();
  if (isSolved(st.grid, st.solution)) win();
}

function win() {
  done = true; running = false;
  Hub.clearSave();
  const secs = Math.max(1, Math.round(st.time));
  cellEls.forEach((e, i) => { if (!Hub.reducedMotion) { e.style.animationDelay = ((Math.floor(i / 9) + (i % 9)) * 0.03) + 's'; e.classList.add('win'); } });
  const lv = st.mode === 'daily' ? 'medium' : st.mode;
  Hub.unlock(lv);
  if (lv !== 'easy' && !st.misses && !st.hints) Hub.unlock('clean');
  if (lv === 'medium' && secs < 360) Hub.unlock('fast');
  let share = null;
  if (st.mode === 'daily') {
    Hub.unlock('daily');
    if (!Hub.daily.done()) Hub.daily.complete({ time: secs });
    const row = (n) => '🟩'.repeat(Math.max(0, 5 - n)) + '🟥'.repeat(Math.min(5, n));
    share = `GameGame · Sudoku ${T('hằng ngày', 'daily')} ${Hub.daily.label()}\n${row(st.misses)}\n⏱ ${fmt(secs)} · ❌ ${st.misses} · 💡 ${st.hints}`;
  }
  Hub.gameOver({ won: true, score: secs, mode: st.mode, lower: true, format: fmt, title: T('Giải xong!', 'Solved!'),
    lines: [T('Lỗi', 'Mistakes') + ': ' + st.misses + ' · ' + T('Gợi ý', 'Hints') + ': ' + st.hints], share, delay: 900 });
}

function persist() {
  if (done) return;
  Hub.save({ mode: st.mode, day: st.day, puzzle: st.puzzle.join(''), solution: st.solution.join(''), grid: st.grid.join(''), notes: st.notes, time: st.time, misses: st.misses, hints: st.hints });
}

// đồng hồ
function tick() {
  const now = performance.now();
  if (running && !Hub.paused && !done && !document.hidden) { st.time += (now - lastT) / 1000; timeEl.textContent = fmt(st.time); }
  lastT = now;
}
setInterval(tick, 250);
setInterval(() => { if (!done && st) persist(); }, 5000);

// sự kiện
gridEl.addEventListener('pointerdown', (e) => { const c = e.target.closest('.cell'); if (!c) return; sel = +c.dataset.i; render(); });
padEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) input(+b.dataset.v); });
document.getElementById('erase').onclick = () => input(0);
document.getElementById('undo').onclick = undo;
document.getElementById('hint').onclick = hint;
pencilBtn.onclick = () => { pencil = !pencil; render(); };
checkBtn.onclick = () => { check = !check; Hub.set('check', check); render(); };
Hub.input.onDir((d) => {
  if (sel < 0) sel = 0;
  const r = Math.floor(sel / 9), c = sel % 9;
  if (d === 'up') sel = ((r + 8) % 9) * 9 + c; else if (d === 'down') sel = ((r + 1) % 9) * 9 + c;
  else if (d === 'left') sel = r * 9 + (c + 8) % 9; else sel = r * 9 + (c + 1) % 9;
  render();
});
window.addEventListener('keydown', (e) => {
  if (/^Digit[1-9]$|^Numpad[1-9]$/.test(e.code)) input(+e.code.slice(-1));
  else if (e.code === 'Backspace' || e.code === 'Delete' || e.code === 'Digit0') input(0);
  else if (e.code === 'KeyP') { pencil = !pencil; render(); }
  else if (e.code === 'KeyU') undo();
  else if (e.code === 'KeyH') hint();
});
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => newGame(b.dataset.mode); });
Hub.on('restart', () => newGame());
Hub.on('resume', () => { lastT = performance.now(); });
function labels() {
  const L = { check: T('Kiểm tra lỗi', 'Check'), pencil: T('Bút chì', 'Pencil'), erase: T('Xóa', 'Erase'), undo: T('Hoàn tác', 'Undo'), hint: T('Gợi ý', 'Hint') };
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = L[e.dataset.t]; });
  const m = { easy: T('Dễ', 'Easy'), medium: T('Vừa', 'Medium'), hard: T('Khó', 'Hard'), expert: T('Rất khó', 'Expert'), daily: '📅 ' + T('Hằng ngày', 'Daily') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
}
Hub.on('settings', labels);

build(); labels();
const saved = Hub.load();
if (saved && saved.puzzle && !(saved.mode === 'daily' && saved.day !== Hub.daily.key)) {
  const arr = (s) => [...s].map(Number);
  st = { mode: saved.mode, day: saved.day, puzzle: arr(saved.puzzle), solution: arr(saved.solution), grid: arr(saved.grid), notes: saved.notes || new Array(81).fill(0), time: saved.time || 0, misses: saved.misses || 0, hints: saved.hints || 0, history: [] };
  timeEl.textContent = fmt(st.time);
  start();
} else newGame();
