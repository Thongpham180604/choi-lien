// Săn Trùm Mưa Đạn – bắn máy bay dọc, chuỗi 12 trùm nhiều giai đoạn, sượt đạn nạp bom, nâng cấp giữa trận, 2 người hợp sức.
import { Hub, T, $, clamp, lerp, rand, store, stage, keyboard, gamepads, touchPad, snd, music, fx, txt, rr, glow, bar, sprite, esc, fmt, fmtTime, ui as mkUI } from './kit.js';
import { BOSSES, SHIPS, UPGRADES } from './bosses.js';
import { Net2P, lerp as nl, q1, q2 } from './net2p.js';

const TAU = Math.PI * 2, PI = Math.PI;
const S = stage({ minW: 360, minH: 540 });
const ctx = S.ctx, K = keyboard(), GP = gamepads(), F = fx(), U = mkUI($('ui'));
const FW = 360;
let FH = 540, OX = 0, OY = 0;
const padSolo = touchPad($('play'), [{ side: 'l', items: [] }, { side: 'r', items: [{ id: 'bomb', kind: 'btn', label: '💣', aria: 'bomb' }] }], { overlay: true });
const padCoop = touchPad($('play'), [{ side: 'l', items: [{ id: 'b1', kind: 'btn', label: '💣', cls: 'sm p1', aria: 'p1 bomb' }] }, { side: 'r', items: [{ id: 'b2', kind: 'btn', label: '💣', cls: 'sm p2', aria: 'p2 bomb' }] }], { overlay: true });
$('pauseBtn').style.display = 'none'; Hub.menuPos = 'tr'; // [w28] nút ☰ của Hub (cùng chỗ góc phải) thay nút tạm dừng riêng – chỉ một lối vào menu

const sv = store('save', { chips: 0, best: 0, reach: 0, ships: ['falcon'], ship: 'falcon', ship2: 'wisp', meta: { dmg: 0, life: 0, bomb: 0 }, medals: {}, hard: false, clears: 0, grazeAll: 0 });
const D = sv.data;
const A = { FW, get FH() { return FH; }, rnd: Math.random };
let mode = 'menu', G = null, tAll = 0, online = false;
// 🌐 online: chủ phòng ghi hiệu ứng/âm thanh/đạn mới để khách phát lại đúng lúc
const evq = []; let noRec = 0, sDepth = 0;
const GU = () => online && !net.host;
function rec(e) { if (online && net.host && !noRec && evq.length < 900) evq.push(e); }
const rq = (a) => a.map((v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v));
for (const k of ['burst', 'ring', 'text', 'shake', 'flash']) { const f = F[k]; F[k] = (...a) => { rec(['f', k, rq(a)]); return f(...a); }; }
for (const k of Object.keys(snd)) { const f = snd[k]; if (typeof f !== 'function') continue; snd[k] = function (...a) { if (!sDepth) rec(['s', k, rq(a)]); sDepth++; try { return f.apply(this, a); } finally { sDepth--; } }; }

// ---------- bố cục ----------
function layout() { FH = clamp(S.H, 540, 760); OX = (S.W - FW) / 2; OY = (S.H - FH) / 2; }
S.onResize(layout); layout();
const wide = () => S.W >= FW + 300;

// ---------- sprite đạn ----------
const SPR = new Map();
function bulSprite(k, c) {
  const key = k + c; let s = SPR.get(key); if (s) return s;
  const R = { orb: 9, rice: 9, big: 15, star: 10, bub: 20, seed: 11, missile: 11 }[k] || 9, d = 3, cv = document.createElement('canvas'); cv.width = cv.height = R * 2 * d; const g = cv.getContext('2d'); g.scale(d, d); g.translate(R, R);
  const gl = g.createRadialGradient(0, 0, 0, 0, 0, R); gl.addColorStop(0, c); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.55; g.fillStyle = gl; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.globalAlpha = 1;
  if (k === 'rice') { g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 7, 3.6, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 4.6, 1.8, 0, 0, TAU); g.fill(); }
  else if (k === 'star') { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i % 2 ? 2.6 : 6; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 2, 0, TAU); g.fill(); }
  else if (k === 'missile') { g.fillStyle = c; g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, -4); g.lineTo(-3, 0); g.lineTo(-5, 4); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(-1, -1, 6, 2); }
  else if (k === 'seed') { g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 7, 5, 0, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-4, 0); g.lineTo(5, 0); g.stroke(); }
  else { const r = k === 'big' ? 8.5 : k === 'bub' ? 13 : 4.8; g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * 0.58, 0, TAU); g.fill(); if (k === 'bub') { g.globalAlpha = 0.6; g.fillStyle = c; g.beginPath(); g.arc(-3, -3, 4, 0, TAU); g.fill(); } }
  s = { cv, R }; SPR.set(key, s); return s;
}
const BR = { orb: 4.2, rice: 3.4, big: 7.5, star: 4.4, bub: 11, seed: 5, missile: 4.5 };

// ---------- API bắn đạn cho trùm ----------
A.shot = (x, y, ang, spd, o = {}) => {
  if (!G || G.bul.length > 1400) return;
  const sp = spd * G.spd;
  const b = { x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, k: o.k || 'orb', c: o.c || '#fff', r: o.r ? o.r * 0.82 : BR[o.k || 'orb'], t: 0, acc: (o.acc || 0) * G.spd, max: (o.max || 0) * G.spd, turn: o.turn || 0, life: o.life || 0, split: o.split, bounce: o.bounce || 0, home: o.home || 0, homeT: o.homeT || 0, stop: o.stop, wait: o.wait, reaim: o.reaim, gz: 0, sc: o.r ? o.r / BR[o.k || 'orb'] * 0.82 : 1 };
  G.bul.push(b); if (online && net.host && !noRec) recShot(b);
};
A.ring = (x, y, n, spd, off = 0, o) => { n = Math.round(n * G.dens); for (let i = 0; i < n; i++) A.shot(x, y, off + i / n * TAU, spd, o); };
A.fan = (x, y, ang, n, spread, spd, o) => { n = Math.max(1, Math.round(n * G.dens)); for (let i = 0; i < n; i++) A.shot(x, y, ang + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), spd, o); };
A.aim = (x, y) => { const p = nearest(x, y); return p ? Math.atan2(p.y - y, p.x - x) : PI / 2; };
A.laser = (x, y, ang, o = {}) => { rec(['L', { x: q1(x), y: q1(y), ang: q2(ang), o }]); G.las.push({ x, y, ang, w: o.w || 14, warn: o.warn || 1, dur: o.dur || 1, c: o.c || '#fff', rot: (o.rot || 0) * (G.hard ? 1.1 : 1), track: o.track || 0, bind: o.bind, twin: o.twin, t: 0, len: o.bind === 'h1' ? 150 : o.bind === 'h2' ? 235 : 1200 }); snd.tone(220, 0.4, { type: 'sawtooth', vol: 0.04, slide: 440, lp: 1500 }); };
A.minion = (x, y, s) => { G.min.push({ x, y, vx: s ? s * 70 : 0, vy: 90, hp: 14 * G.hpMul, t: 0, sh: rand(0.6, 1.1), s }); };
A.every = (B, id, per, fn) => { B.tm[id] = (B.tm[id] || 0) + G.dt; per /= G.rate; while (B.tm[id] >= per) { B.tm[id] -= per; B.cnt[id] = (B.cnt[id] || 0) + 1; fn(B.cnt[id]); } };
function nearest(x, y) { let best = null, bd = 1e9; for (const p of G.pl) if (p.alive) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = p; } } return best; }

// ---------- trận đấu ----------
function newGame(o) {
  if (!o.online && net.active) net.leave(true);
  online = !!o.online; evq.length = 0; noRec = 0; gq.bq = gq.gz = gq.hq = 0; gq.lock = 0;
  const hard = !!o.hard, coop = !!o.coop;
  G = { coop, hard, practice: o.practice != null, bi: o.practice != null ? o.practice : (o.start || 0), startBi: o.practice != null ? o.practice : (o.start || 0), score: 0, chips: 0, graze: 0, lives: 2 + D.meta.life, ups: {}, bul: [], pb: [], las: [], min: [], items: [], B: null, st: 'intro', stT: 0, dt: 0, spd: hard ? 1.18 : 1, dens: hard ? 1.25 : 1, rate: hard ? 1.12 : 1, hpMul: 1, slow: 0, time: 0, bossT: 0, hitB: false, bombB: false, kills: 0, beaten: 0 };
  G.hpMul = 2 * (hard ? 1.25 : 1) * (coop ? 1.6 : 1);
  if (!G.practice && G.startBi > 0) { // bắt đầu từ chương 2/3: tặng sẵn nâng cấp
    const gift = ['dmg', 'rate', 'opt', 'bomb', 'dmg', 'life', 'rate', 'opt'].slice(0, G.startBi === 4 ? 4 : 8);
    for (const u of gift) addUp(u, true);
  }
  G.pl = [mkPlayer(0, coop ? D.ship : D.ship)]; if (coop) G.pl.push(mkPlayer(1, online ? D.ship : D.ship2));
  if (online) G.pl.forEach((p) => { p.sp = 1; p.bq0 = p.gz0 = p.hq0 = 0; });
  mode = 'play'; U.hide(); $('pauseBtn').hidden = false; F.clear();
  showPad(); Hub.started(); spawnBoss();
}
function mkPlayer(i, ship) {
  const sh = SHIPS.find((s) => s.id === ship) || SHIPS[0];
  return { i, sh, x: FW / 2 + (G.coop ? (i ? 50 : -50) : 0), y: FH - 70, alive: true, inv: 2, bombs: 2 + D.meta.bomb, gauge: 0, shield: 0, shT: 0, fT: 0, sT: 0, bombT: 0, deadT: 0, opt: [], tilt: 0 };
}
function addUp(id, silent) {
  G.ups[id] = (G.ups[id] || 0) + 1;
  if (id === 'life') G.lives++;
  if (id === 'bomb') for (const p of G.pl || []) p.bombs = Math.min(8, p.bombs + 1);
  if (id === 'shield') for (const p of G.pl || []) p.shield = 1;
  if (!silent) snd.power();
}
const up = (id) => G.ups[id] || 0;
function spawnBoss() {
  const def = BOSSES[G.bi];
  const hp = def.hp * G.hpMul;
  G.B = { def, x: FW / 2, y: -90, tx: FW / 2, ty: FH * 0.22, spd: 2.2, hp, maxhp: hp, ph: 0, t: 0, tm: {}, cnt: {}, flash: 0, inv: 0, seg: [], tw: null, hd: PI / 2 };
  if (def.segs) for (let i = 0; i < def.segs; i++) G.B.seg.push({ x: FW / 2, y: -90 - i * 20 });
  if (def.twins) G.B.tw = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  G.st = 'intro'; G.stT = 2.4; G.bossT = 0; G.hitB = false; G.bombB = false; G.bul.length = 0; G.las.length = 0; G.min.length = 0; rec(['SB', G.bi]);
  for (const p of G.pl) if (p.alive) p.inv = Math.max(p.inv, 1);
  snd.noise(1.4, { vol: 0.16, freq: 140, slide: 60 }); for (let i = 0; i < 3; i++) snd.tone(440, 0.22, { type: 'square', vol: 0.06, delay: i * 0.45, lp: 1400 });
  music.play(themeFor(G.bi));
}
function themeFor(i) { return { id: 'b' + i, bpm: 140 + (i % 4) * 6, root: [110, 98, 123.5, 87.3, 116.5, 103.8, 92.5, 130.8, 82.4, 110, 98, 73.4][i], scale: i % 3 === 0 ? [0, 2, 3, 5, 7, 8, 10] : i % 3 === 1 ? [0, 1, 3, 5, 7, 8, 10] : [0, 2, 3, 5, 7, 9, 10], prog: [[0, 5, 3, 4], [0, 1, 0, 6], [0, 3, 4, 5], [0, 6, 5, 4]][i % 4], seed: 300 + i * 7, lead: i % 2 ? 'sawtooth' : 'square', pad: 'triangle', beat: i % 2 ? 'k.k.s.k.k.kks.k.' : 'k...s.k.k.k.s...', bass: 'xxoxxxoxxxoxxxox' }; }
function phaseOf(B) { const fr = 1 - B.hp / B.maxhp; let acc = 0; for (let i = 0; i < B.def.ph.length; i++) { acc += B.def.ph[i].hp; if (fr < acc - 1e-6) return i; } return B.def.ph.length - 1; }

