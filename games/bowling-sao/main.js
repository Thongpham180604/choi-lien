// Bowling Ngôi Sao – bowling góc nhìn 3D sau lưng, vật lý ki thật, xoáy móc bóng, 10 frame. Giải đấu 7 đối thủ, thử thách strike & cứu ki, 2–4 người chuyền máy.
import { Hub, T, $, clamp, lerp, rand, TAU, fmt, makeStage, key, hit, pad, padHit, sfx, fx as makeFx, txt, pill, shade, store, difficulty, ach, esc, show, coinSvg, result, closeResult, run } from './kit.js';
import { LANE, BALL_R, PIN_POS, BALLS, newRack, makeBall, step, moving, standing, simulate, score, turnState, marks, OPP, SPARES } from './logic.js';

const ST = makeStage($('cv'));
const FX = makeFx();
const DF = difficulty(); // w21: độ khó – đối thủ ném chuẩn hơn ở Khó/Ác mộng
const THEMES = [
  { id: 'classic', name: 'Cổ điển', name_en: 'Classic', wood: ['#e8c48a', '#c99a5a'], wall: ['#2a1a3a', '#120a1e'], neon: '#ffb347', glow: 'rgba(255,180,80,.25)', cost: 0 },
  { id: 'cosmic', name: 'Vũ trụ neon', name_en: 'Cosmic neon', wood: ['#3a2a7a', '#1a1040'], wall: ['#0a0620', '#05030f'], neon: '#ff3df0', glow: 'rgba(255,61,240,.3)', cost: 900, stars: true },
  { id: 'retro', name: 'Thập niên 70', name_en: 'Seventies', wood: ['#f0b070', '#c8703a'], wall: ['#5a2a10', '#2a1208'], neon: '#3fe0c0', glow: 'rgba(63,224,192,.25)', cost: 1600, stripes: true },
  { id: 'ice', name: 'Băng tuyết', name_en: 'Ice palace', wood: ['#dff2ff', '#9ac8ea'], wall: ['#1a3a5a', '#0a1a30'], neon: '#7ad7ff', glow: 'rgba(122,215,255,.3)', cost: 2600, snow: true }
];
const P = store('prog', { coins: 0, ball: 'house', balls: ['house'], theme: 'classic', themes: ['classic'], beat: 0, stars: {}, best: 0, tab: 'career', np: 2, strikes: 0, chal: {} });
const curBall = () => BALLS.find((b) => b.id === P.ball) || BALLS[0];
const curTheme = () => THEMES.find((t) => t.id === P.theme) || THEMES[0];
// ---------- trạng thái ----------
let mode = 'menu', G = null;
// [w22] Online – 2–4 người, mỗi người một máy, lần lượt từng frame. Người ném tự mô phỏng rồi gửi {t:'thr'} (thông số cú ném) và {t:'res'} (ki còn đứng) –
// máy khác diễn lại cú ném rồi lấy đúng kết quả của người ném, nên bảng điểm luôn khớp. Ai rời phòng thì máy (của ghế người thấp nhất còn lại) ném thay.
const NETOK = !!(Hub.net && Hub.net.supported), NCOL = ['#ff4d6d', '#3fa9ff', '#ffd23f', '#2fd07a'];
let NET = null, ME = 0, nK = 0, nRdy = new Set(), nGone = new Set(), nBall = {}, nWins = [0, 0, 0, 0], shotK = 0, nQ = {};
const nRunner = () => { if (!NET) return 0; for (let q = 0; q < NET.n; q++) if (!nGone.has(q)) return q; return ME; };
const mineP = (p) => !NET || !G || G.kind !== 'net' || (p.human ? p.seat === ME : nRunner() === ME);
function newGame(kind, opt = {}) {
  const players = [];
  if (kind === 'net') for (let i = 0; i < NET.n; i++) players.push({ name: i === ME ? T('Bạn', 'You') : String(NET.names[i] || T('Người ', 'Player ') + (i + 1)).slice(0, 12), human: !nGone.has(i), seat: i, sk: 0.75, avatar: nGone.has(i) ? '🤖' : '', rolls: [], col: NCOL[i], ball: BALLS.find((b) => b.id === nBall[i]) || BALLS[0] });
  else if (kind === 'party') for (let i = 0; i < opt.np; i++) players.push({ name: T('Người ', 'Player ') + (i + 1), human: true, rolls: [], col: ['#ff4d6d', '#3fa9ff', '#ffd23f', '#2fd07a'][i], ball: i ? BALLS[i % BALLS.length] : curBall() });
  else players.push({ name: T('Bạn', 'You'), human: true, rolls: [], col: '#ffd23f', ball: curBall() });
  if (kind === 'career') { const o = OPP[opt.lvl]; players.push({ name: T(o.name, o.name_en), human: false, rolls: [], col: '#ff8a5a', sk: Math.min(0.99, o.sk * (1 + (DF.d.ai - 1) * 2.2)), avatar: o.avatar, ball: BALLS[Math.min(4, Math.floor(opt.lvl * 0.7))] }); }
  return { kind, lvl: opt.lvl || 0, players, pi: 0, phase: 'pos', x0: 0, spin: 0, aim: 0, aimT: 0, pow: 0, powT: 0, ball: null, pins: newRack(), t: 0, waitT: 0, camZ: -3.4, camH: 1.25, chal: kind === 'strike' || kind === 'spare' ? { i: 0, n: 10, hits: 0, sets: kind === 'spare' ? shuffle(SPARES.slice()).slice(0, 10) : null } : null, msg: null, path: null, swipe: null, standBefore: 10 };
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function start(kind, opt = {}) {
  closeResult(); FX.clear();
  G = newGame(kind, opt);
  if (G.chal && G.chal.sets) G.pins = newRack(G.chal.sets[0]);
  mode = 'play'; Hub.idle = false; show(null); $('back').hidden = false;
  buildTouch(); prepTurn();
  Hub.started();
}
const cur = () => G.players[G.pi];
function prepTurn() {
  G.phase = 'pos'; G.ball = null; G.camZ = -3.4; G.camH = 1.25; G.aim = 0; G.pow = 0; G.t = 0; G.swipe = null;
  const p = cur(); G.x0 = p.lastX != null ? p.lastX : 0.2; G.spin = p.lastSpin != null ? p.lastSpin : -0.5;
  G.standBefore = standing(G.pins).length;
  if (!p.human) { G.phase = 'ai'; G.aiT = 0.9; }
  if (G.kind === 'net' && !mineP(p)) G.phase = 'ai';
  updateTouch();
}
// ---------- nhập liệu ----------
const touchEl = $('touch');
function buildTouch() {
  if (!Hub.isTouch) { touchEl.hidden = true; return; }
  touchEl.hidden = false;
  touchEl.innerHTML = '<div class="spinbox"><button data-sp="-1" aria-label="Xoáy trái">↶</button><span id="spinLab"></span><button data-sp="1" aria-label="Xoáy phải">↷</button></div>';
}
function updateTouch() { const l = $('spinLab'); if (l) l.textContent = spinLabel(); if (!touchEl.hidden) touchEl.style.visibility = G && G.phase === 'pos' && cur().human && mineP(cur()) ? 'visible' : 'hidden'; }
const spinLabel = () => { const s = Math.round(G.spin * 4); return s === 0 ? T('Thẳng', 'Straight') : (s < 0 ? '↶ ' : '↷ ') + Math.abs(s); };
touchEl.addEventListener('click', (e) => { const b = e.target.closest('[data-sp]'); if (!b || !G || G.phase !== 'pos') return; G.spin = clamp(Math.round((G.spin + +b.dataset.sp * 0.25) * 4) / 4, -1, 1); sfx.click(); updateTouch(); });
const cv = $('cv');
cv.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || !G || G.phase !== 'pos' || !cur().human || !mineP(cur())) return;
  e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ }
  G.swipe = { id: e.pointerId, pts: [[e.clientX, e.clientY, performance.now()]], x0: G.x0, sx: e.clientX };
});
cv.addEventListener('pointermove', (e) => {
  const s = G && G.swipe; if (!s || s.id !== e.pointerId) return;
  s.pts.push([e.clientX, e.clientY, performance.now()]); if (s.pts.length > 80) s.pts.shift();
  const dy = s.pts[0][1] - e.clientY;
  if (dy < 30) { G.x0 = clamp(s.x0 + (e.clientX - s.sx) / (ST.W * 0.6), -0.42, 0.42); }
});
cv.addEventListener('pointerup', (e) => {
  const s = G && G.swipe; if (!s || s.id !== e.pointerId) return; G.swipe = null;
  const a = s.pts[0], b = s.pts[s.pts.length - 1], dy = a[1] - b[1], dx = b[0] - a[0];
  if (dy < 50) return;
  // dùng phần cuối của vuốt để tính tốc độ
  let k = s.pts.length - 1; while (k > 0 && b[2] - s.pts[k][2] < 120) k--; const q = s.pts[k], dt = Math.max(0.03, (b[2] - q[2]) / 1000), spd = Math.hypot(b[0] - q[0], b[1] - q[1]) / dt;
  const ang = clamp(Math.atan2(dx, dy) * 0.16, -0.07, 0.07), v = clamp(5.2 + (spd / Math.max(500, ST.H)) * 2.6, 5.2, 10);
  // độ cong vuốt → thêm xoáy
  let dev = 0; const L = Math.hypot(dx, dy) || 1; for (const p of s.pts) { const d = ((p[0] - a[0]) * dy - (p[1] - a[1]) * -dx) / L; if (Math.abs(d) > Math.abs(dev)) dev = d; }
  throwBall(ang, v, clamp(G.spin - clamp(dev / L, -0.4, 0.4) * 1.2, -1, 1));
});
function keysTick(dt) {
  if (!G || !cur().human || !mineP(cur())) return;
  const g = pad(0);
  if (G.phase === 'pos') {
    let mx = 0; if (key('ArrowLeft', 'KeyA')) mx -= 1; if (key('ArrowRight', 'KeyD')) mx += 1; if (g && Math.abs(g.x) > 0.3) mx = g.x;
    G.x0 = clamp(G.x0 + mx * dt * 0.45, -0.42, 0.42);
    if (hit('ArrowUp', 'KeyW') || padHit(0, 'rb')) { G.spin = clamp(G.spin + 0.25, -1, 1); updateTouch(); sfx.click(); }
    if (hit('ArrowDown', 'KeyS') || padHit(0, 'lb')) { G.spin = clamp(G.spin - 0.25, -1, 1); updateTouch(); sfx.click(); }
    if (hit('Space', 'Enter') || padHit(0, 'a')) { G.phase = 'aim'; G.aimT = 0; sfx.tone(520, 0.06, 'triangle', 0.1); }
  } else if (G.phase === 'aim') {
    G.aimT += dt; G.aim = Math.sin(G.aimT * 2.4) * 0.065;
    if (hit('Space', 'Enter') || padHit(0, 'a')) { G.phase = 'power'; G.powT = 0; sfx.tone(660, 0.06, 'triangle', 0.1); }
  } else if (G.phase === 'power') {
    G.powT += dt; const k = (G.powT * 0.9) % 2; G.pow = k < 1 ? k : 2 - k;
    if (hit('Space', 'Enter') || padHit(0, 'a')) throwBall(G.aim, 5.2 + G.pow * 4.6, G.spin);
  }
}
function throwBall(ang, v, spin) {
  const p = cur(); p.lastX = G.x0; p.lastSpin = G.spin;
  if (G.kind === 'net') { NET.send({ t: 'thr', k: shotK, pi: G.pi, a: [G.x0, ang, v, spin] }); shotK++; }
  G.ball = makeBall(G.x0, ang, v, spin, p.ball); G.phase = 'roll'; G.t = 0; G.rollSnd = sfx.loop('triangle', 260, false);
  sfx.thud(0.25); updateTouch();
}
// ---------- AI ----------
function aiThrow() {
  const p = cur(), sk = p.sk, B = p.ball, stand = standing(G.pins);
  let best = null;
  if (stand.length === 10) {
    const spin = -0.75;
    for (let k = 0; k < 18; k++) { const x0 = rand(-0.3, 0.35), a = rand(-0.05, 0.06); const left = simulate(x0, a, 8, spin, B); const sc = 10 - left.length; if (!best || sc > best.sc) best = { x0, a, spin, sc }; if (sc === 10) break; }
  } else {
    // nhắm ki gần giữa nhất của nhóm còn lại
    const ps = PIN_POS.filter((q) => stand.includes(q.id)); const cx = ps.reduce((s, q) => s + q.x, 0) / ps.length; const tz = ps.reduce((s, q) => Math.min(s, q.z), 99);
    const x0 = clamp(-cx * 0.6, -0.35, 0.35); best = { x0, a: Math.atan2(cx - x0, tz), spin: 0 };
  }
  const n = (1 - sk);
  G.x0 = best.x0; p.lastX = null;
  const a = [best.x0, best.a + rand(-1, 1) * 0.012 * n, 8 + rand(-1, 1) * n, best.spin + rand(-1, 1) * 0.25 * n];
  if (G.kind === 'net') { NET.send({ t: 'thr', k: shotK, pi: G.pi, a }); shotK++; }
  G.ball = makeBall(a[0], a[1], a[2], a[3], B);
  G.phase = 'roll'; G.t = 0; G.rollSnd = sfx.loop('triangle', 260, false); sfx.thud(0.25);
}
// ---------- cập nhật ----------
let demo = null;
function update(dt) {
  FX.update(dt);
  if (mode !== 'play') { demoTick(dt); return; }
  if (!G) return;
  G.t += dt;
  keysTick(dt);
  if (G.kind === 'net' && (G.phase === 'ai' || G.phase === 'pos')) { const q = nQ[shotK]; if (q && q.pi === G.pi) { delete nQ[shotK]; remoteThrow(q); } }
  if (G.phase === 'ai' && mineP(cur())) { G.aiT -= dt; if (G.aiT <= 0) aiThrow(); }
  if (G.phase === 'roll' || G.phase === 'settle') rollTick(dt);
  if (G.phase === 'after') { G.waitT -= dt; if (G.waitT <= 0) afterBall(); }
  // camera
  const tz = G.ball && (G.phase === 'roll' || G.phase === 'settle') ? clamp(G.ball.z - 4.6, -3.4, 13.4) : G.phase === 'after' || G.phase === 'rwait' ? 13.4 : -3.4;
  G.camZ = lerp(G.camZ, tz, Math.min(1, dt * (G.phase === 'roll' ? 6 : 2.5)));
  G.camH = lerp(1.25, 0.82, clamp((G.camZ + 3.4) / 16.8, 0, 1));
}
function rollTick(dt) {
  const b = G.ball, wasGutter = b.gutter, standBefore = G.pins.filter((p) => p.up && !p.gone).length;
  const n = 4; for (let i = 0; i < n; i++) step(b, G.pins, dt / n);
  if (!wasGutter && b.gutter) { sfx.thud(0.15); FX.text(ST.W / 2, ST.H * 0.3, T('RÃNH!', 'GUTTER!'), '#ff8a8a', 28 * ST.u); }
  const nowStand = G.pins.filter((p) => p.up && !p.gone).length;
  if (nowStand < standBefore) { const k = standBefore - nowStand; sfx.noise(0.12 + k * 0.03, 0.25 + k * 0.05, 1800 + Math.random() * 1200, 1.2); sfx.tone(220 + Math.random() * 200, 0.08, 'square', 0.06); if (k >= 3) FX.shake = 4; }
  if (G.rollSnd) G.rollSnd.set(70 + Math.hypot(b.vx, b.vz) * 6, b.done ? 0 : 0.05 + (b.gutter ? 0.02 : 0.04), 300);
  if (G.phase === 'roll' && b.z > LANE.len - 0.5) G.phase = 'settle';
  if ((G.phase === 'settle' && !moving(b, G.pins)) || G.t > 9) endRoll();
}
function endRoll() {
    if (G.rollSnd) { G.rollSnd.stop(); G.rollSnd = null; }
    if (G.kind === 'net' && !mineP(cur()) && !G.nres) { G.phase = 'rwait'; return; }
    if (G.kind === 'net' && G.nres) { const L = G.nres.left; for (const p of G.pins) { const up = p.up && !p.gone, want = L.includes(p.id); if (want && !up) { const o = PIN_POS[p.id - 1]; Object.assign(p, { x: o.x, z: o.z, vx: 0, vz: 0, up: true, gone: false, fall: 0 }); } else if (!want && up) { p.up = false; p.gone = true; } } G.nres = null; }
    const left = standing(G.pins), down = G.standBefore - left.length;
    if (G.kind === 'net' && mineP(cur())) NET.send({ t: 'res', k: shotK - 1, left });
    G.phase = 'after'; G.waitT = 1.5; G.lastDown = down; G.left = left;
    judge(down, left);
}
function isSplit(left) {
  if (left.includes(1) || left.length < 2) return false;
  // nhóm ki còn lại không liền kề
  const adj = (a, b) => { const A = PIN_POS[a - 1], B = PIN_POS[b - 1]; return Math.hypot(A.x - B.x, A.z - B.z) < 0.36; };
  const seen = new Set([left[0]]), st = [left[0]];
  while (st.length) { const q = st.pop(); for (const o of left) if (!seen.has(o) && adj(q, o)) { seen.add(o); st.push(o); } }
  return seen.size < left.length;
}
function judge(down, left) {
  const p = cur(), u = ST.u, W = ST.W, H = ST.H;
  if (G.chal) {
    if (G.kind === 'strike') { if (left.length === 0) { G.chal.hits++; FX.text(W / 2, H * 0.32, 'STRIKE!', '#ffd23f', 48 * u, 1.6); sfx.win(); } else FX.text(W / 2, H * 0.32, down + T(' ki', ' pins'), '#fff', 34 * u); }
    else { if (left.length === 0) { G.chal.hits++; FX.text(W / 2, H * 0.32, T('CỨU ĐƯỢC!', 'CONVERTED!'), '#7dffb0', 40 * u, 1.6); sfx.win(); } else FX.text(W / 2, H * 0.32, T('Trượt', 'Missed'), '#ff8a8a', 34 * u); }
    return;
  }
  const ts = turnState(p.rolls), first = !ts || ts.ball === 0 || (ts.frame === 9 && ts.reset);
  if (left.length === 0 && first) { FX.text(W / 2, H * 0.32, 'STRIKE!', '#ffd23f', 54 * u, 1.8); FX.flash = 0.35; sfx.win(); sfx.cheer(0.25); if (p.human) P.strikes++; }
  else if (left.length === 0) { FX.text(W / 2, H * 0.32, 'SPARE!', '#7dffb0', 46 * u, 1.6); sfx.chord([523, 784, 1047], 0.3, 'triangle', 0.12); if (p.human && G.wasSplit) ach('split'); }
  else if (down === 0) FX.text(W / 2, H * 0.32, T('Không ki nào…', 'No pins…'), '#ff8a8a', 30 * u);
  else { FX.text(W / 2, H * 0.32, down + T(' ki', ' pins'), '#fff', 36 * u); if (first && isSplit(left)) { FX.text(W / 2, H * 0.32 + 46 * u, T('KI TÁCH!', 'SPLIT!'), '#ff8a5a', 26 * u, 1.6); } }
  G.wasSplit = first && left.length > 0 && isSplit(left);
}
function afterBall() {
  const p = cur(), down = G.lastDown;
  if (G.chal) {
    G.chal.i++;
    if (G.chal.i >= G.chal.n) return finishChallenge();
    G.pins = newRack(G.chal.sets ? G.chal.sets[G.chal.i] : null); prepTurn(); return;
  }
  p.rolls.push(down);
  if (p.human) { const r = p.rolls; if (r.length >= 3 && r.slice(-3).every((v) => v === 10)) ach('turkey'); if (down === 10 && G.standBefore === 10) ach('strike1'); }
  const ts = turnState(p.rolls);
  if (ts && ts.frame === frameOf(p) && !ts.reset && ts.ball > 0) { G.pins = newRack(G.left); prepTurn(); return; }
  if (ts && ts.frame === 9 && ts.ball > 0) { G.pins = ts.reset ? newRack() : newRack(G.left); prepTurn(); return; }
  // hết frame của người này → người tiếp
  const allDone = G.players.every((q) => turnState(q.rolls) == null);
  if (allDone) return finishGame();
  let ni = G.pi;
  for (let k = 0; k < G.players.length; k++) { ni = (ni + 1) % G.players.length; if (turnState(G.players[ni].rolls)) break; }
  G.pi = ni; G.pins = newRack(); prepTurn();
  if (G.players.length > 1 && cur().human && G.kind === 'party') FX.text(ST.W / 2, ST.H * 0.42, T('Lượt ', 'Turn: ') + cur().name, cur().col, 30 * ST.u, 1.6);
}
function frameOf(p) { const ts = turnState(p.rolls.slice(0, -1)); return ts ? ts.frame : 9; }
async function finishGame() {
  G.phase = 'over';
  const res = G.players.map((p) => ({ p, s: score(p.rolls).total }));
  const me = res[0];
  if (G.kind === 'net') return netFinish(res);
  if (G.kind === 'party') {
    ach('party'); sfx.win(); sfx.cheer(0.3);
    const order = res.slice().sort((a, b) => b.s - a.s);
    const r = await result({ kicker: T('Tiệc bowling', 'Bowling party'), title: order[0].p.name + T(' thắng!', ' wins!'), win: true, rows: order.map((o, i) => [(i + 1) + '. ' + o.p.name, String(o.s)]), buttons: [{ id: 'again', label: T('Chơi lại ▶', 'Play again ▶'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return r === 'again' ? start('party', { np: G.players.length }) : toMenu();
  }
  const s = me.s, isBest = s > P.best; if (isBest) P.best = s;
  Hub.saveScore(s, { mode: 'game' });
  if (s >= 200) ach('s200'); if (s === 300) ach('perfect');
  let coins = Math.round(s / 2 * DF.d.sc), win = true, title = isBest ? T('KỶ LỤC MỚI!', 'NEW BEST!') : T('Kết thúc', 'Game over'), stars = s >= 200 ? 3 : s >= 150 ? 2 : s >= 100 ? 1 : 0, kicker = T('Chơi tự do', 'Free play');
  if (G.kind === 'career') {
    const op = res[1]; win = s > op.s; kicker = T('Giải đấu · gặp ', 'Tournament · vs ') + op.p.name;
    title = win ? T('THẮNG!', 'YOU WIN!') : s === op.s ? T('Hoà', 'Tie') : T('Thua sát nút', 'Close defeat');
    if (win) { coins += 150 + G.lvl * 80; if (G.lvl >= P.beat) P.beat = G.lvl + 1; P.stars[G.lvl] = Math.max(P.stars[G.lvl] || 0, Math.max(1, stars)); if (G.lvl === OPP.length - 1) ach('champ'); }
    else stars = 0;
  }
  P.coins += coins; P.save();
  if (win) { sfx.win(); sfx.cheer(0.3); } else sfx.lose();
  const rows = res.map((o) => [o.p.name, String(o.s)]);
  const r = await result({ kicker, title, stars, win, big: String(s), sub: T('Kỷ lục: ', 'Best: ') + P.best, rows: G.kind === 'career' ? rows : [[T('Strike', 'Strikes'), String(me.p.rolls.filter((v, i) => v === 10).length)]], coins, buttons: G.kind === 'career' && win && G.lvl < OPP.length - 1 ? [{ id: 'next', label: T('Đối thủ tiếp ▶', 'Next opponent ▶'), primary: true }, { id: 'again', label: T('Đấu lại', 'Replay') }, { id: 'menu', label: 'Menu' }] : [{ id: 'again', label: T('Chơi lại ▶', 'Play again ▶'), primary: true }, { id: 'menu', label: 'Menu' }] });
  if (r === 'next') return start('career', { lvl: G.lvl + 1 });
  return r === 'again' ? start(G.kind, { lvl: G.lvl }) : toMenu();
}
async function finishChallenge() {
  G.phase = 'over';
  const c = G.chal, n = c.hits, th = G.kind === 'strike' ? [3, 5, 8] : [4, 6, 8], stars = th.filter((t) => n >= t).length;
  const key0 = G.kind; P.chal[key0] = Math.max(P.chal[key0] || 0, n);
  const coins = n * (G.kind === 'strike' ? 30 : 25); P.coins += coins; P.save();
  if (G.kind === 'spare' && stars >= 3) ach('spares');
  stars ? sfx.win() : sfx.lose();
  const r = await result({ kicker: G.kind === 'strike' ? T('Thử thách Strike', 'Strike challenge') : T('Thử thách cứu ki', 'Spare challenge'), title: n + '/10', stars, win: stars >= 2, sub: T('Kỷ lục: ', 'Best: ') + P.chal[key0] + '/10 · ⭐ ' + th.join(' / '), coins, buttons: [{ id: 'again', label: T('Thử lại ▶', 'Retry ▶'), primary: true }, { id: 'menu', label: 'Menu' }] });
  return r === 'again' ? start(G.kind) : toMenu();
}
// ---------- demo menu ----------
function demoTick(dt) {
  if (!demo || demo.t > 6) { demo = { ball: makeBall(rand(-0.1, 0.3), rand(-0.04, 0.02), 8.2, -0.7, BALLS[2]), pins: newRack(), t: 0, camZ: 6 }; }
  demo.t += dt; for (let i = 0; i < 4; i++) step(demo.ball, demo.pins, dt / 4);
}
// ---------- Vẽ 3D ----------
let PR = null;
function proj(cam, W, H) {
  const f = Math.min(W * 2.3, H * 1.75), hy = H * (ST.portrait ? 0.3 : 0.26);
  return {
    f, hy,
    p(x, y, z) { const d = Math.max(0.25, z - cam.z); return [W / 2 + (x - cam.x) * f / d, hy + (cam.h - y) * f / d, f / d]; }
  };
}
function quad(c, pr, x0, x1, z0, z1, y = 0, minD = 0.3, cz = 0) {
  z0 = Math.max(z0, cz + minD); if (z1 <= z0) return false;
  const a = pr.p(x0, y, z0), b = pr.p(x1, y, z0), d = pr.p(x1, y, z1), e = pr.p(x0, y, z1);
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); return true;
}
function render() {
  const c = ST.ctx, W = ST.W, H = ST.H; ST.reset();
  const th = curTheme();
  const S = mode === 'play' && G ? G : demo; if (!S) return;
  const cam = { x: 0, z: S.camZ, h: mode === 'play' ? G.camH : 0.95 };
  const pr = proj(cam, W, H); PR = pr;
  const [ox, oy] = FX.offset(); c.save(); c.translate(ox, oy);
  // tường & trần
  const g = c.createLinearGradient(0, 0, 0, pr.hy + 40); g.addColorStop(0, th.wall[1]); g.addColorStop(1, th.wall[0]); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (th.stars) { for (let i = 0; i < 60; i++) { const x = (i * 137.5) % W, y = (i * 71.3) % (pr.hy * 1.1); c.fillStyle = 'rgba(255,255,255,' + (0.3 + (i % 5) * 0.12) + ')'; c.fillRect(x, y, 2, 2); } }
  // dải đèn neon & bảng điểm treo
  const back = pr.p(0, 1.6, LANE.deck + 0.9), bw = 2.6 * back[2];
  c.save(); c.shadowColor = th.neon; c.shadowBlur = 20; c.strokeStyle = th.neon; c.lineWidth = 3; c.beginPath(); c.moveTo(0, back[1] - bw * 0.25); c.lineTo(W, back[1] - bw * 0.25); c.stroke(); c.restore();
  // làn bên cạnh (mờ)
  for (const off of [-1.9, 1.9, -3.8, 3.8]) drawLane(c, pr, cam, th, off, true);
  drawLane(c, pr, cam, th, 0, false);
  // ki & bóng theo chiều sâu
  const items = [];
  for (const p of S.pins) if (!p.gone) items.push({ z: p.z, f: () => drawPin(c, pr, p) });
  if (S.ball && !(S.ball.done && S.ball.z > LANE.deck)) items.push({ z: S.ball.z, f: () => drawBall(c, pr, S.ball, mode === 'play' ? cur().ball : BALLS[2]) });
  else if (mode === 'play' && (G.phase === 'pos' || G.phase === 'aim' || G.phase === 'power' || G.phase === 'ai')) items.push({ z: 0.2, f: () => { drawGuide(c, pr); drawBall(c, pr, { x: G.x0, z: 0.2, roll: G.t * 0.5, gutter: false }, cur().ball); } });
  items.sort((a, b) => b.z - a.z).forEach((it) => it.f());
  c.restore();
  if (mode === 'play') hud(c, W, H);
  FX.drawText(c);
  if (FX.flash) { c.fillStyle = 'rgba(255,240,200,' + FX.flash * 0.5 + ')'; c.fillRect(0, 0, W, H); }
}
function drawLane(c, pr, cam, th, off, dim) {
  const X = (x) => x + off, hz = cam.z;
  // sàn chuẩn bị
  c.fillStyle = dim ? shade(th.wood[1], -0.45) : shade(th.wood[0], 0.08); if (quad(c, pr, X(-0.95), X(0.95), -4.5, 0, 0, 0.3, hz)) c.fill();
  // rãnh
  for (const s of [-1, 1]) { c.fillStyle = dim ? '#1a1a22' : '#2a2a36'; if (quad(c, pr, X(s * LANE.half), X(s * (LANE.gutter + 0.1)), 0, LANE.deck, -0.02, 0.3, hz)) c.fill(); c.fillStyle = dim ? '#2a2a36' : '#4a4a5a'; if (quad(c, pr, X(s * (LANE.gutter + 0.1)), X(s * (LANE.gutter + 0.2)), 0, LANE.deck + 0.5, 0.06, 0.3, hz)) c.fill(); }
  // mặt đường băng gỗ
  const near = pr.p(X(0), 0, Math.max(0, hz + 0.3)), far = pr.p(X(0), 0, LANE.len);
  const lg = c.createLinearGradient(0, near[1], 0, far[1]); lg.addColorStop(0, dim ? shade(th.wood[1], -0.5) : th.wood[0]); lg.addColorStop(1, dim ? shade(th.wood[1], -0.6) : th.wood[1]);
  c.fillStyle = lg; if (quad(c, pr, X(-LANE.half), X(LANE.half), 0, LANE.len + 0.95, 0, 0.3, hz)) c.fill();
  if (dim) return;
  if (th.stripes) { for (let k = -2; k <= 2; k++) { c.fillStyle = ['rgba(255,120,40,.18)', 'rgba(255,200,60,.16)', 'rgba(63,224,192,.15)'][(k + 3) % 3]; if (quad(c, pr, k * 0.2 - 0.04, k * 0.2 + 0.04, 0, LANE.len, 0.001, 0.3, hz)) c.fill(); } }
  // vân ván gỗ
  c.strokeStyle = 'rgba(80,40,10,.18)'; c.lineWidth = 1;
  for (let k = -19; k <= 19; k += 2) { const x = k * LANE.half / 19.5, a = pr.p(x, 0, Math.max(0.01, hz + 0.3)), b = pr.p(x, 0, LANE.len); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
  // phản chiếu lớp dầu
  const og = c.createLinearGradient(0, near[1], 0, pr.p(0, 0, LANE.oil)[1]); og.addColorStop(0, 'rgba(255,255,255,.12)'); og.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = og; if (quad(c, pr, -LANE.half, LANE.half, 0, LANE.oil, 0.001, 0.3, hz)) c.fill();
  // vạch phạm lỗi, chấm & mũi tên
  c.fillStyle = '#1a1a24'; if (quad(c, pr, -LANE.half - 0.4, LANE.half + 0.4, -0.02, 0.02, 0.002, 0.3, hz)) c.fill();
  c.fillStyle = 'rgba(60,30,10,.75)';
  for (let k = -3; k <= 3; k++) { const x = k * 0.127, z = 4.6 + Math.abs(k) * 0.3; if (z < hz + 0.4) continue; const a = pr.p(x, 0.001, z + 0.3), b = pr.p(x - 0.03, 0.001, z), d = pr.p(x + 0.03, 0.001, z); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.fill(); }
  for (let k = -4; k <= 4; k++) { const z = 2.1; if (z < hz + 0.4) continue; const a = pr.p(k * 0.1, 0.001, z); c.beginPath(); c.arc(a[0], a[1], Math.max(1, 0.012 * a[2]), 0, TAU); c.fill(); }
  // sàn ki
  c.fillStyle = shade(th.wood[0], 0.12); if (quad(c, pr, -LANE.half, LANE.half, LANE.len - 0.4, LANE.deck, 0.001, 0.3, hz)) c.fill();
  for (const q of PIN_POS) { if (q.z < hz + 0.4) continue; const a = pr.p(q.x, 0.002, q.z); c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(a[0], a[1], 0.05 * a[2], 0.02 * a[2], 0, 0, TAU); c.fill(); }
  // hố & tấm che phía sau
  c.fillStyle = '#05050a'; if (quad(c, pr, -LANE.half - 0.2, LANE.half + 0.2, LANE.deck, LANE.deck + 0.9, -0.05, 0.3, hz)) c.fill();
  const tl = pr.p(-LANE.half - 0.25, 1.1, LANE.deck + 0.9), br = pr.p(LANE.half + 0.25, 0, LANE.deck + 0.9);
  const mg = c.createLinearGradient(0, tl[1], 0, br[1]); mg.addColorStop(0, th.wall[0]); mg.addColorStop(1, '#000'); c.fillStyle = mg; c.fillRect(tl[0], tl[1], br[0] - tl[0], br[1] - tl[1]);
  c.save(); c.shadowColor = th.neon; c.shadowBlur = 14; c.fillStyle = th.neon; c.font = '900 ' + Math.max(8, 0.16 * tl[2]) + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('★ STRIKE ★', (tl[0] + br[0]) / 2, tl[1] + (br[1] - tl[1]) * 0.32); c.restore();
  // đèn chiếu ki
  const sp = pr.p(0, 0, LANE.len + 0.4), rg = c.createRadialGradient(sp[0], sp[1], 0, sp[0], sp[1], 0.9 * sp[2]); rg.addColorStop(0, 'rgba(255,255,230,.35)'); rg.addColorStop(1, 'rgba(255,255,230,0)'); c.fillStyle = rg; c.beginPath(); c.ellipse(sp[0], sp[1], 0.9 * sp[2], 0.35 * sp[2], 0, 0, TAU); c.fill();
  // tường ngăn hai bên
  for (const s of [-1, 1]) { c.fillStyle = 'rgba(20,15,35,.9)'; const a = pr.p(s * (LANE.gutter + 0.2), 0.06, Math.max(0, hz + 0.3)), b = pr.p(s * (LANE.gutter + 0.2), 0.06, LANE.deck + 0.9), d = pr.p(s * (LANE.gutter + 0.2), 0.32, LANE.deck + 0.9), e = pr.p(s * (LANE.gutter + 0.2), 0.32, Math.max(LANE.len - 1, hz + 0.3)); if (LANE.deck + 0.9 > hz + 0.3) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill(); } }
}
function drawPin(c, pr, p) {
  const a = pr.p(p.x, 0, p.z), s = a[2], h = 0.38 * s, w = 0.121 * s;
  if (a[1] > ST.H + 50 || s < 1) return;
  c.save(); c.translate(a[0], a[1]);
  if (!p.up) { const dirx = Math.sin(p.fa); c.rotate(dirx * p.fall * 1.45); c.scale(1, 1 - p.fall * 0.78 * Math.abs(Math.cos(p.fa))); }
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 0, w * 0.6, w * 0.18, 0, 0, TAU); c.fill();
  const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, '#d8d8e0'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(1, '#a8a8b8'); c.fillStyle = g;
  c.beginPath(); c.moveTo(-w * 0.28, 0); c.bezierCurveTo(-w * 0.62, -h * 0.25, -w * 0.5, -h * 0.45, -w * 0.18, -h * 0.62); c.bezierCurveTo(-w * 0.12, -h * 0.72, -w * 0.3, -h * 0.9, 0, -h); c.bezierCurveTo(w * 0.3, -h * 0.9, w * 0.12, -h * 0.72, w * 0.18, -h * 0.62); c.bezierCurveTo(w * 0.5, -h * 0.45, w * 0.62, -h * 0.25, w * 0.28, 0); c.closePath(); c.fill();
  c.fillStyle = '#e8283a'; c.fillRect(-w * 0.2, -h * 0.71, w * 0.4, h * 0.035); c.fillRect(-w * 0.19, -h * 0.66, w * 0.38, h * 0.035);
  c.restore();
}
function drawBall(c, pr, b, B) {
  const y = b.gutter ? -0.03 : 0, a = pr.p(b.x, y + BALL_R, b.z), r = BALL_R * a[2];
  if (r < 0.5) return;
  const sh = pr.p(b.x, 0, b.z); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(sh[0], sh[1], r * 0.95, r * 0.3, 0, 0, TAU); c.fill();
  if (!b.gutter && b.z < LANE.oil) { c.globalAlpha = 0.18; c.fillStyle = B.col[0]; c.beginPath(); c.ellipse(a[0], sh[1] + r * 0.7, r * 0.8, r * 0.5, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
  const g = c.createRadialGradient(a[0] - r * 0.35, a[1] - r * 0.4, r * 0.1, a[0], a[1], r); g.addColorStop(0, shade(B.col[0], 0.45)); g.addColorStop(0.5, B.col[0]); g.addColorStop(1, B.col[1]);
  c.fillStyle = g; c.beginPath(); c.arc(a[0], a[1], r, 0, TAU); c.fill();
  if (B.swirl) { c.save(); c.beginPath(); c.arc(a[0], a[1], r, 0, TAU); c.clip(); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = r * 0.12; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(a[0] + Math.cos(b.roll + k * 2) * r * 0.3, a[1] + Math.sin(b.roll * 0.7 + k) * r * 0.3, r * (0.5 + k * 0.15), k, k + 2.2); c.stroke(); } c.restore(); }
  const ph = (b.roll || 0) % TAU, vis = Math.cos(ph);
  if (vis > -0.2) { c.fillStyle = 'rgba(10,10,20,.8)'; const hy = a[1] + Math.sin(ph) * r * 0.55; for (const [dx, dy] of [[-0.18, 0], [0.18, 0], [0, 0.3]]) { c.beginPath(); c.ellipse(a[0] + dx * r, hy + dy * r * vis, r * 0.09, r * 0.09 * Math.max(0.2, vis), 0, 0, TAU); c.fill(); } }
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(a[0] - r * 0.35, a[1] - r * 0.45, r * 0.22, r * 0.13, -0.5, 0, TAU); c.fill();
}
function drawGuide(c, pr) {
  if (!cur().human) return;
  const B = cur().ball, ang = G.phase === 'pos' ? 0 : G.aim, sim = makeBall(G.x0, ang, 8, G.spin, B);
  c.fillStyle = 'rgba(255,255,255,.75)';
  for (let k = 0; k < 120; k++) { for (let i = 0; i < 4; i++) step(sim, [], 1 / 240); if (sim.gutter || sim.z > (G.phase === 'pos' ? 9 : 13)) break; if (k % 3) continue; const a = pr.p(sim.x, 0.003, sim.z); c.globalAlpha = 0.85 - k / 150; c.beginPath(); c.arc(a[0], a[1], Math.max(1.5, 0.016 * a[2]), 0, TAU); c.fill(); }
  c.globalAlpha = 1;
}
function hud(c, W, H) {
  const u = ST.u, sa = Hub.safe || { t: 0, l: 0, r: 0, b: 0 }, top = 10 + sa.t, p = cur();
  // bảng điểm
  if (!G.chal) {
    const bw = Math.min(W - 80 - sa.l - sa.r, 560), fw = bw / 10.6, x0 = (W - bw) / 2 + 20, y0 = top, fh = 40 * u;
    const sc = score(p.rolls), ts = turnState(p.rolls);
    pill(c, x0 - 8, y0 - 4, bw + 16 - 20, fh + 26 * u, 'rgba(8,8,20,.6)');
    txt(c, (p.avatar ? p.avatar + ' ' : '') + p.name, x0, y0 + 8 * u, 11 * u, p.col, 'left', 900, false);
    txt(c, T('Tổng ', 'Total ') + sc.total, x0 + bw - 28, y0 + 8 * u, 11 * u, '#fff', 'right', 900, false);
    sc.frames.forEach((f, i) => {
      const x = x0 + i * fw * (i === 9 ? 1 : 1), w = i === 9 ? fw * 1.4 : fw, y = y0 + 18 * u, on = ts && ts.frame === i;
      c.fillStyle = on ? 'rgba(255,210,63,.25)' : 'rgba(255,255,255,.07)'; c.fillRect(x + 1, y, w - 2, fh); c.strokeStyle = on ? '#ffd23f' : 'rgba(255,255,255,.15)'; c.lineWidth = 1; c.strokeRect(x + 1, y, w - 2, fh);
      const m = marks(f); m.forEach((s, k) => { const n = m.length, cx = x + w - (n - k - 0.5) * Math.min(w / n, 16 * u) - 2; txt(c, s, cx, y + 10 * u, 11 * u, s === 'X' ? '#ffd23f' : s === '/' ? '#7dffb0' : '#fff', 'center', 900, false); });
      if (f.score != null) txt(c, String(f.score), x + w / 2, y + 28 * u, 12 * u, '#fff', 'center', 900, false);
    });
    if (G.players.length > 1) G.players.forEach((q, i) => { if (i === G.pi) return; const s = score(q.rolls).total; txt(c, q.name + ': ' + s, W - 14 - sa.r, y0 + fh + 40 * u + i * 16 * u, 11 * u, q.col, 'right', 800); });
  } else { pill(c, W / 2 - 90 * u, top, 180 * u, 34 * u); txt(c, (G.kind === 'strike' ? 'STRIKE ' : T('CỨU KI ', 'SPARES ')) + G.chal.hits + ' · ' + T('lượt ', 'ball ') + Math.min(G.chal.i + 1, 10) + '/10', W / 2, top + 17 * u, 13 * u, '#fff', 'center', 900, false); }
  // sơ đồ ki
  const md = 9 * u, mx = W - 18 - sa.r - md * 7, my = H * (ST.portrait ? 0.5 : 0.42);
  const now = new Set(standing(G.pins));
  for (const q of PIN_POS) { const x = mx + (q.x / 0.3048) * md * 2 + md * 3, y = my - ((q.z - LANE.len) / 0.2635) * md * 1.8; c.fillStyle = now.has(q.id) ? '#fff' : 'rgba(255,255,255,.15)'; c.beginPath(); c.arc(x, y, md * 0.7, 0, TAU); c.fill(); }
  // hướng dẫn
  if (p.human && mineP(p) && (G.phase === 'pos' || G.phase === 'aim' || G.phase === 'power')) {
    const by = G.chal ? top + 70 * u : top + 100 * u;
    const msg = G.phase === 'pos' ? (Hub.isTouch ? T('Kéo ngang để đứng · VUỐT LÊN để ném', 'Drag sideways to position · SWIPE UP to bowl') : T('← → đứng · ↑ ↓ xoáy · Space ngắm  (hoặc vuốt chuột lên)', '← → position · ↑ ↓ spin · Space to aim  (or swipe up with the mouse)')) : G.phase === 'aim' ? T('Space: chốt hướng', 'Space: lock direction') : T('Space: chốt lực', 'Space: lock power');
    txt(c, msg, W / 2, by, 14 * u, '#fff', 'center', 800);
    if (!Hub.isTouch) txt(c, T('Xoáy: ', 'Spin: ') + spinLabel(), W / 2, by + 22 * u, 13 * u, '#ffd23f', 'center', 900);
    if (G.phase === 'power') { const bw = Math.min(W * 0.5, 300), bh = 14 * u, bx = W / 2 - bw / 2, y = by + 40 * u; pill(c, bx - 3, y - 3, bw + 6, bh + 6, 'rgba(8,8,20,.6)'); const gg = c.createLinearGradient(bx, 0, bx + bw, 0); gg.addColorStop(0, '#2fd07a'); gg.addColorStop(0.7, '#ffd23f'); gg.addColorStop(1, '#ff4d2a'); c.fillStyle = gg; c.beginPath(); c.roundRect(bx, y, Math.max(bh, bw * G.pow), bh, bh / 2); c.fill(); }
  }
  if ((!p.human || !mineP(p)) && G.phase === 'ai') txt(c, (p.avatar || '') + ' ' + p.name + T(' đang ném…', ' is bowling…'), W / 2, H * 0.55, 18 * u, p.col, 'center', 900);
}
// ---------- Menu ----------
const TABS = [['career', 'Giải đấu', 'Tour'], ['chal', 'Thử thách', 'Challenges'], ['party', 'Nhiều người', 'Party']].concat(NETOK ? [['net', '🌐 Online', '🌐 Online']] : []).concat([['shop', 'Cửa hàng', 'Shop']]);
if (P.tab === 'net' && !NETOK) P.tab = 'career';
function menu() {
  mode = 'menu'; Hub.idle = true; show('menu'); $('back').hidden = true; touchEl.hidden = true;
  $('logo').textContent = T('BOWLING NGÔI SAO', 'STRIKE ALLEY');
  $('tag').textContent = T('Vuốt, móc bóng và hạ trọn 10 ki!', 'Swipe, hook it and drop all ten!');
  $('chips').innerHTML = '<span class="k-chip">' + coinSvg + fmt(P.coins) + '</span><span class="k-chip">🏆 ' + P.beat + '/' + OPP.length + '</span><span class="k-chip">🎳 ' + P.best + '</span>';
  $('tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" aria-pressed="' + (P.tab === t[0]) + '">' + T(t[1], t[2]) + '</button>').join('');
  let h = '';
  if (P.tab === 'career') {
    h += '<div class="k-grid">' + OPP.map((o, i) => { const open = i <= P.beat; return '<button class="k-card" data-lvl="' + i + '"' + (open ? '' : ' disabled') + '><span class="k-n">' + T('ĐỐI THỦ ', 'RIVAL ') + (i + 1) + '</span><b>' + o.avatar + ' ' + esc(T(o.name, o.name_en)) + '</b><small>' + (open ? T('Trình độ ', 'Skill ') + '★'.repeat(1 + Math.round(o.sk * 4)) : '🔒 ' + T('thắng đối thủ trước', 'beat previous rival')) + '</small>' + (open ? '<span class="k-stars">' + [0, 1, 2].map((q) => '<i class="k-st' + (q < (P.stars[i] || 0) ? ' on' : '') + '">★</i>').join('') + '</span>' : '') + '</button>'; }).join('') + '</div>';
    h += DF.html(T('đối thủ', 'opponents'));
    h += '<div class="k-row k-gorow"><button class="k-go alt" data-go="free">' + T('🎳 CHƠI TỰ DO', '🎳 FREE GAME') + '</button></div>';
  } else if (P.tab === 'chal') {
    h += '<div class="k-grid"><button class="k-card" data-go="strike"><span class="k-n">10 ' + T('LƯỢT', 'BALLS') + '</span><b>⚡ ' + T('Thử thách Strike', 'Strike challenge') + '</b><small>' + T('Kỷ lục ', 'Best ') + (P.chal.strike || 0) + '/10 · ⭐ 3/5/8</small></button><button class="k-card" data-go="spare"><span class="k-n">10 ' + T('THẾ KI', 'SETUPS') + '</span><b>🎯 ' + T('Cứu ki lẻ', 'Spare pickup') + '</b><small>' + T('Kỷ lục ', 'Best ') + (P.chal.spare || 0) + '/10 · ⭐ 4/6/8</small></button></div>';
  } else if (P.tab === 'party') {
    h += '<p class="k-note">' + T('2–4 người chơi chung một máy, lần lượt từng frame. Đưa máy cho người kế tiếp khi tới lượt!', '2–4 players share one device, frame by frame. Pass it on when it\'s their turn!') + '</p><div class="k-seg np">' + [2, 3, 4].map((n) => '<button data-np="' + n + '" aria-pressed="' + (P.np === n) + '">' + n + T(' người', ' players') + '</button>').join('') + '</div><div class="k-row k-gorow"><button class="k-go" data-go="party">' + T('▶ BẮT ĐẦU', '▶ START') + '</button></div>';
  } else if (P.tab === 'net') {
    if (!NET) h += '<p class="k-note">' + T('Chơi với bạn bè, mỗi người một máy (2–4 người). Tạo phòng rồi gửi mã hoặc link mời qua Zalo, Messenger… – hoặc nhập mã bạn gửi.', 'Play friends on their own devices (2–4 players). Create a room and share the code or invite link – or enter a friend\'s code.') + '</p><div class="k-row k-gorow"><button class="k-go" data-go="netlobby">🌐 ' + T('TẠO / VÀO PHÒNG', 'CREATE / JOIN ROOM') + '</button></div>';
    else h += '<p class="k-note">🌐 ' + T('Phòng ', 'Room ') + '<b>' + esc(NET.code) + '</b> · ' + T('10 frame, lần lượt từng người. Ai rời phòng thì máy ném thay.', '10 frames, taking turns. If someone leaves, the CPU bowls for them.') + '</p><div class="k-grid">' + [...Array(NET.n).keys()].map((q) => '<div class="k-card"><span class="k-n" style="color:' + NCOL[q] + '">● ' + (q === ME ? T('BẠN', 'YOU') : T('NGƯỜI ', 'PLAYER ') + (q + 1)) + '</span><b>' + esc(q === ME ? T('Bạn', 'You') : NET.names[q] || '?') + '</b><small>' + (nGone.has(q) ? T('Đã rời', 'Left') : nRdy.has(q) ? '✓ ' + T('Sẵn sàng', 'Ready') : T('Đang chờ…', 'Waiting…')) + (nK ? ' · ' + nWins[q] + ' 🏆' : '') + '</small></div>').join('') + '</div><div class="k-row k-gorow"><button class="k-go" data-go="netready"' + (nRdy.has(ME) ? ' disabled' : '') + '>' + (nRdy.has(ME) ? T('ĐANG CHỜ MỌI NGƯỜI…', 'WAITING FOR EVERYONE…') : '✋ ' + T('SẴN SÀNG', 'READY')) + '</button><button class="k-go alt" data-go="netleave">' + T('Rời phòng', 'Leave room') + '</button></div>';
  } else {
    h += '<p class="k-h">' + T('Bóng', 'Balls') + '</p><div class="k-shop">' + BALLS.map((b) => { const own = P.balls.includes(b.id), on = P.ball === b.id; return '<div class="k-item"><b><i class="bdot" style="--a:' + b.col[0] + ';--b:' + b.col[1] + '"></i>' + esc(T(b.name, b.name_en)) + '</b>' + (on ? '<button class="k-buy eq" disabled>' + T('Đang dùng', 'In use') + '</button>' : own ? '<button class="k-buy" data-ball="' + b.id + '">' + T('Dùng', 'Use') + '</button>' : '<button class="k-buy" data-ball="' + b.id + '"' + (P.coins < b.cost ? ' disabled' : '') + '>' + coinSvg + fmt(b.cost) + '</button>') + '<small>' + T('Nặng ', 'Weight ') + b.mass + ' kg · ' + T('độ móc ', 'hook ') + Math.round(b.hook * 100) + '%</small></div>'; }).join('') + '</div>';
    h += '<p class="k-h">' + T('Sân', 'Lanes') + '</p><div class="k-shop">' + THEMES.map((t) => { const own = P.themes.includes(t.id), on = P.theme === t.id; return '<div class="k-item"><b><i class="tdot" style="--a:' + t.wood[0] + ';--b:' + t.neon + '"></i>' + esc(T(t.name, t.name_en)) + '</b>' + (on ? '<button class="k-buy eq" disabled>' + T('Đang dùng', 'In use') + '</button>' : own ? '<button class="k-buy" data-theme="' + t.id + '">' + T('Dùng', 'Use') + '</button>' : '<button class="k-buy" data-theme="' + t.id + '"' + (P.coins < t.cost ? ' disabled' : '') + '>' + coinSvg + fmt(t.cost) + '</button>') + '</div>'; }).join('') + '</div>';
  }
  $('panel').innerHTML = h;
  $('note').innerHTML = Hub.isTouch ? T('Kéo ngang chọn chỗ đứng · ↶ ↷ chọn xoáy · vuốt lên để ném (vuốt nhanh = mạnh, vuốt cong = móc thêm)', 'Drag sideways to position · ↶ ↷ spin · swipe up to bowl (fast = power, curved = extra hook)') : T('<kbd>←</kbd><kbd>→</kbd> đứng · <kbd>↑</kbd><kbd>↓</kbd> xoáy · <kbd>Space</kbd> ngắm → lực · hoặc vuốt chuột lên', '<kbd>←</kbd><kbd>→</kbd> position · <kbd>↑</kbd><kbd>↓</kbd> spin · <kbd>Space</kbd> aim → power · or swipe up with the mouse');
}
DF.bind($('panel'), () => menu());
$('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; sfx.click(); P.tab = b.dataset.tab; P.save(); menu(); };
$('panel').onclick = (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; sfx.click(); const d = t.dataset;
  if (d.lvl != null) start('career', { lvl: +d.lvl });
  else if (d.go === 'free') start('free');
  else if (d.go === 'strike' || d.go === 'spare') start(d.go);
  else if (d.go === 'party') start('party', { np: P.np });
  else if (d.go === 'netlobby') Hub.net.lobby({ min: 2, max: 4, title: T('Bowling Ngôi Sao', 'Strike Alley'), mode: 'net' }).then((r) => { if (r) enterNet(r); }, () => {});
  else if (d.go === 'netready') netReady();
  else if (d.go === 'netleave') { leaveNet(); menu(); }
  else if (d.np) { P.np = +d.np; P.save(); menu(); }
  else if (d.ball) { const b = BALLS.find((q) => q.id === d.ball); if (!P.balls.includes(b.id)) { if (P.coins < b.cost) return; P.coins -= b.cost; P.balls.push(b.id); sfx.coin(); } P.ball = b.id; P.save(); menu(); }
  else if (d.theme) { const th = THEMES.find((q) => q.id === d.theme); if (!P.themes.includes(th.id)) { if (P.coins < th.cost) return; P.coins -= th.cost; P.themes.push(th.id); sfx.coin(); if (th.id === 'cosmic') ach('cosmic'); } P.theme = th.id; P.save(); menu(); }
};
function toMenu() { if (G && G.rollSnd) G.rollSnd.stop(); if (G && G.kind === 'net' && G.phase !== 'over') leaveNet(); closeResult(); FX.clear(); G = null; menu(); }
$('back').onclick = () => { sfx.click(); toMenu(); };
Hub.onBack(() => { if (mode === 'play') { toMenu(); return true; } return false; });
Hub.on('restart', () => { if (G && G.kind === 'net') { Hub.toast(T('Đang chơi online – không chơi lại giữa chừng được', 'Online game in progress'), 1500); return; } if (mode === 'play' && G) { const k = G.kind, o = { lvl: G.lvl, np: G.players.length }; if (G.rollSnd) G.rollSnd.stop(); start(k, o); } });
// ———— [w22] Online ————
function enterNet(r) { if (!r || NET === r) return; if (NET) leaveNet(); NET = r; ME = r.me; nK = 0; nRdy.clear(); nGone.clear(); nBall = {}; nWins = [0, 0, 0, 0]; nQ = {}; shotK = 0;
  r.on('msg', nMsg); r.on('leave', nLeave); r.on('back', nBack); r.on('close', nClose); if (mode === 'play') toMenu(); P.tab = 'net'; menu(); Hub.toast('🌐 ' + T('Đã vào phòng ', 'Joined room ') + r.code, 1500); }
function leaveNet() { const r = NET; if (!r) return; NET = null; nRdy.clear(); for (const [k, f] of [['msg', nMsg], ['leave', nLeave], ['back', nBack], ['close', nClose]]) try { r.off(k, f); } catch (e) { /* */ } try { r.close(); } catch (e) { /* */ } }
function netReady() { if (!NET || nRdy.has(ME) || mode === 'play') return; nRdy.add(ME); nBall[ME] = P.ball; NET.send({ t: 'again', ball: P.ball }); if (mode === 'menu' && P.tab === 'net') menu(); nTry(); }
function nTry() { if (!NET || nRunner() !== ME || mode === 'play') return; for (let q = 0; q < NET.n; q++) if (!nGone.has(q) && !nRdy.has(q)) return; const k = nK + 1; NET.send({ t: 'start', k, balls: nBall }); nStart(k, nBall); }
function nStart(k, balls) { nK = k; nBall = Object.assign({}, balls); nRdy.clear(); nQ = {}; shotK = 0; start('net'); G.pi = (k - 1) % NET.n; while (nGone.has(G.pi) && G.players.some((p) => p.human)) G.pi = (G.pi + 1) % NET.n; prepTurn(); FX.text(ST.W / 2, ST.H * 0.42, T('Lượt ', 'Turn: ') + cur().name, cur().col, 30 * ST.u, 1.6); }
function remoteThrow(q) { const p = cur(); G.x0 = q.a[0]; shotK = q.k + 1; G.ball = makeBall(q.a[0], q.a[1], q.a[2], q.a[3], p.ball); G.phase = 'roll'; G.t = 0; G.nres = null; G.rollSnd = sfx.loop('triangle', 260, false); sfx.thud(0.25); updateTouch(); }
function nMsg(d, from) { if (!NET || !d) return;
  if (d.t === 'again') { nRdy.add(from); nBall[from] = d.ball; if (mode === 'menu' && P.tab === 'net') menu(); nTry(); }
  else if (d.t === 'start') { if (d.k > nK) { closeResult(); nStart(d.k, d.balls); } }
  else if (d.t === 'thr') { if (G && G.kind === 'net' && d.k >= shotK) nQ[d.k] = d; }
  else if (d.t === 'res') { if (!G || G.kind !== 'net' || d.k !== shotK - 1) return; G.nres = d; if (G.phase === 'rwait') endRoll(); } }
function nLeave(seat) { if (!NET || nGone.has(seat)) return; nGone.add(seat); nRdy.delete(seat); Hub.toast('🤖 ' + T('Máy ném thay ', 'The CPU bowls for ') + (NET.names[seat] || '?'), 2200);
  if (G && G.kind === 'net' && G.phase !== 'over') { const p = G.players[seat]; p.human = false; p.avatar = '🤖'; if (G.pi === seat && (G.phase === 'pos' || G.phase === 'ai')) { G.phase = 'ai'; G.aiT = 0.9; } }
  if (mode === 'menu' && P.tab === 'net') menu(); nTry(); }
function nBack() { /* thông điệp được giao lại theo thứ tự sau khi kết nối lại */ }
function nClose() { if (!NET) return; for (let q = 0; q < NET.n; q++) if (q !== ME) nLeave(q); }
async function netFinish(res) { const order = res.slice().sort((a, b) => b.s - a.s), best = order[0].s, win = res.filter((o) => o.s === best).map((o) => o.p.seat); win.forEach((q) => { nWins[q]++; });
  const won = win.includes(ME); ach('party'); if (won) { sfx.win(); sfx.cheer(0.3); Hub.set('netWins', Hub.get('netWins', 0) + 1); } else sfx.lose();
  const r = await result({ kicker: '🌐 Online · ' + T('phòng ', 'room ') + (NET ? NET.code : ''), title: won ? (win.length > 1 ? T('Đồng hạng nhất!', 'Tied for 1st!') : T('Bạn thắng!', 'You win!')) : order[0].p.name + T(' thắng!', ' wins!'), win: won, rows: order.map((o, i) => [(i + 1) + '. ' + o.p.name, String(o.s)]), buttons: [{ id: 'again', label: T('Đấu lại ▶', 'Rematch ▶'), primary: true }, { id: 'menu', label: T('Rời phòng', 'Leave room') }] });
  if (G && G.rollSnd) G.rollSnd.stop(); FX.clear(); G = null;
  if (r === 'again' && NET && [...Array(NET.n).keys()].some((q) => q !== ME && !nGone.has(q))) { P.tab = 'net'; menu(); netReady(); } else { leaveNet(); P.tab = NETOK ? 'net' : P.tab; menu(); } }
if (NETOK) { Hub.on('netjoin', enterNet); if (Hub.net.room) setTimeout(() => enterNet(Hub.net.room), 0); }
run(update, render);
menu();
window.__t = { get mode() { return mode; }, get G() { return G; }, get net() { return NET; }, get shotK() { return shotK; }, get nWins() { return nWins; }, mine: () => !!G && mineP(cur()), score: (p) => score(p.rolls).total, P, start, menu, throwBall, netReady, ff(n) { for (let i = 0; i < n && G; i++) update(1 / 120); } };
