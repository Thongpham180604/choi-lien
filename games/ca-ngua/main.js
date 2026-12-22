// Cờ Cá Ngựa – gieo xúc xắc, ra quân bằng 1 hoặc 6, đá quân đối thủ, đưa cả 4 ngựa về đích.
import { Hub, T, canvas, pointer, keys, particles, text, panel, seg } from './kit.js';
import { TRACK, HOME, SAFE, FIN, START, cellOf, canMove, move, finished, newGame, botPick } from './logic.js';
const CS = 24, OY = 56, W = 360, H = OY + 15 * CS + 104, C = canvas(W, H), P = particles();
const COL = ['#e8536f', '#3fb47a', '#f2c14e', '#4a8fe0'], DARK = ['#a8304a', '#2a7a52', '#b88a20', '#2a5fa8'];
const NAME = [['Đỏ', 'Red'], ['Xanh lá', 'Green'], ['Vàng', 'Yellow'], ['Xanh dương', 'Blue']];
const YARD = [[0, 0], [9, 0], [9, 9], [0, 9]];
let mode = Hub.get('mode', 'b3'), st, turn, roll, rolling, phase, human, walk, tg = 0, wait = 0, started = false, sixes = 0;
// [w22] Online – mỗi người một máy (2–4 người). 2 người: Đỏ & Vàng (đối diện); 3–4 người: Đỏ, Xanh lá, Vàng(, Xanh dương) – màu trống do máy đi.
// Người tới lượt (hoặc máy điều phối = ghế người thấp nhất còn trong phòng, cho ngựa máy) tự gieo rồi gửi {t:'ev', k, e:'roll'|'pick'}; các máy khác diễn lại đúng thứ tự.
const NETOK = !!(Hub.net && Hub.net.supported);
let NET = null, ME = 0, SEATC = [0, 2], gone = new Set(), evK = 0, evQ = {}, rollV = 0, netRdy = new Set(), netK = 0, inMatch = false, netWin = [0, 0, 0, 0];
if (mode === 'net') mode = 'b3';
const seatOf = (c) => SEATC.indexOf(c); // ghế người giữ màu c (-1: máy)
const owner = (c = turn) => { if (!NET) return 0; const s = seatOf(c); return s >= 0 && !gone.has(s) ? s : runner(); };
const runner = () => { if (!NET) return 0; for (let q = 0; q < NET.n; q++) if (!gone.has(q)) return q; return ME; };
const mine = (c = turn) => !NET || owner(c) === ME;
const myColor = () => (NET ? SEATC[ME] : 0);
const cname = (c) => { if (!NET) return T(NAME[c][0], NAME[c][1]); const s = seatOf(c); return s === ME ? T('Bạn', 'You') : s >= 0 ? String(NET.names[s] || T('Người ', 'Player ') + (s + 1)).slice(0, 12) + (gone.has(s) ? ' 🤖' : '') : T('Máy ', 'CPU ') + T(NAME[c][0], NAME[c][1]); };
function reset() {
  if (NET) { const n = NET.n; SEATC = n <= 2 ? [0, 2] : [0, 1, 2, 3].slice(0, n); human = [0, 1, 2, 3].map((c) => seatOf(c) >= 0 && !gone.has(seatOf(c))); st = newGame(n <= 2 ? [true, false, true, false] : [true, true, true, true]);
    turn = SEATC[(Math.max(1, netK) - 1) % SEATC.length]; roll = 0; rolling = 0; phase = 'roll'; walk = null; wait = 0.5; sixes = 0; P.clear(); evK = 0; evQ = {}; rollV = 0; return; }
  const act = mode === 'b1' || mode === 'h2' ? [true, false, true, false] : [true, true, true, true];
  human = mode === 'h2' ? [true, false, true, false] : mode === 'h4' ? [true, true, true, true] : [true, false, false, false];
  st = newGame(act); turn = 0; roll = 0; rolling = 0; phase = 'roll'; walk = null; wait = 0; sixes = 0; P.clear();
}
const isBot = () => !human[turn];
function doRoll(v) {
  if (phase !== 'roll' || rolling > 0 || st.over || (NET && !inMatch)) return;
  if (!started) { started = true; Hub.started(); }
  if (NET) { if (v == null) { if (!mine()) return; v = 1 + Math.floor(Math.random() * 6); NET.send({ t: 'ev', k: evK, e: 'roll', v }); } evK++; rollV = v; }
  rolling = 0.6; Hub.sound.tone(300, 0.05, 'square', 0.08);
}
function afterRoll() {
  roll = rollV || 1 + Math.floor(Math.random() * 6); rollV = 0; if (roll === 6) sixes++; else sixes = 0;
  const can = [0, 1, 2, 3].filter((h) => canMove(st, turn, h, roll));
  if (!can.length) { phase = 'wait'; wait = 0.8; return; }
  if (NET && !mine()) { phase = 'rwait'; return; }
  if (can.length === 1 || isBot()) { phase = 'wait'; wait = isBot() ? 0.5 : 0.25; pending = isBot() ? botPick(st, turn, roll) : can[0]; return; }
  phase = 'pick';
}
let pending = -1;
function choose(h, fromNet) {
  if (!canMove(st, turn, h, roll)) return;
  if (NET) { if (!fromNet) { if (!mine()) return; NET.send({ t: 'ev', k: evK, e: 'pick', h }); } evK++; }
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
    if (NET) return netFinish();
    if (mode.startsWith('h')) Hub.gameOver({ won: true, title: T('Ngựa ', 'Team ') + T(NAME[turn][0], NAME[turn][1]) + T(' về đích trước!', ' wins!') });
    else { if (won) { Hub.unlock('win'); if (mode === 'b3') Hub.unlock('win3'); } const tl = Hub.get('tally:' + mode, [0, 0, 0]); tl[won ? 0 : 1]++; tl[2] = won ? (tl[2] || 0) + 1 : 0; Hub.set('tally:' + mode, tl); if (won) Hub.set('wins', Hub.get('wins', 0) + 1); Hub.gameOver({ won, score: won ? Hub.get('wins', 0) : null, format: won ? (v) => v + T(' trận thắng', ' wins') : undefined, lines: [T('Thắng ', 'Won ') + tl[0] + ' · ' + T('thua ', 'lost ') + tl[1] + (tl[2] >= 2 ? ' · ' + T('chuỗi thắng ', 'win streak ') + tl[2] : '')], mode, title: won ? T('Bạn thắng!', 'You win!') : T('Ngựa ', 'Team ') + T(NAME[turn][0], NAME[turn][1]) + T(' thắng!', ' wins!') }); }
    return; }
  next(roll === 6 || r.captured != null);
}
function next(again) {
  if (!again || sixes >= 3) { sixes = 0; do turn = (turn + 1) % 4; while (!st.active[turn]); }
  phase = 'roll'; roll = 0; if (isBot()) wait = 0.5;
  if (NET && mine() && seatOf(turn) === ME) Hub.sound.tone(880, 0.07, 'sine', 0.07);
}
function update(dt) {
  tg += dt; P.update(dt); if (st.over) return;
  if (NET) { if (!inMatch) return; const e = evQ[evK];
    if (e && e.e === 'roll' && phase === 'roll' && rolling <= 0) { delete evQ[evK]; doRoll(e.v); }
    else if (e && e.e === 'pick' && (phase === 'rwait' || phase === 'pick')) { delete evQ[evK]; choose(e.h, true); }
    else if (phase === 'rwait' && mine()) { phase = 'wait'; wait = 0.3; pending = botPick(st, turn, roll); } }
  if (rolling > 0) { rolling -= dt; if (rolling <= 0) afterRoll(); return; }
  if (phase === 'wait') { wait -= dt; if (wait <= 0) { if (pending >= 0) { const h = pending; pending = -1; choose(h); } else next(roll === 6); } return; }
  if (phase === 'walk') { walk.t += dt; if (walk.t >= 0.13) { walk.t = 0; const p = walk.steps.shift(); st.pos[turn][walk.h] = p; Hub.sound.tone(700, 0.02, 'sine', 0.04); if (!walk.steps.length) finishWalk(); } return; }
  if (phase === 'roll' && isBot() && mine()) { wait -= dt; if (wait <= 0) doRoll(); }
}
function horse(ctx, x, y, pl, hl) {
  if (hl) { ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + Math.sin(tg * 8) * 0.3) + ')'; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 7, 7, 2.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = COL[pl]; ctx.strokeStyle = DARK[pl]; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x - 6, y + 7); ctx.lineTo(x - 5, y + 1); ctx.quadraticCurveTo(x - 7, y - 6, x - 1, y - 9); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x + 4, y - 3); ctx.lineTo(x + 1, y - 3); ctx.quadraticCurveTo(x + 4, y + 2, x + 6, y + 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 0.5, y - 6, 1.3, 0, 7); ctx.fill();
}
function movable(h) { return phase === 'pick' && human[turn] && mine() && canMove(st, turn, h, roll); }
function hpos(pl, h) { const p = st.pos[pl][h]; if (p < 0) { const [yx, yy] = YARD[pl]; return [(yx + 1.5 + (h % 2) * 3) * CS, OY + (yy + 1.5 + Math.floor(h / 2) * 3) * CS]; } if (p >= FIN) return [7.5 * CS + [-6, 6, -6, 6][h] + [-1, 0, 1, 0][pl] * 0, OY + 7.5 * CS + [-6, -6, 6, 6][h]]; const c = cellOf(pl, p); return [c[0] * CS + CS / 2, OY + c[1] * CS + CS / 2]; }
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#fdf8f2'; ctx.fillRect(0, 0, W, H);
  const who = NET ? (!inMatch ? '🌐 ' + T('Phòng ', 'Room ') + NET.code : seatOf(turn) === ME ? T('Lượt của bạn', 'Your turn') + ' (' + T(NAME[turn][0], NAME[turn][1]) + ')' : T('Lượt: ', 'Turn: ') + cname(turn) + ' (' + T(NAME[turn][0], NAME[turn][1]) + ')') : human[turn] ? (mode.startsWith('h') ? T('Lượt ', 'Turn: ') + T(NAME[turn][0], NAME[turn][1]) : T('Lượt của bạn', 'Your turn')) : T('Lượt máy ', 'CPU: ') + T(NAME[turn][0], NAME[turn][1]);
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
  panel(ctx, 30, by + 13, 60, 60, 12, rolling > 0 || (phase === 'roll' && human[turn] && mine()) ? COL[turn] : '#f3eefb'); ctx.fillStyle = rolling > 0 || (phase === 'roll' && human[turn] && mine()) ? '#fff' : '#352d5c';
  const pipsAt = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
  if (face) for (const [px, py] of pipsAt[face]) { ctx.beginPath(); ctx.arc(44 + px * 16, by + 27 + py * 16, 5, 0, 7); ctx.fill(); } else text(ctx, '?', 60, by + 52, 26, '#fff', 'center', 900);
  const msg = NET && !mine() && (phase === 'roll' || phase === 'rwait') ? T('Đang chờ ', 'Waiting for ') + cname(turn) + '…' : phase === 'roll' && human[turn] ? T('Chạm xúc xắc để gieo', 'Tap the die to roll') : phase === 'pick' ? T('Chọn ngựa đang sáng để đi ', 'Pick a glowing horse to move ') + roll : phase === 'wait' && roll && ![0, 1, 2, 3].some((h) => canMove(st, turn, h, roll)) ? T('Không đi được, mất lượt', 'No move – pass') : '';
  text(ctx, msg, 110, by + 40, 12, '#352d5c', 'left', 800); text(ctx, NET ? T('Bạn là ngựa ', 'You are ') + T(NAME[myColor()][0], NAME[myColor()][1]) + ' · ' + T('ra quân: 1 hoặc 6', 'enter on 1 or 6') : T('Ra quân khi gieo 1 hoặc 6', 'Roll 1 or 6 to enter'), 110, by + 60, 10, NET ? COL[myColor()] : '#655e85', 'left', NET ? 900 : 700); text(ctx, T('Gieo 6 được gieo thêm · đá ngựa về chuồng', 'A 6 rolls again · kick rivals home'), 110, by + 74, 10, '#655e85', 'left', 700);
  if (NET && !inMatch) netCard(ctx);
}
pointer(C.cv, W, H, { down(x, y) {
  if (NET && !inMatch) { netTap(x, y); return; }
  if (st.over || !human[turn] || !mine()) return;
  const by = OY + 15 * CS + 10;
  if (phase === 'roll' && (y > by || (x > 20 && x < 100 && y > by))) { doRoll(); return; }
  if (phase === 'pick') { let best = -1, bd = 1e9; for (let h = 0; h < 4; h++) { if (!movable(h)) continue; const [hx, hy] = hpos(turn, h), d = Math.hypot(hx - x, hy - y); if (d < bd) { bd = d; best = h; } } if (best >= 0 && bd < 40) choose(best); }
} });
keys((c) => { if (NET && !inMatch) { if (c === 'Space' || c === 'Enter') netReady(); return; } if ((c === 'Space' || c === 'Enter') && human[turn] && mine()) doRoll(); const n = parseInt(c.replace('Digit', ''), 10); if (n >= 1 && n <= 4 && movable(n - 1)) choose(n - 1); });
const MODES = [['b3', 'Đấu 3 máy', 'vs 3 CPU'], ['b1', 'Đấu 1 máy', 'vs 1 CPU'], ['h2', '2 người', '2 players'], ['h4', '4 người', '4 players']]; if (NETOK) MODES.push(['net', '🌐 Online', '🌐 Online']);
const drawSeg = seg(MODES, mode, (m) => { if (m === 'net') { drawSeg(NET ? 'net' : mode); return goNet(); } if (NET) leaveNet(); mode = m; Hub.set('mode', m); reset(); }) || (() => {});
Hub.on('restart', () => { if (NET) { if (inMatch && !st.over) { Hub.toast(T('Đang chơi online – chờ hết ván nhé', 'Online match in progress – finish it first'), 1600); return; } inMatch = false; st.over = false; if (!NET.n || [...Array(NET.n).keys()].every((q) => q === ME || gone.has(q))) { leaveNet(); mode = 'b3'; drawSeg(mode); reset(); } return; } reset(); });
// ———— [w22] Online ————
function goNet() { if (!NETOK) return; Hub.net.lobby({ min: 2, max: 4, title: T('Cờ Cá Ngựa', 'Horse Race Ludo'), mode: 'net' }).then((r) => { if (r) enterNet(r); }, () => {}); }
function enterNet(r) { if (!r || NET === r) return; if (NET) leaveNet(); NET = r; ME = r.me; gone.clear(); netRdy.clear(); netK = 0; inMatch = false; netWin = [0, 0, 0, 0]; mode = 'net'; drawSeg('net');
  r.on('msg', onMsg); r.on('leave', onLeave); r.on('back', onBack); r.on('close', onClose); reset(); Hub.toast('🌐 ' + T('Đã vào phòng ', 'Joined room ') + r.code, 1600); }
