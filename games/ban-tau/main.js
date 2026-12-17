// Bắn Tàu – hải chiến 10×10. Đấu máy (dễ/khó) hoặc 2 người chuyền máy, có màn che khi đổi lượt.
import { Hub, T, $, canvas, pointer, particles, text, panel, seg } from './kit.js';
import { N, place, fire, aiShot } from './logic.js';
const W = 360, H = 600, CS = 30, GX = 30, C = canvas(W, H), P = particles();
const MODES = [['easy', 'Máy dễ', 'Easy AI'], ['hard', 'Máy khó', 'Hard AI'], ['duo', '2 người', '2 players']];
let mode = Hub.get('mode', 'easy'), F, turn, state, cover, msg, shots, hitsMade, aiTimer, lastShot;
function reset() {
  F = [place(), place()]; turn = 0; state = 'play'; cover = mode === 'duo'; msg = ''; shots = 0; hitsMade = 0; lastShot = [-1, -1]; clearTimeout(aiTimer); P.clear();
}
const duo = () => mode === 'duo';
const enemy = () => F[1 - turn];
function shoot(c) {
  const res = fire(enemy(), c); if (!res) return;
  if (!shots && turn === 0) Hub.started(); if (turn === 0) shots++;
  lastShot[turn] = c;
  const x = GX + (c % N) * CS + CS / 2, y = 80 + ((c / N) | 0) * CS + CS / 2;
  if (res.hit) { if (turn === 0) hitsMade++; P.burst(x, y, '#f29c3c', 14, 120); Hub.sound.tone(160, 0.18, 'sawtooth', 0.15); msg = res.sunk ? T('Chìm tàu ', 'Sunk a ') + res.sunk.len + T(' ô!', '-cell ship!') : T('Trúng!', 'Hit!'); if (res.sunk) Hub.vibrate && Hub.vibrate(40); }
  else { P.burst(x, y, '#9fd0ff', 6, 60); Hub.sound.tone(500, 0.05, 'sine', 0.08); msg = T('Trượt', 'Miss'); }
  if (res.all) return win(turn);
  // trúng thì bắn tiếp
  if (!res.hit) { state = 'wait'; setTimeout(next, duo() ? 700 : 450); }
  else if (turn === 1 && !duo()) aiTimer = setTimeout(aiMove, 500);
}
function next() {
  if (state === 'over') return; turn = 1 - turn; state = 'play';
  if (duo()) cover = true; else if (turn === 1) aiTimer = setTimeout(aiMove, 550);
}
function aiMove() { if (state !== 'play' || turn !== 1 || Hub.paused) { if (state === 'play' && turn === 1) aiTimer = setTimeout(aiMove, 300); return; } shoot(aiShot(F[0], mode === 'hard')); }
function win(p) {
  state = 'over'; Hub.sound.play(p === 0 || duo() ? 'win' : 'lose');
  if (duo()) { Hub.unlock('duo'); Hub.gameOver({ score: 0, mode, won: true, title: T('Người ', 'Player ') + (p + 1) + T(' thắng!', ' wins!'), lines: [], delay: 900, format: () => '–' }); return; }
  if (p === 0) { Hub.unlock('win'); if (mode === 'hard') Hub.unlock('hard'); const acc = Math.round(hitsMade / shots * 100); if (shots <= 45) Hub.unlock('sharp'); 
    Hub.gameOver({ score: Math.max(1, 120 - shots), mode, won: true, title: T('Bạn đã đánh chìm cả hạm đội!', 'You sank the whole fleet!'), lines: [T('Số phát: ', 'Shots: ') + shots + ' · ' + T('chính xác ', 'accuracy ') + acc + '%'], delay: 900 }); }
  else Hub.gameOver({ score: 0, mode, won: false, title: T('Hạm đội của bạn đã chìm', 'Your fleet was sunk'), lines: [T('Thử lại nhé!', 'Try again!')], delay: 900 });
}
function grid(ctx, f, y0, showShips, small) {
  const cs = small ? 15 : CS, x0 = small ? W - 15 - N * cs : GX;
  panel(ctx, x0 - 4, y0 - 4, N * cs + 8, N * cs + 8, 10, '#d7ecff');
  for (let c = 0; c < N * N; c++) {
    const x = x0 + (c % N) * cs, y = y0 + ((c / N) | 0) * cs;
    ctx.fillStyle = (c % N + ((c / N) | 0)) % 2 ? '#a8d4f5' : '#b5dbf8'; ctx.fillRect(x, y, cs, cs);
    if (showShips && f.board[c] >= 0) { ctx.fillStyle = '#7d86a6'; ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4); }
    const s = f.shots[c];
    if (s === 1) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + cs / 2, y + cs / 2, cs * 0.14, 0, 7); ctx.fill(); }
    if (s === 2) { const sunk = f.ships[f.board[c]].hits === f.ships[f.board[c]].len; ctx.fillStyle = sunk ? '#5a4a6a' : '#e8536f'; ctx.beginPath(); ctx.arc(x + cs / 2, y + cs / 2, cs * 0.32, 0, 7); ctx.fill(); if (!small) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 9, y + 9); ctx.lineTo(x + cs - 9, y + cs - 9); ctx.moveTo(x + cs - 9, y + 9); ctx.lineTo(x + 9, y + cs - 9); ctx.stroke(); } }
  }
}
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#eaf5ff'; ctx.fillRect(0, 0, W, H);
  const who = duo() ? T('Người ', 'Player ') + (turn + 1) : turn === 0 ? T('Lượt bạn', 'Your turn') : T('Máy đang ngắm…', 'AI aiming…');
  text(ctx, who, 20, 34, 18, turn === 0 ? '#6c58bf' : '#e8536f', 'left', 900);
  text(ctx, msg, W - 20, 34, 15, '#352d5c', 'right', 800);
  text(ctx, T('Vùng biển đối thủ', 'Enemy waters'), GX, 66, 12, '#655e85', 'left', 800);
  const tgt = enemy(); grid(ctx, tgt, 80, state === 'over', false);
  const left = tgt.ships.filter((s) => s.hits < s.len).length;
  text(ctx, T('Tàu còn: ', 'Ships left: ') + left, GX, 405, 13, '#352d5c', 'left', 800);
  // hạm đội của mình (thu nhỏ)
  const mine = F[duo() ? turn : 0]; text(ctx, T('Hạm đội của ', 'Fleet of ') + (duo() ? T('người ', 'player ') + (turn + 1) : T('bạn', 'you')), W - 15 - N * 15, 432, 12, '#655e85', 'left', 800);
  if (!cover) grid(ctx, mine, 444, true, true);
  ctx.font = '12px sans-serif'; text(ctx, T('Trúng thì được bắn tiếp', 'Hit = shoot again'), GX, 470, 12, '#655e85', 'left', 700);
  text(ctx, '🚢 5 · 4 · 3 · 3 · 2', GX, 492, 13, '#352d5c', 'left', 800);
  P.draw(ctx);
  if (cover && state !== 'over') { ctx.fillStyle = 'rgba(53,45,92,.92)'; ctx.fillRect(0, 0, W, H); text(ctx, T('Chuyền máy cho', 'Pass to'), W / 2, H / 2 - 30, 18, '#fff', 'center', 700); text(ctx, T('Người ', 'Player ') + (turn + 1), W / 2, H / 2 + 10, 34, '#f2c14e', 'center', 900); text(ctx, T('Chạm để bắt đầu lượt', 'Tap to start turn'), W / 2, H / 2 + 50, 14, '#ddd', 'center', 700); }
}
pointer(C.cv, W, H, { down(x, y) {
  if (Hub.paused || state === 'over') return;
  if (cover) { cover = false; Hub.sound.play('click'); return; }
  if (state !== 'play' || (!duo() && turn !== 0)) return;
  const cx = Math.floor((x - GX) / CS), cy = Math.floor((y - 80) / CS); if (cx < 0 || cy < 0 || cx >= N || cy >= N) return;
  shoot(cy * N + cx);
} });
seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(P.update, render, 60).start();
window.__t = { get F() { return F; }, get turn() { return turn; }, get state() { return state; }, get cover() { return cover; }, shoot, uncover() { cover = false; } };
