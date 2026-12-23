// Kiếm Sĩ Đỡ Tên – đứng giữa sân, chém về hướng mũi tên đúng lúc nó chạm vòng kiếm. Đỡ Hoàn hảo sẽ bật tên ngược về hạ cung thủ.
import { Hub, T, stage, run, particles, sfx, tone, noise, shake, hitstop, flash, slowmo, ease, clamp, lerp, rand, pick, TAU, fmt, star, career, levels, levelGrid, resultCard, icons, shade, difficulty } from './ak.js';

const S = stage({ base: 420 }), ctx = S.ctx, P = particles(700);
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // lên, phải, xuống, trái
const STAGES = 30;
const TYPES = {
  arrow: { vi: 'Tên', en: 'Arrow', from: 0 },
  double: { vi: 'Tên đôi', en: 'Double', from: 3 },
  dart: { vi: 'Phi tiêu nhanh', en: 'Fast dart', from: 5 },
  feint: { vi: 'Tên lừa (dừng rồi lao)', en: 'Feint (stops, then dashes)', from: 8 },
  heavy: { vi: 'Giáo nặng (đỡ Tốt bị choáng)', en: 'Heavy spear (Good parry stuns)', from: 11 },
  fire: { vi: 'Tên lửa (bật lại gây 2 sát thương)', en: 'Fire arrow (reflect for 2 damage)', from: 14 }
};
const BLADES = [['#e9eef7', '#9fb4d6', 1, 'Thép', 'Steel'], ['#9ff5d0', '#2fb37a', 3, 'Ngọc bích', 'Jade'], ['#ffd27a', '#d98a1a', 5, 'Hoàng kim', 'Gold'], ['#ff9aa8', '#d62848', 8, 'Huyết nguyệt', 'Blood moon'], ['#c9b5ff', '#6a3cff', 12, 'Tử điện', 'Violet storm']];
const L = levels(STAGES, 'stages');
const CAR = career({
  missions: [
    { id: 'p', stat: 'perfect', n: [10, 20, 35, 60], vi: 'Đỡ Hoàn hảo {n} lần', en: '{n} perfect parries' },
    { id: 'k', stat: 'kills', n: [3, 6, 10, 16], vi: 'Hạ {n} cung thủ', en: 'Defeat {n} archers' },
    { id: 'c', stat: 'combo', n: [10, 20, 30, 50], vi: 'Chuỗi {n} lần đỡ không trúng đòn', en: 'Parry streak of {n}' },
    { id: 'f', stat: 'focus', n: [1, 2, 3, 5], vi: 'Dùng Tâm Kiếm {n} lần', en: 'Use Focus {n} times' },
    { id: 's', stat: 'score', n: [1000, 2000, 4000, 7000], vi: 'Đạt {n} điểm trong một lượt', en: 'Score {n} in one run' }
  ],
  unlocks: BLADES.slice(1).map((b) => ({ lv: b[2], vi: 'Lưỡi kiếm ' + b[3], en: b[4] + ' blade' }))
});
let blade = Hub.get('blade', 0); if (!BLADES[blade] || !CAR.has(BLADES[blade][2])) blade = 0;
let scene = 'menu', tab = Hub.get('tab', 'camp'), sel = Math.min(Hub.get('sel', 0), L.reach()), G = null, res = null, resT = 0;
const leaves = []; for (let i = 0; i < 18; i++) leaves.push({ x: Math.random(), y: Math.random(), r: Math.random() * TAU, s: rand(0.6, 1.2), v: rand(0.02, 0.05) });

