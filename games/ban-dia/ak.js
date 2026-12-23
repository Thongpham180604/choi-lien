// Bộ công cụ arcade dùng chung (mỗi game giữ một bản sao để chạy độc lập): khung vẽ sắc nét co giãn theo màn hình,
// nút bấm vẽ trên canvas (chuột / chạm / bàn phím / tay cầm), hạt hiệu ứng, rung màn hình, âm thanh tự tạo, hồ sơ dài hạn.
export const Hub = window.Hub;
export const T = (vi, en) => Hub.t(vi, en);
export const FONT = '"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
// ---------- Tự cân hiệu năng (w20): độ nét tối đa DPR 2; nếu máy không giữ nổi ~33 khung/giây liên tục thì hạ dần (2 → 1.5 → 1.25) ----------
export const GOV = { cap: 2, subs: [] };
(function () { let last = 0, slow = 0, good = 0; const tick = (now) => { requestAnimationFrame(tick); const dt = last ? (now - last) / 1000 : 0; last = now; if (!dt || dt > 0.25 || document.hidden || (window.Hub && window.Hub.paused)) return; if (dt > 0.03) slow += dt; else good += dt; if (good > 5) { slow = Math.max(0, slow - 1); good = 0; } if (slow > 2.5 && GOV.cap > 1.25 && (window.devicePixelRatio || 1) > 1.3) { GOV.cap = GOV.cap > 1.75 ? 1.5 : 1.25; slow = 0; good = 0; for (const f of GOV.subs) try { f(); } catch (e) { /* */ } } }; requestAnimationFrame(tick); })();
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(+r || 0, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
export const rand = (a, b) => a + Math.random() * (b - a);
export const irand = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export const ease = {
  out: (t) => 1 - Math.pow(1 - t, 3), in: (t) => t * t * t, inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  elastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1)
};
export function fmt(n) { n = Math.round(n); return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(n); }
export function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function hsl(h, s, l, a = 1) { return 'hsla(' + h + ',' + s + '%,' + l + '%,' + a + ')'; }