function leaveNet() { const r = NET; if (!r) return; NET = null; ME = 0; inMatch = false; for (const [k, f] of [['msg', onMsg], ['leave', onLeave], ['back', onBack], ['close', onClose]]) try { r.off(k, f); } catch (e) { /* */ } try { r.close(); } catch (e) { /* */ } if (mode === 'net') mode = 'b3'; }
function netReady() { if (!NET || inMatch || netRdy.has(ME)) return; netRdy.add(ME); NET.send({ t: 'again' }); Hub.sound.play('click'); hostTry(); }
function hostTry() { if (!NET || inMatch || runner() !== ME) return; for (let q = 0; q < NET.n; q++) if (!gone.has(q) && !netRdy.has(q)) return; const k = netK + 1; NET.send({ t: 'start', k }); startMatch(k); }
function startMatch(k) { netK = k; netRdy.clear(); inMatch = true; reset(); if (!started) { started = true; Hub.started(); } Hub.sound.play('bonus'); }
function onMsg(d, from) { if (!NET || !d) return;
  if (d.t === 'again') { netRdy.add(from); hostTry(); }
  else if (d.t === 'start') { if (d.k > netK || !inMatch) startMatch(d.k); }
  else if (d.t === 'ev') { if (inMatch && d.k >= evK) evQ[d.k] = d; }
  else if (d.t === 'sync') { if (!inMatch || d.k !== netK || d.evK < evK) return; st = d.st; turn = d.turn; sixes = d.sixes; roll = d.roll; evK = d.evK; for (const q of Object.keys(evQ)) if (+q < evK) delete evQ[q]; walk = null; rolling = 0; pending = -1; phase = d.phase === 'roll' ? 'roll' : 'rwait'; wait = 0.5; } }