const DF = difficulty();
function plan(s) {
  const boss = s % 5 === 4, nA = boss ? 1 : Math.min(4, 1 + Math.floor((s + 1) / 3));
  const types = Object.keys(TYPES).filter((k) => TYPES[k].from <= s);
  return { boss, nA, hp: boss ? 8 + Math.floor(s / 5) * 3 : 2 + Math.floor(s / 6), tf: Math.max(0.78, 1.45 - s * 0.022), draw: Math.max(0.3, 0.62 - s * 0.01), types, rate: 1 + s * 0.04 };
}
function geo() {
  const cx = S.W / 2, cy = S.H / 2 + (S.H > S.W ? 20 : 14), R = Math.min(S.W, S.H) * 0.16;
  const dh = Math.min(S.W / 2 - 40, 360), dv = Math.min(S.H / 2 - (S.H > S.W ? 110 : 84), 360);
  return { cx, cy, R, dist: [dv, dh, Math.min(dv, S.H - cy - 40), dh] };
}
function start(mode, s = 0) {
  CAR.begin(); P.clear();
  const D = DF.d, pl = Object.assign({}, mode === 'camp' ? plan(s) : { boss: false, nA: 2, hp: 2, tf: 1.4, draw: 0.6, types: ['arrow'], rate: 1 });
  // độ khó (w21): tên bay nhanh hơn, cung thủ giương nhanh & bắn dày hơn, vòng đỡ hẹp hơn, ít máu hơn
  pl.tf /= D.spd; pl.draw /= D.spd; pl.rate *= D.n; if (DF.i >= 2 && mode === 'camp' && !pl.boss) pl.hp += 1;
  G = { mode, s, pl, t: 0, intro: 1.3, over: false, hp: 5 + D.life * 2, maxHp: 5 + D.life * 2, D, di: DF.i, arrows: [], archers: [], swing: { dir: 0, t: 0, ok: 0 }, stun: 0, focus: 0, slow: 0, combo: 0, best: 0, score: 0, perfect: 0, good: 0, kills: 0, hurt: 0, lvl: 0 };
  const dirs = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
  if (pl.boss) G.archers.push(newArcher(dirs[0], pl.hp, true));
  else for (let i = 0; i < pl.nA; i++) G.archers.push(newArcher(dirs[i], pl.hp, false));
  scene = 'play'; res = null; S.nav = false; Hub.started(); sfx.whoosh(0.5);
}
function newArcher(dir, hp, boss) { return { dir, hp, max: hp, boss, cd: rand(0.4, 1.4), draw: 0, hitT: 0, dead: 0, enter: 1, tp: 0 }; }
function arrivals() { const g = geo(); return G.arrows.filter((a) => !a.back && !a.gone).map((a) => a.eta != null ? a.eta : (a.d - g.R) / a.v); }
function fire(ar) {
  const g = geo(), D = g.dist[ar.dir], pl = G.pl;
  const type = ar.boss ? pick(pl.types.concat(['double', 'dart'])) : pick(pl.types);
  const tf = pl.tf * (type === 'dart' ? 0.62 : type === 'heavy' ? 1.15 : 1) * (G.mode === 'endless' ? Math.max(0.55 / G.D.spd, 1 - G.lvl * 0.03 * G.D.ramp) : 1);
  const mk = (delay) => ({ dir: ar.dir, d: D - 18, v: (D - 18 - g.R) / tf, type, delay, t: 0, feintT: type === 'feint' ? 0.55 : 0, back: false, gone: 0, src: ar });
  G.arrows.push(mk(0)); if (type === 'double') G.arrows.push(mk(0.24));
  sfx.whoosh(type === 'dart' ? 1.6 : 1); tone(type === 'heavy' ? 160 : 420, 0.08, 'triangle', 0.08, type === 'heavy' ? 90 : 300);
}
// thời gian tới vòng kiếm (bỏ qua mũi tên bật ngược)
function eta(a) { const g = geo(); if (a.delay > 0) return a.delay + (a.d - g.R) / a.v; let e = (a.d - g.R) / a.v; if (a.type === 'feint' && a.feintT > 0) { const half = (geo().dist[a.dir] - g.R) * 0.45; if (a.d - g.R > half) e += a.feintT; } return e; }
function parry(dir) {
  if (scene !== 'play' || !G || G.over || G.intro > 0) return;
  if (G.stun > 0) { tone(150, 0.05, 'square', 0.06); return; }
  const g = geo();
  G.swing = { dir, t: 1, ok: 0 };
  let best = null, be = 9;
  for (const a of G.arrows) { if (a.dir !== dir || a.back || a.gone || a.delay > 0) continue; const e = eta(a); if (Math.abs(e) < Math.abs(be)) { be = e; best = a; } }
  const win = 0.13 * G.D.win * (G.slow > 0 ? 1.6 : 1), pw = 0.05 * Math.sqrt(G.D.win) * (G.slow > 0 ? 1.6 : 1);
  if (!best || Math.abs(be) > win) { G.stun = 0.24; sfx.whoosh(1.4); G.combo = Math.max(0, G.combo); return; }
  const [dx, dy] = DIRS[dir], px = g.cx + dx * g.R, py = g.cy + dy * g.R, perfect = Math.abs(be) <= pw;
  G.swing.ok = perfect ? 2 : 1; G.combo++; G.best = Math.max(G.best, G.combo); CAR.max('combo', G.combo);
  if (perfect) {
    best.back = true; best.v = Math.max(best.v * 2.4, 600); best.d = g.R; G.perfect++; CAR.add('perfect'); G.focus = Math.min(1, G.focus + 0.2);
    G.score += 30 + G.combo * 2; sfx.clang(1.25); hitstop(S, 0.06); shake(S, 0.25); Hub.vibrate(15);
    P.burst(px, py, ['#fff', '#fff3b0', BLADES[blade][0]], 18, 300, { g: 0, life: 0.35, shape: 'line', r: 2 }); P.ring(px, py, '#fff', 46, 0.3, 5);
    P.text(px, py - 30, T('Hoàn hảo!', 'Perfect!'), '#ffe68a', 18);
  } else {
    best.gone = 1; best.gx = rand(-1, 1); G.good++; G.score += 10; sfx.clang(0.9); shake(S, 0.15); Hub.vibrate(8);
    P.burst(px, py, ['#fff', '#cfd8e8'], 8, 180, { g: 0, life: 0.3, shape: 'line', r: 1.6 });
    P.text(px, py - 30, T('Đỡ', 'Block'), '#cfe8ff', 15);
    if (best.type === 'heavy') { G.stun = 0.55; P.text(g.cx, g.cy - g.R - 40, T('Choáng!', 'Stunned!'), '#ffb38a', 16); sfx.thud(); }
  }
  if (G.mode !== 'camp') CAR.max('score', G.score);
}
function useFocus() {
  if (scene !== 'play' || !G || G.over || G.focus < 1 || G.slow > 0) return;
  G.focus = 0; G.slow = 3.2; CAR.add('focus'); sfx.win(); flash(S, '#bfe3ff', 0.4);
  P.text(S.W / 2, S.H * 0.25, T('TÂM KIẾM!', 'FOCUS!'), '#bfe3ff', 30);
}
function hurt(a) {
  const g = geo(); G.hp -= a.type === 'heavy' ? 2 : 1; G.combo = 0; G.hurt = 0.5; a.gone = 2;
  sfx.hit(0.7); sfx.thud(0.8); shake(S, 0.5); flash(S, '#ff3a3a', 0.35); Hub.vibrate([30, 30, 30]);
  P.burst(g.cx, g.cy, ['#ff5a5a', '#ffb3b3'], 14, 200, { g: 300, life: 0.5 });
  if (G.hp <= 0) end(false);
}
function hitArcher(a) {
  const ar = a.src, g = geo(); if (!ar || ar.dead) return;
  const dmg = a.type === 'fire' ? 2 : 1; ar.hp -= dmg; ar.hitT = 0.3;
  const [dx, dy] = DIRS[ar.dir], D = g.dist[ar.dir], x = g.cx + dx * D, y = g.cy + dy * D;
  P.burst(x, y, a.type === 'fire' ? ['#ff7a1a', '#ffd45c', '#fff'] : ['#fff', '#ffd45c'], a.type === 'fire' ? 26 : 14, 240, { g: 200, life: 0.5 });
  sfx.hit(1); G.score += 25 * dmg;
  if (ar.hp <= 0) {
    ar.dead = 1; G.kills++; CAR.add('kills'); G.score += ar.boss ? 600 : 150; sfx.boom(); shake(S, 0.4); slowmo(S, 0.35, 0.35);
    P.text(x, y - 30, ar.boss ? T('Hạ trùm!', 'Boss down!') : T('Hạ gục!', 'Down!'), '#ffd45c', 20);
    if (G.mode === 'camp' && G.archers.every((r) => r.dead)) { const g0 = G; setTimeout(() => { if (G === g0) end(true); }, 600); }
    if (G.mode === 'endless') { G.lvl++; setTimeout(() => { if (!G || G.over) return; const free = [0, 1, 2, 3].filter((d) => !G.archers.some((r) => !r.dead && r.dir === d)); const n = G.lvl % 6 === 5 ? 1 : 1 + (G.lvl % 3 === 2 && free.length > 1 ? 1 : 0); for (let i = 0; i < n && free.length; i++) G.archers.push(newArcher(free.splice(Math.floor(Math.random() * free.length), 1)[0], 2 + Math.floor(G.lvl / 3), G.lvl % 6 === 5)); G.pl.types = Object.keys(TYPES).filter((k) => TYPES[k].from <= G.lvl * 1.6); G.pl.tf = Math.max(0.7, 1.4 - G.lvl * 0.03); G.pl.draw = Math.max(0.28, 0.6 - G.lvl * 0.012); }, 900); }
  }
}
function end(won) {
  if (G.over) return; G.over = true;
  const g0 = G;
  setTimeout(() => {
    if (G !== g0) return;
    G.score = Math.round(G.score * G.D.sc); const lost = G.maxHp - Math.max(0, G.hp), cl = CAR.end(G.score / 25 * G.D.xp);
    if (G.mode === 'camp') {
      const stars = won ? (lost === 0 ? 3 : lost <= 2 ? 2 : 1) : 0;
      if (won) { L.set(G.s, stars, G.score, G.di); Hub.unlock('first'); if (G.pl.boss) Hub.unlock('boss'); if (stars === 3 && G.s >= 9) Hub.unlock('untouched'); if (L.get(STAGES - 1) > 0) Hub.unlock('all'); Hub.saveScore(L.total(), { mode: 'camp' }); }
      if (G.best >= 50) Hub.unlock('combo50');
      res = { won, stars, title: won ? T('Thắng trận!', 'Victory!') : T('Gục ngã…', 'Defeated…'), sub: T('Ải ', 'Stage ') + (G.s + 1) + (G.pl.boss ? ' · ' + T('Trùm', 'Boss') : ''), score: fmt(G.score), lines: [DF.line(G.di), T('Hoàn hảo: ', 'Perfect: ') + G.perfect + ' · ' + T('Đỡ: ', 'Blocks: ') + G.good + ' · ' + T('Chuỗi: ', 'Streak: ') + G.best].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2d3a3a', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Lại', 'Retry'), color: '#3d5a80', icon: icons.retry, def: !won || G.s >= STAGES - 1, on: () => start('camp', G.s) }];
      if (won && G.s < STAGES - 1) res.buttons.push({ id: 'r-next', label: T('Ải tiếp', 'Next'), color: '#c0392b', icon: icons.next, def: true, on: () => { sel = G.s + 1; Hub.set('sel', sel); start('camp', sel); } });
    } else {
      const prev = Hub.best('endless') || 0, rec = G.score > prev; Hub.saveScore(G.score, { mode: 'endless' }); if (G.kills >= 20) Hub.unlock('endless20'); if (G.best >= 50) Hub.unlock('combo50');
      res = { won: rec, title: rec ? T('Kỷ lục mới!', 'New record!') : T('Gục ngã…', 'Defeated…'), sub: T('Kỷ lục: ', 'Best: ') + fmt(Math.max(prev, G.score)), score: fmt(G.score), lines: [T('Cung thủ bị hạ: ', 'Archers down: ') + G.kills + ' · ' + T('Chuỗi: ', 'Streak: ') + G.best].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2d3a3a', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Chơi lại', 'Play again'), color: '#c0392b', icon: icons.retry, def: true, on: () => start('endless') }];
    }
    resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (res.won ? sfx.win : sfx.lose)();
  }, won ? 300 : 900);
}
function toMenu() { scene = 'menu'; G = null; S.nav = true; S.focusId = null; }

