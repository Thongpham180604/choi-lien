// Phản Xạ Nhanh – 5 bài thử phản xạ và trí nhớ.
import { TESTS, trimmedMean, rate, digits, nextSeq, chimpCells } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const box = $('box');
const NAMES = {
  reaction: [T('Phản xạ', 'Reaction time'), T('Màn hình chuyển xanh thì chạm ngay', 'Tap the moment the screen turns green')],
  aim: [T('Ngắm bắn', 'Aim trainer'), T('Chạm trúng 20 hồng tâm thật nhanh', 'Hit 20 targets as fast as you can')],
  number: [T('Nhớ dãy số', 'Number memory'), T('Nhớ dãy số dài dần rồi gõ lại', 'Remember ever-longer numbers')],
  sequence: [T('Nhớ thứ tự', 'Sequence memory'), T('Lặp lại thứ tự các ô sáng', 'Repeat the pattern of lit squares')],
  chimp: [T('Thử thách tinh tinh', 'Chimp test'), T('Nhớ vị trí các số rồi bấm theo thứ tự', 'Remember where the numbers were, click in order')]
};
function names() { // dịch lại khi đổi ngôn ngữ
  NAMES.reaction = [T('Phản xạ', 'Reaction time'), T('Màn hình chuyển xanh thì chạm ngay', 'Tap the moment the screen turns green')];
  NAMES.aim = [T('Ngắm bắn', 'Aim trainer'), T('Chạm trúng 20 hồng tâm thật nhanh', 'Hit 20 targets as fast as you can')];
  NAMES.number = [T('Nhớ dãy số', 'Number memory'), T('Nhớ dãy số dài dần rồi gõ lại', 'Remember ever-longer numbers')];
  NAMES.sequence = [T('Nhớ thứ tự', 'Sequence memory'), T('Lặp lại thứ tự các ô sáng', 'Repeat the pattern of lit squares')];
  NAMES.chimp = [T('Thử thách tinh tinh', 'Chimp test'), T('Nhớ vị trí các số rồi bấm theo thứ tự', 'Remember where the numbers were, click in order')];
}
const fmt = (id, v) => (v == null ? '–' : TESTS.find((t) => t.id === id).unit === 'ms' ? v + ' ms' : String(v));
let cur = null, cleanup = [];
const later = (fn, ms) => { const h = setTimeout(fn, ms); cleanup.push(() => clearTimeout(h)); return h; };
function clear() { cleanup.forEach((f) => f()); cleanup = []; box.className = 'box'; box.onpointerdown = null; box.innerHTML = ''; Hub.textInput = false; }

function showMenu() {
  clear(); cur = null; names();
  $('stage').hidden = true; $('menu').hidden = false;
  const tried = Hub.get('tried', {});
  $('menu').innerHTML = '<h2>' + T('Phản Xạ Nhanh', 'Quick Reflex') + '</h2><p class="sub">' + T('5 bài thử nhỏ, mỗi bài dưới 2 phút', '5 quick tests, each under 2 minutes') + '</p><div class="tests">' +
    TESTS.map((t) => {
      const b = Hub.best(t.id);
      return '<button class="test" data-id="' + t.id + '"><span class="ic">' + t.icon + '</span><span><b>' + NAMES[t.id][0] + '</b><small>' + NAMES[t.id][1] + '</small></span><span class="best">' + (b != null ? fmt(t.id, b) + '<span class="grade">' + rate(t.id, b) + '</span>' : '–') + '<i>' + (tried[t.id] ? T('kỷ lục', 'best') : T('chưa thử', 'not tried')) + '</i></span></button>';
    }).join('') + '</div>';
}
$('menu').onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) start(b.dataset.id); };
$('back').onclick = showMenu;
function start(id) {
  clear(); cur = id;
  $('menu').hidden = true; $('stage').hidden = false;
  const tried = Hub.get('tried', {}); tried[id] = true; Hub.set('tried', tried);
  if (TESTS.every((t) => tried[t.id])) Hub.unlock('all');
  Hub.started();
  ({ reaction, aim, number, sequence, chimp })[id]();
}
function info(t) { $('info').textContent = t; }
function finish(id, v, lines) {
  const t = TESTS.find((x) => x.id === id);
  if (id === 'reaction') { if (v <= 250) Hub.unlock('quick'); if (v <= 200) Hub.unlock('lightning'); }
  if (id === 'number' && v >= 9) Hub.unlock('memory');
  if (id === 'sequence' && v >= 10) Hub.unlock('sequence');
  if (id === 'chimp' && v >= 12) Hub.unlock('chimp');
  if (id === 'aim' && v <= 450) Hub.unlock('sniper');
  Hub.gameOver({ won: true, score: v, mode: id, lower: t.lower, format: (x) => fmt(id, x), title: NAMES[id][0] + ' · ' + T('Hạng ', 'Grade ') + rate(id, v), lines: lines || [], delay: 300 });
}
Hub.on('restart', () => { if (cur) start(cur); else showMenu(); });
// [w25] Đua online: cùng một bài thử, bắt đầu cùng lúc sau 3-2-1 (phản xạ/ngắm bắn: ms thấp hơn thắng)
let rcId = 'reaction';
if (Hub.race) Hub.race.adapt({ modes: () => TESTS.map((t) => [t.id, NAMES[t.id][0]]), mode: () => cur || rcId,
  lower: (m) => !!(TESTS.find((t) => t.id === m) || {}).lower, dur: 300, fmt: (v) => String(v),
  load: (c) => { rcId = TESTS.some((t) => t.id === c.mode) ? c.mode : 'reaction'; clear(); cur = rcId; $('menu').hidden = true; $('stage').hidden = false; info(NAMES[rcId][0] + ' – ' + NAMES[rcId][1]); },
  start: () => start(rcId) });

