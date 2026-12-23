// Hộp Cát Diệu Kỳ – hộp cát nguyên tố: cát, nước, lửa, dung nham, băng, cây, axit, thuốc nổ…
// 20 thử thách có ngân sách vật liệu, hộp cát tự do có lưu tác phẩm, sổ khám phá 16 phản ứng.
import { Hub, T, app, snd, store, particles, rr, txt, wrap, pill, IC, star, clamp, lerp, shade, fmt } from './kit.js';
import { E, KIND, REACT, makeWorld, step, set, get, countIn, total, encode, decode } from './sim.js';
import { LEVELS, GW, GH, START_TOOLS } from './levels.js';

const NAMES = {
  [E.SAND]: ['Cát', 'Sand'], [E.WATER]: ['Nước', 'Water'], [E.STONE]: ['Đá', 'Stone'], [E.WOOD]: ['Gỗ', 'Wood'], [E.FIRE]: ['Lửa', 'Fire'], [E.LAVA]: ['Dung nham', 'Lava'],
  [E.ICE]: ['Băng', 'Ice'], [E.PLANT]: ['Cây', 'Plant'], [E.SEED]: ['Hạt giống', 'Seed'], [E.OIL]: ['Dầu', 'Oil'], [E.ACID]: ['Axit', 'Acid'], [E.POWDER]: ['Thuốc nổ', 'Powder'],
  [E.GLASS]: ['Thủy tinh', 'Glass'], [E.CLOUD]: ['Mây', 'Cloud'], [E.SNOW]: ['Tuyết', 'Snow'], [E.STEAM]: ['Hơi nước', 'Steam'], [E.SMOKE]: ['Khói', 'Smoke'], [E.FLOWER]: ['Hoa', 'Flower'], [E.ASH]: ['Tro', 'Ash'], 99: ['Tẩy', 'Eraser']
};
const RNAMES = {
  steam: ['Bốc hơi', 'Boiling', 'Nước + lửa/dung nham → hơi nước', 'Water + fire/lava → steam'], stone: ['Đá nguội', 'Cooling', 'Dung nham + nước → đá', 'Lava + water → stone'], glass: ['Nung thủy tinh', 'Glassmaking', 'Cát + dung nham → thủy tinh', 'Sand + lava → glass'],
  burn: ['Cháy', 'Burning', 'Lửa + gỗ/cây → cháy', 'Fire + wood/plant → flames'], grow: ['Sinh trưởng', 'Growth', 'Cây + nước → cây lớn', 'Plant + water → more plant'], bloom: ['Nở hoa', 'Blossom', 'Hạt giống + đất + nước → hoa', 'Seed + ground + water → flower'],
  oilfire: ['Dầu bốc cháy', 'Oil fire', 'Dầu + lửa → cháy dữ dội', 'Oil + fire → fierce blaze'], acid: ['Ăn mòn', 'Corrosion', 'Axit + vật chất → tan biến', 'Acid + matter → dissolves'], boom: ['Bùm!', 'Boom!', 'Thuốc nổ + lửa → nổ tung', 'Powder + fire → explosion'],
  melt: ['Tan chảy', 'Melting', 'Băng + nhiệt → nước', 'Ice + heat → water'], freeze: ['Đóng băng', 'Freezing', 'Băng + nước → băng lan rộng', 'Ice + water → spreading ice'], rain: ['Mưa', 'Rain', 'Mây → mưa', 'Cloud → rain'],
  condense: ['Ngưng tụ', 'Condensing', 'Hơi nước nguội → nước', 'Cooling steam → water'], snowmelt: ['Tuyết tan', 'Snowmelt', 'Tuyết + nhiệt → nước', 'Snow + heat → water'], ash: ['Tro tàn', 'Ashes', 'Gỗ cháy hết → tro', 'Burnt-out wood → ash'], lavaice: ['Nóng gặp lạnh', 'Fire & ice', 'Dung nham + băng → đá + nước', 'Lava + ice → stone + water']
};
const P = store('v1', { stars: [], found: [], slots: [null, null, null], brush: 1, used: 0 });
const fx = particles();
let scene = 'title', W = null, mode = 'chal', li = 0, tools = {}, left = {}, used = 0, tool = E.SAND, brush = P.brush, speed = 1, paused = false, goalT = 0, won = null, lastPaint = null, frameAcc = 0, flash = 0, newFound = [];
let img = null, imgCtx = null, imgData = null, buf32 = null, light = null, lightCtx = null, lightData = null;
const demo = { W: null };

