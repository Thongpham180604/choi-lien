// Thả Cờ 4 – thả quân vào cột, ai xếp 4 quân liền hàng ngang, dọc hoặc chéo trước thì thắng.
import { Hub, T, canvas, pointer, keys, particles, text, panel, seg, ladder } from './kit.js';
import { COLS, ROWS, empty, drop, winLine, full, ai } from './logic.js';
import { netGame, netOk } from './online.js';
const CS = 48, OX = (360 - COLS * CS) / 2, OY = 110, W = 360, H = OY + ROWS * CS + 50, C = canvas(W, H, [1500, 1100]), P = particles();
const LV = { easy: 2, normal: 4, hard: 6 }, LAD = ladder(), LDEPTH = [1, 2, 2, 3, 4, 4, 5, 6, 6, 7], LBLUN = [0.3, 0.25, 0.12, 0.1, 0.08, 0.05, 0.03, 0.02, 0, 0];
const depth = () => (mode === 'ladder' ? LDEPTH[LAD.lv - 1] : LV[mode]);
let mode = Hub.get('mode', 'normal'), b, turn, state, fall = null, hover = 3, think = 0, win = null, tg = 0, started = false;
if (mode === 'online') mode = 'normal';
// [w22] Online mỗi người một máy: nước đi = số cột; trạng thái logic tính cả quân đang rơi
let nst = '', segDraw = null;
const logicB = () => { if (!fall) return b; const c = b.map((r) => r.slice()); c[fall.r][fall.c] = fall.p; return c; };
const NET = netGame({
  start() { reset(); started = true; Hub.started(); },
  forfeit() { if (fall) landed(); state = 'over'; },
  play(c) { if (fall) landed(); if (state !== 'play' || !(c >= 0 && c < COLS) || b[0][c]) return false; return put(c); },
  turn: () => (fall ? 3 - fall.p : turn), over: () => state === 'over',
  state: () => ({ b: logicB(), turn: fall ? 3 - fall.p : turn, state }),
  load(st) { fall = null; b = st.b; turn = st.turn; state = st.state; think = 0; win = state === 'over' ? winLine(b) : null; },
  names: (p) => (p === 1 ? '🔴 ' + T('Đỏ', 'Red') : '🟡 ' + T('Vàng', 'Yellow')),
  status(h) { nst = h.replace(/<[^>]+>/g, ''); },
  quit() { mode = Hub.get('mode', 'normal'); if (mode === 'online') mode = 'normal'; if (segDraw) segDraw(mode); reset(); }
});
const isDuo = () => NET.on || mode === 'duo';
function reset() { b = empty(); turn = 1; state = 'play'; fall = null; think = 0; win = null; started = false; P.clear(); }
function put(c) {
  if (state !== 'play' || fall || b[0][c]) return false;
  const r = drop(b, c, turn); b[r][c] = 0; fall = { c, r, y: OY - CS, p: turn }; Hub.sound.tone(turn === 1 ? 600 : 450, 0.06, 'triangle', 0.1); return true;
}
function landed() {
  b[fall.r][fall.c] = fall.p; P.ring(OX + fall.c * CS + CS / 2, OY + fall.r * CS + CS / 2, 'rgba(255,255,255,.8)', CS * 0.7, 0.3); P.burst(OX + fall.c * CS + CS / 2, OY + fall.r * CS + CS / 2, fall.p === 1 ? '#e8536f' : '#f2c14e', 6, 60, 0); Hub.sound.tone(200, 0.05, 'square', 0.06); fall = null;
  const w = winLine(b);
  if (w) { win = w; state = 'over'; const youWin = w.p === 1;
    if (NET.on) return NET.end(w.p);
    if (isDuo()) Hub.gameOver({ won: true, title: w.p === 1 ? T('Đỏ thắng!', 'Red wins!') : T('Vàng thắng!', 'Yellow wins!'), delay: 900 });
    else { if (youWin) Hub.unlock('win_' + (mode === 'ladder' ? (LAD.lv >= 7 ? 'hard' : LAD.lv >= 4 ? 'normal' : 'easy') : mode)); const extra = mode === 'ladder' ? (youWin ? LAD.win() : LAD.lose()) : []; Hub.gameOver({ next: mode === 'ladder' && youWin ? () => reset() : undefined, nextLabel: T('Trận tiếp', 'Next match'), againLabel: T('Chơi lại', 'Play again'), won: youWin, score: youWin ? 1 : null, mode, title: youWin ? T('Bạn thắng!', 'You win!') : T('Máy thắng!', 'Computer wins!'), lines: extra, delay: 900 }); if (youWin) { const n = Hub.get('wins', 0) + 1; Hub.set('wins', n); if (n >= 10) Hub.unlock('win10'); } }
    return; }
  if (full(b)) { state = 'over'; if (NET.on) return NET.end(3); Hub.gameOver({ title: T('Hòa!', 'Draw!'), delay: 500 }); return; }
  turn = 3 - turn; if (!isDuo() && turn === 2) think = 0.4;
}
function update(dt) {
  tg += dt; P.update(dt);
  if (fall) { fall.v = (fall.v || 0) + 2400 * dt; fall.y += fall.v * dt; const ty = OY + fall.r * CS; if (fall.y >= ty) { fall.y = ty; landed(); } }
  if (state === 'play' && think > 0 && !fall) { think -= dt; if (think <= 0) { let c = ai(b, 2, depth()); if (mode === 'ladder' && Math.random() < LBLUN[LAD.lv - 1]) { const ok = [0, 1, 2, 3, 4, 5, 6].filter((k) => !b[0][k]); c = ok[Math.floor(Math.random() * ok.length)]; } put(c); } }
}
// Quân cờ: mặt lồi có gradient, gờ trong, điểm sáng – nhìn như đồng xu nhựa thật
function disc(ctx, x, y, p, a = 1) { const r = CS * 0.41, red = p === 1; ctx.globalAlpha = a; const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, red ? '#ff9aac' : '#ffe9a0'); g.addColorStop(0.55, red ? '#e8536f' : '#f2c14e'); g.addColorStop(1, red ? '#b8324a' : '#d09a20'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = red ? 'rgba(120,20,40,.35)' : 'rgba(140,90,0,.35)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r * 0.68, 3.6, 5.2); ctx.stroke(); ctx.globalAlpha = 1; }
function render() {
  const ctx = C.ctx; { const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#f3eefb'); bg.addColorStop(1, '#e6def6'); ctx.fillStyle = bg; } ctx.fillRect(-C.ox, -C.oy, C.VW, C.VH);
  ctx.fillStyle = 'rgba(53,45,92,.10)'; ctx.beginPath(); ctx.roundRect(OX - 4, OY + 2, COLS * CS + 16, ROWS * CS + 14, 14); ctx.fill(); ctx.fillStyle = 'rgba(40,60,120,.18)'; ctx.fillRect(OX - 8, OY - 6, COLS * CS + 16, ROWS * CS + 14);
  if (state === 'play' && (isDuo() || turn === 1)) { ctx.fillStyle = turn === 1 ? 'rgba(232,83,111,.10)' : 'rgba(242,193,78,.14)'; ctx.fillRect(OX + hover * CS, OY - 6, CS, ROWS * CS + 14); }
  const who = NET.on ? nst : state !== 'play' ? '' : isDuo() ? (turn === 1 ? T('Lượt Đỏ', 'Red\'s turn') : T('Lượt Vàng', 'Yellow\'s turn')) : turn === 1 ? T('Lượt bạn (Đỏ)', 'Your turn (Red)') : T('Máy đang nghĩ...', 'Thinking...');
  text(ctx, who, W / 2, 32, 16, '#352d5c', 'center', 900);
  if (mode === 'ladder') text(ctx, LAD.name(), W / 2, 52, 12, '#7b68c8', 'center', 800);
  if (state === 'play' && !fall && (isDuo() || turn === 1)) disc(ctx, OX + hover * CS + CS / 2, OY - CS * 0.7, turn, 0.6);
  if (fall) disc(ctx, OX + fall.c * CS + CS / 2, fall.y + CS / 2, fall.p);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (b[r][c]) disc(ctx, OX + c * CS + CS / 2, OY + r * CS + CS / 2, b[r][c]);
  ctx.save(); { const fg = ctx.createLinearGradient(0, OY, 0, OY + ROWS * CS); fg.addColorStop(0, '#6a90d6'); fg.addColorStop(1, '#4a6db4'); ctx.fillStyle = fg; } ctx.beginPath(); ctx.roundRect(OX - 8, OY - 6, COLS * CS + 16, ROWS * CS + 14, 14); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { ctx.moveTo(OX + c * CS + CS / 2 + CS * 0.41, OY + r * CS + CS / 2); ctx.arc(OX + c * CS + CS / 2, OY + r * CS + CS / 2, CS * 0.41, 0, 7, true); } ctx.fill('evenodd'); ctx.restore();
  ctx.strokeStyle = 'rgba(20,30,80,.25)'; ctx.lineWidth = 2; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { ctx.beginPath(); ctx.arc(OX + c * CS + CS / 2, OY + r * CS + CS / 2, CS * 0.41, 3.6, 6.1); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(OX - 7, OY - 5, COLS * CS + 14, ROWS * CS + 12, 13); ctx.stroke();
  if (win) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); const [a, z] = [win.line[0], win.line[3]]; ctx.moveTo(OX + a[0] * CS + CS / 2, OY + a[1] * CS + CS / 2); ctx.lineTo(OX + z[0] * CS + CS / 2, OY + z[1] * CS + CS / 2); ctx.stroke(); }
  P.draw(ctx);
}
const human = () => (NET.on ? NET.mine() && !fall : isDuo() || turn === 1);
pointer(C.cv, W, H, { move(x) { hover = Math.max(0, Math.min(COLS - 1, Math.floor((x - OX) / CS))); }, down(x) { if (x < OX - CS || x > OX + COLS * CS + CS) return; hover = Math.max(0, Math.min(COLS - 1, Math.floor((x - OX) / CS))); if (human() && think <= 0) { if (!started) { started = true; Hub.started(); } if (put(hover)) NET.moved(hover); } } });
keys((c) => { if (c === 'ArrowLeft') hover = Math.max(0, hover - 1); if (c === 'ArrowRight') hover = Math.min(COLS - 1, hover + 1); if ((c === 'Space' || c === 'Enter' || c === 'ArrowDown') && human() && put(hover)) NET.moved(hover); const n = parseInt(c.replace('Digit', ''), 10); if (n >= 1 && n <= 7 && human() && put(n - 1)) NET.moved(n - 1); });
segDraw = seg([['ladder', 'Thang hạng', 'Ladder'], ['easy', 'Dễ', 'Easy'], ['normal', 'Vừa', 'Normal'], ['hard', 'Khó', 'Hard'], ['duo', '2 người', '2 players']].concat(netOk() ? [['online', '🌐 Online', '🌐 Online']] : []), mode, (m) => { if (m === 'online') return NET.pick(() => segDraw && segDraw(mode)); if (NET.on) NET.quit(true); mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', () => { if (!NET.again()) reset(); });
window.__nt = { net: NET, moves: () => (fall ? [] : [0, 1, 2, 3, 4, 5, 6].filter((k) => !b[0][k])), apply(c) { if (put(c)) NET.moved(c); }, get over() { return state === 'over'; }, state: () => JSON.stringify([logicB(), state]) };
reset(); Hub.loop(update, render, 60).start();
window.__t = { get b() { return b; }, get state() { return state; }, get turn() { return turn; }, put, get fall() { return fall; } };
