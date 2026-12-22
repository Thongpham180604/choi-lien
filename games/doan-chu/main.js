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
  if (NET) return nLobby();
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
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === (NET ? nLang : lang)));
  document.querySelectorAll('[data-kind]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.kind === kind); b.textContent = { daily: '📅 ' + T('Hôm nay', 'Today'), practice: '🔁 ' + T('Luyện tập', 'Practice'), speed: '⚡ ' + T('Tốc độ', 'Speed'), net: '🌐 Online' }[b.dataset.kind]; });
  const hb = document.getElementById('hard'); hb.setAttribute('aria-pressed', hard); hb.textContent = '🔥 ' + T('Khó', 'Hard'); hb.disabled = st.rows.length > 0 && !st.done; hb.hidden = !!NET;
  speedTick(); nStrip();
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
  if (!st || st.done || Hub.paused || (NET && !nIn)) return;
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
  if (st.kind === 'net') { nRow(); return; }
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
document.querySelectorAll('[data-lang]').forEach((b) => { b.onclick = () => { if (NET) { if (!nIn && nRunner() === ME) { nLang = b.dataset.lang; NET.send({ t: 'lang', v: nLang }); nLobby(); } b.blur(); return; } lang = b.dataset.lang; Hub.set('lang', lang); if (kind === 'speed') { sp.over = true; clearInterval(sp.timer); sp.timer = 0; } else kind = 'daily'; newGame(); b.blur(); }; });
// ———— [w22] Đua đoán chữ online: 2–4 người, mỗi người một máy. Cùng 3 từ (chọn từ room.seed theo ngôn ngữ chủ phòng chọn), 3 phút mỗi từ.
// Mỗi lượt đoán gửi {t:'row', r, res, done, won, pts} – người khác chỉ thấy màu ô, không thấy chữ. Điểm: (7 − số lượt) × 100 + thưởng nhanh (tối đa 60).
const NETOK = !!(Hub.net && Hub.net.supported), NR = 3, NLIM = 180, AV = ['🦊', '🐼', '🐸', '🦁'];
let nPlayed = [], NET = null, ME = 0, nK = 0, nIn = false, nRd = 0, nRdy = new Set(), nGone = new Set(), nOpp = {}, nSc = [0, 0, 0, 0], nWins = [0, 0, 0, 0], nT0 = 0, nTick = 0, nNxT = 0, nLang = 'vi', nWords = [], nShown = -1;
const nRunner = () => { for (let q = 0; q < NET.n; q++) if (!nGone.has(q)) return q; return ME; };
const nName = (q) => (q === ME ? T('Bạn', 'You') : String(NET.names[q] || T('Người ', 'Player ') + (q + 1)).slice(0, 12));
const nLive = () => [...Array(NET.n).keys()].filter((q) => !nGone.has(q));
function nRng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const oppsEl = document.getElementById('opps'), spdEl = document.getElementById('spd');
if (NETOK) { const sg = document.querySelector('[data-kind]').parentElement; sg.insertAdjacentHTML('beforeend', '<button data-kind="net">🌐 Online</button>'); }
function nStrip() { if (!oppsEl) return; if (!NET) { oppsEl.hidden = true; return; } oppsEl.hidden = false; const r = nRd;
  oppsEl.innerHTML = [...Array(NET.n).keys()].map((q) => { const o = (nOpp[q] || {})[r] || { rows: [] }; const done = o.done; return `<div class="op${q === ME ? ' me' : ''}${nGone.has(q) ? ' gone' : ''}"><div class="oh"><i>${AV[q]}</i><b>${esc(nName(q))}</b><em>${nSc[q]}</em></div>` +
    (q === ME ? '' : `<div class="mini">${[0, 1, 2, 3, 4, 5].map((k) => `<div class="mr">${(o.rows[k] || ['', '', '', '', '']).map((c) => `<span class="${c}"></span>`).join('')}</div>`).join('')}</div>`) + `<small>${!nIn ? (nRdy.has(q) ? '✓ ' + T('Sẵn sàng', 'Ready') : nGone.has(q) ? T('Đã rời', 'Left') : T('Đang chờ…', 'Waiting…')) : done ? (o.won ? '✅ ' + o.rows.length + '/6' : '❌') : '✏️ ' + o.rows.length + '/6'}</small></div>`; }).join(''); }
function esc(x) { return String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
function nTimer() { if (!spdEl || !NET) return; spdEl.hidden = false; if (!nIn) { spdEl.textContent = '🌐 ' + T('Phòng ', 'Room ') + NET.code; spdEl.classList.remove('low'); return; } const left = Math.max(0, NLIM - (performance.now() - nT0) / 1000);
  spdEl.textContent = T('Từ ', 'Word ') + (nRd + 1) + '/' + NR + ' · ⏱ ' + Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'); spdEl.classList.toggle('low', left < 30);
  if (left <= 0 && st && !st.done && st.kind === 'net') { st.done = true; st.won = false; render(false); nRow(); } }
async function goNet() { Hub.net.lobby({ min: 2, max: 4, title: T('Đoán Chữ', 'Daily Word'), mode: 'net' }).then((r) => { if (r) enterNet(r); else render(false); }, () => render(false)); }
function enterNet(r) { if (!r || NET === r) return; if (NET) leaveNet(); NET = r; ME = r.me; kind = 'net'; nK = 0; nIn = false; nRdy.clear(); nGone.clear(); nWins = [0, 0, 0, 0]; nSc = [0, 0, 0, 0]; nOpp = {}; nLang = lang; nPlayed = []; sp.over = true; clearInterval(sp.timer); sp.timer = 0;
  r.on('msg', nMsg); r.on('leave', nLeave); r.on('back', nBack); r.on('close', nClose); clearInterval(nTick); nTick = setInterval(nTimer, 250); nLobby(); Hub.toast('🌐 ' + T('Đã vào phòng ', 'Joined room ') + r.code, 1500); }
function leaveNet() { const r = NET; if (!r) return; NET = null; nIn = false; clearInterval(nTick); clearTimeout(nNxT); if (spdEl) spdEl.hidden = true; for (const [k, f] of [['msg', nMsg], ['leave', nLeave], ['back', nBack], ['close', nClose]]) try { r.off(k, f); } catch (e) { /* */ } try { r.close(); } catch (e) { /* */ } if (kind === 'net') kind = 'practice'; nStrip(); }
async function nLobby() { if (!NET) return; nIn = false; await words(nLang); st = { lang: nLang, kind: 'net', day: null, answer: '', rows: [], cur: '', done: true, won: false }; render(false); nTimer();
  boardEl.insertAdjacentHTML('beforeend', `<div class="nlob"><b>🌐 ${T('Phòng', 'Room')} ${esc(NET.code)}</b><span>${T('Đua đoán 3 từ · 3 phút mỗi từ', 'Race to solve 3 words · 3 min each')} · ${nLang === 'vi' ? '🇻🇳 ' + T('Tiếng Việt', 'Vietnamese') : '🇬🇧 English'}${nRunner() === ME ? '' : ' (' + T('chủ phòng chọn', 'host picks') + ')'}</span>
    <button class="nready" id="nready" ${nRdy.has(ME) ? 'disabled' : ''}>${nRdy.has(ME) ? T('Đang chờ mọi người…', 'Waiting for everyone…') : '✋ ' + T('Sẵn sàng', 'Ready')}</button><button class="nleave" id="nleave">${T('Rời phòng', 'Leave room')}</button></div>`);
  document.getElementById('nready').onclick = () => { if (nRdy.has(ME)) return; nRdy.add(ME); NET.send({ t: 'again' }); Hub.sound.play('click'); nLobby(); nTry(); };
  document.getElementById('nleave').onclick = () => { leaveNet(); kind = 'daily'; newGame(); }; }
function nTry() { if (!NET || nIn || nRunner() !== ME) return; for (const q of nLive()) if (!nRdy.has(q)) return; const k = nK + 1; NET.send({ t: 'start', k, lang: nLang }); nStart(k, nLang); }
async function nStart(k, lg) { nK = k; nLang = lg; nIn = true; nRdy.clear(); nSc = [0, 0, 0, 0]; nOpp = {}; const w = await words(lg), rnd = nRng((NET.seed ^ Math.imul(k, 0x9e3779b1)) >>> 0); nWords = []; for (let g = 0; nWords.length < NR; g++) { const x = w.answers[Math.floor(rnd() * w.answers.length)]; if (!nWords.includes(x) && (g > 200 || !nPlayed.includes(x))) nWords.push(x); } nPlayed = nPlayed.concat(nWords).slice(-60);
  Hub.started(); nRound(0); }
function nRound(r) { nRd = r; nShown = -1; clearTimeout(nNxT); st = { lang: nLang, kind: 'net', day: null, answer: nWords[r], rows: [], cur: '', done: false, won: false }; nT0 = performance.now(); render(false); nTimer(); }
function nRow() { const won = st.won, secs = (performance.now() - nT0) / 1000, pts = won ? (7 - st.rows.length) * 100 + Math.max(0, Math.round(60 - secs / 2)) : 0;
  const me = ((nOpp[ME] = nOpp[ME] || {})[nRd] = { rows: st.rows.map((x) => x.res), done: st.done, won, pts }); NET.send({ t: 'row', r: nRd, rows: me.rows, done: me.done, won, pts }); nStrip(); if (st.done) { Hub.toast(won ? '✅ +' + pts : T('Từ là ', 'It was ') + st.answer.toUpperCase(), 1600); nCheck(); } }
function nCheck() { if (!nIn || nShown === nRd) return; const live = nLive(); if (!live.every((q) => (nOpp[q] || {})[nRd] && nOpp[q][nRd].done)) return; nShown = nRd;
  for (const q of Object.keys(nOpp)) { const o = nOpp[q][nRd]; if (o) nSc[q] += o.pts; } nStrip();
  Hub.toast('🔤 ' + nWords[nRd].toUpperCase() + ' · ' + live.map((q) => AV[q] + ' ' + ((nOpp[q][nRd] || {}).won ? (nOpp[q][nRd].rows.length) + '/6' : '✗')).join('  '), 2600);
  if (nRunner() === ME) { const r = nRd; nNxT = setTimeout(() => { if (!NET || !nIn || nRd !== r) return; const a = {}; for (const q of Object.keys(nOpp)) if (nOpp[q][r]) a[q] = nOpp[q][r]; NET.send({ t: 'nr', r: r + 1, a }); nNext(r + 1); }, 3000); } }
function nNext(r) { if (r !== nRd + 1) return; if (r >= NR) nFinish(); else nRound(r); }
function nFinish() { nIn = false; const all = [...Array(NET.n).keys()], best = Math.max(...all.map((q) => nSc[q])), win = all.filter((q) => nSc[q] === best && !nGone.has(q)); win.forEach((q) => { nWins[q]++; });
  const won = win.includes(ME), rank = 1 + all.filter((q) => nSc[q] > nSc[ME]).length; let tot = Hub.get('netWins', 0); if (won) { tot++; Hub.set('netWins', tot); Hub.unlock('first'); }
  st.done = true; render(false);
  Hub.gameOver({ won, mode: 'net', score: won ? tot : undefined, format: (v) => v + T(' trận thắng online', ' online wins'), title: won ? (win.length > 1 ? T('Đồng hạng nhất!', 'Tied for 1st!') : T('Bạn thắng!', 'You win!')) : T('Bạn hạng ', 'You placed #') + rank,
    lines: [T('Các từ: ', 'Words: ') + nWords.map((x) => x.toUpperCase()).join(' · ')].concat(all.slice().sort((x, y) => nSc[y] - nSc[x]).map((q, k) => (k + 1) + '. ' + AV[q] + ' ' + nName(q) + ' – ' + nSc[q] + T(' điểm', ' pts'))), delay: 300 }); }
function nMsg(d, from) { if (!NET || !d) return;
  if (d.t === 'again') { nRdy.add(from); if (!nIn) nLobby(); nTry(); }
  else if (d.t === 'lang') { nLang = d.v; if (!nIn) nLobby(); }
  else if (d.t === 'start') { if (d.k > nK || !nIn) nStart(d.k, d.lang); }
  else if (d.t === 'row') { if (!nIn || d.r < nRd) return; (nOpp[from] = nOpp[from] || {})[d.r] = { rows: d.rows, done: d.done, won: d.won, pts: d.pts }; nStrip(); if (d.r === nRd) nCheck(); }
  else if (d.t === 'nr') { if (!nIn) return; for (const q of Object.keys(d.a || {})) (nOpp[q] = nOpp[q] || {})[d.r - 1] = d.a[q]; if (nShown !== nRd && d.r === nRd + 1) { for (const q of nLive()) if (!(nOpp[q] || {})[nRd]) (nOpp[q] = nOpp[q] || {})[nRd] = { rows: [], done: true, won: false, pts: 0 }; nCheck(); } clearTimeout(nNxT); nNext(d.r); } }
function nLeave(seat) { if (!NET || nGone.has(seat)) return; nGone.add(seat); nRdy.delete(seat); if (nIn) nCheck(); else { nLobby(); nTry(); } }
function nBack() { if (NET && nIn) { const o = (nOpp[ME] || {})[nRd]; if (o) NET.send({ t: 'row', r: nRd, rows: o.rows, done: o.done, won: o.won, pts: o.pts }); } }
function nClose() { if (!NET) return; for (let q = 0; q < NET.n; q++) if (q !== ME) nGone.add(q); Hub.toast(T('Mất kết nối phòng', 'Room connection lost'), 2000); if (nIn) nCheck(); }
if (NETOK) { Hub.on('netjoin', enterNet); if (Hub.net.room) setTimeout(() => enterNet(Hub.net.room), 0); }
window.__t = { get st() { return st; }, get net() { return NET; }, get nIn() { return nIn; }, get nRd() { return nRd; }, get nSc() { return nSc; }, get nWins() { return nWins; }, get words() { return nWords; }, press, allowed: () => [...LISTS[nLang].allowed].slice(0, 400) };
document.querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => { if (b.dataset.kind === 'net') { b.blur(); if (!NET) goNet(); return; } if (NET) leaveNet(); kind = b.dataset.kind; sp.over = true; clearInterval(sp.timer); sp.timer = 0; newGame(); b.blur(); }; });
document.getElementById('hard').onclick = (e) => { if (st && st.rows.length && !st.done) return; hard = !hard; Hub.set('hard', hard); Hub.toast(hard ? T('Khó: chữ xanh phải giữ chỗ, chữ vàng phải dùng lại (+50 điểm)', 'Hard: greens stay in place, yellows must be reused (+50 pts)') : T('Đã tắt chế độ Khó', 'Hard mode off'), 2200); render(false); e.currentTarget.blur(); };
Hub.on('restart', () => { if (NET) { if (nIn) Hub.toast(T('Đang đua online – chờ hết trận nhé', 'Online race in progress'), 1500); else nLobby(); return; } if (kind !== 'speed') kind = 'practice'; sp.over = true; clearInterval(sp.timer); sp.timer = 0; newGame(); });
Hub.on('settings', () => { buildKb(); if (st) render(false); });
buildKb();
newGame().catch((e) => Hub.error(e));
