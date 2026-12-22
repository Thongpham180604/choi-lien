// Bóng Bàn – đấu với máy (3 mức) hoặc 2 người trên cùng một máy.
import { W, H, PW, PH, BR, PY, WIN, AI, TOUR, tourAI, bounce, predictX, gameWon, aiAim } from './logic.js';
import { createOnline, Interp, num, q } from './net2p.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const cv = $('cv'), area = $('area');
const view = Hub.fitCanvas(cv, W, H);
let mode = Hub.get('mode', 'normal');
// [w21] Giải đấu 5 đối thủ (trận tới 7 điểm), máy Khó/Pro biết đánh góc xa vợt người chơi, bóng tối đa nhanh hơn
let tour = Math.min(TOUR.length - 1, +Hub.get('tour', 0) || 0);
const curAI = () => (mode === 'tour' ? tourAI(tour) : AI[mode] || AI.normal);
const winPts = () => (mode === 'tour' ? 7 : WIN);
let pads, ball, score, state, serveT, server, rally, maxRally, trail, parts, flash, tg = 0, aiT = 0, aiX = W / 2, started = false;
const keys = {}, touches = new Map();
let mouseX = null;

function reset() {
  pads = [{ x: W / 2, vx: 0 }, { x: W / 2, vx: 0 }];
  score = [0, 0]; state = 'ready'; server = 0; rally = 0; maxRally = 0; trail = []; parts = []; flash = 0; started = false;
  newBall();
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  Hub.music.stop();
}
function newBall() { ball = { x: W / 2, y: H / 2, vx: 0, vy: 0 }; serveT = 0.9; rally = 0; }
function serve() {
  const dir = server === 0 ? 1 : -1; // bóng bay về phía người vừa thua điểm / người giao
  const a = (Math.random() - 0.5) * 0.8;
  ball.vx = Math.sin(a) * 290; ball.vy = Math.cos(a) * 290 * dir;
}
function begin() { if (state !== 'ready' || mode === 'net') return; state = 'play'; if (!started) { started = true; Hub.started(); } }

