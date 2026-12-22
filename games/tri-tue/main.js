// Thử Thách Trí Tuệ – 8 thể loại câu đố × 3 độ khó × 30 màn. Câu đố sinh từ hạt giống nên ai chơi cũng gặp cùng một màn.
import * as L from './logic.js';
const Hub = window.Hub, T = (vi, en) => Hub.t(vi, en), $ = (id) => document.getElementById(id);
Hub.textInput = true; // có gõ chữ: tắt phím tắt P/R
const lang = () => (Hub.lang && Hub.lang() === 'en' ? 'en' : 'vi');
const INFO = {
  cipher: ['🔐', 'Mật mã chữ', 'Letter codes', 'Giải mã ra một từ', 'Decode a hidden word', '#ffe1ea'],
  safe: ['🧰', 'Mã két sắt', 'Safe cracker', 'Đoán mã số qua gợi ý đúng/sai chỗ', 'Guess the code from clues', '#e3f0ff'],
  seq: ['🔢', 'Dãy số', 'Number series', 'Tìm số tiếp theo của dãy', 'Find the next number', '#fff1d6'],
  emoji: ['🍎', 'Phép tính hình', 'Picture maths', 'Mỗi hình là một số', 'Each picture is a number', '#e5f7ea'],
  matrix: ['🔷', 'Quy luật hình', 'Shape logic', 'Tìm hình còn thiếu trong bảng 3×3', 'Find the missing tile', '#ece6ff'],
  lights: ['💡', 'Tắt đèn', 'Lights out', 'Bấm một ô đổi cả ô kề, tắt hết đèn', 'Each tap flips neighbours – turn all off', '#fff6c9'],
  nono: ['🖼️', 'Tranh ô số', 'Picture cross', 'Tô ô theo số gợi ý hàng và cột', 'Fill cells to match row/column clues', '#ffe6d9'],
  pipes: ['🚰', 'Nối ống nước', 'Pipe connect', 'Xoay ống để nước chảy khắp nơi', 'Rotate pipes so water reaches all', '#dff6f5']
};
const ICON = {
  cipher: '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><rect x="10" y="20" width="28" height="20" rx="4" fill="#e8536f"/><path d="M16 20v-5a8 8 0 0 1 16 0v5" fill="none" stroke="#a8304a" stroke-width="4"/><circle cx="24" cy="29" r="3" fill="#fff"/><rect x="22.5" y="30" width="3" height="6" rx="1.5" fill="#fff"/></svg>',
  safe: '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><rect x="8" y="9" width="32" height="30" rx="5" fill="#4a8fe0"/><circle cx="24" cy="24" r="8" fill="#fff"/><circle cx="24" cy="24" r="3" fill="#2a5fa8"/><path d="M24 16v3M24 29v3M16 24h3M29 24h3" stroke="#2a5fa8" stroke-width="2"/><rect x="11" y="39" width="5" height="3" fill="#2a5fa8"/><rect x="32" y="39" width="5" height="3" fill="#2a5fa8"/></svg>',
  seq: '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><rect x="6" y="14" width="10" height="20" rx="3" fill="#f2c14e"/><rect x="19" y="10" width="10" height="24" rx="3" fill="#f29c3c"/><rect x="32" y="6" width="10" height="28" rx="3" fill="#e8862a"/><path d="M8 40h32" stroke="#b88a20" stroke-width="3" stroke-linecap="round"/><path d="M34 37l6 3-6 3" fill="#b88a20"/></svg>',
  emoji: '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><circle cx="17" cy="26" r="11" fill="#e8364f"/><circle cx="29" cy="26" r="11" fill="#e8364f"/><path d="M23 15c0-4 2-7 5-8" stroke="#6a4a2a" stroke-width="2.5" fill="none" stroke-linecap="round"/><ellipse cx="30" cy="11" rx="5" ry="2.5" fill="#3fb47a" transform="rotate(-25 30 11)"/><ellipse cx="15" cy="22" rx="3" ry="4" fill="#fff" opacity=".45"/></svg>',
  matrix: '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" fill="#7b68c8"/><circle cx="24" cy="12" r="5" fill="#a99be0"/><path d="M36 7l5 10h-10z" fill="#7b68c8"/><circle cx="12" cy="24" r="5" fill="#a99be0"/><path d="M24 19l5 10h-10z" fill="#7b68c8"/><rect x="31" y="19" width="10" height="10" rx="2" fill="#a99be0"/><path d="M12 31l5 10H7z" fill="#7b68c8"/><rect x="19" y="31" width="10" height="10" rx="2" fill="#a99be0"/><rect x="31" y="31" width="10" height="10" rx="2" fill="none" stroke="#7b68c8" stroke-width="2" stroke-dasharray="3 2"/></svg>',
  lights: '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><path d="M24 6a12 12 0 0 0-7 21.7V32h14v-4.3A12 12 0 0 0 24 6z" fill="#f2c14e"/><rect x="18" y="34" width="12" height="4" rx="2" fill="#9aa0b5"/><rect x="20" y="39" width="8" height="3" rx="1.5" fill="#9aa0b5"/><path d="M21 22l3 4 3-4" stroke="#b88a20" stroke-width="2" fill="none"/></svg>',
  nono: '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><rect x="8" y="8" width="32" height="32" rx="4" fill="#fff" stroke="#e8862a" stroke-width="2"/><rect x="12" y="12" width="7" height="7" fill="#e8862a"/><rect x="20.5" y="12" width="7" height="7" fill="#e8862a"/><rect x="12" y="20.5" width="7" height="7" fill="#e8862a"/><rect x="29" y="20.5" width="7" height="7" fill="#e8862a"/><rect x="20.5" y="29" width="7" height="7" fill="#e8862a"/><rect x="29" y="29" width="7" height="7" fill="#e8862a"/></svg>',
  pipes: '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><path d="M6 18h16a6 6 0 0 1 6 6v18" fill="none" stroke="#2fb8a8" stroke-width="8"/><path d="M28 24h14" stroke="#2fb8a8" stroke-width="8"/><circle cx="28" cy="24" r="6" fill="#1f8a7a"/><path d="M36 33c0 3-2 5-4 5s-4-2-4-5 4-8 4-8 4 5 4 8z" fill="#4a8fe0" transform="translate(4 2)"/></svg>'
};
const DIFF = [['Dễ', 'Easy'], ['Vừa', 'Medium'], ['Khó', 'Hard']];
let prog = Hub.get('prog', {}), cat = 'cipher', diff = Hub.get('diff', 0), lv = 0, ctx = null, started = false;
const key = (c, d, l) => c + d + '-' + l;
const starsOf = (c, d, l) => prog[key(c, d, l)] || 0;
const catStars = (c) => { let s = 0; for (let d = 0; d < 3; d++) for (let l = 0; l < L.LEVELS; l++) s += starsOf(c, d, l); return s; };
const total = () => L.CATS.reduce((s, c) => s + catStars(c), 0);
const unlockedTo = (c, d) => { let l = 0; while (l < L.LEVELS && starsOf(c, d, l)) l++; return l; };
function show(id) { if (ctx && ctx.cleanup) { ctx.cleanup(); ctx.cleanup = null; } for (const s of ['home', 'levels', 'play']) $(s).hidden = s !== id; $('win').hidden = true; }

