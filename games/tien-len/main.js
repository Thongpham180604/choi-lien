Hub.menuPos = 'tr'; // [w28] góc trái có nhãn Online / đối thủ: nút ☰ của Hub sang góc phải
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
// [w22] Online – mỗi người một máy (2–4 người qua mã phòng; ghế trống do máy chơi). Bài chia từ room.seed nên mọi máy có cùng ván; mỗi máy chỉ hiện bài của chính mình.
// Mỗi nước đi gửi {t:'mv', k, p, c}; máy "điều phối" (ghế người thấp nhất còn trong phòng) chơi thay các ghế máy.
const NETOK = !!(Hub.net && Hub.net.supported);
let NET = null, ME = 0, netK = 0, mvK = 0, mvBuf = {}, netRdy = new Set(), gone = new Set(), netTally = [0, 0, 0, 0], netLastWin = -1, inMatch = false;
const rel = (p) => (p - ME + 4) % 4;
const isHuman = (p) => (NET ? p < NET.n && !gone.has(p) : p === 0);
const runner = () => { if (!NET) return 0; for (let q = 0; q < NET.n; q++) if (!gone.has(q)) return q; return ME; };
const AVH = ['🙂', '😎', '🤠', '🥳'];
const avOf = (p) => (NET && p < NET.n ? AVH[p] : NAMES[p][0]);
const nameOf = (p) => (!NET ? T(NAMES[p][1], NAMES[p][2]) : p === ME ? T('Bạn', 'You') : p < NET.n ? String(NET.names[p] || T('Người ', 'Player ') + (p + 1)).slice(0, 12) + (gone.has(p) ? ' 🤖' : '') : T(NAMES[p][1], NAMES[p][2]) + ' 🤖');
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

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
  const h = sorted(st.hands[ME]);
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
  for (let d = 1; d <= 3; d++) {
    const el = document.querySelector('.opp[data-p="' + d + '"]'), p = (ME + d) % 4;
    const n = st.hands[p].length, place = st.out.indexOf(p);
    el.classList.toggle('turn', st.turn === p && !over(st) && (inMatch || !NET));
    el.classList.toggle('human', !!NET && isHuman(p));
    el.innerHTML = '<div class="av">' + avOf(p) + '</div><div class="n">' + esc(nameOf(p)) + ' · ' + n + '</div>' +
      (place >= 0 ? '<div class="place">' + T('Về ', '#') + (place + 1) + '</div>' : '<div class="backs">' + '<i></i>'.repeat(Math.min(n, 13)) + '</div>') +
      '<div class="bubble" id="b' + d + '"></div>';
  }
  document.querySelector('.meinfo').classList.toggle('turn', st.turn === ME && !over(st) && (inMatch || !NET));
  $('pts').textContent = NET ? T('Phòng', 'Room') + ': ' + (netTally[ME] > 0 ? '+' : '') + netTally[ME] : T('Điểm', 'Points') + ': ' + pts;
}
const FROM = [[0, 160], [150, 0], [0, -150], [-150, 0]]; let lastBy = 0;
function renderPile() {
  pileEl.innerHTML = ''; pileEl.style.setProperty('--fx', FROM[rel(lastBy)][0] + 'px'); pileEl.style.setProperty('--fy', FROM[rel(lastBy)][1] + 'px');
  if (st.last && st.lastCards) for (const c of st.lastCards.slice().sort((a, b) => a - b)) pileEl.appendChild(cardEl(c));
  pileEl.classList.toggle('chop', chopped);
}
function bubble(p, text) {
  const el = rel(p) === 0 ? $('meBubble') : $('b' + rel(p));
  if (!el) return;
  el.textContent = text; el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 1100);
}
function comboName(c) {
  const m = { single: T('Lẻ', 'Single'), pair: T('Đôi', 'Pair'), triple: T('Ba', 'Triple'), quad: T('Tứ quý', 'Four of a kind'), seq: T('Sảnh ', 'Straight ') + c.len, dseq: c.len + T(' đôi thông', ' pairs in a row') };
  return m[c.type];
}
function updateButtons() {
  const mine = st.turn === ME && !over(st) && st.hands[ME].length && !busy && (inMatch || !NET);
  const c = classify([...sel]);
  const okFirst = st.first == null || sel.has(st.first);
  $('play').disabled = !mine || !c || !beats(c, st.last) || !okFirst;
  $('pass').disabled = !mine || !st.last;
  $('hint').disabled = !mine;
  if (over(st)) msgEl.textContent = '';
  else if (NET && !inMatch) msgEl.textContent = '';
  else if (NET && st.turn !== ME && isHuman(st.turn)) msgEl.textContent = T('Lượt của ', 'Turn: ') + nameOf(st.turn) + '…';
  else if (st.turn === ME && st.hands[ME].length) msgEl.textContent = st.first != null ? T('Bạn đi trước – phải đánh kèm 3♠', 'You lead – must include 3♠') : !st.last ? T('Bạn được đánh tự do', 'Your lead') : T('Đè bài hoặc bỏ lượt', 'Beat it or pass');
  else msgEl.textContent = '';
}
function renderAll() { renderOpps(); renderPile(); renderHand(); updateButtons(); persist(); }