// ---------- Cập nhật ----------
function update(dt) {
  tg += dt; flash = Math.max(0, flash - dt);
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } parts = parts.filter((p) => p.life > 0);
  // điều khiển vợt
  if (mode === 'net') return netUpdate(dt);
  const two = mode === 'duo';
  movePad(0, dt, two ? ['ArrowLeft'] : ['ArrowLeft', 'KeyA'], two ? ['ArrowRight'] : ['ArrowRight', 'KeyD'], 0);
  if (two) movePad(1, dt, ['KeyA'], ['KeyD'], 1); else aiMove(dt);
  if (state !== 'play') return;
  if (serveT > 0) { serveT -= dt; if (serveT <= 0) serve(); return; }
  trail.push({ x: ball.x, y: ball.y }); if (trail.length > 10) trail.shift();
  const steps = Math.ceil(Math.hypot(ball.vx, ball.vy) * dt / 6);
  for (let s = 0; s < steps; s++) {
    ball.x += ball.vx * dt / steps; ball.y += ball.vy * dt / steps;
    if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx); wallHit(); }
    if (ball.x > W - BR) { ball.x = W - BR; ball.vx = -Math.abs(ball.vx); wallHit(); }
    for (const side of [0, 1]) {
      const py = PY[side], toward = side === 0 ? ball.vy > 0 : ball.vy < 0;
      if (!toward) continue;
      const edge = side === 0 ? py - PH / 2 - BR : py + PH / 2 + BR;
      const crossed = side === 0 ? ball.y >= edge && ball.y <= py + PH : ball.y <= edge && ball.y >= py - PH;
      if (crossed && Math.abs(ball.x - pads[side].x) <= PW / 2 + BR) {
        const A = mode === 'duo' ? AI.normal : curAI(), v = bounce(ball, pads[side].x, pads[side].vx, side, A.up, A.max); ball.vx = v.vx; ball.vy = v.vy; ball.y = edge; hitFx[side] = 1;
        rally++; maxRally = Math.max(maxRally, rally);
        Hub.sound.tone(side === 0 ? 520 : 440, 0.05, 'square', 0.06); Hub.vibrate(8);
        burst(ball.x, ball.y, side === 0 ? '#f2c14e' : '#7cc4f0', 6);
        if (rally === 20) Hub.unlock('rally20');
      }
    }
    if (ball.y > H + 20) return point(1);
    if (ball.y < -20) return point(0);
  }
}
function wallHit() { Hub.sound.tone(330, 0.03, 'triangle', 0.04); }
function movePad(i, dt, L, R, side) {
  const p = pads[i], old = p.x;
  let dir = (R.some((k) => keys[k]) ? 1 : 0) - (L.some((k) => keys[k]) ? 1 : 0);
  try { const gps = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; const g = gps[i]; if (g) { const ax = g.axes[0] || 0; if (Math.abs(ax) > 0.2) dir = ax; if (g.buttons[14] && g.buttons[14].pressed) dir = -1; if (g.buttons[15] && g.buttons[15].pressed) dir = 1; if (g.buttons[0] && g.buttons[0].pressed) begin(); } } catch (e) { /* */ }
  let target = null;
  for (const t of touches.values()) if ((t.side === side)) target = t.x;
  if (target === null && i === 0 && mouseX !== null) target = mouseX;
  if (dir) { p.x += dir * 470 * dt; mouseX = null; if (state === 'ready') begin(); }
  else if (target !== null) p.x += (target - p.x) * Math.min(1, dt * 22);
  p.x = Math.max(PW / 2, Math.min(W - PW / 2, p.x));
  p.vx = (p.x - old) / dt;
}
function aiMove(dt) {
  const A = curAI(), p = pads[1], old = p.x;
  aiT -= dt;
  if (aiT <= 0) {
    aiT = A.react;
    if (ball.vy < 0 && state === 'play') aiX = aiAim(ball.x, ball.y, ball.vx, ball.vy, pads[0].x, A.aim || 0, Math.random, A.err) + (Math.random() - 0.5) * 2 * A.err;
    else aiX = W / 2 + (ball.x - W / 2) * 0.3;
  }
  const d = aiX - p.x, step = A.speed * dt;
  p.x += Math.abs(d) < step ? d : Math.sign(d) * step;
  p.x = Math.max(PW / 2, Math.min(W - PW / 2, p.x)); p.vx = (p.x - old) / dt;
}
function point(who) {
  score[who]++; server = who === 0 ? 1 : 0; flash = 0.25;
  burst(ball.x, who === 0 ? 10 : H - 10, '#fff', 14);
  Hub.sound.play(mode === 'duo' || who === 0 ? 'eat' : 'error'); Hub.vibrate(20);
  trail = [];
  if (gameWon(score[0], score[1], winPts()) || gameWon(score[1], score[0], winPts())) return end();
  newBall();
}
function end() {
  state = 'over'; Hub.music.stop();
  const [a, b] = score;
  if (mode === 'duo') {
    Hub.unlock('duo');
    Hub.gameOver({ won: true, title: (a > b ? T('Người chơi dưới thắng!', 'Bottom player wins!') : T('Người chơi trên thắng!', 'Top player wins!')), lines: [a + ' – ' + b + ' · ' + T('Loạt đánh dài nhất', 'Longest rally') + ' ' + maxRally], delay: 600 });
    return;
  }
  const won = a > b, pts = won ? 1000 + (a - b) * 100 + maxRally * 5 : a * 50;
  if (mode === 'tour') {
    const o = TOUR[tour], last = tour >= TOUR.length - 1;
    if (won) Hub.sound.play('win');
    if (won && !last) { tour++; Hub.set('tour', tour); }
    if (won && last) Hub.unlock('champ');
    Hub.gameOver({ score: won ? (tour + (last ? 1 : 0)) : tour, mode: 'tour', won,
      title: won ? (last ? T('🏆 Vô địch giải đấu!', '🏆 Tournament champion!') : T('Thắng ', 'Beat ') + T(o.vi, o.en) + '!') : T(o.vi, o.en) + T(' thắng rồi', ' wins'),
      lines: [a + ' – ' + b + ' · ' + T('Đối thủ', 'Opponent') + ' ' + (TOUR.indexOf(o) + 1) + '/' + TOUR.length, won && !last ? T('Tiếp theo: ', 'Next: ') + T(TOUR[tour].vi, TOUR[tour].en) : ''].filter(Boolean),
      next: won && !last ? () => reset() : undefined, nextLabel: won && !last ? T('Đối thủ tiếp', 'Next opponent') : undefined, delay: 600 });
    if (won && last) { tour = 0; Hub.set('tour', 0); }
    return;
  }
  if (won) { Hub.unlock('win1'); if (mode === 'hard') Hub.unlock('hard'); if (b === 0) Hub.unlock('shutout'); Hub.sound.play('win'); }
  Hub.gameOver({ score: pts, mode, won, title: won ? T('Bạn thắng!', 'You win!') : T('Máy thắng rồi!', 'The computer wins!'), lines: [a + ' – ' + b + ' · ' + T('Loạt đánh dài nhất', 'Longest rally') + ' ' + maxRally], delay: 600 });
}
function burst(x, y, c, n) { if (Hub.reducedMotion) n = Math.min(n, 3); for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = 60 + Math.random() * 140; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4 + Math.random() * 0.3, c }); } }