// ---------- Khung vẽ: lấp đầy vùng chơi, cạnh ngắn = base đơn vị logic ----------
export function stage(opt = {}) {
  const cv = document.getElementById('cv'), box = cv.parentElement, ctx = cv.getContext('2d');
  const base = opt.base || 420;
  const S = { cv, ctx, W: base, H: base, k: 1, dpr: 1, t: 0, ui: [], _ui: [], anim: {}, focus: -1, kbd: false, hover: null, press: null, onResize: null, nav: true };
  function resize() {
    const bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return;
    const dpr = Math.min(window.devicePixelRatio || 1, opt.maxDpr || 2, GOV.cap);
    let k = Math.min(bw, bh) / base;
    if (opt.minW) k = Math.min(k, bw / opt.minW); if (opt.minH) k = Math.min(k, bh / opt.minH);
    S.W = bw / k; S.H = bh / k; S.k = k; S.dpr = dpr;
    if (opt.maxAspect && S.W / S.H > opt.maxAspect) S.W = S.H * opt.maxAspect;
    if (opt.minAspect && S.W / S.H < opt.minAspect) S.H = S.W / opt.minAspect;
    const cw = Math.round(S.W * k), ch = Math.round(S.H * k);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    S.onResize && S.onResize(S);
  }
  S.resize = resize; GOV.subs.push(resize); window.__ak = S; // để công cụ kiểm thử đo vị trí nút vẽ trên canvas
  if (window.ResizeObserver) new ResizeObserver(resize).observe(box);
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));
  resize();
  S.begin = function () { ctx.setTransform(S.k * S.dpr, 0, 0, S.k * S.dpr, 0, 0); S._ui = S.ui; S.ui = []; };
  // chạm/chuột (nhiều điểm) → toạ độ logic
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * S.W, (e.clientY - r.top) / r.height * S.H]; };
  // nút trúng thật (trong hình) được ưu tiên; nếu chỉ trúng phần vùng chạm nới rộng thì chọn nút có mép gần ngón tay nhất
  const hitUI = (x, y) => { let best = null, bd = 1e9; for (let i = S._ui.length - 1; i >= 0; i--) { const b = S._ui[i]; if (b.disabled) continue; const dx = Math.max(b.x - x, 0, x - b.x - b.w), dy = Math.max(b.y - y, 0, y - b.y - b.h), p = b.pad || 0; if (dx > p || dy > p) continue; const d = Math.hypot(dx, dy); if (d === 0) return b; if (d < bd) { bd = d; best = b; } } return best; };
  S.handlers = {}; const ptrs = new Map();
  cv.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return; e.preventDefault(); S.kbd = false;
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ }
    const [x, y] = at(e), b = hitUI(x, y);
    if (b) { ptrs.set(e.pointerId, { ui: b.id, x0: x, y0: y }); S.press = b.id; return; }
    ptrs.set(e.pointerId, { x0: x, y0: y, t0: performance.now() });
    if (!Hub.paused) S.handlers.down && S.handlers.down(x, y, e.pointerId, e);
  });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = at(e), p = ptrs.get(e.pointerId);
    if (e.pointerType === 'mouse') { const b = hitUI(x, y); S.hover = b ? b.id : null; cv.style.cursor = b ? 'pointer' : (S.cursor || ''); }
    if (p && !p.ui && !Hub.paused) S.handlers.move && S.handlers.move(x, y, e.pointerId, e);
    else if (!p && e.pointerType === 'mouse') S.handlers.hover && S.handlers.hover(x, y);
  });
  const up = (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId);
    const [x, y] = at(e);
    if (p.ui) { // nhả tay: chấp nhận cả khi ngón tay trượt nhẹ khỏi nút (tránh phải bấm nhiều lần trên điện thoại)
      S.press = null; if (e.type !== 'pointerup') return;
      const b = S._ui.find((q) => q.id === p.ui && !q.disabled), sl = 18;
      if (b && ((x >= b.x - (b.pad || 0) - sl && x <= b.x + b.w + (b.pad || 0) + sl && y >= b.y - (b.pad || 0) - sl && y <= b.y + b.h + (b.pad || 0) + sl) || Math.hypot(x - p.x0, y - p.y0) < 14)) { tap(); b.on && b.on(); }
      return; }
    S.handlers.up && S.handlers.up(x, y, e.pointerId, e, p);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  // bàn phím: bắt trước Hub (capture) để biết phím nào thật sự bấm; mũi tên/Tab/Enter điều hướng nút khi S.nav
  S.held = new Set(); let lastKey = 0;
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    lastKey = performance.now();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    S.held.add(e.code);
    if (Hub.paused || document.querySelector('.hub-ov')) return;
    if (S.nav && navKey(e.code)) return;
    S.handlers.key && S.handlers.key(e.code, e);
  }, true);
  addEventListener('keyup', (e) => { S.held.delete(e.code); S.handlers.keyup && S.handlers.keyup(e.code, e); }, true);
  addEventListener('blur', () => S.held.clear());
  // tay cầm qua Hub (bỏ qua nếu vừa có phím thật)
  Hub.input.onDir((d) => { if (performance.now() - lastKey < 60) return; S.kbd = true; if (S.nav && navKey({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[d])) return; S.handlers.pad && S.handlers.pad(d); });
  Hub.input.onAction((a) => { if (performance.now() - lastKey < 60) return; if (S.nav && a === 'a' && navKey('Enter')) return; S.handlers.pad && S.handlers.pad(a); });
  function focusables() { return S._ui.filter((b) => !b.disabled && b.focus !== false); }
  function navKey(code) {
    const f = focusables(); if (!f.length) return false;
    const cur = f.findIndex((b) => b.id === S.focusId);
    if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') {
      const b = cur >= 0 && S.kbd ? f[cur] : f.find((x) => x.def) || null; if (!b) return false; tap(); b.on && b.on(); return true;
    }
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], Tab: [1, 0] }[code];
    if (!dir) return false;
    S.kbd = true;
    if (cur < 0) { S.focusId = (f.find((x) => x.def) || f[0]).id; return true; }
    if (code === 'Tab') { S.focusId = f[(cur + 1) % f.length].id; return true; }
    const a = f[cur], ax = a.x + a.w / 2, ay = a.y + a.h / 2; let best = null, bd = 1e9;
    for (const b of f) { if (b === a) continue; const dx = b.x + b.w / 2 - ax, dy = b.y + b.h / 2 - ay, along = dx * dir[0] + dy * dir[1]; if (along <= 4) continue; const d = along + Math.abs(dx * dir[1] + dy * dir[0]) * 2.5; if (d < bd) { bd = d; best = b; } }
    if (best) S.focusId = best.id; return true;
  }
  S.navKey = navKey;
  // ---------- vẽ ----------
  S.text = function (s, x, y, o = {}) {
    const size = o.size || 16; ctx.font = (o.weight || 800) + ' ' + size + 'px ' + FONT;
    if (o.maxW) { const w = ctx.measureText(s).width; if (w > o.maxW) ctx.font = (o.weight || 800) + ' ' + Math.max(8, size * o.maxW / w) + 'px ' + FONT; }
    ctx.textAlign = o.align || 'center'; ctx.textBaseline = o.base || 'middle';
    if (o.shadow) { ctx.fillStyle = o.shadow; ctx.fillText(s, x, y + (o.sy || Math.max(1.5, size * 0.08))); }
    if (o.stroke) { ctx.lineJoin = 'round'; ctx.strokeStyle = o.stroke; ctx.lineWidth = o.sw || Math.max(2, size * 0.18); ctx.strokeText(s, x, y); }
    ctx.fillStyle = o.color || '#fff'; ctx.fillText(s, x, y);
  };
  S.rr = function (x, y, w, h, r, fill, stroke, lw) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); } };
  S.panel = function (x, y, w, h, o = {}) {
    const r = o.r ?? 18;
    ctx.save(); ctx.shadowColor = o.shadow || 'rgba(0,0,0,.35)'; ctx.shadowBlur = o.blur ?? 24; ctx.shadowOffsetY = o.oy ?? 8;
    S.rr(x, y, w, h, r, o.fill || 'rgba(18,16,36,.86)'); ctx.restore();
    if (o.line !== false) S.rr(x + 0.5, y + 0.5, w - 1, h - 1, r, null, o.line || 'rgba(255,255,255,.12)', 1);
  };
  // nút: { id, x, y, w, h, label, sub, color, ink, on, disabled, def, icon(ctx,cx,cy,s), r, size, sel }
  S.btn = function (b) {
    b.pad = b.pad ?? Math.max(4, (52 / S.k - Math.min(b.w, b.h)) / 2); S.ui.push(b); // [w27] vùng chạm ≥ ~52 px CSS dù nút vẽ nhỏ hơn
    const a = S.anim[b.id] || (S.anim[b.id] = { p: 0, h: 0 });
    const pressed = S.press === b.id, hov = S.hover === b.id || (S.kbd && S.focusId === b.id);
    a.p += ((pressed ? 1 : 0) - a.p) * 0.4; a.h += ((hov ? 1 : 0) - a.h) * 0.25;
    const sc = 1 - a.p * 0.05 + a.h * 0.03, cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = b.r ?? Math.min(16, b.h / 2);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
    if (b.disabled) ctx.globalAlpha = 0.45;
    const col = b.color || '#7a63ff', depth = b.flat ? 0 : Math.max(3, b.h * 0.08) * (1 - a.p);
    if (!b.flat) { ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4; S.rr(b.x, b.y + 3, b.w, b.h, r, shade(col, -0.35)); ctx.shadowColor = 'transparent'; }
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, shade(col, 0.18)); g.addColorStop(1, col);
    S.rr(b.x, b.y + 3 - depth, b.w, b.h, r, g);
    if (!b.flat) { ctx.save(); ctx.beginPath(); ctx.roundRect(b.x, b.y + 3 - depth, b.w, b.h, r); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(b.x, b.y + 3 - depth, b.w, b.h * 0.45); ctx.restore(); }
    if (b.sel) S.rr(b.x - 3, b.y - depth, b.w + 6, b.h + 6, r + 3, null, b.selColor || '#ffd45c', 3);
    if (S.kbd && S.focusId === b.id) S.rr(b.x - 5, b.y - 2 - depth, b.w + 10, b.h + 10, r + 5, null, '#fff', 2.5);
    const ink = b.ink || '#fff', yy = b.y + 3 - depth + b.h / 2;
    let tx = cx;
    if (b.icon) { const s = Math.min(b.h * 0.5, 26); if (b.label) { b.icon(ctx, b.x + (b.iconX || b.h * 0.55), yy, s); tx = cx + s * 0.45; } else b.icon(ctx, cx, yy, s); }
    if (b.label) S.text(b.label, tx, b.sub ? yy - b.h * 0.13 : yy + 1, { size: b.size || Math.min(20, b.h * 0.38), color: ink, maxW: b.w - (b.icon ? b.h * 0.9 : 0) - 14, weight: 900 });
    if (b.sub) S.text(b.sub, tx, yy + b.h * 0.22, { size: b.subSize || Math.min(13, b.h * 0.24), color: b.subInk || 'rgba(255,255,255,.8)', maxW: b.w - 14, weight: 700 });
    ctx.restore();
    return b;
  };
  return S;
}
export function shade(hex, f) {
  if (hex[0] !== '#') return hex; let n = parseInt(hex.length === 4 ? hex.slice(1).split('').map((c) => c + c).join('') : hex.slice(1, 7), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
}
function tap() { sfx.click(); Hub.vibrate && Hub.vibrate(6); }

// ---------- Vòng lặp khung hình (dt biến thiên, hỗ trợ 120 Hz) + hiệu ứng rung/khựng/chậm ----------
export function run(S, update, render) {
  const fx = S.fx = { shake: 0, sx: 0, sy: 0, stop: 0, slow: 1, slowT: 0, flash: 0, flashC: '#fff' };
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (!Hub.paused) {
      S.t += dt;
      if (fx.stop > 0) { fx.stop -= dt; dt = 0; }
      if (fx.slowT > 0) { fx.slowT -= dt; dt *= fx.slow; } else fx.slow = 1;
      fx.shake = Math.max(0, fx.shake - dt * 3.2);
      const m = Hub.reducedMotion ? 0.2 : 1, s = fx.shake * fx.shake * 18 * m;
      fx.sx = (Math.random() * 2 - 1) * s; fx.sy = (Math.random() * 2 - 1) * s;
      fx.flash = Math.max(0, fx.flash - dt * 3);
      update(dt);
    }
    S.begin();
    render(S.ctx);
    if (fx.flash > 0) { S.ctx.fillStyle = fx.flashC; S.ctx.globalAlpha = fx.flash * 0.6; S.ctx.fillRect(0, 0, S.W, S.H); S.ctx.globalAlpha = 1; }
  }
  requestAnimationFrame(frame);
  return fx;
}
export function shake(S, a) { S.fx.shake = Math.min(1, Math.max(S.fx.shake, a)); }
export function hitstop(S, s) { S.fx.stop = Math.max(S.fx.stop, s); }
export function slowmo(S, f, s) { S.fx.slow = f; S.fx.slowT = s; }
export function flash(S, c, a = 1) { S.fx.flashC = c; S.fx.flash = a; }

