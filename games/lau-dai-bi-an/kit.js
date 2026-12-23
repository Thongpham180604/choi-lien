// Bộ công cụ hành động dùng chung (mỗi game giữ một bản sao để chạy độc lập):
// sân khấu canvas sắc nét co giãn theo khung, bàn phím + tay cầm + nút cảm ứng (cần analog, nút bấm),
// âm thanh / nhạc nền tự tổng hợp bằng Web Audio, hạt hiệu ứng, rung màn hình, giao diện menu DOM.
export const Hub = window.Hub;
export const T = (vi, en) => Hub.t(vi, en);
export const $ = (id) => document.getElementById(id);
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
export const FONT = '"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",sans-serif';
// ---------- Tự cân hiệu năng (w20): độ nét tối đa DPR 2; nếu máy không giữ nổi ~33 khung/giây liên tục thì hạ dần (2 → 1.5 → 1.25) ----------
export const GOV = { cap: 2, subs: [] };
(function () { let last = 0, slow = 0, good = 0; const tick = (now) => { requestAnimationFrame(tick); const dt = last ? (now - last) / 1000 : 0; last = now; if (!dt || dt > 0.25 || document.hidden || (window.Hub && window.Hub.paused)) return; if (dt > 0.03) slow += dt; else good += dt; if (good > 5) { slow = Math.max(0, slow - 1); good = 0; } if (slow > 2.5 && GOV.cap > 1.25 && (window.devicePixelRatio || 1) > 1.3) { GOV.cap = GOV.cap > 1.75 ? 1.5 : 1.25; slow = 0; good = 0; for (const f of GOV.subs) try { f(); } catch (e) { /* */ } } }; requestAnimationFrame(tick); })();

