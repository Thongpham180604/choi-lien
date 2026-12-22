// Luyện Gõ Phím – bài gõ theo thời gian, số từ, câu, đoạn văn, phím hay sai hoặc văn bản tự nhập.
// Đo tốc độ (WPM = từ/phút, 1 từ = 5 ký tự), tốc độ thô, độ chính xác, độ đều tay, ký tự/phút.
import { genWords, genSentences, genWeak, genCustom, wordOk, charStates, result, rank, norm } from './logic.js';

const Hub = window.Hub;
Hub.textInput = true;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const inp = $('inp'), track = $('track'), wordsBox = $('words');

const DEF = { lang: 'vi', type: 'time', time: 30, count: 25, sent: 3, para: 6, punct: false, numbers: false, lenient: false, custom: '' };
let cfg = Object.assign({}, DEF, Hub.get('cfg', {}));
let test = null, timer = 0, lastWeak = [];

// ---------- Tùy chọn ----------
const TYPES = () => [
  ['time', '⏱ ' + T('Thời gian', 'Time')], ['words', '🔤 ' + T('Số từ', 'Words')], ['sent', '💬 ' + T('Câu', 'Sentences')],
  ['para', '📄 ' + T('Đoạn văn', 'Paragraph')], ['weak', '🎯 ' + T('Phím hay sai', 'Weak keys')], ['custom', '✍️ ' + T('Tự nhập', 'Custom')]
];
function segButtons(box, items, isOn, onPick) {
  box.innerHTML = '';
  for (const [v, label, title] of items) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; if (title) b.title = title;
    b.setAttribute('aria-pressed', isOn(v));
    b.onclick = () => { onPick(v); b.blur(); };
    box.appendChild(b);
  }
}
function drawCfg() {
  segButtons($('g-lang'), [['vi', '🇻🇳 ' + T('Tiếng Việt', 'Vietnamese')], ['en', '🇬🇧 ' + T('Tiếng Anh', 'English')]], (v) => cfg.lang === v, (v) => setCfg({ lang: v }));
  segButtons($('g-type'), TYPES(), (v) => cfg.type === v, (v) => { if (v === 'custom') openCustom(); else setCfg({ type: v }); });
  let sub = [];
  if (cfg.type === 'time') sub = [15, 30, 60, 120].map((n) => [n, n + 's']);
  else if (cfg.type === 'words' || cfg.type === 'weak') sub = [10, 25, 50, 100].map((n) => [n, String(n)]);
  else if (cfg.type === 'sent') sub = [1, 3, 5, 10].map((n) => [n, n + ' ' + T('câu', n > 1 ? 'sentences' : 'sentence')]);
  else if (cfg.type === 'para') sub = [[3, T('Ngắn', 'Short')], [6, T('Vừa', 'Medium')], [10, T('Dài', 'Long')]];
  const key = { time: 'time', words: 'count', weak: 'count', sent: 'sent', para: 'para' }[cfg.type];
  segButtons($('g-sub'), sub, (v) => cfg[key] === v, (v) => setCfg({ [key]: v }));
  const opts = [];
  if (['time', 'words'].includes(cfg.type)) { opts.push(['punct', '@ ' + T('Dấu câu', 'Punctuation')]); opts.push(['numbers', '# ' + T('Số', 'Numbers')]); }
  if (cfg.lang === 'vi' || cfg.type === 'custom') opts.push(['lenient', T('Gõ không dấu', 'Ignore diacritics'), T('Chấp nhận gõ không dấu, ví dụ "viet" = "Việt"', 'Accept letters without diacritics')]);
  if (cfg.type === 'custom') opts.push(['edit', '✏️ ' + T('Sửa văn bản', 'Edit text')]);
  segButtons($('g-opt'), opts, (v) => !!cfg[v], (v) => { if (v === 'edit') openCustom(); else setCfg({ [v]: !cfg[v] }); });
}
function setCfg(ch) { Object.assign(cfg, ch); Hub.set('cfg', cfg); drawCfg(); newTest(); }
function openCustom() {
  const d = $('dlg');
  $('dlg-txt').value = cfg.custom || T('Gõ hoặc dán đoạn văn bạn muốn luyện vào đây.', 'Type or paste the text you want to practise here.');
  if (!d.showModal) { const t = prompt(T('Văn bản để luyện:', 'Text to practise:'), cfg.custom || ''); if (t && genCustom(t).length) setCfg({ type: 'custom', custom: t }); return; }
  d.showModal(); setTimeout(() => $('dlg-txt').select(), 30);
  d.onclose = () => {
    if (d.returnValue === 'ok' && genCustom($('dlg-txt').value).length) setCfg({ type: 'custom', custom: $('dlg-txt').value.slice(0, 8000) });
    else if (!genCustom(cfg.custom).length && cfg.type === 'custom') setCfg({ type: 'words' });
    d.returnValue = '';
  };
}

