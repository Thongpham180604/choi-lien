// Nối Điểm Cùng Màu – nối các cặp điểm cùng màu, phủ kín mọi ô, các đường không được cắt nhau.
import { PACKS, level, generate, neighbors, check } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const S = 450;
const cv = $('cv');
const view = Hub.fitCanvas(cv, S, S);
const COLORS = ['#e8536f', '#3f8fe0', '#f2b134', '#3fb47a', '#9b6be0', '#f07d3a', '#2fc0c9', '#e46fc4', '#8a6b4e', '#7a8a99'];
const CB = ['#d55e00', '#0072b2', '#f0e442', '#009e73', '#cc79a7', '#e69f00', '#56b4e9', '#882255', '#999933', '#555555'];

let pack = Hub.get('pack', 's5');
let progress = Hub.get('progress', {}); // { 's5': { 0: 3, ... } } số sao
let puz, cur, paths, drawing = -1, lastColor = -1, moves = 0, hinted = false, won = false, dailyMode = false;
// [w21] ⏱ Đua giờ: 120 giây, giải liên tiếp bàn ngẫu nhiên lớn dần (5×5 → 9×9), mỗi bàn giải xong +15s/ +n giây, không gợi ý
const TR = { on: false, end: 0, solved: 0, timer: 0, pausedAt: 0 };
function trialSize() { return Math.min(9, 5 + Math.floor(TR.solved / 3)); }
function trialTick() {
  if (!TR.on) return;
  if (Hub.paused) return;
  const left = Math.max(0, (TR.end - performance.now()) / 1000);
  $('title').textContent = '⏱ ' + Math.ceil(left) + 's · ✅ ' + TR.solved;
  $('title').classList.toggle('low', left < 15);
  if (left <= 0 && !won) {
    TR.on = false; clearInterval(TR.timer); won = true; Hub.sound.play('lose');
    if (TR.solved >= 8) Hub.unlock('trial8');
    Hub.gameOver({ won: TR.solved > 0, score: TR.solved, mode: 'trial', title: T('Hết giờ!', "Time's up!"), lines: [T('Đã giải ', 'Solved ') + TR.solved + T(' bàn', ' puzzles') + ' · ' + T('bàn lớn nhất ', 'largest ') + trialSize() + '×' + trialSize()], delay: 300 });
  }
}
Hub.on('pause', () => { TR.pausedAt = performance.now(); });
Hub.on('resume', () => { if (TR.pausedAt && TR.on) TR.end += performance.now() - TR.pausedAt; TR.pausedAt = 0; });
function startTrial() { TR.on = true; TR.solved = 0; TR.end = performance.now() + 120000; clearInterval(TR.timer); TR.timer = setInterval(trialTick, 200); nextTrial(); }
function nextTrial() { dailyMode = false; cur = -1; puz = generate(trialSize(), (Math.random() * 1e9) >>> 0); begin(); trialTick(); }

function packStats(id) { const p = progress[id] || {}; return Object.keys(p).length; }
function totalSolved() { return PACKS.reduce((s, p) => s + packStats(p.id), 0); }
function unlockedUpTo(id) { const p = progress[id] || {}; let i = 0; while (p[i] != null) i++; return i + 2; }

function showMenu() {
  $('menu').hidden = false; $('play').hidden = true;
  $('packs').innerHTML = PACKS.map((p) => '<button data-pack="' + p.id + '" aria-pressed="' + (p.id === pack) + '">' + p.n + '×' + p.n + '</button>').join('');
  const pk = PACKS.find((p) => p.id === pack), pr = progress[pack] || {};
  $('progress').textContent = T('Đã giải', 'Solved') + ' ' + packStats(pack) + '/' + pk.levels + ' · ' + T('Tổng', 'Total') + ' ' + totalSolved();
  const max = unlockedUpTo(pack);
  let html = '';
  for (let i = 0; i < pk.levels; i++) {
    const stars = pr[i];
    const locked = i >= max;
    html += '<button data-lv="' + i + '" class="' + (stars != null ? 'done' : '') + (locked ? ' locked' : '') + (!locked && stars == null && !html.includes(' cur') ? ' cur' : '') + '"' + (locked ? ' aria-disabled="true"' : '') + ' aria-label="' + T('Màn ', 'Level ') + (i + 1) + '">' + (locked ? '🔒' : i + 1) + (stars != null ? '<small>' + '⭐'.repeat(stars) + '</small>' : '') + '</button>';
  }
  $('levels').innerHTML = html;
  const dd = Hub.daily.done();
  $('daily').querySelector('span').textContent = T('Thử thách hằng ngày', 'Daily puzzle') + ' ' + Hub.daily.label() + (dd ? ' ✅' : '');
}
$('packs').onclick = (e) => { const b = e.target.closest('[data-pack]'); if (b) { pack = b.dataset.pack; Hub.set('pack', pack); Hub.sound.play('click'); showMenu(); } };
$('levels').onclick = (e) => {
  const b = e.target.closest('[data-lv]'); if (!b) return;
  if (b.classList.contains('locked')) { Hub.sound.play('error'); b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], 220); if (performance.now() - (window.__lt || 0) > 1800) { window.__lt = performance.now(); Hub.toast(T('Giải màn trước để mở khóa', 'Solve the previous level first')); } return; }
  start(+b.dataset.lv);
};
$('daily').onclick = () => startDaily();
$('trial').onclick = () => startTrial();
$('back').onclick = () => { Hub.clearSave(); TR.on = false; clearInterval(TR.timer); $('title').classList.remove('low'); showMenu(); };

