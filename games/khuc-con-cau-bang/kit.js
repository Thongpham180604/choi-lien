// Bộ khung thể thao/đua xe dùng chung (mỗi game giữ một bản sao để chạy độc lập).
// Canvas tràn khung sắc nét theo DPR, bàn phím + chạm đa điểm + tay cầm, âm thanh tổng hợp, hiệu ứng, lưu tiến trình, menu DOM.
export const Hub = window.Hub;
export const T = (vi, en) => Hub.t(vi, en);
export const $ = (id) => document.getElementById(id);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const irand = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const ease = { out: (t) => 1 - Math.pow(1 - t, 3), inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), back: (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2), el: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1) };
export const fmt = (n) => Math.round(n).toLocaleString(Hub.lang() === 'en' ? 'en' : 'vi');
export const fmtT = (s) => { if (!isFinite(s)) return '–'; const m = Math.floor(s / 60), r = s - m * 60; return (m ? m + ':' + (r < 10 ? '0' : '') : '') + r.toFixed(2); };
export function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
export const FONT = '"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",sans-serif';
// ---------- Tự cân hiệu năng (w20): độ nét tối đa DPR 2; nếu máy không giữ nổi ~33 khung/giây liên tục thì hạ dần (2 → 1.5 → 1.25) ----------
export const GOV = { cap: 2, subs: [] };
(function () { let last = 0, slow = 0, good = 0; const tick = (now) => { requestAnimationFrame(tick); const dt = last ? (now - last) / 1000 : 0; last = now; if (!dt || dt > 0.25 || document.hidden || (window.Hub && window.Hub.paused)) return; if (dt > 0.03) slow += dt; else good += dt; if (good > 5) { slow = Math.max(0, slow - 1); good = 0; } if (slow > 2.5 && GOV.cap > 1.25 && (window.devicePixelRatio || 1) > 1.3) { GOV.cap = GOV.cap > 1.75 ? 1.5 : 1.25; slow = 0; good = 0; for (const f of GOV.subs) try { f(); } catch (e) { /* */ } } }; requestAnimationFrame(tick); })();
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

// ---------- Canvas tràn khung ----------
export function makeStage(cv, onResize) {
  const ctx = cv.getContext('2d');
  const st = { cv, ctx, W: 1, H: 1, dpr: 1, u: 1, portrait: true };
  function resize() {
    const box = cv.parentElement, w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, GOV.cap);
    st.W = w; st.H = h; st.dpr = dpr; st.portrait = h > w * 1.05;
    st.u = clamp(Math.min(w, h) / 420, 0.75, 1.7);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (onResize) onResize(st);
  }
  st.resize = resize; GOV.subs.push(resize);
  st.reset = () => ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv.parentElement);
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize();
  return st;
}
// Ảnh vẽ sẵn (offscreen) theo DPR để vẽ nhanh
export function sprite(w, h, draw, dpr = Math.min(window.devicePixelRatio || 1, 2)) {
  const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  const x = c.getContext('2d'); x.scale(dpr, dpr); draw(x, w, h); c.w = w; c.h = h; return c;
}

// ---------- Bàn phím / tay cầm / chạm ----------
export const keys = new Set();
const edge = new Set();
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,select,textarea')) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && !(e.target.closest && e.target.closest('button') && (e.code === 'Space' || e.code === 'Enter'))) e.preventDefault();
  if (!e.repeat) edge.add(e.code); keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