// ---------- Bài gõ ----------
function makeWords(n) {
  // [w25] Đua online: mọi người cùng một đoạn chữ (Hub.race.rng), không dấu câu/số riêng
  const rc = Hub.race && Hub.race.on, r = rc ? Hub.race.rng(13) : Math.random;
  const o = rc ? {} : { punct: cfg.punct, numbers: cfg.numbers };
  switch (cfg.type) {
    case 'time': return genWords(cfg.lang, n || 120, o, r);
    case 'words': return genWords(cfg.lang, cfg.count, o, r);
    case 'weak': return genWeak(cfg.lang, weakChars().length ? weakChars() : ['a', 'e', 'n'], cfg.count);
    case 'sent': return genSentences(cfg.lang, cfg.sent, r);
    case 'para': return genSentences(cfg.lang, cfg.para, r);
    case 'custom': return genCustom(cfg.custom);
  }
  return genWords(cfg.lang, 25, o);
}
function newTest() {
  clearInterval(timer); timer = 0;
  const words = makeWords().map((t) => ({ target: t, typed: '', done: false }));
  test = { words, idx: 0, started: false, done: false, elapsed: 0, last: 0, keys: { ok: 0, bad: 0 }, samples: [], secRaw: 0, secErr: 0, errs: {}, prevVal: '' };
  inp.value = ''; inp.disabled = false; inp.classList.remove('bad');
  $('cfg').classList.remove('busy');
  $('res').hidden = true; $('test').hidden = false;
  renderAll(); live(); tip();
  setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) { /* */ } }, 0);
}
function begin() {
  test.started = true; test.last = performance.now();
  $('cfg').classList.add('busy');
  Hub.started(); tip();
  timer = setInterval(tick, 100);
}
function tick() {
  if (!test || test.done || !test.started) return;
  const now = performance.now(), dt = (now - test.last) / 1000; test.last = now;
  if (Hub.paused || document.hidden) return;
  const before = Math.floor(test.elapsed);
  test.elapsed += dt;
  if (Math.floor(test.elapsed) > before) {
    // mỗi giây: lưu tốc độ hiện tại, tốc độ thô và lỗi trong giây đó (cho biểu đồ)
    const r = result({ words: test.words, secs: test.elapsed, keys: test.keys, lenient: cfg.lenient });
    test.samples.push({ t: Math.floor(test.elapsed), wpm: r.wpm, raw: test.secRaw / 5 * 60, err: test.secErr });
    test.secRaw = 0; test.secErr = 0;
  }
  if (cfg.type === 'time' && test.elapsed >= cfg.time) { test.elapsed = cfg.time; finish(); return; }
  live();
}
const cur = () => test.words[test.idx];

