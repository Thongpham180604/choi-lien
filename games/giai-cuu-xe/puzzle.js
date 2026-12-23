// Khung game giải đố nhiều màn: chọn màn, đi lại, làm lại, lưu tiến độ, hiệu ứng qua màn, móc kiểm thử window.__t.
// [w20] Khung hình co giãn theo màn: canvas phủ trọn vùng chơi; bàn cờ của game (vẽ theo tọa độ thiết kế W×H) được phóng to vào vùng
// trống lớn nhất – điện thoại dọc: thanh trên/dưới như cũ; màn ngang (iPad/máy tính/điện thoại xoay ngang): bảng điều khiển thành cột bên phải.
import { Hub, T, $, keys, particles, text, panel, seg, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL, star } from './kit.js';
export { Hub, T, $, text, panel, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL };
// Bộ sinh số ngẫu nhiên có hạt giống (màn chơi luôn giống nhau trên mọi máy)
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const TOP = 58, BOT = 64;
/* cfg: { W, H, modes?: [[id, vi, en]], count(mode) -> số màn, level(mode, i) -> trạng thái (xác định),
          draw(ctx, s, ui, api) – vẽ trong vùng y ∈ [TOP, H - BOT] (tọa độ thiết kế), down?(x, y, s, ui) -> nước | null, move?(x, y, isDown, s, ui) -> nước | null, up?(x, y, s, ui) -> nước | null,
          key?(code, s, ui, go), apply(s, m) -> trạng thái mới | null (không hợp lệ), solved(s), par?(s) -> số nước chuẩn, onSolve?(mode, i, moves, s),
          tick?(dt, s, ui), label?(mode, i), noUndo?, clone?(s), hint?(s, mode) -> chuỗi gợi ý,
          box?(s) -> [x, y, w, h] phần bàn chơi thật sự (tọa độ thiết kế) để phóng to vừa khung; mặc định cả vùng giữa hai thanh } */
