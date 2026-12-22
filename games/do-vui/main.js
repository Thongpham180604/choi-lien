// Đố Vui Kiến Thức – giao diện.
import { pickQuestions, points, survivalLimit, blitzDelta, fiftyFifty } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const app = document.getElementById('app');
const LIMIT = { easy: 0, normal: 20, hard: 10 };
let bank = null, topic = Hub.get('topic', 'all'), mode = Hub.get('mode', 'easy');
let qs, idx, score, correct, streak, bestStreak, answered, timeLeft, timer = 0, qStart = 0;
// [w21] chế độ chơi: classic (10 câu, độ khó easy/normal/hard), survival (3 mạng, giờ giảm dần), blitz (60s tổng), daily (10 câu chung)
let play = Hub.get('play', 'classic'), lives = 3, blitzEnd = 0, used5050 = false, autoT = 0;
const PLAYS = ['classic', 'survival', 'blitz', 'daily'];
const lbMode = () => (play === 'classic' ? mode : play);
function limitNow() { return play === 'survival' ? survivalLimit(correct) : play === 'daily' ? 15 : play === 'blitz' ? 0 : LIMIT[mode]; }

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
    <div class="plays" role="group">${PLAYS.map((p) => `<button class="play" data-play="${p}" aria-pressed="${play === p}"><b>${{ classic: '🎯', survival: '❤️', blitz: '⚡', daily: '📅' }[p]} ${{ classic: T('Cổ điển', 'Classic'), survival: T('Sinh tồn', 'Survival'), blitz: T('Nước rút 60s', 'Blitz 60s'), daily: T('Thử thách ngày', 'Daily') }[p]}</b><small>${{ classic: T('10 câu, chọn độ khó', '10 questions, pick a difficulty'), survival: T('3 mạng · giờ ngắn dần 15→5s', '3 lives · timer shrinks 15→5s'), blitz: T('Đúng +2s · sai −5s', 'Right +2s · wrong −5s'), daily: Hub.daily.done() ? T('Hôm nay đã chơi ✓', 'Played today ✓') : T('10 câu chung cho mọi người', 'Same 10 questions for all') }[p]}</small></button>`).join('')}</div>
    <div class="seg" role="group" ${play === 'classic' ? '' : 'hidden'}>${['easy', 'normal', 'hard'].map((m) => `<button data-mode="${m}" aria-pressed="${mode === m}">${{ easy: T('Dễ', 'Easy'), normal: T('Vừa · 20s', 'Normal · 20s'), hard: T('Khó · 10s', 'Hard · 10s') }[m]}</button>`).join('')}</div>
    <button class="go" id="go">${play === 'classic' || play === 'daily' ? T('Bắt đầu 10 câu', 'Start 10 questions') : T('Bắt đầu', 'Start')} →</button>
    <p class="muted" style="text-align:center">${T('Kỷ lục', 'Best')}: ${Hub.best(lbMode()) || 0}${play === 'classic' && mode !== 'hard' ? ' · ' + T('có 1 lần trợ giúp 50/50', 'one 50/50 lifeline') : ''}</p>
  </div>`;
  app.querySelectorAll('[data-topic]').forEach((b) => { b.onclick = () => { topic = b.dataset.topic; Hub.set('topic', topic); menu(); }; });
  app.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); menu(); }; });
  app.querySelectorAll('[data-play]').forEach((b) => { b.onclick = () => { play = b.dataset.play; Hub.set('play', play); menu(); }; });
  document.getElementById('go').onclick = start;
}

function start() {
  const n = play === 'classic' || play === 'daily' ? 10 : 999;
  qs = play === 'daily' ? pickQuestions(bank, 'all', 10, Hub.daily.rng()) : pickQuestions(bank, topic, n);
  idx = 0; score = 0; correct = 0; streak = 0; bestStreak = 0; lives = 3; used5050 = play !== 'classic' || mode === 'hard';
  blitzEnd = play === 'blitz' ? performance.now() + 60000 : 0;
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
  const lim = limitNow();
  timeLeft = lim;
  const head = play === 'survival' ? `${T('Câu', 'Q')} ${idx + 1} · ${'❤️'.repeat(lives)}${'🖤'.repeat(3 - lives)} · ⏱${lim}s`
    : play === 'blitz' ? `${T('Câu', 'Q')} ${idx + 1} · ✅ ${correct}` : `${T('Câu', 'Question')} ${idx + 1}/${qs.length}`;
  app.innerHTML = `<div class="wrap">
    <div class="top"><span>${head}</span>${used5050 ? '' : `<button class="ll" id="ll">50/50</button>`}<span>⭐ ${score}</span></div>
    ${play === 'classic' || play === 'daily' ? `<div class="prog"><i style="width:${idx * 10}%"></i></div>` : ''}
    ${lim || blitzEnd ? '<div class="prog timer"><i id="tbar" style="width:100%"></i></div>' : ''}
    ${blitzEnd ? '<div class="bclock" id="bclock"></div>' : ''}
    <div class="q">${esc(q.q)}</div>
    <div class="ans">${q.a.map((a, i) => `<button data-i="${i}"><b>${'ABCD'[i]}</b><span>${esc(a)}</span></button>`).join('')}</div>
    <div id="after"></div>
  </div>`;
  app.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => answer(+b.dataset.i); });
  const ll = document.getElementById('ll');
  if (ll) ll.onclick = () => { if (answered || used5050) return; used5050 = true; ll.remove(); fiftyFifty(q).forEach((k) => { const b = app.querySelector(`[data-i="${k}"]`); if (b) { b.disabled = true; b.classList.add('gone'); } }); Hub.sound.play('click'); };
  clearInterval(timer);
  qStart = performance.now();
  if (blitzEnd) {
    timer = setInterval(() => {
      if (Hub.paused) { blitzEnd += 100; return; }
      const left = (blitzEnd - performance.now()) / 1000;
      const bar = document.getElementById('tbar'), c = document.getElementById('bclock');
      if (bar) bar.style.width = Math.max(0, Math.min(100, left / 60 * 100)) + '%';
      if (c) { c.textContent = Math.max(0, left).toFixed(1) + 's'; c.classList.toggle('low', left < 10); }
      if (left <= 0) { clearInterval(timer); answered = true; finish(); }
    }, 100);
  } else if (lim) {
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
  score += points(ok, timeLeft, limitNow(), streak);
  if (play === 'survival' && !ok) lives--;
  if (play === 'blitz') blitzEnd += blitzDelta(ok) * 1000;
  app.querySelectorAll('[data-i]').forEach((b) => {
    const k = +b.dataset.i; b.disabled = true;
    if (k === q.c) b.classList.add('right'); else if (k === i) b.classList.add('wrong');
  });
  const last = idx === qs.length - 1 || (play === 'survival' && lives <= 0);
  if (play === 'blitz') { // nước rút: tự sang câu, không dừng đọc giải thích
    clearInterval(timer); timer = 0;
    const done = last || blitzEnd <= performance.now();
    clearTimeout(autoT); autoT = setTimeout(() => { if (done) finish(); else { idx++; show(); } }, ok ? 380 : 900);
    return;
  }
  document.getElementById('after').innerHTML = `<div class="exp"><b>${ok ? '✅ ' + T('Chính xác!', 'Correct!') : i < 0 ? '⏰ ' + T('Hết giờ!', "Time's up!") : '❌ ' + T('Chưa đúng.', 'Not quite.')}</b> ${esc(q.e)}${q.src ? `<small>${T('Nguồn', 'Source')}: ${esc(q.src)}</small>` : ''}</div>
    <button class="go" id="next" style="width:100%;margin-top:12px">${last ? T('Xem kết quả', 'See results') : T('Câu tiếp', 'Next')} →</button>`;
  const nb = document.getElementById('next');
  nb.onclick = next;
  try { nb.focus({ preventScroll: false }); } catch (e) { /* */ }
}

function next() {
  if (idx < qs.length - 1 && !(play === 'survival' && lives <= 0)) { idx++; show(); return; }
  finish();
}
function finish() {
  clearInterval(timer); clearTimeout(autoT);
  if (play !== 'classic' && play !== 'daily') {
    Hub.unlock('first');
    if (score >= 1500) Hub.unlock('s1500');
    const title = play === 'survival' ? (lives > 0 ? T('Trả lời hết kho câu hỏi!', 'You cleared the whole bank!') : T('Hết mạng!', 'Out of lives!')) : T('Hết giờ!', "Time's up!");
    Hub.gameOver({ score, mode: play, won: correct >= 10, title, lines: [T('Đúng', 'Correct') + ` ${correct}/${idx + 1} · ` + T('chuỗi dài nhất', 'best streak') + ` ${bestStreak}`],
      share: `GameGame · ${T('Đố Vui Kiến Thức', 'Trivia Time')} · ${play === 'survival' ? T('Sinh tồn', 'Survival') : T('Nước rút', 'Blitz')}\n✅ ${correct} · ⭐ ${score}`, delay: 200 });
    return;
  }
  const dailyRepeat = play === 'daily' && !!Hub.daily.done();
  if (play === 'daily' && !dailyRepeat) Hub.daily.complete({ correct, score });
  Hub.unlock('first');
  if (correct === 10) Hub.unlock('perfect');
  if (play === 'classic' && mode === 'hard' && correct >= 8) Hub.unlock('hard8');
  if (score >= 1500) Hub.unlock('s1500');
  const stars = '🟩'.repeat(correct) + '⬜'.repeat(qs.length - correct);
  Hub.gameOver({ score, mode: lbMode(), record: !dailyRepeat, won: correct >= 7, title: correct >= 9 ? T('Xuất sắc!', 'Excellent!') : correct >= 6 ? T('Khá lắm!', 'Well done!') : T('Cố lên nhé!', 'Keep learning!'),
    lines: [T('Đúng', 'Correct') + ` ${correct}/${qs.length} · ` + T('chuỗi dài nhất', 'best streak') + ` ${bestStreak}`, stars],
    share: `GameGame · ${T('Đố Vui Kiến Thức', 'Trivia Time')}\n${stars}\n${correct}/10 · ⭐ ${score}`, delay: 200 });
}

window.addEventListener('keydown', (e) => {
  if (!qs || Hub.paused) return;
  const m = /^(Digit|Numpad)([1-4])$/.exec(e.code) || (/^Key([ABCD])$/.exec(e.code));
  if (!answered && m) { answer(m[2] ? +m[2] - 1 : 'ABCD'.indexOf(m[1])); e.preventDefault(); }
  else if (answered && e.code === 'Enter') { e.preventDefault(); next(); }
});
Hub.on('restart', () => { qs = null; clearTimeout(autoT); menu(); });
Hub.on('settings', () => { if (!qs) menu(); });

fetch('questions.json').then((r) => r.json()).then((j) => { bank = j; menu(); }).catch((e) => Hub.error(e));