// ---------- màu ----------
const LUT = new Uint32Array(32 * 256);
function pack(r, g, b, a = 255) { return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255); }
function hex(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
const BASE = { [E.SAND]: '#e6c27a', [E.WATER]: '#2f86e0', [E.STONE]: '#7c7888', [E.WOOD]: '#8a5a33', [E.SMOKE]: '#5a5560', [E.STEAM]: '#d8e4ee', [E.ICE]: '#b8e6ff', [E.PLANT]: '#3fae4a', [E.SEED]: '#c79a5b', [E.OIL]: '#3d2c3e', [E.ACID]: '#8cf03c', [E.POWDER]: '#4a4650', [E.GLASS]: '#a6e8e0', [E.CLOUD]: '#eef2ff', [E.SNOW]: '#f8fbff', [E.ASH]: '#a09a92', [E.SPROUT]: '#5cc85a' };
const FLOWERS = ['#ff6b9d', '#ffd166', '#c38cff', '#ff8a5c', '#6fc3ff', '#ff5d73'];
const FL_P = FLOWERS.map((h) => { const [r, g, b] = hex(h); return pack(r, g, b); }), FL_C = pack(255, 230, 120);
(function buildLUT() {
  for (const k in BASE) {
    const [r, g, b] = hex(BASE[k]), id = +k;
    for (let s = 0; s < 256; s++) {
      let v = (s / 255 - 0.5) * 0.16, a = 255;
      if (id === E.WOOD) v = ((s % 7) < 2 ? -0.12 : 0.02) + (s / 255 - 0.5) * 0.06;
      if (id === E.WATER) v = (s / 255 - 0.5) * 0.08, a = 225;
      if (id === E.SMOKE) a = 120 + (s % 60); if (id === E.STEAM) a = 110 + (s % 70); if (id === E.GLASS) a = 170; if (id === E.ICE) a = 235; if (id === E.CLOUD) a = 230;
      if (id === E.PLANT && s === 255) { LUT[id * 256 + s] = pack(46, 122, 52); continue; }
      const f = (c) => clamp(Math.round(v >= 0 ? c + (255 - c) * v : c * (1 + v)), 0, 255);
      LUT[id * 256 + s] = pack(f(r), f(g), f(b), a);
    }
  }
})();
function render(Wd, t) {
  const n = Wd.n, T = Wd.t, L = Wd.life, Sh = Wd.shade;
  if (!Wd.cache) { const c = {}; c.img = document.createElement('canvas'); c.img.width = Wd.w; c.img.height = Wd.h; c.imgCtx = c.img.getContext('2d'); c.imgData = c.imgCtx.createImageData(Wd.w, Wd.h); c.buf32 = new Uint32Array(c.imgData.data.buffer);
    c.light = document.createElement('canvas'); c.light.width = Math.ceil(Wd.w / 3); c.light.height = Math.ceil(Wd.h / 3); c.lightCtx = c.light.getContext('2d'); c.lightData = c.lightCtx.createImageData(c.light.width, c.light.height); Wd.cache = c; }
  ({ img, imgCtx, imgData, buf32, light, lightCtx, lightData } = Wd.cache);
  const ld = lightData.data; ld.fill(0); const lw = light.width; const ph = (t * 7) | 0;
  for (let i = 0; i < n; i++) {
    const ty = T[i];
    if (ty === 0) { buf32[i] = 0; continue; }
    let c;
    if (ty === E.FIRE) { const k = clamp(L[i] / 40, 0, 1), fl = ((Sh[i] + ph * 37) & 63) / 63; c = pack(255, Math.round(90 + 150 * k * (0.6 + 0.4 * fl)), Math.round(30 * k), 255); }
    else if (ty === E.LAVA) { const fl = (((Sh[i] + ph * 11) & 127) / 127); c = pack(255, Math.round(70 + 80 * fl), 20, 255); }
    else if (ty === E.FLOWER) { const l = L[i]; c = l === 9 ? FL_C : FL_P[l % 6]; }
    else if (ty === E.WATER) { const w = (Sh[i] + ph * 3) & 255; c = LUT[ty * 256 + w]; }
    else c = LUT[ty * 256 + Sh[i]];
    buf32[i] = c;
    if (ty === E.FIRE || ty === E.LAVA) { const x = i % Wd.w, y = (i / Wd.w) | 0, j = ((y / 3) | 0) * lw + ((x / 3) | 0); const o = j * 4; ld[o] = 255; ld[o + 1] = Math.min(255, ld[o + 1] + (ty === E.FIRE ? 40 : 12)); ld[o + 2] = 40; ld[o + 3] = Math.min(255, ld[o + 3] + (ty === E.FIRE ? 34 : 7)); }
  }
  imgCtx.putImageData(imgData, 0, 0); lightCtx.putImageData(lightData, 0, 0);
}

// ---------- vào màn ----------
function sandSize() { const r = view(); const cs = S.W < 600 ? 3 : 4; return [clamp(Math.floor(r.w / cs), 80, 320), clamp(Math.floor(r.h / cs), 80, 240)]; }
function startLevel(i) {
  mode = 'chal'; li = i; const L = LEVELS[i]; W = makeWorld(GW, GH, 1234 + i); L.build(W);
  tools = { ...L.tools }; left = { ...L.tools }; used = 0; tool = +Object.keys(tools)[0]; speed = 1; paused = false; goalT = 0; won = null; newFound = []; W.found.clear();
  scene = 'play'; Hub.started(); fx.clear();
}
function startSand(slot) {
  mode = 'sand'; const [w, h] = sandSize();
  W = (slot != null && P.slots[slot] && decode(P.slots[slot].d, 99)) || makeWorld(w, h, (Math.random() * 1e9) | 0);
  if (slot == null) { for (let x = 0; x < W.w; x++) for (let y = W.h - 4; y < W.h; y++) set(W, x, y, E.STONE); }
  tools = {}; left = {}; sandTools().forEach((t) => (tools[t] = Infinity)); tools[99] = Infinity; tool = E.SAND; speed = 1; paused = false; won = null; W.found.clear();
  scene = 'play'; Hub.started(); fx.clear();
}
function sandTools() { const s = new Set(START_TOOLS); LEVELS.forEach((L, i) => { if (P.stars[i] && L.unlock) s.add(L.unlock); }); return [...s]; }
// ---------- bố cục ----------
let S;
function isLand() { return S.W > S.H * 1.05; }
function sideW() { return clamp(S.W * 0.24, 156, 230); }
function panelRect() { const sa = Hub.safe; if (isLand()) { const pw = clamp(S.W * 0.26, 166, 250), top = 8 + sa.t; return { x: S.W - pw - sa.r - 6, y: top, w: pw, h: S.H - top - 8 - sa.b }; } const top = 58 + sa.t; const n = Object.keys(tools).length + 0; const cols = S.W > 500 ? 6 : 4, rows = Math.ceil(n / cols); const ph = rows * 52 + 58; return { x: sa.l, y: S.H - ph - sa.b, w: S.W - sa.l - sa.r, h: ph, cols }; }
// màn ngang: cột trái (tiêu đề, mục tiêu, nút điều khiển) + cột phải (vật liệu) để hộp cát cao trọn màn hình
function view() { const sa = Hub.safe, land = isLand(), top = land ? 8 + sa.t : 58 + sa.t; if (!W || scene !== 'play') return { x: sa.l + 6, y: top, w: S.W - 12 - sa.l - sa.r - (land ? clamp(S.W * 0.26, 166, 250) + sideW() : 0), h: S.H - top - (land ? 8 : 200) - sa.b }; const p = panelRect(); const ax = land ? sa.l + 6 + sideW() + 8 : sa.l + 6, ay = top, aw = land ? p.x - ax - 8 : S.W - 12 - sa.l - sa.r, ah = land ? S.H - ay - 8 - sa.b : p.y - ay - 6; const sc = Math.min(aw / W.w, ah / W.h); return { x: ax + (aw - W.w * sc) / 2, y: ay + (ah - W.h * sc) / 2, w: W.w * sc, h: W.h * sc, sc }; }

// ---------- vẽ cọ ----------
const BR = [1, 2, 4, 7];
function paint(gx, gy) {
  if (won) return; const r = BR[brush];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r + r * 0.6) continue; const x = gx + dx, y = gy + dy; if (x < 0 || y < 0 || x >= W.w || y >= W.h) continue;
    const i = y * W.w + x, cur = W.t[i];
    if (tool === 99) { if (cur !== 0) { W.t[i] = 0; } continue; }
    if (cur !== 0 && KIND[cur] !== 4) continue;
    const k = KIND[tool]; if ((k === 2 || k === 3 || tool === E.FIRE) && Math.random() < 0.45) continue;
    if (mode === 'chal') { if (left[tool] <= 0) { if (!paint.warned) { paint.warned = true; snd.bad(); Hub.toast(T('Hết ', 'Out of ') + T(...NAMES[tool]).toLowerCase()); } return; } left[tool]--; used++; }
    set(W, x, y, tool);
  }
}
function paintLine(x0, y0, x1, y1) { const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), n = Math.max(1, Math.ceil(d / Math.max(1, BR[brush] * 0.7))); for (let k = 0; k <= n; k++) paint(Math.round(lerp(x0, x1, k / n)), Math.round(lerp(y0, y1, k / n))); }
function toGrid(x, y) { const v = view(); return [Math.floor((x - v.x) / v.sc), Math.floor((y - v.y) / v.sc)]; }
let painting = null, hiss = 0;

