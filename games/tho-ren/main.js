// Lò Rèn Nhịp Búa – gõ búa đúng lúc kim chạy vào vùng vàng để rèn vũ khí theo đơn hàng; nâng cấp lò rèn, rèn bảo vật.
import { Hub, T, stage, run, particles, sfx, tone, noise, shake, hitstop, flash, ease, clamp, lerp, rand, pick, TAU, fmt, star, career, levels, levelGrid, resultCard, icons, shade, difficulty } from './ak.js';
import { Net2P, rng, lerp as nlerp } from './net2p.js';

const S = stage({ base: 420 }), ctx = S.ctx, P = particles(700);
const DAYS = 30;
// Vũ khí: tên, số nhát, giá, kiểu kim, ngày mở, hình
const ITEMS = {
  dagger: { vi: 'Dao găm', en: 'Dagger', n: 5, gold: 20, g: { v: 0.8 }, day: 0 },
  sword: { vi: 'Kiếm', en: 'Sword', n: 7, gold: 34, g: { v: 1.0 }, day: 0 },
  axe: { vi: 'Rìu', en: 'Axe', n: 6, gold: 32, g: { v: 0.95, jump: 1 }, day: 2 },
  shield: { vi: 'Khiên tròn', en: 'Round shield', n: 8, gold: 40, g: { v: 0.9, drift: 0.35 }, day: 4 },
  spear: { vi: 'Giáo', en: 'Spear', n: 7, gold: 38, g: { v: 1.25, sin: 1 }, day: 6 },
  helm: { vi: 'Mũ trụ', en: 'Helmet', n: 8, gold: 46, g: { v: 1.0, shrink: 1 }, day: 9 },
  katana: { vi: 'Đao cong', en: 'Curved blade', n: 9, gold: 56, g: { v: 1.3, drift: 0.5 }, day: 12 },
  hammer: { vi: 'Chuỳ chiến', en: 'War hammer', n: 8, gold: 52, g: { v: 1.1, jitter: 1 }, day: 16 },
  rune: { vi: 'Kiếm cổ ngữ', en: 'Rune blade', n: 12, gold: 140, g: { v: 1.25, jump: 1, shrink: 1 }, day: 99 }
};
const KINDS = Object.keys(ITEMS);
// Hồ sơ hình dạng: nửa bề dày w(u) và đường tâm c(u) với u ∈ [0,1] dọc chiều dài x0..x1
const SHAPE = {
  dagger: { x0: -0.42, x1: 0.42, w: (u) => (u < 0.25 ? 0.045 : 0.13 * (1 - Math.pow((u - 0.25) / 0.75, 2.2))) },
  sword: { x0: -0.72, x1: 0.78, w: (u) => (u < 0.17 ? 0.04 : u > 0.88 ? 0.105 * (1 - (u - 0.88) / 0.12) : 0.105) },
  axe: { x0: -0.7, x1: 0.6, w: (u) => (u < 0.68 ? 0.05 : 0.05 + 0.42 * Math.sin(Math.PI * (u - 0.68) / 0.32) ** 0.6), c: (u) => (u < 0.68 ? 0 : -0.1 * Math.sin(Math.PI * (u - 0.68) / 0.32)) },
  shield: { x0: -0.5, x1: 0.5, w: (u) => 0.46 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) },
  spear: { x0: -0.85, x1: 0.85, w: (u) => (u < 0.66 ? 0.035 : 0.13 * Math.sin(Math.PI * (u - 0.66) / 0.34) ** 0.8) },
  helm: { x0: -0.48, x1: 0.48, w: (u) => 0.36 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) + 0.04, c: (u) => -0.2 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) + 0.12 },
  katana: { x0: -0.76, x1: 0.8, w: (u) => (u < 0.2 ? 0.045 : 0.085 * (u > 0.9 ? Math.sqrt((1 - u) / 0.1) : 1)), c: (u) => -0.16 * (u - 0.2) ** 2 },
  hammer: { x0: -0.75, x1: 0.55, w: (u) => (u < 0.74 ? 0.045 : 0.3), c: () => 0 },
  rune: { x0: -0.78, x1: 0.85, w: (u) => (u < 0.16 ? 0.045 : u > 0.82 ? 0.15 * (1 - (u - 0.82) / 0.18) : 0.15 - 0.03 * Math.sin(u * 14)) }
};
const NPT = 26;
function outline(kind, p) {
  const sh = SHAPE[kind], pts = [];
  const bar = (u) => ({ x: lerp(-0.5, 0.5, u), w: 0.12 });
  for (let i = 0; i <= NPT; i++) { const u = i / NPT, b = bar(u), x = lerp(b.x, lerp(sh.x0, sh.x1, u), p), w = lerp(b.w, sh.w(u), p), c = (sh.c ? sh.c(u) : 0) * p; pts.push([x, c - w]); }
  for (let i = NPT; i >= 0; i--) { const u = i / NPT, b = bar(u), x = lerp(b.x, lerp(sh.x0, sh.x1, u), p), w = lerp(b.w, sh.w(u), p), c = (sh.c ? sh.c(u) : 0) * p; pts.push([x, c + w]); }
  return pts;
}
const HEAT = [[0, [58, 52, 56]], [0.22, [110, 30, 18]], [0.45, [205, 60, 24]], [0.7, [255, 150, 40]], [1, [255, 246, 190]]];
function heatRGB(h) { for (let i = 1; i < HEAT.length; i++) if (h <= HEAT[i][0]) { const a = HEAT[i - 1], b = HEAT[i], k = (h - a[0]) / (b[0] - a[0]); return a[1].map((v, j) => Math.round(lerp(v, b[1][j], k))); } return HEAT[HEAT.length - 1][1]; }
const rgb = (c, a = 1) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';

// ---------- Hồ sơ ----------
const UPG = [
  { id: 'ham', vi: 'Búa nặng', en: 'Heavy hammer', dvi: 'Mỗi nhát đẹp rèn được nhiều hơn', den: 'Good strikes shape more metal' },
  { id: 'bel', vi: 'Ống bễ', en: 'Bellows', dvi: 'Kim loại nguội chậm, nung nhanh', den: 'Metal cools slower, reheats faster' },
  { id: 'eye', vi: 'Mắt tinh', en: 'Keen eye', dvi: 'Vùng vàng rộng hơn', den: 'Wider sweet zone' },
  { id: 'anv', vi: 'Đe thép tốt', en: 'Fine anvil', dvi: 'Thêm 12% vàng mỗi món', den: '+12% gold per item' }
];
const prof = Object.assign({ gold: 0, total: 0, up: { ham: 0, bel: 0, eye: 0, anv: 0 }, made: 0, endless: 0, legend: 0 }, Hub.get('prof', {}));
const saveProf = () => Hub.set('prof', prof);
const upCost = (l) => Math.round(70 * Math.pow(l + 1, 1.7));
const L = levels(DAYS, 'days'), DF = difficulty();
const CAR = career({
  missions: [
    { id: 'p', stat: 'perfect', n: [8, 15, 25, 40], vi: 'Gõ {n} nhát hoàn hảo', en: 'Land {n} perfect strikes' },
    { id: 'c', stat: 'combo', n: [5, 8, 12, 18], vi: 'Chuỗi {n} nhát hoàn hảo liên tiếp', en: 'Chain {n} perfects in a row' },
    { id: 'i', stat: 'items', n: [3, 6, 10, 16], vi: 'Rèn xong {n} món', en: 'Forge {n} items' },
    { id: 'g', stat: 'gold', n: [80, 160, 300, 500], vi: 'Kiếm {n} vàng trong một lượt', en: 'Earn {n} gold in one run' },
    { id: 'q', stat: 'flawless', n: [1, 2, 4, 6], vi: 'Rèn {n} món 3 sao', en: 'Forge {n} three-star items' }
  ],
  unlocks: [{ lv: 2, vi: 'Đe vàng (giao diện)', en: 'Golden anvil (cosmetic)' }, { lv: 4, vi: 'Lửa xanh (giao diện)', en: 'Blue flame (cosmetic)' }, { lv: 7, vi: 'Lửa tím (giao diện)', en: 'Violet flame (cosmetic)' }]
});
const FLAMES = [['#ff7a1a', '#ffd45c', 1], ['#3aa0ff', '#bfe8ff', 4], ['#b45cff', '#f0c8ff', 7]];
let flameSel = Hub.get('flame', 0); if (!CAR.has(FLAMES[flameSel]?.[2] ?? 99)) flameSel = 0;

// ---------- Trạng thái ----------
let scene = 'menu', tab = Hub.get('tab', 'camp'), sel = Math.min(Hub.get('sel', 0), L.reach()), shopOpen = false;
let G = null, res = null, resT = 0;
const embers = [];
for (let i = 0; i < 40; i++) embers.push({ x: Math.random(), y: Math.random(), s: rand(0.4, 1), v: rand(0.03, 0.08), p: Math.random() * TAU });

