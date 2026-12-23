// Kem Xoắn Bông – giữ để rót kem tươi, kéo cốc lên xuống giữ khoảng cách vòi cho vòng kem tròn đẹp; đổi vị, thêm topping, phục vụ khách. Chế độ Tháp kem vô tận.
import { Hub, T, app, snd, store, particles, rr, txt, pill, IC, star, clamp, lerp, shade, easeOut, easeBack, coin, fmt, difficulty } from './kit.js';
import { FLAVORS, TOPS, CONT, LEVELS, PER, makeOrder, score, levelStars, GAP, dropQ, rng } from './cream.js';

const P = store('v1', { lv: 1, stars: {}, coins: 0, upg: { slow: 0, steady: 0, tip: 0 }, tower: 0, served: 0 });
const UPG = [
  { id: 'slow', vi: 'Bàn xoay êm', en: 'Smooth turntable', dvi: 'Bàn xoay chậm hơn 15%', den: 'Turntable 15% slower', cost: 150 },
  { id: 'steady', vi: 'Vòi chống rung', en: 'Steady nozzle', dvi: 'Kem ít lệch khi vòi cao', den: 'Less wobble when the gap is high', cost: 250 },
  { id: 'tip', vi: 'Hũ tiền boa', en: 'Tip jar', dvi: '+25% xu mỗi ly', den: '+25% coins per order', cost: 200 }
];
const fx = particles();
const DW = 360, DH = 600, NX = 180, NY = 150, R0 = 62, TH = 17;
const DF = difficulty(); // w21: độ khó – dung sai khoảng hở vòi, tốc độ xoay đế
let S, scene = 'title', mode = 'play', lvl = 1, oi = 0, order = null, results = [], phase = 'pour', cur = null, sum = null, card = null;
const fl = (id) => FLAVORS.find((f) => f.id === id) || FLAVORS[0];
const nm = (o) => (Hub.lang() === 'en' ? o.en : o.vi);
const lvOpen = () => (mode === 'tower' ? 24 : lvl);

