// Lật Thẻ Trí Nhớ – giao diện DOM.
import { deal, flip, hideOpen, won, SIZES, journey, JOURNEY_LEN, starsFor, swapHidden } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const cardsEl = document.getElementById('cards');
const area = document.getElementById('area');
const timeEl = document.getElementById('time'), movesEl = document.getElementById('moves'), pairsEl = document.getElementById('pairs');
let mode = Hub.get('mode', 'journey');
let st, els = [], t0 = 0, elapsed = 0, timer = 0, streak = 0, busy = false, sel = 0, finished = false, spec = null, misses = 0, peekT = 0;
let jl = Hub.get('jl', 0);
const jbar = document.getElementById('jbar');
const jstars = () => Hub.get('jstars', {});
function sizeNow() { return mode === 'journey' ? spec.size : SIZES[mode]; }

function cols() {
  const [c, r] = sizeNow();
  // điện thoại dọc: xoay lưới 6×4 thành 4×6
  return area.clientHeight > area.clientWidth && c > r ? [r, c] : [c, r];
}
function layout() {
  const [c, r] = cols();
  // [w19] thẻ to theo khung (iPad/máy tính không còn thẻ nhỏ giữa khoảng trắng); khe hở nở theo cỡ thẻ
  const big = Math.min(area.clientWidth / c, area.clientHeight / r) > 150, gap = big ? 16 : 10;
  const cw = Math.floor(Math.min((area.clientWidth - gap * (c - 1) - 8) / c, (area.clientHeight - gap * (r - 1) - 8) / r, 250));
  cardsEl.style.gridTemplateColumns = `repeat(${c}, var(--cw))`; cardsEl.style.gap = gap + 'px';
  cardsEl.style.setProperty('--cw', Math.max(48, cw) + 'px');
}
function reset() {
  spec = mode === 'journey' ? journey(jl) : null;
  st = { cards: deal(spec ? spec.size : mode), open: [], moves: 0, matched: 0 };
  elapsed = 0; t0 = 0; streak = 0; busy = false; sel = 0; finished = false; misses = 0;
  clearInterval(timer); clearTimeout(peekT);
  timeEl.textContent = spec && spec.time ? spec.time : 0;
  drawJbar();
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
  if (spec && spec.peek) {
    // xem trước: lật ngửa tất cả trong chốc lát
    busy = true;
    setTimeout(() => { els.forEach((e) => e.classList.add('up')); }, 250);
    peekT = setTimeout(() => { busy = false; paint(); }, 250 + spec.peek * 1000);
  }
}
function paint() {
  st.cards.forEach((c, i) => {
    const f = els[i].querySelector('.f'); if (f.textContent !== c.s) f.textContent = c.s;
    els[i].classList.toggle('up', c.up);
    els[i].classList.toggle('done', c.done);
    els[i].classList.toggle('sel', i === sel && !Hub.isTouch);
    els[i].setAttribute('aria-label', c.up || c.done ? c.s : T('Thẻ úp', 'Face-down card'));
  });
  movesEl.textContent = st.moves; pairsEl.textContent = st.matched + '/' + st.cards.length / 2;
}
function tick() {
  if (Hub.paused || finished) return;
  elapsed = (performance.now() - t0) / 1000;
  if (spec && spec.time) {
    const left = Math.max(0, Math.ceil(spec.time - elapsed));
    timeEl.textContent = left; timeEl.parentElement.classList.toggle('warn', left <= 5);
    if (left <= 0) fail();
  } else timeEl.textContent = Math.floor(elapsed);
}
function fail() {
  finished = true; clearInterval(timer); Hub.sound.play('lose');
  Hub.gameOver({ won: false, record: false, title: T('Hết giờ!', "Time's up!"), lines: [T('Màn ', 'Level ') + (jl + 1) + ' · ' + st.matched + '/' + spec.pairs + T(' cặp', ' pairs'), T('Mẹo: lật thẻ mới trước, ghi nhớ rồi mới ghép.', 'Tip: flip unknown cards first, remember, then match.')], delay: 500 });
}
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
    misses++;
    setTimeout(() => {
      st.open.forEach((k) => els[k].classList.remove('shake')); hideOpen(st); busy = false;
      if (spec && spec.shuffle && misses % spec.shuffle === 0) {
        const sw = swapHidden(st);
        if (sw) { sw.forEach((k) => { els[k].classList.remove('swap'); void els[k].offsetWidth; els[k].classList.add('swap'); }); Hub.sound.play('move'); Hub.toast('🔀 ' + T('Hai thẻ vừa đổi chỗ!', 'Two cards swapped!')); }
      }
      paint();
    }, Hub.reducedMotion ? 500 : 800);
    return;
  }
  paint();
}
function finish() {
  finished = true; clearInterval(timer);
  const secs = Math.max(1, Math.round((performance.now() - t0) / 1000));
  timeEl.textContent = secs;
  if (spec) return finishJourney(secs);
  Hub.unlock(mode);
  if (mode === 'medium' && st.moves <= 12) Hub.unlock('sharp');
  if (mode === 'easy' && secs < 20) Hub.unlock('fast');
  Hub.gameOver({ won: true, score: secs, mode, lower: true, format: (v) => v + ' ' + T('giây', 's'), title: T('Tìm hết các cặp!', 'All pairs found!'), lines: [T('Số lượt', 'Moves') + ': ' + st.moves], delay: 700 });
}

