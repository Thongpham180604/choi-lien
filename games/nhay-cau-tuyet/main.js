// Nhảy Cầu Tuyết – giữ để cúi người lao xuống, thả đúng mép bục để bật, giữ góc bay, tiếp đất kiểu telemark. Thi đấu 4 cầu, World Cup, luyện tập, 2 người.
import { Hub, T, $, clamp, tbSize, TB_EDGE_R, TB_BOT, lerp, rand, TAU, fmt, seeded, makeStage, sprite, key, hit, pad, padHit, touchKeys, sfx, fx as makeFx, txt, pill, shade, store, difficulty, ach, esc, show, coinSvg, result, closeResult, run } from './kit.js';
import { net2p } from './net2p.js';
import { GRAV, TABLE_A, HILLS, makeHill, hillAt, flyStep, launch, distPts, stylePts, roundD } from './logic.js';

// [w25] 🌐 Online: mỗi người một máy, nhảy CÙNG LÚC trên cùng cầu (cầu của chủ phòng), cùng gió mỗi vòng (theo hạt giống),
// trang bị như nhau (không nâng cấp). Mỗi máy tự chấm cú nhảy của mình, gửi vị trí ~12 lần/giây để vẽ bóng đối thủ; 2 vòng, chủ phòng so tổng điểm.
const NET = net2p({
  title: () => T('Nhảy Cầu Tuyết · Online', 'Ski Jump · Online'), chip: 'bl',
  onEnter() { P.tab = 'duo'; if (mode !== 'play') menu(); },
  onStart(g) { startOnline(g); },
  onResult(r) { netResult(r); },
  onExit() { if (comp && comp.kind === 'net') toMenu(); },
  cfg: () => ({ h: P.hill }),
  decide: (a, b) => (a.p === b.p ? -1 : a.p > b.p ? 0 : 1)
});
const ST = makeStage($('cv'));
const FX = makeFx();
const P = store('prog', { coins: 0, medal: {}, rec: {}, eq: {}, hill: 0, tab: 'comp', wc: 0, suit: 0 });
const HL = HILLS.map((h) => { const H = makeHill(h); H.inrun = buildInrun(H); return H; });
const SUITS = [['#e6262e', '#ffffff'], ['#2a7de0', '#ffd23f'], ['#1fae6a', '#ffffff'], ['#ff8a1f', '#20242e'], ['#7a3cff', '#7dffef']];
// w21: độ khó – đối thủ mạnh/yếu hơn (Ác mộng: cả 9 người đều nhảy gần mức tối đa)
const DF = difficulty();
const AIN = [['Lars', 0.92], ['Kenji', 0.88], ['Anja', 0.85], ['Tomas', 0.8], ['Mika', 0.76], ['Pavel', 0.7], ['Ida', 0.66], ['Rune', 0.6], ['Noa', 0.52]];
const EQ = [
  { id: 'suit', name: 'Bộ đồ bay', name_en: 'Flight suit', d: '+lực nâng khi bay', d_en: '+lift in flight', base: 300 },
  { id: 'skis', name: 'Ván trượt', name_en: 'Skis', d: '+tốc độ trên đường lao', d_en: '+inrun speed', base: 300 },
  { id: 'boots', name: 'Giày & gắn kết', name_en: 'Boots & bindings', d: 'tiếp đất telemark dễ hơn', d_en: 'easier telemark landings', base: 250 }
];
const eqCost = (e, lv) => Math.round(e.base * Math.pow(1.8, lv));
// đường lao: dốc 35°, chuyển sang 11° ở bục; tính chiều dài để đạt v0 khi cúi người
function buildInrun(H) {
  const sim = (len) => { let v = 0, s = 0; const dt = 1 / 120; while (s < len) { const a = angAt(len, s); v += (GRAV * Math.sin(a) * 0.86 - 0.0018 * v * v) * dt; s += v * dt; } return v; };
  let lo = 20, hi = 260; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (sim(m) < H.v0) lo = m; else hi = m; }
  const len = lo, pts = []; let x = 0, y = 0;
  for (let s = len; s >= 0; s -= 0.5) { pts.push({ s, x, y }); const a = angAt(len, s); x -= Math.cos(a) * 0.5; y += Math.sin(a) * 0.5; }
  pts.reverse();
  return { len, pts };
}
function angAt(len, s) { const d = len - s; const A = 35 * Math.PI / 180; if (d < 6) return TABLE_A; if (d < 30) return TABLE_A + (A - TABLE_A) * ((d - 6) / 24); return A; }
function inrunPos(H, s) { const p = H.inrun.pts, i = clamp(Math.floor(s / 0.5), 0, p.length - 2), t = (s - p[i].s) / 0.5; return { x: lerp(p[i].x, p[i + 1].x, t), y: lerp(p[i].y, p[i + 1].y, t), a: angAt(H.inrun.len, s) }; }
// ---------- Trạng thái ----------
let mode = 'menu', comp = null, J = null, tAll = 0, demoT = 0;
const touchEl = $('touch'); const TK = touchKeys(touchEl);
let cvHold = false;
$('cv').addEventListener('pointerdown', (e) => { cvHold = true; if (mode === 'play') e.preventDefault(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => $('cv').addEventListener(ev, () => { cvHold = false; }));
const holding = () => cvHold || key('Space', 'ArrowDown', 'KeyS', 'ArrowRight') || (pad(0) && (pad(0).a || pad(0).rt > 0.4 || pad(0).y > 0.5));
const landHit = () => { const t = hit('Enter', 'ArrowUp', 'KeyW', 'KeyL') || TK.landHit || padHit(0, 'b') || padHit(0, 'y2'); TK.landHit = false; return t; };
touchEl.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-k="land"]')) TK.landHit = true; }, true);
function newJump(hi, who) {
  const H = HL[hi];
  const wind = Math.round((rand(-1.6, 2.6) + (Math.random() < 0.15 ? rand(-1, 1) : 0)) * 10) / 10;
  return { H, hi, who, phase: 'gate', s: 0, v: 0, tuck: 0, q: 0, rel: false, fl: null, wind, gust: 0, gustT: 0, landT: -1, t: 0, res: null, cam: null, trail: [], fallT: 0 };
}
// Ván đấu: kind comp (2 lượt vs 9 máy), wc (4 cầu, 1 lượt), train, duo (2 người, 2 lượt)
function startComp(kind, hi) {
  closeResult();
  const humans = kind === 'duo' ? [T('Người 1', 'Player 1'), T('Người 2', 'Player 2')] : [T('Bạn', 'You')];
  const field = humans.map((n, i) => ({ name: n, human: true, i, pts: 0, jumps: [] }));
  if (kind === 'comp' || kind === 'wc') AIN.forEach(([n, sk]) => field.push({ name: n, human: false, sk: Math.min(1.02, (sk + (kind === 'wc' ? 0.04 : 0) + hi * 0.01) * (1 + (DF.d.ai - 1) * 0.55)), pts: 0, jumps: [] }));
  comp = { kind, hills: kind === 'wc' ? [0, 1, 2, 3] : [hi], hIdx: 0, round: 0, rounds: kind === 'wc' ? 1 : kind === 'train' ? Infinity : 2, field, turn: 0, over: false, best: 0, falls: 0 };
  mode = 'play'; Hub.idle = false; show(null); $('back').hidden = false;
  nextJump();
  Hub.started();
}
function nextJump() {
  const c = comp, humans = c.field.filter((f) => f.human);
  const who = humans[c.turn];
  J = newJump(c.hills[c.hIdx], who);
  if (c.kind === 'net') { J.wind = c.winds[c.round]; J.eq = {}; }
  buildTouch();
}
function buildTouch() {
  if (!Hub.isTouch) { touchEl.hidden = true; return; }
  touchEl.hidden = false;
  const s = Math.round(tbSize(ST.W, ST.H) * 1.1);
  touchEl.innerHTML = '<div class="k-tb wide" data-k="land" style="--s:' + s + 'px;width:' + Math.round(s * 1.6) + 'px;right:' + TB_EDGE_R + ';bottom:' + TB_BOT + ';background:rgba(80,200,255,.34);font-size:' + Math.round(s * 0.17) + 'px">TELEMARK</div>';
}
// ---------- Cập nhật cú nhảy ----------
function stepJump(j, dt, auto) {
  const H = j.H, eq = j.eq || P.eq;
  j.t += dt;
  j.gustT -= dt; if (j.gustT <= 0) { j.gustT = rand(0.4, 1.2); j.gustTarget = rand(-0.5, 0.5) * (0.6 + Math.abs(j.wind) * 0.15); }
  j.gust = lerp(j.gust, j.gustTarget || 0, dt * 2);
  const hold = auto ? auto.hold(j) : holding();
  if (j.phase === 'gate') { if (hold && j.t > 0.4) { j.phase = 'inrun'; sfx.tone(440, 0.1, 'triangle', 0.1); } return; }
  if (j.phase === 'inrun') {
    const a = angAt(H.inrun.len, j.s);
    j.tuck = lerp(j.tuck, hold && !j.rel ? 1 : 0, dt * 8);
    const eff = 0.8 + 0.06 * j.tuck * (1 + (eq.skis || 0) * 0.04);
    j.v += (GRAV * Math.sin(a) * eff - (0.0018 + 0.0012 * (1 - j.tuck)) * j.v * j.v) * dt; j.s += j.v * dt;
    const toEdge = H.inrun.len - j.s;
    if (!hold && !j.rel && j.t > 0.6 && toEdge < 14) { j.rel = true; j.relAt = toEdge; }
    if (j.s >= H.inrun.len) {
      const d = j.rel ? j.relAt : 99;
      j.q = d <= 1.4 ? 1 : d <= 7 ? 1 - (d - 1.4) / 5.6 * 0.75 : 0.2;
      if (!j.rel) j.q = 0.25;
      j.fl = launch(H, j.q, eq); const k = j.v / H.v0; j.fl.vx *= k; j.fl.vy *= k;
      j.phase = 'fly'; j.flyT = 0; j.timing = !j.rel ? T('Bật muộn', 'Late') : j.q >= 0.95 ? T('Bật hoàn hảo!', 'Perfect take-off!') : j.relAt > 1.4 ? T('Bật sớm', 'Early') : '';
      if (j.q >= 0.95) { sfx.chord([660, 990], 0.18, 'triangle', 0.1); } else sfx.tone(300, 0.15, 'triangle', 0.1);
      FX.burst(0, 0, 14, ['#fff', '#dff'], 8, 0.6, 0.25);
    }
    return;
  }
  if (j.phase === 'fly') {
    const s = j.fl; j.flyT += dt;
    const lean = hold ? -1 : 0;
    if ((auto ? auto.land(j) : landHit()) && !s.land) { s.land = true; j.landT = j.flyT; sfx.tone(520, 0.08, 'square', 0.06); }
    flyStep(s, { lean }, dt, H, eq, j.wind, j.gust);
    if (Math.random() < 0.3) j.trail.push([s.x, s.y]); if (j.trail.length > 80) j.trail.shift();
    const g = hillAt(H, s.x);
    if (s.y <= g.y) touchdown(j, g);
    return;
  }
  if (j.phase === 'out') {
    const s = j.fl; const g = hillAt(H, s.x);
    j.ov = Math.max(0, j.ov - (j.fell ? 14 : 6) * dt);
    s.x += j.ov * Math.cos(g.slope) * dt; s.y = hillAt(H, s.x).y;
    if (j.ov > 2 && Math.random() < 0.6) FX.puff(s.x, s.y, -rand(0.5, 2), rand(0.5, 2), '#ffffff', 0.5, 0.8, 0.15);
    j.outT += dt;
  }
}
function touchdown(j, g) {
  const s = j.fl, H = j.H, dist = roundD(g.arc), path = Math.atan2(s.vy, s.vx);
  const impact = Math.abs(path + g.slope), a = s.a;
  const prep = s.land ? j.flyT - j.landT : -1;
  const EQB = (j.eq || P.eq).boots || 0, win = 0.12 - EQB * 0.012;
  let land = 'two', fell = false;
  if (prep >= win && prep <= 1.0 + EQB * 0.1) land = 'tele'; else if (prep >= 0) land = 'late';
  if (impact > 0.5 || a < -0.1) fell = true;
  if (dist > H.HS + 3 && land !== 'tele') fell = true;
  if (dist > H.HS + 12) fell = true;
  const ded = (1 - j.q) * 2 + Math.min(4, (s.wob / Math.max(0.5, s.t)) * 7) + (fell ? 8 : land === 'tele' ? 0 : land === 'late' ? 1.2 : 2.5);
  const st = stylePts(ded);
  const dp = distPts(H, dist), wc = -Math.round(j.wind * (H.K / 100) * 6 * 10) / 10;
  const total = Math.round((dp + st.sum + wc) * 10) / 10;
  j.res = { dist, dp, st, wc, total, land, fell };
  j.phase = 'out'; j.ov = Math.hypot(s.vx, s.vy) * 0.9; j.outT = 0; j.fell = fell;
  FX.burst(s.x, s.y, 24, ['#fff', '#e0f4ff'], 7, 0.8, 0.2);
  if (fell) { sfx.crash(0.4); FX.shake = 10; } else { sfx.thud(0.3); sfx.cheer(Math.min(0.35, 0.1 + Math.max(0, dist - H.K) / 60)); }
  if (j.who) setTimeout(() => afterJump(j), 2600);
}
function aiJump(f, H) {
  const sk = f.sk, wind = rand(-1.5, 2.5);
  let d = H.K * (0.86 + sk * 0.16) + (Math.random() - 0.5) * H.K * 0.09 + wind * H.K * 0.012;
  d = roundD(Math.min(d, H.HS + 4));
  const fell = Math.random() < 0.025;
  const st = stylePts((fell ? 8 : 0) + (1 - sk) * 3 + rand(0, 1.5));
  return Math.round((distPts(H, d) + st.sum - wind * (H.K / 100) * 6) * 10) / 10;
}
// ---------- 🌐 Online ----------
function startOnline(g) {
  closeResult();
  const rr = seeded(g.seed), hi = clamp((g.cfg && g.cfg.h) | 0, 0, HL.length - 1);
  const winds = [0, 1].map(() => Math.round((rr() * 4.2 - 1.6) * 10) / 10);
  comp = { kind: 'net', hills: [hi], hIdx: 0, round: 0, rounds: 2, field: [{ name: T('Bạn', 'You'), human: true, i: 0, pts: 0, jumps: [] }], turn: 0, over: false, best: 0, falls: 0, winds, waiting: false, last: null };
  mode = 'play'; Hub.idle = false; show(null); $('back').hidden = false;
  nextJump(); Hub.started(); sfx.chord([523, 659, 784], 0.2, 'triangle', 0.1);
}
const PH = { gate: 0, inrun: 1, fly: 2, out: 3 };
function netSend(force) {
  const c = comp, j = J; if (!c || c.kind !== 'net' || !j || !j.who) return;
  let x, y; if (j.phase === 'gate' || j.phase === 'inrun') { const q = inrunPos(j.H, j.phase === 'gate' ? 0 : j.s); x = q.x; y = q.y; } else { x = j.fl.x; y = j.fl.y; }
  NET.state({ r: c.round, ph: PH[j.phase], x: +x.toFixed(2), y: +y.toFixed(2), p: c.field[0].pts, js: c.field[0].jumps, d: j.res ? j.res.dist : 0 }, force);
}
const foeSt = () => NET.peer.last || { r: 0, p: 0, js: [] };
function netRows() { const me = comp.field[0], f = foeSt(), row = (n, p, js) => [n, (+p || 0).toFixed(1) + ' (' + ((js && js.length) ? js.map((d) => (+d).toFixed(1)).join(' + ') : '–') + ' m)']; return [row(T('Bạn', 'You'), me.pts, me.jumps), row(NET.foeName, f.p, f.js)]; }
async function netAfter(j) {
  const c = comp, r = j.res, who = j.who, H = j.H;
  who.pts = Math.round((who.pts + r.total) * 10) / 10; who.jumps.push(r.dist);
  if (r.fell) ach('fall'); else { if (r.dist >= H.K) ach('kpoint'); if (r.dist >= H.HS) ach('hs'); if (r.dist >= 200) ach('fly200'); if (r.st.sum >= 57) ach('style'); }
  c.round++; netSend(true);
  if (c.round < c.rounds) {
    const res = await result({ kicker: '🌐 Online · ' + T('Vòng ', 'Round ') + c.round + '/2', title: r.fell ? T('Ngã rồi!', 'Crashed!') : r.dist.toFixed(1) + ' m · ' + landName(r.land), rows: netRows(), buttons: [{ id: 'go', label: T('Vòng 2 ▶', 'Round 2 ▶'), primary: true }, { id: 'leave', label: T('Rời phòng', 'Leave') }] });
    if (comp !== c) return;
    if (res === 'go') nextJump(); else netLeave();
    return;
  }
  c.waiting = true; NET.fin({ p: who.pts, j: who.jumps });
  if (comp !== c || !c.waiting) return; // chủ phòng có thể đã chốt ngay trong fin()
  const res = await result({ kicker: '🌐 Online', title: T('Chờ ', 'Waiting for ') + NET.foeName + '…', rows: netRows(), buttons: [{ id: 'leave', label: T('Rời phòng', 'Leave') }] });
  if (res === 'leave' && comp === c && c.waiting) netLeave();
}
async function netResult(r) {
  const c = comp; if (!c || c.kind !== 'net') return;
  c.waiting = false; c.over = true; c.last = r; closeResult(); ach('duo');
  if (r.win) { sfx.win(); sfx.cheer(0.3); } else sfx.chord([392, 330], 0.25, 'triangle', 0.1);
  const me = r.mine || { p: c.field[0].pts, j: c.field[0].jumps }, f = r.theirs || { p: foeSt().p, j: foeSt().js }, row = (n, o) => [n, (+o.p || 0).toFixed(1) + ' (' + ((o.j && o.j.length) ? o.j.map((d) => (+d).toFixed(1)).join(' + ') : '–') + ' m)'];
  const res = await result({ kicker: '🌐 Online · ' + T('Tỉ số ', 'Tally ') + r.wins[0] + ' – ' + r.wins[1], title: r.forfeit ? T('Đối thủ bỏ cuộc – bạn thắng!', 'Rival left – you win!') : r.win ? T('BẠN THẮNG!', 'YOU WIN!') : r.tie ? T('Hòa!', 'Draw!') : T('Bạn thua!', 'You lose!'), win: r.win, rows: [row(T('Bạn', 'You'), me), row(NET.foeName, f)], buttons: NET.active ? [{ id: 'again', label: T('Đấu lại', 'Rematch'), primary: true }, { id: 'leave', label: T('Rời phòng', 'Leave') }] : [{ id: 'new', label: T('Tạo phòng mới', 'New room'), primary: true }, { id: 'menu', label: 'Menu' }] });
  if (comp !== c) return;
  if (res === 'again') { if (NET.active) NET.ready(); else { toMenu(); NET.open(); } }
  else if (res === 'new') { toMenu(); NET.open(); }
  else if (res === 'leave') netLeave(); else toMenu();
}
function netLeave() { NET.leave(true); toMenu(); }
function drawGhost(c, cam, W, H) {
  if (!comp || comp.kind !== 'net' || !J) return;
  const s = NET.sample(80), col = '#ff5fa2'; if (!s || s.r !== comp.round || !(s.ph >= 1)) return;
  const sx = W / 2 + (s.x - cam.x) * cam.ppm, sy = H * 0.5 + (cam.y - s.y) * cam.ppm, r = clamp(cam.ppm * 0.55, 6, 16);
  const u = clamp(Math.min(W, H) / 420, 0.75, 1.4), name = NET.foeName.slice(0, 10);
  if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) {
    const ax = clamp(sx, 26, W - 26), ay = clamp(sy, 90 * u, H - 40), dx = s.x - (J.fl ? J.fl.x : 0);
    c.save(); c.translate(ax, ay); c.rotate(Math.atan2(sy - ay, sx - ax)); c.fillStyle = col; c.beginPath(); c.moveTo(14, 0); c.lineTo(-6, -10); c.lineTo(-6, 10); c.fill(); c.restore();
    txt(c, name + (J.fl ? ' ' + (dx >= 0 ? '+' : '−') + Math.abs(dx).toFixed(0) + ' m' : ''), clamp(ax, 70, W - 70), ay + 20, 12 * u, '#fff', 'center', 900);
    return;
  }
  c.save(); c.globalAlpha = 0.6; c.strokeStyle = '#20242e'; c.lineWidth = Math.max(2, r * 0.25); c.beginPath(); c.moveTo(sx - r * 1.6, sy + r * 0.7); c.lineTo(sx + r * 1.8, sy + r * 0.2); c.stroke();
  c.fillStyle = col; c.beginPath(); c.arc(sx, sy - r * 0.2, r, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(sx + r * 0.35, sy - r * 0.5, r * 0.38, 0, TAU); c.fill(); c.restore();
  pill(c, sx - 40 * u, sy - r - 28 * u, 80 * u, 18 * u, 'rgba(8,10,26,.6)'); txt(c, name, sx, sy - r - 19 * u, 11 * u, '#fff', 'center', 900, false);
}
// sau mỗi cú nhảy của người
async function afterJump(j) {
  const c = comp; if (!c || c.over || J !== j) return;
  if (c.kind === 'net') return netAfter(j);
  const r = j.res, H = j.H, who = j.who;
  who.pts = Math.round((who.pts + r.total) * 10) / 10; who.jumps.push(r.dist);
  if (r.fell) { c.falls++; ach('fall'); }
  else { if (r.dist >= H.K) ach('kpoint'); if (r.dist >= H.HS) ach('hs'); if (r.dist >= 200) ach('fly200'); if (r.st.sum >= 57) ach('style'); }
  const rec = P.rec[H.id] || 0; const isRec = !r.fell && r.dist > rec; if (isRec) { P.rec[H.id] = r.dist; }
  P.coins += Math.round(r.total / 4); P.save();
  if (!r.fell) Hub.saveScore(Math.round(r.dist * 10) / 10, { mode: H.id });
  const rows = [[T('Cự ly', 'Distance'), r.dist.toFixed(1) + ' m (' + r.dp.toFixed(1) + ')'], [T('Giám khảo', 'Judges'), r.st.judges.map((x) => x.toFixed(1)).join(' · ')], [T('Phong cách', 'Style'), r.st.sum.toFixed(1)], [T('Bù gió', 'Wind'), (r.wc >= 0 ? '+' : '') + r.wc.toFixed(1)]];
  const humans = c.field.filter((f) => f.human);
  if (c.kind === 'train') {
    const res = await result({ kicker: T(H.name, H.name_en) + ' · K' + H.K, title: r.fell ? T('Ngã rồi!', 'Crashed!') : isRec ? T('Kỷ lục cầu!', 'Hill record!') : landName(r.land), big: r.dist.toFixed(1) + ' m', rows, win: isRec, buttons: [{ id: 'again', label: T('Nhảy tiếp', 'Jump again'), primary: true }, { id: 'menu', label: 'Menu' }] });
    if (res === 'again') return nextJump(); return toMenu();
  }
  // lượt người tiếp theo trong vòng này?
  if (c.turn < humans.length - 1) {
    const res = await result({ kicker: who.name, title: r.fell ? T('Ngã rồi!', 'Crashed!') : landName(r.land), big: r.dist.toFixed(1) + ' m', rows: rows.concat([[T('Điểm', 'Points'), r.total.toFixed(1)]]), buttons: [{ id: 'go', label: T('Lượt ', 'Turn: ') + humans[c.turn + 1].name + ' ▶', primary: true }, { id: 'menu', label: 'Menu' }] });
    if (res !== 'go') return toMenu(); c.turn++; return nextJump();
  }
  // máy nhảy vòng này
  for (const f of c.field) if (!f.human) f.pts = Math.round((f.pts + aiJump(f, H)) * 10) / 10;
  c.turn = 0; c.round++;
  const order = c.field.slice().sort((a, b) => b.pts - a.pts), rankOf = (f) => order.indexOf(f) + 1;
  const lastRound = c.round >= c.rounds;
  let nextLabel = '';
  if (!lastRound) nextLabel = T('Vòng ', 'Round ') + (c.round + 1) + ' ▶';
  else if (c.kind === 'wc' && c.hIdx < c.hills.length - 1) nextLabel = T('Cầu tiếp: ', 'Next hill: ') + T(HL[c.hills[c.hIdx + 1]].name, HL[c.hills[c.hIdx + 1]].name_en) + ' ▶';
  const board = order.slice(0, 6).map((f, i) => [(i + 1) + '. ' + f.name + (f.human ? ' ★' : ''), f.pts.toFixed(1)]);
  if (nextLabel) {
    const res = await result({ kicker: T(H.name, H.name_en) + ' · ' + (c.kind === 'wc' ? 'World Cup' : T('Vòng ', 'Round ') + c.round), title: r.fell ? T('Ngã rồi!', 'Crashed!') : r.dist.toFixed(1) + ' m · ' + landName(r.land), rows: board, buttons: [{ id: 'go', label: nextLabel, primary: true }, { id: 'menu', label: 'Menu' }] });
    if (res !== 'go') return toMenu();
    if (lastRound) { c.hIdx++; c.round = 0; }
    return nextJump();
  }
  // kết thúc
  c.over = true;
  if (c.kind === 'duo') {
    ach('duo'); const [a, b] = humans, w = a.pts === b.pts ? -1 : a.pts > b.pts ? 0 : 1;
    const res = await result({ kicker: T('2 người', '2 players') + ' · ' + T(H.name, H.name_en), title: w < 0 ? T('Hòa!', 'Draw!') : humans[w].name + T(' thắng!', ' wins!'), rows: humans.map((f) => [f.name, f.pts.toFixed(1) + ' (' + f.jumps.map((d) => d.toFixed(1)).join(' + ') + ' m)']), win: true, buttons: [{ id: 'again', label: T('Đấu lại', 'Rematch'), primary: true }, { id: 'menu', label: 'Menu' }] });
    return res === 'again' ? startComp('duo', P.hill) : toMenu();
  }
  const me = humans[0], rk = rankOf(me), medal = rk <= 3 ? rk : 0;
  let coins = [0, 600, 400, 250][medal] || 80;
  if (c.kind === 'comp' && medal) { const old = P.medal[H.id] || 9; if (rk < old) P.medal[H.id] = rk; if (rk === 1) ach('gold'); if (HL.every((h) => P.medal[h.id] === 1)) ach('allgold'); }
  if (c.kind === 'wc') { coins *= 2; if (rk === 1) { ach('wc'); P.wc = (P.wc || 0) + 1; } }
  coins = Math.round(coins * DF.d.sc); P.coins += coins; P.save();
  const res = await result({ kicker: c.kind === 'wc' ? 'World Cup' : T(H.name, H.name_en), title: medal ? [T('HUY CHƯƠNG VÀNG!', 'GOLD MEDAL!'), T('Huy chương bạc!', 'Silver medal!'), T('Huy chương đồng!', 'Bronze medal!')][medal - 1] : T('Hạng ', 'Place ') + rk, stars: medal ? 4 - medal : 0, rows: board, coins, win: medal > 0, buttons: c.kind === 'comp' && medal && P.hill < HL.length - 1 && unlocked(P.hill + 1) ? [{ id: 'next', label: T('Cầu tiếp ▶', 'Next hill ▶'), primary: true }, { id: 'again', label: T('Thi lại', 'Compete again') }, { id: 'menu', label: 'Menu' }] : [{ id: 'again', label: T('Thi lại', 'Compete again'), primary: true }, { id: 'menu', label: 'Menu' }] });
  if (res === 'next') { P.hill++; P.save(); return startComp('comp', P.hill); }
  return res === 'again' ? startComp(c.kind, P.hill) : toMenu();
}
const landName = (l) => (l === 'tele' ? T('Telemark đẹp!', 'Clean telemark!') : l === 'late' ? T('Telemark muộn', 'Late telemark') : T('Tiếp đất hai chân', 'Two-footed landing'));
function update(dt) {
  tAll += dt; FX.update(dt);
  if (mode === 'play' && J && J.who) { stepJump(J, dt, window.__t && window.__t.auto ? AUTO : null); netSend(false); }
  else { // màn chờ: máy nhảy minh hoạ liên tục
    if (!J || J.who || (J.phase === 'out' && J.outT > 2.5)) J = newJump(P.hill, null);
    stepJump(J, dt, AUTO);
  }
}
const AUTO = { hold: (j) => (j.phase === 'gate' || j.phase === 'inrun' ? j.H.inrun.len - j.s > 0.8 : j.phase === 'fly' ? (j.fl.a > 0.58) : false), land: (j) => { const g = hillAt(j.H, j.fl.x + j.fl.vx * 0.45); return j.fl.y + j.fl.vy * 0.45 < g.y; } };
// ---------- Vẽ ----------
const bg = {};
function backdrop(night, w, h) {
  const k = night + ':' + w + ':' + h; if (bg[k]) return bg[k]; for (const q in bg) delete bg[q];
  const r = seeded(night ? 3 : 8);
  return (bg[k] = sprite(w, h, (c) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    if (night) { g.addColorStop(0, '#060b24'); g.addColorStop(0.6, '#1a2a5a'); g.addColorStop(1, '#3a4a7a'); } else { g.addColorStop(0, '#3a7bd5'); g.addColorStop(0.6, '#9cc8f0'); g.addColorStop(1, '#e8f4ff'); }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (night) { for (let i = 0; i < 120; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.7) + ')'; c.fillRect(r() * w, r() * h * 0.6, 1.5, 1.5); } c.fillStyle = '#f4f0dc'; c.beginPath(); c.arc(w * 0.8, h * 0.18, Math.min(w, h) * 0.05, 0, TAU); c.fill(); }
    // aurora / mây
    if (night) { c.globalAlpha = 0.25; for (let i = 0; i < 3; i++) { const ag = c.createLinearGradient(0, h * 0.1, 0, h * 0.4); ag.addColorStop(0, 'rgba(80,255,180,0)'); ag.addColorStop(0.5, 'rgba(80,255,180,.9)'); ag.addColorStop(1, 'rgba(80,255,180,0)'); c.fillStyle = ag; c.beginPath(); c.moveTo(0, h * (0.2 + i * 0.05)); for (let x = 0; x <= w; x += 40) c.lineTo(x, h * (0.18 + i * 0.05) + Math.sin(x / 120 + i) * 30); c.lineTo(w, h * 0.45); c.lineTo(0, h * 0.45); c.fill(); } c.globalAlpha = 1; }
    else { c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h * 0.35; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + k * 22, y + Math.sin(k) * 6, 18 + r() * 10, 0, TAU); c.fill(); } } }
    const ridge = (col, y0, amp, n, snowcap) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); const pts = []; let y = y0; for (let i = 0; i <= n; i++) { y = clamp(y + (r() - 0.5) * amp, y0 - amp, y0 + amp * 0.4); pts.push([i * w / n, y]); c.lineTo(i * w / n, y); } c.lineTo(w, h); c.fill(); if (snowcap) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); pts.forEach(([x, yy], i) => (i ? c.lineTo(x, yy) : c.moveTo(x, yy))); for (let i = pts.length - 1; i >= 0; i--) c.lineTo(pts[i][0], pts[i][1] + 16 + r() * 10); c.fill(); } };
    ridge(night ? '#2a3560' : '#8fa6d0', h * 0.48, h * 0.22, 9, false);
    ridge(night ? '#1c2548' : '#6b86b8', h * 0.6, h * 0.12, 14, false);
    ridge(night ? '#132036' : '#2f5a4a', h * 0.75, h * 0.06, 30, false);
  }));
}
const snow = Array.from({ length: 90 }, () => [Math.random(), Math.random(), 0.4 + Math.random()]);
function drawHill(c, H, ppm, view) {
  const S = 1; // toạ độ mét, y lên → vẽ với -y
  // tháp đường lao
  const ip = H.inrun.pts, top = ip[0];
  c.fillStyle = '#5a6478';
  for (let i = 0; i < ip.length; i += 10) { const p = ip[i]; c.fillRect(p.x - 0.22, -p.y, 0.44, p.y + H.h0 + 40); }
  c.strokeStyle = 'rgba(108,120,142,.7)'; c.lineWidth = 0.16; c.beginPath(); for (let i = 0; i + 10 < ip.length; i += 10) { const a = ip[i], b = ip[i + 10]; c.moveTo(a.x, -a.y + 2); c.lineTo(b.x, -b.y + 14); c.moveTo(b.x, -b.y + 2); c.lineTo(a.x, -a.y + 14); } c.stroke();
  c.fillStyle = '#e9eef7'; c.beginPath(); c.moveTo(ip[0].x, -ip[0].y); ip.forEach((p) => c.lineTo(p.x, -p.y)); for (let i = ip.length - 1; i >= 0; i--) c.lineTo(ip[i].x, -ip[i].y + 1.2); c.fill();
  c.strokeStyle = '#8fa2c0'; c.lineWidth = 0.18; c.beginPath(); ip.forEach((p, i) => (i ? c.lineTo(p.x, -p.y - 0.1) : c.moveTo(p.x, -p.y - 0.1))); c.stroke();
  // cabin xuất phát
  c.fillStyle = '#d0283a'; c.fillRect(top.x - 4, -top.y - 5, 5, 5); c.fillStyle = '#fff'; c.fillRect(top.x - 3.4, -top.y - 4, 1.6, 1.4);
  // bục
  c.fillStyle = '#5a6478'; c.fillRect(-1.5, 0, 1.6, H.h0 + 0.1);
  // dốc tiếp đất
  const g = c.createLinearGradient(0, 0, 0, H.ys[H.ys.length - 1] * -1 + 20); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d6e4f5');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, H.h0 + 0.1);
  const step = Math.max(1, Math.floor(2 / H.dx));
  for (let i = 0; i < H.xs.length; i += step) c.lineTo(H.xs[i], -H.ys[i]);
  c.lineTo(H.end + 400, -H.ys[H.ys.length - 1]); c.lineTo(H.end + 400, 400); c.lineTo(-30, 400); c.fill();
  // vạch cự ly
  for (let d = 10; d < H.HS + 15; d += 5) {
    let x = d * 0.8; for (let k = 0; k < 40; k++) { const q = hillAt(H, x); if (Math.abs(q.arc - d) < 0.05) break; x += (d - q.arc) * Math.cos(q.slope); }
    const q = hillAt(H, x), isK = Math.abs(d - H.K) < 2.5, isHS = Math.abs(d - H.HS) < 2.5;
    const col = isK ? '#e0283a' : isHS ? '#ffb020' : d % 10 ? 'rgba(80,120,200,.35)' : 'rgba(60,100,200,.6)';
    c.strokeStyle = col; c.lineWidth = isK || isHS ? 0.5 : 0.22;
    c.beginPath(); c.moveTo(x, -q.y); c.lineTo(x - Math.sin(q.slope) * 3.5, -q.y + Math.cos(q.slope) * 3.5); c.stroke();
    if (!(d % 10) && ppm > 4) { c.save(); c.translate(x + 0.5, -q.y + 2); c.scale(1 / ppm, 1 / ppm); txt(c, d, 0, 0, 11, col, 'left', 800, false); c.restore(); }
  }
  // cờ gió & đám đông bãi dừng
  const outX = H.K * 1.6;
  for (let i = 0; i < 26; i++) { const x = outX + i * 2.4, y = hillAt(H, x).y, col = ['#e6262e', '#2a7de0', '#ffd23f', '#1fae6a', '#ff8a1f'][i % 5]; const j = (comp && J && J.res && J.outT < 3 && J.outT > 0) ? Math.abs(Math.sin(tAll * 9 + i)) * 0.5 : 0; c.fillStyle = col; c.beginPath(); c.roundRect(x - 0.5, -y - 2.4 - j, 1, 1.6, 0.3); c.fill(); c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(x, -y - 2.8 - j, 0.4, 0, TAU); c.fill(); }
  for (const d of [H.K * 0.5, H.K * 0.9, H.K * 1.2]) { let x = d * 0.8; const q = hillAt(H, x); c.strokeStyle = '#444'; c.lineWidth = 0.12; c.beginPath(); c.moveTo(x, -q.y - 0.2); c.lineTo(x, -q.y - 4); c.stroke(); const wv = (J ? J.wind : 0) + (J ? J.gust : 0) * 2, fl = clamp(wv / 3, -1, 1); c.fillStyle = wv >= 0 ? '#2fd07a' : '#ff5a5a'; c.beginPath(); c.moveTo(x, -q.y - 4); c.lineTo(x - fl * 2 + Math.sin(tAll * 8) * 0.2, -q.y - 3.6); c.lineTo(x, -q.y - 3.2); c.fill(); }
  // tháp giám khảo
  const jx = H.K * 0.75, jy = hillAt(H, jx).y; c.fillStyle = '#4a5468'; c.fillRect(jx + 0, -jy - 14, 0.8, 14); c.fillStyle = '#c9d2e4'; c.fillRect(jx - 2, -jy - 18, 6, 4); c.fillStyle = '#7dc4ff'; c.fillRect(jx - 1.6, -jy - 17.5, 5.2, 1.4);
}
function drawJumper(c, j) {
  const suit = SUITS[P.suit] || SUITS[0];
  let x, y, a, pose;
  if (j.phase === 'gate') { const p = inrunPos(j.H, 0); x = p.x; y = p.y; a = p.a; pose = 'sit'; }
  else if (j.phase === 'inrun') { const p = inrunPos(j.H, j.s); x = p.x; y = p.y; a = p.a; pose = j.tuck > 0.5 ? 'tuck' : 'stand'; }
  else { x = j.fl.x; y = j.fl.y; a = j.phase === 'fly' ? -j.fl.p : -hillAt(j.H, x).slope * -1; pose = j.phase === 'fly' ? (j.fl.land ? 'prep' : 'fly') : j.fell ? 'fall' : j.res && j.res.land === 'tele' ? 'tele' : 'two'; }
  c.save(); c.translate(x, -y);
  if (j.phase === 'out') { const g = hillAt(j.H, x); c.rotate(g.slope); } else if (j.phase === 'fly') c.rotate(-j.fl.p); else c.rotate(a);
  const k = 1 / 1.0; c.scale(k, k);
  c.lineCap = 'round'; c.lineJoin = 'round';
  // ván (V khi bay)
  c.strokeStyle = '#20242e'; c.lineWidth = 0.14;
  if (pose === 'fly' || pose === 'prep') { c.save(); c.rotate(0.35); c.beginPath(); c.moveTo(-0.6, 0.15); c.lineTo(1.9, 0.15); c.stroke(); c.restore(); c.strokeStyle = '#3a4050'; c.save(); c.rotate(0.22); c.beginPath(); c.moveTo(-0.6, 0.25); c.lineTo(1.9, 0.25); c.stroke(); c.restore(); }
  else if (pose === 'fall') { c.save(); c.rotate(Math.sin(tAll * 12) * 0.8); c.beginPath(); c.moveTo(-1.2, 0); c.lineTo(1.2, 0); c.stroke(); c.restore(); }
  else { c.beginPath(); c.moveTo(-1.1, 0); c.lineTo(1.3, 0); c.quadraticCurveTo(1.45, 0, 1.45, -0.12); c.stroke(); }
  // thân
  const body = (hip, sh, head, knee) => {
    c.strokeStyle = suit[0]; c.lineWidth = 0.32; c.beginPath(); c.moveTo(0.1, -0.05); c.lineTo(knee[0], knee[1]); c.lineTo(hip[0], hip[1]); c.stroke();
    c.lineWidth = 0.4; c.beginPath(); c.moveTo(hip[0], hip[1]); c.lineTo(sh[0], sh[1]); c.stroke();
    c.strokeStyle = suit[1]; c.lineWidth = 0.1; c.beginPath(); c.moveTo(hip[0], hip[1]); c.lineTo(sh[0], sh[1]); c.stroke();
    c.fillStyle = suit[1]; c.beginPath(); c.arc(head[0], head[1], 0.22, 0, TAU); c.fill(); c.fillStyle = '#20242e'; c.beginPath(); c.arc(head[0] + 0.1, head[1] - 0.02, 0.09, 0, TAU); c.fill();
  };
  if (pose === 'sit') body([-0.1, -0.5], [0.3, -1.0], [0.5, -1.25], [0.5, -0.4]);
  else if (pose === 'tuck') { body([-0.3, -0.55], [0.45, -0.75], [0.75, -0.75], [0.45, -0.45]); c.strokeStyle = suit[0]; c.lineWidth = 0.2; c.beginPath(); c.moveTo(0.2, -0.7); c.lineTo(-0.4, -0.4); c.stroke(); }
  else if (pose === 'stand') body([-0.1, -0.85], [0.2, -1.5], [0.35, -1.75], [0.25, -0.45]);
  else if (pose === 'fly' || pose === 'prep') { body([0.6, -0.4], [1.5, -0.6], [1.85, -0.62], [0.35, -0.2]); c.strokeStyle = suit[0]; c.lineWidth = 0.18; c.beginPath(); c.moveTo(1.4, -0.58); c.lineTo(0.5, -0.62); c.lineTo(0.1, -0.7); c.stroke(); }
  else if (pose === 'tele') { body([0, -0.8], [0.25, -1.45], [0.4, -1.7], [0.45, -0.4]); c.strokeStyle = suit[0]; c.lineWidth = 0.32; c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(-0.45, -0.35); c.lineTo(0, -0.8); c.stroke(); c.lineWidth = 0.18; c.beginPath(); c.moveTo(0.2, -1.3); c.lineTo(-0.6, -1.0); c.moveTo(0.2, -1.3); c.lineTo(0.9, -1.0); c.stroke(); }
  else if (pose === 'two') body([0.05, -0.75], [0.2, -1.4], [0.35, -1.65], [0.35, -0.4]);
  else { c.rotate(1.2); body([0.1, -0.4], [0.6, -0.9], [0.8, -1.1], [0.5, -0.2]); }
  c.restore();
}
function camFor(j) {
  const W = ST.W, H = ST.H, Hh = j.H, port = H > W;
  let tx, ty, ppm;
  const base = Math.min(W, H);
  if (j.phase === 'gate' || j.phase === 'inrun') { const p = inrunPos(Hh, j.phase === 'gate' ? 0 : j.s); const k = j.phase === 'gate' ? 0 : j.s / Hh.inrun.len; ppm = base / lerp(26, 40, k); tx = p.x + lerp(4, 18, k); ty = p.y - 2; }
  else if (j.phase === 'fly') { ppm = base / clamp(28 + j.fl.x * 0.35, 30, Hh.K * 0.5 + 20); tx = j.fl.x + j.fl.vx * 0.5; ty = j.fl.y + j.fl.vy * 0.2 - 2; }
  else { ppm = base / 34; tx = j.fl.x + 6; ty = j.fl.y + 2; }
  if (port) ppm *= 1.05;
  if (!j.cam) j.cam = { x: tx, y: ty, ppm };
  const k = j.phase === 'out' ? 0.04 : 0.1;
  j.cam.x = lerp(j.cam.x, tx, k); j.cam.y = lerp(j.cam.y, ty, k); j.cam.ppm = lerp(j.cam.ppm, ppm, 0.05);
  return j.cam;
}
function drawGauge(c, j, cx, cy, u) {
  const a = j.fl.a, r = 46 * u;
  c.save(); c.translate(cx, cy);
  pill(c, -r - 10 * u, -r - 12 * u, 2 * r + 20 * u, r + 34 * u, 'rgba(8,10,26,.5)');
  const ang = (d) => -Math.PI + (d + 10) / 80 * Math.PI;
  c.lineWidth = 9 * u; c.lineCap = 'butt';
  c.strokeStyle = 'rgba(255,90,90,.6)'; c.beginPath(); c.arc(0, 0, r, ang(-10), ang(70)); c.stroke();
  c.strokeStyle = '#ffd36b'; c.beginPath(); c.arc(0, 0, r, ang(18), ang(42)); c.stroke();
  c.strokeStyle = '#2fd07a'; c.beginPath(); c.arc(0, 0, r, ang(25), ang(36)); c.stroke();
  const d = clamp(a * 180 / Math.PI, -10, 70); c.strokeStyle = '#fff'; c.lineWidth = 3 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(ang(d)) * (r + 4 * u), Math.sin(ang(d)) * (r + 4 * u)); c.stroke();
  txt(c, T('GÓC BAY', 'ANGLE'), 0, 14 * u, 10 * u, '#aeb6e6', 'center', 800, false);
  c.restore();
}
function render() {
  const c = ST.ctx, W = ST.W, H = ST.H; ST.reset();
  if (!J) return;
  const j = J, Hh = j.H, cam = camFor(j);
  c.drawImage(backdrop(Hh.night, Math.ceil(W), Math.ceil(H)), 0, 0, W, H);
  const [ox, oy] = FX.offset();
  c.save(); c.translate(W / 2 + ox, H * 0.5 + oy); c.scale(cam.ppm, cam.ppm); c.translate(-cam.x, cam.y);
  drawHill(c, Hh, cam.ppm);
  if (j.phase === 'fly' && j.trail.length > 2) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2 / cam.ppm; c.setLineDash([4 / cam.ppm, 6 / cam.ppm]); c.beginPath(); j.trail.forEach((p, i) => (i ? c.lineTo(p[0], -p[1]) : c.moveTo(p[0], -p[1]))); c.stroke(); c.setLineDash([]); }
  drawJumper(c, j);
  c.save(); c.scale(1, -1); c.restore();
  FX.draw(c);
  if (Hh.night) { c.globalCompositeOperation = 'lighter'; for (const d of [-20, Hh.K * 0.4, Hh.K * 0.9, Hh.K * 1.4]) { const q = hillAt(Hh, Math.max(0, d)); const lx = d, ly = -q.y - 22; const g = c.createRadialGradient(lx, ly, 0, lx, ly, 40); g.addColorStop(0, 'rgba(255,240,200,.35)'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.fillRect(lx - 40, ly - 40, 80, 80); } c.globalCompositeOperation = 'source-over'; }
  c.restore();
  drawGhost(c, cam, W, H);
  // tuyết rơi
  c.fillStyle = 'rgba(255,255,255,.8)'; for (const s of snow) { const x = ((s[0] * W - tAll * 20 * s[2] - cam.x * cam.ppm * 0.2) % W + W) % W, y = ((s[1] * H + tAll * 40 * s[2]) % H); c.beginPath(); c.arc(x, y, 1.4 * s[2], 0, TAU); c.fill(); }
  if (mode === 'play' && j.who) hud(c, j, W, H);
  else if (mode === 'menu') { }
  if (FX.flash) { c.fillStyle = 'rgba(255,255,255,' + FX.flash * 0.4 + ')'; c.fillRect(0, 0, W, H); }
}
function hud(c, j, W, H) {
  const u = clamp(Math.min(W, H) / 420, 0.75, 1.4), sa = Hub.safe || { t: 0, l: 0, r: 0 }, top = 10 + sa.t, left = 62 + sa.l, Hh = j.H;
  pill(c, left, top, 170 * u, 56 * u);
  txt(c, j.who.name + (comp.kind === 'train' ? '' : ' · ' + (comp.kind === 'wc' ? 'WC ' + (comp.hIdx + 1) + '/4' : T('Vòng ', 'R') + (comp.round + 1))), left + 12 * u, top + 18 * u, 12 * u, '#aeb6e6', 'left', 800, false);
  txt(c, T(Hh.name, Hh.name_en) + ' K' + Hh.K, left + 12 * u, top + 38 * u, 14 * u, '#fff', 'left', 900);
  if (comp.kind === 'net') { const f = foeSt(), y2 = top + 62 * u; pill(c, left, y2, 170 * u, 26 * u, 'rgba(255,95,162,.55)'); txt(c, T('Bạn ', 'You ') + comp.field[0].pts.toFixed(1) + ' · ' + NET.foeName.slice(0, 8) + ' ' + (+f.p || 0).toFixed(1), left + 85 * u, y2 + 13 * u, 11 * u, '#fff', 'center', 900, false); }
  // gió
  const wx = W - 12 - sa.r - 120 * u; pill(c, wx, top, 120 * u, 56 * u);
  const wv = j.wind + j.gust; txt(c, (wv >= 0 ? '+' : '') + wv.toFixed(1) + ' m/s', wx + 60 * u, top + 20 * u, 15 * u, wv >= 0 ? '#7dffb0' : '#ff8a8a', 'center', 900);
  c.save(); c.translate(wx + 60 * u, top + 40 * u); c.scale(wv >= 0 ? -1 : 1, 1); c.fillStyle = wv >= 0 ? '#7dffb0' : '#ff8a8a'; c.beginPath(); c.moveTo(-22 * u, -3 * u); c.lineTo(10 * u, -3 * u); c.lineTo(10 * u, -8 * u); c.lineTo(22 * u, 0); c.lineTo(10 * u, 8 * u); c.lineTo(10 * u, 3 * u); c.lineTo(-22 * u, 3 * u); c.fill(); c.restore();
  const msg = (s, col = '#fff', y = H * 0.24) => txt(c, s, W / 2, y, 17 * u, col, 'center', 900);
  if (j.phase === 'gate') msg(Hub.isTouch ? T('Chạm & giữ để xuất phát', 'Touch & hold to start') : T('Giữ Space để xuất phát', 'Hold Space to start'));
  if (j.phase === 'inrun') {
    const toEdge = j.H.inrun.len - j.s;
    txt(c, Math.round(j.v * 3.6) + ' km/h', W / 2, H * 0.16, 22 * u, '#fff', 'center', 900);
    msg(toEdge > 14 ? T('Giữ để cúi người lấy tốc độ…', 'Hold to tuck for speed…') : T('THẢ ra ngay mép bục để bật!', 'RELEASE at the edge to jump!'), toEdge < 14 ? '#ffd36b' : '#fff', H * 0.24);
    // thanh thời điểm bật
    const bw = 220 * u, bx = W / 2 - bw / 2, by = H * 0.28; pill(c, bx, by, bw, 12 * u);
    const k = clamp(1 - toEdge / 14, 0, 1); c.fillStyle = '#2fd07a'; c.fillRect(bx + bw * (1 - 1.4 / 14), by, bw * 1.4 / 14, 12 * u); c.fillStyle = '#fff'; c.fillRect(bx + bw * k - 2, by - 4 * u, 4, 20 * u);
  }
  if (j.phase === 'fly') {
    drawGauge(c, j, W / 2, H - (Hub.isTouch ? 150 * u : 70 * u), u);
    if (j.flyT < 1.2 && j.timing) msg(j.timing, j.q >= 0.95 ? '#7dffb0' : '#ffd36b', H * 0.2);
    else msg(T('Chạm nhịp nhàng giữ kim trong vùng xanh', 'Tap to keep the needle in the green'), '#dfe6ff', H * 0.2);
    const g = hillAt(Hh, j.fl.x); if (j.fl.y - g.y < 9 && !j.fl.land) msg(Hub.isTouch ? 'TELEMARK!' : T('TELEMARK! (↑ / Enter)', 'TELEMARK! (↑ / Enter)'), '#7dd8ff', H * 0.32);
    txt(c, hillAt(Hh, j.fl.x).arc.toFixed(1) + ' m', W / 2, H * 0.12, 22 * u, '#fff', 'center', 900);
  }
  if (j.phase === 'out' && j.res) {
    const r = j.res, k = Math.min(1, j.outT * 3);
    c.save(); c.translate(W / 2, H * 0.22); c.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); txt(c, r.dist.toFixed(1) + ' m', 0, 0, 52 * u, r.fell ? '#ff8a8a' : r.dist >= Hh.K ? '#ffd36b' : '#fff', 'center', 900); c.restore();
    txt(c, r.fell ? T('NGÃ!', 'FALL!') : landName(r.land), W / 2, H * 0.22 + 40 * u, 16 * u, '#dfe6ff', 'center', 800);
    if (j.outT > 0.8) { r.st.judges.forEach((v, i) => { const x = W / 2 + (i - 2) * 52 * u; pill(c, x - 22 * u, H * 0.22 + 60 * u, 44 * u, 30 * u, 'rgba(8,10,26,.6)'); txt(c, v.toFixed(1), x, H * 0.22 + 75 * u, 14 * u, '#fff', 'center', 900); }); }
  }
}
// ---------- Menu ----------
const TABS = [['comp', 'Thi đấu', 'Compete'], ['wc', 'World Cup', 'World Cup'], ['train', 'Luyện tập', 'Training'], ['duo', '2 người', '2 players'], ['shop', 'Trang bị', 'Gear']];
const unlocked = (i) => i === 0 || !!P.medal[HL[i - 1].id];
function menu() {
  mode = 'menu'; Hub.idle = true; show('menu'); $('back').hidden = true; touchEl.hidden = true;
  $('logo').textContent = T('NHẢY CẦU TUYẾT', 'SKI JUMP');
  $('tag').textContent = T('Lao xuống, bật đúng lúc, bay xa nhất – và tiếp đất kiểu telemark!', 'Race down, time the take-off, fly far – and stick a telemark!');
  const meds = HL.map((h) => ['', '🥇', '🥈', '🥉'][P.medal[h.id] || 0]).join('');
  $('chips').innerHTML = '<span class="k-chip">' + coinSvg + fmt(P.coins) + '</span><span class="k-chip">🏅 ' + (meds || '–') + '</span>' + (P.wc ? '<span class="k-chip">🏆 WC ×' + P.wc + '</span>' : '');
  $('tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" aria-pressed="' + (P.tab === t[0]) + '">' + T(t[1], t[2]) + '</button>').join('');
  let h = '';
  if (P.tab === 'shop') {
    h += '<div class="k-shop">' + EQ.map((e) => { const lv = P.eq[e.id] || 0, cost = eqCost(e, lv); return '<div class="k-item"><b>' + esc(T(e.name, e.name_en)) + '</b>' + (lv >= 5 ? '<button class="k-buy eq" disabled>MAX</button>' : '<button class="k-buy" data-eq="' + e.id + '"' + (P.coins < cost ? ' disabled' : '') + '>' + coinSvg + fmt(cost) + '</button>') + '<div class="k-lvl">' + [0, 1, 2, 3, 4].map((i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div><small>' + esc(T(e.d, e.d_en)) + '</small></div>'; }).join('') + '</div>';
    h += '<p class="k-h">' + T('Màu đồ thi đấu', 'Suit colours') + '</p><div class="k-row">' + SUITS.map((s, i) => '<button class="k-btn" data-suit="' + i + '" aria-label="suit ' + (i + 1) + '" style="width:56px;padding:0;background:linear-gradient(90deg,' + s[0] + ' 60%,' + s[1] + ' 60%);border:3px solid ' + (P.suit === i ? '#fff' : 'rgba(255,255,255,.2)') + '"></button>').join('') + '</div>';
  } else if (P.tab === 'wc') {
    h += '<p class="k-note">' + T('Một vòng trên cả 4 cầu liên tiếp, cộng dồn điểm với 9 đối thủ mạnh hơn. Vô địch để nhận cúp pha lê!', 'One jump on all 4 hills in a row, cumulative points against 9 stronger rivals. Win to lift the crystal globe!') + '</p>';
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="wc"' + (HL.every((x, i) => unlocked(i)) ? '' : ' disabled') + '>' + (HL.every((x, i) => unlocked(i)) ? T('▶ BẮT ĐẦU', '▶ START') : '🔒 ' + T('Cần huy chương ở 3 cầu đầu', 'Need medals on the first 3 hills')) + '</button></div>';
  } else {
    h += '<div class="k-grid">' + HL.map((H, i) => { const lock = !unlocked(i); return '<button class="k-card" data-hill="' + i + '" aria-pressed="' + (i === P.hill) + '"' + (lock ? ' disabled' : '') + ' style="background:linear-gradient(160deg,' + (H.night ? '#1a2a5a' : '#4a7bd5') + '99,#ffffff22)"><span class="k-n">K' + H.K + ' · HS' + H.HS + '</span><b>' + esc(T(H.name, H.name_en)) + '</b><small>' + (lock ? '🔒 ' + T('cần huy chương cầu trước', 'medal on previous hill') : T('Kỷ lục ', 'Record ') + (P.rec[H.id] ? P.rec[H.id].toFixed(1) + ' m' : '–') + ' ' + (['', '🥇', '🥈', '🥉'][P.medal[H.id] || 0])) + '</small></button>'; }).join('') + '</div>';
    h += '<p class="k-note" style="margin-top:8px">' + (P.tab === 'comp' ? T('2 vòng nhảy với 9 đối thủ – top 3 nhận huy chương và mở cầu tiếp theo.', '2 rounds against 9 rivals – top 3 win a medal and unlock the next hill.') : P.tab === 'duo' ? T('Hai người thay phiên, 2 vòng mỗi người – tổng điểm cao hơn thắng.', 'Take turns, 2 rounds each – higher total wins.') : T('Nhảy thoải mái, săn kỷ lục cầu.', 'Jump freely and chase hill records.')) + '</p>';
    if (P.tab !== 'train') h += DF.html(T('9 đối thủ', '9 rivals'));
    const NETB = P.tab === 'duo' && NET.supported;
    if (NETB) h += '<p class="k-note">' + T('🌐 Online: mỗi người một máy, nhảy cùng lúc trên cầu đang chọn, cùng gió, trang bị như nhau – 2 vòng, tổng điểm cao hơn thắng.', '🌐 Online: one device each, both jump at once on the selected hill, same wind, equal gear – 2 rounds, higher total wins.') + '</p>';
    h += '<div class="k-row k-gorow"><button class="k-go" data-go="' + P.tab + '"' + (NETB ? ' style="flex:1 1 170px;min-width:0;max-width:320px;padding:0 14px"' : '') + '>' + T('▶ NHẢY', '▶ JUMP') + '</button>' + (NETB ? '<button class="k-go" data-net="1" style="background:linear-gradient(#5ab8ff,#2a7de0);flex:1 1 170px;min-width:0;max-width:320px;padding:0 14px">🌐 Online</button>' : '') + '</div>';
  }
  $('panel').innerHTML = h;
  $('note').innerHTML = Hub.isTouch ? T('Giữ màn hình để cúi lao xuống · THẢ ở mép bục để bật · chạm nhịp nhàng khi bay · nút TELEMARK ngay trước khi chạm tuyết', 'Hold the screen to tuck · RELEASE at the edge · tap rhythmically in flight · TELEMARK just before touchdown')
    : T('Giữ <kbd>Space</kbd> để cúi lao · thả ở mép bục · khi bay giữ/thả <kbd>Space</kbd> giữ góc · <kbd>↑</kbd>/<kbd>Enter</kbd> telemark', 'Hold <kbd>Space</kbd> to tuck · release at the edge · in flight hold/release <kbd>Space</kbd> to keep the angle · <kbd>↑</kbd>/<kbd>Enter</kbd> telemark');
}
DF.bind($('panel'), () => menu());
$('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; sfx.click(); P.tab = b.dataset.tab; P.save(); menu(); };
$('panel').onclick = (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; sfx.click(); const d = t.dataset;
  if (d.hill != null) { P.hill = +d.hill; P.save(); J = null; menu(); }
  else if (d.net) { if (NET.active) NET.ready(); else NET.open(); }
  else if (d.go) startComp(d.go, P.hill);
  else if (d.eq) { const e2 = EQ.find((q) => q.id === d.eq), lv = P.eq[e2.id] || 0, cost = eqCost(e2, lv); if (P.coins >= cost && lv < 5) { P.coins -= cost; P.eq[e2.id] = lv + 1; P.save(); sfx.coin(); if (EQ.every((q) => (P.eq[q.id] || 0) >= 5)) ach('maxed'); menu(); } }
  else if (d.suit != null) { P.suit = +d.suit; P.save(); menu(); }
};
function toMenu() { if (comp && comp.kind === 'net' && NET.active) NET.leave(true); comp = null; J = null; closeResult(); FX.clear(); menu(); }
$('back').onclick = () => { sfx.click(); toMenu(); };
Hub.onBack(() => { if (mode === 'play') { toMenu(); return true; } return false; });
Hub.on('restart', () => { if (comp && comp.kind === 'net') return; if (mode === 'play' && comp) { const c = comp; closeResult(); startComp(c.kind, P.hill); } });
run(update, render);
menu();
window.__t = { net: NET, get mode() { return mode; }, get J() { return J; }, get comp() { return comp; }, P, startComp, menu, auto: false };
