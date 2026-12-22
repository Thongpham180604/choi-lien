// Xếp Khối 10×10 – kéo thả 3 khối vào bàn, xóa hàng/cột đầy.
import { N, newGame, place, canPlace, shapeCells, shapeSize, fullLines, fitsAnywhere, advGame, advSpec, advStars, gemsLeft, ADV_LEN, GEM, STONE, BOMB, bombStep } from './logic.js';
import { fit16 } from './fit16.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const cv = document.getElementById('cv');
// [w19] hai bố cục: dọc (khay dưới bàn) và ngang (khay thành cột bên phải) – máy ngang/iPad/máy tính bàn chơi to gần gấp rưỡi
const C = 32, BX = 20, BY = 16, TY = 360, TH = 170;
const APP = document.querySelector('.app'), isWide = () => APP.clientWidth > APP.clientHeight * 1.15;
let WIDE = isWide(), W = WIDE ? 590 : 360, H = WIDE ? 352 : 540;
let s, drag = null, fx = [], pops = [], kb = null, raf = 0, ended = false;
const view = fit16(cv, W, H, { top: document.querySelector('.hdr'), onResize: () => draw() });
const ctx = view.ctx;
new ResizeObserver(() => { const w = isWide(); if (w === WIDE) return; WIDE = w; W = w ? 590 : 360; H = w ? 352 : 540; drag = null; view.setSize(W, H); draw(); }).observe(APP);
const COLORS = ['#7b68c8', '#ef8aa8', '#5bb8e8', '#f2c14e', '#5cc49a', '#f29c5c', '#a88be8'];
const CB = ['#0072b2', '#cc79a7', '#56b4e9', '#f0e442', '#009e73', '#d55e00', '#999999'];
const scoreEl = document.getElementById('score'), bestEl = document.getElementById('best'), streakEl = document.getElementById('streak');