// ---------- Hạt hiệu ứng ----------
export function particles(max = 500) {
  let ps = [];
  const P = {
    list: () => ps,
    add(p) { ps.push(Object.assign({ t: 0, life: 0.6, vx: 0, vy: 0, g: 0, drag: 0, r: 3, rot: 0, vr: 0, shape: 'c', c: '#fff', fade: 1, grow: 0 }, p)); if (ps.length > max) ps.splice(0, ps.length - max); },
    burst(x, y, c, n = 12, sp = 160, o = {}) {
      if (Hub.reducedMotion) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) { const a = o.a != null ? o.a + (Math.random() - 0.5) * (o.spread || 1) : Math.random() * TAU, s = sp * (0.35 + Math.random() * 0.75); P.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: o.g ?? 380, drag: o.drag ?? 1.2, life: (o.life || 0.6) * (0.6 + Math.random() * 0.7), r: (o.r || 3) * (0.6 + Math.random() * 0.8), c: Array.isArray(c) ? pick(c) : c, shape: o.shape || 'c', rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, glow: o.glow }); }
    },
    ring(x, y, c, r = 30, life = 0.4, lw = 4) { P.add({ x, y, shape: 'ring', c, r: 4, R: r, life, lw }); },
    text(x, y, s, c = '#fff', size = 20, o = {}) { P.add({ x, y, vy: o.vy ?? -60, drag: 2, life: o.life || 0.9, shape: 'txt', s, c, size, stroke: o.stroke ?? 'rgba(0,0,0,.55)' }); },
    update(dt) {
      for (const p of ps) { p.t += dt; const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
      if (ps.some((p) => p.t >= p.life)) ps = ps.filter((p) => p.t < p.life);
    },
    draw(ctx) {
      for (const p of ps) {
        const k = p.t / p.life, a = p.fade ? 1 - k : 1;
        ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = p.c;
        if (p.shape === 'txt') {
          const sc = k < 0.15 ? ease.back(k / 0.15) : 1;
          ctx.save(); ctx.translate(p.x, p.y); ctx.scale(sc, sc);
          ctx.font = '900 ' + p.size + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          if (p.stroke) { ctx.lineJoin = 'round'; ctx.strokeStyle = p.stroke; ctx.lineWidth = p.size * 0.22; ctx.strokeText(p.s, 0, 0); }
          ctx.fillText(p.s, 0, 0); ctx.restore();
        } else if (p.shape === 'ring') { ctx.strokeStyle = p.c; ctx.lineWidth = p.lw * (1 - k); ctx.beginPath(); ctx.arc(p.x, p.y, p.r + (p.R - p.r) * ease.out(k), 0, TAU); ctx.stroke(); }
        else if (p.shape === 's') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); const r = p.r * (1 - k * 0.5); ctx.fillRect(-r, -r * 0.6, r * 2, r * 1.2); ctx.restore(); }
        else if (p.shape === 'line') { ctx.strokeStyle = p.c; ctx.lineWidth = p.r; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.3, p.r * (1 - k * 0.6 + p.grow * k)), 0, TAU); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    },
    clear() { ps = []; }
  };
  return P;
}

