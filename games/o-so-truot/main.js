// Ô Số Trượt – 3×3, 4×4, 5×5, chế độ số hoặc tranh.
import { shuffle, slide, slideDir, isSolved } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const board = $('board');
// [w21] Đua giờ: giới hạn thời gian theo cỡ bàn (hết giờ = thua); 📅 thử thách ngày: 4×4 xáo giống nhau cho mọi người.
const LIMIT = { 3: 45, 4: 150, 5: 360, 6: 720 };
let race = !!Hub.get('race', false), daily = false;
let n = +Hub.get('mode', 4) || 4, pic = !!Hub.get('pic', false), a, moves, t0, timer, done, firstMove, tiles = [], picUrl = null;

// Tranh tự vẽ (không dùng ảnh ngoài): đồi, mây, mặt trời và logo nhỏ.
function makePicture() {
  const c = document.createElement('canvas'); c.width = c.height = 600;
  const x = c.getContext('2d');
  const sky = x.createLinearGradient(0, 0, 0, 600); sky.addColorStop(0, '#b9d8ff'); sky.addColorStop(0.6, '#f3eefb'); sky.addColorStop(1, '#fde3a0');
  x.fillStyle = sky; x.fillRect(0, 0, 600, 600);
  x.fillStyle = '#ffd166'; x.beginPath(); x.arc(450, 140, 70, 0, 7); x.fill();
  x.fillStyle = '#fff'; for (const [cx, cy, s] of [[140, 120, 1], [330, 230, 0.8], [520, 300, 0.7]]) { x.beginPath(); x.ellipse(cx, cy, 80 * s, 30 * s, 0, 0, 7); x.ellipse(cx + 40 * s, cy - 22 * s, 50 * s, 32 * s, 0, 0, 7); x.ellipse(cx - 40 * s, cy - 12 * s, 40 * s, 26 * s, 0, 0, 7); x.fill(); }
  x.fillStyle = '#a6e0c6'; x.beginPath(); x.moveTo(0, 420); x.quadraticCurveTo(160, 330, 330, 420); x.quadraticCurveTo(470, 480, 600, 390); x.lineTo(600, 600); x.lineTo(0, 600); x.fill();
  x.fillStyle = '#7fcf9c'; x.beginPath(); x.moveTo(0, 500); x.quadraticCurveTo(220, 430, 420, 510); x.quadraticCurveTo(520, 545, 600, 500); x.lineTo(600, 600); x.lineTo(0, 600); x.fill();
  // nhân vật mây
  x.fillStyle = '#fff'; x.strokeStyle = '#7b68c8'; x.lineWidth = 8; x.beginPath(); x.ellipse(200, 470, 70, 60, 0, 0, 7); x.fill(); x.stroke();
  x.fillStyle = '#3fb47a'; x.beginPath(); x.ellipse(215, 395, 16, 30, 0.5, 0, 7); x.fill();
  x.fillStyle = '#352d5c'; x.fillRect(195, 450, 10, 20); x.fillRect(225, 450, 10, 20);
  x.fillStyle = '#f6a6c5'; x.beginPath(); x.arc(180, 485, 10, 0, 7); x.arc(252, 485, 10, 0, 7); x.fill();
  x.fillStyle = '#e8536f'; for (const [fx, fy] of [[400, 540], [460, 560], [520, 530], [90, 560]]) { x.beginPath(); x.arc(fx, fy, 10, 0, 7); x.fill(); x.fillStyle = '#fde3a0'; x.beginPath(); x.arc(fx, fy, 4, 0, 7); x.fill(); x.fillStyle = '#e8536f'; }
  return c.toDataURL('image/png');
}