// ---------- điều khiển ----------
const drag = [{ id: null, dx: 0, dy: 0 }, { id: null, dx: 0, dy: 0 }];
const last = new Map();
$('area').addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || e.pointerType === 'mouse') return;
  const [lx] = S.toLocal(e.clientX, e.clientY), i = G && G.coop && !online ? (lx < S.W / 2 ? 0 : 1) : 0;
  if (drag[i].id != null && last.has(drag[i].id)) return;
  drag[i].id = e.pointerId; last.set(e.pointerId, [e.clientX, e.clientY, i]); e.preventDefault();
});
addEventListener('pointermove', (e) => { const l = last.get(e.pointerId); if (!l) return; const k = 1.35 / S.k; drag[l[2]].dx += (e.clientX - l[0]) * k; drag[l[2]].dy += (e.clientY - l[1]) * k; l[0] = e.clientX; l[1] = e.clientY; });
const lift = (e) => { const l = last.get(e.pointerId); if (!l) return; last.delete(e.pointerId); if (drag[l[2]].id === e.pointerId) drag[l[2]].id = null; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
function input(i) {
  const co = G.coop && !online, pads = GP.poll(), g = pads[co ? i : 0] || (co ? null : pads[0]);
  let x = 0, y = 0, focus = false, bomb = false;
  if (!co) {
    if (K.held('ArrowLeft', 'KeyA')) x -= 1; if (K.held('ArrowRight', 'KeyD')) x += 1; if (K.held('ArrowUp', 'KeyW')) y -= 1; if (K.held('ArrowDown', 'KeyS')) y += 1;
    focus = K.held('ShiftLeft', 'ShiftRight', 'KeyZ'); bomb = K.hit('KeyX', 'Space', 'KeyK') || padSolo.tap('bomb');
  } else if (i === 0) {
    if (K.held('KeyA')) x -= 1; if (K.held('KeyD')) x += 1; if (K.held('KeyW')) y -= 1; if (K.held('KeyS')) y += 1;
    focus = K.held('ShiftLeft', 'KeyG'); bomb = K.hit('KeyF', 'Space') || padCoop.tap('b1');
  } else {
    if (K.held('ArrowLeft')) x -= 1; if (K.held('ArrowRight')) x += 1; if (K.held('ArrowUp')) y -= 1; if (K.held('ArrowDown')) y += 1;
    focus = K.held('ShiftRight', 'Period'); bomb = K.hit('Enter', 'Slash', 'NumpadEnter') || padCoop.tap('b2');
  }
  if (g) { if (Math.abs(g.x) > Math.abs(x)) x = g.x; if (Math.abs(g.y) > Math.abs(y)) y = g.y; if (g.rb || g.lb || g.lt || g.rt || g.b) focus = true; if (g.hit('a') || g.hit('x2')) bomb = true; }
  const d = drag[i], dx = d.dx, dy = d.dy; d.dx = d.dy = 0;
  if (window.__bot) { const o = window.__bot(G.pl[online ? net.me : i], G); if (o) ({ x, y, focus, bomb } = { ...{ x, y, focus, bomb }, ...o }); }
  return { x, y, focus, bomb, dx, dy };
}
function showPad() { padSolo.show(!!G && (!G.coop || online) && mode === 'play'); padCoop.show(!!G && G.coop && !online && mode === 'play'); }

// ---------- cập nhật ----------
function update(dt) {
  step(dt);
  if (online && net.host && G && (mode === 'play' || mode === 'pick')) hostPush();
}
function step(dt) {
  tAll += dt; F.update(dt);
  if (online && G && (mode === 'play' || mode === 'pick') && (net.hold || !net.host)) { if (!net.hold) guestUpdate(dt); K.end(); padSolo.end(); padCoop.end(); return; }
  if (mode !== 'play' || !G) { K.end(); padSolo.end(); padCoop.end(); return; }
  G.dt = dt; G.time += dt;
  const B = G.B;
  if (G.st === 'intro') { G.stT -= dt; if (G.stT <= 0) G.st = 'fight'; }
  if (G.st === 'fight') G.bossT += dt;
  // người chơi
  for (const p of G.pl) updPlayer(p, dt);
  // trùm
  if (B && G.st !== 'dead') updBoss(B, dt);
  stepBullets(dt);
  // laser
  for (const L of G.las) updLaser(L, dt);
  G.las = G.las.filter((L) => L.t < L.warn + L.dur);
  // lính
  for (const m of G.min) {
    m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; if (m.t > 0.9) { m.vy = lerp(m.vy, m.t > 5 ? -120 : 0, dt * 2); m.vx = lerp(m.vx, Math.sin(m.t * 1.4 + m.s) * 60, dt); }
    m.sh -= dt; if (m.sh <= 0 && m.t < 5 && G.st === 'fight') { m.sh = 1.1 / G.rate; A.fan(m.x, m.y, A.aim(m.x, m.y), 3, 0.25, 150, { k: 'rice', c: '#ff8a5a' }); }
    for (const p of G.pl) if (p.alive && p.inv <= 0 && p.bombT <= 0 && !(online && p.i !== net.me) && Math.hypot(m.x - p.x, m.y - p.y) < 16) hurtL(p);
  }
  G.min = G.min.filter((m) => { if (m.hp <= 0) { snd.boom(0.4); F.burst(m.x, m.y, ['#ff8a5a', '#ffd34a', '#fff'], 14, 160, { g: 0 }); F.ring(m.x, m.y, '#ff8a5a', 26, 0.3, 3); dropChips(m.x, m.y, 2); G.score += 300; G.kills++; return false; } return m.y > -80 && m.y < FH + 60 && m.t < 12; });
  // đạn người chơi
  updPB(dt);
  noRec++; stepItems(dt); noRec--;
  // chuyển trạng thái
  if (G.st === 'dead') { G.stT -= dt; if (G.stT <= 0 && !G.items.length || G.stT < -2.5) bossDone(); }
  if (G.st === 'over') { G.stT -= dt; if (G.stT <= 0) showOver(false); }
  K.end(); padSolo.end(); padCoop.end();
}
function stepBullets(dt) {
  const sl = G.slow > 0 ? 0.4 : 1; G.slow = Math.max(0, G.slow - dt);
  const nb = [];
  for (const b of G.bul) {
    b.t += dt; const bdt = dt * sl;
    if (b.stop != null) {
      if (b.t >= b.stop && b.t < b.stop + b.wait) { if (!b.frz) { b.frz = 1; b.vx *= 0.001; b.vy *= 0.001; } }
      else if (b.t >= b.stop + b.wait && b.frz === 1) { b.frz = 2; const a = A.aim(b.x, b.y) + rand(-0.08, 0.08), s = b.reaim * G.spd; b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; }
    }
    if (b.turn) { const c = Math.cos(b.turn * bdt), s = Math.sin(b.turn * bdt), vx = b.vx * c - b.vy * s; b.vy = b.vx * s + b.vy * c; b.vx = vx; }
    if (b.home && b.t < b.homeT) { const p = nearest(b.x, b.y); if (p) { const a = Math.atan2(b.vy, b.vx), ta = Math.atan2(p.y - b.y, p.x - b.x); let d = ta - a; d = Math.atan2(Math.sin(d), Math.cos(d)); const na = a + clamp(d, -b.home * bdt, b.home * bdt), sp = Math.hypot(b.vx, b.vy); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } }
    if (b.acc) { const sp = Math.hypot(b.vx, b.vy), ns = b.max ? Math.min(b.max, sp + b.acc * bdt) : sp + b.acc * bdt; if (sp > 0.01) { b.vx *= ns / sp; b.vy *= ns / sp; } }
    b.x += b.vx * bdt; b.y += b.vy * bdt;
    if (b.bounce && (b.x < 4 || b.x > FW - 4)) { b.vx = -b.vx; b.x = clamp(b.x, 4, FW - 4); b.bounce--; }
    if (b.split && b.t >= b.split.at) { noRec++; const s = b.split, off = A.aim(b.x, b.y); for (let i = 0; i < s.n; i++) A.shot(b.x, b.y, off + i / s.n * TAU, s.spd, { k: s.k, c: s.c }); F.ring(b.x, b.y, b.c, 20, 0.25, 2); noRec--; continue; }
    if ((b.life && b.t > b.life) || b.x < -30 || b.x > FW + 30 || b.y < -60 || b.y > FH + 30) continue;
    // va chạm & sượt
    let gone = false;
    for (const p of G.pl) {
      if (!p.alive) continue;
      if (online && p.i !== net.me) { if (p.bombT > 0 && p.sh.id === 'wisp' && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 70 * 70) { gone = true; toPoint(b); break; } continue; }
      const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy, hr = b.r * b.sc + p.sh.hit;
      if (d2 < hr * hr) { if (p.inv <= 0 && p.bombT <= 0) { hurtL(p); gone = true; break; } }
      else if (!b.gz) { const gr = hr + 15 + up('graze') * 5; if (d2 < gr * gr) { b.gz = 1; grazeAdd(p, b); } }
      if (p.bombT > 0 && p.sh.id === 'wisp' && d2 < 70 * 70) { gone = true; toPoint(b); break; }
    }
    if (!gone) nb.push(b);
  }
  G.bul = nb;
}
function stepItems(dt) {
  for (const it of G.items) {
    it.t += dt; const p = nearest(it.x, it.y);
    if (p && (it.t > 0.5 || G.st === 'clear')) { const dx = p.x - it.x, dy = p.y - it.y, d = Math.hypot(dx, dy) || 1, sp = 260 + it.t * 300; it.x += dx / d * sp * dt; it.y += dy / d * sp * dt; if (d < 14) { it.got = true; if (it.k === 'chip') { G.chips++; snd.tone(1500 + (G.chips % 6) * 80, 0.04, { type: 'square', vol: 0.03 }); } else G.score += 10; } }
    else { it.vy += 220 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= 0.97; }
  }
  G.items = G.items.filter((it) => !it.got && it.y < FH + 20);
}
function updPlayer(p, dt) {
  const RM = online && p.i !== net.me, inp = RM ? remoteIn(p) : input(online ? 0 : p.i);
  if (!p.alive) { if (G.lives >= 0 && G.st !== 'over') { p.deadT -= dt; if (p.deadT <= 0) { p.alive = true; p.x = FW / 2; p.y = FH - 60; p.inv = 2.5; p.sp = (p.sp | 0) + 1; } } return; }
  const sp = p.sh.spd * (inp.focus ? 0.45 : 1);
  let mx = inp.x, my = inp.y; const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  p.x += mx * sp * dt + inp.dx; p.y += my * sp * dt + inp.dy;
  p.x = clamp(p.x, 10, FW - 10); p.y = clamp(p.y, 20, FH - 14);
  p.tilt = RM ? inp.tilt : lerp(p.tilt, clamp(mx + inp.dx * 0.15, -1, 1), dt * 10);
  p.focus = inp.focus;
  p.inv = Math.max(0, p.inv - dt); p.bombT = Math.max(0, p.bombT - dt);
  if (up('shield') && !p.shield) { p.shT += dt; if (p.shT > 25) { p.shield = 1; p.shT = 0; F.ring(p.x, p.y, '#7dffe0', 30, 0.4, 3); } }
  if (inp.bomb && p.bombs > 0 && p.bombT <= 0 && G.st !== 'dead') bomb(p);
  // vệ tinh
  const no = Math.min(4, up('opt'));
  while (p.opt.length < no) p.opt.push({ x: p.x, y: p.y });
  p.opt.forEach((o, k) => { const side = k % 2 ? 1 : -1, row = Math.floor(k / 2), tx = p.x + side * (inp.focus ? 16 + row * 10 : 28 + row * 16), ty = p.y + (inp.focus ? -10 : 8 + row * 12); o.x = lerp(o.x, tx, 1 - Math.exp(-dt * 14)); o.y = lerp(o.y, ty, 1 - Math.exp(-dt * 14)); });
  // bắn
  if (G.st === 'fight' || G.st === 'intro') fire(p, dt);
  if (Math.random() < 0.5) F.add({ x: p.x + rand(-2, 2), y: p.y + 12, vy: rand(80, 160), c: p.sh.c, r: rand(1.2, 2.4), life: 0.2 });
}
function dmgMul() { return (1 + up('dmg') * 0.2 + D.meta.dmg * 0.05); }
function fire(p, dt) { noRec++; try { fire0(p, dt); } finally { noRec--; } }
function fire0(p, dt) {
  const rm = 1 + up('rate') * 0.15, dm = dmgMul();
  p.fT -= dt; p.sT -= dt;
  if (p.sh.id === 'falcon') {
    if (p.fT <= 0) { p.fT += 1 / (12 * rm); const sp = p.focus ? 0.05 : 0.17;
      for (const s of [-1, 1]) { G.pb.push({ x: p.x + s * 5, y: p.y - 12, vx: 0, vy: -640, d: 1 * dm, c: '#bff8ff', w: 3, h: 14 }); G.pb.push({ x: p.x + s * 8, y: p.y - 6, vx: Math.sin(sp * s) * 600, vy: -Math.cos(sp * s) * 600, d: 0.7 * dm, c: p.sh.c, w: 3, h: 10 }); }
      for (const o of p.opt) G.pb.push({ x: o.x, y: o.y - 6, vx: 0, vy: -620, d: 0.6 * dm, c: '#9af6ff', w: 2.5, h: 10 });
      if (Math.random() < 0.25) snd.tone(1800, 0.02, { type: 'square', vol: 0.012 });
    }
  } else if (p.sh.id === 'lancer') {
    p.beam = { x: p.x, w: p.focus ? 13 : 9, dps: 30 * rm * dm * (p.focus ? 1.15 : 1) }; beamHit(p.x, p.y - 12, p.beam.w, p.beam.dps * dt, p);
    p.obeam = p.opt.map((o) => { beamHit(o.x, o.y - 6, 4, 7 * rm * dm * dt, p); return o; });
    if (p.sT <= 0) { p.sT += 0.2 / rm; for (const s of [-1, 1]) G.pb.push({ x: p.x + s * 10, y: p.y - 4, vx: s * 60, vy: -600, d: 0.8 * dm, c: '#ffd8a0', w: 3, h: 10 }); }
  } else {
    if (p.fT <= 0) { p.fT += 1 / (10 * rm);
      for (const a of p.focus ? [-0.08, -0.03, 0.03, 0.08] : [-0.5, -0.18, 0.18, 0.5]) G.pb.push({ x: p.x, y: p.y - 8, vx: Math.sin(a) * 520, vy: -Math.cos(a) * 520, d: 0.66 * dm, c: '#c8ffe0', w: 2, h: 9, home: 7 });
      for (const o of p.opt) G.pb.push({ x: o.x, y: o.y - 4, vx: 0, vy: -500, d: 0.5 * dm, c: '#7dffb0', w: 2, h: 8, home: 6 });
    }
  }
}
function targets() { const B = G.B, out = []; if (B && G.st === 'fight') { out.push({ x: B.x, y: B.y, r: B.def.r + 8, boss: 1 }); if (B.tw) for (const o of B.tw) out.push({ x: o.x, y: o.y, r: 24, boss: 1 }); if (B.def.id === 'fort' || B.def.id === 'carrier') out.push({ x: B.x - 60, y: B.y, r: 24, boss: 1 }, { x: B.x + 60, y: B.y, r: 24, boss: 1 }); if (B.seg && B.seg.length) for (let i = 0; i < B.seg.length; i += 2) out.push({ x: B.seg[i].x, y: B.seg[i].y, r: 14, boss: 1 }); if (B.def.id === 'moth') out.push({ x: B.x - 46, y: B.y - 10, r: 22, boss: 1 }, { x: B.x + 46, y: B.y - 10, r: 22, boss: 1 }); }
  for (const m of G.min) out.push({ x: m.x, y: m.y, r: 13, m }); return out; }
function beamHit(x, y, w, d, p) {
  let best = null, by = -1e9;
  for (const t of targets()) if (Math.abs(t.x - x) < t.r + w && t.y < y && t.y > by) { by = t.y; best = t; }
  p.beamTop = best ? best.y + (best.boss ? 0 : 6) : -20;
  if (best) { damage(best, d); if (Math.random() < 0.3) F.add({ x: x + rand(-6, 6), y: best.y + rand(0, 10), vx: rand(-120, 120), vy: rand(-40, 80), c: '#ffd8a0', r: 2, life: 0.25, kind: 'spark' }); }
}
function damage(t, d) {
  if (GU()) return;
  if (Math.random() < up('crit') * 0.15) { d *= 2.5; if (Math.random() < 0.15) F.text(t.x + rand(-20, 20), t.y + 20, '!!', '#ffde59', 10, 0.4); }
  if (t.m) { t.m.hp -= d; return; }
  const B = G.B; if (!B || B.inv > 0 || G.st !== 'fight') return;
  B.hp -= d; B.flash = 0.06; G.score += d * 10;
  if (B.hp <= 0) { B.hp = 0; killBoss(); return; }
  const ph = phaseOf(B); if (ph !== B.ph) phaseBreak(B, ph);
}
function updPB(dt) {
  const ts = targets(), nb = [];
  for (const b of G.pb) {
    if (b.home && ts.length) { let tg = null, bd = 1e9; for (const t of ts) { const d = (t.x - b.x) ** 2 + (t.y - b.y) ** 2; if (d < bd && t.y < b.y + 40) { bd = d; tg = t; } } if (tg) { const a = Math.atan2(b.vy, b.vx), ta = Math.atan2(tg.y - b.y, tg.x - b.x); let d = Math.atan2(Math.sin(ta - a), Math.cos(ta - a)); const na = a + clamp(d, -b.home * dt, b.home * dt), sp = Math.hypot(b.vx, b.vy); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y < -20 || b.x < -10 || b.x > FW + 10 || b.y > FH + 10) continue;
    let hit = false;
    for (const t of ts) if ((b.x - t.x) ** 2 + (b.y - t.y) ** 2 < t.r * t.r) { damage(t, b.d); hit = true; if (Math.random() < 0.35) F.add({ x: b.x, y: b.y, vx: rand(-80, 80), vy: rand(20, 120), c: b.c, r: 1.8, life: 0.2, kind: 'spark' }); break; }
    if (!hit) nb.push(b);
  }
  G.pb = nb;
}
function updBoss(B, dt) {
  const def = B.def, ph = def.ph[B.ph];
  B.t += dt; B.flash = Math.max(0, B.flash - dt); B.inv = Math.max(0, B.inv - dt);
  if (G.st === 'fight' || G.st === 'intro') { B.spd = 2.2; ph.move.call(def, B, A, dt); }
  if (G.st === 'intro') { B.tx = FW / 2; B.ty = FH * 0.22; }
  if (G.st === 'dead') { B.ty += 20 * dt; B.tx = B.x + Math.sin(B.t * 30) * 2; }
  const ox = B.x; B.x = lerp(B.x, B.tx, 1 - Math.exp(-dt * B.spd)); B.y = lerp(B.y, B.ty, 1 - Math.exp(-dt * B.spd));
  if (def.segs) { let px = B.x, py = B.y; for (const s of B.seg) { const dx = s.x - px, dy = s.y - py, d = Math.hypot(dx, dy) || 1; if (d > 18) { s.x = px + dx / d * 18; s.y = py + dy / d * 18; } px = s.x; py = s.y; } const vx = B.x - ox, vy = B.y - (B.py ?? B.y); if (Math.hypot(vx, vy) > 0.3) B.hd = Math.atan2(vy, vx); B.py = B.y; }
  if (def.twins) { const a = B.t * 0.9; B.tw[0].x = B.x + Math.cos(a) * 74; B.tw[0].y = B.y + Math.sin(a) * 26; B.tw[1].x = B.x - Math.cos(a) * 74; B.tw[1].y = B.y - Math.sin(a) * 26; }
  if (G.st === 'fight' && B.inv <= 0 && G.pl.some((p) => p.alive)) ph.fire.call(def, B, A, dt);
  // đâm vào trùm
  for (const p of G.pl) if (p.alive && p.inv <= 0 && p.bombT <= 0 && G.st === 'fight' && !(online && p.i !== net.me) && Math.hypot(p.x - B.x, p.y - B.y) < def.r) hurtL(p);
  if (G.st === 'dead' && Math.random() < 0.3) { const x = B.x + rand(-50, 50), y = B.y + rand(-30, 30); F.burst(x, y, [def.c, '#fff', '#ffd34a'], 8, 160, { g: 0 }); F.ring(x, y, def.c, rand(16, 34), 0.3, 3); if (Math.random() < 0.3) snd.boom(0.3); }
}
function updLaser(L, dt) {
  L.t += dt; const B = G.B;
  if (L.bind && B) { L.x = B.x; L.y = B.y; }
  if (L.twin && B && B.tw) { const [s, m] = B.tw; L.x = s.x; L.y = s.y; L.ang = Math.atan2(m.y - s.y, m.x - s.x); L.len = Math.hypot(m.x - s.x, m.y - s.y); }
  if (L.track && L.t < L.warn * 0.8) { const ta = A.aim(L.x, L.y); let d = Math.atan2(Math.sin(ta - L.ang), Math.cos(ta - L.ang)); L.ang += clamp(d, -2.5 * dt, 2.5 * dt); }
  if (L.t > L.warn && L.rot) L.ang += L.rot * dt;
  if (L.bind && B) { B[L.bind] = L.ang; }
  if (L.t > L.warn && G.st === 'fight') {
    const ca = Math.cos(L.ang), sa = Math.sin(L.ang);
    for (const p of G.pl) { if (!p.alive || p.inv > 0 || p.bombT > 0 || (online && p.i !== net.me)) continue; const dx = p.x - L.x, dy = p.y - L.y, along = dx * ca + dy * sa, perp = Math.abs(-dx * sa + dy * ca); if (along > 0 && along < L.len && perp < L.w * 0.42 + p.sh.hit) hurtL(p); }
  }
}
function grazeAdd(p, b) {
  if (GU()) { if (p.i === net.me) gq.gz++; if (Math.random() < 0.6) F.add({ x: (p.x + b.x) / 2, y: (p.y + b.y) / 2, vx: rand(-60, 60), vy: rand(-60, 60), c: '#fff', r: 1.6, life: 0.25, kind: 'spark' }); return; }
  noRec++; try { grazeGain(p, b); } finally { noRec--; }
}
function grazeGain(p, b) {
  G.graze++; G.score += 25; p.gauge += 0.018 * (1 + up('graze') * 0.5);
  if (p.gauge >= 1) { p.gauge -= 1; if (p.bombs < 8) { p.bombs++; F.text(p.x, p.y - 26, T('+1 BOM', '+1 BOMB'), '#ffde59', 12); snd.power(); } }
  if (Math.random() < 0.6) F.add({ x: (p.x + b.x) / 2, y: (p.y + b.y) / 2, vx: rand(-60, 60), vy: rand(-60, 60), c: '#fff', r: 1.6, life: 0.25, kind: 'spark' });
  if (G.graze % 3 === 0) snd.tone(2400, 0.02, { type: 'triangle', vol: 0.025 });
}
function toPoint(b) { G.items.push({ x: b.x, y: b.y, vx: 0, vy: 0, t: 0.6, k: 'pt' }); }
function clearBullets(pts = true) { rec(['C', pts ? 1 : 0]); if (pts) for (const b of G.bul) { if (G.items.length < 500) toPoint(b); else G.score += 10; } G.bul.length = 0; }
function dropChips(x, y, n) { rec(['D', Math.round(x), Math.round(y), n]); for (let i = 0; i < n; i++) G.items.push({ x, y, vx: rand(-120, 120), vy: rand(-200, -60), t: 0, k: 'chip' }); }
function hurt(p) {
  if (p.shield) { p.shield = 0; p.shT = 0; p.inv = 1.4; F.ring(p.x, p.y, '#7dffe0', 50, 0.4, 4); snd.hit(); G.bul = G.bul.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 80); return; }
  G.hitB = true; G.lives--; snd.boom(1); snd.hurt(); F.shake(8, 0.4); F.flash('#ff3a6a', 0.25); Hub.vibrate([40, 30, 60]);
  F.burst(p.x, p.y, [p.sh.c, '#fff', '#ffd34a'], 30, 260, { g: 0, life: 0.8 }); F.ring(p.x, p.y, p.sh.c, 60, 0.5, 4);
  clearBullets(false); G.las = G.las.filter((L) => L.dur > 100); rec(['LF']);
  p.alive = false; p.deadT = 1.1; p.bombs = Math.max(p.bombs, 2 + D.meta.bomb); p.gauge = 0;
  if (G.lives < 0) { if (G.pl.every((q) => !q.alive)) { G.st = 'over'; G.stT = 1.6; music.stop(); snd.lose(); } }
}
function bomb(p) {
  p.bombs--; G.bombB = true; const pw = 1 + up('bomb') * 0.15;
  p.bombT = p.sh.id === 'wisp' ? 4 : 3; p.inv = Math.max(p.inv, p.bombT + 0.4);
  clearBullets(true); G.las = G.las.filter((L) => L.dur > 100); rec(['LF']);
  if (up('slow')) G.slow = 3;
  snd.boom(1.4); snd.dash(); F.shake(6, 0.5); F.flash(p.sh.c, 0.2); Hub.vibrate(30);
  if (p.sh.id === 'falcon') { for (let i = 0; i < 3; i++) setTimeout(() => F.ring(p.x, p.y, i ? '#fff' : p.sh.c, 420, 0.7, 10), i * 90); for (const t of targets()) damage(t, 60 * pw * dmgMul()); }
  else if (p.sh.id === 'wisp') { F.ring(p.x, p.y, p.sh.c, 70, 0.5, 6); for (const t of targets()) damage(t, 30 * pw * dmgMul()); }
  p.bombPw = pw;
}
function phaseBreak(B, ph) {
  B.ph = ph; B.t = 0; B.tm = {}; B.cnt = {}; B.init = 0; B.beam = 0; B.inv = 1.2; B.h1 = B.h2 = undefined;
  clearBullets(true); G.las.length = 0; rec(['L0']);
  snd.boom(1); F.shake(7, 0.4); F.flash('#fff', 0.15); F.ring(B.x, B.y, B.def.c, 120, 0.6, 6); F.burst(B.x, B.y, [B.def.c, '#fff'], 30, 260, { g: 0 });
  dropChips(B.x, B.y, 6); G.score += 2000;
  G.banner = { s: T('GIAI ĐOẠN ', 'PHASE ') + (ph + 1), t: 1.6 }; rec(['N', G.banner.s, 1.6]);
}
function killBoss() {
  const B = G.B; G.st = 'dead'; G.stT = 2.2; clearBullets(true); G.las.length = 0; rec(['L0']); G.min.forEach((m) => { m.hp = 0; });
  snd.boom(2); F.shake(12, 1); F.flash('#fff', 0.4); F.ring(B.x, B.y, B.def.c, 220, 1, 8); F.burst(B.x, B.y, [B.def.c, '#fff', '#ffd34a'], 60, 340, { g: 0, life: 1 });
  dropChips(B.x, B.y, 24);
  const tb = Math.max(0, Math.round((90 - G.bossT) * 100)), nh = G.hitB ? 0 : 8000, nbm = G.bombB ? 0 : 4000;
  G.score += 10000 + tb + nh + nbm; G.lastBonus = { tb, nh, nbm };
  G.beaten++;
  Hub.unlock('b1'); if (!G.hitB) Hub.unlock('nohit'); if (!G.hitB && !G.bombB && G.bi >= 6) Hub.unlock('perfect'); if (G.coop) Hub.unlock('coop');
  if (!G.practice && G.beaten >= 6 && G.startBi === 0) Hub.unlock('half');
  const md = D.medals[G.bi] || {}; if (!G.practice || true) { if (!md.t || G.bossT < md.t) md.t = G.bossT; if (!G.hitB) md.nh = 1; } D.medals[G.bi] = md;
  D.reach = Math.max(D.reach, G.bi + 1); sv.save();
  G.banner = { s: T('TIÊU DIỆT!', 'DESTROYED!'), t: 2 }; rec(['N', G.banner.s, 2]);
}
function bossDone() {
  if (G.st !== 'dead') return; G.st = 'clear';
  if (G.practice) return showOver(true);
  if (G.bi >= BOSSES.length - 1) { Hub.unlock('clear'); if (G.hard) Hub.unlock('hard'); D.clears++; return showOver(true); }
  openPick();
}
let picks = [];
function openPick() {
  mode = 'pick'; showPad();
  const avail = UPGRADES.filter((u) => up(u.id) < u.max);
  picks = []; while (picks.length < 3 && avail.length) picks.push(avail.splice(Math.floor(Math.random() * avail.length), 1)[0]);
  G.picker = online ? G.bi % 2 : 0;
  if (online && G.picker !== net.me) { waitPick(); return; }
  pickUi();
}
function waitPick() { U.show(`<div class="sp"></div><p class="u-sub">${esc(T(BOSSES[G.bi].n, BOSSES[G.bi].e))} ✓</p><h2 class="u-h">${esc(net.peerName)} ${T('đang chọn nâng cấp cho cả đội…', 'is picking a team upgrade…')}</h2><p class="u-keys">${T('Hai bạn thay phiên chọn sau mỗi trùm.', 'You take turns picking after each boss.')}</p><div class="sp"></div>`); }
function pickUi() {
  const lb = G.lastBonus || {}, nx = BOSSES[G.bi + 1];
  U.show(`<div class="sp"></div><p class="u-sub">${esc(T(BOSSES[G.bi].n, BOSSES[G.bi].e))} ✓ · ${fmtTime(G.bossT)}</p>
    <div class="bonus"><span>⏱ +${fmt(lb.tb || 0)}</span>${lb.nh ? `<span>🛡️ ${T('Không trúng đạn', 'No hit')} +8000</span>` : ''}${lb.nbm ? `<span>💣 ${T('Không bom', 'No bomb')} +4000</span>` : ''}</div>
    <h2 class="u-h">${T('Chọn một nâng cấp', 'Pick an upgrade')}</h2>
    <div class="perks">${picks.map((p, i) => `<button class="card perk" data-act="perk" data-v="${i}" ${i === 0 ? 'data-focus' : ''}><span class="pi">${p.i}</span><h4>${esc(T(p.n, p.e))}</h4><p>${up(p.id) ? T('Cấp ', 'Level ') + (up(p.id) + 1) : T('Mới', 'New')}</p>${Hub.isTouch ? '' : `<kbd>${i + 1}</kbd>`}</button>`).join('')}</div>
    <p class="u-keys">${T('Trùm tiếp theo', 'Next boss')}: <b style="color:${nx.c}">${G.bi + 2}. ${esc(T(nx.n, nx.e))}</b></p><div class="sp"></div>`);
}
function choose(i, fromPeer) {
  if (GU()) { if (mode === 'pick' && G.picker === net.me && !G.sent) { G.sent = true; net.send({ k: 'perk', i: i | 0 }); U.show('<div class="sp"></div><h2 class="u-h">✓</h2><div class="sp"></div>'); } return; }
  if (online && !fromPeer && G.picker !== net.me) return;
  const p = picks[i]; if (!p || mode !== 'pick') return;
  addUp(p.id); mode = 'play'; U.hide(); G.bi++; for (const q of G.pl) { if (!q.alive && G.lives >= 0) { q.alive = true; q.inv = 2; } q.x = FW / 2 + (G.coop ? (q.i ? 50 : -50) : 0); q.y = FH - 70; q.sp = (q.sp | 0) + 1; }
  showPad(); spawnBoss();
}
U.on('perk', (v) => choose(+v));
addEventListener('keydown', (e) => { if (mode === 'pick' && /^Digit[1-3]$/.test(e.code)) choose(+e.code.slice(5) - 1); });

// ---------- vẽ ----------
const stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random() }));
function render() {
  S.begin(); const W = S.W, H = S.H;
  const B = G && G.B, def = B ? B.def : BOSSES[(Math.floor(tAll / 8)) % BOSSES.length];
  // nền ngoài
  ctx.drawImage(outerBg(def, W, H), 0, 0, W, H);
  const [sx, sy] = F.offset();
  ctx.save(); ctx.translate(OX + sx, OY + sy);
  // sân chơi
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, FW, FH); ctx.clip();
  const fg = ctx.createLinearGradient(0, 0, 0, FH); fg.addColorStop(0, def.bg[1]); fg.addColorStop(1, def.bg[0]); ctx.fillStyle = fg; ctx.fillRect(0, 0, FW, FH);
  drawBg(def);
  if (G) {
    for (const it of G.items) { if (it.k === 'chip') { ctx.fillStyle = '#ffde59'; ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(tAll * 4 + it.x); ctx.fillRect(-3.5, -3.5, 7, 7); ctx.restore(); } else { ctx.fillStyle = 'rgba(180,255,220,.9)'; ctx.fillRect(it.x - 1.5, it.y - 1.5, 3, 3); } }
    for (const L of G.las) drawLaser(L);
    if (B) { ctx.save(); if (G.st === 'dead') ctx.globalAlpha = Math.max(0, G.stT / 2.2); B.def.draw(ctx, B, tAll); ctx.restore(); if (B.inv > 0 && G.st === 'fight') { ctx.globalAlpha = 0.3 + 0.2 * Math.sin(tAll * 30); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(B.x, B.y, B.def.r + 14, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; } }
    for (const m of G.min) drawMinion(m);
    for (const b of G.pb) { ctx.fillStyle = b.c; ctx.globalAlpha = 0.9; if (b.home) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx) + PI / 2); ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore(); } else ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h); }
    ctx.globalAlpha = 1;
    for (const p of G.pl) drawPlayer(p);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of G.bul) { const s = bulSprite(b.k, b.c), R = s.R * b.sc; if (b.k === 'rice' || b.k === 'missile' || b.k === 'seed') { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.drawImage(s.cv, -R, -R, R * 2, R * 2); ctx.restore(); } else ctx.drawImage(s.cv, b.x - R, b.y - R, R * 2, R * 2); }
    ctx.globalCompositeOperation = 'source-over';
    F.draw(ctx);
    if (G.slow > 0) { ctx.fillStyle = `rgba(120,160,255,${0.08 + 0.04 * Math.sin(tAll * 8)})`; ctx.fillRect(0, 0, FW, FH); }
    drawFieldHud(B);
  } else F.draw(ctx);
  ctx.restore();
  // viền sân
  ctx.strokeStyle = def.c; ctx.globalAlpha = 0.16; ctx.lineWidth = 10; ctx.strokeRect(-5, -5, FW + 10, FH + 10); ctx.globalAlpha = 0.65; ctx.lineWidth = 2; ctx.strokeRect(-1, -1, FW + 2, FH + 2); ctx.globalAlpha = 1;
  // góc khung kiểu buồng lái
  ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.55; ctx.lineWidth = 2.5; for (const [cx, cy, dx, dy] of [[-4, -4, 1, 1], [FW + 4, -4, -1, 1], [-4, FH + 4, 1, -1], [FW + 4, FH + 4, -1, -1]]) { ctx.beginPath(); ctx.moveTo(cx + dx * 18, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 18); ctx.stroke(); } ctx.globalAlpha = 1;
  ctx.restore();
  if (G) drawSideHud(W, H);
  F.drawFlash(ctx, W, H);
}
function drawBg(def) {
  const sp = G && G.st !== 'dead' ? 1 : 0.4;
  for (const s of stars) { const y = (s.y * FH + tAll * (20 + s.z * 90) * sp) % FH; ctx.globalAlpha = 0.25 + s.z * 0.6; ctx.fillStyle = s.z > 0.8 ? def.c : '#fff'; ctx.fillRect(s.x * FW, y, 1 + s.z * 1.2, 1 + s.z * 2.5); }
  ctx.globalAlpha = 0.08; ctx.strokeStyle = def.c; ctx.lineWidth = 1; const gy = (tAll * 40) % 40;
  for (let y = gy - 40; y < FH; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FW, y); ctx.stroke(); }
  for (let x = 0; x <= FW; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FH); ctx.stroke(); }
  ctx.globalAlpha = 1;
  const gl = ctx.createRadialGradient(FW / 2, FH * 0.25, 10, FW / 2, FH * 0.25, FW * 0.8); gl.addColorStop(0, def.c + '30'); gl.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, FW, FH);
}
function drawLaser(L) {
  const ex = L.x + Math.cos(L.ang) * L.len, ey = L.y + Math.sin(L.ang) * L.len;
  if (L.t < L.warn) { const k = L.t / L.warn; ctx.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(L.t * 14)); ctx.strokeStyle = L.c; ctx.lineWidth = 1 + k * 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; return; }
  const fade = Math.min(1, (L.warn + L.dur - L.t) * 5), w = L.w * fade * (1 + 0.08 * Math.sin(tAll * 40));
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  ctx.strokeStyle = L.c; ctx.globalAlpha = 0.35; ctx.lineWidth = w * 2.2; ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.globalAlpha = 0.9; ctx.lineWidth = w; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = w * 0.4; ctx.stroke();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
}
function drawMinion(m) {
  ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(Math.sin(m.t * 3) * 0.2);
  ctx.fillStyle = '#4a5468'; ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(-14, -6); ctx.lineTo(-6, -10); ctx.lineTo(0, -4); ctx.lineTo(6, -10); ctx.lineTo(14, -6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#d8e0f0'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ff5a5a'; ctx.beginPath(); ctx.arc(0, 2, 3.5, 0, TAU); ctx.fill(); ctx.restore();
}
function drawShip(g, x, y, sh, tilt, t, sc = 1) {
  g.save(); g.translate(x, y); g.scale(sc * (1 - Math.abs(tilt) * 0.18), sc);
  const fl = 8 + Math.sin(t * 50) * 3;
  g.globalCompositeOperation = 'lighter'; g.fillStyle = sh.c; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(-4, 10); g.lineTo(0, 10 + fl * 1.4); g.lineTo(4, 10); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-2, 10); g.lineTo(0, 10 + fl * 0.7); g.lineTo(2, 10); g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const body = g.createLinearGradient(-14, 0, 14, 0); body.addColorStop(0, sh.c2); body.addColorStop(0.5, '#f4fbff'); body.addColorStop(1, sh.c2);
  if (sh.id === 'falcon') { g.fillStyle = sh.c2; g.beginPath(); g.moveTo(0, -6); g.lineTo(-16, 8); g.lineTo(-12, 12); g.lineTo(0, 6); g.lineTo(12, 12); g.lineTo(16, 8); g.closePath(); g.fill(); g.fillStyle = body; g.beginPath(); g.moveTo(0, -16); g.lineTo(-5, 4); g.lineTo(-3, 11); g.lineTo(3, 11); g.lineTo(5, 4); g.closePath(); g.fill(); }
  else if (sh.id === 'lancer') { g.fillStyle = sh.c2; g.beginPath(); g.moveTo(-6, -2); g.lineTo(-13, 12); g.lineTo(-4, 9); g.closePath(); g.moveTo(6, -2); g.lineTo(13, 12); g.lineTo(4, 9); g.closePath(); g.fill(); g.fillStyle = body; g.beginPath(); g.moveTo(0, -20); g.lineTo(-4, -4); g.lineTo(-6, 10); g.lineTo(6, 10); g.lineTo(4, -4); g.closePath(); g.fill(); }
  else { g.fillStyle = sh.c2; g.beginPath(); g.ellipse(-9, 3, 6, 9, -0.4, 0, TAU); g.ellipse(9, 3, 6, 9, 0.4, 0, TAU); g.fill(); g.fillStyle = body; g.beginPath(); g.ellipse(0, -2, 5, 12, 0, 0, TAU); g.fill(); }
  g.fillStyle = sh.c; g.beginPath(); g.ellipse(0, -5, 2.2, 4, 0, 0, TAU); g.fill();
  g.restore();
}
function drawPlayer(p) {
  if (!p.alive) return;
  if (p.sh.id === 'lancer' && p.beam && (G.st === 'fight' || G.st === 'intro')) {
    const top = p.beamTop ?? -20, w = p.beam.w; ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,179,71,.35)'; ctx.fillRect(p.x - w, top, w * 2, p.y - 12 - top); ctx.fillStyle = 'rgba(255,240,200,.9)'; ctx.fillRect(p.x - w * 0.35, top, w * 0.7, p.y - 12 - top);
    for (const o of p.opt) { ctx.fillStyle = 'rgba(255,200,120,.6)'; ctx.fillRect(o.x - 1.5, 0, 3, o.y - 6); }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (p.bombT > 0) {
    if (p.sh.id === 'lancer') { const w = 70 * (p.bombPw || 1); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,140,60,${0.4 + 0.15 * Math.sin(tAll * 40)})`; ctx.fillRect(p.x - w / 2, 0, w, p.y); ctx.fillStyle = 'rgba(255,250,220,.85)'; ctx.fillRect(p.x - w / 5, 0, w / 2.5, p.y); ctx.globalCompositeOperation = 'source-over';
      for (const t of targets()) if (Math.abs(t.x - p.x) < w / 2 + t.r) damage(t, 80 * (p.bombPw || 1) * dmgMul() * G.dt); G.bul = G.bul.filter((b) => Math.abs(b.x - p.x) > w / 2 || (toPoint(b), false)); }
    if (p.sh.id === 'wisp') { ctx.globalAlpha = 0.35 + 0.1 * Math.sin(tAll * 20); const gr = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 70); gr.addColorStop(0, 'rgba(125,255,176,0)'); gr.addColorStop(1, 'rgba(125,255,176,.8)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, 70, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  }
  for (const o of p.opt) { glow(ctx, o.x, o.y, 9, p.sh.c, 0.5); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(o.x, o.y, 3.5, 0, TAU); ctx.fill(); ctx.strokeStyle = p.sh.c; ctx.lineWidth = 1.5; ctx.stroke(); }
  if (p.inv > 0 && Math.floor(tAll * 16) % 2 && p.bombT <= 0) ctx.globalAlpha = 0.4;
  drawShip(ctx, p.x, p.y, p.sh, p.tilt, tAll);
  ctx.globalAlpha = 1;
  if (p.shield) { ctx.strokeStyle = `rgba(125,255,224,${0.5 + 0.2 * Math.sin(tAll * 6)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 20, 0, TAU); ctx.stroke(); }
  if (p.focus) { ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(p.x, p.y, p.sh.hit + 15 + up('graze') * 5, tAll * 2, tAll * 2 + TAU); ctx.stroke(); ctx.setLineDash([]); }
  // tâm trúng đạn luôn hiện
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.sh.hit + 0.6, 0, TAU); ctx.fill(); ctx.strokeStyle = G.coop ? (p.i ? '#5ab0ff' : '#ff5a7a') : '#ff3a6a'; ctx.lineWidth = 1.5; ctx.stroke();
  if (online) txt(ctx, (p.i === net.me ? T('Bạn', 'You') : net.peerName).slice(0, 10), p.x, p.y + 24, { size: 8, color: p.i ? '#8ac8ff' : '#ff8aa0', stroke: 'rgba(0,0,0,.6)', sw: 2 });
  else if (G.coop) txt(ctx, 'P' + (p.i + 1), p.x, p.y + 24, { size: 8, color: p.i ? '#8ac8ff' : '#ff8aa0', stroke: 'rgba(0,0,0,.6)', sw: 2 });
}
function drawFieldHud(B) {
  if (B) {
    const def = B.def, k = B.hp / B.maxhp, y = 10;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; rr(ctx, 8, y, FW - 16, 10, 5); ctx.fill();
    const gr = ctx.createLinearGradient(8, 0, FW - 8, 0); gr.addColorStop(0, def.c); gr.addColorStop(1, '#fff'); ctx.fillStyle = gr; rr(ctx, 9, y + 1, (FW - 18) * k, 8, 4); ctx.fill();
    let acc = 0; ctx.fillStyle = 'rgba(0,0,0,.7)'; for (let i = 0; i < def.ph.length - 1; i++) { acc += def.ph[i].hp; ctx.fillRect(8 + (FW - 16) * (1 - acc) - 1, y - 1, 2, 12); }
    txt(ctx, `${G.bi + 1}. ${T(def.n, def.e)}`, 10, y + 20, { size: 10, align: 'left', color: def.c, stroke: 'rgba(0,0,0,.7)', sw: 3 });
    txt(ctx, fmtTime(G.bossT), FW - 10, y + 20, { size: 10, align: 'right', color: '#fff', stroke: 'rgba(0,0,0,.7)', sw: 3 });
    for (let i = 0; i < def.ph.length; i++) { ctx.fillStyle = i < B.ph ? 'rgba(255,255,255,.25)' : i === B.ph ? def.c : '#fff'; ctx.beginPath(); ctx.arc(FW / 2 - (def.ph.length - 1) * 6 + i * 12, y + 20, 3.2, 0, TAU); ctx.fill(); }
  }
  if (!wide()) {
    txt(ctx, fmt(G.score) + '   ♥ ' + Math.max(0, G.lives), FW / 2, 46, { size: 12, color: '#fff', stroke: 'rgba(0,0,0,.6)', sw: 3 });
    G.pl.forEach((p, i) => { const x = G.coop && i ? FW - 72 : 8; hudPlayer(p, x, 40, 0.8); });
  }
  if (G.st === 'intro' && B) {
    const k = G.stT, a = Math.min(1, (2.4 - k) * 3, k * 3); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(255,40,60,.22)'; ctx.fillRect(0, FH * 0.42, FW, 70);
    ctx.save(); ctx.beginPath(); ctx.rect(0, FH * 0.42, FW, 70); ctx.clip(); ctx.fillStyle = 'rgba(255,60,80,.35)'; for (let x = -40 + (tAll * 60) % 40; x < FW + 40; x += 40) { ctx.beginPath(); ctx.moveTo(x, FH * 0.42); ctx.lineTo(x + 20, FH * 0.42); ctx.lineTo(x, FH * 0.42 + 70); ctx.lineTo(x - 20, FH * 0.42 + 70); ctx.fill(); } ctx.restore();
    txt(ctx, T('⚠ CẢNH BÁO ⚠', '⚠ WARNING ⚠'), FW / 2, FH * 0.42 + 22, { size: 16, color: '#ff5a6a', stroke: '#000', sw: 4 });
    txt(ctx, T(B.def.n, B.def.e), FW / 2, FH * 0.42 + 48, { size: 18, color: '#fff', stroke: '#000', sw: 4 });
    ctx.globalAlpha = 1;
  }
  if (G.banner && G.banner.t > 0) { G.banner.t -= 1 / 60; const a = Math.min(1, G.banner.t * 2); ctx.globalAlpha = a; txt(ctx, G.banner.s, FW / 2, FH * 0.5, { size: 22, color: '#fff', stroke: 'rgba(0,0,0,.7)', sw: 5 }); ctx.globalAlpha = 1; }
}
function hudPlayer(p, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (let i = 0; i < Math.min(p.bombs, 8); i++) { ctx.fillStyle = '#ffde59'; ctx.beginPath(); ctx.arc(7 + i * 10, 4, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a2a00'; ctx.fillRect(5 + i * 10, -1, 4, 2); }
  bar(ctx, 2, 12, 76, 4, p.gauge, '#ffde59');
  ctx.restore();
}
// w20: nền ngoài sân vẽ sẵn (dải màu theo trùm + tinh vân + sao) – trước đây là một dải màu phẳng tạo mới mỗi khung
let OBG = null;
function outerBg(def, W, H) {
  const sc = Math.min(2, S.k * S.dpr), key = def.bg[0] + def.c + Math.round(W) + 'x' + Math.round(H) + 'x' + sc;
  if (OBG && OBG.key === key) return OBG;
  let sd = 11; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  OBG = sprite(W, H, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, def.bg[0]); bg.addColorStop(1, '#020208'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const [fx, fy, r, a] of [[0.15, 0.3, 0.45, 0.22], [0.85, 0.7, 0.5, 0.18], [0.1, 0.85, 0.3, 0.12], [0.9, 0.15, 0.32, 0.14]]) { const x = W * fx, y = H * fy, rr2 = Math.max(W, H) * r, gr = g.createRadialGradient(x, y, 0, x, y, rr2); gr.addColorStop(0, def.c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - rr2, y - rr2, rr2 * 2, rr2 * 2); }
    g.globalAlpha = 1;
    for (let i = 0; i < 220; i++) { const b = R(), x = R() * W, y = R() * H; g.fillStyle = 'rgba(255,255,255,' + (0.15 + b * 0.6) + ')'; g.beginPath(); g.arc(x, y, b > 0.95 ? 1.5 : 0.8, 0, TAU); g.fill(); }
    // tấm kính hai bên (chứa bảng điểm)
    if (W >= FW + 300) { const pw = Math.min(220, (W - FW) / 2 - 24), oy = (H - FH) / 2; for (const x of [(W - FW) / 2 - 12 - pw, (W + FW) / 2 + 12]) { const gg = g.createLinearGradient(0, oy, 0, oy + FH); gg.addColorStop(0, 'rgba(255,255,255,.07)'); gg.addColorStop(1, 'rgba(255,255,255,.02)'); g.fillStyle = gg; rr(g, x, oy + 6, pw, FH - 12, 16); g.fill(); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; g.stroke(); } }
  }, sc);
  OBG.key = key; return OBG;
}
function drawSideHud(W, H) {
  if (!wide()) return;
  const lx = OX - 16 - 12, rx = OX + FW + 16 + 12, pw = Math.min(200, OX - 30);
  if (pw < 90) return;
  // điện thoại ngang: chữ bảng bên to lên cho dễ đọc (đơn vị logic bị thu nhỏ)
  const f = clamp(1 / S.k, 1, 1.45), fit = Math.min(f, (pw + 10) / 130);
  ctx.save(); ctx.translate(lx, OY); ctx.scale(fit, fit); ctx.translate(-lx, -OY); drawSideL(lx); ctx.restore();
  ctx.save(); ctx.translate(rx, OY); ctx.scale(fit, fit); ctx.translate(-rx, -OY); drawSideR(rx); ctx.restore();
}
function drawSideL(lx) {
  const tL = (s, y, o = {}) => txt(ctx, s, lx, y, Object.assign({ size: 12, align: 'right', color: '#cfd8ff' }, o));
  tL(T('ĐIỂM', 'SCORE'), OY + 30, { size: 10, color: '#8a94c0' }); tL(fmt(G.score), OY + 52, { size: 22, color: '#fff' });
  tL(T('KỶ LỤC', 'BEST'), OY + 80, { size: 10, color: '#8a94c0' }); tL(fmt(Math.max(D.best, G.score)), OY + 98, { size: 14 });
  tL(T('SƯỢT ĐẠN', 'GRAZE'), OY + 126, { size: 10, color: '#8a94c0' }); tL(String(G.graze), OY + 144, { size: 14 });
  tL(T('MẢNH', 'CHIPS'), OY + 172, { size: 10, color: '#8a94c0' }); tL('◆ ' + G.chips, OY + 190, { size: 14, color: '#ffde59' });
  tL(T('MẠNG', 'LIVES'), OY + 218, { size: 10, color: '#8a94c0' }); for (let i = 0; i < Math.max(0, G.lives); i++) drawShip(ctx, lx - 8 - i * 20, OY + 240, G.pl[0].sh, 0, 0, 0.6);
  G.pl.forEach((p, i) => { const y = OY + 272 + i * 46; tL((G.coop ? 'P' + (i + 1) + ' · ' : '') + T('BOM', 'BOMBS'), y, { size: 10, color: '#8a94c0' }); hudPlayer(p, lx - 82, y + 8, 1); });
}
function drawSideR(rx) {
  // bên phải: nâng cấp + chương
  const tR = (s, y, o = {}) => txt(ctx, s, rx, y, Object.assign({ size: 12, align: 'left', color: '#cfd8ff' }, o));
  tR(G.practice ? T('LUYỆN TẬP', 'PRACTICE') : T('TRÙM', 'BOSS') + ` ${G.bi + 1}/12`, OY + 30, { size: 10, color: '#8a94c0' });
  for (let i = 0; i < 12; i++) { ctx.fillStyle = i < G.bi ? '#7dffb0' : i === G.bi ? BOSSES[i].c : 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.arc(rx + 6 + (i % 6) * 15, OY + 44 + Math.floor(i / 6) * 15, 5, 0, TAU); ctx.fill(); }
  tR(T('NÂNG CẤP', 'UPGRADES'), OY + 92, { size: 10, color: '#8a94c0' });
  let y = OY + 112; for (const u of UPGRADES) if (up(u.id)) { tR(`${u.i} ${T(u.n, u.e).split(' ')[0]} ×${up(u.id)}`, y, { size: 11 }); y += 18; }
  if (G.hard) tR(T('KHÓ', 'HARD'), y + 8, { size: 11, color: '#ff5a6a' });
}