// ---------- mục tiêu ----------
function goalVal(g) {
  if (g.k === 'zone') return [countIn(W, g.t, ...g.z), g.n];
  if (g.k === 'none') { const n = total(W, g.t); return [n <= 5 ? 1 : 0, 1, n]; }
  if (g.k === 'make') return [total(W, g.t), g.n];
  return [0, 1];
}
function goalOk(g) { if (g.k === 'all') return g.list.every(goalOk); const [v, n] = goalVal(g); return v >= n; }
function goalText(g) {
  if (g.k === 'all') return g.list.map(goalText).join(' · ');
  const nm = T(...NAMES[g.t]).toLowerCase(), [v, n, rem] = goalVal(g);
  if (g.k === 'zone') return nm + T(' trong vùng: ', ' in zone: ') + Math.min(v, n) + '/' + n;
  if (g.k === 'none') return T('Còn ', 'Left: ') + rem + ' ' + nm;
  return nm + ': ' + Math.min(v, n) + '/' + n;
}
function budgetTotal() { let n = 0; for (const k in tools) n += tools[k]; return n; }
function starsFor() { const r = used / budgetTotal(); return r <= 0.5 ? 3 : r <= 0.8 ? 2 : 1; }
function checkFound() {
  for (const r of W.found) { if (!P.found.includes(r)) { P.found.push(r); newFound.push(r); fx.text(S.W / 2, 110, T('Khám phá: ', 'Discovered: ') + T(...RNAMES[r].slice(0, 2)), '#ffe066', 18); snd.good(); P.$save(); if (P.found.length >= 8) Hub.unlock('found8'); if (P.found.length >= REACT.length) Hub.unlock('found_all'); if (r === 'boom') Hub.unlock('boom'); if (r === 'bloom') Hub.unlock('bloom'); } }
  W.found.clear();
}
function win() {
  const st = starsFor(); won = { st, t0: S.t, rec: st > (P.stars[li] || 0) };
  if (Hub.race && Hub.race.on) Hub.gameOver({ won: true, record: false, delay: 900 }); // [w25] Đua online: về đích
  const prevUnl = P.stars[li]; P.stars[li] = Math.max(P.stars[li] || 0, st); P.$save();
  snd.fanfare(); for (let k = 0; k < 4; k++) setTimeout(() => fx.burst(Math.random() * S.W, S.H * 0.3, ['#ffd166', '#ff6b9d', '#7cf0c4', '#9ad0ff'], 26, 220, { g: 160, life: 1.1 }), k * 180);
  Hub.unlock('first'); const done = P.stars.filter((x) => x).length; if (done >= 10) Hub.unlock('ten'); if (done >= LEVELS.length) Hub.unlock('all');
  if (LEVELS.every((_, i) => P.stars[i] === 3)) Hub.unlock('perfect');
  const totalStars = P.stars.reduce((a, b) => a + (b || 0), 0); Hub.saveScore(totalStars, { mode: 'stars' });
  if (!prevUnl && LEVELS[li].unlock) won.unl = LEVELS[li].unlock;
}