export const key = (...c) => c.some((k) => keys.has(k));
export const hit = (...c) => c.some((k) => edge.has(k));
export function endFrame() { edge.clear(); gpPrev = gpNow.map((g) => g && { ...g }); }
let gpNow = [], gpPrev = [];
export function pollPads() {
  let list = []; try { list = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : []; } catch (e) { /* */ }
  gpNow = list.map((g) => {
    const b = (i) => !!(g.buttons[i] && g.buttons[i].pressed), v = (i) => (g.buttons[i] ? g.buttons[i].value : 0);
    const dz = (x) => (Math.abs(x) < 0.18 ? 0 : x);
    return { x: dz(g.axes[0] || 0) || (b(15) ? 1 : b(14) ? -1 : 0), y: dz(g.axes[1] || 0) || (b(13) ? 1 : b(12) ? -1 : 0), a: b(0), b: b(1), x2: b(2), y2: b(3), lb: b(4), rb: b(5), lt: v(6), rt: v(7), start: b(9) };
  });
  return gpNow;
}
export const pad = (i) => gpNow[i] || null;
export const padHit = (i, k) => !!(gpNow[i] && gpNow[i][k] && !(gpPrev[i] && gpPrev[i][k]));
// [w27] cỡ nút chạm theo chuẩn game di động: ~90px trên điện thoại ngang, ~120px trên iPad; two = 2 người chung máy (vẫn ≥ 72px)
// --ctl-k (biến CSS trên <html>) để sau này chỉnh cỡ nút chung cho mọi game
export function ctlK() { try { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ctl-k')); return v > 0.5 && v < 2 ? v : 1; } catch (e) { return 1; } }
export function tbSize(W, H, two = false) { return Math.round(clamp(Math.min(W, H) * (two ? 0.19 : 0.23), two ? 72 : 84, two ? 108 : 122) * ctlK()); }
export const TB_EDGE = 'max(22px, calc(12px + var(--hub-sa-l,0px)))', TB_EDGE_R = 'max(22px, calc(12px + var(--hub-sa-r,0px)))', TB_BOT = 'max(16px, calc(8px + var(--hub-sa-b,0px)))';
// Nút chạm đa điểm: phần tử có data-k="tên" → held[tên] = true khi đang giữ; onTap(tên) khi chạm xuống
export function touchKeys(root, onTap) {
  const held = {}, owners = new Map();
  const set = (el, on) => { const k = el.dataset.k; held[k] = on; el.classList.toggle('on', on); };
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-k]'); if (!el) return;
    e.preventDefault(); try { el.releasePointerCapture(e.pointerId); } catch (x) { /* */ }
    owners.set(e.pointerId, el); set(el, true); if (onTap) onTap(el.dataset.k); if (navigator.vibrate && Hub.isTouch) try { Hub.vibrate(6); } catch (x) { /* */ }
  });
  // trượt ngón sang nút khác vẫn ăn (như tay cầm thật)
  root.addEventListener('pointermove', (e) => {
    if (!owners.has(e.pointerId)) return;
    const el = document.elementFromPoint(e.clientX, e.clientY), k = el && el.closest && el.closest('[data-k]'), cur = owners.get(e.pointerId);
    if (k && k !== cur && root.contains(k)) { set(cur, false); owners.set(e.pointerId, k); set(k, true); }
  });
  const up = (e) => { const el = owners.get(e.pointerId); if (!el) return; owners.delete(e.pointerId); if (![...owners.values()].includes(el)) set(el, false); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => root.addEventListener(ev, up));
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  held.clear = () => { for (const k in held) if (typeof held[k] === 'boolean') held[k] = false; owners.clear(); root.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); };
  return held;
}