// ---------- Âm thanh tự tạo (tôn trọng cài đặt tắt tiếng / âm lượng hiệu ứng của cổng game) ----------
let AC = null, OUT = null, NB = null;
function audio() {
  try {
    const st = Hub.settings; if (st.muted && st.muted[Hub.slug]) return null;
    if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); OUT = AC.createGain(); const comp = AC.createDynamicsCompressor(); OUT.connect(comp); comp.connect(AC.destination); const len = AC.sampleRate; NB = AC.createBuffer(1, len, AC.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; }
    if (AC.state === 'suspended') AC.resume();
    OUT.gain.value = (st.sfx == null ? 1 : st.sfx) * 0.8;
    return document.hidden ? null : AC;
  } catch (e) { return null; }
}
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => audio(), { capture: true, passive: true }));
export function tone(f, d = 0.1, type = 'sine', v = 0.2, to = null, delay = 0) {
  const a = audio(); if (!a) return; const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + d);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g); g.connect(OUT); o.start(t0); o.stop(t0 + d + 0.03);
}
export function noise(d = 0.2, v = 0.3, o = {}) {
  const a = audio(); if (!a) return; const t0 = a.currentTime + (o.delay || 0), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = NB; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t0); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + d); f.Q.value = o.q || 1;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + (o.att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  s.connect(f); f.connect(g); g.connect(OUT); s.start(t0, Math.random() * 0.5); s.stop(t0 + d + 0.05);
}
export const sfx = {
  click() { tone(880, 0.05, 'triangle', 0.12, 1200); },
  whoosh(p = 1) { noise(0.18, 0.25, { f: 600 * p, to: 2600 * p, q: 0.8 }); },
  thud(p = 1) { tone(140 * p, 0.16, 'sine', 0.5, 50); noise(0.08, 0.25, { f: 400, type: 'lowpass' }); },
  hit(p = 1) { noise(0.07, 0.4, { f: 2200 * p, q: 2 }); tone(300 * p, 0.08, 'square', 0.12, 120); },
  clang(p = 1) { [1, 2.76, 5.4].forEach((m, i) => tone(520 * p * m, 0.5 / (i + 1), 'sine', 0.18 / (i + 1))); noise(0.05, 0.3, { f: 5000, q: 3 }); },
  pop(p = 1) { tone(500 * p, 0.09, 'sine', 0.3, 1100 * p); },
  coin(p = 1) { tone(988 * p, 0.07, 'square', 0.1); tone(1319 * p, 0.18, 'square', 0.1, null, 0.06); },
  good(n = 0) { const f = 523 * Math.pow(2, Math.min(n, 12) / 12); tone(f, 0.12, 'triangle', 0.22); tone(f * 1.5, 0.16, 'sine', 0.12, null, 0.04); },
  bad() { tone(220, 0.25, 'sawtooth', 0.15, 110); noise(0.15, 0.2, { f: 300, type: 'lowpass' }); },
  boom() { noise(0.7, 0.7, { f: 900, to: 80, type: 'lowpass' }); tone(90, 0.6, 'sine', 0.6, 30); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.22, null, i * 0.09)); },
  lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.25, 'triangle', 0.22, null, i * 0.13)); },
  tick(p = 1) { tone(1800 * p, 0.03, 'square', 0.08); },
  star(i = 0) { tone(880 * Math.pow(1.26, i), 0.25, 'triangle', 0.22); tone(1760 * Math.pow(1.26, i), 0.2, 'sine', 0.08, null, 0.03); }
};

