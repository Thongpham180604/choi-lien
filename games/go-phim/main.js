// Gõ Phím Nhanh – gõ đúng từ trước khi nó rơi chạm đáy. Tiếng Việt gõ có dấu hay không dấu đều được.
import { norm, levelFor, fallTime, spawnGap, pickWord, findExact, findPrefix, points, wpm } from './logic.js';

const Hub = window.Hub;
Hub.textInput = true;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const field = $('field'), inp = $('inp');
let mode = Hub.get('mode', 'vi');
// [w21] độ khó: Dễ (5 mạng, chậm 25%), Vừa (3 mạng), Khó (2 mạng, bắt đầu từ mức 6, nhanh hơn 15%, gõ sai trừ điểm)
// Từ đặc biệt: ❄ đóng băng 3s · 💥 xoá sạch màn hình · ❤ thêm mạng (không có ở Khó)
const DIFF = { easy: { lives: 5, lv0: 0, mul: 0.75 }, normal: { lives: 3, lv0: 0, mul: 1 }, hard: { lives: 2, lv0: 5, mul: 1.15 } };
let diff = Hub.get('diff', 'normal'); if (!DIFF[diff]) diff = 'normal';
let freezeT = 0, spawnCount = 0, maxLives = 3;
const lbMode = () => (diff === 'normal' ? mode : mode + '-' + diff);
const lvNow = () => Math.min(20, levelFor(cleared) + DIFF[diff].lv0);
let words = [], state = 'ready', score = 0, lives = 3, combo = 0, bestCombo = 0, cleared = 0, chars = 0, tPlay = 0, spawnT = 0, uid = 0, missedTyped = 0;

