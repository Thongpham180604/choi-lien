// Ô Ăn Quan – bàn 10 ô dân, 2 ô quan; đấu máy hoặc 2 người.
import { newGame, play, clone, bestMove, winner, value, isQuan, SIDE } from './logic.js';
import { netGame, netOk } from './online.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const board = $('board');
let mode = Hub.get('mode', 'medium'); if (mode === 'online') mode = 'medium';
let s, moving = null, sel = -1, busy = false, view = null, hl = -1, capSet = new Set(), timers = [];
const vsAI = () => !NET.on && mode !== 'duo';
// [w22] Online mỗi người một máy: bên 1 = 'a' (hàng dưới, đi trước), bên 2 = 'b'; nước đi {i, d}
const L = (p) => (p === 1 ? 'a' : 'b'), myL = () => L(NET.side);
function stopAnim() { timers.forEach(clearTimeout); timers = []; view = null; hl = -1; capSet.clear(); busy = false; moving = null; }
const NET = netGame({
  start() { reset(); },
  forfeit() { stopAnim(); s.over = true; render(); },
  play(m) { if (!m || s.over || !SIDE[s.turn].includes(m.i) || !(s.cells[m.i] > 0) || (m.d !== 1 && m.d !== -1)) return false; if (busy) stopAnim(); doMove({ i: m.i, d: m.d }); return true; },
  turn: () => (s.turn === 'a' ? 1 : 2), over: () => !!s.over,
  state: () => s,
  load(st) { stopAnim(); sel = -1; s = st; render(); if (s.over) finish(); else status(); },
  names: (p) => (p === 1 ? '🔵 ' + T('hàng dưới', 'bottom row') : '🟣 ' + T('hàng trên', 'top row')),
  status(h) { $('msg').innerHTML = h; },
  quit() { mode = Hub.get('mode', 'medium'); if (mode === 'online') mode = 'medium'; reset(); }
});
// Thứ tự hiển thị: hàng trên (trái→phải) 11..7, hàng dưới 1..5
const ORDER_TOP = [11, 10, 9, 8, 7], ORDER_BOT = [1, 2, 3, 4, 5];
function names(side) { if (NET.on) return side === myL() ? '🙂 ' + T('Bạn', 'You') : '🌐 ' + NET.opp(); return side === 'a' ? (vsAI() ? '🙂 ' + T('Bạn', 'You') : '🔵 ' + T('Người 1', 'Player 1')) : (vsAI() ? '🤖 ' + T('Máy', 'CPU') : '🟣 ' + T('Người 2', 'Player 2')); }
function cellHtml(i, st) {
  const n = st.cells[i], big = isQuan(i) && st.big[i];
  const mine = !busy && !st.over && i !== 0 && i !== 6 && SIDE[st.turn].includes(i) && n > 0 && (NET.on ? st.turn === myL() : !vsAI() || st.turn === 'a');
  let dots = big ? '<i class="big"></i>' : '';
  for (let k = 0; k < Math.min(n, 14); k++) dots += '<i></i>';
  const cls = 'cell' + (isQuan(i) ? ' q' + (i === 6 ? ' r' : '') : '') + (mine ? ' mine' : '') + (i === sel ? ' sel' : '') + (i === hl ? ' hl' : '') + (capSet.has(i) ? ' cap' : '');
  const lbl = value(st, i) + ' ' + T('điểm', 'points') + ' – ' + (isQuan(i) ? T('ô quan', 'mandarin square') : T('ô dân', 'citizen square')) + ' ' + n + T(' quân', ' stones') + (big ? T(' + quan', ' + mandarin') : '');
  let arrows = '';
  if (i === sel) {
    // hướng hiển thị: ở hàng dưới, +1 là sang phải; ở hàng trên (7..11) +1 là sang trái
    const top = i >= 7;
    const left = top ? 1 : -1, right = top ? -1 : 1;
    arrows = '<div class="arrows' + (top ? ' up' : '') + '"><button data-d="' + left + '" aria-label="' + T('Rải sang trái', 'Sow left') + '">◀</button><button data-d="' + right + '" aria-label="' + T('Rải sang phải', 'Sow right') + '">▶</button></div>';
  }
  return '<div class="' + cls + '" data-i="' + i + '" role="button" tabindex="' + (mine ? 0 : -1) + '" aria-label="' + lbl + '">' + dots + '<span class="n">' + (value(st, i) || '') + '</span>' + arrows + '</div>';
}
function render() {
  const st = view || s;
  let html = cellHtml(0, st);
  html += ORDER_TOP.map((i) => cellHtml(i, st)).join('');
  html += cellHtml(6, st);
  html += ORDER_BOT.map((i) => cellHtml(i, st)).join('');
  board.innerHTML = html;
  // đặt lại vị trí lưới: quan trái cột 1, dân trên hàng 1, quan phải cột 7, dân dưới hàng 2
  const cells = board.children;
  cells[0].style.gridColumn = '1'; cells[6].style.gridColumn = '7';
  for (let k = 0; k < 5; k++) { cells[1 + k].style.gridColumn = String(2 + k); cells[1 + k].style.gridRow = '1'; cells[7 + k].style.gridColumn = String(2 + k); cells[7 + k].style.gridRow = '2'; }
  $('sa').innerHTML = names('a') + ' <b>' + st.score.a + '</b>'; $('sb').innerHTML = names('b') + ' <b>' + st.score.b + '</b>';
  const tn = busy && moving ? moving : s.turn;
  $('sa').classList.toggle('turn', !st.over && tn === 'a'); $('sb').classList.toggle('turn', !st.over && tn === 'b');
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === (NET.on ? 'online' : mode)));
}
function msg(t) { $('msg').textContent = t; }
function status() {
  if (s.over) return;
  if (busy) return;
  if (NET.on) return NET.say();
  if (vsAI()) msg(s.turn === 'a' ? T('Chọn một ô dân bên dưới rồi chọn hướng rải', 'Pick one of your squares, then a direction') : '🤔 ' + T('Máy đang tính…', 'CPU thinking…'));
  else msg(names(s.turn) + ' ' + T('đi', 'to move'));
}
function reset() {
  timers.forEach(clearTimeout); timers = [];
  s = newGame(); sel = -1; busy = false; view = null; hl = -1; capSet.clear();
  Hub.started(); render(); status(); persist();
}
function doMove(m) {
  sel = -1; busy = true;
  const before = clone(s), side = s.turn; moving = side;
  const { log } = play(s, m);
  // hoạt cảnh: phát lại sự kiện trên bản sao
  view = before; let k = 0;
  const speed = Hub.reducedMotion ? 40 : 170;
  const step = () => {
    if (k >= log.length) { view = null; hl = -1; capSet.clear(); busy = false; after(side, log); return; }
    const e = log[k++];
    if (e.t === 'pick') { view.cells[e.i] = 0; hl = e.i; Hub.sound.play('click'); }
    else if (e.t === 'drop') { view.cells[e.i]++; hl = e.i; Hub.sound.play('open'); }
    else if (e.t === 'cap') { capSet.add(e.i); view.score[side] += e.n; view.cells[e.i] = 0; if (isQuan(e.i)) view.big[e.i] = false; Hub.sound.play(e.quan ? 'bonus' : 'eat'); Hub.vibrate(12); }
    else { view = clone(s); }
    render();
    timers.push(setTimeout(step, e.t === 'cap' ? speed * 3 : speed));
  };
  step();
}
function after(side, log) {
  const caps = log.filter((e) => e.t === 'cap');
  if (vsAI() && side === 'a') { if (caps.some((e) => e.quan)) Hub.unlock('quan'); if (caps.length >= 3) Hub.unlock('chain'); }
  if (log.some((e) => e.t === 'refill')) Hub.toast(T('Hết dân – rải 5 quân từ điểm đã ăn', 'No stones left – 5 are re-sown from your captures'));
  render(); persist();
  if (s.over) return finish();
  status();
  if (vsAI() && s.turn === 'b') timers.push(setTimeout(() => { const m = bestMove(s, mode); if (m) doMove(m); }, 500));
}
function finish() {
  Hub.clearSave();
  const w = winner(s);
  const lines = [names('a') + ': ' + s.score.a + ' · ' + names('b') + ': ' + s.score.b];
  msg(T('Hết quan, tàn dân – thu quân, kéo về!', 'Both mandarins gone – game over!'));
  if (NET.on) { NET.end(w === 'a' ? 1 : w === 'b' ? 2 : 3, lines); return; }
  if (!vsAI()) { Hub.unlock('duo'); Hub.gameOver({ won: true, record: false, title: w ? names(w) + ' ' + T('thắng!', 'wins!') : T('Hòa!', 'Draw!'), lines, delay: 900 }); return; }
  if (w === 'a') {
    Hub.unlock('win_' + mode);
    if (s.score.a - s.score.b >= 20) Hub.unlock('big');
    Hub.gameOver({ won: true, score: s.score.a, mode, title: T('Bạn thắng!', 'You win!'), lines, delay: 900 });
  } else Hub.gameOver({ won: false, record: false, title: w ? T('Máy thắng rồi!', 'The CPU wins!') : T('Hòa!', 'Draw!'), lines, delay: 900 });
}
board.addEventListener('click', (e) => {
  if (busy || s.over || Hub.paused) return;
  if (NET.on && !NET.mine()) return;
  const d = e.target.closest('[data-d]');
  if (d && sel >= 0) { const m = { i: sel, d: +d.dataset.d }; doMove(m); NET.moved(m); return; }
  const c = e.target.closest('.cell.mine'); if (!c) { sel = -1; render(); return; }
  sel = +c.dataset.i === sel ? -1 : +c.dataset.i; Hub.sound.play('click'); render();
});
board.addEventListener('keydown', (e) => {
  if (busy || s.over || Hub.paused) return;
  if (NET.on && !NET.mine()) return;
  const c = e.target.closest('.cell.mine');
  if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel = +c.dataset.i; render(); const b = board.querySelector('[data-d]'); if (b) b.focus(); }
  else if (sel >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { const top = sel >= 7; const dir = e.key === 'ArrowRight' ? (top ? -1 : 1) : (top ? 1 : -1); const m = { i: sel, d: dir }; doMove(m); NET.moved(m); }
});
function persist() { if (!s.over && !NET.on) Hub.save({ s, mode }); }
if (netOk()) { const dd = document.querySelector('[data-mode="duo"]'); if (dd) dd.insertAdjacentHTML('afterend', '<button data-mode="online">🌐 Online</button>'); }
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { if (b.dataset.mode === 'online') { if (!NET.on) { document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x === b)); NET.pick(() => render()); } return; } if (NET.on) NET.quit(true); mode = b.dataset.mode; Hub.set('mode', mode); reset(); }; });
Hub.on('restart', () => { if (!NET.again()) reset(); });
window.__nt = { net: NET, moves: () => (busy ? [] : SIDE[s.turn].filter((i) => s.cells[i] > 0).flatMap((i) => [{ i, d: 1 }, { i, d: -1 }])), apply(m) { doMove(m); NET.moved(m); }, get over() { return !!s.over && !busy; }, state: () => JSON.stringify(s) };
function labels() { const m = { easy: T('Máy dễ', 'CPU easy'), medium: T('Máy vừa', 'CPU medium'), hard: T('Máy khó', 'CPU hard'), duo: '👥 ' + T('2 người', '2 players'), online: '🌐 Online' }; document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; }); if (s) { render(); status(); } }
Hub.on('settings', labels);
const saved = Hub.load();
if (saved && saved.s && Array.isArray(saved.s.cells)) { s = saved.s; mode = saved.mode || mode; Hub.started(); labels(); if (vsAI() && s.turn === 'b') after('a', []); } else { labels(); reset(); }