// ---------- Cập nhật ----------
function update(dt) {
  P.update(dt);
  for (const l of leaves) { l.y += l.v * dt; l.x += Math.sin(l.r) * 0.01 * dt; l.r += dt; if (l.y > 1.05) { l.y = -0.05; l.x = Math.random(); } }
  if (scene === 'result') resT += dt;
  if (scene !== 'play' || !G) return;
  G.swing.t = Math.max(0, G.swing.t - dt * 6); G.stun = Math.max(0, G.stun - dt); G.hurt = Math.max(0, G.hurt - dt);
  if (G.intro > 0) { G.intro -= dt; return; }
  if (G.over) return;
  G.t += dt;
  const sdt = dt * (G.slow > 0 ? 0.4 : 1); if (G.slow > 0) G.slow -= dt;
  const g = geo();
  for (const ar of G.archers) {
    ar.enter = Math.max(0, ar.enter - dt * 2); ar.hitT = Math.max(0, ar.hitT - dt);
    if (ar.dead) { ar.dead += dt; continue; }
    if (ar.boss) { ar.tp -= sdt; if (ar.tp <= 0 && ar.draw === 0) { ar.tp = rand(2.5, 4.5); const nd = (ar.dir + 1 + Math.floor(Math.random() * 3)) % 4; if (!G.arrows.some((a) => !a.back && a.src === ar)) { ar.dir = nd; ar.enter = 1; noise(0.2, 0.2, { f: 2500 }); } } }
    if (ar.draw > 0) { ar.draw += sdt / G.pl.draw; if (ar.draw >= 1) { ar.draw = 0; fire(ar); ar.cd = rand(1.3, 2.6) / G.pl.rate * (ar.boss ? 0.55 : 1) * Math.max(0.6, 1 - G.archers.filter((r) => !r.dead).length * 0.05); } continue; }
    ar.cd -= sdt;
    if (ar.cd <= 0) {
      // công bằng: không để hai mũi tên tới vòng kiếm sát nhau
      const myEta = G.pl.draw + G.pl.tf * 0.62; const busy = arrivals().some((e) => Math.abs(e - myEta) < 0.26 || Math.abs(e - (G.pl.draw + G.pl.tf)) < 0.26);
      if (busy) ar.cd = 0.15; else ar.draw = 0.001;
    }
  }
  for (const a of G.arrows) {
    if (a.delay > 0) { a.delay -= sdt; continue; }
    a.t += sdt;
    if (a.gone) { a.gone += dt; continue; }
    if (a.back) { a.d += a.v * dt; if (a.d >= g.dist[a.dir] - 12) { a.gone = 3; hitArcher(a); } continue; }
    let v = a.v;
    if (a.type === 'feint') { const half = (g.dist[a.dir] - g.R) * 0.45; if (a.d - g.R <= half && a.feintT > 0) { a.feintT -= sdt; v = 0; if (a.feintT <= 0) { a.v *= 1.25; tone(900, 0.06, 'square', 0.06); } } }
    a.d -= v * sdt;
    if (a.type === 'fire' && Math.random() < 0.5) { const [dx, dy] = DIRS[a.dir]; P.add({ x: g.cx + dx * a.d, y: g.cy + dy * a.d, vx: rand(-15, 15), vy: rand(-30, 0), life: 0.3, r: rand(1.5, 3), c: pick(['#ffd45c', '#ff7a1a']) }); }
    if (a.d <= g.R * 0.35) hurt(a);
    if (G.over) return;
  }
  G.arrows = G.arrows.filter((a) => !(a.gone && a.gone > 0.6) && !(a.gone >= 2));
  if (G.autoplay) window.__t.auto();
}

