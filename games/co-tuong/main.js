// Cờ Tướng – giao diện Canvas. Máy tính nước đi trong Web Worker (ai.js).
import { parse, legalMoves, makeMove, undoMove, result, inCheck, colorOf, bestMove } from './logic.js';

import { netGame, netOk } from './online.js';
const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const CS = 44, M = 28, W = CS * 8 + M * 2, H = CS * 9 + M * 2;
const cv = document.getElementById('cv');
const turnEl = document.getElementById('turn');
const undoBtn = document.getElementById('undo');
const sideBtn = document.getElementById('side');
const glyphBtn = document.getElementById('glyph');
const view = Hub.fitCanvas(cv, W, H);

const HAN = { K: '帥', A: '仕', B: '相', N: '傌', R: '俥', C: '炮', P: '兵', k: '將', a: '士', b: '象', n: '馬', r: '車', c: '砲', p: '卒' };
const VN = { K: 'Tg', A: 'S', B: 'Tư', N: 'M', R: 'X', C: 'P', P: 'B' };

let mode = Hub.get('mode', 'medium'); if (mode === 'online') mode = 'medium';
let me = Hub.get('side', 'w');
let glyphVi = !!Hub.get('glyphVi', false);
let s, sel = -1, targets = [], over = null, thinking = false, usedUndo = false, reqId = 0, anim = null;