function onLeave(seat) { if (!NET || gone.has(seat)) return; gone.add(seat); netRdy.delete(seat); human = [0, 1, 2, 3].map((c) => seatOf(c) >= 0 && !gone.has(seatOf(c))); Hub.toast('🤖 ' + T('Máy đi thay ', 'The CPU plays for ') + (NET.names[seat] || '?'), 2200); hostTry(); }
function onBack() { if (NET && inMatch && runner() === ME && !walk && rolling <= 0) NET.send({ t: 'sync', k: netK, st, turn, sixes, roll, evK, phase: phase === 'pick' || phase === 'rwait' ? 'pick' : 'roll' }); }
function onClose() { if (!NET) return; for (let q = 0; q < NET.n; q++) if (q !== ME) gone.add(q); human = [0, 1, 2, 3].map((c) => seatOf(c) >= 0 && !gone.has(seatOf(c))); Hub.toast(T('Mất kết nối phòng – máy đi thay mọi người', 'Room connection lost – CPUs take over'), 2200); }
function netTap() { if (st.over) return; netReady(); }
function netFinish() { inMatch = false; const s = seatOf(turn), won = s === ME; if (s >= 0) netWin[s]++; let tot = Hub.get('netWins', 0); if (won) { tot++; Hub.set('netWins', tot); Hub.unlock('win'); }
  const lines = [T('Phòng ', 'Room ') + NET.code + ' · ' + T('ván ', 'game ') + netK].concat(SEATC.map((c, q) => T(NAME[c][0], NAME[c][1]) + ': ' + cname(c) + ' – ' + netWin[q] + T(' thắng', ' wins')));
  Hub.gameOver({ won, mode: 'net', score: won ? tot : undefined, format: (v) => v + T(' trận thắng online', ' online wins'), title: won ? T('Bạn thắng!', 'You win!') : cname(turn) + T(' thắng!', ' wins!'), lines }); }
