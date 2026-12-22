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
const NETOK = !!(Hub.net && Hub.net.supported);
const PLAYS = ['classic', 'survival', 'blitz', 'daily'].concat(NETOK ? ['net'] : []);
if (play === 'net') play = 'classic';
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
    <div class="plays" role="group">${PLAYS.map((p) => `<button class="play" data-play="${p}" aria-pressed="${play === p}"><b>${{ classic: '🎯', survival: '❤️', blitz: '⚡', daily: '📅', net: '🌐' }[p]} ${{ classic: T('Cổ điển', 'Classic'), survival: T('Sinh tồn', 'Survival'), blitz: T('Nước rút 60s', 'Blitz 60s'), daily: T('Thử thách ngày', 'Daily'), net: T('Đấu online', 'Online duel') }[p]}</b><small>${{ net: T('2–4 người, mỗi người một máy', '2–4 players, one device each'), classic: T('10 câu, chọn độ khó', '10 questions, pick a difficulty'), survival: T('3 mạng · giờ ngắn dần 15→5s', '3 lives · timer shrinks 15→5s'), blitz: T('Đúng +2s · sai −5s', 'Right +2s · wrong −5s'), daily: Hub.daily.done() ? T('Hôm nay đã chơi ✓', 'Played today ✓') : T('10 câu chung cho mọi người', 'Same 10 questions for all') }[p]}</small></button>`).join('')}</div>
    <div class="seg" role="group" ${play === 'classic' ? '' : 'hidden'}>${['easy', 'normal', 'hard'].map((m) => `<button data-mode="${m}" aria-pressed="${mode === m}">${{ easy: T('Dễ', 'Easy'), normal: T('Vừa · 20s', 'Normal · 20s'), hard: T('Khó · 10s', 'Hard · 10s') }[m]}</button>`).join('')}</div>
    <button class="go" id="go">${play === 'classic' || play === 'daily' ? T('Bắt đầu 10 câu', 'Start 10 questions') : T('Bắt đầu', 'Start')} →</button>
    <p class="muted" style="text-align:center">${T('Kỷ lục', 'Best')}: ${Hub.best(lbMode()) || 0}${play === 'classic' && mode !== 'hard' ? ' · ' + T('có 1 lần trợ giúp 50/50', 'one 50/50 lifeline') : ''}</p>
  </div>`;
  app.querySelectorAll('[data-topic]').forEach((b) => { b.onclick = () => { topic = b.dataset.topic; Hub.set('topic', topic); menu(); }; });
  app.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); menu(); }; });
  app.querySelectorAll('[data-play]').forEach((b) => { b.onclick = () => { if (b.dataset.play === 'net') return goNet(); play = b.dataset.play; Hub.set('play', play); menu(); }; });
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
  if (NET) { const m = /^(Digit|Numpad)([1-4])$/.exec(e.code) || (/^Key([ABCD])$/.exec(e.code)); if (m && nq && !nMine()) { e.preventDefault(); netAnswer(m[2] ? +m[2] - 1 : 'ABCD'.indexOf(m[1])); } return; }
  if (!qs || Hub.paused) return;
  const m = /^(Digit|Numpad)([1-4])$/.exec(e.code) || (/^Key([ABCD])$/.exec(e.code));
  if (!answered && m) { answer(m[2] ? +m[2] - 1 : 'ABCD'.indexOf(m[1])); e.preventDefault(); }
  else if (answered && e.code === 'Enter') { e.preventDefault(); next(); }
});
Hub.on('restart', () => { if (NET) { if (nIn) Hub.toast(T('Đang đấu online – chờ hết trận nhé', 'Online match in progress'), 1500); else netLobby(); return; } qs = null; clearTimeout(autoT); menu(); });
Hub.on('settings', () => { if (NET) { if (!nIn) netLobby(); return; } if (!qs) menu(); });

// ———— [w22] Đấu online: 2–4 người, mỗi người một máy. Cùng 10 câu (chọn từ room.seed), 15 giây/câu, trả lời nhanh được nhiều điểm hơn.
// Mỗi người gửi {t:'ans', x, i, pts}; khi đủ câu trả lời (hoặc hết giờ) mọi máy cùng hiện đáp án; máy điều phối (ghế thấp nhất còn trong phòng) chuyển câu bằng {t:'nx'}.
const NQ = 10, NLIM = 15, AV = ['🦊', '🐼', '🐸', '🦁'];
let nPlayed = [], NET = null, ME = 0, nK = 0, nIn = false, nRdy = new Set(), nGone = new Set(), nqs = null, nx = 0, nq = null, nAns = {}, nSc = [0, 0, 0, 0], nWins = [0, 0, 0, 0], nT0 = 0, nTimer = 0, nRevT = 0, nTopic = 'all', nStreak = 0;
const nRunner = () => { for (let q = 0; q < NET.n; q++) if (!nGone.has(q)) return q; return ME; };
const nName = (q) => (q === ME ? T('Bạn', 'You') : String(NET.names[q] || T('Người ', 'Player ') + (q + 1)).slice(0, 12));
const nLive = () => [...Array(NET.n).keys()].filter((q) => !nGone.has(q));
const nMine = () => !!(nAns[nx] && nAns[nx][ME]);
function nRng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function goNet() { Hub.net.lobby({ min: 2, max: 4, title: T('Đố Vui Kiến Thức', 'Trivia Time'), mode: 'net' }).then((r) => { if (r) enterNet(r); }, () => {}); }
function enterNet(r) { if (!r || NET === r) return; if (NET) leaveNet(); NET = r; ME = r.me; nK = 0; nIn = false; nRdy.clear(); nGone.clear(); nWins = [0, 0, 0, 0]; nTopic = topic; nPlayed = []; clearInterval(timer); clearTimeout(autoT); qs = null;
  r.on('msg', nMsg); r.on('leave', nLeave); r.on('back', nBack); r.on('close', nClose); netLobby(); Hub.toast('🌐 ' + T('Đã vào phòng ', 'Joined room ') + r.code, 1500); }
function leaveNet() { const r = NET; if (!r) return; NET = null; nIn = false; clearInterval(nTimer); clearTimeout(nRevT); for (const [k, f] of [['msg', nMsg], ['leave', nLeave], ['back', nBack], ['close', nClose]]) try { r.off(k, f); } catch (e) { /* */ } try { r.close(); } catch (e) { /* */ } menu(); }
function chips() { return '<div class="nchips">' + [...Array(NET.n).keys()].map((q) => `<span class="nchip${q === ME ? ' me' : ''}${nGone.has(q) ? ' gone' : ''}"><i>${AV[q]}</i>${esc(nName(q))}<b>${nSc[q]}</b>${nAns[nx] && nAns[nx][q] && !nGone.has(q) ? '<em>✓</em>' : ''}</span>`).join('') + '</div>'; }
function netLobby() { if (!NET) return; clearInterval(nTimer); const host = nRunner() === ME, tl = Object.entries(bank.topics);
  app.innerHTML = `<div class="wrap nlobby">
    <h2>🌐 ${T('Phòng', 'Room')} <span class="ncode">${esc(NET.code)}</span></h2>
    <p class="muted">${T('10 câu · 15 giây mỗi câu · trả lời đúng và nhanh để giành nhiều điểm', '10 questions · 15 s each · answer right and fast for more points')}</p>
    <div class="nplayers">${[...Array(NET.n).keys()].map((q) => `<div class="np${q === ME ? ' me' : ''}"><span class="av">${AV[q]}</span><b>${esc(nName(q))}</b><small>${nGone.has(q) ? T('Đã rời', 'Left') : nRdy.has(q) ? '✓ ' + T('Sẵn sàng', 'Ready') : T('Đang chờ…', 'Waiting…')}</small>${nK ? `<em>${nWins[q]} 🏆</em>` : ''}</div>`).join('')}</div>
    <h3 class="nh">${T('Chủ đề', 'Topic')}${host ? '' : ' · ' + T('chủ phòng chọn', 'host picks')}</h3>
    <div class="topics small">${[['all', { icon: '🎲', name: 'Tổng hợp', name_en: 'Mixed' }]].concat(tl).map(([k, t]) => `<button class="topic" data-nt="${k}" aria-pressed="${nTopic === k}" ${host ? '' : 'disabled'}><span>${t.icon}</span>${esc(Hub.lang() === 'en' ? t.name_en : t.name)}</button>`).join('')}</div>
    <button class="go" id="nready" ${nRdy.has(ME) ? 'disabled' : ''}>${nRdy.has(ME) ? T('Đang chờ mọi người…', 'Waiting for everyone…') : '✋ ' + T('Sẵn sàng', 'Ready')}</button>
    <button class="ll nleave" id="nleave">${T('Rời phòng', 'Leave room')}</button>
  </div>`;
  app.querySelectorAll('[data-nt]').forEach((b) => { b.onclick = () => { if (nRunner() !== ME) return; nTopic = b.dataset.nt; NET.send({ t: 'topic', v: nTopic }); netLobby(); }; });
  document.getElementById('nready').onclick = () => { if (nRdy.has(ME)) return; nRdy.add(ME); NET.send({ t: 'again' }); Hub.sound.play('click'); netLobby(); nTry(); };
  document.getElementById('nleave').onclick = leaveNet; }
function nTry() { if (!NET || nIn || nRunner() !== ME) return; for (const q of nLive()) if (!nRdy.has(q)) return; const k = nK + 1; NET.send({ t: 'start', k, topic: nTopic }); nStart(k, nTopic); }
function nStart(k, tp) { nK = k; nTopic = tp; nIn = true; nRdy.clear(); nSc = [0, 0, 0, 0]; nAns = {}; nStreak = 0; const pool = pickQuestions(bank, tp, 999, nRng((NET.seed ^ Math.imul(k, 0x9e3779b1)) >>> 0)), fresh = pool.filter((q) => !nPlayed.includes(q.id)); nqs = (fresh.length >= NQ ? fresh : pool).slice(0, NQ); nPlayed = nPlayed.concat(nqs.map((q) => q.id)).slice(-300); Hub.started(); nShow(0); }
function nShow(i) { nx = i; nq = nqs[i]; clearTimeout(nRevT); const q = nq;
  app.innerHTML = `<div class="wrap">
    <div class="top"><span>🌐 ${T('Câu', 'Question')} ${i + 1}/${NQ}</span><span id="nwait" class="muted"></span></div>
    ${chips()}
    <div class="prog timer"><i id="tbar" style="width:100%"></i></div>
    <div class="q">${esc(q.q)}</div>
    <div class="ans">${q.a.map((a, k) => `<button data-i="${k}"><b>${'ABCD'[k]}</b><span>${esc(a)}</span></button>`).join('')}</div>
    <div id="after"></div></div>`;
  app.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => netAnswer(+b.dataset.i); });
  nT0 = performance.now(); clearInterval(nTimer);
  nTimer = setInterval(() => { const left = NLIM - (performance.now() - nT0) / 1000, bar = document.getElementById('tbar'); if (bar) bar.style.width = Math.max(0, left / NLIM * 100) + '%'; if (left <= 0 && !nMine()) netAnswer(-1); }, 100);
  nCheck(); }
function netAnswer(i) { if (!nIn || !nq || nMine()) return; const ok = i === nq.c, left = NLIM - (performance.now() - nT0) / 1000, pts = ok ? 100 + Math.round(60 * Math.max(0, left) / NLIM) + Math.min(5, nStreak) * 10 : 0;
  nStreak = ok ? nStreak + 1 : 0; if (ok) Hub.sound.play('eat'); else { Hub.sound.play('error'); Hub.vibrate(30); }
  const b = app.querySelector(`[data-i="${i}"]`); if (b) b.classList.add('picked'); app.querySelectorAll('[data-i]').forEach((x) => { x.disabled = true; });
  (nAns[nx] = nAns[nx] || {})[ME] = { i, pts }; NET.send({ t: 'ans', x: nx, i, pts }); nCheck(); }
function nCheck() { if (!nIn) return; const a = nAns[nx] || {}, live = nLive(), got = live.filter((q) => a[q]).length; const w = document.getElementById('nwait'); if (w) w.textContent = nMine() ? T('Đã trả lời ', 'Answered ') + got + '/' + live.length : '';
  const ch = app.querySelector('.nchips'); if (ch) ch.outerHTML = chips();
  if (got >= live.length && !document.querySelector('.nreveal')) nReveal(); }
function nReveal() { clearInterval(nTimer); const q = nq, a = nAns[nx] || {};
  for (const s of Object.keys(a)) nSc[s] += a[s].pts;
  app.querySelectorAll('[data-i]').forEach((b) => { const k = +b.dataset.i; b.disabled = true; if (k === q.c) b.classList.add('right'); else if (a[ME] && k === a[ME].i) b.classList.add('wrong');
    const who = Object.keys(a).filter((s) => a[s].i === k).map((s) => AV[s]).join(''); if (who) b.insertAdjacentHTML('beforeend', `<i class="who">${who}</i>`); });
  const me = a[ME], ok = me && me.i === q.c; const ch = app.querySelector('.nchips'); if (ch) ch.outerHTML = chips();
  document.getElementById('after').innerHTML = `<div class="exp nreveal"><b>${ok ? '✅ ' + T('Chính xác!', 'Correct!') + ' +' + me.pts : me && me.i < 0 ? '⏰ ' + T('Hết giờ!', "Time's up!") : '❌ ' + T('Chưa đúng.', 'Not quite.')}</b> ${esc(q.e)}</div><p class="muted" style="text-align:center">${nx + 1 < NQ ? T('Câu tiếp theo sắp tới…', 'Next question coming…') : T('Sắp có kết quả…', 'Results coming…')}</p>`;
  if (nRunner() === ME) { const x = nx; nRevT = setTimeout(() => { if (!NET || !nIn || nx !== x) return; NET.send({ t: 'nx', x: x + 1, a: nAns[x] || {} }); nNext(x + 1); }, 3200); } }
function nNext(x) { if (x !== nx + 1) return; if (x >= NQ) nFinish(); else nShow(x); }
function nFinish() { nIn = false; clearInterval(nTimer); const live = [...Array(NET.n).keys()], best = Math.max(...live.map((q) => nSc[q])), winners = live.filter((q) => nSc[q] === best && !nGone.has(q)); winners.forEach((q) => { nWins[q]++; });
  const won = winners.includes(ME), rank = 1 + live.filter((q) => nSc[q] > nSc[ME]).length; let tot = Hub.get('netWins', 0); if (won) { tot++; Hub.set('netWins', tot); Hub.unlock('first'); }
  const lines = live.slice().sort((x, y) => nSc[y] - nSc[x]).map((q, k) => (k + 1) + '. ' + AV[q] + ' ' + nName(q) + ' – ' + nSc[q] + T(' điểm', ' pts') + (nGone.has(q) ? ' (' + T('đã rời', 'left') + ')' : ''));
  Hub.gameOver({ won, mode: 'net', score: won ? tot : undefined, format: (v) => v + T(' trận thắng online', ' online wins'), title: won ? (winners.length > 1 ? T('Đồng hạng nhất!', 'Tied for 1st!') : T('Bạn thắng!', 'You win!')) : T('Bạn hạng ', 'You placed #') + rank, lines: [T('Phòng ', 'Room ') + NET.code + ' · ' + T('trận ', 'match ') + nK].concat(lines), delay: 400 }); }
function nMsg(d, from) { if (!NET || !d) return;
  if (d.t === 'again') { nRdy.add(from); if (!nIn) netLobby(); nTry(); }
  else if (d.t === 'topic') { nTopic = d.v; if (!nIn) netLobby(); }
  else if (d.t === 'start') { if (d.k > nK || !nIn) nStart(d.k, d.topic); }
  else if (d.t === 'ans') { if (!nIn || d.x < nx) return; (nAns[d.x] = nAns[d.x] || {})[from] = { i: d.i, pts: d.pts }; if (d.x === nx) nCheck(); }
  else if (d.t === 'nx') { if (nIn) { if (!document.querySelector('.nreveal') && d.x === nx + 1) { nAns[nx] = Object.assign(nAns[nx] || {}, d.a || {}); nReveal(); } clearTimeout(nRevT); nNext(d.x); } }
  else if (d.t === 'sync') { if (d.k !== nK || !nIn) return; for (const x of Object.keys(d.ans)) { nAns[x] = Object.assign(nAns[x] || {}, d.ans[x]); } if (d.x > nx) { nSc = d.sc; nShow(d.x); } else nCheck(); } }
function nLeave(seat) { if (!NET || nGone.has(seat)) return; nGone.add(seat); nRdy.delete(seat); if (nIn) nCheck(); else { netLobby(); nTry(); } }
function nBack() { if (NET && nIn && nRunner() === ME) NET.send({ t: 'sync', k: nK, x: nx, ans: nAns, sc: nSc }); }
function nClose() { if (!NET) return; for (let q = 0; q < NET.n; q++) if (q !== ME) nGone.add(q); Hub.toast(T('Mất kết nối phòng', 'Room connection lost'), 2000); if (nIn) nCheck(); }
window.__t = { get net() { return NET; }, get nx() { return nx; }, get nq() { return nq; }, get nIn() { return nIn; }, get nSc() { return nSc; }, get nWins() { return nWins; }, netAnswer, nMine: () => nMine() };

fetch('questions.json').then((r) => r.json()).then((j) => { bank = j; menu(); if (NETOK) { Hub.on('netjoin', enterNet); if (Hub.net.room) enterNet(Hub.net.room); } }).catch((e) => Hub.error(e));