// ---------- Vẽ ----------
function courtyard(w, h, g) {
  ctx.fillStyle = '#26322b'; ctx.fillRect(0, 0, w, h);
  // gạch đá
  const ts = 44;
  for (let y = 0, r = 0; y < h + ts; y += ts, r++) for (let x = (r % 2) * -ts / 2; x < w + ts; x += ts) { const n = Math.sin(x * 12.9 + y * 78.2) * 43758.5; const v = n - Math.floor(n); ctx.fillStyle = 'hsl(' + (140 + v * 20) + ',' + (8 + v * 6) + '%,' + (22 + v * 6) + '%)'; ctx.beginPath(); ctx.roundRect(x + 2, y + 2, ts - 4, ts - 4, 5); ctx.fill(); if (v > 0.8) { ctx.fillStyle = 'rgba(90,140,80,.35)'; ctx.beginPath(); ctx.arc(x + ts * 0.3, y + ts * 0.7, 6, 0, TAU); ctx.fill(); } }
  // bệ tròn
  const rg = ctx.createRadialGradient(g.cx, g.cy, g.R * 0.3, g.cx, g.cy, g.R * 2.1); rg.addColorStop(0, '#8d8472'); rg.addColorStop(1, '#5d574a');
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(g.cx, g.cy + 6, g.R * 2.1, 0, TAU); ctx.fill();
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R * 2.1, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 2; for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R * 2.1 * k / 3.3, 0, TAU); ctx.stroke(); }
  for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + TAU / 16; ctx.beginPath(); ctx.moveTo(g.cx + Math.cos(a) * g.R * 0.7, g.cy + Math.sin(a) * g.R * 0.7); ctx.lineTo(g.cx + Math.cos(a) * g.R * 2.05, g.cy + Math.sin(a) * g.R * 2.05); ctx.stroke(); }
  // tre ở góc
  for (const [bx, by, s] of [[0, 0, 1], [w, 0, -1], [0, h, 1], [w, h, -1]]) for (let k = 0; k < 4; k++) { const x = bx + s * (10 + k * 16), y0 = by === 0 ? -10 : h - 110; ctx.fillStyle = k % 2 ? '#3f7d3a' : '#5a9e48'; ctx.fillRect(x - 5, y0, 10, 120); ctx.fillStyle = 'rgba(0,0,0,.2)'; for (let j = 0; j < 4; j++) ctx.fillRect(x - 5, y0 + 15 + j * 28, 10, 2); }
  for (const l of leaves) { ctx.save(); ctx.translate(l.x * w, l.y * h); ctx.rotate(l.r); ctx.fillStyle = 'rgba(255,170,190,.75)'; ctx.beginPath(); ctx.ellipse(0, 0, 5 * l.s, 2.6 * l.s, 0, 0, TAU); ctx.fill(); ctx.restore(); }
}
function lanes(g) {
  for (let d = 0; d < 4; d++) {
    const has = G.archers.some((a) => !a.dead && a.dir === d), [dx, dy] = DIRS[d], D = g.dist[d];
    if (!has) continue;
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(g.cx + dx * g.R, g.cy + dy * g.R); ctx.lineTo(g.cx + dx * (D - 20), g.cy + dy * (D - 20)); ctx.stroke();
  }
  // vòng kiếm + vùng sắp đỡ
  const near = [0, 0, 0, 0];
  for (const a of G.arrows) if (!a.back && !a.gone && a.delay <= 0) { const e = eta(a); if (e < 0.35 && e > -0.1) near[a.dir] = Math.max(near[a.dir], 1 - Math.max(0, e) / 0.35); }
  ctx.lineCap = 'butt';
  for (let d = 0; d < 4; d++) { const a0 = Math.atan2(DIRS[d][1], DIRS[d][0]); ctx.strokeStyle = near[d] ? 'rgba(255,230,140,' + (0.3 + near[d] * 0.7) + ')' : 'rgba(255,255,255,.22)'; ctx.lineWidth = near[d] ? 5 : 3; ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R, a0 - 0.55, a0 + 0.55); ctx.stroke(); }
}
function archer(ar, g) {
  const [dx, dy] = DIRS[ar.dir], D = g.dist[ar.dir], k = ease.out(1 - ar.enter), x = g.cx + dx * (D + (1 - k) * 60), y = g.cy + dy * (D + (1 - k) * 60);
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(-dy, -dx));
  if (ar.dead) { ctx.globalAlpha = Math.max(0, 1 - ar.dead * 1.5); ctx.rotate(ar.dead * 4); }
  if (ar.hitT > 0) ctx.translate(-ar.hitT * 20, 0);
  const sc = ar.boss ? 1.35 : 1; ctx.scale(sc, sc);
  // thân (nhìn từ trên)
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(3, 3, 17, 19, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = ar.boss ? '#1b1b26' : '#6b3b2a'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 18, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = ar.boss ? '#2d2d3d' : '#8a5236'; ctx.beginPath(); ctx.arc(-2, 0, 10, 0, TAU); ctx.fill();
  if (ar.boss) { ctx.fillStyle = '#d62848'; ctx.fillRect(-10, -3, 8, 6); ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-26, -6 + Math.sin(S.t * 10) * 4); ctx.lineTo(-24, 4); ctx.fill(); }
  // cung
  const pull = ar.draw > 0 ? ease.out(ar.draw) * 10 : 0;
  ctx.strokeStyle = ar.boss ? '#aaa' : '#c9a066'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(8, 0, 16, -1.1, 1.1); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(8 + 16 * Math.cos(-1.1), 16 * Math.sin(-1.1)); ctx.lineTo(8 - pull, 0); ctx.lineTo(8 + 16 * Math.cos(1.1), 16 * Math.sin(1.1)); ctx.stroke();
  if (ar.draw > 0) { ctx.fillStyle = '#ddd'; ctx.fillRect(8 - pull, -1, 26, 2); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(S.t * 30); ctx.beginPath(); ctx.arc(34 - pull, 0, 4, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
  // thanh máu
  if (!ar.dead) { const w = ar.boss ? 56 : 36, bx = x - w / 2, by = y + (dy > 0 ? -40 : 30) * (ar.boss ? 1.2 : 1); S.rr(bx, by, w, 6, 3, 'rgba(0,0,0,.5)'); S.rr(bx, by, Math.max(3, w * ar.hp / ar.max), 6, 3, ar.boss ? '#d62848' : '#ffb34a'); }
}
function arrow(a, g) {
  if (a.delay > 0) return;
  const [dx, dy] = DIRS[a.dir]; let x = g.cx + dx * a.d, y = g.cy + dy * a.d, ang = Math.atan2(-dy, -dx);
  if (a.back) ang += Math.PI;
  ctx.save();
  if (a.gone) { ctx.globalAlpha = Math.max(0, 1 - a.gone * 1.8); x += a.gx * a.gone * 160 * (dy ? 1 : 0); y += a.gx * a.gone * 160 * (dx ? 1 : 0); ctx.translate(x, y); ctx.rotate(ang + a.gone * 14); }
  else { ctx.translate(x, y); ctx.rotate(ang); }
  const len = a.type === 'heavy' ? 54 : a.type === 'dart' ? 22 : 38;
  if (a.type === 'dart') { ctx.fillStyle = '#cfd6e2'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-4, -5); ctx.lineTo(-10, 0); ctx.lineTo(-4, 5); ctx.fill(); ctx.fillStyle = '#d62848'; ctx.beginPath(); ctx.arc(-12, 0, 3, 0, TAU); ctx.fill(); }
  else {
    ctx.strokeStyle = a.type === 'heavy' ? '#6b4a2a' : '#d9b77a'; ctx.lineWidth = a.type === 'heavy' ? 5 : 2.5; ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(len / 2, 0); ctx.stroke();
    ctx.fillStyle = a.type === 'fire' ? '#ff7a1a' : a.type === 'heavy' ? '#9aa3b5' : '#e9eef7'; ctx.beginPath(); ctx.moveTo(len / 2 + (a.type === 'heavy' ? 14 : 9), 0); ctx.lineTo(len / 2, a.type === 'heavy' ? -7 : -4.5); ctx.lineTo(len / 2, a.type === 'heavy' ? 7 : 4.5); ctx.fill();
    ctx.fillStyle = a.type === 'feint' ? '#7bd389' : '#e84a5f'; ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(-len / 2 - 8, -5); ctx.lineTo(-len / 2 + 4, 0); ctx.lineTo(-len / 2 - 8, 5); ctx.fill();
    if (a.type === 'fire') { ctx.fillStyle = '#ffd45c'; ctx.globalAlpha *= 0.8; ctx.beginPath(); ctx.arc(len / 2 + 2, 0, 7 + Math.sin(S.t * 40) * 1.5, 0, TAU); ctx.fill(); }
  }
  if (a.back && !a.gone) { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-len / 2 - 10, 0); ctx.lineTo(-len / 2 - 50, 0); ctx.stroke(); }
  ctx.restore();
}
function hero(g, demo) {
  const sw = demo ? { dir: Math.floor(S.t * 1.2) % 4, t: (S.t * 1.2) % 1 < 0.2 ? 1 - ((S.t * 1.2) % 1) * 5 : 0, ok: 2 } : G.swing, bl = BLADES[blade];
  ctx.save(); ctx.translate(g.cx, g.cy);
  if (!demo && G.hurt > 0) ctx.translate(Math.sin(S.t * 60) * 4 * G.hurt, 0);
  const R = g.R * 0.55;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(4, 5, R * 1.05, 0, TAU); ctx.fill();
  // kiếm
  const facing = Math.atan2(DIRS[sw.dir][1], DIRS[sw.dir][0]), swingA = sw.t > 0 ? lerp(-1.3, 1.3, 1 - sw.t) : 0.9;
  ctx.save(); ctx.rotate(facing + (sw.t > 0 ? swingA : 0.9));
  ctx.fillStyle = '#4a3020'; ctx.fillRect(R * 0.5, -3, R * 0.5, 6); ctx.fillStyle = '#c9962f'; ctx.fillRect(R * 0.95, -7, 4, 14);
  const bg = ctx.createLinearGradient(0, -3, 0, 3); bg.addColorStop(0, bl[0]); bg.addColorStop(1, bl[1]); ctx.fillStyle = bg;
  ctx.beginPath(); ctx.moveTo(R * 1.0, -3); ctx.quadraticCurveTo(R * 1.9, -5, R * 2.35, 1); ctx.lineTo(R * 1.0, 3); ctx.fill();
  ctx.restore();
  if (sw.t > 0) { ctx.save(); ctx.rotate(facing); ctx.globalAlpha = sw.t * (sw.ok ? 0.9 : 0.45); const gr = ctx.createRadialGradient(0, 0, R, 0, 0, R * 2.4); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.8, sw.ok === 2 ? bl[0] : 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R * 2.4, -1.1, 1.1); ctx.arc(0, 0, R * 1.2, 1.1, -1.1, true); ctx.fill(); ctx.restore(); }
  // vai + nón lá
  ctx.fillStyle = '#2f4858'; ctx.beginPath(); ctx.ellipse(0, 0, R * 1.0, R * 0.62, facing + Math.PI / 2, 0, TAU); ctx.fill();
  const hg = ctx.createRadialGradient(-R * 0.25, -R * 0.25, 2, 0, 0, R * 0.95); hg.addColorStop(0, '#fbe7b0'); hg.addColorStop(1, '#c79a52');
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,30,.45)'; ctx.lineWidth = 1; for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(0, 0, R * 0.9 * k / 3.5, 0, TAU); ctx.stroke(); }
  for (let k = 0; k < 12; k++) { const a = k * TAU / 12; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9); ctx.stroke(); }
  ctx.fillStyle = '#8a5a22'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
  ctx.restore();
  if (!demo && G.stun > 0) S.text('✶', g.cx + Math.cos(S.t * 12) * 18, g.cy - R - 6, { size: 14, color: '#ffd45c' });
}
function heart(x, y, r, on) { ctx.fillStyle = on ? '#ff4a6a' : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r); ctx.fill(); }
function hud(g) {
  S.rr(60, 12, S.W - 72, 44, 14, 'rgba(10,14,12,.6)');
  for (let k = 0; k < G.maxHp; k++) heart(80 + k * 22, 34, 7.5, k < G.hp);
  S.text(fmt(G.score), S.W - 22, 34, { size: 20, align: 'right' });
  if (G.mode === 'camp') S.text(T('Ải ', 'Stage ') + (G.s + 1), S.W / 2 + 20, 34, { size: 14, color: G.pl.boss ? '#ff8a8a' : 'rgba(255,255,255,.8)' });
  else S.text(T('Hạ ', 'Down ') + G.kills, S.W / 2 + 20, 34, { size: 14, color: 'rgba(255,255,255,.8)' });
  if (G.combo >= 3) S.text(T('Chuỗi ', 'Streak ') + G.combo, S.W - 22, 72, { size: 13, align: 'right', color: '#ffd45c' });
  // nút Tâm Kiếm
  const fs = Math.max(74, Math.min(110, 96 / S.k)), fx = 20, fy = S.H - fs - 22, /* [w27] ≥ ~96 px CSS trên điện thoại */ full = G.focus >= 1;
  ctx.save(); ctx.beginPath(); ctx.arc(fx + fs / 2, fy + fs / 2, fs / 2, 0, TAU); ctx.fillStyle = full ? 'rgba(60,110,170,.9)' : 'rgba(10,14,20,.7)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(fx + fs / 2, fy + fs / 2, fs / 2 - 5, 0, TAU); ctx.stroke();
  ctx.strokeStyle = full ? '#bfe3ff' : '#7fb3e0'; ctx.beginPath(); ctx.arc(fx + fs / 2, fy + fs / 2, fs / 2 - 5, -Math.PI / 2, -Math.PI / 2 + TAU * (G.slow > 0 ? G.slow / 3.2 : G.focus)); ctx.stroke();
  ctx.restore();
  S.text(T('Tâm', 'Focus'), fx + fs / 2, fy + fs / 2, { size: 15, weight: 900, color: full ? '#fff' : 'rgba(255,255,255,.6)' });
  if (full && !G.slow) S.text(Hub.isTouch ? T('chạm!', 'tap!') : 'Space', fx + fs / 2, fy - 10, { size: 11, color: '#bfe3ff' });
  S.ui.push({ id: 'focus', x: fx, y: fy, w: fs, h: fs, pad: 12, focus: false, on: useFocus, disabled: !full });
  void g;
}
function menu() {
  const wide = S.W > S.H * 1.15, col = wide ? Math.min(380, S.W * 0.46) : Math.min(400, S.W - 24);
  const lx = wide ? S.W * 0.27 - col / 2 + 10 : S.W / 2 - col / 2, rx = wide ? S.W * 0.73 - col / 2 - 10 : lx;
  const g0 = { cx: wide ? S.W * 0.27 : S.W / 2, cy: wide ? S.H * 0.42 : 70, R: wide ? 60 : 34, dist: [0, 0, 0, 0] };
  courtyard(S.W, S.H, { cx: g0.cx, cy: g0.cy, R: wide ? 60 : 0.01 });
  ctx.fillStyle = 'rgba(8,12,10,.35)'; ctx.fillRect(0, 0, S.W, S.H);
  if (wide) hero(g0, true);
  const ly = wide ? 54 : 50;
  S.text(T('KIẾM SĨ', 'ARROW'), g0.cx, ly - (wide ? 0 : 6), { size: wide ? 42 : 34, color: '#f4e4c1', stroke: '#1c2420', sw: 8 });
  S.text(T('ĐỠ TÊN', 'PARRY'), g0.cx, ly + (wide ? 38 : 26), { size: wide ? 30 : 24, color: '#e84a5f', stroke: '#1c2420', sw: 6 });
  let y = wide ? 26 : 104;
  const tabs = [['camp', 'Chiến dịch', 'Campaign'], ['endless', 'Sinh tồn', 'Survival']], tw = (col - 6) / 2;
  tabs.forEach(([id, vi, en], k) => S.btn({ id: 't-' + id, x: rx + k * (tw + 6), y, w: tw, h: 40, r: 12, label: T(vi, en), size: 14, color: tab === id ? '#c0392b' : '#2d3a3a', on: () => { tab = id; Hub.set('tab', id); } }));
  y += 54; const bottom = S.H - 16;
  if (tab === 'camp') {
    const pl = plan(sel);
    S.text(T('Ải ', 'Stage ') + (sel + 1) + ' / ' + STAGES + '  ·  ★ ' + L.total() + '/' + STAGES * 3, rx + col / 2, y + 6, { size: 14, color: '#f4e4c1' }); y += 20;
    const avail = bottom - y - 66 - 70 - (wide ? 0 : 150);
    y += levelGrid(S, L, rx, y, col, Math.max(80, avail), sel, (i) => { sel = i; Hub.set('sel', i); }, { cols: 6, rows: 5, boss: (i) => i % 5 === 4, color: '#3d5a80', bossColor: '#8e2c3a' }) + 6;
    S.panel(rx, y, col, 60, { r: 14, fill: 'rgba(12,18,16,.8)', blur: 8, oy: 2 });
    S.text(pl.boss ? T('Trùm: Ninja dịch chuyển · ', 'Boss: teleporting ninja · ') + pl.hp + ' HP' : pl.nA + T(' cung thủ · ', ' archers · ') + pl.hp + T(' máu mỗi người', ' HP each'), rx + col / 2, y + 20, { size: 13, color: '#fff', maxW: col - 20 });
    const nw = Object.keys(TYPES).find((k) => TYPES[k].from === sel);
    S.text(nw ? '✦ ' + T('Mới: ', 'New: ') + T(TYPES[nw].vi, TYPES[nw].en) : T('Đòn: ', 'Attacks: ') + pl.types.map((k) => T(TYPES[k].vi, TYPES[k].en).split(' (')[0]).join(', '), rx + col / 2, y + 42, { size: 11.5, color: nw ? '#ffd45c' : 'rgba(255,255,255,.7)', maxW: col - 20, weight: 700 });
    y += 70;
    if (!wide) CAR.draw(S, rx, y, col, { acc: '#c0392b' });
    DF.btn(S, rx + col * 0.28 + 6, bottom - 54, col * 0.26, 52);
    S.btn({ id: 'blade', x: rx, y: bottom - 54, w: col * 0.28, h: 52, r: 16, label: T('Kiếm', 'Blade'), sub: T(BLADES[blade][3], BLADES[blade][4]), color: '#2d3a3a', size: 14, on: cycleBlade });
    S.btn({ id: 'go', x: rx + col * 0.54 + 12, y: bottom - 54, w: col * 0.46 - 12, h: 52, r: 16, label: T('Xuất kiếm!', 'Draw!'), sub: T('Ải ', 'Stage ') + (sel + 1), color: '#c0392b', def: true, icon: icons.play, on: () => start('camp', sel) });
  } else {
    S.panel(rx, y, col, 120, { fill: 'rgba(12,18,16,.8)' });
    S.text(T('Cung thủ kéo đến không ngừng, ngày càng', 'Archers keep coming, faster and with'), rx + col / 2, y + 24, { size: 12.5, color: '#f4e4c1', maxW: col - 20, weight: 700 });
    S.text(T('nhanh và nhiều đòn lạ. Trụ được bao lâu?', 'trickier attacks. How long can you last?'), rx + col / 2, y + 44, { size: 12.5, color: '#f4e4c1', maxW: col - 20, weight: 700 });
    S.text(T('Kỷ lục: ', 'Best: ') + fmt(Hub.best('endless') || 0), rx + col / 2, y + 84, { size: 19, color: '#ffd45c' });
    if (!wide) CAR.draw(S, rx, y + 134, col, { acc: '#c0392b' });
    DF.btn(S, rx, bottom - 54, col * 0.36, 52);
    S.btn({ id: 'go', x: rx + col * 0.36 + 10, y: bottom - 54, w: col * 0.64 - 10, h: 52, r: 16, label: T('Vào trận!', 'Fight!'), color: '#c0392b', def: true, icon: icons.play, on: () => start('endless') });
  }
  if (wide) CAR.draw(S, lx, S.H - 152, col, { acc: '#c0392b' });
}
function cycleBlade() { const own = BLADES.map((b, k) => k).filter((k) => CAR.has(BLADES[k][2])); blade = own[(own.indexOf(blade) + 1) % own.length]; Hub.set('blade', blade); if (own.length < 2) Hub.toast(T('Lên cấp 3 để mở kiếm mới', 'Reach level 3 for a new blade')); }

