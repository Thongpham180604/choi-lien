// Ván Trượt Lòng Chảo – lấy đà trong lòng chảo, bay khỏi thành ván làm flip, grab, lộn vòng; 6 công viên 30 mục tiêu, 5 ván, 2 người lần lượt.
import { Hub, T, $, clamp, tbSize, TB_EDGE, TB_EDGE_R, TB_BOT, lerp, rand, TAU, fmt, seeded, makeStage, sprite, key, hit, pad, padHit, touchKeys, sfx, fx as makeFx, txt, pill, shade, store, difficulty, ach, esc, show, coinSvg, result, closeResult, run } from './kit.js';
import { Net2P, lerp as nl, lerpAng } from './net2p.js';
import { F, R, V, G, PX_M, L, COPING, surf, FLIPS, GRABS, spinN, spinPts, landOk, variety, BOARDS, PARKS, parkNeed, goalText } from './logic.js';

const ST = makeStage($('cv'));
const FX = makeFx();
const P = store('prog', { coins: 0, goals: {}, best: {}, board: 0, park: 0, tab: 'career', duoPark: 0, outfit: 0 });
const OUTFITS = [['#ff5d73', '#2a3a6a', '#ffd36b'], ['#3fc2ff', '#1f2a40', '#ff8a1f'], ['#7bed6b', '#30304a', '#ffffff'], ['#ffd23f', '#4a2a1a', '#e6262e'], ['#b06bff', '#1a1a2a', '#33e0ff']];
const goalDone = (pi, gi) => !!(P.goals[pi] && P.goals[pi][gi]);
const totGoals = () => Object.values(P.goals).reduce((a, g) => a + Object.keys(g).length, 0);
// ---------- Bối cảnh ----------
const bgCache = {};
function backdrop(pi, w, h) {
  const k = pi + ':' + w + 'x' + h; if (bgCache[k]) return bgCache[k];
  for (const kk in bgCache) delete bgCache[kk];
  const pk = PARKS[pi], r = seeded(pi * 71 + 3);
  return (bgCache[k] = sprite(w, h, (c) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, pk.sky[0]); g.addColorStop(1, pk.sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const night = pk.id === 'neon' || pk.id === 'lava';
    if (night) for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')'; c.fillRect(r() * w, r() * h * 0.6, 1.5, 1.5); }
    const sx = w * 0.78, sy = h * (night ? 0.18 : 0.26), sr = Math.min(w, h) * 0.07;
    const sg = c.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 4); sg.addColorStop(0, night ? 'rgba(255,230,240,.6)' : 'rgba(255,250,220,.8)'); sg.addColorStop(1, 'rgba(255,250,220,0)'); c.fillStyle = sg; c.fillRect(0, 0, w, h);
    c.fillStyle = night ? '#ffe6f0' : '#fffbe6'; c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.fill();
    const base = h * 0.72;
    const ridge = (col, y0, amp, n) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); let y = y0; for (let i = 0; i <= n; i++) { y = clamp(y + (r() - 0.5) * amp, y0 - amp, y0 + amp * 0.5); c.lineTo(i * w / n, y); } c.lineTo(w, h); c.fill(); };
    if (pk.id === 'yard') { ridge('#8cc0a0', base - 60, 60, 12); ridge('#5f9a62', base - 10, 30, 20); for (let i = 0; i < 8; i++) { const x = r() * w, y = base - 20; c.fillStyle = '#3f7a4a'; c.beginPath(); c.arc(x, y - 30, 30 + r() * 20, 0, TAU); c.fill(); c.fillStyle = '#5a3a22'; c.fillRect(x - 4, y - 10, 8, 30); } c.fillStyle = '#c9a06a'; for (let x = 0; x < w; x += 18) c.fillRect(x, base + 10, 10, 50); c.fillRect(0, base + 18, w, 6); }
    else if (pk.id === 'beach') { c.fillStyle = '#3a8ac0'; c.fillRect(0, base - 40, w, 80); c.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 30; i++) c.fillRect(r() * w, base - 40 + r() * 70, 20 + r() * 30, 2); c.fillStyle = '#f0d090'; c.fillRect(0, base + 30, w, h); for (let i = 0; i < 5; i++) { const x = r() * w; c.strokeStyle = '#6a4a2a'; c.lineWidth = 7; c.beginPath(); c.moveTo(x, base + 40); c.quadraticCurveTo(x - 10, base - 40, x + 10, base - 110); c.stroke(); c.fillStyle = '#2a8a4a'; for (let k = 0; k < 6; k++) { c.save(); c.translate(x + 10, base - 110); c.rotate(-Math.PI + k * 0.6); c.beginPath(); c.ellipse(30, 0, 34, 8, 0.3, 0, TAU); c.fill(); c.restore(); } } }
    else if (pk.id === 'roof') { for (let i = 0; i < 22; i++) { const bw = 40 + r() * 90, bh = 80 + r() * 260, x = r() * w; c.fillStyle = r() < 0.5 ? '#3a4a7a' : '#4a5a8a'; c.fillRect(x, base - bh, bw, bh + 100); c.fillStyle = 'rgba(255,230,160,.45)'; for (let yy = base - bh + 10; yy < base; yy += 18) for (let xx = x + 6; xx < x + bw - 8; xx += 14) if (r() < 0.4) c.fillRect(xx, yy, 7, 9); } }
    else if (pk.id === 'neon') { for (let i = 0; i < 24; i++) { const bw = 40 + r() * 80, bh = 100 + r() * 250, x = r() * w; c.fillStyle = '#140e2a'; c.fillRect(x, base - bh, bw, bh + 100); const nc = r() < 0.5 ? '#ff3df2' : '#33e0ff'; c.fillStyle = nc; c.globalAlpha = 0.8; c.fillRect(x, base - bh, bw, 3); c.globalAlpha = 0.35; for (let yy = base - bh + 12; yy < base; yy += 16) for (let xx = x + 5; xx < x + bw - 6; xx += 12) if (r() < 0.35) c.fillRect(xx, yy, 6, 7); c.globalAlpha = 1; } }
    else if (pk.id === 'snow') { ridge('#aab8e0', base - 160, 120, 8); c.fillStyle = 'rgba(255,255,255,.9)'; ridge('#e8eeff', base - 60, 60, 14); for (let i = 0; i < 14; i++) { const x = r() * w, y = base - 10 - r() * 30; c.fillStyle = '#2a5a4a'; c.beginPath(); c.moveTo(x, y - 60); c.lineTo(x + 20, y); c.lineTo(x - 20, y); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - 60); c.lineTo(x + 8, y - 36); c.lineTo(x - 8, y - 36); c.fill(); } }
    else { ridge('#3a1010', base - 140, 120, 8); c.fillStyle = '#ff6a2a'; c.beginPath(); c.moveTo(w * 0.3, base - 200); c.lineTo(w * 0.36, base - 250); c.lineTo(w * 0.4, base - 205); c.fill(); const lg = c.createRadialGradient(w * 0.36, base - 240, 5, w * 0.36, base - 240, 160); lg.addColorStop(0, 'rgba(255,140,40,.6)'); lg.addColorStop(1, 'rgba(255,80,20,0)'); c.fillStyle = lg; c.fillRect(0, 0, w, h); ridge('#2a0a0a', base - 30, 50, 16); }
  }));
}
// ---------- Vẽ người trượt ----------
function drawBoard(c, b, flipA, spinA) {
  const sy = Math.cos(flipA), sx = Math.cos(spinA);
  c.save(); c.scale(sx || 0.05, 1);
  c.fillStyle = '#222'; for (const wx of [-17, 17]) { c.beginPath(); c.arc(wx, 4 * sy, 3.6, 0, TAU); c.fill(); }
  c.fillStyle = sy > 0 ? b.grip : b.deck; c.beginPath(); c.roundRect(-28, -3 * Math.abs(sy) - 0.5, 56, Math.max(1.5, 6 * Math.abs(sy)), 3); c.fill();
  if (sy <= 0) { c.fillStyle = b.art; c.fillRect(-10, -1, 20, 2); }
  c.fillStyle = b.deck; c.fillRect(-28, -1.5 * Math.abs(sy), 56, 1.6);
  c.restore();
}
function drawSkater(c, sk, board, outfit) {
  const [shirt, pants, helm] = OUTFITS[outfit] || OUTFITS[0];
  const cr = sk.crouch, bail = sk.bail > 0;
  c.save(); c.translate(sk.dx, sk.dy); c.rotate(sk.drawA); c.scale(sk.face, 1);
  if (bail) { // ngã: nằm sõng soài
    c.rotate(Math.PI / 2 * Math.min(1, (1.6 - sk.bail) * 3));
  }
  // ván
  let flipA = 0, spinA = 0;
  if (sk.flip) { const k = sk.flip.t / sk.flip.d; if (sk.flip.id === 'kick' || sk.flip.id === 'heel') flipA = k * TAU * (sk.flip.id === 'kick' ? 1 : -1); else if (sk.flip.id === 'tre') { flipA = k * TAU; spinA = k * TAU; } else if (sk.flip.id === 'imp') flipA = k * TAU; else flipA = k * TAU * 2; }
  const boardY = sk.flip ? -14 - Math.sin((sk.flip.t / sk.flip.d) * Math.PI) * 18 : 0;
  c.save(); c.translate(0, boardY); if (sk.flip && sk.flip.id === 'imp') c.rotate(Math.sin(sk.flip.t / sk.flip.d * Math.PI) * 0.6); drawBoard(c, board, flipA, spinA); c.restore();
  if (bail) c.translate(0, -2);
  const legH = 34 - cr * 12 - (sk.grab ? 10 : 0) - (sk.flip ? 8 : 0), hipY = -6 - legH, shY = hipY - 26 + cr * 3;
  const lean = sk.grab ? 0.2 : 0;
  // chân
  c.strokeStyle = pants; c.lineWidth = 8; c.lineCap = 'round'; c.lineJoin = 'round';
  const kneeOut = 10 + cr * 8 + (sk.grab ? 8 : 0);
  c.beginPath(); c.moveTo(-13, -5 + boardY * 0.8); c.lineTo(-10 - kneeOut * 0.5, (hipY - 5) / 2 - 2); c.lineTo(-4, hipY); c.stroke();
  c.beginPath(); c.moveTo(13, -5 + boardY * 0.8); c.lineTo(10 + kneeOut * 0.3, (hipY - 5) / 2); c.lineTo(4, hipY); c.stroke();
  c.fillStyle = '#f4f4f4'; c.beginPath(); c.roundRect(-19, -8 + boardY * 0.8, 12, 5, 2); c.roundRect(7, -8 + boardY * 0.8, 12, 5, 2); c.fill();
  // thân
  c.save(); c.translate(0, hipY); c.rotate(lean);
  c.fillStyle = shirt; c.beginPath(); c.roundRect(-9, shY - hipY - 2, 18, hipY - shY + 6, 6); c.fill();
  c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-9, shY - hipY + 6, 18, 3);
  // tay
  c.strokeStyle = shirt; c.lineWidth = 6;
  const ay = shY - hipY + 4;
  if (sk.grab) { c.beginPath(); c.moveTo(4, ay); c.lineTo(14, ay + 18); c.lineTo(sk.grab.id === 'nose' ? 22 : sk.grab.id === 'tail' ? -20 : 6, -hipY - 2 + boardY); c.stroke(); c.beginPath(); c.moveTo(-4, ay); c.lineTo(-20, ay - 10); c.lineTo(-30, ay - 22); c.stroke(); }
  else { const sw = Math.sin(tAll * 3) * 0.3 + cr * 0.5; c.beginPath(); c.moveTo(-4, ay); c.lineTo(-18, ay + 10 - sw * 8); c.lineTo(-28, ay + 4 - sw * 12); c.stroke(); c.beginPath(); c.moveTo(4, ay); c.lineTo(18, ay + 12 + sw * 6); c.lineTo(27, ay + 6 + sw * 10); c.stroke(); }
  c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(0, shY - hipY - 11, 9, 0, TAU); c.fill();
  c.fillStyle = helm; c.beginPath(); c.arc(0, shY - hipY - 13, 10, Math.PI, TAU); c.fill(); c.fillRect(-10, shY - hipY - 14, 22, 4);
  c.fillStyle = '#222'; c.beginPath(); c.arc(4, shY - hipY - 10, 1.6, 0, TAU); c.fill();
  c.restore();
  c.restore();
}
// ---------- Trạng thái ----------
let mode = 'menu', run1 = null, tAll = 0, demoSk = null;
const touchEl = $('touch');
const TK = touchKeys(touchEl);
let cvHold = false;
$('cv').addEventListener('pointerdown', (e) => { if (mode === 'play') { cvHold = true; e.preventDefault(); } });
['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => $('cv').addEventListener(ev, () => { cvHold = false; }));
// w21: độ khó – thời gian lượt, góc tiếp đất cho phép, mốc điểm của mục tiêu
const DF = difficulty();
function newSk() { return { s: -60, v: 380, air: false, x: 0, y: 0, vy: 0, rot: 0, face: 1, crouch: 0, flip: null, grab: null, tricks: [], recent: [], bail: 0, meter: 0, maxY: 0, dx: 0, dy: 0, drawA: 0, grabMax: 0 }; }
function letters(pi) { const r = seeded(pi * 13 + 7), out = []; for (let i = 0; i < 5; i++) { const sd = i % 2 ? 1 : -1; out.push({ ch: 'SKATE'[i], x: sd * (F + R - 10), y: COPING + 60 + i * 26 + r() * 60, got: false }); } return out; }
function startRun(kind, parkI, turn = 0, scores = []) {
  closeResult();
  const pi = parkI;
  if (kind !== 'online' && net.active) net.leave(true);
  run1 = { kind, pi, sk: newSk(), time: kind === 'free' ? Infinity : kind === 'online' ? 60 : Math.round(60 * DF.d.time), t: -2, score: 0, lets: kind === 'career' ? letters(pi) : [], kinds: new Set(), bestCombo: 0, bestAir: 0, bestSpin: 0, specials: 0, over: false, turn, scores, newGoals: [], combo: null, crowd: 0 };
  mode = 'play'; Hub.idle = false; show(null); $('back').hidden = false;
  buildTouch();
  Hub.started();
}
const IC = { l: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 0 8 8h-3a5 5 0 1 1-5-5v3l5-4.5L12 1z"/></svg>', r: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 1-8 8h3a5 5 0 1 0 5-5v3L7 5.5 12 1z"/></svg>' };
function buildTouch() {
  if (!Hub.isTouch) { touchEl.hidden = true; return; }
  touchEl.hidden = false;
  const s = tbSize(ST.W, ST.H), sb = TB_BOT, sf = Math.round(s * 1.15), narrow = ST.W < 3 * s + sf + 36 + 60;
  const b = (k, lab, css) => '<div class="k-tb" data-k="' + k + '" style="--s:' + s + 'px;' + css + '">' + lab + '</div>';
  // [w27] FLIP là nút chính: to nhất ở góc phải; GRAB bên trái nó
  touchEl.innerHTML = b('l', IC.l, 'left:' + TB_EDGE + ';bottom:' + sb) + b('r', IC.r, 'left:calc(' + TB_EDGE + ' + ' + (s + 12) + 'px);bottom:' + sb) +
    b('flip', 'FLIP', 'right:' + TB_EDGE_R + ';bottom:' + sb + ';--s:' + sf + 'px;background:rgba(255,120,80,.38);font-size:' + Math.round(sf * 0.21) + 'px') + b('grab', 'GRAB', (narrow ? 'right:calc(' + TB_EDGE_R + ' + ' + Math.round((sf - s) / 2) + 'px);bottom:calc(' + sb + ' + ' + (sf + 14) + 'px)' : 'right:calc(' + TB_EDGE_R + ' + ' + (sf + 12) + 'px);bottom:' + sb) + ';background:rgba(80,220,140,.36);font-size:' + Math.round(s * 0.2) + 'px');
}
function input() {
  const gp = pad(0);
  let dir = 0, ud = 0;
  if (key('ArrowLeft', 'KeyA') || TK.l) dir -= 1; if (key('ArrowRight', 'KeyD') || TK.r) dir += 1;
  if (key('ArrowUp', 'KeyW')) ud = -1; if (key('ArrowDown', 'KeyS')) ud = 1;
  let pump = key('ArrowDown', 'KeyS', 'ShiftLeft', 'ShiftRight') || cvHold;
  let flip = hit('Space', 'KeyJ') || TK.flipHit, grab = key('KeyK', 'KeyL') || TK.grab;
  TK.flipHit = false;
  if (gp) { if (Math.abs(gp.x) > 0.3) dir = Math.sign(gp.x); if (gp.y < -0.5) ud = -1; if (gp.y > 0.5) { ud = 1; pump = true; } if (gp.lt > 0.3 || gp.rt > 0.3) pump = true; if (padHit(0, 'a')) flip = true; if (gp.b || gp.x2) grab = true; }
  if (window.__t && window.__t.auto) { const sk = run1 && run1.sk; if (sk) { pump = !sk.air && Math.abs(sk.s) > F; if (sk.air && sk.vy > 300 && !sk.flip && sk.tricks.length < 1) flip = true; dir = sk.air && sk.vy > 0 && Math.abs(sk.rot) < 300 ? 1 : 0; } }
  return { dir, ud, pump, flip, grab };
}
touchEl.addEventListener('pointerdown', (e) => { const el = e.target.closest('[data-k="flip"]'); if (el) TK.flipHit = true; }, true);
// ---------- Vật lý ----------
function stepSk(sk, inp, dt, r) {
  const b = BOARDS[P.board];
  if (sk.bail > 0) {
    sk.bail -= dt; sk.v *= Math.exp(-2 * dt);
    const a = -G * surf(sk.s).slope * Math.sign(sk.s); sk.v += a * dt * 0.6; sk.s = clamp(sk.s + sk.v * dt, -L + 30, L - 30);
    if (sk.bail <= 0) { sk.v = Math.sign(-sk.s || 1) * 300; sk.rot = 0; }
    place(sk); return;
  }
  if (!sk.air) {
    const sf = surf(sk.s), sg = Math.sign(sk.s) || 1;
    sk.v += -G * sf.slope * sg * dt;
    const curve = Math.abs(sk.s) > F && Math.abs(sk.s) < F + Math.PI * R / 2;
    sk.crouch = lerp(sk.crouch, inp.pump ? 1 : 0, dt * 10);
    if (inp.pump && curve && Math.abs(sk.v) > 30) { sk.v += Math.sign(sk.v) * b.pump * dt * (Math.sign(sk.v) === sg ? 0.55 : 1); sk.pumpGlow = 1; }
    sk.v -= sk.v * 0.06 * dt;
    if (Math.abs(sk.v) > b.cap) sk.v = Math.sign(sk.v) * b.cap;
    if (Math.abs(sk.v) < 120 && Math.abs(sk.s) < F) sk.v = (Math.sign(sk.v) || 1) * 120;
    sk.s += sk.v * dt;
    sk.face = sk.v >= 0 ? 1 : -1;
    if (Math.abs(sk.s) >= L) {
      if (Math.sign(sk.v) === Math.sign(sk.s)) { // cất cánh
        sk.air = true; sk.x = Math.sign(sk.s) * (F + R - 8); sk.y = COPING; sk.vy = Math.abs(sk.v); sk.rot = 0; sk.tricks = []; sk.maxY = COPING; sk.side = Math.sign(sk.s); sk.flip = null; sk.grab = null; sk.grabT = 0;
        if (sk.vy > 200) sfx.tone(300, 0.1, 'triangle', 0.08, 600);
      } else sk.s = Math.sign(sk.s) * (L - 0.1);
    }
  } else {
    sk.vy -= G * dt; sk.y += sk.vy * dt; sk.maxY = Math.max(sk.maxY, sk.y);
    sk.crouch = lerp(sk.crouch, sk.grab ? 1 : 0.4, dt * 8);
    // xoay
    if (inp.dir) sk.rot += inp.dir * b.spin * dt * -sk.side;
    // flip
    if (sk.flip) { sk.flip.t += dt; if (sk.flip.t >= sk.flip.d) { addTrick(sk, sk.flip.id === 'sp' ? { id: 'sp', name: T('TUYỆT CHIÊU: Bông Xoáy', 'SPECIAL: Puff Tornado'), pts: 3000 } : FLIPS.find((f) => f.id === sk.flip.id)); sk.flip = null; } }
    else if (inp.flip && !sk.grab) {
      if (sk.meter >= 1 && inp.grab) { sk.flip = { id: 'sp', t: 0, d: 0.7 }; sk.meter = 0; sfx.chord([523, 784, 1047, 1319], 0.2, 'square', 0.07, 0.04); FX.flash = 0.4; }
      else { const f = inp.ud < 0 ? FLIPS[2] : inp.ud > 0 ? FLIPS[3] : inp.dir > 0 ? FLIPS[1] : inp.dir < 0 && sk.tricks.length % 2 ? FLIPS[1] : FLIPS[sk.tricks.filter((x) => x.f).length % 2 ? 1 : 0]; sk.flip = { id: f.id, t: 0, d: f.dur }; sfx.noise(0.12, 0.15, 2500, 2); }
    }
    // grab
    if (inp.grab && !sk.flip) {
      if (!sk.grab) { const gi = inp.ud < 0 ? 2 : inp.ud > 0 ? 3 : inp.dir > 0 ? 1 : 0; sk.grab = { ...GRABS[gi], t: 0 }; sfx.tone(500, 0.06, 'triangle', 0.08); }
      sk.grab.t += dt;
    } else if (sk.grab) { endGrab(sk); }
    // chữ cái
    for (const l of r.lets) if (!l.got && Math.hypot(l.x - sk.x, l.y - (sk.y + 30)) < 46) { l.got = true; sfx.coin(); FX.burst(l.x, -l.y, 16, ['#ffd36b', '#fff'], 200, 0.6, 3); }
    // tiếp đất
    if (sk.vy < 0 && sk.y <= COPING) land(sk, r);
  }
  place(sk);
}
function endGrab(sk) { const g = sk.grab; sk.grab = null; if (g.t > 0.12) { addTrick(sk, { id: g.id, name: g.name + (g.t > 0.6 ? ' ' + g.t.toFixed(1) + 's' : ''), pts: Math.round(g.pts + g.t * 400), g: g.t }); sk.grabMax = Math.max(sk.grabMax, g.t); } }
function addTrick(sk, tr) { const v = variety(sk.recent, tr.id); sk.tricks.push({ id: tr.id, name: tr.name, pts: Math.round(tr.pts * v), f: !!tr.dur, g: tr.g || 0 }); sk.recent.push(tr.id); if (sk.recent.length > 6) sk.recent.shift(); sfx.tone(700 + sk.tricks.length * 120, 0.08, 'square', 0.06); }
function land(sk, r) {
  const okRot = landOk(sk.rot, 40 * Math.sqrt(DF.d.win)), clean = okRot && !sk.flip && !sk.grab;
  sk.air = false; sk.s = sk.side * (L - 1); sk.v = -sk.side * Math.abs(sk.vy) * 0.97; sk.y = COPING;
  const airM = (sk.maxY - COPING) / PX_M;
  if (!clean) {
    sk.bail = 1.6; sk.tricks = []; sk.meter = Math.max(0, sk.meter - 0.4); sk.flip = null; sk.grab = null;
    sfx.crash(0.35); FX.shake = 10; FX.text(sk.dx, -sk.dy - 70, T('NGÃ!', 'BAIL!'), '#ff6a6a', 30); if (Hub.isTouch) Hub.vibrate(40);
    r.combo = null; return;
  }
  const n = spinN(sk.rot);
  if (n > 0) { sk.tricks.push({ id: 'spin' + n, name: T('Lộn ', 'Flip ') + n * 360 + '°', pts: Math.round(spinPts(sk.rot) * variety(sk.recent, 'spin' + n)) }); sk.recent.push('spin' + n); r.bestSpin = Math.max(r.bestSpin, n * 360); }
  r.bestAir = Math.max(r.bestAir, airM);
  if (sk.tricks.length) {
    const base = sk.tricks.reduce((a, t) => a + t.pts, 0) + Math.round(airM * 60), mult = sk.tricks.length, pts = base * mult;
    if (r.t >= 0 && r.time > 0) r.score += pts;
    r.bestCombo = Math.max(r.bestCombo, mult); sk.tricks.forEach((t) => r.kinds.add(t.id.replace(/\d+$/, '')));
    if (sk.tricks.some((t) => t.id === 'sp')) { r.specials++; ach('special'); }
    sk.meter = Math.min(1, sk.meter + 0.12 * mult * BOARDS[P.board].sp);
    r.combo = { names: sk.tricks.map((t) => t.name), pts, mult, t: 0 };
    sfx.chord(mult >= 3 ? [523, 659, 784, 1047] : [523, 784], 0.16, 'triangle', 0.09, 0.05);
    if (pts >= 2500) { sfx.cheer(Math.min(0.3, pts / 20000)); r.crowd = 1.4; }
    if (pts >= 10000) ach('big'); if (mult >= 5) ach('combo5'); if (n >= 2) ach('flip720'); if (airM >= 5) ach('air5');
    FX.burst(sk.dx, -sk.dy, 10, ['#fff', '#ffd36b'], 160, 0.4, 2.5);
  } else { sfx.thud(0.15); }
  sk.tricks = []; sk.rot = 0;
}
function place(sk) {
  if (sk.air) { sk.dx = sk.x; sk.dy = sk.y; sk.drawA = -sk.side * Math.PI / 2 + (sk.rot * Math.PI / 180) * 1; sk.face = -sk.side; }
  else { const sf = surf(sk.s); sk.dx = sf.x; sk.dy = sf.y; sk.drawA = -sf.ang; if (sk.bail > 0) sk.face = Math.sign(sk.v) || 1; }
}
// ---------- Cập nhật ----------
function update(dt) {
  tAll += dt; FX.update(dt);
  if (mode === 'play' && run1 && !run1.over && !(run1.kind === 'online' && net.hold)) {
    const r = run1; r.t += dt;
    if (r.kind === 'online') pushGhost(r);
    if (r.t >= 0 && r.time !== Infinity) { const pt = r.time; r.time -= dt; if (Math.ceil(r.time) !== Math.ceil(pt) && r.time < 5 && r.time > 0) sfx.beep(false); if (r.time <= 0 && pt > 0) { sfx.beep(true); } }
    stepSk(r.sk, input(), dt, r);
    if (r.combo) r.combo.t += dt; if (r.crowd > 0) r.crowd -= dt;
    if (r.time <= 0 && !r.sk.air && !r.ending) { r.ending = true; setTimeout(() => endRun(), 900); }
    checkGoals(r);
    // âm cuộn bánh
    if (!r.roll) r.roll = sfx.loop('sine', 300, true);
    r.roll.set(200 + Math.abs(r.sk.v) * 0.5, r.sk.air || r.sk.bail > 0 ? 0 : Math.min(0.12, Math.abs(r.sk.v) / 6000));
  } else {
    if (!demoSk) demoSk = { sk: newSk(), lets: [], kinds: new Set(), time: 1, t: 1, score: 0, bestCombo: 0, bestSpin: 0, bestAir: 0, specials: 0 };
    const d = demoSk, sk = d.sk;
    const inp = { dir: sk.air && sk.vy > 0 && Math.abs(sk.rot) < 340 && sk.maxY > COPING + 60 ? 1 : 0, ud: 0, pump: !sk.air && Math.abs(sk.s) > F, flip: sk.air && sk.vy > 250 && !sk.flip && !sk.tricks.length, grab: sk.air && sk.vy < 100 && sk.vy > -250 };
    stepSk(sk, inp, dt, d);
  }
}
function checkGoals(r) {
  if (r.kind !== 'career') return;
  const pk = PARKS[r.pi];
  pk.goals.forEach((g, gi) => {
    if (goalDone(r.pi, gi)) return;
    const [t, v] = g; let ok = false;
    if (t === 'score') ok = r.score >= Math.round(v * DF.d.goal); else if (t === 'air') ok = r.bestAir >= v; else if (t === 'spin') ok = r.bestSpin >= v; else if (t === 'letters') ok = r.lets.every((l) => l.got);
    else if (t === 'combo') ok = r.bestCombo >= v; else if (t === 'variety') ok = r.kinds.size >= v; else if (t === 'grab') ok = r.sk.grabMax >= v; else if (t === 'special') ok = r.specials >= v;
    if (ok) { (P.goals[r.pi] = P.goals[r.pi] || {})[gi] = 1; P.coins += Math.round((200 + r.pi * 80) * DF.d.sc); P.save(); r.newGoals.push(gi); sfx.win(); Hub.toast('✅ ' + esc(goalText(g, T)), 2200); if (t === 'letters') ach('skate'); const tg = totGoals(); if (tg >= 15) ach('goals15'); if (tg >= 30) ach('goals30'); }
  });
}
// ---------- Vẽ ----------
function camera(r) {
  const W = ST.W, H = ST.H, sk = r.sk;
  const sc = Math.min(H / (COPING + 420), W / 560, 1.6);
  const visW = W / sc, half = F + R + 170;
  let cx = visW >= half * 2 ? 0 : clamp(sk.dx * 0.8, -half + visW / 2, half - visW / 2);
  const top = Math.max(sk.dy + 140, COPING + 230), visH = H / sc;
  const gy = Math.max(H - (Hub.isTouch && mode === 'play' ? 120 : 40) - 30, H * 0.6);
  let oy = gy; if (top * sc > gy - 70) oy = (top * sc + 70);
  r.cam = r.cam || { x: cx, y: oy };
  r.cam.x = lerp(r.cam.x, cx, 0.12); r.cam.y = lerp(r.cam.y, oy, 0.08);
  return { sc, cx: r.cam.x, gy: r.cam.y };
}
function drawPipe(c, pi, crowd) {
  const pk = PARKS[pi], wood = ['#c99a62', '#d9aa70', '#b8854e', '#ddb47a', '#9fb4c8', '#5a4a44'][pi], side = ['#7a5a3a', '#8a6a42', '#5a6a8a', '#2a2048', '#6a7a9a', '#3a2020'][pi];
  const out = F + R + 220;
  // khung
  c.fillStyle = side; c.beginPath(); c.moveTo(-out, -COPING); c.lineTo(-F - R, -COPING);
  for (let a = -L; a <= L; a += 8) { const p = surf(a); c.lineTo(p.x, -p.y); }
  c.lineTo(out, -COPING); c.lineTo(out, 60); c.lineTo(-out, 60); c.closePath(); c.fill();
  // thanh giằng
  c.strokeStyle = shade(side, -0.25); c.lineWidth = 5;
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const x = sd * (F + 30 + i * 70); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, -surf(sd * (F + 30 + i * 70 + 20)).y); c.stroke(); }
  // mặt ván cong
  c.lineJoin = 'round'; c.strokeStyle = wood; c.lineWidth = 16; c.beginPath();
  for (let a = -L; a <= L; a += 6) { const p = surf(a); a === -L ? c.moveTo(p.x, -p.y) : c.lineTo(p.x, -p.y); } c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 3; c.beginPath(); for (let a = -L; a <= L; a += 6) { const p = surf(a); a === -L ? c.moveTo(p.x - Math.sin(p.ang) * 6, -p.y - Math.cos(p.ang) * 6) : c.lineTo(p.x - Math.sin(p.ang) * 6, -p.y - Math.cos(p.ang) * 6); } c.stroke();
  // đường nối ván
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; for (let a = -L + 40; a < L; a += 80) { const p = surf(a); c.beginPath(); c.moveTo(p.x - Math.sin(p.ang) * 8, -p.y - Math.cos(p.ang) * 8); c.lineTo(p.x + Math.sin(p.ang) * 8, -p.y + Math.cos(p.ang) * 8); c.stroke(); }
  // sàn hai bên + lan can + khán giả
  for (const sd of [-1, 1]) {
    const x0 = sd * (F + R), x1 = sd * out;
    c.fillStyle = wood; c.fillRect(Math.min(x0, x1), -COPING - 8, Math.abs(x1 - x0), 12);
    c.fillStyle = '#c8ccd8'; c.beginPath(); c.arc(x0, -COPING - 3, 6, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x0 - 1.5, -COPING - 5, 2, 0, TAU); c.fill();
    const r = seeded(sd > 0 ? 5 : 9);
    for (let i = 0; i < 4; i++) {
      const x = x0 + sd * (60 + i * 38), jump = crowd > 0 ? Math.abs(Math.sin(tAll * 10 + i)) * 10 * Math.min(1, crowd) : Math.abs(Math.sin(tAll * 2 + i)) * 2;
      const col = ['#ff5d73', '#3fc2ff', '#ffd23f', '#7bed6b', '#b06bff'][Math.floor(r() * 5)];
      c.fillStyle = col; c.beginPath(); c.roundRect(x - 8, -COPING - 44 - jump, 16, 30, 6); c.fill();
      c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(x, -COPING - 52 - jump, 8, 0, TAU); c.fill();
      if (crowd > 0) { c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 6, -COPING - 38 - jump); c.lineTo(x - 12, -COPING - 58 - jump); c.moveTo(x + 6, -COPING - 38 - jump); c.lineTo(x + 12, -COPING - 58 - jump); c.stroke(); }
    }
    c.strokeStyle = '#9aa2b8'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0 + sd * 40, -COPING - 30); c.lineTo(x1, -COPING - 30); c.stroke();
    for (let x = x0 + sd * 40; Math.abs(x) < Math.abs(x1); x += sd * 40) { c.beginPath(); c.moveTo(x, -COPING - 8); c.lineTo(x, -COPING - 30); c.stroke(); }
  }
  // đáy
  c.fillStyle = shade(side, -0.35); c.fillRect(-out - 600, 8, out * 2 + 1200, 400);
}
function drawWorld(c, r, isDemo) {
  const W = ST.W, H = ST.H, cam = camera(r);
  const pi = isDemo ? P.park : r.pi;
  c.drawImage(backdrop(pi, Math.ceil(W), Math.ceil(H)), 0, 0, W, H);
  const [ox, oy] = FX.offset();
  c.save(); c.translate(W / 2 - cam.cx * cam.sc + ox, cam.gy + oy); c.scale(cam.sc, cam.sc);
  drawPipe(c, pi, r.crowd || 0);
  const sk = r.sk;
  // vùng lấy đà
  if (!sk.air && Math.abs(sk.s) > F && sk.crouch > 0.5) { c.strokeStyle = 'rgba(255,211,107,.5)'; c.lineWidth = 6; c.beginPath(); const s0 = Math.sign(sk.s) * F, s1 = Math.sign(sk.s) * (F + Math.PI * R / 2); for (let k = 0; k <= 20; k++) { const p = surf(lerp(s0, s1, k / 20)); k ? c.lineTo(p.x, -p.y - 9) : c.moveTo(p.x, -p.y - 9); } c.stroke(); }
  // chữ SKATE
  for (const l of r.lets || []) { if (l.got) continue; const bob = Math.sin(tAll * 3 + l.x) * 5; c.save(); c.translate(l.x, -l.y + bob); c.fillStyle = 'rgba(255,211,107,.25)'; c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.fill(); c.fillStyle = '#ffd36b'; c.strokeStyle = '#7a4a00'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill(); c.stroke(); c.restore(); txt(c, l.ch, l.x, -l.y + bob + 1, 20, '#7a4a00', 'center', 900, false); }
  // người trượt (toạ độ y lật)
  c.save();
  const s2 = { ...sk, dy: -sk.dy, drawA: sk.drawA };
  if (sk.air) { const k = sk.meter >= 1 ? '#ffd36b' : 'rgba(255,255,255,.35)'; c.fillStyle = k; c.globalAlpha = 0.25; c.beginPath(); c.arc(s2.dx, s2.dy - 30, 38, 0, TAU); c.fill(); c.globalAlpha = 1; }
  if (!sk.air) { c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(s2.dx, s2.dy + 2, 30, 5, s2.drawA, 0, TAU); c.fill(); }
  if (r.kind === 'online') drawGhost(c);
  drawSkater(c, s2, BOARDS[P.board], P.outfit);
  c.restore();
  FX.draw(c); FX.drawText(c);
  c.restore();
  return cam;
}
function drawHud(c, r) {
  const W = ST.W, H = ST.H, u = clamp(Math.min(W, H) / 420, 0.75, 1.4), sa = Hub.safe || { t: 0, l: 0, r: 0 }, top = 10 + sa.t, left = 62 + sa.l;
  pill(c, left, top, 150 * u, 56 * u);
  txt(c, fmt(r.score), left + 14 * u, top + 24 * u, 24 * u, '#fff', 'left', 900);
  txt(c, r.kind === 'duo' ? T('Người ', 'Player ') + (r.turn + 1) : r.kind === 'online' ? T('Bạn', 'You') : T(PARKS[r.pi].name, PARKS[r.pi].name_en), left + 14 * u, top + 44 * u, 11 * u, '#aeb6e6', 'left', 700, false);
  if (r.kind === 'online') { const g = net.peer, ox = left + 158 * u; pill(c, ox, top, 132 * u, 56 * u); txt(c, fmt(g ? g.sc : 0), ox + 12 * u, top + 24 * u, 20 * u, '#9fe8ff', 'left', 900); txt(c, net.peerName, ox + 12 * u, top + 44 * u, 11 * u, '#9fe8ff', 'left', 700, false); if (net.hold) txt(c, T('Đang chờ…', 'Waiting…'), W / 2, H * 0.42, 22 * u, '#fff', 'center', 900); else if (r.over && !r.done) txt(c, T('Chờ ', 'Waiting for ') + net.peerName + '…', W / 2, H * 0.42, 18 * u, '#fff', 'center', 800); }
  if (r.time !== Infinity) { const tx = W - 12 - sa.r - 90 * u; pill(c, tx, top, 90 * u, 56 * u); txt(c, Math.max(0, Math.ceil(r.time)), tx + 45 * u, top + 24 * u, 26 * u, r.time < 10 ? '#ff6a6a' : '#fff', 'center', 900); txt(c, T('GIÂY', 'SEC'), tx + 45 * u, top + 45 * u, 10 * u, '#aeb6e6', 'center', 800, false); }
  // thanh tuyệt chiêu
  const mw = 150 * u, my = top + 62 * u; pill(c, left, my, mw, 10 * u);
  const g = c.createLinearGradient(left, 0, left + mw, 0); g.addColorStop(0, '#ff7a3d'); g.addColorStop(1, '#ffd36b'); c.fillStyle = g; c.beginPath(); c.roundRect(left, my, Math.max(10 * u, mw * r.sk.meter), 10 * u, 5 * u); c.fill();
  if (r.sk.meter >= 1) txt(c, T('TUYỆT CHIÊU SẴN SÀNG: FLIP + GRAB', 'SPECIAL READY: FLIP + GRAB'), left, my + 22 * u, 11 * u, '#ffd36b', 'left', 800);
  // chữ cái
  if (r.lets && r.lets.length) { let x = W / 2 - 60 * u; const ly = W < 640 ? top + 118 * u : top + 18 * u; for (const l of r.lets) { txt(c, l.ch, x, ly, 20 * u, l.got ? '#ffd36b' : 'rgba(255,255,255,.25)', 'center', 900); x += 30 * u; } }
  // combo đang bay
  const sk = r.sk;
  if (sk.air && (sk.tricks.length || sk.flip || sk.grab || Math.abs(sk.rot) > 60)) {
    const names = sk.tricks.map((t) => t.name); if (sk.grab) names.push(sk.grab.name + '…'); if (Math.abs(sk.rot) > 60) names.push(Math.round(Math.abs(sk.rot) / 10) * 10 + '°');
    txt(c, names.join(' + '), W / 2, H * 0.2, 16 * u, '#fff', 'center', 800);
    if (sk.tricks.length > 1) txt(c, '×' + sk.tricks.length, W / 2, H * 0.2 + 26 * u, 20 * u, '#ffd36b', 'center', 900);
  } else if (r.combo && r.combo.t < 2) {
    const k = r.combo.t, a = k > 1.5 ? (2 - k) / 0.5 : 1; c.globalAlpha = a;
    txt(c, r.combo.names.join(' + '), W / 2, H * 0.2, 15 * u, '#dfe6ff', 'center', 700);
    c.save(); c.translate(W / 2, H * 0.2 + 34 * u); const sc = k < 0.2 ? 0.5 + k * 2.5 : 1; c.scale(sc, sc); txt(c, '+' + fmt(r.combo.pts) + (r.combo.mult > 1 ? '  ×' + r.combo.mult : ''), 0, 0, 30 * u, '#ffd36b', 'center', 900); c.restore();
    c.globalAlpha = 1;
  }
  if (r.t < 0) txt(c, T('Giữ ↓ / chạm màn hình ở đoạn cong để lấy đà!', 'Hold ↓ / touch the screen on the curves to pump!'), W / 2, H * 0.32, 16 * u, '#fff', 'center', 800);
}
function render() {
  const c = ST.ctx; ST.reset();
  if (mode === 'play' && run1) { drawWorld(c, run1); drawHud(c, run1); }
  else if (demoSk) drawWorld(c, demoSk, true);
  if (FX.flash) { c.fillStyle = 'rgba(255,255,255,' + FX.flash * 0.4 + ')'; c.fillRect(0, 0, ST.W, ST.H); }
}
// ---------- Kết thúc ----------
async function endRun() {
  const r = run1; if (!r || r.over) return; r.over = true; touchEl.hidden = true; TK.clear(); if (r.roll) r.roll.stop();
  let res;
  if (r.kind === 'online') { r.fin = { sc: r.score, cb: r.bestCombo, air: Math.round(r.bestAir * 10) / 10, k: r.kinds.size }; pushGhost(r, true); if (net.host) tryOver(); else net.send({ k: 'fin', st: r.fin }); return; }
  const rows = [[T('Combo lớn nhất', 'Best combo'), '×' + r.bestCombo], [T('Bay cao nhất', 'Best air'), r.bestAir.toFixed(1) + ' m'], [T('Động tác khác nhau', 'Different tricks'), r.kinds.size]];
  if (r.kind === 'duo') {
    const scores = r.scores.concat([r.score]);
    if (r.turn === 0) { res = await result({ kicker: T('2 người · lượt 1', '2 players · turn 1'), title: T('Người 1: ', 'Player 1: ') + fmt(r.score), rows, buttons: [{ id: 'go', label: T('Lượt người 2 ▶', 'Player 2 turn ▶'), primary: true }, { id: 'menu', label: 'Menu' }] }); return res === 'go' ? startRun('duo', r.pi, 1, scores) : toMenu(); }
    ach('duo'); const w = scores[0] === scores[1] ? -1 : scores[0] > scores[1] ? 0 : 1;
    res = await result({ kicker: T('2 người', '2 players'), title: w < 0 ? T('Hòa!', 'Draw!') : T('Người ' + (w + 1) + ' thắng!', 'Player ' + (w + 1) + ' wins!'), rows: [[T('Người 1', 'Player 1'), fmt(scores[0])], [T('Người 2', 'Player 2'), fmt(scores[1])]], win: true, buttons: [{ id: 'again', label: T('Đấu lại', 'Rematch'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return res === 'again' ? startRun('duo', r.pi) : toMenu();
  }
  const coins = Math.round(r.score / 60); P.coins += coins;
  const old = P.best[r.pi] || 0; if (r.score > old) P.best[r.pi] = r.score; P.save();
  Hub.saveScore(r.score, { mode: 'run' });
  const pk = PARKS[r.pi], done = pk.goals.filter((g, gi) => goalDone(r.pi, gi)).length;
  if (r.kind === 'career') rows.unshift([T('Mục tiêu', 'Goals'), done + '/5' + (r.newGoals.length ? ' (+' + r.newGoals.length + ')' : '')]);
  res = await result({ kicker: T(pk.name, pk.name_en), title: r.score > old ? T('Kỷ lục mới!', 'New best!') : T('Hết giờ!', 'Time!'), big: fmt(r.score), rows, coins, win: r.newGoals.length > 0 || r.score > old, buttons: (() => { const nx = r.kind === 'career' && r.pi < PARKS.length - 1 && totGoals() >= parkNeed(r.pi + 1) && totGoals() - r.newGoals.length < parkNeed(r.pi + 1);
    // vừa mở khoá sân mới → nút chính "Sân tiếp"
    return nx ? [{ id: 'next', label: T('Sân tiếp ▶', 'Next park ▶'), primary: true }, { id: 'again', label: T('Trượt lại', 'Skate again') }, { id: 'menu', label: 'Menu' }] : [{ id: 'again', label: T('Trượt tiếp', 'Skate again'), primary: true }, { id: 'menu', label: 'Menu' }]; })() });
  if (res === 'next') { P.park = r.pi + 1; P.save(); return startRun('career', r.pi + 1); }
  return res === 'again' ? startRun(r.kind, r.pi) : toMenu();
}
// ---------- Menu ----------
const TABS = [['career', 'Sự nghiệp', 'Career'], ['free', 'Tự do', 'Free skate'], ['duo', '2 người', '2 players'], ['shop', 'Ván & đồ', 'Gear']];
function menu() {
  mode = 'menu'; Hub.idle = true; show('menu'); $('back').hidden = true; touchEl.hidden = true;
  $('logo').textContent = T('VÁN TRƯỢT LÒNG CHẢO', 'HALFPIPE HERO');
  $('tag').textContent = T('Lấy đà, bay thật cao, flip – grab – lộn vòng và tiếp đất thật ngầu!', 'Pump, fly high, flip – grab – loop and stick the landing!');
  $('chips').innerHTML = '<span class="k-chip">' + coinSvg + fmt(P.coins) + '</span><span class="k-chip">✅ ' + totGoals() + '/30</span>';
  $('tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" aria-pressed="' + (P.tab === t[0]) + '">' + T(t[1], t[2]) + '</button>').join('');
  let h = '';
  const tg = totGoals();
  if (P.tab !== 'shop') {
    const sel = P.tab === 'duo' ? P.duoPark : P.park;
    h += '<div class="k-grid">' + PARKS.map((pk, i) => { const lock = tg < parkNeed(i), d = pk.goals.filter((g, gi) => goalDone(i, gi)).length; return '<button class="k-card" data-park="' + i + '" aria-pressed="' + (i === sel) + '"' + (lock ? ' disabled' : '') + ' style="background:linear-gradient(160deg,' + pk.sky[0] + 'aa,' + pk.sky[1] + '44)"><span class="k-n">' + T('CÔNG VIÊN ', 'PARK ') + (i + 1) + '</span><b>' + esc(T(pk.name, pk.name_en)) + '</b><small>' + (lock ? '🔒 ' + T('cần ', 'need ') + parkNeed(i) + ' ✅' : d + '/5 ✅' + (P.best[i] ? ' · ' + fmt(P.best[i]) : '')) + '</small></button>'; }).join('') + '</div>';
    if (P.tab === 'career') { const pk = PARKS[P.park]; h += '<div class="k-achs" style="margin-top:10px">' + pk.goals.map((g, gi) => '<div class="k-ach' + (goalDone(P.park, gi) ? ' on' : '') + '"><span>' + (goalDone(P.park, gi) ? '✅' : '🎯') + '</span><div>' + esc(goalText(g, T)) + '</div></div>').join('') + '</div><p class="k-note" style="margin-top:8px">' + T('Mỗi lượt 60 giây. Hoàn thành mục tiêu để mở công viên và ván mới.', '60-second runs. Complete goals to unlock parks and boards.') + '</p>'; }
    if (P.tab === 'duo') h += '<p class="k-note" style="margin-top:8px">' + T('Hai người thay phiên, mỗi người 60 giây – ai nhiều điểm hơn thắng.', 'Take turns, 60 seconds each – higher score wins.') + '</p>';
    if (P.tab === 'free') h += '<p class="k-note" style="margin-top:8px">' + T('Không giới hạn thời gian – luyện động tác thoải mái.', 'No timer – practise every trick.') + '</p>';
    h += DF.html(T('thời gian & tiếp đất', 'time & landings'));
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="1">' + T('▶ TRƯỢT', '▶ SKATE') + '</button>' + (P.tab === 'duo' && Hub.net && Hub.net.supported ? '<button class="k-go k-net" data-online="1">🌐 Online</button>' : '') + '</div>';
    if (P.tab === 'duo' && Hub.net && Hub.net.supported) h += '<p class="k-note">' + T('🌐 Online: mỗi người một máy, cùng trượt một lúc trong một lòng chảo (thấy bóng của bạn kia), 60 giây – ai nhiều điểm hơn thắng.', '🌐 Online: one device each, skate at the same time in the same pipe (you see your friend\'s ghost), 60 seconds – higher score wins.') + '</p>';
  } else {
    h += '<p class="k-h">' + T('Ván trượt (mở bằng mục tiêu)', 'Boards (unlocked by goals)') + '</p><div class="k-shop">' + BOARDS.map((b, i) => { const lock = tg < b.need; return '<div class="k-item"><b><span style="display:inline-block;width:34px;height:10px;border-radius:5px;background:' + b.deck + ';margin-right:8px"></span>' + esc(T(b.name, b.name_en)) + '</b>' + (lock ? '<button class="k-buy" disabled>🔒 ' + b.need + ' ✅</button>' : P.board === i ? '<button class="k-buy eq" disabled>✓</button>' : '<button class="k-buy eq" data-board="' + i + '">' + T('Dùng', 'Use') + '</button>') + '<small>' + T('Tốc độ ', 'Speed ') + b.cap + ' · ' + T('xoay ', 'spin ') + b.spin + '°/s · ' + T('tuyệt chiêu ×', 'special ×') + b.sp + '</small></div>'; }).join('') + '</div>';
    h += '<p class="k-h">' + T('Trang phục', 'Outfit') + '</p><div class="k-row">' + OUTFITS.map((o, i) => { const price = i * 600, own = (P.outs || [0]).includes(i); return '<button class="k-btn" data-out="' + i + '" style="border-color:' + (P.outfit === i ? '#fff' : 'rgba(255,255,255,.2)') + '"><span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:' + o[0] + ';margin-right:4px"></span><span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:' + o[2] + ';margin-right:6px"></span>' + (own ? (P.outfit === i ? '✓' : T('Mặc', 'Wear')) : coinSvg + price) + '</button>'; }).join('') + '</div>';
  }
  $('panel').innerHTML = h;
  $('note').innerHTML = Hub.isTouch ? T('Giữ màn hình ở đoạn cong để lấy đà · ⟲ ⟳ lộn vòng · FLIP · giữ GRAB · đầy thanh cam: FLIP + GRAB = tuyệt chiêu', 'Hold the screen on curves to pump · ⟲ ⟳ loop · FLIP · hold GRAB · full orange bar: FLIP + GRAB = special')
    : T('<kbd>↓</kbd> lấy đà · <kbd>←</kbd><kbd>→</kbd> lộn vòng · <kbd>Space</kbd> flip (+<kbd>↑</kbd>/<kbd>↓</kbd> đổi kiểu) · giữ <kbd>K</kbd> grab · <kbd>Space</kbd> khi giữ <kbd>K</kbd> = tuyệt chiêu', '<kbd>↓</kbd> pump · <kbd>←</kbd><kbd>→</kbd> loop · <kbd>Space</kbd> flip (+<kbd>↑</kbd>/<kbd>↓</kbd> variants) · hold <kbd>K</kbd> grab · <kbd>Space</kbd> while holding <kbd>K</kbd> = special');
}
DF.bind($('panel'), () => menu());
$('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; sfx.click(); P.tab = b.dataset.tab; P.save(); menu(); };
$('panel').onclick = (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; sfx.click(); const d = t.dataset;
  if (d.park != null) { if (P.tab === 'duo') P.duoPark = +d.park; else P.park = +d.park; P.save(); menu(); }
  else if (d.online) net.open();
  else if (d.go) startRun(P.tab === 'career' ? 'career' : P.tab, P.tab === 'duo' ? P.duoPark : P.park);
  else if (d.board != null) { P.board = +d.board; P.save(); if (P.board === 4) ach('gold'); menu(); }
  else if (d.out != null) { const i = +d.out, own = (P.outs = P.outs || [0]); if (own.includes(i)) P.outfit = i; else if (P.coins >= i * 600) { P.coins -= i * 600; own.push(i); P.outfit = i; sfx.coin(); } P.save(); menu(); }
};
function toMenu() { if (net.active) net.leave(true); if (run1 && run1.roll) run1.roll.stop(); run1 = null; closeResult(); FX.clear(); menu(); }
$('back').onclick = () => { sfx.click(); if (run1) run1.over = true; toMenu(); };
Hub.onBack(() => { if (mode === 'play') { if (run1) run1.over = true; toMenu(); return true; } return false; });
Hub.on('restart', () => { if (net.again()) return; if (run1 && run1.kind === 'online') { toMenu(); return; } if (mode === 'play' && run1) { const r = run1; r.over = true; if (r.roll) r.roll.stop(); startRun(r.kind, r.pi, r.kind === 'duo' ? r.turn : 0, r.scores); } });
run(update, render);
menu();
// ---------- 🌐 Online: hai người cùng trượt một lúc, mỗi người một máy (tự chạy người trượt của mình – không trễ phím);
// ~20 lần/giây gửi vị trí, tư thế, động tác để máy kia vẽ "bóng" người trượt của đối thủ (nội suy mượt). Hết 60 giây chủ phòng so điểm.
const net = new Net2P({
  title: T('Ván Trượt · Online', 'Halfpipe Hero · Online'), hz: 20, pill: 'bottom',
  opt: () => ({ park: P.duoPark }),
  start(info) { const pk = Math.max(0, Math.min(PARKS.length - 1, (info.opt && info.opt.park) | 0)); startRun('online', pk); },
  msg(m) { if (m.k === 'fin' && net.host && run1 && run1.kind === 'online') { run1.peerFin = m.st || {}; tryOver(); } },
  over(res) {
    const r = run1; if (!r || r.kind !== 'online') return; r.over = true; r.done = true; touchEl.hidden = true; TK.clear(); if (r.roll) r.roll.stop();
    const me = res.s[net.me] || {}, ot = res.s[1 - net.me] || {}, w = me.sc === ot.sc ? -1 : me.sc > ot.sc ? 1 : 0;
    ach('duo'); if (w) sfx.win();
    Hub.gameOver({ won: w !== 0, title: w < 0 ? T('Hòa!', 'Draw!') : w ? T('Bạn thắng!', 'You win!') : net.peerName + T(' thắng!', ' wins!'), lines: [T('Điểm', 'Score') + ': ' + fmt(me.sc | 0) + ' – ' + fmt(ot.sc | 0), T('Combo lớn nhất', 'Best combo') + ': ×' + (me.cb | 0) + ' – ×' + (ot.cb | 0), T('Bay cao nhất', 'Best air') + ': ' + (+me.air || 0).toFixed(1) + ' – ' + (+ot.air || 0).toFixed(1) + ' m'], againLabel: net.againLabel, delay: 600 });
  },
  end(why, wasPlay) {
    if (why === 'me') { if (run1 && run1.kind === 'online') toMenu(); return; }
    const r = run1;
    if (wasPlay && r && r.kind === 'online' && !r.done) { r.over = true; r.done = true; touchEl.hidden = true; TK.clear(); if (r.roll) r.roll.stop(); Hub.gameOver({ won: true, title: T('Đối thủ bỏ cuộc – bạn thắng!', 'Your rival quit – you win!'), lines: [T('Điểm', 'Score') + ': ' + fmt(r.score)], againLabel: T('Về menu', 'Menu'), delay: 300 }); }
  }
});
function tryOver() { const r = run1; if (r && r.fin && r.peerFin && !r.done) net.over({ s: [r.fin, r.peerFin] }); }
const r2 = (v) => Math.round(v * 100) / 100;
function pushGhost(r, force) { const sk = r.sk; net.push({ x: r2(sk.dx), y: r2(sk.dy), a: r2(sk.drawA), f: sk.face < 0 ? -1 : 1, cr: r2(sk.crouch), b: r2(sk.bail), fl: sk.flip ? [sk.flip.id, r2(sk.flip.t), r2(sk.flip.d)] : 0, g: sk.grab ? 1 : 0, sc: r.score, o: P.outfit, bd: P.board }, force); }
// bóng người trượt của đối thủ (vẽ mờ phía sau người của mình)
function drawGhost(c) {
  const v = net.sample(); if (!v) return;
  const { a, b, k } = v, far = Math.hypot(a.x - b.x, a.y - b.y) > 120;
  const sk = { dx: far ? b.x : nl(a.x, b.x, k), dy: -(far ? b.y : nl(a.y, b.y, k)), drawA: far ? b.a : lerpAng(a.a, b.a, k), face: b.f, crouch: nl(a.cr, b.cr, k), bail: b.b, grab: b.g ? 1 : null, flip: null };
  if (Array.isArray(b.fl)) { const t = Array.isArray(a.fl) && a.fl[0] === b.fl[0] && a.fl[1] <= b.fl[1] ? nl(a.fl[1], b.fl[1], k) : b.fl[1]; sk.flip = { id: b.fl[0], t, d: b.fl[2] || 1 }; }
  const o = (b.o | 0) === P.outfit ? (P.outfit + 1) % OUTFITS.length : b.o | 0;
  c.save(); c.globalAlpha = 0.62; drawSkater(c, sk, BOARDS[b.bd | 0] || BOARDS[0], o); c.restore();
  txt(c, net.peerName, sk.dx, sk.dy - 92, 13, '#9fe8ff', 'center', 800, false);
}

window.__t = { net, get mode() { return mode; }, get run() { return run1; }, P, startRun, endRun, menu, auto: false };