function minOpp(p) { return Math.min(...[0, 1, 2, 3].filter((q) => q !== p && st.hands[q].length).map((q) => st.hands[q].length), 13); }
function esc(x) { return String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
function afterMove(p, cards) {
  if (cards) {
    lastBy = p; const c = classify(cards);
    chopped = st.log.length && st.log[st.log.length - 1].chop;
    bubble(p, chopped ? T('Chặt! ', 'Chop! ') + comboName(c) : comboName(c));
    Hub.sound.play(chopped ? 'boom' : c.type === 'quad' || c.type === 'dseq' ? 'bonus' : 'move');
    if (p === ME) { if (chopped) Hub.unlock('chop'); if (c.type === 'quad') Hub.unlock('quad'); if (c.type === 'dseq') Hub.unlock('dseq'); }
    if (!st.hands[p].length) { bubble(p, T('Về thứ ', 'Finished #') + (st.out.indexOf(p) + 1)); Hub.sound.play('bonus'); }
  } else { bubble(p, T('Bỏ lượt', 'Pass')); chopped = false; }
  if (!st.last) chopped = false;
  renderAll();
  if (over(st)) { finish(); return; }
  if (NET) { if (runner() === ME && !isHuman(st.turn)) schedule(); return; }
  if (st.hands[0].length === 0 && !over(st)) { schedule(250); return; }
  if (st.turn !== 0) schedule();
}
// Áp một nước đi (của mình, của máy hoặc nhận qua mạng). Trả về false nếu không hợp lệ.
function applyMove(p, cards) { if (!st || over(st) || p !== st.turn) return false; const ok = cards ? play(st, p, cards) : pass(st, p); if (!ok) return false; mvK++; afterMove(p, cards); return true; }
function doMove(p, cards) { const k = mvK; if (!applyMove(p, cards)) return false; if (NET) NET.send({ t: 'mv', k, p, c: cards }); return true; }
function schedule(ms) {
  clearTimeout(aiTimer);
  aiTimer = setTimeout(aiStep, ms != null ? ms : (Hub.reducedMotion ? 350 : 750));
}
function aiStep() {
  if (over(st) || (Hub.paused && !NET)) { if (Hub.paused) schedule(400); return; }
  const p = st.turn;
  if (NET ? isHuman(p) || runner() !== ME || !inMatch : p === 0 && st.hands[0].length) return;
  const pick = aiChoose(st.hands[p], { last: st.last, mustHave: st.first ?? undefined, minOpp: minOpp(p), level: aiLv });
  if (pick && doMove(p, pick)) return;
  if (doMove(p, null)) return;
  const forced = aiChoose(st.hands[p], { minOpp: 13 }); doMove(p, forced);
}
function humanPlay() {
  const cards = [...sel];
  if (NET && !inMatch) return;
  const keep = sel; sel = new Set();
  if (!doMove(ME, cards)) { sel = keep; Hub.sound.play('error'); renderHand(); return; }
}
function humanPass() { if (NET && !inMatch) return; const keep = sel; sel = new Set(); if (!doMove(ME, null)) sel = keep; }
function hint() {
  const pick = aiChoose(st.hands[ME], { last: st.last, mustHave: st.first ?? undefined, minOpp: minOpp(ME), level: 'hard' });
  sel = new Set(pick || []);
  if (pick) Hub.sound.tone(990, 0.06, 'sine', 0.06);
  if (!pick) bubble(0, T('Nên bỏ lượt', 'Better pass'));
  renderHand(); updateButtons();
}
function finish() {
  clearTimeout(aiTimer);
  if (NET) return netFinish();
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
  if (NET) { if (!inMatch) showNet(); else Hub.toast(T('Đang chơi online – chờ hết ván nhé', 'Online match in progress – finish the game first'), 1600); return; }
  clearTimeout(aiTimer); sel.clear(); chopped = false;
  const hands = deal();
  let leader = lastWinner, first = null;
  if (leader < 0) { leader = hands.findIndex((h) => h.includes(0)); first = 0; }
  st = newRound(hands, leader, first);
  Hub.started();
  renderAll();
  if (st.turn !== 0) schedule(900);
}
function persist() { if (!NET && !over(st)) Hub.save({ st, pts }); }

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
Hub.on('resume', () => { if (st && st.turn !== ME && !over(st)) schedule(); });
function labels() {
  $('meName').textContent = avOf(ME) + ' ' + T('Bạn', 'You');
  for (const [k, vi, en] of [['sort', 'Xếp', 'Sort'], ['hint', 'Gợi ý', 'Hint'], ['pass', 'Bỏ lượt', 'Pass'], ['play', 'Đánh', 'Play']]) document.querySelector('[data-t="' + k + '"]').textContent = T(vi, en); $('lvlT').textContent = lvName(aiLv);
  if (st) renderAll();
}
Hub.on('settings', labels);
labels();

// ———— [w22] Online ————
const netBtn = $('netbtn'), netBox = $('netbox');
function netLabel() { if (!netBtn) return; netBtn.hidden = !NETOK; netBtn.innerHTML = NET ? '🌐 <b>' + esc(NET.code) + '</b> <span class="x" aria-hidden="true">✕</span>' : '🌐 Online'; netBtn.setAttribute('aria-label', NET ? T('Rời phòng ', 'Leave room ') + NET.code : T('Chơi online', 'Play online')); }
function showNet() { inMatch = false; clearTimeout(aiTimer); if (!st || over(st)) { st = newRound([[], [], [], []], 0, null); lastBy = ME; chopped = false; } renderAll(); netPanel(); }
function netPanel() { if (!netBox) return; if (!NET || inMatch) { netBox.hidden = true; return; } netBox.hidden = false;
  const seats = [0, 1, 2, 3].map((p) => { const hu = p < NET.n && !gone.has(p), r = hu && netRdy.has(p); return '<div class="ns' + (p === ME ? ' mine' : '') + (r ? ' ok' : '') + '"><span class="av">' + avOf(p) + '</span><span class="nm">' + esc(nameOf(p)) + '</span><span class="st">' + (!hu ? T('Máy', 'CPU') : r ? '✓ ' + T('Sẵn sàng', 'Ready') : T('Đang chờ…', 'Waiting…')) + '</span>' + (netK ? '<span class="sc">' + (netTally[p] > 0 ? '+' : '') + netTally[p] + '</span>' : '') + '</div>'; }).join('');
  const meR = netRdy.has(ME);
  netBox.innerHTML = '<div class="nb"><h3>🌐 ' + T('Phòng ', 'Room ') + esc(NET.code) + '</h3><p>' + (netK ? T('Tổng điểm phòng sau ', 'Room totals after ') + netK + T(' ván', ' games') : T('Ghế trống sẽ do máy chơi', 'Empty seats are played by the CPU')) + '</p><div class="seats">' + seats + '</div>' +
    '<button class="tool primary" id="netGo"' + (meR ? ' disabled' : '') + '>' + (meR ? T('Đang chờ mọi người…', 'Waiting for everyone…') : '✋ ' + T('Sẵn sàng', 'Ready')) + '</button><button class="tool" id="netLeave">' + T('Rời phòng', 'Leave room') + '</button></div>';
  $('netGo').onclick = netReady; $('netLeave').onclick = () => leaveNet(true); }
function netReady() { if (!NET || inMatch || netRdy.has(ME)) return; netRdy.add(ME); NET.send({ t: 'again' }); Hub.sound.play('click'); netPanel(); hostTry(); }
function hostTry() { if (!NET || inMatch || runner() !== ME) return; for (let q = 0; q < NET.n; q++) if (!gone.has(q) && !netRdy.has(q)) return;
  const k = netK + 1, hands = deal(mulberry((NET.seed ^ Math.imul(k, 0x9e3779b1)) >>> 0)); let leader = netLastWin, first = null; if (leader < 0) { leader = hands.findIndex((h) => h.includes(0)); first = 0; }
  NET.send({ t: 'deal', k, leader, first }); startMatch(k, leader, first); }
function startMatch(k, leader, first) { netK = k; mvK = 0; mvBuf = {}; netRdy.clear(); sel.clear(); chopped = false; inMatch = true; lastBy = leader;
  st = newRound(deal(mulberry((NET.seed ^ Math.imul(k, 0x9e3779b1)) >>> 0)), leader, first); Hub.started(); netPanel(); renderAll(); Hub.sound.play('bonus');
  if (runner() === ME && !isHuman(st.turn)) schedule(900); }
function drain() { while (mvBuf[mvK]) { const m = mvBuf[mvK]; delete mvBuf[mvK]; if (!applyMove(m.p, m.c)) { console.warn('[tien-len] nước đi lệch', m); NET.send({ t: 'need' }); break; } } }
function syncMsg() { return { t: 'sync', k: netK, mvK, st, tally: netTally, lw: netLastWin, inMatch, gone: [...gone] }; }
function onMsg(d, from) { if (!NET || !d) return;
  if (d.t === 'again') { netRdy.add(from); netPanel(); hostTry(); }
  else if (d.t === 'deal') { if (d.k > netK || !inMatch) startMatch(d.k, d.leader, d.first); }
  else if (d.t === 'mv') { if (!inMatch) return; mvBuf[d.k] = d; drain(); }
  else if (d.t === 'need') { if (runner() === ME) NET.send(syncMsg()); }
  else if (d.t === 'sync') { if (d.k < netK || (d.k === netK && d.mvK < mvK)) return; netK = d.k; mvK = d.mvK; mvBuf = {}; st = d.st; netTally = d.tally; netLastWin = d.lw; for (const q of d.gone || []) gone.add(q); const was = inMatch; inMatch = d.inMatch && !over(st); renderAll(); netPanel(); if (was && !inMatch && over(st)) finish(); }
}
function onLeave(seat) { if (!NET || gone.has(seat)) return; gone.add(seat); netRdy.delete(seat); Hub.toast('🤖 ' + T('Máy chơi thay ', 'The CPU plays for ') + (NET.names[seat] || '?'), 2200);
  renderAll(); netPanel(); if (inMatch && runner() === ME && !isHuman(st.turn)) schedule(600); hostTry(); }
function onBack() { if (NET && runner() === ME) NET.send(syncMsg()); }
function onClose() { if (!NET) return; for (let q = 0; q < NET.n; q++) if (q !== ME) gone.add(q); Hub.toast(T('Mất kết nối phòng – máy chơi thay mọi người', 'Room connection lost – CPUs take over'), 2200); renderAll(); netPanel(); if (inMatch && !isHuman(st.turn)) schedule(600); }
function enterNet(r) { if (!r || NET === r) return; if (NET) leaveNet(false); NET = r; ME = r.me; netK = 0; mvK = 0; mvBuf = {}; netRdy.clear(); gone.clear(); netTally = [0, 0, 0, 0]; netLastWin = -1; inMatch = false; st = null;
  r.on('msg', onMsg); r.on('leave', onLeave); r.on('back', onBack); r.on('close', onClose); netLabel(); labels(); showNet(); Hub.toast('🌐 ' + T('Đã vào phòng ', 'Joined room ') + r.code, 1600); }
function leaveNet(fresh) { const r = NET; if (!r) return; NET = null; ME = 0; inMatch = false; for (const [k, f] of [['msg', onMsg], ['leave', onLeave], ['back', onBack], ['close', onClose]]) try { r.off(k, f); } catch (e) { /* */ } try { r.close(); } catch (e) { /* */ }
  netLabel(); netPanel(); labels(); if (fresh !== false) newGame(); }
function netFinish() { inMatch = false; const place = st.out.indexOf(ME); st.out.forEach((p, i) => { netTally[p] += POINTS[i]; }); netLastWin = st.out[0];
  let tot = Hub.get('netWins', 0); if (place === 0) { tot++; Hub.set('netWins', tot); Hub.unlock('win'); }
  const lines = st.out.map((p, i) => (i + 1) + '. ' + avOf(p) + ' ' + nameOf(p) + ' (' + (POINTS[i] > 0 ? '+' : '') + POINTS[i] + ' · ' + T('phòng ', 'room ') + (netTally[p] > 0 ? '+' : '') + netTally[p] + ')');
  renderAll(); Hub.gameOver({ won: place === 0, mode: 'net', score: place === 0 ? tot : undefined, format: (v) => v + T(' lần nhất online', ' online wins'), title: place === 0 ? T('Bạn về Nhất!', 'You came 1st!') : T('Bạn về thứ ', 'You came #') + (place + 1), lines: [T('Online · ván ', 'Online · game ') + netK].concat(lines), delay: 1200 }); }
if (netBtn) netBtn.onclick = () => { Hub.sound.play('click'); if (NET) { if (!inMatch || netBtn._arm > Date.now()) leaveNet(true); else { netBtn._arm = Date.now() + 3000; Hub.toast(T('Chạm lần nữa để rời phòng (máy sẽ chơi thay bạn)', 'Tap again to leave (the CPU takes your seat)'), 2600); } return; }
  Hub.net.lobby({ min: 2, max: 4, title: T('Tiến Lên', 'Tien Len'), mode: 'net' }).then((r) => { if (r) enterNet(r); }, () => {}); };
netLabel();
if (NETOK) { Hub.on('netjoin', enterNet); if (Hub.net.room) setTimeout(() => enterNet(Hub.net.room), 0); }
window.__t = { get st() { return st; }, get net() { return NET; }, get me() { return ME; }, get inMatch() { return inMatch; }, get tally() { return netTally; }, get netK() { return netK; }, doMove, aiChoose, minOpp, get lv() { return aiLv; } };

const saved = Hub.load();
if (saved && saved.st && Array.isArray(saved.st.hands) && saved.st.hands.length === 4 && !over(saved.st)) {
  st = saved.st; Hub.started(); renderAll(); if (st.turn !== 0 || !st.hands[0].length) schedule(900);
} else newGame();

