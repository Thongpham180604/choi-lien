// Bàn Xoay Gốm – định tâm cục đất, nặn theo dáng khách đặt, phủ men + vẽ viền, nung và bán. Nâng cấp xưởng, sưu tập kệ trưng bày.
import { Hub, T, app, snd, store, particles, rr, txt, wrap, pill, IC, star, clamp, lerp, shade, easeOut, easeBack, coin, fmt, pick } from './kit.js';
import { N, RMAX, HMAX, SHAPES, targetPot, volume, lump, shape as doShape, match, priceFor, smooth } from './pot.js';

const GLAZES = [
  { id: 'white', vi: 'Trắng ngà', en: 'Ivory', c: '#f1ead8', cost: 0 }, { id: 'brown', vi: 'Nâu đất', en: 'Earth brown', c: '#8a5536', cost: 0 }, { id: 'blue', vi: 'Lam', en: 'Cobalt', c: '#2f5fb3', cost: 0 },
  { id: 'celadon', vi: 'Men ngọc', en: 'Celadon', c: '#8fc7ae', cost: 60 }, { id: 'red', vi: 'Đỏ son', en: 'Vermilion', c: '#c8402a', cost: 80 }, { id: 'yellow', vi: 'Vàng nghệ', en: 'Turmeric', c: '#e6b030', cost: 80 },
  { id: 'green', vi: 'Xanh rêu', en: 'Moss', c: '#4f7a3a', cost: 100 }, { id: 'purple', vi: 'Tím than', en: 'Plum', c: '#5d3a7a', cost: 120 }, { id: 'black', vi: 'Đen bóng', en: 'Jet', c: '#25222a', cost: 150 }, { id: 'pink', vi: 'Hồng đào', en: 'Peach', c: '#ef9a8f', cost: 150 }
];
const PATS = [{ id: 'band', vi: 'Viền', en: 'Band', cost: 0 }, { id: 'dots', vi: 'Chấm bi', en: 'Dots', cost: 70 }, { id: 'wave', vi: 'Sóng', en: 'Waves', cost: 110 }, { id: 'leaf', vi: 'Lá', en: 'Leaves', cost: 160 }];
const CLAYS = [{ id: 'terra', vi: 'Đất nung', en: 'Terracotta', c: '#b8734f', mul: 1, cost: 0 }, { id: 'stone', vi: 'Đất sành', en: 'Stoneware', c: '#9c8f80', mul: 1.2, cost: 180 }, { id: 'porc', vi: 'Sứ trắng', en: 'Porcelain', c: '#e6e1d8', mul: 1.45, cost: 420 }];
const WHEELS = [{ vi: 'Bàn xoay gỗ', en: 'Wooden wheel', cost: 0, brush: 24, power: 1 }, { vi: 'Bàn xoay êm', en: 'Smooth wheel', cost: 150, brush: 30, power: 1.35 }, { vi: 'Bàn xoay điện', en: 'Electric wheel', cost: 380, brush: 36, power: 1.8 }];
const FACES = ['#f2c9a0', '#d9a77a', '#a8714a', '#f6d7bd', '#7a4a2e'], HAIR = ['#2a1c14', '#5a3a22', '#c98a3a', '#8a8a8a', '#1c1c2a', '#b0452a'];

const P = store('v1', { coins: 0, earned: 0, sold: 0, glazes: ['white', 'brown', 'blue'], pats: ['band'], clays: ['terra'], clay: 'terra', wheel: 0, gallery: {}, best: 0, perfect: 0, day: 1, oi: 0 });
const fx = particles();
let S, scene = 'title', stage = 'center', order = null, pot = null, V = 0, tgt = null, wob = 1, rot = 0, touching = null, glaze = 'blue', pat = 'band', baseGlaze = null, kilnT = 0, result = null, shopTab = 0, hum = null, mBest = 0, freeMode = false, ghostSel = 0;
const rep = () => P.sold;
const glazeC = (id) => (GLAZES.find((g) => g.id === id) || GLAZES[0]).c;
const clayDef = () => CLAYS.find((c) => c.id === P.clay) || CLAYS[0];

// ---------- đơn hàng ----------
function newOrder() {
  // [w25] Đua online: mọi người cùng một đơn hàng (dáng, men, số vạch theo hạt giống chung, không phụ thuộc uy tín / men đã mua)
  const rc = Hub.race && Hub.race.on && !freeMode, rr = rc ? Hub.race.rng(21) : null, rp = (a) => a[Math.floor(rr() * a.length)];
  const avail = SHAPES.filter((s) => rep() >= s.rep); const sh = freeMode ? SHAPES[ghostSel] : rc ? rp(SHAPES) : pick(avail.slice(-5).concat(avail.slice(0, 2)));
  const gl = rc ? rp(GLAZES).id : pick(P.glazes.concat(P.glazes.length > 3 ? [pick(GLAZES).id] : [])), bands = rc ? Math.floor(rr() * 3) : Math.random() < 0.3 ? 0 : 1 + Math.floor(Math.random() * Math.min(3, 1 + rep() / 6));
  order = { shape: sh, glaze: gl, bands, bandColor: pick(GLAZES.filter((g) => g.id !== gl)).id, face: pick(FACES), hair: pick(HAIR), patience: 1, name: pick(['An', 'Bình', 'Chi', 'Dũng', 'Giang', 'Hà', 'Khoa', 'Lan', 'Minh', 'Ngọc', 'Phúc', 'Quân', 'Thảo', 'Vy']) };
  tgt = targetPot(sh); V = volume(tgt); pot = lump(V); pot.bands = []; pot.base = null; pot.fired = false; pot.clay = P.clay;
  stage = 'center'; wob = 1; baseGlaze = null; result = null; mBest = 0; glaze = order.glaze; scene = 'work'; Hub.started();
}
function orderText() {
  const o = order; const g = GLAZES.find((x) => x.id === o.glaze);
  if (freeMode) return T('Tự do: nặn ', 'Free: throw a ') + T(o.shape.vi, o.shape.en).toLowerCase() + T(' theo ý bạn', ' your way');
  return T('Cho tôi một ', 'I would like a ') + T(o.shape.vi, o.shape.en).toLowerCase() + T(' men ', ' in ') + T(g.vi, g.en).toLowerCase() + (o.bands ? T(', có ' + o.bands + ' đường viền', ', with ' + o.bands + ' band' + (o.bands > 1 ? 's' : '')) : T(', không viền', ', no bands')) + '.';
}