function netCard(ctx) { const a = 0.94, cw = W - 40, ch = 70 + SEATC.length * 34 + 64, x = 20, y = OY + 7.5 * CS - ch / 2; ctx.fillStyle = 'rgba(30,24,60,.35)'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = a; panel(ctx, x, y, cw, ch, 18, '#fffdf9'); ctx.globalAlpha = 1;
  text(ctx, '🌐 ' + T('Phòng ', 'Room ') + NET.code, W / 2, y + 32, 18, '#352d5c', 'center', 900); text(ctx, netK ? T('Ván tiếp theo: ', 'Next game: ') + (netK + 1) : T('Màu trống do máy đi', 'Empty colours are CPUs'), W / 2, y + 52, 11, '#8a83a8', 'center', 700);
  SEATC.forEach((c, q) => { const yy = y + 70 + q * 34, gq = gone.has(q); panel(ctx, x + 14, yy, cw - 28, 28, 10, q === ME ? '#efeaff' : '#f6f3fb'); ctx.fillStyle = COL[c]; ctx.beginPath(); ctx.arc(x + 32, yy + 14, 8, 0, 7); ctx.fill();
    text(ctx, cname(c), x + 48, yy + 19, 13, '#352d5c', 'left', 800); text(ctx, gq ? T('Máy', 'CPU') : netRdy.has(q) ? '✓ ' + T('Sẵn sàng', 'Ready') : T('Đang chờ…', 'Waiting…'), x + cw - 24, yy + 19, 11, netRdy.has(q) ? '#2f9e6a' : '#8a83a8', 'right', 800); });
  const r = netRdy.has(ME), bw = 200, bx = W / 2 - bw / 2, byy = y + ch - 50; panel(ctx, bx, byy, bw, 38, 19, r ? '#b9b3cf' : '#e8536f'); text(ctx, r ? T('Đang chờ mọi người…', 'Waiting for everyone…') : '✋ ' + (Hub.isTouch ? T('Chạm để sẵn sàng', 'Tap when ready') : T('Nhấn để sẵn sàng', 'Click when ready')), W / 2, byy + 24, 14, '#fff', 'center', 900); }
if (NETOK) { Hub.on('netjoin', enterNet); if (Hub.net.room) setTimeout(() => enterNet(Hub.net.room), 0); }
reset(); Hub.loop(update, render, 60).start();
window.__t = { get st() { return st; }, get phase() { return phase; }, get turn() { return turn; }, get net() { return NET; }, get me() { return ME; }, get inMatch() { return inMatch; }, get netK() { return netK; }, get netWin() { return netWin; }, get evK() { return evK; }, mine: () => mine(), get roll() { return roll; }, get rolling() { return rolling; }, botPick: () => botPick(st, turn, roll), canMove: (h) => canMove(st, turn, h, roll), doRoll, choose, botAll: () => { human = [false, false, false, false]; wait = 0; } };
