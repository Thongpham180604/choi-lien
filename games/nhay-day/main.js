// Nhảy Dây Sân Trường – hai bạn quay dây, chạm để nhảy qua đúng lúc dây đập xuống đất. Giữ lâu để nhảy cao (dây quay đôi). 1 hoặc 2 người cùng một sợi dây.
import { Hub, T, stage, run, particles, sfx, tone, noise, shake, hitstop, flash, ease, clamp, lerp, rand, pick, TAU, fmt, star, career, levels, levelGrid, resultCard, icons, shade, difficulty } from './ak.js';
import { net2p } from './net2p.js';
// [w25] 🌐 Online: mỗi người một máy, cùng một sợi dây: hạt giống chung → nhịp dây giống hệt nhau trên hai máy (online dây không dừng khi vấp).
// Mỗi máy tự chấm cú nhảy của mình (không trễ mạng), gửi độ cao/mạng ~15 lần/giây để vẽ bạn kia bên cạnh. Vấp 3 lần trước thì thua.
const NET = net2p({
  title: () => T('Nhảy Dây Sân Trường · Online', 'Schoolyard Jump Rope · Online'), rate: 15, chip: 'bl',
  onEnter() { tab = 'duel'; toMenu(); },
  onStart(g) { start('duel', 0, g); },
  onResult(r) { netResult(r); },
  onExit() { if (G && G.online) toMenu(); },
  decide: (a, b) => (!a ? 0 : !b ? 1 : Math.abs(a.t - b.t) < 0.05 ? (a.j === b.j ? -1 : a.j > b.j ? 0 : 1) : a.t > b.t ? 0 : 1),
  early: () => true
});
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const S = stage({ base: 420 }), ctx = S.ctx, P = particles(500);
const GR = 2900, V0 = 640, HOLD_G = 0.38, HOLD_T = 0.2; // trọng lực, vận tốc bật, trọng lực khi giữ, thời gian giữ tối đa
// Bài tập: danh sách đoạn [nhịp/phút, số vòng, kiểu] – 'n' thường, 'd' quay đôi (dây nhanh gấp đôi), 's' sao trên cao
const SONGS = [];
(function build() {
  for (let i = 0; i < 30; i++) {
    const b = 58 + i * 2.6, segs = [];
    segs.push([b, 8 + Math.min(8, i), 'n']);
    if (i >= 2) segs.push([b + 8, 6 + (i >> 2), i >= 5 ? 's' : 'n']);
    if (i >= 4) segs.push([88 + i * 0.5, 4 + (i >> 3) * 2, 'd']);
    if (i >= 7) segs.push([b + 16, 8 + (i >> 2), 'n']);
    if (i >= 10) segs.push([b * 0.8, 6, 'n'], [b + 24, 6, 'n']);
    if (i >= 14) segs.push([92 + i * 0.4, 6 + (i >> 3), 'd']);
    if (i >= 18) segs.push([b + 30, 10, 's']);
    if (i >= 22) segs.push([96 + i * 0.3, 8, 'd'], [b + 36, 8, 'n']);
    SONGS.push(segs);
  }
})();
const L = levels(SONGS.length, 'songs'), DF = difficulty();
const SKINS = [['#e63946', '#1d3557', 1, 'Khăn đỏ', 'Red scarf'], ['#ffb703', '#023047', 3, 'Áo thể thao', 'Sportswear'], ['#2a9d8f', '#264653', 5, 'Đội tuyển', 'Team kit'], ['#ff70a6', '#3a0ca3', 8, 'Ngôi sao', 'Pop star'], ['#ffd60a', '#000814', 12, 'Vô địch', 'Champion']];
const CAR = career({
  missions: [
    { id: 'j', stat: 'jumps', n: [30, 60, 100, 160], vi: 'Nhảy qua {n} vòng dây', en: 'Clear {n} rope turns' },
    { id: 'p', stat: 'perfect', n: [15, 30, 50, 80], vi: 'Nhảy Hoàn hảo {n} lần', en: '{n} perfect jumps' },
    { id: 'c', stat: 'combo', n: [15, 30, 50, 80], vi: 'Chuỗi {n} vòng không vấp', en: 'Streak of {n} turns' },
    { id: 'd', stat: 'double', n: [3, 6, 10, 16], vi: 'Nhảy {n} cú quay đôi', en: 'Land {n} double-unders' },
    { id: 's', stat: 'stars', n: [3, 6, 10, 15], vi: 'Hứng {n} ngôi sao trên cao', en: 'Grab {n} high stars' }
  ],
  unlocks: SKINS.slice(1).map((k) => ({ lv: k[2], vi: 'Đồng phục ' + k[3], en: k[4] + ' outfit' }))
});
let skin = Hub.get('skin', 0); if (!SKINS[skin] || !CAR.has(SKINS[skin][2])) skin = 0;
let scene = 'menu', tab = Hub.get('tab', 'camp'), sel = Math.min(Hub.get('sel', 0), L.reach()), G = null, res = null, resT = 0;
const clouds = []; for (let i = 0; i < 5; i++) clouds.push({ x: Math.random(), y: rand(0.05, 0.3), s: rand(0.6, 1.2), v: rand(0.004, 0.012) });

