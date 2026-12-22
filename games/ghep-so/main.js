// Ghép Số – giao diện. Logic nằm trong logic.js.
import { spawn, move, canMove, maxTile, setNextId } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const MODES = {
  easy: { n: 5, p4: 0.1, undo: true },
  normal: { n: 4, p4: 0.1, undo: true },
  hard: { n: 4, p4: 0.25, undo: false },
  // [w21] ⏱ Chớp nhoáng: 4×4, 2 phút, mỗi lần gộp ô ≥ 64 được +5s; 📅 Hằng ngày: ô mới rơi giống nhau cho mọi người
  blitz: { n: 4, p4: 0.1, undo: false, time: 120 },
  daily: { n: 4, p4: 0.1, undo: false }
};
let rnd = Math.random, tickT = 0;
function timeLeft() { return st && st.end ? Math.max(0, (st.end - Date.now()) / 1000) : 0; }
function tick() {
  if (!st || st.mode !== 'blitz' || st.over) return;
  if (Hub.paused) { st.end += 250; return; }
  const left = timeLeft();
  const tx = Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0');
  goalEl.innerHTML = '⏱ <b class="clock' + (left < 15 ? ' low' : '') + '">' + tx + '</b>';
  bestEl.textContent = tx; bestEl.classList.toggle('low', left < 15); bestEl.previousElementSibling.textContent = T('Còn lại', 'Time left');
  if (left <= 0) endGame(T('Hết giờ!', "Time's up!"));
}
function endGame(title) {
  st.over = true; persist();
  const dRep = st.mode === 'daily' && !!Hub.daily.done();
  if (st.mode === 'daily' && !dRep) Hub.daily.complete({ score: st.score });
  Hub.gameOver({ score: st.score, mode: st.mode, won: st.won, record: !dRep, title, lines: [T('Ô lớn nhất', 'Biggest tile') + ': ' + maxTile(st.tiles)] });
}
const boardEl = document.getElementById('board');
const wrap = document.querySelector('.board-wrap');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const undoBtn = document.getElementById('undo');

let st = null;      // trạng thái ván: { mode, tiles, score, won, over, usedUndo, prev }
let tileEls = new Map();
let busy = false, shownScore = -1;
const goalEl = document.getElementById('goal');
document.getElementById('kh').textContent = matchMedia('(hover: hover) and (pointer: fine)').matches ? T('Phím mũi tên/WASD · U hoàn tác · N ván mới', 'Arrows/WASD · U undo · N new game') : T('Vuốt để gộp các ô', 'Swipe to merge tiles');

function labels() {
  document.querySelectorAll('[data-t]').forEach((e) => {
    const k = e.dataset.t;
    e.textContent = { score: T('Điểm', 'Score'), best: T('Kỷ lục', 'Best'), undo: T('Hoàn tác', 'Undo'), new: T('Ván mới', 'New') }[k];
  });
  const names = { easy: T('Dễ 5×5', 'Easy 5×5'), normal: T('Thường', 'Normal'), hard: T('Khó', 'Hard'), blitz: '⏱ ' + T('2 phút', '2 min'), daily: '📅' };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = names[b.dataset.mode]; });
}

function newGame(mode) {
  if (st && st.score > 0 && !st.over) Hub.saveScore(st.score, { mode: st.mode }); // lưu điểm ván bỏ dở
  mode = mode || (st && st.mode) || Hub.get('mode', 'normal');
  Hub.set('mode', mode);
  const cfg = MODES[mode];
  st = { mode, tiles: [], score: 0, won: false, over: false, usedUndo: false, prev: null, end: cfg.time ? Date.now() + cfg.time * 1000 : 0 };
  rnd = Hub.race && Hub.race.on ? Hub.race.rng(5) : mode === 'daily' ? Hub.daily.rng() : Math.random; // [w25] Đua online: cùng dãy ô mới cho mọi người
  if (mode === 'daily' && Hub.daily.done()) Hub.toast('📅 ' + T('Hôm nay đã chơi – lượt này không tính kỷ lục', 'Played today – this run is unranked'), 2200);
  spawn(st.tiles, cfg.n, rnd, cfg.p4);
  spawn(st.tiles, cfg.n, rnd, cfg.p4);
  Hub.started();
  buildBoard();
  render();
  persist();
}

