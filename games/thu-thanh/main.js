// Thủ Thành – xây tháp chặn quái theo đường mòn. 3 bản đồ × 30 đợt, 4 loại tháp nâng 3 cấp.
import { Hub, T, canvas, pointer, keys, particles, text, panel, seg, career, baked, glow, vignette } from './kit.js';
const TS = 40, COLS = 9, ROWS = 13, W = 360, HUD = 34, MAPH = ROWS * TS, H = HUD + MAPH + 86, C = canvas(W, H), P = particles();
const MAPS = [
  { vi: 'Đồng cỏ', en: 'Meadow', g: '#9ed8a8', p: '#e8d2a0', path: [[-1, 1], [7, 1], [7, 4], [1, 4], [1, 7], [7, 7], [7, 10], [4, 10], [4, 13]] },
  { vi: 'Sa mạc', en: 'Desert', g: '#f0d8a0', p: '#d8b078', path: [[4, -1], [4, 2], [1, 2], [1, 5], [7, 5], [7, 8], [1, 8], [1, 11], [5, 11], [5, 13]] },
  { vi: 'Tuyết', en: 'Snow', g: '#e6f0fb', p: '#c8d8ea', path: [[-1, 11], [2, 11], [2, 1], [5, 1], [5, 11], [8, 11], [8, 4], [9, 4]] },
  { vi: 'Núi lửa', en: 'Volcano', g: '#5a4a4a', p: '#c8784a', path: [[4, -1], [4, 1], [7, 1], [7, 3], [1, 3], [1, 6], [4, 6], [4, 8], [7, 8], [7, 11], [2, 11], [2, 13]] }
];
const CAR = career({
  missions: [
    { id: 'k', stat: 'kills', n: [60, 150, 300, 500], vi: 'Hạ {n} quái', en: 'Defeat {n} monsters' },
    { id: 'w', stat: 'wave', n: [8, 12, 18, 24, 30], vi: 'Sống tới đợt {n}', en: 'Reach wave {n}' },
    { id: 'b', stat: 'boss', n: [1, 2, 3], vi: 'Hạ {n} trùm', en: 'Defeat {n} bosses' },
    { id: 'm', stat: 'maxed', n: [1, 3, 5], vi: 'Nâng {n} tháp lên cấp tối đa', en: 'Max out towers: {n}' },
    { id: 'e', stat: 'early', n: [3, 8, 15], vi: 'Gọi sớm {n} đợt', en: 'Call {n} waves early' },
    { id: 'p', stat: 'clean', n: [5, 10, 20], vi: '{n} đợt liền không mất mạng', en: '{n} waves in a row without a leak' }
  ],
  unlocks: [{ lv: 2, vi: '+40 vàng khởi đầu', en: '+40 starting gold' }, { lv: 3, vi: 'Bản đồ Núi lửa', en: 'Volcano map' }, { lv: 5, vi: '+3 mạng', en: '+3 lives' }, { lv: 7, vi: 'Tháp rẻ hơn 10%', en: 'Towers 10% cheaper' }, { lv: 10, vi: 'Tốc độ ×4', en: 'Speed ×4' }]
});
const cost = (k) => Math.round(TW[k].cost * (CAR.has(7) ? 0.9 : 1));
const TW = [
  { vi: 'Cung', en: 'Archer', c: '#b98a5a', cost: 50, rng: 2.6, rate: 0.55, dmg: 11, ic: '🏹' },
  { vi: 'Pháo', en: 'Cannon', c: '#5a5470', cost: 90, rng: 2.2, rate: 1.4, dmg: 30, splash: 1, ic: '💣' },
  { vi: 'Băng', en: 'Frost', c: '#5bb8e8', cost: 70, rng: 2.2, rate: 0.9, dmg: 5, slow: 0.5, ic: '❄️' },
  { vi: 'Sét', en: 'Tesla', c: '#9b59d6', cost: 140, rng: 2.4, rate: 1.1, dmg: 22, chain: 3, ic: '⚡' }
];
const EN = [{ hp: 30, sp: 42, g: 6, c: '#7fd39a', r: 10 }, { hp: 20, sp: 80, g: 6, c: '#f6d55c', r: 8 }, { hp: 110, sp: 30, g: 14, c: '#8a8fa8', r: 13 }, { hp: 60, sp: 55, g: 10, c: '#e86a6a', r: 11 }];
let MAPBG = null;
let map = Math.min(3, Hub.get('map', 0)), st, state, tg = 0, sel = null, menu = null, speed = 1;
const pathTiles = new Set(); let pts = [];
function build() {
  pathTiles.clear(); const p = MAPS[map].path; pts = p.map(([x, y]) => [x * TS + TS / 2, HUD + y * TS + TS / 2]);
  for (let i = 0; i < p.length - 1; i++) { let [x, y] = p[i]; const [x2, y2] = p[i + 1]; while (x !== x2 || y !== y2) { pathTiles.add(x + ',' + y); x += Math.sign(x2 - x); y += Math.sign(y2 - y); } pathTiles.add(x2 + ',' + y2); }
}
// [w21] 💀 Khó: quái máu ×1,45 và nhanh hơn 10%, chỉ 10 mạng, ít vàng khởi đầu, thưởng gọi sớm/qua đợt giảm một nửa
let hard = !!Hub.get('hard', false);
const HK = () => (hard ? { hp: 1.45, sp: 1.1, lives: 10, gold: -40, bonus: 0.5 } : { hp: 1, sp: 1, lives: 20, gold: 0, bonus: 1 });
function hardBtn() { const b = document.getElementById('hardt'); if (!b) return; b.setAttribute('aria-pressed', hard); b.textContent = '💀 ' + T('Khó', 'Hard'); }
function reset() { if (map === 3 && !CAR.has(3)) map = 0; build(); hardBtn(); st = { gold: 180 + HK().gold + (CAR.has(2) ? 40 : 0), lives: HK().lives + (CAR.has(5) ? 3 : 0), wave: 0, towers: [], foes: [], shots: [], spawn: [], spawnT: 0, kills: 0, clean: 0, leak: false }; state = 'ready'; sel = null; menu = null; P.clear(); CAR.begin(); }
function waveList(w) {
  const list = [], n = 8 + Math.floor(w * 1.3), hpk = Math.pow(1.14, w) * (1 + map * 0.25);
  for (let i = 0; i < n; i++) { let t = 0; if (w >= 3 && i % 4 === 1) t = 1; if (w >= 5 && i % 5 === 2) t = 2; if (w >= 8 && i % 6 === 3) t = 3; list.push({ t, hpk, boss: false }); }
  if ((w + 1) % 10 === 0) list.push({ t: 2, hpk: hpk * 12, boss: true });
  return list;
}
function nextWave() {
  if (state === 'over' || st.spawn.length || st.wave >= 30) return;
  if (state === 'ready') { state = 'run'; Hub.started(); }
  if (st.foes.length) { const b = Math.round((10 + st.wave * 2) * HK().bonus); st.gold += b; P.text(W / 2, HUD + 30, T('Gọi sớm +', 'Early +') + b, '#f2c14e'); CAR.add('early'); }
  if (st.wave > 0) { if (!st.leak) { st.clean++; CAR.max('clean', st.clean); } else st.clean = 0; } st.leak = false;
  st.spawn = waveList(st.wave); st.wave++; st.spawnT = 0; Hub.sound.play('flag');
}
function towerAt(cx, cy) { return st.towers.find((t) => t.cx === cx && t.cy === cy); }
function up(t) { return Math.round(TW[t.k].cost * (0.8 + t.lv * 0.6)); }
function update(dtr) {
  tg += dtr; P.update(dtr); if (state !== 'run') return;
  for (let k = 0; k < speed; k++) tick(dtr);
}
function tick(dt) {
  if (st.spawn.length) { st.spawnT -= dt; if (st.spawnT <= 0) { const s = st.spawn.shift(), e = EN[s.t]; st.foes.push({ t: s.t, hp: e.hp * s.hpk * HK().hp, max: e.hp * s.hpk * HK().hp, sp: e.sp * HK().sp * (s.boss ? 0.7 : 1), r: e.r * (s.boss ? 1.7 : 1), seg: 0, x: pts[0][0], y: pts[0][1], slow: 0, boss: s.boss, g: Math.round(e.g * (s.boss ? 15 : 1) * (1 + st.wave * 0.04)) }); st.spawnT = s.t === 1 ? 0.5 : 0.85; } }
  for (const f of st.foes) {
    f.slow = Math.max(0, f.slow - dt); let mv = f.sp * (f.slow > 0 ? 0.5 : 1) * dt;
    while (mv > 0 && f.seg < pts.length - 1) { const [tx, ty] = pts[f.seg + 1], d = Math.hypot(tx - f.x, ty - f.y); if (d <= mv) { f.x = tx; f.y = ty; f.seg++; mv -= d; } else { f.x += (tx - f.x) / d * mv; f.y += (ty - f.y) / d * mv; mv = 0; } }
    if (f.seg >= pts.length - 1) { f.dead = true; st.leak = true; st.lives -= f.boss ? 5 : 1; Hub.sound.play('error'); Hub.vibrate(30); }
  }
  for (const t of st.towers) {
    t.cd -= dt; if (t.cd > 0) continue; const D = TW[t.k], rg = D.rng * TS * (1 + 0.12 * (t.lv - 1)), x = t.cx * TS + TS / 2, y = HUD + t.cy * TS + TS / 2;
    let best = null; for (const f of st.foes) if (!f.dead && Math.hypot(f.x - x, f.y - y) <= rg && (!best || f.seg > best.seg)) best = f;
    if (!best) continue; t.cd = D.rate / (1 + 0.15 * (t.lv - 1)); t.ang = Math.atan2(best.y - y, best.x - x);
    const dmg = D.dmg * Math.pow(1.7, t.lv - 1);
    if (D.chain) { let cur = best, hit = [best], px = x, py = y; for (let i = 0; i < D.chain + t.lv - 1 && cur; i++) { st.shots.push({ k: 'bolt', x: px, y: py, x2: cur.x, y2: cur.y, t: 0.12 }); hurt(cur, dmg * Math.pow(0.8, i)); px = cur.x; py = cur.y; cur = st.foes.filter((f) => !f.dead && !hit.includes(f) && Math.hypot(f.x - px, f.y - py) < 70).sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py))[0]; if (cur) hit.push(cur); } Hub.sound.tone(900, 0.04, 'sawtooth', 0.04); }
    else st.shots.push({ k: t.k, x, y, tg: best, sp: t.k === 1 ? 260 : 420, dmg, lv: t.lv });
  }
  for (const s of st.shots) {
    if (s.k === 'bolt') { s.t -= dt; continue; }
    const f = s.tg, d = Math.hypot(f.x - s.x, f.y - s.y), mv = s.sp * dt;
    if (d <= mv || f.dead) { s.done = true; if (s.k === 1) { P.burst(f.x, f.y, '#f29c3c', 8, 80, 0); P.ring(f.x, f.y, '#f29c3c', 44 + s.lv * 6, 0.35); for (const o of st.foes) if (Math.hypot(o.x - f.x, o.y - f.y) < 44 + s.lv * 6) hurt(o, s.dmg); Hub.sound.tone(120, 0.08, 'square', 0.05); } else if (!f.dead) { hurt(f, s.dmg); if (s.k === 2) f.slow = 1.4 + s.lv * 0.4; } }
    else { s.x += (f.x - s.x) / d * mv; s.y += (f.y - s.y) / d * mv; }
  }
  st.shots = st.shots.filter((s) => !s.done && !(s.k === 'bolt' && s.t <= 0)); st.foes = st.foes.filter((f) => !f.dead);
  CAR.max('wave', st.wave);
  if (st.lives <= 0) { st.lives = 0; end(false); return; }
  if (!st.spawn.length && !st.foes.length && st.wave > 0) {
    if (st.wave >= 30) { end(true); return; }
    if (!st.bonusGiven) { st.gold += Math.round((20 + st.wave * 2) * HK().bonus); st.bonusGiven = true; }
  } else st.bonusGiven = false;
}
function hurt(f, d) { if (f.dead) return; f.hp -= d; if (f.hp <= 0) { f.dead = true; st.gold += f.g; st.kills++; CAR.add('kills'); P.burst(f.x, f.y, EN[f.t].c, 6, 70, 0); P.text(f.x, f.y - 10, '+' + f.g, '#f2c14e', 11); if (f.boss) { CAR.add('boss'); Hub.unlock('boss'); Hub.sound.play('boom'); } } }
function end(won) {
  state = 'over'; const sc = st.wave * 100 + st.lives * 20 + st.kills; CAR.max('wave', st.wave);
  const full = HK().lives, stars = won ? (st.lives >= full * 0.9 ? 3 : st.lives >= full / 2 ? 2 : 1) : 0, sv = Hub.get('stars', [0, 0, 0, 0]); if (stars > (sv[map] || 0)) { sv[map] = stars; Hub.set('stars', sv); }
  if (won) { Hub.unlock('win' + map); if (st.lives >= 20) Hub.unlock('perfect'); if (hard) Hub.unlock('hardwin'); }
  if (st.wave >= 10) Hub.unlock('w10');
  const nx = won && (map < 2 || (map === 2 && CAR.has(3)));
  Hub.gameOver({ next: nx ? () => { map++; Hub.set('map', map); drawSeg(String(map)); reset(); } : undefined, nextLabel: nx ? T('Bản đồ tiếp', 'Next map') : undefined, score: sc, mode: 'm' + map + (hard ? 'h' : ''), won, title: won ? T('Giữ thành thành công!', 'The castle stands!') : T('Thành đã thất thủ!', 'The castle fell!'), lines: [T('Đợt ', 'Wave ') + st.wave + '/30 · ' + T('Mạng ', 'Lives ') + st.lives + (won ? ' · ' + '★'.repeat(stars) + '☆'.repeat(3 - stars) : '')].concat(CAR.end(st.wave * 6 + st.kills / 5 + (won ? 80 : 0))), delay: 500 });
}
function render() {
  const ctx = C.ctx; if (!MAPBG) MAPBG = baked(W, H, paintMap); MAPBG(ctx, map);
  { const [sx, sy] = pts[0], px = Math.max(10, Math.min(W - 10, sx)), py = Math.max(HUD + 10, Math.min(HUD + MAPH - 10, sy)); glow(ctx, px, py, 26, '#b06cff', 0.55 + Math.sin(tg * 4) * 0.2); }
  if (sel) { const t = towerAt(sel[0], sel[1]); if (t) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(t.cx * TS + TS / 2, HUD + t.cy * TS + TS / 2, TW[t.k].rng * TS * (1 + 0.12 * (t.lv - 1)), 0, 7); ctx.fill(); } else { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(sel[0] * TS + 2, HUD + sel[1] * TS + 2, TS - 4, TS - 4); } }
  for (const t of st.towers) { const x = t.cx * TS + TS / 2, y = HUD + t.cy * TS + TS / 2; towerIcon(ctx, t.k, x, y, t.ang || -Math.PI / 2, t.lv); }
  for (const f of st.foes) { const c = EN[f.t].c, b = Math.sin(tg * 10 + f.x) * 1.5; ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(f.x, f.y + f.r, f.r, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = f.slow > 0 ? '#bfe6ff' : c; ctx.beginPath(); ctx.arc(f.x, f.y + b, f.r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(f.x - f.r * 0.35, f.y + b - f.r * 0.4, f.r * 0.35, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.arc(f.x, f.y + b, f.r, 0.3, 2.8); ctx.fill(); if (f.boss) glow(ctx, f.x, f.y + b, f.r * 2.2, '#e8536f', 0.3 + Math.sin(tg * 5) * 0.1); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(f.x - 3, f.y - 1.5 + b, 2.6, 0, 7); ctx.arc(f.x + 3.5, f.y - 1.5 + b, 2.6, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(f.x - 2.5, f.y - 1.2 + b, 1.4, 0, 7); ctx.arc(f.x + 4, f.y - 1.2 + b, 1.4, 0, 7); ctx.fill(); if (f.boss) { ctx.fillStyle = '#f2c14e'; ctx.fillRect(f.x - 8, f.y - f.r - 6 + b, 16, 5); } if (f.hp < f.max) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(f.x - 12, f.y - f.r - 10, 24, 3); ctx.fillStyle = '#e8536f'; ctx.fillRect(f.x - 12, f.y - f.r - 10, 24 * f.hp / f.max, 3); } }
  for (const s of st.shots) { if (s.k === 'bolt') { ctx.strokeStyle = 'rgba(155,89,214,.35)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x2, s.y2); ctx.stroke(); ctx.strokeStyle = '#efe6ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo((s.x + s.x2) / 2 + (Math.random() - 0.5) * 10, (s.y + s.y2) / 2 + (Math.random() - 0.5) * 10); ctx.lineTo(s.x2, s.y2); ctx.stroke(); } else { if (s.k === 2) glow(ctx, s.x, s.y, 10, '#bfe6ff', 0.8); else if (s.k === 0) { const a = Math.atan2(s.tg.y - s.y, s.tg.x - s.x); ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x - Math.cos(a) * 9, s.y - Math.sin(a) * 9); ctx.lineTo(s.x, s.y); ctx.stroke(); } ctx.fillStyle = s.k === 1 ? '#352d5c' : s.k === 2 ? '#e8f7ff' : '#c9c3dd'; ctx.beginPath(); ctx.arc(s.x, s.y, s.k === 1 ? 5 : s.k === 0 ? 2 : 3, 0, 7); ctx.fill(); if (s.k === 1) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(s.x - 1.5, s.y - 1.5, 1.6, 0, 7); ctx.fill(); } } }
  P.draw(ctx);
  panel(ctx, 0, 0, W, HUD, 0, 'rgba(255,255,255,.88)');
  coin(ctx, 18, 17, 7); text(ctx, String(st.gold), 30, 22, 14, '#352d5c', 'left', 900); heart(ctx, 104, 17, 7); text(ctx, String(st.lives), 116, 22, 14, '#352d5c', 'left', 900); text(ctx, T('Đợt ', 'Wave ') + st.wave + '/30', 172, 22, 14, '#352d5c', 'left', 900);
  text(ctx, '×' + speed, W - 14, 22, 14, '#7b68c8', 'right', 900);
  const by = HUD + MAPH; panel(ctx, 0, by, W, 86, 0, '#fffaf2');
  const t = sel && towerAt(sel[0], sel[1]);
  if (sel && !t) TW.forEach((D, i) => { const x = 8 + i * 88, ok = st.gold >= cost(i); panel(ctx, x, by + 8, 82, 70, 12, ok ? '#f3eefb' : '#eee'); ctx.globalAlpha = ok ? 1 : 0.45; towerIcon(ctx, i, x + 41, by + 30, -Math.PI / 4, 1); text(ctx, T(D.vi, D.en), x + 41, by + 58, 11, '#352d5c'); coin(ctx, x + 28, by + 67, 4.5); text(ctx, String(cost(i)), x + 35, by + 71, 11, '#352d5c', 'left'); ctx.globalAlpha = 1; });
  else if (t) { const D = TW[t.k]; towerIcon(ctx, t.k, 30, by + 22, -Math.PI / 4, t.lv); text(ctx, T(D.vi, D.en) + ' · ' + T('cấp ', 'lv ') + t.lv + ' · ' + T('sát thương ', 'dmg ') + Math.round(D.dmg * Math.pow(1.7, t.lv - 1)), 52, by + 27, 13, '#352d5c', 'left', 900); if (t.lv < 3) { panel(ctx, 14, by + 40, 150, 38, 12, st.gold >= up(t) ? '#7b68c8' : '#ccc'); text(ctx, T('Nâng cấp ', 'Upgrade ') + up(t), 84, by + 64, 13, '#fff'); coin(ctx, 140, by + 59, 6); } else text(ctx, T('Cấp tối đa', 'Max level'), 89, by + 64, 13, '#3fb47a'); panel(ctx, 180, by + 40, 120, 38, 12, '#f6d0d8'); text(ctx, T('Bán ', 'Sell ') + Math.round(t.spent * 0.6), 232, by + 64, 13, '#a8304a'); coin(ctx, 278, by + 59, 6); }
  else { const busy = st.spawn.length > 0, early = !busy && st.foes.length > 0, fin = st.wave >= 30; panel(ctx, 14, by + 14, 210, 58, 14, busy || fin ? '#ddd' : early ? '#f29c3c' : '#7b68c8'); text(ctx, busy || fin ? T('Quái đang tới...', 'Wave incoming...') : early ? '▶ ' + T('Gọi sớm +', 'Call early +') + (10 + st.wave * 2) : (state === 'ready' ? '▶ ' + T('Bắt đầu đợt 1', 'Start wave 1') : '▶ ' + T('Đợt tiếp theo', 'Next wave')), 119, by + 49, 15, '#fff', 'center', 900); panel(ctx, 236, by + 14, 110, 58, 14, '#f3eefb'); text(ctx, '▶▶ ×' + speed, 291, by + 49, 15, '#7b68c8', 'center', 900); text(ctx, T('Chạm ô trống để xây tháp', 'Tap an empty tile to build'), W / 2, by - 6, 10, map === 3 ? 'rgba(255,255,255,.6)' : 'rgba(53,45,92,.5)'); }
  if (state === 'ready' && !st.towers.length && !sel) CAR.draw(ctx, W / 2, HUD + 150, 290);
}
function paintMap(c) { const M = MAPS[map], D = map === 3; c.fillStyle = M.g; c.fillRect(0, 0, W, H);
  let sd = 17 + map * 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { if (pathTiles.has(x + ',' + y)) continue; c.fillStyle = (x + y) & 1 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.035)'; c.fillRect(x * TS, HUD + y * TS, TS, TS);
    for (let k = 0; k < 3; k++) { const px = x * TS + 5 + rnd() * (TS - 10), py = HUD + y * TS + 6 + rnd() * (TS - 10);
      if (map === 0) { c.strokeStyle = 'rgba(60,130,70,.45)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(px, py); c.lineTo(px - 2, py - 5); c.moveTo(px + 2, py); c.lineTo(px + 3, py - 4.5); c.stroke(); }
      else if (map === 1) { c.strokeStyle = 'rgba(190,140,70,.35)'; c.lineWidth = 1.2; c.beginPath(); c.arc(px, py + 6, 7, -2.4, -0.7); c.stroke(); }
      else if (map === 2) { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(px, py, 1.1, 0, 7); c.fill(); c.fillStyle = 'rgba(150,180,220,.35)'; c.beginPath(); c.arc(px + 2, py + 2, 1.2, 0, 7); c.fill(); }
      else { c.strokeStyle = 'rgba(255,120,50,' + (0.25 + rnd() * 0.3) + ')'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(px, py); c.lineTo(px + 4, py + 3); c.lineTo(px + 3, py + 7); c.stroke(); } } }
  // đường đi: viền tối + mặt đường + sỏi
  const edge = D ? '#3a2a2a' : map === 2 ? '#a9bdd6' : map === 1 ? '#b98f58' : '#c7a86f';
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = edge; c.lineWidth = TS * 0.92; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  c.strokeStyle = M.p; c.lineWidth = TS * 0.78; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = TS * 0.2; c.save(); c.translate(-3, -3); c.stroke(); c.restore();
  for (const k of pathTiles) { const [x, y] = k.split(',').map(Number); for (let i = 0; i < 3; i++) { c.fillStyle = D ? 'rgba(255,170,90,.4)' : 'rgba(80,60,40,.18)'; c.beginPath(); c.arc(x * TS + 6 + rnd() * (TS - 12), HUD + y * TS + 6 + rnd() * (TS - 12), 1 + rnd() * 1.5, 0, 7); c.fill(); } }
  // lâu đài ở cuối đường
  const [ex0, ey0] = pts[pts.length - 1], ex = Math.max(20, Math.min(W - 20, ex0)), ey = Math.max(HUD + 24, Math.min(HUD + MAPH - 14, ey0));
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(ex, ey + 12, 22, 6, 0, 0, 7); c.fill();
  c.fillStyle = '#b8b0c8'; c.fillRect(ex - 18, ey - 10, 36, 22); c.fillStyle = '#d6d0e2'; c.fillRect(ex - 18, ey - 10, 36, 6);
  for (const dx of [-18, 10]) { c.fillStyle = '#a39bb6'; c.fillRect(ex + dx, ey - 22, 8, 34); c.fillStyle = '#c84a5a'; c.beginPath(); c.moveTo(ex + dx - 2, ey - 22); c.lineTo(ex + dx + 4, ey - 32); c.lineTo(ex + dx + 10, ey - 22); c.fill(); }
  c.fillStyle = '#4a3a5a'; c.beginPath(); c.roundRect(ex - 5, ey - 1, 10, 13, [5, 5, 0, 0]); c.fill(); c.fillStyle = '#f2c14e'; c.fillRect(ex - 1, ey - 30, 1.5, 12); c.beginPath(); c.moveTo(ex + 0.5, ey - 30); c.lineTo(ex + 9, ey - 27); c.lineTo(ex + 0.5, ey - 24); c.fill();
  vignette(c, W, HUD + MAPH, 0.22, D ? '40,10,0' : '30,40,60'); }
function coin(ctx, x, y, r) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#c8952a'; ctx.lineWidth = Math.max(1, r * 0.25); ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 7); ctx.stroke(); }
function heart(ctx, x, y, r) { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r); ctx.fill(); }
// Tháp vẽ bằng hình: đế đá, thân màu theo loại, nòng/đầu riêng, vạch cấp
function towerIcon(ctx, k, x, y, ang, lv) {
  const D = TW[k]; ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, y + 13, 15, 5, 0, 0, 7); ctx.fill();
  panel(ctx, x - 15, y - 13, 30, 28, 8, '#e4dccd'); ctx.fillStyle = '#cfc4b0'; ctx.fillRect(x - 15, y + 9, 30, 6);
  ctx.fillStyle = D.c; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  if (k === 0) { ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(2, 0, 9, -1.2, 1.2); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(5, -8.5); ctx.lineTo(5, 8.5); ctx.stroke(); ctx.fillStyle = '#352d5c'; ctx.fillRect(-2, -1, 14, 2); }
  else if (k === 1) { ctx.fillStyle = '#352d5c'; ctx.fillRect(0, -4.5, 16, 9); ctx.fillStyle = '#2a2440'; ctx.fillRect(13, -5.5, 4, 11); }
  else if (k === 2) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke(); } }
  else { ctx.fillStyle = '#f2e14e'; ctx.beginPath(); ctx.moveTo(3, -9); ctx.lineTo(-3, 1); ctx.lineTo(1, 1); ctx.lineTo(-3, 9); ctx.lineTo(5, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  for (let i = 0; i < lv; i++) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x - 8 + i * 8, y + 12, 2.6, 0, 7); ctx.fill(); }
}
function tap(x, y) {
  const by = HUD + MAPH;
  if (y >= by) {
    const t = sel && towerAt(sel[0], sel[1]);
    if (sel && !t) { const i = Math.floor((x - 8) / 88); if (i >= 0 && i < 4 && st.gold >= cost(i)) { st.gold -= cost(i); st.towers.push({ k: i, lv: 1, cx: sel[0], cy: sel[1], cd: 0, spent: cost(i) }); Hub.sound.play('flag'); if (st.towers.length >= 10) Hub.unlock('t10'); sel = null; } return; }
    if (t) { if (x < 170 && t.lv < 3 && st.gold >= up(t)) { st.gold -= up(t); t.spent += up(t); t.lv++; Hub.sound.play('bonus'); if (t.lv === 3) { Hub.unlock('max'); CAR.add('maxed'); } } else if (x >= 180) { st.gold += Math.round(t.spent * 0.6); st.towers.splice(st.towers.indexOf(t), 1); sel = null; Hub.sound.play('move'); } return; }
    if (x < 230) nextWave(); else { speed = speed >= (CAR.has(10) ? 4 : 3) ? 1 : speed + 1; Hub.sound.play('click'); }
    return;
  }
  if (y < HUD) { speed = speed >= (CAR.has(10) ? 4 : 3) ? 1 : speed + 1; return; }
  const cx = Math.floor(x / TS), cy = Math.floor((y - HUD) / TS);
  if (pathTiles.has(cx + ',' + cy)) { sel = null; return; }
  sel = sel && sel[0] === cx && sel[1] === cy ? null : [cx, cy]; Hub.sound.play('open');
}
pointer(C.cv, W, H, { down: tap });
keys((c) => { if (c === 'Space' || c === 'Enter') nextWave(); if (c === 'Escape') sel = null; });
const sv0 = Hub.get('stars', [0, 0, 0, 0]);
const drawSeg = seg(MAPS.map((m, i) => [String(i), (i === 3 && !CAR.has(3) ? '🔒 ' : '') + m.vi + (sv0[i] ? ' ' + '★'.repeat(sv0[i]) : ''), (i === 3 && !CAR.has(3) ? '🔒 ' : '') + m.en + (sv0[i] ? ' ' + '★'.repeat(sv0[i]) : '')]), String(map), (m) => { if (+m === 3 && !CAR.has(3)) { Hub.toast(T('Lên cấp 3 để mở Núi lửa', 'Reach level 3 to unlock Volcano')); drawSeg(String(map)); return; } map = +m; Hub.set('map', map); reset(); });
Hub.on('restart', reset);
document.getElementById('hardt').onclick = () => { if (state === 'run' && st.wave > 0) { Hub.toast(T('Đổi độ khó khi bắt đầu ván mới', 'Change difficulty before a new game'), 1500); return; } hard = !hard; Hub.set('hard', hard); Hub.sound.play('click'); reset(); Hub.toast(hard ? T('💀 Khó: quái máu ×1,45, 10 mạng', '💀 Hard: foes ×1.45 HP, 10 lives') : T('Độ khó thường', 'Normal difficulty'), 1600); };
reset(); Hub.loop(update, render, 60).start();
window.__t = { CAR, get st() { return st; }, get state() { return state; }, tap, nextWave, setSpeed: (v) => { speed = v; } };
