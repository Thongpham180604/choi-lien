// Bộ công cụ canvas toàn khung dùng chung (mỗi game giữ một bản sao để chạy độc lập).
// Canvas phủ kín khung game, sắc nét theo devicePixelRatio; nút vẽ trên canvas kiểu "immediate mode";
// âm thanh tổng hợp bằng Web Audio theo âm lượng/tắt tiếng của cổng game.
export const Hub = window.Hub;
export const T = (vi, en) => Hub.t(vi, en);
export const EN = () => Hub.lang() === 'en';
export const FONT = '"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
// ---------- Tự cân hiệu năng (w20): độ nét tối đa DPR 2; nếu máy không giữ nổi ~33 khung/giây liên tục thì hạ dần (2 → 1.5 → 1.25) ----------
export const GOV = { cap: 2, subs: [] };
(function () { let last = 0, slow = 0, good = 0; const tick = (now) => { requestAnimationFrame(tick); const dt = last ? (now - last) / 1000 : 0; last = now; if (!dt || dt > 0.25 || document.hidden || (window.Hub && window.Hub.paused)) return; if (dt > 0.03) slow += dt; else good += dt; if (good > 5) { slow = Math.max(0, slow - 1); good = 0; } if (slow > 2.5 && GOV.cap > 1.25 && (window.devicePixelRatio || 1) > 1.3) { GOV.cap = GOV.cap > 1.75 ? 1.5 : 1.25; slow = 0; good = 0; for (const f of GOV.subs) try { f(); } catch (e) { /* */ } } }; requestAnimationFrame(tick); })();
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const irand = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeBack = (t) => { t = clamp(t, 0, 1); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shuffle(a, r = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function fmt(n) { n = Math.round(n); const s = Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : Math.abs(n) >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(n); return s; }
export function hsl(h, s, l, a = 1) { return 'hsla(' + h + ',' + s + '%,' + l + '%,' + a + ')'; }

// ---------- vẽ ----------
export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
export function txt(ctx, s, x, y, size, color, align = 'center', weight = 800, maxW = 0) {
  s = String(s); ctx.font = weight + ' ' + size + 'px ' + FONT; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  if (maxW > 0) { const w = ctx.measureText(s).width; if (w > maxW) ctx.font = weight + ' ' + Math.max(7, size * maxW / w).toFixed(1) + 'px ' + FONT; }
  ctx.fillText(s, x, y);
}
export function wrap(ctx, s, x, y, size, color, maxW, lh = 1.35, align = 'center', weight = 700) {
  ctx.font = weight + ' ' + size + 'px ' + FONT; const words = String(s).split(' '); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  lines.forEach((l, i) => txt(ctx, l, x, y + i * size * lh, size, color, align, weight));
  return lines.length * size * lh;
}
export function shade(hex, amt) { // amt -1..1 tối/sáng
  let c = hex.replace('#', ''); if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  const n = parseInt(c, 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; } else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
}
export function star(ctx, x, y, r, fill, stroke) {
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, r * 0.12); ctx.stroke(); }
}
export function coin(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ffc93c'); g.addColorStop(1, '#d68a00');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(140,80,0,.55)'; ctx.lineWidth = Math.max(1, r * 0.14); ctx.beginPath(); ctx.arc(x, y, r * 0.66, 0, 7); ctx.stroke();
}