// ---------- màn hình ----------
function showOver(win) {
  if (online) { if (net.host && mode === 'play') net.over({ win: !!win, sc: Math.floor(G.score), bn: G.beaten, gr: G.graze, ch: G.chips, bi: G.bi }); return; }
  mode = 'menu'; showPad(); $('pauseBtn').hidden = true; music.stop();
  const sc = Math.floor(G.score); D.chips += G.chips; D.grazeAll += G.graze; if (!G.practice && sc > D.best) D.best = sc; sv.save();
  if (!G.practice) Hub.saveScore(sc, { mode: 'run' });
  if (G.graze >= 300) Hub.unlock('graze');
  if (win) snd.win();
  const title = G.practice ? (win ? T('Luyện tập hoàn tất', 'Practice cleared') : T('Thất bại', 'Defeated')) : win ? T('CHIẾN THẮNG!', 'VICTORY!') : T('Hết mạng', 'Game over');
  U.show(`<div class="sp"></div><h2 class="u-logo" style="font-size:clamp(1.8rem,7vw,3rem)">${title}</h2>
    <div class="u-stats"><div><b>${fmt(sc)}</b><small>${T('Điểm', 'Score')}${!G.practice && sc >= D.best ? ' 🏆' : ''}</small></div><div><b>${G.beaten}</b><small>${T('Trùm hạ', 'Bosses')}</small></div><div><b>${G.graze}</b><small>${T('Sượt đạn', 'Grazes')}</small></div><div><b>◆ ${G.chips}</b><small>${T('Mảnh', 'Chips')}</small></div></div>
    ${G.practice && win ? `<p class="u-sub">⏱ ${fmtTime(G.bossT)} ${G.hitB ? '' : '· 🛡️ ' + T('Không trúng đạn', 'No hit')}</p>` : ''}
    <div class="u-row"><button class="btn pri" data-act="again" data-focus>↻ ${T('Chơi lại', 'Play again')}</button><button class="btn" data-act="hangar">🛠️ ${T('Xưởng', 'Hangar')}</button><button class="btn" data-act="home">${T('Menu', 'Menu')}</button></div><div class="sp"></div>`);
  last.clear(); drag.forEach((d) => { d.id = null; });
}
let lastCfg = { coop: false };
function start(cfg) { lastCfg = cfg; newGame({ ...cfg, hard: D.hard }); }
function showTitle() {
  if (net.active) net.leave(true); online = false;
  G = null; mode = 'menu'; showPad(); $('pauseBtn').hidden = true;
  music.play({ id: 'menu', bpm: 100, root: 98, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 6], seed: 77, lead: 'triangle', beat: 'k.......s.......' });
  const ch = (i) => D.reach >= i;
  U.show(`<div class="sp"></div><h1 class="u-logo">${T('Săn Trùm Mưa Đạn', 'Boss Hunter')}<small>${T('12 trùm · mưa đạn · sượt đạn nạp bom', '12 bosses · bullet storms · graze to charge bombs')}</small></h1>
    <div class="u-stats"><div><b>${fmt(D.best)}</b><small>${T('Kỷ lục', 'High score')}</small></div><div><b>${D.reach}/12</b><small>${T('Trùm đã hạ', 'Bosses beaten')}</small></div><div><b>◆ ${D.chips}</b><small>${T('Mảnh', 'Chips')}</small></div></div>
    <div class="w-tabs modes" role="group"><button class="w-tab" data-act="diff" data-v="0" aria-pressed="${!D.hard}">${T('Thường', 'Normal')}</button><button class="w-tab" data-act="diff" data-v="1" aria-pressed="${D.hard}">🔥 ${T('Khó', 'Hard')}</button></div>
    <div class="u-col"><button class="btn pri" data-act="play" data-v="0" data-focus>▶ ${T('Chiến dịch 1 người', 'Solo campaign')}</button>
    <button class="btn" data-act="coop">👥 ${T('2 người hợp sức', '2-player co-op')}</button>${Hub.net && Hub.net.supported ? `<button class="btn" data-act="online">🌐 Online · ${T('mỗi người một máy', 'one device each')}</button>` : ''}
    <div class="u-row chap">${[4, 8].map((n) => `<button class="btn sm" data-act="play" data-v="${n}" ${ch(n) ? '' : 'disabled'}>${ch(n) ? '' : '🔒 '}${T('Từ trùm', 'From boss')} ${n + 1}</button>`).join('')}</div>
    <div class="u-row"><button class="btn" data-act="practice">🎯 ${T('Luyện trùm', 'Boss practice')}</button><button class="btn" data-act="hangar">🛠️ ${T('Xưởng', 'Hangar')}</button></div></div>
    <p class="u-keys">${Hub.isTouch ? T('Kéo ngón tay ở bất cứ đâu để lái tàu (tàu tự bắn) · nút 💣 thả bom · chấm trắng là điểm trúng đạn', 'Drag anywhere to steer (auto-fire) · 💣 button bombs · the white dot is your hitbox') : T('<kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd>/<kbd>WASD</kbd> bay (tự bắn) · <kbd>Shift</kbd> bay chậm chính xác · <kbd>X</kbd>/<kbd>Space</kbd> bom', 'Arrows/WASD fly (auto-fire) · <kbd>Shift</kbd> precise slow flight · <kbd>X</kbd>/<kbd>Space</kbd> bomb')}</p><div class="sp"></div>`);
}
function showPractice() {
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Luyện trùm', 'Boss practice')}</h2><span class="pill">${D.reach}/12</span></div>
    <div class="bgrid">${BOSSES.map((b, i) => { const ok = i <= D.reach, md = D.medals[i] || {}; return `<button class="bcard" style="--c:${b.c}" data-act="prac" data-v="${i}" ${ok ? '' : 'disabled'} ${i === 0 ? 'data-focus' : ''}><canvas data-b="${i}" width="80" height="60"></canvas><b>${i + 1}. ${ok ? esc(T(b.n, b.e)) : '???'}</b><small>${md.t ? '⏱ ' + fmtTime(md.t) : ok ? T('Chưa hạ', 'Not beaten') : '🔒'}${md.nh ? ' · 🛡️' : ''}</small></button>`; }).join('')}</div>`);
  U.root.querySelectorAll('canvas[data-b]').forEach((c) => { const i = +c.dataset.b, b = BOSSES[i], g = c.getContext('2d'), d = 2; c.width = 160; c.height = 120; g.scale(d * 0.42, d * 0.42); const Bf = { x: 95, y: 70, t: 1, seg: [], tw: [{ x: 50, y: 70 }, { x: 140, y: 70 }], hd: PI / 2, flash: 0 }; if (b.segs) for (let k = 0; k < b.segs; k++) Bf.seg.push({ x: 95 - Math.sin(k * 0.6) * 20, y: 70 - (k + 1) * 14 }); if (i > D.reach) g.filter = 'brightness(0)'; b.draw(g, Bf, 1); });
}
function showHangar() {
  const mc = (k, l) => [[150, 300, 450, 600, 800], [400, 900], [300, 700]][k][l];
  const META = [{ id: 'dmg', i: '⚔️', n: 'Sát thương gốc +5%', e: 'Base damage +5%', max: 5 }, { id: 'life', i: '❤️', n: 'Mạng khởi đầu +1', e: 'Starting life +1', max: 2 }, { id: 'bomb', i: '💣', n: 'Bom khởi đầu +1', e: 'Starting bomb +1', max: 2 }];
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Xưởng', 'Hangar')}</h2><span class="pill">◆ ${D.chips}</span></div>
    <h3 class="sub">${T('Tàu bay', 'Ships')}</h3>
    <div class="sgrid">${SHIPS.map((s) => { const own = D.ships.includes(s.id), on = D.ship === s.id, on2 = D.ship2 === s.id; return `<button class="scard${on ? ' on' : ''}" style="--c:${s.c}" data-act="ship" data-v="${s.id}"><canvas data-s="${s.id}" width="60" height="60"></canvas><b>${esc(T(s.n, s.e))}</b><small>${esc(T(s.d, s.de))}</small><em>${on ? T('P1 đang dùng', 'P1 ship') : own ? T('Chọn', 'Select') : '◆ ' + s.cost}${own && on2 ? ' · P2' : ''}</em></button>`; }).join('')}</div>
    <div class="u-row"><button class="btn sm" data-act="ship2">👥 ${T('Tàu P2', 'P2 ship')}: ${esc(T(SHIPS.find((s) => s.id === D.ship2).n, SHIPS.find((s) => s.id === D.ship2).e))}</button></div>
    <h3 class="sub">${T('Cải tiến vĩnh viễn', 'Permanent upgrades')}</h3>
    <div class="mlist">${META.map((m, k) => { const l = D.meta[m.id], mx = l >= m.max; return `<button class="mrow" data-act="meta" data-v="${k}" ${mx ? 'disabled' : ''}><span>${m.i}</span><b>${esc(T(m.n, m.e))}</b><i>${'●'.repeat(l)}${'○'.repeat(m.max - l)}</i><em>${mx ? 'MAX' : '◆ ' + mc(k, l)}</em></button>`; }).join('')}</div>`);
  U.root.querySelectorAll('canvas[data-s]').forEach((c) => { const s = SHIPS.find((x) => x.id === c.dataset.s), g = c.getContext('2d'); c.width = 120; c.height = 120; g.scale(2, 2); drawShip(g, 30, 32, s, 0, 0.3, 1.5); });
  U.on('meta', (v) => { const k = +v, m = META[k], l = D.meta[m.id]; if (l >= m.max) return; const c = mc(k, l); if (D.chips < c) { snd.hurt(); Hub.toast(T('Chưa đủ mảnh', 'Not enough chips')); return; } D.chips -= c; D.meta[m.id]++; sv.save(); snd.power(); showHangar(); });
}
U.on('ship', (id) => { const s = SHIPS.find((x) => x.id === id); if (!D.ships.includes(id)) { if (D.chips < s.cost) { snd.hurt(); Hub.toast(T('Chưa đủ mảnh', 'Not enough chips')); return; } D.chips -= s.cost; D.ships.push(id); snd.power(); if (D.ships.length >= SHIPS.length) Hub.unlock('ships'); } D.ship = id; sv.save(); showHangar(); });
U.on('ship2', () => { const own = SHIPS.filter((s) => D.ships.includes(s.id) || s.id === 'wisp'); const i = own.findIndex((s) => s.id === D.ship2); D.ship2 = own[(i + 1) % own.length].id; sv.save(); showHangar(); });
U.on('diff', (v) => { D.hard = v === '1'; sv.save(); showTitle(); });
U.on('play', (v) => start({ coop: false, start: +v || 0 }));
U.on('coop', () => start({ coop: true }));
U.on('online', () => net.open());
U.on('practice', showPractice);
U.on('prac', (v) => start({ coop: false, practice: +v }));
U.on('hangar', showHangar);
U.on('home', showTitle);
U.on('again', () => start(lastCfg));
Hub.on('restart', () => { if (net.again()) return; if (online) { showTitle(); return; } if (G) start(lastCfg); });
Hub.onBack(() => { if (mode === 'menu' && !U.root.querySelector('.u-logo')) { showTitle(); return true; } if (mode === 'pick') return true; return undefined; });
// ---------- 🌐 Online hợp sức: chủ phòng chạy trùm, lính, điểm, mạng; mỗi đạn mới được gửi kèm thông số để khách tự mô phỏng
// đúng quỹ đạo (không phải gửi cả nghìn viên mỗi bản tin). Mỗi máy tự lái tàu mình và tự xét trúng đạn/sượt đạn của tàu mình (công bằng
// khi né đạn dày), rồi báo chủ phòng bằng bộ đếm (trúng, sượt, bom) – mất tin cũng không lệch.
const gq = { bq: 0, gz: 0, hq: 0, lock: 0 };
const net = new Net2P({
  title: T('Săn Trùm Mưa Đạn · Hợp sức online', 'Boss Hunter · Online co-op'), hz: 20, pill: 'bottom',
  opt: () => ({ hard: !!D.hard }),
  start(info) { lastCfg = { coop: true, online: true }; newGame({ coop: true, online: true, hard: !!(info.opt && info.opt.hard) }); G.pl[net.me].sh = SHIPS.find((s) => s.id === D.ship) || SHIPS[0]; },
  msg(m) { if (m.k === 'perk' && net.host && G && mode === 'pick' && G.picker !== net.me) choose(m.i | 0, true); },
  over(res) {
    if (!G) return; if (!net.host) net.drain(guestFx, true);
    mode = 'over'; showPad(); $('pauseBtn').hidden = true; music.stop(); U.hide();
    D.chips += res.ch | 0; D.grazeAll += res.gr | 0; sv.save(); if (res.win) snd.win();
    Hub.gameOver({ won: !!res.win, title: res.win ? T('CHIẾN THẮNG!', 'VICTORY!') : T('Hết mạng', 'Game over'), lines: [T('Điểm chung', 'Team score') + ': ' + fmt(res.sc | 0), T('Trùm hạ', 'Bosses') + ': ' + res.bn, T('Sượt đạn', 'Grazes') + ': ' + res.gr, T('Mảnh', 'Chips') + ': +' + res.ch], againLabel: net.againLabel, delay: 400 });
  },
  end(why, wasPlay) {
    if (why === 'me') { if (online && mode !== 'menu') showTitle(); return; }
    if (wasPlay && online && G && (mode === 'play' || mode === 'pick')) { mode = 'over'; showPad(); $('pauseBtn').hidden = true; music.stop(); U.hide(); Hub.gameOver({ won: false, title: T('Đồng đội đã rời phòng', 'Your teammate left'), lines: [T('Điểm chung', 'Team score') + ': ' + fmt(Math.floor(G.score)), T('Trùm hạ', 'Bosses') + ': ' + G.beaten], againLabel: T('Về menu', 'Menu'), delay: 200 }); }
  }
});
function hurtL(p) {
  if (!GU()) return hurt(p);
  if (p.i !== net.me || gq.lock > 0) return;
  gq.hq++; gq.lock = 1.3; F.flash('#ff3a6a', 0.12);
}
// chủ phòng: áp trạng thái khách gửi (vị trí, bộ đếm trúng/sượt/bom)
const NOIN = { x: 0, y: 0, focus: false, bomb: false, dx: 0, dy: 0, tilt: 0 };
function remoteIn(p) {
  const s = net.peer; if (!s) return NOIN;
  if (s.sh && p.sh.id !== s.sh) p.sh = SHIPS.find((q) => q.id === s.sh) || p.sh;
  if (s.sp === p.sp) { p.x = clamp(+s.x || 0, 10, FW - 10); p.y = clamp(+s.y || 0, 20, FH - 14); }
  if ((s.gz | 0) > p.gz0) { const n = Math.min(50, (s.gz | 0) - p.gz0); p.gz0 = s.gz | 0; noRec++; try { for (let k = 0; k < n; k++) grazeGain(p, p); } finally { noRec--; } }
  if ((s.hq | 0) > p.hq0) { p.hq0 = s.hq | 0; if (p.alive && p.bombT <= 0 && p.inv <= 0) hurt(p); }
  let bomb = false; if ((s.bq | 0) > p.bq0) { p.bq0 = s.bq | 0; bomb = true; }
  return { x: 0, y: 0, focus: !!s.fc, bomb, dx: 0, dy: 0, tilt: +s.tl || 0 };
}
const BK = Object.keys(BR), SHOT_KEYS = ['k', 'c', 'r', 'acc', 'max', 'turn', 'life', 'split', 'bounce', 'home', 'homeT', 'stop', 'wait', 'reaim', 'sc'];
let shotOpts = [], shotMap = new Map();
function recShot(b) {
  const o = {}; for (const k of SHOT_KEYS) if (b[k] != null && b[k] !== 0) o[k] = typeof b[k] === 'number' ? Math.round(b[k] * 1000) / 1000 : b[k];
  const key = JSON.stringify(o); let i = shotMap.get(key); if (i == null) { i = shotOpts.length; shotOpts.push(o); shotMap.set(key, i); }
  rec(['B', Math.round(performance.now()), q1(b.x), q1(b.y), q1(b.vx), q1(b.vy), i]);
}
function hostPush() {
  const B = G.B, bs = B ? { x: q1(B.x), y: q1(B.y) } : 0;
  if (B) { for (const k in B) { const v = B[k]; if (typeof v === 'number' && k !== 'x' && k !== 'y') bs[k] = Math.round(v * 100) / 100; } bs.seg = B.seg.flatMap((q) => [q1(q.x), q1(q.y)]); bs.tw = B.tw ? B.tw.flatMap((q) => [q1(q.x), q1(q.y)]) : 0; }
  const s = {
    tm: Math.round(performance.now()), md: mode, st: G.st, stT: q2(G.stT), bi: G.bi, sc: Math.floor(G.score), ch: G.chips, gr: G.graze, lv: G.lives, bt: q2(G.bossT), bn: G.beaten, sl: q2(G.slow || 0), up: G.ups,
    pl: G.pl.map((p) => [q1(p.x), q1(p.y), p.alive ? 1 : 0, q2(p.inv), p.bombs, q2(p.gauge), p.shield ? 1 : 0, q2(p.bombT), q2(p.tilt), p.focus ? 1 : 0, p.sh.id, p.sp | 0, q2(p.bombPw || 1)]),
    B: bs, mn: G.min.flatMap((m) => [q1(m.x), q1(m.y), q2(m.t)]),
    pk: mode === 'pick' ? { w: G.picker, ids: picks.map((u) => u.id) } : 0,
    o: shotOpts, ev: evq.splice(0)
  };
  if (JSON.stringify(s).length > 15500) { s.ev = s.ev.filter((e) => e[0] !== 's' && e[0] !== 'f'); }
  if (net.push(s)) { shotOpts = []; shotMap = new Map(); } else evq.unshift(...s.ev);
}
// khách: phát lại sự kiện đúng lúc hình tới
let rtmNow = 0, curOpts = [];
function guestFx(s) {
  curOpts = s.o || [];
  for (const e of s.ev || []) {
    try {
      switch (e[0]) {
        case 'B': { const o = curOpts[e[6]] || {}; const b = Object.assign({ x: e[2], y: e[3], vx: e[4], vy: e[5], k: 'orb', c: '#fff', r: BR.orb, t: 0, acc: 0, max: 0, turn: 0, life: 0, bounce: 0, home: 0, homeT: 0, gz: 0, sc: 1 }, o); if (!BK.includes(b.k)) b.k = 'orb'; const age = clamp((rtmNow - e[1]) / 1000, 0, 0.15); b.x += b.vx * age; b.y += b.vy * age; b.t = age; if (G.bul.length < 1400) G.bul.push(b); break; }
        case 'L': { const L = e[1]; noRec++; A.laser(L.x, L.y, L.ang, L.o || {}); noRec--; break; }
        case 'C': clearBullets(!!e[1]); break;
        case 'LF': G.las = G.las.filter((L) => L.dur > 100); break;
        case 'L0': G.las.length = 0; break;
        case 'D': dropChips(e[1], e[2], e[3]); break;
        case 'N': G.banner = { s: String(e[1]), t: e[2] }; break;
        case 'SB': G.bul.length = 0; G.las.length = 0; G.items.length = 0; music.play(themeFor(clamp(e[1] | 0, 0, BOSSES.length - 1))); break;
        case 'f': if (F[e[1]]) F[e[1]](...e[2]); break;
        case 's': if (typeof snd[e[1]] === 'function') snd[e[1]](...e[2]); break;
      }
    } catch (er) { /* bỏ qua sự kiện lạ */ }
  }
}
function guestUpdate(dt) {
  const v = net.sample(); if (!v) return;
  const { a, b, k, ex } = v; rtmNow = a.tm + (b.tm - a.tm) * k + ex * 1000;
  net.drain(guestFx);
  G.dt = dt; G.time += dt; gq.lock = Math.max(0, gq.lock - dt);
  Object.assign(G, { st: b.st, stT: b.stT, bi: clamp(b.bi | 0, 0, BOSSES.length - 1), score: b.sc, chips: b.ch, graze: b.gr, lives: b.lv, bossT: b.bt, beaten: b.bn, slow: b.sl, ups: b.up || {} });
  // tàu
  b.pl.forEach((q, i) => {
    const p = G.pl[i]; if (!p) return;
    Object.assign(p, { alive: !!q[2], inv: Math.max(q[3], i === net.me ? gq.lock : 0), bombs: q[4], gauge: q[5], shield: q[6], bombT: q[7], bombPw: q[12] });
    if (p.sh.id !== q[10]) p.sh = SHIPS.find((s) => s.id === q[10]) || p.sh;
    if (i === net.me) { if (q[11] !== p.sp) { p.sp = q[11]; p.x = q[0]; p.y = q[1]; } return; }
    const o = a.pl[i] || q; p.x = nl(o[0], q[0], k); p.y = nl(o[1], q[1], k); p.tilt = q[8]; p.focus = !!q[9];
  });
  // trùm
  if (b.B) {
    const def = BOSSES[G.bi], X = b.B, Y = a.B || X;
    if (!G.B || G.B.def !== def) G.B = { def, tm: {}, cnt: {}, seg: [], tw: null, x: X.x, y: X.y };
    const Bv = G.B; for (const key in X) if (typeof X[key] === 'number') Bv[key] = X[key];
    Bv.x = nl(Y.x, X.x, k); Bv.y = nl(Y.y, X.y, k); Bv.maxhp = X.maxhp; Bv.hp = X.hp;
    Bv.seg.length = X.seg.length / 2; for (let j = 0; j < X.seg.length; j += 2) { const ya = Y.seg && Y.seg.length === X.seg.length ? Y.seg : X.seg; Bv.seg[j / 2] = { x: nl(ya[j], X.seg[j], k), y: nl(ya[j + 1], X.seg[j + 1], k) }; }
    if (X.tw) { const ya = Y.tw && Y.tw.length === X.tw.length ? Y.tw : X.tw; Bv.tw = [{ x: nl(ya[0], X.tw[0], k), y: nl(ya[1], X.tw[1], k) }, { x: nl(ya[2], X.tw[2], k), y: nl(ya[3], X.tw[3], k) }]; } else Bv.tw = null;
  } else G.B = null;
  const mn = b.mn || [], ma = a.mn && a.mn.length === mn.length ? a.mn : mn; G.min = []; for (let j = 0; j + 2 < mn.length; j += 3) G.min.push({ x: nl(ma[j], mn[j], k), y: nl(ma[j + 1], mn[j + 1], k), t: mn[j + 2], hp: 1 });
  // chọn nâng cấp
  if (b.md === 'pick' && b.pk) { if (mode !== 'pick') { mode = 'pick'; showPad(); G.sent = false; G.picker = b.pk.w; if (b.pk.w === net.me) { picks = (b.pk.ids || []).map((id) => UPGRADES.find((u) => u.id === id)).filter(Boolean); pickUi(); } else waitPick(); } return pushMe(); }
  if (mode === 'pick') { mode = 'play'; U.hide(); showPad(); }
  for (const p of G.pl) guestPlayer(p, dt);
  stepBullets(dt);
  for (const L of G.las) updLaser(L, dt);
  G.las = G.las.filter((L) => L.t < L.warn + L.dur);
  const me = G.pl[net.me];
  if (me && me.alive && me.inv <= 0 && me.bombT <= 0) {
    for (const m of G.min) if (Math.hypot(m.x - me.x, m.y - me.y) < 16) hurtL(me);
    const B = G.B; if (B && G.st === 'fight' && Math.hypot(me.x - B.x, me.y - B.y) < B.def.r) hurtL(me);
  }
  updPB(dt); stepItems(dt);
  pushMe();
}
function pushMe() { const p = G.pl[net.me]; net.push({ x: q1(p.x), y: q1(p.y), tl: q2(p.tilt), fc: p.focus ? 1 : 0, sh: p.sh.id, sp: p.sp | 0, bq: gq.bq, gz: gq.gz, hq: gq.hq }); }
function optStep(p, focus, dt) {
  const no = Math.min(4, up('opt'));
  while (p.opt.length < no) p.opt.push({ x: p.x, y: p.y });
  p.opt.forEach((o, k) => { const side = k % 2 ? 1 : -1, row = Math.floor(k / 2), tx = p.x + side * (focus ? 16 + row * 10 : 28 + row * 16), ty = p.y + (focus ? -10 : 8 + row * 12); o.x = lerp(o.x, tx, 1 - Math.exp(-dt * 14)); o.y = lerp(o.y, ty, 1 - Math.exp(-dt * 14)); });
}
// khách: tàu mình lái ngay tại máy; tàu chủ phòng nội suy; cả hai bắn (đạn của khách chỉ để nhìn – sát thương do chủ phòng tính)
function guestPlayer(p, dt) {
  if (!p.alive) return;
  if (p.i === net.me) {
    const inp = input(0), sp = p.sh.spd * (inp.focus ? 0.45 : 1);
    let mx = inp.x, my = inp.y; const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
    p.x = clamp(p.x + mx * sp * dt + inp.dx, 10, FW - 10); p.y = clamp(p.y + my * sp * dt + inp.dy, 20, FH - 14);
    p.tilt = lerp(p.tilt, clamp(mx + inp.dx * 0.15, -1, 1), dt * 10); p.focus = inp.focus;
    if (inp.bomb && p.bombs > 0 && p.bombT <= 0 && G.st !== 'dead') gq.bq++;
  }
  optStep(p, p.focus, dt);
  if (G.st === 'fight' || G.st === 'intro') fire(p, dt);
  if (Math.random() < 0.5) F.add({ x: p.x + rand(-2, 2), y: p.y + 12, vy: rand(80, 160), c: p.sh.c, r: rand(1.2, 2.4), life: 0.2 });
}

Hub.loop(update, render, 120).start();
showTitle();
window.__t = { net, get online() { return online; }, get G() { return G; }, get mode() { return mode; }, D, start, title: showTitle, practice: showPractice, hangar: showHangar,
  god() { for (const p of G.pl) p.inv = 1e9; }, boss(i) { G.bi = i; spawnBoss(); }, dmg(f) { if (G && G.B) damage({ x: G.B.x, y: G.B.y, boss: 1 }, G.B.maxhp * f); }, skip() { G.st = 'fight'; G.stT = 0; } };
