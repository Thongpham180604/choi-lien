// Tiến Lên Miền Nam – bạn đấu với 3 máy.
import { deal, classify, beats, aiChoose, newRound, play, pass, over, rank, suit, label, RANKS, SUITS } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const handEl = $('hand'), pileEl = $('pile'), msgEl = $('msg');
const NAMES = [['🙂', 'Bạn', 'You'], ['🐱', 'Mèo Mun', 'Kitty'], ['🐻', 'Gấu Bông', 'Teddy'], ['🐰', 'Thỏ Ngọc', 'Bunny']];
const POINTS = [3, 1, -1, -3];

// [w21] độ khó máy: Dễ (hay đánh bừa), Vừa (như cũ), Khó (tính số lượt cần để hết bài – mô phỏng 600 ván: về nhất 35% so với 22–25%)
const LV = ['easy', 'hard', 'expert']; let aiLv = Hub.get('ailv', 'hard'); if (!LV.includes(aiLv)) aiLv = 'hard';
const lvName = (l) => ({ easy: T('Dễ', 'Easy'), hard: T('Vừa', 'Normal'), expert: T('Khó', 'Hard') }[l]);
let st, sel = new Set(), sortMode = 'rank', busy = false, aiTimer = 0, lastWinner = Hub.get('lastWinner', -1), chopped = false;
let pts = Hub.get('pts', 0);

function cardEl(c) {
  const d = document.createElement('div');
  d.className = 'card' + (suit(c) >= 2 ? ' red' : '');
  d.innerHTML = '<span class="r">' + RANKS[rank(c)] + '<small>' + SUITS[suit(c)] + '</small></span><span class="big">' + SUITS[suit(c)] + '</span>';
  d.setAttribute('aria-label', label(c));
  return d;
}
function sorted(h) {
  return sortMode === 'rank' ? h.slice().sort((a, b) => a - b) : h.slice().sort((a, b) => suit(a) - suit(b) || a - b);
}
function renderHand() {
  handEl.innerHTML = '';
  const h = sorted(st.hands[0]);
  const w = handEl.clientWidth || 360, cw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cardw')) || (window.innerHeight <= 640 ? 48 : 58);
  // màn hẹp: chia 2 hàng để mỗi lá đủ rộng cho ngón tay (thay vì 13 lá chồng sát nhau)
  const step1 = h.length > 1 ? (w - 8 - cw) / (h.length - 1) : cw, two = h.length > 7 && step1 < 34;
  const rows = two ? [h.slice(0, Math.ceil(h.length / 2)), h.slice(Math.ceil(h.length / 2))] : [h];
  handEl.classList.toggle('two', two);
  for (const row of rows) {
    const r = document.createElement('div'); r.className = 'hrow';
    const ov = row.length > 1 ? Math.min(-4, Math.max(-cw + 14, (w - 8 - cw * row.length) / (row.length - 1))) : 0;
    r.style.setProperty('--ov', ov + 'px');
    for (const c of row) {
      const d = cardEl(c); d.dataset.c = c;
      d.tabIndex = 0; d.setAttribute('role', 'button'); d.setAttribute('aria-pressed', sel.has(c));
      if (sel.has(c)) d.classList.add('sel');
      d.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(c, !sel.has(c)); } };
      r.appendChild(d);
    }
    handEl.appendChild(r);
  }
}
function toggle(c, on) { if (sel.has(c) === on) return; if (on) sel.add(c); else sel.delete(c); Hub.sound.tone(on ? 760 : 520, 0.04, 'triangle', 0.05); renderHand(); updateButtons(); }
// chạm để chọn / bỏ chọn; kéo ngón tay lướt qua nhiều lá để chọn cả dãy (sảnh, đôi thông) một lần
let drag = null;
handEl.addEventListener('pointerdown', (e) => { const d = e.target.closest('.card'); if (!d || !st) return; e.preventDefault(); const c = +d.dataset.c; drag = { on: !sel.has(c), last: c }; toggle(c, drag.on); });
addEventListener('pointermove', (e) => { if (!drag) return; const el = document.elementFromPoint(e.clientX, e.clientY), d = el && el.closest && el.closest('.hand .card'); if (!d) return; const c = +d.dataset.c; if (c === drag.last) return; drag.last = c; toggle(c, drag.on); });
addEventListener('pointerup', () => { drag = null; }); addEventListener('pointercancel', () => { drag = null; });
function renderOpps() {
  for (let p = 1; p <= 3; p++) {
    const el = document.querySelector('.opp[data-p="' + p + '"]');
    const n = st.hands[p].length, place = st.out.indexOf(p);
    el.classList.toggle('turn', st.turn === p && !over(st));
    el.innerHTML = '<div class="av">' + NAMES[p][0] + '</div><div class="n">' + T(NAMES[p][1], NAMES[p][2]) + ' · ' + n + '</div>' +
      (place >= 0 ? '<div class="place">' + T('Về ', '#') + (place + 1) + '</div>' : '<div class="backs">' + '<i></i>'.repeat(Math.min(n, 13)) + '</div>') +
      '<div class="bubble" id="b' + p + '"></div>';
  }
  document.querySelector('.meinfo').classList.toggle('turn', st.turn === 0 && !over(st));
  $('pts').textContent = T('Điểm', 'Points') + ': ' + pts;
}
const FROM = [[0, 160], [150, 0], [0, -150], [-150, 0]]; let lastBy = 0;
function renderPile() {
  pileEl.innerHTML = ''; pileEl.style.setProperty('--fx', FROM[lastBy][0] + 'px'); pileEl.style.setProperty('--fy', FROM[lastBy][1] + 'px');
  if (st.last && st.lastCards) for (const c of st.lastCards.slice().sort((a, b) => a - b)) pileEl.appendChild(cardEl(c));
  pileEl.classList.toggle('chop', chopped);
}
function bubble(p, text) {
  const el = p === 0 ? $('meBubble') : $('b' + p);
  if (!el) return;
  el.textContent = text; el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 1100);
}
function comboName(c) {
  const m = { single: T('Lẻ', 'Single'), pair: T('Đôi', 'Pair'), triple: T('Ba', 'Triple'), quad: T('Tứ quý', 'Four of a kind'), seq: T('Sảnh ', 'Straight ') + c.len, dseq: c.len + T(' đôi thông', ' pairs in a row') };
  return m[c.type];
}
function updateButtons() {
  const mine = st.turn === 0 && !over(st) && st.hands[0].length && !busy;
  const c = classify([...sel]);
  const okFirst = st.first == null || sel.has(st.first);
  $('play').disabled = !mine || !c || !beats(c, st.last) || !okFirst;
  $('pass').disabled = !mine || !st.last;
  $('hint').disabled = !mine;
  if (over(st)) msgEl.textContent = '';
  else if (st.turn === 0 && st.hands[0].length) msgEl.textContent = st.first != null ? T('Bạn đi trước – phải đánh kèm 3♠', 'You lead – must include 3♠') : !st.last ? T('Bạn được đánh tự do', 'Your lead') : T('Đè bài hoặc bỏ lượt', 'Beat it or pass');
  else msgEl.textContent = '';
}
function renderAll() { renderOpps(); renderPile(); renderHand(); updateButtons(); persist(); }

