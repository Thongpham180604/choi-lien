// Khung game giải đố nhiều màn: chọn màn, đi lại, làm lại, lưu tiến độ, hiệu ứng qua màn, móc kiểm thử window.__t.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, seg, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL, icon, ease, accent } from './kit.js';
import { wideCanvas, wpointer } from './wide.js';
export { Hub, T, $, text, panel, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL };
// Bộ sinh số ngẫu nhiên có hạt giống (màn chơi luôn giống nhau trên mọi máy)
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const TOP = 58, BOT = 64;
/* cfg: { W, H, modes?: [[id, vi, en]], count(mode) -> số màn, level(mode, i) -> trạng thái (xác định),
          draw(ctx, s, ui, api) – vẽ trong vùng y ∈ [TOP, H - BOT], down?(x, y, s, ui) -> nước | null, move?(x, y, isDown, s, ui) -> nước | null, up?(x, y, s, ui) -> nước | null,
          key?(code, s, ui, go), apply(s, m) -> trạng thái mới | null (không hợp lệ), solved(s), par?(s) -> số nước chuẩn, onSolve?(mode, i, moves, s),
          tick?(dt, s, ui), label?(mode, i), noUndo?, clone?(s), hint?(s, mode) -> chuỗi gợi ý dưới đáy } */
