// Đại Hội Điền Kinh – 5 môn: 100 m, 110 m rào, nhảy xa, ném lao, nhảy cao. Bấm luân phiên để chạy, canh nút hành động. Đại hội 3 cấp, từng môn, 2 người.
import { Hub, T, $, clamp, tbSize, TB_EDGE, TB_EDGE_R, TB_BOT, lerp, rand, TAU, fmt, seeded, makeStage, sprite, pad, padHit, touchKeys, sfx, fx as makeFx, txt, pill, shade, store, difficulty, ach, esc, show, coinSvg, result, closeResult, run } from './kit.js';
import { createOnline, rng, num } from './net2p.js';
import { EVENTS, points, tierOf, longJump, javelin, highJump, tapSpeed, HURDLES, CHAMPS, aiMark } from './logic.js';

const ST = makeStage($('cv'));
const FX = makeFx();
const P = store('prog', { coins: 0, rec: {}, tier: {}, champ: {}, up: {}, tab: 'champ', ev: 0, best: 0 });
const COLS = ['#ff5d73', '#3fa9ff', '#ffd23f', '#2fd07a', '#b06bff', '#ff8a1f'];
// w21: độ khó – sức mạnh đối thủ máy (Ác mộng ≈ kỷ lục), xu thưởng theo độ khó
const DF = difficulty();
const RIV = ['Kai', 'Lina', 'Omar', 'Sven', 'Yuki', 'Rosa', 'Ivo', 'Nia'];
const UPG = [{ id: 'shoe', name: 'Giày đinh', name_en: 'Spikes', d: '+2% tốc độ tối đa', d_en: '+2% top speed', base: 250 }, { id: 'jump', name: 'Sức bật', name_en: 'Spring', d: '+nhảy xa & nhảy cao', d_en: '+long & high jump', base: 300 }, { id: 'arm', name: 'Cánh tay', name_en: 'Arm', d: '+lực ném lao', d_en: '+javelin power', base: 300 }];
const upCost = (u, lv) => Math.round(u.base * Math.pow(1.8, lv));
const evName = (e) => T(e.name, e.name_en);
const fmtMark = (id, v) => (!(v > 0) ? T('Hỏng', 'No mark') : id === 'sprint' || id === 'hurdles' ? v.toFixed(2) + ' s' : v.toFixed(2) + ' m');
// ---------- Nhập liệu nhịp bấm ----------
const pl = [0, 1].map(() => ({ last: 0, taps: [], act: false, actHit: false }));
function tap(i, side) {
  const p = pl[i], now = performance.now();
  if (side === p.last) return; p.last = side; p.taps.push(now); p.tapHit = true;
}
function action(i, down) { const p = pl[i]; if (down && !p.act) p.actHit = true; p.act = down; }
const KB = { KeyA: [0, 1], KeyD: [0, 2], KeyW: [0, 'a'], Space: [0, 'a'], ArrowLeft: [1, 1], ArrowRight: [1, 2], ArrowUp: [1, 'a'], Enter: [1, 'a'] };
function kmap(code) { const m = KB[code]; if (!m) return null; if (!meet || meet.humans === 1) return [0, m[1]]; return m; }
addEventListener('keydown', (e) => { if (e.repeat || mode !== 'play') return; const m = kmap(e.code); if (!m) return; e.preventDefault(); if (m[1] === 'a') action(m[0], true); else tap(m[0], m[1]); });
addEventListener('keyup', (e) => { const m = kmap(e.code); if (m && m[1] === 'a') action(m[0], false); });
const touchEl = $('touch');
const TK = touchKeys(touchEl, (k) => { const i = k.endsWith('2') ? 1 : 0, b = k.replace('2', ''); if (b === 'L') tap(i, 1); else if (b === 'R') tap(i, 2); else if (b === 'A') action(i, true); });
touchEl.addEventListener('pointerup', () => setTimeout(() => { action(0, !!TK.A); action(1, !!TK.A2); }, 0));
touchEl.addEventListener('pointercancel', () => { action(0, false); action(1, false); });
function pollPadsIn() { for (let i = 0; i < 2; i++) { const g = pad(i); if (!g) continue; if (padHit(i, 'lb') || padHit(i, 'x2')) tap(i, 1); if (padHit(i, 'rb') || padHit(i, 'b')) tap(i, 2); const a = g.a || g.rt > 0.5; if (a !== !!pl[i].padA) { pl[i].padA = a; action(i, a); } } }
function rate(i) { const now = performance.now(), p = pl[i]; p.taps = p.taps.filter((t) => now - t < 700); return p.taps.length / 0.7; }
function buildTouch(humans) {
  if (!Hub.isTouch) { touchEl.hidden = true; return; }
  touchEl.hidden = false;
  const s = tbSize(ST.W, ST.H, humans === 2), sb = humans === 2 ? 'calc(14px + var(--hub-sa-b,0px))' : TB_BOT;
  const b = (k, lab, css, cl = '') => '<div class="k-tb ' + cl + '" data-k="' + k + '" style="--s:' + s + 'px;' + css + '">' + lab + '</div>';
  const actL = T('NHẢY/NÉM', 'ACTION');
  let h = '';
  if (humans === 1) h = b('L', 'L', 'left:' + TB_EDGE + ';bottom:' + sb + ';font-size:' + Math.round(s * 0.3) + 'px') + b('R', 'R', 'left:calc(' + TB_EDGE + ' + ' + (s + 12) + 'px);bottom:' + sb + ';font-size:' + Math.round(s * 0.3) + 'px') + b('A', actL, 'right:' + TB_EDGE_R + ';bottom:' + sb + ';--s:' + Math.round(s * 1.18) + 'px;background:rgba(255,200,60,.35);font-size:' + Math.round(s * 0.16) + 'px');
  else if (ST.portrait) {
    const tp = 'calc(14px + var(--hub-sa-t,0px))';
    h = b('L', 'L', 'left:14px;bottom:' + sb) + b('R', 'R', 'left:' + (s + 22) + 'px;bottom:' + sb) + b('A', '▲', 'right:14px;bottom:' + sb + ';background:rgba(255,93,115,.4)');
    h += b('L2', 'L', 'right:14px;top:' + tp + ';transform:rotate(180deg)', 'p2') + b('R2', 'R', 'right:' + (s + 22) + 'px;top:' + tp + ';transform:rotate(180deg)', 'p2') + b('A2', '▲', 'left:14px;top:' + tp + ';transform:rotate(180deg);background:rgba(63,169,255,.4)', 'p2');
  } else {
    h = b('L', 'L', 'left:calc(12px + var(--hub-sa-l,0px));bottom:' + sb) + b('R', 'R', 'left:calc(' + (s + 20) + 'px + var(--hub-sa-l,0px));bottom:' + sb) + b('A', '▲', 'left:calc(' + (s * 0.5 + 16) + 'px + var(--hub-sa-l,0px));bottom:calc(' + (s + 24) + 'px + var(--hub-sa-b,0px));background:rgba(255,93,115,.4)');
    h += b('L2', 'L', 'right:calc(' + (s + 20) + 'px + var(--hub-sa-r,0px));bottom:' + sb, 'p2') + b('R2', 'R', 'right:calc(12px + var(--hub-sa-r,0px));bottom:' + sb, 'p2') + b('A2', '▲', 'right:calc(' + (s * 0.5 + 16) + 'px + var(--hub-sa-r,0px));bottom:calc(' + (s + 24) + 'px + var(--hub-sa-b,0px));background:rgba(63,169,255,.4)', 'p2');
  }
  touchEl.innerHTML = h;
}
// ---------- Đại hội ----------
let mode = 'menu', meet = null, ev = null, tAll = 0;
function startMeet(kind, opt = {}) {
  closeResult();
  const humans = kind === 'duo' ? 2 : 1, lvl = kind === 'champ' ? CHAMPS[opt.lvl || 0] : CHAMPS[1];
  const ath = [];
  for (let i = 0; i < humans; i++) ath.push({ name: humans === 2 ? T('Người ', 'Player ') + (i + 1) : T('Bạn', 'You'), col: kind === 'net' ? NCOL[NET.me] : COLS[i], human: true, pi: i, marks: {}, pts: 0 });
  if (kind === 'net') ath.push({ name: NET.realName(NET.them), col: NCOL[NET.them], human: false, net: true, marks: {}, pts: 0 });
  const nAI = kind === 'net' ? 0 : kind === 'single' ? 3 : humans === 2 ? 2 : 3;
  const r = seeded(Date.now() & 0xffff);
  for (let k = 0; k < nAI; k++) ath.push({ name: RIV[(k * 3 + (opt.lvl || 0)) % RIV.length], col: COLS[2 + k], human: false, sk: clamp((lvl.skill + (r() - 0.5) * 0.18 - k * 0.03) * (1 + (DF.d.ai - 1) * 1.2) + (DF.i === 3 ? 0.04 : 0), 0.2, 1), marks: {}, pts: 0 });
  meet = { kind, lvl: opt.lvl || 0, events: kind === 'single' ? [EVENTS[opt.ev].id] : EVENTS.map((e) => e.id), ei: 0, ath, humans, over: false };
  mode = 'play'; Hub.idle = false; show(null); $('back').hidden = false;
  buildTouch(humans);
  if (kind === 'net') netEvent(); else startEvent();
  Hub.started();
}
function startEvent() {
  const id = meet.events[meet.ei], E = EVENTS.find((e) => e.id === id);
  const humans = meet.ath.filter((a) => a.human);
  if (id === 'sprint' || id === 'hurdles') ev = { id, E, kind: 'run', dist: id === 'sprint' ? 100 : 110, t: -1, phase: 'marks', gunT: meet.kind === 'net' ? 1.0 + 1.2 * meet.rnd() : rand(1.0, 2.2), runners: meet.ath.map((a, lane) => ({ a, lane, x: 0, v: 0, fs: 0, done: false, time: 0, air: 0, knocked: 0, react: null, ph: rand(0, 6), dq: false, vmax: a.human ? 0 : 0 })), hurdles: id === 'hurdles' ? HURDLES.map((x) => ({ x, down: [] })) : [], camX: 0 };
  else ev = { id, E, kind: 'field', queue: humans.flatMap((h) => id === 'high' ? [h] : [h, h]), qi: 0, best: {}, bar: 1.8, fails: 0, att: null, camX: -20 };
  if (ev.kind === 'run') { for (const r of ev.runners) if (!r.a.human) { const m = aiMark(id, r.a.sk); r.target = m; r.vmax = ev.dist / Math.max(6, m - 1.05); } }
  else nextAttempt();
  pl.forEach((p) => { p.taps = []; p.actHit = false; p.tapHit = false; });
  sfx.tone(523, 0.12, 'triangle', 0.08);
}
function nextAttempt() {
  const who = ev.queue[ev.qi];
  if (!who) return finishEvent();
  const id = ev.id;
  ev.att = { who, x: id === 'long' ? -40 : id === 'jav' ? -30 : -14, v: 0, phase: 'ready', t: 0, ph: 0, ang: 0, y: 0, vy: 0, res: null, foul: false };
  pl.forEach((p) => { p.taps = []; p.actHit = false; });
}
const upF = (k) => (meet && meet.kind === 'net' ? 1 : 1 + (P.up[k] || 0) * 0.02); // online: không tính tập luyện cho công bằng
function update(dt) {
  tAll += dt; FX.update(dt); pollPadsIn();
  if (mode !== 'play' || !ev) { demoStep(dt); return; }
  if (ev.kind === 'run') stepRun(dt); else if (!ev.fin) stepField(dt);
  pl.forEach((p) => { p.actHit = false; p.tapHit = false; });
}
// ---------- Môn chạy ----------
function stepRun(dt) {
  const e = ev; e.t += dt;
  if (e.phase === 'marks' && e.t > 1.1) { e.phase = 'set'; e.t = 0; sfx.tone(660, 0.1, 'sine', 0.08); }
  else if (e.phase === 'set') { if (e.t > e.gunT) { e.phase = 'go'; e.t = 0; sfx.noise(0.25, 0.6, 3000, 0.5, 0, 'highpass'); sfx.tone(120, 0.15, 'square', 0.2, 60); FX.flash = 0.25; } }
  for (const r of e.runners) {
    if (r.done || r.dq) { r.v = Math.max(0, r.v - 6 * dt); r.x += r.v * dt; r.ph += r.v * dt * 1.4; continue; }
    if (r.a.human) {
      const i = r.a.pi;
      if (e.phase !== 'go') {
        if (pl[i].tapHit && e.phase === 'set') { r.fs++; e.phase = 'marks'; e.t = 0.2; e.gunT = rand(1.0, 2.2); sfx.tone(200, 0.3, 'square', 0.15); FX.text(ST.W / 2, ST.H * 0.3, T('PHẠM QUY XUẤT PHÁT!', 'FALSE START!'), '#ff6a6a', 28); if (r.fs >= 2) { r.dq = true; r.time = 0; } }
        continue;
      }
      if (r.react == null && pl[i].tapHit) r.react = e.t;
      const tgt = tapSpeed(rate(i), 11.2 * upF('shoe'));
      r.v += clamp(tgt - r.v, -3 * dt, 5.5 * dt);
      if (e.id === 'hurdles' && pl[i].actHit && r.air <= 0) { r.air = 0.52; sfx.whoosh(0.12); }
    } else if (r.a.net) { // đối thủ online: vị trí theo tin nhận được (nội suy nhẹ)
      const o = netRun[meet.ei]; if (o) { r.x += (o.x + o.v * Math.min(0.3, (performance.now() - o.at) / 1000) - r.x) * Math.min(1, dt * 10); r.v = o.v; r.air = o.air; if (o.done && !r.done) { r.done = true; r.time = o.time; } if (o.dq) r.dq = true; }
      r.ph += r.v * dt * 1.4; continue;
    } else {
      if (e.phase !== 'go') continue;
      const tt = e.t - 0.16; r.v = tt > 0 ? r.vmax * (1 - Math.exp(-tt / 0.9)) : 0;
      if (e.id === 'hurdles') { const nh = e.hurdles.find((h) => h.x > r.x && h.x - r.x < r.v * 0.3); if (nh && r.air <= 0) r.air = 0.5; }
    }
    if (r.air > 0) r.air -= dt;
    const px = r.x; r.x += r.v * dt; r.ph += r.v * dt * 1.4;
    for (const h of e.hurdles) if (px < h.x && r.x >= h.x && r.air < 0.08 || (px < h.x && r.x >= h.x && r.air > 0.44)) { if (!h.down.includes(r.lane)) { h.down.push(r.lane); r.knocked++; if (r.a.human) { r.v *= 0.6; sfx.thud(0.3); FX.shake = 6; } } }
    if (r.x >= e.dist && !r.done) { r.done = true; r.time = +(e.t - (e.t - (r.x - e.dist) / Math.max(1, r.v)) * 0 - (r.x - e.dist) / Math.max(1, r.v)).toFixed(2); if (r.a.human) sfx.chord([660, 880], 0.2, 'square', 0.08); }
  }
  if (meet.kind === 'net' && NET.playing) { const me = e.runners[0]; netRunT -= dt; if (netRunT <= 0 || (me.done && !me.sentDone)) { netRunT = 0.07; if (me.done) me.sentDone = true; NET.send({ t: 'rx', i: meet.ei, x: +me.x.toFixed(2), v: +me.v.toFixed(2), air: +Math.max(0, me.air).toFixed(2), done: me.done ? 1 : 0, dq: me.dq ? 1 : 0, time: me.time || 0 }); } }
  // AI dùng đúng thời gian mục tiêu
  const lead = Math.max(...e.runners.filter((r) => r.a.human).map((r) => r.x));
  e.camX = lerp(e.camX, Math.max(...e.runners.map((r) => r.x)) * 0.5 + lead * 0.5, Math.min(1, dt * 3));
  const humansDone = e.runners.filter((r) => r.a.human).every((r) => r.done || r.dq);
  if (humansDone && !e.ending) { e.ending = true; setTimeout(() => { for (const r of e.runners) if (!r.done && !r.dq) r.time = r.a.human ? 0 : r.target; for (const r of e.runners) r.a.marks[e.id] = r.dq ? 0 : r.a.human ? r.time : r.target; finishEvent(); }, 1500); }
  if (e.t > 40 && e.phase === 'go' && !e.ending) { e.ending = true; for (const r of e.runners) { r.a.marks[e.id] = r.done ? (r.a.human ? r.time : r.target) : 0; } finishEvent(); }
}
// ---------- Môn nhảy / ném ----------
function stepField(dt) {
  const e = ev, a = e.att; if (!a) return;
  const i = a.who.pi, id = e.id;
  a.t += dt;
  if (a.phase === 'ready') { if (a.t > 0.8) { a.phase = 'run'; a.t = 0; } return; }
  if (a.phase === 'run') {
    const tgt = tapSpeed(rate(i), 11.2 * upF('shoe'));
    a.v += clamp(tgt - a.v, -2.5 * dt, 5 * dt); a.x += a.v * dt; a.ph += a.v * dt * 1.4;
    if (id === 'high') {
      if (pl[i].actHit) { const q = clamp(1 - Math.abs(a.x - (-0.2)) / 1.6, 0, 1); a.qTake = q; a.phase = 'air'; a.t = 0; a.peakT = 0.42; a.vx = a.v * 0.35; sfx.whoosh(0.15); }
      else if (a.x > 1.2) { a.qTake = 0; a.phase = 'air'; a.t = 0; a.peakT = 0.42; a.vx = a.v * 0.3; }
      return;
    }
    if (pl[i].actHit || a.x > 3) {
      a.foul = a.x > 0; a.phase = 'angle'; a.t = 0; a.ang = 0; a.takeX = a.x;
      if (a.foul && id === 'long') { sfx.tone(200, 0.3, 'square', 0.15); }
    }
    return;
  }
  if (a.phase === 'angle') {
    a.x += a.v * dt * (id === 'jav' ? 0.5 : 0.3); a.ph += a.v * dt; if (id === 'long') a.y = Math.min(0.7, a.t * 2.2);
    a.ang = Math.min(70, a.ang + dt * (id === 'jav' ? 75 : 85));
    if (!pl[i].act || a.ang >= 70) {
      a.phase = 'air'; a.t = 0;
      if (a.x > 0 && id === 'jav') a.foul = true;
      if (id === 'long') { const d = longJump(a.v * 0.97 * (1 + (P.up.jump || 0) * 0.012), a.ang) - Math.max(0, -a.takeX); a.res = a.foul ? 0 : +Math.max(0.5, d).toFixed(2); a.vx = a.v * Math.cos(a.ang * Math.PI / 180) * 0.9; a.vy = a.v * Math.sin(a.ang * Math.PI / 180) * 0.9; a.x0 = a.x; a.y0 = a.y; a.fly = Math.max(1, (a.res > 0 ? a.res : a.x + 3.5) - a.x); a.dur = a.fly / Math.max(1, a.vx); }
      else { const d = javelin(a.v, a.ang, 1 + (P.up.arm || 0) * 0.03); a.res = a.foul ? 0 : +d.toFixed(2); a.jx = a.x; a.jy = 1.9; const vt = 30; a.jvx = vt * Math.cos(a.ang * Math.PI / 180); a.jvy = vt * Math.sin(a.ang * Math.PI / 180); a.jdist = d; a.jT = 0; sfx.whoosh(0.25); }
    }
    return;
  }
  if (a.phase === 'air') {
    if (id === 'long') {
      const k = Math.min(1, a.t / a.dur); a.x = a.x0 + a.fly * k; a.y = Math.sin(k * Math.PI) * a.fly * 0.16 + (a.y0 || 0) * (1 - k); a.ph += dt * 4;
      if (k >= 1) { a.phase = 'land'; a.t = 0; FX.burst(0, 0, 1, '#000', 1, 0.01); landFx(a.x); }
    } else if (id === 'jav') {
      a.v = Math.max(0, a.v - 8 * dt); a.x += a.v * dt;
      a.jT += dt; const k = a.jdist / Math.max(1, a.jvx * 2 * a.jvy / 9.81); a.jx += a.jvx * dt * k; a.jvy -= 9.81 * dt; a.jy += a.jvy * dt * k;
      if (a.jy <= 0) { a.jy = 0; a.phase = 'land'; a.t = 0; sfx.thud(0.2); }
    } else {
      a.x += a.vx * dt; const k = a.t / (a.peakT * 2); a.y = Math.sin(Math.min(1, k) * Math.PI) * 2.3;
      if (pl[i].actHit && a.qArch == null) { a.qArch = clamp(1 - Math.abs(a.t - a.peakT) / 0.2, 0, 1); sfx.tone(700, 0.08, 'triangle', 0.08); }
      if (k >= 1) {
        const hgt = highJump(a.v, a.qTake, a.qArch || 0) * (1 + (P.up.jump || 0) * 0.008);
        a.cleared = hgt >= e.bar; a.res = a.cleared ? e.bar : 0; a.phase = 'land'; a.t = 0;
        if (!a.cleared) { sfx.thud(0.3); FX.shake = 5; } else { sfx.cheer(0.2); }
      }
    }
    return;
  }
  if (a.phase === 'land' && a.t > 1.6) {
    const who = a.who, prev = who.marks[id] || 0;
    if (id === 'high') {
      if (a.cleared) { who.marks[id] = Math.max(prev, e.bar); e.bar = +(e.bar + 0.06).toFixed(2); e.fails = 0; FX.text(ST.W / 2, ST.H * 0.3, T('QUA XÀ!', 'CLEARED!'), '#7dffb0', 32); }
      else { e.fails++; FX.text(ST.W / 2, ST.H * 0.3, T('RƠI XÀ', 'KNOCKED'), '#ff8a8a', 30); if (e.fails >= 2) { e.qi++; e.bar = 1.8; e.fails = 0; } }
    } else { if (a.res > prev) who.marks[id] = a.res; else if (!(prev > 0)) who.marks[id] = 0; e.qi++; }
    nextAttempt();
  }
}
function landFx(x) { sfx.noise(0.3, 0.3, 700, 0.6); sfx.cheer(0.15); FX.shake = 3; }
// ---------- Kết thúc môn ----------
async function finishEvent() {
  const e = ev, id = e.id, E = e.E;
  if (!e || e.fin) return; e.fin = true;
  if (meet.kind === 'net') { // gửi thành tích của mình, chờ thành tích đối thủ
    const mine = meet.ath[0].marks[id] || 0, opp = meet.ath[1], ei = meet.ei; sentMarks[ei] = mine; NET.send({ t: 'mk', i: ei, m: mine });
    if (netMarks[ei] == null) { NET.say(T('Chờ ', 'Waiting for ') + opp.name + '…'); await new Promise((res) => { netWait = res; }); NET.say(''); }
    if (!meet || meet.kind !== 'net' || ev !== e) return;
    opp.marks[id] = netMarks[ei] || 0;
  }
  for (const a of meet.ath) { if (!a.human && !a.net) a.marks[id] = aiMark(id, a.sk); if (a.marks[id] == null) a.marks[id] = 0; a.pts += points(id, a.marks[id]); }
  ev = null;
  const humans = meet.ath.filter((a) => a.human);
  for (const h of humans) {
    const v = h.marks[id]; if (!(v > 0)) continue;
    const better = P.rec[id] == null || (E.lower ? v < P.rec[id] : v > P.rec[id]); if (better) P.rec[id] = v;
    const tr = tierOf(E, v); if (tr > (P.tier[id] || 0)) P.tier[id] = tr;
    if (id === 'sprint' && v < 11) ach('sub11'); if (id === 'sprint' && v < 10) ach('sub10'); if (id === 'long' && v >= 8) ach('long8'); if (id === 'jav' && v >= 80) ach('jav80'); if (id === 'high' && v >= 2.2) ach('high220');
    if (EVENTS.every((q) => (P.tier[q.id] || 0) >= 3)) ach('allgold');
  }
  if (id === 'hurdles' && meet.lastRunners) { /* */ }
  P.coins += humans.reduce((s, h) => s + Math.round(points(id, h.marks[id]) / 12), 0); P.save();
  const order = meet.ath.slice().sort((a, b) => (E.lower ? ((a.marks[id] || 99) - (b.marks[id] || 99)) : (b.marks[id] || 0) - (a.marks[id] || 0)));
  const rows = order.map((a, k) => [(k + 1) + '. ' + a.name + (a.human ? ' ★' : ''), fmtMark(id, a.marks[id]) + ' · ' + points(id, a.marks[id])]);
  meet.ei++;
  const last = meet.ei >= meet.events.length;
  if (meet.kind === 'single') {
    const h = humans[0], v = h.marks[id], tr = tierOf(E, v);
    const res = await result({ kicker: evName(E), title: !(v > 0) ? T('Không có thành tích', 'No mark') : [T('Cố lên!', 'Keep at it!'), T('Mốc đồng!', 'Bronze mark!'), T('Mốc bạc!', 'Silver mark!'), T('Mốc vàng!', 'Gold mark!')][tr], stars: tr, big: fmtMark(id, v), rows: [[T('Kỷ lục', 'Record'), fmtMark(id, P.rec[id])], [T('Mốc vàng', 'Gold mark'), fmtMark(id, E.tiers[2])]], win: tr > 0, buttons: [{ id: 'again', label: T('Thi lại', 'Again'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return res === 'again' ? startMeet('single', { ev: P.ev }) : toMenu();
  }
  const res = await result({ kicker: evName(E) + ' · ' + T('Môn ', 'Event ') + meet.ei + '/' + meet.events.length, title: T('Kết quả', 'Results'), rows, buttons: [{ id: 'go', label: last ? T('Tổng kết ▶', 'Final standings ▶') : T('Môn tiếp: ', 'Next: ') + evName(EVENTS.find((q) => q.id === meet.events[meet.ei])) + ' ▶', primary: true }, { id: 'menu', label: 'Menu' }] });
  if (res !== 'go') { if (meet && meet.kind === 'net') NET.leave(); return toMenu(); }
  if (!last) return meet.kind === 'net' ? netEvent() : startEvent();
  return finishMeet();
}
async function finishMeet() {
  meet.over = true;
  if (meet.kind === 'net') { const a = meet.ath; NET.done({ s: a[0].pts, m: EVENTS.map((q) => a[0].marks[q.id] || 0) }); return; }
  const order = meet.ath.slice().sort((a, b) => b.pts - a.pts), humans = meet.ath.filter((a) => a.human);
  const rows = order.map((a, k) => [(k + 1) + '. ' + a.name + (a.human ? ' ★' : ''), fmt(a.pts) + T(' điểm', ' pts')]);
  if (meet.kind === 'duo') {
    ach('duo'); const w = humans[0].pts >= humans[1].pts ? 0 : 1;
    const res = await result({ kicker: T('2 người', '2 players'), title: humans[w].name + T(' vô địch!', ' wins!'), rows, win: true, buttons: [{ id: 'again', label: T('Đấu lại', 'Rematch'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return res === 'again' ? startMeet('duo') : toMenu();
  }
  const me = humans[0], rk = order.indexOf(me) + 1, medal = rk <= 3 ? rk : 0;
  const coins = Math.round([100, 900, 600, 400][medal] * (1 + meet.lvl * 0.5) * DF.d.sc);
  P.coins += Math.round(coins);
  const old = P.champ[meet.lvl] || 9; if (rk < old) P.champ[meet.lvl] = rk;
  if (rk === 1) { ach('champ'); if (meet.lvl === 2) ach('world'); }
  if (me.pts > P.best) P.best = me.pts; P.save();
  Hub.saveScore(me.pts, { mode: 'champ' });
  const res = await result({ kicker: T('Đại hội ', 'Championship: ') + T(CHAMPS[meet.lvl].name, CHAMPS[meet.lvl].name_en), title: medal ? [T('HUY CHƯƠNG VÀNG!', 'GOLD MEDAL!'), T('Huy chương bạc!', 'Silver medal!'), T('Huy chương đồng!', 'Bronze medal!')][medal - 1] : T('Hạng ', 'Place ') + rk, stars: medal ? 4 - medal : 0, big: fmt(me.pts), rows, coins: Math.round(coins), win: medal > 0, buttons: rk === 1 && meet.lvl < CHAMPS.length - 1 ? [{ id: 'next', label: T('Đại hội tiếp ▶', 'Next championship ▶'), primary: true }, { id: 'again', label: T('Thi lại', 'Again') }, { id: 'menu', label: 'Menu' }] : [{ id: 'again', label: T('Thi lại', 'Again'), primary: true }, { id: 'menu', label: 'Menu' }] });
  if (res === 'next') return startMeet('champ', { lvl: meet.lvl + 1 });
  return res === 'again' ? startMeet('champ', { lvl: meet.lvl }) : toMenu();
}
// ---------- Màn chờ ----------
let demo = { x: 0, ph: 0 };
function demoStep(dt) { demo.x += 9 * dt; demo.ph += 9 * dt * 1.4; if (demo.x > 120) demo.x = -10; }
// ---------- Vẽ ----------
const bgC = {};
function stands(w, h) {
  const k = w + 'x' + h; if (bgC[k]) return bgC[k]; for (const q in bgC) delete bgC[q];
  const r = seeded(4);
  return (bgC[k] = sprite(w * 2, h, (c) => {
    const W = w * 2, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa0e8'); g.addColorStop(1, '#bfe0ff'); c.fillStyle = g; c.fillRect(0, 0, W, h);
    c.fillStyle = '#2a3150'; c.fillRect(0, h * 0.12, W, h * 0.88);
    for (let row = 0; row < 14; row++) { const y = h * 0.16 + row * h * 0.05; c.fillStyle = row % 2 ? '#323a5e' : '#2c3456'; c.fillRect(0, y, W, h * 0.05); for (let x = 4; x < W; x += 9) { if (r() < 0.12) continue; c.fillStyle = COLS[Math.floor(r() * 6)]; c.globalAlpha = 0.75; c.beginPath(); c.arc(x + r() * 3, y + h * 0.03, 3.2, 0, TAU); c.fill(); c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(x + r() * 3, y + h * 0.012, 2.2, 0, TAU); c.fill(); c.globalAlpha = 1; } }
    c.fillStyle = '#ff5d73'; c.fillRect(0, h * 0.86, W, h * 0.04); c.fillStyle = '#fff'; c.font = '900 ' + Math.round(h * 0.03) + 'px system-ui,sans-serif'; for (let x = 40; x < W; x += 260) c.fillText('ĐẠI HỘI ★ 2026', x, h * 0.885);
    for (let x = 60; x < W; x += 420) { c.fillStyle = '#555'; c.fillRect(x, 0, 6, h * 0.14); c.fillStyle = '#fffbe0'; c.fillRect(x - 24, 0, 54, h * 0.03); }
  }));
}
function drawAthlete(c, x, y, s, col, pose, ph, extra = {}) {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round'; c.lineJoin = 'round';
  const skin = '#e0a878', sh = Math.sin(ph), ch = Math.cos(ph);
  let hip = [0, -0.95], neck = [0.12, -1.48], lean = 0.18;
  const limb = (a, b, cc, w) => { c.strokeStyle = cc; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); };
  const leg = (th, kn, cc) => { const k = [hip[0] + Math.sin(th) * 0.45, hip[1] + Math.cos(th) * 0.45], f = [k[0] + Math.sin(th - kn) * 0.48, k[1] + Math.cos(th - kn) * 0.48]; limb(hip, k, cc, 0.17); limb(k, f, skin, 0.13); c.fillStyle = '#f4f4f4'; c.beginPath(); c.ellipse(f[0] + 0.06, f[1] + 0.02, 0.1, 0.05, 0, 0, TAU); c.fill(); };
  const arm = (th, el) => { const e2 = [neck[0] + Math.sin(th) * 0.3, neck[1] + 0.05 + Math.cos(th) * 0.3], h = [e2[0] + Math.sin(th + el) * 0.28, e2[1] + Math.cos(th + el) * 0.28]; limb([neck[0], neck[1] + 0.06], e2, col, 0.12); limb(e2, h, skin, 0.1); };
  if (pose === 'crouch') { hip = [0, -0.6]; neck = [0.45, -0.75]; leg(-0.9, -1.6, '#20242e'); leg(0.4, -2.2, '#20242e'); arm(0.2, 0); arm(-0.1, 0); }
  else if (pose === 'set') { hip = [0, -0.85]; neck = [0.45, -0.85]; leg(-0.6, -1.4, '#20242e'); leg(0.5, -2.0, '#20242e'); arm(0.1, 0); arm(-0.05, 0); }
  else if (pose === 'run') { neck = [0.14 + lean * 0.3, -1.48]; leg(sh * 0.9, 0.2 + Math.max(0, ch) * 1.4, '#20242e'); leg(-sh * 0.9, 0.2 + Math.max(0, -ch) * 1.4, '#1a1d26'); arm(-sh * 1.1 + Math.PI, -1.2); arm(sh * 1.1 + Math.PI, -1.2); }
  else if (pose === 'hurdle') { neck = [0.4, -1.35]; leg(1.5, 0, '#20242e'); leg(-1.1, 1.4, '#1a1d26'); arm(Math.PI - 1.6, 0); arm(Math.PI + 0.8, -0.8); }
  else if (pose === 'fly') { hip = [0, -1.0]; neck = [0.2, -1.55]; leg(1.0 + sh * 0.4, 0.6, '#20242e'); leg(0.6 - sh * 0.4, 0.9, '#1a1d26'); arm(Math.PI - 2.2 + sh, -0.3); arm(Math.PI - 1.4 - sh, -0.3); }
  else if (pose === 'sit') { hip = [0, -0.35]; neck = [0.25, -0.85]; leg(1.4, 0.2, '#20242e'); leg(1.6, 0.4, '#1a1d26'); arm(Math.PI - 2.4, 0); arm(Math.PI - 2.0, 0); }
  else if (pose === 'throw') { neck = [-0.05, -1.48]; leg(sh * 0.6, 0.6, '#20242e'); leg(-sh * 0.6, 0.6, '#1a1d26'); arm(Math.PI * 0.5 + (extra.arm || 0), -0.4); arm(Math.PI - 0.6, -0.8); }
  else if (pose === 'flop') { c.rotate(-Math.PI / 2 - (extra.arch || 0)); hip = [0, -0.95]; leg(0.4, 1.2, '#20242e'); leg(0.6, 1.4, '#1a1d26'); arm(Math.PI + 0.6, 0); arm(Math.PI + 0.9, 0); }
  else { leg(0.05, 0.05, '#20242e'); leg(-0.05, 0.05, '#1a1d26'); arm(0.2, 0.1); arm(-0.2, 0.1); }
  // thân & đầu
  c.strokeStyle = col; c.lineWidth = 0.26; c.beginPath(); c.moveTo(hip[0], hip[1]); c.lineTo(neck[0], neck[1]); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.06; c.beginPath(); c.moveTo(lerp(hip[0], neck[0], 0.35) - 0.06, lerp(hip[1], neck[1], 0.35)); c.lineTo(lerp(hip[0], neck[0], 0.55) + 0.06, lerp(hip[1], neck[1], 0.55)); c.stroke();
  c.fillStyle = skin; c.beginPath(); c.arc(neck[0] + 0.07, neck[1] - 0.16, 0.13, 0, TAU); c.fill();
  c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(neck[0] + 0.04, neck[1] - 0.2, 0.12, Math.PI * 0.9, TAU * 1.02); c.fill();
  c.restore();
}
function render() {
  const c = ST.ctx, W = ST.W, H = ST.H; ST.reset();
  const ppm = clamp(ST.portrait ? Math.min(W / 13, H / 15) : Math.min(W / 22, H / 9), 16, 60);
  const camX = mode === 'play' && ev ? (ev.kind === 'run' ? ev.camX : fieldCam()) : demo.x;
  const groundY = H * (ST.portrait ? 0.62 : 0.66);
  // khán đài
  const sd = stands(Math.ceil(W), Math.ceil(groundY - 30 * (ppm / 30)));
  const off = ((camX * ppm * 0.35) % (sd.w / 2) + sd.w / 2) % (sd.w / 2);
  c.drawImage(sd, -off, 0, sd.w, sd.h); c.drawImage(sd, sd.w - off, 0, sd.w, sd.h);
  c.fillStyle = '#3aa65a'; c.fillRect(0, sd.h, W, H);
  const [ox, oy] = FX.offset(); c.save(); c.translate(ox, oy);
  const X = (wx, lane = 0) => W * 0.34 + (wx - camX) * ppm + lane * ppm * 0.25;
  // cỏ cắt sọc + vạch sân trong
  { const gy0 = sd.h, k0 = Math.floor((camX - W * 0.34 / ppm) / 4) - 1; c.fillStyle = 'rgba(255,255,255,.06)'; for (let k = k0; k < k0 + W / ppm / 4 + 3; k++) { if (k & 1) continue; const x0 = X(k * 4); c.beginPath(); c.moveTo(x0, gy0); c.lineTo(x0 + 4 * ppm, gy0); c.lineTo(x0 + 4 * ppm + (H - gy0) * 0.35, H); c.lineTo(x0 + (H - gy0) * 0.35, H); c.fill(); }
    const g2 = c.createLinearGradient(0, gy0, 0, H); g2.addColorStop(0, 'rgba(0,0,0,.12)'); g2.addColorStop(0.25, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,30,0,.25)'); c.fillStyle = g2; c.fillRect(0, gy0, W, H - gy0); }
  if (mode === 'play' && ev && ev.kind === 'run') drawTrack(c, W, H, ppm, X, groundY);
  else if (mode === 'play' && ev && ev.kind === 'field') drawField(c, W, H, ppm, X, groundY);
  else { drawTrackBase(c, W, ppm, X, groundY, 4, 100); for (let k = 0; k < 3; k++) drawAthlete(c, X(demo.x - k * 2.5, k), groundY + k * ppm * 0.9 - ppm * 0.3, ppm, COLS[k], 'run', demo.ph + k); }
  FX.draw(c); c.restore();
  if (mode === 'play') hud(c, W, H, ppm);
  FX.drawText(c);
  if (FX.flash) { c.fillStyle = 'rgba(255,255,255,' + FX.flash * 0.5 + ')'; c.fillRect(0, 0, W, H); }
}
function drawTrackBase(c, W, ppm, X, gy, lanes, dist) {
  const lh = ppm * 0.9, top = gy - lh * 0.8;
  c.fillStyle = '#c8553a'; c.fillRect(0, top, W, lh * lanes + lh * 0.4);
  c.fillStyle = 'rgba(255,255,255,.05)'; for (let k = 0; k < lanes; k += 2) c.fillRect(0, top + k * lh, W, lh);
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; for (let k = 0; k <= lanes; k++) { c.beginPath(); c.moveTo(0, top + k * lh); c.lineTo(W, top + k * lh); c.stroke(); }
  for (let m = 0; m <= dist; m += 10) { const x = X(m); if (x < -40 || x > W + 40) continue; c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(x, top); c.lineTo(x + lh * lanes * 0.28, top + lh * lanes); c.stroke(); txt(c, m + 'm', x + 4, top - 10, 11, 'rgba(255,255,255,.8)', 'left', 800, false); }
  const fx0 = X(dist); c.fillStyle = '#fff'; c.save(); c.beginPath(); c.moveTo(fx0, top); c.lineTo(fx0 + 8, top); c.lineTo(fx0 + 8 + lh * lanes * 0.28, top + lh * lanes); c.lineTo(fx0 + lh * lanes * 0.28, top + lh * lanes); c.fill(); c.restore();
  c.fillStyle = '#e8e8e8'; c.fillRect(0, top + lh * lanes + lh * 0.4, W, 6);
}
function drawTrack(c, W, H, ppm, X, gy) {
  const e = ev, lanes = e.runners.length, lh = ppm * 0.9, top = gy - lh * 0.8;
  drawTrackBase(c, W, ppm, X, gy, lanes, e.dist);
  for (const r of e.runners) {
    const y = top + (r.lane + 0.85) * lh;
    for (const h of e.hurdles) { const x = X(h.x, r.lane); if (x < -50 || x > W + 50) continue; const dn = h.down.includes(r.lane); c.strokeStyle = '#eee'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (dn ? 18 : 2), y - (dn ? 6 : ppm * 0.9)); c.stroke(); c.fillStyle = dn ? '#888' : '#fff'; c.fillRect(x - 4 + (dn ? 14 : 0), y - (dn ? 8 : ppm * 0.95), 10, dn ? 4 : ppm * 0.12); c.fillStyle = '#222'; c.fillRect(x - 4 + (dn ? 14 : 0), y - (dn ? 8 : ppm * 0.95) + 2, 10, 2); }
    const x = X(r.x, r.lane), airH = r.air > 0 ? Math.sin((0.52 - r.air) / 0.52 * Math.PI) * ppm * 0.75 : 0;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y, ppm * 0.35, ppm * 0.08, 0, 0, TAU); c.fill();
    const pose = e.phase === 'marks' ? 'crouch' : e.phase === 'set' ? 'set' : r.dq ? 'idle' : r.air > 0 ? 'hurdle' : r.v < 0.5 && !r.done ? 'set' : r.done && r.v < 1 ? 'idle' : 'run';
    drawAthlete(c, x, y - airH, ppm, r.a.col, pose, r.ph);
    if (r.a.human || r.a.net) txt(c, r.a.name, x, y - ppm * 2.1 - airH, 12, r.a.col, 'center', 900);
  }
}
function fieldCam() { const a = ev.att; if (!a) return ev.camX; const id = ev.id; let t = a.x; if (id === 'jav' && a.jx != null && (a.phase === 'air' || a.phase === 'land')) t = a.jx - 6; ev.camX = lerp(ev.camX, t, 0.08); return ev.camX; }
function drawField(c, W, H, ppm, X, gy) {
  const e = ev, a = e.att, id = e.id;
  c.fillStyle = '#c8553a'; c.fillRect(0, gy - ppm * 0.5, W, ppm * 0.9);
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy - ppm * 0.5); c.lineTo(W, gy - ppm * 0.5); c.moveTo(0, gy + ppm * 0.4); c.lineTo(W, gy + ppm * 0.4); c.stroke();
  if (id === 'long') {
    const p0 = X(1), p1 = X(10); c.fillStyle = '#e8cf8a'; c.fillRect(p0, gy - ppm * 0.5, p1 - p0, ppm * 0.9);
    for (let m = 1; m <= 9; m++) { const x = X(m); c.fillStyle = 'rgba(120,90,40,.5)'; c.fillRect(x, gy + ppm * 0.42, 2, 8); txt(c, m + 'm', x, gy + ppm * 0.4 + 18, 10, '#fff', 'center', 800, false); }
    c.fillStyle = '#fff'; c.fillRect(X(-0.2), gy - ppm * 0.5, 0.2 * ppm, ppm * 0.9); c.fillStyle = '#e04a3a'; c.fillRect(X(0), gy - ppm * 0.5, 3, ppm * 0.9);
    if (a && a.phase === 'land' && a.res > 0) { const x = X(a.x); c.fillStyle = '#c9a85a'; c.beginPath(); c.ellipse(x, gy, ppm * 0.4, ppm * 0.12, 0, 0, TAU); c.fill(); }
  } else if (id === 'jav') {
    c.fillStyle = '#3aa65a'; c.fillRect(X(0), gy - ppm * 0.5, W, ppm * 0.9);
    for (let m = 10; m <= 100; m += 10) { const x = X(m); if (x < -40 || x > W + 40) continue; c.strokeStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.moveTo(x, gy - ppm * 0.5); c.lineTo(x + 6, gy + ppm * 0.4); c.stroke(); txt(c, m + 'm', x, gy + ppm * 0.4 + 16, 11, '#fff', 'center', 800, false); }
    c.fillStyle = '#fff'; c.fillRect(X(0) - 2, gy - ppm * 0.5, 4, ppm * 0.9);
    if (P.rec.jav) { const x = X(P.rec.jav); c.fillStyle = '#ffd23f'; c.fillRect(x - 1, gy - ppm * 1.6, 3, ppm * 1.2); txt(c, '★', x, gy - ppm * 1.7, 14, '#ffd23f', 'center', 900, false); }
  } else {
    const bx = X(0.6); c.fillStyle = '#3a6ad0'; c.beginPath(); c.roundRect(bx - ppm * 0.2, gy - ppm * 0.9, ppm * 2.6, ppm * 0.7, 6); c.fill(); c.fillStyle = '#5a8ae8'; c.fillRect(bx - ppm * 0.2, gy - ppm * 0.9, ppm * 2.6, ppm * 0.12);
    const barY = gy - e.bar * ppm, knocked = a && a.phase === 'land' && !a.cleared;
    c.fillStyle = '#ddd'; c.fillRect(bx - 2, barY - 6, 4, gy - barY + 6); c.fillRect(bx + ppm * 0.9, barY - 6, 4, gy - barY + 6);
    c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); if (knocked) { c.moveTo(bx, barY + ppm * 0.9); c.lineTo(bx + ppm * 1.0, gy - ppm * 0.92); } else { c.moveTo(bx, barY); c.lineTo(bx + ppm * 0.95, barY); } c.stroke();
    txt(c, e.bar.toFixed(2) + ' m', bx + ppm * 0.45, barY - 18, 14, '#fff', 'center', 900);
    c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(X(-0.2), gy - ppm * 0.5, 3, ppm * 0.9);
  }
  if (!a) return;
  const x = X(a.x), y = gy - a.y * ppm;
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, gy, ppm * 0.35, ppm * 0.08, 0, 0, TAU); c.fill();
  let pose = a.phase === 'ready' ? 'idle' : a.phase === 'run' ? (a.v < 0.3 ? 'idle' : 'run') : 'run';
  if (id === 'long' && (a.phase === 'air' || a.phase === 'angle')) pose = 'fly'; if (id === 'long' && a.phase === 'land') pose = a.res > 0 ? 'sit' : 'idle';
  if (id === 'jav' && (a.phase === 'angle')) pose = 'throw'; if (id === 'jav' && a.phase !== 'run' && a.phase !== 'ready' && a.phase !== 'angle') pose = a.v > 0.5 ? 'run' : 'idle';
  if (id === 'high' && (a.phase === 'air' || a.phase === 'land')) pose = 'flop';
  drawAthlete(c, x, id === 'high' && pose === 'flop' ? gy - (a.phase === 'land' ? 0.8 : a.y + 0.6) * ppm : y, ppm, a.who.col, pose, a.ph, { arm: a.phase === 'angle' ? -a.ang / 60 : 0, arch: a.qArch ? a.qArch * 0.4 : 0 });
  // lao
  if (id === 'jav') {
    let jx, jy, ang;
    if (a.jx != null) { jx = X(a.jx); jy = gy - a.jy * ppm; ang = a.phase === 'land' ? 0.5 : -Math.atan2(a.jvy, a.jvx); }
    else { jx = x - ppm * 0.1; jy = y - ppm * 1.55; ang = -(a.phase === 'angle' ? a.ang : 10) * Math.PI / 180; }
    c.save(); c.translate(jx, jy); c.rotate(ang); c.strokeStyle = '#e8e8e8'; c.lineWidth = 3; c.beginPath(); c.moveTo(-ppm * 1.2, 0); c.lineTo(ppm * 1.2, 0); c.stroke(); c.strokeStyle = '#d0283a'; c.beginPath(); c.moveTo(-ppm * 0.1, 0); c.lineTo(ppm * 0.2, 0); c.stroke(); c.restore();
  }
}
function hud(c, W, H, ppm) {
  const u = clamp(Math.min(W, H) / 420, 0.75, 1.4), sa = Hub.safe || { t: 0, l: 0, r: 0 }, top = 10 + sa.t, left = 62 + sa.l;
  const e = ev; if (!e) return;
  pill(c, left, top, 190 * u, 54 * u);
  txt(c, evName(e.E), left + 12 * u, top + 20 * u, 16 * u, '#fff', 'left', 900);
  txt(c, meet.kind === 'single' ? T('Từng môn', 'Single event') : T('Môn ', 'Event ') + (meet.ei + 1) + '/' + meet.events.length, left + 12 * u, top + 40 * u, 11 * u, '#aeb6e6', 'left', 700, false);
  const msg = (s, col = '#fff', y = H * 0.2, sz = 20) => txt(c, s, W / 2, y, sz * u, col, 'center', 900);
  if (e.kind === 'run') {
    if (e.phase === 'marks') msg(T('Vào chỗ…', 'On your marks…'));
    else if (e.phase === 'set') msg(T('Sẵn sàng…', 'Set…'), '#ffd36b');
    else { txt(c, Math.max(0, e.t).toFixed(2), W - 16 - sa.r, top + 26 * u, 28 * u, '#fff', 'right', 900); if (e.t < 0.8) msg(T('CHẠY!', 'GO!'), '#7dffb0', H * 0.2, 44); }
    e.runners.filter((r) => r.a.human).forEach((r, k) => { const by = H - (Hub.isTouch ? 130 : 40) * u - k * 22 * u; speedBar(c, W / 2 - 100 * u, by, 200 * u, 10 * u, r.v / 11.2, r.a.col); if (r.done) msg(r.a.name + ': ' + r.time.toFixed(2) + ' s', r.a.col, H * 0.3 + k * 30 * u, 22); if (r.dq) msg(r.a.name + ': ' + T('BỊ LOẠI', 'DISQUALIFIED'), '#ff6a6a', H * 0.3 + k * 30 * u, 20); });
    if (e.phase === 'go' && e.t < 3) msg(Hub.isTouch ? T('Bấm L – R luân phiên thật nhanh!', 'Tap L – R alternately, fast!') : T('Bấm ← → (A D) luân phiên thật nhanh!', 'Alternate ← → (A D) fast!'), '#dfe6ff', H * 0.27, 15);
    if (e.id === 'hurdles' && e.phase === 'go' && e.t < 4) msg(T('▲ để bật qua rào', '▲ to clear hurdles'), '#ffd36b', H * 0.33, 15);
  } else {
    const a = e.att; if (!a) return;
    txt(c, a.who.name + (e.id === 'high' ? ' · ' + T('xà ', 'bar ') + e.bar.toFixed(2) + ' m · ' + T('hỏng ', 'fails ') + e.fails + '/2' : ' · ' + T('lượt ', 'try ') + (e.queue.slice(0, e.qi + 1).filter((q) => q === a.who).length) + '/2'), W - 16 - sa.r, top + 20 * u, 13 * u, a.who.col, 'right', 900);
    const best = a.who.marks[e.id]; if (best > 0) txt(c, T('Tốt nhất ', 'Best ') + fmtMark(e.id, best), W - 16 - sa.r, top + 40 * u, 12 * u, '#dfe6ff', 'right', 700, false);
    if (a.phase === 'ready') msg(T('Chuẩn bị…', 'Get ready…'));
    if (a.phase === 'run') { speedBar(c, W / 2 - 100 * u, H - (Hub.isTouch ? 130 : 40) * u, 200 * u, 10 * u, a.v / 11.2, a.who.col, e.id === 'high' ? [6.4 / 11.2, 8 / 11.2] : null); msg(e.id === 'long' ? T('Chạy đà – ▲ ngay trước ván giậm', 'Run up – ▲ just before the board') : e.id === 'jav' ? T('Chạy đà – giữ ▲ trước vạch để ném', 'Run up – hold ▲ before the line') : T('Giữ tốc độ vùng xanh – ▲ ở vạch giậm', 'Keep speed in the green – ▲ at the mark'), '#dfe6ff', H * 0.2, 15); }
    if (a.phase === 'angle') { angleGauge(c, W / 2, H * 0.36, 60 * u, a.ang, e.id === 'jav' ? [33, 41] : [32, 40]); msg(T('Thả ▲ ở góc đẹp!', 'Release ▲ at a good angle!'), '#ffd36b', H * 0.2, 17); if (a.foul) msg(T('PHẠM QUY!', 'FOUL!'), '#ff6a6a', H * 0.12, 26); }
    if (a.phase === 'air' && e.id === 'high') msg(T('▲ ở đỉnh để ưỡn người!', '▲ at the peak to arch!'), '#ffd36b', H * 0.2, 17);
    if (a.phase === 'land' && e.id !== 'high') msg(a.res > 0 ? fmtMark(e.id, a.res) : T('PHẠM QUY', 'FOUL'), a.res > 0 ? '#fff' : '#ff6a6a', H * 0.2, 40);
  }
}
function speedBar(c, x, y, w, h, f, col, zone) { pill(c, x, y, w, h); if (zone) { c.fillStyle = 'rgba(47,208,122,.5)'; c.fillRect(x + w * zone[0], y, w * (zone[1] - zone[0]), h); } c.fillStyle = col; c.beginPath(); c.roundRect(x, y, Math.max(h, w * clamp(f, 0, 1)), h, h / 2); c.fill(); }
function angleGauge(c, x, y, r, ang, zone) {
  c.save(); c.translate(x, y); pill(c, -r - 12, -r - 12, r * 2 + 24, r + 30, 'rgba(8,10,26,.55)');
  const A = (d) => -d * Math.PI / 180;
  c.lineWidth = 10; c.strokeStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(0, 0, r, A(70), A(0)); c.stroke();
  c.strokeStyle = '#2fd07a'; c.beginPath(); c.arc(0, 0, r, A(zone[1]), A(zone[0])); c.stroke();
  c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(A(ang)) * (r + 6), Math.sin(A(ang)) * (r + 6)); c.stroke();
  txt(c, Math.round(ang) + '°', -r + 10, 8, 14, '#fff', 'left', 900); c.restore();
}
// ---------- Menu ----------
const TABS = [['champ', 'Đại hội', 'Championship'], ['single', 'Từng môn', 'Single event'], ['duo', '2 người', '2 players']].concat(Hub.net && Hub.net.supported ? [['net', '🌐 Online', '🌐 Online']] : []).concat([['shop', 'Tập luyện', 'Training']]);
const champOpen = (l) => l === 0 || P.champ[l - 1] === 1;
function menu() {
  mode = 'menu'; Hub.idle = true; show('menu'); $('back').hidden = true; touchEl.hidden = true;
  $('logo').textContent = T('ĐẠI HỘI ĐIỀN KINH', 'TRACK DAY');
  $('tag').textContent = T('Chạy, nhảy, ném – 5 môn, giành huy chương vàng!', 'Run, jump, throw – 5 events, go for gold!');
  const stars = EVENTS.reduce((s, e) => s + (P.tier[e.id] || 0), 0);
  $('chips').innerHTML = '<span class="k-chip">' + coinSvg + fmt(P.coins) + '</span><span class="k-chip">★ ' + stars + '/15</span><span class="k-chip">🏅 ' + fmt(P.best) + '</span>';
  $('tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" aria-pressed="' + (P.tab === t[0]) + '">' + T(t[1], t[2]) + '</button>').join('');
  let h = '';
  if (P.tab === 'champ') {
    h += '<div class="k-grid">' + CHAMPS.map((ch, i) => '<button class="k-card" data-lvl="' + i + '"' + (champOpen(i) ? '' : ' disabled') + '><span class="k-n">' + T('CẤP ', 'TIER ') + (i + 1) + '</span><b>' + T('Đại hội ', '') + esc(T(ch.name, ch.name_en)) + T('', ' Games') + '</b><small>' + (champOpen(i) ? (P.champ[i] ? T('Tốt nhất: hạng ', 'Best: place ') + P.champ[i] + ' ' + (['', '🥇', '🥈', '🥉'][P.champ[i]] || '') : T('5 môn · 3 đối thủ', '5 events · 3 rivals')) : '🔒 ' + T('vô địch cấp trước', 'win previous tier')) + '</small></button>').join('') + '</div>';
    h += DF.html(T('đối thủ máy', 'CPU rivals'));
    h += '<p class="k-note" style="margin-top:8px">' + T('Thi lần lượt 5 môn, cộng điểm theo thành tích. Vô địch để mở cấp đại hội tiếp theo.', 'Five events in a row, points by performance. Win to unlock the next tier.') + '</p>';
  } else if (P.tab === 'single' || P.tab === 'duo') {
    if (P.tab === 'single') h += '<div class="k-grid">' + EVENTS.map((e, i) => '<button class="k-card" data-ev="' + i + '" aria-pressed="' + (i === P.ev) + '"><span class="k-n">' + T('MÔN ', 'EVENT ') + (i + 1) + '</span><b>' + esc(evName(e)) + '</b><small>' + T('Kỷ lục ', 'Record ') + (P.rec[e.id] != null ? fmtMark(e.id, P.rec[e.id]) : '–') + '</small>' + starsHtml(P.tier[e.id] || 0) + '</button>').join('') + '</div><div class="k-row k-gorow"><button class="k-go" data-go="single">' + T('▶ THI ĐẤU', '▶ COMPETE') + '</button></div>';
    else h += '<p class="k-note">' + T('Hai người cùng chạy song song ở môn chạy, thay phiên ở môn nhảy & ném. Tổng điểm 5 môn quyết định!', 'Race side by side in the sprints, take turns in jumps and throws. 5-event total decides!') + '</p><div class="k-row k-gorow"><button class="k-go" data-go="duo">' + T('▶ SO TÀI', '▶ COMPETE') + '</button></div>';
  } else if (P.tab === 'net') {
    h += '<p class="k-note">' + T('Thi 5 môn với bạn bè, mỗi người một máy: chạy song song cùng lúc ở 100 m và 110 m rào, thi nhảy & ném cùng lúc. Tổng điểm 5 môn quyết định! (Online không tính điểm tập luyện.)', 'Five events against a friend, each on their own device: race side by side in the sprints, jump and throw at the same time. 5-event total decides! (Training bonuses are off online.)') + '</p><div class="k-row k-gorow"><button class="k-go" data-go="netlobby">🌐 ' + T('TẠO / VÀO PHÒNG', 'CREATE / JOIN ROOM') + '</button></div>';
  } else {
    h += '<div class="k-shop">' + UPG.map((u) => { const lv = P.up[u.id] || 0, cost = upCost(u, lv); return '<div class="k-item"><b>' + esc(T(u.name, u.name_en)) + '</b>' + (lv >= 5 ? '<button class="k-buy eq" disabled>MAX</button>' : '<button class="k-buy" data-up="' + u.id + '"' + (P.coins < cost ? ' disabled' : '') + '>' + coinSvg + fmt(cost) + '</button>') + '<div class="k-lvl">' + [0, 1, 2, 3, 4].map((i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div><small>' + esc(T(u.d, u.d_en)) + '</small></div>'; }).join('') + '</div>';
    h += '<p class="k-h">' + T('Mốc huy chương', 'Medal marks') + '</p><div class="k-achs">' + EVENTS.map((e) => '<div class="k-ach on"><span>' + ['🏃', '🚧', '🦘', '🎯', '⬆️'][EVENTS.indexOf(e)] + '</span><div><b>' + esc(evName(e)) + '</b><small>🥉 ' + fmtMark(e.id, e.tiers[0]) + ' · 🥈 ' + fmtMark(e.id, e.tiers[1]) + ' · 🥇 ' + fmtMark(e.id, e.tiers[2]) + '</small></div></div>').join('') + '</div>';
  }
  $('panel').innerHTML = h;
  $('note').innerHTML = Hub.isTouch ? T('Bấm L và R luân phiên để chạy · nút hành động để nhảy, ném, bật qua rào', 'Tap L and R alternately to run · action button to jump, throw, hurdle') : T('<kbd>←</kbd><kbd>→</kbd> (hoặc <kbd>A</kbd><kbd>D</kbd>) luân phiên để chạy · <kbd>Space</kbd>/<kbd>↑</kbd> hành động · 2 người: <kbd>A</kbd><kbd>D</kbd>+<kbd>W</kbd> và <kbd>←</kbd><kbd>→</kbd>+<kbd>↑</kbd>', 'Alternate <kbd>←</kbd><kbd>→</kbd> (or <kbd>A</kbd><kbd>D</kbd>) to run · <kbd>Space</kbd>/<kbd>↑</kbd> action · 2P: <kbd>A</kbd><kbd>D</kbd>+<kbd>W</kbd> and <kbd>←</kbd><kbd>→</kbd>+<kbd>↑</kbd>');
}
const starsHtml = (n) => '<span class="k-stars">' + [0, 1, 2].map((i) => '<i class="k-st' + (i < n ? ' on' : '') + '">★</i>').join('') + '</span>';
DF.bind($('panel'), () => menu());
$('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; sfx.click(); P.tab = b.dataset.tab; P.save(); menu(); };
$('panel').onclick = (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; sfx.click(); const d = t.dataset;
  if (d.lvl != null) startMeet('champ', { lvl: +d.lvl });
  else if (d.ev != null) { P.ev = +d.ev; P.save(); menu(); }
  else if (d.go === 'single') startMeet('single', { ev: P.ev });
  else if (d.go === 'duo') startMeet('duo');
  else if (d.go === 'netlobby') NET.open();
  else if (d.up) { const u = UPG.find((q) => q.id === d.up), lv = P.up[u.id] || 0, cost = upCost(u, lv); if (P.coins >= cost && lv < 5) { P.coins -= cost; P.up[u.id] = lv + 1; P.save(); sfx.coin(); menu(); } }
};
function toMenu() { if (meet && meet.kind === 'net' && NET.playing) NET.leave(true); meet = null; ev = null; closeResult(); FX.clear(); NET.say(''); if (netWait) { const w = netWait; netWait = null; w(); } menu(); }
$('back').onclick = () => { sfx.click(); toMenu(); };
Hub.onBack(() => { if (mode === 'play') { toMenu(); return true; } return false; });
// ---------- [w25] Online: mỗi người một máy, thi từng môn cùng lúc (chờ nhau đầu mỗi môn), chạy song song thấy đối thủ trên làn bên ----------
const NCOL = ['#ff5d73', '#3fa9ff'];
let netRun = {}, netMarks = {}, netEvs = -1, netWait = null, netGate = null, netRunT = 0;
const NET = createOnline({
  title: T('Đại Hội Điền Kinh', 'Track Day'), kind: 'race', colors: NCOL, hud: { pos: 'top', off: 4 },
  hint: T('5 môn: 100 m, 110 m rào, nhảy xa, ném lao, nhảy cao. Tổng điểm cao hơn thắng.', '5 events: 100 m, 110 m hurdles, long jump, javelin, high jump. Higher total wins.'),
  oppText: (p) => (p.e != null ? T('môn ', 'event ') + (p.e + 1) + '/5 · ' : '') + fmt(p.s | 0) + T(' điểm', ' pts'),
  judge: (a, b) => ({ win: (a.s | 0) === (b.s | 0) ? -1 : (a.s | 0) > (b.s | 0) ? 0 : 1, lines: [fmt(a.s | 0) + ' – ' + fmt(b.s | 0) + T(' điểm', ' pts')].concat(EVENTS.map((q, k) => evName(q) + ': ' + fmtMark(q.id, (a.m || [])[k] || 0) + ' – ' + fmtMark(q.id, (b.m || [])[k] || 0))) }),
  onEnter: () => { P.tab = 'net'; P.save(); if (mode === 'play') { meet = null; ev = null; closeResult(); FX.clear(); } menu(); },
  onStart: (m) => { netRun = {}; netMarks = {}; netEvs = -1; netWait = null; netGate = null; startMeet('net'); meet.rnd = m.rnd; },
  onMsg: (d) => {
    if (d.t === 'rx') netRun[d.i | 0] = { x: num(d.x, 0, 200), v: num(d.v, 0, 20), air: num(d.air, 0, 1), done: !!d.done, dq: !!d.dq, time: num(d.time, 0, 99), at: performance.now() };
    else if (d.t === 'mk') { netMarks[d.i | 0] = num(d.m, 0, 999); if (netWait && meet && netMarks[meet.ei] != null) { const w = netWait; netWait = null; w(); } }
    else if (d.t === 'ev') { netEvs = Math.max(netEvs, d.i | 0); if (netGate && meet && netEvs >= meet.ei) { const g = netGate; netGate = null; g(); } }
  },
  onBack: () => { if (meet && meet.kind === 'net') { NET.send({ t: 'ev', i: meet.ei }); for (const k in sentMarks) NET.send({ t: 'mk', i: +k, m: sentMarks[k] }); } },
  onEnd: () => { NET.say(''); if (mode === 'play') { meet = null; ev = null; closeResult(); } },
  onOppGone: () => { NET.say(''); closeResult(); if (netWait) { const w = netWait; netWait = null; w(); } },
  onExit: () => { toMenu(); }
});
const sentMarks = {};
// đầu mỗi môn: báo đã sẵn sàng rồi chờ đối thủ tới cùng môn
async function netEvent() {
  const i = meet.ei; NET.send({ t: 'ev', i }); NET.prog({ e: i, s: meet.ath[0].pts });
  if (netEvs < i) { ev = null; NET.say(T('Chờ ', 'Waiting for ') + meet.ath[1].name + '…'); await new Promise((res) => { netGate = res; }); NET.say(''); }
  if (!meet || meet.kind !== 'net' || meet.ei !== i || !NET.playing) return;
  startEvent();
}
Hub.on('restart', () => { if (meet && meet.kind === 'net') { Hub.toast(T('Đang thi online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } if (mode === 'play' && meet) { closeResult(); const m = meet; startMeet(m.kind, { lvl: m.lvl, ev: P.ev }); } });
run(update, render);
menu();
window.__t = { NET, get mode() { return mode; }, get ev() { return ev; }, get meet() { return meet; }, P, startMeet, tap, action, menu };
