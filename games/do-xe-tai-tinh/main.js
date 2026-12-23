// Đỗ Xe Tài Tình – lái xe nhìn từ trên, đỗ chính xác vào ô: lùi chuồng, song song, ô chéo, gara hẹp, lượn cọc. Cảm biến lùi, 30 màn, 4 mẫu xe, 2 người tranh một chỗ đỗ.
import { Hub, T, $, clamp, tbSize, TB_EDGE, TB_EDGE_R, TB_BOT, lerp, rand, TAU, fmt, makeStage, sprite, key, hit, pad, padHit, touchKeys, sfx, fx as makeFx, txt, pill, shade, store, difficulty, ach, esc, show, coinSvg, result, closeResult, run } from './kit.js';
import { createOnline, Interp, num, lerpAng } from './net2p.js';
import { CAR, MODELS, stepCar, corners, obbHit, circleHit, carBox, parkedIn, precision, level, LEVELS, starsFor, KIND_NAME } from './logic.js';

const ST = makeStage($('cv'));
const FX = makeFx();
const PAINTS = ['#ffd23f', '#ff4d6d', '#3fa9ff', '#2fd07a', '#b06bff', '#ff8a1f', '#f4f4f4', '#1b1b25'];
const P = store('prog', { coins: 0, stars: {}, best: {}, model: 'sedan', models: ['sedan'], paint: 0, tab: 'levels', streak: 0 });
const curModel = () => MODELS.find((m) => m.id === P.model) || MODELS[0];
const ICON = { l: '<svg viewBox="0 0 24 24"><path d="M15 4 6 12l9 8z"/></svg>', r: '<svg viewBox="0 0 24 24"><path d="M9 4l9 8-9 8z"/></svg>' };
// ---------- nhập liệu ----------
const touchEl = $('touch');
const TK = touchKeys(touchEl);
function buildTouch(humans) {
  if (!Hub.isTouch) { touchEl.hidden = true; return; }
  touchEl.hidden = false;
  const s = tbSize(ST.W, ST.H, humans === 2), sb = humans === 2 ? 'calc(14px + var(--hub-sa-b,0px))' : TB_BOT;
  const b = (k, lab, css, cl = '') => '<div class="k-tb ' + cl + '" data-k="' + k + '" style="--s:' + s + 'px;' + css + '">' + lab + '</div>';
  const G1 = T('TIẾN', 'DRIVE'), R1 = T('LÙI', 'REV');
  let h = '';
  if (humans === 1) { const sg = Math.round(s * 1.15), sv = Math.round(s * 0.86); h = b('l', ICON.l, 'left:' + TB_EDGE + ';bottom:' + sb) + b('r', ICON.r, 'left:calc(' + TB_EDGE + ' + ' + (s + 12) + 'px);bottom:' + sb) + b('g', G1, 'right:' + TB_EDGE_R + ';bottom:' + sb + ';--s:' + sg + 'px;background:rgba(47,208,122,.4)') + b('v', R1, 'right:calc(' + TB_EDGE_R + ' + ' + Math.round(sg * 0.62) + 'px);bottom:calc(' + sb + ' + ' + (sg + 12) + 'px);--s:' + sv + 'px;background:rgba(255,77,77,.4)'); }
  else if (ST.portrait) {
    const tp = 'calc(14px + var(--hub-sa-t,0px))';
    h = b('l', ICON.l, 'left:14px;bottom:' + sb) + b('r', ICON.r, 'left:' + (s + 22) + 'px;bottom:' + sb) + b('g', G1, 'right:' + (s + 22) + 'px;bottom:' + sb + ';background:rgba(47,208,122,.36);font-size:' + Math.round(s * 0.17) + 'px') + b('v', R1, 'right:14px;bottom:' + sb + ';background:rgba(255,77,77,.36);font-size:' + Math.round(s * 0.17) + 'px');
    h += b('l2', ICON.l, 'right:14px;top:' + tp + ';transform:rotate(180deg)', 'p2') + b('r2', ICON.r, 'right:' + (s + 22) + 'px;top:' + tp + ';transform:rotate(180deg)', 'p2') + b('g2', G1, 'left:' + (s + 22) + 'px;top:' + tp + ';transform:rotate(180deg);background:rgba(47,208,122,.36);font-size:' + Math.round(s * 0.17) + 'px', 'p2') + b('v2', R1, 'left:14px;top:' + tp + ';transform:rotate(180deg);background:rgba(255,77,77,.36);font-size:' + Math.round(s * 0.17) + 'px', 'p2');
  } else {
    h = b('l', ICON.l, 'left:calc(12px + var(--hub-sa-l,0px));bottom:' + sb) + b('r', ICON.r, 'left:calc(' + (s + 20) + 'px + var(--hub-sa-l,0px));bottom:' + sb) + b('g', G1, 'left:calc(' + (s + 20) + 'px + var(--hub-sa-l,0px));bottom:calc(' + (s + 24) + 'px + var(--hub-sa-b,0px));background:rgba(47,208,122,.36);font-size:' + Math.round(s * 0.17) + 'px') + b('v', R1, 'left:calc(12px + var(--hub-sa-l,0px));bottom:calc(' + (s + 24) + 'px + var(--hub-sa-b,0px));background:rgba(255,77,77,.36);font-size:' + Math.round(s * 0.17) + 'px');
    h += b('l2', ICON.l, 'right:calc(' + (s + 20) + 'px + var(--hub-sa-r,0px));bottom:' + sb, 'p2') + b('r2', ICON.r, 'right:calc(12px + var(--hub-sa-r,0px));bottom:' + sb, 'p2') + b('g2', G1, 'right:calc(' + (s + 20) + 'px + var(--hub-sa-r,0px));bottom:calc(' + (s + 24) + 'px + var(--hub-sa-b,0px));background:rgba(47,208,122,.36);font-size:' + Math.round(s * 0.17) + 'px', 'p2') + b('v2', R1, 'right:calc(12px + var(--hub-sa-r,0px));bottom:calc(' + (s + 24) + 'px + var(--hub-sa-b,0px));background:rgba(255,77,77,.36);font-size:' + Math.round(s * 0.17) + 'px', 'p2');
  }
  touchEl.innerHTML = h;
}
function inputOf(i, humans) {
  let steer = 0, gas = 0, rev = 0; const g = pad(i);
  const sfx2 = i ? '2' : '';
  if (humans === 1) { if (key('ArrowLeft', 'KeyA')) steer -= 1; if (key('ArrowRight', 'KeyD')) steer += 1; if (key('ArrowUp', 'KeyW')) gas = 1; if (key('ArrowDown', 'KeyS', 'Space')) rev = 1; }
  else if (i === 0) { if (key('KeyA')) steer -= 1; if (key('KeyD')) steer += 1; if (key('KeyW')) gas = 1; if (key('KeyS')) rev = 1; }
  else { if (key('ArrowLeft')) steer -= 1; if (key('ArrowRight')) steer += 1; if (key('ArrowUp')) gas = 1; if (key('ArrowDown')) rev = 1; }
  if (TK['l' + sfx2]) steer -= 1; if (TK['r' + sfx2]) steer += 1; if (TK['g' + sfx2]) gas = 1; if (TK['v' + sfx2]) rev = 1;
  if (g) { if (Math.abs(g.x) > 0.15) steer = g.x; if (g.rt > 0.1 || g.a) gas = Math.max(g.rt, g.a ? 1 : 0); if (g.lt > 0.1 || g.b) rev = Math.max(g.lt, g.b ? 1 : 0); }
  return { steer: clamp(steer, -1, 1), gas, rev };
}
// ---------- màn chơi ----------
let mode = 'menu', G = null;
function start(n, humans = 1, net = false) {
  closeResult(); FX.clear();
  const L = level(n), cars = [];
  for (let i = 0; i < humans; i++) { const M = humans === 2 ? MODELS[0] : curModel(); cars.push({ x: L.start.x, y: L.start.y + (humans === 2 ? (i ? 2.6 : -2.6) : 0), h: L.start.h, v: 0, steer: 0, C: M.C, col: humans === 2 ? (i ? '#3fa9ff' : '#ff4d6d') : PAINTS[P.paint], pi: i, hits: 0, hitCd: 0, parkT: 0, done: false, skids: [], sense: 0, beepT: 0, name: humans === 2 ? T('Người ', 'Player ') + (i + 1) : T('Bạn', 'You') }); }
  if (net) cars.forEach((c, i) => { c.col = NCOL[i]; c.name = NET.realName(i); c.tag = i === NET.me ? T('Bạn', 'You') : NET.realName(i); c.remote = i !== NET.me; c.pi = c.remote ? 1 : 0; });
  G = { n, L, cars, humans, net, t: 0, phase: 'ready', readyT: 1.2, cones: L.cones.map((c) => ({ ...c, vx: 0, vy: 0, down: false, a: 0 })), alarms: [], doneT: 0, di: humans === 1 ? DF.i : 1 };
  mode = 'play'; Hub.idle = false; show(null); $('back').hidden = humans === 2 && ST.portrait && Hub.isTouch;
  buildTouch(net ? 1 : humans); Hub.started();
  if (net) { $('back').hidden = true; netI.clear(); netSendT = 0; }
}
// w21: độ khó – Dễ: không giới hạn; Thường: giới hạn 3× thời gian chuẩn; Khó: 2× chuẩn & va 3 lần là trượt; Ác mộng: 1.5× chuẩn & va 1 lần là trượt
const DF = difficulty(), TLIM = [0, 3, 2, 1.5], MAXH = [99, 99, 3, 1];
function failCheck() {
  if (!G || G.humans !== 1 || G.phase !== 'play') return;
  const c = G.cars[0], lim = TLIM[G.di] * G.L.par, why = lim && G.t > lim ? T('Hết giờ!', 'Out of time!') : c.hits >= MAXH[G.di] ? T('Va chạm quá nhiều!', 'Too many bumps!') : null;
  if (!why) return;
  G.phase = 'fail'; sfx.lose(); FX.shake = 8; FX.text(ST.W / 2, ST.H * 0.3, why, '#ff7a7a', 32 * ST.u, 1.6);
  const L = G.L; setTimeout(async () => { if (!G || G.L !== L || G.phase !== 'fail') return; const r = await result({ kicker: T('Màn ', 'Level ') + (L.n + 1) + ' · ' + DF.label(G.di), title: why, win: false, rows: [[T('Thời gian', 'Time'), G.t.toFixed(1) + ' s' + (lim ? ' / ' + lim.toFixed(0) + ' s' : '')], [T('Va chạm', 'Bumps'), c.hits + (MAXH[G.di] < 99 ? ' / ' + MAXH[G.di] : '')]], buttons: [{ id: 'again', label: T('Thử lại', 'Retry'), primary: true }, { id: 'menu', label: 'Menu' }] }); if (r === 'again') start(L.n); else toMenu(); }, 1100);
}
function update(dt) {
  FX.update(dt);
  if (mode !== 'play' || !G) { demoTick(dt); return; }
  G.t += dt;
  if (G.phase === 'ready') { G.readyT -= dt; if (G.readyT <= 0) { G.phase = 'play'; G.t = 0; sfx.beep(true); } }
  for (const c of G.cars) stepOne(c, dt);
  failCheck();
  // xe – xe
  if (G.net) { netTick(dt); }
  else if (G.cars.length === 2) { const [a, b] = G.cars, A = carBox(a, a.C), B = carBox(b, b.C), h = obbHit(A, B); if (h) { a.x += h.nx * h.depth / 2; a.y += h.ny * h.depth / 2; b.x -= h.nx * h.depth / 2; b.y -= h.ny * h.depth / 2; const rv = Math.abs(a.v) + Math.abs(b.v); a.v *= -0.3; b.v *= -0.3; if (rv > 1 && a.hitCd <= 0) { a.hitCd = b.hitCd = 0.5; crash(a, rv); } } }
  for (const k of G.cones) { if (!k.vx && !k.vy) continue; k.x += k.vx * dt; k.y += k.vy * dt; const f = Math.exp(-3 * dt); k.vx *= f; k.vy *= f; k.a += dt * 6 * Math.hypot(k.vx, k.vy); if (Math.hypot(k.vx, k.vy) < 0.05) k.vx = k.vy = 0; }
  for (const a of G.alarms) a.t -= dt; G.alarms = G.alarms.filter((a) => a.t > 0);
  if (G.phase === 'done') { G.doneT += dt; if (G.doneT > 1.2 && !G.shown) { G.shown = true; finish(); } }
}
function stepOne(c, dt) {
  c.hitCd -= dt;
  if (c.remote) return netRemote(c);
  const inp = G.phase === 'play' && !c.done ? (c.auto ? c.auto(c) : inputOf(c.pi, G.net ? 1 : G.humans)) : { steer: 0, gas: 0, rev: 0 };
  const pv = c.v; stepCar(c, inp, dt, c.C);
  // vệt phanh
  if (Math.abs(pv - c.v) > 6 * dt && Math.abs(pv) > 2.5) { const b = carBox(c, c.C), cs = corners(b); c.skids.push([cs[0], cs[3]]); if (c.skids.length > 120) c.skids.shift(); if (!c.skidSnd) { c.skidSnd = 1; sfx.noise(0.25, 0.08, 1800, 2); } } else c.skidSnd = 0;
  // va chạm
  const box = carBox(c, c.C);
  for (const o of G.L.obs) {
    const h = obbHit(box, o); if (!h) continue;
    c.x += h.nx * h.depth; c.y += h.ny * h.depth; box.x += h.nx * h.depth; box.y += h.ny * h.depth;
    const sp = Math.abs(c.v); c.v *= -0.25;
    if (sp > 0.5 && c.hitCd <= 0) { c.hitCd = 0.6; crash(c, sp); if (o.t === 'car') G.alarms.push({ o, t: 2.2 }); }
  }
  for (const k of G.cones) {
    const h = circleHit(box, k.x, k.y, k.r); if (!h) continue;
    if (!k.down) { k.down = true; c.hits++; sfx.tone(400, 0.1, 'square', 0.1, 200); FX.text(...toScreen(k.x, k.y), T('Đổ nón!', 'Cone!'), '#ffb35a', 15 * ST.u, 0.8); }
    k.vx = -h.nx * Math.abs(c.v) * 1.2 + rand(-0.5, 0.5); k.vy = -h.ny * Math.abs(c.v) * 1.2 + rand(-0.5, 0.5); k.x -= h.nx * h.depth; k.y -= h.ny * h.depth;
  }
  // cảm biến đỗ xe
  c.sense = 0;
  if (Math.abs(c.v) < 3.5 && !c.done) { for (const [m, lv] of [[0.35, 3], [0.75, 2], [1.3, 1]]) { const bb = { ...box, w: box.w + m * 2, h: box.h + m * 0.8 }; if (G.L.obs.some((o) => o.t !== 'wall' || true ? obbHit(bb, o) : false)) { c.sense = lv; } else break; } }
  if (c.sense && Math.abs(c.v) > 0.05 && c.pi === 0) { c.beepT -= dt; if (c.beepT <= 0) { sfx.tone(c.sense === 3 ? 1760 : 1320, 0.05, 'sine', 0.06); c.beepT = [0, 0.45, 0.22, 0.09][c.sense]; } }
  // đỗ
  if (!c.done && G.phase === 'play') {
    if (parkedIn(c, G.L.spot, c.C) && Math.abs(c.v) < 0.35) { c.parkT += dt; if (c.parkT >= 1) parkDone(c); }
    else c.parkT = Math.max(0, c.parkT - dt * 2);
  }
}
function crash(c, sp) { c.hits++; FX.shake = Math.min(12, 3 + sp * 2); sfx.crash(Math.min(0.5, 0.15 + sp * 0.06)); sfx.tone(120, 0.2, 'square', 0.1, 60); const [x, y] = toScreen(c.x, c.y); FX.burst(x, y, 10, ['#fff', '#ccd', '#ffd23f'], 120, 0.4, 3); }
function parkDone(c) {
  if (G.net) { c.done = true; c.time = G.t; c.v = 0; sfx.win(); FX.flash = 0.25; FX.text(ST.W / 2, ST.H * 0.3, T('ĐÃ ĐỖ!', 'PARKED!'), '#7dffb0', 32 * ST.u, 1.6); netPark(NET.me, c.time, c.hits); return; }
  c.done = true; c.time = G.t; c.prec = precision(c, G.L.spot, c.C); c.v = 0;
  sfx.win(); FX.flash = 0.25; const [x, y] = toScreen(G.L.spot.x, G.L.spot.y); FX.burst(x, y, 40, ['#ffd23f', '#2fd07a', '#fff'], 220, 1, 4, 120);
  FX.text(ST.W / 2, ST.H * 0.3, G.humans === 2 ? c.name + T(' đỗ trước!', ' parked first!') : T('ĐỖ HOÀN HẢO!', 'PARKED!'), '#7dffb0', 32 * ST.u, 1.6);
  G.phase = 'done'; G.winner = c;
}
async function finish() {
  const c = G.winner, L = G.L;
  if (G.humans === 2) {
    ach('duo'); sfx.cheer(0.3);
    const r = await result({ kicker: T('Màn ', 'Level ') + (L.n + 1) + ' · ' + T(KIND_NAME[L.kind][0], KIND_NAME[L.kind][1]), title: c.name + T(' THẮNG!', ' WINS!'), win: true, rows: G.cars.map((q) => [q.name, (q.done ? q.time.toFixed(1) + ' s' : '–') + ' · ' + q.hits + ' ✖']), buttons: [{ id: 'next', label: T('Màn khác ▶', 'Another lot ▶'), primary: true }, { id: 'again', label: T('Đấu lại', 'Rematch') }, { id: 'menu', label: 'Menu' }] });
    return r === 'next' ? start(Math.floor(Math.random() * LEVELS), 2) : r === 'again' ? start(L.n, 2) : toMenu();
  }
  const st = starsFor(c.time, c.hits, L.par), prev = P.stars[L.n] || 0;
  if (st > prev) P.stars[L.n] = st;
  if (!P.best[L.n] || c.time < P.best[L.n]) P.best[L.n] = +c.time.toFixed(2);
  const coins = Math.round((30 + st * 20 + Math.round(c.prec * 30) + (prev ? 0 : 40)) * DF.d.sc);
  P.coins += coins; P.streak = c.hits === 0 ? P.streak + 1 : 0; P.save();
  const total = Object.values(P.stars).reduce((s, v) => s + v, 0);
  Hub.saveScore(total, { mode: 'stars' });
  ach('first'); if (st === 3) ach('perfect'); if (L.kind === 'parallel' && st === 3) ach('parallel'); if (L.kind === 'garage') ach('garage'); if (P.streak >= 5) ach('clean5');
  const done = Object.keys(P.stars).length; if (done >= 15) ach('half'); if (done >= LEVELS) ach('all');
  const r = await result({ kicker: T('Màn ', 'Level ') + (L.n + 1) + ' · ' + T(KIND_NAME[L.kind][0], KIND_NAME[L.kind][1]), title: st === 3 ? T('TÀI XẾ ĐỈNH!', 'PRO DRIVER!') : T('Đã đỗ!', 'Parked!'), stars: st, win: st >= 2, rows: [[T('Thời gian', 'Time'), c.time.toFixed(1) + ' s (' + T('chuẩn ', 'par ') + L.par + ' s)'], [T('Va chạm', 'Bumps'), String(c.hits)], [T('Độ chính xác', 'Precision'), Math.round(c.prec * 100) + '%']], coins, buttons: [{ id: 'next', label: L.n + 1 < LEVELS ? T('Màn tiếp ▶', 'Next level ▶') : T('Chơi lại', 'Replay'), primary: true }, { id: 'again', label: T('Thử lại', 'Retry') }, { id: 'menu', label: 'Menu' }] });
  if (r === 'next') start(Math.min(LEVELS - 1, L.n + 1)); else if (r === 'again') start(L.n); else toMenu();
}
// ---------- demo ----------
let demo = null;
function demoTick(dt) { if (!demo) demo = { L: level(2), t: 0 }; demo.t += dt; }
// ---------- vẽ ----------
let V = { ppm: 10, cx: 0, cy: 0, rot: false };
function layout(W, H) { const rot = ST.portrait, tw = rot ? 25 : 41, th = rot ? 41 : 25; const ppm = Math.min(W / tw, H / th); V = { ppm, cx: W / 2, cy: H / 2, rot }; }
function toScreen(x, y) { const wx = (x - 20) * V.ppm, wy = (y - 12) * V.ppm; return V.rot ? [V.cx - wy, V.cy + wx] : [V.cx + wx, V.cy + wy]; }
let lotSp = null;
function lotSprite(L) {
  const key0 = L.n + ':' + V.ppm.toFixed(2);
  if (lotSp && lotSp.key === key0) return lotSp;
  const ppm = V.ppm, w = 40 * ppm, h = 24 * ppm;
  lotSp = sprite(w, h, (c) => {
    c.scale(ppm, ppm);
    const g = c.createLinearGradient(0, 0, 40, 24); g.addColorStop(0, '#4a4d58'); g.addColorStop(1, '#3a3d48'); c.fillStyle = g; c.fillRect(0, 0, 40, 24);
    // hạt nhựa đường
    for (let i = 0; i < 2600; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)'; c.fillRect(Math.random() * 40, Math.random() * 24, 0.08, 0.08); }
    // vết dầu, vết nứt
    for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(10,10,20,.18)'; c.beginPath(); c.ellipse(3 + Math.random() * 34, 3 + Math.random() * 18, 0.6 + Math.random(), 0.4 + Math.random() * 0.6, Math.random() * 3, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(20,20,30,.35)'; c.lineWidth = 0.05; for (let i = 0; i < 5; i++) { let x = Math.random() * 40, y = Math.random() * 24; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 2; y += (Math.random() - 0.5) * 2; c.lineTo(x, y); } c.stroke(); }
    // vạch ô đỗ
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.12;
    for (const s of L.stalls) { c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.beginPath(); c.moveTo(-s.w / 2, -s.h / 2); c.lineTo(s.w / 2, -s.h / 2); c.moveTo(-s.w / 2, s.h / 2); c.lineTo(s.w / 2, s.h / 2); c.moveTo(s.w / 2, -s.h / 2); c.lineTo(s.w / 2, s.h / 2); c.stroke(); c.restore(); }
    if (L.kind === 'parallel') { c.fillStyle = '#9a9aa8'; c.fillRect(0, 22.2, 40, 1.8); c.fillStyle = '#c8c8d0'; c.fillRect(0, 22.2, 40, 0.25); for (let x = 2; x < 40; x += 5) { c.fillStyle = '#2a2a33'; c.fillRect(x, 22.6, 0.25, 0.25); } c.strokeStyle = 'rgba(255,255,255,.7)'; c.setLineDash([1, 1]); c.beginPath(); c.moveTo(0, 19.8); c.lineTo(40, 19.8); c.stroke(); c.setLineDash([]); c.strokeStyle = 'rgba(255,210,63,.8)'; c.lineWidth = 0.15; c.setLineDash([2, 1.5]); c.beginPath(); c.moveTo(0, 12); c.lineTo(40, 12); c.stroke(); c.setLineDash([]); }
    else { c.strokeStyle = 'rgba(255,210,63,.55)'; c.lineWidth = 0.15; c.setLineDash([2, 1.5]); c.beginPath(); c.moveTo(1, 12); c.lineTo(39, 12); c.stroke(); c.setLineDash([]); for (let x = 6; x < 36; x += 8) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(x, 11.2); c.lineTo(x + 1.2, 12); c.lineTo(x, 12.8); c.lineTo(x + 0.35, 12); c.fill(); } }
  });
  lotSp.key = key0; return lotSp;
}
function render() {
  const c = ST.ctx, W = ST.W, H = ST.H; ST.reset();
  layout(W, H);
  c.fillStyle = '#2f6a3a'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const x = (i * 97.3) % W, y = (i * 53.7) % H; c.fillStyle = 'rgba(30,80,40,.5)'; c.beginPath(); c.arc(x, y, 14 + (i % 5) * 4, 0, TAU); c.fill(); }
  const L = mode === 'play' && G ? G.L : demo ? demo.L : null; if (!L) return;
  const [ox, oy] = FX.offset(); c.save(); c.translate(ox, oy);
  c.save(); c.translate(V.cx, V.cy); if (V.rot) c.rotate(Math.PI / 2); c.translate(-20 * V.ppm, -12 * V.ppm);
  const sp = lotSprite(L); c.drawImage(sp, 0, 0, sp.w, sp.h);
  c.scale(V.ppm, V.ppm);
  // vệt phanh
  if (G) for (const car of G.cars) { c.strokeStyle = 'rgba(15,15,20,.35)'; c.lineWidth = 0.22; for (const [a, b] of car.skids) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } }
  drawSpot(c, L.spot);
  for (const o of L.obs) drawObs(c, o);
  const cones = G ? G.cones : L.cones; for (const k of cones) drawCone(c, k);
  if (G) for (const car of G.cars) drawCar(c, car);
  else { const t = demo.t % 8; drawCar(c, { x: 4 + t * 3, y: 11 + Math.sin(t) * 0.5, h: Math.cos(t) * 0.1, steer: Math.sin(t) * 0.3, v: 3, C: CAR, col: PAINTS[P.paint], pi: 0 }); }
  c.restore();
  c.restore();
  if (mode === 'play' && G) hud(c, W, H);
  FX.drawText(c);
  if (FX.flash) { c.fillStyle = 'rgba(255,255,255,' + FX.flash * 0.5 + ')'; c.fillRect(0, 0, W, H); }
}
function drawSpot(c, s) {
  const t = performance.now() / 1000;
  c.save(); c.translate(s.x, s.y); c.rotate(s.a);
  c.fillStyle = 'rgba(47,208,122,' + (0.16 + Math.sin(t * 3) * 0.06) + ')'; c.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
  c.strokeStyle = '#7dffb0'; c.lineWidth = 0.14; c.setLineDash([0.6, 0.4]); c.lineDashOffset = -t * 1.5; c.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h); c.setLineDash([]);
  c.fillStyle = 'rgba(125,255,176,.85)'; c.font = '900 1.4px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.save(); c.rotate(-s.a + (V.rot ? -Math.PI / 2 : 0)); c.fillText('P', 0, 0); c.restore();
  if (s.dir) { c.fillStyle = 'rgba(125,255,176,.7)'; const d = s.dir; c.beginPath(); c.moveTo(d * s.w * 0.38, 0); c.lineTo(d * s.w * 0.22, -0.5); c.lineTo(d * s.w * 0.22, 0.5); c.fill(); }
  c.restore();
}
function drawObs(c, o) {
  const al = G && G.alarms.find((a) => a.o === o);
  c.save(); c.translate(o.x, o.y); c.rotate(o.a);
  if (o.t === 'car') drawCarBody(c, o.w, o.h, o.col, false, 0, al ? Math.sin(al.t * 20) > 0 : false);
  else if (o.t === 'wall') { c.fillStyle = '#8a8a96'; c.fillRect(-o.w / 2, -o.h / 2, o.w, o.h); c.fillStyle = '#a8a8b4'; c.fillRect(-o.w / 2, -o.h / 2, o.w, Math.min(0.25, o.h * 0.3)); c.strokeStyle = 'rgba(0,0,0,.15)'; c.lineWidth = 0.05; for (let x = -o.w / 2; x < o.w / 2; x += 1) { c.beginPath(); c.moveTo(x, -o.h / 2); c.lineTo(x, o.h / 2); c.stroke(); } }
  else if (o.t === 'plant') { c.fillStyle = '#8a6a4a'; c.fillRect(-o.w / 2, -o.h / 2, o.w, o.h); c.fillStyle = '#3f9a4a'; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(-o.w / 2 + 0.45 + k * (o.w - 0.9) / 3, 0, 0.55, 0, TAU); c.fill(); } c.fillStyle = '#5ab85a'; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(-o.w / 2 + 0.35 + k * (o.w - 0.9) / 3, -0.12, 0.28, 0, TAU); c.fill(); } }
  c.restore();
}
function drawCarBody(c, L, Wd, col, mine, steer, flash) {
  // bánh xe
  // w21: bóng đổ mềm 2 lớp dưới gầm
  c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.roundRect(-L / 2 + 0.05, -Wd / 2 + 0.05, L + 0.35, Wd + 0.35, 0.75); c.fill();
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.roundRect(-L / 2 + 0.12, -Wd / 2 + 0.16, L, Wd, 0.5); c.fill();
  for (const [x, y, f] of [[L * 0.3, -Wd / 2, 1], [L * 0.3, Wd / 2, 1], [-L * 0.3, -Wd / 2, 0], [-L * 0.3, Wd / 2, 0]]) { c.save(); c.translate(x, y); if (f) c.rotate(steer); c.fillStyle = '#141418'; c.beginPath(); c.roundRect(-0.38, -0.15, 0.76, 0.3, 0.1); c.fill(); c.fillStyle = '#7d828c'; c.fillRect(-0.14, -0.15, 0.28, 0.3); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-0.3, -0.15, 0.6, 0.06); c.restore(); }
  const g = c.createLinearGradient(0, -Wd / 2, 0, Wd / 2); g.addColorStop(0, shade(col, 0.25)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.25));
  c.fillStyle = g; c.beginPath(); c.roundRect(-L / 2, -Wd / 2, L, Wd, 0.55); c.fill();
  c.strokeStyle = shade(col, -0.45); c.lineWidth = 0.07; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 0.05; c.beginPath(); c.roundRect(-L / 2 + 0.12, -Wd / 2 + 0.1, L - 0.24, Wd - 0.2, 0.45); c.stroke();
  // kính & mui
  c.fillStyle = 'rgba(20,30,50,.85)'; c.beginPath(); c.roundRect(L * 0.05, -Wd * 0.4, L * 0.2, Wd * 0.8, 0.15); c.fill(); c.beginPath(); c.roundRect(-L * 0.36, -Wd * 0.38, L * 0.13, Wd * 0.76, 0.12); c.fill();
  c.fillStyle = shade(col, 0.12); c.beginPath(); c.roundRect(-L * 0.23, -Wd * 0.4, L * 0.28, Wd * 0.8, 0.12); c.fill();
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(-L * 0.2, -Wd * 0.35, L * 0.22, Wd * 0.12);
  // gương
  c.fillStyle = shade(col, -0.2); c.fillRect(L * 0.08, -Wd / 2 - 0.12, 0.22, 0.14); c.fillRect(L * 0.08, Wd / 2 - 0.02, 0.22, 0.14);
  // đèn
  c.fillStyle = flash ? '#ffcf3f' : '#fff6c8'; c.fillRect(L / 2 - 0.12, -Wd * 0.42, 0.12, 0.34); c.fillRect(L / 2 - 0.12, Wd * 0.08, 0.12, 0.34);
  c.fillStyle = flash ? '#ff9a1f' : '#c8283a'; c.fillRect(-L / 2, -Wd * 0.42, 0.1, 0.34); c.fillRect(-L / 2, Wd * 0.08, 0.1, 0.34);
  if (mine) { c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(-L / 2 + 0.2, -0.12, L - 0.5, 0.08); c.fillRect(-L / 2 + 0.2, 0.04, L - 0.5, 0.08); }
}
function drawCar(c, car) {
  const C = car.C, b = carBox(car, C);
  c.save(); c.translate(b.x, b.y); c.rotate(b.a);
  // đèn pha / đèn lùi
  if (car.v < -0.1) { const g = c.createLinearGradient(-C.L / 2, 0, -C.L / 2 - 3, 0); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-C.L / 2, -C.W * 0.4); c.lineTo(-C.L / 2 - 3, -C.W * 0.8); c.lineTo(-C.L / 2 - 3, C.W * 0.8); c.lineTo(-C.L / 2, C.W * 0.4); c.fill(); }
  drawCarBody(c, C.L, C.W, car.col, true, car.steer || 0, false);
  if (car.v < -0.1) { c.fillStyle = '#fff'; c.fillRect(-C.L / 2, -C.W * 0.12, 0.1, 0.24); }
  // cảm biến
  if (car.sense) { const col = ['', '#2fd07a', '#ffd23f', '#ff4d4d'][car.sense]; c.strokeStyle = col; c.lineWidth = 0.12; for (let k = 0; k < car.sense; k++) { const off = 0.4 + k * 0.3; c.beginPath(); c.arc(C.L / 2 - 0.6, 0, 0.6 + off, -0.7, 0.7); c.stroke(); c.beginPath(); c.arc(-C.L / 2 + 0.6, 0, 0.6 + off, Math.PI - 0.7, Math.PI + 0.7); c.stroke(); } }
  c.restore();
  if (car.parkT > 0 && !car.done) { const [x, y] = [b.x, b.y]; c.strokeStyle = '#7dffb0'; c.lineWidth = 0.25; c.beginPath(); c.arc(x, y, 1.3, -Math.PI / 2, -Math.PI / 2 + TAU * car.parkT); c.stroke(); }
  if (G && G.humans === 2) { c.save(); c.translate(b.x, b.y); if (V.rot) c.rotate(-Math.PI / 2); c.fillStyle = car.col; c.font = '900 0.9px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(car.tag || 'P' + (car.pi + 1), 0, -1.7); c.restore(); }
}
function drawCone(c, k) {
  c.save(); c.translate(k.x, k.y); c.rotate(k.a);
  if (k.down) { c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(-0.45, -0.2); c.lineTo(0.45, -0.08); c.lineTo(0.45, 0.08); c.lineTo(-0.45, 0.2); c.fill(); c.fillStyle = '#fff'; c.fillRect(-0.05, -0.15, 0.15, 0.3); }
  else { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-0.4, -0.4, 0.85, 0.85); c.fillStyle = '#ff7a1a'; c.fillRect(-0.4, -0.4, 0.8, 0.8); c.fillStyle = '#ffa04a'; c.beginPath(); c.arc(0, 0, 0.3, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 0.08; c.beginPath(); c.arc(0, 0, 0.2, 0, TAU); c.stroke(); c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(0, 0, 0.1, 0, TAU); c.fill(); }
  c.restore();
}
function carIcon(m, col) { const w = Math.round(m.C.L * 7), h = Math.round(m.C.W * 7); return '<svg class="ci" viewBox="0 0 36 16" width="36" height="16" aria-hidden="true"><rect x="' + (18 - w / 2) + '" y="' + (8 - h / 2) + '" width="' + w + '" height="' + h + '" rx="3.5" fill="' + col + '"/><rect x="' + (18 + w * 0.05) + '" y="' + (8 - h / 2 + 2) + '" width="' + w * 0.18 + '" height="' + (h - 4) + '" rx="1.5" fill="#1b2a3a"/><rect x="' + (18 - w * 0.33) + '" y="' + (8 - h / 2 + 2) + '" width="' + w * 0.14 + '" height="' + (h - 4) + '" rx="1.5" fill="#1b2a3a"/></svg>'; }
function hud(c, W, H) {
  const u = ST.u, sa = Hub.safe || { t: 0, l: 0, r: 0 }, L = G.L, top = 10 + sa.t, lx = 62 + sa.l;
  if (G.humans === 1) {
    const car = G.cars[0];
    pill(c, lx, top, 200 * u, 52 * u);
    txt(c, T('Màn ', 'Level ') + (L.n + 1) + ' · ' + T(KIND_NAME[L.kind][0], KIND_NAME[L.kind][1]), lx + 12 * u, top + 18 * u, 12 * u, '#fff', 'left', 900, false);
    txt(c, '⏱ ' + G.t.toFixed(1) + 's / ' + (G.humans === 1 && TLIM[G.di] ? (TLIM[G.di] * L.par).toFixed(0) + 's ⛔' : L.par + 's') + '   ✖ ' + car.hits + (G.humans === 1 && MAXH[G.di] < 99 ? '/' + MAXH[G.di] : ''), lx + 12 * u, top + 38 * u, 12 * u, G.t > L.par ? '#ffb0b0' : '#bfe9ff', 'left', 800, false);
    const gear = car.v < -0.1 ? 'R' : car.v > 0.1 ? 'D' : 'N';
    pill(c, W - 70 * u - sa.r, top, 56 * u, 52 * u); txt(c, gear, W - 42 * u - sa.r, top + 22 * u, 22 * u, gear === 'R' ? '#ff8a8a' : '#7dffb0', 'center', 900, false); txt(c, Math.abs(car.v * 3.6).toFixed(0) + ' km/h', W - 42 * u - sa.r, top + 42 * u, 9 * u, '#dfe6ff', 'center', 800, false);
    if (L.n < 3 && G.t < 6) txt(c, L.spot.dir === -1 ? T('Lùi xe vào ô xanh (đuôi xe vào trước)', 'Reverse into the green bay (tail first)') : T('Lái xe nằm gọn trong ô xanh rồi dừng lại', 'Park fully inside the green bay and stop'), W / 2, H - (Hub.isTouch ? 130 : 22) * u, 14 * u, '#fff', 'center', 800);
  } else { const mid = ST.portrait && Hub.isTouch, ty = mid ? H / 2 - 15 * u : top, tx = mid ? W / 2 - 135 * u : lx; G.cars.forEach((car, i) => { pill(c, tx + i * 140 * u, ty, 130 * u, 30 * u, i ? 'rgba(63,169,255,.55)' : 'rgba(255,77,109,.55)'); txt(c, car.name + ' ✖' + car.hits, tx + i * 140 * u + 65 * u, ty + 15 * u, 12 * u, '#fff', 'center', 900, false); }); }
  if (G.phase === 'ready') txt(c, T('Sẵn sàng…', 'Ready…'), W / 2, H * 0.4, 30 * u, '#fff', 'center', 900);
}
// ---------- Menu ----------
const TABS = [['levels', 'Màn chơi', 'Levels'], ['duo', '2 người', '2 players']].concat(Hub.net && Hub.net.supported ? [['net', '🌐 Online', '🌐 Online']] : []).concat([['garage', 'Gara', 'Garage']]);
function menu() {
  mode = 'menu'; Hub.idle = true; show('menu'); $('back').hidden = true; touchEl.hidden = true;
  $('logo').textContent = T('ĐỖ XE TÀI TÌNH', 'PARK PRO');
  $('tag').textContent = T('Lùi chuồng, đỗ song song, vào gara hẹp – không một vết xước!', 'Reverse bays, parallel parks, tight garages – not a scratch!');
  const total = Object.values(P.stars).reduce((s, v) => s + v, 0);
  $('chips').innerHTML = '<span class="k-chip">' + coinSvg + fmt(P.coins) + '</span><span class="k-chip">★ ' + total + '/' + LEVELS * 3 + '</span>';
  $('tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" aria-pressed="' + (P.tab === t[0]) + '">' + T(t[1], t[2]) + '</button>').join('');
  let h = '';
  if (P.tab === 'levels') {
    const open = (n) => n === 0 || P.stars[n - 1] || P.stars[n];
    h += '<div class="lv">' + Array.from({ length: LEVELS }, (_, n) => { const L = level(n), o = open(n); return '<button class="lvb" data-lv="' + n + '"' + (o ? '' : ' disabled') + '><b>' + (n + 1) + '</b><small>' + (o ? esc(T(KIND_NAME[L.kind][0], KIND_NAME[L.kind][1])) : '🔒') + '</small><span>' + [0, 1, 2].map((q) => '<i class="' + (q < (P.stars[n] || 0) ? 'on' : '') + '">★</i>').join('') + '</span></button>'; }).join('') + '</div>';
    h += DF.html(T('giới hạn giờ & va chạm', 'time & bump limits'));
  } else if (P.tab === 'duo') {
    h += '<p class="k-note">' + T('Hai xe cùng một bãi, tranh MỘT chỗ đỗ duy nhất – ai đỗ gọn trước thắng! Va chạm thoải mái… nhưng mỗi cú va đều được đếm.', 'Two cars, one lot, ONE free space – whoever parks cleanly first wins! Bump all you like… every hit is counted.') + '</p><div class="k-row k-gorow"><button class="k-go" data-go="duo">' + T('▶ TRANH CHỖ ĐỖ', '▶ RACE FOR THE SPOT') + '</button></div>';
  } else if (P.tab === 'net') {
    h += '<p class="k-note">' + T('Tranh MỘT chỗ đỗ với bạn bè, mỗi người lái xe của mình trên máy mình – ai đỗ gọn trước thắng! Va chạm được, mỗi cú va đều được đếm.', 'Race a friend for ONE free space, each driving on their own device – whoever parks cleanly first wins! Bumps are counted.') + '</p><div class="k-row k-gorow"><button class="k-go" data-go="netlobby">🌐 ' + T('TẠO / VÀO PHÒNG', 'CREATE / JOIN ROOM') + '</button></div>';
  } else {
    h += '<div class="k-shop">' + MODELS.map((m) => { const own = P.models.includes(m.id), on = P.model === m.id; return '<div class="k-item"><b>' + carIcon(m, PAINTS[P.paint]) + ' ' + esc(T(m.name, m.name_en)) + '</b>' + (on ? '<button class="k-buy eq" disabled>' + T('Đang lái', 'Driving') + '</button>' : own ? '<button class="k-buy" data-m="' + m.id + '">' + T('Chọn', 'Use') + '</button>' : '<button class="k-buy" data-m="' + m.id + '"' + (P.coins < m.cost ? ' disabled' : '') + '>' + coinSvg + fmt(m.cost) + '</button>') + '<small>' + m.C.L + ' × ' + m.C.W + ' m · ' + T('góc lái ', 'steering ') + Math.round(m.C.maxSteer * 57) + '°</small></div>'; }).join('') + '</div>';
    h += '<p class="k-h">' + T('Màu sơn', 'Paint') + '</p><div class="paints">' + PAINTS.map((p, i) => '<button class="pt" data-p="' + i + '" aria-pressed="' + (P.paint === i) + '" style="--c:' + p + '" aria-label="' + T('Màu ', 'Paint ') + (i + 1) + '"></button>').join('') + '</div>';
  }
  $('panel').innerHTML = h;
  $('note').innerHTML = Hub.isTouch ? T('◀ ▶ đánh lái · TIẾN / LÙI (giữ). Cảm biến kêu càng dồn khi càng gần vật cản.', '◀ ▶ steer · hold DRIVE / REV. The sensor beeps faster as you get close.') : T('<kbd>←</kbd><kbd>→</kbd> đánh lái · <kbd>↑</kbd> tiến · <kbd>↓</kbd> lùi/phanh · 2 người: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> và phím mũi tên', '<kbd>←</kbd><kbd>→</kbd> steer · <kbd>↑</kbd> drive · <kbd>↓</kbd> reverse/brake · 2P: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> and arrows');
}
DF.bind($('panel'), () => menu());
$('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; sfx.click(); P.tab = b.dataset.tab; P.save(); menu(); };
$('panel').onclick = (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; sfx.click(); const d = t.dataset;
  if (d.lv != null) start(+d.lv);
  else if (d.go === 'duo') start(Math.floor(Math.random() * LEVELS), 2);
  else if (d.go === 'netlobby') NET.open();
  else if (d.m) { const m = MODELS.find((q) => q.id === d.m); if (!P.models.includes(m.id)) { if (P.coins < m.cost) return; P.coins -= m.cost; P.models.push(m.id); sfx.coin(); if (m.id === 'suv') ach('suv'); } P.model = m.id; P.save(); menu(); }
  else if (d.p != null) { P.paint = +d.p; P.save(); menu(); }
};
function toMenu() { if (G && G.net && NET.playing) NET.leave(true); closeResult(); FX.clear(); G = null; menu(); }
$('back').onclick = () => { sfx.click(); toMenu(); };
Hub.onBack(() => { if (mode === 'play') { toMenu(); return true; } return false; });
Hub.on('restart', () => { if (G && G.net) { if (NET.playing) Hub.toast(T('Đang đấu online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } if (mode === 'play' && G) start(G.n, G.humans); });
// ---------- [w25] Online: mỗi máy tự lái xe của mình (không trễ), gửi vị trí ~25 lần/giây; xe bạn vẽ theo nội suy.
// Va chạm xe–xe: mỗi máy chỉ đẩy xe của mình. Ai đỗ xong báo chủ phòng; chủ phòng chọn người đỗ trước (theo đồng hồ chủ phòng).
const NCOL = ['#ff4d6d', '#3fa9ff'];
const netI = new Interp(); let netSendT = 0, netWinner = -1;
const NET = createOnline({
  title: T('Đỗ Xe Tài Tình', 'Park Pro'), kind: 'rt', colors: NCOL, hud: { pos: 'top', off: 12 },
  hint: T('Một bãi, MỘT chỗ trống – ai đỗ gọn trước thắng! Bạn lái xe của mình như chơi một người.', 'One lot, ONE free space – park cleanly first to win! You drive your own car like single player.'),
  onEnter: () => { P.tab = 'net'; P.save(); if (G) { closeResult(); FX.clear(); G = null; } menu(); },
  onStart: (m) => { netWinner = -1; start(Math.floor(m.rnd() * LEVELS), 2, true); },
  onMsg: (d) => {
    if (!G || !G.net) return;
    if (d.t === 'c') netI.push(+d.at || 0, { x: num(d.x, -20, 60), y: num(d.y, -20, 50), h: num(d.h, -100, 100), v: num(d.v, -20, 20), s: num(d.s, -1, 1), hits: d.k | 0, pt: num(d.p, 0, 1), dn: !!d.d });
    else if (d.t === 'pk' && NET.host) netPark(NET.them, num(d.time, 0, 9999), d.k | 0);
  },
  onEnd: () => { if (G) G.phase = 'done'; G && (G.shown = true); },
  onOppGone: () => { if (G) { G.phase = 'done'; G.shown = true; } },
  onExit: () => toMenu()
});
function netMine() { return G.cars[NET.me]; }
function netTick(dt) {
  const me = netMine(), op = G.cars[NET.them];
  netSendT -= dt; if (netSendT <= 0 && NET.playing) { netSendT = 0.04; NET.send({ t: 'c', at: +NET.hostNow().toFixed(1), x: +me.x.toFixed(3), y: +me.y.toFixed(3), h: +me.h.toFixed(3), v: +me.v.toFixed(2), s: +(me.steer || 0).toFixed(2), k: me.hits, p: +me.parkT.toFixed(2), d: me.done ? 1 : 0 }); }
  // xe mình va xe bạn: chỉ đẩy xe mình
  const A = carBox(me, me.C), B = carBox(op, op.C), h = obbHit(A, B);
  if (h) { const sg = NET.me === 0 ? 1 : -1; me.x += sg * h.nx * h.depth; me.y += sg * h.ny * h.depth; const rv = Math.abs(me.v) + Math.abs(op.v); me.v *= -0.3; if (rv > 1 && me.hitCd <= 0) { me.hitCd = 0.5; crash(me, rv); } }
  if (NET.host && G.phase === 'play' && G.t > 180 && netWinner < 0) { netWinner = -2; NET.finish({ win: -1, lines: [T('Hết 3 phút, chưa ai đỗ được', '3 minutes up, nobody parked')] }); }
}
function netRemote(c) {
  const f = netI.at(NET.renderT()); if (!f) return;
  const a = f.a, b = f.b, k = Math.min(1, f.f);
  c.x = a.x + (b.x - a.x) * k; c.y = a.y + (b.y - a.y) * k; c.h = lerpAng(a.h, b.h, k); c.v = b.v; c.steer = b.s; c.hits = b.hits; c.parkT = b.pt; c.done = b.dn;
}
function netPark(seat, time, hits) {
  if (!NET.host) { NET.send({ t: 'pk', time, k: hits }); return; }
  if (netWinner !== -1 || !G) return; netWinner = seat;
  const cs = G.cars; cs[seat].hits = hits;
  NET.finish({ win: seat, lines: [NET.realName(seat) + T(' đỗ trước · ', ' parked first · ') + time.toFixed(1) + ' s', T('Va chạm: ', 'Bumps: ') + cs[0].hits + ' – ' + cs[1].hits, T('Màn ', 'Level ') + (G.L.n + 1) + ' · ' + T(KIND_NAME[G.L.kind][0], KIND_NAME[G.L.kind][1])] });
}
run(update, render);
menu();
window.__t = { NET, get mode() { return mode; }, get G() { return G; }, P, start, menu, ff(n) { for (let i = 0; i < n && G && mode === 'play'; i++) update(1 / 120); }, teleport() { const c = G.cars[G.net ? NET.me : 0], s = G.L.spot; c.h = s.a + (s.dir === -1 ? Math.PI : 0); c.x = s.x - Math.cos(c.h) * (c.C.wb / 2 - 0.05); c.y = s.y - Math.sin(c.h) * (c.C.wb / 2 - 0.05); c.v = 0; } };
