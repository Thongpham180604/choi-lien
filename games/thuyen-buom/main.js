// Đua Thuyền Buồm – đua thuyền nhìn từ trên: đọc gió, zíc zắc ngược gió, vòng phao, giành điểm mùa giải. 6 địa điểm, 5 loại thuyền, 2 người cùng máy.
import { Hub, T, $, clamp, tbSize, TB_EDGE, TB_EDGE_R, TB_BOT, lerp, rand, fmt, makeStage, sprite, key, hit, pad, padHit, touchKeys, sfx, fx as makeFx, txt, pill, shade, store, difficulty, ach, esc, show, coinSvg, result, closeResult, run } from './kit.js';
import { TAU, angDiff, deg, rad, BOATS, polar, makeWind, dirX, dirY, bearing, stepBoat, aiHeading, makeCourse, sideOf, onSegment, VENUES, venueOpen, medalFor } from './logic.js';
import { Net2P, lerp as nl, lerpAng } from './net2p.js';

const ST = makeStage($('cv'));
const FX = makeFx();
// w21: độ khó – thuyền máy chọn hướng gió & xuất phát chính xác hơn ở Khó/Ác mộng
const DF = difficulty();
const SAILS = ['#ffffff', '#ff4d6d', '#ffd23f', '#3fa9ff', '#2fd07a', '#b06bff', '#ff8a1f', '#1b1b25'];
const P = store('prog', { coins: 0, boat: 'dinghy', boats: ['dinghy'], sail: 1, res: {}, tab: 'career', vsel: 0, wins: 0, races: 0 });
const RIV = ['Aria', 'Bao', 'Cleo', 'Dag', 'Eno', 'Finn', 'Gia', 'Hugo'];
const RCOL = ['#ff8a1f', '#2fd07a', '#b06bff', '#ff4d6d', '#3fa9ff', '#ffd23f'];
const ICON = { l: '<svg viewBox="0 0 24 24"><path d="M15 4 6 12l9 8z"/></svg>', r: '<svg viewBox="0 0 24 24"><path d="M9 4l9 8-9 8z"/></svg>' };
const vName = (v) => T(v.name, v.name_en);
const kindName = (k) => ({ wl: T('Lên – xuống', 'Windward–leeward'), tri: T('Tam giác', 'Triangle'), slalom: T('Zíc zắc phao', 'Slalom') }[k]);
// ---------- Nhập liệu ----------
const touchEl = $('touch');
const TK = touchKeys(touchEl, (k) => { if (k === 't') tackHit[0] = true; if (k === 't2') tackHit[1] = true; });
const tackHit = [false, false];
function steerOf(i, humans) {
  const g = pad(i); let s = 0;
  if (humans === 1) { if (key('ArrowLeft', 'KeyA') || TK.l) s -= 1; if (key('ArrowRight', 'KeyD') || TK.r) s += 1; }
  else if (i === 0) { if (key('KeyA') || TK.l) s -= 1; if (key('KeyD') || TK.r) s += 1; }
  else { if (key('ArrowLeft') || TK.l2) s -= 1; if (key('ArrowRight') || TK.r2) s += 1; }
  if (g && Math.abs(g.x) > 0.2) s = g.x;
  return clamp(s, -1, 1);
}
function tackOf(i, humans) {
  let t = tackHit[i]; tackHit[i] = false;
  if (humans === 1) t = t || hit('Space', 'ArrowUp', 'KeyW', 'Enter');
  else if (i === 0) t = t || hit('KeyW', 'Space'); else t = t || hit('ArrowUp', 'Enter');
  return t || padHit(i, 'a');
}
function buildTouch(humans) {
  if (!Hub.isTouch) { touchEl.hidden = true; return; }
  touchEl.hidden = false;
  const s = tbSize(ST.W, ST.H, humans === 2), sb = humans === 2 ? 'calc(14px + var(--hub-sa-b,0px))' : TB_BOT, fs = Math.round(s * 0.16) + 'px';
  const b = (k, lab, css, cl = '') => '<div class="k-tb ' + cl + '" data-k="' + k + '" style="--s:' + s + 'px;' + css + '">' + lab + '</div>';
  const tk = T('ĐỔI MẠN', 'TACK');
  let h = '';
  if (humans === 1) h = b('l', ICON.l, 'left:' + TB_EDGE + ';bottom:' + sb) + b('r', ICON.r, 'left:calc(' + TB_EDGE + ' + ' + (s + 12) + 'px);bottom:' + sb) + b('t', tk, 'right:' + TB_EDGE_R + ';bottom:' + sb + ';--s:' + Math.round(s * 1.15) + 'px;font-size:' + Math.round(s * 0.18) + 'px;background:rgba(63,169,255,.38)');
  else if (ST.portrait) {
    const tp = 'calc(14px + var(--hub-sa-t,0px))';
    h = b('l', ICON.l, 'left:14px;bottom:' + sb) + b('r', ICON.r, 'left:' + (s + 22) + 'px;bottom:' + sb) + b('t', tk, 'right:14px;bottom:' + sb + ';font-size:' + fs + ';background:rgba(255,77,109,.4)');
    h += b('l2', ICON.l, 'right:14px;top:' + tp + ';transform:rotate(180deg)', 'p2') + b('r2', ICON.r, 'right:' + (s + 22) + 'px;top:' + tp + ';transform:rotate(180deg)', 'p2') + b('t2', tk, 'left:14px;top:' + tp + ';transform:rotate(180deg);font-size:' + fs + ';background:rgba(63,169,255,.4)', 'p2');
  } else {
    h = b('l', ICON.l, 'left:calc(12px + var(--hub-sa-l,0px));bottom:' + sb) + b('r', ICON.r, 'left:calc(' + (s + 20) + 'px + var(--hub-sa-l,0px));bottom:' + sb) + b('t', tk, 'left:calc(' + (s * 0.5 + 16) + 'px + var(--hub-sa-l,0px));bottom:calc(' + (s + 24) + 'px + var(--hub-sa-b,0px));font-size:' + fs + ';background:rgba(255,77,109,.4)');
    h += b('l2', ICON.l, 'right:calc(' + (s + 20) + 'px + var(--hub-sa-r,0px));bottom:' + sb, 'p2') + b('r2', ICON.r, 'right:calc(12px + var(--hub-sa-r,0px));bottom:' + sb, 'p2') + b('t2', tk, 'right:calc(' + (s * 0.5 + 16) + 'px + var(--hub-sa-r,0px));bottom:calc(' + (s + 24) + 'px + var(--hub-sa-b,0px));font-size:' + fs + ';background:rgba(63,169,255,.4)', 'p2');
  }
  touchEl.innerHTML = h;
}
// ---------- Cuộc đua ----------
let mode = 'menu', race = null, series = null;
function rngOf(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
function newRace(vi, ri, opt = {}) {
  const V = VENUES[vi], kind = opt.kind || V.course[ri % 3], seed = (opt.seed || (Date.now() & 0xffffff)) + ri * 101;
  const r = rngOf(seed), from = r() * TAU;
  const w = makeWind(seed, { from, spd: V.spd, shift: V.shift, gusts: V.gusts, gustK: V.gustK });
  const C = makeCourse(kind, from, V.len);
  // đảo / đá tránh tuyến phao
  const isl = [];
  for (let k = 0; k < (V.isl || 0) * 3 && isl.length < V.isl; k++) {
    const x = (r() - 0.5) * V.len * 2.2 + C.ux * V.len * 0.5, y = (r() - 0.5) * V.len * 2.2 + C.uy * V.len * 0.5, rad0 = 14 + r() * 26;
    const pts = [C.start.a, C.start.b, C.fin.a, C.fin.b, ...C.marks, { x: (C.start.a.x + C.start.b.x) / 2, y: (C.start.a.y + C.start.b.y) / 2 }];
    let ok = pts.every((p) => Math.hypot(p.x - x, p.y - y) > rad0 + 55);
    for (let q = 0; q < C.marks.length && ok; q++) { const a = q ? C.marks[q - 1] : { x: 0, y: 0 }, b = C.marks[q]; ok = segDist(a, b, x, y) > rad0 + 30; }
    if (ok) isl.push({ x, y, r: rad0, rock: r() < 0.4, seed: (r() * 1e6) | 0 });
  }
  const ice = [];
  for (let k = 0; k < (V.ice || 0); k++) ice.push({ x: (r() - 0.5) * V.len * 2, y: (r() - 0.5) * V.len * 2, r: 6 + r() * 9, vx: (r() - 0.5) * 2, vy: (r() - 0.5) * 2, a: r() * TAU, n: 6 + (r() * 3 | 0) });
  const humans = opt.humans || 1, boats = [];
  const myB = BOATS.find((b) => b.id === P.boat) || BOATS[0];
  const lineMid = { x: (C.start.a.x + C.start.b.x) / 2, y: (C.start.a.y + C.start.b.y) / 2 };
  const on = opt.online, nAI = on ? 0 : humans === 2 ? 4 : 5, n = on ? 2 : humans + nAI;
  for (let i = 0; i < n; i++) {
    const human = on ? i === opt.me : i < humans, B = human ? (humans === 2 ? BOATS[1] : myB) : BOATS[Math.min(BOATS.length - 1, Math.floor(vi / 1.5 + (i % 2) * 0.6))];
    const off = (i - (n - 1) / 2) * 17, back = 26 + (i % 2) * 10;
    const x = lineMid.x + C.px * off - C.ux * back, y = lineMid.y + C.py * off - C.uy * back;
    boats.push({ x, y, h: w.base + (i % 2 ? 1.45 : -1.45), v: 2, B, human, pi: human ? i : -1, name: human ? (humans === 2 ? T('Người ', 'Player ') + (i + 1) : T('Bạn', 'You')) : RIV[(i * 3 + vi) % RIV.length], col: human ? (humans === 2 ? (i ? '#3fa9ff' : '#ff4d6d') : SAILS[P.sail]) : RCOL.filter((q) => q !== SAILS[P.sail])[i % 5], hullC: human && humans === 1 ? B.hull : B.hull, sk: clamp((V.skill + (r() - 0.5) * 0.16) * (1 + (DF.d.ai - 1) * 2), 0.25, 1), mi: 0, fin: false, finT: 0, ocs: false, crossed: false, tackCool: 0, wake: [], wT: 0, autoH: null, hits: 0, lastAtM1: false, startT: null, prevSide: 0, mark1Place: 0 });
  }
  if (on) for (const b of boats) { b.pi = b.human ? 0 : -1; if (b.human) b.name = net.myName; else { b.ghost = true; b.name = net.peerName; b.col = '#3fa9ff'; b.sk = 0.5; } }
  return { vi, ri, V, kind, w, C, isl, ice, boats, humans, t: -10, phase: 'pre', seed, cam: { x: lineMid.x - C.ux * 20, y: lineMid.y - C.uy * 20, ppm: 0 }, streaks: [], order: [], horn: 3, finCount: 0 };
}
function segDist(a, b, x, y) { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1; const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / l2, 0, 1); return Math.hypot(a.x + dx * t - x, a.y + dy * t - y); }
function startRace(kind, vi, ri = 0, opt = {}) {
  closeResult(); FX.clear();
  if (kind === 'career' && ri === 0) series = { vi, pts: null, races: [] };
  if (kind !== 'career') series = null;
  if (kind !== 'online' && net.active) net.leave(true);
  race = newRace(vi, ri, { humans: kind === 'duo' ? 2 : 1, kind: opt.course, seed: series ? series.seed : opt.seed, online: kind === 'online', me: net.me });
  if (series && !series.seed) series.seed = race.seed;
  race.mode = kind;
  if (series && !series.pts) series.pts = race.boats.map(() => 0);
  mode = 'play'; Hub.idle = false; show(null); $('back').hidden = false;
  buildTouch(race.humans);
  Hub.started();
}
// ---------- Cập nhật ----------
function markOf(b) { const C = race.C; return b.mi < C.marks.length ? C.marks[b.mi] : null; }
function finMid() { const L = race.C.fin; return { x: (L.a.x + L.b.x) / 2, y: (L.a.y + L.b.y) / 2 }; }
function update(dt) {
  FX.update(dt);
  if (mode === 'menu') { if (!race || !race.demo) { race = newRace(0, 0, { humans: 0 }); race.demo = true; race.t = 0; race.phase = 'race'; race.boats.forEach((b) => { b.crossed = true; }); } stepRace(dt); return; }
  if (mode !== 'play' || !race) return;
  if (race.mode === 'online' && (net.hold || race.over)) { if (race.over) camera(dt); return; }
  stepRace(dt);
  if (race && race.mode === 'online') onlineStep(race, dt);
}
function stepRace(dt) {
  const r = race, w = r.w; r.t += dt; w.step(dt);
  if (r.phase === 'pre') {
    const sec = Math.ceil(-r.t); if (sec < r.horn + 1 && sec <= 3 && sec >= 1 && sec !== r.lastBeep) { r.lastBeep = sec; sfx.beep(false); }
    if (r.t >= 0) { r.phase = 'race'; sfx.beep(true); sfx.tone(180, 0.7, 'sawtooth', 0.12); for (const b of r.boats) { const s = sideOf(r.C.start, b.x, b.y), up = sideOf(r.C.start, r.C.start.a.x + r.C.ux * 10, r.C.start.a.y + r.C.uy * 10); if (s === up) { b.ocs = true; if (b.human) FX.text(ST.W / 2, ST.H * 0.3, T('VƯỢT VẠCH SỚM! Quay lại sau vạch', 'OVER EARLY! Return behind the line'), '#ff6a6a', 20 * ST.u, 2.5); } } }
  }
  for (const b of r.boats) {
    if (b.ghost) { ghostBoat(b, dt); continue; }
    if (b.fin) { b.v *= Math.pow(0.4, dt); b.x += dirX(b.h) * b.v * dt; b.y += dirY(b.h) * b.v * dt; continue; }
    b.tackCool -= dt;
    let steer = 0;
    if (b.human && !r.demo && !b.auto) {
      const hs = steerOf(b.pi, r.humans);
      if (tackOf(b.pi, r.humans) && b.autoH == null) { const from = w.from(), rel = angDiff(from, b.h); b.autoH = from - rel; sfx.whoosh(0.12); }
      if (hs) b.autoH = null;
      if (b.autoH != null) { const d = angDiff(b.h, b.autoH); steer = clamp(d * 4, -1, 1); if (Math.abs(d) < 0.04) b.autoH = null; }
      else steer = hs;
    } else steer = aiSteer(b);
    stepBoat(b, dt, w, b.B, steer, b.B.foil && b.v > 9 ? 1.08 : 1);
    // vết sóng
    b.wT += dt; if (b.wT > 0.12) { b.wT = 0; b.wake.unshift({ x: b.x - dirX(b.h) * b.B.len * 0.5, y: b.y - dirY(b.h) * b.B.len * 0.5, h: b.h, v: b.v }); if (b.wake.length > 14) b.wake.pop(); }
    // vạch xuất phát / phao / đích
    if (r.phase === 'race') progress(b);
  }
  // gió bẩn & va chạm
  const from = w.from(), dwx = -Math.sin(from), dwy = Math.cos(from);
  for (const b of r.boats) { b.dirty = false; for (const o of r.boats) { if (o === b) continue; const dx = b.x - o.x, dy = b.y - o.y, along = dx * dwx + dy * dwy, lat = Math.abs(dx * -dwy + dy * dwx); if (along > 4 && along < 55 && lat < 6 + along * 0.18) { b.dirty = true; break; } } }
  for (let i = 0; i < r.boats.length; i++) for (let j = i + 1; j < r.boats.length; j++) { const a = r.boats[i], b = r.boats[j]; if (a.ghost || b.ghost) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = (a.B.len + b.B.len) * 0.33; if (d < m && d > 0.01) { const push = (m - d) / 2, nx = dx / d, ny = dy / d; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push; a.v *= 1 - 0.8 / 120; b.v *= 1 - 0.8 / 120; a.h += (a.x < b.x ? -1 : 1) * 0.002;  if ((a.human || b.human) && !r.demo && !(a.bumpT > 0)) { a.bumpT = 0.6; a.hits++; b.hits++; sfx.thud(0.2); } } }
  for (const b of r.boats) { if (b.ghost) continue; if (b.bumpT > 0) b.bumpT -= dt; for (const o of r.isl.concat(r.ice)) { const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy), m = o.r + b.B.len * 0.35; if (d < m) { const nx = dx / d, ny = dy / d; b.x = o.x + nx * m; b.y = o.y + ny * m; if (b.v > 2 && b.human && !r.demo) { sfx.crash(0.25); FX.shake = 6; b.hits++; } b.v *= 0.35; } } }
  for (const o of r.ice) { o.x += o.vx * dt + dwx * 0.6 * dt; o.y += o.vy * dt + dwy * 0.6 * dt; o.a += dt * 0.05; }
  // dải gió
  if (r.streaks.length < 70) r.streaks.push({ x: r.cam.x + rand(-1, 1) * 260, y: r.cam.y + rand(-1, 1) * 260, t: 0, life: rand(1.5, 3) });
  const ws = w.spd * 0.9;
  for (let i = r.streaks.length - 1; i >= 0; i--) { const s = r.streaks[i]; s.t += dt; s.x += dwx * ws * dt; s.y += dwy * ws * dt; if (s.t > s.life) r.streaks.splice(i, 1); }
  // thứ hạng
  r.order = r.boats.slice().sort((a, b) => rankKey(b) - rankKey(a));
  if (!r.demo && r.phase === 'race' && r.mode !== 'online') {
    const humansDone = r.boats.filter((b) => b.human).every((b) => b.fin);
    if (humansDone || r.boats.every((b) => b.fin) || r.t > 420) { r.phase = 'done'; r.doneT = 0; }
  }
  if (r.phase === 'done' && !r.demo) { r.doneT += dt; if (r.doneT > 1.6 && !r.shown) { r.shown = true; finishRace(); } }
  if (r.demo && r.boats.every((b) => b.fin)) race = null;
  // camera
  camera(dt);
}
function rankKey(b) { if (b.fin) return 1e7 - b.finT * 100; const m = markOf(b) || finMid(); const d = Math.hypot(m.x - b.x, m.y - b.y); return (b.crossed ? 1 : 0) * 1e5 + b.mi * 1e4 - d; }
function progress(b) {
  const r = race, C = r.C;
  if (!b.crossed) {
    const s = sideOf(C.start, b.x, b.y), up = sideOf(C.start, C.start.a.x + C.ux * 10, C.start.a.y + C.uy * 10);
    if (b.ocs) { if (s !== up) { b.ocs = false; if (b.human) FX.text(ST.W / 2, ST.H * 0.3, T('Đã quay lại – xuất phát!', 'Cleared – go!'), '#7dffb0', 20 * ST.u); } }
    else if (b.prevSide && s === up && b.prevSide !== s && onSegment(C.start, b.x, b.y, 22)) { b.crossed = true; b.startT = r.t; if (b.human && !r.demo) { if (r.t < 3 && b.v > 5) { FX.text(ST.W / 2, ST.H * 0.3, T('XUẤT PHÁT HOÀN HẢO!', 'PERFECT START!'), '#ffd23f', 24 * ST.u); sfx.chord([660, 880, 1320], 0.25, 'triangle', 0.1); b.pstart = true; } else sfx.tone(660, 0.15, 'triangle', 0.1); } }
    b.prevSide = s;
    return;
  }
  const m = markOf(b);
  if (m) {
    if (Math.hypot(m.x - b.x, m.y - b.y) < 22) {
      if (b.mi === 0) b.mark1Place = r.order.indexOf(b);
      b.mi++;
      if (b.human && !r.demo) { sfx.chord([523, 784], 0.18, 'triangle', 0.1); FX.text(ST.W / 2, ST.H * 0.26, b.mi < C.marks.length ? T('Phao ', 'Mark ') + b.mi + '/' + C.marks.length + ' ✓' : T('Về đích!', 'To the finish!'), '#fff', 20 * ST.u); }
    }
    b.prevFin = sideOf(C.fin, b.x, b.y);
    return;
  }
  const s = sideOf(C.fin, b.x, b.y);
  const fm = finMid(); if ((b.prevFin && s !== b.prevFin && onSegment(C.fin, b.x, b.y, 20)) || Math.hypot(fm.x - b.x, fm.y - b.y) < 14) {
    b.fin = true; b.finT = r.t; r.finCount++; b.place = r.finCount - 1;
    if (b.human && !r.demo) { if (b.place === 0) { sfx.win(); sfx.cheer(0.3); FX.flash = 0.3; } else sfx.chord([523, 659, 784], 0.25, 'triangle', 0.1); FX.text(ST.W / 2, ST.H * 0.3, b.place === 0 ? T('VỀ NHẤT!', 'FIRST!') : T('Về thứ ', 'Place ') + (b.place + 1), '#fff', 40 * ST.u, 2); }
  }
  b.prevFin = s;
}
function aiSteer(b) {
  const r = race, w = r.w;
  let tx, ty;
  if (!b.crossed) {
    const C = r.C, mid = { x: (C.start.a.x + C.start.b.x) / 2, y: (C.start.a.y + C.start.b.y) / 2 };
    const off = (r.boats.indexOf(b) / Math.max(1, r.boats.length - 1) - 0.5) * 76, onCourse = sideOf(C.start, b.x, b.y) === sideOf(C.start, C.start.a.x + C.ux * 10, C.start.a.y + C.uy * 10);
    if (r.phase === 'pre' && r.t < -3.2 - b.sk * 0.6) { tx = mid.x + C.px * off - C.ux * 22; ty = mid.y + C.py * off - C.uy * 22; if (Math.hypot(tx - b.x, ty - b.y) < 12) return Math.sin(r.t + off) * 0.6; }
    else { tx = mid.x + C.px * off + C.ux * 30; ty = mid.y + C.py * off + C.uy * 30; }
    if (b.ocs || (onCourse && r.phase === 'race')) { tx = mid.x + C.px * off * 0.5 - C.ux * 25; ty = mid.y + C.py * off * 0.5 - C.uy * 25; }
  } else { const m = markOf(b) || finMid(); tx = m.x; ty = m.y; if (!markOf(b)) { { const d = Math.hypot(m.x - b.x, m.y - b.y) || 1; if (!b.finDir || d > 35) b.finDir = [(m.x - b.x) / d, (m.y - b.y) / d]; } tx = m.x + b.finDir[0] * 25; ty = m.y + b.finDir[1] * 25; } }
  let want = aiHeading(b, tx, ty, w, b.B, b.sk);
  // tránh đảo
  const from = w.from(), upA = rad(b.B.point + 12);
  for (const o of r.isl.concat(r.ice)) {
    const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy); if (d > o.r + 60) continue;
    const brg = Math.atan2(dx, -dy), al = Math.asin(Math.min(1, (o.r + 14) / Math.max(d, 1))) + 0.12;
    if (Math.abs(angDiff(want, brg)) > al) continue;
    const hl = brg - al, hr = brg + al, okL = Math.abs(angDiff(from, hl)) > upA, okR = Math.abs(angDiff(from, hr)) > upA;
    let pickL = Math.abs(angDiff(want, hl)) < Math.abs(angDiff(want, hr)); if (pickL && !okL && okR) pickL = false; else if (!pickL && !okR && okL) pickL = true;
    want = pickL ? hl : hr;
  }
  // chống kẹt trong vùng cấm
  const relW = angDiff(from, want); if (Math.abs(relW) < upA - 0.15) want = from + Math.sign(relW || angDiff(from, b.h) || 1) * upA;
  const d = angDiff(b.h, want);
  return clamp(d * (2 + b.sk * 2), -1, 1) * (0.85 + b.sk * 0.15);
}
async function finishRace() {
  const r = race, V = r.V;
  const order = r.boats.slice().sort((a, b) => (a.fin && b.fin ? a.finT - b.finT : a.fin ? -1 : b.fin ? 1 : rankKey(b) - rankKey(a)));
  const humans = r.boats.filter((b) => b.human);
  const rows = order.map((b, i) => [(i + 1) + '. ' + b.name + (b.human ? ' ★' : ''), b.fin ? fmtT(b.finT) : T('chưa về', 'DNF')]);
  if (r.mode === 'duo') {
    ach('duo');
    const w = order.find((b) => b.human); sfx.win();
    const res = await result({ kicker: vName(V) + ' · ' + kindName(r.kind), title: w.name + T(' thắng!', ' wins!'), win: true, rows, buttons: [{ id: 'again', label: T('Đua lại ▶', 'Rematch ▶'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return res === 'again' ? startRace('duo', r.vi, 0) : toMenu();
  }
  const me = humans[0], place = order.indexOf(me);
  const coins = Math.round([150, 100, 70, 45, 30, 20][place] * (1 + r.vi * 0.35) * DF.d.sc);
  coins = Math.round(coins * DF.d.sc); P.coins += coins; P.races++;
  if (place === 0) { P.wins++; ach('win1'); if (me.hits === 0) ach('clean'); if (me.mark1Place >= r.boats.length - 1) ach('comeback'); if (V.id === 'storm') ach('storm'); }
  if (me.pstart) ach('pstart');
  if (r.mode === 'quick') {
    P.save();
    const res = await result({ kicker: vName(V) + ' · ' + kindName(r.kind), title: place === 0 ? T('CHIẾN THẮNG!', 'VICTORY!') : T('Về thứ ', 'Finished ') + (place + 1), stars: medalFor(place), win: place === 0, rows, coins, buttons: [{ id: 'again', label: T('Đua lại ▶', 'Race again ▶'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return res === 'again' ? startRace('quick', r.vi, r.ri) : toMenu();
  }
  // giải nhiều chặng
  order.forEach((b, i) => { series.pts[r.boats.indexOf(b)] += b.fin ? i + 1 : r.boats.length + 1; });
  series.races.push(place);
  const last = r.ri >= 2;
  const stand = r.boats.map((b, i) => ({ b, p: series.pts[i] })).sort((a, b) => a.p - b.p);
  const srows = stand.map((s, i) => [(i + 1) + '. ' + s.b.name + (s.b.human ? ' ★' : ''), s.p + T(' điểm', ' pts')]);
  if (!last) {
    P.save();
    const res = await result({ kicker: vName(V) + ' · ' + T('Chặng ', 'Race ') + (r.ri + 1) + '/3', title: T('Về thứ ', 'Finished ') + (place + 1), stars: medalFor(place), win: place === 0, sub: T('Bảng điểm (ít điểm thắng)', 'Standings (low points wins)'), rows: srows, coins, buttons: [{ id: 'next', label: T('Chặng ', 'Race ') + (r.ri + 2) + ' ▶', primary: true }, { id: 'menu', label: 'Menu' }] });
    return res === 'next' ? startRace('career', r.vi, r.ri + 1) : toMenu();
  }
  const myPlace = stand.findIndex((s) => s.b.human), medal = medalFor(myPlace), bonus = [400, 220, 120, 0, 0, 0][myPlace] * (1 + r.vi * 0.35) | 0;
  P.coins += bonus;
  if (medal > (P.res[r.vi] || 0)) P.res[r.vi] = medal;
  if (myPlace === 0) ach('gold');
  if (VENUES.every((v, i) => (P.res[i] || 0) >= 1)) ach('allven');
  P.save();
  Hub.saveScore(VENUES.reduce((s, v, i) => s + (P.res[i] || 0), 0), { mode: 'cup' });
  if (myPlace === 0) { sfx.win(); sfx.cheer(0.35); }
  const res = await result({ kicker: vName(V) + ' · ' + T('Tổng kết giải', 'Regatta final'), title: myPlace === 0 ? T('VÔ ĐỊCH GIẢI!', 'REGATTA CHAMPION!') : myPlace < 3 ? T('Lên bục ', 'Podium ') + ['', '🥈', '🥉'][myPlace] : T('Hạng ', 'Place ') + (myPlace + 1), stars: medal, win: myPlace === 0, rows: srows, coins: coins + bonus, buttons: r.vi < VENUES.length - 1 && venueOpen(r.vi + 1, P.res) ? [{ id: 'next', label: T('Giải tiếp ▶', 'Next event ▶'), primary: true }, { id: 'again', label: T('Thi lại giải', 'Retry regatta') }, { id: 'menu', label: 'Menu' }] : [{ id: 'menu', label: T('Tiếp tục ▶', 'Continue ▶'), primary: true }, { id: 'again', label: T('Thi lại giải', 'Retry regatta') }] });
  if (res === 'next') return startRace('career', r.vi + 1, 0);
  return res === 'again' ? startRace('career', r.vi, 0) : toMenu();
}
const fmtT = (s) => { const m = Math.floor(s / 60), x = s - m * 60; return m + ':' + (x < 10 ? '0' : '') + x.toFixed(1); };
// ---------- Camera ----------
function camera(dt) {
  const r = race, W = ST.W, H = ST.H;
  const hs = r.boats.filter((b) => b.human);
  let cx, cy, ppm;
  const base = clamp(Math.min(W, H) / 92, 3.6, 9);
  if (r.demo || !hs.length) { const lead = r.order[0] || r.boats[0]; cx = lead.x; cy = lead.y; ppm = base * 0.8; }
  else if (hs.length === 1) { const b = hs[0]; cx = b.x + dirX(b.h) * b.v * 2.2; cy = b.y + dirY(b.h) * b.v * 2.2; ppm = base; }
  else { const [a, b] = hs; cx = (a.x + b.x) / 2; cy = (a.y + b.y) / 2; ppm = clamp(Math.min(W / (Math.abs(a.x - b.x) + 120), H / (Math.abs(a.y - b.y) + 120)), base * 0.4, base); }
  if (!r.cam.ppm) { r.cam.ppm = ppm; r.cam.x = cx; r.cam.y = cy; }
  const k = Math.min(1, dt * 3);
  r.cam.x = lerp(r.cam.x, cx, k); r.cam.y = lerp(r.cam.y, cy, k); r.cam.ppm = lerp(r.cam.ppm, ppm, Math.min(1, dt * 1.5));
}
// ---------- Vẽ ----------
let waveSp = null;
function waves(col) {
  if (waveSp && waveSp.col === col) return waveSp;
  waveSp = sprite(240, 240, (c) => { c.strokeStyle = col; c.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = (i * 97) % 240, y = (i * 53) % 240, w = 10 + (i % 4) * 5; c.lineWidth = 1.6; c.globalAlpha = 0.25 + (i % 3) * 0.12; for (const ox of [-240, 0, 240]) for (const oy of [-240, 0, 240]) { c.beginPath(); c.arc(x + ox, y + w + oy, w, -Math.PI * 0.75, -Math.PI * 0.25); c.stroke(); } } }, 1.5);
  waveSp.col = col; return waveSp;
}
function render() {
  const c = ST.ctx, W = ST.W, H = ST.H; ST.reset();
  if (!race) { c.fillStyle = '#0f6f8f'; c.fillRect(0, 0, W, H); return; }
  const r = race, V = r.V, ppm = r.cam.ppm, cx = r.cam.x, cy = r.cam.y;
  const X = (x) => W / 2 + (x - cx) * ppm, Y = (y) => H / 2 + (y - cy) * ppm;
  // nước
  const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.75); g.addColorStop(0, V.water[0]); g.addColorStop(1, V.water[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const ws = waves(V.night ? 'rgba(200,220,255,.5)' : 'rgba(255,255,255,.55)'), tile = 240 * Math.max(0.6, ppm / 3.2), drift = r.w.t * 3;
  const ox = ((-(cx * ppm) - drift * ppm * 0.3) % tile + tile) % tile - tile, oy = ((-(cy * ppm) + drift * ppm * 0.2) % tile + tile) % tile - tile;
  for (let x = ox; x < W; x += tile) for (let y = oy; y < H; y += tile) c.drawImage(ws, x, y, tile, tile);
  const [sx0, sy0] = FX.offset(); c.save(); c.translate(sx0, sy0);
  // cơn giật
  for (const gu of r.w.gusts) { const x = X(gu.x), y = Y(gu.y), rr = gu.r * ppm; if (x < -rr || x > W + rr || y < -rr || y > H + rr) continue; const gg = c.createRadialGradient(x, y, 0, x, y, rr); gg.addColorStop(0, 'rgba(0,20,60,' + (0.12 + gu.k * 0.3) + ')'); gg.addColorStop(1, 'rgba(0,20,60,0)'); c.fillStyle = gg; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill(); }
  // dải gió
  const from = r.w.from(), dwx = -Math.sin(from), dwy = Math.cos(from);
  c.strokeStyle = V.night ? 'rgba(200,220,255,.35)' : 'rgba(255,255,255,.45)'; c.lineWidth = 1.5; c.lineCap = 'round';
  for (const s of r.streaks) { const k = Math.sin((s.t / s.life) * Math.PI), x = X(s.x), y = Y(s.y), l = 10 * ppm * k; c.globalAlpha = k * 0.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x - dwx * l, y - dwy * l); c.stroke(); }
  c.globalAlpha = 1;
  // đảo
  for (const o of r.isl) drawIsland(c, X(o.x), Y(o.y), o.r * ppm, o, V);
  for (const o of r.ice) { const x = X(o.x), y = Y(o.y), rr = o.r * ppm; c.fillStyle = 'rgba(255,255,255,.95)'; c.strokeStyle = '#a8d4f0'; c.lineWidth = 2; c.beginPath(); for (let k = 0; k < o.n; k++) { const a = o.a + k * TAU / o.n, q = rr * (0.8 + 0.2 * Math.sin(k * 2.3 + o.r)); k ? c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); c.stroke(); }
  // vạch & phao
  const me = r.boats.find((b) => b.human);
  drawLine(c, X, Y, r.C.start, '#ffd23f', ppm, !me || !me.crossed);
  const finOn = me && me.crossed && me.mi >= r.C.marks.length;
  drawLine(c, X, Y, r.C.fin, '#ffffff', ppm, finOn, true);
  r.C.marks.forEach((m, i) => drawMark(c, X(m.x), Y(m.y), ppm, i, me ? me.mi === i && me.crossed : false, me ? i < me.mi : false));
  // vết sóng
  for (const b of r.boats) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = Math.max(1, ppm * 0.45); for (let k = 1; k < b.wake.length; k++) { const p0 = b.wake[k - 1], p1 = b.wake[k], sp = k * 0.55 * Math.min(1, p0.v / 6); c.globalAlpha = (1 - k / b.wake.length) * Math.min(1, p0.v / 4) * 0.7; const nx = Math.cos(p1.h), ny = Math.sin(p1.h); c.beginPath(); c.moveTo(X(p0.x + nx * (k - 1) * 0.55), Y(p0.y + ny * (k - 1) * 0.55)); c.lineTo(X(p1.x + nx * sp), Y(p1.y + ny * sp)); c.moveTo(X(p0.x - nx * (k - 1) * 0.55), Y(p0.y - ny * (k - 1) * 0.55)); c.lineTo(X(p1.x - nx * sp), Y(p1.y - ny * sp)); c.stroke(); } c.globalAlpha = 1; }
  for (const b of r.boats) drawBoat(c, X(b.x), Y(b.y), ppm, b, from);
  for (const b of r.boats) { if (r.demo) break; const lab = b.human ? b.name : (r.order.indexOf(b) + 1) + '. ' + b.name; txt(c, lab, X(b.x), Y(b.y) - b.B.len * ppm * 0.75 - 10, b.human ? 13 : 11, b.human ? '#fff' : 'rgba(255,255,255,.75)', 'center', 900); if (b.ocs) txt(c, 'OCS', X(b.x), Y(b.y) + b.B.len * ppm * 0.7 + 10, 11, '#ff6a6a', 'center', 900); }
  FX.draw(c);
  c.restore();
  if (V.night) { const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(5,8,30,0)'); vg.addColorStop(1, 'rgba(5,8,30,.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H); }
  if (!r.demo) hud(c, W, H, X, Y, from);
  FX.drawText(c);
  if (FX.flash) { c.fillStyle = 'rgba(255,255,255,' + FX.flash * 0.5 + ')'; c.fillRect(0, 0, W, H); }
}
function drawIsland(c, x, y, rr, o, V) {
  if (x < -rr * 2 || x > ST.W + rr * 2 || y < -rr * 2 || y > ST.H + rr * 2) return;
  const n = 9, pts = []; for (let k = 0; k < n; k++) { const a = k * TAU / n, q = rr * (0.82 + 0.18 * Math.sin(o.seed * 0.001 + k * 1.7)); pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
  const poly = (s) => { c.beginPath(); pts.forEach(([px, py], k) => { const X2 = x + (px - x) * s, Y2 = y + (py - y) * s; k ? c.lineTo(X2, Y2) : c.moveTo(X2, Y2); }); c.closePath(); };
  c.fillStyle = 'rgba(255,255,255,.25)'; poly(1.18); c.fill();
  if (o.rock || V.id === 'fjord') { c.fillStyle = V.id === 'fjord' ? '#dfe8f4' : '#7a7a86'; poly(1); c.fill(); c.fillStyle = V.id === 'fjord' ? '#ffffff' : '#9a9aa6'; poly(0.6); c.fill(); c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.arc(x + rr * 0.2, y + rr * 0.25, rr * 0.3, 0, TAU); c.fill(); return; }
  c.fillStyle = '#f2dc9a'; poly(1); c.fill(); c.fillStyle = V.id === 'sunset' ? '#5a8a3a' : '#3fa04a'; poly(0.72); c.fill(); c.fillStyle = 'rgba(255,255,255,.12)'; poly(0.4); c.fill();
  for (let k = 0; k < 3; k++) { const a = o.seed + k * 2.1, px = x + Math.cos(a) * rr * 0.35, py = y + Math.sin(a) * rr * 0.35, s = rr * 0.22; c.fillStyle = '#2a7a35'; for (let q = 0; q < 5; q++) { const aa = q * TAU / 5 + k; c.beginPath(); c.ellipse(px + Math.cos(aa) * s * 0.6, py + Math.sin(aa) * s * 0.6, s * 0.7, s * 0.25, aa, 0, TAU); c.fill(); } c.fillStyle = '#6a4a2a'; c.beginPath(); c.arc(px, py, s * 0.18, 0, TAU); c.fill(); }
}
function drawLine(c, X, Y, L, col, ppm, active, finish) {
  c.save(); c.setLineDash([8, 8]); c.lineDashOffset = -race.t * 20; c.strokeStyle = active ? col : 'rgba(255,255,255,.25)'; c.lineWidth = active ? 3 : 2; c.beginPath(); c.moveTo(X(L.a.x), Y(L.a.y)); c.lineTo(X(L.b.x), Y(L.b.y)); c.stroke(); c.restore();
  // tàu trọng tài + phao đầu
  const bx = X(L.b.x), by = Y(L.b.y), s = Math.max(5, ppm * 3);
  c.fillStyle = '#f4f4f4'; c.beginPath(); c.ellipse(bx, by, s * 0.8, s * 1.6, 0.3, 0, TAU); c.fill(); c.fillStyle = '#2a3a5a'; c.beginPath(); c.ellipse(bx, by, s * 0.45, s * 0.7, 0.3, 0, TAU); c.fill();
  c.fillStyle = finish ? '#1b1b25' : '#ffd23f'; c.fillRect(bx + s * 0.2, by - s * 1.8, s * 0.9, s * 0.6); if (finish) { c.fillStyle = '#fff'; c.fillRect(bx + s * 0.2, by - s * 1.8, s * 0.3, s * 0.3); c.fillRect(bx + s * 0.8, by - s * 1.8, s * 0.3, s * 0.3); c.fillRect(bx + s * 0.5, by - s * 1.5, s * 0.3, s * 0.3); }
  const ax = X(L.a.x), ay = Y(L.a.y); c.fillStyle = finish ? '#f4f4f4' : '#ffd23f'; c.beginPath(); c.arc(ax, ay, Math.max(4, ppm * 1.2), 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.5; c.stroke();
  if (active) txt(c, finish ? T('ĐÍCH', 'FINISH') : T('XUẤT PHÁT', 'START'), (ax + bx) / 2, (ay + by) / 2 - 14, 12, col, 'center', 900);
}
function drawMark(c, x, y, ppm, i, next, done) {
  const rr = Math.max(6, ppm * 1.8), bob = Math.sin(race.t * 2 + i) * 1.5;
  if (next) { c.save(); c.setLineDash([6, 6]); c.lineDashOffset = race.t * 15; c.strokeStyle = 'rgba(255,210,63,.9)'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 22 * ppm, 0, TAU); c.stroke(); c.restore(); }
  c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x + 2, y + 3, rr, rr * 0.8, 0, 0, TAU); c.fill();
  const g = c.createRadialGradient(x - rr * 0.3, y - rr * 0.4 + bob, 0, x, y + bob, rr); g.addColorStop(0, done ? '#c8c8c8' : '#ffb35a'); g.addColorStop(1, done ? '#808080' : '#e8501a'); c.fillStyle = g; c.beginPath(); c.arc(x, y + bob, rr, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x - rr, y + bob - rr * 0.15, rr * 2, rr * 0.3);
  txt(c, String(i + 1), x, y + bob - rr - 10, 13, next ? '#ffd23f' : '#fff', 'center', 900);
}
function drawBoat(c, x, y, ppm, b, from) {
  const L = b.B.len * ppm, Wd = L * 0.34;
  if (x < -L * 2 || x > ST.W + L * 2 || y < -L * 2 || y > ST.H + L * 2) return;
  const foilUp = b.B.foil && b.v > 8;
  c.save(); c.translate(x, y); c.rotate(b.h);
  // bóng
  c.fillStyle = 'rgba(0,10,30,.25)'; c.beginPath(); c.ellipse(foilUp ? 4 : 2, foilUp ? 6 : 3, Wd * (b.B.cat ? 1.4 : 0.8), L * 0.55, 0, 0, TAU); c.fill();
  const hull = (ox, w2) => { c.beginPath(); c.moveTo(ox, -L * 0.55); c.bezierCurveTo(ox + w2, -L * 0.3, ox + w2, L * 0.3, ox + w2 * 0.75, L * 0.45); c.lineTo(ox - w2 * 0.75, L * 0.45); c.bezierCurveTo(ox - w2, L * 0.3, ox - w2, -L * 0.3, ox, -L * 0.55); c.closePath(); };
  if (b.B.cat) { for (const s of [-1, 1]) { c.fillStyle = b.B.hull; hull(s * Wd * 0.9, Wd * 0.35); c.fill(); } c.fillStyle = 'rgba(30,30,40,.75)'; c.fillRect(-Wd * 0.9, -L * 0.12, Wd * 1.8, L * 0.4); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(-Wd * 0.9, -L * 0.12 + k * L * 0.1); c.lineTo(Wd * 0.9, -L * 0.12 + k * L * 0.1); c.stroke(); } }
  else { c.fillStyle = b.B.hull; hull(0, Wd); c.fill(); c.fillStyle = shade(b.B.hull === '#f4f4f0' ? '#d8d4c8' : b.B.hull, 0.35); hull(0, Wd * 0.72); c.fill(); c.fillStyle = b.col; c.fillRect(-Wd * 0.6, -L * 0.08, Wd * 1.2, L * 0.06); }
  // thuỷ thủ
  const side = angDiff(from, b.h) > 0 ? -1 : 1;
  c.fillStyle = '#1b1b25'; c.beginPath(); c.arc(side * Wd * 0.55, L * 0.18, Math.max(2, L * 0.07), 0, TAU); c.fill(); c.fillStyle = b.human ? '#ffd23f' : '#e8e8e8'; c.beginPath(); c.arc(side * Wd * 0.55, L * 0.18, Math.max(1.5, L * 0.045), 0, TAU); c.fill();
  // buồm: cần buồm xoay về mạn dưới gió theo góc gió
  const a = Math.abs(deg(angDiff(b.h, from))), boom = clamp((a - 25) / 155 * 85, 6, 85) * Math.PI / 180 * side;
  const mx = 0, my = -L * 0.18, bl = L * 0.62;
  c.save(); c.translate(mx, my); c.rotate(boom);
  const luff = b.luff ? Math.sin(race.t * 30) * L * 0.08 : 0, belly = (b.luff ? 0.04 : 0.46) * L * side * -1;
  c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(belly * 1.2 + luff + 3, bl * 0.5, 3, bl); c.lineTo(3, 0); c.fill();
  const sg = c.createLinearGradient(-L * 0.2, 0, L * 0.2, 0); sg.addColorStop(0, b.col); sg.addColorStop(1, shade(b.col.startsWith('#') ? b.col : '#ffffff', -0.15));
  c.fillStyle = sg; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(belly + luff, bl * 0.5, 0, bl); c.lineTo(-belly * 0.1, bl * 0.5); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = Math.max(1, L * 0.02); for (const q of [0.3, 0.55, 0.8]) { c.beginPath(); c.moveTo(0, bl * q); c.lineTo(belly * (1 - Math.abs(q - 0.5) * 1.6) * 0.5 + luff * 0.5, bl * q); c.stroke(); }
  c.strokeStyle = '#3a3a48'; c.lineWidth = Math.max(1.5, L * 0.025); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, bl); c.stroke();
  c.restore();
  c.fillStyle = '#e8e8e8'; c.beginPath(); c.arc(mx, my, Math.max(2, L * 0.05), 0, TAU); c.fill();
  if (foilUp) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-Wd * 1.1, -L * 0.1); c.lineTo(Wd * 1.1, -L * 0.1); c.stroke(); }
  c.restore();
}
function hud(c, W, H, X, Y, from) {
  const r = race, u = ST.u, sa = Hub.safe || { t: 0, l: 0, r: 0, b: 0 }, top = r.humans === 2 && ST.portrait && Hub.isTouch ? H / 2 - 50 * u : 10 + sa.t;
  const hs = r.boats.filter((b) => b.human), me = hs[0];
  // trạng thái
  if (r.phase === 'pre') { const s = Math.ceil(-r.t); txt(c, s > 0 ? String(s) : '', W / 2, H * 0.22, 56 * u, s <= 3 ? '#ffd23f' : '#fff', 'center', 900); txt(c, T('Canh vạch xuất phát – đừng vượt sớm!', 'Time the start line – don\'t cross early!'), W / 2, H * 0.22 + 44 * u, 14 * u, '#e8f0ff', 'center', 800); }
  else if (r.t < 1.5) txt(c, T('XUẤT PHÁT!', 'GO!'), W / 2, H * 0.22, 46 * u, '#7dffb0', 'center', 900);
  // bảng trên cùng
  const lx = 62 + sa.l;
  if (r.humans === 1) {
    pill(c, lx, top, 150 * u, 50 * u);
    txt(c, (r.order.indexOf(me) + 1) + '/' + r.boats.length, lx + 12 * u, top + 19 * u, 20 * u, '#fff', 'left', 900);
    txt(c, me.crossed ? (me.mi < r.C.marks.length ? T('Phao ', 'Mark ') + (me.mi + 1) + '/' + r.C.marks.length : T('Về đích', 'Finish')) : me.ocs ? 'OCS' : T('Xuất phát', 'Start'), lx + 12 * u, top + 38 * u, 12 * u, '#aee0ff', 'left', 800, false);
    txt(c, r.t > 0 ? fmtT(r.t) : '', lx + 140 * u, top + 19 * u, 14 * u, '#fff', 'right', 800);
    // tốc độ
    txt(c, (me.v * 1.94).toFixed(1) + ' kn', lx + 140 * u, top + 38 * u, 12 * u, me.dirty ? '#ffb0b0' : '#e8f0ff', 'right', 800, false);
    const g = r.mode === 'online' && r.boats.find((b) => b.ghost);
    if (g) { const gx = lx + 158 * u; pill(c, gx, top, 124 * u, 50 * u, 'rgba(63,169,255,.45)'); txt(c, (r.order.indexOf(g) + 1) + '. ' + g.name.slice(0, 11), gx + 10 * u, top + 19 * u, 14 * u, '#fff', 'left', 900, false); txt(c, (g.fin ? '🏁 ' + fmtT(g.finT) : g.crossed ? (g.mi < r.C.marks.length ? T('phao ', 'mark ') + (g.mi + 1) : T('về đích', 'finish')) : g.ocs ? 'OCS' : T('xuất phát', 'start')), gx + 10 * u, top + 38 * u, 12 * u, '#e0f2ff', 'left', 800, false); }
    if (r.mode === 'online' && me.fin && !r.over) txt(c, T('Đã về đích – chờ ', 'Finished – waiting for ') + net.peerName + '…' + (r.waitT ? ' ' + Math.ceil(r.waitT) : ''), W / 2, H * 0.4, 16 * u, '#7dffb0', 'center', 800);
  } else { hs.forEach((b, i) => { pill(c, lx + i * 130 * u, top, 122 * u, 30 * u, i ? 'rgba(63,169,255,.55)' : 'rgba(255,77,109,.55)'); txt(c, 'P' + (i + 1) + ' · ' + (r.order.indexOf(b) + 1) + '/' + r.boats.length + ' · ' + (b.fin ? '🏁' : b.crossed ? T('phao ', 'mk ') + Math.min(b.mi + 1, r.C.marks.length) : '…'), lx + i * 130 * u + 61 * u, top + 15 * u, 12 * u, '#fff', 'center', 900, false); }); }
  // la bàn gió + đồ thị góc buồm
  const R0 = 44 * u, cx = W - R0 - 16 - sa.r, cy = top + R0 + 4;
  c.fillStyle = 'rgba(10,15,35,.55)'; c.beginPath(); c.arc(cx, cy, R0, 0, TAU); c.fill();
  if (me) {
    // vùng cấm (no-go) quanh hướng gió tới
    const ng = rad(me.B.point), fa = from - Math.PI / 2;
    c.fillStyle = 'rgba(255,80,80,.35)'; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R0 * 0.92, fa - ng, fa + ng); c.closePath(); c.fill();
    c.fillStyle = 'rgba(47,208,122,.28)'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R0 * 0.92, fa + s * rad(80), fa + s * rad(120), s < 0); c.closePath(); c.fill(); }
    const hh = me.h - Math.PI / 2; c.strokeStyle = me.luff ? '#ff6a6a' : '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(hh) * R0 * 0.85, cy + Math.sin(hh) * R0 * 0.85); c.stroke();
  }
  // mũi tên gió (thổi từ ngoài vào)
  const wa = from - Math.PI / 2, ax = cx + Math.cos(wa) * R0 * 1.05, ay = cy + Math.sin(wa) * R0 * 1.05;
  c.fillStyle = '#7ad7ff'; c.save(); c.translate(ax, ay); c.rotate(wa + Math.PI); c.beginPath(); c.moveTo(10 * u, 0); c.lineTo(-4 * u, -7 * u); c.lineTo(-4 * u, 7 * u); c.fill(); c.restore();
  txt(c, Math.round(r.w.speedAt(me ? me.x : 0, me ? me.y : 0) * 1.94 * 0.6 + 4) + ' kn', cx, cy + R0 + 12 * u, 11 * u, '#bfe9ff', 'center', 800);
  if (me && me.luff && r.phase === 'race') txt(c, T('Buồm bay phần phật – bẻ lái khỏi hướng gió!', 'Sails luffing – bear away from the wind!'), W / 2, H * 0.3, 14 * u, '#ffb0b0', 'center', 800);
  // mũi tên tới phao kế
  for (const b of hs) {
    if (b.fin) continue;
    const m = !b.crossed ? { x: (r.C.start.a.x + r.C.start.b.x) / 2, y: (r.C.start.a.y + r.C.start.b.y) / 2 } : markOf(b) || finMid();
    const mx = X(m.x), my = Y(m.y);
    if (mx > 30 && mx < W - 30 && my > 30 && my < H - 30) continue;
    const ang = Math.atan2(my - H / 2, mx - W / 2), ex = W / 2 + Math.cos(ang) * (Math.min(W, H) / 2 - 50), ey = H / 2 + Math.sin(ang) * (Math.min(W, H) / 2 - 50);
    c.save(); c.translate(ex, ey); c.rotate(ang); c.fillStyle = r.humans === 2 ? b.col : '#ffd23f'; c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -10); c.lineTo(-4, 0); c.lineTo(-8, 10); c.fill(); c.restore();
    txt(c, Math.round(Math.hypot(m.x - b.x, m.y - b.y)) + ' m', ex, ey + 18, 11, '#fff', 'center', 800);
  }
  // bản đồ nhỏ
  if (!(Hub.isTouch && ST.portrait && r.humans === 2)) {
    const ms = Math.min(110 * u, W * 0.24), mx0 = 14 + sa.l, my0 = top + 62 * u, pts = [r.C.start.a, r.C.start.b, r.C.fin.a, r.C.fin.b, ...r.C.marks];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const span = Math.max(x1 - x0, y1 - y0) + 80, k = ms / span, mcx = (x0 + x1) / 2, mcy = (y0 + y1) / 2, MX = (x) => mx0 + ms / 2 + (x - mcx) * k, MY = (y) => my0 + ms / 2 + (y - mcy) * k;
    c.save(); c.fillStyle = 'rgba(10,15,35,.45)'; c.beginPath(); c.roundRect(mx0, my0, ms, ms, 10); c.fill(); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(MX(r.C.start.a.x), MY(r.C.start.a.y)); c.lineTo(MX(r.C.start.b.x), MY(r.C.start.b.y)); c.stroke();
    r.C.marks.forEach((m, i) => { c.fillStyle = me && me.mi === i ? '#ffd23f' : '#ff8a3a'; c.beginPath(); c.arc(MX(m.x), MY(m.y), 3, 0, TAU); c.fill(); });
    for (const o of r.isl) { c.fillStyle = 'rgba(240,220,150,.6)'; c.beginPath(); c.arc(MX(o.x), MY(o.y), Math.max(1.5, o.r * k), 0, TAU); c.fill(); }
    for (const b of r.boats) { c.fillStyle = b.human ? (r.humans === 2 ? b.col : '#fff') : 'rgba(255,255,255,.45)'; c.beginPath(); c.arc(clamp(MX(b.x), mx0 + 3, mx0 + ms - 3), clamp(MY(b.y), my0 + 3, my0 + ms - 3), b.human ? 3.5 : 2.2, 0, TAU); c.fill(); }
    c.restore();
  }
}
// ---------- Menu ----------
const TABS = [['career', 'Giải đấu', 'Regattas'], ['quick', 'Đua lẻ', 'Quick'], ['duo', '2 người', '2P'], ['shop', 'Thuyền', 'Boats']];
function menu() {
  mode = 'menu'; Hub.idle = true; show('menu'); $('back').hidden = true; touchEl.hidden = true; series = null;
  $('logo').textContent = T('ĐUA THUYỀN BUỒM', 'SAIL REGATTA');
  $('tag').textContent = T('Đọc gió, zíc zắc ngược gió và vòng phao trước mọi đối thủ!', 'Read the wind, tack upwind and round the marks first!');
  const stars = VENUES.reduce((s, v, i) => s + (P.res[i] || 0), 0);
  $('chips').innerHTML = '<span class="k-chip">' + coinSvg + fmt(P.coins) + '</span><span class="k-chip">★ ' + stars + '/' + VENUES.length * 3 + '</span><span class="k-chip">🏆 ' + P.wins + '</span>';
  $('tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" aria-pressed="' + (P.tab === t[0]) + '">' + T(t[1], t[2]) + '</button>').join('');
  let h = '';
  const vcard = (v, i, attr) => { const open = venueOpen(i, P.res); return '<button class="k-card vcard" ' + attr + (open ? '' : ' disabled') + ' style="--w1:' + v.water[0] + ';--w2:' + v.water[1] + '"><span class="k-n">' + T('GIẢI ', 'EVENT ') + (i + 1) + '</span><b>' + esc(vName(v)) + '</b><small>' + (open ? T('Gió ', 'Wind ') + Math.round(v.spd * 1.94 * 0.6 + 4) + ' kn · ' + T('đổi hướng ±', 'shifts ±') + v.shift + '°' : '🔒 ' + T('có huy chương giải trước', 'medal in previous event')) + '</small>' + (open ? '<span class="k-stars">' + [0, 1, 2].map((q) => '<i class="k-st' + (q < (P.res[i] || 0) ? ' on' : '') + '">★</i>').join('') + '</span>' : '') + '</button>'; };
  if (P.tab === 'career') { h += '<div class="k-grid">' + VENUES.map((v, i) => vcard(v, i, 'data-v="' + i + '"')).join('') + '</div><p class="k-note" style="margin-top:8px">' + T('Mỗi giải 3 chặng. Về thứ mấy được bấy nhiêu điểm – ít điểm nhất vô địch. Có huy chương để mở giải tiếp theo.', 'Each regatta has 3 races. Your place is your points – lowest total wins. Earn a medal to unlock the next event.') + '</p>'; }
  else if (P.tab === 'quick' || P.tab === 'duo') {
    h += '<div class="k-grid">' + VENUES.map((v, i) => vcard(v, i, 'data-vs="' + i + '" aria-pressed="' + (P.vsel === i) + '"')).join('') + '</div>';
    if (P.tab === 'duo' && Hub.net && Hub.net.supported) h += '<p class="k-note">' + T('🌐 Online: mỗi người một máy – đấu tay đôi 1 chọi 1 (không thuyền máy) trên cùng địa điểm, cùng gió. Ai về đích trước thắng; người sau có 45 giây.', '🌐 Online: one device each – a 1-on-1 match race (no CPU boats) at the chosen venue, same wind. First across the line wins; the other gets 45 s.') + '</p>';
    if (P.tab === 'duo') h += '<p class="k-note">' + T('Hai người cùng đua với 4 thuyền máy trên một màn hình. Camera tự thu phóng giữ cả hai thuyền.', 'Two players race 4 AI boats on one screen. The camera zooms to keep both boats in view.') + '</p>';
    h += DF.html(T('thuyền máy', 'CPU boats'));
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="' + P.tab + '">' + (P.tab === 'duo' ? T('▶ ĐUA 2 NGƯỜI', '▶ 2-PLAYER RACE') : T('▶ RA KHƠI', '▶ SET SAIL')) + '</button>' + (P.tab === 'duo' && Hub.net && Hub.net.supported ? '<button class="k-go k-net" data-online="1">🌐 Online</button>' : '') + '</div>';
  } else {
    h += '<div class="k-shop">' + BOATS.map((b) => { const own = P.boats.includes(b.id), on = P.boat === b.id; return '<div class="k-item"><b>⛵ ' + esc(T(b.name, b.name_en)) + '</b>' + (on ? '<button class="k-buy eq" disabled>' + T('Đang dùng', 'Sailing') + '</button>' : own ? '<button class="k-buy" data-boat="' + b.id + '">' + T('Chọn', 'Use') + '</button>' : '<button class="k-buy" data-boat="' + b.id + '"' + (P.coins < b.cost ? ' disabled' : '') + '>' + coinSvg + fmt(b.cost) + '</button>') + '<div class="bstat">' + bar(T('Tốc độ', 'Speed'), (b.speed - 0.9) / 0.7) + bar(T('Bẻ lái', 'Turning'), (b.turn - 0.7) / 0.6) + bar(T('Ép gió', 'Pointing'), (45 - b.point) / 8) + bar(T('Tăng tốc', 'Accel'), (b.accel - 0.8) / 0.9) + '</div></div>'; }).join('') + '</div>';
    h += '<p class="k-h">' + T('Màu buồm', 'Sail colour') + '</p><div class="sails">' + SAILS.map((s, i) => '<button class="sw" data-sail="' + i + '" aria-pressed="' + (P.sail === i) + '" style="--c:' + s + '" aria-label="' + T('Màu ', 'Colour ') + (i + 1) + '"></button>').join('') + '</div>';
  }
  $('panel').innerHTML = h;
  $('note').innerHTML = Hub.isTouch ? T('◀ ▶ bẻ lái · ĐỔI MẠN để tự quay mũi qua gió. Không đi thẳng ngược gió được – hãy zíc zắc!', '◀ ▶ steer · TACK to swing the bow through the wind. You can\'t sail straight into the wind – zig-zag!') : T('<kbd>←</kbd><kbd>→</kbd> bẻ lái · <kbd>Space</kbd> đổi mạn · 2 người: <kbd>A</kbd><kbd>D</kbd>+<kbd>W</kbd> và <kbd>←</kbd><kbd>→</kbd>+<kbd>↑</kbd>', '<kbd>←</kbd><kbd>→</kbd> steer · <kbd>Space</kbd> tack · 2P: <kbd>A</kbd><kbd>D</kbd>+<kbd>W</kbd> and <kbd>←</kbd><kbd>→</kbd>+<kbd>↑</kbd>');
}
const bar = (l, f) => '<div class="bs"><span>' + esc(l) + '</span><i><b style="width:' + Math.round(clamp(f, 0.08, 1) * 100) + '%"></b></i></div>';
DF.bind($('panel'), () => menu());
$('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; sfx.click(); P.tab = b.dataset.tab; P.save(); menu(); };
$('panel').onclick = (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; sfx.click(); const d = t.dataset;
  if (d.v != null) startRace('career', +d.v, 0);
  else if (d.vs != null) { P.vsel = +d.vs; P.save(); menu(); }
  else if (d.go === 'quick') startRace('quick', P.vsel, Math.floor(Math.random() * 3));
  else if (d.go === 'duo') startRace('duo', P.vsel, 0);
  else if (d.online) net.open();
  else if (d.boat) { const b = BOATS.find((q) => q.id === d.boat); if (!P.boats.includes(b.id)) { if (P.coins < b.cost) return; P.coins -= b.cost; P.boats.push(b.id); sfx.coin(); if (b.id === 'foil') ach('foil'); } P.boat = b.id; P.save(); menu(); }
  else if (d.sail != null) { P.sail = +d.sail; P.save(); menu(); }
};
function toMenu() { if (net.active) net.leave(true); closeResult(); FX.clear(); race = null; menu(); }
$('back').onclick = () => { sfx.click(); toMenu(); };
Hub.onBack(() => { if (mode === 'play') { toMenu(); return true; } return false; });
Hub.on('restart', () => { if (net.again()) return; if (race && race.mode === 'online') { toMenu(); return; } if (mode === 'play' && race) { const r = race; closeResult(); startRace(r.mode, r.vi, r.mode === 'career' ? 0 : r.ri); } });
run(update, render);
menu();
// ---------- 🌐 Đấu tay đôi online: mỗi máy tự mô phỏng thuyền mình (gió & đường đua cùng seed nên giống hệt),
// gửi vị trí/hướng/tiến độ ~15 lần/giây; thuyền bạn kia được nội suy mượt, không va chạm. Chủ phòng phân xử khi về đích.
const net = new Net2P({
  title: T('Đua Thuyền Buồm · Đấu tay đôi online', 'Sailing · Online match race'), hz: 15, pill: 'bottom',
  opt: () => ({ v: P.vsel, ri: Math.floor(Math.random() * 3) }),
  start(info) { const o = info.opt || {}; startRace('online', clamp(o.v | 0, 0, VENUES.length - 1), (o.ri | 0) % 3, { seed: (info.seed & 0xffffff) || 1 }); },
  msg(m) { const r = race; if (m.k === 'fin' && net.host && r && r.mode === 'online') { r.peerFin = { t: m.t == null ? null : +m.t }; if (!r.waitT) r.waitT = 45; tryOver(); } },
  over(res) {
    const r = race; if (!r || r.mode !== 'online' || r.over) return; r.over = true; r.phase = 'done'; touchEl.hidden = true;
    const t = res.t || [], mt = t[net.me], ot = t[1 - net.me], win = res.w === net.me, draw = res.w < 0;
    ach('duo'); if (win) { sfx.win(); sfx.cheer(0.3); }
    const tl = (x) => (x == null ? T('chưa về', 'DNF') : fmtT(x));
    Hub.gameOver({ won: win, title: draw ? T('Hòa!', 'Draw!') : win ? T('Bạn thắng!', 'You win!') : net.peerName + T(' thắng!', ' wins!'), lines: [T('Thời gian', 'Time') + ' · ' + net.myName.slice(0, 12) + ': ' + tl(mt), T('Thời gian', 'Time') + ' · ' + net.peerName.slice(0, 12) + ': ' + tl(ot), T('Địa điểm', 'Venue') + ': ' + vName(r.V)], againLabel: net.againLabel, delay: 900 });
  },
  end(why, wasPlay) {
    const r = race;
    if (why === 'me') { if (r && r.mode === 'online') toMenu(); return; }
    if (wasPlay && r && r.mode === 'online' && !r.over) { r.over = true; touchEl.hidden = true; Hub.gameOver({ won: true, title: T('Đối thủ bỏ cuộc – bạn thắng!', 'Your rival quit – you win!'), lines: [T('Địa điểm', 'Venue') + ': ' + vName(r.V)], againLabel: T('Về menu', 'Menu'), delay: 300 }); }
  }
});
function onlineStep(r, dt) {
  const me = r.boats.find((b) => b.human);
  if (r.phase === 'race' && !r.fin && (me.fin || r.t > 420)) {
    r.fin = { t: me.fin ? Math.round(me.finT * 100) / 100 : null }; pushBoat(r, me, true);
    if (net.host) { if (!r.waitT) r.waitT = 45; tryOver(); } else net.send({ k: 'fin', t: r.fin.t });
  }
  pushBoat(r, me);
  if (net.host && r.waitT && !r.over) { r.waitT -= dt; if (r.waitT <= 0) { if (!r.fin) r.fin = { t: null }; if (!r.peerFin) r.peerFin = { t: null }; tryOver(true); } }
}
function tryOver(force) {
  const r = race; if (!r || r.over || !r.fin || (!r.peerFin && !force)) return;
  const t = net.me ? [r.peerFin.t, r.fin.t] : [r.fin.t, r.peerFin.t];
  let w = -1;
  if (t[0] != null || t[1] != null) w = t[1] == null || (t[0] != null && t[0] <= t[1]) ? 0 : 1;
  else { const me = r.boats.find((b) => b.human), g = r.boats.find((b) => b.ghost), d = rankKey(me) - rankKey(g); w = Math.abs(d) < 1 ? -1 : (d > 0 ? net.me : 1 - net.me); }
  net.over({ t, w });
}
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
function pushBoat(r, b, force) { net.push({ x: r2(b.x), y: r2(b.y), h: r3(b.h), v: r2(b.v), cr: b.crossed ? 1 : 0, mi: b.mi, fn: b.fin ? 1 : 0, ft: r2(b.finT), oc: b.ocs ? 1 : 0, lf: b.luff ? 1 : 0, id: b.B.id, cl: b.col }, force); }
// thuyền bạn kia: nội suy giữa hai bản tin, tự thêm vết sóng
function ghostBoat(b, dt) {
  const s = net.sample(); if (!s) return;
  const { a, b: z, k } = s, far = Math.hypot(a.x - z.x, a.y - z.y) > 40;
  b.x = far ? z.x : nl(a.x, z.x, k); b.y = far ? z.y : nl(a.y, z.y, k); b.h = far ? z.h : lerpAng(a.h, z.h, k); b.v = z.v;
  b.crossed = !!z.cr; b.mi = z.mi | 0; b.fin = !!z.fn; b.finT = +z.ft || 0; b.ocs = !!z.oc; b.luff = !!z.lf;
  if (b.B.id !== z.id) b.B = BOATS.find((q) => q.id === z.id) || b.B;
  const me = race.boats.find((q) => q.human);
  if (typeof z.cl === 'string' && /^#[0-9a-f]{3,8}$/i.test(z.cl)) b.col = z.cl === me.col ? '#3fa9ff' : z.cl;
  b.wT += dt; if (b.wT > 0.12) { b.wT = 0; b.wake.unshift({ x: b.x - dirX(b.h) * b.B.len * 0.5, y: b.y - dirY(b.h) * b.B.len * 0.5, h: b.h, v: b.v }); if (b.wake.length > 14) b.wake.pop(); }
}

window.__t = { net, get mode() { return mode; }, get race() { return race; }, P, startRace, menu, auto() { for (const b of race.boats) b.auto = true; }, ff(n) { for (let i = 0; i < n && race && mode === 'play'; i++) update(1 / 120); } };
