// Gỡ Bom Cấp Tốc – mỗi quả bom có nhiều mô-đun nhỏ (cắt dây, bàn phím số, nút giữ, công tắc, đồng hồ kim, mã quay, đèn nhớ, bơm làm mát). Giải hết trước khi đồng hồ về 0!
import { Hub, T, stage, run, particles, sfx, tone, noise, shake, hitstop, flash, ease, clamp, lerp, rand, irand, pick, shuffle, TAU, fmt, career, levels, levelGrid, resultCard, icons, shade, difficulty } from './ak.js';
import { net2p } from './net2p.js';
// [w25] 🌐 Online "Bom chuyền tay": mỗi người một máy, thay phiên gỡ. Người đang cầm bom giữ mô-đun trên máy mình (bấm là ăn ngay),
// gửi mô-đun mới và mỗi thao tác (kèm trạng thái mô-đun sau thao tác + kết quả đúng/sai) – máy kia xem trực tiếp và áp dụng y hệt.
// Hết giờ lượt do người cầm bom tính. Bom nổ trong tay ai thì người kia thắng (chủ phòng chốt kết quả).
const NET = net2p({
  title: () => T('Gỡ Bom Cấp Tốc · Online', 'Bomb Defusal Rush · Online'), chip: 'bl',
  onEnter() { tab = 'duel'; toMenu(); },
  onStart(g) { start('duel', 0, g); },
  onMsg(m) { netMsg(m); },
  onResult(r) { netResult(r); },
  onExit() { if (G && G.online) toMenu(); },
  cfg: () => ({ f: NET.round % 2 })
});
const mine = () => !G || !G.online || G.turn === NET.me;
const jm = (m) => JSON.parse(JSON.stringify(m));

const S = stage({ base: 420 }), ctx = S.ctx, P = particles(700);
const BOMBS = 30;
const L = levels(BOMBS, 'bombs');
// thứ tự mở khoá mô-đun theo ải
const KINDS = [
  { id: 'wires', from: 0, vi: 'Cắt dây', en: 'Wires' },
  { id: 'keypad', from: 0, vi: 'Bàn phím số', en: 'Keypad' },
  { id: 'hold', from: 2, vi: 'Nút giữ', en: 'Hold button' },
  { id: 'switch', from: 4, vi: 'Công tắc', en: 'Switches' },
  { id: 'needle', from: 6, vi: 'Đồng hồ kim', en: 'Needle gauge' },
  { id: 'slots', from: 9, vi: 'Mã quay', en: 'Code wheels' },
  { id: 'simon', from: 12, vi: 'Đèn nhớ', en: 'Memory lights' },
  { id: 'pump', from: 15, vi: 'Bơm làm mát', en: 'Coolant pump' }
];
const DF = difficulty();
function plan(i) {
  const n = 3 + Math.floor(i / 5) + (i % 10 === 9 ? 1 : 0);
  return { n, time: Math.round(n * Math.max(5.2, 9.5 - i * 0.15)), d: i / (BOMBS - 1), kinds: KINDS.filter((k) => k.from <= i).map((k) => k.id), boss: i % 10 === 9 };
}
const CASES = [
  ['Hộp thép', 'Steel case', 1, '#5b6472', '#2f7a4a'],
  ['Hộp quân đội', 'Army case', 3, '#5d6b3a', '#2a6a5a'],
  ['Hộp đỏ thẫm', 'Crimson case', 5, '#7a2e33', '#2b5f7a'],
  ['Hộp vàng', 'Gold case', 8, '#9a7a2a', '#3b4f8a'],
  ['Hộp neon', 'Neon case', 12, '#2a2350', '#6a2a8a']
];
const CAR = career({
  missions: [
    { id: 'm', stat: 'mods', n: [10, 20, 35, 50], vi: 'Giải {n} mô-đun', en: 'Solve {n} modules' },
    { id: 'w', stat: 'wires', n: [5, 10, 18, 30], vi: 'Cắt đúng {n} sợi dây', en: 'Cut {n} correct wires' },
    { id: 'c', stat: 'clean', n: [1, 2, 3, 5], vi: 'Gỡ {n} quả bom không lỗi', en: 'Defuse {n} bombs with no strikes' },
    { id: 'f', stat: 'fast', n: [3, 6, 10, 15], vi: 'Giải {n} mô-đun dưới 2 giây', en: 'Solve {n} modules in under 2 s' },
    { id: 'e', stat: 'chain', n: [8, 15, 25, 40], vi: 'Giải {n} mô-đun trong một lượt Dây chuyền', en: 'Solve {n} in one Chain run' }
  ],
  unlocks: CASES.slice(1).map((c) => ({ lv: c[2], vi: c[0], en: c[1] }))
});
let skin = Hub.get('case', 0); if (!CASES[skin] || !CAR.has(CASES[skin][2])) skin = 0;
let scene = 'menu', tab = Hub.get('tab', 'camp'), sel = Math.min(Hub.get('sel', 0), L.reach()), G = null, res = null, resT = 0;
const dust = []; for (let i = 0; i < 40; i++) dust.push({ x: Math.random(), y: Math.random(), s: rand(0.3, 1) });

// ---------- Mô-đun ----------
const WC = [
  { c: '#e63946', vi: 'ĐỎ', en: 'RED' }, { c: '#3a86ff', vi: 'XANH DƯƠNG', en: 'BLUE' }, { c: '#ffd60a', vi: 'VÀNG', en: 'YELLOW' },
  { c: '#2dc653', vi: 'XANH LÁ', en: 'GREEN' }, { c: '#f1f1f1', vi: 'TRẮNG', en: 'WHITE' }, { c: '#222831', vi: 'ĐEN', en: 'BLACK' }
];
const ORD = [['thứ nhất', '1st'], ['thứ hai', '2nd'], ['thứ ba', '3rd'], ['thứ tư', '4th'], ['thứ năm', '5th'], ['thứ sáu', '6th']];
const SIMON = ['#ff4d6d', '#4dabf7', '#ffd43b', '#51cf66'];

function makeModule(kind, d) {
  const m = { kind, d, t: 0, done: false, solveT: 0, flashBad: 0, okFlash: 0 };
  if (kind === 'wires') {
    const n = 3 + Math.min(3, Math.floor(d * 3.5 + Math.random()));
    const rule = d < 0.15 ? 'color' : pick(d < 0.4 ? ['color', 'color', 'pos', 'stripe'] : ['color', 'pos', 'stripe', 'not']);
    let ws = [];
    if (rule === 'not') { const base = irand(0, 5); let odd; do odd = irand(0, 5); while (odd === base); for (let i = 0; i < n; i++) ws.push({ c: base, s: 0 }); m.ans = irand(0, n - 1); ws[m.ans].c = odd; m.txt = [T('Cắt dây KHÔNG phải màu ', 'Cut the wire that is NOT ') + T(WC[base].vi, WC[base].en), '']; }
    else if (rule === 'stripe') { const cols = shuffle([0, 1, 2, 3, 4, 5]); for (let i = 0; i < n; i++) ws.push({ c: cols[i % 6], s: 0 }); m.ans = irand(0, n - 1); ws[m.ans].s = 1; m.txt = [T('Cắt sợi dây CÓ SỌC', 'Cut the STRIPED wire'), '']; }
    else if (rule === 'pos') { for (let i = 0; i < n; i++) ws.push({ c: irand(0, 5), s: 0 }); m.ans = irand(0, n - 1); m.txt = [T('Cắt dây ' + ORD[m.ans][0] + ' từ trên xuống', 'Cut the ' + ORD[m.ans][1] + ' wire from the top'), '']; }
    else { const cols = shuffle([0, 1, 2, 3, 4, 5]).slice(0, n); for (let i = 0; i < n; i++) ws.push({ c: cols[i], s: 0 }); m.ans = irand(0, n - 1); m.txt = [T('Cắt dây ', 'Cut the ') + T(WC[cols[m.ans]].vi, WC[cols[m.ans]].en), T('', ' wire')]; m.hl = WC[cols[m.ans]].c; }
    m.rule = rule; m.ws = ws.map((w) => Object.assign(w, { cut: 0, sag: rand(8, 20), ph: rand(0, TAU) }));
    m.n = n;
  } else if (kind === 'keypad') {
    const n = d > 0.55 ? 6 : 4, big = d > 0.3;
    const set = new Set(); while (set.size < n) set.add(big ? irand(10, 99) : irand(1, 9));
    m.vals = shuffle([...set]); m.desc = d > 0.45 && Math.random() < 0.5; m.order = [...m.vals].sort((a, b) => (m.desc ? b - a : a - b)); m.step = 0; m.pressed = m.vals.map(() => 0); m.n = n;
    m.txt = [m.desc ? T('Bấm từ LỚN đến nhỏ', 'Press from LARGEST to smallest') : T('Bấm từ nhỏ đến lớn', 'Press from smallest to largest'), ''];
  } else if (kind === 'hold') {
    m.cols = [0, 1, 2, 3]; m.target = irand(0, 3); m.held = false; m.ht = 0; m.speed = lerp(0.75, 0.38, d); m.order = shuffle([0, 1, 2, 3]); m.n = 1;
    m.txt = [T('Giữ nút đỏ – thả khi đèn ', 'Hold the button – release on ') + T(WC[m.target].vi, WC[m.target].en), ''];
    m.hl = WC[m.target].c;
  } else if (kind === 'switch') {
    const n = d > 0.5 ? 5 : 4; m.n = n; m.cur = []; m.goal = [];
    for (let i = 0; i < n; i++) { m.goal.push(Math.random() < 0.5 ? 1 : 0); m.cur.push(Math.random() < 0.5 ? 1 : 0); }
    if (m.cur.every((v, i) => v === m.goal[i])) m.cur[irand(0, n - 1)] ^= 1;
    m.inv = d > 0.6 && Math.random() < 0.4; // đèn đỏ = phải TẮT
    m.txt = [m.inv ? T('Gạt công tắc NGƯỢC với đèn', 'Set switches OPPOSITE to the lights') : T('Gạt công tắc cho khớp với đèn', 'Match the switches to the lights'), ''];
    m.anim = m.cur.map((v) => v);
  } else if (kind === 'needle') {
    m.need = d > 0.5 ? 3 : 2; m.got = 0; m.w = lerp(0.34, 0.17, d); m.z = rand(0.2, 0.8); m.a = 0; m.dir = 1; m.sp = lerp(1.0, 1.9, d); m.n = 1; m.cool = 0;
    m.txt = [T('Chạm khi kim nằm trong vùng xanh ×', 'Tap while the needle is in the green ×') + m.need, ''];
  } else if (kind === 'slots') {
    const n = d > 0.5 ? 3 : 2; m.n = n; m.code = []; m.ws = [];
    for (let i = 0; i < n; i++) { m.code.push(irand(0, 9)); m.ws.push({ p: rand(0, 10), sp: rand(4.5, 6.5) * lerp(0.9, 1.5, d), lock: 0, bump: 0 }); }
    m.txt = [T('Dừng bánh xe đúng mã: ', 'Stop the wheels on code: ') + m.code.join(' '), ''];
  } else if (kind === 'simon') {
    m.len = d > 0.6 ? 5 : 4; m.seq = []; for (let i = 0; i < m.len; i++) m.seq.push(irand(0, 3));
    m.phase = 'show'; m.st = -0.4; m.inp = 0; m.lit = -1; m.litT = 0; m.n = 4;
    m.txt = [T('Nhớ chuỗi đèn rồi bấm lại', 'Watch the lights, then repeat'), ''];
  } else if (kind === 'pump') {
    m.v = 0.15; m.leak = lerp(0.12, 0.28, d); m.per = lerp(0.085, 0.06, d); m.n = 1; m.push = 0;
    m.txt = [T('Bơm nhanh để làm mát lõi bom!', 'Pump fast to cool the core!'), ''];
  }
  return m;
}