function gaugeFor(kind, mult) {
  const g = ITEMS[kind].g, eye = prof.up.eye, D = G && G.mode !== 'duel' ? DF.d : { spd: 1, win: 1 };
  return { pos: Math.random(), dir: 1, v: g.v * mult * D.spd, sin: !!g.sin, jump: !!g.jump, drift: g.drift || 0, shrink: !!g.shrink, jitter: !!g.jitter, zc: rand(0.3, 0.7), zw: 0.2 * (1 + eye * 0.08) * D.win, pw: 0.07 * (1 + eye * 0.08) * D.win, dd: 1, t: Math.random() * 10, jv: 1 };
}
function newSmith(kind, mult) {
  return { kind, prog: 0, strikes: 0, sum: 0, cracks: 0, heat: 1, dents: [], crackLines: [], gauge: gaugeFor(kind, mult), reheat: 0, ham: 0, done: 0, shatter: 0, wob: 0, combo: 0, fever: 0, made: 0, items: [], mult, lastQ: 0, cool: 0 };
}
function dayPlan(d) {
  const pool = KINDS.filter((k) => ITEMS[k].day <= d), boss = d % 5 === 4, n = Math.min(5, 2 + Math.floor(d / 5));
  const orders = [];
  for (let i = 0; i < n; i++) orders.push(i === 0 && d >= 1 ? pool[pool.length - 1 - (d % Math.min(3, pool.length))] : pick(pool));
  if (boss) orders.push('rune');
  const mult = 1 + d * 0.028;
  const time = Math.round(orders.reduce((a, k) => a + ITEMS[k].n * 1.25 + 4.5, 0) * (1.22 - d * 0.006) * DF.d.time);
  return { orders, mult, time, boss };
}
function start(mode, day = 0) {
  CAR.begin(); P.clear();
  G = { mode, day, t: 0, gold: 0, perfect: 0, best: 0, over: false, intro: 1.2, hearts: 3 + (mode === 'duel' ? 0 : DF.d.life), q: [], wins: [0, 0], di: mode === 'duel' ? 1 : DF.i, crack: mode === 'duel' ? 3 : 3 + DF.d.life };
  if (mode === 'camp') { const pl = dayPlan(day); Object.assign(G, pl, { left: pl.time, queue: pl.orders.slice(), doneN: 0 }); G.sm = [newSmith(G.queue[0], G.mult)]; }
  else if (mode === 'endless') { G.n = 0; G.queue = [pick(['dagger', 'sword'])]; G.mult = 1; G.patience = 1; G.sm = [newSmith(G.queue[0], 1)]; G.pmax = 16 * DF.d.time; G.pt = G.pmax; }
  else { const r = online ? rng(online.seed) : Math.random, D7 = ['dagger', 'sword', 'axe', 'shield', 'spear', 'helm', 'katana'], seq = []; for (let i = 0; i < 5; i++) seq.push(D7[Math.floor(r() * 7)]); G.seq = seq; G.sm = [newSmith(seq[0], 1.15), newSmith(seq[0], 1.15)]; if (online) { G.online = true; G.sm[1].mirror = true; } }
  if (!online && net.active) net.leave(true);
  scene = 'play'; res = null; S.nav = false; Hub.started(); sfx.whoosh(0.6);
}
function cfgFever() { return 4 + prof.up.bel * 0.3; }
function strike(i) {
  if (scene !== 'play' || !G || G.over || G.intro > 0) return;
  const s = G.sm[i]; if (!s || s.reheat > 0 || s.done > 0 || s.shatter > 0) return;
  const g = s.gauge, d = Math.abs(g.pos - g.zc), fv = s.fever > 0 ? 1.6 : 1;
  s.ham = 1; s.strikes++;
  const cold = s.heat < 0.18;
  let q = 0, kind = 'miss';
  if (!cold && d <= g.pw / 2 * fv) { q = 1; kind = 'perfect'; } else if (!cold && d <= g.zw / 2 * fv) { q = 0.6; kind = 'good'; }
  const ox = rand(-0.4, 0.4), [ax, ay, sc] = anvilPos(i);
  const hx = ax + ox * sc * 0.6, hy = ay - sc * 0.14;
  if (q > 0) {
    s.sum += q; s.prog += (q === 1 ? 1 + prof.up.ham * 0.08 : 0.62 + prof.up.ham * 0.06) / ITEMS[s.kind].n;
    s.dents.push([ox * 0.9, rand(-0.06, 0.06), q]);
    const col = s.fever > 0 ? ['#fff6c0', '#ffd45c', '#fff'] : ['#ffd45c', '#ff9a2a', '#fff3b0'];
    P.burst(hx, hy, col, q === 1 ? 26 : 14, q === 1 ? 340 : 230, { g: 600, a: -Math.PI / 2, spread: 2.6, life: 0.55, r: 2.2, shape: 'line', drag: 0.6 });
    P.ring(hx, hy, q === 1 ? '#ffe9a0' : 'rgba(255,200,120,.8)', q === 1 ? 70 : 44, 0.35, 5);
    if (q === 1) { s.combo++; G.perfect++; CAR.add('perfect'); CAR.max('combo', s.combo); G.best = Math.max(G.best, s.combo); if (s.combo >= 10) Hub.unlock('perfect10'); if (s.combo % 5 === 0) { s.fever = cfgFever(); sfx.win(); P.text(hx, hy - 70, T('LỬA VÀNG!', 'GOLDEN FIRE!'), '#ffd45c', 26); } }
    else s.combo = 0;
    sfx.clang(q === 1 ? 1.15 + Math.min(s.combo, 8) * 0.03 : 0.95); shake(S, q === 1 ? 0.32 : 0.22); hitstop(S, q === 1 ? 0.05 : 0.03);
    P.text(hx, hy - 40, q === 1 ? T('Hoàn hảo!', 'Perfect!') + (s.combo > 1 ? ' ×' + s.combo : '') : T('Tốt', 'Good'), q === 1 ? '#ffe68a' : '#bfe3ff', q === 1 ? 22 : 18);
    Hub.vibrate(q === 1 ? 18 : 10);
    s.heat = Math.max(0, s.heat - 0.05);
  } else {
    s.combo = 0; s.cracks++; s.wob = 1;
    s.crackLines.push(crackPath(ox));
    sfx.thud(0.8); noise(0.12, 0.35, { f: 3000, q: 4 }); shake(S, 0.45); Hub.vibrate([20, 30, 20]);
    P.burst(hx, hy, ['#6b6470', '#9a8f8a', '#3b3437'], 10, 160, { g: 700, life: 0.6, shape: 's', r: 3 });
    P.text(hx, hy - 40, cold ? T('Nguội rồi!', 'Too cold!') : T('Trượt!', 'Miss!'), '#ff8a8a', 20);
    if (s.cracks >= (G.crack || 3)) return shatter(i);
  }
  // kim: các kiểu thay đổi sau mỗi nhát
  if (g.jump) g.zc = clamp(g.zc + (Math.random() < 0.5 ? -1 : 1) * rand(0.2, 0.45), 0.15, 0.85);
  if (g.shrink) { g.zw = Math.max(0.09, g.zw * 0.93); g.pw = Math.max(0.035, g.pw * 0.94); }
  if (s.prog >= 0.999) finish(i);
}
function crackPath(ox) { const pts = [[ox * 0.9, -0.1]]; for (let k = 0; k < 4; k++) pts.push([pts[k][0] + rand(-0.05, 0.05), pts[k][1] + 0.06]); return pts; }
function shatter(i) {
  const s = G.sm[i], [ax, ay, sc] = anvilPos(i);
  s.shatter = 1; s.combo = 0; sfx.boom(); shake(S, 0.8); flash(S, '#ff5a3a', 0.4);
  for (let k = 0; k < 16; k++) P.add({ x: ax + rand(-0.5, 0.5) * sc, y: ay - sc * 0.15, vx: rand(-260, 260), vy: rand(-420, -120), g: 900, life: 1.1, r: rand(3, 7), shape: 's', c: rgb(heatRGB(s.heat)), vr: rand(-10, 10), drag: 0.2 });
  P.text(ax, ay - sc * 0.5, T('Vỡ mất rồi!', 'Shattered!'), '#ff6a5a', 26);
  if (G.mode === 'endless') { G.hearts--; if (G.hearts <= 0) { const g0 = G; setTimeout(() => { if (G === g0) endRun(); }, 900); } }
}
function finish(i) {
  const s = G.sm[i], q = s.sum / s.strikes, stars = q >= 0.9 ? 3 : q >= 0.7 ? 2 : 1, [ax, ay, sc] = anvilPos(i);
  s.done = 1; s.lastQ = q;
  const base = ITEMS[s.kind].gold * (0.5 + q * 0.8) * (1 + prof.up.anv * 0.12) * (G.mode === 'endless' ? 1 + G.n * 0.04 : 1);
  const gold = Math.round(base * (G.mode === 'duel' ? 1 : DF.d.sc));
  s.items.push({ kind: s.kind, q, stars, gold });
  if (G.mode !== 'duel') { G.gold += gold; CAR.add('gold', gold); }
  CAR.add('items'); if (stars === 3) CAR.add('flawless');
  prof.made++; Hub.unlock('first');
  if (s.kind === 'rune' && q >= 0.999) Hub.unlock('legend');
  sfx.win(); noise(0.9, 0.3, { f: 4000, to: 800, q: 0.6, delay: 0.25 });
  for (let k = 0; k < 18; k++) P.add({ x: ax + rand(-0.4, 0.4) * sc, y: ay - sc * 0.1, vx: rand(-30, 30), vy: rand(-120, -50), g: -20, life: rand(0.8, 1.5), r: rand(8, 16), c: 'rgba(230,236,245,.35)', drag: 0.8, grow: 1.5 });
  P.text(ax, ay - sc * 0.55, '★'.repeat(stars) + (G.mode !== 'duel' ? '  +' + gold : ''), '#ffd45c', 24, { life: 1.3 });
}
function nextItem(i) {
  const s = G.sm[i];
  if (G.mode === 'camp') {
    if (s.done) { G.queue.shift(); G.doneN++; }
    if (!G.queue.length) return endRun(true);
    G.sm[i] = keep(newSmith(G.queue[0], G.mult), s);
  } else if (G.mode === 'endless') {
    if (s.done) { G.n++; G.mult = 1 + G.n * 0.035 * DF.d.ramp; if (G.n >= 25) Hub.unlock('endless25'); }
    const pool = KINDS.filter((k) => k !== 'rune' && ITEMS[k].day <= G.n * 1.3); const k = G.n > 0 && G.n % 10 === 9 ? 'rune' : pick(pool);
    G.sm[i] = keep(newSmith(k, G.mult), s); G.pmax = Math.max(8 * DF.d.time, (ITEMS[k].n * 2.1 + 3 - G.n * 0.12 * DF.d.ramp) * DF.d.time); G.pt = G.pmax;
  } else {
    const n = s.items.length; G.wins[i] = n;
    if (n >= 5 && G.online) { G.over = true; G.waitRes = true; if (net.host) net.over({ w: 0 }); else net.send({ k: 'done' }); return; }
    if (n >= 5) return endDuel(i);
    G.sm[i] = keep(newSmith(G.seq[n], 1.15 + n * 0.05), s);
  }
}
function keep(ns, os) { ns.items = os.items; ns.combo = os.combo; ns.fever = os.fever; return ns; }
function endRun(won) {
  if (G.over) return; G.over = true;
  const items = G.sm[0].items, avg = items.length ? items.reduce((a, b) => a + b.q, 0) / items.length : 0;
  prof.gold += G.gold; prof.total += G.gold; if (prof.total >= 2000) Hub.unlock('rich');
  const lines = [T('Món rèn: ', 'Items: ') + items.length + ' · ' + T('Chất lượng TB ', 'Avg quality ') + Math.round(avg * 100) + '%', T('Hoàn hảo: ', 'Perfects: ') + G.perfect + ' · ' + T('Chuỗi dài nhất ', 'Best chain ') + G.best];
  const cl = CAR.end((G.gold / 3 + G.perfect * 2) * DF.d.xp); saveProf(); lines.unshift(DF.line(G.di));
  if (G.mode === 'camp') {
    const stars = won ? (avg >= 0.92 ? 3 : avg >= 0.75 ? 2 : 1) : 0;
    if (won) { L.set(G.day, stars, G.gold, G.di); if (G.day >= 9) Hub.unlock('day10'); if (L.reach() >= DAYS - 1 && L.get(DAYS - 1) > 0) Hub.unlock('day30'); if (L.total() >= DAYS * 3) Hub.unlock('master'); Hub.saveScore(L.total(), { mode: 'camp' }); }
    res = { won, stars: won ? stars : 0, title: won ? T('Xong ngày ' + (G.day + 1) + '!', 'Day ' + (G.day + 1) + ' done!') : T('Hết giờ rồi!', 'Out of time!'), sub: won ? T('Khách hàng rất hài lòng', 'Happy customers') : T('Còn ' + G.queue.length + ' đơn chưa xong', G.queue.length + ' orders left'), score: '+' + G.gold + ' ' + T('vàng', 'gold'), lines: lines.concat(cl.slice(0, 2)) };
    res.buttons = [{ id: 'r-menu', label: T('Menu', 'Menu'), color: '#3b3852', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Lại', 'Retry'), color: '#4b3fb8', icon: icons.retry, on: () => start('camp', G.day) }];
    if (won && G.day < DAYS - 1) res.buttons.push({ id: 'r-next', label: T('Ngày tiếp', 'Next day'), color: '#d9601a', icon: icons.next, def: true, on: () => { sel = G.day + 1; Hub.set('sel', sel); start('camp', sel); } });
    else res.buttons[1].def = true;
    resT = 0; scene = 'result'; S.nav = true; S.focusId = null;
    won ? sfx.win() : sfx.lose();
  } else {
    const prevBest = Hub.best('endless') || 0, rec = G.gold > prevBest;
    prof.endless = Math.max(prof.endless, G.n); saveProf(); Hub.saveScore(G.gold, { mode: 'endless' });
    showRes({ won: rec, title: rec ? T('Kỷ lục mới!', 'New record!') : T('Lò rèn đóng cửa', 'Forge closed'), sub: T('Món đã rèn: ', 'Items forged: ') + G.n + ' · ' + T('Kỷ lục: ', 'Best: ') + fmt(Math.max(prevBest, G.gold)), score: fmt(G.gold) + ' ' + T('vàng', 'gold'), lines: [T('Hoàn hảo: ', 'Perfects: ') + G.perfect + ' · ' + T('Chuỗi dài nhất ', 'Best chain ') + G.best].concat(cl.slice(0, 2)) }, 'endless');
  }
}
function showRes(r, mode) {
  res = r; r.buttons = [{ id: 'r-menu', label: T('Menu', 'Menu'), color: '#3b3852', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Chơi lại', 'Play again'), color: '#d9601a', icon: icons.retry, def: true, on: () => start(mode) }];
  resT = 0; scene = 'result'; S.nav = true; S.focusId = null; r.won ? sfx.win() : sfx.lose();
}
function endDuel(w) {
  if (G.over) return; G.over = true; Hub.unlock('duel');
  showRes({ won: true, title: T('Thợ ' + (w + 1) + ' thắng!', 'Smith ' + (w + 1) + ' wins!'), sub: T('Đấu rèn 5 món', 'Five-item forge duel'), score: G.sm[0].items.length + ' – ' + G.sm[1].items.length, lines: [T('Hoàn hảo: ', 'Perfects: ') + G.perfect] }, 'duel');
}
function toMenu() { if (net.active) net.leave(true); online = null; scene = 'menu'; G = null; S.nav = true; S.focusId = null; Hub.set('tab', tab); }
function reheat(i) {
  if (scene !== 'play' || !G || G.over) return; const s = G.sm[i];
  if (!s || s.reheat > 0 || s.done || s.shatter || s.heat > 0.92) return;
  s.reheat = 1; sfx.whoosh(0.5); noise(0.8, 0.2, { f: 300, to: 900, type: 'lowpass', delay: 0.15 });
}

// ---------- Bố cục ----------
function halves() {
  if (!G || G.mode !== 'duel') return [{ x: 0, y: 0, w: S.W, h: S.H, rot: 0 }];
  // online: mình ở trái / dưới, đối thủ ở phải / trên, không xoay (mỗi người một máy)
  if (G.online) return S.W >= S.H ? [{ x: 0, y: 0, w: S.W / 2, h: S.H, rot: 0 }, { x: S.W / 2, y: 0, w: S.W / 2, h: S.H, rot: 0 }] : [{ x: 0, y: S.H / 2, w: S.W, h: S.H / 2, rot: 0 }, { x: 0, y: 0, w: S.W, h: S.H / 2, rot: 0 }];
  if (S.W >= S.H) return [{ x: 0, y: 0, w: S.W / 2, h: S.H, rot: 0 }, { x: S.W / 2, y: 0, w: S.W / 2, h: S.H, rot: 0 }];
  return [{ x: 0, y: S.H / 2, w: S.W, h: S.H / 2, rot: 0 }, { x: 0, y: 0, w: S.W, h: S.H / 2, rot: Math.PI }];
}
// vị trí đe (toạ độ màn hình, đã tính xoay) – dùng cho hạt hiệu ứng
function anvilPos(i) {
  const hv = halves()[i] || halves()[0], lay = layout(hv);
  if (!hv.rot) return [hv.x + lay.ax, hv.y + lay.ay, lay.sc];
  return [hv.x + hv.w - lay.ax, hv.y + hv.h - lay.ay, lay.sc];
}
function layout(hv) {
  const w = hv.w, h = hv.h, duel = G && G.mode === 'duel';
  const top = duel ? 44 : 92, gh = 34, gy = h - (duel ? 64 : 96);
  const sc = Math.min(w * 0.7, (gy - top) * 1.25, 330), ax = w / 2, ay = top + (gy - top) * 0.6;
  return { sc, ax, ay, gx: Math.max(18, w / 2 - Math.min(230, w * 0.42)), gw: Math.min(460, w * 0.84), gy, gh, rb: rbox(gy) };
}
// [w27] nút Nung to theo cỡ thật trên màn hình (≥ ~84 px CSS trên điện thoại) để bấm bằng ngón cái
function rbox(gy) {
  const s = Math.max(58, Math.min(96, 84 / S.k));
  return { x: 16, y: gy - s - 18, s };
}

// ---------- Cập nhật ----------
function update(dt) {
  P.update(dt);
  for (const e of embers) { e.y -= e.v * dt; e.p += dt * 2; if (e.y < -0.05) { e.y = 1.05; e.x = Math.random(); } }
  if (scene === 'result') resT += dt;
  if (scene !== 'play' || !G) return;
  if (G.intro > 0) { G.intro -= dt; if (G.intro <= 0) sfx.clang(1.3); return; }
  if (G.over) return;
  if (G.online) { if (net.hold) return; net.push(packSmith(G.sm[0])); }
  G.t += dt;
  if (G.mode === 'camp') { G.left -= dt; if (G.left <= 10 && Math.ceil(G.left) !== Math.ceil(G.left + dt)) sfx.tick(1.2); if (G.left <= 0) { G.left = 0; return endRun(false); } }
  if (G.mode === 'endless') { const s = G.sm[0]; if (!s.done && !s.shatter) { G.pt -= dt; if (G.pt <= 0) { G.pt = 0; G.hearts--; P.text(S.W / 2, S.H * 0.3, T('Khách bỏ đi!', 'Customer left!'), '#ff8a8a', 24); sfx.bad(); s.shatter = 0.01; s.items = s.items; if (G.hearts <= 0) return endRun(); } } }
  G.sm.forEach((s, i) => {
    if (s.mirror) return;
    const g = s.gauge;
    s.ham = Math.max(0, s.ham - dt * 5); s.wob = Math.max(0, s.wob - dt * 3);
    if (s.fever > 0) { s.fever -= dt; s.heat = 1; }
    if (s.reheat > 0) { s.reheat -= dt / (1.1 - prof.up.bel * 0.1); s.heat = Math.min(1, s.heat + dt * 2.2); if (s.reheat <= 0) { s.reheat = 0; s.heat = 1; } return; }
    if (s.done > 0) { s.done += dt; if (s.done > 1.5) nextItem(i); return; }
    if (s.shatter > 0) { s.shatter += dt; if (s.shatter > 1.1 && !G.over) { const ns = keep(newSmith(s.kind, s.mult), s); G.sm[i] = ns; if (G.mode === 'endless') { ns.done = 0; nextItemAfterLeave(i, s); } } return; }
    s.heat = Math.max(0, s.heat - dt * 0.085 * (1 - prof.up.bel * 0.12) * (G.mode === 'duel' ? 1.1 : 1 / DF.d.time));
    if (s.heat < 0.18 && !s.coldWarn) { s.coldWarn = 1; sfx.tick(0.6); } if (s.heat > 0.3) s.coldWarn = 0;
    g.t += dt;
    let v = g.v * (g.jitter ? 0.6 + 0.8 * (0.5 + 0.5 * Math.sin(g.t * 2.3) * Math.sin(g.t * 3.7)) : 1);
    if (g.sin) { g.ph = (g.ph || 0) + dt * v * 1.6; g.pos = 0.5 - 0.5 * Math.cos(g.ph); }
    else { g.pos += g.dir * v * dt; if (g.pos > 1) { g.pos = 2 - g.pos; g.dir = -1; } if (g.pos < 0) { g.pos = -g.pos; g.dir = 1; } }
    if (g.drift) { g.zc += g.dd * g.drift * dt * 0.5; if (g.zc > 0.85) g.dd = -1; if (g.zc < 0.15) g.dd = 1; }
  });
}
function nextItemAfterLeave(i, old) { const ns = G.sm[i]; const pool = KINDS.filter((k) => k !== 'rune' && ITEMS[k].day <= G.n * 1.3); G.sm[i] = keep(newSmith(pick(pool), G.mult), old); G.pmax = Math.max(8 * DF.d.time, (ITEMS[G.sm[i].kind].n * 2.1 + 3 - G.n * 0.12 * DF.d.ramp) * DF.d.time); G.pt = G.pmax; void ns; }

// ---------- Vẽ ----------
function bg(w, h, fl) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a1018'); g.addColorStop(0.6, '#2a1712'); g.addColorStop(1, '#120b0a'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // tường gạch
  ctx.globalAlpha = 0.18; ctx.fillStyle = '#5a3628';
  const bh = 22; for (let y = 0, r = 0; y < h * 0.7; y += bh, r++) for (let x = (r % 2) * -26; x < w; x += 52) { ctx.beginPath(); ctx.roundRect(x + 2, y + 2, 48, bh - 4, 3); ctx.fill(); }
  ctx.globalAlpha = 1;
  // lò lửa phía sau
  const fx = w * 0.5, fy = h * 0.42, fr = Math.min(w, h) * 0.38, fl0 = FLAMES[fl];
  const rg = ctx.createRadialGradient(fx, fy, 4, fx, fy, fr * 1.6); rg.addColorStop(0, fl0[0] + '66'); rg.addColorStop(0.5, fl0[0] + '22'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1b1210'; ctx.beginPath(); ctx.moveTo(fx - fr, h * 0.7); ctx.lineTo(fx - fr * 0.8, fy - fr * 0.55); ctx.quadraticCurveTo(fx, fy - fr * 0.95, fx + fr * 0.8, fy - fr * 0.55); ctx.lineTo(fx + fr, h * 0.7); ctx.fill();
  const mouth = ctx.createRadialGradient(fx, fy + fr * 0.1, 2, fx, fy + fr * 0.1, fr * 0.55); mouth.addColorStop(0, fl0[1]); mouth.addColorStop(0.45, fl0[0]); mouth.addColorStop(1, '#3a1208');
  ctx.fillStyle = mouth; ctx.beginPath(); ctx.ellipse(fx, fy + fr * 0.12, fr * 0.5, fr * 0.36, 0, Math.PI, 0); ctx.lineTo(fx + fr * 0.5, fy + fr * 0.3); ctx.lineTo(fx - fr * 0.5, fy + fr * 0.3); ctx.fill();
  // lưỡi lửa
  for (let k = 0; k < 7; k++) { const x = fx + (k - 3) * fr * 0.13, hh = fr * (0.18 + 0.12 * Math.sin(S.t * 7 + k * 1.7)); ctx.fillStyle = k % 2 ? fl0[1] + 'cc' : fl0[0] + 'dd'; ctx.beginPath(); ctx.moveTo(x - fr * 0.07, fy + fr * 0.3); ctx.quadraticCurveTo(x - fr * 0.04, fy + fr * 0.3 - hh * 0.7, x + Math.sin(S.t * 5 + k) * 4, fy + fr * 0.3 - hh); ctx.quadraticCurveTo(x + fr * 0.04, fy + fr * 0.3 - hh * 0.6, x + fr * 0.07, fy + fr * 0.3); ctx.fill(); }
  // tàn lửa
  for (const e of embers) { ctx.globalAlpha = 0.4 + 0.4 * Math.sin(e.p); ctx.fillStyle = fl0[1]; ctx.beginPath(); ctx.arc(e.x * w + Math.sin(e.p) * 8, e.y * h, 1.6 * e.s, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  // sàn
  const fg = ctx.createLinearGradient(0, h * 0.7, 0, h); fg.addColorStop(0, '#2b1d18'); fg.addColorStop(1, '#140d0b'); ctx.fillStyle = fg; ctx.fillRect(0, h * 0.7, w, h * 0.3);
}
function drawAnvil(ax, ay, sc) {
  const gold = Hub.get('anvil', 0) && CAR.has(2), c1 = gold ? '#d9a63a' : '#4a4f5c', c2 = gold ? '#8a6418' : '#262a33', c3 = gold ? '#ffe19a' : '#7d8596';
  ctx.save(); ctx.translate(ax, ay);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, sc * 0.42, sc * 0.5, sc * 0.06, 0, 0, TAU); ctx.fill();
  // chân
  ctx.fillStyle = '#3a2418'; ctx.beginPath(); ctx.roundRect(-sc * 0.26, sc * 0.18, sc * 0.52, sc * 0.24, 6); ctx.fill();
  ctx.fillStyle = '#4e3020'; ctx.fillRect(-sc * 0.26, sc * 0.18, sc * 0.52, sc * 0.04);
  // thân đe
  const g = ctx.createLinearGradient(0, -sc * 0.02, 0, sc * 0.2); g.addColorStop(0, c3); g.addColorStop(0.15, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(-sc * 0.56, -sc * 0.02); ctx.quadraticCurveTo(-sc * 0.42, sc * 0.02, -sc * 0.36, sc * 0.08);
  ctx.lineTo(-sc * 0.16, sc * 0.1); ctx.lineTo(-sc * 0.2, sc * 0.19); ctx.lineTo(sc * 0.2, sc * 0.19); ctx.lineTo(sc * 0.16, sc * 0.1); ctx.lineTo(sc * 0.4, sc * 0.08); ctx.lineTo(sc * 0.42, -sc * 0.02); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c3; ctx.fillRect(-sc * 0.5, -sc * 0.035, sc * 0.92, sc * 0.03);
  ctx.restore();
}
function drawMetal(s, ax, ay, sc) {
  const done = s.done > 0, p = done ? 1 : Math.min(1, s.prog), shat = s.shatter > 0;
  if (shat) return;
  const L2 = sc * 0.62, wob = Math.sin(S.t * 60) * s.wob * 3;
  let mx = ax, my = ay - sc * 0.07, alpha = 1;
  if (s.reheat > 0) { const k = Math.sin((1 - s.reheat) * Math.PI); my -= k * sc * 0.5; alpha = 1 - k * 0.6; }
  if (done) { const k = ease.out(Math.min(1, s.done / 0.6)); my -= k * sc * 0.18; }
  const heat = done ? Math.max(0, 0.75 - s.done * 1.5) : s.heat, c = heatRGB(heat), fev = s.fever > 0;
  const pts = outline(s.kind, p);
  ctx.save(); ctx.translate(mx + wob, my); ctx.globalAlpha = alpha;
  if (done && s.done > 0.4) { const r = sc * 0.55 * (0.8 + 0.2 * Math.sin(S.t * 4)); const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, r); rg.addColorStop(0, 'rgba(255,230,140,.45)'); rg.addColorStop(1, 'rgba(255,230,140,0)'); ctx.fillStyle = rg; ctx.fillRect(-r, -r, r * 2, r * 2); }
  ctx.shadowColor = rgb(c, 0.9); ctx.shadowBlur = heat * 28 + (fev ? 20 : 0);
  ctx.beginPath(); pts.forEach(([x, y], k) => (k ? ctx.lineTo(x * L2, y * L2) : ctx.moveTo(x * L2, y * L2))); ctx.closePath();
  const g = ctx.createLinearGradient(0, -L2 * 0.3, 0, L2 * 0.3);
  if (done && heat < 0.35) { g.addColorStop(0, '#f2f5fa'); g.addColorStop(0.45, '#b7c0cf'); g.addColorStop(0.55, '#7b8496'); g.addColorStop(1, '#cfd6e2'); }
  else { const hi = heatRGB(Math.min(1, heat + 0.18)), lo = heatRGB(Math.max(0, heat - 0.2)); g.addColorStop(0, rgb(hi)); g.addColorStop(0.5, rgb(c)); g.addColorStop(1, rgb(lo)); }
  ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,' + (done && heat < 0.35 ? 0.7 : 0.3) + ')'; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 2; k < NPT - 1; k++) { const [x, y] = pts[k]; k === 2 ? ctx.moveTo(x * L2, y * L2 + 2) : ctx.lineTo(x * L2, y * L2 + 2); } ctx.stroke();
  // vết búa + vết nứt
  ctx.save(); ctx.clip();
  for (const [dx, dy, q] of s.dents) { ctx.fillStyle = q === 1 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(dx * L2 * 0.9, dy * L2, L2 * 0.05, L2 * 0.03, 0, 0, TAU); ctx.fill(); }
  if (s.kind === 'rune' && p > 0.5) { ctx.fillStyle = 'rgba(120,220,255,' + (0.35 + 0.3 * Math.sin(S.t * 3)) + ')'; for (let k = 0; k < 6; k++) { ctx.fillRect(L2 * (-0.35 + k * 0.17), -2, L2 * 0.06, 4); } }
  ctx.restore();
  ctx.strokeStyle = '#1a0f0c'; ctx.lineWidth = 2;
  for (const cl of s.crackLines) { ctx.beginPath(); cl.forEach(([x, y], k) => (k ? ctx.lineTo(x * L2, y * L2) : ctx.moveTo(x * L2, y * L2))); ctx.stroke(); }
  // chuôi khi xong
  if (done && s.kind !== 'shield' && s.kind !== 'helm') { const sh = SHAPE[s.kind], x0 = sh.x0 * L2; ctx.fillStyle = '#5a3420'; ctx.beginPath(); ctx.roundRect(x0 - L2 * 0.26, -L2 * 0.045, L2 * 0.28, L2 * 0.09, 4); ctx.fill(); ctx.fillStyle = '#c9962f'; ctx.beginPath(); ctx.roundRect(x0 - 3, -L2 * 0.12, 7, L2 * 0.24, 3); ctx.fill(); }
  ctx.restore();
}
function drawHammer(s, ax, ay, sc) {
  const k = s.ham, rest = 1.0 + Math.sin(S.t * 2.2) * 0.05, a = s.done > 0 ? 1.25 : rest * ease.out(1 - k);
  const len = sc * 0.5, hh = sc * 0.09, py = ay - sc * 0.145 - hh, px = ax + len;
  // cánh tay
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a2c1c'; ctx.lineWidth = sc * 0.13; ctx.beginPath(); ctx.moveTo(px + sc * 0.42, py + sc * 0.52); ctx.lineTo(px + sc * 0.2, py + sc * 0.17); ctx.stroke();
  ctx.strokeStyle = '#c98a5e'; ctx.lineWidth = sc * 0.1; ctx.beginPath(); ctx.moveTo(px + sc * 0.24, py + sc * 0.2); ctx.lineTo(px + sc * 0.04, py + sc * 0.02); ctx.stroke();
  ctx.restore();
  ctx.save(); ctx.translate(px, py); ctx.rotate(a);
  ctx.fillStyle = '#7a4b2a'; ctx.beginPath(); ctx.roundRect(-len, -sc * 0.022, len + sc * 0.05, sc * 0.044, sc * 0.02); ctx.fill();
  ctx.fillStyle = '#a36d3e'; ctx.fillRect(-len, -sc * 0.022, len, sc * 0.012);
  const hg = ctx.createLinearGradient(-len - sc * 0.07, 0, -len + sc * 0.07, 0); hg.addColorStop(0, '#5d6575'); hg.addColorStop(0.35, '#d7dde8'); hg.addColorStop(1, '#3a404c');
  ctx.fillStyle = hg; ctx.beginPath(); ctx.roundRect(-len - sc * 0.07, -hh, sc * 0.14, hh * 2, sc * 0.02); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-len - sc * 0.07, -hh, sc * 0.14, sc * 0.015);
  ctx.restore();
  // găng tay nắm cán
  ctx.fillStyle = '#6a3d22'; ctx.beginPath(); ctx.arc(px + sc * 0.01, py, sc * 0.055, 0, TAU); ctx.fill();
}
function drawGauge(s, lay) {
  const g = s.gauge, { gx, gy, gw, gh } = lay, fv = s.fever > 0 ? 1.6 : 1;
  S.rr(gx - 4, gy - 4, gw + 8, gh + 8, 14, 'rgba(0,0,0,.5)');
  const bg2 = ctx.createLinearGradient(gx, 0, gx + gw, 0); bg2.addColorStop(0, '#3a1f1a'); bg2.addColorStop(0.5, '#4a2a20'); bg2.addColorStop(1, '#3a1f1a');
  S.rr(gx, gy, gw, gh, 10, bg2);
  const zw = Math.min(1, g.zw * fv), pw = Math.min(1, g.pw * fv);
  S.rr(gx + (g.zc - zw / 2) * gw, gy + 3, zw * gw, gh - 6, 6, s.fever > 0 ? '#ffd45c88' : '#3ddc9788');
  S.rr(gx + (g.zc - pw / 2) * gw, gy + 3, pw * gw, gh - 6, 5, s.fever > 0 ? '#fff6c0' : '#ffd45c');
  // kim
  const mx = gx + g.pos * gw;
  ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.roundRect(mx - 3, gy - 8, 6, gh + 16, 3); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(mx - 8, gy - 12); ctx.lineTo(mx + 8, gy - 12); ctx.lineTo(mx, gy - 3); ctx.fill();
  // tiến độ món
  const p = Math.min(1, s.prog);
  S.rr(gx, gy + gh + 10, gw, 6, 3, 'rgba(255,255,255,.12)'); S.rr(gx, gy + gh + 10, Math.max(6, gw * p), 6, 3, '#ffb34a');
  for (let k = 0; k < 3; k++) { ctx.fillStyle = k < s.cracks ? '#ff5a4a' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(gx + gw - 8 - k * 16, gy - 18, 5, 0, TAU); ctx.fill(); }
  S.text(T(ITEMS[s.kind].vi, ITEMS[s.kind].en), gx + gw / 2, gy - 18, { size: 14, color: '#ffe3b0', maxW: gw * 0.4 });
}
function drawReheat(s, lay, i) {
  const b = lay.rb, cx = b.x + b.s / 2, cy = b.y + b.s / 2;
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, b.s / 2, 0, TAU); ctx.fillStyle = 'rgba(20,10,8,.7)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, b.s / 2 - 5, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgb(heatRGB(s.heat)); ctx.beginPath(); ctx.arc(cx, cy, b.s / 2 - 5, -Math.PI / 2, -Math.PI / 2 + TAU * s.heat); ctx.stroke();
  // biểu tượng ngọn lửa
  const low = s.heat < 0.3, pul = low ? 1 + 0.12 * Math.sin(S.t * 10) : 1;
  ctx.translate(cx, cy); ctx.scale(pul, pul); ctx.fillStyle = low ? '#ff7a3a' : '#ffb34a';
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.bezierCurveTo(10, -4, 12, 6, 0, 13); ctx.bezierCurveTo(-12, 6, -10, -4, 0, -14); ctx.fill();
  ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.moveTo(0, -3); ctx.bezierCurveTo(5, 2, 5, 8, 0, 11); ctx.bezierCurveTo(-5, 8, -5, 2, 0, -3); ctx.fill();
  ctx.restore();
  S.text(T('Nung', 'Heat'), cx, b.y + b.s + 10, { size: 11, color: 'rgba(255,255,255,.7)', weight: 700 });
  if (!s.mirror) S.ui.push({ id: 'heat' + i, x: b.x, y: b.y, w: b.s, h: b.s, pad: 6, focus: false, on: () => reheat(i), _abs: true });
}
function drawSmith(i, hv) {
  const s = G.sm[i], lay = layout(hv);
  if (s.mirror) { const v = net.sample(); if (v && v.a.g && v.b.g && v.a.kind === v.b.kind) s.gauge.pos = Math.abs(v.b.g.pos - v.a.g.pos) < 0.5 ? nlerp(v.a.g.pos, v.b.g.pos, v.k) : v.b.g.pos; }
  ctx.save(); ctx.translate(hv.x, hv.y); if (hv.rot) { ctx.translate(hv.w, hv.h); ctx.rotate(hv.rot); }
  ctx.beginPath(); ctx.rect(0, 0, hv.w, hv.h); ctx.clip();
  bg(hv.w, hv.h, flameSel);
  ctx.translate(S.fx.sx, S.fx.sy);
  drawAnvil(lay.ax, lay.ay, lay.sc);
  drawMetal(s, lay.ax, lay.ay, lay.sc);
  drawHammer(s, lay.ax, lay.ay, lay.sc);
  drawGauge(s, lay);
  if (s.fever > 0) { ctx.fillStyle = 'rgba(255,210,90,' + (0.08 + 0.05 * Math.sin(S.t * 8)) + ')'; ctx.fillRect(0, 0, hv.w, hv.h); }
  if (s.heat < 0.18 && !s.reheat && !s.done && !s.shatter) S.text(T('Kim loại nguội – bấm Nung!', 'Metal is cold – tap Heat!'), hv.w / 2, lay.gy - 46, { size: 15, color: '#9fd0ff', stroke: 'rgba(0,0,0,.6)' });
  ctx.restore();
  // nút nung (toạ độ màn hình, chưa xoay → tính lại)
  const b = lay.rb, rb = hv.rot ? { x: hv.x + hv.w - b.x - b.s, y: hv.y + hv.h - b.y - b.s, s: b.s } : { x: hv.x + b.x, y: hv.y + b.y, s: b.s };
  ctx.save(); if (hv.rot) { ctx.translate(rb.x + rb.s / 2, rb.y + rb.s / 2); ctx.rotate(Math.PI); ctx.translate(-rb.x - rb.s / 2, -rb.y - rb.s / 2); }
  drawReheat(s, { rb }, i); ctx.restore();
  if (G.mode === 'duel') {
    ctx.save(); ctx.translate(hv.x, hv.y); if (hv.rot) { ctx.translate(hv.w, hv.h); ctx.rotate(hv.rot); }
    S.text(G.online ? (i ? net.peerName : net.myName + ' (' + T('bạn', 'you') + ')') : T('Thợ ', 'Smith ') + (i + 1), 14, 22, { size: 16, align: 'left', color: i ? '#8fd0ff' : '#ffb38a', maxW: hv.w - 130 });
    for (let k = 0; k < 5; k++) { const ok = k < s.items.length; ctx.fillStyle = ok ? '#ffd45c' : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(hv.w - 20 - k * 20, 22, 7, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
}
function hud() {
  const hb = G.mode === 'duel' ? (S.W >= S.H ? { x: S.W / 2 - 20, y: 8 } : { x: S.W / 2 - 20, y: S.H / 2 - 20 }) : { x: 18, y: 17 };
  if (G.mode === 'camp') {
    S.rr(10, 10, S.W - 20, 70, 16, 'rgba(10,6,6,.6)');
    S.text(T('Ngày ', 'Day ') + (G.day + 1) + (G.boss ? ' · ' + T('Đơn hoàng gia', 'Royal order') : ''), 62, 28, { size: 15, align: 'left', color: G.boss ? '#ffd45c' : '#fff' });
    const tw = Math.min(200, S.W * 0.35), tx = S.W - 24 - tw, lowT = G.left < 10;
    S.rr(tx, 21, tw, 12, 6, 'rgba(255,255,255,.12)'); S.rr(tx, 21, Math.max(8, tw * G.left / G.time), 12, 6, lowT ? '#ff5a4a' : '#ffb34a');
    S.text(Math.ceil(G.left) + 's', tx - 8, 28, { size: 14, align: 'right', color: lowT ? '#ff8a7a' : '#fff' });
    // đơn hàng
    const all = G.orders, n = all.length, cw = Math.min(46, (S.W - 190) / n - 6);
    all.forEach((k, j) => { const x = 62 + j * (cw + 6), y = 44, doneO = j < G.doneN, cur = j === G.doneN; S.rr(x, y, cw, 30, 8, doneO ? 'rgba(61,220,151,.25)' : cur ? 'rgba(255,180,74,.3)' : 'rgba(255,255,255,.08)', cur ? '#ffb34a' : null, 1.5); miniItem(k, x + cw / 2, y + 15, cw * 0.8, doneO); });
    S.text(fmt(G.gold), S.W - 24, 60, { size: 20, align: 'right', color: '#ffd45c' }); coin(S.W - 34 - ctx.measureText(fmt(G.gold)).width - 6, 60, 8);
  } else if (G.mode === 'endless') {
    S.rr(10, 10, S.W - 20, 70, 16, 'rgba(10,6,6,.6)');
    for (let k = 0; k < 3; k++) heart(72 + k * 26, 30, 9, k < G.hearts);
    S.text(T('Món ', 'Item ') + (G.n + 1), 62, 60, { size: 14, align: 'left', color: 'rgba(255,255,255,.8)' });
    const tw = Math.min(200, S.W * 0.4), tx = S.W / 2 - tw / 2;
    S.text(T('Khách chờ', 'Patience'), S.W / 2, 22, { size: 11, color: 'rgba(255,255,255,.65)' });
    S.rr(tx, 32, tw, 10, 5, 'rgba(255,255,255,.12)'); S.rr(tx, 32, Math.max(6, tw * G.pt / G.pmax), 10, 5, G.pt / G.pmax < 0.3 ? '#ff5a4a' : '#3ddc97');
    S.text(fmt(G.gold), S.W - 24, 44, { size: 22, align: 'right', color: '#ffd45c' });
  }
  if (scene === 'play' && !G.over) S.btn({ id: 'home', x: hb.x, y: hb.y, w: 40, h: 40, r: 12, color: '#3a2a28', icon: icons.home, focus: false, on: toMenu });
}
function heart(x, y, r, on) { ctx.fillStyle = on ? '#ff4a6a' : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r); ctx.fill(); }
function coin(x, y, r) { ctx.fillStyle = '#c98a10'; ctx.beginPath(); ctx.arc(x, y + 1.5, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd45c'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, TAU); ctx.fill(); }
function miniItem(k, x, y, w, cold) {
  const pts = outline(k, 1); ctx.save(); ctx.translate(x, y); const s = w / 1.7;
  ctx.beginPath(); pts.forEach(([px, py], j) => (j ? ctx.lineTo(px * s, py * s) : ctx.moveTo(px * s, py * s))); ctx.closePath();
  ctx.fillStyle = cold ? '#d5dbe6' : k === 'rune' ? '#8fe0ff' : '#ffb34a'; ctx.fill(); ctx.restore();
}

// ---------- Menu ----------
function drawLogo(cx, y, sz) {
  ctx.save(); ctx.translate(cx, y);
  const g = ctx.createLinearGradient(0, -sz * 0.5, 0, sz * 0.5); g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ffb34a'); g.addColorStop(1, '#d9481a');
  ctx.font = '900 ' + sz + 'px ' + '"Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a0f08'; ctx.lineWidth = sz * 0.2; const tt = T('LÒ RÈN', 'RHYTHM'); ctx.strokeText(tt, 0, 0);
  ctx.fillStyle = g; ctx.shadowColor = '#ff7a1a'; ctx.shadowBlur = 18; ctx.fillText(tt, 0, 0); ctx.shadowBlur = 0;
  S.text(T('NHỊP BÚA', 'FORGE'), 0, sz * 0.78, { size: sz * 0.48, color: '#ffe3b0', stroke: '#2a0f08', weight: 900 });
  ctx.restore();
}
function menu() {
  bg(S.W, S.H, flameSel);
  const wide = S.W > S.H * 1.15, col = wide ? Math.min(380, S.W * 0.46) : Math.min(400, S.W - 24);
  const lx = wide ? S.W * 0.27 - col / 2 + 10 : S.W / 2 - col / 2, rx = wide ? S.W * 0.73 - col / 2 - 10 : lx;
  let y = wide ? 54 : 58;
  drawLogo(wide ? S.W * 0.27 : S.W / 2, y, wide ? 44 : 40);
  // đe trang trí
  if (wide) { const sc = Math.min(200, S.H * 0.36), ay = S.H - 170 - sc * 0.45; drawAnvil(S.W * 0.27, ay, sc); const demo = { kind: KINDS[Math.floor(S.t / 3) % 8], prog: 1, done: 0, heat: 0.75 + 0.25 * Math.sin(S.t * 2), dents: [], crackLines: [], wob: 0, fever: 0, reheat: 0, shatter: 0 }; drawMetal(demo, S.W * 0.27, ay, sc); }
  y = wide ? 26 : 128;
  // tab chế độ
  const tabs = [['camp', 'Chiến dịch', 'Campaign'], ['endless', 'Vô tận', 'Endless'], ['duel', '2 người', '2 players']], tw = (col - 12) / 3;
  tabs.forEach(([id, vi, en], j) => S.btn({ id: 't-' + id, x: rx + j * (tw + 6), y, w: tw, h: 40, r: 12, label: T(vi, en), size: 14, color: tab === id ? '#d9601a' : '#3a2a28', on: () => { tab = id; Hub.set('tab', tab); shopOpen = false; } }));
  y += 52;
  const bottom = S.H - 16;
  if (shopOpen) return shop(rx, y, col, bottom);
  if (tab === 'camp') {
    S.text(T('Ngày ', 'Day ') + (sel + 1) + ' / ' + DAYS + '  ·  ★ ' + L.total() + '/' + DAYS * 3, rx + col / 2, y + 8, { size: 14, color: '#ffe3b0' });
    y += 22;
    const avail = bottom - y - 66 - (wide ? 0 : 150);
    const used = levelGrid(S, L, rx, y, col, Math.max(80, avail), sel, (i) => { sel = i; Hub.set('sel', i); }, { cols: 6, rows: 5, boss: (i) => i % 5 === 4, color: '#7a3a20', bossColor: '#b8860b' });
    y += used + 8;
    const pl = dayPlan(sel);
    if (!wide) { const ch = CAR.draw(S, rx, y, col); y += ch + 10; }
    if (bottom - 66 - y >= 64) {
      S.panel(rx, y, col, 58, { r: 14, fill: 'rgba(20,10,8,.7)', blur: 8, oy: 2 });
      S.text(T('Đơn hàng', 'Orders'), rx + 12, y + 16, { size: 11, align: 'left', color: 'rgba(255,255,255,.6)' });
      const n = pl.orders.length, cw = Math.min(64, (col - 24) / n);
      pl.orders.forEach((k, j) => { const cx = rx + 12 + cw * j + cw / 2; miniItem(k, cx, y + 34, cw * 0.85, false); S.text(T(ITEMS[k].vi, ITEMS[k].en), cx, y + 50, { size: 9, color: '#ffe3b0', maxW: cw - 4, weight: 700 }); });
    }
    DF.btn(S, rx + col * 0.29 + 6, bottom - 54, col * 0.26, 52);
    S.btn({ id: 'shop', x: rx, y: bottom - 54, w: col * 0.29, h: 52, r: 16, label: T('Nâng cấp', 'Upgrades'), sub: fmt(prof.gold) + ' ' + T('vàng', 'gold'), color: '#3a2a28', size: 14, on: () => { shopOpen = true; } });
    S.btn({ id: 'go', x: rx + col * 0.55 + 12, y: bottom - 54, w: col * 0.45 - 12, h: 52, r: 16, label: T('Bắt đầu ngày ', 'Start day ') + (sel + 1), sub: pl.orders.length + T(' đơn · ', ' orders · ') + pl.time + 's', color: '#d9601a', def: true, icon: icons.play, on: () => start('camp', sel) });
  } else if (tab === 'endless') {
    const box = Math.min(150, bottom - y - 200);
    S.panel(rx, y, col, 118 + Math.max(0, box - 100) * 0, { fill: 'rgba(20,10,8,.7)' });
    S.text(T('Khách đến liên tục, mỗi người có thời gian chờ.', 'Customers keep coming, each with limited patience.'), rx + col / 2, y + 24, { size: 12.5, color: '#ffe3b0', maxW: col - 20, weight: 700 });
    S.text(T('Làm vỡ món hoặc để khách bỏ đi mất 1 tim.', 'A shattered item or a lost customer costs a heart.'), rx + col / 2, y + 44, { size: 12.5, color: '#ffe3b0', maxW: col - 20, weight: 700 });
    S.text(T('Kỷ lục: ', 'Best: ') + fmt(Hub.best('endless') || 0) + T(' vàng', ' gold') + ' · ' + prof.endless + T(' món', ' items'), rx + col / 2, y + 82, { size: 17, color: '#ffd45c' });
    y += 130;
    if (!wide) CAR.draw(S, rx, y, col);
    DF.btn(S, rx, bottom - 54, col * 0.36, 52);
    S.btn({ id: 'go', x: rx + col * 0.36 + 10, y: bottom - 54, w: col * 0.64 - 10, h: 52, r: 16, label: T('Mở lò!', 'Fire it up!'), color: '#d9601a', def: true, icon: icons.play, on: () => start('endless') });
  } else {
    S.panel(rx, y, col, 150, { fill: 'rgba(20,10,8,.7)' });
    const ls = Hub.isTouch ? [T('Mỗi người một nửa màn hình.', 'Each player gets half the screen.'), T('Chạm nửa của mình để gõ búa,', 'Tap your half to strike,'), T('nút lửa để nung lại.', 'the flame button to reheat.'), T('Ai rèn xong 5 món trước thắng!', 'First to forge 5 items wins!')]
      : [T('Thợ 1: F gõ búa · D nung', 'Smith 1: F strike · D heat'), T('Thợ 2: J gõ búa · K nung', 'Smith 2: J strike · K heat'), T('Hoặc chạm/nhấp vào nửa màn hình', 'Or tap/click your half'), T('Ai rèn xong 5 món trước thắng!', 'First to forge 5 items wins!')];
    ls.forEach((l, j) => S.text(l, rx + col / 2, y + 28 + j * 30, { size: 14, color: j === 3 ? '#ffd45c' : '#ffe3b0', maxW: col - 20, weight: 700 }));
    const nOk = Hub.net && Hub.net.supported, bw = nOk ? (col - 10) / 2 : col;
    S.btn({ id: 'go', x: rx, y: bottom - 54, w: bw, h: 52, r: 16, label: T('Đấu rèn!', 'Forge duel!'), sub: nOk ? T('cùng máy', 'one device') : undefined, color: '#d9601a', def: true, icon: icons.play, on: () => start('duel') });
    if (nOk) S.btn({ id: 'online', x: rx + bw + 10, y: bottom - 54, w: bw, h: 52, r: 16, label: '🌐 Online', sub: T('mỗi người một máy', 'one device each'), color: '#2b8f86', on: () => net.open() });
  }
  if (wide) CAR.draw(S, lx, S.H - 152, col);
}
function shop(x, y, w, bottom) {
  S.text(T('Xưởng nâng cấp', 'Upgrade workshop'), x + w / 2, y + 6, { size: 17, color: '#ffe3b0' });
  S.text(fmt(prof.gold) + ' ' + T('vàng', 'gold'), x + w / 2, y + 28, { size: 14, color: '#ffd45c' });
  y += 44;
  const rh = Math.min(64, (bottom - y - 120) / 4);
  UPG.forEach((u, j) => {
    const lv = prof.up[u.id], cost = upCost(lv), max = lv >= 5, yy = y + j * (rh + 8);
    S.panel(x, yy, w, rh, { r: 14, fill: 'rgba(30,16,12,.8)', blur: 8, oy: 2 });
    S.text(T(u.vi, u.en), x + 14, yy + rh * 0.32, { size: 14, align: 'left', color: '#fff', maxW: w * 0.5 });
    S.text(T(u.dvi, u.den), x + 14, yy + rh * 0.7, { size: 10.5, align: 'left', color: 'rgba(255,255,255,.65)', weight: 700, maxW: w - 140 });
    for (let k = 0; k < 5; k++) S.rr(x + w * 0.5 + k * 12 - 40, yy + rh * 0.32 - 4, 9, 9, 2, k < lv ? '#ffb34a' : 'rgba(255,255,255,.15)');
    S.btn({ id: 'up-' + u.id, x: x + w - 104, y: yy + (rh - 40) / 2, w: 92, h: 40, r: 12, label: max ? T('Tối đa', 'Max') : fmt(cost), size: 14, color: max ? '#3a2a28' : prof.gold >= cost ? '#2f9a6a' : '#5a3a34', disabled: max || prof.gold < cost, on: () => { prof.gold -= cost; prof.up[u.id]++; saveProf(); sfx.coin(); if (UPG.every((v) => prof.up[v.id] >= 5)) Hub.unlock('maxed'); } });
  });
  y += 4 * (rh + 8) + 4;
  // giao diện lửa / đe
  const fl = FLAMES.map((f, j) => j).filter((j) => CAR.has(FLAMES[j][2]));
  const bw = (w - 8) / 2;
  S.btn({ id: 'flame', x, y, w: bw, h: 44, r: 12, label: T('Lửa: ', 'Flame: ') + [T('Cam', 'Orange'), T('Xanh', 'Blue'), T('Tím', 'Violet')][flameSel], size: 13, color: '#3a2a28', disabled: fl.length < 2, on: () => { flameSel = fl[(fl.indexOf(flameSel) + 1) % fl.length]; Hub.set('flame', flameSel); } });
  S.btn({ id: 'anv', x: x + bw + 8, y, w: bw, h: 44, r: 12, label: T('Đe: ', 'Anvil: ') + (Hub.get('anvil', 0) ? T('Vàng', 'Gold') : T('Thép', 'Steel')), size: 13, color: '#3a2a28', disabled: !CAR.has(2), on: () => Hub.set('anvil', Hub.get('anvil', 0) ? 0 : 1) });
  S.btn({ id: 'back', x, y: bottom - 50, w, h: 48, r: 14, label: T('Quay lại', 'Back'), icon: icons.back, color: '#5a3a34', def: true, on: () => { shopOpen = false; } });
}

function render() {
  if (scene === 'menu') return menu();
  if (!G) return;
  const hs = halves();
  hs.forEach((hv, i) => drawSmith(i, hv));
  if (G.mode === 'duel') { ctx.fillStyle = '#000'; if (S.W >= S.H) ctx.fillRect(S.W / 2 - 2, 0, 4, S.H); else ctx.fillRect(0, S.H / 2 - 2, S.W, 4); }
  hud();
  P.draw(ctx);
  if (G.online && net.hold && !G.over) S.text(T('Đang chờ…', 'Waiting…'), S.W / 2, S.H * 0.5, { size: 26, color: '#fff', stroke: '#2a0f08' });
  if (G.intro > 0) { const k = clamp(G.intro / 1.2, 0, 1); S.text(G.mode === 'camp' ? T('Ngày ', 'Day ') + (G.day + 1) : G.mode === 'duel' ? T('Sẵn sàng!', 'Ready!') : T('Mở lò!', 'Open!'), S.W / 2, S.H * 0.42, { size: 40 + (1 - k) * 10, color: '#ffe3b0', stroke: '#2a0f08' }); if (G.mode === 'camp') S.text(T('Chạm để gõ búa khi kim vào vùng vàng', 'Tap to strike when the needle hits gold'), S.W / 2, S.H * 0.42 + 40, { size: 14, color: '#fff', stroke: 'rgba(0,0,0,.6)', maxW: S.W - 30 }); }
  if (scene === 'result' && res) resultCard(S, res, resT);
}

// ---------- Điều khiển ----------
function whichHalf(x, y) { if (G && G.online) return 0; const hs = halves(); for (let i = 0; i < hs.length; i++) { const h = hs[i]; if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return i; } return 0; }
S.handlers.down = (x, y) => { if (scene === 'play' && G && !G.over) strike(whichHalf(x, y)); };
S.handlers.key = (c) => {
  if (scene !== 'play' || !G) { if (scene === 'menu' && c === 'Escape' && shopOpen) shopOpen = false; return; }
  if (G.mode === 'duel' && !G.online) { if (c === 'KeyF') strike(0); else if (c === 'KeyD') reheat(0); else if (c === 'KeyJ') strike(1); else if (c === 'KeyK') reheat(1); return; }
  if (['Space', 'KeyF', 'KeyJ', 'Enter', 'ArrowDown'].includes(c)) strike(0); else if (['KeyE', 'KeyD', 'KeyK', 'ShiftLeft', 'ArrowUp'].includes(c)) reheat(0);
};
S.handlers.pad = (a) => { if (scene !== 'play' || !G) return; if (a === 'a') strike(0); else if (a === 'b' || a === 'up') reheat(0); };
Hub.on('restart', () => { if (net.again()) return; if (G && G.online) { toMenu(); return; } if (G) start(G.mode, G.day); else start(tab, sel); });
Hub.onBack(() => { if (scene === 'menu' && shopOpen) { shopOpen = false; return true; } if (scene === 'result') { toMenu(); return true; } if (scene === 'play' && G && G.over) { toMenu(); return true; } });
Hub.on('exit', () => {});
// gameOver của Hub → bấm "Chơi lại" phát restart; nút khác rời game
run(S, update, render);

// ---------- 🌐 Đấu rèn online: mỗi bên tự rèn trên máy mình (không trễ), gửi trạng thái lò ~20 lần/giây để vẽ lò của đối thủ ----------
let online = null;
const r3 = (v) => Math.round(v * 1000) / 1000;
function packSmith(s) {
  const g = s.gauge;
  return { kind: s.kind, prog: r3(s.prog), strikes: s.strikes, sum: r3(s.sum), cracks: s.cracks, heat: r3(s.heat), dents: s.dents.map((d) => d.map(r3)), crackLines: s.crackLines.map((l) => l.map((p) => p.map(r3))), reheat: r3(s.reheat), ham: r3(s.ham), done: r3(s.done), shatter: r3(s.shatter), wob: r3(s.wob), combo: s.combo, fever: r3(s.fever), items: s.items.map((it) => ({ kind: it.kind, q: r3(it.q), stars: it.stars })), g: { pos: r3(g.pos), zc: r3(g.zc), zw: r3(g.zw), pw: r3(g.pw) } };
}
// lò của đối thủ: chép trạng thái nhận được + hiệu ứng khi đối thủ gõ, rèn xong, làm vỡ
function applyMirror(st) {
  if (!G || !G.online || scene !== 'play' || !st || !ITEMS[st.kind]) return;
  const s = G.sm[1], [ax, ay, sc] = anvilPos(1), hx = ax, hy = ay - sc * 0.14;
  const newItem = st.kind !== s.kind || (st.items || []).length !== s.items.length;
  if (!newItem && st.strikes > s.strikes) {
    const d = st.sum - s.sum;
    if (d > 0.9) { P.ring(hx, hy, '#ffe9a0', 50, 0.3, 4); P.text(hx, hy - 40, T('Hoàn hảo!', 'Perfect!'), '#ffe68a', 18); }
    else if (d > 0.3) P.text(hx, hy - 40, T('Tốt', 'Good'), '#bfe3ff', 16);
    else P.text(hx, hy - 40, T('Trượt!', 'Miss!'), '#ff8a8a', 16);
    tone(420 + d * 200, 0.05, 'triangle', 0.04);
  }
  if (!s.done && st.done > 0 && !newItem) { const it = st.items[st.items.length - 1]; P.text(ax, ay - sc * 0.55, '★'.repeat(it ? it.stars : 1), '#ffd45c', 20); }
  if (!s.shatter && st.shatter > 0 && !newItem) P.text(ax, ay - sc * 0.5, T('Vỡ mất rồi!', 'Shattered!'), '#ff6a5a', 20);
  const gp = s.gauge.pos;
  Object.assign(s, st); s.gauge = Object.assign(s.gauge, st.g, { pos: gp }); s.mirror = true;
  G.wins[1] = s.items.length;
}
const net = new Net2P({
  title: T('Lò Rèn · Đấu online', 'Rhythm Forge · Online duel'), hz: 20, pillY: 58,
  start(info) { online = info; start('duel'); },
  recv: applyMirror,
  msg(m) { if (m.k === 'done' && net.host && G && G.online && !G.waitRes) net.over({ w: 1 }); },
  over(res) { if (!G || !G.online) return; G.over = true; showOnline(res.w === net.me); },
  end(why, wasPlay) {
    if (why === 'me') { if (G && G.online) toMenu(); return; }
    online = null;
    if (wasPlay && G && G.online && scene === 'play') { G.over = true; Hub.gameOver({ won: true, title: T('Đối thủ bỏ cuộc – bạn thắng!', 'Your rival quit – you win!'), lines: [T('Món đã rèn', 'Items forged') + ': ' + G.sm[0].items.length + ' – ' + G.sm[1].items.length], againLabel: T('Về menu', 'Menu'), delay: 300 }); }
  }
});
function showOnline(won) {
  Hub.unlock('duel'); won ? sfx.win() : sfx.lose();
  Hub.gameOver({ won, title: won ? T('Bạn thắng!', 'You win!') : net.peerName + T(' thắng!', ' wins!'), lines: [T('Món đã rèn', 'Items forged') + ': ' + G.sm[0].items.length + ' – ' + G.sm[1].items.length, T('Hoàn hảo', 'Perfects') + ': ' + G.perfect, T('Chuỗi dài nhất', 'Best chain') + ': ' + G.best], againLabel: net.againLabel, delay: 700 });
}

window.__t = { net, S,
  get scene() { return scene; }, get G() { return G; }, prof, L, start, strike, reheat, toMenu, ITEMS,
  // tự gõ đúng lúc: đặt kim vào giữa vùng vàng rồi gõ
  perfect(i = 0) { const s = G.sm[i]; s.gauge.pos = s.gauge.zc; strike(i); },
  setTab(t) { tab = t; }, shop(o) { shopOpen = o; }
};
if (window.__t) window.__t.DF = DF;
