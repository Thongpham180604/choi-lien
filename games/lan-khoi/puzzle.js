// Khung game giải đố nhiều màn: bảng chọn màn, sao đánh giá, gợi ý, đồng hồ & kỷ lục thời gian, đi lại, làm lại, lưu tiến độ, hiệu ứng qua màn, móc kiểm thử window.__t.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, seg, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL } from './kit.js';
import { wideCanvas, wpointer } from './wide.js';
export { Hub, T, $, text, panel, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL };
// Bộ sinh số ngẫu nhiên có hạt giống (màn chơi luôn giống nhau trên mọi máy)
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const TOP = 58, BOT = 64;
// Ngôi sao vẽ tay (không dùng emoji)
export function star(ctx, x, y, r, fill, stroke) { ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.46 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, r * 0.14); ctx.lineJoin = 'round'; ctx.stroke(); } }
function lock(ctx, x, y, s, c) { const r = s * 0.24; ctx.strokeStyle = c; ctx.lineWidth = s * 0.12; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x - r, y - s * 0.28); ctx.arc(x, y - s * 0.28, r, Math.PI, 0); ctx.lineTo(x + r, y); ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x - s * 0.4, y - s * 0.06, s * 0.8, s * 0.6, s * 0.12); ctx.fill(); ctx.fillStyle = '#f6f3fa'; ctx.beginPath(); ctx.arc(x, y + s * 0.18, s * 0.08, 0, 7); ctx.fill(); ctx.fillRect(x - s * 0.03, y + s * 0.2, s * 0.06, s * 0.16); }
function bulb(ctx, x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y - s * 0.12, s * 0.36, Math.PI * 0.8, Math.PI * 2.2); ctx.lineTo(x + s * 0.18, y + s * 0.3); ctx.lineTo(x - s * 0.18, y + s * 0.3); ctx.closePath(); ctx.fill(); ctx.fillRect(x - s * 0.17, y + s * 0.36, s * 0.34, s * 0.1); ctx.fillRect(x - s * 0.12, y + s * 0.5, s * 0.24, s * 0.08); }
const mmss = (t) => { t = Math.floor(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
/* cfg: { W, H, modes?: [[id, vi, en]], count(mode) -> số màn, level(mode, i) -> trạng thái (xác định),
          draw(ctx, s, ui, api) – vẽ trong vùng y ∈ [TOP, H - BOT], down?(x, y, s, ui) -> nước | null, move?(x, y, isDown, s, ui) -> nước | null, up?(x, y, s, ui) -> nước | null,
          key?(code, s, ui, go), apply(s, m) -> trạng thái mới | null (không hợp lệ), solved(s), par?(s) -> số nước chuẩn, onSolve?(mode, i, moves, s),
          tick?(dt, s, ui), label?(mode, i), noUndo?, clone?(s), hint?(s, mode) -> chuỗi gợi ý dưới đáy,
          reveal?(s) -> chỉ số ô vừa lộ (sửa trực tiếp s) | { move } (đi hộ một nước) | null – nút Gợi ý, cellRect?(s, c) -> [x, y, w, h] để nhấp nháy ô gợi ý,
          tl?: [giây chuẩn cho từng chế độ] hoặc limit?(mode, i, s) -> giây – thời hạn của Thử thách giờ } */
// [w21] Thử thách giờ (đồng hồ đếm ngược theo màn, không gợi ý, hết giờ là thua – huy hiệu ⏱ cho màn đạt) + Đố hôm nay (một màn khó theo ngày, chuỗi ngày, kỷ lục giờ)
export function puzzle(cfg) {
  const W = cfg.W, H = cfg.H, C = wideCanvas(W, H, { top: TOP, bot: BOT, info: () => info() }), P = particles();
  const MODES = cfg.modes || null;
  let mode = MODES ? Hub.get('mode', MODES[0][0]) : 'normal'; if (MODES && !MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  const clone = cfg.clone || ((s) => structuredClone(s));
  let prog = Hub.get('prog', {}); // { mode: { done: [i...], cur, st: {i: sao}, tm: {i: giây} } }
  let s, hist, lv, moves, won, wonT, ui, started = false, t = 0, hints = 0, clock = 0, grid = false, gridT = 0, newBest = false, earned = 0;
  let tc = !!Hub.get('tc', 0), limit = 0, lt = 0, failed = false, daily = null; // [w21] thử thách giờ / đố hôm nay
  const pm = () => { const p = (prog[mode] = prog[mode] || { done: [], cur: 0 }); p.st = p.st || {}; p.tm = p.tm || {}; p.tc = p.tc || {}; return p; };
  const timed = () => tc || !!daily;
  const mIdx = () => (MODES ? Math.max(0, MODES.findIndex((m) => m[0] === mode)) : 0);
  function limitOf() { if (cfg.limit) return cfg.limit(mode, lv, s); const tl = cfg.tl || [90, 150, 240, 360], b = tl[Math.min(mIdx(), tl.length - 1)], n = cfg.count(mode);
    return Math.max(20, Math.round(b * (0.75 + 0.5 * lv / Math.max(1, n - 1)) * (daily ? 1.15 : 1) / 5) * 5); }
  const left = () => Math.max(0, limit - clock);
  const tcCount = () => Object.values(prog).reduce((a, p) => a + Object.keys(p.tc || {}).length, 0);
  const dstreak = () => { const d = Hub.get('dstk', { k: '', n: 0 }); return d; };
  const unlocked = () => { const d = pm().done; return Math.min(cfg.count(mode) - 1, d.length ? Math.max(...d) + 1 : 0); };
  const total = () => Object.values(prog).reduce((a, p) => a + (p.done || []).length, 0);
  // [w20] thẻ thông tin cho cột bên khi màn hình nằm ngang
  function info() { if (!s) return null; const md = MODES ? MODES.find((m) => m[0] === mode) : null, d = pm().done, par = cfg.par ? cfg.par(s, mode, lv) : 0, ck = typeof clock === 'number' ? clock : null;
    const st = [[T('Nước đi', 'Moves'), moves]]; if (par) st.push([T('Chuẩn', 'Par'), par]); if (ck != null) st.push([T('Thời gian', 'Time'), Math.floor(ck / 60) + ':' + String(Math.floor(ck % 60)).padStart(2, '0')]); else st.push([T('Tổng đã giải', 'Total solved'), total()]);
    return { title: Hub.meta && Hub.meta.name ? T(Hub.meta.name, Hub.meta.name_en || Hub.meta.name) : '', mode: md ? T(md[1], md[2]) : '', lv: cfg.label ? cfg.label(mode, lv) : T('Màn ', 'Level ') + (lv + 1), done: d.length, n: cfg.count(mode), doneLabel: T('Đã giải', 'Solved'), stats: st,
      badge: won ? T('✓ Đã giải xong!', '✓ Solved!') : d.includes(lv) ? T('★ Màn này đã giải', '★ Solved before') : '', badgeC: won ? '#3fb47a' : '#c99a2e', hint: cfg.hint ? cfg.hint(s, mode) : '' }; }
  const starsOf = (i) => pm().st[i] || (pm().done.includes(i) ? 1 : 0);
  const starSum = () => { let k = 0; for (let i = 0; i < cfg.count(mode); i++) k += starsOf(i); return k; };
  const parOf = () => (cfg.par ? cfg.par(s, mode, lv) : 0);
  const rate = () => (hints >= 2 ? 1 : hints === 1 ? 2 : parOf() && moves > parOf() ? 2 : 3);
  // [w27] màn ngang: đo dải dọc mà bàn chơi thật sự chiếm (vẽ thử lên canvas nhỏ trong suốt) → khung chỉ hiện dải đó, bàn chơi to hơn hẳn trên điện thoại ngang
  let MC = null, fcs = null, fT = 0;
  function focus(reset) { if (!s || !ui || !C.setFocus) return; const q = 0.25;
    try { if (!MC) { MC = document.createElement('canvas'); MC.width = Math.ceil(W * q); MC.height = Math.ceil(H * q); }
      const mx = MC.getContext('2d', { willReadFrequently: true }); mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, MC.width, MC.height); mx.setTransform(q, 0, 0, q, 0, 0);
      mx.save(); cfg.draw(mx, s, Object.assign({}, ui, { measure: true }), { W, H, won: false }); mx.restore();
      const d = mx.getImageData(0, 0, MC.width, MC.height).data, w = MC.width, r0 = Math.floor(TOP * q), r1 = Math.ceil((H - BOT) * q); let a = -1, b = -1;
      for (let y = r0; y < r1; y++) { for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (a < 0) a = y; b = y; break; } }
      if (a < 0) return; let y0 = a / q - 14, y1 = (b + 1) / q + 12;
      if (!reset && fcs) { y0 = Math.min(y0, fcs[0]); y1 = Math.max(y1, fcs[1]); } fcs = [y0, y1]; C.setFocus(y0, y1); } catch (e) { /* bỏ qua: giữ cả vùng giữa */ } }
  function load(i, dl) { if (!dl && daily) { const pmv = daily.prev; daily = null; if (pmv !== mode) { mode = pmv; if (segDraw) segDraw(mode); } } lv = clamp(i, 0, cfg.count(mode) - 1); if (!daily) { pm().cur = lv; Hub.set('prog', prog); } s = cfg.level(mode, lv); hist = []; moves = 0; hints = 0; clock = 0; lt = 0; failed = false; won = false; wonT = 0; grid = false; ui = { t: 0, sel: null, mode, lv, flash: 0, hintC: null, hintT: 0, timed: timed() }; P.clear(); limit = timed() ? limitOf() : 0; focus(true); }
  function startDaily() { if (!MODES && !cfg.count) return; const prev = daily ? daily.prev : mode, dm = MODES ? MODES[MODES.length - 1][0] : mode; mode = dm; if (segDraw) segDraw(mode); const n = cfg.count(mode), i = (Hub.daily.seed >>> 0) % n;
    daily = { prev, i }; load(i, true); Hub.sound.play('unlock'); Hub.toast(T('Đố hôm nay ', 'Daily puzzle ') + Hub.daily.label() + T(' – giải trước khi hết giờ!', ' – solve it before time runs out!')); }
  function setTc(v) { tc = !!v; Hub.set('tc', tc ? 1 : 0); Hub.sound.play(tc ? 'unlock' : 'click'); if (!won) load(lv, !!daily); Hub.toast(tc ? T('Thử thách giờ: BẬT – giải trước khi hết giờ, không có gợi ý', 'Time challenge ON – beat the clock, no hints') : T('Thử thách giờ: TẮT', 'Time challenge OFF')); }
  function fail() { if (won || failed) return; failed = true; Hub.sound.play('lose'); Hub.vibrate(60);
    Hub.gameOver({ won: false, delay: 500, title: T('Hết giờ!', 'Time is up!'), againLabel: T('Thử lại', 'Try again'), lines: [T('Thời hạn: ', 'Time limit: ') + mmss(limit), T('Đã đi ', 'Moves made: ') + moves + T(' nước', ''), daily ? T('Đố hôm nay vẫn chờ bạn – thử lại nhé!', 'The daily puzzle is still waiting – try again!') : T('Tắt Thử thách giờ trong bảng chọn màn nếu muốn chơi thong thả', 'Turn off the time challenge in the level list to play relaxed')] }); }
  function go(m) {
    if (won || failed || Hub.paused || m == null || grid) return false;
    const n = cfg.apply(clone(s), m, ui); if (!n) return false;
    if (!started) { started = true; Hub.started(); }
    if (!cfg.noUndo) { hist.push(s); if (hist.length > 400) hist.shift(); }
    s = n; moves++;
    if (cfg.solved(s)) win();
    return true;
  }
  function hint() {
    if (won || failed || !cfg.reveal || grid) return;
    if (timed()) { Hub.toast(T('Thử thách giờ không có gợi ý – tự lực nhé!', 'No hints in the time challenge!')); Hub.sound.play('error'); return; }
    const n = clone(s), r = cfg.reveal(n, ui);
    if (r == null) { Hub.toast(T('Chưa có gợi ý nào thêm – kiểm tra lại các ô đỏ nhé', 'No further hint – check the red cells')); Hub.sound.play('error'); return; }
    hints++; Hub.sound.play('bonus');
    if (typeof r === 'object') { go(r.move); return; }
    if (!started) { started = true; Hub.started(); }
    if (!cfg.noUndo) hist.push(s); s = n; moves++; ui.hintC = r; ui.hintT = 1.6;
    if (cfg.cellRect) { const q = cfg.cellRect(s, r); if (q) P.burst(q[0] + q[2] / 2, q[1] + q[3] / 2, '#f2c14e', 12, 90, 0); }
    if (cfg.solved(s)) win();
  }
  function win() {
    won = true; wonT = 0;
    if (daily) { const best = Hub.daily.done(), tt = Math.round(clock * 10) / 10; if (!best || !(best.t <= tt)) Hub.daily.complete({ t: tt, m: moves }); const ds = dstreak(), yk = new Date(Date.now() - 864e5).toISOString().slice(0, 10), tk = new Date().toISOString().slice(0, 10);
      if (ds.k !== tk) { ds.n = ds.k === yk ? ds.n + 1 : 1; ds.k = tk; ds.best = Math.max(ds.best || 0, ds.n); Hub.set('dstk', ds); } Hub.sound.play('win'); Hub.vibrate(40); for (let k = 0; k < 5; k++) P.burst(rand(W * 0.15, W * 0.85), rand(H * 0.25, H * 0.6), PAL[k + 2], 16, 170, 240);
      earned = 3; newBest = !best || tt < best.t; const ach = (id) => { if ((Hub.meta.achievements || []).some((a) => a.id === id)) Hub.unlock(id); }; ach('daily'); if (ds.n >= 7) ach('daily7');
      Hub.gameOver({ won: true, delay: 900, title: T('Đố hôm nay: xong!', 'Daily puzzle solved!'), lines: [T('Thời gian: ', 'Time: ') + mmss(clock) + T(' / hạn ', ' / limit ') + mmss(limit) + (newBest ? T(' · kỷ lục hôm nay', ' · today\'s best') : ''), T('Chuỗi ngày: ', 'Day streak: ') + ds.n + T(' (kỷ lục ', ' (best ') + (ds.best || ds.n) + ')', T('Quay lại ngày mai để có câu đố mới', 'Come back tomorrow for a new puzzle')],
        next: () => load(pm().cur || 0), nextLabel: T('Về màn đang chơi', 'Back to my levels'), againLabel: T('Giải lại', 'Solve again') }); return; }
    const p = pm(), d = p.done, first = !d.includes(lv); if (first) d.push(lv);
    const beatClock = tc && clock <= limit; if (beatClock) p.tc[lv] = 1;
    earned = rate(); const prevSt = p.st[lv] || 0; if (earned > prevSt) p.st[lv] = earned;
    const prevT = p.tm[lv]; newBest = !hints && (prevT == null || clock < prevT); if (newBest) p.tm[lv] = Math.round(clock * 10) / 10;
    Hub.set('prog', prog);
    Hub.sound.play('bonus'); Hub.vibrate(40); for (let k = 0; k < 5; k++) P.burst(rand(W * 0.15, W * 0.85), rand(H * 0.25, H * 0.6), PAL[k + 2], 16, 170, 240);
    Hub.saveScore(total());
    const ach = (id) => { if ((Hub.meta.achievements || []).some((a) => a.id === id)) Hub.unlock(id); }; // chỉ mở thành tích có khai báo
    ach('first'); if (total() >= 10) ach('ten'); if (d.length >= cfg.count(mode)) ach('all_' + mode);
    if (cfg.par && moves <= parOf()) ach('par');
    if (earned === 3) ach('star3'); if (starSum() >= cfg.count(mode) * 3) ach('stars_' + mode); if (beatClock) { ach('clock'); if (tcCount() >= 10) ach('clock10'); }
    if (cfg.onSolve) cfg.onSolve(mode, lv, moves, s);
    // [w19] Hub.gameOver: thẻ kết thúc của cổng với nút chính "Màn tiếp" (không có ở màn cuối)
    { const n = cfg.count(mode), last = lv + 1 >= n, cur = lv; const ln = [T('Số nước: ', 'Moves: ') + moves].concat([T('Thời gian: ', 'Time: ') + mmss(clock) + (beatClock ? T(' · ⏱ kịp giờ (hạn ', ' · ⏱ beat the clock (limit ') + mmss(limit) + ')' : '')]).concat([T('Sao: ', 'Stars: ') + '★'.repeat(earned) + '☆'.repeat(Math.max(0, 3 - earned))]);
      Hub.gameOver({ won: true, delay: 900, title: last ? T('Đã qua màn cuối!', 'Final level cleared!') : T('Qua màn ', 'Level ') + (lv + 1) + T('!', ' cleared!'), lines: ln,
        next: last ? undefined : () => { if (lv === cur && won) load(cur + 1); } }); }
  }
  function undo() { if (won || failed || !hist.length || grid) return; s = hist.pop(); moves = Math.max(0, moves - 1); ui.sel = null; Hub.sound.play('click'); }
  function restart() { load(lv, !!daily); Hub.sound.play('click'); }
  function nav(d) { if (daily) { load(pm().cur || 0); Hub.sound.play('click'); return; } const n = lv + d; if (n < 0 || n >= cfg.count(mode)) return; if (d > 0 && n > unlocked()) { Hub.toast(T('Hoàn thành màn này để mở màn tiếp', 'Solve this level to unlock the next')); Hub.sound.play('error'); return; } load(n); Hub.sound.play('click'); }
  function openGrid(v) { grid = v; gridT = 0; Hub.sound.play('click'); }
  // vùng nút
  const hasHint = !!cfg.reveal && !cfg.noUndo;
  const BTN = hasHint ? { prev: [6, 6, 48, 46], next: [W - 54, 6, 48, 46], title: [60, 6, W - 120, 46], undo: [W / 2 - 168, H - 57, 108, 50], hint: [W / 2 - 54, H - 57, 108, 50], reset: [W / 2 + 60, H - 57, 108, 50] }
    : { prev: [6, 6, 48, 46], next: [W - 54, 6, 48, 46], title: [60, 6, W - 120, 46], undo: [W / 2 - 128, H - 57, 120, 50], reset: cfg.noUndo ? [W / 2 - 60, H - 57, 120, 50] : [W / 2 + 8, H - 57, 120, 50] };
  const inR = (x, y, r) => r && x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
  // bảng chọn màn
  const GP = [14, 64, W - 28, H - 128];
  const gcols = 5, gcell = () => { const n = cfg.count(mode), rows = Math.ceil(n / gcols), cw = (GP[2] - 24) / gcols, ch = Math.min(cw, (GP[3] - 142) / rows); return { n, rows, cw, ch, x0: GP[0] + 12, y0: GP[1] + 64 }; };
  const GB = { tc: [GP[0] + 12, GP[1] + GP[3] - 58, (GP[2] - 32) / 2, 46], dl: [GP[0] + 20 + (GP[2] - 32) / 2, GP[1] + GP[3] - 58, (GP[2] - 32) / 2, 46] };
  function gridTap(x, y) {
    if (inR(x, y, GB.tc)) { setTc(!tc); return; } if (inR(x, y, GB.dl)) { startDaily(); return; }
    if (!inR(x, y, GP) || inR(x, y, [GP[0] + GP[2] - 50, GP[1] + 8, 42, 42]) || y > GP[1] + GP[3] - 62) return openGrid(false);
    const g = gcell(), c = Math.floor((x - g.x0) / g.cw), r = Math.floor((y - g.y0) / g.ch), i = r * gcols + c;
    if (c < 0 || c >= gcols || r < 0 || i >= g.n) return;
    if (i > unlocked()) { Hub.toast(T('Màn này chưa mở khóa', 'This level is still locked')); Hub.sound.play('error'); return; }
    load(i); Hub.sound.play('click');
  }
  wpointer(C, {
    down(x, y) { if (Hub.paused) return;
      if (grid) return gridTap(x, y);
      if (failed) { if (inR(x, y, BTN.title)) return openGrid(true); return restart(); }
      if (won) { if (wonT > 1.2) { if (inR(x, y, WB.grid)) return openGrid(true); if (inR(x, y, WB.again)) return restart(); if (daily) return load(pm().cur || 0); if (lv + 1 < cfg.count(mode)) load(lv + 1); else openGrid(true); } return; }
      if (inR(x, y, BTN.prev)) return nav(-1); if (inR(x, y, BTN.next)) return nav(1); if (inR(x, y, BTN.title)) return openGrid(true);
      if (!cfg.noUndo && inR(x, y, BTN.undo)) return undo(); if (hasHint && inR(x, y, BTN.hint)) return hint(); if (inR(x, y, BTN.reset)) return restart();
      if (cfg.down) go(cfg.down(x, y, s, ui)); },
    move(x, y, d) { if (grid) return; if (cfg.move && !won && !failed && !Hub.paused) go(cfg.move(x, y, d, s, ui)); else if (!d) ui.hover = [x, y]; },
    up(x, y) { if (cfg.up && !won && !failed && !grid && !Hub.paused) go(cfg.up(x, y, s, ui)); }
  });
  keys((c, e) => { if (Hub.paused) return;
    if (grid) { if (c === 'Escape' || c === 'KeyL' || c === 'Enter') openGrid(false); return; }
    if (c === 'KeyL') return openGrid(true); if (c === 'KeyT') return setTc(!tc);
    if (failed) { if (c === 'Enter' || c === 'Space' || c === 'KeyR') restart(); return; }
    if (won) { if (c === 'Enter' || c === 'Space' || c === 'ArrowRight') { if (daily) load(pm().cur || 0); else if (lv + 1 < cfg.count(mode)) load(lv + 1); } return; }
    if ((c === 'KeyZ' || c === 'Backspace') && !e.ctrlKey) return undo();
    if (c === 'KeyH' && hasHint) return hint();
    if (c === 'BracketLeft' || c === 'PageUp') return nav(-1); if (c === 'BracketRight' || c === 'PageDown') return nav(1);
    if (cfg.key) cfg.key(c, s, ui, go); });
  const segDraw = MODES ? seg(MODES, mode, (m) => { if (daily) daily = null; mode = m; Hub.set('mode', m); load(pm().cur || 0); }) : null;
  Hub.on('restart', restart);
  const WB = { grid: [W / 2 - 130, H / 2 + 58, 120, 40], again: [W / 2 + 10, H / 2 + 58, 120, 40] };
  Hub.loop((dt) => { t += dt; ui.t += dt; gridT += dt; ui.flash = Math.max(0, ui.flash - dt); ui.hintT = Math.max(0, ui.hintT - dt); P.update(dt); if (won) wonT += dt; else if (!failed && !grid && !Hub.paused) { lt += dt; if (moves > 0 || (timed() && lt > 4)) clock += dt; if (timed() && clock >= limit) fail(); } if (cfg.tick) cfg.tick(dt, s, ui); fT += dt; if (fT > 1.2) { fT = 0; focus(false); } if (C.overlay) C.overlay(grid || failed || (won && wonT > 0.05)); },
    C.wrap(() => { const ctx = C.ctx;
      pzBg(ctx, W, H);
      // thanh trên
      const n = cfg.count(mode), canNext = lv + 1 < n && lv + 1 <= unlocked();
      arrow(ctx, BTN.prev, -1, lv > 0); arrow(ctx, BTN.next, 1, canNext);
      panel(ctx, BTN.title[0], BTN.title[1] + 2, BTN.title[2], BTN.title[3] - 4, 14, 'rgba(236,230,251,.55)');
      text(ctx, (daily ? T('📅 Đố hôm nay', '📅 Daily puzzle') : (cfg.label ? cfg.label(mode, lv) : T('Màn ', 'Level ') + (lv + 1) + ' / ' + n)) + '  ▾', W / 2, 27, 16, '#352d5c', 'center', 900);
      const st = starsOf(lv), par = parOf();
      if (timed()) { const L = left(), warn = L < 15 && !won, k = warn ? 1 + Math.sin(t * 10) * 0.06 : 1, fr = limit ? L / limit : 0; // [w21] đồng hồ đếm ngược
        ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.roundRect(W / 2 - 84, 34, 168, 4, 2); ctx.fill(); ctx.fillStyle = fr > 0.5 ? '#3fb47a' : fr > 0.25 ? '#f2a93c' : '#e8536f'; ctx.beginPath(); ctx.roundRect(W / 2 - 84, 34, 168 * fr, 4, 2); ctx.fill();
        ctx.save(); ctx.translate(W / 2, 48); ctx.scale(k, k); text(ctx, '⏱ ' + mmss(Math.ceil(L)) + ' · ' + moves + T(' nước', ' moves') + (pm().tc[lv] && !daily ? ' · ✓' : ''), 0, 0, 11.5, warn ? '#e8536f' : '#352d5c', 'center', 900); ctx.restore(); }
      else { for (let k = 0; k < 3; k++) star(ctx, W / 2 - 92 + k * 13, 42, 5.5, k < st ? '#f2b53c' : '#ddd6ea');
        text(ctx, moves + T(' nước', ' moves') + (par ? T(' · chuẩn ', ' · par ') + par : '') + ' · ' + mmss(clock) + (pm().tm[lv] != null ? T(' · KL ', ' · best ') + mmss(pm().tm[lv]) : ''), W / 2 + 14, 46, 11, '#8a83a8', 'center', 700); }
      ctx.save(); cfg.draw(ctx, s, ui, { W, H, won }); ctx.restore();
      if (ui.hintT > 0 && ui.hintC != null && cfg.cellRect) { const q = cfg.cellRect(s, ui.hintC); if (q) { const a = Math.min(1, ui.hintT); ctx.globalAlpha = a; ctx.strokeStyle = '#f2b53c'; ctx.lineWidth = 3 + Math.sin(ui.t * 12) * 1.2; ctx.beginPath(); ctx.roundRect(q[0] - 2, q[1] - 2, q[2] + 4, q[3] + 4, 8); ctx.stroke(); ctx.globalAlpha = 1; } }
      // thanh dưới
      if (!cfg.noUndo) btn(ctx, BTN.undo, T('↶ Đi lại', '↶ Undo'), hist.length > 0 && !won, '#ece6fb', '#6c58bf');
      if (hasHint) { const on = !won && !timed(); btn(ctx, BTN.hint, '', on, '#fff3d1', '#a8740c'); ctx.globalAlpha = on ? 1 : 0.45; bulb(ctx, BTN.hint[0] + 22, BTN.hint[1] + 19, 20, '#e7a11a'); text(ctx, T('Gợi ý', 'Hint'), BTN.hint[0] + 64, BTN.hint[1] + 25, 14, '#a8740c', 'center', 800); ctx.globalAlpha = 1; }
      btn(ctx, BTN.reset, T('⟲ Chơi lại', '⟲ Reset'), moves > 0 && !won, '#ece6fb', '#6c58bf');
      if (cfg.hint && !won) { const h = cfg.hint(s, mode); if (h) text(ctx, h + (hints ? T(' · đã dùng ', ' · hints used ') + hints + T(' gợi ý', '') : ''), W / 2, H - BOT - 6, 11, '#8a83a8', 'center', 700); }
      P.draw(ctx);
      if (failed) { ctx.fillStyle = 'rgba(40,32,72,.42)'; ctx.fillRect(0, TOP, W, H - TOP); text(ctx, T('Hết giờ!', 'Time is up!'), W / 2, H / 2 - 6, 30, '#fff', 'center', 900); text(ctx, T('Chạm để thử lại', 'Tap to try again'), W / 2, H / 2 + 22, 14, '#fff', 'center', 800); }
      if (won) drawWin(ctx, n);
      if (grid) drawGrid(ctx);
    }), 60).start();
  function drawWin(ctx, n) {
    const a = Math.min(1, wonT * 3), e = 1 - Math.pow(1 - a, 3); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(40,32,72,.38)'; ctx.fillRect(0, 0, W, H);
    const py = H / 2 - 110 + (1 - e) * 30; ctx.shadowColor = 'rgba(40,32,72,.3)'; ctx.shadowBlur = 24; panel(ctx, W / 2 - 150, py, 300, 224, 24, '#fff'); ctx.shadowBlur = 0;
    const hd = ctx.createLinearGradient(0, py, 0, py + 56); hd.addColorStop(0, '#8b76e0'); hd.addColorStop(1, '#6c58bf'); ctx.fillStyle = hd; ctx.beginPath(); ctx.roundRect(W / 2 - 150, py, 300, 56, [24, 24, 0, 0]); ctx.fill();
    text(ctx, T('Hoàn thành!', 'Solved!'), W / 2, py + 37, 23, '#fff', 'center', 900);
    for (let k = 0; k < 3; k++) { const d = clamp((wonT - 0.25 - k * 0.22) * 4, 0, 1), sc = d < 1 ? 0.4 + d * 0.9 - Math.max(0, d - 0.7) : 1, on = k < earned; star(ctx, W / 2 + (k - 1) * 52, py + 92 - (k === 1 ? 8 : 0), 21 * (on ? sc : 1), on && d > 0 ? '#f6b93b' : '#e6e0f0', on && d > 0 ? '#d4901c' : null); }
    text(ctx, moves + T(' nước', ' moves') + ' · ' + mmss(clock) + (newBest ? T(' · kỷ lục mới!', ' · new best!') : ''), W / 2, py + 138, 14, newBest ? '#2f9a63' : '#655e85', 'center', 800);
    text(ctx, daily ? T('Đố hôm nay hoàn thành!', 'Daily puzzle complete!') : earned < 3 ? (hints ? T('Giải không dùng gợi ý để được 3 sao', 'Solve without hints for 3 stars') : T('Về đích trong số nước chuẩn để được 3 sao', 'Finish within par for 3 stars')) : T('Hoàn hảo!', 'Perfect!'), W / 2, py + 158, 11.5, '#8a83a8', 'center', 700);
    btn(ctx, WB.grid, T('Chọn màn', 'Levels'), true, '#ece6fb', '#6c58bf'); btn(ctx, WB.again, T('Chơi lại', 'Replay'), true, '#ece6fb', '#6c58bf');
    if (wonT > 0.5) text(ctx, daily ? T('Chạm chỗ khác để về màn đang chơi ▶', 'Tap anywhere else to go back ▶') : lv + 1 < n ? T('Chạm chỗ khác để sang màn tiếp ▶', 'Tap anywhere else for the next level ▶') : T('Bạn đã qua màn cuối!', 'Final level cleared!'), W / 2, py + 252, 13, '#fff', 'center', 800);
    ctx.globalAlpha = 1;
  }
  function drawGrid(ctx) {
    const a = Math.min(1, gridT * 5); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(40,32,72,.5)'; ctx.fillRect(0, 0, W, H);
    ctx.shadowColor = 'rgba(40,32,72,.3)'; ctx.shadowBlur = 20; panel(ctx, GP[0], GP[1], GP[2], GP[3], 22, '#fcf9ff'); ctx.shadowBlur = 0;
    const md = MODES ? MODES.find((m) => m[0] === mode) : null;
    text(ctx, T('Chọn màn', 'Choose a level') + (md ? ' · ' + T(md[1], md[2]) : ''), GP[0] + 18, GP[1] + 32, 17, '#352d5c', 'left', 900);
    const g = gcell(), ss = starSum(); star(ctx, GP[0] + 26, GP[1] + 50, 7, '#f2b53c'); text(ctx, ss + ' / ' + g.n * 3 + T(' sao · ', ' stars · ') + pm().done.length + '/' + g.n + T(' màn', ' solved'), GP[0] + 38, GP[1] + 54, 11.5, '#8a83a8', 'left', 800);
    panel(ctx, GP[0] + GP[2] - 46, GP[1] + 12, 34, 34, 17, '#ece6fb'); ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; const cx = GP[0] + GP[2] - 29, cy = GP[1] + 29; ctx.beginPath(); ctx.moveTo(cx - 6, cy - 6); ctx.lineTo(cx + 6, cy + 6); ctx.moveTo(cx + 6, cy - 6); ctx.lineTo(cx - 6, cy + 6); ctx.stroke(); ctx.lineCap = 'butt';
    const un = unlocked();
    for (let i = 0; i < g.n; i++) { const x = g.x0 + (i % gcols) * g.cw, y = g.y0 + Math.floor(i / gcols) * g.ch, w = g.cw - 6, h = g.ch - 6, locked = i > un, st = starsOf(i), cur = i === lv;
      panel(ctx, x, y, w, h, 12, locked ? '#ece9f2' : st ? '#efeafd' : '#fff');
      if (cur) { ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke(); } else if (!locked && !st) { ctx.strokeStyle = '#d9d0f2'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke(); }
      if (locked) lock(ctx, x + w / 2, y + h * 0.42, Math.min(w, h) * 0.38, '#bdb5d0');
      else { text(ctx, String(i + 1), x + w / 2, y + h * 0.5, Math.min(18, h * 0.36), '#352d5c', 'center', 900); for (let k = 0; k < 3; k++) star(ctx, x + w / 2 + (k - 1) * w * 0.22, y + h * 0.78, Math.min(5.5, w * 0.08), k < st ? '#f2b53c' : '#ddd6ea');
        if (pm().tc[i]) { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x + w - 9, y + 9, 7, 0, 7); ctx.fill(); text(ctx, '⏱', x + w - 9, y + 12.5, 8.5, '#fff', 'center', 900); } } }
    { const [bx, by, bw, bh] = GB.tc; panel(ctx, bx, by, bw, bh, 14, tc ? '#e8536f' : '#ece6fb'); text(ctx, T('⏱ Thử thách giờ', '⏱ Time challenge'), bx + bw / 2, by + 19, 12.5, tc ? '#fff' : '#6c58bf', 'center', 900); text(ctx, tc ? T('ĐANG BẬT · ', 'ON · ') + tcCount() + ' ⏱' : T('Đang tắt · chạm để bật', 'Off · tap to turn on'), bx + bw / 2, by + 36, 10.5, tc ? '#fff' : '#8a83a8', 'center', 800); }
    { const [bx, by, bw, bh] = GB.dl, dd = Hub.daily.done(), ds = dstreak(); panel(ctx, bx, by, bw, bh, 14, dd ? '#d7f2dd' : '#fff3d1'); text(ctx, T('📅 Đố hôm nay', '📅 Daily puzzle'), bx + bw / 2, by + 19, 12.5, dd ? '#2f9a63' : '#a8740c', 'center', 900); text(ctx, dd ? '✓ ' + mmss(dd.t || 0) + (ds.n ? T(' · chuỗi ', ' · streak ') + ds.n : '') : T('Màn khó mới mỗi ngày', 'A new hard one daily'), bx + bw / 2, by + 36, 10.5, dd ? '#2f9a63' : '#a8740c', 'center', 800); }
    ctx.globalAlpha = 1;
  }
  load(pm().cur || 0);
  if (!Hub.get('w21tip', 0)) { Hub.set('w21tip', 1); setTimeout(() => Hub.toast(T('Mới: ⏱ Thử thách giờ & 📅 Đố hôm nay – chạm tên màn ở trên để mở', 'New: ⏱ Time challenge & 📅 Daily puzzle – tap the level name above')), 1500); }
  // [w25] Đua online (Hub.race): mọi người cùng chế độ, cùng màn; xếp hạng theo thời gian giải xong
  const rcM = (m) => (MODES && MODES.some((x) => x[0] === m) ? m : mode);
  if (Hub.race) Hub.race.adapt({ modes: MODES, mode: () => mode, setMode: (m) => { const b = document.querySelector('#seg [data-m="' + m + '"]'); if (b) b.click(); },
    levels: { count: (m) => cfg.count(rcM(m)), cur: () => lv, label: (i, m) => (cfg.label ? cfg.label(rcM(m), i) : T('Màn ', 'Level ') + (i + 1)) },
    load: (c) => { grid = false; load(lv); if (MODES && c.mode != null && c.mode !== mode) { const b = document.querySelector('#seg [data-m="' + c.mode + '"]'); if (b) b.click(); } load(c.lv || 0); },
    score: () => moves, fmt: (v) => v + T(' nước', ' moves'), rankBy: 'time', dur: 300 });
  window.__t = { get failed() { return failed; }, get tc() { return tc; }, get limit() { return limit; }, get clock() { return clock; }, set clock(v) { clock = v; }, get daily() { return daily; }, setTc, startDaily, limitOf, get s() { return s; }, get won() { return won; }, get lv() { return lv; }, get mode() { return mode; }, get moves() { return moves; }, get grid() { return grid; }, get hints() { return hints; }, apply: go, load, undo, restart, hint, openGrid, count: () => cfg.count(mode), setMode(m) { mode = m; load(0); }, solved: () => cfg.solved(s), prog: () => prog };
  return { go, get s() { return s; } };
}
function arrow(ctx, r, dir, on) { ctx.globalAlpha = on ? 1 : 0.3; panel(ctx, r[0], r[1] + 2, r[2], r[3], 12, 'rgba(90,70,160,.14)'); panel(ctx, r[0], r[1], r[2], r[3], 12, '#efe9fd'); panel(ctx, r[0] + 3, r[1] + 2, r[2] - 6, r[3] * 0.42, 9, 'rgba(255,255,255,.6)'); const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2; ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.moveTo(cx + dir * 7, cy); ctx.lineTo(cx - dir * 5, cy - 8); ctx.lineTo(cx - dir * 5, cy + 8); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
function btn(ctx, r, label, on, bg, fg) { ctx.globalAlpha = on ? 1 : 0.45; if (on) panel(ctx, r[0], r[1] + 3, r[2], r[3], r[3] / 2, 'rgba(90,70,160,.18)'); panel(ctx, r[0], r[1], r[2], r[3], r[3] / 2, bg); panel(ctx, r[0] + 4, r[1] + 2, r[2] - 8, r[3] * 0.45, r[3] * 0.3, 'rgba(255,255,255,.35)'); if (label) text(ctx, label, r[0] + r[2] / 2, r[1] + r[3] / 2 + 5, 14, fg, 'center', 800); ctx.globalAlpha = 1; }

// [w20] Nền giải đố có chiều sâu (vẽ sẵn một lần theo độ phân giải): sắc màu riêng cho từng game, đốm sáng mờ, chấm lưới giấy, dải kính cho thanh trên/dưới
const PZH = [258, 152, 22, 204, 338, 44, 176, 284, 120, 8];
let PZB = null;
function pzBg(ctx, W, H) {
  const sc = Math.min(3, ctx.getTransform().a || 1);
  if (!PZB || PZB.sc !== sc || PZB.W !== W || PZB.H !== H) {
    let hs = 0; for (const ch of String(Hub.slug || '')) hs = (hs * 31 + ch.charCodeAt(0)) >>> 0; const h = PZH[hs % PZH.length], h2 = (h + 40) % 360;
    const c = document.createElement('canvas'); c.width = Math.ceil(W * sc); c.height = Math.ceil(H * sc); const x = c.getContext('2d'); x.scale(sc, sc);
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'hsl(' + h + ',70%,97.5%)'); g.addColorStop(0.55, 'hsl(' + h + ',55%,95%)'); g.addColorStop(1, 'hsl(' + h2 + ',50%,91%)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (const [bx, by, r, hh, a] of [[W * 0.1, H * 0.22, 170, h, 0.22], [W * 0.95, H * 0.55, 200, h2, 0.2], [W * 0.3, H * 0.92, 160, (h + 300) % 360, 0.16]]) { const rg = x.createRadialGradient(bx, by, 0, bx, by, r); rg.addColorStop(0, 'hsla(' + hh + ',80%,78%,' + a + ')'); rg.addColorStop(1, 'hsla(' + hh + ',80%,78%,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H); }
    x.fillStyle = 'hsla(' + h + ',40%,45%,.07)'; for (let y = 10; y < H; y += 16) for (let xx = 8 + ((y / 16) % 2) * 8; xx < W; xx += 16) { x.beginPath(); x.arc(xx, y, 1, 0, 7); x.fill(); }
    const tg = x.createLinearGradient(0, 0, 0, TOP); tg.addColorStop(0, 'rgba(255,255,255,.85)'); tg.addColorStop(1, 'rgba(255,255,255,.55)'); x.fillStyle = tg; x.fillRect(0, 0, W, TOP); x.fillStyle = 'hsla(' + h + ',40%,40%,.10)'; x.fillRect(0, TOP, W, 1.5); const ts = x.createLinearGradient(0, TOP, 0, TOP + 10); ts.addColorStop(0, 'hsla(' + h + ',40%,30%,.08)'); ts.addColorStop(1, 'hsla(' + h + ',40%,30%,0)'); x.fillStyle = ts; x.fillRect(0, TOP, W, 10);
    const bg = x.createLinearGradient(0, H - BOT, 0, H); bg.addColorStop(0, 'rgba(255,255,255,.45)'); bg.addColorStop(1, 'rgba(255,255,255,.8)'); x.fillStyle = bg; x.fillRect(0, H - BOT, W, BOT); x.fillStyle = 'hsla(' + h + ',40%,40%,.10)'; x.fillRect(0, H - BOT, W, 1.5);
    PZB = { c, sc, W, H }; }
  ctx.drawImage(PZB.c, 0, 0, W, H);
}
