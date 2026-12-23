// Vua Drift – drift góc nhìn từ trên xuống: sự nghiệp 15 sự kiện, drift tự do, song đấu 2 người chia đôi màn hình, gara xe & nâng cấp.
import { Hub, T, $, clamp, tbSize, TB_EDGE, TB_EDGE_R, TB_BOT, lerp, rand, TAU, angDiff, fmt, fmtT, seeded, FONT, makeStage, sprite, key, hit, pad, padHit, touchKeys, sfx, fx as makeFx, txt, pill, shade, store, difficulty, ach, esc, show, stars as starHtml, coinSvg, result, closeResult, countLabel, run } from './kit.js';
import { Net2P, lerp as nl, lerpAng } from './net2p.js';
import { TW, RUN, WALL, TRACKS, sampleTrack, nearest, CARS, UPG, upgCost, carStats, newCar, stepCar, wallCollide, driftRate, chainMult, MULT_T, rankName, EVENTS, goalsFor, starsFor, unlockNeed, zonesFor, inZone } from './logic.js';

const ST = makeStage($('cv'));
const FX = makeFx();
const PAINTS = ['#ff5d73', '#4fc3ff', '#ffb020', '#c9d3e6', '#e6262e', '#7bed6b', '#b06bff', '#202430', '#ffffff', '#ff8a1f'];
const P = store('prog', { coins: 0, stars: {}, best: {}, car: 0, owned: [0], up: {}, paint: {}, freeBest: 0, autoGas: true, duoTrack: 0, freeTrack: 0, tab: 'career', sel: 0 });
const THEMES = {
  port: { ground: '#1d2a38', speck: '#26384a', run: '#2b2f3a', wall: '#d6dbe6', wall2: '#e5483a', asphalt: '#3a3d48', night: 0.42, smoke: '#d8dde8', deco: 'port', sky: ['#0c1530', '#1d2a50'] },
  pass: { ground: '#4c6b2e', speck: '#5b7c36', run: '#7a6a52', wall: '#c9c2b0', wall2: '#8a5a3a', asphalt: '#4a4a52', night: 0, smoke: '#f0f0f0', deco: 'pass', sky: ['#7fb0e0', '#cfe6f5'] },
  air: { ground: '#6b8a4a', speck: '#7a9a55', run: '#8a8378', wall: '#eeeeee', wall2: '#2b7de0', asphalt: '#55565e', night: 0.1, smoke: '#fff3e6', deco: 'air', sky: ['#ff9a5a', '#ffd08a'] },
  neon: { ground: '#15131f', speck: '#1d1a2b', run: '#24212f', wall: '#ff3df2', wall2: '#33e0ff', asphalt: '#2a2833', night: 0.6, smoke: '#c9b8ff', deco: 'neon', sky: ['#14051f', '#2a0b3a'] },
  dune: { ground: '#d9a55b', speck: '#e3b46d', run: '#caa070', wall: '#f2e4c4', wall2: '#c85a2a', asphalt: '#5a5048', night: 0, smoke: '#ecd2a0', deco: 'dune', sky: ['#ffb45a', '#ffe0a0'] }
};
// ---------- Dựng đường ----------
const TR = TRACKS.map((t, ti) => {
  const S = sampleTrack(t); const path = new Path2D(); S.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y))); path.closePath();
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; S.forEach((p) => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
  const th = THEMES[t.theme], r = seeded(ti * 977 + 13), deco = [];
  const off = TW / 2 + RUN + WALL;
  for (let i = 0; i < S.length; i += 7) for (const sd of [-1, 1]) {
    if (r() < 0.45) continue;
    const d = off + 40 + r() * 160, s = S[i], x = s.x - Math.sin(s.a) * d * sd, y = s.y + Math.cos(s.a) * d * sd;
    if (nearest(S, x, y).d < off + 30) continue;
    if (deco.some((q) => Math.hypot(q.x - x, q.y - y) < 60)) continue;
    deco.push({ x, y, k: Math.floor(r() * 4), s: 0.8 + r() * 0.5, a: s.a + (r() < 0.5 ? 0 : Math.PI / 2), c: r() });
  }
  const lamps = []; for (let i = 0; i < S.length; i += 22) { const s = S[i], sd = (i / 22) % 2 ? 1 : -1, d = off + 16; lamps.push({ x: s.x - Math.sin(s.a) * d * sd, y: s.y + Math.cos(s.a) * d * sd }); }
  const zones = zonesFor(S).map((z) => { const p = new Path2D(); let i = z.a, first = true; while (true) { const q = S[i]; if (first) { p.moveTo(q.x, q.y); first = false; } else p.lineTo(q.x, q.y); if (i === z.b) break; i = (i + 1) % S.length; } return Object.assign(z, { path: p }); });
  // bản đồ thu nhỏ
  const mm = { x0, y0, w: x1 - x0, h: y1 - y0 };
  return { ...t, S, path, th, deco, lamps, zones, mm, bounds: [x0 - 400, y0 - 400, x1 + 400, y1 + 400] };
});
const patterns = {};
function groundPat(th) {
  if (patterns[th.deco]) return patterns[th.deco];
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = seeded(th.deco.length * 31);
  x.fillStyle = th.ground; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 520; i++) { x.fillStyle = r() < 0.5 ? th.speck : shade(th.ground, -0.12); x.globalAlpha = 0.3 + r() * 0.5; const s = 1 + r() * 3.5; x.fillRect(r() * 256, r() * 256, s, s); }
  if (th.deco === 'dune') { x.globalAlpha = 0.18; x.strokeStyle = '#fff1d0'; x.lineWidth = 3; for (let i = 0; i < 8; i++) { x.beginPath(); const y = r() * 256; x.moveTo(0, y); x.bezierCurveTo(80, y - 20, 170, y + 20, 256, y); x.stroke(); } }
  x.globalAlpha = 1;
  return (patterns[th.deco] = ST.ctx.createPattern(c, 'repeat'));
}
// ---------- Xe (ảnh vẽ sẵn) ----------
const carCache = {};
function carSprite(shape, col) {
  const k = shape + col; if (carCache[k]) return carCache[k];
  const L = 50, Wd = 26;
  return (carCache[k] = sprite(L + 8, Wd + 8, (c) => {
    c.translate(4, 4);
    const dark = shade(col, -0.35), lite = shade(col, 0.35);
    const g = c.createLinearGradient(0, 0, 0, Wd); g.addColorStop(0, lite); g.addColorStop(0.5, col); g.addColorStop(1, dark);
    c.fillStyle = g; c.beginPath();
    const nose = [10, 8, 6, 9, 12][shape], tail = [5, 4, 3, 5, 4][shape];
    c.moveTo(tail, 1); c.lineTo(L - nose, 0); c.quadraticCurveTo(L, 1, L, Wd / 2); c.quadraticCurveTo(L, Wd - 1, L - nose, Wd); c.lineTo(tail, Wd - 1); c.quadraticCurveTo(0, Wd / 2, tail, 1); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1.2; c.stroke();
    // kính & nóc
    const cab = [[16, 34], [14, 32], [15, 33], [17, 36], [18, 35]][shape];
    c.fillStyle = '#1a2233'; c.beginPath(); c.roundRect(cab[0], 4, cab[1] - cab[0], Wd - 8, 4); c.fill();
    c.fillStyle = shade(col, -0.1); c.beginPath(); c.roundRect(cab[0] + 4, 6, cab[1] - cab[0] - 9, Wd - 12, 3); c.fill();
    c.fillStyle = 'rgba(160,210,255,.55)'; c.fillRect(cab[1] - 4, 6, 3, Wd - 12);
    // sọc đua
    if (shape >= 2) { c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(2, Wd / 2 - 3, L - 4, 2); c.fillRect(2, Wd / 2 + 1, L - 4, 2); }
    // cánh gió
    if (shape === 2 || shape >= 3) { c.fillStyle = dark; c.fillRect(0, 0, 4, Wd); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, 0, 1.5, Wd); }
    // đèn
    c.fillStyle = '#fff6c8'; c.fillRect(L - 3, 3, 2.5, 5); c.fillRect(L - 3, Wd - 8, 2.5, 5);
    c.fillStyle = '#ff2a3a'; c.fillRect(tail - 1, 2.5, 2.5, 5); c.fillRect(tail - 1, Wd - 7.5, 2.5, 5);
  }));
}
function drawCar(c, car, col, shape, braking, night, hb) {
  const s = carSprite(shape, col);
  c.save(); c.translate(car.x, car.y); c.rotate(car.a);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.roundRect(-23, -11, 50, 28, 8); c.fill();
  // bánh xe (trước bẻ lái)
  c.fillStyle = '#121218';
  for (const [wx, wy, fr] of [[-14, -14, 0], [-14, 10, 0], [12, -14, 1], [12, 10, 1]]) { c.save(); c.translate(wx + 4, wy + 2); if (fr) c.rotate(car.steer * 0.5); c.fillRect(-5, -2.5, 10, 5); c.restore(); }
  c.drawImage(s, -29, -17, s.w, s.h);
  if (braking || hb) { c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(-26, 0, 0, -26, 0, 22); g.addColorStop(0, 'rgba(255,40,40,.7)'); g.addColorStop(1, 'rgba(255,40,40,0)'); c.fillStyle = g; c.fillRect(-50, -22, 30, 44); c.globalCompositeOperation = 'source-over'; }
  if (night) { c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(28, 0, 4, 120, 0, 150); g.addColorStop(0, 'rgba(255,245,200,.32)'); g.addColorStop(1, 'rgba(255,245,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(24, -8); c.lineTo(200, -80); c.lineTo(200, 80); c.lineTo(24, 8); c.fill(); c.globalCompositeOperation = 'source-over'; }
  c.restore();
}
// ---------- Trang trí ----------
function drawDeco(c, tr, d, view) {
  const th = tr.th;
  if (d.x < view[0] - 120 || d.x > view[2] + 120 || d.y < view[1] - 120 || d.y > view[3] + 120) return;
  c.save(); c.translate(d.x, d.y); c.scale(d.s, d.s);
  switch (th.deco) {
    case 'port': {
      c.rotate(d.a); const cols = ['#d9503f', '#2f7fd1', '#e6a13a', '#3aa36b'];
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-36, -12, 80, 34);
      c.fillStyle = cols[d.k]; c.fillRect(-40, -16, 80, 30); c.fillStyle = 'rgba(255,255,255,.15)';
      for (let i = -36; i < 40; i += 6) c.fillRect(i, -16, 2, 30);
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-40, 8, 80, 6); break;
    }
    case 'pass': {
      if (d.k === 3) { c.fillStyle = '#7d7a72'; c.beginPath(); c.ellipse(0, 0, 22, 16, d.a, 0, TAU); c.fill(); c.fillStyle = '#9a968c'; c.beginPath(); c.ellipse(-4, -4, 14, 9, d.a, 0, TAU); c.fill(); break; }
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(8, 8, 30, 0, TAU); c.fill();
      const cc = ['#e8642a', '#d63c2a', '#f0a030', '#c94f2a'][d.k];
      c.fillStyle = shade(cc, -0.25); c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill();
      c.fillStyle = cc; for (let i = 0; i < 5; i++) { const a = i * 1.26 + d.c * 6; c.beginPath(); c.arc(Math.cos(a) * 12, Math.sin(a) * 12, 16, 0, TAU); c.fill(); }
      c.fillStyle = shade(cc, 0.3); c.beginPath(); c.arc(-8, -8, 9, 0, TAU); c.fill(); break;
    }
    case 'air': {
      if (d.k < 2) { c.rotate(d.a); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-46, -26, 100, 60); c.fillStyle = '#c7ccd6'; c.fillRect(-50, -30, 100, 60); c.fillStyle = '#9aa1ad'; for (let i = -50; i < 50; i += 10) c.fillRect(i, -30, 4, 60); c.fillStyle = '#e04a3a'; c.fillRect(-50, -30, 100, 6); }
      else { c.rotate(d.a); c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(6, 6, 30, 6, 0, 0, TAU); c.fill(); c.fillStyle = '#f4f4f4'; c.beginPath(); c.ellipse(0, 0, 30, 5, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-4, 0); c.lineTo(-12, -28); c.lineTo(-2, -28); c.lineTo(8, 0); c.lineTo(-2, 28); c.lineTo(-12, 28); c.fill(); c.fillStyle = '#2b7de0'; c.fillRect(-30, -2, 8, 4); }
      break;
    }
    case 'neon': {
      c.rotate(d.a); const h = 60 + d.k * 16, w = 50 + d.c * 30, nc = ['#ff3df2', '#33e0ff', '#ffe14d', '#7dff6b'][d.k];
      c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(-w / 2 + 10, -h / 2 + 10, w, h);
      c.fillStyle = '#1e1b2c'; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = '#2a2640'; c.fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
      c.shadowColor = nc; c.shadowBlur = 14; c.strokeStyle = nc; c.lineWidth = 2.5; c.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6); c.shadowBlur = 0;
      c.fillStyle = 'rgba(255,240,180,.5)'; for (let i = 0; i < 4; i++) c.fillRect(-w / 2 + 12 + (i % 2) * (w - 34), -h / 2 + 14 + Math.floor(i / 2) * (h - 38), 10, 10);
      break;
    }
    case 'dune': {
      if (d.k < 2) { c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(10, 6, 12, 5, 0.3, 0, TAU); c.fill(); c.fillStyle = '#3f8a4a'; c.beginPath(); c.roundRect(-5, -26, 10, 32, 5); c.fill(); c.beginPath(); c.roundRect(-16, -14, 8, 14, 4); c.fill(); c.beginPath(); c.roundRect(8, -18, 8, 12, 4); c.fill(); c.fillStyle = '#56a862'; c.fillRect(-2, -24, 2, 28); }
      else { c.fillStyle = '#b07a48'; c.beginPath(); c.ellipse(0, 0, 26, 18, d.a, 0, TAU); c.fill(); c.fillStyle = '#c9925a'; c.beginPath(); c.ellipse(-5, -5, 16, 10, d.a, 0, TAU); c.fill(); }
      break;
    }
  }
  c.restore();
}
// ---------- Trạng thái ----------
let mode = 'menu', race = null, demo = null, tAll = 0;
const touchEl = $('touch');
let TK = {};
function mkDemo(ti) {
  const tr = TR[ti], S = tr.S, s0 = S[0];
  const car = newCar(s0.x, s0.y, s0.a);
  return { tr, p: { car, hint: 0, col: PAINTS[Math.floor(Math.random() * 6)], shape: Math.floor(Math.random() * 5), stats: carStats(2, { eng: 2, tyre: 1, hb: 3 }), cam: { x: s0.x, y: s0.y, z: 1 }, skid: [], ai: true } };
}
demo = mkDemo(P.tab === 'duo' ? P.duoTrack : P.tab === 'free' ? P.freeTrack : EVENTS[P.sel] ? EVENTS[P.sel].t : 0);
function aiInput(p, S) {
  const c = p.car, n = S.length, nr = nearest(S, c.x, c.y, p.hint); p.hint = nr.i;
  const la = S[(nr.i + 16) % n], want = Math.atan2(la.y - c.y, la.x - c.x), d = angDiff(c.a, want);
  let k = 0; for (let o = 10; o < 34; o++) k += S[(nr.i + o) % n].k;
  return { st: clamp(d * 2.6 - nr.lat * 0.004, -1, 1), gas: 1, brk: Math.abs(k) > 1.1 && c.spd > 360 ? 0.4 : 0, hb: Math.abs(k) > 0.55 && c.spd > 260 && Math.abs(c.slip) < 0.5 };
}
// ---------- Bắt đầu cuộc đua ----------
// w21: độ khó – mốc sao (điểm drift / thời gian) chặt hơn ở Khó/Ác mộng, xu thưởng nhiều hơn
const DF = difficulty();
function goalsForD(ev, len) { const g = goalsFor(ev, len), k = DF.d.goal; return ev.type === 'time' ? g.map((v) => v * (1 - (k - 1) * 0.35)) : g.map((v) => Math.round(v * k)); }
function startRace(kind, idx) {
  closeResult();
  if (kind !== 'online' && net.active) net.leave(true);
  const ti = kind === 'career' ? EVENTS[idx].t : kind === 'duo' ? P.duoTrack : kind === 'online' ? idx : P.freeTrack;
  const tr = TR[ti], S = tr.S, n = S.length, ev = kind === 'career' ? EVENTS[idx] : null;
  const goal = ev ? goalsForD(ev, S.len) : null;
  const np = kind === 'duo' || kind === 'online' ? 2 : 1, players = [];
  for (let i = 0; i < np; i++) {
    const s = S[n - 10], lat = np === 2 ? ((kind === 'online' ? i !== net.me : i) ? 45 : -45) : 0;
    const car = newCar(s.x - Math.sin(s.a) * lat, s.y + Math.cos(s.a) * lat, s.a);
    const ci = np === 2 && i === 1 ? P.owned[(P.owned.indexOf(P.car) + 1) % P.owned.length] : P.car;
    const cid = CARS[ci].id;
    players.push({ i, car, ci, stats: carStats(ci, P.up[cid]), col: i === 1 && np === 2 && (P.paint[cid] || CARS[ci].col) === (P.paint[CARS[P.car].id] || CARS[P.car].col) ? '#4fc3ff' : (P.paint[cid] || CARS[ci].col), shape: CARS[ci].shape,
      hint: n - 10, lap: 0, half: false, lapT: 0, laps: [], score: 0, chain: 0, chainT: 0, grace: 0, maxMult: 1, bestChain: 0, hits: 0, lapHits: 0, cleanLaps: 0, done: false, doneT: 0, cam: { x: car.x, y: car.y, z: 1 }, skid: [], wasDrift: false, prox: 0, zoneOn: false, eng: null, scr: null, inp: { st: 0, gas: 0, brk: 0, hb: false } });
  }
  if (kind === 'online') { const g = players[1]; g.ghost = true; g.col = '#4fc3ff'; g.alpha = 0.7; }
  race = { kind, idx, ev, goal, tr, S, players, skids: [], t: -3.2, laps: ev ? ev.laps : kind === 'duo' || kind === 'online' ? 3 : Infinity, over: false, zonesOn: (ev && ev.type === 'zone') || kind === 'free', lastBeep: 4 };
  mode = 'race'; Hub.idle = false;
  const on = kind === 'online';
  show(null); $('back').hidden = np === 2 && ST.portrait && Hub.isTouch && !on;
  buildTouch(on ? 1 : np);
  for (const p of players) if (!p.ghost) { p.eng = sfx.loop('sawtooth', 700); p.scr = sfx.loop('sine', 2000, true); }
  Hub.started();
}
function stopSounds() { if (race) for (const p of race.players) { if (p.eng) p.eng.stop(); if (p.scr) p.scr.stop(); } }
// ---------- Nút chạm ----------
const ICON = { l: '<svg viewBox="0 0 24 24"><path d="M15 4 6 12l9 8z"/></svg>', r: '<svg viewBox="0 0 24 24"><path d="M9 4l9 8-9 8z"/></svg>' };
function buildTouch(np) {
  if (!Hub.isTouch) { touchEl.hidden = true; return; }
  touchEl.hidden = false;
  const s = tbSize(ST.W, ST.H, np === 2);
  const sb = np === 2 ? 'calc(14px + var(--hub-sa-b,0px))' : TB_BOT;
  let h = '';
  const b = (k, lab, css, extra = '') => '<div class="k-tb ' + extra + '" data-k="' + k + '" style="--s:' + s + 'px;' + css + '">' + lab + '</div>';
  if (np === 1) {
    // [w27] ◀ ▶ to bên trái; DRIFT (nút chính) ở góc phải, PHANH bên trái nó, GA chéo phía trên
    const sd = Math.round(s * 1.15), narrow = ST.W < 3 * s + sd + 36 + 60;
    h += b('l', ICON.l, 'left:' + TB_EDGE + ';bottom:' + sb);
    h += b('r', ICON.r, 'left:calc(' + TB_EDGE + ' + ' + (s + 12) + 'px);bottom:' + sb);
    h += b('hb', T('DRIFT', 'DRIFT'), 'right:' + TB_EDGE_R + ';bottom:' + sb + ';--s:' + sd + 'px;background:rgba(255,61,127,.38)');
    h += b('brk', T('PHANH', 'BRAKE'), (narrow ? 'right:calc(' + TB_EDGE_R + ' + ' + Math.round((sd - s) / 2) + 'px);bottom:calc(' + sb + ' + ' + (sd + 14) + 'px)' : 'right:calc(' + TB_EDGE_R + ' + ' + (sd + 12) + 'px);bottom:' + sb) + ';font-size:' + Math.round(s * 0.17) + 'px');
    if (!P.autoGas) h += b('gas', T('GA', 'GAS'), 'right:calc(' + TB_EDGE_R + ' + ' + (narrow ? Math.round((sd - s * 0.9) / 2) : Math.round(sd * 0.55)) + 'px);bottom:calc(' + sb + ' + ' + (narrow ? sd + s + 28 : sd + 12) + 'px);--s:' + Math.round(s * 0.9) + 'px;background:rgba(80,220,140,.36)');
  } else if (ST.portrait) {
    const s2 = s;
    h += b('l', ICON.l, 'left:14px;bottom:' + sb + ';--s:' + s2 + 'px') + b('r', ICON.r, 'left:' + (s2 + 24) + 'px;bottom:' + sb + ';--s:' + s2 + 'px') + b('hb', 'DRIFT', 'right:14px;bottom:' + sb + ';--s:' + s2 + 'px;background:rgba(255,61,127,.35)');
    const tp = 'calc(14px + var(--hub-sa-t,0px))';
    h += b('l2', ICON.l, 'right:14px;top:' + tp + ';--s:' + s2 + 'px;transform:rotate(180deg)', 'p2') + b('r2', ICON.r, 'right:' + (s2 + 24) + 'px;top:' + tp + ';--s:' + s2 + 'px;transform:rotate(180deg)', 'p2') + b('hb2', 'DRIFT', 'left:14px;top:' + tp + ';--s:' + s2 + 'px;transform:rotate(180deg);background:rgba(79,195,255,.35)', 'p2');
  } else {
    const s2 = s;
    h += b('l', ICON.l, 'left:calc(12px + var(--hub-sa-l,0px));bottom:' + sb + ';--s:' + s2 + 'px') + b('r', ICON.r, 'left:calc(' + (s2 + 22) + 'px + var(--hub-sa-l,0px));bottom:' + sb + ';--s:' + s2 + 'px') + b('hb', 'DRIFT', 'left:calc(' + (s2 * 0.5 + 17) + 'px + var(--hub-sa-l,0px));bottom:calc(' + (s2 + 26) + 'px + var(--hub-sa-b,0px));--s:' + s2 + 'px;background:rgba(255,61,127,.35)');
    h += b('l2', ICON.l, 'right:calc(' + (s2 + 22) + 'px + var(--hub-sa-r,0px));bottom:' + sb + ';--s:' + s2 + 'px', 'p2') + b('r2', ICON.r, 'right:calc(12px + var(--hub-sa-r,0px));bottom:' + sb + ';--s:' + s2 + 'px', 'p2') + b('hb2', 'DRIFT', 'right:calc(' + (s2 * 0.5 + 17) + 'px + var(--hub-sa-r,0px));bottom:calc(' + (s2 + 26) + 'px + var(--hub-sa-b,0px));--s:' + s2 + 'px;background:rgba(79,195,255,.35)', 'p2');
  }
  touchEl.innerHTML = h;
}
TK = touchKeys(touchEl);
function readInput(p, np) {
  const gp = pad(p.i), i = p.i;
  let st = 0, gas = 0, brk = 0, hb = false;
  const kb = np === 1 ? { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'], g: ['ArrowUp', 'KeyW'], b: ['ArrowDown', 'KeyS'], h: ['Space', 'ShiftLeft', 'ShiftRight'] }
    : i === 0 ? { l: ['KeyA'], r: ['KeyD'], g: ['KeyW'], b: ['KeyS'], h: ['Space', 'ShiftLeft'] } : { l: ['ArrowLeft'], r: ['ArrowRight'], g: ['ArrowUp'], b: ['ArrowDown'], h: ['Enter', 'ShiftRight', 'Slash', 'Numpad0'] };
  if (key(...kb.l)) st -= 1; if (key(...kb.r)) st += 1; if (key(...kb.g)) gas = 1; if (key(...kb.b)) brk = 1; if (key(...kb.h)) hb = true;
  const sfx2 = i === 1 && np === 2 ? '2' : '';
  if (TK['l' + sfx2]) st -= 1; if (TK['r' + sfx2]) st += 1; if (TK['hb' + sfx2]) hb = true; if (TK['brk' + sfx2]) brk = 1; if (TK['gas' + sfx2]) gas = 1;
  if (Hub.isTouch && (P.autoGas || np === 2) && !brk) gas = 1;
  if (gp) { if (Math.abs(gp.x) > 0.05) st = gp.x; gas = Math.max(gas, gp.rt, gp.a ? 1 : 0); brk = Math.max(brk, gp.lt, gp.b ? 1 : 0); if (gp.x2 || gp.rb) hb = true; }
  return { st: clamp(st, -1, 1), gas, brk, hb };
}
// ---------- Cập nhật ----------
function updatePlayer(p, dt, r) {
  if (p.ghost) return;
  const S = r.S, n = S.length, c = p.car;
  const inp = r.t < 0 || p.done ? { st: 0, gas: 0, brk: p.done ? 0.3 : 1, hb: false } : window.__t && window.__t.auto ? aiInput(p, S) : readInput(p, r.kind === 'online' ? 1 : r.players.length);
  p.inp = inp;
  const nr0 = nearest(S, c.x, c.y, p.hint);
  const off = Math.abs(nr0.lat) > TW / 2 + 6;
  stepCar(c, inp, p.stats, dt, off ? 0.55 : 1);
  const nr = nearest(S, c.x, c.y, p.hint);
  const prev = p.hint; p.hint = nr.i;
  // vòng đua
  if (nr.i > n * 0.4 && nr.i < n * 0.6) p.half = true;
  if (r.t >= 0 && !p.done) {
    p.lapT += dt;
    if (prev > n * 0.85 && nr.i < n * 0.15 && p.half) {
      p.half = false; p.laps.push(p.lapT);
      if (p.lapHits === 0) { p.cleanLaps++; ach('clean'); }
      p.lapHits = 0; p.lapT = 0; p.lap++;
      sfx.chord([660, 990], 0.2, 'triangle', 0.1);
      if (p.lap >= r.laps) finishPlayer(p, r);
      else FX.text(c.x, c.y - 40, T('VÒNG ', 'LAP ') + (p.lap + 1) + '/' + r.laps, '#7df0ff', 26);
    }
  }
  // tường
  const imp = wallCollide(c, S, nr);
  if (imp > 30) {
    p.hits++; p.lapHits++;
    const ix = c.x + Math.cos(c.a) * 20, iy = c.y + Math.sin(c.a) * 20;
    FX.burst(ix, iy, Math.min(20, imp / 10), ['#ffd36b', '#fff', '#ff9a3a'], 220, 0.4, 2.5);
    if (imp > 90) { sfx.crash(Math.min(0.5, imp / 600)); FX.shake = Math.min(14, imp / 25); if (Hub.isTouch) Hub.vibrate(25); }
    else sfx.thud(0.2);
    if (p.chain > 0 && imp > 70 && !p.done) { FX.text(c.x, c.y - 30, T('MẤT CHUỖI!', 'CHAIN LOST!'), '#ff5a5a', 24); p.chain = 0; p.chainT = 0; p.grace = 0; sfx.tone(180, 0.3, 'sawtooth', 0.12, 90); }
  }
  // khói & vết lốp
  const drifting = c.drifting || (inp.hb && c.spd > 120);
  if (drifting && r.t >= 0) {
    const bx = Math.cos(c.a), by = Math.sin(c.a);
    for (const sd of [-1, 1]) {
      const wx = c.x - bx * 16 - by * 10 * sd, wy = c.y - by * 16 + bx * 10 * sd;
      const last = p.skid[sd < 0 ? 'l' : 'r'];
      if (last) r.skids.push([last[0], last[1], wx, wy]);
      p.skid[sd < 0 ? 'l' : 'r'] = [wx, wy];
      if (Math.random() < 0.5) FX.puff(wx, wy, -c.vx * 0.12 + rand(-20, 20), -c.vy * 0.12 + rand(-20, 20), r.tr.th.smoke, 6 + Math.random() * 4, 0.9 + Math.random() * 0.5, 2.2);
    }
    if (r.skids.length > 3000) r.skids.splice(0, 400);
  } else { p.skid.l = p.skid.r = null; }
  // điểm drift
  if (r.t >= 0 && !p.done && r.ev?.type !== 'time') {
    const zoneHere = r.zonesOn && r.tr.zones.some((z) => inZone(z, nr.i, n));
    p.zoneOn = zoneHere;
    if (c.drifting) {
      p.chainT += dt; p.grace = 1.1;
      const m = chainMult(p.chainT); if (m > p.maxMult) { p.maxMult = m; if (m >= 2) { FX.text(c.x, c.y - 46, '×' + m, '#ffd36b', 30, 0.8); sfx.tone(440 + m * 110, 0.12, 'square', 0.07); } if (m >= 6) ach('mult6'); }
      const near = Math.abs(nr.lat) > TW / 2 + RUN - 70; p.prox = near ? Math.min(1, p.prox + dt * 4) : Math.max(0, p.prox - dt * 3);
      let rate = driftRate(c) * m * (near ? 1.5 : 1);
      if (r.ev && r.ev.type === 'zone') rate = zoneHere ? rate * 2 : 0; else if (zoneHere) rate *= 1.5;
      p.chain += rate * dt;
    } else if (p.chain > 0 || p.chainT > 0) {
      p.grace -= dt; p.prox = Math.max(0, p.prox - dt * 3);
      if (p.grace <= 0) bank(p);
    } else p.prox = 0;
  }
  // camera
  const look = 0.35, z = clamp(Math.min(r.vw || ST.W, r.vh || ST.H) / 560, 0.66, 1.5) * (1 - Math.min(0.25, c.spd / 2600));
  p.cam.x = lerp(p.cam.x, c.x + c.vx * look, Math.min(1, dt * 4)); p.cam.y = lerp(p.cam.y, c.y + c.vy * look, Math.min(1, dt * 4)); p.cam.z = lerp(p.cam.z, z, dt * 2);
  // âm thanh
  if (p.eng) {
    const gearTop = p.stats.top / 5, gear = Math.min(4, Math.floor(Math.max(0, c.vf || 0) / gearTop)), fr = ((Math.max(0, c.vf || 0) - gear * gearTop) / gearTop);
    const rpm = inp.gas > 0 ? 0.35 + fr * 0.65 : 0.25 + fr * 0.4;
    p.eng.set(55 + rpm * 120 + gear * 6, (0.05 + inp.gas * 0.06) / r.players.length, 500 + rpm * 1400);
    p.scr.set(1500 + Math.abs(c.slip) * 600, drifting ? Math.min(0.16, Math.abs(c.slip) * 0.2) / r.players.length : 0);
  }
}
function bank(p) {
  const pts = Math.round(p.chain);
  if (pts > 0) {
    p.score += pts; if (pts > p.bestChain) p.bestChain = pts;
    const rk = rankName(pts), c = p.car;
    FX.text(c.x, c.y - 50, '+' + fmt(pts) + (rk ? '  ' + T(rk[0], rk[1]) : ''), rk ? '#ffd36b' : '#fff', rk ? 28 : 22, 1.4);
    if (rk) sfx.chord([523, 784, 1047], 0.2, 'triangle', 0.08, 0.05);
    if (pts >= 10000) ach('chain10k'); if (pts >= 50000) ach('chain50k');
  }
  p.chain = 0; p.chainT = 0; p.grace = 0; p.maxMult = 1;
}
function finishPlayer(p, r) {
  bank(p); p.done = true; p.doneT = r.t;
  sfx.win();
  FX.text(p.car.x, p.car.y - 60, T('VỀ ĐÍCH!', 'FINISH!'), '#7dffb0', 34, 1.6);
  if (r.kind === 'online') { r.fin = { sc: Math.round(p.score), bc: Math.round(p.bestChain), h: p.hits }; pushCar(r, true); if (net.host) { if (!r.waitT) r.waitT = 30; tryOver(); } else net.send({ k: 'fin', st: r.fin }); return; }
  if (r.players.every((q) => q.done)) setTimeout(() => endRace(), 1400);
  else if (!r.waitT) r.waitT = 20;
}
async function endRace(aborted) {
  const r = race; if (!r || r.over) return; r.over = true;
  stopSounds(); touchEl.hidden = true; TK.clear();
  if (aborted) return toMenu();
  const p = r.players[0], total = p.laps.reduce((a, b) => a + b, 0);
  let coins = 0, btns, res;
  if (r.kind === 'career') {
    const ev = r.ev, v = ev.type === 'time' ? total : p.score, sN = starsFor(ev, r.goal, v), old = P.stars[r.idx] || 0;
    if (ev.type === 'time' ? (P.best[r.idx] == null || v < P.best[r.idx]) : v > (P.best[r.idx] || 0)) P.best[r.idx] = v;
    if (sN > old) P.stars[r.idx] = sN;
    coins = 60 + Math.max(0, sN - old) * 300 + sN * 40 + (ev.type !== 'time' ? Math.floor(v / 250) : 0);
    if (ev.type === 'zone' && sN >= 3) ach('zone');
    if (ev.type !== 'time') Hub.saveScore(Math.round(v), { mode: 'drift' });
    const tot = totStars(); if (tot >= 20) ach('stars20'); if (tot >= 45) ach('stars45');
    const next = r.idx + 1 < EVENTS.length && totStars() >= unlockNeed(r.idx + 1);
    coins = Math.round(coins * DF.d.sc); P.coins += coins; P.save();
    const rows = ev.type === 'time' ? [[T('Tổng thời gian', 'Total time'), fmtT(total)], [T('Vòng nhanh nhất', 'Best lap'), fmtT(Math.min(...p.laps))], [T('Va chạm', 'Wall hits'), p.hits], [T('Mốc 3 sao', '3-star target'), fmtT(r.goal[2])]]
      : [[T('Điểm drift', 'Drift score'), fmt(v)], [T('Chuỗi dài nhất', 'Best chain'), fmt(p.bestChain)], [T('Va chạm', 'Wall hits'), p.hits], [T('Mốc 3 sao', '3-star target'), fmt(r.goal[2])]];
    btns = [{ id: 'retry', label: T('Chạy lại', 'Retry') }, { id: 'menu', label: T('Menu', 'Menu') }];
    if (next) btns.push({ id: 'next', label: T('Sự kiện tiếp ▶', 'Next event ▶'), primary: true }); else btns[0].primary = true;
    res = await result({ kicker: T('Sự kiện ', 'Event ') + (r.idx + 1) + ' · ' + T(r.tr.name, r.tr.name_en), title: sN ? (sN === 3 ? T('Hoàn hảo!', 'Perfect!') : T('Hoàn thành!', 'Complete!')) : T('Chưa đạt', 'Not quite'), stars: sN, big: ev.type === 'time' ? fmtT(total) : fmt(v), rows, coins, win: sN > 0, buttons: btns });
    if (res === 'next') { P.sel = r.idx + 1; P.save(); return startRace('career', r.idx + 1); }
    if (res === 'retry') return startRace('career', r.idx);
    return toMenu();
  }
  if (r.kind === 'free') {
    coins = Math.floor(p.score / 300); P.coins += coins; if (p.bestChain > P.freeBest) P.freeBest = p.bestChain; P.save();
    Hub.saveScore(Math.round(p.score), { mode: 'drift' });
    res = await result({ kicker: T('Drift tự do', 'Free drift') + ' · ' + T(r.tr.name, r.tr.name_en), title: T('Kết thúc phiên', 'Session over'), big: fmt(p.score), rows: [[T('Chuỗi dài nhất', 'Best chain'), fmt(p.bestChain)], [T('Kỷ lục chuỗi', 'Chain record'), fmt(P.freeBest)], [T('Số vòng', 'Laps'), p.lap]], coins, win: true, buttons: [{ id: 'retry', label: T('Chạy tiếp', 'Again'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return res === 'retry' ? startRace('free') : toMenu();
  }
  // song đấu
  const q = r.players[1], w = p.score === q.score ? -1 : p.score > q.score ? 0 : 1;
  ach('duo'); coins = 150; P.coins += coins; P.save();
  res = await result({ kicker: T('Song đấu', 'Duel') + ' · ' + T(r.tr.name, r.tr.name_en), title: w < 0 ? T('Hòa!', 'Draw!') : T('Người ' + (w + 1) + ' thắng!', 'Player ' + (w + 1) + ' wins!'), rows: [[T('Người 1', 'Player 1'), fmt(p.score)], [T('Người 2', 'Player 2'), fmt(q.score)], [T('Chuỗi đẹp nhất', 'Best chain'), fmt(Math.max(p.bestChain, q.bestChain))]], coins, win: true, buttons: [{ id: 'retry', label: T('Đấu lại', 'Rematch'), primary: true }, { id: 'menu', label: 'Menu' }] });
  return res === 'retry' ? startRace('duo') : toMenu();
}
const totStars = () => Object.values(P.stars).reduce((a, b) => a + b, 0);
function update(dt) {
  tAll += dt; FX.update(dt);
  if (mode === 'race' && race && !race.over) {
    const r = race; const prevT = r.t; r.t += dt;
    if (r.t < 0 && Math.ceil(-r.t) !== Math.ceil(-prevT)) sfx.beep(false);
    if (prevT < 0 && r.t >= 0) sfx.beep(true);
    if (!r.skids) r.skids = [];
    if (r.kind === 'online') { if (net.hold) { r.t = prevT; return; } for (const p of r.players) updatePlayer(p, dt, r); pushCar(r); if (net.host && r.waitT) { r.waitT -= dt; if (r.waitT <= 0) timeUp(r); } return; }
    for (const p of r.players) updatePlayer(p, dt, r);
    if (r.players.length === 2) carsCollide(r.players[0].car, r.players[1].car);
    if (r.waitT) { r.waitT -= dt; if (r.waitT <= 0) { r.players.forEach((p) => { if (!p.done) { bank(p); p.done = true; } }); endRace(); } }
  } else if (demo) {
    const p = demo.p, inp = aiInput(p, demo.tr.S);
    stepCar(p.car, inp, p.stats, dt); wallCollide(p.car, demo.tr.S, nearest(demo.tr.S, p.car.x, p.car.y, p.hint));
    const c = p.car;
    if (c.drifting && Math.random() < 0.4) FX.puff(c.x - Math.cos(c.a) * 16, c.y - Math.sin(c.a) * 16, rand(-20, 20), rand(-20, 20), demo.tr.th.smoke, 7, 1.1, 2);
    p.cam.x = lerp(p.cam.x, c.x + c.vx * 0.3, dt * 3); p.cam.y = lerp(p.cam.y, c.y + c.vy * 0.3, dt * 3); p.cam.z = clamp(Math.min(ST.W, ST.H) / 560, 0.66, 1.4);
  }
}
function carsCollide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (d < 40 && d > 0.01) {
    const nx = dx / d, ny = dy / d, pen = (40 - d) / 2; a.x -= nx * pen; a.y -= ny * pen; b.x += nx * pen; b.y += ny * pen;
    const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const j = -rv * 0.8; a.vx -= nx * j; a.vy -= ny * j; b.vx += nx * j; b.vy += ny * j; if (j > 60) sfx.thud(0.25); }
  }
}
// ---------- Vẽ ----------
function drawWorld(c, tr, cam, vw, vh, cars, r) {
  const th = tr.th, z = cam.z;
  c.save(); c.translate(vw / 2, vh / 2); c.scale(z, z); c.translate(-cam.x, -cam.y);
  const view = [cam.x - vw / 2 / z, cam.y - vh / 2 / z, cam.x + vw / 2 / z, cam.y + vh / 2 / z];
  c.fillStyle = groundPat(th); c.fillRect(view[0], view[1], view[2] - view[0], view[3] - view[1]);
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = TW + 2 * (RUN + WALL) + 16; c.stroke(tr.path);
  c.strokeStyle = th.wall; c.lineWidth = TW + 2 * (RUN + WALL); c.stroke(tr.path);
  c.setLineDash([30, 30]); c.strokeStyle = th.wall2; c.stroke(tr.path); c.setLineDash([]);
  c.strokeStyle = th.run; c.lineWidth = TW + 2 * RUN; c.stroke(tr.path);
  c.strokeStyle = '#e8e8ee'; c.lineWidth = TW + 20; c.stroke(tr.path);
  c.setLineDash([22, 22]); c.strokeStyle = '#e0283a'; c.stroke(tr.path); c.setLineDash([]);
  c.strokeStyle = th.asphalt; c.lineWidth = TW; c.stroke(tr.path);
  c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = TW - 40; c.stroke(tr.path);
  c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 3; c.setLineDash([26, 34]); c.stroke(tr.path); c.setLineDash([]);
  // vùng drift
  if (r ? r.zonesOn : true) for (const zn of tr.zones) {
    c.strokeStyle = 'rgba(255,211,107,.16)'; c.lineWidth = TW; c.stroke(zn.path);
    c.strokeStyle = 'rgba(255,211,107,.85)'; c.lineWidth = 6; c.setLineDash([14, 14]); c.lineDashOffset = -tAll * 40; c.stroke(zn.path); c.setLineDash([]); c.lineDashOffset = 0;
  }
  // vạch xuất phát
  const s0 = tr.S[0];
  c.save(); c.translate(s0.x, s0.y); c.rotate(s0.a);
  for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#fff'; c.fillRect(-12 + j * 12, -TW / 2 + i * TW / 14, 12, TW / 14); }
  c.restore();
  // vết lốp
  if (r && r.skids && r.skids.length) { c.strokeStyle = 'rgba(12,12,16,.38)'; c.lineWidth = 5; c.lineCap = 'butt'; c.beginPath(); for (const s of r.skids) { c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); } c.stroke(); c.lineCap = 'round'; }
  for (const d of tr.deco) drawDeco(c, tr, d, view);
  const night = th.night > 0.3;
  for (const k of cars) { if (k.ghost) { ghostCar(k); c.globalAlpha = k.alpha; } drawCar(c, k.car, k.col, k.shape, k.inp && k.inp.brk > 0.2, night, k.inp && k.inp.hb); c.globalAlpha = 1; if (k.ghost && r) txt(c, net.peerName, k.car.x, k.car.y - 46, 15, '#9fe8ff', 'center', 800); }
  FX.draw(c);
  // đèn đường / đèn neon
  if (th.night > 0) {
    c.fillStyle = 'rgba(5,8,20,' + th.night + ')'; c.fillRect(view[0], view[1], view[2] - view[0], view[3] - view[1]);
    c.globalCompositeOperation = 'lighter';
    for (const l of tr.lamps) { if (l.x < view[0] - 200 || l.x > view[2] + 200 || l.y < view[1] - 200 || l.y > view[3] + 200) continue; const g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, 190); const lc = th.deco === 'neon' ? (Math.floor(l.x) % 2 ? '255,61,242' : '51,224,255') : '255,200,120'; g.addColorStop(0, 'rgba(' + lc + ',.38)'); g.addColorStop(1, 'rgba(' + lc + ',0)'); c.fillStyle = g; c.fillRect(l.x - 190, l.y - 190, 380, 380); }
    for (const k of cars) { const a = k.car.a, x = k.car.x + Math.cos(a) * 26, y = k.car.y + Math.sin(a) * 26; const g = c.createRadialGradient(x + Math.cos(a) * 80, y + Math.sin(a) * 80, 10, x + Math.cos(a) * 80, y + Math.sin(a) * 80, 140); g.addColorStop(0, 'rgba(255,240,200,.35)'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 240, a - 0.45, a + 0.45); c.fill(); }
    c.globalCompositeOperation = 'source-over';
    for (const l of tr.lamps) { if (l.x < view[0] || l.x > view[2] || l.y < view[1] || l.y > view[3]) continue; c.fillStyle = '#fff3d0'; c.beginPath(); c.arc(l.x, l.y, 5, 0, TAU); c.fill(); }
  }
  FX.drawText(c);
  c.restore();
}
function drawMini(c, tr, x, y, s, players) {
  const mm = tr.mm, k = s / Math.max(mm.w, mm.h);
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(8,10,26,.55)'; c.beginPath(); c.roundRect(-8, -8, mm.w * k + 16, mm.h * k + 16, 12); c.fill();
  c.save(); c.scale(k, k); c.translate(-mm.x0, -mm.y0); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 6 / k * 0.6; c.lineJoin = 'round'; c.stroke(tr.path); c.restore();
  for (const p of players) { c.fillStyle = p.col; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc((p.car.x - mm.x0) * k, (p.car.y - mm.y0) * k, 4.5, 0, TAU); c.fill(); c.stroke(); }
  c.restore();
}
function drawHud(c, p, r, vw, vh, compact) {
  const u = clamp(Math.min(vw, vh) / 420, 0.72, 1.4), sa = Hub.safe || { t: 0, l: 0, r: 0 };
  const top = 10 + (compact ? 0 : sa.t), left = 12 + (compact ? 0 : sa.l) + (r.players.length === 1 || (p.i === 0 && !ST.portrait) ? 50 : 0);
  // điểm / thời gian
  const isTime = r.ev && r.ev.type === 'time';
  pill(c, left, top, 170 * u, 54 * u);
  txt(c, isTime ? fmtT(p.laps.reduce((a, b) => a + b, 0) + (p.done ? 0 : p.lapT)) : fmt(p.score), left + 14 * u, top + 22 * u, 24 * u, '#fff', 'left', 900);
  if (r.kind === 'online') { const g = net.peer, ox = left + 178 * u; pill(c, ox, top, 140 * u, 54 * u); txt(c, fmt(g ? g.sc : 0), ox + 12 * u, top + 22 * u, 20 * u, '#9fe8ff', 'left', 900); txt(c, net.peerName + (g ? ' · ' + T('vòng ', 'lap ') + Math.min(r.laps, (g.lp | 0) + 1) : ''), ox + 12 * u, top + 42 * u, 11 * u, '#9fe8ff', 'left', 700, false); if (net.hold) txt(c, T('Đang chờ…', 'Waiting…'), vw / 2, vh * 0.42, 22 * u, '#fff', 'center', 900); if (p.done && !r.over) txt(c, T('Đã về đích – chờ ', 'Finished – waiting for ') + net.peerName + '…' + (r.waitT ? ' ' + Math.ceil(r.waitT) : ''), vw / 2, vh * 0.5, 16 * u, '#7dffb0', 'center', 800); else if (g && g.dn && !p.done) txt(c, net.peerName + T(' đã về đích!', ' finished!'), vw / 2, vh * 0.5, 15 * u, '#9fe8ff', 'center', 800); }
  txt(c, (r.laps < Infinity ? T('Vòng ', 'Lap ') + Math.min(r.laps, p.lap + 1) + '/' + r.laps : T('Vòng ', 'Lap ') + (p.lap + 1)) + (r.players.length === 2 && r.kind !== 'online' ? '  ·  P' + (p.i + 1) : ''), left + 14 * u, top + 42 * u, 12 * u, '#aeb6e6', 'left', 700, false);
  // thanh sao
  if (r.goal && !isTime) {
    const bw = 170 * u, by = top + 60 * u, g3 = r.goal[2] * 1.1, v = p.score + p.chain;
    pill(c, left, by, bw, 10 * u, 'rgba(8,10,26,.55)');
    c.fillStyle = '#ffd23f'; c.beginPath(); c.roundRect(left, by, Math.max(10 * u, bw * Math.min(1, v / g3)), 10 * u, 5 * u); c.fill();
    r.goal.forEach((g) => { const x = left + bw * g / g3; txt(c, '★', x, by + 5 * u, 14 * u, v >= g ? '#ffd23f' : 'rgba(255,255,255,.5)', 'center', 900); });
  }
  if (isTime && r.goal) txt(c, '★★★ ' + fmtT(r.goal[2]), left + 4, top + 66 * u, 12 * u, '#ffd23f', 'left', 800);
  // chuỗi drift ở giữa
  if (p.chain > 0) {
    const m = chainMult(p.chainT), cx = vw / 2, cy = top + 40 * u + (compact ? 0 : 10);
    const pulse = 1 + Math.sin(tAll * 12) * 0.03;
    c.save(); c.translate(cx, cy); c.scale(pulse, pulse);
    txt(c, fmt(p.chain), 0, 0, 30 * u, p.prox > 0.5 ? '#7dffef' : '#fff', 'center', 900);
    c.restore();
    const fr = (p.chainT % MULT_T) / MULT_T;
    c.lineWidth = 4 * u; c.strokeStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(cx, cy + 34 * u, 16 * u, 0, TAU); c.stroke();
    c.strokeStyle = '#ffd36b'; c.beginPath(); c.arc(cx, cy + 34 * u, 16 * u, -Math.PI / 2, -Math.PI / 2 + TAU * (m >= 6 ? 1 : fr)); c.stroke();
    txt(c, '×' + m, cx, cy + 34 * u, 15 * u, '#ffd36b', 'center', 900);
    if (p.grace < 1.05) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(cx - 40 * u, cy + 56 * u, 80 * u * (p.grace / 1.1), 3 * u); }
    const tags = []; if (p.prox > 0.5) tags.push(T('SÁT TƯỜNG ×1.5', 'CLOSE ×1.5')); if (p.zoneOn) tags.push(T('VÙNG DRIFT', 'DRIFT ZONE'));
    if (tags.length) txt(c, tags.join(' · '), cx, cy + 70 * u, 12 * u, '#7dffef', 'center', 800);
  } else if (r.ev && r.ev.type === 'zone' && r.t >= 0 && !p.done) txt(c, p.zoneOn ? T('DRIFT NGAY!', 'DRIFT NOW!') : T('Chỉ tính điểm trong vùng vàng', 'Only yellow zones score'), vw / 2, top + 30 * u, 13 * u, '#ffd36b', 'center', 800);
  // tốc độ
  const kmh = Math.round(p.car.spd * 0.36);
  const sx = vw - 70 * u - (compact ? 4 : sa.r), sy = vh - (Hub.isTouch && !compact ? 150 * u : 60 * u);
  if (!(Hub.isTouch && r.players.length === 2)) {
    c.lineWidth = 7 * u; c.strokeStyle = 'rgba(8,10,26,.55)'; c.beginPath(); c.arc(sx, sy, 40 * u, Math.PI * 0.75, Math.PI * 2.25); c.stroke();
    const f = Math.min(1, p.car.spd / p.stats.top); c.strokeStyle = f > 0.85 ? '#ff5a5a' : '#ffd36b'; c.beginPath(); c.arc(sx, sy, 40 * u, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * f); c.stroke();
    txt(c, kmh, sx, sy - 2 * u, 22 * u, '#fff', 'center', 900); txt(c, 'km/h', sx, sy + 17 * u, 10 * u, '#aeb6e6', 'center', 700, false);
  }
  // bản đồ
  const ms = compact ? 80 * u : 110 * u; drawMini(c, r.tr, vw - ms - 16 - (compact ? 0 : sa.r), top + 8, ms, r.players);
  // đếm ngược
  if (r.t < 0.8) { const lab = countLabel(-r.t), k = (-r.t) % 1; c.save(); c.translate(vw / 2, vh * 0.42); const sc = r.t < 0 ? 1 + k * 0.4 : 1 + (r.t) * 0.6; c.scale(sc, sc); c.globalAlpha = r.t < 0 ? 1 : Math.max(0, 1 - r.t / 0.8); txt(c, lab, 0, 0, 80 * u, r.t < 0 ? '#fff' : '#7dffb0', 'center', 900); c.restore(); c.globalAlpha = 1; }
  if (p.done && r.players.length === 2 && !r.over && r.kind !== 'online') txt(c, T('Đã về đích – chờ đối thủ…', 'Finished – waiting…') + (r.waitT ? ' ' + Math.ceil(r.waitT) : ''), vw / 2, vh * 0.5, 16 * u, '#7dffb0', 'center', 800);
}
function render() {
  const c = ST.ctx, W = ST.W, H = ST.H; ST.reset();
  const [sx, sy] = FX.offset();
  if (mode === 'race' && race) {
    const r = race;
    if (r.players.length === 1 || r.kind === 'online') { r.vw = W; r.vh = H; c.save(); c.translate(sx, sy); drawWorld(c, r.tr, r.players[0].cam, W, H, r.players, r); c.restore(); drawHud(c, r.players[0], r, W, H, false); }
    else {
      const port = ST.portrait;
      const vw = port ? W : W / 2, vh = port ? H / 2 : H; r.vw = vw; r.vh = vh;
      for (const p of r.players) {
        c.save();
        if (port) { if (p.i === 1) { c.translate(W, H / 2); c.rotate(Math.PI); } else c.translate(0, H / 2); }
        else c.translate(p.i * W / 2, 0);
        c.beginPath(); c.rect(0, 0, vw, vh); c.clip();
        drawWorld(c, r.tr, p.cam, vw, vh, r.players, r); drawHud(c, p, r, vw, vh, true);
        c.restore();
      }
      c.fillStyle = '#0b0d1e'; if (port) c.fillRect(0, H / 2 - 2, W, 4); else c.fillRect(W / 2 - 2, 0, 4, H);
    }
  } else if (demo) {
    drawWorld(c, demo.tr, demo.p.cam, W, H, [demo.p], null);
  }
  if (FX.flash) { c.fillStyle = 'rgba(255,255,255,' + FX.flash * 0.5 + ')'; c.fillRect(0, 0, W, H); }
}
// ---------- Menu ----------
function chips() {
  $('chips').innerHTML = '<span class="k-chip">' + coinSvg + fmt(P.coins) + '</span><span class="k-chip">★ ' + totStars() + '/45</span><span class="k-chip">🏁 ' + T('Kỷ lục chuỗi ', 'Best chain ') + fmt(P.freeBest) + '</span>';
}
const TABS = [['career', 'Sự nghiệp', 'Career'], ['free', 'Drift tự do', 'Free drift'], ['duo', '2 người', '2 players'], ['garage', 'Gara', 'Garage']];
function typeName(t) { return t === 'time' ? T('Đua giờ', 'Time attack') : t === 'zone' ? T('Vùng drift', 'Zone drift') : T('Điểm drift', 'Drift score'); }
function trackCards(sel, key) {
  return '<div class="k-grid">' + TR.map((t, i) => '<button class="k-card" data-tr="' + i + '" data-key="' + key + '" aria-pressed="' + (i === sel) + '"><span class="k-n">' + T('ĐƯỜNG ', 'TRACK ') + (i + 1) + '</span><b>' + esc(T(t.name, t.name_en)) + '</b><small>' + (t.S.len / 100).toFixed(1) + ' km · ' + T(['Đêm', 'Ngày', 'Hoàng hôn', 'Đêm neon', 'Sa mạc'][i], ['Night', 'Day', 'Sunset', 'Neon night', 'Desert'][i]) + '</small></button>').join('') + '</div>';
}
function menu() {
  mode = 'menu'; Hub.idle = true; show('menu'); $('back').hidden = true; touchEl.hidden = true;
  $('logo').textContent = T('VUA DRIFT', 'DRIFT KING');
  $('tag').textContent = T('Thả đuôi, giữ góc, nối chuỗi – trở thành vua đường đua!', 'Kick the tail out, hold the angle, chain it – rule the track!');
  chips();
  $('tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" aria-pressed="' + (P.tab === t[0]) + '">' + T(t[1], t[2]) + '</button>').join('');
  let h = '';
  if (P.tab === 'career') {
    const tot = totStars();
    h += '<p class="k-h">' + T('15 sự kiện · 5 đường đua', '15 events · 5 tracks') + '</p><div class="k-grid">' + EVENTS.map((e, i) => {
      const lock = tot < unlockNeed(i), tr = TR[e.t], st = P.stars[i] || 0, b = P.best[i];
      return '<button class="k-card" data-ev="' + i + '" aria-pressed="' + (i === P.sel) + '"' + (lock ? ' disabled' : '') + '><span class="k-n">#' + (i + 1) + ' · ' + esc(typeName(e.type)).toUpperCase() + '</span><b>' + esc(T(tr.name, tr.name_en)) + '</b><small>' + e.laps + T(' vòng', ' laps') + (b != null ? ' · ' + (e.type === 'time' ? fmtT(b) : fmt(b)) : '') + '</small>' + (lock ? '<span class="k-lock">🔒 ' + unlockNeed(i) + '★</span>' : starHtml(st)) + '</button>';
    }).join('') + '</div>';
    const e = EVENTS[P.sel], g = goalsForD(e, TR[e.t].S.len);
    h += '<p class="k-note" style="margin-top:12px">' + esc(typeName(e.type)) + ': ' + (e.type === 'time' ? T('về đích nhanh nhất. ★ ', 'finish fastest. ★ ') + g.map(fmtT).join(' / ') : e.type === 'zone' ? T('chỉ drift trong vùng vàng mới được điểm (×2). ★ ', 'only drifts inside yellow zones score (×2). ★ ') + g.map(fmt).join(' / ') : T('tổng điểm drift. ★ ', 'total drift points. ★ ') + g.map(fmt).join(' / ')) + '</p>';
    h += DF.html(T('mốc sao chặt hơn, xu nhiều hơn', 'tighter star targets, more coins'));
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="career">' + T('▶ ĐUA', '▶ RACE') + '</button></div>';
  } else if (P.tab === 'free') {
    h += '<p class="k-h">' + T('Chọn đường – drift không giới hạn, có vùng drift ×1.5', 'Pick a track – endless drifting, zones ×1.5') + '</p>' + trackCards(P.freeTrack, 'freeTrack');
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="free">' + T('▶ DRIFT', '▶ DRIFT') + '</button></div>';
  } else if (P.tab === 'duo') {
    h += '<p class="k-h">' + T('Hai người một máy · 3 vòng · ai nhiều điểm drift hơn thắng', 'Two players, one device · 3 laps · most drift points wins') + '</p>' + trackCards(P.duoTrack, 'duoTrack');
    const nOk = Hub.net && Hub.net.supported;
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="duo">' + T('▶ SONG ĐẤU', '▶ DUEL') + '</button>' + (nOk ? '<button class="k-go k-net" data-online="1">🌐 Online</button>' : '') + '</div>';
    if (nOk) h += '<p class="k-note">' + T('🌐 Online: mỗi người một máy, toàn màn hình, cùng chạy trên một đường (xe bạn kia là bóng mờ, không va chạm) · 3 vòng · ai nhiều điểm drift hơn thắng.', '🌐 Online: one device each, full screen, same track (your friend\'s car is a ghost, no collisions) · 3 laps · most drift points wins.') + '</p>';
  } else h += garage();
  $('panel').innerHTML = h;
  if (P.tab === 'garage') drawGarageCar();
  $('note').innerHTML = Hub.isTouch ? T('◀ ▶ lái · giữ <b>DRIFT</b> để thả đuôi · xe tự ga (tắt trong Gara)', '◀ ▶ steer · hold <b>DRIFT</b> to kick the tail · auto-gas (toggle in Garage)')
    : T('<kbd>←</kbd><kbd>→</kbd> lái · <kbd>↑</kbd> ga · <kbd>↓</kbd> phanh · <kbd>Space</kbd> phanh tay/drift · 2 người: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>+<kbd>Space</kbd> và mũi tên+<kbd>Enter</kbd> · tay cầm: RT ga, LT phanh, X drift', '<kbd>←</kbd><kbd>→</kbd> steer · <kbd>↑</kbd> gas · <kbd>↓</kbd> brake · <kbd>Space</kbd> handbrake/drift · 2P: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>+<kbd>Space</kbd> and arrows+<kbd>Enter</kbd> · gamepad: RT gas, LT brake, X drift');
  const want = P.tab === 'duo' ? P.duoTrack : P.tab === 'free' ? P.freeTrack : EVENTS[P.sel].t;
  if (!demo || demo.tr !== TR[want]) { demo = mkDemo(want); FX.clear(); }
}
let gi = 0;
function garage() {
  gi = clamp(gi, 0, CARS.length - 1);
  const c = CARS[gi], own = P.owned.includes(gi), st = carStats(gi, P.up[c.id]), up = P.up[c.id] || {};
  const bar = (lab, v) => '<div class="stat"><span>' + lab + '</span><i><b style="width:' + Math.round(clamp(v, 0.05, 1) * 100) + '%"></b></i></div>';
  let h = '<div class="gar"><div class="gar-car"><div class="gar-nav"><button data-gn="-1" aria-label="prev">‹</button><b>' + esc(T(c.name, c.name_en)) + '</b><button data-gn="1" aria-label="next">›</button></div><canvas id="garcv" width="400" height="150"></canvas>' +
    bar(T('Sức mạnh', 'Power'), st.pow / 820) + bar(T('Tốc độ', 'Top speed'), st.top / 900) + bar(T('Bám đường', 'Grip'), st.grip / 10.5) + bar(T('Góc drift', 'Drift angle'), st.slide / 1.6);
  if (own) h += '<div class="paints">' + PAINTS.map((p) => '<button data-paint="' + p + '" style="background:' + p + '" aria-label="' + p + '" aria-pressed="' + ((P.paint[c.id] || c.col) === p) + '"></button>').join('') + '</div>';
  h += '<div class="k-row" style="margin-top:10px">' + (own ? (P.car === gi ? '<button class="k-buy eq" disabled>✓ ' + T('Đang dùng', 'Selected') + '</button>' : '<button class="k-buy eq" data-use="' + gi + '">' + T('Chọn xe này', 'Use this car') + '</button>') : '<button class="k-buy" data-buy="' + gi + '"' + (P.coins < c.price ? ' disabled' : '') + '>' + coinSvg + fmt(c.price) + '</button>') + '</div></div><div class="k-shop" style="grid-template-columns:1fr">';
  if (own) UPG.forEach((u) => { const lv = up[u.id] || 0, cost = upgCost(u, lv); h += '<div class="k-item"><b>' + esc(T(u.name, u.name_en)) + '</b>' + (lv >= 5 ? '<button class="k-buy eq" disabled>MAX</button>' : '<button class="k-buy" data-up="' + u.id + '"' + (P.coins < cost ? ' disabled' : '') + '>' + coinSvg + fmt(cost) + '</button>') + '<div class="k-lvl">' + [0, 1, 2, 3, 4].map((i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div><small>' + esc(T(u.d, u.d_en)) + '</small></div>'; });
  else h += '<p class="k-note">' + T('Mua xe để nâng cấp và sơn màu riêng.', 'Buy the car to upgrade and repaint it.') + '</p>';
  if (Hub.isTouch) h += '<div class="opt"><span>' + T('Tự ga (cảm ứng)', 'Auto-gas (touch)') + '</span><button class="k-btn" data-auto="1">' + (P.autoGas ? T('BẬT', 'ON') : T('TẮT', 'OFF')) + '</button></div>';
  return h + '</div></div>';
}
function drawGarageCar() {
  const cv = $('garcv'); if (!cv) return; const x = cv.getContext('2d'), c = CARS[gi], col = P.paint[c.id] || c.col, s = carSprite(c.shape, col);
  x.clearRect(0, 0, 400, 150); x.save(); x.translate(200, 78); x.rotate(-0.25 + Math.sin(tAll) * 0.05);
  x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(6, 10, 120, 40, 0, 0, TAU); x.fill();
  x.scale(4, 4); x.fillStyle = '#121218'; for (const [wx, wy] of [[-14, -14], [-14, 10], [12, -14], [12, 10]]) x.fillRect(wx - 1, wy, 10, 5);
  x.drawImage(s, -29, -17, s.w, s.h); x.restore();
}
DF.bind($('panel'), () => menu());
$('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; sfx.click(); P.tab = b.dataset.tab; P.save(); menu(); };
$('panel').onclick = (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; sfx.click();
  const d = t.dataset;
  if (d.ev != null) { P.sel = +d.ev; P.save(); menu(); }
  else if (d.tr != null) { P[d.key] = +d.tr; P.save(); menu(); }
  else if (d.online) net.open();
  else if (d.go) startRace(d.go, P.sel);
  else if (d.gn) { gi = (gi + +d.gn + CARS.length) % CARS.length; menu(); }
  else if (d.paint) { P.paint[CARS[gi].id] = d.paint; P.save(); menu(); }
  else if (d.use != null) { P.car = +d.use; P.save(); menu(); }
  else if (d.buy != null) { const c = CARS[+d.buy]; if (P.coins >= c.price) { P.coins -= c.price; P.owned.push(+d.buy); P.car = +d.buy; P.save(); sfx.coin(); ach('car'); if (c.id === 'rong') ach('rong'); menu(); } }
  else if (d.up) { const c = CARS[gi], u = UPG.find((q) => q.id === d.up), up = (P.up[c.id] = P.up[c.id] || {}), lv = up[u.id] || 0, cost = upgCost(u, lv); if (P.coins >= cost && lv < 5) { P.coins -= cost; up[u.id] = lv + 1; P.save(); sfx.coin(); menu(); } }
  else if (d.auto) { P.autoGas = !P.autoGas; P.save(); menu(); }
};
function toMenu() { if (net.active) net.leave(true); stopSounds(); race = null; closeResult(); FX.clear(); menu(); }
$('back').onclick = () => { sfx.click(); if (race && !race.over) { race.over = true; stopSounds(); } toMenu(); };
Hub.onBack(() => { if (mode === 'race') { if (race && !race.over) { race.over = true; stopSounds(); } toMenu(); return true; } return false; });
Hub.on('restart', () => { if (net.again()) return; if (race && race.kind === 'online') { toMenu(); return; } if (mode === 'race' && race) { const r = race; r.over = true; stopSounds(); startRace(r.kind, r.idx); } });
addEventListener('keydown', (e) => { if (mode === 'menu' && (e.code === 'Enter') && !e.target.closest('button')) { const g = document.querySelector('[data-go]'); if (g) g.click(); } });
// vòng lặp
run(update, () => { render(); if (mode === 'menu' && P.tab === 'garage') drawGarageCar(); });
menu();
// móc kiểm thử
// ---------- 🌐 Song đấu online: mỗi người một máy, toàn màn hình, tự lái xe mình (không trễ); ~20 lần/giây gửi vị trí, góc, điểm,
// vòng để máy kia vẽ xe đối thủ dạng bóng mờ (nội suy mượt, không va chạm). Ai về đích trước thì người kia còn 30 giây; chủ phòng so điểm.
const net = new Net2P({
  title: T('Vua Drift · Song đấu online', 'Drift King · Online duel'), hz: 20, pill: 'bottom',
  opt: () => ({ tr: P.duoTrack }),
  start(info) { startRace('online', clamp((info.opt && info.opt.tr) | 0, 0, TR.length - 1)); },
  msg(m) { const r = race; if (m.k === 'fin' && net.host && r && r.kind === 'online') { r.peerFin = m.st || {}; if (!r.waitT) r.waitT = 30; tryOver(); } },
  over(res) {
    const r = race; if (!r || r.kind !== 'online' || r.over) return; r.over = true; r.done = true; stopSounds(); touchEl.hidden = true; TK.clear();
    const me = res.s[net.me] || {}, ot = res.s[1 - net.me] || {}, w = me.sc === ot.sc ? -1 : me.sc > ot.sc ? 1 : 0;
    ach('duo'); if (w > 0) sfx.win();
    Hub.gameOver({ won: w !== 0, title: w < 0 ? T('Hòa!', 'Draw!') : w ? T('Bạn thắng!', 'You win!') : net.peerName + T(' thắng!', ' wins!'), lines: [[T('Điểm', 'Score'), 'sc'], [T('Chuỗi', 'Chain'), 'bc']].flatMap(([l, f]) => [[net.myName, me], [net.peerName, ot]].map(([n, o]) => l + ' · ' + n.slice(0, 12) + ': ' + fmt(o[f] | 0))), againLabel: net.againLabel, delay: 900 });
  },
  end(why, wasPlay) {
    const r = race;
    if (why === 'me') { if (r && r.kind === 'online') toMenu(); return; }
    if (wasPlay && r && r.kind === 'online' && !r.over) { r.over = true; stopSounds(); touchEl.hidden = true; TK.clear(); Hub.gameOver({ won: true, title: T('Đối thủ bỏ cuộc – bạn thắng!', 'Your rival quit – you win!'), lines: [T('Điểm drift', 'Drift score') + ': ' + fmt(Math.round(r.players[0].score))], againLabel: T('Về menu', 'Menu'), delay: 300 }); }
  }
});
function tryOver() { const r = race; if (r && r.fin && r.peerFin && !r.over) net.over({ s: net.me ? [r.peerFin, r.fin] : [r.fin, r.peerFin] }); }
// hết 30 giây chờ: người chưa về đích tính điểm đang có
function timeUp(r) {
  const p = r.players[0]; if (!r.fin) { bank(p); p.done = true; r.fin = { sc: Math.round(p.score), bc: Math.round(p.bestChain), h: p.hits }; }
  if (!r.peerFin) { const g = net.peer || {}; r.peerFin = { sc: (g.sc | 0) + (g.ch | 0), bc: g.bc | 0, h: g.h | 0 }; }
  tryOver();
}
const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;
function pushCar(r, force) { const p = r.players[0], c = p.car; net.push({ x: r1(c.x), y: r1(c.y), a: r3(c.a), st: r3(c.steer), b: p.inp.brk > 0.2 ? 1 : 0, hb: p.inp.hb ? 1 : 0, sc: Math.round(p.score), ch: Math.round(p.chain), bc: Math.round(p.bestChain), h: p.hits, lp: p.lap, dn: p.done ? 1 : 0, ci: p.ci, cl: p.col }, force); }
// xe đối thủ: nội suy giữa hai bản nhận được
function ghostCar(g) {
  const v = net.sample(); if (!v) { g.alpha = 0; return; }
  const { a, b, k } = v, far = Math.hypot(a.x - b.x, a.y - b.y) > 200, c = g.car;
  c.x = far ? b.x : nl(a.x, b.x, k); c.y = far ? b.y : nl(a.y, b.y, k); c.a = far ? b.a : lerpAng(a.a, b.a, k); c.steer = b.st;
  g.inp = { brk: b.b ? 1 : 0, hb: !!b.hb }; g.shape = (CARS[b.ci | 0] || CARS[0]).shape; g.alpha = 0.7;
  const mine = race && race.players[0].col; g.col = typeof b.cl === 'string' && /^#[0-9a-f]{3,8}$/i.test(b.cl) && b.cl !== mine ? b.cl : '#4fc3ff';
}

window.__t = { net, get mode() { return mode; }, get race() { return race; }, P, startRace, endRace, menu, TR, bank: (i = 0) => race && bank(race.players[i]), finish: () => { if (!race) return; for (const p of race.players) { p.lap = race.laps - 1; p.laps = new Array(race.laps - 1).fill(20); } race.players.forEach((p) => p.ghost || finishPlayer(p, race)); } };