let worker = null;
try {
  worker = new Worker(new URL('./ai.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => { if (e.data.id === reqId) aiPlay(e.data.move); };
  worker.onerror = () => { worker = null; if (thinking) think(); };
} catch (e) { worker = null; }

const vsAI = () => !NET.on && mode !== 'duo';
// [w22] Online mỗi người một máy: bên 1 = quân đi trước ('w'), bên 2 = 'b' (bàn tự xoay về phía mình); nước đi [from, to, promo]
const NET = netGame({
  start() { reset(); },
  forfeit() { over = { winner: NET.side === 1 ? 'w' : 'b', reason: 'resign' }; sel = -1; targets = []; },
  play(m) { if (over || !Array.isArray(m)) return false; const lm = legalMoves(s).find((x) => x.from === m[0] && x.to === m[1] && true); if (!lm) return false; doMove(lm, true); return true; },
  turn: () => (s.turn === 'w' ? 1 : 2), over: () => !!over,
  state: () => ({ moves: s.history.map((h) => [h.from, h.to, '']) }),
  load(st) { s = parse(); sel = -1; targets = []; anim = null; over = null; for (const m of st.moves) { const lm = legalMoves(s).find((x) => x.from === m[0] && x.to === m[1] && true); if (!lm) break; makeMove(s, lm); } const r = result(s); if (r) { over = r; finish(); } else status(); },
  names: (p) => sideName(p === 1 ? 'w' : 'b'),
  status(h) { const chk = !over && inCheck(s.board, s.turn); turnEl.classList.toggle('check', chk); turnEl.innerHTML = (chk ? '⚠️ ' + T('Chiếu! ', 'Check! ') : '') + h; },
  quit() { mode = Hub.get('mode', 'medium'); if (mode === 'online') mode = 'medium'; reset(); }
});
const flipped = () => (NET.on ? NET.side === 2 : vsAI() ? me === 'b' : false);

function reset() {
  s = parse(); sel = -1; targets = []; over = null; thinking = false; usedUndo = false; anim = null; reqId++;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === (NET.on ? 'online' : mode)));
  Hub.started(); status(); persist();
  if (vsAI() && s.turn !== me) think();
}
function sideName(c) { return c === 'w' ? T('Đỏ', 'Red') : T('Đen', 'Black'); }
function status() {
  if (NET.on && !over) { undoBtn.disabled = true; sideBtn.hidden = true; NET.say(); return; }
  const chk = !over && inCheck(s.board, s.turn);
  turnEl.classList.toggle('check', chk);
  if (over) turnEl.textContent = over.winner ? '🏁 ' + sideName(over.winner) + ' ' + T('thắng', 'wins') : '🤝 ' + T('Hòa', 'Draw');
  else if (thinking) turnEl.textContent = '🤔 ' + T('Máy đang nghĩ…', 'CPU thinking…');
  else if (vsAI()) turnEl.textContent = (chk ? '⚠️ ' + T('Bị chiếu! ', 'Check! ') : '') + T('Lượt của bạn', 'Your turn') + ' (' + sideName(me) + ')';
  else turnEl.textContent = (chk ? '⚠️ ' + T('Chiếu! ', 'Check! ') : '') + sideName(s.turn) + ' ' + T('đi', 'to move');
  undoBtn.disabled = thinking || !s.history.length || (vsAI() && s.history.length < (me === 'w' ? 1 : 2));
  sideBtn.hidden = !vsAI();
  sideBtn.querySelector('span').textContent = me === 'w' ? T('Cầm Đen', 'Play Black') : T('Cầm Đỏ', 'Play Red');
}
function doMove(m, byAI) { doMove0(m, byAI); NET.moved([m.from, m.to, m.promo || '']); } // [w22] gửi nước vừa đi (bỏ qua khi đang áp dụng nước của đối thủ)
function doMove0(m, byAI) {
  const piece = s.board[m.from];
  const cap = makeMove(s, m);
  anim = { from: m.from, to: m.to, piece, t0: performance.now() };
  sel = -1; targets = [];
  Hub.sound.play(cap ? 'eat' : 'move');
  if (cap) Hub.vibrate(15);
  const r = result(s);
  if (r) { over = r; finish(); return; }
  if (inCheck(s.board, s.turn)) { Hub.sound.play('flag'); }
  status(); persist();
  if (vsAI() && s.turn !== me && !byAI) think();
}
function think() {
  thinking = true; status();
  const id = ++reqId;
  const state = { board: s.board.slice(), turn: s.turn, quiet: s.quiet };
  if (worker) worker.postMessage({ state, level: mode, id });
  else setTimeout(() => { if (id === reqId) aiPlay(bestMove(state, mode)); }, 30);
}
function aiPlay(m) {
  if (!thinking || over) return;
  setTimeout(() => {
    thinking = false;
    if (!m || over) { status(); return; }
    doMove(m, true);
    status();
  }, 200);
}
function finish() {
  status(); Hub.clearSave();
  if (NET.on) { const why0 = over.reason === 'checkmate' ? T('Chiếu bí', 'Checkmate') : over.reason === 'stalemate' ? T('Hết nước đi', 'No legal moves') : T('120 nước không ăn quân – hòa', '120 quiet moves – draw'); NET.end(over.winner ? (over.winner === 'w' ? 1 : 2) : 3, [why0, T('Số nước', 'Moves') + ': ' + s.history.length]); return; }
  const myMoves = Math.ceil(s.history.length / 2);
  const why = over.reason === 'checkmate' ? T('Chiếu bí', 'Checkmate') : over.reason === 'stalemate' ? T('Hết nước đi', 'No legal moves') : T('120 nước không ăn quân – hòa', '120 quiet moves – draw');
  if (!vsAI()) {
    Hub.unlock('duo');
    Hub.gameOver({ won: true, record: false, title: over.winner ? sideName(over.winner) + ' ' + T('thắng!', 'wins!') : T('Hòa!', 'Draw!'), lines: [why, T('Số nước', 'Moves') + ': ' + s.history.length], delay: 900 });
    return;
  }
  if (over.winner === me) {
    Hub.unlock(mode);
    if (me === 'b') Hub.unlock('black');
    if (myMoves <= 30) Hub.unlock('quick');
    if (mode !== 'easy' && !usedUndo) Hub.unlock('noundo');
    Hub.gameOver({ won: true, score: myMoves, mode, lower: true, format: (v) => v + ' ' + T('nước', 'moves'), title: T('Bạn thắng!', 'You win!'), lines: [why], delay: 900 });
  } else {
    Hub.gameOver({ won: false, record: false, title: over.winner ? T('Máy thắng rồi!', 'The CPU wins!') : T('Hòa!', 'Draw!'), lines: [why, T('Thử lại hoặc chọn mức dễ hơn nhé.', 'Try again or pick an easier level.')], delay: 900 });
  }
}
function undo() {
  if (NET.on) return;
  if (thinking || over || !s.history.length) return;
  if (vsAI()) {
    const n = s.turn === me ? 2 : 1;
    if (s.history.length < n) return;
    for (let k = 0; k < n; k++) undoMove(s);
  } else undoMove(s);
  usedUndo = true; sel = -1; targets = []; anim = null;
  Hub.sound.play('move'); status(); persist();
}