// ---------- Hình vẽ nhỏ dùng lại ----------
export function star(ctx, x, y, r, fill, stroke) {
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, r * 0.14); ctx.lineJoin = 'round'; ctx.stroke(); }
}
export function stars3(ctx, cx, cy, r, n, gap = 2.3) { for (let i = 0; i < 3; i++) star(ctx, cx + (i - 1) * r * gap, cy - (i === 1 ? r * 0.25 : 0), r, i < n ? '#ffcf4a' : 'rgba(255,255,255,.18)', i < n ? '#b9790d' : null); }
export const icons = {
  play: (c, x, y, s) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - s * 0.3, y - s * 0.4); c.lineTo(x + s * 0.42, y); c.lineTo(x - s * 0.3, y + s * 0.4); c.closePath(); c.fill(); },
  back: (c, x, y, s) => { c.strokeStyle = '#fff'; c.lineWidth = s * 0.16; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x + s * 0.15, y - s * 0.35); c.lineTo(x - s * 0.2, y); c.lineTo(x + s * 0.15, y + s * 0.35); c.stroke(); },
  next: (c, x, y, s) => { c.strokeStyle = '#fff'; c.lineWidth = s * 0.16; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - s * 0.15, y - s * 0.35); c.lineTo(x + s * 0.2, y); c.lineTo(x - s * 0.15, y + s * 0.35); c.stroke(); },
  retry: (c, x, y, s) => { c.strokeStyle = '#fff'; c.lineWidth = s * 0.15; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, s * 0.33, -0.3, 4.4); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x + s * 0.42, y - s * 0.42); c.lineTo(x + s * 0.42, y - s * 0.02); c.lineTo(x + s * 0.04, y - s * 0.2); c.closePath(); c.fill(); },
  home: (c, x, y, s) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - s * 0.42); c.lineTo(x + s * 0.42, y - s * 0.02); c.lineTo(x + s * 0.3, y - s * 0.02); c.lineTo(x + s * 0.3, y + s * 0.38); c.lineTo(x - s * 0.3, y + s * 0.38); c.lineTo(x - s * 0.3, y - s * 0.02); c.lineTo(x - s * 0.42, y - s * 0.02); c.closePath(); c.fill(); },
  lock: (c, x, y, s) => { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = s * 0.12; c.beginPath(); c.arc(x, y - s * 0.08, s * 0.2, Math.PI, 0); c.stroke(); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x - s * 0.3, y - s * 0.08, s * 0.6, s * 0.42); },
  pause: (c, x, y, s) => { c.fillStyle = '#fff'; c.fillRect(x - s * 0.3, y - s * 0.35, s * 0.2, s * 0.7); c.fillRect(x + s * 0.1, y - s * 0.35, s * 0.2, s * 0.7); }
};