function persist() {
  if (st.over || st.mode === 'blitz' || st.mode === 'daily' || (Hub.race && Hub.race.on)) { Hub.clearSave(); return; }
  Hub.save({ mode: st.mode, tiles: st.tiles.map(({ id, v, r, c }) => ({ id, v, r, c })), score: st.score, won: st.won, usedUndo: st.usedUndo, prev: st.prev });
}

function buildBoard() {
  const n = MODES[st.mode].n;
  boardEl.style.setProperty('--n', n);
  boardEl.innerHTML = '';
  tileEls = new Map(); shownScore = -1;
  for (let i = 0; i < n * n; i++) { const c = document.createElement('div'); c.className = 'cell'; boardEl.appendChild(c); }
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === st.mode));
  layout();
}

let geo = { cell: 0, gap: 0 };
function layout() {
  const n = MODES[st.mode].n;
  const size = Math.max(160, Math.min(wrap.clientWidth, wrap.clientHeight));
  boardEl.style.width = size + 'px';
  const gap = Math.max(6, Math.round(size * (n === 5 ? 0.022 : 0.028)));
  boardEl.style.setProperty('--gap', gap + 'px');
  const cell = (size - gap * (n + 1)) / n;
  geo = { cell, gap };
  [...boardEl.querySelectorAll('.cell')].forEach((c, i) => {
    const r = Math.floor(i / n), col = i % n;
    Object.assign(c.style, { width: cell + 'px', height: cell + 'px', left: (gap + col * (cell + gap)) + 'px', top: (gap + r * (cell + gap)) + 'px' });
  });
  tileEls.forEach((el, id) => { const t = st.tiles.find((x) => x.id === id); if (t) place(el, t); });
}
function place(el, t) {
  const { cell, gap } = geo;
  el.style.width = el.style.height = cell + 'px';
  el.style.transform = `translate(${gap + t.c * (cell + gap)}px, ${gap + t.r * (cell + gap)}px)`;
  const digits = String(t.v).length;
  el.style.fontSize = (cell * (digits <= 2 ? 0.45 : digits === 3 ? 0.36 : digits === 4 ? 0.29 : 0.24)) + 'px';
}
function setVal(el, v) {
  el.className = 'tile ' + (v <= 2048 ? 'v' + v : 'vbig');
  el.querySelector('.in').textContent = v;
  el.setAttribute('aria-label', String(v));
}

function render(consumed = []) {
  const alive = new Set(st.tiles.map((t) => t.id));
  for (const t of st.tiles) {
    let el = tileEls.get(t.id);
    if (!el) {
      el = document.createElement('div');
      el.innerHTML = '<div class="in"></div>';
      tileEls.set(t.id, el);
      setVal(el, t.v);
      el.classList.add('new');
      place(el, t);
      boardEl.appendChild(el);
    } else {
      place(el, t);
      if (t.merged) {
        setTimeout(() => { setVal(el, t.v); el.classList.add('pop'); }, Hub.reducedMotion ? 0 : 100);
      } else el.classList.remove('new', 'pop');
    }
  }
  for (const c of consumed) {
    const el = tileEls.get(c.id);
    if (el) { el.style.zIndex = 1; place(el, { ...c, v: +el.textContent }); setTimeout(() => el.remove(), Hub.reducedMotion ? 0 : 120); tileEls.delete(c.id); }
  }
  tileEls.forEach((el, id) => { if (!alive.has(id)) { el.remove(); tileEls.delete(id); } });
  if (st.score > shownScore && shownScore >= 0) { const g = st.score - shownScore, sp = document.createElement('i'); sp.className = 'plus'; sp.textContent = '+' + g; scoreEl.parentElement.appendChild(sp); setTimeout(() => sp.remove(), 700); }
  shownScore = st.score; scoreEl.textContent = st.score;
  const mx = maxTile(st.tiles), nx = Math.max(8, 2 ** (Math.floor(Math.log2(mx)) + 1)); if (st.mode !== 'blitz') goalEl.innerHTML = T('Mục tiêu kế', 'Next goal') + ' <b class="mini v' + (nx <= 2048 ? nx : 'big') + '">' + nx + '</b>';
  const best = Math.max(Hub.best(st.mode) || 0, st.score);
  if (st.mode !== 'blitz') { bestEl.textContent = best; bestEl.classList.remove('low'); bestEl.previousElementSibling.textContent = T('Kỷ lục', 'Best'); }
  undoBtn.disabled = !MODES[st.mode].undo || !st.prev;
  undoBtn.hidden = !MODES[st.mode].undo;
}

