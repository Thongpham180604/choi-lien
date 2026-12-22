// Bắn Bong Bóng – ngắm, bắn, ghép từ 3 bóng cùng màu để nổ; bóng hết chỗ bám sẽ rơi.
import { R, W, H, LIMIT_Y, cellPos, cluster, floating, makeGrid, pushRow, snapCell, place, trim, lowestY, colorsLeft, advLevel, advStars, ADV_LEN, MASK_NAMES } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const cv = document.getElementById('cv');
const view = Hub.fitCanvas(cv, W, H);
const COLORS = ['#e8536f', '#3f8fe0', '#f2b134', '#3fb47a', '#9b6be0', '#2fc0c9'];
const CB = ['#d55e00', '#0072b2', '#f0e442', '#009e73', '#cc79a7', '#56b4e9'];
const SHAPES = ['●', '■', '▲', '◆', '★', '✚'];
const SX = W / 2, SY = 515;

let mode = Hub.get('mode', 'adv');
let g, parity, score, cur, next, shot, aim, misses, over, parts, falling, combo, nColors, shotsTotal, started;
// Phiêu lưu: màn hiện tại, số phát còn lại, sao từng màn
let al = Hub.get('al', 0), lvl = null, shotsLeft = 0;
const adv = () => mode === 'adv', advStarsAll = () => Hub.get('astars', {});
const lvbar = document.getElementById('lvbar');
function drawBar() {
  lvbar.hidden = !adv(); if (!adv()) return;
  const max = Hub.get('amax', 0), k = advStarsAll()[al] || 0, nm = MASK_NAMES[lvl.spec.mask];
  lvbar.innerHTML = '<button class="ib" data-l="-1" ' + (al <= 0 ? 'disabled' : '') + ' aria-label="' + T('Màn trước', 'Previous') + '">‹</button><span><b>' + T('Màn ', 'Level ') + (al + 1) + '</b> <i>' + '★'.repeat(k) + '☆'.repeat(3 - k) + '</i><small>' + T(nm[0], nm[1]) + ' · ' + lvl.colors + T(' màu', ' colours') + '</small></span><button class="ib" data-l="1" ' + (al >= max ? 'disabled' : '') + ' aria-label="' + T('Màn sau', 'Next') + '">›</button>';
}
lvbar.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (!b || b.disabled || (started && !over)) return; al = Math.max(0, Math.min(Hub.get('amax', 0), al + +b.dataset.l)); Hub.set('al', al); Hub.sound.play('click'); reset(); });

