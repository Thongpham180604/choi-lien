// Dò Mìn – giao diện DOM (mỗi ô là một phần tử), hỗ trợ nhấn giữ cắm cờ, chuột phải, chế độ cờ, phóng to/thu nhỏ.
import { create, reveal, chord, toggleFlag, flagsUsed, isWon, dailyBoard } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const MODES = { easy: [9, 9, 10], medium: [16, 16, 40], hard: [30, 16, 99], daily: [16, 16, 40] };
const boardEl = document.getElementById('board');
const scroller = document.getElementById('scroller');
const leftEl = document.getElementById('left');
const timeEl = document.getElementById('time');
const face = document.getElementById('face');
const flagBtn = document.getElementById('flagMode');

let mode = Hub.get('mode', 'easy');
let b, els = [], startT = 0, elapsed = 0, timer = 0, over = false, flagMode = false, zoom = Hub.get('zoom', 0), usedFlag = false;

function newGame(m) {
  if (m) { mode = m; Hub.set('mode', mode); }
  over = false; elapsed = 0; startT = 0; usedFlag = false;
  clearInterval(timer);
  let [w, h, mines] = MODES[mode];
  // Bàn Khó trên điện thoại dọc: xoay bàn thành 16×30 để dễ chơi.
  const rot = mode === 'hard' && scroller.clientHeight > scroller.clientWidth;
  if (rot) [w, h] = [h, w];
  if (Hub.race && Hub.race.on) {
    // [w25] Đua online: mọi người cùng một bãi mìn (theo hạt giống của cuộc đua), bắt đầu từ ô có vòng xanh; bấm 🙂 ra lại đúng bàn đó
    const [cw, ch] = MODES[mode];
    b = dailyBoard(cw, ch, mines, Hub.race.rng(7));
    if (rot) b = transpose(b);
  } else if (mode === 'daily') {
    b = dailyBoard(w, h, mines, Hub.daily.rng());
    const done = Hub.daily.done();
    if (done) Hub.toast('📅 ' + T('Bạn đã hoàn thành hôm nay', 'Already completed today') + (done.time ? ': ' + done.time + 's' : '') + '. ' + T('Chơi lại để luyện tập.', 'Replay for practice.'));
  } else b = create(w, h, mines);
  face.textContent = '🙂';
  build();
  update();
  Hub.started();
  document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.mode === mode));
  persist();
}

// bàn xoay dọc (Khó trên điện thoại dọc): cùng bãi mìn, chỉ đổi hàng ↔ cột
function transpose(a) {
  const o = create(a.h, a.w, a.mines);
  a.cells.forEach((c, i) => { o.cells[(i % a.w) * a.h + Math.floor(i / a.w)] = c; });
  o.placed = a.placed; if (a.start != null) o.start = (a.start % a.w) * a.h + Math.floor(a.start / a.w);
  return o;
}
function cellSize() {
  const pad = 20;
  const fit = Math.floor(Math.min((scroller.clientWidth - pad) / b.w, (scroller.clientHeight - pad) / b.h)) - 2;
  const min = Hub.isTouch ? 30 : 22;
  return Math.max(min, Math.min(80, fit)) + zoom * 6;
}
function build() {
  boardEl.innerHTML = '';
  boardEl.style.gridTemplateColumns = `repeat(${b.w}, var(--cs))`;
  document.documentElement.style.setProperty('--ar', (b.w / b.h).toFixed(4));
  boardEl.style.setProperty('--cs', cellSize() + 'px');
  els = b.cells.map((c, i) => {
    const e = document.createElement('div');
    e.className = 'c';
    e.dataset.i = i;
    
    boardEl.appendChild(e);
    return e;
  });
  if (b.start != null) els[b.start].classList.add('start');
}
function resize() { if (b) boardEl.style.setProperty('--cs', cellSize() + 'px'); }

function paint(i, anim) {
  const c = b.cells[i], e = els[i];
  let cls = 'c', txt = '';
  if (c.o) {
    cls += ' o';
    if (c.m) { txt = '💣'; if (i === b.boom) cls += ' boom'; }
    else if (c.n) { txt = c.n; cls += ' n' + c.n; }
    if (anim && !Hub.reducedMotion) cls += ' reveal';
  } else if (c.f) txt = '🚩';
  if (b.start === i && !c.o) cls += ' start';
  e.className = cls;
  e.textContent = txt;
  e.setAttribute('aria-label', c.o ? (c.m ? T('mìn', 'mine') : String(c.n)) : c.f ? T('cờ', 'flag') : T('chưa mở', 'hidden'));
}
function update() {
  leftEl.textContent = b.mines - flagsUsed(b);
  timeEl.textContent = Math.floor(elapsed);
}
function paintAll() { for (let i = 0; i < els.length; i++) paint(i); }

