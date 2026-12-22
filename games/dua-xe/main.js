// Đua Xe Phố – lách xe trên đường cao tốc, nhặt xu và bình nitro. Chế độ 2 người chia đôi màn hình, cùng một dòng xe công bằng.
import { Hub, T, canvas, keys, particles, text, prompt, seg, panel, career } from './kit.js';
import { net2p } from './net2p.js';
const W = 360, H = 600, C = canvas(W, H), P = particles();
const MODES = [['solo', 'Một mình', 'Solo'], ['hard', '⚠ Hai chiều', '⚠ Two-way'], ['duo', '2 người', '2 players']];
// [w25] 🌐 Online: mỗi người một máy, cùng hạt giống dòng xe; mỗi máy tự chạy đường của mình (lái mượt, không trễ), gửi vị trí ~12 lần/giây
// để máy kia vẽ xe bạn mờ + khoảng cách. Ai đâm trước thua (chủ phòng so thời điểm đâm). Không nâng cấp/giáp (công bằng), không tính kỷ lục.
const NET = net2p({
  title: () => T('Đua Xe Phố · Online', 'Street Racer · Online'),
  onEnter() { if (mode !== 'online') { mode = 'online'; drawSeg(mode); } reset(); },
  onStart(g) { seed = g.seed || 7; netStart(); },
  onResult(r) { netResult(r); },
  onExit() { mode = 'solo'; Hub.set('mode', mode); drawSeg(mode); reset(); },
  chip: 'br',
  decide: (a, b) => (!a ? 0 : !b ? 1 : a.t === b.t ? (a.d === b.d ? -1 : a.d > b.d ? 0 : 1) : a.t > b.t ? 0 : 1),
  early: () => true
});
if (NET.supported) MODES.push(['online', '🌐 Online', '🌐 Online']);
// [w21] ⚠ Hai chiều (Khó): nửa trái là làn ngược chiều – xe lao thẳng về phía bạn; xuất phát nhanh, xe dày hơn ngay từ đầu, điểm ×1,5
// Gara: tiêu xu (để dành qua các lượt) nâng cấp xe – nitro lâu hơn, giáp đỡ va chạm, nam châm hút xu
const UPG = [['nitro', 'Nitro', 'Nitro', 'lâu hơn', 'longer'], ['armor', 'Giáp', 'Armor', 'đỡ va', 'absorbs hits'], ['mag', 'Nam châm', 'Magnet', 'hút xu', 'pulls coins']];
const COST = [60, 150, 320, 600, 1000];
const CAR = career({
  missions: [
    { id: 'd', stat: 'dist', n: [500, 1000, 1800, 2800, 4000, 5500], vi: 'Chạy {n} m', en: 'Drive {n} m' },
    { id: 'c', stat: 'coins', n: [15, 30, 50, 80, 120], vi: 'Nhặt {n} xu trong một lượt', en: 'Grab {n} coins in a run' },
    { id: 'n', stat: 'near', n: [5, 10, 20, 35], vi: 'Lách sát nút {n} lần', en: '{n} near misses' },
    { id: 's', stat: 'smash', n: [3, 8, 15], vi: 'Húc bay {n} xe bằng nitro', en: 'Smash {n} cars with nitro' },
    { id: 'u', stat: 'nitro', n: [2, 4, 7], vi: 'Dùng {n} bình nitro', en: 'Use {n} nitro tanks' }
  ],
  unlocks: [{ lv: 2, vi: 'Sơn xe Xanh ngọc', en: 'Teal paint' }, { lv: 4, vi: 'Sơn xe Cam lửa', en: 'Flame paint' }, { lv: 5, vi: 'Khởi đầu nhanh hơn', en: 'Faster start' }, { lv: 7, vi: 'Sơn xe Vàng', en: 'Gold paint' }, { lv: 9, vi: 'Xu rơi nhiều hơn', en: 'More coins' }]
});
const TRAFFIC = ['#e8536f', '#f29c3c', '#9aa0b5', '#3fb47a', '#4a8fe0', '#c8b8a0', '#5a5470'];
const PAINT = [['#7b68c8', 1], ['#2fb8a8', 2], ['#f2683c', 4], ['#e8b52a', 7]];
const paint = () => PAINT.filter((p) => CAR.has(p[1])).pop()[0];
let bank = Hub.get('bank', 0), up = Object.assign({ nitro: 0, armor: 0, mag: 0 }, Hub.get('up', {}));
const SHOP = (i) => [W / 2 - 150 + i * 102, H / 2 + 60, 96, 78];
function buy(i) { const k = UPG[i][0], c = COST[up[k]]; if (c == null) return; if (bank < c) { Hub.sound.play('error'); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); return; } bank -= c; up[k]++; Hub.set('bank', bank); Hub.set('up', up); Hub.sound.play('bonus'); }
let mode = Hub.get('mode', 'solo'), roads, state, held, tg = 0, seed, drawSeg = () => {}, cdT = 0;
if (mode === 'online') mode = 'solo';
const fair = () => mode === 'duo' || mode === 'online';
function mk(seedv) { let s = seedv; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function road(x0, w, id) { return { x0, w, id, t: 0, armor: fair() ? 0 : up.armor > 0 ? Math.ceil(up.armor / 2) : 0, car: { x: x0 + w / 2, vx: 0 }, dist: 0, sp: mode === 'hard' ? 340 : !fair() && CAR.has(5) ? 320 : 260, smash: 0, nit: 0, cars: [], items: [], next: 300, r: mk(seed), coins: 0, alive: true, nitro: 0, shake: 0, near: 0 }; }
function reset() {
  if (mode === 'online') { netReset(); return; }
  seed = (Math.random() * 1e9) | 0 || 7; state = 'ready'; P.clear(); CAR.begin();
  roads = mode === 'duo' ? [road(0, 178, 0), road(182, 178, 1)] : [road(30, 300, 0)];
}
const lanes = (rd) => (rd.w > 200 ? 4 : 3);
function spawn(rd) {
  const two = mode === 'hard', n = lanes(rd), lw = rd.w / n, r = rd.r, k = Math.min(n - 1, 1 + (r() < Math.min(two ? 0.75 : 0.55, (two ? 0.3 : 0) + rd.dist / 20000) ? 1 : 0)), used = new Set();
  for (let i = 0; i < k; i++) { let l; do l = Math.floor(r() * n); while (used.has(l)); used.add(l); const onc = two && l < n / 2; rd.cars.push({ x: rd.x0 + lw * (l + 0.5), y: onc ? -160 : -80, v: onc ? -(90 + r() * 70) : 60 + r() * 90, onc, c: TRAFFIC[Math.floor(r() * 7)], truck: r() < 0.2 }); }
  const free = [...Array(n).keys()].filter((l) => !used.has(l)); const fl = free[Math.floor(r() * free.length)];
  if (r() < (!fair() && CAR.has(9) ? 0.7 : 0.55)) rd.items.push({ x: rd.x0 + lw * (fl + 0.5), y: -40, t: r() < 0.12 ? 'n' : 'c' });
  rd.next = (mode === 'hard' ? 200 : 170) + r() * 120 - Math.min(70, rd.dist / 300);
}
function start() { if (state === 'ready') { state = 'run'; Hub.started(); } }
function input(rd, dir) { rd.car.vx = dir; }
function crash(rd) {
  rd.alive = false; rd.shake = 0.4; P.burst(rd.car.x, H - 110, '#f29c3c', 24, 200); Hub.sound.play('lose'); Hub.vibrate && Hub.vibrate(80);
  if (mode === 'online') { NET.state(netSt(rd), true); NET.fin({ t: +rd.t.toFixed(3), d: Math.floor(rd.dist), c: rd.coins }); return; }
  if (roads.every((r) => !r.alive)) end();
  else if (mode === 'duo') { end(); }
}
function end() {
  if (state === 'over') return; state = 'over';
  if (mode === 'duo') { const a = roads[0], b = roads[1], w = a.alive ? 0 : b.alive ? 1 : (a.dist >= b.dist ? 0 : 1); Hub.unlock('duo');
    Hub.gameOver({ score: 0, mode, won: true, title: T('Người ', 'Player ') + (w + 1) + T(' thắng!', ' wins!'), lines: [T('Quãng đường: ', 'Distance: ') + Math.floor(a.dist / 10) + 'm – ' + Math.floor(b.dist / 10) + 'm'], delay: 1000, format: () => '–' }); return; }
  const rd = roads[0], m = Math.floor(rd.dist / 10), sc = Math.round((m + rd.coins * 10) * (mode === 'hard' ? 1.5 : 1));
  if (mode === 'hard' && m >= 1000) Hub.unlock('twoway');
  bank += rd.coins; Hub.set('bank', bank);
  Hub.gameOver({ score: sc, mode, title: T('Đâm xe rồi!', 'Crashed!'), lines: [m + ' m · ' + rd.coins + ' ' + T('xu', 'coins') + ' · ' + T('Gara: ', 'Garage: ') + bank + T(' xu', ' coins')].concat(CAR.end(m / 25 + rd.coins / 2)), delay: 1000 });
}
function update(dt) {
  tg += dt; P.update(dt);
  if (mode === 'online') { if (state === 'cd') { const p = Math.ceil(cdT); cdT -= dt; if (Math.ceil(cdT) !== p) Hub.sound.tone(cdT <= 0 ? 990 : 660, 0.12, 'square', 0.08); if (cdT <= 0) state = 'run'; } if (state === 'run' && roads[0].alive) NET.state(netSt(roads[0])); }
  const solo = mode === 'solo' || mode === 'hard';
  if (state === 'run') for (const rd of roads) {
    rd.shake = Math.max(0, rd.shake - dt); if (!rd.alive) continue;
    let dir = 0; const one = mode !== 'duo', L = rd.id === 0 ? (one ? ['ArrowLeft', 'KeyA'] : ['KeyA']) : ['ArrowLeft'], R = rd.id === 0 ? (one ? ['ArrowRight', 'KeyD'] : ['KeyD']) : ['ArrowRight'];
    if (L.some((k) => held.has(k))) dir -= 1; if (R.some((k) => held.has(k))) dir += 1; if (rd.touch) dir = rd.touch;
    rd.car.x += dir * 300 * (rd.w / 300 + 0.3) * dt; rd.car.x = Math.max(rd.x0 + 16, Math.min(rd.x0 + rd.w - 16, rd.car.x));
    rd.t += dt; rd.nitro = Math.max(0, rd.nitro - dt); const sp = rd.sp * (rd.nitro > 0 ? 1.6 : 1);
    rd.sp = Math.min(720, rd.sp + dt * 7); rd.dist += sp * dt; rd.next -= sp * dt; if (rd.next <= 0) spawn(rd);
    const cy = H - 110, cw = rd.w > 200 ? 30 : 24;
    for (const c of rd.cars) { c.y += (sp - c.v) * dt;
      const ch = c.truck ? 90 : 56; if (Math.abs(c.x - rd.car.x) < cw - 4 && Math.abs(c.y - cy) < (ch + 56) / 2 - 8) { if (rd.nitro > 0) { c.y = H + 200; P.burst(c.x, cy - 30, '#fff', 12, 150); rd.coins++; if (rd.id === 0 && solo) CAR.add('smash'); } else if (rd.armor > 0) { rd.armor--; c.y = H + 200; rd.shake = 0.25; P.burst(c.x, cy - 30, '#8cc4ef', 16, 160); Hub.sound.play('boom'); Hub.vibrate && Hub.vibrate(40); } else { crash(rd); break; } }
      if (!c.passed && c.y > cy + 40) { c.passed = 1; if (Math.abs(c.x - rd.car.x) < cw + 10) { rd.near++; if (solo) CAR.max('near', rd.near); P.text(rd.car.x, cy - 50, T('Sát nút!', 'Close!'), '#f2c14e'); if (rd.near >= 10 && solo) Hub.unlock('near'); } } }
    const magR = !fair() && up.mag ? 40 + up.mag * 25 : 0;
    for (const it of rd.items) { it.y += sp * dt; if (magR && it.t === 'c' && !it.got && Math.hypot(it.x - rd.car.x, it.y - cy) < magR) { it.x += (rd.car.x - it.x) * Math.min(1, dt * 10); it.y += (cy - it.y) * Math.min(1, dt * 10); } if (!it.got && Math.abs(it.x - rd.car.x) < 24 && Math.abs(it.y - cy) < 34) { it.got = 1; if (it.t === 'c') { rd.coins++; if (solo) CAR.max('coins', rd.coins); Hub.sound.tone(900, 0.05, 'square', 0.06); } else { rd.nitro = 3 + (!fair() ? up.nitro * 0.6 : 0); if (solo) { CAR.add('nitro'); Hub.unlock('nitro'); } Hub.sound.tone(300, 0.3, 'sawtooth', 0.12); } } }
    rd.cars = rd.cars.filter((c) => c.y < H + 120); rd.items = rd.items.filter((i) => i.y < H + 60 && !i.got);
    if (solo) { const m = rd.dist / 10; CAR.max('dist', Math.floor(m)); if (m >= 1000) Hub.unlock('km1'); if (m >= 3000) Hub.unlock('km3'); if (rd.coins >= 50) Hub.unlock('coin50'); }
  }
}
function shadeC(hex, k) { const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
const SH = {};
// xe nhìn từ trên: bánh, thân có mép tối, kính trước/sau, nóc xe, sọc, đèn
function car(ctx, x, y, w, h, c, me) {
  const k = c[0] === '#' && c.length === 7 ? c : '#999999', dk = SH[k + 'd'] || (SH[k + 'd'] = shadeC(k, -0.3)), lt = SH[k + 'l'] || (SH[k + 'l'] = shadeC(k, 0.3));
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.roundRect(x - w / 2 + 2, y - h / 2 + 5, w + 2, h, 9); ctx.fill();
  ctx.fillStyle = '#1f1d2b'; for (const sy of [-1, 1]) for (const sx of [-1, 1]) { ctx.beginPath(); ctx.roundRect(x + sx * (w / 2 - 1) - 3.5, y + sy * h * 0.3 - 6, 7, 12, 2.5); ctx.fill(); }
  ctx.fillStyle = dk; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 9); ctx.fill();
  ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x - w / 2 + 2, y - h / 2 + 1, w - 4, h - 3, 8); ctx.fill();
  const fy = me ? y - h / 2 + 9 : y + h / 2 - 21, ry = me ? y + h / 2 - 17 : y - h / 2 + 7;
  ctx.fillStyle = '#2b3046'; ctx.beginPath(); ctx.roundRect(x - w / 2 + 4, fy, w - 8, 12, [5, 5, 2, 2]); ctx.fill(); ctx.beginPath(); ctx.roundRect(x - w / 2 + 5, ry, w - 10, 9, 3); ctx.fill();
  ctx.fillStyle = 'rgba(160,200,255,.45)'; ctx.beginPath(); ctx.moveTo(x - w / 2 + 6, fy + 2); ctx.lineTo(x - w / 2 + 12, fy + 2); ctx.lineTo(x - w / 2 + 8, fy + 10); ctx.fill();
  ctx.fillStyle = lt; ctx.beginPath(); ctx.roundRect(x - w / 2 + 5, me ? fy + 14 : ry + 11, w - 10, h - 44, 5); ctx.fill();
  if (me) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(x - 2.5, y - h / 2 + 1, 5, h - 3); }
  ctx.fillStyle = me ? '#fff6b0' : '#ff8c8c'; ctx.beginPath(); ctx.roundRect(x - w / 2 + 3, y - h / 2 + (me ? 1 : h - 5), 6, 4, 2); ctx.roundRect(x + w / 2 - 9, y - h / 2 + (me ? 1 : h - 5), 6, 4, 2); ctx.fill();
  if (me) { ctx.fillStyle = '#e8536f'; ctx.fillRect(x - w / 2 + 3, y + h / 2 - 5, 6, 3); ctx.fillRect(x + w / 2 - 9, y + h / 2 - 5, 6, 3); }
}
let ASP = null, GRASS = null;
function grassPat(ctx) { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#72c283'; x.fillRect(0, 0, 64, 128); x.fillStyle = '#7fcf8e'; x.fillRect(0, 0, 64, 32); x.fillRect(0, 64, 64, 32);
  for (let i = 0; i < 140; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(20,80,40,.12)'; x.fillRect(Math.random() * 64, Math.random() * 128, 1.5, 3); }
  for (let i = 0; i < 5; i++) { x.fillStyle = ['#fff6b0', '#ffd0e2', '#ffffff'][i % 3]; x.beginPath(); x.arc(Math.random() * 64, Math.random() * 128, 1.6, 0, 7); x.fill(); } return ctx.createPattern(c, 'repeat'); }
function asphalt(ctx) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#55566c'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 160; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)'; x.fillRect(Math.random() * 64, Math.random() * 64, 1.5, 1.5); } return ctx.createPattern(c, 'repeat'); }
function render() {
  const ctx = C.ctx;
  // [w20 g1] lề cỏ có vệt cắt cỏ + hoa nhỏ (ảnh lặp vẽ sẵn, trôi theo quãng đường), cây có bóng đổ và tán hai tầng
  if (!GRASS) GRASS = grassPat(ctx); { const off = roads[0].dist % 128; ctx.save(); ctx.translate(0, off); ctx.fillStyle = GRASS; ctx.fillRect(0, -128, W, H + 128); ctx.restore(); }
  if (mode !== 'duo') { const off = roads[0].dist; for (let i = 0; i < 9; i++) { const y = ((i * 97 + off * 1) % (H + 80)) - 40; for (const x of [12, W - 14]) { if ((i + (x > 100)) % 3 === 0) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x + 1, y - 10, 3, 24); ctx.fillStyle = '#8c92aa'; ctx.fillRect(x - 1.5, y - 14, 3, 26); ctx.fillStyle = 'rgba(255,246,176,.35)'; ctx.beginPath(); ctx.arc(x, y - 15, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#fff6b0'; ctx.beginPath(); ctx.arc(x, y - 15, 3.5, 0, 7); ctx.fill(); } else { ctx.fillStyle = 'rgba(20,60,30,.28)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 6, 11, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = (i % 2) ? '#3d8f57' : '#4b9e62'; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.arc(x + (x < 100 ? 4 : -4), y - 7, 7, 0, 7); ctx.fill(); ctx.fillStyle = (i % 2) ? '#62b77a' : '#72c487'; ctx.beginPath(); ctx.arc(x - 2, y - 3, 5, 0, 7); ctx.arc(x + (x < 100 ? 3 : -3), y - 9, 3.5, 0, 7); ctx.fill(); } } } }
  for (const rd of roads) {
    ctx.save(); if (rd.shake) ctx.translate((Math.random() - 0.5) * 10 * rd.shake, 0);
    ctx.save(); ctx.beginPath(); ctx.rect(rd.x0, 0, rd.w, H); ctx.clip();
    if (!ASP) ASP = asphalt(ctx); const po = rd.dist % 64; ctx.save(); ctx.translate(0, po); ctx.fillStyle = ASP; ctx.fillRect(rd.x0, -64, rd.w, H + 64); ctx.restore();
    const ro = rd.dist % 40; for (let y = -40 + ro; y < H; y += 40) { ctx.fillStyle = '#e8536f'; ctx.fillRect(rd.x0, y, 7, 20); ctx.fillRect(rd.x0 + rd.w - 7, y, 7, 20); ctx.fillStyle = '#fff'; ctx.fillRect(rd.x0, y + 20, 7, 20); ctx.fillRect(rd.x0 + rd.w - 7, y + 20, 7, 20); }
    const n = lanes(rd), lw = rd.w / n, off = rd.dist % 60; ctx.fillStyle = 'rgba(255,255,255,.7)';
    for (let l = 1; l < n; l++) for (let y = -60 + off; y < H; y += 60) ctx.fillRect(rd.x0 + lw * l - 2, y, 4, 30);
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(rd.x0 + 9, 0, 2, H); ctx.fillRect(rd.x0 + rd.w - 11, 0, 2, H);
    { if (!rd.edge) { const g = ctx.createLinearGradient(rd.x0, 0, rd.x0 + rd.w, 0); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.12, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.03)'); g.addColorStop(0.88, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); rd.edge = g; } ctx.fillStyle = rd.edge; ctx.fillRect(rd.x0, 0, rd.w, H); }
    if (state === 'run' && rd.alive && (rd.nitro > 0 || rd.sp > 330) && !Hub.reducedMotion) { const k = rd.nitro > 0 ? 0.5 : Math.min(0.3, (rd.sp - 330) / 600); ctx.fillStyle = 'rgba(255,255,255,' + k.toFixed(2) + ')'; for (let q = 0; q < 6; q++) { const sx = rd.x0 + 14 + ((q * 53 + Math.floor(rd.dist / 7) * 17) % (rd.w - 28)), sy = ((q * 131 + rd.dist * 1.6) % (H + 60)) - 60; ctx.fillRect(sx, sy, 1.6, 34 + k * 40); } }
    const cw = rd.w > 200 ? 30 : 24;
    for (const it of rd.items) { if (it.t === 'c') { const sw = Math.abs(Math.cos(tg * 4 + it.y * 0.02)) * 0.8 + 0.2; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(it.x + 2, it.y + 4, 9 * sw, 8, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#d99a1c'; ctx.beginPath(); ctx.ellipse(it.x, it.y, 9 * sw, 9, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffd45e'; ctx.beginPath(); ctx.ellipse(it.x, it.y - 0.5, 7.5 * sw, 7.5, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(it.x - 2 * sw, it.y - 3, 2.2 * sw, 2.2, 0, 0, 7); ctx.fill(); } else { ctx.fillStyle = '#5ad8d0'; ctx.beginPath(); ctx.roundRect(it.x - 9, it.y - 13, 18, 26, 5); ctx.fill(); text(ctx, 'N', it.x, it.y + 5, 13, '#fff', 'center', 900); } }
    if (mode === 'hard') { const n = lanes(rd), lw = rd.w / n; ctx.fillStyle = '#f2c14e'; for (let y = (rd.dist * 0.5) % 40 - 40; y < H; y += 40) { ctx.fillRect(rd.x0 + lw * (n / 2) - 3, y, 2, 24); ctx.fillRect(rd.x0 + lw * (n / 2) + 1, y, 2, 24); } }
    for (const c of rd.cars) { if (c.onc) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.PI); car(ctx, 0, 0, cw, c.truck ? 90 : 56, c.c, false); ctx.restore(); } else car(ctx, c.x, c.y, cw, c.truck ? 90 : 56, c.c, false); }
    const pc = rd.id === 0 ? (mode === 'duo' ? '#7b68c8' : paint()) : '#e8536f';
    if (rd.nitro > 0) { ctx.fillStyle = 'rgba(90,216,208,.5)'; ctx.beginPath(); ctx.moveTo(rd.car.x - 8, H - 80); ctx.lineTo(rd.car.x, H - 50 + Math.random() * 20); ctx.lineTo(rd.car.x + 8, H - 80); ctx.fill(); }
    if (rd.alive || state !== 'over' || tg % 0.3 < 0.15) car(ctx, rd.car.x, H - 110, cw, 56, rd.alive ? pc : '#999', true);
    if (rd.armor > 0 && rd.alive) { ctx.strokeStyle = 'rgba(140,196,239,' + (0.55 + Math.sin(tg * 6) * 0.2) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(rd.car.x, H - 110, cw * 0.85, 38, 0, 0, 7); ctx.stroke(); }
    ctx.restore(); ctx.restore();
    const lx = rd.x0 + 10; text(ctx, Math.floor(rd.dist / 10) + ' m', lx, 28, 16, '#fff', 'left', 900); text(ctx, '● ' + rd.coins, lx, 48, 13, '#f2c14e', 'left', 800);
    if (mode === 'duo') text(ctx, 'P' + (rd.id + 1), rd.x0 + rd.w - 10, 28, 15, rd.id ? '#ffb3c3' : '#d3c9ff', 'right', 900);
  }
  if (mode === 'online') netDraw(ctx);
  P.draw(ctx);
  if (state === 'ready') prompt(ctx, W, mode === 'duo' ? H : 500, mode === 'duo' ? T('P1: A/D · P2: ←/→', 'P1: A/D · P2: ←/→') : T('Giữ trái/phải để lái', 'Hold left/right to steer'), mode === 'duo' ? T('Chạm nửa màn của mình để lái', 'Touch your half to steer') : T('Nitro giúp húc bay xe khác', 'Nitro smashes through cars'));
  if (state === 'ready' && !fair()) {
    ctx.fillStyle = 'rgba(53,45,92,.35)'; ctx.fillRect(0, 500, W, 100); CAR.draw(ctx, W / 2, 56, 300);
    panel(ctx, W / 2 - 150, H / 2 + 30, 300, 116, 16, 'rgba(255,255,255,.95)');
    text(ctx, T('Gara', 'Garage') + ' · ' + bank + T(' xu', ' coins'), W / 2 - 138, H / 2 + 50, 12, '#352d5c', 'left', 900);
    UPG.forEach((u, i) => { const [x, y, w, h] = SHOP(i), c = COST[up[u[0]]], ok = c != null && bank >= c; panel(ctx, x, y, w, h - 30, 12, ok ? '#f3eefb' : '#f2f0f6'); text(ctx, T(u[1], u[2]), x + w / 2, y + 18, 12, '#352d5c', 'center', 900); text(ctx, T(u[3], u[4]), x + w / 2, y + 32, 9, '#655e85', 'center', 700); for (let j = 0; j < 5; j++) { ctx.fillStyle = j < up[u[0]] ? '#f2c14e' : '#ddd6ec'; ctx.fillRect(x + 14 + j * 14, y + 38, 11, 4); } panel(ctx, x + 8, y + h - 26, w - 16, 22, 11, c == null ? '#3fb47a' : ok ? '#7b68c8' : '#c8c2d8'); text(ctx, c == null ? T('Tối đa', 'Max') : c + T(' xu', ''), x + w / 2, y + h - 11, 11, '#fff', 'center', 900); });
  }
}
held = keys((c) => { if (state === 'ready' && !fair() && ['Digit1', 'Digit2', 'Digit3'].includes(c)) return buy(+c.slice(5) - 1); if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space'].includes(c)) start(); });
const touches = new Map();
function retouch() { for (const rd of roads) rd.touch = 0; for (const [, p] of touches) { const rd = roads.find((r) => p.x >= r.x0 && p.x <= r.x0 + r.w) || roads[0]; rd.touch = p.x < rd.x0 + rd.w / 2 ? -1 : 1; } }
const at = (e) => { const r = C.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
C.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (Hub.paused || state === 'over') return; if (state === 'ready' && !fair()) { const p = at(e); for (let i = 0; i < 3; i++) { const [x, y, w, h] = SHOP(i); if (p.x >= x && p.x <= x + w && p.y >= y - 30 && p.y <= y + h) { buy(i); return; } } if (p.y > H / 2 + 30 && p.y < H / 2 + 146) return; } start(); touches.set(e.pointerId, at(e)); retouch(); });
C.cv.addEventListener('pointermove', (e) => { if (touches.has(e.pointerId)) { touches.set(e.pointerId, at(e)); retouch(); } });
const lift = (e) => { touches.delete(e.pointerId); retouch(); };
C.cv.addEventListener('pointerup', lift); C.cv.addEventListener('pointercancel', lift); C.cv.addEventListener('pointerleave', lift);
drawSeg = seg(MODES, mode, (m) => { if (mode === 'online' && m !== 'online') NET.leave(true); mode = m; if (m !== 'online') Hub.set('mode', m); reset(); }) || drawSeg;
Hub.on('restart', reset);
// ---------- [w25] Online ----------
function netSt(rd) { return { x: +((rd.car.x - rd.x0) / rd.w).toFixed(4), d: Math.round(rd.dist), a: rd.alive ? 1 : 0, n: rd.nitro > 0 ? 1 : 0, c: rd.coins }; }
function netReset() {
  if (NET.inMatch && roads && state !== 'over') { Hub.toast(T('Đang đua online – không chơi lại giữa chừng được', 'Online race in progress'), 1500); return; }
  state = 'wait'; P.clear(); roads = [road(30, 300, 0)];
  if (NET.active) NET.ready();
  else NET.open().then((ok) => { if (!ok && mode === 'online' && !NET.active) { mode = Hub.get('mode', 'solo'); drawSeg(mode); reset(); } });
}
function netStart() { if (mode !== 'online') { mode = 'online'; drawSeg(mode); } P.clear(); roads = [road(30, 300, 0)]; state = 'cd'; cdT = 3; tg = 0; Hub.started(); }
function netResult(r) {
  const rd = roads[0], me = r.mine || { d: Math.floor(rd.dist) }, foe = r.theirs || NET.peer.last || { d: 0 };
  state = 'over'; Hub.unlock('duo');
  Hub.gameOver({ score: null, mode: 'online', won: r.win, title: r.forfeit ? T('Đối thủ bỏ cuộc – bạn thắng!', 'Rival left – you win!') : r.win ? T('Bạn thắng!', 'You win!') : r.tie ? T('Hoà!', 'Draw!') : T('Bạn thua!', 'You lose!'),
    lines: [T('Bạn', 'You') + ': ' + Math.floor(me.d / 10) + ' m', NET.foeName + ': ' + Math.floor((foe.d || 0) / 10) + ' m', T('Tỉ số: ', 'Score: ') + r.wins[0] + ' – ' + r.wins[1]],
    againLabel: NET.active ? T('Đấu lại', 'Rematch') : T('Tạo phòng mới', 'New room'), delay: r.forfeit ? 0 : 900 });
}
const GH = '#ff5fa2';
function netDraw(ctx) {
  const rd = roads[0], cw = 30, s = NET.sample(20);
  if (s && state !== 'wait') {
    const gx = rd.x0 + s.x * rd.w, rel = s.d - rd.dist, gy = H - 110 - rel;
    if (gy > -30 && gy < H + 30) { ctx.save(); ctx.globalAlpha = s.a ? 0.5 : 0.25; car(ctx, gx, gy, cw, 56, s.a ? GH : '#999', true); ctx.restore(); text(ctx, NET.foeName, gx, gy - 36, 11, '#fff', 'center', 900); }
    else { const up = gy <= -30, y = up ? 70 : H - 24; ctx.fillStyle = 'rgba(255,95,162,.85)'; ctx.beginPath(); ctx.moveTo(gx, up ? y - 14 : y + 14); ctx.lineTo(gx - 10, y); ctx.lineTo(gx + 10, y); ctx.fill(); text(ctx, (up ? '+' : '−') + Math.round(Math.abs(rel) / 10) + ' m', gx, up ? y + 16 : y - 6, 12, '#fff', 'center', 900); }
    text(ctx, NET.foeName.slice(0, 12), rd.x0 + rd.w - 10, 28, 13, '#ffb3d4', 'right', 900); text(ctx, Math.floor(s.d / 10) + ' m' + (s.a ? '' : ' 💥'), rd.x0 + rd.w - 10, 46, 13, '#fff', 'right', 800);
  }
  if (state === 'cd') prompt(ctx, W, H, String(Math.max(1, Math.ceil(cdT))), T('Giữ trái/phải để lái · ai đâm trước thua', 'Hold left/right · first to crash loses'));
  else if (state === 'wait') prompt(ctx, W, H, '🌐 Online', T('Đang chờ đối thủ…', 'Waiting for your rival…'));
  else if (state === 'run' && !rd.alive) { panel(ctx, W / 2 - 120, H / 2 - 24, 240, 48, 14, 'rgba(255,255,255,.92)'); text(ctx, T('Đâm xe! Chờ kết quả…', 'Crashed! Waiting…'), W / 2, H / 2 + 6, 15, '#352d5c', 'center', 900); }
}
reset(); Hub.loop(update, render, 120).start();
window.__t = { CAR, buy, get bank() { return bank; }, set bank(v) { bank = v; }, get roads() { return roads; }, get state() { return state; }, start, input, net: NET, crash: () => crash(roads[0]) };