// ---------- Âm thanh tổng hợp ----------
const Core = window.HubCore;
let ac = null, master = null, bus = null, noiseBuf = null;
function vol() { try { const s = Core.settings(); return s.muted && s.muted[Hub.slug] ? 0 : (s.sfx == null ? 1 : s.sfx); } catch (e) { return 1; } }
export function audio() {
  if (ac) return ac;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  try { ac = new C(); } catch (e) { return null; }
  master = ac.createGain(); master.gain.value = 0.55 * vol();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp); comp.connect(ac.destination);
  bus = master;
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, () => { const a = audio(); if (a && a.state === 'suspended' && !document.hidden) a.resume().catch(() => {}); }, { capture: true, passive: true }));
setInterval(() => { if (master) master.gain.value = 0.55 * vol(); }, 500);
export const sfx = {
  tone(f, d = 0.12, type = 'sine', v = 0.2, slide = null, delay = 0) {
    if (!audio() || !master || ac.state !== 'running') return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + 0.05);
  },
  noise(d = 0.2, v = 0.2, freq = 1200, q = 0.8, delay = 0, type = 'bandpass', slide = null) {
    if (!audio() || !master || ac.state !== 'running') return;
    const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + d); f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
  },
  chord(fs, d = 0.3, type = 'triangle', v = 0.12, gap = 0.07) { fs.forEach((f, i) => sfx.tone(f, d, type, v, null, i * gap)); },
  // âm liên tục (động cơ, gió, đám đông): set(tần số, âm lượng)
  loop(type = 'sawtooth', filt = 900, isNoise = false) {
    const h = { set() {}, stop() {} };
    if (!audio()) return h;
    let src, f, g;
    try {
      g = ac.createGain(); g.gain.value = 0; f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filt;
      if (isNoise) { src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; }
      else { src = ac.createOscillator(); src.type = type; }
      src.connect(f); f.connect(g); g.connect(bus); src.start();
    } catch (e) { return h; }
    let dead = false;
    h.set = (fr, v, ff) => { if (dead) return; const t = ac.currentTime; if (!isNoise && fr) src.frequency.setTargetAtTime(fr, t, 0.03); if (ff) f.frequency.setTargetAtTime(ff, t, 0.05); else if (isNoise && fr) f.frequency.setTargetAtTime(fr, t, 0.05); g.gain.setTargetAtTime(document.hidden ? 0 : v, t, 0.04); };
    h.stop = () => { if (dead) return; dead = true; try { g.gain.setTargetAtTime(0, ac.currentTime, 0.05); src.stop(ac.currentTime + 0.3); } catch (e) { /* */ } };
    return h;
  },
  click() { sfx.tone(880, 0.05, 'triangle', 0.12); },
  coin() { sfx.tone(988, 0.07, 'square', 0.08); sfx.tone(1319, 0.16, 'square', 0.08, null, 0.06); },
  whoosh(v = 0.2) { sfx.noise(0.35, v, 600, 1.2, 0, 'bandpass', 2400); },
  thud(v = 0.35) { sfx.tone(110, 0.18, 'sine', v, 45); sfx.noise(0.12, v * 0.6, 300, 0.7, 0, 'lowpass'); },
  crash(v = 0.4) { sfx.noise(0.5, v, 900, 0.5, 0, 'lowpass', 200); sfx.tone(90, 0.3, 'sawtooth', v * 0.4, 40); },
  cheer(v = 0.25) { sfx.noise(1.4, v, 1400, 0.4, 0, 'bandpass', 900); },
  win() { sfx.chord([523, 659, 784, 1047], 0.32, 'triangle', 0.14, 0.09); },
  lose() { sfx.chord([392, 330, 262], 0.3, 'triangle', 0.12, 0.13); },
  beep(hi) { sfx.tone(hi ? 1046 : 523, hi ? 0.45 : 0.18, 'square', 0.1); }
};
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); });

// ---------- Hiệu ứng ----------
export function fx() {
  const P = [], F = [];
  const o = {
    shake: 0, flash: 0, flashC: '#fff', P, F,
    burst(x, y, n, c, sp = 160, life = 0.7, size = 4, g = 0, drag = 1.5) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = sp * (0.3 + Math.random() * 0.7); P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: life * (0.6 + Math.random() * 0.6), c: Array.isArray(c) ? pick(c) : c, s: size * (0.5 + Math.random()), g, drag }); } },
    puff(x, y, vx, vy, c, size, life = 0.8, grow = 2) { P.push({ x, y, vx, vy, t: 0, life, c, s: size, g: 0, drag: 1.2, grow, soft: 1 }); },
    text(x, y, s, c = '#fff', size = 22, life = 1.1) { F.push({ x, y, s, c, size, t: 0, life }); },
    update(dt) {
      o.shake = Math.max(0, o.shake - dt * 30); o.flash = Math.max(0, o.flash - dt * 3);
      for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t >= p.life) { P.splice(i, 1); continue; } p.vy += p.g * dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt; if (p.grow) p.s += p.grow * dt * 10; }
      for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; f.t += dt; if (f.t >= f.life) F.splice(i, 1); }
      if (P.length > 900) P.splice(0, P.length - 900);
    },
    draw(c) {
      for (const p of P) { const k = 1 - p.t / p.life; c.globalAlpha = p.soft ? k * 0.45 : Math.min(1, k * 1.5); c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, Math.max(0.3, p.s * (p.soft ? 1 : k * 0.6 + 0.4)), 0, TAU); c.fill(); }
      c.globalAlpha = 1;
    },
    drawText(c) {
      for (const f of F) { const k = f.t / f.life, sc = k < 0.15 ? ease.back(k / 0.15) : 1; c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; c.save(); c.translate(f.x, f.y - k * 40); c.scale(sc, sc); txt(c, f.s, 0, 0, f.size, f.c, 'center', 900, true); c.restore(); }
      c.globalAlpha = 1;
    },
    clear() { P.length = 0; F.length = 0; o.shake = 0; o.flash = 0; },
    offset() { if (!o.shake) return [0, 0]; const s = Math.min(o.shake, 14); return [(Math.random() - 0.5) * s, (Math.random() - 0.5) * s]; }
  };
  return o;
}
// chữ có viền đậm cho HUD
export function txt(c, s, x, y, size, col = '#fff', align = 'left', w = 800, stroke = true, base = 'middle') {
  c.font = w + ' ' + size + 'px ' + FONT; c.textAlign = align; c.textBaseline = base;
  if (stroke) { c.lineJoin = 'round'; c.lineWidth = Math.max(2, size * 0.18); c.strokeStyle = 'rgba(10,10,25,.75)'; c.strokeText(s, x, y); }
  c.fillStyle = col; c.fillText(s, x, y);
}
export function pill(c, x, y, w, h, fill = 'rgba(10,12,30,.55)') { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill(); }
export function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = k < 0 ? 0 : 255, t = Math.abs(k); r = Math.round(r + (f - r) * t); g = Math.round(g + (f - g) * t); b = Math.round(b + (f - b) * t); return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1); }

