// Gõ Phím Nhanh – gõ đúng từ trước khi nó rơi chạm đáy. Tiếng Việt gõ có dấu hay không dấu đều được.
import { norm, levelFor, fallTime, spawnGap, pickWord, findExact, findPrefix, points, wpm } from './logic.js';

const Hub = window.Hub;
Hub.textInput = true;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const field = $('field'), inp = $('inp');
let mode = Hub.get('mode', 'vi');
let words = [], state = 'ready', score = 0, lives = 3, combo = 0, bestCombo = 0, cleared = 0, chars = 0, tPlay = 0, spawnT = 0, uid = 0, missedTyped = 0;

function hud() {
  $('score').textContent = score;
  $('lives').textContent = '❤️'.repeat(lives) + '🤍'.repeat(Math.max(0, 3 - lives));
  $('lvl').textContent = T('Mức ', 'Lv ') + levelFor(cleared);
  $('combo').textContent = combo >= 3 ? '🔥 ×' + combo : '';
  field.style.setProperty('--heat', Math.min(1, combo / 20));
}
function reset() {
  words.forEach((w) => w.el.remove()); words = [];
  state = 'ready'; score = 0; lives = 3; combo = 0; bestCombo = 0; cleared = 0; chars = 0; tPlay = 0; spawnT = 0.3; missedTyped = 0;
  inp.value = ''; inp.disabled = false;
  $('start').hidden = false; hud(); labels();
}
function start() {
  if (state !== 'ready') return;
  state = 'run'; $('start').hidden = true; Hub.started(); Hub.music.start(110);
  inp.focus();
}
function spawn() {
  const lvl = levelFor(cleared);
  const text = pickWord(mode, lvl, Math.random, words.map((w) => w.text));
  const el = document.createElement('div');
  el.className = 'word'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<b></b><span></span>';
  el.querySelector('span').textContent = text;
  field.appendChild(el);
  const fw = field.clientWidth, ew = el.offsetWidth;
  const x = 8 + Math.random() * Math.max(0, fw - ew - 16);
  words.push({ id: ++uid, text, el, x, y: 0, v: 1 / fallTime(lvl) * (0.85 + Math.random() * 0.3) });
}
function update(dt) {
  if (state !== 'run') return;
  tPlay += dt;
  spawnT -= dt;
  if (spawnT <= 0 || !words.length) { spawn(); spawnT = spawnGap(levelFor(cleared)); }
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
  const lvl = levelFor(cleared);
  const pts = points(w.text, combo, lvl);
  score += pts; chars += norm(w.text).length + 1;
  sparks(w.x + w.el.offsetWidth / 2, w.y * (field.clientHeight - 36) + 16, Math.min(14, 6 + combo));
  w.el.classList.add('pop'); w.el.querySelector('b').textContent = '+' + pts; w.el.querySelector('span').textContent = '';
  setTimeout(() => w.el.remove(), 350);
  Hub.sound.play(combo % 10 === 0 ? 'bonus' : 'merge');
  inp.value = '';
  if (levelFor(cleared - 1) !== lvl) { Hub.toast(T('Lên mức ', 'Level ') + lvl + ' 🚀'); Hub.sound.play('unlock'); }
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
  Hub.gameOver({ score, mode, title: T('Hết mạng rồi!', 'Out of lives!'), lines: [T('Đã gõ ', 'Words: ') + cleared + T(' từ', '') + ' · ' + speed + T(' từ/phút', ' WPM') + ' · 🔥 ' + bestCombo], delay: 600 });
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
    if (state === 'run' && inp.value.trim() && !tryClear()) { combo = 0; missedTyped++; Hub.sound.play('error'); inp.classList.remove('nope'); void inp.offsetWidth; inp.classList.add('nope'); inp.value = ''; highlight(); hud(); }
  } else if (e.key === 'Escape') { inp.value = ''; highlight(); }
});
$('start').addEventListener('click', start);
field.addEventListener('pointerdown', () => { if (state === 'run') setTimeout(() => inp.focus(), 0); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); reset(); }; });
function labels() {
  const m = { vi: '🇻🇳 ' + T('Tiếng Việt', 'Vietnamese'), en: '🇬🇧 ' + T('Tiếng Anh', 'English'), mix: '🔀 ' + T('Trộn', 'Mixed') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; b.setAttribute('aria-pressed', b.dataset.mode === mode); });
  inp.placeholder = T('Gõ từ đang rơi…', 'Type a falling word…');
  $('start').innerHTML = '<span class="go">⌨️ ' + T('Bắt đầu', 'Start') + '</span><small>' + (Hub.best(mode) ? T('Kỷ lục: ', 'Best: ') + Hub.best(mode) + ' · ' : '') + (matchMedia('(hover: hover) and (pointer: fine)').matches ? T('Enter để bắt đầu', 'Press Enter to start') : T('Chạm để bắt đầu', 'Tap to start')) + '</small>';
  $('tip').textContent = mode === 'en' ? T('Gõ đúng từ, tự xóa khi khớp', 'Type the word; it clears when it matches') : T('Gõ có dấu hay không dấu đều được', 'Diacritics are optional');
}
Hub.on('restart', reset);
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
