// Khung game treo máy / quản lý: lưu tự động, tiến trình khi vắng mặt, chạy nền khi chuyển tab, giao diện nút vẽ trên canvas (immediate-mode).
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL, bong, baked, vignette, glow, shadow } from './kit.js';
import { wideCanvas, wpointer } from './wide.js';
export { Hub, T, $, text, panel, rand, irand, pick, clamp, shuffle, FONT, EMOJI, PAL, bong, baked, vignette, glow, shadow };
// Định dạng số lớn: 1.2K, 3.4M, 5.6B, 7.8T, rồi aa, ab…
export function big(n) { n = Math.floor(n); if (n < 1e4) return String(n); const u = ['K', 'M', 'B', 'T']; let i = -1; while (n >= 1000 && i < 30) { n /= 1000; i++; } const suf = i < 4 ? u[i] : String.fromCharCode(97 + Math.floor((i - 4) / 26)) + String.fromCharCode(97 + (i - 4) % 26); return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + suf; }
export function dur(s) { s = Math.max(0, Math.ceil(s)); if (s < 60) return s + 's'; if (s < 3600) return Math.floor(s / 60) + 'm' + (s % 60 ? ' ' + (s % 60) + 's' : ''); return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm'; }
/* cfg: { W, H, version, init() -> st, tick(st, dt, api) (logic thuần, gọi cả khi offline theo từng khúc ≤ 1 s), draw(ctx, st, ui, api),
          click?(id, st, ui, api), down?(x, y, st, ui, api), move?, up?, key?(code, st, ui, api), score?(st) -> điểm lưu bảng xếp hạng, offlineMax? (giây, mặc định 8h),
          offlineMsg?(st, secs, before) -> chuỗi, frame?(dt, st, ui, api) (hiệu ứng chỉ khi đang xem) } */
export function idle(cfg) {
  const W = cfg.W, H = cfg.H, C = cfg.center ? centerCanvas(W, H, cfg.center, cfg.side) : cfg.wide ? wideCanvas(W, H, Object.assign({ info: () => (cfg.info ? cfg.info(st, ui, api) : idleInfo(st)) }, cfg.wide)) : canvas(W, H), P = particles(), ui = { t: 0, tab: 0 };
  let st = load(), btns = [], started = false, last = Date.now(), dirty = 0;
  function load() { const s = Hub.load(); if (s && s.v === cfg.version && s.st) return s.st; return cfg.init(); }
  function save() { st.savedAt = Date.now(); Hub.save({ v: cfg.version, st }); if (cfg.score) { const sc = Math.floor(cfg.score(st)); if (sc > (st._best || 0)) { st._best = sc; Hub.saveScore(sc); } } }
  function run(secs) { secs = Math.min(secs, cfg.offlineMax || 8 * 3600); const step = secs > 600 ? secs / 600 : 1; let left = secs; while (left > 0) { const d = Math.min(step, left); cfg.tick(st, d, api); left -= d; } }
  function catchUp(show) { const now = Date.now(), away = (now - (st.savedAt || now)) / 1000; if (away > 5) { const before = structuredClone(st); run(away); if (show && away > 30 && cfg.offlineMsg) { const m = cfg.offlineMsg(st, Math.min(away, cfg.offlineMax || 8 * 3600), before); if (m) ui.welcome = { msg: m, t: 0 }; } } st.savedAt = now; last = performance.now(); }
  const api = { P, W, H, ui, save, get st() { return st; },
    btn(id, x, y, w, h, label, o = {}) { btns.push({ id, x, y, w, h, o }); if (o.hidden) return; const c = ctx(), r = o.r ?? Math.min(14, h / 2), pr = ui.press && ui.press.id === id && ui.press.t > 0 ? 1.5 : 0; c.globalAlpha = o.disabled ? 0.45 : 1;
      if (!o.flat && (o.bg || '#')[0] === '#') { c.fillStyle = 'rgba(10,6,30,.28)'; c.beginPath(); c.roundRect(x, y + 3, w, h, r); c.fill(); } y += pr; panel(c, x, y, w, h, r, o.bg || '#6c58bf');
      if (!o.flat && (o.bg || '#6c58bf')[0] === '#') { c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.roundRect(x + 2, y + 2, w - 4, Math.min(h * 0.45, 22), [Math.max(0, r - 2), Math.max(0, r - 2), 4, 4]); c.fill(); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1; c.beginPath(); c.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r); c.stroke(); } if (o.ring) { ctx().strokeStyle = o.ring; ctx().lineWidth = 3; ctx().beginPath(); ctx().roundRect(x + 1.5, y + 1.5, w - 3, h - 3, o.r ?? Math.min(14, h / 2)); ctx().stroke(); }
      if (label) { const lines = String(label).split('\n'); lines.forEach((l, i) => text(ctx(), l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * (o.size || 13) * 1.2 + (o.size || 13) * 0.36, i ? (o.size || 13) * 0.85 : o.size || 13, o.fg || '#fff', 'center', i ? 700 : 800)); } ctx().globalAlpha = 1; },
    reset() { Hub.clearSave(); st = cfg.init(); save(); },
    toast: (m) => Hub.toast(m), sound: Hub.sound };
  const ctx = () => C.ctx;
  (cfg.wide || cfg.center ? (h) => wpointer(C, h) : (h) => pointer(C.cv, W, H, h))({
    down(x, y) { if (Hub.paused) return; if (!started) { started = true; Hub.started(); }
      if (ui.welcome) { ui.welcome = null; Hub.sound.play('click'); return; }
      for (let pad = 0, TP = Hub.isTouch ? 7 : 0; pad <= TP; pad += TP || 1) for (let i = btns.length - 1; i >= 0; i--) { const b = btns[i]; if (x >= b.x - pad && y >= b.y - pad && x <= b.x + b.w + pad && y <= b.y + b.h + pad) { /* [w27] cảm ứng: chạm hụt mép nút ≤ 7 đơn vị vẫn nhận (vùng chạm ≥ 48 px) */ if (b.o.disabled) { Hub.sound.play('error'); return; } ui.press = { id: b.id, t: 0.12 }; if (cfg.click) cfg.click(b.id, st, ui, api, x, y); dirty++; return; } }
      if (cfg.down) cfg.down(x, y, st, ui, api); },
    move(x, y, d) { if (cfg.move) cfg.move(x, y, d, st, ui, api); },
    up(x, y) { if (cfg.up) cfg.up(x, y, st, ui, api); }
  });
  keys((c) => { if (Hub.paused) return; if (ui.welcome && (c === 'Enter' || c === 'Space' || c === 'Escape')) { ui.welcome = null; return; } if (cfg.key) cfg.key(c, st, ui, api); });
  Hub.idle = true; // tiếp tục chạy khi chuyển tab
  catchUp(true);
  Hub.on('restart', () => { /* game treo máy: nút chơi lại không xóa tiến độ */ Hub.toast(T('Tiến độ được lưu tự động – muốn chơi lại từ đầu hãy vào Cài đặt trong game', 'Progress saves automatically – to start over use the in-game settings')); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else catchUp(false); });
  addEventListener('pagehide', save);
  // chạy nền khi tab ẩn (requestAnimationFrame dừng)
  setInterval(() => { if (!document.hidden) return; const now = performance.now(), d = Math.min(900, (now - last) / 1000); last = now; run(d); }, 1000);
  setInterval(save, 5000);
  Hub.loop((dt) => { last = performance.now(); ui.t += dt; if (ui.press) ui.press.t -= dt; P.update(dt); cfg.tick(st, dt, api); if (cfg.frame) cfg.frame(dt, st, ui, api); if (ui.welcome) ui.welcome.t += dt; },
    (C.wrap || ((f) => f))(() => { btns = []; const c = ctx(); cfg.draw(c, st, ui, api); P.draw(c);
      if (ui.welcome) { c.fillStyle = 'rgba(53,45,92,.55)'; c.fillRect(0, 0, W, H); panel(c, 30, H / 2 - 90, W - 60, 180, 20, '#fff'); text(c, T('Chào mừng trở lại! 👋', 'Welcome back! 👋'), W / 2, H / 2 - 48, 19, '#352d5c', 'center', 900);
        String(ui.welcome.msg).split('\n').forEach((l, i) => text(c, l, W / 2, H / 2 - 10 + i * 22, 14, '#655e85', 'center', 700)); text(c, T('Chạm để tiếp tục', 'Tap to continue'), W / 2, H / 2 + 70, 12, '#6c58bf', 'center', 800); } }), 60).start();
  window.__t = { get st() { return st; }, set st(v) { st = v; }, api, ui, save, run, click: (id) => cfg.click && cfg.click(id, st, ui, api), get btns() { return btns; } };
  return api;
}
// [w20] Màn hình ngang/rộng cho game thiết kế dọc có nhiều màn khác nhau: khung W×H giữ ở giữa (to hết chiều cao), hai bên vẽ nền mở rộng side(ctx, FW, H, OX)
function centerCanvas(W, H, max, side) {
  const cv = $('cv'), ctx = cv.getContext('2d'), box = cv.parentElement, v = { FW: W, OX: 0, k: 1 }; let last = '';
  function fit() { const bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return;
    const FW = Math.max(W, Math.min(max, Math.round(H * bw / bh / 2) * 2)), s = Math.min(bw / FW, bh / H), cw = Math.floor(FW * s), ch = Math.floor(H * s);
    let dpr = Math.min(devicePixelRatio || 1, 2); if (cw * ch * dpr * dpr > 4.2e6) dpr = Math.max(1, Math.sqrt(4.2e6 / (cw * ch)));
    const key = cw + 'x' + ch + '@' + dpr; if (key === last) return; last = key;
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); v.k = s * dpr; v.FW = FW; v.OX = (FW - W) / 2; }
  if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(fit)).observe(box); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 200)); fit();
  return { cv, W, H, view: v, get ctx() { return ctx; }, get wide() { return v.OX > 0; },
    at(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * v.FW - v.OX, (e.clientY - r.top) / r.height * H]; },
    wrap: (fn) => () => { ctx.setTransform(v.k, 0, 0, v.k, 0, 0); if (v.OX > 0 && side) side(ctx, v.FW, H, v.OX); ctx.setTransform(v.k, 0, 0, v.k, Math.round(v.OX * v.k), 0); fn(); } };
}
// [w20] thẻ thông tin mặc định cho cột bên (màn hình ngang): tên game, kỷ lục, xu/sao nếu có, mô tả ngắn
function idleInfo(st) { if (!st) return null; const m = Hub.meta || {}, sc = st._best || 0, stats = [[T('Kỷ lục', 'Best'), big(sc)]];
  if (typeof st.coins === 'number') stats.push([T('Xu', 'Coins'), big(st.coins)]); if (typeof st.stars === 'number' && st.stars > 0) stats.push([T('Sao', 'Stars'), big(st.stars)]); else if (typeof st.lv === 'number') stats.push([T('Cấp', 'Level'), st.lv]);
  return { title: m.name && m.name !== Hub.slug ? T(m.name, m.name_en || m.name) : '', stats: stats.slice(0, 3), hint: T(m.desc || '', m.desc_en || m.desc || '') }; }