// 1. Phản xạ
function reaction() {
  const times = []; let state = 'ready', goAt = 0;
  const N = 5;
  const show = () => {
    info(T('Lượt ', 'Try ') + Math.min(times.length + 1, N) + '/' + N);
    if (state === 'ready') { box.className = 'box ready'; box.innerHTML = '<div class="big">⚡</div><h3>' + (times.length ? times[times.length - 1] + ' ms' : T('Chạm để bắt đầu', 'Tap to start')) + '</h3><p>' + T('Khi màn hình chuyển sang màu xanh, chạm thật nhanh.', 'When the screen turns green, tap as fast as you can.') + '</p>'; }
    else if (state === 'wait') { box.className = 'box wait'; box.innerHTML = '<div class="big">…</div><h3>' + T('Chờ màu xanh', 'Wait for green') + '</h3>'; }
    else if (state === 'go') { box.className = 'box go'; box.innerHTML = '<div class="big">!</div><h3>' + T('CHẠM!', 'TAP!') + '</h3>'; }
    else if (state === 'early') { box.className = 'box ready'; box.innerHTML = '<div class="big">😅</div><h3>' + T('Sớm quá!', 'Too soon!') + '</h3><p>' + T('Chạm để thử lại lượt này.', 'Tap to retry this one.') + '</p>'; }
  };
  const press = () => {
    if (Hub.paused) return;
    if (state === 'ready' || state === 'early') {
      state = 'wait'; show();
      later(() => { if (state === 'wait') { state = 'go'; show(); goAt = performance.now(); } }, 1200 + Math.random() * 3300);
    } else if (state === 'wait') { cleanup.forEach((f) => f()); cleanup = []; state = 'early'; Hub.sound.play('error'); show(); }
    else if (state === 'go') {
      const ms = Math.round(performance.now() - goAt);
      times.push(ms); Hub.sound.play('click');
      if (times.length >= N) { const v = trimmedMean(times); box.className = 'box'; box.innerHTML = '<div class="res"><div class="big">' + v + ' ms</div><p>' + times.join(' · ') + ' ms</p></div>'; finish('reaction', v, [T('Các lượt', 'Tries') + ': ' + times.join(', ') + ' ms', T('Trung bình (bỏ lượt cao/thấp nhất)', 'Average (best & worst dropped)')]); state = 'done'; }
      else { state = 'ready'; show(); }
    }
  };
  box.onpointerdown = (e) => { e.preventDefault(); press(); };
  const kd = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); press(); } };
  window.addEventListener('keydown', kd); cleanup.push(() => window.removeEventListener('keydown', kd));
  show();
}
// 2. Ngắm bắn
function aim() {
  const N = 20; let hits = 0, t0 = 0;
  box.innerHTML = '<h3>' + T('Chạm hồng tâm để bắt đầu', 'Hit the target to start') + '</h3>';
  const spawn = (center) => {
    const r = box.getBoundingClientRect();
    const b = document.createElement('button'); b.className = 'target'; b.setAttribute('aria-label', T('Hồng tâm', 'Target'));
    const x = center ? r.width / 2 : 40 + Math.random() * (r.width - 80), y = center ? r.height / 2 + 30 : 40 + Math.random() * (r.height - 80);
    b.style.left = x + 'px'; b.style.top = y + 'px';
    b.onpointerdown = (e) => {
      e.stopPropagation(); e.preventDefault(); if (Hub.paused) return;
      b.remove(); Hub.sound.play('click');
      if (!t0) { t0 = performance.now(); box.querySelector('h3')?.remove(); }
      else hits++;
      info(T('Còn ', 'Left ') + (N - hits));
      if (hits >= N) { const v = Math.round((performance.now() - t0) / N); finish('aim', v, [T('Thời gian trung bình mỗi mục tiêu', 'Average time per target')]); return; }
      spawn(false);
    };
    box.appendChild(b);
  };
  info(T('Còn ', 'Left ') + N);
  spawn(true);
}
// 3. Nhớ dãy số
function number() {
  let n = 1;
  Hub.textInput = true;
  const round = () => {
    const s = digits(n), show = 900 + n * 650;
    info(T('Cấp ', 'Level ') + n);
    box.innerHTML = '<div class="big">' + s + '</div><div class="bar"><i id="nb"></i></div>';
    const bar = $('nb'); bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: show, easing: 'linear', fill: 'forwards' });
    later(() => {
      box.innerHTML = '<h3>' + T('Dãy số là gì?', 'What was the number?') + '</h3><input class="num-in" id="ni" inputmode="numeric" autocomplete="off" aria-label="' + T('Nhập dãy số', 'Enter the number') + '"><button class="btn" id="nok">' + T('Gửi', 'Submit') + '</button>';
      const inp = $('ni'); try { inp.focus(); } catch (e) { /* */ }
      const submit = () => {
        const v = inp.value.replace(/\D/g, '');
        if (v === s) { Hub.sound.play('bonus'); n++; box.innerHTML = '<h3>✅ ' + T('Đúng!', 'Correct!') + '</h3>'; later(round, 700); }
        else { Hub.sound.play('error'); box.innerHTML = '<div class="res"><p>' + T('Đáp án', 'Answer') + '</p><div class="big">' + s + '</div><p>' + T('Bạn gõ', 'You typed') + ': <b>' + (v || '–') + '</b></p></div>'; finish('number', n - 1, [T('Số chữ số nhớ được', 'Digits remembered') + ': ' + (n - 1)]); }
      };
      $('nok').onclick = submit;
      inp.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
    }, show);
  };
  round();
}
// 4. Nhớ thứ tự
function sequence() {
  let seq = [], idx = 0, input = false;
  box.innerHTML = '<div class="sgrid" id="sg">' + Array.from({ length: 9 }, (_, i) => '<button data-c="' + i + '" aria-label="' + T('Ô ', 'Square ') + (i + 1) + '"></button>').join('') + '</div>';
  const cells = [...box.querySelectorAll('[data-c]')];
  const flash = (i, cls = 'lit', ms = 320) => { cells[i].classList.add(cls); later(() => cells[i].classList.remove(cls), ms); };
  const play = () => {
    input = false; seq = nextSeq(seq); idx = 0;
    info(T('Cấp ', 'Level ') + seq.length);
    const gap = Math.max(380, 560 - seq.length * 12);
    seq.forEach((c, k) => later(() => { flash(c); Hub.sound.tone(330 + c * 40, 0.15, 'sine', 0.2); }, 500 + k * gap));
    later(() => { input = true; }, 500 + seq.length * gap);
  };
  $('sg').onpointerdown = (e) => {
    const b = e.target.closest('[data-c]'); if (!b || !input || Hub.paused) return;
    const c = +b.dataset.c;
    if (c === seq[idx]) {
      flash(c, 'lit', 180); Hub.sound.tone(330 + c * 40, 0.1, 'sine', 0.2); idx++;
      if (idx >= seq.length) { input = false; later(play, 600); }
    } else {
      input = false; flash(c, 'bad', 600); Hub.sound.play('error');
      later(() => finish('sequence', seq.length - 1, [T('Độ dài nhớ được', 'Longest sequence') + ': ' + (seq.length - 1)]), 500);
    }
  };
  play();
}
// 5. Tinh tinh
function chimp() {
  let n = 4, strikes = 0, best = 0;
  const COLS = 8, ROWS = 5;
  const round = () => {
    info(T('Số ô ', 'Numbers ') + n + ' · ' + T('Lỗi ', 'Strikes ') + strikes + '/3');
    const pos = chimpCells(n, COLS * ROWS);
    box.innerHTML = '<div class="cgrid" id="cg">' + Array.from({ length: COLS * ROWS }, (_, i) => { const k = pos.indexOf(i); return '<button data-i="' + i + '"' + (k >= 0 ? ' class="on" data-k="' + (k + 1) + '"' : ' tabindex="-1" disabled') + '>' + (k >= 0 ? k + 1 : '') + '</button>'; }).join('') + '</div>';
    let nextK = 1;
    $('cg').onpointerdown = (e) => {
      const b = e.target.closest('[data-k]'); if (!b || Hub.paused || b.dataset.done) return;
      const k = +b.dataset.k;
      if (k === nextK) {
        b.dataset.done = '1'; b.className = ''; b.textContent = ''; b.disabled = true;
        if (nextK === 1) box.querySelectorAll('[data-k]').forEach((x) => { if (!x.dataset.done) x.classList.add('hid'); });
        Hub.sound.play('click'); nextK++;
        if (nextK > n) { best = Math.max(best, n); n++; Hub.sound.play('bonus'); later(round, 500); }
      } else {
        strikes++; Hub.sound.play('error');
        box.querySelectorAll('[data-k]').forEach((x) => { x.classList.remove('hid'); x.textContent = x.dataset.k; });
        if (strikes >= 3) later(() => finish('chimp', best, [T('Số ô nhiều nhất nhớ được', 'Most numbers remembered') + ': ' + best]), 900);
        else later(round, 1100);
      }
    };
  };
  round();
}
Hub.on('settings', () => { if (!cur) showMenu(); else { names(); $('back').querySelector('span').textContent = T('Các bài thử', 'All tests'); } });
$('back').querySelector('span').textContent = T('Các bài thử', 'All tests');

showMenu();