// ---------- hạt hiệu ứng ----------
export function particles() {
  let ps = [];
  return {
    get list() { return ps; },
    burst(x, y, color, n = 12, sp = 160, o = {}) {
      if (Hub.reducedMotion) n = Math.min(n, 4);
      for (let i = 0; i < n; i++) { const a = o.ang != null ? o.ang + (Math.random() - 0.5) * (o.spread || 1) : Math.random() * 6.283, s = sp * (0.35 + Math.random() * 0.8); ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up || 0), g: o.g ?? 380, life: (o.life || 0.7) * (0.6 + Math.random() * 0.6), t: 0, c: Array.isArray(color) ? pick(color) : color, r: (o.r || 3) * (0.6 + Math.random() * 0.8), shape: o.shape || 'dot', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, drag: o.drag || 0 }); }
      if (ps.length > 600) ps.splice(0, ps.length - 600);
    },
    text(x, y, s, c, size = 18) { ps.push({ x, y, vx: 0, vy: -55, g: 0, life: 1.0, t: 0, c, s, size, shape: 'text' }); },
    ring(x, y, c, r = 30) { ps.push({ x, y, vx: 0, vy: 0, g: 0, life: 0.45, t: 0, c, r, shape: 'ring' }); },
    update(dt) { for (const p of ps) { p.t += dt; if (p.drag) { p.vx *= Math.exp(-p.drag * dt); p.vy *= Math.exp(-p.drag * dt); } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.rot != null) p.rot += p.vr * dt; } let j = 0; for (let i = 0; i < ps.length; i++) if (ps[i].t < ps[i].life) ps[j++] = ps[i]; ps.length = j; },
    draw(ctx) {
      for (const p of ps) {
        const k = p.t / p.life; ctx.globalAlpha = Math.max(0, 1 - k * k);
        if (p.shape === 'text') { const sc = 1 + 0.25 * Math.max(0, 1 - p.t * 8); ctx.save(); ctx.translate(p.x, p.y); ctx.scale(sc, sc); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.font = '900 ' + p.size + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeText(p.s, 0, 0); ctx.fillStyle = p.c; ctx.fillText(p.s, 0, 0); ctx.restore(); }
        else if (p.shape === 'ring') { ctx.strokeStyle = p.c; ctx.lineWidth = 4 * (1 - k); ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.4 + k * 1.2), 0, 7); ctx.stroke(); }
        else if (p.shape === 'rect') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); ctx.restore(); }
        else if (p.shape === 'petal') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.3, p.r * 0.6, 0, 0, 7); ctx.fill(); ctx.restore(); }
        else { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - k * 0.5), 0, 7); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    },
    clear() { ps = []; }
  };
}

// ---------- âm thanh ----------
let AC = null, OUT = null, MUS = null;
function vol(k) { const s = Hub.settings || {}; const v = s[k]; return v == null ? (k === 'music' ? 0.4 : 0.8) : v; }
export const snd = {
  get ctx() { return AC; },
  init() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return AC; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try { AC = new C(); OUT = AC.createGain(); MUS = AC.createGain(); const comp = AC.createDynamicsCompressor(); OUT.connect(comp); MUS.connect(comp); comp.connect(AC.destination); snd.apply(); } catch (e) { AC = null; }
    return AC;
  },
  apply() { if (!AC) return; const m = Hub.sound.muted; OUT.gain.value = m ? 0 : vol('sfx'); MUS.gain.value = m ? 0 : vol('music') * 1.2; },
  get on() { return AC && !Hub.sound.muted && !document.hidden; },
  get music() { return MUS; },
  now() { return AC ? AC.currentTime : 0; },
  // tone(tần số, thời lượng, {type, vol, at (giây sau), slide, attack, dest, detune, filter})
  tone(f, d = 0.15, o = {}) {
    if (!snd.on) return; const t0 = AC.currentTime + (o.at || 0), osc = AC.createOscillator(), g = AC.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t0); if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t0 + d); if (o.detune) osc.detune.value = o.detune;
    const v = o.vol ?? 0.2, a = o.attack ?? 0.005; g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    let node = osc; if (o.filter) { const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.filter; osc.connect(fl); node = fl; }
    node.connect(g); g.connect(o.dest || OUT); osc.start(t0); osc.stop(t0 + d + 0.05);
  },
  noise(d = 0.2, o = {}) {
    if (!snd.on) return; const t0 = AC.currentTime + (o.at || 0), len = Math.max(1, Math.floor(AC.sampleRate * d)), buf = AC.createBuffer(1, len, AC.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const s = AC.createBufferSource(), g = AC.createGain(), fl = AC.createBiquadFilter(); s.buffer = buf; fl.type = o.ftype || 'lowpass'; fl.frequency.value = o.freq || 3000; if (o.q) fl.Q.value = o.q;
    const v = o.vol ?? 0.2; g.gain.setValueAtTime(o.attack ? 0.0001 : v, t0); if (o.attack) g.gain.linearRampToValueAtTime(v, t0 + o.attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    s.connect(fl); fl.connect(g); g.connect(o.dest || OUT); s.start(t0); s.stop(t0 + d + 0.02);
  },
  click() { snd.tone(880, 0.05, { type: 'triangle', vol: 0.12 }); },
  pop(p = 1) { snd.tone(420 * p, 0.09, { type: 'sine', vol: 0.22, slide: 900 * p }); },
  coin() { snd.tone(988, 0.08, { type: 'square', vol: 0.07 }); snd.tone(1319, 0.2, { type: 'square', vol: 0.07, at: 0.07 }); },
  good() { [523, 659, 784].forEach((f, i) => snd.tone(f, 0.16, { type: 'triangle', vol: 0.16, at: i * 0.06 })); },
  bad() { snd.tone(220, 0.2, { type: 'sawtooth', vol: 0.08, slide: 150, filter: 1200 }); },
  fanfare() { [523, 659, 784, 1047, 1319].forEach((f, i) => snd.tone(f, 0.25, { type: 'triangle', vol: 0.16, at: i * 0.08 })); }
};
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, () => snd.init(), { capture: true, passive: true }));
Hub.on('settings', () => snd.apply());
Hub.on('pause', () => { if (AC && AC.state === 'running') AC.suspend(); });
Hub.on('resume', () => { if (AC) AC.resume(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && AC && !Hub.paused) AC.resume(); });
setInterval(() => snd.apply(), 1000);

