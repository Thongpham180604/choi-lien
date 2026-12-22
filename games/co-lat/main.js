// Cờ Lật – kẹp quân đối thủ giữa hai quân mình để lật màu. Đấu máy 3 mức hoặc 2 người.
import { Hub, T, canvas, pointer, particles, text, panel, seg, ladder } from './kit.js';
import { N, start, moves, play, count, ai, flips } from './logic.js';
const CS = 42, OX = 12, OY = 70, W = 360, H = OY + N * CS + 60, C = canvas(W, H), P = particles();
const LV = { easy: 0, normal: 2, hard: 4 }, LAD = ladder(), LDEPTH = [0, 1, 1, 2, 2, 3, 3, 4, 4, 4], LBLUN = [0.35, 0.3, 0.15, 0.15, 0.08, 0.06, 0.03, 0.02, 0, 0];
const depth = () => (mode === 'ladder' ? LDEPTH[LAD.lv - 1] : LV[mode]);
let mode = Hub.get('mode', 'normal'), b, turn, state, anim = [], think = 0, last = null, tg = 0, started = false;
function reset() { b = start(); turn = 1; state = 'play'; anim = []; think = 0; last = null; started = false; }
function doMove(m) {
  b = play(b, m, turn); last = [m.x, m.y]; for (const [x, y] of m.f) anim.push({ x, y, t: 0.3 + (Math.max(Math.abs(x - m.x), Math.abs(y - m.y)) - 1) * 0.07 }); P.burst(OX + m.x * CS + CS / 2, OY + m.y * CS + CS / 2, turn === 1 ? '#b9a8ff' : '#ffffff', 5 + m.f.length, 90, 0); if (m.f.length >= 4) setTimeout(() => Hub.sound.tone(660 + m.f.length * 30, 0.08, 'sine', 0.08), 120);
  Hub.sound.tone(turn === 1 ? 520 : 400, 0.08, 'triangle', 0.12); if (m.f.length >= 6 && turn === 1 && mode !== 'duo') Hub.unlock('flip6');
  turn = 3 - turn;
  if (!moves(b, turn).length) { if (!moves(b, 3 - turn).length) return end(); Hub.toast(turn === 1 ? T('Bạn không có nước đi, bỏ lượt', 'You have no move – pass') : T('Đối thủ bỏ lượt', 'Opponent passes')); turn = 3 - turn; }
  if (mode !== 'duo' && turn === 2) think = 0.55;
}
function end() {
  state = 'over'; const [a, c] = count(b);
  if (mode === 'duo') { Hub.gameOver({ won: true, title: a === c ? T('Hòa!', 'Draw!') : a > c ? T('Đen thắng!', 'Black wins!') : T('Trắng thắng!', 'White wins!'), lines: [T('Đen ', 'Black ') + a + ' – ' + c + T(' Trắng', ' White')] }); return; }
  const won = a > c; if (won) { Hub.unlock('win_' + (mode === 'ladder' ? (LAD.lv >= 7 ? 'hard' : LAD.lv >= 4 ? 'normal' : 'easy') : mode)); if (a - c >= 30) Hub.unlock('crush'); }
  const extra = mode === 'ladder' ? (won ? LAD.win() : LAD.lose()) : [];
  Hub.gameOver({ next: mode === 'ladder' && won ? () => reset() : undefined, nextLabel: T('Trận tiếp', 'Next match'), againLabel: T('Chơi lại', 'Play again'), score: won ? a - c : null, mode, won, title: won ? T('Bạn thắng!', 'You win!') : a === c ? T('Hòa!', 'Draw!') : T('Máy thắng!', 'Computer wins!'), lines: [T('Đen ', 'Black ') + a + ' – ' + c + T(' Trắng', ' White')].concat(extra) });
}
function update(dt) {
  tg += dt; P.update(dt); for (const a of anim) a.t -= dt; anim = anim.filter((a) => a.t > 0);
  if (state === 'play' && think > 0) { think -= dt; if (think <= 0) { let m = ai(b, 2, depth()); if (mode === 'ladder' && Math.random() < LBLUN[LAD.lv - 1]) { const all = moves(b, 2); m = all[Math.floor(Math.random() * all.length)] || m; } if (m) doMove(m); } }
}
let FELT = null, MB = null, MT = 0, MV = [], DISC = null;
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#f3eefb'; ctx.fillRect(0, 0, W, H);
  if (!DISC) { DISC = { 1: '#2b2640', 2: '#ffffff' }; }
  const [a, c] = count(b);
  panel(ctx, 12, 12, 160, 46, 14, turn === 1 && state === 'play' ? '#fde3a0' : '#fff'); panel(ctx, 188, 12, 160, 46, 14, turn === 2 && state === 'play' ? '#fde3a0' : '#fff');
  ctx.fillStyle = '#1c1830'; ctx.beginPath(); ctx.arc(36, 37, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#2b2640'; ctx.beginPath(); ctx.arc(36, 35, 12, 0, 7); ctx.fill(); text(ctx, String(a), 58, 42, 20, '#352d5c', 'left', 900); text(ctx, mode === 'duo' ? T('Đen', 'Black') : T('Bạn', 'You'), 160, 41, 12, '#655e85', 'right');
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#ccc'; ctx.beginPath(); ctx.arc(212, 35, 12, 0, 7); ctx.fill(); ctx.stroke(); text(ctx, String(c), 234, 42, 20, '#352d5c', 'left', 900); text(ctx, mode === 'duo' ? T('Trắng', 'White') : T('Máy', 'CPU'), 336, 41, 12, '#655e85', 'right');
  ctx.save(); ctx.shadowColor = 'rgba(20,40,30,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5; panel(ctx, OX - 6, OY - 6, N * CS + 12, N * CS + 12, 14, '#22704a'); ctx.restore();
  if (!FELT) { FELT = ctx.createRadialGradient(OX + N * CS / 2, OY + N * CS * 0.4, 20, OX + N * CS / 2, OY + N * CS / 2, N * CS * 0.75); FELT.addColorStop(0, '#4cb878'); FELT.addColorStop(1, '#2f9058'); }
  ctx.fillStyle = FELT; ctx.fillRect(OX, OY, N * CS, N * CS);
  ctx.strokeStyle = 'rgba(0,40,20,.28)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i < N; i++) { ctx.moveTo(OX + i * CS, OY); ctx.lineTo(OX + i * CS, OY + N * CS); ctx.moveTo(OX, OY + i * CS); ctx.lineTo(OX + N * CS, OY + i * CS); } ctx.stroke();
  ctx.fillStyle = 'rgba(0,40,20,.45)'; for (const [sx0, sy0] of [[2, 2], [6, 2], [2, 6], [6, 6]]) { ctx.beginPath(); ctx.arc(OX + sx0 * CS, OY + sy0 * CS, 3, 0, 7); ctx.fill(); }
  const human = mode === 'duo' || turn === 1;
  if (MB !== b || MT !== turn) { MB = b; MT = turn; MV = moves(b, turn); }
  if (state === 'play' && human && think <= 0) { const k = 1 + 0.18 * Math.sin(tg * 5); for (const m of MV) { const X = OX + m.x * CS + CS / 2, Y = OY + m.y * CS + CS / 2; ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.arc(X, Y, 12 * k, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(X, Y, 5 * k, 0, 7); ctx.fill(); } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = b[y][x]; if (!v) continue; const an = anim.find((q) => q.x === x && q.y === y), at = an ? Math.min(an.t, 0.3) : 0, sx = an ? Math.abs(Math.cos((at / 0.3) * Math.PI)) : 1; const X = OX + x * CS + CS / 2, Y = OY + y * CS + CS / 2;
    const show = an && an.t > 0.15 ? 3 - v : v, lift = an ? Math.sin((at / 0.3) * Math.PI) * 6 : 0, Yl = Y - lift; // nửa đầu lật còn màu cũ, nhấc lên rồi hạ xuống
    ctx.fillStyle = 'rgba(0,20,10,.3)'; ctx.beginPath(); ctx.ellipse(X + 1, Y + 3, 16.5 * Math.max(sx, 0.3), 16.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = show === 1 ? '#f2f0f7' : '#1c1830'; ctx.beginPath(); ctx.ellipse(X, Yl + 2.5, 16 * sx, 16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = DISC[show]; ctx.beginPath(); ctx.ellipse(X, Yl, 16 * sx, 16, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = show === 1 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.07)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(X, Yl, 11 * sx, 11, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = show === 1 ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.ellipse(X - 5 * sx, Yl - 6, 6 * sx, 3.5, -0.4, 0, 7); ctx.fill(); }
  if (last) { const X = OX + last[0] * CS + CS / 2, Y = OY + last[1] * CS + CS / 2; ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(X, Y, 3.5, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(242,193,78,' + (0.5 + 0.4 * Math.sin(tg * 5)).toFixed(3) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X, Y, 19.5, 0, 7); ctx.stroke(); }
  text(ctx, state === 'over' ? '' : think > 0 ? T('Máy đang nghĩ...', 'Thinking...') : human ? T('Đặt quân vào chấm sáng', 'Place on a glowing dot') + (mode === 'ladder' ? ' · ' + LAD.name() : '') : '', W / 2, H - 22, 13, '#655e85', 'center', 700);
  P.draw(ctx);
}
pointer(C.cv, W, H, { down(x, y) {
  if (state !== 'play' || think > 0 || (mode !== 'duo' && turn !== 1)) return;
  const cx = Math.floor((x - OX) / CS), cy = Math.floor((y - OY) / CS); if (cx < 0 || cy < 0 || cx >= N || cy >= N) return;
  const f = flips(b, cx, cy, turn); if (!f.length) { Hub.sound.play('error'); return; }
  if (!started) { started = true; Hub.started(); } doMove({ x: cx, y: cy, f });
} });
seg([['ladder', 'Thang hạng', 'Ladder'], ['easy', 'Dễ', 'Easy'], ['normal', 'Vừa', 'Normal'], ['hard', 'Khó', 'Hard'], ['duo', '2 người', '2 players']], mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 60).start();
window.__t = { get b() { return b; }, get state() { return state; }, get turn() { return turn; }, play1: () => { const m = moves(b, 1)[0]; if (m) doMove(m); return !!m; } };