function finishJourney(secs) {
  const k = starsFor(spec, st.moves), all = jstars();
  if (k > (all[jl] || 0)) { all[jl] = k; Hub.set('jstars', all); }
  if (jl + 1 > Hub.get('jmax', 0)) Hub.set('jmax', Math.min(JOURNEY_LEN - 1, jl + 1));
  const total = Object.values(all).reduce((a, b) => a + b, 0);
  if (jl + 1 >= 10) Hub.unlock('j10'); if (jl + 1 >= JOURNEY_LEN) Hub.unlock('j30'); if (k === 3 && spec.pairs >= 12) Hub.unlock('j3big');
  const done = jl;
  const nx = jl < JOURNEY_LEN - 1; if (nx) Hub.set('jl', jl + 1);
  Hub.gameOver({ next: nx ? () => { jl++; reset(); } : undefined, won: true, score: total, mode: 'journey', format: (v) => v + ' ★', title: T('Qua màn ', 'Level ') + (done + 1) + '!', lines: ['★'.repeat(k) + '☆'.repeat(3 - k) + ' · ' + st.moves + T(' lượt · ', ' moves · ') + secs + T(' giây', 's'), T('3★ khi ≤ ', '3★ at ≤ ') + spec.three + T(' lượt', ' moves')], delay: 700 });
}
function drawJbar() {
  jbar.hidden = mode !== 'journey';
  if (mode !== 'journey') return;
  const max = Hub.get('jmax', 0), k = jstars()[jl] || 0, rules = [];
  if (spec.peek) rules.push(T('xem trước ', 'peek ') + spec.peek + 's');
  if (spec.time) rules.push('⏳ ' + spec.time + 's');
  if (spec.shuffle) rules.push('🔀 ' + T('sai ', 'every ') + spec.shuffle + T(' lần thì tráo', ' misses swap'));
  jbar.innerHTML = '<button class="ib" data-j="-1" ' + (jl <= 0 ? 'disabled' : '') + ' aria-label="' + T('Màn trước', 'Previous level') + '">‹</button><span><b>' + T('Màn ', 'Level ') + (jl + 1) + '</b> <i class="st">' + '★'.repeat(k) + '☆'.repeat(3 - k) + '</i><small>' + spec.size[0] + '×' + spec.size[1] + (rules.length ? ' · ' + rules.join(' · ') : '') + '</small></span><button class="ib" data-j="1" ' + (jl >= max ? 'disabled' : '') + ' aria-label="' + T('Màn sau', 'Next level') + '">›</button>';
}
jbar.addEventListener('click', (e) => { const b = e.target.closest('[data-j]'); if (!b || b.disabled) return; jl = Math.max(0, Math.min(Hub.get('jmax', 0), jl + +b.dataset.j)); Hub.set('jl', jl); Hub.sound.play('click'); reset(); });
cardsEl.addEventListener('click', (e) => { const b = e.target.closest('.card'); if (b) { sel = +b.dataset.i; open(sel); } });
Hub.input.onDir((d) => {
  const [c] = cols(), n = st.cards.length;
  sel = (sel + { left: -1, right: 1, up: -c, down: c }[d] + n) % n;
  paint();
});
Hub.input.onAction((a) => { if (a === 'a') open(sel); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); reset(); }; });
Hub.on('restart', reset);
// [w25] Đua online: cùng chế độ / cùng màn hành trình, cùng cách chia thẻ (Math.random theo hạt giống chung), ai lật xong trước thắng
{ let ownJl = null;
  if (Hub.race) Hub.race.adapt({
    modes: [['easy', 'Dễ', 'Easy'], ['medium', 'Vừa', 'Medium'], ['hard', 'Khó', 'Hard'], ['journey', 'Hành trình', 'Journey']], mode: () => mode,
    levels: { count: (m) => (m === 'journey' ? JOURNEY_LEN : 1), cur: () => jl, label: (i) => T('Màn ', 'Level ') + (i + 1) },
    load: (c) => { mode = SIZES[c.mode] || c.mode === 'journey' ? c.mode : 'medium'; if (mode === 'journey') { if (ownJl == null) ownJl = jl; jl = Math.max(0, Math.min(JOURNEY_LEN - 1, c.lv | 0)); } reset(); },
    score: () => (st && !finished ? st.matched : null), fmt: (v) => v + T(' cặp', ' pairs'), rankBy: 'time', dur: 180,
    leave: () => { if (ownJl != null) { jl = ownJl; ownJl = null; } }
  }); }
Hub.on('resume', () => { if (t0 && !finished) t0 = performance.now() - elapsed * 1000; });
Hub.on('pause', () => { elapsed = t0 ? (performance.now() - t0) / 1000 : 0; });
function labels() {
  const m = { journey: T('Hành trình', 'Journey'), easy: T('Dễ 4×3', 'Easy 4×3'), medium: T('Vừa 4×4', 'Medium 4×4'), hard: T('Khó 6×4', 'Hard 6×4') };
  if (st) drawJbar();
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
}
Hub.on('settings', labels);
new ResizeObserver(() => st && layout()).observe(area);
labels();
reset();
window.__lt = { win: () => finishJourney(10), get jl() { return jl; }, get mode() { return mode; } };