function size() { return board.getBoundingClientRect().width; }
function build() {
  board.innerHTML = ''; tiles = [];
  board.style.setProperty('--n', n);
  for (let v = 1; v < n * n; v++) {
    const b = document.createElement('button');
    b.className = 'tile'; b.dataset.v = v;
    b.onclick = () => tap(a.indexOf(v));
    board.appendChild(b); tiles[v] = b;
  }
  paint();
}
function paint() {
  const s = size(), cell = (s - 8) / n;
  board.classList.toggle('won', !!done && pic);
  if (pic && !picUrl) picUrl = makePicture();
  board.style.setProperty('--bs', (s - 8) + 'px');
  a.forEach((v, i) => {
    if (!v) return;
    const b = tiles[v], r = Math.floor(i / n), c = i % n;
    b.style.transform = 'translate(' + (4 + 3 + c * cell) + 'px,' + (4 + 3 + r * cell) + 'px)';
    b.classList.toggle('ok', !pic && v === i + 1);
    b.classList.toggle('img', pic);
    if (pic) {
      const t = v - 1;
      b.style.backgroundImage = 'url(' + picUrl + ')';
      b.style.backgroundPosition = (-(t % n) * cell - 3) + 'px ' + (-Math.floor(t / n) * cell - 3) + 'px';
      b.innerHTML = '<span>' + v + '</span>';
    } else { b.style.backgroundImage = ''; b.textContent = v; }
    b.setAttribute('aria-label', T('Ô ', 'Tile ') + v);
  });
  $('moves').textContent = moves;
}
function fmt(s) { return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }
function tick() {
  if (done || Hub.paused) return;
  if (race && !daily) {
    const left = LIMIT[n] - (firstMove ? (Date.now() - t0) / 1000 : 0);
    $('time').textContent = fmt(Math.max(0, Math.ceil(left)));
    $('time').parentNode.classList.toggle('low', left < 15);
    if (left <= 0) lose();
  } else if (firstMove) $('time').textContent = fmt((Date.now() - t0) / 1000);
}
function lose() {
  done = true; Hub.clearSave(); Hub.sound.play('lose');
  const left = a.filter((v, i) => v && v !== i + 1).length;
  Hub.gameOver({ won: false, title: T('Hết giờ!', "Time's up!"), lines: [T('Còn ', '') + left + T(' ô sai chỗ', ' tiles out of place') + ' · ' + n + '×' + n], delay: 300 });
}
let pausedAt = 0;
Hub.on('pause', () => { pausedAt = Date.now(); });
Hub.on('resume', () => { if (pausedAt && firstMove) t0 += Date.now() - pausedAt; pausedAt = 0; });
function tap(i) {
  if (done || Hub.paused) return;
  const k = slide(a, n, i);
  if (!k) { Hub.sound.play('error'); return; }
  after(k);
}
function after(k) {
  if (!firstMove) { firstMove = true; t0 = Date.now(); }
  moves += k; Hub.sound.play('move'); paint(); persist();
  if (isSolved(a)) win();
}
function win() {
  done = true; Hub.clearSave();
  const secs = Math.round((Date.now() - t0) / 1000);
  paint();
  Hub.unlock('s' + n);
  if (n === 3 && secs <= 30) Hub.unlock('fast3');
  if (n === 4 && secs <= 120) Hub.unlock('fast4');
  if (pic) Hub.unlock('picture');
  const dailyRepeat = daily && !!Hub.daily.done();
  if (daily && !dailyRepeat) Hub.daily.complete({ secs, moves });
  if (race && !daily && n >= 4) Hub.unlock('race');
  Hub.gameOver({ won: true, score: secs, mode: daily ? 'daily' : race ? n + 't' : String(n), lower: true, record: !dailyRepeat, format: fmt, title: T('Xếp xong!', 'Solved!'), lines: [moves + ' ' + T('bước', 'moves') + ' · ' + n + '×' + n + (race && !daily ? ' · ⏳ ' + T('còn', 'left') + ' ' + fmt(Math.max(0, LIMIT[n] - secs)) : '') + (daily ? ' · 📅 ' + Hub.daily.label() : '')], delay: 600 });
}
function reset() {
  a = daily ? shuffle(4, Hub.daily.rng()) : shuffle(n); moves = 0; done = false; firstMove = false; $('time').textContent = race && !daily ? fmt(LIMIT[n]) : '0:00';
  $('time').parentNode.classList.remove('low');
  marks();
  $('pic').setAttribute('aria-pressed', pic);
  build(); Hub.started(); persist();
}
function marks() {
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', daily ? b.dataset.mode === 'daily' : b.dataset.mode === String(n)));
  $('race').setAttribute('aria-pressed', race && !daily); $('race').disabled = daily;
}
function persist() { if (!done && !race && !daily) Hub.save({ n, a, moves, pic }); }
Hub.input.onDir((d) => { if (done) return; const k = slideDir(a, n, d); if (k) after(k); });
Hub.input.swipe(board, 24);
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => {
  if (b.dataset.mode === 'daily') { daily = true; n = 4; if (Hub.daily.done()) Hub.toast(T('Hôm nay bạn đã giải – lượt này không tính kỷ lục', 'Already solved today – this run is unranked'), 2200); }
  else { daily = false; n = +b.dataset.mode; Hub.set('mode', n); }
  reset();
}; });
$('race').onclick = () => { if (daily) return; race = !race; Hub.set('race', race); if (race) Hub.toast(T('Đua giờ: giải trong ', 'Race: solve within ') + fmt(LIMIT[n]) + T(' nếu không sẽ thua', ' or you lose'), 2000); reset(); };
$('pic').onclick = () => { pic = !pic; Hub.set('pic', pic); $('pic').setAttribute('aria-pressed', pic); paint(); };
$('peek').onpointerdown = () => { if (!picUrl) picUrl = makePicture(); board.style.backgroundImage = pic ? 'url(' + picUrl + ')' : ''; board.classList.add('peek'); if (!pic) Hub.toast(T('Thứ tự đúng: 1, 2, 3… từ trái sang, ô trống ở góc dưới phải', 'Order: 1, 2, 3… left to right, blank bottom-right'), 1800); };
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) $('peek').addEventListener(ev, () => { board.classList.remove('peek'); board.style.backgroundImage = ''; });
Hub.on('restart', reset);
new ResizeObserver(() => a && paint()).observe(board);
function labels() { for (const [k, vi, en] of [['pic', 'Tranh', 'Picture'], ['peek', 'Xem mẫu', 'Peek'], ['race', 'Đua giờ', 'Race']]) document.querySelector('[data-t="' + k + '"]').textContent = T(vi, en); }
Hub.on('settings', labels); labels();
setInterval(tick, 250);

const saved = Hub.load();
if (saved && Array.isArray(saved.a) && saved.a.length === saved.n * saved.n && !isSolved(saved.a)) {
  n = saved.n; a = saved.a; moves = saved.moves || 0; pic = !!saved.pic; done = false; firstMove = false; race = false;
  marks();
  $('pic').setAttribute('aria-pressed', pic);
  build(); Hub.started();
} else reset();