// ---------- [w25] Online: mỗi người một máy ----------
// Mỗi máy tự chạy bóng (nảy tường giống hệt nhau). Bên nào đỡ/để lọt bóng ở phía mình thì bên đó quyết định rồi báo cho bên kia
// ('b' = trạng thái bóng sau cú đánh, 'ms' = lọt bóng) → đỡ bóng không bao giờ bị trễ mạng. Chủ phòng (vợt dưới) giữ điểm, giao bóng.
// Khách (vợt trên trong mô phỏng) thấy bàn xoay 180° nên vợt của mình luôn ở dưới, điều khiển y như chơi một người.
let prevMode = mode === 'net' ? 'normal' : mode, padSendT = 0, holdT = 0, ballDead = false, frozenWas = false;
const ballOff = { x: 0, y: 0 }, oppPad = new Interp();
const NET = createOnline({
  title: T('Bóng Bàn', 'Table Tennis'), kind: 'rt', colors: ['#f2c14e', '#7cc4f0'], hud: { pos: 'top', off: 4 },
  hint: T('Vợt của bạn luôn ở phía dưới. Tới 11 điểm, hơn 2 điểm là thắng.', 'Your paddle is always at the bottom. First to 11, win by 2.'),
  onEnter: () => { if (mode !== 'net') prevMode = mode; mode = 'net'; reset(); state = 'idle'; labels(); },
  onStart: () => {
    mode = 'net'; reset(); state = 'play'; started = true; Hub.started(); oppPad.clear(); ballDead = false; holdT = 0; ballOff.x = ballOff.y = 0;
    server = 0; serveT = NET.host ? 1.6 : 99; Hub.sound.play('click');
  },
  onMsg: netMsg,
  onOppGone: () => { state = 'over'; },
  onEnd: () => { state = 'over'; },
  onExit: () => { mode = prevMode; reset(); },
  onBack: () => { if (NET.host && NET.playing) { NET.send({ t: 'sc', s: score, sv: server }); if (serveT <= 0 && !ballDead) sendBall('re'); } }
});
function sendBall(ev) { NET.send({ t: 'b', ev, x: q(ball.x, 2), y: q(ball.y, 2), vx: q(ball.vx, 2), vy: q(ball.vy, 2), at: q(NET.hostNow(), 1), r: rally }); }
// đưa bóng đi tiếp dt giây chỉ tính nảy tường (dùng khi nhận trạng thái bóng trễ vài chục ms)
function flyBall(b, dt) { const n = Math.ceil(Math.hypot(b.vx, b.vy) * dt / 6) || 1; for (let i = 0; i < n; i++) { b.x += b.vx * dt / n; b.y += b.vy * dt / n; if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); } if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx); } } }
function netMsg(d) {
  if (mode !== 'net') return;
  if (d.t === 'p') { oppPad.push(+d.at || 0, { x: num(d.x, PW / 2, W - PW / 2, W / 2), v: num(d.v, -5000, 5000) }); return; }
  if (!NET.playing) return;
  if (d.t === 'b') {
    const old = { x: ball.x + ballOff.x, y: ball.y + ballOff.y }, nb = { x: num(d.x, 0, W, W / 2), y: num(d.y, -60, H + 60, H / 2), vx: num(d.vx, -2000, 2000), vy: num(d.vy, -2000, 2000) };
    flyBall(nb, Math.max(0, Math.min(0.25, (NET.hostNow() - (+d.at || 0)) / 1000)));
    ball = nb; serveT = 0; ballDead = false; holdT = 0; rally = d.r | 0; maxRally = Math.max(maxRally, rally);
    if (d.ev === 'h') { ballOff.x = old.x - ball.x; ballOff.y = old.y - ball.y; if (Math.hypot(ballOff.x, ballOff.y) > 140) ballOff.x = ballOff.y = 0; const sd = 1 - NET.me; hitFx[sd] = 1; Hub.sound.tone(440, 0.05, 'square', 0.06); burst(ball.x, PY[sd], sd ? '#7cc4f0' : '#f2c14e', 6); }
    else { ballOff.x = ballOff.y = 0; trail = []; }
  } else if (d.t === 'ms') { if (NET.host && serveT <= 0 && state === 'play') netPoint(0); }
  else if (d.t === 'sc') { if (NET.host) return; const s0 = Array.isArray(d.s) ? d.s : [0, 0], who = d.w; const changed = s0[0] !== score[0] || s0[1] !== score[1]; score = [s0[0] | 0, s0[1] | 0]; server = d.sv | 0; if (changed && who != null) pointFx(who); newBall(); serveT = 99; ballDead = false; ballOff.x = ballOff.y = 0; }
}
function pointFx(who) { flash = 0.25; burst(ball.x, Math.max(10, Math.min(H - 10, ball.y)), '#fff', 14); Hub.sound.play(who === NET.me ? 'eat' : 'error'); Hub.vibrate(20); trail = []; }
function netPoint(who) { // chỉ chủ phòng
  score[who]++; server = who === 0 ? 1 : 0; ballDead = true; pointFx(who);
  NET.send({ t: 'sc', s: score, w: who, sv: server });
  const a = score[0], b = score[1];
  if (gameWon(a, b) || gameWon(b, a)) { state = 'over'; NET.finish({ win: a > b ? 0 : 1, lines: [a + ' – ' + b + ' · ' + T('Loạt đánh dài nhất ', 'Longest rally ') + maxRally] }); return; }
  newBall(); ballDead = false;
}
function movePadNet(dt) {
  const me = NET.me, p = pads[me], old = p.x;
  let dir = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
  try { const g = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean)[0] : null; if (g) { const ax = g.axes[0] || 0; if (Math.abs(ax) > 0.2) dir = ax; if (g.buttons[14] && g.buttons[14].pressed) dir = -1; if (g.buttons[15] && g.buttons[15].pressed) dir = 1; } } catch (e) { /* */ }
  let target = null; for (const t of touches.values()) target = t.x; if (target === null && mouseX !== null) target = mouseX;
  if (me === 1) { dir = -dir; if (target !== null) target = W - target; }
  if (dir) { p.x += dir * 470 * dt; mouseX = null; } else if (target !== null) p.x += (target - p.x) * Math.min(1, dt * 22);
  p.x = Math.max(PW / 2, Math.min(W - PW / 2, p.x)); p.vx = (p.x - old) / dt;
}
function netUpdate(dt) {
  const me = NET.me, op = 1 - me;
  movePadNet(dt);
  padSendT -= dt; if (padSendT <= 0 && NET.active) { padSendT = 1 / 30; NET.send({ t: 'p', x: q(pads[me].x, 1), v: Math.round(pads[me].vx), at: q(NET.hostNow(), 1) }); }
  const o = oppPad.at(NET.renderT()); if (o) { const ox = o.a.x + (o.b.x - o.a.x) * Math.min(1, o.f); pads[op].vx = (ox - pads[op].x) / dt; pads[op].x = ox; }
  const k = Math.exp(-dt * 14); ballOff.x *= k; ballOff.y *= k;
  if (state !== 'play') return;
  const fz = NET.frozen; if (fz) { frozenWas = true; return; }
  if (frozenWas) { frozenWas = false; if (NET.host && serveT <= 0 && !ballDead) sendBall('re'); }
  if (ballDead) return;
  if (serveT > 0) { if (NET.host) { serveT -= dt; if (serveT <= 0) { serve(); sendBall('sv'); trail = []; } } return; }
  trail.push({ x: ball.x, y: ball.y }); if (trail.length > 10) trail.shift();
  const steps = Math.ceil(Math.hypot(ball.vx, ball.vy) * dt / 6) || 1;
  for (let s = 0; s < steps; s++) {
    const toOpp = me === 0 ? ball.vy < 0 : ball.vy > 0, oEdge = op === 0 ? PY[0] - PH / 2 - BR : PY[1] + PH / 2 + BR;
    // bóng tới vợt đối thủ: giữ ở mép vợt chờ tin của đối thủ (tối đa ~0,45 s) – tránh bóng bay xuyên rồi giật lại
    if (toOpp && (op === 0 ? ball.y >= oEdge : ball.y <= oEdge) && holdT < 0.45) { holdT += dt / steps; ball.y = oEdge; ball.x += ball.vx * dt / steps; if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx); } if (ball.x > W - BR) { ball.x = W - BR; ball.vx = -Math.abs(ball.vx); } continue; }
    ball.x += ball.vx * dt / steps; ball.y += ball.vy * dt / steps;
    if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx); wallHit(); }
    if (ball.x > W - BR) { ball.x = W - BR; ball.vx = -Math.abs(ball.vx); wallHit(); }
    const py = PY[me], toward = me === 0 ? ball.vy > 0 : ball.vy < 0;
    if (toward) {
      const edge = me === 0 ? py - PH / 2 - BR : py + PH / 2 + BR;
      const crossed = me === 0 ? ball.y >= edge && ball.y <= py + PH : ball.y <= edge && ball.y >= py - PH;
      if (crossed && Math.abs(ball.x - pads[me].x) <= PW / 2 + BR) {
        const v = bounce(ball, pads[me].x, pads[me].vx, me, AI.normal.up, AI.normal.max); ball.vx = v.vx; ball.vy = v.vy; ball.y = edge; hitFx[me] = 1; holdT = 0;
        rally++; maxRally = Math.max(maxRally, rally); sendBall('h'); ballOff.x = ballOff.y = 0;
        Hub.sound.tone(520, 0.05, 'square', 0.06); Hub.vibrate(8); burst(ball.x, ball.y, me ? '#7cc4f0' : '#f2c14e', 6);
      }
    }
    if (me === 0 ? ball.y > H + 20 : ball.y < -20) { ballDead = true; if (NET.host) netPoint(1); else NET.send({ t: 'ms' }); return; }
    if (op === 0 ? ball.y > H + 20 : ball.y < -20) { ballDead = true; return; } // đối thủ để lọt: chờ điểm từ chủ phòng / tin 'ms'
  }
}

