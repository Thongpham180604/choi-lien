// Khung game giải đố nhiều màn: chọn màn, đi lại, làm lại, lưu tiến độ, hiệu ứng qua màn, móc kiểm thử window.__t.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, seg, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL, star } from './kit.js';
export { Hub, T, $, text, panel, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL };
// Bộ sinh số ngẫu nhiên có hạt giống (màn chơi luôn giống nhau trên mọi máy)
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const TOP = 58, BOT = 64;
/* cfg: { W, H, modes?: [[id, vi, en]], count(mode) -> số màn, level(mode, i) -> trạng thái (xác định),
          draw(ctx, s, ui, api) – vẽ trong vùng y ∈ [TOP, H - BOT], down?(x, y, s, ui) -> nước | null, move?(x, y, isDown, s, ui) -> nước | null, up?(x, y, s, ui) -> nước | null,
          key?(code, s, ui, go), apply(s, m) -> trạng thái mới | null (không hợp lệ), solved(s), par?(s) -> số nước chuẩn, onSolve?(mode, i, moves, s),
          tick?(dt, s, ui), label?(mode, i), noUndo?, clone?(s), hint?(s, mode) -> chuỗi gợi ý dưới đáy } */
export function puzzle(cfg) {
  const W = cfg.W, H = cfg.H, C = canvas(W, H), P = particles();
  const MODES = cfg.modes || null;
  let mode = MODES ? Hub.get('mode', MODES[0][0]) : 'normal'; if (MODES && !MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  const clone = cfg.clone || ((s) => structuredClone(s));
  let prog = Hub.get('prog', {}); // { mode: { done: [i...], cur } }
  let s, hist, lv, moves, won, wonT, ui, started = false, t = 0, grid = false, gridT = 0, gcur = 0, wonStars = 0, prevStars = 0;
  // Sao mỗi màn (chỉ khi có số nước chuẩn): ≤ chuẩn = 3★, ≤ 1.5× chuẩn = 2★, còn lại 1★
  const starsOf = (mv, par) => (mv <= par ? 3 : mv <= Math.ceil(par * 1.5) + 1 ? 2 : 1);
  const stOf = (i) => ((pm().st || {})[i] || (pm().done.includes(i) ? (cfg.par ? 1 : 3) : 0));
  const starTotal = () => { let a = 0; for (let i = 0; i < cfg.count(mode); i++) a += stOf(i); return a; };
  const pm = () => (prog[mode] = prog[mode] || { done: [], cur: 0 });
  const unlocked = () => { const d = pm().done; return Math.min(cfg.count(mode) - 1, d.length ? Math.max(...d) + 1 : 0); };
  const total = () => Object.values(prog).reduce((a, p) => a + (p.done || []).length, 0);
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
    won = true; wonT = 0; const d = pm().done, first = !d.includes(lv); prevStars = stOf(lv); if (first) d.push(lv); wonStars = cfg.par ? starsOf(moves, cfg.par(s, mode, lv)) : 3; const st = pm().st || (pm().st = {}); st[lv] = Math.max(st[lv] || 0, wonStars); Hub.set('prog', prog);
    Hub.sound.play('win'); Hub.vibrate(40); for (let k = 0; k < 4; k++) P.burst(rand(W * 0.2, W * 0.8), rand(H * 0.3, H * 0.6), PAL[k + 2], 14, 160, 240);
    Hub.saveScore(total());
    const ach = (id) => { if ((Hub.meta.achievements || []).some((a) => a.id === id)) Hub.unlock(id); }; // chỉ mở thành tích có khai báo
    ach('first'); if (total() >= 10) ach('ten'); if (d.length >= cfg.count(mode)) ach('all_' + mode);
    if (cfg.par && moves <= cfg.par(s, mode, lv)) ach('par');
    if (cfg.onSolve) cfg.onSolve(mode, lv, moves, s);
  }
  function undo() { if (won || !hist.length) return; s = hist.pop(); moves = Math.max(0, moves - 1); ui.sel = null; Hub.sound.play('click'); }
  function restart() { load(lv); Hub.sound.play('click'); }
  function nav(d) { const n = lv + d; if (n < 0 || n >= cfg.count(mode)) return; if (d > 0 && n > unlocked()) { Hub.toast(T('Hoàn thành màn này để mở màn tiếp', 'Solve this level to unlock the next')); Hub.sound.play('error'); return; } load(n); Hub.sound.play('click'); }
  // Bảng chọn màn
  const GC = 5, LAB = [W / 2 - 104, 4, 208, 50];
  const gGeo = () => { const n = cfg.count(mode), rows = Math.ceil(n / GC), cs = Math.min(62, (W - 36) / GC, (H - 150) / rows), ox = (W - cs * GC) / 2, oy = 96 + Math.max(0, (H - 150 - rows * cs) / 2 - 10); return { n, rows, cs, ox, oy }; };
  function openGrid() { grid = true; gridT = 0; gcur = lv; Hub.sound.play('click'); }
  function gridTap(x, y) { const { n, cs, ox, oy } = gGeo(), c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs), i = r * GC + c;
    if (c >= 0 && c < GC && r >= 0 && i < n && x - ox - c * cs > 3 && y - oy - r * cs > 3) { if (i > unlocked()) { Hub.sound.play('error'); Hub.toast(T('Hoàn thành màn trước để mở', 'Solve the previous level first')); return; } grid = false; load(i); Hub.sound.play('click'); return; }
    if (y > H - 58 || y < 80) { grid = false; Hub.sound.play('click'); } }
  Hub.onBack && Hub.onBack(() => { if (grid) { grid = false; return true; } });
  function drawGrid(ctx) { const { n, cs, ox, oy } = gGeo(), a = Math.min(1, gridT * 6);
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(29,22,56,.55)'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    const k = 1 - Math.pow(1 - a, 3); ctx.save(); ctx.translate(0, (1 - k) * 30); ctx.globalAlpha = a;
    panel(ctx, 8, 10, W - 16, H - 20, 22, '#fcf8f5');
    text(ctx, T('Chọn màn', 'Levels'), W / 2, 44, 20, '#2b2148', 'center', 900);
    const tot = starTotal(), mx = n * 3; if (cfg.par) { ctx.font = '900 13px ' + FONT; const tw = ctx.measureText(tot + ' / ' + mx).width; star(ctx, W / 2 - tw / 2 - 10, 62, 7, '#f2c14e'); text(ctx, tot + ' / ' + mx, W / 2 + 4, 67, 13, '#8a6a1e', 'center', 900); } else text(ctx, pm().done.length + ' / ' + n + T(' đã giải', ' solved'), W / 2, 67, 13, '#3fb47a', 'center', 900);
    const un = unlocked();
    for (let i = 0; i < n; i++) { const x = ox + (i % GC) * cs + 3, y = oy + Math.floor(i / GC) * cs + 3, w = cs - 6, lock = i > un, cur = i === lv, sv = stOf(i), done = pm().done.includes(i);
      ctx.fillStyle = lock ? '#ebe6f3' : done ? (sv >= 3 ? '#fff4cf' : '#ece6ff') : '#fff'; ctx.beginPath(); ctx.roundRect(x, y, w, w, 12); ctx.fill();
      ctx.strokeStyle = cur ? '#6c58bf' : gcur === i && ui.kbg ? '#5ad8d0' : lock ? '#ddd5ea' : done && sv >= 3 ? '#f2c14e' : '#d8cdef'; ctx.lineWidth = cur || (gcur === i && ui.kbg) ? 3 : 1.5; ctx.stroke();
      if (lock) { const cx = x + w / 2, cy = y + w / 2; ctx.strokeStyle = '#b3a9c9'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy - 4, 5.5, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#b3a9c9'; ctx.beginPath(); ctx.roundRect(cx - 8, cy - 4, 16, 12, 3); ctx.fill(); continue; }
      text(ctx, String(i + 1), x + w / 2, y + w / 2 + (cfg.par || done ? 1 : 6), Math.min(18, w * 0.36), '#352d5c', 'center', 900);
      if (cfg.par) for (let q = 0; q < 3; q++) star(ctx, x + w / 2 + (q - 1) * w * 0.22, y + w * 0.78, w * 0.09, q < sv ? '#f2c14e' : '#ddd5ea');
      else if (done) { ctx.strokeStyle = '#3fb47a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + w / 2 - 6, y + w * 0.78); ctx.lineTo(x + w / 2 - 1, y + w * 0.84); ctx.lineTo(x + w / 2 + 7, y + w * 0.7); ctx.stroke(); } }
    panel(ctx, W / 2 - 70, H - 62, 140, 40, 20, '#6c58bf'); text(ctx, T('Đóng', 'Close'), W / 2, H - 37, 15, '#fff', 'center', 900);
    ctx.restore(); ctx.globalAlpha = 1; }
  // vùng nút
  const WRB = [W / 2 - 124, 0, 50, 46];
  const BTN = { prev: [4, 4, 52, 48], next: [W - 56, 4, 52, 48], undo: [W / 2 - 152, H - 58, 144, 50], reset: [W / 2 + 8, H - 58, 144, 50] }, SOLO = [W / 2 - 80, H - 58, 160, 50]; // [w19] nút to hơn – dễ bấm bằng ngón cái
  const inR = (x, y, r) => x >= r[0] - 6 && y >= r[1] - 6 && x <= r[0] + r[2] + 6 && y <= r[1] + r[3] + 6; // vùng chạm rộng hơn nút vẽ một chút
  const rip = { x: 0, y: 0, t: 9 }; // gợn tròn tại chỗ chạm – phản hồi tức thì cho mọi cú chạm
  pointer(C.cv, W, H, {
    down(x, y) { if (Hub.paused) return; rip.x = x; rip.y = y; rip.t = 0;
      if (grid) return gridTap(x, y);
      if (!won && inR(x, y, LAB)) return openGrid();
      if (won) { if (wonT > 0.5) { if (inR(x, y, WRB)) return restart(); if (lv + 1 < cfg.count(mode)) load(lv + 1); else restart(); } return; }
      if (inR(x, y, BTN.prev)) return nav(-1); if (inR(x, y, BTN.next)) return nav(1);
      if (!cfg.noUndo && inR(x, y, BTN.undo)) return undo(); if (inR(x, y, cfg.noUndo ? SOLO : BTN.reset)) return restart();
      if (cfg.down) go(cfg.down(x, y, s, ui)); },
    move(x, y, d) { if (grid) return; if (cfg.move && !won && !Hub.paused) go(cfg.move(x, y, d, s, ui)); else if (!d) ui.hover = [x, y]; },
    up(x, y) { if (grid) return; if (cfg.up && !won && !Hub.paused) go(cfg.up(x, y, s, ui)); }
  });
  keys((c, e) => { if (Hub.paused) return;
    if (grid) { const n = cfg.count(mode); ui.kbg = true; if (c === 'Escape' || c === 'KeyL') grid = false; else if (c === 'ArrowLeft') gcur = Math.max(0, gcur - 1); else if (c === 'ArrowRight') gcur = Math.min(n - 1, gcur + 1); else if (c === 'ArrowUp') gcur = Math.max(0, gcur - GC); else if (c === 'ArrowDown') gcur = Math.min(n - 1, gcur + GC); else if (c === 'Enter' || c === 'Space') { if (gcur <= unlocked()) { grid = false; load(gcur); } else Hub.sound.play('error'); } return; }
    if (c === 'KeyL' && !won) return openGrid();
    if (won) { if (wonT < 0.4) return; if (c === 'KeyR' || c === 'KeyZ') return restart(); if (c === 'Enter' || c === 'Space' || c === 'ArrowRight') { if (lv + 1 < cfg.count(mode)) load(lv + 1); else restart(); } return; }
    if ((c === 'KeyZ' || c === 'Backspace') && !e.ctrlKey) return undo();
    if (c === 'BracketLeft' || c === 'PageUp') return nav(-1); if (c === 'BracketRight' || c === 'PageDown') return nav(1);
    if (cfg.key) cfg.key(c, s, ui, go); });
  if (MODES) seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); load(pm().cur || 0); });
  Hub.on('restart', restart);
  Hub.loop((dt) => { t += dt; gridT += dt; ui.t += dt; if (won) { const k0 = Math.floor((wonT - 0.25) / 0.2), k1 = Math.floor((wonT + dt - 0.25) / 0.2); if (k1 > k0 && k1 >= 0 && k1 < wonStars && cfg.par) Hub.sound.tone(660 + k1 * 220, 0.12, 'triangle', 0.14); } ui.flash = Math.max(0, ui.flash - dt); P.update(dt); if (won) wonT += dt; if (cfg.tick) cfg.tick(dt, s, ui); },
    () => { const ctx = C.ctx;
      if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#fdfaf7'); BG.addColorStop(1, '#f2edfa'); } ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
      // thanh trên
      const n = cfg.count(mode), canNext = lv + 1 < n && lv + 1 <= unlocked();
      arrow(ctx, BTN.prev, '◀', lv > 0); arrow(ctx, BTN.next, '▶', canNext);
      { const lab = cfg.label ? cfg.label(mode, lv) : T('Màn ', 'Level ') + (lv + 1) + ' / ' + n; ctx.font = '900 17px ' + FONT; const fs = Math.min(17, 17 * (W - 150) / Math.max(1, ctx.measureText(lab).width)); ctx.font = '900 ' + fs + 'px ' + FONT; const lw = ctx.measureText(lab).width;
        panel(ctx, W / 2 - lw / 2 - 34, 12, lw + 48, 28, 14, '#f1ecfb'); const gx = W / 2 - lw / 2 - 22, gy = 20; ctx.fillStyle = '#7b68c8'; for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.roundRect(gx + (q % 2) * 7, gy + (q >> 1) * 7, 5.5, 5.5, 1.5); ctx.fill(); }
        text(ctx, lab, W / 2 + 6, 32, fs, '#352d5c', 'center', 900); }
      const done = pm().done.includes(lv), sv = stOf(lv);
      { const ln = T('Số nước: ', 'Moves: ') + moves + (cfg.par ? T(' · chuẩn ', ' · par ') + cfg.par(s, mode, lv) : ''); ctx.font = '700 11.5px ' + FONT; const lw = ctx.measureText(ln).width, sw = done && cfg.par ? 40 : 0;
        text(ctx, ln, W / 2 - sw / 2, 53, 11.5, done ? '#3fb47a' : '#8a83a8', 'center', 700); if (sw) for (let q = 0; q < 3; q++) star(ctx, W / 2 + lw / 2 - sw / 2 + 10 + q * 12, 49, 5, q < sv ? '#f2c14e' : '#ddd5ea'); }
      ctx.save(); cfg.draw(ctx, s, ui, { W, H, won }); ctx.restore();
      // thanh dưới
      if (!cfg.noUndo) btn(ctx, BTN.undo, T('↶ Đi lại', '↶ Undo'), hist.length > 0 && !won, '#ece6fb', '#6c58bf');
      btn(ctx, cfg.noUndo ? SOLO : BTN.reset, T('⟲ Chơi lại', '⟲ Reset'), moves > 0 && !won, '#ece6fb', '#6c58bf');
      if (cfg.hint && !won) { const h = cfg.hint(s, mode); if (h) text(ctx, h, W / 2, H - BOT - 6, 11, '#8a83a8', 'center', 700); }
      P.draw(ctx); if (rip.t < 0.35) { rip.t += 1 / 60; const k = rip.t / 0.35; ctx.strokeStyle = 'rgba(108,88,191,' + (0.45 * (1 - k)).toFixed(3) + ')'; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.arc(rip.x, rip.y, 8 + k * 22, 0, 6.2832); ctx.stroke(); }
      if (won) { const a = Math.min(1, wonT * 3); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(53,45,92,.28)'; ctx.fillRect(0, 0, W, H);
        const sk = 1 - Math.pow(1 - a, 3), ph = cfg.par ? 186 : 142, py = H / 2 - ph / 2 + (1 - sk) * 24;
        ctx.save(); ctx.shadowColor = 'rgba(20,12,50,.3)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; panel(ctx, W / 2 - 145, py, 290, ph, 22, '#fff'); ctx.restore();
        let yy = py + 40; text(ctx, T('Hoàn thành!', 'Solved!'), W / 2, yy, 23, '#2b2148', 'center', 900);
        if (cfg.par) { yy += 44; for (let q = 0; q < 3; q++) { const tq = wonT - 0.25 - q * 0.2, on = q < wonStars && tq > 0, pop = on ? 1 + Math.max(0, 0.35 - tq) * 1.6 : 1, r = (q === 1 ? 21 : 17) * (on ? Math.min(pop, 1.5) : 1); star(ctx, W / 2 + (q - 1) * 50, yy - (q === 1 ? 6 : 0), r, on ? '#f2c14e' : '#ebe6f3', on ? '#d69a1c' : '#ddd5ea'); } yy += 34;
          const par = cfg.par(s, mode, lv); text(ctx, moves + T(' nước · chuẩn ', ' moves · par ') + par + (wonStars < 3 ? T(' – thử lại để lấy 3 sao', ' – retry for 3 stars') : ''), W / 2, yy, 12.5, '#655e85', 'center', 700); if (wonStars > prevStars && prevStars > 0) text(ctx, T('Phá kỷ lục sao!', 'Star record!'), W / 2, yy + 18, 12, '#c98a1e', 'center', 900); yy += 10; }
        else { yy += 28; text(ctx, moves + T(' nước', ' moves'), W / 2, yy, 14, '#655e85', 'center', 700); }
        const by = py + ph - 58; WRB[1] = by; panel(ctx, WRB[0], by, WRB[2], 46, 23, '#ece6fb'); ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.arc(WRB[0] + 25, by + 23, 8.5, -2.6, 2.2); ctx.stroke(); ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.moveTo(WRB[0] + 12, by + 12); ctx.lineTo(WRB[0] + 20, by + 17); ctx.lineTo(WRB[0] + 12, by + 23); ctx.fill();
        panel(ctx, W / 2 - 64, by, 188, 46, 23, '#6c58bf'); text(ctx, lv + 1 < n ? T('Màn tiếp theo', 'Next level') : T('Chơi lại', 'Replay'), W / 2 + 20, by + 28.5, 16, '#fff', 'center', 900);
        ctx.fillStyle = '#fff'; ctx.beginPath(); const ax = W / 2 + 100; ctx.moveTo(ax, by + 16); ctx.lineTo(ax + 10, by + 23); ctx.lineTo(ax, by + 30); ctx.fill();
        ctx.globalAlpha = 1; }
      if (grid) drawGrid(ctx);
    }, 60).start();
  load(pm().cur || 0);
  window.__t = { get grid() { return grid; }, openGrid, stars: (i) => stOf(i ?? lv), starTotal, get s() { return s; }, get won() { return won; }, get lv() { return lv; }, get mode() { return mode; }, get moves() { return moves; }, apply: go, load, undo, restart, count: () => cfg.count(mode), setMode(m) { mode = m; load(0); }, solved: () => cfg.solved(s) };
  return { go, get s() { return s; } };
}
let BG = null; // nền chuyển sắc (tạo một lần)
function arrow(ctx, r, ch, on) { ctx.globalAlpha = on ? 1 : 0.3; panel(ctx, r[0], r[1], r[2], r[3], 12, '#ece6fb'); text(ctx, ch, r[0] + r[2] / 2, r[1] + r[3] / 2 + 7, 20, '#6c58bf', 'center', 900); ctx.globalAlpha = 1; }
function btn(ctx, r, label, on, bg, fg) { ctx.globalAlpha = on ? 1 : 0.45; if (on) panel(ctx, r[0], r[1] + 2.5, r[2], r[3], r[3] / 2, 'rgba(90,70,160,.16)'); panel(ctx, r[0], r[1], r[2], r[3], r[3] / 2, bg); text(ctx, label, r[0] + r[2] / 2, r[1] + r[3] / 2 + 5.5, 15.5, fg, 'center', 800); ctx.globalAlpha = 1; }