// ---------- toán ----------
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const irand = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const approach = (v, to, d) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t) => t * t * t;
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeBack = (t) => { const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export function rng(seed) { let a = seed >>> 0 || 1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function fmt(n) { n = Math.round(n); return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(n); }
export function fmtTime(s) { const m = Math.floor(s / 60), r = s - m * 60; return (m ? m + ':' + (r < 10 ? '0' : '') : '') + r.toFixed(2); }
export const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ---------- lưu tiến độ ----------
export function store(key, defaults) {
  const raw = Hub.get(key, null);
  const data = Object.assign(JSON.parse(JSON.stringify(defaults)), raw && typeof raw === 'object' ? raw : {});
  return { data, save() { Hub.set(key, data); } };
}

// ---------- sân khấu canvas ----------
// Kích thước logic co giãn theo khung: cạnh ngắn ≥ min (đơn vị game), cạnh còn lại mở rộng tới max.
export function stage(opts = {}) {
  const cv = $('cv'), area = cv.parentElement, ctx = cv.getContext('2d');
  const S = { cv, ctx, W: opts.minW || 640, H: opts.minH || 360, k: 1, dpr: 1, cssW: 0, cssH: 0, subs: [] };
  const minW = opts.minW || 640, minH = opts.minH || 360, maxW = opts.maxW || 1e9, maxH = opts.maxH || 1e9;
  function resize() {
    const bw = area.clientWidth, bh = area.clientHeight; if (!bw || !bh) return;
    // điện thoại (opts.phone): khung nhìn hẹp hơn → nhân vật, chướng ngại to rõ thay vì tí hon giữa màn
    const ph = opts.phone && Math.min(bw, bh) < 520 ? opts.phone : null;
    let k = Math.min(bw / (ph && ph.minW || minW), bh / (ph && ph.minH || minH));
    let W = bw / k, H = bh / k;
    if (W > maxW) W = maxW; if (H > maxH) H = maxH;
    const cw = Math.floor(W * k), ch = Math.floor(H * k);
    const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2, GOV.cap);
    if (cw === S.cssW && ch === S.cssH && dpr === S.dpr) return;
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    Object.assign(S, { W, H, k, dpr, cssW: cw, cssH: ch });
    for (const f of S.subs) f(S);
  }
  S.resize = resize; GOV.subs.push(resize);
  S.onResize = (f) => S.subs.push(f);
  S.begin = () => { ctx.setTransform(S.k * S.dpr, 0, 0, S.k * S.dpr, 0, 0); ctx.imageSmoothingEnabled = true; };
  S.toLocal = (cx, cy) => { const r = cv.getBoundingClientRect(); return [(cx - r.left) / r.width * S.W, (cy - r.top) / r.height * S.H]; };
  if (window.ResizeObserver) new ResizeObserver(resize).observe(area);
  addEventListener('resize', resize);
  resize();
  return S;
}

// ---------- bàn phím + tay cầm ----------
export function keyboard() {
  const held = new Set(), hit = new Set();
  const block = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    if (block.includes(e.code)) e.preventDefault();
    if (!e.repeat) hit.add(e.code);
    held.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
  return {
    held: (...c) => c.some((k) => held.has(k)),
    hit: (...c) => c.some((k) => hit.has(k)),
    any: () => hit.size > 0,
    end() { hit.clear(); },
    clear() { held.clear(); hit.clear(); }
  };
}
export function gamepads() {
  let prev = [];
  const st = [];
  return {
    poll() {
      let pads = [];
      try { pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; } catch (e) { pads = []; }
      st.length = 0;
      pads.forEach((g, i) => {
        const b = (n) => !!(g.buttons[n] && g.buttons[n].pressed);
        const dz = (v) => (Math.abs(v || 0) < 0.2 ? 0 : v);
        let x = dz(g.axes[0]), y = dz(g.axes[1]);
        if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1;
        const s = { x, y, rx: dz(g.axes[2]), ry: dz(g.axes[3]), a: b(0), b: b(1), x2: b(2), y2: b(3), lb: b(4), rb: b(5), lt: b(6), rt: b(7), up: b(12) };
        const p = prev[i] || {};
        s.hit = (k) => s[k] && !p[k];
        st.push(s);
      });
      prev = st.map((s) => ({ ...s }));
      return st;
    },
    get: (i) => st[i] || null,
    get count() { return st.length; }
  };
}

// ---------- nút cảm ứng (DOM, đa chạm) ----------
// spec: [{ side:'l'|'r', items:[{ id, kind:'stick'|'btn', label, cls, big }] }]  – mỗi cụm có cần analog (nổi theo ngón tay) và/hoặc nút.
export function touchPad(parent, spec, opts = {}) {
  const st = { sticks: {}, down: {}, hits: {}, el: null, visible: false };
  if (!Hub.isTouch && !opts.always) { st.stick = () => ({ x: 0, y: 0, m: 0, on: false }); st.isDown = () => false; st.tap = () => false; st.end = () => {}; st.show = () => {}; st.reset = () => {}; return st; }
  const wrap = document.createElement('div'); wrap.className = 'tp' + (opts.cls ? ' ' + opts.cls : ''); const clr = [];
  for (const c of spec) {
    const cl = document.createElement('div'); cl.className = 'tp-c tp-' + c.side + (c.cls ? ' ' + c.cls : '');
    const addItems = (cl, items) => { for (const it of items) {
      if (it.kind === 'col') { const cc = document.createElement('div'); cc.className = 'tp-col' + (it.cls ? ' ' + it.cls : ''); addItems(cc, it.items); cl.appendChild(cc); continue; }
      if (it.kind === 'stick') {
        const z = document.createElement('div'); z.className = 'tp-stick' + (it.cls ? ' ' + it.cls : '');
        z.innerHTML = '<div class="tp-base"><div class="tp-knob"></div></div>' + (it.label ? '<span class="tp-lb">' + it.label + '</span>' : '');
        const base = z.firstChild, knob = base.firstChild;
        const s = st.sticks[it.id] = { x: 0, y: 0, m: 0, on: false, ang: 0 };
        let pid = null, ox = 0, oy = 0;
        const R = () => base.offsetWidth * 0.42;
        const set = (e) => {
          let dx = e.clientX - ox, dy = e.clientY - oy; const r = R(), d = Math.hypot(dx, dy);
          if (d > r * 1.6 && it.follow !== false) { const k = (d - r * 1.6) / d; ox += dx * k; oy += dy * k; dx = e.clientX - ox; dy = e.clientY - oy; base.style.left = (ox - zr.left) + 'px'; base.style.top = (oy - zr.top) + 'px'; }
          const dd = Math.hypot(dx, dy), cl2 = Math.min(dd, r);
          s.x = dd ? dx / dd * Math.min(1, dd / r) : 0; s.y = dd ? dy / dd * Math.min(1, dd / r) : 0; s.m = Math.min(1, dd / r); if (dd > 4) s.ang = Math.atan2(dy, dx);
          knob.style.transform = 'translate(' + (dd ? dx / dd * cl2 : 0) + 'px,' + (dd ? dy / dd * cl2 : 0) + 'px)';
        };
        let zr = null;
        z.addEventListener('pointerdown', (e) => {
          e.preventDefault(); if (pid != null) return; pid = e.pointerId; try { z.setPointerCapture(pid); } catch (er) { /* */ }
          zr = z.getBoundingClientRect(); ox = e.clientX; oy = e.clientY;
          if (it.fixed) { ox = zr.left + zr.width / 2; oy = zr.top + zr.height / 2; }
          base.style.left = (ox - zr.left) + 'px'; base.style.top = (oy - zr.top) + 'px';
          z.classList.add('on'); s.on = true; set(e);
        });
        z.addEventListener('pointermove', (e) => { if (e.pointerId === pid) set(e); });
        const up = (e) => { if (e.pointerId !== pid) return; pid = null; s.x = s.y = s.m = 0; s.on = false; z.classList.remove('on'); knob.style.transform = ''; base.style.left = ''; base.style.top = ''; };
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(ev, up);
        cl.appendChild(z);
      } else {
        const b = document.createElement('button'); b.className = 'tp-btn' + (it.cls ? ' ' + it.cls : '') + (it.big ? ' big' : '');
        b.innerHTML = it.label || ''; b.setAttribute('aria-label', it.aria || it.id); b.tabIndex = -1;
        st.down[it.id] = false;
        // [w27] đếm theo từng ngón (pointerId): trượt ngón từ nút này sang nút bên cạnh vẫn bấm được, nhấc ngón là nhả đúng nút
        const ids = new Set(); clr.push(() => ids.clear());
        const press = (e) => { if (ids.has(e.pointerId)) return; const first = !ids.size; ids.add(e.pointerId); st.down[it.id] = true; if (first) { st.hits[it.id] = true; b.classList.add('on'); Hub.vibrate(6); } };
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(e); try { b.releasePointerCapture(e.pointerId); } catch (er) { /* */ } });
        b.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse' && e.buttons) press(e); });
        const up = (e) => { ids.delete(e.pointerId); if (!ids.size) { st.down[it.id] = false; b.classList.remove('on'); } };
        b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
        b.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') up(e); });
        b.addEventListener('contextmenu', (e) => e.preventDefault());
        cl.appendChild(b);
      }
    } };
    addItems(cl, c.items);
    wrap.appendChild(cl);
  }
  parent.appendChild(wrap);
  st.el = wrap;
  // khung ngang (hoặc gần vuông trên máy tính bảng): nút nổi trên màn chơi; khung dọc: dải nút riêng bên dưới
  const lay = () => { const r = parent.getBoundingClientRect(); if (r.width && r.height) parent.classList.toggle('tp-ov', !!opts.overlay || r.width > r.height * (opts.ovRatio || 1.05)); };
  if (window.ResizeObserver) new ResizeObserver(lay).observe(parent); addEventListener('resize', lay); lay();
  st.stick = (id) => st.sticks[id] || { x: 0, y: 0, m: 0, on: false };
  st.isDown = (id) => !!st.down[id];
  st.tap = (id) => !!st.hits[id];
  st.end = () => { for (const k in st.hits) st.hits[k] = false; };
  st.show = (v) => { wrap.hidden = !v; st.visible = v; if (!v) st.reset(); };
  st.reset = () => { clr.forEach((f) => f()); for (const k in st.down) st.down[k] = false; for (const k in st.sticks) Object.assign(st.sticks[k], { x: 0, y: 0, m: 0, on: false }); wrap.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); };
  st.show(false);
  return st;
}