// ---------- lưu trữ ----------
export function store(key, def) {
  let v = Hub.get(key, null);
  if (!v || typeof v !== 'object') v = {};
  const out = Object.assign(JSON.parse(JSON.stringify(def)), v);
  out.$save = () => { const o = {}; for (const k in out) if (k[0] !== '$') o[k] = out[k]; Hub.set(key, o); };
  return out;
}

// ---------- khung chạy ----------
// app({ update(dt), render(ctx, W, H), down(x,y,e), move(x,y,isDown,e), up(x,y,e), key(code,e), keyup(code,e), resize(W,H) })
export function app(h) {
  const area = document.getElementById('area'), cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const S = { W: 300, H: 500, dpr: 1, t: 0, shake: 0, ctx, cv, pointers: new Map(), mx: -1, my: -1, hover: null };
  function resize() {
    const r = area.getBoundingClientRect(); const cw = Math.max(200, Math.floor(r.width)), ch = Math.max(200, Math.floor(r.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2, GOV.cap);
    // màn lớn (iPad, máy tính): phóng cả giao diện lên (u > 1) để nút, chữ, bàn chơi to rõ thay vì nhỏ giữa khoảng trống
    const u = clamp(Math.min(cw, ch) / 560, 1, 1.45); S.ui = u;
    const W = cw / u, H = ch / u;
    S.W = W; S.H = H; S.dpr = dpr * u; cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    h.resize && h.resize(W, H);
  }
  new ResizeObserver(resize).observe(area); addEventListener('resize', resize); GOV.subs.push(resize); resize();
  // nút immediate-mode
  let btns = [], nextBtns = [], pressed = null; const clicked = new Set();
  S.button = function (id, x, y, w, h2, draw, opts = {}) {
    const hot = !Hub.isTouch && hotAt(x, y, w, h2);
    const isP = pressed && pressed.id === id;
    const m = ctx.getTransform(), k = 1 / S.dpr;
    const bw = w * m.a * k, bh = h2 * m.d * k; // [w27] trên cảm ứng: vùng chạm của nút nhỏ được nới ra ít nhất ~54px
    nextBtns.push({ id, x: (m.a * x + m.c * y + m.e) * k, y: (m.b * x + m.d * y + m.f) * k, w: bw, h: bh, disabled: opts.disabled, pad: opts.pad ?? (Hub.isTouch ? Math.max(7, (54 - Math.min(bw, bh)) / 2) : 7) });
    ctx.save(); if (isP) { ctx.translate(x + w / 2, y + h2 / 2); ctx.scale(0.95, 0.95); ctx.translate(-x - w / 2, -y - h2 / 2); }
    draw(ctx, x, y, w, h2, { hot, pressed: isP, disabled: opts.disabled }); ctx.restore();
    if (clicked.has(id)) { clicked.delete(id); return !opts.disabled; }
    return false;
  };
  S.press = (id) => clicked.add(id);
  function hotAt(x, y, w, h2) { const m = ctx.getTransform(), k = 1 / S.dpr, X = (m.a * x + m.e) * k, Y = (m.d * y + m.f) * k; return S.mx >= X && S.mx <= X + w * m.a * k && S.my >= Y && S.my <= Y + h2 * m.d * k; }
  // vẽ một khối thiết kế cỡ dw×dh, thu nhỏ vừa khung (nút bên trong vẫn bấm đúng)
  S.fit = function (dw, dh, fn, margin = 12) { const s = Math.min(Math.max(1, Math.min(1.5, Math.min(S.W, S.H) / 520)), (S.W - margin * 2) / dw, (S.H - margin * 2 - Hub.safe.t - Hub.safe.b) / dh); ctx.save(); ctx.translate(S.W / 2, S.H / 2 + (Hub.safe.t - Hub.safe.b) / 2); ctx.scale(s, s); ctx.translate(-dw / 2, -dh / 2); fn(ctx, dw, dh, s); ctx.restore(); };
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * S.W / r.width, (e.clientY - r.top) * S.H / r.height]; };
  function hitBtn(x, y) { for (let i = btns.length - 1; i >= 0; i--) { const b = btns[i]; if (x >= b.x - b.pad && x <= b.x + b.w + b.pad && y >= b.y - b.pad && y <= b.y + b.h + b.pad) return b; } return null; }
  cv.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ }
    const [x, y] = at(e); S.mx = x; S.my = y; const b = hitBtn(x, y);
    if (b && !b.disabled) { pressed = { id: b.id, pid: e.pointerId, b, sx: x, sy: y }; snd.click(); Hub.vibrate && Hub.vibrate(6); return; }
    S.pointers.set(e.pointerId, { x, y, sx: x, sy: y }); h.down && h.down(x, y, e);
  });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = at(e); S.mx = x; S.my = y; const p = S.pointers.get(e.pointerId);
    if (p) { p.x = x; p.y = y; }
    if (pressed && pressed.pid === e.pointerId) return;
    h.move && h.move(x, y, !!p, e);
  });
  const upH = (e) => {
    const [x, y] = at(e);
    if (pressed && pressed.pid === e.pointerId) { const b = pressed.b; if (e.type === 'pointerup' && ((x >= b.x - 18 && x <= b.x + b.w + 18 && y >= b.y - 18 && y <= b.y + b.h + 18) || Math.hypot(x - pressed.sx, y - pressed.sy) < 14)) clicked.add(b.id); pressed = null; return; }
    if (!S.pointers.has(e.pointerId)) return; S.pointers.delete(e.pointerId); h.up && h.up(x, y, e);
  };
  cv.addEventListener('pointerup', upH); cv.addEventListener('pointercancel', upH);
  cv.addEventListener('pointerleave', () => { if (!Hub.isTouch) { S.mx = -1; S.my = -1; } });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { if (h.wheel) { e.preventDefault(); h.wheel(e.deltaY, e); } }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    if (document.querySelector('.hub-ov')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (Hub.paused) return;
    h.key && h.key(e.code, e);
  });
  addEventListener('keyup', (e) => { h.keyup && h.keyup(e.code, e); });
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (Hub.paused) dt = 0;
    S.t += dt;
    if (dt > 0) h.update && h.update(dt);
    S.shake = Math.max(0, S.shake - dt * 30);
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    nextBtns = [];
    if (S.shake > 0 && !Hub.reducedMotion) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
    h.render(ctx, S.W, S.H, dt);
    btns = nextBtns; cv.__btns = btns; // (đo cỡ nút khi kiểm thử)
  }
  requestAnimationFrame(frame);
  return S;
}