export function puzzle(cfg) {
  const W = cfg.W, H = cfg.H, C = wideCanvas(W, H, { top: TOP, bot: BOT, info: () => info() }), P = particles();
  const MODES = cfg.modes || null;
  let mode = MODES ? Hub.get('mode', MODES[0][0]) : 'normal'; if (MODES && !MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  const clone = cfg.clone || ((s) => structuredClone(s));
  let prog = Hub.get('prog', {}); // { mode: { done: [i...], cur } }
  let s, hist, lv, moves, won, wonT, ui, started = false, t = 0, grid = false, gridT = 0, newStars = 0;
  // Sao mỗi màn: giải được = 1 sao; có số nước chuẩn thì ≤ chuẩn = 3 sao, ≤ chuẩn×1,5 = 2 sao. Lưu số nước tốt nhất từng màn.
  const starsOf = (i) => { const p = pm(); if (!p.done.includes(i)) return 0; const b = (p.best || {})[i]; if (!cfg.par || b == null) return cfg.par ? 1 : 3; const par = p.par && p.par[i] || 0; return !par ? 1 : b <= par ? 3 : b <= Math.ceil(par * 1.5) ? 2 : 1; };
  const starTotal = () => { let n = 0; for (let i = 0; i < cfg.count(mode); i++) n += starsOf(i); return n; };
  const pm = () => (prog[mode] = prog[mode] || { done: [], cur: 0 });
  const unlocked = () => { const d = pm().done; return Math.min(cfg.count(mode) - 1, d.length ? Math.max(...d) + 1 : 0); };
  const total = () => Object.values(prog).reduce((a, p) => a + (p.done || []).length, 0);
  // [w20] thẻ thông tin cho cột bên khi màn hình nằm ngang
  function info() { if (!s) return null; const md = MODES ? MODES.find((m) => m[0] === mode) : null, d = pm().done, par = cfg.par ? cfg.par(s, mode, lv) : 0, ck = typeof clock === 'number' ? clock : null;
    const st = [[T('Nước đi', 'Moves'), moves]]; if (par) st.push([T('Chuẩn', 'Par'), par]); if (ck != null) st.push([T('Thời gian', 'Time'), Math.floor(ck / 60) + ':' + String(Math.floor(ck % 60)).padStart(2, '0')]); else st.push([T('Tổng đã giải', 'Total solved'), total()]);
    return { title: Hub.meta && Hub.meta.name ? T(Hub.meta.name, Hub.meta.name_en || Hub.meta.name) : '', mode: md ? T(md[1], md[2]) : '', lv: cfg.label ? cfg.label(mode, lv) : T('Màn ', 'Level ') + (lv + 1), done: d.length, n: cfg.count(mode), doneLabel: T('Đã giải', 'Solved'), stats: st,
      badge: won ? T('✓ Đã giải xong!', '✓ Solved!') : d.includes(lv) ? T('★ Màn này đã giải', '★ Solved before') : '', badgeC: won ? '#3fb47a' : '#c99a2e', hint: cfg.hint ? cfg.hint(s, mode) : '' }; }
  function load(i) { lv = clamp(i, 0, cfg.count(mode) - 1); pm().cur = lv; Hub.set('prog', prog); s = cfg.level(mode, lv); hist = []; moves = 0; won = false; wonT = 0; ui = { t: 0, sel: null, mode, lv, flash: 0 }; P.clear(); }
  function go(m) {
    if (won || Hub.paused || m == null) return false;
    const n = cfg.apply(clone(s), m, ui); if (!n) return false;
    if (!started) { started = true; Hub.started(); }
    if (!cfg.noUndo) { hist.push(s); if (hist.length > 400) hist.shift(); }
    s = n; moves++;
    if (cfg.solved(s)) win();
    return true;
  }
  function win() {
    won = true; wonT = 0; const d = pm().done, first = !d.includes(lv), before = starsOf(lv); if (first) { d.push(lv); if (cfg.solve) { hints++; Hub.set('hints', hints); } } const p = pm(); p.best = p.best || {}; p.par = p.par || {}; if (p.best[lv] == null || moves < p.best[lv]) p.best[lv] = moves; if (cfg.par) p.par[lv] = cfg.par(s, mode, lv); newStars = starsOf(lv) - before; Hub.set('prog', prog);
    Hub.sound.play('bonus'); Hub.vibrate(40); for (let k = 0; k < 4; k++) P.burst(rand(W * 0.2, W * 0.8), rand(H * 0.3, H * 0.6), PAL[k + 2], 14, 160, 240);
    Hub.saveScore(total());
    const ach = (id) => { if ((Hub.meta.achievements || []).some((a) => a.id === id)) Hub.unlock(id); }; // chỉ mở thành tích có khai báo
    ach('first'); if (total() >= 10) ach('ten'); if (d.length >= cfg.count(mode)) ach('all_' + mode);
    if (cfg.par && moves <= cfg.par(s, mode, lv)) ach('par');
    if (cfg.onSolve) cfg.onSolve(mode, lv, moves, s);
    // [w19] Hub.gameOver: thẻ kết thúc của cổng với nút chính "Màn tiếp" (không có ở màn cuối)
    { const n = cfg.count(mode), last = lv + 1 >= n, cur = lv; const ln = [T('Số nước: ', 'Moves: ') + moves].concat([T('Sao: ', 'Stars: ') + '★'.repeat(starsOf(lv)) + '☆'.repeat(Math.max(0, 3 - starsOf(lv)))]);
      Hub.gameOver({ won: true, delay: 900, title: last ? T('Đã qua màn cuối!', 'Final level cleared!') : T('Qua màn ', 'Level ') + (lv + 1) + T('!', ' cleared!'), lines: ln,
        next: last ? undefined : () => { if (lv === cur && won) load(cur + 1); } }); }
  }
  // Gợi ý: cfg.solve(s) trả nước đi đúng tiếp theo; đang đi sai hướng thì tự lùi lại tới khi có lời giải. Lượt gợi ý: 3 lúc đầu, +1 mỗi màn mới giải được.
  let hints = Hub.get('hints', 3);
  function hint() { if (won || !cfg.solve) return; if (hints <= 0) { Hub.toast(T('Hết lượt gợi ý – giải thêm màn mới để nhận thêm', 'No hints left – solve a new level to earn more')); Hub.sound.play('error'); return; }
    let m = cfg.solve(s, mode), back = 0; while (m == null && hist.length && back < 60) { s = hist.pop(); moves = Math.max(0, moves - 1); back++; m = cfg.solve(s, mode); }
    if (m == null) { Hub.toast(T('Chưa tìm được gợi ý', 'No hint available')); return; }
    hints--; Hub.set('hints', hints); ui.hinted = true; ui.sel = null; if (back) Hub.toast(T('Đã lùi ', 'Undid ') + back + T(' nước sai', ' wrong moves')); go(m); Hub.sound.tone(990, 0.08, 'sine', 0.08); }
  function undo() { if (won || !hist.length) return; s = hist.pop(); moves = Math.max(0, moves - 1); ui.sel = null; Hub.sound.play('click'); }
  function restart() { load(lv); Hub.sound.play('click'); }
  function nav(d) { const n = lv + d; if (n < 0 || n >= cfg.count(mode)) return; if (d > 0 && n > unlocked()) { Hub.toast(T('Hoàn thành màn này để mở màn tiếp', 'Solve this level to unlock the next')); Hub.sound.play('error'); return; } load(n); Hub.sound.play('click'); }
  // vùng nút
  const TITLE = [60, 6, W - 120, 48], GC = 5, GW = Math.min(60, (W - 40) / GC), GX = (W - GW * GC) / 2, GY = 96;
  function openGrid(v) { grid = v; gridT = 0; Hub.sound.play('click'); }
  function gridTap(x, y) { if (y > H - 58) return openGrid(false); const c = Math.floor((x - GX) / GW), r = Math.floor((y - GY) / GW), i = r * GC + c; if (c < 0 || c >= GC || r < 0 || i >= cfg.count(mode)) return; if (i > unlocked()) { Hub.sound.play('error'); return; } grid = false; load(i); Hub.sound.play('click'); }
  const BTN = cfg.solve ? { prev: [6, 6, 48, 46], next: [W - 54, 6, 48, 46], undo: [W / 2 - 168, H - 57, 106, 50], hint: [W / 2 - 53, H - 57, 106, 50], reset: [W / 2 + 62, H - 57, 106, 50] } : { prev: [8, 8, 44, 42], next: [W - 52, 8, 44, 42], undo: [W / 2 - 128, H - 57, 120, 50], reset: [W / 2 + 8, H - 57, 120, 50] };
  const inR = (x, y, r) => x >= r[0] - 4 && y >= r[1] - 4 && x <= r[0] + r[2] + 4 && y <= r[1] + r[3] + 4; // vùng chạm rộng hơn nút vẽ một chút
  const rip = { x: 0, y: 0, t: 9 }; // gợn tròn tại chỗ chạm – phản hồi tức thì cho mọi cú chạm
  wpointer(C, {
    down(x, y) { if (Hub.paused) return; rip.x = x; rip.y = y; rip.t = 0; if (grid) return gridTap(x, y);
      if (!won && inR(x, y, TITLE)) return openGrid(true);
      if (won) { if (wonT > 1.2) { if (lv + 1 < cfg.count(mode)) load(lv + 1); else restart(); } return; }
      if (inR(x, y, BTN.prev)) return nav(-1); if (inR(x, y, BTN.next)) return nav(1);
      if (!cfg.noUndo && inR(x, y, BTN.undo)) return undo(); if (BTN.hint && inR(x, y, BTN.hint)) return hint(); if (inR(x, y, cfg.noUndo ? [W / 2 - 60, H - 57, 120, 50] : BTN.reset)) return restart();
      if (cfg.down) go(cfg.down(x, y, s, ui)); },
    move(x, y, d) { if (cfg.move && !won && !Hub.paused) go(cfg.move(x, y, d, s, ui)); else if (!d) ui.hover = [x, y]; },
    up(x, y) { if (cfg.up && !won && !Hub.paused) go(cfg.up(x, y, s, ui)); }
  });
  keys((c, e) => { if (Hub.paused) return; if (grid) { if (c === 'Escape' || c === 'KeyL' || c === 'Enter') grid = false; return; } if (c === 'KeyL' && !won) return openGrid(true);
    if (won) { if (c === 'Enter' || c === 'Space' || c === 'ArrowRight') { if (lv + 1 < cfg.count(mode)) load(lv + 1); } return; }
    if ((c === 'KeyZ' || c === 'Backspace') && !e.ctrlKey) return undo(); if (c === 'KeyH') return hint();
    if (c === 'BracketLeft' || c === 'PageUp') return nav(-1); if (c === 'BracketRight' || c === 'PageDown') return nav(1);
    if (cfg.key) cfg.key(c, s, ui, go); });
  if (MODES) seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); load(pm().cur || 0); });
  Hub.on('restart', restart);
  Hub.loop((dt) => { t += dt; gridT += dt; ui.t += dt; ui.flash = Math.max(0, ui.flash - dt); P.update(dt); if (won) wonT += dt; if (cfg.tick) cfg.tick(dt, s, ui); },
    C.wrap(() => { const ctx = C.ctx;
      pzBg(ctx, W, H);
      // thanh trên
      const n = cfg.count(mode), canNext = lv + 1 < n && lv + 1 <= unlocked();
      arrow(ctx, BTN.prev, '◀', lv > 0); arrow(ctx, BTN.next, '▶', canNext);
      const lab = cfg.label ? cfg.label(mode, lv) : T('Màn ', 'Level ') + (lv + 1) + ' / ' + n; text(ctx, lab, W / 2, 30, 17, '#352d5c', 'center', 900); ctx.font = '900 17px ' + FONT; const lw = Math.min(W - 140, ctx.measureText(lab).width); ctx.fillStyle = '#8a83a8'; ctx.beginPath(); const gx = W / 2 + lw / 2 + 12; ctx.moveTo(gx - 4, 22); ctx.lineTo(gx + 4, 22); ctx.lineTo(gx, 27); ctx.fill(); // mũi tên: chạm tiêu đề để mở bảng chọn màn
      const done = pm().done.includes(lv);
      const st = starsOf(lv), sub = (done ? '✓ ' : '') + T('Số nước: ', 'Moves: ') + moves + (cfg.par ? T(' · chuẩn ', ' · par ') + cfg.par(s, mode, lv) : ''); text(ctx, sub, W / 2 - (cfg.par && st ? 18 : 0), 48, 11.5, done ? '#3fb47a' : '#8a83a8', 'center', 700); if (cfg.par && st) { ctx.font = '700 11.5px ' + FONT; const sx = W / 2 - 18 + ctx.measureText(sub).width / 2 + 10; for (let k = 0; k < 3; k++) icon(ctx, 'star', sx + k * 12, 44, 5, k < st ? {} : { c: '#e3dcef', line: 'rgba(0,0,0,0)' }); }
      ctx.save(); cfg.draw(ctx, s, ui, { W, H, won }); ctx.restore();
      // thanh dưới
      if (!cfg.noUndo) btn(ctx, BTN.undo, T('↶ Đi lại', '↶ Undo'), hist.length > 0 && !won, '#ece6fb', '#6c58bf');
      btn(ctx, cfg.noUndo ? [W / 2 - 60, H - 57, 120, 50] : BTN.reset, T('⟲ Chơi lại', '⟲ Reset'), moves > 0 && !won, '#ece6fb', '#6c58bf');
      if (BTN.hint) { btn(ctx, BTN.hint, T('Gợi ý ', 'Hint ') + hints, hints > 0 && !won, '#fff2c9', '#a8781e'); }
      if (cfg.hint && !won) { const h = cfg.hint(s, mode); if (h) text(ctx, h, W / 2, H - BOT - 6, 11, '#8a83a8', 'center', 700); }
      P.draw(ctx); if (rip.t < 0.35) { rip.t += 1 / 60; const k = rip.t / 0.35; ctx.strokeStyle = 'rgba(108,88,191,' + (0.45 * (1 - k)).toFixed(3) + ')'; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.arc(rip.x, rip.y, 8 + k * 22, 0, 6.2832); ctx.stroke(); }
      if (won) { const a = Math.min(1, wonT * 3), st = starsOf(lv); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(40,32,78,.4)'; ctx.fillRect(0, 0, W, H);
        const ph = cfg.par ? 168 : 132, py = H / 2 - ph / 2; ctx.save(); ctx.shadowColor = 'rgba(30,20,70,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; panel(ctx, W / 2 - 145, py, 290, ph, 22, '#fff'); ctx.restore();
        accent(ctx, W / 2 - 145, py, 290, ph, 22, '#3fb47a', 8);
        let y = py + 40; text(ctx, T('Hoàn thành!', 'Solved!'), W / 2, y, 23, '#352d5c', 'center', 900);
        if (cfg.par) { y += 34; for (let k = 0; k < 3; k++) { const tt = Math.max(0, Math.min(1, (wonT - 0.25 - k * 0.18) * 4)), sc = Hub.reducedMotion ? 1 : ease.back(tt); icon(ctx, 'star', W / 2 + (k - 1) * 40, y - (k === 1 ? 6 : 0), 16, { c: '#e3dcef', line: 'rgba(0,0,0,0)' }); if (k < st && tt > 0) { ctx.save(); ctx.translate(W / 2 + (k - 1) * 40, y - (k === 1 ? 6 : 0)); ctx.scale(sc, sc); icon(ctx, 'star', 0, 0, 16); ctx.restore(); } } y += 12; }
        y += 22; text(ctx, moves + T(' nước', ' moves') + (cfg.par ? T(' · chuẩn ', ' · par ') + cfg.par(s, mode, lv) + (st < 3 ? T(' – về đích sát chuẩn để đủ 3 sao', ' – match par for 3 stars') : '') : ''), W / 2, y, 12.5, '#655e85', 'center', 700);
        y += 30; text(ctx, lv + 1 < n ? T('Chạm để sang màn tiếp ▶', 'Tap for the next level ▶') : T('Bạn đã qua màn cuối! Chạm để chơi lại', 'Final level cleared! Tap to replay'), W / 2, y, 13.5, '#6c58bf', 'center', 800);
        ctx.globalAlpha = 1; }
      if (grid) drawGrid(ctx);
    }), 60).start();
  function drawGrid(ctx) { const n = cfg.count(mode), un = unlocked(), a = Math.min(1, gridT * 5); ctx.globalAlpha = a; ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Chọn màn', 'Choose a level'), W / 2, 40, 20, '#352d5c', 'center', 900);
    const tot = starTotal(), mx = n * 3; ctx.font = '800 13px ' + FONT; const lb = (cfg.par ? tot + ' / ' + mx : pm().done.length + ' / ' + n); const lw = ctx.measureText(lb).width; icon(ctx, cfg.par ? 'star' : 'check', W / 2 - lw / 2 - 10, 62, 7); text(ctx, lb, W / 2 + 4, 67, 13, '#8a83a8', 'center', 800);
    for (let i = 0; i < n; i++) { const c = i % GC, r = (i / GC) | 0, x = GX + c * GW + 4, y = GY + r * GW + 4, w = GW - 8, lock = i > un, st = starsOf(i), cur = i === lv;
      panel(ctx, x, y, w, w, 12, lock ? '#efeaf6' : st ? '#ece6fb' : '#fff'); if (cur) { ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, w - 2, 11); ctx.stroke(); } else if (!lock && !st) { ctx.strokeStyle = '#d9d1ef'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, w - 2, 11); ctx.stroke(); }
      if (lock) icon(ctx, 'lock', x + w / 2, y + w / 2 - 1, w * 0.2, { c: '#c9c3dd' }); else { text(ctx, String(i + 1), x + w / 2, y + w / 2 + (st ? 1 : 6), 16, '#352d5c', 'center', 900); if (st && cfg.par) for (let k = 0; k < 3; k++) icon(ctx, 'star', x + w / 2 + (k - 1) * 11, y + w - 10, 4.5, k < st ? { flat: 1 } : { c: '#d9d1ef', flat: 1 }); else if (st) icon(ctx, 'check', x + w / 2, y + w - 11, 5); } }
    panel(ctx, W / 2 - 70, H - 52, 140, 40, 20, '#6c58bf'); text(ctx, T('Đóng', 'Close'), W / 2, H - 27, 14, '#fff', 'center', 900); ctx.globalAlpha = 1; }
  load(pm().cur || 0);
  window.__t = { hint, get hints() { return hints; }, set hints(v) { hints = v; }, get grid() { return grid; }, openGrid, get stars() { return starTotal(); }, get s() { return s; }, get won() { return won; }, get lv() { return lv; }, get mode() { return mode; }, get moves() { return moves; }, apply: go, load, undo, restart, count: () => cfg.count(mode), setMode(m) { mode = m; load(0); }, solved: () => cfg.solved(s) };
  return { go, get s() { return s; } };
}
let BG = null; // nền chuyển sắc (tạo một lần)
function arrow(ctx, r, ch, on) { ctx.globalAlpha = on ? 1 : 0.3; panel(ctx, r[0], r[1] + 2, r[2], r[3], 12, 'rgba(90,70,160,.14)'); panel(ctx, r[0], r[1], r[2], r[3], 12, '#efe9fd'); panel(ctx, r[0] + 3, r[1] + 2, r[2] - 6, r[3] * 0.42, 9, 'rgba(255,255,255,.6)'); text(ctx, ch, r[0] + r[2] / 2, r[1] + r[3] / 2 + 6, 17, '#6c58bf', 'center', 900); ctx.globalAlpha = 1; }
function btn(ctx, r, label, on, bg, fg) { ctx.globalAlpha = on ? 1 : 0.45; if (on) panel(ctx, r[0], r[1] + 3, r[2], r[3], r[3] / 2, 'rgba(90,70,160,.18)'); panel(ctx, r[0], r[1], r[2], r[3], r[3] / 2, bg); panel(ctx, r[0] + 4, r[1] + 2, r[2] - 8, r[3] * 0.45, r[3] * 0.3, 'rgba(255,255,255,.35)'); text(ctx, label, r[0] + r[2] / 2, r[1] + r[3] / 2 + 5, 14, fg, 'center', 800); ctx.globalAlpha = 1; }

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