function tick() {
  if (Hub.paused || over) return;
  elapsed = (performance.now() - startT) / 1000;
  timeEl.textContent = Math.floor(elapsed);
}
function startClock() {
  if (startT) return;
  startT = performance.now() - elapsed * 1000;
  timer = setInterval(tick, 250);
}
Hub.on('pause', () => { if (startT && !over) { elapsed = (performance.now() - startT) / 1000; clearInterval(timer); startT = 0; persist(); } });
Hub.on('resume', () => { if (b && b.placed && !over && b.opened) startClock(); });

function open(i) {
  if (over) return;
  const c = b.cells[i];
  let opened;
  if (c.o) opened = chord(b, i);
  else opened = reveal(b, i);
  if (!opened.length) return;
  startClock();
  opened.forEach((k) => paint(k, true));
  if (b.lost) return lose();
  Hub.sound.play('open');
  if (opened.length > 8) Hub.vibrate(10);
  if (isWon(b)) return win();
  persist();
}
function flag(i) {
  if (over || !toggleFlag(b, i)) return;
  usedFlag = true;
  paint(i); update(); Hub.sound.play('flag'); Hub.vibrate(25);
  persist();
}

function lose() {
  over = true; clearInterval(timer);
  face.textContent = '😵';
  b.cells.forEach((c, i) => {
    if (c.m && !c.f) { c.o = true; paint(i); }
    else if (c.f && !c.m) els[i].classList.add('wrong');
  });
  Hub.vibrate([80, 50, 80]);
  Hub.clearSave();
  Hub.gameOver({ won: false, record: false, title: T('Trúng mìn rồi!', 'Boom!'), lines: [T('Thử lại nhé, lượt đầu luôn an toàn.', 'Try again – the first tap is always safe.')] });
  Hub.sound.play('boom');
}
function win() {
  over = true; clearInterval(timer);
  elapsed = (performance.now() - startT) / 1000;
  const secs = Math.max(1, Math.ceil(elapsed));
  timeEl.textContent = secs;
  face.textContent = '😎';
  b.cells.forEach((c, i) => { if (c.m && !c.f) { c.f = true; paint(i); } });
  update();
  Hub.clearSave();
  if (mode === 'easy') Hub.unlock('win_easy');
  if (mode === 'medium' || mode === 'daily') Hub.unlock('win_medium');
  if (mode === 'hard') Hub.unlock('win_hard');
  if (mode === 'easy' && secs < 30) Hub.unlock('fast');
  if (mode !== 'easy' && !usedFlag) Hub.unlock('noflag');
  const wins = (Hub.get('wins', 0) || 0) + 1; Hub.set('wins', wins);
  if (wins >= 10) Hub.unlock('wins10');
  let share = null;
  const fmt = (v) => Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0');
  if (mode === 'daily') {
    Hub.unlock('daily');
    if (!Hub.daily.done()) Hub.daily.complete({ time: secs });
    const blocks = secs < 60 ? '🟩🟩🟩🟩🟩' : secs < 120 ? '🟩🟩🟩🟩⬜' : secs < 240 ? '🟩🟩🟩⬜⬜' : '🟩🟩⬜⬜⬜';
    share = `GameGame · ${T('Dò Mìn hằng ngày', 'Daily Mine Finder')} ${Hub.daily.label()}\n${blocks}\n⏱ ${fmt(secs)} · 💣 ${b.mines}${usedFlag ? '' : ' · 🏳️'}`;
  }
  Hub.gameOver({ won: true, score: secs, mode, lower: true, format: fmt, title: T('Dọn sạch bãi mìn!', 'Field cleared!'), share });
}