// ---------- Hồ sơ dài hạn: cấp độ (XP) + 3 nhiệm vụ xoay vòng + mở khoá theo cấp ----------
// o = { missions: [{ id, stat, n: [...], vi: 'Làm {n} …', en }], unlocks: [{ lv, vi, en }] }
export function career(o) {
  const ms = o.missions || [], ul = o.unlocks || [], need = (l) => 120 + 70 * (l - 1);
  const d = Object.assign({ xp: 0, lv: 1, tier: {}, act: [] }, Hub.get('career', {}));
  let run = {}, done = new Set();
  const byId = (id) => ms.find((m) => m.id === id);
  const target = (m) => { const t = d.tier[m.id] || 0, n = m.n; return t < n.length ? n[t] : Math.round(n[n.length - 1] * Math.pow(1.5, t - n.length + 1)); };
  const label = (m) => T(m.vi, m.en).replace('{n}', fmt(target(m)));
  function fill() { d.act = d.act.filter(byId); const pool = ms.filter((m) => !d.act.includes(m.id)); while (d.act.length < Math.min(3, ms.length) && pool.length) d.act.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id); }
  fill(); const save = () => Hub.set('career', d); save();
  function check() { for (const id of d.act) { const m = byId(id); if (done.has(id) || (run[m.stat] || 0) < target(m)) continue; done.add(id); Hub.toast('✓ ' + T('Nhiệm vụ: ', 'Mission: ') + label(m)); sfx.coin(); } }
  const api = {
    get lv() { return d.lv; }, get xp() { return d.xp; }, need, get run() { return run; },
    has: (lv) => d.lv >= lv,
    begin() { run = {}; done = new Set(); },
    add(k, v = 1) { run[k] = (run[k] || 0) + v; check(); },
    max(k, v) { if (v > (run[k] || 0)) { run[k] = v; check(); } },
    end(xp) {
      const lines = []; let gain = Math.max(5, Math.round(xp || 0));
      for (const id of done) { const m = byId(id); gain += 30 + 20 * (d.tier[id] || 0); lines.push('✓ ' + label(m)); d.tier[id] = (d.tier[id] || 0) + 1; d.act = d.act.filter((x) => x !== id); }
      d.xp += gain; const lv0 = d.lv; while (d.xp >= need(d.lv) && d.lv < 99) { d.xp -= need(d.lv); d.lv++; }
      lines.unshift(T('Cấp ', 'Level ') + d.lv + ' · +' + gain + ' XP');
      const fresh = [];
      if (d.lv > lv0) { lines.unshift('⬆ ' + T('Lên cấp ', 'Level up: ') + d.lv + '!'); for (const u of ul) if (u.lv > lv0 && u.lv <= d.lv) { fresh.push(u); lines.push('🔓 ' + T(u.vi, u.en)); Hub.toast('🔓 ' + T(u.vi, u.en), 3200); } }
      fill(); save(); done = new Set(); api.fresh = fresh; return lines;
    },
    nextUnlock() { return ul.find((u) => u.lv > d.lv); },
    // thẻ hồ sơ vẽ trên canvas; trả về chiều cao
    draw(S, x, y, w, o = {}) {
      const ctx = S.ctx, rows = d.act.length, nu = api.nextUnlock(), h = 50 + rows * 22 + (nu ? 20 : 0);
      S.panel(x, y, w, h, { r: 16, fill: o.fill || 'rgba(14,12,30,.78)', blur: 14, oy: 4 });
      S.rr(x + 10, y + 10, 58, 24, 12, o.acc || '#7a63ff'); S.text(T('Cấp ', 'Lv ') + d.lv, x + 39, y + 22.5, { size: 12, weight: 900 });
      S.rr(x + 78, y + 18, w - 90, 8, 4, 'rgba(255,255,255,.14)'); S.rr(x + 78, y + 18, Math.max(8, (w - 90) * d.xp / need(d.lv)), 8, 4, '#ffcf4a');
      S.text(T('Nhiệm vụ', 'Missions'), x + 12, y + 44, { size: 10.5, color: 'rgba(255,255,255,.65)', align: 'left' });
      S.text(d.xp + ' / ' + need(d.lv) + ' XP', x + w - 12, y + 44, { size: 10.5, color: 'rgba(255,255,255,.65)', align: 'right', weight: 700 });
      d.act.forEach((id, i) => {
        const m = byId(id), yy = y + 64 + i * 22, ok = done.has(id), v = Math.min(run[m.stat] || 0, target(m));
        ctx.strokeStyle = ok ? '#3ddc97' : 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x + 12, yy - 7, 13, 13, 3); ctx.stroke();
        if (ok) { ctx.strokeStyle = '#3ddc97'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + 15, yy); ctx.lineTo(x + 18, yy + 3); ctx.lineTo(x + 23, yy - 4); ctx.stroke(); }
        S.text(label(m), x + 32, yy, { size: 11.5, color: ok ? '#3ddc97' : '#fff', align: 'left', weight: 700, maxW: w - 90 });
        if (v && !ok) S.text(fmt(v) + '/' + fmt(target(m)), x + w - 12, yy, { size: 10.5, color: 'rgba(255,255,255,.6)', align: 'right', weight: 700 });
      });
      if (nu) S.text('🔓 ' + T('Cấp ', 'Lv ') + nu.lv + ': ' + T(nu.vi, nu.en), x + w / 2, y + h - 12, { size: 10.5, color: 'rgba(255,255,255,.7)', weight: 700, maxW: w - 20 });
      return h;
    }
  };
  return api;
}