// ---------- màn hình chính ----------
function home() {
  show('home'); ctx = null;
  $('h-title').textContent = T('Thử Thách Trí Tuệ', 'Brain Challenge');
  $('h-sub').textContent = T('8 thể loại · 3 độ khó · 720 màn · ', '8 types · 3 levels · 720 puzzles · ') + '⭐ ' + total() + '/2160';
  $('cats').innerHTML = L.CATS.map((c) => { const i = INFO[c], s = catStars(c); return '<button class="cat" data-c="' + c + '"><span class="ic" style="background:' + i[5] + '">' + ICON[c] + '</span><b>' + T(i[1], i[2]) + '</b><small>' + T(i[3], i[4]) + '</small><span class="pr"><i style="width:' + (s / 270 * 100).toFixed(1) + '%"></i></span><small>⭐ ' + s + '/270</small></button>'; }).join('');
}
$('cats').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; Hub.sound.play('click'); cat = b.dataset.c; levels(); };
function levels() {
  show('levels'); ctx = null; const i = INFO[cat];
  $('lv-title').textContent = T(i[1], i[2]); $('lv-desc').textContent = T(i[3], i[4]); $('lv-stars').textContent = '⭐ ' + catStars(cat);
  $('diff').innerHTML = DIFF.map((d, k) => '<button data-d="' + k + '" aria-pressed="' + (k === diff) + '">' + T(d[0], d[1]) + '</button>').join('');
  const top = unlockedTo(cat, diff);
  $('grid30').innerHTML = Array.from({ length: L.LEVELS }, (_, l) => { const s = starsOf(cat, diff, l); return '<button data-l="' + l + '" class="' + (s ? 'done' : '') + (l === top ? ' cur' : '') + '"' + (l > top ? ' disabled' : '') + ' aria-label="' + T('Màn ', 'Level ') + (l + 1) + '">' + (l > top ? '🔒' : l + 1) + '<small>' + (s ? '★'.repeat(s) : '') + '</small></button>'; }).join('');
}
$('diff').onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b) return; diff = +b.dataset.d; Hub.set('diff', diff); Hub.sound.play('click'); levels(); };
$('grid30').onclick = (e) => { const b = e.target.closest('[data-l]'); if (!b || b.disabled) return; Hub.sound.play('click'); play(+b.dataset.l); };
$('lv-back').onclick = () => { Hub.sound.play('click'); home(); };
$('pl-back').onclick = () => { Hub.sound.play('click'); levels(); };