// Toạ độ
function px(i) { let r = Math.floor(i / 9), c = i % 9; if (flipped()) { r = 9 - r; c = 8 - c; } return [M + c * CS, M + r * CS]; }
function sqAt(e) {
  const b = cv.getBoundingClientRect();
  const x = (e.clientX - b.left) / b.width * W, y = (e.clientY - b.top) / b.height * H;
  let c = Math.round((x - M) / CS), r = Math.round((y - M) / CS);
  if (c < 0 || c > 8 || r < 0 || r > 9) return -1;
  if (Math.hypot(x - (M + c * CS), y - (M + r * CS)) > CS * 0.55) return -1;
  if (flipped()) { r = 9 - r; c = 8 - c; }
  return r * 9 + c;
}
cv.addEventListener('pointerdown', (e) => {
  if (over || thinking || Hub.paused) return;
  if (vsAI() && s.turn !== me) return;
  if (NET.on && !NET.mine()) return;
  const i = sqAt(e); if (i < 0) return;
  const t = targets.find((m) => m.to === i);
  if (sel >= 0 && t) { doMove(t); return; }
  const p = s.board[i];
  if (p && colorOf(p) === s.turn) {
    sel = i; targets = legalMoves(s).filter((m) => m.from === i);
    Hub.sound.play('click');
    if (!targets.length) Hub.sound.play('error');
  } else { sel = -1; targets = []; }
});