// ---------- Độ khó chung (w21): Dễ thật dễ · Thường công bằng · Khó áp lực thật · Ác mộng cho cao thủ ----------
// spd: tốc độ/nhịp ×, win: cửa sổ canh giờ ×, time: thời gian/thanh giờ ×, n: số lượng/mật độ ×, sc: điểm ×, xp: kinh nghiệm ×, life: mạng/lỗi được phép ±
export const DIFF = [
  { vi: 'Dễ', en: 'Easy', col: '#2f9e6b', spd: 0.8, win: 1.45, time: 1.4, n: 0.75, sc: 0.7, xp: 0.8, life: 1, ramp: 0.6 },
  { vi: 'Thường', en: 'Normal', col: '#3b7dd8', spd: 1, win: 1, time: 1, n: 1, sc: 1, xp: 1, life: 0, ramp: 1 },
  { vi: 'Khó', en: 'Hard', col: '#e0702a', spd: 1.22, win: 0.7, time: 0.78, n: 1.25, sc: 1.5, xp: 1.4, life: 0, ramp: 1.4 },
  { vi: 'Ác mộng', en: 'Nightmare', col: '#c8243f', spd: 1.42, win: 0.52, time: 0.62, n: 1.5, sc: 2.2, xp: 1.9, life: -1, ramp: 1.8 }
];
export function difficulty(key = 'diff') {
  let i = clamp(Hub.get(key, 1) | 0, 0, 3);
  const api = {
    get i() { return i; }, get d() { return DIFF[i]; },
    set(v) { i = clamp(v | 0, 0, 3); Hub.set(key, i); },
    label: (v = i) => T(DIFF[v].vi, DIFF[v].en),
    line: (v = i) => T('Độ khó: ', 'Difficulty: ') + T(DIFF[v].vi, DIFF[v].en) + (DIFF[v].sc !== 1 ? ' · ' + T('điểm ×', 'score ×') + DIFF[v].sc : ''),
    // nút gọn: chạm để đổi vòng Dễ → Thường → Khó → Ác mộng
    btn(S, x, y, w, h = 48, o = {}) { return S.btn({ id: o.id || 'diff', x, y, w, h, r: o.r ?? 14, color: DIFF[i].col, label: api.label(), sub: o.sub ?? T('Độ khó ▸', 'Difficulty ▸'), size: o.size || Math.min(15, h * 0.32), subSize: Math.min(11, h * 0.22), on: () => { api.set((i + 1) % DIFF.length); o.on && o.on(i); } }); },
    // hàng 4 nút
    seg(S, x, y, w, h = 36) { const bw = (w - 18) / 4; DIFF.forEach((D, k) => S.btn({ id: 'df' + k, x: x + k * (bw + 6), y, w: bw, h, r: 11, color: k === i ? D.col : '#34304a', label: T(D.vi, D.en), size: Math.min(13, h * 0.38), sel: k === i, selColor: '#fff', focus: true, on: () => api.set(k) })); return h; }
  };
  return api;
}