// ---- nhập liệu: chạm, nhấn giữ, chuột phải ----
let pressTimer = 0, pressIdx = -1, pressXY = null, longFired = false;
boardEl.addEventListener('pointerdown', (e) => {
  const t = e.target.closest('.c'); if (!t || over) return;
  if (e.button === 2) return;
  pressIdx = +t.dataset.i; pressXY = [e.clientX, e.clientY]; longFired = false;
  face.textContent = '😮';
  clearTimeout(pressTimer);
  pressTimer = setTimeout(() => { longFired = true; if (flagMode) open(pressIdx); else flag(pressIdx); face.textContent = '🙂'; }, 380);
});
boardEl.addEventListener('pointermove', (e) => {
  if (pressXY && Math.hypot(e.clientX - pressXY[0], e.clientY - pressXY[1]) > 10) { clearTimeout(pressTimer); pressIdx = -1; if (!over) face.textContent = '🙂'; }
});
function endPress(e, cancel) {
  clearTimeout(pressTimer);
  if (!over) face.textContent = '🙂';
  if (cancel || pressIdx < 0 || longFired) { pressIdx = -1; return; }
  const t = e.target.closest && e.target.closest('.c');
  if (t && +t.dataset.i === pressIdx && e.button !== 2) {
    if (flagMode && !b.cells[pressIdx].o) flag(pressIdx); else open(pressIdx);
  }
  pressIdx = -1;
}
boardEl.addEventListener('pointerup', (e) => endPress(e));
boardEl.addEventListener('pointercancel', (e) => endPress(e, true));
boardEl.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const t = e.target.closest('.c'); if (!t) return;
  clearTimeout(pressTimer);
  if (!Hub.isTouch) flag(+t.dataset.i);
});

face.onclick = () => newGame();
flagBtn.onclick = () => { flagMode = !flagMode; flagBtn.setAttribute('aria-pressed', flagMode); Hub.sound.play('click'); };
document.getElementById('zoomIn').onclick = () => { zoom = Math.min(4, zoom + 1); Hub.set('zoom', zoom); resize(); };
document.getElementById('zoomOut').onclick = () => { zoom = Math.max(-2, zoom - 1); Hub.set('zoom', zoom); resize(); };
document.querySelectorAll('[data-mode]').forEach((x) => { x.onclick = () => newGame(x.dataset.mode); });
Hub.on('restart', () => newGame());
if (Hub.race) Hub.race.adapt({
  modes: [['easy', 'Dễ 9×9', 'Easy 9×9'], ['medium', 'Vừa 16×16', 'Medium 16×16'], ['hard', 'Khó 30×16', 'Hard 30×16']],
  mode: () => (mode === 'daily' ? 'medium' : mode), setMode: (m) => newGame(m),
  load: (c) => newGame(MODES[c.mode] && c.mode !== 'daily' ? c.mode : 'medium'),
  score: () => (b && !over ? b.opened : null), fmt: (v) => v + T(' ô đã mở', ' opened'), rankBy: 'time', dur: 300
});
new ResizeObserver(resize).observe(scroller);

function labels() {
  const m = { easy: T('Dễ', 'Easy'), medium: T('Vừa', 'Medium'), hard: T('Khó', 'Hard'), daily: '📅 ' + T('Hằng ngày', 'Daily') };
  document.querySelectorAll('[data-mode]').forEach((x) => { x.textContent = m[x.dataset.mode]; });
}
Hub.on('settings', labels);
labels();

// ---- lưu & tiếp tục ván đang chơi ----
function persist() {
  if (over || !b.placed || !b.opened || (Hub.race && Hub.race.on)) return;
  Hub.save({ mode, day: Hub.daily.key, w: b.w, h: b.h, mines: b.mines, start: b.start, elapsed, usedFlag,
    m: b.cells.map((c) => (c.m ? 1 : 0) | (c.o ? 2 : 0) | (c.f ? 4 : 0)).join('') });
}
setInterval(() => { if (startT && !over) { elapsed = (performance.now() - startT) / 1000; persist(); } }, 5000);

const saved = Hub.load();
if (saved && saved.m && MODES[saved.mode] && !(saved.mode === 'daily' && saved.day !== Hub.daily.key)) {
  mode = saved.mode;
  b = create(saved.w, saved.h, saved.mines);
  b.placed = true; b.start = saved.start;
  [...saved.m].forEach((ch, i) => { const v = +ch; b.cells[i].m = !!(v & 1); b.cells[i].o = !!(v & 2); b.cells[i].f = !!(v & 4); });
  // tính lại số mìn xung quanh
  const nb = (i) => { const x = i % b.w, y = Math.floor(i / b.w), o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < b.w && ny < b.h) o.push(ny * b.w + nx); } return o; };
  b.cells.forEach((c, i) => { c.n = nb(i).filter((j) => b.cells[j].m).length; });
  b.opened = b.cells.filter((c) => c.o).length;
  elapsed = saved.elapsed || 0; usedFlag = !!saved.usedFlag;
  document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.mode === mode));
  build(); paintAll(); update();
  Hub.started();
  Hub.toast('▶️ ' + T('Tiếp tục ván đang chơi', 'Resuming your game'));
} else {
  requestAnimationFrame(() => newGame());
}
