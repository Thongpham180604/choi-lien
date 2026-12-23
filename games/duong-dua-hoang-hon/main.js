// Đường Đua Hoàng Hôn – đua xe góc nhìn sau xe (giả 3D): Giải đua 15 chặng, Hành trình vượt trạm, 2 người chia đôi màn hình.
import { Hub, T, $, clamp, tbSize, TB_EDGE, TB_EDGE_R, TB_BOT, lerp, rand, TAU, fmt, fmtT, seeded, makeStage, sprite, key, pad, touchKeys, sfx, fx as makeFx, txt, pill, shade, store, difficulty, ach, esc, show, stars as starHtml, coinSvg, result, closeResult, countLabel, run } from './kit.js';
import { net2p } from './net2p.js';
import { SEG, ROAD, RUMBLE, LANES, BASE_MAX, M_PER_U, THEMES, TRACK_COUNT, buildTrack, buildJourney, ranking, CUP, CLS, starsForPos, UPG, upgCost, stats } from './logic.js';

// [w25] 🌐 Online: mỗi người một máy, cùng đường đua (của chủ phòng), 3 vòng, 4 tay đua máy, xe như nhau (không nâng cấp).
// Mỗi máy tự lái xe mình (phản hồi tức thì); chủ phòng chạy tay đua máy và gửi vị trí ~15 lần/giây; máy khách nội suy/ngoại suy.
// Ai về đích trước thắng (chủ phòng chốt).
const NET = net2p({
  title: () => T('Đường Đua Hoàng Hôn · Online', 'Sunset Highway · Online'), chip: 'bl', rate: 15,
  onEnter() { P.tab = 'duo'; if (mode !== 'race') menu(); },
  onStart(g) { startRace('net', 0, g); },
  onResult(r) { netResult(r); },
  onExit() { if (race && race.kind === 'net') toMenu(); },
  cfg: () => ({ t: P.duoT }),
  decide: (a, b) => (!b ? 0 : !a ? 1 : a.t === b.t ? -1 : a.t < b.t ? 0 : 1),
  early: () => true
});
const ST = makeStage($('cv'));
const FX = makeFx();
const DEPTH = 1 / Math.tan((100 / 2) * Math.PI / 180), CAM_H = 1000, PZ = CAM_H * DEPTH;
const PAINT = ['#ff4d5a', '#ffb020', '#3fc2ff', '#7bed6b', '#c06bff', '#f4f4f4', '#22252e', '#ff7ac8'];
const RIVALS = [['Gió', 'Wind', '#3fa9ff'], ['Lửa', 'Blaze', '#ff8a1f'], ['Bạc', 'Silver', '#c9d3e6'], ['Ngọc', 'Jade', '#2fd07a'], ['Tím', 'Violet', '#b06bff'], ['Đêm', 'Night', '#3a3f55']];
const P = store('prog', { coins: 0, stars: {}, bestPos: {}, up: {}, paint: '#ff4d5a', tab: 'cup', sel: 0, duoT: 0, jBest: 0, autoGas: true, nitros: 0 });

