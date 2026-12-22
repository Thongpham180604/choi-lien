// Cờ Vua – giao diện Canvas. Máy tính nước đi trong Web Worker (ai.js).
import { parse, legalMoves, makeMove, undoMove, result, inCheck, colorOf, bestMove, san } from './logic.js';
import { drawPieceArt, pieceSVG } from './pieces.js';

import { netGame, netOk } from './online.js';
const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const CS = 50, W = CS * 8;
const cv = document.getElementById('cv');
const turnEl = document.getElementById('turn');
const undoBtn = document.getElementById('undo');
const sideBtn = document.getElementById('side');
const flipBtn = document.getElementById('flip');
const movesEl = document.getElementById('moves');
const promoEl = document.getElementById('promo');
const view = Hub.fitCanvas(cv, W, W);

let mode = Hub.get('mode', 'medium'); if (mode === 'online') mode = 'medium';
let me = Hub.get('side', 'w');
let flipDuo = false;
let s, sel = -1, targets = [], over = null, thinking = false, usedUndo = false, reqId = 0, anim = null, sans = [], drag = null;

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
  play(m) { if (over || !Array.isArray(m)) return false; const lm = legalMoves(s).find((x) => x.from === m[0] && x.to === m[1] && (x.promo || '') === (m[2] || '')); if (!lm) return false; doMove(lm, true); return true; },
  turn: () => (s.turn === 'w' ? 1 : 2), over: () => !!over,
  state: () => ({ moves: s.history.map((h) => [h.m.from, h.m.to, h.m.promo || '']) }),
  load(st) { s = parse(); sans = []; sel = -1; targets = []; anim = null; over = null; for (const m of st.moves) { const lm = legalMoves(s).find((x) => x.from === m[0] && x.to === m[1] && (x.promo || '') === (m[2] || '')); if (!lm) break; sans.push(san(s, lm)); makeMove(s, lm); } const r = result(s); if (r) { over = r; finish(); } else status(); },
  names: (p) => sideName(p === 1 ? 'w' : 'b'),
  status(h) { const chk = !over && inCheck(s.board, s.turn); turnEl.classList.toggle('check', chk); turnEl.innerHTML = (chk ? '⚠️ ' + T('Chiếu! ', 'Check! ') : '') + h; },
  quit() { mode = Hub.get('mode', 'medium'); if (mode === 'online') mode = 'medium'; reset(); }
});
const flipped = () => (NET.on ? NET.side === 2 : vsAI() ? me === 'b' : flipDuo);

