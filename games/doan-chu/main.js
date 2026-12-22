// Đoán Chữ Hằng Ngày – giao diện.
import { grade, keyStates, dailyIndex, hardViolation, SPEED, speedPoints } from './logic.js';

const Hub = window.Hub;
Hub.textInput = true; // gõ chữ P, R… không bị hiểu là phím tắt
const T = (vi, en) => Hub.t(vi, en);
const boardEl = document.getElementById('board');
const kbEl = document.getElementById('kb');
const LISTS = {};
let lang = Hub.get('lang', Hub.lang() === 'en' ? 'en' : 'vi');
let kind = 'daily';
// [w21] 🔥 Khó: buộc dùng gợi ý đã lộ; ⚡ Tốc độ: giải liên tiếp nhiều từ nhất trong đồng hồ tổng
let hard = !!Hub.get('hard', false);
const sp = { end: 0, solved: 0, score: 0, timer: 0, over: false, pausedAt: 0 };
function speedTick() {
  const el = document.getElementById('spd');
  if (kind !== 'speed' || sp.over) { el.hidden = true; return; }
  if (Hub.paused) return;
  const left = (sp.end - performance.now()) / 1000;
  el.hidden = false; el.classList.toggle('low', left < 20);
  el.textContent = '⏱ ' + Math.max(0, Math.ceil(left)) + 's · ✅ ' + sp.solved + ' · ⭐ ' + sp.score;
  if (left <= 0 && st && !st.done) { st.done = true; render(false); speedEnd(); }
}
Hub.on('pause', () => { sp.pausedAt = performance.now(); });
Hub.on('resume', () => { if (sp.pausedAt) sp.end += performance.now() - sp.pausedAt; sp.pausedAt = 0; });
function speedEnd() {
  sp.over = true; clearInterval(sp.timer);
  if (sp.solved >= 5) Hub.unlock('speed5');
  Hub.gameOver({ won: sp.solved > 0, score: sp.score, mode: 'speed-' + lang, title: T('Hết giờ!', "Time's up!"),
    lines: [T('Giải được', 'Solved') + ' ' + sp.solved + ' ' + T('từ', 'words') + (hard ? ' · 🔥' : ''), st && !st.won ? T('Từ đang đoán', 'Last word') + ': ' + st.answer.toUpperCase() : ''].filter(Boolean),
    share: `GameGame · ${T('Đoán Chữ ⚡ Tốc độ', 'Daily Word ⚡ Speed')}${hard ? ' 🔥' : ''}\n✅ ${sp.solved} · ⭐ ${sp.score}`, delay: 150 });
}
function startSpeed() { sp.end = performance.now() + SPEED.start * 1000; sp.solved = 0; sp.score = 0; sp.over = false; clearInterval(sp.timer); sp.timer = setInterval(speedTick, 200); }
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
    if (kind === 'speed' && (sp.over || !sp.timer || !sp.end)) startSpeed();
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
  document.querySelectorAll('[data-kind]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.kind === kind); b.textContent = { daily: '📅 ' + T('Hôm nay', 'Today'), practice: '🔁 ' + T('Luyện tập', 'Practice'), speed: '⚡ ' + T('Tốc độ', 'Speed') }[b.dataset.kind]; });
  const hb = document.getElementById('hard'); hb.setAttribute('aria-pressed', hard); hb.textContent = '🔥 ' + T('Khó', 'Hard'); hb.disabled = st.rows.length > 0 && !st.done;
  speedTick();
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
  const hv = hard && hardViolation(g, st.rows);
  if (hv) return shake(hv.pos >= 0 ? T('Chữ ' + hv.ch.toUpperCase() + ' phải ở ô số ' + (hv.pos + 1), 'Letter ' + (hv.pos + 1) + ' must be ' + hv.ch.toUpperCase()) : T('Phải dùng chữ ' + hv.ch.toUpperCase(), 'Guess must contain ' + hv.ch.toUpperCase()));
  const res = grade(g, st.answer);
  st.rows.push({ guess: g, res });
  st.cur = '';
  const won = res.every((x) => x === 'g');
  if (won || st.rows.length >= 6) { st.done = true; st.won = won; }
  persist();
  render(true);
  Hub.sound.play(won ? 'win' : 'open');
  if (won && !Hub.reducedMotion) setTimeout(() => { const rs = document.querySelectorAll('.row'), r = rs[st.rows.length - 1]; if (r) { r.querySelectorAll('.tile').forEach((t, i) => { t.style.animationDelay = i * 0.08 + 's'; }); r.classList.add('win'); } Hub.vibrate && Hub.vibrate([20, 40, 20]); }, 950);
  if (st.done && st.kind === 'speed') { speedNext(won); return; }
  if (st.done) setTimeout(() => showEnd(false), Hub.reducedMotion ? 200 : 900);
}
function speedNext(won) {
  if (won) { sp.solved++; sp.score += speedPoints(st.rows.length, hard); sp.end += SPEED.win * 1000; Hub.toast('+' + SPEED.win + 's', 900); }
  else { sp.end += SPEED.fail * 1000; Hub.toast(T('Từ là ', 'It was ') + st.answer.toUpperCase() + ' · ' + SPEED.fail + 's', 1500); }
  speedTick();
  if (sp.over) return;
  setTimeout(() => { if (!sp.over && kind === 'speed') newGame(); }, won ? 1100 : 1700);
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
    won: st.won, score: score != null && hard ? score + 50 : score, mode: st.lang, record: !already && st.won,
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
document.querySelectorAll('[data-lang]').forEach((b) => { b.onclick = () => { lang = b.dataset.lang; Hub.set('lang', lang); if (kind === 'speed') { sp.over = true; clearInterval(sp.timer); sp.timer = 0; } else kind = 'daily'; newGame(); b.blur(); }; });
document.querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => { kind = b.dataset.kind; sp.over = true; clearInterval(sp.timer); sp.timer = 0; newGame(); b.blur(); }; });
document.getElementById('hard').onclick = (e) => { if (st && st.rows.length && !st.done) return; hard = !hard; Hub.set('hard', hard); Hub.toast(hard ? T('Khó: chữ xanh phải giữ chỗ, chữ vàng phải dùng lại (+50 điểm)', 'Hard: greens stay in place, yellows must be reused (+50 pts)') : T('Đã tắt chế độ Khó', 'Hard mode off'), 2200); render(false); e.currentTarget.blur(); };
Hub.on('restart', () => { if (kind !== 'speed') kind = 'practice'; sp.over = true; clearInterval(sp.timer); sp.timer = 0; newGame(); });
Hub.on('settings', () => { buildKb(); if (st) render(false); });
buildKb();
newGame().catch((e) => Hub.error(e));
