// Khung game đối kháng 2 người cùng máy (dùng chung cho các game nhóm "đấu đôi" đợt 16):
// menu chọn chế độ / độ khó / đấu trường / số hiệp, đếm ngược, hiệp đấu, màn kết thúc, mở khoá, thành tích,
// chia vùng cảm ứng cho 2 người (dọc: trên/dưới – người trên xoay ngược; ngang: trái/phải), 2 bộ phím, tay cầm,
// hiệu ứng (hạt, rung màn hình, chớp sáng, chữ bay, chậm dần) và âm thanh tự tạo.
import * as N from './duonet.js';
const H = window.Hub;
export const T = (vi, en) => (H.lang() === 'en' ? en : vi);
export const DIFF = [['Dễ', 'Easy'], ['Vừa', 'Normal'], ['Khó', 'Hard'], ['Siêu khó', 'Insane']];
export const PTS = [1, 2, 3, 4];
// Leo hạng (w21): 6 trận liên tiếp với máy mạnh dần, mỗi trận một đấu trường – thua là leo lại từ đầu
export const TOUR = [0, 1, 1, 2, 2, 3];
const TAU = Math.PI * 2;
// ---------- Tự cân hiệu năng (w20): độ nét tối đa DPR 2; nếu máy không giữ nổi ~33 khung/giây liên tục thì hạ dần (2 → 1.5 → 1.25) ----------
export const GOV = { cap: 2, subs: [] };
(function () { let last = 0, slow = 0, good = 0; const tick = (now) => { requestAnimationFrame(tick); const dt = last ? (now - last) / 1000 : 0; last = now; if (!dt || dt > 0.25 || document.hidden || (window.Hub && window.Hub.paused)) return; if (dt > 0.03) slow += dt; else good += dt; if (good > 5) { slow = Math.max(0, slow - 1); good = 0; } if (slow > 2.5 && GOV.cap > 1.25 && (window.devicePixelRatio || 1) > 1.3) { GOV.cap = GOV.cap > 1.75 ? 1.5 : 1.25; slow = 0; good = 0; for (const f of GOV.subs) try { f(); } catch (e) { /* */ } } }; requestAnimationFrame(tick); })();

// ---------- vẽ ----------
export function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
export function shade(hex, k) { // k>0 sáng hơn, k<0 tối hơn
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  r = f(r); g = f(g); b = f(b); return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
export function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
export const FONT = "'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
export function txt(c, s, x, y, size, color, align = 'center', weight = 800, stroke = null, sw = 0) {
  c.font = weight + ' ' + size + 'px ' + FONT; c.textAlign = align; c.textBaseline = 'middle';
  if (stroke) { c.lineJoin = 'round'; c.lineWidth = sw || size * 0.18; c.strokeStyle = stroke; c.strokeText(s, x, y); }
  c.fillStyle = color; c.fillText(s, x, y);
}
export function ball(c, x, y, r, col, hl = 0.45) { // quả cầu bóng bẩy
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, shade(col, hl)); g.addColorStop(0.55, col); g.addColorStop(1, shade(col, -0.35));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
export function shadowEllipse(c, x, y, rx, ry, a = 0.25) { c.fillStyle = 'rgba(0,0,0,' + a + ')'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); }
export const ease = { out: (t) => 1 - (1 - t) * (1 - t) * (1 - t), back: (t) => { const s = 1.7; t -= 1; return t * t * ((s + 1) * t + s) + 1; }, inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) };

// ---------- âm thanh ----------
const tone = (f, d, ty, v) => H.sound.tone(f, d, ty, v);
const later = (ms, fn) => setTimeout(fn, ms);
export const SFX = {
  hit: () => { tone(180, 0.07, 'square', 0.18); tone(90, 0.12, 'sine', 0.3); },
  big: () => { H.sound.play('boom'); },
  bounce: () => tone(420 + Math.random() * 80, 0.05, 'triangle', 0.16),
  tick: () => tone(1200, 0.025, 'square', 0.07),
  pop: () => { tone(900, 0.04, 'square', 0.14); later(30, () => tone(1500, 0.05, 'sine', 0.12)); },
  whoosh: () => { tone(300, 0.06, 'triangle', 0.1); later(40, () => tone(200, 0.06, 'triangle', 0.08)); },
  score: () => { [660, 880, 1320].forEach((f, i) => later(i * 70, () => tone(f, 0.1, 'triangle', 0.18))); },
  power: () => { [520, 660, 780, 1040].forEach((f, i) => later(i * 45, () => tone(f, 0.07, 'sine', 0.16))); },
  bad: () => { tone(220, 0.14, 'sawtooth', 0.12); later(90, () => tone(160, 0.18, 'sawtooth', 0.1)); },
  zap: () => { for (let i = 0; i < 4; i++) later(i * 30, () => tone(1800 - i * 300, 0.03, 'square', 0.08)); },
  count: () => tone(660, 0.12, 'square', 0.14),
  go: () => { tone(990, 0.22, 'square', 0.16); tone(1320, 0.22, 'triangle', 0.12); },
  coin: () => { tone(1320, 0.05, 'square', 0.1); later(50, () => tone(1760, 0.08, 'square', 0.1)); },
  jump: () => tone(380, 0.08, 'triangle', 0.14),
  click: () => H.sound.play('click')
};

