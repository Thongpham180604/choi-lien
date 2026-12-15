// Lật Thẻ Trí Nhớ – giao diện DOM.
import { deal, flip, hideOpen, won, SIZES } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const cardsEl = document.getElementById('cards');
const area = document.getElementById('area');
const timeEl = document.getElementById('time'), movesEl = document.getElementById('moves'), pairsEl = document.getElementById('pairs');
let mode = Hub.get('mode', 'easy');
let st, els = [], t0 = 0, elapsed = 0, timer = 0, streak = 0, busy = false, sel = 0, finished = false;

function cols() {
  const [c, r] = SIZES[mode];
  // điện thoại dọc: xoay lưới 6×4 thành 4×6
  return area.clientHeight > area.clientWidth && c > r ? [r, c] : [c, r];
}
function layout() {
  const [c, r] = cols();
  const gap = 10;
  const cw = Math.floor(Math.min((area.clientWidth - gap * (c - 1) - 8) / c, (area.clientHeight - gap * (r - 1) - 8) / r, 130));
  cardsEl.style.gridTemplateColumns = `repeat(${c}, var(--cw))`;
  cardsEl.style.setProperty('--cw', Math.max(48, cw) + 'px');
}
function reset() {
  st = { cards: deal(mode), open: [], moves: 0, matched: 0 };
  elapsed = 0; t0 = 0; streak = 0; busy = false; sel = 0; finished = false;
  clearInterval(timer);
  cardsEl.innerHTML = '';
  els = st.cards.map((c, i) => {
    const b = document.createElement('button');
    b.className = 'card'; b.dataset.i = i;
    b.setAttribute('aria-label', T('Thẻ úp', 'Face-down card'));
    b.innerHTML = '<div class="in"><div class="b"></div><div class="f">' + c.s + '</div></div>';
    cardsEl.appendChild(b);
    return b;
  });
  layout(); paint();
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  Hub.started();
}
function paint() {
  st.cards.forEach((c, i) => {
    els[i].classList.toggle('up', c.up);
    els[i].classList.toggle('done', c.done);
    els[i].classList.toggle('sel', i === sel && !Hub.isTouch);
    els[i].setAttribute('aria-label', c.up || c.done ? c.s : T('Thẻ úp', 'Face-down card'));
  });
  movesEl.textContent = st.moves; pairsEl.textContent = st.matched + '/' + st.cards.length / 2;
}
function tick() { if (!Hub.paused && !finished) { elapsed = (performance.now() - t0) / 1000; timeEl.textContent = Math.floor(elapsed); } }
function open(i) {
  if (busy || finished || Hub.paused) return;
  if (!t0) { t0 = performance.now(); timer = setInterval(tick, 200); }
  const r = flip(st, i);
  if (r === 'ignore') return;
  Hub.sound.play('click');
  if (r === 'match') {
    streak++; Hub.sound.play('merge', 4 + streak); Hub.vibrate(15);
    if (streak >= 3) Hub.unlock('combo3');
    if (won(st)) { paint(); return finish(); }
  } else if (r === 'miss') {
    streak = 0; busy = true;
    paint();
    st.open.forEach((k) => els[k].classList.add('shake'));
    setTimeout(() => { st.open.forEach((k) => els[k].classList.remove('shake')); hideOpen(st); busy = false; paint(); }, Hub.reducedMotion ? 500 : 800);
    return;
  }
  paint();
}
function finish() {
  finished = true; clearInterval(timer);
  const secs = Math.max(1, Math.round((performance.now() - t0) / 1000));
  timeEl.textContent = secs;
  Hub.unlock(mode);
  if (mode === 'medium' && st.moves <= 12) Hub.unlock('sharp');
  if (mode === 'easy' && secs < 20) Hub.unlock('fast');
  Hub.gameOver({ won: true, score: secs, mode, lower: true, format: (v) => v + ' ' + T('giây', 's'), title: T('Tìm hết các cặp!', 'All pairs found!'), lines: [T('Số lượt', 'Moves') + ': ' + st.moves], delay: 700 });
}

cardsEl.addEventListener('click', (e) => { const b = e.target.closest('.card'); if (b) { sel = +b.dataset.i; open(sel); } });
Hub.input.onDir((d) => {
  const [c] = cols(), n = st.cards.length;
  sel = (sel + { left: -1, right: 1, up: -c, down: c }[d] + n) % n;
  paint();
});
Hub.input.onAction((a) => { if (a === 'a') open(sel); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); reset(); }; });
Hub.on('restart', reset);
Hub.on('resume', () => { if (t0 && !finished) t0 = performance.now() - elapsed * 1000; });
Hub.on('pause', () => { elapsed = t0 ? (performance.now() - t0) / 1000 : 0; });
function labels() {
  const m = { easy: T('Dễ 4×3', 'Easy 4×3'), medium: T('Vừa 4×4', 'Medium 4×4'), hard: T('Khó 6×4', 'Hard 6×4') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
}
Hub.on('settings', labels);
new ResizeObserver(() => st && layout()).observe(area);
labels();
reset();