// ---------- âm thanh bàn xoay ----------
function humOn(on) {
  const A = snd.ctx; if (!A) return;
  if (on && !hum && snd.on) { const len = A.sampleRate * 2, b = A.createBuffer(1, len, A.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < len; i++) { v = v * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = v; } const s = A.createBufferSource(); s.buffer = b; s.loop = true; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const g = A.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(snd.music); s.start(); hum = { s, g }; }
  if (hum) hum.g.gain.setTargetAtTime(on && snd.on ? (touching ? 0.9 : 0.35) : 0, A.currentTime, 0.1);
}

// ---------- vẽ bình ----------
function sliceColor(p, u, fired) {
  for (let k = p.bands.length - 1; k >= 0; k--) { const b = p.bands[k]; if (b.pat === 'band' && u >= b.u0 && u <= b.u1) return glazeC(b.c); }
  if (p.base) return glazeC(p.base);
  const cl = CLAYS.find((c) => c.id === p.clay) || CLAYS[0]; return fired ? shade(cl.c, 0.08) : shade(cl.c, -0.12);
}
export function drawPot(ctx, p, cx, by, s, o = {}) {
  const H = p.H * s, n = N, wet = !p.fired && !o.dry, glossy = p.fired && (p.base || p.bands.length);
  const rows = []; for (let i = 0; i < n; i++) rows.push([p.r[i] * s, by - (i + 0.5) / n * H]);
  // bóng đổ
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(cx + 4, by + 2, p.r[0] * s * 1.05, p.r[0] * s * 0.22, 0, 0, 7); ctx.fill();
  // từng lát
  for (let i = 0; i < n; i++) {
    const r0 = i ? rows[i - 1][0] : p.r[0] * s, y0 = i ? rows[i - 1][1] : by, r1 = rows[i][0], y1 = rows[i][1], rm = Math.max(r0, r1);
    const c = sliceColor(p, (i + 0.5) / n, p.fired);
    const g = ctx.createLinearGradient(cx - rm, 0, cx + rm, 0); g.addColorStop(0, shade(c, -0.5)); g.addColorStop(0.28, shade(c, glossy ? 0.3 : 0.12)); g.addColorStop(0.42, shade(c, glossy ? 0.12 : 0.04)); g.addColorStop(0.75, shade(c, -0.18)); g.addColorStop(1, shade(c, -0.55));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - r0, y0 + 0.6); ctx.lineTo(cx - r1, y1 - 0.6); ctx.lineTo(cx + r1, y1 - 0.6); ctx.lineTo(cx + r0, y0 + 0.6); ctx.closePath(); ctx.fill();
  }
  // đỉnh (miệng bình)
  const top = rows[n - 1], rt = top[0], yt = by - H, rim = Math.max(3, rt * 0.24);
  ctx.fillStyle = shade(sliceColor(p, 1, p.fired), 0.15); ctx.beginPath(); ctx.ellipse(cx, yt, rt, rim, 0, 0, 7); ctx.fill();
  const ig = ctx.createLinearGradient(0, yt - rim, 0, yt + rim); ig.addColorStop(0, 'rgba(0,0,0,.65)'); ig.addColorStop(1, 'rgba(0,0,0,.25)'); ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(cx, yt + 0.5, rt * 0.82, rim * 0.78, 0, 0, 7); ctx.fill();
  // hoa văn xoay theo bàn
  const ang = o.rot || 0;
  for (const b of p.bands) {
    if (b.pat === 'band') continue; const um = (b.u0 + b.u1) / 2, i = Math.min(n - 1, Math.floor(um * n)), r = rows[i][0], y = rows[i][1]; ctx.fillStyle = glazeC(b.c); ctx.strokeStyle = glazeC(b.c);
    const cnt = Math.max(5, Math.round(r / 7));
    for (let k = 0; k < cnt; k++) { const th = ang + k / cnt * Math.PI * 2, cz = Math.cos(th); if (cz < 0.05) continue; const x = cx + Math.sin(th) * r * 0.97;
      ctx.globalAlpha = 0.5 + 0.5 * cz;
      if (b.pat === 'dots') { ctx.beginPath(); ctx.ellipse(x, y, 3.6 * s * 2 * cz, 3.6 * s * 2, 0, 0, 7); ctx.fill(); }
      else if (b.pat === 'leaf') { ctx.beginPath(); ctx.ellipse(x, y, 3 * s * 2 * cz, 7 * s * 2, 0.5, 0, 7); ctx.fill(); }
      else if (b.pat === 'wave') { ctx.lineWidth = 2.5 * s * 2; ctx.beginPath(); for (let q = -4; q <= 4; q++) { const th2 = th + q * 0.04, c2 = Math.cos(th2); if (c2 < 0) continue; ctx.lineTo(cx + Math.sin(th2) * r * 0.97, y + Math.sin(q * 0.8 + k) * 5 * s * 2); } ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
  // vệt xoay của đất ướt
  if (wet) { ctx.strokeStyle = 'rgba(60,30,15,.14)'; ctx.lineWidth = 1; for (let i = 2; i < n; i += 3) { const [r, y] = rows[i]; ctx.beginPath(); ctx.ellipse(cx, y, r * 0.99, Math.max(1, r * 0.06), 0, 0.15, Math.PI - 0.15); ctx.stroke(); }
    for (let k = 0; k < 7; k++) { const th = ang * 1.0 + k * 0.9, cz = Math.cos(th); if (cz < 0.2) continue; const i = (k * 7 + 5) % n, [r, y] = rows[i]; ctx.fillStyle = 'rgba(255,240,220,' + (0.18 * cz) + ')'; ctx.fillRect(cx + Math.sin(th) * r - 1, y - 6, 2, 12); } }
  if (glossy) { ctx.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 1; i < n - 1; i++) { const [r, y] = rows[i]; ctx.fillRect(cx - r * 0.55, y - H / n / 2, r * 0.1, H / n + 0.5); } }
}
function wheel(ctx, cx, by, s, ang) {
  const R = RMAX * s * 1.25;
  ctx.fillStyle = '#3a3340'; ctx.beginPath(); ctx.moveTo(cx - R * 0.5, by + 18); ctx.lineTo(cx + R * 0.5, by + 18); ctx.lineTo(cx + R * 0.7, by + 90 * s + 40); ctx.lineTo(cx - R * 0.7, by + 90 * s + 40); ctx.fill();
  ctx.fillStyle = '#6b6372'; ctx.beginPath(); ctx.ellipse(cx, by + 12, R, R * 0.2, 0, 0, 7); ctx.fill();
  const g = ctx.createLinearGradient(cx - R, 0, cx + R, 0); g.addColorStop(0, '#77707c'); g.addColorStop(0.35, '#c9c2cc'); g.addColorStop(1, '#5c5562'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, by + 4, R, R * 0.2, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,50,.35)'; ctx.lineWidth = 1.5; for (let k = 0; k < 6; k++) { const th = ang * 2 + k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(cx, by + 4); ctx.lineTo(cx + Math.cos(th) * R * 0.95, by + 4 + Math.sin(th) * R * 0.19); ctx.stroke(); }
}
function ghost(ctx, q, cx, by, s) {
  ctx.save(); ctx.setLineDash([7, 6]); ctx.lineDashOffset = -S.t * 18; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.5;
  for (const sg of [-1, 1]) { ctx.beginPath(); for (let i = 0; i <= N; i++) { const r = q.r[Math.min(N - 1, i)] * s, y = by - Math.min(1, i / N) * q.H * s; i ? ctx.lineTo(cx + sg * r, y) : ctx.moveTo(cx + sg * q.r[0] * s, by); } ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(cx - q.r[N - 1] * s, by - q.H * s); ctx.lineTo(cx + q.r[N - 1] * s, by - q.H * s); ctx.stroke(); ctx.restore();
}
function hand(ctx, x, y, side) {
  ctx.save(); ctx.translate(x, y); ctx.scale(side, 1);
  const g = ctx.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, '#f6cfa8'); g.addColorStop(1, '#d9a47a'); ctx.fillStyle = g;
  rr(ctx, 0, -11, 90, 22, 11); ctx.fill(); rr(ctx, 14, -22, 70, 16, 8); ctx.fill(); rr(ctx, 14, 6, 66, 16, 8); ctx.fill();
  ctx.fillStyle = 'rgba(140,80,50,.45)'; rr(ctx, 0, -11, 18, 22, 10); ctx.fill(); ctx.restore();
}
function customer(ctx, x, y, s, o, mood = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = shade(o.hair, 0.3); rr(ctx, -34, 26, 68, 50, 22); ctx.fill();
  ctx.fillStyle = o.face; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill();
  ctx.fillStyle = o.hair; ctx.beginPath(); ctx.arc(0, -6, 31, Math.PI * 1.05, Math.PI * 1.95); ctx.quadraticCurveTo(10, -18, -28, -2); ctx.fill();
  ctx.fillStyle = '#2a1c24'; ctx.beginPath(); ctx.arc(-10, 2, 3.4, 0, 7); ctx.arc(10, 2, 3.4, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(240,120,120,.4)'; ctx.beginPath(); ctx.arc(-18, 10, 5, 0, 7); ctx.arc(18, 10, 5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#6a2a2a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); if (mood >= 0) ctx.arc(0, 12, 7, 0.2, Math.PI - 0.2); else ctx.arc(0, 20, 7, Math.PI + 0.3, -0.3); ctx.stroke();
  ctx.restore();
}

// ---------- bố cục ----------
function layout() {
  const W = S.W, H = S.H, sa = Hub.safe, land = W > H * 1.1, top = 56 + sa.t;
  const panelH = land ? 0 : (stage === 'glaze' ? 150 : 96) + sa.b, side = land ? Math.min(260, W * 0.3) : 0;
  const bubbleH = land ? 0 : 74;
  const aw = W - side - sa.l - sa.r, ah = H - top - panelH - bubbleH;
  const s = Math.min(aw / (RMAX * 2.7), ah / (HMAX * 1.25));
  return { land, top, side, s, cx: sa.l + aw / 2, by: top + bubbleH + ah - 30 * s - 20, panelY: H - panelH, bubbleY: top };
}
// ---------- tương tác ----------
function potCoords(x, y) { const l = layout(); return [Math.abs(x - l.cx) / l.s, (l.by - y) / l.s, x < l.cx ? -1 : 1]; }
function work(dt) {
  if (!pot) return;
  rot += dt * (stage === 'glaze' ? 3 : 7);
  if (stage === 'center') { if (touching) { wob = Math.max(0, wob - dt * 0.55); if (Math.random() < dt * 20) splash(); } if (wob <= 0.02) { stage = 'shape'; snd.good(); Hub.toast(T('Đất đã vào tâm! Giờ nặn theo dáng mẫu.', 'Centered! Now shape it to the outline.'), 2200); } }
  else if (stage === 'shape' && touching) {
    const [dx, y] = potCoords(touching.x, touching.y); const wh = WHEELS[P.wheel];
    if (doShape(pot, V, dx, y, dt, wh.power, wh.brush)) { if (Math.random() < dt * 25) splash(); }
  } else if (stage === 'shape') smooth(pot, dt * 0.3);
  if (stage === 'shape') mBest = match(pot, tgt);
  if (stage === 'kiln') { kilnT += dt; if (kilnT > 2.6) finishKiln(); }
  humOn(scene === 'work' && (stage === 'center' || stage === 'shape' || stage === 'glaze'));
}
function splash() { if (!touching) return; fx.burst(touching.x, touching.y, ['rgba(160,200,240,.9)', 'rgba(180,120,90,.8)'], 2, 120, { g: 400, r: 2.2, life: 0.5 }); if (Math.random() < 0.3) snd.noise(0.06, { vol: 0.03, freq: 1400, ftype: 'bandpass' }); }
function paintAt(x, y) {
  const l = layout(); const u = clamp((l.by - y) / (pot.H * l.s), 0, 1); const dx = Math.abs(x - l.cx) / l.s; if (dx > RMAX * 1.1 || u <= 0 || u >= 1) return;
  const half = pat === 'band' ? 0.035 : 0.03;
  const last = pot.bands[pot.bands.length - 1];
  if (last && last.live) { last.u0 = Math.min(last.u0, u - half); last.u1 = Math.max(last.u1, u + half); last.u0 = clamp(last.u0, 0, 1); last.u1 = clamp(last.u1, 0, 1); if (last.pat !== 'band') { const m = (last.u0 + last.u1) / 2; last.u0 = m - half; last.u1 = m + half; } return; }
  pot.bands.push({ u0: clamp(u - half, 0, 1), u1: clamp(u + half, 0, 1), c: glaze, pat, live: true }); snd.pop(0.8 + u * 0.6);
}
function countBands(p) { const bs = p.bands.filter((b) => b.u1 - b.u0 > 0.01).map((b) => [b.u0, b.u1]).sort((a, b) => a[0] - b[0]); let n = 0, end = -1; for (const [a, b] of bs) { if (a > end + 0.005) n++; end = Math.max(end, b); } return n; }
function toKiln() { stage = 'kiln'; kilnT = 0; snd.tone(110, 2.4, { type: 'sawtooth', vol: 0.06, filter: 400, attack: 0.5 }); snd.noise(2.4, { vol: 0.08, freq: 600, attack: 0.6 }); }
function finishKiln() {
  pot.fired = true; stage = 'done';
  const m = match(pot, tgt), glazeOk = pot.base === order.glaze, nb = countBands(pot), bandsOk = nb === order.bands;
  const price = freeMode ? 0 : priceFor(order.shape, m, glazeOk, bandsOk, clayDef().mul);
  const mood = m >= 0.85 && glazeOk ? 1 : m >= 0.7 ? 0 : -1;
  result = { m, glazeOk, bandsOk, nb, price, mood, t0: S.t };
  if (Hub.race && Hub.race.on && !freeMode) Hub.gameOver({ won: true, record: false, score: Math.round(m * 100) + (glazeOk ? 10 : 0) + (bandsOk ? 10 : 0), format: (v) => v + T(' điểm', ' pts'), delay: 1200 });
  if (!freeMode) { P.coins += price; P.earned += price; P.sold++; }
  const g = P.gallery[order.shape.id]; if (!g || m > g.m) { P.gallery[order.shape.id] = { m, H: pot.H, r: Array.from(pot.r, (v) => Math.round(v)), base: pot.base, bands: pot.bands.map(({ u0, u1, c, pat: pt }) => ({ u0: +u0.toFixed(3), u1: +u1.toFixed(3), c, pat: pt })), clay: pot.clay }; result.gallery = true; }
  P.best = Math.max(P.best, m); P.$save();
  snd.fanfare(); for (let k = 0; k < 3; k++) setTimeout(() => fx.burst(S.W / 2, S.H * 0.4, ['#ffd166', '#ffb04a', '#fff'], 18, 200, { g: 200, shape: 'rect', r: 3 }), k * 160);
  Hub.unlock('first'); if (m >= 0.9) Hub.unlock('m90'); if (m >= 0.96) Hub.unlock('m96'); if (P.sold >= 10) Hub.unlock('sold10'); if (P.sold >= 40) Hub.unlock('sold40');
  if (m >= 0.88 && glazeOk && bandsOk) { P.perfect++; Hub.unlock('perfect'); }
  if (SHAPES.every((s) => P.gallery[s.id])) Hub.unlock('gallery'); if (P.earned >= 1000) Hub.unlock('rich');
  if (!freeMode) Hub.saveScore(P.earned, { mode: 'earned' });
  P.$save();
}

// ---------- màn hình ----------
function studioBg(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f3e6d4'); g.addColorStop(0.62, '#e8d3b8'); g.addColorStop(0.62, '#b98d68'); g.addColorStop(1, '#8a6246'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // cửa sổ + kệ
  const wx = W * 0.08, wy = Math.max(H * 0.1, 64 + 70), ww = Math.min(160, W * 0.22), wh = ww * 0.8; ctx.fillStyle = '#cfe8f5'; rr(ctx, wx, wy, ww, wh, 8); ctx.fill(); ctx.strokeStyle = '#8a6246'; ctx.lineWidth = 6; ctx.stroke(); ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,230,.25)'; ctx.beginPath(); ctx.moveTo(wx, wy + wh); ctx.lineTo(wx + ww, wy + wh); ctx.lineTo(wx + ww * 2.2, H * 0.62); ctx.lineTo(wx + ww * 0.6, H * 0.62); ctx.fill();
  ctx.fillStyle = '#9a6e4c'; ctx.fillRect(W * 0.62, H * 0.2, W * 0.36, 8); ctx.fillRect(W * 0.62, H * 0.38, W * 0.36, 8);
  let k = 0; for (const id in P.gallery) { if (k >= 8) break; const gp = P.gallery[id]; const p = { r: Float32Array.from(gp.r), H: gp.H, bands: gp.bands, base: gp.base, fired: true, clay: gp.clay }; const sh = k < 4 ? H * 0.2 : H * 0.38; drawPot(ctx, p, W * 0.66 + (k % 4) * W * 0.085, sh, Math.min(W, H) * 0.00032 * 0.6 * 2.2, { dry: true }); k++; }
}
function topBar(ctx, W, title) {
  const sa = Hub.safe; ctx.fillStyle = 'rgba(70,40,25,.82)'; ctx.fillRect(0, 0, W, 54 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 5 + sa.t, 44, 44, pill('', { color: '#fff4e4', ink: '#5a3520', icon: IC.back, r: 22, flat: true }))) back();
  txt(ctx, title, 62 + sa.l + mbX(), 28 + sa.t, 17, '#fff4e4', 'left', 900, W - 220);
  coin(ctx, W - 100 - sa.r, 28 + sa.t, 10); txt(ctx, fmt(P.coins), W - 84 - sa.r, 29 + sa.t, 17, '#ffe08a', 'left', 900);
}
function back() { if (scene === 'work') { scene = 'title'; pot = null; humOn(false); return true; } if (scene !== 'title') { scene = 'title'; return true; } return undefined; }
function workScreen(ctx, W, H) {
  studioBg(ctx, W, H); ctx.fillStyle = 'rgba(60,30,15,.25)'; ctx.fillRect(0, 0, W, H);
  const l = layout(), sa = Hub.safe;
  topBar(ctx, W, freeMode ? T('Xưởng tự do', 'Free studio') : T('Đơn hàng', 'Order') + ' · ' + T(order.shape.vi, order.shape.en));
  // khách + bong bóng thoại
  const bx = l.land ? sa.l + 10 : sa.l + 10, byy = l.land ? l.top + 10 : l.bubbleY + 6, bw = l.land ? Math.min(260, W * 0.3) - 20 : W - 20 - sa.l - sa.r;
  if (!freeMode) customer(ctx, bx + 32, byy + 34, 0.8, order, result ? result.mood : 0);
  rr(ctx, bx + 70, byy, bw - 70, l.land ? 120 : 64, 14); ctx.fillStyle = 'rgba(255,250,240,.95)'; ctx.fill();
  wrap(ctx, orderText(), bx + 82, byy + 18, 13, '#5a3520', bw - 94, 1.3, 'left', 700);
  if (!freeMode) { const gs = 9; ctx.fillStyle = glazeC(order.glaze); ctx.beginPath(); ctx.arc(bx + bw - 18, byy + (l.land ? 100 : 48), gs, 0, 7); ctx.fill(); }
  // bàn xoay + bình
  const wobX = stage === 'center' ? Math.sin(S.t * 14) * wob * 16 * l.s : 0;
  wheel(ctx, l.cx, l.by, l.s, rot);
  if (stage !== 'kiln') drawPot(ctx, pot, l.cx + wobX, l.by, l.s, { rot });
  if (stage === 'shape' || stage === 'center') ghost(ctx, tgt, l.cx, l.by, l.s);
  if (touching && (stage === 'shape' || stage === 'center')) { const [, , side] = potCoords(touching.x, touching.y); hand(ctx, touching.x, touching.y, side); }
  // lò nung
  if (stage === 'kiln') { const k = clamp(kilnT / 2.6, 0, 1); ctx.fillStyle = '#4a2f28'; rr(ctx, l.cx - 120 * l.s * 1.6, l.by - HMAX * l.s * 1.05, 240 * l.s * 1.6, HMAX * l.s * 1.1, 20); ctx.fill(); const gl = ctx.createRadialGradient(l.cx, l.by - pot.H * l.s / 2, 10, l.cx, l.by - pot.H * l.s / 2, 200 * l.s * 1.4); gl.addColorStop(0, 'rgba(255,190,80,' + (0.5 + 0.4 * Math.sin(k * Math.PI)) + ')'); gl.addColorStop(1, 'rgba(255,90,20,.1)'); ctx.fillStyle = gl; ctx.fillRect(l.cx - 200 * l.s * 1.6, l.by - HMAX * l.s, 400 * l.s * 1.6, HMAX * l.s); drawPot(ctx, pot, l.cx, l.by, l.s, { rot, dry: true }); if (Math.random() < 0.3) fx.burst(l.cx + (Math.random() - 0.5) * 160 * l.s, l.by, ['#ffb04a', '#ff7a2a'], 1, 80, { g: -120, life: 0.8 }); txt(ctx, T('Đang nung…', 'Firing…'), l.cx, l.by - HMAX * l.s * 0.95, 18, '#ffe08a', 'center', 900); }
  // bảng điều khiển
  const px = l.land ? W - l.side - sa.r : sa.l, py = l.land ? l.top : l.panelY, pw = l.land ? l.side : W - sa.l - sa.r, ph = l.land ? H - l.top - sa.b : H - l.panelY;
  ctx.fillStyle = 'rgba(70,40,25,.85)'; rr(ctx, px, py, pw, ph, l.land ? 0 : 18); ctx.fill();
  const inner = { x: px + 12, y: py + 10, w: pw - 24 };
  if (stage === 'center') { txt(ctx, T('Giữ ngón tay lên cục đất để định tâm', 'Hold your finger on the clay to center it'), inner.x + inner.w / 2, inner.y + 18, 14, '#fff4e4', 'center', 800, inner.w); rr(ctx, inner.x, inner.y + 38, inner.w, 14, 7); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fill(); rr(ctx, inner.x, inner.y + 38, inner.w * (1 - wob), 14, 7); ctx.fillStyle = '#7cd992'; ctx.fill(); }
  else if (stage === 'shape') {
    const m = mBest; txt(ctx, T('Khớp dáng', 'Shape match') + ': ' + Math.round(m * 100) + '%', inner.x, inner.y + 16, 16, m >= 0.9 ? '#7cd992' : m >= 0.75 ? '#ffe08a' : '#ffb0a0', 'left', 900);
    rr(ctx, inner.x, inner.y + 32, inner.w * (l.land ? 1 : 0.5), 10, 5); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fill(); rr(ctx, inner.x, inner.y + 32, inner.w * (l.land ? 1 : 0.5) * m, 10, 5); ctx.fillStyle = m >= 0.9 ? '#7cd992' : '#ffb04a'; ctx.fill();
    const bw2 = l.land ? inner.w : Math.min(170, inner.w * 0.45); const bxx = l.land ? inner.x : inner.x + inner.w - bw2, byy2 = l.land ? inner.y + 60 : inner.y + 6;
    if (S.button('toglaze', bxx, byy2, bw2, 52, pill(T('Xong dáng ›', 'Shape done ›'), { color: '#2f9a6a', size: 16 }), { disabled: m < 0.4 })) { stage = 'glaze'; pot.bands = []; pot.base = null; snd.good(); }
    if (!l.land) txt(ctx, T('Kéo ngón tay sát thành đất để bóp vào / kéo ra', 'Drag along the clay wall to squeeze in / pull out'), inner.x, inner.y + 58, 11.5, 'rgba(255,244,228,.75)', 'left', 700, inner.w - bw2 - 10);
    else wrap(ctx, T('Kéo ngón tay sát thành đất để bóp vào hoặc kéo ra. Đất giữ nguyên thể tích: bóp hẹp thì bình cao lên.', 'Drag along the clay wall to squeeze in or pull out. Clay keeps its volume: squeeze it thin and it grows taller.'), inner.x + inner.w / 2, inner.y + 140, 12, 'rgba(255,244,228,.8)', inner.w);
  } else if (stage === 'glaze') {
    // chọn men
    const gl = GLAZES.filter((g) => P.glazes.includes(g.id) || (Hub.race && Hub.race.on)); const cs = Math.min(40, (inner.w - (l.land ? 0 : 0)) / Math.min(gl.length, l.land ? 5 : 10) - 6);
    gl.forEach((g, i) => { const per = l.land ? 5 : 10, x = inner.x + (i % per) * (cs + 6), y = inner.y + Math.floor(i / per) * (cs + 6); if (S.button('g' + g.id, x, y, cs, cs, (c, X, Y, w) => { c.fillStyle = g.c; c.beginPath(); c.arc(X + w / 2, Y + w / 2, w / 2 - 2, 0, 7); c.fill(); if (glaze === g.id) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); } if (order && g.id === order.glaze && !freeMode) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X + w - 6, Y + 6, 4, 0, 7); c.fill(); } })) { glaze = g.id; snd.pop(1.2); } });
    const rowsG = Math.ceil(gl.length / (l.land ? 5 : 10)); let y = inner.y + rowsG * (cs + 6) + 4;
    const pts = PATS.filter((p) => P.pats.includes(p.id)); const pw2 = (inner.w - 6 * pts.length) / (pts.length + 1);
    if (S.button('base', inner.x, y, pw2, 40, pill(T('Phủ men', 'Dip'), { color: '#b8734f', size: 13 }))) { pot.base = glaze; pot.bands = pot.bands.filter((b) => b.pat !== 'band' || b.c !== glaze); snd.noise(0.3, { vol: 0.08, freq: 1000 }); fx.burst(l.cx, l.by - pot.H * l.s / 2, [glazeC(glaze)], 16, 160, { g: 300 }); }
    pts.forEach((p, i) => { if (S.button('p' + p.id, inner.x + (i + 1) * (pw2 + 6), y, pw2, 40, pill(T(p.vi, p.en), { color: pat === p.id ? '#ffe08a' : '#6b4a35', ink: pat === p.id ? '#5a3520' : '#fff', size: 13 }))) pat = p.id; });
    y += 48; const bw3 = (inner.w - 12) / 3;
    if (S.button('undo', inner.x, y, bw3, 44, pill(T('Hoàn tác', 'Undo'), { color: '#6b4a35', icon: IC.undo, size: 13 }))) { if (pot.bands.length) pot.bands.pop(); else pot.base = null; }
    if (S.button('reshape', inner.x + bw3 + 6, y, bw3, 44, pill(T('Nặn lại', 'Reshape'), { color: '#6b4a35', size: 13 }))) { stage = 'shape'; }
    if (S.button('kiln', inner.x + 2 * (bw3 + 6), y, bw3, 44, pill(T('Nung 🔥', 'Fire 🔥'), { color: '#d4552a', size: 14 }))) toKiln();
    if (!freeMode) txt(ctx, T('Viền: ', 'Bands: ') + countBands(pot) + '/' + order.bands + ' · ' + T('Men: ', 'Glaze: ') + (pot.base === order.glaze ? '✓' : '✗'), l.cx, l.by + 40 * l.s + 18, 13, '#fff4e4', 'center', 800);
  }
  if (stage === 'done' && result) resultCard(ctx, W, H);
}
function resultCard(ctx, W, H) {
  ctx.fillStyle = 'rgba(40,20,10,.45)'; ctx.fillRect(0, 0, W, H);
  S.fit(340, 420, (c, w, h) => {
    rr(c, 0, 0, w, h, 24); c.fillStyle = '#fff6e8'; c.fill(); c.strokeStyle = '#b8734f'; c.lineWidth = 3; c.stroke();
    txt(c, result.mood > 0 ? T('Tuyệt đẹp!', 'Beautiful!') : result.mood === 0 ? T('Cũng ổn đấy', 'Not bad') : T('Hơi khác ý tôi…', 'Not quite what I wanted…'), w / 2, 34, 22, '#5a3520', 'center', 900);
    { let mr = 0; for (let i = 0; i < N; i++) mr = Math.max(mr, pot.r[i]); drawPot(c, pot, w / 2, 214, Math.min(0.8, 150 / pot.H, 130 / mr), { rot: S.t * 2 }); }
    const at = S.t - result.t0; const sc = Math.round(result.m * 100 * Math.min(1, at * 1.5));
    txt(c, T('Khớp dáng ', 'Shape ') + sc + '%', w / 2, 238, 18, result.m >= 0.9 ? '#2f9a6a' : '#b8734f', 'center', 900);
    if (!freeMode) { txt(c, (result.glazeOk ? '✓ ' : '✗ ') + T('Men đúng yêu cầu', 'Requested glaze'), w / 2, 264, 13, result.glazeOk ? '#2f9a6a' : '#c8402a', 'center', 800); txt(c, (result.bandsOk ? '✓ ' : '✗ ') + T('Số viền ', 'Bands ') + result.nb + '/' + order.bands, w / 2, 284, 13, result.bandsOk ? '#2f9a6a' : '#c8402a', 'center', 800);
      coin(c, w / 2 - 34, 316, 12); txt(c, '+' + result.price, w / 2 - 16, 317, 24, '#c98a00', 'left', 900); }
    if (result.gallery) txt(c, T('★ Đặt lên kệ trưng bày!', '★ Placed on the display shelf!'), w / 2, 344, 13, '#8e5bd6', 'center', 800);
    if (S.button('next', 20, h - 66, w - 40, 50, pill(freeMode ? T('Nặn tiếp', 'Throw another') : T('Khách tiếp theo', 'Next customer'), { color: '#2f9a6a', icon: IC.play, size: 17 }))) newOrder();
  });
}
function titleScreen(ctx, W, H) {
  studioBg(ctx, W, H); const sa = Hub.safe, land = W > H * 1.2;
  const cx = land ? W * 0.3 : W / 2, s = Math.min(W, H) / 900;
  if (!titleScreen.p) { const sh = SHAPES[5], t = targetPot(sh); titleScreen.p = { r: t.r, H: t.H, bands: [{ u0: 0.55, u1: 0.62, c: 'white', pat: 'band' }, { u0: 0.3, u1: 0.36, c: 'yellow', pat: 'dots' }], base: 'blue', fired: true, clay: 'terra' }; }
  const by = land ? H * 0.78 : H * 0.42; wheel(ctx, cx, by, s * 1.4, S.t * 4); drawPot(ctx, titleScreen.p, cx, by, s * 1.4, { rot: S.t * 3 });
  ctx.save(); ctx.shadowColor = 'rgba(255,255,255,.7)'; ctx.shadowBlur = 10; txt(ctx, T('Bàn Xoay Gốm', 'Pottery Wheel'), cx, land ? H * 0.16 + sa.t : 60 + sa.t, Math.min(46, (land ? W * 0.5 : W) * 0.1), '#5a3520', 'center', 900); ctx.restore();
  txt(ctx, T('Nặn · tráng men · nung · bán', 'Throw · glaze · fire · sell'), cx, (land ? H * 0.16 + 34 : 96) + sa.t, 14, '#8a5536', 'center', 800);
  const bw = Math.min(290, (land ? W * 0.4 : W) - 48), bx = (land ? W * 0.72 : W / 2) - bw / 2; let y = land ? H * 0.22 : by + 80 * s + 50;
  if (S.button('play', bx, y, bw, 56, pill(T('Mở xưởng', 'Open the studio'), { color: '#2f9a6a', size: 19, icon: IC.play }))) { freeMode = false; newOrder(); }
  y += 66; if (S.button('free', bx, y, bw, 48, pill(T('Nặn tự do', 'Free throwing'), { color: '#b8734f' }))) { freeMode = true; scene = 'pick'; }
  y += 58; if (S.button('shop', bx, y, (bw - 8) / 2, 48, pill(T('Cửa hàng', 'Shop'), { color: '#8e5bd6', icon: IC.cart, size: 15 }))) scene = 'shop';
  if (S.button('gal', bx + (bw + 8) / 2, y, (bw - 8) / 2, 48, pill(T('Kệ gốm', 'Gallery'), { color: '#3a7bd5', size: 15 }))) scene = 'gallery';
  y += 60; txt(ctx, T('Đã bán ', 'Sold ') + P.sold + ' · ' + T('Uy tín mở dáng mới ở 3/6/10/15', 'New shapes at 3/6/10/15 sales'), bx + bw / 2, y, 12, '#5a3520', 'center', 700, bw + 40);
  coin(ctx, W - 100 - sa.r, 26 + sa.t, 10); txt(ctx, fmt(P.coins), W - 84 - sa.r, 27 + sa.t, 17, '#8a5536', 'left', 900);
}
function pickScreen(ctx, W, H) {
  studioBg(ctx, W, H); topBar(ctx, W, T('Chọn dáng để nặn', 'Pick a shape'));
  const sa = Hub.safe, cols = W > 700 ? 5 : 3, cw = Math.min(140, (W - 24) / cols - 8);
  SHAPES.forEach((sh, i) => { const x = W / 2 - (cols * (cw + 8) - 8) / 2 + (i % cols) * (cw + 8), y = 70 + sa.t + Math.floor(i / cols) * (cw + 8); const t = targetPot(sh);
    if (S.button('sh' + i, x, y, cw, cw, (c, X, Y, w, h, st) => { rr(c, X, Y, w, h, 16); c.fillStyle = st.hot ? '#fff' : 'rgba(255,250,240,.85)'; c.fill(); drawPot(c, { r: t.r, H: t.H, bands: [], base: null, fired: true, clay: P.clay }, X + w / 2, Y + h - 26, w / 330, { dry: true }); txt(c, T(sh.vi, sh.en), X + w / 2, Y + h - 12, 12, '#5a3520', 'center', 800, w - 6); })) { ghostSel = i; newOrder(); } });
}
function shopScreen(ctx, W, H) {
  studioBg(ctx, W, H); ctx.fillStyle = 'rgba(60,30,15,.35)'; ctx.fillRect(0, 0, W, H); topBar(ctx, W, T('Cửa hàng xưởng', 'Studio shop'));
  const sa = Hub.safe, tabs = [T('Men', 'Glazes'), T('Hoa văn', 'Patterns'), T('Đất', 'Clay'), T('Bàn xoay', 'Wheel')], tw = Math.min(110, (W - 24) / 4);
  tabs.forEach((n, i) => { if (S.button('tab' + i, W / 2 - tw * 2 + i * tw + 3, 64 + sa.t, tw - 6, 40, pill(n, { color: shopTab === i ? '#ffe08a' : '#6b4a35', ink: shopTab === i ? '#5a3520' : '#fff', size: 13 }))) shopTab = i; });
  const items = shopTab === 0 ? GLAZES.map((g) => ({ id: g.id, n: T(g.vi, g.en), cost: g.cost, own: P.glazes.includes(g.id), c: g.c, buy: () => P.glazes.push(g.id) }))
    : shopTab === 1 ? PATS.map((p) => ({ id: p.id, n: T(p.vi, p.en), cost: p.cost, own: P.pats.includes(p.id), buy: () => P.pats.push(p.id) }))
      : shopTab === 2 ? CLAYS.map((c) => ({ id: c.id, n: T(c.vi, c.en) + ' ×' + c.mul, cost: c.cost, own: P.clays.includes(c.id), sel: P.clay === c.id, c: c.c, buy: () => P.clays.push(c.id), use: () => { P.clay = c.id; } }))
        : WHEELS.map((w, i) => ({ id: 'w' + i, n: T(w.vi, w.en), cost: w.cost, own: P.wheel >= i, sel: P.wheel === i, buy: () => { P.wheel = i; } }));
  const cols = W > 640 ? 2 : 1, cw = Math.min(360, (W - 30) / cols - 8);
  items.forEach((it, i) => { const x = W / 2 - (cols * (cw + 8) - 8) / 2 + (i % cols) * (cw + 8), y = 116 + sa.t + Math.floor(i / cols) * 62; if (y > H - 60) return;
    rr(ctx, x, y, cw, 54, 14); ctx.fillStyle = 'rgba(255,248,236,.92)'; ctx.fill();
    if (it.c) { ctx.fillStyle = it.c; ctx.beginPath(); ctx.arc(x + 26, y + 27, 14, 0, 7); ctx.fill(); }
    txt(ctx, it.n, x + (it.c ? 50 : 16), y + 27, 14, '#5a3520', 'left', 800, cw - 170);
    const lab = it.own ? (it.use ? (it.sel ? T('Đang dùng', 'In use') : T('Dùng', 'Use')) : (it.sel === false && shopTab === 3 ? T('Đã có', 'Owned') : T('Đã có', 'Owned'))) : it.cost + '';
    if (S.button('buy' + shopTab + i, x + cw - 112, y + 7, 102, 40, pill(lab, { color: it.own ? (it.sel ? '#2f9a6a' : '#a89480') : P.coins >= it.cost ? '#d4552a' : '#a89480', size: 14, icon: it.own ? null : IC.coin }), { disabled: it.own && !it.use })) {
      if (!it.own) { if (P.coins >= it.cost) { P.coins -= it.cost; it.buy(); P.$save(); snd.coin(); fx.burst(x + cw - 60, y + 27, ['#ffd166', '#fff'], 12, 140); if (P.glazes.length >= GLAZES.length) Hub.unlock('allglaze'); } else { snd.bad(); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); } }
      else if (it.use) { it.use(); P.$save(); snd.pop(); }
    } });
}
function galleryScreen(ctx, W, H) {
  studioBg(ctx, W, H); ctx.fillStyle = 'rgba(60,30,15,.3)'; ctx.fillRect(0, 0, W, H); topBar(ctx, W, T('Kệ trưng bày', 'Display shelves') + ' ' + Object.keys(P.gallery).length + '/' + SHAPES.length);
  const sa = Hub.safe, cols = W > 700 ? 5 : W > 420 ? 3 : 2, cw = Math.min(150, (W - 24) / cols - 8), ch = cw * 1.25;
  SHAPES.forEach((sh, i) => { const x = W / 2 - (cols * (cw + 8) - 8) / 2 + (i % cols) * (cw + 8), y = 66 + sa.t + Math.floor(i / cols) * (ch + 8); if (y > H) return; const g = P.gallery[sh.id];
    rr(ctx, x, y, cw, ch, 14); ctx.fillStyle = 'rgba(255,248,236,.9)'; ctx.fill(); ctx.fillStyle = '#9a6e4c'; ctx.fillRect(x + 6, y + ch - 34, cw - 12, 6);
    if (g) { const p = { r: Float32Array.from(g.r), H: g.H, bands: g.bands, base: g.base, fired: true, clay: g.clay }; drawPot(ctx, p, x + cw / 2, y + ch - 34, cw / 340, { rot: S.t * 0.6 }); txt(ctx, Math.round(g.m * 100) + '%', x + cw - 10, y + 14, 12, '#2f9a6a', 'right', 900); }
    else txt(ctx, '?', x + cw / 2, y + ch / 2 - 10, 36, 'rgba(90,53,32,.25)', 'center', 900);
    txt(ctx, T(sh.vi, sh.en), x + cw / 2, y + ch - 14, 13, '#5a3520', 'center', 800, cw - 8); });
}