// ---------- Trận ----------
function start(mode, lv = 0, net = null) {
  CAR.begin(); P.clear();
  const pl = mode === 'camp' ? plan(lv) : { n: 999, time: 30, d: 0, kinds: KINDS.map((k) => k.id), boss: false };
  // độ khó (w21): ít giờ hơn, mô-đun khó hơn ngay từ đầu, ít lỗi được phép hơn (Ác mộng: 2 lỗi là nổ), phạt giờ nặng hơn
  const D = mode === 'duel' ? { time: 1, life: 0, ramp: 1, sc: 1, xp: 1 } : DF.d, di = mode === 'duel' ? 1 : DF.i;
  if (mode !== 'duel') { pl.time = Math.round(pl.time * D.time); pl.d = clamp(pl.d + (di - 1) * 0.2, 0, 1); }
  G = { mode, lv, pl, D, di, time: pl.time, max: pl.time, strikes: 0, maxStrikes: 3 + D.life, idx: 0, solved: 0, mods: [], cur: null, intro: 1.4, over: false, t: 0, score: 0, tickT: 0, slide: 0, dark: 0, darkT: 3,
    turn: 0, lives: [2, 2], modT: 0, modMax: 8, round: 0, boom: 0, win: 0, online: !!net };
  if (net) { G.turn = net.cfg && net.cfg.f ? 1 : 0; G.cur = null; if (mine()) { nextModule(true); netMod(); } scene = 'play'; res = null; S.nav = false; Hub.started(); return; }
  if (mode === 'camp') { const ks = []; for (let k = 0; k < pl.n; k++) ks.push(k < pl.kinds.length ? pl.kinds[pl.kinds.length - 1 - k] : pick(pl.kinds)); shuffle(ks); G.queue = ks; }
  nextModule(true);
  scene = 'play'; res = null; S.nav = false; Hub.started();
}
function diffNow() { if (G.mode === 'camp') return G.pl.d; if (G.mode === 'endless') return clamp(G.solved / 40 * G.D.ramp + (G.di - 1) * 0.15, 0, 1); return Math.min(1, G.round / 14); }
function kindsNow() { if (G.mode === 'camp') return G.pl.kinds; const n = G.mode === 'endless' ? G.solved : G.round * 2; return KINDS.filter((k) => k.from <= n / 1.2).map((k) => k.id); }
function nextModule(first) {
  let kind;
  if (G.mode === 'camp') kind = G.queue[G.idx];
  else { const ks = kindsNow(); do kind = pick(ks); while (ks.length > 1 && G.cur && kind === G.cur.kind); }
  G.cur = makeModule(kind, diffNow()); G.slide = first ? 0 : 1;
  if (G.mode === 'duel') { G.modMax = Math.max(4, 9 - G.round * 0.3); G.modT = G.modMax; }
}
function solved() {
  const m = G.cur; if (m.done) return; m.done = true; m.okFlash = 1; G.netEv = 'ok';
  G.solved++; G.idx++; const fast = m.t < 2;
  if (!G.replay) { CAR.add('mods'); if (fast) CAR.add('fast'); if (m.t < 1) Hub.unlock('fast'); if (m.kind === 'wires') CAR.add('wires'); }
  const b = box();
  P.burst(b.x + b.w / 2, b.y + b.h / 2, ['#7dffb0', '#c8ffe0', '#fff'], 22, 260, { g: 200, life: 0.7, r: 3 });
  P.text(b.x + b.w / 2, b.y + b.h * 0.4, fast ? T('Nhanh! ', 'Quick! ') + m.t.toFixed(1) + 's' : T('Xong!', 'Clear!'), '#7dffb0', 22);
  sfx.good(G.solved % 8); tone(1568, 0.12, 'sine', 0.1, null, 0.08);
  if (G.mode === 'endless') { const add = +(Math.max(2.5, 5 - G.solved * 0.05 * G.D.ramp) * G.D.time).toFixed(1); G.time = Math.min(G.time + add, 60); G.max = Math.max(G.max, G.time); G.score += Math.round((100 + Math.max(0, 6 - m.t) * 25) * G.D.sc); P.text(S.W / 2, 92, '+' + add.toFixed(1) + 's', '#9cff9c', 18); CAR.max('chain', G.solved); }
  if (G.mode === 'duel') { G.round++; G.turn ^= 1; }
  if (G.mode === 'camp' && G.idx >= G.pl.n) { defused(); return; }
  const g0 = G; setTimeout(() => { if (G === g0 && !G.over && mine()) { nextModule(); if (G.online) netMod(); } }, 380);
}
function strike(why) {
  const m = G.cur; m.flashBad = 1; G.netEv = 'bad';
  sfx.bad(); tone(110, 0.3, 'square', 0.12); shake(S, 0.5); flash(S, '#ff2a2a', 0.35); Hub.vibrate(60);
  if (G.mode === 'duel') {
    G.lives[G.turn]--; P.text(S.W / 2, S.H * 0.3, T('Người ' + (G.turn + 1) + ' mất 1 mạng!', 'Player ' + (G.turn + 1) + ' loses a life!'), '#ff8a8a', 20);
    if (G.lives[G.turn] <= 0) { explode(); return; }
    G.round++; G.turn ^= 1; const g0 = G; setTimeout(() => { if (G === g0 && !G.over && mine()) { nextModule(); if (G.online) netMod(); } }, 500); m.done = true; return;
  }
  const pen = (G.mode === 'endless' ? 3 : 4) + (G.di >= 2 ? G.di - 1 : 0); G.strikes++; G.time = Math.max(0, G.time - pen);
  P.text(S.W / 2, 92, T('LỖI! −', 'STRIKE! −') + pen + 's', '#ff6b6b', 20);
  if (G.strikes >= G.maxStrikes) explode();
}
function defused() {
  if (G.over) return; G.over = true; G.win = 1; sfx.win(); flash(S, '#7dffb0', 0.4);
  const b = box(); for (let k = 0; k < 4; k++) P.burst(b.x + rand(0, b.w), b.y + rand(0, b.h * 0.6), ['#ffd166', '#7dffb0', '#4dabf7', '#ff6b9b', '#fff'], 18, 320, { g: 420, life: 1.2, r: 3.5, shape: 's' });
  finish(true);
}
function explode() {
  if (G.over) return; G.over = true; G.boom = 0.001; sfx.boom(); noise(1.2, 0.6, { f: 300, to: 60, type: 'lowpass' }); shake(S, 1); hitstop(S, 0.08); flash(S, '#fff', 1); Hub.vibrate([80, 40, 160]);
  const cx = S.W / 2, cy = S.H * 0.55;
  P.burst(cx, cy, ['#ffd166', '#ff9f1c', '#ff5400', '#fff3b0'], 60, 640, { g: 120, life: 1.1, r: 6, drag: 1.6 });
  P.burst(cx, cy, ['#333', '#555', '#222'], 40, 380, { g: -40, life: 1.8, r: 10, drag: 2 });
  for (let k = 0; k < 16; k++) P.add({ x: cx, y: cy, vx: rand(-500, 500), vy: rand(-650, -100), g: 900, life: rand(1, 1.6), r: rand(3, 7), shape: 's', c: pick(['#5b6472', '#8a929e', '#c1121f', '#2f7a4a']), vr: rand(-20, 20) });
  finish(false);
}
function finish(won) {
  const g0 = G;
  if (G.online) { if (NET.isHost) setTimeout(() => NET.result(G.turn ^ 1), 900); return; }
  setTimeout(() => {
    if (!G || G !== g0) return;
    if (G.mode === 'camp' && won && G.strikes === 0) CAR.add('clean');
    const cl = CAR.end((G.mode === 'endless' ? G.solved * 4 : G.solved * 3 + (won ? 10 : 0)) * G.D.xp);
    if (G.mode === 'camp') {
      const fr = G.time / G.max, stars = won ? 1 + (fr > 0.3 ? 1 : 0) + (G.strikes === 0 ? 1 : 0) : 0;
      if (won) {
        L.set(G.lv, stars, Math.round(G.time * 10), G.di); Hub.unlock('first'); if (G.strikes === 0) Hub.unlock('clean'); if (G.time < 1) Hub.unlock('close'); if (G.pl.boss) Hub.unlock('boss');
        if (L.get(BOMBS - 1) > 0) Hub.unlock('all'); Hub.saveScore(L.total(), { mode: 'camp' });
      }
      res = { won, stars, title: won ? T('Đã gỡ bom!', 'Bomb defused!') : T('BÙM!', 'BOOM!'), sub: T('Bom ', 'Bomb ') + (G.lv + 1) + ' · ' + G.solved + '/' + G.pl.n + T(' mô-đun', ' modules'), score: won ? G.time.toFixed(2) + 's' : '0:00', lines: [DF.line(G.di), T('Lỗi: ', 'Strikes: ') + G.strikes + ' / 3'].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#3a3f4b', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Lại', 'Retry'), color: '#4b5563', icon: icons.retry, def: !won || G.lv >= BOMBS - 1, on: () => start('camp', G.lv) }];
      if (won && G.lv < BOMBS - 1) res.buttons.push({ id: 'r-next', label: T('Bom tiếp', 'Next'), color: '#e85d04', icon: icons.next, def: true, on: () => { sel = G.lv + 1; Hub.set('sel', sel); start('camp', sel); } });
    } else if (G.mode === 'endless') {
      const prev = Hub.best('endless') || 0, rec = G.score > prev; Hub.saveScore(G.score, { mode: 'endless' }); if (G.solved >= 30) Hub.unlock('endless30');
      res = { won: rec, title: rec ? T('Kỷ lục mới!', 'New record!') : T('BÙM!', 'BOOM!'), sub: G.solved + T(' mô-đun · Kỷ lục: ', ' modules · Best: ') + fmt(Math.max(prev, G.score)), score: fmt(G.score), lines: cl.slice(0, 2) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#3a3f4b', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Chơi lại', 'Play again'), color: '#e85d04', icon: icons.retry, def: true, on: () => start('endless') }];
    } else {
      Hub.unlock('duel'); const w = G.turn ^ 1;
      res = { won: true, title: T('Người ' + (w + 1) + ' thắng!', 'Player ' + (w + 1) + ' wins!'), sub: T('Bom nổ trong tay người ', 'The bomb blew up on player ') + (G.turn + 1), score: G.round + T(' lượt', ' turns'), lines: [] };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#3a3f4b', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#e85d04', icon: icons.retry, def: true, on: () => start('duel') }];
    }
    resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (res.won ? sfx.win : sfx.lose)();
  }, won ? 1100 : 1500);
}
function toMenu() { scene = 'menu'; G = null; S.nav = true; S.focusId = null; }

// ---------- Bố cục ----------
function box() {
  const top = G && G.mode === 'duel' ? 118 : 104, wide = S.W > S.H * 1.15;
  const w = Math.min(S.W - 24, wide ? 680 : 520), h = Math.min(S.H - top - 14, wide ? 420 : 560);
  return { x: S.W / 2 - w / 2, y: top + Math.max(0, (S.H - top - 14 - h) * 0.3), w, h };
}
function area(b) { return { x: b.x + 18, y: b.y + 64, w: b.w - 36, h: b.h - 82 }; }
// vị trí các phần tử tương tác của mô-đun (dùng chung cho vẽ + chạm)
function layout(m, a) {
  const out = [];
  if (m.kind === 'wires') { const gap = a.h / m.n; for (let i = 0; i < m.n; i++) out.push({ x: a.x, y: a.y + gap * (i + 0.5) - gap / 2, w: a.w, h: gap, cy: a.y + gap * (i + 0.5) }); }
  else if (m.kind === 'keypad') { const cols = m.n === 6 ? 3 : 2, rows = m.n / cols, s = Math.min((a.w - 20) / cols, (a.h - 10) / rows, 120) - 12, gw = cols * (s + 12), gh = rows * (s + 12); for (let i = 0; i < m.n; i++) out.push({ x: a.x + a.w / 2 - gw / 2 + (i % cols) * (s + 12) + 6, y: a.y + a.h / 2 - gh / 2 + Math.floor(i / cols) * (s + 12) + 6, w: s, h: s }); }
  else if (m.kind === 'hold') { const r = Math.min(a.w * 0.22, a.h * 0.32, 80); out.push({ x: a.x + a.w / 2 - r, y: a.y + a.h * 0.6 - r, w: r * 2, h: r * 2, r }); }
  else if (m.kind === 'switch') { const s = Math.min((a.w - 10) / m.n, 92); for (let i = 0; i < m.n; i++) out.push({ x: a.x + a.w / 2 - (s * m.n) / 2 + i * s + 6, y: a.y + a.h * 0.36, w: s - 12, h: Math.min(a.h * 0.6, 150) }); }
  else if (m.kind === 'needle') out.push({ x: a.x, y: a.y, w: a.w, h: a.h });
  else if (m.kind === 'slots') { const s = Math.min((a.w - 10) / m.n, 110); for (let i = 0; i < m.n; i++) out.push({ x: a.x + a.w / 2 - (s * m.n) / 2 + i * s + 8, y: a.y + a.h * 0.12, w: s - 16, h: Math.min(a.h * 0.74, 170) }); }
  else if (m.kind === 'simon') { const s = Math.min(a.w / 2 - 14, (a.h - 24) / 2 - 10, 110); for (let i = 0; i < 4; i++) out.push({ x: a.x + a.w / 2 - s - 7 + (i % 2) * (s + 14), y: a.y + 12 + a.h / 2 - s - 5 + Math.floor(i / 2) * (s + 10), w: s, h: s }); }
  else if (m.kind === 'pump') { const w = Math.min(a.w * 0.42, 190), h = Math.min(a.h * 0.42, 110); out.push({ x: a.x + a.w * 0.72 - w / 2, y: a.y + a.h * 0.55 - h / 2, w, h }); }
  return out;
}

// ---------- Tương tác ----------
function act(i, kind = 'tap') {
  if (scene !== 'play' || !G || G.over || G.intro > 0) return;
  const m = G.cur; if (!m || m.done || G.slide > 0.3) return;
  if (G.online) { if (!mine()) return; G.netEv = ''; const r0 = G.round; act0(i, kind); NET.send({ t: 'act', m: jm(m), k: G.netEv, r: r0, mt: +G.modT.toFixed(2) }); return; }
  act0(i, kind);
}
function act0(i, kind) {
  const m = G.cur;
  if (m.kind === 'wires') {
    if (i < 0 || i >= m.n || m.ws[i].cut) return;
    m.ws[i].cut = 1; const a = area(box()), it = layout(m, a)[i];
    noise(0.06, 0.4, { f: 3500, q: 3 }); tone(2400, 0.04, 'square', 0.06);
    P.burst(a.x + a.w * 0.5, it.cy, ['#ffd166', '#fff'], 10, 200, { g: 500, life: 0.4, r: 2 });
    if (i === m.ans) solved(); else strike();
  } else if (m.kind === 'keypad') {
    if (i < 0 || i >= m.n || m.pressed[i]) return;
    tone(1200, 0.05, 'square', 0.08);
    if (m.vals[i] === m.order[m.step]) { m.pressed[i] = 1; m.step++; if (m.step >= m.n) solved(); }
    else { m.wrong = i; m.wrongT = 0.4; strike(); }
  } else if (m.kind === 'hold') {
    if (kind === 'down' && !m.held) { m.held = true; m.ht = 0; tone(300, 0.08, 'sine', 0.15); }
    else if (kind === 'up' && m.held) {
      m.held = false; const c = holdColor(m);
      if (m.ht < 0.25) { m.ht = 0; return; }
      if (c === m.target) solved(); else strike();
      m.ht = 0;
    }
  } else if (m.kind === 'switch') {
    if (i < 0 || i >= m.n) return;
    m.cur[i] ^= 1; tone(m.cur[i] ? 700 : 500, 0.04, 'square', 0.1); noise(0.03, 0.2, { f: 2500 });
    if (m.cur.every((v, k) => v === (m.inv ? 1 - m.goal[k] : m.goal[k]))) solved();
  } else if (m.kind === 'needle') {
    if (m.cool > 0) return;
    const inZ = Math.abs(m.a - m.z) <= m.w / 2;
    if (inZ) { m.got++; m.cool = 0.25; tone(900 + m.got * 200, 0.08, 'triangle', 0.15); m.okFlash = 0.6; if (m.got >= m.need) solved(); else { m.z = clamp(rand(0.15, 0.85), 0.12, 0.88); } }
    else { m.cool = 0.5; strike(); }
  } else if (m.kind === 'slots') {
    if (i < 0 || i >= m.n) return; const w = m.ws[i]; if (w.lock) return;
    const dgt = Math.round(w.p) % 10;
    w.bump = 1;
    if (dgt === m.code[i]) { w.lock = 1; w.p = Math.round(w.p); tone(1000 + i * 200, 0.08, 'triangle', 0.15); noise(0.04, 0.2, { f: 1500 }); if (m.ws.every((q) => q.lock)) solved(); }
    else strike();
  } else if (m.kind === 'simon') {
    if (m.phase !== 'input' || i < 0 || i > 3) return;
    m.lit = i; m.litT = 0.22; tone(330 * Math.pow(1.25, i), 0.15, 'triangle', 0.18);
    if (m.seq[m.inp] === i) { m.inp++; if (m.inp >= m.len) solved(); }
    else { strike(); if (!m.done) { m.phase = 'show'; m.st = -0.6; m.inp = 0; } }
  } else if (m.kind === 'pump') {
    m.v += m.per; m.push = 1; noise(0.06, 0.18, { f: 900, to: 400, type: 'lowpass' }); tone(200 + m.v * 300, 0.05, 'sine', 0.1);
    if (m.v >= 1) { m.v = 1; solved(); }
  }
}
function holdColor(m) { return m.order[Math.floor(m.ht / m.speed) % 4]; }
function hitIndex(x, y) {
  const m = G.cur; if (!m) return -1; const a = area(box()), it = layout(m, a);
  if (m.kind === 'wires') { for (let i = 0; i < it.length; i++) if (y >= it[i].y && y < it[i].y + it[i].h && x >= a.x - 10 && x <= a.x + a.w + 10) return i; return -1; }
  if (m.kind === 'needle') { const b = box(); return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h ? 0 : -1; }
  for (let i = 0; i < it.length; i++) { const q = it[i], pd = 8; if (x >= q.x - pd && x <= q.x + q.w + pd && y >= q.y - pd && y <= q.y + q.h + pd) return i; }
  return -1;
}
let holdPtr = null;
S.handlers.down = (x, y, id) => {
  if (scene !== 'play' || !G || G.over) return;
  const m = G.cur; if (!m) return; const i = hitIndex(x, y);
  if (m.kind === 'hold') { if (i === 0) { holdPtr = id; act(0, 'down'); } return; }
  if (m.kind === 'pump') { if (i === 0) act(0); return; }
  if (i >= 0) act(i);
};
S.handlers.up = (x, y, id) => { if (holdPtr === id) { holdPtr = null; if (G && G.cur && G.cur.kind === 'hold') act(0, 'up'); } };
const NUMK = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];
S.handlers.key = (c) => {
  if (scene !== 'play' || !G) return; const m = G.cur; if (!m) return;
  const n = NUMK.indexOf(c) >= 0 ? NUMK.indexOf(c) : ['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6'].indexOf(c);
  if (m.kind === 'hold') { if ((c === 'Space' || n === 0) && !m.held) act(0, 'down'); return; }
  if (m.kind === 'needle' || m.kind === 'pump') { if (c === 'Space' || c === 'Enter' || n === 0) act(0); return; }
  if (n >= 0) act(n);
};
S.handlers.keyup = (c) => { if (G && G.cur && G.cur.kind === 'hold' && (c === 'Space' || c === 'Digit1' || c === 'Numpad1') && G.cur.held) act(0, 'up'); };

// ---------- Cập nhật ----------
function update(dt) {
  P.update(dt);
  for (const d of dust) { d.y -= dt * 0.02 * d.s; d.x += Math.sin(S.t * 0.3 + d.s * 9) * dt * 0.01; if (d.y < -0.05) { d.y = 1.05; d.x = Math.random(); } }
  if (scene === 'result') resT += dt;
  if (scene !== 'play' || !G) return;
  if (G.boom > 0) G.boom += dt;
  if (G.intro > 0) { G.intro -= dt; if (G.intro <= 0) tone(1400, 0.1, 'square', 0.1); return; }
  G.slide = Math.max(0, G.slide - dt * 5);
  const m = G.cur;
  if (m) {
    m.flashBad = Math.max(0, m.flashBad - dt * 2.5); m.okFlash = Math.max(0, m.okFlash - dt * 2);
    if (m.wrongT > 0) m.wrongT -= dt;
    if (!m.done && !G.over) {
      m.t += dt;
      if (m.kind === 'hold' && m.held) m.ht += dt;
      if (m.kind === 'needle') { m.cool = Math.max(0, m.cool - dt); m.a += m.dir * m.sp * dt; if (m.a > 1) { m.a = 1; m.dir = -1; } if (m.a < 0) { m.a = 0; m.dir = 1; } }
      if (m.kind === 'slots') for (const w of m.ws) { w.bump = Math.max(0, w.bump - dt * 4); if (!w.lock) w.p = (w.p + w.sp * dt) % 10; }
      if (m.kind === 'simon') {
        m.litT -= dt; if (m.litT <= 0 && m.phase === 'input') m.lit = -1;
        if (m.phase === 'show') { m.st += dt; const per = lerp(0.6, 0.42, m.d), k = Math.floor(m.st / per); if (m.st < 0) m.lit = -1; else if (k >= m.len) { m.phase = 'input'; m.lit = -1; } else { const on = m.st - k * per < per * 0.7; if (on && m.lit !== m.seq[k]) tone(330 * Math.pow(1.25, m.seq[k]), 0.2, 'triangle', 0.15); m.lit = on ? m.seq[k] : -1; } }
      }
      if (m.kind === 'pump') { m.push = Math.max(0, m.push - dt * 6); m.v = Math.max(0, m.v - m.leak * dt); }
    }
  }
  if (G.over) return;
  G.t += dt;
  // tối đèn (bom đặc biệt)
  if (G.mode === 'camp' && G.pl.boss) { G.darkT -= dt; if (G.darkT <= 0) { G.dark = G.dark ? 0 : 1; G.darkT = G.dark ? 1.1 : rand(2.2, 3.4); if (G.dark) noise(0.15, 0.2, { f: 200, type: 'lowpass' }); } }
  if (G.mode === 'duel') {
    if (G.autoplay && mine()) bot(dt);
    if (m && !m.done) { G.modT -= dt; if (G.modT <= 0 && mine()) { G.modT = 0; const r0 = G.round; strike(); if (G.online) NET.send({ t: 'act', m: jm(m), k: 'bad', r: r0, to: 1, mt: 0 }); } else if (G.modT < 0) G.modT = 0; }
    return;
  }
  const prev = G.time; G.time = Math.max(0, G.time - dt);
  const beatEvery = G.time < 5 ? 0.25 : G.time < 10 ? 0.5 : 1;
  if (Math.floor(prev / beatEvery) !== Math.floor(G.time / beatEvery)) tone(G.time < 5 ? 2000 : 1500, 0.035, 'square', G.time < 5 ? 0.1 : 0.05);
  if (G.time <= 0) explode();
  if (G.autoplay) bot(dt);
}
// bot cho thử nghiệm
function bot(dt) {
  const m = G.cur; if (!m || m.done || G.slide > 0.3) return; G.botT = (G.botT || 0) - dt; if (G.botT > 0) return; G.botT = 0.35;
  if (m.kind === 'wires') act(m.ans);
  else if (m.kind === 'keypad') act(m.vals.indexOf(m.order[m.step]));
  else if (m.kind === 'hold') { if (!m.held) act(0, 'down'); else if (m.ht > 0.3 && holdColor(m) === m.target) act(0, 'up'); G.botT = 0.02; }
  else if (m.kind === 'switch') { const k = m.cur.findIndex((v, i) => v !== (m.inv ? 1 - m.goal[i] : m.goal[i])); act(k); }
  else if (m.kind === 'needle') { G.botT = 0.01; if (Math.abs(m.a - m.z) < m.w * 0.3) act(0); }
  else if (m.kind === 'slots') { G.botT = 0.005; const k = m.ws.findIndex((w) => !w.lock); if (k >= 0 && Math.round(m.ws[k].p) % 10 === m.code[k] && Math.abs(m.ws[k].p - Math.round(m.ws[k].p)) < 0.2) act(k); }
  else if (m.kind === 'simon') { if (m.phase === 'input') act(m.seq[m.inp]); }
  else if (m.kind === 'pump') { G.botT = 0.07; act(0); }
}

// ---------- Vẽ ----------
function bg() {
  const g = ctx.createLinearGradient(0, 0, 0, S.H); g.addColorStop(0, '#1c2230'); g.addColorStop(1, '#0d1018'); ctx.fillStyle = g; ctx.fillRect(0, 0, S.W, S.H);
  // tường gạch bê tông
  ctx.strokeStyle = 'rgba(255,255,255,.035)'; ctx.lineWidth = 1;
  for (let y = 0, r = 0; y < S.H; y += 34, r++) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S.W, y); ctx.stroke(); for (let x = (r % 2) * 40; x < S.W; x += 80) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 34); ctx.stroke(); } }
  // đèn treo
  const lg = ctx.createRadialGradient(S.W / 2, -40, 10, S.W / 2, -40, S.H * 0.9); lg.addColorStop(0, 'rgba(255,220,150,.22)'); lg.addColorStop(1, 'rgba(255,220,150,0)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, S.W, S.H);
  ctx.fillStyle = 'rgba(255,230,180,.25)'; for (const d of dust) { ctx.beginPath(); ctx.arc(d.x * S.W, d.y * S.H, d.s * 1.3, 0, TAU); ctx.fill(); }
}
function led(x, y, h, s, col) {
  // đồng hồ LED 7 đoạn
  ctx.save(); ctx.font = '900 ' + h + 'px ui-monospace,"SF Mono",Menlo,Consolas,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,60,60,.08)'; ctx.fillText(s.replace(/[0-9]/g, '8'), x, y);
  ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.fillStyle = col; ctx.fillText(s, x, y); ctx.restore();
}
function caseBody(b) {
  const cs = CASES[skin], dk = shade(cs[3], -0.45);
  // dây điện và thuốc nổ bên ngoài
  ctx.save();
  const dyn = (x, y, w, h) => { const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#9b1d20'); g.addColorStop(0.45, '#e04848'); g.addColorStop(1, '#7a1518'); S.rr(x, y, w, h, w / 2, g); ctx.fillStyle = '#f4e1c1'; ctx.fillRect(x, y + h * 0.3, w, h * 0.12); };
  if (b.w > 420 && S.W > b.w + 120) { for (let k = 0; k < 3; k++) { dyn(b.x - 46 + k * 12 - 10, b.y + b.h * 0.25 + k * 6, 22, b.h * 0.5); dyn(b.x + b.w + 6 + k * 12, b.y + b.h * 0.25 + (2 - k) * 6, 22, b.h * 0.5); } }
  ctx.restore();
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, shade(cs[3], 0.25)); g.addColorStop(1, dk);
  S.rr(b.x, b.y, b.w, b.h, 22, g); ctx.restore();
  // vân kim loại
  ctx.save(); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 22); ctx.clip();
  ctx.globalAlpha = 0.06; ctx.strokeStyle = '#fff'; for (let i = -b.h; i < b.w; i += 7) { ctx.beginPath(); ctx.moveTo(b.x + i, b.y); ctx.lineTo(b.x + i + b.h * 0.3, b.y + b.h); ctx.stroke(); }
  ctx.restore();
  S.rr(b.x + 1, b.y + 1, b.w - 2, b.h - 2, 21, null, 'rgba(255,255,255,.18)', 2);
  // ốc vít
  for (const [sx, sy] of [[b.x + 14, b.y + 14], [b.x + b.w - 14, b.y + 14], [b.x + 14, b.y + b.h - 14], [b.x + b.w - 14, b.y + b.h - 14]]) { ctx.fillStyle = '#c7ccd4'; ctx.beginPath(); ctx.arc(sx, sy, 5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#59606b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sx - 3, sy - 3); ctx.lineTo(sx + 3, sy + 3); ctx.stroke(); }
  // bảng mạch
  const a = { x: b.x + 10, y: b.y + 56, w: b.w - 20, h: b.h - 66 };
  const pg = ctx.createLinearGradient(0, a.y, 0, a.y + a.h); pg.addColorStop(0, shade(cs[4], 0.1)); pg.addColorStop(1, shade(cs[4], -0.35));
  S.rr(a.x, a.y, a.w, a.h, 14, pg); S.rr(a.x, a.y, a.w, a.h, 14, null, 'rgba(0,0,0,.4)', 3);
  ctx.save(); ctx.beginPath(); ctx.roundRect(a.x, a.y, a.w, a.h, 14); ctx.clip(); ctx.strokeStyle = 'rgba(255,230,150,.12)'; ctx.lineWidth = 2;
  for (let k = 0; k < 7; k++) { const yy = a.y + 20 + k * (a.h / 7); ctx.beginPath(); ctx.moveTo(a.x, yy); ctx.lineTo(a.x + a.w * 0.2 + k * 9, yy); ctx.lineTo(a.x + a.w * 0.2 + k * 9 + 16, yy + 16); ctx.lineTo(a.x + a.w, yy + 16); ctx.stroke(); ctx.fillStyle = 'rgba(255,230,150,.18)'; ctx.beginPath(); ctx.arc(a.x + a.w * 0.2 + k * 9, yy, 3, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function drawModule(m, b, offX) {
  const a = area(b); ctx.save(); ctx.translate(offX, 0);
  // tiêu đề yêu cầu
  const ty = b.y + 30;
  S.rr(b.x + 14, b.y + 10, b.w - 28, 40, 10, 'rgba(0,0,0,.45)');
  const kd = KINDS.find((k) => k.id === m.kind);
  S.text(m.txt[0] + (m.txt[1] || ''), b.x + b.w / 2, ty, { size: 16.5, color: '#fff', maxW: b.w - (b.w > 560 ? 220 : 90) });
  if (b.w > 560) S.text(T(kd.vi, kd.en).toUpperCase(), b.x + 24, ty, { size: 9.5, color: 'rgba(255,255,255,.45)', align: 'left' });
  if (m.hl) { ctx.fillStyle = m.hl; ctx.beginPath(); ctx.arc(b.x + b.w - 30, ty, 8, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2; ctx.stroke(); }
  // đèn trạng thái mô-đun
  const lc = m.done ? '#5cff8a' : m.flashBad > 0 ? '#ff3b3b' : '#552222'; ctx.save(); ctx.shadowColor = lc; ctx.shadowBlur = m.done || m.flashBad > 0 ? 14 : 0; ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(b.x + b.w - 30, b.y + b.h - 6 + 0, 0, 0, TAU); ctx.fill(); ctx.restore();
  const it = layout(m, a), kbd = !Hub.isTouch;
  const num = (i, x, y) => { if (kbd) S.text(String(i + 1), x, y, { size: 11, color: 'rgba(255,255,255,.55)' }); };
  if (m.kind === 'wires') {
    for (let i = 0; i < m.n; i++) {
      const w = m.ws[i], q = it[i], y = q.cy, col = WC[w.c].c;
      // đầu cắm
      S.rr(a.x - 4, y - 9, 18, 18, 4, '#c9a227'); S.rr(a.x + a.w - 14, y - 9, 18, 18, 4, '#c9a227');
      ctx.lineCap = 'round';
      const sg = w.sag * Math.min(1, q.h / 50), drawHalf = (x0, x1, cx, cy) => { ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo(cx, cy, x1, w.cut ? y + 14 : y); ctx.stroke(); };
      for (const [lw, c] of [[11, 'rgba(0,0,0,.35)'], [8, col]]) {
        ctx.strokeStyle = c; ctx.lineWidth = lw;
        if (!w.cut) { ctx.beginPath(); ctx.moveTo(a.x + 5, y); ctx.quadraticCurveTo(a.x + a.w / 2, y + sg + (lw > 9 ? 3 : 0), a.x + a.w - 5, y); ctx.stroke(); }
        else { ctx.beginPath(); ctx.moveTo(a.x + 5, y); ctx.quadraticCurveTo(a.x + a.w * 0.3, y + sg, a.x + a.w * 0.46, y + sg + 16); ctx.stroke(); ctx.beginPath(); ctx.moveTo(a.x + a.w - 5, y); ctx.quadraticCurveTo(a.x + a.w * 0.7, y + sg, a.x + a.w * 0.54, y + sg + 16); ctx.stroke(); }
      }
      if (w.s) { ctx.save(); ctx.setLineDash([6, 8]); ctx.strokeStyle = w.c === 5 ? '#fff' : '#111'; ctx.lineWidth = 3; if (!w.cut) { ctx.beginPath(); ctx.moveTo(a.x + 5, y); ctx.quadraticCurveTo(a.x + a.w / 2, y + sg, a.x + a.w - 5, y); ctx.stroke(); } ctx.restore(); }
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; if (!w.cut) { ctx.beginPath(); ctx.moveTo(a.x + 8, y - 2); ctx.quadraticCurveTo(a.x + a.w / 2, y + sg - 2, a.x + a.w - 8, y - 2); ctx.stroke(); }
      if (w.cut) { ctx.fillStyle = '#d4a373'; for (const xx of [a.x + a.w * 0.46, a.x + a.w * 0.54]) { ctx.beginPath(); ctx.arc(xx, y + sg + 16, 3, 0, TAU); ctx.fill(); } }
      num(i, a.x + 4, y - 16);
    }
  } else if (m.kind === 'keypad') {
    it.forEach((q, i) => {
      const pr = m.pressed[i], bad = m.wrong === i && m.wrongT > 0;
      S.rr(q.x, q.y + 5, q.w, q.h, 12, '#1d1f24');
      S.rr(q.x, q.y + (pr ? 4 : 0), q.w, q.h, 12, pr ? '#2b5d3a' : bad ? '#7a1d1d' : '#e9e4d8'); S.rr(q.x + 4, q.y + 4 + (pr ? 4 : 0), q.w - 8, q.h * 0.4, 9, 'rgba(255,255,255,.25)');
      S.text(String(m.vals[i]), q.x + q.w / 2, q.y + q.h / 2 + (pr ? 4 : 0), { size: q.h * 0.38, color: pr ? '#9dffb6' : '#26282e' });
      ctx.fillStyle = pr ? '#5cff8a' : '#3a3a3a'; ctx.beginPath(); ctx.arc(q.x + q.w - 12, q.y + 12 + (pr ? 4 : 0), 4, 0, TAU); ctx.fill();
      if (kbd) S.text(String(i + 1), q.x + 12, q.y + 13 + (pr ? 4 : 0), { size: 10, color: 'rgba(0,0,0,.4)' });
    });
  } else if (m.kind === 'hold') {
    const q = it[0], cx = q.x + q.r, cy = q.y + q.r, c = m.held ? holdColor(m) : -1;
    // dải đèn
    const sw = Math.min(a.w * 0.7, 300), sy = a.y + a.h * 0.12; S.rr(a.x + a.w / 2 - sw / 2 - 6, sy - 6, sw + 12, 34, 10, '#111');
    const lit = c >= 0 ? WC[c].c : '#333';
    ctx.save(); ctx.shadowColor = lit; ctx.shadowBlur = c >= 0 ? 22 : 0; S.rr(a.x + a.w / 2 - sw / 2, sy, sw, 22, 7, lit); ctx.restore();
    S.text(c >= 0 ? '' : T('Đèn sáng khi bạn giữ nút', 'Strip lights up while held'), a.x + a.w / 2, sy + 11, { size: 11.5, color: 'rgba(255,255,255,.6)' });
    S.rr(cx - q.r - 10, cy - q.r + 4, q.r * 2 + 20, q.r * 2 + 20, q.r + 10, '#2a2a2a');
    const pr = m.held ? 6 : 0, gg = ctx.createRadialGradient(cx - q.r * 0.3, cy - q.r * 0.3 + pr, 4, cx, cy + pr, q.r);
    gg.addColorStop(0, '#ff7b7b'); gg.addColorStop(1, '#b3121b'); ctx.fillStyle = '#6d0b10'; ctx.beginPath(); ctx.arc(cx, cy + 8, q.r, 0, TAU); ctx.fill();
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(cx, cy + pr, q.r, 0, TAU); ctx.fill();
    S.text(m.held ? T('THẢ?', 'RELEASE?') : T('GIỮ', 'HOLD'), cx, cy + pr, { size: q.r * 0.34, color: '#fff', stroke: 'rgba(0,0,0,.3)' });
    if (kbd) S.text(T('Giữ Space', 'Hold Space'), cx, cy + q.r + 26, { size: 11, color: 'rgba(255,255,255,.6)' });
  } else if (m.kind === 'switch') {
    it.forEach((q, i) => {
      const goal = m.goal[i], on = m.cur[i]; m.anim[i] += (on - m.anim[i]) * 0.35;
      // đèn mục tiêu
      const lc = goal ? '#5cff8a' : '#ff4d4d'; ctx.save(); ctx.shadowColor = lc; ctx.shadowBlur = 12; ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(q.x + q.w / 2, q.y - 26, 9, 0, TAU); ctx.fill(); ctx.restore();
      S.rr(q.x, q.y, q.w, q.h, 10, '#15171c'); S.rr(q.x + q.w / 2 - 8, q.y + 12, 16, q.h - 24, 8, '#2d3038');
      const ky = lerp(q.y + q.h - 30, q.y + 30, m.anim[i]);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3; S.rr(q.x + 4, ky - 16, q.w - 8, 32, 8, on ? '#e9edf2' : '#9aa1ab'); ctx.restore();
      S.text(on ? 'ON' : 'OFF', q.x + q.w / 2, ky, { size: 11, color: '#333' });
      if (kbd) S.text(String(i + 1), q.x + q.w / 2, q.y + q.h + 14, { size: 11, color: 'rgba(255,255,255,.55)' });
    });
    S.text(T('Đèn xanh = BẬT, đèn đỏ = TẮT', 'Green light = ON, red light = OFF') + (m.inv ? T(' (đảo ngược!)', ' (inverted!)') : ''), a.x + a.w / 2, a.y + 8, { size: 11.5, color: m.inv ? '#ffd166' : 'rgba(255,255,255,.65)' });
  } else if (m.kind === 'needle') {
    const cx = a.x + a.w / 2, cy = a.y + a.h * 0.82, R = Math.min(a.w * 0.42, a.h * 0.72);
    ctx.fillStyle = '#e9e4d8'; ctx.beginPath(); ctx.arc(cx, cy, R + 10, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.lineWidth = R * 0.18; ctx.strokeStyle = '#d4cfc2'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.82, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = '#2dc653'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.82, Math.PI + (m.z - m.w / 2) * Math.PI, Math.PI + (m.z + m.w / 2) * Math.PI); ctx.stroke();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 2; for (let k = 0; k <= 20; k++) { const an = Math.PI + (k / 20) * Math.PI; ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * R * 0.98, cy + Math.sin(an) * R * 0.98); ctx.lineTo(cx + Math.cos(an) * R * (k % 5 ? 0.92 : 0.86), cy + Math.sin(an) * R * (k % 5 ? 0.92 : 0.86)); ctx.stroke(); }
    const an = Math.PI + m.a * Math.PI; ctx.strokeStyle = '#c1121f'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(an) * R * 0.9, cy + Math.sin(an) * R * 0.9); ctx.stroke();
    ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, TAU); ctx.fill();
    for (let k = 0; k < m.need; k++) { const on = k < m.got; ctx.fillStyle = on ? '#5cff8a' : '#333'; ctx.beginPath(); ctx.arc(cx + (k - (m.need - 1) / 2) * 26, cy - R * 0.4, 8, 0, TAU); ctx.fill(); }
    S.text(kbd ? T('Space / chạm', 'Space / tap') : T('Chạm bất kỳ đâu', 'Tap anywhere'), cx, cy + 22, { size: 11.5, color: 'rgba(255,255,255,.65)' });
  } else if (m.kind === 'slots') {
    it.forEach((q, i) => {
      const w = m.ws[i]; S.rr(q.x - 4, q.y - 4, q.w + 8, q.h + 8, 12, w.lock ? '#5cff8a' : '#111');
      ctx.save(); ctx.beginPath(); ctx.roundRect(q.x, q.y, q.w, q.h, 10); ctx.clip();
      const g = ctx.createLinearGradient(0, q.y, 0, q.y + q.h); g.addColorStop(0, '#888'); g.addColorStop(0.5, '#f4f1ea'); g.addColorStop(1, '#888'); ctx.fillStyle = g; ctx.fillRect(q.x, q.y, q.w, q.h);
      const cell = q.h / 2.4, base = w.p;
      for (let k = -2; k <= 2; k++) { const v = ((Math.floor(base) + k) % 10 + 10) % 10, yy = q.y + q.h / 2 + (k - (base - Math.floor(base))) * cell; S.text(String(v), q.x + q.w / 2, yy, { size: cell * 0.62, color: w.lock ? '#1a7f3c' : '#222' }); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(193,18,31,.7)'; ctx.lineWidth = 2; ctx.strokeRect(q.x + 2, q.y + q.h / 2 - cell / 2, q.w - 4, cell);
      S.text(String(m.code[i]), q.x + q.w / 2, q.y + q.h + 22, { size: 18, color: w.lock ? '#5cff8a' : '#ffd166' });
      if (kbd) S.text(String(i + 1), q.x + 10, q.y + q.h + 22, { size: 10, color: 'rgba(255,255,255,.5)' });
    });
  } else if (m.kind === 'simon') {
    it.forEach((q, i) => {
      const on = m.lit === i, c = SIMON[i];
      S.rr(q.x, q.y + 5, q.w, q.h, 16, '#111');
      ctx.save(); if (on) { ctx.shadowColor = c; ctx.shadowBlur = 30; }
      S.rr(q.x, q.y, q.w, q.h, 16, on ? shade(c, 0.35) : shade(c, -0.5)); ctx.restore();
      S.rr(q.x + 6, q.y + 6, q.w - 12, q.h * 0.35, 10, on ? 'rgba(255,255,255,.4)' : 'rgba(255,255,255,.08)');
      if (kbd) S.text(String(i + 1), q.x + q.w / 2, q.y + q.h / 2, { size: 16, color: 'rgba(255,255,255,.5)' });
    });
    S.text(m.phase === 'show' ? T('Hãy nhìn…', 'Watch…') : T('Đến lượt bạn: ', 'Your turn: ') + m.inp + '/' + m.len, a.x + a.w / 2, a.y + 4, { size: 12, color: m.phase === 'show' ? '#ffd166' : '#9dffb6' });
  } else if (m.kind === 'pump') {
    // lõi bom nóng
    const tx = a.x + a.w * 0.26, th = a.h * 0.8, ty = a.y + a.h * 0.1, tw = Math.min(70, a.w * 0.16);
    S.rr(tx - tw / 2 - 5, ty - 5, tw + 10, th + 10, 16, '#111');
    const fh = th * m.v, hot = 1 - m.v;
    const g = ctx.createLinearGradient(0, ty + th, 0, ty); g.addColorStop(0, '#4dabf7'); g.addColorStop(1, '#a5f3fc');
    S.rr(tx - tw / 2, ty + th - fh, tw, fh, 12, g);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let k = 0; k < 4; k++) { const by = ty + th - ((S.t * 60 + k * 40) % Math.max(10, fh)); if (fh > 20) { ctx.beginPath(); ctx.arc(tx - tw / 4 + k * 6, by, 3, 0, TAU); ctx.fill(); } }
    S.text(Math.round(20 + hot * 380) + '°C', tx, ty - 16, { size: 14, color: hot > 0.6 ? '#ff6b6b' : '#ffd166' });
    if (hot > 0.6) { ctx.fillStyle = 'rgba(255,80,40,' + (0.1 + 0.08 * Math.sin(S.t * 12)) + ')'; ctx.fillRect(a.x, a.y, a.w, a.h); }
    const q = it[0], pr = m.push * 10;
    S.rr(q.x + q.w / 2 - 8, q.y - 30 + pr, 16, 40, 4, '#999');
    S.rr(q.x, q.y + pr * 0.4, q.w, q.h, 16, '#1e6091'); S.rr(q.x + 6, q.y + 6 + pr * 0.4, q.w - 12, q.h * 0.35, 10, 'rgba(255,255,255,.2)');
    S.text(T('BƠM!', 'PUMP!'), q.x + q.w / 2, q.y + q.h / 2 + pr * 0.4, { size: Math.min(26, q.h * 0.3), color: '#fff' });
    if (kbd) S.text('Space', q.x + q.w / 2, q.y + q.h + 18, { size: 11, color: 'rgba(255,255,255,.55)' });
  }
  if (m.okFlash > 0) { ctx.fillStyle = 'rgba(92,255,138,' + m.okFlash * 0.25 + ')'; ctx.fillRect(a.x - 8, a.y - 8, a.w + 16, a.h + 16); }
  if (m.flashBad > 0) { ctx.fillStyle = 'rgba(255,50,50,' + m.flashBad * 0.3 + ')'; ctx.fillRect(a.x - 8, a.y - 8, a.w + 16, a.h + 16); }
  ctx.restore();
}
function hud() {
  const duel = G.mode === 'duel';
  S.btn({ id: 'home', x: 12, y: 12, w: 44, h: 44, r: 12, color: '#3a3f4b', icon: icons.home, focus: false, on: G.online ? netLeave : toMenu });
  // màn hình đồng hồ
  const tw = Math.min(250, S.W - 150), tx = S.W / 2 - tw / 2;
  S.rr(tx - 4, 8, tw + 8, 64, 14, '#2a2d34'); S.rr(tx, 12, tw, 56, 11, '#050607');
  const t = duel ? G.modT : G.time, low = t < (duel ? 2.5 : 5);
  const s = Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + '.' + String(Math.floor((t % 1) * 100)).padStart(2, '0');
  led(S.W / 2, 41, 38, s, G.win ? '#5cff8a' : low && Math.floor(S.t * 6) % 2 ? '#ff9a9a' : '#ff3b3b');
  // ô lỗi
  if (!duel) for (let k = 0; k < G.maxStrikes; k++) { const on = k < G.strikes; S.text('✕', S.W - 26 - k * 24, 30, { size: 20, color: on ? '#ff3b3b' : 'rgba(255,255,255,.15)' }); }
  // tiến độ
  if (G.mode === 'camp') { const n = G.pl.n, gw = Math.min(14, (tw - 20) / n); for (let k = 0; k < n; k++) { ctx.fillStyle = k < G.idx ? '#5cff8a' : k === G.idx ? '#ffd166' : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(S.W / 2 + (k - (n - 1) / 2) * gw, 86, 4, 0, TAU); ctx.fill(); } }
  else if (G.mode === 'endless') { S.text(G.solved + T(' mô-đun', ' modules') + '  ·  ' + fmt(G.score), S.W / 2, 88, { size: 13, color: '#ffd166' }); S.text(T('LỖI', 'STRIKES'), S.W - 50, 52, { size: 9, color: 'rgba(255,255,255,.45)' }); }
  if (G.mode === 'camp') S.text(T('LỖI', 'STRIKES'), S.W - 50, 52, { size: 9, color: 'rgba(255,255,255,.45)' });
  if (duel) {
    const col = G.turn ? '#4dabf7' : '#ff8a3d';
    const on = G.online, nm = (p) => (p === NET.me ? T('Bạn', 'You') : NET.foeName.slice(0, 10));
    S.rr(S.W / 2 - 120, 80, 240, 30, 15, col); S.text(on ? (mine() ? T('Lượt BẠN – gỡ nhanh!', 'YOUR turn – go!') : T('Lượt của ', 'Turn: ') + NET.foeName.slice(0, 12)) : T('Lượt người ', 'Player ') + (G.turn + 1) + T('', "'s turn"), S.W / 2, 95, { size: 15, color: '#fff', maxW: 230 });
    for (let p = 0; p < 2; p++) for (let k = 0; k < 2; k++) S.text('♥', (p ? S.W - 30 : 76) + (p ? -k : k) * 20, 34, { size: 18, color: k < G.lives[p] ? (p ? '#4dabf7' : '#ff8a3d') : 'rgba(255,255,255,.15)' });
    S.text(on ? nm(0) : 'P1', 86, 56, { size: 10, color: '#ff8a3d', maxW: 70 }); S.text(on ? nm(1) : 'P2', S.W - 40, 56, { size: 10, color: '#4dabf7', maxW: 70 });
    if (on && !mine() && !G.over) S.text(T('Đang xem đối thủ gỡ…', 'Watching your rival…'), S.W / 2, 124, { size: 12, color: 'rgba(255,255,255,.75)' });
  }
}
function render() {
  bg();
  if (scene === 'menu') return menu();
  if (!G) return;
  const b = box();
  ctx.save(); ctx.translate(S.fx.sx, S.fx.sy);
  if (G.boom > 0) {
    // xác bom cháy đen
    ctx.globalAlpha = Math.max(0, 1 - G.boom * 1.5); caseBody(b); ctx.globalAlpha = 1;
    const sc = ctx.createRadialGradient(S.W / 2, S.H * 0.55, 10, S.W / 2, S.H * 0.55, S.H * 0.7); sc.addColorStop(0, 'rgba(20,10,5,' + Math.min(0.9, G.boom) + ')'); sc.addColorStop(1, 'rgba(0,0,0,' + Math.min(0.6, G.boom * 0.6) + ')'); ctx.fillStyle = sc; ctx.fillRect(-20, -20, S.W + 40, S.H + 40);
    const fr = Math.max(0, 1 - G.boom * 1.3); if (fr > 0) { const fg = ctx.createRadialGradient(S.W / 2, S.H * 0.55, 0, S.W / 2, S.H * 0.55, 60 + G.boom * 500); fg.addColorStop(0, 'rgba(255,240,180,' + fr + ')'); fg.addColorStop(0.4, 'rgba(255,140,40,' + fr * 0.8 + ')'); fg.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = fg; ctx.fillRect(-20, -20, S.W + 40, S.H + 40); }
  } else {
    caseBody(b);
    if (G.cur) drawModule(G.cur, b, G.slide * S.W * 0.6);
    if (G.dark) { const lg = ctx.createRadialGradient(b.x + b.w / 2, b.y + b.h / 2, 20, b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h) * 0.6); lg.addColorStop(0, 'rgba(0,0,0,.55)'); lg.addColorStop(1, 'rgba(0,0,0,.92)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, S.W, S.H); S.text(T('Mất điện!', 'Power cut!'), S.W / 2, b.y + 30, { size: 14, color: '#ffd166' }); }
  }
  ctx.restore();
  P.draw(ctx);
  if (scene === 'play') hud();
  if (G.win && scene === 'play') S.text(T('ĐÃ GỠ!', 'DEFUSED!'), S.W / 2, S.H * 0.5, { size: 46, color: '#5cff8a', stroke: '#0b3d1c', sw: 9 });
  if (G.boom > 0 && scene === 'play') S.text(T('BÙM!', 'BOOM!'), S.W / 2, S.H * 0.45, { size: 40 + Math.min(30, G.boom * 60), color: '#ffd166', stroke: '#5a1a00', sw: 10 });
  if (G.intro > 0) {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, S.W, S.H);
    const title = G.mode === 'camp' ? T('Bom ', 'Bomb ') + (G.lv + 1) + (G.pl.boss ? T(' · ĐẶC BIỆT', ' · SPECIAL') : '') : G.mode === 'duel' ? T('Bom chuyền tay', 'Hot-potato bomb') : T('Dây chuyền bom', 'Bomb chain');
    S.text(title, S.W / 2, S.H * 0.4, { size: 30, color: '#fff', stroke: '#000', maxW: S.W - 30 });
    S.text(G.mode === 'camp' ? G.pl.n + T(' mô-đun · ', ' modules · ') + G.pl.time + T(' giây', ' seconds') : G.mode === 'duel' ? T('Lần lượt gỡ từng mô-đun – hết giờ hay sai là mất mạng', 'Take turns – a slip or timeout costs a life') : T('Mỗi mô-đun gỡ xong được cộng giờ', 'Every module solved adds time'), S.W / 2, S.H * 0.4 + 36, { size: 14, color: '#ffd166', maxW: S.W - 30 });
    if (G.mode === 'camp' && G.pl.boss) S.text(T('Cẩn thận: đèn sẽ chập chờn!', 'Careful: the lights will flicker!'), S.W / 2, S.H * 0.4 + 62, { size: 13, color: '#ff9a9a' });
  }
  if (scene === 'result' && res) resultCard(S, res, resT);
}
function menu() {
  const wide = S.W > S.H * 1.15;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, S.W, S.H);
  const col = wide ? Math.min(380, S.W * 0.46) : Math.min(400, S.W - 24), lx = wide ? S.W * 0.27 - col / 2 + 10 : S.W / 2 - col / 2, rx = wide ? S.W * 0.73 - col / 2 - 10 : lx, lcx = wide ? S.W * 0.27 : S.W / 2;
  // quả bom minh hoạ
  const by = wide ? 110 : 86;
  if (wide) {
    const bw = 190, bh = 130, bx = lcx - bw / 2, b = { x: bx, y: by + 40, w: bw, h: bh };
    for (let k = 0; k < 4; k++) { const g = ctx.createLinearGradient(bx + 10 + k * 44, 0, bx + 44 + k * 44, 0); g.addColorStop(0, '#9b1d20'); g.addColorStop(0.5, '#e04848'); g.addColorStop(1, '#7a1518'); S.rr(bx + 10 + k * 44, b.y + 18, 34, bh - 20, 14, g); ctx.fillStyle = '#f4e1c1'; ctx.fillRect(bx + 10 + k * 44, b.y + 18 + bh * 0.25, 34, 8); }
    S.rr(bx, b.y + bh * 0.45, bw, 22, 6, '#2a2a2a');
    S.rr(lcx - 60, b.y - 6, 120, 44, 10, '#2a2d34'); S.rr(lcx - 56, b.y - 2, 112, 36, 8, '#050607');
    const tt = 10 - (S.t % 10); led(lcx, b.y + 16, 24, '0:' + String(Math.floor(tt)).padStart(2, '0') + '.' + String(Math.floor((tt % 1) * 100)).padStart(2, '0'), '#ff3b3b');
    ctx.lineWidth = 4; ctx.lineCap = 'round'; [['#e63946', -0.3], ['#3a86ff', 0], ['#ffd60a', 0.3]].forEach(([c, o], k) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(lcx - 50 + k * 50, b.y + 34); ctx.bezierCurveTo(lcx - 50 + k * 50 + o * 80, b.y + 70, lcx - 70 + k * 60, b.y + 90, lcx - 60 + k * 60, b.y + bh * 0.45); ctx.stroke(); });
  }
  S.text(T('GỠ BOM', 'BOMB'), lcx, wide ? 44 : 40, { size: wide ? 46 : 36, color: '#fff', stroke: '#c1121f', sw: 9 });
  S.text(T('CẤP TỐC', 'DEFUSAL RUSH'), lcx, wide ? 84 : 74, { size: wide ? 24 : 20, color: '#ffd166', stroke: '#1d1d1d', sw: 6 });
  let y = wide ? 26 : 100;
  const tabs = [['camp', 'Chiến dịch', 'Campaign'], ['endless', 'Dây chuyền', 'Chain'], ['duel', '2 người', '2 players']], tw = (col - 12) / 3;
  tabs.forEach(([id, vi, en], k) => S.btn({ id: 't-' + id, x: rx + k * (tw + 6), y, w: tw, h: 40, r: 12, label: T(vi, en), size: 14, color: tab === id ? '#e85d04' : '#3a3f4b', on: () => { tab = id; Hub.set('tab', id); } }));
  y += 54; const bottom = S.H - 16;
  if (tab === 'camp') {
    const pl = plan(sel); pl.time = Math.round(pl.time * DF.d.time);
    S.text(T('Bom ', 'Bomb ') + (sel + 1) + ' / ' + BOMBS + '  ·  ★ ' + L.total() + '/' + BOMBS * 3, rx + col / 2, y + 6, { size: 14, color: '#fff' }); y += 20;
    const avail = bottom - y - 66 - 64 - (wide ? 0 : 150);
    y += levelGrid(S, L, rx, y, col, Math.max(80, avail), sel, (i) => { sel = i; Hub.set('sel', i); }, { cols: 6, rows: 5, boss: (i) => i % 10 === 9, color: '#3a4a5c', bossColor: '#c1121f' }) + 6;
    S.panel(rx, y, col, 54, { r: 14, fill: 'rgba(5,6,10,.85)', blur: 8, oy: 2 });
    const nk = KINDS.find((k) => k.from === sel);
    S.text(pl.n + T(' mô-đun · ', ' modules · ') + pl.time + T(' giây', ' s') + (pl.boss ? T(' · Đèn chập chờn', ' · Flickering lights') : ''), rx + col / 2, y + 18, { size: 12.5, color: '#fff', maxW: col - 20 });
    S.text(nk && sel > 0 ? '✦ ' + T('Mô-đun mới: ', 'New module: ') + T(nk.vi, nk.en) : T('Mô-đun: ', 'Modules: ') + pl.kinds.map((id) => { const k = KINDS.find((q) => q.id === id); return T(k.vi, k.en); }).join(', '), rx + col / 2, y + 38, { size: 11.5, color: nk && sel > 0 ? '#ffd166' : 'rgba(255,255,255,.7)', maxW: col - 20, weight: 700 });
    y += 64;
    if (!wide) CAR.draw(S, rx, y, col, { acc: '#e85d04' });
    DF.btn(S, rx + col * 0.28 + 6, bottom - 54, col * 0.26, 52);
    S.btn({ id: 'case', x: rx, y: bottom - 54, w: col * 0.28, h: 52, r: 16, label: T('Vỏ bom', 'Case'), sub: T(CASES[skin][0], CASES[skin][1]), color: CASES[skin][3], size: 14, on: cycleCase });
    S.btn({ id: 'go', x: rx + col * 0.54 + 12, y: bottom - 54, w: col * 0.46 - 12, h: 52, r: 16, label: T('Gỡ bom!', 'Defuse!'), sub: T('Bom ', 'Bomb ') + (sel + 1), color: '#e85d04', def: true, icon: icons.play, on: () => start('camp', sel) });
  } else if (tab === 'endless') {
    S.panel(rx, y, col, 120, { fill: 'rgba(5,6,10,.85)' });
    S.text(T('Bom nối bom không dừng. Mỗi mô-đun gỡ', 'Endless modules. Each one you solve'), rx + col / 2, y + 24, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('xong được cộng giờ – 3 lỗi là nổ!', 'adds time – 3 strikes and it blows!'), rx + col / 2, y + 44, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('Kỷ lục: ', 'Best: ') + fmt(Hub.best('endless') || 0), rx + col / 2, y + 84, { size: 19, color: '#ffd166' });
    if (!wide) CAR.draw(S, rx, y + 134, col, { acc: '#e85d04' });
    DF.btn(S, rx, bottom - 54, col * 0.36, 52);
    S.btn({ id: 'go', x: rx + col * 0.36 + 10, y: bottom - 54, w: col * 0.64 - 10, h: 52, r: 16, label: T('Bắt đầu', 'Start'), color: '#e85d04', def: true, icon: icons.play, on: () => start('endless') });
  } else {
    S.panel(rx, y, col, 150, { fill: 'rgba(5,6,10,.85)' });
    const ls = [T('Hai người chuyền tay một thiết bị.', 'Two players share one device.'), T('Lần lượt mỗi người gỡ một mô-đun.', 'Take turns solving one module each.'), T('Sai hoặc hết giờ: mất 1 mạng (có 2).', 'Slip or time out: lose a life (2 each).'), T('Đồng hồ mỗi lượt ngày càng ngắn!', 'The turn clock keeps shrinking!')];
    ls.forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k === 3 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    if (NET.supported) { const hw = (col - 10) / 2; S.btn({ id: 'go', x: rx, y: bottom - 54, w: hw, h: 52, r: 16, label: T('Chuyền bom!', 'Pass the bomb!'), sub: T('cùng máy', 'same device'), color: '#e85d04', def: true, icon: icons.play, on: () => start('duel') }); S.btn({ id: 'online', x: rx + hw + 10, y: bottom - 54, w: hw, h: 52, r: 16, label: '🌐 Online', sub: T('mỗi người một máy', 'one device each'), color: '#3a6fd6', on: netOpen }); }
    else S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Chuyền bom!', 'Pass the bomb!'), color: '#e85d04', def: true, icon: icons.play, on: () => start('duel') });
  }
  if (wide) CAR.draw(S, lx, S.H - 152, col, { acc: '#e85d04' });
}
function cycleCase() { const own = CASES.map((a, k) => k).filter((k) => CAR.has(CASES[k][2])); skin = own[(own.indexOf(skin) + 1) % own.length]; Hub.set('case', skin); if (own.length < 2) Hub.toast(T('Lên cấp 3 để mở vỏ bom mới', 'Reach level 3 for a new case')); }
Hub.on('restart', () => { if (G && G.online) { if (scene === 'result') netAgain(); else Hub.toast(T('Đang đấu online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } return G ? start(G.mode, G.lv) : start(tab, sel); });
// ---------- [w25] Online ----------
function netOpen() { if (NET.active) NET.ready(); else NET.open(); }
function netAgain() { if (NET.active) { res = null; scene = 'menu'; G = null; S.nav = true; NET.ready(); } else { toMenu(); netOpen(); } }
function netLeave() { NET.leave(true); toMenu(); }
function netMod() { if (G && G.online && G.cur) NET.send({ t: 'mod', m: jm(G.cur), r: G.round, mt: +G.modMax.toFixed(2) }); }
function netMsg(m) {
  if (!G || !G.online || scene !== 'play' || G.over) return;
  if (m.t === 'mod') { if (mine() || (m.r | 0) !== G.round) return; G.cur = m.m; G.slide = G.round ? 1 : 0; G.modMax = +m.mt || 8; G.modT = G.modMax; return; }
  if (m.t === 'act') {
    if (mine() || (m.r | 0) !== G.round || !m.m) return;
    const nm = m.m; nm.done = false; G.cur = nm; G.modT = +m.mt || 0;
    G.replay = true; try { if (m.k === 'ok') solved(); else if (m.k === 'bad') strike(); } finally { G.replay = false; }
    if (!m.k && (nm.kind === 'wires' || nm.kind === 'keypad' || nm.kind === 'switch' || nm.kind === 'slots')) tone(1200, 0.04, 'square', 0.05);
  }
}
function netResult(r) {
  if (!G || !G.online) return;
  G.over = true; Hub.unlock('duel');
  const me = NET.me;
  res = { won: r.win, title: r.forfeit ? T('Đối thủ bỏ cuộc – bạn thắng!', 'Rival left – you win!') : r.win ? T('Bạn thắng!', 'You win!') : T('Bùm! Bạn thua', 'Boom! You lose'), sub: r.forfeit ? '' : r.win ? T('Bom nổ trong tay ', 'The bomb blew up on ') + NET.foeName : T('Bom nổ trong tay bạn', 'The bomb blew up in your hands'), score: G.round + T(' lượt', ' turns'), lines: [T('Tỉ số ', 'Tally ') + r.wins[0] + ' – ' + r.wins[1] + ' · ' + T('mạng còn ', 'lives ') + G.lives[me] + ' – ' + G.lives[1 - me]] };
  res.buttons = NET.active ? [{ id: 'r-menu', label: T('Rời phòng', 'Leave'), color: '#3a3f4b', icon: icons.home, on: netLeave }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#e85d04', icon: icons.retry, def: true, on: netAgain }]
    : [{ id: 'r-menu', label: 'Menu', color: '#3a3f4b', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Phòng mới', 'New room'), color: '#3a6fd6', icon: icons.retry, def: true, on: netAgain }];
  resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (r.win ? sfx.win : sfx.lose)();
}
Hub.onBack(() => { if (scene === 'result') { toMenu(); return true; } });
run(S, update, render);
window.__t = { get scene() { return scene; }, get G() { return G; }, get res() { return res; }, net: NET, start, act, toMenu, L, plan, makeModule, explode };
if (window.__t) window.__t.DF = DF;