// ---------- Vẽ chữ ----------
function wordHtml(w, i) {
  const st = charStates(w.typed, w.target, cfg.lenient);
  let h = '';
  for (let k = 0; k < st.length; k++) {
    const ch = st[k] === 'extra' ? w.typed[k] : w.target[k];
    let cls = st[k] === 'todo' ? '' : st[k];
    if (i === test.idx && k === w.typed.length) cls += ' caret';
    h += '<i' + (cls ? ' class="' + cls.trim() + '"' : '') + '>' + esc(ch) + '</i>';
  }
  if (i === test.idx && w.typed.length >= st.length) h = h.replace(/<i([^>]*)>([^<]*)<\/i>$/, (m, a, c) => '<i' + (a ? a.replace('class="', 'class="caret-end ') : ' class="caret-end"') + '>' + c + '</i>');
  return h;
}
function esc(c) { return c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c; }
function renderAll() {
  let h = '';
  test.words.forEach((w, i) => { h += '<span class="w' + cls(w, i) + '" data-i="' + i + '">' + wordHtml(w, i) + '</span>'; });
  track.innerHTML = h;
  scroll();
}
function cls(w, i) { return (i === test.idx ? ' cur' : '') + (w.done ? ' done' + (wordOk(w.typed, w.target, cfg.lenient) ? '' : ' wrong') : ''); }
function renderWord(i) {
  const el = track.children[i]; if (!el) return;
  const w = test.words[i];
  el.className = 'w' + cls(w, i); el.innerHTML = wordHtml(w, i);
}
function appendWords(list) {
  const start = test.words.length;
  for (const t of list) test.words.push({ target: t, typed: '', done: false });
  let h = '';
  for (let i = start; i < test.words.length; i++) h += '<span class="w" data-i="' + i + '">' + wordHtml(test.words[i], i) + '</span>';
  track.insertAdjacentHTML('beforeend', h);
}
let lineTop = 0;
function scroll() {
  const el = track.children[test.idx]; if (!el) return;
  const lh = el.offsetHeight || 40;
  const top = el.offsetTop;
  // giữ dòng đang gõ ở dòng thứ 2 (dòng đầu vẫn thấy chữ vừa gõ)
  const target = Math.max(0, top - lh);
  if (target !== lineTop) { lineTop = target; track.style.transform = 'translateY(' + -target + 'px)'; }
  if (test.idx === 0) { lineTop = 0; track.style.transform = ''; }
}

// ---------- Nhận phím ----------
function weakChars() {
  const e = Hub.get('errs', {});
  return Object.entries(e).filter(([c]) => /\S/.test(c)).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c]) => c);
}
function onInput() {
  if (!test || test.done || Hub.paused) return;
  let val = inp.value.normalize('NFC');
  if (!test.started) { if (!val.trim()) { inp.value = ''; return; } begin(); }
  // dấu cách / xuống dòng: kết thúc từ
  if (/\s/.test(val)) {
    const parts = val.split(/\s+/);
    const head = parts.shift();
    if (head) { typeChars(head); commit(); }
    const rest = parts.join('');
    inp.value = rest; test.prevVal = '';
    if (!test.done && rest) typeChars(rest);
    else if (!head && !rest) inp.value = '';
    return;
  }
  typeChars(val);
}
function typeChars(val) {
  const w = cur(); if (!w) return;
  const prev = test.prevVal;
  // đếm phím đúng/sai: ký tự mới thêm vào cuối, hoặc bộ gõ tiếng Việt đổi ký tự cuối (a → â)
  if (val.length > prev.length && val.startsWith(prev)) {
    for (let k = prev.length; k < val.length; k++) keystroke(val[k], w.target[k]);
  } else if (val.length === prev.length && val.length && val.slice(0, -1) === prev.slice(0, -1) && val !== prev) {
    const k = val.length - 1; if (w.target[k] != null && charMatch(val[k], w.target[k])) test.keys.ok++;
  } else if (val.length > prev.length) {
    // bộ gõ thay cả cụm: chỉ đếm ký tự cuối
    keystroke(val[val.length - 1], w.target[val.length - 1]);
  }
  test.prevVal = val;
  w.typed = val;
  renderWord(test.idx);
  inp.classList.toggle('bad', !targetStarts(w));
  // bài theo số từ / câu: gõ đúng từ cuối cùng là xong, không cần dấu cách
  if (cfg.type !== 'time' && test.idx === test.words.length - 1 && wordOk(w.typed, w.target, cfg.lenient)) { w.done = true; finish(); return; }
}
function charMatch(a, b) { return a === b || (cfg.lenient && norm(a) === norm(b)); }
function targetStarts(w) { const st = charStates(w.typed, w.target, cfg.lenient); return !st.some((s) => s === 'bad' || s === 'extra'); }
function keystroke(c, want) {
  test.secRaw++;
  if (want != null && (charMatch(c, want) || (cfg.lang === 'vi' && !cfg.lenient && norm(c) === norm(want)))) test.keys.ok++;
  else {
    test.keys.bad++; test.secErr++;
    if (want != null) { const k = want.toLowerCase(); test.errs[k] = (test.errs[k] || 0) + 1; }
  }
}
function commit() {
  const w = cur(); if (!w) return;
  w.done = true; test.secRaw++;
  if (!wordOk(w.typed, w.target, cfg.lenient)) { Hub.sound.play('error'); for (let k = w.typed.length; k < w.target.length; k++) { const c = w.target[k].toLowerCase(); test.errs[c] = (test.errs[c] || 0) + 1; } }
  else test.keys.ok++;
  test.idx++; test.prevVal = '';
  renderWord(test.idx - 1);
  inp.classList.remove('bad');
  if (test.idx >= test.words.length) {
    if (cfg.type === 'time') appendWords(makeWords(60));
    else { finish(); return; }
  }
  if (cfg.type === 'time' && test.words.length - test.idx < 40) appendWords(makeWords(60));
  renderWord(test.idx); scroll(); live();
}
inp.addEventListener('input', onInput);
inp.addEventListener('keydown', (e) => {
  if (!test || test.done) return;
  if (e.key === 'Enter') { e.preventDefault(); if (!test.started) { if (inp.value.trim()) onInput(); return; } if (inp.value) { inp.value += ' '; onInput(); } return; }
  // xóa lùi về từ trước nếu từ đó gõ sai
  if (e.key === 'Backspace' && !inp.value && test.idx > 0) {
    const p = test.words[test.idx - 1];
    if (!wordOk(p.typed, p.target, cfg.lenient)) {
      e.preventDefault();
      test.idx--; p.done = false; inp.value = p.typed; test.prevVal = p.typed;
      renderWord(test.idx + 1); renderWord(test.idx); scroll();
    }
  }
  if (e.key === 'Escape') { e.preventDefault(); newTest(); }
});
wordsBox.addEventListener('pointerdown', (e) => { e.preventDefault(); inp.focus(); });
$('again').onclick = () => newTest();