// ---------- màn hình ----------
function bgGrad(ctx, W2, H) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c1a33'); g.addColorStop(1, '#2d2140'); ctx.fillStyle = g; ctx.fillRect(0, 0, W2, H); }
function topBar(ctx, W2, title, sub) {
  const sa = Hub.safe; ctx.fillStyle = 'rgba(12,10,26,.75)'; ctx.fillRect(0, 0, W2, 56 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 6 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#2a1840', icon: IC.back, r: 22, flat: true }))) back();
  txt(ctx, title, 62 + sa.l + mbX(), 21 + sa.t, 16, '#fff', 'left', 900, W2 - 230);
  if (sub) txt(ctx, sub, 62 + sa.l + mbX(), 41 + sa.t, 12, '#ffd98a', 'left', 700, W2 - 230);
}
function back() { if (scene === 'play') { scene = mode === 'chal' ? 'levels' : 'title'; W = null; return true; } if (scene !== 'title') { scene = 'title'; return true; } return undefined; }
function swatch(ctx, x, y, r, t) {
  if (t === 99) { ctx.fillStyle = '#f4f4f8'; rr(ctx, x - r, y - r * 0.6, r * 2, r * 1.2, 4); ctx.fill(); ctx.fillStyle = '#ff7a8a'; rr(ctx, x - r, y - r * 0.6, r * 0.8, r * 1.2, 4); ctx.fill(); return; }
  const c = t === E.FIRE ? '#ff9a2e' : t === E.LAVA ? '#ff5a1a' : BASE[t] || '#888';
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); g.addColorStop(0, shade(c, 0.35)); g.addColorStop(1, shade(c, -0.15)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  // hạt li ti
  ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 4; k++) { ctx.fillRect(x - r * 0.5 + (k * 7 % 9) * r * 0.1, y - r * 0.4 + (k * 5 % 7) * r * 0.12, 2, 2); }
  if (t === E.FIRE) { ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.moveTo(x, y - r * 0.7); ctx.quadraticCurveTo(x + r * 0.6, y, x, y + r * 0.6); ctx.quadraticCurveTo(x - r * 0.6, y, x, y - r * 0.7); ctx.fill(); }
}
function playScreen(ctx, W2, H, dt) {
  bgGrad(ctx, W2, H);
  const v = view();
  // khung lưới
  ctx.fillStyle = '#0d0b18'; rr(ctx, v.x - 4, v.y - 4, v.w + 8, v.h + 8, 10); ctx.fill();
  const bgG = ctx.createLinearGradient(0, v.y, 0, v.y + v.h); bgG.addColorStop(0, '#20263f'); bgG.addColorStop(1, '#141826'); ctx.fillStyle = bgG; ctx.fillRect(v.x, v.y, v.w, v.h);
  // vùng mục tiêu
  if (mode === 'chal') { const g = LEVELS[li].goal; (g.k === 'all' ? g.list : [g]).forEach((gg) => { if (gg.k !== 'zone') return; const [x0, y0, x1, y1] = gg.z; ctx.save(); ctx.setLineDash([6, 5]); ctx.lineDashOffset = -S.t * 12; ctx.strokeStyle = goalOk(gg) ? '#7cf0c4' : '#ffd166'; ctx.lineWidth = 2; ctx.strokeRect(v.x + x0 * v.sc, v.y + y0 * v.sc, (x1 - x0) * v.sc, (y1 - y0) * v.sc); ctx.restore(); ctx.fillStyle = 'rgba(255,209,102,.06)'; ctx.fillRect(v.x + x0 * v.sc, v.y + y0 * v.sc, (x1 - x0) * v.sc, (y1 - y0) * v.sc); if (gg.t === E.PLANT) star(ctx, v.x + (x0 + x1) / 2 * v.sc, v.y + (y0 - 6) * v.sc, 10, '#ffd166'); }); }
  render(W, S.t);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(img, v.x, v.y, v.w, v.h); ctx.imageSmoothingEnabled = true;
  if (W.count[E.FIRE] + W.count[E.LAVA] > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; const gw = v.sc * 3; ctx.drawImage(light, v.x - gw, v.y - gw, v.w + gw * 2, v.h + gw * 2); ctx.drawImage(light, v.x, v.y, v.w, v.h); ctx.restore(); }
  // viền kính + bóng trong (chiều sâu cho hộp cát)
  { ctx.save(); const ig = ctx.createLinearGradient(0, v.y, 0, v.y + 26); ig.addColorStop(0, 'rgba(0,0,0,.35)'); ig.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = ig; ctx.fillRect(v.x, v.y, v.w, 26);
    ctx.strokeStyle = 'rgba(160,200,255,.22)'; ctx.lineWidth = 2; rr(ctx, v.x - 1, v.y - 1, v.w + 2, v.h + 2, 4); ctx.stroke();
    ctx.globalAlpha = 0.07; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.lineTo(v.x + v.w * 0.35, v.y); ctx.lineTo(v.x + v.w * 0.12, v.y + v.h); ctx.lineTo(v.x, v.y + v.h); ctx.closePath(); ctx.fill(); ctx.restore(); }
  // con trỏ cọ
  if (!Hub.isTouch && S.mx >= v.x && S.mx <= v.x + v.w && S.my >= v.y && S.my <= v.y + v.h) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(S.mx, S.my, (BR[brush] + 0.5) * v.sc, 0, 7); ctx.stroke(); }
  // thanh trên (dọc) / cột trái (ngang)
  const sa = Hub.safe, landL = isLand();
  const title = mode === 'chal' ? (li + 1) + '. ' + T(LEVELS[li].vi, LEVELS[li].en) : T('Hộp cát tự do', 'Free sandbox');
  const sub = mode === 'chal' ? goalText(LEVELS[li].goal) : T('Đã khám phá ', 'Discovered ') + P.found.length + '/' + REACT.length;
  const ctl = [];
  ctl.push(['spd', () => pill('×' + speed, { color: speed > 1 ? '#ffb84a' : '#3b3460', ink: speed > 1 ? '#3a2200' : '#fff', size: 15, r: 22 }), () => { speed = speed === 1 ? 3 : 1; }]);
  ctl.push(['pause', () => pill('', { color: paused ? '#ffb84a' : '#3b3460', icon: paused ? IC.play : (c, x, y, s, k) => { c.fillStyle = k; c.fillRect(x - s * 0.55, y - s * 0.6, s * 0.38, s * 1.2); c.fillRect(x + s * 0.17, y - s * 0.6, s * 0.38, s * 1.2); }, r: 22 }), () => { paused = !paused; }]);
  ctl.push(['reset', () => pill('', { color: '#3b3460', icon: IC.redo, r: 22 }), () => { if (mode === 'chal') startLevel(li); else { const [w, h] = [W.w, W.h]; W = makeWorld(w, h, (Math.random() * 1e9) | 0); for (let x = 0; x < w; x++) for (let y = h - 4; y < h; y++) set(W, x, y, E.STONE); } }]);
  if (mode === 'sand') ctl.push(['save', () => pill('', { color: '#3b3460', icon: (c, x, y, s, k) => { c.strokeStyle = k; c.lineWidth = s * 0.22; rr(c, x - s * 0.7, y - s * 0.7, s * 1.4, s * 1.4, s * 0.2); c.stroke(); c.fillStyle = k; c.fillRect(x - s * 0.35, y - s * 0.7, s * 0.7, s * 0.45); }, r: 22 }), () => { scene = 'slots'; }]);
  if (!landL) {
    topBar(ctx, W2, title, sub);
    let bx = W2 - 8 - sa.r - 44;
    for (const [id, mk, fn] of ctl) { if (S.button(id, bx, 6 + sa.t, 44, 44, mk())) fn(); bx -= 50; }
  } else {
    const lw = sideW(), lx = sa.l + 6, ly = 8 + sa.t, lh = H - ly - 8 - sa.b;
    ctx.fillStyle = 'rgba(12,10,26,.82)'; rr(ctx, lx, ly, lw, lh, 18); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1; ctx.stroke();
    if (S.button('back', lx + 8, ly + 8 + mbX(), 44, 44, pill('', { color: '#ffffff', ink: '#2a1840', icon: IC.back, r: 22, flat: true }))) back();
    if (mode === 'chal') { const st = won ? won.st : starsFor(); for (let k = 0; k < 3; k++) star(ctx, lx + 70 + k * 22, ly + 30, 8, k < st ? '#ffd166' : 'rgba(255,255,255,.18)'); }
    const tx = lx + (Hub.isTouch ? 20 : 12), tw = lw - (Hub.isTouch ? 32 : 24); // chừa mép trái cho nút nổi của cổng game trên máy cảm ứng
    let ty = ly + 66 + mbX(); ty += wrap(ctx, title, tx, ty, 15, '#fff', tw, 1.25, 'left', 900);
    ty += 4; ty += wrap(ctx, sub, tx, ty, 12, '#ffd98a', tw, 1.3, 'left', 700);
    if (mode === 'chal' && ty + 60 < ly + lh - 70) { ty += 10; ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(tx, ty - 6, tw, 1); wrap(ctx, T(LEVELS[li].hvi, LEVELS[li].hen), tx, ty + 8, 12, 'rgba(232,222,255,.78)', tw, 1.35, 'left', 600); }
    const n = ctl.length, bsz = Math.min(48, (lw - 16 - (n - 1) * 6) / n), gx = lx + (lw - (n * bsz + (n - 1) * 6)) / 2;
    ctl.forEach(([id, mk, fn], i) => { if (S.button(id, gx + i * (bsz + 6), ly + lh - bsz - 10, bsz, bsz, mk())) fn(); });
  }
  // bảng nguyên tố
  const p = panelRect(); ctx.fillStyle = 'rgba(12,10,26,.82)'; rr(ctx, p.x, p.y, p.w, p.h, isLand() ? 0 : 18); ctx.fill();
  const list = Object.keys(tools).map(Number); const land = isLand();
  const cols = land ? 2 : p.cols, cw = (p.w - 16) / cols, ch = land ? Math.min(56, (p.h - 70) / Math.ceil(list.length / 2) - 4) : 46;
  list.forEach((t, i) => {
    const c = i % cols, r = Math.floor(i / cols), x = p.x + 8 + c * cw, y = p.y + 8 + r * (ch + 4);
    if (S.button('t' + t, x + 2, y, cw - 4, ch, (cx, X, Y, w, h, st) => {
      rr(cx, X, Y, w, h, 12); cx.fillStyle = tool === t ? 'rgba(255,209,102,.22)' : st.hot ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.06)'; cx.fill(); if (tool === t) { cx.strokeStyle = '#ffd166'; cx.lineWidth = 2; cx.stroke(); }
      swatch(cx, X + 18, Y + h / 2, Math.min(11, h * 0.26), t);
      txt(cx, T(...NAMES[t]), X + 34, Y + h / 2 - (mode === 'chal' ? 6 : 0), 13, '#fff', 'left', 800, w - 40);
      if (mode === 'chal') { const l = left[t], tot = tools[t]; rr(cx, X + 34, Y + h / 2 + 7, w - 44, 5, 3); cx.fillStyle = 'rgba(255,255,255,.15)'; cx.fill(); rr(cx, X + 34, Y + h / 2 + 7, (w - 44) * l / tot, 5, 3); cx.fillStyle = l > tot * 0.2 ? '#7cf0c4' : '#ff7a8a'; cx.fill(); }
    })) { tool = t; paint.warned = false; snd.pop(1 + i * 0.05); }
  });
  // cỡ cọ
  const by = land ? p.y + p.h - 54 : p.y + p.h - 50, bw = (p.w - 16) / 4;
  for (let b = 0; b < 4; b++) if (S.button('b' + b, p.x + 8 + b * bw + 2, by, bw - 4, 42, (cx, X, Y, w, h, st) => { rr(cx, X, Y, w, h, 12); cx.fillStyle = brush === b ? '#ffd166' : st.hot ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.07)'; cx.fill(); cx.fillStyle = brush === b ? '#3a2200' : '#fff'; cx.beginPath(); cx.arc(X + w / 2, Y + h / 2, 2.5 + b * 3.2, 0, 7); cx.fill(); })) { brush = b; P.brush = b; P.$save(); }
  if (mode === 'chal' && !won && !land) { const st = starsFor(); for (let k = 0; k < 3; k++) star(ctx, W2 / 2 - 24 + k * 24, v.y + v.h + 2 - 14, 8, k < st ? '#ffd166' : 'rgba(255,255,255,.18)'); }
  // thắng
  if (won) winCard(ctx, W2, H);
}
function winCard(ctx, W2, H) {
  ctx.fillStyle = 'rgba(8,6,20,.55)'; ctx.fillRect(0, 0, W2, H);
  S.fit(340, 300, (c, w, h) => {
    rr(c, 0, 0, w, h, 24); c.fillStyle = '#231c44'; c.fill(); c.strokeStyle = '#ffd166'; c.lineWidth = 2; c.stroke();
    txt(c, T('Hoàn thành!', 'Complete!'), w / 2, 40, 26, '#fff', 'center', 900);
    const at = S.t - won.t0; for (let k = 0; k < 3; k++) star(c, w / 2 - 50 + k * 50, 96, 20 * (k < won.st ? Math.min(1, Math.max(0.05, at * 3 - k * 0.5)) : 1), k < won.st ? '#ffd166' : 'rgba(255,255,255,.15)');
    txt(c, T('Đã dùng ', 'Used ') + used + '/' + budgetTotal() + T(' ô vật liệu', ' cells of material'), w / 2, 140, 13, '#d8d0ff', 'center', 700);
    if (won.unl) { swatch(c, w / 2 - 80, 176, 12, won.unl); txt(c, T('Mở khóa trong hộp cát: ', 'Unlocked for the sandbox: ') + T(...NAMES[won.unl]), w / 2 - 60, 176, 13, '#7cf0c4', 'left', 800, 220); }
    if (S.button('wr', 20, h - 70, (w - 52) / 2, 48, pill(T('Chơi lại', 'Retry'), { color: '#4a3f80', icon: IC.redo }))) startLevel(li);
    const nx = li < LEVELS.length - 1;
    if (S.button('wn', 32 + (w - 52) / 2, h - 70, (w - 52) / 2, 48, pill(nx ? T('Màn tiếp', 'Next') : T('Danh sách', 'Levels'), { color: '#e0892a', icon: nx ? IC.play : IC.menu }))) { if (nx) startLevel(li + 1); else scene = 'levels'; }
  });
}
function titleScreen(ctx, W2, H, dt) {
  bgGrad(ctx, W2, H);
  // thế giới minh họa chạy nền
  if (!demo.W || demo.w !== W2 || demo.h !== H) { const cw = Math.ceil(W2 / 5), ch = Math.ceil(H / 5); demo.W = makeWorld(cw, ch, 5); demo.w = W2; demo.h = H; for (let x = 0; x < cw; x++) { const hh = 3 + Math.round(4 + 3 * Math.sin(x / 9)); for (let y = ch - hh; y < ch; y++) set(demo.W, x, y, E.STONE); } for (let k = 0; k < 6; k++) { const x = Math.round(cw * (0.1 + k * 0.16)); for (let y = ch - 16; y < ch - 10; y++) set(demo.W, x, y, E.WOOD); } }
  const D = demo.W; if (dt > 0) { const t = S.t; [[0.18, E.SAND], [0.5, E.WATER], [0.82, E.SAND], [0.35, E.SEED], [0.66, E.LAVA]].forEach(([fx2, ty], k) => { if (Math.random() < (ty === E.SEED ? 0.04 : ty === E.LAVA ? 0.15 : 0.6)) set(D, Math.round(D.w * fx2 + Math.sin(t * 0.7 + k) * D.w * 0.05), 2, ty); }); step(D); if (total(D, E.WATER) + total(D, E.SAND) > D.n * 0.35) { demo.W = null; } }
  if (demo.W) { render(D, S.t); ctx.globalAlpha = 0.55; ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0, W2, H); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 1; }
  ctx.fillStyle = 'rgba(16,12,32,.45)'; ctx.fillRect(0, 0, W2, H);
  const sa = Hub.safe, land = W2 > H * 1.2, tx = land ? W2 * 0.3 : W2 / 2, ty = land ? H * 0.42 : H * 0.24;
  ctx.save(); ctx.shadowColor = 'rgba(255,190,90,.7)'; ctx.shadowBlur = 20; txt(ctx, T('Hộp Cát', 'Magic'), tx, ty - 26, Math.min(54, (land ? W2 / 2 : W2) * 0.13), '#ffe7b0', 'center', 900); txt(ctx, T('Diệu Kỳ', 'Sandbox'), tx, ty + 28, Math.min(54, (land ? W2 / 2 : W2) * 0.13), '#ffd166', 'center', 900); ctx.restore();
  txt(ctx, T('Cát · nước · lửa · dung nham · băng · cây…', 'Sand · water · fire · lava · ice · plants…'), tx, ty + 70, 14, '#e8deff', 'center', 700, (land ? W2 / 2 : W2) - 30);
  const bw = Math.min(300, (land ? W2 * 0.42 : W2) - 48), bx = (land ? W2 * 0.72 : W2 / 2) - bw / 2; let y = land ? H / 2 - 100 : Math.max(ty + 110, H * 0.48);
  const done = P.stars.filter((x) => x).length;
  if (S.button('chal', bx, y, bw, 56, pill(T('Thử thách', 'Challenges') + '  ' + done + '/' + LEVELS.length, { color: '#e0892a', size: 19 }))) scene = 'levels';
  y += 68; if (S.button('sand', bx, y, bw, 56, pill(T('Hộp cát tự do', 'Free sandbox'), { color: '#3a8ee6', size: 19 }))) startSand(null);
  y += 68; if (S.button('book', bx, y, bw, 56, pill(T('Sổ khám phá', 'Discovery book') + '  ' + P.found.length + '/' + REACT.length, { color: '#6d4fd6', icon: IC.book }))) scene = 'book';
  y += 68; if (S.button('load', bx, y, bw, 48, pill(T('Tác phẩm đã lưu', 'Saved creations'), { color: '#3b3460', size: 15 }))) scene = 'slots';
}
function levelsScreen(ctx, W2, H) {
  bgGrad(ctx, W2, H); const sa = Hub.safe; topBar(ctx, W2, T('Thử thách', 'Challenges'), '★ ' + P.stars.reduce((a, b) => a + (b || 0), 0) + '/' + LEVELS.length * 3);
  const cols = W2 > 900 ? 5 : W2 > 620 ? 4 : W2 > 380 ? 3 : 2, gap = 10, cw = Math.min(170, (W2 - 20 - sa.l - sa.r - gap * (cols - 1)) / cols), ch = 82;
  const rows = Math.ceil(LEVELS.length / cols), totalH = rows * (ch + gap); S.scrollMax = Math.max(0, totalH - (H - 70 - sa.t - sa.b)); S.scroll = clamp(S.scroll || 0, 0, S.scrollMax);
  const x0 = W2 / 2 - (cols * (cw + gap) - gap) / 2, y0 = 68 + sa.t - S.scroll;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 58 + sa.t, W2, H); ctx.clip();
  LEVELS.forEach((L, i) => {
    const x = x0 + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (ch + gap); if (y > H || y + ch < 50) return;
    const open = i === 0 || P.stars[i - 1] || P.stars[i]; const st = P.stars[i] || 0;
    if (S.button('L' + i, x, y, cw, ch, (c, X, Y, w, h, s) => { c.globalAlpha = open ? 1 : 0.45; rr(c, X, Y, w, h, 16); const g = c.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, s.hot ? '#3d3470' : '#302a5a'); g.addColorStop(1, '#241f45'); c.fillStyle = g; c.fill(); c.strokeStyle = st === 3 ? '#ffd166' : 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.stroke();
      txt(c, String(i + 1), X + 16, Y + 20, 18, '#ffd166', 'left', 900); txt(c, T(L.vi, L.en), X + 12, Y + 46, 13, '#fff', 'left', 800, w - 20);
      for (let k = 0; k < 3; k++) star(c, X + w - 46 + k * 15, Y + 20, 6, k < st ? '#ffd166' : 'rgba(255,255,255,.2)');
      if (L.unlock && !st) { swatch(c, X + w - 18, Y + h - 16, 7, L.unlock); }
      if (!open) IC.lock(c, X + w / 2, Y + h - 16, 7, '#fff'); c.globalAlpha = 1; })) { if (open) startLevel(i); else { snd.bad(); Hub.toast(T('Qua màn trước để mở', 'Clear the previous level first')); } }
  });
  ctx.restore();
}
function bookScreen(ctx, W2, H) {
  bgGrad(ctx, W2, H); const sa = Hub.safe; topBar(ctx, W2, T('Sổ khám phá', 'Discovery book'), P.found.length + '/' + REACT.length + T(' phản ứng', ' reactions'));
  const cols = W2 > 700 ? 2 : 1, cw = Math.min(420, (W2 - 30) / cols), ch = 58, x0 = W2 / 2 - (cols * (cw + 10) - 10) / 2;
  const rows = Math.ceil(REACT.length / cols); S.scrollMax = Math.max(0, rows * (ch + 8) - (H - 74 - sa.t - sa.b)); S.scroll = clamp(S.scroll || 0, 0, S.scrollMax);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 58 + sa.t, W2, H); ctx.clip();
  REACT.forEach((r, i) => { const x = x0 + (i % cols) * (cw + 10), y = 68 + sa.t + Math.floor(i / cols) * (ch + 8) - S.scroll; const ok = P.found.includes(r), nm = RNAMES[r];
    rr(ctx, x, y, cw, ch, 14); ctx.fillStyle = ok ? 'rgba(124,240,196,.12)' : 'rgba(255,255,255,.05)'; ctx.fill();
    txt(ctx, ok ? T(nm[0], nm[1]) : '???', x + 14, y + 20, 15, ok ? '#7cf0c4' : 'rgba(255,255,255,.5)', 'left', 900, cw - 28);
    txt(ctx, ok ? T(nm[2], nm[3]) : T('Thử trộn các nguyên tố để tìm ra…', 'Mix elements to find out…'), x + 14, y + 41, 12, ok ? '#e8e2ff' : 'rgba(255,255,255,.35)', 'left', 700, cw - 28); });
  ctx.restore();
}
function slotsScreen(ctx, W2, H) {
  bgGrad(ctx, W2, H); topBar(ctx, W2, T('Tác phẩm đã lưu', 'Saved creations'), mode === 'sand' && W ? T('Chạm "Lưu" để ghi đè ô', 'Tap "Save" to overwrite a slot') : '');
  const sa = Hub.safe, cw = Math.min(360, W2 - 30), x = W2 / 2 - cw / 2;
  for (let k = 0; k < 3; k++) {
    const y = 80 + sa.t + k * 96, sl = P.slots[k]; rr(ctx, x, y, cw, 84, 16); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fill();
    txt(ctx, T('Ô ', 'Slot ') + (k + 1), x + 16, y + 22, 15, '#ffd166', 'left', 900); txt(ctx, sl ? new Date(sl.at).toLocaleString() : T('Trống', 'Empty'), x + 16, y + 46, 12, '#d8d0ff', 'left', 700, cw * 0.45);
    if (sl && S.button('ld' + k, x + cw - 196, y + 20, 88, 44, pill(T('Mở', 'Open'), { color: '#3a8ee6', size: 14 }))) startSand(k);
    if (mode === 'sand' && W && S.button('sv' + k, x + cw - 100, y + 20, 88, 44, pill(T('Lưu', 'Save'), { color: '#e0892a', size: 14 }))) { P.slots[k] = { d: encode(W), at: Date.now() }; P.$save(); Hub.toast(T('Đã lưu tác phẩm', 'Creation saved')); Hub.unlock('artist'); scene = 'play'; }
  }
}