function reset() {
  s = parse(); sel = -1; targets = []; over = null; thinking = false; usedUndo = false; anim = null; sans = []; reqId++;
  promoEl.hidden = true;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === (NET.on ? 'online' : mode)));
  Hub.started(); status(); persist();
  if (vsAI() && s.turn !== me) think();
}
const sideName = (c) => (c === 'w' ? T('Trắng', 'White') : T('Đen', 'Black'));
function status() {
  if (NET.on && !over) { undoBtn.disabled = true; sideBtn.hidden = true; flipBtn.hidden = true; NET.say(); let html = ''; for (let i = 0; i < sans.length; i += 2) html += '<b>' + (i / 2 + 1) + '.</b> ' + sans[i] + (sans[i + 1] ? ' ' + sans[i + 1] : ''); movesEl.innerHTML = html; movesEl.scrollLeft = 1e6; return; }
  const chk = !over && inCheck(s.board, s.turn);
  turnEl.classList.toggle('check', chk);
  if (over) turnEl.textContent = over.winner ? '🏁 ' + sideName(over.winner) + ' ' + T('thắng', 'wins') : '🤝 ' + T('Hòa', 'Draw');
  else if (thinking) turnEl.textContent = '🤔 ' + T('Máy đang nghĩ…', 'CPU thinking…');
  else if (vsAI()) turnEl.textContent = (chk ? '⚠️ ' + T('Chiếu! ', 'Check! ') : '') + T('Lượt của bạn', 'Your turn') + ' (' + sideName(me) + ')';
  else turnEl.textContent = (chk ? '⚠️ ' + T('Chiếu! ', 'Check! ') : '') + sideName(s.turn) + ' ' + T('đi', 'to move');
  undoBtn.disabled = thinking || !s.history.length || (vsAI() && s.history.length < (me === 'w' ? 1 : 2));
  sideBtn.hidden = !vsAI(); flipBtn.hidden = vsAI();
  sideBtn.querySelector('span').textContent = me === 'w' ? T('Cầm Đen', 'Play Black') : T('Cầm Trắng', 'Play White');
  let html = '';
  for (let i = 0; i < sans.length; i += 2) html += '<b>' + (i / 2 + 1) + '.</b> ' + sans[i] + (sans[i + 1] ? ' ' + sans[i + 1] : '');
  movesEl.innerHTML = html; movesEl.scrollLeft = 1e6;
}
function doMove(m, byAI) { doMove0(m, byAI); NET.moved([m.from, m.to, m.promo || '']); } // [w22] gửi nước vừa đi (bỏ qua khi đang áp dụng nước của đối thủ)
function doMove0(m, byAI) {
  sans.push(san(s, m));
  const piece = s.board[m.from];
  const cap = makeMove(s, m);
  anim = byAI || !drag ? { from: m.from, to: m.to, piece, t0: performance.now() } : null;
  sel = -1; targets = [];
  Hub.sound.play(cap ? 'eat' : 'move');
  if (cap) Hub.vibrate(15);
  const r = result(s);
  if (r) { over = r; finish(); return; }
  if (inCheck(s.board, s.turn)) Hub.sound.play('flag');
  status(); persist();
  if (vsAI() && s.turn !== me && !byAI) think();
}
function think() {
  thinking = true; status();
  const id = ++reqId;
  const state = { board: s.board.slice(), turn: s.turn, castle: s.castle, ep: s.ep, half: s.half, full: s.full };
  if (worker) worker.postMessage({ state, level: mode, id });
  else setTimeout(() => { if (id === reqId) aiPlay(bestMove(state, mode)); }, 30);
}
function aiPlay(m) {
  if (!thinking || over) return;
  setTimeout(() => {
    thinking = false;
    const lm = m && legalMoves(s).find((x) => x.from === m.from && x.to === m.to && (x.promo || '') === (m.promo || ''));
    if (!lm || over) { status(); return; }
    doMove(lm, true); status();
  }, 200);
}
const REASON = () => ({ checkmate: T('Chiếu hết', 'Checkmate'), stalemate: T('Hết nước đi (hòa pat)', 'Stalemate'), fifty: T('Luật 50 nước', '50-move rule'), repetition: T('Lặp lại 3 lần', 'Threefold repetition'), material: T('Không đủ quân để chiếu hết', 'Insufficient material') });
function finish() {
  status(); Hub.clearSave();
  if (NET.on) { const why0 = REASON()[over.reason]; NET.end(over.winner ? (over.winner === 'w' ? 1 : 2) : 3, [why0, T('Số nước', 'Moves') + ': ' + s.history.length]); return; }
  const why = REASON()[over.reason];
  const myMoves = Math.ceil(s.history.length / 2);
  if (!vsAI()) {
    Hub.unlock('duo');
    Hub.gameOver({ won: true, record: false, title: over.winner ? sideName(over.winner) + ' ' + T('thắng!', 'wins!') : T('Hòa!', 'Draw!'), lines: [why, T('Số nước', 'Moves') + ': ' + myMoves], delay: 900 });
    return;
  }
  if (over.winner === me) {
    Hub.unlock(mode);
    if (me === 'b') Hub.unlock('black');
    if (myMoves <= 25) Hub.unlock('quick');
    if (mode !== 'easy' && !usedUndo) Hub.unlock('noundo');
    Hub.gameOver({ won: true, score: myMoves, mode, lower: true, format: (v) => v + ' ' + T('nước', 'moves'), title: T('Bạn thắng!', 'You win!'), lines: [why], delay: 900 });
  } else if (!over.winner) {
    Hub.unlock('draw');
    Hub.gameOver({ won: false, record: false, title: T('Hòa!', 'Draw!'), lines: [why], delay: 900 });
  } else {
    Hub.gameOver({ won: false, record: false, title: T('Máy thắng rồi!', 'The CPU wins!'), lines: [why, T('Thử lại hoặc chọn mức dễ hơn nhé.', 'Try again or pick an easier level.')], delay: 900 });
  }
}
function undo() {
  if (NET.on) return;
  if (thinking || over || !s.history.length) return;
  const n = vsAI() ? (s.turn === me ? 2 : 1) : 1;
  if (s.history.length < n) return;
  for (let k = 0; k < n; k++) { undoMove(s); sans.pop(); }
  usedUndo = true; sel = -1; targets = []; anim = null; promoEl.hidden = true;
  Hub.sound.play('move'); status(); persist();
}