function geo() {
  const gy = S.H - Math.max(70, S.H * 0.16), span = Math.min(S.W * 0.82, 560), cx = S.W / 2;
  const hy = gy - 64, A = gy - hy - 4;
  return { gy, cx, xl: cx - span / 2, xr: cx + span / 2, hy, A, span };
}
function newKid(i, n) { return { i, y: 0, vy: 0, hold: 0, held: false, air: false, trip: 0, out: false, combo: 0, best: 0, perfect: 0, jumps: 0, score: 0, lives: 3, air0: 0, passes: 0, dbl: 0, x: n === 1 ? 0 : (i ? 0.2 : -0.2) }; }
function start(mode, lv = 0, net = null) {
  CAR.begin(); P.clear();
  const n = mode === 'duel' && !net ? 2 : 1;
  G = { online: !!net, rr: net ? mulberry(net.seed) : Math.random, mode, lv, t: 0, intro: net ? 2.4 : 1.6, over: false, phi: Math.PI, bpm: 60, kids: [], seg: 0, segLeft: 0, segs: mode === 'camp' ? SONGS[lv].map((s) => s.slice()) : null, stars: [], total: 0, done: 0, stop: 0, turns: 0, last: 0 };
  // độ khó (w21): nhịp dây ×tốc độ, cửa sổ Hoàn hảo hẹp hơn, ít mạng hơn; vô tận tăng tốc gắt hơn
  G.D = mode === 'duel' ? { spd: 1, win: 1, life: 0, ramp: 1, sc: 1, xp: 1 } : DF.d; G.di = mode === 'duel' ? 1 : DF.i;
  if (G.segs) for (const s of G.segs) s[0] *= G.D.spd;
  for (let i = 0; i < n; i++) { const k = newKid(i, n); k.lives = k.lives0 = 3 + G.D.life; G.kids.push(k); }
  if (net) G.kids[0].x = -0.2;
  if (mode === 'camp') { G.total = G.segs.reduce((a, s) => a + s[1], 0); G.segLeft = G.segs[0][1]; G.bpm = G.segs[0][0]; G.kind = G.segs[0][2]; }
  else { G.bpm = 56 * G.D.spd; G.kind = 'n'; G.segLeft = 12; }
  scene = 'play'; res = null; S.nav = false; Hub.started();
}
function jump(i) {
  if (scene !== 'play' || !G || G.over) return;
  const k = G.kids[i]; if (!k || k.out || k.trip > 0) return;
  if (G.intro > 0) return;
  if (k.air) { k.buf = 0.14; return; } // đệm phím: bấm sớm chút trước khi chạm đất vẫn được tính
  k.air = true; k.vy = -V0; k.hold = 0; k.held = true; k.air0 = G.t; k.passes = 0;
  tone(520, 0.06, 'sine', 0.12, 760);
}
function release(i) { const k = G && G.kids[i]; if (k) k.held = false; }
// dây chạm đất (φ qua 0)
function pass() {
  const g = geo();
  G.turns++;
  noise(0.06, 0.35, { f: 1800, q: 1.2 }); tone(90, 0.05, 'sine', 0.25);
  P.burst(g.cx, g.gy, ['rgba(200,180,150,.8)', 'rgba(230,220,200,.7)'], 6, 90, { g: 100, life: 0.4, a: -Math.PI / 2, spread: 2.4, r: 3 });
  for (const k of G.kids) {
    if (k.out || k.trip > 0) continue;
    if (k.air && -k.y > 6) {
      k.passes++;
      // hoàn hảo: đỉnh nhảy trùng lúc dây qua
      const apexT = k.air0 + (V0 / GR) * (k.hold > 0.05 ? 1.6 : 1), d = Math.abs(G.t - apexT), perf = d < 0.075 * G.D.win || (G.kind === 'd' && k.passes === 2);
      k.jumps++; k.combo++; k.best = Math.max(k.best, k.combo); CAR.add('jumps'); CAR.max('combo', k.combo);
      if (perf) { k.perfect++; CAR.add('perfect'); }
      if (k.passes === 2) { k.dbl++; CAR.add('double'); if (k.dbl >= 10) Hub.unlock('double10'); P.text(kx(k, g), g.gy - 150, T('Quay đôi!', 'Double!'), '#ff9bd2', 18); }
      const pts = (perf ? 20 : 10) * (1 + Math.floor(k.combo / 10) * 0.5) * (k.passes === 2 ? 2 : 1);
      k.score += Math.round(pts * G.D.sc);
      if (G.mode !== 'duel') CAR.max('score', k.score);
      P.text(kx(k, g), g.gy - 120 + k.y, perf ? T('Hoàn hảo', 'Perfect') : T('Tốt', 'Good'), perf ? '#ffe066' : '#cfe8ff', perf ? 16 : 13);
      if (perf) sfx.good(Math.min(12, k.combo % 13));
      if (k.combo === 50) Hub.unlock('combo50'); if (k.combo === 150) Hub.unlock('combo150');
    } else trip(k);
  }
  if (G.mode === 'camp') { G.segLeft--; if (G.segLeft <= 0) nextSeg(); }
  else if (G.mode === 'endless' || G.mode === 'duel') { G.segLeft--; if (G.segLeft <= 0) endlessSeg(); }
}
function kx(k, g) { return g.cx + k.x * g.span; }
function nextSeg() {
  G.seg++;
  if (G.seg >= G.segs.length) return finish(true);
  const s = G.segs[G.seg]; G.segLeft = s[1]; G.target = s[0]; G.kind = s[2];
  if (s[2] === 'd') P.text(S.W / 2, S.H * 0.28, T('QUAY ĐÔI – giữ để nhảy cao!', 'DOUBLE – hold to jump high!'), '#ff9bd2', 20, { life: 1.6 });
  else if (s[2] === 's') { P.text(S.W / 2, S.H * 0.28, T('Sao trên cao – giữ để với tới!', 'High stars – hold to reach!'), '#ffe066', 18, { life: 1.6 }); }
  else P.text(S.W / 2, S.H * 0.28, s[0] > G.bpm + 4 ? T('Nhanh hơn!', 'Faster!') : s[0] < G.bpm - 4 ? T('Chậm lại…', 'Slower…') : T('Giữ nhịp!', 'Keep going!'), '#fff', 20, { life: 1.2 });
}
function endlessSeg() {
  const n = G.turns;
  if (G.kind === 'd') { G.kind = 'n'; G.target = G.base || 70; G.segLeft = 10; return; }
  G.base = Math.min(150, 58 + n * 0.55 * G.D.ramp) * G.D.spd;
  if (n > 30 && G.rr() < 0.35) { G.kind = 'd'; G.target = Math.min(108, 90 + n * 0.05) * G.D.spd; G.segLeft = 4 + (n > 100 ? 2 : 0); P.text(S.W / 2, S.H * 0.28, T('QUAY ĐÔI!', 'DOUBLE!'), '#ff9bd2', 22); }
  else { G.kind = n > 15 && G.rr() < 0.3 ? 's' : 'n'; G.target = G.base - 6 + G.rr() * 16; G.segLeft = 8 + Math.floor(G.rr() * 6); }
}
function trip(k) {
  k.trip = 1; k.combo = 0; k.lives--; if (!G.online) G.stop = 0.9;
  sfx.bad(); shake(S, 0.4); Hub.vibrate([30, 40, 30]);
  const g = geo(); P.text(kx(k, g), g.gy - 110, T('Vấp dây!', 'Tripped!'), '#ff8a8a', 20);
  P.burst(kx(k, g), g.gy, ['#c8b89a', '#fff'], 12, 160, { g: 300, life: 0.5 });
  if (k.lives <= 0 && G.online) { k.out = true; NET.state(netSt(k), true); NET.fin({ t: +G.t.toFixed(3), j: k.jumps }); return; }
  if (k.lives <= 0) { k.out = true; if (G.mode === 'duel') { const alive = G.kids.filter((x) => !x.out); if (alive.length <= 1) finish(false, alive[0] ? alive[0].i : -1); } else finish(false); }
}
function finish(won, w) {
  if (G.over) return; G.over = true;
  const g0 = G;
  setTimeout(() => {
    if (G !== g0) return;
    const k = G.kids[0], cl = CAR.end(k.score / 10 * G.D.xp);
    if (G.mode === 'camp') {
      const pr = k.jumps ? k.perfect / k.jumps : 0, stars = won ? (k.lives === k.lives0 && pr >= 0.6 ? 3 : k.lives >= k.lives0 - 1 ? 2 : 1) : 0;
      if (won) { L.set(G.lv, stars, k.score, G.di); Hub.unlock('first'); if (G.lv >= 9) Hub.unlock('ten'); if (L.get(SONGS.length - 1) > 0) Hub.unlock('all'); Hub.saveScore(L.total(), { mode: 'camp' }); }
      res = { won, stars, title: won ? T('Xuất sắc!', 'Brilliant!') : T('Vấp mất rồi', 'Tangled up'), sub: T('Bài ', 'Routine ') + (G.lv + 1) + ' · ' + k.jumps + '/' + G.total + T(' vòng', ' turns'), score: fmt(k.score), lines: [DF.line(G.di), T('Hoàn hảo: ', 'Perfect: ') + k.perfect + ' · ' + T('Chuỗi: ', 'Streak: ') + k.best + ' · ' + T('Quay đôi: ', 'Doubles: ') + k.dbl].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#34495e', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Lại', 'Retry'), color: '#3a86ff', icon: icons.retry, def: !won || G.lv >= SONGS.length - 1, on: () => start('camp', G.lv) }];
      if (won && G.lv < SONGS.length - 1) res.buttons.push({ id: 'r-next', label: T('Bài tiếp', 'Next'), color: '#ef476f', icon: icons.next, def: true, on: () => { sel = G.lv + 1; Hub.set('sel', sel); start('camp', sel); } });
    } else if (G.mode === 'endless') {
      const prev = Hub.best('endless') || 0, rec = k.jumps > prev; Hub.saveScore(k.jumps, { mode: 'endless' }); if (k.jumps >= 200) Hub.unlock('endless200');
      res = { won: rec, title: rec ? T('Kỷ lục mới!', 'New record!') : T('Hết lượt', 'Run over'), sub: T('Kỷ lục: ', 'Best: ') + Math.max(prev, k.jumps) + T(' vòng', ' turns'), score: k.jumps + T(' vòng', ' turns'), lines: [T('Điểm: ', 'Points: ') + fmt(k.score) + ' · ' + T('Nhịp cao nhất: ', 'Top tempo: ') + Math.round(G.maxBpm || G.bpm) + ' bpm'].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#34495e', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Chơi lại', 'Play again'), color: '#ef476f', icon: icons.retry, def: true, on: () => start('endless') }];
    } else {
      Hub.unlock('duel');
      res = { won: true, title: w < 0 ? T('Hoà!', 'Draw!') : T('Bạn ' + (w + 1) + ' thắng!', 'Player ' + (w + 1) + ' wins!'), sub: T('Vấp 3 lần là thua', 'Three trips and you\'re out'), score: G.kids[0].jumps + ' – ' + G.kids[1].jumps, lines: [T('Số vòng nhảy qua', 'Turns cleared')] };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#34495e', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#ef476f', icon: icons.retry, def: true, on: () => start('duel') }];
    }
    resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (res.won ? sfx.win : sfx.lose)();
  }, 800);
}
function toMenu() { scene = 'menu'; G = null; S.nav = true; S.focusId = null; }

// ---------- Cập nhật ----------
function update(dt) {
  P.update(dt);
  for (const c of clouds) { c.x += c.v * dt; if (c.x > 1.2) c.x = -0.2; }
  if (scene === 'result') resT += dt;
  if (scene !== 'play' || !G) return;
  const g = geo();
  for (const k of G.kids) {
    k.trip = Math.max(0, k.trip - dt * 1.2);
    if (k.air) {
      const holding = k.held && k.hold < HOLD_T && k.vy < 0; if (holding) k.hold += dt;
      k.vy += GR * (holding ? HOLD_G : 1) * dt; k.y += k.vy * dt;
      if (k.y >= 0) { k.y = 0; k.vy = 0; k.air = false; tone(200, 0.04, 'sine', 0.1); if (k.buf > 0 && !k.out && !(k.trip > 0)) { const h = k.held; k.buf = 0; jump(k.i); k.held = h; } }
      k.buf = Math.max(0, (k.buf || 0) - dt);
      // sao trên cao
      for (const s of G.stars) if (!s.got && Math.abs(kx(k, g) - s.x) < 30 && Math.abs(g.gy - 70 + k.y - s.y) < 26) { s.got = 1; k.score += 50; CAR.add('stars'); sfx.coin(); P.burst(s.x, s.y, ['#ffe066', '#fff'], 12, 160, { g: 0, life: 0.4 }); }
    }
  }
  if (G.intro > 0) { G.intro -= dt; G.phi = Math.PI + (1 - G.intro / 1.6) * 0.0; return; }
  if (G.over) return;
  G.t += dt;
  if (G.stop > 0) { G.stop -= dt; return; }
  // nhịp tiến dần về mục tiêu
  if (G.target != null) G.bpm += (G.target - G.bpm) * Math.min(1, dt * 1.5);
  G.maxBpm = Math.max(G.maxBpm || 0, G.bpm);
  const w = TAU * G.bpm / 60 * (G.kind === 'd' ? 2 : 1);
  const before = G.phi; G.phi += w * dt;
  if (Math.floor(before / TAU) !== Math.floor(G.phi / TAU)) pass();
  // sao xuất hiện ở đoạn 's'
  if (G.kind === 's' && !G.stars.some((s) => !s.got && s.t < 2.4)) G.stars.push({ x: g.cx + (G.kids.length > 1 ? pick([-0.2, 0.2]) * g.span : 0), y: g.gy - 70 - rand(105, 135), t: 0 });
  for (const s of G.stars) s.t += dt; G.stars = G.stars.filter((s) => !s.got && s.t < 3);
  if (G.online && G.kids[0]) NET.state(netSt(G.kids[0]));
  if (G.autoplay) auto();
}
function auto() {
  // bot: nhảy sao cho đỉnh trùng lúc dây chạm đất
  const w = TAU * G.bpm / 60 * (G.kind === 'd' ? 2 : 1), toPass = (TAU - (G.phi % TAU)) / w;
  for (const k of G.kids) { if (k.air) { if (G.kind !== 'd' && k.hold > 0.01) k.held = false; continue; } const need = G.kind === 'd' ? 0.12 : V0 / GR; if (toPass <= need + 0.004 && toPass > 0.03 && k.botTurn !== G.turns) { k.botTurn = G.turns; jump(k.i); if (G.kind !== 'd') release(k.i); } }
}

// ---------- Vẽ ----------
function yard(w, h, g) {
  const sky = ctx.createLinearGradient(0, 0, 0, g.gy); sky.addColorStop(0, '#6ec6ff'); sky.addColorStop(1, '#d6f0ff'); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  for (const c of clouds) { const x = c.x * w, y = c.y * h; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(x, y, 22 * c.s, 0, TAU); ctx.arc(x + 24 * c.s, y + 6, 18 * c.s, 0, TAU); ctx.arc(x - 24 * c.s, y + 6, 16 * c.s, 0, TAU); ctx.fill(); }
  // dãy lớp học
  const by = g.gy - Math.min(220, h * 0.45);
  ctx.fillStyle = '#f6d58e'; ctx.fillRect(0, by, w, g.gy - by);
  ctx.fillStyle = '#c0533c'; ctx.fillRect(0, by - 16, w, 18);
  ctx.fillStyle = '#e8c070'; for (let x = 10; x < w; x += 70) { ctx.fillStyle = '#4a7fb5'; ctx.fillRect(x + 8, by + 22, 42, 46); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 8, by + 22, 42, 8); ctx.fillStyle = '#7a4b2a'; ctx.fillRect(x + 28, by + 22, 2, 46); }
  ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(0, g.gy - 40, w, 40);
  // cây phượng
  for (const tx of [w * 0.08, w * 0.92]) { ctx.fillStyle = '#6d4c41'; ctx.fillRect(tx - 7, g.gy - 150, 14, 150); ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.ellipse(tx, g.gy - 170, 70, 40, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#e53935'; for (let k = 0; k < 14; k++) { const a = k * 2.4; ctx.beginPath(); ctx.arc(tx + Math.cos(a) * 50 * ((k % 3) / 3 + 0.4), g.gy - 170 + Math.sin(a) * 26 * ((k % 4) / 4 + 0.3), 6, 0, TAU); ctx.fill(); } }
  // sân xi măng + phấn
  const gg = ctx.createLinearGradient(0, g.gy, 0, h); gg.addColorStop(0, '#cfc6b8'); gg.addColorStop(1, '#a99f90'); ctx.fillStyle = gg; ctx.fillRect(0, g.gy, w, h - g.gy);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) ctx.strokeRect(w * 0.06 + k * 26, g.gy + 18, 24, 24);
  ctx.beginPath(); ctx.arc(w * 0.86, g.gy + 34, 16, 0, TAU); ctx.stroke();
}
function kid(x, gy, y, c, mood, armA, scale = 1, flip = 1) {
  // cậu bé/cô bé đồng phục: áo trắng, quần xanh, khăn quàng
  ctx.save(); ctx.translate(x, gy + y); ctx.scale(scale * flip, scale);
  const air = y < -4, leg = air ? 0.5 : 0;
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, -y / scale, 16 * (1 + y / 300), 4, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = c[1]; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-5, -30); ctx.lineTo(-7 - leg * 4, -4 + leg * -8); ctx.moveTo(5, -30); ctx.lineTo(7 + leg * 4, -4 + leg * -8); ctx.stroke();
  ctx.fillStyle = '#333'; ctx.beginPath(); ctx.ellipse(-8 - leg * 4, -2 + leg * -8, 6, 3.5, 0, 0, TAU); ctx.ellipse(8 + leg * 4, -2 + leg * -8, 6, 3.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = c[1]; ctx.beginPath(); ctx.roundRect(-11, -38, 22, 12, 4); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-12, -64, 24, 30, 8); ctx.fill();
  // tay
  ctx.strokeStyle = '#ffd3b0'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-10, -58); ctx.lineTo(-10 + Math.cos(armA) * -14, -58 + Math.sin(armA) * 14 + 6); ctx.moveTo(10, -58); ctx.lineTo(10 + Math.cos(armA) * 14, -58 + Math.sin(armA) * 14 + 6); ctx.stroke();
  ctx.fillStyle = c[0]; ctx.beginPath(); ctx.moveTo(-7, -63); ctx.lineTo(7, -63); ctx.lineTo(2, -50); ctx.lineTo(-2, -50); ctx.fill();
  // đầu
  ctx.fillStyle = '#ffd3b0'; ctx.beginPath(); ctx.arc(0, -78, 15, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.arc(0, -82, 15.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); ctx.beginPath(); ctx.ellipse(-12, -78, 4, 8, 0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#222';
  if (mood === 'sad') { ctx.fillRect(-7, -79, 5, 2); ctx.fillRect(3, -79, 5, 2); ctx.strokeStyle = '#a33'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -66, 4, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(-5, -78, 2, 0, TAU); ctx.arc(5, -78, 2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#a33'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -73, 4, 0.2, Math.PI - 0.2); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,120,120,.35)'; ctx.beginPath(); ctx.arc(-9, -73, 3, 0, TAU); ctx.arc(9, -73, 3, 0, TAU); ctx.fill();
  ctx.restore();
}
function rope(g, front) {
  const c = Math.cos(G ? G.phi : S.t * 5), sn = Math.sin(G ? G.phi : S.t * 5);
  if ((sn >= 0) !== front) return;
  const midY = g.hy + g.A * c, lift = 18;
  ctx.strokeStyle = front ? '#ff4d6d' : '#b2334f'; ctx.lineWidth = front ? 4 : 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(g.xl + 16, g.hy - lift * 0.2); ctx.quadraticCurveTo(g.cx, 2 * midY - g.hy, g.xr - 16, g.hy - lift * 0.2); ctx.stroke();
}
function turners(g) {
  const a = G ? G.phi : S.t * 5, armA = Math.PI / 2 + Math.sin(a) * 0.6;
  kid(g.xl - 6, g.gy, 0, ['#e63946', '#1d3557'], 'ok', armA, 1, 1);
  kid(g.xr + 6, g.gy, 0, ['#e63946', '#4a4e69'], 'ok', armA, 1, -1);
  // tay cầm dây
  ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(g.xl + 16, g.hy, 5, 0, TAU); ctx.arc(g.xr - 16, g.hy, 5, 0, TAU); ctx.fill();
}
function heart(x, y, r, on) { ctx.fillStyle = on ? '#ff4a6a' : 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r); ctx.fill(); }
function render() {
  if (scene === 'menu') return menu();
  if (!G) return;
  const g = geo();
  ctx.save(); ctx.translate(S.fx.sx, S.fx.sy);
  yard(S.W, S.H, g);
  rope(g, false);
  turners(g);
  if (G.online) netKid(g);
  for (const k of G.kids) { const sk = SKINS[k.i ? (skin + 2) % SKINS.length : skin]; kid(kx(k, g), g.gy, k.y + (k.trip > 0 ? 6 : 0), sk, k.trip > 0 || k.out ? 'sad' : 'ok', k.air ? -0.4 : 0.9, 1.1); }
  for (const s of G.stars) { ctx.save(); ctx.globalAlpha = s.t > 2.4 ? 1 - (s.t - 2.4) / 0.6 : Math.min(1, s.t * 4); star(ctx, s.x, s.y + Math.sin(S.t * 5) * 4, 15, '#ffe066', '#c98a10'); ctx.restore(); }
  rope(g, true);
  ctx.restore();
  // nhịp: chấm ở dưới
  const w = TAU * G.bpm / 60 * (G.kind === 'd' ? 2 : 1), toPass = (TAU - (G.phi % TAU)) / w;
  const bx = S.W / 2, by = g.gy + 36, rad = 10 + Math.max(0, 1 - toPass * 2.5) * 14;
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by, rad, 0, TAU); ctx.stroke();
  ctx.fillStyle = G.kind === 'd' ? '#ff9bd2' : '#fff'; ctx.beginPath(); ctx.arc(bx, by, 7, 0, TAU); ctx.fill();
  P.draw(ctx);
  // HUD
  S.rr(60, 12, S.W - 72, 44, 14, 'rgba(20,40,70,.55)');
  if (G.online) netHud();
  else if (G.mode === 'duel') { G.kids.forEach((k, i) => { const x0 = i ? S.W - 130 : 76; for (let j = 0; j < 3; j++) heart(x0 + j * 20, 34, 7, j < k.lives); S.text(String(k.jumps), i ? S.W - 150 : 150, 34, { size: 18, color: i ? '#8fd0ff' : '#ffb3c1' }); }); }
  else {
    const k = G.kids[0]; for (let j = 0; j < (k.lives0 || 3); j++) heart(80 + j * 22, 34, 7.5, j < k.lives);
    S.text(fmt(k.score), S.W - 22, 34, { size: 20, align: 'right' });
    if (G.mode === 'camp') { const done = G.segs.slice(0, G.seg).reduce((a, s) => a + s[1], 0) + (G.segs[G.seg] ? G.segs[G.seg][1] - G.segLeft : 0), bw = Math.min(160, S.W * 0.3); S.rr(S.W / 2 - bw / 2 + 10, 29, bw, 10, 5, 'rgba(255,255,255,.25)'); S.rr(S.W / 2 - bw / 2 + 10, 29, Math.max(8, bw * done / G.total), 10, 5, '#ffd166'); }
    else S.text(k.jumps + T(' vòng', ' turns'), S.W / 2 + 10, 34, { size: 15 });
    if (k.combo >= 5) S.text(T('Chuỗi ', 'Streak ') + k.combo, S.W - 22, 72, { size: 13, align: 'right', color: '#fff', stroke: 'rgba(0,0,0,.35)' });
  }
  S.text(Math.round(G.bpm * (G.kind === 'd' ? 2 : 1)) + ' bpm', S.W / 2 + 70, by, { size: 12, color: 'rgba(255,255,255,.8)', align: 'left' });
  if (scene === 'play' && !G.over) S.btn({ id: 'home', x: 12, y: 12, w: 44, h: 44, r: 12, color: '#34495e', icon: icons.home, focus: false, on: G.online ? netLeave : toMenu });
  if (G.intro > 0) { S.text(G.mode === 'camp' ? T('Bài ', 'Routine ') + (G.lv + 1) : G.mode === 'duel' ? T('Cùng nhảy!', 'Jump together!') : T('Nhảy mãi!', 'Endless!'), S.W / 2, S.H * 0.3, { size: 36, color: '#fff', stroke: '#1d3557' }); S.text(G.mode === 'duel' && !G.online ? (Hub.isTouch ? T('Chạm nửa trái / phải', 'Tap left / right half') : 'A  ·  L') : (Hub.isTouch ? T('Chạm để nhảy · giữ để nhảy cao', 'Tap to jump · hold to jump higher') : T('Space để nhảy · giữ để nhảy cao', 'Space to jump · hold to jump higher')), S.W / 2, S.H * 0.3 + 36, { size: 14, color: '#fff', stroke: 'rgba(0,0,0,.5)' }); }
  if (scene === 'result' && res) resultCard(S, res, resT);
}
function menu() {
  const g = geo(), wide = S.W > S.H * 1.15;
  yard(S.W, S.H, g);
  ctx.fillStyle = 'rgba(15,30,60,.35)'; ctx.fillRect(0, 0, S.W, S.H);
  const col = wide ? Math.min(380, S.W * 0.46) : Math.min(400, S.W - 24), lx = wide ? S.W * 0.27 - col / 2 + 10 : S.W / 2 - col / 2, rx = wide ? S.W * 0.73 - col / 2 - 10 : lx;
  const lcx = wide ? S.W * 0.27 : S.W / 2;
  S.text(T('NHẢY DÂY', 'JUMP ROPE'), lcx, wide ? 56 : 48, { size: wide ? 44 : 36, color: '#fff', stroke: '#ef476f', sw: 9 });
  S.text(T('SÂN TRƯỜNG', 'SCHOOLYARD'), lcx, wide ? 96 : 82, { size: wide ? 22 : 18, color: '#ffd166', stroke: '#1d3557', sw: 5 });
  if (wide) { const jy = -Math.max(0, Math.sin(S.t * 5)) * 30; const mg = { gy: S.H - 162, cx: lcx, xl: lcx - 110, xr: lcx + 110, hy: S.H - 210, A: 46 }; rope(mg, false); kid(mg.xl - 10, mg.gy, 0, ['#e63946', '#1d3557'], 'ok', 1.2, 0.8); kid(mg.xr + 10, mg.gy, 0, ['#e63946', '#4a4e69'], 'ok', 1.2, 0.8, -1); kid(lcx, mg.gy, jy, SKINS[skin], 'ok', 0.3, 0.8); rope(mg, true); }
  let y = wide ? 26 : 104;
  const tabs = [['camp', 'Bài tập', 'Routines'], ['endless', 'Vô tận', 'Endless'], ['duel', '2 người', '2 players']], tw = (col - 12) / 3;
  tabs.forEach(([id, vi, en], k) => S.btn({ id: 't-' + id, x: rx + k * (tw + 6), y, w: tw, h: 40, r: 12, label: T(vi, en), size: 14, color: tab === id ? '#ef476f' : '#34495e', on: () => { tab = id; Hub.set('tab', id); } }));
  y += 54; const bottom = S.H - 16;
  if (tab === 'camp') {
    const sg = SONGS[sel];
    S.text(T('Bài ', 'Routine ') + (sel + 1) + ' / ' + SONGS.length + '  ·  ★ ' + L.total() + '/' + SONGS.length * 3, rx + col / 2, y + 6, { size: 14, color: '#fff', stroke: 'rgba(0,0,0,.35)' }); y += 20;
    const avail = bottom - y - 66 - 64 - (wide ? 0 : 150);
    y += levelGrid(S, L, rx, y, col, Math.max(80, avail), sel, (i) => { sel = i; Hub.set('sel', i); }, { cols: 6, rows: 5, boss: (i) => i % 5 === 4, color: '#3a86ff', bossColor: '#ef476f' }) + 6;
    S.panel(rx, y, col, 54, { r: 14, fill: 'rgba(20,30,60,.8)', blur: 8, oy: 2 });
    const tot = sg.reduce((a, s) => a + s[1], 0), dbl = sg.filter((s) => s[2] === 'd').reduce((a, s) => a + s[1], 0);
    S.text(tot + T(' vòng · ', ' turns · ') + Math.round(Math.min(...sg.filter((s) => s[2] !== 'd').map((s) => s[0]))) + '–' + Math.round(Math.max(...sg.map((s) => s[0]))) + ' bpm' + (dbl ? T(' · quay đôi ', ' · doubles ') + dbl : ''), rx + col / 2, y + 27, { size: 13, color: '#fff', maxW: col - 20 });
    y += 64;
    if (!wide) CAR.draw(S, rx, y, col, { acc: '#ef476f' });
    DF.btn(S, rx + col * 0.28 + 6, bottom - 54, col * 0.26, 52);
    S.btn({ id: 'skin', x: rx, y: bottom - 54, w: col * 0.28, h: 52, r: 16, label: T('Đồng phục', 'Outfit'), sub: T(SKINS[skin][3], SKINS[skin][4]), color: '#34495e', size: 13, on: cycleSkin });
    S.btn({ id: 'go', x: rx + col * 0.54 + 12, y: bottom - 54, w: col * 0.46 - 12, h: 52, r: 16, label: T('Nhảy thôi!', 'Let\'s jump!'), sub: T('Bài ', 'Routine ') + (sel + 1), color: '#ef476f', def: true, icon: icons.play, on: () => start('camp', sel) });
  } else if (tab === 'endless') {
    S.panel(rx, y, col, 120, { fill: 'rgba(20,30,60,.8)' });
    S.text(T('Dây quay nhanh dần, thỉnh thoảng quay đôi.', 'The rope speeds up, with surprise doubles.'), rx + col / 2, y + 24, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('3 lần vấp là hết lượt.', 'Three trips and the run ends.'), rx + col / 2, y + 44, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('Kỷ lục: ', 'Best: ') + (Hub.best('endless') || 0) + T(' vòng', ' turns'), rx + col / 2, y + 84, { size: 19, color: '#ffd166' });
    if (!wide) CAR.draw(S, rx, y + 134, col, { acc: '#ef476f' });
    DF.btn(S, rx, bottom - 54, col * 0.36, 52);
    S.btn({ id: 'go', x: rx + col * 0.36 + 10, y: bottom - 54, w: col * 0.64 - 10, h: 52, r: 16, label: T('Bắt đầu', 'Start'), color: '#ef476f', def: true, icon: icons.play, on: () => start('endless') });
  } else {
    S.panel(rx, y, col, 150, { fill: 'rgba(20,30,60,.8)' });
    const ls = Hub.isTouch ? [T('Hai bạn cùng nhảy một sợi dây!', 'Two jumpers, one rope!'), T('Bạn 1 chạm nửa trái,', 'Player 1 taps the left half,'), T('bạn 2 chạm nửa phải.', 'player 2 the right half.'), T('Ai vấp 3 lần trước thì thua!', 'Three trips and you\'re out!')]
      : [T('Hai bạn cùng nhảy một sợi dây!', 'Two jumpers, one rope!'), T('Bạn 1: phím A (giữ để nhảy cao)', 'Player 1: A (hold to jump high)'), T('Bạn 2: phím L hoặc ↑', 'Player 2: L or ↑'), T('Ai vấp 3 lần trước thì thua!', 'Three trips and you\'re out!')];
    ls.forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k === 3 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    if (NET.supported) { const hw = (col - 10) / 2; S.btn({ id: 'go', x: rx, y: bottom - 54, w: hw, h: 52, r: 16, label: T('Thi nhảy!', 'Jump-off!'), sub: T('cùng máy', 'same device'), color: '#ef476f', def: true, icon: icons.play, on: () => start('duel') }); S.btn({ id: 'online', x: rx + hw + 10, y: bottom - 54, w: hw, h: 52, r: 16, label: '🌐 Online', sub: T('mỗi người một máy', 'one device each'), color: '#3a86ff', on: netOpen }); }
    else S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Thi nhảy!', 'Jump-off!'), color: '#ef476f', def: true, icon: icons.play, on: () => start('duel') });
  }
  if (wide) CAR.draw(S, lx, S.H - 152, col, { acc: '#ef476f' });
}
function cycleSkin() { const own = SKINS.map((k, i) => i).filter((i) => CAR.has(SKINS[i][2])); skin = own[(own.indexOf(skin) + 1) % own.length]; Hub.set('skin', skin); if (own.length < 2) Hub.toast(T('Lên cấp 3 để mở đồng phục mới', 'Reach level 3 for a new outfit')); }

// ---------- Điều khiển ----------
const ptr = new Map();
S.handlers.down = (x, y, id) => { if (scene !== 'play' || !G) return; const i = G.kids.length > 1 && x > S.W / 2 ? 1 : 0; ptr.set(id, i); jump(i); };
S.handlers.up = (x, y, id) => { if (!G) return; const i = ptr.get(id); ptr.delete(id); if (i != null) release(i); };
const K1 = ['Space', 'KeyA', 'KeyW', 'KeyF', 'Enter', 'ArrowUp'], K2 = ['KeyL', 'ArrowUp', 'KeyJ', 'Enter'];
function keyTo(c) { if (!G) return null; if (G.kids.length > 1) return ['KeyA', 'KeyW', 'KeyF', 'Space'].includes(c) ? 0 : K2.includes(c) ? 1 : null; return K1.includes(c) ? 0 : null; }
S.handlers.key = (c) => { if (scene !== 'play') return; const i = keyTo(c); if (i != null) jump(i); };
S.handlers.keyup = (c) => { const i = keyTo(c); if (i != null) release(i); };
S.handlers.pad = (a) => { if (scene !== 'play' || !G) return; if (a === 'a' || a === 'up') { jump(0); setTimeout(() => release(0), 90); } };
Hub.on('restart', () => { if (G && G.online) { if (scene === 'result') netAgain(); else Hub.toast(T('Đang đấu online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } return G ? start(G.mode, G.lv) : start(tab, sel); });
// ---------- [w25] Online ----------
function netSt(k) { return { y: Math.round(k.y), t: k.trip > 0 ? 1 : 0, o: k.out ? 1 : 0, l: k.lives, j: k.jumps, c: k.combo }; }
function netOpen() { if (NET.active) NET.ready(); else NET.open(); }
function netAgain() { if (NET.active) { res = null; scene = 'menu'; G = null; S.nav = true; NET.ready(); } else { toMenu(); netOpen(); } }
function netLeave() { NET.leave(true); toMenu(); }
function netResult(r) {
  if (!G || !G.online) return;
  G.over = true; const k = G.kids[0], foe = r.theirs || NET.peer.last || { j: 0 };
  Hub.unlock('duel');
  res = { won: r.win, title: r.forfeit ? T('Đối thủ bỏ cuộc – bạn thắng!', 'Rival left – you win!') : r.win ? T('Bạn thắng!', 'You win!') : r.tie ? T('Hoà!', 'Draw!') : T('Bạn thua!', 'You lose!'), sub: '🌐 ' + T('Bạn', 'You') + ' – ' + NET.foeName, score: k.jumps + ' – ' + (foe.j || 0), lines: [T('Số vòng nhảy qua', 'Turns cleared') + ' · ' + T('Tỉ số ', 'Tally ') + r.wins[0] + ' – ' + r.wins[1]] };
  res.buttons = NET.active ? [{ id: 'r-menu', label: T('Rời phòng', 'Leave'), color: '#34495e', icon: icons.home, on: netLeave }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#ef476f', icon: icons.retry, def: true, on: netAgain }]
    : [{ id: 'r-menu', label: 'Menu', color: '#34495e', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Phòng mới', 'New room'), color: '#3a86ff', icon: icons.retry, def: true, on: netAgain }];
  resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (r.win ? sfx.win : sfx.lose)();
}
function netKid(g) {
  const s = NET.sample(60); if (!s) return;
  const sk = SKINS[(skin + 2) % SKINS.length], x = g.cx + 0.2 * g.span;
  ctx.globalAlpha = s.o ? 0.45 : 1; kid(x, g.gy, Math.min(0, s.y) + (s.t ? 6 : 0), sk, s.t || s.o ? 'sad' : 'ok', s.y < -4 ? -0.4 : 0.9, 1.1); ctx.globalAlpha = 1;
  S.text(NET.foeName.slice(0, 12), x, g.gy + 20, { size: 12, color: '#fff', stroke: 'rgba(0,0,0,.45)' });
  S.text(T('Bạn', 'You'), g.cx - 0.2 * g.span, g.gy + 20, { size: 12, color: '#ffe066', stroke: 'rgba(0,0,0,.45)' });
}
function netHud() {
  const k = G.kids[0], s = NET.peer.last || { l: 3, j: 0 };
  for (let j = 0; j < 3; j++) heart(76 + j * 20, 34, 7, j < k.lives); S.text(String(k.jumps), 150, 34, { size: 18, color: '#ffb3c1' });
  for (let j = 0; j < 3; j++) heart(S.W - 130 + j * 20, 34, 7, j < s.l); S.text(String(s.j || 0), S.W - 150, 34, { size: 18, color: '#8fd0ff' });
  if (k.out && !res) S.text(T('Bạn bị loại – chờ kết quả…', 'You are out – waiting…'), S.W / 2, S.H * 0.3, { size: 20, color: '#fff', stroke: '#1d3557' });
}
Hub.onBack(() => { if (scene === 'result') { toMenu(); return true; } });
run(S, update, render);
window.__t = { get scene() { return scene; }, get G() { return G; }, get res() { return res; }, net: NET, start, jump, release, toMenu, L, SONGS };
if (window.__t) window.__t.DF = DF;