// ---------- khởi động ----------
S = app({
  update(dt) {
    fx.update(dt);
    if (scene === 'play' && W && !paused && !won) {
      frameAcc += dt * 60 * speed; let n = 0;
      while (frameAcc >= 1 && n < 6) { step(W); frameAcc -= 1; n++; }
      if (frameAcc > 6) frameAcc = 0;
      if (W.found.size) checkFound();
      if (mode === 'chal' && (S._gc = (S._gc || 0) + 1) % 6 === 0) { if (goalOk(LEVELS[li].goal)) { goalT += dt * 6; if (goalT > 1.2) win(); } else goalT = 0; }
      // tiếng lách tách khi có lửa / mưa
      hiss -= dt; if (hiss <= 0 && W.count[E.FIRE] > 20) { hiss = 0.12 + Math.random() * 0.2; snd.noise(0.05, { vol: Math.min(0.08, W.count[E.FIRE] / 3000), freq: 2500, ftype: 'bandpass', q: 2 }); }
    }
    if (painting && scene === 'play' && W) { const [gx, gy] = toGrid(painting.x, painting.y); paintLine(painting.gx, painting.gy, gx, gy); painting.gx = gx; painting.gy = gy; if (Math.random() < dt * 14) snd.noise(0.04, { vol: 0.035, freq: tool === E.WATER ? 1200 : 4000, ftype: 'bandpass' }); }
  },
  render(ctx, W2, H, dt) {
    if (scene === 'title') titleScreen(ctx, W2, H, dt);
    else if (scene === 'levels') levelsScreen(ctx, W2, H);
    else if (scene === 'book') bookScreen(ctx, W2, H);
    else if (scene === 'slots') slotsScreen(ctx, W2, H);
    else if (scene === 'play' && W) playScreen(ctx, W2, H, dt);
    fx.draw(ctx);
  },
  down(x, y) { if (scene === 'play' && W && !won) { const v = view(); if (x >= v.x && x <= v.x + v.w && y >= v.y && y <= v.y + v.h) { const [gx, gy] = toGrid(x, y); painting = { x, y, gx, gy }; paint(gx, gy); } } else if (scene === 'levels' || scene === 'book') S.drag = { y, s: S.scroll || 0 }; },
  move(x, y, d) { if (painting) { painting.x = x; painting.y = y; } if (d && S.drag) S.scroll = clamp(S.drag.s - (y - S.drag.y), 0, S.scrollMax || 0); },
  up() { painting = null; S.drag = null; },
  wheel(dy) { S.scroll = clamp((S.scroll || 0) + dy, 0, S.scrollMax || 0); if (scene === 'play') { brush = clamp(brush + (dy > 0 ? -1 : 1), 0, 3); } },
  key(code) {
    if (scene === 'play') { const list = Object.keys(tools).map(Number); const k = code.startsWith('Digit') ? +code.slice(5) : -1; if (k >= 1 && k <= list.length) tool = list[k - 1]; if (code === 'Space') paused = !paused; if (code === 'KeyF') speed = speed === 1 ? 3 : 1; if (code === 'KeyR') S.press('reset'); if (code === 'BracketLeft') brush = Math.max(0, brush - 1); if (code === 'BracketRight') brush = Math.min(3, brush + 1); if (won && (code === 'Enter')) S.press('wn'); }
    if (code === 'Escape' && scene !== 'play' && scene !== 'title') back();
  }
});
Hub.onBack(() => back());
Hub.on('restart', () => { if (scene === 'play' && mode === 'chal') startLevel(li); });
if (Hub.race) Hub.race.adapt({ levels: { count: () => LEVELS.length, cur: () => li, label: (i) => T('Màn ', 'Level ') + (i + 1) + ' · ' + T(LEVELS[i].vi, LEVELS[i].en) }, load: (c) => startLevel(Math.max(0, Math.min(LEVELS.length - 1, c.lv | 0))), rankBy: 'time', dur: 300 });
window.__t = { get scene() { return scene; }, get W() { return W; }, get won() { return won; }, P, startLevel, startSand, E, paint: (gx, gy, t) => { tool = t; paint(gx, gy); }, step: (n) => { for (let i = 0; i < n; i++) step(W); }, goalOk: () => goalOk(LEVELS[li].goal), setScene: (s) => (scene = s) };
// [w28] nút ☰ của Hub ở góc trên trái: dời nút quay lại + tiêu đề của thanh trên cùng sang phải cho khỏi chồng
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' ? 50 : 0; }
