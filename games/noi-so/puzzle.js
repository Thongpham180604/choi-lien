// Khung game giải đố nhiều màn: chọn màn, đi lại, làm lại, lưu tiến độ, hiệu ứng qua màn, móc kiểm thử window.__t.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, seg, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL , layer } from './kit.js';
import { wideCanvas, wpointer } from './wide.js';
export { Hub, T, $, text, panel, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL };
// Nền giấy kẻ chấm nhẹ (vẽ sẵn một lần)
function paperBg(c, W, H) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fdfaf6'); g.addColorStop(1, '#f3eefb'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(123,104,200,.07)'; for (let y = 12; y < H; y += 18) for (let x = 12 + (y / 18 % 2) * 9; x < W; x += 18) { c.beginPath(); c.arc(x, y, 1.1, 0, 7); c.fill(); }
  const v = c.createRadialGradient(W / 2, H * 0.4, 40, W / 2, H * 0.4, H * 0.8); v.addColorStop(0, 'rgba(255,255,255,.5)'); v.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = v; c.fillRect(0, 0, W, H); }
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
  let s, hist, lv, moves, won, wonT, ui, started = false, t = 0;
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
    won = true; wonT = 0; const d = pm().done, first = !d.includes(lv); if (first) d.push(lv); Hub.set('prog', prog);
    Hub.sound.play('bonus'); Hub.vibrate(40); for (let k = 0; k < 4; k++) P.burst(rand(W * 0.2, W * 0.8), rand(H * 0.3, H * 0.6), PAL[k + 2], 14, 160, 240);
    Hub.saveScore(total());
    const ach = (id) => { if ((Hub.meta.achievements || []).some((a) => a.id === id)) Hub.unlock(id); }; // chỉ mở thành tích có khai báo
    ach('first'); if (total() >= 10) ach('ten'); if (d.length >= cfg.count(mode)) ach('all_' + mode);
    if (cfg.par && moves <= cfg.par(s, mode, lv)) ach('par');
    if (cfg.onSolve) cfg.onSolve(mode, lv, moves, s);
    // [w19] Hub.gameOver: thẻ kết thúc của cổng với nút chính "Màn tiếp" (không có ở màn cuối)
    { const n = cfg.count(mode), last = lv + 1 >= n, cur = lv; const ln = [T('Số nước: ', 'Moves: ') + moves].concat(cfg.par && moves <= cfg.par(s, mode, lv) ? [T('Đạt số nước chuẩn ⭐', 'Within par ⭐')] : []);
      Hub.gameOver({ won: true, delay: 900, title: last ? T('Đã qua màn cuối!', 'Final level cleared!') : T('Qua màn ', 'Level ') + (lv + 1) + T('!', ' cleared!'), lines: ln,
        next: last ? undefined : () => { if (lv === cur && won) load(cur + 1); } }); }
  }
  function undo() { if (won || !hist.length) return; s = hist.pop(); moves = Math.max(0, moves - 1); ui.sel = null; Hub.sound.play('click'); }
  function restart() { load(lv); Hub.sound.play('click'); }
  function nav(d) { const n = lv + d; if (n < 0 || n >= cfg.count(mode)) return; if (d > 0 && n > unlocked()) { Hub.toast(T('Hoàn thành màn này để mở màn tiếp', 'Solve this level to unlock the next')); Hub.sound.play('error'); return; } load(n); Hub.sound.play('click'); }
  // vùng nút
  const BTN = { prev: [6, 6, 48, 46], next: [W - 54, 6, 48, 46], undo: [W / 2 - 128, H - 57, 120, 50], reset: [W / 2 + 8, H - 57, 120, 50] };
  const inR = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
  wpointer(C, {
    down(x, y) { if (Hub.paused) return;
      if (won) { if (wonT > 1.2) { if (lv + 1 < cfg.count(mode)) load(lv + 1); else restart(); } return; }
      if (inR(x, y, BTN.prev)) return nav(-1); if (inR(x, y, BTN.next)) return nav(1);
      if (!cfg.noUndo && inR(x, y, BTN.undo)) return undo(); if (inR(x, y, cfg.noUndo ? [W / 2 - 60, H - 57, 120, 50] : BTN.reset)) return restart();
      if (cfg.down) go(cfg.down(x, y, s, ui)); },
    move(x, y, d) { if (cfg.move && !won && !Hub.paused) go(cfg.move(x, y, d, s, ui)); else if (!d) ui.hover = [x, y]; },
    up(x, y) { if (cfg.up && !won && !Hub.paused) go(cfg.up(x, y, s, ui)); }
  });
  keys((c, e) => { if (Hub.paused) return;
    if (won) { if (c === 'Enter' || c === 'Space' || c === 'ArrowRight') { if (lv + 1 < cfg.count(mode)) load(lv + 1); } return; }
    if ((c === 'KeyZ' || c === 'Backspace') && !e.ctrlKey) return undo();
    if (c === 'BracketLeft' || c === 'PageUp') return nav(-1); if (c === 'BracketRight' || c === 'PageDown') return nav(1);
    if (cfg.key) cfg.key(c, s, ui, go); });
  if (MODES) seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); load(pm().cur || 0); });
  Hub.on('restart', restart);
  Hub.loop((dt) => { t += dt; ui.t += dt; ui.flash = Math.max(0, ui.flash - dt); P.update(dt); if (won) wonT += dt; if (cfg.tick) cfg.tick(dt, s, ui); },
    C.wrap(() => { const ctx = C.ctx;
      pzBg(ctx, W, H);
      // thanh trên
      const n = cfg.count(mode), canNext = lv + 1 < n && lv + 1 <= unlocked();
      arrow(ctx, BTN.prev, '◀', lv > 0); arrow(ctx, BTN.next, '▶', canNext);
      text(ctx, cfg.label ? cfg.label(mode, lv) : T('Màn ', 'Level ') + (lv + 1) + ' / ' + n, W / 2, 30, 17, '#352d5c', 'center', 900);
      const done = pm().done.includes(lv);
      text(ctx, (done ? '✓ ' : '') + T('Số nước: ', 'Moves: ') + moves + (cfg.par ? T(' · chuẩn ', ' · par ') + cfg.par(s, mode, lv) : ''), W / 2, 48, 11.5, done ? '#3fb47a' : '#8a83a8', 'center', 700);
      ctx.save(); cfg.draw(ctx, s, ui, { W, H, won }); ctx.restore();
      // thanh dưới
      if (!cfg.noUndo) btn(ctx, BTN.undo, T('↶ Đi lại', '↶ Undo'), hist.length > 0 && !won, '#ece6fb', '#6c58bf');
      btn(ctx, cfg.noUndo ? [W / 2 - 60, H - 57, 120, 50] : BTN.reset, T('⟲ Chơi lại', '⟲ Reset'), moves > 0 && !won, '#ece6fb', '#6c58bf');
      if (cfg.hint && !won) { const h = cfg.hint(s, mode); if (h) text(ctx, h, W / 2, H - BOT - 6, 11, '#8a83a8', 'center', 700); }
      P.draw(ctx);
      if (won) { const a = Math.min(1, wonT * 3); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(53,45,92,.28)'; ctx.fillRect(0, 0, W, H);
        panel(ctx, W / 2 - 140, H / 2 - 62, 280, 124, 20, 'rgba(255,255,255,.97)');
        text(ctx, T('🎉 Hoàn thành!', '🎉 Solved!'), W / 2, H / 2 - 22, 22, '#352d5c', 'center', 900);
        text(ctx, moves + T(' nước', ' moves') + (cfg.par ? (moves <= cfg.par(s, mode, lv) ? T(' · đạt chuẩn ⭐', ' · par ⭐') : '') : ''), W / 2, H / 2 + 6, 14, '#655e85', 'center', 700);
        text(ctx, lv + 1 < n ? T('Chạm để sang màn tiếp ▶', 'Tap for the next level ▶') : T('Bạn đã qua màn cuối! Chạm để chơi lại', 'Final level cleared! Tap to replay'), W / 2, H / 2 + 38, 13, '#6c58bf', 'center', 800);
        ctx.globalAlpha = 1; }
    }), 60).start();
  load(pm().cur || 0);
  window.__t = { get s() { return s; }, get won() { return won; }, get lv() { return lv; }, get mode() { return mode; }, get moves() { return moves; }, apply: go, load, undo, restart, count: () => cfg.count(mode), setMode(m) { mode = m; load(0); }, solved: () => cfg.solved(s) };
  return { go, get s() { return s; } };
}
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