function minOpp(p) { return Math.min(...[0, 1, 2, 3].filter((q) => q !== p && st.hands[q].length).map((q) => st.hands[q].length), 13); }
function afterMove(p, cards) {
  if (cards) {
    lastBy = p; const c = classify(cards);
    chopped = st.log.length && st.log[st.log.length - 1].chop;
    bubble(p, chopped ? T('Chặt! ', 'Chop! ') + comboName(c) : comboName(c));
    Hub.sound.play(chopped ? 'boom' : c.type === 'quad' || c.type === 'dseq' ? 'bonus' : 'move');
    if (p === 0) { if (chopped) Hub.unlock('chop'); if (c.type === 'quad') Hub.unlock('quad'); if (c.type === 'dseq') Hub.unlock('dseq'); }
    if (!st.hands[p].length) { bubble(p, T('Về thứ ', 'Finished #') + (st.out.indexOf(p) + 1)); Hub.sound.play('bonus'); }
  } else { bubble(p, T('Bỏ lượt', 'Pass')); chopped = false; }
  if (!st.last) chopped = false;
  renderAll();
  if (over(st)) { finish(); return; }
  if (st.hands[0].length === 0 && !over(st)) { schedule(250); return; }
  if (st.turn !== 0) schedule();
}
function schedule(ms) {
  clearTimeout(aiTimer);
  aiTimer = setTimeout(aiStep, ms != null ? ms : (Hub.reducedMotion ? 350 : 750));
}
function aiStep() {
  if (over(st) || Hub.paused) { if (Hub.paused) schedule(400); return; }
  const p = st.turn;
  if (p === 0 && st.hands[0].length) return;
  const pick = aiChoose(st.hands[p], { last: st.last, mustHave: st.first ?? undefined, minOpp: minOpp(p), level: aiLv });
  if (pick && play(st, p, pick)) afterMove(p, pick);
  else if (pass(st, p)) afterMove(p, null);
  else { const forced = aiChoose(st.hands[p], { minOpp: 13 }); play(st, p, forced); afterMove(p, forced); }
}
function humanPlay() {
  const cards = [...sel];
  if (!play(st, 0, cards)) { Hub.sound.play('error'); return; }
  sel.clear(); afterMove(0, cards);
}
function humanPass() { if (pass(st, 0)) { sel.clear(); afterMove(0, null); } }
function hint() {
  const pick = aiChoose(st.hands[0], { last: st.last, mustHave: st.first ?? undefined, minOpp: minOpp(0), level: 'hard' });
  sel = new Set(pick || []);
  if (pick) Hub.sound.tone(990, 0.06, 'sine', 0.06);
  if (!pick) bubble(0, T('Nên bỏ lượt', 'Better pass'));
  renderHand(); updateButtons();
}
function finish() {
  clearTimeout(aiTimer);
  Hub.clearSave();
  const place = st.out.indexOf(0);
  const gain = POINTS[place];
  pts += gain; Hub.set('pts', pts);
  lastWinner = st.out[0]; Hub.set('lastWinner', lastWinner);
  const lines = st.out.map((p, i) => (i + 1) + '. ' + NAMES[p][0] + ' ' + T(NAMES[p][1], NAMES[p][2]) + ' (' + (POINTS[i] > 0 ? '+' : '') + POINTS[i] + ')');
  if (place === 0) {
    const w = (Hub.get('wins', 0) || 0) + 1; Hub.set('wins', w);
    Hub.unlock('win'); if (w >= 5) Hub.unlock('win5'); if (w >= 20) Hub.unlock('win20');
    if ([1, 2, 3].every((q) => st.hands[q].length >= 7)) Hub.unlock('sweep');
  }
  if (pts >= 20) Hub.unlock('pts20');
  Hub.gameOver({ won: place <= 1, score: pts, format: (v) => v + ' ' + T('điểm', 'pts'), title: place === 0 ? T('Bạn về Nhất!', 'You came 1st!') : T('Bạn về thứ ', 'You came #') + (place + 1), lines: [T('Ván này', 'This game') + ': ' + (gain > 0 ? '+' : '') + gain + ' · ' + T('Tổng', 'Total') + ': ' + pts].concat(lines), delay: 1200 });
}
function newGame() {
  clearTimeout(aiTimer); sel.clear(); chopped = false;
  const hands = deal();
  let leader = lastWinner, first = null;
  if (leader < 0) { leader = hands.findIndex((h) => h.includes(0)); first = 0; }
  st = newRound(hands, leader, first);
  Hub.started();
  renderAll();
  if (st.turn !== 0) schedule(900);
}
function persist() { if (!over(st)) Hub.save({ st, pts }); }