// ---------- Thanh trạng thái ----------
function live() {
  if (!test) return;
  const r = result({ words: test.words, secs: Math.max(test.elapsed, 1), keys: test.keys, lenient: cfg.lenient });
  $('l-main').textContent = cfg.type === 'time' ? Math.max(0, Math.ceil(cfg.time - test.elapsed)) : test.idx + '/' + test.words.length;
  $('l-wpm').innerHTML = (test.started ? Math.round(r.wpm) : 0) + ' <small>WPM</small>';
  $('l-acc').textContent = (test.keys.ok + test.keys.bad ? Math.round(r.acc) : 100) + '%';
}
function tip() {
  $('l-hint').textContent = test.started ? '' : T('Bắt đầu gõ để tính giờ', 'Start typing to begin');
  $('tip').innerHTML = Hub.isTouch ? T('Chạm vào khung chữ để gõ · nút ↻ để làm bài mới', 'Tap the text to type · ↻ for a new test')
    : T('<kbd>Dấu cách</kbd> sang từ mới · <kbd>Esc</kbd> hoặc <kbd>Tab</kbd> rồi <kbd>Enter</kbd> để làm bài mới · gõ sai có thể xóa lùi về từ trước', '<kbd>Space</kbd> next word · <kbd>Esc</kbd> or <kbd>Tab</kbd> then <kbd>Enter</kbd> for a new test · Backspace returns to a wrong word');
}