// ---------- Màn chơi theo cấp: sao từng màn + màn xa nhất ----------
export function levels(n, key = 'lv') {
  const d = Object.assign({ stars: [], best: [] }, Hub.get(key, {}));
  const api = {
    n, get stars() { return d.stars; },
    total: () => d.stars.reduce((a, b) => a + (b || 0), 0),
    open: (i) => i === 0 || (d.stars[i - 1] || 0) > 0,
    reach: () => { let i = 0; while (i < n - 1 && api.open(i + 1)) i++; return i; },
    get: (i) => d.stars[i] || 0, best: (i) => d.best[i] || 0,
    set(i, s, score, di) { const nw = s > (d.stars[i] || 0); d.stars[i] = Math.max(d.stars[i] || 0, s); if (score != null) d.best[i] = Math.max(d.best[i] || 0, score); if (di != null && s > 0) { d.dc = d.dc || []; d.dc[i] = Math.max(d.dc[i] ?? -1, di); } Hub.set(key, d); return nw; },
    dc: (i) => (d.dc ? d.dc[i] ?? -1 : -1) // độ khó cao nhất đã qua màn (w21)
  };
  return api;
}
// lưới chọn màn (có phân trang) – trả về chiều cao đã dùng
export function levelGrid(S, L, x, y, w, h, sel, onPick, o = {}) {
  const cols = o.cols || Math.max(4, Math.min(8, Math.floor(w / 62))), cell = Math.min(64, (w - (cols - 1) * 8) / cols);
  let rows = Math.max(1, Math.min(o.rows || 3, Math.floor((h + 8) / (cell + 8))));
  if (L.n > cols * rows) rows = Math.max(1, Math.min(rows, Math.floor((h - 32) / (cell + 8))));
  const per = cols * rows, pages = Math.ceil(L.n / per); let pg = S.anim._pg ?? Math.floor(sel / per); pg = clamp(pg, 0, pages - 1); S.anim._pg = pg;
  const gw = cols * cell + (cols - 1) * 8, x0 = x + (w - gw) / 2;
  for (let k = 0; k < per; k++) {
    const i = pg * per + k; if (i >= L.n) break;
    const cx = x0 + (k % cols) * (cell + 8), cy = y + Math.floor(k / cols) * (cell + 8), open = L.open(i), st = L.get(i), boss = o.boss && o.boss(i);
    S.btn({ id: 'lv' + i, x: cx, y: cy, w: cell, h: cell, r: 14, color: !open ? '#3b3852' : boss ? (o.bossColor || '#c2410c') : (o.color || '#4b3fb8'), sel: i === sel, disabled: !open, label: open ? String(i + 1) : '', size: cell * 0.34, icon: open ? null : icons.lock, on: () => onPick(i) });
    if (open) { const c = S.ctx; c.save(); for (let j = 0; j < 3; j++) star(c, cx + cell / 2 + (j - 1) * cell * 0.22, cy + cell * 0.8, cell * 0.09, j < st ? '#ffcf4a' : 'rgba(255,255,255,.25)'); const dc = L.dc ? L.dc(i) : -1; if (dc >= 2) { c.fillStyle = DIFF[dc].col; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(cx + cell - 7, cy + 7, cell * 0.1, 0, TAU); c.fill(); c.stroke(); } c.restore(); }
  }
  if (pages > 1) {
    const by = y + rows * (cell + 8) + 2;
    S.btn({ id: 'pgL', x: x0, y: by, w: 44, h: 36, r: 12, color: '#3b3852', icon: icons.back, disabled: pg === 0, focus: false, on: () => { S.anim._pg = pg - 1; } });
    S.btn({ id: 'pgR', x: x0 + gw - 44, y: by, w: 44, h: 36, r: 12, color: '#3b3852', icon: icons.next, disabled: pg >= pages - 1, focus: false, on: () => { S.anim._pg = pg + 1; } });
    S.text((pg + 1) + ' / ' + pages, x0 + gw / 2, by + 18, { size: 13, color: 'rgba(255,255,255,.7)' });
    return rows * (cell + 8) + 40;
  }
  return rows * (cell + 8);
}
// Thẻ kết quả vẽ trên canvas (màn chiến dịch): sao, điểm, nút Tiếp/Chơi lại/Menu
export function resultCard(S, r, t) {
  const nx = (r.buttons || []).find((b) => b.id === 'r-next'), extra = nx ? 64 : 0;
  const ctx = S.ctx, w = Math.min(360, S.W - 28), lines = r.lines || [], h = 220 + lines.length * 22 + extra, x = (S.W - w) / 2, k = ease.back(clamp(t / 0.45, 0, 1)), y = S.H / 2 - h / 2 + (1 - k) * 60;
  ctx.fillStyle = 'rgba(6,5,16,' + (0.55 * clamp(t / 0.3, 0, 1)) + ')'; ctx.fillRect(0, 0, S.W, S.H);
  ctx.save(); ctx.globalAlpha = clamp(t / 0.25, 0, 1);
  S.panel(x, y, w, h, { r: 22, fill: 'rgba(24,20,48,.96)', line: 'rgba(255,255,255,.14)' });
  S.text(r.title, S.W / 2, y + 34, { size: 24, color: r.won ? '#ffd45c' : '#ff8a8a', weight: 900, maxW: w - 30 });
  if (r.sub) S.text(r.sub, S.W / 2, y + 60, { size: 13, color: 'rgba(255,255,255,.7)', weight: 700, maxW: w - 30 });
  if (r.stars != null) for (let i = 0; i < 3; i++) { const kk = ease.back(clamp((t - 0.35 - i * 0.18) / 0.3, 0, 1)), sx = S.W / 2 + (i - 1) * 50, sy = y + 100 - (i === 1 ? 8 : 0); ctx.save(); ctx.translate(sx, sy); ctx.scale(kk || 0.001, kk || 0.001); star(ctx, 0, 0, 20, 'rgba(255,255,255,.12)'); if (i < r.stars) star(ctx, 0, 0, 20, '#ffcf4a', '#b9790d'); ctx.restore(); }
  S.text(r.score, S.W / 2, y + 142, { size: 30, color: '#fff', weight: 900 });
  lines.forEach((l, i) => S.text(l, S.W / 2, y + 168 + i * 22, { size: 13, color: 'rgba(255,255,255,.78)', weight: 700, maxW: w - 30 }));
  // nút "Màn tiếp" (nếu có) to, nổi bật, chiếm cả hàng trên; các nút còn lại (Chơi lại / Menu) nhỏ hơn ở hàng dưới
  if (nx) S.btn(Object.assign({}, nx, { x: x + 16, y: y + h - 124, w: w - 32, h: 56, r: 16, size: 19, label: /^(Tiếp|Next)$/.test(nx.label) ? T('Màn tiếp', 'Next level') : nx.label, def: true }));
  const by = y + h - 62, bs = (r.buttons || []).filter((b) => b !== nx).map((b) => (nx ? Object.assign({}, b, { def: false }) : b));
  const bw = (w - 32 - (bs.length - 1) * 10) / bs.length;
  bs.forEach((b, i) => S.btn(Object.assign({ x: x + 16 + i * (bw + 10), y: by, w: bw, h: 48, r: 14, size: 15 }, b)));
  ctx.restore();
}
