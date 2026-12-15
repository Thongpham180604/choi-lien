// Đố Vui Kiến Thức – giao diện.
import { pickQuestions, points } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const app = document.getElementById('app');
const LIMIT = { easy: 0, normal: 20, hard: 10 };
let bank = null, topic = Hub.get('topic', 'all'), mode = Hub.get('mode', 'easy');
let qs, idx, score, correct, streak, bestStreak, answered, timeLeft, timer = 0, qStart = 0;

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function menu() {
  clearInterval(timer);
  const tl = Object.entries(bank.topics);
  app.innerHTML = `<div class="wrap">
    <h2>💡 ${T('Chọn chủ đề', 'Pick a topic')}</h2>
    <div class="topics">
      <button class="topic" data-topic="all" aria-pressed="${topic === 'all'}"><span>🎲</span>${T('Tổng hợp', 'Mixed')}</button>
      ${tl.map(([k, t]) => `<button class="topic" data-topic="${k}" aria-pressed="${topic === k}"><span>${t.icon}</span>${esc(Hub.lang() === 'en' ? t.name_en : t.name)}</button>`).join('')}
    </div>
    <div class="seg" role="group">${['easy', 'normal', 'hard'].map((m) => `<button data-mode="${m}" aria-pressed="${mode === m}">${{ easy: T('Dễ', 'Easy'), normal: T('Vừa · 20s', 'Normal · 20s'), hard: T('Khó · 10s', 'Hard · 10s') }[m]}</button>`).join('')}</div>
    <button class="go" id="go">${T('Bắt đầu 10 câu', 'Start 10 questions')} →</button>
    <p class="muted" style="text-align:center">${T('Kỷ lục', 'Best')}: ${Hub.best(mode) || 0}</p>
  </div>`;
  app.querySelectorAll('[data-topic]').forEach((b) => { b.onclick = () => { topic = b.dataset.topic; Hub.set('topic', topic); menu(); }; });
  app.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); menu(); }; });
  document.getElementById('go').onclick = start;
}

function start() {
  qs = pickQuestions(bank, topic, 10);
  idx = 0; score = 0; correct = 0; streak = 0; bestStreak = 0;
  Hub.started();
  if (topic !== 'all') {
    const played = Hub.get('topics', []) || [];
    if (!played.includes(topic)) played.push(topic);
    Hub.set('topics', played);
    if (played.length >= 5) Hub.unlock('allTopics');
  }
  show();
}

function show() {
  const q = qs[idx];
  answered = false;
  const lim = LIMIT[mode];
  timeLeft = lim;
  app.innerHTML = `<div class="wrap">
    <div class="top"><span>${T('Câu', 'Question')} ${idx + 1}/${qs.length}</span><span>⭐ ${score}</span></div>
    <div class="prog"><i style="width:${idx * 10}%"></i></div>
    ${lim ? '<div class="prog timer"><i id="tbar" style="width:100%"></i></div>' : ''}
    <div class="q">${esc(q.q)}</div>
    <div class="ans">${q.a.map((a, i) => `<button data-i="${i}"><b>${'ABCD'[i]}</b><span>${esc(a)}</span></button>`).join('')}</div>
    <div id="after"></div>
  </div>`;
  app.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => answer(+b.dataset.i); });
  clearInterval(timer);
  qStart = performance.now();
  if (lim) {
    timer = setInterval(() => {
      if (Hub.paused) { qStart += 100; return; }
      timeLeft = lim - (performance.now() - qStart) / 1000;
      const bar = document.getElementById('tbar');
      if (bar) bar.style.width = Math.max(0, timeLeft / lim * 100) + '%';
      if (timeLeft <= 0) answer(-1);
    }, 100);
  }
}

function answer(i) {
  if (answered) return;
  answered = true; clearInterval(timer);
  const q = qs[idx];
  const ok = i === q.c;
  if (ok) { correct++; streak++; bestStreak = Math.max(bestStreak, streak); Hub.sound.play('eat'); }
  else { streak = 0; Hub.sound.play('error'); Hub.vibrate(40); }
  if (streak >= 5) Hub.unlock('streak5');
  score += points(ok, timeLeft, LIMIT[mode], streak);
  app.querySelectorAll('[data-i]').forEach((b) => {
    const k = +b.dataset.i; b.disabled = true;
    if (k === q.c) b.classList.add('right'); else if (k === i) b.classList.add('wrong');
  });
  const last = idx === qs.length - 1;
  document.getElementById('after').innerHTML = `<div class="exp"><b>${ok ? '✅ ' + T('Chính xác!', 'Correct!') : i < 0 ? '⏰ ' + T('Hết giờ!', "Time's up!") : '❌ ' + T('Chưa đúng.', 'Not quite.')}</b> ${esc(q.e)}${q.src ? `<small>${T('Nguồn', 'Source')}: ${esc(q.src)}</small>` : ''}</div>
    <button class="go" id="next" style="width:100%;margin-top:12px">${last ? T('Xem kết quả', 'See results') : T('Câu tiếp', 'Next')} →</button>`;
  const nb = document.getElementById('next');
  nb.onclick = next;
  try { nb.focus({ preventScroll: false }); } catch (e) { /* */ }
}

function next() {
  if (idx < qs.length - 1) { idx++; show(); return; }
  Hub.unlock('first');
  if (correct === 10) Hub.unlock('perfect');
  if (mode === 'hard' && correct >= 8) Hub.unlock('hard8');
  if (score >= 1500) Hub.unlock('s1500');
  const stars = '🟩'.repeat(correct) + '⬜'.repeat(qs.length - correct);
  Hub.gameOver({ score, mode, won: correct >= 7, title: correct >= 9 ? T('Xuất sắc!', 'Excellent!') : correct >= 6 ? T('Khá lắm!', 'Well done!') : T('Cố lên nhé!', 'Keep learning!'),
    lines: [T('Đúng', 'Correct') + ` ${correct}/${qs.length} · ` + T('chuỗi dài nhất', 'best streak') + ` ${bestStreak}`, stars],
    share: `GameGame · ${T('Đố Vui Kiến Thức', 'Trivia Time')}\n${stars}\n${correct}/10 · ⭐ ${score}`, delay: 200 });
}

window.addEventListener('keydown', (e) => {
  if (!qs || Hub.paused) return;
  const m = /^(Digit|Numpad)([1-4])$/.exec(e.code) || (/^Key([ABCD])$/.exec(e.code));
  if (!answered && m) { answer(m[2] ? +m[2] - 1 : 'ABCD'.indexOf(m[1])); e.preventDefault(); }
  else if (answered && e.code === 'Enter') { e.preventDefault(); next(); }
});
Hub.on('restart', () => { qs = null; menu(); });
Hub.on('settings', () => { if (!qs) menu(); });

fetch('questions.json').then((r) => r.json()).then((j) => { bank = j; menu(); }).catch((e) => Hub.error(e));