function start(idx) {
  TR.on = false; clearInterval(TR.timer); $('title').classList.remove('low');
  dailyMode = false; cur = idx; puz = level(pack, idx); begin();
}
function startDaily() {
  TR.on = false; clearInterval(TR.timer); $('title').classList.remove('low');
  dailyMode = true; cur = -1; puz = generate(7, Hub.daily.seed); begin();
}
function begin() {
  paths = puz.dots.map((d) => []); moves = 0; lastColor = -1; hinted = false; won = false; drawing = -1;
  $('menu').hidden = true; $('play').hidden = false;
  $('title').textContent = dailyMode ? '📅 ' + Hub.daily.label() : puz.n + '×' + puz.n + ' · ' + T('Màn ', 'Lv ') + (cur + 1);
  $('next').disabled = true;
  Hub.started(); hud(); persist();
}
function hud() {
  const r = check(puz, paths);
  $('flows').textContent = r.connected + '/' + puz.dots.length;
  const dotCells = new Set(puz.dots.flat());
  let filled = 0; const used = new Set(paths.flat());
  for (let i = 0; i < puz.n * puz.n; i++) if (used.has(i) || dotCells.has(i)) filled++;
  $('fill').textContent = Math.round(filled / (puz.n * puz.n) * 100) + '%';
  return r;
}
const cs = () => S / puz.n;
function cellAt(e) {
  const b = cv.getBoundingClientRect();
  const c = Math.floor((e.clientX - b.left) / b.width * puz.n), r = Math.floor((e.clientY - b.top) / b.height * puz.n);
  return c < 0 || r < 0 || c >= puz.n || r >= puz.n ? -1 : r * puz.n + c;
}
const dotColor = (i) => puz.dots.findIndex((d) => d[0] === i || d[1] === i);
const pathOf = (i) => paths.findIndex((p) => p.includes(i));
const complete = (k) => { const p = paths[k], d = puz.dots[k]; return p.length >= 2 && d.includes(p[0]) && d.includes(p[p.length - 1]) && p[0] !== p[p.length - 1]; };

cv.addEventListener('pointerdown', (e) => {
  if (won || Hub.paused) return;
  const i = cellAt(e); if (i < 0) return;
  const dk = dotColor(i);
  if (dk >= 0) { paths[dk] = [i]; drawing = dk; }
  else { const k = pathOf(i); if (k < 0) return; paths[k] = paths[k].slice(0, paths[k].indexOf(i) + 1); drawing = k; }
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* */ }
  Hub.sound.play('click'); hud();
});
cv.addEventListener('pointermove', (e) => {
  if (drawing < 0) return;
  const j = cellAt(e); if (j < 0) return;
  let guard = 0;
  while (guard++ < 20) {
    const p = paths[drawing], last = p[p.length - 1];
    if (last === j) break;
    const n = puz.n, lr = Math.floor(last / n), lc = last % n, jr = Math.floor(j / n), jc = j % n;
    const step = Math.abs(jr - lr) >= Math.abs(jc - lc) ? last + Math.sign(jr - lr) * n : last + Math.sign(jc - lc);
    if (!stepTo(step)) break;
  }
});
function stepTo(x) {
  const k = drawing, p = paths[k];
  const idx = p.indexOf(x);
  if (idx >= 0) { paths[k] = p.slice(0, idx + 1); hud(); return true; }
  if (complete(k)) return false;
  const dk = dotColor(x);
  if (dk >= 0 && dk !== k) return false;
  if (dk === k) { p.push(x); Hub.sound.play('merge', k + 2); Hub.vibrate(10); hud(); return false; }
  const other = pathOf(x);
  if (other >= 0) paths[other] = paths[other].slice(0, paths[other].indexOf(x));
  p.push(x); hud();
  return true;
}
function endStroke() {
  if (drawing < 0) return;
  if (paths[drawing].length <= 1) paths[drawing] = [];
  else if (drawing !== lastColor) { moves++; lastColor = drawing; }
  drawing = -1;
  const r = hud(); persist();
  if (r.ok) win();
  else if (r.connected === puz.dots.length && !r.full) Hub.toast(T('Đã nối hết – giờ hãy lấp kín các ô trống!', 'All connected – now fill every square!'));
}
cv.addEventListener('pointerup', endStroke);
cv.addEventListener('pointercancel', endStroke);