// ---------- chơi ----------
const board = () => $('board');
function msg(s, bad) { const m = $('pl-msg'); m.textContent = s || ''; m.className = 'msg' + (bad ? ' bad' : ''); }
function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
function play(l, attempt = 0) {
  lv = l; show('play'); msg(''); const i = INFO[cat];
  $('pl-title').textContent = T(DIFF[diff][0], DIFF[diff][1]) + ' · ' + T('Màn ', 'Level ') + (l + 1);
  $('hint-lbl').textContent = T('Gợi ý', 'Hint');
  ctx = { cat, d: diff, l, hints: 0, slips: 0, done: false, attempt };
  if (!started) { started = true; Hub.started(); }
  R[cat].start(ctx); $('pl-hint').disabled = false;
}
$('pl-hint').onclick = () => { if (!ctx || ctx.done) return; const ok = R[ctx.cat].hint(ctx); if (ok !== false) { ctx.hints++; Hub.sound.tone(660, 0.08, 'sine', 0.1); } };
function slip(el) { ctx.slips++; Hub.sound.tone(200, 0.12, 'square', 0.08); Hub.vibrate && Hub.vibrate(30); if (el) shake(el); }
function solved(st) {
  if (ctx.done) return; ctx.done = true;
  const s = Math.max(st, 1), k = key(ctx.cat, ctx.d, ctx.l), was = prog[k] || 0;
  prog[k] = Math.max(was, s); Hub.set('prog', prog); Hub.saveScore(total());
  Hub.sound.play('win'); Hub.vibrate && Hub.vibrate([20, 40, 20]);
  ach();
  if (Hub.race && Hub.race.on) { Hub.gameOver({ won: true, record: false, score: s, format: (v) => '★'.repeat(v) }); return; } // [w25] Đua online: về đích
  setTimeout(() => {
    $('w-stars').textContent = '★'.repeat(s) + '☆'.repeat(3 - s);
    $('w-title').textContent = pick([T('Xuất sắc!', 'Brilliant!'), T('Giỏi quá!', 'Well done!'), T('Chuẩn luôn!', 'Spot on!'), T('Đỉnh!', 'Superb!')]);
    $('w-sub').textContent = (ctx.hints ? T('Gợi ý đã dùng: ', 'Hints used: ') + ctx.hints + ' · ' : '') + '⭐ ' + total() + '/2160';
    $('w-list').textContent = T('Chọn màn', 'Levels');
    const last = ctx.l >= L.LEVELS - 1; $('w-next').textContent = last ? T('Xong độ khó này!', 'Difficulty done!') : T('Màn tiếp ›', 'Next ›');
    $('w-next').onclick = () => { Hub.sound.play('click'); if (last) levels(); else play(ctx.l + 1); };
    $('win').hidden = false; $('w-next').focus();
  }, 450);
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
$('w-list').onclick = () => { Hub.sound.play('click'); levels(); };
function ach() {
  Hub.unlock('first');
  if (L.CATS.every((c) => catStars(c) > 0)) Hub.unlock('allcats');
  if (ctx.d === 2) Hub.unlock('hard1');
  const t = total(); if (t >= 100) Hub.unlock('star100'); if (t >= 500) Hub.unlock('star500');
  for (const c of L.CATS) if (unlockedTo(c, 2) >= L.LEVELS) Hub.unlock('master');
  if (ctx.cat === 'cipher' && ctx.d === 2 && unlockedTo('cipher', 2) >= 10) Hub.unlock('codebreaker');
}

// ---------- bộ hiển thị từng thể loại ----------
const R = {};
// 1. Mật mã
R.cipher = {
  start(c) {
    const p = L.genCipher(c.d, c.l, lang()); c.p = p; c.typed = []; c.revealed = new Set();
    const ans = [...p.ans]; c.slots = ans.map((ch, i) => (ch === ' ' ? null : i)).filter((x) => x !== null);
    const how = { a1: T('Mỗi số là vị trí chữ cái: A=1, B=2…', 'Each number is a letter position: A=1, B=2…'), rev: T('Từ bị viết ngược', 'The word is written backwards'), caesar: T('Mỗi chữ dịch đi ' + Math.abs(p.k) + ' bậc ' + (p.k > 0 ? 'về sau' : 'về trước') + ' trong bảng chữ cái', 'Each letter is shifted ' + Math.abs(p.k) + (p.k > 0 ? ' forward' : ' back') + ' in the alphabet'), 'caesar?': T('Mỗi chữ bị dịch cùng một số bậc chưa biết – hãy thử!', 'Every letter is shifted by the same unknown amount'), atbash: T('Bảng gương: A↔Z, B↔Y, C↔X…', 'Mirror alphabet: A↔Z, B↔Y, C↔X…'), a1rev: T('Số là vị trí chữ (A=1) và từ bị viết ngược', 'Letter positions (A=1), and the word is reversed'), atbashrev: T('Bảng gương A↔Z, rồi mỗi từ bị viết ngược', 'Mirror alphabet A↔Z, and each word is reversed') }[p.kind];
    $('pl-ask').textContent = how + ' · ' + T('Chủ đề: ', 'Topic: ') + T(...L.TOPIC_NAMES[p.topic]);
    const showTbl = ['a1', 'a1rev', 'caesar', 'atbash', 'atbashrev', 'caesar?'].includes(p.kind) && c.d < 2 || p.kind === 'a1';
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const tbl = showTbl ? '<div class="tbl">' + [...A].map((ch, i) => '<span>' + ch + '<b>' + (p.kind.startsWith('atbash') ? A[25 - i] : p.kind === 'caesar' ? A[(i + p.k + 26) % 26] : i + 1) + '</b></span>').join('') + '</div>' : '';
    const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
    board().innerHTML = '<div class="code">' + p.text + '</div>' + tbl + '<div class="slots" id="slots"></div><div class="kb" id="kb">' +
      rows.map((r) => [...r].map((ch) => '<button data-k="' + ch + '">' + ch + '</button>').join('')).join('') + '<button class="w2" data-k="DEL" aria-label="' + T('Xóa', 'Delete') + '">⌫</button><button class="ok" data-k="OK" style="grid-column:span 1">OK</button></div>';
    $('kb').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) this.key(c, b.dataset.k); };
    this.draw(c);
  },
  draw(c) {
    const ans = [...c.p.ans]; let ti = 0;
    $('slots').innerHTML = ans.map((ch, i) => { if (ch === ' ') return '<span class="sp"></span>'; const v = c.revealed.has(i) ? ch : c.typed[ti++] || ''; const idx = c.slots.indexOf(i); return '<span class="' + (c.revealed.has(i) ? 'hl' : '') + (idx === this.cursor(c) ? ' on' : '') + '">' + v + '</span>'; }).join('');
  },
  cursor(c) { const free = c.slots.filter((i) => !c.revealed.has(i)); return free.length > c.typed.length ? c.slots.indexOf(free[c.typed.length]) : -1; },
  guess(c) { const free = c.slots.filter((i) => !c.revealed.has(i)), out = [...c.p.ans]; free.forEach((i, k) => (out[i] = c.typed[k] || '')); return out.join(''); },
  key(c, k) {
    if (c.done || c.cat !== 'cipher') return; const free = c.slots.filter((i) => !c.revealed.has(i));
    if (k === 'DEL') c.typed.pop();
    else if (k === 'OK') { if (c.typed.length < free.length) { msg(T('Chưa điền đủ chữ', 'Fill every letter'), true); return; }
      if (L.norm(this.guess(c)) === L.norm(c.p.ans)) { msg('✓ ' + c.p.ans); return solved(L.stars(c.hints, c.slips, 0, 2)); }
      slip($('slots')); msg(T('Chưa đúng, thử lại nhé', 'Not quite – try again'), true); return; }
    else if (/^[A-Z]$/.test(k) && c.typed.length < free.length) { c.typed.push(k); Hub.sound.tone(520, 0.03, 'sine', 0.05); }
    this.draw(c);
    if (c.typed.length === free.length && L.norm(this.guess(c)) === L.norm(c.p.ans)) { msg('✓ ' + c.p.ans); solved(L.stars(c.hints, c.slips, 0, 2)); }
  },
  hint(c) {
    // mở một chữ chưa đúng tiếp theo
    const free = c.slots.filter((i) => !c.revealed.has(i)); if (free.length <= 1) return false;
    const target = free[0]; c.revealed.add(target); c.typed = c.typed.slice(1); this.draw(c);
    if (c.typed.length === free.length - 1 && L.norm(this.guess(c)) === L.norm(c.p.ans)) solved(1);
  }
};
addEventListener('keydown', (e) => {
  if (!ctx || ctx.done || ctx.cat !== 'cipher' || $('play').hidden || Hub.paused) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Backspace') { e.preventDefault(); R.cipher.key(ctx, 'DEL'); }
  else if (e.key === 'Enter') { e.preventDefault(); R.cipher.key(ctx, 'OK'); }
  else if (/^[a-zA-Z]$/.test(e.key)) R.cipher.key(ctx, e.key.toUpperCase());
});
// 2. Két sắt
R.safe = {
  start(c) {
    const p = L.genSafe(c.d, c.l, c.attempt); c.p = p; c.cur = []; c.hist = []; c.known = {};
    $('pl-ask').textContent = T('Mã gồm ' + p.len + ' chữ số từ 0 đến ' + (p.base - 1) + (p.rep ? ', có thể lặp' : ', không lặp') + '. Còn ' + p.tries + ' lượt.', p.len + ' digits from 0 to ' + (p.base - 1) + (p.rep ? ', may repeat' : ', no repeats') + '. ' + p.tries + ' tries.');
    board().innerHTML = '<p class="legend"><i style="background:#3fb47a"></i>' + T('đúng số đúng chỗ', 'right digit, right place') + '<i style="background:#f2c14e"></i>' + T('đúng số sai chỗ', 'right digit, wrong place') + '</p><div class="safe" id="hist"></div><div class="kpad" id="kp"></div>';
    // bàn phím số: các số chia đều 2 hàng (nút to, dễ bấm), hàng dưới là Xoá + Thử
    $('kp').innerHTML = '<div class="kb" style="grid-template-columns:repeat(' + Math.ceil(p.base / 2) + ',minmax(0,1fr))">' + Array.from({ length: p.base }, (_, i) => '<button data-k="' + i + '">' + i + '</button>').join('') + '</div><div class="kb" style="grid-template-columns:1fr 2fr"><button data-k="DEL" aria-label="' + T('Xoá', 'Delete') + '">⌫</button><button class="ok" data-k="OK">' + T('Thử', 'Try') + '</button></div>';
    $('kp').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) this.key(c, b.dataset.k); };
    this.draw(c);
  },
  draw(c) {
    const p = c.p, row = (g, fb, cur) => '<div class="row">' + Array.from({ length: p.len }, (_, i) => '<span class="d' + (cur && i === g.length ? ' cur' : '') + '">' + (g[i] ?? (c.known[i] !== undefined && cur ? '<small style="color:#e8a52a">' + c.known[i] + '</small>' : '')) + '</span>').join('') + '<span class="fb">' + (fb ? Array.from({ length: p.len }, (_, i) => '<i class="' + (i < fb.exact ? 'x' : i < fb.exact + fb.near ? 'n' : '') + '"></i>').join('') : '') + '</span></div>';
    $('hist').innerHTML = c.hist.map((h) => row(h.g, h.fb)).join('') + (c.hist.length < p.tries && !c.done ? row(c.cur, null, true) : '');
  },
  key(c, k) {
    if (c.done) return; const p = c.p;
    if (k === 'DEL') c.cur.pop();
    else if (k === 'OK') {
      if (c.cur.length < p.len) { msg(T('Nhập đủ ' + p.len + ' số', 'Enter ' + p.len + ' digits'), true); return; }
      if (!p.rep && new Set(c.cur).size < p.len) { msg(T('Mã này không có số lặp', 'No repeated digits'), true); return; }
      const fb = L.feedback(p.code, c.cur); c.hist.push({ g: c.cur, fb }); c.cur = [];
      if (fb.exact === p.len) { this.draw(c); msg(T('Két đã mở! 🔓', 'Safe opened! 🔓')); return solved(c.hints ? 1 : c.hist.length <= Math.ceil(p.tries * 0.6) ? 3 : 2); }
      Hub.sound.tone(300 + fb.exact * 120, 0.08, 'triangle', 0.1);
      if (c.hist.length >= p.tries) { this.draw(c); msg(T('Hết lượt! Mã là ', 'Out of tries! Code was ') + p.code.join(''), true); Hub.sound.play('lose'); setTimeout(() => { if (ctx === c) play(c.l, c.attempt + 1); }, 1800); return; }
      msg(T('Còn ', '') + (p.tries - c.hist.length) + T(' lượt', ' tries left'));
    } else if (c.cur.length < p.len) c.cur.push(+k);
    this.draw(c);
  },
  hint(c) { const p = c.p, free = [...Array(p.len).keys()].filter((i) => c.known[i] === undefined); if (free.length <= 1) return false; const i = free[0]; c.known[i] = p.code[i]; msg(T('Vị trí ' + (i + 1) + ' là ' + p.code[i], 'Position ' + (i + 1) + ' is ' + p.code[i])); this.draw(c); }
};
addEventListener('keydown', (e) => { if (!ctx || ctx.done || ctx.cat !== 'safe' || $('play').hidden || Hub.paused) return; if (/^[0-9]$/.test(e.key) && +e.key < ctx.p.base) R.safe.key(ctx, e.key); else if (e.key === 'Backspace') R.safe.key(ctx, 'DEL'); else if (e.key === 'Enter') { e.preventDefault(); R.safe.key(ctx, 'OK'); } });
// 3–5: câu hỏi chọn đáp án
function choice(c, html, opts, ans, render = (o) => o, four = false) {
  board().innerHTML = html + '<div class="opts' + (four ? ' four' : '') + '" id="opts">' + opts.map((o, i) => '<button data-i="' + i + '">' + render(o) + '</button>').join('') + '</div>';
  c.ansIdx = opts.indexOf(ans); c.out = new Set();
  $('opts').onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b || c.done || b.disabled) return; const i = +b.dataset.i;
    if (i === c.ansIdx) { b.classList.add('right'); msg(T('Chính xác!', 'Correct!')); solved(L.stars(c.hints, c.slips, 0, 1)); }
    else { b.disabled = true; c.out.add(i); slip(b); msg(T('Chưa đúng', 'Not that one'), true); } };
}
function choiceHint(c) { const wrong = [...Array(4).keys()].filter((i) => i !== c.ansIdx && !c.out.has(i)); if (wrong.length <= 1) return false; const i = wrong[0]; c.out.add(i); const b = $('opts').children[i]; b.disabled = true; msg(T('Đã loại một đáp án sai', 'Removed a wrong answer')); }
R.seq = {
  start(c) { const p = L.genSeq(c.d, c.l); c.p = p; $('pl-ask').textContent = T('Số nào tiếp theo?', 'What comes next?');
    choice(c, '<div class="terms">' + p.terms.map((t) => '<span>' + t + '</span>').join('') + '<span class="q">?</span></div>', p.opts, p.ans); },
  hint: choiceHint
};
const em = (s) => '<span class="em">' + s + '</span>';
R.emoji = {
  start(c) { const p = L.genEmoji(c.d, c.l); c.p = p; $('pl-ask').textContent = T('Mỗi hình là một số. Tính giá trị dòng cuối.', 'Each picture is a number. Work out the last line.');
    const line = (toks) => toks.map((t, i) => (i % 2 ? '<span>' + t + '</span>' : em(p.icons[+t]))).join('');
    choice(c, '<div style="display:grid;gap:8px;justify-items:center">' + p.eqs.map((e) => '<div class="eq">' + line(e.toks) + '<span>=</span><span>' + e.val + '</span></div>').join('') + '<div class="eq q">' + line(p.q) + '<span>=</span><span>?</span></div></div>', p.opts, p.ans); },
  hint: choiceHint
};
function shapeSVG(cl) {
  const col = L.COLORS[cl.color], n = cl.count + 1, fill = cl.fill ? 'none' : col, sw = cl.fill ? 7 : 0, pos = n === 1 ? [[50, 50]] : n === 2 ? [[30, 50], [70, 50]] : [[50, 28], [28, 70], [72, 70]], r = n === 1 ? 30 : n === 2 ? 18 : 17;
  const one = ([x, y]) => { const st = ' fill="' + fill + '" stroke="' + col + '" stroke-width="' + sw * r / 30 + '" stroke-linejoin="round"';
    switch (L.SHAPES[cl.shape]) {
      case 'circle': return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + st + '/>';
      case 'square': return '<rect x="' + (x - r * 0.85) + '" y="' + (y - r * 0.85) + '" width="' + r * 1.7 + '" height="' + r * 1.7 + '" rx="' + r * 0.2 + '"' + st + '/>';
      case 'tri': return '<polygon points="' + x + ',' + (y - r) + ' ' + (x + r * 0.95) + ',' + (y + r * 0.75) + ' ' + (x - r * 0.95) + ',' + (y + r * 0.75) + '"' + st + '/>';
      case 'diamond': return '<polygon points="' + x + ',' + (y - r) + ' ' + (x + r * 0.8) + ',' + y + ' ' + x + ',' + (y + r) + ' ' + (x - r * 0.8) + ',' + y + '"' + st + '/>';
      case 'hex': return '<polygon points="' + [0, 1, 2, 3, 4, 5].map((k) => (x + Math.cos(k * 1.047) * r).toFixed(1) + ',' + (y + Math.sin(k * 1.047) * r).toFixed(1)).join(' ') + '"' + st + '/>';
      default: return '<polygon points="' + [...Array(10).keys()].map((k) => { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; return (x + Math.cos(a) * rr).toFixed(1) + ',' + (y + Math.sin(a) * rr).toFixed(1); }).join(' ') + '"' + st + '/>';
    } };
  return '<svg viewBox="0 0 100 100" aria-hidden="true">' + pos.map(one).join('') + '</svg>';
}
R.matrix = {
  start(c) { const p = L.genMatrix(c.d, c.l); c.p = p; $('pl-ask').textContent = T('Mỗi hàng và cột theo một quy luật (hình, màu, số lượng, tô/viền). Ô nào còn thiếu?', 'Rows and columns follow rules (shape, colour, count, filled/outline). Which tile is missing?');
    choice(c, '<div class="mx">' + p.cells.map((cl) => '<div>' + shapeSVG(cl) + '</div>').join('') + '<div class="q">?</div></div>', p.opts, p.ans, (o) => '<span class="sv">' + shapeSVG(o) + '</span>', true); },
  hint: choiceHint
};
// 6. Tắt đèn
R.lights = {
  start(c) { const p = L.genLights(c.d, c.l); c.p = p; c.g = p.g.slice(); c.mine = new Array(p.n * p.n).fill(0); c.moves = 0; c.tip = -1;
    $('pl-ask').textContent = T('Bấm một ô sẽ đổi trạng thái ô đó và 4 ô kề. Tắt hết đèn! Tối thiểu: ', 'A tap flips that cell and its 4 neighbours. Turn every light off! Par: ') + p.par;
    board().innerHTML = '<div class="lg" id="lg" style="grid-template-columns:repeat(' + p.n + ',1fr);width:min(100%,' + p.n * 70 + 'px)">' + c.g.map((_, i) => '<button data-i="' + i + '" aria-label="' + T('Ô ', 'Cell ') + (i + 1) + '"></button>').join('') + '</div>';
    $('lg').onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b || c.done) return; const i = +b.dataset.i; L.press(c.g, p.n, i); c.mine[i] ^= 1; c.moves++; c.tip = -1; Hub.sound.tone(c.g[i] ? 720 : 420, 0.04, 'sine', 0.08); this.draw(c);
      if (c.g.every((v) => !v)) { msg(T('Tắt hết rồi! ', 'All dark! ') + c.moves + T(' lần bấm', ' moves')); solved(c.hints ? 1 : c.moves <= p.par ? 3 : c.moves <= p.par * 2 ? 2 : 1); } else msg(T('Số lần bấm: ', 'Moves: ') + c.moves); };
    this.draw(c); },
  draw(c) { [...$('lg').children].forEach((b, i) => { b.className = (c.g[i] ? 'on' : '') + (i === c.tip ? ' tip' : ''); }); },
  hint(c) { const need = c.p.sol.map((v, i) => v ^ c.mine[i]), i = need.indexOf(1); if (i < 0) return false; c.tip = i; this.draw(c); msg(T('Thử bấm ô viền đỏ', 'Try the red-dashed cell')); }
};
// 7. Tranh ô số
R.nono = {
  start(c) { const p = L.genNono(c.d, c.l); c.p = p; c.g = new Array(p.w * p.h).fill(0); c.tool = 1;
    $('pl-ask').textContent = T('Số ở đầu hàng/cột là độ dài các đoạn ô tô liền nhau, theo thứ tự. Kéo để tô nhiều ô.', 'Clues give the lengths of filled runs, in order. Drag to paint several cells.');
    const cw = Math.min(40, Math.floor((Math.min(innerWidth, 560) - 24) / (p.w + 3.2)));
    let h = '<div class="tools"><div class="seg" id="tool"><button data-t="1" aria-pressed="true">⬛ ' + T('Tô', 'Fill') + '</button><button data-t="2" aria-pressed="false">✕ ' + T('Đánh dấu', 'Mark') + '</button></div></div>';
    h += '<div class="nono" id="nn" style="grid-template-columns:auto repeat(' + p.w + ',' + cw + 'px)"><div></div>';
    h += p.cols.map((cl, x) => '<div class="cl c" data-cx="' + x + '">' + cl.join('<br>') + '</div>').join('');
    for (let y = 0; y < p.h; y++) { h += '<div class="cl r" data-ry="' + y + '">' + p.rows[y].join(' ') + '</div>'; for (let x = 0; x < p.w; x++) h += '<div class="c0' + ((x % 5 === 4 && x < p.w - 1) ? ' bx' : '') + ((y % 5 === 4 && y < p.h - 1) ? ' by' : '') + '" data-i="' + (y * p.w + x) + '"></div>'; }
    board().innerHTML = h + '</div>';
    $('tool').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; c.tool = +b.dataset.t; [...$('tool').children].forEach((x) => x.setAttribute('aria-pressed', x === b)); };
    const nn = $('nn'); let paint = null;
    const cellAt = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.dataset && el.dataset.i !== undefined && nn.contains(el) ? +el.dataset.i : -1; };
    const apply = (i) => { if (i < 0 || c.done || c.g[i] === paint) return; c.g[i] = paint; this.cell(c, i); };
    nn.addEventListener('pointerdown', (e) => { const i = cellAt(e); if (i < 0 || c.done) return; e.preventDefault(); const t = e.button === 2 ? 2 : c.tool; paint = c.g[i] === t ? 0 : t; apply(i); Hub.sound.tone(paint === 1 ? 560 : 380, 0.03, 'sine', 0.05); });
    nn.addEventListener('pointermove', (e) => { if (paint !== null) apply(cellAt(e)); });
    const upf = () => { if (paint === null) return; paint = null; this.check(c); };
    addEventListener('pointerup', upf); c.cleanup = () => removeEventListener('pointerup', upf);
    nn.addEventListener('contextmenu', (e) => e.preventDefault());
  },
  cell(c, i) { const el = $('nn').querySelector('[data-i="' + i + '"]'); el.classList.toggle('f', c.g[i] === 1); el.textContent = c.g[i] === 2 ? '✕' : ''; },
  check(c) {
    const p = c.p, f = c.g.map((v) => (v === 1 ? 1 : 0)), rc = L.rowClues(f, p.w, p.h), cc = L.colClues(f, p.w, p.h), eq = (a, b) => a.join() === b.join();
    $('nn').querySelectorAll('[data-ry]').forEach((el) => el.classList.toggle('ok', eq(rc[+el.dataset.ry], p.rows[+el.dataset.ry])));
    $('nn').querySelectorAll('[data-cx]').forEach((el) => el.classList.toggle('ok', eq(cc[+el.dataset.cx], p.cols[+el.dataset.cx])));
    if (L.nonoSolved(p, c.g)) { msg(T('Bức tranh hoàn thành!', 'Picture complete!')); c.cleanup && c.cleanup(); solved(c.hints === 0 ? 3 : c.hints <= 2 ? 2 : 1); }
  },
  hint(c) { const p = c.p, wrong = c.g.map((v, i) => ((v === 1) !== (p.sol[i] === 1) ? i : -1)).filter((i) => i >= 0); if (!wrong.length) return false; const i = wrong[Math.floor(Math.random() * wrong.length)]; c.g[i] = p.sol[i] ? 1 : 2; this.cell(c, i); msg(T('Đã sửa một ô', 'Fixed one cell')); this.check(c); }
};
// 8. Ống nước
function pipeSVG(m, isSrc) {
  const seg = [[50, 0], [100, 50], [50, 100], [0, 50]].map(([x, y], k) => (m & (1 << k) ? 'M50 50L' + x + ' ' + y : '')).join('');
  return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="' + seg + '" stroke="#575080" stroke-width="30" stroke-linecap="round" fill="none"/><path class="w" d="' + seg + '" stroke-width="16" stroke-linecap="round" fill="none"/>' + (isSrc ? '<circle cx="50" cy="50" r="22" fill="#4a8fe0" stroke="#fff" stroke-width="5"/>' : '<circle cx="50" cy="50" r="9" fill="#575080"/>') + '</svg>';
}
R.pipes = {
  start(c) { const p = L.genPipes(c.d, c.l); c.p = p; c.cur = p.cur.slice(); c.turn = p.cur.map(() => 0); c.taps = 0;
    $('pl-ask').textContent = T('Chạm để xoay ống. Nối để nước từ nguồn xanh chảy tới mọi ô.', 'Tap to rotate. Get water from the blue source to every tile.');
    board().innerHTML = '<div class="pp" id="pp" style="grid-template-columns:repeat(' + p.n + ',1fr)">' + c.cur.map((m, i) => '<button data-i="' + i + '" aria-label="' + T('Ống ', 'Pipe ') + (i + 1) + '">' + pipeSVG(p.cur[i], i === p.src) + '</button>').join('') + '</div>';
    $('pp').onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b || c.done) return; this.rot(c, +b.dataset.i); };
    this.flow(c); },
  rot(c, i) { c.cur[i] = L.rot(c.cur[i], 1); c.turn[i]++; c.taps++; $('pp').children[i].firstChild.style.transform = 'rotate(' + c.turn[i] * 90 + 'deg)'; Hub.sound.tone(480, 0.03, 'triangle', 0.06); this.flow(c); },
  flow(c) { const p = c.p, wet = L.pipesReach(c.cur, p.n, p.src); [...$('pp').children].forEach((b, i) => b.querySelector('.w').setAttribute('stroke', wet.has(i) ? '#5ab8f0' : '#8d86b3'));
    if (wet.size === p.n * p.n) { msg(T('Nước đã tới mọi nơi! 💧', 'Water everywhere! 💧')); solved(c.hints === 0 ? 3 : c.hints <= 2 ? 2 : 1); } },
  hint(c) { const p = c.p, wrong = c.cur.map((m, i) => (m !== p.sol[i] ? i : -1)).filter((i) => i >= 0); if (!wrong.length) return false; const i = wrong[0]; let k = 0; while (c.cur[i] !== p.sol[i] && k++ < 4) { c.cur[i] = L.rot(c.cur[i], 1); c.turn[i]++; } $('pp').children[i].firstChild.style.transform = 'rotate(' + c.turn[i] * 90 + 'deg)'; msg(T('Đã xoay đúng một ống', 'Fixed one pipe')); this.flow(c); }
};