S = app({
  update(dt) { fx.update(dt); if (scene === 'work') work(dt); else humOn(false); },
  render(ctx, W, H) {
    if (scene === 'title') titleScreen(ctx, W, H); else if (scene === 'work' && pot) workScreen(ctx, W, H); else if (scene === 'shop') shopScreen(ctx, W, H); else if (scene === 'gallery') galleryScreen(ctx, W, H); else if (scene === 'pick') pickScreen(ctx, W, H);
    fx.draw(ctx);
  },
  down(x, y) {
    if (scene !== 'work' || !pot) return;
    if (stage === 'glaze') { const l = layout(); if (y < l.by + 10 && y > l.by - pot.H * l.s - 10) paintAt(x, y); return; }
    if (stage === 'center' || stage === 'shape') { const [dx, yy] = potCoords(x, y); if (yy > -20 && yy < HMAX + 40 && dx < RMAX * 1.4) touching = { x, y }; }
  },
  move(x, y, d) { if (!d || scene !== 'work' || !pot) return; if (touching) { touching.x = x; touching.y = y; } else if (stage === 'glaze') { const last = pot.bands[pot.bands.length - 1]; if (last && last.live) paintAt(x, y); } },
  up() { touching = null; if (pot && pot.bands.length) pot.bands[pot.bands.length - 1].live = false; },
  key(code) { if (code === 'Enter' && scene === 'work') { if (stage === 'shape') S.press('toglaze'); else if (stage === 'glaze') S.press('kiln'); else if (stage === 'done') S.press('next'); } if (code === 'Escape') back(); }
});
Hub.onBack(() => back());
Hub.on('pause', () => humOn(false));
window.__t = { get scene() { return scene; }, get stage() { return stage; }, get pot() { return pot; }, get tgt() { return tgt; }, get result() { return result; }, P, newOrder, fire: () => toKiln(), setStage: (s) => (stage = s), shapeTo: () => { for (let it = 0; it < 200; it++) for (let k = 0; k < 30; k++) { const y = (k + 0.5) / 30 * tgt.H; let w = 0; for (let i = 0; i < N; i++) if (Math.abs((i + 0.5) / N * tgt.H - y) < tgt.H / N) w = tgt.r[i]; doShape(pot, V, w, y * pot.H / tgt.H, 1 / 60); } }, setScene: (s) => (scene = s) };
if (Hub.race) Hub.race.adapt({ load: () => { freeMode = false; newOrder(); }, score: () => (scene === 'work' && stage !== 'done' && tgt ? Math.round(mBest * 100) : null), fmt: (v) => v + '%', dur: 180 });
// [w28] nút ☰ của Hub ở góc trên trái: dời nút quay lại + tiêu đề của thanh trên cùng sang phải cho khỏi chồng
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' ? 50 : 0; }