function rnd() { return Math.random(); }
function pickColor() { const left = colorsLeft(g); const pool = left.length ? left : [0]; return pool[Math.floor(Math.random() * pool.length)]; }
function reset() {
  nColors = mode === 'easy' ? 4 : mode === 'hard' ? 6 : 5;
  parity = 0;
  if (adv()) { lvl = advLevel(al); g = lvl.g.map((r) => r.slice()); nColors = lvl.colors; shotsLeft = lvl.shots; }
  else g = makeGrid(mode === 'easy' ? 5 : 6, nColors, rnd, parity);
  score = 0; misses = 0; over = false; parts = []; falling = []; shot = null; combo = 0; shotsTotal = 0; started = false;
  cur = pickColor(); next = pickColor(); aim = -Math.PI / 2;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  drawBar();
  Hub.started();
}
function advWin() {
  over = true; Hub.music.stop();
  const k = advStars(shotsLeft, lvl.shots), all = advStarsAll();
  if (k > (all[al] || 0)) { all[al] = k; Hub.set('astars', all); }
  if (al + 1 > Hub.get('amax', 0)) Hub.set('amax', Math.min(ADV_LEN - 1, al + 1));
  const total = Object.values(all).reduce((a, b) => a + b, 0), done = al;
  if (done + 1 >= 10) Hub.unlock('adv10'); if (done + 1 >= ADV_LEN) Hub.unlock('adv60'); if (k === 3) Hub.unlock('adv3');
  const nx = al < ADV_LEN - 1; if (nx) Hub.set('al', al + 1);
  Hub.gameOver({ next: nx ? () => { Hub.music.stop(); al++; reset(); } : undefined, won: true, score: total, mode: 'adv', format: (v) => v + ' ★', title: T('Qua màn ', 'Level ') + (done + 1) + '!', lines: ['★'.repeat(k) + '☆'.repeat(3 - k) + ' · ' + T('còn ', '') + shotsLeft + T(' phát', ' shots left'), T('Điểm ván: ', 'Score: ') + score], delay: 800 });
}
function advFail(why) {
  over = true; Hub.music.stop();
  Hub.gameOver({ won: false, record: false, title: why, lines: [T('Màn ', 'Level ') + (al + 1) + ' · ' + T('mẹo: bắn vào chỗ nối để cả chùm rơi', 'tip: hit the joints so whole clusters drop')], delay: 700 });
}
const missLimit = () => (mode === 'easy' ? 7 : mode === 'hard' ? 4 : 5);
function fire() {
  if (shot || over || Hub.paused) return;
  if (adv() && shotsLeft <= 0) return;
  if (!started) { started = true; Hub.music.start(110); }
  if (adv()) shotsLeft--;
  const sp = 760;
  shot = { x: SX, y: SY, vx: Math.cos(aim) * sp, vy: Math.sin(aim) * sp, c: cur };
  cur = next; next = pickColor();
  Hub.sound.play('click');
}
function swap() { if (shot || over) return; [cur, next] = [next, cur]; Hub.sound.play('open'); }
function land(x, y) {
  const cell = snapCell(g, x, y, parity);
  const s = shot; shot = null;
  if (!cell) return;
  place(g, cell[0], cell[1], s.c, parity);
  shotsTotal++;
  const grp = cluster(g, cell[0], cell[1], parity);
  if (grp.length >= 3) {
    combo++;
    for (const [r, c] of grp) { const p = cellPos(r, c, parity); burst(p.x, p.y, g[r][c]); g[r][c] = -1; }
    const fl = floating(g, parity);
    for (const [r, c] of fl) { const p = cellPos(r, c, parity); falling.push({ x: p.x, y: p.y, vy: 0, vx: (Math.random() - 0.5) * 120, c: g[r][c] }); g[r][c] = -1; }
    const gain = grp.length * 10 + fl.length * 20 * Math.max(1, fl.length >= 5 ? 2 : 1) + (combo > 1 ? combo * 10 : 0);
    score += gain; { const p0 = cellPos(cell[0], cell[1], parity); floats.push({ x: p0.x, y: p0.y, t: 0, s: '+' + gain + (combo > 1 ? ' ×' + combo : '') }); } if (fl.length >= 5) flashT = 0.6;
    Hub.sound.play(fl.length ? 'bonus' : 'merge', grp.length);
    Hub.vibrate(fl.length ? [15, 20, 15] : 12);
    if (fl.length >= 8) Hub.unlock('avalanche');
    if (grp.length >= 6) Hub.unlock('big');
    if (combo >= 5) Hub.unlock('combo5');
    trim(g);
  } else {
    combo = 0; misses++; Hub.sound.play('move');
    if (!adv() && misses >= missLimit()) { misses = 0; parity = pushRow(g, nColors, rnd, parity); Hub.sound.play('flag'); }
  }
  if (adv()) {
    if (!colorsLeft(g).length) { score += 1000 + shotsLeft * 50; Hub.unlock('clear'); return advWin(); }
    if (lowestY(g, parity) + R > LIMIT_Y) return advFail(T('Bóng chạm vạch rồi!', 'The bubbles reached the line!'));
    if (shotsLeft <= 0) return advFail(T('Hết bóng để bắn!', 'Out of shots!'));
  }
  if (!colorsLeft(g).length) {
    score += 1000; Hub.unlock('clear'); Hub.sound.play('win'); Hub.toast('✨ ' + T('Sạch bàn! +1000', 'Board cleared! +1000'));
    parity = 0; g = makeGrid(6, nColors, rnd, parity);
  }
  if (!colorsLeft(g).includes(cur)) cur = pickColor();
  if (!colorsLeft(g).includes(next)) next = pickColor();
  if (score >= 3000) Hub.unlock('s3000');
  if (lowestY(g, parity) + R > LIMIT_Y) end();
}
function end() {
  over = true; Hub.music.stop();
  Hub.gameOver({ score, mode, title: T('Bóng chạm vạch rồi!', 'The bubbles reached the line!'), lines: [T('Số phát bắn', 'Shots') + ': ' + shotsTotal] });
}
let floats = [], ringsFx = [], flashT = 0;
function burst(x, y, c) { if (Hub.reducedMotion) return; ringsFx.push({ x, y, c, t: 0 }); for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, s = 60 + Math.random() * 120; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.45, c }); } }
function update(dt) {
  let j = 0; for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; if (p.life > 0) parts[j++] = p; } parts.length = j;
  j = 0; for (const f of floats) { f.t += dt; f.y -= 40 * dt; if (f.t < 1) floats[j++] = f; } floats.length = j;
  j = 0; for (const r of ringsFx) { r.t += dt; if (r.t < 0.35) ringsFx[j++] = r; } ringsFx.length = j; flashT = Math.max(0, flashT - dt * 3);
  for (const f of falling) { f.vy += 1400 * dt; f.y += f.vy * dt; f.x += f.vx * dt; }
  falling = falling.filter((f) => f.y < H + 30);
  if (!shot || over) return;
  const steps = 4;
  for (let k = 0; k < steps && shot; k++) {
    shot.x += shot.vx * dt / steps; shot.y += shot.vy * dt / steps;
    if (shot.x < R) { shot.x = R; shot.vx = Math.abs(shot.vx); Hub.sound.play('open'); }
    if (shot.x > W - R) { shot.x = W - R; shot.vx = -Math.abs(shot.vx); Hub.sound.play('open'); }
    if (shot.y <= R) { land(shot.x, R); break; }
    let hit = false;
    for (let r = 0; r < g.length && !hit; r++) for (let c = 0; c < g[r].length; c++) {
      if (g[r][c] < 0) continue;
      const p = cellPos(r, c, parity);
      if ((p.x - shot.x) ** 2 + (p.y - shot.y) ** 2 < (2 * R * 0.86) ** 2) { hit = true; break; }
    }
    if (hit) land(shot.x, shot.y);
  }
}
function setAim(e) {
  const b = cv.getBoundingClientRect();
  const x = (e.clientX - b.left) / b.width * W, y = (e.clientY - b.top) / b.height * H;
  let a = Math.atan2(y - SY, x - SX);
  if (a > 0) a = a > Math.PI / 2 ? -Math.PI + 0.1 : -0.1;
  aim = Math.max(-Math.PI + 0.1, Math.min(-0.1, a));
  return { x, y };
}
const pal = () => (Hub.settings.colorblind ? CB : COLORS);
// Vẽ sẵn mỗi màu bóng một lần ra canvas phụ rồi dán lại – nhanh hơn nhiều so với tạo gradient mỗi khung hình.
const sprites = new Map();
function sprite(c, r) {
  const sc = Math.max(1, Math.ceil(view.scale || 1));
  const key = c + ':' + r + ':' + sc + ':' + (Hub.settings.colorblind ? 1 : 0);
  let cv2 = sprites.get(key);
  if (cv2) return cv2;
  cv2 = document.createElement('canvas'); cv2.width = cv2.height = Math.ceil(r * 2 * sc) + 2;
  const x = cv2.getContext('2d'); x.scale(sc, sc);
  const col = pal()[c], m = r + 1 / sc;
  const gr = x.createRadialGradient(m - r * 0.35, m - r * 0.4, r * 0.1, m, m, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.22, col); gr.addColorStop(0.8, col); gr.addColorStop(1, dim(col));
  x.fillStyle = gr; x.beginPath(); x.arc(m, m, r - 1, 0, 7); x.fill();
  x.strokeStyle = 'rgba(0,0,0,.14)'; x.lineWidth = 1; x.stroke();
  // vệt phản chiếu cong + chấm sáng – bóng trông bóng loáng như kẹo
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = r * 0.14; x.lineCap = 'round'; x.beginPath(); x.arc(m, m, r * 0.68, Math.PI * 1.05, Math.PI * 1.45); x.stroke();
  x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.ellipse(m + r * 0.25, m + r * 0.42, r * 0.38, r * 0.16, -0.3, 0, 7); x.fill();
  if (Hub.settings.colorblind) { x.fillStyle = 'rgba(255,255,255,.9)'; x.font = '700 ' + Math.round(r) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(SHAPES[c], m, m + 1); }
  sprites.set(key, cv2);
  return cv2;
}
function dim(c) { const n = parseInt(c.slice(1), 16), f = (v) => Math.round(v * 0.7); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
function bubble(ctx, x, y, c, r = R) {
  const sp = sprite(c, r), d = sp.width / Math.max(1, Math.ceil(view.scale || 1));
  ctx.drawImage(sp, x - d / 2, y - d / 2, d, d);
}
function hitsAny(x, y) {
  for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++) {
    if (g[r][c] < 0) continue;
    const p = cellPos(r, c, parity);
    if ((p.x - x) ** 2 + (p.y - y) ** 2 < (2 * R * 0.86) ** 2) return true;
  }
  return false;
}
let bgC = null;
function render() {
  const ctx = view.ctx;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  if (!bgC || bgC.dark !== dark || bgC.ctx !== ctx) { const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, dark ? '#252040' : '#f3eefb'); bg.addColorStop(1, dark ? '#1b1730' : '#fdf3e7'); bgC = { g: bg, dark, ctx }; }
  ctx.fillStyle = bgC.g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = dark ? 'rgba(255,255,255,.03)' : 'rgba(123,104,200,.05)'; for (let yy = 12; yy < LIMIT_Y; yy += 24) for (let xx = (yy / 24 % 2) * 12 + 6; xx < W; xx += 24) { ctx.beginPath(); ctx.arc(xx, yy, 2, 0, 7); ctx.fill(); }
  // vạch giới hạn
  ctx.strokeStyle = 'rgba(232,83,111,.5)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, LIMIT_Y); ctx.lineTo(W, LIMIT_Y); ctx.stroke(); ctx.setLineDash([]);
  g.forEach((row, r) => row.forEach((v, c) => { if (v >= 0) { const p = cellPos(r, c, parity); bubble(ctx, p.x, p.y, v); } }));
  for (const f of falling) bubble(ctx, f.x, f.y, f.c);
  for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life * 2.2); ctx.fillStyle = pal()[p.c]; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 7); ctx.fill(); }
  ctx.lineWidth = 3; for (const r of ringsFx) { ctx.globalAlpha = 1 - r.t / 0.35; ctx.strokeStyle = pal()[r.c]; ctx.beginPath(); ctx.arc(r.x, r.y, R * (0.8 + r.t * 3), 0, 7); ctx.stroke(); }
  ctx.globalAlpha = 1;
  ctx.font = '900 16px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 4;
  for (const f of floats) { ctx.globalAlpha = Math.min(1, (1 - f.t) * 2); ctx.strokeStyle = 'rgba(40,30,80,.5)'; ctx.strokeText(f.s, f.x, f.y); ctx.fillStyle = '#fff'; ctx.fillText(f.s, f.x, f.y); }
  ctx.globalAlpha = 1;
  if (flashT > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (flashT * 0.35).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  // đường ngắm (một lần nảy)
  if (!shot && !over) {
    ctx.fillStyle = dark ? 'rgba(255,255,255,.55)' : 'rgba(108,88,191,.55)';
    let x = SX, y = SY, vx = Math.cos(aim), vy = Math.sin(aim), bounces = 0;
    for (let i = 0; i < 46 && y > R; i++) {
      x += vx * 11; y += vy * 11;
      if (x < R || x > W - R) { vx = -vx; x = Math.max(R, Math.min(W - R, x)); if (++bounces > 1) break; }
      if (hitsAny(x, y)) break;
      if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill(); }
    }
  }
  // bệ bắn
  ctx.fillStyle = dark ? '#3a3260' : '#e7e0f5'; ctx.beginPath(); ctx.arc(SX, SY + 6, 34, Math.PI, 0); ctx.fill();
  ctx.save(); ctx.translate(SX, SY); ctx.rotate(aim + Math.PI / 2); ctx.fillStyle = dark ? '#6c5fb0' : '#a99be0'; ctx.beginPath(); ctx.moveTo(-7, -R - 4); ctx.lineTo(0, -R - 16); ctx.lineTo(7, -R - 4); ctx.closePath(); ctx.fill(); ctx.restore();
  if (!over) bubble(ctx, SX, SY, cur);
  if (shot) { ctx.globalAlpha = 0.25; bubble(ctx, shot.x - shot.vx * 0.02, shot.y - shot.vy * 0.02, shot.c, R * 0.8); ctx.globalAlpha = 1; bubble(ctx, shot.x, shot.y, shot.c); }
  bubble(ctx, SX + 56, SY + 16, next, R * 0.75);
  ctx.fillStyle = dark ? '#bcb4d9' : '#655e85'; ctx.font = '700 11px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(T('tiếp ⇄', 'next ⇄'), SX + 56, SY + 38);
  // HUD
  ctx.fillStyle = dark ? '#f3effc' : '#352d5c'; ctx.font = '800 16px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(T('Điểm ', 'Score ') + score, 10, H - 20);
  ctx.textAlign = 'right'; ctx.font = '700 11px "Be Vietnam Pro",sans-serif';
  if (adv()) {
    ctx.font = '800 20px "Be Vietnam Pro",sans-serif'; ctx.fillStyle = shotsLeft <= 3 ? '#e8536f' : dark ? '#f3effc' : '#352d5c';
    ctx.fillText(String(shotsLeft), W - 10, H - 30); ctx.font = '700 11px "Be Vietnam Pro",sans-serif'; ctx.fillText(T('phát còn lại', 'shots left'), W - 10, H - 12);
    return;
  }
  const left = missLimit() - misses;
  ctx.fillText(T('hàng mới', 'new row'), W - 10, H - 12);
  for (let i = 0; i < missLimit(); i++) { ctx.fillStyle = i < left ? '#7b68c8' : 'rgba(123,104,200,.2)'; ctx.beginPath(); ctx.arc(W - 14 - i * 10, H - 30, 3.5, 0, 7); ctx.fill(); }
}

