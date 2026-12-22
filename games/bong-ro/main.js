// Ném Bóng Rổ – vuốt lên để ném. 60 giây ghi càng nhiều càng tốt, vào liên tiếp thì điểm nhân lên, rổ bắt đầu di chuyển.
// Chế độ 2 người: thay phiên mỗi người 10 quả.
import { Hub, T, canvas, pointer, particles, text, prompt, seg, career } from './kit.js';
import { createOnline, rng, withRng } from './net2p.js';
const W = 360, H = 600, BR = 18, G = 1300, C = canvas(W, H), P = particles();
const MODES = [['time', '60 giây', '60 seconds'], ['pro', '🔥 Gió lớn', '🔥 Windy'], ['duo', '2 người', '2 players']];
// [w21] 🔥 Gió lớn: 45 giây, rổ trượt ngay từ quả đầu và nhanh dần, có gió ngang đổi mỗi quả (đẩy bóng khi bay), không cộng giờ khi ném sạch
let wind = 0;
const CAR = career({
  missions: [
    { id: 's', stat: 'score', n: [15, 25, 40, 55, 75, 100], vi: 'Ghi {n} điểm trong 60 giây', en: 'Score {n} in 60 seconds' },
    { id: 'k', stat: 'streak', n: [3, 5, 8, 12], vi: 'Ném vào liền {n} quả', en: 'Hit {n} in a row' },
    { id: 'w', stat: 'swish', n: [3, 6, 10, 15], vi: '{n} cú Swish (không chạm vành)', en: '{n} swishes (no rim)' },
    { id: 'f', stat: 'fire', n: [1, 2, 4], vi: 'Bóng lửa {n} lần', en: 'Catch fire {n} times' },
    { id: 'm', stat: 'made', n: [12, 20, 30, 40], vi: 'Ném vào {n} quả', en: 'Make {n} baskets' }
  ],
  unlocks: [{ lv: 2, vi: 'Bóng xanh biển', en: 'Ocean ball' }, { lv: 3, vi: '+5 giây khởi đầu', en: '+5 starting seconds' }, { lv: 5, vi: 'Bóng tím ngân hà', en: 'Galaxy ball' }, { lv: 7, vi: 'Bóng lửa kéo dài hơn', en: 'Longer fire' }, { lv: 9, vi: 'Bóng vàng', en: 'Golden ball' }]
});
const BALL = () => (CAR.has(9) ? ['#f2c14e', '#a87a1a'] : CAR.has(5) ? ['#7b68c8', '#3a2a7a'] : CAR.has(2) ? ['#4a8fe0', '#1f4a8a'] : ['#f29c3c', '#8a4a2a']);
let fire = 0;
let mode = Hub.get('mode', 'time'), ball, hoop, state, score, streak, timeLeft, sw, tg = 0, made, duo;
function reset() { CAR.begin(); fire = 0; score = 0; streak = 0; made = 0; timeLeft = (mode === 'pro' ? 45 : 60) + (CAR.has(3) ? 5 : 0); state = mode === 'net' ? 'idle' : 'ready'; duo = mode === 'duo' || mode === 'net' ? { p: 0, shots: [0, 0], pts: [0, 0] } : null; netR = mode === 'net' ? rng(netSeed) : null; hoop = { x: W / 2, y: 190, vx: 0 }; newBall(); P.clear(); }
function newBall() { withRng(netR, newBall0); }
function newBall0() { wind = mode === 'pro' ? (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 180) * Math.min(1.6, 1 + made * 0.04) : 0; ball = { x: 80 + Math.random() * 200, y: H - 70, vx: 0, vy: 0, fly: false, scored: false, passTop: false, r: 0, z: 1 }; }
const rims = () => [[hoop.x - 34, hoop.y], [hoop.x + 34, hoop.y]];
function throwBall(dx, dy, dt) {
  if (ball.fly || state === 'over' || state === 'idle' || Hub.paused) return; if (dy > -30) return;
  if (state === 'ready') { state = 'run'; Hub.started(); }
  const k = Math.min(1.6, 0.16 / Math.max(0.05, dt));
  ball.vy = Math.max(-1150, Math.min(-650, dy * 3.2 * k)); ball.vx = Math.max(-420, Math.min(420, dx * 2.4 * k)); ball.fly = true; ball.r = 0;
  Hub.sound.tone(260, 0.05, 'triangle', 0.1);
}
function scored() {
  ball.scored = true; streak++; made++; const pts = streak >= 3 ? 3 : streak >= 2 ? 2 : 1, swish = !ball.touched;
  const add = (pts + (swish ? 1 : 0)) * (fire > 0 ? 2 : 1);
  if (duo) duo.pts[duo.p] += add; else { score += add; CAR.max('score', score); CAR.max('streak', streak); CAR.add('made'); if (swish) { CAR.add('swish'); if (mode !== 'pro') timeLeft += 1.5; P.text(W - 40, 60, '+1.5s', '#3fb47a'); } }
  if (streak === 4 && fire <= 0) { fire = CAR.has(7) ? 12 : 8; if (!duo) CAR.add('fire'); Hub.toast(T('Bóng lửa! Điểm ×2', 'On fire! Points ×2'), 1500); Hub.sound.play('record'); }
  P.burst(hoop.x, hoop.y + 20, '#f29c3c', 16, 140); P.text(hoop.x, hoop.y - 30, (swish ? 'Swish! ' : '') + '+' + add, '#e8862a');
  Hub.sound.tone(660, 0.1, 'triangle', 0.15); setTimeout(() => Hub.sound.tone(990, 0.12, 'triangle', 0.15), 90);
  if (swish) Hub.unlock('swish'); if (streak >= 10) Hub.unlock('streak10'); if (!duo && score >= 40) Hub.unlock('s40');
}
function endShot() {
  if (!ball.scored) { streak = 0; fire = 0; }
  if (mode === 'net') { duo.shots[0]++; NET.prog({ s: duo.pts[0], n: duo.shots[0] }); if (duo.shots[0] >= 10) { state = 'over'; NET.done({ s: duo.pts[0], m: made }); return; } return newBall(); }
  if (duo) { duo.shots[duo.p]++; if (duo.shots[0] >= 10 && duo.shots[1] >= 10) return finish(); duo.p = duo.shots[0] > duo.shots[1] ? 1 : 0; Hub.toast(T('Lượt người ', 'Player ') + (duo.p + 1)); }
  newBall();
}
function finish() {
  state = 'over'; Hub.sound.play('win');
  if (duo) { const [a, b] = duo.pts; Hub.unlock('duo'); Hub.gameOver({ score: 0, mode, won: true, title: a === b ? T('Hòa!', 'Draw!') : T('Người ', 'Player ') + (a > b ? 1 : 2) + T(' thắng!', ' wins!'), lines: ['P1 ' + a + ' – ' + b + ' P2'], format: () => '–', delay: 600 }); return; }
  if (mode === 'pro' && score >= 25) Hub.unlock('pro25');
  Hub.gameOver({ score, mode, title: T('Hết giờ!', "Time's up!"), lines: [T('Ném vào ', 'Baskets: ') + made].concat(CAR.end(score * 1.5)), delay: 600 });
}
function update(dt) {
  tg += dt; P.update(dt); if (fire > 0 && state === 'run') { fire -= dt; if (ball.fly && Math.random() < 0.7) P.burst(ball.x, ball.y, Math.random() < 0.5 ? '#f29c3c' : '#e8536f', 1, 60, -200); }
  if (state === 'run' && !duo) { timeLeft -= dt; if (timeLeft <= 0) { timeLeft = 0; if (!ball.fly) return finish(); } }
  const lvl = duo ? duo.shots[0] + duo.shots[1] : made;
  if (lvl >= (mode === 'pro' ? 0 : 5)) { const sp = mode === 'pro' ? Math.min(170, 60 + lvl * 5) : Math.min(130, 30 + lvl * 4); if (!hoop.vx) hoop.vx = sp; hoop.vx = Math.sign(hoop.vx) * sp; hoop.x += hoop.vx * dt; if (hoop.x < 70 || hoop.x > W - 70) { hoop.vx = -hoop.vx; hoop.x = Math.max(70, Math.min(W - 70, hoop.x)); } }
  if (!ball.fly) return;
  for (let s = 0; s < 4; s++) {
    const h = dt / 4; ball.vy += G * h; ball.vx += wind * h; ball.x += ball.vx * h; ball.y += ball.vy * h; ball.r += ball.vx * h * 0.05;
    if (ball.vy > 0) { ball.z = Math.max(0.72, ball.z - h * 0.6); }
    if (ball.vy > 0 && ball.y < hoop.y - 10) ball.passTop = true;
    // vành rổ chỉ va khi bóng đang rơi xuống từ trên cao
    if (ball.passTop) for (const [rx, ry] of rims()) { const dx = ball.x - rx, dy = ball.y - ry, d = Math.hypot(dx, dy), rr = BR * ball.z + 3; if (d < rr && d > 0) { const ux = dx / d, uy = dy / d, dot = ball.vx * ux + ball.vy * uy; ball.x = rx + ux * rr; ball.y = ry + uy * rr; if (dot < 0) { ball.vx -= 1.6 * dot * ux; ball.vy -= 1.6 * dot * uy; } ball.touched = true; Hub.sound.tone(200, 0.04, 'square', 0.06); } }
    if (!ball.scored && ball.passTop && ball.vy > 0 && Math.abs(ball.x - hoop.x) < 26 && ball.y > hoop.y && ball.y < hoop.y + 24) scored();
    if (ball.x < BR || ball.x > W - BR) { ball.vx = -ball.vx * 0.7; ball.x = Math.max(BR, Math.min(W - BR, ball.x)); }
  }
  if (ball.y > H + 60) endShot();
}
function render() {
  const ctx = C.ctx, g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#d8ccff'); g.addColorStop(1, '#fbe6d4'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8b98a'; ctx.fillRect(0, H - 120, W, 120); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W / 2, H + 40, 130, Math.PI, 0); ctx.stroke();
  // bảng
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(hoop.x - 60, hoop.y - 96, 120, 82, 8); ctx.fill(); ctx.stroke(); ctx.strokeRect(hoop.x - 22, hoop.y - 58, 44, 34);
  const behind = ball.passTop && ball.vy > 0;
  const drawBall = () => { ctx.save(); ctx.translate(ball.x, ball.y); ctx.scale(ball.z, ball.z); ctx.rotate(ball.r); const bc = BALL(); if (fire > 0) { ctx.fillStyle = 'rgba(242,156,60,.35)'; ctx.beginPath(); ctx.arc(0, 0, BR + 7, 0, 7); ctx.fill(); } ctx.fillStyle = bc[0]; ctx.beginPath(); ctx.arc(0, 0, BR, 0, 7); ctx.fill(); ctx.strokeStyle = bc[1]; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, BR, 0, 7); ctx.moveTo(-BR, 0); ctx.lineTo(BR, 0); ctx.moveTo(0, -BR); ctx.lineTo(0, BR); ctx.stroke(); ctx.restore(); };
  // lưới
  ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.5; for (let i = 0; i <= 6; i++) { const x0 = hoop.x - 32 + i * 64 / 6; ctx.beginPath(); ctx.moveTo(x0, hoop.y); ctx.lineTo(hoop.x - 20 + i * 40 / 6, hoop.y + 40); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(hoop.x - 26, hoop.y + 20); ctx.lineTo(hoop.x + 26, hoop.y + 20); ctx.stroke();
  if (behind) drawBall();
  ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(hoop.x, hoop.y, 34, 6, 0, 0, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(hoop.x, hoop.y, 34, 6, 0, Math.PI, 6.283); ctx.stroke();
  if (!behind) drawBall();
  P.draw(ctx);
  if (mode === 'net') { const o = NET.opp || {}; text(ctx, T('Bạn ', 'You ') + duo.pts[0] + ' (' + duo.shots[0] + '/10)', 14, 34, 15, NET.color(NET.me), 'left', 900); text(ctx, NET.realName(NET.them).slice(0, 10) + ' ' + (o.s | 0) + ' (' + (o.n | 0) + '/10)', W - 14, 34, 15, NET.color(NET.them), 'right', 900); }
  else if (duo) { [0, 1].forEach((p) => text(ctx, 'P' + (p + 1) + ': ' + duo.pts[p] + ' (' + duo.shots[p] + '/10)', p ? W - 14 : 14, 34, 15, duo.p === p ? (p ? '#e8536f' : '#6c58bf') : '#9a92b8', p ? 'right' : 'left', 900)); }
  else { text(ctx, String(score), 16, 40, 30, '#352d5c', 'left', 900); text(ctx, Math.ceil(timeLeft) + 's', W - 16, 40, 24, timeLeft < 10 ? '#e8536f' : '#352d5c', 'right', 900); if (wind) text(ctx, '💨 ' + (wind < 0 ? '←' : '→') + ' ' + Math.round(Math.abs(wind) / 40), W / 2, 40, 16, '#4a8fe0', 'center', 900); }
  if (fire > 0) text(ctx, T('BÓNG LỬA ×2', 'ON FIRE ×2') + ' · ' + Math.ceil(fire), W / 2, 40, 15, '#e8536f', 'center', 900); else if (streak >= 2) text(ctx, T('Chuỗi ×', 'Streak ×') + (streak >= 3 ? 3 : 2), W / 2, 40, 16, '#e8862a', 'center', 900);
  if (sw && !ball.fly) { ctx.strokeStyle = 'rgba(108,88,191,.4)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sw.x0, sw.y0); ctx.lineTo(sw.x, sw.y); ctx.stroke(); }
  if (state === 'idle') { ctx.fillStyle = 'rgba(53,45,92,.35)'; ctx.fillRect(0, H - 120, W, 120); prompt(ctx, W, H - 120, '🌐 Online', T('Mỗi người 10 quả, cùng lúc', '10 shots each, at the same time')); }
  if (state === 'ready') { prompt(ctx, W, H - 120, T('Vuốt lên để ném', 'Swipe up to shoot'), duo ? T('Mỗi người 10 quả', '10 shots each') : T('Vào liền 4 quả: Bóng lửa ×2', '4 in a row: On fire ×2')); ctx.fillStyle = 'rgba(53,45,92,.35)'; ctx.fillRect(0, H - 120, W, 120); if (!duo) CAR.draw(ctx, W / 2, H / 2 + 6, 290); }
}
pointer(C.cv, W, H, {
  down(x, y) { if (ball.fly) return; sw = { x0: x, y0: y, x, y, t: performance.now() }; },
  move(x, y, d) { if (sw && d) { sw.x = x; sw.y = y; } },
  up(x, y) { if (!sw) return; const s = sw; sw = null; throwBall(x - s.x0, y - s.y0, (performance.now() - s.t) / 1000); }
});
// Ném chuẩn (phím Space / kiểm thử): tính vận tốc để bóng rơi đúng tâm rổ, thêm sai số nhỏ cho phím
function aim(err = 0) {
  if (ball.fly || state === 'over' || state === 'idle' || Hub.paused) return; if (state === 'ready') { state = 'run'; Hub.started(); }
  const apex = hoop.y - 70, vy = -Math.sqrt(2 * G * (ball.y - apex)), tUp = -vy / G, tDown = Math.sqrt(2 * (hoop.y + 8 - apex) / G), tt = tUp + tDown;
  const hx = hoop.x + hoop.vx * tt; ball.vy = vy; ball.vx = (hx - ball.x) / tt + err; ball.fly = true; Hub.sound.tone(260, 0.05, 'triangle', 0.1);
}
addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); aim((Math.random() - 0.5) * 50); } });
// ---------- [w25] Online: hai người ném cùng lúc trên máy mình, mỗi người 10 quả (vị trí bóng giống hệt nhau); gửi điểm cho bên kia ----------
let netSeed = 1, netR = null, prevMode = mode === 'net' ? 'time' : mode;
const NET = createOnline({
  title: T('Ném Bóng Rổ', 'Hoop Shot'), kind: 'race', colors: ['#6c58bf', '#e8536f'], hud: { pos: 'bottom', off: 4 },
  hint: T('Mỗi người 10 quả, ném cùng lúc. Nhiều điểm hơn thắng.', '10 shots each, at the same time. Most points wins.'),
  oppText: (p) => (p.done ? T('xong', 'done') + ' · ' : '') + (p.s | 0) + T(' điểm', ' pts') + (p.done ? '' : ' · ' + (p.n | 0) + '/10'),
  judge: (a, b) => ({ win: (a.s | 0) === (b.s | 0) ? -1 : (a.s | 0) > (b.s | 0) ? 0 : 1, lines: [(a.s | 0) + ' – ' + (b.s | 0) + T(' điểm', ' points'), T('Vào rổ: ', 'Baskets: ') + (a.m | 0) + ' – ' + (b.m | 0)] }),
  onEnter: () => { if (mode !== 'net') prevMode = mode; mode = 'net'; segDraw && segDraw('net'); reset(); },
  onStart: (m) => { netSeed = m.seed; mode = 'net'; reset(); state = 'run'; Hub.started(); },
  onBack: () => { if (mode === 'net' && duo) NET.prog({ s: duo.pts[0], n: duo.shots[0] }); },
  onEnd: () => { state = 'over'; },
  onOppGone: () => { state = 'over'; },
  onExit: () => { mode = prevMode; segDraw && segDraw(mode); reset(); }
});
const segDraw = seg(MODES.concat(NET.supported ? [['net', '🌐 Online', '🌐 Online']] : []), mode === 'net' ? 'time' : mode, (m) => { if (m === 'net') { segDraw(mode); NET.open(); return; } if (NET.active) NET.leave(true); mode = m; prevMode = m; Hub.set('mode', m); reset(); });
if (mode === 'net') mode = 'time';
Hub.on('restart', () => { if (mode === 'net') { if (NET.playing) Hub.toast(T('Đang chơi online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } reset(); });
if (!NET.active) reset(); Hub.loop(update, render, 120).start();
window.__t = { CAR, NET, get ball() { return ball; }, get hoop() { return hoop; }, get state() { return state; }, get score() { return score; }, get duo() { return duo; }, throwBall, aim };