// ---------- Kết quả ----------
function modeId() {
  const g = cfg.type === 'time' ? 'tg' : cfg.type === 'words' ? 'tu' : (cfg.type === 'sent' || cfg.type === 'para') ? 'cau' : null;
  return g ? cfg.lang + '-' + g : null;
}
function cfgLabel(c = cfg) {
  const lang = c.lang === 'vi' ? T('Tiếng Việt', 'Vietnamese') : T('Tiếng Anh', 'English');
  const ty = { time: c.time + T(' giây', 's'), words: c.count + T(' từ', ' words'), weak: T('Phím hay sai', 'Weak keys') + ' ' + c.count, sent: c.sent + T(' câu', ' sentences'), para: T('Đoạn văn ', 'Paragraph ') + ({ 3: T('ngắn', 'short'), 6: T('vừa', 'medium'), 10: T('dài', 'long') }[c.para] || ''), custom: T('Tự nhập', 'Custom') }[c.type];
  const extra = [c.punct && ['time', 'words'].includes(c.type) ? T('dấu câu', 'punctuation') : '', c.numbers && ['time', 'words'].includes(c.type) ? T('số', 'numbers') : '', c.lenient ? T('không dấu', 'no diacritics') : ''].filter(Boolean);
  return lang + ' · ' + ty + (extra.length ? ' · ' + extra.join(', ') : '');
}
const cfgKey = (c = cfg) => [c.lang, c.type, c.type === 'time' ? c.time : c.type === 'sent' ? c.sent : c.type === 'para' ? c.para : c.count, c.punct ? 'p' : '', c.numbers ? 'n' : '', c.lenient ? 'l' : ''].join('|');
function finish() {
  if (test.done) return;
  test.done = true; clearInterval(timer); timer = 0;
  const now = performance.now(); if (cfg.type !== 'time' && !Hub.paused) test.elapsed += (now - test.last) / 1000;
  const secs = Math.max(test.elapsed, 0.5);
  const words = cfg.type === 'time' ? test.words.slice(0, test.idx + 1) : test.words;
  const raws = test.samples.map((s) => s.raw);
  const r = result({ words, secs, keys: test.keys, samples: raws, lenient: cfg.lenient });
  inp.disabled = true; inp.blur();
  $('cfg').classList.remove('busy');
  // lỗi theo phím: cộng dồn để luyện phím hay sai
  const all = Hub.get('errs', {});
  for (const [c, n] of Object.entries(test.errs)) all[c] = Math.round(((all[c] || 0) * 0.85 + n) * 10) / 10;
  Hub.set('errs', all);
  lastWeak = Object.entries(test.errs).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c]) => c);
  // kỷ lục theo cấu hình chi tiết + bảng điểm theo nhóm
  const valid = r.wpm > 0 && r.acc >= 50 && secs >= 3;
  const pbs = Hub.get('pb', {}), key = cfgKey();
  const prevPb = pbs[key] ? pbs[key].wpm : 0;
  const isPb = valid && r.wpm > prevPb;
  if (isPb) { pbs[key] = { wpm: r.wpm, acc: r.acc, at: Date.now() }; Hub.set('pb', pbs); }
  const mid = modeId();
  if (valid && mid) Hub.saveScore(Math.round(r.wpm), { mode: mid });
  if (valid) {
    const hist = Hub.get('hist', []);
    hist.unshift({ at: Date.now(), wpm: r.wpm, raw: r.raw, acc: r.acc, c: cfgLabel(), key });
    Hub.set('hist', hist.slice(0, 50));
    const n = Hub.get('count', 0) + 1; Hub.set('count', n);
    if (n >= 10) Hub.unlock('tests10');
    if (n >= 50) Hub.unlock('tests50');
  }
  if (valid) {
    if (r.wpm >= 30) Hub.unlock('wpm30');
    if (r.wpm >= 50) Hub.unlock('wpm50');
    if (r.wpm >= 70) Hub.unlock('wpm70');
    if (r.wpm >= 100) Hub.unlock('wpm100');
    if (r.acc >= 100 && r.wordsOk >= 20) Hub.unlock('acc100');
    if (cfg.type === 'time' && cfg.time >= 120) Hub.unlock('marathon');
    if (cfg.lang === 'vi' && !cfg.lenient && r.wpm >= 40) Hub.unlock('vi40');
    if (cfg.type === 'para' && cfg.para >= 10) Hub.unlock('para');
    if (cfg.punct && cfg.numbers && r.wpm >= 30) Hub.unlock('symbols');
  }
  Hub.sound.play(isPb ? 'record' : 'win');
  showResult(r, isPb, prevPb, valid);
  if (Hub.race && Hub.race.on) Hub.gameOver({ won: true, record: false, score: Math.round(r.wpm * 10) / 10, format: (v) => Math.round(v) + ' WPM · ' + Math.round(r.acc) + '%' });
  drawHist();
}
function showResult(r, isPb, prevPb, valid) {
  $('test').hidden = true; $('res').hidden = false;
  const rk = rank(r.wpm);
  $('r-wpm').textContent = Math.round(r.wpm);
  $('r-rank-ic').textContent = rk[1]; $('r-rank').textContent = T(rk[2], rk[3]);
  $('r-pb').textContent = !valid ? T('Bài này không tính (quá ngắn hoặc sai quá nhiều)', 'Not counted (too short or too many errors)') : isPb ? '🎉 ' + T('Kỷ lục mới cho kiểu bài này!', 'New personal best!') + (prevPb ? ' (' + T('cũ', 'was') + ' ' + Math.round(prevPb) + ')' : '') : T('Kỷ lục: ', 'Best: ') + Math.round(prevPb) + ' WPM';
  $('r-cfg').textContent = cfgLabel();
  const cells = [
    [T('Chính xác', 'Accuracy'), r.acc + '%'], [T('Tốc độ thô', 'Raw'), Math.round(r.raw) + ' WPM'], [T('Ký tự/phút', 'Chars/min'), r.cpm],
    [T('Đều tay', 'Consistency'), r.consistency + '%'], [T('Từ đúng / sai', 'Words ok / wrong'), r.wordsOk + ' / ' + r.wordsBad],
    [T('Ký tự đúng/sai/thừa/thiếu', 'Chars ok/wrong/extra/missed'), r.ok + '/' + r.bad + '/' + r.extra + '/' + r.missed], [T('Thời gian', 'Time'), fmtSecs(r.secs)]
  ];
  $('r-grid').innerHTML = cells.map(([k, v]) => '<div><small>' + k + '</small><b>' + v + '</b></div>').join('');
  $('r-weak').innerHTML = lastWeak.length ? T('Phím gõ sai nhiều nhất: ', 'Most missed keys: ') + lastWeak.map((c) => '<kbd>' + esc(c) + '</kbd>').join('') : '✨ ' + T('Không sai phím nào, quá đỉnh!', 'No mistakes at all, brilliant!');
  $('b-weak').hidden = !(lastWeak.length || weakChars().length);
  result.last = r;
  drawChart();
  $('b-next').focus();
  $('res').scrollIntoView({ block: 'nearest' });
}
function fmtSecs(s) { s = Math.round(s); return s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + 's'; }
function drawChart() {
  const cv = $('chart'), dpr = Math.min(devicePixelRatio || 1, 2);
  const W = cv.clientWidth || 600, H = cv.clientHeight || 180;
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = test.samples.length ? test.samples : [{ t: 1, wpm: result.last.wpm, raw: result.last.raw, err: 0 }];
  const css = getComputedStyle(document.documentElement);
  const cText = css.getPropertyValue('--muted').trim() || '#666', cPri = css.getPropertyValue('--primary').trim() || '#6c58bf', cGrid = css.getPropertyValue('--surface-2').trim() || '#eee';
  const L = 36, R = 10, Tp = 10, B = 22, w = W - L - R, h = H - Tp - B;
  const max = Math.max(20, ...s.map((x) => Math.max(x.wpm, x.raw))) * 1.1;
  const step = max > 150 ? 50 : max > 60 ? 20 : 10;
  ctx.clearRect(0, 0, W, H);
  ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = cText; ctx.strokeStyle = cGrid; ctx.lineWidth = 1;
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let v = 0; v <= max; v += step) { const y = Tp + h - v / max * h; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W - R, y); ctx.stroke(); ctx.fillText(v, L - 6, y); }
  const n = s.length, X = (i) => L + (n === 1 ? w / 2 : i / (n - 1) * w), Y = (v) => Tp + h - Math.min(v, max) / max * h;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const every = Math.max(1, Math.ceil(n / 10));
  s.forEach((p, i) => { if (i % every === 0 || i === n - 1) ctx.fillText(p.t + 's', X(i), H - B + 6); });
  const line = (key, color, width, dash) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.beginPath(); s.forEach((p, i) => (i ? ctx.lineTo(X(i), Y(p[key])) : ctx.moveTo(X(i), Y(p[key])))); ctx.stroke(); ctx.setLineDash([]); };
  line('raw', cText, 1.5, [4, 4]);
  line('wpm', cPri, 3);
  ctx.fillStyle = '#e8536f';
  s.forEach((p, i) => { if (p.err) { ctx.beginPath(); ctx.arc(X(i), Tp + 6, Math.min(6, 2 + p.err), 0, 7); ctx.fill(); } });
  // chú thích
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '700 11px system-ui, sans-serif';
  const lg = [[cPri, 'WPM'], [cText, T('thô', 'raw')], ['#e8536f', T('lỗi', 'errors')]];
  let lx = L + 8; for (const [c, t] of lg) { ctx.fillStyle = c; ctx.fillRect(lx, Tp + h - 12, 10, 4); ctx.fillStyle = cText; ctx.fillText(t, lx + 14, Tp + h - 10); lx += 22 + ctx.measureText(t).width + 10; }
}
$('b-next').onclick = () => newTest();
$('b-repeat').onclick = () => { const ws = test.words.map((w) => w.target); clearInterval(timer); newTest(); test.words = ws.map((t) => ({ target: t, typed: '', done: false })); renderAll(); live(); };
$('b-weak').onclick = () => { setCfg({ type: 'weak' }); };
$('b-share').onclick = () => { const r = result.last; if (r) Hub.share('⌨️ GameGame – ' + T('Luyện Gõ Phím', 'Typing Practice') + ': ' + Math.round(r.wpm) + ' WPM · ' + r.acc + '% · ' + cfgLabel()); };