// ---------- một ly kem ----------
function newCup(cont) {
  return { segs: [], pa: 0, phi: 0, cone: 330, pouring: false, flavor: cur ? cur.flavor : 'van', cont: cont || 'cone', tops: [], spr: [], tilt: 0, fallen: false, rings: [], miss: 0, keyY: 0, done: false, servedT: 0, flow: 0 };
}
const omega = () => (Math.PI * 2) / (1.7 * (1 + 0.15 * P.upg.slow) / Math.sqrt(DF.d.n));
function ringR(k) { if (mode === 'tower') return Math.max(24, R0 * 0.8 * Math.pow(0.975, k)); const N = Math.max(order.tiers, 1); return Math.max(14, R0 * (1 - 0.72 * Math.min(k, N) / N)); }
function topH() { const k = cur.pa / (Math.PI * 2); return TH * k + 10; }
function gap() { return cur.cone - topH() - NY - 12; }
function pourStep(dt) {
  const c = cur; c.phi += omega() * dt; if (!c.pouring || c.fallen) { c.flow = Math.max(0, c.flow - dt * 6); return; }
  c.flow = Math.min(1, c.flow + dt * 8);
  const before = c.pa; c.pa += omega() * dt; const k = Math.floor(c.pa / (Math.PI * 2)), frac = c.pa / (Math.PI * 2) - k;
  if (mode !== 'tower' && k >= order.tiers + 1) { c.pa = before; c.pouring = false; Hub.toast(T('Đủ rồi – quá cao sẽ đổ!', 'That\'s plenty – any taller would topple!'), 1200); return; }
  // tạo giọt kem theo góc
  const step = 0.16; let a0 = Math.ceil(before / step) * step;
  for (let a = a0; a < c.pa; a += step) {
    const g0 = gap(), g = g0 > GAP.lo ? GAP.lo + (g0 - GAP.lo) / DF.d.tol : g0, q = dropQ(g, P.upg.steady); /* w21: dải khoảng hở đẹp rộng/hẹp theo độ khó */ const kk = Math.floor(a / (Math.PI * 2)), fr = a / (Math.PI * 2) - kk;
    if (g > GAP.max) { c.miss++; fx.burst(S.W / 2, S.H * 0.9, [fl(c.flavor).c], 3, 120, { g: 400, life: 0.5 }); addRingQ(kk, 0, c.flavor); continue; }
    let r = ringR(kk + fr), s = 12.5 - Math.min(kk, 8) * 0.45, dx = 0, dy = 0;
    if (g < GAP.lo) { const sq = (GAP.lo - Math.max(-10, g)) / GAP.lo; s *= 1 + sq * 0.45; r += sq * 9; }
    if (g > GAP.hi) { const w = (g - GAP.hi) * (0.22 - P.upg.steady * 0.08); dx = (Math.random() - 0.5) * w; dy = (Math.random() - 0.5) * w * 0.4; }
    c.segs.push({ a: -(c.phi - (c.pa - a)), r, h: TH * (kk + fr) + 10, f: c.flavor, s, dx, dy, k: kk });
    addRingQ(kk, q, c.flavor);
  }
  if (Math.random() < 0.35) snd.noise(0.12, { vol: 0.035, freq: 700 + Math.random() * 200, ftype: 'bandpass', q: 1.5, attack: 0.03 });
  if (mode === 'tower') towerCheck();
}
function addRingQ(k, q, f) { const R = cur.rings[k] || (cur.rings[k] = { n: 0, q: 0, cnt: {} }); R.n++; R.q += q; R.cnt[f] = (R.cnt[f] || 0) + 1; }
function ringList() {
  const out = [], full = cur.pa / (Math.PI * 2), n = Math.round(full);
  for (let k = 0; k < n; k++) { const R = cur.rings[k]; if (!R) { out.push({ f: null, q: 0 }); continue; } let best = null, bn = -1; for (const f in R.cnt) if (R.cnt[f] > bn) { bn = R.cnt[f]; best = f; } out.push({ f: best, q: R.n ? R.q / R.n : 0 }); }
  return out;
}
function towerCheck() {
  const k = Math.floor(cur.pa / (Math.PI * 2)); if (k === cur.lastK) return; if (cur.lastK !== undefined) { const R = cur.rings[cur.lastK]; const q = R ? R.q / R.n : 0; cur.tilt += Math.max(0, 0.85 - q) * 0.9; snd.tone(600 + k * 30, 0.12, { type: 'triangle', vol: 0.1 }); if (k > P.tower) { P.tower = k; P.$save(); } if (k >= 10) Hub.unlock('tower10'); if (k >= 25) Hub.unlock('tower25'); }
  cur.lastK = k; if (cur.tilt > 1.6 && !cur.fallen) { cur.fallen = true; cur.pouring = false; cur.fallT = S.t; snd.tone(200, 0.6, { type: 'sawtooth', vol: 0.1, slide: 60, filter: 900 }); Hub.saveScore(Math.floor(cur.pa / (Math.PI * 2)), { mode: 'tower' }); setTimeout(() => { if (mode === 'tower' && scene === 'play') { sum = { tower: true, n: k, t0: S.t }; } }, 1400); }
}
// ---------- luồng chơi ----------
function startLevel(L) { mode = 'play'; lvl = L; oi = 0; results = []; sum = null; nextOrder(); scene = 'play'; Hub.started(); }
function nextOrder() { order = makeOrder(lvl, oi); cur = newCup(CONT.filter((c) => c.lv <= lvl).length > 1 ? null : 'cone'); cur.cont = 'cone'; phase = 'pour'; card = { t0: S.t }; }
function startTower() { mode = 'tower'; order = { tiers: 99, flv: [], tops: [], cont: 'cone' }; cur = newCup('cone'); phase = 'pour'; sum = null; scene = 'play'; Hub.started(); }
function finishPour() { if (cur.pa < 1) { snd.bad(); return; } cur.pouring = false; phase = 'top'; snd.pop(1.2); }
function serve() {
  if (phase !== 'top') return; const rl = ringList(), sc = score(order, rl, cur.tops, cur.cont); phase = 'serve'; cur.servedT = S.t;
  const pay = Math.round(sc.total * 0.45 * (1 + 0.25 * P.upg.tip)); P.coins += pay; P.served++; P.$save(); results.push(Object.assign(sc, { pay }));
  snd.coin(); if (sc.total >= 80) snd.good(); fx.burst(S.W / 2, S.H * 0.35, ['#ff8fb0', '#ffd166', '#9ad9ff', '#ffffff'], 26, 300, { shape: 'rect', g: 300, life: 1.2 });
  Hub.unlock('first'); if (sc.total >= 95) Hub.unlock('perfect'); if (sc.neat >= 0.98 && order.tiers >= 4) Hub.unlock('neat'); if (new Set(rl.map((r) => r.f)).size >= 5) Hub.unlock('rainbow');
  setTimeout(() => { if (scene !== 'play' || mode !== 'play') return; oi++; if (oi < PER) nextOrder(); else endLevel(); }, 1900);
}
function endLevel() {
  const avg = Math.round(results.reduce((a, b) => a + b.total, 0) / results.length), st = levelStars(avg), prev = P.stars[lvl] || 0; if (st > prev) P.stars[lvl] = st;
  if (st > 0 && P.lv === lvl && lvl < LEVELS) P.lv++; P.$save(); const tot = Object.values(P.stars).reduce((a, b) => a + b, 0);
  if (Object.keys(P.stars).filter((k) => P.stars[k] > 0).length >= LEVELS) Hub.unlock('all'); if (tot >= 50) Hub.unlock('stars50');
  Hub.saveScore(tot, { mode: 'stars' }); sum = { avg, st, t0: S.t, coins: results.reduce((a, b) => a + b.pay, 0) }; if (st) snd.fanfare(); else snd.bad();
  if (Hub.race && Hub.race.on) Hub.gameOver({ won: st > 0, record: false, score: avg, format: (v) => v + T(' điểm', ' pts'), delay: 900 }); // [w25] Đua online
}
function addTop(id) {
  if (phase !== 'top') return; const i = cur.tops.indexOf(id); if (i >= 0) { cur.tops.splice(i, 1); cur.spr = cur.spr.filter((s) => s.t !== id); snd.tone(400, 0.08, { vol: 0.08 }); return; }
  cur.tops.push(id); const r = rng((Math.random() * 1e6) | 0), segs = cur.segs, n = segs.length;
  if (id === 'spr' || id === 'chi' || id === 'gum') { const cnt = id === 'spr' ? 70 : id === 'chi' ? 26 : 9; for (let i = 0; i < cnt; i++) { const s = segs[Math.max(0, n - 1 - Math.floor(r() * Math.min(n, 120)))]; cur.spr.push({ t: id, a: s.a + (r() - 0.5) * 0.2, r: s.r * (0.3 + r() * 0.75), h: s.h + s.s * (0.4 + r() * 0.5), c: ['#ff5a5f', '#ffd23f', '#4d7cfe', '#7bd389', '#ff6fb5', '#ffffff'][i % 6], rot: r() * 6, fall: 1 }); } snd.noise(0.35, { vol: 0.08, freq: 5000, ftype: 'highpass' }); }
  else { snd.pop(id === 'che' ? 1.4 : 1); }
}