function px(i) { let r = i >> 3, c = i & 7; if (flipped()) { r = 7 - r; c = 7 - c; } return [c * CS, r * CS]; }
function sqAt(e) {
  const b = cv.getBoundingClientRect();
  let c = Math.floor((e.clientX - b.left) / b.width * 8), r = Math.floor((e.clientY - b.top) / b.height * 8);
  if (c < 0 || c > 7 || r < 0 || r > 7) return -1;
  if (flipped()) { r = 7 - r; c = 7 - c; }
  return r * 8 + c;
}
function tryMove(to) {
  const cands = targets.filter((m) => m.to === to);
  if (!cands.length) return false;
  if (cands[0].promo) {
    const w = colorOf(s.board[cands[0].from]) === 'w';
    promoEl.innerHTML = '<div role="group" aria-label="' + T('Phong cấp', 'Promote') + '">' + 'QRBN'.split('').map((q) => '<button data-q="' + q + '" aria-label="' + q + '">' + pieceSVG(w ? q : q.toLowerCase()) + '</button>').join('') + '</div>';
    promoEl.hidden = false;
    promoEl.onclick = (e) => {
      const b = e.target.closest('[data-q]'); if (!b) { promoEl.hidden = true; return; }
      promoEl.hidden = true;
      doMove(cands.find((m) => m.promo.toUpperCase() === b.dataset.q));
    };
    return true;
  }
  doMove(cands[0]); return true;
}
function canAct() { return !over && !thinking && !Hub.paused && promoEl.hidden && !(vsAI() && s.turn !== me) && !(NET.on && !NET.mine()); }
cv.addEventListener('pointerdown', (e) => {
  if (!canAct()) return;
  const i = sqAt(e); if (i < 0) return;
  if (sel >= 0 && targets.some((m) => m.to === i)) { tryMove(i); return; }
  const p = s.board[i];
  if (p && colorOf(p) === s.turn) {
    sel = i; targets = legalMoves(s).filter((m) => m.from === i);
    Hub.sound.play('click');
    const b = cv.getBoundingClientRect();
    drag = { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * W, moved: false };
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* */ }
  } else { sel = -1; targets = []; }
});
cv.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const b = cv.getBoundingClientRect();
  const x = (e.clientX - b.left) / b.width * W, y = (e.clientY - b.top) / b.height * W;
  if (Math.hypot(x - drag.x, y - drag.y) > 6) drag.moved = true;
  drag.x = x; drag.y = y;
});
cv.addEventListener('pointerup', (e) => {
  if (!drag) return;
  const d = drag;
  if (d.moved && sel >= 0) { const i = sqAt(e); if (i >= 0 && i !== sel && tryMove(i)) { drag = null; return; } }
  drag = null;
});
cv.addEventListener('pointercancel', () => { drag = null; });