export function puzzle(cfg) {
  const W = cfg.W, H = cfg.H, P = particles();
  const cv = $('cv'), ctx = cv.getContext('2d'), area = cv.parentElement, app = cv.closest('.app'), topBar = app && app.querySelector('.top');
  if (app) app.classList.add('fluid');
  // Kích thước màn logic (SW×SH) + phép phóng bàn chơi (z, ox, oy)
  let SW = W, SH = H, side = false, cssK = 1, pxK = 1, z = 1, ox = 0, oy = 0, GC = 5, GC0 = 5, paper = null, lastKey = '';
  const RG = [0, TOP, W, H - TOP - BOT], CR = [0, 0, 0, 0];
  const LAB = [0, 0, 0, 0], BTN = { prev: [0, 0, 52, 48], next: [0, 0, 52, 48], undo: [0, 0, 144, 50], reset: [0, 0, 144, 50] }, SOLO = [0, 0, 160, 50], WRB = [0, 0, 50, 46], WNB = [0, 0, 188, 46];
  const ctlK = () => { const k = app ? parseFloat(getComputedStyle(app).getPropertyValue('--ctl-k')) : 0; return k > 0 ? k : 1; };
  function layout() {
    if (side) { const cw = clamp(SW * 0.27, 196, 250); CR[0] = SW - cw - 14; CR[1] = 14; CR[2] = cw; CR[3] = SH - 28; RG[0] = 14; RG[1] = 14; RG[2] = CR[0] - 28; RG[3] = SH - 28;
      const x0 = CR[0] + 12, iw = cw - 24; LAB[0] = x0; LAB[1] = CR[1] + 14; LAB[2] = iw; LAB[3] = 46;
      BTN.prev[0] = x0; BTN.prev[1] = LAB[1] + 58; BTN.next[0] = x0 + iw - 52; BTN.next[1] = BTN.prev[1];
      // [w27] nút cột bên cao ≥ ~56px thật trên màn (điện thoại ngang thu nhỏ khung → tăng chiều cao theo đơn vị thiết kế), nhân --ctl-k
      const bh = clamp(Math.round(56 * ctlK() / cssK), 50, 84), ah = clamp(Math.round(52 * ctlK() / cssK), 48, 76); BTN.prev[3] = BTN.next[3] = ah; BTN.prev[2] = BTN.next[2] = Math.max(52, ah + 4); BTN.next[0] = x0 + iw - BTN.next[2];
      BTN.undo[3] = BTN.reset[3] = SOLO[3] = bh; BTN.reset[0] = x0; BTN.reset[2] = iw; BTN.reset[1] = CR[1] + CR[3] - bh - 12; BTN.undo[0] = x0; BTN.undo[2] = iw; BTN.undo[1] = BTN.reset[1] - bh - 10; SOLO[0] = x0; SOLO[2] = iw; SOLO[1] = BTN.reset[1]; }
    else { RG[0] = 6; RG[1] = TOP + 2; RG[2] = SW - 12; RG[3] = SH - TOP - BOT - 4; LAB[0] = SW / 2 - 104; LAB[1] = 4; LAB[2] = 208; LAB[3] = 50;
      BTN.prev[2] = BTN.next[2] = 52; BTN.prev[3] = BTN.next[3] = 48; BTN.undo[3] = BTN.reset[3] = SOLO[3] = 50;
      BTN.prev[0] = 4; BTN.prev[1] = 4; BTN.next[0] = SW - 56; BTN.next[1] = 4; BTN.undo[0] = SW / 2 - 152; BTN.undo[1] = SH - 58; BTN.undo[2] = 144; BTN.reset[0] = SW / 2 + 8; BTN.reset[1] = SH - 58; BTN.reset[2] = 144; SOLO[0] = SW / 2 - 80; SOLO[1] = SH - 58; SOLO[2] = 160; }
    GC = GC0 = SW >= 560 ? 8 : 5; paper = null; }
  function fit() {
    const bw = Math.floor(area.clientWidth), bh = Math.floor(area.clientHeight); if (!bw || !bh) return;
    const aw = app ? app.clientWidth : bw, ah = app ? app.clientHeight : bh;
    const sd = !!(app && topBar && topBar.childElementCount > 0 && ah > 430 && aw > ah * 1.05);
    if (app && sd !== app.classList.contains('side')) { app.classList.toggle('side', sd); lastKey = ''; requestAnimationFrame(fit); return; } // bố cục đổi → đo lại ở khung sau
    const A = bw / bh; side = A >= 1.02;
    if (side) { SH = clamp(bh / 1.3, 470, 640); SW = SH * A; } else { SW = clamp(600 * A, 360, 520); SH = Math.max(600, SW / A); }
    let dpr = Math.min(window.devicePixelRatio || 1, 2); if (bw * bh * dpr * dpr > 4.2e6) dpr = Math.max(1, Math.sqrt(4.2e6 / (bw * bh)));
    const key = bw + 'x' + bh + '@' + dpr; if (key === lastKey) return; lastKey = key;
    cv.style.width = bw + 'px'; cv.style.height = bh + 'px'; cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr);
    cssK = bw / SW; pxK = cssK * dpr; layout(); }
  if (window.ResizeObserver) new ResizeObserver(fit).observe(area); addEventListener('resize', fit); fit();
  // Phép phóng bàn chơi: hộp thiết kế → vùng trống RG
  function place() { const b = (cfg.box && s && cfg.box(s, ui)) || [0, TOP, W, H - TOP - BOT];
    z = Math.min(RG[2] / b[2], RG[3] / b[3], side ? 2.6 : 1.6); ox = RG[0] + (RG[2] - b[2] * z) / 2 - b[0] * z; oy = RG[1] + (RG[3] - b[3] * z) / 2 - b[1] * z; }
  const toD = (x, y) => [(x - ox) / z, (y - oy) / z];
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
  let lt = 0, prevBt = 0, newBt = false; const mmss = (v) => Math.floor(v / 60) + ':' + String(Math.floor(v % 60)).padStart(2, '0');
  function load(i) { lv = clamp(i, 0, cfg.count(mode) - 1); pm().cur = lv; Hub.set('prog', prog); s = cfg.level(mode, lv); hist = []; moves = 0; lt = 0; won = false; wonT = 0; ui = { t: 0, sel: null, mode, lv, flash: 0 }; P.clear(); }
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
    won = true; wonT = 0; { const bt = pm().bt || (pm().bt = {}); prevBt = bt[lv] || 0; newBt = !prevBt || lt < prevBt; if (newBt) bt[lv] = Math.round(lt * 10) / 10; } /* [w21] thời gian giải + kỷ lục thời gian từng màn */ const d = pm().done, first = !d.includes(lv); prevStars = stOf(lv); if (first) d.push(lv); wonStars = cfg.par ? starsOf(moves, cfg.par(s, mode, lv)) : 3; const st = pm().st || (pm().st = {}); st[lv] = Math.max(st[lv] || 0, wonStars); Hub.set('prog', prog);
    Hub.sound.play('win'); Hub.vibrate(40); for (let k = 0; k < 5; k++) P.burst(rand(SW * 0.2, SW * 0.8), rand(SH * 0.25, SH * 0.6), PAL[k + 2], 16, 180, 240);
    Hub.saveScore(total());
    const ach = (id) => { if ((Hub.meta.achievements || []).some((a) => a.id === id)) Hub.unlock(id); }; // chỉ mở thành tích có khai báo
    ach('first'); if (total() >= 10) ach('ten'); if (d.length >= cfg.count(mode)) ach('all_' + mode);
    if (cfg.par && moves <= cfg.par(s, mode, lv)) ach('par');
    if (cfg.onSolve) cfg.onSolve(mode, lv, moves, s);
    if (Hub.race && Hub.race.on) Hub.gameOver({ won: true, record: false, delay: 600 }); // [w25] Đua online: giải xong = về đích
  }
  function undo() { if (won || !hist.length) return; s = hist.pop(); moves = Math.max(0, moves - 1); ui.sel = null; Hub.sound.play('click'); }
  function restart() { load(lv); Hub.sound.play('click'); }
  function nav(d) { const n = lv + d; if (n < 0 || n >= cfg.count(mode)) return; if (d > 0 && n > unlocked()) { Hub.toast(T('Hoàn thành màn này để mở màn tiếp', 'Solve this level to unlock the next')); Hub.sound.play('error'); return; } load(n); Hub.sound.play('click'); }
  // Bảng chọn màn
  const gGeo = () => { const n = cfg.count(mode), gw = Math.min(SW - 16, 660), fitC = (c) => Math.min(66, (gw - 28) / c, (SH - 150) / Math.ceil(n / c)); { let bc = GC0, bv = 0; for (let c = GC0; c <= 10; c++) { const v = fitC(c); if (v > bv + 0.5) { bv = v; bc = c; } } GC = bc; } // [w21] số cột tự chọn để ô màn to nhất (nhiều màn hơn)
    const rows = Math.ceil(n / GC), cs = fitC(GC), ox = (SW - cs * GC) / 2, oy = 96 + Math.max(0, (SH - 150 - rows * cs) / 2 - 10); return { n, rows, cs, ox, oy, gw }; };
  function openGrid() { grid = true; gridT = 0; gcur = lv; Hub.sound.play('click'); }
  function gridTap(x, y) { const { n, cs, ox, oy } = gGeo(), c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs), i = r * GC + c;
    if (c >= 0 && c < GC && r >= 0 && i < n && x - ox - c * cs > 3 && y - oy - r * cs > 3) { if (i > unlocked()) { Hub.sound.play('error'); Hub.toast(T('Hoàn thành màn trước để mở', 'Solve the previous level first')); return; } grid = false; load(i); Hub.sound.play('click'); return; }
    if (y > SH - 58 || y < 80) { grid = false; Hub.sound.play('click'); } }
  Hub.onBack && Hub.onBack(() => { if (grid) { grid = false; return true; } });
  function drawGrid(ctx) { const { n, cs, ox, oy, gw } = gGeo(), a = Math.min(1, gridT * 6);
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(29,22,56,.55)'; ctx.fillRect(0, 0, SW, SH); ctx.globalAlpha = 1;
    const k = 1 - Math.pow(1 - a, 3); ctx.save(); ctx.translate(0, (1 - k) * 30); ctx.globalAlpha = a;
    panel(ctx, SW / 2 - gw / 2, 10, gw, SH - 20, 22, '#fcf8f5');
    text(ctx, T('Chọn màn', 'Levels'), SW / 2, 44, 20, '#2b2148', 'center', 900);
    const tot = starTotal(), mx = n * 3; if (cfg.par) { ctx.font = '900 13px ' + FONT; const tw = ctx.measureText(tot + ' / ' + mx).width; star(ctx, SW / 2 - tw / 2 - 10, 62, 7, '#f2c14e'); text(ctx, tot + ' / ' + mx, SW / 2 + 4, 67, 13, '#8a6a1e', 'center', 900); } else text(ctx, pm().done.length + ' / ' + n + T(' đã giải', ' solved'), SW / 2, 67, 13, '#3fb47a', 'center', 900);
    const un = unlocked();
    for (let i = 0; i < n; i++) { const x = ox + (i % GC) * cs + 3, y = oy + Math.floor(i / GC) * cs + 3, w = cs - 6, lock = i > un, cur = i === lv, sv = stOf(i), done = pm().done.includes(i);
      ctx.fillStyle = lock ? '#ebe6f3' : done ? (sv >= 3 ? '#fff4cf' : '#ece6ff') : '#fff'; ctx.beginPath(); ctx.roundRect(x, y, w, w, 12); ctx.fill();
      ctx.strokeStyle = cur ? '#6c58bf' : gcur === i && ui.kbg ? '#5ad8d0' : lock ? '#ddd5ea' : done && sv >= 3 ? '#f2c14e' : '#d8cdef'; ctx.lineWidth = cur || (gcur === i && ui.kbg) ? 3 : 1.5; ctx.stroke();
      if (lock) { const cx = x + w / 2, cy = y + w / 2; ctx.strokeStyle = '#b3a9c9'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy - 4, 5.5, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#b3a9c9'; ctx.beginPath(); ctx.roundRect(cx - 8, cy - 4, 16, 12, 3); ctx.fill(); continue; }
      text(ctx, String(i + 1), x + w / 2, y + w / 2 + (cfg.par || done ? 1 : 6), Math.min(18, w * 0.36), '#352d5c', 'center', 900);
      if (cfg.par) for (let q = 0; q < 3; q++) star(ctx, x + w / 2 + (q - 1) * w * 0.22, y + w * 0.78, w * 0.09, q < sv ? '#f2c14e' : '#ddd5ea');
      else if (done) { ctx.strokeStyle = '#3fb47a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + w / 2 - 6, y + w * 0.78); ctx.lineTo(x + w / 2 - 1, y + w * 0.84); ctx.lineTo(x + w / 2 + 7, y + w * 0.7); ctx.stroke(); } }
    panel(ctx, SW / 2 - 70, SH - 62, 140, 40, 20, '#6c58bf'); text(ctx, T('Đóng', 'Close'), SW / 2, SH - 37, 15, '#fff', 'center', 900);
    ctx.restore(); ctx.globalAlpha = 1; }
  // vùng nút
  const inR = (x, y, r) => x >= r[0] - 6 && y >= r[1] - 6 && x <= r[0] + r[2] + 6 && y <= r[1] + r[3] + 6; // vùng chạm rộng hơn nút vẽ một chút
  const rip = { x: 0, y: 0, t: 9 }; // gợn tròn tại chỗ chạm – phản hồi tức thì cho mọi cú chạm
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * SW, (e.clientY - r.top) / r.height * SH]; };
  let pdown = false;
  const H_ = {
    down(x, y) { if (Hub.paused) return; rip.x = x; rip.y = y; rip.t = 0;
      if (grid) return gridTap(x, y);
      if (!won && inR(x, y, LAB)) return openGrid();
      if (won) { if (wonT > 0.5) { if (inR(x, y, WRB)) return restart(); if (lv + 1 < cfg.count(mode)) load(lv + 1); else restart(); } return; }
      if (inR(x, y, BTN.prev)) return nav(-1); if (inR(x, y, BTN.next)) return nav(1);
      if (!cfg.noUndo && inR(x, y, BTN.undo)) return undo(); if (inR(x, y, cfg.noUndo ? SOLO : BTN.reset)) return restart();
      if (cfg.down) go(cfg.down(...toD(x, y), s, ui)); },
    move(x, y, d) { if (grid) return; const [dx, dy] = toD(x, y); if (cfg.move && !won && !Hub.paused) go(cfg.move(dx, dy, d, s, ui)); else if (!d) ui.hover = [dx, dy]; },
    up(x, y) { if (grid) return; if (cfg.up && !won && !Hub.paused) go(cfg.up(...toD(x, y), s, ui)); }
  };
  cv.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); pdown = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } H_.down(...at(e)); });
  cv.addEventListener('pointermove', (e) => { H_.move(...at(e), pdown); });
  const pup = (e) => { if (!pdown) return; pdown = false; H_.up(...at(e)); }; cv.addEventListener('pointerup', pup); cv.addEventListener('pointercancel', pup);
  keys((c, e) => { if (Hub.paused) return;
    if (grid) { const n = cfg.count(mode); ui.kbg = true; if (c === 'Escape' || c === 'KeyL') grid = false; else if (c === 'ArrowLeft') gcur = Math.max(0, gcur - 1); else if (c === 'ArrowRight') gcur = Math.min(n - 1, gcur + 1); else if (c === 'ArrowUp') gcur = Math.max(0, gcur - GC); else if (c === 'ArrowDown') gcur = Math.min(n - 1, gcur + GC); else if (c === 'Enter' || c === 'Space') { if (gcur <= unlocked()) { grid = false; load(gcur); } else Hub.sound.play('error'); } return; }
    if (c === 'KeyL' && !won) return openGrid();
    if (won) { if (wonT < 0.4) return; if (c === 'KeyR' || c === 'KeyZ') return restart(); if (c === 'Enter' || c === 'Space' || c === 'ArrowRight') { if (lv + 1 < cfg.count(mode)) load(lv + 1); else restart(); } return; }
    if ((c === 'KeyZ' || c === 'Backspace') && !e.ctrlKey) return undo();
    if (c === 'BracketLeft' || c === 'PageUp') return nav(-1); if (c === 'BracketRight' || c === 'PageDown') return nav(1);
    if (cfg.key) cfg.key(c, s, ui, go); });
  if (MODES) seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); load(pm().cur || 0); });
  Hub.on('restart', restart);
  // Nền giấy chấm nhẹ + quầng sáng (vẽ sẵn một lần cho mỗi cỡ khung → mỗi khung hình chỉ một lệnh drawImage)
  function paperBg() { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(SW * pxK)); c.height = Math.max(1, Math.round(SH * pxK)); const x = c.getContext('2d'); x.scale(pxK, pxK);
    const g = x.createLinearGradient(0, 0, 0, SH); g.addColorStop(0, '#fdfaf6'); g.addColorStop(1, '#f1ebfa'); x.fillStyle = g; x.fillRect(0, 0, SW, SH);
    x.fillStyle = 'rgba(123,104,200,.07)'; for (let y = 12; y < SH; y += 18) for (let xx = 12 + (y / 18 % 2) * 9; xx < SW; xx += 18) { x.beginPath(); x.arc(xx, y, 1.1, 0, 7); x.fill(); }
    const cx = RG[0] + RG[2] / 2, cy = RG[1] + RG[3] * 0.45, v = x.createRadialGradient(cx, cy, 30, cx, cy, Math.max(RG[2], RG[3]) * 0.75); v.addColorStop(0, 'rgba(255,255,255,.75)'); v.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = v; x.fillRect(0, 0, SW, SH);
    const e = x.createLinearGradient(0, SH - 90, 0, SH); e.addColorStop(0, 'rgba(108,88,191,0)'); e.addColorStop(1, 'rgba(108,88,191,.06)'); x.fillStyle = e; x.fillRect(0, SH - 90, SW, 90);
    if (side) { const [a, b, w, h] = CR; x.save(); x.shadowColor = 'rgba(40,28,110,.16)'; x.shadowBlur = 22; x.shadowOffsetY = 6; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(a, b, w, h, 22); x.fill(); x.restore();
      const hg = x.createLinearGradient(0, b, 0, b + 140); hg.addColorStop(0, '#f1ecfd'); hg.addColorStop(1, 'rgba(241,236,253,0)'); x.fillStyle = hg; x.beginPath(); x.roundRect(a, b, w, 140, [22, 22, 0, 0]); x.fill(); }
    return c; }
  function hintText(ctx) { if (!cfg.hint || won) return; const h = cfg.hint(s, mode); if (!h) return;
    if (!side) { ctx.font = '700 12px ' + FONT; const fs = Math.min(12, 12 * (SW - 20) / Math.max(1, ctx.measureText(h).width)); text(ctx, h, SW / 2, SH - BOT - 6, fs, '#8a83a8', 'center', 700); return; }
    ctx.font = '700 13px ' + FONT; const L = wrapT(ctx, h, CR[2] - 28).slice(0, 5), y0 = BTN.prev[1] + BTN.prev[3] + 56; L.forEach((l, k) => text(ctx, l, CR[0] + CR[2] / 2, y0 + k * 18, 13, '#6f6890', 'center', 700)); }
  Hub.loop((dt) => { t += dt; gridT += dt; ui.t += dt; if (!won && !grid && moves > 0 && !Hub.paused) lt += dt; if (won) { const k0 = Math.floor((wonT - 0.25) / 0.2), k1 = Math.floor((wonT + dt - 0.25) / 0.2); if (k1 > k0 && k1 >= 0 && k1 < wonStars && cfg.par) Hub.sound.tone(660 + k1 * 220, 0.12, 'triangle', 0.14); } ui.flash = Math.max(0, ui.flash - dt); P.update(dt); if (won) wonT += dt; if (cfg.tick) cfg.tick(dt, s, ui); if (rip.t < 1) rip.t += dt; },
    () => { if (!cv.width) return; ctx.setTransform(pxK, 0, 0, pxK, 0, 0);
      if (!paper) paper = paperBg(); ctx.drawImage(paper, 0, 0, SW, SH);
      // thanh điều khiển (trên/dưới khi dọc, cột phải khi ngang)
      const n = cfg.count(mode), canNext = lv + 1 < n && lv + 1 <= unlocked();
      arrow(ctx, BTN.prev, '◀', lv > 0); arrow(ctx, BTN.next, '▶', canNext);
      { const lab = cfg.label ? cfg.label(mode, lv) : T('Màn ', 'Level ') + (lv + 1) + ' / ' + n, room = side ? LAB[2] - 50 : SW - 150; ctx.font = '900 17px ' + FONT; const fs = Math.min(17, 17 * room / Math.max(1, ctx.measureText(lab).width)); ctx.font = '900 ' + fs + 'px ' + FONT; const lw = ctx.measureText(lab).width;
        const pw = side ? LAB[2] : lw + 48, px = side ? LAB[0] : SW / 2 - lw / 2 - 34, py = side ? LAB[1] + 6 : 12, ph = side ? 36 : 28, cx = px + 22 + (pw - 22) / 2;
        panel(ctx, px, py, pw, ph, ph / 2, '#f1ecfb'); ctx.strokeStyle = 'rgba(108,88,191,.18)'; ctx.lineWidth = 1.5; ctx.stroke();
        const gx = px + 12, gy = py + ph / 2 - 6; ctx.fillStyle = '#7b68c8'; for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.roundRect(gx + (q % 2) * 7, gy + (q >> 1) * 7, 5.5, 5.5, 1.5); ctx.fill(); }
        text(ctx, lab, side ? cx : SW / 2 + 6, py + ph / 2 + fs * 0.36, fs, '#352d5c', 'center', 900); }
      const done = pm().done.includes(lv), sv = stOf(lv);
      { const ln = T('Số nước: ', 'Moves: ') + moves + (cfg.par ? T(' · chuẩn ', ' · par ') + cfg.par(s, mode, lv) : '') + ' · ⏱ ' + mmss(lt), mx = side ? CR[0] + CR[2] / 2 : SW / 2, my = side ? BTN.prev[1] + BTN.prev[3] / 2 + 6 : 53, fz = side ? 13 : 11.5; ctx.font = '700 ' + fz + 'px ' + FONT; const lw = ctx.measureText(ln).width, sw = done && cfg.par ? 40 : 0;
        if (side) { if (cfg.par) for (let q = 0; q < 3; q++) star(ctx, mx + (q - 1) * 22, my - 6, 8.5, q < sv ? '#f2c14e' : '#e4ddf0', q < sv ? '#d69a1c' : '#d6cde8'); else { const nd = pm().done.length; text(ctx, (done ? '✓ ' : '') + nd + ' / ' + n + T(' đã giải', ' solved'), mx, my, 12.5, done ? '#3fb47a' : '#8a83a8', 'center', 900); }
          text(ctx, ln, mx, BTN.prev[1] + BTN.prev[3] + 22, Math.min(fz, fz * (CR[2] - 24) / Math.max(1, lw)), done ? '#3fb47a' : '#6f6890', 'center', 800); }
        else { text(ctx, ln, mx - sw / 2, my, fz, done ? '#3fb47a' : '#8a83a8', 'center', 700); if (sw) for (let q = 0; q < 3; q++) star(ctx, mx + lw / 2 - sw / 2 + 10 + q * 12, my - 4, 5, q < sv ? '#f2c14e' : '#ddd5ea'); } }
      place(); ctx.save(); ctx.translate(ox, oy); ctx.scale(z, z); cfg.draw(ctx, s, ui, { W, H, won }); ctx.restore();
      if (!cfg.noUndo) btn(ctx, BTN.undo, T('↶ Đi lại', '↶ Undo'), hist.length > 0 && !won, '#ece6fb', '#6c58bf');
      btn(ctx, cfg.noUndo ? SOLO : BTN.reset, T('⟲ Chơi lại', '⟲ Reset'), moves > 0 && !won, '#ece6fb', '#6c58bf');
      hintText(ctx);
      P.draw(ctx); if (rip.t < 0.35) { const k = rip.t / 0.35; ctx.strokeStyle = 'rgba(108,88,191,' + (0.45 * (1 - k)).toFixed(3) + ')'; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.arc(rip.x, rip.y, 8 + k * 22, 0, 6.2832); ctx.stroke(); }
      if (won) { const a = Math.min(1, wonT * 3); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(53,45,92,.3)'; ctx.fillRect(0, 0, SW, SH);
        const sk = 1 - Math.pow(1 - a, 3), ph = cfg.par ? 208 : 166, cx = SW / 2, py = SH / 2 - ph / 2 + (1 - sk) * 24;
        ctx.save(); ctx.shadowColor = 'rgba(20,12,50,.3)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; panel(ctx, cx - 150, py, 300, ph, 24, '#fff'); ctx.restore();
        { const hg = ctx.createLinearGradient(0, py, 0, py + 60); hg.addColorStop(0, '#efe9ff'); hg.addColorStop(1, 'rgba(239,233,255,0)'); ctx.fillStyle = hg; ctx.beginPath(); ctx.roundRect(cx - 150, py, 300, 60, [24, 24, 0, 0]); ctx.fill(); }
        let yy = py + 42; text(ctx, T('Hoàn thành!', 'Solved!'), cx, yy, 24, '#2b2148', 'center', 900); text(ctx, '⏱ ' + mmss(lt) + (newBt && prevBt ? T(' · kỷ lục mới!', ' · new best!') : prevBt ? T(' · kỷ lục ', ' · best ') + mmss(prevBt) : ''), cx, yy + 19, 12, newBt && prevBt ? '#c98a1e' : '#8a83a8', 'center', 800);
        if (cfg.par) { yy += 56; for (let q = 0; q < 3; q++) { const tq = wonT - 0.25 - q * 0.2, on = q < wonStars && tq > 0, pop = on ? 1 + Math.max(0, 0.35 - tq) * 1.6 : 1, r = (q === 1 ? 22 : 18) * (on ? Math.min(pop, 1.5) : 1); star(ctx, cx + (q - 1) * 52, yy - (q === 1 ? 6 : 0), r, on ? '#f2c14e' : '#ebe6f3', on ? '#d69a1c' : '#ddd5ea'); } yy += 34;
          const par = cfg.par(s, mode, lv), ln = moves + T(' nước · chuẩn ', ' moves · par ') + par + (wonStars < 3 ? T(' – thử lại để lấy 3 sao', ' – retry for 3 stars') : ''); ctx.font = '700 12.5px ' + FONT; text(ctx, ln, cx, yy, Math.min(12.5, 12.5 * 280 / Math.max(1, ctx.measureText(ln).width)), '#655e85', 'center', 700); if (wonStars > prevStars && prevStars > 0) text(ctx, T('Phá kỷ lục sao!', 'Star record!'), cx, yy + 18, 12, '#c98a1e', 'center', 900); yy += 10; }
        else { yy += 42; text(ctx, moves + T(' nước', ' moves'), cx, yy, 14, '#655e85', 'center', 700); }
        const by = py + ph - 62; WRB[0] = cx - 128; WRB[1] = by; WNB[0] = cx - 68; WNB[1] = by;
        panel(ctx, WRB[0], by, WRB[2], 46, 23, '#ece6fb'); ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.arc(WRB[0] + 25, by + 23, 8.5, -2.6, 2.2); ctx.stroke(); ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.moveTo(WRB[0] + 12, by + 12); ctx.lineTo(WRB[0] + 20, by + 17); ctx.lineTo(WRB[0] + 12, by + 23); ctx.fill();
        const pulse = wonT > 0.8 ? Math.sin(wonT * 4) * 0.5 + 0.5 : 0; ctx.fillStyle = 'rgba(108,88,191,' + (0.18 * pulse).toFixed(3) + ')'; ctx.beginPath(); ctx.roundRect(WNB[0] - 4 * pulse, by - 4 * pulse, WNB[2] + 8 * pulse, 46 + 8 * pulse, 27); ctx.fill();
        { const bg = ctx.createLinearGradient(0, by, 0, by + 46); bg.addColorStop(0, '#8470dc'); bg.addColorStop(1, '#5b45b8'); panel(ctx, WNB[0], by, WNB[2], 46, 23, bg); }
        text(ctx, lv + 1 < n ? T('Màn tiếp theo', 'Next level') : T('Chơi lại', 'Replay'), WNB[0] + 84, by + 28.5, 16, '#fff', 'center', 900);
        ctx.fillStyle = '#fff'; ctx.beginPath(); const ax = WNB[0] + 164; ctx.moveTo(ax, by + 16); ctx.lineTo(ax + 10, by + 23); ctx.lineTo(ax, by + 30); ctx.fill();
        ctx.globalAlpha = 1; }
      if (grid) drawGrid(ctx);
    }, 60).start();
  load(pm().cur || 0);
  // [w25] Đua online (Hub.race): mọi người cùng chế độ, cùng màn; xếp hạng theo thời gian giải xong
  const rcM = (m) => (MODES && MODES.some((x) => x[0] === m) ? m : mode);
  if (Hub.race) Hub.race.adapt({ modes: MODES, mode: () => mode, setMode: (m) => { const b = document.querySelector('#seg [data-m="' + m + '"]'); if (b) b.click(); },
    levels: { count: (m) => cfg.count(rcM(m)), cur: () => lv, label: (i, m) => (cfg.label ? cfg.label(rcM(m), i) : T('Màn ', 'Level ') + (i + 1)) },
    load: (c) => { grid = false; load(lv); if (MODES && c.mode != null && c.mode !== mode) { const b = document.querySelector('#seg [data-m="' + c.mode + '"]'); if (b) b.click(); } load(c.lv || 0); },
    score: () => moves, fmt: (v) => v + T(' nước', ' moves'), rankBy: 'time', dur: 300 });
  window.__t = { get grid() { return grid; }, openGrid, stars: (i) => stOf(i ?? lv), starTotal, get s() { return s; }, get won() { return won; }, get lv() { return lv; }, get mode() { return mode; }, get moves() { return moves; }, apply: go, load, undo, restart, count: () => cfg.count(mode), setMode(m) { mode = m; load(0); }, solved: () => cfg.solved(s),
    get view() { return { SW, SH, side, z, ox, oy, cssK }; }, toScreen: (x, y) => [(ox + x * z) * cssK, (oy + y * z) * cssK] };
  return { go, get s() { return s; } };
}
function wrapT(ctx, s, maxW) { const out = []; let cur = ''; for (const w of String(s).split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; }
function arrow(ctx, r, ch, on) { ctx.globalAlpha = on ? 1 : 0.3; if (on) panel(ctx, r[0], r[1] + 2.5, r[2], r[3], 14, 'rgba(90,70,160,.14)'); panel(ctx, r[0], r[1], r[2], r[3], 14, '#ece6fb'); { const fs = 20 * clamp(r[3] / 52, 1, 1.35); text(ctx, ch, r[0] + r[2] / 2, r[1] + r[3] / 2 + fs * 0.35, fs, '#6c58bf', 'center', 900); } ctx.globalAlpha = 1; }
function btn(ctx, r, label, on, bg, fg) { ctx.globalAlpha = on ? 1 : 0.45; if (on) panel(ctx, r[0], r[1] + 2.5, r[2], r[3], r[3] / 2, 'rgba(90,70,160,.16)'); panel(ctx, r[0], r[1], r[2], r[3], r[3] / 2, bg); { const fs = 15.5 * clamp(r[3] / 56, 1, 1.35); text(ctx, label, r[0] + r[2] / 2, r[1] + r[3] / 2 + fs * 0.36, fs, fg, 'center', 800); } ctx.globalAlpha = 1; }