$('play').onclick = humanPlay;
$('pass').onclick = humanPass;
$('hint').onclick = hint;
$('lvl').onclick = () => { aiLv = LV[(LV.indexOf(aiLv) + 1) % 3]; Hub.set('ailv', aiLv); $('lvlT').textContent = lvName(aiLv); Hub.toast('🤖 ' + T('Máy ', 'CPU: ') + lvName(aiLv) + (st && !over(st) ? T(' (áp dụng ngay)', ' (applies now)') : ''), 1500); Hub.sound.play('click'); };
$('sort').onclick = () => { sortMode = sortMode === 'rank' ? 'suit' : 'rank'; renderHand(); };
window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && !$('play').disabled) humanPlay();
  else if (e.code === 'KeyB' && !$('pass').disabled) humanPass();
  else if (e.code === 'KeyH' && !$('hint').disabled) hint();
});
window.addEventListener('resize', () => st && renderHand());
Hub.on('restart', newGame);
Hub.on('resume', () => { if (st && st.turn !== 0 && !over(st)) schedule(); });
function labels() {
  $('meName').textContent = '🙂 ' + T('Bạn', 'You');
  for (const [k, vi, en] of [['sort', 'Xếp', 'Sort'], ['hint', 'Gợi ý', 'Hint'], ['pass', 'Bỏ lượt', 'Pass'], ['play', 'Đánh', 'Play']]) document.querySelector('[data-t="' + k + '"]').textContent = T(vi, en); $('lvlT').textContent = lvName(aiLv);
  if (st) renderAll();
}
Hub.on('settings', labels);
labels();

const saved = Hub.load();
if (saved && saved.st && Array.isArray(saved.st.hands) && saved.st.hands.length === 4 && !over(saved.st)) {
  st = saved.st; Hub.started(); renderAll(); if (st.turn !== 0 || !st.hands[0].length) schedule(900);
} else newGame();

