// Tô Màu Lan Tỏa – chọn màu để vùng từ góc trên trái loang ra phủ kín bàn trong số lượt cho phép.
import { newPuzzle, flood, region, solved, greedyMove } from './logic.js';
import { fit16 } from './fit16.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const cv = $('cv');
const SZ = 420;
const COLORS = ['#e8536f', '#5bb8e8', '#f2c14e', '#5cc49a', '#a88be8', '#f29c5c'];
const CB = ['#d55e00', '#56b4e9', '#f0e442', '#009e73', '#cc79a7', '#0072b2'];
const SYM = ['●', '■', '▲', '◆', '★', '✚'];
let p = null, mode = Hub.get('mode', 's14'), anim = null, raf = 0, done = false, hinted = false;
const view = fit16(cv, SZ, SZ, { top: document.querySelector('.hdr'), onResize: () => draw() });
const ctx = view.ctx;
const col = (c) => (Hub.settings.colorblind ? CB : COLORS)[c];

function begin(fresh) {
  const saved = !fresh && Hub.load();
  if (saved && saved.p && saved.p.mode === mode && !(mode === 'daily' && saved.p.seed !== Hub.daily.seed)) p = saved.p;
  else p = newPuzzle(mode, mode === 'daily' ? Hub.daily.seed : (Math.random() * 1e9) | 0);
  done = false; hinted = false; anim = null;
  Hub.started(); buttons(); hud(); draw();
}
function hud() {
  const left = p.limit - p.moves;
  $('moves').textContent = p.moves + ' / ' + p.limit;
  $('moves').parentElement.classList.toggle('low', left <= 3);
  const size = region(p.grid, p.n).size;
  $('pct').textContent = Math.floor(size / (p.n * p.n) * 100) + '%';
  $('undo').disabled = !p.hist.length || done;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
}
function buttons() {
  const box = $('pal'); box.innerHTML = '';
  for (let c = 0; c < p.k; c++) {
    const b = document.createElement('button');
    b.className = 'sw'; b.dataset.c = c; b.style.background = col(c);
    b.setAttribute('aria-label', T('Màu ', 'Colour ') + (c + 1));
    b.innerHTML = '<span>' + (Hub.settings.colorblind ? SYM[c] : '') + '</span><kbd>' + (c + 1) + '</kbd>';
    b.onclick = () => pick(c);
    box.appendChild(b);
  }
  markCurrent();
}
function markCurrent() { document.querySelectorAll('.sw').forEach((b) => { const cur = +b.dataset.c === p.grid[0]; b.classList.toggle('cur', cur); b.disabled = cur || done; }); }
function pick(c) {
  if (done || Hub.paused || c === p.grid[0] || c >= p.k) return;
  const before = p.grid, beforeReg = region(before, p.n);
  p.hist.push(before); if (p.hist.length > 60) p.hist.shift();
  p.grid = flood(before, p.n, c); p.moves++;
  // hoạt cảnh: ô mới gộp vào loang theo khoảng cách
  const after = region(p.grid, p.n), t0 = performance.now(), from = {};
  for (const i of after.cells) if (beforeReg.dist[i] < 0 || before[i] !== c) from[i] = before[i];
  anim = { t0, from, dist: after.dist, max: Math.max(...after.dist) };
  const gained = after.size - beforeReg.size;
  Hub.sound.tone(300 + Math.min(600, gained * 12), 0.09, 'triangle', 0.14);
  if (gained >= 20) Hub.vibrate(10);
  hud(); markCurrent(); tick();
  if (solved(p.grid)) win();
  else if (p.moves >= p.limit) lose();
  else Hub.save({ p });
}
function win() {
  done = true; Hub.clearSave(); hud(); markCurrent();
  const left = p.limit - p.moves;
  Hub.unlock('win_' + (mode === 'daily' ? 's14' : mode));
  if (left >= 3) Hub.unlock('spare');
  if (p.moves < p.par) Hub.unlock('beat');
  if (!hinted && mode === 's18') Hub.unlock('nohint18');
  if (mode === 'daily') { if (!Hub.daily.done()) Hub.daily.complete({ moves: p.moves }); Hub.unlock('daily'); }
  setTimeout(() => Hub.sound.play('win'), 250);
  Hub.gameOver({ won: true, score: p.moves, lower: true, format: (v) => v + T(' lượt', ' moves'), mode, title: T('Phủ kín rồi! 🎉', 'All filled! 🎉'), lines: [T('Dùng ', 'Used ') + p.moves + '/' + p.limit + T(' lượt', ' moves') + (p.moves < p.par ? ' · ' + T('giỏi hơn máy!', 'beat the computer!') : '')], delay: 700 });
}
function lose() {
  done = true; Hub.clearSave(); hud(); markCurrent(); Hub.sound.play('lose');
  const pct = Math.floor(region(p.grid, p.n).size / (p.n * p.n) * 100);
  Hub.gameOver({ won: false, record: false, title: T('Hết lượt mất rồi', 'Out of moves'), lines: [T('Đã phủ ', 'Covered ') + pct + '%'], delay: 500 });
}
function hint() {
  if (done) return;
  hinted = true;
  const c = greedyMove(p.grid, p.n, p.k);
  const b = document.querySelector('.sw[data-c="' + c + '"]');
  if (b) { b.classList.remove('hint'); void b.offsetWidth; b.classList.add('hint'); }
}
function undo() {
  if (done || !p.hist.length) return;
  p.grid = p.hist.pop(); p.moves--; anim = null;
  Hub.sound.play('click'); hud(); markCurrent(); draw(); Hub.save({ p });
}
const pops = [];
function draw() {
  if (!p) return;
  const n = p.n, cs = SZ / n, now = performance.now();
  const dark = document.documentElement.dataset.theme === 'dark';
  ctx.fillStyle = dark ? '#252040' : '#fff'; ctx.fillRect(0, 0, SZ, SZ);
  let still = false;
  const cb = Hub.settings.colorblind;
  if (cb) { ctx.font = Math.round(cs * 0.5) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; }
  for (let i = 0; i < n * n; i++) {
    let c = p.grid[i];
    if (anim && anim.from[i] !== undefined && !Hub.reducedMotion) {
      const due = anim.t0 + anim.dist[i] * 22;
      if (now < due) { c = anim.from[i]; still = true; }
    }
    const x = (i % n) * cs, y = ((i / n) | 0) * cs;
    ctx.fillStyle = col(c); ctx.fillRect(x, y, cs + 0.6, cs + 0.6);
    // ô có khối nổi nhẹ: viền sáng trên-trái, bóng dưới-phải
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(x, y, cs, cs * 0.14); ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(x, y + cs * 0.86, cs, cs * 0.14);
    if (anim && anim.from[i] !== undefined && !Hub.reducedMotion) { const k = (now - (anim.t0 + anim.dist[i] * 22)) / 200; if (k >= 0 && k < 1) { still = true; pops.push(i, k); } }
    if (cb) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillText(SYM[c], x + cs / 2, y + cs / 2 + 1); }
  }
  // ô vừa đổi màu nảy lên một nhịp (vẽ sau cùng để nằm trên các ô bên cạnh)
  for (let j = 0; j < pops.length; j += 2) { const i = pops[j], k = pops[j + 1], s = 1 + Math.sin(k * Math.PI) * 0.22, x = (i % n) * cs + cs / 2, y = ((i / n) | 0) * cs + cs / 2, h = cs * s / 2; ctx.fillStyle = col(p.grid[i]); ctx.beginPath(); ctx.roundRect(x - h, y - h, h * 2, h * 2, cs * 0.18); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,' + (0.35 * (1 - k)).toFixed(3) + ')'; ctx.fill(); }
  pops.length = 0;
  // viền vùng đang sở hữu
  const reg = region(p.grid, p.n).dist;
  ctx.strokeStyle = dark ? '#fff' : '#352d5c'; ctx.lineWidth = 2.5; ctx.beginPath();
  for (let i = 0; i < n * n; i++) {
    if (reg[i] < 0) continue;
    const x = (i % n) * cs, y = ((i / n) | 0) * cs, cx = i % n, cy = (i / n) | 0;
    if (cy === 0 || reg[i - n] < 0) { ctx.moveTo(x, y); ctx.lineTo(x + cs, y); }
    if (cy === n - 1 || reg[i + n] < 0) { ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y + cs); }
    if (cx === 0 || reg[i - 1] < 0) { ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
    if (cx === n - 1 || reg[i + 1] < 0) { ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs); }
  }
  ctx.stroke();
  if (still) tick(); else anim = null;
}
function tick() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
// chạm vào một ô trên bàn = chọn màu của ô đó
cv.addEventListener('click', (e) => {
  if (!p) return;
  const b = cv.getBoundingClientRect(), n = p.n;
  const x = Math.floor((e.clientX - b.left) / b.width * n), y = Math.floor((e.clientY - b.top) / b.height * n);
  if (x >= 0 && y >= 0 && x < n && y < n) pick(p.grid[y * n + x]);
});
addEventListener('keydown', (e) => {
  const d = '123456'.indexOf(e.key);
  if (d >= 0) pick(d);
  else if ((e.key === 'z' || e.key === 'u') && !e.metaKey) undo();
  else if (e.key === 'h') hint();
});
$('undo').onclick = undo;
$('hint').onclick = hint;
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); Hub.clearSave(); begin(true); }; });
function labels() {
  const dd = Hub.daily.done();
  const m = { s12: '12×12', s14: '14×14', s18: '18×18', daily: '📅 ' + T('Hôm nay', 'Today') + (dd ? ' ✅' : '') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; });
  $('undo').innerHTML = '↶ <span class="lbl">' + T('Hoàn tác', 'Undo') + '</span>'; $('undo').setAttribute('aria-label', T('Hoàn tác', 'Undo'));
  $('hint').innerHTML = '💡 <span class="lbl">' + T('Gợi ý', 'Hint') + '</span>'; $('hint').setAttribute('aria-label', T('Gợi ý', 'Hint'));
  $('lm').textContent = T('Lượt', 'Moves'); $('lp').textContent = T('Đã phủ', 'Filled');
}
Hub.on('restart', () => { Hub.clearSave(); begin(true); });
Hub.on('settings', () => { labels(); if (p) { buttons(); draw(); } });
labels();
begin(false);