const col = (k) => (Hub.settings.colorblind ? CB : COLORS)[k % 7];
let mode = Hub.get('mode', 'adv'), al = Hub.get('al', 0);
const advAll = () => Hub.get('astars', {});
const modeEl = document.getElementById('modes'), lvEl = document.getElementById('lvbar');
function bars() {
  modeEl.innerHTML = '<button data-m="adv" aria-pressed="' + (mode === 'adv') + '">' + T('Phiêu lưu', 'Adventure') + '</button><button data-m="classic" aria-pressed="' + (mode === 'classic') + '">' + T('Cổ điển', 'Classic') + '</button><button data-m="bomb" aria-pressed="' + (mode === 'bomb') + '">💣 ' + T('Bom', 'Bombs') + '</button>';
  lvEl.hidden = mode !== 'adv';
  if (mode === 'adv') { const k = advAll()[al] || 0, max = Hub.get('amax', 0); lvEl.innerHTML = '<button class="ib" data-l="-1" ' + (al <= 0 ? 'disabled' : '') + ' aria-label="' + T('Màn trước', 'Previous') + '">‹</button><span><b>' + T('Màn ', 'Level ') + (al + 1) + '</b><small>' + '★'.repeat(k) + '☆'.repeat(3 - k) + ' · 3★ ≤ ' + advSpec(al).par + T(' khối', ' pieces') + '</small></span><button class="ib" data-l="1" ' + (al >= max ? 'disabled' : '') + ' aria-label="' + T('Màn sau', 'Next') + '">›</button>'; }
}
modeEl.onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === mode) return; mode = b.dataset.m; Hub.set('mode', mode); Hub.sound.play('click'); reset(); };
lvEl.onclick = (e) => { const b = e.target.closest('[data-l]'); if (!b || b.disabled) return; al = Math.max(0, Math.min(Hub.get('amax', 0), al + +b.dataset.l)); Hub.set('al', al); Hub.sound.play('click'); reset(); };
// Ô đá và ô ngọc
function stone(x, y, size) { ctx.fillStyle = '#9a93ad'; ctx.beginPath(); ctx.roundRect(x + 1, y + 1, size - 2, size - 2, 5); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.arc(x + size * 0.35, y + size * 0.4, size * 0.12, 0, 7); ctx.arc(x + size * 0.65, y + size * 0.65, size * 0.09, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 5, y + size - 7); ctx.lineTo(x + size * 0.45, y + size * 0.55); ctx.stroke(); }
function gem(x, y, size, a = 1) {
  ctx.globalAlpha = a; ctx.fillStyle = '#fff7e0'; ctx.beginPath(); ctx.roundRect(x + 1, y + 1, size - 2, size - 2, 5); ctx.fill();
  const cx = x + size / 2, cy = y + size / 2, r = size * 0.36, t = performance.now() / 600;
  ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy - r * 0.2); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy - r * 0.2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,' + (0.45 + 0.25 * Math.sin(t + x)) + ')'; ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.45, cy - r * 0.2); ctx.lineTo(cx - r * 0.45, cy - r * 0.2); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
}
function reset() {
  s = mode === 'adv' ? advGame(al) : newGame(); if (mode === 'bomb') { s.bombs = {}; s.bomb = true; } drag = null; kb = null; fx = []; pops = []; ended = false;
  bars(); Hub.started(); hud(); draw(); Hub.save({ s });
}
function hud() {
  if (s.adv != null) { scoreEl.textContent = (s.gems - s.gemsLeft) + '/' + s.gems; bestEl.textContent = s.placed; }
  else { scoreEl.textContent = s.score; bestEl.textContent = Math.max(Hub.best(s.bomb ? 'bomb' : 'classic') || 0, s.score); }
  document.querySelectorAll('[data-adv]').forEach((el) => { el.textContent = s.adv != null ? T(...el.dataset.adv.split('|')) : T(el.dataset.vi, el.dataset.en); });
  streakEl.textContent = s.streak > 1 ? '🔥 ×' + s.streak : '';
}
function slotRect(i) { return WIDE ? { x: 362, y: 4 + i * 115, w: 222, h: 115 } : { x: i * (W / 3), y: TY, w: W / 3, h: TH }; }
const TS = 22; // cỡ ô trong khay
function trayOrigin(i, k) {
  const { w, h } = shapeSize(k), r = slotRect(i);
  return [r.x + (r.w - w * TS) / 2, r.y + (r.h - h * TS) / 2];
}
function block(x, y, size, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  const r = Math.max(3, size * 0.18);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 1, y + 1, size - 2, size - 2, r); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, (size - 6) * 0.38, r * 0.7); ctx.fill();
  ctx.globalAlpha = 1;
}
// Vị trí ô trên bàn mà khối đang kéo sẽ rơi vào
function dropCell() {
  if (!drag) return null;
  const k = s.tray[drag.slot];
  const x = Math.round((drag.x - drag.ox - BX) / C), y = Math.round((drag.y - drag.oy - BY) / C);
  return { k, x, y, ok: canPlace(s.grid, k, x, y) };
}
function previewLines(k, x, y) {
  const g = s.grid.slice();
  for (const [dx, dy] of shapeCells(k)) g[(y + dy) * N + x + dx] = 1;
  const { rows, cols } = fullLines(g);
  const set = new Set();
  rows.forEach((r) => { for (let j = 0; j < N; j++) set.add(r * N + j); });
  cols.forEach((c) => { for (let j = 0; j < N; j++) set.add(j * N + c); });
  return set;
}
function draw() {
  if (!s) return;
  const dark = document.documentElement.dataset.theme === 'dark';
  ctx.clearRect(0, 0, W, H);
  // bàn
  ctx.fillStyle = dark ? '#2c2645' : '#efe8fb';
  ctx.beginPath(); ctx.roundRect(BX - 6, BY - 6, N * C + 12, N * C + 12, 14); ctx.fill();
  let ghost = null, glow = new Set();
  if (drag && drag.moved) ghost = dropCell();
  if (kb && s.tray[kb.slot] != null) ghost = { k: s.tray[kb.slot], x: kb.x, y: kb.y, ok: canPlace(s.grid, s.tray[kb.slot], kb.x, kb.y) };
  if (ghost && ghost.ok) glow = previewLines(ghost.k, ghost.x, ghost.y);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = s.grid[y * N + x], px = BX + x * C, py = BY + y * C;
    if (v === BOMB) { block(px, py, C, '#3b3456', 1); const n = s.bombs ? s.bombs[y * N + x] : 0; ctx.fillStyle = n <= 3 ? '#ff5d7a' : '#ffd166'; ctx.font = '900 ' + Math.round(C * 0.5) + 'px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n != null ? n : '', px + C / 2, py + C / 2 + 1); ctx.font = Math.round(C * 0.32) + 'px system-ui'; ctx.fillText('💣', px + C * 0.78, py + C * 0.24); }
    else if (v === STONE) stone(px, py, C);
    else if (v === GEM) gem(px, py, C, glow.has(y * N + x) ? 0.6 : 1);
    else if (v) block(px, py, C, col(v - 1), glow.has(y * N + x) ? 0.6 : 1);
    else { ctx.fillStyle = dark ? '#3a3358' : '#fffdfb'; ctx.beginPath(); ctx.roundRect(px + 1.5, py + 1.5, C - 3, C - 3, 5); ctx.fill(); }
  }
  if (ghost) {
    const cells = shapeCells(ghost.k);
    if (ghost.ok) {
      for (const i of glow) { const x = i % N, y = (i / N) | 0; ctx.fillStyle = 'rgba(242,193,78,.45)'; ctx.fillRect(BX + x * C, BY + y * C, C, C); }
      for (const [dx, dy] of cells) block(BX + (ghost.x + dx) * C, BY + (ghost.y + dy) * C, C, col(ghost.k), 0.45);
    } else if (kb) {
      for (const [dx, dy] of cells) { const x = ghost.x + dx, y = ghost.y + dy; if (x >= 0 && y >= 0 && x < N && y < N) { ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 2; ctx.strokeRect(BX + x * C + 3, BY + y * C + 3, C - 6, C - 6); } }
    }
  }
  // hiệu ứng xóa
  const now = performance.now();
  fx = fx.filter((f) => now - f.t < 380);
  for (const f of fx) {
    const p = (now - f.t) / 380, sz = C * (1 - p * 0.8);
    const x = f.i % N, y = (f.i / N) | 0;
    block(BX + x * C + (C - sz) / 2, BY + y * C + (C - sz) / 2, sz, f.c, 1 - p);
  }
  // khay
  for (let i = 0; i < 3; i++) {
    const k = s.tray[i]; if (k == null) continue;
    const fits = fitsAnywhere(s.grid, k);
    if (kb && kb.slot === i) { const r = slotRect(i); ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16, 12); ctx.stroke(); }
    if (drag && drag.slot === i && drag.moved) continue;
    const [ox, oy] = trayOrigin(i, k);
    for (const [dx, dy] of shapeCells(k)) block(ox + dx * TS, oy + dy * TS, TS, col(k), fits ? 1 : 0.28);
  }
  if (drag && drag.moved) {
    const k = s.tray[drag.slot];
    for (const [dx, dy] of shapeCells(k)) block(drag.x - drag.ox + dx * C, drag.y - drag.oy + dy * C, C, col(k), 0.95);
  }
  // điểm bay
  pops = pops.filter((p) => now - p.t < 900);
  ctx.textAlign = 'center'; ctx.font = '800 22px system-ui, sans-serif';
  for (const p of pops) {
    const q = (now - p.t) / 900;
    ctx.globalAlpha = 1 - q; ctx.fillStyle = dark ? '#fff' : '#5a46b0';
    ctx.fillText(p.text, p.x, p.y - q * 40); ctx.globalAlpha = 1;
  }
  if (fx.length || pops.length) tick();
}
function tick() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
function toCanvas(e) { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; }
function commit(slot, x, y) {
  const k = s.tray[slot];
  const before = s.grid.slice();
  const r = place(s, slot, x, y, Math.random, k + 1);
  if (!r) { Hub.sound.play('error'); return false; }
  const t = performance.now();
  for (const i of r.cleared) fx.push({ i, t, c: before[i] === BOMB ? '#ff5d7a' : before[i] === GEM ? '#e8536f' : before[i] === STONE ? '#9a93ad' : col((before[i] || k + 1) - 1) });
  if (s.bomb) { const bs = bombStep(s, Math.random); if (bs.defused) { Hub.sound.play('bonus'); pops.push({ text: '💣✓ +' + 50 * bs.defused, x: W / 2, y: BY + N * C / 2 + 30, t }); } if (bs.spawned >= 0) { Hub.sound.tone(220, 0.12, 'square', 0.1); } if (bs.exploded) { Hub.sound.play('boom'); Hub.vibrate([80, 40, 80]); } }
  if (s.adv != null) { const g0 = s.gemsLeft; s.gemsLeft = gemsLeft(s.grid); if (s.gemsLeft < g0) { Hub.sound.play('bonus'); pops.push({ text: '💎 ' + (s.gems - s.gemsLeft) + '/' + s.gems, x: W / 2, y: BY + N * C / 2, t }); } }
  Hub.sound.play(r.lines ? (r.lines >= 2 ? 'bonus' : 'merge') : 'move');
  if (r.lines) {
    Hub.vibrate(r.lines >= 2 ? 30 : 15);
    const cells = shapeCells(k), cx = BX + (x + cells.reduce((a, c) => a + c[0], 0) / cells.length + 0.5) * C, cy = BY + (y + cells.reduce((a, c) => a + c[1], 0) / cells.length) * C;
    pops.push({ text: '+' + r.gain + (r.streak > 1 ? '  🔥' + r.streak : ''), x: Math.min(W - 60, Math.max(60, cx)), y: cy, t });
    if (r.lines >= 2) Hub.unlock('double');
    if (r.lines >= 3) Hub.unlock('triple');
    if (r.streak >= 5) Hub.unlock('streak');
    if (r.perfect) { Hub.unlock('perfect'); Hub.toast(T('Sạch bàn! +300', 'Board clear! +300')); }
  }
  if (s.score >= 1000) Hub.unlock('s1000');
  if (s.score >= 3000) Hub.unlock('s3000');
  if (kb && s.tray[kb.slot] == null) { const n = s.tray.findIndex((t) => t != null); kb.slot = n < 0 ? 0 : n; }
  hud(); draw();
  if (s.adv != null && !s.gemsLeft) advWin();
  else if (s.over) gameOver(); else Hub.save({ s });
  return true;
}
function advWin() {
  if (ended) return; ended = true; s.over = true; Hub.clearSave();
  const sp = advSpec(s.adv), k = advStars(s.placed, sp), all = advAll(), done = s.adv;
  if (k > (all[done] || 0)) { all[done] = k; Hub.set('astars', all); }
  if (done + 1 > Hub.get('amax', 0)) Hub.set('amax', Math.min(ADV_LEN - 1, done + 1));
  if (done + 1 >= 10) Hub.unlock('adv10'); if (done + 1 >= ADV_LEN) Hub.unlock('adv40');
  const nx = done < ADV_LEN - 1; if (nx) Hub.set('al', done + 1); al = done;
  const total = Object.values(all).reduce((a, b) => a + b, 0);
  Hub.gameOver({ next: nx ? () => { al = done + 1; reset(); } : undefined, won: true, score: total, mode: 'adv', format: (v) => v + ' ★', title: T('Nhặt đủ ngọc – qua màn ', 'All gems collected – level ') + (done + 1) + '!', lines: ['★'.repeat(k) + '☆'.repeat(3 - k) + ' · ' + s.placed + T(' khối đã đặt', ' pieces placed')], delay: 700 });
}
function gameOver() {
  if (ended) return; ended = true;
  if (s.adv != null) { Hub.clearSave(); Hub.sound.play('lose'); Hub.gameOver({ won: false, record: false, title: T('Hết chỗ đặt khối!', 'No room left!'), lines: [T('Màn ', 'Level ') + (s.adv + 1) + ' · ' + T('còn ', '') + s.gemsLeft + T(' ngọc', ' gems left'), T('Mẹo: ưu tiên xóa hàng có ngọc, chừa chỗ cho khối 3×3.', 'Tip: clear gem lines first and keep room for 3×3 pieces.')], delay: 700 }); return; }
  Hub.clearSave();
  Hub.sound.play('lose');
  const boom = s.bomb && s.bombs && Object.values(s.bombs).some((n) => n <= 0);
  if (s.bomb && s.lines >= 30) Hub.unlock('bomb30');
  Hub.gameOver({ score: s.score, mode: s.bomb ? 'bomb' : 'classic', title: boom ? T('Bom nổ!', 'Boom!') : T('Hết chỗ đặt khối!', 'No room left!'), lines: [T('Đã xóa ', 'Lines cleared: ') + s.lines + T(' hàng/cột', '')], delay: 700 });
}
cv.addEventListener('pointerdown', (e) => {
  if (!s || s.over || Hub.paused) return;
  const [x, y] = toCanvas(e);
  if (WIDE ? x < 352 : y < TY - 10) return;
  const slot = WIDE ? Math.max(0, Math.min(2, Math.floor((y - 4) / 115))) : Math.min(2, Math.floor(x / (W / 3))), k = s.tray[slot];
  if (k == null) return;
  const { w, h } = shapeSize(k);
  // khối nổi lên phía trên ngón tay để không bị che
  const lift = e.pointerType === 'mouse' ? 0 : C * 1.6;
  drag = { slot, x, y, ox: (w * C) / 2, oy: h * C + lift - (e.pointerType === 'mouse' ? h * C / 2 : 0), moved: false, sx: x, sy: y };
  kb = null;
  cv.setPointerCapture(e.pointerId);
  Hub.sound.play('click');
});
cv.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const [x, y] = toCanvas(e);
  drag.x = x; drag.y = y;
  if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) > 4) drag.moved = true;
  tick();
});
function endDrag(e) {
  if (!drag) return;
  const c = drag.moved ? dropCell() : null, d = drag; drag = null;
  if (!d.moved) { kb = { slot: d.slot, x: 3, y: 3 }; clampKb(); draw(); return; } // chạm không kéo: chọn khối để dùng phím
  if (c && c.ok && e.type === 'pointerup') commit(d.slot, c.x, c.y); else draw();
}
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', endDrag);
// Bàn phím: 1/2/3 hoặc phím B chọn khối, mũi tên di chuyển, Space/Enter đặt
Hub.input.onDir((d) => {
  if (!s || s.over || Hub.paused) return;
  if (!kb) { const n = s.tray.findIndex((t) => t != null); kb = { slot: n < 0 ? 0 : n, x: 3, y: 3 }; }
  const dx = d === 'left' ? -1 : d === 'right' ? 1 : 0, dy = d === 'up' ? -1 : d === 'down' ? 1 : 0;
  const k = s.tray[kb.slot]; const { w, h } = k != null ? shapeSize(k) : { w: 1, h: 1 };
  kb.x = Math.max(0, Math.min(N - w, kb.x + dx)); kb.y = Math.max(0, Math.min(N - h, kb.y + dy));
  draw();
});
function cycle() { if (!kb) kb = { slot: -1, x: 3, y: 3 }; for (let j = 1; j <= 3; j++) { const n = (kb.slot + j) % 3; if (s.tray[n] != null) { kb.slot = n; break; } } clampKb(); draw(); }
function clampKb() { const k = s.tray[kb.slot]; if (k == null) return; const { w, h } = shapeSize(k); kb.x = Math.min(kb.x, N - w); kb.y = Math.min(kb.y, N - h); }
Hub.input.onAction((a) => {
  if (!s || s.over || Hub.paused) return;
  if (a === 'b') return cycle();
  if (!kb) return cycle();
  if (s.tray[kb.slot] != null) commit(kb.slot, kb.x, kb.y);
});
addEventListener('keydown', (e) => {
  if (!s || s.over) return;
  const n = '123'.indexOf(e.key);
  if (n >= 0 && s.tray[n] != null) { if (!kb) kb = { slot: n, x: 3, y: 3 }; kb.slot = n; clampKb(); draw(); }
});
Hub.on('restart', reset);
function labels() { document.querySelectorAll('[data-en]').forEach((el) => { el.textContent = T(el.dataset.vi, el.dataset.en); }); }
Hub.on('settings', () => { labels(); bars(); hud(); draw(); });
labels();
const saved = Hub.load();
if (saved && saved.s && Array.isArray(saved.s.grid) && !saved.s.over && (saved.s.adv != null) === (mode === 'adv') && !!saved.s.bomb === (mode === 'bomb')) { s = saved.s; if (s.adv != null) al = s.adv; bars(); Hub.started(); hud(); draw(); } else reset();
window.__xk = { get s() { return s; }, commit, reset };
