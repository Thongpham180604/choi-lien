// Đoán Chữ Hằng Ngày – giao diện.
import { grade, keyStates, dailyIndex } from './logic.js';

const Hub = window.Hub;
Hub.textInput = true; // gõ chữ P, R… không bị hiểu là phím tắt
const T = (vi, en) => Hub.t(vi, en);
const boardEl = document.getElementById('board');
const kbEl = document.getElementById('kb');
const LISTS = {};
let lang = Hub.get('lang', Hub.lang() === 'en' ? 'en' : 'vi');
let kind = 'daily';
let st = null; // { lang, kind, day, answer, rows: [{guess,res}], cur, done, won }

async function words(l) {
  if (!LISTS[l]) {
    const j = await (await fetch('words-' + l + '.json')).json();
    LISTS[l] = { answers: j.answers, allowed: new Set(j.allowed) };
  }
  return LISTS[l];
}

async function newGame() {
  const w = await words(lang);
  const key = 'state:' + lang;
  if (kind === 'daily') {
    const saved = Hub.get(key, null);
    const seed = Hub.daily.seed ^ (lang === 'en' ? 0x9e3779b9 : 0);
    const answer = w.answers[dailyIndex(seed >>> 0, w.answers.length)];
    if (saved && saved.day === Hub.daily.key && saved.answer === answer) st = saved;
    else st = { lang, kind, day: Hub.daily.key, answer, rows: [], cur: '', done: false, won: false };
  } else {
    st = { lang, kind, day: null, answer: w.answers[Math.floor(Math.random() * w.answers.length)], rows: [], cur: '', done: false, won: false };
  }
  Hub.started();
  render(false);
  if (st.done) setTimeout(() => showEnd(true), 300);
}
function persist() { if (st.kind === 'daily') Hub.set('state:' + st.lang, st); }

