// Xếp Khối 10×10 – kéo thả 3 khối vào bàn, xóa hàng/cột đầy.
import { N, newGame, place, canPlace, shapeCells, shapeSize, fullLines, fitsAnywhere } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const cv = document.getElementById('cv');
const W = 360, H = 540, C = 32, BX = 20, BY = 16, TY = 360, TH = 170;
let s, drag = null, fx = [], pops = [], kb = null, raf = 0, ended = false;
const view = Hub.fitCanvas(cv, W, H, () => draw());
const ctx = view.ctx;
const COLORS = ['#7b68c8', '#ef8aa8', '#5bb8e8', '#f2c14e', '#5cc49a', '#f29c5c', '#a88be8'];
const CB = ['#0072b2', '#cc79a7', '#56b4e9', '#f0e442', '#009e73', '#d55e00', '#999999'];
const scoreEl = document.getElementById('score'), bestEl = document.getElementById('best'), streakEl = document.getElementById('streak');

const col = (k) => (Hub.settings.colorblind ? CB : COLORS)[k % 7];
function reset() {
  s = newGame(); drag = null; kb = null; fx = []; pops = []; ended = false;
  Hub.started(); hud(); draw(); Hub.save({ s });
}
function hud() {
  scoreEl.textContent = s.score;
  bestEl.textContent = Math.max(Hub.best('classic') || 0, s.score);
  streakEl.textContent = s.streak > 1 ? '🔥 ×' + s.streak : '';
}
function slotRect(i) { return { x: i * (W / 3), y: TY, w: W / 3, h: TH }; }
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
    if (v) block(px, py, C, col(v - 1), glow.has(y * N + x) ? 0.6 : 1);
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
  for (const i of r.cleared) fx.push({ i, t, c: col((before[i] || k + 1) - 1) });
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
  if (s.over) gameOver(); else Hub.save({ s });
  return true;
}
function gameOver() {
  if (ended) return; ended = true;
  Hub.clearSave();
  Hub.sound.play('lose');
  Hub.gameOver({ score: s.score, mode: 'classic', title: T('Hết chỗ đặt khối!', 'No room left!'), lines: [T('Đã xóa ', 'Lines cleared: ') + s.lines + T(' hàng/cột', '')], delay: 700 });
}
cv.addEventListener('pointerdown', (e) => {
  if (!s || s.over || Hub.paused) return;
  const [x, y] = toCanvas(e);
  if (y < TY - 10) return;
  const slot = Math.min(2, Math.floor(x / (W / 3))), k = s.tray[slot];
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
Hub.on('settings', () => { labels(); draw(); });
labels();
const saved = Hub.load();
if (saved && saved.s && Array.isArray(saved.s.grid) && !saved.s.over) { s = saved.s; Hub.started(); hud(); draw(); } else reset();