// ---------- khung chính ----------
export function run(G) {
  const NP = G.nPlayers || 2;
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const area = cv.parentElement;
  const st = Object.assign({ pts: 0, cpuW: [0, 0, 0, 0], cpuL: 0, duo: 0, beat: [0, 0, 0, 0], streak: 0, best: 0, lv: {}, tour: 0, champ: 0 }, H.get('st', {}));
  let cfg = Object.assign({ mode: 'cpu', diff: 1, arena: 0, first: G.firstDef || 3, opt: {}, level: 0, ts: 0 }, H.get('cfg', {}));
  if (G.coop && cfg.mode === 'tour') cfg.mode = 'cpu';
  const netOK = () => !!(H.net && H.net.supported);
  if (cfg.mode === 'online' && !netOK()) cfg.mode = 'cpu';
  const hasAch = (id) => (H.meta.achievements || []).some((a) => a.id === id);
  const ach = (id) => { if (hasAch(id)) H.unlock(id); };
  const save = () => { H.set('st', st); H.set('cfg', cfg); };
  const arenaOpen = (i) => !G.arenas || st.pts >= (G.arenas[i].need || 0);
  const diffOpen = (d) => d <= 1 || st.beat[d - 1] > 0;

  // ----- trạng thái -----
  let auto = false, phase = 'menu', tPh = 0, S = null, match = null, time = 0, slow = 1, held = false;
  let W = 1, Hh = 1, dpr = 1, view = null, touchUI = !!H.isTouch;
  const parts = [], floats = [];
  let shake = 0, flash = 0, flashCol = '#fff', banner = null;

  // ----- hiệu ứng (toạ độ thế giới) -----
  const fx = {
    shake: (a) => { netRec('shake', [a]); if (!H.reducedMotion) shake = Math.max(shake, a); },
    flash: (col, a = 0.35) => { netRec('flash', [col, a]); flashCol = col; flash = Math.max(flash, a); },
    burst(x, y, col, n = 12, sp = 260, o = {}) {
      netRec('burst', [x, y, col, n, sp, o]);
      if (parts.length > 700) return;
      for (let i = 0; i < n; i++) {
        const a = (o.dir != null ? o.dir + (Math.random() - 0.5) * (o.spread || 1.2) : Math.random() * TAU), v = sp * (0.35 + Math.random() * 0.75);
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: (o.life || 0.6) * (0.6 + Math.random() * 0.7), r: (o.size || 6) * (0.5 + Math.random() * 0.8), col: Array.isArray(col) ? col[i % col.length] : col, g: o.g || 0, shape: o.shape || 'c', rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, drag: o.drag ?? 2.2 });
      }
    },
    ring(x, y, col, r = 60, life = 0.45, w = 6) { netRec('ring', [x, y, col, r, life, w]); parts.push({ x, y, vx: 0, vy: 0, life: 0, max: life, r, col, shape: 'ring', w, g: 0, drag: 0 }); },
    text(x, y, s, col = '#fff', size = 34) { netRec('text', [x, y, s, col, size]); floats.push({ x, y, s, col, size, life: 0, max: 1.1 }); },
    sound: (n) => { netRec('sound', [n]); if (SFX[n]) SFX[n](); },
    vib: (ms) => { netRec('vib', [ms]); if (H.vibrate) H.vibrate(ms); },
    stat(k, v = 1) { if (match) match.stats[k] = (match.stats[k] || 0) + v; },
    statMax(k, v) { if (match && v > (match.stats[k] || 0)) match.stats[k] = v; },
    ach: (id) => ach(id),
    slow: (f, sec) => { slow = f; slowT = sec; },
    get human() { return match ? match.human : [true, false]; },
    get cfg() { return cfg; }
  };
  let slowT = 0;
  // [online] hiệu ứng ở chủ phòng được ghi lại để phát lại trên máy khách; máy khách dự đoán bằng bộ hiệu ứng câm
  let net = null, netHold = false;
  const netRec = (k, a) => { if (net && net.host && match && match.net && !net.mute) net.ev.push([k].concat(N.encArgs(a))); };
  const nofx = { shake() {}, flash() {}, burst() {}, ring() {}, text() {}, sound() {}, vib() {}, stat() {}, statMax() {}, ach() {}, slow() {}, get human() { return match ? match.human : [true, false]; }, get cfg() { return match ? match.cfg : cfg; } };

  // ----- bố cục -----
  function resize() {
    const r = area.getBoundingClientRect(); W = Math.max(1, Math.round(r.width)); Hh = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, G.maxDpr || 2, GOV.cap);
    cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
    computeView();
  }
  const SIDE = { left: Math.PI, right: 0, top: -Math.PI / 2, bottom: Math.PI / 2 };
  let ctlK = 1;
  function computeView() {
    ctlK = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ctl-k')) || 1;
    const portrait = Hh > W * 1.05, sa = H.safe || { t: 0, r: 0, b: 0, l: 0 };
    const duo = match ? match.humans > 1 : cfg.mode === 'duo';
    const flipMe = match && match.net && match.me === 1 ? Math.PI : 0; // [online] khách (P2) nhìn sân từ phía mình như P1
    let wW, wH, rot = 0, rx = sa.l, ry = sa.t, rw = W - sa.l - sa.r, rh = Hh - sa.t - sa.b, ctrlRect = null;
    const hud = G.hudTop ?? 44;
    if (G.orient === 'rotate') {
      wW = G.world.w; wH = G.world.h;
      const want = portrait ? 'bottom' : 'left';
      rot = SIDE[want] - SIDE[G.p1Side || 'left'] + flipMe;
      ry += hud * 0.6; rh -= hud * 0.6;
    } else {
      ry += hud; rh -= hud;
      if (touchUI && portrait) { // phần dưới dành cho nút bấm
        const ch = Math.max(180, Math.min(282, Hh * 0.315)); // w21: vùng nút gọn hơn → sân cao hơn, không còn dải trống
        ctrlRect = { x: 0, y: Hh - ch, w: W, h: ch };
        rh = Hh - ch - ry;
      }
      // tỉ lệ khung còn lại (đã trừ thanh điểm + vùng nút) → thế giới lấp kín phần nhìn thấy, không còn dải nhỏ phía trên
      const sz = G.fitWorld ? G.fitWorld(rw / Math.max(1, rh), portrait, false) : G.world; wW = sz.w; wH = sz.h;
    }
    const c = Math.abs(Math.cos(rot)) > 0.5, vw = c ? wW : wH, vh = c ? wH : wW;
    let s = Math.min(rw / vw, rh / vh), crop = 0;
    // w20: thế giới ngang cố định trên điện thoại dọc (G.portraitCrop = phần bề ngang tối thiểu nhìn thấy) → phóng to + camera bám người chơi thay vì dải nhỏ
    if (G.portraitCrop && !duo && portrait && !rot && G.orient !== 'rotate') { const s2 = Math.min(rh / vh, rw / (vw * G.portraitCrop)); if (s2 > s * 1.05) { s = s2; crop = Math.max(0, (vw - rw / s) / 2); } }
    let cy0 = ry + rh / 2;
    if (ctrlRect && vh * s < rh - 100) cy0 = ry + vh * s / 2 + Math.min(40, (rh - vh * s) * 0.2);
    view = { rot, s, cx: rx + rw / 2, cy: cy0, rotHint: ctrlRect && vh * s < rh - 100, wW, wH, portrait, ctrlRect, cos: Math.cos(rot), sin: Math.sin(rot), sw: crop ? rw : vw * s, sh: vh * s, crop, camX: 0 };
    // vùng cảm ứng
    const Z = [];
    if (!duo) Z.push({ p: 0, x: 0, y: 0, w: W, h: Hh, flip: false });
    else if (G.orient === 'rotate') {
      if (portrait) { Z.push({ p: 0, x: 0, y: Hh / 2, w: W, h: Hh / 2, flip: false }); Z.push({ p: 1, x: 0, y: 0, w: W, h: Hh / 2, flip: true }); }
      else { Z.push({ p: 0, x: 0, y: 0, w: W / 2, h: Hh, flip: false, outerL: true }); Z.push({ p: 1, x: W / 2, y: 0, w: W / 2, h: Hh, flip: false }); }
    } else {
      const cr = ctrlRect || { x: 0, y: 0, w: W, h: Hh };
      Z.push({ p: 0, x: cr.x, y: cr.y, w: cr.w / 2, h: cr.h, flip: false }); Z.push({ p: 1, x: cr.x + cr.w / 2, y: cr.y, w: cr.w / 2, h: cr.h, flip: false });
    }
    if (!duo && ctrlRect) { Z[0] = { p: 0, x: 0, y: 0, w: W, h: Hh, flip: false }; }
    view.zones = Z;
    for (const z of Z) layoutZone(z);
  }
  // nút trong vùng (toạ độ cục bộ: gốc trên-trái theo hướng người chơi nhìn)
  function layoutZone(z) {
    // [w27] nút to theo màn hình (điện thoại ≈ 80–100 px, iPad ≈ 120–130 px) × --ctl-k, chừa tai thỏ/thanh home; nút phụ xếp theo cung phía trên-trái nút chính
    const C = G.controls || {}, btns = C.buttons || [];
    const lw = z.w, lh = z.h, mn = Math.min(lw, view.ctrlRect && !z.full ? lh * 1.5 : lh), K = ctlK, sa = H.safe || { t: 0, r: 0, b: 0, l: 0 };
    let r = Math.max(38, Math.min(66, mn * 0.125)) * K;
    if (btns.length >= 2) r = Math.min(r, Math.max(34, lw / 5.4));
    z.r = r; z.sr = Math.min(Math.max(50, Math.min(74, mn * 0.15)) * K, lw * 0.24); z.btn = [];
    const cr = view.ctrlRect && !z.full, top = z.flip ? 62 : 0; // vùng lật ngược: chừa chỗ cho thanh điểm phía trên
    const atR = z.x + z.w >= W - 1, atL = z.x <= 0;
    const ir = z.flip ? (atL ? sa.l : 0) : (atR ? sa.r : 0), il = z.flip ? (atR ? sa.r : 0) : (atL ? sa.l : 0), ib = z.flip ? 0 : sa.b;
    const by = lh - r * 1.5 - (cr ? 0 : 8) - top - ib;
    if (btns.length === 1) z.btn.push({ id: btns[0].id, x: z.outerL && C.track ? il + r * 1.65 : lw - ir - r * 1.65, y: by, r });
    else if (btns.length >= 2) { const px = lw - ir - r * 1.6; z.btn.push({ id: btns[0].id, x: px, y: by, r }); const tight = lw < r * 6.4; z.btn.push({ id: btns[1].id, x: tight ? px - r * 0.35 : px - r * 2.05, y: tight ? by - r * 1.95 : by - (cr ? r * 0.35 : r * 0.85), r: r * 0.82 }); }
    z.stickHome = { x: il + Math.max(z.sr + 14, Math.min(lw * 0.24, r * 3)), y: lh - ib - Math.max(z.sr + 14, Math.min(lh * 0.3, r * 2.7)) - top };
    if (cr && view.ctrlRect.h < r * 4) z.stickHome.y = lh / 2;
  }
  const toLocal = (z, x, y) => (z.flip ? { x: z.x + z.w - x, y: z.y + z.h - y } : { x: x - z.x, y: y - z.y });
  const fromLocal = (z, lx, ly) => (z.flip ? { x: z.x + z.w - lx, y: z.y + z.h - ly } : { x: z.x + lx, y: z.y + ly });
  // màn hình <-> thế giới
  function s2w(x, y) { const v = view, dx = (x - v.cx) / v.s, dy = (y - v.cy) / v.s; return { x: dx * v.cos + dy * v.sin + v.wW / 2 + v.camX, y: -dx * v.sin + dy * v.cos + v.wH / 2 }; }
  function w2s(x, y) { const v = view, dx = (x - v.wW / 2 - v.camX) * v.s, dy = (y - v.wH / 2) * v.s; return { x: dx * v.cos - dy * v.sin + v.cx, y: dx * v.sin + dy * v.cos + v.cy }; }
  const vecW = (x, y) => ({ x: x * view.cos + y * view.sin, y: -x * view.sin + y * view.cos });

  // ----- điều khiển -----
  const mkIn = () => ({ x: 0, y: 0, a: false, b: false, ap: false, bp: false, ar: false, br: false, tx: null, ty: null, src: '' });
  const inp = []; for (let i = 0; i < NP; i++) inp.push(mkIn());
  const keys = new Set(), kPress = new Set(), kRel = new Set();
  const KM = [
    { u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'], a: ['Space', 'KeyF'], b: ['KeyG', 'ShiftLeft', 'KeyE'] },
    { u: ['ArrowUp'], d: ['ArrowDown'], l: ['ArrowLeft'], r: ['ArrowRight'], a: ['Enter', 'KeyL', 'Numpad0', 'NumpadEnter'], b: ['KeyK', 'ShiftRight', 'Period', 'Numpad1'] }
  ];
  const GAME_KEYS = new Set(KM.flatMap((m) => Object.values(m).flat()));
  addEventListener('keydown', (e) => {
    if (phase === 'menu' || H.paused || !GAME_KEYS.has(e.code)) return;
    e.preventDefault(); e.stopPropagation();
    if (!keys.has(e.code)) kPress.add(e.code); keys.add(e.code);
  }, true);
  addEventListener('keyup', (e) => { if (keys.has(e.code)) kRel.add(e.code); keys.delete(e.code); });
  addEventListener('blur', () => keys.clear());
  const touches = new Map(); // pointerId -> {z, kind, id, ox, oy, x, y}
  function zoneAt(x, y) { for (const z of view.zones) if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return z; return null; }
  cv.addEventListener('pointerdown', (e) => {
    if (phase === 'menu' || held) return;
    if (e.pointerType === 'touch' && !touchUI) { touchUI = true; computeView(); }
    const z = zoneAt(e.offsetX, e.offsetY); if (!z) return;
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* */ }
    const L = toLocal(z, e.offsetX, e.offsetY), C = G.controls || {};
    const t = { z, kind: 'stick', id: null, ox: L.x, oy: L.y, x: L.x, y: L.y, sx: e.offsetX, sy: e.offsetY };
    if (C.split) {
      t.kind = 'btn'; t.id = splitPick(z, e.offsetX, e.offsetY);
    } else {
      let best = null, bd = 1e9;
      for (const b of z.btn) { const d = Math.hypot(L.x - b.x, L.y - b.y); if (d < b.r * 1.55 && d < bd) { bd = d; best = b; } }
      if (best) { t.kind = 'btn'; t.id = best.id; }
      else if (C.track) t.kind = 'track';
      else if (C.stick === false) { t.kind = 'btn'; t.id = (C.buttons && C.buttons[0] && C.buttons[0].id) || 'a'; }
    }
    if (t.kind === 'btn') { pressBtn(z.p, t.id, true); t.down = time; }
    touches.set(e.pointerId, t);
  });
  cv.addEventListener('pointermove', (e) => {
    const t = touches.get(e.pointerId); if (!t) return;
    const L = toLocal(t.z, e.offsetX, e.offsetY); t.x = L.x; t.y = L.y; t.sx = e.offsetX; t.sy = e.offsetY;
    if (t.kind === 'btn' && t.z.btn.length > 1 && !(G.controls || {}).split) { let nb = null, bd = 1e9; for (const b of t.z.btn) { const d = Math.hypot(L.x - b.x, L.y - b.y); if (d < b.r * 1.3 && d < bd) { bd = d; nb = b; } } if (nb && nb.id !== t.id) { pressBtn(t.z.p, t.id, false); t.id = nb.id; pressBtn(t.z.p, t.id, true); } } // [w27] trượt ngón sang nút bên cạnh
    if (t.kind === 'stick') { const R = t.z.sr, dx = t.x - t.ox, dy = t.y - t.oy, d = Math.hypot(dx, dy); if (d > R * 1.25) { t.ox = t.x - dx / d * R * 1.25; t.oy = t.y - dy / d * R * 1.25; } }
  });
  const endT = (e) => { const t = touches.get(e.pointerId); if (!t) return; if (t.kind === 'btn') pressBtn(t.z.p, t.id, false); touches.delete(e.pointerId); };
  cv.addEventListener('pointerup', endT); cv.addEventListener('pointercancel', endT);
  const btnHeld = []; for (let i = 0; i < NP; i++) btnHeld.push({ a: 0, b: 0, ap: 0, bp: 0, ar: 0, br: 0 });
  function pressBtn(p, id, down) {
    const h = btnHeld[p]; if (!h || (id !== 'a' && id !== 'b')) return;
    if (down) { h[id]++; h[id + 'p'] = 1; } else { h[id] = Math.max(0, h[id] - 1); if (!h[id]) h[id + 'r'] = 1; }
  }
  // nút chia đôi (bi lật): nửa vùng gần cánh lật nào thì điều khiển cánh đó
  const zp = (z) => (match && match.net ? match.me : z.p); // người chơi thật của vùng cảm ứng (online: máy này điều khiển ghế match.me)
  function splitInfo(z) {
    const useY = G.orient === 'rotate' && !view.portrait;
    const pts = G.controls.split.map((s) => { const w = s.at(S, zp(z)); const p = w2s(w.x, w.y); return { id: s.id, v: useY ? p.y : p.x, lab: s.label }; }).sort((a, b) => a.v - b.v);
    return { useY, pts, mid: useY ? z.y + z.h / 2 : z.x + z.w / 2 };
  }
  function splitPick(z, x, y) { const I = splitInfo(z); return ((I.useY ? y : x) < I.mid ? I.pts[0] : I.pts[1]).id; }
  let gpOn = false; addEventListener('gamepadconnected', () => { gpOn = true; });
  const gpPrev = [{}, {}];
  function readInputs() {
    const humans = match ? match.human : [true, false];
    const humanIdx = []; humans.forEach((h, i) => h && humanIdx.push(i));
    const solo = humanIdx.length === 1;
    for (let i = 0; i < NP; i++) {
      if (!humans[i]) continue;
      const o = inp[i], pa = o.a, pb = o.b; let sx = 0, sy = 0, a = false, b = false, ap = false, bp = false, ar = false, br = false;
      const sets = solo ? [0, 1] : humanIdx.indexOf(i) >= 0 ? [humanIdx.indexOf(i)] : [];
      for (const k of sets) {
        const m = KM[k]; const on = (l) => l.some((c) => keys.has(c)), pr = (l) => l.some((c) => kPress.has(c)), rl = (l) => l.some((c) => kRel.has(c));
        sx += (on(m.r) ? 1 : 0) - (on(m.l) ? 1 : 0); sy += (on(m.d) ? 1 : 0) - (on(m.u) ? 1 : 0);
        a = a || on(m.a); b = b || on(m.b); ap = ap || pr(m.a); bp = bp || pr(m.b); ar = ar || rl(m.a); br = br || rl(m.b);
        if (G.keyDirAsButtons) { // ví dụ bi lật: lên/trái = nút a, xuống/phải = nút b
          let kA = G.keyDirAsButtons[0], kB = G.keyDirAsButtons[1];
          if (match && match.net && G.controls.split && S && view.zones[0]) { try { if (splitInfo(view.zones[0]).pts[0].id !== 'a') { const q = kA; kA = kB; kB = q; } } catch (_) { /* */ } } // online: phím theo vị trí trên màn hình
          const A1 = kA.flatMap((d) => m[d]), B1 = kB.flatMap((d) => m[d]);
          a = a || on(A1); b = b || on(B1); ap = ap || pr(A1); bp = bp || pr(B1); ar = ar || rl(A1); br = br || rl(B1);
        }
      }
      o.tx = null; o.ty = null; o.src = sx || sy || a || b ? 'key' : o.src;
      // cảm ứng
      for (const t of touches.values()) {
        if (t.z.p !== humanIdx.indexOf(i) && !(solo && t.z.p === 0)) continue;
        if (t.kind === 'stick') { const R = t.z.sr; let dx = (t.x - t.ox) / R, dy = (t.y - t.oy) / R; if (t.z.flip) { dx = -dx; dy = -dy; } const d = Math.hypot(dx, dy); if (d > 0.12) { sx += dx / Math.max(1, d); sy += dy / Math.max(1, d); } o.src = 'touch'; }
        else if (t.kind === 'track') { const w = s2w(t.sx, t.sy); o.tx = w.x; o.ty = w.y; o.src = 'touch'; }
      }
      const hb = btnHeld[solo ? 0 : humanIdx.indexOf(i)];
      if (hb) { a = a || hb.a > 0; b = b || hb.b > 0; ap = ap || !!hb.ap; bp = bp || !!hb.bp; ar = ar || !!hb.ar; br = br || !!hb.br; hb.ap = hb.bp = hb.ar = hb.br = 0; }
      // tay cầm
      if (gpOn && navigator.getGamepads) {
        let pads = []; try { pads = Array.from(navigator.getGamepads()).filter(Boolean); } catch (_) { /* */ }
        const pad = pads[solo ? 0 : humanIdx.indexOf(i)];
        if (pad) {
          const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0, B = (n) => !!(pad.buttons[n] && pad.buttons[n].pressed);
          if (Math.abs(ax) > 0.2) sx += ax; if (Math.abs(ay) > 0.2) sy += ay;
          if (B(14)) sx -= 1; if (B(15)) sx += 1; if (B(12)) sy -= 1; if (B(13)) sy += 1;
          const ga = B(0), gb = B(1) || B(2) || B(5), pv = gpPrev[i] || (gpPrev[i] = {});
          a = a || ga; b = b || gb; ap = ap || (ga && !pv.a); bp = bp || (gb && !pv.b); ar = ar || (!ga && pv.a); br = br || (!gb && pv.b); pv.a = ga; pv.b = gb;
          if (ga || gb || Math.abs(ax) > 0.3 || Math.abs(ay) > 0.3) o.src = 'pad';
        }
      }
      const d = Math.hypot(sx, sy); if (d > 1) { sx /= d; sy /= d; }
      const v = G.orient === 'rotate' ? vecW(sx, sy) : { x: sx, y: sy };
      o.x = v.x; o.y = v.y; o.a = a; o.b = b; o.ap = ap || (a && !pa && false); o.bp = bp; o.ar = ar; o.br = br;
      void pb;
    }
    kPress.clear(); kRel.clear();
  }
  function cpuInputs(dt) {
    for (let i = 0; i < NP; i++) {
      if (match.human[i] && !auto) continue;
      if (match.net && i < 2 && i !== match.me) continue; // online: ghế còn lại là người thật ở máy kia
      const o = inp[i], r = G.ai(S, i, match.diff, dt, match) || {};
      const a = !!r.a, b = !!r.b;
      o.ap = a && !o.a; o.bp = b && !o.b; o.ar = !a && o.a; o.br = !b && o.b;
      o.x = r.x || 0; o.y = r.y || 0; o.a = a; o.b = b; o.tx = r.tx ?? null; o.ty = r.ty ?? null;
    }
  }

  // ----- trận đấu -----
  function startMatch() {
    if (cfg.mode === 'online') return netLobby();
    const duo = cfg.mode === 'duo', tour = cfg.mode === 'tour' && !G.coop;
    const human = []; for (let i = 0; i < NP; i++) human.push(i === 0 || (duo && i === 1));
    const mc = JSON.parse(JSON.stringify(cfg)); if (tour) { mc.ts = Math.min(cfg.ts || 0, TOUR.length - 1); mc.diff = TOUR[mc.ts]; mc.first = Math.min(cfg.first || 3, mc.ts >= 4 ? 3 : 2); if (G.arenas) mc.arena = mc.ts % G.arenas.length; }
    match = { cfg: mc, human, humans: duo ? 2 : 1, diff: duo ? 1 : mc.diff, wins: new Array(NP).fill(0), round: 0, stats: {}, lost: new Array(NP).fill(0), t0: Date.now(), tour: tour ? mc.ts + 1 : 0 };
    if (G.coop) match.diff = cfg.diff;
    match.arena = G.arenas ? G.arenas[mc.arena] || G.arenas[0] : null;
    for (const o of inp) Object.assign(o, mkIn());
    touches.clear(); keys.clear();
    hideMenu(); H.started(); computeView();
    if (G.onMatch) G.onMatch(match);
    nextRound();
    try { H.music.start(G.bpm || 112); } catch (_) { /* */ }
  }
  function nextRound() {
    match.round++;
    S = G.newRound(match, fx);
    if (net && match.net) { net.base = S; net.off = new Map(); }
    parts.length = 0; floats.length = 0; banner = null; slow = 1; slowT = 0;
    phase = 'count'; tPh = G.countdown ?? 2.4; lastCount = 4;
    if (G.coop) { phase = 'count'; }
  }
  let lastCount = 4;
  function roundOver(r, remote) {
    phase = 'end'; tPh = G.endPause ?? 2.4;
    if (match.net && !remote) netRec('ro', [r]);
    if (G.coop) { match.result = r; banner = { big: r.ok ? T('Hoàn thành!', 'Delivered!') : T('Hỏng mất rồi!', 'Oh no!'), small: r.msg || '', col: r.ok ? '#ffd65a' : '#ff6b6b', t: 0 }; (r.ok ? SFX.score : SFX.bad)(); return; }
    if (r >= 0 && r < NP) {
      if (!remote) { match.wins[r]++; for (let i = 0; i < NP; i++) if (i !== r) match.lost[i]++; }
      const name = pname(r);
      banner = { big: r === 0 && !match.human[1] ? T('Bạn thắng hiệp!', 'You win the round!') : match.human[r] ? name + T(' thắng hiệp!', ' wins the round!') : name + T(' thắng hiệp', ' wins the round'), small: (G.roundMsg && G.roundMsg(S, r)) || '', col: G.colors[r], t: 0 };
      if (match.human[r]) SFX.score(); else SFX.bad();
    } else { banner = { big: T('Hoà!', 'Draw!'), small: (G.roundMsg && G.roundMsg(S, -1)) || '', col: '#ffffff', t: 0 }; SFX.whoosh(); }
    if (!remote) fx.slow(0.35, 0.9);
  }
  function pname(i) {
    if (match && match.net && net) return i === match.me ? T('Bạn', 'You') : i < 2 ? short(net.names[i] || 'P' + (i + 1)) : T('Máy ', 'CPU ') + i;
    if (G.pname) return G.pname(i, match);
    if (match.human[i]) return match.humans > 1 ? 'P' + (i + 1) : T('Bạn', 'You');
    return NP > 2 ? T('Máy ', 'CPU ') + i : T('Máy', 'CPU');
  }
  function finishMatch() {
    if (match.net) return netFinish();
    phase = 'over'; try { H.music.stop(); } catch (_) { /* */ }
    const lines = [], cpu = match.humans === 1, m = match;
    if (G.coop) return finishCoop();
    let wi = 0; for (let i = 1; i < NP; i++) if (m.wins[i] > m.wins[wi]) wi = i;
    const youWon = cpu && wi === 0;
    if (cpu) {
      if (youWon) { st.cpuW[m.diff]++; st.beat[m.diff]++; st.pts += PTS[m.diff]; st.streak++; st.best = Math.max(st.best, st.streak); }
      else { st.cpuL++; st.streak = 0; }
    } else { st.duo++; st.pts += 1; }
    const before = G.arenas ? G.arenas.filter((a, i) => st.pts - (cpu && youWon ? PTS[m.diff] : cpu ? 0 : 1) >= (a.need || 0)).length : 0;
    save();
    const after = G.arenas ? G.arenas.filter((a) => st.pts >= (a.need || 0)).length : 0;
    // thành tích chung
    if (youWon) { ach('win1'); if (m.diff >= 2) ach('hard'); if (m.diff >= 3) ach('insane'); if (m.diff >= 1 && m.lost[0] === 0) ach('flawless'); if (st.streak >= 5) ach('streak5'); }
    if (!cpu) ach('duo');
    if (G.arenas && after === G.arenas.length) ach('arenas');
    if (G.onMatchEnd) G.onMatchEnd(m, { youWon, winner: wi, cpu, ach, st });
    lines.push(T('Tỉ số', 'Score') + ': ' + m.wins.slice(0, NP).join(' – '));
    if (cpu) lines.push(T('Độ khó', 'Difficulty') + ': ' + T(...DIFF[m.diff]));
    if (match.arena) lines.push(T('Đấu trường', 'Arena') + ': ' + T(match.arena.vi, match.arena.en));
    if (G.matchLines) lines.push(...G.matchLines(m));
    if (youWon) lines.push('+' + PTS[m.diff] + T(' điểm hạng', ' rank points') + ' · ' + T('chuỗi thắng ', 'win streak ') + st.streak);
    if (!cpu) lines.push('+1 ' + T('điểm hạng', 'rank point'));
    if (after > before) for (let i = before; i < after; i++) { const a = G.arenas[i]; lines.push('🔓 ' + T('Mở khoá đấu trường: ', 'New arena: ') + T(a.vi, a.en)); }
    if (cpu && youWon && m.diff < 3 && st.beat[m.diff] === 1) lines.push('🔓 ' + T('Mở độ khó: ', 'Unlocked: ') + T(...DIFF[m.diff + 1]));
    let title = cpu ? (youWon ? T('Bạn thắng trận!', 'You win the match!') : T('Máy thắng trận', 'The CPU wins')) : pname(wi) + T(' thắng trận!', ' wins the match!');
    if (m.tour) { // leo hạng: thắng → nút "Trận tiếp"; thua hoặc vô địch → về đầu thang
      const k = m.tour, N = TOUR.length; let next;
      if (youWon) st.tour = Math.max(st.tour || 0, k);
      if (youWon && k < N) { cfg.ts = k; title = T('Qua trận ', 'Won bout ') + k + '/' + N + '!'; lines.unshift('🏆 ' + T('Leo hạng: trận tiếp – máy ', 'Ladder: next – CPU ') + T(...DIFF[TOUR[k]])); next = () => startMatch(); }
      else if (youWon) { cfg.ts = 0; m.cfg.ts = 0; st.champ = (st.champ || 0) + 1; title = T('VÔ ĐỊCH LEO HẠNG!', 'LADDER CHAMPION!'); lines.unshift('👑 ' + T('Thắng cả ', 'Beat all ') + N + T(' trận · lần vô địch thứ ', ' bouts · title #') + st.champ); ach('insane'); }
      else { cfg.ts = 0; m.cfg.ts = 0; title = T('Dừng bước ở trận ', 'Knocked out in bout ') + k + '/' + N; lines.unshift('🏆 ' + T('Kỷ lục leo hạng: ', 'Ladder best: ') + (st.tour || 0) + '/' + N); }
      save();
      setTimeout(() => H.gameOver({ won: youWon, title, score: st.tour || 0, mode: 'tour', record: youWon && k >= N, lines, format: (v) => v + '/' + N + T(' trận leo hạng', ' ladder bouts'), next, nextLabel: next ? T('Trận tiếp', 'Next bout') : undefined }), 250);
      return;
    }
    setTimeout(() => H.gameOver({ won: cpu ? youWon : true, title, score: cpu ? st.cpuW.reduce((a, b) => a + b, 0) : undefined, mode: 'cpu', record: cpu && youWon, lines, format: (v) => v + T(' trận thắng máy', ' CPU wins') }), 250);
  }
  function finishCoop() {
    const m = match, r = m.result || { ok: false }, lv = m.cfg.level;
    const prev = st.lv[lv] || 0;
    if (r.ok) { st.lv[lv] = Math.max(prev, r.stars || 1); }
    st.pts = Object.values(st.lv).reduce((a, b) => a + b, 0);
    if (m.humans > 1) st.duo++;
    save();
    if (G.onMatchEnd) G.onMatchEnd(m, { ok: r.ok, stars: r.stars || 0, ach, st, cpu: m.humans === 1 });
    const lines = (r.lines || []).slice();
    if (r.ok && (r.stars || 0) > prev) lines.push('⭐ ' + T('Sao mới: ', 'New stars: ') + '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars));
    if (r.ok && lv + 1 < G.levels.length && !prev) lines.push('🔓 ' + T('Mở màn ', 'Unlocked level ') + (lv + 2));
    const hasNext = r.ok && lv + 1 < G.levels.length;
    const okT = G.coopWinTitle || [T('Hoàn thành màn!', 'Level complete!')], badT = G.coopFailTitle || [T('Thất bại rồi!', 'Level failed!')];
    // màn thắng (chưa phải màn cuối) → nút chính "Màn tiếp"; "Chơi lại màn" chơi lại đúng màn vừa xong
    setTimeout(() => H.gameOver({ won: !!r.ok, title: r.ok ? T(...okT) : T(...badT), score: st.pts, mode: 'cpu', record: !!r.ok, lines, format: (v) => v + ' ★',
      next: hasNext ? () => { cfg.level = lv + 1; save(); startMatch(); } : undefined }), 250);
    if (hasNext) { cfg.level = lv + 1; save(); }
  }

  // ----- vòng lặp -----
  function update(dt) {
    time += dt;
    if (match && match.net && net && !net.host && phase !== 'menu') { guestUpdate(dt); return; }
    if (phase === 'menu' || phase === 'over' || (held && !(match && match.net)) || netHold || (net && net.peerPause && match && match.net) || !S) { stepFx(dt); return; } // online: một bên tạm dừng → cả trận dừng // online: hộp hỏi "về menu?" không dừng trận của máy kia
    if (G.orient === 'rotate' || G.fitWorld) { /* view tự cập nhật khi đổi kích thước */ }
    readInputs();
    const ri = match.net && net ? net.q.take() : null; // online: đúng một nhịp điều khiển của khách mỗi bước
    if (ri && performance.now() - net.lastIn > (netRelay() ? 1500 : 400)) { ri.x = ri.y = 0; ri.a = ri.b = false; } // khách im lặng (tạm dừng/mất mạng) → thả phím
    if (phase === 'count') {
      tPh -= dt; const n = Math.ceil(tPh / ((G.countdown ?? 2.4) / 3));
      if (n !== lastCount && n > 0) { lastCount = n; SFX.count(); }
      if (G.idle) G.idle(S, dt, fx);
      if (tPh <= 0) { phase = 'play'; SFX.go(); floats.push({ screen: true, s: T('BẮT ĐẦU!', 'GO!'), col: '#fff', size: 64, life: 0, max: 0.8 }); }
    } else if (phase === 'play' || phase === 'end') {
      if (slowT > 0) { slowT -= dt; if (slowT <= 0) slow = 1; }
      const sdt = dt * slow;
      if (phase === 'play') { cpuInputs(dt); if (ri) Object.assign(inp[net.peer], ri); }
      else for (const o of inp) { o.x = o.y = 0; o.a = o.b = o.ap = o.bp = false; o.tx = null; }
      G.step(S, inp, sdt, fx);
      if (phase === 'play') { const r = G.result(S); if (r !== -1 && r != null) roundOver(r); }
      else {
        tPh -= dt; if (banner) banner.t += dt;
        if (tPh <= 0) {
          if (G.coop) finishMatch();
          else if (match.wins.some((w) => w >= match.cfg.first)) finishMatch();
          else nextRound();
        }
      }
    }
    if (match && match.net && net && phase !== 'over') netSnap();
    stepFx(dt);
  }
  function stepFx(dt) {
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; if (p.life >= p.max) { parts.splice(i, 1); continue; } const k = Math.exp(-(p.drag || 0) * dt); p.vx *= k; p.vy *= k; p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += (p.vr || 0) * dt; }
    for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.life += dt; if (f.life >= f.max) floats.splice(i, 1); }
    shake = Math.max(0, shake - dt * 40); flash = Math.max(0, flash - dt * 1.6);
  }
  function render() {
    const off = net && !net.host && match && match.net && S ? net.off : null; // online (khách): cộng độ lệch làm mượt khi vẽ rồi trả lại
    if (off) N.applyOffsets(off, 1);
    try { render0(); } finally { if (off) N.applyOffsets(off, -1); }
  }
  function render0() {
    const c = ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!view) return;
    camStep();
    // nền ngoài sân
    c.fillStyle = G.bg || '#14122a'; c.fillRect(0, 0, W, Hh);
    if (G.drawBack) G.drawBack(c, W, Hh, S, match, time, cfg);
    if (!S) { if (G.drawIdle) { c.save(); applyWorld(c); G.drawIdle(c, time, cfg); c.restore(); } return; }
    c.save();
    const sk = shake; if (sk > 0) c.translate((Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk);
    applyWorld(c);
    G.draw(c, S, time, match, view);
    // hạt
    for (const p of parts) {
      const k = p.life / p.max, a = 1 - k;
      c.globalAlpha = Math.max(0, a);
      if (p.shape === 'ring') { c.strokeStyle = p.col; c.lineWidth = p.w * (1 - k); c.beginPath(); c.arc(p.x, p.y, p.r * ease.out(k) + 4, 0, TAU); c.stroke(); }
      else if (p.shape === 's') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); c.restore(); }
      else if (p.shape === 'star') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; star(c, p.r * (1 - k * 0.5)); c.restore(); }
      else { c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r * (1 - k * 0.6), 0, TAU); c.fill(); }
    }
    c.globalAlpha = 1;
    for (const f of floats) if (!f.screen) {
      const k = f.life / f.max; c.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      c.save(); c.translate(f.x, f.y - 50 * ease.out(k)); c.rotate(-view.rot); const sc = k < 0.15 ? ease.back(k / 0.15) : 1; c.scale(sc, sc);
      txt(c, f.s, 0, 0, f.size, f.col, 'center', 900, 'rgba(0,0,0,.55)', f.size * 0.2); c.restore();
    }
    c.globalAlpha = 1;
    // w20: tối nhẹ các góc sân (ảnh vẽ sẵn) – tạo chiều sâu, làm nhân vật nổi lên giữa sân
    if (G.vignette !== 0) { if (!vigC) { vigC = document.createElement('canvas'); vigC.width = vigC.height = 256; const g = vigC.getContext('2d'), gr = g.createRadialGradient(128, 128, 60, 128, 128, 182); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); } c.globalAlpha = G.vignette || 0.22; c.drawImage(vigC, view.camX || 0, 0, view.wW, view.wH); c.globalAlpha = 1; }
    c.restore();
    if (G.drawOverlay) G.drawOverlay(c, S, time, match, view, w2s);
    if (flash > 0) { c.fillStyle = flashCol; c.globalAlpha = Math.min(0.6, flash); c.fillRect(0, 0, W, Hh); c.globalAlpha = 1; }
    if (view.rotHint) { // gợi ý xoay ngang máy
      const y0 = view.cy + view.sh / 2, y1 = view.ctrlRect.y, my = (y0 + y1) / 2;
      c.save(); c.globalAlpha = 0.55; c.translate(W / 2, my - 14); c.rotate(-0.5 + 0.5 * Math.sin(time * 1.5) * 0.4);
      c.strokeStyle = '#fff'; c.lineWidth = 3; rr(c, -14, -22, 28, 44, 6); c.stroke(); c.beginPath(); c.arc(0, 15, 2.5, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.restore();
      c.globalAlpha = 0.6; txt(c, T('Xoay ngang máy để xem to hơn', 'Turn your phone sideways for a bigger view'), W / 2, my + 26, 13, '#fff', 'center', 700); c.globalAlpha = 1;
    }
    if (view.ctrlRect) drawDeck(c);
    drawHud(c);
    if (touchUI && phase !== 'over') drawTouch(c);
    for (const f of floats) if (f.screen) { const k = f.life / f.max; c.globalAlpha = 1 - k; const sc = 0.7 + ease.back(Math.min(1, k * 4)) * 0.5; c.save(); c.translate(W / 2, Hh / 2); c.scale(sc, sc); txt(c, f.s, 0, 0, Math.min(f.size, W / 7), f.col, 'center', 900, 'rgba(0,0,0,.5)'); c.restore(); c.globalAlpha = 1; }
    if (phase === 'count') drawCount(c);
    if (banner && phase === 'end') drawBanner(c);
  }
  function applyWorld(c) { const v = view; c.translate(v.cx, v.cy); c.rotate(v.rot); c.scale(v.s, v.s); c.translate(-v.wW / 2 - v.camX, -v.wH / 2); }
  let camT = 0, vigC = null, deckC = null, deckK = '';
  // w21: bàn điều khiển (điện thoại dọc) – tấm nền có chiều sâu thay cho dải màu trơn, kèm dòng thông tin trận
  function drawDeck(c) {
    const r = view.ctrlRect, k = W + 'x' + r.h + 'x' + dpr + (G.deck || G.bg);
    if (deckK !== k) {
      deckK = k; deckC = deckC || document.createElement('canvas'); deckC.width = Math.round(W * dpr); deckC.height = Math.round((r.h + 18) * dpr);
      const g = deckC.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, r.h + 18);
      const sh = g.createLinearGradient(0, 0, 0, 18); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = sh; g.fillRect(0, 0, W, 18);
      const base = (G.deck || G.bg || '#1b1830'), gr = g.createLinearGradient(0, 18, 0, r.h + 18); gr.addColorStop(0, shade(base, 0.16)); gr.addColorStop(0.35, shade(base, 0.04)); gr.addColorStop(1, shade(base, -0.3));
      g.fillStyle = gr; rr(g, 0, 18, W, r.h + 30, 22); g.fill();
      g.save(); rr(g, 0, 18, W, r.h + 30, 22); g.clip(); g.globalAlpha = 0.07; g.fillStyle = '#fff';
      for (let y = 30; y < r.h + 18; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < W; x += 14) { g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill(); }
      g.globalAlpha = 1; const hl = g.createLinearGradient(0, 18, 0, 60); hl.addColorStop(0, 'rgba(255,255,255,.16)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.fillRect(0, 18, W, 42); g.restore();
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(20, 19); g.lineTo(W - 20, 19); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.18)'; rr(g, W / 2 - 22, 25, 44, 4, 2); g.fill();
    }
    c.drawImage(deckC, 0, r.y - 18, W, r.h + 18);
    if (match && phase !== 'menu') {
      const bits = []; if (match.net) bits.push('🌐 Online'); if (match.tour) bits.push('🏆 ' + match.tour + '/' + TOUR.length); if (match.arena) bits.push(T(match.arena.vi, match.arena.en)); if (match.humans === 1 && !G.coop && !match.net) bits.push(T(...DIFF[match.diff])); if (G.levels && G.coop) bits.push(T('Màn ', 'Level ') + ((match.cfg.level || 0) + 1));
      c.globalAlpha = 0.62; txt(c, bits.join('  ·  '), W / 2, r.y + 22, 12, '#fff', 'center', 800); c.globalAlpha = 1;
    }
  }
  function camStep() { const v = view, now = performance.now(), dt = camT ? Math.min(0.1, (now - camT) / 1000) : 1; camT = now; if (!v || !v.crop) { if (v) v.camX = 0; return; } const fx = S && G.camFocus ? G.camFocus(S, match && match.net ? match.me : 0) : null, tx = fx == null ? 0 : Math.max(-v.crop, Math.min(v.crop, fx - v.wW / 2)); let d = tx - v.camX; if (G.camWrap && Math.abs(d) > v.crop) { v.camX = tx; return; } v.camX += d * (1 - Math.exp(-dt * 5)); }
  function star(c, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } c.closePath(); c.fill(); }
  function drawCount(c) {
    const per = (G.countdown ?? 2.4) / 3, n = Math.ceil(tPh / per), k = 1 - (tPh - (n - 1) * per) / per;
    if (n < 1) return;
    const sz = Math.min(W, Hh) * 0.22 * (1.4 - 0.4 * ease.back(Math.min(1, k * 2.5)));
    c.globalAlpha = k > 0.75 ? 1 - (k - 0.75) * 4 : 1;
    txt(c, String(n), W / 2, Hh / 2, sz, '#fff', 'center', 900, 'rgba(0,0,0,.45)', sz * 0.12);
    c.globalAlpha = 1;
    if (match.round === 1 || G.coop) {
      const hint = G.roundHint ? G.roundHint(match) : (match.cfg.first > 1 ? T('Thắng ', 'First to ') + match.cfg.first + T(' hiệp', ' rounds') : '');
      if (hint) { txt(c, hint, W / 2, Hh / 2 + sz * 0.75, Math.max(15, Math.min(24, W / 28)), '#fff', 'center', 800, 'rgba(0,0,0,.6)', 5); }
    } else txt(c, T('Hiệp ', 'Round ') + match.round, W / 2, Hh / 2 + sz * 0.75, Math.max(16, Math.min(26, W / 26)), '#fff', 'center', 800, 'rgba(0,0,0,.6)', 5);
  }
  function drawBanner(c) {
    const b = banner, k = Math.min(1, b.t / 0.35), y = Hh / 2;
    const bh = Math.min(150, Hh * 0.3);
    c.globalAlpha = 0.82 * k; c.fillStyle = 'rgba(10,8,30,.85)'; c.fillRect(0, y - bh / 2, W, bh);
    c.fillStyle = b.col; c.fillRect(0, y - bh / 2, W, 4); c.fillRect(0, y + bh / 2 - 4, W, 4); c.globalAlpha = 1;
    const sx = W / 2 + (1 - ease.back(k)) * -W * 0.6;
    txt(c, b.big, sx, y - (b.small ? bh * 0.13 : 0), Math.min(52, W / 13), b.col, 'center', 900, 'rgba(0,0,0,.5)', 6);
    if (b.small) txt(c, b.small, sx, y + bh * 0.24, Math.min(22, W / 26), 'rgba(255,255,255,.85)', 'center', 700);
    if (!G.coop && match) { // chấm hiệp
      const n = match.cfg.first, gap = 16; let x0 = W / 2 - ((n - 1) * gap) / 2;
      void x0;
    }
  }
  function drawHud(c) {
    if (!match || !S) return;
    const sa = H.safe || { t: 0 }, y = sa.t + 22;
    if (G.coop) { if (G.drawHud) G.drawHud(c, S, W, Hh, y, match, view); if (match.net && net) drawNet(c, W - (sa.r || 0) - 12, y + 30, 'right'); return; }
    const n = match.cfg.first, pip = 8, gap = 20;
    const timer = G.timer ? G.timer(S) : null;
    const items = Math.min(NP, 4);
    const pw = n * gap + 74; const tw = timer != null ? 70 : 16; const total = items === 2 ? pw * 2 + tw : items * 62 + tw;
    const room = W - 2 * (58 + Math.max(sa.l || 0, sa.r || 0)), sc = Math.min(1, room / (total + 12));
    const x0 = W / 2 - total / 2;
    c.save(); c.translate(W / 2, y); c.scale(sc, sc); c.translate(-W / 2, -y);
    rr(c, x0 - 6, y - 19, total + 12, 38, 19); c.fillStyle = 'rgba(8,8,24,.62)'; c.fill();
    const drawP = (i, x, right) => {
      const col = G.colors[i];
      const nm = pname(i);
      txt(c, nm, right ? x + pw - 12 : x + 12, y, 13, col, right ? 'right' : 'left', 900);
      c.font = '900 13px ' + FONT; const nw = c.measureText(nm).width;
      for (let k = 0; k < n; k++) {
        const px = right ? x + pw - 30 - nw - k * gap : x + 30 + nw + k * gap;
        c.beginPath(); c.arc(px, y, pip, 0, TAU); c.fillStyle = k < match.wins[i] ? col : 'rgba(255,255,255,.14)'; c.fill();
        if (k < match.wins[i]) { c.beginPath(); c.arc(px - 2.5, y - 2.5, 3, 0, TAU); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); }
      }
    };
    if (items === 2) { const L = match.flip ? 1 : 0; drawP(L, x0, false); drawP(1 - L, x0 + pw + tw, true); } // online (khách, sân xoay): phe mình bên trái
    else { for (let i = 0; i < items; i++) { const col = G.colors[i], x = x0 + 6 + i * 62 + (i >= items / 2 ? tw : 0); c.beginPath(); c.arc(x + 12, y, 10, 0, TAU); c.fillStyle = col; c.fill(); txt(c, match.wins[i] + '', x + 34, y + 1, 17, '#fff', 'center', 900); if (match.human[i]) txt(c, 'P' + (i + 1), x + 12, y + 1, 9, '#fff', 'center', 900); } }
    if (timer != null) {
      const s = Math.max(0, Math.ceil(timer)), urgent = timer < 10 && phase === 'play';
      const tx = items === 2 ? x0 + pw + tw / 2 : W / 2;
      txt(c, Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), tx, y + 1, urgent ? 19 : 17, urgent ? (Math.floor(time * 4) % 2 ? '#ff6b6b' : '#fff') : '#fff', 'center', 900);
    }
    c.restore();
    if (G.drawHud) G.drawHud(c, S, W, Hh, y, match, view, w2s);
    if (match.net && net) drawNet(c, W / 2 + (total + 12) * sc / 2 + 8, y, 'left'); // ngay bên phải thanh điểm
  }
  function drawTouch(c) {
    const C = G.controls || {};
    const duo = match ? match.humans > 1 : false;
    for (const z of view.zones) {
      c.save();
      if (z.flip) { c.translate(z.x + z.w, z.y + z.h); c.rotate(Math.PI); } else c.translate(z.x, z.y);
      const col = G.colors[zp(z)];
      if (duo) { // khung vùng
        c.strokeStyle = rgba(col, 0.22); c.lineWidth = 2; c.setLineDash([8, 8]); rr(c, 4, 4, z.w - 8, z.h - 8, 18); c.stroke(); c.setLineDash([]);
      }
      if (C.split) {
        c.restore(); c.save();
        const I = splitInfo(z), hold = btnHeld[z.p] || {};
        I.pts.forEach((q, k) => {
          const on = hold[q.id] > 0;
          const bx = I.useY ? z.x : z.x + k * z.w / 2, by = I.useY ? z.y + k * z.h / 2 : z.y, bw = I.useY ? z.w : z.w / 2, bh = I.useY ? z.h / 2 : z.h;
          if (on) { c.fillStyle = rgba(col, 0.14); c.fillRect(bx, by, bw, bh); }
                    const rr2 = z.r * 0.7, edge = rr2 + 10;
          const ex = I.useY ? (z.p === 0 ? z.x + edge : z.x + z.w - edge) : (k ? bx + bw - edge : bx + edge);
          const ey = I.useY ? (k ? by + bh - edge - 30 : by + edge + 30) : (z.flip ? by + edge + 70 : by + bh - edge - 8);
          c.globalAlpha = on ? 0.55 : 0.2; c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, rr2, 0, TAU); c.fill(); c.globalAlpha = on ? 1 : 0.75;
          c.save(); c.translate(ex, ey); if (z.flip) c.rotate(Math.PI); txt(c, q.lab || (k ? (I.useY ? '▼' : '▶') : (I.useY ? '▲' : '◀')), 0, 1, rr2 * 0.8, col, 'center', 900); c.restore(); c.globalAlpha = 1;
        });
        if (I.useY) { c.strokeStyle = rgba(col, 0.25); c.setLineDash([6, 8]); c.beginPath(); c.moveTo(z.x + 20, I.mid); c.lineTo(z.x + z.w - 20, I.mid); c.stroke(); c.setLineDash([]); }
        else { c.strokeStyle = rgba(col, 0.25); c.setLineDash([6, 8]); c.beginPath(); c.moveTo(I.mid, z.y + 20); c.lineTo(I.mid, z.y + z.h - 20); c.stroke(); c.setLineDash([]); }
        c.restore(); continue;
      }
      // cần điều khiển
      if (C.stick !== false && !C.track) {
        let st0 = null; for (const t of touches.values()) if (t.z === z && t.kind === 'stick') st0 = t;
        const R = z.sr;
        const ox = st0 ? st0.ox : z.stickHome.x, oy = st0 ? st0.oy : z.stickHome.y;
        c.globalAlpha = st0 ? 0.5 : 0.22; c.fillStyle = 'rgba(255,255,255,.25)'; c.strokeStyle = '#fff'; c.lineWidth = 2.5;
        c.beginPath(); c.arc(ox, oy, R, 0, TAU); c.fill(); c.stroke();
        let kx = ox, ky = oy; if (st0) { const dx = st0.x - ox, dy = st0.y - oy, d = Math.hypot(dx, dy), m = Math.min(1, R / Math.max(d, 1e-6)); kx = ox + dx * m; ky = oy + dy * m; }
        c.globalAlpha = st0 ? 0.85 : 0.35; ball(c, kx, ky, R * 0.46, col); c.globalAlpha = 1;
        if (C.stick === 'x' && !st0) { txt(c, '◀  ▶', ox, oy, z.r * 0.5, 'rgba(255,255,255,.5)'); }
      }
      if (C.track) { // gợi ý kéo
        let on = false; for (const t of touches.values()) if (t.z === z && t.kind === 'track') on = true;
        if (!on && phase === 'count') txt(c, T('Kéo ở đây', 'Drag here'), z.stickHome.x + 30, z.stickHome.y, 15, rgba(col, 0.8), 'center', 800);
      }
      const hb = btnHeld[z.p] || {};
      for (const b of z.btn) {
        const bd = (C.buttons || []).find((q) => q.id === b.id) || {}, on = hb[b.id] > 0;
        const ready = G.btnReady ? G.btnReady(S, zp(z), b.id) : 1;
        c.globalAlpha = on ? 0.85 : 0.55;
        c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(b.x, b.y + 4, b.r, 0, TAU); c.fill();
        ball(c, b.x, b.y + (on ? 3 : 0), b.r * (on ? 0.94 : 1), bd.col || col, 0.35);
        if (ready < 1) { c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.moveTo(b.x, b.y); c.arc(b.x, b.y, b.r, -Math.PI / 2 + TAU * ready, Math.PI * 1.5); c.closePath(); c.fill(); }
        c.globalAlpha = 1;
        txt(c, bd.icon || '●', b.x, b.y + (on ? 3 : 0) - (bd.vi ? b.r * 0.12 : 0), b.r * 0.66, '#fff', 'center', 900);
        if (bd.vi) txt(c, T(bd.vi, bd.en), b.x, b.y + b.r * 0.5 + (on ? 3 : 0), Math.max(9, b.r * 0.26), 'rgba(255,255,255,.95)', 'center', 800);
      }
      c.restore();
    }
  }

  // ----- [online] mỗi người một máy: chủ phòng (ghế 0) chạy trận, khách (ghế 1) dự đoán + khớp lại theo ảnh chụp (xem duonet.js) -----
  const short = (s) => { s = String(s || ''); return s.length > 11 ? s.slice(0, 10) + '…' : s; };
  const GN = G.net || {};
  const NETO = { keep: GN.keep || N.KEEP, local: GN.local || N.LOCAL, skip: GN.skip || N.SKIP, smooth: GN.smooth || N.SMOOTH };
  const peerName = () => (net ? short(net.names[net.peer] || T('Bạn kia', 'Friend')) : '');
  function netLobby() {
    if (!netOK()) { H.toast(T('Cần có mạng để chơi online.', 'You need to be online to play online.')); return; }
    H.net.lobby({ min: 2, max: 2, title: T(H.meta.name || '', H.meta.name_en || H.meta.name || '') + ' – Online' }).then((room) => { if (room) netRoom(room); }, () => {});
  }
  function netRoom(room) {
    if (!room || (net && net.room === room)) return;
    if (net) netLeave();
    if (phase !== 'menu') showMenu();
    if (cfg.mode !== 'online') { cfg.mode = 'online'; save(); buildMenu(); }
    const n = net = { room, me: room.me, host: room.isHost, peer: room.isHost ? 1 : 0, names: (room.names || []).slice(), q: N.inQueue(), lastIn: 0, ev: [], tree: null, sent: null, sentRd: -1, needFull: true,
      log: [], pend: [], seq: 0, base: null, off: new Map(), held: [], rin: [], rtt: 0, ready: [false, false], gone: false, lastRx: performance.now(), tick: 0, chunks: {}, cid: 0 }; // đổi ứng dụng/thẻ → Hub tự tạm dừng → báo máy kia ('pz') và cả trận cùng dừng
    for (let i = 0; i < NP; i++) n.rin.push(mkIn());
    const live = () => net === n;
    room.on('msg', (m, from) => { if (live()) netMsg(m, from); });
    room.on('leave', () => { if (live()) netGone(); });
    room.on('close', () => { if (live()) netGone(); });
    room.on('drop', () => { if (live()) netHold = true; });
    room.on('back', () => { if (!live()) return; netHold = false; n.peerPause = false; n.lastRx = performance.now(); if (n.host) n.needFull = true; else netSend({ t: 'full' }); });
    n.ping = setInterval(() => { if (live()) netSend({ t: 'pi', c: Math.round(performance.now()) }); }, 1000);
    if (n.host) netStart(); else { netWait(T('Đã vào phòng! Đang chờ chủ phòng bắt đầu…', 'Joined! Waiting for the host to start…')); netSend({ t: 'hi' }); } // [w42] khách (cả khi tải lại trang rồi vào lại đúng ghế) chào → chủ phòng gửi lại trận đang chơi
  }
  function netSend(o) {
    if (!net) return false;
    let s; try { s = JSON.stringify(o); } catch (_) { return false; }
    try {
      if (s.length < 15000) return net.room.send(o);
      const id = ++net.cid, n = Math.ceil(s.length / 6000); // ảnh chụp lớn (lần đầu) → chia nhỏ (kênh tin cậy, đúng thứ tự)
      for (let i = 0; i < n; i++) net.room.send({ t: 'ch', id, i, n, p: s.slice(i * 6000, (i + 1) * 6000) });
      return true;
    } catch (_) { return false; }
  }
  function netMsg(m, from) {
    if (!m || typeof m !== 'object') return;
    net.lastRx = performance.now();
    switch (m.t) {
      case 'ch': { const c = net.chunks[m.id] || (net.chunks[m.id] = []); c[m.i] = m.p; let k = 0; for (const x of c) if (x != null) k++; if (k === m.n) { delete net.chunks[m.id]; try { netMsg(JSON.parse(c.join('')), from); } catch (_) { /* */ } } break; }
      case 'pi': netSend({ t: 'po', c: m.c }); break;
      case 'po': { const r = Math.max(0, performance.now() - m.c); net.rtt = net.rtt ? net.rtt * 0.7 + r * 0.3 : r; break; }
      case 'go': if (!net.host && m.cfg && !(match && match.net && match.seed === m.seed && phase !== 'over')) netBegin(m.cfg, m.seed); break; // trùng trận đang chơi → bỏ qua
      case 'hi': if (net.host && match && match.net && phase !== 'menu' && phase !== 'over') { netSend({ t: 'go', cfg: match.cfg, seed: match.seed }); net.needFull = true; } break;
      case 'i': if (net.host && Array.isArray(m.L)) { net.q.push(m.L); net.lastIn = performance.now(); } break;
      case 's': if (!net.host) netSnapIn(m); break;
      case 'full': if (net.host) net.needFull = true; break;
      case 'pz': net.peerPause = !!m.on; break;
      case 'ov': if (!net.host && match && match.net && phase !== 'over') netOver(m); break;
      case 'rm':
        net.ready[net.peer] = true;
        if (net.host && net.ready[0] && net.ready[1]) netStart();
        else if (phase === 'over' && !net.ready[net.me]) H.toast('🌐 ' + peerName() + T(' muốn đấu lại!', ' wants a rematch!'));
        else if (!net.host && !(match && match.net)) { net.ready[net.me] = true; netSend({ t: 'rm' }); } // khách vừa vào lại phòng (chưa có trận) → đồng ý luôn
        break;
    }
  }
  function netStart() { // chủ phòng: luật trận lấy theo menu của chủ phòng
    const mc = { mode: 'online', arena: cfg.arena || 0, first: cfg.first || G.firstDef || 3, opt: JSON.parse(JSON.stringify(cfg.opt || {})), level: cfg.level || 0, diff: 1, ts: 0 };
    for (const o of G.options || []) if (mc.opt[o.id] == null) mc.opt[o.id] = o.def;
    if (G.arenas && !arenaOpen(mc.arena)) mc.arena = 0;
    const seed = Math.floor(Math.random() * 1e9);
    netSend({ t: 'go', cfg: mc, seed });
    netBegin(mc, seed);
  }
  function netBegin(mc, seed) {
    netWait(null);
    const human = []; for (let i = 0; i < NP; i++) human.push(i === net.me);
    match = { cfg: mc, human, humans: 1, net: true, me: net.me, host: net.host, netGuest: !net.host, diff: 1, wins: new Array(NP).fill(0), round: 0, stats: {}, lost: new Array(NP).fill(0), t0: Date.now(), tour: 0, seed, pname: (i) => pname(i) };
    match.flip = net.me === 1 && G.orient === 'rotate';
    match.arena = G.arenas ? G.arenas[mc.arena] || G.arenas[0] : null;
    for (const o of inp) Object.assign(o, mkIn());
    touches.clear(); keys.clear();
    const n = net; n.q.reset(); n.ev = []; n.sn = 0; n.peerPause = false; n.tree = null; n.sent = null; n.sentRd = -1; n.needFull = true; n.log = []; n.pend = []; n.seq = 0; n.off = new Map(); n.ready = [false, false]; n.held = []; n.lastIn = n.lastRx = performance.now();
    netHold = false; held = false;
    hideMenu(); H.started(); computeView();
    if (G.onMatch) G.onMatch(match);
    nextRound(); // khách: dựng hiệp 1 giống hệt chủ phòng (cùng hạt giống) – ảnh chụp sẽ ghi đè
    try { H.music.start(G.bpm || 112); } catch (_) { /* */ }
  }
  // [w42] đường đi qua máy chủ (room.via 'relay'): gói về theo đợt → gửi thưa hơn (15 ảnh/giây, nghẽn > 24 KB: 10), chờ lâu hơn trước khi
  // coi là im lặng (thả phím của khách / khách dừng đoán); ping hiển thị là ping thật của đường truyền (room.rtt, không tính hàng đợi)
  const netRelay = () => { try { return !!(net && net.room && net.room.via === 'relay'); } catch (_) { return false; } };
  const netBack = () => { try { return (net && net.room && net.room.backlog) || 0; } catch (_) { return 0; } };
  function netSnap() { // chủ phòng: ~30 ảnh chụp/giây (nối thẳng), chỉ gửi phần thay đổi
    const n = net; n.tick++;
    const ev = !netRelay() ? 2 : netBack() > 24000 ? 6 : 4;
    if (n.tick % ev && !n.needFull) return;
    const tree = S ? N.enc(S, NETO) : null;
    const msg = { t: 's', n: ++n.sn, k: n.q.ack, ph: phase, tp: Math.round(tPh * 1000) / 1000, sl: slow, rd: match.round, w: match.wins.slice(), I: inp.map(N.encHeld) };
    if (n.needFull || !n.sent || n.sentRd !== match.round) { msg.f = tree; n.needFull = false; }
    else { const d = N.diff(n.sent, tree); if (d !== undefined) msg.d = d; msg.b = n.sn - 1; } // b: ảnh gốc của phần thay đổi
    n.sent = tree; n.sentRd = match.round;
    if (n.ev.length) msg.E = n.ev.splice(0);
    netSend(msg);
  }
  function carryMem(old, ns) { if (!old) return; for (const k in old) { const a = old[k], b = ns[k]; if (Array.isArray(a) && Array.isArray(b)) for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] && b[i] && typeof a[i] === 'object' && a[i].mem && typeof b[i] === 'object') b[i].mem = a[i].mem; } }
  function netSnapIn(m) { // khách: dựng lại trạng thái + chạy lại các nhịp chưa xác nhận
    const n = net;
    if (!match || !match.net || phase === 'over') return;
    // phần thay đổi chỉ áp lên đúng ảnh gốc của nó (lỡ mất gói lúc rớt mạng → xin lại ảnh đầy đủ, bỏ qua tới khi nhận được)
    if (m.f !== undefined) n.tree = m.f;
    else if (!n.tree || m.b !== n.sn) { const now = performance.now(); if (now - (n.askT || 0) > 500) { n.askT = now; netSend({ t: 'full' }); } return; }
    else if (m.d !== undefined) n.tree = N.patch(n.tree, m.d);
    n.sn = m.n;
    if (m.rd !== match.round) { match.round = m.rd - 1; nextRound(); }
    const was = phase;
    if (Array.isArray(m.w)) for (let i = 0; i < NP; i++) match.wins[i] = m.w[i] | 0;
    phase = m.ph === 'over' ? 'end' : m.ph; tPh = +m.tp || 0; slow = +m.sl || 1;
    if (was === 'count' && phase === 'play') { SFX.go(); floats.push({ screen: true, s: T('BẮT ĐẦU!', 'GO!'), col: '#fff', size: 64, life: 0, max: 0.8 }); }
    n.held = m.I || [];
    if (n.tree) {
      const ns = N.dec(n.tree, n.base, NETO), old = S, me = match.me;
      ns.$net = match.t0 + '/' + match.round; // dấu hiệu trạng thái dự đoán ở máy khách (game có thể vẽ khác, vd. lớp sơn theo lưới)
      for (const k of NETO.local) if (old && k in old) ns[k] = old[k];
      carryMem(old, ns);
      while (n.log.length && n.log[0][0] <= m.k) n.log.shift();
      if (phase === 'play' && n.log.length) {
        const R = n.rin; for (let i = 0; i < NP; i++) if (i !== me) { if (n.held[i]) N.decHeld(n.held[i], R[i]); else Object.assign(R[i], mkIn()); }
        if (n.log.length > N.PRED_MAX) n.log.splice(0, n.log.length - N.PRED_MAX);
        for (const e of n.log) { N.decIn(e, R[me]); G.step(ns, R, N.TICK * slow, nofx); }
      }
      n.off = old ? N.smoothOffsets(old, n.off, ns, NETO) : new Map();
      S = ns;
    }
    for (const e of m.E || []) { if (e[0] === 'ro') roundOver(e[1], true); else if (typeof fx[e[0]] === 'function') fx[e[0]](...e.slice(1)); }
  }
  function guestUpdate(dt) {
    const n = net;
    if (phase === 'over' || !S) { stepFx(dt); return; }
    readInputs();
    const me = match.me, o = inp[me];
    if (auto && phase === 'play') { const r = G.ai(S, me, 1, dt, match) || {}, a = !!r.a, b = !!r.b; o.ap = a && !o.a; o.bp = b && !o.b; o.ar = !a && o.a; o.br = !b && o.b; o.x = r.x || 0; o.y = r.y || 0; o.a = a; o.b = b; o.tx = r.tx ?? null; o.ty = r.ty ?? null; }
    if (phase === 'play' || phase === 'count') {
      const e = N.encIn(++n.seq, o); n.log.push(e); n.pend.push(e);
      if (n.log.length > 900) n.log.splice(0, n.log.length - 900);
      if (n.pend.length >= N.SEND_EVERY) { netSend({ t: 'i', L: n.pend }); n.pend = []; }
    }
    const live = !netHold && !n.peerPause && performance.now() - n.lastRx < (netRelay() ? 1200 : 350); // không có ảnh chụp mới → đứng yên chờ thay vì đoán xa
    if (phase === 'count') {
      tPh -= dt; const k = Math.ceil(tPh / ((G.countdown ?? 2.4) / 3));
      if (k !== lastCount && k > 0) { lastCount = k; SFX.count(); }
    } else if (phase === 'play' || phase === 'end') {
      if (phase === 'end') { tPh -= dt; if (banner) banner.t += dt; }
      if (live) {
        const R = n.rin;
        for (let i = 0; i < NP; i++) if (i !== me) { if (n.held[i]) N.decHeld(n.held[i], R[i]); else Object.assign(R[i], mkIn()); }
        if (phase === 'play') Object.assign(R[me], o); else Object.assign(R[me], mkIn());
        G.step(S, R, dt * slow, nofx);
      }
    }
    N.decayOffsets(n.off, dt);
    stepFx(dt);
  }
  function netFinish() { // chủ phòng: hết trận
    const m = match; let wi = 0; for (let i = 1; i < NP; i++) if (m.wins[i] > m.wins[wi]) wi = i;
    const o = { t: 'ov', wi, w: m.wins.slice() }; if (G.coop) o.r = m.result || { ok: false };
    netSend(o); netOver(o);
  }
  function netOver(o) {
    phase = 'over'; netHold = false; try { H.music.stop(); } catch (_) { /* */ }
    if (Array.isArray(o.w)) for (let i = 0; i < NP; i++) match.wins[i] = o.w[i] | 0;
    if (G.coop && o.r) match.result = o.r;
    net.ready = [false, false];
    const lines = []; let won, title;
    if (G.coop) {
      const r = match.result || {}; won = !!r.ok;
      title = won ? T(...(G.coopWinTitle || ['Hoàn thành màn!', 'Level complete!'])) : T(...(G.coopFailTitle || ['Thất bại rồi!', 'Level failed!']));
      lines.push(...(r.lines || []));
      if (G.levels) lines.push(T('Màn ', 'Level ') + ((match.cfg.level || 0) + 1));
    } else {
      won = o.wi === match.me;
      title = won ? T('Bạn thắng trận!', 'You win the match!') : pname(o.wi) + T(' thắng trận', ' wins the match');
      lines.push(T('Tỉ số', 'Score') + ': ' + match.wins.slice(0, NP).join(' – '));
      if (match.arena) lines.push(T('Đấu trường', 'Arena') + ': ' + T(match.arena.vi, match.arena.en));
    }
    lines.push('🌐 ' + T('Online với ', 'Online with ') + peerName());
    setTimeout(() => { if (match && match.net && phase === 'over') H.gameOver({ won, title, mode: 'online', record: false, lines, againLabel: T('Đấu lại', 'Rematch') }); }, 250);
  }
  function netRematch() {
    if (!net || net.gone) { H.toast('🌐 ' + T('Bạn kia đã rời phòng', 'Your friend has left the room')); showMenu(); return; }
    if (phase !== 'over') { H.toast('🌐 ' + T('Đang đấu online – không chơi lại giữa trận được', 'Online match in progress – cannot restart now')); return; }
    net.ready[net.me] = true; netSend({ t: 'rm' });
    if (net.host && net.ready[0] && net.ready[1]) netStart();
    else netWait(T('Đang chờ ', 'Waiting for ') + peerName() + T(' đồng ý đấu lại…', ' to accept the rematch…'));
  }
  function netGone() { // bạn kia rời phòng / mất hẳn kết nối
    if (!net || net.gone) return;
    net.gone = true; netHold = false;
    const pn = peerName();
    if (match && match.net && phase !== 'over' && phase !== 'menu') {
      phase = 'over'; try { H.music.stop(); } catch (_) { /* */ }
      netWait(null);
      const lines = G.coop ? [] : [T('Tỉ số', 'Score') + ': ' + match.wins.slice(0, NP).join(' – '), T('Bạn thắng vì đối thủ bỏ cuộc', 'You win by forfeit')];
      H.gameOver({ won: !G.coop, title: (G.coop ? T('Đồng đội ', 'Teammate ') : T('Đối thủ ', 'Opponent ')) + pn + T(' đã rời phòng', ' left the room'), mode: 'online', record: false, lines, againLabel: T('Về menu', 'Menu') });
    } else if (waitEl) { showMenu(); H.toast('🌐 ' + pn + T(' đã rời phòng', ' left the room')); }
  }
  function netLeave() {
    if (!net) return;
    const n = net; net = null; netHold = false;
    clearInterval(n.ping);
    try { n.room.close(); } catch (_) { /* */ }
  }
  let waitEl = null;
  function netWait(msg) { // lớp chờ (chờ chủ phòng / chờ đấu lại) – luôn có nút rời phòng
    if (waitEl) { waitEl.remove(); waitEl = null; }
    if (!msg) return;
    waitEl = document.createElement('div'); waitEl.className = 'dm-confirm dm-netwait';
    waitEl.innerHTML = '<div class="dm-cc"><div style="width:38px;height:38px;margin:2px auto 12px;border-radius:50%;border:4px solid rgba(255,255,255,.2);border-top-color:#8fd0ff;animation:dmSpin .8s linear infinite"></div><p>' + msg + '</p><div><button data-k="leave" class="dm-btn">' + T('Rời phòng', 'Leave room') + '</button></div></div><style>@keyframes dmSpin{to{transform:rotate(360deg)}}</style>';
    document.querySelector('.app').appendChild(waitEl);
    waitEl.querySelector('[data-k="leave"]').addEventListener('click', () => { SFX.click(); netLeave(); showMenu(); });
  }
  function drawNet(c, x, y, al) {
    let rr = 0; try { rr = net.room.rtt || 0; } catch (_) { /* */ }
    const rtt = Math.round(rr || net.rtt || 0);
    const col = netHold ? '#ff6b6b' : !rtt ? '#cfd6ff' : rtt < 100 ? '#7cf29a' : rtt < 200 ? '#ffd166' : '#ff8a5c';
    txt(c, netHold ? '⚠' : '📶 ' + (rtt ? rtt + 'ms' : '…'), x, y + 1, 11, col, al, 800, 'rgba(0,0,0,.55)', 3);
    if (net.peerPause && !netHold && phase !== 'over') { const s = '⏸ ' + peerName() + T(' đang tạm dừng', ' paused the game'); c.font = '800 14px ' + FONT; const w = c.measureText(s).width + 28; rr(c, W / 2 - w / 2, Hh * 0.22 - 16, w, 32, 16); c.fillStyle = 'rgba(8,8,24,.75)'; c.fill(); txt(c, s, W / 2, Hh * 0.22, 14, '#ffd166', 'center', 800); }
    if (netHold) {
      c.fillStyle = 'rgba(5,5,20,.6)'; c.fillRect(0, 0, W, Hh);
      txt(c, T('Mất kết nối với ', 'Lost connection to ') + peerName(), W / 2, Hh / 2 - 16, Math.min(24, W / 18), '#fff', 'center', 900, 'rgba(0,0,0,.5)', 4);
      txt(c, T('Đang nối lại… (tối đa 20 giây)', 'Reconnecting… (up to 20 s)'), W / 2, Hh / 2 + 16, 15, 'rgba(255,255,255,.85)', 'center', 700);
    }
  }

  // ----- menu (DOM) -----
  const menu = document.createElement('div'); menu.className = 'dm'; menu.id = 'dmenu';
  { const css = document.createElement('style'); css.textContent = '@media (max-width:480px){.dm-modes .dm-sb{flex-direction:column;gap:1px;padding:6px 4px;line-height:1.15}}'; document.head.appendChild(css); } // 4 chế độ trên điện thoại dọc: biểu tượng nằm trên chữ
  document.querySelector('.app').appendChild(menu);
  const back = document.createElement('button'); back.className = 'dm-back'; back.type = 'button'; back.setAttribute('aria-label', T('Về menu', 'Menu'));
  back.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  document.querySelector('.app').appendChild(back);
  // [w28] chỉ một lối vào menu: nút ☰ riêng (dm-back) ẩn đi, ☰ của Hub mở menu chung; "Bỏ trận, về menu" thành một mục trong đó (vẫn hỏi lại)
  back.style.display = 'none';
  H.menuItems = [{ vi: 'Bỏ trận, về menu', en: 'Quit to menu', icon: 'home', on: () => { if (phase !== 'menu') back.click(); } }];
  back.addEventListener('click', () => {
    if (phase === 'menu') return; held = true;
    const d = document.createElement('div'); d.className = 'dm-confirm';
    d.innerHTML = '<div class="dm-cc"><p>' + (match && match.net ? T('Rời phòng online? Trận đang đấu sẽ tính là bạn bỏ cuộc.', 'Leave the online room? The current match counts as a forfeit.') : T('Bỏ trận này và về menu?', 'Quit this match and go to the menu?')) + '</p><div><button data-k="menu" class="dm-btn">' + T('Về menu', 'Menu') + '</button><button data-k="go" class="dm-btn dm-pri">' + T('Chơi tiếp', 'Keep playing') + '</button></div></div>';
    document.querySelector('.app').appendChild(d);
    d.addEventListener('click', (e) => { const k = e.target.closest('[data-k]'); if (!k && e.target !== d) return; d.remove(); held = false; if (k && k.dataset.k === 'menu') { try { H.music.stop(); } catch (_) { /* */ } netLeave(); showMenu(); } });
    d.querySelector('.dm-pri').focus();
  });
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function segBtns(items, cur, onPick) {
    const s = el('div', 'dm-seg');
    items.forEach((it) => {
      const b = el('button', 'dm-sb', it.html); b.type = 'button'; b.setAttribute('aria-pressed', String(it.v === cur)); if (it.locked) { b.classList.add('lock'); b.title = it.lockTip || ''; }
      b.addEventListener('click', () => { if (it.locked) { H.toast('🔒 ' + (it.lockTip || '')); SFX.bad(); return; } SFX.click(); onPick(it.v); buildMenu(); });
      s.appendChild(b);
    });
    return s;
  }
  function buildMenu() {
    menu.innerHTML = '';
    const card = el('div', 'dm-card');
    const head = el('div', 'dm-head');
    head.appendChild(el('img', 'dm-hero')).src = 'cover.svg';
    const ht = el('div', 'dm-ht');
    ht.appendChild(el('h1', '', T(H.meta.name || '', H.meta.name_en || H.meta.name || '')));
    ht.appendChild(el('p', 'dm-tag', T(G.tag[0], G.tag[1])));
    const cpuWins = st.cpuW.reduce((a, b) => a + b, 0);
    const achN = Object.keys(H.unlocked() || {}).filter((k) => hasAch(k)).length, achT = (H.meta.achievements || []).length;
    ht.appendChild(el('div', 'dm-stats', (G.coop ? '<span>⭐ ' + st.pts + '/' + (G.levels.length * 3) + '</span>' : '<span>🏆 ' + st.pts + ' ' + T('điểm', 'pts') + '</span><span>🤖 ' + cpuWins + ' ' + T('thắng', 'wins') + '</span>' + (st.best ? '<span>🔥 ' + st.best + '</span>' : '')) + '<span>🏅 ' + achN + '/' + achT + '</span>'));
    head.appendChild(ht); card.appendChild(head);
    const body = el('div', 'dm-body');
    const sec = (label, node) => { const s = el('div', 'dm-sec'); s.appendChild(el('div', 'dm-lab', label)); s.appendChild(node); body.appendChild(s); };
    const modeSeg = segBtns([
      { v: 'cpu', html: '<b>' + (G.coop ? '🤝' : '🤖') + '</b>' + (G.coop ? T('Cùng máy', 'With CPU') : T('Đấu máy', 'vs CPU')) },
      { v: 'duo', html: '<b>👥</b>' + T('2 người', '2 players') }
    ].concat(G.coop ? [] : [{ v: 'tour', html: '<b>🏆</b>' + T('Leo hạng', 'Ladder') }]).concat(netOK() ? [{ v: 'online', html: '<b>🌐</b>Online' }] : []), cfg.mode, (v) => { cfg.mode = v; save(); });
    modeSeg.classList.add('dm-modes'); sec(T('Chế độ', 'Mode'), modeSeg);
    if (cfg.mode === 'online') {
      const p = el('p', 'dm-onl', T('Mỗi người một máy (điện thoại, iPad hay máy tính đều được). Tạo phòng rồi gửi mã cho bạn; ', 'One device each (phone, tablet or computer). Create a room and send the code to your friend; ') + (G.coop ? T('cả hai cùng làm màn chủ phòng chọn.', 'you both play the level the host picks.') : T('chủ phòng là P1 và chọn đấu trường, số hiệp – bạn vào phòng là P2.', 'the host is P1 and picks the arena and rounds – the friend who joins is P2.')) + ' ' + T('Bạn dùng toàn bộ phím/nút như chơi một mình.', 'You get the full one-player controls.'));
      p.style.cssText = 'margin:0;font-size:13.5px;line-height:1.45;opacity:.9;padding:10px 12px;border-radius:14px;background:rgba(80,160,255,.14);border:1px solid rgba(120,180,255,.35)';
      body.appendChild(p);
    }
    if (cfg.mode === 'tour' && !G.coop) {
      const N = TOUR.length, at = Math.min(cfg.ts || 0, N - 1), lad = el('div', 'dm-ladder');
      lad.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
      TOUR.forEach((d, i) => { const c = el('span', '', (i < at ? '✓ ' : i === at ? '▶ ' : '') + (i + 1) + ' · ' + T(...DIFF[d]) + (G.arenas ? '<br><small style="opacity:.7">' + T(G.arenas[i % G.arenas.length].vi, G.arenas[i % G.arenas.length].en) + '</small>' : '')); c.style.cssText = 'flex:1 1 30%;min-width:84px;padding:7px 8px;border-radius:12px;font-size:12.5px;font-weight:800;line-height:1.25;text-align:center;background:' + (i < at ? 'rgba(80,200,120,.28)' : i === at ? 'rgba(255,200,60,.32)' : 'rgba(255,255,255,.08)') + ';border:1px solid rgba(255,255,255,' + (i === at ? '.5' : '.12') + ')'; lad.appendChild(c); });
      const note = el('p', '', T('6 trận liên tiếp, máy mạnh dần tới Siêu khó, mỗi trận một đấu trường. Thua một trận là phải leo lại từ đầu!', '6 bouts in a row, the CPU gets stronger up to Insane, a new arena each bout. Lose once and you start over!') + ' <b>' + T('Kỷ lục', 'Best') + ': ' + (st.tour || 0) + '/' + N + (st.champ ? ' · 👑 ×' + st.champ : '') + '</b>');
      note.style.cssText = 'margin:8px 0 0;font-size:13px;opacity:.85;line-height:1.4';
      const box = el('div', ''); box.appendChild(lad); box.appendChild(note);
      sec(T('Thang leo hạng', 'Ladder') + (at ? ' <em>' + T('đang ở trận ', 'at bout ') + (at + 1) + '</em>' : ''), box);
    }
    if (cfg.mode === 'cpu') sec(G.coop ? T('Bạn đồng hành (máy)', 'CPU partner') : T('Độ khó', 'Difficulty'), segBtns(DIFF.map((d, i) => ({ v: i, html: (G.coop || diffOpen(i) ? '' : '🔒 ') + T(...d) + (st.beat[i] && !G.coop ? ' <i>✓</i>' : ''), locked: !G.coop && !diffOpen(i), lockTip: i ? T('Thắng máy ở mức ', 'Beat the CPU on ') + T(...DIFF[i - 1]) + T(' để mở', ' to unlock') : '' })), cfg.diff, (v) => { cfg.diff = v; save(); }));
    if (G.arenas && cfg.mode !== 'tour') {
      const g = el('div', 'dm-arenas');
      G.arenas.forEach((a, i) => {
        const open = arenaOpen(i), b = el('button', 'dm-ar' + (open ? '' : ' lock')); b.type = 'button'; b.setAttribute('aria-pressed', String(cfg.arena === i));
        const th = el('canvas', 'dm-th'); th.width = 160; th.height = 96; b.appendChild(th);
        b.appendChild(el('span', 'dm-an', (open ? '' : '🔒 ') + T(a.vi, a.en)));
        if (!open) b.appendChild(el('small', 'dm-need', a.need + ' ' + T('điểm hạng', 'rank pts')));
        else if (a.tip) b.appendChild(el('small', 'dm-need', T(a.tip[0], a.tip[1])));
        try { const tc = th.getContext('2d'); if (G.thumb) G.thumb(tc, 160, 96, i); else { tc.fillStyle = a.col || '#445'; tc.fillRect(0, 0, 160, 96); } if (!open) { tc.fillStyle = 'rgba(10,10,25,.55)'; tc.fillRect(0, 0, 160, 96); } } catch (_) { /* */ }
        b.addEventListener('click', () => { if (!open) { H.toast('🔒 ' + T('Cần ', 'Needs ') + a.need + T(' điểm hạng (thắng máy / chơi 2 người)', ' rank points (beat the CPU / play 2P)')); SFX.bad(); return; } SFX.click(); cfg.arena = i; save(); buildMenu(); });
        g.appendChild(b);
      });
      sec(T('Đấu trường', 'Arena') + ' <em>' + T('điểm hạng: ', 'rank points: ') + st.pts + '</em>', g);
    }
    if (G.levels) {
      const g = el('div', 'dm-levels');
      G.levels.forEach((L, i) => {
        const open = i === 0 || (st.lv[i - 1] || 0) > 0, s = st.lv[i] || 0, b = el('button', 'dm-lv' + (open ? '' : ' lock')); b.type = 'button'; b.setAttribute('aria-pressed', String(cfg.level === i));
        b.innerHTML = '<b>' + (open ? i + 1 : '🔒') + '</b><small>' + T(L.vi, L.en) + '</small><span>' + '★'.repeat(s) + '<i>' + '★'.repeat(3 - s) + '</i></span>';
        b.addEventListener('click', () => { if (!open) { H.toast('🔒 ' + T('Hoàn thành màn trước để mở', 'Finish the previous level first')); SFX.bad(); return; } SFX.click(); cfg.level = i; save(); buildMenu(); });
        g.appendChild(b);
      });
      sec(T('Màn chơi', 'Level'), g);
    }
    if (!G.coop && cfg.mode !== 'tour') sec(T('Thắng mấy hiệp?', 'Rounds to win'), segBtns((G.firstOpts || [2, 3, 5]).map((n) => ({ v: n, html: T('Chạm ', 'First to ') + n })), cfg.first, (v) => { cfg.first = v; save(); }));
    for (const o of G.options || []) {
      if (cfg.opt[o.id] == null) cfg.opt[o.id] = o.def;
      sec(T(o.vi, o.en), segBtns(o.choices.map((ch) => ({ v: ch.v, html: T(ch.vi, ch.en) })), cfg.opt[o.id], (v) => { cfg.opt[o.id] = v; save(); }));
    }
    card.appendChild(body);
    const foot = el('div', 'dm-foot');
    const go = el('button', 'dm-go', cfg.mode === 'online' ? '<b style="font-size:20px;line-height:1">🌐</b>' + T('Tạo / vào phòng', 'Create / join room') : '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/></svg>' + T('Bắt đầu', 'Start')); go.type = 'button';
    go.addEventListener('click', () => { SFX.click(); startMatch(); });
    foot.appendChild(go);
    const hint = cfg.mode === 'online' ? (H.isTouch ? T(G.hintTouch[0], G.hintTouch[1]) : T('Phím: W A S D / mũi tên + Space / Enter (như chơi 1 người)', 'Keys: W A S D / arrows + Space / Enter (like 1-player)')) : H.isTouch ? (cfg.mode === 'duo' ? T(G.hintDuo[0], G.hintDuo[1]) : T(G.hintTouch[0], G.hintTouch[1])) : T(G.hintKeys[0], G.hintKeys[1]);
    foot.appendChild(el('p', 'dm-keys', hint));
    card.appendChild(foot);
    menu.appendChild(card);
    requestAnimationFrame(() => { try { go.focus({ preventScroll: true }); } catch (_) { /* */ } });
  }
  function showMenu() { if (net) netLeave(); netWait(null); phase = 'menu'; S = null; match = null; menu.hidden = false; back.hidden = true; buildMenu(); computeView(); }
  function hideMenu() { menu.hidden = true; back.hidden = false; }
  addEventListener('keydown', (e) => { if (phase === 'menu' && !menu.hidden && (e.code === 'Enter' || e.code === 'Space') && document.activeElement === document.body) { e.preventDefault(); startMatch(); } });

  H.on('restart', () => { if (match && match.net) { if (net) netSend({ t: 'pz', on: 0 }); netRematch(); return; } if (phase === 'menu' || !match) showMenu(); else { const keep = cfg; cfg = match.cfg; startMatch(); cfg = keep; } });
  H.onBack(() => { if (phase !== 'menu' && phase !== 'over') return undefined; if (phase === 'over') { showMenu(); return true; } return false; });
  H.on('netjoin', (room) => netRoom(room));
  H.on('pause', () => { if (net && match && match.net) netSend({ t: 'pz', on: 1 }); });
  H.on('resume', () => { if (net && match && match.net) netSend({ t: 'pz', on: 0 }); });
  H.on('safearea', () => computeView());
  new ResizeObserver(resize).observe(area); addEventListener('resize', resize);
  GOV.subs.push(resize); resize(); showMenu();
  H.loop(update, render).start();

  // ----- móc kiểm thử -----
  window.__t = {
    get phase() { return phase; }, get net() { return net; }, get netHold() { return netHold; }, set auto(v) { auto = !!v; }, get auto() { return auto; }, get S() { return S; }, get match() { return match; }, get cfg() { return cfg; }, get st() { return st; }, get view() { return view; }, inp,
    start(o) { Object.assign(cfg, o || {}); startMatch(); }, menu: showMenu,
    skipCount() { if (phase === 'count') tPh = 0.0001; },
    win(i = 0) { if (match) { match.wins[i] = match.cfg.first - 1; roundOver(i); tPh = 0.01; } },
    coopWin(stars = 3) { if (match && G.coop) { roundOver({ ok: true, stars, lines: [] }); tPh = 0.01; } },
    unlockAll() { st.pts = 999; st.beat = [1, 1, 1, 1]; for (let i = 0; i < (G.levels || []).length; i++) st.lv[i] = 3; save(); buildMenu(); },
    w2s, s2w, fx, G
  };
}