// ---------- Lưu tiến trình ----------
export function store(key, def) {
  let v = Hub.get(key, null); if (!v || typeof v !== 'object') v = {};
  const o = Object.assign(JSON.parse(JSON.stringify(def)), v);
  Object.defineProperty(o, 'save', { value: () => Hub.set(key, o), enumerable: false });
  return o;
}
// ---------- Độ khó chung (w21): Dễ thật dễ · Thường công bằng · Khó áp lực thật · Ác mộng cho cao thủ ----------
// ai: sức mạnh đối thủ máy ×, time: thời gian/mốc ×, win: dung sai ×, spd: tốc độ trò chơi ×, sc: điểm/xu ×
export const DIFF = [
  { vi: 'Dễ', en: 'Easy', ai: 0.86, time: 1.3, win: 1.4, spd: 0.88, sc: 0.8, goal: 0.8 },
  { vi: 'Thường', en: 'Normal', ai: 1, time: 1, win: 1, spd: 1, sc: 1, goal: 1 },
  { vi: 'Khó', en: 'Hard', ai: 1.1, time: 0.85, win: 0.72, spd: 1.12, sc: 1.4, goal: 1.15 },
  { vi: 'Ác mộng', en: 'Nightmare', ai: 1.18, time: 0.74, win: 0.55, spd: 1.22, sc: 1.8, goal: 1.28 }
];
export function difficulty(key = 'diff') {
  let i = clamp(Hub.get(key, 1) | 0, 0, 3);
  const api = {
    get i() { return i; }, get d() { return DIFF[i]; },
    set(v) { i = clamp(v | 0, 0, 3); Hub.set(key, i); },
    label: (v = i) => T(DIFF[v].vi, DIFF[v].en),
    line: (v = i) => T('Độ khó: ', 'Difficulty: ') + T(DIFF[v].vi, DIFF[v].en) + (DIFF[v].sc !== 1 ? ' · ' + T('xu ×', 'coins ×') + DIFF[v].sc : ''),
    // hàng chọn độ khó (HTML) – gắn api.bind(root, rerender) một lần
    html: (note) => '<p class="k-h" style="margin:12px 0 6px">' + T('Độ khó', 'Difficulty') + (note ? ' <small style="opacity:.7;font-weight:700">' + note + '</small>' : '') + '</p><div class="k-seg k-diff" role="group">' + DIFF.map((d, k) => '<button data-diff="' + k + '" aria-pressed="' + (k === i) + '"' + (k === i ? ' style="--acc:' + ['#2f9e6b', '#3b7dd8', '#e0702a', '#c8243f'][k] + ';--accd:' + ['#227a52', '#2b5fae', '#b45318', '#931a2e'][k] + '"' : '') + '>' + T(d.vi, d.en) + '</button>').join('') + '</div>',
    bind(root, rerender) { root.addEventListener('click', (e) => { const b = e.target.closest('[data-diff]'); if (!b) return; e.stopPropagation(); sfx.click(); api.set(+b.dataset.diff); rerender && rerender(); }, true); }
  };
  return api;
}
export function ach(id) { try { return Hub.unlock(id); } catch (e) { return false; } }