function hud() {
  $('score').textContent = score;
  $('lives').textContent = '❤️'.repeat(lives) + '🤍'.repeat(Math.max(0, maxLives - lives));
  $('lvl').textContent = (freezeT > 0 ? '❄ ' : '') + T('Mức ', 'Lv ') + lvNow();
  $('combo').textContent = combo >= 3 ? '🔥 ×' + combo : '';
  field.style.setProperty('--heat', Math.min(1, combo / 20));
}
let wr = Math.random; // [w25] Đua online: cùng dãy từ cho mọi người (Hub.race.rng)
function reset() {
  wr = Hub.race && Hub.race.on ? Hub.race.rng(11) : Math.random;
  words.forEach((w) => w.el.remove()); words = [];
  maxLives = DIFF[diff].lives; freezeT = 0; spawnCount = 0; field.classList.remove('frozen');
  state = 'ready'; score = 0; lives = maxLives; combo = 0; bestCombo = 0; cleared = 0; chars = 0; tPlay = 0; spawnT = 0.3; missedTyped = 0;
  inp.value = ''; inp.disabled = false;
  $('start').hidden = false; hud(); labels();
}
function start() {
  if (state !== 'ready') return;
  state = 'run'; $('start').hidden = true; Hub.started(); Hub.music.start(110);
  inp.focus();
}
function spawn() {
  const lvl = lvNow();
  const text = pickWord(mode, lvl, wr, words.map((w) => w.text));
  const el = document.createElement('div');
  spawnCount++;
  const pw = spawnCount > 6 && spawnCount % 11 === 0 ? (diff !== 'hard' && lives < maxLives && wr() < 0.4 ? 'life' : wr() < 0.5 ? 'freeze' : 'bomb') : '';
  el.className = 'word' + (pw ? ' pw pw-' + pw : '');
  if (pw) el.dataset.pw = { life: '❤', freeze: '❄', bomb: '💥' }[pw]; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<b></b><span></span>';
  el.querySelector('span').textContent = text;
  field.appendChild(el);
  const fw = field.clientWidth, ew = el.offsetWidth;
  const x = 8 + wr() * Math.max(0, fw - ew - 16);
  words.push({ id: ++uid, text, el, x, y: 0, pw, v: DIFF[diff].mul / fallTime(lvl) * (0.85 + wr() * 0.3) });
}
function update(dt) {
  if (state !== 'run') return;
  tPlay += dt;
  if (freezeT > 0) { freezeT -= dt; if (freezeT <= 0) { field.classList.remove('frozen'); hud(); } return; }
  spawnT -= dt;
  if (spawnT <= 0 || !words.length) { spawn(); spawnT = spawnGap(lvNow()) / DIFF[diff].mul; }
  for (let i = words.length - 1; i >= 0; i--) { const w = words[i]; if (!w) continue;
    w.y += w.v * dt;
    if (w.y >= 1) { miss(w); if (state !== 'run') return; }
  }
}
function render() {
  const fh = field.clientHeight;
  for (const w of words) {
    w.el.style.transform = 'translate(' + w.x + 'px,' + Math.round(w.y * (fh - 36)) + 'px)';
    w.el.classList.toggle('danger', w.y > 0.75);
  }
}
function miss(w) {
  w.el.classList.add('miss'); setTimeout(() => w.el.remove(), 400);
  words = words.filter((o) => o !== w);
  lives--; combo = 0; Hub.sound.play('error'); Hub.vibrate(40);
  field.classList.remove('shake'); void field.offsetWidth; field.classList.add('shake');
  hud();
  if (lives <= 0) over();
}
function highlight() {
  const t = norm(inp.value), p = findPrefix(inp.value, words);
  for (let i = 0; i < words.length; i++) {
    const w = words[i], b = w.el.querySelector('b'), s = w.el.querySelector('span');
    if (i === p && t) {
      // phần đã gõ khớp (tính theo số ký tự của từ gốc)
      const n = t.length; b.textContent = w.text.slice(0, n); s.textContent = w.text.slice(n); w.el.classList.add('target');
    } else { b.textContent = ''; s.textContent = w.text; w.el.classList.remove('target'); }
  }
  inp.classList.toggle('bad', !!t && p < 0);
}
function tryClear() {
  const i = findExact(inp.value, words);
  if (i < 0) return false;
  const w = words[i];
  words.splice(i, 1);
  combo++; bestCombo = Math.max(bestCombo, combo); cleared++;
  const lvl = lvNow();
  if (w.pw === 'life') { lives = Math.min(maxLives, lives + 1); Hub.toast('❤ +1'); }
  else if (w.pw === 'freeze') { freezeT = 3; field.classList.add('frozen'); Hub.toast('❄ ' + T('Đóng băng 3 giây', 'Frozen for 3 s'), 1200); }
  else if (w.pw === 'bomb') { const all = words.slice(); words = []; let bonus = 0; all.forEach((o) => { bonus += 5 * norm(o.text).length; o.el.classList.add('pop'); setTimeout(() => o.el.remove(), 350); }); score += bonus; cleared += all.length; Hub.toast('💥 +' + bonus, 1200); Hub.sound.play('boom'); }
  const pts = points(w.text, combo, lvl);
  score += pts; chars += norm(w.text).length + 1;
  sparks(w.x + w.el.offsetWidth / 2, w.y * (field.clientHeight - 36) + 16, Math.min(14, 6 + combo));
  w.el.classList.add('pop'); w.el.querySelector('b').textContent = '+' + pts; w.el.querySelector('span').textContent = '';
  setTimeout(() => w.el.remove(), 350);
  Hub.sound.play(combo % 10 === 0 ? 'bonus' : 'merge');
  inp.value = '';
  if (Math.min(20, levelFor(cleared - 1) + DIFF[diff].lv0) !== lvl) { Hub.toast(T('Lên mức ', 'Level ') + lvl + ' 🚀'); Hub.sound.play('unlock'); }
  if (cleared >= 50) Hub.unlock('w50');
  if (cleared >= 150) Hub.unlock('w150');
  if (combo >= 15) Hub.unlock('combo');
  if (lvl >= 10) Hub.unlock('lv10');
  if (tPlay > 30 && wpm(chars, tPlay) >= 40) Hub.unlock('wpm40');
  hud(); highlight();
  return true;
}
// tia sáng khi gõ trúng (DOM nhẹ, tự xoá sau hoạt ảnh)
function sparks(x, y, n) {
  if (Hub.reducedMotion) n = 3;
  for (let k = 0; k < n; k++) { const s = document.createElement('i'), a = Math.random() * 6.283, d = 30 + Math.random() * 50; s.className = 'spark'; s.style.left = x + 'px'; s.style.top = y + 'px'; s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + 'px'); s.style.background = ['#fde3a0', '#5ad8d0', '#f6a6c5', '#a99cf0'][k % 4]; field.appendChild(s); setTimeout(() => s.remove(), 600); }
}
function over() {
  state = 'over'; inp.disabled = true; inp.blur(); Hub.music.stop(); Hub.sound.play('lose');
  const speed = wpm(chars, tPlay);
  Hub.gameOver({ score, mode: lbMode(), title: T('Hết mạng rồi!', 'Out of lives!'), lines: [T('Đã gõ ', 'Words: ') + cleared + T(' từ', '') + ' · ' + speed + T(' từ/phút', ' WPM') + ' · 🔥 ' + bestCombo], delay: 600 });
}
inp.addEventListener('input', () => {
  if (state === 'ready' && inp.value.trim()) start();
  if (state !== 'run' || Hub.paused) return;
  if (!tryClear()) highlight();
});
inp.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    if (state === 'ready') { start(); return; }
    if (state === 'run' && inp.value.trim() && !tryClear()) { combo = 0; missedTyped++; if (diff === 'hard') score = Math.max(0, score - 20); Hub.sound.play('error'); inp.classList.remove('nope'); void inp.offsetWidth; inp.classList.add('nope'); inp.value = ''; highlight(); hud(); }
  } else if (e.key === 'Escape') { inp.value = ''; highlight(); }
});
$('start').addEventListener('click', start);
field.addEventListener('pointerdown', () => { if (state === 'run') setTimeout(() => inp.focus(), 0); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); reset(); }; });
document.querySelectorAll('[data-diff]').forEach((b) => { b.onclick = () => { if (state === 'run') return; diff = b.dataset.diff; Hub.set('diff', diff); reset(); }; });
function labels() {
  const m = { vi: '🇻🇳 ' + T('Tiếng Việt', 'Vietnamese'), en: '🇬🇧 ' + T('Tiếng Anh', 'English'), mix: '🔀 ' + T('Trộn', 'Mixed') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; b.setAttribute('aria-pressed', b.dataset.mode === mode); });
  const dl = { easy: T('Dễ · 5❤', 'Easy · 5❤'), normal: T('Vừa · 3❤', 'Normal · 3❤'), hard: T('Khó · 2❤', 'Hard · 2❤') };
  document.querySelectorAll('[data-diff]').forEach((b) => { b.textContent = dl[b.dataset.diff]; b.setAttribute('aria-pressed', b.dataset.diff === diff); });
  inp.placeholder = T('Gõ từ đang rơi…', 'Type a falling word…');
  $('start').innerHTML = '<span class="go">⌨️ ' + T('Bắt đầu', 'Start') + '</span><small>' + (Hub.best(lbMode()) ? T('Kỷ lục: ', 'Best: ') + Hub.best(lbMode()) + ' · ' : '') + (matchMedia('(hover: hover) and (pointer: fine)').matches ? T('Enter để bắt đầu', 'Press Enter to start') : T('Chạm để bắt đầu', 'Tap to start')) + '</small>';
  $('tip').textContent = mode === 'en' ? T('Gõ đúng từ, tự xóa khi khớp', 'Type the word; it clears when it matches') : T('Gõ có dấu hay không dấu đều được', 'Diacritics are optional');
}
Hub.on('restart', reset);
{ const LG = [['vi', 'Tiếng Việt', 'Vietnamese'], ['en', 'Tiếng Anh', 'English'], ['mix', 'Trộn', 'Mixed']], DF = [['easy', 'Dễ', 'Easy'], ['normal', 'Vừa', 'Normal'], ['hard', 'Khó', 'Hard']];
  if (Hub.race) Hub.race.adapt({ modes: () => LG.flatMap((l) => DF.map((d) => [l[0] + '.' + d[0], l[1] + ' · ' + d[1], l[2] + ' · ' + d[2]])), mode: () => mode + '.' + diff,
    load: (c) => { const [m, d] = String(c.mode || '').split('.'); if (LG.some((x) => x[0] === m)) mode = m; if (DIFF[d]) diff = d; reset(); }, start: () => start(), score: () => score, dur: 120 }); }
Hub.on('pause', () => Hub.music.stop());
Hub.on('resume', () => { if (state === 'run') { Hub.music.start(110); inp.focus(); } });
Hub.on('settings', () => { labels(); hud(); });
// Bàn phím ảo trên điện thoại che mất phần dưới: co khung chơi theo vùng nhìn thấy
if (window.visualViewport) {
  const fitVV = () => { document.querySelector('.app').style.height = Math.round(visualViewport.height) + 'px'; };
  visualViewport.addEventListener('resize', fitVV); fitVV();
}
reset();
Hub.loop(update, render, 60).start();