// Nút kiểu chuẩn: viên thuốc có bóng, nhãn + biểu tượng vẽ tay tùy chọn
export function pill(label, o = {}) {
  return (ctx, x, y, w, h, st) => {
    const c = o.color || '#7a5cff', ink = o.ink || '#fff', r = o.r ?? Math.min(h / 2, 18);
    ctx.globalAlpha = st.disabled ? 0.45 : 1;
    if (!o.flat) { ctx.fillStyle = 'rgba(0,0,0,.18)'; rr(ctx, x, y + 3, w, h, r); ctx.fill(); }
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, shade(c, st.hot ? 0.22 : 0.12)); g.addColorStop(1, shade(c, -0.08));
    ctx.fillStyle = g; rr(ctx, x, y, w, h, r); ctx.fill();
    if (o.sel) { ctx.strokeStyle = o.selColor || '#fff'; ctx.lineWidth = 3; rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, r); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, x + 3, y + 2, w - 6, h * 0.42, r); ctx.fill();
    const fs = o.size || Math.min(18, h * 0.42);
    if (o.icon) { const iw = fs * 1.2; const tw = label ? (ctx.font = (o.weight || 800) + ' ' + fs + 'px ' + FONT, ctx.measureText(label).width) : 0; const total = iw + (label ? 6 + tw : 0); const sx = x + w / 2 - total / 2; o.icon(ctx, sx + iw / 2, y + h / 2, fs * 0.6, ink); if (label) txt(ctx, label, sx + iw + 6, y + h / 2 + 1, fs, ink, 'left', o.weight || 800, w - iw - 16); }
    else txt(ctx, label, x + w / 2, y + h / 2 + 1, fs, ink, 'center', o.weight || 800, w - 12);
    ctx.globalAlpha = 1;
  };
}
// ---------- Độ khó chung (w21): Thư giãn (không áp lực) · Thường · Khó · Ác mộng ----------
// time: thời gian/kiên nhẫn ×, n: số lượng/nhịp ×, tol: dung sai ×, sc: tiền/điểm ×
export const DIFF = [
  { vi: 'Thư giãn', en: 'Relaxed', col: '#2f9e6b', time: 1.45, n: 0.75, tol: 1.4, sc: 0.8 },
  { vi: 'Thường', en: 'Normal', col: '#3b7dd8', time: 1, n: 1, tol: 1, sc: 1 },
  { vi: 'Khó', en: 'Hard', col: '#e0702a', time: 0.78, n: 1.25, tol: 0.72, sc: 1.4 },
  { vi: 'Ác mộng', en: 'Nightmare', col: '#c8243f', time: 0.62, n: 1.5, tol: 0.55, sc: 1.9 }
];
export function difficulty(key = 'diff') {
  let i = clamp(Hub.get(key, 1) | 0, 0, 3);
  const api = {
    get i() { return i; }, get d() { return DIFF[i]; },
    set(v) { i = clamp(v | 0, 0, 3); Hub.set(key, i); },
    label: (v = i) => T(DIFF[v].vi, DIFF[v].en),
    // hàng 4 nút trên canvas (S = app) – trả về chiều cao
    row(S, x, y, w, h = 38) { const g = 6, bw = (w - g * 3) / 4; DIFF.forEach((d, k) => { if (S.button('diff' + k, x + k * (bw + g), y, bw, h, pill(T(d.vi, d.en), { color: k === i ? d.col : '#9a8fa8', size: Math.min(13.5, h * 0.36), sel: k === i }))) api.set(k); }); return h; }
  };
  return api;
}
// Biểu tượng vẽ tay đơn giản
export const IC = {
  back: (ctx, x, y, s, c) => { ctx.strokeStyle = c; ctx.lineWidth = s * 0.32; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x + s * 0.35, y - s * 0.7); ctx.lineTo(x - s * 0.35, y); ctx.lineTo(x + s * 0.35, y + s * 0.7); ctx.stroke(); },
  play: (ctx, x, y, s, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - s * 0.55, y - s * 0.75); ctx.lineTo(x + s * 0.8, y); ctx.lineTo(x - s * 0.55, y + s * 0.75); ctx.closePath(); ctx.fill(); },
  stop: (ctx, x, y, s, c) => { ctx.fillStyle = c; rr(ctx, x - s * 0.6, y - s * 0.6, s * 1.2, s * 1.2, s * 0.2); ctx.fill(); },
  redo: (ctx, x, y, s, c) => { ctx.strokeStyle = c; ctx.lineWidth = s * 0.28; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, s * 0.7, -2.6, 2.2); ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - s * 0.95, y - s * 0.95); ctx.lineTo(x - s * 0.2, y - s * 0.55); ctx.lineTo(x - s * 0.95, y - s * 0.1); ctx.fill(); },
  check: (ctx, x, y, s, c) => { ctx.strokeStyle = c; ctx.lineWidth = s * 0.34; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x - s * 0.7, y); ctx.lineTo(x - s * 0.15, y + s * 0.55); ctx.lineTo(x + s * 0.75, y - s * 0.6); ctx.stroke(); },
  x: (ctx, x, y, s, c) => { ctx.strokeStyle = c; ctx.lineWidth = s * 0.32; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - s * 0.6, y - s * 0.6); ctx.lineTo(x + s * 0.6, y + s * 0.6); ctx.moveTo(x + s * 0.6, y - s * 0.6); ctx.lineTo(x - s * 0.6, y + s * 0.6); ctx.stroke(); },
  star: (ctx, x, y, s, c) => star(ctx, x, y, s, c),
  lock: (ctx, x, y, s, c) => { ctx.fillStyle = c; rr(ctx, x - s * 0.7, y - s * 0.1, s * 1.4, s * 1.0, s * 0.2); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = s * 0.25; ctx.beginPath(); ctx.arc(x, y - s * 0.15, s * 0.45, Math.PI, 0); ctx.stroke(); },
  coin: (ctx, x, y, s) => coin(ctx, x, y, s * 0.85),
  book: (ctx, x, y, s, c) => { ctx.strokeStyle = c; ctx.lineWidth = s * 0.22; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x, y - s * 0.5); ctx.quadraticCurveTo(x - s * 0.5, y - s * 0.8, x - s * 0.9, y - s * 0.6); ctx.lineTo(x - s * 0.9, y + s * 0.6); ctx.quadraticCurveTo(x - s * 0.5, y + s * 0.4, x, y + s * 0.7); ctx.quadraticCurveTo(x + s * 0.5, y + s * 0.4, x + s * 0.9, y + s * 0.6); ctx.lineTo(x + s * 0.9, y - s * 0.6); ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.8, x, y - s * 0.5); ctx.lineTo(x, y + s * 0.7); ctx.stroke(); },
  cart: (ctx, x, y, s, c) => { ctx.strokeStyle = c; ctx.lineWidth = s * 0.22; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.7); ctx.lineTo(x - s * 0.65, y - s * 0.7); ctx.lineTo(x - s * 0.35, y + s * 0.35); ctx.lineTo(x + s * 0.75, y + s * 0.35); ctx.lineTo(x + s * 0.95, y - s * 0.4); ctx.lineTo(x - s * 0.5, y - s * 0.4); ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x - s * 0.25, y + s * 0.75, s * 0.17, 0, 7); ctx.arc(x + s * 0.6, y + s * 0.75, s * 0.17, 0, 7); ctx.fill(); },
  trash: (ctx, x, y, s, c) => { ctx.strokeStyle = c; ctx.lineWidth = s * 0.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - s * 0.8, y - s * 0.55); ctx.lineTo(x + s * 0.8, y - s * 0.55); ctx.moveTo(x - s * 0.25, y - s * 0.8); ctx.lineTo(x + s * 0.25, y - s * 0.8); ctx.moveTo(x - s * 0.6, y - s * 0.4); ctx.lineTo(x - s * 0.45, y + s * 0.85); ctx.lineTo(x + s * 0.45, y + s * 0.85); ctx.lineTo(x + s * 0.6, y - s * 0.4); ctx.stroke(); },
  undo: (ctx, x, y, s, c) => { ctx.strokeStyle = c; ctx.lineWidth = s * 0.26; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x - s * 0.4, y - s * 0.75); ctx.lineTo(x - s * 0.85, y - s * 0.3); ctx.lineTo(x - s * 0.4, y + s * 0.15); ctx.moveTo(x - s * 0.8, y - s * 0.3); ctx.lineTo(x + s * 0.2, y - s * 0.3); ctx.quadraticCurveTo(x + s * 0.9, y - s * 0.3, x + s * 0.9, y + s * 0.25); ctx.quadraticCurveTo(x + s * 0.9, y + s * 0.8, x + s * 0.2, y + s * 0.8); ctx.stroke(); },
  menu: (ctx, x, y, s, c) => { ctx.fillStyle = c; for (let i = -1; i <= 1; i++) { rr(ctx, x - s * 0.8, y + i * s * 0.55 - s * 0.12, s * 1.6, s * 0.24, s * 0.12); ctx.fill(); } }
};