function render() {
  if (scene === 'menu') return menu();
  if (!G) return;
  const g = geo();
  ctx.save(); ctx.translate(S.fx.sx, S.fx.sy);
  courtyard(S.W, S.H, g); lanes(g);
  for (const ar of G.archers) archer(ar, g);
  for (const a of G.arrows) arrow(a, g);
  hero(g, false);
  ctx.restore();
  if (G.slow > 0) { const v = ctx.createRadialGradient(S.W / 2, S.H / 2, Math.min(S.W, S.H) * 0.3, S.W / 2, S.H / 2, Math.max(S.W, S.H) * 0.7); v.addColorStop(0, 'rgba(120,180,255,0)'); v.addColorStop(1, 'rgba(120,180,255,.35)'); ctx.fillStyle = v; ctx.fillRect(0, 0, S.W, S.H); }
  if (G.hurt > 0) { const v = ctx.createRadialGradient(S.W / 2, S.H / 2, Math.min(S.W, S.H) * 0.3, S.W / 2, S.H / 2, Math.max(S.W, S.H) * 0.7); v.addColorStop(0, 'rgba(255,0,0,0)'); v.addColorStop(1, 'rgba(255,0,0,' + G.hurt * 0.6 + ')'); ctx.fillStyle = v; ctx.fillRect(0, 0, S.W, S.H); }
  P.draw(ctx);
  hud(g);
  if (scene === 'play' && !G.over) S.btn({ id: 'home', x: 12, y: 12, w: 44, h: 44, r: 12, color: '#2d3a3a', icon: icons.home, focus: false, on: toMenu });
  if (G.intro > 0) { S.text(G.mode === 'camp' ? T('Ải ', 'Stage ') + (G.s + 1) : T('Sinh tồn', 'Survival'), S.W / 2, S.H * 0.3, { size: 38, color: '#f4e4c1', stroke: '#1c2420' }); S.text(Hub.isTouch ? T('Chạm về phía mũi tên lúc nó chạm vòng', 'Tap toward the arrow as it reaches the ring') : T('Phím mũi tên / WASD đúng lúc tên chạm vòng', 'Arrow keys / WASD as it reaches the ring'), S.W / 2, S.H * 0.3 + 36, { size: 13, color: '#fff', stroke: 'rgba(0,0,0,.6)', maxW: S.W - 30 }); }
  if (scene === 'result' && res) resultCard(S, res, resT);
}
// ---------- Điều khiển ----------
S.handlers.down = (x, y) => {
  if (scene !== 'play' || !G) return;
  const g = geo(), dx = x - g.cx, dy = y - g.cy;
  if (Math.hypot(dx, dy) < g.R * 0.45) return useFocus();
  parry(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
};
const KEYD = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3, KeyI: 0, KeyL: 1, KeyK: 2, KeyJ: 3 };
S.handlers.key = (c) => { if (scene !== 'play' || !G) return; if (c in KEYD) parry(KEYD[c]); else if (c === 'Space' || c === 'KeyF' || c === 'Enter') useFocus(); };
S.handlers.pad = (a) => { if (scene !== 'play' || !G) return; const m = { up: 0, right: 1, down: 2, left: 3 }; if (a in m) parry(m[a]); else useFocus(); };
Hub.on('restart', () => (G ? start(G.mode, G.s) : start(tab, sel)));
Hub.onBack(() => { if (scene === 'result') { toMenu(); return true; } });
run(S, update, render);

window.__t = {
  get scene() { return scene; }, get G() { return G; }, start, parry, useFocus, toMenu, L,
  auto() { if (!G) return; for (const a of G.arrows) if (!a.back && !a.gone && a.delay <= 0 && Math.abs(eta(a)) < 0.03) parry(a.dir); }
};
if (window.__t) window.__t.DF = DF;