function doMove(dir) {
  if (!st || st.over || busy || Hub.paused) return;
  const cfg = MODES[st.mode];
  const snapshot = { tiles: st.tiles.map(({ id, v, r, c }) => ({ id, v, r, c })), score: st.score };
  const res = move(st.tiles.map(({ id, v, r, c }) => ({ id, v, r, c })), cfg.n, dir);
  if (!res.moved) { Hub.sound.play('error'); return; }
  st.prev = snapshot;
  st.tiles = res.tiles;
  st.score += res.gained;
  spawn(st.tiles, cfg.n, rnd, cfg.p4);
  if (st.mode === 'blitz' && res.merged.some((v) => v >= 64)) { const bonus = 5 * res.merged.filter((v) => v >= 64).length; st.end += bonus * 1000; Hub.toast('⏱ +' + bonus + 's', 800); }
  busy = true;
  setTimeout(() => { busy = false; }, Hub.reducedMotion ? 0 : 90);
  render(res.consumed);
  st.tiles.forEach((t) => { delete t.merged; delete t.fresh; });
  if (res.merged.length) { const big = Math.max(...res.merged); Hub.sound.play('merge', Math.log2(big)); Hub.vibrate(big >= 128 ? 25 : 10); if (big >= 128 && !Hub.reducedMotion) { boardEl.classList.remove('bump'); void boardEl.offsetWidth; boardEl.classList.add('bump'); } }
  else Hub.sound.play('move');
  checkAchievements(res);
  if (!canMove(st.tiles, cfg.n)) {
    endGame(T('Hết nước đi!', 'No moves left!'));
    return;
  }
  persist();
}

function checkAchievements(res) {
  const m = maxTile(st.tiles);
  if (m >= 128) Hub.unlock('t128');
  if (m >= 512) Hub.unlock('t512');
  if (m >= 1024) Hub.unlock('t1024');
  if (m >= 2048) Hub.unlock('t2048');
  if (st.score >= 10000) Hub.unlock('s10k');
  if (res.merged.length >= 3) Hub.unlock('combo');
  if (m >= 512 && st.mode === 'hard') Hub.unlock('hard512');
  if (m >= 512 && !st.usedUndo) Hub.unlock('noundo');
  if (m >= 2048 && !st.won) {
    st.won = true;
    Hub.sound.play('win');
    Hub.toast('🏆 ' + T('Bạn đã đạt 2048! Chơi tiếp để phá kỷ lục.', 'You reached 2048! Keep going for a record.'), 4000);
  }
}

function undo() {
  if (!st.prev || !MODES[st.mode].undo || st.over) return;
  st.tiles = st.prev.tiles; st.score = st.prev.score; st.prev = null; st.usedUndo = true;
  tileEls.forEach((el) => el.remove()); tileEls = new Map();
  render();
  persist();
  Hub.sound.play('click');
}

// ---- sự kiện ----
tickT = setInterval(tick, 250);
Hub.input.onDir(doMove);
Hub.input.swipe(wrap, 22);
undoBtn.onclick = undo;
document.getElementById('newg').onclick = () => newGame();
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { if (b.dataset.mode !== st.mode) newGame(b.dataset.mode); }; });
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyU') undo();
  if (e.code === 'KeyN') newGame();
});
Hub.on('restart', () => newGame());
if (Hub.race) Hub.race.adapt({ mode: () => (st && st.mode !== 'daily' ? st.mode : 'normal'), setMode: (m) => newGame(m), load: (c) => newGame(MODES[c.mode] && c.mode !== 'daily' ? c.mode : 'normal'), score: () => (st ? st.score : null) });
Hub.on('settings', labels);
new ResizeObserver(() => st && layout()).observe(wrap);

// ---- khởi động: tiếp tục ván cũ nếu có ----
labels();
const saved = Hub.load();
if (saved && saved.tiles && MODES[saved.mode] && !MODES[saved.mode].time && saved.mode !== 'daily') {
  st = { mode: saved.mode, tiles: saved.tiles, score: saved.score || 0, won: !!saved.won, over: false, usedUndo: !!saved.usedUndo, prev: saved.prev || null };
  setNextId(Math.max(0, ...st.tiles.map((t) => t.id), ...(st.prev ? st.prev.tiles.map((t) => t.id) : [0])) + 1);
  Hub.started();
  buildBoard();
  render();
  if (!canMove(st.tiles, MODES[st.mode].n)) newGame();
} else newGame();