let PG = null, BG = null, BGd = null;
function drawPiece(ctx, p, x, y, lift) {
  const red = colorOf(p) === 'w', R = CS * 0.43;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const ink = red ? '#c73a5c' : (dark ? '#2a2342' : '#3b3355');
  // quân gỗ có độ dày: cạnh tối phía dưới + mặt chuyển sắc (gradient tạo 1 lần quanh gốc 0,0 rồi dịch tới vị trí quân)
  if (!PG) { PG = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.05); PG.addColorStop(0, '#fffdf7'); PG.addColorStop(0.7, '#f8ead0'); PG.addColorStop(1, '#e9d3ad'); }
  ctx.fillStyle = 'rgba(60,35,10,.22)'; ctx.beginPath(); ctx.ellipse(x + 1, y + (lift ? 7 : 4.5), R, R * 0.96, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#cfa877'; ctx.beginPath(); ctx.arc(x, y + 3, R, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = PG; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.restore();
  ctx.lineWidth = 2.5; ctx.strokeStyle = ink; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, R - 4, 0, 7); ctx.stroke();
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (glyphVi) { ctx.font = '800 16px "Be Vietnam Pro", sans-serif'; ctx.fillText(VN[p.toUpperCase()], x, y + 1); }
  else { ctx.font = '700 22px "Noto Serif CJK SC","Songti SC","SimSun","PingFang SC",serif'; ctx.fillText(HAN[p], x, y + 1); }
}
function line(ctx, a, b, c, d) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
function render(now) {
  const ctx = view.ctx;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  if (!BG) { BG = ctx.createLinearGradient(0, 0, W, H); BG.addColorStop(0, '#fdf0d6'); BG.addColorStop(0.5, '#f7e0b5'); BG.addColorStop(1, '#efd29e'); BGd = ctx.createLinearGradient(0, 0, W, H); BGd.addColorStop(0, '#41375c'); BGd.addColorStop(1, '#2f2745'); }
  ctx.fillStyle = dark ? BGd : BG; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = dark ? '#a48bd0' : '#b98a52'; ctx.lineWidth = 1.5;
  for (let r = 0; r < 10; r++) line(ctx, M, M + r * CS, M + 8 * CS, M + r * CS);
  for (let c = 0; c < 9; c++) {
    if (c === 0 || c === 8) line(ctx, M + c * CS, M, M + c * CS, M + 9 * CS);
    else { line(ctx, M + c * CS, M, M + c * CS, M + 4 * CS); line(ctx, M + c * CS, M + 5 * CS, M + c * CS, M + 9 * CS); }
  }
  line(ctx, M + 3 * CS, M, M + 5 * CS, M + 2 * CS); line(ctx, M + 5 * CS, M, M + 3 * CS, M + 2 * CS);
  line(ctx, M + 3 * CS, M + 7 * CS, M + 5 * CS, M + 9 * CS); line(ctx, M + 5 * CS, M + 7 * CS, M + 3 * CS, M + 9 * CS);
  ctx.lineWidth = 2.5; ctx.strokeRect(M - 4, M - 4, 8 * CS + 8, 9 * CS + 8);
  ctx.fillStyle = dark ? '#a48bd0' : '#b98a52'; ctx.font = '700 15px "Be Vietnam Pro", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(T('S Ô N G', 'R I V E R'), W / 2, M + 4.5 * CS);
  // nước đi cuối
  const last = s.history[s.history.length - 1];
  if (last) {
    ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    const [fx, fy] = px(last.from); ctx.beginPath(); ctx.arc(fx, fy, CS * 0.3, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  // quân
  const at = anim && now - anim.t0 < 160 ? anim : null;
  for (let i = 0; i < 90; i++) {
    const p = s.board[i]; if (!p) continue;
    let [x, y] = px(i);
    if (at && at.to === i) { const k = (now - at.t0) / 160, e = 1 - (1 - k) * (1 - k); const [ax, ay] = px(at.from); x = ax + (x - ax) * e; y = ay + (y - ay) * e; }
    if (i === sel) y -= 3;
    drawPiece(ctx, p, x, y, i === sel);
  }
  // tướng bị chiếu
  if (!over && inCheckCached()) {
    const k = s.board.indexOf(s.turn === 'w' ? 'K' : 'k');
    if (k >= 0) { const [x, y] = px(k), pu = 0.5 + 0.5 * Math.sin(now / 120); ctx.save(); ctx.shadowColor = '#e0435f'; ctx.shadowBlur = 8 + 8 * pu; ctx.strokeStyle = '#e0435f'; ctx.lineWidth = 3 + pu; ctx.beginPath(); ctx.arc(x, y, CS * 0.5 + pu * 2, 0, 7); ctx.stroke(); ctx.restore(); }
  }
  if (last) { const [x, y] = px(last.to); ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, CS * 0.48, 0, 7); ctx.stroke(); }
  for (const m of targets) {
    const [x, y] = px(m.to);
    ctx.fillStyle = s.board[m.to] ? 'rgba(224,67,95,.35)' : 'rgba(47,138,90,.55)';
    ctx.beginPath(); ctx.arc(x, y, s.board[m.to] ? CS * 0.48 : 7 * (1 + 0.12 * Math.sin(now / 160)), 0, 7); ctx.fill();
  }
}
let ckKey = '', ckVal = false;
function inCheckCached() { const k = s.history.length + ':' + s.turn; if (k !== ckKey) { ckKey = k; ckVal = inCheck(s.board, s.turn); } return ckVal; }

function persist() { if (over || NET.on) return; Hub.save({ mode, me, moves: s.history.map((h) => [h.from, h.to]), usedUndo }); }

undoBtn.onclick = undo;
sideBtn.onclick = () => { me = me === 'w' ? 'b' : 'w'; Hub.set('side', me); reset(); };
glyphBtn.onclick = () => { glyphVi = !glyphVi; Hub.set('glyphVi', glyphVi); glyphBtn.setAttribute('aria-pressed', glyphVi); };
glyphBtn.setAttribute('aria-pressed', glyphVi);
window.addEventListener('keydown', (e) => { if (e.code === 'KeyU') undo(); });
if (netOk()) { const dd = document.querySelector('[data-mode="duo"]'); if (dd) dd.insertAdjacentHTML('afterend', '<button data-mode="online">🌐 Online</button>'); }
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { if (b.dataset.mode === 'online') { if (!NET.on) { document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x === b)); NET.pick(() => document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.mode === mode))); } return; } if (NET.on) NET.quit(true); mode = b.dataset.mode; Hub.set('mode', mode); reset(); }; });
Hub.on('restart', () => { if (!NET.again()) reset(); });
window.__nt = { net: NET, moves: () => legalMoves(s).map((m) => [m.from, m.to, m.promo || '']), apply(m) { const lm = legalMoves(s).find((x) => x.from === m[0] && x.to === m[1] && (x.promo || '') === (m[2] || '')); doMove(lm); }, get over() { return !!over; }, state: () => JSON.stringify([s.board, s.turn, !!over]) };
function labels() {
  const m = { easy: T('Máy dễ', 'CPU easy'), medium: T('Máy vừa', 'CPU medium'), hard: T('Máy khó', 'CPU hard'), duo: '👥 ' + T('2 người', '2 players'), online: '🌐 Online' };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
  document.querySelector('[data-t="undo"]').textContent = T('Đi lại', 'Undo');
  document.querySelector('[data-t="glyph"]').textContent = T('Chữ Việt', 'Latin');
  if (s) status();
}
Hub.on('settings', labels);
labels();

const saved = Hub.load();
if (saved && Array.isArray(saved.moves) && saved.moves.length) {
  mode = saved.mode || mode; me = saved.me || me;
  s = parse(); reqId++;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  let ok = true;
  for (const [from, to] of saved.moves) {
    if (!legalMoves(s).some((m) => m.from === from && m.to === to)) { ok = false; break; }
    makeMove(s, { from, to });
  }
  if (!ok) reset();
  else { usedUndo = !!saved.usedUndo; Hub.started(); status(); if (vsAI() && s.turn !== me) think(); }
} else reset();

(function frame(now) { render(now || 0); requestAnimationFrame(frame); })();
