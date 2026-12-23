// Khúc Côn Cầu Băng – khúc côn cầu nhìn từ trên 2 đấu 2 (+ thủ môn): trượt, chuyền, sút căng, va người. Cúp 7 đội, nâng cấp, 2 người cùng máy.
import { Hub, T, $, clamp, tbSize, TB_EDGE_R, TB_BOT, lerp, rand, TAU, fmt, makeStage, sprite, key, hit, pad, padHit, sfx, fx as makeFx, txt, pill, shade, store, difficulty, ach, esc, show, coinSvg, result, closeResult, run } from './kit.js';
import { net2p } from './net2p.js';
import { RINK, SK_R, PK_R, wall, reflect, netSegs, netCollide, goalSide, stepSkater, angD, stepPuck, TEAMS, UPG, upCost, teamStats, aiStats, goaliePos } from './logic.js';

// [w25] 🌐 Online: mỗi người một máy, đội 2 cầu thủ của mình (thủ môn tự động). Chủ phòng chạy toàn bộ trận đấu (vật lý, puck, thủ môn),
// máy khách gửi tay cầm ~30 lần/giây (nút bấm đếm dồn nên không mất), chủ phòng gửi ảnh chụp trận ~20 lần/giây; máy khách nội suy
// và tự đoán trước cầu thủ mình đang điều khiển (phản hồi tức thì, kéo dần về vị trí thật). Máy khách nhìn sân xoay 180° để đội mình luôn ở bên trái.
const NET = net2p({
  title: () => T('Khúc Côn Cầu Băng · Online', 'Ice Hockey Clash · Online'), chip: 'bl', rate: 20,
  onEnter() { P.tab = 'duo'; if (mode !== 'play') menu(); },
  onStart(g) { start('net', { seat: g.me }); },
  onMsg(m) { if (m.t === 'in' && M && M.net && NET.isHost) M.rin = m; },
  onResult(r) { netResult(r); },
  onExit() { if (M && M.net) toMenu(); }
});
const ST = makeStage($('cv'));
const FX = makeFx();
const JERSEYS = [['#e8323c', '#ffffff'], ['#2f6ff0', '#ffd23f'], ['#1b8a4a', '#f2f2f2'], ['#ff8a1f', '#1b1b25'], ['#8a2be2', '#7ad7ff'], ['#f2c21c', '#1b2a6a']];
const DF = difficulty(); // w21: độ khó – đội máy nhanh, sút mạnh, thủ môn giỏi hơn ở Khó/Ác mộng
const P = store('prog', { coins: 0, up: {}, jersey: 0, cup: 0, stars: {}, tab: 'cup', opp: 0, goals: 0, wins: 0 });
const PERIOD = 80;
// ---------- Nhập liệu: cần ảo + nút ----------
const touchEl = $('touch');
const IN = [0, 1].map(() => ({ jx: 0, jy: 0, shoot: false, shootHit: false, shootUp: false, pass: false, passHit: false, jid: null, jcx: 0, jcy: 0 }));
function buildTouch(humans) {
  if (!Hub.isTouch) { touchEl.hidden = true; return; }
  touchEl.hidden = false;
  const s = tbSize(ST.W, ST.H, humans === 2), fs = (k) => Math.round(s * k) + 'px';
  const b = (k, lab, css, cl = '') => '<div class="k-tb ' + cl + '" data-b="' + k + '" style="--s:' + s + 'px;' + css + '">' + lab + '</div>';
  const SH = T('SÚT', 'SHOOT'), PA = T('CHUYỀN', 'PASS');
  let h = '';
  if (humans === 1) h = '<div class="joy" data-j="0" style="left:0;bottom:0;width:50%;height:70%"><i></i></div>' + b('s0', SH, 'right:' + TB_EDGE_R + ';bottom:' + TB_BOT + ';--s:' + Math.round(s * 1.18) + 'px;background:rgba(255,77,77,.4);font-size:' + fs(0.21)) + b('p0', PA, 'right:calc(' + TB_EDGE_R + ' + ' + (Math.round(s * 1.18) + 12) + 'px);bottom:' + TB_BOT + ';--s:' + Math.round(s * 0.9) + 'px;background:rgba(63,169,255,.4);font-size:' + fs(0.15));
  else if (ST.portrait) {
    h = '<div class="joy" data-j="0" style="left:0;bottom:0;width:55%;height:32%"><i></i></div>' + b('s0', SH, 'right:14px;bottom:calc(14px + var(--hub-sa-b,0px));background:rgba(255,77,77,.38);font-size:' + fs(0.17) + '') + b('p0', PA, 'right:' + (s + 24) + 'px;bottom:calc(14px + var(--hub-sa-b,0px));background:rgba(255,255,255,.18);font-size:' + fs(0.14) + '');
    h += '<div class="joy p2" data-j="1" style="right:0;top:0;width:55%;height:32%"><i></i></div>' + b('s1', SH, 'left:14px;top:calc(14px + var(--hub-sa-t,0px));transform:rotate(180deg);background:rgba(63,169,255,.42);font-size:' + fs(0.17) + '', 'p2') + b('p1', PA, 'left:' + (s + 24) + 'px;top:calc(14px + var(--hub-sa-t,0px));transform:rotate(180deg);background:rgba(255,255,255,.18);font-size:' + fs(0.14) + '', 'p2');
  } else {
    h = '<div class="joy" data-j="0" style="left:0;bottom:0;width:30%;height:60%"><i></i></div>' + b('s0', SH, 'left:calc(14px + var(--hub-sa-l,0px));top:calc(14px + var(--hub-sa-t,0px) + 52px);background:rgba(255,77,77,.38);font-size:' + fs(0.17) + '') + b('p0', PA, 'left:calc(' + (s + 24) + 'px + var(--hub-sa-l,0px));top:calc(14px + var(--hub-sa-t,0px) + 52px);background:rgba(255,255,255,.18);font-size:' + fs(0.14) + '');
    h += '<div class="joy p2" data-j="1" style="right:0;bottom:0;width:30%;height:60%"><i></i></div>' + b('s1', SH, 'right:calc(14px + var(--hub-sa-r,0px));top:calc(14px + var(--hub-sa-t,0px) + 52px);background:rgba(63,169,255,.42);font-size:' + fs(0.17) + '', 'p2') + b('p1', PA, 'right:calc(' + (s + 24) + 'px + var(--hub-sa-r,0px));top:calc(14px + var(--hub-sa-t,0px) + 52px);background:rgba(255,255,255,.18);font-size:' + fs(0.14) + '', 'p2');
  }
  touchEl.innerHTML = h;
}
const owners = new Map();
touchEl.addEventListener('pointerdown', (e) => {
  const bt = e.target.closest('[data-b]'), jy = e.target.closest('[data-j]');
  if (bt) { e.preventDefault(); const k = bt.dataset.b, i = +k[1], inp = IN[i]; owners.set(e.pointerId, { b: k, el: bt }); bt.classList.add('on'); if (k[0] === 's') { inp.shoot = true; inp.shootHit = true; } else { inp.pass = true; inp.passHit = true; } return; }
  if (jy) { e.preventDefault(); const i = +jy.dataset.j, inp = IN[i]; if (inp.jid != null) return; inp.jid = e.pointerId; inp.jcx = e.clientX; inp.jcy = e.clientY; owners.set(e.pointerId, { j: i, el: jy }); jy.classList.add('on'); const k = jy.querySelector('i'); const r = jy.getBoundingClientRect(); k.style.left = (e.clientX - r.left) + 'px'; k.style.top = (e.clientY - r.top) + 'px'; try { jy.setPointerCapture(e.pointerId); } catch (x) { /* */ } }
});
touchEl.addEventListener('pointermove', (e) => { const o = owners.get(e.pointerId); if (!o || o.j == null) return; const inp = IN[o.j], R0 = Math.max(46, o.el.firstChild.offsetWidth * 0.42), dx = e.clientX - inp.jcx, dy = e.clientY - inp.jcy, l = Math.hypot(dx, dy); inp.jx = l > 6 ? dx / Math.max(l, R0) : 0; inp.jy = l > 6 ? dy / Math.max(l, R0) : 0; const k = o.el.querySelector('i'); k.style.transform = 'translate(' + (inp.jx * 30) + 'px,' + (inp.jy * 30) + 'px)'; });
const upEv = (e) => { const o = owners.get(e.pointerId); if (!o) return; owners.delete(e.pointerId); o.el.classList.remove('on'); if (o.b) { const i = +o.b[1]; if (o.b[0] === 's') { IN[i].shoot = false; IN[i].shootUp = true; } else IN[i].pass = false; } if (o.j != null) { const inp = IN[o.j]; inp.jid = null; inp.jx = 0; inp.jy = 0; const k = o.el.querySelector('i'); k.style.transform = ''; } };
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => touchEl.addEventListener(ev, upEv));
const KB = [{ u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'], s: ['KeyF', 'Space'], p: ['KeyG', 'KeyE'] }, { u: ['ArrowUp'], d: ['ArrowDown'], l: ['ArrowLeft'], r: ['ArrowRight'], s: ['Enter', 'KeyL', 'Numpad0'], p: ['ShiftRight', 'KeyK', 'NumpadDecimal'] }];
const KB1 = { u: ['KeyW', 'ArrowUp'], d: ['KeyS', 'ArrowDown'], l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], s: ['Space', 'KeyJ', 'KeyF'], p: ['KeyK', 'ShiftLeft', 'KeyG'] };
const prevKS = [false, false];
function readIn(i, humans) {
  const inp = IN[i], m = humans === 1 ? KB1 : KB[i];
  let jx = inp.jx, jy = inp.jy;
  if (key(...m.l)) jx -= 1; if (key(...m.r)) jx += 1; if (key(...m.u)) jy -= 1; if (key(...m.d)) jy += 1;
  const g = pad(i); if (g && (Math.abs(g.x) > 0.2 || Math.abs(g.y) > 0.2)) { jx = g.x; jy = g.y; }
  const l = Math.hypot(jx, jy); if (l > 1) { jx /= l; jy /= l; }
  const ks = key(...m.s) || !!(g && (g.a || g.rt > 0.5));
  let shoot = inp.shoot || ks, shootHit = inp.shootHit || (ks && !prevKS[i]), shootUp = inp.shootUp || (!ks && prevKS[i] && !inp.shoot);
  prevKS[i] = ks;
  const passHit = inp.passHit || hit(...m.p) || padHit(i, 'x2') || padHit(i, 'b');
  inp.shootHit = false; inp.shootUp = false; inp.passHit = false;
  // màn hình → thế giới
  const w = screenToWorld(jx, jy);
  return { x: w[0], y: w[1], shoot, shootHit, shootUp, passHit };
}
const screenToWorld = (sx, sy) => { const w = ST.portrait ? [-sy, sx] : [sx, sy]; return M && M.flip ? [-w[0], -w[1]] : w; };
// ---------- Trận đấu ----------
let mode = 'menu', M = null;
function newMatch(kind, opt = {}) {
  const net = kind === 'net', humans = kind === 'duo' || net ? 2 : kind === 'demo' ? 0 : 1;
  const oppT = TEAMS[opt.opp || 0], J = JERSEYS[P.jersey];
  const teams = [
    { name: humans === 2 ? T('Người 1', 'Player 1') : T('Đội bạn', 'Your team'), short: humans === 2 ? 'P1' : T('BẠN', 'YOU'), col: humans === 2 ? '#e8323c' : J[0], col2: humans === 2 ? '#ffffff' : J[1], st: humans >= 1 ? teamStats(humans === 2 ? { skate: 2, shot: 2, hands: 2, goalie: 2 } : P.up, 0.5) : aiStats(0.7), human: humans >= 1 ? 0 : -1, side: -1, score: 0, sk: 0.62 },
    { name: humans === 2 ? T('Người 2', 'Player 2') : T(oppT.name, oppT.name_en), short: humans === 2 ? 'P2' : T(oppT.name, oppT.name_en).split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 3), col: humans === 2 ? '#2f6ff0' : oppT.col, col2: humans === 2 ? '#ffd23f' : oppT.col2, st: humans === 2 ? teamStats({ skate: 2, shot: 2, hands: 2, goalie: 2 }, 0.5) : aiStats(Math.min(1.15, oppT.sk * DF.d.ai + (DF.i - 1) * 0.08)), human: humans === 2 ? 1 : -1, side: 1, score: 0, sk: humans === 2 ? 0.62 : oppT.sk }
  ];
  const sk = [];
  teams.forEach((t, ti) => { for (let k = 0; k < 2; k++) sk.push({ ti, k, x: 0, y: 0, vx: 0, vy: 0, face: 0, num: [9, 17, 11, 4][ti * 2 + k], stun: 0, dashT: 0, dashCd: 0, ph: Math.random() * 6, charge: 0, charging: false, goals: 0 }); });
  const gk = teams.map((t, ti) => ({ ti, x: RINK.goalX * (ti ? 1 : -1) - (ti ? 1 : -1) * 1, y: 0, hold: 0 }));
  if (net) { const nm = [NET.isHost ? NET.myName : NET.foeName, NET.isHost ? NET.foeName : NET.myName]; teams.forEach((t, i) => { t.name = nm[i]; t.short = (nm[i] || '?').slice(0, 6).toUpperCase(); }); }
  return { net, flip: net && !NET.isHost, rin: null, seen: { sh: 0, su: 0, ps: 0 }, cnt: { sh: 0, su: 0, ps: 0 }, sendT: 0, pred: null, kind, opp: opt.opp || 0, humans, teams, sk, gk, pk: { x: 0, y: 0, vx: 0, vy: 0, owner: null, cool: 0, last: null, trail: [], beat: 0, shotK: 0 }, period: 1, clock: PERIOD, phase: 'face', faceT: 1.6, goalT: 0, ctl: [null, null], ot: false, trail: 0, shots: [0, 0], maxDown: 0, lamp: 0, lampSide: 0, slap: false, scorerCtl: null };
}
function faceoff() {
  const m = M;
  m.sk.forEach((s) => { const sd = m.teams[s.ti].side; s.x = sd * (s.k ? 6 : 1.2); s.y = s.k ? (s.ti ? 4 : -4) : 0; s.vx = s.vy = 0; s.face = sd > 0 ? Math.PI : 0; s.stun = 0; s.charge = 0; s.charging = false; });
  m.gk.forEach((g, i) => { g.x = RINK.goalX * (i ? 1 : -1) - (i ? 1 : -1) * 1; g.y = 0; g.hold = 0; });
  Object.assign(m.pk, { x: 0, y: 0, vx: 0, vy: 0, owner: null, cool: 0, last: null, trail: [] });
  m.phase = 'face'; m.faceT = 1.4;
}
function start(kind, opt = {}) {
  closeResult(); FX.clear();
  M = newMatch(kind, opt); faceoff();
  if (kind !== 'demo') { mode = 'play'; Hub.idle = false; show(null); $('back').hidden = M.humans === 2 && ST.portrait && Hub.isTouch && !M.net; buildTouch(M.net ? 1 : M.humans); Hub.started(); sfx.beep(true); }
}
// ---------- Logic trận ----------
const stickPt = (s) => [s.x + Math.cos(s.face) * 0.95, s.y + Math.sin(s.face) * 0.95];
const oppNetX = (ti) => RINK.goalX * M.teams[ti].side * -1;
const stOf = (s) => M.teams[s.ti].st;
function update(dt) {
  FX.update(dt);
  if (mode === 'menu') { if (!M || M.kind !== 'demo') start('demo'); stepMatch(dt); if (M.phase === 'end') start('demo'); return; }
  if (mode !== 'play' || !M) return;
  if (M.net) return netTick(dt);
  stepMatch(dt);
}
function stepMatch(dt) {
  const m = M;
  m.lamp = Math.max(0, m.lamp - dt);
  if (m.phase === 'face') { m.faceT -= dt; if (m.faceT <= 0) { m.phase = 'play'; m.pk.vx = rand(-1, 1); m.pk.vy = rand(-1.5, 1.5); if (m.kind !== 'demo') sfx.tone(1200, 0.12, 'square', 0.1); } return physicsIdle(dt); }
  if (m.phase === 'goal') { m.goalT -= dt; physicsIdle(dt); stepPuckAll(dt, true); if (m.goalT <= 0) afterGoal(); return; }
  if (m.phase === 'end' || m.phase === 'over') return;
  // đồng hồ
  m.clock -= dt;
  if (m.clock <= 0) { endPeriod(); return; }
  // người điều khiển
  for (let h = 0; h < 2; h++) { const ti = m.teams.findIndex((t) => t.human === h); if (ti < 0) continue; pickCtl(ti, h); }
  for (const s of m.sk) {
    if (s.stun > 0) { s.stun -= dt; stepSkater(s, 0, 0, dt, stOf(s)); continue; }
    s.dashCd -= dt; s.dashT -= dt;
    const hh = m.teams[s.ti].human, isCtl = hh >= 0 && m.ctl[hh] === s;
    if (isCtl) humanSkater(s, m.net ? (hh === 0 ? readIn(0, 1) : remoteIn(m)) : readIn(hh, m.humans), dt); else aiSkater(s, dt);
  }
  // va chạm người – người
  for (let i = 0; i < m.sk.length; i++) for (let j = i + 1; j < m.sk.length; j++) {
    const a = m.sk[i], b = m.sk[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), mm = SK_R * 2;
    if (d < mm && d > 1e-4) {
      const nx = dx / d, ny = dy / d, ov = (mm - d) / 2; a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const j2 = -rv * 0.9; a.vx -= nx * j2 / 2; a.vy -= ny * j2 / 2; b.vx += nx * j2 / 2; b.vy += ny * j2 / 2; }
      if (a.ti !== b.ti) { for (const [x, y] of [[a, b], [b, a]]) { if (x.dashT > 0 && Math.abs(rv) > 3) { y.stun = 0.9; x.dashT = 0; if (m.pk.owner === y) loosePuck(y, 5); FX.shake = 7; sfx.thud(0.45); sfx.noise(0.2, 0.25, 500, 0.8); FX.text(...toScreen(y.x, y.y), T('VA CHẠM!', 'CHECK!'), '#ffd23f', 18 * ST.u, 0.9); } } }
    }
  }
  for (const s of m.sk) { const n = wall(s, SK_R); if (n) { const hv = reflect(s, n, 0.35); if (hv > 6) sfx.thud(0.2); } netCollide(s, SK_R, 0.2); }
  goalies(dt);
  stepPuckAll(dt, false);
  // bàn thắng
  const gs = goalSide(m.pk);
  if (gs) scoreGoal(gs);
}
function physicsIdle(dt) { for (const s of M.sk) { stepSkater(s, 0, 0, dt, stOf(s)); wall(s, SK_R); } }
function pickCtl(ti, h) {
  const m = M, mine = m.sk.filter((s) => s.ti === ti), cur = m.ctl[h];
  if (m.pk.owner && m.pk.owner.ti === ti) { m.ctl[h] = m.pk.owner; return; }
  if (!cur || cur.ti !== ti) { m.ctl[h] = mine[0]; return; }
  if (cur.charging) return;
  const d = (s) => Math.hypot(s.x - m.pk.x, s.y - m.pk.y), other = mine.find((s) => s !== cur);
  if (d(other) + 2.5 < d(cur) && !m.pk.owner) m.ctl[h] = other;
  if (m.pk.owner && m.pk.owner.ti !== ti && d(other) + 3.5 < d(cur)) m.ctl[h] = other;
}
function humanSkater(s, inp, dt) {
  const m = M, st = stOf(s), has = m.pk.owner === s;
  const slow = s.charging ? 0.55 : 1;
  stepSkater(s, inp.x * slow, inp.y * slow, dt, { max: st.max * (has ? 0.94 : 1), acc: st.acc, glide: st.glide });
  if (has) {
    if (inp.shootHit) { s.charging = true; s.charge = 0; }
    if (s.charging) { s.charge = Math.min(1, s.charge + dt / 0.85); if (inp.shootUp || !inp.shoot) { shoot(s, s.charge); s.charging = false; } }
    if (inp.passHit && !s.charging) pass(s);
  } else {
    s.charging = false;
    if (inp.shootHit && s.dashCd <= 0) dash(s, inp);
    if (inp.passHit) { const other = m.sk.find((q) => q.ti === s.ti && q !== s); const h = m.teams[s.ti].human; m.ctl[h] = other; sfx.click(); }
  }
}
function dash(s, inp) {
  const l = Math.hypot(inp.x, inp.y), dx = l > 0.1 ? inp.x / l : Math.cos(s.face), dy = l > 0.1 ? inp.y / l : Math.sin(s.face);
  s.vx += dx * 5.5; s.vy += dy * 5.5; s.dashT = 0.35; s.dashCd = 1.1; s.face = Math.atan2(dy, dx);
  sfx.noise(0.18, 0.18, 2800, 1.4); spray(s, 6);
  // chọc puck
  const pk = M.pk, [sx, sy] = stickPt(s);
  if (pk.owner && pk.owner.ti !== s.ti && Math.hypot(pk.x - sx, pk.y - sy) < 1.2 && Math.random() < 0.45 + stOf(s).hands * 0.3) { loosePuck(pk.owner, 2); take(s); }
}
function shoot(s, k) {
  const m = M, st = stOf(s), pk = m.pk, side = m.teams[s.ti].side * -1, gx = RINK.goalX * side;
  let dir = s.face;
  const toNet = Math.atan2(-pk.y, gx - pk.x), off = angD(dir, toNet);
  if (Math.abs(off) < 0.9) { // tự ngắm góc xa của khung
    const g = m.gk[1 - s.ti] || m.gk.find((q) => q.ti !== s.ti), ty = (g.y > 0 ? -1 : 1) * (RINK.netW / 2 - 0.25) * (0.6 + 0.4 * k);
    dir = Math.atan2(ty - pk.y, gx - pk.x);
  }
  dir += rand(-1, 1) * st.acc2 * (1.1 - k * 0.6);
  const v = st.shot * (0.42 + 0.58 * k);
  pk.owner = null; pk.vx = Math.cos(dir) * v + s.vx * 0.3; pk.vy = Math.sin(dir) * v + s.vy * 0.3; pk.cool = 0.25; pk.last = s; pk.shotK = k; pk.shooter = s;
  m.shots[s.ti]++;
  sfx.noise(0.12, 0.3 + k * 0.3, 1500, 1.2); sfx.tone(140 + k * 60, 0.1, 'square', 0.12 + k * 0.1, 60);
  if (k > 0.85) FX.shake = 5;
}
function pass(s) {
  const m = M, pk = m.pk, mate = m.sk.find((q) => q.ti === s.ti && q !== s);
  const lead = 0.45, tx = mate.x + mate.vx * lead, ty = mate.y + mate.vy * lead, d = Math.hypot(tx - pk.x, ty - pk.y), v = clamp(11 + d * 0.55, 11, 22), a = Math.atan2(ty - pk.y, tx - pk.x) + rand(-1, 1) * 0.04;
  pk.owner = null; pk.vx = Math.cos(a) * v; pk.vy = Math.sin(a) * v; pk.cool = 0.2; pk.last = s; pk.shotK = 0; pk.shooter = null;
  const h = m.teams[s.ti].human; if (h >= 0) m.ctl[h] = mate;
  sfx.tone(520, 0.05, 'triangle', 0.12); sfx.noise(0.06, 0.12, 2200, 1);
}
function loosePuck(s, kick) { const pk = M.pk; pk.owner = null; pk.vx = s.vx + rand(-kick, kick); pk.vy = s.vy + rand(-kick, kick); pk.cool = 0.25; s.charging = false; }
function take(s) { const pk = M.pk; pk.owner = s; pk.last = s; pk.cool = 0; pk.shooter = null; sfx.tone(300, 0.04, 'triangle', 0.1); }
function stepPuckAll(dt, frozen) {
  const m = M, pk = m.pk;
  pk.cool -= dt; pk.beat -= dt;
  if (pk.owner) {
    const s = pk.owner, [sx, sy] = stickPt(s), dribble = Math.sin(s.ph * 3) * 0.12;
    pk.x = sx + Math.cos(s.face + Math.PI / 2) * dribble; pk.y = sy + Math.sin(s.face + Math.PI / 2) * dribble; pk.vx = s.vx; pk.vy = s.vy; s.ph += dt * (1 + Math.hypot(s.vx, s.vy) * 0.3);
    // cướp puck
    for (const o of m.sk) { if (o.ti === s.ti || o.stun > 0) continue; const [ox, oy] = stickPt(o); if (Math.hypot(ox - pk.x, oy - pk.y) < 0.75) { const rate = 1.3 + stOf(o).hands * 2.2 - stOf(s).hands * 1.6; if (Math.random() < rate * dt) { take(o); FX.text(...toScreen(o.x, o.y), T('Cướp!', 'Steal!'), '#7dffb0', 15 * ST.u, 0.8); break; } } }
    wall(pk, PK_R); return;
  }
  const sub = 3;
  for (let k = 0; k < sub; k++) {
    stepPuck(pk, dt / sub);
    const n = wall(pk, PK_R); if (n) { const hv = reflect(pk, n, 0.62); if (hv > 3) { sfx.tone(90 + hv * 3, 0.08, 'square', Math.min(0.25, hv * 0.012)); if (hv > 12) FX.shake = 3; } }
    const hn = netCollide(pk, PK_R, 0.35); if (hn > 4) sfx.tone(800, 0.05, 'triangle', 0.08);
    // thủ môn
    if (!frozen) for (const g of m.gk) {
      if (pk.beat > 0 && pk.beatG === g) continue;
      const d = Math.hypot(pk.x - g.x, pk.y - g.y); if (d > 0.95 + PK_R) continue;
      const sp = Math.hypot(pk.vx, pk.vy), gs = m.teams[g.ti].st.goalie, pSave = clamp(gs - Math.max(0, sp - 16) * 0.011 + (pk.shotK > 0.85 ? -0.06 : 0), 0.15, 0.97);
      if (sp < 8 || Math.random() < pSave) {
        const nx = (pk.x - g.x) / (d || 1), ny = (pk.y - g.y) / (d || 1); pk.x = g.x + nx * (0.96 + PK_R); pk.y = g.y + ny * (0.96 + PK_R); reflect(pk, { nx, ny }, 0.25); pk.vx += -m.teams[g.ti].side * rand(1, 3); pk.vy += rand(-2, 2);
        if (sp > 12) { sfx.thud(0.3); if (m.kind !== 'demo') FX.text(...toScreen(g.x, g.y), T('CẢN PHÁ!', 'SAVE!'), '#bfe9ff', 16 * ST.u, 0.8); }
        if (sp < 10 && Math.random() < 0.5) { g.hold = 0.9; pk.vx = pk.vy = 0; pk.x = g.x - m.teams[g.ti].side * 0.6; pk.y = g.y; }
      } else { pk.beat = 0.3; pk.beatG = g; }
    }
  }
  if (frozen) return;
  // nhặt puck
  let best = null, bd = 0.7;
  for (const s of m.sk) { if (s.stun > 0 || (pk.cool > 0 && s === pk.last)) continue; const [sx, sy] = stickPt(s), d = Math.hypot(pk.x - sx, pk.y - sy), rs = Math.hypot(pk.vx - s.vx, pk.vy - s.vy); if (d < bd && (rs < 14 || Math.random() < stOf(s).hands * 0.3)) { best = s; bd = d; } }
  if (best) take(best);
  // vệt
  pk.trail.unshift([pk.x, pk.y]); if (pk.trail.length > 8) pk.trail.pop();
}
function goalies(dt) {
  const m = M, pk = m.pk;
  for (const g of m.gk) {
    const side = m.teams[g.ti].side, st = m.teams[g.ti].st;
    if (g.hold > 0) { g.hold -= dt; pk.x = g.x - side * 0.6; pk.y = g.y; pk.vx = pk.vy = 0; if (g.hold <= 0) { const mate = m.sk.filter((s) => s.ti === g.ti).sort((a, b) => Math.abs(a.y) - Math.abs(b.y))[0]; const a = Math.atan2(mate.y - pk.y, mate.x - pk.x); pk.vx = Math.cos(a) * 14; pk.vy = Math.sin(a) * 14; pk.cool = 0.2; pk.last = null; } continue; }
    // dự đoán theo hướng puck
    const look = pk.owner ? 0.15 : 0.22, tx = pk.x + pk.vx * look, ty = pk.y + pk.vy * look;
    const tgt = goaliePos(side, { x: tx, y: ty }, 1.15), sp = 3.2 + st.goalie * 4.5;
    const dx = tgt.x - g.x, dy = tgt.y - g.y, d = Math.hypot(dx, dy); if (d > 0.01) { const k = Math.min(d, sp * dt) / d; g.x += dx * k; g.y += dy * k; }
  }
}
function aiSkater(s, dt) {
  const m = M, st = stOf(s), pk = m.pk, team = m.teams[s.ti], side = team.side, mate = m.sk.find((q) => q.ti === s.ti && q !== s), opp = m.sk.filter((q) => q.ti !== s.ti), sk = team.sk;
  let tx = s.x, ty = s.y, want = 1;
  const own = pk.owner, ourBall = own && own.ti === s.ti, gx = oppNetX(s.ti);
  if (own === s) {
    // dẫn puck về khung đối phương, lách người
    tx = gx + side * 6.5; ty = (s.y > 0 ? 1 : -1) * 2.2 + Math.sin(m.clock * 1.3 + s.num) * 2;
    const blocker = opp.find((o) => Math.hypot(o.x - s.x, o.y - s.y) < 3.2 && (o.x - s.x) * -side > 0);
    if (blocker) ty += (s.y > blocker.y ? 3 : -3);
    const dNet = Math.hypot(gx - s.x, s.y), ang = Math.abs(Math.atan2(s.y, Math.abs(gx - s.x)));
    s.aiT = (s.aiT || 0) - dt;
    if (dNet < 12 && ang < 1.0 && s.aiT <= 0) { if (Math.random() < (0.9 + sk) * dt * 2.2 || dNet < 6) { const k = clamp(rand(0.4, 1) * (0.6 + sk * 0.5), 0.3, 1); const f = s.face; s.face = Math.atan2(-s.y, gx - s.x); shoot(s, k); s.face = f; s.aiT = 0.5; return stepSkater(s, 0, 0, dt, st); } }
    if (blocker && Math.random() < (0.6 + sk) * dt * 1.5) { const mateOpen = !opp.some((o) => segD(s, mate, o) < 1.2); if (mateOpen) { pass(s); return stepSkater(s, 0, 0, dt, st); } }
  } else if (ourBall) { tx = clamp(own.x - side * 4, -RINK.goalX + 4, RINK.goalX - 4); ty = own.y > 0 ? -5 : 5; want = 0.85; }
  else {
    const chaser = [s, mate].sort((a, b) => Math.hypot(a.x - pk.x, a.y - pk.y) - Math.hypot(b.x - pk.x, b.y - pk.y))[0];
    if (chaser === s || !own) {
      const lead = 0.25 + (1 - sk) * 0.2; tx = pk.x + pk.vx * lead; ty = pk.y + pk.vy * lead;
      if (own && Math.hypot(own.x - s.x, own.y - s.y) < 2.4 && s.dashCd <= 0 && Math.random() < (0.5 + sk) * dt * 2.5) { dash(s, { x: own.x - s.x, y: own.y - s.y }); }
    } else { const ownNet = -gx; tx = lerp(ownNet, pk.x, 0.4); ty = pk.y * 0.45; want = 0.9; }
  }
  // AI đồng đội của người chơi chậm hơn một chút
  const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
  const k = d > 0.4 ? Math.min(1, d / 1.5) * want * (0.82 + sk * 0.18) : 0;
  stepSkater(s, d > 0 ? dx / d * k : 0, d > 0 ? dy / d * k : 0, dt, st);
}
function segD(a, b, o) { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1, t = clamp(((o.x - a.x) * dx + (o.y - a.y) * dy) / l2, 0, 1); return Math.hypot(a.x + dx * t - o.x, a.y + dy * t - o.y); }
function scoreGoal(side) {
  const m = M, ti = m.teams.findIndex((t) => t.side === -side); // đội tấn công vào khung bên `side`
  m.teams[ti].score++; m.phase = 'goal'; m.goalT = 2.8; m.lamp = 2.6; m.lampSide = side;
  const sc = m.pk.last; if (sc && sc.ti === ti) sc.goals++;
  if (m.kind !== 'demo') {
    const hum = m.teams[ti].human >= 0;
    FX.text(ST.W / 2, ST.H * 0.38, T('VÀO!', 'GOAL!'), m.teams[ti].col2 === '#1b1b25' ? '#ffd23f' : '#fff', 64 * ST.u, 2.2); FX.flash = 0.4; FX.shake = 10;
    sfx.tone(220, 0.9, 'sawtooth', 0.12, 230); sfx.tone(330, 0.9, 'sawtooth', 0.08, 330); sfx.cheer(0.5);
    const [gx, gy] = toScreen(RINK.goalX * side, 0); FX.burst(gx, gy, 60, [m.teams[ti].col, m.teams[ti].col2, '#ffd23f', '#fff'], 260, 1.4, 5, 220);
    if (hum && m.humans === 1) { ach('goal1'); if (sc && sc.goals >= 3) ach('hattrick'); if (m.pk.shotK > 0.88 && m.pk.shooter === sc) ach('slap'); }
    if (m.ot) { m.clock = 0; }
  }
  const diff = m.teams[1].score - m.teams[0].score; m.maxDown = Math.max(m.maxDown, diff);
}
function afterGoal() { const m = M; if (m.ot || m.clock <= 0) { endPeriod(true); return; } faceoff(); }
function endPeriod(fromGoal) {
  const m = M, a = m.teams[0].score, b = m.teams[1].score;
  if (m.kind === 'demo') { m.phase = 'end'; return; }
  if (m.period < 3 && !m.ot) { m.period++; m.clock = PERIOD; faceoff(); sfx.beep(true); FX.text(ST.W / 2, ST.H * 0.4, T('Hiệp ', 'Period ') + m.period, '#fff', 40 * ST.u, 1.6); return; }
  if (a === b && !m.ot) { m.ot = true; m.period = 4; m.clock = 60; faceoff(); FX.text(ST.W / 2, ST.H * 0.4, T('HIỆP PHỤ – bàn vàng!', 'OVERTIME – golden goal!'), '#ffd23f', 30 * ST.u, 2); sfx.beep(true); return; }
  void fromGoal; m.phase = 'over'; sfx.tone(160, 1.2, 'sawtooth', 0.15); finish();
}
async function finish() {
  const m = M, a = m.teams[0].score, b = m.teams[1].score;
  const rows = [[m.teams[0].name, String(a)], [m.teams[1].name, String(b)], [T('Cú sút', 'Shots'), m.shots[0] + ' – ' + m.shots[1]]];
  if (m.net) { if (NET.isHost) NET.result(a === b ? -1 : a > b ? 0 : 1, { a, b, h: m.shots }); return; }
  if (m.humans === 2) {
    ach('duo'); sfx.win(); sfx.cheer(0.4);
    const r = await result({ kicker: T('Đối đầu 2 người', '2-player match'), title: a === b ? T('HOÀ!', 'DRAW!') : (a > b ? m.teams[0].name : m.teams[1].name) + T(' THẮNG!', ' WINS!'), win: true, big: a + ' – ' + b, rows: rows.slice(2), buttons: [{ id: 'again', label: T('Đấu lại ▶', 'Rematch ▶'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return r === 'again' ? start('duo') : toMenu();
  }
  const win = a > b, stars = win ? 1 + (a - b >= 2 ? 1 : 0) + (b === 0 ? 1 : 0) : 0;
  const coins = Math.round(((win ? 140 + m.opp * 60 : 40) + a * 15) * (m.humans === 2 ? 1 : DF.d.sc));
  P.coins += coins; P.goals += a;
  if (win) { P.wins++; if (b === 0) ach('shutout'); if (a - b >= 5) ach('rout'); if (m.maxDown >= 2) ach('comeback'); if (m.kind === 'cup') { if (m.opp >= P.cup) P.cup = m.opp + 1; P.stars[m.opp] = Math.max(P.stars[m.opp] || 0, stars); if (m.opp === TEAMS.length - 1) ach('cup'); } }
  P.save();
  Hub.saveScore(TEAMS.reduce((s, t, i) => s + (P.stars[i] || 0), 0), { mode: 'cup' });
  win ? (sfx.win(), sfx.cheer(0.4)) : sfx.lose();
  const r = await result({ kicker: (m.kind === 'cup' ? T('Cúp băng · ', 'Ice Cup · ') : T('Giao hữu · ', 'Friendly · ')) + m.teams[1].name, title: win ? T('CHIẾN THẮNG!', 'VICTORY!') : a === b ? T('Hoà', 'Draw') : T('Thất bại', 'Defeat'), stars: m.kind === 'cup' ? stars : null, win, big: a + ' – ' + b, rows: rows.slice(2), coins, buttons: [{ id: 'again', label: win && m.kind === 'cup' && m.opp + 1 < TEAMS.length ? T('Trận kế ▶', 'Next match ▶') : T('Đá lại ▶', 'Play again ▶'), primary: true }, { id: 'menu', label: 'Menu' }] });
  if (r === 'again') start(m.kind, { opp: win && m.kind === 'cup' ? Math.min(TEAMS.length - 1, m.opp + 1) : m.opp }); else toMenu();
}
// ---------- 🌐 Online ----------
function remoteIn(m) {
  const r = m.rin || { x: 0, y: 0, s: 0, sh: 0, su: 0, ps: 0 }, sn = m.seen;
  const o = { x: clamp(+r.x || 0, -1, 1), y: clamp(+r.y || 0, -1, 1), shoot: !!r.s, shootHit: r.sh > sn.sh, shootUp: r.su > sn.su, passHit: r.ps > sn.ps };
  sn.sh = Math.max(sn.sh, r.sh | 0); sn.su = Math.max(sn.su, r.su | 0); sn.ps = Math.max(sn.ps, r.ps | 0);
  return o;
}
const PHS = ['face', 'play', 'goal', 'over', 'end'];
const DISC = { po: 1e-9, ph: 1e-9, c0: 1e-9, c1: 1e-9, sa: 1e-9, sb: 1e-9, pe: 1e-9, ot: 1e-9, ls: 1e-9, h0: 1e-9, h1: 1e-9 };
for (let i = 0; i < 4; i++) { DISC['f' + i] = TAU; DISC['s' + i] = 1e-9; DISC['d' + i] = 1e-9; DISC['k' + i] = 1e-9; }
function snap(m) {
  const o = { po: m.pk.owner ? m.sk.indexOf(m.pk.owner) : -1, px: +m.pk.x.toFixed(3), py: +m.pk.y.toFixed(3), pu: +m.pk.vx.toFixed(2), pv: +m.pk.vy.toFixed(2), ph: PHS.indexOf(m.phase), ft: +m.faceT.toFixed(2), cl: +m.clock.toFixed(2), pe: m.period, ot: m.ot ? 1 : 0, sa: m.teams[0].score, sb: m.teams[1].score, c0: m.ctl[0] ? m.sk.indexOf(m.ctl[0]) : -1, c1: m.ctl[1] ? m.sk.indexOf(m.ctl[1]) : -1, lm: +m.lamp.toFixed(2), ls: m.lampSide, h0: m.shots[0], h1: m.shots[1] };
  m.sk.forEach((s, i) => { o['x' + i] = +s.x.toFixed(3); o['y' + i] = +s.y.toFixed(3); o['u' + i] = +s.vx.toFixed(2); o['v' + i] = +s.vy.toFixed(2); o['f' + i] = +s.face.toFixed(3); o['s' + i] = s.stun > 0 ? 1 : 0; o['k' + i] = s.charging ? +s.charge.toFixed(2) : -1; o['d' + i] = s.dashT > 0 ? 1 : 0; });
  m.gk.forEach((g, i) => { o['g' + i] = +g.x.toFixed(3); o['j' + i] = +g.y.toFixed(3); });
  return o;
}
function netTick(dt) {
  const m = M;
  if (NET.isHost) {
    if (NET.dropped || !NET.inMatch) return; // đối thủ rớt mạng: tạm dừng trận
    stepMatch(dt); if (m.phase === 'over') { NET.state(snap(m), true); return; }
    NET.state(snap(m)); return;
  }
  // máy khách: tay cầm → chủ phòng
  m.lamp = Math.max(0, m.lamp - dt);
  const inp = readIn(0, 1), c = m.cnt;
  if (inp.shootHit) c.sh++; if (inp.shootUp) c.su++; if (inp.passHit) c.ps++;
  const edge = inp.shootHit || inp.shootUp || inp.passHit;
  m.sendT -= dt;
  if (edge || m.sendT <= 0) { m.sendT = 1 / 30; NET.send({ t: 'in', x: +inp.x.toFixed(2), y: +inp.y.toFixed(2), s: inp.shoot ? 1 : 0, sh: c.sh, su: c.su, ps: c.ps }); }
  const s = NET.sample(110); if (!s || s.x0 == null) return;
  const prevA = m.teams[0].score, prevB = m.teams[1].score, prevPh = m.phase, pv0 = Math.hypot(m.pk.vx, m.pk.vy);
  m.sk.forEach((k, i) => { k.x = s['x' + i]; k.y = s['y' + i]; k.vx = s['u' + i]; k.vy = s['v' + i]; k.face = s['f' + i]; k.stun = s['s' + i] ? 0.5 : 0; k.charging = s['k' + i] >= 0; k.charge = Math.max(0, s['k' + i]); k.dashT = s['d' + i] ? 0.2 : 0; k.ph += dt * (1 + Math.hypot(k.vx, k.vy) * 0.3); });
  m.gk.forEach((g, i) => { g.x = s['g' + i]; g.y = s['j' + i]; });
  const pk = m.pk; pk.owner = s.po >= 0 ? m.sk[s.po] : null; pk.x = s.px; pk.y = s.py; pk.vx = s.pu; pk.vy = s.pv;
  pk.trail.push([pk.x, pk.y]); if (pk.trail.length > 8) pk.trail.shift();
  m.phase = PHS[s.ph] || 'play'; m.faceT = s.ft; m.clock = s.cl; m.period = s.pe; m.ot = !!s.ot; m.teams[0].score = s.sa; m.teams[1].score = s.sb; m.shots = [s.h0, s.h1]; m.lampSide = s.ls;
  m.ctl = [s.c0 >= 0 ? m.sk[s.c0] : null, s.c1 >= 0 ? m.sk[s.c1] : null];
  // dự đoán cầu thủ mình: chạy theo tay cầm ngay, kéo dần về vị trí chủ phòng (ngoại suy theo độ trễ)
  const me = m.ctl[1];
  if (me && me.stun <= 0 && m.phase === 'play') {
    const ai = m.sk.indexOf(me), ahead = NET.sample(-Math.min(200, NET.rtt || 100)), p = m.pred && m.pred.i === ai ? m.pred : (m.pred = { i: ai, x: me.x, y: me.y, vx: me.vx, vy: me.vy, face: me.face });
    const st = stOf(me), has = pk.owner === me, slow = me.charging ? 0.55 : 1;
    stepSkater(p, inp.x * slow, inp.y * slow, dt, { max: st.max * (has ? 0.94 : 1), acc: st.acc, glide: st.glide }); wall(p, SK_R);
    const tx = ahead ? ahead['x' + ai] : me.x, ty = ahead ? ahead['y' + ai] : me.y;
    if (Math.hypot(tx - p.x, ty - p.y) > 3) { p.x = tx; p.y = ty; p.vx = me.vx; p.vy = me.vy; }
    else { p.x += (tx - p.x) * 0.06; p.y += (ty - p.y) * 0.06; p.vx += (me.vx - p.vx) * 0.06; p.vy += (me.vy - p.vy) * 0.06; }
    me.x = p.x; me.y = p.y; me.face = p.face;
    if (has) { const [sx, sy] = stickPt(me); pk.x = sx; pk.y = sy; }
  } else m.pred = null;
  if (pk.owner && pk.owner !== me) { const [sx, sy] = stickPt(pk.owner); pk.x = sx; pk.y = sy; }
  // hiệu ứng tại máy khách
  if (m.teams[0].score > prevA || m.teams[1].score > prevB) { const ti = m.teams[1].score > prevB ? 1 : 0; m.lamp = 2.6; FX.text(ST.W / 2, ST.H * 0.38, T('VÀO!', 'GOAL!'), '#fff', 64 * ST.u, 2.2); FX.flash = 0.4; FX.shake = 10; sfx.tone(220, 0.9, 'sawtooth', 0.12, 230); sfx.cheer(0.5); const [gx, gy] = toScreen(RINK.goalX * m.lampSide, 0); FX.burst(gx, gy, 60, [m.teams[ti].col, m.teams[ti].col2, '#ffd23f', '#fff'], 260, 1.4, 5, 220); }
  if (prevPh !== 'play' && m.phase === 'play') sfx.tone(1200, 0.12, 'square', 0.1);
  if (!pk.owner && Math.hypot(pk.vx, pk.vy) - pv0 > 8) sfx.noise(0.12, 0.4, 1500, 1.2);
}
async function netResult(r) {
  const m = M; if (!m || !m.net) return;
  m.phase = 'over'; m.last = r; touchEl.hidden = true; ach('duo');
  const x = r.x || { a: m.teams[0].score, b: m.teams[1].score, h: m.shots }, mine = NET.me ? x.b : x.a, theirs = NET.me ? x.a : x.b;
  if (r.win) { sfx.win(); sfx.cheer(0.4); } else sfx.lose();
  const out = await result({ kicker: '🌐 Online · ' + T('Tỉ số trận ', 'Tally ') + r.wins[0] + ' – ' + r.wins[1], title: r.forfeit ? T('Đối thủ bỏ cuộc – bạn thắng!', 'Rival left – you win!') : r.win ? T('BẠN THẮNG!', 'YOU WIN!') : r.tie ? T('HOÀ!', 'DRAW!') : NET.foeName + T(' THẮNG!', ' WINS!'), win: r.win, big: r.forfeit ? null : mine + ' – ' + theirs, rows: [[T('Cú sút', 'Shots'), (x.h ? (NET.me ? x.h[1] + ' – ' + x.h[0] : x.h[0] + ' – ' + x.h[1]) : '–')]], buttons: NET.active ? [{ id: 'again', label: T('Đấu lại ▶', 'Rematch ▶'), primary: true }, { id: 'leave', label: T('Rời phòng', 'Leave') }] : [{ id: 'new', label: T('Tạo phòng mới', 'New room'), primary: true }, { id: 'menu', label: 'Menu' }] });
  if (M !== m) return;
  if (out === 'again') { if (NET.active) NET.ready(); else { toMenu(); NET.open(); } }
  else if (out === 'new') { toMenu(); NET.open(); }
  else if (out === 'leave') { NET.leave(true); toMenu(); } else toMenu();
}
function spray(s, n) { const [x, y] = toScreen(s.x, s.y); FX.burst(x, y, n, ['#ffffff', '#dff2ff'], 90, 0.35, 2, 0, 3); }
// ---------- Hiển thị ----------
let V = { ppm: 10, cx: 0, cy: 0, rot: false };
function toScreen(x, y) { if (V.flip) { x = -x; y = -y; } return V.rot ? [V.cx + y * V.ppm, V.cy - x * V.ppm] : [V.cx + x * V.ppm, V.cy + y * V.ppm]; }
function layout(W, H) {
  const rot = ST.portrait, sa = Hub.safe || { t: 0, b: 0 }, tw = rot ? 2 * RINK.hy + 3 : 2 * RINK.hx + 3, th = rot ? 2 * RINK.hx + 3 : 2 * RINK.hy + 3;
  const topPad = rot ? 0 : 44 + sa.t, botPad = rot ? 0 : (Hub.isTouch ? 6 : 6);
  const ppm = Math.min(W / tw, (H - topPad - botPad) / th);
  V = { ppm, cx: W / 2, cy: topPad + (H - topPad - botPad) / 2, rot, flip: !!(M && M.flip) };
}
let rinkSp = null, crowdSp = null;
function rinkSprite() {
  const ppm = V.ppm, key0 = ppm.toFixed(2) + V.rot;
  if (rinkSp && rinkSp.key === key0) return rinkSp;
  const pad = 1.6, w = (2 * RINK.hx + pad * 2) * ppm, h = (2 * RINK.hy + pad * 2) * ppm;
  rinkSp = sprite(w, h, (c) => {
    c.translate(w / 2, h / 2); c.scale(ppm, ppm);
    const rr = (r) => { c.beginPath(); c.roundRect(-RINK.hx - r, -RINK.hy - r, 2 * (RINK.hx + r), 2 * (RINK.hy + r), RINK.cr + r); };
    // bảng quảng cáo / thành
    rr(0.9); c.fillStyle = '#1a2440'; c.fill(); rr(0.55); c.fillStyle = '#f4f6fa'; c.fill(); rr(0.42); c.fillStyle = '#ffd23f'; c.fill();
    rr(0.32);
    const ads = ['#e8323c', '#2f6ff0', '#2fd07a', '#ff8a1f', '#8a2be2'];
    c.save(); c.clip(); for (let k = -6; k <= 6; k++) { c.fillStyle = ads[(k + 12) % ads.length]; c.fillRect(k * 5 - 2, -RINK.hy - 1, 3.4, 0.7); c.fillRect(k * 5 - 0.6, RINK.hy + 0.3, 3.4, 0.7); } c.restore();
    rr(0); const g = c.createRadialGradient(0, 0, 2, 0, 0, RINK.hx); g.addColorStop(0, '#f6fbff'); g.addColorStop(1, '#dbe9f6'); c.fillStyle = g; c.fill();
    c.save(); c.clip();
    // vết xước băng
    c.strokeStyle = 'rgba(150,180,210,.18)'; c.lineWidth = 0.05; for (let i = 0; i < 160; i++) { const x = (Math.random() - 0.5) * 60, y = (Math.random() - 0.5) * 26, r = 1 + Math.random() * 5, a = Math.random() * 6; c.beginPath(); c.arc(x, y, r, a, a + 0.8 + Math.random()); c.stroke(); }
    // vạch
    c.fillStyle = 'rgba(220,40,60,.85)'; c.fillRect(-0.15, -RINK.hy, 0.3, RINK.hy * 2);
    c.fillStyle = 'rgba(40,90,220,.85)'; for (const s of [-1, 1]) c.fillRect(s * RINK.blue - 0.15, -RINK.hy, 0.3, RINK.hy * 2);
    c.fillStyle = 'rgba(220,40,60,.8)'; for (const s of [-1, 1]) c.fillRect(s * RINK.goalX - 0.03, -RINK.hy, 0.06, RINK.hy * 2);
    c.strokeStyle = 'rgba(40,90,220,.85)'; c.lineWidth = 0.1; c.beginPath(); c.arc(0, 0, 4.5, 0, TAU); c.stroke(); c.fillStyle = 'rgba(40,90,220,.9)'; c.beginPath(); c.arc(0, 0, 0.3, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(220,40,60,.75)'; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const x = sx * 20, y = sy * 6.7; c.beginPath(); c.arc(x, y, 4.5, 0, TAU); c.stroke(); c.fillStyle = 'rgba(220,40,60,.85)'; c.beginPath(); c.arc(x, y, 0.3, 0, TAU); c.fill(); c.beginPath(); c.arc(sx * 5.5, y, 0.3, 0, TAU); c.fill(); }
    // khu thủ môn
    for (const s of [-1, 1]) { c.fillStyle = 'rgba(90,170,255,.35)'; c.beginPath(); c.moveTo(s * RINK.goalX, -1.8); c.arc(s * RINK.goalX, 0, 1.8, -Math.PI / 2, Math.PI / 2, s > 0); c.closePath(); c.fill(); c.strokeStyle = 'rgba(220,40,60,.8)'; c.lineWidth = 0.06; c.stroke(); }
    // logo giữa sân
    c.fillStyle = 'rgba(63,169,255,.12)'; c.beginPath(); c.arc(0, 0, 3.6, 0, TAU); c.fill(); c.fillStyle = 'rgba(30,60,140,.25)'; c.font = '900 1.6px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('★', 0, 0.1);
    c.restore();
    // khung thành
    for (const s of [-1, 1]) { const g0 = s * RINK.goalX, d = s * RINK.netD, w2 = RINK.netW / 2; c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(Math.min(g0, g0 + d), -w2, Math.abs(d), w2 * 2); c.strokeStyle = 'rgba(120,120,140,.6)'; c.lineWidth = 0.03; for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(g0, -w2 + k * w2 / 4); c.lineTo(g0 + d, -w2 + k * w2 / 4); c.stroke(); c.beginPath(); c.moveTo(g0 + d * k / 8, -w2); c.lineTo(g0 + d * k / 8, w2); c.stroke(); } c.strokeStyle = '#e8283a'; c.lineWidth = 0.16; c.beginPath(); c.moveTo(g0, -w2); c.lineTo(g0 + d, -w2); c.lineTo(g0 + d, w2); c.lineTo(g0, w2); c.stroke(); }
  });
  rinkSp.key = key0; return rinkSp;
}
function crowd(W, H) {
  if (crowdSp && crowdSp.w === W && crowdSp.h === H) return crowdSp;
  crowdSp = sprite(W, H, (c) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1124'); g.addColorStop(1, '#141c38'); c.fillStyle = g; c.fillRect(0, 0, W, H); const cols = ['#e8323c', '#2f6ff0', '#ffd23f', '#f4f4f4', '#2fd07a', '#ff8a1f']; for (let y = 6; y < H; y += 11) for (let x = 4 + (y % 22 ? 5 : 0); x < W; x += 10) { if (Math.random() < 0.18) continue; c.globalAlpha = 0.35 + Math.random() * 0.25; c.fillStyle = cols[(Math.random() * cols.length) | 0]; c.beginPath(); c.arc(x, y + 3, 3.2, 0, TAU); c.fill(); c.fillStyle = '#e8c4a0'; c.beginPath(); c.arc(x, y - 1.5, 2, 0, TAU); c.fill(); } c.globalAlpha = 1; }, 1);
  return crowdSp;
}
function render() {
  const c = ST.ctx, W = ST.W, H = ST.H; ST.reset();
  if (!M) return;
  layout(W, H);
  c.drawImage(crowd(Math.ceil(W), Math.ceil(H)), 0, 0, W, H);
  const [ox, oy] = FX.offset(); c.save(); c.translate(ox, oy);
  const rs = rinkSprite();
  c.save(); c.translate(V.cx, V.cy); if (V.rot) c.rotate(-Math.PI / 2); if (V.flip) c.rotate(Math.PI); c.drawImage(rs, -rs.w / 2, -rs.h / 2, rs.w, rs.h); c.restore();
  // đèn bàn thắng
  if (M.lamp > 0 && (M.lamp * 6 | 0) % 2) { const [lx, ly] = toScreen((RINK.goalX + 1.6) * M.lampSide, 0); const g = c.createRadialGradient(lx, ly, 0, lx, ly, V.ppm * 5); g.addColorStop(0, 'rgba(255,40,40,.8)'); g.addColorStop(1, 'rgba(255,40,40,0)'); c.fillStyle = g; c.beginPath(); c.arc(lx, ly, V.ppm * 5, 0, TAU); c.fill(); }
  // bóng đổ + người
  const pk = M.pk;
  for (const g of M.gk) drawGoalie(c, g);
  const ord = M.sk.slice().sort((a, b) => (V.rot ? -a.x + b.x : a.y - b.y));
  for (const s of ord) drawSkater(c, s);
  // puck
  if (pk.trail.length > 1 && Math.hypot(pk.vx, pk.vy) > 8) { c.strokeStyle = 'rgba(30,30,50,.25)'; c.lineWidth = PK_R * V.ppm * 1.6; c.lineCap = 'round'; c.beginPath(); const p0 = toScreen(pk.trail[0][0], pk.trail[0][1]); c.moveTo(p0[0], p0[1]); for (const t of pk.trail) { const p = toScreen(t[0], t[1]); c.lineTo(p[0], p[1]); } c.stroke(); }
  const [px, py] = toScreen(pk.x, pk.y), pr = Math.max(3, PK_R * V.ppm * 1.25);
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(px + 1.5, py + 2, pr, pr * 0.8, 0, 0, TAU); c.fill(); c.fillStyle = '#111118'; c.beginPath(); c.arc(px, py, pr, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(px - pr * 0.3, py - pr * 0.3, pr * 0.35, 0, TAU); c.fill();
  FX.draw(c);
  c.restore();
  if (M.kind !== 'demo') hud(c, W, H);
  FX.drawText(c);
  if (FX.flash) { c.fillStyle = 'rgba(255,255,255,' + FX.flash * 0.45 + ')'; c.fillRect(0, 0, W, H); }
}
function drawSkater(c, s) {
  const m = M, t = m.teams[s.ti], [x, y] = toScreen(s.x, s.y), r = Math.max(7, SK_R * V.ppm * 1.15), fa = (V.rot ? s.face - Math.PI / 2 : s.face) + (V.flip ? Math.PI : 0);
  const hum = t.human >= 0 && m.ctl[t.human] === s;
  c.fillStyle = 'rgba(0,10,40,.22)'; c.beginPath(); c.ellipse(x + 2, y + 3, r * 1.05, r * 0.85, 0, 0, TAU); c.fill();
  if (hum) { c.strokeStyle = m.net ? (t.human === NET.me ? '#ffd23f' : '#ff5fa2') : m.humans === 2 ? (t.human ? '#3fa9ff' : '#ff4d6d') : '#ffd23f'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 1.45, 0, TAU); c.stroke(); c.fillStyle = c.strokeStyle; c.beginPath(); c.moveTo(x, y - r * 2.4); c.lineTo(x - 5, y - r * 3.1); c.lineTo(x + 5, y - r * 3.1); c.fill(); if (s.charging) { c.lineWidth = 4; c.strokeStyle = s.charge > 0.85 ? '#ff4d2a' : '#fff'; c.beginPath(); c.arc(x, y, r * 1.8, -Math.PI / 2, -Math.PI / 2 + TAU * s.charge); c.stroke(); } }
  if (s.dashT > 0) { c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; for (let k = 1; k <= 3; k++) { c.beginPath(); c.arc(x - Math.cos(fa) * k * r * 0.5, y - Math.sin(fa) * k * r * 0.5, r * (1 - k * 0.15), 0, TAU); c.stroke(); } }
  c.save(); c.translate(x, y); c.rotate(fa);
  // gậy
  const sw = s.charging ? -0.9 * s.charge : Math.sin(s.ph * 3) * 0.15;
  c.save(); c.rotate(0.35 + sw); c.strokeStyle = '#3a2a1a'; c.lineWidth = Math.max(2, r * 0.22); c.lineCap = 'round'; c.beginPath(); c.moveTo(r * 0.3, r * 0.4); c.lineTo(r * 1.55, r * 0.15); c.stroke(); c.strokeStyle = '#111'; c.lineWidth = Math.max(2.5, r * 0.3); c.beginPath(); c.moveTo(r * 1.5, r * 0.15); c.lineTo(r * 1.65, -r * 0.25); c.stroke(); c.restore();
  // chân trượt
  const st = Math.sin(s.ph * 4) * r * 0.3 * Math.min(1, Math.hypot(s.vx, s.vy) / 4);
  c.fillStyle = '#222'; c.beginPath(); c.ellipse(-r * 0.2 + st, -r * 0.45, r * 0.42, r * 0.16, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-r * 0.2 - st, r * 0.45, r * 0.42, r * 0.16, 0, 0, TAU); c.fill();
  // thân áo
  c.fillStyle = s.stun > 0 ? shade(t.col, 0.3) : t.col; c.beginPath(); c.ellipse(0, 0, r * 0.75, r, 0, 0, TAU); c.fill();
  c.strokeStyle = t.col2; c.lineWidth = Math.max(1.5, r * 0.16); c.beginPath(); c.ellipse(0, 0, r * 0.62, r * 0.86, 0, Math.PI * 0.6, Math.PI * 1.4); c.stroke();
  c.fillStyle = t.col2; c.beginPath(); c.arc(r * 0.15, 0, r * 0.45, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(r * 0.05, -r * 0.15, r * 0.15, 0, TAU); c.fill();
  c.restore();
  if (s.stun > 0) txt(c, '💫', x, y - r * 1.6, 12, '#fff', 'center', 900, false);
  if (r > 9) txt(c, String(s.num), x, y + r * 1.75, Math.max(9, r * 0.75), '#fff', 'center', 900);
}
function drawGoalie(c, g) {
  const t = M.teams[g.ti], [x, y] = toScreen(g.x, g.y), r = Math.max(8, 0.8 * V.ppm * 1.1), side = t.side, fa = (V.rot ? (side > 0 ? Math.PI : 0) - Math.PI / 2 : (side > 0 ? Math.PI : 0)) + (V.flip ? Math.PI : 0);
  c.fillStyle = 'rgba(0,10,40,.22)'; c.beginPath(); c.ellipse(x + 2, y + 3, r * 1.1, r * 0.9, 0, 0, TAU); c.fill();
  c.save(); c.translate(x, y); c.rotate(fa);
  c.fillStyle = '#f4f4f4'; c.beginPath(); c.roundRect(-r * 0.5, -r * 1.05, r * 0.7, r * 0.55, 4); c.fill(); c.beginPath(); c.roundRect(-r * 0.5, r * 0.5, r * 0.7, r * 0.55, 4); c.fill();
  c.fillStyle = t.col; c.beginPath(); c.ellipse(0, 0, r * 0.7, r * 0.95, 0, 0, TAU); c.fill();
  c.fillStyle = t.col2; c.beginPath(); c.roundRect(r * 0.2, -r * 1.15, r * 0.5, r * 0.6, 3); c.fill();
  c.fillStyle = '#1b1b25'; c.beginPath(); c.arc(r * 0.6, r * 0.75, r * 0.32, 0, TAU); c.fill();
  c.fillStyle = '#e8e8f0'; c.beginPath(); c.arc(r * 0.1, 0, r * 0.45, 0, TAU); c.fill(); c.strokeStyle = '#444'; c.lineWidth = 1.2; for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(r * 0.35, k * r * 0.18); c.lineTo(r * 0.55, k * r * 0.18); c.stroke(); }
  c.restore();
}
function hud(c, W, H) {
  const m = M, u = ST.u, sa = Hub.safe || { t: 0, l: 0, r: 0 };
  const w = 250 * u, x = W / 2 - w / 2, hh = 34 * u, yy = V.rot && m.humans === 2 && Hub.isTouch ? H / 2 - hh / 2 : 6 + sa.t;
  c.save();
  pill(c, x, yy, w, hh, 'rgba(8,12,30,.78)');
  const [A, B] = m.flip ? [m.teams[1], m.teams[0]] : m.teams;
  c.fillStyle = A.col; c.beginPath(); c.roundRect(x + 4, yy + 4, 22 * u, hh - 8, 6); c.fill(); c.fillStyle = B.col; c.beginPath(); c.roundRect(x + w - 4 - 22 * u, yy + 4, 22 * u, hh - 8, 6); c.fill();
  txt(c, A.short, x + 32 * u, yy + hh / 2, 12 * u, '#fff', 'left', 900, false); txt(c, B.short, x + w - 32 * u, yy + hh / 2, 12 * u, '#fff', 'right', 900, false);
  txt(c, A.score + ' – ' + B.score, W / 2 - 34 * u, yy + hh / 2, 18 * u, '#fff', 'center', 900, false);
  const cl = Math.max(0, m.clock), mm = Math.floor(cl / 60), ss = Math.floor(cl % 60);
  txt(c, (m.ot ? 'OT' : T('H', 'P') + m.period) + ' · ' + mm + ':' + (ss < 10 ? '0' : '') + ss, W / 2 + 40 * u, yy + hh / 2, 13 * u, cl < 10 ? '#ffb0b0' : '#bfe9ff', 'center', 900, false);
  c.restore();
  if (m.net && NET.dropped) txt(c, T('Đang nối lại…', 'Reconnecting…'), W / 2, H * 0.42, 22 * u, '#ffd23f', 'center', 900);
  if (m.phase === 'face') txt(c, m.faceT > 0.5 ? T('Giao bóng…', 'Face-off…') : T('ĐÁNH!', 'GO!'), W / 2, H * 0.3, 26 * u, '#fff', 'center', 900);
}
// ---------- Menu ----------
const TABS = [['cup', 'Cúp băng', 'Ice Cup'], ['quick', 'Giao hữu', 'Friendly'], ['duo', '2 người', '2 players'], ['shop', 'Đội bóng', 'Team']];
function menu() {
  mode = 'menu'; Hub.idle = true; show('menu'); $('back').hidden = true; touchEl.hidden = true;
  $('logo').textContent = T('KHÚC CÔN CẦU BĂNG', 'ICE HOCKEY CLASH');
  $('tag').textContent = T('Trượt, chuyền, sút căng – nâng cúp băng!', 'Skate, pass, rip a slapshot – lift the Ice Cup!');
  const stars = TEAMS.reduce((s, t, i) => s + (P.stars[i] || 0), 0);
  $('chips').innerHTML = '<span class="k-chip">' + coinSvg + fmt(P.coins) + '</span><span class="k-chip">★ ' + stars + '/' + TEAMS.length * 3 + '</span><span class="k-chip">🥅 ' + P.goals + '</span>';
  $('tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" aria-pressed="' + (P.tab === t[0]) + '">' + T(t[1], t[2]) + '</button>').join('');
  let h = '';
  const tcard = (t, i, attr, open) => '<button class="k-card tcard" ' + attr + (open ? '' : ' disabled') + ' style="--a:' + t.col + ';--b:' + t.col2 + '"><span class="k-n">' + T('TRẬN ', 'MATCH ') + (i + 1) + '</span><b>' + esc(T(t.name, t.name_en)) + '</b><small>' + (open ? T('Sức mạnh ', 'Strength ') + '★'.repeat(1 + Math.round(t.sk * 4)) : '🔒 ' + T('thắng trận trước', 'win previous match')) + '</small>' + (open ? '<span class="k-stars">' + [0, 1, 2].map((q) => '<i class="k-st' + (q < (P.stars[i] || 0) ? ' on' : '') + '">★</i>').join('') + '</span>' : '') + '</button>';
  if (P.tab === 'cup') h += '<div class="k-grid">' + TEAMS.map((t, i) => tcard(t, i, 'data-cup="' + i + '"', i <= P.cup)).join('') + '</div><p class="k-note" style="margin-top:8px">' + T('3 hiệp × 80 giây. Thắng để gặp đội mạnh hơn. ⭐ thắng · ⭐ cách 2 bàn · ⭐ giữ sạch lưới.', '3 periods × 80 s. Win to face a stronger team. ⭐ win · ⭐ by 2+ · ⭐ clean sheet.') + '</p>';
  else if (P.tab === 'quick') h += '<div class="k-grid">' + TEAMS.map((t, i) => tcard(t, i, 'data-q="' + i + '"', i <= P.cup)).join('') + '</div>';
  if (P.tab === 'cup' || P.tab === 'quick') h += DF.html(T('đội máy', 'CPU team'));
  else if (P.tab === 'duo') {
    const NETB = NET.supported;
    h += '<p class="k-note">' + T('Hai người đối đầu trên một màn hình: mỗi người điều khiển một đội 2 cầu thủ (thủ môn tự động). Máy tính: W A S D + F sút + G chuyền và phím mũi tên + Enter sút + Shift phải chuyền.', 'Head-to-head on one screen: each player runs a 2-skater team (goalies are automatic). Keyboard: W A S D + F shoot + G pass vs arrows + Enter shoot + Right Shift pass.') + '</p>';
    if (NETB) h += '<p class="k-note">' + T('🌐 Online: mỗi người một máy, điều khiển đội mình như chơi một mình (cần ảo + SÚT + CHUYỀN). 3 hiệp, hoà thì đá hiệp phụ bàn vàng.', '🌐 Online: one device each, control your team just like single-player (joystick + SHOOT + PASS). 3 periods, golden-goal overtime on a draw.') + '</p>';
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="duo"' + (NETB ? ' style="flex:1 1 170px;min-width:0;max-width:320px;padding:0 14px"' : '') + '>' + T('▶ ĐỐI ĐẦU', '▶ FACE OFF') + '</button>' + (NETB ? '<button class="k-go" data-go="net" style="background:linear-gradient(#5ab8ff,#2f6ff0);flex:1 1 170px;min-width:0;max-width:320px;padding:0 14px">🌐 Online</button>' : '') + '</div>';
  }
  else {
    h += '<div class="k-shop">' + UPG.map((u) => { const lv = P.up[u.id] || 0, cost = upCost(u, lv); return '<div class="k-item"><b>' + u.icon + ' ' + esc(T(u.name, u.name_en)) + '</b>' + (lv >= 5 ? '<button class="k-buy eq" disabled>MAX</button>' : '<button class="k-buy" data-up="' + u.id + '"' + (P.coins < cost ? ' disabled' : '') + '>' + coinSvg + fmt(cost) + '</button>') + '<div class="k-lvl">' + [0, 1, 2, 3, 4].map((i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div><small>' + esc(T(u.d, u.d_en)) + '</small></div>'; }).join('') + '</div>';
    h += '<p class="k-h">' + T('Áo đấu', 'Jersey') + '</p><div class="jers">' + JERSEYS.map((j, i) => '<button class="jer" data-j="' + i + '" aria-pressed="' + (P.jersey === i) + '" style="--a:' + j[0] + ';--b:' + j[1] + '" aria-label="' + T('Áo ', 'Jersey ') + (i + 1) + '"></button>').join('') + '</div>';
  }
  $('panel').innerHTML = h;
  $('note').innerHTML = Hub.isTouch ? T('Cần ảo để trượt · giữ SÚT rồi thả (giữ lâu = sút căng) · CHUYỀN cho đồng đội · không có puck: SÚT = lao vào va chạm, CHUYỀN = đổi người', 'Joystick to skate · hold SHOOT and release (longer = harder) · PASS to your teammate · without the puck: SHOOT = body check, PASS = switch player') : T('<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>/<kbd>←</kbd><kbd>→</kbd> trượt · giữ <kbd>Space</kbd> sút · <kbd>K</kbd>/<kbd>Shift</kbd> chuyền · không có puck: <kbd>Space</kbd> va chạm, <kbd>K</kbd> đổi người', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>/arrows skate · hold <kbd>Space</kbd> to shoot · <kbd>K</kbd>/<kbd>Shift</kbd> pass · no puck: <kbd>Space</kbd> check, <kbd>K</kbd> switch');
}
DF.bind($('panel'), () => menu());
$('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; sfx.click(); P.tab = b.dataset.tab; P.save(); menu(); };
$('panel').onclick = (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; sfx.click(); const d = t.dataset;
  if (d.cup != null) start('cup', { opp: +d.cup });
  else if (d.q != null) start('quick', { opp: +d.q });
  else if (d.go === 'duo') start('duo');
  else if (d.go === 'net') { if (NET.active) NET.ready(); else NET.open(); }
  else if (d.up) { const u = UPG.find((q) => q.id === d.up), lv = P.up[u.id] || 0, cost = upCost(u, lv); if (P.coins >= cost && lv < 5) { P.coins -= cost; P.up[u.id] = lv + 1; P.save(); sfx.coin(); if (UPG.every((q) => (P.up[q.id] || 0) >= 5)) ach('allup'); menu(); } }
  else if (d.j != null) { P.jersey = +d.j; P.save(); menu(); }
};
function toMenu() { if (M && M.net && NET.active) NET.leave(true); closeResult(); FX.clear(); M = null; menu(); }
$('back').onclick = () => { sfx.click(); toMenu(); };
Hub.onBack(() => { if (mode === 'play') { toMenu(); return true; } return false; });
Hub.on('restart', () => { if (M && M.net) return; if (mode === 'play' && M) start(M.kind, { opp: M.opp }); });
run(update, render);
menu();
window.__t = { net: NET, get mode() { return mode; }, get M() { return M; }, P, start, menu, ff(n) { for (let i = 0; i < n && M && mode === 'play'; i++) update(1 / 120); }, auto() { M.teams.forEach((t) => { t.human = -1; }); } };
