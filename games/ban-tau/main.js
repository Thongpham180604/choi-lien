// Bắn Tàu – hải chiến 10×10. Đấu máy (dễ/khó) hoặc 2 người chuyền máy, có màn che khi đổi lượt.
import { Hub, T, $, canvas, pointer, particles, text, panel, seg, ladder } from './kit.js';
import { N, place, fire, aiShot } from './logic.js';
const W = 360, H = 600, CS = 30, GX = 30, C = canvas(W, H), P = particles();
const MODES = [['ladder', 'Thang hạng', 'Ladder'], ['easy', 'Máy dễ', 'Easy AI'], ['hard', 'Máy khó', 'Hard AI'], ['duo', '2 người', '2 players']];
const LAD = ladder();
let radar = [1, 1], scans = [[], []], aiming = false;
const RB = [GX - 10, 512, 150, 40], SB = [GX - 10, 558, 150, 36], inR = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
let mode = Hub.get('mode', 'easy'), F, turn, state, cover, msg, shots, hitsMade, aiTimer, lastShot;
function reset() {
  F = [place(), place()]; radar = [1, 1]; scans = [[], []]; aiming = false; turn = 0; state = 'play'; cover = mode === 'duo'; msg = ''; shots = 0; hitsMade = 0; lastShot = [-1, -1]; clearTimeout(aiTimer); P.clear();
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
function aiMove() {
  if (state !== 'play' || turn !== 1 || Hub.paused) { if (state === 'play' && turn === 1) aiTimer = setTimeout(aiMove, 300); return; }
  if (mode === 'ladder') { const t = LAD.lv, hard = Math.random() < (t - 1) / 7, sloppy = Math.random() < Math.max(0, 0.35 - t * 0.05); if (sloppy) { const open = []; for (let c = 0; c < N * N; c++) if (!F[0].shots[c]) open.push(c); return shoot(open[Math.floor(Math.random() * open.length)]); } return shoot(aiShot(F[0], hard)); }
  shoot(aiShot(F[0], mode === 'hard'));
}
function scan(c) {
  const cx = c % N, cy = (c / N) | 0, f = enemy(); let n = 0;
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if (x >= 0 && y >= 0 && x < N && y < N && f.board[y * N + x] >= 0 && f.shots[y * N + x] !== 2) n++;
  scans[turn].push({ c, n, t: 0 }); radar[turn]--; aiming = false; if (!shots && turn === 0) Hub.started(); Hub.sound.tone(880, 0.25, 'sine', 0.1); Hub.sound.tone(1320, 0.2, 'sine', 0.06);
  msg = T('Radar: ', 'Radar: ') + n + T(' ô tàu', ' ship cells'); state = 'wait'; setTimeout(next, duo() ? 1100 : 900);
}
function win(p) {
  state = 'over'; Hub.sound.play(p === 0 || duo() ? 'win' : 'lose');
  if (duo()) { Hub.unlock('duo'); Hub.gameOver({ score: 0, mode, won: true, title: T('Người ', 'Player ') + (p + 1) + T(' thắng!', ' wins!'), lines: [], delay: 900, format: () => '–' }); return; }
  if (p === 0) { Hub.unlock('win'); if (mode === 'hard' || (mode === 'ladder' && LAD.lv >= 6)) Hub.unlock('hard'); const acc = Math.round(hitsMade / shots * 100); if (shots <= 45) Hub.unlock('sharp'); 
    Hub.gameOver({ score: Math.max(1, 120 - shots), mode, won: true, title: T('Bạn đã đánh chìm cả hạm đội!', 'You sank the whole fleet!'), lines: [T('Số phát: ', 'Shots: ') + shots + ' · ' + T('chính xác ', 'accuracy ') + acc + '%'].concat(mode === 'ladder' ? LAD.win() : []), delay: 900 }); }
  else Hub.gameOver({ score: 0, mode, won: false, title: T('Hạm đội của bạn đã chìm', 'Your fleet was sunk'), lines: mode === 'ladder' ? LAD.lose() : [T('Thử lại nhé!', 'Try again!')], delay: 900 });
}
function grid(ctx, f, y0, showShips, small) {
  const cs = small ? 15 : CS, x0 = small ? W - 15 - N * cs : GX;
  panel(ctx, x0 - 4, y0 - 4, N * cs + 8, N * cs + 8, 10, '#d7ecff');
  for (let c = 0; c < N * N; c++) {
    const x = x0 + (c % N) * cs, y = y0 + ((c / N) | 0) * cs;
    ctx.fillStyle = (c % N + ((c / N) | 0)) % 2 ? '#a8d4f5' : '#b5dbf8'; ctx.fillRect(x, y, cs, cs);
    if (showShips && f.board[c] >= 0) { const sh = f.ships[f.board[c]], i = sh.cells.indexOf(c), hor = sh.cells[1] === sh.cells[0] + 1, first = i === 0, last = i === sh.len - 1, r = cs * 0.45; ctx.fillStyle = '#6e7898'; ctx.beginPath(); ctx.roundRect(x + 2, y + 2, cs - 4, cs - 4, hor ? [first ? r : 1, last ? r : 1, last ? r : 1, first ? r : 1] : [first ? r : 1, first ? r : 1, last ? r : 1, last ? r : 1]); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(x + cs / 2, y + cs / 2, cs * 0.13, 0, 7); ctx.fill(); }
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
  if (mode === 'ladder') text(ctx, LAD.name(), W - GX, 66, 12, '#7b68c8', 'right', 800);
  const tgt = enemy(); grid(ctx, tgt, 80, state === 'over', false);
  const left = tgt.ships.filter((s) => s.hits < s.len).length;
  text(ctx, T('Tàu còn: ', 'Ships left: ') + left, GX, 405, 13, '#352d5c', 'left', 800);
  // hạm đội của mình (thu nhỏ)
  const mine = F[duo() ? turn : 0]; text(ctx, duo() ? T('Hạm đội người ', 'Fleet of player ') + (turn + 1) : T('Hạm đội của bạn', 'Your fleet'), W - 15 - N * 15, 432, 12, '#655e85', 'left', 800);
  if (!cover) grid(ctx, mine, 444, true, true);
  text(ctx, T('Trúng thì được bắn tiếp', 'Hit = shoot again'), GX, 430, 11, '#655e85', 'left', 700);
  // hạm đội đối thủ: tàu đã chìm bị gạch
  tgt.ships.slice().sort((a, b) => b.len - a.len).forEach((sh, i) => { const y = 446 + i * 12, sunk = sh.hits === sh.len; ctx.globalAlpha = sunk ? 0.35 : 1; for (let k = 0; k < sh.len; k++) { ctx.fillStyle = sunk ? '#5a4a6a' : '#6e7898'; ctx.beginPath(); ctx.roundRect(GX + k * 11, y, 10, 8, k === 0 ? [4, 1, 1, 4] : k === sh.len - 1 ? [1, 4, 4, 1] : 1); ctx.fill(); } ctx.globalAlpha = 1; if (sunk) { ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(GX - 2, y + 4); ctx.lineTo(GX + sh.len * 11 + 1, y + 4); ctx.stroke(); } });
  // radar quét 3×3 (mỗi ván 1 lần, dùng hết lượt) + xếp lại hạm đội trước phát đầu
  for (const sc of scans[turn]) { const x = GX + (sc.c % N) * CS, y = 80 + ((sc.c / N) | 0) * CS; ctx.strokeStyle = 'rgba(63,180,122,.8)'; ctx.setLineDash([4, 3]); ctx.lineWidth = 2; ctx.strokeRect(x - CS + 1, y - CS + 1, CS * 3 - 2, CS * 3 - 2); ctx.setLineDash([]); text(ctx, String(sc.n), x + CS / 2, y + CS / 2 + 6, 16, '#2a8a5a', 'center', 900); }
  if (state === 'play' && (duo() || turn === 0) && !cover) {
    const ok = radar[turn] > 0; panel(ctx, RB[0], RB[1], RB[2], RB[3], 20, aiming ? '#3fb47a' : ok ? '#e6f6ee' : '#eee'); ctx.strokeStyle = aiming ? '#fff' : ok ? '#3fb47a' : '#bbb'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(RB[0] + 22, RB[1] + 20, 9, 0, 7); ctx.moveTo(RB[0] + 22, RB[1] + 20); ctx.lineTo(RB[0] + 22 + Math.cos(Date.now() / 300) * 9, RB[1] + 20 + Math.sin(Date.now() / 300) * 9); ctx.stroke();
    text(ctx, aiming ? T('Chạm ô để quét', 'Tap a cell') : T('Radar ×', 'Radar ×') + radar[turn], RB[0] + 82, RB[1] + 25, 12, aiming ? '#fff' : ok ? '#2a8a5a' : '#999', 'center', 900);
    if (!shots && turn === 0 && !duo()) { panel(ctx, SB[0], SB[1], SB[2], SB[3], 20, '#f3eefb'); text(ctx, T('Xếp lại tàu', 'Reshuffle'), SB[0] + SB[2] / 2, SB[1] + 23, 12, '#6c58bf', 'center', 900); }
  }
  P.draw(ctx);
  if (cover && state !== 'over') { ctx.fillStyle = 'rgba(53,45,92,.92)'; ctx.fillRect(0, 0, W, H); text(ctx, T('Chuyền máy cho', 'Pass to'), W / 2, H / 2 - 30, 18, '#fff', 'center', 700); text(ctx, T('Người ', 'Player ') + (turn + 1), W / 2, H / 2 + 10, 34, '#f2c14e', 'center', 900); text(ctx, T('Chạm để bắt đầu lượt', 'Tap to start turn'), W / 2, H / 2 + 50, 14, '#ddd', 'center', 700); }
}
pointer(C.cv, W, H, { down(x, y) {
  if (Hub.paused || state === 'over') return;
  if (cover) { cover = false; Hub.sound.play('click'); return; }
  if (state !== 'play' || (!duo() && turn !== 0)) return;
  if (inR(x, y, RB)) { if (radar[turn] > 0) { aiming = !aiming; Hub.sound.play('click'); } return; }
  if (!shots && turn === 0 && !duo() && inR(x, y, SB)) { F[0] = place(); Hub.sound.play('click'); return; }
  const cx = Math.floor((x - GX) / CS), cy = Math.floor((y - 80) / CS); if (cx < 0 || cy < 0 || cx >= N || cy >= N) return;
  if (aiming) return scan(cy * N + cx);
  shoot(cy * N + cx);
} });
seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(P.update, render, 60).start();
window.__t = { get F() { return F; }, get turn() { return turn; }, get state() { return state; }, get cover() { return cover; }, shoot, uncover() { cover = false; } };