function render(animateLast) {
  let html = '';
  for (let r = 0; r < 6; r++) {
    const row = st.rows[r];
    html += '<div class="row" data-r="' + r + '">';
    for (let c = 0; c < 5; c++) {
      if (row) {
        const anim = animateLast && r === st.rows.length - 1 && !Hub.reducedMotion;
        html += '<div class="tile ' + row.res[c] + (anim ? ' flip' : '') + '"' + (anim ? ' style="animation-delay:' + c * 0.12 + 's"' : '') + '>' + row.guess[c] + '</div>';
      } else if (r === st.rows.length && !st.done) {
        const ch = st.cur[c] || '';
        html += '<div class="tile' + (ch ? ' f' : '') + '">' + ch + '</div>';
      } else html += '<div class="tile"></div>';
    }
    html += '</div>';
  }
  boardEl.innerHTML = html;
  const ks = keyStates(st.rows);
  kbEl.querySelectorAll('[data-k]').forEach((k) => { const v = k.dataset.k; k.className = 'key' + (v.length > 1 ? ' wide' : '') + (ks[v] ? ' ' + ks[v] : ''); });
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  document.querySelectorAll('[data-kind]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.kind === kind); b.textContent = b.dataset.kind === 'daily' ? '📅 ' + T('Hôm nay', 'Today') : '🔁 ' + T('Luyện tập', 'Practice'); });
}

function buildKb() {
  const rows = ['qwertyuiop', 'asdfghjkl', '⏎zxcvbnm⌫'];
  kbEl.innerHTML = rows.map((r) => '<div class="kr">' + [...r].map((ch) => {
    const k = ch === '⏎' ? 'enter' : ch === '⌫' ? 'back' : ch;
    const label = ch === '⏎' ? T('ĐOÁN', 'ENTER') : ch;
    return '<button class="key" data-k="' + k + '" aria-label="' + k + '">' + label + '</button>';
  }).join('') + '</div>').join('');
}

function press(k) {
  if (!st || st.done || Hub.paused) return;
  if (k === 'enter') return submit();
  if (k === 'back') st.cur = st.cur.slice(0, -1);
  else if (/^[a-z]$/.test(k) && st.cur.length < 5) st.cur += k;
  else return;
  Hub.sound.play('click');
  render(false);
}
function shake(msg) {
  const row = boardEl.querySelector('[data-r="' + st.rows.length + '"]');
  if (row) { row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake'); }
  Hub.toast(msg, 1500); Hub.sound.play('error'); Hub.vibrate(30);
}
function submit() {
  const g = st.cur;
  if (g.length < 5) return shake(T('Chưa đủ 5 chữ cái', 'Not enough letters'));
  if (!LISTS[st.lang].allowed.has(g)) return shake(T('Không có trong danh sách từ', 'Not in word list'));
  const res = grade(g, st.answer);
  st.rows.push({ guess: g, res });
  st.cur = '';
  const won = res.every((x) => x === 'g');
  if (won || st.rows.length >= 6) { st.done = true; st.won = won; }
  persist();
  render(true);
  Hub.sound.play(won ? 'win' : 'open');
  if (won && !Hub.reducedMotion) setTimeout(() => { const rs = document.querySelectorAll('.row'), r = rs[st.rows.length - 1]; if (r) { r.querySelectorAll('.tile').forEach((t, i) => { t.style.animationDelay = i * 0.08 + 's'; }); r.classList.add('win'); } Hub.vibrate && Hub.vibrate([20, 40, 20]); }, 950);
  if (st.done) setTimeout(() => showEnd(false), Hub.reducedMotion ? 200 : 900);
}

function shareText() {
  const map = Hub.settings.colorblind ? { g: '🟧', y: '🟦', b: '⬜' } : { g: '🟩', y: '🟨', b: '⬜' };
  const title = st.kind === 'daily' ? `${T('Đoán Chữ', 'Daily Word')} ${st.lang === 'vi' ? '🇻🇳' : '🇬🇧'} ${Hub.daily.label()}` : T('Đoán Chữ (luyện tập)', 'Daily Word (practice)');
  return `GameGame · ${title} ${st.won ? st.rows.length : 'X'}/6\n` + st.rows.map((r) => r.res.map((x) => map[x]).join('')).join('\n');
}
function showEnd(already) {
  const tries = st.rows.length;
  let score = null;
  if (st.won && !already) {
    score = (7 - tries) * 100;
    Hub.unlock('first');
    if (tries <= 3) Hub.unlock('three');
    if (tries <= 2) Hub.unlock('two');
    const total = (Hub.get('wins', 0) || 0) + 1; Hub.set('wins', total); if (total >= 10) Hub.unlock('wins10');
    if (st.kind === 'daily') {
      Hub.unlock(st.lang === 'vi' ? 'dailyVi' : 'dailyEn');
      Hub.daily.complete({ tries });
      const last = Hub.get('lastDaily', null), streak = Hub.get('dstreak', 0) || 0;
      const y = new Date(); y.setDate(y.getDate() - 1);
      const yk = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
      const ns = last === Hub.daily.key ? streak : last === yk ? streak + 1 : 1;
      Hub.set('lastDaily', Hub.daily.key); Hub.set('dstreak', ns);
      if (ns >= 3) Hub.unlock('streak3');
    }
  }
  const word = st.answer.toUpperCase();
  Hub.gameOver({
    won: st.won, score, mode: st.lang, record: !already && st.won,
    title: st.won ? T('Đoán đúng!', 'Solved!') : T('Hết lượt rồi', 'Out of guesses'),
    lines: [T('Từ bí mật', 'The word') + ': ' + word, st.won ? T('Số lượt', 'Guesses') + ': ' + tries + '/6' : '',
      st.kind === 'daily' ? T('Bấm “Chơi lại” để luyện tập với từ ngẫu nhiên.', 'Press “Play again” to practise with a random word.') : ''].filter(Boolean),
    share: shareText, delay: 100
  });
}

kbEl.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Enter') { e.preventDefault(); press('enter'); }
  else if (e.key === 'Backspace') press('back');
  else if (/^[a-zA-Z]$/.test(e.key)) press(e.key.toLowerCase());
});
document.querySelectorAll('[data-lang]').forEach((b) => { b.onclick = () => { lang = b.dataset.lang; Hub.set('lang', lang); kind = 'daily'; newGame(); b.blur(); }; });
document.querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => { kind = b.dataset.kind; newGame(); b.blur(); }; });
Hub.on('restart', () => { kind = 'practice'; newGame(); });
Hub.on('settings', () => { buildKb(); if (st) render(false); });
buildKb();
newGame().catch((e) => Hub.error(e));