// ---------- âm thanh ----------
let AC = null, out = null, sfxBus = null, musBus = null, noiseBuf = null;
function ac() {
  if (AC) { if (AC.state === 'suspended') AC.resume().catch(() => {}); return AC; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  try {
    AC = new C(); out = AC.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 4; out.connect(AC.destination);
    sfxBus = AC.createGain(); sfxBus.connect(out); musBus = AC.createGain(); musBus.connect(out);
    const len = AC.sampleRate; noiseBuf = AC.createBuffer(1, len, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    vol();
  } catch (e) { AC = null; }
  return AC;
}
function vol() { if (!AC) return; const s = Hub.settings, m = Hub.sound.muted; sfxBus.gain.value = m ? 0 : (s.sfx == null ? 1 : s.sfx) * 0.9; musBus.gain.value = m ? 0 : (s.music == null ? 1 : s.music) * 0.32 * (musDuck ? 0.25 : 1); }
let musDuck = false;
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, () => ac(), { capture: true, passive: true }));
Hub.on('settings', vol);
Hub.on('pause', () => { musDuck = true; vol(); });
Hub.on('resume', () => { musDuck = false; vol(); });
Hub.on('restart', () => { musDuck = false; vol(); });
document.addEventListener('visibilitychange', () => { if (AC) { if (document.hidden) AC.suspend().catch(() => {}); else AC.resume().catch(() => {}); } });
const ok = () => AC && !document.hidden && !Hub.sound.muted;
export const snd = {
  tone(f, dur, o = {}) {
    if (!ok()) return; vol();
    const t0 = AC.currentTime + (o.delay || 0), osc = AC.createOscillator(), g = AC.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t0 + dur);
    if (o.detune) osc.detune.value = o.detune;
    const v = o.vol == null ? 0.2 : o.vol, a = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = g;
    if (o.lp) { const f2 = AC.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; g.connect(f2); node = f2; }
    osc.connect(g); node.connect(o.bus || sfxBus); osc.start(t0); osc.stop(t0 + dur + 0.03);
  },
  noise(dur, o = {}) {
    if (!ok()) return; vol();
    const t0 = AC.currentTime + (o.delay || 0), src = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter();
    src.buffer = noiseBuf; src.loop = true; f.type = o.filter || 'lowpass'; f.frequency.setValueAtTime(o.freq || 1500, t0); f.Q.value = o.q || 0.8;
    if (o.slide) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.slide), t0 + dur);
    const v = o.vol == null ? 0.25 : o.vol;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + (o.attack || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(o.bus || sfxBus); src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.03);
  },
  // các tiếng hay dùng
  jump() { this.tone(320, 0.14, { type: 'square', vol: 0.08, slide: 640, lp: 2400 }); },
  land() { this.noise(0.07, { vol: 0.12, freq: 600 }); },
  coin() { this.tone(988, 0.07, { type: 'square', vol: 0.07, lp: 3000 }); this.tone(1319, 0.16, { type: 'square', vol: 0.07, delay: 0.06, lp: 3000 }); },
  shot(p = 1) { this.tone(880 * p, 0.08, { type: 'square', vol: 0.05, slide: 220 * p, lp: 3200 }); this.noise(0.04, { vol: 0.06, freq: 3000, filter: 'highpass' }); },
  hit() { this.noise(0.08, { vol: 0.18, freq: 1800 }); this.tone(180, 0.08, { type: 'square', vol: 0.08, slide: 90 }); },
  boom(big = 1) { this.noise(0.35 * big + 0.1, { vol: 0.35, freq: 900, slide: 60 }); this.tone(110, 0.3 * big + 0.1, { type: 'sine', vol: 0.3, slide: 30 }); },
  hurt() { this.tone(300, 0.25, { type: 'sawtooth', vol: 0.12, slide: 80, lp: 1600 }); },
  power() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, { type: 'triangle', vol: 0.12, delay: i * 0.05 })); },
  click() { this.tone(700, 0.04, { type: 'triangle', vol: 0.08 }); },
  dash() { this.noise(0.18, { vol: 0.16, freq: 600, slide: 4000, filter: 'bandpass', q: 2 }); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', vol: 0.14, delay: i * 0.08 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.24, { type: 'triangle', vol: 0.14, delay: i * 0.12 })); }
};