let pressed = false;
cv.addEventListener('pointerdown', (e) => {
  if (over || Hub.paused) return;
  const p = setAim(e);
  if (Math.hypot(p.x - (SX + 56), p.y - (SY + 16)) < 28) { swap(); return; }
  pressed = true;
  if (e.pointerType === 'mouse') { fire(); pressed = false; }
});
cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || pressed) setAim(e); });
cv.addEventListener('pointerup', (e) => { if (pressed) { pressed = false; const p = setAim(e); if (p.y < SY - 10) fire(); } });
cv.addEventListener('pointercancel', () => { pressed = false; });
window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft') aim = Math.max(-Math.PI + 0.1, aim - 0.05);
  else if (e.code === 'ArrowRight') aim = Math.min(-0.1, aim + 0.05);
  else if (e.code === 'KeyX' || e.code === 'KeyS') swap();
});
Hub.input.onAction((a) => { if (a === 'a') fire(); else if (a === 'b') swap(); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); Hub.music.stop(); b.blur(); reset(); }; });
Hub.on('restart', () => { Hub.music.stop(); reset(); });
Hub.on('pause', () => Hub.music.stop());
Hub.on('resume', () => { if (started && !over) Hub.music.start(110); });
function labels() { if (lvl) drawBar(); const m = { adv: T('Phiêu lưu', 'Adventure'), easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') }; document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; }); }
Hub.on('settings', labels); labels();
reset();
Hub.loop(update, render, 120).start();


window.__bb2 = { get g() { return g; }, get shotsLeft() { return shotsLeft; }, get over() { return over; }, get lvl() { return lvl; } };
window.__bb = { win: () => advWin(), get al() { return al; }, get mode() { return mode; } };