// ---------- Ảnh vẽ sẵn ----------
function carRear(col, w = 240, h = 120) {
  return sprite(w, h, (c) => {
    const d = shade(col, -0.35), l = shade(col, 0.3);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(w / 2, h - 8, w * 0.48, 9, 0, 0, TAU); c.fill();
    c.fillStyle = '#15151b'; c.beginPath(); c.roundRect(w * 0.06, h * 0.62, w * 0.17, h * 0.36, 8); c.roundRect(w * 0.77, h * 0.62, w * 0.17, h * 0.36, 8); c.fill();
    const g = c.createLinearGradient(0, h * 0.15, 0, h * 0.9); g.addColorStop(0, l); g.addColorStop(0.45, col); g.addColorStop(1, d);
    c.fillStyle = g; c.beginPath(); c.moveTo(w * 0.04, h * 0.85); c.lineTo(w * 0.05, h * 0.5); c.quadraticCurveTo(w * 0.12, h * 0.38, w * 0.24, h * 0.36); c.lineTo(w * 0.32, h * 0.1); c.quadraticCurveTo(w * 0.5, h * 0.04, w * 0.68, h * 0.1); c.lineTo(w * 0.76, h * 0.36); c.quadraticCurveTo(w * 0.88, h * 0.38, w * 0.95, h * 0.5); c.lineTo(w * 0.96, h * 0.85); c.closePath(); c.fill();
    c.fillStyle = '#1b2333'; c.beginPath(); c.moveTo(w * 0.29, h * 0.34); c.lineTo(w * 0.35, h * 0.14); c.quadraticCurveTo(w * 0.5, h * 0.1, w * 0.65, h * 0.14); c.lineTo(w * 0.71, h * 0.34); c.closePath(); c.fill();
    c.fillStyle = 'rgba(150,200,255,.25)'; c.beginPath(); c.moveTo(w * 0.36, h * 0.3); c.lineTo(w * 0.4, h * 0.16); c.lineTo(w * 0.48, h * 0.15); c.lineTo(w * 0.42, h * 0.3); c.fill();
    c.fillStyle = d; c.fillRect(w * 0.06, h * 0.5, w * 0.88, h * 0.05);
    c.fillStyle = '#e0283a'; c.beginPath(); c.roundRect(w * 0.08, h * 0.45, w * 0.2, h * 0.1, 4); c.roundRect(w * 0.72, h * 0.45, w * 0.2, h * 0.1, 4); c.fill();
    c.fillStyle = '#ff9aa0'; c.fillRect(w * 0.1, h * 0.47, w * 0.06, h * 0.03); c.fillRect(w * 0.84, h * 0.47, w * 0.06, h * 0.03);
    c.fillStyle = '#20222a'; c.beginPath(); c.roundRect(w * 0.36, h * 0.6, w * 0.28, h * 0.12, 3); c.fill();
    c.fillStyle = '#f4f4f4'; c.fillRect(w * 0.39, h * 0.62, w * 0.22, h * 0.08);
    c.fillStyle = '#2a2a33'; c.fillRect(w * 0.05, h * 0.74, w * 0.9, h * 0.1);
    c.fillStyle = '#888'; c.beginPath(); c.arc(w * 0.26, h * 0.8, 4, 0, TAU); c.arc(w * 0.74, h * 0.8, 4, 0, TAU); c.fill();
  });
}
const carSpr = {};
const carOf = (col) => carSpr[col] || (carSpr[col] = carRear(col));
const DECO = {};
function mkDeco() {
  DECO.palm = sprite(160, 300, (c) => { c.strokeStyle = '#7a4a2a'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.moveTo(70, 300); c.quadraticCurveTo(60, 160, 90, 60); c.stroke(); c.strokeStyle = '#9a6a3a'; c.lineWidth = 4; for (let y = 280; y > 70; y -= 18) { c.beginPath(); c.moveTo(62 + (300 - y) * 0.05, y); c.lineTo(78 + (300 - y) * 0.06, y); c.stroke(); } c.fillStyle = '#1f7a4a'; for (let i = 0; i < 7; i++) { const a = -Math.PI + i * 0.52; c.save(); c.translate(90, 60); c.rotate(a); c.beginPath(); c.ellipse(40, 8, 46, 12, 0.3, 0, TAU); c.fill(); c.restore(); } c.fillStyle = '#2a9a5a'; for (let i = 0; i < 5; i++) { const a = -Math.PI + 0.3 + i * 0.6; c.save(); c.translate(90, 56); c.rotate(a); c.beginPath(); c.ellipse(32, 4, 34, 8, 0.2, 0, TAU); c.fill(); c.restore(); } c.fillStyle = '#5a3a1a'; c.beginPath(); c.arc(86, 66, 8, 0, TAU); c.arc(98, 68, 7, 0, TAU); c.fill(); });
  const pine = (snow) => sprite(140, 260, (c) => { c.fillStyle = '#5a3a22'; c.fillRect(62, 200, 16, 60); for (let i = 0; i < 4; i++) { const y = 30 + i * 48, w = 34 + i * 18; c.fillStyle = i % 2 ? '#1f5a3a' : '#2a6e44'; c.beginPath(); c.moveTo(70, y - 30); c.lineTo(70 + w, y + 50); c.lineTo(70 - w, y + 50); c.fill(); if (snow) { c.fillStyle = '#f4f8ff'; c.beginPath(); c.moveTo(70, y - 30); c.lineTo(70 + w * 0.5, y + 10); c.lineTo(70, y + 2); c.lineTo(70 - w * 0.5, y + 10); c.fill(); } } });
  DECO.pine = pine(false); DECO.spine = pine(true);
  DECO.cactus = sprite(120, 200, (c) => { c.fillStyle = '#2f8a4a'; c.beginPath(); c.roundRect(46, 20, 28, 180, 14); c.roundRect(10, 70, 22, 70, 11); c.roundRect(14, 120, 40, 20, 10); c.roundRect(88, 50, 22, 70, 11); c.roundRect(66, 100, 40, 20, 10); c.fill(); c.fillStyle = '#4aaa62'; c.fillRect(54, 26, 5, 170); c.fillRect(16, 76, 4, 60); c.fillRect(94, 56, 4, 60); });
  DECO.rock = sprite(220, 140, (c) => { c.fillStyle = '#9a4a2a'; c.beginPath(); c.moveTo(0, 140); c.lineTo(20, 60); c.lineTo(70, 20); c.lineTo(140, 10); c.lineTo(190, 50); c.lineTo(220, 140); c.fill(); c.fillStyle = '#c0663a'; c.beginPath(); c.moveTo(30, 70); c.lineTo(70, 30); c.lineTo(130, 22); c.lineTo(100, 70); c.fill(); });
  DECO.bill = sprite(300, 220, (c) => { c.fillStyle = '#444'; c.fillRect(60, 120, 14, 100); c.fillRect(226, 120, 14, 100); c.fillStyle = '#20202a'; c.fillRect(0, 0, 300, 130); const g = c.createLinearGradient(0, 0, 300, 130); g.addColorStop(0, '#ff5a7a'); g.addColorStop(1, '#ffb04a'); c.fillStyle = g; c.fillRect(8, 8, 284, 114); c.fillStyle = '#fff'; c.font = '900 italic 52px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TỐC ĐỘ', 150, 56); c.font = '800 22px system-ui,sans-serif'; c.fillText('★ ★ ★ ★ ★', 150, 100); });
  DECO.umb = sprite(160, 170, (c) => { c.fillStyle = '#ddd'; c.fillRect(76, 50, 6, 120); const cols = ['#ff5a5a', '#fff']; for (let i = 0; i < 6; i++) { c.fillStyle = cols[i % 2]; c.beginPath(); c.moveTo(80, 20); c.arc(80, 70, 78, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6); c.fill(); } });
  DECO.snowman = sprite(120, 170, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(60, 125, 42, 0, TAU); c.arc(60, 62, 30, 0, TAU); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(50, 56, 4, 0, TAU); c.arc(70, 56, 4, 0, TAU); c.fill(); c.fillStyle = '#ff8a1f'; c.beginPath(); c.moveTo(60, 64); c.lineTo(86, 70); c.lineTo(60, 72); c.fill(); c.fillStyle = '#d0283a'; c.fillRect(34, 84, 52, 10); c.fillStyle = '#222'; c.fillRect(38, 20, 44, 14); c.fillRect(46, 0, 28, 24); });
  DECO.bldg = sprite(260, 420, (c) => { c.fillStyle = '#17142a'; c.fillRect(0, 0, 260, 420); for (let y = 20; y < 400; y += 30) for (let x = 16; x < 250; x += 34) { c.fillStyle = Math.random() < 0.55 ? (Math.random() < 0.3 ? '#ffd6f4' : '#ffe9a8') : '#2a2440'; c.fillRect(x, y, 20, 16); } c.fillStyle = '#ff3df2'; c.fillRect(0, 0, 260, 6); });
  DECO.lamp = sprite(80, 300, (c) => { c.fillStyle = '#3a3a48'; c.fillRect(36, 40, 8, 260); c.fillRect(36, 36, 40, 6); c.fillStyle = '#fff6d0'; c.shadowColor = '#ffe9a8'; c.shadowBlur = 20; c.beginPath(); c.ellipse(70, 46, 10, 5, 0, 0, TAU); c.fill(); });
  DECO.neon = sprite(260, 200, (c) => { c.fillStyle = '#444'; c.fillRect(120, 110, 16, 90); c.fillStyle = '#120f22'; c.fillRect(0, 0, 260, 120); c.shadowBlur = 16; c.shadowColor = '#33e0ff'; c.strokeStyle = '#33e0ff'; c.lineWidth = 5; c.strokeRect(10, 10, 240, 100); c.shadowColor = '#ff3df2'; c.fillStyle = '#ff3df2'; c.font = '900 italic 50px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ĐÊM', 130, 62); });
  DECO.gate = sprite(600, 260, (c) => { c.fillStyle = '#333'; c.fillRect(0, 40, 24, 220); c.fillRect(576, 40, 24, 220); c.fillStyle = '#111'; c.fillRect(0, 20, 600, 60); for (let i = 0; i < 30; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#111'; c.fillRect(i * 20, 20 + j * 20, 20, 20); } });
  DECO.cp = sprite(600, 260, (c) => { c.fillStyle = '#ffb020'; c.fillRect(0, 40, 24, 220); c.fillRect(576, 40, 24, 220); c.fillStyle = '#2a7de0'; c.fillRect(0, 10, 600, 70); c.fillStyle = '#fff'; c.font = '900 italic 46px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CHECKPOINT', 300, 47); });
}
mkDeco();
const WORLD_W = { palm: 900, pine: 800, spine: 800, cactus: 520, rock: 1100, bill: 1500, umb: 700, snowman: 500, bldg: 1800, lamp: 380, neon: 1300, gate: ROAD * 2.3, cp: ROAD * 2.3 };
function decorate(segs, seed) {
  const r = seeded(seed);
  for (const s of segs) {
    const th = THEMES[s.th];
    if (s.i % 4 === 0 && r() < 0.8) { const k = th.deco[Math.floor(r() * th.deco.length)], side = r() < 0.5 ? -1 : 1; s.spr.push({ k, x: side * (1.35 + r() * (k === 'bldg' ? 1.6 : 1.2)) }); }
    if (s.i % 9 === 0 && r() < 0.6) { const k = th.deco[0]; s.spr.push({ k, x: (r() < 0.5 ? -1 : 1) * (2.6 + r() * 2.5) }); }
    if (th.id === 'city' && s.i % 8 === 0) s.spr.push({ k: 'lamp', x: s.i % 16 ? -1.18 : 1.18 });
  }
  segs[2].spr = [{ k: 'gate', x: 0, gate: 1 }];
}
// ---------- Trạng thái ----------
let mode = 'menu', race = null, demo = null, tAll = 0;
const touchEl = $('touch');
const TK = touchKeys(touchEl);
function mkWorld(kind, t) {
  if (kind === 'journey') { const j = buildJourney(1234 + (P.jRuns || 0)); decorate(j.segs, 99); j.cps.forEach((i) => { if (j.segs[i]) j.segs[i].spr = [{ k: 'cp', x: 0, gate: 1 }]; }); return { segs: j.segs, cps: j.cps, len: j.segs.length * SEG }; }
  const segs = buildTrack(t); decorate(segs, t * 31 + 5); return { segs, len: segs.length * SEG };
}
// w21: độ khó – tay đua máy nhanh hơn & ít "nhường" hơn ở Khó/Ác mộng; Hành trình ít giờ hơn
const DF = difficulty();
function newRacer(name, col, dist, x, isP, skill) { return { name, col, dist, x, speed: 0, isP, skill, lap: 0, nos: 0.5, nosOn: false, done: false, doneT: 0, pos: 0, laneT: x, steer: 0, crash: 0, bounce: 0, finT: 0 }; }
function startDemo() {
  const w = mkWorld('cup', Math.floor(Math.random() * TRACK_COUNT));
  const pl = newRacer('demo', P.paint, 0, 0, false, 1);
  demo = { w, me: pl, cars: [pl, ...RIVALS.slice(0, 4).map((r, i) => newRacer(r[0], r[2], 1500 + i * 2600, [-0.6, 0.6, 0, -0.3][i], false, 0.85))], t: 0, sky: 0 };
}
startDemo();
function startRace(kind, idx, g) {
  closeResult();
  const on = kind === 'net', cup = kind === 'cup' ? CUP[idx] : null, t = cup ? cup.t : kind === 'duo' ? P.duoT : on ? clamp((g.cfg && g.cfg.t) | 0, 0, THEMES.length - 1) : 0;
  const w = mkWorld(kind, t);
  const st = stats(on ? {} : P.up), np = kind === 'duo' ? 2 : 1;
  const me = [];
  for (let i = 0; i < np; i++) { const r = newRacer(i ? T('Người 2', 'Player 2') : np === 2 ? T('Người 1', 'Player 1') : T('Bạn', 'You'), i ? (P.paint === '#3fc2ff' ? '#ff4d5a' : '#3fc2ff') : P.paint, 0, np === 2 ? (i ? 0.5 : -0.5) : on ? (NET.me ? 0.5 : -0.5) : 0.33, true, 1); r.i = i; r.st = st; r.sky = 0; me.push(r); }
  const cars = [...me];
  let peer = null;
  if (on) { peer = newRacer(NET.foeName, P.paint === '#ff7ac8' ? '#7bed6b' : '#ff7ac8', 0, NET.me ? -0.5 : 0.5, false, 1); peer.net = true; cars.push(peer); }
  if (kind !== 'journey') {
    const skill = (cup ? CLS[cup.cls].skill + cup.t * 0.012 : 0.86) * (1 + (DF.d.ai - 1) * 0.6);
    const n = kind === 'duo' || on ? 4 : 5;
    for (let k = 0; k < n; k++) { const R = RIVALS[k]; cars.push(newRacer(T(R[0], R[1]), R[2], (k + 1) * SEG * 4, k % 2 ? 0.5 : -0.5, false, skill - k * 0.012)); }
  }
  const traffic = [];
  if (kind === 'journey') for (let i = 0; i < 40; i++) traffic.push(mkTraffic(4000 + i * 9000 + rand(0, 4000)));
  race = { kind, idx, cup, t, w, me, cars, traffic, time: -3.2, laps: kind === 'journey' ? 1 : 3, left: kind === 'journey' ? Math.round(40 * DF.d.time) : 0, di: DF.i, cpNext: 0, over: false, near: 0, overtakes: 0, worst: 1, nosUsed: 0, peer, online: on, last: null };
  mode = 'race'; Hub.idle = false; show(null);
  $('back').hidden = np === 2 && ST.portrait && Hub.isTouch;
  buildTouch(np);
  for (const m of me) { m.eng = sfx.loop('sawtooth', 900); m.wind = sfx.loop('sine', 800, true); }
  Hub.started();
}
function mkTraffic(d) { const lanes = [-0.66, 0, 0.66]; return { dist: d, x: lanes[Math.floor(Math.random() * 3)], speed: BASE_MAX * rand(0.32, 0.55), col: ['#8a95a8', '#d9d2c0', '#6a8a6a', '#b0604a', '#4a6ab0', '#e0c050'][Math.floor(Math.random() * 6)], traffic: true, passed: false }; }
function stopSounds() { if (race) for (const m of race.me) { m.eng && m.eng.stop(); m.wind && m.wind.stop(); } }
// ---------- Nút chạm ----------
const IC = { l: '<svg viewBox="0 0 24 24"><path d="M15 4 6 12l9 8z"/></svg>', r: '<svg viewBox="0 0 24 24"><path d="M9 4l9 8-9 8z"/></svg>' };
function buildTouch(np) {
  if (!Hub.isTouch) { touchEl.hidden = true; return; }
  touchEl.hidden = false;
  const s = tbSize(ST.W, ST.H, np === 2), sb = np === 2 ? 'calc(14px + var(--hub-sa-b,0px))' : TB_BOT;
  const b = (k, lab, css, cl = '') => '<div class="k-tb ' + cl + '" data-k="' + k + '" style="--s:' + s + 'px;' + css + '">' + lab + '</div>';
  let h = '';
  if (np === 1) {
    // [w27] như game đua trên điện thoại: ◀ ▶ to bên trái; GA to nhất ở góc phải, PHANH bên trái GA, NITRO chéo phía trên
    h += b('l', IC.l, 'left:' + TB_EDGE + ';bottom:' + sb) + b('r', IC.r, 'left:calc(' + TB_EDGE + ' + ' + (s + 12) + 'px);bottom:' + sb);
    const sg = Math.round(s * 1.15), sn = Math.round(s * 0.86), fs = (k) => ';font-size:' + Math.round(s * k) + 'px';
    // màn hẹp (điện thoại dọc): không đủ chỗ cho 4 nút một hàng → PHANH lên trên nút chính, NITRO cao hơn nữa
    const narrow = ST.W < 3 * s + sg + 36 + 60, brkPos = narrow ? 'right:calc(' + TB_EDGE_R + ' + ' + Math.round((sg - s) / 2) + 'px);bottom:calc(' + sb + ' + ' + (sg + 14) + 'px)' : 'right:calc(' + TB_EDGE_R + ' + ' + (sg + 12) + 'px);bottom:' + sb;
    if (!P.autoGas) {
      h += b('gas', T('GA', 'GAS'), 'right:' + TB_EDGE_R + ';bottom:' + sb + ';--s:' + sg + 'px;background:rgba(80,220,140,.36)' + fs(0.24));
      h += b('brk', T('PHANH', 'BRAKE'), brkPos + fs(0.17));
      h += b('nos', 'NITRO', 'right:calc(' + TB_EDGE_R + ' + ' + (narrow ? Math.round((sg - sn) / 2) : Math.round(sg * 0.55)) + 'px);bottom:calc(' + sb + ' + ' + (narrow ? sg + s + 28 : sg + 12) + 'px);--s:' + sn + 'px;background:rgba(60,170,255,.38)' + fs(0.16));
    } else {
      h += b('nos', 'NITRO', 'right:' + TB_EDGE_R + ';bottom:' + sb + ';--s:' + sg + 'px;background:rgba(60,170,255,.38)' + fs(0.19));
      h += b('brk', T('PHANH', 'BRAKE'), brkPos + fs(0.17));
    }
  } else if (ST.portrait) {
    const s2 = s, tp = 'calc(14px + var(--hub-sa-t,0px))';
    h += b('l', IC.l, 'left:14px;bottom:' + sb + ';--s:' + s2 + 'px') + b('r', IC.r, 'left:' + (s2 + 24) + 'px;bottom:' + sb + ';--s:' + s2 + 'px') + b('nos', 'NOS', 'right:14px;bottom:' + sb + ';--s:' + s2 + 'px;background:rgba(60,170,255,.35)');
    h += b('l2', IC.l, 'right:14px;top:' + tp + ';--s:' + s2 + 'px;transform:rotate(180deg)', 'p2') + b('r2', IC.r, 'right:' + (s2 + 24) + 'px;top:' + tp + ';--s:' + s2 + 'px;transform:rotate(180deg)', 'p2') + b('nos2', 'NOS', 'left:14px;top:' + tp + ';--s:' + s2 + 'px;transform:rotate(180deg);background:rgba(60,170,255,.35)', 'p2');
  } else {
    const s2 = s;
    h += b('l', IC.l, 'left:calc(12px + var(--hub-sa-l,0px));bottom:' + sb + ';--s:' + s2 + 'px') + b('r', IC.r, 'left:calc(' + (s2 + 22) + 'px + var(--hub-sa-l,0px));bottom:' + sb + ';--s:' + s2 + 'px') + b('nos', 'NOS', 'left:calc(' + (s2 * 0.5 + 17) + 'px + var(--hub-sa-l,0px));bottom:calc(' + (s2 + 26) + 'px + var(--hub-sa-b,0px));--s:' + s2 + 'px;background:rgba(60,170,255,.35)');
    h += b('l2', IC.l, 'right:calc(' + (s2 + 22) + 'px + var(--hub-sa-r,0px));bottom:' + sb + ';--s:' + s2 + 'px', 'p2') + b('r2', IC.r, 'right:calc(12px + var(--hub-sa-r,0px));bottom:' + sb + ';--s:' + s2 + 'px', 'p2') + b('nos2', 'NOS', 'right:calc(' + (s2 * 0.5 + 17) + 'px + var(--hub-sa-r,0px));bottom:calc(' + (s2 + 26) + 'px + var(--hub-sa-b,0px));--s:' + s2 + 'px;background:rgba(60,170,255,.35)', 'p2');
  }
  touchEl.innerHTML = h;
}
function readInput(m, np) {
  const i = m.i, gp = pad(i);
  const kb = np === 1 ? { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'], g: ['ArrowUp', 'KeyW'], b: ['ArrowDown', 'KeyS'], n: ['Space', 'ShiftLeft', 'ShiftRight', 'KeyN'] }
    : i === 0 ? { l: ['KeyA'], r: ['KeyD'], g: ['KeyW'], b: ['KeyS'], n: ['Space', 'ShiftLeft'] } : { l: ['ArrowLeft'], r: ['ArrowRight'], g: ['ArrowUp'], b: ['ArrowDown'], n: ['Enter', 'ShiftRight', 'Slash', 'Numpad0'] };
  let st = 0, gas = 0, brk = 0, nos = false;
  if (key(...kb.l)) st -= 1; if (key(...kb.r)) st += 1; if (key(...kb.g)) gas = 1; if (key(...kb.b)) brk = 1; if (key(...kb.n)) nos = true;
  const s2 = np === 2 && i === 1 ? '2' : '';
  if (TK['l' + s2]) st -= 1; if (TK['r' + s2]) st += 1; if (TK['nos' + s2]) nos = true; if (TK['brk' + s2]) brk = 1; if (TK['gas' + s2]) gas = 1;
  if (Hub.isTouch && (P.autoGas || np === 2) && !brk) gas = 1;
  if (gp) { if (Math.abs(gp.x) > 0.05) st = gp.x; gas = Math.max(gas, gp.rt, gp.a ? 1 : 0); brk = Math.max(brk, gp.lt, gp.b ? 1 : 0); if (gp.x2 || gp.rb) nos = true; }
  return { st: clamp(st, -1, 1), gas, brk, nos };
}
// ---------- Cập nhật ----------
const segAt = (w, d) => w.segs[Math.floor(((d % w.len) + w.len) % w.len / SEG)];
function updateMe(m, dt, r) {
  const w = r.w, st = m.st;
  const inp = r.time < 0 || m.done ? { st: 0, gas: 0, brk: m.done ? 0.4 : 0, nos: false } : window.__t && window.__t.auto ? autoIn(m, w) : readInput(m, r.me.length);
  if (r.kind === 'journey' && r.left <= 0) { inp.gas = 0; inp.brk = 0.5; inp.nos = false; }
  m.inp = inp;
  const seg = segAt(w, m.dist), sp = m.speed / st.max;
  // nitro
  m.nosOn = inp.nos && m.nos > 0.02 && m.speed > st.max * 0.3;
  if (m.nosOn) { m.nos = Math.max(0, m.nos - st.drain * dt); if (!m.nosWas) { r.nosUsed++; P.nitros = (P.nitros || 0) + 1; sfx.noise(0.6, 0.25, 500, 0.8, 0, 'lowpass', 1800); } }
  m.nosWas = m.nosOn;
  const max = st.max * (m.nosOn ? st.nos : 1);
  m.steer = lerp(m.steer, inp.st, Math.min(1, dt * 10));
  m.x += m.steer * dt * 2.2 * Math.min(1, sp * 1.4 + 0.2) * (m.speed > 50 ? 1 : 0);
  m.x -= dt * 2 * sp * sp * seg.curve * st.cf;
  if (inp.gas) m.speed += st.acc * inp.gas * (m.nosOn ? 1.8 : 1) * dt * (1 - 0.5 * sp);
  else m.speed -= st.max / 5 * dt;
  if (inp.brk) m.speed -= st.max * 0.9 * inp.brk * dt;
  const off = Math.abs(m.x) > 1;
  if (off && m.speed > st.max / 3.5) m.speed -= st.max * 0.6 * dt;
  if (m.speed > max) m.speed = lerp(m.speed, max, dt * 3);
  m.speed = clamp(m.speed, 0, st.max * st.nos);
  m.x = clamp(m.x, -2.6, 2.6);
  // va cây/biển ven đường
  if (off) for (const s of seg.spr) { if (s.gate) continue; const sw = WORLD_W[s.k] / ROAD / 2 * 0.6; if (Math.abs(m.x - s.x) < sw + 0.18 && m.speed > st.max * 0.15) { m.speed = st.max * 0.1; m.x = clamp(m.x, -1.3, 1.3) * 0.9; crash(m, r); break; } }
  // va xe khác
  for (const o of r.cars.concat(r.traffic)) {
    if (o === m) continue;
    const dz = ((o.dist - m.dist) % w.len + w.len) % w.len;
    if (dz < SEG * 1.2 && Math.abs(o.x - m.x) < 0.42 && m.speed > o.speed) {
      m.speed = o.speed * 0.75; m.dist += dz - SEG * 1.25; crash(m, r, true);
      if (o.isP) o.speed = Math.min(o.speed * 1.08, o.st.max);
    }
    // gần sát (né trong gang tấc) → thêm nitro
    if (o.traffic && !o.passed && o.dist < m.dist) { o.passed = true; if (Math.abs(o.x - m.x) < 0.75 && m.speed > st.max * 0.6) { m.nos = Math.min(1, m.nos + 0.15); r.near++; FX.text(ST.W / 2, ST.H * 0.55, T('SÁT NÚT! +NITRO', 'NEAR MISS! +NITRO'), '#7dd8ff', 22, 0.9); sfx.whoosh(0.18); if (r.near >= 20) ach('near20'); } }
  }
  // hút gió sau xe
  m.draft = r.cars.some((o) => o !== m && !o.traffic && Math.abs(o.x - m.x) < 0.4 && ((o.dist - m.dist) % w.len + w.len) % w.len < SEG * 10 && ((o.dist - m.dist) % w.len + w.len) % w.len > SEG * 1.3);
  if (m.draft && m.speed > st.max * 0.5) m.nos = Math.min(1, m.nos + dt * 0.08);
  const prevLap = Math.floor(m.dist / w.len);
  m.dist += m.speed * dt;
  m.bounce = off ? Math.sin(tAll * 40) * 3 * sp : Math.sin(tAll * 25) * 0.8 * sp;
  m.sky -= seg.curve * sp * dt * 0.015;
  if (m.crash > 0) m.crash -= dt;
  if (off && m.speed > 1000 && Math.random() < 0.5) m.dust = true; else m.dust = false;
  // vòng & về đích
  if (r.kind !== 'journey' && r.time >= 0 && !m.done) {
    const lap = Math.floor(m.dist / w.len);
    if (lap > prevLap) { m.lap = lap; if (lap >= r.laps) finish(m, r); else { FX.text(ST.W / 2, ST.H * 0.3, lap === r.laps - 1 ? T('VÒNG CUỐI!', 'FINAL LAP!') : T('VÒNG ', 'LAP ') + (lap + 1), '#ffd36b', 36, 1.4); sfx.chord([660, 880], 0.25, 'square', 0.08); } }
  }
  // âm thanh
  if (m.eng) { const g = Math.min(4, Math.floor(sp * 5)), fr = sp * 5 - g; m.eng.set(70 + fr * 120 + g * 14 + (m.nosOn ? 40 : 0), (0.05 + inp.gas * 0.05) / r.me.length, 600 + fr * 1600); m.wind.set(600 + sp * 900, sp * 0.06 / r.me.length); }
}
function crash(m, r, car) { if (m.crash > 0) return; m.crash = 0.5; FX.shake = car ? 8 : 14; car ? sfx.thud(0.35) : sfx.crash(0.4); if (Hub.isTouch) Hub.vibrate(30); }
function autoIn(m, w) { const seg = segAt(w, m.dist + SEG * 6); let want = -seg.curve * 0.12; return { st: clamp((want - m.x) * 3, -1, 1), gas: 1, brk: 0, nos: m.nos > 0.6 }; }
function updateAI(o, dt, r) {
  const w = r.w, seg = segAt(w, o.dist);
  const leader = (r.peer ? r.me.concat([r.peer]) : r.me).reduce((a, b) => (a.dist > b.dist ? a : b));
  let tgt = BASE_MAX * o.skill * (1 - Math.abs(seg.curve) * 0.018);
  if (r.time >= 0) { const gap = (o.dist - leader.dist) / SEG; tgt *= gap > 60 ? (r.di >= 2 ? 0.99 : r.di === 0 ? 0.9 : 0.94) : gap < -60 ? (r.di === 0 ? 1.02 : r.di >= 2 ? 1.09 : 1.06) : 1; }
  if (r.time < 0) tgt = 0;
  o.speed = lerp(o.speed, o.done ? tgt * 0.6 : tgt, dt * 0.8);
  // né xe phía trước
  for (const p of r.cars) { if (p === o) continue; const dz = p.dist - o.dist; if (dz > 0 && dz < SEG * 6 && Math.abs(p.x - o.x) < 0.45 && p.speed < o.speed) { o.laneT = o.x > 0 ? o.x - 0.55 : o.x + 0.55; if (Math.abs(o.laneT) > 0.8) o.laneT = -Math.sign(o.laneT) * 0.3; break; } }
  o.x = lerp(o.x, clamp(o.laneT, -0.8, 0.8), dt * 1.4);
  const prevLap = Math.floor(o.dist / w.len); o.dist += o.speed * dt;
  if (!o.done && Math.floor(o.dist / w.len) > prevLap && Math.floor(o.dist / w.len) >= r.laps && r.kind !== 'journey') { o.done = true; o.doneT = r.time; }
}
function finish(m, r) {
  m.done = true; m.doneT = r.time; m.finalPos = m.pos;
  if (r.online) { netSend(true); NET.fin({ t: +r.time.toFixed(3), p: m.pos }); }
  sfx.win(); FX.text(ST.W / 2, ST.H * 0.35, T('VỀ ĐÍCH!', 'FINISH!'), '#7dffb0', 44, 2);
  if (r.me.every((q) => q.done) && !r.online) setTimeout(() => endRace(), 1800);
}
function update(dt) {
  tAll += dt; FX.update(dt);
  if (mode === 'race' && race && !race.over) {
    const r = race, pt = r.time; r.time += dt;
    if (r.time < 0 && Math.ceil(-r.time) !== Math.ceil(-pt)) sfx.beep(false);
    if (pt < 0 && r.time >= 0) sfx.beep(true);
    const guest = r.online && !NET.isHost;
    if (r.online) netApply(r, dt);
    for (const o of r.cars) if (!o.isP && !o.net && !guest) updateAI(o, dt, r);
    for (const t of r.traffic) t.dist += t.speed * dt;
    for (const m of r.me) updateMe(m, dt, r);
    if (r.online) netSend(false);
    // xếp hạng
    if (r.kind !== 'journey') { const rk = ranking(r.cars); rk.forEach((c, i) => { const np = i + 1; if (c.isP && !c.done) { if (c.pos && np < c.pos && r.time > 2) { r.overtakes++; if (r.overtakes >= 10) ach('overtake'); } c.pos = np; if (np > r.worst) r.worst = np; } else if (!c.isP) c.pos = np; }); }
    if (r.kind === 'journey' && r.time >= 0) {
      const m = r.me[0], w = r.w;
      if (r.left > 0) { r.left -= dt; if (r.left <= 0) { r.left = 0; sfx.lose(); FX.text(ST.W / 2, ST.H * 0.35, T('HẾT GIỜ', 'TIME UP'), '#ff6a6a', 44, 2); } }
      else if (m.speed < 60 && !r.ending) { r.ending = true; setTimeout(() => endRace(), 900); }
      const cp = w.cps[r.cpNext];
      if (cp != null && m.dist >= cp * SEG) {
        r.cpNext++; const bonus = Math.round(Math.max(18, 34 - r.cpNext * 3) * DF.d.time); r.left += bonus;
        FX.text(ST.W / 2, ST.H * 0.3, 'CHECKPOINT +' + bonus + 's', '#7dffb0', 34, 1.6); sfx.chord([523, 659, 784, 1047], 0.25, 'square', 0.08, 0.06); FX.flash = 0.6;
        if (r.cpNext >= w.cps.length) { const extra = mkWorld('journey'); r.w.segs = r.w.segs.concat(extra.segs.map((s, i) => Object.assign(s, { i: r.w.segs.length + i }))); r.w.cps = r.w.cps.concat(extra.cps.map((c) => c + w.segs.length - extra.segs.length)); r.w.len = r.w.segs.length * SEG; }
      }
      for (const t of r.traffic) if (t.dist < m.dist - SEG * 20) Object.assign(t, mkTraffic(m.dist + SEG * rand(250, 400)));
      const km = m.dist * M_PER_U / 1000; if (km >= 10) ach('j10'); if (km >= 30) ach('j30');
    }
  } else if (demo) {
    const d = demo, w = d.w; d.t += dt;
    for (const o of d.cars) { const seg = segAt(w, o.dist); o.speed = lerp(o.speed, BASE_MAX * (o === d.me ? 0.9 : 0.85) * (1 - Math.abs(seg.curve) * 0.02), dt); if (o === d.me) { o.x = lerp(o.x, -segAt(w, o.dist + SEG * 8).curve * 0.1 + Math.sin(d.t * 0.5) * 0.4, dt * 2); } o.dist += o.speed * dt; }
    for (const o of d.cars) if (o !== d.me && o.dist < d.me.dist - SEG * 10) o.dist += SEG * 120;
    d.me.sky = (d.me.sky || 0) - segAt(w, d.me.dist).curve * (d.me.speed / BASE_MAX) * dt * 0.015;
  }
}
// ---------- Vẽ ----------
const hexRgb = (h) => { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, k) => { const A = hexRgb(a), B = hexRgb(b); return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * k) + ',' + Math.round(A[1] + (B[1] - A[1]) * k) + ',' + Math.round(A[2] + (B[2] - A[2]) * k) + ')'; };
const mtnCache = {};
function mountains(th, far) {
  const k = th.id + far; if (mtnCache[k]) return mtnCache[k];
  const r = seeded(th.id.length * 97 + (far ? 3 : 7)), W = 1600, H = 260;
  return (mtnCache[k] = sprite(W, H, (c) => {
    c.fillStyle = far ? th.far : th.near; c.beginPath(); c.moveTo(0, H);
    if (th.id === 'city') { for (let x = 0; x < W;) { const bw = 40 + r() * 90, bh = (far ? 80 : 40) + r() * (far ? 160 : 110); c.lineTo(x, H - bh); c.lineTo(x + bw, H - bh); x += bw; } c.lineTo(W, H); c.fill(); if (far) { for (let i = 0; i < 260; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,220,150,.7)' : 'rgba(255,120,220,.5)'; c.fillRect(r() * W, H - r() * 220, 3, 4); } } return; }
    let y = H * (far ? 0.35 : 0.6); const steps = far ? 26 : 40;
    for (let i = 0; i <= steps; i++) { const x = i * W / steps; y = clamp(y + (r() - 0.5) * (far ? 130 : 70), far ? 30 : 90, H - 30); if (i === steps) y = H * (far ? 0.35 : 0.6); c.lineTo(x, y); }
    c.lineTo(W, H); c.fill();
    if (far && (th.id === 'snow' || th.id === 'forest')) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(0, 0, W, H * 0.28); c.globalCompositeOperation = 'source-over'; }
  }));
}
function drawSky(c, th, vw, vh, hor, sky, me) {
  const g = c.createLinearGradient(0, 0, 0, hor); g.addColorStop(0, th.sky[0]); g.addColorStop(0.65, th.sky[1]); g.addColorStop(1, th.sky[2]);
  c.fillStyle = g; c.fillRect(0, 0, vw, hor + 2);
  if (th.night) { const r = seeded(5); c.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { c.globalAlpha = 0.3 + r() * 0.7; c.fillRect(r() * vw, r() * hor * 0.8, 1.6, 1.6); } c.globalAlpha = 1; }
  const sx = vw * 0.7 + (sky * 600 % vw), sy = hor * (th.night ? 0.3 : 0.62), sr = Math.min(vw, vh) * (th.night ? 0.05 : 0.09);
  const sg = c.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 3.5); sg.addColorStop(0, th.sun); sg.addColorStop(0.3, th.sun + '66'); sg.addColorStop(1, th.sun + '00');
  c.fillStyle = sg; c.fillRect(sx - sr * 4, sy - sr * 4, sr * 8, sr * 8);
  c.fillStyle = th.sun; c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.fill();
  if (th.id === 'coast') { c.fillStyle = 'rgba(255,90,120,.5)'; for (let i = 0; i < 4; i++) c.fillRect(sx - sr, sy + sr * (0.1 + i * 0.22), sr * 2, sr * 0.08); }
  for (const far of [true, false]) {
    const m = mountains(th, far), h = Math.min(vh * (far ? 0.28 : 0.2), 260 * (vw / 1600) * 1.6), ww = h / 260 * 1600, off = ((sky * (far ? 300 : 700)) % ww + ww) % ww;
    for (let x = -off; x < vw; x += ww) c.drawImage(m, x, hor - h + 2, ww + 1, h);
  }
}
function drawRoad(c, w, cam, vw, vh, cars, isDemo) {
  const segs = w.segs, N = segs.length, len = w.len;
  const port = vh > vw * 1.05, hor = Math.round(vh * (port ? 0.47 : 0.5)), ky = vh - hor, kx = vw / 2;
  const camPos = cam.dist - PZ, base = segAt(w, camPos), off = ((camPos % SEG) + SEG) % SEG;
  const pSeg = segAt(w, cam.dist), pPct = ((cam.dist % SEG) + SEG) % SEG / SEG;
  const pY = lerp(pSeg.y1, pSeg.y2, pPct), camY = CAM_H + pY, camX = cam.x * ROAD;
  const th0 = THEMES[pSeg.th];
  drawSky(c, th0, vw, vh, hor, cam.sky || 0, cam);
  const draw = Math.min(N, port ? 170 : 220), proj = [];
  let x = 0, dx = -(base.curve * (off / SEG)), maxy = vh;
  for (let n = 0; n < draw; n++) {
    const s = segs[(base.i + n) % N], loop = base.i + n >= N ? len : 0;
    const z1 = n * SEG - off, z2 = z1 + SEG;
    const y1 = s.y1, y2 = s.y2;
    const sc1 = DEPTH / Math.max(1, z1), sc2 = DEPTH / Math.max(1, z2);
    const X1 = kx + sc1 * (x - camX) * kx, X2 = kx + sc2 * (x + dx - camX) * kx;
    const Y1 = hor - sc1 * (y1 - camY) * ky, Y2 = hor - sc2 * (y2 - camY) * ky;
    const W1 = sc1 * ROAD * kx, W2 = sc2 * ROAD * kx;
    proj[n] = { s, sc: sc1, X: X1, Y: Y1, clip: maxy, x, dx, z1, sc2, X2, Y2 };
    x += dx; dx += s.curve;
    if (z1 <= DEPTH * 0.5 || Y2 >= maxy || Y2 >= Y1) continue;
    const th = THEMES[s.th], alt = Math.floor(s.i / RUMBLE) % 2, fog = Math.min(1, Math.pow(n / draw, 1.6) * 1.1);
    c.fillStyle = fog > 0.02 ? mix(th.grass[alt], th.fog, fog) : th.grass[alt]; c.fillRect(0, Y2 - 1, vw, Y1 - Y2 + 1);
    const quad = (xa, ya, wa, xb, yb, wb, col) => { yb -= 0.8; c.fillStyle = col; c.beginPath(); c.moveTo(xa - wa, ya); c.lineTo(xa + wa, ya); c.lineTo(xb + wb, yb); c.lineTo(xb - wb, yb); c.fill(); };
    const rc = fog > 0.02 ? mix(th.rumble[alt], th.fog, fog) : th.rumble[alt];
    quad(X1, Y1, W1 * 1.12, X2, Y2, W2 * 1.12, rc);
    quad(X1, Y1, W1, X2, Y2, W2, fog > 0.02 ? mix(th.road[alt], th.fog, fog) : th.road[alt]);
    if (!alt) { const lw1 = W1 / 40, lw2 = W2 / 40, lc = fog > 0.02 ? mix(th.lane, th.fog, fog) : th.lane; for (let l = 1; l < LANES; l++) { const k = -1 + l * 2 / LANES; quad(X1 + W1 * k, Y1, lw1, X2 + W2 * k, Y2, lw2, lc); } }
    if (s.i < 3 && !w.cps) quad(X1, Y1, W1, X2, Y2, W2, alt ? '#fff' : '#111');
    maxy = Y2;
  }
  // xe & cảnh vật (xa → gần)
  const byN = {};
  for (const o of cars) {
    let dz = ((o.dist - camPos) % len + len) % len; if (dz > draw * SEG) continue;
    const n = Math.floor((dz + off) / SEG); (byN[n] = byN[n] || []).push([o, ((dz + off) % SEG) / SEG]);
  }
  for (let n = draw - 1; n > 0; n--) {
    const p = proj[n]; if (!p) continue;
    const th = THEMES[p.s.th], fog = Math.min(1, Math.pow(n / draw, 1.6) * 1.1);
    for (const sp of p.s.spr) {
      const img = DECO[sp.k], ww = WORLD_W[sp.k] * p.sc * kx, hh = ww * img.h / img.w;
      const sx = p.X + p.sc * sp.x * ROAD * kx - (sp.gate ? ww / 2 : sp.x < 0 ? ww : 0), sy = p.Y - hh;
      if (sx > vw || sx + ww < 0 || ww < 1) continue;
      const clipH = Math.min(hh, p.clip - sy); if (clipH <= 0) continue;
      c.globalAlpha = 1 - fog * 0.6; c.drawImage(img, 0, 0, img.width, img.height * clipH / hh, sx, sy, ww, clipH); c.globalAlpha = 1;
    }
    if (byN[n]) for (const [o, pct] of byN[n].sort((a, b) => b[1] - a[1])) {
      if (o === cam) continue;
      const sc = lerp(p.sc, p.sc2, pct), X = lerp(p.X, p.X2, pct), Y = lerp(p.Y, p.Y2, pct);
      const img = carOf(o.col), ww = 640 * sc * kx, hh = ww * img.h / img.w;
      const sx = X + sc * o.x * ROAD * kx - ww / 2, sy = Y - hh;
      const clipH = Math.min(hh, p.clip - sy); if (clipH <= 0 || ww < 2) continue;
      c.globalAlpha = 1 - fog * 0.5; c.drawImage(img, 0, 0, img.width, img.height * clipH / hh, sx, sy, ww, clipH); c.globalAlpha = 1;
      if (o.net && ww > 14 && clipH > hh * 0.5) { const fs = clamp(ww * 0.16, 10, 15); pill(c, sx + ww / 2 - fs * 3.4, sy - fs * 1.9, fs * 6.8, fs * 1.5, 'rgba(255,95,162,.75)'); txt(c, o.name.slice(0, 10), sx + ww / 2, sy - fs * 1.15, fs, '#fff', 'center', 900, false); }
      if (th.night && ww > 6) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,40,60,.5)'; c.beginPath(); c.arc(sx + ww * 0.18, sy + hh * 0.5, ww * 0.08, 0, TAU); c.arc(sx + ww * 0.82, sy + hh * 0.5, ww * 0.08, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
    }
  }
  if (th0.night) { const g = c.createRadialGradient(vw / 2, vh, 0, vw / 2, vh, vh * 0.9); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,10,.45)'); c.fillStyle = g; c.fillRect(0, 0, vw, vh); }
  return { hor, ky, kx };
}
function drawPlayer(c, m, vw, vh, isDemo) {
  const port = vh > vw * 1.05, cw = Math.min(vw * (port ? 0.5 : 0.3), vh * 0.55), img = carOf(m.col), ch = cw * img.h / img.w;
  const x = vw / 2, y = vh - ch * 0.12 - (Hub.isTouch && !isDemo ? Math.min(90, vh * 0.12) : vh * 0.03) + (m.bounce || 0);
  c.save(); c.translate(x, y); c.rotate((m.steer || 0) * 0.04);
  if (m.nosOn) { for (const sx of [-0.3, 0.3]) { const fl = c.createRadialGradient(sx * cw, -ch * 0.15, 0, sx * cw, -ch * 0.15 + ch * 0.2, ch * 0.5); fl.addColorStop(0, 'rgba(255,255,255,.95)'); fl.addColorStop(0.3, 'rgba(90,190,255,.8)'); fl.addColorStop(1, 'rgba(60,120,255,0)'); c.fillStyle = fl; c.beginPath(); c.ellipse(sx * cw, -ch * 0.05 + ch * 0.18, cw * 0.08, ch * (0.3 + Math.random() * 0.15), 0, 0, TAU); c.fill(); } }
  c.drawImage(img, -cw / 2, -ch, cw, ch);
  if (m.inp && m.inp.brk) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,40,40,.6)'; c.beginPath(); c.arc(-cw * 0.32, -ch * 0.5, cw * 0.1, 0, TAU); c.arc(cw * 0.32, -ch * 0.5, cw * 0.1, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
  c.restore();
  if (m.dust) FX.puff(x + rand(-cw / 2, cw / 2), y - 10, rand(-60, 60), rand(-80, -20), 'rgba(200,180,140,1)', 10, 0.6, 3);
  if (m.crash > 0.35) FX.burst(x, y - ch * 0.5, 2, ['#ffd36b', '#fff'], 200, 0.4, 3);
}
function drawHud(c, m, r, vw, vh, compact) {
  const u = clamp(Math.min(vw, vh) / 420, 0.72, 1.4), sa = compact ? { t: 0, l: 0, r: 0 } : Hub.safe || { t: 0, l: 0, r: 0 };
  const top = 10 + sa.t, left = 12 + sa.l + (r.me.length === 1 || (m.i === 0 && !ST.portrait) ? 50 : 0);
  const sp = Math.round(m.speed / BASE_MAX * 290);
  if (r.kind === 'journey') {
    const ty = vw < 640 ? top + 70 * u : top;
    pill(c, vw / 2 - 60 * u, ty, 120 * u, 56 * u);
    txt(c, Math.ceil(r.left), vw / 2, ty + 26 * u, 32 * u, r.left < 10 ? '#ff6a6a' : '#fff', 'center', 900);
    txt(c, T('GIÂY', 'SEC'), vw / 2, ty + 47 * u, 10 * u, '#aeb6e6', 'center', 800, false);
    pill(c, left, top, 140 * u, 56 * u);
    txt(c, (m.dist * M_PER_U / 1000).toFixed(2) + ' km', left + 12 * u, top + 24 * u, 20 * u, '#fff', 'left', 900);
    const cp = r.w.cps[r.cpNext]; txt(c, cp != null ? T('Trạm sau ', 'Next CP ') + Math.max(0, Math.round((cp * SEG - m.dist) * M_PER_U)) + ' m' : '', left + 12 * u, top + 44 * u, 11 * u, '#aeb6e6', 'left', 700, false);
  } else {
    pill(c, left, top, 128 * u, 62 * u);
    txt(c, (m.pos || 1) + '', left + 14 * u, top + 30 * u, 36 * u, m.pos === 1 ? '#ffd23f' : '#fff', 'left', 900);
    txt(c, '/' + r.cars.length, left + 14 * u + (String(m.pos || 1).length * 22 + 2) * u, top + 38 * u, 16 * u, '#aeb6e6', 'left', 800, false);
    txt(c, T('VÒNG ', 'LAP ') + Math.min(r.laps, m.lap + 1) + '/' + r.laps, left + 122 * u, top + 20 * u, 12 * u, '#fff', 'right', 800, false);
    txt(c, fmtT(Math.max(0, m.done ? m.doneT : r.time)), left + 122 * u, top + 42 * u, 12 * u, '#aeb6e6', 'right', 700, false);
  }
  // tốc độ + nitro
  const bx = vw - 12 - sa.r - 150 * u, by = top;
  pill(c, bx, by, 150 * u, 62 * u);
  txt(c, sp, bx + 96 * u, by + 26 * u, 30 * u, m.nosOn ? '#7dd8ff' : '#fff', 'right', 900); txt(c, 'km/h', bx + 100 * u, by + 30 * u, 11 * u, '#aeb6e6', 'left', 700, false);
  c.fillStyle = 'rgba(255,255,255,.15)'; c.beginPath(); c.roundRect(bx + 12 * u, by + 46 * u, 126 * u, 8 * u, 4 * u); c.fill();
  const ng = c.createLinearGradient(bx, 0, bx + 140 * u, 0); ng.addColorStop(0, '#3a8cff'); ng.addColorStop(1, '#7dffef');
  c.fillStyle = ng; c.beginPath(); c.roundRect(bx + 12 * u, by + 46 * u, Math.max(4, 126 * u * m.nos), 8 * u, 4 * u); c.fill();
  if (m.draft && r.time > 0) txt(c, T('HÚT GIÓ', 'DRAFTING'), vw / 2, vh * 0.2, 14 * u, '#7dd8ff', 'center', 800);
  if (r.time < 0.8) { const lab = countLabel(-r.time), k = (-r.time) % 1; c.save(); c.translate(vw / 2, vh * 0.36); const sc = r.time < 0 ? 1 + k * 0.4 : 1 + r.time * 0.6; c.scale(sc, sc); c.globalAlpha = r.time < 0 ? 1 : Math.max(0, 1 - r.time / 0.8); txt(c, lab, 0, 0, 80 * u, r.time < 0 ? '#fff' : '#7dffb0', 'center', 900); c.restore(); c.globalAlpha = 1; }
  if (r.online && r.peer) { const gap = Math.round((r.peer.dist - m.dist) * M_PER_U); pill(c, vw / 2 - 90 * u, top, 180 * u, 26 * u, 'rgba(255,95,162,.55)'); txt(c, r.peer.name.slice(0, 10) + ' ' + (gap >= 0 ? '+' : '−') + Math.abs(gap) + ' m', vw / 2, top + 13 * u, 12 * u, '#fff', 'center', 900, false); if (m.done && !r.over) txt(c, T('Về đích! Chờ kết quả…', 'Finished! Waiting…'), vw / 2, vh * 0.45, 18 * u, '#7dffb0', 'center', 900); }
  if (m.done && r.me.length === 2 && !r.over) txt(c, T('Về đích hạng ', 'Finished P') + m.finalPos, vw / 2, vh * 0.45, 18 * u, '#7dffb0', 'center', 900);
}
function render() {
  const c = ST.ctx, W = ST.W, H = ST.H; ST.reset();
  const [ox, oy] = FX.offset();
  if (mode === 'race' && race) {
    const r = race, all = r.cars.concat(r.traffic);
    if (r.me.length === 1) {
      c.save(); c.translate(ox, oy); drawRoad(c, r.w, r.me[0], W, H, all); drawPlayer(c, r.me[0], W, H); FX.draw(c); c.restore();
      drawHud(c, r.me[0], r, W, H, false); FX.drawText(c);
    } else {
      const port = ST.portrait, vw = port ? W : W / 2, vh = port ? H / 2 : H;
      for (const m of r.me) {
        c.save();
        if (port) { if (m.i === 1) { c.translate(W, H / 2); c.rotate(Math.PI); } else c.translate(0, H / 2); } else c.translate(m.i * vw, 0);
        c.beginPath(); c.rect(0, 0, vw, vh); c.clip();
        drawRoad(c, r.w, m, vw, vh, all); drawPlayer(c, m, vw, vh); drawHud(c, m, r, vw, vh, true);
        c.restore();
      }
      FX.draw(c); FX.drawText(c);
      c.fillStyle = '#0b0d1e'; if (port) c.fillRect(0, H / 2 - 2, W, 4); else c.fillRect(W / 2 - 2, 0, 4, H);
    }
  } else if (demo) { drawRoad(c, demo.w, demo.me, W, H, demo.cars, true); drawPlayer(c, demo.me, W, H, true); }
  if (FX.flash) { c.fillStyle = 'rgba(255,255,255,' + FX.flash * 0.4 + ')'; c.fillRect(0, 0, W, H); }
}
// ---------- Kết thúc ----------
async function endRace() {
  const r = race; if (!r || r.over) return; r.over = true; stopSounds(); touchEl.hidden = true; TK.clear();
  const m = r.me[0]; let res, coins = 0;
  if (r.kind === 'journey') {
    const km = m.dist * M_PER_U / 1000, meters = Math.round(m.dist * M_PER_U);
    coins = Math.round(meters / 20); P.coins += coins; P.jRuns = (P.jRuns || 0) + 1; if (meters > P.jBest) P.jBest = meters; P.save();
    Hub.saveScore(meters, { mode: 'journey' });
    res = await result({ kicker: T('Hành trình', 'Journey'), title: T('Hết giờ!', 'Time up!'), big: km.toFixed(2) + ' km', rows: [[T('Trạm đã qua', 'Checkpoints'), r.cpNext], [T('Né sát nút', 'Near misses'), r.near], [T('Kỷ lục', 'Best'), (P.jBest / 1000).toFixed(2) + ' km']], coins, win: true, buttons: [{ id: 'retry', label: T('Chạy lại', 'Again'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return res === 'retry' ? startRace('journey') : toMenu();
  }
  if (r.kind === 'duo') {
    ach('duo'); coins = 150; P.coins += coins; P.save();
    const [a, b] = r.me, w = a.finalPos < b.finalPos ? 0 : 1;
    res = await result({ kicker: T('2 người', '2 players') + ' · ' + T(THEMES[r.t].name, THEMES[r.t].name_en), title: T('Người ' + (w + 1) + ' thắng!', 'Player ' + (w + 1) + ' wins!'), rows: [[T('Người 1', 'Player 1'), T('Hạng ', 'P') + a.finalPos + ' · ' + fmtT(a.doneT)], [T('Người 2', 'Player 2'), T('Hạng ', 'P') + b.finalPos + ' · ' + fmtT(b.doneT)]], coins, win: true, buttons: [{ id: 'retry', label: T('Đua lại', 'Rematch'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return res === 'retry' ? startRace('duo') : toMenu();
  }
  const pos = m.finalPos, sN = starsForPos(pos), old = P.stars[r.idx] || 0;
  if (sN > old) P.stars[r.idx] = sN; if (!P.bestPos[r.idx] || pos < P.bestPos[r.idx]) P.bestPos[r.idx] = pos;
  coins = Math.round(([0, 500, 320, 200, 100, 60, 40][pos] + Math.max(0, sN - old) * 150 + r.cup.cls * 120) * DF.d.sc);
  P.coins += coins; P.save();
  if (pos === 1) { ach('win'); if (r.worst >= r.cars.length) ach('comeback'); }
  const tot = totStars(); if (tot >= 45) ach('gold');
  Hub.saveScore(tot, { mode: 'cup' });
  const next = r.idx + 1 < CUP.length && (P.stars[r.idx] || 0) > 0;
  const btns = [{ id: 'retry', label: T('Đua lại', 'Retry') }, { id: 'menu', label: 'Menu' }];
  if (next) btns.push({ id: 'next', label: T('Chặng tiếp ▶', 'Next race ▶'), primary: true }); else btns[0].primary = true;
  res = await result({ kicker: T('Giải ', 'Cup ') + T(CLS[r.cup.cls].name, CLS[r.cup.cls].name_en) + ' · ' + T(THEMES[r.t].name, THEMES[r.t].name_en), title: pos === 1 ? T('Vô địch!', 'Victory!') : T('Về hạng ', 'Finished P') + pos, stars: sN, big: '#' + pos, rows: [[T('Thời gian', 'Time'), fmtT(m.doneT)], [T('Vượt xe', 'Overtakes'), r.overtakes], [T('Dùng nitro', 'Nitro used'), r.nosUsed]], coins, win: pos <= 3, buttons: btns });
  if (res === 'next') { P.sel = r.idx + 1; P.save(); return startRace('cup', r.idx + 1); }
  return res === 'retry' ? startRace('cup', r.idx) : toMenu();
}
// ---------- 🌐 Online ----------
function netSend(force) {
  const r = race; if (!r || !r.online) return; const m = r.me[0];
  const o = { d: Math.round(m.dist), x: +m.x.toFixed(3), l: m.lap, dn: m.done ? 1 : 0 };
  if (NET.isHost) r.cars.forEach((c, i) => { if (!c.isP && !c.net) { o['a' + i] = Math.round(c.dist); o['b' + i] = +c.x.toFixed(3); } });
  NET.state(o, force);
}
function netApply(r, dt) {
  const s = NET.sample(30); if (!s) return;
  const p = r.peer; if (typeof s.d === 'number') { p.dist = s.d; p.x = s.x; p.lap = s.l | 0; if (s.dn && !p.done) { p.done = true; p.doneT = r.time; } }
  if (!NET.isHost) r.cars.forEach((c, i) => { if (!c.isP && !c.net && typeof s['a' + i] === 'number') { c.speed = lerp(c.speed, clamp((s['a' + i] - c.dist) / dt, 0, BASE_MAX * 2), 0.1); c.dist = s['a' + i]; c.x = s['b' + i]; } });
}
async function netResult(res) {
  const r = race; if (!r || !r.online || r.over) return;
  r.over = true; r.last = res; stopSounds(); touchEl.hidden = true; TK.clear(); ach('duo');
  if (res.win) sfx.win(); else sfx.lose();
  const fmtF = (f) => (f && typeof f.t === 'number' ? fmtT(f.t) : T('chưa về', 'not finished'));
  const out = await result({ kicker: '🌐 Online · ' + T(THEMES[r.t].name, THEMES[r.t].name_en) + ' · ' + T('Tỉ số ', 'Tally ') + res.wins[0] + ' – ' + res.wins[1], title: res.forfeit ? T('Đối thủ bỏ cuộc – bạn thắng!', 'Rival left – you win!') : res.win ? T('Bạn về nhất!', 'You win!') : res.tie ? T('Hoà!', 'Draw!') : NET.foeName + T(' về trước!', ' wins!'), win: res.win, rows: [[T('Bạn', 'You'), fmtF(res.mine)], [NET.foeName, fmtF(res.theirs)]], buttons: NET.active ? [{ id: 'again', label: T('Đấu lại', 'Rematch'), primary: true }, { id: 'leave', label: T('Rời phòng', 'Leave') }] : [{ id: 'new', label: T('Tạo phòng mới', 'New room'), primary: true }, { id: 'menu', label: 'Menu' }] });
  if (race !== r) return;
  if (out === 'again') { if (NET.active) NET.ready(); else { toMenu(); NET.open(); } }
  else if (out === 'new') { toMenu(); NET.open(); }
  else if (out === 'leave') { NET.leave(true); toMenu(); } else toMenu();
}
const totStars = () => Object.values(P.stars).reduce((a, b) => a + b, 0);
// ---------- Menu ----------
const TABS = [['cup', 'Giải đua', 'Cup'], ['journey', 'Hành trình', 'Journey'], ['duo', '2 người', '2 players'], ['garage', 'Gara', 'Garage']];
const unlocked = (i) => i === 0 || (P.stars[i - 1] || 0) > 0;
function menu() {
  mode = 'menu'; Hub.idle = true; show('menu'); $('back').hidden = true; touchEl.hidden = true;
  $('logo').textContent = T('ĐƯỜNG ĐUA HOÀNG HÔN', 'SUNSET HIGHWAY');
  $('tag').textContent = T('Lướt qua 5 vùng đất, giành cúp Đồng – Bạc – Vàng!', 'Blast through 5 lands and win Bronze, Silver and Gold cups!');
  $('chips').innerHTML = '<span class="k-chip">' + coinSvg + fmt(P.coins) + '</span><span class="k-chip">★ ' + totStars() + '/45</span><span class="k-chip">🛣️ ' + (P.jBest / 1000).toFixed(1) + ' km</span>';
  $('tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" aria-pressed="' + (P.tab === t[0]) + '">' + T(t[1], t[2]) + '</button>').join('');
  let h = '';
  if (P.tab === 'cup') {
    CLS.forEach((cl, ci) => {
      h += '<p class="k-h" style="color:' + cl.col + '">🏆 ' + T('Cúp ', 'Cup ') + T(cl.name, cl.name_en) + '</p><div class="k-grid">';
      CUP.forEach((e, i) => { if (e.cls !== ci) return; const th = THEMES[e.t], lock = !unlocked(i); h += '<button class="k-card" data-ev="' + i + '" aria-pressed="' + (i === P.sel) + '"' + (lock ? ' disabled' : '') + ' style="background:linear-gradient(160deg,' + th.sky[1] + '55,' + th.grass[0] + '33)"><span class="k-n">' + T('CHẶNG ', 'RACE ') + (e.t + 1) + '</span><b>' + esc(T(th.name, th.name_en)) + '</b><small>3 ' + T('vòng · 6 xe', 'laps · 6 cars') + (P.bestPos[i] ? ' · ' + T('hạng ', 'best P') + P.bestPos[i] : '') + '</small>' + (lock ? '<span class="k-lock">🔒</span>' : starHtml(P.stars[i] || 0)) + '</button>'; });
      h += '</div>';
    });
    h += DF.html(T('tay đua máy', 'AI racers'));
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="cup">' + T('▶ ĐUA', '▶ RACE') + '</button></div>';
  } else if (P.tab === 'journey') {
    h += '<p class="k-note">' + T('Băng qua 5 vùng đất liên tiếp trước khi hết giờ. Mỗi trạm kiểm soát cộng thêm thời gian. Né sát xe khác để nạp nitro!', 'Cross 5 lands in a row before the clock runs out. Each checkpoint adds time. Skim past traffic to fill nitro!') + '</p>';
    h += DF.html(T('thời gian & trạm', 'time & checkpoints'));
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="journey">' + T('▶ KHỞI HÀNH', '▶ GO') + '</button></div>';
  } else if (P.tab === 'duo') {
    h += '<p class="k-h">' + T('Hai người một máy · 3 vòng · 4 tay đua máy', 'Two players, one device · 3 laps · 4 AI racers') + '</p><div class="k-grid">' + THEMES.map((th, i) => '<button class="k-card" data-dt="' + i + '" aria-pressed="' + (i === P.duoT) + '" style="background:linear-gradient(160deg,' + th.sky[1] + '55,' + th.grass[0] + '33)"><span class="k-n">' + T('ĐƯỜNG ', 'TRACK ') + (i + 1) + '</span><b>' + esc(T(th.name, th.name_en)) + '</b></button>').join('') + '</div>';
    const NETB = NET.supported;
    if (NETB) h += '<p class="k-note">' + T('🌐 Online: mỗi người một máy, đua trên đường đã chọn với 4 tay đua máy, xe như nhau – ai về đích trước thắng.', '🌐 Online: one device each, race the selected track with 4 AI racers in equal cars – first across the line wins.') + '</p>';
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="duo"' + (NETB ? ' style="flex:1 1 170px;min-width:0;max-width:320px;padding:0 14px"' : '') + '>' + T('▶ SONG ĐẤU', '▶ DUEL') + '</button>' + (NETB ? '<button class="k-go" data-net="1" style="background:linear-gradient(#5ab8ff,#2f6ff0);flex:1 1 170px;min-width:0;max-width:320px;padding:0 14px">🌐 Online</button>' : '') + '</div>';
  } else {
    h += '<p class="k-h">' + T('Màu sơn', 'Paint') + '</p><div class="k-row">' + PAINT.map((p) => '<button class="k-btn" data-paint="' + p + '" aria-label="' + p + '" style="width:48px;padding:0;background:' + p + ';border:3px solid ' + (P.paint === p ? '#fff' : 'rgba(255,255,255,.2)') + '"></button>').join('') + '</div>';
    h += '<p class="k-h">' + T('Nâng cấp', 'Upgrades') + '</p><div class="k-shop">' + UPG.map((u) => { const lv = P.up[u.id] || 0, cost = upgCost(u, lv); return '<div class="k-item"><b>' + esc(T(u.name, u.name_en)) + '</b>' + (lv >= 5 ? '<button class="k-buy eq" disabled>MAX</button>' : '<button class="k-buy" data-up="' + u.id + '"' + (P.coins < cost ? ' disabled' : '') + '>' + coinSvg + fmt(cost) + '</button>') + '<div class="k-lvl">' + [0, 1, 2, 3, 4].map((i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div><small>' + esc(T(u.d, u.d_en)) + '</small></div>'; }).join('') + '</div>';
    if (Hub.isTouch) h += '<div class="k-row"><button class="k-btn" data-auto="1">' + T('Tự ga: ', 'Auto-gas: ') + (P.autoGas ? T('BẬT', 'ON') : T('TẮT', 'OFF')) + '</button></div>';
  }
  $('panel').innerHTML = h;
  $('note').innerHTML = Hub.isTouch ? T('◀ ▶ lái · NITRO tăng tốc · xe tự ga', '◀ ▶ steer · NITRO to boost · auto-gas') : T('<kbd>←</kbd><kbd>→</kbd> lái · <kbd>↑</kbd> ga · <kbd>↓</kbd> phanh · <kbd>Space</kbd> nitro · 2 người: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>+<kbd>Space</kbd> / mũi tên+<kbd>Enter</kbd>', '<kbd>←</kbd><kbd>→</kbd> steer · <kbd>↑</kbd> gas · <kbd>↓</kbd> brake · <kbd>Space</kbd> nitro · 2P: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>+<kbd>Space</kbd> / arrows+<kbd>Enter</kbd>');
}
DF.bind($('panel'), () => menu());
$('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; sfx.click(); P.tab = b.dataset.tab; P.save(); menu(); };
$('panel').onclick = (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; sfx.click(); const d = t.dataset;
  if (d.ev != null) { P.sel = +d.ev; P.save(); menu(); }
  else if (d.dt != null) { P.duoT = +d.dt; P.save(); menu(); }
  else if (d.net) { if (NET.active) NET.ready(); else NET.open(); }
  else if (d.go) startRace(d.go, P.sel);
  else if (d.paint) { P.paint = d.paint; P.save(); demo.me.col = d.paint; menu(); }
  else if (d.up) { const u = UPG.find((q) => q.id === d.up), lv = P.up[u.id] || 0, cost = upgCost(u, lv); if (P.coins >= cost && lv < 5) { P.coins -= cost; P.up[u.id] = lv + 1; P.save(); sfx.coin(); if (UPG.every((q) => (P.up[q.id] || 0) >= 5)) ach('maxed'); menu(); } }
  else if (d.auto) { P.autoGas = !P.autoGas; P.save(); menu(); }
};
function toMenu() { if (race && race.online && NET.active) NET.leave(true); stopSounds(); race = null; closeResult(); FX.clear(); menu(); }
$('back').onclick = () => { sfx.click(); if (race) race.over = true; toMenu(); };
Hub.onBack(() => { if (mode === 'race') { if (race) race.over = true; toMenu(); return true; } return false; });
Hub.on('restart', () => { if (race && race.online) return; if (mode === 'race' && race) { const r = race; r.over = true; stopSounds(); startRace(r.kind, r.idx); } });
run(update, render);
menu();
window.__t = { net: NET, get mode() { return mode; }, get race() { return race; }, P, startRace, endRace, menu, auto: false, finish: () => { const r = race; if (!r) return; r.cars.forEach((c, i) => { c.dist = r.w.len * r.laps - SEG * (c.isP ? 2 : 20 + i); }); } };