// Nhạc nền tự sinh: trống + bass + hợp âm rải + giai điệu, theo hợp âm và nhịp của từng game.
// theme: { bpm, root (Hz), scale:[bán cung], prog:[bậc], lead:'square'|'triangle'|'sawtooth', seed, swing, drums:1, dark }
export const music = (() => {
  let theme = null, timer = 0, step = 0, next = 0, rnd = null, mel = [], intensity = 1;
  function sched() {
    if (!AC || !theme) return;
    const spb = 60 / theme.bpm / 4; // 16 phần
    while (next < AC.currentTime + 0.12) {
      if (!Hub.paused && !document.hidden) play(step, next, spb);
      step++; next += spb;
    }
  }
  function note(f, t, d, type, v, lp) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let n = g; if (lp) { const fl = AC.createBiquadFilter(); fl.frequency.value = lp; g.connect(fl); n = fl; }
    o.connect(g); n.connect(musBus); o.start(t); o.stop(t + d + 0.02);
  }
  function drum(kind, t) {
    if (kind === 'k') { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.14); g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.2); return; }
    const src = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter(); src.buffer = noiseBuf;
    f.type = kind === 'h' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'h' ? 7000 : 1800; const d = kind === 'h' ? 0.04 : 0.14, v = kind === 'h' ? 0.12 : 0.32;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); src.connect(f); f.connect(g); g.connect(musBus); src.start(t, Math.random() * 0.5); src.stop(t + d + 0.02);
  }
  const hz = (semi) => theme.root * Math.pow(2, semi / 12);
  function deg(d) { const sc = theme.scale, n = sc.length, o = Math.floor(d / n); return sc[((d % n) + n) % n] + 12 * o; }
  function play(i, t, spb) {
    const bar = Math.floor(i / 16), s = i % 16, chord = theme.prog[bar % theme.prog.length];
    const sw = theme.swing && s % 2 ? spb * theme.swing : 0; t += sw;
    if (theme.drums !== 0) {
      const pat = theme.beat || 'k...s...k.k.s...';
      const c = pat[s]; if (c === 'k' || c === 's') drum(c, t);
      if (intensity > 0.5 && s % 2 === 0) drum('h', t);
    }
    // bass
    const bp = theme.bass || 'x.x.x.x.x.x.x.x.';
    if (bp[s] === 'x') note(hz(deg(chord) - 24), t, spb * 1.6, 'triangle', 0.32);
    else if (bp[s] === 'o') note(hz(deg(chord + 4) - 24), t, spb * 1.6, 'triangle', 0.26);
    // hợp âm rải
    if (intensity > 0.3 && s % 2 === 0) { const ar = [0, 2, 4, 7][(s / 2) % 4]; note(hz(deg(chord + ar)), t, spb * 1.8, theme.pad || 'triangle', 0.07, 2600); }
    // giai điệu (lặp lại mỗi 4 ô nhịp, biến tấu nhẹ)
    if (intensity > 0.6) { const m = mel[(bar % 4) * 16 + s]; if (m != null) note(hz(deg(chord + m) + 12), t, spb * (m === mel[(bar % 4) * 16 + s + 1] ? 1 : 2.4), theme.lead || 'square', 0.055, 3000); }
  }
  function makeMel() {
    mel = []; let cur = 2;
    for (let i = 0; i < 64; i++) {
      const strong = i % 4 === 0, r = rnd();
      if ((strong && r < 0.8) || (!strong && r < 0.32)) { cur = clamp(cur + Math.round((rnd() - 0.5) * 4), -2, 7); mel.push(cur); } else mel.push(null);
    }
  }
  return {
    play(th) {
      ac(); if (theme && th && theme.id === th.id && timer) return;
      theme = Object.assign({ bpm: 120, root: 110, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], seed: 1 }, th);
      rnd = rng(theme.seed || 1); makeMel(); step = 0; intensity = theme.intensity == null ? 1 : theme.intensity;
      if (AC) next = AC.currentTime + 0.06;
      clearInterval(timer); timer = setInterval(() => { if (AC && !next) next = AC.currentTime + 0.05; sched(); }, 40);
    },
    stop() { clearInterval(timer); timer = 0; theme = null; },
    set intensity(v) { intensity = v; },
    get on() { return !!timer; }
  };
})();