// ---------- Lịch sử & kỷ lục ----------
function drawHist() {
  const hist = Hub.get('hist', []), pbs = Hub.get('pb', {});
  const box = $('hist');
  if (!hist.length) { box.innerHTML = ''; return; }
  const last10 = hist.slice(0, 10), avg = (k, a) => Math.round(a.reduce((s, x) => s + x[k], 0) / a.length);
  const d = (t) => { const x = new Date(t); return x.getDate() + '/' + (x.getMonth() + 1) + ' ' + String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
  let h = '<div class="card"><h3>📈 ' + T('Bài gần đây', 'Recent tests') + '</h3><div class="sum"><span>' + T('TB 10 bài: ', 'Avg of 10: ') + avg('wpm', last10) + ' WPM</span><span>' + avg('acc', last10) + '% ' + T('chính xác', 'accuracy') + '</span><span>' + T('Tổng: ', 'Total: ') + Hub.get('count', hist.length) + T(' bài', ' tests') + '</span></div>';
  h += '<table><tr><th>' + T('Lúc', 'When') + '</th><th>' + T('Kiểu bài', 'Test') + '</th><th class="n">WPM</th><th class="n">%</th></tr>';
  for (const x of hist.slice(0, 8)) h += '<tr><td>' + d(x.at) + '</td><td>' + escH(x.c) + '</td><td class="n">' + Math.round(x.wpm) + '</td><td class="n">' + Math.round(x.acc) + '</td></tr>';
  h += '</table></div>';
  const top = Object.entries(pbs).sort((a, b) => b[1].wpm - a[1].wpm).slice(0, 8);
  if (top.length) {
    h += '<div class="card"><h3>🏆 ' + T('Kỷ lục cá nhân', 'Personal bests') + '</h3><table><tr><th>' + T('Kiểu bài', 'Test') + '</th><th class="n">WPM</th><th class="n">%</th></tr>';
    for (const [k, v] of top) h += '<tr><td>' + escH(keyLabel(k)) + '</td><td class="n">' + Math.round(v.wpm) + '</td><td class="n">' + Math.round(v.acc) + '</td></tr>';
    h += '</table><button class="linkbtn" id="clr" type="button">' + T('Xóa lịch sử luyện gõ', 'Clear typing history') + '</button></div>';
  }
  box.innerHTML = h;
  const c = $('clr'); if (c) c.onclick = () => { if (confirm(T('Xóa toàn bộ lịch sử và kỷ lục luyện gõ?', 'Clear all typing history and bests?'))) { Hub.set('hist', []); Hub.set('pb', {}); Hub.set('errs', {}); drawHist(); } };
}
function keyLabel(k) { const [lang, type, n, p, nu, l] = k.split('|'); const c = { lang, type, time: +n, count: +n, sent: +n, para: +n, punct: !!p, numbers: !!nu, lenient: !!l }; return cfgLabel(c); }
function escH(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// ---------- Khởi động ----------
Hub.on('restart', () => newTest());
// [w25] Đua online: chủ phòng chọn ngôn ngữ + kiểu bài; cài đặt riêng của người chơi được trả lại khi rời phòng
{ const RT = [['time.30', '⏱ 30 giây', '⏱ 30 s', { type: 'time', time: 30 }], ['time.60', '⏱ 60 giây', '⏱ 60 s', { type: 'time', time: 60 }], ['words.25', '🔤 25 từ', '🔤 25 words', { type: 'words', count: 25 }],
    ['words.50', '🔤 50 từ', '🔤 50 words', { type: 'words', count: 50 }], ['sent.3', '💬 3 câu', '💬 3 sentences', { type: 'sent', sent: 3 }], ['para.6', '📄 Đoạn văn', '📄 Paragraph', { type: 'para', para: 6 }]];
  const LG = [['vi', 'Việt', 'VI'], ['en', 'Anh', 'EN']];
  let own = null;
  if (Hub.race) Hub.race.adapt({
    modes: () => LG.flatMap((l) => RT.map((x) => [l[0] + '.' + x[0], l[1] + ' · ' + x[1], l[2] + ' · ' + x[2]])),
    mode: () => { const k = RT.find((x) => x[3].type === cfg.type && (x[3].time || x[3].count || x[3].sent || x[3].para) === (cfg.type === 'time' ? cfg.time : cfg.type === 'words' ? cfg.count : cfg.type === 'sent' ? cfg.sent : cfg.para)); return (cfg.lang === 'en' ? 'en' : 'vi') + '.' + (k ? k[0] : 'time.30'); },
    load: (c) => { if (!own) own = Object.assign({}, cfg); const p = String(c.mode || 'vi.time.30').split('.'), k = RT.find((x) => x[0] === p[1] + '.' + p[2]) || RT[0]; Object.assign(cfg, { lang: p[0] === 'en' ? 'en' : 'vi', punct: false, numbers: false }, k[3]); drawCfg(); newTest(); },
    start: () => { try { inp.focus({ preventScroll: true }); } catch (e) { /* */ } },
    score: () => (test && test.started && !test.done ? Math.round(result({ words: test.words, secs: Math.max(test.elapsed, 1), keys: test.keys, lenient: cfg.lenient }).wpm) : null), fmt: (v) => v + ' WPM', dur: 180,
    leave: () => { if (own) { Object.assign(cfg, own); own = null; drawCfg(); } } }); }
Hub.on('pause', () => { if (test && test.started && !test.done) inp.blur(); });
Hub.on('resume', () => { if (test && !test.done) { test.last = performance.now(); inp.focus(); } });
Hub.on('settings', () => { drawCfg(); tip(); live(); drawHist(); if (!$('res').hidden && result.last) showResult(result.last, false, (Hub.get('pb', {})[cfgKey()] || {}).wpm || 0, true); });
function labelsStatic() {
  $('b-next').textContent = '➡️ ' + T('Bài mới', 'Next test');
  $('b-repeat').textContent = '🔁 ' + T('Gõ lại bài này', 'Repeat this test');
  $('b-weak').textContent = '🎯 ' + T('Luyện phím hay sai', 'Practise weak keys');
  $('b-share').textContent = '📤 ' + T('Chia sẻ', 'Share');
  $('dlg-t').textContent = T('Tự nhập văn bản', 'Your own text');
  $('dlg-cancel').textContent = T('Hủy', 'Cancel'); $('dlg-ok').textContent = T('Dùng văn bản này', 'Use this text');
  inp.placeholder = T('Gõ ở đây…', 'Type here…');
}
Hub.on('settings', labelsStatic);
labelsStatic();
if (cfg.type === 'custom' && !genCustom(cfg.custom).length) cfg.type = 'words';
drawCfg();
newTest();
drawHist();