function drawPiece(ctx, p, x, y, size) { drawPieceArt(ctx, p, x, y - 1, size * 1.04); }
let SHEEN = null;
function render(now) {
  const ctx = view.ctx;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const L = dark ? '#5d5287' : '#f3eefb', D = dark ? '#3a3260' : '#b9acec';
  for (let i = 0; i < 64; i++) { const [x, y] = px(i); ctx.fillStyle = ((i >> 3) + (i & 7)) % 2 ? D : L; ctx.fillRect(x, y, CS, CS); }
  if (!SHEEN) { SHEEN = ctx.createLinearGradient(0, 0, W, W); SHEEN.addColorStop(0, 'rgba(255,255,255,.18)'); SHEEN.addColorStop(0.5, 'rgba(255,255,255,0)'); SHEEN.addColorStop(1, 'rgba(40,20,90,.1)'); }
  ctx.fillStyle = SHEEN; ctx.fillRect(0, 0, W, W);
  const last = s.history[s.history.length - 1];
  if (last) { ctx.fillStyle = 'rgba(253,227,160,.75)'; for (const q of [last.m.from, last.m.to]) { const [x, y] = px(q); ctx.fillRect(x, y, CS, CS); } }
  if (sel >= 0) { const [x, y] = px(sel); ctx.fillStyle = 'rgba(140,196,239,.7)'; ctx.fillRect(x, y, CS, CS); }
  if (!over && inCheckCached()) { const k = s.board.indexOf(s.turn === 'w' ? 'K' : 'k'); const [x, y] = px(k); const g = ctx.createRadialGradient(x + CS / 2, y + CS / 2, 4, x + CS / 2, y + CS / 2, CS * 0.7); g.addColorStop(0, 'rgba(224,67,95,.9)'); g.addColorStop(1, 'rgba(224,67,95,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, CS, CS); }
  // toạ độ
  ctx.font = '700 10px "Be Vietnam Pro",sans-serif'; ctx.textBaseline = 'alphabetic';
  for (let k = 0; k < 8; k++) {
    const file = flipped() ? 7 - k : k, rank = flipped() ? k + 1 : 8 - k;
    ctx.fillStyle = (7 + k) % 2 ? L : D; ctx.textAlign = 'right'; ctx.fillText('abcdefgh'[file], k * CS + CS - 3, W - 3);
    ctx.fillStyle = k % 2 ? L : D; ctx.textAlign = 'left'; ctx.fillText(rank, 3, k * CS + 12);
  }
  const at = anim && now - anim.t0 < 170 ? anim : null;
  for (let i = 0; i < 64; i++) {
    const p = s.board[i]; if (!p) continue;
    if (drag && drag.moved && i === sel) continue;
    let [x, y] = px(i);
    if (at && at.to === i) { const k = (now - at.t0) / 170, e = 1 - (1 - k) * (1 - k); const [ax, ay] = px(at.from); x = ax + (x - ax) * e; y = ay + (y - ay) * e; }
    ctx.fillStyle = 'rgba(30,20,70,.16)'; ctx.beginPath(); ctx.ellipse(x + CS / 2, y + CS - 7, CS * 0.3, CS * 0.09, 0, 0, 7); ctx.fill();
    drawPiece(ctx, p, x + CS / 2, y + CS / 2 + 2, 40);
  }
  for (const m of targets) {
    const [x, y] = px(m.to);
    ctx.fillStyle = 'rgba(53,45,92,.28)';
    if (s.board[m.to] || m.ep) { ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(53,45,92,.35)'; ctx.beginPath(); ctx.arc(x + CS / 2, y + CS / 2, CS / 2 - 3, 0, 7); ctx.stroke(); }
    else { const k = 1 + 0.12 * Math.sin(now / 160); ctx.beginPath(); ctx.arc(x + CS / 2, y + CS / 2, 7.5 * k, 0, 7); ctx.fill(); }
  }
  if (drag && drag.moved && sel >= 0 && s.board[sel]) drawPiece(ctx, s.board[sel], drag.x, drag.y, 46);
}
let ckKey = '', ckVal = false;
function inCheckCached() { const k = s.history.length + ':' + s.turn; if (k !== ckKey) { ckKey = k; ckVal = inCheck(s.board, s.turn); } return ckVal; }

function persist() { if (over || NET.on) return; Hub.save({ mode, me, moves: s.history.map((h) => [h.m.from, h.m.to, h.m.promo || '']), usedUndo }); }

undoBtn.onclick = undo;
sideBtn.onclick = () => { me = me === 'w' ? 'b' : 'w'; Hub.set('side', me); reset(); };
flipBtn.onclick = () => { flipDuo = !flipDuo; };
window.addEventListener('keydown', (e) => { if (e.code === 'KeyU') undo(); });
if (netOk()) { const dd = document.querySelector('[data-mode="duo"]'); if (dd) dd.insertAdjacentHTML('afterend', '<button data-mode="online">🌐 Online</button>'); }
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { if (b.dataset.mode === 'online') { if (!NET.on) { document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x === b)); NET.pick(() => document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.mode === mode))); } return; } if (NET.on) NET.quit(true); mode = b.dataset.mode; Hub.set('mode', mode); reset(); }; });
Hub.on('restart', () => { if (!NET.again()) reset(); });
window.__nt = { net: NET, moves: () => legalMoves(s).map((m) => [m.from, m.to, m.promo || '']), apply(m) { const lm = legalMoves(s).find((x) => x.from === m[0] && x.to === m[1] && (x.promo || '') === (m[2] || '')); doMove(lm); }, get over() { return !!over; }, state: () => JSON.stringify([s.board, s.turn, !!over]) };
function labels() {
  const m = { easy: T('Máy dễ', 'CPU easy'), medium: T('Máy vừa', 'CPU medium'), hard: T('Máy khó', 'CPU hard'), duo: '👥 ' + T('2 người', '2 players'), online: '🌐 Online' };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
  document.querySelector('[data-t="undo"]').textContent = T('Đi lại', 'Undo');
  document.querySelector('[data-t="flip"]').textContent = T('Xoay bàn', 'Flip');
  if (s) status();
}
Hub.on('settings', labels);
labels();

const saved = Hub.load();
if (saved && Array.isArray(saved.moves) && saved.moves.length) {
  mode = saved.mode || mode; me = saved.me || me;
  s = parse(); sans = []; reqId++;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  let good = true;
  for (const [from, to, promo] of saved.moves) {
    const m = legalMoves(s).find((x) => x.from === from && x.to === to && (x.promo || '') === promo);
    if (!m) { good = false; break; }
    sans.push(san(s, m)); makeMove(s, m);
  }
  if (!good || result(s)) reset();
  else { usedUndo = !!saved.usedUndo; Hub.started(); status(); if (vsAI() && s.turn !== me) think(); }
} else reset();

(function frame(now) { render(now || 0); requestAnimationFrame(frame); })();