// ---------- hiệu ứng ----------
export function fx() {
  let ps = [];
  const F = {
    shakeT: 0, shakeA: 0, flashT: 0, flashC: '#fff', slowT: 0,
    // kiểu: 'dot' (chấm rơi), 'spark' (vệt sáng), 'smoke' (khói lớn dần), 'sq' (mảnh vuông xoay), 'ring' (vòng nổ), 'txt'
    add(p) { if (ps.length > 700) ps.shift(); ps.push(Object.assign({ t: 0, life: 0.5, vx: 0, vy: 0, g: 0, drag: 0, r: 3, c: '#fff', kind: 'dot', rot: 0, vr: 0 }, p)); },
    burst(x, y, c, n = 12, sp = 160, o = {}) {
      if (Hub.reducedMotion) n = Math.min(n, 4);
      for (let i = 0; i < n; i++) {
        const a = (o.ang != null ? o.ang + (Math.random() - 0.5) * (o.spread || 1) : Math.random() * Math.PI * 2), s = sp * (0.25 + Math.random() * 0.9);
        F.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: o.g == null ? 400 : o.g, drag: o.drag || 1.5, life: (o.life || 0.6) * (0.6 + Math.random() * 0.7), c: Array.isArray(c) ? pick(c) : c, r: (o.r || 3) * (0.6 + Math.random() * 0.8), kind: o.kind || 'dot', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16 });
      }
    },
    ring(x, y, c, r = 40, life = 0.35, w = 4) { F.add({ x, y, kind: 'ring', c, r, life, w }); },
    smoke(x, y, c = 'rgba(200,200,220,.5)', n = 6, sp = 40, r = 8) { for (let i = 0; i < n; i++) F.add({ x: x + rand(-4, 4), y: y + rand(-4, 4), vx: rand(-sp, sp), vy: rand(-sp, sp * 0.3), kind: 'smoke', c, r: r * rand(0.6, 1.2), life: rand(0.4, 0.8), drag: 2 }); },
    text(x, y, s, c = '#fff', size = 16, life = 0.9) { F.add({ x, y, vy: -60, kind: 'txt', s, c, size, life, drag: 2 }); },
    shake(a, t = 0.25) { if (Hub.reducedMotion) a *= 0.3; F.shakeA = Math.max(F.shakeA, a); F.shakeT = Math.max(F.shakeT, t); },
    flash(c = '#fff', t = 0.12) { F.flashC = c; F.flashT = Hub.reducedMotion ? t * 0.3 : t; },
    update(dt) {
      for (const p of ps) { p.t += dt; p.vx -= p.vx * p.drag * dt; p.vy -= p.vy * p.drag * dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
      if (ps.some((p) => p.t >= p.life)) ps = ps.filter((p) => p.t < p.life);
      F.shakeT = Math.max(0, F.shakeT - dt); if (!F.shakeT) F.shakeA = 0; F.flashT = Math.max(0, F.flashT - dt);
    },
    offset() { if (!F.shakeT) return [0, 0]; const a = F.shakeA * Math.min(1, F.shakeT * 4); return [(Math.random() - 0.5) * 2 * a, (Math.random() - 0.5) * 2 * a]; },
    draw(ctx, layer) {
      for (const p of ps) {
        if (layer != null && (p.layer || 0) !== layer) continue;
        const k = p.t / p.life, a = 1 - k;
        ctx.globalAlpha = Math.max(0, p.kind === 'smoke' ? a * 0.7 : a);
        ctx.fillStyle = p.c; ctx.strokeStyle = p.c;
        if (p.kind === 'dot') { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - k * 0.5), 0, 6.283); ctx.fill(); }
        else if (p.kind === 'spark') { ctx.lineWidth = p.r * (1 - k * 0.6); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke(); }
        else if (p.kind === 'smoke') { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + k * 1.5), 0, 6.283); ctx.fill(); }
        else if (p.kind === 'sq') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2); ctx.restore(); }
        else if (p.kind === 'ring') { ctx.lineWidth = p.w * (1 - k); ctx.beginPath(); ctx.arc(p.x, p.y, p.r * easeOut(k) + 2, 0, 6.283); ctx.stroke(); }
        else if (p.kind === 'txt') { ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3; txt(ctx, p.s, p.x, p.y, { size: p.size * (k < 0.15 ? 0.6 + k / 0.15 * 0.4 : 1), color: p.c, stroke: 'rgba(0,0,0,.55)', sw: 3 }); }
      }
      ctx.globalAlpha = 1;
    },
    drawFlash(ctx, W, H) { if (F.flashT > 0) { ctx.globalAlpha = Math.min(0.55, F.flashT * 4); ctx.fillStyle = F.flashC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } },
    clear() { ps = []; F.shakeT = F.flashT = 0; },
    get count() { return ps.length; }
  };
  return F;
}