// ---------- Vẽ ----------
let TB = null; const hitFx = [0, 0];
function render() {
  hitFx[0] = Math.max(0, hitFx[0] - 0.06); hitFx[1] = Math.max(0, hitFx[1] - 0.06);
  const ctx = view.ctx;
  if (!TB || TB.c !== ctx) { const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, H * 0.7); g.addColorStop(0, '#3f9a7e'); g.addColorStop(1, '#2a6453'); TB = { g, c: ctx }; }
  ctx.fillStyle = '#1f3d36'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = TB.g; ctx.beginPath(); ctx.roundRect(4, 4, W - 8, H - 8, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3; ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.beginPath(); ctx.moveTo(W / 2, 10); ctx.lineTo(W / 2, H - 10); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1.5; ctx.stroke();
  // lưới: bóng đổ + mắt lưới + cọc hai đầu
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(4, H / 2 + 2, W - 8, 6);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 8; x < W - 6; x += 6) { ctx.moveTo(x, H / 2 - 3); ctx.lineTo(x, H / 2 + 3); } ctx.stroke();
  ctx.fillStyle = '#f4f4f4'; ctx.fillRect(4, H / 2 - 3, W - 8, 2); ctx.fillStyle = '#2b2b3a'; ctx.fillRect(0, H / 2 - 5, 6, 10); ctx.fillRect(W - 6, H / 2 - 5, 6, 10);
  // điểm số
  const net = mode === 'net', flip = net && NET.me === 1, top = flip ? 0 : 1;
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.font = '800 72px "Be Vietnam Pro",system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(score[top], W / 2, H / 2 - 70); ctx.fillText(score[1 - top], W / 2, H / 2 + 74);
  ctx.font = '700 12px "Be Vietnam Pro",system-ui'; ctx.fillStyle = 'rgba(255,255,255,.7)';
  if (net) { ctx.fillText('🌐 ' + NET.realName(top), W / 2, H / 2 - 124); ctx.fillText(T('Bạn', 'You'), W / 2, H / 2 + 124); }
  else ctx.fillText(mode === 'duo' ? T('Người chơi 2', 'Player 2') : (mode === 'tour' ? T(TOUR[tour].vi, TOUR[tour].en) + ' · ' + (tour + 1) + '/' + TOUR.length + ' · ' + T('tới 7', 'to 7') : T('Máy', 'Computer') + ' · ' + { easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') }[mode]), W / 2, H / 2 - 124);
  if (!net) ctx.fillText(mode === 'duo' ? T('Người chơi 1', 'Player 1') : T('Bạn', 'You'), W / 2, H / 2 + 124);
  if (state === 'play' && (score[0] >= WIN - 1 || score[1] >= WIN - 1) && Math.abs(score[0] - score[1]) >= 1) { ctx.fillStyle = '#ffd97a'; ctx.fillText(T('Điểm quyết định!', 'Game point!'), W / 2, H / 2 + 16); }
  // vợt (khách online: xoay bàn 180° để vợt của mình ở dưới)
  ctx.save(); if (flip) { ctx.translate(W, H); ctx.rotate(Math.PI); }
  for (const side of [0, 1]) {
    const p = pads[side], y = PY[side];
    ctx.fillStyle = 'rgba(0,0,0,.22)'; rr(ctx, p.x - PW / 2 + 2, y - PH / 2 + 4, PW, PH, 6); ctx.fill();
    ctx.fillStyle = '#c99a62'; rr(ctx, p.x - PW / 2 - 1.5, y - PH / 2 - 1.5, PW + 3, PH + 3, 7); ctx.fill();
    ctx.fillStyle = side === 0 ? '#f2c14e' : '#7cc4f0';
    rr(ctx, p.x - PW / 2, y - PH / 2, PW, PH, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; rr(ctx, p.x - PW / 2 + 6, y - PH / 2 + 2, PW - 12, 3, 2); ctx.fill();
    if (hitFx[side] > 0) { ctx.strokeStyle = 'rgba(255,255,255,' + hitFx[side].toFixed(2) + ')'; ctx.lineWidth = 3; rr(ctx, p.x - PW / 2 - 5, y - PH / 2 - 5, PW + 10, PH + 10, 9); ctx.stroke(); }
  }
  // bóng
  for (let i = 0; i < trail.length; i++) { ctx.globalAlpha = i / trail.length * 0.35; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(trail[i].x, trail[i].y, BR * (0.5 + i / trail.length * 0.5), 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  const bx = ball.x + (net ? ballOff.x : 0), by = ball.y + (net ? ballOff.y : 0);
  if (state !== 'over' && state !== 'idle') { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(bx + 4, by + 6, BR, BR * 0.8, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, BR, 0, 7); ctx.fill(); ctx.fillStyle = '#f29c5c'; ctx.beginPath(); ctx.arc(bx - 2, by - 2, 2.2, 0, 7); ctx.fill(); }
  for (const p of parts) { ctx.globalAlpha = Math.min(1, p.life * 2.5); ctx.fillStyle = p.c; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  ctx.globalAlpha = 1; ctx.restore();
  if (net && state === 'play' && serveT > 0 && !NET.frozen) { ctx.fillStyle = '#fff'; ctx.font = '800 15px "Be Vietnam Pro",system-ui'; ctx.fillText(T('Chuẩn bị giao bóng…', 'Get ready…'), W / 2, H / 2 + 30); }
  if (flash) { ctx.fillStyle = 'rgba(255,255,255,' + flash + ')'; ctx.fillRect(0, 0, W, H); }
  if (state === 'ready') {
    ctx.fillStyle = 'rgba(30,40,40,.75)'; rr(ctx, 24, H / 2 - 70, W - 48, 140, 18); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 22px "Be Vietnam Pro",system-ui'; ctx.fillText(T('Bóng Bàn', 'Table Tennis'), W / 2, H / 2 - 38);
    ctx.font = '600 13px "Be Vietnam Pro",system-ui';
    const l = Hub.isTouch ? (mode === 'duo' ? [T('Mỗi người kéo vợt ở nửa sân của mình', 'Each player drags in their own half'), T('Chạm để bắt đầu', 'Tap to start')] : [T('Kéo ngón tay để di chuyển vợt vàng', 'Drag to move the yellow paddle'), T('Chạm để bắt đầu', 'Tap to start')])
      : (mode === 'duo' ? [T('Dưới: ← →  ·  Trên: A D', 'Bottom: ← →  ·  Top: A D'), T('Nhấn Space để bắt đầu', 'Press Space to start')] : [T('← → / A D hoặc rê chuột để di chuyển vợt', '← → / A D or the mouse to move'), T('Nhấn Space hoặc nhấp để bắt đầu', 'Press Space or click to start')]);
    l.forEach((s, i) => ctx.fillText(s, W / 2, H / 2 + 4 + i * 26));
    ctx.font = '600 11px "Be Vietnam Pro",system-ui'; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText(T('Ai được 11 điểm và hơn 2 điểm là thắng', 'First to 11, win by 2'), W / 2, H / 2 + 56);
  }
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// ---------- Điều khiển ----------
window.addEventListener('keydown', (e) => { keys[e.code] = true; if (/^Arrow/.test(e.code) || e.code === 'Space') e.preventDefault(); if (e.code === 'Space' || e.code === 'Enter') begin(); });
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; touches.clear(); });
const toGame = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
area.addEventListener('pointerdown', (e) => {
  if (Hub.paused) return;
  const p = toGame(e);
  if (e.pointerType === 'mouse') { mouseX = p.x; begin(); return; }
  if (mode === 'net') touches.clear();
  touches.set(e.pointerId, { x: p.x, side: mode === 'duo' && p.y < H / 2 ? 1 : 0 });
  try { area.setPointerCapture(e.pointerId); } catch (er) { /* */ }
  begin();
});
area.addEventListener('pointermove', (e) => { const p = toGame(e); if (e.pointerType === 'mouse') { if (state !== 'ready' || mouseX !== null) mouseX = p.x; return; } const t = touches.get(e.pointerId); if (t) t.x = p.x; });
const up = (e) => touches.delete(e.pointerId);
area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up);
area.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') mouseX = null; });
Hub.on('restart', () => { if (mode === 'net') { if (NET.playing) Hub.toast(T('Đang chơi online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } reset(); });
Hub.on('pause', () => { for (const k in keys) keys[k] = false; touches.clear(); });
if (NET.supported) { const b = document.createElement('button'); b.dataset.mode = 'net'; document.querySelector('.seg').appendChild(b); }
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { b.blur(); if (b.dataset.mode === 'net') { NET.open(); return; } if (NET.active) NET.leave(true); mode = b.dataset.mode; prevMode = mode; Hub.set('mode', mode); reset(); }; });
function labels() { const m = { easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard'), tour: '🏆 ' + T('Giải đấu', 'Tour'), duo: T('2 người', '2 players'), net: '🌐 Online' }; document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; }); }
Hub.on('settings', labels);
labels(); if (mode === 'net') mode = 'normal'; if (!NET.active) reset();
Hub.loop(update, render, 120).start();
window.__bb = { st: () => ({ state, mode, score: [...score], ball: { x: Math.round(ball.x), y: Math.round(ball.y) }, rally, pads: pads.map((p) => Math.round(p.x)) }), set: (a, b) => { score = [a, b]; }, net: NET, aim: (x) => { mouseX = x; } };