// ---------- Menu DOM ----------
export function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
export function show(id) { document.querySelectorAll('[data-scr]').forEach((s) => { s.hidden = s.id !== id; }); }
export function stars(n, of = 3) { let s = ''; for (let i = 0; i < of; i++) s += '<i class="k-st' + (i < n ? ' on' : '') + '">★</i>'; return '<span class="k-stars">' + s + '</span>'; }
export const coinSvg = '<svg viewBox="0 0 20 20" class="k-coin" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="#ffcf3f" stroke="#c98a00" stroke-width="1.6"/><path d="M10 5.5v9M7.4 7.6h4a1.6 1.6 0 0 1 0 3.2H8.6a1.6 1.6 0 0 0 0 3.2h4" fill="none" stroke="#8a5a00" stroke-width="1.5" stroke-linecap="round"/></svg>';
// Bảng kết quả: { title, sub, stars, rows:[[nhãn, giá trị]], coins, best, buttons:[{id,label,primary}] } → Promise id nút
export function result(o) {
  const el = $('k-result');
  el.innerHTML = '<div class="k-rcard' + (o.win ? ' win' : '') + '"><p class="k-rk">' + esc(o.kicker || '') + '</p><h2>' + esc(o.title) + '</h2>' +
    (o.stars != null ? '<div class="k-rstars">' + [0, 1, 2].map((i) => '<i class="' + (i < o.stars ? 'on' : '') + '" style="--d:' + (0.25 + i * 0.22) + 's">★</i>').join('') + '</div>' : '') +
    (o.big != null ? '<div class="k-rbig">' + esc(o.big) + '</div>' : '') + (o.sub ? '<p class="k-rsub">' + esc(o.sub) + '</p>' : '') +
    (o.rows && o.rows.length ? '<div class="k-rrows">' + o.rows.map((r, i) => '<div style="--i:' + i + '"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>').join('') + '</div>' : '') +
    (o.coins ? '<p class="k-rcoins">' + coinSvg + '+' + fmt(o.coins) + '</p>' : '') +
    '<div class="k-rbtns">' + o.buttons.map((b) => '<button class="k-btn' + (b.primary ? ' k-pri' : '') + '" data-r="' + b.id + '">' + esc(b.label) + '</button>').join('') + '</div></div>';
  el.hidden = false;
  return new Promise((res) => {
    el.onclick = (e) => { const b = e.target.closest('[data-r]'); if (!b) return; sfx.click(); el.hidden = true; el.onclick = null; res(b.dataset.r); };
    setTimeout(() => { const b = el.querySelector('.k-pri') || el.querySelector('button'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* */ } }, 60);
  });
}
export function closeResult() { const el = $('k-result'); if (el) { el.hidden = true; el.onclick = null; } }
// Đếm ngược 3-2-1 trên canvas: trả về chữ cần hiện theo thời gian t (giây, đếm xuống từ 3)
export function countLabel(t) { return t > 2 ? '3' : t > 1 ? '2' : t > 0 ? '1' : T('ĐI!', 'GO!'); }
// Vòng lặp: update(dt) cố định 120 Hz, render mỗi khung
export function run(update, render) {
  let last = performance.now(), acc = 0; const step = 1 / 120;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    pollPads();
    if (!run.paused) { acc += dt; let n = 0; while (acc >= step && n < 14) { update(step); acc -= step; n++; endFrame(); } if (n >= 14) acc = 0; }
    else acc = 0;
    render(dt);
  }
  requestAnimationFrame(frame);
}
run.paused = false;
Hub.on('pause', () => { run.paused = true; keys.clear(); });
Hub.on('resume', () => { run.paused = false; });
Hub.on('restart', () => { run.paused = false; });