// ---------- vẽ ----------
export function txt(ctx, s, x, y, o = {}) {
  const size = o.size || 16;
  ctx.font = (o.weight || 800) + ' ' + size + 'px ' + FONT; ctx.textAlign = o.align || 'center'; ctx.textBaseline = o.base || 'middle';
  if (o.max) { const w = ctx.measureText(s).width; if (w > o.max) ctx.font = (o.weight || 800) + ' ' + Math.max(7, size * o.max / w).toFixed(1) + 'px ' + FONT; }
  if (o.shadow) { ctx.fillStyle = o.shadow; ctx.fillText(s, x, y + Math.max(1, size * 0.08)); }
  if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.sw || Math.max(2, size * 0.18); ctx.strokeStyle = o.stroke; ctx.strokeText(s, x, y); }
  ctx.fillStyle = o.color || '#fff'; ctx.fillText(s, x, y);
}
export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
export function glow(ctx, x, y, r, c, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1;
}
export function bar(ctx, x, y, w, h, k, c, bg = 'rgba(0,0,0,.45)') {
  rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
  if (k > 0) { rr(ctx, x, y, Math.max(h, w * clamp(k, 0, 1)), h, h / 2); ctx.fillStyle = c; ctx.fill(); }
}
// vẽ sẵn lên canvas phụ (sprite, nền) – tự nhân theo DPR cho sắc nét
export function sprite(w, h, draw, scale = 2) {
  const c = document.createElement('canvas'); c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
  const g = c.getContext('2d'); g.scale(scale, scale); draw(g, w, h); c.w = w; c.h = h; return c;
}
export function shade(hex, k) { // k>0 sáng hơn, k<0 tối hơn
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (k > 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
}

// ---------- giao diện menu (DOM) ----------
export function ui(root) {
  const acts = {};
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    snd.click(); const fn = acts[b.dataset.act]; if (fn) fn(b.dataset.v, b, e);
  });
  return {
    root,
    on(name, fn) { acts[name] = fn; },
    show(html, cls = '') { root.innerHTML = html; root.className = 'ui ' + cls; root.hidden = false; const f = root.querySelector('[data-focus]') || root.querySelector('button:not([disabled])'); if (f && !Hub.isTouch) try { f.focus({ preventScroll: true }); } catch (e) { /* */ } },
    hide() { root.hidden = true; root.innerHTML = ''; },
    get open() { return !root.hidden; }
  };
}
// ---------- Độ khó chung (w21) – dùng: const DF = difficulty(); U.on('diff', (v) => { DF.set(v); vẽ lại menu }); chèn DF.html() vào menu ----------
// hp: máu kẻ địch ×, dmg: sát thương lên người chơi ×, spd: tốc độ kẻ địch/đạn ×, n: số lượng ×, vis: tầm nhìn/phát hiện ×, sc: điểm ×, life: mạng ±
export const DIFF = [
  { vi: 'Dễ', en: 'Easy', col: '#2f9e6b', hp: 0.7, dmg: 0.6, spd: 0.85, n: 0.75, vis: 0.8, sc: 0.75, life: 1 },
  { vi: 'Thường', en: 'Normal', col: '#3b7dd8', hp: 1, dmg: 1, spd: 1, n: 1, vis: 1, sc: 1, life: 0 },
  { vi: 'Khó', en: 'Hard', col: '#e0702a', hp: 1.3, dmg: 1.5, spd: 1.12, n: 1.3, vis: 1.2, sc: 1.5, life: 0 },
  { vi: 'Ác mộng', en: 'Nightmare', col: '#c8243f', hp: 1.6, dmg: 2, spd: 1.22, n: 1.6, vis: 1.38, sc: 2.2, life: -1 }
];
export function difficulty(key = 'diff') {
  let i = Math.max(0, Math.min(3, Hub.get(key, 1) | 0));
  const api = {
    get i() { return i; }, get d() { return DIFF[i]; },
    set(v) { i = Math.max(0, Math.min(3, v | 0)); Hub.set(key, i); },
    label: (v = i) => T(DIFF[v].vi, DIFF[v].en),
    html: (note) => '<div class="u-diff" style="width:100%;max-width:440px;margin:6px auto 0"><div style="font-size:.82rem;font-weight:800;opacity:.7;margin-bottom:5px;text-align:center">' + T('Độ khó', 'Difficulty') + (note ? ' · ' + note : '') + '</div><div style="display:flex;gap:6px">' + DIFF.map((d, k) => '<button class="btn" data-act="diff" data-v="' + k + '" aria-pressed="' + (k === i) + '" style="flex:1 1 0;min-width:0;min-height:44px;padding:0 6px;font-size:.92rem' + (k === i ? ';background:' + d.col + ';box-shadow:0 0 0 2px #fff inset' : '') + '">' + T(d.vi, d.en) + '</button>').join('') + '</div></div>'
  };
  return api;
}
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Di chuyển hộp va chạm trong lưới ô (platformer). solid(tx,ty) → true nếu ô đặc; oneway(tx,ty) → ô một chiều (chỉ chặn khi rơi xuống).
export function moveBox(b, dx, dy, ts, solid, oneway) {
  b.hitL = b.hitR = b.hitU = b.hitD = false;
  // ngang
  if (dx) {
    b.x += dx;
    const x0 = Math.floor(b.x / ts), x1 = Math.floor((b.x + b.w - 0.001) / ts), y0 = Math.floor(b.y / ts), y1 = Math.floor((b.y + b.h - 0.001) / ts);
    if (dx > 0) { for (let ty = y0; ty <= y1; ty++) if (solid(x1, ty)) { b.x = x1 * ts - b.w; b.hitR = true; break; } }
    else { for (let ty = y0; ty <= y1; ty++) if (solid(x0, ty)) { b.x = (x0 + 1) * ts; b.hitL = true; break; } }
  }
  if (dy) {
    const oldBottom = b.y + b.h;
    b.y += dy;
    const x0 = Math.floor(b.x / ts), x1 = Math.floor((b.x + b.w - 0.001) / ts), y0 = Math.floor(b.y / ts), y1 = Math.floor((b.y + b.h - 0.001) / ts);
    if (dy > 0) { for (let tx = x0; tx <= x1; tx++) if (solid(tx, y1) || (oneway && oneway(tx, y1) && oldBottom <= y1 * ts + 0.01 && !b.dropping)) { b.y = y1 * ts - b.h; b.hitD = true; break; } }
    else { for (let tx = x0; tx <= x1; tx++) if (solid(tx, y0)) { b.y = (y0 + 1) * ts; b.hitU = true; break; } }
  }
}