// ---------- bố cục ----------
function view() {
  const W = S.W, H = S.H, sa = Hub.safe, land = W > H * 1.1, top = 54 + sa.t;
  if (!land) { const cardH = 74, botH = 132; const ah = H - top - cardH - botH - sa.b, aw = W - sa.l - sa.r, k = Math.min(aw / DW, ah / (DH - 60)); return { land, k, ox: sa.l + (aw - DW * k) / 2, oy: top + cardH + (ah - (DH - 60) * k) / 2 - 10 * k, card: { x: sa.l + 8, y: top + 4, w: W - sa.l - sa.r - 16, h: cardH - 8 }, bar: { x: sa.l + 8, y: H - botH - sa.b, w: W - sa.l - sa.r - 16, h: botH - 6 } }; }
  const sw = Math.min(320, W * 0.3), ah = H - top - sa.b - 6, aw = W - sa.l - sa.r - sw * 2, k = Math.min(aw / DW, ah / (DH - 60));
  return { land, k, ox: sa.l + sw + (aw - DW * k) / 2, oy: top + (ah - (DH - 60) * k) / 2 - 10 * k, card: { x: sa.l + 56, y: top + 8, w: sw - 64, h: 230 }, bar: { x: W - sa.r - sw + 8, y: top + 8, w: sw - 16, h: H - top - sa.b - 16 } };
}
// ---------- vẽ ----------
function bgShop(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe3ef'); g.addColorStop(1, '#ffd0e2'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.45)'; for (let y = 0; y < H; y += 44) for (let x = (y / 44) % 2 ? 22 : 0; x < W; x += 44) { ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#f7b8cf'; ctx.fillRect(0, H * 0.88, W, H * 0.12); ctx.fillStyle = '#ffffff'; for (let x = 0; x < W; x += 40) ctx.fillRect(x, H * 0.88, 20, H * 0.12);
}
function machine(ctx) {
  // thân máy
  const g = ctx.createLinearGradient(40, 0, 320, 0); g.addColorStop(0, '#d9e3ec'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#b8c6d4'); ctx.fillStyle = g; rr(ctx, 40, -20, 280, 140, 26); ctx.fill();
  ctx.fillStyle = '#ff7fae'; rr(ctx, 40, 70, 280, 24, 0); ctx.fill(); ctx.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(66 + i * 38, 82, 5, 0, 7); ctx.fill(); }
  // vòi
  ctx.fillStyle = '#9aa8b6'; rr(ctx, 160, 116, 40, 22, 6); ctx.fill(); ctx.fillStyle = '#7a8896'; ctx.beginPath(); ctx.moveTo(166, 136); ctx.lineTo(194, 136); ctx.lineTo(188, NY); ctx.lineTo(172, NY); ctx.fill();
  for (let i = 0; i < 5; i++) { ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(172 + i * 4, 138, 1.5, 11); }
  // cần gạt vị
  const f = fl(cur ? cur.flavor : 'van'); ctx.fillStyle = f.c; ctx.strokeStyle = f.d; ctx.lineWidth = 3; rr(ctx, 210, 10, 46, 46, 23); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e23b54'; rr(ctx, 228, cur && cur.pouring ? 46 : 26, 10, 50, 5); ctx.fill(); ctx.beginPath(); ctx.arc(233, cur && cur.pouring ? 98 : 78, 10, 0, 7); ctx.fill();
}
function container(ctx, y, cont, front) {
  if (cont === 'cup') { if (front) return; const g = ctx.createLinearGradient(110, 0, 250, 0); g.addColorStop(0, '#5aa0e0'); g.addColorStop(0.5, '#9ad0ff'); g.addColorStop(1, '#4a88c8'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(NX - 72, y - 4); ctx.lineTo(NX + 72, y - 4); ctx.lineTo(NX + 52, y + 96); ctx.lineTo(NX - 52, y + 96); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(NX - 60 + i * 24, y - 4); ctx.lineTo(NX - 46 + i * 20, y + 96); ctx.lineTo(NX - 40 + i * 20, y + 96); ctx.lineTo(NX - 52 + i * 24, y - 4); ctx.fill(); } ctx.fillStyle = '#fff'; rr(ctx, NX - 76, y - 10, 152, 12, 6); ctx.fill(); return; }
  if (front) return; ctx.save(); ctx.beginPath(); ctx.moveTo(NX - 68, y); ctx.lineTo(NX + 68, y); ctx.lineTo(NX, y + 160); ctx.closePath(); const g = ctx.createLinearGradient(NX - 68, 0, NX + 68, 0); g.addColorStop(0, '#c98a3a'); g.addColorStop(0.5, '#f0bf6a'); g.addColorStop(1, '#b8782a'); ctx.fillStyle = g; ctx.fill(); ctx.clip(); ctx.strokeStyle = 'rgba(120,70,20,.5)'; ctx.lineWidth = 2.5; for (let i = -8; i < 10; i++) { ctx.beginPath(); ctx.moveTo(NX + i * 18 - 80, y); ctx.lineTo(NX + i * 18 + 80, y + 160); ctx.stroke(); ctx.beginPath(); ctx.moveTo(NX + i * 18 + 80, y); ctx.lineTo(NX + i * 18 - 80, y + 160); ctx.stroke(); }
  if (cont === 'dip') { ctx.fillStyle = '#5e3a22'; ctx.beginPath(); ctx.moveTo(NX - 70, y - 2); for (let x = -70; x <= 70; x += 10) ctx.lineTo(NX + x, y + 30 + Math.sin(x * 0.3) * 6 + (x % 20 === 0 ? 8 : 0)); ctx.lineTo(NX + 70, y - 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(NX - 50, y + 4, 30, 5); }
  ctx.restore(); ctx.fillStyle = cont === 'dip' ? '#4a2a16' : '#e0a050'; rr(ctx, NX - 72, y - 6, 144, 12, 6); ctx.fill();
}
function swirl(ctx, c, k) {
  const y0 = c.cone, items = [];
  const tilt = c.fallen ? clamp((S.t - c.fallT) * 1.5, 0, 1.4) : c.tilt * 0.06 * Math.sin(S.t * 2);
  for (const s of c.segs) { const w = s.a + c.phi, x = NX + Math.sin(w) * s.r + s.dx, y = y0 - s.h + Math.cos(w) * s.r * 0.3 + s.dy; items.push({ x, y, s, d: Math.cos(w) }); }
  for (const p of c.spr) { const w = p.a + c.phi, d = Math.cos(w); if (d < -0.3) continue; items.push({ x: NX + Math.sin(w) * p.r, y: y0 - p.h + d * p.r * 0.3, p, d }); }
  items.sort((a, b) => a.y - b.y || a.d - b.d);
  ctx.save(); if (tilt) { ctx.translate(NX, y0); ctx.rotate(tilt); ctx.translate(-NX, -y0); }
  const sauce = c.tops.includes('sau'), maxH = topH();
  for (const it of items) {
    if (it.p) { const p = it.p; ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(p.rot + c.phi * 0.2); if (p.t === 'spr') { ctx.fillStyle = p.c; rr(ctx, -3.5, -1.2, 7, 2.4, 1.2); ctx.fill(); } else if (p.t === 'chi') { ctx.fillStyle = '#4a2a16'; ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(0, -4); ctx.lineTo(3, 2); ctx.fill(); } else { ctx.fillStyle = p.c; ctx.globalAlpha = 0.9; rr(ctx, -4, -5, 8, 10, 4); ctx.fill(); ctx.beginPath(); ctx.arc(-3, -5, 2, 0, 7); ctx.arc(3, -5, 2, 0, 7); ctx.fill(); } ctx.restore(); continue; }
    const s = it.s, F = fl(s.f), sh = 0.82 + 0.18 * (it.d * 0.5 + 0.5); const r = s.s;
    const g = ctx.createRadialGradient(it.x - r * 0.35, it.y - r * 0.45, 1, it.x, it.y, r * 1.25); g.addColorStop(0, shade(F.c, 0.25 * sh)); g.addColorStop(0.7, shade(F.c, (sh - 1) * 0.9)); g.addColorStop(1, F.d);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(it.x, it.y, r * 1.18, r, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(F.d, -0.12); ctx.globalAlpha = 0.45; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(it.x, it.y + r * 0.15, r * 0.95, r * 0.7, 0, 0.2, Math.PI - 0.2); ctx.stroke(); ctx.globalAlpha = 1;
    if (sauce && s.h > maxH - TH * 2.2) { ctx.fillStyle = '#5a2e14'; ctx.beginPath(); ctx.ellipse(it.x, it.y - r * 0.35, r * 1.05, r * 0.55, 0, 0, 7); ctx.fill(); if ((s.a * 7 | 0) % 3 === 0 && it.d > 0.2) { ctx.beginPath(); ctx.ellipse(it.x + 2, it.y + r * 0.4, 3, r * 0.7, 0, 0, 7); ctx.fill(); } ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(it.x - r * 0.3, it.y - r * 0.55, r * 0.35, r * 0.15, 0, 0, 7); ctx.fill(); }
  }
  // chóp & topping lớn
  if (c.segs.length) { const top = y0 - maxH - 4;
    if (phase !== 'pour' && mode !== 'tower') { const F = fl(c.segs[c.segs.length - 1].f); ctx.fillStyle = F.c; ctx.strokeStyle = F.d; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(NX - 12, top + 8); ctx.quadraticCurveTo(NX - 6, top - 14, NX + 6, top - 18); ctx.quadraticCurveTo(NX + 2, top - 6, NX + 12, top + 8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    if (c.tops.includes('waf')) { ctx.save(); ctx.translate(NX + 18, top + 6); ctx.rotate(0.35); ctx.fillStyle = '#e8b460'; rr(ctx, -6, -46, 12, 50, 3); ctx.fill(); ctx.strokeStyle = '#b8782a'; ctx.lineWidth = 1.5; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-6, -42 + i * 8); ctx.lineTo(6, -38 + i * 8); ctx.stroke(); } ctx.restore(); }
    if (c.tops.includes('che')) { const cy = top - 18; ctx.strokeStyle = '#3f8a3f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(NX, cy - 8); ctx.quadraticCurveTo(NX + 6, cy - 24, NX + 14, cy - 26); ctx.stroke(); const g = ctx.createRadialGradient(NX - 4, cy - 4, 1, NX, cy, 11); g.addColorStop(0, '#ff7a8a'); g.addColorStop(1, '#b0102a'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(NX, cy, 10, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(NX - 4, cy - 4, 2.5, 0, 7); ctx.fill(); } }
  ctx.restore();
}
function rope(ctx, c) {
  if (!c.flow || c.fallen) return; const F = fl(c.flavor), yEnd = c.cone - topH() + ringR(c.pa / (Math.PI * 2)) * 0.3, w = 11 * c.flow, g = gap();
  ctx.fillStyle = F.c; ctx.strokeStyle = F.d; ctx.lineWidth = 1.2; ctx.beginPath(); const wob = g > GAP.hi ? (g - GAP.hi) * 0.12 : 0;
  ctx.moveTo(NX - w / 2, NY); for (let y = NY; y <= yEnd; y += 6) ctx.lineTo(NX - w / 2 + Math.sin(y * 0.15 + S.t * 20) * wob * ((y - NY) / Math.max(1, yEnd - NY)), y); ctx.lineTo(NX + w / 2, yEnd); for (let y = yEnd; y >= NY; y -= 6) ctx.lineTo(NX + w / 2 + Math.sin(y * 0.15 + S.t * 20) * wob * ((y - NY) / Math.max(1, yEnd - NY)), y); ctx.closePath(); ctx.fill(); ctx.stroke();
}
function gauge(ctx, c) {
  const x = 22, y0 = 170, h = 220, g = gap(), sc = h / 140, val = clamp(g, -10, 130);
  ctx.fillStyle = 'rgba(255,255,255,.7)'; rr(ctx, x - 10, y0 - 10, 20, h + 20, 10); ctx.fill();
  const zy = (v) => y0 + (v + 10) * sc; ctx.fillStyle = '#ffb3b3'; ctx.fillRect(x - 6, zy(-10), 12, zy(GAP.lo) - zy(-10)); ctx.fillStyle = '#7bd389'; ctx.fillRect(x - 6, zy(GAP.lo), 12, zy(GAP.hi) - zy(GAP.lo)); ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 6, zy(GAP.hi), 12, zy(GAP.max) - zy(GAP.hi)); ctx.fillStyle = '#ff8a8a'; ctx.fillRect(x - 6, zy(GAP.max), 12, zy(130) - zy(GAP.max));
  ctx.fillStyle = '#7a2a4a'; ctx.beginPath(); ctx.moveTo(x + 10, zy(val)); ctx.lineTo(x + 22, zy(val) - 7); ctx.lineTo(x + 22, zy(val) + 7); ctx.fill();
  if (c.pouring || phase === 'pour') { const msg = g < GAP.lo ? '↓' : g > GAP.hi ? '↑' : ''; if (msg) txt(ctx, msg, x, y0 - 24, 22, g < GAP.lo ? '#e23b54' : '#c98a00', 'center', 900); }
}
function orderCard(ctx, b) {
  ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill(); ctx.strokeStyle = '#ff9fc4'; ctx.lineWidth = 2; ctx.stroke();
  if (mode === 'tower') { txt(ctx, T('Tháp kem: ', 'Tower: ') + Math.floor(cur.pa / (Math.PI * 2)) + T(' vòng', ' rings'), b.x + 14, b.y + 22, 16, '#b0306a', 'left', 900, b.w - 20); txt(ctx, T('Kỷ lục ', 'Best ') + P.tower + ' · ' + T('rót đều để tháp không nghiêng', 'pour neatly so it won\'t lean'), b.x + 14, b.y + 46, 11, '#8a4a6a', 'left', 700, b.w - 20); return; }
  const land = b.h > 120, C = CONT.find((q) => q.id === order.cont), rl = ringList();
  txt(ctx, T('Khách ', 'Order ') + (oi + 1) + '/' + PER, b.x + 12, b.y + 16, 12, '#b0306a', 'left', 900);
  txt(ctx, nm(C), land ? b.x + 12 : b.x + 82, land ? b.y + 38 : b.y + 16, 12, cur.cont === order.cont ? '#2f9a6a' : '#5a3a4a', 'left', 800, land ? b.w - 24 : b.w * 0.45);
  const sx = b.x + 12, sy = land ? b.y + 56 : b.y + 34, cw = land ? Math.min(34, (b.w - 24) / 6) : 26;
  for (let i = 0; i < order.tiers; i++) { const F = fl(order.flv[i]), x = sx + i * cw; ctx.fillStyle = F.c; ctx.strokeStyle = F.d; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + cw / 2, sy + 12, Math.min(11, cw * 0.42), 0, 7); ctx.fill(); ctx.stroke(); txt(ctx, String(i + 1), x + cw / 2, sy + 12, 9, '#5a3a4a', 'center', 900);
    if (rl[i]) { ctx.fillStyle = rl[i].f === order.flv[i] ? '#2f9a6a' : '#e23b54'; ctx.beginPath(); ctx.arc(x + cw / 2 + 9, sy + 3, 4, 0, 7); ctx.fill(); } }
  txt(ctx, order.tiers + T(' vòng', ' rings'), sx + order.tiers * cw + 6, sy + 12, 11, '#8a4a6a', 'left', 800);
  const tx = land ? b.x + 12 : b.x + b.w - 12, ty = land ? b.y + 98 : sy + 12;
  if (order.tops.length) { if (land) order.tops.forEach((id, i) => { const t = TOPS.find((q) => q.id === id), have = cur.tops.includes(id); txt(ctx, (have ? '✓ ' : '+ ') + nm(t), tx, ty + i * 20, 11, have ? '#2f9a6a' : '#5a3a4a', 'left', 800, b.w - 24); });
    else { let x = tx; for (let i = order.tops.length - 1; i >= 0; i--) { const t = TOPS.find((q) => q.id === order.tops[i]), have = cur.tops.includes(t.id), s0 = (have ? '✓ ' : '+ ') + nm(t); ctx.font = '800 11px sans-serif'; const w = ctx.measureText(s0).width + 10; txt(ctx, s0, x, ty, 11, have ? '#2f9a6a' : '#5a3a4a', 'right', 800); x -= w; } } }
  else txt(ctx, T('Không topping', 'No toppings'), tx, ty, 10.5, '#8a6a7a', land ? 'left' : 'right', 700);
  if (results.length) { let k = 0; for (const r of results) { txt(ctx, r.total + '%', b.x + b.w - 14 - (results.length - 1 - k) * 40, b.y + 16, 11, r.total >= 80 ? '#2f9a6a' : '#c98a00', 'right', 900); k++; } }
}
function bar(ctx, b, land) {
  const items = []; const A = (arr) => arr.filter((x) => x.lv <= lvOpen());
  if (phase === 'pour') { A(FLAVORS).forEach((f, i) => items.push({ id: 'f' + f.id, kind: 'fl', f, sel: cur.flavor === f.id, key: i + 1 })); }
  else if (phase === 'top') { A(TOPS).forEach((t) => items.push({ id: 't' + t.id, kind: 'top', t, sel: cur.tops.includes(t.id) })); }
  const lc = 3, per = land ? lc : Math.min(7, Math.max(4, items.length)), bs = land ? Math.min(70, (b.w - 12) / lc - 8) : Math.min(56, (b.w - (per - 1) * 6) / per);
  items.forEach((it, i) => { const x = land ? b.x + (i % lc) * (bs + 8) + (b.w - lc * bs - (lc - 1) * 8) / 2 : b.x + (b.w - (per * (bs + 6) - 6)) / 2 + (i % per) * (bs + 6), y = land ? b.y + Math.floor(i / lc) * (bs + 10) : b.y + Math.floor(i / per) * (bs + 8);
    if (S.button(it.id, x, y, bs, bs, (c, X, Y, w, h, st) => { c.fillStyle = it.sel ? '#ffffff' : st.hot ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.7)'; rr(c, X, Y, w, h, 16); c.fill(); if (it.sel) { c.strokeStyle = '#e0306a'; c.lineWidth = 3; c.stroke(); }
      if (it.kind === 'fl') { c.fillStyle = it.f.c; c.strokeStyle = it.f.d; c.lineWidth = 2.5; c.beginPath(); c.arc(X + w / 2, Y + h * 0.42, w * 0.28, 0, 7); c.fill(); c.stroke(); txt(c, nm(it.f), X + w / 2, Y + h - 9, 9, '#5a3a4a', 'center', 800, w - 4); }
      else { topIcon(c, it.t.id, X + w / 2, Y + h * 0.42, w * 0.26); txt(c, nm(it.t), X + w / 2, Y + h - 9, 9, '#5a3a4a', 'center', 800, w - 4); } })) {
      if (it.kind === 'fl') { cur.flavor = it.f.id; snd.tone(500 + i * 60, 0.08, { type: 'triangle', vol: 0.1 }); } else addTop(it.t.id); } });
  // nút hành động
  const rows = Math.ceil(items.length / per), ay = land ? b.y + rows * (bs + 10) + 6 : b.y + rows * (bs + 8) + 2, aw = land ? b.w : Math.min(b.w, 420), ax = b.x + (b.w - aw) / 2, ah = land ? 52 : Math.min(54, b.y + b.h - ay);
  if (mode === 'tower') { if (S.button('tReset', ax, ay, aw, ah, pill(T('Ly mới', 'New cone'), { color: '#a05a7a', icon: IC.redo, size: 15 }))) startTower(); return; }
  if (phase === 'pour') { const cw = (aw - 8) / 2;
    if (S.button('reset', ax, ay, cw, ah, pill(T('Làm lại', 'Redo'), { color: '#a05a7a', icon: IC.trash, size: 14 }))) { const f = cur.flavor, ct = cur.cont; cur = newCup(ct); cur.flavor = f; }
    if (S.button('done', ax + cw + 8, ay, cw, ah, pill(T('Xong rót', 'Done'), { color: cur.pa > 1 ? '#2f9a6a' : '#b8a0aa', icon: IC.check, size: 14 }))) finishPour(); }
  else if (phase === 'top') { if (S.button('serve', ax, ay, aw, ah, pill(T('Mời khách!', 'Serve!'), { color: '#e0306a', icon: IC.play, size: 16 }))) serve(); }
}
function topIcon(c, id, x, y, r) {
  if (id === 'spr') { const cols = ['#ff5a5f', '#ffd23f', '#4d7cfe', '#7bd389', '#ff6fb5']; for (let i = 0; i < 8; i++) { c.save(); c.translate(x + Math.cos(i * 2.4) * r * 0.7, y + Math.sin(i * 2.4) * r * 0.7); c.rotate(i); c.fillStyle = cols[i % 5]; c.fillRect(-r * 0.3, -r * 0.08, r * 0.6, r * 0.16); c.restore(); } }
  else if (id === 'sau') { c.fillStyle = '#5a2e14'; c.beginPath(); c.ellipse(x, y - r * 0.2, r, r * 0.5, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x - r * 0.4, y + r * 0.4, r * 0.15, r * 0.45, 0, 0, 7); c.ellipse(x + r * 0.3, y + r * 0.5, r * 0.15, r * 0.55, 0, 0, 7); c.fill(); }
  else if (id === 'che') { c.fillStyle = '#d0203a'; c.beginPath(); c.arc(x, y + r * 0.2, r * 0.7, 0, 7); c.fill(); c.strokeStyle = '#3f8a3f'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - r * 0.4); c.quadraticCurveTo(x + r * 0.3, y - r, x + r * 0.8, y - r); c.stroke(); }
  else if (id === 'waf') { c.save(); c.translate(x, y); c.rotate(0.5); c.fillStyle = '#e8b460'; c.fillRect(-r * 0.25, -r, r * 0.5, r * 2); c.restore(); }
  else if (id === 'chi') { c.fillStyle = '#4a2a16'; for (let i = 0; i < 5; i++) { const a = i * 1.3; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.6 - 4, y + Math.sin(a) * r * 0.6 + 3); c.lineTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6 - 5); c.lineTo(x + Math.cos(a) * r * 0.6 + 4, y + Math.sin(a) * r * 0.6 + 3); c.fill(); } }
  else { const cols = ['#ff5a5f', '#7bd389', '#ffd23f']; cols.forEach((col, i) => { c.fillStyle = col; rr(c, x - r + i * r * 0.7, y - r * 0.4, r * 0.55, r * 0.8, r * 0.25); c.fill(); }); }
}
function contButtons(ctx, V) {
  if (mode === 'tower' || phase !== 'pour' || cur.pa > 0) return; const opts = CONT.filter((c) => c.lv <= lvl); if (opts.length < 2) return;
  const bs = 50, x = V.ox + (DW - 6) * V.k - bs, y0 = V.oy + 170 * V.k;
  opts.forEach((C, i) => { if (S.button('c' + C.id, x, y0 + i * (bs + 8), bs, bs, (c, X, Y, w, h) => { c.fillStyle = cur.cont === C.id ? '#ffffff' : 'rgba(255,255,255,.7)'; rr(c, X, Y, w, h, 14); c.fill(); if (cur.cont === C.id) { c.strokeStyle = '#e0306a'; c.lineWidth = 3; c.stroke(); } c.save(); c.translate(X + w / 2, Y + h * 0.18); c.scale(0.22, 0.22); c.translate(-NX, 0); container(c, 0, C.id, false); c.restore(); })) { cur.cont = C.id; snd.pop(); } });
}
function playScreen(ctx, W, H) {
  bgShop(ctx, W, H); const V = view(), sa = Hub.safe;
  const cam = mode === 'tower' ? Math.max(0, cur.cone - 470) : 0;
  ctx.save(); ctx.translate(V.ox, V.oy); ctx.scale(V.k, V.k);
  // bàn xoay
  ctx.save(); ctx.translate(0, -cam); const ty = cur.cone + (cur.cont === 'cup' ? 98 : 160);
  ctx.fillStyle = '#c9d2dc'; ctx.beginPath(); ctx.ellipse(NX, ty + 10, 74, 14, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#9aa8b6'; ctx.fillRect(NX - 8, ty + 10, 16, 600); ctx.fillStyle = '#e0e8ef'; ctx.beginPath(); ctx.ellipse(NX, ty + 6, 70, 12, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = cur.phi + i * 1.047; ctx.beginPath(); ctx.moveTo(NX + Math.sin(a) * 30, ty + 6 + Math.cos(a) * 5); ctx.lineTo(NX + Math.sin(a) * 66, ty + 6 + Math.cos(a) * 11); ctx.stroke(); }
  container(ctx, cur.cone, cur.cont, false); swirl(ctx, cur, V.k); ctx.restore();
  machine(ctx); ctx.save(); ctx.translate(0, -cam); rope(ctx, cur); ctx.restore(); gauge(ctx, cur);
  ctx.restore();
  if (phase === 'serve') { const k = easeOut((S.t - cur.servedT) / 0.8); ctx.fillStyle = 'rgba(255,255,255,' + 0.3 * (1 - k) + ')'; ctx.fillRect(0, 0, W, H); const r = results[results.length - 1]; if (r) { S.fit(300, 150, (c, w, h) => { const a = easeBack(clamp((S.t - cur.servedT) * 3, 0, 1)); c.save(); c.translate(w / 2, h / 2); c.scale(a, a); c.translate(-w / 2, -h / 2); rr(c, 0, 0, w, h, 22); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill(); txt(c, r.total >= 90 ? T('Tuyệt hảo!', 'Perfect!') : r.total >= 75 ? T('Ngon lắm!', 'Yummy!') : r.total >= 60 ? T('Được đấy', 'Not bad') : T('Hơi lộn xộn…', 'A bit messy…'), w / 2, 34, 22, '#b0306a', 'center', 900); txt(c, r.total + '%', w / 2, 70, 28, '#e0306a', 'center', 900); txt(c, T('Đúng tầng ', 'Rings ') + Math.round(r.tierPart * 100) + '% · ' + T('vị ', 'flavor ') + Math.round(r.flPart * 100) + '% · ' + T('đẹp ', 'neat ') + Math.round(r.neat * 100) + '%', w / 2, 102, 11, '#5a3a4a', 'center', 700, w - 20); coin(c, w / 2 - 24, 126, 9); txt(c, '+' + r.pay, w / 2 - 10, 127, 14, '#c98a00', 'left', 900); c.restore(); }); } }
  orderCard(ctx, V.card); bar(ctx, V.bar, V.land); contButtons(ctx, V);
  // HUD
  ctx.fillStyle = 'rgba(176,48,106,.92)'; ctx.fillRect(0, 0, W, 52 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#b0306a', icon: IC.back, r: 22, flat: true }))) back();
  txt(ctx, mode === 'tower' ? T('Tháp kem', 'Ice-cream tower') : T('Ngày ', 'Day ') + lvl, 62 + sa.l, 26 + sa.t, 17, '#fff', 'left', 900); coin(ctx, W - 100 - sa.r, 26 + sa.t, 10); txt(ctx, fmt(P.coins), W - 84 - sa.r, 27 + sa.t, 15, '#ffe9a0', 'left', 900);
  if (!cur.segs.length && phase === 'pour' && !Hub.reducedMotion) { const a = 0.6 + 0.4 * Math.sin(S.t * 4); ctx.globalAlpha = a; txt(ctx, T('Giữ để rót · kéo lên/xuống để chỉnh cốc', 'Hold to pour · drag up/down to move the cone'), W / 2, V.oy + 205 * V.k, 13, '#b0306a', 'center', 900, W - 40); ctx.globalAlpha = 1; }
  if (sum) sumPanel(ctx, W, H);
}
function sumPanel(ctx, W, H) {
  ctx.fillStyle = 'rgba(80,20,50,.45)'; ctx.fillRect(0, 0, W, H);
  S.fit(340, 300, (c, w, h) => {
    rr(c, 0, 0, w, h, 26); c.fillStyle = '#fff8fb'; c.fill(); c.strokeStyle = '#ff9fc4'; c.lineWidth = 3; c.stroke();
    if (sum.tower) { txt(c, T('Tháp đổ rồi!', 'It toppled!'), w / 2, 40, 24, '#b0306a', 'center', 900); txt(c, sum.n + T(' vòng kem', ' rings'), w / 2, 90, 34, '#e0306a', 'center', 900); txt(c, T('Kỷ lục ', 'Best ') + P.tower, w / 2, 130, 14, '#8a4a6a', 'center', 800); }
    else { txt(c, T('Hết ngày ', 'End of day ') + lvl, w / 2, 36, 22, '#b0306a', 'center', 900); const at = S.t - sum.t0; for (let k = 0; k < 3; k++) star(c, w / 2 - 54 + k * 54, 92, 22 * (k < sum.st ? Math.max(0.05, easeBack(clamp(at * 2 - k * 0.35, 0, 1))) : 1), k < sum.st ? '#ffc21a' : 'rgba(176,48,106,.15)');
      txt(c, T('Điểm trung bình ', 'Average ') + sum.avg + '%', w / 2, 136, 15, '#5a3a4a', 'center', 800); txt(c, sum.st ? T('60% = 1★ · 75% = 2★ · 90% = 3★', '60% = 1★ · 75% = 2★ · 90% = 3★') : T('Cần 60% để qua ngày', 'Need 60% to pass'), w / 2, 160, 12, '#8a4a6a', 'center', 700); coin(c, w / 2 - 30, 190, 10); txt(c, '+' + sum.coins, w / 2 - 14, 191, 16, '#c98a00', 'left', 900); }
    const bw = (w - 44) / 2;
    if (S.button('sAgain', 16, h - 66, bw, 48, pill(T('Chơi lại', 'Again'), { color: '#a05a7a', icon: IC.redo, size: 14 }))) { if (sum.tower) startTower(); else startLevel(lvl); }
    const nx = !sum.tower && sum.st && lvl < LEVELS;
    if (S.button('sNext', 28 + bw, h - 66, bw, 48, pill(nx ? T('Ngày tiếp', 'Next day') : T('Về tiệm', 'Menu'), { color: '#2f9a6a', icon: IC.play, size: 14 }))) { if (nx) startLevel(lvl + 1); else { scene = sum.tower ? 'title' : 'levels'; sum = null; } }
  });
}
function levelsScreen(ctx, W, H) {
  bgShop(ctx, W, H); const sa = Hub.safe; ctx.fillStyle = 'rgba(176,48,106,.92)'; ctx.fillRect(0, 0, W, 52 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#b0306a', icon: IC.back, r: 22, flat: true }))) back();
  const tot = Object.values(P.stars).reduce((a, b) => a + b, 0); txt(ctx, T('Chọn ngày', 'Pick a day') + ' · ★' + tot + '/' + LEVELS * 3, 62 + sa.l, 26 + sa.t, 16, '#fff', 'left', 900); coin(ctx, W - 100 - sa.r, 26 + sa.t, 10); txt(ctx, fmt(P.coins), W - 84 - sa.r, 27 + sa.t, 15, '#ffe9a0', 'left', 900);
  const land = W > H, cols = land ? 8 : 4, gw = Math.min(W - 24 - sa.l - sa.r, land ? 760 : 420), cw = gw / cols, gx = W / 2 - gw / 2, top = 64 + sa.t, chh = Math.min(cw, (H - top - 200 - sa.b) / (LEVELS / cols));
  for (let i = 1; i <= LEVELS; i++) { const x = gx + ((i - 1) % cols) * cw, y = top + Math.floor((i - 1) / cols) * chh, open = i <= P.lv, st = P.stars[i] || 0, nf = FLAVORS.find((f) => f.lv === i), nt = TOPS.find((t) => t.lv === i);
    if (S.button('l' + i, x + 4, y + 4, cw - 8, chh - 8, (c, X, Y, w, h, s) => { c.globalAlpha = open ? 1 : 0.45; rr(c, X, Y, w, h, 14); c.fillStyle = s.hot ? '#fff' : 'rgba(255,255,255,.82)'; c.fill(); txt(c, String(i), X + w / 2, Y + h * 0.36, Math.min(22, h * 0.32), '#b0306a', 'center', 900); for (let k = 0; k < 3; k++) star(c, X + w / 2 - 13 + k * 13, Y + h * 0.72, 5, k < st ? '#ffc21a' : 'rgba(176,48,106,.15)'); if (nf || nt) { c.fillStyle = nf ? nf.c : '#ff5a5f'; c.beginPath(); c.arc(X + w - 9, Y + 9, 5, 0, 7); c.fill(); } c.globalAlpha = 1; })) { if (open) startLevel(i); else snd.bad(); } }
  // nâng cấp
  const uy = H - 150 - sa.b, uw = Math.min(gw, 560), ux = W / 2 - uw / 2; txt(ctx, T('Nâng cấp máy', 'Machine upgrades'), ux + 4, uy - 6, 13, '#b0306a', 'left', 900);
  UPG.forEach((u, i) => { const bw = (uw - 16) / 3, x = ux + i * (bw + 8), own = P.upg[u.id] > 0;
    if (S.button('u' + u.id, x, uy + 4, bw, 130, (c, X, Y, w, h, s) => { rr(c, X, Y, w, h, 14); c.fillStyle = own ? 'rgba(155,227,176,.6)' : s.hot ? '#fff' : 'rgba(255,255,255,.82)'; c.fill(); txt(c, T(u.vi, u.en), X + w / 2, Y + 22, 12.5, '#5a3a4a', 'center', 900, w - 8); txt(c, T(u.dvi, u.den), X + w / 2, Y + 52, 10, '#8a6a7a', 'center', 700, w - 8); if (own) txt(c, '✓', X + w / 2, Y + 96, 26, '#2f9a6a', 'center', 900); else { coin(c, X + w / 2 - 22, Y + 96, 9); txt(c, String(u.cost), X + w / 2 - 8, Y + 97, 15, '#c98a00', 'left', 900); } }, { disabled: own })) { if (P.coins >= u.cost) { P.coins -= u.cost; P.upg[u.id] = 1; P.$save(); snd.coin(); } else { snd.bad(); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); } } });
}
let demo = null;
function titleScreen(ctx, W, H) {
  bgShop(ctx, W, H); const sa = Hub.safe, land = W > H * 1.1;
  if (!demo) { mode = 'play'; order = { tiers: 4, flv: ['str', 'van', 'cho', 'str'], tops: ['spr', 'che'], cont: 'cone' }; const save = cur; cur = newCup('cone'); cur.cone = 300; for (let i = 0; i < 4; i++) { cur.flavor = order.flv[i]; cur.pouring = true; for (let k = 0; k < 40; k++) { cur.cone = NY + 12 + topH() + 22; pourStep(1.7 / 40); } } cur.pouring = false; phase = 'top'; addTop('spr'); addTop('che'); demo = cur; cur = save; }
  const k = land ? Math.min(H / 520, W * 0.45 / 360) : Math.min(W / 380, H * 0.5 / 420), cx = land ? W * 0.28 : W / 2, cy = land ? H * 0.5 : H * 0.36;
  const keep = cur; cur = demo; demo.phi += 0.012; ctx.save(); ctx.translate(cx - NX * k, cy - 250 * k); ctx.scale(k, k); container(ctx, demo.cone, 'cone', false); swirl(ctx, demo, k); ctx.restore(); cur = keep;
  const tx = land ? W * 0.72 : W / 2; ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 14; txt(ctx, T('Kem Xoắn Bông', 'Swirly Scoops'), tx, (land ? H * 0.2 : 50) + sa.t, Math.min(42, (land ? W * 0.45 : W) * 0.1), '#c0306a', 'center', 900); ctx.restore();
  txt(ctx, T('Rót kem tươi xoắn thật đều – khách nào cũng mê', 'Pour the perfect soft-serve swirl'), tx, (land ? H * 0.2 + 34 : 86) + sa.t, 13, '#8a4a6a', 'center', 700, W - 30);
  const bw = Math.min(280, (land ? W * 0.4 : W) - 48), bx = tx - bw / 2; let y = land ? H * 0.36 : H * 0.66;
  DF.row(S, bx, y - 50, bw, 38);
  if (S.button('play', bx, y, bw, 58, pill(T('Mở tiệm · ngày ', 'Open shop · day ') + P.lv, { color: '#e0306a', size: 18, icon: IC.play }))) { mode = 'play'; scene = 'levels'; }
  y += 68; if (S.button('tower', bx, y, bw, 52, pill(T('Tháp kem', 'Ice-cream tower') + (P.tower ? ' · ' + P.tower : ''), { color: '#8e5bd6', size: 16 }))) startTower();
  y += 64; txt(ctx, '★ ' + Object.values(P.stars).reduce((a, b) => a + b, 0) + ' · ' + T('Đã phục vụ ', 'Served ') + P.served, tx, y, 14, '#8a4a6a', 'center', 800);
}
function back() { sum = null; if (scene === 'play') scene = mode === 'tower' ? 'title' : 'levels'; else scene = 'title'; if (cur) cur.pouring = false; }

// ---------- nhập liệu ----------
let lastY = null, keyMove = 0, keyPour = false;
function canPour() { return scene === 'play' && phase === 'pour' && !sum && !(cur && cur.fallen); }
S = app({
  update(dt) { fx.update(dt); if (scene === 'play' && cur) { if (keyMove) cur.cone = clamp(cur.cone + keyMove * 150 * dt, 170, mode === 'tower' ? 99999 : 560); if (keyPour && canPour()) cur.pouring = true; pourStep(dt); } },
  render(ctx, W, H) { if (scene === 'title') titleScreen(ctx, W, H); else if (scene === 'levels') levelsScreen(ctx, W, H); else if (scene === 'play' && cur) playScreen(ctx, W, H); fx.draw(ctx); },
  down(x, y) { if (!canPour()) return; lastY = y; cur.pouring = true; },
  move(x, y, held) { if (held && lastY !== null && scene === 'play' && cur) { const V = view(); cur.cone = clamp(cur.cone + (y - lastY) / V.k, 170, mode === 'tower' ? 99999 : 560); lastY = y; } },
  up() { lastY = null; if (cur && !keyPour) cur.pouring = false; },
  key(code, e) {
    if (code === 'Escape') { back(); return; }
    if (scene === 'title' && code === 'Enter') S.press('play');
    if (scene !== 'play' || !cur) return;
    if (sum) { if (code === 'Enter') S.press('sNext'); return; }
    if (code === 'Space' && !e.repeat && canPour()) { keyPour = true; cur.pouring = true; }
    if (code === 'ArrowUp') keyMove = -1; if (code === 'ArrowDown') keyMove = 1;
    const m = /^Digit([1-7])$/.exec(code); if (m && phase === 'pour') { const f = FLAVORS.filter((f) => f.lv <= lvOpen())[+m[1] - 1]; if (f) cur.flavor = f.id; }
    const ti = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY'].indexOf(code); if (ti >= 0 && phase === 'top') { const t = TOPS.filter((t) => t.lv <= lvOpen())[ti]; if (t) addTop(t.id); }
    if (code === 'KeyC' && phase === 'pour' && !cur.pa) { const o = CONT.filter((c) => c.lv <= lvl); cur.cont = o[(o.findIndex((c) => c.id === cur.cont) + 1) % o.length].id; }
    if (code === 'Enter') { if (phase === 'pour') finishPour(); else if (phase === 'top') serve(); }
  },
  keyup(code) { if (code === 'Space') { keyPour = false; if (cur) cur.pouring = false; } if (code === 'ArrowUp' || code === 'ArrowDown') keyMove = 0; }
});
Hub.onBack(() => { if (scene !== 'title') { back(); return true; } });
Hub.on('restart', () => { if (scene === 'play') { if (mode === 'tower') startTower(); else startLevel(lvl); } });
if (Hub.race) Hub.race.adapt({ levels: { count: () => LEVELS, cur: () => Math.max(0, lvl - 1), label: (i) => T('Ngày ', 'Day ') + (i + 1) }, load: (c) => startLevel(Math.max(1, Math.min(LEVELS, (c.lv | 0) + 1))), score: () => (results.length ? Math.round(results.reduce((a, b) => a + b.total, 0) / results.length) : 0), dur: 300 });
window.__t = { get scene() { return scene; }, get cur() { return cur; }, get order() { return order; }, get phase() { return phase; }, get results() { return results; }, P, startLevel, startTower, finishPour, serve, addTop, setScene: (s) => (scene = s),
  autoPour: (gapT = 24, flv) => { const o = order; for (let i = 0; i < o.tiers; i++) { cur.flavor = (flv || o.flv)[i]; cur.pouring = true; for (let k = 0; k < 60; k++) { cur.cone = NY + 12 + topH() + gapT; pourStep(1.7 * (1 + 0.15 * P.upg.slow) / 60); } } cur.pouring = false; } };
// [w28] nút ☰ của Hub ở góc trên trái: dời nút quay lại + tiêu đề của thanh trên cùng sang phải cho khỏi chồng
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' ? 50 : 0; }