function win() {
  won = true;
  const k = puz.dots.length;
  const stars = hinted ? 1 : moves <= k ? 3 : moves <= k + 3 ? 2 : 1;
  Hub.clearSave();
  if (TR.on) {
    TR.solved++; const add = 10 + puz.n; TR.end += add * 1000;
    Hub.sound.play('win'); Hub.toast('✅ +' + add + 's', 900);
    setTimeout(() => { if (TR.on) nextTrial(); }, 650);
    return;
  }
  if (dailyMode) {
    Hub.daily.complete({ moves, stars });
    Hub.unlock('daily');
    Hub.gameOver({ won: true, record: false, title: T('Xong thử thách hôm nay!', 'Daily puzzle solved!'), lines: ['⭐'.repeat(stars) + ' · ' + moves + ' ' + T('lượt nối', 'moves')], share: () => 'GameGame – ' + T('Nối Điểm', 'Flow Dots') + ' ' + Hub.daily.label() + '\n' + '⭐'.repeat(stars) + ' ' + moves + ' ' + T('lượt', 'moves'), delay: 600 });
    return;
  }
  const pr = progress[pack] = progress[pack] || {};
  pr[cur] = Math.max(pr[cur] || 0, stars);
  Hub.set('progress', progress);
  const tot = totalSolved();
  Hub.saveScore(tot);
  Hub.unlock('first');
  if (stars === 3 && puz.n >= 7) Hub.unlock('perfect');
  if (packStats(pack) >= PACKS.find((p) => p.id === pack).levels) Hub.unlock('pack_' + pack);
  if (tot >= 50) Hub.unlock('fifty');
  Hub.sound.play('win'); Hub.vibrate([20, 30, 20]);
  const nx = cur + 1 < PACKS.find((p) => p.id === pack).levels, c0 = cur;
  $('next').disabled = !nx;
  Hub.gameOver({ won: true, record: false, next: nx ? () => start(c0 + 1) : undefined, title: '🎉 ' + T('Hoàn thành màn ', 'Level ') + (cur + 1) + T('!', ' solved!'), lines: ['⭐'.repeat(stars) + '☆'.repeat(3 - stars) + ' · ' + moves + ' ' + T('lượt nối', 'moves'), T('Đã giải', 'Solved') + ': ' + tot], delay: 650 });
}
$('next').onclick = () => { if (cur + 1 < PACKS.find((p) => p.id === pack).levels) start(cur + 1); };
$('reset').onclick = () => { if (won) return; paths = puz.dots.map(() => []); hud(); persist(); Hub.sound.play('move'); };
$('hint').onclick = () => {
  if (won) return;
  if (TR.on || (Hub.race && Hub.race.on)) { Hub.toast(T('Đua giờ không có gợi ý', 'No hints in Time trial')); Hub.sound.play('error'); return; } // [w25] đua online cũng không gợi ý
  const k = puz.dots.findIndex((d, i) => !complete(i) || paths[i].join() !== puz.sol[i].join() && paths[i].slice().reverse().join() !== puz.sol[i].join());
  if (k < 0) return;
  // xóa các ô của đường giải khỏi đường khác
  for (const x of puz.sol[k]) { const o = pathOf(x); if (o >= 0 && o !== k) paths[o] = paths[o].slice(0, paths[o].indexOf(x)); }
  paths[k] = puz.sol[k].slice(); hinted = true; Hub.sound.play('bonus');
  const r = hud(); persist(); if (r.ok) win();
};
Hub.on('restart', () => { if (puz && cur === -1 && !dailyMode) startTrial(); else if (puz) begin(); else showMenu(); });
// [w25] Đua online: cùng màn (ai giải xong trước thắng) hoặc ⏱ Đua giờ (giải nhiều bàn nhất trong 2 phút, cùng chuỗi bàn)
let rcM = 'trial';
if (Hub.race) Hub.race.adapt({ modes: PACKS.map((p) => [p.id, p.n + '×' + p.n]).concat([['trial', '⏱ Đua giờ 2 phút', '⏱ Time trial 2 min']]), mode: () => (cur === -1 && !dailyMode ? 'trial' : pack),
  levels: { count: (m) => { const p = PACKS.find((x) => x.id === m); return p ? p.levels : 0; }, cur: () => Math.max(0, cur | 0) },
  rankBy: (m) => (m === 'trial' ? 'score' : 'time'), dur: 300, fmt: (v) => v + T(' bàn', ' solved'),
  load: (c) => { rcM = c.mode || pack; if (rcM === 'trial') { TR.on = false; clearInterval(TR.timer); dailyMode = false; cur = -1; puz = generate(5, 1); begin(); $('title').textContent = '⏱ 120s'; return; } if (PACKS.some((p) => p.id === rcM)) { pack = rcM; Hub.set('pack', pack); } start(Math.min(c.lv || 0, PACKS.find((p) => p.id === pack).levels - 1)); },
  start: () => { if (rcM === 'trial') startTrial(); },
  score: () => (TR.on ? TR.solved : null) });