Hub.on('restart', () => { if (ctx && !$('play').hidden) play(ctx.l); });
// [w25] Đua online: chủ phòng chọn thể loại + độ khó/màn; câu đố sinh từ hạt giống của màn nên mọi người cùng một đề
if (Hub.race) Hub.race.adapt({
  modes: () => L.CATS.map((c) => [c, INFO[c][1], INFO[c][2]]), mode: () => cat,
  levels: { count: () => 3 * L.LEVELS, cur: () => diff * L.LEVELS + lv, label: (i) => T(DIFF[Math.floor(i / L.LEVELS)][0], DIFF[Math.floor(i / L.LEVELS)][1]) + ' · ' + T('Màn ', 'Level ') + (i % L.LEVELS + 1) },
  load: (c) => { if (INFO[c.mode]) cat = c.mode; const i = Math.max(0, Math.min(3 * L.LEVELS - 1, c.lv | 0)); diff = Math.floor(i / L.LEVELS); $('win').hidden = true; play(i % L.LEVELS); },
  rankBy: 'time', dur: 300
});
home();
window.__t = { get ctx() { return ctx; }, L, R, play(c, d, l) { cat = c; diff = d; play(l); }, home, levels, solveNow() { const c = ctx; if (c.cat === 'cipher') { c.typed = c.slots.filter((i) => !c.revealed.has(i)).map((i) => c.p.ans[i]); R.cipher.key(c, 'OK'); } else if (['seq', 'emoji', 'matrix'].includes(c.cat)) $('opts').children[c.ansIdx].click(); else if (c.cat === 'safe') { c.p.code.forEach((v) => R.safe.key(c, String(v))); R.safe.key(c, 'OK'); } else if (c.cat === 'lights') { c.p.sol.forEach((v, i) => v && $('lg').children[i].click()); } else if (c.cat === 'nono') { c.g = c.p.sol.slice(); c.g.forEach((_, i) => R.nono.cell(c, i)); R.nono.check(c); } else if (c.cat === 'pipes') { while (!c.done) R.pipes.hint(c); } } };
