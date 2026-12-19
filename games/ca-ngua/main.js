// Cờ Cá Ngựa – gieo xúc xắc, ra quân bằng 1 hoặc 6, đá quân đối thủ, đưa cả 4 ngựa về đích.
import { Hub, T, canvas, pointer, keys, particles, text, panel, seg } from './kit.js';
import { TRACK, HOME, SAFE, FIN, START, cellOf, canMove, move, finished, newGame, botPick } from './logic.js';
const CS = 24, OY = 56, W = 360, H = OY + 15 * CS + 104, C = canvas(W, H), P = particles();
const COL = ['#e8536f', '#3fb47a', '#f2c14e', '#4a8fe0'], DARK = ['#a8304a', '#2a7a52', '#b88a20', '#2a5fa8'];
const NAME = [['Đỏ', 'Red'], ['Xanh lá', 'Green'], ['Vàng', 'Yellow'], ['Xanh dương', 'Blue']];
const YARD = [[0, 0], [9, 0], [9, 9], [0, 9]];
let mode = Hub.get('mode', 'b3'), st, turn, roll, rolling, phase, human, walk, tg = 0, wait = 0, started = false, sixes = 0;
function reset() {
  const act = mode === 'b1' || mode === 'h2' ? [true, false, true, false] : [true, true, true, true];
  human = mode === 'h2' ? [true, false, true, false] : mode === 'h4' ? [true, true, true, true] : [true, false, false, false];
  st = newGame(act); turn = 0; roll = 0; rolling = 0; phase = 'roll'; walk = null; wait = 0; sixes = 0; P.clear();
}
const isBot = () => !human[turn];
function doRoll() {
  if (phase !== 'roll' || rolling > 0 || st.over) return;
  if (!started) { started = true; Hub.started(); }
  rolling = 0.6; Hub.sound.tone(300, 0.05, 'square', 0.08);
}
function afterRoll() {
  roll = 1 + Math.floor(Math.random() * 6); if (roll === 6) sixes++; else sixes = 0;
  const can = [0, 1, 2, 3].filter((h) => canMove(st, turn, h, roll));
  if (!can.length) { phase = 'wait'; wait = 0.8; return; }
  if (can.length === 1 || isBot()) { phase = 'wait'; wait = isBot() ? 0.5 : 0.25; pending = isBot() ? botPick(st, turn, roll) : can[0]; return; }
  phase = 'pick';
}
let pending = -1;
function choose(h) {
  if (!canMove(st, turn, h, roll)) return;
  const from = st.pos[turn][h], to = from < 0 ? 0 : from + roll, steps = [];
  if (from < 0) steps.push(0); else for (let p = from + 1; p <= to; p++) steps.push(p);
  walk = { h, steps, t: 0, from }; phase = 'walk';
}
function finishWalk() {
  const h = walk.h; st.pos[turn][h] = walk.from; const r = move(st, turn, h, roll); walk = null;
  if (r.captured) { const [o] = r.captured; Hub.sound.play('boom'); const c = cellOf(turn, r.np); P.burst(c[0] * CS + CS / 2, OY + c[1] * CS + CS / 2, COL[o], 16, 120); if (human[turn]) Hub.unlock('kick'); if (human[o] && !human[turn]) Hub.vibrate(60); }
  else Hub.sound.tone(500, 0.05, 'triangle', 0.08);
  if (r.done) { Hub.sound.play('bonus'); if (human[turn]) Hub.unlock('home1'); }
  if (finished(st, turn)) { st.over = true; const won = human[turn];
    if (mode.startsWith('h')) Hub.gameOver({ won: true, title: T('Ngựa ', 'Team ') + T(NAME[turn][0], NAME[turn][1]) + T(' về đích trước!', ' wins!') });
    else { if (won) { Hub.unlock('win'); if (mode === 'b3') Hub.unlock('win3'); } const tl = Hub.get('tally:' + mode, [0, 0, 0]); tl[won ? 0 : 1]++; tl[2] = won ? (tl[2] || 0) + 1 : 0; Hub.set('tally:' + mode, tl); if (won) Hub.set('wins', Hub.get('wins', 0) + 1); Hub.gameOver({ won, score: won ? Hub.get('wins', 0) : null, format: won ? (v) => v + T(' trận thắng', ' wins') : undefined, lines: [T('Thắng ', 'Won ') + tl[0] + ' · ' + T('thua ', 'lost ') + tl[1] + (tl[2] >= 2 ? ' · ' + T('chuỗi thắng ', 'win streak ') + tl[2] : '')], mode, title: won ? T('Bạn thắng!', 'You win!') : T('Ngựa ', 'Team ') + T(NAME[turn][0], NAME[turn][1]) + T(' thắng!', ' wins!') }); }
    return; }
  next(roll === 6 || r.captured != null);
}
function next(again) {
  if (!again || sixes >= 3) { sixes = 0; do turn = (turn + 1) % 4; while (!st.active[turn]); }
  phase = 'roll'; roll = 0; if (isBot()) wait = 0.5;
}
function update(dt) {
  tg += dt; P.update(dt); if (st.over) return;
  if (rolling > 0) { rolling -= dt; if (rolling <= 0) afterRoll(); return; }
  if (phase === 'wait') { wait -= dt; if (wait <= 0) { if (pending >= 0) { const h = pending; pending = -1; choose(h); } else next(roll === 6); } return; }
  if (phase === 'walk') { walk.t += dt; if (walk.t >= 0.13) { walk.t = 0; const p = walk.steps.shift(); st.pos[turn][walk.h] = p; Hub.sound.tone(700, 0.02, 'sine', 0.04); if (!walk.steps.length) finishWalk(); } return; }
  if (phase === 'roll' && isBot()) { wait -= dt; if (wait <= 0) doRoll(); }
}
function horse(ctx, x, y, pl, hl) {
  if (hl) { ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + Math.sin(tg * 8) * 0.3) + ')'; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 7, 7, 2.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = COL[pl]; ctx.strokeStyle = DARK[pl]; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x - 6, y + 7); ctx.lineTo(x - 5, y + 1); ctx.quadraticCurveTo(x - 7, y - 6, x - 1, y - 9); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x + 4, y - 3); ctx.lineTo(x + 1, y - 3); ctx.quadraticCurveTo(x + 4, y + 2, x + 6, y + 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 0.5, y - 6, 1.3, 0, 7); ctx.fill();
}
function movable(h) { return phase === 'pick' && human[turn] && canMove(st, turn, h, roll); }
function hpos(pl, h) { const p = st.pos[pl][h]; if (p < 0) { const [yx, yy] = YARD[pl]; return [(yx + 1.5 + (h % 2) * 3) * CS, OY + (yy + 1.5 + Math.floor(h / 2) * 3) * CS]; } if (p >= FIN) return [7.5 * CS + [-6, 6, -6, 6][h] + [-1, 0, 1, 0][pl] * 0, OY + 7.5 * CS + [-6, -6, 6, 6][h]]; const c = cellOf(pl, p); return [c[0] * CS + CS / 2, OY + c[1] * CS + CS / 2]; }
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#fdf8f2'; ctx.fillRect(0, 0, W, H);
  const who = human[turn] ? (mode.startsWith('h') ? T('Lượt ', 'Turn: ') + T(NAME[turn][0], NAME[turn][1]) : T('Lượt của bạn', 'Your turn')) : T('Lượt máy ', 'CPU: ') + T(NAME[turn][0], NAME[turn][1]);
  panel(ctx, 10, 10, W - 20, 38, 12, COL[turn]); text(ctx, who, W / 2, 35, 15, '#fff', 'center', 900);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, OY, 15 * CS, 15 * CS);
  YARD.forEach(([x, y], i) => { ctx.fillStyle = COL[i]; ctx.fillRect(x * CS, OY + y * CS, 6 * CS, 6 * CS); panel(ctx, (x + 0.7) * CS, OY + (y + 0.7) * CS, 4.6 * CS, 4.6 * CS, 10, st.active[i] ? '#fff' : '#eee'); for (let h = 0; h < 4; h++) { ctx.fillStyle = COL[i] + '55'; ctx.beginPath(); ctx.arc((x + 1.5 + (h % 2) * 3) * CS, OY + (y + 1.5 + Math.floor(h / 2) * 3) * CS, 9, 0, 7); ctx.fill(); } });
  TRACK.forEach(([x, y], i) => { const s = START.indexOf(i); ctx.fillStyle = s >= 0 ? COL[s] : '#fff'; ctx.fillRect(x * CS, OY + y * CS, CS, CS); ctx.strokeStyle = '#d8d0e8'; ctx.lineWidth = 1; ctx.strokeRect(x * CS + 0.5, OY + y * CS + 0.5, CS - 1, CS - 1); if (SAFE.has(i) && s < 0) text(ctx, '★', x * CS + CS / 2, OY + y * CS + CS / 2 + 5, 13, '#c8b8e0'); });
  HOME.forEach(([x, y, dx, dy], i) => { for (let k = 0; k < 5; k++) { ctx.fillStyle = COL[i]; ctx.globalAlpha = 0.75; ctx.fillRect((x + dx * k) * CS, OY + (y + dy * k) * CS, CS, CS); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.strokeRect((x + dx * k) * CS + 0.5, OY + (y + dy * k) * CS + 0.5, CS - 1, CS - 1); } });
  const cx = 7.5 * CS, cy = OY + 7.5 * CS; [[0, -1, 3], [1, 0, 0], [0, 1, 1], [-1, 0, 2]].forEach(() => 0);
  const tri = [[[6, 6], [9, 6], 1], [[9, 6], [9, 9], 2], [[9, 9], [6, 9], 3], [[6, 9], [6, 6], 0]];
  tri.forEach(([[ax, ay], [bx, by], i]) => { ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.moveTo(ax * CS, OY + ay * CS); ctx.lineTo(bx * CS, OY + by * CS); ctx.lineTo(cx, cy); ctx.fill(); });
  for (let pl = 0; pl < 4; pl++) if (st.active[pl]) for (let h = 0; h < 4; h++) { const [x, y] = hpos(pl, h); horse(ctx, x, y, pl, movable(h) && pl === turn); }
  P.draw(ctx);
  const by = OY + 15 * CS + 10; panel(ctx, 10, by, W - 20, 86, 16, '#fff');
  const face = rolling > 0 ? 1 + Math.floor(Math.random() * 6) : roll;
  panel(ctx, 30, by + 13, 60, 60, 12, rolling > 0 || (phase === 'roll' && human[turn]) ? COL[turn] : '#f3eefb'); ctx.fillStyle = rolling > 0 || (phase === 'roll' && human[turn]) ? '#fff' : '#352d5c';
  const pipsAt = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
  if (face) for (const [px, py] of pipsAt[face]) { ctx.beginPath(); ctx.arc(44 + px * 16, by + 27 + py * 16, 5, 0, 7); ctx.fill(); } else text(ctx, '?', 60, by + 52, 26, '#fff', 'center', 900);
  const msg = phase === 'roll' && human[turn] ? T('Chạm xúc xắc để gieo', 'Tap the die to roll') : phase === 'pick' ? T('Chọn ngựa đang sáng để đi ', 'Pick a glowing horse to move ') + roll : phase === 'wait' && roll && ![0, 1, 2, 3].some((h) => canMove(st, turn, h, roll)) ? T('Không đi được, mất lượt', 'No move – pass') : '';
  text(ctx, msg, 110, by + 40, 12, '#352d5c', 'left', 800); text(ctx, T('Ra quân khi gieo 1 hoặc 6', 'Roll 1 or 6 to enter'), 110, by + 60, 10, '#655e85', 'left', 700); text(ctx, T('Gieo 6 được gieo thêm · đá ngựa về chuồng', 'A 6 rolls again · kick rivals home'), 110, by + 74, 10, '#655e85', 'left', 700);
}
pointer(C.cv, W, H, { down(x, y) {
  if (st.over || !human[turn]) return;
  const by = OY + 15 * CS + 10;
  if (phase === 'roll' && (y > by || (x > 20 && x < 100 && y > by))) { doRoll(); return; }
  if (phase === 'pick') { let best = -1, bd = 1e9; for (let h = 0; h < 4; h++) { if (!movable(h)) continue; const [hx, hy] = hpos(turn, h), d = Math.hypot(hx - x, hy - y); if (d < bd) { bd = d; best = h; } } if (best >= 0 && bd < 40) choose(best); }
} });
keys((c) => { if ((c === 'Space' || c === 'Enter') && human[turn]) doRoll(); const n = parseInt(c.replace('Digit', ''), 10); if (n >= 1 && n <= 4 && movable(n - 1)) choose(n - 1); });
seg([['b3', 'Đấu 3 máy', 'vs 3 CPU'], ['b1', 'Đấu 1 máy', 'vs 1 CPU'], ['h2', '2 người', '2 players'], ['h4', '4 người', '4 players']], mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 60).start();
window.__t = { get st() { return st; }, get phase() { return phase; }, get turn() { return turn; }, doRoll, choose, botAll: () => { human = [false, false, false, false]; wait = 0; } };