function render() {
  const ctx = view.ctx;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  ctx.fillStyle = dark ? '#1f1a36' : '#2b2546'; ctx.fillRect(0, 0, S, S);
  if (!puz) return;
  const c = cs(), pal = Hub.settings.colorblind ? CB : COLORS;
  // tô ô
  paths.forEach((p, k) => { ctx.fillStyle = pal[k] + (complete(k) ? '40' : '22'); for (const x of p) ctx.fillRect((x % puz.n) * c, Math.floor(x / puz.n) * c, c, c); });
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
  for (let k = 1; k < puz.n; k++) { ctx.beginPath(); ctx.moveTo(k * c, 0); ctx.lineTo(k * c, S); ctx.moveTo(0, k * c); ctx.lineTo(S, k * c); ctx.stroke(); }
  const ctr = (x) => [(x % puz.n) * c + c / 2, Math.floor(x / puz.n) * c + c / 2];
  paths.forEach((p, k) => {
    if (p.length < 2) return;
    ctx.strokeStyle = pal[k]; ctx.lineWidth = c * 0.34; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); p.forEach((x, j) => { const [X, Y] = ctr(x); if (j) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }); ctx.stroke();
  });
  puz.dots.forEach((d, k) => d.forEach((x) => {
    const [X, Y] = ctr(x);
    ctx.fillStyle = pal[k]; ctx.beginPath(); ctx.arc(X, Y, c * 0.36, 0, 7); ctx.fill();
    if (complete(k)) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    if (Hub.settings.colorblind) { ctx.fillStyle = k === 2 ? '#1b1730' : '#fff'; ctx.font = '800 ' + Math.round(c * 0.34) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(k + 1), X, Y + 1); }
  }));
  if (drawing >= 0) { const p = paths[drawing]; const [X, Y] = ctr(p[p.length - 1]); ctx.fillStyle = pal[drawing] + '66'; ctx.beginPath(); ctx.arc(X, Y, c * 0.5, 0, 7); ctx.fill(); }
}
function persist() { if (TR.on) { Hub.clearSave(); return; } if (!won && puz) Hub.save({ pack, cur, dailyMode, paths, moves, hinted }); }

function labels() {
  for (const [k, vi, en] of [['reset', 'Xóa hết', 'Clear'], ['hint', 'Gợi ý', 'Hint'], ['next', 'Màn tiếp', 'Next'], ['daily', 'Thử thách hằng ngày', 'Daily puzzle'], ['trial', 'Đua giờ 2 phút', '2-minute time trial']]) document.querySelector('[data-t="' + k + '"]').textContent = T(vi, en);
  if (!$('menu').hidden) showMenu();
}
Hub.on('settings', labels);
labels();

const saved = Hub.load();
if (saved && saved.paths && (saved.dailyMode || saved.cur >= 0)) {
  pack = saved.pack || pack;
  if (saved.dailyMode) startDaily(); else start(saved.cur || 0);
  if (saved.paths.length === puz.dots.length) { paths = saved.paths; moves = saved.moves || 0; hinted = !!saved.hinted; hud(); }
} else showMenu();

(function frame() { render(); requestAnimationFrame(frame); })();
